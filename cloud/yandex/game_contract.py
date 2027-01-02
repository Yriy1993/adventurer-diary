"""07B-1: isolated fixture contract on compact rows; GM owns actual game rules.
No production mode, no native schema deployment, no public listener. One
pending command per campaign, exact receipts retained up to bounded cap.
"""
import json
from server import encode, fingerprint, natural, scope, valid_id, reject, MAX_SAFE
from invite_sessions import _exact
from compact_store import SQLiteCompactStore
import game_paging as paging
import game_property as prop
import game_sections as sections
import game_battle as battle
import game_records as records

KINDS={"game.deposit","game.party","game.master.party","game.claim","game.finish","game.stage","game.discard"}|battle.KINDS|records.KINDS
INTENTS={"game.deposit","game.party","game.master.party"}|battle.KINDS|records.KINDS
OP_CAP=48
VIEW_LIMIT=3400

def valid_game_op(op):
    _exact(op,{"protocol","scope","id","epoch","baseRevision","kind","payload","createdAt"})
    if type(op["protocol"]) is not int or op["protocol"]!=1 or op["kind"] not in KINDS:reject(400,"invalid")
    for k in ("id","epoch"):valid_id(op[k])
    scope(op["scope"]);natural(op["baseRevision"]);natural(op["createdAt"])
    p=op["payload"]
    if op["kind"]=="game.deposit":
        _exact(p,{"command"})
        c=p["command"];_exact(c,{"id","type","kind","qty","hero"})
        if c["id"]!=op["id"] or c["type"]!="deposit" or c["kind"]!="money" or not 1<=natural(c["qty"])<=MAX_SAFE:reject(400,"invalid")
        valid_id(c["hero"])
    elif op["kind"] in ("game.party","game.master.party"):
        prop.command(op)
    elif op["kind"] in battle.KINDS:
        battle.command(op)
    elif op["kind"] in records.KINDS:
        records.command(op)
    else:
        common={"actorId","operationId","fingerprint"}
        if op["kind"]=="game.claim":fields=common
        elif op["kind"]=="game.finish":
            fields=common|{"claimId","result"}|({"manifests"} if isinstance(p,dict) and "manifests" in p else {"views"})
        else:
            fields=common|{"claimId","recipient","manifest"}|({"pages"} if op["kind"]=="game.stage" and isinstance(p,dict) and "pages" in p else {"index","chunk"} if op["kind"]=="game.stage" else set())
        _exact(p,fields)
        for k in ("actorId","operationId"):valid_id(p[k])
        if not isinstance(p["fingerprint"],str) or len(p["fingerprint"])!=64 or any(x not in "0123456789abcdef" for x in p["fingerprint"]):reject(400,"invalid")
        if op["kind"]!="game.claim":valid_id(p["claimId"])
        if op["kind"]=="game.finish":
            check_result(p["result"]);items=p.get("views",p.get("manifests"))
            if not isinstance(items,list) or len(items)!=2:reject(400,"invalid")
        elif op["kind"] in ("game.stage","game.discard"):
            valid_id(p["recipient"]);paging.validate_manifest(p["manifest"])
            if op["kind"]=="game.stage":
                pages=p.get("pages",[{"index":p.get("index"),"chunk":p.get("chunk")}])
                if not isinstance(pages,list) or not 1<=len(pages)<=4:reject(400,"invalid")
                seen=set()
                for page in pages:
                    _exact(page,{"index","chunk"});paging.decode_page(p["manifest"],page["index"],page["chunk"])
                    if page["index"] in seen:reject(400,"invalid")
                    seen.add(page["index"])
    return op

def check_result(r):
    _exact(r,{"ok","why","status"})
    if type(r["ok"]) is not bool or not isinstance(r["why"],str) or len(r["why"])>200 or r["status"] not in (("applied","pending","delivery","settled","rejected") if r["ok"] else ("rejected",)):reject(400,"invalid")

