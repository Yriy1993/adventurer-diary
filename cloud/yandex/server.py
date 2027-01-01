"""CLOUD-02 synthetic-only API. No game state, public session issuer or static keys."""
import base64, hashlib, http.client, json, os, re, secrets, sqlite3, threading, time
from urllib.parse import quote

MAX_BODY = 8192
MAX_DOC = 131072
MAX_RECEIPTS = 128
MAX_EVENTS = 32
MAX_REQUESTS = 400
MAX_SESSIONS = 6
MAX_LINKS = 6
MAX_SECONDS = 600
RATE_WINDOW = 10
RATE_LIMIT = 20
ID = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$")
TOKEN = re.compile(r"^[A-Za-z0-9_-]{43}$")
MAX_SAFE = 9007199254740991

class Fault(Exception):
    def __init__(self, status, code):
        self.status, self.code = status, code

def reject(status, code):
    raise Fault(status, code)

def encode(x):
    return json.dumps(x, sort_keys=True, ensure_ascii=True, separators=(",", ":"), allow_nan=False)

def parse(raw):
    def pairs(items):
        d = {}
        for k, v in items:
            if k in d or k in ("__proto__", "prototype", "constructor"):
                reject(400, "invalid")
            d[k] = v
        return d
    try:
        if not isinstance(raw, str) or len(raw.encode("utf-8")) > MAX_BODY:
            reject(400, "invalid")
        result = json.loads(raw, object_pairs_hook=pairs, parse_constant=lambda _: reject(400, "invalid"))
        if not isinstance(result, dict):
            reject(400, "invalid")
        return result
    except (ValueError, RecursionError, UnicodeError):
        reject(400, "invalid")

def valid_id(x):
    if not isinstance(x, str) or not ID.fullmatch(x):
        reject(400, "invalid")
    return x

def natural(x):
    if type(x) is not int or not 0 <= x <= MAX_SAFE:
        reject(400, "invalid")
    return x

def scope(x):
    if not isinstance(x, dict) or set(x) != {"providerId","accountRef","campaignId","actorId"} or x["providerId"] != "yandex":
        reject(400, "invalid")
    return {"providerId":"yandex", **{k:valid_id(x[k]) for k in ("accountRef","campaignId","actorId")}}

def key(s):
    return encode([s["accountRef"],s["campaignId"]])

def digest(t):
    if not isinstance(t, str) or not TOKEN.fullmatch(t):
        reject(401, "unauthorized")
    return hashlib.sha256(t.encode()).hexdigest()

def validate_op(x):
    if not isinstance(x, dict) or set(x) != {"protocol","scope","id","epoch","baseRevision","kind","payload","createdAt"} or type(x["protocol"]) is not int or x["protocol"] != 1:
        reject(400, "invalid")
    for k in ("id","epoch","kind"):
        valid_id(x[k])
    scope(x["scope"])
    natural(x["baseRevision"]); natural(x["createdAt"])
    # Only bounded synthetic integer or single session-ID payloads accepted.
    p = x["payload"]
    if x["kind"] == "test.increment":
        if not isinstance(p, dict) or set(p) != {"amount"} or type(p["amount"]) is not int or p["amount"] != 1:
            reject(400, "invalid")
    elif x["kind"] in ("test.handover","test.revoke"):
        if not isinstance(p, dict) or set(p) != {"sessionId"}:
            reject(400, "invalid")
        valid_id(p["sessionId"])
    else:
        reject(400, "invalid")
    return x

def fingerprint(op):
    return hashlib.sha256(encode(op).encode()).hexdigest()

def seed(account, campaign, now, lifetime=MAX_SECONDS):
    """Offline fixture/provisioning helper; caller must protect returned credentials.
    No HTTP route calls this. Each identifier/session is independently random."""
    valid_id(account); valid_id(campaign)
    if type(lifetime) is not int or not 1 <= lifetime <= MAX_SECONDS:
        reject(400, "invalid")
    d = {"schema":1,"account":account,"campaign":campaign,"expires":now+lifetime,
         "counter":0,"privateMarker":"synthetic-master-only","revision":0,"cursor":0,
         "epoch":secrets.token_hex(16),"sessions":{},"lease":None,"receipts":{},"events":[],
         "connections":{},"requests":0,"window":-1,"windowCount":0}
    credentials = {}
    for label, actor, role in (("master1","master","master"),("master2","master","master"),("player","player","player")):
        token=secrets.token_urlsafe(32); sid=secrets.token_hex(16); h=digest(token)
        d["sessions"][h]={"id":sid,"actor":actor,"role":role,"expires":now+lifetime,"revoked":False}
        credentials[label]={"token":token,"sessionId":sid,"scope":{"providerId":"yandex","accountRef":account,"campaignId":campaign,"actorId":actor}}
        if label=="master1":
            d["lease"]={"holder":h,"expires":now+lifetime}
    return d, credentials

