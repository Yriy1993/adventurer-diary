const fs=require('fs'),assert=require('assert/strict');
// Extract live functions for isolated logic/markup checks; not an end-to-end network test.
const path=require('path'),root=path.resolve(__dirname,'..');
const a=fs.readFileSync(path.join(root,'app6.js'),'utf8'),g=fs.readFileSync(path.join(root,'app5.js'),'utf8'),n=fs.readFileSync(path.join(root,'net.js'),'utf8');
function slice(s,start,end){let i=s.indexOf(start),j=s.indexOf(end,i+start.length);assert(i>=0&&j>i,start);return s.slice(i,j)}
const fragments=[
slice(a,'  function npcList','  /* b162:'),
slice(a,'  function allyEligible','  function allyPlayerOptions'),
slice(a,'  function battleRoomOf','  D.netBattleRoomId'),
slice(a,'  function summonOwner219','  D.netAllyTurnKey'),
slice(a,'  D.netSummonReconcile=function','  function damageCommit'),
slice(a,'  function battlePublicName','  D.netBattleRevealButton'),
slice(a,'  function roundRoom','  D.netAllyApply'),
slice(a,'  function guestBattleRow','  function allyGuestHtml'),
  slice(g,'  function compactState250','  function gmDmgBox'),
  slice(g,'  function combatSummary','  D.netBattleBody'),
  slice(a,'  function npcAddToCombat','  A.netnpcadd'),
slice(a,'  function npcEligible','  A.netnpcfromhero'),
slice(a,'  function npcCopyCandidates','  var npcReuse'),
slice(g,'  D.gmCombatKind','  function netBattleCard'),
slice(g,'  D.gmGuestCard','  function gmCombat'),
slice(g,'  D.views.gm =','  /* ---------- сборка монстра'),
];
const D={S:{gm:{combat:[],turn:0},rooms:[],chars:[]},AT:[{id:'agility',n:'Ловкость'}],ui:{gmTab:'best'},views:{},cp:x=>JSON.parse(JSON.stringify(x)),uid:(()=>{let i=0;return()=>String(++i)})(),gmSameTurn:(a,b)=>a===b,gmGroupKey:e=>e.id,cardVal:()=>0,CARDS:['2','3','4','5','6','7','8','9','10','В','Д','К','Т'],cardLabel:()=>'',stateDef:()=>null,netIsGuest:()=>true,netGuestGmRoster:()=>'<div>party</div>',get(id){return this.S.chars.find(c=>c.id===id)}};
const esc=x=>String(x).replaceAll('<','&lt;').replaceAll('"','&quot;'),ic=()=>'',gccHas=()=>false,alignAllyTurn=()=>{},damageRows=r=>r.battleDamageRequests||[],damageSender=()=>true,gmCombat=()=>'<div>common</div>',gmBest=()=>'<div>best</div>',gmGen=()=>'<div>gen</div>',gmTables=()=>'<div>tables</div>';
const f=new Function('D','esc','ic','gccHas','alignAllyTurn','damageRows','damageSender','gmCombat','gmBest','gmGen','gmTables','var A={};function npcLocalSheet(n){return n.heroId&&D.get(n.heroId)} function netRoomGet(id){return D.S.rooms.find(r=>r.id===id)} function netBattleEntry(r,p){return D.S.gm.combat.find(e=>e.netRef&&e.netRef.did===p.did&&e.netRef.heroId===p.heroId)}\n'+fragments.join('\n')+'\nreturn {npcCopyCandidates,battlePublicName,damageDecision};');
const x=f(D,esc,ic,gccHas,alignAllyTurn,damageRows,damageSender,gmCombat,gmBest,gmGen,gmTables);
let count=0;function check(v,label){assert(v,label);count++;console.log('PASS',label);}
const r={id:'r',code:'r',players:[{did:'a',heroId:'h'},{did:'b',heroId:'j'}],battleVisible:true,npcs:[]};D.S.rooms=[r];
let foe={id:'secret1',name:'Secret Wolf',side:'foe',combatRoomId:'r',battleNameHidden:true,battleAlias:'Unknown',battleReveal:[{did:'a',keys:['name','par']}],par:6};
D.S.gm.combat=[foe];r.battleDamageRequests=[{did:'b',heroId:'j',target:foe.id,name:foe.name,status:'applied',damage:7,ap:0}];
let aa=D.netBattleSnapshot(r,'a'),bb=D.netBattleSnapshot(r,'b');
check(aa.order[0].name==='Secret Wolf'&&aa.order[0].stats.length===1,'per-recipient disclosure');
check(aa.order[0].targetParry===6&&bb.order[0].targetParry===undefined,'only authorized recipients see parry');
check(bb.order[0].name==='Unknown'&&!JSON.stringify(bb).includes('Secret Wolf'),'concealed name absent from guest snapshot and damage log');
// b180: exercise the real b179 projection, not only a hand-built wire packet.
const oldAT=D.AT,oldReveal=foe.battleReveal;
D.AT=['agility','smarts','spirit','strength','vigor'].map(id=>({id,n:id}));
Object.assign(foe,{at:Object.fromEntries(D.AT.map(a=>[a.id,6])),pace:6,tgh:7,arm:1,size:0});
foe.battleReveal=[{did:'a',keys:D.AT.map(a=>'at:'+a.id).concat(['pace','par','tgh','arm','size'])}];
check(D.netBattleSnapshot(r,'a').order[0].stats.length===10,'full five attributes and five derived stats projected');
check(D.netBattleSnapshot(r,'b').order[0].stats.length===0&&D.netBattleSnapshot(r,'b').order[0].targetSize===undefined,'full disclosure stays private');
D.AT=oldAT;foe.battleReveal=oldReveal;
foe.battleHidden=true;check(D.netBattleSnapshot(r,'b').order.length===0&&!JSON.stringify(D.netBattleSnapshot(r,'b')).includes('Secret Wolf'),'hidden fighter and damage log');foe.battleHidden=false;
let fighter={id:'f',name:'Scout',side:'hero',wild:false,wo:0,fa:0,sh:false,at:{agility:6},log:[]},npc={id:'n',fighter,ownerDid:'a',ownerHeroId:'h',ownerToken:'token'};r.npcs=[npc];let cmd={target:'n',heroId:'h',token:'token'};
check(D.netAllyJoin(r,'b',cmd)==='denied','foreign owner denied');
check(D.netAllyJoin(r,'a',{...cmd,token:'stale'})==='denied','stale token denied');
check(D.netAllyJoin(r,'a',cmd)==='applied'&&D.S.gm.combat.length===2,'owner adds ally');
check(D.netAllyJoin(r,'a',cmd)==='applied'&&D.S.gm.combat.length===2,'duplicate join does not duplicate');
check(D.netBattleSnapshot(r,'a').allies.length===1&&D.netBattleSnapshot(r,'b').allies.length===0,'ally projection owner only');
let c={id:'src',name:'Drake',locked:true},old={id:'copy',name:'Drake (NPC)',locked:true},tracked={id:'track',name:'Renamed',locked:true,npcOrigin:{sourceId:'src',roomId:'r'}},other={id:'other',name:'Drake (NPC)',locked:true,npcOrigin:{sourceId:'src',roomId:'other'}};
D.S.chars=[c,old,tracked,other];check(x.npcCopyCandidates(r,c).map(h=>h.id).join(',')==='copy,track','legacy and tracked reuse, other campaign excluded');
let card=D.gmGuestCard(bb.order[0],0,r,{fresh:true,data:{canDamage:true}});check(card.includes('gcard')&&card.includes('ghead')&&card.includes('combat-foe')&&card.includes('netdamageopen')&&!card.includes('gpick')&&!card.includes('Secret Wolf'),'guest common card, approved damage only');
let html=D.views.gm();check(D.ui.gmTab==='combat'&&html.includes('data-gm-role="guest"')&&!html.includes('data-id="best"')&&!html.includes('data-id="gen"'),'guest screen excludes master tabs');
D.netIsGuest=()=>false;html=D.views.gm();check(html.includes('data-gm-role="master"')&&html.includes('data-id="best"')&&html.includes('data-id="gen"'),'master tabs retained');
check(n.includes("v.type==='allyJoin'&&SW.netAllyJoin")&&n.includes("['ally','allyJoin','damage','reveal','turn','card','damageBatch','powerBatch','leaveBattle','attackBatch']"),'host dispatch present');
check(aa.order[0].state.wo===0&&aa.order[0].state.sh===false,'public combat state');
let owned=D.netBattleSnapshot(r,'a').order.find(e=>e.owned);check(owned&&owned.stats.some(z=>z.value==='d6'),'own ally projected');
let otherView=D.netBattleSnapshot(r,'b').order.find(e=>e.id===owned.id);check(otherView&&!otherView.owned&&otherView.stats.length===0,'other ally stats private');
check(D.netBattleRevealApply(r,'b',{target:owned.id,heroId:'j',show:true})==='denied','foreign reveal denied');
check(D.netBattleRevealApply(r,'a',{target:owned.id,heroId:'h',show:true})==='applied','owner can share');
check(D.netBattleRevealApply(r,'a',{target:owned.id,heroId:'h',show:false})==='applied','owner can revoke');
D.netBattleRoomId=()=>r.id;D.cardVal=c=>c?c.value:0;D.gmGroupKey=e=>e.group||e.id;D.save=()=>{};D.render=()=>{};D.toast=()=>{};D.gmSetCard=(e,c)=>e.card=c;
let p1={id:'p1',netRef:{roomId:'r',did:'a',heroId:'h'},card:{value:10},wild:true},p2={id:'p2',netRef:{roomId:'r',did:'b',heroId:'j'},card:{value:5},wild:true};
D.netBattleInfo=e=>({player:{heroName:e.id},stats:{wounds:0,fatigue:0,shaken:false,states:[],attrs:{agility:'d6'}}});
let enemy={id:'enemy',combatRoomId:'r',card:{value:8},wild:false,wo:0,stTimers:{shaken:2},states:['shaken']};
D.S.gm.combat=[p2,enemy,p1];r.npcs=[];r.battleRound=null;
check(D.netRoundNext()&&r.battleRound.current==='p1','round starts in card order');
let t={target:'p1',heroId:'h',round:1,rev:r.battleRound.rev};
check(D.netRoundApply(r,'b',t)==='denied','foreign turn denied');
check(D.netRoundApply(r,'a',t)==='applied'&&r.battleRound.current==='enemy','owner ends current turn');
check(D.netRoundApply(r,'a',t)==='conflict','old turn revision rejected');
check(D.netRoundDisplay(D.S.gm.combat).map(e=>e.id).join(',')==='enemy,p2,p1','active first, done last');
enemy.wo=2;D.netRoundReconcile();check(enemy.dead&&r.battleRound.current==='p2','incapacitated extra immediately leaves order');
check(D.netRoundApply(r,'b',{target:'p2',heroId:'j',round:1,rev:r.battleRound.rev})==='applied'&&r.battleRound.phase==='finished','last player ends round');
check(D.netRoundNext()&&r.battleRound.phase==='cards'&&r.battleRound.number===2&&!p1.card,'next round card selection');
check(D.netRoundNext()&&r.battleRound.phase==='cards','cannot start without cards');
check(D.netRoundCardApply(r,'b',{target:'p1',heroId:'h',round:2,rev:r.battleRound.rev,card:{r:'Т',s:0}})==='denied','foreign card selection rejected');
let v={target:'p1',heroId:'h',round:2,rev:r.battleRound.rev,card:{r:'Т',s:0}};
check(D.netRoundCardApply(r,'a',v)==='applied','manual player card accepted');
check(D.netRoundCardApply(r,'b',{target:'p2',heroId:'j',round:2,rev:r.battleRound.rev,card:{r:'Т',s:0}})==='conflict','duplicate physical card rejected');
check(D.netRoundCardApply(r,'b',{target:'p2',heroId:'j',round:2,rev:r.battleRound.rev,card:{j:true}})==='applied','manual joker accepted');
D.cardVal=c=>c?c.j?100:10:0;
check(D.netRoundNext()&&r.battleRound.current==='p1'&&r.battleRound.held.includes('p2'),'joker waits automatically');
check(!D.netRoundDone(p2),'waiting joker not completed');
check(D.netRoundApply(r,'b',{target:'p2',heroId:'j',round:2,rev:r.battleRound.rev,action:'resume'})==='applied'&&r.battleRound.current==='p2','joker interrupts without approval');
check(D.netRoundApply(r,'b',{target:'p2',heroId:'j',round:2,rev:r.battleRound.rev})==='applied'&&r.battleRound.current==='p1','interrupted turn restored');
check(D.netRoundApply(r,'a',{target:'p1',heroId:'h',round:2,rev:r.battleRound.rev,action:'prepare',note:'When the gate opens'})==='applied'&&r.battleRound.phase==='finished','prepared action defers');
check(D.netRoundNext()&&r.battleRound.held.includes('p1')&&r.battleRound.prepared.p1==='When the gate opens','prepared action persists to next round');
check(p2.netTurnSerial===2&&p1.netTurnSerial===1,'host records each completed personal turn, not holds');
let js=fs.readFileSync(path.join(root,'app7.js'),'utf8'),tick=slice(js,'  D.summonTick217=function','  A.combatendturn=function');
let begin=slice(js,'  D.combatBegin = function','  A.combatstart=function');
let hero={id:'h',res:{card:null,pp:3,effects:[{name:'Buff',remain:2,maintain:1}]},combat:{active:true,round:2,actions:1,log:[]},cmb:{atks:2,plan:{attacks:2,left:1},mn:'defend'},states:['shaken'],stTimers:{shaken:2},summoned:[{name:'Spirit',remain:2}],ge:[]};
D.cur=()=>null;D.campaignHero=()=>hero;D.withHeroRules=(c,f)=>f();D.addBattleLogEntry=()=>{};D.stateDef=k=>({n:k});D.touch=()=>{};D.STATE_TURNS={shaken:2};D.SND={play:()=>{}};
new Function('D','log',begin+tick)(D,()=>{});
let snap={battleEpoch:'epoch',round:{number:2,phase:'active'},order:[{id:'p1',kind:'pc',owned:true,turnSerial:1,cardValue:{j:true}}]};
check(D.netCombatSnapshot(r,snap)&&hero.res.card.j&&hero.res.effects[0].remain===2,'first snapshot selects card, no replay');
snap.order[0].turnSerial=2;
check(D.netCombatSnapshot(r,snap)&&hero.res.effects[0].remain===1&&hero.summoned[0].remain===1&&hero.cmb.plan.left===2,'confirmed turn ticks existing effects and action plan once');
check(!D.netCombatSnapshot(r,snap)&&hero.summoned[0].remain===1&&hero.res.pp===3,'duplicate snapshot does not tick or spend');
hero=JSON.parse(JSON.stringify(hero));
check(!D.netCombatSnapshot(r,snap)&&hero.res.effects[0].remain===1,'persisted marker survives reload');
snap.order[0].turnSerial=3;snap.round={number:3,phase:'active'};snap.order[0].cardValue={r:'Т',s:0};
check(D.netCombatSnapshot(r,snap)&&hero.res.pp===2&&hero.summoned.length===0&&hero.combat.round===3&&!hero.res.card.j,'next confirmed tick uses original upkeep and expiry logic');
snap.order[0].turnSerial=2;check(!D.netCombatSnapshot(r,snap)&&hero.res.pp===2,'older snapshot never rolls back card or repeats tick');
let projection=D.netBattleSnapshot(r,'b').order.find(e=>e.id==='p1');check(!projection||projection.turnSerial===undefined&&projection.combat===undefined,'personal combat metadata absent for other guest');
foe.sk=[{n:'Fighting',v:8}];foe.battleReveal=[{did:'a',keys:['skills']}];D.S.gm.combat.push(foe);
check(D.netBattleSnapshot(r,'a').order.find(e=>e.id===foe.id).skills[0].value==='d8'&&D.netBattleSnapshot(r,'b').order.find(e=>e.id===foe.id).skills.length===0,'skills disclosure respects recipient');
let ally={id:'companion',group:'p1',npcRef:{roomId:'r',npcId:'ally'},card:{r:'Т',s:0},wild:false};
p1.group='p1';p1.card={r:'Т',s:0};p2.card={r:'К',s:0};D.S.gm.combat=[p1,ally,p2];r.npcs=[{id:'ally',fighter:ally,ownerDid:'a',ownerHeroId:'h',ownerToken:'t'}];r.battleRound=null;
check(D.netRoundNext()&&D.netRoundActive(p1)&&D.netRoundActive(ally),'owner group shares initiative');
let serial=p1.netTurnSerial;
check(D.netRoundApply(r,'a',{target:'p1',heroId:'h',round:1,rev:r.battleRound.rev,action:'finish'})==='applied'&&D.netRoundDone(p1)&&!D.netRoundDone(ally)&&D.netRoundActive(ally)&&p1.netTurnSerial===serial+1,'hero completion does not finish ally');
check(D.netRoundApply(r,'a',{target:'p1',heroId:'h',round:1,rev:r.battleRound.rev,action:'finish'})==='conflict','completed hero cannot tick again');
check(D.netRoundNext()&&D.netRoundDone(ally)&&D.netRoundActive(p2)&&p1.netTurnSerial===serial+1,'GM completes only remaining group members');
D.netHeroStats=x=>x;r.players.forEach(p=>{p.build=173;p.heroStats={locked:true};p.heroRights={wo:true,sh:true};});
r.battleRound={number:1,rev:1,phase:'active',current:'p1',done:[],held:[],memberDone:[]};let applied=0;D.gmApplyDamage=(e,d,ap)=>{applied++;e.damage=d;return {};};r.battleDamageRequests=[];r.battleDamageMode='auto';let bat={id:'batch',heroId:'h',epoch:r.battleEpoch,round:1,rev:1,targets:[{id:'companion',damage:7,ap:0},{id:'p2',damage:9,ap:1}]};
check(D.netBattleBatchDamage(r,'a',bat)==='queued'&&applied===1,'batch applies local ally and queues remote hero');
let row=r.battleDamageRequests.find(x=>x.target==='p2');
check(D.netBattleSnapshot(r,'b').incoming.some(x=>x.id===row.id)&&D.netBattleSnapshot(r,'a').incoming.length===0,'damage delivery only to intended hero');
check(!D.netBattleDamageResult(r,'a',{id:row.id,heroId:'j',result:'applied'}),'foreign delivery receipt denied');
check(D.netBattleDamageResult(r,'b',{id:row.id,heroId:'j',result:'applied'})&&row.status==='applied','target acknowledges delivery');
check(D.netBattleBatchDamage(r,'a',{id:'bad',heroId:'h',epoch:r.battleEpoch,round:1,rev:1,targets:[{id:'companion',damage:1,ap:0},{id:'bad',damage:1,ap:0}]})==='denied'&&applied===1,'invalid batch rejected before mutation');
check(D.netBattleBatchDamage(r,'a',bat)==='applied'&&applied===1,'duplicate batch does not damage again');
// b178: host checks hit/parry without revealing hidden stats; per-shot results share the damage pipeline.
let beforeAttack=applied;ally.par=6;r.battleDamageRequests=[];
let attack={id:'shots',heroId:'h',epoch:r.battleEpoch,round:1,rev:1,kind:'ranged',man:'auto',rof:3,targets:[{id:'companion',roll:3,damage:12,ap:0,delta:0},{id:'companion',roll:8,damage:9,ap:0,delta:0},{id:'p2',roll:null,damage:8,ap:1,delta:0}]};
check(D.netBattleAttackBatch(r,'a',attack)==='queued'&&applied===beforeAttack+1,'miss cannot apply damage; separate repeated targets and optional roll');
check(r.battleDamageRequests[0].attackOutcome==='miss'&&r.battleDamageRequests[1].attackOutcome==='raise','miss and raise recorded separately');
check(D.netBattleAttackBatch(r,'a',attack)==='queued'&&applied===beforeAttack+1,'repeat attack command does not apply damage twice');
check(D.netBattleAttackBatch(r,'a',{...attack,id:'doubletap',man:'doubletap'})==='denied','double tap is one attack roll');
check(D.netBattleAttackBatch(r,'a',{...attack,id:'melee',kind:'melee',man:'',targets:[{id:'companion',roll:5,damage:10,ap:0,delta:0}]})==='applied'&&applied===beforeAttack+1,'melee uses target parry');
check(D.netAttackOutcome(8,4,0)==='raise'&&D.netAttackOutcome(null,4,0)==='manual'&&D.netAttackOutcome(5,4,2)==='miss','optional attack, raise, and target modifiers');
check(D.netBattleSnapshot(r,'a').myDamage.some(x=>x.attackOutcome==='miss'&&x.noDamage),'attack outcome delivered to sender');
// A previous build could omit numeric fields on a shot against an already defeated target.
r.battleDamageRequests.push({did:'a',heroId:'h',target:'companion',epoch:r.battleEpoch,status:'applied',attackOutcome:'gone',noDamage:true,at:Date.now()});
check(D.netBattleSnapshot(r,'a').myDamage.some(x=>x.attackOutcome==='gone'&&x.damage===0&&x.ap===0),'legacy defeated target receipt serializes numeric fields');
check(D.netBattleAttackBatch(r,'b',{...attack,id:'foreign'})==='denied','foreign attack denied');
// b182: owned ally may act after the hero in the same initiative group.
ally.side='hero';ally.name='Союзник';ally.atk=[{n:'Штык',sk:'fighting',dmg:'Сила+d6'},{n:'Винтовка',sk:'shooting',dmg:'2d8'}];D.S.gm.combat.push(foe);foe.dead=false;foe.par=4;
r.battleRound.memberDone=['p1'];let a0=applied;
let allyAttack={id:'ally-shot',heroId:'h',allyId:'ally',token:'t',weapon:1,epoch:r.battleEpoch,round:1,rev:1,kind:'ranged',man:'',sizePolicy:'host',targets:[{id:foe.id,roll:8,damage:9,ap:0,delta:0,manualSize:0}]};
check(D.netBattleAttackBatch(r,'b',{...allyAttack,heroId:'j'})==='denied','foreign ally attack denied');
check(D.netBattleAttackBatch(r,'a',{...allyAttack,token:'bad'})==='denied','stale ally token denied');
check(D.netBattleAttackBatch(r,'a',{...allyAttack,kind:'melee'})==='denied','ally weapon kind validated');
check(D.netBattleAttackBatch(r,'a',allyAttack)==='applied'&&applied===a0+1,'ally acts independently after hero');
check(D.netBattleAttackBatch(r,'a',{...allyAttack,id:'ally-repeat'})==='denied'&&applied===a0+1,'one ally attack per round');
let allyProj=D.netBattleSnapshot(r,'a').allies.find(x=>x.id==='ally');
check(allyProj.fighterId===ally.id&&allyProj.acted&&allyProj.attacks[1].kind==='ranged','ally has live combat reference and weapon metadata');
check(!D.netBattleSnapshot(r,'b').allies.some(x=>x.id==='ally'),'ally attack details owner-only');
r.battleRound.memberDone=[];delete r.battleRound.allyAttacks;D.S.gm.combat=D.S.gm.combat.filter(e=>e!==foe);
let oldInfo=D.netBattleInfo;D.netBattleInfo=e=>({room:r,player:r.players[1],stats:{locked:true}});global.localStorage={setItem(){}};
D.netRefresh=()=>{};check(D.netMasterDamageApply(p2,12,2),'master applies damage via existing delivery');
let masterRow=r.battleDamageRequests.find(x=>x.sender==='Мастер');
check(masterRow&&masterRow.delivery.did==='b'&&masterRow.damage===12&&masterRow.ap===2,'master delivery targets correct hero');
check(!D.netMasterDamageApply(p2,-1,0),'invalid master damage rejected');
check(D.netBattleDamageResult(r,'b',{id:masterRow.id,heroId:'j',result:'applied'}),'master damage delivery acknowledgement');
D.netBattleInfo=oldInfo;delete global.localStorage;
D.pwr=id=>({id,n:id,cat:id==='bolt'?'attack':'support',rg:'касание'});D.pwRouteable=()=>false;
r.players.forEach(p=>p.build=174);r.battleDamageRequests=[];companionReset();
function companionReset(){ally.wo=1;ally.fa=2;ally.sh=true;ally.states=['shaken'];}
let power={id:'heal',heroId:'h',epoch:r.battleEpoch,round:1,rev:1,powerId:'healing',roll:4,note:'',targets:[{id:'companion',damage:0,ap:0}]};
check(D.netBattlePowerBatch(r,'a',power)==='applied'&&ally.wo===0,'power heals local fighter');
ally.wo=1;check(D.netBattlePowerBatch(r,'a',power)==='applied'&&ally.wo===1,'duplicate power does not heal twice');
check(D.netBattlePowerBatch(r,'a',{...power,id:'heal2',targets:[{id:'p2',damage:0,ap:0}]})==='queued','healing remote hero queues delivery');
check(D.netBattleSnapshot(r,'b').incoming.some(x=>x.powerKind==='heal'&&x.powerId==='healing'),'target receives healing metadata');
// b212 host capability: old target must be adjudicated manually, no new
// healing delivery to a client lacking authoritative racial refusal.
D.racialHealPolicy=()=>'';D.isHealingPower=id=>id==='healing'||id==='greaterHealing';
check(D.netBattlePowerBatch(r,'a',{...power,id:'heal-legacy-212',targets:[{id:'p2',damage:0,ap:0}]})==='queued'&&r.battleDamageRequests.some(x=>x.requestId==='heal-legacy-212:0'&&x.powerKind==='manual'&&!x.delivery),'b212 old recipient wound healing manual, no delivery');
let oldMon212=D.mon,oldMid212=ally.mid;ally.mid='automatonS';ally.wo=2;D.mon=id=>id==='automatonS'?{t:'construct'}:null;
check(D.netBattlePowerBatch(r,'a',{...power,id:'construct212'})==='rejected'&&ally.wo===2&&r.battleDamageRequests.some(x=>x.requestId==='construct212:0'&&x.status==='rejected'),'b212 known construct target rejects wound healing without wound change');
D.mon=oldMon212;ally.mid=oldMid212;delete D.racialHealPolicy;delete D.isHealingPower;