def check_view(v,b,party_rev,expected=None,previous=None,view_limit=VIEW_LIMIT):
    """Existing party wire, fixture bounded; exact identity and own receipt.
    No full room/hero/GM state can appear as top-level or nested extra fields
    in the bounded treasury fixture. The GM is the trusted projection author.
    """
    if not isinstance(v,dict) or len(encode(v).encode())>view_limit or v.get("type")!="view" or v.get("me")!=b["did"] or v.get("rev")!=party_rev:reject(400,"invalid")
    natural(v.get("money"))
    # Treasury-only fixture, no inventory, vehicles, camps, private material or
    # other unimplemented domains sent; the rest of the stable empty view is
    # needed by the preexisting guest receipt handler.
    allowed={"type","lightAreas272","maintenance270","wrecks240","rev","mode","steward","money","reservedMoney","expanded","members","starter","defaults","clock","battlePlace243","battlePlaceEpoch243","battlePlaceRev243","scene","sceneRevision","sceneRules","sceneException","restRules","restPlans","restBindings","restShares","locations","vehicleSites","presence","storages","requests","holds","reserved","receipts","log","logCount","logOffset","me"}
    if not set(v)<=allowed or not isinstance(v.get("receipts"),list) or not isinstance(v.get("storages"),list):reject(400,"invalid")
    for k in ("holds","requests","reserved","wrecks240","maintenance270","lightAreas272","restPlans","restBindings","restShares","vehicleSites","presence"):
        if v.get(k,[])!=[]:reject(400,"invalid")
    if len(v["storages"])!=1 or v["storages"][0].get("id")!="chest" or v["storages"][0].get("items")!=[]:reject(400,"invalid")
    if set(v["storages"][0])!={"resolvedSite218","campParked221","campTravel221","wholeMove221","siteName","escortName223","purchaseOwner223","awaitingEscort223","accessible","id","name","kg","caps","items","used","sharedSite218","returning"}:reject(400,"invalid")
    if v.get("scene") is not None or v.get("sceneException") is not None or v.get("reservedMoney")!=0:reject(400,"invalid")
    if not isinstance(v.get("members"),list) or len(v["members"])!=2:reject(400,"invalid")
    for m in v["members"]:_exact(m,{"did","hero","name"})
    if not isinstance(v.get("log"),list) or len(v["log"])>80:reject(400,"invalid")
    for x in v["log"]:
        _exact(x,{"id","at","actor","action","kind","qty","name","other"})
        if x["kind"]!="money" or x["action"]!="Внесено" or x["name"]!="Казна" or x["other"]!="" or x["actor"] not in [m["name"] for m in v["members"]]:reject(400,"invalid")
        valid_id(x["id"]);natural(x["at"]);natural(x["qty"])
    if previous is not None:
        changing={"money","rev","receipts","log","logCount","battlePlaceRev243"}
        if {k:x for k,x in v.items() if k not in changing}!={k:x for k,x in previous.items() if k not in changing}:reject(400,"invalid")
    if v.get("clock") is not None or len(v.get("locations",[]))!=1 or v["locations"][0].get("id")!="field":reject(400,"invalid")
    if expected is None:
        if v["receipts"]:reject(400,"invalid")
    else:
        if len(v["receipts"])!=1:reject(400,"invalid")
        rc=v["receipts"][0]
        _exact(rc,{"did","id","result","at"});natural(rc["at"])
        if rc.get("did")!=b["did"] or rc.get("id")!=expected["id"] or rc.get("result")!=expected["result"]:reject(400,"invalid")
    return v

