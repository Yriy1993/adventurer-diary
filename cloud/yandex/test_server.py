"""SQLite transaction/handler reference tests, no network to Yandex."""
import concurrent.futures, json, os, sqlite3, tempfile, unittest
from server import (SQLiteStore, dispatch, seed, encode, MAX_RECEIPTS, MAX_EVENTS,
                    MAX_REQUESTS, MAX_DOC, RATE_LIMIT, key, digest, YDBStore, handler)

class Tests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.path=os.path.join(self.tmp.name,"cloud02.sqlite")
        self.store=SQLiteStore(self.path)
        self.now=1000
        self.doc,self.creds=seed("test-account","test-campaign",self.now)
        self.store.insert(self.doc)
        self.m=self.creds["master1"];self.m2=self.creds["master2"];self.p=self.creds["player"]
    def tearDown(self): self.tmp.cleanup()
    def raw(self,event,notifier=None):
        out=dispatch(event,self.store,self.now,self.now+500,notifier=notifier)
        return out["statusCode"],json.loads(out["body"])
    def req(self,c,action,payload=None,s=None,notifier=None):
        return self.raw({"httpMethod":"POST","path":"/v1/rpc","headers":{"Authorization":"Bearer "+c["token"]},
            "body":encode({"scope":s or c["scope"],"action":action,"payload":payload})},notifier)
    def op(self,c=None,n="o1",rev=0,epoch=None,kind="test.increment",payload=None):
        c=c or self.m
        return {"protocol":1,"scope":c["scope"],"id":n,"epoch":epoch or self.doc["epoch"],
            "baseRevision":rev,"kind":kind,"payload":payload if payload is not None else {"amount":1},"createdAt":1000000}
    def ws(self,c,cid,kind="CONNECT",cursor=0):
        s=c["scope"]
        return self.raw({"path":"/v1/ws","httpMethod":"GET","requestContext":{"eventType":kind,"connectionId":cid},
            "queryStringParameters":{"account":s["accountRef"],"campaign":s["campaignId"],"actor":s["actorId"]},
            "headers":{"Sec-WebSocket-Protocol":"anb-v1,s."+c["token"]},"body":encode({"scope":s,"cursor":cursor})})
    def counter(self):
        return self.req(self.m,"state")[1]["state"]["counter"]
    def test_scope_and_visibility(self):
        self.assertIn("privateMarker",self.req(self.m,"state")[1]["state"])
        self.assertEqual(self.req(self.p,"state")[1]["state"],{"counter":0})
        self.assertEqual(self.req(self.p,"state",s=self.m["scope"])[0],401)
        self.assertEqual(self.req(self.p,"state",s={**self.p["scope"],"campaignId":"else"})[0],401)
        self.assertEqual(self.req(self.p,"state",s={**self.p["scope"],"role":"master"})[0],400)
    def test_independent_campaigns(self):
        d,c=seed("test-account","other",self.now);self.store.insert(d)
        self.assertEqual(self.req(c["master1"],"submit",self.op(c["master1"],epoch=d["epoch"]))[0],200)
        self.assertEqual(self.counter(),0)
        self.assertEqual(self.req(c["master1"],"state",s=self.m["scope"])[0],401)
    def test_duplicate_and_changed_body(self):
        o=self.op();r=self.req(self.m,"submit",o)
        self.assertEqual(r,self.req(self.m,"submit",o))
        self.assertEqual(r,self.req(self.m,"submit",o))
        self.assertEqual(self.req(self.m,"receipt",o)[1]["receipt"],r[1])
        self.assertEqual(self.req(self.m,"submit",{**o,"createdAt":1000001})[1]["error"],"id_collision")
        self.assertEqual(self.counter(),1)
    def test_restart_and_receipt(self):
        o=self.op();r=self.req(self.m,"submit",o)
        self.store=SQLiteStore(self.path)
        self.assertEqual(self.req(self.m,"receipt",o)[1]["receipt"],r[1])
        self.assertEqual(self.req(self.m,"submit",o),r)
        self.assertEqual(self.counter(),1)
    def test_concurrent_duplicate(self):
        o=self.op()
        with concurrent.futures.ThreadPoolExecutor(2) as pool:
            result=list(pool.map(lambda _:self.req(self.m,"submit",o),range(2)))
        self.assertEqual(result[0],result[1]);self.assertEqual(self.counter(),1)
    def test_concurrent_revision(self):
        with concurrent.futures.ThreadPoolExecutor(2) as pool:
            result=list(pool.map(lambda i:self.req(self.m,"submit",self.op(n="r"+str(i))),range(2)))
        self.assertEqual(sorted(r[1]["status"] for r in result),["applied","rejected"])
        self.assertEqual(self.counter(),1)
    def test_player_forbidden_and_other_receipt(self):
        o=self.op(self.p);self.assertEqual(self.req(self.p,"submit",o)[1]["reason"],"forbidden")
        self.assertEqual(self.req(self.p,"receipt",self.op())[0],403)
        self.assertEqual(self.req(self.p,"submit",self.op())[0],403)
        self.assertEqual(self.counter(),0)
    def test_handover_fence(self):
        o=self.op(kind="test.handover",payload={"sessionId":self.m2["sessionId"]})
        r=self.req(self.m,"submit",o)[1];self.assertEqual(r["status"],"applied")
        n=self.req(self.m2,"state")[1];self.assertNotEqual(n["epoch"],self.doc["epoch"])
        self.assertEqual(self.req(self.m,"submit",self.op(n="old",rev=1,epoch=n["epoch"]))[1]["reason"],"forbidden")
        self.assertEqual(self.req(self.m2,"submit",self.op(self.m2,n="stale",rev=1))[1]["reason"],"epoch")
        self.assertEqual(self.req(self.m2,"submit",self.op(self.m2,n="new",rev=1,epoch=n["epoch"]))[1]["status"],"applied")
        self.assertEqual(self.req(self.m,"receipt",o)[1]["receipt"],r);self.assertEqual(self.counter(),1)
    def test_revoke_and_binding(self):
        self.assertEqual(self.ws(self.p,"linkp")[0],200)
        self.assertEqual(self.ws(self.p,"linkp","MESSAGE")[0],200)
        self.req(self.m,"submit",self.op(kind="test.revoke",payload={"sessionId":self.p["sessionId"]}))
        self.assertEqual(self.req(self.p,"state")[0],401)
        self.assertEqual(self.ws(self.p,"linkp","MESSAGE")[0],401)
    def test_token_expiry_and_stand_window(self):
        self.now=1600
        self.assertEqual(self.req(self.m,"state")[0],401)
        self.assertEqual(dispatch({},self.store,self.now,self.now)["statusCode"],503)
        self.assertEqual(dispatch({},self.store,self.now,self.now+601)["statusCode"],503)
    def test_ws_scope_and_reconnect(self):
        self.assertEqual(self.ws(self.m,"link1")[0],200)
        self.assertEqual(self.ws(self.p,"link1","MESSAGE")[0],401)
        self.assertEqual(self.ws(self.p,"linkp","MESSAGE")[0],401)
        self.assertEqual(self.ws(self.m,"link2")[0],200)
        self.assertEqual(self.ws(self.m,"link1","MESSAGE")[0],401)
        self.req(self.m,"submit",self.op())
        r=self.ws(self.m,"link2","MESSAGE",0)[1]
        self.assertTrue(r["changed"]);self.assertEqual(r["eventCursor"],1)
        self.assertNotIn("privateMarker",encode(r))
    def test_push_only_after_commit_and_not_duplicate(self):
        self.ws(self.m,"link1");self.ws(self.p,"linkp")
        sent=[]
        def notifier(targets):
            # Reads committed document from independent connection.
            self.assertEqual(self.counter(),1)
            sent.extend(targets)
        o=self.op()
        self.req(self.m,"submit",o,notifier=notifier)
        self.req(self.m,"submit",o,notifier=notifier)
        self.assertEqual(set(sent),{"link1","linkp"});self.assertEqual(len(sent),2)
    def test_resume_gap(self):
        for i in range(MAX_EVENTS+2):
            self.now=1000+i
            r=self.req(self.m,"submit",self.op(n="r"+str(i),rev=i))[1]
            self.assertEqual(r["status"],"applied")
        gap=self.req(self.p,"events",0)[1]
        self.assertTrue(gap["reset"]);self.assertEqual(gap["snapshot"]["state"]["counter"],MAX_EVENTS+2)
        r=self.req(self.p,"resume",MAX_EVENTS)[1]
        self.assertFalse(r["resume"]["reset"]);self.assertEqual(len(r["resume"]["events"]),2)
        self.assertNotIn("privateMarker",encode(r))
    def test_rate_and_total_limit(self):
        for _ in range(RATE_LIMIT):
            self.assertEqual(self.req(self.p,"health")[0],200)
        self.assertEqual(self.req(self.p,"health")[0],429)
        self.now+=10;self.assertEqual(self.req(self.p,"health")[0],200)
        def setcount(d):d["requests"]=MAX_REQUESTS
        self.store.transact(key(self.m["scope"]),setcount)
        self.assertEqual(self.req(self.m,"submit",self.op())[0],429)
    def test_receipt_capacity_no_eviction(self):
        def fill(d):
            for i in range(MAX_RECEIPTS):d["receipts"][str(i)]={"digest":"x","receipt":{}}
        self.store.transact(key(self.m["scope"]),fill)
        self.assertEqual(self.req(self.m,"submit",self.op())[0],429)
        self.assertEqual(self.counter(),0)
    def test_storage_rollback(self):
        import server
        prev=server.MAX_DOC;server.MAX_DOC=1
        try:self.assertEqual(self.req(self.m,"submit",self.op())[0],429)
        finally:server.MAX_DOC=prev
        self.assertEqual(self.counter(),0);self.assertIsNone(self.req(self.m,"receipt",self.op())[1]["receipt"])
    def test_invalid_payload_and_origin(self):
        self.assertEqual(self.req(self.m,"submit",self.op(payload={"amount":True}))[0],400)
        self.assertEqual(self.req(self.m,"submit",self.op(payload={"amount":2}))[0],400)
        self.assertEqual(self.raw({"path":"/v1/rpc","httpMethod":"POST","headers":{"Origin":"https://untrusted.invalid"}})[0],403)
        self.assertEqual(self.raw({"path":"/v1/rpc","httpMethod":"POST","headers":{"Authorization":"Bearer "+self.m["token"]},"body":"x"*8193})[0],400)
        self.assertEqual(self.raw({"path":"/v1/rpc","httpMethod":"POST","headers":{"Authorization":"Bearer "+self.m["token"]},"body":'{"scope":{},"scope":{}}'})[0],400)
        self.assertEqual(self.counter(),0)
    def test_disabled_default(self):
        from unittest.mock import patch
        with patch.dict(os.environ,{"CLOUD02_ENABLED":"0"},clear=True):
            self.assertEqual(handler({},None)["statusCode"],503)
    def test_cross_actor_links(self):
        self.ws(self.p,"p")
        self.assertEqual(self.ws(self.m,"p","MESSAGE")[0],401)

if __name__=="__main__":unittest.main(verbosity=2)
