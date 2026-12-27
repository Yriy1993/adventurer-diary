'use strict';
// Unit/handler regressions: exact literal expected values, real extracted production closures.
// No public broker; use isolated campaign and fake damage sink to test submitted final value.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8'),js=read('app7.js'),a=read('app6.js'),net=read('net.js');
function slice(s,start,end){let i=s.indexOf(start),j=s.indexOf(end,i+start.length);assert(i>=0&&j>i,start);return s.slice(i,j);}
let count=0;function check(msg,v){assert.ok(v,msg);console.log('PASS '+msg);count++;}
const store=new Map(),document={getElementById:()=>null,addEventListener(){},querySelector:()=>null,querySelectorAll:()=>[]};
const ctx=vm.createContext({window:{},document,localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)},console,setTimeout:()=>1,clearTimeout(){},TextEncoder,TextDecoder});
for(let n=1;n<=5;n++)vm.runInContext(read('data'+n+'.js'),ctx);
vm.runInContext(read('app1.js'),ctx);const D=ctx.window.SW;
Object.assign(D,{toast(){},render(){},ic:()=>'',SND:{play(){}},addBattleLogEntry(){},STATE_TURNS:{},stateNoActs:()=>false});
new Function("D",read("app4.js").match(/  D\.weaponSkill = function[^\n]+/)[0])(D);
new Function('D','var A=D.act,log=()=>{};'+slice(js,'  function effects(c)', '  /* b183: temporary choices')+
slice(js,'  D.adrenAct =', '  /* T8: Беззащитен')+
slice(js,'  function hmHandItem(c, slot)', '  D.hmBtnAttr')+
slice(js,'  function armSum(arm)', '  /* b189: manual gang-up')+
js.slice(js.lastIndexOf('  function manRule(c, w, type, mm)'),js.lastIndexOf('  function manVal(mm, c)'))+
slice(js,'  D.combatBegin =', '  A.combatstart=function')+
slice(js,'  D.summonTick217=function', '  A.combatendturn=function')+
slice(js,'  D.powerCheckBonus=', '  D.castModal = function'))(D);
const c=D.norm(D.mk());c.id='b203';c.locked=true;c.at.strength=6;c.ge=[];c.res.effects=[];D.S.chars=[c];
D.combatBegin(c,true);c.cmb.arm1={type:'melee',tnBase:4,mods:{}};c.cmb.arm2={type:'melee',tnBase:4,mods:{}};
new Function('D','var A=D.act;'+slice(read('app4.js'),'  D.calcDamage =','  D.isShaken =')+slice(read('app4.js'),'  D.isShaken =','  D.applyDamage =')+slice(js,'  function armOf(c)','  function armW(c)')+slice(js,'  D.counterDamage=function','  A.dcapply ='))(D);
c.cmb.dmgU=6;c.cmb.dmgT=8;c.cmb.dmgArm=0;c.cmb.dmgAP=0;c.cmb.dmgFinal=false;c.res.card={j:true};
check('incoming Joker ignored',D.counterDamage(c,false).total===6&&!D.counterDamage(c,false).result.hit);
c.res.card=null;check('incoming without Joker 6',D.counterDamage(c,false).total===6&&!D.counterDamage(c,false).result.hit);
c.res.card={j:true};c.cmb.dmgFinal=true;check('incoming final Joker ignored',D.counterDamage(c,false).total===6&&!D.counterDamage(c,false).result.hit);
c.cmb.dmgFinal=false;c.cmb.dmgU=8;check('equal toughness shocks',D.counterDamage(c,false).result.hit&&D.counterDamage(c,false).result.wounds===0);
c.cmb.dmgU=12;check('raise adds one wound',D.counterDamage(c,false).result.wounds===1);
c.cmb.dmgU=10;c.res.card=null;check('outgoing no Joker 10',D.counterDamage(c,true).total===10);
c.res.card={j:true};check('outgoing Joker 12',D.counterDamage(c,true).total===12);
c.cmb.dmgU=12;c.cmb.dmgFinal=true;check('outgoing final 12',D.counterDamage(c,true).total===12);
c.cmb.dmgU=10;c.cmb.dmgFinal=false;c.ge=[{uid:'main',id:'dagger',slot:'hand1',qty:1},{uid:'off',id:'dagger',slot:'hand2',qty:1}];
c.res.effects=[{id:'sm',powerId:'smite',wpn:'main',bonuses:{dmg:4},remain:2}];c.res.wo=1;c.res.fa=1;
c.cmb.actHand=0;check('outgoing main hand Smite and Joker once',D.counterDamage(c,true).total===16);
c.cmb.actHand=1;check('outgoing off hand no main Smite',D.counterDamage(c,true).total===12);
for(let hand of [0,1]){c.cmb.actHand=hand;c.cmb.dmgU=6;check('defender hands/effect/wounds ignored '+hand,D.counterDamage(c,false).total===6&&!D.counterDamage(c,false).result.hit);}
let previous=D.norm(D.mk());delete previous.cmb.dmgMode;check('old save defaults safely incoming',D.norm(previous).cmb.dmgMode==='in');previous.cmb.dmgMode='out';check('new mode persists',D.norm(previous).cmb.dmgMode==='out');
// Host calculation uses application handlers and existing delivery/receipt rows.
vm.runInContext(read('app6.js'),ctx);
const rawStats={v:1,locked:true,shaken:false,wounds:1,fatigue:1,attackPen:2,rank:0,xp:0,pace:6,parry:4,tough:5,armor:0,bennies:3,pp:0,ppMax:0,formWounds:0,attrs:{agility:'d6',smarts:'d6',spirit:'d6',strength:'d6',vigor:'d6'}};
D.netHeroStats=new Function('onlCampaignText',slice(net,'  function onlHeroStats(raw)', '  /* Reuse the same validator')+'return onlHeroStats;')(s=>String(s||''));
check('wire snapshot retains bounded effective penalty',D.netHeroStats(rawStats).attackPen===2&&D.netHeroStats({...rawStats,attackPen:-100}).attackPen===undefined);
const p={did:'player',heroId:'hero',heroName:'Hero',build:203,heroStats:rawStats,heroRights:{wo:true,sh:true}},r={id:'r',code:'TEST',battleVisible:true,battleEpoch:'epoch',battleRound:{number:1,rev:1,phase:'active',current:'h',held:[],done:[],memberDone:[]},battleDamageMode:'auto',players:[p],npcs:[]};
const hero={id:'h',name:'Hero',netRef:{roomId:'r',did:'player',heroId:'hero'},card:{j:true},wild:true},foe={id:'e',name:'Enemy',combatRoomId:'r',par:6,size:0,wild:true};
D.S.rooms=[r];D.S.gm.combat=[hero,foe];D.gmGroupKey=e=>e.group||e.id;D.gmSameTurn=(x,y)=>D.gmGroupKey(x)===D.gmGroupKey(y);let delivered=[];
D.gmApplyDamage=(e,d,ap)=>{delivered.push(d);return {hit:false};};
let seq=0,send=(roll,damage=8,extra={})=>({id:'shot'+(++seq),heroId:'hero',epoch:'epoch',round:1,rev:1,kind:'ranged',man:'',sizePolicy:'host',calc:'raw203',targets:[{id:'e',roll,damage,ap:0,delta:7,manualSize:0,damageFinal:false,damageDelta:0,...extra}]});

