"""CLOUD-05A, SQLite-only extension of CompactService admission.
No provider API, listener, native migration, credentials or runtime integration.
All costs are integer micro-RUB estimates until trusted per-attempt settlement.
"""
import json
import math
import secrets
import sqlite3
from dataclasses import dataclass, asdict
from datetime import datetime, timezone, timedelta
from decimal import Decimal, ROUND_CEILING
from hashlib import sha256

from compact_service import CompactService, READ_ACTIONS
from compact_store import SQLiteCompactStore, UnknownCommit
from financial_rows import ROWS, FinancialRecorderStore
from bootstrap import BootstrapService, PublicVerifier, GAME_AUD, GAME_SCOPE
from invite_sessions import _token_hash, _code_hash, RATE_WINDOW, RATE_LIMIT
from server import Fault, reject, parse, encode, valid_id, MAX_BODY, MAX_REQUESTS, validate_op, fingerprint

MICRO = 1_000_000
TZ = timezone(timedelta(hours=3))
TARIFF = {
    "version": "ru-2027-01-02", "currency": "RUB", "timezone": "UTC+03:00",
    "functionInvocationPerMillion": "18.97", "functionGiBH": "6.48",
    "ydbRUPerMillion": "24.64", "gatewayRequestPerMillion": "142.30",
    "ydbStorageGiBHour":None,"loggingPerGiB":None,"egressPerGiB":None,
    "freeLimits": {"functionCalls": 1_000_000, "functionGiBH": 10,
                   "ydbRU": 1_000_000, "gatewayCalls": 100_000},
    "sources": ["https://yandex.cloud/ru/docs/functions/pricing",
                "https://yandex.cloud/ru/docs/ydb/pricing/serverless",
                "https://yandex.cloud/ru/docs/api-gateway/pricing",
                "https://yandex.cloud/ru/docs/billing/concepts/serverless-free-tier"],
}
# Storage free tier is 1 GiB average/month, not fixed 744 hours across months.
# Require the source to specify its actual period and reported limit.
QUOTA_UNITS = {"functionCalls":"call", "functionGiBH":"GiB*h", "ydbRU":"RU",
               "gatewayCalls":"request", "ydbStorageGiBH":"GiB*h"}
TARIFF["freeStorageGiB"] = 1
MONEY_FIELDS = ("charges", "discounts", "grantsApplied", "grantRemaining", "payable", "forecast")
CRITICAL = ("charges", "payable")
MAX_VALUE = 10**12
MAX_AUDIT = 64
MAX_RECOVERY = 5
RECOVERY_ACTIONS = {"receipt", "read", "state"}


def positive_int(n, maxval=MAX_VALUE):
    return type(n) is int and 0 < n <= maxval


def money(n):
    if type(n) not in (int, float) or not math.isfinite(n) or not 0 <= n <= MAX_VALUE:
        raise ValueError("invalid money")
    return int((Decimal(str(n))*MICRO).to_integral_value(rounding=ROUND_CEILING))


def calendar(now):
    d = datetime.fromtimestamp(now, TZ)
    start = datetime(d.year,d.month,1,tzinfo=TZ)
    end = datetime(d.year+(d.month==12),d.month%12+1,1,tzinfo=TZ)
    day = datetime(d.year,d.month,d.day,tzinfo=TZ)
    return int(start.timestamp()), int(end.timestamp()), int(day.timestamp())


def measurement(m):
    if not isinstance(m,dict) or set(m)!={"value","quality","asOf"}:
        raise ValueError("measurement")
    q,t,v = m["quality"],m["asOf"],m["value"]
    if q not in ("actual","estimate","unavailable") or (t is not None and
            (type(t) is not int or not 0<=t<=2**53-1)):
        raise ValueError("quality/time")
    if q=="unavailable":
        if v is not None: raise ValueError("unavailable not zero")
    else:
        money(v)
        if t is None: raise ValueError("asOf")
    return m.copy()


