"""Offline CLOUD-03C integration/security regression with real PyJWT/RS256.
Only ephemeral fixture keys, no network/HTTP listener, no real credentials.
"""
import concurrent.futures
import multiprocessing
import secrets
import sqlite3
import tempfile
import threading
import unittest
from pathlib import Path

import jwt
from cryptography.hazmat.primitives import serialization

from bootstrap import (BOOT_AUD, BOOT_SCOPE, BOOT_TTL, GAME_AUD, GAME_SCOPE, GAME_TTL,
                       PREFIX, BootstrapService, Profile, PublicVerifier, SigningKeys,
                       TrustedProfiles, envelope, _b64, _unb64, _kid)
from invite_sessions import InviteService, RATE_LIMIT, MAX_REQUESTS, _code_hash, _token_hash
from server import encode, Fault

UNAUTH = (401, {"error":"unauthorized"})


class LocalClient:
    def __init__(self, server, directory, clock):
        self.server, self.directory, self.clock = server,directory,clock
        self.proof = secrets.token_urlsafe(32)

    def decode(self, raw):
        return self.directory.decode(raw,self.clock())

    def preview(self, route):
        return self.server.invoke("preview",encode({"code":route["code"],"proof":self.proof}),
                                  route["bootstrapJwt"])

    def body(self, route):
        status, preview = self.preview(route)
        if status != 200:
            raise AssertionError("preview rejected")
        return {"code":route["code"],"proof":self.proof,"ticket":preview["ticket"],"confirm":True}

    def join(self, route, body):
        return self.server.invoke("join",encode(body),route["bootstrapJwt"])

    def game(self, credential, action="verify", **extra):
        return self.server.invoke(action,encode({"scope":credential["scope"],**extra}),
                                  credential["gameJwt"],credential["token"])


def retry_process(pipe,path,deadline,now):
    # Trusted ephemeral key injection over a local process pipe; not production
    # key persistence and not argv/logs. No external connection.
    try:
        private_der, derivation, profile, route, body = pipe.recv()
        keys = SigningKeys()
        keys._active = serialization.load_der_private_key(private_der,password=None)
        service = BootstrapService(InviteService(path,derivation,deadline,lambda:now),profile,keys)
        pipe.send(service.invoke("join",encode(body),route["bootstrapJwt"]))
    finally:
        pipe.close()