def authenticated(d, s, h, now):
    if not d or d.get("schema")!=1 or d["account"]!=s["accountRef"] or d["campaign"]!=s["campaignId"]:
        reject(401,"unauthorized")
    r=d["sessions"].get(h)
    if not r or r["revoked"] or now>=r["expires"] or now>=d["expires"] or r["actor"]!=s["actorId"]:
        reject(401,"unauthorized")
    return r

def snapshot(d,s,r):
    state={"counter":d["counter"]}
    if r["role"]=="master":
        state["privateMarker"]=d["privateMarker"]
    return {"scope":s,"epoch":d["epoch"],"revision":d["revision"],"eventCursor":d["cursor"],"state":state}

def events(d,s,r,cursor):
    natural(cursor)
    oldest=d["events"][0]["cursor"] if d["events"] else d["cursor"]+1
    if cursor> d["cursor"] or cursor<oldest-1:
        return {"scope":s,"events":[],"eventCursor":d["cursor"],"reset":True,"snapshot":snapshot(d,s,r)}
    return {"scope":s,"events":[e for e in d["events"] if e["cursor"]>cursor],"eventCursor":d["cursor"],"reset":False}

def append_event(d,kind):
    d["cursor"]+=1
    # Public event contains only synthetic public information (not role, token,
    # receipt, operation body, identities, or master-only marker).
    d["events"].append({"cursor":d["cursor"],"epoch":d["epoch"],"revision":d["revision"],"type":kind,"counter":d["counter"]})
    d["events"]=d["events"][-MAX_EVENTS:]

def find_receipt(d,op):
    k=encode([op["scope"]["actorId"],op["id"]])
    old=d["receipts"].get(k)
    if old and old["digest"]!=fingerprint(op):
        reject(409,"id_collision")
    return k,old["receipt"] if old else None

def apply(d,s,r,h,op,now):
    if op["scope"]!=s:
        reject(403,"forbidden")
    k,old=find_receipt(d,op)
    if old is not None:
        return old
    if len(d["receipts"])>=MAX_RECEIPTS:
        reject(429,"quota")
    reason=None
    if r["role"]!="master" or d["lease"]["holder"]!=h or now>=d["lease"]["expires"]:
        reason="forbidden"
    elif op["epoch"]!=d["epoch"]:
        reason="epoch"
    elif op["baseRevision"]!=d["revision"]:
        reason="revision"
    target=None
    if reason is None and op["kind"]!="test.increment":
        target=next(((k2,v) for k2,v in d["sessions"].items() if v["id"]==op["payload"]["sessionId"]),None)
        if not target or target[1]["revoked"] or now>=target[1]["expires"] or target[0]==h:
            reason="invalid"
        elif op["kind"]=="test.handover" and (target[1]["role"]!="master" or target[1]["actor"]!=r["actor"]):
            reason="forbidden"
    original_epoch=d["epoch"]
    if reason is None:
        d["revision"]+=1
        if op["kind"]=="test.increment":
            d["counter"]+=1
            append_event(d,"test.increment")
        elif op["kind"]=="test.handover":
            d["lease"]={"holder":target[0],"expires":min(d["expires"],target[1]["expires"])}
            # deterministic epoch for retries of a transaction callback, not a credential
            d["epoch"]=hashlib.sha256((original_epoch+fingerprint(op)).encode()).hexdigest()[:32]
            append_event(d,"authority.changed")
        else:
            target[1]["revoked"]=True
            for cid in list(d["connections"]):
                if d["connections"][cid]["session"]==target[0]:
                    del d["connections"][cid]
            append_event(d,"state.changed")
    receipt={"protocol":1,"scope":s,"operationId":op["id"],"operationEpoch":op["epoch"],
             "status":"applied" if reason is None else "rejected","reason":reason,
             # Applied handover receipt belongs to pre-handover epoch, snapshot to new.
             "epoch":original_epoch,"revision":d["revision"]}
    d["receipts"][k]={"digest":fingerprint(op),"receipt":receipt}
    return receipt

