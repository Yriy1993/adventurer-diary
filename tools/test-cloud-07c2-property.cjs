'use strict';
// Actual app modules and treasury UI action in linkedom/VM; real loopback HTTP
// FinancialGateway+SQLite, controlled Web Locks, NOT real browser.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),readline=require('node:readline'),{spawn}=require('node:child_process');
const {parseHTML}=require('linkedom'),{webcrypto}=require('node:crypto');
const {start}=require('../cloud/runtime-boundary.js');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8'),root=path.resolve(__dirname,'..');
const files=['data1.js','data2.js','data3.js','data4.js','data5.js','app1.js','app2.js','app3.js','app4.js','app5.js','cloud-connect.js','app6.js','app7.js','ui-layout-editor.js','ui-dock.js','ui-create.js','pako.min.js','jsQR.min.js','campaign-public.js','net.js','party.js'];
let count=0;function check(n,f){f();count++;console.log('PASS '+n);}
const pause=ms=>new Promise(r=>setTimeout(r,ms));
function runner(flags=[]){
 const child=spawn('python',['test_demo_runtime_driver.py','--property',...flags],{cwd:path.join(root,'cloud/yandex'),env:process.env,stdio:['pipe','pipe','inherit']});
 const line=readline.createInterface({input:child.stdout})[Symbol.asyncIterator]();
 return {async read(){const l=await line.next();assert(!l.done);return JSON.parse(l.value);},async call(x){child.stdin.write(JSON.stringify(x)+'\n');const r=await this.read();assert(r.ok,JSON.stringify(r));return r.result;},close(){child.stdin.end();}};
}
async function scenario(fn,flags=[]){
 const b=runner(flags),{origin,codes}=await b.read(),locks=new Set(),store=new Map([['swdeluxe.v17','legacy-sentinel']]),touches=[],cookies=[],clients=[];
 let serial=0;
 async function login(i){
  if(cookies[i])return cookies[i];
  const r=await fetch(origin+'/demo/enter',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({code:codes[i]})});
  assert.equal(r.status,200);cookies[i]=r.headers.get('set-cookie').split(';')[0];return cookies[i];
 }
 async function make(i,fault={}){
  const cookie=await login(i),{document,Event}=parseHTML(read('index.html')),events={},browserTimers=new Map(),storage={getItem:k=>{touches.push(k);return store.get(k)??null;},setItem:(k,v)=>{touches.push(k);if(fault.effect&&k.endsWith(':local:swdeluxe.v17')){const r=JSON.parse(v).rooms?.[0],j=r?.cloudRuntime?.rows?.find(x=>x.effect&&!x.steps);if(j&&r.party.receipts.some(x=>x.id===j.op.id)){const f=fault.effect;fault.effect=null;if(f==='before')throw Error('before GM commit');store.set(k,String(v));throw Error('after GM commit');}}if(fault.before&&k.endsWith(':local:swdeluxe.v17')){fault.before=false;throw Error('before write');}store.set(k,String(v));if(fault.after&&k.endsWith(':local:swdeluxe.v17')){fault.after=false;throw Error('after write');}},removeItem:k=>{touches.push(k);store.delete(k);}};
  const navigator={onLine:true,mediaDevices:null,clipboard:{writeText:async()=>{}},userAgent:'controlled VM',locks:{request(name,opt,fn){if(locks.has(name))return Promise.resolve(fn(null));locks.add(name);return Promise.resolve(fn({name})).finally(()=>locks.delete(name));}}};
  const u=new URL(origin+'/demo/app');
  const w={document,localStorage:storage,sessionStorage:storage,isSecureContext:true,location:u,navigator,performance,crypto:webcrypto,SW_BUILD:'281',scrollTo(){},scrollY:0,innerWidth:390,matchMedia:()=>({matches:false,addEventListener(){}}),
   addEventListener:(k,fn)=>(events[k]??=[]).push(fn),setTimeout:(fn,ms)=>{const id=++serial;browserTimers.set(id,{fn,ms});if(fault.fastRetry&&ms>=15000&&ms<=16000){setImmediate(async()=>{if(browserTimers.has(id)){browserTimers.delete(id);await b.call({command:'advance',seconds:16});fn();}});}return id;},clearTimeout:id=>browserTimers.delete(id),
   fetch:async(url,opt)=>{if(url==='/demo/release'&&fault.dropRelease)throw Error('lost release');return fetch(origin+url,{...opt,headers:{...opt.headers,Origin:origin,Cookie:cookie}});}};
  const ctx=vm.createContext({window:w,document,navigator,location:u,history:{replaceState(){}},TextEncoder,TextDecoder,console:{warn(){},log(){},error(){}},URL,Event,btoa,atob,crypto:webcrypto,setTimeout:()=>++serial,clearTimeout(){},setInterval:()=>++serial,clearInterval(){},requestAnimationFrame:()=>1,cancelAnimationFrame(){},getComputedStyle:()=>({getPropertyValue:()=>''}),fetch(){throw Error('non-runtime fetch');},WebSocket(){throw Error('MQTT forbidden');}});
  Object.defineProperties(ctx,{localStorage:{get:()=>w.localStorage},sessionStorage:{get:()=>w.sessionStorage}});
  const rt=await start(w);for(const f of files)vm.runInContext(read(f),ctx,{filename:f});
  if(!w.pako&&ctx.pako)w.pako=ctx.pako;const controller=await rt.mount(w.SW);
  const c={i,w,document,rt,D:w.SW,controller,fault,events,
   async renew(){for(const [k,v] of browserTimers){if(v.ms===4000){browserTimers.delete(k);await v.fn();break;}}},
   async close(){for(const f of events.pagehide||[])f({});await pause(40);},
   get key(){return rt.profile.namespace+':local:swdeluxe.v17';},
   saved(){return JSON.parse(store.get(this.key));},
   row(){return this.saved().partyLocal?.[0]?.out?.[0];},
   status(){return document.getElementById('demo-status')?.textContent;},
   rev(){return document.getElementById('demo-rev')?.textContent;},
   async sync(){await controller.syncOnce();},
   click(selector){const b=document.querySelector(selector);assert(b,'missing '+selector+' status '+this.status());assert(!b.disabled,'disabled '+selector);b.dispatchEvent(new Event('click',{bubbles:true}));},
   async wait(){for(let i=0;i<200&&document.getElementById('demo-sync')?.disabled;i++)await pause(10);},
   change(selector,value){const s=document.querySelector(selector);assert(s,'missing selector '+selector);for(const o of s.querySelectorAll('option'))o.toggleAttribute('selected',o.value===value);try{s.value=value;}catch{}if(s.value!==value){Object.defineProperty(s,'value',{value,configurable:true});}s.dispatchEvent(new Event('change',{bubbles:true}));},

   async deposit(q){
    const inp=document.getElementById('party-money'),button=document.querySelector('[data-a="partyDeposit"][data-kind="money"]');assert(inp&&button,'existing treasury UI absent');assert(!button.disabled,'deposit disabled: '+this.status());inp.value=String(q);
    button.dispatchEvent(new Event('click',{bubbles:true}));
    for(let i=0;i<100;i++){if(this.row()?.cloudPhase&&this.row()?.cloudPhase!=='new'&&this.row()?.cloudPhase!=='attempted'||!document.getElementById('demo-sync')?.disabled)break;await pause(10);}
    for(let i=0;i<100&&document.getElementById('demo-sync')?.disabled;i++)await pause(10);
   }
  };
  clients.push(c);return c;
 }
 async function rec(){
  const p=await b.call({command:'reconcile'});assert(p.accepted&&p.observed&&p.resume===200,JSON.stringify(p));
  for(const c of clients)if(c.rt.owned())await c.renew();
  return p;
 }
 try{await fn({b,make,rec,store,touches,origin});}
 finally{for(const c of clients)if(c.rt.owned())await c.close();b.close();}
}
async function setup(C,third=true){
 const G=await C.make(0),A=await C.make(1),B=third?await C.make(2):null;
 await C.rec();await G.sync();assert.equal(G.saved().rooms[0].cloudRuntime.configured,true,G.status());
 await C.rec();await A.sync();if(B)await B.sync();return {G,A,B};
}
async function process(C,G,rev){await C.rec();await G.sync();if(G.saved().rooms[0].cloudRuntime.confirmedRevision===rev-1){await C.rec();await G.sync();}assert.equal(G.saved().rooms[0].cloudRuntime.confirmedRevision,rev,G.status());}
async function depositItem(C,P,storage){P.click('[data-a="partyMode"][data-v="personal"]');P.controller.render();await C.rec();P.change('[data-cloud-move]','party:'+storage);await P.wait();}
async function withdraw(C,P,storage,item){if(P.D.ui.partyOpen===false)P.click('[data-a="partyMode"][data-v="party"]');P.click('[data-a="partyStoreToggle"][data-id="'+storage+'"]');await C.rec();P.click('[data-a="partyWithdraw"][data-id="'+item+'"]');await P.wait();}
(async()=>{
 await scenario(async C=>{
  const {G,A,B}=await setup(C);
  check('unified property and treasury initial views via same guarded section generation',()=>{assert.equal(A.rev(),'0');assert.equal(B.rev(),'0');assert.equal(A.saved().partyLocal[0].view.money,40);assert.equal(A.saved().partyLocal[0].view.storages.length,2);});
  await C.rec();await A.deposit(7);await process(C,G,1);await C.rec();await A.sync();await B.sync();
  check('treasury operation uses same property journal and revision',()=>{assert.equal(A.saved().chars[0].money,13);assert.equal(G.saved().rooms[0].party.money,47);assert.equal(A.rev(),'1');assert.equal(B.rev(),'1');});
  const container=B.saved().partyLocal[0].view.storages.find(s=>!s.vehicle);
  await depositItem(C,B,container.id);
  check('actual personal inventory action reserves exact item and UID',()=>{assert(!B.saved().chars[0].ge.some(x=>x.uid==='fixture-07b-item-'+B.rt.profile.did));assert.equal(B.row().cloudOp.payload.command.bundle.root.uid,'fixture-07b-item-'+B.rt.profile.did);});
  await process(C,G,2);await C.rec();await B.sync();await A.sync();
  check('item enters shared container at next revision without duplicate; scoped privacy',()=>{const r=G.saved().rooms[0],item=r.party.storages.find(s=>s.id===container.id).items[0];assert.equal(r.party.money,47);assert.equal(item.bundle.root.uid,'fixture-07b-item-'+B.rt.profile.did);assert.equal(item.bundle.root.ov.note,'личная метка '+B.rt.profile.did);assert.equal(B.rev(),'2');assert.equal(A.rev(),'2');assert(!B.row());assert.equal(A.saved().partyLocal[0].view.receipts.length,0);assert(!JSON.stringify(A.saved().partyLocal[0].view).includes('PRIVATE-'));assert.equal(r.cloudRuntime.rows.length,2);});
  console.log('mixed runtime HTTP metrics',await C.b.call({command:'metrics'}));
 });
 await scenario(async C=>{
  const {G,A}=await setup(C,false),container=A.saved().partyLocal[0].view.storages.find(s=>!s.vehicle),vehicle=A.saved().partyLocal[0].view.storages.find(s=>s.vehicle);
  await depositItem(C,A,container.id);await process(C,G,1);await C.rec();await A.sync();
  G.click('[data-a="partyStoreToggle"][data-id="'+container.id+'"]');
  const entry=G.saved().rooms[0].party.storages.find(s=>s.id===container.id).items[0];
  G.click('[data-a="partyStockMove"][data-id="'+entry.id+'"]');G.change('#party-move-to',vehicle.id);
  await C.rec();G.click('[data-a="partyStockMoveDo"]');await G.wait();
  if(G.saved().rooms[0].cloudRuntime.confirmedRevision===1){await C.rec();await G.sync();}
  check('actual GM move action uses same canonical journal and transfers UID into vehicle',()=>{const r=G.saved().rooms[0];assert.equal(r.cloudRuntime.confirmedRevision,2,G.status());assert.equal(r.party.storages.find(s=>s.id===container.id).items.length,0);assert.equal(r.party.storages.find(s=>s.id===vehicle.id).items[0].bundle.root.uid,'fixture-07b-item-'+A.rt.profile.did);assert.equal(r.cloudRuntime.rows.length,2);});
  await C.rec();await A.sync();check('vehicle contents scoped confirmed view',()=>{assert.equal(A.rev(),'2');assert.equal(A.saved().partyLocal[0].view.storages.find(x=>x.id===vehicle.id).items[0].bundle.root.uid,'fixture-07b-item-'+A.rt.profile.did);});
  console.log('vehicle runtime HTTP metrics',await C.b.call({command:'metrics'}));
 });
 await scenario(async C=>{
  const {G,A}=await setup(C,false),stock=A.saved().partyLocal[0].view.storages.find(x=>x.items.length),item=stock.items[0];
  await withdraw(C,A,stock.id,item.id);await process(C,G,1);await C.rec();await A.sync();
  check('real withdrawal reserves stock and actual target receipt/ack atomically',()=>{const r=G.saved().rooms[0];assert.equal(r.party.holds.length,1);assert.equal(r.party.storages.find(s=>s.id===stock.id).items.length,0);assert(A.saved().chars[0].ge.some(x=>x.uid===item.bundle.root.uid));assert.equal(A.row().cloudOp.payload.command.type,'deliveryAck');assert.equal(A.row().cloudOp.baseRevision,1);});
  await C.rec();await A.sync();await process(C,G,2);await C.rec();await A.sync();
  check('real delivery ack settles same UID and no duplicated item',()=>{const r=G.saved().rooms[0];assert.equal(r.party.holds.length,0);assert.equal(A.saved().chars[0].ge.filter(x=>x.uid===item.bundle.root.uid).length,1);assert(!A.row());assert.equal(A.rev(),'2');});
  console.log('delivery runtime HTTP metrics',await C.b.call({command:'metrics'}));
 },['--seed-stock','--property-free']);
 await scenario(async C=>{
  const {G,A}=await setup(C,false),stock=A.saved().partyLocal[0].view.storages.find(x=>x.items.length),item=stock.items[0];
  await withdraw(C,A,stock.id,item.id);await process(C,G,1);await C.rec();await A.sync();
  check('steward withdrawal is request not delivery',()=>{const r=G.saved().rooms[0];assert.equal(r.party.requests[0].status,'pending');assert.equal(r.party.holds.length,0);assert(!A.saved().chars[0].ge.some(x=>x.uid===item.bundle.root.uid));assert(!A.row());});
  G.click('[data-a="partyLogToggle"]');const request=G.saved().rooms[0].party.requests[0];
  await C.rec();G.click('[data-a="partyDecision"][data-mode="reject"][data-id="'+request.id+'"]');await G.wait();if(G.saved().rooms[0].cloudRuntime.confirmedRevision===1){await C.rec();await G.sync();}
  check('actual GM rejection of request preserves exact stock',()=>{const r=G.saved().rooms[0];assert.equal(r.cloudRuntime.confirmedRevision,2,G.status());assert.equal(r.party.requests[0].status,'rejected');assert.equal(r.party.storages.find(s=>s.id===stock.id).items[0].bundle.root.uid,item.bundle.root.uid);});
  console.log('request runtime HTTP metrics',await C.b.call({command:'metrics'}));
 },['--seed-stock']);
 await scenario(async C=>{
  const {G,A}=await setup(C,false),stock=A.saved().partyLocal[0].view.storages.find(x=>x.items.length),item=stock.items[0];
  await withdraw(C,A,stock.id,item.id);await process(C,G,1);await C.rec();await A.sync();
  G.click('[data-a="partyLogToggle"]');const request=G.saved().rooms[0].party.requests[0];
  await C.rec();G.click('[data-a="partyDecision"][data-mode="approve"][data-id="'+request.id+'"]');await G.wait();if(G.saved().rooms[0].cloudRuntime.confirmedRevision===1){await C.rec();await G.sync();}
  await C.rec();await A.sync();
  check('actual master approval creates hold; recipient saves exact delivery ACK in same write',()=>{const r=G.saved().rooms[0];assert.equal(r.cloudRuntime.confirmedRevision,2,G.status());assert.equal(r.party.holds.length,1);assert.equal(r.party.storages.find(s=>s.id===stock.id).items.length,0);assert.equal(A.saved().chars[0].ge.filter(x=>x.uid===item.bundle.root.uid).length,1);assert.equal(A.row().cloudOp.payload.command.type,'deliveryAck');assert.equal(A.row().cloudOp.baseRevision,2);});
  // Full ack path separately verified in the free-access case above. No
  // cap extension for a third GM operation in this synthetic scenario.
  console.log('approval runtime HTTP metrics',await C.b.call({command:'metrics'}));
 },['--seed-stock']);
 await scenario(async C=>{
  let G=await C.make(0),A=await C.make(1);await C.rec();await G.sync();await C.rec();await A.sync();
  const storage=A.saved().partyLocal[0].view.storages.find(s=>!s.vehicle),uid='fixture-07b-item-'+A.rt.profile.did;
  A.fault.after=true;await depositItem(C,A,storage.id);
  check('item source post-commit response loss preserves exact reserved UID and fences old writer',()=>{assert(!A.rt.owned());assert(!A.saved().chars[0].ge.some(x=>x.uid===uid));assert.equal(A.row().cloudOp.payload.command.bundle.root.uid,uid);});
  await pause(80);A=await C.make(1);await C.rec();await A.sync();
  G.fault.effect='after';await C.rec();await G.sync();
  check('item GM post-commit response loss retains same-save receipt and journal without duplicate',()=>{const r=G.saved().rooms[0];assert(!G.rt.owned());assert.equal(r.party.storages.find(x=>x.id===storage.id).items.filter(x=>x.bundle.root.uid===uid).length,1);assert(r.cloudRuntime.rows[0].effect);});
  await pause(80);G=await C.make(0);await C.rec();await C.b.call({command:'fault',kind:'game.finish',when:'after'});await G.sync();if(G.saved().rooms[0].cloudRuntime.rows[0].steps.at(-1).phase==='quota'){await C.rec();await G.sync();}
  await C.b.call({command:'restart'});await G.sync();await C.rec();await A.sync();
  check('item exact receipt recovery after real HTTP response loss preserves owner/storage invariant',()=>{const r=G.saved().rooms[0];assert.equal(r.cloudRuntime.confirmedRevision,1);assert.equal(r.party.storages.find(x=>x.id===storage.id).items.filter(x=>x.bundle.root.uid===uid).length,1);assert(!A.saved().chars[0].ge.some(x=>x.uid===uid));assert(!A.row());});
  console.log('fault runtime HTTP metrics',await C.b.call({command:'metrics'}));
 });
 // Test-only initial pending request built by actual hostCommand (not a
 // fabricated result). Prove approval + final ACK under the unchanged caps.
 await scenario(async C=>{
  const {G,A}=await setup(C,false),stock=A.saved().partyLocal[0].view.storages.find(x=>x.items.length),item=stock.items[0],req=G.saved().rooms[0].party.requests[0];
  assert.equal(req.status,'pending');G.click('[data-a="partyLogToggle"]');
  await C.rec();G.click('[data-a="partyDecision"][data-mode="approve"][data-id="'+req.id+'"]');await G.wait();
  if(G.saved().rooms[0].cloudRuntime.confirmedRevision===0){await C.rec();await G.sync();}
  await C.rec();await A.sync();assert.equal(A.row().cloudOp.payload.command.type,'deliveryAck');
  await C.rec();await A.sync();await process(C,G,2);await C.rec();await A.sync();
  check('preseeded actual request: GM approval plus recipient ACK complete in same journal',()=>{const r=G.saved().rooms[0];assert.equal(r.party.holds.length,0);assert.equal(r.party.requests[0].status,'applied');assert.equal(A.saved().chars[0].ge.filter(x=>x.uid===item.bundle.root.uid).length,1);assert(!A.row());assert.equal(A.rev(),'2');});
 },['--seed-stock','--seed-request']);
 // Runtime gate evidence for the next domain, not an asserted battle pass.
 await scenario(async C=>{
  const {G,A}=await setup(C,false),r=G.D.S.rooms[0],member=r.players.find(x=>x.did===A.rt.profile.did);
  check('property runtime has no authenticated hero presence or battle transport',()=>{assert.equal(member.heroStats,undefined);assert.equal(G.D.netAttackRevisionReady(r,member,1),false);assert.equal(A.D.netIsGuest(),false);assert.equal(A.D.net,undefined);assert.equal(A.D.S.netAttackOutbox.length,0);});
  const scope=A.rt.profile.scope,epoch=A.rt.profile.epoch,op={protocol:1,scope,epoch,baseRevision:0,createdAt:Date.now(),id:'battle-probe',kind:'game.battle',payload:{command:{type:'turn',id:'battle-probe',roomId:scope.campaignId,at:Date.now(),heroId:A.rt.profile.heroId,epoch:'test-battle',round:1,rev:1,target:A.rt.profile.heroId,action:'finish'}}};
  await C.rec();const rejected=await A.rt.request('rpc',{action:'submit',payload:op},true);
  const rec={...op,id:'records-probe',kind:'game.records',payload:{command:{id:'records-probe',type:'publicEdit',hero:A.rt.profile.heroId,entry:'records-probe',kind:'notes',action:'create',expected:0,title:'test',text:'fictional',gameDate:''}}};
  const rejected2=await A.rt.request('rpc',{action:'submit',payload:rec},true);
  check('guarded property profile explicitly refuses unregistered battle and records intents',()=>{assert.equal(rejected.status,403);assert.equal(rejected2.status,403);assert.equal(G.saved().rooms[0].cloudRuntime.rows.length,0);});
 });
 console.log('TOTAL '+count+' PASS runtime property controlled');
})().catch(e=>{console.error(e);process.exitCode=1;});
