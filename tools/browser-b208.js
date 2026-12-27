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

 let result=await page.evaluate(()=>{let D=SW,c=D.norm(D.mk());c.id='site208';c.name='Контроль';c.locked=true;c.at.strength=6;c.money=1000;D.S.chars=[c];D.ui.id=c.id;D.ui.v='editor';D.ui.tab='bag';D.S.rules.setting.carryRules=true;
 let z=id=>D.ZONES.find(x=>x.id===id),out=[];out.push(['expanded defaults 3 pockets / 2 belt',D.pocketIds(c).length===3&&D.zoneCap(c,z('belt'))===2]);
 c.ge=[{uid:'pack',id:'backpack',qty:1,slot:'worn'},{uid:'knife',id:'dagger',qty:1,car:'pack',slot:'',ov:{def:{w:0,n:'Личный клинок'}}}];
 out.push(['d6 worn backpack consumes its back slot',D.zoneCap(c,z('back'))===1&&D.zoneCount(c,'back')===1]);c.at.strength=8;out.push(['d8 worn backpack leaves exactly one',D.zoneCap(c,z('back'))-D.zoneCount(c,'back')===1]);
 c.ge.push({uid:'pants',id:'cargoPants',qty:1,slot:'worn'});out.push(['cargo pants seven stable pockets',D.pocketIds(c).length===7]);out.push(['large weapon barred from ordinary belt',!D.zoneFits(c,z('belt'),{c:'melee',sz:'l'})]);
 c.ge=[{uid:'a',id:'battery',qty:3,left:72,slot:'pocket',pocketId:'base-3'},{uid:'b',id:'battery',qty:3,left:72,slot:'pocket',pocketId:'base-4'},{uid:'d',id:'battery',qty:3,left:72,slot:'pocket',pocketId:'base-5'},{uid:'excess',id:'battery',qty:3,left:72,slot:'pocket',pocketId:'base-1'}];D.touch(c);out.push(['6 to 3 migrates into free cells and permanent overflow',c.ge.filter(g=>g.slot==='pocket').reduce((n,g)=>n+g.qty,0)===9&&c.ge.filter(g=>g.slot==='pocketRecovery').reduce((n,g)=>n+g.qty,0)===3&&c.ge.reduce((n,g)=>n+g.left,0)===288&&!c.ground.length]);
 c.ge=[{uid:'pack',id:'backpack',qty:1,slot:'worn'},{uid:'knife',id:'dagger',qty:1,car:'pack',slot:'',ov:{def:{w:0,n:'Личный клинок'}}}];c.at.strength=6;D.touch(c);D.act.open(c.id);return out;
 });for(const [msg,v] of result)check(msg,!!v);
 await page.evaluate(()=>SW.act.placeLeaveAsk('pack'));check('explicit leave confirmation',await page.locator('#md [data-a="mok"]').count()===1);
 await page.locator('#md [data-a="mok"]').click();check('left tree excluded from carried gear, no ground expiry',await page.evaluate(()=>{let c=SW.get('site208');return !c.ge.length&&!c.ground.length&&c.placeState.assets[0].bundle.flat[0].uid==='knife';}));
 await page.reload();await page.waitForFunction(()=>window.SW&&SW.partyTest&&SW.get('site208'));await page.evaluate(()=>{SW.ui.tab='bag';SW.act.open('site208');});
 check('left place survives actual F5 and visible panel',await page.locator('summary').filter({hasText:'Оставленное имущество'}).count()===1);
 await page.locator('summary').filter({hasText:'Оставленное имущество'}).click();await page.locator('[data-a="placeRecover"]').click();check('recover exact root, child, uid and mods in valid worn carrier',await page.evaluate(()=>{let c=SW.get('site208');return c.ge.some(g=>g.uid==='pack'&&g.slot==='worn')&&c.ge.some(g=>g.uid==='knife'&&g.car==='pack'&&g.ov.def.w===0)&&c.placeState.assets.length===0;}));
 check('pockets in one foldable group',await page.locator('summary').filter({hasText:'Карманы ·'}).count()===1);
 await page.evaluate(()=>{let D=SW,c=D.get('site208');D.S.rules.setting.carryRules=false;c.ge=[{uid:'simple',id:'dagger',qty:3,slot:'pocket'}];D.touch(c);D.render(true);});
 check('basic save remains simple without physical IDs',await page.evaluate(()=>{let c=SW.get('site208');return !c.ge[0].pocketId&&c.ge[0].qty===3&&SW.pocketCount(c)===3&&SW.beltCount(c)===4;}));
 for(const w of [320,360,390,430,1280]){await page.setViewportSize({width:w,height:800});await page.evaluate(()=>SW.render(true));check('inventory width '+w,await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));}
 check('no page errors',errors.length===0);console.log(passed+' passed, '+failed+' failed');if(failed)process.exitCode=1;
 }finally{if(browser)await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
