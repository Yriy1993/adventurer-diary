"""CLOUD-04B draft for one isolated IAM-only Function. Not a deployed handler.
No HTTP routes, no auto-provisioning, no user-supplied scope/data. Local rehearsal
uses the existing recording adapter; only explicit handler invocation uses YDB.
"""
import json
import os
import secrets
import statistics
import tempfile
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from bootstrap import BootstrapService, Profile, SigningKeys, TrustedProfiles, GAME_AUD, GAME_SCOPE
from compact_service import CompactService
from compact_store import NativeCompactStore, TABLES, UnknownCommit, Transaction, name
from server import YDBStore, SQLiteStore, call, digest, encode, key, seed

ACCOUNT = "cloud04b-check"
COMPARE = "cloud04b-compare"
CAMPAIGN = "synthetic"


def latency(values):
    return {"count": len(values), "min_ms": round(min(values), 2),
            "median_ms": round(statistics.median(values), 2),
            "mean_ms": round(statistics.mean(values), 2),
            "max_ms": round(max(values), 2)}


class ObservedStore:
    """Observe successful transactions only; no row values in output.
    Inject failure inside the real transaction or discard a known commit reply.
    Neither injection simulates an observed network failure.
    """
    def __init__(self, base, guard):
        self.base, self.guard = base, guard
        self.metrics = []
        self.executions = 0
        self.lock = threading.Lock()
        self.rollback_tag = self.lost_tag = None

    def transact(self, fn, readonly=False, tag=""):
        self.guard()
        def work(tx):
            result = fn(tx)
            if self.rollback_tag == tag:
                self.rollback_tag = None
                raise RuntimeError("intentional rollback after writes")
            return result, list(tx.metrics), tx.executions
        out, metrics, executions = self.base.transact(work, readonly=readonly, tag=tag)
        with self.lock:
            self.metrics.extend(metrics)
            self.executions += executions
        if self.lost_tag == tag:
            self.lost_tag = None
            raise UnknownCommit()
        return out


class Fixture:
    """Synthetic logical clock goes forward between groups; wall deadline separate."""
    def __init__(self, store, account, guard):
        self.now = 10000
        self.guard, self.account, self.calls = guard, account, 0
        self.lock = threading.Lock()
        self.store = ObservedStore(store, guard)
        self.service = CompactService(self.store, account, secrets.token_bytes(32), self.now+600, lambda: self.now)
        self.service.initialize_fixture()
        self.keys = SigningKeys()
        self.profile = Profile(account, account, "https://cloud04b.invalid")
        self.boot = BootstrapService(self.service, self.profile, self.keys)
        self.master = self.boot.private_master_fixture(CAMPAIGN, "Synthetic")
        self.directory = TrustedProfiles()
        self.directory.add_verified(self.profile, self.keys.jwks(self.now))

    def advance(self):
        self.now += 10

    def invoke(self, action, body, jwt, token=None):
        self.guard()
        with self.lock:
            self.calls += 1
            if self.calls > 120:
                raise RuntimeError("bounded invocation budget")
        return self.boot.invoke(action, encode(body), jwt, token)

    def game(self, action, cred=None, **body):
        c = cred or self.master
        jwt = self.keys.sign(self.profile, GAME_AUD, GAME_SCOPE, digest(c["token"]), self.now, self.now+30)
        return self.invoke(action, {"scope": c["scope"], **body}, jwt, c["token"])

    def invite(self):
        status, issued = self.game("issue", epoch=self.master["epoch"])
        if status != 200: raise RuntimeError("issue failed")
        return issued, self.directory.decode(issued["envelope"], self.now)

    def preview(self, route):
        proof = secrets.token_urlsafe(32)
        status, preview = self.invoke("preview", {"code":route["code"], "proof":proof}, route["bootstrapJwt"])
        if status != 200: raise RuntimeError("preview failed")
        return {"code":route["code"], "proof":proof, "ticket":preview["ticket"], "confirm":True}

    def join(self, route, body):
        return self.invoke("join", body, route["bootstrapJwt"])

    def op(self, opid, rev=0, epoch=None):
        return {"protocol":1, "scope":self.master["scope"], "id":opid,
                "epoch":epoch or self.master["epoch"], "baseRevision":rev, "kind":"test.increment",
                "payload":{"amount":1}, "createdAt":self.now}


def bounded_same(fn):
    """Retry only the exact immutable claim/operation after 503, at most twice."""
    result = fn()
    for _ in range(2):
        if result[0] != 503: break
        result = fn()
    return result


def race(a, b):
    ready = threading.Barrier(2)
    def run(fn):
        ready.wait(timeout=5)
        return bounded_same(fn)
    with ThreadPoolExecutor(max_workers=2) as pool:
        x, y = pool.submit(run, a), pool.submit(run, b)
        return x.result(), y.result()