p.build=204;p.heroFullHave=100;p.heroFullWanted=100;p.heroAttackToken='';
const packet=(roll=10,rev=100)=>({...send(roll),calc:'raw204',heroRev:rev});
for(const [roll,o,n,d] of [[9,'miss',0,0],[10,'miss',0,0],[11,'hit',0,10],[14,'hit',0,10],[15,'raise',1,10],[19,'raise',2,10],[23,'raise',3,10]]){
 let len=delivered.length,status=D.netBattleAttackBatch(r,'player',packet(roll)),row=r.battleDamageRequests.at(-1);
 check('exact revision independent control '+roll,status==='applied'&&row.attackOutcome===o&&row.attackRaises===n&&row.damage===d&&delivered.length===len+(d?1:0));
}
for(const [have,wanted,rev] of [[99,100,100],[100,101,100],[101,101,100],[100,100,101],[0,0,100],[100,100,'100']]){
 p.heroFullHave=have;p.heroFullWanted=wanted;let len=delivered.length;
 check('wrong revision '+have+'/'+wanted+'/'+rev,D.netBattleAttackBatch(r,'player',packet(23,rev))==='denied'&&delivered.length===len);
}
p.heroFullHave=p.heroFullWanted=100;
p.attackToken='new';check('authority fence mismatched',D.netBattleAttackBatch(r,'player',packet(23))==='denied');p.heroAttackToken='new';
r.resourceOutbox=[{did:'player',heroId:'hero',field:'wo',result:''}];check('authority resource pending',D.netBattleAttackBatch(r,'player',packet(23))==='denied');r.resourceOutbox=[];
r.battleDamageRequests.push({status:'pending',delivery:{did:'player',heroId:'hero'}});check('incoming effect/damage pending',D.netBattleAttackBatch(r,'player',packet(23))==='denied');r.battleDamageRequests.pop();
p.heroStats={...rawStats,attackPen:0};check('new exact 0 penalty recalculates correctly',D.netBattleAttackBatch(r,'player',packet(10))==='applied'&&r.battleDamageRequests.at(-1).attackOutcome==='hit');p.heroStats=rawStats;
check('new guest cannot downgrade to legacy format',D.netBattleAttackBatch(r,'player',send(23))==='denied');
p.build=203;check('old b203 guest still raw203',D.netBattleAttackBatch(r,'player',send(23))==='applied'&&delivered.at(-1)===10);p.build=204;
const ally={id:'ally',name:'Ally',side:'hero',group:'h',npcRef:{roomId:'r',npcId:'a'},wild:false,wo:1,fa:1,card:{j:true},atk:[{n:'Bow',sk:'shooting',dmg:'2d6'}]};r.npcs=[{id:'a',ownerDid:'player',ownerHeroId:'hero',ownerToken:'token',fighter:ally}];D.S.gm.combat.push(ally);
let av={...packet(11,99),allyId:'a',token:'token',weapon:0};check('ally operation rejects stale owner snapshot',D.netBattleAttackBatch(r,'player',av)==='denied');
av={...packet(11),allyId:'a',token:'token',weapon:0};av.targets[0].damage=7;check('ally own penalty/Joker once with exact revision',D.netBattleAttackBatch(r,'player',av)==='applied'&&delivered.at(-1)===9);let l=delivered.length;check('ally replay no damage',D.netBattleAttackBatch(r,'player',av)==='applied'&&delivered.length===l);
const power=(rev=100,final=false)=>({id:'pw'+(++seq),heroId:'hero',epoch:'epoch',round:1,rev:1,heroRev:rev,calc:'raw204',powerId:'bolt',roll:8,note:'',rawDamage:true,damageFinal:final,targets:[{id:'e',damage:7,ap:0}]});
check('attack power stale denied',D.netBattlePowerBatch(r,'player',power(99))==='denied');
let pv=power();check('attack power Joker once',D.netBattlePowerBatch(r,'player',pv)==='applied'&&delivered.at(-1)===9);l=delivered.length;check('attack power replay no damage',D.netBattlePowerBatch(r,'player',pv)==='applied'&&delivered.length===l);
check('attack power final 7 as is',D.netBattlePowerBatch(r,'player',power(100,true))==='applied'&&delivered.at(-1)===7);
p.build=203;pv=power();delete pv.calc;delete pv.heroRev;check('legacy power rawDamage remains compatible',D.netBattlePowerBatch(r,'player',pv)==='applied'&&delivered.at(-1)===9);
console.log(count+' b203 fix1 autonomous checks passed');
