'use strict';
// b196 regression harness: real party module/catalogue, separate persistent profiles.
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


const stores=()=>P().storages,chest=()=>stores().find(s=>s.id==='chest'),stock=s=>s.items.reduce((n,e)=>n+e.bundle.root.qty,0);
const dagger=(n)=>host.partyTest.makeBundle('dagger',n);
const trunk=()=>host.partyTest.makeBundle('trunk',1);
const add=(n,storage='chest')=>hostcmd(master,'add',{kind:'item',qty:n,bundle:dagger(n),storage});
function addAndAssign(bundle,kg){
 const added=hostcmd(master,'addStore',{bundle,kg,pay:'free'});
 if(!added?.ok)return added;
 const storage=stores().at(-1).id;
 return hostcmd(master,'storeEscort223',{storage,ownership:'shared',target:p1,targetHero:'hero1',expected:P().rev});
}
const newStore=(kg=40)=>addAndAssign(trunk(),kg);
let b=dagger(3);b.root.ov={note:'уникальная вещь'};b.root.ench={perm:{name:'магия'}};
assert.ok(hostcmd(master,'add',{kind:'item',qty:3,bundle:b}).ok);
assert.ok(hostcmd(master,'add',{kind:'money',qty:40}).ok);
let old=clone(chest().items[0]),log=clone(P().log);
check('first purchased/found container replaces starter, exact item and treasury preserved',newStore().ok&&!chest()&&stores().length===1&&JSON.stringify(stores()[0].items[0])===JSON.stringify(old)&&P().money===40&&log.every(l=>P().log.some(x=>x.id===l.id)));
let first=stores()[0];check('last storage destruction can salvage into restored starter',hostcmd(master,'destroyStore',{storage:first.id,confirm:true,plan:[{item:old.id,qty:3,to:'chest'}]}).ok&&chest()&&stock(chest())===3&&P().money===40);
check('overflow setup',hostcmd(master,'settings',{mode:'free',steward:'',kg:100,caps}).ok&&add(100).ok);
check('overflow creation leaves both stores without partial migration',newStore(10).ok&&stores().length===2&&stock(chest())===103&&stock(stores()[1])===0);
let id=stores()[1].id;
check('capacity change completes deferred replacement',hostcmd(master,'setStoreKg',{storage:id,kg:100}).ok&&!chest()&&stock(stores()[0])===103&&stores()[0].items.some(x=>x.bundle.root.ov?.note==='уникальная вещь'));
let plan=stores()[0].items.map(e=>({item:e.id,qty:e.bundle.root.qty,to:'chest'}));
check('last storage restores prior starter rules',hostcmd(master,'destroyStore',{storage:id,confirm:true,plan}).ok&&chest().kg===100&&stock(chest())===103);
let e=chest().items[0];check('master grant creates genuine unsettled reservation',hostcmd(master,'grant',{kind:'item',qty:1,item:e.id,to:p1,storage:'chest'}).ok&&P().holds.length===1);
check('pending delivery protects starter even with room in new storage',newStore(100).ok&&chest()&&stores().length===2);
viewTo(G,p1);check('recipient received exactly one reserved item',G.D.cur().ge.reduce((n,g)=>n+g.qty,0)===1);
let receipt=ack(G,p1);check('ACK completes delayed replacement and cannot repeat',receipt.ret.ok&&!chest()&&stock(stores()[0])===102&&host.partyTest.hostCommand(R(),p1,receipt.cmd).ok&&stock(stores()[0])===102);
let ss=stores()[0],before=JSON.stringify(P()); H.fail(true);check('storage/ledger rollback on quota failure',!newStore(100)?.ok&&JSON.stringify(P())===before);H.fail(false);
H=profile(H.store);host=H.D;check('reloaded game preserves migrated item, rules, treasury and store id',!chest()&&stores()[0].id===ss.id&&stock(stores()[0])===102&&P().money===40);
let loan=G.D.cur();loan.ge.push({uid:'grav196',id:'gravPack',qty:1,slot:'',car:'',free:true},{uid:'loan196',id:'dagger',qty:2,slot:'',car:'grav196',ov:{note:'личная вещь'}});G.D.save();
let plan2=stores()[0].items.map(e=>({item:e.id,qty:e.bundle.root.qty,to:'chest'}));assert.ok(hostcmd(master,'destroyStore',{storage:ss.id,confirm:true,plan:plan2}).ok);
viewTo(G,p1);check('loaned personal grav replaces starter without copying its contents',G.D.partyTest.queue(roomInfo,G.D.cur(),{type:'loanStore',item:'grav196',kg:150,hidden:false}));
let q=sendFirst(G,p1);check('loan accepted once, original content and group stock retained',q.res.ok&&!chest()&&stores().length===1&&stock(stores()[0])===104&&host.partyTest.hostCommand(R(),p1,q.cmd).ok);
viewTo(G,p1,[q.cmd.id]);check('return request preserves asset until decision',G.D.partyTest.queue(roomInfo,G.D.cur(),{type:'returnStore',storage:stores()[0].id,hidden:false}));q=sendFirst(G,p1);viewTo(G,p1,[q.cmd.id]);assert.ok(q.res.ok);
let req=P().requests.at(-1);assert.ok(hostcmd(master,'approve',{request:req.id}).ok);viewTo(G,p1);viewTo(G,p1);
check('ACK of returned last personal container restores empty starter, balances unchanged',ack(G,p1).ret.ok&&stores().length===1&&chest()&&stock(chest())===0&&P().money===40&&G.D.cur().ge.filter(x=>x.uid==='grav196'||x.id==='gravPack').length===1);
check('first found common grav replaces empty starter',addAndAssign(host.partyTest.makeBundle('gravPack',1),150).ok&&!chest()&&stores()[0].kind==='grav');
let grav=stores()[0];assert.ok(hostcmd(master,'settings',{mode:'free',steward:'',kg:100,caps,starterEnabled:false}).ok);
check('disabled starter is not restored when last full store vanishes',hostcmd(master,'destroyStore',{storage:grav.id,confirm:true,plan:[]}).ok&&stores().length===0);
check('enabling starter again restores it with its saved capacity',hostcmd(master,'settings',{mode:'free',steward:'',kg:100,caps,starterEnabled:true}).ok&&chest().kg===100);
let oldStore=host.partyTest.makeStorage(R(),P(),trunk(),null,100,false);
check('legacy room containing starter and full store reconciles on first authenticated snapshot request',!!oldStore&&stores().length===2&&(host.save(),host.partyHostMessage(R(),p1,{type:'get',ids:[]}),!chest()&&stores()[0].id===oldStore.id));
check('another room remains independent',host.partyTest.party(host.S.rooms[1]).storages.length===1&&host.partyTest.party(host.S.rooms[1]).money===0);
console.log(checks+' b196 property checks passed');
