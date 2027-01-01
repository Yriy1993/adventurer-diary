"""Private proof only. No Cloud API, credentials, or live YDB."""
import tempfile
import time
import unittest
from pathlib import Path
from unittest.mock import patch

from test_compact import Recorder
from compact_store import NativeCompactStore
from isolated_benchmark import (PrivateFixture, Trace, TracePool, StepFailure, block,
                                readback, valid_event, handler, rehearsal, expected)
from benchmark_summary import summarize


class BenchmarkTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.rec=Recorder(str(Path(self.tmp.name)/"db.sqlite"))
        self.trace=Trace(time.time()+60)
        self.store=NativeCompactStore(TracePool(self.rec,self.trace),batch=True)
        self.secret=bytes(range(32))
        self.fixture=PrivateFixture("batch",self.secret,self.store)
        self.fixture.seed_compact()

    def test_strict_actions(self):
        self.assertTrue(valid_event({"action":"run","mode":"batch","block":0}))
        for invalid in ({"action":"run","mode":"batch","block":True},{"action":"run","mode":"batch","block":2},
                        {"action":"run","mode":"x","block":0},{"action":"readback","account":"other"},
                        {"action":"prepare","sql":"DROP TABLE thing"},{}):
            self.assertFalse(valid_event(invalid))
        with patch.dict("os.environ",{},clear=True):self.assertFalse(handler({"action":"prepare"},None)["ok"])

    def test_out_of_order_block_refuses_without_write(self):
        prior=readback(self.fixture,None,self.store)
        with self.assertRaises(StepFailure):block("batch",1,self.secret,None,self.store,self.trace)
        self.assertEqual(readback(self.fixture,None,self.store),prior)
        self.assertEqual(prior,expected(0))

    def test_unknown_commit_preserved_no_replay(self):
        # precondition txn #1, admission #2, first submit business #3.
        self.rec.fail_commit_at=self.rec.commits+3
        r=block("batch",0,self.secret,None,self.store,self.trace)
        self.assertFalse(r["ok"])
        self.assertEqual(r["completed"],0)
        self.assertIn("commit",[x["stage"] for x in self.trace.errors])
        v=readback(self.fixture,None,self.store,full=True)
        self.assertEqual(v["counter"],1)
        self.assertEqual(v["receipts"],1)
        self.assertTrue(v["receipt_rows"]["operation-0"]["same_digest"])
        with self.assertRaises(StepFailure):block("batch",0,self.secret,None,self.store,self.trace)
        self.assertEqual(readback(self.fixture,None,self.store,full=True),v)

    def test_partial_summary_never_pass(self):
        v=block("batch",0,self.secret,None,self.store,self.trace)
        self.assertTrue(v["ok"])
        summary=summarize([v],None)
        self.assertFalse(summary["equivalent"])
        self.assertFalse(summary["fresh_readback"])
        self.assertEqual(summary["models"]["batch"]["count"],30)
        self.assertIsNone(summary["models"]["json"]["metrics"])

    def test_rehearsal_full_and_repeated_block_rejected(self):
        r=rehearsal()
        self.assertTrue(r["equivalent"])
        self.assertTrue(r["fresh_readback"])
        self.assertEqual(r["matched_responses"],{"sequential":60,"batch":60})
        self.assertEqual(r["models"]["sequential"]["metrics"]["sdk_executes"],500)
        self.assertEqual(r["models"]["batch"]["metrics"]["sdk_executes"],340)


if __name__=="__main__":unittest.main(verbosity=2)
