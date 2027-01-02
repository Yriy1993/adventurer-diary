// 07B-1: isolated fixture only, NOT imported by the game PWA.
// The real party queue/hostCommand/guestMessage remain the sole game handlers.
// The host's canonical save includes the dispatch pointer AND real party receipt
// in the very same setItem performed by party.js write(); no separate GM key.
import {CloudError,canonical,copy,operation,equalScope,receipt as verifyReceipt} from './contract.mjs';
import {DurableOutbox} from './outbox.mjs';
import {fingerprint,planPagedFinish,TTL} from './game-paging-fixture.mjs';
const fail=(code,msg)=>{throw new CloudError(code,msg);};
const wire=v=>copy(JSON.parse(JSON.stringify(v)));
const synth=v=>typeof v==='string'&&v.startsWith('fixture-07b-');
const findRoom=(state,id)=>state.rooms.find(r=>r.id===id);
const same=(a,b)=>canonical(wire(a))===canonical(wire(b));
function cmdValid(c){
  return c&&Object.keys(c).sort().join(',')==='hero,id,kind,qty,type'&&c.type==='deposit'&&c.kind==='money'&&Number.isSafeInteger(c.qty)&&c.qty>0&&synth(c.hero);
}
function partyValid(c,master=false){
  if(!c||!c.id||(!master&&!synth(c.hero)))return false;
  if(['approve','reject'].includes(c.type))return typeof c.request==='string';
  if(c.type==='move')return c.kind==='item'&&Number.isSafeInteger(c.qty)&&c.qty>0&&[c.storage,c.to,c.item].every(x=>typeof x==='string');
  if(master)return false;
  if(c.type==='withdraw')return ['money','item'].includes(c.kind)&&Number.isSafeInteger(c.qty)&&c.qty>0&&typeof c.storage==='string'&&(c.kind==='money'||typeof c.item==='string');
  if(c.type==='deposit')return cmdValid(c)||c.kind==='item'&&Number.isSafeInteger(c.qty)&&c.qty>0&&typeof c.item==='string'&&typeof c.storage==='string'&&!!c.bundle;
  return c.type==='deliveryAck'&&typeof c.hold==='string'&&typeof c.received==='boolean';
}
function stored(storage,D){
  const raw=storage.getItem(D.KEY);
  if(!raw)fail('storage','canonical save missing');
  return JSON.parse(raw);
}
export function gameMasterFixture({fixtureOnly,D,storage,scope,epoch,actors,property=false}){
  if(fixtureOnly!==true||!synth(scope.campaignId)||actors.length!==2)fail('forbidden','fixture only');
  function live(){
    if(D.net?.online?.state?.active||D.S.rooms.length!==1||D.S.chars.some(c=>!synth(c.id))||D.S.gm.combat.length)fail('forbidden','isolated host only; second transport closed');
    const r=findRoom(D.S,scope.campaignId);
    if(!r||r.players.length!==2||actors.some(a=>!synth(a.did)||!synth(a.heroId)||r.players.filter(p=>p.did===a.did&&p.heroId===a.heroId&&!p.kicked).length!==1))fail('forbidden','membership');
    return r;
  }
  function views(r,row){
    return actors.map(a=>({actorId:a.actorId,view:wire(D.partyTest.view(r,a.did,row&&a.actorId===row.op.scope.actorId?[row.op.id]:[],0))}));
  }
  function durableRow(claim){
    const r=findRoom(stored(storage,D),scope.campaignId);
    const row=(r.cloud07bDispatch||[]).find(x=>x.op.id===claim.intent.id&&x.op.scope.actorId===claim.intent.scope.actorId);
    if(!row)return null;
    if(!same(row.op,claim.intent)||row.fp!==claim.intentFingerprint||row.claimId!==claim.claimId)fail('id_collision','journal identity');
    const a=row.op.kind==='game.master.party'?{did:"@master"}:actors.find(x=>x.actorId===row.op.scope.actorId);
    const rc=r.party.receipts.find(x=>x.id===row.op.id&&x.did===a.did);
    if(!rc||r.party.rev!==row.partyBefore+1)fail('conflict','canonical receipt or revision unavailable');
    return {r,row,rc};
  }
  function outbound(claim){
    const got=durableRow(claim);
    if(!got)fail('storage','not durably executed');
    const {r,row,rc}=got;
    // The pointer to the exact persisted result, party revision and operation
    // are the durable outbox. Derive wire from that canonical saved revision,
    // never from speculative UI state. No subsequent write while unresolved.
    if(!same(live(),r))fail('conflict','host state changed since committed result');
    return operation({scope,id:row.finishId,epoch,baseRevision:row.op.baseRevision,kind:'game.finish',createdAt:row.op.createdAt,
      payload:{actorId:row.op.scope.actorId,operationId:row.op.id,fingerprint:row.fp,claimId:row.claimId,result:wire(rc.result),views:views(r,row)}});
  }
  return Object.freeze({
    initialViews(){return views(live(),null);},
    prepareMaster(command,baseRevision,createdAt){
      const r=live(),op=operation({scope,id:command.id,epoch,baseRevision,createdAt,kind:'game.master.party',payload:{command:wire(command)}});
      if(!property||!partyValid(command,true)||(r.cloud07bMasterOut||[]).length>=16||r.cloud07bMasterOut?.some(x=>!x.ack))fail('conflict','master queue');
      const old=D.cp(D.S);r.cloud07bMasterOut=(r.cloud07bMasterOut||[]).concat([{op,ack:false}]);
      if(!D.save()){D.S=old;fail('storage','master intent not saved');}return op;
    },
    dispatch(claim){
      const op=operation(claim.intent),r=live(),master=op.kind==='game.master.party',a=master&&equalScope(op.scope,scope)?{did:'@master'}:actors.find(a=>a.actorId===op.scope.actorId);
      if(claim.phase!=='claimed'||!(op.kind==='game.deposit'||property&&['game.party','game.master.party'].includes(op.kind))||op.epoch!==epoch||op.scope.campaignId!==scope.campaignId||op.scope.accountRef!==scope.accountRef||op.scope.providerId!==scope.providerId||
        !a||!(property?partyValid(op.payload.command,master):cmdValid(op.payload.command))||!master&&op.payload.command.hero!==a.heroId||master&&!r.cloud07bMasterOut?.some(x=>!x.ack&&same(x.op,op))||op.payload.command.id!==op.id||
        fingerprint(op)!==claim.intentFingerprint||!claim.claimId)
        fail('forbidden','invalid claimed intent');
      const old=durableRow(claim);if(old)return outbound(claim);
      const durable=findRoom(stored(storage,D),scope.campaignId);
      if(!durable||!same(r,durable)||r.party.rev!==claim.partyRevision||r.party.receipts.some(x=>x.did===a.did&&x.id===op.id))fail('conflict','stale or foreign canonical game state');
      const journal=r.cloud07bDispatch||[];
      if(journal.length>=16||journal.some(x=>!x.ack))fail('conflict','previous outbox not acknowledged');
      const previous=D.cp(D.S);
      r.cloud07bDispatch=journal.concat([{op:wire(op),fp:claim.intentFingerprint,claimId:claim.claimId,partyBefore:r.party.rev,finishId:'finish:'+claim.claimId,ack:false}]);
      let error=null;
      try{D.partyTest.hostCommand(r,a.did,wire(op.payload.command));}catch(e){error=e;}
      // Distinguish before-write failure and after-write uncertainty by reading
      // the canonical storage key, not the JS return value. If stored commit
      // is visible recover after a real process restart/D.load before retry.
      const saved=durableRow(claim);
      if(!saved){D.S=previous;fail('storage','no durable game result');}
      if(error||!same(live(),saved.r))fail('storage','committed; reload canonical state before readback');
      return outbound(claim);
    },
    recover:outbound,
    stagePlan(claim,renew=null){
      const finish=outbound(claim),r=live(),row=r.cloud07bDispatch.find(x=>x.claimId===claim.claimId);
      const old=row.paging;
      if(!old||renew){
        if(renew&&(!old||renew.seq!==old.seq+1||!Number.isSafeInteger(renew.expiresAt)||renew.expiresAt<=old.expiresAt))fail('invalid','explicit new generation');
        const next={...(renew||{seq:1,expiresAt:claim.claimAt+TTL}),sections:property};
        const plan=planPagedFinish(finish,claim,next),previous=D.cp(D.S);row.paging=wire(next);
        if(!D.save()){D.S=previous;fail('storage','stage plan save failed');}
        return plan;
      }
      return planPagedFinish(finish,claim,old);
    },
    confirm(claim,finishReply){
      const original=outbound(claim),row0=live().cloud07bDispatch.find(x=>x.claimId===claim.claimId);
      const finish=row0.paging?planPagedFinish(original,claim,row0.paging).finish:original;
      if(finishReply?.phase!=='terminal'||finishReply?.operationId!==finish.id||finishReply.fingerprint!==fingerprint(finish)||verifyReceipt(finishReply.receipt,finish).status!=='applied'||
         !same(finishReply.gameResult,finish.payload.result))fail('conflict','not exact terminal server result');
      const previous=D.cp(D.S),r=live(),row=r.cloud07bDispatch.find(x=>x.claimId===claim.claimId);
      row.ack=true;if(row.op.kind==='game.master.party'){const local=r.cloud07bMasterOut.find(x=>same(x.op,row.op));if(!local)fail('conflict','master intent missing');local.ack=true;}
      if(!D.save()){D.S=previous;fail('storage','ack save failed');}
      return true;
    }
  });
}
export function gamePlayerFixture({fixtureOnly,D,storage,scope,epoch,actor,room,initialPartyRevision,property=false}){
  if(fixtureOnly!==true||!synth(scope.campaignId)||scope.actorId!==actor.actorId||!synth(actor.heroId)||D.S.rooms.length||D.S.chars.length!==1||D.S.chars[0].id!==actor.heroId)fail('forbidden','isolated player only');
  const box=new DurableOutbox(storage,scope,{limit:16});
  const local=()=>D.partyTest.local(room,false);
  const c=()=>D.campaignHero(room);
  const pending=()=>local()?.out?.find(x=>x.status==='pending'&&(property?partyValid(x.command):cmdValid(x.command)));
  function ingest(snapshot){
    if(!equalScope(snapshot.scope,scope)||snapshot.epoch!==epoch||snapshot.state?.mode!=='synthetic-game-fixture')fail('forbidden','scope');
    const v=snapshot.state.party;
    if(v.rev!==snapshot.revision+initialPartyRevision||!D.partyTest.validView(v,actor.did))fail('invalid','projection revision');
    const row=pending();
    // A disconnected or merely transport-accepted operation must remain in
    // the real game queue. No newer view while a terminal receipt is absent.
    if(row&&!v.receipts.some(x=>x.did===actor.did&&x.id===row.command.id))fail('conflict','await game receipt');
    D.partyGuestMessage(room,wire(v));
    const l=local();
    if(l?.view?.rev!==v.rev||row&&l.out.some(x=>x.command.id===row.command.id))fail('storage','game view not committed');
    return true;
  }
  return Object.freeze({
    ingest,
    prepare(qty){
      if(pending()||box.pending().length||!D.partyTest.queue(room,c(),{type:'deposit',kind:'money',qty}))fail('conflict','cannot reserve');
      return this.recoverOperation();
    },
    prepareCommand(command){
      if(!property||pending()||box.pending().length||!D.partyTest.queue(room,c(),wire(command)))fail('conflict','cannot reserve');
      return this.recoverOperation();
    },
    recoverOperation(){
      const row=pending();if(!row)fail('conflict','no canonical queued command');
      const op=operation({scope,id:row.command.id,epoch,baseRevision:local().view.rev-initialPartyRevision,kind:property&&!cmdValid(row.command)?'game.party':'game.deposit',payload:{command:wire(row.command)},createdAt:row.at});
      // Queue debit and intent ID already persisted by the game, so death
      // before this redundant transport enqueue is recoverable from that row.
      box.enqueue(op);return op;
    },
    applyTerminal(op,reply,snapshot){
      if(reply?.phase!=='terminal'||reply.operationId!==op.id||reply.fingerprint!==fingerprint(op)||!reply.gameResult)fail('conflict','not a game receipt');
      const r=verifyReceipt(reply.receipt,op);
      if((r.status==='applied')!==reply.gameResult.ok||snapshot.revision!==r.revision||
         !snapshot.state.party.receipts.some(x=>x.id===op.id&&x.did===actor.did&&same(x.result,reply.gameResult)))fail('conflict','receipt/view mismatch');
      // Record exact receipt first; replay real guest handler after a crash.
      box.acknowledge(r);return ingest(snapshot);
    },
    outbox:box
  });
}
