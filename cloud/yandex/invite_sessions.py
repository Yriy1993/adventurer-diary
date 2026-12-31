"""CLOUD-03B local-only reference API. No HTTP handler, routes or cloud access.

The caller supplies a private SQLite file and a random 32-byte server key.
Production identity, signing/rotation and transport are deliberately absent.
"""
import base64
import hashlib
import hmac
import secrets
import sqlite3
import time

from contextlib import contextmanager

from server import Fault, MAX_SECONDS, MAX_REQUESTS, MAX_SESSIONS
from server import digest, encode, parse, reject, scope, valid_id

PREFIX = "SWCLOUD1:JOIN:"
INVITE_TTL = 120
MAX_INVITES = 16  # per campaign, lifetime; never evict a consumed record
MAX_CAMPAIGNS = 2
RATE_WINDOW = 10
RATE_LIMIT = 30  # global, includes invalid requests, not a financial cap
SCHEMA = """
CREATE TABLE IF NOT EXISTS join_meta (
    id INTEGER PRIMARY KEY CHECK(id=1), deadline INTEGER NOT NULL,
    key_id TEXT NOT NULL, requests INTEGER NOT NULL, window INTEGER NOT NULL,
    window_count INTEGER NOT NULL, last_now INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS join_control (
    id INTEGER PRIMARY KEY CHECK(id=1), stopped INTEGER NOT NULL CHECK(stopped IN (0,1))
);
INSERT OR IGNORE INTO join_control VALUES (1,0);
CREATE TABLE IF NOT EXISTS join_campaigns (
    account TEXT NOT NULL, campaign TEXT NOT NULL, public_label TEXT NOT NULL,
    expires INTEGER NOT NULL, epoch TEXT NOT NULL, lease_holder TEXT NOT NULL,
    lease_expires INTEGER NOT NULL,
    PRIMARY KEY(account,campaign)
);
CREATE TABLE IF NOT EXISTS join_sessions (
    token_hash TEXT PRIMARY KEY, session_id TEXT NOT NULL UNIQUE,
    account TEXT NOT NULL, campaign TEXT NOT NULL, actor TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('master','player')),
    expires INTEGER NOT NULL, revoked INTEGER NOT NULL DEFAULT 0,
    FOREIGN KEY(account,campaign) REFERENCES join_campaigns(account,campaign)
);
CREATE INDEX IF NOT EXISTS join_sessions_scope ON join_sessions(account,campaign);
CREATE TABLE IF NOT EXISTS join_invites (
    code_hash TEXT PRIMARY KEY, invite_id TEXT NOT NULL UNIQUE,
    account TEXT NOT NULL, campaign TEXT NOT NULL, epoch TEXT NOT NULL,
    issuer_hash TEXT NOT NULL, expires INTEGER NOT NULL,
    revoked INTEGER NOT NULL DEFAULT 0,
    proof_hash TEXT, session_id TEXT UNIQUE,
    CHECK((proof_hash IS NULL) = (session_id IS NULL)),
    FOREIGN KEY(account,campaign) REFERENCES join_campaigns(account,campaign),
    FOREIGN KEY(issuer_hash) REFERENCES join_sessions(token_hash),
    FOREIGN KEY(session_id) REFERENCES join_sessions(session_id)
);
CREATE INDEX IF NOT EXISTS join_invites_scope ON join_invites(account,campaign);
"""


def _b64(raw):
    return base64.urlsafe_b64encode(raw).decode("ascii").rstrip("=")


def _token_hash(value):
    # server.digest's grammar plus canonical encoding; rejects aliases with
    # nonzero base64 padding bits, URLs, other code families, whitespace.
    result = digest(value)
    try:
        if _b64(base64.urlsafe_b64decode(value + "=")) != value:
            reject(401, "unauthorized")
    except (ValueError, TypeError):
        reject(401, "unauthorized")
    return result


def _code_hash(code):
    if not isinstance(code, str) or not code.startswith(PREFIX):
        reject(401, "unauthorized")
    return _token_hash(code[len(PREFIX):])


def _exact(body, fields):
    if set(body) != set(fields):
        reject(400, "invalid")


def _scope(row):
    return scope({"providerId": "yandex", "accountRef": row["account"],
                  "campaignId": row["campaign"], "actorId": row["actor"]})


