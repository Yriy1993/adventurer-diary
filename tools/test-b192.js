'use strict';
// b192 regression harness: real party module/catalogue, separate persistent profiles.
// Independent persistent profiles; deterministic simulated transport, no live MQTT/browser.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8'),src=read('app7.js');
const clone=x=>JSON.parse(JSON.stringify(x));let checks=0;
function check(n,v){assert.ok(v,n);console.log('PASS '+n);checks++;}
function slice(a,b){let i=src.indexOf(a),j=src.indexOf(b,i+a.length);assert(i>=0&&j>i,a);return src.slice(i,j);}
const roomInfo={code:'TEST1234',roomId:'room1',masterDid:'GM',masterBuild:'192',name:'Кампания',rulesData:null};
function profile(store=new Map(),did='GM',role='host'){
 let fail=false,online=true,sends=[],toasts=[];const document={getElementById:()=>null,addEventListener(){},querySelector:()=>null,querySelectorAll:()=>[]};
 const ctx=vm.createContext({window:{},document,localStorage:{getItem:k=>store.get(k)??null,setItem(k,v){if(fail)throw Error('quota');store.set(k,v);}},console:{warn(){},log:console.log},setTimeout:()=>1,clearTimeout(){},TextEncoder,TextDecoder});
 for(let i=1;i<=5;i++)vm.runInContext(read('data'+i+'.js'),ctx);
 vm.runInContext(read('app1.js'),ctx);const D=ctx.window.SW;
 D.tabs.bag={f:()=>'<div>личный</div>'};D.ic=()=>'';D.render=()=>{};D.mc=()=>{};D.mh=(t,b,f)=>[t,b,f].join('');D.modal=()=>{};D.toast=m=>toasts.push(m);D.SND={play(){}};
 // Load live calculation helpers used by party.js, with actual b190 catalogue.
 new Function('D',slice('  function unitW(it)', '  /* R12b: вещь лежит внутри')+slice('  D.carUsed = function','  /* R75-W2: причина')+slice('  D.gravWhy = function','  /* подпись переноски')+slice('  D.netGearRows=function','  D.netGearTakeWhy=')+'D.sizeName=function(s){return s;};')(D);
 D.GRAV_CAPS={m:10,l:6,xl:2};D.ZONES=[];D.findContainersFor=()=>[]; // explicit test adapter for profiles without equipped slot/container UI
 D.net={state:{room:'room1'},online:{state:{active:true,role,code:roomInfo.code,masterDid:'GM',sid:1},campaigns:()=>[roomInfo],selfDid:()=>did,partyConnected:()=>online,partySend(to,m){sends.push([to,clone(m)]);return Promise.resolve(true);},heroChanged(){}}};
 D.load();vm.runInContext(read('party.js'),ctx);
 return {D,store,sends,toasts,fail:x=>fail=x,online:x=>online=x};
}
let H=profile(),G=profile(new Map(),'P1','guest'),G2=profile(new Map(),'P2','guest');let host=H.D;
roomInfo.rulesData={rules:clone(host.S.rules),states:{},sig:host.rulesSig()};
function addHero(P,id){const d=P.D,c=d.norm(d.mk());c.id=id;c.name=id;c.locked=true;c.money=50;c.campaign={key:d.campaignKey(roomInfo),name:'Кампания',rev:1,data:clone(roomInfo.rulesData)};d.S.chars=[c];d.ui.id=id;d.ui.v='editor';d.ui.tab='bag';d.save();return c;}
let g=addHero(G,'hero1'),g2=addHero(G2,'hero2');
const r={id:'room1',name:'Кампания',rulesData:clone(roomInfo.rulesData),players:[{did:'P1',heroId:'hero1',heroName:'Первый',build:192},{did:'P2',heroId:'hero2',heroName:'Второй',build:192}]};const other={id:'room2',name:'Другая',rulesData:clone(roomInfo.rulesData),players:[]};host.S.rooms=[r,other];host.save();
const R=()=>host.S.rooms[0],P=()=>host.partyTest.party(R()),st=()=>P().storages[0];let serial=0;
function hostcmd(actor,type,fields={}){return host.partyTest.hostCommand(R(),actor,{id:'op'+(++serial),type,...fields});}
function viewTo(prof,did,ids=[],offset=0){const v=clone(host.partyTest.view(R(),did,ids,offset));prof.D.partyGuestMessage(roomInfo,v);return v;}
function pending(prof){return prof.D.partyTest.local(roomInfo,false).out.filter(o=>o.status==='pending');}
function sendFirst(prof,did){const cmd=clone(pending(prof)[0].command),res=host.partyTest.hostCommand(R(),did,cmd);return {cmd,res};}
function ack(prof,did){const o=pending(prof).find(x=>x.command.type==='deliveryAck');assert.ok(o,'ack exists');const cmd=clone(o.command),ret=host.partyTest.hostCommand(R(),did,cmd);viewTo(prof,did,[cmd.id]);return {cmd,ret};}

