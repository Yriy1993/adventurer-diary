"""CLOUD-04D: bounded IAM-only synthetic comparison; no public/game entrypoint.

Deterministic private fixture from ephemeral per-stand seed; no credentials in
results. Same two sessions, epoch, workload and logical clock for all models;
only namespace differs. Fresh driver per invocation, no retry after failure.
"""
import base64
import hashlib
import hmac
import json
import os
import re
import tempfile
import time
from pathlib import Path

from bootstrap import BootstrapService, Profile, SigningKeys, PublicVerifier, GAME_AUD, GAME_SCOPE
from compact_service import CompactService
from compact_store import NativeCompactStore, TABLES, name
from compact_live_probe import ObservedStore, ObservedLegacy, metrics_summary, latency, schema_statements
from benchmark_summary import summarize
from server import SQLiteStore, call, digest, encode, key, seed as legacy_seed

MODES=("json","sequential","batch")
BLOCKS=2
GROUPS=5
CAMPAIGN="synthetic"
NOW=10000
DEADLINE=NOW+600
ACCOUNT={k:"cloud04d-model-"+str(i) for i,k in enumerate(MODES)}
# Memory/time guard in addition to runner's independent 600s watchdog.
STEP_SECONDS=45
QUERY_STATS="unavailable: pinned Table SDK returns ResultSets only; no query stats on data-query path"


class StepFailure(Exception):
    pass


class Trace:
    def __init__(self,deadline):
        self.deadline=deadline
        self.stage="start"
        self.totals={}
        self.errors=[]
        self.query_index=None
        self.started=time.monotonic()

    def guard(self):
        if time.time()>=self.deadline:raise StepFailure("deadline")

    def record(self,stage,t):
        elapsed=(time.monotonic()-t)*1000
        row=self.totals.setdefault(stage,{"calls":0,"ms":0.0})
        row["calls"]+=1;row["ms"]+=elapsed

    def error(self,stage,e,t):
        if len(self.errors)<5:self.errors.append({"stage":stage,"type":type(e).__name__,"elapsed_ms":round((time.monotonic()-t)*1000,2),"op_index":self.query_index})

    def run(self,stage,fn,*a,**kw):
        self.stage=stage; t=time.monotonic()
        try:
            self.guard()
            return fn(*a,**kw)
        except Exception as e:
            self.error(stage,e,t);raise
        finally:self.record(stage,t)

    def summary(self):
        return {"stages":{k:{"calls":v["calls"],"ms":round(v["ms"],2)} for k,v in self.totals.items()},
                "errors":self.errors,"elapsed_ms":round((time.monotonic()-self.started)*1000,2),
                "last_stage":self.stage,"op_index":self.query_index}


class TraceTx:
    def __init__(self,tx,trace):self.tx,self.trace=tx,trace
    def execute(self,*a,**kw):
        return self.trace.run("execute_commit" if kw.get("commit_tx",False) else "execute",self.tx.execute,*a,**kw)
    def commit(self,*a,**kw):return self.trace.run("commit",self.tx.commit,*a,**kw)
    def rollback(self,*a,**kw):return self.trace.run("rollback",self.tx.rollback,*a,**kw)


class TraceSession:
    def __init__(self,session,trace):self.s,self.trace=session,trace
    def prepare(self,*a,**kw):return self.trace.run("prepare_query",self.s.prepare,*a,**kw)
    def execute_scheme(self,*a,**kw):return self.trace.run("ddl",self.s.execute_scheme,*a,**kw)
    def describe_table(self,*a,**kw):return self.trace.run("describe",self.s.describe_table,*a,**kw)
    def transaction(self,*a,**kw):return TraceTx(self.trace.run("transaction",self.s.transaction,*a,**kw),self.trace)


class TracePool:
    """Preserve existing native adapter; distinguish acquisition from callback.
    No extra business RPCs, no SDK monkey patch, no retry or leaked raw error."""
    def __init__(self,pool,trace):self.pool,self.trace=pool,trace
    def retry_operation_sync(self,work,retry_settings=None):
        if retry_settings is None or retry_settings.max_retries!=0 or retry_settings.idempotent:
            raise StepFailure("retry forbidden")
        t=time.monotonic();entered=False
        self.trace.stage="session_acquire"
        self.trace.guard()
        def callback(session):
            nonlocal entered
            if entered:raise StepFailure("callback repeated")
            entered=True;self.trace.record("session_acquire",t)
            return work(TraceSession(session,self.trace))
        try:return self.pool.retry_operation_sync(callback,retry_settings=retry_settings)
        except Exception as e:
            if not entered:
                self.trace.error("session_acquire",e,t);self.trace.record("session_acquire",t)
            raise


