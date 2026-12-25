'use strict';
// Actual party module, real catalogue/state and selected live carry helpers.
// Independent persistent profiles; deterministic simulated transport, no live MQTT/browser.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8'),src=read('app7.js');
const clone=x=>JSON.parse(JSON.stringify(x));let checks=0;
function check(n,v){assert.ok(v,n);console.log('PASS '+n);checks++;}
function slice(a,b){let i=src.indexOf(a),j=src.indexOf(b,i+a.length);assert(i>=0&&j>i,a);return src.slice(i,j);}
const roomInfo={code:'TEST1234',roomId:'room1',masterDid:'GM',masterBuild:'190',name:'Кампания',rulesData:null};
function profile(store=new Map(),did='GM',role='host'){
 let fail=false,online=true,sends=[],toasts=[];const document={getElementById:()=>null,addEventListener(){},querySelector:()=>null,querySelectorAll:()=>[]};
 const ctx=vm.createContext({window:{},document,localStorage:{getItem:k=>store.get(k)??null,setItem(k,v){if(fail)throw Error('quota');store.set(k,v);}},console:{warn(){},log:console.log},setTimeout:()=>1,clearTimeout(){},TextEncoder,TextDecoder});
 for(let i=1;i<=5;i++)vm.runInContext(read('data'+i+'.js'),ctx);
 vm.runInContext(read('app1.js'),ctx);const D=ctx.window.SW;
 D.tabs.bag={f:()=>'<div>личный</div>'};D.ic=()=>'';D.render=()=>{};D.toast=m=>toasts.push(m);D.SND={play(){}};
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
const r={id:'room1',name:'Кампания',rulesData:clone(roomInfo.rulesData),players:[{did:'P1',heroId:'hero1',heroName:'Первый'},{did:'P2',heroId:'hero2',heroName:'Второй'}]};const other={id:'room2',name:'Другая',rulesData:clone(roomInfo.rulesData),players:[]};host.S.rooms=[r,other];host.save();
const R=()=>host.S.rooms[0],P=()=>host.partyTest.party(R()),st=()=>P().storages[0];let serial=0;
function hostcmd(actor,type,fields={}){return host.partyTest.hostCommand(R(),actor,{id:'op'+(++serial),type,...fields});}
function viewTo(prof,did,ids=[],offset=0){const v=clone(host.partyTest.view(R(),did,ids,offset));prof.D.partyGuestMessage(roomInfo,v);return v;}
function pending(prof){return prof.D.partyTest.local(roomInfo,false).out.filter(o=>o.status==='pending');}
function sendFirst(prof,did){const cmd=clone(pending(prof)[0].command),res=host.partyTest.hostCommand(R(),did,cmd);return {cmd,res};}
function ack(prof,did){const o=pending(prof).find(x=>x.command.type==='deliveryAck');assert.ok(o,'ack exists');const cmd=clone(o.command),ret=host.partyTest.hostCommand(R(),did,cmd);viewTo(prof,did,[cmd.id]);return {cmd,ret};}
const master='@master',p1='P1',p2='P2';
check('legacy room starts with free independent 20 kg chest and no treasure',P().mode==='free'&&st().kg===20&&st().caps.m===6&&st().items.length===0&&host.partyTest.party(other).money===0);
const rope=host.partyTest.makeBundle('rope',2);check('portable catalogue and quantity use actual weight',rope&&host.partyTest.validBundle(rope)&&host.partyTest.fits(R(),P(),st(),rope));
check('master adds treasure and money independent of character',hostcmd(master,'add',{kind:'item',qty:2,bundle:rope}).ok&&hostcmd(master,'add',{kind:'money',qty:100}).ok&&P().money===100&&st().items.length===1);
check('base mode denies more than 20 kg',!hostcmd(master,'add',{kind:'item',qty:1,bundle:host.partyTest.makeBundle('rope',1)}).ok&&st().items.length===1);
check('room 2 remains independent',host.partyTest.party(host.S.rooms[1]).money===0&&host.partyTest.party(host.S.rooms[1]).storages[0].items.length===0);
viewTo(G,p1);viewTo(G2,p2);
check('guest bag exposes common inventory separately',G.D.tabs.bag.f(g,{}).includes('Общий инвентарь'));
check('guest deposit persists removal and outbox atomically',G.D.partyTest.queue(roomInfo,g,{type:'deposit',kind:'money',qty:20})&&G.D.cur().money===30&&pending(G).length===1);
const dep=sendFirst(G,p1);check('deposit applied once; duplicate receipt returns without changing money',dep.res.ok&&P().money===120&&host.partyTest.hostCommand(R(),p1,dep.cmd).ok&&P().money===120);
G=profile(G.store,p1,'guest');viewTo(G,p1,[dep.cmd.id]);check('guest F5 after lost response does not double-debit and clears outbox',G.D.S.chars[0].money===30&&pending(G).length===0);
const item=st().items[0].id;
check('first simultaneous withdrawal reserves last items',hostcmd(p1,'withdraw',{hero:'hero1',kind:'item',qty:2,item}).ok&&P().holds.length===1&&st().items.length===0);
check('second competing withdrawal denied against actual stock',!hostcmd(p2,'withdraw',{hero:'hero2',kind:'item',qty:1,item}).ok&&P().holds.length===1);
const v1=viewTo(G,p1);check('recipient receives exact reserved bundle and records durable ack',G.D.S.chars[0].ge.some(x=>x.id==='rope'&&x.qty===2)&&pending(G).some(x=>x.command.type==='deliveryAck'));
G=profile(G.store,p1,'guest');G.D.partyGuestMessage(roomInfo,v1);check('replayed old delivery after F5 never duplicates item',G.D.S.chars[0].ge.filter(x=>x.id==='rope').reduce((n,x)=>n+x.qty,0)===2);
const done=ack(G,p1);check('host ACK finalizes once, retry stays idempotent',done.ret.ok&&P().holds.length===0&&host.partyTest.hostCommand(R(),p1,done.cmd).ok&&P().holds.length===0);
check('host F5 retains property and durable receipts',(()=>{H=profile(H.store);host=H.D;return P().money===120&&host.partyTest.hostCommand(R(),p1,dep.cmd).ok&&P().money===120;})());
const caps={xs:null,s:null,m:6,l:2,xl:0};check('master may assign steward, guest cannot change access',hostcmd(master,'settings',{mode:'steward',steward:p2,kg:20,caps}).ok&&!hostcmd(p1,'settings',{hero:'hero1',mode:'free',steward:'',kg:20,caps}).ok&&P().mode==='steward');
check('ordinary member requests rather than directly drawing treasury',hostcmd(p1,'withdraw',{hero:'hero1',kind:'money',qty:100}).status==='pending'&&P().money===120);
const request=P().requests.at(-1).id;check('ordinary member cannot approve own request',!hostcmd(p1,'approve',{hero:'hero1',request}).ok&&P().money===120);
check('steward may approve and reserve by actual balance',hostcmd(p2,'approve',{hero:'hero2',request}).ok&&P().money===20&&P().holds.length===1);
check('steward and master cannot reserve already reserved funds',!hostcmd(master,'grant',{kind:'money',qty:21,to:p2}).ok&&P().money===20);
viewTo(G,p1);ack(G,p1);check('approved funds reach only the requested hero',G.D.S.chars[0].money===130&&G2.D.S.chars[0].money===50&&P().holds.length===0);
check('request can be rejected without spending',hostcmd(p1,'withdraw',{hero:'hero1',kind:'money',qty:10}).status==='pending'&&hostcmd(p2,'reject',{hero:'hero2',request:P().requests.at(-1).id}).ok&&P().money===20);
check('master can assign addressed treasure and steward can distribute remaining funds',hostcmd(master,'grant',{kind:'money',qty:5,to:p2}).ok&&hostcmd(p2,'grant',{hero:'hero2',kind:'money',qty:5,to:p1}).ok&&P().money===10);
viewTo(G2,p2);ack(G2,p2);viewTo(G,p1);ack(G,p1);
check('unlinked or forged hero cannot initiate movement',!hostcmd(p1,'deposit',{hero:'hero2',kind:'money',qty:10}).ok&&P().money===10);
// Extended storage with actual known sizes, no parallel custom taxonomy.
R().rulesData.rules.setting.carryRules=true;roomInfo.rulesData.rules.setting.carryRules=true;
G.D.S.chars[0].campaign.data.rules.setting.carryRules=true;G.D.save();
const medium=host.gd('shortSword'),large=host.gd('greatSword'),small=host.gd('dagger');host.S.custom.gear.push({id:'u_huge',n:'Огромный предмет',c:'misc',sz:'xl',w:1});const huge=host.gd('u_huge');assert.ok(medium&&large&&huge&&small);
check('extended mode accepts six medium, two large and rejects extra',hostcmd(master,'add',{kind:'item',qty:6,bundle:host.partyTest.makeBundle(medium.id,6)}).ok&&hostcmd(master,'add',{kind:'item',qty:2,bundle:host.partyTest.makeBundle(large.id,2)}).ok&&!hostcmd(master,'add',{kind:'item',qty:1,bundle:host.partyTest.makeBundle(medium.id,1)}).ok);
check('huge zero and unlimited small use existing classification',!hostcmd(master,'add',{kind:'item',qty:1,bundle:host.partyTest.makeBundle(huge.id,1)}).ok&&hostcmd(master,'add',{kind:'item',qty:10000,bundle:host.partyTest.makeBundle(small.id,10000)}).ok);
const reduced={xs:null,s:null,m:2,l:1,xl:0};check('lower limits retain existing items and deny further deposits',hostcmd(master,'settings',{mode:'free',steward:'',kg:20,caps:reduced}).ok&&host.partyTest.usage(R(),P(),st()).m===6&&!hostcmd(master,'add',{kind:'item',qty:1,bundle:host.partyTest.makeBundle(medium.id,1)}).ok);
const medRow=st().items.find(e=>e.bundle.root.id===medium.id);
check('no-place withdrawal is initially held, not given away to another player',hostcmd(p1,'withdraw',{hero:'hero1',kind:'item',qty:1,item:medRow.id}).ok&&P().holds.length===1);
viewTo(G,p1);check('recipient without storage rejects delivery without dropping anything on ground',pending(G).find(o=>o.command.type==='deliveryAck').command.received===false&&G.D.S.chars[0].ground.length===0);ack(G,p1);
check('failed placement restores reserved item even above lowered limit',P().holds.length===0&&host.partyTest.usage(R(),P(),st()).m===6);
check('failed durable host write rolls back entire mutation',(()=>{let n=P().money;H.fail(true);let ret=hostcmd(master,'add',{kind:'money',qty:5});H.fail(false);return ret===null&&P().money===n;})());
check('offline guest cannot start new escrow',(()=>{G.online(false);let n=G.D.S.chars[0].money,ok=G.D.partyTest.queue(roomInfo,G.D.S.chars[0],{type:'deposit',kind:'money',qty:1});G.online(true);return !ok&&G.D.S.chars[0].money===n;})());
// Item transfer with complete modified stack and ammo state, custom definition collision.
let gh=G.D.S.chars[0];gh.campaign.data.rules.setting.carryRules=false;G.D.S.custom.gear.push({id:'u_test',n:'Моя вещь',c:'misc',sz:'xs',w:0.1,p:10,cons:1,uses:3});gh.ge.push({uid:'original',id:'u_test',qty:2,slot:'',car:'',free:false,left:5,mag:null,ov:{n:'Особая вещь',w:0.2,note:'история'},ench:{perm:{name:'магия'}},instance:true});G.D.save();
viewTo(G,p1);check('modified partial-use stack can be transferred whole',G.D.partyTest.queue(roomInfo,gh,{type:'deposit',kind:'item',qty:2,item:'original'}));const dep2=sendFirst(G,p1);check('master preserves complete per-instance record',dep2.res.ok&&st().items.some(e=>e.bundle.root.ov&&e.bundle.root.ov.note==='история'&&e.bundle.root.left===5&&e.bundle.root.qty===2&&e.bundle.root.ench.perm.name==='магия'));viewTo(G,p1,[dep2.cmd.id]);
G2.D.S.custom.gear.push({id:'u_test',n:'Другая вещь',c:'misc',sz:'xs',w:2});G2.D.save();const mod=st().items.find(e=>e.bundle.root.id==='u_test');check('different local catalogue does not block addressed transfer',hostcmd(master,'grant',{kind:'item',qty:2,item:mod.id,to:p2}).ok);viewTo(G2,p2);ack(G2,p2);const arrived=G2.D.S.chars[0].ge.find(g=>g.ov&&g.ov.note==='история');check('collision remaps definition without modifying existing custom item',arrived&&arrived.id!=='u_test'&&arrived.left===5&&arrived.qty===2&&G2.D.gd(arrived.id).n==='Моя вещь'&&G2.D.gd('u_test').n==='Другая вещь');
check('receipt and actor history are retained',P().log.some(l=>l.action==='Получено'&&l.actor==='Второй')&&P().log.some(l=>l.action==='Внесено'&&l.actor==='Первый'));
// A real worn backpack is a valid destination under the extended rules.
let gh2=G.D.S.chars[0];gh2.campaign.data.rules.setting.carryRules=true;gh2.ge.push({uid:'pack',id:'backpack',qty:1,slot:'worn',car:'',instance:true});G.D.save();
const liveMedium=st().items.find(e=>e.bundle.root.id===medium.id);check('suitable worn carrier permits retrieval in extended mode',hostcmd(p1,'withdraw',{hero:'hero1',kind:'item',qty:1,item:liveMedium.id}).ok);viewTo(G,p1);check('existing carrier placement stores the received entry, not on ground',G.D.S.chars[0].ge.some(x=>x.id===medium.id&&x.car==='pack')&&pending(G).find(x=>x.command.type==='deliveryAck').command.received);ack(G,p1);
// Deposit escrow persists over F5; if capacity changes before the host acts,
// the rejection restores the original record safely without duplicating it.
G.D.S.chars[0].campaign.data.rules.setting.carryRules=false;G.D.S.chars[0].ge.push({uid:'raceitem',id:small.id,qty:1,slot:'',car:'',instance:true,ov:{note:'race receipt'}});G.D.save();viewTo(G,p1);
check('deposit of available small item queues before a concurrent limit change',G.D.partyTest.queue(roomInfo,G.D.S.chars[0],{type:'deposit',kind:'item',qty:1,item:'raceitem'}));let raceCmd=clone(pending(G)[0].command);check('in-flight escrow is persisted outside personal inventory',!G.D.S.chars[0].ge.some(x=>x.uid==='raceitem')&&JSON.parse(G.store.get(G.D.KEY)).partyLocal[0].out.some(o=>o.command.id===raceCmd.id));
G=profile(G.store,p1,'guest');check('master can reduce small-item limit during disconnected transfer',hostcmd(master,'settings',{mode:'free',steward:'',kg:20,caps:{...reduced,s:0}}).ok);const deny=host.partyTest.hostCommand(R(),p1,raceCmd);check('master rechecks capacity against authoritative current limits',deny&&!deny.ok);viewTo(G,p1,[raceCmd.id]);check('rejected escrow after F5 restores exact item once',G.D.S.chars[0].ge.filter(x=>x.ov&&x.ov.note==='race receipt').length===1&&pending(G).length===0);viewTo(G,p1,[raceCmd.id]);check('replay of rejected receipt cannot refund twice',G.D.S.chars[0].ge.filter(x=>x.ov&&x.ov.note==='race receipt').length===1);

check('guest quota failure cannot subtract local money or queue a transfer',(()=>{let n=G.D.S.chars[0].money,l=pending(G).length;G.fail(true);const ok=G.D.partyTest.queue(roomInfo,G.D.S.chars[0],{type:'deposit',kind:'money',qty:1});G.fail(false);return !ok&&G.D.S.chars[0].money===n&&pending(G).length===l;})());
check('master grants one unit of money for recovery test',hostcmd(master,'grant',{kind:'money',qty:1,to:p1}).ok);const lostView=clone(host.partyTest.view(R(),p1,[],0)),beforeFail=G.D.S.chars[0].money;G.fail(true);G.D.partyGuestMessage(roomInfo,lostView);G.fail(false);
check('recipient persistence refusal never credits the hero before recording delivery',G.D.S.chars[0].money===beforeFail&&P().holds.length===1);G=profile(G.store,p1,'guest');G.D.partyGuestMessage(roomInfo,lostView);ack(G,p1);check('retry after quota failure and F5 credits exactly once',G.D.S.chars[0].money===beforeFail+1&&P().holds.length===0);
console.log(checks+' party property checks passed');
