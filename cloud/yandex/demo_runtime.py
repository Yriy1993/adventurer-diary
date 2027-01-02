"""Explicit synthetic local application authority, no production entry point.
Run with --synthetic-loopback only. No provider, no real data, no fixture runner
imports. Browser holds opaque HttpOnly session cookie; gateway credentials and
operator key remain inside this process. Private reconciliation is terminal-only.
"""
import argparse, hmac, json, secrets, sqlite3, tempfile, time, threading, re
from decimal import Decimal
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from http.cookies import SimpleCookie
from bootstrap import Profile, SigningKeys, TrustedProfiles, GAME_AUD, GAME_SCOPE, GAME_TTL
from invite_sessions import _token_hash
from compact_store import SQLiteCompactStore
from financial_admission import FinancialAdmissionService, FinancialGateway
from financial_reconciliation import LagPolicy
from financial_guard import calendar, TARIFF
from server import encode, Fault, fingerprint
from game_sections import decode_sections

ROOT=Path(__file__).resolve().parents[2]
MAX_BODY=8192
HOLDER_TTL=15
COOKIE_PREFIX="sw_demo07c1_"
class Rejected(Exception):
    def __init__(self,status,reason,retry_after=None):self.status=status;self.reason=reason;self.retry_after=retry_after
def require(ok,status=403,reason="forbidden"):
    if not ok:raise Rejected(status,reason)
def token():return secrets.token_urlsafe(32)
def eq(a,b):return isinstance(a,str) and isinstance(b,str) and hmac.compare_digest(a,b)
def exact(o,keys):return isinstance(o,dict) and set(o)==set(keys)

