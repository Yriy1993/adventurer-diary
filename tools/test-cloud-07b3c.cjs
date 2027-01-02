'use strict';
// Actual party commands and saves, compact + financial SQLite IPC; no PWA.
const assert=require('node:assert/strict'),path=require('node:path'),{spawn}=require('node:child_process'),readline=require('node:readline');
const {boot,setupGM,setupPlayer,guestTransport,clone}=require('./cloud-game-vm.cjs');
const root=path.resolve(__dirname,'..');
function bridge(){
 const child=spawn('python',[process.env.GAME_FIXTURE_HTTP==='1'?'game_fixture_http.py':'game_fixture_bridge.py'],{cwd:path.join(root,'cloud/yandex'),env:process.env,stdio:['pipe','pipe','inherit']});
 const line=readline.createInterface({input:child.stdout})[Symbol.asyncIterator]();
 return {async call(x){child.stdin.write(JSON.stringify(x)+'\n');const r=await line.next();assert(!r.done);const v=JSON.parse(r.value);if(!v.ok)throw Error(JSON.stringify(v));return v.result;},close(){child.stdin.end();}};
}
(async()=>{
 const {recordsMasterFixture,recordsPlayerFixture}=await import('../cloud/game-records-dispatch-fixture.mjs');
 const {PageAssembler}=await import('../cloud/game-paging-fixture.mjs');
 const {operation}=await import('../cloud/contract.mjs');
 let n=0;function check(s,f){f();n++;console.log('PASS '+s);}
 async function scenario(fn){
 const b=bridge();try{
 const ids=await b.call({command:'identity'}),actors=ids.players.map((p,i)=>({actorId:p.scope.actorId,sessionId:p.sessionId,did:'fixture-07b-did-'+i,heroId:'fixture-07b-hero-'+i}));
 let GM=setupGM(ids,actors,40,true);const room=()=>GM.D.S.rooms[0];room().code='TEST07BC';GM.D.save();
 const gm=()=>recordsMasterFixture({H:GM,scope:ids.master,epoch:ids.epoch,actors,fixtureOnly:true});
 let M=gm();
 const clients=actors.map(a=>setupPlayer(ids,a,GM,true));for(const c of clients){c.r.code='TEST07BC';c.H.D.detachCampaign(c.H.D.S.chars[0]);c.H.D.bindCampaignHero(c.H.D.S.chars[0],c.r);c.H.D.save();}
 const P=clients.map((c,i)=>{guestTransport(c.H,c.r,actors[i]);return recordsPlayerFixture({H:c.H,r:c.r,scope:ids.players[i].scope,epoch:ids.epoch,actor:actors[i],fixtureOnly:true});});
 const rpc=(role,action,payload=null,extra={})=>b.call({command:'rpc',role,action,payload,...extra});
 async function ok(role,action,payload=null,extra={}){const [s,r]=await rpc(role,action,payload,extra);assert.equal(s,200,JSON.stringify({role,action,error:r}));return r;}
 async function reconcile(){await b.call({command:'advance',seconds:10});const x=await b.call({command:'reconcile'});assert(x.source==='synthetic_verified_05e'&&x.resume===200,JSON.stringify(x));}
 async function read(i,op=null){const head=await ok(i,'read',op?{first:true,receipt:op}:{first:true}),a=new PageAssembler(head,ids.players[i].scope,ids.epoch);a.addBatch(head.state.firstPages);const left=Array.from({length:a.manifest.pages},(_,i)=>i).filter(i=>!a.parts.has(i));for(let k=0;k<left.length;k+=4)a.addBatch(await ok(i,'read',{generation:a.manifest.generation,indices:left.slice(k,k+4)}));return {snapshot:a.complete(),receipt:head.state.gameReceipt};}
 assert((await b.call({command:'configure',bindings:actors.map(({sessionId,did,heroId})=>({sessionId,did,heroId})),partyRevision:room().party.rev,views:M.initialViews(),paging:true,property:true,records:true})).configured);
 await reconcile();for(let i=0;i<2;i++)P[i].view((await read(i)).snapshot);
 let rev=0;
 const master=cmd=>operation({scope:ids.master,id:cmd.id,epoch:ids.epoch,baseRevision:rev,kind:'game.master.records',payload:{command:cmd},createdAt:Date.now()});
 async function exec(role,op,{fault=false,deliver=[0,1]}={}){
 await reconcile();const pending=await ok(role,'submit',op),claim=await ok('gm','submit',{protocol:1,scope:ids.master,id:'claim-'+op.id,epoch:ids.epoch,baseRevision:rev,kind:'game.claim',payload:{actorId:op.scope.actorId,operationId:op.id,fingerprint:pending.fingerprint},createdAt:op.createdAt});
 if(fault){const f={};GM=boot(GM.store,f,true);assert(GM.D.load());M=gm();f.before=GM.D.KEY;assert.throws(()=>M.dispatch(claim));f.after=GM.D.KEY;try{M.dispatch(claim);}catch{}GM=boot(GM.store,{},true);assert(GM.D.load());M=gm();assert.deepEqual(M.dispatch(claim),M.recover(claim));check('canonical receipt survives failed write and reload',()=>assert(M.recover(claim)));}
 else M.dispatch(claim);
 const plan=M.plan(claim);for(const s of plan.stage)await ok('gm','submit',s);
 let finish;if(fault){assert.equal((await rpc('gm','submit',plan.finish,{fault:'after'}))[0],503);await b.call({command:'restart'});finish=await ok('gm','receipt',plan.finish,{route:'/v1/recovery'});}else finish=await ok('gm','submit',plan.finish);
 M.confirm(claim,finish);rev++;await reconcile();
 for(const i of deliver){const a=await read(i,i===role?op:null);if(i===role)P[i].terminal(op,a.receipt,a.snapshot);else P[i].view(a.snapshot);}
 return finish.gameResult;
 }
 await fn({b,room,GM:()=>GM,clients,P,actors,master,exec,read,rpc,reconcile});
 console.log('records fixture metrics',await b.call({command:'rows'}));
 }finally{b.close();}
 }
 await scenario(async C=>{
 const G=C.GM();G.D.S.rules.gravKg=177;G.D.save();const sig=G.D.rulesSig();
 assert((await C.exec('gm',C.master({id:'rules-1',type:'rulesCapture',expected:C.room().rulesRev,sig}),{fault:true})).ok);
 check('actual campaign capture, hero sync and unchanged local table rules',()=>{for(const c of C.clients){assert.equal(c.H.D.S.chars[0].campaign.data.rules.gravKg,177);assert.equal(c.H.D.rulesFor(c.H.D.S.chars[0]).gravKg,177);assert.notEqual(c.H.D.S.rules.gravKg,177);assert(c.H.D.S.chars[0].notes.startsWith('PRIVATE-'));}});
 check('real saved campaign cache restores after F5',()=>{let h=boot(C.clients[0].H.store,{},true);assert(h.D.load());assert.equal(h.D.__recordsList()[0].rulesData.rules.gravKg,177);});
 });
 await scenario(async C=>{
 assert((await C.exec('gm',C.master({id:'clock-1',type:'clockInit',day:1,time:'10:00'}))).ok);
 const r=C.room(),w=r.party.clock,f=C.GM().D.clockTest.forecast(w,5,r.party,r);
 assert((await C.exec('gm',C.master({id:'clock-2',type:'clockAdvance',expected:w.rev,delta:5,stamp:f.stamp}))).ok);
 check('existing calendar advances and scoped client time matches',()=>{assert.equal(C.room().party.clock.elapsed,5);for(const c of C.clients){const l=c.H.D.partyTest.local(c.r,false);assert(l.view.clock.elapsed===5);assert(!JSON.stringify(l.view.clock).includes('expired'));}});
 });
 const command=(id,kind='notes',action='create',entry=id,expected=0)=>({id,entry,kind,action,expected,title:'Тестовая публичная запись',text:'Публичный вымышленный текст',gameDate:'День 1'});
 await scenario(async C=>{
 let a=C.P[0].prepare(command('public-note'));assert((await C.exec(0,a,{fault:true})).ok);
 check('actual author note visible to both; private notes excluded',()=>{for(const c of C.clients){assert.equal(c.r.publicData.notesEntries[0].id,'public-note');assert(!JSON.stringify(c.r.publicData).includes('PRIVATE-'));}});
 let bad=C.P[1].prepare(command('bad-edit','notes','edit','public-note',1));assert(!(await C.exec(1,bad)).ok);
 check('actual existing author ACL refuses foreign edit; retained original version',()=>assert.equal(C.room().publicData.notesEntries[0].rev,1));
 await C.reconcile();
 let forged={...bad,id:'forged',payload:{command:{...bad.payload.command,id:'forged',hero:C.actors[0].heroId}}};forged.baseRevision=2;
  assert.equal((await C.rpc(1,'submit',forged))[0],403);
 assert.equal((await C.rpc(1,'submit',{...forged,id:'forged-master',kind:'game.master.records',payload:{command:{id:'forged-master',type:'clockInit',day:2,time:'12:00'}}}))[0],403);
 check('wrong actor binding and player attempting master records refused',()=>assert.equal(C.room().publicData.notesEntries.length,1));
 const stale={...a,id:'stale-new',payload:{command:{...a.payload.command,id:'stale-new',entry:'stale-new'}}};
 assert.equal((await C.rpc(0,'submit',stale))[0],409);
 assert.equal(C.room().publicData.notesEntries.length,1);
 check('stale revision cannot create another record',()=>assert.equal(C.room().publicData.notesEntries.length,1));
 });
 await scenario(async C=>{
 const cmd=command('chronicle-one','chronicle');assert((await C.exec('gm',C.master({...cmd,type:'publicEdit'}))).ok);
 check('actual master chronicle visible from independent cached clients',()=>{for(const c of C.clients){assert.equal(c.r.publicData.chronicle[0].authorId,'@master');const h=boot(c.H.store,{},true);assert.equal(h.D.__recordsList()[0].publicData.chronicle[0].id,cmd.id);}});
 });
 console.log('TOTAL '+n+' PASS');
})().catch(e=>{console.error(e);process.exitCode=1;});
