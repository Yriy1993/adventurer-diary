"""Independent, durable synthetic provider; no network, SDK, subprocess or tokens."""
from __future__ import annotations
from dataclasses import asdict, replace
from pathlib import Path
import sqlite3
import json
from uuid import uuid4
from contextlib import contextmanager
from .contract import (Scope, Preflight, Intent, Observation, Resource, PERMISSIONS, QUOTAS,
                       canonical, digest, fail, fixture_id)


class MockProvider:
    # Faults are test-only, fixed names. No arbitrary error metadata persisted.
    def __init__(self, path: str | Path, scope: Scope):
        if type(scope) is not Scope:
            fail("scope_invalid")
        self.path = Path(path).resolve()
        self.scope = scope
        self.faults: dict[str, list[str]] = {}
        self.calls = []
        with self.tx() as c:
            c.execute("CREATE TABLE IF NOT EXISTS identity (id TEXT PRIMARY KEY)")
            if c.execute("SELECT COUNT(*) FROM identity").fetchone()[0] == 0:
                c.execute("INSERT INTO identity VALUES (?)", ("fx-provider-"+uuid4().hex[:24],))
            self.identity = c.execute("SELECT id FROM identity").fetchone()[0]
            c.execute("CREATE TABLE IF NOT EXISTS settings (scope TEXT PRIMARY KEY, body TEXT NOT NULL)")
            c.execute("""CREATE TABLE IF NOT EXISTS resources (
              id TEXT PRIMARY KEY, scope TEXT NOT NULL, name TEXT NOT NULL,
              proof TEXT NOT NULL, request_id TEXT NOT NULL, intent TEXT NOT NULL,
              UNIQUE(scope,name))""")
            c.execute("CREATE TABLE IF NOT EXISTS claims (scope TEXT NOT NULL, installation TEXT NOT NULL, authority TEXT NOT NULL, PRIMARY KEY(scope,installation))")
            c.execute("CREATE TABLE IF NOT EXISTS demo_ingress (id TEXT PRIMARY KEY, state TEXT NOT NULL)")
            c.execute("""CREATE TABLE IF NOT EXISTS operations (
              request_id TEXT PRIMARY KEY, kind TEXT NOT NULL, proof TEXT NOT NULL, resource_id TEXT NOT NULL)""")
            pf = Preflight(scope, 1, 0, True, PERMISSIONS, tuple((k, n+2) for k,n in QUOTAS),
                          1_000_000, 30_000_000)
            c.execute("INSERT OR IGNORE INTO settings VALUES (?,?)", (self.scope_key, canonical(asdict(pf))))

    @property
    def scope_key(self):
        return canonical(asdict(self.scope))

    @contextmanager
    def tx(self):
        c = sqlite3.connect(self.path, isolation_level=None, timeout=.25)
        c.row_factory = sqlite3.Row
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

    def _scope(self, scope):
        if scope != self.scope:
            fail("scope_mismatch")

    def _pf(self, c):
        r = c.execute("SELECT body FROM settings WHERE scope=?", (self.scope_key,)).fetchone()
        s = json.loads(r["body"])
        s["scope"] = Scope(**s["scope"])
        s["permissions"] = tuple(s["permissions"])
        s["quotas"] = tuple(tuple(x) for x in s["quotas"])
        return Preflight(**s)

    def revise_preflight(self, **kw):
        """Fixture-only change in external observations; increments revision."""
        if set(kw) - {"billing_active", "permissions", "quotas", "other_cost", "projected_cost", "currency", "quality"}:
            fail("fixture_invalid")
        with self.tx() as c:
            pf = self._pf(c)
            v = replace(pf, revision=pf.revision+1, **kw)
            c.execute("UPDATE settings SET body=? WHERE scope=?", (canonical(asdict(v)), self.scope_key))

    def preflight(self, scope, now):
        self._scope(scope)
        self.calls.append(("preflight", ""))
        if self._fault("preflight") == "unknown":
            fail("preflight_unavailable")
        with self.tx() as c:
            return replace(self._pf(c), observed=now)

    def name_available(self, scope, name):
        self._scope(scope)
        self.calls.append(("name", ""))
        with self.tx() as c:
            return c.execute("SELECT 1 FROM resources WHERE scope=? AND name=?", (self.scope_key,name)).fetchone() is None

    def installation_available(self,scope,installation):
        self._scope(scope)
        if not fixture_id(installation):
            fail("scope_invalid")
        with self.tx() as c:
            return c.execute("SELECT 1 FROM claims WHERE scope=? AND installation=?",(self.scope_key,installation)).fetchone() is None

    def _claim(self,c,i):
        installation=dict(i.step.labels).get("install")
        if not fixture_id(installation) or not fixture_id(i.journal_id):
            fail("intent_invalid")
        authority=digest([i.plan_digest,i.journal_id])
        row=c.execute("SELECT authority FROM claims WHERE scope=? AND installation=?",(self.scope_key,installation)).fetchone()
        return installation,authority, None if row is None else row["authority"]

    def inject(self, event: str, *faults: str):
        if not (event == "preflight" or event.startswith(("create:", "observe:", "delete:", "inspect:", "delete-observe:", "ingress:", "ingress-observe:"))):
            fail("fixture_invalid")
        if any(f not in {"unknown", "before", "after", "reject", "conflict", "secret-error", "ok"} for f in faults):
            fail("fixture_invalid")
        self.faults[event] = list(faults)

    def _fault(self, event):
        f = self.faults.get(event)
        return f.pop(0) if f else "ok"

    def _intent(self, i):
        if type(i) is not Intent:
            fail("intent_invalid")
        self._scope(i.scope)

    def _row_matches(self, row, i, resource_id):
        return bool(row and row["id"] == resource_id and row["scope"] == self.scope_key
                    and row["name"] == i.step.name and row["proof"] == i.proof
                    and row["request_id"] == i.request_id and row["intent"] == canonical(asdict(i)))

    def _create_evidence(self, c, i):
        _,authority,claim=self._claim(c,i)
        if claim is not None and claim!=authority:
            return Observation("conflict")
        op = c.execute("SELECT * FROM operations WHERE request_id=?", (i.request_id,)).fetchone()
        name = c.execute("SELECT * FROM resources WHERE scope=? AND name=?", (self.scope_key,i.step.name)).fetchone()
        if op is None:
            return Observation("absent" if name is None else "conflict")
        if claim!=authority or op["kind"] != "create" or op["proof"] != i.proof or not self._row_matches(name,i,op["resource_id"]):
            return Observation("conflict")
        return Observation("found", Resource(op["resource_id"],i))

    def create(self, intent):
        self._intent(intent)
        self.calls.append(("create",intent.step.key))
        f = self._fault("create:"+intent.step.key)
        if f == "secret-error":
            raise RuntimeError("sensitive fixture error must not be persisted")
        if f in {"before","unknown"}:
            fail("response_unknown")
        if f == "reject":
            fail("provider_rejected")
        if f == "conflict":
            fail("ownership_conflict")
        with self.tx() as c:
            obs = self._create_evidence(c,intent)
            if obs.status == "conflict":
                fail("ownership_conflict")
            if obs.status == "absent":
                if self._pf(c).facts != intent.preflight_facts:
                    fail("plan_changed")
                installation,authority,claim=self._claim(c,intent)
                if claim is None:
                    c.execute("INSERT INTO claims VALUES (?,?,?)",(self.scope_key,installation,authority))
                elif claim!=authority:
                    fail("ownership_conflict")
                if tuple(k for k,_ in intent.dependencies) != intent.step.deps:
                    fail("dependency_invalid")
                for key, rid in intent.dependencies:
                    row = c.execute("SELECT * FROM resources WHERE id=?", (rid,)).fetchone()
                    if not row or row["scope"] != self.scope_key:
                        fail("dependency_missing")
                    dep = json.loads(row["intent"])
                    if dep.get("plan_digest") != intent.plan_digest or dep.get("step",{}).get("key") != key:
                        fail("dependency_missing")
                rid = "fx-res-"+intent.request_id[:28]
                c.execute("INSERT INTO resources VALUES (?,?,?,?,?,?)",
                          (rid,self.scope_key,intent.step.name,intent.proof,intent.request_id,canonical(asdict(intent))))
                c.execute("INSERT INTO operations VALUES (?,?,?,?)",
                          (intent.request_id,"create",intent.proof,rid))
                if intent.step.key=="gateway":
                    c.execute("INSERT INTO demo_ingress VALUES (?,?)",(rid,"ready-demo"))
        if f == "after":
            fail("response_unknown")

    def observe_create(self, intent):
        self._intent(intent)
        self.calls.append(("observe",intent.step.key))
        f = self._fault("observe:"+intent.step.key)
        if f in {"unknown","before","after"}:
            return Observation("unknown")
        if f == "conflict":
            return Observation("conflict")
        with self.tx() as c:
            return self._create_evidence(c,intent)

    def inspect_owned(self, resource_id, intent):
        self._intent(intent)
        self.calls.append(("inspect",intent.step.key))
        f = self._fault("inspect:"+intent.step.key)
        if f in {"unknown","conflict"}:
            return Observation(f)
        with self.tx() as c:
            obs = self._create_evidence(c,intent)
        if obs.status != "found":
            return obs
        return obs if obs.resource.resource_id == resource_id else Observation("conflict")

    def ingress(self, rid, intent):
        """Independent read of a *synthetic* ingress marker; no endpoint exists."""
        self._intent(intent)
        self.calls.append(("ingress-read",intent.step.key))
        if intent.step.key!="gateway" or self._fault("ingress-observe:gateway")!="ok":
            return "unknown"
        with self.tx() as c:
            o=self._create_evidence(c,intent)
            if o.status!="found" or o.resource.resource_id!=rid:
                return "conflict"
            row=c.execute("SELECT state FROM demo_ingress WHERE id=?",(rid,)).fetchone()
            return row[0] if row and row[0] in ("closed","ready-demo") else "unknown"

    def set_ingress(self,rid,intent,desired):
        self._intent(intent)
        if intent.step.key!="gateway" or desired not in ("closed","ready-demo"):
            fail("intent_invalid")
        self.calls.append(("ingress-"+desired,intent.step.key))
        f=self._fault("ingress:gateway")
        if f in ("unknown","before"):
            fail("response_unknown")
        if f=="reject":
            fail("permission_missing")
        with self.tx() as c:
            o=self._create_evidence(c,intent)
            if o.status!="found" or o.resource.resource_id!=rid:
                fail("ownership_conflict")
            if c.execute("UPDATE demo_ingress SET state=? WHERE id=?",(desired,rid)).rowcount!=1:
                fail("observation_unknown")
        if f=="after":
            fail("response_unknown")

    def foreign_dependencies(self, owned_ids):
        """Bounded fixture check, no real provider list."""
        with self.tx() as c:
            rows=c.execute("SELECT id,intent FROM resources WHERE scope=? LIMIT 513",(self.scope_key,)).fetchall()
            if len(rows)>512:
                fail("observation_unknown")
            return any(row["id"] not in owned_ids and any(d[1] in owned_ids for d in json.loads(row["intent"]).get("dependencies",[])) for row in rows)

    @staticmethod
    def delete_id(resource_id, intent):
        return digest(["rollback",intent.plan_digest,intent.step.key,resource_id,intent.proof])

    def delete(self, resource_id, intent, request_id):
        self._intent(intent)
        if request_id != self.delete_id(resource_id,intent):
            fail("intent_invalid")
        self.calls.append(("delete",intent.step.key))
        f = self._fault("delete:"+intent.step.key)
        if f in {"unknown","before"}:
            fail("response_unknown")
        if f == "reject":
            fail("provider_rejected")
        with self.tx() as c:
            obs = self._delete_evidence(c,resource_id,intent,request_id)
            if obs.status == "conflict":
                fail("ownership_conflict")
            if obs.status == "found":
                if "owned.rollback" not in self._pf(c).permissions:
                    fail("permission_missing")
                if intent.step.key=="gateway":
                    ingress=c.execute("SELECT state FROM demo_ingress WHERE id=?",(resource_id,)).fetchone()
                    if not ingress or ingress[0]!="closed":
                        fail("ingress_open")
                # Never remove a resource still referred to by any other resource.
                rows = c.execute("SELECT intent FROM resources WHERE id<>?", (resource_id,))
                for row in rows:
                    if any(d[1] == resource_id for d in json.loads(row["intent"]).get("dependencies",[])):
                        fail("dependency_in_use")
                c.execute("DELETE FROM resources WHERE id=? AND scope=? AND proof=?",
                          (resource_id,self.scope_key,intent.proof))
                c.execute("INSERT INTO operations VALUES (?,?,?,?)", (request_id,"delete",intent.proof,resource_id))
                if intent.step.key=="gateway":
                    c.execute("DELETE FROM demo_ingress WHERE id=?",(resource_id,))
        if f == "after":
            fail("response_unknown")

    def _delete_evidence(self,c,rid,i,request):
        op = c.execute("SELECT * FROM operations WHERE request_id=?", (request,)).fetchone()
        if op:
            row = c.execute("SELECT * FROM resources WHERE id=? OR (scope=? AND name=?)", (rid,self.scope_key,i.step.name)).fetchone()
            if op["kind"]=="delete" and op["proof"]==i.proof and op["resource_id"]==rid and row is None:
                return Observation("deleted")
            return Observation("conflict")
        obs = self._create_evidence(c,i)
        if obs.status=="found" and obs.resource.resource_id==rid:
            return obs
        return Observation("conflict")  # missing without exact delete receipt is ambiguous

    def observe_delete(self, resource_id, intent, request_id):
        self._intent(intent)
        self.calls.append(("delete-observe",intent.step.key))
        if request_id != self.delete_id(resource_id,intent):
            return Observation("conflict")
        f = self._fault("delete-observe:"+intent.step.key)
        if f in {"unknown","conflict"}:
            return Observation(f)
        with self.tx() as c:
            return self._delete_evidence(c,resource_id,intent,request_id)

    def add_foreign(self, name, *, rid="fx-foreign", dependency=None):
        """Only for tests: matching name/labels are not a creation receipt."""
        if not fixture_id(rid):
            fail("fixture_invalid")
        with self.tx() as c:
            c.execute("INSERT INTO resources VALUES (?,?,?,?,?,?)", (rid,self.scope_key,name,
                      "foreign","foreign",canonical({"dependencies":[["foreign",dependency]] if dependency else []})))

    def alter_owned(self, resource_id):
        """Simulated external ownership drift."""
        with self.tx() as c:
            c.execute("UPDATE resources SET proof='changed' WHERE id=?",(resource_id,))

    def resource_ids(self):
        with self.tx() as c:
            return tuple(r[0] for r in c.execute("SELECT id FROM resources WHERE scope=? ORDER BY id",(self.scope_key,)))
