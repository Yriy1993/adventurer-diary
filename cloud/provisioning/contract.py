"""CLOUD-06B synthetic provisioning contract. Standard library only.
Not executable IaC, no production provider or credentials. All money in micro-RUB.
"""
from __future__ import annotations
from dataclasses import dataclass, asdict
from hashlib import sha256
import json
import re
from typing import Protocol, Literal

VERSION = 1
TARGET = 50_000_000
RECOVERY = 1_000_000
FRESH = 300
APPROVAL_TTL = 120
MAX_ATTEMPTS = 3
MAX_RUN_SECONDS = 60
MAX_STEPS = 10
PERMISSIONS = ("scope.read", "billing.read", "quota.read", "sa.create",
               "db.create", "secret.metadata.create", "grant.create",
               "schema.create", "function.create", "gateway.closed.create",
               "owned.rollback", "operation.read")
QUOTAS = (("service_accounts", 2), ("database", 1), ("secret_ref", 1),
          ("function", 1), ("gateway", 1), ("grants", 3), ("schema", 1))
ID = re.compile(r"fx-[a-z0-9][a-z0-9-]{0,35}\Z")
HEX = re.compile(r"[0-9a-f]{64}\Z")
# These are local mock configuration values, not verified effective provider limits.
_GRAPH = (
    ("runtime-sa", (), {"keys": 0, "admin": False}),
    ("gateway-sa", (), {"keys": 0, "admin": False}),
    ("database", (), {"mode": "serverless", "provisioned_ru": 0, "ru_s": 10, "storage_gib": 1}),
    ("secret-ref", ("runtime-sa",), {"metadata_only": True, "versions": 1}),
    ("runtime-db-grant", ("runtime-sa", "database"), {"role": "fixture-dml-only", "scope": "exact-db"}),
    ("runtime-secret-grant", ("runtime-sa", "secret-ref"), {"role": "fixture-payload-reader", "scope": "exact-secret"}),
    ("schema", ("database",), {"schema": "compact-financial-draft-v1", "data": "synthetic-only"}),
    ("function", ("runtime-sa", "database", "schema", "runtime-db-grant", "runtime-secret-grant"),
     {"private": True, "public": False, "memory_mib": 256, "timeout_s": 15, "concurrency": 1,
      "warm": 0, "triggers": 0, "production_enabled": False, "batch": False, "push": False}),
    ("gateway-invoker-grant", ("gateway-sa", "function"), {"role": "functions.functionInvoker", "scope": "exact-function"}),
    ("gateway", ("gateway-sa", "function", "gateway-invoker-grant"),
     {"transport": "https", "routes": "rpc,recovery", "jwt": True, "closed": True, "ws": False, "sws": False}),
)


class Blocked(Exception):
    """Fixed code only. Never include remote error text, inputs or credentials."""


def fail(code: str):
    raise Blocked(code)


def canonical(x) -> str:
    return json.dumps(x, sort_keys=True, separators=(",", ":"), ensure_ascii=True, allow_nan=False)


def digest(x) -> str:
    return sha256(canonical(x).encode()).hexdigest()


def fixture_id(x) -> bool:
    return type(x) is str and ID.fullmatch(x) is not None


def hash_id(x) -> bool:
    return type(x) is str and HEX.fullmatch(x) is not None


def bounded_int(x, lo=0, hi=10**12) -> bool:
    return type(x) is int and lo <= x <= hi


@dataclass(frozen=True)
class Scope:
    account: str
    cloud: str
    folder: str
    region: str = "ru-central1"
    provider: str = "yandex-mock"

    def __post_init__(self):
        if (not all(fixture_id(x) for x in (self.account, self.cloud, self.folder))
                or self.region != "ru-central1" or self.provider != "yandex-mock"):
            fail("scope_invalid")


@dataclass(frozen=True)
class Step:
    key: str
    name: str
    deps: tuple[str, ...]
    config_json: str
    labels: tuple[tuple[str, str], ...]

    @property
    def fingerprint(self) -> str:
        return digest(asdict(self))


def manifest(scope: Scope, installation: str, run: str, package_digest: str, schema_digest: str) -> tuple[Step, ...]:
    if (type(scope) is not Scope or not fixture_id(installation) or not fixture_id(run)
            or not hash_id(package_digest) or not hash_id(schema_digest)):
        fail("manifest_invalid")
    namespace = digest([asdict(scope), installation, run])[:16]
    out = []
    for key, deps, config in _GRAPH:
        config = dict(config)
        if key == "function":
            config["artifact_digest"] = package_digest
        if key == "schema":
            config["artifact_digest"] = schema_digest
        labels = (("adventure-managed", "provision-v1"), ("install", installation), ("run", run), ("component", key))
        out.append(Step(key, "fx-adv-" + namespace + "-" + key, deps, canonical(config), labels))
    return tuple(out)