class DemoAuthority:
    def __init__(self,directory,clock=None,initial_money=40,domain="treasury",property_access="steward",seed_stock=False,seed_request=False):
        require(domain in ("treasury","property") and property_access in ("free","steward") and type(seed_stock) is bool and type(seed_request) is bool and (not seed_request or seed_stock and property_access=="steward"),400,"runtime domain");self.domain=domain;self.property_access=property_access;self.seed_stock=seed_stock;self.seed_request=seed_request
        require(initial_money in (40,2**53-2),400,"synthetic seed");self.initial_money=initial_money
        self.clock=clock or (lambda:int(time.time()));self.start=self.clock();self.deadline=self.start+600
        self.cookie_name=COOKIE_PREFIX+secrets.token_hex(8);self.mu=threading.RLock();self.key=secrets.token_bytes(32);self.operator=secrets.token_bytes(32)
        self.campaign="fixture-07b-"+secrets.token_hex(8);self.master_did="fixture-07b-gm-"+secrets.token_hex(6)
        self.profile=Profile("fixture-profile","account-a","https://financial.example.invalid")
        self.keys=SigningKeys();self.policy=LagPolicy(fixture_only=True)
        self.path=str(Path(directory)/"demo.sqlite");self.sequence=0;self.metrics=[];self.http_rpc_metrics=[];self.sessions={};self.codes={}
        self.store,self.service,self.gate=self.open_gateway()
        self.master=self.gate.private_master_fixture(self.campaign,"Синтетическая казна",lifetime=600)
        self.reconcile()
        trusted=TrustedProfiles();trusted.add_verified(self.profile,self.keys.jwks(self.clock()))
        self.players=[];self.bindings=[]
        for i in range(2):
            st,inv=self.gateway(self.master,"issue",{"scope":self.master["scope"],"epoch":self.master["epoch"]});require(st==200,503,"invite")
            info=trusted.decode(inv["envelope"],self.clock());proof=token()
            st,p=self.dispatch("preview",{"code":info["code"],"proof":proof},info["bootstrapJwt"]);require(st==200,503,"preview")
            st,cred=self.dispatch("join",{"code":info["code"],"proof":proof,"ticket":p["ticket"],"confirm":True},info["bootstrapJwt"]);require(st==200,503,"join")
            self.players.append(cred);self.bindings.append({"sessionId":cred["sessionId"],"did":"fixture-07b-player-"+str(i),"heroId":"fixture-07b-hero-"+str(i)})
        self.profiles=[{"role":"gm","cred":self.master,"did":self.master_did,"heroId":None}]
        self.profiles.extend({"role":"player","cred":c,"did":b["did"],"heroId":b["heroId"]} for c,b in zip(self.players,self.bindings))
        for index,p in enumerate(self.profiles):
            p["namespace"]="demo07c1:"+self.campaign+":"+p["cred"]["scope"]["actorId"]
            p["webSession"]=None;p["holder"]=None;p["until"]=0;p["revoked"]=False
            self.codes[token()]=index
        self.configured=False;self.config_fingerprint=None
        # Initial fixture cost evidence is synthetic; further runs require
        # explicit local operator reconciliation, not browser controls.
        self.reconcile()
    def open_gateway(self):
        st=SQLiteCompactStore(self.path,game_fixture=True)
        s=FinancialAdmissionService(st,self.profile.account,self.key,self.deadline,self.campaign,policy=self.policy,operator_key=self.operator,clock=self.clock,game_fixture=True)
        return st,s,FinancialGateway(s,self.profile,self.keys,fixture_only=True)
    def jwt(self,c):
        now=self.clock();require(now<min(self.deadline,c["expiresAt"]),401,"expired")
        return self.keys.sign(self.profile,GAME_AUD,GAME_SCOPE,_token_hash(c["token"]),now,min(c["expiresAt"],now+GAME_TTL))
    def dispatch(self,action,request,jwt,bearer=None,route="/v1/rpc"):
        headers={"content-type":"application/json","Authorization":"Bearer "+jwt}
        if bearer:headers["X-Game-Session"]=bearer
        body=encode({"action":action,"request":request})
        out=self.gate.dispatch({"path":route,"httpMethod":"POST","headers":headers,"body":body})
        self.metrics.append((len(body.encode()),len(out["body"].encode()),out["statusCode"]))
        return out["statusCode"],json.loads(out["body"])
    def gateway(self,c,action,request,route="/v1/rpc"):
        return self.dispatch(action,request,self.jwt(c),c["token"],route)
    def rows(self):
        with sqlite3.connect(self.path) as con:
            con.row_factory=sqlite3.Row
            return [dict(r) for r in con.execute("SELECT * FROM fg_attempt")]
    def reconcile(self):
        """Explicit synthetic attestation; no provider cost measurement."""
        with self.mu:
            now=self.clock();self.sequence+=1
            ps,pe,_=calendar(now);included=[]
            for r in self.rows():
                if r["state"] not in ("done","denied") or r["ts"]>=now:continue
                included.append({"attemptId":r["attempt"],"evidenceId":"demo-"+r["attempt"],"campaign":r["campaign"],"actor":r["actor"],"session":r["session"],"mode":r["mode"],"opId":r["op_id"],"opFingerprint":r["op_fp"],"actual":"0.02" if r["reserved"] else "0"})
            proof={"proofId":"demo-proof-"+str(self.sequence),"revision":self.sequence,"source":"synthetic_verified_05e","accountRef":"account-a","scope":"account","currency":"RUB","timezone":"UTC+03:00","tariffVersion":TARIFF["version"],"periodStart":ps,"periodEnd":pe,"coverageStart":ps,"cutoff":now,"issuedAt":now,"validUntil":min(pe,self.deadline),"gross":str(sum(Decimal(x["actual"]) for x in included)),"externalUpper":"0.5","attemptUpperMicro":self.policy.reserve,"coverage":"complete_before_exclusive_cutoff","included":included}
            accepted=self.service.accept_verified_baseline(proof);observed=self.service.observe_local_counters()
            c=self.master;scope=c["scope"];ep=c["epoch"];jwt=self.jwt(c)
            st,view=self.gate.private_control("status",encode({"scope":scope,"epoch":ep}),jwt,c["token"])
            require(st==200,503,"status")
            if view["view"]["paused"]:
                resumed,_=self.gate.private_control("resume",encode({"scope":scope,"epoch":ep,"fence":view["view"]["fence"]}),jwt,c["token"])
            else:resumed=200
            return {"source":proof["source"],"accepted":accepted["accepted"],"observed":observed["accepted"],"resume":resumed,"attempts":len(self.rows()),"gross":proof["gross"]}
    def login(self,code):
        with self.mu:
            require(self.clock()<self.deadline,401,"expired")
            idx=self.codes.pop(code,None);require(idx is not None,401,"invalid invitation")
            p=self.profiles[idx];require(not p["revoked"] and p["webSession"] is None,403,"used")
            cookie=token();p["webSession"]=cookie;p["csrf"]=token();self.sessions[cookie]=p
            return cookie
    def profile_for(self,cookie):
        p=self.sessions.get(cookie);require(p,401,"session_required")
        require(not p["revoked"],401,"session_revoked");require(self.clock()<min(self.deadline,p["cred"]["expiresAt"]),401,"session_expired")
        return p
    def describe(self,p):
        c=p["cred"]
        return {"mode":"synthetic-loopback-07c1","namespace":p["namespace"],"role":p["role"],"scope":c["scope"],"epoch":self.master["epoch"],"did":p["did"],"heroId":p["heroId"],"masterDid":self.master_did,"code":"DEMO07C1","domain":self.domain,"propertyAccess":self.property_access,"seedStock":self.seed_stock,"seedRequest":self.seed_request,"initialMoney":self.initial_money,"csrf":p["csrf"],"expiresIn":min(self.deadline,c["expiresAt"])-self.clock(),"members":[{"did":x["did"],"heroId":x["heroId"],**({"actorId":self.players[i]["scope"]["actorId"]} if p["role"]=="gm" else {})} for i,x in enumerate(self.bindings)]}
    def csrf(self,p,value):require(eq(p["csrf"],value),403,"csrf")
    def claim(self,p):
        with self.mu:
            now=self.clock()
            if p["holder"] and now<p["until"]:raise Rejected(409,"writer_occupied",min(HOLDER_TTL,p["until"]-now))
            p["holder"]=token();p["until"]=min(now+HOLDER_TTL,self.deadline,p["cred"]["expiresAt"])
            return {"holder":p["holder"],"expiresIn":p["until"]-now}
    def ownership(self,p,holder):
        require(eq(p["holder"],holder) and self.clock()<p["until"],409,"writer_expired")
    def renew(self,p,holder):
        with self.mu:
            self.ownership(p,holder);now=self.clock();p["until"]=min(now+HOLDER_TTL,self.deadline,p["cred"]["expiresAt"])
            return {"expiresIn":p["until"]-now}
    def release(self,p,holder):
        with self.mu:
            self.ownership(p,holder);p["holder"]=None;p["until"]=0
            return {"released":True}
    def configure(self,p,payload):
        require(p["role"]=="gm" and exact(payload,{"partyRevision","views"}),403,"master configuration")
        require(type(payload["partyRevision"]) is int and (payload["partyRevision"]==0 if self.domain=="treasury" else 0<=payload["partyRevision"]<=8) and isinstance(payload["views"],list) and len(payload["views"])==2,400,"initial projection")
        fp=fingerprint(payload)
        if self.domain=="property":
            require(all(exact(x,{"actorId","view"}) for x in payload["views"]),400,"section views")
            try:payload={**payload,"views":[{"actorId":x["actorId"],"view":decode_sections(x["view"])} for x in payload["views"]]}
            except Fault as e:raise Rejected(e.status,e.code)
        require(all(isinstance(x,dict) and isinstance(x.get("view"),dict) and x["view"].get("money")==self.initial_money for x in payload["views"]),400,"initial treasury")
        if self.configured:
            require(fp==self.config_fingerprint,409,"already configured")
            return {"configured":True,"epoch":self.master["epoch"],"revision":0}
        try:
            result=self.service.configure_game_fixture(self.operator,self.master["scope"],self.master["token"],self.master["epoch"],self.bindings,payload["partyRevision"],payload["views"],True,self.domain=="property")
        except Fault as e:raise Rejected(e.status,e.code)
        self.configured=True;self.config_fingerprint=fp
        return result
    def rpc(self,p,x,recovery=False):
        require(exact(x,{"action","payload"}) and x["action"] in ("read","receipt","submit"),400,"rpc")
        require(not recovery or x["action"]=="receipt",403,"recovery")
        c=p["cred"]
        # The authenticated server-held actor supplies scope, never a request parameter.
        # Payload operation scope still goes through the actual gateway validation.
        return self.gateway(c,x["action"],{"scope":c["scope"],"payload":x["payload"]},"/v1/recovery" if recovery else "/v1/rpc")
    def revoke(self,idx):
        with self.mu:
            p=self.profiles[idx];p["revoked"]=True;p["holder"]=None;p["until"]=0
            if idx>0:return self.gateway(self.master,"revoke_session",{"scope":self.master["scope"],"epoch":self.master["epoch"],"sessionId":p["cred"]["sessionId"]})[0]
            return 200

