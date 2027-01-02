"""Allowlisted canonical party fixture contract. Existing GM projection is
trusted, never a client-authorized snapshot or new inventory engine."""
from server import encode,natural,valid_id,reject
from invite_sessions import _exact
from game_sections import MAX_DECODED
FIELDS={"type","lightAreas272","maintenance270","wrecks240","rev","mode","steward","money","reservedMoney","expanded","members","starter","defaults","clock","battlePlace243","battlePlaceEpoch243","battlePlaceRev243","scene","sceneRevision","sceneRules","sceneException","restRules","restPlans","restBindings","restShares","locations","vehicleSites","presence","storages","requests","holds","reserved","receipts","log","logCount","logOffset","me"}
def command(op):
    _exact(op["payload"],{"command"});c=op["payload"]["command"]
    if not isinstance(c,dict):reject(400,"invalid")
    typ=c.get("type");master=op["kind"]=="game.master.party"
    base={"id","type"}| (set() if master else {"hero"})
    if c.get("id")!=op["id"]:reject(400,"invalid")
    if not master:valid_id(c.get("hero"))
    if typ in ("approve","reject"):
        _exact(c,base|{"request"});valid_id(c["request"])
    elif typ=="move":
        _exact(c,base|{"kind","storage","to","item","qty"})
        if c["kind"]!="item":reject(400,"invalid")
        for k in ("storage","to","item"):valid_id(c[k])
        if not natural(c["qty"]):reject(400,"invalid")
    elif not master and typ=="withdraw":
        fields=base|{"kind","qty","storage"}|({"item"} if c.get("kind")=="item" else set())
        _exact(c,fields);valid_id(c["storage"])
        if c["kind"] not in ("item","money") or not natural(c["qty"]):reject(400,"invalid")
        if c["kind"]=="item":valid_id(c["item"])
    elif not master and typ=="deposit":
        _exact(c,base|{"kind","qty","storage","item","bundle"}|({"split"} if "split" in c else set()))
        if c["kind"]!="item" or not natural(c["qty"]) or not isinstance(c["bundle"],dict):reject(400,"invalid")
        valid_id(c["storage"]);valid_id(c["item"])
        if "split" in c and c["split"] is not False:reject(400,"invalid")
    elif not master and typ=="deliveryAck":
        _exact(c,base|{"hold","received"});valid_id(c["hold"])
        if type(c["received"]) is not bool:reject(400,"invalid")
    else:reject(400,"invalid")
    return c

def view(v,b,party_rev,expected=None,previous=None,allow_battle=False,allow_clock=False):
    if not isinstance(v,dict) or len(encode(v).encode())>MAX_DECODED or not set(v)<=FIELDS or v.get("type")!="view" or v.get("me")!=b["did"] or v.get("rev")!=party_rev:reject(400,"invalid")
    natural(v.get("money"));natural(v.get("reservedMoney"))
    if v.get("mode") not in ("free","steward") or not isinstance(v.get("members"),list) or len(v["members"])!=2:reject(400,"invalid")
    for m in v["members"]:_exact(m,{"did","hero","name"})
    if previous is not None and v["members"]!=previous["members"]:reject(400,"invalid")
    for k,cap in (("storages",30),("requests",180),("holds",100),("reserved",100),("receipts",1),("log",80),("locations",51),("presence",300),("vehicleSites",100)):
        if not isinstance(v.get(k),list) or len(v[k])>cap:reject(400,"invalid")
    if any(v.get(k,[]) for k in (("lightAreas272","wrecks240","restPlans","restBindings","restShares") if allow_battle else ("maintenance270","lightAreas272","wrecks240","restPlans","restBindings","restShares"))) or not allow_clock and v.get("clock") is not None:reject(400,"invalid")
    ids=set()
    for st in v["storages"]:
        if not isinstance(st,dict) or st.get("id") in ids or not isinstance(st.get("items"),list) or len(st["items"])>100:reject(400,"invalid")
        ids.add(valid_id(st["id"]))
        if st.get("accessible") is not True and st["items"]:reject(403,"forbidden")
        if st.get("access")=="private" and (st.get("owner") or {}).get("did")!=b["did"]:reject(403,"forbidden")
    for loc in v["locations"]:
        if "knownHeroes220" in loc:reject(403,"forbidden")
    for h in v["holds"]:
        if h.get("did")!=b["did"] or h.get("hero")!=b["heroId"]:reject(403,"forbidden")
    for q in v["requests"]:
        if q.get("masterPrivate") and q.get("did")!=b["did"] or q.get("hidden") and q.get("did")!=b["did"] and v.get("steward")!=b["did"]:reject(403,"forbidden")
    for l in v["log"]:
        if l.get("privateDid") and b["did"] not in (l["privateDid"],l.get("privateActor")):reject(403,"forbidden")
    if expected is None:
        if v["receipts"]:reject(400,"invalid")
    else:
        if len(v["receipts"])!=1:reject(400,"invalid")
        rc=v["receipts"][0];_exact(rc,{"did","id","result","at"});natural(rc["at"])
        if rc.get("did")!=b["did"] or rc.get("id")!=expected["id"] or rc.get("result")!=expected["result"]:reject(400,"invalid")
    return v