@dataclass(frozen=True)
class Preflight:
    scope: Scope
    revision: int
    observed: int
    billing_active: bool | None
    permissions: tuple[str, ...]
    quotas: tuple[tuple[str, int | None], ...]
    other_cost: int | None
    projected_cost: int | None
    currency: str = "RUB"
    quality: str = "synthetic-estimate"

    def validate(self, now: int):
        if type(self.scope) is not Scope or not bounded_int(self.revision) or not bounded_int(self.observed):
            fail("preflight_invalid")
        if not bounded_int(now) or not 0 <= now - self.observed <= FRESH:
            fail("preflight_stale")
        if self.billing_active is not True:
            fail("billing_unavailable")
        if type(self.permissions) is not tuple or tuple(sorted(self.permissions)) != tuple(sorted(PERMISSIONS)):
            fail("permission_missing")
        if type(self.quotas) is not tuple or len(self.quotas) != len(QUOTAS):
            fail("quota_unavailable")
        try:
            q = dict(self.quotas)
        except (ValueError, TypeError):
            fail("quota_unavailable")
        if set(q) != set(dict(QUOTAS)) or any(not bounded_int(q[k]) or q[k] < n for k, n in QUOTAS):
            fail("quota_unavailable")
        if (self.currency != "RUB" or self.quality != "synthetic-estimate"
                or not bounded_int(self.other_cost, 0, TARGET) or not bounded_int(self.projected_cost, 1, TARGET)):
            fail("cost_unavailable")
        if self.other_cost + self.projected_cost + RECOVERY > TARGET:
            fail("budget_exceeded")

    @property
    def facts(self) -> str:
        x = asdict(self)
        del x["observed"]
        return digest(x)


@dataclass(frozen=True)
class Plan:
    scope: Scope
    installation: str
    run: str
    package_digest: str
    schema_digest: str
    preflight: Preflight
    steps: tuple[Step, ...]
    version: int = VERSION
    target: int = TARGET
    recovery: int = RECOVERY
    production_enabled: bool = False

    @property
    def body(self) -> str:
        return canonical(asdict(self))

    @property
    def fingerprint(self) -> str:
        return digest(asdict(self))

    def validate(self, now: int):
        if (type(self.scope) is not Scope or type(self.preflight) is not Preflight or self.scope != self.preflight.scope
                or type(self.version) is not int or self.version != VERSION or self.target != TARGET
                or self.recovery != RECOVERY or self.production_enabled is not False
                or self.steps != manifest(self.scope, self.installation, self.run, self.package_digest, self.schema_digest)):
            fail("plan_invalid")
        self.preflight.validate(now)

    @classmethod
    def from_body(cls, raw: str):
        try:
            d = json.loads(raw)
            pf = d.pop("preflight")
            pf["scope"] = Scope(**pf["scope"])
            pf["permissions"] = tuple(pf["permissions"])
            pf["quotas"] = tuple(tuple(a) for a in pf["quotas"])
            d["preflight"] = Preflight(**pf)
            d["scope"] = Scope(**d["scope"])
            steps = []
            for s in d["steps"]:
                s["deps"] = tuple(s["deps"])
                s["labels"] = tuple(tuple(x) for x in s["labels"])
                steps.append(Step(**s))
            d["steps"] = tuple(steps)
            p = cls(**d)
            if p.body != raw:
                fail("journal_invalid")
            return p
        except (TypeError, ValueError, KeyError, AttributeError):
            fail("journal_invalid")


@dataclass(frozen=True)
class Intent:
    plan_digest: str
    preflight_facts: str
    journal_id: str
    scope: Scope
    step: Step
    dependencies: tuple[tuple[str, str], ...]

    @property
    def request_id(self) -> str:
        return digest(["create", self.plan_digest, self.journal_id, self.step.key])

    @property
    def proof(self) -> str:
        return digest(asdict(self))


@dataclass(frozen=True)
class Resource:
    resource_id: str
    intent: Intent


ObservationStatus = Literal["found", "absent", "unknown", "conflict", "deleted"]


@dataclass(frozen=True)
class Observation:
    status: ObservationStatus
    resource: Resource | None = None


class ProvisioningProvider(Protocol):
    """Future implementers must prove exact absence and operation ownership.
    Only the local MockProvider is accepted by the current orchestrator.
    """
    def preflight(self, scope: Scope, now: int) -> Preflight: ...
    def name_available(self, scope: Scope, name: str) -> bool: ...
    def installation_available(self, scope: Scope, installation: str) -> bool: ...
    def create(self, intent: Intent) -> None: ...
    def observe_create(self, intent: Intent) -> Observation: ...
    def inspect_owned(self, resource_id: str, intent: Intent) -> Observation: ...
    def delete(self, resource_id: str, intent: Intent, request_id: str) -> None: ...
    def observe_delete(self, resource_id: str, intent: Intent, request_id: str) -> Observation: ...