def count(d, now):
    if d["requests"]>=MAX_REQUESTS:
        reject(429,"quota")
    window=now//RATE_WINDOW
    if d["window"]!=window:
        d["window"],d["windowCount"]=window,0
    if d["windowCount"]>=RATE_LIMIT:
        reject(429,"quota")
    d["requests"]+=1;d["windowCount"]+=1

def call(d,s,h,action,payload,now,cid=None):
    """Inside one storage transaction. Auth and checks occur against same row."""
    if action=="watch":
        link=d["connections"].get(cid) if d and d.get("connections") else None
        if not link or link["scope"]!=s or now>=link["expires"]:
            reject(401,"unauthorized")
        h=link["session"]
    r=authenticated(d,s,h,now)
    if r.get("requests",0)>=160:reject(429,"quota")
    count(d,now)
    r["requests"]=r.get("requests",0)+1
    # Business errors consume authenticated test quota, but never partial apply.
    try:
        if action in ("state","open","resume"):
            result=snapshot(d,s,r)
            if action=="resume" and payload is not None:
                result["resume"]=events(d,s,r,natural(payload))
            return 200,result
        if action=="health": return 200,{"online":True,"synthetic":True}
        if action=="receipt":
            op=validate_op(payload)
            if op["scope"]!=s: reject(403,"forbidden")
            return 200,{"receipt":find_receipt(d,op)[1]}
        if action=="submit":
            return 200,apply(d,s,r,h,validate_op(payload),now)
        if action=="events":return 200,events(d,s,r,natural(payload))
        if action=="connect":
            for k,v in list(d["connections"].items()):
                if now>=v["expires"] or d["sessions"][v["session"]]["revoked"] or v["session"]==h:
                    del d["connections"][k]
            if cid in d["connections"] or len(d["connections"])>=MAX_LINKS:
                reject(429,"quota")
            d["connections"][cid]={"scope":s,"session":h,"expires":min(d["expires"],r["expires"])}
            return 200,{}
        if action=="watch":
            natural(payload)
            return 200,{"type":"invalidate","scope":s,"epoch":d["epoch"],"eventCursor":d["cursor"],"changed":payload!=d["cursor"]}
        reject(404,"unavailable")
    except Fault as e:
        return e.status,{"error":e.code}

class SQLiteStore:
    """Local reference transaction, NOT YDB validation."""
    def __init__(self,path):
        self.path=path
        with sqlite3.connect(path) as con:
            con.execute("CREATE TABLE IF NOT EXISTS cloud02_campaigns (k TEXT PRIMARY KEY, document TEXT NOT NULL)")
    def insert(self,d):
        with sqlite3.connect(self.path) as con:
            con.execute("INSERT INTO cloud02_campaigns VALUES (?,?)",(encode([d["account"],d["campaign"]]),encode(d)))
    def transact(self,k,fn):
        con=sqlite3.connect(self.path,timeout=5,isolation_level=None)
        try:
            con.execute("BEGIN IMMEDIATE")
            row=con.execute("SELECT document FROM cloud02_campaigns WHERE k=?",(k,)).fetchone()
            d=json.loads(row[0]) if row else None
            result=fn(d)
            if d is not None:
                raw=encode(d)
                if len(raw.encode())>MAX_DOC:reject(429,"quota")
                con.execute("UPDATE cloud02_campaigns SET document=? WHERE k=?",(raw,k))
            con.commit()
            return result
        except BaseException:
            con.rollback();raise
        finally: con.close()