class PrivateFixture:
    def __init__(self,mode,secret,store,clock=NOW):
        if mode not in MODES or len(secret)!=32:raise StepFailure("fixture config")
        self.mode,self.account,self.now=mode,ACCOUNT[mode],clock
        self.secret=secret
        self.epoch=self.derive("epoch").hex()[:32]
        self.creds={}
        for role in ("master","player"):
            self.creds[role]={"role":role,
                "token":base64.urlsafe_b64encode(self.derive("token-"+role)).rstrip(b"=").decode(),
                "sessionId":self.derive("session-"+role).hex()[:32],
                "scope":{"providerId":"yandex","accountRef":self.account,"campaignId":CAMPAIGN,"actorId":self.derive("actor-"+role).hex()[:32]},
                "expiresAt":DEADLINE}
        self.svc=CompactService(store,self.account,self.derive("private-mac"),DEADLINE,lambda:self.now) if store is not None else None
        self.profile=Profile(self.account,self.account,"https://cloud04d.invalid")
        self.signer=None
        self.boot=None

    def derive(self,label):return hmac.new(self.secret,("cloud04d:"+label).encode(),hashlib.sha256).digest()

    def initialize_auth(self):
        # Ephemeral test issuer; fresh in each invocation, not persistent prod key.
        self.signer=SigningKeys()
        if self.svc:self.boot=BootstrapService(self.svc,self.profile,self.signer)

    def seed_compact(self):
        # Trusted private fixture only; direct exact rows with both already active
        # sessions; invite correctness was separately tested in CLOUD-04C.
        self.svc.initialize_fixture()
        def work(tx):
            c=self.svc._control(tx)
            if c["campaign_count"]!=0:raise StepFailure("existing fixture")
            m=self.creds["master"]
            tx.insert("authority",self.svc._row(CAMPAIGN,label="Synthetic",epoch=self.epoch,
                      lease_holder=digest(m["token"]),expires=DEADLINE,lease_expires=DEADLINE,invite_count=0,session_count=2))
            for role,cred in self.creds.items():
                self.svc._new_session(tx,CAMPAIGN,cred["scope"]["actorId"],role,cred["token"],cred["sessionId"],DEADLINE)
            tx.insert("projection",self.svc._row(CAMPAIGN,counter=0,revision=0,cursor=0))
            tx.insert("op_count",self.svc._row(CAMPAIGN,receipt_count=0))
            tx.update("control",(self.account,),{"campaign_count":1})
        self.svc.store.transact(work,tag="private_seed")

    def seed_json(self,legacy):
        old,_=legacy_seed(self.account,CAMPAIGN,NOW)
        old["epoch"]=self.epoch
        old["sessions"]={digest(c["token"]):{"id":c["sessionId"],"actor":c["scope"]["actorId"],"role":c["role"],"expires":DEADLINE,"revoked":False} for c in self.creds.values()}
        old["lease"]={"holder":digest(self.creds["master"]["token"]),"expires":DEADLINE}
        if isinstance(legacy,ObservedLegacy):
            def work(session):
                settings=legacy.ydb.BaseRequestSettings().with_timeout(3).with_operation_timeout(2)
                q=session.prepare("DECLARE $k AS Utf8; DECLARE $d AS Utf8; INSERT INTO cloud02_campaigns (k,document) VALUES ($k,$d);",settings=settings)
                return session.transaction(legacy.ydb.SerializableReadWrite()).execute(q,{"$k":encode([self.account,CAMPAIGN]),"$d":encode(old)},commit_tx=True,settings=settings)
            legacy.pool.retry_operation_sync(work,retry_settings=legacy.ydb.RetrySettings(max_retries=0))
        else:legacy.insert(old)

    def op(self,n):
        return {"protocol":1,"scope":self.creds["master"]["scope"],"id":"operation-"+str(n),
                "epoch":self.epoch,"baseRevision":n,"kind":"test.increment","payload":{"amount":1},"createdAt":NOW+10*(n+1)}

    def auth(self,c):
        return self.signer.sign(self.profile,GAME_AUD,GAME_SCOPE,digest(c["token"]),self.now,self.now+30)

    def normalize(self,result,cred):
        """Check exact generated scope/epoch before canonicalizing account only.
        Actor IDs/epoch stay literal across models. No keys removed or ignored."""
        def walk(v):
            if isinstance(v,(list,tuple)):return [walk(x) for x in v]
            if not isinstance(v,dict):return v
            if any(k in v for k in ("token","gameJwt","bootstrapJwt","privateKey")):raise StepFailure("secret response")
            o={}
            for k,x in v.items():
                if k=="scope":
                    if x!=cred["scope"]:raise StepFailure("wrong scope")
                    o[k]={**x,"accountRef":"cloud04d-model-X"}
                elif k in ("epoch","operationEpoch"):
                    if x!=self.epoch:raise StepFailure("wrong epoch")
                    o[k]=x
                else:o[k]=walk(x)
            return o
        return walk(result)


