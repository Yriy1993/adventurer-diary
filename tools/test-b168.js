const fs=require('fs'),assert=require('assert/strict');
// Extract live functions for isolated logic/markup checks; not an end-to-end network test.
const path=require('path'),root=path.resolve(__dirname,'..');
const a=fs.readFileSync(path.join(root,'app6.js'),'utf8'),g=fs.readFileSync(path.join(root,'app5.js'),'utf8'),n=fs.readFileSync(path.join(root,'net.js'),'utf8');
function slice(s,start,end){let i=s.indexOf(start),j=s.indexOf(end,i+start.length);assert(i>=0&&j>i,start);return s.slice(i,j)}
const fragments=[
slice(a,'  function npcList','  /* b162:'),
slice(a,'  function allyEligible','  function allyPlayerOptions'),
slice(a,'  function battleRoomOf','  D.netBattleRoomId'),
slice(a,'  function battlePublicName','  D.netBattleRevealButton'),
slice(a,'  function battleOrder','  D.netAllyApply'),
slice(a,'  function npcAddToCombat','  A.netnpcadd'),
slice(a,'  function npcEligible','  A.netnpcfromhero'),
slice(a,'  function npcCopyCandidates','  var npcReuse'),
slice(g,'  D.gmCombatKind','  function netBattleCard'),
slice(g,'  D.gmGuestCard','  function gmCombat'),
slice(g,'  D.views.gm =','  /* ---------- сборка монстра'),
];
const D={S:{gm:{combat:[],turn:0},rooms:[],chars:[]},AT:[{id:'agility',n:'Ловкость'}],ui:{gmTab:'best'},views:{},cp:x=>JSON.parse(JSON.stringify(x)),uid:(()=>{let i=0;return()=>String(++i)})(),gmSameTurn:(a,b)=>a===b,cardLabel:()=>'',stateDef:()=>null,netIsGuest:()=>true,netGuestGmRoster:()=>'<div>party</div>',get(id){return this.S.chars.find(c=>c.id===id)}};
const esc=x=>String(x).replaceAll('<','&lt;').replaceAll('"','&quot;'),ic=()=>'',gccHas=()=>false,alignAllyTurn=()=>{},damageRows=r=>r.battleDamageRequests||[],damageSender=()=>true,gmCombat=()=>'<div>common</div>',gmBest=()=>'<div>best</div>',gmGen=()=>'<div>gen</div>',gmTables=()=>'<div>tables</div>';
const f=new Function('D','esc','ic','gccHas','alignAllyTurn','damageRows','damageSender','gmCombat','gmBest','gmGen','gmTables','var A={};\n'+fragments.join('\n')+'\nreturn {npcCopyCandidates,battlePublicName};');
const x=f(D,esc,ic,gccHas,alignAllyTurn,damageRows,damageSender,gmCombat,gmBest,gmGen,gmTables);
let count=0;function check(v,label){assert(v,label);count++;console.log('PASS',label);}
const r={id:'r',code:'r',players:[{did:'a',heroId:'h'},{did:'b',heroId:'j'}],battleVisible:true,npcs:[]};D.S.rooms=[r];
let foe={id:'secret1',name:'Secret Wolf',side:'foe',combatRoomId:'r',battleNameHidden:true,battleAlias:'Unknown',battleReveal:[{did:'a',keys:['name','par']}],par:6};
D.S.gm.combat=[foe];r.battleDamageRequests=[{did:'b',heroId:'j',target:foe.id,name:foe.name,status:'applied',damage:7,ap:0}];
let aa=D.netBattleSnapshot(r,'a'),bb=D.netBattleSnapshot(r,'b');
check(aa.order[0].name==='Secret Wolf'&&aa.order[0].stats.length===1,'per-recipient disclosure');
check(bb.order[0].name==='Unknown'&&!JSON.stringify(bb).includes('Secret Wolf'),'concealed name absent from guest snapshot and damage log');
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
check(n.includes("v.type==='allyJoin'&&SW.netAllyJoin")&&n.includes("['ally','allyJoin','damage','reveal']"),'host dispatch present');
check(aa.order[0].state.wo===0&&aa.order[0].state.sh===false,'public combat state');
let owned=D.netBattleSnapshot(r,'a').order.find(e=>e.owned);check(owned&&owned.stats.some(z=>z.value==='d6'),'own ally projected');
let otherView=D.netBattleSnapshot(r,'b').order.find(e=>e.id===owned.id);check(otherView&&!otherView.owned&&otherView.stats.length===0,'other ally stats private');
check(D.netBattleRevealApply(r,'b',{target:owned.id,heroId:'j',show:true})==='denied','foreign reveal denied');
check(D.netBattleRevealApply(r,'a',{target:owned.id,heroId:'h',show:true})==='applied','owner can share');
check(D.netBattleRevealApply(r,'a',{target:owned.id,heroId:'h',show:false})==='applied','owner can revoke');
console.log(count+' checks passed');
