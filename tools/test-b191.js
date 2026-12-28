'use strict';
// b191 regression harness: real party module/catalogue, separate persistent profiles.
// Independent persistent profiles; deterministic simulated transport, no live MQTT/browser.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8'),src=read('app7.js');
const clone=x=>JSON.parse(JSON.stringify(x));let checks=0;
function check(n,v){assert.ok(v,n);console.log('PASS '+n);checks++;}
function slice(a,b){let i=src.indexOf(a),j=src.indexOf(b,i+a.length);assert(i>=0&&j>i,a);return src.slice(i,j);}
const roomInfo={code:'TEST1234',roomId:'room1',masterDid:'GM',masterBuild:'191',name:'Кампания',rulesData:null};
function profile(store=new Map(),did='GM',role='host'){
 let fail=false,online=true,sends=[],toasts=[];const document={getElementById:()=>null,addEventListener(){},querySelector:()=>null,querySelectorAll:()=>[]};
 const ctx=vm.createContext({window:{},document,localStorage:{getItem:k=>store.get(k)??null,setItem(k,v){if(fail)throw Error('quota');store.set(k,v);}},console:{warn(){},log:console.log},setTimeout:()=>1,clearTimeout(){},TextEncoder,TextDecoder});
 for(let i=1;i<=5;i++)vm.runInContext(read('data'+i+'.js'),ctx);
 vm.runInContext(read('app1.js'),ctx);const D=ctx.window.SW;
 D.tabs.bag={f:()=>'<div>личный</div>'};D.ic=()=>'';D.render=()=>{};D.mc=()=>{};D.mh=(t,b,f)=>[t,b,f].join('');D.modal=()=>{};D.toast=m=>toasts.push(m);D.SND={play(){}};
 // Load live calculation helpers used by party.js, with actual b190 catalogue.
 new Function('D',slice('  function unitW(it)', '  /* R12b: вещь лежит внутри')+slice('  D.carUsed = function','  /* R75-W2: причина')+slice('  function gravWeight','  /* подпись переноски')+slice('  D.netGearRows=function','  D.netGearTakeWhy=')+'D.sizeName=function(s){return s;};')(D);
 D.GRAV_CAPS={m:10,l:6,xl:2};D.ZONES=[];D.findContainersFor=()=>[]; // explicit test adapter for profiles without equipped slot/container UI
 D.net={state:{room:'room1'},online:{state:{active:true,role,code:roomInfo.code,masterDid:'GM',sid:1},campaigns:()=>[roomInfo],selfDid:()=>did,partyConnected:()=>online,partySend(to,m){sends.push([to,clone(m)]);return Promise.resolve(true);},heroChanged(){}}};
 D.load();vm.runInContext(read('party.js'),ctx);
 return {D,store,sends,toasts,fail:x=>fail=x,online:x=>online=x};
}
let H=profile(),G=profile(new Map(),'P1','guest'),G2=profile(new Map(),'P2','guest');let host=H.D;
roomInfo.rulesData={rules:clone(host.S.rules),states:{},sig:host.rulesSig()};
function addHero(P,id){const d=P.D,c=d.norm(d.mk());c.id=id;c.name=id;c.locked=true;c.money=50;c.campaign={key:d.campaignKey(roomInfo),name:'Кампания',rev:1,data:clone(roomInfo.rulesData)};d.S.chars=[c];d.ui.id=id;d.ui.v='editor';d.ui.tab='bag';d.save();return c;}
let g=addHero(G,'hero1'),g2=addHero(G2,'hero2');
const r={id:'room1',name:'Кампания',rulesData:clone(roomInfo.rulesData),players:[{did:'P1',heroId:'hero1',heroName:'Первый',build:191},{did:'P2',heroId:'hero2',heroName:'Второй',build:191}]};const other={id:'room2',name:'Другая',rulesData:clone(roomInfo.rulesData),players:[]};host.S.rooms=[r,other];host.save();
const R=()=>host.S.rooms[0],P=()=>host.partyTest.party(R()),st=()=>P().storages[0];let serial=0;
function hostcmd(actor,type,fields={}){return host.partyTest.hostCommand(R(),actor,{id:'op'+(++serial),type,...fields});}
function viewTo(prof,did,ids=[],offset=0){const v=clone(host.partyTest.view(R(),did,ids,offset));prof.D.partyGuestMessage(roomInfo,v);return v;}
function pending(prof){return prof.D.partyTest.local(roomInfo,false).out.filter(o=>o.status==='pending');}
function sendFirst(prof,did){const cmd=clone(pending(prof)[0].command),res=host.partyTest.hostCommand(R(),did,cmd);return {cmd,res};}
function ack(prof,did){const o=pending(prof).find(x=>x.command.type==='deliveryAck');assert.ok(o,'ack exists');const cmd=clone(o.command),ret=host.partyTest.hostCommand(R(),did,cmd);viewTo(prof,did,[cmd.id]);return {cmd,ret};}
const master='@master',p1='P1',p2='P2';
const caps={xs:null,s:null,m:6,l:2,xl:0};
hostcmd(master,'add',{kind:'money',qty:100});
hostcmd(master,'add',{kind:'item',qty:1,bundle:host.partyTest.makeBundle('dagger',1)});
viewTo(G,p1);viewTo(G2,p2);
let v=host.partyTest.view(R(),p1,[],0);G.D.ui.partyStores={[JSON.stringify(['sheet',G.D.campaignKey(roomInfo),g.id])+'|chest']:true};let html=G.D.partyTest.board(v,g,roomInfo,false);
check('B190-01 shared stock renders personal inventory row classes and compact amount/actions',html.includes('eqrow party-item')&&html.includes('eqmain')&&html.includes('party-qty')&&html.includes('Описание'));
check('B190-02 removed separate deposit list but kept treasury and pending operations',!html.includes('Внести из личного инвентаря')&&html.includes('Общая казна')&&html.includes('Внести деньги'));
check('B190-03 journal hidden by default without deleting history',html.includes('aria-expanded="false"')&&!html.includes('Добыча добавлена')&&v.log.length===2);
G.D.ui.partyJournal={[JSON.stringify(['sheet',G.D.campaignKey(roomInfo),g.id])]:true};html=G.D.partyTest.board(v,g,roomInfo,false);
check('B190-03 expansion displays existing operations; state not written into campaign',html.includes('Добыча добавлена')&&html.includes('aria-expanded="true"')&&P().log.length===2);
g.ge.push({uid:'movestack',id:'dagger',qty:3,slot:'',car:'',free:true,ov:{note:'личная история'},instance:true});
check('B190-02 existing selector exposes chest for ready owned item',G.D.partyMoveOption(g,g.ge.at(-1)).includes('party:chest'));
g.ge.at(-1).slot='hand1';check('B190-02 equipped item cannot be moved through selector',G.D.partyMoveOption(g,g.ge.at(-1))==='');g.ge.at(-1).slot='';
G.online(false);check('B190-02 offline option disabled',G.D.partyMoveOption(g,g.ge.at(-1)).includes('disabled'));G.D.tabs.bag.f(g,{});G.online(true);let paints=0;G.D.render=()=>{paints++;};viewTo(G,p1);check('same revision after reconnect refreshes a rendered offline selector',paints===1&&!G.D.partyMoveOption(g,g.ge.at(-1)).includes('disabled'));G.D.render=()=>{};
G.toasts.length=0;check('B190-05 queue of ordinary deposit is silent',G.D.partyTest.queue(roomInfo,g,{type:'deposit',kind:'item',qty:2,item:'movestack'})&&G.toasts.length===0);
let dep=sendFirst(G,p1);viewTo(G,p1,[dep.cmd.id]);check('B190-05 deposit one final toast and precise partial stack',G.toasts.length===1&&G.toasts[0].startsWith('Внесено')&&G.D.cur().ge.find(x=>x.uid==='movestack').qty===1&&st().items.some(e=>e.bundle.root.qty===2&&e.bundle.root.ov.note==='личная история'));
viewTo(G,p1,[dep.cmd.id]);check('replayed successful deposit receipt adds no toast',G.toasts.length===1);
G.toasts.length=0;let item=st().items[0].id;
check('free withdrawal queue silent',G.D.partyTest.queue(roomInfo,G.D.cur(),{type:'withdraw',kind:'item',qty:1,item}));
let wd=sendFirst(G,p1);viewTo(G,p1,[wd.cmd.id]);check('free withdrawal gives just one final receipt toast',G.toasts.length===1&&G.toasts[0].startsWith('Получено'));ack(G,p1);check('delivery acknowledgement not shown as second toast',G.toasts.length===1);
hostcmd(master,'settings',{mode:'steward',steward:p2,kg:20,caps});viewTo(G,p1);viewTo(G2,p2);G.toasts.length=G2.toasts.length=H.toasts.length=0;
G.D.partyTest.queue(roomInfo,G.D.cur(),{type:'withdraw',kind:'money',qty:5});let req=sendFirst(G,p1);viewTo(G,p1,[req.cmd.id]);viewTo(G2,p2);viewTo(G2,p2);
check('steward request emits exactly one requester and one steward notification',G.toasts.length===1&&G.toasts[0].includes('Запрос отправлен')&&G2.toasts.length===1&&G2.toasts[0].includes('Новый запрос')&&H.toasts.length===0);
hostcmd(p2,'approve',{hero:'hero2',request:P().requests.at(-1).id});viewTo(G,p1);ack(G,p1);check('approved request emits one additional final toast',G.toasts.length===2&&G.toasts[1].startsWith('Получено'));
G.toasts.length=0;G.D.partyTest.queue(roomInfo,G.D.cur(),{type:'withdraw',kind:'money',qty:5});req=sendFirst(G,p1);viewTo(G,p1,[req.cmd.id]);hostcmd(p2,'reject',{hero:'hero2',request:P().requests.at(-1).id});viewTo(G,p1);viewTo(G,p1);check('rejection one final toast after request',G.toasts.length===2&&G.toasts[1].includes('отклонён'));
// When local placement fails, a durable delivery receipt and subsequent
// rejected request represent the same outcome, not two UI notifications.
G.D.cur().campaign.data.rules.setting.carryRules=true;G.toasts.length=0;
G.D.partyTest.queue(roomInfo,G.D.cur(),{type:'withdraw',kind:'item',qty:1,item:st().items[0].id});
let noPlace=sendFirst(G,p1);viewTo(G,p1,[noPlace.cmd.id]);hostcmd(p2,'approve',{hero:'hero2',request:P().requests.at(-1).id});viewTo(G,p1);ack(G,p1);viewTo(G,p1);
check('failed placement of approved request emits one final error, no duplicate on ACK',G.toasts.length===2&&G.toasts[0].includes('Запрос отправлен')&&G.toasts[1].includes('Нет места')&&P().requests.at(-1).status==='rejected');
G.D.cur().campaign.data.rules.setting.carryRules=false;
G.toasts.length=0;check('invalid item deposit produces one error not two',!G.D.partyTest.queue(roomInfo,G.D.cur(),{type:'deposit',kind:'item',item:'missing',qty:1})&&G.toasts.length===1&&G.toasts[0].includes('не найдена'));
// NPCs are full local sheets, linked by room.npcs; simplified fighters have no heroId.
let npc=host.norm(host.mk());npc.id='npc1';npc.name='Купец';npc.locked=true;npc.money=20;npc.ge.push({uid:'npcgear',id:'dagger',qty:2,slot:'',car:'',free:true,ov:{note:'NPC'},instance:true});host.S.chars.push(npc);R().npcs=[{id:'full',heroId:npc.id,fighter:{name:'Купец'}},{id:'small',fighter:{name:'Волк'}}];host.save();
const N=()=>host.get('npc1');const t=(fields)=>host.partyTest.npcTransfer(R(),N(),fields);
check('B190-04 full NPC uses existing link and has two inventory tabs',host.partyTest.npcRoom(N())===R()&&host.tabs.bag.f(N(),{}).includes('Общий инвентарь'));
const plain=host.norm(host.mk());plain.locked=true;check('unlinked sheet/simple creature never gets party tabs',!host.partyTest.npcRoom(plain)&&!host.tabs.bag.f(plain,{}).includes('Общий инвентарь'));
check('NPC personal inventory selector contains chest',host.partyMoveOption(N(),N().ge[0]).includes('party:chest'));
const bal=P().money;check('NPC may deposit its own money under master rights even with steward mode',t({type:'deposit',kind:'money',qty:7}).ok&&N().money===13&&P().money===bal+7);
const npcMoney=t({type:'withdraw',kind:'money',qty:3});
check('NPC requests money and receives it atomically after approval',npcMoney.status==='pending'&&N().money===13&&P().money===bal+7&&
  hostcmd(master,'approve',{request:P().requests.at(-1).id}).ok&&N().money===16&&P().money===bal+4);
