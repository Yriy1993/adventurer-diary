'use strict';
// Entire production JS loaded in a deterministic VM, no browser/no external transport.
// Inputs/confirmation are explicit fixtures; this tests real handlers and state, not CSS.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.resolve(__dirname,'..'),clone=x=>JSON.parse(JSON.stringify(x));
let count=0;function check(msg,v){assert.ok(v,msg);count++;console.log('PASS '+msg);}
function boot(store=new Map()){
  const fields={},messages=[],modals=[],window={addEventListener(){},location:{href:'http://localhost/index.html',origin:'http://localhost'},SW_BUILD:'269'};
  const document={getElementById:id=>fields[id]||null,addEventListener(){},querySelector:s=>s==='#file'?{addEventListener(){}}:null,querySelectorAll:()=>[],body:{classList:{add(){},remove(){},toggle(){}}},documentElement:{style:{setProperty(){}}}};
  const ctx=vm.createContext({window,document,localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)},console:{warn(){},log(){}},setTimeout:()=>1,clearTimeout(){},setInterval:()=>1,clearInterval(){},TextEncoder,TextDecoder,location:window.location,navigator:{onLine:false},crypto:require('crypto').webcrypto,URL,URLSearchParams});
  window.window=window;window.document=document;
  for(const f of [...Array.from({length:5},(_,i)=>'data'+(i+1)+'.js'),'app1.js','app2.js','app3.js','app4.js','app5.js','cloud-connect.js','app6.js','app7.js','net.js','party.js'])vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),ctx,{filename:f});
  const D=window.SW;
  D.toast=(...a)=>messages.push(a[0]);D.render=()=>{};D.SND={play(){}};D.modal=s=>modals.push(s);D.mc=()=>{};
  const field=(id,v,checked=false)=>fields[id]={value:String(v),checked};
  return {D,store,fields,field,messages,modals,document};
}
function hero(H,id='caster',strength=8,vigor=8){
 const D=H.D,c=D.norm(D.mk());c.id=id;c.name=id;c.locked=true;c.at.strength=strength;c.at.vigor=vigor;c.xp=20;c.ed=[{id:'ab_magic',count:1}];c.pw=[{id:'growthShrink'},{id:'boostLower'},{id:'armor'}];c.sk.spellcasting=8;c.res.pp=30;D.S.chars.push(c);D.ui.id=c.id;D.ui.v='editor';return c;
}
function cast(H,c,mode,units,roll=4){
 H.D.ui.id=c.id;H.field('cp-special-mode239',mode);H.field('cp-special-units239',units);H.field('cp-roll',roll);H.field('cp-final','',true);H.field('cp-self','',true);
 H.D.act.castapply('growthShrink',{dataset:{n:''}});
}
const choice=(mode,n)=>'special239:'+mode+':'+n;
const H=boot(),D=H.D,c=hero(H),base=D.dv(c),basePP=c.res.pp;
const stat=()=>({size:D.dv(c).size,tough:D.dv(c).tough,arm:D.dv(c).arm,str:D.atEff(c,'strength'),lim:D.dv(c).lim});
const init=stat();
for(const [size,scale,category] of [[-2,-2,'Мелкий'],[-1,0,'Обычный'],[0,0,'Обычный'],[3,0,'Обычный'],[4,2,'Крупный'],[7,2,'Крупный'],[8,4,'Огромный'],[10,4,'Огромный'],[11,4,'Гигантский']]){
 const s=D.growthInfo269(size,[]);check('Deluxe category '+size,s.size===size&&s.scale===scale&&s.category===category);
}
check('relative large vs small +4 and reciprocal −4',D.relativeSize269(2,-2)===4&&D.relativeSize269(-2,4)===-4);
check('relative huge vs small +6, equal zero, unknown stays null',D.relativeSize269(4,-2)===6&&D.relativeSize269(4,11)===0&&D.relativeSize269(null,0)===null&&D.relativeSize269(2,null)===null);
for(const bad of ['',choice('grow',0),choice('shrink',101),'special239:grow:02','special239:grow:1.5','special239:bad:1'])check('reject malformed variant '+bad,D.growthChoice269(bad)===null);
check('step cost 2 per, independent of raise',D.growthChoice269(choice('grow',3)).cost===6&&D.growthChoice269(choice('shrink',2)).sizeSteps269===-2);
cast(H,c,'grow',2,8);
check('self physical successful cast pays exactly four PP, one record',c.res.pp===basePP-4&&c.res.effects.length===1&&c.res.effects[0].maintain===2&&c.res.effects[0].remain===3);
let a=stat();check('growth changes size +2, toughness +2 only once, Strength d8 to d12, armor unchanged',a.size===init.size+2&&a.tough===init.tough+2&&a.str===12&&a.arm===init.arm&&a.lim>init.lim);
cast(H,c,'grow',1,4);
check('separate stacking, d12+1 and exact next cost',c.res.effects.length===2&&D.atEff(c,'strength')===13&&c.res.pp===basePP-6);
const first=c.res.effects[0].id,second=c.res.effects[1].id;
D.act.effstop(first);
check('stop one independent effect only',c.res.effects.length===1&&c.res.effects[0].id===second&&stat().size===init.size+1&&stat().str===10);
cast(H,c,'shrink',3,4);
check('shrink three from +1 to -2, no altered base, d4',stat().size===-2&&stat().str===4&&stat().tough===Math.max(2,init.tough-2)&&c.at.strength===8&&c.res.effects.length===2);
const ppBefore=c.res.pp;cast(H,c,'shrink',1,4);check('self invalid shrink below −2 refuses before cost',c.res.pp===ppBefore&&c.res.effects.length===2);
const shrinkId=c.res.effects[1].id;D.act.effstop(shrinkId);D.act.effstop(second);check('stop restores all effective/base values',JSON.stringify(stat())===JSON.stringify(init));
const oldPP=c.res.pp;cast(H,c,'grow',1,2);check('physical failure pays selected cost but no effect',c.res.pp===oldPP-2&&c.res.effects.length===0);
cast(H,c,'grow',1,4);const e=c.res.effects[0],pp2=c.res.pp;D.act.effextend(e.id);check('self extension pays 2 and adds one round',c.res.pp===pp2-2&&e.remain===4);
D.act.effstop(e.id);
check('remote received choice is validated',!D.netApplyTimedPower(c,'growthShrink',4,'bad')&&D.netApplyTimedPower(c,'growthShrink',4,choice('shrink',2)));
const rfx=c.res.effects[0];check('remote record is not locally billed',rfx.by==='remote'&&rfx.maintain===0&&stat().size===-2);
let approve;D.confirmBox=(_,__,yes)=>{approve=yes;};const pp3=c.res.pp;D.act.effextend(rfx.id);check('remote extension waits for confirmation',rfx.remain===3&&c.res.pp===pp3&&typeof approve==='function');approve();check('remote manual confirmation adds one round without target PP',rfx.remain===4&&c.res.pp===pp3);
D.act.effstop(rfx.id);
D.netApplyTimedPower(c,'growthShrink',8,choice('grow',3));D.netApplyTimedPower(c,'boostLower',4,'boost:at:strength');D.netApplyTimedPower(c,'armor',8,'');
check('growth strength combines with Boost, separate armor not Toughness',D.atEff(c,'strength')===14&&D.dv(c).tough===init.tough+3&&D.dv(c).arm>init.arm);
c.res.effects[0].remain=1;c.res.pp=0;c.combat.active=true;D.combatTick(c,true);
check('expiry removes only expiring Growth without base mutation',!c.res.effects.some(x=>x.powerId==='growthShrink')&&c.at.strength===8&&D.dv(c).size===init.size&&D.atEff(c,'strength')===10);
c.combat.active=false;c.res.effects=[{id:'old',powerId:'growthShrink',name:'old manual',remain:2,maintain:0,bonuses:{}}];check('legacy timer without units has no guessed numeric effect',stat().size===init.size&&stat().str===init.str);
D.netApplyTimedPower(c,'growthShrink',4,choice('grow',1));const same=clone(c.res.effects);D.save();const H2=boot(H.store),loaded=H2.D.load(),c2=H2.D.get(c.id);
const effectIdentity=x=>x.map(e=>({id:e.id,remain:e.remain,steps:e.sizeSteps269,by:e.by}));
check('save reload preserves each record and derived value',!!c2&&JSON.stringify(effectIdentity(c2.res.effects))===JSON.stringify(effectIdentity(same))&&H2.D.dv(c2).size===1);
const eBlock={id:'stat',size:4,tgh:9,arm:2,at:{strength:12},protectionEffects266:[{powerId:'growthShrink',sizeSteps269:4,remain:3}]};
check('statblock effective values use same size math; armor/base intact',D.gmSizeInfo269(eBlock).size===8&&D.gmTough269(eBlock)===13&&D.gmStrength269(eBlock)===16&&eBlock.tgh===9&&eBlock.arm===2);
const smaller={id:'little',size:-2,tgh:2,at:{strength:4},protectionEffects266:[{powerId:'growthShrink',sizeSteps269:-4,remain:3}]};
check('shrink floors size/toughness/Strength',D.gmSizeInfo269(smaller).size===-2&&D.gmTough269(smaller)===2&&D.gmStrength269(smaller)===4);
check('statblock relative target modifiers',D.battleRelativeSize269(smaller,eBlock)===6&&D.battleRelativeSize269(eBlock,smaller)===-6);


