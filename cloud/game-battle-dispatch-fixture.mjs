// Domain adapter to the SAME compact intent/claim/stage/result protocol.
// Only usable with the controlled VM wire seam. Existing SW.net handlers own
// validation, battle effects, receipts and sheet changes.
import {CloudError,canonical,copy,operation,equalScope,receipt as verifyReceipt} from './contract.mjs';
import {fingerprint,planPagedFinish,TTL} from './game-paging-fixture.mjs';
import {DurableOutbox} from './outbox.mjs';
const fail=(code,msg)=>{throw new CloudError(code,msg);};
const wire=v=>copy(JSON.parse(JSON.stringify(v)));
const same=(a,b)=>canonical(wire(a))===canonical(wire(b));
const synthetic=x=>typeof x==='string'&&x.startsWith('fixture-07b-');
const findRoom=(state,id)=>state.rooms.find(x=>x.id===id);
export function battleMasterFixture({fixtureOnly,H,scope,epoch,actors}){
 const D=H.D,w=H.w,storage={getItem:k=>H.store.get(k)??null};
 if(fixtureOnly!==true||!synthetic(scope.campaignId)||D.__cloudBattle!==w||actors.length!==2)fail('forbidden','VM seam required');
 const live=()=>{const r=findRoom(D.S,scope.campaignId);if(!r||D.S.rooms.length!==1||D.S.chars.some(c=>!synthetic(c.id))||r.players.length!==2||actors.some(a=>r.players.filter(p=>p.did===a.did&&p.heroId===a.heroId&&!p.kicked).length!==1))fail('forbidden','fixture membership');return r;};
 const saved=()=>JSON.parse(storage.getItem(D.KEY));
 const saveRoom=()=>findRoom(saved(),scope.campaignId);
 const actor=op=>actors.find(x=>x.actorId===op.scope.actorId);
 const resultOf=rc=>{if(rc.result==='unknown')fail('conflict','unknown game result fenced');return {ok:rc.result==='queued'||rc.result==='applied',status:rc.result==='queued'?'pending':rc.result==='applied'?'applied':'rejected',why:rc.result==='queued'||rc.result==='applied'?'':rc.result};};
 function view(r,entry){
  return actors.map(a=>({actorId:a.actorId,view:wire({...D.partyTest.view(r,a.did,[],0),battle:D.netBattleSnapshot(r,a.did),battleReceipt:entry&&entry.op.scope.actorId===a.actorId?receiptFor(r,entry):null})}));
 }
 function receiptFor(r,row){
  const a=actor(row.op);
  return row.op.kind==='game.battleResult'?row.targetResult:r.battleReceipts?.find(x=>x.did===a.did&&x.id===row.op.id);
 }
 function durable(claim){
  const r=saveRoom(),row=r.cloud07bBattle?.find(x=>x.op.id===claim.intent.id&&x.op.scope.actorId===claim.intent.scope.actorId);
  if(!row)return null;
  if(!same(row.op,claim.intent)||row.fp!==claim.intentFingerprint||row.claimId!==claim.claimId)fail('id_collision','journal identity');
  const rc=receiptFor(r,row);if(!rc)fail('storage','journal without exact canonical result');
  return {r,row,rc};
 }
 function outbound(claim){
  const out=durable(claim);if(!out)fail('storage','no durable battle receipt');
  const {r,row,rc}=out;if(!same(live(),r))fail('conflict','canonical GM changed');
  return operation({scope,id:row.finishId,epoch,baseRevision:row.op.baseRevision,kind:'game.finish',createdAt:row.op.createdAt,payload:{actorId:row.op.scope.actorId,operationId:row.op.id,fingerprint:row.fp,claimId:row.claimId,result:resultOf(rc),views:view(r,row)}});
 }
 return Object.freeze({
  initialViews(){return view(live(),null);},
  dispatch(claim){
   const op=operation(claim.intent),r=live(),a=actor(op),cmd=op.payload.command;
   if(claim.phase!=='claimed'||!['game.battle','game.battleResult'].includes(op.kind)||!a||cmd.heroId!==a.heroId||op.scope.campaignId!==scope.campaignId||op.scope.accountRef!==scope.accountRef||op.scope.providerId!==scope.providerId||op.epoch!==epoch||fingerprint(op)!==claim.intentFingerprint)fail('forbidden','intent');
   if(durable(claim))return outbound(claim);
   const journal=r.cloud07bBattle||[];
   if(journal.length>=12||journal.some(x=>!x.ack)||!same(r,saveRoom())||r.party.rev!==claim.partyRevision)fail('conflict','canonical state or unresolved outbound');
   const before=D.cp(D.S),row={op:wire(op),fp:claim.intentFingerprint,claimId:claim.claimId,finishId:'finish:'+claim.claimId,ack:false};
   r.cloud07bBattle=journal.concat([row]);
   const start=H.writes.length;
   let caught=false;
   try{
    if(op.kind==='game.battle'){
      // Existing network command validation, game handler, room receipt and
      // localStorage commit. Wire seam only captures outgoing messages.
      w.receive({t:'battleCmd',from:a.did,to:'fixture-07b-gm',text:JSON.stringify(cmd)});
    }else{
      // Existing addressed target outcome handler. It mutates canonical room
      // synchronously; persist exact outcome pointer in the same game save.
      const ok=D.netBattleDamageResult(r,a.did,cmd);
      row.targetResult={id:op.id,did:a.did,result:ok?'applied':'denied',at:Date.now()};
      if(!D.save())caught=true;
    }
   }catch(e){caught=true;}
   // Every canonical write during this limited handler must contain the
   // exact journal AND game receipt. Detect any hidden partial write.
   let committed=false;
   for(const event of H.writes.slice(start).filter(x=>x.k===D.KEY)){
    const state=JSON.parse(event.v),savedRoom=findRoom(state,scope.campaignId),j=savedRoom.cloud07bBattle?.find(x=>x.claimId===claim.claimId);
    if(!j||!receiptFor(savedRoom,j))fail('storage','partial domain commit, stop');
    committed=true;
   }
   if(!committed){D.S=before;fail('storage','no durable result');}
   const d=durable(claim);if(caught||!d||!same(live(),d.r))fail('storage','committed; reload');
   return outbound(claim);
  },
  recover:outbound,
  plan(claim){
   const f=outbound(claim),r=live(),row=r.cloud07bBattle.find(x=>x.claimId===claim.claimId);
   if(!row.paging){row.paging={seq:1,expiresAt:claim.claimAt+TTL,sections:true};if(!D.save())fail('storage','manifest not saved');}
   return planPagedFinish(f,claim,row.paging);
  },
  confirm(claim,reply){
   const f=outbound(claim),r=live(),row=r.cloud07bBattle.find(x=>x.claimId===claim.claimId),op=planPagedFinish(f,claim,row.paging).finish;
   if(reply?.phase!=='terminal'||reply.fingerprint!==fingerprint(op)||verifyReceipt(reply.receipt,op).status!=='applied'||!same(reply.gameResult,f.payload.result))fail('conflict','result');
   row.ack=true;if(!D.save())fail('storage','ack write');return true;
  }
 });
}
export function battlePlayerFixture({fixtureOnly,H,scope,epoch,actor}){
 const D=H.D,w=H.w,r=H.r,storage={getItem:k=>H.store.get(k)??null,setItem:(k,v)=>H.store.set(k,v)},box=new DurableOutbox(storage,scope,{limit:16});
 if(fixtureOnly!==true||!synthetic(scope.campaignId)||D.__cloudBattle!==w||actor.actorId!==scope.actorId||D.S.chars.length!==1||D.S.chars[0].id!==actor.heroId)fail('forbidden','VM fixture');
 const local=()=>D.partyTest.local(r,true);
 function view(snapshot){
  if(!equalScope(snapshot.scope,scope)||snapshot.epoch!==epoch||snapshot.state?.mode!=='synthetic-game-fixture')fail('forbidden','scope');
  const v=snapshot.state.party;if(v.me!==actor.did||!v.battle||v.battle.incoming?.some(x=>x.heroId!==actor.heroId)||snapshot.revision<(local().cloudBattleRevision??0))fail('conflict','view');
  D.partyGuestMessage(r,wire(v));w.view(wire(v.battle));
  local().cloudBattleRevision=snapshot.revision;
  if(!D.save())fail('storage','confirmed view revision');
  return v;
 }
 function opFor(cmd,kind,createdAt){
  const x=operation({scope,id:kind==='game.battleResult'?'delivery:'+cmd.id:cmd.id,epoch,baseRevision:local().cloudBattleRevision,kind,payload:{command:wire(cmd)},createdAt});
  box.enqueue(x);return x;
 }
 return Object.freeze({
  view,
  powerOperation(){
   const row=D.S.netAttackOutbox.find(x=>x.roomId===r.roomId&&x.payload.heroId===actor.heroId);
   if(!row)fail('conflict','no actual cast outbox');
   return opFor(row.payload,'game.battle',row.payload.at);
  },
  incomingOperation(snapshot){
   const v=view(snapshot),inbound=v.battle.incoming.find(x=>x.heroId===actor.heroId);
   if(!inbound)fail('conflict','no addressed delivery');
   const result=D.netBattleIncomingApply(r,inbound);
   if(!result)fail('storage','no durable recipient outcome');
   let rec=D.S.netReceipts.find(x=>x.id==='battle:'+inbound.id&&x.roomId===r.roomId&&x.masterDid===r.masterDid);
   // The existing handler's precondition rejection (e.g. linked sheet is
   // unlocked) returns before writing a receipt. In this explicit fixture
   // only, durably record THAT exact returned rejection, no game mutation.
   // An unlinked/mismatched identity cannot be acknowledged on behalf of it.
   if(!rec&&result==='rejected'&&D.campaignHero(r)?.id===actor.heroId&&inbound.heroId===actor.heroId){
     const rows=D.S.netReceipts;rec={id:'battle:'+inbound.id,roomId:r.roomId,masterDid:r.masterDid,result:'rejected',penetrated:false,at:Date.now(),maintenance270:!!inbound.maintenance270};
     D.S.netReceipts=D.retainNetReceipts270(rows.concat([rec]));
     if(!D.save()){D.S.netReceipts=rows;fail('storage','rejection not durably saved');}
   }
   if(!rec||rec.result!==result)fail('storage','exact recipient receipt required');
   return opFor({id:inbound.id,heroId:actor.heroId,result:rec.result},'game.battleResult',rec.at);
  },
  turnOperation(payload){
   w.realTurn(payload);const packet=w.drain().find(m=>m.t==='battleCmd');
   if(!packet)fail('conflict','no actual turn command');
   const cmd=JSON.parse(packet.text),l=local();l.cloudBattleTurn={command:cmd,revision:l.cloudBattleRevision,done:false};
   if(!D.save())fail('storage','turn intent not saved');
   return opFor(cmd,'game.battle',cmd.at);
  },
  terminal(op,reply,snapshot){
   if(reply?.phase!=='terminal'||reply.fingerprint!==fingerprint(op))fail('conflict','exact result');
   const rec=verifyReceipt(reply.receipt,op),v=snapshot.state.party,ack=v.battleReceipt;
   if(!ack||ack.did!==actor.did||ack.id!==op.id||(rec.status==='applied')!==reply.gameResult.ok)fail('conflict','receipt/view');
   box.acknowledge(rec);
   if(op.kind==='game.battle'){
     // Existing actual source receipt applies the standard debit/refund or
     // turn completion acknowledgement. Queued is not target effect active.
     w.receive({t:'battleAck',from:r.masterDid,to:actor.did,text:JSON.stringify({roomId:r.roomId,id:op.id,result:ack.result,noEffect253:ack.noEffect253,healReason251:ack.healReason251,healPending257:ack.healPending257})});
     if(op.payload.command.type==='powerBatch'&&D.S.netAttackOutbox.some(x=>x.payload.id===op.id))fail('storage','cast receipt pending');
     if(op.payload.command.type==='turn'){local().cloudBattleTurn.done=true;if(!D.save())fail('storage','turn result');}
   }
   view(snapshot);return true;
  },outbox:box
 });
}
