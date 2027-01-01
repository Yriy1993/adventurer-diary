"""CLOUD-06B: dry-run + durable, fenced fixture-only orchestration.
Independent journal and mock provider DB. Never invokes a real provider.
All externally observable errors are fixed codes, not exception messages.
"""
from __future__ import annotations
from pathlib import Path
from contextlib import contextmanager
import sqlite3
import time
from uuid import uuid4
from dataclasses import dataclass
from .contract import (Plan, Scope, Preflight, Intent, Observation, Resource, Blocked,
                       manifest, canonical, digest, fail, hash_id, fixture_id,
                       bounded_int, APPROVAL_TTL, FRESH, MAX_ATTEMPTS, MAX_RUN_SECONDS, MAX_STEPS)
from .mock_provider import MockProvider

# Only these messages can be reflected in the durable journal.
_CODES = frozenset({"scope_invalid","scope_mismatch","preflight_invalid","preflight_stale",
                    "preflight_unavailable","billing_unavailable","permission_missing","quota_unavailable",
                    "cost_unavailable","budget_exceeded","manifest_invalid","plan_invalid","plan_changed",
                    "approval_invalid","approval_expired","approval_reused","clock_skew","ownership_conflict",
                    "observation_unknown","provider_rejected","response_unknown","attempt_limit","deadline",
                    "dependency_missing","dependency_in_use","dependency_invalid","journal_invalid",
                    "provider_mismatch","provider_error","storage","cancelled","busy","not_found",
                    "rollback_invalid","rollback_confirmation","completed","intent_invalid","rollback_required","paused","ingress_open","cleanup_changed","cleanup_confirmation","cleanup_reapproval","cleanup_required"})
_RETRYABLE = frozenset({"observation_unknown", "response_unknown", "deadline", "provider_error"})


def code(e):
    return e.args[0] if type(e) is Blocked and len(e.args)==1 and e.args[0] in _CODES else "provider_error"


@dataclass(frozen=True)
class Result:
    status: str
    reason: str
    created: int
    deleted: int
    pending: int


@dataclass(frozen=True)
class StepProgress:
    key: str
    state: str
    resource_id: str | None
    attempts: int
    delete_attempts: int


@dataclass(frozen=True)
class Progress:
    """Local operator view for future wizard; no credentials or provider error text."""
    plan_digest: str
    scope: Scope
    installation: str
    expires: int
    result: Result
    cancel_requested: bool
    steps: tuple[StepProgress, ...]


