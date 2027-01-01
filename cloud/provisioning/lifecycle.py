"""CLOUD-06C: extension of the existing mock orchestrator, not a second authority.
Readback-only recovery and independently approved full synthetic cleanup.
"""
from dataclasses import dataclass, asdict
from .contract import (Scope, canonical, digest, fail, hash_id, fixture_id,
                       bounded_int, APPROVAL_TTL, FRESH, MAX_RUN_SECONDS, MAX_ATTEMPTS)
from .orchestrator import Orchestrator, code

@dataclass(frozen=True)
class Evidence:
    key: str
    state: str
    observation: str
    resource_id: str | None
    proof: str | None

@dataclass(frozen=True)
class Diagnosis:
    version: int
    mode: str
    status: str
    reason: str
    next_action: str
    paused: bool
    fence: int
    ingress: str
    resources: tuple[Evidence,...]
    production_enabled: bool = False

@dataclass(frozen=True)
class CleanupPlan:
    version: int
    run: str
    scope: Scope
    installation: str
    provider_identity: str
    journal_identity: str
    fence: int
    generation: int
    observed: int
    facts: str
    ingress: str
    remaining: tuple[Evidence,...]
    deleted: tuple[Evidence,...]
    @property
    def body(self):
        return canonical(asdict(self))
    @property
    def fingerprint(self):
        return digest(asdict(self))