const master='@master',p1='P1',p2='P2',caps={xs:null,s:null,m:6,l:2,xl:0};
const price=G.D.gd('dagger').p;G.D.cur().money=10000;G.D.save();viewTo(G,p1);viewTo(G2,p2);
check('b192 linked guest can buy into chest',G.D.partyShopOption(G.D.cur()).includes('party:chest'));
let before=G.D.cur().money;
check('batch purchase reserves total cost once, no personal item created',G.D.partyShopBuy(G.D.cur(),'dagger',3,false)&&G.D.cur().money===before-3*price&&G.D.cur().ge.length===0&&pending(G).length===1);
let p=sendFirst(G,p1),size=st().items.length;
check('master accepts exact whole purchase as one receipt',p.res.ok&&st().items.reduce((n,x)=>n+x.bundle.root.qty,0)===3&&P().log.at(-1).action==='Куплено в сундук');
check('same remote command repeated cannot create stock twice',host.partyTest.hostCommand(R(),p1,p.cmd).ok&&st().items.length===size);
G=profile(G.store,p1,'guest');viewTo(G,p1,[p.cmd.id]);viewTo(G,p1,[p.cmd.id]);
check('reload before receipt retains exactly one debit and one final toast',G.D.S.chars[0].money===before-3*price&&pending(G).length===0&&G.toasts.length===1&&G.toasts[0].includes('Куплено'));
G.D.ui.id='hero1';let h=G.D.cur();h.money=0;G.D.save();
check('insufficient funds cannot submit purchase or mutate chest',!G.D.partyShopBuy(h,'dagger',1,false)&&G.D.cur().money===0&&pending(G).length===0&&st().items.length===size);
G.D.cur().money=10000;G.D.save();hostcmd(master,'settings',{mode:'free',steward:'',kg:0,caps});viewTo(G,p1);
check('known full chest refuses without debit or operation',!G.D.partyShopBuy(G.D.cur(),'dagger',2,false)&&G.D.cur().money===10000&&pending(G).length===0);
hostcmd(master,'settings',{mode:'free',steward:'',kg:20,caps});viewTo(G,p1);
check('purchase queued before concurrent capacity reduction',G.D.partyShopBuy(G.D.cur(),'dagger',2,false));let cmd=clone(pending(G)[0].command);
hostcmd(master,'settings',{mode:'free',steward:'',kg:0,caps});let nope=host.partyTest.hostCommand(R(),p1,cmd);check('master rejects entire batch after capacity changed',!nope.ok&&st().items.length===size);
G=profile(G.store,p1,'guest');G.D.ui.id='hero1';viewTo(G,p1,[cmd.id]);viewTo(G,p1,[cmd.id]);
check('rejection after F5 refunds total exactly once without creating item',G.D.cur().money===10000&&G.D.cur().ge.length===0&&pending(G).length===0&&G.toasts.length===1);
hostcmd(master,'settings',{mode:'free',steward:'',kg:100,caps});viewTo(G,p1);
check('independent equipment creates multiple portable records under one command',G.D.partyShopBuy(G.D.cur(),'leather',2,false)&&pending(G)[0].command.bundles.length===2);
let multi=clone(pending(G)[0].command),used=host.partyTest.usage(R(),P(),st()).kg,oldStock=st().items.length;
hostcmd(master,'settings',{mode:'free',steward:'',kg:used+14.5,caps});
check('partial fit of separate items rolls back the entire batch on the master',!host.partyTest.hostCommand(R(),p1,multi).ok&&st().items.length===oldStock);
viewTo(G,p1,[multi.id]);check('multi-record failure refunds all cost',G.D.cur().money===10000&&pending(G).length===0);
hostcmd(master,'settings',{mode:'free',steward:'',kg:20,caps});viewTo(G,p1);G.fail(true);
check('client quota failure leaves money and outbox untouched',!G.D.partyShopBuy(G.D.cur(),'dagger',1,false)&&G.D.cur().money===10000&&pending(G).length===0);G.fail(false);
check('old master cannot take b192 purchase',(()=>{roomInfo.masterBuild='191';let ok=G.D.partyShopBuy(G.D.cur(),'dagger',1,false);roomInfo.masterBuild='192';return !ok&&G.D.cur().money===10000;})());
let npc=host.norm(host.mk());npc.id='npc';npc.name='Купец';npc.locked=true;npc.money=10000;host.S.chars.push(npc);R().npcs=[{id:'full',heroId:npc.id,fighter:{name:'Купец'}}];host.save();check('full NPC can purchase direct to its campaign',host.partyShopBuy(npc,'dagger',2,false)&&host.get('npc').money===10000-2*price&&P().log.at(-1).actor==='Купец (NPC)');
let nb=host.get('npc').money,ns=st().items.length;H.fail(true);check('NPC storage failure atomically rolls back both sides',!host.partyShopBuy(host.get('npc'),'dagger',1,false)&&host.get('npc').money===nb&&st().items.length===ns);H.fail(false);
hostcmd(master,'settings',{mode:'free',steward:'',kg:0,caps});check('NPC full chest does not charge funds',!host.partyShopBuy(host.get('npc'),'dagger',1,false)&&host.get('npc').money===nb&&st().items.length===ns);
hostcmd(master,'settings',{mode:'free',steward:'',kg:20,caps});viewTo(G,p1);
h=G.D.cur();h.ge.push({uid:'split-ammo',id:'arrows',qty:3,slot:'',car:'',free:true,left:17,cap:30,ov:{note:'modified'},ench:{perm:{name:'test'}}});G.D.save();
let source=h.ge.at(-1),portion=G.D.splitStackRecord(h,source,1);check('local split divides aggregate ammunition and capacity without loss',portion&&source.qty===2&&portion.qty===1&&source.left+portion.left===17&&source.cap+portion.cap===30&&portion.ov.note==='modified'&&portion.ench.perm.name==='test'&&source.uid!==portion.uid&&source.splitKeep&&portion.splitKeep);
h.ge.push(portion);G.D.save();G=profile(G.store,p1,'guest');G.D.ui.id='hero1';check('separation marker and individual properties survive F5',G.D.cur().ge.filter(x=>x.splitKeep&&x.ov.note==='modified').length===2);
h=G.D.cur();let charged={uid:'charged',id:'dagger',qty:2,slot:'',car:'',ench:{charges:{left:2,max:4}}};h.ge.push(charged);check('charged magical instance cannot duplicate shared charge pool',!G.D.splitStackRecord(h,charged,1)&&charged.qty===2);
g=h.ge.find(x=>x.uid==='split-ammo');let q0=g.qty,left0=g.left,cap0=g.cap;viewTo(G,p1);
check('explicit split to chest uses durable partial transfer',G.D.partySplit(h,g.uid,1)&&pending(G).length===1&&G.D.cur().ge.find(x=>x.uid===g.uid).qty===q0-1);
cmd=clone(pending(G)[0].command);hostcmd(master,'settings',{mode:'free',steward:'',kg:0,caps});check('host rejects split after concurrent change',!host.partyTest.hostCommand(R(),p1,cmd).ok);
G=profile(G.store,p1,'guest');G.D.ui.id='hero1';viewTo(G,p1,[cmd.id]);viewTo(G,p1,[cmd.id]);g=G.D.cur().ge.find(x=>x.uid==='split-ammo');check('failed split after reload restores original stack quantity, ammo and cap exactly once',g.qty===q0&&g.left===left0&&g.cap===cap0&&pending(G).length===0);
hostcmd(master,'settings',{mode:'steward',steward:p2,kg:20,caps});hostcmd(p1,'withdraw',{hero:'hero1',kind:'item',qty:1,item:st().items[0].id});let v=host.partyTest.view(R(),p2,[],0),html=G2.D.partyTest.board(v,G2.D.cur(),roomInfo,false);
check('combined requests and journal collapsed, pending counter visible',html.includes('Запросы и журнал операций')&&html.includes('Необработано: 1')&&!html.includes('partyDecision')&&html.includes('aria-expanded="false"'));
G2.D.ui.partyJournal={[JSON.stringify(['sheet',G2.D.campaignKey(roomInfo),G2.D.cur().id])]:true};html=G2.D.partyTest.board(v,G2.D.cur(),roomInfo,false);check('expanded section retains approve/reject buttons and journal',html.includes('partyDecision')&&html.includes('Журнал операций')&&html.includes('aria-expanded="true"'));
console.log(checks+' b192 property checks passed');
