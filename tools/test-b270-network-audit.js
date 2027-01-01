'use strict';
// Entire production JS loaded in a deterministic VM, no browser/no external transport.
// Inputs/confirmation are explicit fixtures; this tests real handlers and state, not CSS.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.resolve(__dirname,'..'),clone=x=>JSON.parse(JSON.stringify(x));
let count=0;function check(msg,v){assert.ok(v,msg);count++;console.log('PASS '+msg);}
function boot(store=new Map()){
  const fields={},messages=[],modals=[],window={addEventListener(){},location:{href:'http://localhost/index.html',origin:'http://localhost'},SW_BUILD:'269'};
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
const K=boot(),M=K.D;
function stats(size=0){return {v:1,locked:true,shaken:false,rank:1,xp:20,pace:6,parry:5,tough:6,armor:0,size,wounds:0,fatigue:0,bennies:3,pp:30,ppMax:30,formWounds:0,attackPen:0,attrs:{agility:'d6',smarts:'d6',spirit:'d6',strength:'d8',vigor:'d8'}};}
function player(did,id,size){return {did,heroId:id,heroName:id,build:269,heroStats:stats(size),heroRights:{wo:true,sh:true,fa:true,pp:true},heroFullHave:1,heroFullWanted:1,heroAttackToken:'',attackToken:''};}
const room={id:'host-room',code:'GROW269',name:'test',players:[player('sender','source',0),player('target','receiver',0),player('other','other',0)],npcs:[],battleDamageMode:'auto',battleVisible:true,battleEpoch:'grow-epoch'};
M.S.rooms.push(room);M.partyInit(room);
const send=(id,mode,units,extra={})=>{
 let note=choice(mode,units),target='peace-p:target:receiver';
 return {id,heroId:'source',powerId:'growthShrink',epoch:room.battleEpoch||room.battleEndedEpoch||null,round:0,rev:0,roll:8,target,calc:'raw204',heroRev:1,plan236:{variant:note,cost:2*units},note,targets:[{id:target,damage:0,ap:0}],...extra};
};

// These are diagnostic assertions about the unchanged b269 architecture,
// not successful tests of b270 online maintenance.
const packet=send('audit-op','grow',1),p=room.players[0];
check('existing host validates and queues the cast',M.netBattlePowerBatch(room,'sender',packet)==='queued');
const row=room.battleDamageRequests[0];
K.field('growth-willing269','',true);M.act.growthApprove269(row.id,{dataset:{room:room.id}});
check('host records operation, caster and target once',row.did==='sender'&&row.heroId==='source'&&row.attackId===packet.id&&row.delivery.did==='target');
const incoming=M.netBattleSnapshot(room,'target').incoming.find(x=>x.id===row.id);
check('target payload is effect application, not lifecycle: no caster or group identity',incoming&&!('caster' in incoming)&&!('heroId' in incoming&&incoming.heroId==='source')&&!('attackId' in incoming)&&!('remain' in incoming));
const guest=boot(),G=guest.D,h=hero(guest,'receiver'),gr={code:room.code,roomId:room.id,masterDid:'GM'};
h.campaign={key:G.campaignKey(gr)};const pp=h.res.pp;
check('guest receives effect with unchanged recipient PP',G.netBattleIncomingApply(gr,incoming)==='applied'&&h.res.pp===pp&&h.res.effects.length===1);
const effect=h.res.effects[0];
check('guest creates independent effect ID; no stable relation to host row',effect.id!==row.id&&effect.by==='remote'&&effect.maintain===0&&!JSON.stringify(effect).includes(packet.id));
check('host final receipt deletes target delivery after applying',M.netBattleDamageResult(room,'target',{id:row.id,heroId:'receiver',result:'applied'})&&row.status==='applied'&&!row.delivery);
const sc=M.netBattleSnapshot(room,'sender');
check('caster snapshot only has recent result with no effect ID, no lifecycle',Array.isArray(sc.myDamage)&&sc.myDamage.every(x=>!Object.hasOwn(x,'id')&&!Object.hasOwn(x,'remain')&&!Object.hasOwn(x,'maintain')));
check('host cannot debit guest caster through existing cast apply, PP snapshot unchanged',p.heroStats.pp===30);
let confirm;G.confirmBox=(_,__,yes)=>confirm=yes;G.act.effextend(effect.id);confirm();
check('target manual extension changes local duration without host or caster update',effect.remain===4&&h.res.pp===pp&&row.status==='applied'&&p.heroStats.pp===30);
const savedId=row.id;
room.battleDamageRequests.push(...Array.from({length:201},(_,i)=>({id:'recent-'+i,did:'other',heroId:'other',status:'applied',at:10+i})));
check('history compaction may evict applied cast while target effect still lives',M.netBattlePowerBatch(room,'sender',send('audit-op-2','grow',1))==='queued'&&!room.battleDamageRequests.some(x=>x.id===savedId)&&h.res.effects.includes(effect));
const per=M.netBattleSnapshot(room,'other');
check('unrelated actor has no targeted effect payload',!per.incoming.some(x=>x.id===savedId));
console.log(count+' evidence checks: pre-existing network architecture, no b270 online coverage');
