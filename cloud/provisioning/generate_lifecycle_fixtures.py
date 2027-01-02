"""Generate sanitized, deterministic UI projections from actual 06C mock calls.
No exact provider IDs, installation IDs, approval IDs, operation hashes or secrets.
"""
from pathlib import Path
from tempfile import TemporaryDirectory
import json
from .contract import Scope, Blocked, QUOTAS
from .mock_provider import MockProvider
from .orchestrator import Orchestrator
from .lifecycle import Lifecycle

def projection(d):
    return {"version":d.version,"mode":d.mode,"status":d.status,"reason":d.reason,
            "nextAction":d.next_action,"paused":d.paused,"ingress":d.ingress,
            "productionEnabled":d.production_enabled,
            "resources":[{"key":e.key,"state":e.state,"observation":e.observation} for e in d.resources]}

def generate():
    cases={}
    def setup(root):
        s=Scope("fx-account","fx-cloud","fx-folder");clock=[1000]
        m=MockProvider(root/"mock",s);o=Orchestrator(root/"journal",m,now=lambda:clock[0]);l=Lifecycle(o)
        p=o.dry_run(s,"fx-install","fx-run","a"*64,"b"*64);k=p.fingerprint
        o.approve(p,k,"fx-approval",confirmed=True)
        return m,o,l,p,k,clock
    with TemporaryDirectory() as d:
        m,o,l,p,k,clock=setup(Path(d))
        preview={"version":1,"mode":"synthetic-fixture","provider":"yandex","region":p.scope.region,
                 "targetMicro":p.target,"recoveryMicro":p.recovery,"otherMicro":p.preflight.other_cost,
                 "projectedMicro":p.preflight.projected_cost,"unknownRealCosts":True,"productionEnabled":False,
                 "quota":[{"key":key,"need":need,"available":dict(p.preflight.quotas)[key]} for key,need in QUOTAS],
                 "resources":[{"key":s.key,"deps":list(s.deps)} for s in p.steps]}
        cases["approved"]=projection(l.diagnose(k));o.advance(k,step_limit=3);cases["partial"]=projection(l.diagnose(k))
        o.advance(k);cases["ready"]=projection(l.diagnose(k));cases["stopped"]=projection(l.stop(k,0,confirmed=True))
        cases["resumed"]=projection(l.resume(k,1,confirmed=True));q=l.prepare_cleanup(k);l.approve_cleanup(q,q.fingerprint,"fx-clean",confirmed=True)
        l.execute_cleanup(q,q.fingerprint);cases["cleaned"]=projection(l.diagnose(k))
    for scenario in ("unknown","stale","permission","budget","foreign","cancelled","cleanupUnknown"):
        with TemporaryDirectory() as d:
            m,o,l,p,k,clock=setup(Path(d))
            if scenario=="unknown":
                m.inject("create:runtime-sa","after");m.inject("observe:runtime-sa","unknown","unknown")
                o.advance(k);cases[scenario]=projection(l.diagnose(k))
                cases["recovered"]=projection(l.recover(k))
                o.cancel(k,confirmed=True);cases["cancelledRecovered"]=projection(l.diagnose(k));o.rollback(k,k,"fx-partial-clean",confirmed=True)
                cases["rolledBackRecovered"]=projection(l.diagnose(k));continue
            if scenario=="stale":clock[0]+=121
            if scenario=="permission":m.revise_preflight(permissions=())
            if scenario=="budget":m.revise_preflight(other_cost=40_000_000)
            if scenario=="foreign":m.add_foreign(p.steps[0].name)
            if scenario=="cancelled":
                o.advance(k,step_limit=3);o.cancel(k,confirmed=True)
                cases[scenario]=projection(l.diagnose(k));o.rollback(k,k,"fx-partial-clean",confirmed=True)
                cases["rolledBack"]=projection(l.diagnose(k));continue
            if scenario=="cleanupUnknown":
                o.advance(k);q=l.prepare_cleanup(k);l.approve_cleanup(q,q.fingerprint,"fx-clean",confirmed=True)
                m.inject("delete:gateway","after");m.inject("delete-observe:gateway","ok","unknown","unknown")
                l.execute_cleanup(q,q.fingerprint);cases[scenario]=projection(l.diagnose(k))
                cases["cleanupRecovered"]=projection(l.recover(k));continue
            o.advance(k);cases[scenario]=projection(l.diagnose(k))
    return {"contractVersion":1,"preview":preview,"cases":cases}

def render():return json.dumps(generate(),ensure_ascii=False,sort_keys=True,separators=(",",":"))+"\n"
if __name__=="__main__":
    Path(__file__).with_name("lifecycle_ui_fixtures.json").write_text(render(),encoding="utf-8")