class GameContract:
    def __init__(self,svc):
        if type(svc.store) is not SQLiteCompactStore or not svc.store.game_fixture:raise ValueError("explicit SQLite game fixture required")
        self.s=svc
    def configure(self,tx,master_scope,bearer,epoch,bindings,party_rev,views,now,paging_enabled=False,property_domain=False,battle_domain=False,records_domain=False):
        s,r,a=self.s._master(tx,{"scope":master_scope,"epoch":epoch},bearer,now)
        pair=self.s._pair(a["campaign"])
        if type(records_domain) is not bool or records_domain and (battle_domain or not property_domain) or type(battle_domain) is not bool or battle_domain and not property_domain or type(property_domain) is not bool or property_domain and not paging_enabled or type(paging_enabled) is not bool or not a["campaign"].startswith("fixture-07b-") or not isinstance(bindings,list) or not isinstance(views,list) or tx.get("game_room",pair) or len(bindings)!=2 or len(views)!=2:reject(409,"conflict")
        p=tx.get("projection",pair)
        if p["revision"] or p["cursor"] or p["counter"]:reject(409,"conflict")
        registry={}
        natural(party_rev)
        for b in bindings:
            _exact(b,{"sessionId","did","heroId"})
            for k in b:valid_id(b[k])
            if not b["did"].startswith("fixture-07b-") or not b["heroId"].startswith("fixture-07b-"):reject(403,"forbidden")
            target=self.s._by_id(tx,a["campaign"],b["sessionId"])
            if target["session_role"]!="player" or target["revoked"] or now>=target["expires"] or target["actor"] in registry:reject(403,"forbidden")
            if any(x["did"]==b["did"] or x["heroId"]==b["heroId"] for x in registry.values()):reject(409,"conflict")
            registry[target["actor"]]=dict(b)
        for x in views:_exact(x,{"actorId","view"})
        table={x["actorId"]:x["view"] for x in views}
        if set(table)!=set(registry):reject(403,"forbidden")
        for actor,b in registry.items():
            v=records.view(table[actor],b,party_rev) if records_domain else battle.view(table[actor],b,party_rev) if battle_domain else prop.view(table[actor],b,party_rev) if property_domain else check_view(table[actor],b,party_rev,view_limit=paging.MAX_VIEW_BYTES if paging_enabled else VIEW_LIMIT)
            if {(m["did"],m["hero"]) for m in v["members"]}!={(x["did"],x["heroId"]) for x in registry.values()}:reject(403,"forbidden")
            raw=encode(sections.encode_sections(v) if property_domain else v)
            manifest=encode(paging.manifest(raw.encode(),"initial:"+actor,1,0)) if paging_enabled else ""
            tx.insert("game_view",self.s._row(a["campaign"],actor=actor,view=raw,manifest=manifest,revision=0,cursor=0))
        tx.insert("game_room",self.s._row(a["campaign"],bindings=encode(registry),active_actor="",active_id="",op_count=0,party_rev=party_rev,paging=int(paging_enabled),property_domain=int(property_domain),battle_domain=int(battle_domain),records_domain=int(records_domain)))
        return {"configured":True,"epoch":a["epoch"],"revision":0}
    def room(self,tx,a):
        g=tx.get("game_room",self.s._pair(a["campaign"]))
        if not g:reject(503,"unavailable")
        return g
    def binding(self,g,r):
        b=json.loads(g["bindings"]).get(r["actor"])
        if not b or b["sessionId"]!=r["session_id"]:reject(403,"forbidden")
        return b
    def master(self,r,a,now):
        if r["session_role"]!="master" or r["token_hash"]!=a["lease_holder"] or now>=a["lease_expires"]:reject(403,"forbidden")
    def actor_live(self,tx,a,g,actor,now):
        b=json.loads(g["bindings"]).get(actor)
        if not b:reject(403,"forbidden")
        r=self.s._by_id(tx,a["campaign"],b["sessionId"])
        if r["actor"]!=actor or r["revoked"] or now>=r["expires"]:reject(403,"forbidden")
        return b
    @staticmethod
    def receipt(op,a,p,res):
        return {"protocol":1,"scope":op["scope"],"operationId":op["id"],"operationEpoch":op["epoch"],"status":"applied" if res["ok"] else "rejected","reason":None if res["ok"] else "invalid","epoch":a["epoch"],"revision":p["revision"]}
    def response(self,op,phase,receipt=None,**fields):
        return {"mode":"synthetic-game-fixture","operationId":op["id"],"fingerprint":fingerprint(op),"phase":phase,"receipt":receipt,**fields}
    def saved(self,tx,a,op):
        k=(*self.s._pair(a["campaign"]),op["scope"]["actorId"],op["id"])
        old=tx.get("game_op",k)
        if old and old["fingerprint"]!=fingerprint(op):reject(409,"id_collision")
        return k,old
    def insert(self,tx,a,g,op,phase,reply):
        if g["op_count"]>=OP_CAP:reject(429,"quota")
        tx.insert("game_op",self.s._row(a["campaign"],actor=op["scope"]["actorId"],op_id=op["id"],fingerprint=fingerprint(op),operation=encode(op),phase=phase,reply=encode(reply)))
        tx.update("game_room",self.s._pair(a["campaign"]),{"op_count":g["op_count"]+1})
    def action(self,tx,action,s,r,a,payload,now):
        pair=self.s._pair(a["campaign"]);g=self.room(tx,a);p=tx.get("projection",pair)
        if r["session_role"]=="player":b=self.binding(g,r)
        else:self.master(r,a,now);b=None
        if action in ("read","state","events","watch"):
            if action in ("read","state") and payload is not None and not (b and g["paging"] and action=="read"):reject(400,"invalid")
            if action in ("events","watch"):natural(payload)
            if action=="watch":return {"type":"invalidate","scope":s,"epoch":a["epoch"],"eventCursor":p["cursor"],"changed":payload!=p["cursor"]}
            state={"mode":"synthetic-game-fixture"}
            if b:
                view=tx.get("game_view",(*pair,r["actor"]))
                if view["revision"]!=p["revision"] or view["cursor"]!=p["cursor"]:reject(503,"unavailable")
                if g["paging"]:
                    m=json.loads(view["manifest"])
                    first=isinstance(payload,dict) and set(payload) in ({"first"},{"first","receipt"}) and payload["first"] is True
                    if payload is not None and action=="read" and not first:
                        batch="indices" in payload if isinstance(payload,dict) else False
                        _exact(payload,{"generation","indices"} if batch else {"generation","index"})
                        indices=payload["indices"] if batch else [payload["index"]]
                        if not isinstance(indices,list) or not 1<=len(indices)<=4 or any(type(i) is not int or not 0<=i<m["pages"] for i in indices) or len(set(indices))!=len(indices):reject(400,"invalid")
                        if payload["generation"]!=m["generation"]:reject(409,"conflict")
                        base={"scope":s,"epoch":a["epoch"],"revision":p["revision"],"eventCursor":p["cursor"],"manifest":m}
                        pages=[{"index":i,"chunk":paging.piece(view["view"].encode(),i)} for i in indices]
                        result={**base,"type":"game-pages","pages":pages} if batch else {**base,"type":"game-page",**pages[0]}
                        if len(encode(result).encode())>8192:reject(400,"invalid")
                        return result
                    state["partyManifest"]=m
                    if first and "receipt" in payload:
                        op=valid_game_op(payload["receipt"])
                        if op["scope"]!=s or op["kind"] not in ({"game.deposit","game.party","game.records"}|battle.KINDS):reject(403,"forbidden")
                        _,saved=self.saved(tx,a,op)
                        state["gameReceipt"]=json.loads(saved["reply"]) if saved else {"receipt":None,"phase":"absent"}
                    if first:
                        base={"scope":s,"epoch":a["epoch"],"revision":p["revision"],"eventCursor":p["cursor"],"manifest":m}
                        state["firstPages"]={**base,"type":"game-pages","pages":[{"index":i,"chunk":paging.piece(view["view"].encode(),i)} for i in range(min(4,m["pages"]))]}
                else:state["party"]=json.loads(view["view"])
            elif g["active_actor"]:
                pending=tx.get("game_op",(*pair,g["active_actor"],g["active_id"]))
                state["pending"]={"operation":json.loads(pending["operation"]),"fingerprint":pending["fingerprint"],"phase":pending["phase"]}
            snapshot={"scope":s,"epoch":a["epoch"],"revision":p["revision"],"eventCursor":p["cursor"],"state":state}
            if len(encode(snapshot).encode())>8192:reject(400,"invalid")
            return {"scope":s,"events":[],"eventCursor":p["cursor"],"reset":True,"snapshot":snapshot} if action=="events" else snapshot
        op=valid_game_op(payload)
        if op["scope"]!=s:reject(403,"forbidden")
        if op["kind"] in ("game.party","game.master.party") and not g["property_domain"]:reject(403,"forbidden")
        if op["kind"] in battle.KINDS and not g["battle_domain"] or g["battle_domain"] and op["kind"] in ("game.deposit","game.party","game.master.party"):reject(403,"forbidden")
        if op["kind"] in records.KINDS and not g["records_domain"] or g["records_domain"] and op["kind"] in ({"game.deposit","game.party","game.master.party"}|battle.KINDS):reject(403,"forbidden")
        if (op["kind"] in ("game.deposit","game.party","game.records") or op["kind"] in battle.KINDS)!=(b is not None):reject(403,"forbidden")
        k,old=self.saved(tx,a,op)
        if action=="receipt":return json.loads(old["reply"]) if old else {"receipt":None,"phase":"absent"}
        if action!="submit":reject(404,"unavailable")
        if old:return json.loads(old["reply"])
        if op["epoch"]!=a["epoch"] or op["baseRevision"]!=p["revision"]:reject(409,"conflict")
        if op["kind"] in INTENTS:
            if b and op["payload"]["command"].get("heroId" if op["kind"] in battle.KINDS else "hero")!=b["heroId"]:reject(403,"forbidden")
            if g["active_actor"]:reject(409,"conflict")
            reply=self.response(op,"pending")
            self.insert(tx,a,g,op,"pending",reply)
            tx.update("game_room",pair,{"active_actor":r["actor"],"active_id":op["id"]})
            return reply
        q=op["payload"]
        if (q["actorId"],q["operationId"])!=(g["active_actor"],g["active_id"]):reject(409,"conflict")
        targetkey=(*pair,q["actorId"],q["operationId"]);target=tx.get("game_op",targetkey)
        if not target or target["fingerprint"]!=q["fingerprint"]:reject(409,"id_collision")
        original=json.loads(target["operation"]);
        if original["kind"] in ("game.master.party","game.master.records"):
            if q["actorId"]!=r["actor"]:reject(403,"forbidden")
        else:self.actor_live(tx,a,g,q["actorId"],now)
        if op["kind"]=="game.claim":
            if target["phase"]!="pending":reject(409,"conflict")
            reply=self.response(op,"claimed",intent=original,intentFingerprint=target["fingerprint"],claimId=op["id"],partyRevision=g["party_rev"],claimAt=now)
            self.insert(tx,a,g,op,"claimed",reply)
            tx.update("game_op",targetkey,{"phase":"claimed","reply":encode(self.response(original,"claimed",claimId=op["id"]))})
            return reply
        claim=tx.get("game_op",(*pair,r["actor"],q["claimId"]))
        if target["phase"]!="claimed" or not claim or claim["phase"]!="claimed" or json.loads(claim["reply"])["intentFingerprint"]!=target["fingerprint"]:reject(409,"conflict")
        if op["kind"] in ("game.stage","game.discard"):
            if not g["paging"] or q["recipient"] not in json.loads(g["bindings"]):reject(403,"forbidden")
            self.actor_live(tx,a,g,q["recipient"],now)
            if op["kind"]=="game.stage":
                # All recipients share a claim-level generation sequence. If
                # a recipient had never staged, it may join the explicitly
                # renewed generation after the other recipient's exact discard.
                first_seq=1
                for peer in json.loads(g["bindings"]):
                    if peer==q["recipient"]:continue
                    other=tx.get("game_stage",(*pair,peer))
                    if other:
                        if other["claim_id"]!=q["claimId"] or other["seq"]>q["manifest"]["seq"] or other["manifest"] and other["seq"]!=q["manifest"]["seq"]:reject(409,"conflict")
                        if other["seq"]==q["manifest"]["seq"]:first_seq=other["seq"]
                for page in q.get("pages",[{"index":q.get("index"),"chunk":q.get("chunk")}]):
                    paging.stage(tx,self.s,pair,q["recipient"],q["claimId"],q["manifest"],page["index"],page["chunk"],now,self.s.deadline,first_seq)
                phase="staged"
            else:
                paging.discard(tx,pair,q["recipient"],q["claimId"],q["manifest"],now);phase="discarded"
            reply=self.response(op,phase)
            self.insert(tx,a,g,op,phase,reply)
            return reply
        newp={**p,"revision":p["revision"]+1,"cursor":p["cursor"]+1}
        newparty=None if g["battle_domain"] or g["records_domain"] else g["party_rev"]+1
        registry=json.loads(g["bindings"]);views={};raws={};manifests={}
        if bool(g["paging"])!=("manifests" in q):reject(400,"invalid")
        for x in q.get("views",q.get("manifests")):
            _exact(x,{"actorId","manifest"} if g["paging"] else {"actorId","view"})
            actor=x["actorId"]
            if actor not in registry or actor in views:reject(403,"forbidden")
            self.actor_live(tx,a,g,actor,now)
            expected={"id":original["id"],"result":q["result"]} if actor==q["actorId"] else None
            previous=json.loads(tx.get("game_view",(*pair,actor))["view"])
            if g["property_domain"]:previous=sections.decode_sections(previous)
            if g["paging"]:
                m=x["manifest"];raw,v=paging.assemble(tx,pair,actor,q["claimId"],m,now)
                if m["generation"]==json.loads(tx.get("game_view",(*pair,actor))["manifest"])["generation"]:reject(409,"conflict")
                if g["battle_domain"] or g["records_domain"]:
                    v=sections.decode_sections(v)
                    if newparty is None:newparty=natural(v.get("rev"))
                    if newparty<g["party_rev"] or newparty>g["party_rev"]+8:reject(409,"conflict")
                    views[actor]=(records.view if g["records_domain"] else battle.view)(v,registry[actor],newparty,expected,previous)
                else:
                    views[actor]=prop.view(sections.decode_sections(v),registry[actor],newparty,expected,previous) if g["property_domain"] else check_view(v,registry[actor],newparty,expected,previous,paging.MAX_VIEW_BYTES)
                raws[actor]=raw.decode();manifests[actor]=m
            else:
                views[actor]=check_view(x["view"],registry[actor],newparty,expected,previous)
                raws[actor]=encode(views[actor])
        if g["records_domain"] and any(len({encode(v[k]) for v in views.values()})!=1 for k in ("campaignRules","publicRecords","clock")):reject(409,"conflict")
        if set(views)!=set(registry) or len({v["money"] for v in views.values()})!=1 or g["paging"] and (len({m["seq"] for m in manifests.values()})!=1 or len({m["expiresAt"] for m in manifests.values()})!=1):reject(400,"invalid")
        # No client can create an applied outcome. Master publishes the exact
        # game receipt and two scoped views in one compact transaction.
        terminal=self.response(original,"terminal",self.receipt(original,a,newp,q["result"]),gameResult=q["result"],partyRevision=newparty)
        finish=self.response(op,"terminal",self.receipt(op,a,newp,{"ok":True}),gameResult=q["result"],partyRevision=newparty)
        self.insert(tx,a,g,op,"terminal",finish)
        tx.update("game_op",targetkey,{"phase":"terminal","reply":encode(terminal)})
        tx.update("game_op",(*pair,r["actor"],q["claimId"]),{"phase":"finished"})
        for actor,v in views.items():
            tx.update("game_view",(*pair,actor),{"view":raws[actor],"manifest":encode(manifests[actor]) if g["paging"] else "","revision":newp["revision"],"cursor":newp["cursor"]})
            if g["paging"]:paging.cleanup_published(tx,pair,actor,manifests[actor])
        tx.update("projection",pair,{"revision":newp["revision"],"cursor":newp["cursor"]})
        tx.update("game_room",pair,{"active_actor":"","active_id":"","party_rev":newparty})
        return finish
