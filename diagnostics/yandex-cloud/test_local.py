"""Offline-only handler tests using a transactional SQLite substitute. Does not verify native YDB."""
import tempfile, sqlite3, json, concurrent.futures, unittest
from pathlib import Path
from index import dispatch,outcome
KEY="synthetic-local-test"
ROOM="diagnostic-room-001"
OP="diagnostic-operation-001"

class SQLiteSubstitute:
    def __init__(self,path):
        self.path=path
        with sqlite3.connect(path) as db:
            db.execute("CREATE TABLE IF NOT EXISTS ops(room TEXT, op TEXT, receipt INT, PRIMARY KEY(room,op))")
    def state(self,room,op=None):
        with sqlite3.connect(self.path,timeout=10) as db:
            db.execute("BEGIN IMMEDIATE")
            rows=db.execute("SELECT op,receipt FROM ops WHERE room=?",(room,)).fetchall()
            status,body,addition=outcome(rows,op,"sqlite-local-surrogate")
            if addition:
                db.execute("INSERT INTO ops VALUES (?,?,?)",(room,*addition))
            return status,body

class Test(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.path=Path(self.tmp.name)/"test.db"
        self.store=SQLiteSubstitute(self.path)
    def tearDown(self):
        self.tmp.cleanup()
    def api(self,path,method="GET",body=None,key=KEY,room=ROOM):
        event={"path":path,"httpMethod":method,"headers":{"Authorization":"Bearer "+key},
               "queryStringParameters":{"room":room},"body":json.dumps(body) if body is not None else None}
        r=dispatch(event,KEY,lambda:self.store)
        return r["statusCode"],json.loads(r["body"])
    def ws(self,kind,body=None,key=KEY):
        e={"path":"/ws","requestContext":{"eventType":kind,"connectionId":"synthetic"},"headers":{"Sec-WebSocket-Protocol":"diag-v1, key."+key},"body":json.dumps(body) if body is not None else None}
        return dispatch(e,KEY,lambda:self.store)
    def test_page(self):
        r=dispatch({"path":"/","httpMethod":"GET"},KEY)
        self.assertIn("Проверка Yandex Cloud",r["body"]);self.assertIn("Тест 6 минут",r["body"])
    def test_auth(self):
        self.assertEqual(self.api("/ping",key="bad")[0],401)
        self.assertEqual(self.api("/ping")[1]["ok"],True)
        self.assertEqual(dispatch({"path":"/ping","httpMethod":"GET"},"")["statusCode"],503)
    def test_payload(self):
        self.assertEqual(self.api("/event","POST",{"seq":5,"kind":"test"})[1]["seq"],5)
        for b in [{"seq":True,"kind":"test"},{"seq":3,"kind":"bad"},{"seq":3,"kind":"test","padding":"X"*3000}]:
            self.assertEqual(self.api("/event","POST",b)[0],400)
    def test_ws(self):
        self.assertEqual(self.ws("CONNECT",key="bad")["statusCode"],401)
        self.assertEqual(self.ws("CONNECT")["headers"]["sec-websocket-protocol"],"diag-v1")
        self.assertEqual(json.loads(self.ws("MESSAGE",{"seq":8,"kind":"test"})["body"]),{"seq":8,"ok":True})
        self.assertEqual(self.ws("MESSAGE",{"seq":0,"kind":"bad"})["statusCode"],400)
        self.assertEqual(self.ws("DISCONNECT")["statusCode"],200)
    def test_concurrent_dedup(self):
        self.assertEqual(self.api("/state")[1]["state"]["tokens"],0)
        with concurrent.futures.ThreadPoolExecutor(max_workers=2) as ex:
            results=list(ex.map(lambda _: self.api("/apply","POST",{"op":OP}),range(2)))
        self.assertEqual(sorted(r[1]["duplicate"] for r in results),[False,True])
        self.assertEqual(self.api("/state")[1]["state"]["tokens"],1)
        self.api("/apply","POST",{"op":"diagnostic-operation-002"})
        self.assertEqual(self.api("/apply","POST",{"op":OP})[1]["receipt"],1)
        self.assertEqual(self.api("/state")[1]["state"]["tokens"],2)
        self.store=SQLiteSubstitute(self.path) # new connection/client, physical persisted data
        self.assertTrue(self.api("/apply","POST",{"op":OP})[1]["duplicate"])
        self.assertEqual(self.api("/state")[1]["state"]["tokens"],2)
        self.assertEqual(self.api("/state",room="diagnostic-room-new")[1]["state"]["tokens"],0)
    def test_concurrent_distinct_and_cap(self):
        with concurrent.futures.ThreadPoolExecutor(max_workers=4) as ex:
            result=list(ex.map(lambda n:self.api("/apply","POST",{"op":f"diagnostic-op-{n:03}"}),range(64)))
        self.assertTrue(all(r[0]==200 for r in result))
        self.assertEqual(sorted(r[1]["receipt"] for r in result),list(range(1,65)))
        self.assertEqual(self.api("/state")[1]["state"]["tokens"],64)
        self.assertEqual(self.api("/apply","POST",{"op":"diagnostic-op-after-cap"})[0],409)
        self.assertEqual(self.api("/apply","POST",{"op":"diagnostic-op-000"})[1]["state"]["tokens"],64)
    def test_invalid_room(self):
        self.assertEqual(self.api("/state",room="short")[0],400)
        self.assertEqual(self.api("/apply","POST",{"op":"short"})[0],400)
    def test_storage_error(self):
        def fail(): raise RuntimeError("sensitive internal details")
        r=dispatch({"path":"/state","httpMethod":"GET","headers":{"Authorization":"Bearer "+KEY},"queryStringParameters":{"room":ROOM}},KEY,fail)
        self.assertEqual(r["statusCode"],503); self.assertNotIn("sensitive",r["body"])
if __name__=="__main__": unittest.main(verbosity=2)