def readback(store, account):
    def work(tx):
        p = tx.get("projection", (account,CAMPAIGN))
        c = tx.get("control", (account,))
        n = tx.get("op_count", (account,CAMPAIGN))
        if not (p and c and n): raise RuntimeError("fixture absent")
        return {"counter":p["counter"],"revision":p["revision"],"cursor":p["cursor"],
                "receipts":n["receipt_count"],"stopped":c["stopped"]}
    return store.transact(work, readonly=True, tag="independent_readback")


def checks(base, guard):
    f = Fixture(base, ACCOUNT, guard)
    passed = []
    def check(label, assertion):
        if not assertion: raise RuntimeError(label)
        passed.append(label)
    try:
        # Distinct and same claimants tested with independent concurrent calls.
        _, route = f.invite()
        a, b = f.preview(route), f.preview(route)
        x, y = race(lambda:f.join(route,a), lambda:f.join(route,b))
        check("one distinct claimant", sorted((x[0],y[0])) == [200,401])
        p = (x if x[0]==200 else y)[1]
        f.advance()
        i, route = f.invite()
        body = f.preview(route)
        x, y = race(lambda:f.join(route,body), lambda:f.join(route,body))
        check("same claimant stable bearer", x[0]==y[0]==200 and x[1]["token"]==y[1]["token"] and x[1]["sessionId"]==y[1]["sessionId"])
        q=x[1]
        check("independent sessions", p["sessionId"]!=q["sessionId"] and f.game("verify",p)[0]==200 and f.game("verify",q)[0]==200)
        check("JWT invalid denied", f.invoke("verify",{"scope":p["scope"]},"invalid",p["token"])[0]==401)
        check("foreign scope denied", f.invoke("verify",{"scope":q["scope"]},p["gameJwt"],p["token"])[0]==401)
        f.advance()
        op=f.op("same")
        x,y=race(lambda:f.game("submit",payload=op),lambda:f.game("submit",payload=op))
        check("same operation atomic", x==y and x[0]==200 and x[1]["status"]=="applied")
        check("collision denied",f.game("submit",payload={**op,"createdAt":op["createdAt"]+1})[0]==409)
        check("receipt equals original",f.game("receipt",payload=op)[1]["receipt"]==x[1])
        a,b=f.op("distinct-a",1),f.op("distinct-b",1)
        x,y=race(lambda:f.game("submit",payload=a),lambda:f.game("submit",payload=b))
        check("concurrent revision conflict",x[0]==y[0]==200 and sorted((x[1]["status"],y[1]["status"]))==["applied","rejected"])
        f.advance()
        before=readback(base,ACCOUNT)
        rollback=f.op("rollback",2)
        f.store.rollback_tag="submit"
        check("rollback reported",f.game("submit",payload=rollback)[0]==503)
        check("rollback no partial rows",readback(base,ACCOUNT)==before and f.game("receipt",payload=rollback)[1]["receipt"] is None)
        lost=f.op("lost",2)
        f.store.lost_tag="submit"
        check("simulated lost known commit response",f.game("submit",payload=lost)==(503,{"error":"unknown_commit"}))
        receipt=f.game("receipt",payload=lost)[1]["receipt"]
        check("recovered same receipt",receipt["status"]=="applied" and f.game("submit",payload=lost)==(200,receipt))
        check("idempotent counter",readback(base,ACCOUNT)=={"counter":3,"revision":3,"cursor":3,"receipts":4,"stopped":0})
        f.store.metrics.clear()
        check("read visibility",f.game("state",p,payload=None)[1]["state"]=={"counter":3} and "privateMarker" in f.game("state",payload=None)[1]["state"])
        check("read receipt/events",f.game("receipt",payload=lost)[0]==200 and f.game("events",p,payload=0)[0]==200)
        check("only admission writes during read",[m[0] for m in f.store.metrics if m[1]!="read"]==["budget"]*4)
        f.advance()
        check("revoked invite session",f.game("revoke_invite",epoch=f.master["epoch"],inviteId=i["inviteId"])[0]==200 and f.game("verify",q)[0]==401)
        check("private revoke",f.service.emergency_revoke(ACCOUNT,CAMPAIGN,p["sessionId"]) and f.game("verify",p)[0]==401)
        def fence(tx):
            tx.update("authority",(ACCOUNT,CAMPAIGN),{"epoch":"fenced","lease_holder":"other"})
        base.transact(fence,tag="synthetic_trusted_fence")
        check("fenced authority",f.game("submit",payload=f.op("fenced",3))[1]["reason"]=="forbidden")
        f.service.emergency_stop()
        check("private persistent stop",f.game("verify")[0]==503 and readback(base,ACCOUNT)["stopped"]==1)
        return {"passed":passed,"calls":f.calls,"persisted":readback(base,ACCOUNT)}
    except Exception as exc:
        # Report only test label or exception class, never credentials/raw errors.
        return {"passed":passed,"calls":f.calls,"failed_type":type(exc).__name__}


