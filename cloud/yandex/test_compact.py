"""CLOUD-04A local transactions and native SDK recording; no network."""
import concurrent.futures
import inspect
import secrets
import sqlite3
import tempfile
import threading
import unittest
from pathlib import Path
from types import SimpleNamespace
import re

from bootstrap import BootstrapService, Profile, SigningKeys, TrustedProfiles
from compact_service import CompactService
from compact_store import SQLiteCompactStore, NativeCompactStore, Transaction, TABLES, ddl, UnknownCommit
from server import encode, digest, MAX_RECEIPTS, Fault, MAX_REQUESTS
from invite_sessions import RATE_LIMIT, MAX_INVITES

UNAUTH=(401,{"error":"unauthorized"})


class Recorder:
    """Fake remote session executing equivalent SQL in local SQLite.
    Exercises actual adapter paths, prepared statements and commit semantics,
    but NOT a YDB parser/emulator or YDB transaction validation."""
    def __init__(self,path):
        self.path=path; self.calls=[]; self.executions=0; self.commits=0; self.rollbacks=0
        self.fail_commit=False; self.fail_commit_at=None; self.fail_execute=False; self.fail_batch_after=None; self.swap_batch=False
        with sqlite3.connect(path) as con:con.executescript(ddl(False))
    def retry_operation_sync(self,work,retry_settings=None):
        import ydb
        assert retry_settings.max_retries==0 and not retry_settings.idempotent
        con=sqlite3.connect(self.path,timeout=5,isolation_level=None)
        con.row_factory=sqlite3.Row
        con.execute("BEGIN IMMEDIATE")
        owner=self
        class Tx:
            def execute(self,q,parameters=None,commit_tx=False,settings=None):
                assert commit_tx is False and settings is not None
                declared=re.findall(r"DECLARE (\$[A-Za-z0-9_]+) AS (Utf8|Uint64);",q)
                assert {k for k,_ in declared}==set(parameters)
                for k,typ in declared:
                    assert isinstance(parameters[k],str) if typ=="Utf8" else type(parameters[k]) is int and parameters[k]>=0
                sql=re.sub(r"DECLARE \$[A-Za-z0-9_]+ AS (?:Utf8|Uint64);\s*","",q)
                owner.executions+=1
                if owner.fail_execute:
                    owner.fail_execute=False
                    raise RuntimeError("injected statement failure")
                # Translate every statement independently in one open SQLite txn.
                # Not a real native YQL parser. Do not retain parameter values.
                statements=[q.strip()+";" for q in sql.split(";") if q.strip()]
                sets=[]
                for n,q in enumerate(statements):
                    owner.calls.append(q)
                    cur=con.execute(q.replace("$",":"),{k[1:]:v for k,v in parameters.items()})
                    if cur.description:sets.append(SimpleNamespace(rows=[dict(r) for r in cur]))
                    if len(statements)>1 and q.startswith(("UPDATE","INSERT")) and owner.fail_batch_after==n+1:
                        owner.fail_batch_after=None
                        raise RuntimeError("injected failure after partial batch SQL")
                if owner.swap_batch and len(sets)>1:
                    owner.swap_batch=False
                    sets.reverse()
                return sets
            def commit(self,settings=None):
                con.commit();owner.commits+=1
                if owner.fail_commit or owner.fail_commit_at==owner.commits:
                    owner.fail_commit=False;owner.fail_commit_at=None
                    raise RuntimeError("lost commit response")
            def rollback(self,settings=None):
                con.rollback();owner.rollbacks+=1
        class Session:
            def prepare(self,q,settings=None):
                assert settings is not None
                return q
            def transaction(self,mode):
                assert isinstance(mode,ydb.SerializableReadWrite)
                return Tx()
        try:return work(Session())
        finally:con.close()


