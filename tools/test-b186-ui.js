'use strict';
// Regression for b185's cross-IIFE ReferenceError and campaign-settings navigation.
// Runs real module closures with a minimal form/document adapter; not a browser test.
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('node:vm'),path=require('path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
let count=0;function check(msg,v){assert.ok(v,msg);console.log('PASS '+msg);count++;}
const fields={},document={addEventListener(){},getElementById:id=>fields[id]||null,querySelector:()=>null,querySelectorAll:()=>[]};
let html='',saved=0,snapshotPush=0,seq=0,toasts=[],stored='';
const esc=v=>String(v??'').replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const edge={id:'block',n:'Блок',c:'Боевые',r:1,fx:{parry:1}};
const powers={
 warriorGift:{id:'warriorGift',n:'Дар воина',cat:'support',ppN:4,du:'3 (1/раунд)',d:'Дар'},
 boostLower:{id:'boostLower',n:'Усилить параметр',cat:'support',ppN:2,du:'3 (1/раунд)',d:'Усиление'},
 armor:{id:'armor',n:'Доспех',cat:'support',ppN:2,du:'3 (1/раунд)',d:'Броня'},
 summonAlly:{id:'summonAlly',n:'Призыв',cat:'summon',ppN:3,du:'3 (1/раунд)',d:'Призыв'}
};
const hero={id:'h',locked:true,xp:40,ed:[],pw:Object.keys(powers).map(id=>({id})),at:{strength:6},atB:{},sk:{fighting:6},res:{pp:20,effects:[]},combat:{active:false,log:[],actions:0},cmb:{},states:[],ge:[],summoned:[]};
const room={id:'r',name:'Тестовая кампания',online:false,code:'TEST1234',players:[],npcs:[],rulesData:{rules:{attrPts:5,skillPts:15,funds:500,maxHind:4,setting:{}},sig:'test'},rulesRev:1};
const D={act:{},tabs:{cmb:{}},views:{},ui:{v:'home'},S:{chars:[],rooms:[room],gm:{combat:[]}},ZONES:[],esc,ic:()=>'',cl:()=>'',cp:x=>JSON.parse(JSON.stringify(x)),
  ed:id=>id==='block'?edge:null,EDGES:()=>[edge],ec:()=>0,fxSum:()=>0,sv:(c,id)=>c.sk[id]||0,atEff:(c,id)=>c.at[id],invSk:()=>0,nd:v=>v+2,pd:v=>v-2,AT:[{id:'strength',n:'Сила'}],allSkillIds:()=>['fighting'],skName:(_,id)=>id,rankOf:()=>2,pwr:id=>powers[id],
  cur:()=>hero,powerSource:()=>({sk:'fighting'}),arcane:()=>({sk:'fighting'}),rollParamLabel:()=> 'Драка (d6)',rollFormula:(_,s)=>s,uid:()=>String(++seq),setOn:()=>false,injHealCheck(){},touch(){},render(){},toast:m=>toasts.push(m),SND:{play(){}},
  mh:(title,body,foot)=>'<h1>'+esc(title)+'</h1>'+body+foot,modal(s){html=s;},mc(){html='';},fld:(label,content)=>'<label>'+esc(label)+'</label>'+content,
  inp:(id,value)=>'<input id="'+id+'" value="'+esc(value)+'">',sel:(id,opts)=>'<select id="'+id+'">'+opts.map(([k,v])=>'<option value="'+esc(k)+'">'+esc(v)+'</option>').join('')+'</select>',
  val:id=>fields[id]?.value??'',numv:id=>Number(fields[id]?.value||0),save(){saved++;stored=JSON.stringify(D.S);},load(){},profileName:()=> 'Мастер',SETTING:[],net:{state:{room:'r',tab:'rooms'},online:{state:{active:false},battleChanged(){snapshotPush++;},fmt:s=>s,newCode:()=>"ABCDEF12",norm:s=>s}},get:()=>null};
const sandbox={window:{SW:D},document,localStorage:{getItem:()=>null,setItem(){}},console,setTimeout:fn=>{fn();return 0;},clearTimeout,TextEncoder,TextDecoder};
vm.createContext(sandbox);
const source=read('app7.js');
function moduleBetween(start,end){const i=source.indexOf(start),j=source.indexOf(end,i+start.length);assert(i>=0&&j>i);vm.runInContext(source.slice(i,j),sandbox,{filename:'app7.js'});}
moduleBetween('/* patch2:', '/* patch3:'); // real first closure with helper definitions
moduleBetween('/* patch5:', '/* patch6:'); // real later closure containing both UI actions
D.dv=()=>({pen:0,loadPen:0});D.powerAttrId=()=>'';D.skAttr=()=> 'agility';D.sgn=n=>n>=0?'+'+n:String(n); // neutral derived stats for isolated modal fixture
D.castModal('warriorGift','');
check('normal cast modal opens across IIFE boundaries',html.includes('id="cp-choice"')&&html.includes('Блок'));
fields['cp-choice']={value:''};fields['cp-roll']={value:'4'};fields['cp-self']={checked:true};
D.act.castapply('warriorGift',{dataset:{}});
check('missing choice neither spends points nor applies effect',hero.res.pp===20&&hero.res.effects.length===0&&toasts.at(-1).includes('Выберите'));
fields['cp-choice'].value='block';D.act.castapply('warriorGift',{dataset:{}});
check('gift applies and spends exactly four PP',hero.res.pp===16&&hero.res.effects[0].edgeId==='block'&&D.ec(hero,'block')===1);
D.castModal('boostLower','');check('boost/lower cast picker lists attribute and skill',html.includes('boost:at:strength')&&html.includes('lower:sk:fighting'));
fields['cp-choice'].value='boost:at:strength';fields['cp-roll'].value='8';D.act.castapply('boostLower',{dataset:{}});
check('boost cast with raise applies two steps',hero.res.pp===14&&D.atEff(hero,'strength')===10);
D.buffModal('warriorGift');check('manual gift modal opens',html.includes('id="bf-choice"'));
fields['bf-choice']={value:'block'};fields['bf-raise']={value:'0'};D.act.buffapply('warriorGift');
check('manual gift applies without PP cost',hero.res.pp===14&&hero.res.effects.some(x=>x.edgeId==='block'));
D.buffModal('boostLower');fields['bf-choice'].value='lower:sk:fighting';D.act.buffapply('boostLower');
check('manual boost/lower updates skill without PP spending',hero.res.pp===14&&D.sv(hero,'fighting')===4);
D.castModal('armor','');check('ordinary power opens without unnecessary choice',html.includes('Доспех')&&!html.includes('cp-choice'));
fields['cp-roll'].value='4';D.act.castapply('armor',{dataset:{}});
check('ordinary power still applies',hero.res.pp===12&&hero.res.effects.some(x=>x.powerId==='armor'));
D.castModal('summonAlly','');check('summoning power still opens',html.includes('Призыв')&&!html.includes('cp-choice'));
let routed=false;D.act.summon=()=>{routed=true;};D.act.castapply('summonAlly',{dataset:{}});
check('successful summon still uses its existing route',routed&&hero.res.pp===12);
// b187: read the actual immutable game database; no fixed-rank or single-edge fixture.
const realContext={window:{}};vm.createContext(realContext);
vm.runInContext(read('data1.js'),realContext,{filename:'data1.js'});
const real=realContext.window.SW;D.RK=real.RK;D.rankOf=real.rankOf;D.EDGES=()=>real.EG;D.ed=id=>real.EG.find(e=>e.id===id);
const rankCounts=[0,8,18,20,20],xpByRank=[0,20,40,60,80],combatEdges=real.EG.filter(e=>e.c==='Боевые');
function optionState(markup,id){const option=markup.match(new RegExp('<option value="'+id+'"([^>]*)>'));return option?option[1].includes('disabled')?'locked':'allowed':'absent';}
for(const [rank,xp] of xpByRank.entries()){
  hero.xp=xp;D.castModal('warriorGift','');
  check('real catalogue: '+real.RK[rank]+' has '+rankCounts[rank]+' selectable combat edges',D.warriorGiftEdges(rank).length===rankCounts[rank]&&html.includes('Доступно черт: '+rankCounts[rank]+' из '+combatEdges.length)&&combatEdges.every(e=>optionState(html,e.id)===(e.r<rank?'allowed':'locked')));
  check('real catalogue: master and local eligibility match dropdown at '+real.RK[rank],combatEdges.every(e=>!!D.timedPowerChoice('warriorGift',e.id,rank,hero)===(e.r<rank))&&real.EG.filter(e=>e.c!=='Боевые').every(e=>optionState(html,e.id)==='absent'&&!D.timedPowerChoice('warriorGift',e.id,rank,hero)));
}
hero.xp=0;hero.res.effects=[];hero.res.pp=20;D.castModal('warriorGift','');
check('Novice sees required rank and disabled Apply, not an unexplained empty list',html.includes('Закалённый (20 опыта)')&&html.includes('Нет доступных черт')&&/data-a="castapply"[^>]* disabled>/.test(html));
fields['cp-choice'].value='firstStrike';fields['cp-roll'].value='4';D.act.castapply('warriorGift',{dataset:{}});
check('forged novice cast cannot spend PP or acquire edge',hero.res.pp===20&&hero.res.effects.length===0);
hero.xp=20;D.castModal('warriorGift','');
check('Seasoned can pick novice edge but not seasoned edge',optionState(html,'firstStrike')==='allowed'&&optionState(html,'block')==='locked'&&!/data-a="castapply"[^>]* disabled>/.test(html));
fields['cp-choice'].value='block';D.act.castapply('warriorGift',{dataset:{}});
check('forged higher-rank selection rejected without PP spending',hero.res.pp===20&&hero.res.effects.length===0);
fields['cp-choice'].value='firstStrike';D.act.castapply('warriorGift',{dataset:{}});
check('real available combat edge applies despite unfulfilled ordinary prerequisites',hero.res.pp===16&&D.ec(hero,'firstStrike')===1&&hero.ed.length===0);
hero.xp=0;D.buffModal('warriorGift');
check('manual received gift is unrestricted by recipient rank',combatEdges.every(e=>optionState(html,e.id)==='allowed')&&html.includes('ранг проверяется у заклинателя'));
fields['bf-choice'].value='block';D.act.buffapply('warriorGift');
check('Novice recipient can receive higher-rank edge from eligible caster',hero.res.pp===16&&D.ec(hero,'block')===1);
hero.res.effects=[];check('expiry preserves base sheet',D.ec(hero,'block')===0&&hero.ed.length===0);
// Full app6 module, not extracted settings functions.
vm.runInContext(read('app6.js'),sandbox,{filename:'app6.js'});
D.netModal();
check('main campaign panel offers rules before any combat',html.includes('data-section="rules"'));
D.act.netcampaignrules('r');
check('campaign rules form before any combat',html.includes('Правила кампании')&&html.includes('net-auto-damage')&&html.includes('net-auto-hits')&&html.includes('net-auto-effects')&&html.includes('net-damage-mode'));
check('old damage section contains no duplicate settings button',!html.includes('data-a="netdamagemode"')&&(html.match(/id="net-damage-mode"/g)||[]).length===1);
check('legacy defaults rendered as enabled',(html.match(/id="net-auto-[^"]+" checked/g)||[]).length===3);
fields['net-damage-mode']={value:'auto'};fields['net-auto-damage']={checked:false};fields['net-auto-hits']={checked:false};fields['net-auto-effects']={checked:true};
D.act.netdamagemodeok('r');
check('save persists settings and notifies snapshot pipeline',saved>0&&snapshotPush>0&&room.battleDamageMode==='auto'&&room.battleAutomation.damage===false&&room.battleAutomation.hits===false&&room.battleAutomation.effects===true);
check('room rules snapshot unaffected',room.rulesRev===1&&room.rulesData.sig==='test');
check('settings serialized in campaign record',JSON.parse(stored).rooms[0].battleAutomation.effects===true&&JSON.parse(stored).rooms[0].battleAutomation.damage===false);
D.act.netcampaignrules('r');check('reopen reflects saved settings',html.includes('id="net-auto-damage">')&&html.includes('id="net-auto-effects" checked')&&html.includes('value="auto" selected'));
check('GM roster has direct rules entry',D.netGmRosterHtml().includes('data-a="netcampaignrules"'));
D.act.netcampaignrules('r');check('GM shortcut renders same common form',html.includes('Правила кампании · Тестовая кампания')&&html.includes('net-auto-effects'));
const other={...room,id:'other',name:'Другая кампания',battleAutomation:undefined,battleDamageMode:undefined};D.S.rooms.push(other);D.act.netcampaignrules('other');check('other campaign starts with independent defaults',(html.match(/id="net-auto-[^"]+" checked/g)||[]).length===3);
D.S.rules={attrPts:6,skillPts:15,funds:500,maxHind:4,setting:{}};D.S.states={};D.rulesSig=()=> 'new';D.confirmBox=(_,__,ok)=>ok();D.act.netrulescapture('r');
check('table snapshot refresh preserves automation',room.rulesData.sig==='new'&&room.battleDamageMode==='auto'&&room.battleAutomation.damage===false&&room.battleAutomation.effects===true);
D.net.online.state={active:true,role:'guest'};fields['net-auto-damage'].checked=true;D.act.netdamagemodeok('r');
check('guest cannot change host campaign rules',room.battleAutomation.damage===false);
console.log(count+' module UI checks passed');
