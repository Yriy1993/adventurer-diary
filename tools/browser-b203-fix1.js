'use strict';
// Controlled delivery and genuine browser handlers; no external MQTT broker.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),types={'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.svg':'image/svg+xml'};
let passed=0,failed=0;function check(msg,v){console.log((v?'PASS ':'FAIL ')+msg);v?passed++:failed++;}
const server=http.createServer((req,res)=>{let file=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');fs.createReadStream(file).pipe(res);});
(async()=>{let browser;try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port+'/index.html';
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 let context=await browser.newContext({viewport:{width:360,height:800},isMobile:true,hasTouch:true,deviceScaleFactor:1});
 await context.route('**/*',r=>r.request().url().startsWith(url.split('/index.html')[0])?r.continue():r.abort());
 let page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(url);await page.waitForFunction(()=>window.SW&&SW.partyTest);
 await page.evaluate(()=>{let D=SW,c=D.norm(D.mk());c.id='fix203';c.name='Контроль';c.locked=true;c.at.strength=6;D.S.chars=[c];D.ui.id=c.id;D.ui.v='editor';D.ui.tab='cmb';D.combatBegin(c,true);c.res.card={j:true};c.cmb.dmgU=6;c.cmb.dmgT=8;c.cmb.dmgArm=0;c.cmb.dmgAP=0;c.cmb.dmgFinal=false;D.touch(c);D.act.open(c.id);});
 await page.locator('[data-dock-btn="combat-counters"]').click();
 check('incoming precheck 6 vs 8 reports no penetration',await page.locator('.cbox.dmg .out').textContent().then(x=>/не пробил/i.test(x)));
 await page.locator('[data-a="dcapply"]').click();
 check('incoming 6 vs 8 defender Joker: no shock or wounds',await page.evaluate(()=>!SW.isShaken(SW.cur())&&SW.cur().res.wo===0));
 const baseline=process.env.RED==='1';
 if(!baseline){
  for(const [damage,sh,wo] of [[8,true,0],[12,true,1]]){
   await page.evaluate(d=>{let c=SW.cur();c.res.sh=false;c.res.wo=0;c.states=[];c.cmb.dmgU=d;SW.touch(c);SW.render(true);},damage);
   await page.locator('[data-a="dcapply"]').click();check('incoming '+damage+' vs 8',await page.evaluate(([sh,wo])=>SW.isShaken(SW.cur())===sh&&SW.cur().res.wo===wo,[sh,wo]));
  }
  await page.evaluate(()=>{let c=SW.cur();c.cmb.dmgU=10;c.cmb.dmgFinal=false;SW.touch(c);SW.render(true);});
  await page.locator('[data-c="dmgmode"]').selectOption('out');
  check('outgoing Joker 10 -> 12',await page.locator('.cbox.dmg .out').textContent().then(x=>x.includes('12')));
  check('outgoing cannot apply damage to self',await page.locator('[data-a="dcapply"]').count()===0);
  await page.locator('[data-c="dmgfinal"]').check();
  check('outgoing final 10 -> 10',await page.locator('.cbox.dmg .out').textContent().then(x=>x.includes('10')));
  await page.locator('[data-c="dmgmode"]').selectOption('in');
  for(const w of [320,360,390,430,1280]){
   await page.setViewportSize({width:w,height:800});await page.evaluate(()=>SW.render(true));
   check('damage counter width '+w,await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1&&[...document.querySelectorAll('.cbox.dmg')].every(e=>e.scrollWidth<=e.clientWidth+1)));
  }
  await page.reload();await page.waitForFunction(()=>window.SW&&SW.partyTest&&SW.get('fix203'));check('F5 restores damage settings',await page.evaluate(()=>SW.get('fix203').cmb.dmgU===10&&SW.get('fix203').cmb.dmgMode!=='out'));
 }
 let results=await page.evaluate(baseline=>{
  let D=SW,stats={v:1,locked:true,shaken:false,wounds:1,fatigue:1,attackPen:2,rank:0,xp:0,pace:6,parry:4,tough:5,armor:0,bennies:3,pp:0,ppMax:0,formWounds:0,attrs:{agility:'d6',smarts:'d6',spirit:'d6',strength:'d6',vigor:'d6'}};
  let p={did:'player',heroId:'fix203',heroName:'Hero',build:baseline?203:204,heroStats:stats,heroRights:{wo:true,sh:true},heroFullHave:10,heroFullWanted:11,heroAttackToken:''};
  let r={id:'room',code:'FIX203',battleVisible:true,battleEpoch:'epoch',battleRound:{number:1,rev:1,phase:'active',current:'P',held:[],done:[],memberDone:[]},battleDamageMode:'auto',players:[p],npcs:[]};
  let hero=D.gmMake('Hero','','',true,'');hero.id='P';hero.netRef={roomId:r.id,did:'player',heroId:'fix203'};hero.card={j:true};
  let foe=D.gmMake('Enemy','','',true,'');foe.id='E';foe.combatRoomId=r.id;foe.par=4;foe.tgh=8;foe.size=0;
  D.S.rooms=[r];D.S.gm.combat=[hero,foe];r.battleRound.current=D.gmGroupKey(hero);
  let rows=[],i=0;function attack(roll,rev=11,more={}){return {id:'shot'+(++i),type:'attackBatch',heroId:'fix203',epoch:'epoch',round:1,rev:1,heroRev:rev,kind:'ranged',man:'',sizePolicy:'host',calc:baseline?'raw203':'raw204',targets:[{id:'E',roll,damage:10,ap:0,delta:7,manualSize:0,damageFinal:false,damageDelta:0}],...more};}
  function reset(){foe.sh=false;foe.wo=0;foe.states=[];}
  function run(label,v,expected,outcome,raises){reset();let len=(r.battleDamageRequests||[]).length,actual=D.netBattleAttackBatch(r,'player',v),row=(r.battleDamageRequests||[]).at(-1);rows.push([label,actual===expected&&(expected==='denied'?(!foe.sh&&foe.wo===0&&(r.battleDamageRequests||[]).length===len):row.attackOutcome===outcome&&row.attackRaises===raises&&(outcome==='miss'?(!foe.sh&&foe.wo===0):foe.sh))]);}
  for(const pen of [0,1]){p.heroStats.attackPen=pen;run('stale attackPen '+pen,attack(10),'denied');}
  p.heroStats.attackPen=2;p.heroFullHave=11;p.heroFullWanted=11;
  for(const [roll,o,n] of [[9,'miss',0],[10,'miss',0],[11,'hit',0],[14,'hit',0],[15,'raise',1],[19,'raise',2],[23,'raise',3]])run('host physical '+roll,attack(roll),'applied',o,n);
  if(!baseline){
   p.heroFullHave=12;p.heroFullWanted=12;run('newer revision is not substituted',attack(23),'denied');
   p.heroFullHave=11;p.heroFullWanted=11;r.resourceOutbox=[{did:'player',heroId:'fix203',field:'wo',result:''}];run('master resource pending',attack(23),'denied');r.resourceOutbox=[];
   p.attackToken='new';run('master mutation token stale',attack(23),'denied');p.heroAttackToken='new';run('master mutation token synchronized',attack(11),'applied','hit',0);
   hero.card=null;run('master latest card no Joker',attack(11),'applied','miss',0);hero.card={j:true};
   r.battleRound.number=2;run('new round rejects',attack(23),'denied');r.battleRound.number=1;r.battleVisible=false;run('battle ended rejects',attack(23),'denied');r.battleVisible=true;
   p.heroStats.attackPen=2;let v=attack(23);run('first attack applied',v,'applied','raise',3);let s=JSON.stringify(foe),len=r.battleDamageRequests.length;rows.push(['repeat attack no additional damage',D.netBattleAttackBatch(r,'player',v)==='applied'&&JSON.stringify(foe)===s&&r.battleDamageRequests.length===len]);
  }
  return rows;
 },baseline);
 for(const [label,ok] of results)check(label,ok);
 check('no page errors',errors.length===0);console.log(passed+' passed, '+failed+' failed');if(failed)process.exitCode=1;
 }finally{if(browser)await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
