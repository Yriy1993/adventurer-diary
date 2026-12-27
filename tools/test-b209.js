'use strict';
// b209: real app1, live calculation helpers and authoritative party module.
// Independent persistent fixture, deterministic simulated transport, no live MQTT.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8'),src=read('app7.js');
const clone=x=>JSON.parse(JSON.stringify(x));let checks=0;
function check(n,v){assert.ok(v,n);console.log('PASS '+n);checks++;}
function slice(a,b){let i=src.indexOf(a),j=src.indexOf(b,i+a.length);assert(i>=0&&j>i,a);return src.slice(i,j);}
const roomInfo={code:'TEST1234',roomId:'room1',masterDid:'GM',masterBuild:'209',name:'Кампания',rulesData:null};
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

const H=profile(),D=H.D,c=D.norm(D.mk());c.id='local209';c.locked=true;c.money=100;D.S.chars=[c];D.ui.id=c.id;D.ui.v='editor';D.S.rules.setting.carryRules=false;
const g=(uid,id,qty=1,extra={})=>({uid,id,qty,slot:'',car:'',...extra}),spec=(type,permanent=false)=>({type,permanent,name:type==='inn'?'Таверна':'Лагерь',night:7,food:4,supplies:'own',sleep:'обычный',healing:'под наблюдением',services:'конюшня'});
let act=cmd=>D.localCampAction(D.get('local209'),cmd),P=()=>D.placeModel.local(D.get('local209')),C=()=>D.get('local209');
check('template rejects negative price and unknown type',!D.campTest.spec({...spec('inn'),night:-1})&&!D.campTest.spec(spec('bad')));
check('local temporary camp plan creates stable place, no charge',act({type:'campMake',spec:spec('camp')})&&P().site!=='field'&&C().money===100&&P().locations[0].night===7);let site=P().site;
C().ge=[g('one','dagger',2,{ov:{def:{w:0,n:'Клинок'}}}),g('two','battery',2,{left:36,ov:{w:2}})];
check('leave both exact records in place',D.leaveAsset(C(),'one')&&D.leaveAsset(C(),'two')&&C().ge.length===0&&P().assets.length===2);
let veh={id:'cart',vid:'cart',name:'Телега',items:[],ov:{load:100},tag:'own'};C().vehicles=[veh];
check('park local vehicle without modifying cargo',D.campTest.parkLocal(C(),veh,true)&&C().vehicles[0].placeSite===site);
check('exit independently leaves camp and transport',act({type:'siteEnter',site:'field'})&&P().assets.length===2&&P().locations[0].id===site&&!D.vehicleCargoAvailable(C(),C().vehicles[0]));
check('away cannot retrieve gear or use cargo',!D.recoverLocalAsset(C(),P().assets[0].id)&&!D.vehicleCargoPurchase(C(),C().vehicles[0],'dagger',1,false)&&C().vehicles[0].items.length===0);
D.save();D.load();check('F5 retains camp, transport and away status',P().site==='field'&&C().vehicles[0].placeSite===site&&P().assets.length===2);
check('return to camp restores cargo access',act({type:'siteEnter',site})&&D.vehicleCargoAvailable(C(),C().vehicles[0]));
check('cannot pack occupied camp with property/parked vehicle',!act({type:'campClose'}));
let ids=P().assets.map(e=>e.id);C().vehicles[0].ov.load=1;check('batch collect to insufficient vehicle is all-or-nothing',!act({type:'campCollect',items:ids,vehicle:'cart'})&&P().assets.length===2&&C().vehicles[0].items.length===0);
C().vehicles[0].ov.load=100;
check('batch collect to truck retains both exact bundles',act({type:'campCollect',items:ids,vehicle:'cart'})&&P().assets.length===0&&C().vehicles[0].items.length===2&&C().vehicles[0].items.some(e=>e.bundle.root.uid==='two'&&e.bundle.root.left===36));
check('cannot close with parked transport',!act({type:'campClose'}));check('unpark then close temporary camp without deletion of cargo',D.campTest.parkLocal(C(),C().vehicles[0],false)&&act({type:'campClose'})&&P().site==='field'&&P().locations[0].status==='packed'&&C().vehicles[0].items.length===2);
check('permanent tavern cannot be packed',act({type:'campMake',spec:spec('inn',true)})&&!act({type:'campClose'}));let inn=P().site;
check('permanent tavern survives abandoning and revisiting',act({type:'campAbandon',site:inn})&&act({type:'siteEnter',site:inn})&&P().locations.some(s=>s.id===inn&&s.permanent)&&C().money===100);
roomInfo.rulesData={rules:clone(D.S.rules),states:{},sig:D.rulesSig()};
const r={id:'room1',name:'Кампания',rulesData:clone(roomInfo.rulesData),players:[{did:'P1',heroId:'h1',build:209,heroRights:{gear:true}},{did:'P2',heroId:'h2',build:209,heroRights:{gear:true}},{did:'OLD',heroId:'old',build:208}]};D.S.rooms=[r];D.partyInit(r);
let count=0,R=()=>D.S.rooms[0],P2=()=>R().party,host=(type,o={})=>D.partyTest.hostCommand(R(),'@master',{id:'op'+(++count),type,...o}),guest=(did,hero,type,o={})=>D.partyTest.hostCommand(R(),did,{id:'op'+(++count),hero,type,...o});
check('master can create permanent without NPC',host('campMake',{expected:P2().rev,spec:spec('inn',true)}).ok&&P2().locations[0].permanent);
check('guest cannot create permanent or old client create temporary',!guest('P1','h1','campMake',{expected:P2().rev,spec:spec('inn',true)}).ok&&!guest('OLD','old','campMake',{expected:P2().rev,spec:spec('camp')}).ok);
check('guest temporary camp assigns only own presence',guest('P1','h1','campMake',{expected:P2().rev,spec:spec('camp')}).ok&&D.placeModel.present(P2(),'P1','h1')!=='field'&&D.placeModel.present(P2(),'P2','h2')==='field');let camp=D.placeModel.present(P2(),'P1','h1');
check('second hero enters existing camp',guest('P2','h2','siteEnter',{expected:P2().rev,site:camp}).ok);
let b1=D.partyTest.makeBundle('dagger',2),b2=D.partyTest.makeBundle('battery',2);b2.root.left=36;
check('two assets left by owner',guest('P1','h1','siteLeave',{expected:P2().rev,site:camp,bundle:b1,qty:2}).ok&&guest('P1','h1','siteLeave',{expected:P2().rev,site:camp,bundle:b2,qty:2}).ok);
let st=P2().storages.find(s=>s.kind==='site');ids=st.items.map(x=>x.id);
check('foreign actor cannot collect owner assets',!guest('P2','h2','campCollect',{expected:P2().rev,site:camp,storage:st.id,items:ids}).ok&&st.items.length===2);
check('valid batch reserves both, all held until receipt',guest('P1','h1','campCollect',{expected:P2().rev,site:camp,storage:st.id,items:ids}).ok&&P2().holds[0].bundles.length===2&&!P2().storages.find(s=>s.id===st.id).items.length);
let hold=P2().holds[0],view=D.partyTest.view(R(),'P1',[],0);check('owner view accepts batch, hidden from other',D.partyTest.validView(clone(view),'P1')&&D.partyTest.view(R(),'P2',[],0).holds.length===0);
check('master cannot close occupied or held camp',!host('campClose',{expected:P2().rev,site:camp}).ok);check('owner cannot move away while collecting',!guest('P1','h1','siteEnter',{expected:P2().rev,site:'field'}).ok);
check('failed recipient receipt restores whole batch and duplicate cannot repeat',guest('P1','h1','deliveryAck',{hold:hold.id,received:false}).ok&&guest('P1','h1','deliveryAck',{hold:hold.id,received:false}).ok&&P2().storages.find(s=>s.id===st.id).items.length===2);
check('master cannot abandon occupied camp, occupants and property preserved',!host('campAbandon',{expected:P2().rev,site:camp}).ok&&P2().locations.find(l=>l.id===camp).status==='active'&&D.placeModel.present(P2(),'P1','h1')===camp&&D.placeModel.present(P2(),'P2','h2')===camp&&P2().storages.find(s=>s.id===st.id).items.length===2);
check('one hero abandons independently',guest('P1','h1','campAbandon',{expected:P2().rev,site:camp}).ok&&D.placeModel.present(P2(),'P1','h1')==='field'&&D.placeModel.present(P2(),'P2','h2')===camp);
D.save();D.load();check('campaign F5 retains occupied state and property',D.placeModel.present(P2(),'P2','h2')===camp&&P2().storages.find(s=>s.id===st.id).items.length===2);

