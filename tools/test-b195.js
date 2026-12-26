'use strict';
// b195 regression harness: real party module/catalogue, separate persistent profiles.
// Independent persistent profiles; deterministic simulated transport, no live MQTT/browser.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8'),src=read('app7.js');
const clone=x=>JSON.parse(JSON.stringify(x));let checks=0;
function check(n,v){assert.ok(v,n);console.log('PASS '+n);checks++;}
function slice(a,b){let i=src.indexOf(a),j=src.indexOf(b,i+a.length);assert(i>=0&&j>i,a);return src.slice(i,j);}
const roomInfo={code:'TEST1234',roomId:'room1',masterDid:'GM',masterBuild:'195',name:'Кампания',rulesData:null};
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
const r={id:'room1',name:'Кампания',rulesData:clone(roomInfo.rulesData),players:[{did:'P1',heroId:'hero1',heroName:'Первый',build:195},{did:'P2',heroId:'hero2',heroName:'Второй',build:195}]};const other={id:'room2',name:'Другая',rulesData:clone(roomInfo.rulesData),players:[]};host.S.rooms=[r,other];host.save();
const R=()=>host.S.rooms[0],P=()=>host.partyTest.party(R()),st=()=>P().storages[0];let serial=0;
function hostcmd(actor,type,fields={}){return host.partyTest.hostCommand(R(),actor,{id:'op'+(++serial),type,...fields});}
function viewTo(prof,did,ids=[],offset=0){const v=clone(host.partyTest.view(R(),did,ids,offset));prof.D.partyGuestMessage(roomInfo,v);return v;}
function pending(prof){return prof.D.partyTest.local(roomInfo,false).out.filter(o=>o.status==='pending');}
function sendFirst(prof,did){const cmd=clone(pending(prof)[0].command),res=host.partyTest.hostCommand(R(),did,cmd);return {cmd,res};}
function ack(prof,did){const o=pending(prof).find(x=>x.command.type==='deliveryAck');assert.ok(o,'ack exists');const cmd=clone(o.command),ret=host.partyTest.hostCommand(R(),did,cmd);viewTo(prof,did,[cmd.id]);return {cmd,ret};}

const master='@master',p1='P1',p2='P2',caps={xs:null,s:null,m:6,l:2,xl:0};


