'use strict';
// Entire production JS loaded in a deterministic VM, no browser/no external transport.
// Inputs/confirmation are explicit fixtures; this tests real handlers and state, not CSS.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.resolve(__dirname,'..'),clone=x=>JSON.parse(JSON.stringify(x));
let count=0;function check(msg,v){assert.ok(v,msg);count++;console.log('PASS '+msg);}
function boot(store=new Map()){
  const fields={},messages=[],modals=[],window={addEventListener(){},location:{href:'http://localhost/index.html',origin:'http://localhost'},SW_BUILD:'270'};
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
function stats(size=0){return {v:1,locked:true,shaken:false,rank:1,xp:20,pace:6,parry:5,tough:6,armor:0,size,wounds:0,fatigue:0,bennies:3,pp:30,ppMax:30,formWounds:0,attackPen:0,attrs:{agility:'d6',smarts:'d6',spirit:'d6',strength:'d8',vigor:'d8'}};}
function player(did,id,size){return {did,heroId:id,heroName:id,build:270,heroStats:stats(size),heroRights:{wo:true,sh:true,fa:true,pp:true},heroFullHave:1,heroFullWanted:1,heroAttackToken:'',attackToken:''};}
const room={id:'host-room',code:'GROW269',name:'test',players:[player('sender','source',0),player('target','receiver',0),player('other','other',0)],npcs:[],battleDamageMode:'auto',battleVisible:true,battleEpoch:'grow-epoch'};
M.S.rooms.push(room);M.partyInit(room);
const send=(id,mode,units,extra={})=>{
 let note=choice(mode,units),target='peace-p:target:receiver';
 return {id,heroId:'source',powerId:'growthShrink',epoch:room.battleEpoch||room.battleEndedEpoch||null,round:0,rev:0,roll:8,target,calc:'raw204',heroRev:1,plan236:{variant:note,cost:2*units},note,targets:[{id:target,damage:0,ap:0}],...extra};
};


const packet=send('op270','grow',1),p=room.players[0];
check('host accepts b270 cast with existing operation validator',M.netBattlePowerBatch(room,'sender',packet)==='queued');
let row=room.battleDamageRequests[0];
K.field('growth-willing269','',true);M.act.growthApprove269(row.id,{dataset:{room:room.id}});
check('approved delivery owns one canonical life cycle',row.maintenance270?.phase==='delivering'&&row.maintenance270.cost===2&&row.maintenance270.remain===3&&row.maintenance270.auto===false);
const incoming=M.netBattleSnapshot(room,'target').incoming.find(x=>x.id===row.id);
check('target projection carries exact host ID, no caster private stats',incoming.maintenance270.id===row.id&&!Object.hasOwn(incoming.maintenance270,'pp')&&!Object.hasOwn(incoming.maintenance270,'stats'));
function profile270(did,id){
 const g=boot(),D=g.D,h=hero(g,id),r={code:room.code,roomId:room.id,masterDid:'GM',masterBuild:270,name:'synthetic'};
 h.campaign={key:D.campaignKey(r)};
 D.net.online={state:{active:true,role:'guest',code:r.code,masterDid:r.masterDid,sid:1},campaigns:()=>[r],selfDid:()=>did,partyConnected:()=>true,partySend(){return Promise.resolve(true)},heroChanged(){},battleView(){return null},battleReactionView(){return null}};
 return {g,D,get h(){return D.get(id)},r,did};
}
const S=profile270('sender','source'),T=profile270('target','receiver');
const srcPP=S.h.res.pp,targetPP=T.h.res.pp;
function proven(cmd){p.heroStats.pp=cmd.ppAfter;return {...cmd,heroRev:1};}
check('guest uses row identity, idempotent application and actual growth',T.D.netBattleIncomingApply(T.r,incoming)==='applied'&&T.D.netBattleIncomingApply(T.r,incoming)==='applied'&&T.h.res.effects.length===1&&T.h.res.effects[0].id===row.id&&T.D.dv(T.h).size===1&&T.h.res.pp===targetPP);
check('only addressed receipt activates canonical row',!M.netBattleDamageResult(room,'other',{id:row.id,heroId:'receiver',result:'applied'})&&M.netBattleDamageResult(room,'target',{id:row.id,heroId:'receiver',result:'applied'})&&row.maintenance270.phase==='active');
function sync(P,ids=[]){P.D.partyGuestMessage(P.r,clone(M.partyTest.view(room,P.did,ids,0)));return P.D.partyTest.local(P.r,false);}
let ls=sync(S),lt=sync(T);check('source and target receive only authorized view rows',ls?.view?.maintenance270?.length===1&&lt?.view?.maintenance270?.length===1&&M.partyTest.view(room,'other',[],0).maintenance270.length===0);
check('caster has −1 and recipient does not',S.D.maintenancePenalty270(S.h)===-1&&T.D.maintenancePenalty270(T.h)===0);
check('target requests without spending PP',T.D.maintenanceNetworkAction270(T.h,row.id,'request')&&T.h.res.pp===targetPP);
let req=lt.out[0].command;
check('host accepts friendly request and no duplicate request',M.partyTest.hostCommand(room,'target',req).ok&&M.partyTest.hostCommand(room,'target',req).ok&&row.maintenance270.request==='pending');
sync(T,[req.id]);sync(S);
check('target cannot forge caster extension',!M.partyTest.hostCommand(room,'target',{id:'forged',hero:'receiver',type:'maintenance270',effect:row.id,expected:row.maintenance270.rev,action:'extend',cost:2,ppBefore:30,ppAfter:28}).ok);
check('source reserves exact price once through actual durable queue',S.D.maintenanceNetworkAction270(S.h,row.id,'extend')&&S.h.res.pp===srcPP-2&&!S.D.maintenanceNetworkAction270(S.h,row.id,'extend'));
const op=ls.out[0].command,oldRev=row.maintenance270.rev;
check('host commits extension once, durable duplicate returns same receipt',M.partyTest.hostCommand(room,'sender',proven(op)).ok&&M.partyTest.hostCommand(room,'sender',proven(op)).ok&&row.maintenance270.remain===4&&row.maintenance270.rev===oldRev+1&&!row.maintenance270.request);
ls=sync(S,[op.id]);lt=sync(T);
check('projection extends actual effect with no recipient charge',T.h.res.effects[0].remain===4&&T.h.res.pp===targetPP&&S.h.res.pp===srcPP-2&&ls.out.length===0);
check('stale target action cannot extend or remove canonical effect',!M.partyTest.hostCommand(room,'target',{id:'forged-stop',hero:'receiver',type:'maintenance270',effect:row.id,expected:row.maintenance270.rev,action:'stop'}).ok);
room.battleDamageRequests.push(...Array.from({length:201},(_,i)=>({id:'recent-'+i,did:'other',heroId:'other',status:'applied',at:10+i})));
check('history compaction preserves a live effect row',M.netBattlePowerBatch(room,'sender',send('new270','grow',1))==='queued'&&room.battleDamageRequests.some(x=>x.id===row.id));
row.maintenance270.remain=1;sync(S);sync(T);
p.heroStats.pp=S.h.res.pp;
check('late extension reserves local cost before authoritative boundary',S.D.maintenanceNetworkAction270(S.h,row.id,'extend')&&S.h.res.pp===srcPP-4);
const late=ls.out[0].command;M.maintenanceTickTarget270(room,{netRef:{did:'target',heroId:'receiver'}});
check('natural expiry wins race; late receipt rejected and cannot resurrect effect',row.maintenance270.phase==='ended'&&!M.partyTest.hostCommand(room,'sender',proven(late)).ok);
ls=sync(S,[late.id]);lt=sync(T);
check('guest compensates rejected debit exactly once and effect removed',S.h.res.pp===srcPP-2&&ls.out.length===0&&T.h.res.effects.length===0);
sync(S,[late.id]);check('duplicate receipt does not refund twice',S.h.res.pp===srcPP-2);

function growActive(opid,receiver=T){
 const v=send(opid,'grow',1);check('queue growth '+opid,M.netBattlePowerBatch(room,'sender',v)==='queued');
 const rr=room.battleDamageRequests.find(x=>x.requestId===opid+':0');
 K.field('growth-willing269','',true);M.act.growthApprove269(rr.id,{dataset:{room:room.id}});
 const inc=M.netBattleSnapshot(room,'target').incoming.find(x=>x.id===rr.id);
 check('deliver growth '+opid,receiver.D.netBattleIncomingApply(receiver.r,inc)==='applied'&&M.netBattleDamageResult(room,'target',{id:rr.id,heroId:'receiver',result:'applied'}));
 return rr;
}
const one=growActive('conc-a'),two=growActive('conc-b');ls=sync(S);lt=sync(T);
check('two independent casts produce two penalties',S.D.maintenancePenalty270(S.h)===-2);
const srcActor={id:'peace-p:sender:source',name:'source',netRef:{did:'sender',heroId:'source'}};
const other=(room.players||[]).find(x=>x.did==='other');
function hitSource(id,dmg){
 const result=M.netBattleDamageApply(room,'other',{id,heroId:'other',target:srcActor.id,damage:dmg,ap:0,powerId:'bolt',powerKind:'attack',roll:4},null,true,false,true);
 assert.equal(result,'queued');
 const dr=room.battleDamageRequests.find(x=>x.requestId===id);
 const incoming=M.netBattleSnapshot(room,'sender').incoming.find(x=>x.id===dr.id);
 assert.ok(incoming);assert.equal(S.D.netBattleIncomingApply(S.r,incoming),'applied');
 const actual=S.D.netBattleIncomingConcentration270(S.r,incoming);
 check('actual guest wound receipt carries damage result, not private toughness',actual?.kind==='wound'&&actual.total===dmg);
 assert.equal(M.netBattleDamageResult(room,'sender',{id:dr.id,heroId:'source',result:'applied',penetrated:true,concentration270:actual}),true);
 return M.netBattleSnapshot(room,'sender').areaChecks225.find(x=>x.rule==='concentration270');
}
let pending=hitSource('wound1',12);
check('one mandatory concentration reaction for both cast rows, private to caster',pending?.kind270==='wound'&&pending.difficulty===12&&pending.peace270&&M.netBattleSnapshot(room,'target').areaChecks225.length===0);
const reaction=(x,roll,hero='source')=>({target:x.target,check:x.id,heroId:hero,epoch:x.epoch,round:x.round,roll});
check('forged reaction rejected and host extension blocked during concentration',M.netAreaDefenseApply225(room,'target',reaction(pending,20,'receiver'))==='denied'&&!M.partyTest.hostCommand(room,'sender',{type:'maintenance270',action:'extend',effect:one.id,expected:one.maintenance270.rev,hero:'source',id:'focus-forgery',cost:2,ppBefore:p.heroStats.pp,ppAfter:p.heroStats.pp-2}).ok);
check('strictly greater succeeds and keeps both effects',M.netAreaDefenseApply225(room,'sender',reaction(pending,13))==='applied'&&one.maintenance270.phase==='active'&&two.maintenance270.phase==='active');
const shock=M.maintenanceConcentrationHost270(room,srcActor,'shock',4,'shock-a');
check('non-damaging shock uses shared reaction, Smarts TN4',shock.rule==='concentration270'&&shock.kind270==='shock'&&shock.difficulty===4);
check('Smarts 4 succeeds and active casts remain',M.netAreaDefenseApply225(room,'sender',reaction(shock,4))==='applied'&&one.maintenance270.phase==='active');
const fail=M.maintenanceConcentrationHost270(room,srcActor,'wound',9,'wound-b');
check('tie fails and all active casts end, repeat receipt is harmless',M.netAreaDefenseApply225(room,'sender',reaction(fail,9))==='applied'&&M.netAreaDefenseApply225(room,'sender',reaction(fail,10))==='applied'&&one.maintenance270.phase==='ended'&&two.maintenance270.phase==='ended');
sync(S);sync(T);
check('loss projects to target and caster penalty clears',T.h.res.effects.length===0&&S.D.maintenancePenalty270(S.h)===0);
const selfId='self-armor270',selfPacket={id:selfId,self270:true,heroId:'source',powerId:'armor',epoch:room.battleEpoch||room.battleEndedEpoch||null,round:0,rev:0,roll:4,target:srcActor.id,calc:'raw204',heroRev:1,plan236:{variant:'default',cost:2},note:'',targets:[{id:srcActor.id,damage:0,ap:0}]};
p.heroStats.shaken=false;p.heroStats.wounds=0;
check('new self marker rejects forged other target',M.netBattlePowerBatch(room,'sender',{...selfPacket,target:'peace-p:target:receiver',targets:[{id:'peace-p:target:receiver',damage:0,ap:0}]})==='denied');
check('network self armor is same validated power batch',M.netBattlePowerBatch(room,'sender',selfPacket)==='queued');
let selfRow=room.battleDamageRequests.find(x=>x.requestId===selfId+':0');
if(!selfRow.delivery)M.act.netdamageaccept(selfRow.id,{dataset:{room:room.id}});
let si=M.netBattleSnapshot(room,'sender').incoming.find(x=>x.id===selfRow.id);
check('self source and target share one effect ID',si&&si.maintenance270.caster&&si.maintenance270.affected&&S.D.netBattleIncomingApply(S.r,si)==='applied'&&M.netBattleDamageResult(room,'sender',{id:selfRow.id,heroId:'source',result:'applied'}));
sync(S);check('self cast is counted once and actual armor applied',S.D.maintenancePenalty270(S.h)===-1&&S.D.dv(S.h).arm>=2&&S.h.res.effects[0].id===selfRow.id);

S.h.pw.push({id:'shapeChange'},{id:'summonAlly'});S.h.res.sh=false;S.h.res.wo=0;S.h.states=[];p.heroStats.pp=S.h.res.pp;p.heroStats.shaken=false;p.heroStats.wounds=0;
const bf=S.h.res.pp,bc=S.D.transformCost(S.h),opt=S.D.transformOpts()[0];
S.D.act.transformDo('shapeChange',opt.id,{outcome:'success',roll:4});
let fm=S.D.formOf(S.h);ls=S.D.partyTest.local(S.r,false);
check('actual guest form cast keeps earlier armor and reserves registration in same queue',fm?.maintenanceLink270?.pending&&S.h.res.effects.some(x=>x.id===selfRow.id)&&S.h.res.pp===bf-bc&&ls.out.some(x=>x.command.action==='register'&&x.command.effect===fm.id));
let freg=ls.out.find(x=>x.command.action==='register'&&x.command.effect===fm.id).command;
check('host adopts original form record and same caster PP debit',M.partyTest.hostCommand(room,'sender',proven(freg)).ok);
let fr=room.battleDamageRequests.find(x=>x.id===freg.effect);
check('form canonical duration 10 rounds, one PP per minute',fr.maintenance270.recordKind==='form'&&fr.maintenance270.remain===10&&fr.maintenance270.period===10&&fr.maintenance270.cost===1);
ls=sync(S,[freg.id]);fm=S.D.formOf(S.h);
check('form registration receipt links exact same record; no second payment',fm.id===fr.id&&!fm.maintenanceLink270.pending&&S.h.res.pp===bf-bc&&S.D.maintenancePenalty270(S.h)===-2);
p.heroStats.pp=S.h.res.pp;
check('network form extension uses caster pool',S.D.maintenanceNetworkAction270(S.h,fr.id,'extend')&&S.h.res.pp===bf-bc-1);
const formOp=ls.out.find(o=>o.command.effect===fr.id).command;
check('host extends form for full minute, not one round',M.partyTest.hostCommand(room,'sender',proven(formOp)).ok&&fr.maintenance270.remain===20);
ls=sync(S,[formOp.id]);check('form projection updates actual timer and earlier armor stays',S.D.formOf(S.h).remain===20&&S.D.dv(S.h).arm>=2);
const loss=M.maintenanceConcentrationHost270(room,srcActor,'wound',8,'form-loss');
check('one failed host concentration check removes form and earlier armor',M.netAreaDefenseApply225(room,'sender',reaction(loss,8))==='applied'&&fr.maintenance270.phase==='ended'&&selfRow.maintenance270.phase==='ended');
sync(S);check('source projection returns to original form and loses armor',!S.D.formOf(S.h)&&S.h.res.effects.length===0&&S.D.maintenancePenalty270(S.h)===0);
p.heroStats.pp=S.h.res.pp;
S.D.net.online.battleView=()=>({fresh:true,data:clone(M.netBattleSnapshot(room,'sender'))});
const sb=S.h.res.pp;S.D.act.summonDo('summonAlly','bodyguard',{outcome:'success',roll:4});
const sm=S.h.summoned[0];ls=S.D.partyTest.local(S.r,false);
let sreg=ls.out.find(o=>o.command.effect===sm?.id)?.command;
check('real guest summon reuses original record and registration',!!sm&&sreg?.recordKind==='summon'&&S.h.res.pp===sb-3);
check('host recognizes stable summon identity',M.partyTest.hostCommand(room,'sender',proven(sreg)).ok);
const sr=room.battleDamageRequests.find(x=>x.id===sm.id);ls=sync(S,[sreg.id]);
check('summon timer is host canonical, no second PP reserve',sr.maintenance270.remain===3&&S.D.maintenancePenalty270(S.h)===-1&&S.h.res.pp===sb-3);
S.D.act.summondel(sm.id);const stop=ls.out.find(o=>o.command.effect===sm.id).command;
check('dismissal is authorised host action, not local orphaning',stop.action==='stop'&&M.partyTest.hostCommand(room,'sender',stop).ok&&sr.maintenance270.phase==='ended');
sync(S,[stop.id]);check('summon physically dismissed after receipt',!S.h.summoned.length&&S.D.maintenancePenalty270(S.h)===0);

const O=profile270('other','other');
const ids=['peace-p:target:receiver','peace-p:other:other'],group={id:'group270',heroId:'source',powerId:'boostLower',epoch:room.battleEpoch||room.battleEndedEpoch||null,round:0,rev:0,roll:8,target:ids[0],calc:'raw204',heroRev:1,plan236:{variant:'default',cost:4},note:'boost:at:strength',targets:ids.map(id=>({id,damage:0,ap:0}))};
check('two-target cast uses one existing priced operation',M.netBattlePowerBatch(room,'sender',group)==='queued');
let groupRows=room.battleDamageRequests.filter(x=>x.attackId===group.id);
for(const [i,P] of [[0,T],[1,O]]){
 const row=groupRows[i];
 if(!row.delivery)M.act.netdamageaccept(row.id,{dataset:{room:room.id}});
 const inc=M.netBattleSnapshot(room,P.did).incoming.find(x=>x.id===row.id);
 check('apply group target '+P.did,!!inc&&P.D.netBattleIncomingApply(P.r,inc)==='applied'&&M.netBattleDamageResult(room,P.did,{id:row.id,heroId:P.h.id,result:'applied'}));
}
ls=sync(S);sync(T);sync(O);
check('one group penalty, both real effects, cost per target',S.D.maintenancePenalty270(S.h)===-1&&groupRows.every(x=>x.maintenance270.cast===group.id&&x.maintenance270.cost===1)&&T.D.atEff(T.h,'strength')>T.h.at.strength&&O.D.atEff(O.h,'strength')>O.h.at.strength);
check('GM stops just one group target',M.partyTest.hostCommand(room,'@master',{type:'maintenance270',action:'stop',effect:groupRows[0].id,expected:groupRows[0].maintenance270.rev,hero:'source',id:'gm-stop-group'}).ok&&groupRows[1].maintenance270.phase==='active');
sync(S);sync(T);sync(O);
check('remaining group retains penalty; removed target restored',S.D.maintenancePenalty270(S.h)===-1&&!T.h.res.effects.length&&O.h.res.effects.length===1);
let ar=groupRows[1];p.heroStats.pp=S.h.res.pp;
check('caster sets auto policy on its own effect',S.D.maintenanceNetworkAction270(S.h,ar.id,'policy',{auto:true,reserve:0}));
let pol=ls.out.find(x=>x.command.effect===ar.id).command;check('host stores policy',M.partyTest.hostCommand(room,'sender',pol).ok);
ls=sync(S,[pol.id]);ar.maintenance270.remain=1;ar.maintenance270.rev++;room.party.rev++;
const autoPP=S.h.res.pp;ls=sync(S);
check('guest auto reserves one interval only once on last round',S.h.res.pp===autoPP-1&&ls.out.filter(x=>x.command.effect===ar.id&&x.command.action==='extend').length===1);
sync(S);check('repeated view cannot duplicate auto reservation',S.h.res.pp===autoPP-1);
const ap=ls.out.find(x=>x.command.effect===ar.id&&x.command.action==='extend').command;
check('auto operation commits at host',M.partyTest.hostCommand(room,'sender',proven(ap)).ok&&ar.maintenance270.remain===2);
ls=sync(S,[ap.id]);sync(O);
check('auto renewal changed actual target duration',O.h.res.effects[0].remain===2&&S.h.res.pp===autoPP-1);
S.D.save();const RX=boot(S.g.store),RD=RX.D;RD.load();const rh=RD.get('source');
check('F5 preserves party outbox, projection snapshot and caster resource',rh.res.pp===S.h.res.pp&&RD.S.partyLocal.some(l=>l.view?.maintenance270?.some(x=>x.id===ar.id)));

const gdel=send('delegate270','grow',1);check('new targeted growth awaits GM veto',M.netBattlePowerBatch(room,'sender',gdel)==='queued');
const dg=room.battleDamageRequests.find(x=>x.requestId==='delegate270:0');
M.act.growthDelegate270(dg.id,{dataset:{room:room.id}});
const defense=M.netBattleSnapshot(room,'target').areaChecks225.find(x=>x.rule==='growth270');
check('GM can delegate actual physical Spirit or consent to target',defense?.difficulty===8&&defense.peace270&&M.netBattleSnapshot(room,'sender').areaChecks225.every(x=>x.rule!=='growth270'));
check('unrelated actor cannot answer target resistance',M.netAreaDefenseApply225(room,'other',{...reaction(defense,8,'other'),willing270:false})==='denied');
check('target opposed tie resists without applying',M.netAreaDefenseApply225(room,'target',{...reaction(defense,8,'receiver'),willing270:false})==='applied'&&dg.status==='rejected'&&!dg.delivery);
const gdel2=send('delegate-consent270','grow',1);M.netBattlePowerBatch(room,'sender',gdel2);
const dc=room.battleDamageRequests.find(x=>x.requestId==='delegate-consent270:0');
M.act.growthDelegate270(dc.id,{dataset:{room:room.id}});
const cons=M.netBattleSnapshot(room,'target').areaChecks225.find(x=>x.rule==='growth270');
check('willing target needs no invented physical result',M.netAreaDefenseApply225(room,'target',{...reaction(cons,0,'receiver'),willing270:true})==='applied'&&dc.delivery.did==='target');
const inc2=M.netBattleSnapshot(room,'target').incoming.find(x=>x.id===dc.id);
check('actual result applied once after delegated consent',T.D.netBattleIncomingApply(T.r,inc2)==='applied'&&M.netBattleDamageResult(room,'target',{id:dc.id,heroId:'receiver',result:'applied'}));
const B=boot(),BD=B.D;
const br={id:'combat-room270',name:'Combat',code:'TEST270B',players:[player('sender','source',-2)],npcs:[],battleDamageMode:'auto',battleVisible:true,battleEpoch:'combat-270'};
BD.S.rooms.push(br);BD.partyInit(br);
const source={id:'source-f270',name:'Source',side:'hero',wild:true,netRef:{roomId:br.id,did:'sender',heroId:'source'},card:{r:'Т',s:0},at:{strength:4},size:-2,par:5,tgh:4,arm:0,pace:6,wo:0,fa:0,states:[]};
const foe={id:'foe-f270',name:'Hidden stats',side:'foe',wild:true,combatRoomId:br.id,card:{r:'2',s:1},at:{strength:12},sk:[],size:4,par:5,tgh:9,arm:2,pace:6,wo:0,fa:0,states:[],battleReveal:[]};
BD.S.gm.combat.push(source,foe);br.battleRound={number:1,rev:1,phase:'active',current:BD.gmGroupKey(source),done:[],memberDone:[],held:[],groups:[],requests:[]};
const ccast={id:'foe-op270',heroId:'source',powerId:'growthShrink',epoch:br.battleEpoch,round:br.battleRound.number,rev:br.battleRound.rev,roll:8,target:foe.id,calc:'raw204',heroRev:1,plan236:{variant:choice('grow',4),cost:8},note:choice('grow',4),targets:[{id:foe.id,damage:0,ap:0}]};
check('statblock target actual controlled cast queues',BD.netBattlePowerBatch(br,'sender',ccast)==='queued');
const er=br.battleDamageRequests.find(x=>x.requestId==='foe-op270:0');B.field('growth-willing269','',true);BD.act.growthApprove269(er.id,{dataset:{room:br.id}});
check('enemy statblock maintains real effective size and no extra secret stats',er.maintenance270.phase==='active'&&!er.maintenance270.friendly&&foe.protectionEffects266[0].id===er.id&&BD.gmSizeInfo269(foe).size===8&&BD.netBattleSnapshot(br,'sender').order.find(x=>x.id===foe.id).targetSize===undefined);
check('GM removal of exact enemy effect restores real size',BD.partyTest.hostCommand(br,'@master',{type:'maintenance270',action:'stop',effect:er.id,expected:er.maintenance270.rev,hero:'source',id:'stopfoe270'}).ok&&BD.gmSizeInfo269(foe).size===4);

check('master initializes existing campaign calendar',M.partyTest.hostCommand(room,'@master',{type:'clockInit',day:1,time:'12:00',id:'clock270'}).ok);
S.h.res.pp=10;p.heroStats.pp=10;p.heroStats.shaken=false;p.heroStats.wounds=0;ls=sync(S);sync(T);
const nightId='night270',night={id:nightId,heroId:'source',powerId:'darksight',epoch:room.battleEpoch||room.battleEndedEpoch||null,round:0,rev:0,roll:4,target:'peace-p:target:receiver',calc:'raw204',heroRev:1,plan236:{variant:'default',cost:1},note:'',targets:[{id:'peace-p:target:receiver',damage:0,ap:0}]};
check('long timed directed cast uses existing calendar',M.netBattlePowerBatch(room,'sender',night)==='queued');
const nr=room.battleDamageRequests.find(x=>x.requestId===nightId+':0');
if(!nr.delivery)M.act.netdamageaccept(nr.id,{dataset:{room:room.id}});
const ni=M.netBattleSnapshot(room,'target').incoming.find(x=>x.id===nr.id);
check('long effect wire and actual target retain same existing clock ID',ni?.maintenance270.clockId===room.party.clock.id&&T.D.netBattleIncomingApply(T.r,ni)==='applied'&&M.netBattleDamageResult(room,'target',{id:nr.id,heroId:'receiver',result:'applied'}));
ls=sync(S);sync(T);
check('guest long policy opted in',S.D.maintenanceNetworkAction270(S.h,nr.id,'policy',{auto:true,reserve:0}));
const np=ls.out.find(x=>x.command.effect===nr.id).command;check('host stores guest long policy',M.partyTest.hostCommand(room,'sender',np).ok);
ls=sync(S,[np.id]);
const w=room.party.clock,f=M.clockTest.forecast(w,120,room.party,room);
const firstAdvance=M.partyTest.hostCommand(room,'@master',{type:'clockAdvance',id:'advanceA270',expected:w.rev,delta:120,stamp:f.stamp});
check('long clock jump waits for guest auto receipts before advancing',firstAdvance.ok&&firstAdvance.status==='pending'&&w.elapsed===0&&nr.maintenance270.offerThrough===7200);
ls=sync(S);
for(let i=0;i<2;i++){
 const a=ls.out.find(x=>x.command.effect===nr.id&&x.command.action==='extend');check('prepare exact long interval '+i,!!a&&a.cost===1&&M.partyTest.hostCommand(room,'sender',proven(a.command)).ok);
 ls=sync(S,[a.command.id]);
}
check('two periods prepaid, no third, caster spends exactly two PP',nr.maintenance270.end===10800&&S.h.res.pp===8&&!ls.out.some(x=>x.command.effect===nr.id));
const f2=M.clockTest.forecast(w,120,room.party,room);
check('retry commits same calendar advance without double spending',M.partyTest.hostCommand(room,'@master',{type:'clockAdvance',id:'advanceB270',expected:w.rev,delta:120,stamp:f2.stamp}).ok&&w.elapsed===120&&nr.maintenance270.phase==='active');
sync(S);sync(T);check('recipient keeps long effect until authoritative third hour, no PP charge',T.h.res.effects.some(e=>e.id===nr.id&&e.gameTime.ends===180)&&T.h.res.pp===targetPP&&S.h.res.pp===8);

S.h.res.wo=0;S.h.res.sh=false;S.h.states=[];S.h.res.ben=3;
const hitTN=S.D.dv(S.h).tough+S.D.dv(S.h).arm+4,soak=hitSource('wound-to-soak270',hitTN);
check('network wound reaction carries only actual wound count for target soak',soak?.wounds270===1&&S.h.res.wo===1);
const absorbed=S.D.soakApply270(S.h,soak.wounds270,4);
check('standard soak removes actual wound and costs one personal coin',absorbed.all&&S.h.res.wo===0&&S.h.res.ben===2);
check('complete absorption resolves mandatory check without fictitious supernatural roll',M.netAreaDefenseApply225(room,'sender',{...reaction(soak,0),soaked270:true})==='applied'&&nr.maintenance270.phase==='active');
const N=boot(),ND=N.D,nc=hero(N,'npc270');nc.pw.push({id:'shapeChange'});
const nrroom={id:'npc-room270',code:'NPC270X',name:'NPC',players:[],npcs:[],battleDamageMode:'auto',battleVisible:false};
ND.S.rooms.push(nrroom);ND.partyInit(nrroom);
const nf=ND.gmMake('NPC synthetic','','',true);nrroom.npcs.push({id:'npc-ref270',heroId:nc.id,fighter:nf});
nc.hostCampaign={roomId:nrroom.id};ND.ui.id=nc.id;
const npp=nc.res.pp,nb=ND.transformOpts()[0],ncost=ND.transformCost(nc);
ND.act.transformDo('shapeChange',nb.id,{outcome:'success',roll:4});
const nform=ND.formOf(nc),nrow=nrroom.battleDamageRequests.find(x=>x.id===nform?.id);
check('full NPC caster registers authoritative form without guest transport',!!nform&&nrow?.did==='master'&&nrow.maintenance270.phase==='active'&&nc.res.pp===npp-ncost);
check('GM NPC extension deducts only NPC own PP and updates real form timer',ND.maintenanceNetworkAction270(nc,nrow.id,'extend')&&nc.res.pp===npp-ncost-1&&nform.remain===20);
check('GM NPC stop restores form through existing record',ND.maintenanceNetworkAction270(nc,nrow.id,'stop')&&!ND.formOf(nc)&&nrow.maintenance270.phase==='ended');

S.h.pw.push({id:'deflection'});p.heroStats.pp=S.h.res.pp;ls=sync(S);
check('guest explicitly marks prior paid tabletop power without a second activation',S.D.maintenanceManualMark270(S.h,'deflection','round'));
const mark=S.h.res.effects.find(x=>x.trackedPower270==='deflection'),mp=ls.out.find(x=>x.command.effect===mark.id).command;
check('host records manual source with no actual shield effect or duplicate cost',M.partyTest.hostCommand(room,'sender',proven(mp)).ok&&S.D.defensePowerInfo266(S.h.res.effects).shield===0);
sync(S,[mp.id]);check('manual source tracked with actual casting penalty and explicit marker',S.D.maintenanceNetworkRows270(S.h).some(x=>x.id===mark.id&&x.manual)&&S.D.defensePowerInfo266(S.h.res.effects).shield===0);

const aged=dc.id,oldIncoming=inc2;
M.partyTest.hostCommand(room,'@master',{type:'maintenance270',action:'stop',effect:aged,expected:dc.maintenance270.rev,hero:'source',id:'stop-aged'});
sync(T);
check('target effect removed before stale delivery replay',!T.h.res.effects.some(e=>e.id===aged));
T.D.S.netReceipts=T.D.retainNetReceipts270(T.D.S.netReceipts.concat(Array.from({length:2100},(_,i)=>({id:'routine-'+i,roomId:T.r.roomId,masterDid:'GM',result:'applied'}))));
T.D.save();const AG=boot(T.g.store),AD=AG.D;AD.load();
check('durable upkeep receipt survives 2000 newer routine receipts and F5, stale delivery does not resurrect',AD.netBattleIncomingApply(T.r,oldIncoming)==='applied'&&!AD.get('receiver').res.effects.some(e=>e.id===aged));
p.heroStats.pp=S.h.res.pp;ls=sync(S);
check('paid operation reserves PP locally before simulated F5',S.D.maintenanceNetworkAction270(S.h,nr.id,'extend'));
const f5op=ls.out.find(x=>x.command.effect===nr.id&&x.command.action==='extend').command,heldPP=S.h.res.pp;
check('forged host payment without acknowledged debit proof denied',!M.partyTest.hostCommand(room,'sender',{...f5op,id:'forged-proof',heroRev:987}).ok);
check('legitimate proof accepted',M.partyTest.hostCommand(room,'sender',proven(f5op)).ok);
S.D.save();const RS=boot(S.g.store),RSD=RS.D;RSD.load();
RSD.net.online={...S.D.net.online,heroChanged(){},partySend(){return Promise.resolve(true)}};
RSD.partyGuestMessage(S.r,clone(M.partyTest.view(room,'sender',[f5op.id],0)));
check('F5 pending local debit is settled without a second charge',RSD.get('source').res.pp===heldPP&&!RSD.partyTest.local(S.r,false).out.some(o=>o.command.id===f5op.id));

ls=sync(S,[f5op.id]);p.heroStats.pp=S.h.res.pp;S.h.res.sh=false;S.h.res.wo=0;S.h.states=[];
const prior=S.h.res.pp,beast2=S.D.transformOpts()[0];
S.D.act.transformDo('shapeChange',beast2.id,{outcome:'success',roll:4});
const refusedForm=S.D.formOf(S.h),reg=ls.out.find(x=>x.command.effect===refusedForm?.id&&x.command.action==='register')?.command;
check('technical register rejection fixture has locally reserved activation',!!reg&&S.h.res.pp===prior-reg.activation);
check('invalid registration proof produces durable technical rejection',!M.partyTest.hostCommand(room,'sender',{...reg,heroRev:987}).ok);
ls=sync(S,[reg.id]);
check('technical registration rejection removes only new form and restores activation reservation',!S.D.formOf(S.h)&&S.h.res.pp===prior);
sync(S,[reg.id]);check('duplicate registration rejection cannot refund twice',S.h.res.pp===prior);
console.log(count+' b270 network core controlled checks passed');
