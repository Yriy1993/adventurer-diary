"""Operator-run synthetic probe. No credentials in stdout, args, URLs or git.
Generate fixture and RSA JWTs inside a mode-0700 ephemeral operator directory.
Uses public HTTPS Gateway with no redirect; never real player data.
"""
import base64, json, os, subprocess, time, sys, urllib.request, urllib.error, concurrent.futures, statistics
from server import seed, digest
ORIGIN="https://cloud02d.invalid"
ISSUER="https://cloud02d.invalid"
AUD="cloud02d"
SCOPE="game:rpc"

def b64(v):return base64.urlsafe_b64encode(v).decode().rstrip("=")
def compact(v):return json.dumps(v,separators=(",",":")).encode()
def put(name,obj):
    with open(name,"w") as f:json.dump(obj,f)
def make(until):
    doc,creds=seed("cloud02d","synthetic",int(time.time()),until-int(time.time()))
    subprocess.run(["openssl","genpkey","-algorithm","RSA","-pkeyopt","rsa_keygen_bits:2048","-out","signer.pem"],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    n=subprocess.check_output(["openssl","rsa","-in","signer.pem","-noout","-modulus"],stderr=subprocess.DEVNULL).decode().strip().split("=")[1]
    jwks={"keys":[{"kty":"RSA","alg":"RS256","use":"sig","kid":"test-key","n":b64(bytes.fromhex(n)),"e":"AQAB"}]}
    def sign(c,**override):
        claims={"iss":ISSUER,"aud":AUD,"exp":until,"iat":int(time.time())-5,"scope":SCOPE,"sub":digest(c["token"]),**override}
        data=(b64(compact({"alg":"RS256","typ":"JWT","kid":"test-key"}))+"."+b64(compact(claims))).encode()
        sig=subprocess.check_output(["openssl","dgst","-sha256","-sign","signer.pem"],input=data)
        return data.decode()+"."+b64(sig)
    for c in creds.values():c["jwt"]=sign(c)
    m=creds["master1"]
    bad={"expired":sign(m,exp=int(time.time())-10),"issuer":sign(m,iss="https://wrong.invalid"),"aud":sign(m,aud="wrong"),"scope":sign(m,scope="wrong"),"signature":m["jwt"][:-12]+"AAAAAAAAAAAA","missing":"", "malformed":"invalid"}
    os.unlink("signer.pem")
    put("fixture.json",{"doc":doc,"creds":creds,"bad":bad});put("init.json",{"prepare":doc});put("jwks.json",jwks)
def spec(domain=None,fun=None,sa=None):
    data={"openapi":"3.0.0","info":{"title":"isolated-cloud02d","version":"1"},"paths":{"/.well-known/jwks.json":{"get":{"responses":{"200":{"description":"public verification key only"}},"x-yc-apigateway-integration":{"type":"dummy","http_code":200,"http_headers":{"Content-Type":"application/json","Cache-Control":"no-store"},"content":{"*":compact(json.load(open("jwks.json"))).decode()}}}}}}
    if domain:
        data["paths"]["/v1/rpc"]={"x-yc-apigateway-cors":{"origin":ORIGIN,"methods":["POST"],"allowedHeaders":["Authorization","Content-Type","X-Game-Session"],"exposedHeaders":["X-Cloud02d-Code"],"maxAge":60,"optionsSuccessStatus":204},"post":{"security":[{"jwt":[SCOPE]}],"responses":{"200":{"description":"synthetic"}}, "x-yc-apigateway-integration":{"type":"cloud_functions","function_id":fun,"tag":"$latest","service_account_id":sa,"payload_format_version":"1.0"}}}
        data["components"]={"securitySchemes":{"jwt":{"type":"openIdConnect","x-yc-apigateway-authorizer":{"type":"jwt","jwksUri":"https://"+domain+"/.well-known/jwks.json","identitySource":{"in":"header","name":"Authorization","prefix":"Bearer "},"issuers":[ISSUER],"audiences":[AUD],"requiredClaims":["iss","aud","exp","iat","scope","sub"],"jwkTtlInSeconds":60}}}}
    put("gateway.json",data)

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*args,**kw):return None
def run(domain):
    f=json.load(open("fixture.json"));m,m2,p=(f["creds"][k] for k in ("master1","master2","player"))
    results=[];lat=[];calls=0
    base="https://"+domain
    def req(c=m,action="state",payload=None,scope=None,jwt=None,game=None,method="POST",path="/v1/rpc",origin=ORIGIN):
        nonlocal calls
        calls+=1
        if calls>70:raise RuntimeError("operator cap")
        data=compact({"scope":scope or c["scope"],"action":action,"payload":payload}) if method=="POST" else None
        h={"Origin":origin}
        if method=="OPTIONS":h.update({"Access-Control-Request-Method":"POST","Access-Control-Request-Headers":"authorization,content-type,x-game-session"})
        elif method=="POST":
            h.update({"Content-Type":"application/json","X-Game-Session":c["token"] if game is None else game})
            j=c["jwt"] if jwt is None else jwt
            if j:h["Authorization"]="Bearer "+j
        t=time.monotonic()
        try:r=urllib.request.build_opener(NoRedirect()).open(urllib.request.Request(base+path,data=data,headers=h,method=method),timeout=12)
        except urllib.error.HTTPError as e:r=e
        with r:
            raw=r.read(131073);hs={k.lower():v for k,v in r.headers.items()}
            try:j=json.loads(raw)
            except Exception:j={}
            ms=round((time.monotonic()-t)*1000);lat.append(ms)
            return r.status,j,hs,ms
    def check(name,condition,code=None):
        results.append((name,bool(condition),code))
        print("PASS" if condition else "FAIL",name,code if code is not None else "",flush=True)
        if not condition:raise RuntimeError(name)
    def marker(r):return r[2].get("x-cloud02d-code")=="executed"
    def op(c=m,n="o1",rev=0,epoch=None,kind="test.increment",payload=None):
        return {"protocol":1,"scope":c["scope"],"id":n,"epoch":epoch or f["doc"]["epoch"],"baseRevision":rev,"kind":kind,"payload":payload or {"amount":1},"createdAt":int(time.time())*1000}
    def eq(r,s):return r[:2]==s[:2]
    try:
        r=req(method="OPTIONS")
        check("CORS preflight without Function",r[0] in (200,204) and not marker(r) and r[2].get("access-control-allow-origin")==ORIGIN and {"authorization","content-type","x-game-session"}<=set(x.strip().lower() for x in r[2].get("access-control-allow-headers","").split(",")) and "POST" in r[2].get("access-control-allow-methods",""),r[0])
        for name,j in f["bad"].items():
            r=req(jwt=j);check("Gateway rejects "+name,r[0] in (401,403) and not marker(r),r[0])
        r=req(method="GET",path="/v1/rpc");check("GET no bypass",r[0] in (404,405) and not marker(r),r[0])
        r=req(path="/prepare");check("no prepare route",r[0] in (404,405) and not marker(r),r[0])
        r=req(method="GET",path="/.well-known/jwks.json");check("public JWKS only",r[0]==200 and r[1]==json.load(open("jwks.json")) and not marker(r),r[0])
        a,b=req(),req(p)
        check("master/player JWT + game session",a[0]==200 and b[0]==200 and marker(a) and marker(b) and a[2].get("access-control-allow-origin")==ORIGIN and "privateMarker" in a[1]["state"] and b[1]["state"]=={"counter":0},[a[0],b[0]])
        r=req(p,game=m["token"]);check("JWT bound to game session",r[0]==401 and marker(r),r[0])
        r=req(p,scope=m["scope"]);check("foreign actor",r[0]==401 and marker(r),r[0])
        r=req(p,scope={**p["scope"],"campaignId":"other"});check("foreign campaign",r[0]==401 and marker(r),r[0])
        o=op()
        with concurrent.futures.ThreadPoolExecutor(2) as pool:same=list(pool.map(lambda _:req(m,"submit",o),range(2)))
        check("parallel immutable ID",eq(*same) and same[0][0]==200 and same[0][1].get("status")=="applied",[r[0] for r in same])
        check("one increment",req(p)[1]["state"]["counter"]==1)
        check("changed body collision",req(m,"submit",{**o,"createdAt":o["createdAt"]+1})[0]==409)
        # Deliberately discard the response after committed HTTP; new connection receipts/retry.
        o2=op(n="lost",rev=1);r=req(m,"submit",o2);check("commit before simulated response loss",r[0]==200 and r[1]["status"]=="applied");del r
        rr=req(m,"receipt",o2);r=req(m,"submit",o2)
        check("receipt recovery idempotent",rr[1]["receipt"]==r[1] and req(p)[1]["state"]["counter"]==2)
        check("events and resume",req(p,"events",0)[1]["eventCursor"]==2 and req(p,"resume",1)[1]["state"]["counter"]==2)
        check("player write denied",req(p,"submit",op(p,n="player",rev=2))[1]["reason"]=="forbidden")
        time.sleep(10)
        h=op(n="handover",rev=2,kind="test.handover",payload={"sessionId":m2["sessionId"]})
        check("handover",req(m,"submit",h)[1]["status"]=="applied")
        n=req(m2)[1]
        check("old holder fenced",req(m,"submit",op(n="old",rev=3,epoch=n["epoch"]))[1]["reason"]=="forbidden")
        check("stale epoch fenced",req(m2,"submit",op(m2,n="stale",rev=3))[1]["reason"]=="epoch")
        check("new holder writes",req(m2,"submit",op(m2,n="new",rev=3,epoch=n["epoch"]))[1]["status"]=="applied")
        check("cursor reset",req(p,"events",999)[1]["reset"])
        check("revoke",req(m2,"submit",op(m2,n="revoke",rev=4,epoch=n["epoch"],kind="test.revoke",payload={"sessionId":p["sessionId"]}))[1]["status"]=="applied")
        check("revoked session denied despite JWT",req(p)[0]==401)
        final=req(m2)[1];check("final counter/revision",final["state"]["counter"]==3 and final["revision"]==5)
    except Exception as e:
        print("STOP",type(e).__name__,flush=True)
    finally:
        print("SUMMARY",json.dumps({"checks":results,"calls":calls,"rtt_ms":({"min":min(lat),"median":statistics.median(lat),"mean":round(statistics.mean(lat)),"max":max(lat)} if lat else {} )}),flush=True)
    return 0 if len(results)==30 and all(x[1] for x in results) else 1
if __name__=="__main__":
    cmd=sys.argv[1]
    if cmd=="make":make(int(sys.argv[2]))
    elif cmd=="spec":spec(*sys.argv[2:])
    elif cmd=="run":sys.exit(run(sys.argv[2]))
