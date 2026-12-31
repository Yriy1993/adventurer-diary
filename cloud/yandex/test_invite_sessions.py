"""Local SQLite transaction/contract tests; no HTTP, YDB or external service."""
import concurrent.futures
import multiprocessing
import secrets
import sqlite3
import tempfile
import threading
import unittest
from pathlib import Path

from invite_sessions import InviteService, PREFIX, INVITE_TTL, MAX_INVITES, RATE_LIMIT, RATE_WINDOW
from server import digest, encode, MAX_REQUESTS, MAX_SESSIONS, authenticated, seed, Fault

UNAUTH = (401, {"error": "unauthorized"})


class Client:
    def __init__(self, service, credential=None):
        self.service = service
        self.credential = credential
        self.proof = secrets.token_urlsafe(32)

    def call(self, action, body, bearer=None):
        return self.service.invoke(action, encode(body), bearer)

    def master(self, action, **extra):
        c = self.credential
        return self.call(action, {"scope": c["scope"], "epoch": c["epoch"], **extra}, c["token"])

    def preview(self, code):
        return self.call("preview", {"code": code, "proof": self.proof})

    def join_body(self, code):
        status, preview = self.preview(code)
        if status != 200:
            raise AssertionError("preview failed")
        return {"code": code, "proof": self.proof, "ticket": preview["ticket"], "confirm": True}

def process_retry(pipe, path, key, deadline, now):
    # Fresh process, not just another client object; key/input synthetic.
    try:
        body = pipe.recv()
        service = InviteService(path, key, deadline, lambda: now)
        pipe.send(service.invoke("join", encode(body)))
    finally:
        pipe.close()


