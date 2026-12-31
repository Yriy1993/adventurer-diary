"""Private IAM-only CLOUD-02B test runner. No public Gateway or production auth.
Creates only the specified synthetic table in the explicitly isolated temp DB.
Individual RPC/WS events are dispatched inside the Function; NOT live WSS.
"""
import os, time, json, concurrent.futures, secrets
from server import YDBStore, dispatch, seed, encode, MAX_SECONDS, MAX_EVENTS, MAX_REQUESTS

SCHEMA="CREATE TABLE cloud02_campaigns (k Utf8 NOT NULL, document Utf8 NOT NULL, PRIMARY KEY (k));"

def handler(event, context):
    now=int(time.time())
    until=int(os.environ.get("CLOUD02_UNTIL","0"))
    database=os.environ.get("CLOUD02_YDB_DATABASE","")
    endpoint=os.environ.get("CLOUD02_YDB_ENDPOINT","")
    suffix=os.environ.get("CLOUD02B_DB_ID","")
    if (os.environ.get("CLOUD02_ENABLED")!="1" or not now<until<=now+MAX_SECONDS or
        not suffix or not database.endswith("/"+suffix) or not endpoint.startswith("grpcs://")):
        return {"error":"disabled or isolated DB not matched"}
    if not isinstance(event,dict) or set(event)!={"action"} or event["action"] not in ("prepare","run","verify"):
        return {"error":"invalid test invocation"}
    store=YDBStore(endpoint,database)
    def close(s):
        try:s.pool.stop()
        except Exception:pass
        try:s.driver.stop()
        except Exception:pass
    if event["action"]=="prepare":
        try:
            store.pool.retry_operation_sync(lambda session:session.execute_scheme(SCHEMA),
                retry_settings=store.ydb.RetrySettings(max_retries=1))
            return {"prepared":True}
        except Exception as e:return {"prepared":False,"error_type":type(e).__name__}
        finally:close(store)
    if event["action"]=="verify":
        # Separate invocation, read-only transaction of synthetic summaries.
        try:
            def read(session):
                tx=session.transaction(store.ydb.SerializableReadWrite())
                result=tx.execute("SELECT document FROM cloud02_campaigns LIMIT 4;",commit_tx=True)
                return [{"counter":d["counter"],"revision":d["revision"],"receipts":len(d["receipts"]),
                          "events":len(d["events"]),"requests":d["requests"]}
                        for row in result[0].rows for d in [json.loads(row.document)]]
            return {"persisted":store.pool.retry_operation_sync(read,retry_settings=store.ydb.RetrySettings(max_retries=1))}
        except Exception as e:return {"error_type":type(e).__name__}
        finally:close(store)
    results=[];latencies=[];calls=0
    started=time.monotonic()
    run="synthetic-"+secrets.token_hex(5)
    try:
        d,creds=seed("cloud02b",run,int(time.time()),max(1,until-int(time.time())))
        store.insert(d)
        m,m2,p=creds["master1"],creds["master2"],creds["player"]
        def req(c,action,payload=None,s=None,target=None):
            nonlocal calls
            calls+=1
            if calls>120:raise RuntimeError("local requested cap")
            e={"path":"/v1/rpc","httpMethod":"POST","headers":{"Authorization":"Bearer "+c["token"]},
               "body":encode({"scope":s or c["scope"],"action":action,"payload":payload})}
            a=time.monotonic();r=dispatch(e,target or store,int(time.time()),until,clock=lambda:int(time.time()))
            latencies.append(round((time.monotonic()-a)*1000))
            return r["statusCode"],json.loads(r["body"])
        def ws(c,cid,kind="CONNECT",cursor=0):
            nonlocal calls
            calls+=1
            s=c["scope"];e={"path":"/v1/ws","httpMethod":"GET","requestContext":{"eventType":kind,"connectionId":cid},
                "queryStringParameters":{"account":s["accountRef"],"campaign":s["campaignId"],"actor":s["actorId"]},
                "headers":{"Sec-WebSocket-Protocol":"anb-v1,s."+c["token"]},"body":encode({"scope":s,"cursor":cursor})}
            t=time.monotonic();res=dispatch(e,store,int(time.time()),until,clock=lambda:int(time.time()))
            latencies.append(round((time.monotonic()-t)*1000));return res["statusCode"],json.loads(res["body"])
        def op(c=m,n="o1",rev=0,epoch=None,kind="test.increment",payload=None):
            return {"protocol":1,"scope":c["scope"],"id":n,"epoch":epoch or d["epoch"],"baseRevision":rev,
                "kind":kind,"payload":payload if payload is not None else {"amount":1},"createdAt":now*1000}
        def check(name,passed,details=None):
            results.append({"name":name,"pass":bool(passed),**({"details":details} if details is not None else {})})
            if not passed:raise RuntimeError("check failed: "+name)
        a,b=req(m,"state"),req(p,"state")
        check("separate scoped clients and visibility",a[0]==200 and b[0]==200 and "privateMarker" in a[1]["state"] and b[1]["state"]=={"counter":0},[a[0],b[0]])
        check("scope actor spoof",req(p,"state",s=m["scope"])[0]==401)
        check("foreign campaign",req(p,"state",s={**p["scope"],"campaignId":"other"})[0]==401)
        o=op()
        with concurrent.futures.ThreadPoolExecutor(2) as pool:
            same=list(pool.map(lambda _:req(m,"submit",o),range(2)))
        check("parallel same ID atomic receipt",same[0]==same[1] and same[0][0]==200 and same[0][1].get("status")=="applied",[r[0] for r in same])
        check("one counter increment",req(p,"state")[1]["state"]["counter"]==1)
        check("changed body same ID",req(m,"submit",{**o,"createdAt":now*1000+1})[0]==409)
        # Separate YDB connection/pool after commit; deliberately discard reply
        # and retrieve stored receipt, not a second application.
        second=YDBStore(endpoint,database)
        try:
            check("new driver receives original receipt",req(m,"receipt",o,target=second)[1]["receipt"]==same[0][1])
            check("retry remains one",req(m,"submit",o,target=second)==same[0])
        finally:close(second)
        with concurrent.futures.ThreadPoolExecutor(2) as pool:
            different=list(pool.map(lambda i:req(m,"submit",op(n="different"+str(i),rev=1)),range(2)))
        check("parallel different IDs same revision",all(r[0]==200 for r in different) and sorted(r[1]["status"] for r in different)==["applied","rejected"],[r[0] for r in different])
        check("counter after revision race",req(p,"state")[1]["state"]["counter"]==2)
        check("player cannot write",req(p,"submit",op(p,n="player",rev=2))[1]["reason"]=="forbidden")
        check("player cannot read master receipt",req(p,"receipt",o)[0]==403)
        # Respect authenticated rate per 10s; avoid any burst/stress.
        time.sleep(10)
        check("WS CONNECT event binding",ws(p,"test-link-1")[0]==200)
        check("WS watch event visibility",ws(p,"test-link-1","MESSAGE",0)[1]["eventCursor"]==2)
        check("wrong scope WS event denied",ws(m,"test-link-1","MESSAGE",0)[0]==401)
        check("WS reconnect event",ws(p,"test-link-2")[0]==200)
        check("old connection denied",ws(p,"test-link-1","MESSAGE",0)[0]==401)
        h=op(n="handover",rev=2,kind="test.handover",payload={"sessionId":m2["sessionId"]})
        check("handover commit",req(m,"submit",h)[1].get("status")=="applied")
        n=req(m2,"state")[1]
        check("new epoch",n["epoch"]!=d["epoch"])
        check("old master fenced even with new epoch",req(m,"submit",op(n="old",rev=3,epoch=n["epoch"]))[1].get("reason")=="forbidden")
        check("new master old epoch fenced",req(m2,"submit",op(m2,n="stale",rev=3))[1].get("reason")=="epoch")
        check("new master writes",req(m2,"submit",op(m2,n="new",rev=3,epoch=n["epoch"]))[1].get("status")=="applied")
        check("resumed cursor current",req(p,"resume",2)[1]["state"]["counter"]==3)
        check("out-of-range cursor reset",req(p,"events",999)[1]["reset"])
        check("revoke",req(m2,"submit",op(m2,n="revoke",rev=4,epoch=n["epoch"],kind="test.revoke",payload={"sessionId":p["sessionId"]}))[1]["status"]=="applied")
        check("revoked client HTTP denied",req(p,"state")[0]==401)
        check("revoked WS event denied",ws(p,"test-link-2","MESSAGE",0)[0]==401)
        final=req(m2,"state")[1]
        check("final state",final["state"]["counter"]==3 and final["revision"]==5,{"counter":final["state"]["counter"],"revision":final["revision"]})
        return {"checks":results,"count":calls,"elapsed_ms":round((time.monotonic()-started)*1000),
                "rtt_ms":{"min":min(latencies),"max":max(latencies),"mean":round(sum(latencies)/len(latencies))},
                "mode":"private Function / native YDB; WS Gateway event emulation"}
    except Exception as e:
        # Never output credentials/payloads/stack; only diagnostic types/named check.
        return {"checks":results,"count":calls,"elapsed_ms":round((time.monotonic()-started)*1000),"error_type":type(e).__name__}
    finally:close(store)
