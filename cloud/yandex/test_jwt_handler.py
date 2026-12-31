import os,time,unittest,tempfile,json
from unittest.mock import patch
import jwt_live_handler as h
from server import SQLiteStore,seed,digest,encode,call,Fault

class Tests(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory()
        self.now=int(time.time())
        self.store=SQLiteStore(self.temp.name+"/state.db")
        self.doc,self.creds=seed("cloud02d","test",self.now)
        self.store.insert(self.doc)
        self.p=self.creds["player"]
        self.env=patch.dict(os.environ,{"CLOUD02_ENABLED":"1","CLOUD02_UNTIL":str(self.now+600),"CLOUD02_YDB_DATABASE":"/test/id","CLOUD02D_DB_ID":"id","CLOUD02_ORIGIN":"https://cloud02d.invalid"})
        self.env.start();h._store=self.store
    def tearDown(self):
        h._store=None;self.env.stop();self.temp.cleanup()
    def event(self,token=None,sub=None,scope=None):
        token=self.p["token"] if token is None else token
        return {"path":"/v1/rpc","httpMethod":"POST","headers":{"Authorization":"Bearer not-the-game-token","X-Game-Session":token,"Origin":"https://cloud02d.invalid"},"requestContext":{"authorizer":{"jwt":{"claims":{"sub":sub or digest(self.p["token"])}}}},"body":encode({"scope":scope or self.p["scope"],"action":"state","payload":None})}
    def test_jwt_context_plus_own_game_session(self):
        r=h.handler(self.event(),None);self.assertEqual(r["statusCode"],200);self.assertEqual(r["headers"]["X-Cloud02d-Code"],"executed");self.assertEqual(json.loads(r["body"])["state"],{"counter":0})
    def test_mismatch_and_absent_context(self):
        e=self.event(token=self.creds["master1"]["token"]);self.assertEqual(h.handler(e,None)["statusCode"],401)
        e=self.event();e["requestContext"]={};self.assertEqual(h.handler(e,None)["statusCode"],401)
    def test_scope_and_no_prepare_route(self):
        self.assertEqual(h.handler(self.event(scope=self.creds["master1"]["scope"]),None)["statusCode"],401)
        e=self.event();e["path"]="/prepare";e["body"]=encode({"prepare":self.doc});self.assertEqual(h.handler(e,None)["statusCode"],404)
    def test_session_cap(self):
        d=self.doc;p=self.p;s=p["scope"];key=digest(p["token"]);d["sessions"][key]["requests"]=159
        self.assertEqual(call(d,s,key,"state",None,self.now)[0],200)
        with self.assertRaises(Fault) as ctx:call(d,s,key,"state",None,self.now)
        self.assertEqual(ctx.exception.status,429)
        m=self.creds["master1"];self.assertEqual(call(d,m["scope"],digest(m["token"]),"state",None,self.now)[0],200)
    def test_disabled_no_access(self):
        with patch.dict(os.environ,{"CLOUD02_ENABLED":"0"}):
            self.assertEqual(h.handler(self.event(),None)["statusCode"],503)
if __name__=="__main__":unittest.main(verbosity=2)