check('NPC deposits precise modified quantity and personal row decreases',t({type:'deposit',kind:'item',item:'npcgear',qty:1}).ok&&N().ge[0].qty===1&&st().items.some(e=>e.bundle.root.ov?.note==='NPC'));
let npcItem=st().items.find(e=>e.bundle.root.ov?.note==='NPC').id;
const npcGear=t({type:'withdraw',kind:'item',item:npcItem,qty:1});
check('NPC receives approved item with individual properties and quantity',npcGear.status==='pending'&&st().items.some(e=>e.id===npcItem)&&
  hostcmd(master,'approve',{request:P().requests.at(-1).id}).ok&&N().ge.filter(x=>x.ov?.note==='NPC').reduce((n,x)=>n+x.qty,0)===2);
hostcmd(master,'settings',{mode:'free',steward:'',kg:20,caps});
host.S.rules.setting.carryRules=true;let stock=st().items[0].id;check('NPC with no space refuses without removing stock or spawning ground object',!t({type:'withdraw',kind:'item',item:stock,qty:1}).ok&&st().items.some(e=>e.id===stock)&&N().ground.length===0);
host.S.rules.setting.carryRules=false;let before=P().money;H.fail(true);let bad=t({type:'deposit',kind:'money',qty:1});H.fail(false);check('NPC transfer rolls back both balances on storage failure',!bad.ok&&P().money===before&&N().money===16);
check('NPC operations attribute the actual NPC, not remote guest',P().log.filter(x=>x.actor==='Купец (NPC)').length===4);
H=profile(H.store);host=H.D;check('NPC and room property persist over reload',N().money===16&&P().money===before&&P().log.some(x=>x.actor==='Купец (NPC)'));
check('wrong room or a guest cannot perform an NPC local transaction',!host.partyTest.npcTransfer(host.S.rooms[1],N(),{type:'deposit',kind:'money',qty:1}).ok&&!G.D.partyTest.npcTransfer(roomInfo,G.D.cur(),{type:'deposit',kind:'money',qty:1}).ok);
const app6=read('app6.js'),app7=read('app7.js'),css=read('style-add.css');check('B190-06 both campaign and master screens route to the selected campaign shared modal',app6.includes('data-a="partyHostOpen" data-id="'+ "'+esc(r.id)+'" +'">Имущество')&&app6.includes("property:'partyHostOpen'")&&app6.includes("esc(direct?r.id:x[0])"));
check('B190-02 real slot, ground and carrier handlers use the same validated transfer entry',app7.includes("t.value.indexOf('party:')===0")&&app7.match(/D\.partyMove\(c,uid,/g).length>=2&&app7.includes('D.partyMoveOption(c,g)')&&app7.includes('D.partyMove(c,iu,'));
check('B190-01 narrow media layout gives name full row, actions wrap',css.includes('.party-item-name{flex-basis:100%}')&&css.includes('.party-item-actions{display:flex;align-items:center;flex-wrap:wrap'));
// Construct the reported oversized *real* view through actual ledger operations.
hostcmd(master,'settings',{mode:'free',steward:'',kg:20,caps});
host.S.custom.gear.push({id:'u_long',n:'Длинное описание '.repeat(350),d:'Подробности и история предмета. '.repeat(400),c:'misc',sz:'xs',w:0});
for(let i=0;i<24;i++){let b=host.partyTest.makeBundle('u_long',1);assert.ok(hostcmd(master,'add',{kind:'item',qty:1,bundle:b}).ok);let id=st().items.at(-1).id;assert.ok(hostcmd(master,'grant',{kind:'item',qty:1,item:id,to:p1}).ok);let hold=P().holds.at(-1);assert.ok(hostcmd(p1,'deliveryAck',{hero:'hero1',hold:hold.id,received:true}).ok);}
assert.ok(hostcmd(master,'add',{kind:'item',qty:1,bundle:host.partyTest.makeBundle('u_long',1)}).ok);
let big=clone(host.partyTest.view(R(),p1,[],0));const wireBytes=Buffer.byteLength(JSON.stringify(big));check('B190-07 reproduced valid ledger view over b190 raw 288000-byte limit',wireBytes>288000&&G.D.partyTest.validView(big,p1));
G.D.partyGuestMessage(roomInfo,big);check('complete large snapshot cached with full description without truncation',G.D.partyTest.local(roomInfo,false).view.storages[0].items.at(-1).bundle.defs[0].d===host.gd('u_long').d);
G=profile(G.store,p1,'guest');check('large cached snapshot survives reload exactly',JSON.stringify(G.D.partyTest.local(roomInfo,false).view)===JSON.stringify(big));
const netSrc=read('net.js'),a=netSrc.indexOf('  var partyRx='),b=netSrc.indexOf('  /* b164:',a),c=netSrc.indexOf('  function battleAuthorized('),d=netSrc.indexOf('  function battleSend(',c),wireCode=netSrc.slice(a,b)+netSrc.slice(c,d),pako=require('../pako.min.js');
function wireProfile(did,role,codec=true){let serial=0,send=[],received=[],time=1000000;let room={id:'room1',roomId:'room1',masterDid:'GM',players:[{did:'P1',build:191}]};
 const ctx={window:{pako:codec?pako:null},console:{warn(){}},TextDecoder,Uint8Array,Date:{now:()=>time},SW:{partyHostMessage:(_,p,m)=>received.push(m),partyGuestMessage:(_,m)=>received.push(m)},onl:{active:true,role,sid:1},
 deviceId:()=>did,onlConnected:()=>true,onlCampaignHostRoom:()=>room,battleRoom:()=>room,onlPeer:id=>({did:id,status:'open'}),uid:()=>String(++serial),onlU8:s=>Buffer.from(s),onlB64:b=>Buffer.from(b).toString('base64'),onlUnb64:s=>Buffer.from(s,'base64'),onlSendOne:(t,to,p)=>{send.push({t,to,from:did,text:p.text});return Promise.resolve(true);}};
 vm.createContext(ctx);vm.runInContext(wireCode,ctx);return {ctx,send,received,advance:n=>time+=n,receive(m){ctx.partyWireReceive({did:m.from,status:'open'},m,role==='host');}};}
(async()=>{
 let H=wireProfile('GM','host'),G=wireProfile('P1','guest');check('large real view compressed losslessly with existing Pako',await H.ctx.partyWireSend('P1',big)&&H.send.length<256&&JSON.parse(H.send[0].text).z===1&&H.send.every(x=>x.text.length<2000));
 H.send.slice().reverse().forEach(m=>{G.receive(m);G.receive(m);});check('compressed out-of-order duplicate chunks reassemble exact full snapshot',G.received.length===1&&JSON.stringify(G.received[0])===JSON.stringify(big));
 H.send.forEach(m=>G.receive(m));check('complete retransmission of same transport ID is de-duplicated',G.received.length===1);
 let U=wireProfile('GM','host',false),V=wireProfile('P1','guest',false);check('large view also transferred without codec, original wire cap lifted for views',await U.ctx.partyWireSend('P1',big)&&U.send.length>256);
 let initial=U.send.slice();initial.slice(1).forEach(m=>V.receive(m));check('missing fragment cannot apply partial snapshot',V.received.length===0);
 let start=U.send.length;await U.ctx.partyWireSend('P1',big);let retry=U.send.slice(start);retry.forEach((m,i)=>{V.advance(1000);V.receive(m);});check('full retry completes even over old absolute 120-second assembly lifetime',V.received.length===1&&JSON.stringify(V.received[0])===JSON.stringify(big));
 let W=wireProfile('P1','guest',false);initial.slice(0,40).forEach(m=>W.receive(m));W.ctx.onl.sid++;initial.slice(40).forEach(m=>W.receive(m));check('session change clears old incomplete assembly',W.received.length===0);retry.slice().reverse().forEach(m=>W.receive(m));check('reconnected receiver reconstructs clean full view',W.received.length===1);
 let rogue=wireProfile('P1','guest');let bomb=pako.deflate(Buffer.from('x'.repeat(8*1024*1024+1))),encoded=Buffer.from(bomb).toString('base64'),nn=Math.ceil(encoded.length/1500);for(let i=0;i<nn;i++)rogue.receive({from:'GM',to:'P1',text:JSON.stringify({roomId:'room1',id:'bomb',i,n:nn,z:1,part:encoded.slice(i*1500,(i+1)*1500)})});check('oversized inflated data cannot reach application',rogue.received.length===0);
 console.log(checks+' b191 checks passed; reproduced b190 view '+wireBytes+' bytes');
})().catch(e=>{console.error(e);process.exitCode=1;});