check(D.netBattlePowerBatch(r,'a',{...power,id:'manual',powerId:'armor',targets:[{id:'companion',damage:0,ap:0}]})==='queued'&&r.battleDamageRequests.some(x=>x.requestId==='manual:0'&&x.mode==='manual'),'unsupported effect requires explicit manual adjudication even in auto mode');
// b183: only supported target versions receive structured effects; manual remains for NPC/older peers.
D.netTimedPower=id=>['armor','warriorGift','boostLower'].includes(id);D.timedPowerChoice=(id,choice,rank)=>id==='warriorGift'?rank>1&&choice==='block':true;
r.players.forEach(p=>{p.build=183;p.heroStats.rank=2;});
check(D.netBattlePowerBatch(r,'a',{...power,id:'armor-remote',powerId:'armor',targets:[{id:'p2',damage:0,ap:0}]})==='queued'&&D.netBattleSnapshot(r,'b').incoming.some(x=>x.powerKind==='effect'&&x.powerId==='armor'),'supported remote buff queued only to target');
check(!D.netBattleSnapshot(r,'a').incoming.some(x=>x.powerKind==='effect'),'remote effects private');
check(D.netBattlePowerBatch(r,'a',{...power,id:'gift-invalid',powerId:'warriorGift',note:'bad',targets:[{id:'p2',damage:0,ap:0}]})==='denied','host rejects invalid edge');
check(D.netBattlePowerBatch(r,'a',{...power,id:'gift-ok',powerId:'warriorGift',note:'block',targets:[{id:'p2',damage:0,ap:0}]})==='queued'&&D.netBattleSnapshot(r,'b').incoming.some(x=>x.note==='block'),'host sends validated edge choice');
r.players[1].build=182;check(!D.netBattleSnapshot(r,'b').incoming.some(x=>x.powerKind==='effect'),'old decoder never receives new effect type');
r.players[1].build=183;check(D.netBattlePowerBatch(r,'a',{...power,id:'lower',powerId:'boostLower',note:'lower:at:strength',targets:[{id:'p2',damage:0,ap:0}]})==='queued'&&r.battleDamageRequests.some(x=>x.requestId==='lower:0'&&x.mode==='manual'),'opposed lowering stays manual');
r.players.forEach(p=>{p.build=174;});delete D.netTimedPower;delete D.timedPowerChoice;
check(D.netBattlePowerBatch(r,'a',{...power,id:'bad-power',roll:3})==='denied','failed cast is not delivered');
check(D.netBattlePowerBatch(r,'b',{...power,id:'foreign-power'})==='denied','foreign power cast denied');
check(D.netBattlePowerBatch(r,'a',{...power,id:'bolt',powerId:'bolt',targets:[{id:'companion',damage:7,ap:0},{id:'p2',damage:8,ap:0}]})==='queued','attack power feeds damage pipeline');
r.battleAutomation={damage:false,hits:false,effects:false};let manualBefore=applied;
check(D.netBattleAttackBatch(r,'a',{...attack,id:'manual-settings',man:'',targets:[{id:'companion',roll:3,damage:12,ap:0,delta:0}]})==='queued'&&applied===manualBefore,'automation disabled records attack without calculating or applying');
let manualRow=r.battleDamageRequests.find(z=>z.requestId==='manual-settings:0');
check(manualRow.manualRecord&&manualRow.attackOutcome==='manual'&&x.damageDecision(r,manualRow.id,true,12,0)&&applied===manualBefore,'manual acknowledgement never applies damage');
ally.wo=1;check(D.netBattlePowerBatch(r,'a',{...power,id:'manual-heal'})==='queued'&&ally.wo===1,'disabled effect automation leaves wounds unchanged');
check(D.netBattleSnapshot(r,'b').automation.effects===false,'automation shared with guests');
r.battleAutomation={damage:false,hits:false,effects:true};check(D.netBattlePowerBatch(r,'a',{...power,id:'effect-enabled'})==='applied'&&ally.wo===0,'effects remain independent of attack automation');
delete r.battleAutomation;check(D.netAutomation(r).damage&&D.netAutomation(r).hits&&D.netAutomation(r).effects,'legacy campaign defaults preserve automation');