def usage_snapshot(raw, account, now, max_age):
    """Same wire field names/quality as cloud/finance.mjs; ms timestamps.
    Return whitelist-only snapshot and critical failure, never estimate as actual.
    """
    required={"providerId","accountRef","currency","scope","timezone","updatedAt",
              "billingPeriodStart","billingPeriodEnd","quotas",*MONEY_FIELDS}
    if not isinstance(raw,dict) or set(raw)!=required:
        raise ValueError("snapshot fields")
    if (raw["providerId"],raw["accountRef"],raw["currency"],raw["scope"],raw["timezone"]) != (
            "yandex",account,"RUB","account","UTC+03:00"):
        raise ValueError("scope")
    for k in ("updatedAt","billingPeriodStart","billingPeriodEnd"):
        if raw[k] is not None and (type(raw[k]) is not int or not 0<=raw[k]<=2**53-1):raise ValueError("period timestamp")
    if raw["updatedAt"] is None:raise ValueError("updatedAt")
    start,end,_=calendar(now); ms=now*1000
    age=max_age*1000
    def fresh(t):
        return type(t) is int and start*1000 <= t <= ms and ms-t<=age
    failure=None
    if (raw["billingPeriodStart"],raw["billingPeriodEnd"])!=(start*1000,end*1000):
        failure="period"
    if not fresh(raw["updatedAt"]): failure="stale"
    snap={k:raw[k] for k in required-{"quotas",*MONEY_FIELDS}}
    if not isinstance(raw["quotas"],list) or len(raw["quotas"])!=len(QUOTA_UNITS):
        raise ValueError("quota set")
    snap["quotas"]=[]; seen=set()
    for q in raw["quotas"]:
        if not isinstance(q,dict) or set(q)!={"id","unit","periodStart","periodEnd","consumed","freeLimit"}:
            raise ValueError("quota fields")
        key=q["id"]
        for k in ("periodStart","periodEnd"):
            if type(q[k]) is not int or not 0<=q[k]<=2**53-1:raise ValueError("quota period")
        if not isinstance(key,str) or key in seen or QUOTA_UNITS.get(key)!=q["unit"]: raise ValueError("quota identity")
        seen.add(key)
        row={**q,"consumed":measurement(q["consumed"]),"freeLimit":measurement(q["freeLimit"])}
        if (row["periodStart"],row["periodEnd"])!=(start*1000,end*1000):
            failure="period"
        for m in (row["consumed"],row["freeLimit"]):
            if m["quality"]!="actual" or not fresh(m["asOf"]): failure="quota_unknown_or_stale"
        snap["quotas"].append(row)
    for k in MONEY_FIELDS:
        snap[k]=measurement(raw[k])
        if k in CRITICAL and (snap[k]["quality"]!="actual" or not fresh(snap[k]["asOf"])):
            failure="billing_unknown_or_stale"
    return snap,failure


def minimum_reserve():
    """Conservative estimate under 04F resource settings, no free/grant.
    RU/s plus 300s burst is not a guaranteed provider hard ceiling.
    """
    base=(Decimal(TARIFF["functionGiBH"])*Decimal("0.25")*150/3600
          +Decimal(TARIFF["functionInvocationPerMillion"])/MICRO
          +Decimal(TARIFF["gatewayRequestPerMillion"])/MICRO
          +Decimal(TARIFF["ydbRUPerMillion"])*10*(150+300)/MICRO
          +Decimal("0.02"))
    return int((base*MICRO).to_integral_value(rounding=ROUND_CEILING))


