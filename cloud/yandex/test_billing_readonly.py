"""Local synthetic-only fixtures for CLOUD-05C."""
import copy
from datetime import datetime, timezone, date
from decimal import Decimal
import json
import tempfile
from pathlib import Path
import threading
import concurrent.futures
import unittest

from billing_readonly import *
import test_financial_guard as finance_fixture
from server import encode, Fault

NOW=int(datetime(2027,1,2,12,tzinfo=timezone.utc).timestamp())
ACCOUNT="account-a"
PERIOD=Period.current(NOW)
REQUEST=PERIOD.request(ACCOUNT)
SOURCE="https://yandex.cloud/ru/docs/functions/pricing"
# Synthetic identifiers, not a production catalog.
CATALOG=tuple(SkuRule("fixture-"+k,"fixture-service-"+k,u,k,SOURCE) for k,u in (("functionCalls","1m*request"),("functionGiBH","GiB*h"),("ydbRU","1m*request_unit"),("gatewayCalls","1m*request"),("ydbStorageGiBH","GiB*h")))

def val(v):return {"value":str(v)}
def bill(cost="0.000123456789123456789",grant="-0.000023456789123456789",discount="-0.00001",expense="0.00009"):
    return {"cost":val(cost),"expense":val(expense),"credit_details":{
        "credit":val(exact_sum([Decimal(grant),Decimal(discount)])),
        "monetary_grant_credit":val(grant),"volume_incentive_credit":val(discount),
        "cud_credit":val("0"),"free_credit":val("0")}}
def account_fixture():
    t=bill()
    return {"currency":"RUB",**t,"entities_data":[{**copy.deepcopy(t),"billing_account":{"id":ACCOUNT,"name":"private"},
             "periodic":[{"timestamp":"2027-01-01T00:00:00Z",**copy.deepcopy(t)}]}]}
def sku_fixture():
    t=bill()
    return {"currency":"RUB",**t,"entities_data":[{**copy.deepcopy(t),"sku":{"id":r.sku_id,"service_id":r.service_id,"pricing_unit":r.unit},
         "pricing_quantity":val("0.000001" if r.quota.endswith(("Calls","RU")) else "0"),"periodic":[]} for r in CATALOG]}
def account(doc=None,request=REQUEST,period=PERIOD):
    return parse_account(account_fixture() if doc is None else doc,request,ACCOUNT,period,NOW*1000)
def sku(doc=None,catalog=CATALOG):
    return parse_skus(sku_fixture() if doc is None else doc,REQUEST,ACCOUNT,PERIOD,NOW*1000,catalog)

