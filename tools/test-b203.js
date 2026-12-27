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
const c=D.norm(D.mk());c.id='b203';c.locked=true;c.at.strength=6;c.ge=[];c.res.effects=[];c.cmb.arm1={type:'ranged',tnBase:7,mods:{cover:-1,range:-2}};c.cmb.arm2={type:'melee',tnBase:5,mods:{cover:-2,range:-4}};c.cmb.atks=3;D.S.chars=[c];
D.combatBegin(c,true);
for(const [wo,fa,j,tn] of [[0,0,false,14],[1,0,false,15],[2,0,false,16],[3,0,false,17],[0,1,false,15],[0,0,true,12],[1,0,true,13],[1,1,true,14]]){
 c.res.wo=wo;c.res.fa=fa;c.res.card=j?{j:true}:null;let m=D.attackModel(c,c.cmb.arm1);
 check('control TN '+wo+'/'+fa+'/'+j,m.tn===tn&&m.base===7&&m.base+m.delta===tn);
}
c.skB.shooting=1;check('permanent skill bonus included once',D.tnArm(c,c.cmb.arm1)===13);c.skB.shooting=0;
c.res.card=null;c.res.wo=2;c.res.fa=1;c.ed=[{id:'nervesOfSteel',count:1}];
check('Nerves of Steel ignores one wound, not fatigue',D.tnArm(c,c.cmb.arm1)===16);
c.ed.push({id:'improvedNervesOfSteel',count:1});check('improved ignores two wounds',D.tnArm(c,c.cmb.arm1)===15);
c.ed=[];c.res.wo=0;c.res.fa=0;
for(let n=1;n<=5;n++){c.cmb.atks=n;D.syncActionBudget(c,true);check('declared '+n,D.actionPenalty(c)===-2*(n-1)&&c.cmb.plan.left===n);}
c.cmb.atks=3;D.syncActionBudget(c,true);c.cmb.extraActions=7;c.cmb.sw=true;c.combat.actions=1;c.cmb.plan.left=2;c.cmb.plan.frozen=true;
check('old extra and paid set swap cannot add phantom penalty',D.actionPenalty(c)===-4);
let restored=D.norm(D.cp(c));check('legacy round and spent plan survive normalization',restored.combat.actions===1&&restored.cmb.plan.left===2&&restored.cmb.extraActions===7&&D.actionPenalty(restored)===-4);
c.res.effects=[{id:'q',bonuses:{actFree:1},remain:2}];D.syncActionBudget(c);check('free effect grants one action without penalty',c.cmb.plan.attacks===4&&c.cmb.plan.left===3&&D.actionPenalty(c)===-4);
c.res.effects=[];D.syncActionBudget(c);check('effect expires without returning a spent action',c.cmb.plan.left===2);
c.cmb.atks=2;c.cmb.arm1={type:'melee',tnBase:4,mods:{}};c.cmb.arm2={type:'melee',tnBase:4,mods:{}};c.cmb.handMode='both';
c.ge=[{uid:'a',id:'dagger',slot:'hand1',qty:1},{uid:'b',id:'dagger',slot:'hand2',qty:1}];
check('two weapons no double MAP',D.tnArm(c,c.cmb.arm1)===6&&D.tnArm(c,c.cmb.arm2)===8);
c.ed=[{id:'ambidextrous',count:1}];check('Ambidextrous only removes off-hand penalty',D.tnArm(c,c.cmb.arm1)===6&&D.tnArm(c,c.cmb.arm2)===6);
c.ed=[{id:'twoFisted',count:1}];check('Two-Fisted specific to eligible pair',D.tnArm(c,c.cmb.arm1)===4&&D.tnArm(c,c.cmb.arm2)===6);
c.ed.push({id:'ambidextrous',count:1});check('both edges',D.tnArm(c,c.cmb.arm1)===4&&D.tnArm(c,c.cmb.arm2)===4);
c.cmb.atks=3;check('additional declared action still penalizes pair',D.tnArm(c,c.cmb.arm1)===6&&D.tnArm(c,c.cmb.arm2)===6);
c.ge.pop();check('no Two-Fisted exemption without actual pair',D.tnArm(c,c.cmb.arm1)===8);
c.ed=[];c.ge.push({uid:'b',id:'dagger',slot:'hand2',qty:1});c.cmb.arm2.mods={cover:-2,range:-4};check('melee hand ignores stale ranged distance',D.tnArm(c,c.cmb.arm2)===12);
c.states=['prone'];check('prone applies melee',D.tnArm(c,c.cmb.arm1)===10);c.states=[];
c.res.card={j:true};c.res.effects=[{id:'sm',powerId:'smite',wpn:'a',bonuses:{dmg:4},remain:2},{id:'free',bonuses:{actFree:1},remain:1}];
check('bound damage bonus distinct hands and joker once',D.attackDamageBonus(c,c.cmb.arm1)===6&&D.attackDamageBonus(c,c.cmb.arm2)===2);
c.res.wo=1;c.res.fa=1;check('power check uses plan wounds fatigue Joker',D.powerCheckBonus(c,'fighting')===-4);
D.combatTick(c,true);check('round clears card but preserves wounded and fatigue',c.res.card===null&&c.res.wo===1&&c.res.fa===1&&c.combat.round===2);
check('round expires only ended effects',c.res.effects.length===1&&c.res.effects[0].remain===1&&D.attackDamageBonus(c,c.cmb.arm1)===4);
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
for(const [roll,result,raises,damage] of [[10,'miss',0,0],[11,'hit',0,10],[14,'hit',0,10],[15,'raise',1,10],[19,'raise',2,10],[23,'raise',3,10]]){
 const v=send(roll),before=delivered.length,status=D.netBattleAttackBatch(r,'player',v),row=r.battleDamageRequests.at(-1);
 check('host raw roll '+roll,status==='applied'&&row.attackOutcome===result&&row.attackRaises===raises&&row.damage===damage&&delivered.length===before+(damage?1:0));
 const len=delivered.length;check('duplicate raw roll '+roll,D.netBattleAttackBatch(r,'player',v)==='applied'&&delivered.length===len);
}
let v=send(23,8,{damageFinal:true});check('explicit final damage has no Joker duplicated',D.netBattleAttackBatch(r,'player',v)==='applied'&&delivered.at(-1)===8);
v=send(23,8,{damageDelta:4});check('raw damage bonus and authoritative Joker once',D.netBattleAttackBatch(r,'player',v)==='applied'&&delivered.at(-1)===14);
v=send(23,8,{damageFinal:true,damageDelta:4});const before=delivered.length;check('contradictory raw command denied without damage',D.netBattleAttackBatch(r,'player',v)==='denied'&&delivered.length===before);
hero.card=null;v=send(11);check('host card authority after Joker clears',D.netBattleAttackBatch(r,'player',v)==='applied'&&r.battleDamageRequests.at(-1).attackOutcome==='miss');
hero.card={j:true};p.heroStats={...rawStats,attackPen:1};v=send(10);check('master uses effective wound penalty from snapshot',D.netBattleAttackBatch(r,'player',v)==='applied'&&r.battleDamageRequests.at(-1).attackOutcome==='hit');
p.heroStats=rawStats;foe.size=-1;v=send(12);check('hidden authoritative target size applies once',D.netBattleAttackBatch(r,'player',v)==='applied'&&r.battleDamageRequests.at(-1).attackOutcome==='miss');foe.size=0;
v=send(12,9);delete v.calc;delete v.targets[0].damageFinal;delete v.targets[0].damageDelta;check('legacy command remains final, not re-adjusted',D.netBattleAttackBatch(r,'player',v)==='applied'&&delivered.at(-1)===9);
const ally={id:'ally',name:'Ally',side:'hero',group:'h',npcRef:{roomId:'r',npcId:'a'},wild:false,wo:1,fa:1,card:{j:true},atk:[{n:'Bow',sk:'shooting',dmg:'2d6'}]};r.npcs=[{id:'a',ownerDid:'player',ownerHeroId:'hero',ownerToken:'token',fighter:ally}];D.S.gm.combat.push(ally);
v=send(11,7);Object.assign(v,{allyId:'a',token:'token',weapon:0});check('ally uses own wounds and own Joker once',D.netBattleAttackBatch(r,'player',v)==='applied'&&delivered.at(-1)===9);
const allyCount=delivered.length;check('ally duplicate cannot damage twice',D.netBattleAttackBatch(r,'player',v)==='applied'&&delivered.length===allyCount);
v={id:'power',heroId:'hero',epoch:'epoch',round:1,rev:1,powerId:'bolt',roll:8,note:'',rawDamage:true,damageFinal:false,targets:[{id:'e',damage:7,ap:0}]};check('raw power damage Joker once',D.netBattlePowerBatch(r,'player',v)==='applied'&&delivered.at(-1)===9);
check('duplicate power delivery does not damage twice',(()=>{let len=delivered.length;return D.netBattlePowerBatch(r,'player',v)==='applied'&&delivered.length===len;})());
console.log(count+' b203 autonomous checks passed');
