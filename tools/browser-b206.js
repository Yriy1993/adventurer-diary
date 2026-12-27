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
 const info=await page.evaluate(()=>{let D=SW;return ['battery','potionHeal','dagger','cargoPants','rigBelt','beltPouch','shortSword','backpack'].map(x=>[x,D.gd(x)?.sz,D.gd(x)?.zoneCaps]);});console.log('catalogue',JSON.stringify(info));
 let setup=await page.evaluate(()=>{let D=SW,c=D.norm(D.mk());c.id='pocket206';c.name='Контроль';c.locked=true;c.money=10000;c.at.strength=6;D.S.chars=[c];D.ui.id=c.id;D.ui.v='editor';D.ui.tab='bag';D.S.rules.setting.carryRules=true;D.S.rules.sp.carryRules={pockets:6,beltSlots:0};c.ge=[{uid:'legacyBattery',id:'battery',qty:12,left:288,cap:288,slot:'pocket',instance:false,ov:{w:0.5}}];D.touch(c);D.act.open(c.id);return {pockets:D.pocketIds(c),size:D.gd('battery').sz,rows:c.ge.map(g=>[g.uid,g.qty,g.left,g.pocketId,g.slot])};});console.log('migration',JSON.stringify(setup));
 check('real migration preserves 12 batteries 288 charges and distinct IDs',await page.evaluate(()=>{let c=SW.get('pocket206');return c.ge.reduce((a,g)=>a+g.qty,0)===12&&c.ge.reduce((a,g)=>a+g.left,0)===288&&new Set(c.ge.map(g=>g.pocketId)).size>=2&&c.ge.every(g=>g.slot==='pocket');}));
 await page.reload();await page.waitForFunction(()=>window.SW&&SW.partyTest&&SW.get('pocket206'));
 check('real F5 idempotent physical pockets',await page.evaluate(rows=>JSON.stringify(SW.get('pocket206').ge.map(g=>[g.uid,g.qty,g.left,g.pocketId,g.slot]))===JSON.stringify(rows),setup.rows));
 let state=await page.evaluate(()=>{
  let D=SW,c=D.get('pocket206'),out=[],z=D.ZONES.find(z=>z.id==='pocket'),back=D.ZONES.find(z=>z.id==='back');
  let qty=c.ge.reduce((n,g)=>n+g.qty,0),left=c.ge.reduce((n,g)=>n+g.left,0);
  let merged=D.mergeStacks(c);out.push(['different physical pockets never merge',merged===0&&c.ge.reduce((n,g)=>n+g.qty,0)===qty&&c.ge.reduce((n,g)=>n+g.left,0)===left]);
  c.ge=[];let battery=D.gd('battery'),lim=D.pocketLimits(c),max=lim[battery.sz],dest='pocket:base-0',r=D.shopCommitQuantity(c,'battery',max,false,dest);
  c=D.get('pocket206');out.push(['actual strict purchase in chosen pocket',r.ok&&c.ge[0].pocketId==='base-0'&&c.ge[0].qty===max]);let money=c.money;
  r=D.shopCommitQuantity(c,'battery',1,false,dest);c=D.get('pocket206');out.push(['capacity refusal atomic no money loss',!r.ok&&c.money===money&&c.ge.length===1]);
  let first=c.ge[0];r=D.inventorySplit(c,first.uid,1,'same');c=D.get('pocket206');out.push(['same pocket split preserves occupancy',r.ok&&c.ge.length===2&&D.zoneCount(c,'pocket')===1&&c.ge.reduce((n,g)=>n+g.qty,0)===max]);
  let mm=D.mergeStacks(c);out.push(['same pocket explicit merge',mm===1&&c.ge.length===1&&c.ge[0].qty===max]);D.touch(c);
  r=D.inventorySplit(c,c.ge[0].uid,1,'move','pocket:base-1');c=D.get('pocket206');out.push(['split moves exact one into other physical pocket',r.ok&&c.ge.some(g=>g.pocketId==='base-1'&&g.qty===1)&&D.zoneCount(c,'pocket')===2]);
  c.ge.push({uid:'pants-test',id:'cargoPants',qty:1,slot:'worn'});D.touch(c);out.push(['cargo pants add four stable pockets',D.zoneCap(c,z)===10&&D.pocketIds(c).includes('ext-pants-test-0')]);
  r=D.shopCommitQuantity(c,'battery',1,true,'pocket:ext-pants-test-0');c=D.get('pocket206');out.push(['purchase into extender pocket',r.ok&&c.ge.some(g=>g.pocketId==='ext-pants-test-0')]);
  for(let i=0;i<6;i++){let id='base-'+i,fit=D.pocketFit(c,D.gd('battery'),3,id);if(fit)c.ge.push({uid:'filler'+i,id:'battery',qty:fit,left:24*fit,slot:'pocket',pocketId:id});}c.ge.find(g=>g.uid==='pants-test').slot='';D.touch(c);out.push(['extender removal safely recovers',c.ge.some(g=>g.slot==='pocketRecovery'&&g.qty===1)&&!c.ground.length&&D.zoneCap(c,z)===6]);
  let recovery=c.ge.find(g=>g.slot==='pocketRecovery');out.push(['recovery cannot be ammo pool',!D.pools(c,'battery').some(g=>g.uid===recovery.uid)]);
  let backs=[];for(let st of [4,6,8,10,12]){c.at.strength=st;backs.push(D.zoneCap(c,back));}out.push(['historical strength back limits 1 1 2 2 3',JSON.stringify(backs)==='[1,1,2,2,3]']);
  D.touch(c);D.ui.tab='bag';D.act.open(c.id);return out;
 });
 for(const [msg,v] of state)check(msg,!!v);
 check('recovery area visibly labelled',await page.locator('text=Восстановление карманов').count()===1);
 await page.reload();await page.waitForFunction(()=>window.SW&&SW.partyTest&&SW.get('pocket206'));
 check('recovery persists F5 without ground TTL',await page.evaluate(()=>SW.get('pocket206').ge.some(g=>g.slot==='pocketRecovery'&&g.pocketRecovery)&&!SW.get('pocket206').ground.length));
 const extra=await page.evaluate(()=>{
  let D=SW,c=D.get('pocket206'),out=[];c.ge=[{uid:'legacy36',id:'battery',qty:6,left:36,cap:144,slot:'pocket'},{uid:'legacy24',id:'battery',qty:6,left:24,cap:144,slot:'pocket'}];D.touch(c);
  out.push(['partial 36/24 charges and qty12 exact',c.ge.reduce((a,g)=>a+g.qty,0)===12&&c.ge.reduce((a,g)=>a+g.left,0)===60&&c.ge.reduce((a,g)=>a+g.cap,0)===288&&new Set(c.ge.map(g=>g.pocketId)).size===4]);
  let a={uid:'a',id:'backpack',qty:1,slot:'worn'},b={uid:'b',id:'backpack',qty:1,slot:'',car:'a'},cc={uid:'cc',id:'backpack',qty:1,slot:'',car:'b'},d={uid:'d',id:'backpack',qty:1,slot:''};
  c.ge=[a,b,cc,d];out.push(['depth three accepted, fourth denied, cycle denied',D.containerLinkWhy(c,cc,b)===''&&/трёх/.test(D.containerLinkWhy(c,d,cc))&&/себя/.test(D.containerLinkWhy(c,a,cc))]);
  let state=JSON.stringify(c.ge);out.push(['depth validation leaves graph unchanged',JSON.stringify(c.ge)===state]);
  c.ge=[{uid:'belt-ext',id:'rigExo',qty:1,slot:'worn'},{uid:'belt-item',id:'dagger',qty:1,slot:'belt'}];D.touch(c);c.ge[0].slot='';D.touch(c);out.push(['removed belt extender recovers direct quick item',c.ge.find(g=>g.uid==='belt-item').slot==='pocketRecovery'&&!c.ground.length]);
  c.ge=[];D.S.rules.setting.carryRules=false;let r=D.shopCommitQuantity(c,'battery',12,false,'pack');c=D.get('pocket206');out.push(['basic purchase ignores physical pocket rules',r.ok&&c.ge[0].qty===12&&!c.ge[0].pocketId&&!c.ground.length]);
  return out;
 });
 for(const [msg,v] of extra)check(msg,!!v);
 await page.evaluate(()=>{SW.ui.tab='bag';SW.act.open('pocket206');});
 const extra2=await page.evaluate(()=>{
  let D=SW,c=D.get('pocket206'),out=[];D.S.rules.setting.carryRules=true;c.ge=[];c.money=1000;let before=JSON.stringify(c.ge),money=c.money,save=Storage.prototype.setItem;
  try{Storage.prototype.setItem=function(k,v){if(k===D.KEY)throw Error('controlled storage failure');return save.call(this,k,v);};let res=D.shopCommitQuantity(c,'battery',1,false,'pocket:base-0');c=D.get('pocket206');out.push(['pocket purchase storage failure rolls back',!res.ok&&JSON.stringify(c.ge)===before&&c.money===money]);}
  finally{Storage.prototype.setItem=save;}
  c.ge=[];let now=Date.now();c.ground=[{uid:'oldTTL',id:'battery',qty:1,left:24,slot:'',landedAt:now-1200001},{uid:'newTTL',id:'battery',qty:1,left:24,slot:'',landedAt:now-1190000}];
  let original=Date.now;try{Date.now=()=>now;D.ui.tab='bag';D.act.open(c.id);out.push(['real-time ground TTL 20 minutes unchanged',c.ground.length===1&&c.ground[0].uid==='newTTL']);}finally{Date.now=original;}
  D.S.rules.setting.carryRules=false;D.render(true);out.push(['basic inventory does not display ground tab',!Array.from(document.querySelectorAll('[data-a="bagt"]')).some(x=>x.textContent.includes('На земле'))]);return out;
 });
 for(const [msg,v] of extra2)check(msg,!!v);
 for(const w of [320,360,390,430,1280]){await page.setViewportSize({width:w,height:800});await page.evaluate(()=>SW.render(true));check('inventory width '+w,await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));}
 check('no page errors',errors.length===0);console.log(passed+' passed, '+failed+' failed');if(failed)process.exitCode=1;
 }finally{if(browser)await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
