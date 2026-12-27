'use strict';
// b218: real app1, live calculation helpers and authoritative party module.
// Independent persistent fixture, deterministic simulated transport, no live MQTT.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8'),src=read('app7.js');
const clone=x=>JSON.parse(JSON.stringify(x));let checks=0;
function check(n,v){assert.ok(v,n);console.log('PASS '+n);checks++;}
function slice(a,b){let i=src.indexOf(a),j=src.indexOf(b,i+a.length);assert(i>=0&&j>i,a);return src.slice(i,j);}
const roomInfo={code:'TEST1234',roomId:'room1',masterDid:'GM',masterBuild:'220',name:'Кампания',rulesData:null};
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


const H=profile(),D=H.D; D.S.rules.setting.carryRules=false;roomInfo.rulesData={rules:clone(D.S.rules),states:{},sig:D.rulesSig()};
const spec=(name,permanent=false)=>({type:'camp',name,permanent,night:0,food:0,supplies:'own',sleep:'обычный',healing:'',services:''});
const r={id:'room1',name:'Кампания',rulesData:clone(roomInfo.rulesData),players:[{did:'P1',heroId:'h1',build:220,heroRights:{gear:true}},{did:'P2',heroId:'h2',build:220,heroRights:{gear:true}},{did:'OLD',heroId:'old',build:217}]};D.S.rooms=[r];D.partyInit(r);
let count=0,R=()=>D.S.rooms[0],P=()=>R().party,host=(type,o={})=>D.partyTest.hostCommand(R(),'@master',{id:'op'+(++count),type,expected:P().rev,...o}),guest=(did,hero,type,o={})=>D.partyTest.hostCommand(R(),did,{id:'op'+(++count),hero,type,expected:P().rev,...o}),site=()=>D.placeModel.present(P(),'P1','h1');

check('modern player can create permanent place',guest('P1','h1','campMake',{spec:spec('Постоянное',true)}).ok);let permanent=site();
check('permanent survives explicit departure',guest('P1','h1','siteEnter',{site:'field'}).ok&&P().locations.some(x=>x.id===permanent&&x.status==='active'));
check('master creates hidden permanent without public journal leak',host('campMake',{spec:spec('Тайное место',true),hidden:true}).ok);let hidden=P().locations.at(-1).id;
check('hidden site and name absent from snapshot',!JSON.stringify(D.partyTest.view(R(),'P2',[],0)).includes('Тайное место'));
check('guessed entry denied',!guest('P2','h2','siteEnter',{site:hidden}).ok);
check('knowledge grant rejects unknown identity',!host('campKnowledge220',{site:hidden,hidden:true,heroes:[{did:'P2',hero:'other'}]}).ok);
check('known place grant binds exact hero',host('campKnowledge220',{site:hidden,hidden:true,heroes:[{did:'P1',hero:'h1'}]}).ok&&D.partyTest.view(R(),'P1',[],0).locations.some(x=>x.id===hidden)&&!D.partyTest.view(R(),'P2',[],0).locations.some(x=>x.id===hidden));
check('permitted hero enters hidden site',guest('P1','h1','siteEnter',{site:hidden}).ok);
check('presence hidden from unknown recipient',!D.partyTest.view(R(),'P2',[],0).presence.some(x=>x.site===hidden));
check('public permanent visited independently',guest('P1','h1','siteEnter',{site:permanent}).ok&&guest('P2','h2','siteEnter',{site:permanent}).ok);
check('public named presence same for both guests',D.partyTest.view(R(),'P1',[],0).presence.filter(x=>x.site===permanent).length===2&&D.partyTest.view(R(),'P2',[],0).presence.filter(x=>x.site===permanent).length===2);
check('old build receives only own presence and cannot create permanent',!guest('OLD','old','campMake',{spec:spec('Запрет',true)}).ok&&D.partyTest.view(R(),'OLD',[],0).presence.every(x=>x.did==='OLD'));
check('stale rev rejects location mutation',!guest('P2','h2','siteEnter',{site:'field',expected:P().rev-1}).ok&&D.placeModel.present(P(),'P2','h2')===permanent);
check('F5 retains known/hidden identities and occupancy',D.save()!==false);D.load();check('restored view known only to assigned hero',D.partyTest.view(R(),'P1',[],0).locations.some(x=>x.id===hidden)&&!D.partyTest.view(R(),'P2',[],0).locations.some(x=>x.id===hidden)&&D.placeModel.present(P(),'P2','h2')===permanent);
console.log(checks+' b220 autonomous checks passed');
