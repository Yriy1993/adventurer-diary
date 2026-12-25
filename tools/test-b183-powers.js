const fs=require('fs'),assert=require('node:assert/strict'),path=require('path');
const a=fs.readFileSync(path.join(__dirname,'../app7.js'),'utf8');
function slice(start,end){let i=a.indexOf(start),j=a.indexOf(end,i+start.length);assert(i>=0&&j>i,start);return a.slice(i,j);}
const edges={block:{id:'block',n:'Блок',c:'Боевые',r:1,fx:{parry:1}},improvedBlock:{id:'improvedBlock',n:'Улучшенный блок',c:'Боевые',r:2,fx:{parry:1}},other:{id:'other',n:'Другая',c:'Общие',r:0}};
let seq=0,hero={locked:true,ed:[],at:{strength:12},atB:{strength:0},sk:{fighting:6},res:{effects:[]}};
const D={ed:id=>edges[id],ec:(c,id)=>c.ed.filter(x=>x.id===id).length,fxSum:(c,k)=>c.ed.reduce((n,x)=>n+(edges[x.id]?.fx?.[k]||0),0),sv:(c,id)=>c.sk[id]||0,atEff:(c,id)=>c.at[id]+(c.atB[id]||0),invSk:(c,id)=>D.sv(c,id),AT:[{id:'strength',n:'Сила'}],allSkillIds:()=>['fighting'],skName:(_,id)=>id,nd:v=>v<12?v+2:v+1,pd:v=>v>12?v-1:v-2,pwr:id=>({id,n:id,du:'3 (1/раунд)',d:'effect'}),uid:()=>String(++seq)};
const f=new Function('D','function parseDur(){return 3;}function durLong(){return false;}function parseMaint(){return 1;}function durText(){return "";}'+slice('  function timedEffects','  /* T4:')+slice('  function bonuses(pid, r)','  /* RUN 57:')+slice('  function pushBuff','  /* RUN 46: «Применить»')+'return pushBuff;');
const push=f(D);let count=0;function check(n,v){assert.ok(v,n);console.log('PASS '+n);count++;}
function noGift(){hero.res.effects=[];hero.ed=[];}
check('caster rank must be higher than edge rank',!D.timedPowerChoice('warriorGift','block',1,hero)&&D.timedPowerChoice('warriorGift','block',2,hero));
check('non-combat edge refused',!D.timedPowerChoice('warriorGift','other',4,hero));
check('gift affects normal edge lookup and derived modifiers',!!push(hero,'warriorGift',0,null,'block')&&D.ec(hero,'block')===1&&D.fxSum(hero,'parry')===1&&hero.ed.length===0);
hero.ed=[{id:'block'}];check('owned edge not doubled',D.ec(hero,'block')===1&&D.fxSum(hero,'parry')===1);
hero.res.effects=[];check('expiry preserves purchased edge',D.ec(hero,'block')===1);
noGift();push(hero,'warriorGift',0,null,'improvedBlock');check('improved Block works without prerequisite',D.fxSum(hero,'parry')===2);
noGift();push(hero,'boostLower',1,null,'boost:at:strength');check('above d12 encoded in actual attribute',D.atEff(hero,'strength')===14&&hero.at.strength===12);
push(hero,'boostLower',0,null,'lower:at:strength');check('stacked effects remain independent',D.atEff(hero,'strength')===13&&hero.res.effects.length===2);
push(hero,'boostLower',1,null,'lower:sk:fighting');check('lower skill floors at d4',D.sv(hero,'fighting')===4&&hero.sk.fighting===6);
check('temporary skill does not change purchase cost',D.invSk(hero,'fighting')===6);
hero.res.effects=[];check('expiry restores unmodified values',D.atEff(hero,'strength')===12&&D.sv(hero,'fighting')===6);
check('remote effect finite, no recipient upkeep',D.netApplyTimedPower(hero,'warriorGift',4,'block')&&hero.res.effects[0].remain===3&&hero.res.effects[0].maintain===0&&hero.res.effects[0].by==='remote');
check('unknown target skill refused',!D.netApplyTimedPower(hero,'boostLower',4,'boost:sk:unknown'));
console.log(count+' timed power checks passed');
