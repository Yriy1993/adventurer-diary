"""CLOUD-05C: isolated, read-only Billing Usage adapter. No public route.
The provider's daily reports have no verified data watermark. The exact
provisional billed figures are informational, never fresh admission evidence.
"""
from copy import deepcopy
import math
from dataclasses import dataclass
from datetime import datetime, date, time, timedelta, timezone
from decimal import Decimal, localcontext
import re
import sqlite3
import threading
import time as clock

from financial_guard import QUOTA_UNITS, MONEY_FIELDS, TARIFF, calendar, usage_snapshot, Policy

UTC = timezone.utc
DAY = timedelta(days=1)
METHODS = ("GetBillingAccountUsageReport", "GetSKUUsageReport")
ENDPOINT = "billing.api.cloud.yandex.net:443"
ROLE = "billing.accounts.viewer"
CREDITS = ("monetary_grant_credit", "volume_incentive_credit", "cud_credit", "free_credit")
NUMBER = re.compile(r"-?(?:0|[1-9][0-9]{0,15})(?:\.[0-9]{1,30})?\Z")
MAX_ROWS = 10000
MAX_AMOUNT = Decimal("1000000000000")

class BillingError(ValueError):
    """Fixed, non-sensitive failure code. Never propagate raw provider errors."""

def require(ok, code):
    if not ok:
        raise BillingError(code)

def decimal_value(obj, *, signed=False):
    require(isinstance(obj, dict) and set(obj)=={"value"}, "decimal_shape")
    s=obj["value"]
    require(isinstance(s,str) and NUMBER.fullmatch(s), "decimal_syntax")
    n=Decimal(s)
    require(abs(n)<=MAX_AMOUNT and (signed or n>=0), "decimal_range")
    return n

def optional(row,key,*,signed=False):
    return decimal_value(row[key],signed=signed) if key in row else None

def exact_sum(values):
    with localcontext() as ctx:
        ctx.prec=80
        return sum(values,Decimal(0))

def multiply(a,b):
    with localcontext() as ctx:
        ctx.prec=80
        return a*b

def text_decimal(n):
    return None if n is None else format(n,"f")

def pos_credit(n):
    return n.copy_negate() if n is not None and n != 0 else n

def totals(row):
    require(isinstance(row,dict),"totals_shape")
    cost=optional(row,"cost")
    expense=optional(row,"expense")
    detail=row.get("credit_details",{})
    require(isinstance(detail,dict),"credit_shape")
    credit=optional(detail,"credit",signed=True)
    parts=[optional(detail,k,signed=True) for k in CREDITS]
    require(all(x is None or x<=0 for x in [credit,*parts]),"credit_sign")
    if cost is not None and expense is not None:
        require(expense<=cost,"expense_exceeds_cost")
    if cost is not None and expense is not None and credit is not None:
        require(exact_sum([cost,credit])==expense,"expense_inconsistent")
    complete=credit is not None and all(x is not None for x in parts)
    if complete:
        require(exact_sum(parts)==credit,"credit_breakdown_inconsistent")
    # Keep provider expense, never derive it. Missing details are not zero.
    return {"charges":cost,"payable":expense,"credit":credit,
            "grantsApplied":pos_credit(parts[0]) if complete else None,
            "discounts":pos_credit(exact_sum(parts[1:])) if complete else None}

def midnight(d):
    return datetime.combine(d,time(),UTC)

def ms(dt):
    return int(dt.timestamp())*1000

def month_end(d):
    return date(d.year+(d.month==12),d.month%12+1,1)

