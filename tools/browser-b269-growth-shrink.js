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
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+2),'no horizontal page overflow');
   console.log('PASS b269 '+width+' physical cast, cost, modal fit and resulting stats');
   await page.close();
  }
 }finally{if(browser)await browser.close();server.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1;server.close()});