def compare(base, legacy, guard):
    f=Fixture(base, COMPARE, guard)
    _, route=f.invite()
    status,p=f.join(route,f.preview(route))
    if status!=200:raise RuntimeError("comparison join")
    m=f.master
    old,_=seed(COMPARE,CAMPAIGN,f.now)
    old["epoch"]=m["epoch"]
    old["sessions"]={digest(c["token"]):{"id":c["sessionId"],"actor":c["scope"]["actorId"],"role":c["role"],"expires":c["expiresAt"],"revoked":False} for c in (m,p)}
    old["lease"]={"holder":digest(m["token"]),"expires":m["expiresAt"]}
    legacy.insert(old)
    f.store.metrics.clear()
    f.store.executions=0
    timings={"old":[],"compact":[]}
    windows={}
    work=[]
    for n in range(10):
        f.advance()
        op=f.op("operation-"+str(n),n)
        for action,c,payload in (("submit",m,op),("receipt",m,op),("state",m,None),("state",p,None),("events",m,n),("events",p,n)):
            work.append((f.now,action,c,payload))
    # Separate measurement windows: same logical timestamps and same requests;
    # no extra business calls during the 20-second gap on live Function.
    old_results=[]
    windows["old"]={"from":time.time()}
    for logical,action,c,payload in work:
        guard()
        t=time.monotonic()
        old_results.append(legacy.transact(key(c["scope"]),lambda d:call(d,c["scope"],digest(c["token"]),action,payload,logical)))
        timings["old"].append((time.monotonic()-t)*1000)
    windows["old"]["to"]=time.time()
    if isinstance(legacy,YDBStore):
        for _ in range(20):
            guard()
            time.sleep(1)
    windows["compact"]={"from":time.time()}
    count=0
    f.now=10000
    for (logical,action,c,payload),a in zip(work,old_results):
        guard()
        f.now=logical
        t=time.monotonic()
        b=f.game(action,c,payload=payload)
        timings["compact"].append((time.monotonic()-t)*1000)
        if a!=b or a[0]!=200:raise RuntimeError("comparison mismatch")
        count+=1
    windows["compact"]["to"]=time.time()
    return {"same_responses":count,"old_calls":count,"compact_calls_including_setup":f.calls,
            "latency":{k:latency(v) for k,v in timings.items()},
            "measurement_windows_epoch_seconds":windows,
            "compact_successful_statements":len(f.store.metrics),
            "compact_sdk_executes":f.store.executions,
            "native_ru":None,"native_function_gbh":None}


def schema_statements():
    source=Path(__file__).with_name("compact_schema.yql").read_text()
    # The source header comment contains a semicolon; never split that comment.
    source="\n".join(line for line in source.splitlines() if not line.lstrip().startswith("--"))
    statements=[x.strip()+";" for x in source.split(";") if x.strip()]
    if len(statements)!=len(TABLES) or any(not x.startswith("CREATE TABLE cloud04a_") for x in statements):
        raise RuntimeError("unexpected schema source")
    return statements+["CREATE TABLE cloud02_campaigns (k Utf8 NOT NULL, document Utf8 NOT NULL, PRIMARY KEY (k));"]


def summarize_plan(plan):
    """Report only structured operator/access kinds and known table suffixes,
    not raw plans, literal query parameters, private paths or credentials.
    """
    parsed=json.loads(plan)
    types=set(); accesses=[]
    known={"TableFullScan","TableRangeScan","TablePointLookup","TableLookup","Lookup","Scan","RangeScan","FullScan","PointLookup","MultiLookup"}
    def walk(v):
        if isinstance(v,list):
            for x in v:walk(x)
        elif isinstance(v,dict):
            for k,x in v.items():
                if k in ("Node Type","Name","type","Type") and isinstance(x,str) and x in known:
                    types.add(x)
                walk(x)
            if isinstance(v.get("name"),str) and isinstance(v.get("reads"),list):
                name=v["name"].rsplit("/",1)[-1]
                if name in {"cloud04a_"+x for x in TABLES}:
                    for r in v["reads"]:
                        typ=r.get("type") if isinstance(r,dict) else None
                        if isinstance(typ,str) and typ in known:
                            accesses.append({"table":name,"type":typ})
    walk(parsed)
    return {"returned":bool(plan),"operator_types":sorted(types),"table_accesses":accesses}