@dataclass(frozen=True)
class Policy:
    # Example conservative local limits, not provider hard caps.
    month: int = 50*MICRO
    day: int = 10*MICRO
    reserve: int = 200_000
    recovery_budget: int = MICRO
    freshness: int = 300
    thresholds: tuple = (70,90,100)
    # Scope limits in order account, campaign, actor, session.
    rates: tuple = (RATE_LIMIT,20,10,10)
    bytes10s: tuple = (RATE_LIMIT*MAX_BODY,20*MAX_BODY,10*MAX_BODY,10*MAX_BODY)
    inflight: tuple = (4,3,2,2)
    daily: tuple = (10*MICRO,6*MICRO,3*MICRO,3*MICRO)
    monthly: tuple = (49*MICRO,30*MICRO,15*MICRO,15*MICRO)
    def __post_init__(self):
        if not all(positive_int(v,10**9) for v in (self.month,self.day,self.reserve,self.recovery_budget,self.freshness)):
            raise ValueError("policy values")
        if self.reserve < minimum_reserve() or self.reserve > self.recovery_budget or self.recovery_budget>=self.month or self.day>self.month:
            raise ValueError("policy budget")
        if len(self.thresholds)!=3 or not all(positive_int(v,100) for v in self.thresholds) or tuple(sorted(set(self.thresholds)))!=self.thresholds or self.thresholds[-1]!=100 or self.thresholds[0]<=0:
            raise ValueError("thresholds")
        for limits in (self.rates,self.bytes10s,self.inflight,self.daily,self.monthly):
            if len(limits)!=4 or not all(positive_int(v,10**9) for v in limits):
                raise ValueError("scope limits")
        if self.rates[0]>RATE_LIMIT or self.inflight[0]>MAX_REQUESTS:
            raise ValueError("legacy caps")
    @property
    def key(self):
        return sha256(encode({"policy":asdict(self),"tariff":TARIFF["version"]}).encode()).hexdigest()


DDL = """
CREATE TABLE IF NOT EXISTS fg_control(
 account TEXT PRIMARY KEY, policy TEXT NOT NULL, operator_campaign TEXT NOT NULL,
 fence INTEGER NOT NULL, paused INTEGER NOT NULL, reason TEXT NOT NULL,
 last_now INTEGER NOT NULL, snapshot TEXT, command_count INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS fg_attempt(
 account TEXT NOT NULL, attempt TEXT NOT NULL, campaign TEXT NOT NULL,
 actor TEXT NOT NULL, session TEXT NOT NULL, ts INTEGER NOT NULL, bytes INTEGER NOT NULL,
 mode TEXT NOT NULL, reserved INTEGER NOT NULL, cost INTEGER NOT NULL,
 state TEXT NOT NULL, fence INTEGER NOT NULL, op_id TEXT NOT NULL, op_fp TEXT NOT NULL,
 evidence TEXT, PRIMARY KEY(account,attempt));
CREATE TABLE IF NOT EXISTS fg_audit(
 account TEXT NOT NULL, seq INTEGER NOT NULL, action TEXT NOT NULL, ts INTEGER NOT NULL,
 fence INTEGER NOT NULL, PRIMARY KEY(account,seq));
"""



