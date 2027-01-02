'use strict';
// Manual/CI acceptance on an available Chromium. Actual app, loopback only,
// isolated browser context; no real providers, credentials, games or MQTT.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
let chromium;try{({chromium}=require('playwright'));}catch(e){if(e.code==='MODULE_NOT_FOUND'){console.log('SKIP Chromium: Playwright unavailable');process.exit(77);}throw e;}
const root=path.join(__dirname,'..');
const server=http.createServer((req,res)=>{
  const rel=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname).replace(/^\//,'')||'index.html';
  const f=path.resolve(root,rel);if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404);res.end();return;}
  const types={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.png':'image/png'};
  res.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'});res.end(fs.readFileSync(f));
});
async function run(browser,origin,width){
  const c=await browser.newContext({viewport:{width,height:844},serviceWorkers:'allow'});
  await c.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
  const p=await c.newPage(),fatal=[],sockets=[];
  p.on('pageerror',e=>fatal.push(String(e)));p.on('websocket',s=>sockets.push(s.url()));
  const click=async(a,id)=>p.locator('[data-a="'+a+'"]'+(id?'[data-id="'+id+'"]':'')).first().click();
  const w=p.locator('#cloud-wizard278'),fin=p.locator('#cloud-finance276');
  const wc=a=>w.locator('[data-wiz278="'+a+'"]').click();
  const boot=()=>p.waitForFunction(()=>window.SW_BUILD==='279'&&window.SW?.views?.list&&document.getElementById('boot')?.style.display==='none');
  const check=async(step)=>{
    assert.match(await w.innerText(),/Демонстрационный режим/);
    assert.equal(await w.locator('.wiz278').evaluate(e=>e.scrollWidth<=e.clientWidth+2),true,'wizard overflow '+width+' '+step);
    assert.equal(await p.locator('#md .mbox').evaluate(e=>e.scrollWidth<=e.clientWidth+2),true,'modal overflow '+width+' '+step);
    if(process.env.WIZARD_SCREENSHOT_DIR){
      fs.mkdirSync(process.env.WIZARD_SCREENSHOT_DIR,{recursive:true});
      await w.screenshot({path:path.join(process.env.WIZARD_SCREENSHOT_DIR,'b279-'+width+'-'+step+'.png')});
    }
  };
  await p.goto(origin+'/index.html');await boot();await click('netopen');await click('nettab','tr:cloud');await click('cloudsetup266');
  await w.locator('.wiz278').waitFor();await check(1);await wc('next');await check(2);
  assert.equal(await w.locator('input[type="password"]').count(),0);
  assert.match(await w.innerText(),/Реальная авторизация и проверка прав недоступны/);
  await wc('next');await check(3);
  await w.locator('#wiz278-budget').fill('55,25');await wc('preflight');await wc('next');await check(4);
  await wc('approve');await wc('confirm');await check('approval');await wc('start');await check('partial');
  await wc('continue');await wc('confirm');await check('ready');
  await wc('stop');await wc('confirm');await wc('resume');await wc('confirm');await check('resume');
  await wc('cleanup');await check('cleanup-confirm');await wc('confirm');await check('cleaned');
  await click('cloudstart266');await click('cloudissue266');const code=await p.locator('#cloud-invite266').inputValue();
  await click('nettab','guest');await fin.locator('.fin276-player').waitFor();assert.equal(await w.count(),0);
  await p.locator('#cloud-code266').fill(code);await click('cloudpreview266');await p.locator('[data-a="cloudconfirm266"]').waitFor();
  await click('nettab','host');await fin.locator('.fin276').waitFor();
  await p.waitForFunction(async()=>!!navigator.serviceWorker.controller&&(await Promise.all(['financial-demo','financial-fixtures','provisioning-wizard','provisioning-fixtures'].map(async n=>!!(await (await caches.open('swdeluxe279')).match(new URL('cloud/'+n+'.mjs',location.href).href))))).every(Boolean));
  await c.setOffline(true);await p.reload({waitUntil:'domcontentloaded'});await boot();
  await click('netopen');await click('nettab','tr:cloud');await click('nettab','host');await click('cloudsetup266');
  await w.locator('.wiz278').waitFor();assert.match(await w.innerText(),/Демо-ресурсы удалены/);await check('offline-F5');
  await wc('new');await wc('next');await wc('next');
  await w.locator('#wiz278-scenario').selectOption('unknown');
  await wc('preflight');await wc('next');await wc('approve');await wc('confirm');await wc('start');
  assert.match(await w.innerText(),/Результат неизвестен/);
  assert.equal(await w.locator('[data-wiz278="continue"]').count(),0);
  await wc('offline');assert.equal(await w.locator('[data-wiz278="recover"]').count(),0);
  await wc('offline');await wc('recover');await check('recovered');
  assert.match(await w.innerText(),/Никаких новых операций/);
  assert.equal(await w.locator('[data-wiz278="continue"]').count(),1);
  assert.equal(await p.evaluate(()=>!!SW.net.online.state.active),false);
  assert.deepEqual(sockets,[]);
  assert.equal(fatal.length,0,JSON.stringify(fatal));
  console.log('PASS real b279 '+width+'px, five wizard steps, recovery, QR/player, F5/offline, no overflow');await c.close();
}
(async()=>{let b;try{
  try{b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined});}
  catch(e){if(/Executable doesn't exist|not found|ENOENT|Failed to launch/.test(String(e))){console.log('SKIP Chromium:',String(e).split('\n')[0]);process.exitCode=77;return;}throw e;}
  await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
  for(const width of [390,1280])await run(b,origin,width);
}finally{if(b)await b.close();if(server.listening)server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
