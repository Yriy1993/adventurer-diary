'use strict';
// Run separately from the autonomous VM checks. Uses real Chromium and app boot,
// a local HTTP server, seeded campaign fixtures, no external broker.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),types={'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.svg':'image/svg+xml'};
let count=0;function check(msg,v){assert.ok(v,msg);console.log('PASS '+msg);count++;}
const server=http.createServer((req,res)=>{let file=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');fs.createReadStream(file).pipe(res);});
(async()=>{let browser;
 try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port+'/index.html';
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 let context=await browser.newContext({viewport:{width:360,height:800},isMobile:true,hasTouch:true,deviceScaleFactor:1});
 await context.route('**/*',r=>r.request().url().startsWith(url.split('/index.html')[0])?r.continue():r.abort());
 let page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(url);await page.waitForFunction(()=>window.SW&&SW.partyTest);

 await page.evaluate(()=>{
 let D=SW,c=D.norm(D.mk());c.id='b203';c.name='Контроль';c.locked=true;c.at.strength=6;D.S.chars=[c];D.ui.id=c.id;D.ui.v='editor';D.ui.tab='cmb';
 c.ge=[];D.combatBegin(c,true);c.cmb.atks=3;c.cmb.plan.attacks=3;c.cmb.plan.left=3;c.cmb.arm1.tnBase=7;c.cmb.arm1.type='ranged';c.cmb.arm1.mods={cover:-1,range:-2};D.touch(c);D.act.open(c.id);
 });
 let conditions=[[0,0,false,14],[1,0,false,15],[2,0,false,16],[3,0,false,17],[0,1,false,15],[0,0,true,12],[1,0,true,13],[1,1,true,14]];
 let fails=0;function observe(msg,v){console.log((v?'PASS ':'FAIL ')+msg);if(v)count++;else fails++;}
 for(const [wo,fa,j,tn] of conditions){
  let actual=await page.evaluate(([wo,fa,j])=>{let c=SW.cur();c.res.wo=wo;c.res.fa=fa;c.res.card=j?{j:true}:null;SW.touch(c);SW.render(true);return SW.tnArm(c,c.cmb.arm1);},[wo,fa,j]);
  observe('TN '+wo+'/'+fa+'/'+j+' expected '+tn+' got '+actual,actual===tn);
 }
 await page.evaluate(()=>{let c=SW.cur();c.cmb.extraActions=2;SW.touch(c);SW.render(true);});
 observe('legacy extraActions ignored and UI absent',await page.evaluate(()=>SW.actionPenalty(SW.cur())===-4&&!document.querySelector('[data-a="extraact"]')));
 const plan=page.locator('[data-layout-id="combat-actions"]');
 await plan.locator('[data-a="atks"][data-n="-1"]').click();
 observe('actual plan button declares two actions',await page.evaluate(()=>SW.cur().cmb.atks===2&&SW.actionPenalty(SW.cur())===-2));
 await plan.locator('[data-a="atks"][data-n="1"]').click();
 observe('actual plan button declares three actions',await page.evaluate(()=>SW.cur().cmb.plan.left===3&&SW.actionPenalty(SW.cur())===-4));
 await page.evaluate(()=>{let c=SW.cur();c.ge=[{uid:'kit',id:'dagger',slot:'belt',qty:1}];c.presets[0]={n:'Контрольный набор',items:[{uid:'kit',slot:'hand1'}]};SW.touch(c);SW.render(true);});
 await page.locator('[data-a="presetuse"][data-n="0"]').click();
 observe('actual weapon set swap spends one slot, not a second penalty',await page.evaluate(()=>{let c=SW.cur();return c.cmb.sw&&c.cmb.plan.left===2&&SW.actionPenalty(c)===-4&&c.ge[0].slot==='hand1';}));

 await page.reload();await page.waitForFunction(()=>window.SW&&SW.partyTest&&SW.get('b203'));
 observe('F5 restores wounds, fatigue, Joker and inert extra',await page.evaluate(()=>{let c=SW.get('b203');return c.res.wo===1&&c.res.fa===1&&c.res.card.j&&c.cmb.extraActions===2&&SW.actionPenalty(c)===-4;}));
 await page.evaluate(()=>{SW.ui.tab='cmb';SW.act.open('b203');});
 await page.locator('[data-a="combatendturn"]').click();
 observe('new local round clears joker',await page.evaluate(()=>SW.cur().res.card===null));
 observe('new round retains conditions and returns declared actions',await page.evaluate(()=>{let c=SW.cur();return c.res.wo===1&&c.res.fa===1&&c.cmb.plan.left===3;}));
 await page.waitForFunction(()=>document.querySelector('[data-dock-btn="combat-memo"]')?.classList.contains('card-needed'));
 observe('new round highlights memo',true);
 await page.reload();await page.waitForFunction(()=>window.SW&&SW.partyTest&&SW.get('b203'));
 observe('F5 before selecting card preserves null and conditions',await page.evaluate(()=>{let c=SW.get('b203');return c.res.card===null&&c.res.wo===1&&c.res.fa===1&&c.combat.round===2;}));
 await page.evaluate(()=>{let c=SW.get('b203');c.ge=[{uid:'d',id:'dagger',slot:'hand1',qty:1},{uid:'d2',id:'dagger',slot:'hand2',qty:1}];c.res.wo=0;c.res.fa=0;c.cmb.atks=2;c.cmb.arm1={type:'melee',tnBase:4,mods:{}};c.cmb.arm2={type:'melee',tnBase:4,mods:{}};c.cmb.handMode='one';SW.ui.tab='cmb';SW.act.open(c.id);});
 await page.locator('[data-a="handmode"][data-m="both"]').click();
 observe('both hands mode actual UI no duplicated MAP',await page.evaluate(()=>{let c=SW.cur();return SW.tnArm(c,c.cmb.arm1)===6&&SW.tnArm(c,c.cmb.arm2)===8;}));
 await page.locator('[data-a="strike"][data-id="d"]').click();
 observe('first physical action consumes one planned slot and leaves penalty',await page.evaluate(()=>{let c=SW.cur();return c.cmb.plan.left===1&&SW.actionPenalty(c)===-2;}));
 await page.locator('[data-a="strike"][data-id="d2"]').click();
 observe('second hand consumes its own slot without additional penalty',await page.evaluate(()=>{let c=SW.cur();return c.cmb.plan.left===0&&SW.actionPenalty(c)===-2&&c.ge.length===2;}));
 // Confirm the reproduced dock problem does not occur during synchronous and next-frame rendering.
 const counterDock=page.locator('[data-dock-btn="combat-counters"]');await counterDock.click();
 await page.locator('[data-a="cmbx"]').click();
 const manual=page.locator('[data-c="cmbmod"][data-k="manual"]');await manual.fill('2');await manual.press('Tab');
 observe('manual circumstance modifier applies only to selected hand',await page.evaluate(()=>{let c=SW.cur();return SW.tnArm(c,c.cmb.arm1)===4&&SW.tnArm(c,c.cmb.arm2)===8;}));
 await manual.fill('0');await manual.press('Tab');
 await page.locator('[data-a="cmbx"]').click();
 const raw=page.locator('[data-c="tnroll"]');await raw.fill('5');
 observe('local raw input correctly reports miss',await page.locator('[data-tn-result]').textContent().then(x=>x==='Промах'));
 await raw.fill('10');observe('local raw input reports one raise',await page.locator('[data-tn-result]').textContent().then(x=>x.includes('1 подъём')));
 const base=page.locator('[data-c="tnbase"]');await base.focus();
 const frames=await page.evaluate(async()=>{
  let panel=document.querySelector('#swDockPanel .swdock-pb');panel.scrollTop=100;
  const capture=()=>({y:window.scrollY,h:document.documentElement.scrollHeight,panelScroll:panel.scrollTop,focus:document.activeElement?.dataset?.c,expanded:document.querySelector('[data-dock-btn="combat-counters"]').getAttribute('aria-expanded'),inView:!!document.querySelector('#view [data-layout-id="combat-counters"]')});
  let frames=[capture()];for(let i=0;i<5;i++){SW.render(true);frames.push(capture());await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));frames.push(capture());}return frames;
 });
 observe('dock same height/focus/open state and scroll during five soft renders',frames.every(x=>x.h===frames[0].h&&x.y===frames[0].y&&x.panelScroll===frames[0].panelScroll&&x.focus==='tnbase'&&x.expanded==='true'&&!x.inView));
 await counterDock.click();
 for(let width of [320,360,390,430,1280]){
  await page.setViewportSize({width,height:800});await page.evaluate(()=>SW.render(true));
  observe('combat width '+width,await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1&&Array.from(document.querySelectorAll('.hcard')).every(e=>e.scrollWidth<=e.clientWidth+1)));
 }
 await page.setViewportSize({width:360,height:800});

 await page.evaluate(()=>{
 let D=SW,c=D.cur(),api=D.net.online,rule={rules:D.cp(D.S.rules),states:{},sig:D.rulesSig()},r={code:'GUEST203',roomId:'room203',masterDid:'GM203',master:'Мастер',masterBuild:'203',name:'Тест',rulesRev:1,rulesHave:1,rulesData:rule,roster:[]};
 c.rulesSig=rule.sig;D.bindCampaignHero(c,r);Object.assign(api.state,{role:'guest',active:true,code:r.code,masterDid:r.masterDid});
 api.campaigns=()=>[r];api.battleRequest=()=>true;api.battleCanCommand=()=>true;
 window.s203={published:true,battleEpoch:'room203:epoch',round:{number:1,phase:'active',rev:1},canDamage:true,order:[{id:'P',name:c.name,owned:true,kind:'pc',side:'hero',active:true,cardValue:{j:true},turnSerial:1,state:{wo:1,fa:1,sh:false}},{id:'E',name:'Цель',kind:'foe',side:'foe',targetable:true,targetSize:0,targetParry:4,state:{wo:0,fa:0,sh:false}}],allies:[]};
 api.battleView=()=>({fresh:true,data:window.s203});window.cmd203=[];api.battleCommand=v=>{cmd203.push(v);return true;};D.ui.tab='cmb';D.act.open(c.id);
 c.res.card={j:true};c.res.wo=1;c.res.fa=1;c.cmb.atks=3;c.cmb.arm1.mods={cover:-1,range:-2};c.cmb.arm1.type='ranged';c.cmb.extraActions=0;
 c.ge=[{uid:'laser',id:'laserPistol',slot:'hand1',qty:1,mag:24,magMax:24}];c.cmb.handMode='one';c.combat.actions=0;c.cmb.plan.frozen=false;D.syncActionBudget(c,true);D.touch(c);D.render(true);
 });
 await page.waitForFunction(()=>document.querySelector('[data-dock-btn="combat-counters"]'));
 await page.locator('[data-dock-btn="combat-counters"]').click();
 const dmgInput=page.locator('[data-c="dcu"]');await dmgInput.focus();
 let netFrame=await page.evaluate(async()=>{let panel=document.querySelector('#swDockPanel .swdock-pb');panel.scrollTop=70;let before={scroll:panel.scrollTop,y:window.scrollY};SW.render(true);await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));return before.scroll===panel.scrollTop&&before.y===window.scrollY&&document.activeElement?.dataset?.c==='dcu';});
 observe('network combat soft render keeps counter focus and scroll',netFrame);
 await page.locator('[data-dock-btn="combat-counters"]').click();
 await page.locator('[data-a="shoot"][data-id="laser"]').click();
 await page.locator('[data-net-shot="0"]').selectOption('E');
 for(const [roll,label] of [[10,'промах'],[11,'попадание'],[14,'попадание'],[15,'1 подъём'],[19,'2 подъём'],[23,'3 подъём']]){
  await page.locator('#net-roll-0').fill(String(roll));let txt=await page.locator('[data-net-shot-tn="0"]').textContent();observe('roll '+roll+' '+txt,txt.includes('Сложность 11')&&txt.includes(label));
 }
 await page.locator('#net-roll-0').fill('10');await page.locator('#net-hit-0').fill('8');
 observe('damage preview includes Joker once',await page.locator('[data-net-shot-damage="0"]').textContent().then(x=>x.includes('итог 10')));
 await page.evaluate(()=>SW.net.online.battleCanCommand=()=>false);
 await page.locator('[data-a="nettargetapply"]').click();
 observe('pending command blocks additional local spend',await page.evaluate(()=>cmd203.length===0&&SW.cur().ge[0].mag===24&&SW.cur().cmb.plan.left===3));
 await page.evaluate(()=>SW.net.online.battleCanCommand=()=>true);
 await page.locator('[data-a="nettargetapply"]').click();
 observe('real attack spends once',await page.evaluate(()=>SW.cur().ge[0].mag===23&&SW.cur().cmb.plan.left===2));

 observe('network raw command excludes authority modifiers',await page.evaluate(()=>cmd203[0]?.calc==='raw203'&&cmd203[0].targets[0].delta===7&&cmd203[0].targets[0].damage===8&&cmd203[0].targets[0].damageDelta===0));
 const packet=await page.evaluate(()=>cmd203[0]);
 // Independent Chromium host; actual damage apply, not simulated sink.
 let host=await browser.newContext({viewport:{width:1280,height:800}});await host.route('**/*',r=>r.request().url().startsWith(url.split('/index.html')[0])?r.continue():r.abort());
 let hp=await host.newPage();hp.on('pageerror',e=>errors.push(e.message));await hp.goto(url);await hp.waitForFunction(()=>window.SW&&SW.netHeroStats);
 let hostResult=await hp.evaluate(packet=>{
  let D=SW,stats={v:1,locked:true,shaken:false,wounds:1,fatigue:1,attackPen:2,rank:0,xp:0,pace:6,parry:4,tough:5,armor:0,bennies:3,pp:0,ppMax:0,formWounds:0,attrs:{agility:'d6',smarts:'d6',spirit:'d6',strength:'d6',vigor:'d6'}};
  let r={id:'room203',code:'GUEST203',battleVisible:true,battleEpoch:packet.epoch,battleRound:{number:packet.round,rev:packet.rev,phase:'active',current:'P',held:[],done:[],memberDone:[]},battleDamageMode:'auto',players:[{did:'player',heroId:'b203',heroName:'Hero',build:203,heroStats:stats,heroRights:{wo:true,sh:true}}],npcs:[]};
  let hero=D.gmMake('Hero','','',true,'');hero.id='P';hero.netRef={roomId:r.id,did:'player',heroId:'b203'};hero.card={j:true};
  let foe=D.gmMake('Enemy','','',true,'');foe.id='E';foe.combatRoomId=r.id;foe.par=4;foe.tgh=5;foe.size=0;
  D.S.rooms=[r];D.S.gm.combat=[hero,foe];r.battleRound.current=D.gmGroupKey(hero);
  packet.id='miss203';let a=D.netBattleAttackBatch(r,'player',packet),miss=r.battleDamageRequests.at(-1),missState=!foe.sh&&foe.wo===0;
  packet={...packet,id:'hit203',targets:[{...packet.targets[0],roll:23}]};
  let b=D.netBattleAttackBatch(r,'player',packet),hit=r.battleDamageRequests.at(-1),hitState=foe.sh&&foe.wo===1;
  let before=JSON.stringify(foe),again=D.netBattleAttackBatch(r,'player',packet);
  D.save();
  return {miss:a==='applied'&&miss.attackOutcome==='miss'&&missState,hit:b==='applied'&&hit.attackRaises===3&&hit.damage===10&&hitState,replay:again==='applied'&&JSON.stringify(foe)===before};
 },packet);
 observe('actual host miss does not apply damage',hostResult.miss);
 observe('actual host three raises and Joker damage +2 only once',hostResult.hit);
 observe('actual host repeat packet has no second wound',hostResult.replay);
 await hp.reload();await hp.waitForFunction(()=>window.SW&&SW.netHeroStats);
 observe('master F5 preserves damage and receipts',await hp.evaluate(()=>SW.S.rooms[0].battleDamageRequests.some(x=>x.attackId==='hit203'&&x.attackRaises===3)&&SW.S.gm.combat.find(x=>x.id==='E').wo===1));

 observe('no errors',errors.length===0);console.log(count+' passed, '+fails+' failed');if(fails)process.exitCode=1;
 }finally{if(browser)await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
