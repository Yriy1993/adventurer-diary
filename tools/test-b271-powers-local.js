'use strict';
// Entire production JS loaded in a deterministic VM, no browser/no external transport.
// Inputs/confirmation are explicit fixtures; this tests real handlers and state, not CSS.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.resolve(__dirname,'..'),clone=x=>JSON.parse(JSON.stringify(x));
let count=0;function check(msg,v){assert.ok(v,msg);count++;console.log('PASS '+msg);}
function boot(store=new Map()){
  let fail=false;const fields={},messages=[],modals=[],window={addEventListener(){},location:{href:'http://localhost/index.html',origin:'http://localhost'},SW_BUILD:'271'};
  const document={getElementById:id=>fields[id]||null,addEventListener(){},querySelector:s=>s==='#file'?{addEventListener(){}}:null,querySelectorAll:()=>[],body:{classList:{add(){},remove(){},toggle(){}}},documentElement:{style:{setProperty(){}}}};
  const ctx=vm.createContext({window,document,localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>{if(fail)throw Error('quota');store.set(k,v)}},console:{warn(){},log(){}},setTimeout:()=>1,clearTimeout(){},setInterval:()=>1,clearInterval(){},TextEncoder,TextDecoder,location:window.location,navigator:{onLine:false},crypto:require('crypto').webcrypto,URL,URLSearchParams});
  window.window=window;window.document=document;
  for(const f of [...Array.from({length:5},(_,i)=>'data'+(i+1)+'.js'),'app1.js','app2.js','app3.js','app4.js','app5.js','cloud-connect.js','app6.js','app7.js','net.js','party.js'])vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),ctx,{filename:f});
  const D=window.SW;
  D.toast=(...a)=>messages.push(a[0]);D.render=()=>{};D.SND={play(){}};D.modal=s=>modals.push(s);D.mc=()=>{};
  const field=(id,v,checked=false)=>fields[id]={value:String(v),checked};
  return {D,store,fields,field,messages,modals,document,fail:x=>fail=x};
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
c.pw.push({id:'smite'},{id:'darksight'},{id:'warriorGift'});c.xp=100;c.res.pp=100;
const item=(id,uid,slot='',extra={})=>({id,uid,slot,qty:1,...extra});
function castSelf(pid,roll=4,choice='',uid=''){
 H.field('cp-roll',roll);H.field('cp-final','',true);H.field('cp-self','',true);H.field('cp-choice',choice);H.field('cp-wpn',uid);
 a.castapply(pid,{dataset:{n:''}});
}
function effect(pid,uid){return c.res.effects.find(e=>e.powerId===pid&&(!uid||e.wpn===uid));}
const sword=item('longSword','sword1','hand1'),dagger=item('dagger','dagger1','hand2'),bow=item('bow','bow1',''),cross=item('crossbow','crossbow1',''),thrower=item('throwSpear','throw1',''),stack=item('throwSpear','stack1','',{qty:2}),pistol=item('peacemaker','pistol1','',{mag:3,magMax:6}),empty=item('peacemaker','empty1','',{mag:0,magMax:6});
c.ge=[sword,dagger,bow,cross,thrower,stack,pistol,empty,item('arrows','arrows1','',{qty:1,left:5}),item('bolts','bolts1','',{qty:1,left:4}),item('medium','ammo1','',{qty:1,left:20})];
c.cmb.handMode='one';
check('catalogue and unique weapon: own sword',D.smiteBind(c,sword.uid)?.smiteKind271==='melee');
check('no natural, empty magazine, ammo itself, multiple throwing weapons in stack',!D.smiteBind(c,'claws')&&!D.smiteBind(c,empty.uid)&&!D.smiteBind(c,'arrows1')&&!D.smiteBind(c,stack.uid));
check('loaded magazine exact cap, loose arrows and bolts exact cap',D.smiteBind(c,pistol.uid)?.smiteCap271===3&&D.smiteBind(c,bow.uid)?.smiteCap271===5&&D.smiteBind(c,cross.uid)?.smiteCap271===4&&D.smiteBind(c,thrower.uid)?.smiteCap271===1);
let pp=c.res.pp;castSelf('smite',4,'',sword.uid);
check('actual cast spends 2 PP, +2 unique sword, local maintenance',c.res.pp===pp-2&&D.smiteDamage271(c,sword.uid)===2&&D.maintenanceOwn270(c,effect('smite',sword.uid)));
check('actual damage model and no global damage',D.attackDamageBonus(c,c.cmb.arm1,D.itemOf(c,sword),sword.uid)===2&&D.attackDamageBonus(c,c.cmb.arm2,D.itemOf(c,dagger),dagger.uid)===0&&D.effectBonuses(c).dmg===0);
castSelf('smite',8,'',dagger.uid);
check('second different weapon independent; raised +4',D.smiteDamage271(c,dagger.uid)===4&&D.smiteDamage271(c,sword.uid)===2&&D.maintenancePenalty270(c)===-2);
castSelf('smite',4,'',dagger.uid);
check('same UID replacement, not stacking',c.res.effects.filter(e=>e.powerId==='smite').length===2&&D.smiteDamage271(c,dagger.uid)===2);
sword.slot='';dagger.slot='hand1';D.save();
check('in backpack and moved to another hand: preserves UID not old hand',D.smiteDamage271(c,sword.uid)===2&&D.attackDamageBonus(c,c.cmb.arm1,D.itemOf(c,dagger),dagger.uid)===2);
check('unarmed no bonus with old gear slot',D.attackDamageBonus(c,c.cmb.arm1,{c:'melee',sk:'fighting'},null)===0);
c.ge=c.ge.filter(x=>x.uid!==sword.uid);D.save();
check('removed item ends local effect; new identical base cannot inherit',!effect('smite',sword.uid)&&D.smiteDamage271(c,'sword2')===0);
pp=c.res.pp;castSelf('smite',8,'',stack.uid);check('forged stack selected rejected without cost',c.res.pp===pp&&!effect('smite',stack.uid));
dagger.slot='';pistol.slot='hand1';castSelf('smite',8,'',pistol.uid);
check('mag tracked with loaded count and warning in caster memo',effect('smite',pistol.uid)?.smiteCap271===3&&D.maintenanceMemo270(c).includes('перезарядка'));
check('actual shot consumes exactly one charged projectile',a.shoot(pistol.uid,{dataset:{netResolved:true,netShots:1,n:'hand1'}})===true&&pistol.mag===2&&effect('smite',pistol.uid)?.shots===1);
a.reload(pistol.uid);check('actual reload adding cartridges ends enchant immediately',pistol.mag===6&&!effect('smite',pistol.uid));
pistol.mag=2;castSelf('smite',4,'',pistol.uid);a.chargeall('medium');check('bulk charging clears smite',pistol.mag>2&&!effect('smite',pistol.uid));
pistol.mag=2;castSelf('smite',4,'',pistol.uid);a.chargefrom('ammo1');check('charge from cell clears smite',pistol.mag>2&&!effect('smite',pistol.uid));
pistol.mag=2;castSelf('smite',4,'',pistol.uid);a.unload(pistol.uid);check('unload clears magazine effect',pistol.mag===0&&!effect('smite',pistol.uid));
pistol.slot='';bow.slot='hands';castSelf('smite',4,'',bow.uid);check('bow effect exact initial ammunition',effect('smite',bow.uid)?.smiteCap271===5);
check('actual bow consumes one loose arrow and tracks enchantment',a.shoot(bow.uid,{dataset:{netResolved:true,netShots:1,n:'hand1'}})===true&&effect('smite',bow.uid)?.shots===1);
D.smiteShot(c,bow.uid,4);check('exhaustion retires arrow enchantment',!effect('smite',bow.uid));
bow.slot='';cross.slot='hands';castSelf('smite',8,'',cross.uid);a.reload(cross.uid);
check('crossbow loading bolts preserves the fixed enchantment stock',cross.mag===1&&effect('smite',cross.uid)?.smiteCap271===4&&effect('smite',cross.uid)?.shots===0);
check('crossbow used loaded bolt, not an extra loose bolt',a.shoot(cross.uid,{dataset:{netResolved:true,netShots:1,n:'hand1'}})===true&&cross.mag===0&&effect('smite',cross.uid)?.shots===1&&D.pools(c,'bolts').reduce((n,g)=>n+g.left,0)===3);
cross.slot='';thrower.slot='hand1';castSelf('smite',8,'',thrower.uid);
check('single thrown item gets +4',D.smiteDamage271(c,thrower.uid)===4);
check('actual throwing consumes only its instance and effect',a.shoot(thrower.uid,{dataset:{netResolved:true,netShots:1,n:'hand1'}})===true&&!c.ge.some(g=>g.uid===thrower.uid)&&!effect('smite',thrower.uid)&&stack.qty===2);
check('gift rank lower/equal rejected; higher valid',!D.timedPowerChoice('warriorGift','block',1,c)&&D.timedPowerChoice('warriorGift','block',2,c));
check('initiative and background traits cannot be gifted',!D.timedPowerChoice('warriorGift','quick',4,c)&&!D.timedPowerChoice('warriorGift','levelHeaded',4,c)&&!D.warriorGiftEdges(4).some(e=>e.id==='ambidextrous'));
const rankBefore=c.xp;const basePar=D.dv(c).parry;pp=c.res.pp;castSelf('warriorGift',8,'improvedBlock');
check('actual gift costs four, one improved Block ignores prerequisite',c.res.pp===pp-4&&D.dv(c).parry===basePar+2&&D.hs(c,'improvedBlock')&&!c.ed.some(e=>e.id==='improvedBlock'));
castSelf('warriorGift',4,'martialArtist');check('new gift replaces previous one; no initiative gained',c.res.effects.filter(e=>e.powerId==='warriorGift').length===1&&!D.hs(c,'improvedBlock')&&D.hs(c,'martialArtist')&&D.dv(c).parry===basePar&&D.initEdges(c).length===0);
check('gift does not change permanent XP or purchase',c.xp===rankBefore&&!c.ed.some(e=>e.id==='martialArtist'));
c.ed.push({id:'block',count:1});const ownPar=D.dv(c).parry;castSelf('warriorGift',4,'block');check('already owned edge never doubles',D.dv(c).parry===ownPar&&D.ec(c,'block')===1);
castSelf('warriorGift',4,'firstStrike');check('reactive edge explicitly table adjudication',effect('warriorGift')?.desc.includes('за столом'));
c.res.effects=[];pp=c.res.pp;castSelf('darksight',4);check('absent calendar prevents actual spend',c.res.pp===pp&&!effect('darksight'));
check('clock initialized for visual effects',D.gameClockLocal(c,{type:'clockInit',day:1,time:'08:00'}));
D.S.tableScene={rev:1,name:'Тёмная сцена',light:-4,weather:'',surface:''};
const noD=D.sceneVision271(c).value;pp=c.res.pp;castSelf('darksight',4);
check('darksight costs one and halves exact scene darkness',noD===-4&&c.res.pp===pp-1&&D.sceneVision271(c).value===-2);
check('success −1→0, −2→−1, −6→−3',D.sceneVision271(c,'',-1).value===0&&D.sceneVision271(c,'',-2).value===-1&&D.sceneVision271(c,'',-6).value===-3);
check('vision applies only on explicit check',D.powerCheckBonus(c,'spellcasting',true)===D.powerCheckBonus(c,'spellcasting',false)-2);
c.cmb.arm1.mods.cover=-2;c.cmb.arm1.mods.manual=-1;let m=D.attackModel(c,c.cmb.arm1,undefined,undefined,{c:'melee',sk:'fighting'});
check('ordinary attack fallback uses night vision but retains cover/manual',m.parts.some(x=>x.n==='освещение'&&x.v===-2)&&m.parts.some(x=>x.n==='укрытие'&&x.v===-2)&&m.parts.some(x=>x.n==='ручной'&&x.v===-1));
c.race='elf';check('magical and racial choose best not double discount',D.sceneLight(c,-2,6,{nightMode:'distance',nightNear:5,nightFar:10}).value===-1);
castSelf('darksight',8);check('raise cancels darkness up to six; still no other modifiers removed',D.sceneVision271(c,'',-6).value===0&&D.attackModel(c,c.cmb.arm1,undefined,undefined,{c:'melee',sk:'fighting'}).parts.some(x=>x.n==='укрытие'&&x.v===-2));
const end=effect('darksight').gameTime.ends;
check('calendar timer 60 minutes and one upkeep',end===c.gameClock.elapsed+60&&effect('darksight').gameTime.cost===1);
D.save();const id=c.id;D.load();const loaded=D.get(id);check('F5 persists actual darksight calendar and raise',D.sceneVision271(loaded,'',-6).value===0&&loaded.res.effects.find(e=>e.powerId==='darksight').gameTime.ends===end);
const Q=boot(),QD=Q.D,q=hero(Q,'quota');q.pw.push({id:'smite'});q.ge=[item('dagger','qknife','hand1')];QD.save();let qp=q.res.pp;
Q.field('cp-wpn','qknife');Q.field('cp-self','',true);Q.field('cp-roll',8);Q.field('cp-final','',true);Q.fail(true);QD.act.castapply('smite',{dataset:{n:''}});
check('failed durable local activation rolls back PP and enchantment',QD.get('quota').res.pp===qp&&!QD.get('quota').res.effects.length);
Q.fail(false);const qh=QD.get('quota');qh.ge=[item('peacemaker','qgun','hand1',{mag:2,magMax:6}),item('medium','qammo','',{qty:1,left:10})];QD.ui.id=qh.id;Q.field('cp-wpn','qgun');QD.act.castapply('smite',{dataset:{n:''}});const cap=qh.ge[0].mag;QD.save();Q.fail(true);QD.act.reload('qgun');check('failed durable reload preserves original charge and enchantment',QD.get('quota').ge[0].mag===cap&&QD.smiteDamage271(QD.get('quota'),'qgun')===4);
console.log(count+' local b271 candidate checks passed');
