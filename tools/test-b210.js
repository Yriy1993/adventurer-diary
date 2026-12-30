'use strict';
// b210: real app1, live calculation helpers and authoritative party module.
// Independent persistent fixture, deterministic simulated transport, no live MQTT.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8'),src=read('app7.js');
const clone=x=>JSON.parse(JSON.stringify(x));let checks=0;
function check(n,v){assert.ok(v,n);console.log('PASS '+n);checks++;}
function slice(a,b){let i=src.indexOf(a),j=src.indexOf(b,i+a.length);assert(i>=0&&j>i,a);return src.slice(i,j);}
const roomInfo={code:'TEST1234',roomId:'room1',masterDid:'GM',masterBuild:'210',name:'Кампания',rulesData:null};
function profile(store=new Map(),did='GM',role='host'){
 let fail=false,online=true,sends=[],toasts=[];const document={getElementById:()=>null,addEventListener(){},querySelector:()=>null,querySelectorAll:()=>[]};
 const ctx=vm.createContext({window:{},document,localStorage:{getItem:k=>store.get(k)??null,setItem(k,v){if(fail)throw Error('quota');store.set(k,v);}},console:{warn:console.warn,log:console.log},setTimeout:()=>1,clearTimeout(){},TextEncoder,TextDecoder});
 for(let i=1;i<=5;i++)vm.runInContext(read('data'+i+'.js'),ctx);
 vm.runInContext(read('app1.js'),ctx);const D=ctx.window.SW;
 D.tabs.bag={f:()=>'<div>личный</div>'};D.ic=()=>'';D.render=()=>{};D.mc=()=>{};D.mh=(t,b,f)=>[t,b,f].join('');D.modal=()=>{};D.toast=m=>toasts.push(m);D.SND={play(){}};
 // Load live calculation helpers used by party.js, with actual b190 catalogue.
 new Function('D',slice('  function unitW(it)', '  /* R12b: вещь лежит внутри')+slice('  D.carUsed = function','  /* R75-W2: причина')+slice('  function gravWeight','  /* подпись переноски')+slice('  D.netGearRows=function','  D.netGearTakeWhy=')+'D.sizeName=function(s){return s;};')(D);
 new Function('D',slice('  D.contFilter = function','  /* R69-W6: надетые контейнеры'))(D); D.GRAV_CAPS={m:10,l:6,xl:2};D.ZONES=[];D.findContainersFor=()=>[]; // explicit test adapter for profiles without equipped slot/container UI
 D.net={state:{room:'room1'},online:{state:{active:true,role,code:roomInfo.code,masterDid:'GM',sid:1},campaigns:()=>[roomInfo],selfDid:()=>did,partyConnected:()=>online,partySend(to,m){sends.push([to,clone(m)]);return Promise.resolve(true);},heroChanged(){}}};
 D.load();vm.runInContext(read('party.js'),ctx);
 return {D,store,sends,toasts,fail:x=>fail=x,online:x=>online=x};
}


