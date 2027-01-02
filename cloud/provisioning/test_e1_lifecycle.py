"""E-1: bounded synthetic full-lifecycle acceptance; no actual provider."""
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from .contract import Scope
from .mock_provider import MockProvider
from .orchestrator import Orchestrator
from .lifecycle import Lifecycle
from .generate_lifecycle_fixtures import projection

FIX=json.loads(Path(__file__).with_name("lifecycle_ui_fixtures.json").read_text())["cases"]

class EndToEnd(unittest.TestCase):
    def setUp(self):
        tmp=TemporaryDirectory();self.addCleanup(tmp.cleanup);self.root=Path(tmp.name)
        self.scope=Scope("fx-account","fx-cloud","fx-folder");self.open()
        self.plan=self.o.dry_run(self.scope,"fx-install","fx-run","a"*64,"b"*64);self.k=self.plan.fingerprint
        self.o.approve(self.plan,self.k,"fx-auth",confirmed=True)
    def open(self):
        self.m=MockProvider(self.root/"provider",self.scope)
        self.o=Orchestrator(self.root/"journal",self.m,now=lambda:1000)
        self.l=Lifecycle(self.o)
    def same(self,label):
        self.assertEqual(projection(self.l.diagnose(self.k)),FIX[label])
    def test_complete_plan_pause_resume_full_cleanup_independent_readback(self):
        self.same("approved");self.o.advance(self.k,step_limit=3);self.same("partial")
        self.open();self.o.advance(self.k);self.same("ready")
        self.l.stop(self.k,0,confirmed=True);self.same("stopped")
        self.open();self.same("stopped");self.l.resume(self.k,1,confirmed=True);self.same("resumed")
        self.m.add_foreign("untouched")
        q=self.l.prepare_cleanup(self.k);self.l.approve_cleanup(q,q.fingerprint,"fx-clean",confirmed=True)
        self.assertEqual(self.l.execute_cleanup(q,q.fingerprint).deleted,10)
        self.open();self.same("cleaned");self.assertEqual(self.m.resource_ids(),("fx-foreign",))
        self.assertFalse(any(c[0] in ("create","delete") for c in self.m.calls))
    def test_unknown_create_and_delete_require_recovery_before_continuation(self):
        self.m.inject("create:runtime-sa","after");self.m.inject("observe:runtime-sa","unknown","unknown")
        self.o.advance(self.k);self.same("unknown");self.open();self.l.recover(self.k);self.same("recovered")
        self.o.advance(self.k);self.same("ready")
        q=self.l.prepare_cleanup(self.k);self.l.approve_cleanup(q,q.fingerprint,"fx-clean",confirmed=True)
        self.m.inject("delete:gateway","after");self.m.inject("delete-observe:gateway","ok","unknown","unknown")
        self.l.execute_cleanup(q,q.fingerprint);self.same("cleanupUnknown")
        self.open();self.l.recover(self.k);self.same("cleanupRecovered")
        self.assertFalse(any(c[0] in ("create","delete") for c in self.m.calls))
        q=self.l.prepare_cleanup(self.k);self.l.approve_cleanup(q,q.fingerprint,"fx-clean2",confirmed=True)
        self.assertEqual(self.l.execute_cleanup(q,q.fingerprint).deleted,10);self.same("cleaned")
        self.assertNotIn(("delete","gateway"),self.m.calls)

if __name__=="__main__":unittest.main()