class Scenario:
    def setup_model(self,native=False):
        self.tmp=tempfile.TemporaryDirectory();self.addCleanup(self.tmp.cleanup)
        self.path=str(Path(self.tmp.name)/"test.sqlite")
        self.now=10000;self.end=self.now+600;self.key=secrets.token_bytes(32)
        self.native=native
        self.rec=Recorder(self.path) if native else None
        self.store=NativeCompactStore(self.rec,batch=True) if native else SQLiteCompactStore(self.path)
        self.service=self.open()
        self.service.initialize_fixture()
        self.profile=Profile("fixture-a","account-a","https://a.example.invalid")
        self.keys=SigningKeys()
        self.server=BootstrapService(self.service,self.profile,self.keys)
        self.master=self.server.private_master_fixture("campaign","Учебная кампания")
        self.dir=TrustedProfiles();self.dir.add_verified(self.profile,self.keys.jwks(self.now))

    def open(self,account="account-a",key=None):
        return CompactService(self.store,account,key or self.key,self.end,lambda:self.now)

    def call(self,action,cred,**body):
        return self.server.invoke(action,encode({"scope":cred["scope"],**body}),cred["gameJwt"],cred["token"])

    def issue(self):
        st,i=self.call("issue",self.master,epoch=self.master["epoch"])
        self.assertEqual(st,200)
        return i,self.dir.decode(i["envelope"],self.now)

    def preview(self,route,proof=None):
        proof=proof or secrets.token_urlsafe(32)
        st,p=self.server.invoke("preview",encode({"code":route["code"],"proof":proof}),route["bootstrapJwt"])
        self.assertEqual(st,200)
        return {"code":route["code"],"proof":proof,"ticket":p["ticket"],"confirm":True},p

    def join(self,route,b):
        return self.server.invoke("join",encode(b),route["bootstrapJwt"])

    def joined(self):
        i,r=self.issue();b,_=self.preview(r);st,p=self.join(r,b);self.assertEqual(st,200)
        return i,r,b,p

    def op(self,cred=None,opid=None,rev=0,epoch=None):
        c=cred or self.master
        return {"protocol":1,"scope":c["scope"],"id":opid or secrets.token_hex(16),
                "epoch":epoch or self.master["epoch"],"baseRevision":rev,"kind":"test.increment","payload":{"amount":1},"createdAt":self.now}

    def sql(self,q,args=()):
        with sqlite3.connect(self.path) as con:return con.execute(q,args).fetchall()

    def count(self,table):
        return self.sql(f"SELECT count(*) FROM cloud04a_{table}")[0][0]