class FinancialCompactService(CompactService):
    """Same control, budget, roles, game transaction and receipts as 04A.
    New ledger derives scoped counters from bounded rows, not parallel counters.
    """
    def __init__(self,store,account,server_key,deadline,operator_campaign,policy=Policy(),clock=None):
        if type(store) not in (SQLiteCompactStore,FinancialRecorderStore): raise ValueError("SQLite or explicit local SDK recorder only")
        if type(self) is FinancialCompactService and getattr(policy,"fixture_only",False):
            raise ValueError("candidate policy requires isolated candidate service")
        super().__init__(store,account,server_key,deadline,clock)
        self.operator_campaign=valid_id(operator_campaign)
        self.policy=policy
        with sqlite3.connect(store.path) as con: con.executescript(DDL)
        self.initialize_fixture()
        def init(tx):
            r=self._guard(tx)
            if r:
                if r["policy"]!=policy.key or r["operator_campaign"]!=self.operator_campaign:
                    raise ValueError("explicit policy migration required")
            else:
                if tx.get("budget",(self.account,))["requests"]!=0:
                    raise ValueError("existing activity requires explicit migration")
                ROWS.insert(tx,"control",{"account":self.account,"policy":policy.key,"operator_campaign":self.operator_campaign,
                    "fence":0,"paused":1,"reason":"initial_metrics","last_now":self._now(),"snapshot":None,"command_count":0})
        self.store.transact(init,tag="finance-init")

    def _guard(self,tx):
        return ROWS.get(tx,"control",(self.account,))

    def _time(self,tx,r):
        now=self._now()
        if now<r["last_now"]: reject(503,"unavailable")
        ROWS.update(tx,"control",(self.account,),{"last_now":now})
        return now

    def _latch(self,tx,r,reason):
        # Fresh point read within the same transaction, exact monotone fence.
        r=self._guard(tx)
        if not r["paused"] or r["reason"]!=reason:
            ROWS.update(tx,"control",(self.account,),{"paused":1,"reason":reason,"fence":r["fence"]+1})

    def _metrics(self,r,now):
        try:return usage_snapshot(json.loads(r["snapshot"]),self.account,now,self.policy.freshness)
        except (ValueError,TypeError,KeyError,OverflowError):return None,"metrics_unavailable"

    def _metrics_for_tx(self,tx,r,now,pending_charge=0):
        """05A default unchanged; optional isolated reconciliation hook."""
        return self._metrics(r,now)

    def _account_month_extra(self,rows,now,snap):
        return max(money(snap["charges"]["value"]),money(snap["payable"]["value"]))

    def _attempts(self,tx):
        # Bounded by MAX_REQUESTS normal and MAX_RECOVERY recovery; never evict.
        rows=ROWS.attempts(tx,self.account)
        if len(rows)>MAX_REQUESTS+MAX_RECOVERY: reject(503,"unavailable")
        return rows

    def _scope(self,tx,action,b,bearer,now):
        if action in ("preview","join"):
            i=tx.get("invite_code",(self.account,_code_hash(b["code"])))
            return (i["campaign"],"","") if i else ("","","")
        s,r,_=self._auth(tx,b["scope"],bearer,now)
        return s["campaignId"],s["actorId"],r["session_id"]

    def _limits(self,rows,keys,now,size,snap,mode):
        p=self.policy; start,_,day=calendar(now)
        if mode=="recovery":
            rr=[r for r in rows if r["mode"]=="recovery"]
            return ("recovery_limit" if len(rr)>=MAX_RECOVERY or
                    sum(r["cost"] for r in rr)+p.reserve>p.recovery_budget or
                    any(r["state"] in ("reserved","unknown") for r in rr) else None)
        rr=[r for r in rows if r["mode"]=="normal"]
        for i,k in enumerate(("",*keys)):
            if i and not k: continue
            field=("","campaign","actor","session")[i]
            group=rr if not i else [r for r in rr if r[field]==k and (i==1 or r["campaign"]==keys[0])]
            recent=[r for r in group if r["ts"]//RATE_WINDOW==now//RATE_WINDOW]
            if i and len(recent)>=p.rates[i]: return "scope_rate"
            # Account request rate uses existing budget.window_count; do not duplicate it.
            if sum(r["bytes"] for r in recent)+size>p.bytes10s[i]:return "scope_volume"
            if sum(r["state"] in ("reserved","unknown") for r in group)>=p.inflight[i]:return "concurrency"
            cost_group=[r for r in group if not i or r["state"]!="denied"]
            if sum(r["cost"] for r in cost_group if r["ts"]>=day or r["state"] in ("reserved","unknown"))+p.reserve>min(p.day,p.daily[i]):return "daily_limit"
            monthly=sum(r["cost"] for r in cost_group if r["ts"]>=start or r["state"] in ("reserved","unknown"))+p.reserve
            if not i:
                # Conservative: provider aggregate may overlap ledger; do not subtract without attributed proof.
                monthly+=self._account_month_extra(rows,now,snap)
            cap=min(p.month-p.recovery_budget,p.monthly[i])
            if monthly>cap:return "monthly_limit"
        return None

    def _record(self,tx,id,keys,now,size,mode,hold,state,fence,op=None):
        ROWS.insert(tx,"attempt",dict(zip(("account","attempt","campaign","actor","session","ts","bytes","mode",
            "reserved","cost","state","fence","op_id","op_fp","evidence"),
            (self.account,id,*keys,now,size,mode,hold,hold,state,fence,
             op["id"] if op else "",fingerprint(op) if op else "",None))))

    def _duplicate_inflight(self,tx,r,matching):
        # 05A behavior remains conservative. A routed fixture may distinguish
        # concurrent reservation from already unknown commit.
        self._latch(tx,r,"unresolved_operation")

    def _validate_operation(self,payload):
        return validate_op(payload)

    def _durable_receipt_observed(self,result):
        return result.get("receipt") is not None

    def _reserve(self,tx,action,raw,bearer,authorize,id,mode):
        r=self._guard(tx); now=self._now()
        if now<r["last_now"]:
            self._latch(tx,r,"clock_skew"); return (503,"unavailable")
        now=self._time(tx,r)
        rows=self._attempts(tx)
        # Recovery intentionally uses separate tiny budget, no bypass of game auth/control.
        if mode=="normal":
            try:self._charge(tx)
            except Fault as e:return (e.status,e.code)
        else:
            self._control(tx)
            if action not in RECOVERY_ACTIONS:return (403,"forbidden")
            if self._limits(rows,("","",""),now,0,None,mode):return (429,"quota")
        if any(x["attempt"]==id for x in rows):return (409,"id_collision")
        # No unbounded decoding/retention. Oversized strings rejected by existing parse.
        size=min(len(raw.encode("utf-8",errors="replace")) if isinstance(raw,str) and len(raw)<=MAX_BODY else MAX_BODY+1,MAX_BODY+1)
        snap,problem=self._metrics_for_tx(tx,r,now,pending_charge=int(mode=="normal"))
        if mode=="normal" and (r["paused"] or problem):
            if problem:self._latch(tx,r,problem)
            self._record(tx,id,("","",""),now,size,mode,0,"denied",r["fence"])
            return (429,"quota")
        if mode=="normal":
            if tx.get("budget",(self.account,))["window_count"]>self.policy.rates[0]:
                self._record(tx,id,("","",""),now,size,mode,0,"denied",r["fence"])
                return (429,"quota")
            problem=self._limits(rows,("","",""),now,size,snap,mode)
            if problem:
                if problem in ("daily_limit","monthly_limit"):self._latch(tx,r,problem)
                self._record(tx,id,("","",""),now,size,mode,0,"denied",r["fence"])
                return (429,"quota")
        keys=("","",""); op=None
        try:
            if size>MAX_BODY:reject(400,"invalid")
            b=parse(raw)
            if authorize is None:reject(401,"unauthorized")
            authorize(tx,action,b,bearer,now)
            keys=self._scope(tx,action,b,bearer,now)
            if action=="submit":
                op=self._validate_operation(b["payload"])
                matching=[x for x in rows if x["campaign"]==keys[0] and x["actor"]==keys[1] and x["op_id"]==op["id"] and x["state"] in ("unknown","reserved")]
                if matching:
                    self._duplicate_inflight(tx,r,matching)
                    reject(409,"conflict")
        except (Fault,KeyError,TypeError,ValueError) as e:
            self._record(tx,id,keys,now,size,mode,self.policy.reserve,"denied",r["fence"])
            return (e.status,e.code) if isinstance(e,Fault) else (400,"invalid")
        problem=self._limits(rows,keys,now,size,snap,mode)
        if problem:
            # Account admission/auth costs already attempted; hold conservative reserve.
            self._record(tx,id,keys,now,size,mode,self.policy.reserve,"denied",r["fence"])
            if problem in ("daily_limit","monthly_limit") and not keys[0]:self._latch(tx,r,problem)
            return (429,"quota")
        self._record(tx,id,keys,now,size,mode,self.policy.reserve,"reserved",r["fence"],op)
        return (200,r["fence"])

    def _finish(self,tx,id,state):
        if state=="unknown":self._latch(tx,self._guard(tx),"unknown_commit")
        row=ROWS.get(tx,"attempt",(self.account,id))
        if row and row["state"]=="reserved":
            ROWS.update(tx,"attempt",(self.account,id),{"state":state})

    def _receipt_finish_row(self,tx,row):
        ROWS.update(tx,"attempt",(self.account,row["attempt"]),{"state":"done"})

    def _confirm_receipt(self,tx,op):
        # Bounded account prefix read then exact PK writes, no arbitrary native scan.
        identity=(op["scope"]["campaignId"],op["scope"]["actorId"],op["id"],fingerprint(op))
        for row in self._attempts(tx):
            if row["state"]=="unknown" and tuple(row[k] for k in ("campaign","actor","op_id","op_fp"))==identity:
                self._receipt_finish_row(tx,row)

    def _call(self,action,raw,bearer,authorize,mode,attempt_id):
        id=valid_id(attempt_id or secrets.token_hex(16))
        try:
            status,gate=self.store.transact(lambda tx:self._reserve(tx,action,raw,bearer,authorize,id,mode),tag="financial-admission")
            if status!=200:return status,{"error":gate}
        except UnknownCommit:
            try:self.store.transact(lambda tx:self._latch(tx,self._guard(tx),"unknown_admission"),tag="financial-pause")
            except Exception:pass
            return 503,{"error":"unknown_commit"}
        except Fault as e:return e.status,{"error":e.code}
        except Exception:return 503,{"error":"storage"}
        state="done"
        try:
            def work(tx):
                now=self._now(); r=self._guard(tx)
                self._control(tx)
                if now<r["last_now"] or (mode=="normal" and (r["paused"] or r["fence"]!=gate or self._metrics_for_tx(tx,r,now)[1])):
                    reject(429,"quota")
                b=parse(raw)
                authorize(tx,action,b,bearer,now)
                result=self._action(tx,action,b,bearer,now)
                return result
            result=self.store.transact(work,readonly=action in READ_ACTIONS,tag=action)
            if mode=="recovery" and action=="receipt" and self._durable_receipt_observed(result):
                # Existing _game checks exact op fingerprint and authenticated scope.
                b=parse(raw); op=self._validate_operation(b["payload"])
                self.store.transact(lambda tx:self._confirm_receipt(tx,op),tag="receipt-confirm")
            response=(200,result)
        except UnknownCommit:state="unknown"; response=(503,{"error":"unknown_commit"})
        except Fault as e:response=(e.status,{"error":e.code})
        except Exception:state="unknown";response=(503,{"error":"storage"})
        try:self.store.transact(lambda tx:self._finish(tx,id,state),tag="financial-finish")
        except Exception:
            try:self.store.transact(lambda tx:self._latch(tx,self._guard(tx),"unknown_finish"),tag="financial-pause")
            except Exception:pass
            return 503,{"error":"unknown_commit"}
        return response

    def invoke(self,action,raw,bearer=None,*,authorize=None,attempt_id=None):
        return self._call(action,raw,bearer,authorize,"normal",attempt_id)

    def recover(self,action,raw,bearer,authorize):
        if action not in RECOVERY_ACTIONS:return 403,{"error":"forbidden"}
        return self._call(action,raw,bearer,authorize,"recovery",None)

    def _admin(self,tx,raw,bearer,authorize,now):
        b=parse(raw); authorize(tx,"control",b,bearer,now)
        s,_,_=self._master(tx,b,bearer,now)
        if s["campaignId"]!=self.operator_campaign:reject(403,"forbidden")
        return b

    def accept_verified_snapshot(self,snapshot):
        """Trusted private provider-adapter boundary; fixture data only here.
        Not available to GM/player control commands; future real adapter must
        authenticate source, scope, coverage, freshness and billing semantics.
        """
        def work(tx):
            r=self._guard(tx); now=self._time(tx,r)
            try:
                snap,problem=usage_snapshot(snapshot,self.account,now,self.policy.freshness)
                old=json.loads(r["snapshot"]) if r["snapshot"] else None
                if old and snap["updatedAt"]<old["updatedAt"]:raise ValueError("older")
                if old and snap["updatedAt"]==old["updatedAt"] and snap!=old:raise ValueError("changed same timestamp")
                ROWS.update(tx,"control",(self.account,),{"snapshot":encode(snap)})
            except (ValueError,TypeError,KeyError,OverflowError):
                problem="metrics_invalid"
                ROWS.update(tx,"control",(self.account,),{"snapshot":None})
            if problem:self._latch(tx,r,problem)
            return {"accepted":not problem,"reason":problem}
        return self.store.transact(work,tag="verified-usage")

    def _resume_problem(self,tx,r,now):
        self._control(tx)
        snap,problem=self._metrics_for_tx(tx,r,now)
        rows=self._attempts(tx)
        if problem:return problem
        if any(x["state"] in ("reserved","unknown") for x in rows):return "unresolved_operation"
        limit=self._limits(rows,("","",""),now,0,snap,"normal")
        if limit:return limit
        if r["command_count"]>=MAX_AUDIT-1:return "audit_limit"
        legacy=tx.get("budget",(self.account,))
        if legacy["requests"]>=MAX_REQUESTS or (legacy["window_id"]==now//RATE_WINDOW and legacy["window_count"]>=self.policy.rates[0]):
            return "request_limit"
        return None

    def private_control(self,action,raw,bearer,authorize):
        """No public route. Explicit authorized GM lease+JWT and account operator.
        Replay via expected fence; audit bounded, reserve last slot for pause.
        """
        def work(tx):
            r=self._guard(tx); now=self._now()
            if now<r["last_now"]:
                if action!="pause":reject(503,"unavailable")
                now=r["last_now"]
            else:now=self._time(tx,r)
            b=self._admin(tx,raw,bearer,authorize,now)
            if action=="status":return self._status(tx,r,now)
            if action not in ("pause","resume"):reject(403,"forbidden")
            want=action=="pause"
            if type(b.get("fence")) is not int:reject(400,"invalid")
            if b["fence"]!=r["fence"]:
                # Lost response of exactly preceding transition may be observed, never replay a stale resume.
                if b["fence"]==r["fence"]-1 and want==bool(r["paused"]):
                    return {"paused":want,"fence":r["fence"]}
                reject(409,"conflict")
            if want==bool(r["paused"]):return {"paused":want,"fence":r["fence"]}
            if not want:
                if self._resume_problem(tx,r,now):reject(429,"quota")
            fence=r["fence"]+1
            if r["command_count"]<MAX_AUDIT:
                seq=r["command_count"]+1
                ROWS.insert(tx,"audit",{"account":self.account,"seq":seq,"action":action,"ts":now,"fence":fence})
                ROWS.update(tx,"control",(self.account,),{"command_count":seq})
            ROWS.update(tx,"control",(self.account,),{"paused":int(want),"reason":"manual" if want else "","fence":fence})
            return {"paused":want,"fence":fence}
        try:return 200,self.store.transact(work,tag="private-control")
        except Fault as e:return e.status,{"error":e.code}
        except UnknownCommit:return 503,{"error":"unknown_commit"}
        except Exception:return 503,{"error":"storage"}

    def _status(self,tx,r,now):
        snap,problem=self._metrics_for_tx(tx,r,now); rows=self._attempts(tx); month,_,day=calendar(now)
        def totals(s,mode):
            return sum(x["cost"] for x in rows if (x["ts"]>=s or x["state"] in ("reserved","unknown")) and x["mode"]==mode)
        month_cost=totals(month,"normal"); day_cost=totals(day,"normal")
        warnings=[]
        def warn(kind,value,limit,quality,admission):
            pct=value*100/limit if limit else (None if value else 0)
            level=next((x for x in reversed(self.policy.thresholds) if (pct is None or pct>=x)),0)
            if level: warnings.append({"kind":kind,"percent":pct,"level":level,"quality":quality,"admission":admission})
        if snap:
            for q in snap["quotas"]:
                if q["consumed"]["value"] is not None and q["freeLimit"]["value"] is not None:
                    warn(q["id"],q["consumed"]["value"],q["freeLimit"]["value"],q["consumed"]["quality"],False)
            for k in ("payable","forecast"):
                if snap[k]["value"] is not None:warn(k,money(snap[k]["value"]),self.policy.month,snap[k]["quality"],False)
            if snap["charges"]["value"] is not None:
                warn("guard_month",max(money(snap["charges"]["value"]),money(snap["payable"]["value"]))+month_cost,self.policy.month-self.policy.recovery_budget,"estimate",True)
        warn("guard_day",day_cost,self.policy.day,"estimate",True)
        return {"paused":bool(r["paused"]),"fence":r["fence"],"reason":r["reason"],"critical":problem,
                "snapshot":snap,"ledger":{"quality":"estimate","monthMicro":month_cost,"dayMicro":day_cost,
                "recoveryMicro":totals(month,"recovery"),"inflight":sum(x["state"] in ("reserved","unknown") for x in rows)},
                "warnings":warnings,"targetMicro":self.policy.month,"tariffVersion":TARIFF["version"],
                "sourceType":"synthetic_fixture","freshnessSeconds":self.policy.freshness,
                "minimumReserveMicro":minimum_reserve(),"reserveMicro":self.policy.reserve,
                "asOf":now*1000,"thresholds":list(self.policy.thresholds),
                "settlement":{"actualMicro":sum(x["cost"] for x in rows if x["evidence"] and x["ts"]>=month),
                              "estimateMicro":sum(x["cost"] for x in rows if not x["evidence"] and (x["ts"]>=month or x["state"] in ("reserved","unknown"))),
                              "unconfirmedCount":sum(x["state"] in ("reserved","unknown") for x in rows)}}

    def reconcile_verified(self,attempt,reading):
        """Trusted private meter-adapter boundary, NOT GM/public input.
        Only actual per-attempt evidence; ledger never releases unknown execution.
        No provider aggregate subtraction, no fake RU input. Same evidence idempotent.
        """
        keys={"attempt","quality","amountMicro","asOf","evidenceId","accountRef"}
        if (not isinstance(reading,dict) or set(reading)!=keys or reading["attempt"]!=attempt
            or reading["accountRef"]!=self.account or reading["quality"]!="actual"
            or type(reading["amountMicro"]) is not int or not 0<=reading["amountMicro"]<=10**9):
            raise ValueError("verified actual only")
        ev=valid_id(reading["evidenceId"]); valid_id(attempt)
        def work(tx):
            r=self._guard(tx); now=self._time(tx,r)
            x=ROWS.get(tx,"attempt",(self.account,attempt))
            if not x or x["state"] not in ("done","denied") or type(reading["asOf"]) is not int or not x["ts"]*1000<=reading["asOf"]<=now*1000:
                reject(409,"conflict")
            proof=encode(reading)
            if x["evidence"]:
                if x["evidence"]!=proof:reject(409,"conflict")
                return True
            if any(y["evidence"] and json.loads(y["evidence"])["evidenceId"]==ev for y in self._attempts(tx)):
                reject(409,"conflict")
            ROWS.update(tx,"attempt",(self.account,attempt),{"cost":reading["amountMicro"],"evidence":proof})
            if reading["amountMicro"]>x["reserved"]:self._latch(tx,r,"reserve_exceeded")
            return True
        return self.store.transact(work,tag="financial-reconcile")


class FinancialBootstrapService(BootstrapService):
    """Explicit local private operator/recovery methods, ordinary invoke inherited."""
    def _private_auth(self,credential):
        def authorize(tx,action,b,bearer,now):
            verifier=PublicVerifier(self.profile,self._keys.jwks(now))
            verifier.verify(credential,GAME_AUD,GAME_SCOPE,_token_hash(bearer),now)
        return authorize
    def control(self,action,raw,credential,bearer):
        return self._store.private_control(action,raw,bearer,self._private_auth(credential))
    def recover(self,action,raw,credential,bearer):
        return self._store.recover(action,raw,bearer,self._private_auth(credential))
