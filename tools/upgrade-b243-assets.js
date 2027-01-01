'use strict';
// Actual old-build -> current-build migration, independent profiles. Old cache-first worker may
// redirect during refresh; reopen a same-origin tab in the *same* profile if needed. No cache or save clearing by the harness.
const assert=require('node:assert/strict'),http=require('node:http'),path=require('node:path'),fs=require('node:fs'),os=require('node:os'),{spawnSync}=require('node:child_process');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),types={'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.svg':'image/svg+xml'};
const revisions={274:'cf60d6cf8c70dbfcb5c9d3374c867b7f79e9a6a4',273:'4d390030be249219dc406425e1b8fe259de19f8d',272:'0aeef52761c13eed742f3b4a7ea59b9a1184ce47',267:'222d4ed07b58dbac3e04fd1314bd9671afa52aeb',266:'46bac2bedc5c5feec45198c15ad4090336ebe3d4',265:'f6cbd9b09ec3d3d6be219c8e981f558d8e8bfed1',264:'b091deaa061f51ac58cc4cf97f01ab4ee7b7deaf',262:'00b5de01fe2051f5ac3efd8a8fff636b53de069c',261:'c9894eaf90215dfa495ce39238f95271bd11a8ef',259:'4c47c48f8b055f5f8eb958e86b8d780b8a5743b6',258:'f118774c296592a60d432d1d73e0ee99ef0fef21',256:'62ba9532bcc4d1ff7e434e48191845868472e21c',255:'9c21aac7e2f813667819c5c843e91559d2a20c8a',254:'7641e23592936db2b694201103f7c279b3f6f21a',252:'4abf8c7d06517ca4b0f9f9a5aefb6afb6672cb83',251:'d66be7eac95cf2694949ec97ee8393bb5061e971',211:'67793356150a7e6042b683400d5452c859faa1bc',242:'cb1be8de43f7f91e6d5ca814afd2721124feabae',246:'1a64ccd650e77ccbdadd071701cab57340af825f',247:'bacac1c0b2f6a79f3f000c124479b156f8e2d495',248:'a756457ebe94c263e64e069484bb014461424d83',249:'0ceac2305780ef6d89f2eb10ca6924483826345a'},current=process.env.BROWSER_BUILD||'243',pwa=process.env.UPGRADE_NO_PWA!=='1';
let serving=root;const temp=fs.mkdtempSync(path.join(os.tmpdir(),'diary-upgrade-'));
const server=http.createServer((req,res)=>{const dir=serving,f=path.resolve(dir,'.'+new URL(req.url,'http://localhost').pathname);if(!f.startsWith(dir+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404).end();return;}res.setHeader('content-type',types[path.extname(f)]||'application/octet-stream');res.setHeader('cache-control','no-store');fs.createReadStream(f).pipe(res);});
function extract(build,sha){let dest=path.join(temp,String(build));fs.mkdirSync(dest);let a=spawnSync('git',['-C',root,'archive',sha],{maxBuffer:128*1024*1024});if(a.status!==0)throw Error('Missing local Git object '+sha+': '+a.stderr);let b=spawnSync('tar',['-xf','-','-C',dest],{input:a.stdout,maxBuffer:128*1024*1024});if(b.status!==0)throw Error(String(b.stderr));return dest;}
async function cloudDemo(page,build,width){
  await page.setViewportSize({width,height:844});
  const modal=page.locator('#md');
  const button=(action,id)=>modal.locator('[data-a="'+action+'"]'+(id?'[data-id="'+id+'"]':'')).first();
  const open=page.locator('[data-a="netopen"]:visible').first();
  await open.click({timeout:8000});
  await button('nettab','tr:cloud').click({timeout:8000});
  await button('nettab','host').click();
  assert.match(await modal.innerText(),/Облако пока не настроено/);
  await button('cloudstart266').click();
  await button('cloudissue266').click();
  const ticket=await modal.locator('#cloud-invite266').inputValue();
  assert.match(ticket,/^SWCLOUD1:DEMO:[0-9a-f]{24}$/);
  await modal.locator('#cloud266-panel .qrwrap svg').waitFor();
  await button('nettab','guest').click();
  await modal.locator('#cloud-code266').fill(ticket);
  await button('cloudpreview266').click();
  assert.match(await modal.innerText(),/Учебная кампания/);
  await button('cloudconfirm266').click();
  await modal.getByText('Демо: Подключено',{exact:true}).waitFor({timeout:5000});
  assert.equal(await page.evaluate(()=>!!SW.net.online.state.active),false);
  assert.ok(await modal.locator('.mbox').evaluate(el=>el.scrollWidth<=el.clientWidth+2),'Cloud dialog should fit the viewport');
  await modal.locator('.mh [data-a="mclose"], .mf [data-a="mclose"]').first().click();
  console.log('PASS CLOUD demo in b'+build+' at '+width+'px via ordinary host and guest controls');
}
(async()=>{let b;try{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;try{b=await chromium.launch(process.env.SW_CHROMIUM_PATH?{executablePath:process.env.SW_CHROMIUM_PATH}:{});}catch(e){if(/Executable doesn't exist|chromium: not found|ENOENT/.test(String(e))){console.error('SKIP Chromium launch:',String(e).split('\n')[0]);process.exitCode=77;return;}throw e;}
  for(const [build,sha] of Object.entries(revisions).filter(([build])=>!process.env.UPGRADE_BUILDS||process.env.UPGRADE_BUILDS.split(',').includes(build))){
    serving=extract(build,sha);const ctx=await b.newContext({viewport:{width:390,height:844},serviceWorkers:pwa?'allow':'block'});await ctx.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());let p=await ctx.newPage();
    await p.goto(origin+'/index.html');await p.waitForFunction(build=>window.SW_BUILD===build&&window.SW?.partyTest,build);assert.equal(await p.evaluate(()=>SW_BOOT_ERRORS.length),0);
    await p.evaluate(build=>{const D=SW,c=D.norm(D.mk());c.id='migration-'+build;c.name='Миграция '+build;c.locked=true;c.res.pp=17;c.money=29;
      const a=D.partyTest.makeBundle('dagger',4),cargo=D.partyTest.makeBundle('rations',3),stored=D.partyTest.makeBundle('dagger',2);a.root.uid='gear-'+build;a.root.ov={w:0};cargo.root.uid='cargo-bundle-'+build;stored.root.uid='stored-'+build;
      c.ge=[a.root];c.vehicles=[{id:'vehicle-'+build,name:'Личный транспорт',vid:'motorcycle',tag:'own',price:1,free:false,ov:{load:100},speed:0,wounds:0,crits:[],items:[{id:'rations',uid:'cargo-'+build,qty:3,bundle:cargo}]}];
      const r={id:'campaign-'+build,name:'Синтетическая кампания',players:[],npcs:[]};D.S.rooms=[r];D.S.chars=[c];c.hostCampaign={roomId:r.id,role:'npc'};r.npcs=[{id:'npc-'+build,heroId:c.id,heroMode:'link',fighter:D.gmMake(c.name,'','',true,c.id)}];const party=D.partyInit(r);party.money=123;if(build==='262'){party.clock=D.clockTest.newClock(1,'09:59');party.clock.elapsed=59;c.res.wo=2;c.woundAgeRef={v:1,rows:[{id:'pwa-old-wound',clockId:party.clock.id,at:0},{id:'pwa-unknown-wound',clockId:'',at:null}],attempts:[]};}party.locations=[{id:'site-'+build,name:'Лагерь',type:'camp',permanent:true,status:'active'}];party.vehicleSites=[{did:'npc:'+c.id,hero:c.id,vehicle:c.vehicles[0].id,site:'site-'+build}];party.storages[0].items=[{id:'stock-'+build,bundle:stored}];D.save();},build);
    if(pwa){let reg=await p.evaluate(async()=>{try{let r=await navigator.serviceWorker.register('./sw.js');return {ok:true,scope:r.scope};}catch(e){return {ok:false,error:String(e)};}});assert.equal(reg.ok,true,JSON.stringify(reg));await p.waitForFunction(build=>caches.keys().then(k=>k.includes('swdeluxe'+build)),build,{timeout:15000});}
    const snapshot=()=>p.evaluate(()=>{let c=SW.S.chars[0],p=SW.S.rooms[0].party,v=c.vehicles[0],a=c.ge[0],e=v.items[0],x=p.storages[0].items[0];return {hero:c.id,pp:c.res.pp,money:c.money,a:[a.uid,a.qty,a.ov.w],v:[v.id,e.uid,e.qty,e.bundle.root.uid],stock:[x.id,x.bundle.root.uid,x.bundle.root.qty],treasury:p.money,site:p.vehicleSites[0],location:p.locations[0].id,calendar:p.clock?[p.clock.id,p.clock.elapsed,p.clock.seconds??0,p.clock.offset,p.clock.offsetSecond??0]:null,wounds:c.woundAgeRef?.rows.map(z=>[z.id,z.clockId,z.at,z.seconds??0])||[]};});
    const before=await snapshot();
    if(process.env.UPGRADE_CLOUD_DEMO==='1'){await cloudDemo(p,build,1280);assert.deepEqual(await snapshot(),before);}
    serving=root;
    // A real worker update request. Wait for the worker's own installation/cache
    // change, but do not purge caches or write boot flags ourselves.
    if(pwa){await Promise.race([p.evaluate(async()=>{let reg=await navigator.serviceWorker.getRegistration();if(reg)await reg.update();}).catch(()=>{}),new Promise(r=>setTimeout(r,8000))]);
      try{await p.waitForFunction(current=>caches.keys().then(k=>k.includes('swdeluxe'+current)),current,{timeout:12000});}catch(e){console.log('UPGRADE worker cache not yet ready',build,e.name);}}
    let loaded=false;
    for(let attempt=0;attempt<4&&!loaded;attempt++){
      try{
        if(attempt!==0){let prior=p;p=await ctx.newPage();await Promise.race([prior.close({runBeforeUnload:false}).catch(()=>{}),new Promise(r=>setTimeout(r,1500))]);}
        await p.goto(origin+'/index.html',{waitUntil:'commit',timeout:10000});
        await p.waitForFunction(current=>window.SW_BUILD===current&&window.SW?.partyTest,current,{timeout:12000});loaded=true;
      }catch(e){console.log('UPGRADE normal reopen retry',build,attempt+1,e.name);}
    }
    assert.ok(loaded,'new build must load after normal reload');assert.equal(await p.evaluate(()=>SW_BOOT_ERRORS.length),0);assert.equal(await p.evaluate(()=>typeof SW.pcPlaceBlocked243),'function');assert.deepEqual(await snapshot(),before);
    if(process.env.UPGRADE_CLOUD_DEMO==='1'){await cloudDemo(p,current,390);assert.deepEqual(await snapshot(),before);}
    if(pwa){await p.evaluate(async()=>{await navigator.serviceWorker.register('./sw.js');});await p.waitForFunction(current=>caches.keys().then(k=>k.includes('swdeluxe'+current)&&k.filter(x=>x.startsWith('swdeluxe')).length===1),current,{timeout:15000});await p.waitForFunction(async()=>{let r=await navigator.serviceWorker.getRegistration();return r&&r.active&&r.active===navigator.serviceWorker.controller&&r.active.state==='activated'&&!r.installing&&!r.waiting;},null,{timeout:15000});await p.reload({waitUntil:'commit',timeout:15000});await p.waitForFunction(current=>window.SW_BUILD===current&&window.SW?.partyTest,current,{timeout:15000});const cached=await p.evaluate(async current=>{let cache=await caches.open('swdeluxe'+current),r=await cache.match(new URL('index.html',location.href).href,{ignoreSearch:true});return {has:!!r,keys:(await cache.keys()).map(x=>x.url)};},current);assert.ok(cached.has,JSON.stringify(cached));
      const files=Array.from(fs.readFileSync(path.join(root,'sw.js'),'utf8').match(/var SHELL = \[([\s\S]*?)\];/)[1].matchAll(/['"]\.\/([^'"]+)['"]/g),m=>m[1]).filter(x=>/\.(js|html|css|webmanifest)$/.test(x));
      assert.ok(files.length>=20);const expected=Object.fromEntries(files.map(f=>[f,require('node:crypto').createHash('sha256').update(fs.readFileSync(path.join(root,f))).digest('hex')]));
      const actual=await p.evaluate(async ({files,current})=>{const cache=await caches.open('swdeluxe'+current),out={};for(const f of files){const res=await cache.match(new URL(f,location.href).href,{ignoreSearch:true});if(!res){out[f]='missing';continue;}const bytes=await crypto.subtle.digest('SHA-256',await res.arrayBuffer());out[f]=Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');}return out;},{files,current});
      assert.deepEqual(actual,expected);console.log('PASS CACHE '+build+' → '+current+' exact SHA-256 for '+files.length+' cached JS/HTML/CSS/manifest assets');await ctx.setOffline(true);await p.reload({waitUntil:'commit',timeout:15000});await p.waitForFunction(current=>window.SW_BUILD===current&&window.SW?.partyTest,current,{timeout:15000});assert.equal(await p.evaluate(()=>typeof SW.pcPlaceBlocked243),'function');assert.deepEqual(await snapshot(),before);}
    console.log('PASS UPGRADE '+build+' → '+current+' actual old save'+(pwa?' + service worker cache replacement + offline reload':' (network refresh)')+'; UID, quantity, ownership, camp, vehicle, money, PP preserved');await ctx.close();
  }
}finally{if(b)await b.close();server.close();fs.rmSync(temp,{recursive:true,force:true});}})().catch(e=>{console.error(e);process.exitCode=1;});
