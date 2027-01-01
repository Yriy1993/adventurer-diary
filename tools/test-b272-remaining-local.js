'use strict';
// Entire production JS loaded in a deterministic VM, no browser/no external transport.
// Inputs/confirmation are explicit fixtures; this tests real handlers and state, not CSS.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.resolve(__dirname,'..'),clone=x=>JSON.parse(JSON.stringify(x));
let count=0;function check(msg,v){assert.ok(v,msg);count++;console.log('PASS '+msg);}
function boot(store=new Map()){
  let fail=false;const fields={},messages=[],modals=[],window={addEventListener(){},location:{href:'http://localhost/index.html',origin:'http://localhost'},SW_BUILD:'272'};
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
c.pw.push({id:'light'},{id:'damageField'},{id:'shapeChange'});c.xp=100;c.res.pp=100;
function castPower(pid,mode='',roll=4,held=false,opp=''){
 H.field('cp-special-mode239',mode);H.field('cp-special-units239',1);H.field('cp-roll',roll);H.field('cp-final','',true);H.field('cp-self','',true);H.field('cp-light-held272','',held);H.field('cp-light-resist272',opp);a.castapply(pid,{dataset:{n:''}});
}
let pp=c.res.pp;castPower('light','light');
check('light without calendar does not debit',c.res.pp===pp&&!D.lightAreasFor272(c).length);
check('clock enabled',D.gameClockLocal(c,{type:'clockInit',day:1,time:'08:00'}));
castPower('light','light',8);
let light=c.res.effects.find(e=>e.lightMode272==='light');
check('actual light: 2 PP and thirty minute timer',c.res.pp===pp-2&&light?.gameTime?.ends===c.gameClock.elapsed+30);
castPower('light','dark',4);
let dark=c.res.effects.find(e=>e.lightMode272==='dark');
check('actual separate darkness: 2 PP and 3 rounds',c.res.pp===pp-4&&(dark?.remain===3||dark?.gameTime?.seconds===18)&&D.lightAreasFor272(c).length===2);
let areas=D.lightAreasFor272(c);
check('light neutralizes darkness and dark is minus six',D.lightSelection272(areas,[light.id],-4).value===0&&D.lightSelection272(areas,[dark.id],0).value===-6);
check('no selected area retains scene',D.lightSelection272(areas,[],-4).value===-4);
check('conflict and unknown ids rejected',D.lightSelection272(areas,[light.id,dark.id],-4).invalid&&D.lightSelection272(areas,['absent'],-4).invalid);
pp=c.res.pp;castPower('light','dark',4,true,4);
check('opposed tie spends 2 PP without new area',c.res.pp===pp-2&&D.lightAreasFor272(c).length===2);
castPower('light','dark',8,true,4);
check('opposed win produces independent area',D.lightAreasFor272(c).length===3);
check('UI shows areas and no scene rewrite',D.lightFields272('case',areas).includes('Свет')&&D.lightFields272('case',areas).includes('Тьма'));
pp=c.res.pp;castPower('damageField','',4);
check('actual field costs four PP and normal dice',c.res.pp===pp-4&&D.damageFieldLevel272(c)===6);
check('normal fist and touch formula',D.fieldUnarmed272(c).dmg.includes('2d6')&&D.fieldUnarmed272(c,true).dmg==='2d6');
castPower('damageField','',8);
check('raised field dice',D.damageFieldLevel272(c)===8&&D.fieldUnarmed272(c,true).dmg==='2d8');
check('touch has explicit plus two',D.attackModel(c,c.cmb.arm1,undefined,undefined,D.fieldUnarmed272(c,true)).parts.some(x=>x.n==='Касание полем'&&x.v===2));
c.ge=[{id:'dagger',uid:'frozen-item',qty:1,slot:'hand1'}]; c.res.wo=1;
const original=clone(c.ge),opt=D.transformOpts().find(x=>x.m.atk?.length);
check('available existing form',!!opt&&D.formAllowed272(opt.m,D.rankOf(c.xp)));
pp=c.res.pp;a.transformDo('shapeChange',opt.id,{outcome:'success',roll:4});
let fm=D.formOf(c);
check('existing form choice, home cost and equipment unchanged',fm?.mid===opt.id&&c.res.pp===pp-D.transformCost(c)&&JSON.stringify(c.ge)===JSON.stringify(original)&&c.res.wo===1);
let w=D.formAttackDef272(c,0);
check('natural weapon is real form attack',w?.formId272===fm.id&&w.dmg===fm.stats.atk[0].dmg&&!D.formAttackDef272(c,999));

check('actual natural attack physical action',a.formAttack272('0',{dataset:{netResolved:true,formId272:fm.id}})===true&&D.formAttackLabel272(c,w).includes('d'));
const frozen=clone(c.ge);check('forged frozen melee attempt denied',!a.strike('frozen-item',{dataset:{netResolved:true,n:'hand1'}})&&JSON.stringify(c.ge)===JSON.stringify(frozen));
D.formHit(c,fm,{hit:true,wounds:1,shaken:false},true);
check('separate wounds and goods',fm.wounds===1&&c.res.wo===1&&JSON.stringify(c.ge)===JSON.stringify(original));
D.save();D.load();const loaded=D.get(c.id);
check('F5 preserves area, field and independent form wounds',D.lightAreasFor272(loaded).length===3&&D.damageFieldLevel272(loaded)===8&&D.formOf(loaded)?.wounds===1&&loaded.res.wo===1);

const Q=boot(),QD=Q.D,q=hero(Q,'expiry');q.pw.push({id:'light'},{id:'damageField'});q.res.pp=25;
QD.gameClockLocal(q,{type:'clockInit',day:1,time:'08:00'});
Q.field('cp-special-mode239','dark');Q.field('cp-special-units239',1);Q.field('cp-roll',4);Q.field('cp-final','',true);Q.field('cp-self','',true);
QD.act.castapply('light',{dataset:{n:''}});QD.act.castapply('damageField',{dataset:{n:''}});
check('default normal lighting has no legacy personal penalty',QD.sceneFallbackLight271(q,{mods:{light:-6}})===0);
let wclock=q.gameClock,forecast=QD.clockTest.forecast(wclock,1,null,null,q);
check('advance existing clock retires expired darkness and field',QD.gameClockLocal(q,{type:'clockAdvance',expected:wclock.rev,delta:1,stamp:forecast.stamp})&&!QD.lightAreasFor272(q).length&&!QD.damageFieldLevel272(q));
check('expired areas absent in compact checkboxes',QD.lightFields272('expiry',QD.lightAreasFor272(q))==='');
console.log(count+' local b272 checks passed');
