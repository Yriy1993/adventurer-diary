"""CLOUD-02D synthetic, private Function. Raw fixture init is IAM-only; no route.
JWT gateway validates signature/claims; separate game session and bound hash
are checked before the unchanged authoritative transactional dispatcher.
"""
import os,time,threading,hashlib
from server import YDBStore, dispatch, response, digest, MAX_SECONDS, MAX_DOC, encode
SCHEMA="CREATE TABLE cloud02_campaigns (k Utf8 NOT NULL, document Utf8 NOT NULL, PRIMARY KEY (k));"
_store=None
_lock=threading.Lock()

def handler(event, context):
    global _store
    try:
        now=int(time.time())
        until=int(os.environ.get("CLOUD02_UNTIL","0"))
        db=os.environ.get("CLOUD02_YDB_DATABASE","")
        suffix=os.environ.get("CLOUD02D_DB_ID","")
        if os.environ.get("CLOUD02_ENABLED")!="1" or not now<until<=now+MAX_SECONDS or not suffix or not db.endswith("/"+suffix):
            return response(503,{"error":"unavailable"},{"X-Cloud02d-Code":"executed"})
        with _lock:
            if _store is None:
                _store=YDBStore(os.environ["CLOUD02_YDB_ENDPOINT"],db)
        # Native private IAM invocation only, shape cannot be reached through Gateway v1.
        if set(event)=={"prepare"}:
            d=event["prepare"]
            if d.get("account")!="cloud02d" or not now<d["expires"]<=until or len(encode(d).encode())>MAX_DOC:
                return {"prepared":False}
            _store.pool.retry_operation_sync(lambda s:s.execute_scheme(SCHEMA),
                retry_settings=_store.ydb.RetrySettings(max_retries=1))
            _store.insert(d)
            return {"prepared":True}
        mark={"X-Cloud02d-Code":"executed"}
        if event.get("path")!="/v1/rpc" or event.get("httpMethod")!="POST":
            return response(404,{"error":"unavailable"},mark)
        headers={k.lower():v for k,v in (event.get("headers") or {}).items() if isinstance(v,str)}
        token=headers.get("x-game-session","")
        claims=(event.get("requestContext") or {}).get("authorizer",{}).get("jwt",{}).get("claims",{})
        try:
            if claims.get("sub")!=digest(token):
                return response(401,{"error":"unauthorized"},mark)
        except Exception:
            return response(401,{"error":"unauthorized"},mark)
        # JWT is not the game credential. Do not copy any claims into game scope/role.
        headers["authorization"]="Bearer "+token
        e={**event,"headers":headers}
        res=dispatch(e,_store,now,until,os.environ.get("CLOUD02_ORIGIN"),clock=lambda:int(time.time()))
        res["headers"].update(mark)
        return res
    except Exception:
        return response(503,{"error":"storage"},{"X-Cloud02d-Code":"executed"})
