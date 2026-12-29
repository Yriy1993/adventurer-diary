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



 await page.evaluate(()=>{let D=SW,c=D.norm(D.mk());c.id='clock210';c.name='Контроль';c.locked=true;c.res.pp=10;c.pw=[{id:'disguise'}];D.S.chars=[c];D.ui.id=c.id;D.ui.v='editor';D.ui.tab='camp';D.touch(c);D.act.open(c.id);});
 check('clock initially uninitialized, no implicit real date',await page.locator('#local-clock-day').inputValue()===''&&await page.locator('#local-clock-time').inputValue()==='');
 if(!await page.locator('#local-clock-day').isVisible())await page.locator('.camp-clock-details215>summary').click();await page.locator('#local-clock-day').fill('2');await page.locator('#local-clock-time').fill('23:55');await page.locator('[data-a="clockInit"]').click();
 check('actual calendar creation',await page.evaluate(()=>{let w=SW.get('clock210').gameClock;return w.elapsed===0&&SW.clockTest.date(w)==='День 2 · 23:55';}));
 if(!await page.locator('summary').filter({hasText:'Отметить применённую за столом'}).isVisible())await page.locator('.camp-clock-details215>summary').click();await page.locator('summary').filter({hasText:'Отметить применённую за столом'}).click();await page.locator('#clock-track-power').selectOption('disguise');await page.locator('[data-a="clockTrack"]').click();
 check('actual manual long-effect marker exact 10 minutes, no PP spend',await page.evaluate(()=>{let c=SW.get('clock210');return c.res.effects[0].gameTime.ends===10&&c.res.effects[0].remain===0&&c.res.pp===10;}));
 if(!await page.locator('summary').filter({hasText:'Длительные эффекты'}).isVisible())await page.locator('.camp-clock-details215>summary').click();await page.locator('summary').filter({hasText:'Длительные эффекты'}).click();await page.locator('[data-a="effextend"]').click();
 check('actual paid explicit maintenance extends effect 10 more minutes',await page.evaluate(()=>{let c=SW.get('clock210');return c.res.effects[0].gameTime.ends===20&&c.res.pp===9&&c.gameClock.elapsed===0;}));
 let r=await page.evaluate(()=>{let c=SW.get('clock210');c.res.effects.push({id:'round',name:'Раундовый',remain:3,bonuses:{}});SW.combatBegin(c,true);SW.combatTick(c,true);return c.gameClock.elapsed===0&&c.res.effects.find(e=>e.id==='round').remain===2&&c.res.effects.find(e=>e.powerId==='disguise').remain===0;});check('actual combat round never advances game-time timer',r);
 await page.evaluate(()=>{SW.ui.tab='camp';SW.act.open('clock210');});
 check('b243 active PC cannot open places',await page.locator('body').innerText().then(x=>x.includes('Места недоступны')));
 // Exit the synthetic round fixture without invoking the separate combat-reset semantics
 // (which intentionally clears effects). The clock assertions below need both timers.
 await page.evaluate(()=>{let c=SW.get('clock210');c.combat.active=false;SW.touch(c);});
 await page.evaluate(()=>{SW.ui.tab='camp';SW.act.open('clock210');});
 if(!await page.locator('.clock-draft215').isVisible())await page.locator('.camp-clock-details215>summary').click();await page.locator('[data-a="clockPreset216"][data-id="5"]').click();await page.locator('[data-a="clockAdvanceAsk"][data-id=""]').click();check('explicit forecast confirmation before time change',await page.locator('#md').textContent().then(x=>x.includes('Истекают известные эффекты: нет'))&&await page.evaluate(()=>SW.get('clock210').gameClock.elapsed===0));await page.locator('#md [data-a="mok"]').click();
 check('actual +5 time rollover',await page.evaluate(()=>{let w=SW.get('clock210').gameClock;return w.elapsed===5&&SW.clockTest.date(w)==='День 3 · 00:00';}));
 if(!await page.locator('summary').filter({hasText:'Исправить отображаемую'}).isVisible())await page.locator('.camp-clock-details215>summary').click();await page.locator('summary').filter({hasText:'Исправить отображаемую'}).click();if(!await page.locator('#local-clock-day').isVisible())await page.locator('.camp-clock-details215>summary').click();await page.locator('#local-clock-day').fill('7');await page.locator('#local-clock-time').fill('08:15');await page.locator('[data-a="clockDisplay"]').click();
 check('display correction does not change timer age',await page.evaluate(()=>{let c=SW.get('clock210');return c.gameClock.elapsed===5&&c.res.effects.find(e=>e.powerId==='disguise').gameTime.ends===20&&SW.clockTest.date(c.gameClock)==='День 7 · 08:15';}));
 if(!await page.locator('.clock-draft215').isVisible())await page.locator('.camp-clock-details215>summary').click();await page.locator('[data-a="clockPreset216"][data-id="30"]').click();await page.locator('[data-a="clockAdvanceAsk"][data-id=""]').click();check('forecast explicitly names expiring mask',await page.locator('#md').textContent().then(x=>x.includes('Маска')));await page.locator('#md [data-a="mok"]').click();
 check('actual +30 expires only tagged effect and no automatic PP',await page.evaluate(()=>{let c=SW.get('clock210');return c.gameClock.elapsed===35&&c.res.effects.length===1&&c.res.effects[0].id==='round'&&c.res.effects[0].remain===2&&c.res.pp===9;}));
 await page.reload();await page.waitForFunction(()=>window.SW&&SW.partyTest&&SW.get('clock210'));await page.evaluate(()=>{SW.ui.tab='camp';SW.act.open('clock210');});
 check('F5 retains clock, round and exact journal',await page.evaluate(()=>{let c=SW.get('clock210');return c.gameClock.elapsed===35&&c.gameClock.log.length===2&&c.res.effects.length===1;}));

 await page.evaluate(()=>{SW.S.custom.powers.push({id:'u_clocktest',n:'Долгая пользовательская сила',cat:'support',du:'10 мин',d:'Тестовый эффект',ppN:1,pp:'1',r:0});SW.act.buffcast('u_clocktest');});
 await page.locator('[data-a="buffapply"][data-id="u_clocktest"]').click();
 check('actual existing buff application tags an unambiguous custom duration',await page.evaluate(()=>{let c=SW.get('clock210'),e=c.res.effects.find(e=>e.powerId==='u_clocktest');return e&&e.remain===0&&e.gameTime.ends===c.gameClock.elapsed+10;}));
 for(const w of [320,360,390,430,1280]){await page.setViewportSize({width:w,height:800});await page.evaluate(()=>SW.render(true));check('calendar width '+w,await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));}
 await page.evaluate(()=>{let D=SW,r={id:'host210',name:'Мастер без NPC',players:[],npcs:[],rulesData:{rules:D.cp(D.S.rules),states:{},sig:D.rulesSig()}};D.S.rooms=[r];D.partyInit(r);D.act.clockMasterOpen(r.id);});
 await page.locator('#gm-clock-day').fill('1');await page.locator('#gm-clock-time').fill('08:00');await page.locator('[data-a="clockInit"][data-master="1"]').click();
 check('actual master establishes calendar without NPC',await page.evaluate(()=>{let p=SW.S.rooms[0].party;return p.clock.elapsed===0&&!p.clock.confirm&&p.clock.threshold===120;}));
 await page.locator('#gm-clock-confirm').check();await page.locator('[data-a="clockPrefs"]').click();
 check('master confirmation option persists default threshold',await page.evaluate(()=>SW.S.rooms[0].party.clock.confirm&&SW.S.rooms[0].party.clock.threshold===120));
 await page.locator('#md [data-a="clockPreset216"][data-id="60"][data-master="1"]').click();await page.locator('#md [data-a="clockAdvanceAsk"][data-id=""]').click();await page.locator('#md [data-a="mok"]').click();
 check('master below threshold commits exact 60 minutes',await page.evaluate(()=>SW.S.rooms[0].party.clock.elapsed===60));
 check('no page errors',errors.length===0);console.log(passed+' passed, '+failed+' failed');if(failed)process.exitCode=1;
 }finally{if(browser)await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