class ParserTests(unittest.TestCase):
    def test_exact_credit_and_expense(self):
        a=account()["money"]
        self.assertEqual(a["charges"],Decimal("0.000123456789123456789"))
        self.assertEqual(a["grantsApplied"],Decimal("0.000023456789123456789"))
        self.assertEqual(a["discounts"],Decimal("0.00001"))
        self.assertEqual(a["payable"],Decimal("0.00009"))
    def test_decimal_rejects_bad_types_and_exponents(self):
        for v in [0,True,None,"NaN","Infinity","1e-4","01"," 0","1." ,"1"*40,"-1"]:
            with self.subTest(v=v), self.assertRaises(BillingError):decimal_value({"value":v})
    def test_decimal_context_does_not_round(self):
        self.assertEqual(exact_sum([Decimal("99999999999.123456789123456789123456789123"),Decimal(".000000000000000000000000000001")]),
                         Decimal("99999999999.123456789123456789123456789124"))
    def test_positive_credit_fails(self):
        d=account_fixture();d["credit_details"]["credit"]=val("0.01")
        with self.assertRaises(BillingError):account(d)
    def test_cost_expense_inconsistent(self):
        d=account_fixture();d["expense"]=val("0")
        with self.assertRaises(BillingError):account(d)
    def test_breakdown_inconsistent(self):
        d=account_fixture();d["credit_details"]["free_credit"]=val("-1")
        with self.assertRaises(BillingError):account(d)
    def test_missing_credit_detail_not_zero(self):
        d=account_fixture();del d["credit_details"]["free_credit"]
        a=account(d)["money"]
        self.assertIsNone(a["discounts"]);self.assertIsNone(a["grantsApplied"])
        self.assertEqual(a["payable"],Decimal(".00009"))
    def test_zero_explicit(self):
        d={"currency":"RUB",**bill("0","0","0","0"),"entities_data":[{"billing_account":{"id":ACCOUNT}}]}
        self.assertEqual(account(d)["money"]["payable"],0)
    def test_empty_entity_not_verified_even_if_zero(self):
        d={"currency":"RUB",**bill("0","0","0","0")}
        self.assertIsNone(account(d)["money"]["payable"])
    def test_missing_expense_never_derived(self):
        d=account_fixture();del d["expense"]
        self.assertIsNone(account(d)["money"]["payable"])
    def test_currency_mismatch(self):
        d=account_fixture();d["currency"]="USD"
        with self.assertRaises(BillingError):account(d)
    def test_account_identity(self):
        d=account_fixture();d["entities_data"][0]["billing_account"]["id"]="other"
        with self.assertRaises(BillingError):account(d)
    def test_all_filter_variants_rejected(self):
        for k in ("cloud_ids","folder_ids","service_ids","sku_ids","resource_ids","labels","service_instance_ids","labels_or_filter_logic"):
            with self.subTest(k=k),self.assertRaises(BillingError):account(request={**REQUEST,k:[]})
    def test_request_inclusive_utc_and_day(self):
        self.assertEqual(REQUEST["start_date"],"2027-01-01T00:00:00Z")
        self.assertEqual(REQUEST["end_date"],"2027-01-02T23:59:59Z")
        self.assertEqual(REQUEST["aggregation_period"],"DAY")
    def test_camelcase_and_duplicate_alias(self):
        d=account_fixture()
        d["entitiesData"]=d.pop("entities_data")
        self.assertEqual(account(d)["money"]["payable"],Decimal(".00009"))
        d["entities_data"]=d["entitiesData"]
        with self.assertRaises(BillingError):account(d)
    def test_partial_day_not_watermark(self):
        a=account()
        self.assertEqual((a["observedDays"],a["requestedDays"]),(1,2))
        self.assertFalse(a["dailyRowsComplete"]);self.assertIsNone(a["providerWatermark"])
    def test_duplicate_day_rejected(self):
        d=account_fixture();d["entities_data"][0]["periodic"]*=2
        with self.assertRaises(BillingError):account(d)
    def test_outside_day_rejected(self):
        d=account_fixture();d["entities_data"][0]["periodic"][0]["timestamp"]="2026-12-31T00:00:00Z"
        with self.assertRaises(BillingError):account(d)
    def test_moscow_anchor_intersects_utc_request_without_claiming_coverage(self):
        p=Period(date(2027,1,1),date(2027,1,1)); d=account_fixture()
        d["entities_data"][0]["periodic"]=[{"timestamp":"2026-12-31T21:00:00Z"},{"timestamp":"2027-01-01T21:00:00Z"}]
        r=account(d,request=p.request(ACCOUNT),period=p)
        self.assertEqual((r["observedDays"],r["requestedDays"]),(2,1))
        self.assertEqual(r["dailyGrouping"],"UTC+03:00");self.assertFalse(r["dailyRowsComplete"])
        self.assertIsNone(r["providerWatermark"])
    def test_moscow_anchor_outside_or_mixed_rejected(self):
        d=account_fixture()
        for timestamps in [["2026-12-30T21:00:00Z"],["2026-12-31T21:00:00Z","2027-01-01T00:00:00Z"],["2027-01-03T21:00:00Z"]]:
            d["entities_data"][0]["periodic"]=[{"timestamp":t} for t in timestamps]
            with self.assertRaises(BillingError):account(d)
    def test_protobuf_zero_fraction_and_offset(self):
        d=account_fixture();d["entities_data"][0]["periodic"][0]["timestamp"]="2027-01-01T00:00:00.000000000+00:00"
        self.assertEqual(account(d)["dailyGrouping"],"UTC")
    def test_sku_dimensional_conversion(self):
        r=sku()["quantities"]
        self.assertEqual(r["functionCalls"],1);self.assertEqual(r["ydbRU"],1);self.assertEqual(r["gatewayCalls"],1)
        self.assertEqual(r["functionGiBH"],0);self.assertEqual(r["ydbStorageGiBH"],0)
    def test_observed_wire_unit_spellings(self):
        for k,u,n in (("functionCalls","1m*invocation",Decimal(1000000)),("functionGiBH","gbyte*hour",Decimal(1)),("ydbStorageGiBH","gbyte*hour",Decimal(1))):
            rule=SkuRule("synthetic-observed-"+k,"fixture-service",u,k,SOURCE)
            d={"currency":"RUB","entities_data":[{"sku":{"id":rule.sku_id,"service_id":rule.service_id,"pricing_unit":u},"pricing_quantity":val("0.125")}]}
            r=sku(d,catalog=(rule,))
            self.assertEqual(r["quantities"][k],Decimal("0.125")*n)
            self.assertIsNone(r["accountConsumed"][k])
    def test_unknown_catalog_never_invents_ru(self):
        r=sku(catalog=()) ;self.assertEqual(r["unknownSkuCount"],5)
        self.assertTrue(all(v is None for v in r["quantities"].values()))
    def test_missing_row_not_zero(self):
        d=sku_fixture();d["entities_data"].pop(0)
        self.assertIsNone(sku(d)["quantities"]["functionCalls"])
    def test_missing_pricing_quantity(self):
        d=sku_fixture();del d["entities_data"][0]["pricing_quantity"]
        self.assertIsNone(sku(d)["quantities"]["functionCalls"])
    def test_bad_units_service_and_quantity(self):
        for key in ["service_id","pricing_unit"]:
            d=sku_fixture();d["entities_data"][0]["sku"][key]="wrong"
            self.assertIsNone(sku(d)["quantities"]["functionCalls"])
        d=sku_fixture();d["entities_data"][0]["pricing_quantity"]=val("-1")
        with self.assertRaises(BillingError):sku(d)
    def test_duplicate_sku_rejected(self):
        d=sku_fixture();d["entities_data"].append(d["entities_data"][0])
        with self.assertRaises(BillingError):sku(d)
    def test_unverified_rule_unit_rejected(self):
        with self.assertRaises(BillingError):SkuRule("x","y","byte","ydbRU",SOURCE)
    def test_pair_exact_no_raw_identifiers_forecast(self):
        r=report_pair(account(),sku(),PERIOD,NOW)
        self.assertEqual(r["money"]["payable"]["value"],"0.00009")
        self.assertEqual(r["money"]["forecast"]["quality"],"unavailable")
        self.assertEqual(r["money"]["grantRemaining"]["quality"],"unavailable")
        self.assertEqual(r["comparison"]["charges"],"match")
        self.assertEqual(r["quotas"]["ydbRU"]["accountConsumed"]["quality"],"unavailable")
        self.assertNotIn(ACCOUNT,json.dumps(r));self.assertNotIn("fixture-service",json.dumps(r))
        self.assertIsNone(r["money"]["charges"]["asOf"])
    def test_verified_complete_dimension_only_when_all_known(self):
        doc=sku_fixture()
        for e in doc["entities_data"]:e["periodic"]=[{"timestamp":"2027-01-01T00:00:00Z"}]
        r=parse_skus(doc,REQUEST,ACCOUNT,PERIOD,NOW*1000,CATALOG,("ydbRU",))
        self.assertEqual(r["accountConsumed"]["ydbRU"],1)
        self.assertIsNone(r["accountConsumed"]["functionCalls"])
        doc["entities_data"].append({"sku":{"id":"unknown"},"pricing_quantity":val(0)})
        r=parse_skus(doc,REQUEST,ACCOUNT,PERIOD,NOW*1000,CATALOG,("ydbRU",))
        self.assertIsNone(r["accountConsumed"]["ydbRU"])
    def test_observed_grouping_and_partial_catalog_never_make_guard_fresh(self):
        p=Period(date(2027,1,1),date(2027,1,1)); a=account_fixture()
        a["entities_data"][0]["periodic"]=[{"timestamp":"2026-12-31T21:00:00Z"},{"timestamp":"2027-01-01T21:00:00Z"}]
        ar=account(a,request=p.request(ACCOUNT),period=p)
        doc={"currency":"RUB",**bill(),"entities_data":[
            {"sku":{"id":r.sku_id,"service_id":r.service_id,"pricing_unit":r.unit},
             "pricing_quantity":val("0.001"),"periodic":[{"timestamp":"2026-12-31T21:00:00Z"}]}
            for r in VERIFIED_CATALOG]+[{"sku":{"id":"fixture_other"},"pricing_quantity":val("0")}]}
        sr=parse_skus(doc,p.request(ACCOUNT),ACCOUNT,p,NOW*1000)
        pair=report_pair(ar,sr,p,NOW)
        self.assertEqual(pair["coverageStatus"],"non_utc_boundary_buckets_partial_or_unverified")
        self.assertEqual(pair["unknownSkuCount"],1)
        self.assertEqual(pair["quotas"]["functionCalls"]["matchedBilledQuantity"]["value"],"1000.000")
        self.assertEqual(pair["quotas"]["ydbRU"]["matchedBilledQuantity"]["quality"],"unavailable")
        self.assertTrue(all(x["accountConsumed"]["quality"]=="unavailable" for x in pair["quotas"].values()))
        self.assertFalse(pair["guardCompatible"])
    def test_pair_account_mismatch(self):
        s=sku();s["_billingAccount"]="different"
        with self.assertRaises(BillingError):report_pair(account(),s,PERIOD,NOW)
    def test_pair_difference_is_not_overwritten(self):
        s=sku();s["money"]["charges"]=Decimal("0.20")
        self.assertEqual(report_pair(account(),s,PERIOD,NOW)["comparison"]["charges"],"different")
    def test_month_rollover_utc_vs_moscow(self):
        now=int(datetime(2027,1,31,21,30,tzinfo=timezone.utc).timestamp())
        self.assertEqual(Period.current(now).start,date(2027,1,1))
        snap,problem=guard_snapshot(ACCOUNT,now)
        self.assertEqual(snap["timezone"],"UTC+03:00")
        self.assertEqual(datetime.fromtimestamp(snap["billingPeriodStart"]/1000,timezone.utc).isoformat(),"2027-01-31T21:00:00+00:00")
        self.assertIsNotNone(problem)
    def test_storage_limit_leap_month(self):
        p=Period(date(2028,2,1),date(2028,2,29))
        a=account();s=sku();a["coverage"]=s["coverage"]=p.coverage()
        self.assertEqual(report_pair(a,s,p,int(midnight(p.end).timestamp()))["quotas"]["ydbStorageGiBH"]["freeLimit"],"696")
    def test_guard_contract_fails_closed_even_after_fetch(self):
        snap,problem=guard_snapshot(ACCOUNT,NOW)
        self.assertTrue(problem);self.assertEqual(snap["updatedAt"],0)
        self.assertEqual(Policy().freshness,300)
        self.assertTrue(all(snap[k]["value"] is None for k in MONEY_FIELDS))

class ReaderTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory();self.addCleanup(self.tmp.cleanup)
        self.path=str(Path(self.tmp.name)/"rate.sqlite")
        self.now=NOW;self.calls=[];self.fail=False
        self.gate=RateGate(self.path,lambda:self.now)
        self.reader=self.make()
    def transport(self,method,request):
        self.calls.append((method,request))
        if self.fail:raise RuntimeError("PRIVATE TOKEN SHOULD NOT LEAK")
        return account_fixture() if method==METHODS[0] else sku_fixture()
    def make(self,**kwargs):
        return BillingReader(ACCOUNT,self.transport,self.gate,verified_role=ROLE,verified_owner=True,catalog=CATALOG,now=lambda:self.now,**kwargs)
    def read(self,method=METHODS[0]):return self.reader.read(method,Period.current(self.now))
    def test_auth_role_and_owner(self):
        for role,owner in [("admin",True),(ROLE,False),("viewer",True)]:
            with self.assertRaises(BillingError):BillingReader(ACCOUNT,self.transport,self.gate,verified_role=role,verified_owner=owner)
        self.assertEqual(self.calls,[])
    def test_cache_no_repeat_and_deepcopy(self):
        r=self.read();r["money"]["payable"]=0
        self.assertEqual(self.read()["money"]["payable"],Decimal(".00009"))
        self.assertEqual(len(self.calls),1)
    def test_singleflight_concurrent(self):
        with concurrent.futures.ThreadPoolExecutor(8) as pool:
            replies=list(pool.map(lambda _:self.read(),range(20)))
        self.assertEqual(len(self.calls),1)
        self.assertTrue(all(x==replies[0] for x in replies))
    def test_shared_rate_across_methods_and_restart(self):
        self.read()
        self.gate=RateGate(self.path,lambda:self.now);self.reader=self.make()
        with self.assertRaisesRegex(BillingError,"rate_limited"):self.read(METHODS[1])
        self.now+=65
        self.read(METHODS[1]);self.assertEqual(len(self.calls),2)
    def test_failure_is_sanitized_and_backoff(self):
        self.fail=True
        with self.assertRaisesRegex(BillingError,"^billing_read_failed$"):self.read()
        self.now+=65
        with self.assertRaisesRegex(BillingError,"rate_limited"):self.read()
        self.now+=65;self.fail=False
        self.assertEqual(self.read()["money"]["payable"],Decimal(".00009"))
        self.assertEqual(len(self.calls),2)
    def test_clock_rollback(self):
        self.read();self.now-=1;self.reader=self.make()
        with self.assertRaisesRegex(BillingError,"rate_limited"):self.read()
    def test_no_write_method_or_old_period(self):
        with self.assertRaises(BillingError):self.read("UpdateBillingAccount")
        with self.assertRaises(BillingError):self.reader.read(METHODS[0],Period(date(2026,12,1),date(2026,12,31)))
        self.assertFalse(self.calls)
    def test_cache_expiry_still_no_watermark(self):
        self.read();self.now+=121
        a=self.read();self.assertEqual(a["fetchAt"],self.now*1000);self.assertIsNone(a["providerWatermark"])
        self.assertEqual(len(self.calls),2)
    def test_bounded_backoff_persisted(self):
        self.fail=True
        for delay in (130,260,520,600,600):
            with self.assertRaisesRegex(BillingError,"billing_read_failed"):self.read()
            self.now+=delay
        self.assertEqual(len(self.calls),5)
    def test_rollover_during_request_discarded(self):
        self.now=int(datetime(2027,1,31,23,59,59,tzinfo=timezone.utc).timestamp())
        def transport(method,request):
            self.now+=2
            return account_fixture()
        self.reader.transport=transport
        with self.assertRaisesRegex(BillingError,"billing_read_failed"):self.read()
        self.assertFalse(self.reader.cache)

