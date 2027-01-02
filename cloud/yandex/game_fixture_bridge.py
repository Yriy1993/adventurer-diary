"""Private stdin/stdout test driver for actual CompactStore + FinancialGateway.
No sockets, no live provider; Node runs real game handlers in distinct VMs.
Only synthetic test credentials inside this process. Never emit tokens.
"""
import concurrent.futures
import json
import secrets
import sqlite3
import sys
import tempfile
import unittest
from datetime import datetime
from pathlib import Path
from decimal import Decimal
from bootstrap import Profile, SigningKeys, TrustedProfiles, GAME_AUD, GAME_SCOPE, GAME_TTL
from invite_sessions import _token_hash
from compact_store import SQLiteCompactStore
from financial_admission import FinancialAdmissionService, FinancialGateway
from financial_reconciliation import LagPolicy
from financial_guard import TZ
from server import Fault, encode
from test_financial_admission import Harness

CAMPAIGN="fixture-07b-room"
class GameHarness(Harness):
    def __init__(self,test):
        self.test=test;self.tmp=tempfile.TemporaryDirectory();test.addCleanup(self.tmp.cleanup)
        self.path=str(Path(self.tmp.name)/"db.sqlite")
        self.now=int(datetime(2027,1,2,12,tzinfo=TZ).timestamp());self.deadline=self.now+600
        self.key=secrets.token_bytes(32);self.operator=secrets.token_bytes(32)
        self.profile=Profile("fixture-profile","account-a","https://financial.example.invalid")
        self.keys=SigningKeys();self.policy=LagPolicy(fixture_only=True);self.seq=0;self.wire_sizes=[]
        self.store,self.service,self.gate=self.open()
        self.master=self.gate.private_master_fixture(CAMPAIGN,"synthetic treasury fixture")
        self.dir=TrustedProfiles();self.dir.add_verified(self.profile,self.keys.jwks(self.now))
        self.enable()
        self.players=[self.player()[0],self.player()[0]]
    def dispatch(self,e,gate=None):
        out=(gate or self.gate).dispatch(e)
        # Exact ASCII JSON request and response bytes, including envelope.
        # Keep only numeric lengths. In-process private control not a route.
        self.wire_sizes.append((len(e["body"].encode()),len(out["body"].encode()),out["statusCode"]))
        return out["statusCode"],json.loads(out["body"])
    def open(self):
        store=SQLiteCompactStore(self.path,game_fixture=True)
        s=FinancialAdmissionService(store,self.profile.account,self.key,self.deadline,CAMPAIGN,policy=self.policy,operator_key=self.operator,clock=lambda:self.now,game_fixture=True)
        return store,s,FinancialGateway(s,self.profile,self.keys,fixture_only=True)
    def advance_all(self,seconds=1):
        self.advance(seconds)
        # Trusted synthetic issuer reissues proofs for fixture identities only;
        # no claim of provider refresh or expired user authentication bypass.
        for c in self.players:
            c["gameJwt"]=self.keys.sign(self.profile,GAME_AUD,GAME_SCOPE,_token_hash(c["token"]),self.now,min(c["expiresAt"],self.now+GAME_TTL))
    def reconcile_fixture(self):
        self.advance_all()
        inclusions=[]
        for r in self.rows():
            if r["state"] not in ("done","denied"):continue
            actual="0.02" if r["reserved"] else "0"
            inclusions.append({"attemptId":r["attempt"],"evidenceId":"fixture-meter-"+r["attempt"],"campaign":r["campaign"],
              "actor":r["actor"],"session":r["session"],"mode":r["mode"],"opId":r["op_id"],"opFingerprint":r["op_fp"],"actual":actual})
        gross=str(sum(Decimal(x["actual"]) for x in inclusions))
        evidence=self.proof(gross=gross,included=inclusions)
        accepted=self.service.accept_verified_baseline(evidence)
        obs=self.service.observe_local_counters()
        s=self.status()["view"]
        status,data=self.control("resume",fence=s["fence"]) if s["paused"] else (200,{"alreadyActive":True})
        return {"source":evidence["source"],"accepted":accepted,"observed":obs,"resume":status,"attempts":len(self.rows()),"gross":gross,"state":data}
    def identities(self):
        return {"epoch":self.master["epoch"],"master":self.master["scope"],"players":[{"scope":x["scope"],"sessionId":x["sessionId"]} for x in self.players]}
    def configure(self,bindings,party_rev,views,paging_enabled=False,property_domain=False,battle_domain=False,records_domain=False):
        return self.service.configure_game_fixture(self.operator,self.master["scope"],self.master["token"],self.master["epoch"],bindings,party_rev,views,paging_enabled,property_domain,battle_domain,records_domain)
    def request(self,x):
        command=x["command"]
        if command=="identity":return self.identities()
        if command=="time":return self.now
        if command=="configure":return self.configure(x["bindings"],x["partyRevision"],x["views"],x.get("paging",False),x.get("property",False),x.get("battle",False),x.get("records",False))
        if command=="reconcile":return self.reconcile_fixture()
        if command=="restart":self.restart();return True
        if command=="advance":self.advance_all(x.get("seconds",1));return True
        if command=="rows":
            rows=self.rows();return {"attempts":len(rows),"normal":sum(r["mode"]=="normal" for r in rows),"recovery":sum(r["mode"]=="recovery" for r in rows),"states":[r["state"] for r in rows],"count":self.count(),"wireCalls":len(self.wire_sizes),"maxRequestBytes":max(x[0] for x in self.wire_sizes),"maxResponseBytes":max(x[1] for x in self.wire_sizes),"reserveMicro":sum(r["reserved"] for r in rows),"coveredCount":sum(bool(r["evidence"]) for r in rows)}
        if command=="game_counts":
            with sqlite3.connect(self.path) as con:
                return {k:con.execute("SELECT COUNT(*) FROM cloud04a_"+k).fetchone()[0] for k in ("game_room","game_op","game_view","game_stage","game_page")}
        if command=="status":return self.status()["view"]
        if command=="operator_stop":return self.gate.operator_stop(self.operator)
        if command=="revoke":return self.call("revoke_session",epoch=self.master["epoch"],sessionId=self.players[x["role"]]["sessionId"])
        if command=="expire":self.now=self.deadline;return True
        if command=="concurrent":
            if len(x["requests"])!=2:raise ValueError("two requests only")
            # Independent service instances against the same SQLite database.
            def invoke(request):
                _,_,gate=self.open()
                c=self.players[request["role"]]
                return self.dispatch(self.event("submit",{"scope":c["scope"],"payload":request["payload"]},c["gameJwt"],c["token"]),gate)
            with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
                return list(pool.map(invoke,x["requests"]))
        if command=="rpc":
            c=self.master if x["role"]=="gm" else self.players[x["role"]]
            if x.get("fault")=="before":self.store.fail_before=x["action"]
            if x.get("fault")=="after":self.store.unknown_after=x["action"]
            body={"scope":x.get("scope",c["scope"]),"payload":x.get("payload")}
            return self.dispatch(self.event(x["action"],body,c["gameJwt"],c["token"],x.get("route","/v1/rpc")))
        raise ValueError("fixture action")
def main():
    t=unittest.TestCase();h=GameHarness(t)
    try:
        for line in sys.stdin:
            try:result=h.request(json.loads(line));out={"ok":True,"result":result}
            except Fault as e:out={"ok":False,"status":e.status,"error":e.code}
            except Exception as e:out={"ok":False,"error":type(e).__name__,"detail":str(e)[:200]}
            print(json.dumps(out,ensure_ascii=True,separators=(",",":")),flush=True)
    finally:t.doCleanups()
if __name__=="__main__":main()
