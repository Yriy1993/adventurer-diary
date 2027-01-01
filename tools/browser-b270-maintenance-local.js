'use strict';
// Manual/CI browser acceptance: isolated synthetic profiles, no external traffic.
// In environments without Chromium exits 77 (not a PASS).
const assert=require('node:assert/strict'),http=require('node:http'),path=require('node:path'),fs=require('node:fs');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),types={'.js':'text/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml','.png':'image/png','.webmanifest':'application/manifest+json'};
const server=http.createServer((req,res)=>{
 const file=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404).end();return;}
 res.setHeader('content-type',types[path.extname(file)]||'application/octet-stream');fs.createReadStream(file).pipe(res);
});
async function run(){
 await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
 try {
  try {browser=await chromium.launch(process.env.SW_CHROMIUM_PATH?{executablePath:process.env.SW_CHROMIUM_PATH}:{})}
  catch(e){console.error('SKIP Chromium launch:',String(e).split('\n')[0]);process.exitCode=77;return}
  const origin='http://127.0.0.1:'+server.address().port;
  for(const width of [390,1280]){
   const page=await browser.newPage({viewport:{width,height:844},serviceWorkers:'block'});
   await page.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
   await page.goto(origin+'/index.html');await page.waitForFunction(()=>window.SW?.growthInfo269&&SW.partyInit&&SW.castModal);
   await page.evaluate(()=>{
    const D=SW,c=D.norm(D.mk());c.id='synthetic';c.name='Проверка роста';c.locked=true;c.xp=20;c.ed=[{id:'ab_magic',count:1}];
    c.at.strength=8;c.at.vigor=8;c.pw=[{id:'growthShrink'}];c.sk.spellcasting=8;c.res.pp=20;
    D.S.chars=[c];D.act.open(c.id);
   });
   await page.locator('[data-a="tab"][data-t="cmb"]').first().click();
   const dock=page.locator('[data-dock-btn="combat-powers"]:visible');if(await dock.count())await dock.first().click();
   assert.equal(await page.evaluate(()=>SW.maintenanceMemo270(SW.get('synthetic'))),'','empty memo has no maintenance section');
   const ability=page.locator('[data-a="quickcast"][data-id="growthShrink"]:visible');
   if(!await ability.count())await page.locator('summary:visible').filter({hasText:'Изученные силы'}).first().click();
   await ability.first().click();
   await page.locator('#cp-roll').fill('8');await page.locator('#cp-final').check();
   await page.locator('#cp-special-mode239').selectOption('grow');await page.locator('#cp-special-units239').fill('2');
   if(await page.locator('#cp-self').isVisible())await page.locator('#cp-self').check({force:true});
   await page.locator('#growth-cost269').filter({hasText:'4 ОС'}).waitFor();
   const modal=await page.locator('.mbox').boundingBox();assert.ok(modal&&modal.x>=-1&&modal.x+modal.width<=width+1,'modal fits '+width);
   await page.locator('[data-a="castapply"][data-id="growthShrink"]').click();
   const state=await page.evaluate(()=>{const c=SW.get('synthetic'),d=SW.dv(c);return {pp:c.res.pp,size:d.size,tough:d.tough,str:SW.atEff(c,'strength'),effects:c.res.effects.map(x=>({steps:x.sizeSteps269,remain:x.remain,maintain:x.maintain}))};});
   assert.deepEqual(state,{pp:16,size:2,tough:8,str:12,effects:[{steps:2,remain:3,maintain:2}]});
   const settings=page.locator('[data-a="maintenanceConfig270"]:visible').first();
   await settings.click();
   await page.locator('#maintenance270-auto').check();await page.locator('#maintenance270-reserve').fill('3');
   await page.locator('[data-a="maintenanceSave270"]:visible').click();
   let data=await page.evaluate(()=>SW.get('synthetic').res.effects[0].maintenance270);
   assert.equal(data.auto,true);assert.equal(data.reserve,3);
   await page.locator('[data-a="effextend"][data-rev]:visible').first().click();
   assert.equal(await page.evaluate(()=>SW.get('synthetic').res.pp),14);
   assert.equal(await page.evaluate(()=>SW.get('synthetic').res.effects[0].remain),4);
   const memo=page.locator('[data-layout-id="combat-memo"]');
   const memoDock=page.locator('[data-dock-btn="combat-memo"]:visible');if(await memoDock.count())await memoDock.first().click();
   if(!await memo.locator('[data-a="maintenanceConfig270"]:visible').count())await memo.locator('[data-a="memo"]:visible').click();
   await memo.locator('[data-a="effstop"]:visible').last().click();
   assert.equal(await page.evaluate(()=>SW.get('synthetic').res.effects.length),0);
   assert.equal(await page.evaluate(()=>SW.maintenanceMemo270(SW.get('synthetic'))),'');
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+2),'no horizontal page overflow');
   // Seed a synthetic host order card; invoke the actual existing order
   // memo button with an ordinary click, not its action handler.
   await page.evaluate(()=>{
     const D=SW,r={id:'ui270-room',name:'Проверка',players:[],npcs:[],battleVisible:true,battleEpoch:'ui270'};
     D.S.rooms.push(r);D.partyInit(r);const e=D.gmMake('Проверочный статблок','','',true);e.id='ui270-fighter';e.combatRoomId=r.id;e.size=0;
     D.S.gm.combat.push(e);const el=document.createElement('div');el.id='ui270-order-entry';el.innerHTML=D.orderMemoButton265(e,r);document.body.appendChild(el);
   });
   await page.locator('#ui270-order-entry [data-a="orderMemo265"]').click();
   assert.match(await page.locator('#order-memo-live265').innerText(),/Активных эффектов и призывов в памятке нет/);
   await page.locator('#md button[data-a="mclose"]').click();
   await page.evaluate(()=>{
     const D=SW,r=D.S.rooms.find(x=>x.id==='ui270-room'),e=D.find(D.S.gm.combat,'ui270-fighter'),id='ui270-effect';
     const row={id,requestId:id,did:'master',heroId:'synthetic',sender:'Мастер',target:e.id,name:e.name,powerId:'growthShrink',powerKind:'effect',roll:4,note:'special239:grow:1',status:'applied',epoch:r.battleEpoch,damage:0,ap:0,
       maintenance270:{target:{kind:'fighter',id:e.id},cast:id,phase:'active',friendly:false,cost:2,period:1,remain:3,rev:1,auto:false,reserve:0,request:''}};
     r.battleDamageRequests=[row];e.protectionEffects266=[{id,powerId:'growthShrink',sizeSteps269:1,remain:3,maintenanceLink270:{id,room:r.id,rev:1}}];
     document.getElementById('ui270-order-entry').innerHTML=D.orderMemoButton265(e,r);
   });
   await page.locator('#ui270-order-entry [data-a="orderMemo265"]').click();
   await page.locator('#order-memo-live265 [data-a="maintenanceGMStop270"]').click();
   assert.equal(await page.evaluate(()=>SW.find(SW.S.gm.combat,'ui270-fighter').protectionEffects266.length),0);

   console.log('PASS b270 candidate '+width+' physical cast, controls, round memo and removal');
   await page.close();
  }
 }finally{if(browser)await browser.close();server.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1;server.close()});
