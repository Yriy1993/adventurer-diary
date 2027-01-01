"""Local only; temporary SQLite files and deterministic synthetic clock/faults."""
from __future__ import annotations
from dataclasses import replace
from pathlib import Path
from tempfile import TemporaryDirectory
import sqlite3
import threading
import multiprocessing
import os
import unittest
from unittest.mock import patch
from .contract import (Scope, Plan, Preflight, Observation, Resource, Blocked, PERMISSIONS, QUOTAS, TARGET,
                       RECOVERY, MAX_ATTEMPTS, manifest)
from .mock_provider import MockProvider
from .orchestrator import Orchestrator


def killed_worker(root,scope,plan_digest):
    root=Path(root)
    m=MockProvider(root/"provider.sqlite",scope)
    o=Orchestrator(root/"journal.sqlite",m,now=lambda:1000)
    orig=m.create
    def crash(intent):
        orig(intent)
        os._exit(17)  # genuine process loss; no cleanup/finally in worker
    with patch.object(m,"create",side_effect=crash):
        o.advance(plan_digest)


class ProvisioningTest(unittest.TestCase):
    def setUp(self):
        self.tmp=TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root=Path(self.tmp.name)
        self.scope=Scope("fx-account","fx-cloud","fx-folder")
        self.clock=1000
        self.mock=MockProvider(self.root/"provider.sqlite",self.scope)
        self.o=Orchestrator(self.root/"journal.sqlite",self.mock,now=lambda:self.clock)

    def plan(self,install="fx-install",run="fx-run"):
        return self.o.dry_run(self.scope,install,run,"a"*64,"b"*64)

    def approve(self,p=None,aid="fx-approval"):
        p=p or self.plan()
        self.o.approve(p,p.fingerprint,aid,confirmed=True)
        return p

    def restart(self):
        self.mock=MockProvider(self.root/"provider.sqlite",self.scope)
        self.o=Orchestrator(self.root/"journal.sqlite",self.mock,now=lambda:self.clock)

    def assert_block(self,f,reason):
        with self.assertRaises(Blocked) as cm:
            f()
        self.assertEqual(str(cm.exception),reason)

    def writes(self):
        return [c for c in self.mock.calls if c[0] in ("create","delete")]

    def rows(self,p):
        with sqlite3.connect(self.root/"journal.sqlite") as c:
            c.row_factory=sqlite3.Row
            return list(c.execute("SELECT * FROM steps WHERE plan=? ORDER BY position",(p.fingerprint,)))

    def test_manifest_bounded_dependency_order_and_disabled(self):
        p=self.plan()
        self.assertEqual(len(p.steps),10)
        seen=set()
        for s in p.steps:
            self.assertTrue(set(s.deps)<=seen)
            self.assertEqual(dict(s.labels)["installation"] if "installation" in dict(s.labels) else dict(s.labels)["install"],p.installation)
            seen.add(s.key)
        self.assertEqual(len(seen),10)
        self.assertIn('"production_enabled":false',p.steps[-3].config_json)
        self.assertIn('"closed":true',p.steps[-1].config_json)
        self.assertNotIn("wss",p.body)
        self.assertEqual(p.target,TARGET)
        self.assertEqual(p.recovery,RECOVERY)

    def test_dry_run_no_journal_or_mutation_and_roundtrip(self):
        p=self.plan()
        self.assertEqual(Plan.from_body(p.body),p)
        self.assertEqual(self.writes(),[])
        self.assertEqual(self.mock.resource_ids(),())
        with sqlite3.connect(self.root/"journal.sqlite") as c:
            self.assertEqual(c.execute("SELECT COUNT(*) FROM runs").fetchone()[0],0)

    def test_no_real_provider_or_scope(self):
        self.assert_block(lambda:Scope("actual","fx-cloud","fx-folder"),"scope_invalid")
        self.assert_block(lambda:Scope("fx-account","fx-cloud","fx-folder",provider="yandex"),"scope_invalid")
        self.assert_block(lambda:Scope("fx-account","fx-cloud","fx-folder",region="ru-central2"),"scope_invalid")
        self.assert_block(lambda:Orchestrator(self.root/"bad.sqlite",object()),"provider_mismatch")
        self.assert_block(lambda:self.o.dry_run(Scope("fx-other","fx-cloud","fx-folder"),"fx-install","fx-run","a"*64,"b"*64),"scope_mismatch")

    def test_manifest_disallows_arbitrary_input_and_secrets(self):
        self.assert_block(lambda:manifest(self.scope,"Bearer some-secret","fx-run","a"*64,"b"*64),"manifest_invalid")
        self.assert_block(lambda:manifest(self.scope,"fx-install","fx-run","literal-password","b"*64),"manifest_invalid")

    def test_approval_confirmation_exact_digest_and_no_mutation(self):
        p=self.plan()
        self.assert_block(lambda:self.o.approve(p,p.fingerprint,"fx-approval"),"approval_invalid")
        self.assert_block(lambda:self.o.approve(p,"0"*64,"fx-approval",confirmed=True),"approval_invalid")
        self.assert_block(lambda:self.o.approve(p,p.fingerprint,"not-a-fixture",confirmed=True),"approval_invalid")
        self.assertEqual(self.writes(),[])
        self.assertEqual(self.o.approve(p,p.fingerprint,"fx-approval",confirmed=True).status,"APPROVED")
        self.assertEqual(self.writes(),[])

    def test_changed_manifest_rejected_even_with_new_digest(self):
        p=self.plan()
        q=replace(p,steps=tuple(reversed(p.steps)))
        self.assert_block(lambda:self.o.approve(q,q.fingerprint,"fx-approval",confirmed=True),"plan_invalid")
        q=replace(p,production_enabled=True)
        self.assert_block(lambda:self.o.approve(q,q.fingerprint,"fx-approval",confirmed=True),"plan_invalid")

    def test_billing_unknown_false(self):
        for v in (None,False):
            self.mock.revise_preflight(billing_active=v)
            self.assert_block(self.plan,"billing_unavailable")
        self.assertEqual(self.writes(),[])

    def test_permission_missing_or_excess(self):
        for v in (PERMISSIONS[:-1], PERMISSIONS+("admin",)):
            self.mock.revise_preflight(permissions=v)
            self.assert_block(self.plan,"permission_missing")
        self.assertEqual(self.writes(),[])

    def test_quota_missing_or_unknown(self):
        for v in (tuple((k,0 if k=="gateway" else n) for k,n in QUOTAS),
                  tuple((k,None if k=="database" else n) for k,n in QUOTAS)):
            self.mock.revise_preflight(quotas=v)
            self.assert_block(self.plan,"quota_unavailable")
        self.assertEqual(self.writes(),[])

    def test_budget_unknown_and_not_zero(self):
        self.mock.revise_preflight(other_cost=None)
        self.assert_block(self.plan,"cost_unavailable")
        self.mock.revise_preflight(other_cost=0,projected_cost=0)
        self.assert_block(self.plan,"cost_unavailable")
        self.mock.revise_preflight(other_cost=20_000_000,projected_cost=30_000_000)
        self.assert_block(self.plan,"budget_exceeded")
        self.assertEqual(self.writes(),[])

    def test_budget_exact_boundary_includes_recovery(self):
        self.mock.revise_preflight(other_cost=19_000_000,projected_cost=30_000_000)
        self.assertEqual(self.plan().preflight.other_cost,19_000_000)
        self.mock.revise_preflight(other_cost=19_000_001)
        self.assert_block(self.plan,"budget_exceeded")

    def test_unavailable_preflight(self):
        self.mock.inject("preflight","unknown")
        self.assert_block(self.plan,"preflight_unavailable")

    def test_stale_plan_approval(self):
        p=self.plan()
        self.clock+=301
        self.assert_block(lambda:self.o.approve(p,p.fingerprint,"fx-approval",confirmed=True),"preflight_stale")
        self.assertEqual(self.writes(),[])

    def test_changed_preflight_between_plan_and_approval(self):
        p=self.plan()
        self.mock.revise_preflight(projected_cost=29_000_000)
        self.assert_block(lambda:self.o.approve(p,p.fingerprint,"fx-approval",confirmed=True),"plan_changed")

    def test_changed_preflight_after_approval(self):
        p=self.approve()
        self.mock.revise_preflight(other_cost=2_000_000)
        r=self.o.advance(p.fingerprint)
        self.assertEqual((r.status,r.reason),("BLOCKED","plan_changed"))
        self.assertEqual(self.writes(),[])

    def test_preflight_changes_between_last_check_and_create(self):
        p=self.approve()
        origin=self.mock.create
        def changed(i):
            self.mock.revise_preflight(projected_cost=29_000_000)
            origin(i)
        with patch.object(self.mock,"create",side_effect=changed):
            r=self.o.advance(p.fingerprint)
        self.assertEqual(r.reason,"plan_changed")
        self.assertEqual(self.mock.resource_ids(),())

    def test_expired_approval_no_write(self):
        p=self.approve()
        self.clock+=120
        r=self.o.advance(p.fingerprint)
        self.assertEqual((r.status,r.reason),("BLOCKED","approval_expired"))
        self.assertEqual(self.writes(),[])

    def test_backward_clock_blocks(self):
        p=self.approve()
        self.clock-=1
        self.assertEqual(self.o.advance(p.fingerprint).reason,"clock_skew")
        self.assertEqual(self.writes(),[])

    def test_duplicate_approval_and_full_execution(self):
        p=self.approve()
        self.assertEqual(self.o.approve(p,p.fingerprint,"fx-approval",confirmed=True).status,"APPROVED")
        self.assert_block(lambda:self.o.approve(p,p.fingerprint,"fx-other",confirmed=True),"approval_reused")
        r=self.o.advance(p.fingerprint)
        self.assertEqual((r.status,r.created,r.pending),("COMPLETED",10,0))
        self.assertEqual([x[1] for x in self.writes()], [s.key for s in p.steps])
        ids=self.mock.resource_ids()
        self.assertEqual(len(ids),10)
        self.restart()
        self.assertEqual(self.o.advance(p.fingerprint),r)
        self.assertEqual(self.writes(),[])
        self.assertEqual(self.mock.resource_ids(),ids)

    def test_same_installation_new_plan_or_approval_id_not_adopted(self):
        p=self.approve()
        q=self.plan(run="fx-second")
        self.assert_block(lambda:self.o.approve(q,q.fingerprint,"fx-other",confirmed=True),"approval_reused")
        q=self.plan(install="fx-second")
        self.assert_block(lambda:self.o.approve(q,q.fingerprint,"fx-approval",confirmed=True),"approval_reused")

    def test_restart_partial_plan(self):
        p=self.approve();self.assertEqual(self.o.advance(p.fingerprint,step_limit=3).created,3)
        prior=self.mock.resource_ids()
        self.restart()
        result=self.o.advance(p.fingerprint)
        self.assertEqual(result.status,"COMPLETED")
        self.assertEqual(len(self.writes()),7)
        self.assertTrue(set(prior)<=set(self.mock.resource_ids()))

    def test_durable_create_intent_before_dispatch(self):
        p=self.approve();orig=self.mock.create
        def confirm(i):
            row=self.rows(p)[0]
            self.assertEqual((row["state"],row["attempts"]),("creating",1))
            self.assertIsNotNone(row["intent"])
            orig(i)
        with patch.object(self.mock,"create",side_effect=confirm):
            self.o.advance(p.fingerprint,step_limit=1)

    def test_lost_after_commit_readback_no_retry(self):
        p=self.approve();self.mock.inject("create:runtime-sa","after")
        self.assertEqual(self.o.advance(p.fingerprint,step_limit=1).created,1)
        self.assertEqual(self.writes(),[("create","runtime-sa")])

    def test_lost_before_commit_exact_absence_then_retry(self):
        p=self.approve();self.mock.inject("create:runtime-sa","before")
        self.assertEqual(self.o.advance(p.fingerprint,step_limit=1).created,1)
        self.assertEqual(self.writes(),[("create","runtime-sa"),("create","runtime-sa")])
        self.assertEqual(self.rows(p)[0]["attempts"],2)
        self.assertIn(("observe","runtime-sa"), self.mock.calls)

    def test_bounded_retries_durable_across_restart(self):
        p=self.approve();self.mock.inject("create:runtime-sa",*("before",)*MAX_ATTEMPTS)
        r=self.o.advance(p.fingerprint)
        self.assertEqual(r.reason,"attempt_limit")
        self.assertEqual(len(self.writes()),MAX_ATTEMPTS)
        self.restart();self.assertEqual(self.o.advance(p.fingerprint).reason,"attempt_limit")
        self.assertEqual(self.writes(),[])

    def test_unknown_readback_blocks_then_restarts_receipt_first(self):
        p=self.approve();self.mock.inject("create:runtime-sa","after");self.mock.inject("observe:runtime-sa","unknown")
        self.assertEqual(self.o.advance(p.fingerprint).reason,"observation_unknown")
        self.assertEqual(len(self.mock.resource_ids()),1)
        self.restart();r=self.o.advance(p.fingerprint)
        self.assertEqual(r.status,"COMPLETED")
        self.assertNotIn(("create","runtime-sa"),self.writes())
        self.assertIn(("observe","runtime-sa"),self.mock.calls)

    def test_process_crash_after_commit_and_before_journal(self):
        p=self.approve();orig=self.mock.create
        def crash(i):
            orig(i)
            raise KeyboardInterrupt()
        with patch.object(self.mock,"create",side_effect=crash):
            with self.assertRaises(KeyboardInterrupt):
                self.o.advance(p.fingerprint)
        self.assertEqual(self.rows(p)[0]["state"],"creating")
        self.restart();self.assertEqual(self.o.advance(p.fingerprint).status,"COMPLETED")
        self.assertNotIn(("create","runtime-sa"),self.writes())

    def test_expiry_allows_readback_but_not_forward_work(self):
        p=self.approve();self.mock.inject("create:runtime-sa","after");self.mock.inject("observe:runtime-sa","unknown")
        self.assertEqual(self.o.advance(p.fingerprint).reason,"observation_unknown")
        self.clock+=121
        self.restart();r=self.o.advance(p.fingerprint)
        self.assertEqual((r.reason,r.created),("approval_expired",1))
        self.assertEqual(self.writes(),[])

    def test_deadline_before_next_operation(self):
        p=self.approve();orig=self.mock.create
        def slow(i):
            orig(i)
            self.clock+=60
        with patch.object(self.mock,"create",side_effect=slow):
            r=self.o.advance(p.fingerprint)
        self.assertEqual((r.reason,r.created),("deadline",1))
        self.assertEqual(self.writes(),[("create","runtime-sa")])

    def test_name_collision_dry_run_and_after_approval(self):
        p=self.plan();self.mock.add_foreign(p.steps[0].name)
        self.assert_block(self.plan,"ownership_conflict")
        self.assert_block(lambda:self.o.approve(p,p.fingerprint,"fx-approval",confirmed=True),"ownership_conflict")
        q=self.approve(self.plan(install="fx-other"),"fx-other-approval")
        self.mock.add_foreign(q.steps[0].name,rid="fx-foreign2")
        self.assertEqual(self.o.advance(q.fingerprint).reason,"ownership_conflict")
        self.assertIn("fx-foreign2",self.mock.resource_ids())
        self.assertEqual(self.o.rollback(q.fingerprint,q.fingerprint,"fx-rollback",confirmed=True).reason,"ownership_conflict")
        self.assertEqual([x for x in self.writes() if x[0]=="delete"],[])

    def test_dependency_ownership_drift_blocks_forward(self):
        p=self.approve();self.o.advance(p.fingerprint,step_limit=2)
        self.mock.alter_owned(self.rows(p)[0]["id"])
        self.assertEqual(self.o.advance(p.fingerprint).reason,"ownership_conflict")
        self.assertEqual(len(self.writes()),2)

    def test_cancel_before_work(self):
        p=self.approve()
        self.assertEqual(self.o.cancel(p.fingerprint,confirmed=True).status,"CANCELLED")
        self.assertEqual(self.o.advance(p.fingerprint).status,"CANCELLED")
        self.assertEqual(self.writes(),[])

    def test_cancel_during_create_resolves_receipt_no_later_dispatch(self):
        p=self.approve();orig=self.mock.create
        def cancel(i):
            orig(i)
            self.o.cancel(p.fingerprint,confirmed=True)
        with patch.object(self.mock,"create",side_effect=cancel):
            r=self.o.advance(p.fingerprint)
        self.assertEqual((r.status,r.created),("CANCELLED",1))
        self.assertEqual(self.writes(),[("create","runtime-sa")])

    def test_cancel_unknown_readback_preserves_pending(self):
        p=self.approve();self.mock.inject("create:runtime-sa","after");self.mock.inject("observe:runtime-sa","unknown")
        self.o.advance(p.fingerprint)
        self.assertEqual(self.o.cancel(p.fingerprint,confirmed=True).status,"BLOCKED")
        self.restart();r=self.o.advance(p.fingerprint)
        self.assertEqual((r.status,r.created),("CANCELLED",1))
        self.assertEqual(self.writes(),[])

    def test_rollback_reverse_exact_and_preserves_foreign(self):
        p=self.approve();self.o.advance(p.fingerprint,step_limit=8)
        self.mock.add_foreign("unrelated-existing")
        self.o.cancel(p.fingerprint,confirmed=True)
        self.assert_block(lambda:self.o.rollback(p.fingerprint,p.fingerprint,"fx-clean"),"rollback_confirmation")
        r=self.o.rollback(p.fingerprint,p.fingerprint,"fx-clean",confirmed=True)
        self.assertEqual((r.status,r.deleted),("ROLLED_BACK",8))
        self.assertEqual([x[1] for x in self.writes() if x[0]=="delete"],[s.key for s in reversed(p.steps[:8])])
        self.assertEqual(self.mock.resource_ids(),("fx-foreign",))

    def test_rollback_unknown_create_resolves_own_not_reissues(self):
        p=self.approve();self.mock.inject("create:runtime-sa","after");self.mock.inject("observe:runtime-sa","unknown","unknown")
        self.o.advance(p.fingerprint)
        r=self.o.rollback(p.fingerprint,p.fingerprint,"fx-clean",confirmed=True)
        self.assertEqual(r.reason,"observation_unknown")
        self.assertEqual(len(self.mock.resource_ids()),1)
        self.restart()
        r=self.o.rollback(p.fingerprint,p.fingerprint,"fx-clean",confirmed=True)
        self.assertEqual((r.status,r.deleted),("ROLLED_BACK",1))
        self.assertEqual(self.writes(),[("delete","runtime-sa")])

    def test_rollback_delete_lost_response_restart_no_duplicate(self):
        p=self.approve();self.o.advance(p.fingerprint,step_limit=2);self.o.cancel(p.fingerprint,confirmed=True)
        self.mock.inject("delete:gateway-sa","after")
        self.mock.inject("delete-observe:gateway-sa","unknown")
        self.assertEqual(self.o.rollback(p.fingerprint,p.fingerprint,"fx-clean",confirmed=True).reason,"observation_unknown")
        self.restart();r=self.o.rollback(p.fingerprint,p.fingerprint,"fx-clean",confirmed=True)
        self.assertEqual((r.status,r.deleted),("ROLLED_BACK",2))
        self.assertEqual(self.writes(),[("delete","runtime-sa")])

    def test_rollback_foreign_dependency_stops(self):
        p=self.approve();self.o.advance(p.fingerprint,step_limit=1);self.o.cancel(p.fingerprint,confirmed=True)
        rid=self.rows(p)[0]["id"]
        self.mock.add_foreign("existing-dependency",dependency=rid)
        r=self.o.rollback(p.fingerprint,p.fingerprint,"fx-clean",confirmed=True)
        self.assertEqual(r.reason,"dependency_in_use")
        self.assertIn(rid,self.mock.resource_ids())
        self.assertIn("fx-foreign",self.mock.resource_ids())

    def test_rollback_drift_blocks_before_deleting_anything(self):
        p=self.approve();self.o.advance(p.fingerprint,step_limit=3);self.o.cancel(p.fingerprint,confirmed=True)
        self.mock.alter_owned(self.rows(p)[0]["id"])
        self.assertEqual(self.o.rollback(p.fingerprint,p.fingerprint,"fx-clean",confirmed=True).reason,"ownership_conflict")
        self.assertEqual([x for x in self.writes() if x[0]=="delete"],[])

    def test_rollback_of_completed_is_not_allowed(self):
        p=self.approve();self.o.advance(p.fingerprint)
        self.assert_block(lambda:self.o.rollback(p.fingerprint,p.fingerprint,"fx-clean",confirmed=True),"rollback_invalid")
        self.assertEqual(len(self.mock.resource_ids()),10)

    def test_rollback_confirmation_expiry_no_new_delete(self):
        p=self.approve();self.o.advance(p.fingerprint,step_limit=2);self.o.cancel(p.fingerprint,confirmed=True)
        self.mock.inject("delete:gateway-sa","after");self.mock.inject("delete-observe:gateway-sa","unknown")
        self.o.rollback(p.fingerprint,p.fingerprint,"fx-clean",confirmed=True)
        self.clock+=121;self.restart()
        r=self.o.rollback(p.fingerprint,p.fingerprint,"fx-clean",confirmed=True)
        self.assertEqual((r.reason,r.deleted),("approval_expired",1))
        self.assertEqual(self.writes(),[])
        self.assertEqual(self.o.rollback(p.fingerprint,p.fingerprint,"fx-clean2",confirmed=True).status,"ROLLED_BACK")

    def test_provider_identity_mismatch(self):
        p=self.approve();m=MockProvider(self.root/"other.sqlite",self.scope)
        o=Orchestrator(self.root/"journal.sqlite",m,now=lambda:self.clock)
        self.assert_block(lambda:o.advance(p.fingerprint),"provider_mismatch")
        self.assertEqual(m.resource_ids(),())

    def test_two_instances_concurrent_one_writer(self):
        p=self.approve();other=Orchestrator(self.root/"journal.sqlite",MockProvider(self.root/"provider.sqlite",self.scope),now=lambda:self.clock)
        arrived=threading.Event();release=threading.Event();out=[]
        origin=self.mock.create
        def wait(i):
            arrived.set()
            if not release.wait(3):
                raise RuntimeError("wait timeout")
            origin(i)
        def run():
            out.append(self.o.advance(p.fingerprint))
        with patch.object(self.mock,"create",side_effect=wait):
            thread=threading.Thread(target=run);thread.start()
            try:
                self.assertTrue(arrived.wait(3))
                self.assert_block(lambda:other.advance(p.fingerprint),"busy")
            finally:
                release.set();thread.join(5)
        self.assertEqual(out[0].status,"COMPLETED")
        self.assertEqual(len(self.mock.resource_ids()),10)
        self.assertEqual(other.advance(p.fingerprint).status,"COMPLETED")

    def test_secrets_redaction_no_exception_text_in_journal(self):
        p=self.approve()
        with patch.object(self.mock,"create",side_effect=RuntimeError("SENSITIVE-DO-NOT-STORE")):
            r=self.o.advance(p.fingerprint)
        self.assertEqual(r.reason,"attempt_limit")
        with sqlite3.connect(self.root/"journal.sqlite") as c:
            raw="\n".join(c.iterdump())
        self.assertNotIn("SENSITIVE-DO-NOT-STORE",raw)
        self.assertNotIn("SENSITIVE",repr(r))

    def test_corrupt_plan_fails_closed(self):
        p=self.approve()
        with sqlite3.connect(self.root/"journal.sqlite") as c:
            c.execute("UPDATE runs SET body='{}'")
        self.assert_block(lambda:self.o.advance(p.fingerprint),"journal_invalid")
        self.assertEqual(self.writes(),[])

    def test_independent_journals_cannot_claim_same_installation(self):
        p=self.approve()
        other=Orchestrator(self.root/"another-journal.sqlite",MockProvider(self.root/"provider.sqlite",self.scope),now=lambda:self.clock)
        other.approve(p,p.fingerprint,"fx-other-approval",confirmed=True)
        self.o.advance(p.fingerprint,step_limit=1)
        result=other.advance(p.fingerprint)
        self.assertEqual(result.reason,"ownership_conflict")
        ids=self.mock.resource_ids()
        self.assertEqual(len(ids),1)
        self.assertEqual(other.rollback(p.fingerprint,p.fingerprint,"fx-other-clean",confirmed=True).reason,"ownership_conflict")
        self.assertEqual(self.mock.resource_ids(),ids)
        self.assertEqual(self.o.advance(p.fingerprint).status,"COMPLETED")

    def test_independent_journal_different_run_cannot_adopt_install(self):
        p=self.approve()
        self.o.advance(p.fingerprint,step_limit=1)
        other=Orchestrator(self.root/"another-journal.sqlite",MockProvider(self.root/"provider.sqlite",self.scope),now=lambda:self.clock)
        self.assert_block(lambda:other.dry_run(self.scope,"fx-install","fx-new-run","a"*64,"b"*64),"ownership_conflict")

    def test_definitive_rejection_partial_then_rollback(self):
        p=self.approve()
        self.mock.inject("create:database","reject")
        result=self.o.advance(p.fingerprint)
        self.assertEqual((result.reason,result.created),("provider_rejected",2))
        self.assertEqual(self.rows(p)[2]["attempts"],1)
        self.assertEqual(self.o.rollback(p.fingerprint,p.fingerprint,"fx-clean",confirmed=True).status,"ROLLED_BACK")
        self.assertEqual(self.mock.resource_ids(),())

    def test_rollback_permission_revoked_no_delete(self):
        p=self.approve();self.o.advance(p.fingerprint,step_limit=1);self.o.cancel(p.fingerprint,confirmed=True)
        self.mock.revise_preflight(permissions=tuple(x for x in PERMISSIONS if x!="owned.rollback"))
        self.assertEqual(self.o.rollback(p.fingerprint,p.fingerprint,"fx-clean",confirmed=True).reason,"permission_missing")
        self.assertEqual(len(self.mock.resource_ids()),1)

    def test_malformed_absence_no_retry(self):
        p=self.approve();origin=self.mock.observe_create
        self.mock.inject("create:runtime-sa","after")
        def bad(i):
            found=origin(i)
            return Observation("absent",found.resource)
        with patch.object(self.mock,"observe_create",side_effect=bad):
            r=self.o.advance(p.fingerprint)
        self.assertEqual(r.reason,"observation_unknown")
        self.assertEqual(self.writes(),[("create","runtime-sa")])
        self.assertEqual(len(self.mock.resource_ids()),1)

    def test_progress_safe_and_stable_across_restart(self):
        p=self.approve();self.o.advance(p.fingerprint,step_limit=1)
        a=self.o.progress(p.fingerprint)
        self.assertEqual(a.steps[0].state,"created")
        self.assertEqual(a.steps[0].attempts,1)
        self.assertEqual(a.steps[1].state,"pending")
        self.restart()
        self.assertEqual(self.o.progress(p.fingerprint),a)

    def test_corrupt_expiry_cannot_extend_consent(self):
        p=self.approve()
        with sqlite3.connect(self.root/"journal.sqlite") as c:
            c.execute("UPDATE runs SET expires=999999999")
        self.assert_block(lambda:self.o.advance(p.fingerprint),"journal_invalid")
        self.assertEqual(self.writes(),[])

    def test_delete_approval_id_not_reused_for_forward(self):
        p=self.approve();self.o.advance(p.fingerprint,step_limit=1);self.o.cancel(p.fingerprint,confirmed=True)
        self.o.rollback(p.fingerprint,p.fingerprint,"fx-clean",confirmed=True)
        q=self.plan(install="fx-second")
        self.assert_block(lambda:self.o.approve(q,q.fingerprint,"fx-clean",confirmed=True),"approval_reused")

    def test_actual_process_loss_releases_execution_lock_and_reconciles(self):
        p=self.approve()
        ctx=multiprocessing.get_context("spawn")
        process=ctx.Process(target=killed_worker,args=(str(self.root),self.scope,p.fingerprint))
        process.start();process.join(5)
        if process.is_alive():
            process.terminate();process.join(5);self.fail("child did not exit")
        self.assertEqual(process.exitcode,17)
        self.assertEqual(self.rows(p)[0]["state"],"creating")
        self.assertEqual(len(self.mock.resource_ids()),1)
        self.restart()
        self.assertEqual(self.o.advance(p.fingerprint).status,"COMPLETED")
        self.assertNotIn(("create","runtime-sa"),self.writes())


if __name__=="__main__":
    unittest.main()