@dataclass(frozen=True)
class Period:
    start: date
    end: date  # inclusive UTC day
    def __post_init__(self):
        require(type(self.start) is date and type(self.end) is date and
                self.start.day==1 and self.start<=self.end<month_end(self.start),"period")
    @classmethod
    def current(cls, now):
        today=datetime.fromtimestamp(now,UTC).date()
        return cls(today.replace(day=1),today)
    def request(self,account):
        require(isinstance(account,str) and 0<len(account)<=128,"account")
        return {"billing_account_id":account,"start_date":self.start.isoformat()+"T00:00:00Z",
                "end_date":self.end.isoformat()+"T23:59:59Z","aggregation_period":"DAY"}
    def coverage(self):
        return {"timezone":"UTC","start":self.start.isoformat(),"endInclusive":self.end.isoformat(),
                "periodStart":ms(midnight(self.start)),"periodEnd":ms(midnight(month_end(self.start))),
                "requestedEndExclusive":ms(midnight(self.end+DAY))}
    def days(self):
        return {self.start+DAY*i for i in range((self.end-self.start).days+1)}

def validate_request(request,account,period):
    require(request==period.request(account),"scope_or_period")

@dataclass(frozen=True)
class SkuRule:
    # Binding comes from a verified provider catalog, never from row name/price.
    sku_id: str
    service_id: str
    unit: str
    quota: str
    source: str
    def __post_init__(self):
        require(all(isinstance(x,str) and 0<len(x)<=256 for x in
                    (self.sku_id,self.service_id,self.unit,self.quota,self.source)),"sku_rule")
        require((self.quota,self.unit) in UNIT_FACTORS,"sku_unit")
        require(self.source.startswith("https://yandex.cloud/"),"sku_provenance")

# These dimensional conversions are allowed only after exact SKU/unit binding.
# No SKU ids inferred from human-readable names. 05D adds only provider-
# returned identifiers matched to the published tariff dimensions. No claim
# of full catalog coverage, no unknown-as-zero.
UNIT_FACTORS={
    ("functionCalls","1m*request"):Decimal(1000000),
    ("functionCalls","1m*invocation"):Decimal(1000000),
    ("functionGiBH","GiB*h"):Decimal(1),
    ("functionGiBH","gbyte*hour"):Decimal(1),
    ("ydbRU","1m*request_unit"):Decimal(1000000),
    ("gatewayCalls","1m*request"):Decimal(1000000),
    ("ydbStorageGiBH","GiB*h"):Decimal(1),
    ("ydbStorageGiBH","gbyte*hour"):Decimal(1),
}
VERIFIED_CATALOG=(
    # Product and service catalog identifiers, NOT billing-account identifiers.
    # 05D GetSKUUsageReport metadata + documented physical units. Keep the
    # catalog partial; future products/region/tariff changes need review.
    SkuRule("dn2a4569jg7ba5oce19a","dn25mc2lq81eqg1ohe4i","1m*request","gatewayCalls","https://yandex.cloud/ru/docs/api-gateway/pricing"),
    SkuRule("dn2hb6q7e7og4sd0k1kg","dn2hj814q5t5pipfkqo4","gbyte*hour","functionGiBH","https://yandex.cloud/ru/docs/functions/pricing"),
    SkuRule("dn2iqvpuvujh28ggku9h","dn2ydbtgqogjqcrlbehu","gbyte*hour","ydbStorageGiBH","https://yandex.cloud/ru/docs/ydb/pricing/serverless"),
    SkuRule("dn2n9sgpalom0u4nsjat","dn2hj814q5t5pipfkqo4","1m*invocation","functionCalls","https://yandex.cloud/ru/docs/functions/pricing"),
)

# grpcurl uses protobuf JSON camelCase unless configured otherwise. Normalize
# only documented names and reject ambiguous duplicate spellings.
_ALIASES={"creditDetails":"credit_details","monetaryGrantCredit":"monetary_grant_credit",
          "volumeIncentiveCredit":"volume_incentive_credit","cudCredit":"cud_credit",
          "freeCredit":"free_credit","entitiesData":"entities_data","billingAccount":"billing_account",
          "pricingQuantity":"pricing_quantity","pricingUnit":"pricing_unit","serviceId":"service_id",
          "ruTranslation":"ru_translation","enTranslation":"en_translation"}
