'use strict';
// b218: real app1, live calculation helpers and authoritative party module.
// Independent persistent fixture, deterministic simulated transport, no live MQTT.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8'),src=read('app7.js');
const clone=x=>JSON.parse(JSON.stringify(x));let checks=0;
function check(n,v){assert.ok(v,n);console.log('PASS '+n);checks++;}
function slice(a,b){let i=src.indexOf(a),j=src.indexOf(b,i+a.length);assert(i>=0&&j>i,a);return src.slice(i,j);}
const roomInfo={code:'TEST1234',roomId:'room1',masterDid:'GM',masterBuild:'218',name:'Кампания',rulesData:null};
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
const r={id:'room1',name:'Кампания',rulesData:clone(roomInfo.rulesData),players:[{did:'P1',heroId:'h1',build:218,heroRights:{gear:true}},{did:'P2',heroId:'h2',build:218,heroRights:{gear:true}},{did:'OLD',heroId:'old',build:217}]};D.S.rooms=[r];D.partyInit(r);
let count=0,R=()=>D.S.rooms[0],P=()=>R().party,host=(type,o={})=>D.partyTest.hostCommand(R(),'@master',{id:'op'+(++count),type,expected:P().rev,...o}),guest=(did,hero,type,o={})=>D.partyTest.hostCommand(R(),did,{id:'op'+(++count),hero,type,expected:P().rev,...o}),site=()=>D.placeModel.present(P(),'P1','h1');
check('guest creates temporary camp only for self',guest('P1','h1','campMake',{spec:spec('Общий лагерь')}).ok&&site()!=='field'&&D.placeModel.present(P(),'P2','h2')==='field');let camp=site();
check('other guest sees and enters same exact camp',D.partyTest.view(R(),'P2',[],0).locations.some(z=>z.id===camp)&&guest('P2','h2','siteEnter',{site:camp}).ok);
check('master cannot close occupied camp',!host('campClose',{site:camp}).ok);
check('one leaves without ejecting other',guest('P1','h1','siteEnter',{site:'field'}).ok&&P().locations.find(z=>z.id===camp).status==='active'&&D.placeModel.present(P(),'P2','h2')===camp);
check('last leaves empty temporary camp and it closes',guest('P2','h2','siteEnter',{site:'field'}).ok&&P().locations.find(z=>z.id===camp).status==='packed'&&!guest('P1','h1','siteEnter',{site:camp}).ok);
check('master creates permanent camp and participants can return',host('campMake',{spec:spec('Постоянное',true)}).ok);let permanent=P().locations.at(-1).id;check('permanent survives explicit departure',guest('P1','h1','siteEnter',{site:permanent}).ok&&guest('P1','h1','siteEnter',{site:'field'}).ok&&P().locations.find(z=>z.id===permanent).status==='active');
check('new temporary camp holds actual property',guest('P1','h1','campMake',{spec:spec('Вещи')}).ok);camp=site();let b=D.partyTest.makeBundle('dagger',3);b.root.ov={def:{w:0,n:'Клинок'}};
check('personal exact UID left',guest('P1','h1','siteLeave',{site:camp,bundle:b,qty:3}).ok);let st=P().storages.find(s=>s.kind==='site'&&s.site===camp),stId=st.id,item=st.items[0].id;
check('last departure preserves property as recovery place not active camp',guest('P1','h1','siteEnter',{site:'field'}).ok&&P().locations.find(z=>z.id===camp).status==='abandoned'&&P().storages.find(z=>z.id===stId).items[0].bundle.root.uid===b.root.uid);
check('cannot explicitly pack site with property',!host('campClose',{site:camp}).ok);
check('reentry allows recovery but other cannot access private records',guest('P1','h1','siteEnter',{site:camp}).ok&&guest('P2','h2','siteEnter',{site:camp}).ok&&!D.partyTest.view(R(),'P2',[],0).storages.some(s=>s.id===stId));
check('owner reserves recovery using original hold',guest('P1','h1','siteRecover',{storage:stId,item,qty:3,site:camp}).ok&&P().holds[0].bundle.root.uid===b.root.uid);
let hold=P().holds[0];check('cannot move with pending receipt',!guest('P1','h1','siteEnter',{site:'field'}).ok);check('rejected receipt restores exact entry',guest('P1','h1','deliveryAck',{hold:hold.id,received:false}).ok&&P().storages.find(s=>s.id===stId).items[0].bundle.root.uid===b.root.uid);
check('repeated receipt cannot duplicate',guest('P1','h1','deliveryAck',{hold:hold.id,received:false}).ok&&P().storages.find(s=>s.id===stId).items.length===1);
check('fresh communal camp',guest('P1','h1','campMake',{spec:spec('Казна')}).ok);camp=site();
// The starter is abstract in b223. These checks exercise a physical stock record.
P().storages[0].id='physical-stock';
P().starter={enabled:false,kg:20,caps:{xs:null,s:null,m:6,l:2,xl:0}};
check('host physically places shared chest at camp',host('storeLocate',{storage:'physical-stock',site:camp}).ok);
let stack=D.partyTest.makeBundle('dagger',4);stack.root.ov={def:{w:0,n:'Общий изменённый'}};check('master adds existing bundle',host('add',{kind:'item',qty:4,storage:'physical-stock',bundle:stack}).ok);let e=P().storages.find(z=>z.id==='physical-stock').items[0];
let cmd={id:'move-one',type:'campStockMove218',hero:'h1',site:camp,storage:'physical-stock',item:e.id,qty:2,to:'camp218',expected:P().rev};check('atomic split from shared chest to same physical site',D.partyTest.hostCommand(R(),'P1',cmd).ok&&P().storages.find(z=>z.id==='physical-stock').items[0].bundle.root.qty===2&&P().storages.find(z=>z.sharedSite218).items[0].bundle.root.qty===2);
let shared=P().storages.find(z=>z.sharedSite218),sharedId=shared.id,sharedItem=shared.items[0].id,sharedUid=shared.items[0].bundle.root.uid;
check('duplicate committed move id no additional transfer',D.partyTest.hostCommand(R(),'P1',cmd).ok&&P().storages.find(z=>z.sharedSite218).items.length===1&&P().storages.find(z=>z.id==='physical-stock').items[0].bundle.root.qty===2);
check('old client cannot see or withdraw shared site',!D.partyTest.view(R(),'OLD',[],0).storages.some(z=>z.id===sharedId)&&!guest('OLD','old','withdraw',{kind:'item',qty:1,item:sharedItem,storage:sharedId}).ok);
check('outside participant cannot move shared stock',!guest('P2','h2','campStockMove218',{site:camp,storage:sharedId,item:sharedItem,qty:2,to:'physical-stock'}).ok);
check('steward access gate',host('settings',{mode:'steward',steward:'P2',kg:20,caps:{xs:null,s:null,m:6,l:2,xl:0}}).ok&&!guest('P1','h1','campStockMove218',{site:camp,storage:sharedId,item:sharedItem,qty:2,to:'physical-stock'}).ok);
check('nonsteward may request withdrawal via old durable request path',guest('P1','h1','withdraw',{kind:'item',qty:2,item:sharedItem,storage:sharedId}).status==='pending');
let req=P().requests.at(-1);check('master approves same preserved modified UID',host('approve',{request:req.id}).ok&&P().holds.at(-1).bundle.root.uid===sharedUid);hold=P().holds.at(-1);
check('denied receipt restores shared property exactly',guest('P1','h1','deliveryAck',{hold:hold.id,received:false}).ok&&P().storages.find(z=>z.id===sharedId).items[0].bundle.root.uid===sharedUid);
check('steward enters and returns bundle to same physical store',guest('P2','h2','siteEnter',{site:camp}).ok);shared=P().storages.find(z=>z.id===sharedId);check('steward moves exact bundle from camp storage',guest('P2','h2','campStockMove218',{site:camp,storage:sharedId,item:shared.items[0].id,qty:2,to:'physical-stock'}).ok&&P().storages.find(z=>z.id==='physical-stock').items.some(z=>z.bundle.root.uid===sharedUid));
check('F5 retains camp ownership and stock',D.save()!==false);D.load();check('restored permanent and shared balances',P().locations.some(z=>z.id===permanent&&z.permanent)&&P().storages.find(z=>z.id==='physical-stock').items.reduce((n,z)=>n+z.bundle.root.qty,0)===4);

