"""Diagnostic-only handler. Never receives real campaign data."""
import os, json, re, hmac, time, threading
from pathlib import Path
KEY = os.environ.get("DIAG_KEY", "")
REGION = os.environ.get("DIAG_REGION", "не задан")
ROOM_ID = re.compile(r"^[A-Za-z0-9_-]{16,64}$")
PAGE = Path(__file__).with_name("index.html").read_text(encoding="utf-8")
MAX_OPS = 64
_lock = threading.Lock()
_store = None

def outcome(rows, op, backend):
    receipts = {r[0]: int(r[1]) for r in rows}
    n = len(receipts)
    state = {"tokens": n}
    if op is None:
        return 200, {"state": state, "backend": backend}, None
    if op in receipts:
        return 200, {"duplicate": True, "receipt": receipts[op], "state": state, "backend": backend}, None
    if n >= MAX_OPS:
        return 409, {"error": "room limit"}, None
    return 200, {"duplicate": False, "receipt": n + 1, "state": {"tokens": n + 1}, "backend": backend}, (op, n + 1)

class YDBStore:
    """YDB-native connection using service-account metadata, not a stored static credential."""
    def __init__(self):
        import ydb
        import ydb.iam
        self.ydb = ydb
        self.driver = ydb.Driver(endpoint=os.environ["YDB_ENDPOINT"], database=os.environ["YDB_DATABASE"],
                                 credentials=ydb.iam.MetadataUrlCredentials())
        self.driver.wait(fail_fast=True, timeout=5)
        self.pool = ydb.SessionPool(self.driver)

    def state(self, room, op=None):
        def work(session):
            select = session.prepare("DECLARE $room AS Utf8; SELECT op, receipt FROM diag_ops WHERE room = $room;")
            insert = session.prepare("DECLARE $room AS Utf8; DECLARE $op AS Utf8; DECLARE $receipt AS Uint64; INSERT INTO diag_ops (room, op, receipt) VALUES ($room, $op, $receipt);")
            tx = session.transaction(self.ydb.SerializableReadWrite())
            settings = self.ydb.BaseRequestSettings().with_timeout(3).with_operation_timeout(2)
            result = tx.execute(select, {"$room": room}, commit_tx=False, settings=settings)
            rows = [(r.op, r.receipt) for r in result[0].rows]
            status, body, addition = outcome(rows, op, "ydb")
            if addition:
                tx.execute(insert, {"$room": room, "$op": addition[0], "$receipt": addition[1]}, commit_tx=True, settings=settings)
            else:
                tx.commit(settings=settings)
            return status, body
        return self.pool.retry_operation_sync(work)

def default_store():
    global _store
    with _lock:
        if _store is None:
            _store = YDBStore()
        return _store

def response(status, data=None, headers=None, raw=None):
    hd = {"cache-control": "no-store", "Content-Type": "application/json; charset=utf-8", "x-content-type-options":"nosniff", "referrer-policy":"no-referrer"}
    hd.update(headers or {})
    return {"statusCode": status, "headers": hd, "body": raw if raw is not None else json.dumps(data, ensure_ascii=False),
            "isBase64Encoded": False}

def body_json(event, limit=2048):
    body = event.get("body")
    if event.get("isBase64Encoded") or not isinstance(body, str) or len(body.encode("utf-8")) > limit:
        raise ValueError("invalid payload")
    result = json.loads(body)
    if not isinstance(result, dict):
        raise ValueError("invalid object")
    return result

def safe_seq(value):
    return type(value) is int and abs(value) <= 9007199254740991

def dispatch(event, key, get_store=default_store):
    path = event.get("path", "")
    method = event.get("httpMethod")
    ctx = event.get("requestContext") or {}
    event_type = ctx.get("eventType")
    headers = {k.lower():v for k,v in (event.get("headers") or {}).items() if isinstance(v,str)}
    if path == "/" and method == "GET" and not event_type:
        return response(200, headers={"Content-Type":"text/html; charset=utf-8"}, raw=PAGE)
    if path == "/favicon.ico" and method == "GET" and not event_type:
        return response(204, raw="")
    if not key:
        return response(503, {"error":"Диагностика ещё не настроена"})
    if event_type:
        # Private function invokable only by gateway service account. CONNECT acts as the access gate.
        # Subsequent MESSAGE events come from a successfully established gateway connection.
        if path != "/ws" or not ctx.get("connectionId"):
            return response(400, {"error":"invalid ws context"})
        if event_type == "CONNECT":
            offered = [s.strip() for s in headers.get("sec-websocket-protocol","").split(",")]
            if "diag-v1" not in offered or not any(hmac.compare_digest(s.encode(), ("key."+key).encode()) for s in offered):
                return response(401, {"error":"Неверный код"})
            return response(200, headers={"sec-websocket-protocol":"diag-v1"}, raw="")
        if event_type == "DISCONNECT":
            return response(200, raw="")
        if event_type == "MESSAGE":
            try:
                b = body_json(event, 1024)
                if not safe_seq(b.get("seq")) or b.get("kind") != "test":
                    raise ValueError
                return response(200, {"seq":b["seq"], "ok":True})
            except (ValueError,TypeError):
                return response(400, {"error":"invalid"})
        return response(400, {"error":"invalid ws event"})
    if not hmac.compare_digest(headers.get("authorization","").encode(), ("Bearer "+key).encode()):
        return response(401, {"error":"Неверный код"})
    if path == "/ping" and method == "GET":
        return response(200, {"ok":True, "at":int(time.time()*1000), "colo":REGION})
    if path == "/event" and method == "POST":
        try:
            b = body_json(event)
            if not safe_seq(b.get("seq")) or b.get("kind") != "test":
                raise ValueError
            return response(200, {"ok":True, "seq":b["seq"], "kind":"test"})
        except (ValueError,TypeError):
            return response(400, {"error":"invalid"})
    if (path,method) in (("/state","GET"),("/apply","POST")):
        room=(event.get("queryStringParameters") or {}).get("room")
        if not isinstance(room,str) or not ROOM_ID.fullmatch(room):
            return response(400, {"error":"invalid room"})
        op=None
        if path == "/apply":
            try:
                op=body_json(event).get("op")
                if not isinstance(op,str) or not ROOM_ID.fullmatch(op):
                    raise ValueError
            except (ValueError,TypeError):
                return response(400, {"error":"invalid op"})
        try:
            status,body=get_store().state(room,op)
            return response(status,body)
        except Exception:
            # Do not log request content, secret, token, or credentials.
            return response(503, {"error":"Хранилище недоступно; повторите ту же операцию"})
    return response(404, {"error":"not found"})

def handler(event, context):
    return dispatch(event,KEY)
