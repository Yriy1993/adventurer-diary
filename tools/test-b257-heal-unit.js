'use strict';
// b257: real wound ledger and game clock; same isolated profile harness as b213.
// Independent persistent fixture, deterministic simulated transport, no live MQTT.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8'),src=read('app7.js');
const clone=x=>JSON.parse(JSON.stringify(x));let checks=0;
function check(n,v){assert.ok(v,n);console.log('PASS '+n);checks++;}
function slice(a,b){let i=src.indexOf(a),j=src.indexOf(b,i+a.length);assert(i>=0&&j>i,a);return src.slice(i,j);}
const roomInfo={code:'TEST1234',roomId:'room1',masterDid:'GM',masterBuild:'213',name:'Кампания',rulesData:null};
function profile(store=new Map(),did='GM',role='host'){
 let fail=false,online=true,sends=[],toasts=[];const document={getElementById:()=>null,addEventListener(){},querySelector:()=>null,querySelectorAll:()=>[]};
 const ctx=vm.createContext({window:{},document,localStorage:{getItem:k=>store.get(k)??null,setItem(k,v){if(fail)throw Error('quota');store.set(k,v);}},console:{warn:console.warn,log:console.log},setTimeout:()=>1,clearTimeout(){},TextEncoder,TextDecoder});
 for(let i=1;i<=5;i++)vm.runInContext(read('data'+i+'.js'),ctx);
 vm.runInContext(read('app1.js'),ctx);const D=ctx.window.SW;
 D.tabs.bag={f:()=>'<div>личный</div>'};D.ic=()=>'';D.render=()=>{};D.mc=()=>{};D.mh=(t,b,f)=>[t,b,f].join('');D.modal=()=>{};D.toast=m=>toasts.push(m);D.SND={play(){}};
 // Load live calculation helpers used by party.js, with actual b190 catalogue.
 new Function('D',slice('  function unitW(it)', '  /* R12b: вещь лежит внутри')+slice('  D.carUsed = function','  /* R75-W2: причина')+slice('  function gravWeight','  /* подпись переноски')+slice('  D.netGearRows=function','  D.netGearTakeWhy=')+'D.sizeName=function(s){return s;};')(D);
 new Function('D',slice('  D.contFilter = function','  /* R69-W6: надетые контейнеры'))(D); D.GRAV_CAPS={m:10,l:6,xl:2};D.ZONES=[];D.findContainersFor=()=>[]; // explicit test adapter for profiles without equipped slot/container UI
 D.net={state:{room:'room1'},online:{state:{active:true,role,code:roomInfo.code,masterDid:'GM',sid:1},campaigns:()=>[roomInfo],selfDid:()=>did,partyConnected:()=>online,partySend(to,m){sends.push([to,clone(m)]);return Promise.resolve(true);},heroChanged(){}}};
 const a4=read('app4.js');new Function('D',a4.slice(a4.indexOf('  D.applyDamage ='),a4.indexOf('  D.dmgBlock =')))(D);D.dyingCheck=()=>{};D.injHealCheck=()=>{};D.load();vm.runInContext(read('party.js'),ctx);
 return {D,store,sends,toasts,fail:x=>fail=x,online:x=>online=x};
}


const H=profile(),D=H.D,c=D.norm(D.mk());c.id='wound257';c.locked=true;D.S.chars=[c];D.ui.id=c.id;D.ui.v='editor';
const w=D.clockTest.newClock(1,'12:00');c.gameClock=w;
D.woundSet257(c,'res',1,null);let unknown=clone(c.woundAgeRef.rows[0]);
check('no authoritative time leaves explicit new wound unknown',unknown.at===null&&unknown.clockId==='');
w.elapsed=20;D.woundSet257(c,'res',2,D.woundClock257(c));let fresh=clone(c.woundAgeRef.rows[1]);
check('new wound has authoritative game timestamp, not old wound',fresh.at===20&&fresh.clockId===w.id&&JSON.stringify(c.woundAgeRef.rows[0])===JSON.stringify(unknown));
w.elapsed=80;check('golden hour exactly 60 minutes allowed',D.magicHealReason251(c,'healing')==='');
w.elapsed=81;check('61 minutes not allowed, legacy still unknown',D.magicHealReason251(c,'healing')==='unknownAge');
D.woundSet257(c,'res',3,D.woundClock257(c));check('raise heals only current eligible wound',D.magicHealApply(c,'healing',2)===1&&c.res.wo===2&&JSON.stringify(c.woundAgeRef.rows)===JSON.stringify([unknown,fresh]));
D.woundSet257(c,'res',1,D.woundClock257(c));check('unspecified decrease conservatively preserves unknown and oldest',JSON.stringify(c.woundAgeRef.rows)===JSON.stringify([unknown]));
let e={wo:0};D.woundSet257(e,'wo',1,D.woundStamp257(w));const stat=clone(e.woundAgeRef.rows[0]);check('statblock uses same ledger and exact timestamp',stat.at===81&&stat.clockId===w.id);
w.elapsed=142;check('expired statblock does not heal',D.statWoundReason257(e,w,'healing')==='oldWounds'&&D.statWoundHeal257(e,w,'healing',2)===false&&e.wo===1);
D.woundSet257(e,'wo',2,w);check('fresh statblock wound heals only itself',D.statWoundHeal257(e,w,'healing',2)===1&&JSON.stringify(e.woundAgeRef.rows)===JSON.stringify([stat]));
D.woundSet257(e,'wo',2,null);check('manual binding rejects future age',!D.statWoundBind257(e,w,1,w.elapsed+1));check('manual binding dates only chosen unknown row',D.statWoundBind257(e,w,1,1)&&e.woundAgeRef.rows[1].at===141&&JSON.stringify(e.woundAgeRef.rows[0])===JSON.stringify(stat));
let s={wounds:0};D.woundSet257(s,'wounds',1,{id:w.id,elapsed:143});check('authoritative received stamp can be ahead of local snapshot, no fabricated local age',s.woundAgeRef.rows[0].at===143&&D.restTest.age(s.woundAgeRef.rows[0],w)===null);w.elapsed=143;check('same timestamp resolves when clock catches up',D.restTest.age(s.woundAgeRef.rows[0],w)===0);
let refs=clone(c.woundAgeRef);D.save();D.load();check('F5 roundtrip retains exact wound identities, including null',JSON.stringify(D.get(c.id).woundAgeRef)===JSON.stringify(refs));
console.log(checks+' b257 wound checks passed');