class Orchestrator:
    def __init__(self, path: str | Path, provider: MockProvider, *, now=None):
        # Deliberately sealed to a local mock; Protocol describes future work only.
        if type(provider) is not MockProvider:
            fail("provider_mismatch")
        self.path = Path(path).resolve()
        self.lock_path = self.path.with_name(self.path.name+".runner-lock")
        if provider.path in (self.path,self.lock_path):
            fail("provider_mismatch")
        self.provider = provider
        self.now = now or (lambda: int(time.time()))
        with self.tx() as c:
            c.execute("CREATE TABLE IF NOT EXISTS identity (id TEXT PRIMARY KEY)")
            if c.execute("SELECT COUNT(*) FROM identity").fetchone()[0]==0:
                c.execute("INSERT INTO identity VALUES (?)",("fx-journal-"+uuid4().hex[:24],))
            ids=c.execute("SELECT id FROM identity").fetchall()
            if len(ids)!=1 or not fixture_id(ids[0][0]):
                fail("journal_invalid")
            self.identity=ids[0][0]
            c.execute("""CREATE TABLE IF NOT EXISTS runs (
              digest TEXT PRIMARY KEY, scope TEXT NOT NULL, installation TEXT NOT NULL, body TEXT NOT NULL,
              provider TEXT NOT NULL, approval TEXT UNIQUE NOT NULL, approved_at INTEGER NOT NULL,
              expires INTEGER NOT NULL, last_seen INTEGER NOT NULL, status TEXT NOT NULL,
              reason TEXT NOT NULL, cancel INTEGER NOT NULL DEFAULT 0,
              rollback_approval TEXT UNIQUE, rollback_at INTEGER, rollback_expires INTEGER,
              UNIQUE(scope,installation))""")
            c.execute("CREATE TABLE IF NOT EXISTS approvals (id TEXT PRIMARY KEY, plan TEXT NOT NULL, kind TEXT NOT NULL)")
            c.execute("CREATE TABLE IF NOT EXISTS lifecycle (plan TEXT PRIMARY KEY, paused INTEGER NOT NULL DEFAULT 0, fence INTEGER NOT NULL DEFAULT 0, cleanup TEXT, full_started INTEGER NOT NULL DEFAULT 0)")
            c.execute("INSERT OR IGNORE INTO lifecycle(plan) SELECT digest FROM runs")
            c.execute("""CREATE TABLE IF NOT EXISTS steps (
              plan TEXT NOT NULL, position INTEGER NOT NULL, key TEXT NOT NULL, state TEXT NOT NULL,
              intent TEXT, id TEXT, attempts INTEGER NOT NULL DEFAULT 0, delete_attempts INTEGER NOT NULL DEFAULT 0,
              PRIMARY KEY(plan,key), UNIQUE(plan,position),
              FOREIGN KEY(plan) REFERENCES runs(digest))""")
            c.execute("""CREATE TABLE IF NOT EXISTS audit (
               seq INTEGER PRIMARY KEY AUTOINCREMENT, plan TEXT NOT NULL, at INTEGER NOT NULL,
               event TEXT NOT NULL, step TEXT, reason TEXT NOT NULL)""")
        # A separate connection/DB is held across each local execution. Process death
        # releases the OS SQLite writer lock; journal commits remain independent.
        with sqlite3.connect(self.lock_path,timeout=.25) as c:
            c.execute("CREATE TABLE IF NOT EXISTS lock_guard (unused INT)")

    @contextmanager
    def tx(self):
        c = sqlite3.connect(self.path,isolation_level=None,timeout=.25)
        c.row_factory = sqlite3.Row
        c.execute("PRAGMA foreign_keys=ON")
        try:
            c.execute("BEGIN IMMEDIATE")
            yield c
            c.execute("COMMIT")
        except BaseException:
            if c.in_transaction:
                c.execute("ROLLBACK")
            raise
        finally:
            c.close()

    @contextmanager
    def runner(self):
        c = sqlite3.connect(self.lock_path,isolation_level=None,timeout=0)
        try:
            try:
                c.execute("BEGIN IMMEDIATE")
            except sqlite3.OperationalError:
                fail("busy")
            yield
        finally:
            if c.in_transaction:
                c.execute("ROLLBACK")
            c.close()

    def _time(self):
        n = self.now()
        if not bounded_int(n):
            fail("clock_skew")
        return n

    def _audit(self,c,p,event,step=None,reason=""):
        # Fixed operations + canonical fixture key only; bounded at 512 records/run.
        if c.execute("SELECT COUNT(*) FROM audit WHERE plan=?",(p,)).fetchone()[0] >= 512:
            fail("journal_invalid")
        c.execute("INSERT INTO audit(plan,at,event,step,reason) VALUES (?,?,?,?,?)",
                  (p,self._time(),event,step,reason))

    def _row(self,c,key):
        if not hash_id(key):
            fail("plan_invalid")
        r = c.execute("SELECT * FROM runs WHERE digest=?",(key,)).fetchone()
        if not r:
            fail("not_found")
        if r["provider"] != self.provider.identity:
            fail("provider_mismatch")
        a=c.execute("SELECT plan,kind FROM approvals WHERE id=?",(r["approval"],)).fetchone()
        if not a or tuple(a)!=(key,"forward"):
            fail("journal_invalid")
        if r["rollback_approval"] is not None:
            a=c.execute("SELECT plan,kind FROM approvals WHERE id=?",(r["rollback_approval"],)).fetchone()
            if not a or tuple(a)!=(key,"rollback"):
                fail("journal_invalid")
        return r

    def _plan(self,r):
        p = Plan.from_body(r["body"])
        # Validate structure even after the consent window; timestamp is the
        # original observation, not current time. New work always checks current.
        p.validate(p.preflight.observed)
        if (p.fingerprint != r["digest"] or p.installation != r["installation"] or canonical(p.scope.__dict__) != r["scope"]
                or not fixture_id(r["approval"]) or not bounded_int(r["approved_at"]) or not bounded_int(r["last_seen"])
                or not 0<=r["approved_at"]-p.preflight.observed<=FRESH
                or r["expires"]!=min(r["approved_at"]+APPROVAL_TTL,p.preflight.observed+FRESH)
                or r["last_seen"]<r["approved_at"] or r["cancel"] not in (0,1)
                or r["status"] not in {"APPROVED","RUNNING","BLOCKED","COMPLETED","CANCELLED","ROLLING_BACK","ROLLED_BACK"}
                or r["reason"] not in _CODES|{""}):
            fail("journal_invalid")
        if r["rollback_approval"] is None:
            if r["rollback_at"] is not None or r["rollback_expires"] is not None:
                fail("journal_invalid")
        elif (not fixture_id(r["rollback_approval"]) or not bounded_int(r["rollback_at"])
              or r["rollback_at"]<r["approved_at"] or r["rollback_expires"]!=r["rollback_at"]+APPROVAL_TTL):
            fail("journal_invalid")
        return p

    def _rows(self,c,p):
        rows = list(c.execute("SELECT * FROM steps WHERE plan=? ORDER BY position",(p.fingerprint,)))
        if len(rows)!=len(p.steps) or any(row["position"]!=i or row["key"]!=p.steps[i].key for i,row in enumerate(rows)):
            fail("journal_invalid")
        for r in rows:
            if (r["state"] not in {"pending","creating","created","absent","deleting","deleted"}
                or not bounded_int(r["attempts"],0,MAX_ATTEMPTS) or not bounded_int(r["delete_attempts"],0,MAX_ATTEMPTS)):
                fail("journal_invalid")
            if r["state"]=="pending" and (r["intent"] is not None or r["id"] is not None or r["attempts"] or r["delete_attempts"]):
                fail("journal_invalid")
            if r["state"] in {"creating","absent"} and (r["id"] is not None or not r["intent"] or not r["attempts"]):
                fail("journal_invalid")
            if r["state"] in {"created","deleting","deleted"} and (not fixture_id(r["id"]) or not r["intent"] or not r["attempts"]):
                fail("journal_invalid")
        return rows

    def _safe_preflight(self,p, *, names=False):
        now=self._time()
        p.validate(now)
        try:
            fresh=self.provider.preflight(p.scope,now)
            if type(fresh) is not Preflight or fresh.scope!=p.scope:
                fail("preflight_invalid")
            fresh.validate(now)
            if fresh.facts != p.preflight.facts:
                fail("plan_changed")
            if names and (self.provider.installation_available(p.scope,p.installation) is not True or any(self.provider.name_available(p.scope,s.name) is not True for s in p.steps)):
                fail("ownership_conflict")
        except Exception as e:
            fail(code(e))

    def dry_run(self, scope: Scope, installation: str, run: str, package_digest: str, schema_digest: str) -> Plan:
        specs=manifest(scope,installation,run,package_digest,schema_digest)
        try:
            pf=self.provider.preflight(scope,self._time())
            p=Plan(scope,installation,run,package_digest,schema_digest,pf,specs)
            self._safe_preflight(p,names=True)
            return p
        except Exception as e:
            fail(code(e))

    def approve(self,p: Plan,expected_digest: str,approval_id: str,*,confirmed: bool=False) -> Result:
        if (type(p) is not Plan or not hash_id(expected_digest) or p.fingerprint!=expected_digest
                or not fixture_id(approval_id) or confirmed is not True):
            fail("approval_invalid")
        p.validate(self._time())
        with self.runner():
            with self.tx() as c:
                found=c.execute("SELECT * FROM runs WHERE digest=?",(expected_digest,)).fetchone()
                if found:
                    if found["body"]!=p.body or found["approval"]!=approval_id:
                        fail("approval_reused")
                    return self._result(c,expected_digest)
                if c.execute("SELECT 1 FROM runs WHERE scope=? AND installation=?",
                             (canonical(p.scope.__dict__),p.installation)).fetchone() or c.execute("SELECT 1 FROM approvals WHERE id=?",(approval_id,)).fetchone():
                    fail("approval_reused")
            self._safe_preflight(p,names=True)
            n=self._time()
            with self.tx() as c:
                try:
                    c.execute("""INSERT INTO runs(digest,scope,installation,body,provider,approval,approved_at,expires,last_seen,status,reason)
                              VALUES (?,?,?,?,?,?,?,?,?,'APPROVED','')""",
                              (expected_digest,canonical(p.scope.__dict__),p.installation,p.body,self.provider.identity,approval_id,
                               n,min(n+APPROVAL_TTL,p.preflight.observed+FRESH),n))
                    c.execute("INSERT INTO approvals VALUES (?,?,?)",(approval_id,expected_digest,"forward"))
                    c.execute("INSERT INTO lifecycle(plan) VALUES (?)",(expected_digest,))
                    c.executemany("INSERT INTO steps(plan,position,key,state) VALUES (?,?,?,'pending')",
                                  [(expected_digest,i,s.key) for i,s in enumerate(p.steps)])
                    self._audit(c,expected_digest,"approved")
                except sqlite3.IntegrityError:
                    fail("approval_reused")
                return self._result(c,expected_digest)

    def _result(self,c,k):
        r=self._row(c,k)
        rows=self._rows(c,self._plan(r))
        return Result(r["status"],r["reason"],sum(x["state"]=="created" for x in rows),
                      sum(x["state"]=="deleted" for x in rows),sum(x["state"] in ("pending","creating","deleting") for x in rows))

    def status(self,k):
        with self.tx() as c:
            return self._result(c,k)

    def progress(self,k):
        with self.tx() as c:
            r=self._row(c,k);p=self._plan(r);rows=self._rows(c,p)
            return Progress(k,p.scope,p.installation,r["expires"],self._result(c,k),bool(r["cancel"]),
                            tuple(StepProgress(x["key"],x["state"],x["id"],x["attempts"],x["delete_attempts"]) for x in rows))

    def _set(self,c,k,status,reason=""):
        r=self._row(c,k)
        if r["status"]!=status or r["reason"]!=reason:
            c.execute("UPDATE runs SET status=?,reason=? WHERE digest=?",(status,reason,k))
            self._audit(c,k,status.lower(),reason=reason)

    def _block(self,k,reason):
        if reason not in _CODES:
            reason="provider_error"
        with self.tx() as c:
            self._set(c,k,"BLOCKED",reason)
            return self._result(c,k)

    def cancel(self,k,*,confirmed=False):
        if confirmed is not True:
            fail("approval_invalid")
        with self.tx() as c:
            r=self._row(c,k)
            if r["status"] in ("COMPLETED","ROLLED_BACK","ROLLING_BACK"):
                fail("completed")
            if not r["cancel"]:
                c.execute("UPDATE runs SET cancel=1 WHERE digest=?",(k,))
                self._audit(c,k,"cancel-requested")
            # Pending intent may still have been committed; do not claim cancellation
            # complete until readback of that intent has resolved.
            if not c.execute("SELECT 1 FROM steps WHERE plan=? AND state IN ('creating','deleting')",(k,)).fetchone():
                self._set(c,k,"CANCELLED","cancelled")
            return self._result(c,k)

    def _intent(self,p,row,rows):
        step=p.steps[row["position"]]
        dep_rows={r["key"]:r for r in rows}
        if any(dep not in dep_rows or dep_rows[dep]["state"] not in ("created","deleted","deleting") or not fixture_id(dep_rows[dep]["id"])
               for dep in step.deps):
            fail("dependency_missing")
        i=Intent(p.fingerprint,p.preflight.facts,self.identity,p.scope,step,tuple((dep,dep_rows[dep]["id"]) for dep in step.deps))
        if row["intent"] is not None and row["intent"] != self._intent_body(i):
            fail("journal_invalid")
        return i

    @staticmethod
    def _intent_body(i):
        # asdict is exact; use same normalized structure for journal and provider.
        from dataclasses import asdict
        return canonical(asdict(i))

    @staticmethod
    def _found(obs,i,rid=None):
        return (type(obs) is Observation and obs.status=="found" and type(obs.resource) is Resource
                and obs.resource.intent==i and fixture_id(obs.resource.resource_id)
                and (rid is None or obs.resource.resource_id==rid))

    @staticmethod
    def _normalize_observation(obs):
        if type(obs) is not Observation or obs.status not in {"found","absent","unknown","conflict","deleted"}:
            return Observation("unknown")
        if (obs.status=="found") != (type(obs.resource) is Resource) or (obs.status!="found" and obs.resource is not None):
            return Observation("unknown")
        return obs

    def _observe(self,i):
        try:
            obs=self.provider.observe_create(i)
        except Exception:
            return Observation("unknown")
        obs=self._normalize_observation(obs)
        return Observation("unknown") if obs.status=="deleted" else obs

    def _record_found(self,k,row,i,obs):
        if not self._found(obs,i):
            fail("ownership_conflict")
        with self.tx() as c:
            current=c.execute("SELECT * FROM steps WHERE plan=? AND key=?",(k,row["key"])).fetchone()
            if current["state"]!="creating" or current["intent"]!=self._intent_body(i):
                fail("journal_invalid")
            c.execute("UPDATE steps SET state='created',id=? WHERE plan=? AND key=?",
                      (obs.resource.resource_id,k,row["key"]))
            self._audit(c,k,"created",row["key"])

    def _before(self,k,p,start,rollback=False):
        n=self._time()
        with self.tx() as c:
            r=self._row(c,k)
            if n<r["last_seen"]:
                fail("clock_skew")
            if n-start>=MAX_RUN_SECONDS:
                fail("deadline")
            if rollback:
                if r["rollback_expires"] is None or n>=r["rollback_expires"]:
                    fail("approval_expired")
            else:
                if r["cancel"]:
                    fail("cancelled")
                control=c.execute("SELECT paused,full_started FROM lifecycle WHERE plan=?",(k,)).fetchone()
                if not control or control["paused"] or control["full_started"]:
                    fail("paused")
                if n>=r["expires"]:
                    fail("approval_expired")
            c.execute("UPDATE runs SET last_seen=? WHERE digest=?",(n,k))
        if not rollback:
            self._safe_preflight(p)
        return n

    def advance(self,k,*,step_limit=MAX_STEPS):
        """Continue same approved plan. Local readback before any retry; no live use."""
        if not bounded_int(step_limit,1,MAX_STEPS):
            fail("plan_invalid")
        with self.runner():
            return self._advance(k,step_limit)

    def _advance(self,k,step_limit):
        start=self._time()
        with self.tx() as c:
            r=self._row(c,k);p=self._plan(r)
            control=c.execute("SELECT paused,full_started FROM lifecycle WHERE plan=?",(k,)).fetchone()
            if control is None or control["paused"] or control["full_started"]:
                return self._result(c,k)
            if r["status"] in {"COMPLETED","ROLLED_BACK","CANCELLED","ROLLING_BACK"} or r["rollback_approval"] is not None:
                return self._result(c,k)
            if r["status"]=="BLOCKED" and r["reason"] not in _RETRYABLE and not r["cancel"]:
                return self._result(c,k)
            self._set(c,k,"RUNNING")
        completed=0
        try:
            while completed<step_limit:
                with self.tx() as c:
                    r=self._row(c,k)
                    rows=self._rows(c,p)
                    # Verify every materialized dependency before using it, not just
                    # the last create. Cannot silently adopt or use a drifted predecessor.
                    row=next((x for x in rows if x["state"]!="created"),None)
                for old in rows:
                    if old["state"]=="created":
                        intent=self._intent(p,old,rows)
                        obs=self._normalize_observation(self.provider.inspect_owned(old["id"],intent))
                        if not self._found(obs,intent,old["id"]):
                            fail("observation_unknown" if obs.status=="unknown" else "ownership_conflict")
                if row is None:
                    with self.tx() as c:
                        r=self._row(c,k)
                        self._set(c,k,"CANCELLED" if r["cancel"] else "COMPLETED","cancelled" if r["cancel"] else "")
                        return self._result(c,k)
                i=self._intent(p,row,rows)
                if row["state"]=="creating":
                    obs=self._observe(i)
                    if obs.status=="found":
                        self._record_found(k,row,i,obs)
                        completed+=1
                        continue
                    if obs.status!="absent":
                        fail("observation_unknown" if obs.status=="unknown" else "ownership_conflict")
                    if r["cancel"]:
                        with self.tx() as c:
                            c.execute("UPDATE steps SET state='absent' WHERE plan=? AND key=?",(k,row["key"]))
                            self._set(c,k,"CANCELLED","cancelled")
                            return self._result(c,k)
                elif row["state"]!="pending":
                    fail("journal_invalid")
                self._before(k,p,start)
                with self.tx() as c:
                    r=self._row(c,k)
                    if r["cancel"]:
                        fail("cancelled")
                    current=c.execute("SELECT * FROM steps WHERE plan=? AND key=?",(k,row["key"])).fetchone()
                    if current["attempts"]>=MAX_ATTEMPTS:
                        fail("attempt_limit")
                    c.execute("UPDATE steps SET state='creating',intent=?,attempts=attempts+1 WHERE plan=? AND key=?",
                              (self._intent_body(i),k,row["key"]))
                    self._audit(c,k,"create-intent",row["key"])
                # Durable intent is committed before the independent provider call.
                err=""
                try:
                    self.provider.create(i)
                except Exception as e:
                    err=code(e)
                obs=self._observe(i)
                if obs.status=="found":
                    self._record_found(k,row,i,obs)
                    completed+=1
                    continue
                if obs.status!="absent":
                    fail("observation_unknown" if obs.status=="unknown" else "ownership_conflict")
                if err not in {"response_unknown","provider_error"}:
                    fail(err or "provider_error")
                # Exact absence proof permits retry of the SAME immutable request id.
                # All retries count and deadline/approval are rechecked.
            with self.tx() as c:
                r=self._row(c,k); rows=self._rows(c,p)
                if all(x["state"]=="created" for x in rows):
                    self._set(c,k,"CANCELLED" if r["cancel"] else "COMPLETED","cancelled" if r["cancel"] else "")
                return self._result(c,k)
        except Exception as e:
            reason=code(e)
            if reason=="cancelled":
                with self.tx() as c:
                    if not c.execute("SELECT 1 FROM steps WHERE plan=? AND state='creating'",(k,)).fetchone():
                        self._set(c,k,"CANCELLED","cancelled")
                        return self._result(c,k)
            return self._block(k,reason)

    def rollback(self,k,expected_digest,approval_id,*,confirmed=False):
        """Explicit mock cleanup of partial work only. Full teardown is 06C."""
        if expected_digest!=k or not hash_id(k) or not fixture_id(approval_id) or confirmed is not True:
            fail("rollback_confirmation")
        with self.runner():
            start=self._time()
            with self.tx() as c:
                r=self._row(c,k);p=self._plan(r)
                control=c.execute("SELECT full_started FROM lifecycle WHERE plan=?",(k,)).fetchone()
                if not control or control["full_started"]:
                    fail("cleanup_required")
                if r["status"]=="ROLLED_BACK":
                    return self._result(c,k)
                if r["status"] not in {"BLOCKED","CANCELLED","ROLLING_BACK"}:
                    fail("rollback_invalid")
                if r["rollback_approval"]!=approval_id:
                    if c.execute("SELECT 1 FROM approvals WHERE id=?",(approval_id,)).fetchone():
                        fail("approval_reused")
                    if r["rollback_approval"] is not None and start<r["rollback_expires"]:
                        fail("rollback_confirmation")
                    if start<r["last_seen"]:
                        fail("clock_skew")
                    c.execute("UPDATE runs SET rollback_approval=?,rollback_at=?,rollback_expires=? WHERE digest=?",(approval_id,start,start+APPROVAL_TTL,k))
                    c.execute("INSERT INTO approvals VALUES (?,?,?)",(approval_id,k,"rollback"))
                    self._audit(c,k,"rollback-approved")
                self._set(c,k,"ROLLING_BACK")
            try:
                # Resolve any unacknowledged create WITHOUT retry.
                with self.tx() as c:
                    rows=self._rows(c,p)
                for row in rows:
                    if row["state"]!="creating":
                        continue
                    i=self._intent(p,row,rows);obs=self._observe(i)
                    if obs.status=="found":
                        self._record_found(k,row,i,obs)
                    elif obs.status=="absent":
                        with self.tx() as c:
                            c.execute("UPDATE steps SET state='absent' WHERE plan=? AND key=?",(k,row["key"]))
                            self._audit(c,k,"absent",row["key"])
                    else:
                        fail("observation_unknown" if obs.status=="unknown" else "ownership_conflict")
                with self.tx() as c:
                    rows=self._rows(c,p)
                for row in reversed(rows):
                    if row["state"] not in ("created","deleting"):
                        continue
                    i=self._intent(p,row,rows);rid=row["id"]
                    if row["state"]=="deleting":
                        obs=self._normalize_observation(self.provider.observe_delete(rid,i,self.provider.delete_id(rid,i)))
                        if obs.status=="deleted":
                            self._record_deleted(k,row)
                            continue
                    else:
                        obs=self._normalize_observation(self.provider.inspect_owned(rid,i))
                    if not self._found(obs,i,rid):
                        fail("observation_unknown" if obs.status=="unknown" else "ownership_conflict")
                while True:
                    with self.tx() as c:
                        rows=self._rows(c,p)
                        row=next((r for r in reversed(rows) if r["state"] in ("created","deleting")),None)
                        if row is None:
                            self._set(c,k,"ROLLED_BACK")
                            return self._result(c,k)
                    i=self._intent(p,row,rows);rid=row["id"]
                    request=self.provider.delete_id(rid,i)
                    if row["state"]=="deleting":
                        obs=self._normalize_observation(self.provider.observe_delete(rid,i,request))
                        if obs.status=="deleted":
                            self._record_deleted(k,row)
                            continue
                        if not self._found(obs,i,rid):
                            fail("observation_unknown" if obs.status=="unknown" else "ownership_conflict")
                    else:
                        obs=self._normalize_observation(self.provider.inspect_owned(rid,i))
                        if not self._found(obs,i,rid):
                            fail("observation_unknown" if obs.status=="unknown" else "ownership_conflict")
                    self._before(k,p,start,rollback=True)
                    if i.step.key=="gateway":
                        state=self.provider.ingress(rid,i)
                        if state=="ready-demo":
                            self.provider.set_ingress(rid,i,"closed")
                        if self.provider.ingress(rid,i)!="closed":
                            fail("observation_unknown")
                    with self.tx() as c:
                        current=c.execute("SELECT * FROM steps WHERE plan=? AND key=?",(k,row["key"])).fetchone()
                        if current["delete_attempts"]>=MAX_ATTEMPTS:
                            fail("attempt_limit")
                        c.execute("UPDATE steps SET state='deleting',delete_attempts=delete_attempts+1 WHERE plan=? AND key=?",(k,row["key"]))
                        self._audit(c,k,"delete-intent",row["key"])
                    err=""
                    try:
                        self.provider.delete(rid,i,request)
                    except Exception as e:
                        err=code(e)
                    obs=self._normalize_observation(self.provider.observe_delete(rid,i,request))
                    if obs.status=="deleted":
                        self._record_deleted(k,row)
                    elif not self._found(obs,i,rid):
                        fail("observation_unknown" if obs.status=="unknown" else "ownership_conflict")
                    elif err not in {"response_unknown","provider_error"}:
                        fail(err or "provider_error")
            except Exception as e:
                return self._block(k,code(e))

    def _record_deleted(self,k,row):
        with self.tx() as c:
            current=c.execute("SELECT * FROM steps WHERE plan=? AND key=?",(k,row["key"])).fetchone()
            if current["state"]!="deleting" or current["id"]!=row["id"]:
                fail("journal_invalid")
            c.execute("UPDATE steps SET state='deleted' WHERE plan=? AND key=?",(k,row["key"]))
            self._audit(c,k,"deleted",row["key"])