class Lifecycle:
    def __init__(self, orchestrator):
        if type(orchestrator) is not Orchestrator:
            fail("provider_mismatch")
        self.o=orchestrator
        self.provider=orchestrator.provider
        with self.o.tx() as c:
            c.execute("""CREATE TABLE IF NOT EXISTS cleanup_plans (
              digest TEXT PRIMARY KEY, run TEXT NOT NULL, body TEXT NOT NULL, approval TEXT UNIQUE NOT NULL,
              approved INTEGER NOT NULL, expires INTEGER NOT NULL, status TEXT NOT NULL, reason TEXT NOT NULL)""")

    def _read(self,k):
        with self.o.tx() as c:
            r=self.o._row(c,k);p=self.o._plan(r);rows=self.o._rows(c,p)
            ctl=c.execute("SELECT * FROM lifecycle WHERE plan=?",(k,)).fetchone()
            if not ctl or ctl["paused"] not in (0,1) or ctl["full_started"] not in (0,1) or not bounded_int(ctl["fence"]):
                fail("journal_invalid")
            return r,p,rows,ctl

    def _evidence(self,p,rows):
        out=[]
        for row in rows:
            state=row["state"];rid=row["id"]
            if state=="pending":
                out.append(Evidence(row["key"],state,"not_started",None,None));continue
            i=self.o._intent(p,row,rows)
            try:
                if state in ("creating","absent"):
                    obs=self.o._observe(i)
                elif state in ("deleting","deleted"):
                    obs=self.o._normalize_observation(self.provider.observe_delete(rid,i,self.provider.delete_id(rid,i)))
                else:
                    obs=self.o._normalize_observation(self.provider.inspect_owned(rid,i))
            except Exception:
                out.append(Evidence(row["key"],state,"unknown",rid,i.proof));continue
            if self.o._found(obs,i,rid):
                kind="owned";rid=obs.resource.resource_id
            elif obs.status=="deleted" and state in ("deleting","deleted"):
                kind="deleted"
            elif obs.status=="absent" and state in ("creating","absent"):
                kind="absent"
            else:
                kind="unknown" if obs.status=="unknown" else "conflict"
            out.append(Evidence(row["key"],state,kind,rid,i.proof))
        return tuple(out)

    def _ingress(self,p,rows,evidence):
        row=rows[-1];e=evidence[-1]
        if e.observation=="deleted":return "deleted"
        if e.observation in ("not_started","absent"):return "not_created"
        if e.observation!="owned":return "unknown"
        return self.provider.ingress(e.resource_id,self.o._intent(p,row,rows))

    def diagnose(self,k):
        r,p,rows,ctl=self._read(k)
        ev=self._evidence(p,rows)
        try: ingress=self._ingress(p,rows,ev)
        except Exception: ingress="unknown"
        uncertain=any(e.observation in ("unknown","conflict") for e in ev)
        if uncertain or ingress in ("unknown","conflict"):
            action="readback_only"
        elif r["status"]=="ROLLED_BACK":
            action="done"
        elif ctl["full_started"]:
            action="done" if all(e.observation=="deleted" for e in ev) and r["status"]=="ROLLED_BACK" else "confirm_cleanup"
        elif r["cancel"] or r["status"]=="CANCELLED":
            action="partial_rollback"
        elif ctl["paused"]:
            action="confirm_resume"
        elif r["status"]=="COMPLETED":
            action="ready_demo"
        elif r["reason"] in ("approval_expired","clock_skew","plan_changed","budget_exceeded","permission_missing","quota_unavailable","billing_unavailable","cost_unavailable","attempt_limit"):
            action="review_or_partial_rollback"
        else:
            action="readback_then_continue"
        return Diagnosis(1,"synthetic-fixture",r["status"],r["reason"],action,bool(ctl["paused"]),ctl["fence"],ingress,ev)

    def recover(self,k):
        """Read only from mock provider; updating the *local* receipt journal is allowed.
        Never creates, deletes, opens ingress or grants rights.
        """
        with self.o.runner():
            r,p,rows,ctl=self._read(k)
            ev=self._evidence(p,rows)
            for row,e in zip(rows,ev):
                i=None
                if row["state"]=="creating" and e.observation=="owned":
                    from .contract import Observation,Resource
                    i=self.o._intent(p,row,rows)
                    self.o._record_found(k,row,i,Observation("found",Resource(e.resource_id,i)))
                elif row["state"]=="deleting" and e.observation=="deleted":
                    self.o._record_deleted(k,row)
                elif row["state"]=="creating" and e.observation=="absent" and r["cancel"]:
                    with self.o.tx() as c:
                        c.execute("UPDATE steps SET state='absent' WHERE plan=? AND key=?",(k,row["key"]))
                        self.o._audit(c,k,"absent",row["key"])
            with self.o.tx() as c:
                rr=self.o._row(c,k)
                if ctl["full_started"]:
                    c.execute("UPDATE cleanup_plans SET status='NEEDS_APPROVAL',reason='cleanup_reapproval' WHERE run=? AND status='RUNNING'",(k,))
                    if rr["status"]!="ROLLED_BACK":
                        self.o._set(c,k,"BLOCKED","cleanup_reapproval")
                elif rr["cancel"] and not c.execute("SELECT 1 FROM steps WHERE plan=? AND state='creating'",(k,)).fetchone():
                    self.o._set(c,k,"CANCELLED","cancelled")
            return self.diagnose(k)

    def _control(self,k,expected_fence,desired,confirmed):
        if confirmed is not True:
            fail("approval_invalid")
        with self.o.runner():
            r,p,rows,ctl=self._read(k)
            if ctl["fence"]!=expected_fence or ctl["full_started"] or r["status"]=="ROLLED_BACK":
                fail("plan_changed")
            now=self.o._time()
            if now<r["last_seen"]:
                fail("clock_skew")
            if desired=="ready-demo":
                if not ctl["paused"] or r["cancel"] or r["rollback_approval"] is not None:
                    fail("approval_invalid")
                fresh=self.provider.preflight(p.scope,now)
                fresh.validate(now)
                if r["status"]!="COMPLETED":
                    # Original forward consent cannot be prolonged by resume.
                    self.o._safe_preflight(p)
                    if now>=r["expires"]:fail("approval_expired")
            # Pause first, then reconcile/close gateway. Resume clears only after exact readback.
            with self.o.tx() as c:
                c.execute("UPDATE lifecycle SET paused=1,fence=fence+1 WHERE plan=?",(k,))
                c.execute("UPDATE runs SET last_seen=? WHERE digest=?",(now,k))
                self.o._audit(c,k,"pause" if desired=="closed" else "resume-intent")
            ev=self._evidence(p,rows)
            if any(e.observation in ("unknown","conflict") for e in ev):
                fail("observation_unknown")
            e=ev[-1]
            if e.observation=="owned":
                i=self.o._intent(p,rows[-1],rows)
                observed=self.provider.ingress(e.resource_id,i)
                if observed not in ("ready-demo","closed"):fail("observation_unknown")
                if observed!=desired:
                    try:self.provider.set_ingress(e.resource_id,i,desired)
                    except Exception:pass
                if self.provider.ingress(e.resource_id,i)!=desired:fail("observation_unknown")
            elif desired=="ready-demo" and r["status"]=="COMPLETED":
                fail("ownership_conflict")
            if desired=="ready-demo":
                with self.o.tx() as c:
                    c.execute("UPDATE lifecycle SET paused=0 WHERE plan=?",(k,))
                    if r["reason"]=="paused":self.o._set(c,k,"RUNNING")
                    self.o._audit(c,k,"resumed")
            return self.diagnose(k)

    def pause(self,k,expected_fence,*,confirmed=False):
        return self._control(k,expected_fence,"closed",confirmed)

    def stop(self,k,expected_fence,*,confirmed=False):
        # Same independent synthetic stop marker; never claims provider shutdown.
        return self._control(k,expected_fence,"closed",confirmed)

    def resume(self,k,expected_fence,*,confirmed=False):
        return self._control(k,expected_fence,"ready-demo",confirmed)

    def _snapshot(self,k,observed):
        r,p,rows,ctl=self._read(k)
        if r["status"]=="ROLLED_BACK":fail("completed")
        if r["status"]!="COMPLETED" and not ctl["full_started"]:
            fail("cleanup_required")
        if observed<r["last_seen"]:fail("clock_skew")
        pf=self.provider.preflight(p.scope,observed)
        if pf.scope!=p.scope or "owned.rollback" not in pf.permissions:
            fail("permission_missing")
        # Cleanup lowers exposure even if billing/forward budget is unavailable.
        # It never creates or reopens resources; bind revision/facts to approval.
        ev=self._evidence(p,rows)
        if any(e.observation not in ("owned","deleted") for e in ev):
            fail("observation_unknown")
        if any(e.state=="deleting" and e.observation=="deleted" for e in ev):
            fail("cleanup_reapproval")  # recover receipt to journal first
        if self.provider.foreign_dependencies({e.resource_id for e in ev}):
            fail("dependency_in_use")
        ingress=self._ingress(p,rows,ev)
        if ingress not in ("ready-demo","closed","deleted"):
            fail("observation_unknown")
        with self.o.tx() as c:
            generation=c.execute("SELECT COUNT(*) FROM cleanup_plans WHERE run=?",(k,)).fetchone()[0]
        if generation>=30:fail("attempt_limit")
        return CleanupPlan(1,k,p.scope,p.installation,self.provider.identity,self.o.identity,
                           ctl["fence"],generation,observed,pf.facts,ingress,
                           tuple(reversed([e for e in ev if e.observation=="owned"])),
                           tuple(e for e in ev if e.observation=="deleted"))

    def prepare_cleanup(self,k):
        with self.o.runner():
            return self._snapshot(k,self.o._time())

    def approve_cleanup(self,plan,expected_digest,approval,*,confirmed=False):
        if type(plan) is not CleanupPlan or expected_digest!=plan.fingerprint or not fixture_id(approval) or confirmed is not True:
            fail("cleanup_confirmation")
        with self.o.runner():
            now=self.o._time()
            if not 0<=now-plan.observed<FRESH:
                fail("approval_expired")
            fresh=self._snapshot(plan.run,now)
            if asdict(fresh)|{"observed":plan.observed}!=asdict(plan):
                fail("cleanup_changed")
            with self.o.tx() as c:
                r=self.o._row(c,plan.run)
                if c.execute("SELECT 1 FROM approvals WHERE id=?",(approval,)).fetchone():
                    fail("approval_reused")
                # New approval invalidates any prior unexecuted consent for same installation.
                c.execute("UPDATE cleanup_plans SET status='NEEDS_APPROVAL',reason='cleanup_reapproval' WHERE run=? AND status IN ('APPROVED','RUNNING')",(plan.run,))
                c.execute("INSERT INTO approvals VALUES (?,?,?)",(approval,plan.run,"cleanup"))
                c.execute("INSERT INTO cleanup_plans VALUES (?,?,?,?,?,?,'APPROVED','')",
                          (expected_digest,plan.run,plan.body,approval,now,min(now+APPROVAL_TTL,plan.observed+FRESH)))
                c.execute("UPDATE lifecycle SET cleanup=?,full_started=1,paused=1 WHERE plan=?",(expected_digest,plan.run))
                c.execute("UPDATE runs SET last_seen=? WHERE digest=?",(now,plan.run))
                self.o._audit(c,plan.run,"cleanup-approved")
            return expected_digest

    def _cleanup_before(self,plan,start,expires):
        now=self.o._time()
        r,p,rows,ctl=self._read(plan.run)
        if now<r["last_seen"]:fail("clock_skew")
        if now>=expires:fail("approval_expired")
        if now-start>=MAX_RUN_SECONDS:fail("deadline")
        if ctl["cleanup"]!=plan.fingerprint or not ctl["full_started"]:fail("cleanup_changed")
        pf=self.provider.preflight(p.scope,now)
        if pf.scope!=p.scope or "owned.rollback" not in pf.permissions:fail("permission_missing")
        if pf.facts!=plan.facts:fail("cleanup_changed")
        with self.o.tx() as c:
            c.execute("UPDATE runs SET last_seen=? WHERE digest=?",(now,plan.run))
        return p,rows

    def execute_cleanup(self,plan,expected_digest):
        if type(plan) is not CleanupPlan or expected_digest!=plan.fingerprint:
            fail("cleanup_confirmation")
        k=plan.run
        with self.o.runner():
            start=self.o._time()
            with self.o.tx() as c:
                row=c.execute("SELECT * FROM cleanup_plans WHERE digest=?",(expected_digest,)).fetchone()
                if not row or row["body"]!=plan.body or row["run"]!=k:fail("cleanup_confirmation")
                if row["status"]=="DONE":return self.o._result(c,k)
                if row["status"]!="APPROVED":fail("cleanup_reapproval")
                exp=row["expires"]
                if exp!=min(row["approved"]+APPROVAL_TTL,plan.observed+FRESH):fail("journal_invalid")
                a=c.execute("SELECT plan,kind FROM approvals WHERE id=?",(row["approval"],)).fetchone()
                if not a or tuple(a)!=(k,"cleanup"):fail("journal_invalid")
                c.execute("UPDATE cleanup_plans SET status='RUNNING' WHERE digest=?",(expected_digest,))
                self.o._audit(c,k,"cleanup-start")
            try:
                # Revalidate exact snapshot before any mutation.
                self._cleanup_before(plan,start,exp)
                snap=self._snapshot(k,self.o._time())
                if snap.generation!=plan.generation+1 or (asdict(snap)|{"observed":plan.observed,"generation":plan.generation})!=asdict(plan):fail("cleanup_changed")
                p,rows=self._cleanup_before(plan,start,exp)
                if plan.ingress!="deleted":
                    rid=rows[-1]["id"];i=self.o._intent(p,rows[-1],rows)
                    state=self.provider.ingress(rid,i)
                    if state=="ready-demo":
                        try:self.provider.set_ingress(rid,i,"closed")
                        except Exception:fail("cleanup_reapproval")
                    if self.provider.ingress(rid,i)!="closed":fail("observation_unknown")
                for e in plan.remaining:
                    p,rows=self._cleanup_before(plan,start,exp)
                    row=next(x for x in rows if x["key"]==e.key)
                    i=self.o._intent(p,row,rows);rid=row["id"]
                    if rid!=e.resource_id or i.proof!=e.proof or row["state"] not in ("created","deleting"):
                        fail("cleanup_changed")
                    op=self.provider.delete_id(rid,i)
                    obs=self.o._normalize_observation(self.provider.observe_delete(rid,i,op))
                    if not self.o._found(obs,i,rid):fail("observation_unknown" if obs.status=="unknown" else "ownership_conflict")
                    if self.provider.foreign_dependencies({x.resource_id for x in plan.remaining+plan.deleted}):
                        fail("dependency_in_use")
                    with self.o.tx() as c:
                        if row["delete_attempts"]>=MAX_ATTEMPTS:fail("attempt_limit")
                        c.execute("UPDATE steps SET state='deleting',delete_attempts=delete_attempts+1 WHERE plan=? AND key=?",(k,e.key))
                        self.o._audit(c,k,"full-delete-intent",e.key)
                    err=""
                    try:self.provider.delete(rid,i,op)
                    except Exception as x:err=code(x)
                    obs=self.o._normalize_observation(self.provider.observe_delete(rid,i,op))
                    if obs.status=="deleted":self.o._record_deleted(k,row)
                    else:fail("observation_unknown" if obs.status=="unknown" else err or "cleanup_reapproval")
                    if err:fail("cleanup_reapproval") # new explicit consent even with exact lost-response receipt
                # Independently re-read every exact delete receipt and absence; cannot infer success from HTTP/ack.
                _,p,rows,_=self._read(k)
                ev=self._evidence(p,rows)
                if not all(e.state=="deleted" and e.observation=="deleted" for e in ev):
                    fail("observation_unknown")
                with self.o.tx() as c:
                    c.execute("UPDATE cleanup_plans SET status='DONE',reason='' WHERE digest=?",(expected_digest,))
                    self.o._set(c,k,"ROLLED_BACK")
                    return self.o._result(c,k)
            except Exception as e:
                reason=code(e)
                with self.o.tx() as c:
                    c.execute("UPDATE cleanup_plans SET status='NEEDS_APPROVAL',reason=? WHERE digest=?",(reason,expected_digest))
                return self.o._block(k,reason)
