"""CLOUD-04B draft for one isolated IAM-only Function. Not a deployed handler.
No HTTP routes, no auto-provisioning, no user-supplied scope/data. Local rehearsal
uses the existing recording adapter; only explicit handler invocation uses YDB.
"""
import json
import math
import os
import secrets
import statistics
import tempfile
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from bootstrap import BootstrapService, Profile, SigningKeys, TrustedProfiles, PublicVerifier, GAME_AUD, GAME_SCOPE
from compact_service import CompactService
from compact_store import NativeCompactStore, TABLES, UnknownCommit, Transaction, name
from server import YDBStore, SQLiteStore, call, digest, encode, key, seed

ACCOUNT = "cloud04b-check"
COMPARE = "cloud04b-compare"
COMPARE_BATCH = "cloud04c-compare"
CAMPAIGN = "synthetic"


def latency(values):
    return {"count": len(values), "min_ms": round(min(values), 2),
            "median_ms": round(statistics.median(values), 2),
            "p50_ms": round(statistics.median(values), 2),
            "p95_ms": round(sorted(values)[math.ceil(.95*len(values))-1], 2),
            "first_ms": round(values[0], 2),
            "remaining_mean_ms": round(statistics.mean(values[1:]), 2) if len(values)>1 else None,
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


def old_readback(store):
    k=encode([COMPARE,CAMPAIGN])
    if not isinstance(store,YDBStore):
        import sqlite3
        with sqlite3.connect(store.path) as con:
            row=con.execute("SELECT document FROM cloud02_campaigns WHERE k=?",(k,)).fetchone()
            d=json.loads(row[0])
    else:
        def work(session):
            settings=store.ydb.BaseRequestSettings().with_timeout(3).with_operation_timeout(2)
            query=session.prepare("DECLARE $k AS Utf8; SELECT document FROM cloud02_campaigns WHERE k=$k;",settings=settings)
            rows=session.transaction(store.ydb.SerializableReadWrite()).execute(query,{"$k":k},commit_tx=True,settings=settings)[0].rows
            return json.loads(rows[0].document)
        d=store.pool.retry_operation_sync(work,retry_settings=store.ydb.RetrySettings(max_retries=0))
    return {"counter":d["counter"],"revision":d["revision"],"cursor":d["cursor"],"receipts":len(d["receipts"])}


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


def metrics_summary(metrics, executions):
    reads=[m for m in metrics if m[1]=="read"]
    writes=[m for m in metrics if m[1]!="read"]
    return {"read_statements":len(reads),"write_statements":len(writes),
            "logical_statements":len(metrics),"sdk_executes":executions,
            "read_value_bytes":sum(m[3] for m in reads),
            "write_value_bytes":sum(m[3] for m in writes)}


def align(result, fixture, cred, scope, epoch):
    """Normalize only independently validated generated scope and epoch.
    All other fields, including privacy markers and revisions, compare literally."""
    def walk(v):
        if isinstance(v,list):return [walk(x) for x in v]
        if not isinstance(v,dict):return v
        out={}
        for k,x in v.items():
            if k=="scope":
                if x!=cred["scope"]:raise RuntimeError("comparison response scope")
                out[k]=scope
            elif k in ("epoch","operationEpoch"):
                if x!=fixture.master["epoch"]:raise RuntimeError("comparison response epoch")
                out[k]=epoch
            else:out[k]=walk(x)
        return out
    return result[0],walk(result[1])


class ObservedLegacy(YDBStore):
    """Private proof instrumentation, matching legacy SQL, not production change.
    One attempt; count tx.execute calls, not prepares or commit/rollback RPCs."""
    def transact(self,k,fn):
        from server import MAX_DOC, reject
        def work(session):
            tx=session.transaction(self.ydb.SerializableReadWrite())
            settings=self.ydb.BaseRequestSettings().with_timeout(3).with_operation_timeout(2)
            sel=session.prepare("DECLARE $k AS Utf8; SELECT document FROM cloud02_campaigns WHERE k=$k;",settings=settings)
            put=session.prepare("DECLARE $k AS Utf8; DECLARE $d AS Utf8; UPDATE cloud02_campaigns SET document=$d WHERE k=$k;",settings=settings)
            try:
                self.executions+=1
                rows=tx.execute(sel,{"$k":k},commit_tx=False,settings=settings)[0].rows
                d=json.loads(rows[0].document) if rows else None
                result=fn(d)
                if d is not None:
                    raw=encode(d)
                    if len(raw.encode())>MAX_DOC:reject(429,"quota")
                    self.executions+=1
                    tx.execute(put,{"$k":k,"$d":raw},commit_tx=True,settings=settings)
                else:tx.commit(settings=settings)
                return result
            except BaseException:
                try:tx.rollback(settings=settings)
                except Exception:pass
                raise
        return self.pool.retry_operation_sync(work,retry_settings=self.ydb.RetrySettings(max_retries=0))


def compare(sequential, batched, legacy, guard):
    f=Fixture(sequential, COMPARE, guard)
    b=Fixture(batched, COMPARE_BATCH, guard)
    def join(f):
        _,route=f.invite()
        status,p=f.join(route,f.preview(route))
        if status!=200:raise RuntimeError("comparison join")
        return {"master":f.master,"player":p}
    fc=join(f); bc=join(b)
    m=f.master; p=fc["player"]
    old,_=seed(COMPARE,CAMPAIGN,f.now)
    old["epoch"]=m["epoch"]
    old["sessions"]={digest(c["token"]):{"id":c["sessionId"],"actor":c["scope"]["actorId"],"role":c["role"],"expires":c["expiresAt"],"revoked":False} for c in (m,p)}
    old["lease"]={"holder":digest(m["token"]),"expires":m["expiresAt"]}
    legacy.insert(old)
    for fixture in (f,b):
        fixture.store.metrics.clear();fixture.store.executions=0
    if isinstance(legacy,ObservedLegacy):legacy.executions=0
    timings={k:[] for k in ("old","sequential","batched")}
    windows={}; old_metrics=[]; old_results=[]
    for mode in timings:
        if mode!="old" and isinstance(legacy,YDBStore):
            for _ in range(10):guard();time.sleep(1)
        windows[mode]={"from":time.time()}
        fixture=f if mode!="batched" else b
        credentials=fc if mode!="batched" else bc
        fixture.now=10000; count=0
        for n in range(10):
            fixture.advance()
            op=fixture.op("operation-"+str(n),n)
            for action,role,payload in (("submit","master",op),("receipt","master",op),("state","master",None),("state","player",None),("events","master",n),("events","player",n)):
                guard()
                c=credentials[role]; t=time.monotonic()
                if mode=="old":
                    jwt=f.keys.sign(f.profile,GAME_AUD,GAME_SCOPE,digest(c["token"]),f.now,f.now+30)
                    PublicVerifier(f.profile,f.keys.jwks(f.now)).verify(jwt,GAME_AUD,GAME_SCOPE,digest(c["token"]),f.now)
                    k=key(c["scope"])
                    def legacy_call(d):
                        old_metrics.append(("document","read",1,len(k.encode())+len(encode(d).encode())))
                        result=call(d,c["scope"],digest(c["token"]),action,payload,f.now)
                        old_metrics.append(("document","write",1,len(k.encode())+len(encode(d).encode())))
                        return result
                    r=legacy.transact(k,legacy_call)
                    old_results.append(r)
                else:r=fixture.game(action,c,payload=payload)
                timings[mode].append((time.monotonic()-t)*1000)
                canonical=align(r,fixture,c,fc[role]["scope"],f.master["epoch"])
                if canonical!=old_results[count] or r[0]!=200:raise RuntimeError("comparison mismatch "+mode)
                count+=1
        windows[mode]["to"]=time.time()
    stats={"old":metrics_summary(old_metrics,legacy.executions if isinstance(legacy,ObservedLegacy) else None),
           "sequential":metrics_summary(f.store.metrics,f.store.executions),
           "batched":metrics_summary(b.store.metrics,b.store.executions)}
    return {"same_responses":count,"old_calls":count,"compact_calls_including_setup":f.calls,
            "batch_calls_including_setup":b.calls,"latency":{k:latency(v) for k,v in timings.items()},
            "measurement_windows_epoch_seconds":windows,"models":stats,
            "compact_successful_statements":len(b.store.metrics),"compact_sdk_executes":b.store.executions,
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
    stage="driver_discovery"
    started=time.monotonic()
    try:
        store=ObservedLegacy(endpoint,db,connect_timeout=10,fail_fast=False)
        native=NativeCompactStore(store.pool,batch=True)
        sequential=NativeCompactStore(store.pool,batch=False)
        discovery_ms=round((time.monotonic()-started)*1000,2)
        if event["action"]=="prepare":
            settings=store.ydb.BaseRequestSettings().with_timeout(5).with_operation_timeout(4)
            schemas=schema_statements()
            def prepare(session):
                nonlocal stage
                stage="select1"
                t=time.monotonic()
                rows=session.transaction(store.ydb.SerializableReadWrite()).execute("SELECT 1 AS ready;",commit_tx=True,settings=settings)[0].rows
                if len(rows)!=1 or rows[0].ready!=1:raise RuntimeError("SELECT 1 mismatch")
                select_ms=round((time.monotonic()-t)*1000,2)
                stage="ddl"
                for stmt in schemas:
                    guard()
                    session.execute_scheme(stmt,settings=settings)
                stage="describe"
                keys_ok=[]
                for table,spec in TABLES.items():
                    guard()
                    d=session.describe_table(db+"/"+name(table),settings=settings)
                    keys_ok.append(list(d.primary_key)==list(spec.keys))
                stage="explain"
                return {"select1":1,"discovery_ms":discovery_ms,"select1_ms":select_ms,"schema_count":len(schemas),"compact_pk_match":sum(keys_ok),"expected":len(TABLES),
                        "explain_indicators":explain_plan_probes(session,settings,guard)}
            stage="session_acquisition"
            return store.pool.retry_operation_sync(prepare,retry_settings=store.ydb.RetrySettings(max_retries=0))
        stage=event["action"]
        if stage=="checks":return checks(native,guard)
        if stage=="compare":return compare(sequential,native,store,guard)
        return {"checks":readback(native,ACCOUNT),"compare":readback(sequential,COMPARE),"batch":readback(native,COMPARE_BATCH),"old":old_readback(store)}
    except Exception as exc:
        return {"error_type":type(exc).__name__,"stage":stage,"elapsed_ms":round((time.monotonic()-started)*1000,2)}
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
        legacy=SQLiteStore(str(Path(tmp)/"old.sqlite"))
        comparison=compare(NativeCompactStore(Recorder(path),batch=False),NativeCompactStore(Recorder(path),batch=True),legacy,guard)
        separate=NativeCompactStore(Recorder(path),batch=True)
        reread={"checks":readback(separate,ACCOUNT),"compare":readback(separate,COMPARE),"batch":readback(separate,COMPARE_BATCH),"old":old_readback(legacy)}
        assert "failed_type" not in results and len(results["passed"])==21,results
        assert comparison["same_responses"]==60 and comparison["compact_sdk_executes"]==340 and comparison["models"]["sequential"]["sdk_executes"]==500,comparison
        assert reread["checks"]==results["persisted"] and reread["compare"]==reread["batch"] and reread["compare"]["counter"]==10
        assert reread["old"]=={k:v for k,v in reread["compare"].items() if k!="stopped"}
        assert len(schema_statements())==13
        assert handler({"action":"prepare"},None)=={"error":"disabled or isolated DB not matched"}
        return {"mode":"local recording (NOT native YDB)","checks":results,"comparison":comparison,"readback":reread}

if __name__=="__main__":
    print(json.dumps(rehearse(),indent=2,sort_keys=True))
