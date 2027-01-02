"""05F isolated financial entry contract. Pure dispatch; no listener, SDK driver,
real endpoint, Game integration, production mode or account API.

Normal and explicit recovery paths share the existing 05A/05E service and
account-wide atomic ledger. Private controls are in-process only; publishing
them needs a separately bounded/authenticated physical ingress design.
"""
import hashlib
import hmac
from dataclasses import dataclass

from bootstrap import Profile, SigningKeys, MAX_JWT
from financial_guard import FinancialBootstrapService, RECOVERY_ACTIONS, MAX_RECOVERY, minimum_reserve, TARIFF
from financial_reconciliation import LagFinancialService
from server import response, parse, encode, reject, Fault, fingerprint
from game_contract import GameContract, KINDS, valid_game_op
from compact_store import SQLiteCompactStore

CONTRACT_VERSION=1
NORMAL_ACTIONS=frozenset(("issue","preview","join","verify","refresh","revoke_invite",
    "revoke_session","read","state","watch","events","receipt","submit"))
RECOVERY_ROUTE="/v1/recovery"
NORMAL_ROUTE="/v1/rpc"


class FinancialAdmissionService(LagFinancialService):
    """Route-bound fixture account. Legacy CompactService with the same account
    and original key cannot reopen this authority; no automatic migration.
    """
    def __init__(self,store,account,server_key,deadline,operator_campaign,*,policy,operator_key,clock=None,game_fixture=False):
        if (not isinstance(operator_key,bytes) or len(operator_key)!=32 or
                operator_key==server_key):
            raise ValueError("independent local operator key required")
        self.__operator_digest=hashlib.sha256(operator_key).digest()
        self.game_fixture=game_fixture is True
        if self.game_fixture and (type(store) is not SQLiteCompactStore or not store.game_fixture):
            raise ValueError("explicit SQLite game fixture required")
        self.game=None
        super().__init__(store,account,server_key,deadline,operator_campaign,policy=policy,clock=clock)
        if self.game_fixture:self.game=GameContract(self)

    def _key_identity(self,server_key):
        # Durable account authority binding, key never returned or stored.
        return hashlib.sha256(b"financial-admission-fixture-v1\0"+server_key+self.__operator_digest+(b"\0game07b" if self.game_fixture else b"")).hexdigest()

    def _validate_operation(self,payload):
        if self.game_fixture and isinstance(payload,dict) and payload.get("kind") in KINDS:
            return valid_game_op(payload)
        return super()._validate_operation(payload)

    def _durable_receipt_observed(self,result):
        # Exact pending/claimed readback resolves uncertainty about transport
        # storage, NOT game execution. No new game result is manufactured.
        if self.game_fixture and result.get("mode")=="synthetic-game-fixture":
            return result.get("phase") in ("pending","claimed","terminal","staged","discarded")
        return super()._durable_receipt_observed(result)

    def configure_game_fixture(self,operator_key,master_scope,bearer,epoch,bindings,party_rev,views,paging_enabled=False,property_domain=False,battle_domain=False,records_domain=False):
        if not self.game_fixture or not isinstance(operator_key,bytes) or not hmac.compare_digest(hashlib.sha256(operator_key).digest(),self.__operator_digest):
            reject(403,"forbidden")
        return self.store.transact(lambda tx:self.game.configure(tx,master_scope,bearer,epoch,bindings,party_rev,views,self._now(),paging_enabled,property_domain,battle_domain,records_domain),tag="game-configure")

    def _game(self,tx,action,s,r,a,payload,now):
        if self.game_fixture:
            return self.game.action(tx,action,s,r,a,payload,now)
        return super()._game(tx,action,s,r,a,payload,now)

    def _duplicate_inflight(self,tx,r,matching):
        # A concurrent duplicate cannot fence out the original admitted work.
        # Unknown commits still latch immediately, as in 05A.
        if any(row["state"]=="unknown" for row in matching):
            super()._duplicate_inflight(tx,r,matching)

    def _metrics_for_tx(self,tx,r,now,pending_charge=0):
        snap,problem=super()._metrics_for_tx(tx,r,now,pending_charge)
        if problem:return snap,problem
        # The 150s model already used for reserve is an isolated timeout/stop
        # threshold, not a proven native provider deadline or proof of failure.
        if any(a["state"]=="reserved" and now-a["ts"]>=150 for a in self._attempts(tx)):
            return snap,"reservation_timeout_unknown"
        return snap,None

    def _confirm_receipt(self,tx,op):
        # Process crash after business commit but before ledger finish can leave
        # a reserved row. Exact receipt proves operation outcome, not cost.
        # Financial hold remains until proven aggregate inclusion.
        identity=(op["scope"]["campaignId"],op["scope"]["actorId"],op["id"],fingerprint(op))
        for row in self._attempts(tx):
            if row["state"] in ("unknown","reserved") and tuple(row[k] for k in ("campaign","actor","op_id","op_fp"))==identity:
                self._receipt_finish_row(tx,row)

    def _status(self,tx,r,now):
        view=super()._status(tx,r,now)
        current=self._guard(tx)
        try:resume_problem=self._resume_problem(tx,current,now)
        except Fault:resume_problem="emergency_stop"
        rows=self._attempts(tx); recovery=[a for a in rows if a["mode"]=="recovery"]
        remaining=max(0,min(MAX_RECOVERY-len(recovery),
            (self.policy.recovery_budget-sum(a["cost"] for a in recovery))//self.policy.reserve))
        if view["permanentStop"] or any(a["state"] in ("reserved","unknown") for a in recovery):remaining=0
        # Read-only contract built in same authenticated transaction. No second
        # guard; actual resume still rechecks the exact same helper and fence.
        return {**view,"canResume":bool(view["paused"] and not resume_problem),
                "resumeProblem":resume_problem,"recoveryUsed":len(recovery),"recoveryRemaining":remaining,
                "reserveMicro":self.policy.reserve,"minimumReserveMicro":minimum_reserve(),
                "dayMicro":self.policy.day,"externalCeilingMicro":self.policy.external_ceiling,
                "quotaReference":{**{k:{"value":v,"source":"documented_account_calendar_month_limit"}
                                    for k,v in TARIFF["freeLimits"].items()},
                                  "ydbStorageGiBH":{"value":TARIFF["freeStorageGiB"],"unit":"GiB-month","source":"documented_account_calendar_month_limit"}}}

    def emergency_stop(self,operator_key=None):
        # Existing atomic permanent stop; independent of game JWT/lease/deadline,
        # financial budget and missing billing evidence. No transport route.
        if (not isinstance(operator_key,bytes) or len(operator_key)!=32 or
                not hmac.compare_digest(hashlib.sha256(operator_key).digest(),self.__operator_digest)):
            reject(403,"forbidden")
        return super().emergency_stop()


def _headers(raw):
    if not isinstance(raw,dict) or len(raw)>12:reject(400,"invalid")
    result={}
    for k,v in raw.items():
        if not isinstance(k,str) or not isinstance(v,str) or len(k)>64 or len(v)>MAX_JWT+16:
            reject(400,"invalid")
        key=k.lower()
        if key in result or key not in ("authorization","x-game-session","content-type"):
            reject(400,"invalid")
        result[key]=v
    if "content-type" in result and result["content-type"]!="application/json":
        reject(400,"invalid")
    return result


class FinancialGateway:
    """One allowlisted entry with separate trusted local controls. It accepts
    only the new account-bound service and configured synthetic Profile.
    No legacy store/service, JWT claims from requestContext, cookies, query
    strings, WebSockets, raw IAM/deployment or unguarded business callbacks.
    """
    def __init__(self,service,profile,keys,*,fixture_only=False):
        if (fixture_only is not True or type(service) is not FinancialAdmissionService or
                type(profile) is not Profile or profile.account!=service.account or
                type(keys) is not SigningKeys):
            raise ValueError("isolated route configuration required")
        self.__service=service
        self.__bootstrap=FinancialBootstrapService(service,profile,keys)

    def dispatch(self,event):
        try:
            if not isinstance(event,dict) or not set(event)<={"path","httpMethod","headers","body","isBase64Encoded"}:
                reject(400,"invalid")
            path=event.get("path")
            if path not in (NORMAL_ROUTE,RECOVERY_ROUTE):reject(404,"unavailable")
            if event.get("httpMethod")!="POST" or event.get("isBase64Encoded",False) is not False:
                reject(400,"invalid")
            headers=_headers(event.get("headers",{}))
            body=parse(event.get("body"))
            if set(body)!={"action","request"} or not isinstance(body["request"],dict) or not isinstance(body["action"],str):
                reject(400,"invalid")
            action=body["action"]
            if action not in (RECOVERY_ACTIONS if path==RECOVERY_ROUTE else NORMAL_ACTIONS):
                reject(404,"unavailable")
            auth=headers.get("authorization","")
            jwt=auth[7:] if auth.startswith("Bearer ") else None
            bearer=headers.get("x-game-session")
            raw=encode(body["request"])
            # Recognized bounded requests with missing/invalid identity follow
            # 05A admission too; syntactic/unknown path rejections before this
            # cost-incurring gate remain external exposure, not claimed zero.
            if path==RECOVERY_ROUTE:
                status,data=self.__bootstrap.recover(action,raw,jwt,bearer)
            else:
                status,data=self.__bootstrap.invoke(action,raw,jwt,bearer)
            # Ordinary data is the unchanged scope-authorized game contract.
            # No financial details, reservation IDs, internal errors or secrets.
            return response(status,data)
        except Fault as e:return response(e.status,{"error":e.code})
        except Exception:return response(503,{"error":"unavailable"})

    def private_master_fixture(self,campaign,label,lifetime=600):
        return self.__bootstrap.private_master_fixture(campaign,label,lifetime)

    def private_control(self,action,raw,credential,bearer):
        """In-process authenticated operator interface, deliberately not a public
        dispatch path. A future remote control plane needs its own independent
        bounded ingress/cost envelope. No controls on public player routes."""
        if action not in ("status","pause","resume"):return 403,{"error":"forbidden"}
        try:
            body=parse(raw)
            if set(body)!=( {"scope","epoch"} if action=="status" else {"scope","epoch","fence"}):
                return 400,{"error":"invalid"}
            status,data=self.__bootstrap.control(action,raw,credential,bearer)
            if status==200 and action=="status":
                return 200,{"contractVersion":CONTRACT_VERSION,"kind":"gm-financial","mode":"synthetic-fixture","view":data}
            return status,data
        except Fault as e:return e.status,{"error":e.code}
        except Exception:return 503,{"error":"unavailable"}

    def operator_stop(self,operator_key):
        try:
            self.__service.emergency_stop(operator_key)
            return 200,{"stopped":True}
        except Fault as e:return e.status,{"error":e.code}
        except Exception:return 503,{"error":"unavailable"}


def public_fixture_status(gm_projection):
    """Safe projection for a simulated player, not a way to fetch private GM
    status. No account, money, quota, fence, reasons referencing financial data,
    peer queue, role or server credentials. Client owns its own outbox."""
    if (not isinstance(gm_projection,dict) or gm_projection.get("contractVersion")!=CONTRACT_VERSION or
            gm_projection.get("kind")!="gm-financial"):raise ValueError("fixture projection required")
    view=gm_projection["view"]
    return {"contractVersion":CONTRACT_VERSION,"kind":"player-status","mode":"synthetic-fixture",
            "paused":bool(view["paused"] or view["critical"] or view["permanentStop"]),
            "reason":"paused" if view["paused"] or view["critical"] or view["permanentStop"] else "ready"}


def production_dispatch(event):
    """Deliberately no setup and no path to a provider. 05F/05G cannot activate
    real cloud transport, even with a valid-looking payload/config."""
    return response(503,{"error":"production_disabled"})
