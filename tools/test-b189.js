'use strict';
// Regression for the retired joint-power UI and the preserved gang-up and
// campaign paths. Real app1/app6 modules + live app7 closures; no browser/MQTT.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const json=x=>JSON.parse(JSON.stringify(x));let count=0;
function check(msg,v){assert.ok(v,msg);console.log('PASS '+msg);count++;}
const store=new Map(),fields={};let html='',rendered=0;
const document={getElementById:id=>fields[id]||null,addEventListener(){},querySelector:()=>null,querySelectorAll:()=>[]};
function boot(){
  const ctx=vm.createContext({window:{},document,localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)},console,setTimeout:()=>1,clearTimeout(){},TextEncoder,TextDecoder,btoa,atob});
  for(let n=1;n<=5;n++)vm.runInContext(read('data'+n+'.js'),ctx);
  vm.runInContext(read('app1.js'),ctx);const D=ctx.window.SW;
  Object.assign(D,{ic:()=>'',fld:(n,h)=>'<label>'+n+'</label>'+h,SND:{play(){}},toast(){},mc(){},render(){rendered++;},modal(s){html=s;},mh:(t,b,f)=>'<h1>'+D.esc(t)+'</h1>'+b+f,net:{state:{room:'r',tab:'rooms'},online:{state:{active:false},battleChanged(){},campaignChanged(){}}}});
  vm.runInContext(read('app6.js'),ctx);
  return D;
}
const src=read('app7.js');function slice(a,b){const i=src.indexOf(a),j=src.indexOf(b,i+a.length);assert(i>=0&&j>i,a);return src.slice(i,j);}
// b188 fingerprints were generated from the same real catalogue + app1 at 07c2ea2.
let D=boot();check('empty local rules preserve b188 fingerprint',D.rulesSig()==='24xpth6jso7');
D.S.rules.attrPts=7;D.S.rules.jointpw=['armor','bolt'];const sig=D.rulesSig();
check('nonempty legacy power list preserves b188 fingerprint',sig==='7ntpvs6zbl');
let hero=D.norm(D.mk());hero.name='QA';hero.locked=true;hero.rulesSig=sig;hero.pw=[];hero.res.pp=6;
hero.cmb.arm1={type:'melee',mods:{},gang:0,gangpw:'armor',tnBase:6};hero.cmb.arm2={type:'melee',mods:{},gang:0,tnBase:6};hero.cmb.actHand=0;hero.cmb.mn='gang';hero.cmb.manPhase='active';hero.cmb.plan={attacks:1,left:1};hero.combat={active:true,round:2,actions:0,log:[]};
D.S.chars=[hero];const r={roomId:'r',masterDid:'GM',name:'Кампания',rulesRev:4,rulesHave:4,rulesData:{rules:json(D.S.rules),states:{},sig}};
check('old unbound hero remains eligible for old campaign',D.campaignHeroEligible(hero,r));
check('old campaign snapshot binds without rewriting fingerprint',D.bindCampaignHero(hero,r)&&hero.campaign.data.sig===sig);
D.S.rooms=[{id:'r',name:r.name,code:'TEST1234',players:[],npcs:[],rulesData:json(r.rulesData),rulesRev:4,battleAutomation:{damage:false,hits:true,effects:true}}];
D.S.rules.setting.carryRules=true;D.S.rules.sp.carryRules={mult:4};D.save();
D=boot();assert.equal(D.load(),true);hero=D.S.chars[0];D.ui.id=hero.id;D.ui.v='rules';
check('legacy list, selected power and manual support survive reload',hero.cmb.arm1.gangpw==='armor'&&hero.cmb.arm1.gang===0&&D.S.rules.jointpw.join(',')==='armor,bolt'&&D.rulesFor(hero).jointpw.join(',')==='armor,bolt');
check('old campaign hero stays linked and keeps old fingerprint',D.campaignHero(r)===hero&&hero.rulesSig===sig&&D.heroMatches(hero,r.rulesData.sig));
const beforeQr=json(D.S.rooms),incoming=json(D.S.rules);incoming.jointpw=['armor','bolt'];incoming.attrPts=8;
D.qrApply(Buffer.from(JSON.stringify({t:'rules',d:{rules:incoming,states:{}}}),'utf8').toString('base64url'));
check('legacy QR rules import updates local rules only and preserves old values',D.S.rules.attrPts===8&&D.S.rules.jointpw.join(',')==='armor,bolt'&&JSON.stringify(D.S.rooms)===JSON.stringify(beforeQr)&&hero.rulesSig===sig);
check('local rules remain distinct from the campaign snapshot',D.S.rules.setting.carryRules===true&&!D.rulesFor(hero).setting.carryRules&&D.S.rooms[0].rulesData.sig===sig);
const local=D.views.rules();
check('local settings UI names its scope and contains no joint-power field',local.includes('Локальные правила стола')&&local.includes('Изменения не обновляют правила существующих кампаний')&&!local.includes('jointpw')&&!local.includes('Силы для совместного использования'));
check('local rules UI uses local enabled status and parameter',/data-k="carryRules" checked/.test(local)&&/data-s="carryRules" data-k="mult" value="4"/.test(local));
D.act.netcampaignrules('r');
check('master campaign panel explains snapshot scope and retains automation',html.includes('Снимок правил этой кампании')&&html.includes('Обновить из локальных правил')&&html.includes('id="net-auto-effects"')&&html.includes('id="net-damage-mode"'));
const netSrc=read('app6.js'), guestRules=new Function('D','esc',netSrc.slice(netSrc.indexOf('  function netRulesSummary(data)'),netSrc.indexOf('  function netCampaignRow(code)'))+netSrc.slice(netSrc.indexOf('  function netGuestRulesHtml(r)'),netSrc.indexOf('  function netGuestParty(r)'))+'return netGuestRulesHtml;')(D,D.esc);
check('guest receives only a labeled campaign snapshot',guestRules(r).includes('Снимок от мастера для этой кампании')&&guestRules(r).includes(sig)&&!guestRules(r).includes('data-a="netrulescapture"'));
// Load the exact live helper, calculation, and handler, not dead overrides.
D.effectBonuses=()=>({});D.hmMods=()=>[];D.stateAtkMods=()=>[]; // neutral fixture; full combat tested in browser-b203
const support=new Function('D','ic','var A=D.act;'+slice('  function armOf(c)', '  /* ---------- заморозка действий')+slice('  function armSum(arm)', '  D.freezeSnap =')+src.slice(src.lastIndexOf('  function manRule(c, w, type, mm)'),src.lastIndexOf('  function manVal(mm, c)'))+slice('  A.gang = function (id, t)', '  A.cmbx =')+'return supportAlliesHtml;')(D,D.ic);
// manRule occurs twice in the source; only the last definition is active.
D.ui.v='editor';hero.cmb.actHand=0;hero.cmb.mn='gang';hero.cmb.manPhase='active';
const arm1=hero.cmb.arm1,arm2=hero.cmb.arm2;let localHtml=support({...hero,campaign:null},arm1);
check('local hero without powers sees both support buttons',localHtml.includes('Ручная поддержка')&&(localHtml.match(/data-a="gang"/g)||[]).length===2&&!localHtml.includes('netallyopen'));
check('support section retains layout ID and hides obsolete selector/action',localHtml.includes('data-layout-id="combat-allies"')&&!localHtml.includes('gangpw')&&D.gangPowers===undefined&&D.act.gangpw===undefined);
html=support(hero,arm1);check('bound hero sees separate modern ally and initiative controls',html.includes('Кампания:')&&html.includes('data-a="netallyopen"')&&html.includes('data-a="netbattleopen"')&&html.includes('Ручная поддержка'));
D.armOf(hero).type='melee';const tn=D.tnArm(hero,arm1),pp=hero.res.pp,actions=hero.combat.actions,plan=hero.cmb.plan.left;
for(let i=0;i<6;i++)D.act.gang('',{dataset:{n:'1'}});
check('manual support is capped at four and applies to melee difficulty',arm1.gang===4&&hero.cmb.gang===4&&D.tnArm(hero,arm1)===tn-4);
check('manual support consumes neither power points nor actions',hero.res.pp===pp&&hero.combat.actions===actions&&hero.cmb.plan.left===plan);
hero.cmb.actHand=1;D.act.gang('',{dataset:{n:'1'}});
check('active hand maintains independent support counter',arm1.gang===4&&arm2.gang===1&&hero.cmb.gang===1);
for(let i=0;i<3;i++)D.act.gang('',{dataset:{n:'-1'}});check('manual support floor is zero',arm2.gang===0);
hero.cmb.actHand=0;hero.cmb.mn='';check('support does not grant bonus without gang-up maneuver',D.tnArm(hero,arm1)===tn);
check('no legacy runtime selectors, dispatcher or calculation remain',!/jointpw|gangPowers|gangpw/.test(src)&&!read('app6.js').includes('data-c="jointpw"'));
console.log(count+' b189 regression checks passed');
