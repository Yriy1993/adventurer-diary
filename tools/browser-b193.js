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
 check('b193 app boots',await page.evaluate(expected=>window.SW_BUILD===expected&&SW_BOOT_ERRORS.length===0,process.env.BROWSER_BUILD||'200'));
 await page.evaluate(()=>{let D=SW,c=D.norm(D.mk());c.id='merge';c.name='Тест';c.locked=true;c.money=10000;D.S.chars=[c];D.S.rules.setting.carryRules=true;
 let room={id:'r193',name:'Отряд',players:[],npcs:[{id:'full',heroId:c.id,fighter:{name:c.name,side:'hero',wild:true}}]};D.S.rooms=[room];D.partyInit(room);
 let bag={uid:'bag',id:'backpack',qty:1,slot:'worn',car:'',free:false};
 let mk=(id,slot,car,extra={})=>({uid:id,id:'dagger',slot,car,qty:3,free:false,...extra});
 c.ge=[bag,{uid:'belt-rig',id:'rigExo',qty:1,slot:'worn',car:'',free:false},mk('a','belt',''),mk('b','belt','',{splitKeep:true}),mk('c','belt','',{splitKeep:true}),mk('d','','bag'),mk('e','','bag',{ov:{note:'modified'}}),mk('f','','bag',{ov:{note:'modified'}}),mk('g','','bag',{ench:{charges:{left:1,max:2}}}),mk('h','','bag',{ench:{charges:{left:1,max:2}}}),mk('i','','bag',{free:true})];
 D.save();D.ui.tab='bag';D.act.open(c.id);});
 await page.setViewportSize({width:320,height:800});
 await page.locator('[data-a="mergestacks"]').click();let rows=await page.evaluate(()=>SW.get('merge').ge);
 check('three 3-dagger stacks on a valid extended belt explicitly merge including splitKeep',rows.find(g=>g.uid==='a').qty===9&&rows.length===8);
 check('compatible modified stack merges; incompatible charged instances and free provenance remain',rows.find(g=>g.uid==='e').qty===6&&rows.filter(g=>g.ench?.charges).length===2&&rows.some(g=>g.uid==='i'&&g.free));
 await page.reload();await page.waitForFunction(()=>window.SW&&SW.get&&SW.get('merge')&&SW.partyTest);
 check('F5 preserves carrier relation and quantities',await page.evaluate(()=>SW.get('merge').ge.find(x=>x.uid==='e').car==='bag'&&SW.get('merge').ge.find(x=>x.uid==='a').qty===9));
 await page.evaluate(()=>SW.act.partyHostOpen('r193'));
 check('all stores collapsed by default',await page.locator('.party-store-toggle').count()===1&&await page.locator('.party-store-toggle').getAttribute('aria-expanded')==='false');
 await page.evaluate(()=>{let r=SW.S.rooms[0];r.players.push({did:'HOLD',heroId:'heldhero',heroName:'Ожидает выдачу',build:196});let h=SW.partyTest.hostCommand;h(r,'@master',{id:'hold-add',type:'add',kind:'item',qty:1,bundle:SW.partyTest.makeBundle('dagger',1)});h(r,'@master',{id:'hold-grant',type:'grant',kind:'item',qty:1,item:r.party.storages[0].items[0].id,to:'HOLD',storage:'chest'});});
 if(!await page.locator('#party-new-store').isVisible())await page.locator('[data-a="campOpenDetails215"][data-id="party-add-store215"]').click();await page.locator('#party-new-store').selectOption('trunk');await page.locator('[data-a="partyNewStore"]').click();
 await page.locator('#party-store-kg').fill('40');await page.locator('[data-a="partyStoreComposeDo"]').click();
 check('master adds catalogue container via actual UI',await page.evaluate(()=>SW.S.rooms[0].party.storages.length===2&&SW.S.rooms[0].party.storages[1].kg===40));
 let id=await page.evaluate(()=>SW.S.rooms[0].party.storages[1].id);
 await page.locator('.party-store-toggle[data-id="'+id+'"]').click();await page.locator('#party-add-'+id).selectOption('dagger');await page.locator('#party-addqty-'+id).fill('3');await page.locator('[data-a="partyMasterAdd"][data-id="'+id+'"]').click();
 check('only chosen store gets items and mobile row visible',await page.evaluate(id=>SW.S.rooms[0].party.storages.find(s=>s.id===id).items[0].bundle.root.qty===3&&SW.S.rooms[0].party.storages[0].items.length===0,id)&&await page.locator('.party-item').count()===1);
 await page.locator('.party-item [data-a="partyStockMove"]').click();await selectUI(page.locator('#party-move-to'),'chest');await page.locator('[data-a="partyStockMoveDo"]').click();
 check('move modal transfers one unit only',await page.evaluate(id=>SW.S.rooms[0].party.storages.find(s=>s.id===id).items[0].bundle.root.qty===2&&SW.S.rooms[0].party.storages[0].items[0].bundle.root.qty===1,id));
 await page.locator('[data-a="partyDestroyAsk"][data-id="'+id+'"]').click();await page.locator('[data-a="partyDestroyDo"]').click();
 check('destruction untouched until explicit fate selected',await page.evaluate(()=>SW.S.rooms[0].party.storages.length===2));
 await selectUI(page.locator('select[id^="party-destroy-"]'),'chest');await page.locator('[data-a="partyDestroyDo"]').click();
 check('destruction preserves selected stock and removes only selected store',await page.evaluate(()=>SW.S.rooms[0].party.storages.length===1&&SW.S.rooms[0].party.storages[0].items.reduce((n,e)=>n+e.bundle.root.qty,0)===3));
 await page.evaluate(()=>{SW.mc();SW.S.rules.setting.carryRules=false;let h=SW.get('merge');h.ge.push({uid:'grav-limit',id:'gravPack',qty:1,slot:'',car:''},{uid:'weight-limit',id:'dagger',qty:300,slot:'',car:'grav-limit'});SW.save();SW.ui.tab='bag';SW.act.open(h.id);});
 await page.locator('[data-a="bagview"][data-v="grav:grav-limit"]').click();
 check('personal grav actual panel displays 150/150 kg and purchase cannot overflow',await page.locator('[data-layout-id="inventory-grav"]').innerText().then(x=>x.includes('150 / 150 кг'))&&await page.evaluate(()=>{let c=SW.cur(),money=c.money,x=SW.shopCommitQuantity(c,'dagger',1,false,'grav:grav-limit');return !x.ok&&SW.cur().money===money;}));
 check('zero uncaught errors',errors.length===0);
 console.log(count+' real browser b193 checks passed');
 }finally{if(browser)await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