class Local(Scenario,unittest.TestCase):
    def setUp(self):self.setup_model()
    def test_two_clients_and_scope_privacy(self):
        _,_,_,p=self.joined();_,_,_,q=self.joined()
        self.assertNotEqual(p["sessionId"],q["sessionId"])
        self.assertEqual(self.call("verify",p)[0],200)
        self.assertEqual(self.call("verify",q)[0],200)
        self.assertTrue("privateMarker" in self.call("read",self.master,payload=None)[1]["state"])
        self.assertEqual(self.call("read",p,payload=None)[1]["state"],{"counter":0})
        self.assertEqual(self.call("verify",{**p,"scope":q["scope"]}),UNAUTH)
        self.assertEqual(self.server.invoke("verify",encode({"scope":p["scope"]}),p["gameJwt"],q["token"]),UNAUTH)
    def test_signature_and_profile_integrated(self):
        _,_,_,p=self.joined()
        self.assertEqual(self.server.invoke("state",encode({"scope":p["scope"],"payload":None}),"bad",p["token"]),UNAUTH)
        self.assertEqual(self.service.invoke("verify",encode({"scope":p["scope"]}),p["token"]),UNAUTH)
        self.assertEqual(self.call("issue",p,epoch=self.master["epoch"])[0],403)
        other=self.open("account-b",secrets.token_bytes(32));other.initialize_fixture()
        other_profile=Profile("fixture-b","account-b","https://b.example.invalid")
        other_server=BootstrapService(other,other_profile,self.keys)
        m=other_server.private_master_fixture("campaign","Другая")
        self.assertEqual(self.server.invoke("verify",encode({"scope":m["scope"]}),m["gameJwt"],m["token"]),UNAUTH)
        self.dir.add_verified(other_profile,self.keys.jwks(self.now))
        st,i=other_server.invoke("issue",encode({"scope":m["scope"],"epoch":m["epoch"]}),m["gameJwt"],m["token"])
        self.assertEqual(st,200)
        r=self.dir.decode(i["envelope"],self.now)
        self.assertEqual(self.server.invoke("preview",encode({"code":r["code"],"proof":secrets.token_urlsafe(32)}),r["bootstrapJwt"]),UNAUTH)
    def test_preview_verify_read_receipt_watch_only_budget_write(self):
        i,r=self.issue();self.store.metrics.clear();b,p=self.preview(r)
        self.assertEqual(set(p),{"providerId","campaignLabel","role","expiresAt","ticket"})
        self.assertEqual([x[0] for x in self.store.metrics if x[1]!="read"],["budget"])
        st,c=self.join(r,b);self.assertEqual(st,200)
        self.store.metrics.clear()
        for action,body in (("verify",{}),("read",{"payload":None}),("watch",{"payload":0}),("events",{"payload":0}),
                            ("receipt",{"payload":self.op(c)})):
            self.assertEqual(self.call(action,c,**body)[0],200)
        self.assertEqual([x[0] for x in self.store.metrics if x[1]!="read"],["budget"]*5)
    def test_join_race_different_claimants(self):
        _,r=self.issue();a,_=self.preview(r);b,_=self.preview(r)
        barrier=threading.Barrier(2)
        def run(body):
            barrier.wait(timeout=5);return self.join(r,body)
        with concurrent.futures.ThreadPoolExecutor(2) as ex:out=list(ex.map(run,(a,b)))
        self.assertEqual(sorted(x[0] for x in out),[200,401]);self.assertEqual(self.count("session"),2)
    def test_join_race_same_claimant(self):
        _,r=self.issue();b,_=self.preview(r);barrier=threading.Barrier(2)
        def run(_):
            barrier.wait(timeout=5);return self.join(r,b)
        with concurrent.futures.ThreadPoolExecutor(2) as ex:out=list(ex.map(run,range(2)))
        self.assertEqual(out[0][0],200);self.assertTrue(out[0]==out[1]);self.assertEqual(self.count("session"),2)
    def test_join_rollback_and_unknown_commit(self):
        _,r=self.issue();b,_=self.preview(r);self.store.fail_before="join"
        self.assertEqual(self.join(r,b),(503,{"error":"storage"}));self.assertEqual(self.count("session"),1)
        self.store.unknown_after="join"
        self.assertEqual(self.join(r,b),(503,{"error":"unknown_commit"}));self.assertEqual(self.count("session"),2)
        restarted=self.open();restarted.initialize_fixture()
        self.server=BootstrapService(restarted,self.profile,self.keys)
        st,out=self.join(r,b);self.assertEqual(st,200);self.assertEqual(self.count("session"),2)
        st,out2=self.join(r,b);self.assertTrue(out==out2 and st==200)
    def test_charge_unknown_does_not_execute_business(self):
        self.store.unknown_after="charge"
        self.assertEqual(self.call("issue",self.master,epoch=self.master["epoch"]),(503,{"error":"unknown_commit"}))
        self.assertEqual(self.count("invite"),0)
    def test_expiry_and_revoke(self):
        i,r,b,p=self.joined()
        self.assertEqual(self.call("revoke_invite",self.master,epoch=self.master["epoch"],inviteId=i["inviteId"])[0],200)
        self.assertEqual(self.call("verify",p),UNAUTH)
        self.assertEqual(self.join(r,b),UNAUTH)
        _,r2=self.issue();b2,_=self.preview(r2)
        self.now+=120
        self.assertEqual(self.join(r2,b2),UNAUTH)
    def test_join_revoke_race(self):
        i,r=self.issue();b,_=self.preview(r);barrier=threading.Barrier(2)
        def join():barrier.wait(timeout=5);return self.join(r,b)
        def revoke():barrier.wait(timeout=5);return self.call("revoke_invite",self.master,epoch=self.master["epoch"],inviteId=i["inviteId"])
        with concurrent.futures.ThreadPoolExecutor(2) as ex:
            a,c=ex.submit(join),ex.submit(revoke);joined,revoked=a.result(),c.result()
        self.assertEqual(revoked[0],200)
        self.assertIn(joined[0],(200,401))
        if joined[0]==200:self.assertEqual(self.call("verify",joined[1]),UNAUTH)
        self.assertEqual(self.join(r,b),UNAUTH)
    def test_lease_fence_unclaimed_invite_and_writes(self):
        _,r=self.issue();b,_=self.preview(r)
        self.sql("UPDATE cloud04a_authority SET epoch='next', lease_holder='other' WHERE account='account-a'")
        self.assertEqual(self.join(r,b),UNAUTH)
        self.assertEqual(self.call("issue",self.master,epoch=self.master["epoch"])[0],403)
        self.assertEqual(self.call("submit",self.master,payload=self.op())[1]["reason"],"forbidden")
    def test_stale_epoch_and_revision_receipts(self):
        self.assertEqual(self.call("submit",self.master,payload=self.op(epoch="wrong"))[1]["reason"],"epoch")
        self.assertEqual(self.call("submit",self.master,payload=self.op(rev=1))[1]["reason"],"revision")
        self.assertEqual(self.call("read",self.master,payload=None)[1]["state"]["counter"],0)
        self.assertEqual(self.count("receipt"),2);self.assertEqual(self.count("event"),0)
    def test_atomic_increment_receipt_and_event(self):
        op=self.op();st,out=self.call("submit",self.master,payload=op)
        self.assertEqual(st,200);self.assertEqual(out["status"],"applied")
        self.store.metrics.clear()
        self.assertEqual(self.call("submit",self.master,payload=op),(200,out))
        self.assertEqual([x[0] for x in self.store.metrics if x[1]!="read"],["budget"])
        self.assertEqual(self.call("receipt",self.master,payload=op)[1]["receipt"],out)
        self.assertEqual(self.call("submit",self.master,payload={**op,"createdAt":self.now+1})[0],409)
        self.assertEqual(self.count("receipt"),1);self.assertEqual(self.count("event"),1)
        self.assertEqual(self.call("read",self.master,payload=None)[1]["state"]["counter"],1)
    def test_concurrent_operations_same_id(self):
        op=self.op();barrier=threading.Barrier(2)
        def run(_):
            barrier.wait(timeout=5);return self.call("submit",self.master,payload=op)
        with concurrent.futures.ThreadPoolExecutor(2) as ex:out=list(ex.map(run,range(2)))
        self.assertEqual(out[0],out[1]);self.assertEqual(out[0][1]["status"],"applied")
        self.assertEqual(self.count("receipt"),1);self.assertEqual(self.count("event"),1)
    def test_concurrent_distinct_ids_same_revision(self):
        ops=[self.op(),self.op()];barrier=threading.Barrier(2)
        def run(op):
            barrier.wait(timeout=5);return self.call("submit",self.master,payload=op)
        with concurrent.futures.ThreadPoolExecutor(2) as ex:out=list(ex.map(run,ops))
        self.assertEqual(sorted(x[1]["status"] for x in out),["applied","rejected"])
        self.assertEqual(self.count("receipt"),2);self.assertEqual(self.count("event"),1)
    def test_unknown_operation_commit_receipt_and_retry(self):
        op=self.op();self.store.unknown_after="submit"
        self.assertEqual(self.call("submit",self.master,payload=op),(503,{"error":"unknown_commit"}))
        receipt=self.call("receipt",self.master,payload=op)[1]["receipt"]
        self.assertEqual(receipt["status"],"applied")
        self.assertEqual(self.call("submit",self.master,payload=op),(200,receipt))
        self.assertEqual(self.count("event"),1)
    def test_operation_rollback_no_partial_writes(self):
        op=self.op();self.store.fail_before="submit"
        self.assertEqual(self.call("submit",self.master,payload=op),(503,{"error":"storage"}))
        self.assertEqual(self.count("receipt"),0);self.assertEqual(self.count("event"),0)
        self.assertEqual(self.call("read",self.master,payload=None)[1]["state"]["counter"],0)
        self.assertEqual(self.call("submit",self.master,payload=op)[1]["status"],"applied")
    def test_player_cannot_write_or_read_other_receipt(self):
        _,_,_,p=self.joined();op=self.op()
        self.assertEqual(self.call("submit",self.master,payload=op)[0],200)
        self.assertEqual(self.call("receipt",p,payload=op)[0],403)
        self.assertEqual(self.call("submit",p,payload=self.op(p,rev=1))[1]["reason"],"forbidden")
        self.assertEqual(self.call("read",p,payload=None)[1]["state"],{"counter":1})
        e=self.call("events",p,payload=0)[1]
        self.assertEqual(set(e["events"][0]),{"cursor","epoch","revision","type","counter"})
        self.assertNotIn("privateMarker",encode(e))
    def test_cap_and_event_reset_no_eviction(self):
        # Synthetic local cap fixture, no real stress or cloud requests.
        self.sql("UPDATE cloud04a_op_count SET receipt_count=?",(MAX_RECEIPTS,))
        self.assertEqual(self.call("submit",self.master,payload=self.op())[0],429)
        self.assertEqual(self.count("receipt"),0)
        self.sql("UPDATE cloud04a_projection SET counter=33,revision=33,cursor=33")
        self.assertTrue(self.call("events",self.master,payload=0)[1]["reset"])
        self.assertTrue(self.call("events",self.master,payload=99)[1]["reset"])
    def test_receipt_replay_survives_cap_and_stale_epoch(self):
        op=self.op();status,old=self.call("submit",self.master,payload=op);self.assertEqual(status,200)
        self.sql("UPDATE cloud04a_op_count SET receipt_count=?",(MAX_RECEIPTS,))
        self.sql("UPDATE cloud04a_authority SET epoch='other'")
        self.assertEqual(self.call("submit",self.master,payload=op),(200,old))
        self.assertEqual(self.call("submit",self.master,payload=self.op(rev=1))[0],429)
    def test_invite_cap_and_session_cap_are_atomic(self):
        self.sql("UPDATE cloud04a_authority SET invite_count=?",(MAX_INVITES,))
        self.assertEqual(self.call("issue",self.master,epoch=self.master["epoch"])[0],429)
        self.sql("UPDATE cloud04a_authority SET invite_count=0, session_count=6")
        _,r=self.issue();b,_=self.preview(r)
        self.assertEqual(self.join(r,b)[0],429)
        self.assertEqual(self.sql("SELECT session_id FROM cloud04a_invite"),[("",)])
    def test_rate_limit_private_revoke_and_stop(self):
        _,r,b,p=self.joined()
        self.sql("UPDATE cloud04a_budget SET window_count=?",(RATE_LIMIT,))
        self.assertEqual(self.call("verify",p)[0],429)
        self.assertTrue(self.service.emergency_revoke("account-a","campaign",p["sessionId"]))
        self.now+=10
        self.assertEqual(self.call("verify",p),UNAUTH)
        self.sql("UPDATE cloud04a_budget SET requests=?",(MAX_REQUESTS,))
        self.service.emergency_stop()
        restarted=self.open();restarted.initialize_fixture()
        self.server=BootstrapService(restarted,self.profile,self.keys)
        self.assertEqual(self.call("verify",self.master),(503,{"error":"unavailable"}))
        self.assertEqual(self.join(r,b),(503,{"error":"unavailable"}))
        self.assertEqual(self.sql("SELECT stopped FROM cloud04a_control"),[(1,)])
    def test_stop_other_account_isolated(self):
        other=self.open("account-b",secrets.token_bytes(32));other.initialize_fixture()
        other_server=BootstrapService(other,Profile("fixture-b","account-b","https://b.example.invalid"),self.keys)
        m=other_server.private_master_fixture("campaign","Другая")
        self.service.emergency_stop()
        self.assertEqual(other_server.invoke("verify",encode({"scope":m["scope"]}),m["gameJwt"],m["token"])[0],200)
    def test_key_deadline_and_retention(self):
        self.now+=1
        bad=self.open(key=secrets.token_bytes(32))
        with self.assertRaises(Fault):bad.initialize_fixture()
        op=self.op();self.assertEqual(self.call("submit",self.master,payload=op)[0],200)
        self.now=self.end
        self.assertEqual(self.call("receipt",self.master,payload=op)[0],503)
        self.assertEqual(self.count("receipt"),1)
        # A new deadline cannot reset this account's receipt lifetime.
        new=CompactService(self.store,"account-a",self.key,self.now+600,lambda:self.now)
        with self.assertRaises(Fault):new.initialize_fixture()
    def test_invalid_auth_attempts_consume_budget(self):
        for _ in range(RATE_LIMIT):
            self.assertEqual(self.server.invoke("verify",encode({"scope":self.master["scope"]}),"bad",self.master["token"]),UNAUTH)
        self.assertEqual(self.call("verify",self.master)[0],429)
        self.assertEqual(self.sql("SELECT requests FROM cloud04a_budget"),[(RATE_LIMIT,)])
        self.now+=10
        self.assertEqual(self.call("verify",self.master)[0],200)

    def test_readonly_event_range_and_reset(self):
        # Trusted local fixture fills the retained event range; no live requests.
        def fill(tx):
            pair=("account-a","campaign")
            for n in range(1,34):
                tx.insert("event",{"account":pair[0],"campaign":pair[1],"epoch":self.master["epoch"],
                                   "event_type":"test.increment","cursor":n,"revision":n,"counter":n})
            tx.update("projection",pair,{"counter":33,"revision":33,"cursor":33})
        self.store.transact(fill)
        self.store.metrics.clear()
        e=self.call("events",self.master,payload=1)[1]
        self.assertFalse(e["reset"]);self.assertEqual(len(e["events"]),32)
        self.assertEqual([x["cursor"] for x in e["events"]],list(range(2,34)))
        self.assertTrue(self.call("events",self.master,payload=0)[1]["reset"])
        self.assertEqual([x[0] for x in self.store.metrics if x[1]!="read"],["budget","budget"])

    def test_no_open_credentials_in_rows_or_metrics(self):
        i,r,b,p=self.joined()
        raw=Path(self.path).read_bytes()
        for x in (r["code"],r["code"].split(":")[-1],i["envelope"],r["bootstrapJwt"],b["proof"],b["ticket"],p["token"],p["gameJwt"],self.master["token"]):
            self.assertTrue(x.encode() not in raw)
        self.assertTrue(self.key not in raw)
        self.assertTrue(all(len(x)==4 and type(x[3]) is int for x in self.store.metrics))