// Controlled host/guest simulated protocol, real host command validation, private
// incoming records and receiver receipts. No broker or websocket is opened.
const K=boot(),M=K.D;
function stats(size=0){return {v:1,locked:true,shaken:false,rank:1,xp:20,pace:6,parry:5,tough:6,armor:0,size,wounds:0,fatigue:0,bennies:3,pp:30,ppMax:30,formWounds:0,attackPen:0,attrs:{agility:'d6',smarts:'d6',spirit:'d6',strength:'d8',vigor:'d8'}};}
function player(did,id,size){return {did,heroId:id,heroName:id,build:269,heroStats:stats(size),heroRights:{wo:true,sh:true,fa:true,pp:true},heroFullHave:1,heroFullWanted:1,heroAttackToken:'',attackToken:''};}
const room={id:'host-room',code:'GROW269',name:'test',players:[player('sender','source',0),player('target','receiver',0),player('other','other',0)],npcs:[],battleDamageMode:'auto',battleVisible:true,battleEpoch:'grow-epoch'};
M.S.rooms.push(room);M.partyInit(room);
const send=(id,mode,units,extra={})=>{
 let note=choice(mode,units),target='peace-p:target:receiver';
 return {id,heroId:'source',powerId:'growthShrink',epoch:room.battleEpoch||room.battleEndedEpoch||null,round:0,rev:0,roll:8,target,calc:'raw204',heroRev:1,plan236:{variant:note,cost:2*units},note,targets:[{id:target,damage:0,ap:0}],...extra};
};
const packet=send('op-1','grow',2);
check('tampered cheaper plan rejected',M.netBattlePowerBatch(room,'sender',{...packet,plan236:{...packet.plan236,cost:2}})==='denied');
check('tampered signed choice rejected',M.netBattlePowerBatch(room,'sender',{...packet,note:choice('shrink',2)})==='denied');
check('non-owner identity denied',M.netBattlePowerBatch(room,'other',packet)==='denied');
check('peace directed power queues exact variant, waits for GM',M.netBattlePowerBatch(room,'sender',packet)==='queued'&&room.battleDamageRequests.length===1&&room.battleDamageRequests[0].growthCheck269===true&&room.battleDamageRequests[0].mode==='approval');
check('duplicate host request does not create second operation',M.netBattlePowerBatch(room,'sender',packet)==='queued'&&room.battleDamageRequests.length===1);
let row=room.battleDamageRequests[0];M.act.netdamageaccept(row.id,{dataset:{room:room.id}});
check('GM confirmation HTML requires consent or physical Spirit',K.modals.at(-1).includes('growth-willing269')&&K.modals.at(-1).includes('growth-resist269'));
K.field('growth-willing269','',false);K.field('growth-resist269','');
M.act.growthApprove269(row.id,{dataset:{room:room.id}});
check('empty defense cannot auto-apply',row.status==='pending'&&!row.delivery);
K.field('growth-resist269',8);
M.act.growthApprove269(row.id,{dataset:{room:room.id}});
check('opposed tie resists, no incoming delivery',row.status==='rejected'&&!row.delivery&&row.growthDecision269.roll===8);
const packet2=send('op-2','shrink',2);
check('second cast queues',M.netBattlePowerBatch(room,'sender',packet2)==='queued');
row=room.battleDamageRequests.find(x=>x.requestId==='op-2:0');K.field('growth-resist269',7);M.act.growthApprove269(row.id,{dataset:{room:room.id}});
check('failed Spirit resistance delivers effect after approval',row.status==='pending'&&row.delivery.did==='target'&&row.note===packet2.note&&row.growthDecision269.roll===7);
const snap=M.netBattleSnapshot(room,'target'),others=M.netBattleSnapshot(room,'other');
const delivery=snap.incoming.find(x=>x.id===row.id);
check('private snapshot only addressed target gets delivery',!!delivery&&!(others.incoming||[]).some(x=>x.id===row.id)&&delivery.note===packet2.note);
const G=boot(),Gd=G.D,receiver=hero(G,'receiver');
const guestRoom={code:room.code,roomId:room.id,masterDid:'GM'};
receiver.campaign={key:Gd.campaignKey(guestRoom)};
const ppTarget=receiver.res.pp;
check('guest receives effect exactly once',Gd.netBattleIncomingApply(guestRoom,delivery)==='applied'&&Gd.netBattleIncomingApply(guestRoom,delivery)==='applied'&&receiver.res.effects.length===1&&receiver.res.pp===ppTarget&&Gd.dv(receiver).size===-2);
Gd.save();const reload=boot(G.store),R=reload.D;
R.load();const rr=R.get('receiver');
check('duplicate incoming after F5 remains single effect with private receipt',R.netBattleIncomingApply(guestRoom,delivery)==='applied'&&rr.res.effects.length===1&&R.dv(rr).size===-2&&rr.res.pp===ppTarget);
check('ack only addressed target, replay does not settle another record',!M.netBattleDamageResult(room,'other',{id:row.id,heroId:'receiver',result:'applied'})&&M.netBattleDamageResult(room,'target',{id:row.id,heroId:'receiver',result:'applied'})&&row.status==='applied'&&!M.netBattleDamageResult(room,'target',{id:row.id,heroId:'receiver',result:'applied'}));
let manual=send('op-3','grow',1);room.battleAutomation={effects:false};
check('manual automation mode queues, not apply',M.netBattlePowerBatch(room,'sender',manual)==='queued');
row=room.battleDamageRequests.find(x=>x.requestId==='op-3:0');K.field('growth-willing269','',true);M.act.growthApprove269(row.id,{dataset:{room:room.id}});
check('manual GM confirmation logs only, no target mutation',row.status==='applied'&&!row.delivery&&row.powerKind==='manual');


