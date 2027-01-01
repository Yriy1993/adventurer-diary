"""CLOUD-05E: opt-in, synthetic SQLite reconciliation over 05A's *same* ledger.
No network, cloud credentials, live meter, deployment, or public route.
A fixture attestation models a future independently enforced cost envelope;
it is not evidence that the actual provider has such controls.
"""
from dataclasses import dataclass, asdict
from decimal import Decimal, ROUND_CEILING
from hashlib import sha256
import json
import secrets
import sqlite3

from billing_readonly import decimal_value, exact_sum, multiply, Period
from financial_guard import (FinancialCompactService, Policy, TARIFF, MICRO,
    MONEY_FIELDS, QUOTA_UNITS, calendar, sql, one, MAX_RECOVERY, positive_int)
from server import encode, valid_id, Fault, fingerprint, MAX_REQUESTS

FIXTURE = "synthetic_verified_05e"
SCHEMA = "lag-fixture-v1"
MAX_SOURCE_IDS = 64


@dataclass(frozen=True)
class LagPolicy(Policy):
    """Must explicitly opt in; old Policy() stays strict 05A."""
    fixture_only: bool = False
    uncovered_cap: int = 2*MICRO   # proposed 4% of 50 RUB; 10 x default reserves
    external_ceiling: int = 500_000  # example positive synthetic allowance

    def __post_init__(self):
        super().__post_init__()
        if (self.fixture_only is not True or self.freshness!=300 or
                self.month!=50*MICRO or self.recovery_budget!=MICRO or
                not positive_int(self.uncovered_cap,self.month-self.recovery_budget) or
                not positive_int(self.external_ceiling,self.uncovered_cap) or
                self.external_ceiling+self.reserve>self.uncovered_cap):
            raise ValueError("isolated candidate policy")

    @property
    def key(self):
        # Candidate binds the exact verified tariff registry as well as policy.
        return sha256(encode({"schema":SCHEMA,"policy":asdict(self),"tariff":TARIFF}).encode()).hexdigest()


def check(ok,code):
    if not ok: raise ValueError(code)


def amount(v):
    return decimal_value({"value":v})


def micros(v):
    # Round up only when entering integer admission arithmetic; display stays exact.
    return int(multiply(amount(v),Decimal(MICRO)).to_integral_value(rounding=ROUND_CEILING))


def digest(v):
    return sha256(encode(v).encode()).hexdigest()


def integer(v):
    return type(v) is int and 0<=v<=2**53-1


def empty_state():
    return {"schema":SCHEMA,"baselines":{},"local":None,"report":None,
            "reportHigh":0,"external":None,"billingConcern":False,"conflict":None,"conflictPeriod":None,
            "proofSeen":{},"reportSeen":{}}


def immutable_row(row):
    return digest([row[k] for k in ("account","attempt","campaign","actor","session","ts",
                    "bytes","mode","reserved","cost","fence","op_id","op_fp")])


def included(row):
    # Only the candidate's validated billing inclusion proof is stored here.
    # No settlement on unknown/reserved or unverified 05A evidence.
    if row["state"] not in ("done","denied") or not row["evidence"]:return False
    try:
        p=json.loads(row["evidence"])
        return p["kind"]=="billing_inclusion" and p["source"]==FIXTURE
    except (ValueError,TypeError,KeyError):return False


