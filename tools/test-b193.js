'use strict';
// b193 regression harness: real party module/catalogue, separate persistent profiles.
// Independent persistent profiles; deterministic simulated transport, no live MQTT/browser.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8'),src=read('app7.js');
const clone=x=>JSON.parse(JSON.stringify(x));let checks=0;
function check(n,v){assert.ok(v,n);console.log('PASS '+n);checks++;}
function slice(a,b){let i=src.indexOf(a),j=src.indexOf(b,i+a.length);assert(i>=0&&j>i,a);return src.slice(i,j);}
const roomInfo={code:'TEST1234',roomId:'room1',masterDid:'GM',masterBuild:'193',name:'Кампания',rulesData:null};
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
const r={id:'room1',name:'Кампания',rulesData:clone(roomInfo.rulesData),players:[{did:'P1',heroId:'hero1',heroName:'Первый',build:193},{did:'P2',heroId:'hero2',heroName:'Второй',build:193}]};const other={id:'room2',name:'Другая',rulesData:clone(roomInfo.rulesData),players:[]};host.S.rooms=[r,other];host.save();
const R=()=>host.S.rooms[0],P=()=>host.partyTest.party(R()),st=()=>P().storages[0];let serial=0;
function hostcmd(actor,type,fields={}){return host.partyTest.hostCommand(R(),actor,{id:'op'+(++serial),type,...fields});}
function viewTo(prof,did,ids=[],offset=0){const v=clone(host.partyTest.view(R(),did,ids,offset));prof.D.partyGuestMessage(roomInfo,v);return v;}
function pending(prof){return prof.D.partyTest.local(roomInfo,false).out.filter(o=>o.status==='pending');}
function sendFirst(prof,did){const cmd=clone(pending(prof)[0].command),res=host.partyTest.hostCommand(R(),did,cmd);return {cmd,res};}
function ack(prof,did){const o=pending(prof).find(x=>x.command.type==='deliveryAck');assert.ok(o,'ack exists');const cmd=clone(o.command),ret=host.partyTest.hostCommand(R(),did,cmd);viewTo(prof,did,[cmd.id]);return {cmd,ret};}

