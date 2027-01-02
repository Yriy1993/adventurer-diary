'use strict';
// Actual party commands and saves, compact + financial SQLite IPC; no PWA.
const assert=require('node:assert/strict'),path=require('node:path'),{spawn}=require('node:child_process'),readline=require('node:readline');
const {boot,setupGM,setupPlayer,guestTransport,clone}=require('./cloud-game-vm.cjs');
const root=path.resolve(__dirname,'..');
function bridge(){
 const child=spawn('python',['game_fixture_http.py'],{cwd:path.join(root,'cloud/yandex'),env:process.env,stdio:['pipe','pipe','inherit']});
 const line=readline.createInterface({input:child.stdout})[Symbol.asyncIterator]();
 return {async call(x){child.stdin.write(JSON.stringify(x)+'\n');const r=await line.next();assert(!r.done);const v=JSON.parse(r.value);if(!v.ok)throw Error(JSON.stringify(v));return v.result;},close(){child.stdin.end();}};
}
(async()=>{
 const {recordsMasterFixture}=await import('../cloud/game-records-dispatch-fixture.mjs');
 const b=bridge();let n=0;
 try{
 const ids=await b.call({command:'identity'}),actors=ids.players.map((p,i)=>({actorId:p.scope.actorId,sessionId:p.sessionId,did:'fixture-07b-did-'+i,heroId:'fixture-07b-hero-'+i}));
 const H=setupGM(ids,actors,40,true),M=recordsMasterFixture({H,scope:ids.master,epoch:ids.epoch,actors,fixtureOnly:true});
 const config={command:'configure',bindings:actors.map(({sessionId,did,heroId})=>({sessionId,did,heroId})),partyRevision:H.D.S.rooms[0].party.rev,views:M.initialViews(),paging:true,property:true,records:true};
 await assert.rejects(b.call({...config,battle:true}),/409/);n++;console.log('PASS combined battle/records profile fails closed rather than mixing incompatible views');
 assert((await b.call(config)).configured);n++;console.log('PASS same real fixture config succeeds in one records domain');
 await b.call({command:'advance',seconds:10});assert((await b.call({command:'reconcile'})).accepted.accepted);
 const rpc=(role,action,payload=null)=>b.call({command:'rpc',role,action,payload});
 const op=(kind,cmd)=>({protocol:1,scope:ids.players[0].scope,epoch:ids.epoch,baseRevision:0,id:cmd.id,kind,payload:{command:cmd},createdAt:Date.now()});
 const a=op('game.deposit',{id:'other-domain-treasury',type:'deposit',kind:'money',qty:1,hero:actors[0].heroId});
 assert.equal((await rpc(0,'submit',a))[0],403);
 const turn=op('game.battle',{id:'other-domain-battle',type:'turn',roomId:ids.master.campaignId,at:Date.now(),heroId:actors[0].heroId,epoch:'test-battle',round:1,rev:1,target:actors[0].heroId,action:'finish'});
 assert.equal((await rpc(0,'submit',turn))[0],403);n++;console.log('PASS cross-domain treasury and battle intents rejected in records fixture');
 let stopped=false;for(let i=0;i<8;i++){const [s,r]=await rpc(0,'read',{first:true});if(s===429){stopped=true;break;}assert.equal(s,200);}assert(stopped);n++;console.log('PASS loopback HTTP guarded quota refuses further calls');
 await b.call({command:'advance',seconds:10});const res=await b.call({command:'reconcile'});assert.equal(res.resume,200);assert.equal(res.source,'synthetic_verified_05e');assert.equal((await rpc(0,'read',{first:true}))[0],200);n++;console.log('PASS HTTP resumes with only verified synthetic reconciliation');
 const metrics=await b.call({command:'rows'});assert.equal(metrics.wireCalls,metrics.actualLoopbackHTTPCalls);assert.equal(metrics.wireCalls,metrics.attempts);
 n++;console.log('PASS every admitted/refused normal RPC measured through actual loopback',metrics);
 console.log('TOTAL '+n+' PASS boundary (NOT runtime)');
 }finally{b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
