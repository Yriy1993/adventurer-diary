'use strict';
// Controlled VM/DOM and Web Locks double; no claim of actual browser locking.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {parseHTML}=require('linkedom'),{webcrypto}=require('node:crypto');
const {start,facade,rawMatches}=require('../cloud/runtime-boundary.js');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const scopes=[0,1,2].map(i=>({providerId:'yandex',accountRef:'account-a',campaignId:'fixture-07b-demo',actorId:'actor-'+i}));
const profiles=scopes.map((scope,i)=>({mode:'synthetic-loopback-07c1',namespace:'demo07c1:'+scope.campaignId+':'+scope.actorId,role:i===0?'gm':'player',scope,epoch:'epoch-1',did:i===0?'fixture-07b-gm':'fixture-07b-did-'+i,heroId:i===0?null:'fixture-07b-hero-'+i,masterDid:'fixture-07b-gm',code:'DEMO07C1',domain:'treasury',propertyAccess:'steward',seedStock:false,seedRequest:false,initialMoney:40,csrf:'x'.repeat(40),expiresIn:600,members:[1,2].map(j=>({did:'fixture-07b-did-'+j,heroId:'fixture-07b-hero-'+j,...(i===0?{actorId:'actor-'+j}:{})}))}));
const globalStorage=new Map([['swdeluxe.v17','REAL-SAVE-SENTINEL'],['swdeluxe.v6','REAL-LEGACY-SENTINEL'],['sw.net.session','REAL-NET-SENTINEL']]);
const touches=[],locks=new Set(),holders=new Map();let seq=0,now=1,checks=0;
const check=(name,f)=>{f();checks++;console.log('PASS '+name);};
function browser(i,opts={}){
 const {document,Event}=parseHTML(read('index.html'));const timers=new Map(),events={},p=profiles[i],calls=[],reloaded=[];const storage={getItem:k=>{touches.push(['get',k]);return globalStorage.get(k)??null;},setItem:(k,v)=>{touches.push(['set',k]);globalStorage.set(k,String(v));},removeItem:k=>{touches.push(['remove',k]);globalStorage.delete(k);}};
 const nav={onLine:true,mediaDevices:null,clipboard:{writeText:async()=>{}},userAgent:'controlled VM',locks:{request(name,o,cb){assert.deepEqual(o,{mode:'exclusive',ifAvailable:true});if(locks.has(name))return Promise.resolve(cb(null));locks.add(name);return Promise.resolve(cb({name})).finally(()=>locks.delete(name));}}};
 const w={document,localStorage:storage,sessionStorage:storage,location:{protocol:'http:',hostname:'127.0.0.1',pathname:'/demo/app',hash:'',search:'',origin:'http://127.0.0.1:12345',href:'http://127.0.0.1:12345/demo/app',reload(){reloaded.push('reload')},assign(v){reloaded.push(v)}},isSecureContext:true,navigator:nav,performance:{now:()=>now},crypto:webcrypto,SW_BUILD:'281',scrollTo(){},scrollY:0,innerWidth:390,matchMedia:()=>({matches:false,addEventListener(){}}),
  addEventListener:(k,fn)=>(events[k]??=[]).push(fn),setTimeout:(fn,ms)=>{timers.set(++seq,{fn,ms});return seq;},clearTimeout:id=>timers.delete(id),
  fetch:async(url,opt)=>{const a=url.split('/').at(-1),headers=opt.headers;calls.push(a);let status=200,data={};if(a==='session'){data=p;if(opts.badSession)status=401;}else if(a==='claim'){const next=opts.claimScript?.shift();if(next&&next.status!==200){status=next.status;data=next.data;}else if(holders.has(i)){status=409;data={error:'writer_occupied',retryAfter:15};}else{const h='holder-'+String(++seq).padStart(40,'0');holders.set(i,h);data={holder:h,expiresIn:15};}}else if(a==='release'){if(headers['X-Demo-Holder']===holders.get(i))holders.delete(i);data={released:true};}else if(a==='renew'){if(headers['X-Demo-Holder']!==holders.get(i))status=409;data={expiresIn:15};}else status=404;return new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json',...(data.retryAfter?{'Retry-After':String(data.retryAfter)}:{})}});}
 };
 if(opts.noLocks)delete nav.locks;
 if(opts.wrongOrigin)w.location.hostname='localhost';
 const c={window:w,document,navigator:nav,location:w.location,history:{replaceState(){}},TextEncoder,TextDecoder,console:{warn(){},log(){},error(){}},URL,Event,btoa,atob,crypto:webcrypto,
  setTimeout:w.setTimeout,clearTimeout:w.clearTimeout,setInterval:()=>++seq,clearInterval(){},requestAnimationFrame:w.setTimeout,cancelAnimationFrame:w.clearTimeout,
  fetch:()=>{throw Error('legacy network forbidden')},WebSocket:function(){throw Error('legacy MQTT forbidden')},getComputedStyle:()=>({getPropertyValue:()=>''})};
 Object.defineProperties(c,{localStorage:{get:()=>w.localStorage},sessionStorage:{get:()=>w.sessionStorage}});const ctx=vm.createContext(c);
 function load(f){vm.runInContext(read(f),ctx,{filename:f});}
 return {w,ctx,document,load,timers,events,calls,reloaded,fire(k,e={}){for(const fn of events[k]||[])fn(e);},async open(){return start(w);},async boot(){const r=await start(w);for(const f of ['data1.js','data2.js','data3.js','data4.js','data5.js','app1.js','app2.js','app3.js','app4.js','app5.js','cloud-connect.js','app6.js','app7.js','ui-layout-editor.js','ui-dock.js','ui-create.js','pako.min.js','jsQR.min.js','campaign-public.js','net.js','party.js'])load(f);await r.mount(w.SW);return {r,D:w.SW};}};
}
(async()=>{
 for(const option of ['badSession','wrongOrigin','noLocks']){
  const before=touches.length;await assert.rejects(browser(1,{[option]:true}).open());check(option+' blocks before any storage access',()=>assert.equal(touches.length,before));
 }
 const one=browser(1),{r,D}=await one.boot();
 check('actual app startup binds synthetic hero only and seeds canonical namespaced save',()=>{assert.equal(D.S.chars.length,1);assert.equal(D.S.chars[0].id,profiles[1].heroId);assert.equal(D.S.chars[0].money,20);assert(rawMatches(D.S,profiles[1]));assert.equal(D.net,undefined);assert(one.document.getElementById('demo-stop'));});
 const key=profiles[1].namespace+':local:swdeluxe.v17',saved=globalStorage.get(key);assert(saved);
 check('canonical save and direct writes refused outside mutation gate',()=>{D.S.chars[0].money=999;assert.equal(D.save(),false);assert.throws(()=>one.w.localStorage.setItem(D.KEY,JSON.stringify(D.S)));assert.throws(()=>one.w.localStorage.removeItem(D.KEY));assert.throws(()=>one.w.localStorage.clear());assert.equal(globalStorage.get(key),saved);});
 const second=browser(1);const before=touches.length;await assert.rejects(second.open());check('second tab lock denied before storage load/mutation',()=>assert.equal(touches.length,before));
 const p2=browser(2),two=await p2.boot(),gm=browser(0),master=await gm.boot();
 check('independent player and GM profiles hold separate locks and synthetic state',()=>{assert(two.r.owned()&&master.r.owned());assert.equal(two.D.S.chars[0].money,20);assert.equal(master.D.S.chars.length,0);assert.equal(master.D.S.rooms[0].id,profiles[0].scope.campaignId);});
 one.fire('pagehide');await Promise.resolve();await Promise.resolve();
 check('pagehide fences prior owner before releasing lock',()=>{assert(!r.owned());assert.throws(()=>one.w.localStorage.getItem(D.KEY));assert.equal(D.save(),false);});
 const reload=browser(1),again=await reload.boot();
 check('reload restores existing canonical save; stale document cannot mutate',()=>{assert.equal(again.D.S.chars[0].money,20);assert.equal(globalStorage.get(key),saved);assert.throws(()=>one.w.localStorage.setItem(D.KEY,'bad'));});
 reload.fire('pageshow',{persisted:true});check('bfcache restored document stays fenced',()=>assert(!again.r.owned()));
 now+=16000;check('expired owner cannot save even before heartbeat callback',()=>{assert(!two.r.owned());assert.equal(two.D.save(),false);assert.throws(()=>p2.w.localStorage.setItem('test','bad'));});
 p2.fire('offline');gm.fire('pagehide');
 check('no actual legacy key read/write/delete across boot, reload or fencing',()=>{assert(touches.every(x=>x[1].startsWith('demo07c1:')));assert.equal(globalStorage.get('swdeluxe.v17'),'REAL-SAVE-SENTINEL');assert.equal(globalStorage.get('swdeluxe.v6'),'REAL-LEGACY-SENTINEL');assert.equal(globalStorage.get('sw.net.session'),'REAL-NET-SENTINEL');});
 // Controlled retry scheduling: no real lock/browser claim.
 const tick=()=>new Promise(r=>setImmediate(r));
 async function waitForTimer(B){for(let i=0;i<30;i++){await tick();const entry=[...B.timers].find(([k,v])=>v.ms!==5000&&v.ms!==10000&&v.ms!==3000);if(entry)return entry;}throw Error('retry timer missing');}
 const occ={status:409,data:{error:'writer_occupied',retryAfter:15}};
 const R=browser(1,{claimScript:[occ,{status:200}]});const prior=touches.length,promise=R.open();
 const [timerId,timer]=await waitForTimer(R);
 check('precise old holder 409 waits known duration without any mutable storage',()=>{assert(timer.ms>=15100&&timer.ms<=15250);assert.equal(touches.length,prior);assert(R.document.getElementById('bm').textContent.includes('15 с'));});
 const denied=browser(1);await assert.rejects(denied.open());check('second tab still fenced during recovery wait',()=>{assert.equal(denied.calls.filter(x=>x==='claim').length,0);assert.equal(touches.length,prior);});
 R.timers.delete(timerId);now+=timer.ms;timer.fn();const rt=await promise;assert(rt.owned());R.fire('pagehide');await tick();
 check('only confirmed expiry retry acquires writer once',()=>assert.equal(R.calls.filter(x=>x==='claim').length,2));
 const W=browser(1,{claimScript:Array(8).fill({status:409,data:{error:'writer_occupied'}})});const wp=W.open().then(()=>false,()=>true);
 for(let i=0;i<4;i++){const [key,v]=await waitForTimer(W);W.timers.delete(key);now+=v.ms;v.fn();}
 assert(await wp);check('unknown lease duration bounded backoff: maximum five claims then explicit button',()=>{assert.equal(W.calls.filter(x=>x==='claim').length,5);assert(W.document.getElementById('demo-retry'));});
 for(const [status,error] of [[429,'quota'],[401,'session_revoked'],[409,'writer_expired']]){
  const X=browser(1,{claimScript:[{status,data:{error}}]});await assert.rejects(X.open());check('no automatic retry for '+error,()=>assert.equal(X.calls.filter(x=>x==='claim').length,1));
 }
 const X=browser(1,{claimScript:[occ,{status:200}]});const xp=X.open().then(()=>false,()=>true);await waitForTimer(X);X.fire('offline');assert(await xp);await tick();
 check('offline aborts queued retry and online triggers fresh bootstrap, not stale mutation',()=>{assert.equal(X.calls.filter(x=>x==='claim').length,1);X.fire('online');assert.deepEqual(X.reloaded,['reload']);});
 console.log(checks+' PASS 07C1a controlled runtime (not browser)');
})().catch(e=>{console.error(e);process.exitCode=1;});
