'use strict';
const {selectUI,buyUI}=require('./ui-choice-b211');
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
 let page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(url);await page.waitForFunction(()=>window.SW&&SW.partyTest&&SW.act.partyHostOpen&&document.querySelector('#view')?.innerHTML.length>100);
 check('b194 boots',await page.evaluate(expected=>window.SW_BUILD===expected&&SW_BOOT_ERRORS.length===0,process.env.BROWSER_BUILD||'200'));
 await page.evaluate(()=>{let D=SW,c=D.norm(D.mk());c.id='veh-sheet';c.name='NPC';c.locked=true;c.money=1000000;D.S.chars=[c];D.S.rules.setting.carryRules=false;let r={id:'r194',name:'Отряд',players:[],npcs:[{id:'full',heroId:c.id,fighter:{name:c.name,side:'hero',wild:true}}]};D.S.rooms=[r];D.partyInit(r);D.partyTest.hostCommand(r,'@master',{id:'stock',type:'add',kind:'item',qty:3,bundle:D.partyTest.makeBundle('dagger',3)});D.save();D.act.netcampaignrules(r.id);});
 await page.setViewportSize({width:320,height:800});
 await page.locator('#party-default-kg').fill('40');await page.locator('#party-grav-kg').fill('155');await page.locator('[data-a="partySettings"]').click();
 check('real campaign settings save both default capacities and starter policy',await page.evaluate(()=>SW.S.rooms[0].party.defaults.containerKg===40&&SW.S.rooms[0].party.defaults.gravKg===155&&SW.S.rooms[0].party.starter.enabled===true));
 await page.evaluate(()=>{SW.mc();SW.act.partyHostOpen('r194');});
 await page.locator('[data-a="partyVehicleAdd"]').click();await page.locator('#va-vid').selectOption('canoe');await selectUI(page.locator('#va-pay'),'free');await page.locator('[data-a="vehaddok"]').click();
 if(Number(await page.evaluate(()=>SW_BUILD))>=223){
  const storage=await page.evaluate(()=>SW.S.rooms[0].party.storages.find(s=>s.vehicle).id);
  await page.locator('.party-store-toggle[data-id="'+storage+'"]').click();
  if(await page.locator('#store-ownership-'+storage).count())await page.locator('#store-ownership-'+storage).selectOption('shared');
  await page.locator('#store-escort-'+storage).selectOption(JSON.stringify(['npc:veh-sheet','veh-sheet']));
  await page.locator('[data-a="storeEscortMaster223"][data-id="'+storage+'"]').click();
 }
 check('master uses existing add form, free transport replaces chest with intact stock',await page.evaluate(()=>SW.S.rooms[0].party.storages.length===1&&SW.S.rooms[0].party.storages[0].vehicle.vid==='canoe'&&SW.S.rooms[0].party.storages[0].items[0].bundle.root.qty===3));
 const id=await page.evaluate(()=>SW.S.rooms[0].party.storages[0].id);
 if(!await page.locator('[data-a="partyVehicleEdit"]').isVisible())await page.locator('.party-store-toggle[data-id="'+id+'"]').click();await page.locator('[data-a="partyVehicleEdit"]').click();await page.locator('#ve-n').fill('Баркас');await page.locator('#ve-load').fill('250');await page.locator('#ve-speed').fill('4');await page.locator('#ve-wounds').fill('1');await page.locator('[data-a="partyVehicleSave"]').click();
 check('master changes shared stats using reused editor',await page.evaluate(()=>SW.S.rooms[0].party.storages[0].vehicle.name==='Баркас'&&SW.S.rooms[0].party.storages[0].vehicle.wounds===1&&SW.S.rooms[0].party.storages[0].kg===250));
 await page.evaluate(()=>{SW.mc();SW.ui.tab='veh';SW.act.open('veh-sheet');});
 check('shared transport shown on actual personal vehicle tab without independent local copy',await page.locator('[data-layout-id="shared-vehicle-'+id+'"]').isVisible()&&await page.evaluate(()=>SW.cur().vehicles.length===0));
 await page.locator('[data-a="partyVehicleShop"]').click();check('cargo shortcut selects canonical shared destination',await page.evaluate(id=>SW.ui.shopTarget.dest==='party:'+id,id));
 await page.locator('#shopq').fill('кинжал');await page.locator('[data-a="shopbuy"][data-id="dagger"]').click();await buyUI(page.locator('[data-a="buydest"][data-v="party:'+id+'"]'));
 check('shop buys into same canonical cargo',await page.evaluate(()=>SW.S.rooms[0].party.storages[0].items.reduce((n,e)=>n+e.bundle.root.qty,0)===4&&SW.cur().ge.length===0));
 await page.evaluate(()=>{SW.ui.tab='veh';SW.render(true);});await page.locator('[data-a="partyVehicleCargo"]').click();
 check('transport cargo shortcut opens same shared inventory expanded',await page.locator('.party-storage-screen215').count()===1&&await page.locator('.party-storage-screen215 h3').textContent().then(t=>t.includes('Баркас'))&&await page.locator('.party-item').count()===2);
 await page.evaluate(()=>{SW.mc();SW.act.partyHostOpen('r194');});
 if(await page.locator('.party-store-toggle[data-id="'+id+'"]').isVisible())await page.locator('.party-store-toggle[data-id="'+id+'"]').click();
 if(!await page.locator('[data-a="partyDestroyAsk"][data-id="'+id+'"]').isVisible())await page.locator('.party-store-toggle[data-id="'+id+'"]').click();
 await page.locator('[data-a="partyDestroyAsk"][data-id="'+id+'"]').click();
 for(const x of await page.locator('select[id^="party-destroy-"]').all())await selectUI(x,'chest');
 await page.locator('[data-a="partyDestroyDo"]').click();
 check('last vehicle destruction recovers default chest after explicit salvage decisions',await page.evaluate(()=>SW.S.rooms[0].party.storages.length===1&&SW.S.rooms[0].party.storages[0].id==='chest'&&SW.S.rooms[0].party.storages[0].items.reduce((n,e)=>n+e.bundle.root.qty,0)===4));
 check('zero uncaught errors',errors.length===0);console.log(count+' real browser b194 checks passed');
 }finally{if(browser)await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