D.injHealCheck=()=>{};new Function('D',slice(fs.readFileSync(path.join(root,'app7.js'),'utf8'),'  D.netPowerHeal=function','  /* RUN 46: единая сборка эффекта'))(D);
let patient={res:{wo:3,fa:2,sh:true},states:['shaken'],stTimers:{shaken:1}};
check(D.netPowerHeal(patient,'healing',8)&&patient.res.wo===1,'target healing raise uses existing two wounds');
check(D.netPowerHeal(patient,'succor',4)&&patient.res.fa===1&&!patient.res.sh&&!patient.stTimers.shaken,'target succor clears shock and fatigue');
D.pwr=id=>({id,cat:'summon',n:id});D.mon=id=>({id,n:id,wild:false});D.gmMake=(name,player,mid,wild)=>({id:D.uid(),name,mid,wild,wo:0,fa:0,sh:false,states:[],tr:[],log:[]});
r.players[0].build=175;let summ={id:'summon1',mid:'bodyguard',powerId:'summonAlly',remain:3,wounds:0,ace:true};
check(D.netSummonReconcile(r,r.players[0],{summons:[summ]})&&r.npcs.some(n=>n.summon&&n.summon.id==='summon1'),'existing summon enters initiative');
let sn=r.npcs.find(n=>n.summon&&n.summon.id==='summon1'),sf=D.S.gm.combat.find(e=>e.npcRef&&e.npcRef.npcId===sn.id);
check(sf.side==='hero'&&sf.card.r===p1.card.r&&sf.tr.includes('hardy'),'summon shares card and raise trait');
check(D.netBattleSnapshot(r,'a').allies.some(x=>x.summonId==='summon1')&&!D.netBattleSnapshot(r,'b').allies.some(x=>x.summonId==='summon1'),'summon control only for caster');
sf.wo=1;check(!D.netSummonReconcile(r,r.players[0],{summons:[summ]})&&sf.wo===1,'duplicate presence does not reset combat wounds');
check(D.netSummonReconcile(r,r.players[0],{summons:[{...summ,remain:2}]})&&sn.summon.remain===2&&sf.wo===1,'duration sync preserves wounds');
check(D.netSummonReconcile(r,r.players[0],{summons:[]})&&!D.S.gm.combat.includes(sf),'dismissal or expiry removes summon');
let corpse={id:'corpse',name:'Fallen',combatRoomId:r.id,dead:true,side:'foe',wild:false};D.S.gm.combat.push(corpse);
let undead={id:'undead1',mid:'zombieM',powerId:'zombie',corpseId:'corpse',remain:0,wounds:0};
check(D.netSummonReconcile(r,r.players[0],{summons:[undead]})&&D.S.gm.combat.filter(e=>e.id==='corpse').length===1&&D.S.gm.combat.find(e=>e.id==='corpse').side==='hero','raising replaces existing corpse with controlled undead');
check(D.netSummonReconcile(r,r.players[0],{summons:[undead,{...undead,id:'second'}]})&&D.S.gm.combat.filter(e=>e.id==='corpse').length===1,'same corpse cannot be raised twice');
check(D.netBattleSnapshot(r,'a').summonIssues[0].reason==='corpse'&&!D.netBattleSnapshot(r,'b').summonIssues.length,'corpse rejection private to caster');
check(D.netSummonReconcile(r,r.players[0],{summons:[]})&&D.S.gm.combat.find(e=>e.id==='corpse').dead,'release restores corpse, not another live fighter');
r.players[0].build=184;D.summonOpts=()=>[{id:'bodyguard'}];check(D.netSummonReconcile(r,r.players[0],{rank:0,summons:[{...summ,mid:'ogre'}]})&&r.players[0].summonIssues[0].reason==='invalid','master validates summon options');delete D.summonOpts;D.netSummonReconcile(r,r.players[0],{summons:[]});
check(D.netSizeModifier(-2)===-4&&D.netSizeModifier(-1)===-2&&D.netSizeModifier(0)===0&&D.netSizeModifier(9)===6&&D.netSizeModifier(null)===null,'public size converted to existing difficulty bands');
let section=D.netCombatSections([{id:'dead',dead:true},{id:'done',completed:true},{id:'active'},{id:'incap',state:{incap:true}}],true,x=>x.id);
check(section.indexOf('active')<section.indexOf('Ход завершён')&&section.indexOf('done')<section.indexOf('Выбыли')&&section.indexOf('incap')<section.indexOf('Мёртвые'),'completed, incapacitated and dead grouped separately');
let ongoing=r.battleEpoch;check(D.netRoundLeave(r,'b',{target:'p1',heroId:'h',epoch:ongoing})==='denied','foreign cannot leave for hero');
check(D.netRoundLeave(r,'a',{target:'p1',heroId:'h',epoch:ongoing})==='applied'&&!D.S.gm.combat.includes(p1)&&D.S.gm.combat.includes(p2),'leave removes own combat participation only');
check(D.netBattleSnapshot(r,'a').exit.fighter==='p1'&&!D.netBattleSnapshot(r,'b').exit,'exit receipt only to owner');
let reset=0;D.combatReset=(c)=>{c.combat.active=false;reset++;};hero.netCombatSync={epoch:ongoing,fighter:'p1',serial:1};hero.combat.active=true;D.campaignHero=()=>hero;
check(D.netCombatSnapshot(r,{order:[],exit:{epoch:ongoing,fighter:'p1',heroId:'h'}})&&!hero.combat.active&&!hero.netCombatSync&&reset===1,'confirmed leave resets personal combat once');
check(!D.netCombatSnapshot(r,{order:[],exit:{epoch:ongoing,fighter:'p1',heroId:'h'}})&&reset===1,'repeated exit does not reset twice');
hero.netCombatSync={epoch:ongoing,fighter:'p1',serial:1};hero.combat.active=true;
check(!D.netCombatSnapshot(r,{order:[],battleEpoch:ongoing,published:false})&&hero.combat.active,'hidden order is not battle end');
let elsewhere={id:'elsewhere',combatRoomId:'other'};D.S.gm.combat.push(elsewhere);
check(D.netRoundFinish(r)&&D.S.gm.combat.includes(elsewhere)&&D.S.gm.combat.includes(p2)&&!p2.card&&!r.battleRound&&r.battleEndedEpoch===ongoing&&r.battleEpoch!==ongoing,'master terminates only selected campaign');
check(D.netCombatSnapshot(r,{order:[],endedEpoch:ongoing})&&!hero.combat.active&&reset===2,'confirmed master end resets hero');
let targetModule=slice(a,'  var targetCompose=null,','  var powerCompose=null;');
let draftHero={id:'h',ge:[],cmb:{arm1:{mods:{size:2}},arm2:{mods:{}}}},pview={room:{code:'r',masterBuild:176},e:{id:'p1',turnSerial:1},q:{number:1},b:{fresh:true,data:{battleEpoch:'A',order:[{id:'p1'},{id:'t',name:'Target',targetable:true,targetSize:-4}]}}};
new Function('D','view','var A={};function personalBattle(){return view;}'+targetModule+'\nD._draft=targetDraft;')(D,pview);
D.gd=id=>({ap:id==='special'?2:0});D.itemOf=(c,g)=>D.gd(g.id);D.pools=()=>[{id:'special',left:3}];D.shotCost=()=>1;
check(D.netWeaponAP(draftHero,{c:'ranged',sh:24},'').value===''&&D.netWeaponAP(draftHero,{c:'ranged',ap:3,sh:24},'').value===3,'AP blank for no weapon AP, prefilled for weapon AP');
check(D.netWeaponAP(draftHero,{c:'ranged',ammo:'arrows'},'').value===2&&D.netWeaponAP(draftHero,{c:'ranged',ammo:'bolts',ap:2},'').value===2,'ammo AP available, weapon/standard ammo not counted twice');
check(D.netAttackSlots({c:'ranged',rof:3},'doubletap')===1&&D.netAttackSlots({c:'ranged',rof:3},'burst3')===1&&D.netAttackSlots({c:'ranged',rof:3},'auto')===3,'Deluxe burst and autofire attack counts');
check(D.netAttackSlots({c:'ranged'},'rapid')===6&&D.netAttackSlots({c:'melee'},'rapid')===3,'rapid attack limits differ by weapon type');
check(D.netAttackShotCost({rof:3},'auto',2)===6&&D.netAttackShotCost({},'rapid',2)===2,'ammo scales to actual rolls');
let foldStore={};const folds=new Function('localStorage','var A={};'+slice(g,'  var GCC_KEY','  /* тап по .ghead')+'return {has:gccHas,write:gccWrite};')({getItem:k=>foldStore[k],setItem:(k,v)=>foldStore[k]=v});
check(folds.has('new'),'new combat card collapsed');folds.write({new:false});check(!folds.has('new'),'explicit expanded preference retained');
let draft=D._draft(draftHero,pview,'hand1',null,true);draft.selected=['t'];draft.values.t={damage:'9',ap:''};
check(D.netTargetSize(draftHero,draftHero.cmb.arm1).modifier===-4&&D.netTargetSize(draftHero,draftHero.cmb.arm2)===null,'automatic size scoped to selected hand');
check(D._draft(draftHero,pview,'hand1',null,true).values.t.damage==='9','draft persists when reopened');
pview.e.turnSerial=2;check(D._draft(draftHero,pview,'hand1',null,true).selected.length===0,'new personal turn clears previous draft');
let mockModal='',picked=null,sent=null,requests=0,waitingDoc={getElementById:()=>mockModal.includes('net-card-wait')?{textContent:''}:null};let cardView={fresh:false,data:{order:[{id:'p1',owned:true,kind:'pc'}],round:{phase:'active',number:1,rev:1}}},cRoom={code:'r'},cardHero={id:'h',netCombatSync:{epoch:'A'}};
D.campaignHero=()=>cardHero;D.modal=html=>mockModal=html;D.modal.cardSelect=(c,cb)=>{picked=cb;};D.mh=(t,body)=>body;D.mc=()=>mockModal='';
new Function('D','room','api','document','setTimeout','var A={};function activeGuestRoom(){return room;}function netOnlApi(){return api;}'+slice(a,'  var cardWaiting=null;','  A.netguestcard='))(D,cRoom,{battleView:()=>cardView,battleRequest:()=>requests++,battleCommand:v=>sent=v},waitingDoc,()=>{});
check(D.netRoundCardPick(cardHero)&&requests===1&&mockModal.includes('net-card-wait'),'stale memo card requests fresh data instead of reporting active round');
cardView={fresh:true,data:{order:[{id:'p1',owned:true,kind:'pc'}],round:{phase:'cards',number:2,rev:3}}};D.netCardRetry(cRoom);
check(typeof picked==='function','fresh cards snapshot resumes picker directly');
cardView.data.round.rev=4;picked({r:2,s:1});check(sent&&sent.round===2&&sent.rev===4&&sent.card.r===D.CARDS[2],'picker uses latest same-round revision');
new Function('D','function planPen(){return 0;}function manRule(){return "";}'+slice(js,'  function attackHand(c,arm,w)', '  /* b189: manual gang-up'))(D);
D.netTargetSize=()=>({modifier:-4});D.effectBonuses=()=>({atk:0});D.hs=()=>false;D.dv=()=>({pen:0});D.attackPersonalMods=()=>({parts:[]});draftHero.res={card:null};check(D.tnArm(draftHero,draftHero.cmb.arm1)===8,'automatic size replaces manual size rather than adding twice');
console.log(count+' checks passed');