def explain_plan_probes(session,settings,guard):
    queries=[]
    tx=Transaction(lambda q,p:queries.append(q) or [],native=True,readonly=True,
                   execute_many=lambda q,p:queries.append(q) or [[],[]])
    tx.get("projection",(ACCOUNT,CAMPAIGN))
    tx.event_range(ACCOUNT,CAMPAIGN,0,1)
    tx.get_many((("control",(ACCOUNT,)),("budget",(ACCOUNT,))))
    tx.get_many((("authority",(ACCOUNT,CAMPAIGN)),("session",(ACCOUNT,CAMPAIGN,"synthetic"))))
    result={}
    for label,q in zip(("projection_point","event_range","admission_batch","auth_batch"),queries):
        guard()
        try:
            plan=session.explain(q,settings=settings).query_plan
            result[label]=summarize_plan(plan)
        except Exception as exc:
            result[label]={"error_type":type(exc).__name__}
    return result


def handler(event, context):
    """Only for explicitly reviewed deployment in a fresh temporary database.
    SDK credentials from Function service account; immutable modes, no caller data.
    Separate invocations prepare/check/compare/readback, never automatically repeated.
    """
    now=int(time.time())
    until=int(os.environ.get("CLOUD04B_UNTIL","0"))
    db=os.environ.get("CLOUD04B_DATABASE","")
    endpoint=os.environ.get("CLOUD04B_ENDPOINT","")
    db_id=os.environ.get("CLOUD04B_TEMP_DB_ID","")
    if (os.environ.get("CLOUD04B_ENABLED")!="1" or not now<until<=now+600
        or not db_id or not db.endswith("/"+db_id) or not endpoint.startswith("grpcs://")):
        return {"error":"disabled or isolated DB not matched"}
    if not isinstance(event,dict) or set(event)!={"action"} or event["action"] not in ("prepare","checks","compare","readback"):
        return {"error":"invalid private invocation"}
    def guard():
        if time.time()>=until:raise RuntimeError("wall-clock deadline")
    store=None
    try:
        store=YDBStore(endpoint,db,connect_timeout=10,fail_fast=False)
        native=NativeCompactStore(store.pool,batch=True)
        if event["action"]=="prepare":
            settings=store.ydb.BaseRequestSettings().with_timeout(5).with_operation_timeout(4)
            schemas=schema_statements()
            def prepare(session):
                for stmt in schemas:
                    guard()
                    session.execute_scheme(stmt,settings=settings)
                keys_ok=[]
                for table,spec in TABLES.items():
                    guard()
                    d=session.describe_table(db+"/"+name(table),settings=settings)
                    keys_ok.append(list(d.primary_key)==list(spec.keys))
                return {"schema_count":len(schemas),"compact_pk_match":sum(keys_ok),"expected":len(TABLES),
                        "explain_indicators":explain_plan_probes(session,settings,guard)}
            return store.pool.retry_operation_sync(prepare,retry_settings=store.ydb.RetrySettings(max_retries=0))
        if event["action"]=="checks":return checks(native,guard)
        if event["action"]=="compare":return compare(native,store,guard)
        return {"checks":readback(native,ACCOUNT),"compare":readback(native,COMPARE)}
    except Exception as exc:
        return {"error_type":type(exc).__name__}
    finally:
        if store:
            try: store.pool.stop()
            except Exception: pass
            try: store.driver.stop()
            except Exception: pass


def rehearse():
    """No network. SQLite translates YQL through existing SDK recorder."""
    from test_compact import Recorder
    with tempfile.TemporaryDirectory() as tmp:
        path=str(Path(tmp)/"compact.sqlite")
        guard=lambda:None
        results=checks(NativeCompactStore(Recorder(path),batch=True),guard)
        comparison=compare(NativeCompactStore(Recorder(path),batch=True),SQLiteStore(str(Path(tmp)/"old.sqlite")),guard)
        separate=NativeCompactStore(Recorder(path),batch=True)
        reread={"checks":readback(separate,ACCOUNT),"compare":readback(separate,COMPARE)}
        assert "failed_type" not in results and len(results["passed"])==21,results
        assert comparison["same_responses"]==60 and comparison["compact_sdk_executes"]==340,comparison
        assert reread["checks"]==results["persisted"] and reread["compare"]["counter"]==10
        assert len(schema_statements())==13
        assert handler({"action":"prepare"},None)=={"error":"disabled or isolated DB not matched"}
        return {"mode":"local recording (NOT native YDB)","checks":results,"comparison":comparison,"readback":reread}

if __name__=="__main__":
    print(json.dumps(rehearse(),indent=2,sort_keys=True))
