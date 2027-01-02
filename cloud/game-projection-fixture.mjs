// CLOUD-07A. In-process synthetic fixture only: never imported by the PWA.
// Reuse the game's canonical projections, not a second game model.
// Scope/actor bindings are supplied by the trusted fixture operator, NOT by a player.
import {CloudError,id,natural,scopeOf,equalScope,copy} from './contract.mjs';
function fail(code,message){throw new CloudError(code,message);}
function fixtureId(v){id(v);if(!v.startsWith('fixture-07a-'))fail('invalid','synthetic identity required');return v;}
function wire(v){return copy(JSON.parse(JSON.stringify(v)));}
function rev(v){return natural(v??0);}
function one(rows,fn){const found=rows.filter(fn);return found.length===1?found[0]:null;}
export function openGameFixture({fixtureOnly,D,accountRef,campaignId,masterDid,actors}){
  if(fixtureOnly!==true||!D?.S||!Array.isArray(actors)||actors.length!==2)
    fail('invalid','explicit isolated fixture required');
  [accountRef,campaignId,masterDid].forEach(fixtureId);
  const registry=new Map();
  for(const a of actors){
    const actorId=fixtureId(a.actorId),did=fixtureId(a.did),heroId=fixtureId(a.heroId);
    if(registry.has(actorId)||did===masterDid||[...registry.values()].some(x=>x.did===did||x.heroId===heroId))
      fail('invalid','duplicate actor binding');
    registry.set(actorId,Object.freeze({did,heroId}));
  }
  function hostRoom(){
    if(D.netIsGuest?.()||D.S.rooms.length!==1||D.S.rooms[0].id!==campaignId||
       D.S.chars.some(c=>!c.id?.startsWith('fixture-07a-'))||
       D.S.gm.combat.some(e=>!e.id?.startsWith('fixture-07a-')))
      fail('forbidden','fixture host room only');
    const r=D.S.rooms[0];
    if(!Array.isArray(r.players)||r.players.length!==registry.size||
      [...registry.values()].some(a=>!one(r.players,x=>x.did===a.did&&x.heroId===a.heroId&&!x.kicked)))
      fail('forbidden','fixture membership changed');
    return r;
  }
  hostRoom();
  function player(requested){
    const scope=scopeOf(requested),a=registry.get(scope.actorId);
    if(!a||!equalScope(scope,{providerId:'test',accountRef,campaignId,actorId:scope.actorId}))
      fail('forbidden','scope or actor');
    return {scope,a,room:hostRoom()};
  }
  // Existing projections are per actor; full room, GM combat, local heroes,
  // personal notes and receipt journals never leave this boundary.
  return Object.freeze({
    capture(requested,{epoch,revision,eventCursor,receiptIds=[]}){
      const {scope,a,room}=player(requested);
      id(epoch);natural(revision);natural(eventCursor);
      if(!Array.isArray(receiptIds)||receiptIds.length>100)fail('invalid','receipt page');
      receiptIds.forEach(id);
      const rules=D.campaignData(room.rulesData),publicData=D.publicWireData(room.publicData);
      const party=D.partyTest.view(room,a.did,receiptIds,0),battle=D.netBattleSnapshot(room,a.did);
      if(!rules||!publicData||!D.partyTest.validView(party,a.did)||!battle)
        fail('invalid','game projection rejected');
      const rulesRev=rev(room.rulesRev);
      if(!rulesRev)fail('invalid','unconfirmed rules');
      return wire({protocol:1,mode:'synthetic-fixture',scope,epoch,revision,eventCursor,
        room:{roomId:campaignId,masterDid,name:String(room.name||'').slice(0,120),rulesRev,
          rulesData:rules,publicRev:rev(room.publicRev),publicData},
        actor:{did:a.did,heroId:a.heroId},party,battle,
        // PC presence and incoming mutations are not implemented here.
        coverage:{heroPresence:false,combat:'projection',powers:'projection',party:'projection',
          transport:'projection',camp:'projection',calendar:'projection',rules:'projection',publicRecords:'projection'}});
    }
  });
}
// Explicit test-only local binding. This is not a network snapshot application
// or a confirmed operation. The existing campaign binding is the only owner of
// the hero's identity; no copy/replacement of the character or global rules.
export function bindFixtureHero({fixtureOnly,D,scope,projection,heroId}){
  if(fixtureOnly!==true||projection?.mode!=='synthetic-fixture'||!equalScope(scope,projection.scope)||
    scope.providerId!=='test'||projection.actor?.heroId!==heroId)
    fail('forbidden','fixture binding');
  [scope.accountRef,scope.campaignId,scope.actorId,heroId,projection.actor.did,projection.room.masterDid].forEach(fixtureId);
  if(projection.room.roomId!==scope.campaignId||D.S.rooms.length||
     D.S.chars.length!==1||D.S.chars[0].id!==heroId)
    fail('forbidden','isolated local profile required');
  const c=D.S.chars[0],r={...wire(projection.room),rulesHave:projection.room.rulesRev};
  if(!D.campaignHeroEligible(c,r))fail('conflict','existing binding or different rules');
  const previous=D.cp(D.S);
  if(!D.bindCampaignHero(c,r))fail('conflict','cannot bind');
  if(!D.save()){D.S=previous;fail('storage','local save failed');}
  return wire({heroId:c.id,campaignKey:D.campaignKey(r),rulesRev:r.rulesRev});
}
