'use strict';
// Entire production JS loaded in a deterministic VM, no browser/no external transport.
// Inputs/confirmation are explicit fixtures; this tests real handlers and state, not CSS.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.resolve(__dirname,'..'),clone=x=>JSON.parse(JSON.stringify(x));
let count=0;function check(msg,v){assert.ok(v,msg);count++;console.log('PASS '+msg);}
function boot(store=new Map()){
  const fields={},messages=[],modals=[],window={addEventListener(){},location:{href:'http://localhost/index.html',origin:'http://localhost'},SW_BUILD:'272'};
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
const K=boot(),M=K.D;
function stats(size=0){return {v:1,locked:true,shaken:false,rank:3,xp:60,pace:6,parry:5,tough:6,armor:0,size,wounds:0,fatigue:0,bennies:3,pp:30,ppMax:30,formWounds:0,attackPen:0,attrs:{agility:'d6',smarts:'d6',spirit:'d6',strength:'d8',vigor:'d8'}};}
function player(did,id,size){return {did,heroId:id,heroName:id,build:272,heroStats:stats(size),heroRights:{wo:true,sh:true,fa:true,pp:true},heroFullHave:1,heroFullWanted:1,heroAttackToken:'',attackToken:''};}
const room={id:'host-room',code:'GROW269',name:'test',players:[player('sender','source',0),player('target','receiver',0),player('other','other',0)],npcs:[],battleDamageMode:'auto',battleVisible:true,battleEpoch:'grow-epoch'};
M.S.rooms.push(room);M.partyInit(room);
const send=(id,mode,units,extra={})=>{
 let note=choice(mode,units),target='peace-p:target:receiver';
 return {id,heroId:'source',powerId:'growthShrink',epoch:room.battleEpoch||room.battleEndedEpoch||null,round:0,rev:0,roll:8,target,calc:'raw204',heroRev:1,plan236:{variant:note,cost:2*units},note,targets:[{id:target,damage:0,ap:0}],...extra};
};


function profile270(did,id){
 const g=boot(),D=g.D,h=hero(g,id),r={code:room.code,roomId:room.id,masterDid:'GM',masterBuild:272,name:'synthetic'};
 h.campaign={key:D.campaignKey(r),name:r.name,rev:1,data:{sig:'synthetic-rules',rules:clone(D.S.rules),states:clone(D.S.states)}};
 D.net.online={state:{active:true,role:'guest',code:r.code,masterDid:r.masterDid,sid:1},campaigns:()=>[r],selfDid:()=>did,partyConnected:()=>true,partySend(){return Promise.resolve(true)},heroChanged(){},battleView(){return g.view||null},battleReactionView(){return g.view||null},battleRequest(){g.requested=true}};
 return {g,D,get h(){return D.get(id)},r,did};
}

const S=profile270('sender','source'),T=profile270('target','receiver'),O=profile270('other','other');
const p=room.players[0],target=room.players[1],targetPP=T.h.res.pp;
const item=(id,uid,slot='',extra={})=>({id,uid,slot,qty:1,...extra});
T.h.ge=[item('peacemaker','pistol1','hand1',{mag:3,magMax:6}),item('dagger','dagger1','hand2'),item('peacemaker','empty1','',{mag:0,magMax:6}),item('throwKnife','stack1','',{qty:3})];
O.h.ge=[item('dagger','otherknife','hand1')];
function sync(P,ids=[]){P.D.partyGuestMessage(P.r,clone(M.partyTest.view(room,P.did,ids,0)));return P.D.partyTest.local(P.r,false);}
function packet(id,power,roll=4,choice='',targets=['peace-p:target:receiver']){
 return {id,heroId:'source',powerId:power,epoch:room.battleEpoch||room.battleEndedEpoch||null,round:0,rev:0,roll,target:targets[0],calc:'raw204',heroRev:1,plan236:{variant:'default',cost:(power==='smite'?2:power==='warriorGift'?4:1)*targets.length},note:choice,targets:targets.map(id=>({id,damage:0,ap:0}))};
}
function submit(id,power,roll=4,note='',to){const v=packet(id,power,roll,note,to),res=M.netBattlePowerBatch(room,'sender',v);assert.equal(res,'queued');return room.battleDamageRequests.find(x=>x.requestId===id+':0');}
function snap(P){P.g.view={fresh:true,data:clone(M.netBattleSnapshot(room,P.did))};return P.g.view.data;}
function incoming(P,row){return snap(P).incoming.find(x=>x.id===row.id);}
function receipt(P,row,x){return {id:row.id,heroId:P.h.id,result:'applied',smiteUid271:P.D.netBattleIncomingSmite271(P.r,x)};}

room.masterBuild=272;
S.h.pw.push({id:'light'},{id:'damageField'},{id:'shapeChange'});
const reg=(P,cmd)=>{const owner=room.players.find(x=>x.did===P.did);owner.heroStats.pp=cmd.ppAfter;owner.heroStats.rank=P.D.rankOf(P.h.xp);owner.heroStats.xp=P.h.xp;const res=M.partyTest.hostCommand(room,P.did,{...cmd,heroRev:1});return res;};
let local=sync(S);sync(T);
snap(S); S.D.castModal("light", "");
S.g.field('cp-special-mode239','dark');S.g.field('cp-special-units239',1);S.g.field('cp-roll',8);S.g.field('cp-final','',true);S.g.field('cp-self','',true);
S.D.act.castapply('light',{dataset:{n:''}});
let cmd=S.D.partyTest.local(S.r,false).out[0]?.command;
check('actual guest darkness queues authoritative registration',cmd?.recordKind==='light272'&&cmd.activation===2);
check('host accepts paid light registration',reg(S,cmd).ok);
let row=room.battleDamageRequests.find(x=>x.id===cmd.effect),areas=M.lightAreasHost272(room);
check('opaque public dark area, exact mode',areas.some(x=>x.id===row.id&&x.mode==='dark')&&Object.keys(areas[0]).length===2);
sync(S,[cmd.id]);sync(T);sync(O);
check('other clients receive area without caster private ledger',T.D.lightAreasFor272(T.h).some(x=>x.id===row.id)&&O.D.lightAreasFor272(O.h).some(x=>x.id===row.id));
check('host rejects forged area selection',!M.sceneAreasValid272(room,{areas272:['forged']})&&M.sceneAreasValid272(room,{areas272:[row.id]}));
check('old direct light power cannot bypass registration',M.netBattlePowerBatch(room,'sender',packet('light-forged','light',8))==='denied');

check('master initializes official campaign clock',M.partyTest.hostCommand(room,'@master',{type:'clockInit',day:1,time:'12:00',id:'clock272'}).ok);
sync(S);snap(S);
S.D.castModal('light','');S.g.field('cp-special-mode239','light');S.g.field('cp-roll',4);
S.D.act.castapply('light',{dataset:{n:''}});
let lcmd=S.D.partyTest.local(S.r,false).out.find(x=>x.command.recordKind==='light272')?.command;
check('actual light reserves exactly 2 PP after calendar sync',lcmd?.activation===2&&lcmd.variant==='special239:light:1');
check('host canonical timer and cost',reg(S,lcmd).ok);
let lr=room.battleDamageRequests.find(x=>x.id===lcmd.effect);
check('light 30 minutes, upkeep 10 minutes',lr.maintenance270.end===1800&&lr.maintenance270.period===600&&lr.maintenance270.cost===1);
check('conflicting active areas require master adjudication',!M.sceneAreasValid272(room,{areas272:[row.id,lr.id]}));
sync(S,[lcmd.id]);sync(T);
check('source may stop light and it vanishes from all views',S.D.maintenanceNetworkAction270(S.h,lr.id,'stop')&&M.partyTest.hostCommand(room,'sender',S.D.partyTest.local(S.r,false).out[0].command).ok&&!M.lightAreasHost272(room).some(x=>x.id===lr.id));
let stop=S.D.partyTest.local(S.r,false).out[0].command;sync(S,[stop.id]);sync(T);
let v=packet('field-cast','damageField',8);v.plan236.cost=4;
check('actual field network cast queued',M.netBattlePowerBatch(room,'sender',v)==='queued');
let fr=room.battleDamageRequests.find(x=>x.requestId==='field-cast:0'),inc=incoming(T,fr);
check('field has concrete effect and recipient applies once',fr.powerKind==='effect'&&T.D.netBattleIncomingApply(T.r,inc)==='applied'&&T.D.netBattleIncomingApply(T.r,inc)==='applied'&&T.h.res.effects.filter(e=>e.powerId==='damageField').length===1&&T.D.damageFieldLevel272(T.h)===8);
check('owner receipt activates field',M.netBattleDamageResult(room,'target',{id:fr.id,heroId:T.h.id,result:'applied'})&&fr.maintenance270.phase==='active');
sync(T);
let fd={id:'field-manual-1',type:'maintenance270',hero:'receiver',effect:fr.id,expected:fr.maintenance270.rev,action:'fieldContact272',target272:'peace-p:sender:source',kind272:'contact',confirm272:true,epoch272:room.battleEpoch,round272:0};
check('unconfirmed and wrong author contact denied',!M.partyTest.hostCommand(room,'target',{...fd,id:'bad-contact',confirm272:false}).ok&&!M.partyTest.hostCommand(room,'other',{...fd,id:'wrong-contact',hero:'other'}).ok);
check('bearer confirmed actual contact creates response',M.partyTest.hostCommand(room,'target',fd).ok);
let rr=room.battleAreaChecks225.find(x=>x.rule==='field272');
check('field roll belongs to bearer and uses raised dice',rr?.did==='target'&&rr.dice272===8&&rr.victim272==='peace-p:sender:source');
const rv={check:rr.id,target:rr.target,heroId:'receiver',epoch:rr.epoch,round:rr.round,roll:12};
check('forged author denied',M.netAreaDefenseApply225(room,'other',{...rv,heroId:'other'})==='denied');
check('invalid physical damage denied',M.netAreaDefenseApply225(room,'target',{...rv,roll:-1})==='denied');
check('correct roll creates damage exactly once',M.netAreaDefenseApply225(room,'target',rv)==='applied'&&M.netAreaDefenseApply225(room,'target',rv)==='applied'&&room.battleDamageRequests.filter(x=>x.requestId===rr.id&&x.fieldResponse272).length===1);
let response=room.battleDamageRequests.find(x=>x.requestId===rr.id);
check('only attacker receives retaliation not bearer',response.delivery?.did==='sender'&&response.damage===12&&T.h.res.pp===targetPP);
const rin=incoming(S,response);check("attacker receives physical damage exactly once",S.D.netBattleIncomingApply(S.r,rin)==="applied"&&S.D.netBattleIncomingApply(S.r,rin)==="applied"&&M.netBattleDamageResult(room,"sender",{id:response.id,heroId:S.h.id,result:"applied"}));p.heroAttackToken=p.attackToken||"";

const attack=(id,contact=true,roll=10,kind='melee',claim)=>({id,heroId:'source',target:'peace-p:target:receiver',epoch:room.battleEpoch,round:0,rev:0,kind,man:'',rof:1,calc:'raw204',sizePolicy:'host',heroRev:1,sceneRev:M.sceneRevision(room),...(claim?{formAttack272:claim}:{}),targets:[{id:'peace-p:target:receiver',roll,damage:5,ap:0,delta:0,manualSize:0,damageFinal:true,damageDelta:0,condition:{distance:'',range:0,cover:0,light:'auto',size:'auto',areas272:[],fieldContact272:contact}}]});
const numfield=()=>room.battleAreaChecks225.filter(x=>x.rule==='field272').length;
let fieldCount=numfield();
check('ranged contact claim denied',M.netBattleAttackBatch(room,'sender',attack('ranged-contact',true,10,'ranged'))==='denied');
check('miss creates no retaliation',M.netBattleAttackBatch(room,'sender',attack('miss-contact',true,-10))==='applied'&&numfield()===fieldCount);
check('confirmed successful melee contact yields addressed reaction',M.netBattleAttackBatch(room,'sender',attack('hit-contact'))==='queued'&&numfield()===fieldCount+1);
check('repeat attack does not repeat reaction',M.netBattleAttackBatch(room,'sender',attack('hit-contact'))==='queued'&&numfield()===fieldCount+1);
let hitRow=room.battleDamageRequests.find(x=>x.requestId==='hit-contact:0');
check('ordinary attack receipt remains separate from field response',hitRow?.delivery?.did==='target'&&hitRow.fieldReaction272===true);
const hinc=incoming(T,hitRow);check('recipient accepts attack once',T.D.netBattleIncomingApply(T.r,hinc)==='applied'&&M.netBattleDamageResult(room,'target',{id:hitRow.id,heroId:T.h.id,result:'applied'}));
target.heroAttackToken=target.attackToken||'';
let noContact=attack('no-contact',false);check('melee without physical contact does not trigger field',M.netBattleAttackBatch(room,'sender',noContact)==='queued'&&numfield()===fieldCount+1);
let noRow=room.battleDamageRequests.find(x=>x.requestId==='no-contact:0');T.D.netBattleIncomingApply(T.r,incoming(T,noRow));M.netBattleDamageResult(room,'target',{id:noRow.id,heroId:T.h.id,result:'applied'});target.heroAttackToken=target.attackToken||'';
S.h.res.sh=false;S.h.res.wo=0;S.h.states=[];
sync(S);let opt=S.D.transformOpts().find(x=>x.m.atk?.length);
S.D.act.transformDo('shapeChange',opt.id,{outcome:'success',roll:4});
let fm=S.D.formOf(S.h),scmd=S.D.partyTest.local(S.r,false).out.find(x=>x.command.recordKind==='form')?.command;
check('actual form includes opaque form catalogue identity',fm&&scmd?.formMid272===opt.id);
p.heroStats.formId270=fm.id;p.heroStats.formMid272=fm.mid;
check('host validates acknowledged form registration',reg(S,scmd).ok);
check('new powers denied while form active',M.netBattlePowerBatch(room,'sender',packet('new-form-power','damageField',8))==='denied');

check('frozen gear attack denied while form active',M.netBattleAttackBatch(room,'sender',attack('frozen-gear',false))==='denied');
check('wrong form or attack index denied',M.netBattleAttackBatch(room,'sender',attack('wrong-form',false,8,'melee',{id:fm.id,index:999}))==='denied');
const natural=S.D.formAttackDef272(S.h,0);
check('actual natural attack accepted through existing packet',M.netBattleAttackBatch(room,'sender',attack('natural-form',false,8,natural.c==='ranged'?'ranged':'melee',{id:fm.id,index:0}))==='queued');
sync(S,[scmd.id]);S.D.save();S.D.load();
check('F5 restores form and frozen equipment snapshot',S.D.formOf(S.h)?.mid===opt.id&&S.D.formOf(S.h)?.id===fm.id);


const sc={id:'source-f272',name:'Source',side:'hero',wild:true,netRef:{roomId:room.id,did:'sender',heroId:'source'},card:{r:'Т',s:0},at:{strength:4},size:0,par:5,tgh:4,arm:0,pace:6,wo:0,fa:0,states:[]};
const tc={id:'receiver-f272',name:'Receiver',side:'hero',wild:true,netRef:{roomId:room.id,did:'target',heroId:'receiver'},card:{r:'2',s:1},at:{strength:6},size:0,par:5,tgh:6,arm:0,pace:6,wo:0,fa:0,states:[]};
M.S.gm.combat.push(sc,tc);room.battleRound={number:1,rev:1,phase:'active',current:M.gmGroupKey(tc),done:[],memberDone:[],held:[],groups:[],requests:[]};
const gcmd={...fd,id:'grapple-one272',expected:fr.maintenance270.rev,target272:sc.id,kind272:'grapple',round272:1};
const gcount=()=>room.battleAreaChecks225.filter(x=>x.rule==='field272'&&x.fieldKind272==='grapple').length;
check('explicit grapple in active round accepted',M.partyTest.hostCommand(room,'target',gcmd).ok&&gcount()===1);
check('same grapple repeated under new command ID is idempotent',M.partyTest.hostCommand(room,'target',{...gcmd,id:'grapple-two272'}).ok&&gcount()===1);
check('wrong round denied',!M.partyTest.hostCommand(room,'target',{...gcmd,id:'grapple-wrong272',round272:2}).ok);
const N=boot(),ND=N.D,nc=hero(N,'npc272');nc.pw.push({id:'shapeChange'});
const nrroom={id:'npc-room272',code:'NPC272X',name:'NPC',players:[],npcs:[],battleDamageMode:'auto',battleVisible:false};
ND.S.rooms.push(nrroom);ND.partyInit(nrroom);
const nf=ND.gmMake('NPC synthetic','','',true,nc.id);nrroom.npcs.push({id:'npc-ref272',heroId:nc.id,fighter:nf});
nc.hostCampaign={roomId:nrroom.id};ND.ui.id=nc.id;nc.res.wo=1;nc.ge=[{id:'dagger',uid:'npc-dagger',qty:1,slot:'hand1'}];
const npp=nc.res.pp,nb=ND.transformOpts().find(x=>x.m.atk?.length),ncost=ND.transformCost(nc);
ND.act.transformDo('shapeChange',nb.id,{outcome:'success',roll:4});
const nform=ND.formOf(nc),nrow=nrroom.battleDamageRequests.find(x=>x.id===nform?.id);
check('master full NPC registers canonical form and exact payment',nform&&nrow?.maintenance270.formMid272===nb.id&&nc.res.pp===npp-ncost);
nf.npcRef={roomId:nrroom.id,npcId:'npc-ref272'};
const d=ND.dv(nc),res=ND.gmApplyDamage(nf,d.tough+d.arm+4,0);
check('master targeted damage uses beast wounds not hero wounds',res.formHandled272&&nform.wounds===1&&nc.res.wo===1&&nc.ge[0].uid==='npc-dagger');
check('master can stop form with same inventory and hero wounds',ND.maintenanceNetworkAction270(nc,nrow.id,'stop')&&!ND.formOf(nc)&&nc.res.wo===1&&nc.ge[0].slot==='hand1');
console.log(count+' controlled network b272 checks passed');
