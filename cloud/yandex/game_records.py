"""Explicit synthetic records fixture, actual canonical rules/public/clock handlers own semantics."""
from server import valid_id,natural,reject
from invite_sessions import _exact
import game_property as prop
KINDS={"game.records","game.master.records"}
def command(op):
    _exact(op["payload"],{"command"});c=op["payload"]["command"]
    if not isinstance(c,dict) or c.get("id")!=op["id"]:reject(400,"invalid")
    master=op["kind"]=="game.master.records"
    base={"id","type"} if master else {"id","type","hero"}
    if not master:valid_id(c.get("hero"))
    t=c.get("type")
    if t=="rulesCapture" and master:
        _exact(c,base|{"expected","sig"});natural(c["expected"])
        if not isinstance(c["sig"],str) or not 1<=len(c["sig"])<=200:reject(400,"invalid")
    elif t=="clockInit" and master:
        _exact(c,base|{"day","time"});natural(c["day"])
        if not isinstance(c["time"],str) or len(c["time"])>8:reject(400,"invalid")
    elif t=="clockAdvance" and master:
        _exact(c,base|{"expected","delta","stamp"});natural(c["expected"]);natural(c["delta"])
        if not isinstance(c["stamp"],str) or len(c["stamp"])>10000:reject(400,"invalid")
    elif t=="publicEdit":
        _exact(c,base|{"entry","kind","action","expected","title","text","gameDate"})
        valid_id(c["entry"]);natural(c["expected"])
        if c["kind"] not in ("notes","chronicle") or c["action"] not in ("create","edit","delete"):reject(400,"invalid")
        for k,n in (("title",80),("text",600),("gameDate",80)):
            if not isinstance(c[k],str) or len(c[k])>n:reject(400,"invalid")
    else:reject(403,"forbidden")
    return c

def view(v,b,party_rev,expected=None,previous=None):
    if not isinstance(v,dict) or not {"campaignRules","publicRecords","recordsReceipt"}<=set(v):reject(400,"invalid")
    extra={"campaignRules","publicRecords","recordsReceipt"}
    prop.view({k:x for k,x in v.items() if k not in extra},b,party_rev,None,{k:x for k,x in previous.items() if k not in extra} if previous else None,allow_clock=True)
    rules=v["campaignRules"];_exact(rules,{"rulesRev","rulesData"});natural(rules["rulesRev"]);_exact(rules["rulesData"],{"rules","states","sig"})
    data=v["publicRecords"];_exact(data,{"publicRev","publicData"});natural(data["publicRev"]);d=data["publicData"];_exact(d,{"notes","notesEntries","chronicle"})
    for k in ("notesEntries","chronicle"):
        if not isinstance(d[k],list) or len(d[k])>30:reject(400,"invalid")
        for e in d[k]:_exact(e,{"id","title","text","authorId","author","at","ut","rev","gameDate"})
    clock=v.get("clock")
    if clock:
        if not isinstance(clock,dict) or any(set(x)-{"id","from","to","delta","deltaSeconds","fromSeconds","toSeconds","known","missing"} for x in clock.get("log",[])):reject(403,"forbidden")
        if "stamp" in (clock.get("proposal") or {}) or "forecast" in (clock.get("proposal") or {}) or "expired" in (clock.get("last") or {}):reject(403,"forbidden")
    if previous and (rules["rulesRev"]<previous["campaignRules"]["rulesRev"] or data["publicRev"]<previous["publicRecords"]["publicRev"]):reject(409,"conflict")
    rc=v["recordsReceipt"]
    if expected is None:
        if rc is not None:reject(403,"forbidden")
    else:
        _exact(rc,{"id","actor","result"});_exact(rc["result"],{"status","revision","version","entry"})
        if rc["id"]!=expected["id"] or rc["actor"]!="guest:"+b["did"]:reject(403,"forbidden")
        if rc["result"]["status"] not in ("applied","denied","conflict","limit","invalid","journalFull"):reject(400,"invalid")
        if (rc["result"]["status"]=="applied")!=expected["result"]["ok"]:reject(400,"invalid")
    return v
