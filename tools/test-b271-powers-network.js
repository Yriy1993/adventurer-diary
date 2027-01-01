'use strict';
// Entire production JS loaded in a deterministic VM, no browser/no external transport.
// Inputs/confirmation are explicit fixtures; this tests real handlers and state, not CSS.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.resolve(__dirname,'..'),clone=x=>JSON.parse(JSON.stringify(x));
let count=0;function check(msg,v){assert.ok(v,msg);count++;console.log('PASS '+msg);}
function boot(store=new Map()){
  const fields={},messages=[],modals=[],window={addEventListener(){},location:{href:'http://localhost/index.html',origin:'http://localhost'},SW_BUILD:'271'};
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
function player(did,id,size){return {did,heroId:id,heroName:id,build:271,heroStats:stats(size),heroRights:{wo:true,sh:true,fa:true,pp:true},heroFullHave:1,heroFullWanted:1,heroAttackToken:'',attackToken:''};}
const room={id:'host-room',code:'GROW269',name:'test',players:[player('sender','source',0),player('target','receiver',0),player('other','other',0)],npcs:[],battleDamageMode:'auto',battleVisible:true,battleEpoch:'grow-epoch'};
M.S.rooms.push(room);M.partyInit(room);
const send=(id,mode,units,extra={})=>{
 let note=choice(mode,units),target='peace-p:target:receiver';
 return {id,heroId:'source',powerId:'growthShrink',epoch:room.battleEpoch||room.battleEndedEpoch||null,round:0,rev:0,roll:8,target,calc:'raw204',heroRev:1,plan236:{variant:note,cost:2*units},note,targets:[{id:target,damage:0,ap:0}],...extra};
};


function profile270(did,id){
 const g=boot(),D=g.D,h=hero(g,id),r={code:room.code,roomId:room.id,masterDid:'GM',masterBuild:271,name:'synthetic'};
 h.campaign={key:D.campaignKey(r),name:r.name,rev:1,data:{sig:'synthetic-rules',rules:clone(D.S.rules),states:clone(D.S.states)}};
 D.net.online={state:{active:true,role:'guest',code:r.code,masterDid:r.masterDid,sid:1},campaigns:()=>[r],selfDid:()=>did,partyConnected:()=>true,partySend(){return Promise.resolve(true)},heroChanged(){},battleView(){return null},battleReactionView(){return g.view||null},battleRequest(){g.requested=true}};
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
let row=submit('smite-a','smite',8);let inc=incoming(T,row);
check('actual addressed smite is not manual marker; authoritative delivering record',row.powerKind==='effect'&&row.maintenance270?.phase==='delivering'&&inc?.powerId==='smite');
check('hidden gear not sent to source/other; target only gets delivery',M.netBattleSnapshot(room,'sender').incoming.length===0&&M.netBattleSnapshot(room,'other').incoming.length===0&&!Object.hasOwn(inc,'gear')&&!Object.hasOwn(inc.maintenance270,'pp'));
check('receiving does not apply or charge until owner chooses',T.D.netBattleIncomingApply(T.r,inc)===null&&!T.h.res.effects.length&&T.h.res.pp===targetPP);
sync(T);T.D.act.smiteGuestOpen271(row.id);check('owner dialog concrete eligible unique weapons, excludes empty and stack',T.g.modals.at(-1)?.includes('pistol1')&&T.g.modals.at(-1)?.includes('dagger1')&&!T.g.modals.at(-1)?.includes('empty1')&&!T.g.modals.at(-1)?.includes('stack1')&&T.g.modals.at(-1)?.includes('перезарядка'));
T.g.field('smite-guest271','empty1');T.D.act.smiteGuestPick271(row.id,{dataset:{}});check('stale / empty selection no committed result',!T.h.res.effects.length&&!T.g.requested);
T.g.field('smite-guest271','pistol1');T.D.act.smiteGuestPick271(row.id,{dataset:{}});check('owner actual handler commits one +4 exact item, asks for fresh snapshot',T.D.smiteDamage271(T.h,'pistol1')===4&&T.D.smiteDamage271(T.h,'dagger1')===0&&T.g.requested&&T.h.res.pp===targetPP);
check('receipt repeats same result and exact UID, no duplicate effect',T.D.netBattleIncomingApply(T.r,inc)==='applied'&&T.D.netBattleIncomingSmite271(T.r,inc)==='pistol1'&&T.h.res.effects.length===1);
check('wrong author and invalid UID refused on host',!M.netBattleDamageResult(room,'other',receipt(T,row,inc))&&!M.netBattleDamageResult(room,'target',{...receipt(T,row,inc),smiteUid271:'bad uid'}));
check('owner receipt activates exact canonical identity',M.netBattleDamageResult(room,'target',receipt(T,row,inc))&&row.maintenance270.phase==='active'&&row.maintenance270.smiteUid271==='pistol1');
check('duplicate host result no-op',!M.netBattleDamageResult(room,'target',receipt(T,row,inc)));
sync(S);sync(T);
check('caster has upkeep penalty and warning, not recipient',S.D.maintenancePenalty270(S.h)===-1&&T.D.maintenancePenalty270(T.h)===0&&S.D.maintenanceMemo270(S.h).includes('перезарядка')&&T.D.maintenanceMemo270(T.h).includes('перезарядка'));
check('private canonical view does not disclose chosen UID to caster',!JSON.stringify(M.partyTest.view(room,'sender',[],0).maintenance270).includes('pistol1'));
check('friendly recipient can request upkeep without paying',T.D.maintenanceNetworkAction270(T.h,row.id,'request')&&T.h.res.pp===targetPP);
let lt=T.D.partyTest.local(T.r,false),req=lt.out[0].command;
check('host accepts request and refuses recipient extension',M.partyTest.hostCommand(room,'target',req).ok&&!M.partyTest.hostCommand(room,'target',{id:'forged-extend271',type:'maintenance270',hero:'receiver',effect:row.id,expected:row.maintenance270.rev,action:'extend',cost:1,ppBefore:30,ppAfter:29}).ok);
sync(T,[req.id]);let ls=sync(S),sourcePP=S.h.res.pp;
check('caster pays exactly one upkeep through existing queue',S.D.maintenanceNetworkAction270(S.h,row.id,'extend')&&S.h.res.pp===sourcePP-1);
const debit=ls.out[0].command;p.heroStats.pp=debit.ppAfter;
check('authenticated debit proof extends existing timer only once',M.partyTest.hostCommand(room,'sender',{...debit,heroRev:1}).ok&&M.partyTest.hostCommand(room,'sender',{...debit,heroRev:1}).ok&&row.maintenance270.remain===4);
sync(S,[debit.id]);sync(T);check('target projection extends same UID and cap without charging PP',T.h.res.effects[0].id===row.id&&T.h.res.effects[0].remain===4&&T.h.res.effects[0].smiteCap271===3&&T.h.res.pp===targetPP);
T.D.save();T.D.load();check('F5 persists selection receipt and exact UID',T.D.netBattleIncomingApply(T.r,inc)==='applied'&&T.D.smiteDamage271(T.h,'pistol1')===4&&T.h.res.effects.length===1);
let row2=submit('smite-b','smite',4),inc2=incoming(T,row2);const rr2=T.D.netBattleIncomingApply(T.r,inc2,'dagger1'),res2=M.netBattleDamageResult(room,'target',receipt(T,row2,inc2));check('second cast different weapon independent',rr2==='applied'&&res2&&row.maintenance270.phase==='active'&&row2.maintenance270.phase==='active'&&T.D.smiteDamage271(T.h,'dagger1')===2);
let row3=submit('smite-c','smite',4),inc3=incoming(T,row3);check('recast same weapon replaces only its old canonical row',T.D.netBattleIncomingApply(T.r,inc3,'dagger1')==='applied'&&M.netBattleDamageResult(room,'target',receipt(T,row3,inc3))&&row2.maintenance270.phase==='ended'&&row.maintenance270.phase==='active'&&row3.maintenance270.phase==='active');
const priorEffects=clone(T.h.res.effects);T.D.smiteEndHand(T.h,'pistol1');T.D.save();check('retirement durable before next target snapshot',T.h.res.smiteEnded271?.includes(row.id)&&!T.D.smiteDamage271(T.h,'pistol1'));
T.D.S.netAttackOutbox=[{roomId:T.r.roomId,masterDid:T.r.masterDid,payload:{heroId:T.h.id},refund253:{changes:[{key:'effects',before:priorEffects,after:clone(T.h.res.effects)}]}}];
let pendingProof=T.D.smiteSnapshot271(T.h,T.r);
check('last shot pending outbox does not prematurely retire host record',pendingProof.seen.includes(row.id)&&!pendingProof.ended.includes(row.id));
T.D.S.netAttackOutbox=[];let settledProof=T.D.smiteSnapshot271(T.h,T.r);
check('settled last shot announces the opaque retired effect',!settledProof.seen.includes(row.id)&&settledProof.ended.includes(row.id));
T.D.save();T.D.load();check('F5 retains durable retirement; no resurrection',T.D.smiteSnapshot271(T.h,T.r).ended.includes(row.id)&&!T.D.smiteDamage271(T.h,'pistol1'));
const staleStats={...p.heroStats,summons:[],smiteEnded271:[row.id]};M.netSummonReconcile(room,p,staleStats);check('source cannot retire a different owner weapon with forged retirement',row.maintenance270.phase==='active');
let stat={...target.heroStats,summons:[],smiteEnded271:T.h.res.smiteEnded271,maintenanceSelfRecords270:T.h.res.effects.filter(e=>e.maintenanceLink270).map(e=>e.id)};M.netSummonReconcile(room,target,stat);
check('authenticated actual owner retirement ends canonical even before seen record',row.maintenance270.phase==='ended'&&row3.maintenance270.phase==='active');
sync(S);sync(T);check('old delivery replay cannot resurrect retired weapon',T.D.netBattleIncomingApply(T.r,inc,'pistol1')==='applied'&&!T.D.smiteDamage271(T.h,'pistol1')&&S.D.maintenancePenalty270(S.h)===-1);
let decline=submit('smite-d','smite',4),di=incoming(T,decline);
check('owner explicit refusal commits rejected receipt, no target PP',T.D.netBattleIncomingApply(T.r,di,'')==='rejected'&&M.netBattleDamageResult(room,'target',{id:decline.id,heroId:T.h.id,result:'rejected'})&&decline.maintenance270.phase==='ended'&&T.h.res.pp===targetPP);
let group=packet('group-smite','smite',8,'',['peace-p:target:receiver','peace-p:other:other']);
check('two paid targets one cast',M.netBattlePowerBatch(room,'sender',group)==='queued');
let gr=room.battleDamageRequests.filter(x=>x.attackId==='group-smite');
check('independent target rows share cast',gr.length===2&&gr[0].maintenance270.cast===gr[1].maintenance270.cast&&gr.every(x=>x.maintenance270.cost===1));
for(const [P,r,uid] of [[T,gr[0],'dagger1'],[O,gr[1],'otherknife']]){let x=incoming(P,r);check('apply group weapon '+P.did,P.D.netBattleIncomingApply(P.r,x,uid)==='applied'&&M.netBattleDamageResult(room,P.did,receipt(P,r,x)));}
sync(S);check('only one penalty for grouped cast even on two owners',S.D.maintenancePenalty270(S.h)===-1);
p.heroStats.rank=1;check('host rejects gift edge of equal caster rank',M.netBattlePowerBatch(room,'sender',packet('gift-forged','warriorGift',8,'block'))==='denied');
p.heroStats.rank=3;check('host rejects noncombat trait',M.netBattlePowerBatch(room,'sender',packet('gift-invalid','warriorGift',8,'quick'))==='denied');
let gift=submit('gift-a','warriorGift',8,'improvedBlock'),gi=incoming(T,gift),par=T.D.dv(T.h).parry;
check('gift to lower-rank target ignores prerequisites and no PP',T.D.netBattleIncomingApply(T.r,gi)==='applied'&&M.netBattleDamageResult(room,'target',{id:gift.id,heroId:T.h.id,result:'applied'})&&T.D.dv(T.h).parry===par+2&&T.h.res.pp===targetPP);
let gift2=submit('gift-b','warriorGift',4,'martialArtist'),gi2=incoming(T,gift2);
check('replacement of gift canonical and actual stat, no skill purchase',T.D.netBattleIncomingApply(T.r,gi2)==='applied'&&M.netBattleDamageResult(room,'target',{id:gift2.id,heroId:T.h.id,result:'applied'})&&gift.maintenance270.phase==='ended'&&gift2.maintenance270.phase==='active'&&T.D.dv(T.h).parry===par&&T.D.hs(T.h,'martialArtist')&&!T.h.ed.some(x=>x.id==='martialArtist'));
check('gift replay cannot restore former trait',T.D.netBattleIncomingApply(T.r,gi)==='applied'&&!T.D.hs(T.h,'improvedBlock'));
T.D.save();T.D.load();check('F5 keeps replacement gift, not previously replaced trait',T.D.hs(T.h,'martialArtist')&&!T.D.hs(T.h,'improvedBlock')&&T.h.res.effects.filter(e=>e.powerId==='warriorGift').length===1);
check('host rejects forged clock-dependent cast before calendar initialization',M.netBattlePowerBatch(room,'sender',packet('clock-denied','darksight',8))==='denied');
check('existing campaign calendar initializes',M.partyTest.hostCommand(room,'@master',{type:'clockInit',day:1,time:'12:00',id:'clock271'}).ok);
sync(T);sync(S);
let night=submit('night-a','darksight',8),ni=incoming(T,night);
check('addressed night sight actual hour timer and unchanged owner PP',ni.maintenance270.clockId===room.party.clock.id&&T.D.netBattleIncomingApply(T.r,ni)==='applied'&&M.netBattleDamageResult(room,'target',{id:night.id,heroId:T.h.id,result:'applied'})&&T.D.sceneLight(T.h,-6,9,{}).value===0&&T.h.res.pp===targetPP);
sync(T);check('night sight idempotent on repeated delivery',T.D.netBattleIncomingApply(T.r,ni)==='applied'&&T.h.res.effects.filter(e=>e.powerId==='darksight').length===1);

// Separate active combat fixture; master chooses from a full NPC inventory,
// whereas a statblock with no item UID is kept manual.
const B=boot(),BD=B.D,npc=hero(B,'npc-sheet');npc.ge=[item('dagger','npcdagger','hand1')];npc.pw.push({id:'smite'});
const br={id:'npc-room271',code:'NPC271X',name:'NPC',players:[player('sender','source',0)],npcs:[],battleDamageMode:'auto',battleVisible:true,battleEpoch:'combat-271'};
BD.S.rooms.push(br);BD.partyInit(br);npc.hostCampaign={roomId:br.id,role:'npc'};
const src={id:'src-f271',name:'Source',side:'hero',wild:true,netRef:{roomId:br.id,did:'sender',heroId:'source'},card:{r:'Т',s:0},at:{strength:4},size:0,par:5,tgh:4,arm:0,pace:6,wo:0,fa:0,states:[]};
const nf=BD.gmMake('NPC synthetic','','',true);nf.id='npc-f271';nf.npcRef={roomId:br.id,npcId:'npc-ref271'};nf.side='ally';nf.card={r:'2',s:1};
br.npcs.push({id:'npc-ref271',heroId:npc.id,fighter:clone(nf)});
const foe={id:'stat-f271',name:'Hidden stats',side:'foe',wild:true,combatRoomId:br.id,card:{r:'3',s:1},at:{strength:12},sk:[],size:4,par:5,tgh:9,arm:2,pace:6,wo:0,fa:0,states:[],battleReveal:[]};
BD.S.gm.combat.push(src,nf,foe);br.battleRound={number:1,rev:1,phase:'active',current:BD.gmGroupKey(src),done:[],memberDone:[],held:[],groups:[],requests:[]};
function battlePacket(id,to){return {id,heroId:'source',powerId:'smite',epoch:br.battleEpoch,round:br.battleRound.number,rev:br.battleRound.rev,roll:8,target:to,calc:'raw204',heroRev:1,plan236:{variant:'default',cost:2},note:'',targets:[{id:to,damage:0,ap:0}]};}
check('caster cannot forge NPC item UID to bypass owner/master selection',BD.netBattlePowerBatch(br,'sender',{...battlePacket('forged-npc-smite',nf.id),note:'npcdagger'})==='denied');
check('actual battle address to full NPC waits for concrete choice even in auto mode',BD.netBattlePowerBatch(br,'sender',battlePacket('npc-smite',nf.id))==='queued');
let nrow=br.battleDamageRequests.find(x=>x.requestId==='npc-smite:0');
check('no effect applied until master chooses',nrow.status==='pending'&&!nrow.delivery&&!npc.res.effects.length);
BD.act.netdamageaccept(nrow.id,{dataset:{room:br.id}});check('master dialog offers actual NPC weapon',B.modals.at(-1)?.includes('npcdagger'));
B.field('smite-master271','npcdagger');BD.act.smiteMasterPick271(nrow.id,{dataset:{room:br.id}});
check('master actual choice commits +4 and canonical row to NPC',nrow.maintenance270?.phase==='active'&&BD.smiteDamage271(npc,'npcdagger')===4&&npc.res.effects[0].id===nrow.id);
BD.smiteEndHand(npc,'npcdagger');BD.save();check('host NPC weapon retirement ends authoritative row',nrow.maintenance270.phase==='ended');
check('statblock lacking inventory remains manual',BD.netBattlePowerBatch(br,'sender',battlePacket('stat-smite',foe.id))==='queued');
const sr=br.battleDamageRequests.find(x=>x.requestId==='stat-smite:0');check('no made-up natural weapon / global bonus',sr.powerKind==='manual'&&!foe.protectionEffects266?.length);
const N=boot(),ND=N.D,nc=hero(N,'npc-self271');nc.pw.push({id:'smite'});nc.ge=[item('dagger','npc-own','hand1')];
const nrroom={id:'npc-own-room271',code:'NPCSELF',name:'NPC',players:[],npcs:[],battleDamageMode:'auto',battleVisible:false};
ND.S.rooms.push(nrroom);ND.partyInit(nrroom);const ownF=ND.gmMake('NPC synthetic','','',true);nrroom.npcs.push({id:'npc-ref-own271',heroId:nc.id,fighter:ownF});
nc.hostCampaign={roomId:nrroom.id,role:'npc'};ND.ui.id=nc.id;let npcPP=nc.res.pp;
ND.castModal('smite','');N.field('cp-mode253','target');N.field('cp-wpn','npc-own');N.field('cp-self','',true);N.field('cp-roll',8);N.field('cp-final','',true);ND.act.castapply('smite',{dataset:{n:''}});
const ne=nc.res.effects.find(e=>e.powerId==='smite'),ownRow=nrroom.battleDamageRequests?.find(x=>x.id===ne?.id);
check('actual full NPC self cast registers unique weapon and spends 2 PP',ne&&ownRow?.maintenance270.phase==='active'&&ownRow.maintenance270.smiteUid271==='npc-own'&&nc.res.pp===npcPP-2&&ND.smiteDamage271(nc,'npc-own')===4);
console.log(count+' controlled network b271 candidate checks passed');