def normalize_proto_json(value,depth=0):
    require(depth<=12,"response_depth")
    if isinstance(value,dict):
        result={}
        for k,v in value.items():
            name=_ALIASES.get(k,k)
            require(name not in result,"duplicate_field")
            result[name]=normalize_proto_json(v,depth+1)
        return result
    if isinstance(value,list):
        require(len(value)<=MAX_ROWS,"response_size")
        return [normalize_proto_json(v,depth+1) for v in value]
    return value

def rows(report):
    require(isinstance(report,dict) and report.get("currency")=="RUB","currency")
    data=report.get("entities_data",[])
    require(isinstance(data,list) and len(data)<=MAX_ROWS and all(isinstance(x,dict) for x in data),"entities")
    return data

def daily(entity,period):
    """Provider documentation selects UTC calendar dates, but actual DAY
    response can be anchored at Moscow midnight (21:00Z previous UTC day).
    An intersecting boundary bucket may be partial; never relabel it UTC.
    Unknown or mixed anchors and out-of-request buckets fail closed.
    """
    data=entity.get("periodic",[])
    require(isinstance(data,list) and len(data)<=32,"daily_shape")
    seen=set(); group=None
    start=midnight(period.start); end=midnight(period.end+DAY)
    for row in data:
        require(isinstance(row,dict),"daily_shape")
        stamp=row.get("timestamp")
        require(isinstance(stamp,str) and re.fullmatch(r"\d{4}-\d{2}-\d{2}T(?:00|21):00:00(?:\.0{1,9})?(?:Z|\+00:00)",stamp),"daily_timestamp")
        try: instant=datetime.fromisoformat(stamp.replace("Z","+00:00"))
        except ValueError:raise BillingError("daily_timestamp") from None
        anchor="UTC" if instant.hour==0 else "UTC+03:00"
        require(group in (None,anchor),"daily_mixed_grouping")
        group=anchor
        require(instant<end and instant+DAY>start and instant not in seen,"daily_scope")
        seen.add(instant)
        totals(row)
    exact=group=="UTC" and {x.date() for x in seen}==period.days()
    return {"rows":len(seen),"grouping":group or "unavailable","utcRowsComplete":exact}

def parse_account(report,request,account,period,fetch_at):
    validate_request(request,account,period)
    report=normalize_proto_json(report)
    rr=rows(report)
    money=totals(report)
    require(len(rr)<=1,"account_scope")
    coverage={"rows":0,"grouping":"unavailable","utcRowsComplete":False}
    if rr:
        identity=rr[0].get("billing_account")
        require(isinstance(identity,dict) and identity.get("id")==account,"account_scope")
        entity=totals(rr[0])
        require(all(entity[k]==money[k] for k in money if entity[k] is not None and money[k] is not None),
                "account_totals")
        coverage=daily(rr[0],period)
    else:
        # Even explicit top-level zero without an account entity is not verified.
        money={k:None for k in money}
    return {"_billingAccount":account,"scope":"account","currency":"RUB","coverage":period.coverage(),
            "observedDays":coverage["rows"],"requestedDays":len(period.days()),
            "dailyGrouping":coverage["grouping"],"dailyRowsComplete":coverage["utcRowsComplete"],
            "providerWatermark":None,"fetchAt":fetch_at,"source":"billed_preliminary",
            "money":money}