def json_read(legacy,account):
    k=encode([account,CAMPAIGN])
    if isinstance(legacy,ObservedLegacy):
        def work(session):
            settings=legacy.ydb.BaseRequestSettings().with_timeout(3).with_operation_timeout(2)
            query=session.prepare("DECLARE $k AS Utf8; SELECT document FROM cloud02_campaigns WHERE k=$k;",settings=settings)
            rows=session.transaction(legacy.ydb.SerializableReadWrite()).execute(query,{"$k":k},commit_tx=True,settings=settings)[0].rows
            return json.loads(rows[0].document) if rows else None
        return legacy.pool.retry_operation_sync(work,retry_settings=legacy.ydb.RetrySettings(max_retries=0))
    import sqlite3
    with sqlite3.connect(legacy.path) as con:
        row=con.execute("SELECT document FROM cloud02_campaigns WHERE k=?",(k,)).fetchone()
        return json.loads(row[0]) if row else None


def readback(f,legacy,store,*,full=False):
    """No admission or mutation, independent transaction. Inspect same receipt
    IDs/fingerprints after failures; no failed operation is retried."""
    if f.mode=="json":
        d=json_read(legacy,f.account)
        if not d:raise StepFailure("missing JSON fixture")
        r={k:d[k] for k in ("counter","revision","cursor","requests")}
        r["receipts"]=len(d["receipts"])
        if full:
            receipts={}
            for n in range(10):
                op=f.op(n); rec=d["receipts"].get(encode([op["scope"]["actorId"],op["id"]]))
                if rec:
                    from server import fingerprint
                    receipts[op["id"]]={"same_digest":rec["digest"]==fingerprint(op),"receipt":f.normalize(rec["receipt"],f.creds["master"])}
            r["receipt_rows"]=receipts
        return r
    def work(tx):
        pair=(f.account,CAMPAIGN)
        p=tx.get("projection",pair);ct=tx.get("op_count",pair)
        b=tx.get("budget",(f.account,));c=tx.get("control",(f.account,))
        if not all((p,ct,b,c)) or c["key_id"]!=f.svc.key_id or c["stopped"]!=0:raise StepFailure("fixture unavailable")
        r={k:p[k] for k in ("counter","revision","cursor")}
        r.update(receipts=ct["receipt_count"],requests=b["requests"])
        if full:
            from server import fingerprint
            receipts={}
            for n in range(10):
                op=f.op(n);row=tx.get("receipt",(*pair,op["scope"]["actorId"],op["id"]))
                if row:receipts[op["id"]]={"same_digest":row["fingerprint"]==fingerprint(op),"receipt":f.normalize(f.svc._receipt(op["scope"],row),f.creds["master"])}
            r["receipt_rows"]=receipts
        return r
    return store.transact(work,readonly=True,tag="independent_readback")


def expected(n):return {"counter":n,"revision":n,"cursor":n,"receipts":n,"requests":6*n}