class Tests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.path = str(Path(self.tmp.name)/"fixture.sqlite")
        self.now = 10000
        self.deadline = self.now+600
        self.derive = secrets.token_bytes(32)
        self.keys = SigningKeys()
        self.profile = Profile("profile-a","account-a","https://a.example.invalid")
        self.other_profile = Profile("profile-b","account-b","https://b.example.invalid")
        self.store = self.open()
        self.server = BootstrapService(self.store,self.profile,self.keys)
        self.other_server = BootstrapService(self.open(),self.other_profile,self.keys)
        self.master = self.server.private_master_fixture("campaign","Учебная кампания")
        self.other_master = self.other_server.private_master_fixture("campaign","Другая кампания")
        self.directory = TrustedProfiles()
        self.directory.add_verified(self.profile,self.keys.jwks(self.now))
        self.directory.add_verified(self.other_profile,self.keys.jwks(self.now))
        self.client = LocalClient(self.server,self.directory,lambda:self.now)
        self.rival = LocalClient(BootstrapService(self.open(),self.profile,self.keys),self.directory,lambda:self.now)

    def open(self):
        return InviteService(self.path,self.derive,self.deadline,lambda:self.now)

    def sql(self,q,args=()):
        with sqlite3.connect(self.path) as con:
            return con.execute(q,args).fetchall()

    def issue(self, server=None, master=None):
        s,m=server or self.server,master or self.master
        status,result=s.invoke("issue",encode({"scope":m["scope"],"epoch":m["epoch"]}),m["gameJwt"],m["token"])
        self.assertEqual(status,200)
        return result

    def joined(self, client=None, inv=None):
        p=client or self.client
        i=inv or self.issue()
        route=p.decode(i["envelope"])
        body=p.body(route)
        status,result=p.join(route,body)
        self.assertEqual(status,200)
        return i,route,body,result

    def invalid_game(self, token, cred=None):
        c=cred or self.master
        return self.server.invoke("verify",encode({"scope":c["scope"]}),token,c["token"])

    def signed(self, token, changes=None, headers=None, key=None, remove=None):
        # Adversarial fixture signed directly by private test key to verify that
        # valid signature alone cannot bypass claim/type/ttl checks.
        claims=jwt.decode(token,options={"verify_signature":False})
        claims.update(changes or {})
        if remove:
            del claims[remove]
        head={"kid":_kid(self.keys._active.public_key()),"typ":"JWT"}
        head.update(headers or {})
        return jwt.encode(claims,key or self.keys._active,algorithm="RS256",headers=head)

    def test_two_independent_client_flows(self):
        _,_,_,a=self.joined()
        _,_,_,b=self.joined(self.rival)
        self.assertEqual(a["role"],"player")
        self.assertEqual(b["role"],"player")
        self.assertNotEqual(a["sessionId"],b["sessionId"])
        self.assertNotEqual(a["scope"]["actorId"],b["scope"]["actorId"])
        self.assertEqual(self.client.game(a)[0],200)
        self.assertEqual(self.rival.game(b)[0],200)
        self.now+=10
        status,r=self.client.game(a,"refresh")
        self.assertEqual(status,200)
        self.assertEqual(r["sessionId"],a["sessionId"])
        self.assertNotIn("token",r)
        self.assertGreater(r["jwtExpiresAt"],a["jwtExpiresAt"])
        self.assertEqual(self.client.game({**a,**r})[0],200)
        self.assertEqual(self.client.game(b)[0],200)
        self.assertEqual(self.sql("SELECT count(*) FROM join_sessions WHERE role='player'"),[(2,)])

    def test_preview_privacy_and_confirmation(self):
        i=self.issue()
        route=self.client.decode(i["envelope"])
        self.assertEqual(route["endpoint"],self.profile.endpoint)
        status,preview=self.client.preview(route)
        self.assertEqual(status,200)
        self.assertEqual(set(preview),{"providerId","campaignLabel","role","expiresAt","ticket"})
        self.assertEqual(preview["role"],"player")
        b=self.client.body(route)
        self.assertEqual(self.client.join(route,{**b,"confirm":False})[0],400)
        self.assertEqual(self.client.join(route,{**b,"role":"master"})[0],400)
        self.assertEqual(self.client.join(route,b)[0],200)

    def test_signature_tamper(self):
        h,p,s=self.master["gameJwt"].split(".")
        mutated=".".join((h,p,("A" if s[0]!="A" else "B")+s[1:]))
        self.assertEqual(self.invalid_game(mutated),UNAUTH)
        forged=SigningKeys().sign(self.profile,GAME_AUD,GAME_SCOPE,_token_hash(self.master["token"]),self.now,self.now+30)
        self.assertEqual(self.invalid_game(forged),UNAUTH)

    def test_alg_none_hs_confusion(self):
        claims=jwt.decode(self.master["gameJwt"],options={"verify_signature":False})
        k=_kid(self.keys._active.public_key())
        none=jwt.encode(claims,key="",algorithm="none",headers={"kid":k})
        hs=jwt.encode(claims,secrets.token_bytes(32),algorithm="HS256",headers={"kid":k})
        self.assertEqual(self.invalid_game(none),UNAUTH)
        self.assertEqual(self.invalid_game(hs),UNAUTH)

    def test_kid_and_header_injection(self):
        token=self.master["gameJwt"]
        for headers in ({"kid":"unknown"},{"jku":"https://evil.invalid/jwks"},{"jwk":{}},
                        {"x5u":"https://evil.invalid/cert"},{"crit":["something"]},{"typ":"other"}):
            self.assertEqual(self.invalid_game(self.signed(token,headers=headers)),UNAUTH)

    def test_issuer_aud_scope_profile(self):
        token=self.master["gameJwt"]
        for changes in ({"iss":"https://evil.invalid/issuer"},{"aud":BOOT_AUD},{"aud":[GAME_AUD]},
                        {"scope":BOOT_SCOPE},{"scope":GAME_SCOPE+" admin"},{"profile":"profile-b"}):
            self.assertEqual(self.invalid_game(self.signed(token,changes)),UNAUTH)

    def test_strict_dates_and_required_claims(self):
        token=self.master["gameJwt"]
        for change in ({"exp":self.now},{"exp":self.now+GAME_TTL+1},{"iat":self.now+1},
                       {"iat":float(self.now)},{"exp":str(self.now+30)},{"exp":True},{"nbf":self.now},
                       {"role":"master"},{"campaignId":"campaign"}):
            self.assertEqual(self.invalid_game(self.signed(token,change)),UNAUTH)
        for k in ("iss","aud","scope","sub","exp","iat","profile"):
            self.assertEqual(self.invalid_game(self.signed(token,remove=k)),UNAUTH)

    def test_duplicate_headers_or_payload_and_bounds(self):
        h,p,s=self.master["gameJwt"].split(".")
        raw=_unb64(h,4096)
        badh=_b64(raw[:-1]+b',"alg":"RS256"}')
        rawp=_unb64(p,4096)
        badp=_b64(rawp[:-1]+b',"exp":123}')
        for token in (".".join((badh,p,s)),".".join((h,badp,s)),"a"*4097,"bad",None):
            self.assertEqual(self.invalid_game(token),UNAUTH)

    def test_bootstrap_code_binding(self):
        a,b=self.issue(),self.issue()
        da,db=self.client.decode(a["envelope"]),self.client.decode(b["envelope"])
        self.assertEqual(self.client.preview({**da,"code":db["code"]}),UNAUTH)
        changed=envelope(self.profile,db["code"],da["bootstrapJwt"])
        with self.assertRaises(Fault):
            self.client.decode(changed)
        self.assertEqual(self.client.preview(da)[0],200)

    def test_no_arbitrary_routing(self):
        i=self.issue()
        route=self.client.decode(i["envelope"])
        raw={"v":1,"profile":self.profile.profile_id,"code":route["code"],"bootstrapJwt":route["bootstrapJwt"]}
        for altered in ({**raw,"endpoint":"https://evil.invalid"},{**raw,"profile":"unknown"},
                        {**raw,"profile":self.other_profile.profile_id},{**raw,"v":True}):
            with self.assertRaises(Fault):
                self.client.decode(PREFIX+_b64(encode(altered).encode()))
        for value in ("https://evil.invalid","123456","SWCLOUD1:DEMO:"+"a"*24,"x"*6145):
            with self.assertRaises(Fault):
                self.client.decode(value)
        for url in ("http://a.invalid","https://a.invalid/path","https://user@a.invalid",
                    "https://a.invalid:443","https://a.invalid?x=1","https://example.com"):
            with self.assertRaises(ValueError):
                Profile("id","account",url)
        with self.assertRaises(ValueError):
            self.directory.add_verified(Profile("profile-a","account-a","https://evil.invalid"),self.keys.jwks(self.now))

    def test_other_account_binding_even_valid_profile_claim(self):
        i=self.issue(self.other_server,self.other_master)
        route=self.client.decode(i["envelope"])
        self.assertEqual(route["endpoint"],self.other_profile.endpoint)
        # Re-sign with correct local issuer/profile but wrong account's valid code.
        token=self.keys.sign(self.profile,BOOT_AUD,BOOT_SCOPE,_code_hash(route["code"]),self.now,self.now+10)
        self.assertEqual(self.client.preview({**route,"bootstrapJwt":token}),UNAUTH)
        # Correct route is accepted only by other server.
        self.assertEqual(self.client.preview(route),UNAUTH)
        other=LocalClient(self.other_server,self.directory,lambda:self.now)
        self.assertEqual(other.preview(route)[0],200)

    def test_cross_audience_and_missing_bearer(self):
        i=self.issue()
        route=self.client.decode(i["envelope"])
        self.assertEqual(self.invalid_game(route["bootstrapJwt"]),UNAUTH)
        self.assertEqual(self.client.preview({**route,"bootstrapJwt":self.master["gameJwt"]}),UNAUTH)
        self.assertEqual(self.server.invoke("verify",encode({"scope":self.master["scope"]}),self.master["gameJwt"]),UNAUTH)
        self.assertEqual(self.server.invoke("verify",encode({"scope":self.master["scope"]}),None,self.master["token"]),UNAUTH)
        self.assertEqual(self.server.invoke("verify",encode({"scope":self.master["scope"]}),self.master["gameJwt"],self.other_master["token"]),UNAUTH)

    def test_wrong_game_scope_and_role(self):
        _,_,_,r=self.joined()
        for change in ({"actorId":"wrong"},{"campaignId":"wrong"},{"accountRef":"account-b"}):
            self.assertEqual(self.server.invoke("verify",encode({"scope":{**r["scope"],**change}}),r["gameJwt"],r["token"]),UNAUTH)
        self.assertEqual(self.client.game(r,"issue",epoch=self.master["epoch"])[0],403)
        forged=self.keys.sign(self.profile,GAME_AUD,GAME_SCOPE,_token_hash(self.other_master["token"]),self.now,self.now+30)
        self.assertEqual(self.server.invoke("verify",encode({"scope":self.other_master["scope"]}),forged,self.other_master["token"]),UNAUTH)

    def test_bootstrap_wrong_claims_even_if_signed(self):
        i=self.issue()
        route=self.client.decode(i["envelope"])
        for change in ({"scope":GAME_SCOPE},{"aud":GAME_AUD},{"iss":"https://else.invalid/issuer"},
                       {"profile":"profile-b"},{"exp":self.now},{"exp":self.now+BOOT_TTL+1},
                       {"sub":"0"*64},{"role":"master"}):
            bad=self.signed(route["bootstrapJwt"],change)
            self.assertEqual(self.client.preview({**route,"bootstrapJwt":bad}),UNAUTH)

    def test_bootstrap_expiry_before_invite_expiry(self):
        i=self.issue()
        route=self.client.decode(i["envelope"])
        short=self.signed(route["bootstrapJwt"],{"exp":self.now+2})
        brief={**route,"bootstrapJwt":short}
        b=self.client.body(brief)
        self.now+=2
        self.assertEqual(self.client.join(brief,b),UNAUTH)
        self.assertEqual(self.client.join(route,b)[0],200)

    def test_expired_bootstrap(self):
        i=self.issue()
        r=self.client.decode(i["envelope"])
        b=self.client.body(r)
        self.now+=BOOT_TTL
        self.assertEqual(self.client.preview(r),UNAUTH)
        self.assertEqual(self.client.join(r,b),UNAUTH)
        with self.assertRaises(Fault):
            self.client.decode(i["envelope"])

    def test_refresh_requires_valid_game_pair_and_bounds(self):
        _,_,_,r=self.joined()
        self.now+=GAME_TTL-1
        status,updated=self.client.game(r,"refresh")
        self.assertEqual(status,200)
        self.assertEqual(updated["jwtExpiresAt"],self.now+GAME_TTL)
        self.now+=1
        self.assertEqual(self.client.game(r),UNAUTH)
        self.assertEqual(self.client.game(r,"refresh"),UNAUTH)
        self.assertEqual(self.client.game({**r,**updated})[0],200)
        self.assertEqual(self.server.invoke("refresh",encode({"scope":r["scope"]}),None,r["token"]),UNAUTH)

    def test_refresh_clamped_to_session_expiry(self):
        # Synthetic shortened session, JWT still correctly signed and unexpired.
        _,_,_,r=self.joined()
        self.sql("UPDATE join_sessions SET expires=? WHERE session_id=?",(self.now+4,r["sessionId"]))
        status,fresh=self.client.game(r,"refresh")
        self.assertEqual(status,200)
        self.assertEqual(fresh["jwtExpiresAt"],self.now+4)
        self.now+=4
        self.assertEqual(self.client.game(r),UNAUTH)

    def test_master_lease_and_epoch(self):
        i=self.issue()
        route=self.client.decode(i["envelope"])
        body=self.client.body(route)
        self.sql("UPDATE join_campaigns SET epoch='next',lease_holder='other' WHERE account='account-a'")
        self.assertEqual(self.client.game(self.master,"issue",epoch=self.master["epoch"])[0],403)
        self.assertEqual(self.client.preview(route),UNAUTH)
        self.assertEqual(self.client.join(route,body),UNAUTH)

    def test_revoke_with_valid_game_jwt(self):
        i,route,body,r=self.joined()
        self.assertEqual(self.client.game(self.master,"revoke_session",epoch=self.master["epoch"],sessionId=r["sessionId"])[0],200)
        self.assertEqual(self.client.game(r),UNAUTH)
        self.assertEqual(self.client.game(r,"refresh"),UNAUTH)
        self.assertEqual(self.client.join(route,body),UNAUTH)

    def test_revoke_invite_with_valid_bootstrap(self):
        i=self.issue()
        route=self.client.decode(i["envelope"])
        b=self.client.body(route)
        self.assertEqual(self.client.game(self.master,"revoke_invite",epoch=self.master["epoch"],inviteId=i["inviteId"])[0],200)
        self.assertEqual(self.client.preview(route),UNAUTH)
        self.assertEqual(self.client.join(route,b),UNAUTH)

    def test_concurrent_distinct_claimants(self):
        i=self.issue()
        route=self.client.decode(i["envelope"])
        bodies=[self.client.body(route),self.rival.body(route)]
        barrier=threading.Barrier(2)
        def run(pair):
            p,b=pair
            barrier.wait(timeout=5)
            return p.join(route,b)
        with concurrent.futures.ThreadPoolExecutor(2) as ex:
            results=list(ex.map(run,zip((self.client,self.rival),bodies)))
        self.assertEqual(sorted(x[0] for x in results),[200,401])
        self.assertEqual(self.sql("SELECT count(*) FROM join_sessions WHERE role='player'"),[(1,)])

    def test_concurrent_same_claimant_retry(self):
        i=self.issue()
        route=self.client.decode(i["envelope"])
        body=self.client.body(route)
        barrier=threading.Barrier(2)
        def run(p):
            barrier.wait(timeout=5)
            return p.join(route,body)
        with concurrent.futures.ThreadPoolExecutor(2) as ex:
            results=list(ex.map(run,(self.client,self.rival)))
        self.assertEqual(results[0][0],200)
        self.assertTrue(results[0]==results[1])
        self.assertEqual(self.sql("SELECT count(*) FROM join_sessions WHERE role='player'"),[(1,)])

    def test_concurrent_join_revoke(self):
        i=self.issue()
        route=self.client.decode(i["envelope"])
        body=self.client.body(route)
        barrier=threading.Barrier(2)
        def join():
            barrier.wait(timeout=5)
            return self.rival.join(route,body)
        def revoke():
            barrier.wait(timeout=5)
            return self.client.game(self.master,"revoke_invite",epoch=self.master["epoch"],inviteId=i["inviteId"])
        with concurrent.futures.ThreadPoolExecutor(2) as ex:
            a,b=ex.submit(join),ex.submit(revoke)
            joined,revoked=a.result(),b.result()
        self.assertEqual(revoked[0],200)
        self.assertIn(joined[0],(200,401))
        if joined[0]==200:
            self.assertEqual(self.client.game(joined[1]),UNAUTH)
        self.assertEqual(self.client.join(route,body),UNAUTH)
        self.assertEqual(self.sql("SELECT count(*) FROM join_sessions WHERE role='player' AND revoked=0"),[(0,)])

    def test_lost_response_restart_and_rotation(self):
        _,route,body,r=self.joined()
        self.now+=1
        self.keys.rotate(self.now)
        restarted=LocalClient(BootstrapService(self.open(),self.profile,self.keys),self.directory,lambda:self.now)
        status,out=restarted.join(route,body)
        self.assertEqual(status,200)
        self.assertTrue(out["token"]==r["token"])
        self.assertEqual(out["sessionId"],r["sessionId"])
        self.assertNotEqual(jwt.get_unverified_header(out["gameJwt"])["kid"],jwt.get_unverified_header(r["gameJwt"])["kid"])
        self.assertEqual(restarted.game(r)[0],200)
        self.assertEqual(restarted.game(out)[0],200)
        self.assertEqual(restarted.preview(route),UNAUTH)
        self.assertEqual(self.sql("SELECT count(*) FROM join_sessions WHERE role='player'"),[(1,)])

    def test_fresh_process_recovery(self):
        _,route,body,result=self.joined()
        ctx=multiprocessing.get_context("spawn")
        parent,child=ctx.Pipe()
        job=ctx.Process(target=retry_process,args=(child,self.path,self.deadline,self.now))
        job.start()
        child.close()
        try:
            private=self.keys._active.private_bytes(serialization.Encoding.DER,serialization.PrivateFormat.PKCS8,serialization.NoEncryption())
            parent.send((private,self.derive,self.profile,route,body))
            self.assertTrue(parent.poll(10))
            status,out=parent.recv()
            self.assertEqual(status,200)
            self.assertTrue(out["token"]==result["token"])
            self.assertEqual(out["sessionId"],result["sessionId"])
            job.join(10)
            self.assertEqual(job.exitcode,0)
        finally:
            parent.close()
            if job.is_alive():job.terminate();job.join()
        self.assertEqual(self.sql("SELECT count(*) FROM join_sessions WHERE role='player'"),[(1,)])

    def test_wrong_signing_key_restart_fails_closed(self):
        _,route,body,r=self.joined()
        other=BootstrapService(self.open(),self.profile,SigningKeys())
        client=LocalClient(other,self.directory,lambda:self.now)
        self.assertEqual(client.join(route,body),UNAUTH)
        self.assertEqual(client.game(r),UNAUTH)
        self.assertEqual(self.sql("SELECT count(*) FROM join_sessions WHERE role='player'"),[(1,)])

    def test_key_rotation_overlap_and_pruning(self):
        _,_,_,r=self.joined()
        self.now+=1
        before=self.keys.jwks(self.now)
        self.keys.rotate(self.now)
        after=self.keys.jwks(self.now)
        self.assertEqual(len(after["keys"]),2)
        self.assertEqual(after["keys"][1],before["keys"][0])
        self.assertEqual(self.client.game(r)[0],200)
        with self.assertRaises(ValueError):
            self.keys.rotate(self.now)
        status,new=self.client.game(r,"refresh")
        self.assertEqual(status,200)
        self.assertNotEqual(jwt.get_unverified_header(new["gameJwt"])["kid"],jwt.get_unverified_header(r["gameJwt"])["kid"])
        self.now+=BOOT_TTL
        self.assertEqual(len(self.keys.jwks(self.now)["keys"]),1)
        self.assertEqual(self.client.game(r),UNAUTH)

    def test_eager_retire_old_public_key(self):
        _,route,body,r=self.joined()
        self.now+=1
        self.keys.rotate(self.now)
        self.keys.retire_old_now()
        self.assertEqual(self.client.game(r),UNAUTH)
        self.assertEqual(self.client.join(route,body),UNAUTH)
        self.assertEqual(len(self.keys.jwks(self.now)["keys"]),1)

    def test_client_trust_refresh_out_of_band(self):
        self.keys.rotate(self.now)
        i=self.issue()
        with self.assertRaises(Fault):
            self.client.decode(i["envelope"])
        self.directory.add_verified(self.profile,self.keys.jwks(self.now))
        self.assertEqual(self.client.decode(i["envelope"])["endpoint"],self.profile.endpoint)

    def test_jwks_public_only(self):
        jwks=self.keys.jwks(self.now)
        self.assertEqual(set(jwks["keys"][0]),{"kty","alg","use","kid","n","e"})
        self.assertEqual(jwks["keys"][0]["alg"],"RS256")
        bad={"keys":[{**jwks["keys"][0],"d":"private"}]}
        with self.assertRaises(ValueError):
            PublicVerifier(self.profile,bad)
        bad={"keys":[{**jwks["keys"][0],"kid":"not-a-fingerprint"}]}
        with self.assertRaises(ValueError):
            PublicVerifier(self.profile,bad)

    def test_invalid_attempts_count_and_private_revoke(self):
        _,_,_,r=self.joined()
        used=self.sql("SELECT window_count FROM join_meta")[0][0]
        for _ in range(RATE_LIMIT-used):
            self.assertEqual(self.invalid_game("bad"),UNAUTH)
        self.assertEqual(self.client.game(self.master,"revoke_session",epoch=self.master["epoch"],sessionId=r["sessionId"])[0],429)
        self.assertTrue(self.store.emergency_revoke("account-a","campaign",r["sessionId"]))
        self.now+=10
        self.assertEqual(self.client.game(r),UNAUTH)

    def test_private_stop_after_total_cap_persists(self):
        _,route,body,r=self.joined()
        self.sql("UPDATE join_meta SET requests=? WHERE id=1",(MAX_REQUESTS,))
        self.assertEqual(self.client.game(r)[0],429)
        self.store.emergency_stop()
        restarted=LocalClient(BootstrapService(self.open(),self.profile,self.keys),self.directory,lambda:self.now)
        self.assertEqual(restarted.game(r),(503,{"error":"unavailable"}))
        self.assertEqual(restarted.join(route,body),(503,{"error":"unavailable"}))
        self.assertEqual(self.sql("SELECT count(*) FROM join_sessions WHERE revoked=0"),[(0,)])
        self.assertEqual(self.sql("SELECT stopped FROM join_control"),[(1,)])
        # Closing/reopening raw local storage cannot undo stop.
        self.assertEqual(self.open().invoke("verify",encode({"scope":r["scope"]}),r["token"]),(503,{"error":"unavailable"}))

    def test_emergency_revoke_scoped_and_after_deadline(self):
        _,_,_,r=self.joined()
        self.now=self.deadline
        self.assertFalse(self.store.emergency_revoke("account-b","campaign",r["sessionId"]))
        self.assertTrue(self.store.emergency_revoke("account-a","campaign",r["sessionId"]))
        self.assertEqual(self.sql("SELECT revoked FROM join_sessions WHERE session_id=?",(r["sessionId"],)),[(1,)])

    def test_no_unprotected_issuer_or_operator_client_action(self):
        for a in ("private_master_fixture","provision_fixture","emergency_stop","emergency_revoke","rotate","sign","prepare"):
            self.assertEqual(self.server.invoke(a,"{}"),(404,{"error":"unavailable"}))
        self.assertEqual(self.server.invoke("issue",encode({"scope":self.master["scope"],"epoch":self.master["epoch"]}),None,self.master["token"]),UNAUTH)

    def test_no_secrets_in_db(self):
        i,route,body,r=self.joined()
        raw=Path(self.path).read_bytes()
        for value in (i["envelope"],route["code"],route["code"].split(":")[-1],route["bootstrapJwt"],body["proof"],
                      body["ticket"],r["token"],r["gameJwt"],self.master["token"],self.master["gameJwt"]):
            self.assertTrue(value.encode() not in raw)
        self.assertTrue(self.derive not in raw)


if __name__=="__main__":
    unittest.main(verbosity=2)
