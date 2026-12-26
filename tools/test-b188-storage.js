'use strict';
// Real state normalization, storage, generator and combat migration closures;
// the document and localStorage adapters are not a browser or a live broker.
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const json=x=>JSON.parse(JSON.stringify(x));
let count=0;function check(msg,v){assert.ok(v,msg);console.log('PASS '+msg);count++;}
const eq=(a,b)=>{assert.deepEqual(json(a),json(b));return true;};
const store=new Map(),fields={},warnings=[],timers=new Map();
let serial=0,writes=0,fail=false;
function boot(withMigrations=true){
  const localStorage={getItem:k=>store.get(k)??null,setItem(k,v){if(fail)throw Error('quota');writes++;store.set(k,v);}};
  const document={getElementById:id=>fields[id]||null,addEventListener(){},querySelector:()=>null,querySelectorAll:()=>[]};
  const ctx=vm.createContext({window:{},document,localStorage,console:{warn:(...x)=>warnings.push(x),log:console.log},setTimeout:f=>{timers.set(++serial,f);return serial;},clearTimeout:id=>timers.delete(id)});
  function run(src,file){vm.runInContext(src,ctx,{filename:file});}
  for(let i=1;i<=5;i++)run(read('data'+i+'.js'),'data'+i+'.js');
  run(read('app1.js'),'app1.js');const D=ctx.window.SW;
  D.GEAR_CATS=[];D.modal=()=>{};D.ic=()=>'';D.fld=(n,h)=>'<label>'+n+'</label>'+h;D.render=()=>{};D.toast=()=>{};D.SND={play(){}};D.val=id=>fields[id]?.value??'';
  const ui=read('app2.js'),a=ui.indexOf('  var UIC_KEY='),b=ui.indexOf('  function keepNav(',a);run('(function(D){var cp=D.cp,esc=D.esc;'+ui.slice(a,b)+'})(window.SW);','app2 compact state');
  run(read('app5.js'),'app5.js');
  const loaded=D.load(); // same ordering as production
  if(withMigrations){
    D.tabs.cmb={};
    const src=read('app7.js');
    for(const [a,b] of [['/* patch2:', '/* patch3:'],['/* patch5:', '/* patch6:']]){
      const i=src.indexOf(a),j=src.indexOf(b,i+a.length);assert(i>=0&&j>i);
      run(src.slice(i,j),'app7.js');
    }
  }
  return {D,loaded};
}
let {D}=boot();
const hero=D.norm(D.mk());hero.name='Тест';hero.states=['stunned','prone'];
hero.combat={active:true,round:4,actions:3,log:Array.from({length:6},(_,i)=>({t:i,txt:'Действие '+i})),memoOpen:true,mnOpen:true};
hero.res.log=[{t:7,txt:'Урон из сети'},...hero.combat.log.slice(0,5)];
hero.stTimers={stunned:2,prone:1};
Object.assign(hero.cmb,{handPower:{hand1:'bolt',hand2:null},quickPowers:['bolt','armor'],handMode:'both',handUsed:'hand2',activePreset:0,
  plan:{attacks:3,left:0,frozen:true,frozenVal:{a1:'5',a2:'7'},blocked:true,grant:1},
  arm1:{type:'ranged',mods:{cover:-2,range:-2},gang:0,frozenVal:null,tnBase:4},arm2:{type:'melee',mods:{size:2},gang:1,frozenVal:null,tnBase:6,gangpw:'armor'},
  extraActions:2,manRound:3,manPhase:'lingering',lingeringMn:'defend',lastDefense:5,actHand:1,showExtraSegs:true,turnDone:true,standUpFlag:true,
  dmgU:0,dmgAP:0,dmgT:7,dmgArm:2,battleLog:[{t:1,type:'turn',text:'Начало'},{t:2,type:'attack',text:'Атака'}]});