# Import FinanceTests through module rather than unittest discovering its tests twice.
class PrivacyTests(unittest.TestCase):
    def test_actual_private_gm_lease_and_player_denied(self):
        f=finance_fixture.FinanceTests();f.setup(now=NOW)
        self.addCleanup(f.doCleanups)
        f.enable();p=f.player()
        a,s=account(),sku()
        report=report_pair(a,s,PERIOD,f.now)
        def project(c):
            return gm_projection(f.service,a,s,PERIOD,encode({"scope":c["scope"],"epoch":f.master["epoch"]}),
                                 c["token"],f.server._private_auth(c["gameJwt"]),billing_account=ACCOUNT)
        self.assertEqual(project(f.master),report)
        with self.assertRaises(Fault):project(p)
        with self.assertRaises(Exception):project({**f.master,"gameJwt":"invalid"})
        snap,problem=guard_snapshot(ACCOUNT,f.now)
        self.assertTrue(problem)
        self.assertFalse(f.service.accept_verified_snapshot(snap)["accepted"])
        self.assertTrue(f.status()["paused"])
        self.assertEqual(f.control("resume",fence=f.status()["fence"])[0],429)


class GrpcTransportTests(unittest.TestCase):
    def test_only_read_rpc_with_short_server_iam(self):
        from google.protobuf.struct_pb2 import Struct
        class Stub:
            def GetBillingAccountUsageReport(self, msg, metadata, timeout):
                self.metadata=metadata;self.timeout=timeout
                self.request=msg
                response=Struct();response.update(account_fixture());return response
        stub=Stub()
        transport=GrpcTransport(stub,Struct,lambda:("fixture-secret",NOW+300),lambda:NOW)
        result=transport(METHODS[0],REQUEST)
        self.assertEqual(result["currency"],"RUB")
        self.assertEqual(stub.metadata,(("authorization","Bearer fixture-secret"),))
        self.assertEqual(stub.timeout,20)
        with self.assertRaises(BillingError):transport("DeleteBillingAccount",REQUEST)
    def test_expired_or_overlong_iam_denied_before_rpc(self):
        from google.protobuf.struct_pb2 import Struct
        for expiry in [NOW-1,NOW+10,NOW+43201]:
            transport=GrpcTransport(object(),Struct,lambda:("fixture-secret",expiry),lambda:NOW)
            with self.assertRaisesRegex(BillingError,"iam_expiry"):transport(METHODS[0],REQUEST)
    def test_transport_exception_is_redacted(self):
        from google.protobuf.struct_pb2 import Struct
        class Stub:
            def GetBillingAccountUsageReport(self,*args,**kwargs):
                raise RuntimeError("fixture-secret")
        transport=GrpcTransport(Stub(),Struct,lambda:("fixture-secret",NOW+300),lambda:NOW)
        with self.assertRaisesRegex(BillingError,"^provider_unavailable$"):transport(METHODS[0],REQUEST)