const master='@master',p1='P1',p2='P2',caps={xs:null,s:null,m:6,l:2,xl:0};
const stores=()=>P().storages, get=id=>stores().find(s=>s.id===id), stock=(s)=>s.items.reduce((n,x)=>n+x.bundle.root.qty,0);
const b=host.partyTest.makeBundle('trunk',1);
check('old room has starter with original limits',stores().length===1&&st().kg===20&&st().caps.m===6);
check('only master may directly create new storage',!hostcmd(p1,'addStore',{hero:'hero1',bundle:b,kg:25,pay:'free'}).ok&&stores().length===1);
R().players.push({did:'HOLD',heroId:'heldhero',heroName:'Ожидает выдачу',build:193});
assert.ok(hostcmd(master,'add',{kind:'item',qty:1,bundle:host.partyTest.makeBundle('dagger',1)}).ok);
assert.ok(hostcmd(master,'grant',{kind:'item',qty:1,item:st().items[0].id,to:'HOLD',storage:'chest'}).ok);
check('master creates two independent common storages with catalogue dimensions',hostcmd(master,'addStore',{bundle:b,kg:25,pay:'free'}).ok&&hostcmd(master,'addStore',{bundle:host.partyTest.makeBundle('gravPack',1),kg:null,pay:'free'}).ok&&stores().length===3&&stores()[1].caps.m===8&&stores()[2].caps.xl===2);
const trunk=stores()[1].id,grav=stores()[2].id;
for(const storage of [trunk,grav])assert.ok(hostcmd(master,'storeEscort223',{storage,ownership:'shared',target:p1,targetHero:'hero1',expected:P().rev}).ok);
viewTo(G,p1);check('specific shared destinations appear without overwriting chest',G.D.partyShopOption(G.D.cur()).includes('party:'+trunk)&&G.D.partyShopOption(G.D.cur()).includes('party:'+grav));
G.D.cur().money=10000;viewTo(G,p1);
check('purchase exact selected storage',G.D.partyShopBuy(G.D.cur(),'dagger',3,false,trunk));let q=sendFirst(G,p1);check('master accepts selected storage only',q.res.ok&&stock(get(trunk))===3&&stock(st())===0);viewTo(G,p1,[q.cmd.id]);
let e=get(trunk).items[0];check('explicit partial move retains quantity and other storage',hostcmd(p1,'move',{hero:'hero1',storage:trunk,to:'chest',item:e.id,qty:1}).ok&&stock(get(trunk))===2&&stock(st())===1);
let copy=JSON.stringify(stores());check('grav cannot contain other carriers in basic mode',!hostcmd(master,'add',{kind:'item',qty:1,storage:grav,bundle:b}).ok&&JSON.stringify(stores())===copy);
hostcmd(master,'settings',{mode:'steward',steward:p2,kg:20,caps});let e2=st().items[0];check('only manager moves existing stock in steward mode',!hostcmd(p1,'move',{hero:'hero1',storage:'chest',to:trunk,item:e2.id,qty:1}).ok&&hostcmd(p2,'move',{hero:'hero2',storage:'chest',to:trunk,item:e2.id,qty:1}).ok);
let h=G.D.cur();h.ge.push({uid:'loan',id:'gravPack',qty:1,slot:'',car:'',free:true},{uid:'loan-child',id:'dagger',qty:2,slot:'',car:'loan',free:true,ov:{note:'modified'},ench:{perm:{name:'enchanted'}}});G.D.save();viewTo(G,p1);
check('loan uses durable full escrow, removes root and children together',G.D.partyTest.queue(roomInfo,h,{type:'loanStore',item:'loan',kg:null,hidden:true})&&G.D.cur().ge.length===0);
q=sendFirst(G,p1);check('private loan accepted exactly once and owns distinct container',q.res.ok&&host.partyTest.hostCommand(R(),p1,q.cmd).ok&&stores().length===4&&stores()[3].owner.hero==='hero1'&&stock(stores()[3])===2);
let loan=stores()[3].id;viewTo(G,p1,[q.cmd.id]);let v=host.partyTest.view(R(),p2,[],0),otherDid='P3';R().players.push({did:otherDid,heroId:'h3',heroName:'Наблюдатель'});let outsider=host.partyTest.view(R(),otherDid,[],0);
check('hidden loan full log only owner/master, other players not sent owner metadata',host.partyTest.view(R(),master,[],0).log.some(l=>l.privateDid===p1)&&!outsider.log.some(l=>l.privateDid)&&outsider.storages.find(s=>s.id===loan).owner===null);
check('another player cannot return personal container',!hostcmd(p2,'returnStore',{hero:'hero2',storage:loan,hidden:true}).ok);
viewTo(G,p1);check('owner requires approval even in free mode',hostcmd(master,'settings',{mode:'free',steward:'',kg:20,caps}).ok&&G.D.partyTest.queue(roomInfo,G.D.cur(),{type:'returnStore',storage:loan,hidden:true}));q=sendFirst(G,p1);check('return is pending, no container removed',q.res.ok&&q.res.status==='pending'&&get(loan)&&!get(loan).returning);
let req=P().requests.at(-1);check('hidden request excluded from unrelated snapshots',!host.partyTest.view(R(),otherDid,[],0).requests.some(x=>x.id===req.id));viewTo(G,p1,[q.cmd.id]);
check('master cannot destroy store with unresolved return',!hostcmd(master,'destroyStore',{storage:loan,confirm:true,plan:[{item:get(loan).items[0].id,qty:2,to:'destroy'}]}).ok);
check('approval reserves full bundle with contents; duplicate approval rejected',hostcmd(master,'approve',{request:req.id}).ok&&get(loan).returning&&!hostcmd(master,'approve',{request:req.id}).ok);
check('returning storage refuses both direct additions and withdrawals',!hostcmd(master,'add',{kind:'item',qty:1,storage:loan,bundle:host.partyTest.makeBundle('dagger',1)}).ok&&!hostcmd(p2,'withdraw',{hero:'hero2',kind:'item',qty:1,storage:loan,item:get(loan).items[0].id}).ok);
viewTo(G,p1);viewTo(G,p1);check('recipient receives full indivisible container plus exact properties once',G.D.cur().ge.length===2&&G.D.cur().ge.some(x=>x.id==='gravPack')&&G.D.cur().ge.some(x=>x.ov?.note==='modified'&&x.ench.perm.name==='enchanted'&&x.qty===2));
G=profile(G.store,p1,'guest');G.D.ui.id='hero1';viewTo(G,p1);check('F5 before return ACK keeps same local children and relation',G.D.cur().ge.length===2&&G.D.cur().ge.find(x=>x.id==='dagger').car===G.D.cur().ge.find(x=>x.id==='gravPack').uid);
let rec=ack(G,p1);check('only accepted delivery removes storage and ACK is idempotent',rec.ret.ok&&!get(loan)&&host.partyTest.hostCommand(R(),p1,rec.cmd).ok&&stores().length===3);
let en=get(trunk).items[0];copy=JSON.stringify(stores());check('destruction requires explicit complete plan and master',!hostcmd(p1,'destroyStore',{hero:'hero1',storage:trunk,confirm:true,plan:[]}).ok&&!hostcmd(master,'destroyStore',{storage:trunk,confirm:true,plan:[]}).ok&&JSON.stringify(stores())===copy);
let plan=get(trunk).items.map((e,i)=>({item:e.id,qty:e.bundle.root.qty,to:i?'destroy':'chest'}));check('destruction transfers chosen stock and logs destroyed stock',hostcmd(master,'destroyStore',{storage:trunk,confirm:true,plan}).ok&&!get(trunk)&&stock(st())===plan[0].qty&&P().log.some(l=>l.action.startsWith('Спасено')));
H=profile(H.store);host=H.D;check('multiple stores and history persist on master after F5',stores().length===2&&get(grav)&&P().log.some(l=>l.action==='Контейнер возвращён собственнику'));

