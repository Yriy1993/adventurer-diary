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

const H=boot(),D=H.D,c=hero(H),a=D.act;
c.pw.push({id:'speed'},{id:'quickness'},{id:'darksight'},{id:'disguise'});
function castSelf(pid,roll=4,final=true){H.field('cp-roll',roll);H.field('cp-final','',final);H.field('cp-self','',true);a.castapply(pid,{dataset:{n:''}});}
function row(pid){return c.res.effects.find(e=>e.powerId===pid);}
function own(e){return D.maintenanceOwn270(c,e);}
const catalogue=[
 ['armor',1],['warriorGift',1],['slow',2],['farsight',1],['puppet',1],['invisibility',1],
 ['intangibility',2],['wallWalker',1],['burrow',2],['fly',1],['quickness',2],['summonAlly',1],
 ['damageField',1],['smite',1],['telekinesis',1],['growthShrink',2],['elemental',1],['boostLower',1],['speed',1],['deflection',1]
];
for(const [pid,cost] of catalogue){let spec=D.maintenanceSpec270(D.pwr(pid),0,'round');check('catalogue round '+pid,spec?.rounds===3&&spec.cost===cost&&spec.period===1);}
for(const [pid,minutes,cost,period] of [['envProtection',60,1,60],['disguise',10,1,10],['darksight',60,1,60],['speakLanguage',10,1,10],['shapeChange',1,1,1],['slumber',1,1,1]]){
 let spec=D.maintenanceSpec270(D.pwr(pid),0,'clock');check('catalogue long '+pid,spec?.minutes===minutes&&spec.cost===cost&&spec.period===period);
}
check('environment raise extends upkeep period only',D.maintenanceSpec270(D.pwr('envProtection'),1,'clock').period===120);
check('light requires explicit selection and has two periods',D.maintenanceSpec270(D.pwr('light'),0,null)===null&&D.maintenanceSpec270(D.pwr('light'),0,'round').cost===1&&D.maintenanceSpec270(D.pwr('light'),0,'clock').period===10);
check('detectArcana supports both declared modes',D.maintenanceSpec270(D.pwr('detectArcana'),0,'round').rounds===3&&D.maintenanceSpec270(D.pwr('detectArcana'),0,'clock').period===60);
check('barrier fragments and instantaneous spells not guessed',D.maintenanceSpec270(D.pwr('barrier'),0,'round')===null&&D.maintenanceSpec270(D.pwr('healing'),0,'round')===null);
check('empty compact maintenance section',D.maintenanceMemo270(c)===''&&D.maintenancePenalty270(c)===0);
let pp=c.res.pp,bonus=D.powerCheckBonus(c,'spellcasting');
castSelf('armor');let armor=row('armor');
check('actual cast creates owned record, cost and default auto OFF',own(armor)&&armor.maintenance270.auto===false&&armor.maintenance270.reserve===0&&c.res.pp===pp-2);
check('one penalty already during initial duration affects actual raw check',D.maintenancePenalty270(c)===-1&&D.powerCheckBonus(c,'spellcasting')===bonus-1);
let pp0=c.res.pp;
castSelf('speed',4,false);
check('raw physical result 4 with −1 fails, spends activation but no effect',!row('speed')&&c.res.pp===pp0-1);
castSelf('speed',4,true);
check('final physical result is not double modified',own(row('speed'))&&D.maintenancePenalty270(c)===-2);
check('memo shows auto/reserve choices and penalty',D.maintenanceMemo270(c).includes(D.sgn(-2))&&D.maintenanceMemo270(c).includes('maintenanceConfig270'));
const speed=row('speed');
let rev=speed.maintenance270.rev;
check('manual extend costs once and rejects stale duplicate revision',D.maintenanceExtendLocal270(c,speed.id,rev)&&!D.maintenanceExtendLocal270(c,speed.id,rev)&&speed.remain===4);
const ppAfter=c.res.pp;
c.combat.active=true;armor.remain=1;D.combatTick(c,true);
check('auto off expiry not charged, physical armor goes away',!row('armor')&&c.res.pp===ppAfter&&D.maintenancePenalty270(c)===-1);
speed.remain=1;rev=speed.maintenance270.rev;
check('per-effect opt-in saved',D.maintenancePolicy270(c,speed,true,0,rev));
let paid=c.res.pp;D.combatTick(c,true);
check('auto on at expiry debits exactly once and stays active',c.res.pp===paid-1&&speed.remain===1&&row('speed')===speed);
rev=speed.maintenance270.rev;D.maintenancePolicy270(c,speed,true,c.res.pp,rev);paid=c.res.pp;
D.combatTick(c,true);check('reserve prevents charge and effect expires',!row('speed')&&c.res.pp===paid);
c.combat.active=false;
castSelf('armor');castSelf('speed');armor=row('armor');let current=row('speed');
const actorArm=D.dv(c).arm,tn=D.dv(c).tough+actorArm+4;
D.applyDamage(c,D.calcDamage(tn,D.dv(c).tough,0,actorArm,false),true);
let q=D.maintenancePending270(c)[0];
check('actual wound queues one mandatory opposed test with full damage TN',q?.kind==='wound'&&q.tn===tn&&q.effects.length===2&&!D.canAct(c));
check('cannot extend during mandatory check',!D.maintenanceExtendLocal270(c,armor.id,armor.maintenance270.rev));
D.save();const reload=boot(H.store),RD=reload.D;RD.load();const loaded=RD.get(c.id);
check('reload preserves active records, penalty, mandatory reaction',RD.maintenancePending270(loaded).length===1&&RD.maintenancePenalty270(loaded)===-2);
check('tie fails, both maintained powers end, repeated answer refused',D.maintenanceResolve270(c,q.id,tn).success===false&&c.res.effects.length===0&&D.maintenanceResolve270(c,q.id,tn+1)===null&&D.dv(c).arm<actorArm);
c.res.sh=false;c.states=[];c.res.wo=0;castSelf('armor');castSelf('speed');
q=D.maintenanceConcentration270(c,'wound',8);
check('strictly greater succeeds and retains all effects',D.maintenanceResolve270(c,q.id,9).success&&c.res.effects.length===2);
q=D.maintenanceConcentration270(c,'shock');
check('non-damaging shock uses Smarts against 4, not damage or arcane',q.skill==='attr:smarts'&&q.tn===4&&D.maintenanceResolve270(c,q.id,4).success);
q=D.maintenanceConcentration270(c,'shock');
check('shock failure removes all own active effects',!D.maintenanceResolve270(c,q.id,3).success&&c.res.effects.length===0);
c.res.effects=[{id:'legacy',powerId:'armor',name:'Legacy',remain:1,maintain:1,bonuses:{ar:2},by:'self'}];paid=c.res.pp;c.combat.active=true;D.combatTick(c,true);
check('old ambiguous caster never automatically charged',c.res.pp===paid&&c.res.effects.length===0);
c.combat.active=false;
c.ed=[{id:'ab_weird',count:1}];c.sk.weirdScience=8;castSelf('armor');
check('weird science existing character pool, no cumulative casting penalty',own(row('armor'))&&D.maintenancePenalty270(c)===0);
c.ed=[{id:'ab_magic',count:1}];c.res.effects=[];c.gameClock=D.clockTest.newClock(1,'12:00');
check('explicit local self long timer is tagged without creating new clock',D.gameClockTrack(c,'disguise',0,true)&&own(row('disguise'))&&row('disguise').gameTime.clockId===c.gameClock.id);
const long=row('disguise');D.maintenancePolicy270(c,long,true,0,long.maintenance270.rev);
paid=c.res.pp;
let f=D.clockTest.forecast(c.gameClock,20,null,null,c);
check('existing clock multi-boundary auto extends and charges two periods',D.gameClockLocal(c,{type:'clockAdvance',expected:c.gameClock.rev,delta:20,stamp:f.stamp})&&c.res.pp===paid-2&&long.gameTime.ends===30);
check('room-managed hero cannot use local owner path',!D.maintenanceLocal270({...c,campaign:{key:'room'}})&&!D.maintenanceLocal270({...c,hostCampaign:'room'}));
let clockRev=long.maintenance270.rev;paid=c.res.pp;
check('manual long timer spends once, stale revision rejected',D.gameClockExtend(c,long.id,clockRev)&&!D.gameClockExtend(c,long.id,clockRev)&&c.res.pp===paid-1&&long.gameTime.ends===40);
// inventoryCommit rolls the complete sheet back on rejected stale operation;
// use a fresh independent profile after the expected failure.
const J=boot(),JD=J.D,j=hero(J,'concentration-ui');j.pw.push({id:'speed'});
function jcast(pid){J.field('cp-roll',4);J.field('cp-final','',true);J.field('cp-self','',true);JD.act.castapply(pid,{dataset:{n:''}});}
jcast('armor');jcast('speed');
let jr=JD.maintenanceConcentration270(j,'shockSource');
check('manual shock pending cannot be answered before cause classification',JD.maintenanceResolve270(j,jr.id,4)===null&&!JD.canAct(j)&&JD.maintenanceCheckModal270(j)&&J.modals.at(-1).includes('Урон без ран'));
check('damage shock without wound is not a concentration trigger',JD.maintenanceClassify270(j,jr.id,'damageOnly')&&JD.maintenancePending270(j).length===0&&j.res.effects.length===2);
jr=JD.maintenanceConcentration270(j,'shockSource');
check('classify non-damaging shock then require physical Smarts result',JD.maintenanceClassify270(j,jr.id,'shock')&&JD.maintenancePending270(j)[0].skill==='attr:smarts'&&JD.maintenanceResolve270(j,jr.id,4).success);
jr=JD.maintenanceConcentration270(j,'shockSource');
check('manual wound requires valid final damage',!JD.maintenanceClassify270(j,jr.id,'wound',-1)&&JD.maintenanceClassify270(j,jr.id,'wound',11)&&JD.maintenancePending270(j)[0].tn===11);
const beforeRound=j.combat.round;j.combat.active=true;JD.combatTick(j,true);
check('direct tick cannot bypass unresolved concentration',j.combat.round===beforeRound&&JD.maintenancePending270(j).length===1);
JD.maintenanceResolve270(j,jr.id,12);
j.res.pp=1;for(const e of j.res.effects){e.remain=1;JD.maintenancePolicy270(j,e,true,0,e.maintenance270.rev);}
const firstId=j.res.effects[0].id;JD.combatTick(j,true);
check('simultaneous rounds use stable existing order with insufficient PP',j.res.pp===0&&j.res.effects.length===1&&j.res.effects[0].id===firstId);
j.combat.active=false;
check('remote known effect not charged or given caster penalty',JD.netApplyTimedPower(j,'growthShrink',4,'special239:grow:1')&&j.res.effects.find(e=>e.by==='remote')&&!JD.maintenanceOwn270(j,j.res.effects.find(e=>e.by==='remote'))&&JD.maintenancePenalty270(j)===-1);
const localId=j.res.effects.find(e=>e.by==='self').id;JD.act.effstop(localId);
check('atomic stop removes only own effect and actual penalty',JD.maintenancePenalty270(j)===0&&j.res.effects.length===1&&j.res.effects[0].by==='remote');


