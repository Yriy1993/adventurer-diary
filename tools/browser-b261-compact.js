'use strict';
// Browser regression of compact condition fields; no external network.
const assert=require('node:assert/strict'),http=require('node:http'),path=require('node:path'),fs=require('node:fs');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),types={'.js':'text/javascript','.css':'text/css','.html':'text/html'};
const server=http.createServer((req,res)=>{const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404).end();return;}res.setHeader('content-type',types[path.extname(f)]||'application/octet-stream');fs.createReadStream(f).pipe(res);});
(async()=>{let b;try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 b=await chromium.launch();const p=await b.newPage({viewport:{width:320,height:844},serviceWorkers:'block'}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));await p.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
 await p.goto(origin+'/index.html');await p.waitForFunction(()=>window.SW?.sceneConditionFields);
 const render=async(melee,hidden=false,known=null)=>p.evaluate(({melee,hidden,known})=>SW.modal(SW.mh('Условия атаки',SW.sceneConditionFields('b261',null,hidden,known,melee),'')),{melee,hidden,known});
 for(const w of [320,390,1280]){
  await p.setViewportSize({width:w,height:844});await render(false);
  const fields=p.locator('.scene-target-controls');await fields.waitFor();
  const g=await fields.evaluate(el=>({columns:getComputedStyle(el).gridTemplateColumns.split(' ').length,width:el.clientWidth,scroll:el.scrollWidth,doc:document.documentElement.scrollWidth,viewport:innerWidth,cover:el.querySelector('.scene-cover261').getBoundingClientRect().right,light:el.querySelector('select[name="b261-light"]').getBoundingClientRect().left}));
  assert.equal(g.columns,2);assert.ok(g.scroll<=g.width+1&&g.doc<=g.viewport+1,JSON.stringify(g));assert.ok(g.cover<=g.light);
  await p.locator('#b261-distance').fill('12');await p.locator('label.scene-pill:has(input[name="b261-cover"][value="-4"])').click();
  await p.locator('label.scene-pill:has(input[name="b261-size"][value="2"])').click();
  for(const range of ['auto','0','-2','-4'])for(const light of ['auto','0','-1','-2','-4','-6']){
   await p.locator('[name="b261-range"]').selectOption(range);await p.locator('[name="b261-light"]').selectOption(light);
   assert.deepEqual(await p.evaluate(()=>SW.sceneReadCondition('b261')),{distance:12,range:range==='auto'?range:Number(range),cover:-4,light:light==='auto'?light:Number(light),size:2});
  }
  if(process.env.UI_SHOTS)await p.screenshot({path:process.env.UI_SHOTS+'/conditions-'+w+'.png'});
  await render(true,true);assert.equal(await p.locator('select[name="b261-range"]').count(),0);
  assert.equal(await p.locator('#b261-distance').isVisible(),false);assert.equal(await p.evaluate(()=>SW.sceneReadCondition('b261').range),0);assert.equal(await p.evaluate(()=>SW.sceneReadCondition('b261').size),'auto');
  await render(false,false,2);assert.equal(await p.evaluate(()=>SW.sceneReadCondition('b261').size),'auto');
  console.log('PASS '+w+'px two-column layout, every range/light option, cover/size, hidden size and melee');
 }
 assert.deepEqual(errors,[]);
 }finally{if(b)await b.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;server.close();});
