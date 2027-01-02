'use strict';
// Local real game JS + real compact/financial SQLite gateway over private IPC.
// No live cloud/MQTT/browser/network requests.
const assert=require('node:assert/strict'),path=require('node:path'),{spawn}=require('node:child_process'),readline=require('node:readline');
const {boot,setupGM,setupPlayer,guestTransport,clone}=require('./cloud-game-vm.cjs');
const root=path.resolve(__dirname,'..');
function bridge(){
 const child=spawn('python',['game_fixture_bridge.py'],{cwd:path.join(root,'cloud/yandex'),env:process.env,stdio:['pipe','pipe','inherit']});
 const line=readline.createInterface({input:child.stdout})[Symbol.asyncIterator]();
 return {async call(x){child.stdin.write(JSON.stringify(x)+'\n');const r=await line.next();assert(!r.done);const v=JSON.parse(r.value);if(!v.ok)throw Error(JSON.stringify(v));return v.result;},close(){child.stdin.end();}};
}
(async()=>{
 const {gameMasterFixture,gamePlayerFixture}=await import('../cloud/game-dispatch-fixture.mjs');
 const {PageAssembler,planPagedFinish,PAGE_BYTES,MAX_VIEW_BYTES}=await import('../cloud/game-paging-fixture.mjs');
 let n=0;const check=(label,fn)=>{fn();console.log('PASS '+label);n++;};
 async function scenario(){
  const b=bridge(),ids=await b.call({command:'identity'}),actors=ids.players.map((p,i)=>({actorId:p.scope.actorId,sessionId:p.sessionId,did:'fixture-07b-did-'+i,heroId:'fixture-07b-hero-'+i}));
  let GM=setupGM(ids,actors,40);
  function gm(){return gameMasterFixture({fixtureOnly:true,D:GM.D,storage:{getItem:k=>GM.store.get(k)??null,setItem:(k,v)=>GM.store.set(k,v)},scope:ids.master,epoch:ids.epoch,actors});}
  let M=gm();assert((await b.call({command:'configure',bindings:actors.map(({sessionId,did,heroId})=>({sessionId,did,heroId})),partyRevision:0,views:M.initialViews(),paging:true})).configured);
  const clients=actors.map(a=>setupPlayer(ids,a,GM));
  function player(i){const P=clients[i];guestTransport(P.H,P.r,actors[i]);return gamePlayerFixture({fixtureOnly:true,D:P.H.D,storage:{getItem:k=>P.H.store.get(k)??null,setItem:(k,v)=>P.H.store.set(k,v)},scope:ids.players[i].scope,epoch:ids.epoch,actor:actors[i],room:P.r,initialPartyRevision:0});}
  let P=actors.map((a,i)=>player(i));
  const rpc=(role,action,payload=null,extra={})=>b.call({command:'rpc',role,action,payload,...extra});
  async function ok(role,action,payload=null,extra={}){const [s,r]=await rpc(role,action,payload,extra);assert.equal(s,200,JSON.stringify(r));return r;}
  async function reconcile(){await b.call({command:'advance',seconds:10});const x=await b.call({command:'reconcile'});assert(x.source==='synthetic_verified_05e'&&x.accepted.accepted&&x.observed.accepted&&x.resume===200,JSON.stringify(x));return x;}
  function assembler(i,s){return new PageAssembler(s,ids.players[i].scope,ids.epoch);}
  async function read(i){
    const header=await ok(i,'read',{first:true});const a=assembler(i,header);
    a.addBatch(header.state.firstPages);const left=Array.from({length:a.manifest.pages},(_,i)=>i).filter(i=>!a.parts.has(i));
    for(let i0=0;i0<left.length;i0+=4)a.addBatch(await ok(i,'read',{generation:a.manifest.generation,indices:left.slice(i0,i0+4)}));
    return {header,a,full:a.complete()};
  }
  async function claim(i,op,pending){
    const q={protocol:1,scope:ids.master,id:'claim-'+op.id,epoch:ids.epoch,baseRevision:op.baseRevision,kind:'game.claim',payload:{actorId:op.scope.actorId,operationId:op.id,fingerprint:pending.fingerprint},createdAt:op.createdAt};
    return ok('gm','submit',q);
  }
  function reloadGM(){const H=boot(GM.store);assert(H.D.load());GM=H;M=gm();}
  function reloadPlayer(i,fault={}){const H=boot(clients[i].H.store,fault);assert(H.D.load());clients[i].H=H;P[i]=player(i);}
  return {b,ids,actors,clients,P,player,gm:()=>M,GM:()=>GM,rpc,ok,reconcile,assembler,read,claim,reloadGM,reloadPlayer};
 }
 const S=await scenario();try{
  const {b,ids,actors,P,clients,rpc,ok,reconcile,assembler,read,claim}=S;
  const initialA=await read(0);P[0].ingest(initialA.full);
  check('first bounded batch is sufficient, exact manifest and UTF-8 bytes',()=>{assert.equal(initialA.full.state.party.money,40);assert(initialA.header.state.partyManifest.pages>1);assert(initialA.header.state.partyManifest.bytes<=MAX_VIEW_BYTES);assert(!('party' in initialA.header.state));});
  const denied=await rpc(1,'read',{first:true});assert.equal(denied[0],429);const beforeStatus=await b.call({command:'status'});check('real 429 latches guard without weaker policy',()=>assert(beforeStatus.paused));
  const proof=await reconcile();check('explicit synthetic inclusion, counters and resume',()=>assert(proof.source==='synthetic_verified_05e'&&proof.resume===200));
  const initialB=await read(1);P[1].ingest(initialB.full);
  // Client assembler requires correct recipient and complete generation.
  const part=assembler(0,initialA.header),pages=initialA.header.state.firstPages.pages;
  const single={...initialA.header.state.firstPages,type:'game-page',...pages[0]};delete single.pages;
  part.add(single);assert.throws(()=>part.complete());
  const reordered=assembler(0,initialA.header);reordered.addBatch({...initialA.header.state.firstPages,pages:[...pages].reverse()});reordered.add(single);
  check('reordered and repeated page reconstructs identical view, incomplete cannot publish',()=>assert.deepEqual(reordered.complete(),initialA.full));
  const wrong=assembler(0,initialA.header);assert.throws(()=>wrong.addBatch(initialB.header.state.firstPages));
  const corrupted=assembler(0,initialA.header),bad=clone(initialA.header.state.firstPages);let z=Buffer.from(bad.pages[0].chunk,'base64');z[0]^=1;bad.pages[0].chunk=z.toString('base64');corrupted.addBatch(bad);
  check('cross-scope page and corrupted checksum are rejected',()=>assert.throws(()=>corrupted.complete()));
  const interrupted=gamePlayerFixture({fixtureOnly:true,D:clients[0].H.D,storage:{getItem:k=>clients[0].H.store.get(k)??null,setItem(){throw Error('transport outbox write failed');}},scope:ids.players[0].scope,epoch:ids.epoch,actor:actors[0],room:clients[0].r,initialPartyRevision:0});
  assert.throws(()=>interrupted.prepare(7));
  const canonicalId=clients[0].H.D.partyTest.local(clients[0].r,false).out[0].command.id;
  S.reloadPlayer(0);const op=P[0].recoverOperation();
  check('crash between canonical debit and transport outbox rebuilds exact ID, no second debit',()=>{assert.equal(op.id,canonicalId);assert.equal(clients[0].H.D.get(actors[0].heroId).money,13);assert.equal(P[0].outbox.pending().length,1);});
  const pending=await ok(0,'submit',op),C=await claim(0,op,pending);
  S.gm().dispatch(C);const plan=S.gm().stagePlan(C);
  check('game result durable locally; cloud stage plan bounded and separate',()=>{assert.equal(S.GM().D.S.rooms[0].party.money,47);assert.equal(plan.stage.length,2);assert(plan.manifests.every(x=>x.manifest.pages>1));});
  // Loss after one staged batch commit, exact recovery proves transport only.
  const stageLost=await rpc('gm','submit',plan.stage[0],{fault:'after'});assert.equal(stageLost[0],503);
  await b.call({command:'restart'});S.reloadGM();
  const samePlan=S.gm().stagePlan(C);assert.deepEqual(samePlan,plan);
  const stageReceipt=await ok('gm','receipt',plan.stage[0],{route:'/v1/recovery'});
  check('stage commit lost response recovered exactly, never game terminal',()=>{assert.equal(stageReceipt.phase,'staged');assert.equal(stageReceipt.receipt,null);});
  const partialCounts=await b.call({command:'game_counts'});check('partial stage stored only in separate bounded compact rows',()=>{assert.equal(partialCounts.game_stage,1);assert(partialCounts.game_page>0&&partialCounts.game_page<=16);assert.equal(partialCounts.game_view,2);});
  const oldRecovery=await ok(0,'read',{first:true},{route:'/v1/recovery'});
  check('recovery read during pause exposes only old confirmed generation',()=>assert.equal(oldRecovery.state.partyManifest.generation,initialA.header.state.partyManifest.generation));
  check('pending local debit and old cached view retained during pause',()=>{assert.equal(clients[0].H.D.get(actors[0].heroId).money,13);assert.equal(P[0].outbox.pending().length,1);assert.equal(clients[0].H.D.partyTest.local(clients[0].r,false).view.money,40);});
  await reconcile();
  await ok('gm','submit',plan.stage[1]);
  const lostFinish=await rpc('gm','submit',plan.finish,{fault:'after'});assert.equal(lostFinish[0],503);
  await b.call({command:'restart'});S.reloadGM();
  const finish=await ok('gm','receipt',plan.finish,{route:'/v1/recovery'});
  check('lost final publication response recovered by exact terminal receipt',()=>assert.equal(finish.phase,'terminal'));
  S.gm().confirm(C,finish);await reconcile();
  const r=await ok(0,'receipt',op),A1=await read(0),B1=await read(1);
  // Drop partial receiver assembly/F5; only complete confirmed snapshot
  // is passed to the actual game's receipt handler.
  const partial=assembler(0,A1.header);partial.add({...A1.header.state.firstPages,type:'game-page',...A1.header.state.firstPages.pages[0],pages:undefined});
  assert.throws(()=>partial.complete());S.reloadPlayer(0);
  check('F5 before complete view keeps prior confirmed cash and durable queue',()=>{assert.equal(clients[0].H.D.partyTest.local(clients[0].r,false).view.money,40);assert.equal(P[0].outbox.pending().length,1);});
  const guestFault={};S.reloadPlayer(0,guestFault);
  guestFault.before=clients[0].H.D.KEY;
  assert.throws(()=>P[0].applyTerminal(op,r,A1.full));
  check('guest pre-write failure retains canonical local debit and queue',()=>{assert.equal(clients[0].H.D.get(actors[0].heroId).money,13);assert.equal(clients[0].H.D.partyTest.local(clients[0].r,false).out.length,1);});
  guestFault.after=clients[0].H.D.KEY;
  assert.throws(()=>P[0].applyTerminal(op,r,A1.full));
  S.reloadPlayer(0);P[0].applyTerminal(op,r,A1.full);P[1].ingest(B1.full);
  check('guest post-write lost response survives reload without second debit',()=>{assert.equal(clients[0].H.D.get(actors[0].heroId).money,13);assert.equal(clients[0].H.D.partyTest.local(clients[0].r,false).out.length,0);});
  const publishedCounts=await b.call({command:'game_counts'});check('confirmed publication removes staging rows but preserves exact op journal',()=>{assert.equal(publishedCounts.game_stage,0);assert.equal(publishedCounts.game_page,0);assert(publishedCounts.game_op>=5);});
  assert.throws(()=>P[0].ingest(initialA.full));
  check('older complete view cannot replace newer confirmed cache',()=>assert.equal(clients[0].H.D.partyTest.local(clients[0].r,false).view.money,47));
  check('atomic generation visible to both; own receipt only, total conserved',()=>{assert.equal(A1.full.revision,1);assert.equal(B1.full.revision,1);assert.equal(A1.full.state.party.money,47);assert.equal(B1.full.state.party.money,47);assert.equal(A1.full.state.party.receipts.length,1);assert.equal(B1.full.state.party.receipts.length,0);assert.equal(clients[0].H.D.get(actors[0].heroId).money+clients[1].H.D.get(actors[1].heroId).money+47,80);});
  await reconcile();
  const op2=P[1].prepare(5),pend2=await ok(1,'submit',op2),C2=await claim(1,op2,pend2);S.gm().dispatch(C2);const plan2=S.gm().stagePlan(C2);
  for(const s of [...plan2.stage].reverse())await ok('gm','submit',s);
  const f2=await ok('gm','submit',plan2.finish);S.gm().confirm(C2,f2);
  const r2=await ok(1,'receipt',op2);await reconcile();
  const A2=await read(0),B2=await read(1);P[0].ingest(A2.full);P[1].applyTerminal(op2,r2,B2.full);
  check('both independent players complete real deposits on same guarded campaign',()=>{assert.equal(A2.full.revision,2);assert.equal(B2.full.revision,2);assert.equal(A2.full.state.party.money,52);assert.equal(B2.full.state.party.money,52);assert.equal(A2.full.state.party.receipts.length,0);assert.equal(B2.full.state.party.receipts.length,1);assert.equal(clients[0].H.D.get(actors[0].heroId).money,13);assert.equal(clients[1].H.D.get(actors[1].heroId).money,15);assert.equal(P[0].outbox.pending().length,0);assert.equal(P[1].outbox.pending().length,0);});
  const usage=await b.call({command:'rows'});console.log('Actual local attempts/counter',JSON.stringify(usage));
  check('bounded batching did not bypass per-attempt accounting',()=>assert(usage.count===usage.normal&&usage.attempts===usage.normal+usage.recovery&&usage.count<=30&&usage.wireCalls===usage.attempts&&usage.maxRequestBytes<=8192&&usage.maxResponseBytes<=8192));
  const stale=await rpc(0,'read',{generation:A1.header.state.partyManifest.generation,index:0});check('old confirmed generation cannot be fetched after new publication',()=>assert.equal(stale[0],409));
  const forged=await rpc(0,'read',{generation:B2.header.state.partyManifest.generation,index:0});check('other actor generation cannot be read',()=>assert.equal(forged[0],409));
 }finally{S.b.close();}
 // Second fixture exercises stage order, expiry and incomplete/checksum
 // behavior without exhausting the conservative budget of the happy path.
 const T=await scenario();try{
  const {b,ids,actors,P,clients,rpc,ok,reconcile,read,claim}=T;
  await reconcile();const initial=await read(0);P[0].ingest(initial.full);
  const op=P[0].prepare(4),p=await ok(0,'submit',op),C=await claim(0,op,p);const inline=T.gm().dispatch(C);const original=T.gm().stagePlan(C);
  const singles=planPagedFinish(inline,C,{seq:1,expiresAt:C.claimAt+60,batchSize:1});
  assert.deepEqual(original.finish,singles.finish);
  const last=singles.stage.filter(x=>x.payload.recipient===actors[0].actorId).at(-1);
  await ok('gm','submit',last);
  const retry=await ok('gm','submit',last);check('duplicate staged page idempotent and out-of-order stage accepted',()=>assert.equal(retry.phase,'staged'));
  const premature=await rpc('gm','submit',original.finish);check('missing pages reject atomic publish',()=>assert.equal(premature[0],409));
  await reconcile();
  // Conflicting duplicate bytes under a fresh op ID cannot replace staged page.
  const conflict=clone(last);conflict.id='conflicting-page';let bytes=Buffer.from(conflict.payload.pages[0].chunk,'base64');bytes[0]^=1;conflict.payload.pages[0].chunk=bytes.toString('base64');
  const denied=await rpc('gm','submit',conflict);check('conflicting duplicate staged page rejected',()=>assert.equal(denied[0],409));
  const wrongManifest=clone(last);wrongManifest.id='wrong-manifest';wrongManifest.payload.manifest.bytes++;
  const bad=await rpc('gm','submit',wrongManifest);check('manifest bounds/mismatch rejected',()=>assert.notEqual(bad[0],200));
  const early=await rpc('gm','submit',original.discard[0]);check('unexpired stage cannot be discarded',()=>assert.equal(early[0],409));
  await reconcile();
  const remaining=singles.stage.filter(x=>x.payload.recipient===actors[0].actorId&&x.id!==last.id);
  const corrupted=clone(remaining[0]);corrupted.id='corrupt-first-page';const corruptBytes=Buffer.from(corrupted.payload.pages[0].chunk,'base64');corruptBytes[0]^=1;corrupted.payload.pages[0].chunk=corruptBytes.toString('base64');
  await ok('gm','submit',corrupted);
  for(const s of remaining.slice(1))await ok('gm','submit',s);
  await ok('gm','submit',original.stage.find(x=>x.payload.recipient===actors[1].actorId));
  const corruptFinish=await rpc('gm','submit',original.finish);
  check('complete but corrupt staged generation fails server checksum',()=>assert.equal(corruptFinish[0],409));
  check('failed assembly never publishes any receipt or new view',()=>{assert.equal(P[0].outbox.pending().length,1);assert.equal(clients[0].H.D.partyTest.local(clients[0].r,false).view.money,40);});
  await reconcile();const revoked=await b.call({command:'revoke',role:1});assert.equal(revoked[0],200);
  const revokedView=await rpc(1,'read',{first:true});check('revoked game session cannot retrieve even its earlier projection',()=>assert.equal(revokedView[0],401));
 }finally{T.b.close();}
 const U=await scenario();try{
  const {b,ids,actors,P,clients,rpc,ok,reconcile,read,claim}=U;
  await reconcile();const initial=await read(0);P[0].ingest(initial.full);
  const op=P[0].prepare(4),p=await ok(0,'submit',op),C=await claim(0,op,p);const inline=U.gm().dispatch(C);const original=U.gm().stagePlan(C);
  const singles=planPagedFinish(inline,C,{seq:1,expiresAt:C.claimAt+60,batchSize:1});
  const last=singles.stage.filter(x=>x.payload.recipient===actors[0].actorId).at(-1);await ok('gm','submit',last);
  await b.call({command:'advance',seconds:61});await reconcile();
  const expired=clone(last);expired.id='late-page';
  const er=await rpc('gm','submit',expired);check('expired stage rejects new writes',()=>assert.equal(er[0],409));
  const disc=await ok('gm','submit',original.discard[0]);check('expired exact generation cleaned without game receipt loss',()=>{assert.equal(disc.phase,'discarded');assert.equal(P[0].outbox.pending().length,1);});
  const cleaned=await b.call({command:'game_counts'});check('cleanup deletes bytes, retains sequence fence and operation receipts',()=>{assert.equal(cleaned.game_page,0);assert.equal(cleaned.game_stage,1);assert(cleaned.game_op>=3);});
  const now=await b.call({command:'time'}),renew=U.gm().stagePlan(C,{seq:2,expiresAt:now+60});
  const newer=renew.stage.find(x=>x.payload.recipient===actors[0].actorId);
  await ok('gm','submit',newer);
  const stale=clone(last);stale.id='stale-after-clean';
  const sr=await rpc('gm','submit',stale);check('old generation fenced after explicit cleanup and renewal',()=>assert.equal(sr[0],409));
  const old=await read(0);
  check('pending game result remains invisible throughout partial generations',()=>{assert.equal(old.full.revision,0);assert.equal(old.full.state.party.money,40);assert.equal(U.GM().D.S.rooms[0].party.money,44);});
  await reconcile();
  await ok('gm','submit',renew.stage.find(x=>x.payload.recipient===actors[1].actorId));
  const mixed=clone(renew.finish);mixed.id='mixed-generation';mixed.payload.manifests[1]=original.manifests[1];
  const mixedReply=await rpc('gm','submit',mixed);check('mixed recipient generations cannot publish',()=>assert.notEqual(mixedReply[0],200));
  const completed=await ok('gm','submit',renew.finish);U.gm().confirm(C,completed);
  const terminal=await ok(0,'receipt',op),A=await read(0),B=await read(1);P[0].applyTerminal(op,terminal,A.full);
  check('explicit renewed generation completes original intent without second application',()=>{assert.equal(A.full.revision,1);assert.equal(B.full.revision,1);assert.equal(A.full.state.party.money,44);assert.equal(U.GM().D.S.rooms[0].party.receipts.length,1);assert.equal(clients[0].H.D.get(actors[0].heroId).money,16);assert.equal(P[0].outbox.pending().length,0);});
  const totals=await b.call({command:'rows'});console.log('Expiry fixture attempts',JSON.stringify(totals));
  await b.call({command:'expire'});const expiredLease=await rpc(0,'read',{first:true});
  check('expired lease/deadline fails closed',()=>assert.notEqual(expiredLease[0],200));
 }finally{U.b.close();}
 console.log(n+' PASS CLOUD-07B2 scoped paging');
})().catch(e=>{console.error(e);process.exitCode=1;});
