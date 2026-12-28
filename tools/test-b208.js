'use strict';
// b208: real app1, live calculation helpers and authoritative party module.
// Independent persistent fixture, deterministic simulated transport, no live MQTT.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8'),src=read('app7.js');
const clone=x=>JSON.parse(JSON.stringify(x));let checks=0;
function check(n,v){assert.ok(v,n);console.log('PASS '+n);checks++;}
function slice(a,b){let i=src.indexOf(a),j=src.indexOf(b,i+a.length);assert(i>=0&&j>i,a);return src.slice(i,j);}
const roomInfo={code:'TEST1234',roomId:'room1',masterDid:'GM',masterBuild:'208',name:'Кампания',rulesData:null};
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
const H=profile(),D=H.D,c=D.norm(D.mk());c.id='local208';c.locked=true;D.S.chars=[c];D.ui.id=c.id;D.ui.v='editor';D.S.rules.setting.carryRules=false;
const g=(uid,id,qty=1,extra={})=>({uid,id,qty,slot:'',car:'',...extra});
check('new defaults standalone: 3 pockets, 4 belt',D.pocketCount(c)===3&&D.beltCount(c)===4);
D.S.rules.setting.carryRules=true;check('new defaults expanded: 3 pockets, 2 belt',D.pocketCount(c)===3&&D.beltCount(c)===2);
let legacy={pockets:6,sp:{carryRules:{pockets:6}}};D.carryRuleMigrate(legacy);check('historical implicit 6 migrates exactly once',legacy.pockets===3&&legacy.sp.carryRules.pockets===3);legacy.pockets=6;D.carryRuleMigrate(legacy);check('explicit new 6 retained',legacy.pockets===6);
D.S.rules.setting.carryRules=false;c.ge=[g('box','trunk',1,{ov:{def:{w:0,n:'Личный сундук'}}}),g('child','dagger',2,{car:'box',ov:{w:7}})];
check('leave full tree in persistent place, no combat or weight duplicate',D.leaveAsset(c,'box')&&D.get(c.id).ge.length===0&&D.placeModel.local(D.get(c.id)).assets[0].bundle.flat[0].uid==='child');
D.load();let h=D.get(c.id),p=D.placeModel.local(h);check('local F5 preserved place and same UIDs',p.assets[0].bundle.root.uid==='box'&&p.assets[0].bundle.root.ov.def.w===0);
let id=p.assets[0].id;p.site='absent';check('unknown site prevents recovery without deleting',!D.recoverLocalAsset(h,id)&&D.placeModel.local(D.get(c.id)).assets.length===1);h=D.get(c.id);p=D.placeModel.local(h);p.site='field';
H.fail(true);check('failed durable recover rolls back',!D.recoverLocalAsset(h,id)&&D.get(c.id).ge.length===0&&D.placeModel.local(D.get(c.id)).assets.length===1);H.fail(false);
h=D.get(c.id);check('recover exact UID and nested relationships',D.recoverLocalAsset(h,id)&&D.get(c.id).ge.some(x=>x.uid==='box')&&D.get(c.id).ge.some(x=>x.uid==='child'&&x.car==='box'&&x.ov.w===7)&&D.placeModel.local(D.get(c.id)).assets.length===0);
roomInfo.rulesData={rules:clone(D.S.rules),states:{},sig:D.rulesSig()};
const r={id:'room1',name:'Кампания',rulesData:clone(roomInfo.rulesData),players:[{did:'P1',heroId:'h1',build:208},{did:'P2',heroId:'h2',build:208},{did:'OLD',heroId:'old',build:207}]};D.S.rooms=[r];D.partyInit(r);
let count=0,R=()=>D.S.rooms[0],P=()=>R().party,host=(type,o={})=>D.partyTest.hostCommand(R(),'@master',{id:'op'+(++count),type,...o}),guest=(did,hero,type,o={})=>D.partyTest.hostCommand(R(),did,{id:'op'+(++count),hero,type,...o});
check('guest cannot create master location',!guest('P1','h1','siteCreate',{expected:P().rev,name:'Лес'}).ok);
check('master creates stable physical location',host('siteCreate',{expected:P().rev,name:'Лес'}).ok&&P().locations.length===1);let site=P().locations[0].id;
check('stale revision refuses position change',!guest('P1','h1','siteEnter',{expected:P().rev-1,site}).ok);
check('hero enters individually',guest('P1','h1','siteEnter',{expected:P().rev,site}).ok&&D.placeModel.present(P(),'P1','h1')===site&&D.placeModel.present(P(),'P2','h2')==='field');
// The starter is abstract in b223. These checks exercise a physical stock record.
P().storages[0].id='physical-stock';
P().starter={enabled:false,kg:20,caps:{xs:null,s:null,m:6,l:2,xl:0}};
check('master sets storage site; guest outside sees no contents',host('storeLocate',{expected:P().rev,storage:'physical-stock',site,carrier:''}).ok&&D.partyTest.view(R(),'P2',[],0).storages[0].accessible===false);
let b=D.partyTest.makeBundle('dagger',2);
check('outside deposit blocked on authoritative path',!guest('P2','h2','deposit',{kind:'item',qty:2,bundle:b,storage:'physical-stock'}).ok&&P().storages[0].items.length===0);
check('present hero can deposit common equipment',guest('P1','h1','deposit',{kind:'item',qty:2,bundle:b,storage:'physical-stock'}).ok);
let x=D.partyTest.makeBundle('dagger',3);x.root.ov={def:{w:0,n:'Личный нож'}};
let cmd={id:'leave1',hero:'h1',type:'siteLeave',expected:P().rev,qty:3,bundle:x,site};
let once=D.partyTest.hostCommand(R(),'P1',cmd),again=D.partyTest.hostCommand(R(),'P1',cmd);let st=P().storages.find(s=>s.kind==='site');check('authoritative leave idempotent and owner private',once.ok&&again.ok&&st.items.length===1&&D.partyTest.view(R(),'P2',[],0).storages.every(s=>s.id!==st.id));
check('forged owner withdrawal forbidden',!guest('P2','h2','withdraw',{kind:'item',qty:3,storage:st.id,item:st.items[0].id}).ok);
check('old client cannot submit new position command',!guest('OLD','old','siteEnter',{expected:P().rev,site}).ok);
check('leave site retains personal property, denies retrieve away',guest('P1','h1','siteEnter',{expected:P().rev,site:'field'}).ok&&!guest('P1','h1','siteRecover',{expected:P().rev,site:'field',qty:3,storage:st.id,item:st.items[0].id}).ok);
check('return site restores access',guest('P1','h1','siteEnter',{expected:P().rev,site}).ok&&D.partyTest.view(R(),'P1',[],0).storages.find(s=>s.kind==='site').accessible);
st=P().storages.find(s=>s.kind==='site');check('master cannot silently transfer private stock via ordinary move',!host('move',{kind:'item',storage:st.id,to:'physical-stock',item:st.items[0].id,qty:3}).ok);
check('recover reserves exact asset, no simultaneous departure',guest('P1','h1','siteRecover',{expected:P().rev,site,qty:3,storage:st.id,item:st.items[0].id}).ok&&P().holds.at(-1).bundle.root.uid===x.root.uid&&!guest('P1','h1','siteEnter',{expected:P().rev,site:'field'}).ok);
let hold=P().holds.at(-1);check('negative receipt returns same asset, duplicate no extra',guest('P1','h1','deliveryAck',{hold:hold.id,received:false}).ok&&guest('P1','h1','deliveryAck',{hold:hold.id,received:false}).ok&&P().storages.find(s=>s.kind==='site').items.length===1);
check('master carrier assignment does not copy store',host('storeLocate',{expected:P().rev,storage:'physical-stock',carrier:'P2'}).ok&&P().storages[0].carrier.did==='P2'&&P().storages[0].items.length===1&&D.partyTest.view(R(),'P1',[],0).storages[0].accessible===false);
D.save();D.load();check('campaign state survives F5',P().storages.find(s=>s.kind==='site').items[0].bundle.root.uid===x.root.uid&&P().storages[0].carrier.did==='P2');
console.log(checks+' b208 places checks passed');
