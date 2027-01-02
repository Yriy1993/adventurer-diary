'use strict';
// Actual JS game profiles + actual Python 05F local gateway/SQLite, JSON-lines
// IPC (not HTTP/live MQTT). This is an isolated fixture, not the PWA.
const assert=require('node:assert/strict'),path=require('node:path'),{spawn}=require('node:child_process'),readline=require('node:readline');
const {boot,setupGM,setupPlayer,guestTransport,clone}=require('./cloud-game-vm.cjs');
const root=path.resolve(__dirname,'..');
function bridge(){
 const child=spawn('python',['game_fixture_bridge.py'],{cwd:path.join(root,'cloud/yandex'),env:process.env,stdio:['pipe','pipe','inherit']});
 const rl=readline.createInterface({input:child.stdout}),line=rl[Symbol.asyncIterator]();
 return {async call(x){child.stdin.write(JSON.stringify(x)+'\n');const r=await line.next();assert(!r.done,'bridge exited');const v=JSON.parse(r.value);if(!v.ok)throw Error(JSON.stringify(v));return v.result;},close(){child.stdin.end();}};
}
(async()=>{
 const {gameMasterFixture,gamePlayerFixture}=await import('../cloud/game-dispatch-fixture.mjs');
 let n=0;function check(name,fn){fn();n++;console.log('PASS '+name);}
 const b=bridge();try{
 const ids=await b.call({command:'identity'}),actors=ids.players.map((p,i)=>({actorId:p.scope.actorId,sessionId:p.sessionId,did:'fixture-07b-did-'+i,heroId:'fixture-07b-hero-'+i}));
 const fault={};let GM=setupGM(ids,actors,40);
 function gm(H=GM){return gameMasterFixture({fixtureOnly:true,D:H.D,storage:{getItem:k=>H.store.get(k)??null,setItem:(k,v)=>H.store.set(k,v)},scope:ids.master,epoch:ids.epoch,actors});}
 let M=gm();
 const initial=M.initialViews();
 console.log('Initial scoped view bytes:',initial.map(v=>Buffer.byteLength(JSON.stringify(v.view))));
 assert.equal((await b.call({command:'configure',bindings:actors.map(({sessionId,did,heroId})=>({sessionId,did,heroId})),partyRevision:0,views:initial})).configured,true);
 const rpc=(role,action,payload=null,extra={})=>b.call({command:'rpc',role,action,payload,...extra});
 async function ok(role,action,payload=null,extra={}){const [s,r]=await rpc(role,action,payload,extra);assert.equal(s,200,JSON.stringify(r));return r;}
 async function reconcile(){const x=await b.call({command:'reconcile'});assert(x.accepted.accepted&&x.observed.accepted&&x.resume===200,JSON.stringify(x));return x;}
 const gmRead=await ok('gm','read');
 check('three authorized sessions, actual guard still bounds ordinary reads',()=>assert.equal(gmRead.revision,0));
 let exhausted=await rpc(0,'read');check('default financial boundary refuses eighth normal attempt',()=>assert.equal(exhausted[0],429));
 await reconcile();
 function player(H,r,i){guestTransport(H,r,actors[i]);return gamePlayerFixture({fixtureOnly:true,D:H.D,storage:{getItem:k=>H.store.get(k)??null,setItem:(k,v)=>H.store.set(k,v)},scope:ids.players[i].scope,epoch:ids.epoch,actor:actors[i],room:r,initialPartyRevision:0});}
 let A=setupPlayer(ids,actors[0],GM),B=setupPlayer(ids,actors[1],GM),PA=player(A.H,A.r,0),PB=player(B.H,B.r,1);
 PA.ingest(await ok(0,'read'));PB.ingest(await ok(1,'read'));
 check('initial scoped cache and personal copies exist',()=>{assert.equal(A.H.D.get(actors[0].heroId).money,20);assert.equal(B.H.D.get(actors[1].heroId).money,20);});
 const op=PA.prepare(7),second=PB.prepare(5);
 check('real party queue durably reserves each personal debit once',()=>{assert.equal(A.H.D.get(actors[0].heroId).money,13);assert.equal(B.H.D.get(actors[1].heroId).money,15);assert.equal(PA.outbox.pending().length,1);});
 const pending=await ok(0,'submit',op);
 check('accepted transport is not game result, cash unchanged at GM',()=>{assert.equal(pending.phase,'pending');assert.equal(pending.receipt,null);assert.equal(GM.D.S.rooms[0].party.money,40);assert.throws(()=>PA.applyTerminal(op,pending,gmRead));});
 check('simultaneous second intent cannot overwrite active command',()=>{assert.equal(PB.outbox.pending().length,1);});
 const conflict=await rpc(1,'submit',second);check('second operation is rejected at transport, retained locally',()=>assert.equal(conflict[0],409));
 const changed=clone(op);changed.payload.command.qty=8;
 const changedResult=await rpc(0,'submit',changed);check('same ID changed payload rejected by real service',()=>assert.equal(changedResult[0],409));
 await reconcile();
 const stale=clone(op);stale.id='stale';stale.payload.command.id='stale';stale.epoch='old';
 const staleR=await rpc(0,'submit',stale);check('stale epoch rejected',()=>assert.equal(staleR[0],409));
 const wrong=await rpc(1,'receipt',op);check('other actor cannot inspect first operation',()=>assert.equal(wrong[0],403));
 const state=await ok('gm','read');
 const claimOp={protocol:1,scope:ids.master,id:'claim-a',epoch:ids.epoch,baseRevision:0,kind:'game.claim',payload:{actorId:op.scope.actorId,operationId:op.id,fingerprint:state.state.pending.fingerprint},createdAt:op.createdAt};
 const claim=await ok('gm','submit',claimOp);check('GM claim carries exact unchanged intent',()=>assert.deepEqual(claim.intent,op));
 const normalNet=GM.D.net.online;GM.D.net.online={state:{active:true,role:'host'}};assert.throws(()=>M.dispatch(claim));GM.D.net.online=normalNet;check('second transport active prevents any GM fixture execution',()=>assert.equal(GM.D.S.rooms[0].party.money,40));
 // Independent local startup after original host save, injected setItem before/after.
 let H=boot(GM.store,fault);assert(H.D.load());GM=H;M=gm();
 fault.before=GM.D.KEY;assert.throws(()=>M.dispatch(claim));
 check('failed local write leaves no game mutation or durable dispatch pointer',()=>{const p=JSON.parse(GM.store.get(GM.D.KEY)).rooms[0];assert.equal(p.party.money,40);assert.equal(p.cloud07bDispatch,undefined);});
 fault.after=GM.D.KEY;assert.throws(()=>M.dispatch(claim));
 check('lost response after local commit journal and receipt atomic in same key',()=>{const p=JSON.parse(GM.store.get(GM.D.KEY)).rooms[0];assert.equal(p.party.money,47);assert.equal(p.party.receipts.length,1);assert.equal(p.cloud07bDispatch.length,1);assert.equal(p.cloud07bDispatch[0].ack,false);});
 H=boot(GM.store);assert(H.D.load());GM=H;M=gm();
 const finish=M.recover(claim);assert.deepEqual(M.dispatch(claim),finish);
 check('restart reconstructs exact outbound without applying twice',()=>assert.equal(GM.D.S.rooms[0].party.money,47));
 console.log('Finish encoded IPC payload bytes:',Buffer.byteLength(JSON.stringify(finish)));
 await reconcile();
 const before=await rpc('gm','submit',finish,{fault:'before'});check('server rollback leaves result uncommitted',()=>assert.equal(before[0],503));
 // Unknown reserve is resolved only by exact receipt; a proven absent attempt
 // cannot be retried blindly under current financial policy, so this is tested
 // separately on a fresh fixture. Use after-commit fault in second scenario.
 const fstatus=await b.call({command:'status'});check('financial pause after uncertain server write',()=>assert.equal(fstatus.paused,true));
 const absent=await rpc('gm','receipt',finish,{route:'/v1/recovery'});check('receipt-first recovery does not manufacture result on absent commit',()=>{assert.equal(absent[0],200);assert.equal(absent[1].phase,'absent');});
 check('unresolved outbound and client debit preserved during pause',()=>{assert.equal(GM.D.S.rooms[0].cloud07bDispatch[0].ack,false);assert.equal(PA.outbox.pending().length,1);});
 console.log(n+' PASS CLOUD-07B1 pre-commit/failure path');
 }finally{b.close();}
 for(const rejectMoney of [false,true]){
   const b=bridge();try{
   const ids=await b.call({command:'identity'}),actors=ids.players.map((p,i)=>({actorId:p.scope.actorId,sessionId:p.sessionId,did:'fixture-07b-did-'+i,heroId:'fixture-07b-hero-'+i}));
   let GM=setupGM(ids,actors,rejectMoney?Number.MAX_SAFE_INTEGER-1:40);
   const gm=()=>gameMasterFixture({fixtureOnly:true,D:GM.D,storage:{getItem:k=>GM.store.get(k)??null,setItem:(k,v)=>GM.store.set(k,v)},scope:ids.master,epoch:ids.epoch,actors});
   let M=gm();assert((await b.call({command:'configure',bindings:actors.map(({sessionId,did,heroId})=>({sessionId,did,heroId})),partyRevision:0,views:M.initialViews()})).configured);
   const rpc=(role,action,payload=null,extra={})=>b.call({command:'rpc',role,action,payload,...extra});
   async function ok(role,action,payload=null,extra={}){const [s,r]=await rpc(role,action,payload,extra);assert.equal(s,200,JSON.stringify(r));return r;}
   async function reconcile(){const x=await b.call({command:'reconcile'});assert(x.accepted.accepted&&x.observed.accepted&&x.resume===200,JSON.stringify(x));}
   await reconcile();
   let A=setupPlayer(ids,actors[0],GM),B=setupPlayer(ids,actors[1],GM);
   function player(P,i){guestTransport(P.H,P.r,actors[i]);return gamePlayerFixture({fixtureOnly:true,D:P.H.D,storage:{getItem:k=>P.H.store.get(k)??null,setItem:(k,v)=>P.H.store.set(k,v)},scope:ids.players[i].scope,epoch:ids.epoch,actor:actors[i],room:P.r,initialPartyRevision:0});}
   let PA=player(A,0),PB=player(B,1);PA.ingest(await ok(0,'read'));PB.ingest(await ok(1,'read'));
   const op=PA.prepare(7),pending=await ok(0,'submit',op);assert.equal(pending.phase,'pending');
   const claimOp={protocol:1,scope:ids.master,id:'claim-b',epoch:ids.epoch,baseRevision:0,kind:'game.claim',payload:{actorId:op.scope.actorId,operationId:op.id,fingerprint:pending.fingerprint},createdAt:op.createdAt};
   const claim=await ok('gm','submit',claimOp);const finish=M.dispatch(claim);
   check('actual game handler outcome '+(rejectMoney?'reject':'apply'),()=>assert.equal(finish.payload.result.ok,!rejectMoney));
   const forged={...finish,scope:ids.players[1].scope};
   const denied=await rpc(1,'submit',forged);check('player cannot publish terminal result or another snapshot',()=>assert.equal(denied[0],403));
   await reconcile();
   const lost=await rpc('gm','submit',finish,{fault:'after'});assert.equal(lost[0],503);
   await b.call({command:'restart'});
   const recovered=await ok('gm','receipt',finish,{route:'/v1/recovery'});
   check('exact server receipt after committed response loss and process reopen',()=>{assert.equal(recovered.phase,'terminal');assert.equal(recovered.receipt.revision,1);assert.equal(recovered.gameResult.ok,!rejectMoney);});
   M.confirm(claim,recovered);assert(GM.D.S.rooms[0].cloud07bDispatch[0].ack);
   const proof=await b.call({command:'reconcile'});console.log('Synthetic reconciliation',JSON.stringify({accepted:proof.accepted,observed:proof.observed,resume:proof.resume,source:proof.source}));assert(proof.accepted.accepted&&proof.observed.accepted&&proof.resume===200);
   const [s,r]=await rpc(0,'receipt',op);assert.equal(s,200);
   const V=await ok(0,'read'),other=await ok(1,'read');
   check('terminal game receipt and two scoped views published together',()=>{assert.equal(r.phase,'terminal');assert.equal(r.gameResult.ok,!rejectMoney);assert.equal(V.revision,1);assert.equal(other.revision,1);assert.equal(V.state.party.receipts.length,1);assert.equal(other.state.party.receipts.length,0);assert.equal(V.state.party.money,rejectMoney?Number.MAX_SAFE_INTEGER-1:47);assert.equal(other.state.party.money,V.state.party.money);});
   // After client restart (separate real saved profile), apply terminal and
   // repeat receipt processing. Rejection uses the existing refund path.
   const H=boot(A.H.store);assert(H.D.load());A.H=H;PA=player(A,0);
   PA.applyTerminal(op,r,V);PA.applyTerminal(op,r,V);PB.ingest(other);
   check('exact debit/refund once and local hero retained after F5',()=>{assert.equal(A.H.D.get(actors[0].heroId).money,rejectMoney?20:13);assert.equal(B.H.D.get(actors[1].heroId).money,20);assert.equal(PA.outbox.pending().length,0);assert.equal(A.H.D.partyTest.local(A.r,false).out.length,0);assert.equal(A.H.D.get(actors[0].heroId).notes,'PRIVATE-'+actors[0].heroId);});
   const duplicate=await ok('gm','submit',finish);check('duplicate completion has same exact reply',()=>assert.deepEqual(duplicate,recovered));
   const stop=await b.call({command:'operator_stop'});assert.equal(stop[0],200);
   const blocked=await rpc(0,'read');check('independent financial stop denies further work',()=>assert.notEqual(blocked[0],200));
   }finally{b.close();}
 }
 const C=bridge();try{
   const ids=await C.call({command:'identity'}),actors=ids.players.map((p,i)=>({actorId:p.scope.actorId,sessionId:p.sessionId,did:'fixture-07b-did-'+i,heroId:'fixture-07b-hero-'+i}));
   const GM=setupGM(ids,actors),M=gameMasterFixture({fixtureOnly:true,D:GM.D,storage:{getItem:k=>GM.store.get(k)??null},scope:ids.master,epoch:ids.epoch,actors});
   assert((await C.call({command:'configure',bindings:actors.map(({sessionId,did,heroId})=>({sessionId,did,heroId})),partyRevision:0,views:M.initialViews()})).configured);
   assert((await C.call({command:'reconcile'})).accepted.accepted);
   const ops=[];
   for(let i=0;i<2;i++){
    const P=setupPlayer(ids,actors[i],GM);guestTransport(P.H,P.r,actors[i]);
    const g=gamePlayerFixture({fixtureOnly:true,D:P.H.D,storage:{getItem:k=>P.H.store.get(k)??null,setItem:(k,v)=>P.H.store.set(k,v)},scope:ids.players[i].scope,epoch:ids.epoch,actor:actors[i],room:P.r,initialPartyRevision:0});
    const [status,r]=await C.call({command:'rpc',role:i,action:'read'});assert.equal(status,200);g.ingest(r);ops.push(g.prepare(i+1));
   }
   const answers=await C.call({command:'concurrent',requests:ops.map((payload,role)=>({role,payload}))});
   check('actual concurrent independent SQLite connections allow exactly one pending intent',()=>{assert.equal(answers.filter(x=>x[0]===200&&x[1].phase==='pending').length,1);assert.equal(answers.filter(x=>x[0]===409).length,1);assert.equal(GM.D.S.rooms[0].party.money,40);});
 }finally{C.close();}
 console.log(n+' PASS CLOUD-07B1 all paths');
})().catch(e=>{console.error(e);process.exitCode=1;});
