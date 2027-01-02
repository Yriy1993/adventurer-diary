import os
import multiprocessing
import sqlite3
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from dataclasses import replace
from unittest.mock import patch
from .contract import Scope, Blocked, PERMISSIONS
from .mock_provider import MockProvider
from .orchestrator import Orchestrator
from .lifecycle import Lifecycle

def crash_cleanup(root,scope,plan):
    root=Path(root)
    m=MockProvider(root/"mock",scope);o=Orchestrator(root/"journal",m,now=lambda:1000);l=Lifecycle(o)
    orig=m.delete
    def kill(*args):
        orig(*args);os._exit(19)
    with patch.object(m,"delete",side_effect=kill):
        l.execute_cleanup(plan,plan.fingerprint)

class LifecycleTests(unittest.TestCase):
    def setUp(self):
        d=TemporaryDirectory();self.addCleanup(d.cleanup);self.root=Path(d.name)
        self.scope=Scope("fx-account","fx-cloud","fx-folder");self.now=1000
        self.restart()
        self.plan=self.o.dry_run(self.scope,"fx-install","fx-run","a"*64,"b"*64);self.k=self.plan.fingerprint
        self.o.approve(self.plan,self.k,"fx-approval",confirmed=True)
    def restart(self):
        self.m=MockProvider(self.root/"mock",self.scope);self.o=Orchestrator(self.root/"journal",self.m,now=lambda:self.now);self.l=Lifecycle(self.o)
    def ready(self):
        self.assertEqual(self.o.advance(self.k).status,"COMPLETED")
    def cleanplan(self,aid="fx-clean"):
        p=self.l.prepare_cleanup(self.k);self.l.approve_cleanup(p,p.fingerprint,aid,confirmed=True);return p
    def clean(self,p):return self.l.execute_cleanup(p,p.fingerprint)
    def writes(self):return [x for x in self.m.calls if x[0] in ("create","delete","ingress-ready-demo","ingress-closed")]
    def blocked(self,fn,reason):
        with self.assertRaises(Blocked) as cm:fn()
        self.assertEqual(str(cm.exception),reason)
    def test_readback_only_unknown_after(self):
        self.m.inject("create:runtime-sa","after");self.m.inject("observe:runtime-sa","unknown")
        self.assertEqual(self.o.advance(self.k).reason,"observation_unknown")
        self.restart();d=self.l.recover(self.k)
        self.assertEqual(d.resources[0].observation,"owned");self.assertEqual(d.resources[0].state,"created")
        self.assertFalse(self.writes());self.assertEqual(self.o.advance(self.k).status,"COMPLETED")
        self.assertNotIn(("create","runtime-sa"),self.writes())
    def test_readback_unknown_before_no_retry(self):
        self.m.inject("create:runtime-sa","before");self.m.inject("observe:runtime-sa","unknown")
        self.o.advance(self.k);self.restart();d=self.l.recover(self.k)
        self.assertEqual(d.resources[0].observation,"absent");self.assertFalse(self.writes())
    def test_unknown_stays_unknown(self):
        self.m.inject("create:runtime-sa","after");self.m.inject("observe:runtime-sa","unknown","unknown","unknown")
        self.o.advance(self.k);d=self.l.recover(self.k)
        self.assertEqual(d.next_action,"readback_only");self.assertEqual(d.resources[0].observation,"unknown")
    def test_pause_no_forward_and_resume_explicit(self):
        self.o.advance(self.k,step_limit=2)
        d=self.l.pause(self.k,0,confirmed=True);self.assertTrue(d.paused)
        self.restart();self.assertEqual(self.o.advance(self.k).created,2);self.assertFalse(self.writes())
        self.blocked(lambda:self.l.resume(self.k,0,confirmed=True),"plan_changed")
        self.blocked(lambda:self.l.resume(self.k,1),"approval_invalid")
        self.assertFalse(self.l.resume(self.k,1,confirmed=True).paused)
        self.ready()
    def test_expired_forward_resume_blocked(self):
        self.o.advance(self.k,step_limit=2);self.l.pause(self.k,0,confirmed=True)
        self.now+=121
        self.blocked(lambda:self.l.resume(self.k,1,confirmed=True),"approval_expired")
    def test_ready_stop_resume_closed_only_fixture(self):
        self.ready();d=self.l.stop(self.k,0,confirmed=True);self.assertEqual(d.ingress,"closed")
        self.assertFalse(d.production_enabled);self.restart()
        self.assertEqual(self.l.diagnose(self.k).ingress,"closed")
        self.assertEqual(self.l.resume(self.k,1,confirmed=True).ingress,"ready-demo")
    def test_resume_budget_drift_blocks(self):
        self.ready();self.l.stop(self.k,0,confirmed=True)
        self.m.revise_preflight(other_cost=30_000_000)
        self.blocked(lambda:self.l.resume(self.k,1,confirmed=True),"budget_exceeded")
        self.assertEqual(self.l.diagnose(self.k).ingress,"closed")
    def test_cleanup_only_completed_and_confirmation_digest(self):
        self.blocked(lambda:self.l.prepare_cleanup(self.k),"cleanup_required")
        self.ready();p=self.l.prepare_cleanup(self.k)
        self.blocked(lambda:self.l.approve_cleanup(p,p.fingerprint,"fx-clean"),"cleanup_confirmation")
        self.blocked(lambda:self.l.approve_cleanup(p,"a"*64,"fx-clean",confirmed=True),"cleanup_confirmation")
        tampered=replace(p,remaining=tuple(reversed(p.remaining)))
        self.blocked(lambda:self.l.approve_cleanup(tampered,tampered.fingerprint,"fx-clean",confirmed=True),"cleanup_changed")
    def test_full_reverse_close_receipt_foreign_preserved(self):
        self.ready();self.m.add_foreign("other")
        p=self.cleanplan();r=self.clean(p)
        self.assertEqual((r.status,r.deleted),("ROLLED_BACK",10))
        self.assertEqual([x[1] for x in self.writes() if x[0]=="delete"],[x.key for x in p.remaining])
        self.assertLess(self.writes().index(("ingress-closed","gateway")),self.writes().index(("delete","gateway")))
        self.assertEqual(self.m.resource_ids(),("fx-foreign",))
        self.restart();self.assertEqual(self.l.diagnose(self.k).next_action,"done")
        self.assertEqual(self.clean(p).deleted,10);self.assertFalse(self.writes())
    def test_cleanup_expired_new_approval_only(self):
        self.ready();p=self.cleanplan();self.now+=120
        self.assertEqual(self.clean(p).reason,"approval_expired");self.assertEqual(len(self.m.resource_ids()),10)
        self.blocked(lambda:self.clean(p),"cleanup_reapproval")
        q=self.cleanplan("fx-clean2");self.assertEqual(self.clean(q).deleted,10)
    def test_cleanup_before_unknown_reapproval_no_retry(self):
        self.ready();p=self.cleanplan();self.m.inject("delete:gateway","before")
        self.assertEqual(self.clean(p).reason,"response_unknown");self.assertEqual(len(self.m.resource_ids()),10)
        self.assertEqual([x for x in self.writes() if x[0]=="delete"],[("delete","gateway")])
        self.blocked(lambda:self.clean(p),"cleanup_reapproval");self.l.recover(self.k)
        q=self.cleanplan("fx-clean2");self.assertNotEqual(p.fingerprint,q.fingerprint);self.assertEqual(self.clean(q).deleted,10)
    def test_cleanup_after_unknown_exact_receipt_reapproval(self):
        self.ready();p=self.cleanplan();self.m.inject("delete:gateway","after")
        self.assertEqual(self.clean(p).reason,"cleanup_reapproval");self.assertEqual(len(self.m.resource_ids()),9)
        self.restart();d=self.l.recover(self.k);self.assertEqual(d.resources[-1].observation,"deleted")
        q=self.cleanplan("fx-clean2");self.assertEqual(self.clean(q).deleted,10)
        self.assertNotIn(("delete","gateway"),self.writes())
    def test_cleanup_lost_delete_receipt_process_restart(self):
        self.ready();p=self.cleanplan();self.m.inject("delete-observe:gateway","ok","unknown")
        self.assertEqual(self.clean(p).reason,"observation_unknown")
        self.restart();d=self.l.recover(self.k);self.assertEqual(d.resources[-1].state,"deleted")
        self.assertFalse(self.writes());q=self.cleanplan("fx-clean2");self.assertEqual(self.clean(q).deleted,10)
    def test_real_process_lost_after_delete_requires_fresh_plan(self):
        self.ready();p=self.cleanplan();ctx=multiprocessing.get_context("spawn")
        pr=ctx.Process(target=crash_cleanup,args=(str(self.root),self.scope,p));pr.start();pr.join(5)
        if pr.is_alive():pr.terminate();pr.join();self.fail("child timeout")
        self.assertEqual(pr.exitcode,19)
        self.restart();self.blocked(lambda:self.clean(p),"cleanup_reapproval")
        self.l.recover(self.k);q=self.cleanplan("fx-clean2");self.assertEqual(self.clean(q).deleted,10)
        self.assertNotIn(("delete","gateway"),self.writes())
    def test_cleanup_ownership_drift_before_delete_no_mutation(self):
        self.ready();p=self.cleanplan();self.m.alter_owned(p.remaining[-1].resource_id)
        self.assertEqual(self.clean(p).reason,"observation_unknown")
        self.assertFalse([x for x in self.writes() if x[0]=="delete"])
    def test_foreign_dependency_blocks_plan(self):
        self.ready();p=self.l.prepare_cleanup(self.k)
        self.m.add_foreign("external",dependency=p.remaining[-1].resource_id)
        self.blocked(lambda:self.l.prepare_cleanup(self.k),"dependency_in_use")
        self.blocked(lambda:self.l.approve_cleanup(p,p.fingerprint,"fx-clean",confirmed=True),"dependency_in_use")
    def test_cleanup_permission_and_revision_changed(self):
        self.ready();p=self.cleanplan();self.m.revise_preflight(permissions=PERMISSIONS[:-2])
        self.assertEqual(self.clean(p).reason,"permission_missing")
        self.assertEqual(len(self.m.resource_ids()),10)
    def test_cleanup_cost_drift_requires_reapproval_cost_not_barrier_to_cleanup(self):
        self.ready();p=self.cleanplan();self.m.revise_preflight(other_cost=50_000_000)
        self.assertEqual(self.clean(p).reason,"cleanup_changed")
        q=self.cleanplan("fx-clean2");self.assertEqual(self.clean(q).deleted,10)
    def test_cleanup_clock_backwards(self):
        self.ready();p=self.cleanplan();self.now-=1
        self.assertEqual(self.clean(p).reason,"clock_skew");self.assertEqual(len(self.m.resource_ids()),10)
    def test_cleanup_no_partial_rollback_bypass_or_resume(self):
        self.ready();p=self.cleanplan()
        self.blocked(lambda:self.o.rollback(self.k,self.k,"fx-other",confirmed=True),"cleanup_required")
        self.blocked(lambda:self.l.resume(self.k,0,confirmed=True),"plan_changed")
    def test_cleanup_missing_without_receipt_is_not_deleted(self):
        self.ready();p=self.l.prepare_cleanup(self.k)
        with self.m.tx() as c:c.execute("DELETE FROM resources WHERE id=?",(p.remaining[0].resource_id,))
        self.blocked(lambda:self.l.prepare_cleanup(self.k),"observation_unknown")
    def test_cleanup_runner_lock_blocks_second_instance(self):
        self.ready();p=self.cleanplan();other=Lifecycle(Orchestrator(self.root/"journal",MockProvider(self.root/"mock",self.scope),now=lambda:self.now))
        with self.o.runner():
            self.blocked(lambda:other.execute_cleanup(p,p.fingerprint),"busy")
        self.assertEqual(self.clean(p).deleted,10)

    def test_exact_sanitized_ui_fixtures(self):
        from .generate_lifecycle_fixtures import render
        raw=Path(__file__).with_name("lifecycle_ui_fixtures.json").read_text()
        self.assertEqual(raw,render())
        for forbidden in ("fx-res-","fx-account","fx-journal-","proof","approval_id"):
            self.assertNotIn(forbidden,raw)

if __name__=="__main__":unittest.main()