const F=boot(),FD=F.D,fhero=hero(F,'shape-caster');
for(const id of ['deflection','shapeChange','summonAlly','speed'])fhero.pw.push({id});
function fcast(pid,roll=4,final=true){F.field('cp-roll',roll);F.field('cp-final','',final);F.field('cp-self','',true);FD.act.castapply(pid,{dataset:{n:''}});}
fcast('armor');fcast('deflection');
check('shape casting uses same cumulative raw penalty −2',FD.maintenancePenalty270(fhero)===-2&&FD.powerCheckBonus(fhero,'spellcasting')===-2);
fcast('shapeChange',5,false);
check('raw shape result 5 with two maintained powers fails',!FD.formOf(fhero)&&F.messages.some(m=>m.includes('Провал')));
const formCost=FD.transformCost(fhero),beforeForm=fhero.res.pp;
fcast('shapeChange',6,false);
if(!FD.formOf(fhero)){const opt=FD.transformOpts()[0];assert.ok(opt);FD.act.transformadd('shapeChange',{dataset:{mid:opt.id}});}
const form=FD.formOf(fhero);
check('successful shape preserves already active own powers and charges original cost',!!form&&fhero.res.pp===beforeForm-formCost&&fhero.res.effects.length===2&&FD.maintenancePenalty270(fhero)===-3);
check('prior armor and shield remain effective on the physical form',FD.dv(fhero).arm>=(form.stats.arm||0)+2&&FD.defensePowerInfo266(fhero.res.effects).shield===2);
check('shape is the same maintained record, duration ten rounds and 1 PP per ten',FD.maintenanceOwn270(fhero,form)&&form.remain===10&&form.maintain===1&&form.maintenance270.periodRounds===10);
let formPP=fhero.res.pp;fcast('speed',12,true);
check('no new powers while in form; no cost',!fhero.res.effects.some(e=>e.powerId==='speed')&&fhero.res.pp===formPP);
const oldArmor=fhero.res.effects.find(e=>e.powerId==='armor');
check('extend preexisting effect and form using caster pool',FD.maintenanceExtendLocal270(fhero,oldArmor.id,oldArmor.maintenance270.rev)&&FD.maintenanceExtendLocal270(fhero,form.id,form.maintenance270.rev)&&form.remain===20&&fhero.res.pp===formPP-2);
form.remain=1;FD.maintenancePolicy270(fhero,form,true,0,form.maintenance270.rev);formPP=fhero.res.pp;FD.summonTick217(fhero,true);
check('shape auto upkeep reuses original timer and pays one PP for ten rounds',FD.formOf(fhero)===form&&form.remain===10&&fhero.res.pp===formPP-1);
const ds=FD.dv(fhero),dmg=ds.tough+ds.arm+4;
FD.applyDamage(fhero,FD.calcDamage(dmg,ds.tough,0,ds.arm,false),true);
const fc=FD.maintenancePending270(fhero)[0];
check('actual wound in form queues all three effects including form',fc?.tn===dmg&&fc.effects.length===3&&form.wounds===1);
check('failed concentration restores original form and removes prior effects',!FD.maintenanceResolve270(fhero,fc.id,dmg).success&&!FD.formOf(fhero)&&fhero.res.effects.length===0&&FD.maintenancePenalty270(fhero)===0);
fhero.res.sh=false;fhero.states=[];fhero.res.wo=0;fhero.res.pp=30;
FD.act.summonDo('summonAlly','bodyguard',{outcome:'success',roll:4});
const summoned=fhero.summoned[0];check('existing summon record itself owns maintenance, not a duplicate buff',!!summoned&&FD.maintenanceOwn270(fhero,summoned)&&!fhero.res.effects.length&&FD.maintenancePenalty270(fhero)===-1);
const summonPP=fhero.res.pp;check('manual summon upkeep costs 1 and adds one round',FD.maintenanceExtendLocal270(fhero,summoned.id,summoned.maintenance270.rev)&&summoned.remain===4&&fhero.res.pp===summonPP-1);
FD.act.effstop(summoned.id);check('stop dismisses summon and removes penalty',!fhero.summoned.length&&FD.maintenancePenalty270(fhero)===0);