def parse_skus(report,request,account,period,fetch_at,catalog=VERIFIED_CATALOG,complete_dimensions=()):
    validate_request(request,account,period)
    report=normalize_proto_json(report)
    rr=rows(report)
    money=totals(report)
    require(all(isinstance(r,SkuRule) for r in catalog),"catalog")
    complete_dimensions=frozenset(complete_dimensions)
    require(complete_dimensions<=set(QUOTA_UNITS) and complete_dimensions<={r.quota for r in catalog},"catalog_coverage")
    binding={r.sku_id:r for r in catalog}
    require(len(binding)==len(catalog),"catalog_duplicate")
    by_quota={k:[] for k in QUOTA_UNITS}
    seen=set(); unknown=0; invalid=set(); groupings=set()
    for entity in rr:
        sku=entity.get("sku")
        require(isinstance(sku,dict) and isinstance(sku.get("id"),str) and sku["id"],"sku_identity")
        sid=sku["id"]
        require(sid not in seen,"sku_duplicate"); seen.add(sid)
        totals(entity)
        groupings.add(daily(entity,period)["grouping"])
        quantity=optional(entity,"pricing_quantity")
        rule=binding.get(sid)
        if rule is None:
            unknown+=1
            continue
        if (sku.get("service_id"),sku.get("pricing_unit"))!=(rule.service_id,rule.unit) or quantity is None:
            invalid.add(rule.quota)
            continue
        amount=multiply(quantity,UNIT_FACTORS[rule.quota,rule.unit])
        require(amount<=MAX_AMOUNT,"quantity_range")
        by_quota[rule.quota].append(amount)
    result={}
    for quota,values in by_quota.items():
        expected={r.sku_id for r in catalog if r.quota==quota}
        # A missing known row is not zero. Unknown products prevent a proof
        # of completeness; show matched exact quantities only if catalog has
        # entries for that dimension, all matching rows exist, no bad units.
        result[quota]=exact_sum(values) if expected and expected<=seen and quota not in invalid else None
        require(result[quota] is None or result[quota]<=MAX_AMOUNT,"quantity_range")
    consumed={k:result[k] if k in complete_dimensions and unknown==0 and groupings=={"UTC"} else None for k in QUOTA_UNITS}
    return {"_billingAccount":account,"scope":"account","currency":"RUB","coverage":period.coverage(),"fetchAt":fetch_at,
            "providerWatermark":None,"source":"billed_preliminary","money":money,"quantities":result,
            "unknownSkuCount":unknown,"invalidDimensions":sorted(invalid),"completeDimensions":sorted(complete_dimensions),
            "dailyGroupings":sorted(groupings),
            "accountConsumed":consumed}

def report_pair(account_report,sku_report,period,now):
    # Requests are sequential and data may be revised between them. Do not
    # assert atomicity, don't silently reconcile unequal provider aggregates.
    require(account_report.get("_billingAccount") and account_report.get("_billingAccount")==sku_report.get("_billingAccount"),"pair_account")
    require(account_report["scope"]==sku_report["scope"]=="account","scope")
    require(account_report["coverage"]==sku_report["coverage"]==period.coverage(),"pair_period")
    require(all(type(r["fetchAt"]) is int and 0<=r["fetchAt"]<=now*1000
                for r in (account_report,sku_report)),"fetch_time")
    require(account_report["currency"]==sku_report["currency"]=="RUB","currency")
    comparable=("charges","payable","credit")
    comparison={k:("unavailable" if account_report["money"][k] is None or sku_report["money"][k] is None
                   else "match" if account_report["money"][k]==sku_report["money"][k] else "different") for k in comparable}
    limit={k:Decimal(v) for k,v in TARIFF["freeLimits"].items()}
    limit["ydbStorageGiBH"]=Decimal((month_end(period.start)-period.start).days*24)
    def billed(n):
        return {"value":text_decimal(n),"quality":"actual" if n is not None else "unavailable",
                "asOf":None,"source":"billed_preliminary"}
    result={"scope":"account","currency":"RUB","coverage":period.coverage(),
            "fetchAt":{"account":account_report["fetchAt"],"sku":sku_report["fetchAt"]},
            "providerWatermark":None,"dailyRowsComplete":account_report["dailyRowsComplete"],
            "dailyGrouping":{"account":account_report["dailyGrouping"],"sku":sku_report["dailyGroupings"]},
            "coverageStatus":("non_utc_boundary_buckets_partial_or_unverified" if account_report["dailyGrouping"]=="UTC+03:00"
                              else "daily_rows_present_preliminary" if account_report["dailyRowsComplete"] else "partial_or_missing_daily_rows"),
            "fetchAgeMs":{"account":now*1000-account_report["fetchAt"],"sku":now*1000-sku_report["fetchAt"]},
            "sourceLag":"unknown","operationalFreshness":"unavailable",
            "observedDays":account_report["observedDays"],"requestedDays":account_report["requestedDays"],
            "comparison":comparison,"unknownSkuCount":sku_report["unknownSkuCount"],
            "invalidDimensions":sku_report["invalidDimensions"],
            "periodCurrent":period==Period.current(now),"guardCompatible":False,
            "guardReason":"UTC day aggregation/watermark incompatible with UTC+03:00 and 300s freshness",
            "money":{k:billed(account_report["money"].get(k)) for k in MONEY_FIELDS},
            "quotas":{k:{"unit":unit,"matchedBilledQuantity":billed(sku_report["quantities"][k]),
                        "accountConsumed":billed(sku_report["accountConsumed"][k]),"freeLimit":text_decimal(limit[k]),
                        "freeLimitSource":"documented_account_calendar_month"} for k,unit in QUOTA_UNITS.items()}}
    return result