class YDBStore:
    """Prepared YQL, single bounded document per test campaign, serializable RW.
    Runtime service-account metadata; no static secret or auto-schema creation."""
    def __init__(self, endpoint, database, credentials=None, *, connect_timeout=5, fail_fast=True):
        import ydb, ydb.iam
        self.ydb=ydb
        self.driver=ydb.Driver(endpoint=endpoint,database=database,credentials=credentials or ydb.iam.MetadataUrlCredentials())
        # Only the private proof opts into a bounded endpoint-discovery window.
        # No retry of any operation or of an ambiguous transaction outcome.
        try:
            self.driver.wait(fail_fast=fail_fast,timeout=connect_timeout)
            self.pool=ydb.SessionPool(self.driver,size=2)
        except BaseException:
            try:self.driver.stop()
            except Exception:pass
            raise
    def transact(self,k,fn):
        def work(session):
            tx=session.transaction(self.ydb.SerializableReadWrite())
            settings=self.ydb.BaseRequestSettings().with_timeout(3).with_operation_timeout(2)
            sel=session.prepare("DECLARE $k AS Utf8; SELECT document FROM cloud02_campaigns WHERE k=$k;")
            put=session.prepare("DECLARE $k AS Utf8; DECLARE $d AS Utf8; UPDATE cloud02_campaigns SET document=$d WHERE k=$k;")
            try:
                rows=tx.execute(sel,{"$k":k},commit_tx=False,settings=settings)[0].rows
                d=json.loads(rows[0].document) if rows else None
                result=fn(d)
                if d is not None:
                    raw=encode(d)
                    if len(raw.encode())>MAX_DOC:reject(429,"quota")
                    tx.execute(put,{"$k":k,"$d":raw},commit_tx=True,settings=settings)
                else:
                    tx.commit(settings=settings)
                return result
            except BaseException:
                try: tx.rollback(settings=settings)
                except Exception: pass
                raise
        # Retry only bounded SDK transaction failures; operation immutable,
        # receipt stored in same transaction. An unknown commit is safe to query.
        return self.pool.retry_operation_sync(work,retry_settings=self.ydb.RetrySettings(max_retries=2))
    def insert(self,d):
        def work(session):
            q=session.prepare("DECLARE $k AS Utf8; DECLARE $d AS Utf8; INSERT INTO cloud02_campaigns (k,document) VALUES ($k,$d);")
            tx=session.transaction(self.ydb.SerializableReadWrite())
            return tx.execute(q,{"$k":encode([d["account"],d["campaign"]]),"$d":encode(d)},commit_tx=True)
        return self.pool.retry_operation_sync(work,retry_settings=self.ydb.RetrySettings(max_retries=1))

def response(status,data,headers=None):
    h={"Content-Type":"application/json","Cache-Control":"no-store","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff"}
    h.update(headers or {})
    return {"statusCode":status,"headers":h,"body":encode(data),"isBase64Encoded":False}

class YandexNotifier:
    """Optional post-commit best-effort wake only. Disabled until explicit role grant.
    Fixed destination, no redirects and no token in logs/URLs. No private data."""
    def __call__(self, targets):
        meta=http.client.HTTPConnection("169.254.169.254",timeout=1)
        try:
            meta.request("GET","/computeMetadata/v1/instance/service-accounts/default/token",headers={"Metadata-Flavor":"Google"})
            result=meta.getresponse()
            if result.status!=200:return
            token=json.loads(result.read(8192))["access_token"]
        finally:meta.close()
        body=encode({"data":base64.b64encode(b'{"type":"wake"}').decode(),"type":"TEXT"})
        for cid in targets[:MAX_LINKS]:
            if len(cid)>50:continue
            conn=http.client.HTTPSConnection("apigateway-connections.api.cloud.yandex.net",timeout=1)
            try:
                conn.request("POST","/apigateways/websocket/v1/connections/"+quote(cid,safe="")+":send",body,
                    {"Authorization":"Bearer "+token,"Content-Type":"application/json"})
                conn.getresponse().read(1024)
            except Exception:pass
            finally:conn.close()