const H=profile(),D=H.D,c=D.norm(D.mk());c.id='local210';c.locked=true;c.res.pp=10;D.S.chars=[c];D.ui.id=c.id;D.ui.v='editor';D.S.rules.setting.carryRules=false;
const C=()=>D.get('local210'),W=()=>C().gameClock,local=cmd=>D.gameClockLocal(C(),cmd),advance=n=>{let f=D.clockTest.forecast(W(),n,null,null,C());return local({type:'clockAdvance',expected:W().rev,delta:n,stamp:f?.stamp});};
check('explicit calendar rejects 24:00 and day zero',!local({type:'clockInit',day:1,time:'24:00'})&&!local({type:'clockInit',day:0,time:'12:00'}));
check('no automatic time before explicit start',!W()&&!D.gameClockTrack(C(),'darksight',0,true));
check('explicit day and time begins elapsed zero',local({type:'clockInit',day:2,time:'23:55'})&&W().elapsed===0&&D.clockTest.date(W())==='День 2 · 23:55:00');
check('parse only unambiguous >5 minute effects',D.clockTest.parseLong(D.pwr('disguise'),0).duration===10&&D.clockTest.parseLong(D.pwr('darksight'),0).duration===60&&!D.clockTest.parseLong(D.pwr('light'),0)&&!D.clockTest.parseLong(D.pwr('shapeChange'),0)&&!D.clockTest.parseLong({du:'5 мин'},0)&&!D.clockTest.parseLong({du:'3 (1/раунд)'},0));
check('raise maintenance period follows catalogue',D.clockTest.parseLong(D.pwr('envProtection'),1).period===120);
C().res.effects.push({id:'old',name:'Старый долгий',remain:0,dtxt:'1 час'},{id:'round',name:'Боевой',remain:3,maintain:1});
check('manual mark no activation cost or bonus',D.gameClockTrack(C(),'disguise',0,true)&&C().res.pp===10&&C().res.effects.find(e=>e.powerId==='disguise').gameTime.ends===10&&Object.keys(C().res.effects.find(e=>e.powerId==='disguise').bonuses).length===0);
let eid=C().res.effects.find(e=>e.powerId==='disguise').id;check('explicit extension has price and no elapsed advance',D.gameClockExtend(C(),eid)&&C().res.pp===9&&C().res.effects.find(e=>e.id===eid).gameTime.ends===20&&W().elapsed===0);
check('advance +5 rolls day boundary, no action and no resource changes',advance(5)&&W().elapsed===5&&D.clockTest.date(W())==='День 3 · 00:00:00'&&C().res.pp===9&&C().res.effects.find(e=>e.id==='round').remain===3);
let before=JSON.stringify(C().res.effects);check('edit calendar display only',local({type:'clockDisplay',expected:W().rev,day:9,time:'08:15'})&&W().elapsed===5&&JSON.stringify(C().res.effects)===before);
let f=D.clockTest.forecast(W(),15,null,null,C());check('forecast actual tagged effect only',f.expired.length===1&&f.expired[0].id===eid);
H.fail(true);check('failed storage advancement rolls back both clock and effect',!advance(15)&&W().elapsed===5&&C().res.effects.some(e=>e.id===eid));H.fail(false);
check('commit expires exact effect, old manual and round retained',advance(15)&&W().elapsed===20&&!C().res.effects.some(e=>e.id===eid)&&C().res.effects.length===2&&C().res.pp===9&&W().log.at(-1).known===1);
D.save();D.load();check('F5 no further elapsed or expiry',W().elapsed===20&&C().res.effects.length===2&&W().log.length===2);
check('stale rev/forecast rejected, no time drift',!local({type:'clockAdvance',expected:W().rev-1,delta:5,stamp:'bad'})&&W().elapsed===20);
roomInfo.rulesData={rules:clone(D.S.rules),states:{},sig:D.rulesSig()};
const r={id:'room1',name:'Кампания',rulesData:clone(roomInfo.rulesData),players:[{did:'P1',heroId:'h1',build:210,heroRights:{gear:true}},{did:'P2',heroId:'h2',build:210,heroRights:{gear:true}}]};D.S.rooms=[r];D.partyInit(r);
let count=0,R=()=>D.S.rooms[0],P=()=>R().party,SW=()=>P().clock,host=(type,o={})=>D.partyTest.hostCommand(R(),'@master',{id:'op'+(++count),type,...o}),guest=(did,hero,type,o={})=>D.partyTest.hostCommand(R(),did,{id:'op'+(++count),hero,type,...o});
check('guest cannot set calendar',!guest('P1','h1','clockInit',{day:1,time:'00:00'}).ok);
check('master initializes clock independent of party revision',host('clockInit',{day:1,time:'08:00'}).ok&&SW().elapsed===0&&SW().rev===0&&!SW().confirm&&SW().threshold===120);
function mkGuest(did,id){let p=profile(new Map(),did,'guest'),h=p.D.norm(p.D.mk());h.id=id;h.locked=true;h.res.pp=10;h.campaign={key:p.D.campaignKey(roomInfo),name:'Кампания',rev:1,data:clone(roomInfo.rulesData)};p.D.S.chars=[h];p.D.ui.id=id;p.D.save();return p;}
let g1=mkGuest('P1','h1'),g2=mkGuest('P2','h2');
function deliver(g,did){g.D.partyGuestMessage(roomInfo,clone(D.partyTest.view(R(),did,[],0)));}
function report(g,id){let h=g.D.get(id),w=g.D.clockTest.forHero(h);return g.D.clockTest.report(h,w);}
function syncReports(){deliver(g1,'P1');deliver(g2,'P2');D.clockTest.saveReport(R(),'P1',report(g1,'h1'));D.clockTest.saveReport(R(),'P2',report(g2,'h2'));}
syncReports();check('guest can track own definite timer from authoritative snapshot',g1.D.gameClockTrack(g1.D.get('h1'),'speakLanguage',0,true));syncReports();
let f2=D.clockTest.forecast(SW(),5,P(),R());check('ordinary advance default no approvals, no effects expire',host('clockAdvance',{expected:SW().rev,delta:5,stamp:f2.stamp}).ok&&SW().elapsed===5&&!SW().proposal);syncReports();
check('configure optional 120 minute confirmation',host('clockPrefs',{expected:SW().rev,confirm:true,threshold:120}).ok);syncReports();
function propose(n){let w=SW(),f=D.clockTest.forecast(w,n,P(),R());return host('clockAdvance',{expected:w.rev,delta:n,stamp:f.stamp});}
check('proposal at threshold changes no elapsed before votes',propose(120).ok&&SW().elapsed===5&&SW().proposal.required.length===2);
let q=SW().proposal.id;deliver(g1,'P1');deliver(g2,'P2');check('missing/offline second vote cannot be treated as consent',!host('clockCommit',{expected:SW().rev,proposal:q}).ok&&SW().elapsed===5);
let rr=report(g1,'h1');check('first yes, time unchanged',guest('P1','h1','clockVote',{expected:SW().rev,proposal:q,yes:true,report:rr}).ok&&SW().elapsed===5&&SW().proposal.votes.length===1);
deliver(g2,'P2');check('explicit refusal is not consent',guest('P2','h2','clockVote',{expected:SW().rev,proposal:q,yes:false,report:report(g2,'h2')}).ok&&!host('clockCommit',{expected:SW().rev,proposal:q}).ok);
deliver(g2,'P2');check('new effect changes forecast and invalidates proposal',g2.D.gameClockTrack(g2.D.get('h2'),'darksight',0,true)&&(D.clockTest.saveReport(R(),'P2',report(g2,'h2')),SW().proposal.invalid)&&SW().elapsed===5);
check('invalid proposal never executes; master cancels',!host('clockCommit',{expected:SW().rev,proposal:q}).ok&&host('clockCancel',{expected:SW().rev,proposal:q}).ok&&!SW().proposal);
syncReports();check('new proposal includes actual two expiring effects',propose(120).ok&&SW().proposal.known===2);q=SW().proposal.id;deliver(g1,'P1');check('first fresh vote accepted',guest('P1','h1','clockVote',{expected:SW().rev,proposal:q,yes:true,report:report(g1,'h1')}).ok);deliver(g2,'P2');check('second fresh vote accepted without time advance',guest('P2','h2','clockVote',{expected:SW().rev,proposal:q,yes:true,report:report(g2,'h2')}).ok&&SW().elapsed===5);
let cm={id:'sameClockCommit',type:'clockCommit',expected:SW().rev,proposal:q};let one=D.partyTest.hostCommand(R(),'@master',cm),two=D.partyTest.hostCommand(R(),'@master',cm);
check('same op executes once and advances exactly 120',one.ok&&two.ok&&SW().elapsed===125&&SW().log.length===2&&!SW().proposal);
check('stale report of an already expired timer cannot predict expiry again',D.clockTest.forecast(SW(),5,P(),R()).expired.length===0);
let view1=clone(D.partyTest.view(R(),'P1',[],0));check('public guest snapshot not leaking other effect names or forecast stamp',!JSON.stringify(view1.clock).includes('Ночное зрение')&&!view1.clock.last.expired);
deliver(g1,'P1');deliver(g2,'P2');deliver(g1,'P1');check('guest expiry applies once with unchanged PP',g1.D.get('h1').res.effects.length===0&&g2.D.get('h2').res.effects.length===0&&g1.D.get('h1').res.pp===10&&g2.D.get('h2').res.pp===10);
g1=profile(g1.store,'P1','guest');g1.D.ui.id='h1';deliver(g1,'P1');check('guest F5 no repeated expiry or time drift',g1.D.get('h1').gameClockSeen.elapsed===125&&g1.D.get('h1').res.effects.length===0);
D.save();D.load();check('master F5 preserves clock and journal',SW().elapsed===125&&SW().log.length===2&&SW().last.id==='sameClockCommit');
check('guest actual expiry journal is durable and exactly once',g1.D.get('h1').gameClockLog.filter(x=>x.kind==='apply'&&x.expired.length).length===1&&g1.D.get('h1').gameClockLog.find(x=>x.expired&&x.expired.length).expired[0].name==='Полиглот');
console.log(checks+' b210 clock checks passed');