class TestInvite(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.path = str(Path(self.tmp.name)/"local.sqlite")
        self.key = secrets.token_bytes(32)
        self.now = 10000
        self.end = self.now+600
        self.service = self.open()
        self.master = Client(self.service, self.service.provision_fixture("a", "c", "Учебная кампания"))
        self.other = Client(self.open(), self.service.provision_fixture("b", "c", "Другая кампания"))
        self.player = Client(self.open())
        self.rival = Client(self.open())

    def open(self):
        return InviteService(self.path, self.key, self.end, lambda: self.now)

    def issue(self, master=None):
        status, result = (master or self.master).master("issue")
        self.assertEqual(status, 200)
        return result

    def join(self, player=None, inv=None):
        p = player or self.player
        i = inv or self.issue()
        body = p.join_body(i["code"])
        status, result = p.call("join", body)
        self.assertEqual(status, 200)
        return i, body, result

    def verify(self, cred, scope=None):
        return self.player.call("verify", {"scope": scope or cred["scope"]}, cred["token"])

    def sql(self, query, args=()):
        with sqlite3.connect(self.path) as con:
            return con.execute(query, args).fetchall()

    def test_two_independent_clients(self):
        _, _, a = self.join()
        _, _, b = self.join(self.rival)
        self.assertNotEqual(a["sessionId"], b["sessionId"])
        self.assertNotEqual(a["scope"]["actorId"], b["scope"]["actorId"])
        self.assertNotEqual(a["token"], b["token"])
        self.assertEqual(a["role"], "player")
        self.assertEqual(a["scope"]["accountRef"], "a")
        self.assertEqual(a["scope"]["campaignId"], "c")
        self.assertEqual(self.verify(a)[0], 200)
        self.assertEqual(self.verify(b)[0], 200)
        self.assertEqual(self.sql("SELECT count(*) FROM join_sessions WHERE role='player'"), [(2,)])

    def test_existing_scope_and_bearer_contract(self):
        _, _, r = self.join()
        self.assertEqual(len(r["token"]), 43)
        # Existing auth shape can represent the result; no write to CLOUD-02.
        doc, _ = seed("a", "c", self.now)
        doc["sessions"][digest(r["token"])] = {"id":r["sessionId"], "actor":r["scope"]["actorId"],
                                               "role":r["role"], "expires":r["expiresAt"], "revoked":False}
        self.assertEqual(authenticated(doc, r["scope"], digest(r["token"]), self.now)["role"], "player")

    def test_preview_minimal_and_no_claim(self):
        i = self.issue()
        status, p = self.player.preview(i["code"])
        self.assertEqual(status, 200)
        self.assertEqual(set(p), {"providerId","campaignLabel","role","expiresAt","ticket"})
        self.assertEqual(p["campaignLabel"], "Учебная кампания")
        self.assertEqual(p["role"], "player")
        self.assertEqual(self.sql("SELECT proof_hash,session_id FROM join_invites"), [(None,None)])
        self.assertEqual(self.rival.preview(i["code"])[0], 200)

    def test_confirm_required_and_strict_fields(self):
        i = self.issue()
        body = self.player.join_body(i["code"])
        for update in ({"confirm":False}, {"confirm":1}, {"role":"master"}, {"scope":self.master.credential["scope"]},
                       {"endpoint":"https://example.invalid"}, {"actorId":"master"}):
            self.assertEqual(self.player.call("join", {**body, **update})[0], 400)
        self.assertEqual(self.player.call("join", body)[0], 200)

    def test_invalid_code_privacy(self):
        i = self.issue()
        invalid = [PREFIX+secrets.token_urlsafe(32), "SWCLOUD1:DEMO:"+"a"*24,
                   "https://example.invalid/"+i["code"], "123456", i["code"]+" ", i["code"]+"="]
        for code in invalid:
            self.assertEqual(self.player.preview(code), UNAUTH)
        self.master.master("revoke_invite", inviteId=i["inviteId"])
        self.assertEqual(self.player.preview(i["code"]), UNAUTH)

    def test_canonical_token(self):
        i = self.issue()
        alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"
        bad = i["code"][:-1] + alphabet[alphabet.index(i["code"][-1])+1]
        self.assertEqual(self.player.preview(bad), UNAUTH)

    def test_expiry_boundary_and_confirmation(self):
        i = self.issue()
        b = self.player.join_body(i["code"])
        self.now += INVITE_TTL
        self.assertEqual(self.player.preview(i["code"]), UNAUTH)
        self.assertEqual(self.player.call("join", b), UNAUTH)
        self.assertEqual(self.sql("SELECT count(*) FROM join_sessions WHERE role='player'"), [(0,)])

    def test_unused_revoke_and_idempotent_revoke(self):
        i = self.issue()
        b = self.player.join_body(i["code"])
        for _ in range(2):
            self.assertEqual(self.master.master("revoke_invite", inviteId=i["inviteId"]), (200, {"revoked":True}))
        self.assertEqual(self.player.call("join", b), UNAUTH)

    def test_revoke_consumed_invalidates_session(self):
        i, b, r = self.join()
        self.assertEqual(self.master.master("revoke_invite", inviteId=i["inviteId"])[0], 200)
        self.assertEqual(self.verify(r), UNAUTH)
        self.assertEqual(self.player.call("join", b), UNAUTH)

    def test_revoke_session_independent_of_invite_or_jwt(self):
        _, b, r = self.join()
        self.assertGreater(r["expiresAt"], self.now)
        self.assertEqual(self.master.master("revoke_session", sessionId=r["sessionId"])[0], 200)
        self.assertEqual(self.verify(r), UNAUTH)
        self.assertEqual(self.player.call("join", b), UNAUTH)

    def test_cross_scope_and_wrong_role(self):
        i, _, r = self.join()
        self.assertEqual(self.other.master("revoke_invite", inviteId=i["inviteId"]), UNAUTH)
        self.assertEqual(self.other.master("revoke_session", sessionId=r["sessionId"]), UNAUTH)
        self.assertEqual(self.verify(r, {**r["scope"], "accountRef":"b"}), UNAUTH)
        self.assertEqual(self.verify(r, {**r["scope"], "campaignId":"other"}), UNAUTH)
        self.assertEqual(self.verify(r, {**r["scope"], "actorId":"other"}), UNAUTH)
        self.assertEqual(self.player.call("issue", {"scope": r["scope"],"epoch":self.master.credential["epoch"]},r["token"])[0],403)
        self.assertEqual(self.player.call("issue", {"scope": self.other.credential["scope"],"epoch":self.other.credential["epoch"]}, self.master.credential["token"]), UNAUTH)
        self.assertEqual(self.verify(r)[0], 200)

    def test_bad_master_epoch_or_lease(self):
        c = self.master.credential
        self.assertEqual(self.master.call("issue", {"scope":c["scope"],"epoch":"other"}, c["token"])[0],403)
        i = self.issue()
        b = self.player.join_body(i["code"])
        # Model external authoritative handover/lease loss, no public fixture route.
        self.sql("UPDATE join_campaigns SET epoch='next', lease_holder=? WHERE account='a'", ("f"*64,))
        self.assertEqual(self.master.master("issue")[0],403)
        self.assertEqual(self.player.preview(i["code"]), UNAUTH)
        self.assertEqual(self.player.call("join", b), UNAUTH)

    def test_lease_expiry_separate_from_session(self):
        self.sql("UPDATE join_campaigns SET lease_expires=? WHERE account='a'", (self.now,))
        self.assertEqual(self.master.master("issue")[0],403)
        self.assertEqual(self.verify(self.master.credential)[0],200)

    def test_master_session_revocation(self):
        i = self.issue()
        self.sql("UPDATE join_sessions SET revoked=1 WHERE token_hash=?", (digest(self.master.credential["token"]),))
        self.assertEqual(self.master.master("issue"), UNAUTH)
        self.assertEqual(self.player.preview(i["code"]), UNAUTH)

    def test_preview_ticket_bound_to_proof_and_code(self):
        a,b = self.issue(),self.issue()
        body = self.player.join_body(a["code"])
        self.assertEqual(self.player.call("join", {**body,"proof": self.rival.proof}), UNAUTH)
        self.assertEqual(self.player.call("join", {**body,"code": b["code"]}), UNAUTH)
        self.assertEqual(self.player.call("join", {**body,"ticket":secrets.token_urlsafe(32)}), UNAUTH)
        self.assertEqual(self.player.call("join", body)[0],200)

    def test_lost_response_restart_same_token(self):
        i = self.issue()
        body = self.player.join_body(i["code"])
        first = self.player.call("join", body)  # intentionally discard client delivery
        self.assertEqual(first[0],200)
        self.player.service = self.open()
        replay = self.player.call("join", body)
        self.assertEqual(replay, first)
        self.assertEqual(self.player.preview(i["code"]), UNAUTH)
        self.assertEqual(self.rival.call("join", {**body, "proof":self.rival.proof}), UNAUTH)
        self.assertEqual(self.sql("SELECT count(*) FROM join_sessions WHERE role='player'"), [(1,)])

    def test_restart_in_fresh_process(self):
        _, body, result = self.join()
        ctx = multiprocessing.get_context("spawn")
        parent, child = ctx.Pipe()
        job = ctx.Process(target=process_retry, args=(child,self.path,self.key,self.end,self.now))
        job.start()
        child.close()
        try:
            parent.send(body)
            self.assertTrue(parent.poll(5))
            self.assertEqual(parent.recv(), (200,result))
            job.join(5)
            self.assertEqual(job.exitcode,0)
        finally:
            parent.close()
            if job.is_alive():
                job.terminate()
                job.join()
        self.assertEqual(self.sql("SELECT count(*) FROM join_sessions WHERE role='player'"),[(1,)])

    def test_concurrent_join_revoke(self):
        i = self.issue()
        body = self.player.join_body(i["code"])
        barrier = threading.Barrier(2)
        def join():
            barrier.wait(timeout=5)
            return self.player.call("join",body)
        def revoke():
            barrier.wait(timeout=5)
            return self.master.master("revoke_invite",inviteId=i["inviteId"])
        with concurrent.futures.ThreadPoolExecutor(2) as ex:
            a,b = ex.submit(join),ex.submit(revoke)
            joined,revoked = a.result(),b.result()
        self.assertEqual(revoked[0],200)
        self.assertIn(joined[0],(200,401))
        if joined[0]==200:
            self.assertEqual(self.verify(joined[1]),UNAUTH)
        self.assertEqual(self.player.call("join",body),UNAUTH)
        self.assertEqual(self.sql("SELECT count(*) FROM join_sessions WHERE role='player' AND revoked=0"),[(0,)])

    def test_concurrent_different_claimants(self):
        i = self.issue()
        bodies = [p.join_body(i["code"]) for p in (self.player,self.rival)]
        barrier = threading.Barrier(2)
        def run(pair):
            p,b = pair
            barrier.wait(timeout=5)
            return p.call("join", b)
        with concurrent.futures.ThreadPoolExecutor(2) as ex:
            results = list(ex.map(run, zip((self.player,self.rival),bodies)))
        self.assertEqual(sorted(x[0] for x in results), [200,401])
        self.assertEqual(self.sql("SELECT count(*) FROM join_sessions WHERE role='player'"), [(1,)])

    def test_concurrent_same_claimant_retry(self):
        i = self.issue()
        body = self.player.join_body(i["code"])
        barrier = threading.Barrier(2)
        def run(p):
            barrier.wait(timeout=5)
            return p.call("join", body)
        with concurrent.futures.ThreadPoolExecutor(2) as ex:
            results = list(ex.map(run, (self.player,self.rival)))
        self.assertEqual(results[0][0],200)
        self.assertEqual(results[0],results[1])
        self.assertEqual(self.sql("SELECT count(*) FROM join_sessions WHERE role='player'"), [(1,)])

    def test_atomic_rollback_at_consume(self):
        i = self.issue()
        b = self.player.join_body(i["code"])
        self.sql("CREATE TRIGGER broken BEFORE UPDATE OF session_id ON join_invites BEGIN SELECT RAISE(ABORT,'simulated'); END")
        self.assertEqual(self.player.call("join", b), (503,{"error":"storage"}))
        self.assertEqual(self.sql("SELECT count(*) FROM join_sessions WHERE role='player'"), [(0,)])
        self.assertEqual(self.sql("SELECT session_id,proof_hash FROM join_invites"), [(None,None)])
        self.sql("DROP TRIGGER broken")
        self.assertEqual(self.player.call("join", b)[0],200)

    def test_after_invite_expiry_session_survives_but_recovery_closed(self):
        _, b, r = self.join()
        self.now += INVITE_TTL
        self.assertEqual(self.verify(r)[0],200)
        self.assertEqual(self.player.call("join", b), UNAUTH)

    def test_session_expiry_and_global_deadline(self):
        _, _, r = self.join()
        self.sql("UPDATE join_sessions SET expires=? WHERE session_id=?", (self.now,r["sessionId"]))
        self.assertEqual(self.verify(r), UNAUTH)
        self.now = self.end
        self.assertEqual(self.verify(self.master.credential),(503,{"error":"unavailable"}))

    def test_record_caps_no_eviction(self):
        for _ in range(MAX_INVITES):
            self.issue()
        self.assertEqual(self.master.master("issue")[0],429)
        self.now += RATE_WINDOW
        self.assertEqual(self.master.master("issue")[0],429)
        self.assertEqual(self.sql("SELECT count(*) FROM join_invites"),[(MAX_INVITES,)])

    def test_session_cap_no_consumption_on_failure(self):
        for j in range(MAX_SESSIONS-1):
            self.join(Client(self.open()))
        i = self.issue()
        b = self.rival.join_body(i["code"])
        self.assertEqual(self.rival.call("join", b)[0],429)
        self.assertEqual(self.sql("SELECT session_id FROM join_invites WHERE invite_id=?", (i["inviteId"],)),[(None,)])
        self.assertEqual(self.sql("SELECT count(*) FROM join_sessions WHERE account='a'"),[(MAX_SESSIONS,)])

    def test_concurrent_distinct_invites_last_session_slot(self):
        for _ in range(MAX_SESSIONS-2):
            self.join(Client(self.open()))
        invites = [self.issue(), self.issue()]
        bodies = [p.join_body(i["code"]) for p,i in zip((self.player,self.rival),invites)]
        barrier = threading.Barrier(2)
        def run(pair):
            p,b = pair
            barrier.wait(timeout=5)
            return p.call("join",b)
        with concurrent.futures.ThreadPoolExecutor(2) as ex:
            results = list(ex.map(run,zip((self.player,self.rival),bodies)))
        self.assertEqual(sorted(x[0] for x in results),[200,429])
        self.assertEqual(self.sql("SELECT count(*) FROM join_sessions WHERE account='a'"),[(MAX_SESSIONS,)])
        self.assertEqual(self.sql("SELECT count(*) FROM join_invites WHERE session_id IS NULL"),[(1,)])

    def test_fixture_cap_offline_only(self):
        with self.assertRaises(Fault) as err:
            self.service.provision_fixture("third","c","Third")
        self.assertEqual(err.exception.status,429)
        self.assertEqual(self.sql("SELECT count(*) FROM join_campaigns"),[(2,)])

    def test_invite_ttl_clamped_by_lease(self):
        self.sql("UPDATE join_campaigns SET lease_expires=? WHERE account='a'",(self.now+3,))
        i = self.issue()
        self.assertEqual(i["expiresAt"],self.now+3)
        b = self.player.join_body(i["code"])
        self.now += 3
        self.assertEqual(self.player.call("join",b),UNAUTH)

    def test_invalid_attempts_rate_limit_and_restart(self):
        body = {"code":"bad","proof":self.player.proof}
        for _ in range(RATE_LIMIT):
            self.assertEqual(self.player.call("preview",body),UNAUTH)
        self.player.service = self.open()
        self.assertEqual(self.player.call("preview",body)[0],429)
        self.assertEqual(self.sql("SELECT requests FROM join_meta"),[(RATE_LIMIT,)])
        self.now += 10
        self.assertEqual(self.player.call("preview",body),UNAUTH)

    def test_total_cap(self):
        for n in range(MAX_REQUESTS):
            if n and n%RATE_LIMIT == 0:
                self.now += 10
            self.assertEqual(self.player.call("preview",{"code":"bad","proof":self.player.proof}), UNAUTH)
        self.now += 10
        self.assertEqual(self.player.call("preview",{"code":"bad","proof":self.player.proof})[0],429)
        self.assertEqual(self.sql("SELECT requests FROM join_meta"),[(MAX_REQUESTS,)])

    def test_body_and_unknown_action_no_public_issuer(self):
        for raw in ('{"code":"a","code":"b"}', '{"__proto__":{}}', "x"*8193, "[]"):
            self.assertEqual(self.service.invoke("preview",raw)[0],400)
        for action in ("provision_fixture","prepare","issueJwt","rotateKey","handover"):
            self.assertEqual(self.player.call(action,{}),(404,{"error":"unavailable"}))
        self.assertEqual(self.player.call("issue",{"scope":self.master.credential["scope"],"epoch":self.master.credential["epoch"]}),UNAUTH)

    def test_no_plaintext_at_rest(self):
        i,b,r = self.join()
        raw = Path(self.path).read_bytes()
        for value in (i["code"], i["code"][len(PREFIX):], b["proof"], b["ticket"], r["token"], self.master.credential["token"]):
            self.assertNotIn(value.encode(),raw)
        self.assertNotIn(self.key,raw)
        self.assertEqual(self.sql("SELECT code_hash,proof_hash FROM join_invites"),[(digest(i["code"][len(PREFIX):]),digest(b["proof"]))])
        self.assertEqual(self.sql("SELECT token_hash FROM join_sessions WHERE session_id=?", (r["sessionId"],)),[(digest(r["token"]),)])

    def test_restart_wrong_key_or_deadline_fails(self):
        with self.assertRaises(ValueError):
            InviteService(self.path,secrets.token_bytes(32),self.end,lambda:self.now)
        with self.assertRaises(ValueError):
            InviteService(self.path,self.key,self.end-1,lambda:self.now)

    def test_clock_rollback_rejected(self):
        self.issue()
        self.now += 2
        self.issue()
        self.now -= 1
        self.assertEqual(self.master.master("issue"),(503,{"error":"unavailable"}))

    def test_separate_campaign_valid_only_via_own_invite(self):
        _,_,r = self.join(self.rival,self.issue(self.other))
        self.assertEqual(r["scope"]["accountRef"],"b")
        self.assertEqual(self.verify(r)[0],200)
        self.assertEqual(self.master.master("revoke_session",sessionId=r["sessionId"]),UNAUTH)


if __name__ == "__main__":
    unittest.main(verbosity=2)