const P=boot(),PD=P.D,pc=hero(P,'peace-clock270');pc.gameClock=PD.clockTest.newClock(1,'12:00');
pc.pw.push({id:'shapeChange'});
P.field('cp-roll',4);P.field('cp-final','',true);P.field('cp-self','',true);
PD.act.castapply('armor',{dataset:{n:''}});
const pa=pc.res.effects[0],ppc=pc.res.pp;
check('peace short effect uses the same precise calendar, 3 x 6 seconds',PD.maintenanceOwn270(pc,pa)&&pa.gameTime.round270&&pa.gameTime.seconds===18&&pa.gameTime.periodSeconds270===6&&pa.remain===0);
pc.combat.active=true;PD.clockSoloRound263(pc);PD.clockSoloRound263(pc);
check('after twelve seconds short effect remains effective',pc.res.effects.includes(pa)&&PD.dv(pc).arm>=2);
PD.clockSoloRound263(pc);check('after eighteen seconds short effect expires without auto expense',!pc.res.effects.length&&pc.res.pp===ppc);
pc.combat.active=false;PD.act.castapply('armor',{dataset:{n:''}});let pa2=pc.res.effects[0];
PD.maintenancePolicy270(pc,pa2,true,0,pa2.maintenance270.rev);
let ppb=pc.res.pp;
pc.combat.active=true;PD.clockSoloRound263(pc);PD.clockSoloRound263(pc);PD.clockSoloRound263(pc);
check('existing clock auto renewal costs one and adds exactly six seconds',pc.res.pp===ppb-1&&pc.res.effects.includes(pa2)&&pa2.gameTime.seconds===42);
PD.act.effstop(pa2.id);pc.combat.active=false;
const beast=PD.transformOpts()[0];
PD.act.transformDo('shapeChange',beast.id,{outcome:'success',roll:4});
const pf=PD.formOf(pc);
check('peace form uses one calendar while retaining positive form timer',pf?.gameTime?.round270&&pf.remain===10&&pf.gameTime.periodSeconds270===60);
PD.maintenancePolicy270(pc,pf,true,0,pf.maintenance270.rev);
const ph=pc.res.pp,forecast=PD.clockTest.forecast(pc.gameClock,2,null,null,pc);
check('two minute peace advance renews form twice from same timer',PD.gameClockLocal(pc,{type:'clockAdvance',expected:pc.gameClock.rev,delta:2,stamp:forecast.stamp})&&pc.res.pp===ph-2&&PD.formOf(pc)?.remain===10);