def block(mode,index,secret,legacy,base,trace):
    if mode not in MODES or type(index)!=int or not 0<=index<BLOCKS:raise StepFailure("invalid block")
    f=PrivateFixture(mode,secret,ObservedStore(base,trace.guard) if base is not None else None)
    beg=index*GROUPS;end=beg+GROUPS
    before=trace.run("readback_precondition",readback,f,legacy,base)
    if before!=expected(beg):raise StepFailure("block state mismatch: no retry")
    trace.run("auth_setup",f.initialize_auth)
    # Exclude readback and signer creation from business sample counts/timings.
    stage_before={k:dict(v) for k,v in trace.totals.items()};results=[];times=[];met=[]
    if isinstance(legacy,ObservedLegacy):legacy.executions=0
    start=time.time()
    try:
        for n in range(beg,end):
            f.now=NOW+10*(n+1);op=f.op(n)
            for action,role,payload in (("submit","master",op),("receipt","master",op),("state","master",None),("state","player",None),("events","master",n),("events","player",n)):
                trace.query_index=len(results)+beg*6;trace.guard();c=f.creds[role]
                t=time.monotonic();jwt=f.auth(c)
                if mode=="json":
                    PublicVerifier(f.profile,f.signer.jwks(f.now)).verify(jwt,GAME_AUD,GAME_SCOPE,digest(c["token"]),f.now)
                    k=key(c["scope"])
                    def legacy_call(d):
                        met.append(("document","read",1,len(k.encode())+len(encode(d).encode())))
                        result=call(d,c["scope"],digest(c["token"]),action,payload,f.now)
                        met.append(("document","write",1,len(k.encode())+len(encode(d).encode())))
                        return result
                    r=legacy.transact(k,legacy_call)
                else:r=f.boot.invoke(action,encode({"scope":c["scope"],"payload":payload}),jwt,c["token"])
                took=(time.monotonic()-t)*1000
                if r[0]!=200:raise StepFailure("non-success application response")
                if action=="submit" and r[1]["status"]!="applied":raise StepFailure("operation rejected")
                canonical=f.normalize(r,c)
                # Equivalent responses could all be wrong: independently check
                # role privacy and expected receipt/state/event revisions.
                if action in ("state", "events") and r[1]["eventCursor"]!=n+1:raise StepFailure("cursor")
                if action=="state":
                    want={"counter":n+1}
                    if role=="master":want["privateMarker"]="synthetic-master-only"
                    if r[1]["state"]!=want or r[1]["revision"]!=n+1:raise StepFailure("state privacy/revision")
                times.append(took);results.append(canonical)
        success=True;failure=None
    except Exception as e:
        success=False;failure=type(e).__name__
        if not trace.errors:trace.error("business",e,t if "t" in locals() else time.monotonic())
    finish=time.time()
    if mode=="json":metrics=metrics_summary(met,legacy.executions if isinstance(legacy,ObservedLegacy) else None)
    else:metrics=metrics_summary(f.svc.store.metrics,f.svc.store.executions)
    business_stages={k:{"calls":v["calls"]-stage_before.get(k,{}).get("calls",0),"ms":round(v["ms"]-stage_before.get(k,{}).get("ms",0.0),2)} for k,v in trace.totals.items() if v["calls"]!=stage_before.get(k,{}).get("calls",0)}
    return {"ok":success,"error_type":failure,"mode":mode,"block":index,"completed":len(results),"responses":results,"samples_ms":times,
            "latency":latency(times) if times else None,"metrics":metrics,"business_stages":business_stages,
            "window":{"from":start,"to":finish},"before":before,"query_stats":QUERY_STATS}


def prepare(legacy,db,trace):
    settings=legacy.ydb.BaseRequestSettings().with_timeout(5).with_operation_timeout(4)
    def work(session):
        t=time.monotonic()
        rows=session.transaction(legacy.ydb.SerializableReadWrite()).execute("SELECT 1 AS ready;",commit_tx=True,settings=settings)[0].rows
        if len(rows)!=1 or rows[0].ready!=1:raise StepFailure("SELECT 1")
        ms=round((time.monotonic()-t)*1000,2)
        schemas=schema_statements()
        for stmt in schemas:session.execute_scheme(stmt,settings=settings)
        ok=sum(list(session.describe_table(db+"/"+name(table),settings=settings).primary_key)==list(spec.keys) for table,spec in TABLES.items())
        return {"ok":ok==12,"select1":1,"select1_ms":ms,"schema_count":len(schemas),"compact_pk_match":ok}
    return legacy.pool.retry_operation_sync(work,retry_settings=legacy.ydb.RetrySettings(max_retries=0))


def seed_models(secret,legacy,stores,trace):
    for mode in MODES:
        f=PrivateFixture(mode,secret,stores.get(mode))
        trace.run("seed_"+mode,f.seed_json,legacy) if mode=="json" else trace.run("seed_"+mode,f.seed_compact)
    return {"ok":True,"seeded":list(MODES)}


def read_all(secret,legacy,stores,trace):
    out={}
    for mode in MODES:
        f=PrivateFixture(mode,secret,stores.get(mode))
        try:out[mode]=trace.run("readback_"+mode,readback,f,legacy,stores.get(mode),full=True)
        except Exception as e:
            out[mode]={"error_type":type(e).__name__};break
    return {"ok":len(out)==3 and all("error_type" not in v for v in out.values()),"models":out}


def valid_event(event):
    return isinstance(event,dict) and ((set(event)=={"action"} and event["action"] in ("prepare","seed","readback")) or
            (set(event)=={"action","mode","block"} and event["action"]=="run" and event["mode"] in MODES and type(event["block"]) is int and 0<=event["block"]<BLOCKS))


