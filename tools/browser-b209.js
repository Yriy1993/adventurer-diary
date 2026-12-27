'use strict';
const {selectUI,buyUI}=require('./ui-choice-b211');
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


 await page.evaluate(()=>{let D=SW,c=D.norm(D.mk());c.id='camp209';c.name='Контроль';c.locked=true;c.money=100;D.S.chars=[c];D.ui.id=c.id;D.ui.v='editor';D.ui.tab='camp';D.S.rules.setting.carryRules=false;c.ge=[{uid:'knife',id:'dagger',qty:1,slot:'',ov:{def:{w:0,n:'Личный клинок'}}},{uid:'ammo',id:'battery',qty:2,left:36,slot:''}];c.vehicles=[{id:'cart',vid:'cart',name:'Телега',items:[],ov:{load:100}}];D.touch(c);D.act.open(c.id);});
 check('camp tab present',await page.locator('[data-a="tab"][data-t="camp"]').count()===1);
 await page.locator('summary').filter({hasText:'Разбить лагерь / место'}).click();await page.locator('#camp-type').selectOption('inn');await page.locator('#camp-name').fill('Таверна в лесу');await page.locator('#camp-permanent').check();await page.locator('#camp-night').fill('10');await page.locator('#camp-food').fill('5');await page.locator('[data-a="campMake"]').click();
 check('actual form creates permanent inn, costs plan only',await page.evaluate(()=>{let c=SW.get('camp209'),p=c.placeState;return p.locations[0].name==='Таверна в лесу'&&p.locations[0].permanent&&p.locations[0].night===10&&c.money===100&&p.site===p.locations[0].id;}));
 await page.evaluate(()=>{let c=SW.get('camp209');SW.leaveAsset(c,'knife');SW.leaveAsset(SW.get('camp209'),'ammo');SW.render(true);});
 await page.locator('[data-a="campPark"][data-id="cart"]').click();check('actual park transport',await page.evaluate(()=>{let c=SW.get('camp209');return c.vehicles[0].placeSite===c.placeState.site;}));
 await page.locator('[data-a="campExit"]').click();check('exit preserves property and blocks distant transport',await page.evaluate(()=>{let c=SW.get('camp209');return c.placeState.site==='field'&&c.placeState.assets.length===2&&!SW.vehicleCargoAvailable(c,c.vehicles[0]);}));
 await page.reload();await page.waitForFunction(()=>window.SW&&SW.partyTest&&SW.get('camp209'));await page.evaluate(()=>{SW.ui.tab='camp';SW.act.open('camp209');});
 let site=await page.evaluate(()=>SW.get('camp209').placeState.locations[0].id);await selectUI(page.locator('#camp-select'),site);await page.locator('[data-a="campEnter"]').click();check('actual F5 and return restores access to transport',await page.evaluate(()=>{let c=SW.get('camp209');return c.placeState.assets.length===2&&SW.vehicleCargoAvailable(c,c.vehicles[0]);}));
 await page.evaluate(()=>{let c=SW.get('camp209');c.vehicles[0].ov.load=0;SW.touch(c);SW.render(true);});await selectUI(page.locator('#camp-collect-dest'),'cart');await page.locator('[data-a="campCollect"]').click();
 check('batch refuses insufficient capacity, no partial movement',await page.evaluate(()=>{let c=SW.get('camp209');return c.placeState.assets.length===2&&c.vehicles[0].items.length===0&&c.money===100;}));
 await page.evaluate(()=>{let c=SW.get('camp209');c.vehicles[0].ov.load=100;SW.touch(c);SW.render(true);});await selectUI(page.locator('#camp-collect-dest'),'cart');await page.locator('[data-a="campCollect"]').click();
 check('actual collect retains exact bundle identities and partial charges',await page.evaluate(()=>{let c=SW.get('camp209');return !c.placeState.assets.length&&c.vehicles[0].items.length===2&&c.vehicles[0].items.some(e=>e.bundle.root.uid==='ammo'&&e.bundle.root.left===36)&&c.vehicles[0].items.some(e=>e.bundle.root.uid==='knife'&&e.bundle.root.ov.def.w===0);}));
 await page.locator('[data-a="campPark"][data-id="cart"]').click();await page.locator('[data-a="campAbandon"]').click();await page.locator('#md [data-a="mok"]').click();check('abandon permanent inn leaves reusable place and no debit',await page.evaluate(()=>{let c=SW.get('camp209');return c.placeState.site==='field'&&c.placeState.locations[0].permanent&&c.money===100;}));
 // direct real local collection must roll back earlier items when a subsequent item cannot fit.
 let v=await page.evaluate(()=>{let D=SW,c=D.get('camp209');c.placeState.site=c.placeState.locations[0].id;c.ge=[];let a=D.partyTest.makeBundle('dagger',1),b=D.partyTest.makeBundle('backpack',2);c.placeState.assets=[{id:'a',site:c.placeState.site,owner:c.id,bundle:a},{id:'b',site:c.placeState.site,owner:c.id,bundle:b}];D.S.rules.setting.carryRules=true;D.touch(c);let ok=D.localCampAction(c,{type:'campCollect',items:['a','b']});c=D.get('camp209');return !ok&&c.ge.length===0&&c.placeState.assets.length===2;});check('local collect rolls back first successful placement if second fails',v);

 await page.evaluate(()=>{let c=SW.get('camp209');c.placeState.assets=[];SW.S.rules.setting.carryRules=false;SW.render(true);});
 await page.locator('[data-a="campEditOpen"]').click();await page.locator('#camp-edit-night').fill('12');await page.locator('[data-a="campEditCommit"]').click();check('local place plan editable without changing money or identity',await page.evaluate(()=>{let c=SW.get('camp209');return c.placeState.locations[0].night===12&&c.money===100&&c.placeState.locations[0].name==='Таверна в лесу';}));
 for(const w of [320,360,390,430,1280]){await page.setViewportSize({width:w,height:800});await page.evaluate(()=>SW.render(true));check('camp width '+w,await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));}

 await page.evaluate(()=>{let D=SW,r={id:'host209',name:'Мастер без NPC',players:[],npcs:[],rulesData:{rules:D.cp(D.S.rules),states:{},sig:D.rulesSig()}};D.S.rooms=[r];D.partyInit(r);D.act.campMasterOpen(r.id);});
 await page.locator('summary').filter({hasText:'Создать типовое или постоянное место'}).click();await page.locator('#camp-master-type').selectOption('clinic');await page.locator('#camp-master-permanent').check();await page.locator('#camp-master-name').fill('Лечебница');await page.locator('#camp-master-night').fill('0');await page.locator('[data-a="campMasterMake"]').click();
 check('actual master can create permanent clinic without NPC',await page.evaluate(()=>{let r=SW.S.rooms[0];return !r.npcs.length&&r.party.locations[0].type==='clinic'&&r.party.locations[0].permanent&&r.party.money===0;}));
 check('no page errors',errors.length===0);console.log(passed+' passed, '+failed+' failed');if(failed)process.exitCode=1;
 }finally{if(browser)await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
