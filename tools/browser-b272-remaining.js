'use strict';
// Manual/CI browser acceptance: isolated synthetic profiles, no external traffic.
// In environments without Chromium exits 77 (not a PASS).
const assert=require('node:assert/strict'),http=require('node:http'),path=require('node:path'),fs=require('node:fs');
let chromium;try{({chromium}=require('playwright'));}catch(e){console.error('SKIP Playwright unavailable');process.exit(77);}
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
   await page.goto(origin+'/index.html');await page.waitForFunction(()=>window.SW?.lightAreasFor272&&SW.partyInit&&SW.castModal);

   await page.evaluate(()=>{
    const D=SW,c=D.norm(D.mk());c.id='synthetic';c.name='Проверка b272';c.locked=true;c.xp=60;c.ed=[{id:'ab_magic',count:1}];
    c.at.strength=8;c.at.vigor=8;c.pw=[{id:'light'},{id:'damageField'},{id:'shapeChange'}];c.sk.spellcasting=8;c.res.pp=25;
    c.ge=[{id:'peacemaker',uid:'pistol-sample',qty:1,slot:'hand1',mag:3,magMax:6},{id:'dagger',uid:'dagger-sample',qty:1,slot:'hand2'},{id:'medium',uid:'ammo-sample',qty:1,slot:'',left:20}];
    D.S.chars=[c];D.act.open(c.id);D.gameClockLocal(c,{type:'clockInit',day:1,time:'08:00'});D.S.tableScene={rev:1,name:'Ночь',light:-4,weather:'',surface:''};D.save();
   });
   await page.locator('[data-a="tab"][data-t="cmb"]').first().click();
   async function openPower(id){
    const dock=page.locator('[data-dock-btn="combat-powers"]:visible');let ability=page.locator('[data-a="quickcast"][data-id="'+id+'"]:visible');
    if(!await ability.count()&&await dock.count())await dock.first().click();
    if(!await ability.count())await page.locator('summary:visible').filter({hasText:'Изученные силы'}).first().click();
    await ability.first().click();await page.locator('#cp-roll').fill('8');await page.locator('#cp-final').check();
    if(await page.locator('#cp-self').isVisible())await page.locator('#cp-self').check({force:true});
    const modal=await page.locator('.mbox').boundingBox();assert.ok(modal&&modal.x>=-1&&modal.x+modal.width<=width+1,'modal fits '+width);
   }
   await openPower('light');
   await page.locator('#cp-special-mode239').selectOption('light');
   await page.locator('[data-a="castapply"][data-id="light"]').click();
   assert.equal(await page.evaluate(()=>SW.lightAreasFor272(SW.get('synthetic')).filter(x=>x.mode==='light').length),1);
   await openPower('light');await page.locator('#cp-special-mode239').selectOption('dark');
   await page.locator('[data-a="castapply"][data-id="light"]').click();
   assert.equal(await page.evaluate(()=>SW.lightAreasFor272(SW.get('synthetic')).length),2);
   await openPower('damageField');
   await page.locator('[data-a="castapply"][data-id="damageField"]').click();
   assert.equal(await page.evaluate(()=>SW.damageFieldLevel272(SW.get('synthetic'))),8);
   await page.evaluate(()=>SW.act.transformDo('shapeChange',SW.transformOpts().find(x=>x.m.atk?.length).id,{outcome:'success',roll:4}));
   assert.ok(await page.evaluate(()=>SW.formOf(SW.get('synthetic'))?.id));
   assert.ok(await page.locator('[data-a="formAttack272"]').count(),'natural attack action shown');
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+2),'no horizontal page overflow');
   await page.reload();await page.waitForFunction(()=>window.SW?.lightAreasFor272&&SW.get('synthetic'));
   assert.equal(await page.evaluate(()=>SW.lightAreasFor272(SW.get('synthetic')).length),2);
   assert.equal(await page.evaluate(()=>SW.damageFieldLevel272(SW.get('synthetic'))),8);
   assert.ok(await page.evaluate(()=>SW.formOf(SW.get('synthetic'))?.id));
   console.log('PASS b272 '+width+' physical casts, exact area/field/form, F5');
   await page.close();
  }
 }finally{if(browser)await browser.close();server.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1;server.close()});
