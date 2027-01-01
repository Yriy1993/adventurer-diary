"""05F pure gateway/SQLite and real native SDK adapter + local recorder tests."""
import concurrent.futures
import json
import secrets
import sqlite3
import tempfile
import threading
import unittest
from datetime import datetime
from pathlib import Path
from dataclasses import replace

from bootstrap import BootstrapService, Profile, SigningKeys, TrustedProfiles, GAME_AUD, GAME_SCOPE, GAME_TTL
from invite_sessions import _token_hash
from compact_service import CompactService
from compact_store import SQLiteCompactStore, NativeCompactStore
from financial_rows import FinancialRecorderStore, ROWS, ATTEMPT_LIMIT
from financial_guard import FinancialCompactService, FinancialBootstrapService, Policy, TZ, calendar, TARIFF, QUOTA_UNITS, MONEY_FIELDS
from financial_reconciliation import LagPolicy, FIXTURE
from financial_admission import FinancialAdmissionService, FinancialGateway, production_dispatch, public_fixture_status
from billing_readonly import Period
from server import encode, Fault


class Harness:
    def __init__(self,test,native=False,policy=None,now=None):
        self.test=test;self.tmp=tempfile.TemporaryDirectory();test.addCleanup(self.tmp.cleanup)
        self.path=str(Path(self.tmp.name)/"db.sqlite")
        self.now=now or int(datetime(2027,1,2,12,tzinfo=TZ).timestamp())
        self.deadline=self.now+600;self.key=secrets.token_bytes(32);self.operator=secrets.token_bytes(32)
        self.profile=Profile("fixture-profile","account-a","https://financial.example.invalid")
        self.keys=SigningKeys();self.native=native
        self.policy=policy or LagPolicy(fixture_only=True)
        self.store,self.service,self.gate=self.open()
        self.master=self.gate.private_master_fixture("campaign","fixture")
        self.dir=TrustedProfiles();self.dir.add_verified(self.profile,self.keys.jwks(self.now))
        self.seq=0

    def open(self):
        store=FinancialRecorderStore(self.path,fixture_only=True) if self.native else SQLiteCompactStore(self.path)
        s=FinancialAdmissionService(store,self.profile.account,self.key,self.deadline,"campaign",policy=self.policy,
                                    operator_key=self.operator,clock=lambda:self.now)
        return store,s,FinancialGateway(s,self.profile,self.keys,fixture_only=True)

    def proof(self,gross="0",external="0.5",included=(),cutoff=None,**overrides):
        self.seq+=1;ps,pe,_=calendar(self.now)
        return {"proofId":f"proof-{self.seq}","revision":self.seq,"source":FIXTURE,"accountRef":"account-a","scope":"account",
                "currency":"RUB","timezone":"UTC+03:00","tariffVersion":TARIFF["version"],
                "periodStart":ps,"periodEnd":pe,"coverageStart":ps,"cutoff":self.now if cutoff is None else cutoff,
                "issuedAt":self.now,"validUntil":min(pe,self.deadline),"gross":gross,"externalUpper":external,
                "attemptUpperMicro":self.policy.reserve,"coverage":"complete_before_exclusive_cutoff",
                "included":list(included),**overrides}

    def baseline(self,**kwargs):
        self.test.assertTrue(self.service.accept_verified_baseline(self.proof(**kwargs))["accepted"])

    def report(self,gross="0.1",payable="0",grant=None,discount="0",seq=1):
        p=Period.current(self.now)
        def mv(v=None):return {"source":"billed_preliminary","value":v,"quality":"actual" if v is not None else "unavailable","asOf":None}
        money={k:mv() for k in MONEY_FIELDS};money["charges"]=mv(gross);money["payable"]=mv(payable)
        if grant is not None:money["grantsApplied"]=mv(grant)
        if discount is not None:money["discounts"]=mv(discount)
        r={"scope":"account","currency":"RUB","providerWatermark":None,"coverage":p.coverage(),
           "fetchAt":{"account":self.now*1000,"sku":self.now*1000},"money":money,
           "dailyGrouping":{"account":"UTC+03:00","sku":["UTC+03:00"]},
           "quotas":{k:{"unit":unit,"matchedBilledQuantity":mv()} for k,unit in QUOTA_UNITS.items()}}
        self.test.assertTrue(self.service.accept_billing_report("account-a",seq,f"bill-{seq}",r)["accepted"])

    def enable(self,**kwargs):
        self.baseline(**kwargs);self.service.observe_local_counters()
        self.test.assertEqual(self.control("resume",fence=self.status()["view"]["fence"])[0],200)

    def control(self,action,cred=None,gate=None,**fields):
        c=cred or self.master
        return (gate or self.gate).private_control(action,encode({"scope":c["scope"],"epoch":c.get("epoch",self.master["epoch"]),**fields}),c["gameJwt"],c["token"])

    def status(self):
        st,d=self.control("status");self.test.assertEqual(st,200);return d

    def event(self,action,body,credential,bearer=None,route="/v1/rpc"):
        headers={"content-type":"application/json"}
        if credential is not None:headers["Authorization"]="Bearer "+credential
        if bearer is not None:headers["X-Game-Session"]=bearer
        return {"path":route,"httpMethod":"POST","headers":headers,"body":encode({"action":action,"request":body})}

    def dispatch(self,e,gate=None):
        r=(gate or self.gate).dispatch(e);return r["statusCode"],json.loads(r["body"])

    def call(self,action="read",cred=None,gate=None,route="/v1/rpc",**fields):
        c=cred or self.master
        return self.dispatch(self.event(action,{"scope":c["scope"],**fields},c["gameJwt"],c["token"],route),gate)

    def read(self,cred=None,gate=None,route="/v1/rpc"):
        return self.call("read",cred,gate,route,payload=None)

    def op(self,cred=None,opid=None,rev=0):
        c=cred or self.master
        return {"protocol":1,"scope":c["scope"],"id":opid or secrets.token_hex(16),
                "epoch":c.get("epoch",self.master["epoch"]),"baseRevision":rev,"kind":"test.increment","payload":{"amount":1},
                "createdAt":self.now}

    def player(self):
        st,invite=self.call("issue",epoch=self.master["epoch"]);self.test.assertEqual(st,200)
        r=self.dir.decode(invite["envelope"],self.now);proof=secrets.token_urlsafe(32)
        st,p=self.dispatch(self.event("preview",{"code":r["code"],"proof":proof},r["bootstrapJwt"]));self.test.assertEqual(st,200)
        body={"code":r["code"],"proof":proof,"ticket":p["ticket"],"confirm":True}
        e=self.event("join",body,r["bootstrapJwt"]);st,player=self.dispatch(e);self.test.assertEqual(st,200)
        return player,e

    def rows(self):
        with sqlite3.connect(self.path) as db:
            db.row_factory=sqlite3.Row;return [dict(x) for x in db.execute("SELECT * FROM fg_attempt")]

    def count(self):
        with sqlite3.connect(self.path) as db:return db.execute("SELECT requests FROM cloud04a_budget").fetchone()[0]

    def advance(self,seconds):
        self.now+=seconds
        # Trusted synthetic issuer reissues for same identity in tests only.
        self.master={**self.master,"gameJwt":self.keys.sign(self.profile,GAME_AUD,GAME_SCOPE,
            _token_hash(self.master["token"]),self.now,min(self.deadline,self.now+GAME_TTL))}

    def restart(self):
        self.store,self.service,self.gate=self.open()