ASSETS={x for x in ("style.css style-add.css icon.svg icon-192.png icon-512.png data1.js data2.js data3.js data4.js data5.js app1.js app2.js app3.js app4.js app5.js cloud-connect.js app6.js app7.js ui-layout-editor.js ui-dock.js ui-create.js pako.min.js jsQR.min.js campaign-public.js net.js party.js cloud/runtime-boundary.js cloud/contract.mjs cloud/runtime-game.mjs cloud/runtime-paging.mjs").split()}
def server(auth,port=0):
    class Handler(BaseHTTPRequestHandler):
        def log_message(self,*_):pass
        def common(self):
            require(self.headers.get("Host")==f"127.0.0.1:{self.server.server_port}")
            require(self.headers.get("Sec-Fetch-Site","same-origin") in ("same-origin","none"),403,"origin")
        def cookie(self):
            c=SimpleCookie()
            try:c.load(self.headers.get("Cookie",""))
            except Exception:raise Rejected(401,"session")
            return c[auth.cookie_name].value if auth.cookie_name in c else None
        def send_bytes(self,status,b,mime="application/json",cookie=None,retry_after=None):
            self.send_response(status);self.send_header("Content-Type",mime);self.send_header("Cache-Control","no-store")
            self.send_header("X-Content-Type-Options","nosniff");self.send_header("Referrer-Policy","no-referrer")
            self.send_header("Content-Security-Policy","default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; object-src 'none'; frame-src 'none'; frame-ancestors 'none'; form-action 'self'; worker-src 'none'; base-uri 'none'")
            if retry_after is not None:self.send_header("Retry-After",str(retry_after))
            if cookie:self.send_header("Set-Cookie",f"{auth.cookie_name}={cookie}; HttpOnly; SameSite=Strict; Path=/demo/; Max-Age=600")
            self.send_header("Content-Length",str(len(b)))
            try:
                self.end_headers()
                if self.command!="HEAD":self.wfile.write(b)
            except (BrokenPipeError,ConnectionResetError):pass
        def json(self,status,o,cookie=None,retry_after=None):
            body=encode(o).encode()
            if self.path in ("/demo/rpc","/demo/recovery"):
                with auth.mu:auth.http_rpc_metrics.append((getattr(self,"body_size",0),len(body),status))
            self.send_bytes(status,body,"application/json",cookie,retry_after)
        def read_body(self):
            require(self.headers.get("Origin")==f"http://127.0.0.1:{self.server.server_port}",403,"origin")
            require(self.headers.get("Content-Type")=="application/json" and not self.headers.get("Transfer-Encoding"),400,"body")
            try:n=int(self.headers.get("Content-Length",""))
            except ValueError:n=-1
            self.body_size=max(0,min(n,MAX_BODY+1));require(0<n<=MAX_BODY,400,"body")
            def no_duplicate(pairs):
                d={}
                for k,v in pairs:
                    if k in d:raise ValueError("duplicate key")
                    d[k]=v
                return d
            try:return json.loads(self.rfile.read(n),object_pairs_hook=no_duplicate,parse_constant=lambda _:(_ for _ in ()).throw(ValueError("constant")))
            except Exception:raise Rejected(400,"json")
        def do_HEAD(self):self.do_GET()
        def do_GET(self):
            try:
                self.common()
                if self.path=="/demo/":
                    self.send_bytes(200,b"""<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><h1>Local synthetic Treasury Demo</h1><p>Only fictitious data. Enter the one-time launch invitation from the local operator. No real saves.</p><input id=code type=password autocomplete=off><button id=go>Open demo</button><p id=err></p><script>go.onclick=async()=>{try{let r=await fetch('./enter',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code:code.value})});code.value='';if(!r.ok)throw Error('Invitation denied');location.replace('./app')}catch(e){err.textContent=e.message}}</script>""","text/html; charset=utf-8");return
                auth.profile_for(self.cookie())
                if self.path=="/demo/app":
                    # The normal app, unchanged entry modules; explicit server-only bootstrap marker.
                    data=(ROOT/"index.html").read_text().replace('<link rel="manifest" href="manifest.webmanifest">','').replace("<script>\n(function () {","<script>Object.defineProperty(window,\"SW_DEMO_REQUIRED\",{value:true});</script>\n<script src=\"./cloud/runtime-boundary.js\"></script>\n<script>\n(function () {",1)
                    require("SW_DEMO_REQUIRED" in data and "runtime-boundary.js" in data,503,"entry")
                    self.send_bytes(200,data.encode(),"text/html; charset=utf-8");return
                asset_path,sep,query=self.path.partition("?")
                require(not sep or re.fullmatch(r"(?:t=[0-9]{1,20}|v=281-[0-9]{1,20})",query),404,"asset query")
                file=asset_path.removeprefix("/demo/")
                require(self.path.startswith("/demo/") and file in ASSETS,404,"asset")
                body=(ROOT/file).read_bytes();mime="text/javascript" if file.endswith((".js",".mjs")) else "text/css" if file.endswith(".css") else "image/svg+xml" if file.endswith(".svg") else "image/png"
                self.send_bytes(200,body,mime)
            except Rejected as e:self.json(e.status,{"error":e.reason,**({"retryAfter":e.retry_after} if e.retry_after is not None else {})},retry_after=e.retry_after)
            except Exception:self.json(503,{"error":"unavailable"})
        def do_POST(self):
            try:
                self.common();x=self.read_body()
                if self.path=="/demo/enter":
                    require(exact(x,{"code"}) and isinstance(x["code"],str),400,"invitation")
                    self.json(200,{"ok":True},auth.login(x["code"]));return
                with auth.mu:
                    p=auth.profile_for(self.cookie())
                    if self.path=="/demo/session":
                        require(exact(x,set()),400,"request");self.json(200,auth.describe(p));return
                    auth.csrf(p,self.headers.get("X-Demo-CSRF"))
                    if self.path=="/demo/claim":
                        require(exact(x,set()),400,"request");self.json(200,auth.claim(p));return
                    holder=self.headers.get("X-Demo-Holder");auth.ownership(p,holder)
                    if self.path in ("/demo/renew","/demo/release"):
                        require(exact(x,set()),400,"request")
                        self.json(200,auth.renew(p,holder) if self.path.endswith("renew") else auth.release(p,holder));return
                    if self.path=="/demo/configure":
                        self.json(200,auth.configure(p,x));return
                    if self.path in ("/demo/rpc","/demo/recovery"):
                        status,data=auth.rpc(p,x,self.path.endswith("recovery"));self.json(status,data);return
                    raise Rejected(404,"unavailable")
            except Rejected as e:self.json(e.status,{"error":e.reason,**({"retryAfter":e.retry_after} if e.retry_after is not None else {})},retry_after=e.retry_after)
            except Exception:self.json(503,{"error":"unavailable"})
    return ThreadingHTTPServer(("127.0.0.1",port),Handler)