def dispatch(event,store,now,window_end,origin=None,notifier=None,clock=None):
    """Only private Gateway invocation, trusted requestContext from Gateway.
    No cookies, no credentials in URL, browser Origin explicitly allowlisted."""
    current=clock or (lambda:now)
    def checked_now():
        t=current()
        if t>=window_end:reject(503,"unavailable")
        return t
    headers={k.lower():v for k,v in (event.get("headers") or {}).items() if isinstance(v,str)}
    request_origin=headers.get("origin")
    cors={"Access-Control-Allow-Origin":origin,"Vary":"Origin"} if origin and request_origin==origin else {}
    try:
        if not isinstance(window_end,int) or now>=window_end or window_end-now>MAX_SECONDS:
            reject(503,"unavailable")
        if request_origin and request_origin!=origin: reject(403,"forbidden")
        path=event.get("path"); method=event.get("httpMethod")
        ctx=event.get("requestContext") or {}; kind=ctx.get("eventType")
        if kind:
            if path!="/v1/ws": reject(404,"unavailable")
            cid=ctx.get("connectionId")
            if not isinstance(cid,str) or not 1<=len(cid)<=256:reject(400,"invalid")
            if kind=="DISCONNECT":
                # Bindings expire with the test/session; no untrusted scope write.
                return response(200,{},cors)
            if kind=="CONNECT":
                q=event.get("queryStringParameters") or {}
                s=scope({"providerId":"yandex","accountRef":q.get("account"),"campaignId":q.get("campaign"),"actorId":q.get("actor")})
                offered=[v.strip() for v in headers.get("sec-websocket-protocol","").split(",")]
                tokens=[v[2:] for v in offered if v.startswith("s.")]
                if "anb-v1" not in offered or len(tokens)!=1:reject(401,"unauthorized")
                h=digest(tokens[0])
                status,data=store.transact(key(s),lambda d:call(d,s,h,"connect",None,checked_now(),cid))
                return response(status,data,{**cors,**({"Sec-WebSocket-Protocol":"anb-v1"} if status==200 else {})})
            if kind=="MESSAGE":
                if event.get("isBase64Encoded"):reject(400,"invalid")
                b=parse(event.get("body"));s=scope(b.get("scope"))
                if set(b)!={"scope","cursor"}:reject(400,"invalid")
                status,data=store.transact(key(s),lambda d:call(d,s,None,"watch",b["cursor"],checked_now(),cid))
                return response(status,data,cors)
            reject(400,"invalid")
        if path!="/v1/rpc":reject(404,"unavailable")
        if method=="OPTIONS":
            if not cors:reject(403,"forbidden")
            return response(204,{}, {**cors,"Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"Authorization, Content-Type","Access-Control-Max-Age":"60"})
        if method!="POST" or event.get("isBase64Encoded"):reject(400,"invalid")
        token=headers.get("authorization","")
        if not token.startswith("Bearer "):reject(401,"unauthorized")
        h=digest(token[7:]);b=parse(event.get("body"))
        if set(b)!={"scope","action","payload"}:reject(400,"invalid")
        s=scope(b["scope"]);action=b["action"]
        if action not in ("health","state","open","resume","events","receipt","submit"):reject(404,"unavailable")
        def transaction(d):
            before=d["revision"] if d else None
            tx_now=checked_now()
            result=call(d,s,h,action,b["payload"],tx_now)
            targets=[]
            if action=="submit" and d and d["revision"]!=before:
                targets=[cid for cid,link in d["connections"].items()
                         if tx_now<link["expires"] and not d["sessions"][link["session"]]["revoked"]]
            return (*result,targets)
        status,data,targets=store.transact(key(s),transaction)
        # Notification is never inside a retryable DB callback. A lost
        # notification is recovered through watch/resume, not a second write.
        if notifier and targets:
            try: notifier(targets)
            except Exception:pass
        return response(status,data,cors)
    except Fault as e:return response(e.status,{"error":e.code},cors)
    except Exception:return response(503,{"error":"storage"},cors)

_store=None
_lock=threading.Lock()
def handler(event,context):
    # Fail closed before any YDB access unless explicitly enabled for a short test.
    global _store
    try:
        now=int(time.time());until=int(os.environ.get("CLOUD02_UNTIL","0"))
        if os.environ.get("CLOUD02_ENABLED")!="1" or not now<until<=now+MAX_SECONDS:
            return response(503,{"error":"unavailable"})
        with _lock:
            if _store is None:
                _store=YDBStore(os.environ["CLOUD02_YDB_ENDPOINT"],os.environ["CLOUD02_YDB_DATABASE"])
        return dispatch(event,_store,now,until,os.environ.get("CLOUD02_ORIGIN"),YandexNotifier() if os.environ.get("CLOUD02_PUSH_ENABLED")=="1" else None,lambda:int(time.time()))
    except Exception:return response(503,{"error":"storage"})
