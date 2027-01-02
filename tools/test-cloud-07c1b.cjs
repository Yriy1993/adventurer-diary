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
function runner(overflow=false){
 const child=spawn('python',['test_demo_runtime_driver.py',...(overflow?['--overflow']:[])],{cwd:path.join(root,'cloud/yandex'),env:process.env,stdio:['pipe','pipe','inherit']});
 const line=readline.createInterface({input:child.stdout})[Symbol.asyncIterator]();
 return {async read(){const l=await line.next();assert(!l.done);return JSON.parse(l.value);},async call(x){child.stdin.write(JSON.stringify(x)+'\n');const r=await this.read();assert(r.ok,JSON.stringify(r));return r.result;},close(){child.stdin.end();}};
}
async function scenario(fn,overflow=false){
 const b=runner(overflow),{origin,codes}=await b.read(),locks=new Set(),store=new Map([['swdeluxe.v17','legacy-sentinel']]),touches=[],cookies=[],clients=[];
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
  const controller=await rt.mount(w.SW);
  const c={i,w,document,rt,D:w.SW,controller,fault,events,
   async renew(){for(const [k,v] of browserTimers){if(v.ms===4000){browserTimers.delete(k);await v.fn();break;}}},
   async close(){for(const f of events.pagehide||[])f({});await pause(40);},
   get key(){return rt.profile.namespace+':local:swdeluxe.v17';},
   saved(){return JSON.parse(store.get(this.key));},
   row(){return this.saved().partyLocal?.[0]?.out?.[0];},
   status(){return document.getElementById('demo-status')?.textContent;},
   rev(){return document.getElementById('demo-rev')?.textContent;},
   async sync(){await controller.syncOnce();},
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
(async()=>{
 // Browser-compatible hashes and pages exactly match previous Node/server fixture.
 const browser=await import('../cloud/runtime-paging.mjs'),node=await import('../cloud/game-paging-fixture.mjs');
 const value={z:'Казна 🎲',a:[1,true,null,'\u007f']};
 const fp=await browser.fingerprint(value);check('WebCrypto canonical fingerprint matches Node proof including Unicode',()=>assert.equal(fp,node.fingerprint(value)));
 await scenario(async C=>{
  const G=await C.make(0),A=await C.make(1),B=await C.make(2);
  await C.rec();await G.sync();assert.equal(G.saved().rooms[0].cloudRuntime.configured,true,G.status());
  await C.rec();await A.sync();await B.sync();
  check('actual initial scoped view in both existing treasury boards',()=>{assert.equal(A.rev(),'0');assert.equal(B.rev(),'0');assert.equal(A.saved().partyLocal[0].view.money,40);assert.equal(B.saved().partyLocal[0].view.money,40);assert(A.document.querySelector('[data-a="partyDeposit"]'));assert(!A.document.querySelector('[data-a="partyWithdraw"]'));});
  await C.rec();await A.deposit(7);
  check('actual UI click reserves 7 and immutable intent atomically in canonical sheet',()=>{assert.equal(A.saved().chars[0].money,13);assert.equal(A.row().cloudOp.payload.command.qty,7);assert.equal(A.row().cloudPhase,'submitted');assert.equal(G.saved().rooms[0].party.money,40);});
  await C.rec();await G.sync();console.log('GM status',G.status());
  check('actual host handler plus terminal result published',()=>{assert.equal(G.saved().rooms[0].party.money,47);assert.equal(G.saved().rooms[0].cloudRuntime.confirmedRevision,1);assert.equal(G.saved().rooms[0].party.receipts.length,1);assert(G.saved().rooms[0].cloudRuntime.rows[0].done);});
  await C.rec();await A.sync();await B.sync();
  check('receipt first and independent scoped views at revision 1',()=>{assert.equal(A.row(),undefined);assert.equal(A.rev(),'1');assert.equal(B.rev(),'1');assert.equal(A.saved().partyLocal[0].view.money,47);assert.equal(B.saved().partyLocal[0].view.receipts.length,0);});
  await C.rec();await B.deposit(5);
  check('second player independent debit and exactly bound operation',()=>{assert.equal(B.saved().chars[0].money,15);assert.equal(B.row().cloudOp.scope.actorId,B.rt.profile.scope.actorId);});
  await C.rec();await G.sync();console.log('GM status second',G.status(),await C.b.call({command:'metrics'}));
  if(G.saved().rooms[0].cloudRuntime.confirmedRevision===1){await C.rec();await G.sync();console.log('GM resume',G.status(),await C.b.call({command:'metrics'}));}
  await C.rec();await B.sync();await A.sync();
  check('total 80 conserved, final 13+15/52, exactly two receipts',()=>{assert.equal(A.saved().chars[0].money,13);assert.equal(B.saved().chars[0].money,15);assert.equal(G.saved().rooms[0].party.money,52);assert.equal(G.saved().rooms[0].party.receipts.length,2);assert.equal(A.rev(),'2');assert.equal(B.rev(),'2');assert(!A.row()&&!B.row());});
  await C.rec();await B.sync();check('repeated terminal scoped read does not debit again',()=>{assert.equal(B.saved().chars[0].money,15);assert.equal(B.rev(),'2');});
  check('private notes and other receipts not projected; legacy untouched',()=>{assert(!JSON.stringify(A.saved().partyLocal[0].view).includes('PRIVATE-'));assert(!JSON.stringify(B.saved().partyLocal[0].view).includes('PRIVATE-'));assert.equal(C.store.get('swdeluxe.v17'),'legacy-sentinel');assert(C.touches.every(k=>k.startsWith('demo07c1:')));});
  console.log('actual HTTP metrics',await C.b.call({command:'metrics'}));
 });
 // Source before/after durable save faults, no master connected, then recover.
 await scenario(async C=>{
  const G=await C.make(0),A=await C.make(1);
  await C.rec();await G.sync();await C.rec();await A.sync();await G.close();
  A.fault.before=true;await A.deposit(7);
  check('failure before source save does not debit or enqueue',()=>{assert.equal(A.saved().chars[0].money,20);assert(!A.row());});
  A.fault.after=true;await A.deposit(7);
  check('lost local response leaves exact paid intent and fences old document',()=>{assert.equal(A.saved().chars[0].money,13);assert(A.row().cloudOp);assert.equal(A.row().cloudPhase,'new');assert(!A.rt.owned());});
  await pause(80);
  const A2=await C.make(1);const op=A2.row().cloudOp;await C.rec();await A2.sync();console.log('reload status',A2.status());
  check('reload recovers same operation ID; no GM means no treasury effect',()=>{assert.equal(A2.saved().chars[0].money,13);assert.deepEqual(A2.row().cloudOp,op);assert.equal(A2.row().cloudPhase,'submitted');assert.equal(G.saved().rooms[0].party.money,40);});
  const G2=await C.make(0);await C.rec();await G2.sync();if(G2.saved().rooms[0].cloudRuntime.confirmedRevision===0){await C.rec();await G2.sync();}
  await C.rec();await A2.sync();console.log('reload status',A2.status());check('reopened owner processes queued intent once',()=>{assert.equal(G2.saved().rooms[0].party.money,47);assert.equal(A2.saved().chars[0].money,13);assert(!A2.row());});
 });
 // GM actual canonical commit fault + HTTP finish lost; exact recovery.
 await scenario(async C=>{
  let G=await C.make(0),A=await C.make(1);await C.rec();await G.sync();await C.rec();await A.sync();await C.rec();await A.deposit(7);
  G.fault.effect='before';await C.rec();await G.sync();
  check('failure before GM effect save leaves no receipt and unchanged treasury',()=>{assert.equal(G.saved().rooms[0].party.money,40);assert.equal(G.saved().rooms[0].party.receipts.length,0);assert(!G.saved().rooms[0].cloudRuntime.rows[0].effect);});
  G.fault.effect='after';await C.rec();await G.sync();
  check('lost GM local write response: receipt plus journal committed atomically, old writer fenced',()=>{assert.equal(G.saved().rooms[0].party.money,47);assert.equal(G.saved().rooms[0].party.receipts.length,1);assert(G.saved().rooms[0].cloudRuntime.rows[0].effect);assert(!G.rt.owned());});
  await pause(80);G=await C.make(0);await C.rec();await C.b.call({command:'fault',kind:'game.finish',when:'after'});await G.sync();
  // Guard may first stop on stage. Resume to reach the intended finish fault.
  if(G.saved().rooms[0].cloudRuntime.rows[0].steps.at(-1).phase==='quota'){await C.rec();await G.sync();}
  check('HTTP final response lost after server commit, confirmed revision stays old',()=>{const r=G.saved().rooms[0];assert.equal(r.party.money,47);assert.equal(r.cloudRuntime.confirmedRevision,0);assert.equal(r.cloudRuntime.rows[0].steps.at(-1).phase,'attempted');});
  await C.b.call({command:'restart'});await G.sync();
  check('receipt-only recovery after SQLite/gateway reopen confirms exact terminal result',()=>{const r=G.saved().rooms[0];assert.equal(r.cloudRuntime.confirmedRevision,1);assert.equal(r.party.receipts.length,1);assert.equal(r.party.money,47);});
  await C.rec();await A.sync();check('recipient final result once after recovery',()=>{assert.equal(A.saved().chars[0].money,13);assert(!A.row());assert.equal(A.saved().partyLocal[0].view.money,47);});
  console.log('recovery HTTP metrics',await C.b.call({command:'metrics'}));
 });
 // Server rollback: absent result is fenced rather than replayed.
 await scenario(async C=>{
  const G=await C.make(0),A=await C.make(1);await C.rec();await G.sync();await C.rec();await A.sync();await C.rec();await A.deposit(7);
  await C.rec();await C.b.call({command:'fault',kind:'game.finish',when:'before'});await G.sync();
  if(G.saved().rooms[0].cloudRuntime.rows[0].steps.at(-1).phase==='quota'){await C.rec();await G.sync();}
  await C.b.call({command:'restart'});await G.sync();
  check('unknown absent before HTTP final commit fenced, no blind replay or refund',()=>{const r=G.saved().rooms[0];assert.equal(r.cloudRuntime.confirmedRevision,0);assert.equal(r.cloudRuntime.rows[0].steps.at(-1).phase,'fenced');assert.equal(r.party.receipts.length,1);assert.equal(A.saved().chars[0].money,13);assert(A.row());});
 });
 // Guard, access rights and concurrent source: explicit refusal and durable fence.
 await scenario(async C=>{
  const G=await C.make(0),A=await C.make(1),B=await C.make(2);await C.rec();await G.sync();await C.rec();await A.sync();await B.sync();
  await A.deposit(21);check('insufficient personal funds refused by actual queue with no debit',()=>{assert.equal(A.saved().chars[0].money,20);assert(!A.row());});
  let paused=false;await C.rec();for(let i=0;i<8;i++){await A.sync();if(A.status().includes('Финансовая пауза')){paused=true;break;}}
  check('actual 429 stops further treasury mutation and cached view stays',()=>{assert(paused);assert.equal(A.saved().partyLocal[0].view.money,40);assert(A.document.querySelector('[data-a="partyDeposit"]').disabled);});
  await C.rec();await A.sync();check('only verified synthetic reconciliation restores explicit sync',()=>assert.equal(A.rev(),'0'));
  await C.rec();
  const fake={protocol:1,scope:G.rt.profile.scope,id:'forged',epoch:A.rt.profile.epoch,baseRevision:0,kind:'game.deposit',payload:{command:{id:'forged',type:'deposit',kind:'money',qty:1,hero:A.rt.profile.heroId}},createdAt:Date.now()};
  const wrong=await A.rt.request('rpc',{action:'submit',payload:fake},true);
  check('actual gateway rejects wrong actor/role scope',()=>assert.equal(wrong.status,403));
  const other={...fake,scope:A.rt.profile.scope,id:'wrong-hero',payload:{command:{...fake.payload.command,id:'wrong-hero',hero:B.rt.profile.heroId}}};
  const denied=await A.rt.request('rpc',{action:'submit',payload:other},true);check('server binds canonical hero independent of payload',()=>assert.equal(denied.status,403));
  await C.rec();await A.deposit(7);await B.deposit(5);
  check('concurrent stale conflict keeps other durable debit fenced rather than replayed',()=>{assert.equal(A.saved().chars[0].money,13);assert.equal(B.saved().chars[0].money,15);assert.equal(B.row().cloudPhase,'fenced');assert.equal(G.saved().rooms[0].party.money,40);});
  await C.b.call({command:'revoke',index:2});await B.renew();check('revoked web session loses local writer authority',()=>assert(!B.rt.owned()));
 });
 // A transport response can be lost at the source, too.
 await scenario(async C=>{
  const G=await C.make(0),A=await C.make(1);await C.rec();await G.sync();await C.rec();await A.sync();await C.rec();
  await C.b.call({command:'fault',kind:'game.deposit',when:'after'});await A.deposit(7);
  const op=A.row().cloudOp;check('source HTTP submit response loss preserves paid exact pending op',()=>{assert.equal(A.row().cloudPhase,'attempted');assert.equal(A.saved().chars[0].money,13);});
  await C.b.call({command:'restart'});await A.sync();
  check('source receipt-only recovery observes pending without a second debit',()=>{assert.equal(A.row().cloudPhase,'submitted');assert.deepEqual(A.row().cloudOp,op);assert.equal(A.saved().chars[0].money,13);});
  await C.rec();await G.sync();if(G.saved().rooms[0].cloudRuntime.confirmedRevision===0){await C.rec();await G.sync();}await C.rec();await A.sync();
  check('source recovery completes through actual handler and scoped receipt',()=>{assert(!A.row());assert.equal(G.saved().rooms[0].party.money,47);assert.equal(G.saved().rooms[0].party.receipts.length,1);});
 });
 // A known 429 before source admission is different from an unknown absent
 // result. Preserve the same op and retry only explicitly after reconciliation.
 await scenario(async C=>{
  const G=await C.make(0),A=await C.make(1);await C.rec();await G.sync();await C.rec();await A.sync();await C.rec();
  let hit=false;for(let i=0;i<8;i++){const r=await G.rt.request('rpc',{action:'read',payload:null},true);if(r.status===429){hit=true;break;}assert.equal(r.status,200);}assert(hit);
  await A.deposit(7);const op=A.row().cloudOp;
  check('known 429 leaves immutable canonical paid intent and blocks more deposits',()=>{assert.equal(A.row().cloudPhase,'quota');assert.equal(A.saved().chars[0].money,13);assert(A.document.querySelector('[data-a="partyDeposit"]').disabled);});
  await C.rec();await A.sync();
  check('explicit reconcile resumes exact denied op, never double debit',()=>{assert.equal(A.row().cloudPhase,'submitted');assert.deepEqual(A.row().cloudOp,op);assert.equal(A.saved().chars[0].money,13);});
 });
 // Test-only overflow initial treasury, same actual configured handler/HTTP,
 // proves actual terminal refused outcome and existing source refund.
 await scenario(async C=>{
  const G=await C.make(0),A=await C.make(1);const initial=Number.MAX_SAFE_INTEGER-1;
  await C.rec();await G.sync();await C.rec();await A.sync();await C.rec();await A.deposit(7);
  assert.equal(A.saved().chars[0].money,13);
  await C.rec();await G.sync();if(G.saved().rooms[0].cloudRuntime.confirmedRevision===0){await C.rec();await G.sync();}
  await C.rec();await A.sync();
  check('actual master rejects overflowing treasury and existing receipt returns money once',()=>{assert.equal(G.saved().rooms[0].party.money,initial);assert.equal(G.saved().rooms[0].party.receipts[0].result.ok,false);assert.equal(A.saved().chars[0].money,20);assert(!A.row());assert.equal(A.saved().partyLocal[0].cloudLastResult.status,'rejected');});
  await C.rec();await A.sync();check('repeated rejected receipt cannot refund twice',()=>assert.equal(A.saved().chars[0].money,20));
 },true);
 // Actual HTTP 409 caused by dropped release at F5. Retry waits for the
 // real holder expiry; controlled clock advances only the test service.
 await scenario(async C=>{
  let G=await C.make(0),A=await C.make(1),B=await C.make(2);
  await C.rec();await G.sync();await C.rec();await A.sync();await B.sync();await C.rec();await A.deposit(7);
  const old=A.row().cloudOp;A.fault.dropRelease=true;await A.close();
  A=await C.make(1,{fastRetry:true});
  check('lost release + F5 automatically reacquires only after real 409 holder expiry',()=>{assert.equal(A.row().cloudPhase,'submitted');assert.deepEqual(A.row().cloudOp,old);assert.equal(A.saved().chars[0].money,13);assert(A.rt.owned());});
  await G.close();await B.close();G=await C.make(0);B=await C.make(2);
  await C.rec();await G.sync();if(G.saved().rooms[0].cloudRuntime.confirmedRevision===0){await C.rec();await G.sync();}
  await C.rec();await A.sync();await B.sync();await C.rec();await B.deposit(5);await C.rec();await G.sync();if(G.saved().rooms[0].cloudRuntime.confirmedRevision===1){await C.rec();await G.sync();}
  await C.rec();await A.sync();await B.sync();const terminal=B.saved().partyLocal[0].cloudLastResult;
  B.fault.dropRelease=true;await B.close();B=await C.make(2,{fastRetry:true});
  check('terminal F5 after dropped release preserves revision 2 and exact receipt',()=>{assert.equal(B.rev(),'2');assert.deepEqual(B.saved().partyLocal[0].cloudLastResult,terminal);assert.equal(B.saved().chars[0].money,15);assert.equal(A.saved().chars[0].money,13);assert.equal(G.saved().rooms[0].party.money,52);assert.equal(G.saved().rooms[0].party.receipts.length,2);});
 });
 console.log('TOTAL '+count+' PASS runtime treasury controlled (not real browser)');
})().catch(e=>{console.error(e);process.exitCode=1;});
