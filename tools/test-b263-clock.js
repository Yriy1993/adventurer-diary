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



const H=profile(),D=H.D,c=D.norm(D.mk());c.id='clock263';c.locked=true;c.combat.active=true;D.S.chars=[c];D.ui.id=c.id;D.ui.v='editor';
const w=D.clockTest.newClock(1,'23:00');delete w.seconds;delete w.offsetSecond;w.elapsed=59;c.gameClock=w;
c.res.wo=2;c.woundAgeRef={v:1,rows:[{id:'known',clockId:w.id,at:0},{id:'unknown',clockId:'',at:null}],attempts:[]};
c.res.effects=[{id:'old',name:'Old timer',remain:0,gameTime:{clockId:w.id,ends:60,cost:0,period:0}},{id:'partial',name:'Precise timer',remain:0,gameTime:{clockId:w.id,ends:60,seconds:6,cost:0,period:0}}];
check('old save without second fields preserved, display initializes to zero seconds',D.clockTest.valid(w)&&D.clockTest.date(w)==='День 1 · 23:59:00');
for(let i=1;i<=9;i++)check('solo completed round '+i,D.clockSoloRound263(c)&&w.elapsed===59&&w.seconds===i*6);
check('59:54 eligible, unknown remains unknown',D.magicHealEligible(c,'healing')&&D.statWoundRows257({wo:2,woundAgeRef:c.woundAgeRef},w)[1].age===null&&D.clockTest.date(w)==='День 1 · 23:59:54');
check('60:00 eligible, day rolled over; old timer expires only at boundary',D.clockSoloRound263(c)&&D.clockTest.date(w)==='День 2 · 00:00:00'&&D.magicHealEligible(c,'healing')&&!c.res.effects.some(e=>e.id==='old')&&c.res.effects.some(e=>e.id==='partial'));
check('60:06 no longer eligible, precise timer now expires',D.clockSoloRound263(c)&&D.clockTest.date(w)==='День 2 · 00:00:06'&&!D.magicHealEligible(c,'healing')&&!c.res.effects.some(e=>e.id==='partial'));
check('unknown wound remains unknown',c.woundAgeRef.rows.find(x=>x.id==='unknown').at===null);
D.woundSet257(c,'res',3,D.woundStamp257(w));check('new wound keeps second precision',c.woundAgeRef.rows.at(-1).seconds===6&&D.magicHealEligible(c,'healing'));
check('healing selects only new wound, old and unknown survive',D.magicHealApply(c,'healing',1)===1&&c.woundAgeRef.rows.map(x=>x.id).join(',')==='known,unknown');
check('manual long timer stamped at fractional start',D.gameClockTrack(c,'disguise',0,true)&&c.res.effects.find(e=>e.powerId==='disguise').gameTime.seconds===6);
const before=clone(c.res.effects);check('manual correction sets full calendar without elapsed/effect change',D.gameClockLocal(c,{type:'clockDisplay',expected:w.rev,day:4,time:'08:15:27'})&&D.clockTest.date(c.gameClock)==='День 4 · 08:15:27'&&c.gameClock.elapsed===60&&c.gameClock.seconds===6&&JSON.stringify(c.res.effects)===JSON.stringify(before));
const f=D.clockTest.forecast(c.gameClock,5,null,null,c);check('manual minutes preserve seconds',D.gameClockLocal(c,{type:'clockAdvance',expected:c.gameClock.rev,delta:5,stamp:f.stamp})&&D.clockTest.date(c.gameClock)==='День 4 · 08:20:27'&&c.gameClock.seconds===6);
D.save();D.load();const loaded=D.get('clock263');check('saved precise time and unknown age retained after reload',D.clockTest.date(loaded.gameClock)==='День 4 · 08:20:27'&&loaded.woundAgeRef.rows[1].at===null);
const r={id:'host263',players:[],npcs:[]};D.S.rooms=[r];D.partyInit(r);r.party.clock=D.clockTest.newClock(1,'10:59:54');
check('campaign round clock increments once for same durable receipt',D.clockRound263(r,'round:epoch263:1')&&!D.clockRound263(r,'round:epoch263:1')&&D.clockTest.date(r.party.clock)==='День 1 · 11:00:00');
check('no time change without initialized calendar',!D.clockRound263({id:'missing263'},'round:missing263:1'));
check('snapshot validates optional seconds and rejects malformed values',D.woundStampValid257({id:'clock',elapsed:1,seconds:59})&&!D.woundStampValid257({id:'clock',elapsed:1,seconds:60})&&!D.clockTest.valid(Object.assign({},loaded.gameClock,{seconds:-1})));
console.log(checks+' b263 clock unit checks passed');
