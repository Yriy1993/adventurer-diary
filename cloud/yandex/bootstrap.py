"""CLOUD-03C offline/local JWT harness, NOT an HTTP handler or production issuer.
PyJWT verifies RS256; cryptography generates ephemeral RSA keys. No network.
"""
import base64
import hashlib
import hmac
import json
import re
import threading
from dataclasses import dataclass
from urllib.parse import urlsplit

import jwt
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.hazmat.primitives import serialization
from jwt.algorithms import RSAAlgorithm

from server import Fault, encode, parse, reject, valid_id, scope
from invite_sessions import InviteService, INVITE_TTL, _code_hash, _token_hash

BOOT_TTL = INVITE_TTL
GAME_TTL = 45
MAX_JWT = 4096
MAX_ENVELOPE = 6144
PREFIX = "SWCLOUD1:BOOT:"
BOOT_AUD, BOOT_SCOPE = "anb-bootstrap-v1", "join:preview-exchange"
GAME_AUD, GAME_SCOPE = "anb-game-v1", "game:rpc"
HEX64 = re.compile(r"[0-9a-f]{64}")
B64 = re.compile(r"[A-Za-z0-9_-]+")


def _b64(raw):
    return base64.urlsafe_b64encode(raw).decode("ascii").rstrip("=")


def _unb64(value, bound):
    if not isinstance(value, str) or not 1 <= len(value) <= bound or not B64.fullmatch(value):
        reject(401, "unauthorized")
    try:
        raw = base64.urlsafe_b64decode(value + "=" * (-len(value) % 4))
        if _b64(raw) != value:
            reject(401, "unauthorized")
        return raw
    except (ValueError, TypeError):
        reject(401, "unauthorized")


def _json(raw):
    # Reuse closed JSON parsing, including duplicate keys / dangerous names.
    try:
        return parse(raw.decode("utf-8"))
    except (Fault, UnicodeError):
        reject(401, "unauthorized")


def _kid(public):
    der = public.public_bytes(serialization.Encoding.DER, serialization.PublicFormat.SubjectPublicKeyInfo)
    return hashlib.sha256(der).hexdigest()


@dataclass(frozen=True)
class Profile:
    """Trusted offline configuration, not constructed from a QR.
    Prototype accepts only reserved .invalid domains; no real endpoints.
    """
    profile_id: str
    account: str
    endpoint: str

    def __post_init__(self):
        valid_id(self.profile_id)
        valid_id(self.account)
        parts = urlsplit(self.endpoint)
        if (parts.scheme != "https" or not parts.hostname
                or not re.fullmatch(r"[a-z0-9][a-z0-9.-]*\.invalid", parts.hostname)
                or self.endpoint != "https://" + parts.hostname):
            raise ValueError("synthetic HTTPS origin required")

    @property
    def issuer(self):
        return self.endpoint + "/issuer"


