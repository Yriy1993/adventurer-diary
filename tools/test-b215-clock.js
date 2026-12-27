'use strict';
// b215 mockup 2: real clock state and UI renderer; test adapters from b210.
// Independent persistent fixture, deterministic simulated transport, no live MQTT.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8'),src=read('app7.js');
const clone=x=>JSON.parse(JSON.stringify(x));let checks=0;
function check(n,v){assert.ok(v,n);console.log('PASS '+n);checks++;}
function slice(a,b){let i=src.indexOf(a),j=src.indexOf(b,i+a.length);assert(i>=0&&j>i,a);return src.slice(i,j);}
const roomInfo={code:'TEST1234',roomId:'room1',masterDid:'GM',masterBuild:'210',name:'Кампания',rulesData:null};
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
 D.load();vm.runInContext(read('party.js'),ctx);
 return {D,store,sends,toasts,fail:x=>fail=x,online:x=>online=x};
}


const {D}=profile(),c=D.norm(D.mk());c.id='clock-ui';c.name='Проверка';c.locked=true;D.S.chars=[c];D.ui.id=c.id;D.ui.v='editor';
const C=()=>D.get(c.id),w=()=>C().gameClock,t=D.clockTest;
check('pre-init overlay shows only date initialization',t.panel(C(),null,false,true).includes('overlay-clock-day')&&!t.panel(C(),null,false,true).includes('data-clock-draft="range"'));
check('local clock begins at midnight boundary',D.gameClockLocal(C(),{type:'clockInit',day:2,time:'23:55'}));
check('hours and minutes exact, above slider range allowed',t.draftMinutes('9','17')===557&&t.draftMinutes('0','1')===1);
check('invalid/zero/fractional intervals rejected',t.draftMinutes('0','0')===null&&t.draftMinutes('1','60')===null&&t.draftMinutes('1.5','0')===null&&t.draftMinutes('','5')===null&&t.draftMinutes('-1','5')===null&&t.draftMinutes('9007199254740991','1')===null);
check('known timer can be previewed',D.gameClockTrack(C(),'disguise',0,true));
let serialized=JSON.stringify(C());
let preview=t.draftPreview({w:w(),c:C(),master:false},10);
check('draft shows next day and actual named effect',preview.includes('День 3 · 00:05')&&preview.includes('Маска'));
check('preview does not mutate live clock or effects',JSON.stringify(C())===serialized);
let panel=t.panel(C(),null,false,true);
check('overlay IDs scoped separately from camp',panel.includes('id="overlay-clock-range"')&&panel.includes('id="overlay-clock-delta"')&&!panel.includes('id="local-clock-day"'));
check('slider and separate exact fields, preview on same view',panel.includes('max="480"')&&panel.includes('data-clock-draft="hours"')&&panel.includes('data-clock-draft="minutes"')&&panel.includes('data-clock-preview'));
check('quick advance buttons keep original handler and 8h preset',panel.includes('data-a="clockAdvanceAsk" data-id="480"'));
check('display-only correction stays explicit',panel.includes('Исправить отображаемую дату (без эффектов)'));
check('existing timers are visible but no duplicate external-action controls',panel.includes('Длительные эффекты')&&!panel.includes('data-a="clockTrack"')&&!panel.includes('data-a="effextend"'));
const r={id:'room1',name:'Кампания',players:[{did:'P1',heroId:'h1',heroName:'Игрок',build:210,heroRights:{gear:true}}],rulesData:{rules:clone(D.S.rules),states:{},sig:D.rulesSig()}};D.S.rooms=[r];D.partyInit(r);
const host=(type,o={})=>D.partyTest.hostCommand(D.S.rooms[0],'@master',{id:'clock-ui-'+type,type,...o});
check('master initial clock and existing confirmation config',host('clockInit',{day:1,time:'08:00'}).ok&&host('clockPrefs',{expected:0,confirm:true,threshold:120}).ok);
D.ui.clockMasterRoom='room1';let rr=D.S.rooms[0],q={w:rr.party.clock,p:rr.party,r:rr,master:true};
check('master preview indicates consent only at threshold',t.draftPreview(q,119).includes('не требуется')&&t.draftPreview(q,120).includes('Потребуется согласие участников: 1'));
check('master preview flags absent current player report',t.draftPreview(q,120).includes('Ожидаем сведения: Игрок'));
panel=t.panel(null,null,true);
check('master panel retains settings and manual inputs',panel.includes('gm-clock-confirm')&&panel.includes('gm-clock-threshold')&&panel.includes('gm-clock-range'));
let f=t.forecast(q.w,120,q.p,q.r);check('pending proposal disallows slider and retains vote commit/cancel',host('clockAdvance',{expected:q.w.rev,delta:120,stamp:f.stamp}).ok&&(panel=t.panel(null,null,true)).includes('Промотка сейчас недоступна')&&panel.includes('data-a="clockCommit"')&&panel.includes('data-a="clockCancel"'));
roomInfo.rulesData=r.rulesData;
const G=profile(new Map(),'P1','guest'),gd=G.D,gh=gd.norm(gd.mk());gh.id='h1';gh.name='Игрок';gh.locked=true;gh.campaign={key:gd.campaignKey(roomInfo),name:'Кампания',rev:1,data:clone(roomInfo.rulesData)};gd.S.chars=[gh];gd.ui.id=gh.id;gd.save();
gd.partyGuestMessage(roomInfo,clone(D.partyTest.view(D.S.rooms[0],'P1',[],0)));
let guestPanel=gd.clockTest.panel(gd.get(gh.id),null,false,true);
check('guest overlay shows existing vote, never master range or settings',guestPanel.includes('data-a="clockVote"')&&guestPanel.includes('Согласен')&&guestPanel.includes('Отказ')&&!guestPanel.includes('data-clock-draft')&&!guestPanel.includes('gm-clock-confirm')&&!guestPanel.includes('data-a="clockCommit"'));
let modal='',v=gd.ui.v;gd.modal=x=>{modal=x;};gd.ui.returnSheet={id:gh.id};gd.ui.id=null;gd.act.globalClock();
check('guest clock opens over other views without changing hero or tab',modal.includes('Игровое время')&&modal.includes('data-a="clockVote"')&&gd.ui.id===null&&gd.ui.v===v);
console.log(checks+' b215 clock UI checks passed');