// Combat directed cast to a statblock with different scale.
const B=boot(),BD=B.D;
const br={id:'combat-room',name:'Combat',code:'TEST269B',players:[player('sender','source',-2)],npcs:[],battleDamageMode:'auto',battleVisible:true,battleEpoch:'combat-269'};
BD.S.rooms.push(br);BD.partyInit(br);
const source={id:'source-f',name:'Source',side:'hero',wild:true,netRef:{roomId:br.id,did:'sender',heroId:'source'},card:{r:'Т',s:0},at:{strength:4},size:-2,par:5,tgh:4,arm:0,pace:6,wo:0,fa:0,states:[]};
const foe={id:'foe-f',name:'Hidden stats',side:'foe',wild:true,combatRoomId:br.id,card:{r:'2',s:1},at:{strength:12},sk:[],size:4,par:5,tgh:9,arm:2,pace:6,wo:0,fa:0,states:[],battleReveal:[]};
BD.S.gm.combat.push(source,foe);
br.battleRound={number:1,rev:1,phase:'active',current:BD.gmGroupKey(source),done:[],memberDone:[],held:[],groups:[],requests:[]};
const combat=()=>({id:'b-op',heroId:'source',powerId:'growthShrink',epoch:br.battleEpoch,round:br.battleRound.number,rev:br.battleRound.rev,roll:8,target:foe.id,calc:'raw204',heroRev:1,plan236:{variant:choice('grow',4),cost:8},note:choice('grow',4),targets:[{id:foe.id,damage:0,ap:0}]});
check('combat source is active and relative scale computed from private authoritative stats',BD.netRoundActive(source)&&BD.battleRelativeSize269(source,foe)===4);
const hiddenSnap=BD.netBattleSnapshot(br,'sender');
check('hidden target scale/toughness stay private in snapshot',hiddenSnap.order.some(e=>e.id===foe.id&&!('targetSize' in JSON.parse(JSON.stringify(e)))&&e.targetSizeHidden===true&&!(e.stats||[]).length));
check('combat addressed growth queues GM approval',BD.netBattlePowerBatch(br,'sender',combat())==='queued');
let brow=br.battleDamageRequests.find(x=>x.requestId==='b-op:0');
B.field('growth-willing269','',true);BD.act.growthApprove269(brow.id,{dataset:{room:br.id}});
check('willing statblock gets separate timed effect, effective size +4, no permanent size change',brow.status==='applied'&&foe.protectionEffects266.length===1&&BD.gmSizeInfo269(foe).size===8&&foe.size===4&&BD.gmStrength269(foe)===16&&BD.gmTough269(foe)===13);
check('relative modifier updates to +6, hidden remains hidden',BD.battleRelativeSize269(source,foe)===6&&BD.netBattleSnapshot(br,'sender').order.find(e=>e.id===foe.id).targetSize===undefined);
check('effective statblock Toughness is used by actual damage handler (12 does not penetrate 13+2)',BD.gmApplyDamage(foe,12,0).hit===false&&foe.wo===0&&foe.tgh===9);
const capH=boot(),cap=hero(capH,'cap');
check('remote shrink with excessive steps caps actual record at −2; no future latent resize',capH.D.netApplyTimedPower(cap,'growthShrink',4,choice('shrink',4))&&cap.res.effects[0].sizeSteps269===-2&&!capH.D.netApplyTimedPower(cap,'growthShrink',4,choice('shrink',1))&&cap.res.effects.length===1);