class PublicVerifier:
    """Only receives independently trusted JWKS. No jku/x5u, network or private key."""
    def __init__(self, profile, jwks):
        self.profile = profile
        if not isinstance(jwks, dict) or set(jwks) != {"keys"} or not isinstance(jwks["keys"], list) or not 1 <= len(jwks["keys"]) <= 2:
            raise ValueError("bad trusted JWKS")
        self.keys = {}
        for j in jwks["keys"]:
            if (not isinstance(j, dict) or set(j) != {"kty","alg","use","kid","n","e"}
                    or j["kty"] != "RSA" or j["alg"] != "RS256" or j["use"] != "sig"):
                raise ValueError("bad trusted JWKS key")
            key = RSAAlgorithm.from_jwk(j)
            if (not isinstance(key, rsa.RSAPublicKey) or key.key_size < 2048
                    or j["kid"] != _kid(key) or j["kid"] in self.keys):
                raise ValueError("bad trusted JWKS key")
            self.keys[j["kid"]] = key

    def verify(self, token, audience, required_scope, subject, now):
        """PyJWT checks signature/iss/aud. Explicit strict injected-clock checks
        for numeric dates (no skew, no coercion, no alternate aud or scope).
        """
        try:
            if type(now) is not int or not isinstance(token, str) or len(token) > MAX_JWT:
                reject(401,"unauthorized")
            head, payload, signature = token.split(".")
            header = _json(_unb64(head, MAX_JWT))
            claims = _json(_unb64(payload, MAX_JWT))
            _unb64(signature, MAX_JWT)
            if (set(header) != {"alg","kid","typ"} or header["alg"] != "RS256"
                    or header["typ"] != "JWT" or not isinstance(header["kid"],str)
                    or header["kid"] not in self.keys):
                reject(401,"unauthorized")
            expected = {"iss","aud","sub","scope","profile","iat","exp"}
            if (set(claims) != expected or claims["aud"] != audience or claims["scope"] != required_scope
                    or claims["profile"] != self.profile.profile_id
                    or not isinstance(claims["sub"],str) or not HEX64.fullmatch(claims["sub"])
                    or not hmac.compare_digest(claims["sub"],subject)
                    or type(claims["iat"]) is not int or type(claims["exp"]) is not int
                    or not 0 <= claims["iat"] <= now < claims["exp"]
                    or claims["exp"] - claims["iat"] > (BOOT_TTL if audience == BOOT_AUD else GAME_TTL)):
                reject(401,"unauthorized")
            verified = jwt.decode(token, self.keys[header["kid"]], algorithms=["RS256"],
                                  issuer=self.profile.issuer, audience=audience,
                                  options={"require": list(expected), "strict_aud": True,
                                           "verify_exp": False, "verify_iat": False})
            if verified != claims:
                reject(401,"unauthorized")
            return claims
        except (Fault, jwt.PyJWTError, ValueError, TypeError, UnicodeError):
            reject(401,"unauthorized")


class SigningKeys:
    """Trusted private in-memory fixture, separate from derivation HMAC key.
    One active and at most one retiring RSA key. No key material persisted here.
    """
    def __init__(self):
        self._lock = threading.RLock()
        self._active = rsa.generate_private_key(public_exponent=65537, key_size=2048)
        self._retiring = None

    def _prune(self, now):
        if self._retiring and now >= self._retiring[1]:
            self._retiring = None

    def rotate(self, now):
        with self._lock:
            self._prune(now)
            if self._retiring:
                raise ValueError("wait for overlap or explicitly retire old key")
            new = rsa.generate_private_key(public_exponent=65537, key_size=2048)
            # Retain only old public key; cannot sign with it.
            self._retiring = (self._active.public_key(), now + BOOT_TTL)
            self._active = new

    def retire_old_now(self):
        """Private operator emergency, not available through client's invoke."""
        with self._lock:
            self._retiring = None

    def jwks(self, now):
        with self._lock:
            self._prune(now)
            public = [self._active.public_key()]
            if self._retiring:
                public.append(self._retiring[0])
            keys = []
            for key in public:
                raw = json.loads(RSAAlgorithm.to_jwk(key))
                keys.append({**{k:raw[k] for k in ("kty","n","e")}, "alg":"RS256",
                             "use":"sig","kid":_kid(key)})
            return {"keys":keys}

    def sign(self, profile, audience, required_scope, subject, now, expires):
        # Private issuer only; no client-supplied arbitrary claims.
        ttl = BOOT_TTL if audience == BOOT_AUD and required_scope == BOOT_SCOPE else (
              GAME_TTL if audience == GAME_AUD and required_scope == GAME_SCOPE else 0)
        if (not isinstance(subject,str) or not HEX64.fullmatch(subject)
                or type(now) is not int or type(expires) is not int or not 0 < expires-now <= ttl):
            reject(401,"unauthorized")
        with self._lock:
            claims = {"iss":profile.issuer,"aud":audience,"scope":required_scope,"profile":profile.profile_id,
                      "sub":subject,"iat":now,"exp":expires}
            return jwt.encode(claims, self._active, algorithm="RS256",
                              headers={"kid":_kid(self._active.public_key()),"typ":"JWT"})


def envelope(profile, code, credential):
    return PREFIX + _b64(encode({"v":1,"profile":profile.profile_id,"code":code,
                                 "bootstrapJwt":credential}).encode())


