'use strict';
// b218: real app1, live calculation helpers and authoritative party module.
// Independent persistent fixture, deterministic simulated transport, no live MQTT.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8'),src=read('app7.js');
const clone=x=>JSON.parse(JSON.stringify(x));let checks=0;
function check(n,v){assert.ok(v,n);console.log('PASS '+n);checks++;}
function slice(a,b){let i=src.indexOf(a),j=src.indexOf(b,i+a.length);assert(i>=0&&j>i,a);return src.slice(i,j);}
const roomInfo={code:'TEST1234',roomId:'room1',masterDid:'GM',masterBuild:'221',name:'Кампания',rulesData:null};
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
const r={id:'room1',name:'Кампания',rulesData:clone(roomInfo.rulesData),players:[{did:'P1',heroId:'h1',build:221,heroRights:{gear:true}},{did:'P2',heroId:'h2',build:221,heroRights:{gear:true}},{did:'OLD',heroId:'old',build:217}]};D.S.rooms=[r];D.partyInit(r);
let count=0,R=()=>D.S.rooms[0],P=()=>R().party,host=(type,o={})=>D.partyTest.hostCommand(R(),'@master',{id:'op'+(++count),type,expected:P().rev,...o}),guest=(did,hero,type,o={})=>D.partyTest.hostCommand(R(),did,{id:'op'+(++count),hero,type,expected:P().rev,...o}),site=()=>D.placeModel.present(P(),'P1','h1');

function store(id){return P().storages.find(s=>s.id===id);}
function move(did,hero,id,park,o={}){return guest(did,hero,'campStoreMove221',{storage:id,site:D.placeModel.present(P(),did,hero),park,...o});}
let ration=D.partyTest.makeBundle('rations',1),vehicle={id:'wagon221',kind:'vehicle',name:'Конный экипаж',kg:300,caps:{xs:null,s:null,m:null,l:null,xl:null},items:[{id:'food221',bundle:ration}],vehicle:{id:'wagon221',vid:'wagon',name:'Конный экипаж',ov:{load:300},speed:4,wounds:1,crits:['тест'],rev:1}};
P().storages.push(vehicle);P().starter={enabled:false,kg:20,caps:{xs:null,s:null,m:6,l:2,xl:0}};
let payload=JSON.stringify(vehicle.items),stats=JSON.stringify(vehicle.vehicle);
check('common transport can join travelling even without steward',move('P2','h2','wagon221',false).ok&&store('wagon221').campTravel221.did==='P2');
check('player creates camp independently and transport follows escort',guest('P2','h2','campMake',{spec:spec('Полевой')}).ok);let camp=D.placeModel.present(P(),'P2','h2');
check('other hero outside cannot park unavailable transport',!move('P1','h1','wagon221',true).ok);
check('abstract starter stays accessible outside without an escort',!move('P1','h1','chest',false).ok&&D.partyTest.view(R(),'P1',[],0).storages.find(st=>st.id==='chest').accessible);
check('another hero enters the same physical site',guest('P1','h1','siteEnter',{site:camp}).ok);
check('abstract starter cannot be parked at the camp',!move('P2','h2','chest',true).ok&&!store('chest').campParked221);
check('abstract starter can still serve both campers with one stock record',D.partyTest.view(R(),'P1',[],0).storages.find(st=>st.id==='chest').accessible&&D.partyTest.view(R(),'P2',[],0).storages.find(st=>st.id==='chest').accessible&&P().storages.filter(st=>st.id==='chest').length===1);
P().mode='steward';P().steward='P2';
check('non-steward cannot park whole transport in steward mode',!move('P1','h1','wagon221',true).ok);
let rev=P().rev;let op={id:'park-fixed',type:'campStoreMove221',storage:'wagon221',park:true,site:camp,hero:'h2',expected:rev};
check('appointed steward can park truly common whole transport',D.partyTest.hostCommand(R(),'P2',op).ok&&store('wagon221').campParked221&&store('wagon221').site===camp);
check('repeat and stale concurrent movement cannot create another copy',D.partyTest.hostCommand(R(),'P2',op).ok&&!move('P2','h2','wagon221',false,{expected:rev}).ok&&P().storages.filter(x=>x.id==='wagon221').length===1);
check('entire object cargo ID and characteristics unchanged',JSON.stringify(store('wagon221').items)===payload&&JSON.stringify(store('wagon221').vehicle)===stats);
let owned=D.partyTest.makeBundle('backpack',1);if(!owned){owned=D.partyTest.makeBundle('bag',1);}let loan={id:'loan221',kind:'carrier',name:'Личный предоставленный контейнер',kg:100,caps:{xs:null,s:null,m:null,l:null,xl:null},items:[],owner:{did:'P2',hero:'h2'},ownerHidden:true,site:camp,shell:owned};P().storages.push(loan);
check('another participant cannot move loaned personal object even if steward',!move('P1','h1','loan221',true).ok);
check('owner can leave own loaned container whole',move('P2','h2','loan221',true).ok&&store('loan221').campParked221&&store('loan221').owner.hero==='h2');
check('seven food portions counted from same accessible car',D.restTest.shared(D.partyTest.view(R(),'P1',[],0)).food===7);
check('non-steward can leave common item without changing ownership',guest('P1','h1','campStockMove218',{storage:'wagon221',item:'food221',qty:1,to:'camp218',site:camp}).ok);
let shared=P().storages.find(st=>st.sharedSite218);
check('food remains exactly seven, same UID, no double count',D.restTest.shared(D.partyTest.view(R(),'P1',[],0)).food===7&&shared.items[0].bundle.root.uid===ration.root.uid&&store('wagon221').items.length===0);
check('common item can be returned into common transport',guest('P1','h1','campStockMove218',{storage:shared.id,item:shared.items[0].id,qty:1,to:'wagon221',site:camp}).ok&&store('wagon221').items[0].bundle.root.uid===ration.root.uid);
check('owner/non-steward request for personal receipt still follows steward',guest('P1','h1','withdraw',{kind:'item',qty:1,item:store('wagon221').items[0].id,storage:'wagon221'}).status==='pending');
check('pending request blocks whole movement',!move('P2','h2','wagon221',false).ok);
let req=P().requests.find(x=>x.status==='pending');check('steward rejects request without loss',guest('P2','h2','reject',{request:req.id}).ok&&D.restTest.shared(D.partyTest.view(R(),'P1',[],0)).food===7);
P().mode='free';
check('other participant returns whole object to common travelling, owner unchanged',move('P1','h1','wagon221',false).ok&&!store('wagon221').campParked221&&store('wagon221').campTravel221.did==='P1');
check('another participant leaves but wagon remains physically with escort',guest('P2','h2','siteEnter',{site:'field'}).ok&&D.restTest.shared(D.partyTest.view(R(),'P2',[],0)).food===0);
check('F5 restores parked loan and travelled shared vehicle',D.save()!==false);D.load();check('reloaded immutable vehicle and ownership',store('wagon221').items[0].bundle.root.uid===ration.root.uid&&JSON.stringify(store('wagon221').vehicle)===stats&&store('loan221').owner.hero==='h2'&&store('loan221').campParked221);
check('parked property not destroyed after final exit',guest('P1','h1','siteEnter',{site:'field'}).ok&&P().locations.some(x=>x.id===camp&&x.status==='abandoned')&&store('loan221').site===camp&&store('wagon221').site==='field');
check('other campaign has separate empty stock',(()=>{let r2={id:'other',players:[],npcs:[]};D.S.rooms.push(r2);D.partyInit(r2);return !r2.party.storages.some(st=>st.id==='wagon221');})());


