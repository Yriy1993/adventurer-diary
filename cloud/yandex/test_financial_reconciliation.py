"""Deterministic 05E fixture only; no provider credentials or real data."""
import concurrent.futures
import json
import sqlite3
import threading
import unittest
from dataclasses import replace
from datetime import datetime
from decimal import Decimal
import test_financial_guard as fixtures
from billing_readonly import Period
from financial_guard import Policy,MICRO,TZ,TARIFF,QUOTA_UNITS,MONEY_FIELDS,calendar
from financial_reconciliation import LagPolicy,LagFinancialService,FIXTURE,micros
from server import encode,Fault


class ReconcileTests(unittest.TestCase):
    def setup(self,policy=None,now=None):
        f=fixtures.FinanceTests()
        f.open=lambda:LagFinancialService(f.store,"account-a",f.key,f.end,"campaign",policy=f.policy,clock=lambda:f.now)
        f.setup(policy or LagPolicy(fixture_only=True),now=now)
        self.f=f; self.addCleanup(f.doCleanups)
        self.seq=0
        self.assertEqual(f.policy.freshness,300)
    def proof(self,*,revision=None,gross="0",external="0.5",included=(),period=None,cutoff=None,**overrides):
        f=self.f
        self.seq+=1
        ps,pe,_=calendar(f.now if period is None else period)
        cut=min(f.now,pe) if cutoff is None else cutoff
        valid=min(f.end,pe) if ps==calendar(f.now)[0] else f.end
        p={"proofId":f"proof-{self.seq}","revision":revision or self.seq,"source":FIXTURE,
           "accountRef":"account-a","scope":"account","currency":"RUB","timezone":"UTC+03:00",
           "tariffVersion":TARIFF["version"],"periodStart":ps,"periodEnd":pe,"coverageStart":ps,
           "cutoff":cut,"issuedAt":f.now,"validUntil":valid,"gross":gross,"externalUpper":external,
           "attemptUpperMicro":f.policy.reserve,"coverage":"complete_before_exclusive_cutoff","included":list(included)}
        return {**p,**overrides}
    def baseline(self,**kwargs):
        p=self.proof(**kwargs)
        self.assertTrue(self.f.service.accept_verified_baseline(p)["accepted"])
        return p
    def enable(self,**kwargs):
        p=self.baseline(**kwargs); f=self.f
        self.assertTrue(f.service.observe_local_counters()["accepted"])
        self.assertEqual(f.control("resume",fence=f.status()["fence"])[0],200)
        return p
    def include(self,row,actual="0.03",ev="ev-1"):
        return {"attemptId":row["attempt"],"evidenceId":ev,"campaign":row["campaign"],
                "actor":row["actor"],"session":row["session"],"mode":row["mode"],"opId":row["op_id"],
                "opFingerprint":row["op_fp"],"actual":actual}
    def report(self,gross="0.10",payable="0",*,when=None):
        f=self.f;p=Period.current(f.now if when is None else when)
        def mv(v=None):return {"source":"billed_preliminary","value":v,"quality":"actual" if v is not None else "unavailable","asOf":None}
        money={k:mv() for k in MONEY_FIELDS};money["charges"]=mv(gross);money["payable"]=mv(payable)
        money["grantsApplied"]=mv(gross);money["discounts"]=mv("0")
        return {"scope":"account","currency":"RUB","providerWatermark":None,"coverage":p.coverage(),
                "fetchAt":{"account":f.now*1000,"sku":f.now*1000},"money":money,
                "dailyGrouping":{"account":"UTC+03:00","sku":["UTC+03:00"]},
                "quotas":{k:{"unit":unit,"matchedBilledQuantity":mv()} for k,unit in QUOTA_UNITS.items()}}
    def send_report(self,seq=1,report=None,id=None):
        return self.f.service.accept_billing_report("account-a",seq,id or f"bill-{seq}",report or self.report())
    def observe_external(self,value,baseline,as_of=None):
        return self.f.service.accept_external_observation({"source":FIXTURE,"accountRef":"account-a","scope":"account",
                 "periodStart":baseline["periodStart"],"cutoff":baseline["cutoff"],
                 "asOf":self.f.now if as_of is None else as_of,"amount":value})
    def test_explicit_opt_in_and_strict_defaults(self):
        with self.assertRaises(ValueError):LagPolicy()
        with self.assertRaises(ValueError):LagPolicy(fixture_only=True,freshness=301)
        self.assertEqual((Policy().freshness,Policy().month,Policy().recovery_budget),(300,50*MICRO,MICRO))
        self.setup()
        with self.assertRaises(ValueError):self.f.service.accept_verified_snapshot(self.f.snapshot())
        self.assertEqual(self.f.read()[0],429)
    def test_missing_baseline_external_or_local_stops(self):
        self.setup();f=self.f
        f.service.observe_local_counters()
        self.assertEqual(f.control("resume",fence=f.status()["fence"])[0],429)
        with self.assertRaises(ValueError):f.service.accept_verified_baseline(self.proof(external=None))
        with self.assertRaises(ValueError):f.service.accept_verified_baseline(self.proof(external="0"))
        with self.assertRaises(ValueError):f.service.accept_verified_baseline(self.proof(external="0.500001"))
        self.baseline()
        self.assertEqual(f.read()[0],429)
        self.assertTrue(f.status()["paused"])
    def test_delayed_billing_with_proven_independent_local_envelope(self):
        self.setup();f=self.f;self.enable()
        self.assertTrue(self.send_report()["accepted"])
        self.assertEqual(f.read()[0],200)
        st=f.status();self.assertEqual(st["conservativeGrossUpper"]["valueMicro"],700000)
        self.assertIsNone(st["providerBilled"]["watermark"]);self.assertIsNone(st["exactCombinedTotal"]["value"])
        self.assertEqual(st["providerBilled"]["money"]["charges"]["value"],"0.10")
        self.assertEqual(st["externalObserved"]["quality"],"unavailable")
        self.assertEqual(st["providerBilled"]["matchedBilled"]["ydbRU"]["quality"],"unavailable")
        self.assertFalse(st["productionEnabled"])
    def test_precise_round_up_and_missing_not_zero(self):
        self.assertEqual(micros("0.000000000000000000000000000001"),1)
        self.assertEqual(micros("0.200000000000000000000000000001"),200001)
        self.assertEqual(micros("0"),0)
        self.setup();f=self.f;self.enable()
        r=self.report();r["money"]["charges"]={"source":"billed_preliminary","quality":"unavailable","value":None,"asOf":None}
        self.assertTrue(self.send_report(report=r)["accepted"])
        self.assertIsNone(f.status()["providerBilled"]["money"]["charges"]["value"])
    def test_bad_scope_cutoff_tariff_and_timezone(self):
        self.setup();f=self.f
        for changes in ({"scope":"campaign"},{"accountRef":"another"},{"timezone":"UTC"},
                        {"tariffVersion":"unknown"},{"source":"actual_provider"},{"coverage":"partial"},
                        {"cutoff":f.now+1},{"coverageStart":calendar(f.now)[0]+1},
                        {"attemptUpperMicro":f.policy.reserve+1}):
            with self.subTest(changes=changes),self.assertRaises(ValueError):
                f.service.accept_verified_baseline(self.proof(**changes))
        self.assertEqual(f.read()[0],429)
    def test_fetch_does_not_refresh_local_counters(self):
        self.setup();f=self.f;self.enable()
        f.advance(301)
        self.assertTrue(self.send_report()["accepted"])
        self.assertEqual(f.read()[0],429);self.assertEqual(f.status()["critical"],"local_counters_stale")
        f.service.observe_local_counters()
        self.assertEqual(f.read()[0],429)
        self.assertEqual(f.control("resume",fence=f.status()["fence"])[0],200)
        self.assertEqual(f.read()[0],200)
    def test_refresh_after_gap_requires_explicit_resume_without_game_attempt(self):
        self.setup();f=self.f;self.enable();f.advance(301)
        self.assertTrue(f.service.observe_local_counters()["accepted"])
        self.assertTrue(f.status()["paused"]);self.assertEqual(f.read()[0],429)
    def test_bound_expires_even_if_local_counters_fresh(self):
        self.setup();f=self.f;self.enable(validUntil=f.now+5)
        f.advance(5);f.service.observe_local_counters()
        self.assertEqual(f.read()[0],429);self.assertEqual(f.status()["critical"],"bound_expired")
    def test_late_duplicate_corrected_billing_without_reserve_release(self):
        self.setup();f=self.f;self.enable();f.read()
        r=self.report("0.40");self.assertTrue(self.send_report(3,r)["accepted"])
        self.assertTrue(self.send_report(3,r)["duplicate"])
        self.assertFalse(self.send_report(2,self.report("0.01"))["accepted"])
        self.assertFalse(self.send_report(3,self.report("0.02"))["accepted"])
        self.assertTrue(self.send_report(4,self.report("0.10"))["accepted"])
        st=f.status();self.assertEqual(st["providerBilled"]["money"]["charges"]["value"],"0.10")
        self.assertEqual(st["ledger"]["uncovered"]["valueMicro"],200000)
        self.assertEqual(st["conservativeGrossUpper"]["valueMicro"],700000)
    def test_large_provisional_spend_stops_even_when_overlap_unknown(self):
        self.setup();f=self.f;self.enable()
        self.assertTrue(self.send_report(report=self.report("10"))["accepted"])
        self.assertEqual(f.status()["critical"],"billed_above_envelope_unverified_overlap")
        self.send_report(2,self.report("0.01"))
        self.assertEqual(f.read()[0],429)
        self.assertEqual(f.control("resume",fence=f.status()["fence"])[0],429)
    def test_wrong_report_scope_and_unproven_watermark_rejected(self):
        self.setup();self.enable()
        for change in ({"scope":"project"},{"currency":"USD"},{"providerWatermark":self.f.now}):
            with self.assertRaises(ValueError):self.send_report(report={**self.report(),**change})
    def test_external_observation_not_deducted_and_breach_stops(self):
        self.setup();f=self.f;p=self.enable()
        self.observe_external("0.10",p)
        self.assertEqual(f.status()["externalUpper"]["valueMicro"],500000)
        f.advance(1);self.observe_external("0.500001",p)
        self.assertEqual(f.status()["critical"],"external_bound_exceeded")
        f.advance(1);self.observe_external("0.01",p)
        self.assertEqual(f.read()[0],429)
        self.assertEqual(f.status()["conservativeGrossUpper"]["quality"],"unavailable")
    def test_verified_inclusion_releases_overlap_not_scope_hold(self):
        self.setup();f=self.f;self.enable();f.read();f.read()
        original=f.rows();f.advance(1)
        p=self.baseline(gross="0.03",included=[self.include(original[0])])
        s=f.status()
        self.assertEqual(s["ledger"]["uncovered"]["valueMicro"],200000)
        self.assertEqual(s["conservativeGrossUpper"]["valueMicro"],730000)
        self.assertEqual(s["ledger"]["coveredCount"],1)
        self.assertEqual([x["cost"] for x in f.rows()],[200000,200000])
        self.assertTrue(f.service.accept_verified_baseline(p)["duplicate"])
        f.restart();self.assertEqual(f.status()["conservativeGrossUpper"]["valueMicro"],730000)
        self.assertFalse(f.status()["paused"])
    def test_per_attempt_meter_alone_cannot_release(self):
        self.setup();f=self.f;self.enable();f.read()
        with self.assertRaises(ValueError):f.service.reconcile_verified(f.rows()[0]["attempt"],{"quality":"actual","amountMicro":0})
        self.assertEqual(f.status()["ledger"]["uncovered"]["valueMicro"],200000)
    def test_cutoff_exclusive_and_identity_required(self):
        for wrong in ("cutoff","identity"):
            with self.subTest(wrong=wrong):
                self.setup();f=self.f;self.enable();f.read();r=f.rows()[0]
                inc=self.include(r)
                if wrong=="identity":inc["campaign"]="different";f.advance(1)
                result=f.service.accept_verified_baseline(self.proof(gross="1",included=[inc]))
                self.assertFalse(result["accepted"]);self.assertTrue(f.status()["paused"])
                self.assertEqual(f.status()["ledger"]["uncovered"]["valueMicro"],200000)
    def test_same_revision_corrected_baseline_conflicts(self):
        self.setup();f=self.f;p=self.enable()
        self.assertFalse(f.service.accept_verified_baseline({**p,"gross":"0.01"})["accepted"])
        self.assertEqual(f.status()["critical"],"baseline_conflict")
        self.assertEqual(f.control("resume",fence=f.status()["fence"])[0],429)
    def test_proven_correction_cannot_drop_covered_or_lower_highwater(self):
        self.setup();f=self.f;self.enable(gross="0.3");f.read();r=f.rows()[0]
        f.advance(1);inc=self.include(r)
        self.baseline(gross="0.4",included=[inc])
        f.advance(1);self.baseline(gross="0.1",included=[inc])
        self.assertEqual(f.status()["baseline"]["gross"],"0.1")
        self.assertEqual(f.status()["conservativeGrossUpper"]["valueMicro"],900000)
        rejected=f.service.accept_verified_baseline(self.proof(gross="0.2",included=[]))
        self.assertFalse(rejected["accepted"]);self.assertEqual(f.status()["critical"],"inclusion_conflict")
        self.assertEqual(f.status()["ledger"]["coveredCount"],1)
    def test_duplicate_evidence_and_reserve_excess_atomic(self):
        self.setup();f=self.f;self.enable();f.read();f.read();r=f.rows();f.advance(1)
        p=self.proof(gross="2",included=[self.include(r[0]),self.include(r[1])])
        self.assertFalse(f.service.accept_verified_baseline(p)["accepted"])
        self.assertTrue(all(x["evidence"] is None for x in f.rows()))
        p=self.proof(gross="2",included=[self.include(r[0],"0.200001")])
        self.assertFalse(f.service.accept_verified_baseline(p)["accepted"])
        self.assertEqual(f.status()["critical"],"reserve_exceeded")
    def test_exact_exposure_boundary_shared_concurrent_campaigns(self):
        self.setup(LagPolicy(fixture_only=True,uncovered_cap=900000));f=self.f;self.enable()
        other=f.server.private_master_fixture("other","second")
        barrier=threading.Barrier(3)
        def run(i):
            c=f.master if i==0 else other
            raw=encode({"scope":c["scope"],"payload":None})
            barrier.wait(timeout=5)
            return f.store.transact(lambda tx:f.service._reserve(tx,"read",raw,c["token"],f.server._private_auth(c["gameJwt"]),f"attempt-{i}","normal"),tag="financial-admission")[0]
        with concurrent.futures.ThreadPoolExecutor(3) as pool:out=list(pool.map(run,range(3)))
        self.assertEqual(sorted(out),[200,200,429])
        self.assertEqual(f.status()["ledger"]["uncovered"]["valueMicro"],400000)
        self.assertEqual(f.status()["reason"],"uncovered_limit")
    def test_projection_warnings_are_estimate_not_actual(self):
        self.setup(LagPolicy(fixture_only=True,uncovered_cap=900000));f=self.f;self.enable()
        self.send_report();f.read();st=f.status()
        self.assertEqual(st["baseline"]["quality"],"actual")
        self.assertEqual(st["baseline"]["source"],"synthetic_authoritative")
        self.assertEqual(st["providerBilled"]["source"],"billed_preliminary")
        self.assertEqual(st["conservativeGrossUpper"]["quality"],"estimate")
        self.assertEqual(st["localCounterQuality"],"actual")
        self.assertTrue(any(x["kind"]=="uncovered_exposure" and x["level"]==70 and x["quality"]=="estimate" for x in st["warnings"]))
    def test_exact_account_month_boundary_and_recovery(self):
        self.setup();f=self.f;self.enable(gross="48.1")
        self.assertEqual(f.read()[0],200);self.assertEqual(f.read()[0],200)
        self.assertEqual(f.read()[0],429)
        self.assertEqual(f.status()["conservativeGrossUpper"]["valueMicro"],49000000)
        self.assertEqual(f.recover("read",payload=None)[0],200)
        self.assertEqual(f.recover("submit",payload=f.op())[0],403)
    def test_ledger_collision_observed_denial_and_idempotent_game(self):
        self.setup();f=self.f;self.enable();op=f.op()
        self.assertEqual(f.call("submit",payload=op),f.call("submit",payload=op))
        raw=encode({"scope":f.master["scope"],"payload":None});auth=f.server._private_auth(f.master["gameJwt"])
        self.assertEqual(f.service.invoke("read",raw,f.master["token"],authorize=auth,attempt_id="same-attempt")[0],200)
        self.assertEqual(f.service.invoke("read",raw,f.master["token"],authorize=auth,attempt_id="same-attempt")[0],409)
        self.assertEqual(len(f.rows()),f.legacy())
        self.assertEqual(f.status()["ledger"]["observedUnreservedDenials"],1)
        self.assertEqual(f.read()[1]["state"]["counter"],1)
    def test_unauthorized_reject_counts_before_work(self):
        self.setup();f=self.f;self.enable()
        self.assertEqual(f.server.invoke("read","{}","bad","bad")[0],401)
        self.assertEqual(f.status()["ledger"]["uncovered"]["valueMicro"],200000)
        self.assertEqual(f.rows()[0]["state"],"denied")
    def test_unknown_commit_receipt_then_authoritative_coverage(self):
        self.setup();f=self.f;self.enable();op=f.op();f.store.unknown_after="submit"
        self.assertEqual(f.call("submit",payload=op)[0],503)
        self.assertEqual(f.rows()[0]["state"],"unknown")
        f.advance(1);p=self.proof(gross="1",included=[self.include(f.rows()[0])])
        self.assertFalse(f.service.accept_verified_baseline(p)["accepted"])
        self.assertEqual(f.status()["ledger"]["uncovered"]["valueMicro"],200000)
        f.restart()
        self.assertEqual(f.recover("receipt",payload=op)[1]["receipt"]["status"],"applied")
        self.assertEqual(f.rows()[0]["state"],"done")
        f.advance(1);self.baseline(gross="0.03",included=[self.include(f.rows()[0])])
        self.assertEqual(f.status()["ledger"]["uncovered"]["valueMicro"],0)
        self.assertTrue(f.status()["paused"])
        self.assertEqual(f.control("resume",fence=f.status()["fence"])[0],200)
        self.assertEqual(f.read()[1]["state"]["counter"],1)
    def test_unknown_admission_never_released_on_time(self):
        self.setup();f=self.f;self.enable();f.store.unknown_after="financial-admission"
        self.assertEqual(f.call("submit",payload=f.op())[0],503)
        f.advance(30);f.restart();self.send_report()
        self.assertEqual(f.status()["ledger"]["uncovered"]["valueMicro"],200000)
        self.assertEqual(f.rows()[0]["state"],"reserved")
        self.assertEqual(f.control("resume",fence=f.status()["fence"])[0],429)
    def test_restart_reissue_and_fresh_checkpoint_is_monotonic(self):
        self.setup();f=self.f;self.enable()
        f.read();f.restart();self.assertEqual(f.read()[0],200)
        f.service.observe_local_counters();self.assertEqual(f.status()["ledger"]["uncovered"]["valueMicro"],400000)
        self.assertTrue(f.status()["localCounters"]["fresh"])
    def test_removed_ledger_row_cannot_be_forgiven_by_refresh(self):
        self.setup();f=self.f;self.enable();f.read();f.service.observe_local_counters()
        with sqlite3.connect(f.path) as db:db.execute("DELETE FROM fg_attempt")
        self.assertFalse(f.service.observe_local_counters()["accepted"])
        self.assertEqual(f.read()[0],503)
        self.assertEqual(f.status()["critical"],"local_counter_integrity")
    def test_rollover_carries_completed_uncovered_until_prior_proof(self):
        t=int(datetime(2027,1,31,23,59,55,tzinfo=TZ).timestamp())
        self.setup(now=t);f=self.f;self.enable();f.read();old=f.rows()[0]
        f.advance(10)
        self.assertEqual(f.read()[0],429)
        self.baseline();f.service.observe_local_counters()
        self.assertEqual(f.status()["ledger"]["uncovered"]["valueMicro"],200000)
        self.assertTrue(f.status()["paused"])
        self.baseline(period=t,gross="0.03",cutoff=calendar(t)[1],included=[self.include(old)])
        self.assertEqual(f.status()["ledger"]["uncovered"]["valueMicro"],0)
        self.assertTrue(f.status()["paused"])
        self.assertEqual(f.control("resume",fence=f.status()["fence"])[0],200)
    def test_prior_external_carry_until_authoritative_closed_period(self):
        t=int(datetime(2027,1,31,23,59,55,tzinfo=TZ).timestamp())
        self.setup(now=t);f=self.f;p=self.enable();f.read()
        f.advance(10);self.baseline();f.service.observe_local_counters()
        self.assertEqual(f.status()["priorExternalCarry"]["valueMicro"],500000)
        self.assertEqual(f.status()["ledger"]["uncovered"]["valueMicro"],200000)
        self.baseline(period=t,gross="0.03",cutoff=calendar(t)[1],included=[self.include(f.rows()[0])])
        self.assertEqual(f.status()["priorExternalCarry"]["valueMicro"],0)
        self.assertTrue(f.status()["paused"])
    def test_prior_expired_envelope_gap_stops_after_rollover(self):
        t=int(datetime(2027,1,31,23,59,55,tzinfo=TZ).timestamp())
        self.setup(now=t);f=self.f;self.enable(validUntil=t+2);f.advance(10)
        self.baseline();f.service.observe_local_counters()
        self.assertEqual(f.status()["critical"],"prior_external_unbounded")
        self.assertIsNone(f.status()["priorExternalCarry"]["valueMicro"])
        self.assertEqual(f.control("resume",fence=f.status()["fence"])[0],429)
        self.baseline(period=t,gross="0.1",cutoff=calendar(t)[1])
        self.assertEqual(f.status()["priorExternalCarry"]["valueMicro"],0)
        self.assertEqual(f.control("resume",fence=f.status()["fence"])[0],200)
    def test_external_breach_survives_month_rollover(self):
        t=int(datetime(2027,1,31,23,59,55,tzinfo=TZ).timestamp())
        self.setup(now=t);f=self.f;p=self.enable()
        self.observe_external("0.6",p);f.advance(10)
        self.baseline();f.service.observe_local_counters()
        self.assertEqual(f.status()["critical"],"external_bound_exceeded")
        self.assertEqual(f.control("resume",fence=f.status()["fence"])[0],429)
        # Complete older account period proof with independently verified gross
        # encompassing the outside spend; still no automatic resume.
        self.baseline(period=t,gross="0.6",cutoff=calendar(t)[1])
        self.assertTrue(f.status()["paused"])
        self.assertEqual(f.control("resume",fence=f.status()["fence"])[0],200)
    def test_report_excess_latch_does_not_disappear_on_utc_rollover(self):
        t=int(datetime(2027,1,31,23,59,57,tzinfo=__import__("datetime").timezone.utc).timestamp())
        self.setup(now=t);f=self.f;self.enable()
        self.send_report(report=self.report("12"));f.advance(10)
        self.send_report(2,self.report("0.01"))
        self.assertEqual(f.status()["critical"],"billed_above_envelope_unverified_overlap")
        self.assertEqual(f.control("resume",fence=f.status()["fence"])[0],429)
    def test_reissue_same_invitation_same_scope_reserves_once_per_ingress(self):
        import secrets
        self.setup();f=self.f;self.enable()
        st,i=f.call("issue",epoch=f.master["epoch"]);self.assertEqual(st,200)
        r=f.dir.decode(i["envelope"],f.now);proof=secrets.token_urlsafe(32)
        st,preview=f.server.invoke("preview",encode({"code":r["code"],"proof":proof}),r["bootstrapJwt"]);self.assertEqual(st,200)
        b=encode({"code":r["code"],"proof":proof,"ticket":preview["ticket"],"confirm":True})
        st,first=f.server.invoke("join",b,r["bootstrapJwt"]);self.assertEqual(st,200)
        f.restart();st,second=f.server.invoke("join",b,r["bootstrapJwt"]);self.assertEqual(st,200)
        self.assertEqual(first["scope"],second["scope"]);self.assertEqual(first["sessionId"],second["sessionId"])
        self.assertEqual(f.status()["ledger"]["uncovered"]["valueMicro"],800000)
    def test_future_report_and_inconsistent_credits_are_rejected(self):
        self.setup();f=self.f;self.enable()
        r=self.report();r["fetchAt"]["account"]+=1000
        with self.assertRaises(ValueError):self.send_report(report=r)
        r=self.report();r["money"]["grantsApplied"]["value"]="0.01"
        with self.assertRaises(ValueError):self.send_report(report=r)
    def test_proof_correction_other_period_cannot_clear_conflict(self):
        t=int(datetime(2027,1,31,23,59,55,tzinfo=TZ).timestamp())
        self.setup(now=t);f=self.f;p=self.enable()
        self.assertFalse(f.service.accept_verified_baseline({**p,"gross":"0.01"})["accepted"])
        f.advance(10);self.baseline();f.service.observe_local_counters()
        self.assertEqual(f.status()["critical"],"baseline_conflict")
        self.assertEqual(f.control("resume",fence=f.status()["fence"])[0],429)
    def test_historical_id_reuse_does_not_replace_proof_or_report(self):
        self.setup();f=self.f;p=self.enable();f.advance(1);self.baseline()
        self.assertFalse(f.service.accept_verified_baseline(self.proof(proofId=p["proofId"]))["accepted"])
        self.assertEqual(f.status()["critical"],"baseline_conflict")
        self.send_report(1,id="repeat");self.send_report(2,id="new")
        self.assertFalse(self.send_report(3,id="repeat")["accepted"])
        self.assertEqual(f.status()["providerBilled"]["money"]["charges"]["value"],"0.10")
    def test_fixture_policy_cannot_open_via_default_service(self):
        from financial_guard import FinancialCompactService
        self.setup();f=self.f
        with self.assertRaises(ValueError):
            FinancialCompactService(f.store,"account-a",f.key,f.end,"campaign",f.policy,lambda:f.now)
        with self.assertRaises(ValueError):
            FinancialCompactService(f.store,"account-a",f.key,f.end,"campaign",Policy(),lambda:f.now)
    def test_report_and_proof_history_bounded_without_eviction(self):
        self.setup();f=self.f;self.enable()
        for i in range(1,65):self.assertTrue(self.send_report(i)["accepted"])
        self.assertFalse(self.send_report(65)["accepted"])
        self.assertEqual(len(f.service._state(f.store.transact(lambda tx:f.service._guard(tx),readonly=True))["reportSeen"]),64)
        for i in range(63):self.baseline()
        rejected=f.service.accept_verified_baseline(self.proof())
        self.assertFalse(rejected["accepted"]);self.assertEqual(f.status()["critical"],"proof_history_full")
    def test_envelope_expiry_between_reserve_and_business_rechecked(self):
        self.setup();f=self.f;self.enable(validUntil=f.now+2);op=f.op()
        original=f.store.transact; fired=False
        def tx(fn,readonly=False,tag=""):
            nonlocal fired
            res=original(fn,readonly=readonly,tag=tag)
            if tag=="financial-admission" and not fired:
                fired=True;f.advance(2)
            return res
        f.store.transact=tx
        self.assertEqual(f.call("submit",payload=op)[0],429)
        self.assertEqual(f.recover("read",payload=None)[1]["state"]["counter"],0)
        self.assertEqual(f.status()["ledger"]["uncovered"]["valueMicro"],200000)
    def test_candidate_pause_during_reservation_and_receipt_recovery(self):
        self.setup();f=self.f;self.enable();op=f.op()
        original=f.store.transact;fired=False
        def tx(fn,readonly=False,tag=""):
            nonlocal fired
            res=original(fn,readonly=readonly,tag=tag)
            if tag=="financial-admission" and not fired:
                fired=True;f.control("pause",fence=f.status()["fence"])
            return res
        f.store.transact=tx
        self.assertEqual(f.call("submit",payload=op)[0],429)
        self.assertIsNone(f.recover("receipt",payload=op)[1]["receipt"])
        self.assertTrue(f.status()["paused"])
    def test_gm_public_control_cannot_install_proof(self):
        self.setup();f=self.f
        raw=encode({"scope":f.master["scope"],"epoch":f.master["epoch"],"proof":self.proof()})
        for action in ("metrics","baseline","billing","operational","reconcile"):
            self.assertEqual(f.server.control(action,raw,f.master["gameJwt"],f.master["token"])[0],403)
        self.assertIsNone(f.status()["baseline"])
    def test_privacy_and_independent_emergency_stop(self):
        self.setup();f=self.f;self.enable();player=f.player()
        self.assertEqual(f.control("status",cred=player)[0],403)
        self.assertEqual(f.control("pause",cred=player,fence=f.status()["fence"])[0],403)
        self.assertNotIn("account-a",json.dumps(f.status()))
        f.service.emergency_stop()
        self.assertEqual(f.read()[0],503)
        self.assertEqual(f.recover("read",payload=None)[0],503)
        self.assertTrue(f.status()["permanentStop"])
        self.assertNotEqual(f.control("resume",fence=f.status()["fence"])[0],200)

if __name__=="__main__":unittest.main()
