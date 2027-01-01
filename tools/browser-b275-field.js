'use strict';
// b275: ordinary Battle → learned powers → Apply, never open castModal directly.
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
   await page.goto(origin+'/index.html');await page.waitForFunction(()=>window.SW?.damageFieldLevel272&&SW.partyInit&&SW.castModal);
   // Only create a synthetic sheet; all field application is via normal clicks.
   await page.evaluate(()=>{const D=SW,c=D.norm(D.mk());c.id='field-ui275';c.name='Проверка поля';c.locked=true;c.xp=60;c.ed=[{id:'ab_magic',count:1}];c.pw=[{id:'damageField'}];c.sk.spellcasting=8;c.res.pp=25;D.S.chars=[c];D.act.open(c.id);D.save();});
   await page.locator('[data-a="tab"][data-t="cmb"]:visible').first().click();
   async function open(){
    const group=page.locator('details[data-compact-fold^="learned-powers215:"]');
    if(!await group.first().isVisible()){const dock=page.locator('[data-dock-btn="combat-powers"]:visible');if(await dock.count())await dock.first().click();}
    const visible=page.locator('details[data-compact-fold^="learned-powers215:"]:visible').first();await visible.waitFor({state:'visible'});
    if(await visible.getAttribute('open')===null)await visible.locator('summary').click();
    const button=visible.locator('.learned-power215 [data-a="quickcast"][data-id="damageField"]:visible');await button.click();
    await page.locator('#cp-roll').waitFor({state:'visible'});const modal=page.locator('.mbox:visible');const box=await modal.boundingBox();assert.ok(box&&box.x>=-1&&box.x+box.width<=width+1,'modal fits '+width);
    return modal;
   }
   const state=()=>page.evaluate(()=>{const c=SW.get('field-ui275'),e=c.res.effects.filter(e=>e.powerId==='damageField');return {pp:c.res.pp,count:e.length,level:SW.damageFieldLevel272(c),remain:e[0]?.remain||0,maintain:e[0]?.maintain||0};});
   assert.deepEqual(await state(),{pp:25,count:0,level:0,remain:0,maintain:0});let modal=await open();await modal.locator('button[data-a="mclose"]').filter({hasText:'Отмена'}).click();assert.equal(await page.locator('#cp-roll').count(),0);assert.equal((await state()).pp,25);assert.equal((await state()).count,0);
   modal=await open();await modal.locator('#cp-roll').fill('8');await modal.locator('#cp-final').check();if(await modal.locator('#cp-self').isVisible())await modal.locator('#cp-self').check();await modal.locator('[data-a="castapply"][data-id="damageField"]').click();
   assert.deepEqual(await state(),{pp:21,count:1,level:8,remain:3,maintain:1});assert.equal(await page.locator('#cp-roll').count(),0);
   await page.reload();await page.waitForFunction(()=>window.SW?.damageFieldLevel272&&SW.get('field-ui275'));assert.deepEqual(await state(),{pp:21,count:1,level:8,remain:3,maintain:1});
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+2),'no horizontal page overflow');console.log('PASS b275 '+width+' ordinary learned field click, cancel, one debit, F5');await page.close();
  }
 }finally{if(browser)await browser.close();server.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1;server.close()});
