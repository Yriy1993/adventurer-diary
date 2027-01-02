"""Allowlisted battle fixture extensions, no server game calculations."""
from server import valid_id,reject,natural,encode
from invite_sessions import _exact
import game_property as prop
KINDS={"game.battle","game.battleResult"}
def command(op):
    _exact(op["payload"],{"command"});c=op["payload"]["command"]
    if not isinstance(c,dict):reject(400,"invalid")
    if c.get("heroId") is None:reject(400,"invalid")
    valid_id(c["heroId"])
    if op["kind"]=="game.battleResult":
        _exact(c,{"id","heroId","result"})
        valid_id(c["id"])
        if c["result"] not in ("applied","rejected") or op["id"]!="delivery:"+c["id"]:reject(400,"invalid")
    elif c.get("type")=="powerBatch":
        # Representative armor on another hero, uses actual rules/target
        # validator. No arbitrary game actions accepted in this fixture.
        fields={"type","target","heroId","epoch","round","rev","powerId","roll","plan236","note","calc","targets","heroRev","id","roomId","at"}
        _exact(c,fields)
        if c["id"]!=op["id"] or c["roomId"]!=op["scope"]["campaignId"] or c["powerId"]!="armor" or c["calc"]!="raw204" or c["note"]!="" or c["round"]!=0 or c["rev"]!=0:reject(400,"invalid")
        for k in ("target","epoch"):valid_id(c[k])
        natural(c["heroRev"]);natural(c["at"])
        if not isinstance(c["targets"],list) or len(c["targets"])!=1:reject(400,"invalid")
        _exact(c["targets"][0],{"id","damage","ap"})
        if c["targets"][0]!={"id":c["target"],"damage":0,"ap":0}:reject(400,"invalid")
        if type(c["roll"]) is not int or not 4<=c["roll"]<=10000:reject(400,"invalid")
        _exact(c["plan236"],{"variant","cost"})
    elif c.get("type")=="turn":
        _exact(c,{"type","id","roomId","at","heroId","epoch","round","rev","target","action"})
        if c["id"]!=op["id"] or c["roomId"]!=op["scope"]["campaignId"] or c["action"]!="finish":reject(400,"invalid")
        for k in ("target","epoch"):valid_id(c[k])
        for k in ("at","round","rev"):natural(c[k])
    else:reject(400,"invalid")
    return c

def view(v,b,party_rev,expected=None,previous=None):
    if not isinstance(v,dict) or not {"battle","battleReceipt"}<=set(v):reject(400,"invalid")
    party={k:x for k,x in v.items() if k not in ("battle","battleReceipt")}
    prior={k:x for k,x in previous.items() if k not in ("battle","battleReceipt")} if previous else None
    prop.view(party,b,party_rev,None,prior,allow_battle=True)
    bs=v["battle"]
    if not isinstance(bs,dict) or not isinstance(bs.get("order"),list) or not isinstance(bs.get("incoming"),list) or len(bs["order"])>120 or len(bs["incoming"])>20:reject(400,"invalid")
    allowed={"maintenance270","maintenanceRevision270","peacePower249","attackNotices244","areaChecks225","areaOutcomes","reactionRules","areaWeapons","gearForAreaWeapons","sceneInfo","initiativeMode","attackProtocol","attackBlocked","automation","allies","summonIssues","order","battleEpoch","round","endedEpoch","exit","published","canDamage","incoming","myDamage"}
    if not set(bs)<=allowed:reject(400,"invalid")
    if any(x.get("heroId")!=b["heroId"] for x in bs["incoming"]):reject(403,"forbidden")
    rc=v["battleReceipt"]
    if expected is None:
        if rc is not None:reject(400,"invalid")
    else:
        if not isinstance(rc,dict) or rc.get("did")!=b["did"] or rc.get("id")!=expected["id"]:reject(403,"forbidden")
        if not set(rc)<={"id","did","result","noEffect253","healReason251","healPending257","at"}:reject(400,"invalid")
        natural(rc.get("at"))
        if rc["result"] not in ("queued","applied","denied","rejected","conflict"):reject(400,"invalid")
        # phase mapping is transport presentation, not an automatic game rule.
        result=expected["result"];ok=rc["result"] in ("queued","applied")
        if result["ok"]!=ok or result["status"]!=("pending" if rc["result"]=="queued" else "applied" if ok else "rejected"):reject(400,"invalid")
    return v