def handler(event,context):
    now=int(time.time())
    until_s=os.environ.get("CLOUD04D_UNTIL","");db=os.environ.get("CLOUD04D_DATABASE","");ep=os.environ.get("CLOUD04D_ENDPOINT","")
    db_id=os.environ.get("CLOUD04D_TEMP_DB_ID","");secret_hex=os.environ.get("CLOUD04D_SEED","")
    if (os.environ.get("CLOUD04D_ENABLED")!="1" or not until_s.isdigit() or not now<int(until_s)<=now+600
        or not re.fullmatch(r"[a-z0-9]{20}",db_id) or not db.endswith("/"+db_id) or not ep.startswith("grpcs://")
        or not re.fullmatch(r"[0-9a-f]{64}",secret_hex) or not valid_event(event)):
        return {"ok":False,"error_type":"disabled_or_invalid"}
    trace=Trace(min(int(until_s),time.time()+STEP_SECONDS));legacy=None
    try:
        legacy=trace.run("driver_discovery",ObservedLegacy,ep,db,connect_timeout=10,fail_fast=False)
        legacy.pool=TracePool(legacy.pool,trace)
        stores={"sequential":NativeCompactStore(legacy.pool,batch=False),"batch":NativeCompactStore(legacy.pool,batch=True)}
        secret=bytes.fromhex(secret_hex);action=event["action"]
        if action=="prepare":r=prepare(legacy,db,trace)
        elif action=="seed":r=seed_models(secret,legacy,stores,trace)
        elif action=="readback":r=read_all(secret,legacy,stores,trace)
        else:r=block(event["mode"],event["block"],secret,legacy,stores.get(event["mode"]),trace)
        return {**r,"action":action,"trace":trace.summary(),"query_stats":QUERY_STATS}
    except Exception as e:
        return {"ok":False,"action":event["action"],**({k:event[k] for k in ("mode","block")} if event["action"]=="run" else {}),"error_type":type(e).__name__,"trace":trace.summary(),"query_stats":QUERY_STATS}
    finally:
        if legacy:
            try:legacy.pool.pool.stop()
            except Exception:pass
            try:legacy.driver.stop()
            except Exception:pass


def rehearsal():
    from test_compact import Recorder
    with tempfile.TemporaryDirectory() as d:
        path=str(Path(d)/"compact.sqlite"); legacy=SQLiteStore(str(Path(d)/"legacy.sqlite"))
        secret=bytes(range(32));trace=Trace(time.time()+60)
        def stores():return {"sequential":NativeCompactStore(TracePool(Recorder(path),trace),batch=False),
                             "batch":NativeCompactStore(TracePool(Recorder(path),trace),batch=True)}
        seed_models(secret,legacy,stores(),trace)
        blocks=[]
        for mode in MODES:
            for i in range(BLOCKS):
                t=Trace(time.time()+60)
                base=NativeCompactStore(TracePool(Recorder(path),t),batch=(mode=="batch")) if mode!="json" else None
                r=block(mode,i,secret,SQLiteStore(legacy.path),base,t)
                assert r["ok"],r
                blocks.append(r)
        read=read_all(secret,SQLiteStore(legacy.path),stores(),trace)
        out=summarize(blocks,read)
        assert out["equivalent"] and out["fresh_readback"],out
        assert out["models"]["sequential"]["metrics"]["sdk_executes"]==500 and out["models"]["batch"]["metrics"]["sdk_executes"]==340,out
        # Repeated block is refused before writing, even with exact credentials.
        try:block("batch",0,secret,legacy,stores()["batch"],trace)
        except StepFailure:pass
        else:raise AssertionError("repeated block accepted")
        return {"mode":"local SQL recorder, not YDB",**out}


if __name__=="__main__":
    import sys
    if len(sys.argv)==2 and sys.argv[1]=="rehearse":
        print(json.dumps(rehearsal(),indent=2,sort_keys=True))
    elif len(sys.argv)==2 and sys.argv[1]=="summarize":
        files=sorted(Path(".").glob("block-*.json"))
        blocks=[json.loads(p.read_text()) for p in files]
        read=json.loads(Path("readback.json").read_text()) if Path("readback.json").exists() else None
        result=summarize(blocks,read)
        print(json.dumps(result,sort_keys=True))
        sys.exit(0 if result["equivalent"] and result["fresh_readback"] else 1)
    else:raise SystemExit("use rehearsal or summarize")
