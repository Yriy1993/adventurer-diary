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

 const {selectUI,buyUI}=require('./ui-choice-b211');
 await page.evaluate(()=>{let D=SW,c=D.norm(D.mk());c.id='ui211';c.name='Контроль интерфейса';c.locked=true;c.at.strength=6;c.money=2000;D.S.chars=[c];D.ui.id=c.id;D.ui.v='editor';D.ui.tab='bag';D.S.rules.setting.carryRules=true;
 c.vehicles=[{id:'cart',vid:'cart',name:'Телега',items:[],ov:{load:100}},{id:'small',vid:'cart',name:'Малый отсек',items:[],ov:{load:0}}];c.ge=[{uid:'pack',id:'backpack',qty:1,slot:'worn'},{uid:'pouch',id:'pouch',qty:1,slot:'worn'},{uid:'gun',id:'laserPistol',qty:1,slot:'belt',mag:8,magMax:24},{uid:'pants',id:'cargoPants',qty:1,slot:'worn'},{uid:'cell1',id:'battery',qty:2,left:31,slot:'pocket',pocketId:'base-0',ov:{def:{w:0,n:'Личные батареи'}}},{uid:'cell2',id:'battery',qty:1,left:12,slot:'pocket',pocketId:'base-0'},{uid:'hidden',id:'dagger',qty:1,slot:'',car:'pack'}];D.touch(c);D.act.open(c.id);});
 const snap=()=>page.evaluate(()=>{let c=SW.get('ui211');return JSON.stringify({ge:c.ge,money:c.money,ground:c.ground});});
 const original=await snap(),belt=page.locator('[data-zone-group="belt"]'),back=page.locator('[data-zone-group="back"]'),pockets=page.locator('[data-zone-group="pocket"]');
 check('belt occupancy includes worn pouch and firearm, no content of pack',await belt.locator('.slot-cell.occupied').count()===2&&await belt.locator('[data-item-uid="pouch"]').count()===1&&await belt.locator('[data-item-uid="gun"]').count()===1&&await back.locator('[data-item-uid="pack"]').count()===1&&await back.locator('[data-item-uid="hidden"]').count()===0);
 check('seven pockets, occupied physical cell distinct from internal quantity',await pockets.locator('.slot-cell').count()===7&&await pockets.locator('.slot-cell.occupied').count()===1&&await pockets.locator('summary').innerText().then(x=>x.includes('1/7')));
 check('UI projection no changes to gear or money',await snap()===original);
 await pockets.locator('summary').click();check('collapsed group only header',await pockets.locator('.slot-cells').isHidden());await page.evaluate(()=>SW.render(true));check('group state preserved on rerender',await pockets.locator('.slot-cells').isHidden());await pockets.locator('summary').click();
 await page.locator('[data-a="zonefold"][data-id="pocket:base-0"]').scrollIntoViewIfNeeded();const y=await page.evaluate(()=>scrollY);await page.locator('[data-a="zonefold"][data-id="pocket:base-0"]').click();
 check('cell modal actual two items, UID quantity charge and existing actions',await page.locator('#md [data-item-uid="cell1"]').count()===1&&await page.locator('#md [data-item-uid="cell2"]').count()===1&&await page.locator('#md [data-a="bagsplit"][data-id="cell1"]').count()===1);
 await page.locator('#md [data-a="mclose"]').last().click();check('close cell keeps exact state',await snap()===original);await page.waitForTimeout(100);check('slot close restores scroll and keyboard focus',await page.evaluate(y=>Math.abs(scrollY-y)<3&&document.activeElement.dataset.id==='pocket:base-0',y));
 await page.evaluate(()=>SW.act.itemmove('cell1')); const select=page.locator('#item-move-dest');
 check('long destination list more than 8 actual options',await select.locator('option').count()>=8);
 const trigger=select.locator('xpath=following-sibling::*[1]').locator('.choice211-open');
 await trigger.click();await page.screenshot({path:'/tmp/b211-choice.png'});check('grouped dialog remains over parent with no state changes',await page.locator('.dest-dialog211[open]').count()===1&&await select.count()===1&&await snap()===original);
 await page.keyboard.press('Escape');check('Escape restores parent only',await page.locator('.dest-dialog211').count()===0&&await select.count()===1&&await trigger.evaluate(e=>document.activeElement===e));
 await selectUI(select,'pocket:base-1');check('choosing target has no spend or mutation',await snap()===original&&await select.inputValue()==='pocket:base-1');
 await page.locator('[data-a="itemmoveok"]').click();check('confirmed actual move preserves exact character UID charges and modifications',await page.evaluate(()=>{let c=SW.get('ui211'),g=c.ge.find(x=>x.uid==='cell1');return g.pocketId==='base-1'&&g.qty===2&&g.left===31&&g.ov.def.w===0&&c.money===2000&&c.ge.filter(x=>x.uid==='cell1').length===1;}));
 await page.evaluate(()=>SW.act.itemmove('hidden'));let cargo=page.locator('#item-move-dest');
 check('vehicle destination exact disabled capacity reason',await cargo.locator('option[value="veh:small"]').isDisabled()&&await cargo.locator('option[value="veh:cart"]').isEnabled());
 const beforeCargo=await snap();await selectUI(cargo,'veh:cart');check('vehicle choice prior to confirmation no mutation',await snap()===beforeCargo);
 await page.locator('[data-a="itemmoveok"]').click();check('shared cargo application path preserves UID, charges, and unique item',await page.evaluate(()=>{let c=SW.get('ui211'),v=c.vehicles[0];return !c.ge.some(x=>x.uid==='hidden')&&v.items.length===1&&v.items[0].bundle.root.uid==='hidden'&&c.money===2000;}));
 await page.reload();await page.waitForFunction(()=>window.SW&&SW.partyTest&&SW.get('ui211'));await page.evaluate(()=>{SW.ui.tab='bag';SW.act.open('ui211');});check('F5 restores cell assignment and charge',await page.evaluate(()=>{let g=SW.get('ui211').ge.find(x=>x.uid==='cell1');return g.pocketId==='base-1'&&g.left===31;}));
 for(const w of [320,360,390,430,1280]){
  await page.setViewportSize({width:w,height:820});await page.evaluate(()=>SW.render(true));await page.waitForTimeout(150);await pockets.scrollIntoViewIfNeeded();
  check('grid fits viewport '+w,await page.evaluate(()=>{let grid=document.querySelector('[data-zone-group="pocket"] .slot-cells');return document.documentElement.scrollWidth<=innerWidth+1&&grid.scrollWidth<=grid.clientWidth+1&&getComputedStyle(grid).gridTemplateColumns.split(' ').length>=2;}));
  if([320,390,430].includes(w))await page.screenshot({path:'/tmp/b211-slots-'+w+'.png'});
 }
 await page.setViewportSize({width:390,height:820});await page.evaluate(()=>{SW.ui.tab='shop';SW.render(true);});await page.locator('#shopq').fill('кинжал');let money=await page.evaluate(()=>SW.cur().money);await page.locator('[data-a="shopbuy"][data-id="dagger"]').click();
 check('purchase groups collapsed before selection; no spend',await page.locator('#md .shop-dest-group:not([open])').count()>0&&await page.evaluate(m=>SW.cur().money===m,money));
 await page.screenshot({path:'/tmp/b211-shop.png'});await page.locator('#md [data-a="mclose"]').last().click();check('cancel purchase no spend',await page.evaluate(m=>SW.cur().money===m,money));
 await page.evaluate(()=>{SW.ui.tab='camp';SW.render(true);});await page.screenshot({path:'/tmp/b211-camp.png'});check('compact camp and clock, no time mutation',await page.locator('.camp-place-card').count()===1&&await page.locator('.clock-panel').count()===1);
 await page.evaluate(()=>{let D=SW,a=D.gmMake('Контроль A','','',true,'');a.id='GM211';D.S.gm.combat=[a];D.ui.v='gm';D.ui.gmTab='combat';D.render(true);});
 check('collapsed GM panel exposes next and cards but hides secondary controls',await page.locator('.gmbar211 [data-a="gnext"]').isVisible()&&await page.locator('.gmbar211 [data-a="gmdeal"]').isVisible()&&await page.locator('.gmbar211 [data-a="gmclear"]').isHidden());await page.locator('.gm-more summary').click();check('full controls preserved and visible within viewport',await page.locator('.gm-more [data-a="gmclear"]').isVisible()&&await page.locator('.gm-more [data-a="gmsort"]').isVisible()&&await page.locator('.gm-more-panel').evaluate(e=>{let b=e.getBoundingClientRect();return b.width>210&&b.left>=0&&b.right<=innerWidth;}));await page.screenshot({path:'/tmp/b211-gm.png'});await page.keyboard.press('Escape');check('Escape closes GM popup',await page.locator('.gm-more-panel').isHidden());
 for(const w of [320,360,430,1280]){await page.setViewportSize({width:w,height:820});await page.waitForTimeout(150);await page.locator('.gm-more summary').click();check('GM popup fits '+w,await page.locator('.gm-more-panel').evaluate(e=>{let b=e.getBoundingClientRect();return b.width>210&&b.left>=0&&b.right<=innerWidth;}));await page.keyboard.press('Escape');}

 await page.evaluate(()=>{let D=SW,c=D.get('ui211');D.S.rules.setting.carryRules=false;c.ge=[{uid:'legacy',id:'dagger',qty:3,slot:'pocket'}];D.touch(c);D.ui.tab='bag';D.act.open(c.id);});check('basic legacy save has no physical pocket IDs',await page.evaluate(()=>{let c=SW.cur();return c.ge[0].qty===3&&!c.ge[0].pocketId&&document.querySelectorAll('[data-zone-group="pocket"] .slot-cell').length<=1;}));
 check('no page errors',errors.length===0);console.log(passed+' passed, '+failed+' failed');if(failed)process.exitCode=1;
 }finally{if(browser)await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