def _campaign(con, account, campaign):
    return con.execute("SELECT * FROM join_campaigns WHERE account=? AND campaign=?",
                       (account, campaign)).fetchone()


def _session(con, token_hash, now):
    row = con.execute("SELECT * FROM join_sessions WHERE token_hash=?", (token_hash,)).fetchone()
    if not row or row["revoked"] or now >= row["expires"]:
        reject(401, "unauthorized")
    c = _campaign(con, row["account"], row["campaign"])
    if not c or now >= c["expires"]:
        reject(401, "unauthorized")
    return row, c


def _master(con, bearer, requested, epoch, now):
    s, c = _session(con, _token_hash(bearer), now)
    if _scope(s) != scope(requested):
        reject(401, "unauthorized")
    if (s["role"] != "master" or c["lease_holder"] != s["token_hash"]
            or now >= c["lease_expires"] or valid_id(epoch) != c["epoch"]):
        reject(403, "forbidden")
    return s, c


def _result(row, token=None):
    data = {"scope": _scope(row), "role": row["role"], "sessionId": row["session_id"],
            "expiresAt": row["expires"]}
    if token is not None:
        data["token"] = token
    return data


class InviteService:
    """Bounded, durable reference transaction independent of CLOUD-02 JSON rows.

    invoke() is the only client entry. provision_fixture() stands for a trusted
    operator, NOT an action callable by clients. Never expose it via transport.
    """
    def __init__(self, path, server_key, deadline, clock=None):
        if not isinstance(server_key, bytes) or len(server_key) != 32:
            raise ValueError("private 32-byte key required")
        self.path, self._key = path, server_key
        self.clock = clock or (lambda: int(time.time()))
        now = self.clock()
        if type(deadline) is not int or not now < deadline <= now + MAX_SECONDS:
            raise ValueError("bounded local lifetime required")
        self.deadline = deadline
        with self._connect() as con:
            con.executescript(SCHEMA)
            key_id = hashlib.sha256(server_key).hexdigest()
            con.execute("INSERT OR IGNORE INTO join_meta VALUES (1,?,?,0,-1,0,?)", (deadline, key_id, now))
            meta = con.execute("SELECT * FROM join_meta WHERE id=1").fetchone()
            if meta["deadline"] != deadline or not hmac.compare_digest(meta["key_id"], key_id):
                raise ValueError("existing local instance key/deadline mismatch")

    @contextmanager
    def _connect(self):
        con = sqlite3.connect(self.path, isolation_level="IMMEDIATE", timeout=5)
        con.row_factory = sqlite3.Row
        con.execute("PRAGMA foreign_keys=ON")
        try:
            with con:
                yield con
        finally:
            con.close()

    def _mac(self, domain, *fields):
        return _b64(hmac.new(self._key, encode([domain, *fields]).encode(),
                             hashlib.sha256).digest())

    def _now(self):
        now = self.clock()
        if type(now) is not int or not 0 <= now < self.deadline:
            reject(503, "unavailable")
        return now

    def provision_fixture(self, account, campaign, public_label, lifetime=MAX_SECONDS):
        """Offline synthetic trusted operator only. Returns independently random master credentials."""
        valid_id(account)
        valid_id(campaign)
        if (not isinstance(public_label, str) or not 1 <= len(public_label) <= 80
                or len(public_label.encode("utf-8")) > 256 or not public_label.isprintable()
                or type(lifetime) is not int or not 1 <= lifetime <= MAX_SECONDS):
            reject(400, "invalid")
        with self._connect() as con:
            con.execute("BEGIN IMMEDIATE")
            now = self._now()
            self._check_stop(con)
            if con.execute("SELECT count(*) FROM join_campaigns").fetchone()[0] >= MAX_CAMPAIGNS:
                reject(429, "quota")
            expires = min(now+lifetime, self.deadline)
            epoch = secrets.token_hex(16)
            token = secrets.token_urlsafe(32)
            th = _token_hash(token)
            con.execute("INSERT INTO join_campaigns VALUES (?,?,?,?,?,?,?)",
                        (account, campaign, public_label, expires, epoch, th, expires))
            sid, actor = secrets.token_hex(16), secrets.token_hex(16)
            con.execute("INSERT INTO join_sessions VALUES (?,?,?,?,?,?,?,0)",
                        (th, sid, account, campaign, actor, "master", expires))
            s = con.execute("SELECT * FROM join_sessions WHERE token_hash=?", (th,)).fetchone()
            return {**_result(s, token), "epoch": epoch}

    def _charge(self, con, now):
        meta = con.execute("SELECT * FROM join_meta WHERE id=1").fetchone()
        window = now // RATE_WINDOW
        # Fail closed if clock moves back into an earlier rate bucket.
        if now < meta["last_now"] or window < meta["window"]:
            reject(503, "unavailable")
        used = meta["window_count"] if window == meta["window"] else 0
        if meta["requests"] >= MAX_REQUESTS or used >= RATE_LIMIT:
            reject(429, "quota")
        con.execute("UPDATE join_meta SET requests=requests+1,window=?,window_count=?,last_now=? WHERE id=1",
                    (window, used+1, now))

    @staticmethod
    def _check_stop(con):
        if con.execute("SELECT stopped FROM join_control WHERE id=1").fetchone()[0]:
            reject(503, "unavailable")

    def emergency_stop(self):
        """Private operator only, no client action, irrevocable for this fixture.
        Bypasses public counters/deadline; atomic with all session/invite revokes."""
        with self._connect() as con:
            con.execute("BEGIN IMMEDIATE")
            con.execute("UPDATE join_control SET stopped=1 WHERE id=1")
            con.execute("UPDATE join_sessions SET revoked=1")
            con.execute("UPDATE join_invites SET revoked=1")

    def emergency_revoke(self, account, campaign, session_id):
        """Private operator only, independent of public quota and deadline."""
        for value in (account, campaign, session_id):
            valid_id(value)
        with self._connect() as con:
            con.execute("BEGIN IMMEDIATE")
            changed = con.execute("UPDATE join_sessions SET revoked=1 WHERE account=? AND campaign=? AND session_id=?",
                                  (account,campaign,session_id)).rowcount
            return changed == 1

    def invoke(self, action, raw, bearer=None, *, authorize=None):
        """(status, JSON object) after commit; malformed/denied attempts count too.
        No raw input, code, or credential is printed or stored in receipts.
        authorize is an optional TRUSTED Python hook from local bootstrap only,
        never client data; runs in the same charged transaction before action.
        """
        try:
            with self._connect() as con:
                con.execute("BEGIN IMMEDIATE")
                now = self._now()
                self._check_stop(con)
                self._charge(con, now)
                con.execute("SAVEPOINT business")
                try:
                    body = parse(raw)
                    if authorize is not None:
                        authorize(con, action, body, bearer, now)
                    result = self._action(con, action, body, bearer, now)
                    con.execute("RELEASE business")
                    return 200, result  # context commits before return
                except Fault as e:
                    # Do not rollback rate accounting on a business denial.
                    con.execute("ROLLBACK TO business")
                    con.execute("RELEASE business")
                    return e.status, {"error": e.code}
        except Fault as e:
            return e.status, {"error": e.code}
        except Exception:
            # Transaction is rolled back; never leak database errors/parameters.
            return 503, {"error": "storage"}

    def invite_account(self, con, code_hash):
        """Local adapter lookup used only by the trusted bootstrap guard."""
        row=con.execute("SELECT account FROM join_invites WHERE code_hash=?",(code_hash,)).fetchone()
        return row["account"] if row else None

    def _invite(self, con, code, now, allow_consumed=False):
        ch = _code_hash(code)
        i = con.execute("SELECT * FROM join_invites WHERE code_hash=?", (ch,)).fetchone()
        if not i or i["revoked"] or now >= i["expires"]:
            reject(401, "unauthorized")
        c = _campaign(con, i["account"], i["campaign"])
        if not c or now >= c["expires"]:
            reject(401, "unauthorized")
        if i["session_id"] is not None:
            if not allow_consumed:
                reject(401, "unauthorized")
        else:
            # Unclaimed invitations stop being valid after lease/epoch change,
            # issuer revocation or expiry, independently of any JWT.
            issuer, _ = _session(con, i["issuer_hash"], now)
            if (issuer["role"] != "master" or c["epoch"] != i["epoch"]
                    or c["lease_holder"] != i["issuer_hash"] or now >= c["lease_expires"]):
                reject(401, "unauthorized")
        return i, c

    def _action(self, con, action, b, bearer, now):
        if action in ("issue", "revoke_invite", "revoke_session"):
            fields = {"scope", "epoch"}
            if action != "issue":
                fields.add("inviteId" if action == "revoke_invite" else "sessionId")
            _exact(b, fields)
            s, c = _master(con, bearer, b["scope"], b["epoch"], now)
            pair = (s["account"], s["campaign"])
            if action == "issue":
                if con.execute("SELECT count(*) FROM join_invites WHERE account=? AND campaign=?", pair).fetchone()[0] >= MAX_INVITES:
                    reject(429, "quota")
                code = secrets.token_urlsafe(32)
                iid = secrets.token_hex(16)
                expires = min(now+INVITE_TTL, s["expires"], c["expires"], c["lease_expires"])
                con.execute("INSERT INTO join_invites(code_hash,invite_id,account,campaign,epoch,issuer_hash,expires) VALUES (?,?,?,?,?,?,?)",
                            (_token_hash(code), iid, *pair, c["epoch"], s["token_hash"], expires))
                return {"inviteId": iid, "code": PREFIX+code, "expiresAt": expires}
            if action == "revoke_invite":
                iid = valid_id(b["inviteId"])
                i = con.execute("SELECT * FROM join_invites WHERE invite_id=? AND account=? AND campaign=?", (iid,*pair)).fetchone()
                if not i:
                    reject(401, "unauthorized")
                con.execute("UPDATE join_invites SET revoked=1 WHERE invite_id=?", (iid,))
                if i["session_id"] is not None:
                    con.execute("UPDATE join_sessions SET revoked=1 WHERE session_id=?", (i["session_id"],))
            else:
                sid = valid_id(b["sessionId"])
                r = con.execute("SELECT * FROM join_sessions WHERE session_id=? AND account=? AND campaign=?", (sid,*pair)).fetchone()
                if not r or r["role"] != "player":
                    reject(401, "unauthorized")
                con.execute("UPDATE join_sessions SET revoked=1 WHERE session_id=?", (sid,))
            return {"revoked": True}
        if action == "verify":
            _exact(b, {"scope"})
            row, _ = _session(con, _token_hash(bearer), now)
            if _scope(row) != scope(b["scope"]):
                reject(401, "unauthorized")
            return _result(row)
        if action not in ("preview", "join"):
            reject(404, "unavailable")
        if bearer is not None:
            reject(400, "invalid")
        _exact(b, {"code", "proof"} if action == "preview" else {"code", "proof", "ticket", "confirm"})
        ph = _token_hash(b["proof"])
        i, c = self._invite(con, b["code"], now, allow_consumed=action=="join")
        ticket = self._mac("preview-v1", i["code_hash"], ph)
        if action == "preview":
            # No account/campaign ID, actor, lease, private state or token.
            return {"providerId": "yandex", "campaignLabel": c["public_label"],
                    "role": "player", "expiresAt": i["expires"], "ticket": ticket}
        if b["confirm"] is not True:
            reject(400, "invalid")
        _token_hash(b["ticket"])
        if not hmac.compare_digest(ticket, b["ticket"]):
            reject(401, "unauthorized")
        if i["session_id"] is not None:
            if not hmac.compare_digest(i["proof_hash"], ph):
                reject(401, "unauthorized")
            token = self._mac("game-session-v1", i["code_hash"], ph, i["session_id"])
            row, _ = _session(con, _token_hash(token), now)
            if row["session_id"] != i["session_id"]:
                reject(401, "unauthorized")
            return _result(row, token)
        if con.execute("SELECT count(*) FROM join_sessions WHERE account=? AND campaign=?",
                       (i["account"], i["campaign"])).fetchone()[0] >= MAX_SESSIONS:
            reject(429, "quota")
        sid, actor = secrets.token_hex(16), secrets.token_hex(16)
        token = self._mac("game-session-v1", i["code_hash"], ph, sid)
        expires = min(c["expires"], self.deadline, now+MAX_SECONDS)
        con.execute("INSERT INTO join_sessions VALUES (?,?,?,?,?,?,?,0)",
                    (_token_hash(token), sid, i["account"], i["campaign"], actor, "player", expires))
        changed = con.execute("UPDATE join_invites SET proof_hash=?,session_id=? WHERE code_hash=? AND session_id IS NULL AND revoked=0",
                              (ph, sid, i["code_hash"])).rowcount
        if changed != 1:
            reject(401, "unauthorized")
        row = con.execute("SELECT * FROM join_sessions WHERE session_id=?", (sid,)).fetchone()
        return _result(row, token)
