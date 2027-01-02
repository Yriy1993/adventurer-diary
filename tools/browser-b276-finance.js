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
  const p=await c.newPage();const fatal=[];p.on('pageerror',e=>fatal.push(String(e)));
  const click=async(action,id)=>p.locator('[data-a="'+action+'"]'+(id?'[data-id="'+id+'"]':'')).first().click();
  const fin=p.locator('#cloud-finance276');const fclick=a=>fin.locator('[data-fin276="'+a+'"]').click();
  await p.goto(origin+'/index.html');await p.waitForFunction(()=>window.SW_BUILD==='279'&&window.SW?.views?.list&&document.getElementById('boot')?.style.display==='none');
  await click('netopen');await click('nettab','tr:cloud');
  await fin.locator('.fin276').waitFor();
  assert.match(await fin.innerText(),/Демо — не подключено к реальному аккаунту/);
  assert.equal(await fin.locator('details').evaluate(e=>e.open),false);
  await fin.locator('summary').click();
  await fin.locator('#finance-reserve277').fill('0.35');await fclick('reserve');
  await fin.locator('#finance-warn1277').fill('65');await fin.locator('#finance-warn2277').fill('85');await fclick('thresholds');
  await fin.locator('#finance-scenario276').selectOption('lost');
  assert.match(await fin.innerText(),/Неизвестен результат операции/);
  assert.equal(await fin.locator('[data-fin276="resume"]').isDisabled(),true);
  await fclick('recover');await fin.getByText('Ничего не отправлено.',{exact:false}).waitFor();
  await fclick('resume');await fin.locator('.fin276-confirm').waitFor();
  await fclick('confirm');await fin.getByText('Очередь не отправлена.',{exact:false}).waitFor();
  assert.equal(await fin.locator('.fin276').evaluate(e=>e.scrollWidth<=e.clientWidth+2),true);
  assert.equal(await p.locator('#md .mbox').evaluate(e=>e.scrollWidth<=e.clientWidth+2),true);
  if(process.env.FINANCE_SCREENSHOT_DIR){
    fs.mkdirSync(process.env.FINANCE_SCREENSHOT_DIR,{recursive:true});
    await fin.screenshot({path:path.join(process.env.FINANCE_SCREENSHOT_DIR,'b279-master-'+width+'.png')});
  }
  await click('cloudstart266');await click('cloudissue266');
  const code=await p.locator('#cloud-invite266').inputValue();
  await click('nettab','guest');await fin.locator('.fin276-player').waitFor();
  const txt=await fin.innerText();assert.match(txt,/Моя демо-очередь/);assert.doesNotMatch(txt,/К оплате|Прогноз|finance-demo-account|₽/);
  await p.locator('#cloud-code266').fill(code);await click('cloudpreview266');await p.locator('[data-a="cloudconfirm266"]').waitFor();
  await click('nettab','host');await fin.locator('.fin276').waitFor();
  // Normal app reopen, preserved isolated demo storage. Precache proof/offline startup.
  await p.waitForFunction(async()=>!!navigator.serviceWorker.controller&&(await Promise.all(['financial-demo','financial-fixtures'].map(async n=>!!(await (await caches.open('swdeluxe279')).match(new URL('cloud/'+n+'.mjs',location.href).href))))).every(Boolean));
  await p.reload();await p.waitForFunction(()=>window.SW_BUILD==='279'&&window.SW?.views?.list&&document.getElementById('boot')?.style.display==='none');
  await click('netopen');await click('nettab','tr:cloud');await click('nettab','host');await fin.locator('.fin276').waitFor();
  await fin.locator('summary').click();assert.match(await fin.innerText(),/1 ожидают \/ 1 подтверждено/);
  await c.setOffline(true);
  await p.reload({waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.SW_BUILD==='279'&&window.SW?.views?.list&&document.getElementById('boot')?.style.display==='none');
  await click('netopen');await click('nettab','tr:cloud');await click('nettab','host');await fin.locator('.fin276').waitFor();
  assert.equal(fatal.length,0,JSON.stringify(fatal));
  console.log('PASS real b279 '+width+'px, GM/player, QR, F5 and offline finance ESM');
  await c.close();
}
(async()=>{let b;try{
  try{b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined});}
  catch(e){if(/Executable doesn't exist|not found|ENOENT|Failed to launch/.test(String(e))){console.log('SKIP Chromium:',String(e).split('\n')[0]);process.exitCode=77;return;}throw e;}
  await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
  for(const width of [390,1280])await run(b,origin,width);
}finally{if(b)await b.close();if(server.listening)server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
