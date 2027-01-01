"""Deterministic local-only tests; no account or cloud calls."""
import concurrent.futures
import json
import secrets
import sqlite3
import tempfile
import threading
import unittest
from dataclasses import replace
from datetime import datetime
from pathlib import Path

from financial_guard import (FinancialCompactService, FinancialBootstrapService, Policy,
                             MICRO, TZ, calendar, QUOTA_UNITS, usage_snapshot, MAX_RECOVERY)
from compact_store import SQLiteCompactStore
from bootstrap import SigningKeys, Profile, TrustedProfiles
from server import encode, Fault, MAX_REQUESTS


class FinanceTests(unittest.TestCase):
    def setup(self,policy=Policy(),now=None):
        self.tmp=tempfile.TemporaryDirectory();self.addCleanup(self.tmp.cleanup)
        self.path=str(Path(self.tmp.name)/"fixture.sqlite")
        self.now=now or int(datetime(2027,1,2,12,tzinfo=TZ).timestamp())
        self.end=self.now+600;self.key=secrets.token_bytes(32);self.policy=policy
        self.store=SQLiteCompactStore(self.path)
        self.service=self.open()
        self.keys=SigningKeys();self.profile=Profile("fixture-a","account-a","https://a.example.invalid")
        self.server=FinancialBootstrapService(self.service,self.profile,self.keys)
        self.master=self.server.private_master_fixture("campaign","private fixture")
        self.dir=TrustedProfiles();self.dir.add_verified(self.profile,self.keys.jwks(self.now))

    def open(self):
        return FinancialCompactService(self.store,"account-a",self.key,self.end,"campaign",self.policy,lambda:self.now)
    def metric(self,n,quality="actual"):
        return {"value":n,"quality":quality,"asOf":self.now*1000}
    def snapshot(self,charges=0,payable=0,forecast=0):
        s,e,_=calendar(self.now); m=self.metric
        return {"providerId":"yandex","accountRef":"account-a","currency":"RUB","scope":"account",
                "timezone":"UTC+03:00","updatedAt":self.now*1000,
                "billingPeriodStart":s*1000,"billingPeriodEnd":e*1000,
                "quotas":[{"id":k,"unit":v,"periodStart":s*1000,"periodEnd":e*1000,
                           "consumed":m(0),"freeLimit":m(100)} for k,v in QUOTA_UNITS.items()],
                "charges":m(charges),"payable":m(payable),"forecast":m(forecast,"estimate"),
                "discounts":m(5),"grantsApplied":m(5),"grantRemaining":m(4000)}
    def control(self,action,cred=None,snapshot=None,fence=None):
        if action=="metrics":return 200,self.service.accept_verified_snapshot(snapshot)
        c=cred or self.master
        raw={"scope":c["scope"],"epoch":c.get("epoch",self.master["epoch"])}
        if fence is not None:raw["fence"]=fence
        return self.server.control(action,encode(raw),c["gameJwt"],c["token"])
    def status(self):
        st,r=self.control("status");self.assertEqual(st,200);return r
    def enable(self,snap=None):
        self.assertEqual(self.control("metrics",snapshot=snap or self.snapshot())[1]["accepted"],True)
        self.assertEqual(self.control("resume",fence=self.status()["fence"])[0],200)
    def restart(self):
        self.store=SQLiteCompactStore(self.path);self.service=self.open()
        self.server=FinancialBootstrapService(self.service,self.profile,self.keys)
    def rows(self):
        with sqlite3.connect(self.path) as c:
            c.row_factory=sqlite3.Row
            return [dict(x) for x in c.execute("SELECT * FROM fg_attempt").fetchall()]
    def legacy(self):
        with sqlite3.connect(self.path) as c:return c.execute("SELECT requests FROM cloud04a_budget").fetchone()[0]
    def call(self,action="read",cred=None,**body):
        c=cred or self.master
        return self.server.invoke(action,encode({"scope":c["scope"],**body}),c["gameJwt"],c["token"])
    def recover(self,action,cred=None,**body):
        c=cred or self.master
        return self.server.recover(action,encode({"scope":c["scope"],**body}),c["gameJwt"],c["token"])
    def read(self,c=None): return self.call("read",c,payload=None)
    def op(self,cred=None,opid=None,rev=0):
        c=cred or self.master
        return {"protocol":1,"scope":c["scope"],"id":opid or secrets.token_hex(16),
                "epoch":self.master["epoch"],"baseRevision":rev,"kind":"test.increment","payload":{"amount":1},"createdAt":self.now}
    def player(self):
        st,i=self.call("issue",epoch=self.master["epoch"]); self.assertEqual(st,200)
        r=self.dir.decode(i["envelope"],self.now); proof=secrets.token_urlsafe(32)
        st,p=self.server.invoke("preview",encode({"code":r["code"],"proof":proof}),r["bootstrapJwt"]);self.assertEqual(st,200)
        st,player=self.server.invoke("join",encode({"code":r["code"],"proof":proof,"ticket":p["ticket"],"confirm":True}),r["bootstrapJwt"])
        self.assertEqual(st,200);return player
    def advance(self,n):
        self.now+=n
        self.master=self.server._game_result(self.master,bearer=self.master["token"])

    def test_initial_fail_closed_and_forecast_is_only_warning(self):
        self.setup()
        self.assertEqual(self.read()[0],429);self.assertEqual(self.legacy(),1)
        self.enable(self.snapshot(forecast=80))
        self.assertEqual(self.read()[0],200)
        self.assertTrue(any(x["kind"]=="forecast" and x["level"]==100 and not x["admission"] for x in self.status()["warnings"]))

    def test_exact_month_boundary_no_free_or_grant_double_subtraction(self):
        p=replace(Policy(),month=800_000,day=800_000,recovery_budget=200_000)
        self.setup(p); self.enable()
        for _ in range(3):self.assertEqual(self.read()[0],200)
        self.assertEqual(self.status()["ledger"]["monthMicro"],600_000)
        self.assertEqual(self.read()[0],429); self.assertTrue(self.status()["paused"])
        self.assertEqual(self.control("resume",fence=self.status()["fence"])[0],429)
        self.assertEqual(self.recover("read",payload=None)[0],200)
        self.assertEqual(self.recover("read",payload=None)[0],429)

    def test_daily_boundary_and_restart(self):
        self.setup(replace(Policy(),day=400_000))
        self.enable()
        self.assertEqual(self.read()[0],200); self.assertEqual(self.read()[0],200)
        self.restart()
        self.assertEqual(self.read()[0],429);self.assertEqual(self.status()["reason"],"daily_limit")

    def test_thresholds_configurable_and_actual_forecast_distinct(self):
        self.setup(replace(Policy(),thresholds=(60,80,100)))
        self.enable(self.snapshot(charges=0,payable=30,forecast=40))
        ws={x["kind"]:x for x in self.status()["warnings"]}
        self.assertEqual(ws["payable"]["level"],60);self.assertEqual(ws["forecast"]["level"],80)
        self.assertEqual(ws["forecast"]["quality"],"estimate")
        self.assertFalse(ws["forecast"]["admission"])

    def test_missing_stale_negative_malformed_metrics(self):
        self.setup()
        for value in (None, -1,float("nan"),True,"0"):
            s=self.snapshot();s["charges"]["value"]=value
            if value is None:s["charges"]["quality"]="unavailable"
            self.assertFalse(self.control("metrics",snapshot=s)[1]["accepted"])
        s=self.snapshot();s["scope"]="project";self.assertFalse(self.control("metrics",snapshot=s)[1]["accepted"])
        s=self.snapshot();s["quotas"][0]["consumed"]["quality"]="estimate"
        self.assertFalse(self.control("metrics",snapshot=s)[1]["accepted"])
        s=self.snapshot();s["updatedAt"]-=301_000
        self.assertFalse(self.control("metrics",snapshot=s)[1]["accepted"])
        s=self.snapshot();s["charges"]["asOf"]+=1000
        self.assertFalse(self.control("metrics",snapshot=s)[1]["accepted"])
        self.assertEqual(self.read()[0],429)

    def test_stale_latches_requires_explicit_resume(self):
        self.setup(replace(Policy(),freshness=2));self.enable()
        self.advance(3);self.assertEqual(self.read()[0],429)
        self.assertTrue(self.status()["paused"])
        self.assertTrue(self.control("metrics",snapshot=self.snapshot())[1]["accepted"])
        self.assertEqual(self.read()[0],429)
        self.assertEqual(self.control("resume",fence=self.status()["fence"])[0],200)
        self.assertEqual(self.read()[0],200)

    def test_month_rollover_no_automatic_resume(self):
        t=int(datetime(2027,1,31,23,59,57,tzinfo=TZ).timestamp())
        self.setup(replace(Policy(),month=400_000,day=400_000,recovery_budget=200_000),t)
        self.enable();self.assertEqual(self.read()[0],200);self.assertEqual(self.read()[0],429)
        self.advance(5);self.assertEqual(self.read()[0],429)
        self.assertEqual(self.status()["ledger"]["monthMicro"],0)
        self.assertTrue(self.control("metrics",snapshot=self.snapshot())[1]["accepted"])
        self.assertEqual(self.read()[0],429);self.assertEqual(self.control("resume",fence=self.status()["fence"])[0],200)
        self.assertEqual(self.read()[0],200)

    def test_clock_skew_latches_and_persists(self):
        self.setup();self.enable();self.advance(2);self.assertEqual(self.read()[0],200)
        self.now-=1;self.assertEqual(self.read()[0],503)
        self.now+=1;self.restart();self.assertEqual(self.read()[0],429)
        self.assertEqual(self.status()["reason"],"clock_skew")

    def test_unauthorized_and_oversize_count_account_no_fake_scope(self):
        self.setup();self.enable()
        self.assertEqual(self.server.invoke("read","{}","secret-not-a-hex-token","secret-not-a-hex-token")[0],401)
        self.assertEqual(self.server.invoke("read","x"*9000,"secret-not-a-hex-token","secret-not-a-hex-token")[0],400)
        self.assertEqual(self.legacy(),2)
        self.assertEqual([x["campaign"] for x in self.rows()],["",""])
        self.assertEqual(self.status()["ledger"]["monthMicro"],400_000)
        self.assertNotIn("secret-not-a-hex-token",json.dumps(self.rows()))

    def test_scope_frequency_volume_and_reissued_campaign(self):
        self.setup(replace(Policy(),rates=(30,30,1,1)))
        self.enable()
        self.assertEqual(self.read()[0],200);self.assertEqual(self.read()[0],429)
        self.advance(10);self.assertEqual(self.read()[0],200)
        # Reconnect/restart has same actor/session IDs and window.
        self.restart();self.assertEqual(self.read()[0],429)
        other=self.server.private_master_fixture("other","second")
        self.assertEqual(self.read(other)[0],200)
        self.assertEqual(self.legacy(),5)

    def test_byte_budget_prevents_work(self):
        self.setup(replace(Policy(),bytes10s=(300,300,300,300)));self.enable()
        statuses=[self.read()[0] for _ in range(4)]
        self.assertIn(429,statuses);self.assertLess(statuses.count(200),4)

    def test_multi_campaign_shared_money(self):
        p=replace(Policy(),month=600_000,day=600_000,recovery_budget=200_000)
        self.setup(p);self.enable()
        m2=self.server.private_master_fixture("other","second")
        self.assertEqual(self.read()[0],200);self.assertEqual(self.read(m2)[0],200)
        self.assertEqual(self.read(m2)[0],429);self.assertTrue(self.status()["paused"])
        self.assertEqual(self.control("resume",cred=m2,fence=self.status()["fence"])[0],403)

    def test_concurrent_reservations_atomic(self):
        self.setup(replace(Policy(),inflight=(1,1,1,1)));self.enable()
        raw=encode({"scope":self.master["scope"],"payload":None})
        auth=self.server._private_auth(self.master["gameJwt"])
        barrier=threading.Barrier(2)
        def run(i):
            barrier.wait(timeout=5)
            return self.store.transact(lambda tx:self.service._reserve(tx,"read",raw,self.master["token"],auth,f"attempt-{i}","normal"),tag="financial-admission")[0]
        with concurrent.futures.ThreadPoolExecutor(2) as ex: ret=list(ex.map(run,(1,2)))
        self.assertEqual(sorted(ret),[200,429])
        self.assertEqual(sum(r["state"]=="reserved" for r in self.rows()),1)
        self.assertEqual(self.control("pause",fence=self.status()["fence"])[0],200)
        self.assertEqual(self.control("resume",fence=self.status()["fence"])[0],429)

    def test_pause_fence_between_admission_and_work(self):
        self.setup();self.enable(); op=self.op()
        original=self.service._reserve
        # Simulate another authorized control transaction after the admission commit.
        transact=self.store.transact
        fired=False
        def tx(fn,readonly=False,tag=""):
            nonlocal fired
            result=transact(fn,readonly=readonly,tag=tag)
            if tag=="financial-admission" and not fired:
                fired=True
                self.assertEqual(self.control("pause",fence=self.status()["fence"])[0],200)
            return result
        self.store.transact=tx
        self.assertEqual(self.call("submit",payload=op)[0],429)
        self.assertIsNone(self.recover("receipt",payload=op)[1]["receipt"])

    def test_emergency_stop_when_legacy_budget_exhausted_and_idempotent(self):
        self.setup();self.enable()
        with sqlite3.connect(self.path) as c:c.execute("UPDATE cloud04a_budget SET requests=?",(MAX_REQUESTS,))
        self.assertEqual(self.read()[0],429)
        f=self.status()["fence"]; r=self.control("pause",fence=f)
        self.assertEqual(r,self.control("pause",fence=f))
        with sqlite3.connect(self.path) as c:
            self.assertEqual(c.execute("SELECT action FROM fg_audit ORDER BY seq").fetchall(),[("resume",),("pause",)])
        self.restart();self.assertTrue(self.status()["paused"])
        self.assertEqual(self.control("resume",fence=r[1]["fence"])[0],429)
        self.assertEqual(self.recover("read",payload=None)[0],200)
        self.assertEqual(self.recover("submit",payload=self.op())[0],403)

    def test_revoked_roles_and_private_status(self):
        self.setup();self.enable();player=self.player()
        self.assertEqual(self.control("status",cred=player)[0],403)
        self.assertEqual(self.control("pause",cred=player,fence=self.status()["fence"])[0],403)
        self.assertEqual(self.read(player)[1]["state"],{"counter":0})
        self.service.emergency_revoke("account-a","campaign",player["sessionId"])
        self.assertEqual(self.recover("read",player,payload=None)[0],401)

    def test_duplicate_game_operation_and_reservation_id(self):
        self.setup();self.enable()
        op=self.op()
        a=self.call("submit",payload=op); b=self.call("submit",payload=op)
        self.assertEqual(a,b);self.assertEqual(a[1]["status"],"applied")
        self.assertEqual(self.read()[1]["state"]["counter"],1)
        raw=encode({"scope":self.master["scope"],"payload":None}); auth=self.server._private_auth(self.master["gameJwt"])
        self.assertEqual(self.service.invoke("read",raw,self.master["token"],authorize=auth,attempt_id="id")[0],200)
        self.assertEqual(self.service.invoke("read",raw,self.master["token"],authorize=auth,attempt_id="id")[0],409)

    def test_unknown_commit_receipt_no_blind_replay(self):
        self.setup();self.enable(); op=self.op()
        self.store.unknown_after="submit"
        self.assertEqual(self.call("submit",payload=op),(503,{"error":"unknown_commit"}))
        self.assertEqual(self.rows()[0]["state"],"unknown")
        self.assertTrue(self.status()["paused"])
        self.assertEqual(self.call("submit",payload=op)[0],429)
        self.restart();self.control("pause",fence=self.status()["fence"])
        self.assertEqual(self.control("resume",fence=self.status()["fence"])[0],429)
        self.assertEqual(self.recover("receipt",payload=op)[1]["receipt"]["status"],"applied")
        self.assertEqual(self.rows()[0]["state"],"done")
        self.assertEqual(self.recover("read",payload=None)[1]["state"]["counter"],1)
        self.assertEqual(self.control("resume",fence=self.status()["fence"])[0],200)
        self.assertEqual(self.call("submit",payload=op)[1]["status"],"applied")
        self.assertEqual(self.read()[1]["state"]["counter"],1)

    def test_failed_or_unknown_admission_preserves_no_game_write(self):
        self.setup();self.enable(); op=self.op()
        self.store.fail_before="financial-admission"
        self.assertEqual(self.call("submit",payload=op)[0],503)
        self.assertEqual(len(self.rows()),0)
        self.store.unknown_after="financial-admission"
        self.assertEqual(self.call("submit",payload=op)[1]["error"],"unknown_commit")
        self.assertEqual(self.rows()[0]["state"],"reserved")
        self.assertTrue(self.status()["paused"])
        self.assertEqual(self.call("submit",payload=op)[0],429)
        self.assertIsNone(self.recover("receipt",payload=op)[1]["receipt"])

    def test_reconcile_requires_verified_actual_and_unique_evidence(self):
        self.setup();self.enable();self.read();id=self.rows()[0]["attempt"]
        evidence={"attempt":id,"accountRef":"account-a","quality":"actual","amountMicro":100,
                  "asOf":self.now*1000,"evidenceId":"measurement-1"}
        with self.assertRaises(ValueError):self.service.reconcile_verified(id,{**evidence,"quality":"estimate"})
        self.assertTrue(self.service.reconcile_verified(id,evidence))
        self.assertTrue(self.service.reconcile_verified(id,evidence))
        self.assertEqual(self.status()["ledger"]["monthMicro"],100)
        with self.assertRaises(Fault):self.service.reconcile_verified(id,{**evidence,"amountMicro":99})
        self.read();id2=self.rows()[1]["attempt"]
        with self.assertRaises(Fault):self.service.reconcile_verified(id2,{**evidence,"attempt":id2})
        self.assertTrue(self.service.reconcile_verified(id2,{**evidence,"attempt":id2,"evidenceId":"measurement-2","amountMicro":300_000}))
        self.assertTrue(self.status()["paused"])

    def test_recovery_bounded_and_no_hidden_data(self):
        self.setup();self.enable();p=self.player()
        self.control("pause",fence=self.status()["fence"])
        for _ in range(MAX_RECOVERY):
            self.assertEqual(self.recover("read",p,payload=None)[1]["state"],{"counter":0})
        self.assertEqual(self.recover("read",p,payload=None)[0],429)
        self.assertNotIn(p["token"],json.dumps(self.rows()))
        self.assertNotIn("privateMarker",json.dumps(self.rows()))

    def test_join_reissue_same_actor_and_session_no_counter_reset(self):
        self.setup();self.enable()
        st,i=self.call("issue",epoch=self.master["epoch"]);self.assertEqual(st,200)
        r=self.dir.decode(i["envelope"],self.now); proof=secrets.token_urlsafe(32)
        st,p=self.server.invoke("preview",encode({"code":r["code"],"proof":proof}),r["bootstrapJwt"]);self.assertEqual(st,200)
        b=encode({"code":r["code"],"proof":proof,"ticket":p["ticket"],"confirm":True})
        st,first=self.server.invoke("join",b,r["bootstrapJwt"]);self.assertEqual(st,200)
        prior=self.status()["ledger"]["monthMicro"];self.restart()
        st,again=self.server.invoke("join",b,r["bootstrapJwt"]);self.assertEqual(st,200)
        self.assertEqual(first["scope"],again["scope"])
        self.assertEqual(first["sessionId"],again["sessionId"])
        self.assertEqual(self.status()["ledger"]["monthMicro"],prior+self.policy.reserve)
        self.assertEqual(self.legacy(),4)

    def test_cannot_inject_actual_metrics_via_gm_control(self):
        self.setup();self.enable()
        self.assertEqual(self.server.control("metrics",encode({"scope":self.master["scope"],
            "epoch":self.master["epoch"],"snapshot":self.snapshot(0)}),
            self.master["gameJwt"],self.master["token"])[0],403)
        self.assertEqual(self.status()["snapshot"]["charges"]["value"],0)

    def test_account_rate_and_lifetime_cap_saturate_without_unbounded_rows(self):
        self.setup(replace(Policy(),rates=(2,2,2,2)));self.enable()
        self.assertEqual(self.read()[0],200);self.assertEqual(self.read()[0],200)
        for _ in range(5):self.assertEqual(self.read()[0],429)
        self.assertEqual(self.legacy(),7);self.assertEqual(len(self.rows()),7)
        with sqlite3.connect(self.path) as c:c.execute("UPDATE cloud04a_budget SET requests=?",(MAX_REQUESTS,))
        for _ in range(10):self.assertEqual(self.read()[0],429)
        self.assertEqual(self.legacy(),MAX_REQUESTS);self.assertEqual(len(self.rows()),7)

    def test_provider_gross_and_payable_are_not_reduced_by_discounts(self):
        self.setup(replace(Policy(),month=MICRO,day=MICRO,recovery_budget=200_000))
        self.enable(self.snapshot(charges=0.6,payable=0.1))
        self.assertEqual(self.read()[0],200)
        self.assertEqual(self.read()[0],429)
        self.assertEqual(self.status()["ledger"]["monthMicro"],200_000)

    def test_policy_change_rejected_on_restart(self):
        self.setup();self.enable()
        with self.assertRaises(ValueError):replace(self.policy,reserve=1)
        self.policy=replace(self.policy,month=55*MICRO)
        with self.assertRaises(ValueError):self.open()

if __name__=="__main__":unittest.main(verbosity=2)