class LagFinancialService(FinancialCompactService):
    """Same _reserve/_call/_limits/receipts/fence as 05A, via narrow hooks.
    Candidate schema uses the parent's fg_control snapshot and fg_attempt rows.
    Requires fresh local evidence and a separately proven cost envelope.
    """
    def __init__(self,store,account,server_key,deadline,operator_campaign,*,policy,clock=None):
        check(type(policy) is LagPolicy and policy.fixture_only,"explicit synthetic opt-in")
        super().__init__(store,account,server_key,deadline,operator_campaign,policy,clock)
        # Add only an actual finish marker to the same ledger. No second ledger.
        with sqlite3.connect(store.path) as db:
            db.execute("BEGIN IMMEDIATE")
            cols={r[1] for r in db.execute("PRAGMA table_info(fg_attempt)")}
            if "finished_at" not in cols:db.execute("ALTER TABLE fg_attempt ADD COLUMN finished_at INTEGER")
        # No implicit migration of an existing strict 05A database: digest differs.

    def _state(self,r):
        if r["snapshot"] is None:return empty_state()
        state=json.loads(r["snapshot"])
        check(isinstance(state,dict) and set(state)==set(empty_state()) and state["schema"]==SCHEMA,
              "candidate_state")
        check(isinstance(state["baselines"],dict) and len(state["baselines"])<=2,"baseline_history")
        check(all(isinstance(state[k],dict) and len(state[k])<=MAX_SOURCE_IDS for k in ("proofSeen","reportSeen")),"source_history")
        return state

    def _save(self,tx,state):
        sql(tx,"UPDATE fg_control SET snapshot=? WHERE account=?",(encode(state),self.account))

    def _current(self,state,now):
        return state["baselines"].get(str(calendar(now)[0]))

    def _integrity(self,tx,rows,pending=0):
        normal=[r for r in rows if r["mode"]=="normal"]
        recovery=[r for r in rows if r["mode"]=="recovery"]
        budget=tx.get("budget",(self.account,))
        check(budget and budget["requests"]==len(normal)+pending and
              len(normal)+pending<=MAX_REQUESTS and len(recovery)<=MAX_RECOVERY and
              len(normal)+len(recovery)==len(rows),"ledger_counter_mismatch")
        for r in rows:
            check(r["reserved"] in (0,self.policy.reserve) and r["cost"]==r["reserved"] and
                  r["state"] in ("done","denied","unknown","reserved"),"ledger_integrity")
            if r["state"] in ("done","denied"):
                check(integer(r["finished_at"]) and r["finished_at"]>=r["ts"],"finish_missing")
            else:check(r["finished_at"] is None and not r["evidence"],"unfinished_evidence")
            if r["evidence"]:
                check(included(r),"invalid_coverage_evidence")
                e=json.loads(r["evidence"]); ps,pe,_=calendar(r["ts"])
                check(e.get("attemptId")==r["attempt"] and e.get("periodStart")==ps and e.get("periodEnd")==pe and
                      integer(e.get("cutoff")) and r["finished_at"]<e["cutoff"]<=pe and micros(e["actual"])<=r["reserved"],
                      "invalid_coverage_evidence")
        return budget["requests"],len(recovery)

    def _normal_uncovered(self,rows):
        # Carry even completed but not provider-covered attempts across rollover.
        return sum(r["cost"] for r in rows if r["mode"]=="normal" and not included(r))

    def _prior_external(self,state,baseline):
        # A previous envelope that ended before month end cannot bound the gap.
        # If it reached rollover, retain its external upper until a proven closed
        # period cutoff. No release from a calendar change alone.
        prior=0
        for b in state["baselines"].values():
            if b["periodStart"]>=baseline["periodStart"] or b["cutoff"]==b["periodEnd"]:continue
            if b["validUntil"]<b["periodEnd"]:return None
            prior+=b["externalUpperMicro"]
        return prior

    def _upper(self,rows,baseline,state):
        carry=self._prior_external(state,baseline)
        check(carry is not None,"prior_external_unbounded")
        return baseline["grossHighMicro"]+baseline["externalUpperMicro"]+carry+self._normal_uncovered(rows)

    def _metrics_for_tx(self,tx,r,now,pending_charge=0):
        try:
            state=self._state(r); rows=self._attempts(tx)
            self._integrity(tx,rows,pending_charge)
            baseline=self._current(state,now)
            if tx.get("control",(self.account,))["stopped"]:return state,"emergency_stop"
            if state["conflict"]:return state,state["conflict"]
            if state["billingConcern"]:return state,"billed_above_envelope_unverified_overlap"
            matched={}
            for row in rows:
                if included(row):
                    ev=json.loads(row["evidence"])
                    proof=state["baselines"].get(str(ev["periodStart"]))
                    check(proof and proof["proofId"]==ev["proofId"] and proof["cutoff"]==ev["cutoff"],"inclusion_binding")
                    matched.setdefault(str(ev["periodStart"]),[]).append(amount(ev["actual"]))
            for period,values in matched.items():
                check(exact_sum(values)<=amount(state["baselines"][period]["gross"]),"inclusion_total")
            if baseline is None:return state,"baseline_period_unknown"
            carry=self._prior_external(state,baseline)
            if carry is None:return state,"prior_external_unbounded"
            # Provisional billing is not a cutoff. Excess is a conservative red flag,
            # even if UTC-vs-Moscow overlap isn't proven. Never subtract it.
            report=state["report"]
            if (report and report["periodStart"]<baseline["periodEnd"] and
                    report["requestedEndExclusive"]>baseline["periodStart"]):
                if state["reportHigh"]>self._upper(rows,baseline,state)+self.policy.recovery_budget:
                    return state,"billed_above_envelope_unverified_overlap"
            if now>=baseline["validUntil"]:return state,"bound_expired"
            local=state["local"]
            if (not local or local["periodStart"]!=calendar(now)[0] or
                    not 0<=now-local["asOf"]<=self.policy.freshness):
                return state,"local_counters_stale"
            immutable={a["attempt"]:immutable_row(a) for a in rows}
            if any(immutable.get(k)!=v for k,v in local["rows"].items()):
                return state,"local_counter_integrity"
            external=state["external"]
            if external and external["upperObservedMicro"]>external["boundAtObservation"]:
                return state,"external_bound_exceeded"
            if self._normal_uncovered(rows)+baseline["externalUpperMicro"]+carry>self.policy.uncovered_cap:
                return state,"uncovered_limit"
            if self._upper(rows,baseline,state)>min(self.policy.month-self.policy.recovery_budget,self.policy.monthly[0]):
                return state,"monthly_limit"
            return state,None
        except (ValueError,KeyError,TypeError,Fault,OverflowError,sqlite3.Error):
            return None,"local_counter_integrity"

    def _account_month_extra(self,rows,now,snap):
        baseline=self._current(snap,now)
        start,_,_=calendar(now)
        # Parent still performs all the original scoped/local/concurrency caps.
        # Replace ONLY account-month additive term so included amounts aren't counted twice.
        old_sum=sum(r["cost"] for r in rows if r["mode"]=="normal" and
                    (r["ts"]>=start or r["state"] in ("reserved","unknown")))
        return self._upper(rows,baseline,snap)-old_sum

    def _limits(self,rows,keys,now,size,snap,mode):
        if mode=="normal":
            baseline=self._current(snap,now) if snap else None
            if not baseline:return "baseline_period_unknown"
            carry=self._prior_external(snap,baseline)
            if carry is None:return "prior_external_unbounded"
            if (self._normal_uncovered(rows)+baseline["externalUpperMicro"]+carry+
                    self.policy.reserve>self.policy.uncovered_cap):
                return "uncovered_limit"
        return super()._limits(rows,keys,now,size,snap,mode)

    def _remember_problem(self,tx,r,state,problem):
        if problem=="billed_above_envelope_unverified_overlap" and state is not None and not state["billingConcern"]:
            state["billingConcern"]=True
            self._save(tx,state)
        self._latch(tx,r,problem)

    def _record(self,tx,id,keys,now,size,mode,hold,state,fence,op=None):
        super()._record(tx,id,keys,now,size,mode,hold,state,fence,op)
        if state=="denied":
            sql(tx,"UPDATE fg_attempt SET finished_at=? WHERE account=? AND attempt=?",
                (now,self.account,id))

    def _finish(self,tx,id,state):
        super()._finish(tx,id,state)
        if state=="done":
            sql(tx,"UPDATE fg_attempt SET finished_at=? WHERE account=? AND attempt=? AND state='done' AND finished_at IS NULL",
                (self._now(),self.account,id))

    def _confirm_receipt(self,tx,op):
        super()._confirm_receipt(tx,op)
        # Conservative finish marker is the time of matching receipt observation.
        sql(tx,"UPDATE fg_attempt SET finished_at=? WHERE account=? AND campaign=? AND actor=? AND op_id=? AND op_fp=? AND state='done' AND finished_at IS NULL",
            (self._now(),self.account,op["scope"]["campaignId"],op["scope"]["actorId"],op["id"],fingerprint(op)))

    def _reserve(self,tx,action,raw,bearer,authorize,id,mode):
        # Preserve the parent's admission transaction and single ledger. A
        # duplicate charged ingress is one *distinct* observed denied cost event,
        # not another work execution. Bound unreserved ingress in the external envelope.
        r=self._guard(tx)
        try:
            rows=self._attempts(tx); before,_=self._integrity(tx,rows)
        except (ValueError,Fault):
            self._latch(tx,r,"local_counter_integrity");return 503,"unavailable"
        result=super()._reserve(tx,action,raw,bearer,authorize,id,mode)
        after=tx.get("budget",(self.account,))["requests"]
        if mode=="normal" and after==before+1 and len(self._attempts(tx))==len(rows):
            self._record(tx,secrets.token_hex(16),("","",""),self._now(),0,"normal",0,"denied",self._guard(tx)["fence"])
        try:self._integrity(tx,self._attempts(tx))
        except (ValueError,Fault):
            self._latch(tx,self._guard(tx),"local_counter_integrity");return 503,"unavailable"
        if mode=="normal" and result[0]==429:
            # Parent only latches day/month. Candidate also latches exposure exhaustion.
            current=self._guard(tx); snap,problem=self._metrics_for_tx(tx,current,self._now())
            if problem:self._remember_problem(tx,current,snap,problem)
            elif self._limits(self._attempts(tx),("","",""),self._now(),0,snap,mode)=="uncovered_limit":
                self._latch(tx,current,"uncovered_limit")
        return result

    def accept_verified_snapshot(self,snapshot):
        # Can't accidentally use old 05A live/demo route or grant-driven snapshot as proof.
        raise ValueError("candidate requires separately verified fixture envelope")

    def reconcile_verified(self,attempt,reading):
        # Per-attempt observed amount alone never releases an aggregate reservation.
        raise ValueError("candidate requires matching authoritative aggregate inclusion")

    def observe_local_counters(self):
        """Trusted local foreground checkpoint, independent of billing fetch.
        Never called by player/GM, never auto-refreshes on ordinary game requests.
        """
        def work(tx):
            r=self._guard(tx); now=self._time(tx,r); state=self._state(r)
            rows=self._attempts(tx)
            try:
                normal,recovery=self._integrity(tx,rows)
                previous=state["local"]
                if previous:
                    current={a["attempt"]:immutable_row(a) for a in rows}
                    check(all(current.get(k)==v for k,v in previous["rows"].items()),"local_counter_integrity")
                    if (previous["periodStart"]!=calendar(now)[0] or
                            now-previous["asOf"]>self.policy.freshness):
                        self._latch(tx,r,"local_counters_stale")
                state["local"]={"asOf":now,"periodStart":calendar(now)[0],"normal":normal,
                    "recovery":recovery,"rows":{a["attempt"]:immutable_row(a) for a in rows}}
                self._save(tx,state)
                return {"accepted":True,"asOf":now*1000}
            except ValueError:
                self._latch(tx,r,"local_counter_integrity")
                return {"accepted":False,"reason":"local_counter_integrity"}
        return self.store.transact(work,tag="lag-local-checkpoint")

    def accept_verified_baseline(self,p):
        """PRIVATE, artificial authoritative proof, not a 05D Billing report.
        Full-account coverage from local period start to exclusive cutoff;
        separately attested upper for all post-cutoff work AND out-of-ledger
        exposure until validity deadline. Never inferred from time/fetch.
        """
        keys={"proofId","revision","source","accountRef","scope","currency","timezone",
            "tariffVersion","periodStart","periodEnd","coverageStart","cutoff","issuedAt",
            "validUntil","gross","externalUpper","attemptUpperMicro","coverage","included"}
        check(isinstance(p,dict) and set(p)==keys,"proof_shape")
        check((p["source"],p["accountRef"],p["scope"],p["currency"],p["timezone"],p["tariffVersion"],p["coverage"])==
              (FIXTURE,self.account,"account","RUB","UTC+03:00",TARIFF["version"],"complete_before_exclusive_cutoff"),
              "proof_scope")
        valid_id(p["proofId"])
        check(all(integer(p[k]) for k in ("revision","periodStart","periodEnd","coverageStart","cutoff","issuedAt","validUntil","attemptUpperMicro"))
              and p["revision"]>0,"proof_time")
        gross=amount(p["gross"]); gross_micro=micros(p["gross"]); external_micro=micros(p["externalUpper"])
        check(0<external_micro<=self.policy.external_ceiling and
              0<p["attemptUpperMicro"]<=self.policy.reserve,"unproven_bound")
        check(isinstance(p["included"],list) and len(p["included"])<=MAX_REQUESTS+MAX_RECOVERY,"inclusion_size")
        proof_digest=digest(p)
        def work(tx):
            r=self._guard(tx); now=self._time(tx,r); state=self._state(r)
            start,end,_=calendar(now); prior,_,_=calendar(start-1)
            ps,pe,_=calendar(p["periodStart"])
            check(ps==p["periodStart"]==p["coverageStart"] and pe==p["periodEnd"] and ps in (start,prior)
                  and ps<=p["cutoff"]<=min(pe,now) and p["cutoff"]<=p["issuedAt"]<=now<p["validUntil"]<=self.deadline
                  and (ps!=start or p["validUntil"]<=pe),"proof_period")
            key=str(ps); old=state["baselines"].get(key)
            if old:
                if p["revision"]<old["revision"]:return {"accepted":False,"reason":"older_proof"}
                if p["revision"]==old["revision"] and proof_digest==old["digest"]:
                    return {"accepted":True,"duplicate":True}
            def conflict(reason):
                if state["conflict"] is None or state["conflict"] in ("baseline_conflict","inclusion_conflict"):
                    state["conflict"]=reason; state["conflictPeriod"]=ps
                self._save(tx,state)
                self._latch(tx,r,reason)
                return {"accepted":False,"reason":reason}
            if p["proofId"] in state["proofSeen"] or (old and (p["revision"]==old["revision"] or p["cutoff"]<old["cutoff"])):
                return conflict("baseline_conflict")
            if len(state["proofSeen"])>=MAX_SOURCE_IDS:return conflict("proof_history_full")
            rows=self._attempts(tx); self._integrity(tx,rows)
            by_id={x["attempt"]:x for x in rows}
            matched={}; used=set(); actuals=[]
            try:
                for m in p["included"]:
                    check(isinstance(m,dict) and set(m)=={"attemptId","evidenceId","campaign","actor","session","mode","opId","opFingerprint","actual"},"inclusion_fields")
                    aid=valid_id(m["attemptId"]); ev=valid_id(m["evidenceId"]); x=by_id.get(aid)
                    check(aid not in matched and ev not in used and x and
                          x["state"] in ("done","denied") and integer(x["finished_at"]) and
                          ps<=x["ts"]<=x["finished_at"]<p["cutoff"],"inclusion_cutoff")
                    check((m["campaign"],m["actor"],m["session"],m["mode"],m["opId"],m["opFingerprint"])==
                          tuple(x[k] for k in ("campaign","actor","session","mode","op_id","op_fp")),"inclusion_identity")
                    actual=amount(m["actual"])
                    check(micros(m["actual"])<=x["reserved"],"reserve_exceeded")
                    record={"kind":"billing_inclusion","source":FIXTURE,"evidenceId":ev,
                        "attemptId":aid,"periodStart":ps,"periodEnd":pe,"cutoff":p["cutoff"],
                        "proofId":p["proofId"],"actual":format(actual,"f")}
                    if x["evidence"]:
                        previous=json.loads(x["evidence"])
                        check(previous["periodStart"]==ps and previous["evidenceId"]==ev and
                              amount(previous["actual"])==actual,"inclusion_correction")
                    check(not any(y["attempt"]!=aid and y["evidence"] and json.loads(y["evidence"])["evidenceId"]==ev for y in rows),
                          "duplicate_evidence")
                    matched[aid]=record; used.add(ev);actuals.append(actual)
                # A correcting authoritative proof cannot silently revoke a matched row.
                for x in rows:
                    if included(x) and json.loads(x["evidence"])["periodStart"]==ps:
                        check(x["attempt"] in matched,"inclusion_correction")
                check(exact_sum(actuals)<=gross,"inclusion_exceeds_gross")
            except (ValueError,KeyError,TypeError,Fault) as exc:
                return conflict("reserve_exceeded" if str(exc)=="reserve_exceeded" else "inclusion_conflict")
            if old is None and len(state["baselines"])>=2:return conflict("proof_history_full")
            if any(k!=key and other["proofId"]==p["proofId"] for k,other in state["baselines"].items()):
                return conflict("baseline_conflict")
            obs=state["external"]
            resolve_obs=False
            if obs and obs["periodStart"]==ps:
                excess=obs["upperObservedMicro"]>obs["boundAtObservation"]
                if excess:
                    # Same-cutoff independently proven larger bound OR a new
                    # authoritative cutoff strictly beyond observed interval
                    # whose gross covers old baseline + cumulative outside spend.
                    resolves_same=(obs["cutoff"]==p["cutoff"] and external_micro>=obs["upperObservedMicro"])
                    resolves_cutoff=(old and p["cutoff"]>obs["asOf"] and
                        gross_micro>=old["grossHighMicro"]+obs["upperObservedMicro"])
                    if not (resolves_same or resolves_cutoff):
                        self._latch(tx,r,"external_bound_exceeded")
                        return {"accepted":False,"reason":"external_bound_exceeded"}
                    resolve_obs=resolves_cutoff
                elif obs["cutoff"]!=p["cutoff"]:
                    # Full new authoritative coverage of the observed interval.
                    check(p["cutoff"]>obs["asOf"],"observation_cutoff")
                    resolve_obs=True
            # All validation above, then atomic inclusion evidence on existing rows.
            for aid,record in matched.items():
                sql(tx,"UPDATE fg_attempt SET evidence=? WHERE account=? AND attempt=?",
                    (encode(record),self.account,aid))
            state["proofSeen"][p["proofId"]]=proof_digest
            state["baselines"][key]={"proofId":p["proofId"],"revision":p["revision"],"digest":proof_digest,
                "periodStart":ps,"periodEnd":pe,"cutoff":p["cutoff"],"issuedAt":p["issuedAt"],
                "validUntil":p["validUntil"],"gross":format(gross,"f"),
                "grossHighMicro":max(gross_micro,old["grossHighMicro"] if old else 0),
                "externalUpperMicro":external_micro,"attemptUpperMicro":p["attemptUpperMicro"]}
            if ps==start:
                if old is None and any(k!=key for k in state["baselines"]):
                    self._latch(tx,r,"period_changed")
                elif old and now>=old["validUntil"]:self._latch(tx,r,"bound_expired")
                # A new current proof cannot erase observed excess merely by moving cutoff.
            if obs and obs["periodStart"]==ps:
                if resolve_obs:state["external"]=None
                elif obs["cutoff"]==p["cutoff"]:
                    obs["boundAtObservation"]=external_micro
            elif obs and obs["upperObservedMicro"]<=obs["boundAtObservation"] and ps==start and obs["periodStart"]<ps:
                # The prior envelope stays reserved separately until proven closure.
                state["external"]=None
            if state["conflict"] in ("baseline_conflict","inclusion_conflict") and state["conflictPeriod"]==ps:
                state["conflict"]=None; state["conflictPeriod"]=None  # higher consistent proof, never auto-resume
            self._save(tx,state)
            next_state,problem=self._metrics_for_tx(tx,self._guard(tx),now)
            if problem:self._remember_problem(tx,self._guard(tx),next_state,problem)
            return {"accepted":True,"coveredCount":len(matched)}
        return self.store.transact(work,tag="lag-authoritative-baseline")

    def accept_external_observation(self,x):
        """Separate trusted observation, never decreases independent upper."""
        check(isinstance(x,dict) and set(x)=={"source","accountRef","scope","periodStart","cutoff","asOf","amount"} and
              (x["source"],x["accountRef"],x["scope"])==(FIXTURE,self.account,"account"),"observation_scope")
        value=micros(x["amount"])
        def work(tx):
            r=self._guard(tx); now=self._time(tx,r); state=self._state(r); b=self._current(state,now)
            check(b and all(integer(x[k]) for k in ("asOf","periodStart","cutoff")) and
                  (x["periodStart"],x["cutoff"])==(b["periodStart"],b["cutoff"]) and b["cutoff"]<=x["asOf"]<=now,"observation_period")
            old=state["external"]
            if old and (old["periodStart"],old["cutoff"])!=(b["periodStart"],b["cutoff"]):
                if old["upperObservedMicro"]>old["boundAtObservation"]:
                    return {"accepted":False,"reason":"prior_external_bound_exceeded"}
                old=None
            if old and x["asOf"]<old["asOf"]:return {"accepted":False,"reason":"older_observation"}
            if old and x["asOf"]==old["asOf"] and x["amount"]!=old["amount"]:
                state["conflict"]="external_observation_conflict";state["conflictPeriod"]=b["periodStart"];self._save(tx,state)
                self._latch(tx,r,state["conflict"]);return {"accepted":False,"reason":state["conflict"]}
            state["external"]={**{k:x[k] for k in ("periodStart","cutoff","asOf","amount")},
                "upperObservedMicro":max(value,old["upperObservedMicro"] if old else 0),
                "boundAtObservation":b["externalUpperMicro"]}
            self._save(tx,state)
            if state["external"]["upperObservedMicro"]>b["externalUpperMicro"]:
                self._latch(tx,r,"external_bound_exceeded")
            return {"accepted":True}
        return self.store.transact(work,tag="lag-external-observation")

    def accept_billing_report(self,account_ref,sequence,report_id,report):
        """Private 05D normalized informational report, not a proof. Producer
        sequence orders delivery, not asOf; unknown cutoff remains unknown.
        """
        check(account_ref==self.account and integer(sequence) and sequence>0,"report_scope")
        valid_id(report_id)
        check(isinstance(report,dict) and report.get("scope")=="account" and report.get("currency")=="RUB" and
              report.get("providerWatermark") is None,"report_scope")
        coverage=report.get("coverage",{})
        from datetime import date
        try:
            p=Period(date.fromisoformat(coverage["start"]),date.fromisoformat(coverage["endInclusive"]))
            check(coverage==p.coverage(),"report_period")
        except (KeyError,TypeError,ValueError):raise ValueError("report_period") from None
        check(set(report["fetchAt"])=={"account","sku"} and all(integer(v) for v in report["fetchAt"].values()),"report_fetch")
        result_money={}
        for k in MONEY_FIELDS:
            v=report["money"][k]
            check(v["source"]=="billed_preliminary" and v["asOf"] is None and v["quality"] in ("actual","unavailable"),"report_quality")
            if v["quality"]=="actual":
                check(k not in ("forecast","grantRemaining"),"unsupported_actual")
                result_money[k]={"value":format(amount(v["value"]),"f"),"quality":"actual","asOf":None}
            else:
                check(v["value"] is None,"unknown_not_zero")
                result_money[k]={"value":None,"quality":"unavailable","asOf":None}
        known=[result_money[k]["value"] for k in ("charges","payable","grantsApplied","discounts")]
        gross,expense,grant,discount=[amount(v) if v is not None else None for v in known]
        if gross is not None and expense is not None:
            check(expense<=gross,"report_expense")
            known_reduction=[v for v in (grant,discount) if v is not None]
            check(exact_sum([expense,*known_reduction])<=gross,"report_credit")
            if grant is not None and discount is not None:
                check(exact_sum([expense,grant,discount])==gross,"report_credit")
        # Preserve normalized quota info without granting actual admission.
        quotas={}
        for k,u in QUOTA_UNITS.items():
            q=report["quotas"][k]; m=q["matchedBilledQuantity"]
            check(q["unit"]==u and m["source"]=="billed_preliminary" and m["asOf"] is None and m["quality"] in ("actual","unavailable"),"quota_quality")
            check(m["quality"]=="actual" or m["value"] is None,"unknown_not_zero")
            quotas[k]={"value":format(amount(m["value"]),"f") if m["quality"]=="actual" else None,
                       "quality":m["quality"],"unit":u,"asOf":None}
        grouping=report["dailyGrouping"]
        check(grouping["account"] in ("UTC","UTC+03:00","unavailable") and
              isinstance(grouping["sku"],list) and len(grouping["sku"])<=3 and
              all(v in ("UTC","UTC+03:00","unavailable") for v in grouping["sku"]),"report_grouping")
        clean={"sequence":sequence,"reportId":report_id,"periodStart":coverage["periodStart"]//1000,
               "requestedEndExclusive":coverage["requestedEndExclusive"]//1000,"coverage":coverage,
               "dailyGrouping":grouping,"fetchAt":report["fetchAt"],"money":result_money,"matchedBilled":quotas,
               "watermark":None}
        clean["digest"]=digest(clean)
        def work(tx):
            r=self._guard(tx); now=self._time(tx,r); state=self._state(r)
            check(p.end<=Period.current(now).end and
                  all(coverage["periodStart"]<=v<=now*1000 for v in clean["fetchAt"].values()),"report_period_or_fetch")
            old=state["report"]
            if old:
                if clean["periodStart"]<old["periodStart"] or sequence<old["sequence"]:
                    return {"accepted":False,"reason":"late_or_out_of_order"}
                if sequence==old["sequence"]:
                    if clean["digest"]==old["digest"]:return {"accepted":True,"duplicate":True}
                    # No overwriting contradictory data; independent proof remains untouched.
                    return {"accepted":False,"reason":"conflicting_report"}
            if clean["reportId"] in state["reportSeen"]:return {"accepted":False,"reason":"duplicate_id_conflict"}
            if len(state["reportSeen"])>=MAX_SOURCE_IDS:return {"accepted":False,"reason":"report_history_full"}
            state["reportSeen"][clean["reportId"]]=clean["digest"]
            gross=result_money["charges"]["value"]
            high=micros(gross) if gross is not None else 0
            state["reportHigh"]=max(high,state["reportHigh"] if old and old["periodStart"]==clean["periodStart"] else 0)
            state["report"]=clean
            # This red flag may be an unverified period overlap. Preserve it until
            # separate reconciliation rather than let UTC-month rollover erase it.
            b=self._current(state,now)
            if b and clean["periodStart"]<b["periodEnd"] and clean["requestedEndExclusive"]>b["periodStart"]:
                carry=self._prior_external(state,b)
                if carry is not None and state["reportHigh"]>self._upper(self._attempts(tx),b,state)+self.policy.recovery_budget:
                    state["billingConcern"]=True
            self._save(tx,state)
            next_state,problem=self._metrics_for_tx(tx,self._guard(tx),now)
            if problem:self._remember_problem(tx,r,next_state,problem)
            return {"accepted":True}
        return self.store.transact(work,tag="lag-billing-information")

    def _status(self,tx,r,now):
        state,problem=self._metrics_for_tx(tx,r,now)
        rows=self._attempts(tx); state=state or empty_state()
        baseline=self._current(state,now); local=state["local"]; report=state["report"]
        uncovered=self._normal_uncovered(rows)
        if problem:self._remember_problem(tx,r,state,problem);r=self._guard(tx)
        elif baseline and self._limits(rows,("","",""),now,0,state,"normal") in ("uncovered_limit","monthly_limit","daily_limit"):
            self._latch(tx,r,self._limits(rows,("","",""),now,0,state,"normal"));r=self._guard(tx)
        def estimate(v):return {"quality":"estimate","valueMicro":v} if v is not None else {"quality":"unavailable","valueMicro":None}
        carry=self._prior_external(state,baseline) if baseline else None
        bound=self._upper(rows,baseline,state) if baseline and carry is not None else None
        actuals=[] if problem=="local_counter_integrity" else [amount(json.loads(a["evidence"])["actual"]) for a in rows if included(a) and
                 calendar(a["ts"])[0]==calendar(now)[0]]
        actual_covered={"quality":"actual","source":"synthetic_authoritative_inclusion","value":format(exact_sum(actuals),"f"),
                        "includedInBaseline":True} if actuals and problem!="local_counter_integrity" else {"quality":"unavailable","value":None}
        warnings=[]
        if not problem and baseline and carry is not None:
            for kind,n,limit in (("normal_month",bound,min(self.policy.month-self.policy.recovery_budget,self.policy.monthly[0])),
                ("uncovered_exposure",uncovered+baseline["externalUpperMicro"]+carry,self.policy.uncovered_cap)):
                level=next((x for x in reversed(self.policy.thresholds) if n*100>=limit*x),0)
                if level:warnings.append({"kind":kind,"level":level,"quality":"estimate","valueMicro":n,"limitMicro":limit})
        return {"sourceType":SCHEMA,"productionEnabled":False,"scope":"account","currency":"RUB",
            "paused":bool(r["paused"]),"reason":r["reason"],"critical":problem,"fence":r["fence"],
            "targetMicro":self.policy.month,"recoveryReserveMicro":self.policy.recovery_budget,
            "tariffVersion":TARIFF["version"],"localAsOf":local["asOf"]*1000 if local else None,
            "localCounterQuality":"actual" if local else "unavailable","localCounterSource":"operational_observed",
            "localCounters":{"normal":len([a for a in rows if a["mode"]=="normal"]),
                "recovery":len([a for a in rows if a["mode"]=="recovery"]),
                "readAt":now*1000,"checkpointNormal":local["normal"] if local else None,
                "checkpointRecovery":local["recovery"] if local else None,
                "fresh":bool(local and local["periodStart"]==calendar(now)[0] and 0<=now-local["asOf"]<=self.policy.freshness)
                        and problem not in ("local_counter_integrity","local_counters_stale")},
            "permanentStop":bool(tx.get("control",(self.account,))["stopped"]),
            "ledger":{"uncovered":estimate(uncovered if problem!="local_counter_integrity" else None),"inflight":sum(a["state"] in ("reserved","unknown") for a in rows),
                      "coveredCount":sum(included(a) for a in rows),
                      "coveredAttributedGross":actual_covered,
                      "observedUnreservedDenials":sum(a["state"]=="denied" and a["reserved"]==0 for a in rows),
                      "recovery":estimate(sum(a["cost"] for a in rows if a["mode"]=="recovery"))},
            "providerBilled":{**{k:report[k] for k in ("coverage","dailyGrouping","fetchAt","money","matchedBilled","watermark")},
                "source":"billed_preliminary"} if report else None,
            "baseline":{"quality":"actual","source":"synthetic_authoritative","gross":baseline["gross"],"authoritativeCutoff":baseline["cutoff"]*1000,
                "periodStart":baseline["periodStart"]*1000,"periodEnd":baseline["periodEnd"]*1000} if baseline else None,
            "externalObserved":{"quality":"actual","source":"operational_observed","value":state["external"]["amount"],"asOf":state["external"]["asOf"]*1000} if state["external"] else {"quality":"unavailable","value":None,"asOf":None},
            "externalUpper":estimate(baseline["externalUpperMicro"] if baseline else None),
            "priorExternalCarry":estimate(carry),
            "externalUnobservableRisk":"not_proven_in_production",
            "conservativeGrossUpper":estimate(bound) if not problem else estimate(None),
            "uncoveredCapMicro":self.policy.uncovered_cap,
            "freshnessSeconds":self.policy.freshness,"thresholds":list(self.policy.thresholds),"warnings":warnings,
            "exactCombinedTotal":{"quality":"unavailable","value":None}}