br.players[0].heroStats.size=8;
const attack=(id,roll)=>({id,heroId:'source',target:foe.id,epoch:br.battleEpoch,round:br.battleRound.number,rev:br.battleRound.rev,kind:'ranged',man:'',rof:1,calc:'raw204',heroRev:1,sizePolicy:'host',targets:[{id:foe.id,roll,damage:12,ap:0,delta:0,manualSize:0,damageFinal:true,damageDelta:0}]});
check('same-category raw attack receives zero size bonus on host',BD.netBattleAttackBatch(br,'sender',attack('same-category',2))==='applied'&&br.battleDamageRequests.find(x=>x.attackId==='same-category').attackOutcome==='miss');
check('miss did not reveal the target size',BD.netBattleSnapshot(br,'sender').order.find(e=>e.id===foe.id).targetSize===undefined);
br.players[0].heroStats.size=-2;
const relativeAttack=attack('small-to-huge',2);relativeAttack.targets[0].delta=4;
check('small attacker vs huge target gets +6 on raw host attack, offsets four points of other penalty',BD.netBattleAttackBatch(br,'sender',relativeAttack)==='applied'&&br.battleDamageRequests.find(x=>x.attackId==='small-to-huge').attackOutcome==='hit');
const maintH=boot(),maint=hero(maintH,'maint');
cast(maintH,maint,'grow',1,4);const paid=maint.res.pp;maint.combat.active=true;maint.res.effects[0].remain=1;
maintH.D.maintenancePolicy270(maint,maint.res.effects[0],true,0,maint.res.effects[0].maintenance270.rev);
maintH.D.combatTick(maint,true);
check('automatic self upkeep at expiration pays 2 exactly once',maint.res.pp===paid-2&&maint.res.effects[0].remain===1&&maintH.D.dv(maint).size===1);
const build=fs.readFileSync(path.join(root,'index.html'),'utf8').match(/var BUILD = '(\d+)'/)?.[1];
check('application BUILD/CACHE/selftest and cloud module are aligned',!!build&&fs.readFileSync(path.join(root,'sw.js'),'utf8').includes("var CACHE = 'swdeluxe"+build+"'")&&fs.readFileSync(path.join(root,'sw.js'),'utf8').includes("'./cloud-connect.js'")&&fs.readFileSync(path.join(root,'tools/selftest.js'),'utf8').includes("SELFTEST_BUILD || '"+build+"'"));

const U=boot(),uc=hero(U,'ui');
U.D.castModal('growthShrink','');
let castHtml=U.modals.at(-1)||'';
check('actual cast HTML has variant, units, cost, physical roll and explicit self target', ['cp-special-mode239','cp-special-units239','growth-cost269','cp-roll','cp-self'].every(key=>castHtml.includes(key)));
U.D.buffModal('growthShrink');
let buffHtml=U.modals.at(-1)||'';
check('manual effect HTML has mode and units without irrelevant raise selector',buffHtml.includes('bf-growth-mode269')&&buffHtml.includes('bf-growth-units269')&&!buffHtml.includes('bf-raise'));
U.field('bf-growth-mode269','grow');U.field('bf-growth-units269',1);const beforeManual=uc.res.pp;
U.D.act.buffapply('growthShrink');
check('actual manual effect handler creates remote timer without charging target',uc.res.pp===beforeManual&&uc.res.effects[0].by==='remote'&&U.D.dv(uc).size===1);
console.log(count+' b269 autonomous / controlled delivery checks passed');