def guard_snapshot(account_ref,now):
    """Explicitly unavailable projection for unchanged 05A wire contract.
    UTC day aggregates cannot be reallocated to MSK or stamped fresh.
    No float conversion of provider amounts is necessary or allowed here."""
    start,end,_=calendar(now)
    def missing():return {"value":None,"quality":"unavailable","asOf":None}
    raw={"providerId":"yandex","accountRef":account_ref,"scope":"account","currency":"RUB",
         "timezone":"UTC+03:00","updatedAt":0,"billingPeriodStart":start*1000,"billingPeriodEnd":end*1000,
         "quotas":[{"id":k,"unit":v,"periodStart":start*1000,"periodEnd":end*1000,
                    "consumed":missing(),"freeLimit":missing()} for k,v in QUOTA_UNITS.items()]}
    raw.update({k:missing() for k in MONEY_FIELDS})
    return usage_snapshot(raw,account_ref,now,Policy().freshness)

class RateGate:
    """One durable rate row for this egress IP (all accounts/methods).
    Must use the same path for all workers sharing an IP; never auto retry.
    Reservation before RPC survives restart; unknown attempt is charged.
    """
    def __init__(self,path,now=clock.time):
        self.path=path; self.now=now
        with sqlite3.connect(path) as db:
            db.execute("CREATE TABLE IF NOT EXISTS billing_rate (singleton INTEGER PRIMARY KEY CHECK(singleton=1), last INTEGER NOT NULL, until INTEGER NOT NULL, failures INTEGER NOT NULL)")
            db.execute("INSERT OR IGNORE INTO billing_rate VALUES(1,0,0,0)")
    def reserve(self):
        now=int(self.now())
        with sqlite3.connect(self.path) as db:
            db.execute("BEGIN IMMEDIATE")
            last,until,_=db.execute("SELECT last,until,failures FROM billing_rate WHERE singleton=1").fetchone()
            require(now>=last and now>=until,"rate_limited")
            db.execute("UPDATE billing_rate SET last=?,until=? WHERE singleton=1",(now,now+65))
    def failure(self):
        now=int(self.now())
        with sqlite3.connect(self.path) as db:
            db.execute("BEGIN IMMEDIATE")
            (failures,)=db.execute("SELECT failures FROM billing_rate WHERE singleton=1").fetchone()
            failures=min(failures+1,4)
            db.execute("UPDATE billing_rate SET failures=?,until=max(until,?) WHERE singleton=1",(failures,now+min(600,65*2**failures)))
    def success(self):
        with sqlite3.connect(self.path) as db:
            db.execute("UPDATE billing_rate SET failures=0 WHERE singleton=1")