class TrustedProfiles:
    """Local offline profile directory. Unknown profile -> no route, no network.
    Keys belong to the pre-verified profile, not to the invitation.
    """
    def __init__(self):
        self._entries = {}

    def add_verified(self, profile, jwks):
        # Only trusted local operator/provisioning may call; no in-band update.
        old = self._entries.get(profile.profile_id)
        if old and old.profile != profile:
            raise ValueError("profile identity change requires explicit trust")
        if not old and len(self._entries) >= 2:
            raise ValueError("local profile cap")
        self._entries[profile.profile_id] = PublicVerifier(profile,jwks)

    def decode(self, raw, now):
        if not isinstance(raw,str) or len(raw)>MAX_ENVELOPE or not raw.startswith(PREFIX):
            reject(401,"unauthorized")
        b = _json(_unb64(raw[len(PREFIX):],MAX_ENVELOPE))
        if (set(b) != {"v","profile","code","bootstrapJwt"} or type(b["v"]) is not int
                or b["v"] != 1 or not isinstance(b["profile"],str)
                or b["profile"] not in self._entries):
            reject(401,"unauthorized")
        verifier = self._entries[b["profile"]]
        verifier.verify(b["bootstrapJwt"],BOOT_AUD,BOOT_SCOPE,_code_hash(b["code"]),now)
        # Only now supply the configured endpoint; no link opened or HTTP request.
        return {"endpoint":verifier.profile.endpoint,"profile":verifier.profile.profile_id,
                "code":b["code"],"bootstrapJwt":b["bootstrapJwt"]}


class BootstrapService:
    """Single local front door. No transport/listener/Gateway routes.
    The existing SQLite service is a private dependency, not exposed to clients.
    """
    def __init__(self, store, profile, keys):
        self._store, self.profile, self._keys = store, profile, keys

    def _game_result(self, data, bearer=None):
        token = bearer if bearer is not None else data["token"]
        now = self._store._now()
        expiry = min(data["expiresAt"], now+GAME_TTL)
        return {**data,"gameJwt":self._keys.sign(self.profile,GAME_AUD,GAME_SCOPE,_token_hash(token),now,expiry),
                "jwtExpiresAt":expiry}

    def private_master_fixture(self, campaign, label, lifetime=600):
        """Privately provision only a synthetic master; not an invoke action."""
        return self._game_result(self._store.provision_fixture(self.profile.account,campaign,label,lifetime))

    def invoke(self, action, raw, credential=None, bearer=None):
        """Local authorized endpoint analogue, charging malformed auth too.
        refresh requires a still-valid game JWT AND bearer, never only bearer.
        """
        actual = "verify" if action=="refresh" else action
        def authorize(con, op, b, game_bearer, now):
            verifier = PublicVerifier(self.profile,self._keys.jwks(now))
            if action in ("preview","join"):
                if game_bearer is not None:
                    reject(401,"unauthorized")
                ch = _code_hash(b.get("code"))
                verifier.verify(credential,BOOT_AUD,BOOT_SCOPE,ch,now)
                # Independent profile/account binding in the same transaction.
                i = con.execute("SELECT account FROM join_invites WHERE code_hash=?",(ch,)).fetchone()
                if not i or i["account"] != self.profile.account:
                    reject(401,"unauthorized")
            elif action in ("issue","verify","refresh","revoke_invite","revoke_session"):
                th = _token_hash(game_bearer)
                verifier.verify(credential,GAME_AUD,GAME_SCOPE,th,now)
                if scope(b.get("scope"))["accountRef"] != self.profile.account:
                    reject(401,"unauthorized")
            else:
                reject(404,"unavailable")
        status,data = self._store.invoke(actual,raw,bearer,authorize=authorize)
        if status != 200:
            return status,data
        try:
            if action=="issue":
                now = self._store._now()
                exp = min(data["expiresAt"], now+BOOT_TTL)
                token = self._keys.sign(self.profile,BOOT_AUD,BOOT_SCOPE,_code_hash(data["code"]),now,exp)
                return 200,{"inviteId":data["inviteId"],"envelope":envelope(self.profile,data["code"],token),
                            "expiresAt":exp}
            if action=="join":
                return 200,self._game_result(data)
            if action=="refresh":
                return 200,self._game_result(data,bearer)
            return status,data
        except Fault as e:
            return e.status,{"error":e.code}
        except Exception:
            return 503,{"error":"unavailable"}
