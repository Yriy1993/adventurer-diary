'use strict';
// b215 mockup 3: real shared-property state and presentation.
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


const {D}=profile(),t=D.partyTest,r={id:'room1',name:'Кампания',players:[{did:'P1',heroId:'h1',heroName:'Игрок',build:215,heroRights:{gear:true}}],rulesData:{rules:clone(D.S.rules),states:{},sig:D.rulesSig()}};D.S.rooms=[r];D.partyInit(r);
const R=()=>D.S.rooms[0],P=()=>R().party,view=()=>t.view(R(),'@master',[],0);let i=0;
const host=(type,o={})=>t.hostCommand(R(),'@master',{id:'p215-'+(++i),type,...o});
check('initial shared chest is visible',P().storages.some(s=>s.id==='chest'));
check('actual catalogue item and second storage can be added',host('add',{kind:'item',qty:2,bundle:t.makeBundle('dagger',2),storage:'chest'}).ok&&!!t.makeStorage(R(),P(),t.makeBundle('trunk',1),null,40,false));
let st=P().storages.find(s=>s.id!=='chest'),v=view(),html=t.board(v,null,R(),true);
check('overview has treasury, storage tiles and no open item controls',html.includes('Общая казна')&&html.includes('party-store-grid215')&&html.includes('party-store-card215')&&!html.includes('party-item-actions'));
check('tiles show physical place and independent capacity',html.includes('Текущее место / поле')&&html.includes('party-capacity215')&&html.includes('party-cap-meter215'));
const key=JSON.stringify(['host',R().id,'']);t.storageFocus215(key,'chest');html=t.board(v,null,R(),true);
check('one focused screen, no second store and no treasury',html.includes('party-storage-screen215')&&html.includes('← Все хранилища')&&!html.includes('Общая казна')&&!html.includes('inventory-party-store-'+st.id));
check('item row has damage/text weight, description and existing grant/move',html.includes('party-item-name')&&html.includes('Сила+d4')&&html.includes('кг')&&html.includes('Описание')&&html.includes('partyGrant')&&html.includes('partyStockMove'));
check('master actions and journal not lost',html.includes('partyMasterAdd')&&html.includes('partyDestroyAsk')&&html.includes('partySetKg')&&html.includes('party-log'));
check('item details rendered inline, no changes to bundle',t.storageDescription215(P().storages[0].items[0].bundle).includes('Кинжал')&&html.includes('party-item-detail215'));
D.ui.partyQueries215={[key+'|chest']:'НЕТ СОВПАДЕНИЯ'};html=t.board(v,null,R(),true);
check('search persists within one selected store and hides nonmatches',html.includes('value="НЕТ СОВПАДЕНИЯ"')&&html.includes('class="eqrow party-item" hidden')&&t.storageSearch215(' КИНЖАЛ ','Кинжал'));
t.storageFocus215(key,st.id);html=t.board(v,null,R(),true);
check('switching stores clears old open state and filters independently',!D.ui.partyStores[key+'|chest']&&html.includes('inventory-party-store-'+st.id)&&!html.includes('НЕТ СОВПАДЕНИЯ'));
t.storageFocus215(key,null);html=t.board(v,null,R(),true);
check('back restores tile overview and treasury',html.includes('Общая казна')&&!html.includes('party-storage-screen215'));
let unavailable=clone(v);unavailable.storages[0].accessible=false;unavailable.storages[0].items=[];
let guest=D.norm(D.mk());guest.id='h1';guest.locked=true;D.S.chars=[guest];
let gkey=JSON.stringify(['sheet',R().id,guest.id]);t.storageFocus215(gkey,'chest');html=t.board(unavailable,guest,R(),false);
check('inaccessible view does not pretend empty, show items or offer withdrawal',html.includes('Содержимое недоступно')&&!html.includes('Хранилище пусто')&&!html.includes('partyWithdraw')&&!html.includes('Кинжал'));
check('site ownership and NPC access guard remain visible-data-only',!t.storageAccess215(v,{kind:'site',accessible:true,owner:{hero:'other',did:'npc:other'}},guest,false,true));
const before=JSON.stringify(P());t.board(v,null,R(),true);check('render and navigation do not mutate stock or ledger',before===JSON.stringify(P()));
console.log(checks+' b215 property UI checks passed');