def main():
    parser=argparse.ArgumentParser();parser.add_argument("--synthetic-loopback",action="store_true");parser.add_argument("--treasury-only",action="store_true",help="prior narrow demo profile");args=parser.parse_args()
    if not args.synthetic_loopback:parser.error("explicit --synthetic-loopback required")
    with tempfile.TemporaryDirectory(prefix="adventurer-demo-") as directory:
        a=DemoAuthority(directory,domain="treasury" if args.treasury_only else "property");s=server(a)
        print(f"LOCAL ONLY: http://127.0.0.1:{s.server_port}/demo/",flush=True)
        for code,i in a.codes.items():print("one-time local invitation",("GM","Player A","Player B")[i],code,flush=True)
        print("Private local terminal: reconcile | revoke 1 | revoke 2 | metrics | quit",flush=True)
        thread=threading.Thread(target=s.serve_forever,daemon=True);thread.start()
        try:
            while True:
                cmd=input().strip()
                if cmd=="quit":break
                if cmd=="reconcile":print(a.reconcile(),flush=True)
                elif cmd in ("revoke 1","revoke 2"):print(a.revoke(int(cmd[-1])),flush=True)
                elif cmd=="metrics":print({"wireCalls":len(a.metrics),"httpRPC":len(a.http_rpc_metrics),"maxHTTPBody":max((x[0] for x in a.http_rpc_metrics),default=0),"maxHTTPResponse":max((x[1] for x in a.http_rpc_metrics),default=0),"attempts":len(a.rows()),"maxRequest":max((x[0] for x in a.metrics),default=0),"maxResponse":max((x[1] for x in a.metrics),default=0)},flush=True)
        except (EOFError,KeyboardInterrupt):pass
        finally:s.shutdown();s.server_close();thread.join()
if __name__=="__main__":main()