check('owner returns to still occupied camp',guest('P1','h1','siteEnter',{expected:P2().rev,site:camp}).ok);
let gstore=P2().storages.find(s=>s.kind==='site');ids=gstore.items.map(e=>e.id);
check('batch reservation for positive delivery',guest('P1','h1','campCollect',{expected:P2().rev,site:camp,storage:gstore.id,items:ids}).ok);
let G=profile(new Map(),'P1','guest'),GC=G.D.norm(G.D.mk());GC.id='h1';GC.locked=true;GC.campaign={key:G.D.campaignKey(roomInfo),name:'Кампания',rev:1,data:clone(roomInfo.rulesData)};G.D.S.chars=[GC];G.D.ui.id=GC.id;G.D.save();
let wire=clone(D.partyTest.view(R(),'P1',[],0));G.D.partyGuestMessage(roomInfo,wire);G.D.partyGuestMessage(roomInfo,wire);
check('real guest batch delivery exactly once even duplicated',G.D.get('h1').ge.length===2&&G.D.get('h1').ge.some(g=>g.uid===b1.root.uid)&&G.D.get('h1').ge.some(g=>g.uid===b2.root.uid&&g.left===36));
G=profile(G.store,'P1','guest');G.D.ui.id='h1';G.D.partyGuestMessage(roomInfo,wire);check('guest F5 same receipt no duplicate or charge loss',G.D.get('h1').ge.length===2&&G.D.get('h1').ge.find(g=>g.uid===b2.root.uid).left===36);
hold=P2().holds[0];check('host positive ack settles exact reservation only once',guest('P1','h1','deliveryAck',{hold:hold.id,received:true}).ok&&guest('P1','h1','deliveryAck',{hold:hold.id,received:true}).ok&&!P2().holds.length&&!P2().storages.find(s=>s.id===gstore.id).items.length);
console.log(checks+' b209 camp checks passed');
