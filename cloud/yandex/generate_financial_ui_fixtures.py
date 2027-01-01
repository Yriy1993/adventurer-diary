"""Generate deterministic, sanitized 05F GM / player contracts from actual
local gateway service. No network, account credentials or game/real data.
Output deliberately is a static test fixture, not server authority.
"""
import json
from pathlib import Path
import unittest
from billing_readonly import Period
from financial_guard import MONEY_FIELDS,QUOTA_UNITS
from financial_admission import public_fixture_status
from financial_reconciliation import FIXTURE
from test_financial_admission import Harness

OUT=Path(__file__).with_name("financial_ui_fixtures.json")

def report(h,gross,pay,grant,discount,unknown=False):
    p=Period.current(h.now)
    def m(v=None):
        return {"source":"billed_preliminary","value":None if unknown else v,
            "quality":"unavailable" if unknown or v is None else "actual","asOf":None}
    amounts={"charges":m(gross),"payable":m(pay),"grantsApplied":m(grant),"discounts":m(discount)}
    money={k:amounts.get(k,m()) for k in MONEY_FIELDS}
    matched={"functionCalls":"21000","functionGiBH":"1.25","gatewayCalls":"12000",
             "ydbStorageGiBH":"4.2","ydbRU":None}
    r={"scope":"account","currency":"RUB","providerWatermark":None,"coverage":p.coverage(),
       "fetchAt":{"account":(h.now-4)*1000,"sku":h.now*1000},"money":money,
       "dailyGrouping":{"account":"UTC+03:00","sku":["UTC+03:00"]},
       "quotas":{k:{"unit":unit,"matchedBilledQuantity":m(matched[k])} for k,unit in QUOTA_UNITS.items()}}
    # No account identifier in the projection. Internal fixture binding only.
    assert h.service.accept_billing_report("account-a",1,"bill-fixture",r)["accepted"]

def build():
    cases={}
    for name in ("normal","warn70","warn90","forecast","limit","stale","unavailable","external","lost","recovered","permanent"):
        t=unittest.TestCase()
        try:
            h=Harness(t)
            gross,pay,grant,discount="12.35","0","10","2.35"
            if name=="warn70":gross,pay,grant,discount="35","30","2","3"
            if name=="warn90":gross,pay,grant,discount="45","40","2","3"
            if name=="limit":
                gross,pay,grant,discount="50","47","2","1"
                h.baseline(gross=gross);h.service.observe_local_counters()
            elif name!="unavailable":
                h.enable(gross=gross)
                # Two real, bounded synthetic reads, leaving two actual holds.
                assert h.read()[0]==200 and h.read()[0]==200
            report(h,gross,pay,grant,discount,unknown=name=="unavailable")
            if name=="stale":
                h.advance(301)
                assert h.read()[0]==429
            if name=="external":
                r=h.service._state(h.store.transact(lambda tx:h.service._guard(tx),readonly=True))
                b=h.service._current(r,h.now)
                h.service.accept_external_observation({"source":FIXTURE,"accountRef":"account-a","scope":"account",
                    "periodStart":b["periodStart"],"cutoff":b["cutoff"],"asOf":h.now,"amount":"0.51"})
            if name in ("lost","recovered"):
                op=h.op(opid="fixture-lost-response");h.store.unknown_after="submit"
                assert h.call("submit",payload=op)[0]==503
                if name=="recovered":
                    assert h.call("receipt",route="/v1/recovery",payload=op)[1]["receipt"]["status"]=="applied"
            if name=="permanent":assert h.gate.operator_stop(h.operator)[0]==200
            gm=h.status()
            cases[name]={"clockMs":h.now*1000,"gm":gm,"player":public_fixture_status(gm)}
            # Only whitelist projected output, no receiver tokens, account ID, private markers.
            encoded=json.dumps(cases[name])
            assert "account-a" not in encoded and h.master["token"] not in encoded and "privateMarker" not in encoded
        finally:t.doCleanups()
    return {"contractVersion":1,"source":"05F static synthetic gateway projections","cases":cases}

if __name__=="__main__":
    OUT.write_text(json.dumps(build(),ensure_ascii=False,sort_keys=True,indent=2)+"\n",encoding="utf-8")
    print("generated",OUT.name)