const SO=boot(),SD=SO.D,sh=hero(SO,'soak-caster270');
SO.field('cp-roll',4);SO.field('cp-final','',true);SO.field('cp-self','',true);SD.act.castapply('armor',{dataset:{n:''}});
const hit=SD.dv(sh).tough+SD.dv(sh).arm+4,ben=sh.res.ben;
SD.applyDamage(sh,SD.calcDamage(hit,SD.dv(sh).tough,0,SD.dv(sh).arm,false),true);
const sc=SD.maintenancePending270(sh)[0];
check('actual wound exposes existing soak option before concentration',sc?.wounds===1&&sh.res.wo===1);
check('one successful physical soak spends existing Benny, no remaining wound or concentration',SD.maintenanceSoakLocal270(sh,sc.id,4).all&&sh.res.ben===ben-1&&sh.res.wo===0&&SD.maintenancePending270(sh).length===0&&sh.res.effects.length===1);

sh.pw.push({id:'deflection'},{id:'barrier'});
check('table-only marker has explicit caster but does not apply actual shield bonus',SD.maintenanceManualMark270(sh,'deflection','round')&&SD.defensePowerInfo266(sh.res.effects).shield===0&&SD.maintenancePenalty270(sh)===-2);
check('wall manual marker requires exact count, price per fragment',!SD.maintenanceManualMark270(sh,'barrier','round')&&SD.maintenanceManualMark270(sh,'barrier','special239:segments:3')&&sh.res.effects.find(e=>e.trackedPower270==='barrier').maintain===3);

const FX=boot(),XD=FX.D,xh=hero(FX,'shape-growth');xh.pw.push({id:'shapeChange'});
cast(FX,xh,'grow',2,4);
const fo=XD.transformOpts()[0];XD.act.transformDo('shapeChange',fo.id,{outcome:'success',roll:4});
const xf=XD.formOf(xh),baseSize=xf.stats.size,baseTgh=xf.stats.tgh;
check('maintained Growth follows physical form, size and Toughness counted once',XD.dv(xh).size===baseSize+2&&XD.dv(xh).tough===baseTgh+2&&XD.maintenancePenalty270(xh)===-2);
const beastStrength=xf.stats.at.st;check('form physical strength inherits active Growth step changes',XD.formAt(xh,'strength')===XD.growthStepDie269(beastStrength,2));
console.log(count+' local b270 candidate checks passed');
