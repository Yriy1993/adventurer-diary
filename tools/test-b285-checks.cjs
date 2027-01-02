'use strict';
const assert=require('node:assert/strict');
const {boot,setupGM,setupPlayer,guestTransport,clone}=require('./cloud-game-vm.cjs');
const ids={master:{campaignId:'r285'}},actors=[{did:'P1',heroId:'h1'},{did:'P2',heroId:'h2'}];let H=setupGM(ids,actors,40),D=H.D;
const r=()=>D.S.rooms[0],p=()=>r().party,view=(did,ids=[])=>D.partyTest.view(r(),did,ids,0);
r().players.forEach(a=>a.build=285);D.save();
let i=0,n=0;const cmd=(type,fields={},did='@master',hero)=>D.partyTest.hostCommand(r(),did,{id:'check-'+(++i),type,expected:p().rev,...(hero?{hero}:{}),...fields});
function test(name,fn){assert.ok(fn(),name);console.log('PASS '+name);n++;}
function make(name){assert(cmd('geoCreate282',{name,kind282:'Место',parent282:'',hidden:false,explore:true}).ok);return p().locations.at(-1).id;}
function enter(site,did='P1',hero='h1'){return cmd('siteEnter',{site},did,hero);}
const site=make('Руины'),empty=make('Пустое место');
const hidden={id:'secret-check',name:'SECRET-TRAP',param:'notice',mod:-2,dc:7,free:null,hidden:true,after:'',when:'success'};
const later={id:'disarm',name:'Обезвредить',param:'lockpicking',mod:0,dc:4,free:2,hidden:false,after:hidden.id,when:'success'};
const open={id:'open',name:'Открыть',param:'attr:strength',mod:-1,dc:4,free:1,hidden:false,after:'',when:'success'};
test('configuration and guest authority',()=>!cmd('checkConfig285',{site,free:1,steps:[hidden]},'P1','h1').ok&&cmd('checkConfig285',{site,free:1,steps:[hidden,later,open]}).ok);
test('unknown/future dependency, hidden failure exposure and secret pricing rejected',()=>!cmd('checkConfig285',{site,free:1,steps:[later,hidden]}).ok&&!cmd('checkConfig285',{site,free:1,steps:[hidden,{...later,when:'failure'}]}).ok&&!cmd('checkConfig285',{site,free:1,steps:[{...hidden,free:2}]}).ok);
test('unknown skill rejected',()=>!cmd('checkConfig285',{site,free:1,steps:[{...hidden,param:'constructor'}]}).ok);
test('guest scoped neutral look at secret location and no secret in payload',()=>enter(site).ok&&enter(empty,'P2','h2').ok&&view('P1').checks285[0].actions.find(a=>a.id==='look').cost===0&&!JSON.stringify(view('P1')).includes('SECRET-TRAP')&&!JSON.stringify(view('P1')).includes('secret-check')&&!JSON.stringify(view('P1')).includes('disarm'));
test('neutral look same at empty place',()=>JSON.stringify(view('P1').checks285[0].actions[0])===JSON.stringify(view('P2').checks285[0].actions[0]));
test('forged secret check and unauthorized different site denied',()=>!cmd('checkTry285',{site,action:hidden.id,cost:0},'P1','h1').ok&&!cmd('checkTry285',{site:empty,action:'look',cost:0},'P1','h1').ok);
const g=setupPlayer(ids,actors[0],H),gd=g.H.D;g.r.masterBuild=285;guestTransport(g.H,g.r,actors[0]);gd.S.chars[0].res.ben=3;gd.save();
const gl=()=>gd.partyTest.local(g.r,false),gc=()=>gd.S.chars[0];
function queue(action){gd.partyGuestMessage(g.r,clone(view('P1')));assert(gd.partyTest.queue(g.r,gc(),{type:'checkTry285',site,action,expected:p().rev}));return clone(gl().out.at(-1).command);}
function deliver(c){const x=D.partyTest.hostCommand(r(),'P1',c);gd.partyGuestMessage(g.r,clone(view('P1',[c.id])));return x;}
function judge(a,success,step='',group=''){return cmd('checkJudge285',{site:a.site,attempt:a.id,roll:success?9:1,success,step,group});}
const stats=ben=>({v:1,locked:true,shaken:false,rank:0,xp:0,pace:6,parry:5,tough:5,armor:0,wounds:0,fatigue:0,bennies:ben,pp:0,ppMax:0,formWounds:0,attackPen:0,attrs:{agility:'d6',smarts:'d6',spirit:'d6',strength:'d6',vigor:'d6'}});
function proof(c,rev){let m=r().players[0];Object.assign(m,{heroStats:stats(c.benAfter),heroFullHave:rev,heroFullWanted:rev,heroAttackToken:'proof',attackToken:'proof'});c.heroRev=rev;D.save();return c;}
test('free attempt uses actual outbox, no debit, durable host receipt',()=>{let c=queue('look');assert.equal(gc().res.ben,3);let rr=deliver(c);assert(rr.ok,JSON.stringify(rr));let before=p().checkJournal285.length;assert(D.partyTest.hostCommand(r(),'P1',c).ok);return p().checkJournal285.length===before&&gl().out.length===0;});
test('second while pending denied and config locked',()=>!cmd('checkTry285',{site,action:'open',cost:0},'P1','h1').ok&&!cmd('checkConfig285',{site,free:2,steps:[]}).ok);
test('guest cannot judge',()=>!cmd('checkJudge285',{site,attempt:p().checkJournal285[0].id,roll:99,success:true},'P1','h1').ok);
test('unsuccessful secret and empty successful neutral result indistinguishable',()=>{assert(judge(p().checkJournal285[0],false,hidden.id).ok);assert(cmd('checkTry285',{site:empty,action:'look',cost:0},'P2','h2').ok);assert(judge(p().checkJournal285.at(-1),true).ok);return JSON.stringify(view('P1').checks285[0].actions[0])===JSON.stringify(view('P2').checks285[0].actions[0]);});
test('paid retry atomically deducted locally, F5 retains outbox, host confirms once',()=>{let c=proof(queue('look'),10);assert.equal(gc().res.ben,2);let fresh=boot(g.H.store);fresh.D.load();assert.equal(fresh.D.S.chars[0].res.ben,2);assert.equal(fresh.D.partyTest.local(g.r,false).out[0].command.id,c.id);let rr=deliver(c);assert(rr.ok,JSON.stringify(rr));assert(judge(p().checkJournal285.at(-1),false,hidden.id).ok);gd.partyGuestMessage(g.r,clone(view('P1',[c.id])));return gc().res.ben===2&&gl().out.length===0;});
test('stale retry refunds exactly once, no new attempt',()=>{let c=proof(queue('look'),11),cnt=p().checkJournal285.length;assert.equal(gc().res.ben,1);c.expected--;assert(!deliver(c).ok);gd.partyGuestMessage(g.r,clone(view('P1',[c.id])));return gc().res.ben===2&&p().checkJournal285.length===cnt&&gl().out.length===0;});
test('reusing paid proof in new command denied',()=>!cmd('checkTry285',{site,action:'look',cost:1,benBefore:3,benAfter:2,heroRev:10},'P1','h1').ok);
test('successful detection makes only conditional public step available',()=>{let c=proof(queue('look'),12);let rr=deliver(c);assert(rr.ok,JSON.stringify(rr));assert(judge(p().checkJournal285.at(-1),true,hidden.id).ok);let v=view('P1');return v.checks285[0].actions.some(x=>x.id==='disarm'&&x.cost===0)&&!view('P2').checks285[0].actions.some(x=>x.id==='disarm')&&!JSON.stringify(v).includes('SECRET-TRAP');});
test('public step has own free attempt count',()=>{let c=queue('disarm');assert.equal(c.cost,0);let rr=deliver(c);assert(rr.ok,JSON.stringify(rr));assert(judge(p().checkJournal285.at(-1),false).ok);return view('P1').checks285[0].actions.find(x=>x.id==='disarm').cost===0;});
test('no money, no new attempt for paid look',()=>{gc().res.ben=0;gd.save();gd.partyGuestMessage(g.r,clone(view('P1')));return !gd.partyTest.queue(g.r,gc(),{type:'checkTry285',site,action:'look',expected:p().rev})&&gl().out.length===0;});
test('host F5 retains private journal and decisions',()=>{H=boot(H.store);D=H.D;D.load();return p().checkJournal285.length===5&&view('P1').checks285[0].actions.some(x=>x.id==='disarm')&&!JSON.stringify(view('P2')).includes(hidden.id);});
test('GM editor has secret fields and journal; guest UI only public actions',()=>D.checkTest285.masterHtml(r(),p().locations.find(z=>z.id===site)).includes('SECRET-TRAP')&&!D.geoTest282.heroHtml({p:view('P1'),site,r:{masterBuild:285},c:gc(),ready:true}).includes('SECRET-TRAP'));
const trapSite=make('Ящик'),d=make('Клад');
test('setup public opening and selected private canonical loss',()=>{assert(cmd('checkConfig285',{site:trapSite,free:2,steps:[{...open,free:2}]}).ok);assert(cmd('geoLoot282',{site:trapSite,name:'Содержимое',item:'dagger',qty:1,hidden:true}).ok);return true;});
let lost=p().discovery282.find(g=>g.site===trapSite).bundles[0].root.uid;
const trap={enabled:true,repeat:false,trigger:'open',on:'success',disarm:'',detect:'',damageMode:'fixed',damage:7,dice:'2d6',ap:0,target:'opener',targets:[],save:'',saveDc:4,signal:'Секретный сигнал',template:'',loss:[lost]};
test('trap config GM only, no secret payload',()=>!cmd('trapConfig285',{site:trapSite,trap},'P1','h1').ok&&cmd('trapConfig285',{site:trapSite,trap}).ok&&enter(trapSite).ok&&!JSON.stringify(view('P1')).includes('Секретный сигнал'));
test('one-shot fixed damage queues existing addressed damage row, exact UID loss, duplicate judge denied',()=>{let m=r().players[0];m.heroRights={wo:true,sh:true};m.heroStats=stats(2);D.save();assert(cmd('checkTry285',{site:trapSite,action:'open',cost:0},'P1','h1').ok);
  let a=p().checkJournal285.at(-1),res=judge(a,true);assert(res.ok,JSON.stringify(res));let ev=p().trapEvents285[0];assert.equal(ev.loss[0].uid,lost);assert.equal(ev.damageStatus,'queued');assert(r().battleDamageRequests.some(x=>x.delivery?.did==='P1'&&x.damage===7&&x.peace249));assert(!judge(a,true).ok);assert.equal(p().discovery282.find(g=>g.site===trapSite).bundles.length,0);assert(cmd('checkTry285',{site:trapSite,action:'open',cost:0},'P1','h1').ok);assert(judge(p().checkJournal285.at(-1),true).ok);return p().trapEvents285.length===1&&r().battleDamageRequests.length===1;});
test('other player does not receive trap signal/loss/damage via party projection',()=>!JSON.stringify(view('P2')).includes(lost)&&!JSON.stringify(view('P2')).includes('Секретный сигнал'));
test('no combat created by trap damage, canonical addressed acknowledgement terminal once',()=>{let row=r().battleDamageRequests[0],wire={id:row.id,heroId:'h1',damage:row.damage,ap:row.ap,woundStamp257:row.delivery.woundStamp257};assert.equal(r().battleRound,undefined);assert.equal(gd.netBattleIncomingApply(g.r,wire),'applied');let snapshot=JSON.stringify(gc().res);assert.equal(gd.netBattleIncomingApply(g.r,wire),'applied');assert.equal(JSON.stringify(gc().res),snapshot);assert(D.netBattleDamageResult(r(),'P1',{id:row.id,heroId:'h1',result:'applied',penetrated:gd.netBattleIncomingPenetrated(g.r,wire)}));return !D.netBattleDamageResult(r(),'P1',{id:row.id,heroId:'h1',result:'applied',penetrated:true});});
console.log(n+' b285 checks passed');