check('shared grav default exactly 150kg',get(grav).kg===150);
let big=host.partyTest.makeBundle('dagger',301);check('grav base rejects 150.5kg stack',!hostcmd(master,'add',{kind:'item',qty:301,storage:grav,bundle:big}).ok);
check('grav base accepts exact 150kg',hostcmd(master,'add',{kind:'item',qty:300,storage:grav,bundle:host.partyTest.makeBundle('dagger',300)}).ok);
check('master may reduce grav limit without deleting existing stock',hostcmd(master,'setStoreKg',{storage:grav,kg:100}).ok&&get(grav).kg===100&&stock(get(grav))===300&&!hostcmd(master,'add',{kind:'item',qty:1,storage:grav,bundle:host.partyTest.makeBundle('dagger',1)}).ok);
let personal=host.norm(host.mk());personal.ge=[{uid:'pg',id:'gravPack',qty:1,slot:'',car:''},{uid:'pg-items',id:'dagger',qty:300,slot:'',car:'pg'}];
host.S.rules.setting.carryRules=false;check('personal grav basic 150kg exact and next unit denied',host.gravUsedKg(personal,'pg')===150&&!!host.gravWhy(personal,'pg',{id:'dagger'},1)&&!host.oGeQty(personal,'pg-items',1)&&personal.ge[1].qty===300);
host.S.rules.gravKg=160;check('local rules can adjust personal grav limit without changing shared store',host.gravWhy(personal,'pg',{id:'dagger'},1)===''&&get(grav).kg===100);
host.S.rules.setting.carryRules=true;check('expanded grav still uses original size limits',!!host.gravWhy(personal,'pg',{id:'shortSword'},11));
console.log(checks+' b193 property checks passed');