class NativeRecording(Scenario,unittest.TestCase):
    def setUp(self):self.setup_model(native=True)
    def test_actual_sdk_signatures(self):
        import ydb
        for f,param in ((ydb.RetrySettings,"idempotent"),(ydb.RetrySettings,"max_retries"),
                        (ydb.SessionPool.retry_operation_sync,"retry_settings"),(ydb.Session.prepare,"settings"),(ydb.table.TxContext.execute,"commit_tx"),
                        (ydb.table.TxContext.commit,"settings"),(ydb.table.TxContext.rollback,"settings")):
            self.assertIn(param,inspect.signature(f).parameters)
    def test_native_full_flow_and_read_write_separation(self):
        i,r,b,p=self.joined()
        self.rec.calls.clear()
        self.assertEqual(self.call("read",p,payload=None)[0],200)
        self.assertEqual([q for q in self.rec.calls if q.startswith(("UPDATE","INSERT"))],
                         ["UPDATE cloud04a_budget SET `requests`=$v_requests, `window_id`=$v_window_id, `window_count`=$v_window_count, `last_now`=$v_last_now WHERE `account`=$k_account;"])
        self.assertEqual(self.call("submit",self.master,payload=self.op())[1]["status"],"applied")
        self.assertEqual(self.call("events",p,payload=0)[1]["eventCursor"],1)
        self.assertTrue(any("ORDER BY `cursor` LIMIT 32" in q for q in self.rec.calls))
        self.assertEqual(self.call("revoke_invite",self.master,epoch=self.master["epoch"],inviteId=i["inviteId"])[0],200)
        self.assertEqual(self.call("verify",p),UNAUTH)
        self.assertTrue(all("WHERE" in q for q in self.rec.calls if q.startswith("SELECT")))
    def test_native_unknown_commit_not_retried(self):
        # Inject loss only on business callback (skip separate charge via direct store).
        def work(tx):
            row=tx.get("projection",("account-a","campaign"))
            tx.update("projection",("account-a","campaign"),{"counter":row["counter"]+1})
        before=self.rec.commits;self.rec.fail_commit=True
        with self.assertRaises(UnknownCommit):self.store.transact(work)
        self.assertEqual(self.rec.commits,before+1)
        self.assertEqual(self.sql("SELECT counter FROM cloud04a_projection"),[(1,)])
    def test_native_service_unknown_commit_recovery(self):
        _,r=self.issue();b,_=self.preview(r)
        self.rec.fail_commit_at=self.rec.commits+2
        self.assertEqual(self.join(r,b),(503,{"error":"unknown_commit"}))
        self.assertEqual(self.count("session"),2)
        st,p=self.join(r,b);self.assertEqual(st,200)
        self.assertEqual(self.count("session"),2)
        op=self.op()
        self.rec.fail_commit_at=self.rec.commits+2
        self.assertEqual(self.call("submit",self.master,payload=op),(503,{"error":"unknown_commit"}))
        before=self.call("receipt",self.master,payload=op)[1]["receipt"]
        self.assertEqual(before["status"],"applied")
        self.assertEqual(self.call("submit",self.master,payload=op),(200,before))
        self.assertEqual(self.count("event"),1)
    def test_native_rollback_on_statement_or_business_failure(self):
        before=self.rec.rollbacks;self.rec.fail_execute=True
        with self.assertRaises(RuntimeError):self.store.transact(lambda tx:tx.get("control",("account-a",)))
        self.assertGreater(self.rec.rollbacks,before)
        def work(tx):
            tx.get("projection",("account-a","campaign"))
            tx.update("projection",("account-a","campaign"),{"counter":9})
            raise Fault(400,"invalid")
        with self.assertRaises(Fault):self.store.transact(work)
        self.assertEqual(self.sql("SELECT counter FROM cloud04a_projection"),[(0,)])
    def test_full_key_batch_result_order_and_missing(self):
        pair=("account-a","campaign")
        before=self.rec.executions
        out=self.store.transact(lambda tx:tx.get_many((("projection",pair),("projection",("account-a","absent")),("authority",pair))),readonly=True)
        self.assertEqual(self.rec.executions-before,1)
        self.assertEqual(out[0]["counter"],0)
        self.assertIsNone(out[1])
        self.assertEqual(out[2]["campaign"],"campaign")

    def test_wrong_result_set_fails_closed(self):
        self.rec.swap_batch=True
        with self.assertRaises(RuntimeError):
            self.store.transact(lambda tx:tx.get_many((("projection",("account-a","campaign")),("authority",("account-a","campaign")))),readonly=True)

    def test_batch_full_validation_before_execution(self):
        start=self.rec.executions
        with self.assertRaises(ValueError):
            self.store.transact(lambda tx:tx.get_many((("control",("account-a",)),("projection",("account-a",)))))
        with self.assertRaises(ValueError):
            self.store.transact(lambda tx:tx.mutate_many((("update","projection",("account-a","campaign"),{"counter":1}),("update","projection",("account-a","campaign"),{"revision":1}))))
        with self.assertRaises(ValueError):
            self.store.transact(lambda tx:tx.mutate_many((("update","projection",("account-a","campaign"),{"counter":1}),)),readonly=True)
        self.assertEqual(self.rec.executions,start)

    def test_multi_write_atomic_failure_then_same_id(self):
        op=self.op();self.rec.fail_batch_after=2
        self.assertEqual(self.call("submit",self.master,payload=op)[0],503)
        self.assertEqual(self.sql("SELECT counter FROM cloud04a_projection"),[(0,)])
        self.assertEqual(self.count("event"),0);self.assertEqual(self.count("receipt"),0)
        self.assertEqual(self.call("submit",self.master,payload=op)[1]["status"],"applied")
        self.assertEqual(self.count("receipt"),1);self.assertEqual(self.count("event"),1)
        self.assertEqual(self.sql("SELECT counter FROM cloud04a_projection"),[(1,)])

    def test_native_default_preserves_verified_sequential_path(self):
        sequential=NativeCompactStore(self.rec)
        # Existing fixture data, identical query/logic, no opt-in.
        self.service.store=sequential
        self.rec.calls.clear();before=self.rec.executions
        self.assertEqual(self.call("state",self.master,payload=None)[0],200)
        self.assertEqual(self.rec.executions-before,7)
        self.assertEqual(len(self.rec.calls),7)
        self.rec.calls.clear();before=self.rec.executions
        self.assertEqual(self.call("submit",self.master,payload=self.op())[1]["status"],"applied")
        self.assertEqual(self.rec.executions-before,13)
        self.assertEqual(len(self.rec.calls),13)

    def test_native_roundtrip_reduction_state_and_submit(self):
        self.rec.calls.clear()
        before=self.rec.executions
        self.assertEqual(self.call("state",self.master,payload=None)[0],200)
        # 2 charge + 3 business queries vs 7 in prior adapter.
        self.assertEqual(self.rec.executions-before,5)
        self.assertEqual(len(self.rec.calls),7)
        self.rec.calls.clear();before=self.rec.executions
        self.assertEqual(self.call("submit",self.master,payload=self.op())[1]["status"],"applied")
        # Same logical read/write set, 7 executions instead of 13.
        self.assertEqual(self.rec.executions-before,7)
        self.assertEqual(len(self.rec.calls),13)

    def test_schema_and_bounded_query_guard(self):
        source=Path(__file__).with_name("compact_schema.yql").read_text()
        self.assertTrue(source.endswith(ddl()))
        tx=Transaction(lambda q,p:[],native=True,readonly=True)
        with self.assertRaises(ValueError):tx.get("session",("account-a","campaign"))
        with self.assertRaises(ValueError):tx.event_range("account-a","campaign",0,33)
        with self.assertRaises(ValueError):tx.update("projection",("account-a","campaign"),{"counter":1})
        with self.assertRaises(ValueError):tx.get("arbitrary",())
        self.assertEqual(len(TABLES),12)

if __name__=="__main__":unittest.main(verbosity=2)