let npc=D.norm(D.mk());npc.id='npc221-supply';npc.name='NPC';npc.locked=true;npc.ge=[];npc.hostCampaign={roomId:R().id,role:'npc'};D.S.chars.push(npc);R().npcs=[{id:'npc-supply',heroId:npc.id,fighter:{}}];D.ui.id=npc.id;
check('NPC receives exactly seven common food portions from accessible wagon',D.partyTest.npcTransfer(R(),npc,{type:'withdraw',kind:'item',qty:1,item:store('wagon221').items[0].id,storage:'wagon221'}).ok&&store('wagon221').items.length===0&&D.get(npc.id).ge.some(g=>g.id==='rations'&&g.left===7));
check('shared food no longer counted after complete withdrawal',D.restTest.shared(D.partyTest.view(R(),'P1',[],0)).food===0);
check('campaign clock authoritatively initialized',host('clockInit',{day:1,time:'08:00'}).ok);
let cmd={type:'supply',id:'npc-foodconsume221',kind:'food',qty:2,clockId:P().clock.id};
check('NPC consumes received stock once; five portions remain',D.restAction(D.get(npc.id),cmd)&&D.get(npc.id).ge.find(g=>g.id==='rations').left===5&&!D.restAction(D.get(npc.id),cmd)&&D.get(npc.id).ge.find(g=>g.id==='rations').left===5);
let c=D.norm(D.mk());c.id='solo221';c.name='Локальный';c.locked=true;c.ge=[];c.vehicles=[{uid:'solo-car',vid:'cart',name:'Повозка',items:[{uid:'legacy-rations',id:'rations',qty:1}]}];D.S.chars.push(c);D.ui.id=c.id;D.ui.v='editor';
const C=()=>D.get('solo221'),W=()=>C().gameClock;
check('local clock and current camp setup',D.gameClockLocal(C(),{type:'clockInit',day:1,time:'08:00'})&&D.localCampAction(C(),{type:'campMake',spec:spec('Свой лагерь')}));
let food={id:'food221consume',type:'supply',clockId:W().id,kind:'food',qty:2};
check('legacy personal cargo consumption converts one exact stack and leaves five charges',D.restAction(C(),food)&&C().vehicles[0].items[0].bundle.root.left===5);
let cid=C().vehicles[0].items[0].bundle.root.uid;
check('same supply receipt cannot repeat',!D.restAction(C(),food)&&C().vehicles[0].items[0].bundle.root.left===5);
check('park and leave personal transport',D.campTest.parkLocal(C(),C().vehicles[0],true)&&D.localCampAction(C(),{type:'siteEnter',site:'field'}));
check('cannot consume food from inaccessible personal cargo',!D.restAction(C(),{...food,id:'away221',qty:1})&&C().vehicles[0].items[0].bundle.root.left===5);
check('cargo remaining charges preserved across F5',D.save()!==false);D.load();check('restored cargo UID, remaining charges, parking',C().vehicles[0].items[0].bundle.root.uid===cid&&C().vehicles[0].items[0].bundle.root.left===5&&!D.vehicleCargoAvailable(C(),C().vehicles[0]));
console.log(checks+' b221 autonomous checks passed');