R().players.forEach(m=>m.heroRights={gear:true,money:true});hostcmd(master,'add',{kind:'money',qty:1000});const npc=host.norm(host.mk());npc.id='npc195';npc.name='Купец';npc.locked=true;npc.money=100;npc.vehicles=[{id:'npcvan',vid:'canoe',name:'Телега',items:[],ov:{load:10},speed:0,wounds:0,crits:[]}];host.S.chars.push(npc);R().npcs=[{id:'full',heroId:npc.id,fighter:{name:'Купец'}}];host.save();
const N=()=>host.get('npc195'),V=()=>G.D.cur().vehicles[0],stock=()=>st().items.reduce((n,x)=>n+x.bundle.root.qty,0);
let buy=(target,qty,pay='free',item='dagger')=>hostcmd(master,'masterBuy',{target,qty,pay,item});
check('master buys full batch into common chest from shared funds',buy({kind:'store',id:'chest'},3,'treasury').ok&&P().money===925&&stock()===3);
let before=P().money;check('master common purchase rejects insufficient capacity without debit',!buy({kind:'store',id:'chest'},100,'treasury').ok&&P().money===before&&stock()===3);
check('master provides NPC items without opening its sheet',buy({kind:'npc',id:'npc195'},2,'free').ok&&N().ge.reduce((n,x)=>n+x.qty,0)===2&&N().money===100);
check('NPC personal cargo purchase debit atomic and full bundle retained',buy({kind:'npc',id:'npc195',vehicle:'npcvan'},2,'personal').ok&&N().money===50&&N().vehicles[0].items[0].bundle.root.qty===2);
check('NPC insufficient cash cannot create second cargo entry',!buy({kind:'npc',id:'npc195',vehicle:'npcvan'},3,'personal').ok&&N().money===50&&N().vehicles[0].items.length===1);
let player={kind:'player',id:p1};let seq=hostcmd(master,'masterBuy',{id:'batch',item:'dagger',qty:3,pay:'treasury',target:player});check('remote master purchase reserves shared money once, waits for delivery',seq.ok&&seq.status==='delivery'&&P().money===850&&P().holds.length===1);
let repeat=host.partyTest.hostCommand(R(),master,{id:'batch',type:'masterBuy',item:'dagger',qty:3,pay:'treasury',target:player});check('idempotent remote master command',repeat.ok&&P().holds.length===1&&P().money===850);
check('other players not exposed to private personal delivery request',host.partyTest.view(R(),p2,[],0).holds.length===0&&!host.partyTest.view(R(),p2,[],0).requests.some(q=>q.kind==='shop'));
viewTo(G,p1);viewTo(G,p1);check('recipient persists exact batch once without personal debit',G.D.cur().ge.reduce((n,x)=>n+x.qty,0)===3&&G.D.cur().money===50);
G=profile(G.store,p1,'guest');G.D.ui.id='hero1';viewTo(G,p1);check('reload before ACK does not repeat master delivery',G.D.cur().ge.reduce((n,x)=>n+x.qty,0)===3);let receipt=ack(G,p1);check('ACK settles durable delivery without extra debit',receipt.ret.ok&&P().holds.length===0&&host.partyTest.hostCommand(R(),p1,receipt.cmd).ok);
check('personal-paid remote order accepted into queue',buy(player,3,'personal').ok);viewTo(G,p1);check('receiver rejects entire insufficient-funds batch',G.D.cur().money===50&&G.D.cur().ge.reduce((n,x)=>n+x.qty,0)===3);ack(G,p1);
check('personal-paid affordable batch debits exactly on recipient',buy(player,2,'personal').ok);viewTo(G,p1);viewTo(G,p1);check('no repeat item or money mutation',G.D.cur().money===0&&G.D.cur().ge.reduce((n,x)=>n+x.qty,0)===5);ack(G,p1);
let h=G.D.cur();h.campaign.data.rules.setting.carryRules=true;let oldQty=h.ge.reduce((n,x)=>n+x.qty,0),money=P().money;
check('master-paid delivery reserved although recipient capacity may fail',buy(player,2,'treasury').ok&&P().money===money-50);viewTo(G,p1);check('no capacity rejects whole batch and leaves original inventory',G.D.cur().ge.reduce((n,x)=>n+x.qty,0)===oldQty);ack(G,p1);check('shared treasury fully refunded once after rejection',P().money===money&&P().holds.length===0);
h=G.D.cur();h.campaign.data.rules.setting.carryRules=false;h.vehicles=[{id:'cart',vid:'canoe',name:'Личный',items:[{id:'dagger',qty:1}],ov:{load:5},speed:0,wounds:0,crits:[]}];G.D.save();
let snap=G.D.partyTest.garageSnapshot(h);host.partyHostMessage(R(),p1,{type:'get',ids:[],garage:snap});check('master-only personal garage snapshot accepted and not echoed to other guests',host.partyTest.getGarage(R(),p1).rows[0].id==='cart'&&!JSON.stringify(host.partyTest.view(R(),p2,[],0)).includes('Личный'));
check('master can buy directly to remote personal vehicle',buy({...player,vehicle:'cart'},2,'free').ok);viewTo(G,p1);viewTo(G,p1);check('cargo receives full portable batch exactly once; legacy row maintained',V().items.length===2&&V().items[0].qty===1&&V().items[1].bundle.root.qty===2);ack(G,p1);
G=profile(G.store,p1,'guest');G.D.ui.id='hero1';check('full cargo bundle and legacy row survive F5',V().items.length===2&&V().items[1].bundle.root.qty===2);
let c=G.D.cur();c.ge.push({uid:'mod',id:'dagger',qty:2,slot:'',car:'',free:false,ov:{note:'личный'},ench:{perm:{name:'magic'}}});check('personal full stack transfer into same cargo preserves explicit properties',G.D.vehicleCargoSource(c,V(),'mod',2)&&V().items.at(-1).bundle.root.ov.note==='личный');
let row=V().items.at(-1);check('personal withdrawal of one unit retains modification and exact remaining quantity',G.D.vehicleCargoTake(c,V(),row.uid,1)&&V().items.at(-1).qty===1&&c.ge.some(g=>g.ov?.note==='личный'&&g.ench.perm.name==='magic'));
G.D.save();snap=G.D.partyTest.garageSnapshot(c);host.partyTest.saveGarage(R(),p1,snap);
let edit={name:'Новое имя',price:100,ov:{load:8},speed:2,wounds:1,crits:['тест']},stamp=snap.rows[0].stamp;
check('master remote personal vehicle edit targets exact cached version',hostcmd(master,'masterGarage',{target:player,action:'edit',vehicle:'cart',expected:stamp,edit}).ok);V().speed=3;G.D.save();viewTo(G,p1);check('stale remote edit refuses without overwriting newer local state',V().speed===3&&V().name==='Личный');ack(G,p1);
snap=G.D.partyTest.garageSnapshot(G.D.cur());host.partyTest.saveGarage(R(),p1,snap);
check('fresh remote edit queues and changes only after receipt',hostcmd(master,'masterGarage',{target:player,action:'edit',vehicle:'cart',expected:snap.rows[0].stamp,edit}).ok);viewTo(G,p1);check('valid edit applied exactly',V().speed===2&&V().name==='Новое имя'&&V().ov.load===8);ack(G,p1);
check('master adds personal transport for player from treasury',hostcmd(master,'masterGarage',{target:player,action:'add',spec:{vid:'canoe',name:'Новая лодка',price:100,pay:'treasury'}}).ok);viewTo(G,p1);viewTo(G,p1);check('new personal vehicle appears only once at recipient',G.D.cur().vehicles.length===2&&G.D.cur().vehicles[1].name==='Новая лодка');ack(G,p1);
G.D.cur().campaign.data.rules.setting.carryRules=true;G.D.save();snap=G.D.partyTest.garageSnapshot(G.D.cur());host.partyTest.saveGarage(R(),p1,snap);
check('delete personal cargo queues only with exact version',hostcmd(master,'masterGarage',{target:player,action:'delete',vehicle:'cart',expected:snap.rows[0].stamp}).ok);viewTo(G,p1);check('delete cannot drop cargo when recipient lacks space',G.D.cur().vehicles.length===2&&V().items.length===3);ack(G,p1);
R().players[0].heroRights.gear=false;check('master permission enforced on host before delivery',!buy(player,1,'free').ok);
R().players[0].heroRights.gear=true;roomInfo.rights={gear:false,money:false};check('queued remote request checked again against recipient permission',buy(player,1,'free').ok);viewTo(G,p1);check('receiver refuses after rights revoked',G.D.partyTest.local(roomInfo,false).delivery.at(-1).received===false);ack(G,p1);

// A failed local cargo move must restore source even when called outside the UI transaction.
let h2=G.D.cur();h2.campaign.data.rules.setting.carryRules=false;h2.ge.push({uid:'large-qty',id:'dagger',qty:1000,slot:'',car:'',free:false,ov:{note:'keep'}});let pre=JSON.stringify(h2.ge);
check('failed full cargo move rolls back source even at lower helper entry',!G.D.vehicleCargoSource(h2,V(),'large-qty',1000)&&JSON.stringify(h2.ge)===pre);
R().players[0].heroRights.gear=true;roomInfo.rights={gear:true,money:true};
let by=G.D.partyTest.garageSnapshot(h2);host.partyHostMessage(R(),p1,{type:'get',ids:[],garage:{...by,hero:'wrong'}});
check('mismatched hero snapshot cannot replace authorized snapshot',host.partyTest.getGarage(R(),p1).hero==='hero1');
R().players[0].heroRights.gear=false;host.partyHostMessage(R(),p1,{type:'get',ids:[]});
check('revoked rights remove stale master garage projection',!host.partyTest.getGarage(R(),p1)&&!R().partyGarage.some(x=>x.did===p1));
console.log(checks+' b195 property checks passed');