hero.res.pp=5;hero.res.effects=[{id:'e',powerId:'armor',name:'Доспех',remain:2,maintain:1,raises:0,shots:0,wpn:'',bonuses:{arm:2}}];
hero.netCombatSync={epoch:'room:epoch',fighter:'p',serial:7};
D.S.chars=[hero];D.S.rules.jointpw=['armor','bolt'];const sig=D.rulesSig();
hero.campaign={key:'room',name:'Кампания',rev:1,data:{rules:json(D.S.rules),states:{},sig}};
D.S.rooms=[{id:'room',name:'Кампания',rulesData:json(hero.campaign.data)}];
D.S.gm.gen={};for(const k of ['type','role','size','spec']) D.genPick(k,1,'7',true);
check('quick generator keeps selected size card and builds a monster',D.S.gm.gen.size.idx===1&&D.genBuild().size===0);
D.gmDraftInput('gn-name','Незавершённое имя');
D.S.gm.full={at:{agility:8,smarts:6,spirit:6,strength:10,vigor:8},par:6,tgh:7,arm:1,pace:5,size:2,t:'beast',ge:[],edges:[],pws:[],tr:[],sk:[],atk:[]};
D.gmDraftInput('gf-n','Черновик');D.gmDraftInput('gf-sk','Драка:8, ');D.gmDraftInput('gf-atk','Коготь|fighting|');D.gmDraftInput('gfsp','Особенность');
const expect=json(D.S),before=writes;fields.sv={};fields.nsave={};
check('save returns success and commits before returning',D.save()===true&&writes===before+1&&JSON.parse(store.get(D.KEY)).chars[0].cmb.plan.left===0);
check('success indicator is immediate',fields.sv.textContent.includes('сохранено')&&D.ui.saved>0);
store.set('sw.powersFilter.v1',JSON.stringify({[hero.id]:['stale']}));
({D}=boot());let h=D.S.chars[0];
check('active fight round, action count, six log entries and UI flags survive F5',eq(h.combat,expect.chars[0].combat));
check('action budget including zero, blocked and frozen plan survives',eq(h.cmb.plan,expect.chars[0].cmb.plan));
check('per-hand counters, hand choice, powers and presets survive',eq(h.cmb.arm1,expect.chars[0].cmb.arm1)&&eq(h.cmb.arm2,expect.chars[0].cmb.arm2)&&eq(h.cmb.handPower,expect.chars[0].cmb.handPower)&&eq(h.cmb.quickPowers,expect.chars[0].cmb.quickPowers)&&h.cmb.activePreset===0&&h.cmb.handUsed==='hand2'&&h.cmb.handMode==='both');
check('timer and turn state survive',eq(h.stTimers,expect.chars[0].stTimers)&&h.cmb.turnDone&&h.cmb.standUpFlag&&h.cmb.manPhase==='lingering'&&h.cmb.lingeringMn==='defend'&&h.cmb.lastDefense===5);
check('damage input zero and selected hand survive',h.cmb.dmgU===0&&h.cmb.dmgAP===0&&h.cmb.dmgT===7&&h.cmb.actHand===1);
check('combat log and active power duration survive',eq(h.cmb.battleLog,expect.chars[0].cmb.battleLog)&&eq(h.res.log,expect.chars[0].res.log)&&eq(h.res.effects,expect.chars[0].res.effects)&&h.res.pp===5);
check('network serial and campaign room survive',eq(h.netCombatSync,expect.chars[0].netCombatSync)&&eq(D.S.rooms,expect.rooms));
// Exercise the real network snapshot reconciliation after a reload; spy only
// on the expensive combat callbacks to detect an erroneous restart/tick.
const networkSource=read('app6.js'),snapStart=networkSource.indexOf('  D.netCombatSnapshot=function'),snapEnd=networkSource.indexOf('  D.netCombatControlHtml=',snapStart);
assert(snapStart>=0&&snapEnd>snapStart);
vm.runInNewContext(networkSource.slice(snapStart,snapEnd),{D});
let begins=0,ticks=0;D.combatBegin=()=>{begins++;};D.combatTick=()=>{ticks++;};
const r={roomId:'room',masterDid:'master'};h.campaign.key=D.campaignKey(r);
const snap={battleEpoch:'room:epoch',round:{phase:'active',number:4},order:[{id:'p',owned:true,kind:'pc',turnSerial:7,cardValue:null}]};
check('same network snapshot after F5 does not restart combat or replay a turn',D.netCombatSnapshot(r,snap)===false&&begins===0&&ticks===0&&h.combat.actions===3&&h.cmb.plan.left===0);
snap.order[0].turnSerial=8;
check('next confirmed network turn advances once',D.netCombatSnapshot(r,snap)===true&&begins===0&&ticks===1&&h.netCombatSync.serial===8&&D.netCombatSnapshot(r,snap)===false&&ticks===1);
check('joint powers and table signature survive',eq(D.S.rules.jointpw,['armor','bolt'])&&D.rulesSig()===sig);
check('independent campaign rules preserve joint powers and signature',eq(D.rulesFor(h).jointpw,['armor','bolt'])&&h.campaign.data.sig===sig);
check('quick generator restores card, name and can be completed',eq(D.S.gm.gen,expect.gm.gen)&&D.genBuild().n==='Незавершённое имя');
check('full generator restores raw text including incomplete and trailing separators',eq(D.S.gm.full,expect.gm.full));
D.ui.gmTab='gen';D.ui.genTab='full';const markup=D.views.gm();
check('full draft UI displays persisted text and input bindings',markup.includes('value="Драка:8, "')&&markup.includes('value="Коготь|fighting|"')&&markup.includes('data-i="gf-n"'));
D.ui.genTab='quick';check('quick draft UI renders selected card and name',D.views.gm().includes('value="Незавершённое имя"'));
D.gmDraftInput('gn-name','');D.gmDraftInput('gf-atk','');
({D}=boot());check('clearing draft fields persists empty strings',D.S.gm.gen.name===''&&D.S.gm.full.atkDraft==='');
D.S.gm.gen.size=0;D.save();({D}=boot());
check('old numeric quick size is recovered',D.S.gm.gen.size.idx===1&&D.genBuild().size===0);
D.act.greset();D.act.gfreset();({D}=boot());check('explicit clear restores null drafts',D.S.gm.gen===null&&D.S.gm.full===null);
h=D.S.chars[0];h.money=123;D.touch(h);h.money=456;D.touch(h);
const latest=store.get(D.KEY),writeCount=writes;for(const [id,f] of [...timers]){timers.delete(id);f();}
check('delayed UI callbacks never write an old snapshot',writes===writeCount&&store.get(D.KEY)===latest);
fail=true;h.money=999;check('storage failure not reported as saved',D.save()===false&&fields.sv.textContent.includes('не сохранено')&&D.ui.saved===0&&warnings.length>0&&store.get(D.KEY)===latest);fail=false;
({D}=boot());check('fresh boot reads last committed edit',D.S.chars[0].money===456);
const legacy=json(D.S);delete legacy.chars[0].combat;delete legacy.chars[0].stTimers;legacy.chars[0].cmb={wpn:'none'};legacy.chars[0].pw=[{id:'bolt',trap:''}];legacy.chars[0].campaign=null;delete legacy.rules.jointpw;delete legacy.gm.gen;delete legacy.gm.full;
store.delete('sw.powersFilter.v1');store.set(D.KEY,JSON.stringify(legacy));({D}=boot());h=D.S.chars[0];
check('older hero defaults and migrations remain intact',!h.combat.active&&h.combat.round===0&&eq(h.stTimers,{})&&eq(h.cmb.quickPowers,['bolt'])&&h.cmb.plan.left===0&&h.cmb.handMode==='one');
check('older rules get empty list without changing fingerprint',eq(D.S.rules.jointpw,[])&&D.rulesSig()===(()=>{delete D.S.rules.jointpw;return D.rulesSig();})());
store.set('sw.powersFilter.v1',JSON.stringify({[h.id]:['armor']}));({D}=boot());
check('legacy quick-powers mirror is used only when main field is absent',eq(D.S.chars[0].cmb.quickPowers,['armor']));
const bad=json(legacy);bad.chars[0].combat={active:true,round:-3,actions:'bad',log:[null,{txt:'OK'}]};bad.chars[0].cmb={plan:{left:'bad'},arm1:{mods:{range:-2,cover:'bad'}},quickPowers:[null,'bolt']};bad.rules.jointpw={bad:true};bad.gm.full={at:null,ge:{},sk:[null]};bad.gm.gen={size:{idx:999},role:{idx:1,data:null}};
store.set(D.KEY,JSON.stringify(bad));({D}=boot());h=D.S.chars[0];
check('malformed new fields normalize without dropping character or draft',h.combat.round===0&&h.combat.actions===0&&h.combat.log.length===1&&h.cmb.plan.left===0&&h.cmb.arm1.mods.range===-2&&eq(h.cmb.quickPowers,['bolt'])&&eq(D.S.rules.jointpw,[])&&D.S.gm.full.at.strength===6&&D.S.gm.gen.role.data.par===4);
console.log(count+' storage checks passed');
