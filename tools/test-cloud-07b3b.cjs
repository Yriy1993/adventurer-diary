'use strict';
// Battle domain on same guarded compact/paging protocol, actual net.js and
// app6/app7 handlers through private VM wire/IPC seams.
const assert=require('node:assert/strict'),path=require('node:path'),{spawn}=require('node:child_process'),readline=require('node:readline');
const {make,hostSetup,playerSetup,presence,castArmor,clone}=require('./cloud-battle-vm.cjs');
const root=path.resolve(__dirname,'..');
function bridge(){
 const child=spawn('python',['game_fixture_bridge.py'],{cwd:path.join(root,'cloud/yandex'),env:process.env,stdio:['pipe','pipe','inherit']});
 const line=readline.createInterface({input:child.stdout})[Symbol.asyncIterator]();
 return {async call(x){child.stdin.write(JSON.stringify(x)+'\n');const r=await line.next();assert(!r.done);const v=JSON.parse(r.value);if(!v.ok)throw Error(JSON.stringify(v));return v.result;},close(){child.stdin.end();}};
}
(async()=>{
 const {battleMasterFixture,battlePlayerFixture}=await import('../cloud/game-battle-dispatch-fixture.mjs');
 const {PageAssembler}=await import('../cloud/game-paging-fixture.mjs');
 let n=0;const check=(x,f)=>{f();console.log('PASS '+x);n++;};
 async function scenario(round=false,manual=false,npc=false){
  const b=bridge();try{
   const ids=await b.call({command:'identity'}),actors=ids.players.map((p,i)=>({actorId:p.scope.actorId,sessionId:p.sessionId,did:'fixture-07b-did-'+i,heroId:'fixture-07b-hero-'+i}));
   let GM=hostSetup(ids,actors,round,npc);if(manual){GM.D.S.rooms[0].battleAutomation={effects:false,damage:true,hits:true};GM.D.save();}const clients=actors.map(a=>playerSetup(ids,a,GM,round));
   // Real fragmented hero presence and revision acknowledgement during
   // synthetic setup, not an already-connected cloud presence path.
   for(const P of clients)await presence(P,GM);
   const room=()=>GM.D.S.rooms[0],gm=()=>battleMasterFixture({fixtureOnly:true,H:GM,scope:ids.master,epoch:ids.epoch,actors});let M=gm();
   const initialViews=M.initialViews();assert(GM.D.save());
   assert((await b.call({command:'configure',bindings:actors.map(({sessionId,did,heroId})=>({sessionId,did,heroId})),partyRevision:room().party.rev,views:initialViews,paging:true,property:true,battle:true})).configured);
   const P=clients.map((H,i)=>battlePlayerFixture({fixtureOnly:true,H,scope:ids.players[i].scope,epoch:ids.epoch,actor:actors[i]}));
   const rpc=(role,action,payload=null,extra={})=>b.call({command:'rpc',role,action,payload,...extra});
   async function ok(role,action,payload=null,extra={}){const [s,r]=await rpc(role,action,payload,extra);assert.equal(s,200,JSON.stringify({role,action,error:r}));return r;}
   async function reconcile(){await b.call({command:'advance',seconds:10});const x=await b.call({command:'reconcile'});assert(x.source==='synthetic_verified_05e'&&x.accepted.accepted&&x.observed.accepted&&x.resume===200,JSON.stringify(x));}
   async function read(i,op=null){const head=await ok(i,'read',op?{first:true,receipt:op}:{first:true}),a=new PageAssembler(head,ids.players[i].scope,ids.epoch);a.addBatch(head.state.firstPages);
    const left=Array.from({length:a.manifest.pages},(_,i)=>i).filter(i=>!a.parts.has(i));
    for(let k=0;k<left.length;k+=4)a.addBatch(await ok(i,'read',{generation:a.manifest.generation,indices:left.slice(k,k+4)}));
    return {snapshot:a.complete(),receipt:head.state.gameReceipt};
   }
   await reconcile();for(let i=0;i<2;i++)P[i].view((await read(i)).snapshot);
   let rev=0;
   async function execute(role,op,fault=false,localFault=false){
    await reconcile();const pending=await ok(role,'submit',op);assert.equal(pending.phase,'pending');
    const claim=await ok('gm','submit',{protocol:1,scope:ids.master,id:'claim-'+op.id,epoch:ids.epoch,baseRevision:rev,kind:'game.claim',payload:{actorId:op.scope.actorId,operationId:op.id,fingerprint:pending.fingerprint},createdAt:op.createdAt});
    if(localFault){
      const reopen=(f={})=>{const H=make(GM.store,f);assert(H.D.load());GM=H;H.w.setup({role:'host',did:'fixture-07b-gm',masterDid:'fixture-07b-gm',room:room(),peers:actors.map(a=>a.did)});M=gm();};
      const f={};reopen(f);f.before=GM.D.KEY;assert.throws(()=>M.dispatch(claim));
      assert(!JSON.parse(GM.store.get(GM.D.KEY)).rooms[0].cloud07bBattle);
      f.after=GM.D.KEY;assert.throws(()=>M.dispatch(claim));
      const saved=JSON.parse(GM.store.get(GM.D.KEY)).rooms[0];
      assert.equal(saved.battleReceipts.filter(x=>x.id===op.id).length,1);assert.equal(saved.cloud07bBattle.length,1);
      reopen();assert.deepEqual(M.dispatch(claim),M.recover(claim));
      check('battle GM before/after actual canonical save, receipt + journal exactly once',()=>assert.equal(room().battleDamageRequests.length,1));
    }else M.dispatch(claim);
    const plan=M.plan(claim);
    for(const s of plan.stage)await ok('gm','submit',s);
    let finish;
    if(fault){const lost=await rpc('gm','submit',plan.finish,{fault:'after'});assert.equal(lost[0],503);await b.call({command:'restart'});finish=await ok('gm','receipt',plan.finish,{route:'/v1/recovery'});}
    else finish=await ok('gm','submit',plan.finish);
    M.confirm(claim,finish);rev++;await reconcile();
    const a=await read(role,op);P[role].terminal(op,a.receipt,a.snapshot);
    return finish.gameResult;
   }
   function reloadPlayer(i){
     const old=clients[i],H=make(old.store);assert(H.D.load());H.D.ui.id=actors[i].heroId;H.D.ui.v='editor';H.D.ui.tab='cmb';
     H.r=old.r;H.w.setup({role:'guest',did:actors[i].did,masterDid:H.r.masterDid,room:H.r,peers:[H.r.masterDid]});
     clients[i]=H;P[i]=battlePlayerFixture({fixtureOnly:true,H,scope:ids.players[i].scope,epoch:ids.epoch,actor:actors[i]});
   }
   return {b,ids,actors,GM:()=>GM,clients,P,room,execute,read,reconcile,initialViews,reloadPlayer};
  }catch(e){b.close();throw e;}
 }
 const A=await scenario(false);try{
   const [caster,target]=A.clients,sourceId=A.actors[0].heroId,targetId=A.actors[1].heroId;
   check('actual fragmented hero presence accepted and linked to authoritative hero revision',()=>{assert(caster.w.tx().acked);assert(A.room().players[0].heroFullHave);});
   const before=caster.D.cur().res.pp;
   const payload=castArmor(caster,'peace-p:'+A.actors[1].did+':'+targetId),op=A.P[0].powerOperation();
   check('actual UI cast handler debits OS and persists same netAttackOutbox intent',()=>{assert.equal(caster.D.cur().res.pp,before-2);assert.equal(op.id,payload.id);const s=JSON.parse(caster.store.get(caster.D.KEY));assert.equal(s.chars[0].res.pp,before-2);assert.equal(s.netAttackOutbox[0].payload.id,op.id);});
   const queued=await A.execute(0,op,true,true);
   check('cast result pending, target effect not asserted by transport acknowledgement',()=>{assert.equal(queued.status,'pending');assert.equal(target.D.get(targetId).res.effects.length,0);assert.equal(A.room().battleDamageRequests.length,1);assert.equal(A.room().battleDamageRequests[0].status,'pending');});
   const snap=await A.read(1);const inx=snap.snapshot.state.party.battle.incoming[0];assert(inx&&inx.powerId==='armor');
   const resultOp=A.P[1].incomingOperation(snap.snapshot);A.reloadPlayer(1);const repeated=A.P[1].incomingOperation(snap.snapshot);check('recipient F5 and repeated addressed snapshot yield identical receipt operation',()=>assert.deepEqual(repeated,resultOp));
   check('addressed actual target handler saves effect, duration and receipt together',()=>{const liveTarget=A.clients[1],t=liveTarget.D.get(targetId),s=JSON.parse(liveTarget.store.get(liveTarget.D.KEY));assert.equal(t.res.effects.length,1);assert.equal(t.res.effects[0].remain,3);assert.equal(s.chars[0].res.effects.length,1);assert(s.netReceipts.some(x=>x.id==='battle:'+inx.id));assert.equal(caster.D.get(sourceId).res.pp,before-2);});
   const result=await A.execute(1,resultOp);
   check('authoritative target result activates one existing effect and maintenance',()=>{assert(result.ok);assert.equal(A.room().battleDamageRequests[0].status,'applied');assert.equal(A.room().battleDamageRequests[0].maintenance270.phase,'active');assert.equal(A.clients[1].D.get(targetId).res.effects.length,1);});
   console.log('battle RPC metrics',await A.b.call({command:'rows'}));
 }finally{A.b.close();}
 const T=await scenario(true);try{
   const a=T.actors[0],P=T.clients[0],r=T.room(),snapA=T.initialViews[0].view.battle,snapB=T.initialViews[1].view.battle;
   check('hidden NPC omitted, visible alias and per-attacker defense retained',()=>{assert(!JSON.stringify(snapB).includes('Секретное имя NPC'));assert(!snapA.order.some(e=>e.id==='fixture-07b-npc'));const x=snapA.order.find(e=>e.id==='fixture-07b-visible-npc'),y=snapB.order.find(e=>e.id==='fixture-07b-visible-npc');assert(x&&y);assert.equal(x.name,'Незнакомец');assert(Object.hasOwn(x,'targetParry'));assert(!Object.hasOwn(y,'targetParry'));});
   const op=T.P[0].turnOperation({type:'turn',target:'fighter-'+a.heroId,heroId:a.heroId,epoch:r.battleEpoch,round:r.battleRound.number,rev:r.battleRound.rev,action:'finish'});
   const previous=r.battleRound.rev,result=await T.execute(0,op);
   check('actual turn command completes own turn through durable compact result',()=>{assert.equal(result.ok,true);assert(T.room().battleRound.rev>previous);assert(T.room().battleRound.memberDone.includes('fighter-'+a.heroId)||T.room().battleRound.current!==T.GM().D.gmGroupKey(T.GM().D.S.gm.combat[0]));});
   const bview=await T.read(1);T.P[1].view(bview.snapshot);check('other hero receives confirmed authoritative round snapshot',()=>assert.equal(bview.snapshot.state.party.battle.round.rev,T.room().battleRound.rev));
 }finally{T.b.close();}
 const R=await scenario(false);try{
   const caster=R.clients[0],target=R.clients[1],before=caster.D.cur().res.pp;
   const payload=castArmor(caster,'peace-p:'+R.actors[1].did+':'+R.actors[1].heroId),op=R.P[0].powerOperation();
   // Real master battle finish changes the game epoch after local debit.
   assert(R.GM().D.netRoundFinish(R.room(),true));assert(R.GM().D.save());
   const result=await R.execute(0,op);
   check('stale battle epoch rejected, actual no-effect receipt refunds PP once',()=>{assert.equal(result.ok,false);assert.equal(caster.D.cur().res.pp,before);assert.equal(target.D.get(R.actors[1].heroId).res.effects.length,0);assert.equal(caster.D.S.netAttackOutbox.length,0);});
 }finally{R.b.close();}
 const U=await scenario(false,true);try{
   const caster=U.clients[0],target=U.clients[1];castArmor(caster,'peace-p:'+U.actors[1].did+':'+U.actors[1].heroId);const op=U.P[0].powerOperation(),res=await U.execute(0,op);
   const v=(await U.read(1)).snapshot.state.party.battle;
   check('campaign automation OFF: existing handler leaves effect manual, no target mutation',()=>{assert(res.ok);assert.equal(v.automation.effects,false);assert.equal(v.incoming.length,0);assert.equal(target.D.get(U.actors[1].heroId).res.effects.length,0);});
 }finally{U.b.close();}
 const N=await scenario(false,false,true);try{
   const caster=N.clients[0],npc=N.GM().D.get('fixture-07b-npc-hero');assert(npc);
   castArmor(caster,'peace-n:fixture-07b-npc-ref');const op=N.P[0].powerOperation(),res=await N.execute(0,op);
   check('addressed full NPC sheet uses actual GM power handler; private notes not projected',()=>{assert(res.ok);assert.equal(npc.res.effects.length,1);assert.equal(npc.res.effects[0].remain,3);assert.equal(npc.notes,'NPC-PRIVATE-NOTE');assert(!JSON.stringify(N.initialViews).includes('NPC-PRIVATE-NOTE'));assert.equal(N.room().battleDamageRequests[0].status,'applied');});
 }finally{N.b.close();}
 const E=await scenario(false);try{
   const caster=E.clients[0],target=E.clients[1],before=caster.D.cur().res.pp;
   castArmor(caster,'peace-p:'+E.actors[1].did+':'+E.actors[1].heroId);const op=E.P[0].powerOperation();assert.equal((await E.execute(0,op)).status,'pending');
   // Synthetic input change: recipient sheet is no longer locked.
   target.D.get(E.actors[1].heroId).locked=false;assert(target.D.save());
   const snap=await E.read(1),reply=E.P[1].incomingOperation(snap.snapshot);
   check('actual early target refusal recorded durably with no effect',()=>{assert.equal(reply.payload.command.result,'rejected');assert.equal(target.D.get(E.actors[1].heroId).res.effects.length,0);assert(target.D.S.netReceipts.some(x=>x.id==='battle:'+reply.payload.command.id&&x.result==='rejected'));});
   const res=await E.execute(1,reply);check('recipient refusal completes authoritative result, never invents success/refund',()=>{assert(res.ok);assert.equal(E.room().battleDamageRequests[0].status,'rejected');assert.equal(caster.D.cur().res.pp,before-2);});
 }finally{E.b.close();}
 const F=await scenario(false);try{
   const caster=F.clients[0],targetId='peace-p:'+F.actors[1].did+':'+F.actors[1].heroId,before=caster.D.cur().res.pp;
   caster.fault.before=caster.D.KEY;assert.throws(()=>castArmor(caster,targetId));
   let state=JSON.parse(caster.store.get(caster.D.KEY));
   check('actual caster save failure before commit leaves PP and outbox unchanged',()=>{assert.equal(state.chars[0].res.pp,before);assert.equal(state.netAttackOutbox.length,0);});
   // Fresh VM / existing real hero presence for second explicit attempt.
   F.reloadPlayer(0);const now=F.clients[0];await presence(now,F.GM());F.P[0].view((await F.read(0)).snapshot);
   now.fault.after=now.D.KEY;assert.throws(()=>castArmor(now,targetId));
   state=JSON.parse(now.store.get(now.D.KEY));const id=state.netAttackOutbox[0].payload.id;
   F.reloadPlayer(0);const op=F.P[0].powerOperation();
   check('caster lost-response after canonical write, F5 rebuilds same paid intent',()=>{assert.equal(op.id,id);assert.equal(F.clients[0].D.cur().res.pp,before-2);assert.equal(F.clients[0].D.S.netAttackOutbox.length,1);});
 }finally{F.b.close();}
 console.log(n+' PASS CLOUD-07B3b battle');
})().catch(e=>{console.error(e);process.exitCode=1;});
