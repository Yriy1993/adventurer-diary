'use strict';
// b194 regression harness: real party module/catalogue, separate persistent profiles.
// Independent persistent profiles; deterministic simulated transport, no live MQTT/browser.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8'),src=read('app7.js');
const clone=x=>JSON.parse(JSON.stringify(x));let checks=0;
function check(n,v){assert.ok(v,n);console.log('PASS '+n);checks++;}
function slice(a,b){let i=src.indexOf(a),j=src.indexOf(b,i+a.length);assert(i>=0&&j>i,a);return src.slice(i,j);}
const roomInfo={code:'TEST1234',roomId:'room1',masterDid:'GM',masterBuild:'194',name:'Кампания',rulesData:null};
function profile(store=new Map(),did='GM',role='host'){
 let fail=false,online=true,sends=[],toasts=[];const document={getElementById:()=>null,addEventListener(){},querySelector:()=>null,querySelectorAll:()=>[]};
 const ctx=vm.createContext({window:{},document,localStorage:{getItem:k=>store.get(k)??null,setItem(k,v){if(fail)throw Error('quota');store.set(k,v);}},console:{warn(){},log:console.log},setTimeout:()=>1,clearTimeout(){},TextEncoder,TextDecoder});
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
let H=profile(),G=profile(new Map(),'P1','guest'),G2=profile(new Map(),'P2','guest');let host=H.D;
roomInfo.rulesData={rules:clone(host.S.rules),states:{},sig:host.rulesSig()};
function addHero(P,id){const d=P.D,c=d.norm(d.mk());c.id=id;c.name=id;c.locked=true;c.money=50;c.campaign={key:d.campaignKey(roomInfo),name:'Кампания',rev:1,data:clone(roomInfo.rulesData)};d.S.chars=[c];d.ui.id=id;d.ui.v='editor';d.ui.tab='bag';d.save();return c;}
let g=addHero(G,'hero1'),g2=addHero(G2,'hero2');
const r={id:'room1',name:'Кампания',rulesData:clone(roomInfo.rulesData),players:[{did:'P1',heroId:'hero1',heroName:'Первый',build:194},{did:'P2',heroId:'hero2',heroName:'Второй',build:194}]};const other={id:'room2',name:'Другая',rulesData:clone(roomInfo.rulesData),players:[]};host.S.rooms=[r,other];host.save();
const R=()=>host.S.rooms[0],P=()=>host.partyTest.party(R()),st=()=>P().storages[0];let serial=0;
function hostcmd(actor,type,fields={}){return host.partyTest.hostCommand(R(),actor,{id:'op'+(++serial),type,...fields});}
function viewTo(prof,did,ids=[],offset=0){const v=clone(host.partyTest.view(R(),did,ids,offset));prof.D.partyGuestMessage(roomInfo,v);return v;}
function pending(prof){return prof.D.partyTest.local(roomInfo,false).out.filter(o=>o.status==='pending');}
function sendFirst(prof,did){const cmd=clone(pending(prof)[0].command),res=host.partyTest.hostCommand(R(),did,cmd);return {cmd,res};}
function ack(prof,did){const o=pending(prof).find(x=>x.command.type==='deliveryAck');assert.ok(o,'ack exists');const cmd=clone(o.command),ret=host.partyTest.hostCommand(R(),did,cmd);viewTo(prof,did,[cmd.id]);return {cmd,ret};}

const master='@master',p1='P1',p2='P2',caps={xs:null,s:null,m:6,l:2,xl:0};

const stores=()=>P().storages,chest=()=>stores().find(s=>s.id==='chest'),vehicles=()=>stores().filter(s=>s.vehicle),stock=s=>s.items.reduce((n,e)=>n+e.bundle.root.qty,0);
let cart=host.VEH.find(v=>v.load>0&&v.load<500)||host.VEH.find(v=>v.load>0),vid=cart.id,price=Math.max(1,Number(cart.cost)||50),payload={vid,name:'Транспорт',price,pay:'personal'};
G.D.cur().money=price+1000;viewTo(G,p1);hostcmd(master,'add',{kind:'item',qty:3,bundle:host.partyTest.makeBundle('dagger',3)});viewTo(G,p1);
check('guest personal group purchase reserves funds, without local vehicle creation',G.D.partyTest.queue(roomInfo,G.D.cur(),{type:'purchaseVehicle',...payload})&&G.D.cur().money===1000&&G.D.cur().vehicles.length===0);
let q=sendFirst(G,p1);
check('first cargo vehicle replaces starter atomically and preserves stock',q.res.ok&&!chest()&&vehicles().length===1&&stock(vehicles()[0])===3&&P().starter.enabled===true);
check('duplicate purchase command cannot create second vehicle',host.partyTest.hostCommand(R(),p1,q.cmd).ok&&vehicles().length===1);
G=profile(G.store,p1,'guest');G.D.ui.id='hero1';viewTo(G,p1,[q.cmd.id]);viewTo(G,p1,[q.cmd.id]);
check('reload and duplicate confirmation do not debit twice',G.D.cur().money===1000&&G.D.cur().vehicles.length===0&&pending(G).length===0);
let id=vehicles()[0].id;viewTo(G2,p2);check('second player sees same shared vehicle id, no clone in personal garage',G2.D.partyTest.local(roomInfo,false).view.storages.find(s=>s.id===id).vehicle.id===id&&G2.D.cur().vehicles.length===0);
check('common cargo usable as distinct shop destination',G.D.partyShopOption(G.D.cur()).includes('party:'+id)&&G.D.partyShopBuy(G.D.cur(),'dagger',2,false,id));q=sendFirst(G,p1);viewTo(G,p1,[q.cmd.id]);
check('cargo purchase uses existing full-instance ledger',q.res.ok&&stock(vehicles()[0])===5);
let spec={type:'editVehicle',storage:id,expected:0,name:'Общее авто',ov:{load:100,tgh:9,arm:1},price:price,speed:5,wounds:1,crits:['тест']};check('player cannot edit shared vehicle; master can',!hostcmd(p1,'editVehicle',{...spec,hero:'hero1'}).ok&&hostcmd(master,'editVehicle',spec).ok);
check('stale version edit rejected; snapshots updated identically',!hostcmd(master,'editVehicle',spec).ok&&viewTo(G2,p2).storages.find(s=>s.id===id).vehicle.speed===5&&vehicles()[0].kg===100);
hostcmd(master,'settings',{mode:'steward',steward:p2,kg:20,caps});viewTo(G,p1);
let cash=P().money;check('free guest request submitted without local debit',G.D.partyTest.queue(roomInfo,G.D.cur(),{type:'purchaseVehicle',vid,name:'Подарок',price:0,pay:'free'}));q=sendFirst(G,p1);viewTo(G,p1,[q.cmd.id]);let req=P().requests.at(-1);
check('free group transport requires master even with steward',q.res.status==='pending'&&req.masterOnly&&vehicles().length===1&&!hostcmd(p2,'approve',{hero:'hero2',request:req.id}).ok&&!hostcmd(p2,'reject',{hero:'hero2',request:req.id}).ok);
check('master refusal creates nothing or charges nothing',hostcmd(master,'reject',{request:req.id}).ok&&vehicles().length===1&&P().money===cash);
viewTo(G,p1);G.D.partyTest.queue(roomInfo,G.D.cur(),{type:'purchaseVehicle',vid,name:'Дар',price:0,pay:'free'});q=sendFirst(G,p1);viewTo(G,p1,[q.cmd.id]);req=P().requests.at(-1);check('master approval creates exactly one free vehicle',hostcmd(master,'approve',{request:req.id}).ok&&vehicles().length===2&&!hostcmd(master,'approve',{request:req.id}).ok&&P().money===cash);
hostcmd(master,'add',{kind:'money',qty:price*2});viewTo(G,p1);cash=P().money;check('treasury purchase by non-steward waits for approval',G.D.partyTest.queue(roomInfo,G.D.cur(),{type:'purchaseVehicle',vid,name:'Из казны',price,pay:'treasury'}));q=sendFirst(G,p1);viewTo(G,p1,[q.cmd.id]);req=P().requests.at(-1);
check('steward approval debits general treasury once',q.res.status==='pending'&&P().money===cash&&hostcmd(p2,'approve',{hero:'hero2',request:req.id}).ok&&P().money===cash-price&&vehicles().length===3);
let extra=vehicles().slice(1);extra.forEach(v=>assert.ok(hostcmd(master,'destroyStore',{storage:v.id,confirm:true,plan:[]}).ok));check('removing additional transport does not restore starter while cargo remains',vehicles().length===1&&!chest());
let plan=vehicles()[0].items.map(e=>({item:e.id,qty:e.bundle.root.qty,to:'chest'}));check('last transport deletion restores original starter and salvages cargo',hostcmd(master,'destroyStore',{storage:id,confirm:true,plan}).ok&&vehicles().length===0&&chest()&&stock(chest())===5);
hostcmd(master,'settings',{mode:'free',steward:'',kg:10000,caps});hostcmd(master,'add',{kind:'item',qty:2000,bundle:host.partyTest.makeBundle('dagger',2000)});
G.D.cur().money=price+1000;viewTo(G,p1);check('personal purchase queued even if master sees changed capacity',G.D.partyTest.queue(roomInfo,G.D.cur(),{type:'purchaseVehicle',...payload}));q=sendFirst(G,p1);check('insufficient replacement cargo refuses whole operation without destroying chest',!q.res.ok&&vehicles().length===0&&stock(chest())===2005);G=profile(G.store,p1,'guest');G.D.ui.id='hero1';viewTo(G,p1,[q.cmd.id]);viewTo(G,p1,[q.cmd.id]);check('failed replacement refunds exact personal payment after F5',G.D.cur().money===price+1000);
let before=JSON.stringify(stores());check('failed treasury purchase never debits',!hostcmd(master,'addVehicle',{vid,name:'Тяжёлый груз',price,pay:'treasury'}).ok&&P().money===cash-price&&JSON.stringify(stores())===before);
H=profile(H.store);host=H.D;check('F5 retains starter settings and all surviving cargo',chest().kg===10000&&stock(chest())===2005&&vehicles().length===0);
console.log(checks+' b194 property checks passed');