// Two competing distinct commands from the same authoritative revision.
let common=P().storages.find(z=>z.id==='physical-stock'),entry=common.items[0],rev=P().rev;
let raceA={id:'race-A',hero:'h2',type:'campStockMove218',storage:common.id,site:camp,item:entry.id,qty:1,to:'camp218',expected:rev},raceB={...raceA,id:'race-B'};
check('first competing operation commits once',D.partyTest.hostCommand(R(),'P2',raceA).ok);
check('second operation with old revision denied without duplicate',!D.partyTest.hostCommand(R(),'P2',raceB).ok&&P().storages.find(z=>z.sharedSite218&&z.site===camp).items.reduce((a,e)=>a+e.bundle.root.qty,0)===1);
P().locations.push({id:'legacy218',name:'Старое место'},{id:'hidden218',name:'Скрытое',hidden:true,permanent:true});
check('hidden place not disclosed and guessed entry denied',!D.partyTest.view(R(),'P1',[],0).locations.some(z=>z.id==='hidden218')&&!guest('P1','h1','siteEnter',{site:'hidden218'}).ok);
check('legacy place lacking presence/permanence remains untouched',P().locations.some(z=>z.id==='legacy218'&&!z.status));
let LC=D.norm(D.mk());LC.id='local218';LC.locked=true;LC.ge=[{uid:'local218dagger',id:'dagger',qty:5,slot:'',car:'',ov:{def:{w:0,n:'Локальный'}}}];D.S.chars=[LC];D.ui.id=LC.id;
let local=()=>D.get('local218'),lp=()=>D.placeModel.local(local());
check('local empty start has no phantom stored site',lp().site==='field'&&!lp().locations.length);
check('local creation and partial leave through same extractor',D.localCampAction(local(),{type:'campMake',spec:spec('Соло')})&&D.leaveAsset(local(),'local218dagger',2)&&local().ge[0].qty===3&&lp().assets[0].bundle.root.qty===2&&lp().assets[0].bundle.root.ov.def.w===0);
let localSite=lp().site,localId=lp().assets[0].id;check('local departure retains recovery site',D.localCampAction(local(),{type:'siteEnter',site:'field'})&&lp().locations[0].status==='abandoned'&&lp().assets.length===1);
check('local return and recovery retire empty site on departure',D.localCampAction(local(),{type:'siteEnter',site:localSite})&&D.recoverLocalAsset(local(),localId)&&D.localCampAction(local(),{type:'siteEnter',site:'field'})&&lp().locations[0].status==='packed'&&local().ge.reduce((n,g)=>n+g.qty,0)===5);
let G=profile(new Map(),'P1','guest'),GC=G.D.norm(G.D.mk());GC.id='h1';GC.locked=true;GC.ge=[{uid:'offline218',id:'dagger',qty:2,slot:'',car:''}];GC.campaign={key:G.D.campaignKey(roomInfo),name:'Кампания',rev:1,data:clone(roomInfo.rulesData)};G.D.S.chars=[GC];G.D.ui.id=GC.id;G.D.save();G.D.partyGuestMessage(roomInfo,clone(D.partyTest.view(R(),'P1',[],0)));G.online(false);
check('offline guest cannot escrow a new leave and retains exact inventory',!G.D.leaveAsset(G.D.get('h1'),'offline218',1)&&G.D.get('h1').ge[0].qty===2);

check('master creates a temporary camp without forced presence',host('campMake',{spec:spec('Место мастера')}).ok);let hostSite=P().locations.at(-1).id;check('guest enters master camp on request',guest('P1','h1','siteEnter',{site:hostSite}).ok&&site()===hostSite);
check('local container with nested child leaves intact',D.localCampAction(local(),{type:'campMake',spec:spec('Вложенный')})&&(local().ge.push({uid:'bag218',id:'backpack',qty:1,slot:'',car:''},{uid:'inside218',id:'dagger',qty:1,slot:'',car:'bag218',ov:{def:{w:0,n:'Вложенный'}}}),D.leaveAsset(local(),'bag218'))&&lp().assets[0].bundle.root.uid==='bag218'&&lp().assets[0].bundle.flat[0].uid==='inside218');
check('local recovery preserves nested relationship and modification',D.recoverLocalAsset(local(),lp().assets[0].id)&&local().ge.some(g=>g.uid==='inside218'&&g.car==='bag218'&&g.ov.def.w===0));
console.log(checks+' b218 authoritative camp checks passed');
