"""Checks actual installed SDK call signatures + fake session transaction sequence.
No YDB endpoint, no credentials, no query execution against YDB."""
import inspect
import json
import unittest
from types import SimpleNamespace
import ydb
import ydb.table
import ydb.iam
from server import YDBStore, Fault, seed, encode, key

class FakeTx:
    def __init__(self,row):self.row=row;self.calls=[];self.committed=False
    def execute(self,query,parameters=None,commit_tx=False,settings=None):
        self.calls.append((query,parameters,commit_tx,settings))
        if query.startswith("DECLARE $k AS Utf8; SELECT"):
            return [SimpleNamespace(rows=[SimpleNamespace(document=encode(self.row))])]
        self.committed=commit_tx;return []
    def rollback(self,settings=None):self.calls.append(("rollback",None,False,settings))
    def commit(self,settings=None):self.committed=True
class FakeSession:
    def __init__(self,row):self.tx=FakeTx(row)
    def prepare(self,q):return q
    def transaction(self,mode):
        assert isinstance(mode,ydb.SerializableReadWrite)
        return self.tx
class FakePool:
    def __init__(self,session):self.session=session
    def retry_operation_sync(self,work,retry_settings=None):
        assert isinstance(retry_settings,ydb.RetrySettings)
        assert retry_settings.max_retries<=2
        return work(self.session)
class Tests(unittest.TestCase):
    def setup_store(self):
        row,_=seed("dummy","test",1000)
        session=FakeSession(row);store=YDBStore.__new__(YDBStore)
        store.ydb=ydb;store.pool=FakePool(session)
        return store,session
    def test_sdk_signatures(self):
        for f,argument in [(ydb.SessionPool,"size"),(ydb.RetrySettings,"max_retries"),(ydb.SessionPool.retry_operation_sync,"retry_settings"),
            (ydb.table.TxContext.execute,"commit_tx"),(ydb.table.TxContext.rollback,"settings"),(ydb.table.TxContext.commit,"settings"),
            (ydb.Driver.wait,"fail_fast")]:
            self.assertIn(argument,inspect.signature(f).parameters)
        self.assertTrue(callable(ydb.iam.MetadataUrlCredentials))
    def test_serializable_sequence(self):
        store,session=self.setup_store()
        def work(d):d["counter"]=1;return {"ok":True}
        self.assertEqual(store.transact("key",work),{"ok":True})
        sel,put=session.tx.calls
        self.assertFalse(sel[2]);self.assertTrue(put[2]);self.assertEqual(json.loads(put[1]["$d"])["counter"],1)
        self.assertTrue(session.tx.committed)
    def test_rollback_on_failure(self):
        store,session=self.setup_store()
        def work(d):d["counter"]=1;raise Fault(401,"unauthorized")
        with self.assertRaises(Fault):store.transact("key",work)
        self.assertEqual(session.tx.calls[-1][0],"rollback")
        self.assertFalse(session.tx.committed)
if __name__=="__main__":unittest.main(verbosity=2)