class GrpcTransport:
    """Use official generated protobuf classes supplied by installed SDK.
    Token supplier is server-owned (token, expiry epoch seconds). No token
    serialized, cached, logged or accepted from user/client. No write RPCs."""
    def __init__(self,stub,request_type,token_supplier,now=clock.time):
        self.stub=stub;self.request_type=request_type;self.token_supplier=token_supplier;self.now=now
    def __call__(self,method,request):
        require(method in METHODS,"method")
        try:
            from google.protobuf.json_format import ParseDict, MessageToDict
            token,expiry=self.token_supplier()
            require(isinstance(token,str) and token and type(expiry) in (float,int)
                    and math.isfinite(expiry) and 20<expiry-self.now()<=43200,"iam_expiry")
            msg=ParseDict(request,self.request_type())
            reply=getattr(self.stub,method)(msg,metadata=(("authorization","Bearer "+token),),timeout=20)
            return MessageToDict(reply,preserving_proto_field_name=True)
        except BillingError:raise
        except Exception:raise BillingError("provider_unavailable") from None
    @classmethod
    def official(cls,token_supplier,now=clock.time):
        from yandex.cloud.billing.usage_records.v1 import consumption_core_service_pb2 as pb
        from yandex.cloud.billing.usage_records.v1 import consumption_core_service_pb2_grpc as rpc
        return cls.tls(rpc.ConsumptionCoreServiceStub,pb.UsageReportRequest,token_supplier,now)
    @classmethod
    def tls(cls,stub_type,request_type,token_supplier,now=clock.time):
        import grpc
        channel=grpc.secure_channel(ENDPOINT,grpc.ssl_channel_credentials(),options=(("grpc.enable_retries",0),("grpc.max_receive_message_length",8*1024*1024)))
        return cls(stub_type(channel),request_type,token_supplier,now)

class BillingReader:
    """Private, one-account server reader. Authorization/ownership binding
    supplied by trusted server config, not by player/GM input. Local cache is
    bounded to the two current-period reports. RateGate shared across workers.
    """
    def __init__(self,account,transport,gate,*,verified_role,verified_owner,catalog=VERIFIED_CATALOG,complete_dimensions=(),now=clock.time):
        require(verified_role==ROLE and verified_owner is True,"billing_authority")
        self.account=account; self.transport=transport;self.gate=gate
        self.catalog=tuple(catalog);self.complete_dimensions=frozenset(complete_dimensions);self.now=now;self.lock=threading.Lock();self.cache={}
    def read(self,method,period):
        require(method in METHODS and period==Period.current(self.now()),"method_or_period")
        with self.lock:
            now=int(self.now()); require(period==Period.current(now),"period_rollover")
            request=period.request(self.account)
            cached=self.cache.get(method)
            if cached and cached[0]==period and 0<=now-cached[1]<120:
                return deepcopy(cached[2])
            self.cache.pop(method,None)
            self.gate.reserve()
            try:
                raw=self.transport(method,request)
                stamp=int(self.now())
                require(stamp>=now and period==Period.current(stamp),"period_rollover")
                parser=parse_account if method==METHODS[0] else parse_skus
                args=() if method==METHODS[0] else (self.catalog,self.complete_dimensions)
                parsed=parser(raw,request,self.account,period,stamp*1000,*args)
            except Exception:
                self.gate.failure()
                raise BillingError("billing_read_failed") from None
            self.gate.success()
            self.cache[method]=(period,stamp,parsed)
            return deepcopy(parsed)

def gm_projection(service,account_report,sku_report,period,raw,bearer,authorize,*,billing_account):
    """Private local proof using the existing authenticated GM/operator lease
    boundary. Do not call provider from this function, expose no account ID.
    No public route/GM-supplied snapshot/automatic guard admission."""
    def work(tx):
        now=service._now()
        service._admin(tx,raw,bearer,authorize,now)
        require(account_report.get("_billingAccount")==sku_report.get("_billingAccount")==billing_account,"pair_account")
        # Generate whitelist from normalized internal reports, not from caller payload.
        return report_pair(account_report,sku_report,period,now)
    return service.store.transact(work,readonly=True,tag="billing-private-projection")