class RouteCases:
    def h(self,policy=None,now=None):return Harness(self,self.native,policy,now)
    def test_explicit_config_and_legacy_bypass_denied(self):
        h=self.h();h.enable()
        with self.assertRaises((ValueError,Fault)):FinancialGateway(CompactService(h.store,"account-a",h.key,h.deadline,lambda:h.now),h.profile,h.keys,fixture_only=True)
        legacy=CompactService(h.store,"account-a",h.key,h.deadline,lambda:h.now)
        with self.assertRaises(Fault):legacy.initialize_fixture()
        unguarded=BootstrapService(legacy,h.profile,h.keys)
        self.assertEqual(unguarded.invoke("read",encode({"scope":h.master["scope"],"payload":None}),h.master["gameJwt"],h.master["token"])[0],503)
        with self.assertRaises((ValueError,Fault)):
            FinancialAdmissionService(h.store,"account-a",h.key,h.deadline,"campaign",policy=h.policy,operator_key=secrets.token_bytes(32),clock=lambda:h.now)
        self.assertEqual(h.count(),0)
        self.assertEqual(production_dispatch(h.event("read",{},h.master["gameJwt"]))["statusCode"],503)
    def test_every_normal_route_guarded_and_alternative_paths_denied(self):
        h=self.h();e=h.event("read",{"scope":h.master["scope"],"payload":None},h.master["gameJwt"],h.master["token"])
        self.assertEqual(h.dispatch(e)[0],429);self.assertEqual(h.count(),1)
        for route in ["/v1/ws","/gateway-event","/v1/financial/control","/v1/rpc/","/prepare","/v1/rpc?scope=other"]:
            self.assertEqual(h.dispatch({**e,"path":route})[0],404)
        for bad in [{**e,"httpMethod":"GET"},{**e,"requestContext":{"authorizer":{"jwt":{}}}},
                    {**e,"queryStringParameters":{"scope":"other"}},{**e,"isBase64Encoded":True},
                    {**e,"headers":{**e["headers"],"authorization":"duplicate"}},
                    {**e,"body":'{"action":"read","action":"submit","request":{}}'}]:
            self.assertEqual(h.dispatch(bad)[0],400)
        for action in ("resume","open","prepare","baseline","status","operator_stop"):
            self.assertEqual(h.dispatch(h.event(action,{},h.master["gameJwt"],h.master["token"]))[0],404)
        self.assertEqual(h.count(),1)
    def test_reissue_and_privacy_through_entry(self):
        h=self.h();h.enable();player,e=h.player();h.restart()
        st,re=h.dispatch(e);self.assertEqual(st,200)
        self.assertEqual(re["scope"],player["scope"]);self.assertEqual(re["sessionId"],player["sessionId"])
        st,p=h.read(player);self.assertEqual(st,200);self.assertEqual(p["state"],{"counter":0})
        self.assertNotIn("ledger",p);self.assertNotIn("providerBilled",p)
        self.assertEqual(h.control("status",player)[0],403)
        gm=h.status();self.assertEqual(gm["contractVersion"],1)
        safe=public_fixture_status(gm)
        self.assertEqual(set(safe),{"contractVersion","kind","mode","paused","reason"})
        self.assertNotIn("account-a",json.dumps(gm));self.assertEqual(h.count(),5)
    def test_missing_bad_jwt_and_scope_still_charged(self):
        h=self.h();h.enable()
        bad=h.event("read",{"scope":h.master["scope"],"payload":None},None,None)
        self.assertEqual(h.dispatch(bad)[0],401)
        foreign={**h.master["scope"],"accountRef":"other"}
        self.assertEqual(h.dispatch(h.event("read",{"scope":foreign,"payload":None},h.master["gameJwt"],h.master["token"]))[0],401)
        self.assertEqual(h.count(),2);self.assertEqual(sum(r["cost"] for r in h.rows()),400000)
    def test_concurrent_distinct_instances_and_campaigns_share_reserve(self):
        h=self.h(LagPolicy(fixture_only=True,uncovered_cap=900000));h.enable()
        _,_,gate2=h.open();m2=h.gate.private_master_fixture("other","second")
        barrier=threading.Barrier(3)
        def run(i):
            barrier.wait(timeout=5)
            return h.read(h.master if i==0 else m2,gate2 if i else h.gate)[0]
        with concurrent.futures.ThreadPoolExecutor(3) as pool:out=list(pool.map(run,range(3)))
        self.assertEqual(sorted(out),[200,200,429])
        self.assertEqual(h.count(),3);self.assertEqual(sum(r["cost"] for r in h.rows()),400000)
        self.assertTrue(h.status()["view"]["paused"])
    def test_parallel_duplicate_op_and_restart_receipt_identity(self):
        h=self.h();h.enable();_,_,gate2=h.open();op=h.op()
        barrier=threading.Barrier(2)
        def run(g):
            barrier.wait(timeout=5)
            return h.call("submit",gate=g,payload=op)
        with concurrent.futures.ThreadPoolExecutor(2) as pool:out=list(pool.map(run,[h.gate,gate2]))
        # Same operation may be in flight (409) or return its existing receipt.
        self.assertTrue(any(x[0]==200 for x in out))
        h.restart()
        r=h.call("receipt",route="/v1/recovery",payload=op)
        self.assertEqual(r[0],200);self.assertEqual(r[1]["receipt"]["operationId"],op["id"])
        self.assertEqual(r[1]["receipt"]["status"],"applied")
        self.assertEqual(h.read(route="/v1/recovery")[1]["state"]["counter"],1)
    def test_unknown_commit_receipt_first_via_other_instance(self):
        h=self.h();h.enable();op=h.op()
        if h.native:h.store.recorder.fail_commit_at=h.store.recorder.commits+2
        else:h.store.unknown_after="submit"
        st,r=h.call("submit",payload=op);self.assertEqual((st,r),(503,{"error":"unknown_commit"}))
        self.assertTrue(h.status()["view"]["paused"])
        _,_,other=h.open()
        self.assertEqual(h.call("submit",gate=other,payload=op)[0],429)
        self.assertEqual(h.call("submit",gate=other,route="/v1/recovery",payload=op)[0],404)
        recovered=h.call("receipt",gate=other,route="/v1/recovery",payload=op)
        self.assertEqual(recovered[1]["receipt"]["status"],"applied")
        self.assertEqual(h.read(gate=other,route="/v1/recovery")[1]["state"]["counter"],1)
        self.assertTrue(h.status()["view"]["paused"])
    def test_rollback_admission_and_no_work(self):
        h=self.h();h.enable();op=h.op()
        if h.native:h.store.recorder.fail_execute=True
        else:h.store.fail_before="financial-admission"
        self.assertEqual(h.call("submit",payload=op)[0],503)
        self.assertEqual(h.count(),0);self.assertEqual(h.rows(),[])
        self.assertIsNone(h.call("receipt",route="/v1/recovery",payload=op)[1]["receipt"])
    def test_unknown_admission_holds_no_blind_replay(self):
        h=self.h();h.enable();op=h.op()
        if h.native:h.store.recorder.fail_commit=True
        else:h.store.unknown_after="financial-admission"
        self.assertEqual(h.call("submit",payload=op)[0],503)
        h.restart();self.assertEqual(h.rows()[0]["state"],"reserved")
        self.assertIsNone(h.call("receipt",route="/v1/recovery",payload=op)[1]["receipt"])
        self.assertEqual(h.control("resume",fence=h.status()["view"]["fence"])[0],429)
    def test_stale_local_and_delayed_bill_remain_separate(self):
        h=self.h();h.enable();h.report("0.1",grant="0.1")
        self.assertEqual(h.read()[0],200)
        h.advance(301);h.report("0.1",grant="0.1",seq=2)
        self.assertEqual(h.read()[0],429)
        p=h.status()["view"]
        self.assertEqual(p["critical"],"local_counters_stale")
        self.assertIsNone(p["providerBilled"]["watermark"])
        h.service.observe_local_counters()
        self.assertEqual(h.read()[0],429)
        self.assertEqual(h.control("resume",fence=h.status()["view"]["fence"])[0],200)
    def test_process_crash_after_admission_times_out_but_never_releases(self):
        h=self.h();h.enable();op=h.op()
        auth=FinancialBootstrapService(h.service,h.profile,h.keys)._private_auth(h.master["gameJwt"])
        raw=encode({"scope":h.master["scope"],"payload":op})
        st,_=h.store.transact(lambda tx:h.service._reserve(tx,"submit",raw,h.master["token"],auth,"interrupted","normal"),tag="financial-admission")
        self.assertEqual(st,200)
        h.restart();h.advance(150)
        self.assertEqual(h.status()["view"]["critical"],"reservation_timeout_unknown")
        self.assertEqual(h.read()[0],429)
        self.assertIsNone(h.call("receipt",route="/v1/recovery",payload=op)[1]["receipt"])
        self.assertEqual(h.status()["view"]["ledger"]["uncovered"]["valueMicro"],200000)
        self.assertEqual(h.control("resume",fence=h.status()["view"]["fence"])[0],429)
    def test_crash_after_committed_business_before_finish_exact_receipt(self):
        h=self.h();h.enable();op=h.op()
        auth=FinancialBootstrapService(h.service,h.profile,h.keys)._private_auth(h.master["gameJwt"])
        body={"scope":h.master["scope"],"payload":op};raw=encode(body)
        st,_=h.store.transact(lambda tx:h.service._reserve(tx,"submit",raw,h.master["token"],auth,"interrupted","normal"),tag="financial-admission")
        self.assertEqual(st,200)
        def business(tx):
            h.service._control(tx);auth(tx,"submit",body,h.master["token"],h.now)
            return h.service._action(tx,"submit",body,h.master["token"],h.now)
        self.assertEqual(h.store.transact(business,tag="submit")["status"],"applied")
        h.restart();h.advance(150);self.assertEqual(h.status()["view"]["critical"],"reservation_timeout_unknown")
        self.assertEqual(h.call("receipt",route="/v1/recovery",payload=op)[1]["receipt"]["status"],"applied")
        self.assertEqual(h.rows()[0]["state"],"done")
        self.assertEqual(h.status()["view"]["ledger"]["uncovered"]["valueMicro"],200000)
        self.assertTrue(h.status()["view"]["paused"])
        self.assertEqual(h.control("resume",fence=h.status()["view"]["fence"])[0],200)
    def test_rollover_keeps_reserve_and_explicit_resume(self):
        t=int(datetime(2027,1,31,23,59,55,tzinfo=TZ).timestamp())
        h=self.h(now=t);h.enable();h.read()
        h.now+=10;h.restart();self.assertEqual(h.read()[0],429)
        h.baseline();h.service.observe_local_counters();p=h.status()["view"]
        self.assertEqual(p["ledger"]["uncovered"]["valueMicro"],200000)
        self.assertEqual(p["priorExternalCarry"]["valueMicro"],500000)
        self.assertTrue(p["paused"])
        self.assertEqual(h.control("resume",fence=p["fence"])[0],200)
    def test_independent_authorized_permanent_stop_and_bounded_recovery(self):
        h=self.h();h.enable();h.call("status") # unsupported normal action
        self.assertEqual(h.gate.operator_stop(b"wrong")[0],403)
        self.assertEqual(h.control("pause",fence=h.status()["view"]["fence"])[0],200)
        for _ in range(5):self.assertEqual(h.read(route="/v1/recovery")[0],200)
        self.assertEqual(h.read(route="/v1/recovery")[0],429)
        _,_,other=h.open()
        self.assertEqual(other.operator_stop(h.operator),(200,{"stopped":True}))
        self.assertEqual(h.read()[0],503)
        self.assertEqual(h.read(route="/v1/recovery")[0],503)
        self.assertTrue(h.status()["view"]["permanentStop"])
        self.assertNotEqual(h.control("resume",fence=h.status()["view"]["fence"])[0],200)
    def test_external_breach_and_scope_proof_never_client_inputs(self):
        h=self.h();p=h.proof();h.service.accept_verified_baseline(p);h.service.observe_local_counters()
        self.assertEqual(h.control("resume",fence=h.status()["view"]["fence"])[0],200)
        h.service.accept_external_observation({"source":FIXTURE,"accountRef":"account-a","scope":"account",
          "periodStart":p["periodStart"],"cutoff":p["cutoff"],"asOf":h.now,"amount":"0.51"})
        self.assertEqual(h.read()[0],429);self.assertEqual(h.status()["view"]["critical"],"external_bound_exceeded")
        for a in ("baseline","metrics","reconcile","operator_stop"):
            self.assertEqual(h.control(a)[0],403)
    def test_authoritative_inclusion_uses_same_durable_ledger(self):
        h=self.h();h.enable();h.read();r=h.rows()[0];h.now+=1
        m={"attemptId":r["attempt"],"evidenceId":"fixture-evidence","campaign":r["campaign"],
            "actor":r["actor"],"session":r["session"],"mode":r["mode"],"opId":r["op_id"],
            "opFingerprint":r["op_fp"],"actual":"0.03"}
        self.assertTrue(h.service.accept_verified_baseline(h.proof(gross="0.03",included=[m]))["accepted"])
        h.restart();v=h.status()["view"]
        self.assertEqual(v["ledger"]["uncovered"]["valueMicro"],0)
        self.assertEqual(v["ledger"]["coveredCount"],1)
        self.assertEqual(v["conservativeGrossUpper"]["valueMicro"],530000)
        self.assertEqual(h.rows()[0]["cost"],200000)
        self.assertIsNone(v["exactCombinedTotal"]["value"])


class SQLiteRoutes(RouteCases,unittest.TestCase):native=False
class RecorderRoutes(RouteCases,unittest.TestCase):
    native=True
    def test_recorder_exact_pk_bounded_prefix_and_batch_off(self):
        h=self.h();self.assertFalse(h.store.batch);h.enable();h.read()
        calls=h.store.recorder.calls
        self.assertTrue(any("fg_attempt" in q and "LIMIT "+str(ATTEMPT_LIMIT) in q for q in calls))
        self.assertTrue(any(q.startswith("INSERT INTO fg_attempt") for q in calls))
        updates=[q for q in calls if q.startswith("UPDATE fg_attempt")]
        self.assertTrue(updates);self.assertTrue(all("`account`=$k_account AND `attempt`=$k_attempt" in q for q in updates))
        self.assertTrue(any("fg_control" in q and "$k_account" in q for q in calls))
        self.assertNotIn("account-a",json.dumps(calls));self.assertNotIn(h.master["token"],json.dumps(calls))
        with self.assertRaises(ValueError):FinancialRecorderStore(h.path)
        with self.assertRaises(ValueError):ROWS._keys("attempt",("account-a",))

if __name__=="__main__":unittest.main()
