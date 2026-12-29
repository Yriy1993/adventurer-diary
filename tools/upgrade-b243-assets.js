'use strict';
// Actual old-build -> current-build migration, independent profiles. Old cache-first worker may
// redirect during refresh; reopen a same-origin tab in the *same* profile if needed. No cache or save clearing by the harness.
const assert=require('node:assert/strict'),http=require('node:http'),path=require('node:path'),fs=require('node:fs'),os=require('node:os'),{spawnSync}=require('node:child_process');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),types={'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.svg':'image/svg+xml'};
const revisions={211:'67793356150a7e6042b683400d5452c859faa1bc',242:'cb1be8de43f7f91e6d5ca814afd2721124feabae'},current=process.env.BROWSER_BUILD||'243',pwa=process.env.UPGRADE_NO_PWA!=='1';
let serving=root;const temp=fs.mkdtempSync(path.join(os.tmpdir(),'diary-upgrade-'));
const server=http.createServer((req,res)=>{const dir=serving,f=path.resolve(dir,'.'+new URL(req.url,'http://localhost').pathname);if(!f.startsWith(dir+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404).end();return;}res.setHeader('content-type',types[path.extname(f)]||'application/octet-stream');res.setHeader('cache-control','no-store');fs.createReadStream(f).pipe(res);});
function extract(build,sha){let dest=path.join(temp,String(build));fs.mkdirSync(dest);let a=spawnSync('git',['-C',root,'archive',sha],{maxBuffer:128*1024*1024});if(a.status!==0)throw Error('Missing local Git object '+sha+': '+a.stderr);let b=spawnSync('tar',['-xf','-','-C',dest],{input:a.stdout,maxBuffer:128*1024*1024});if(b.status!==0)throw Error(String(b.stderr));return dest;}
(async()=>{let b;try{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;b=await chromium.launch();
  for(const [build,sha] of Object.entries(revisions).filter(([build])=>!process.env.UPGRADE_BUILDS||process.env.UPGRADE_BUILDS.split(',').includes(build))){
    serving=extract(build,sha);const ctx=await b.newContext({viewport:{width:390,height:844},serviceWorkers:pwa?'allow':'block'});await ctx.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());let p=await ctx.newPage();
    await p.goto(origin+'/index.html');await p.waitForFunction(build=>window.SW_BUILD===build&&window.SW?.partyTest,build);assert.equal(await p.evaluate(()=>SW_BOOT_ERRORS.length),0);
    await p.evaluate(build=>{const D=SW,c=D.norm(D.mk());c.id='migration-'+build;c.name='Миграция '+build;c.locked=true;c.res.pp=17;c.money=29;
      const a=D.partyTest.makeBundle('dagger',4),cargo=D.partyTest.makeBundle('rations',3),stored=D.partyTest.makeBundle('dagger',2);a.root.uid='gear-'+build;a.root.ov={w:0};cargo.root.uid='cargo-bundle-'+build;stored.root.uid='stored-'+build;
      c.ge=[a.root];c.vehicles=[{id:'vehicle-'+build,name:'Личный транспорт',vid:'motorcycle',tag:'own',price:1,free:false,ov:{load:100},speed:0,wounds:0,crits:[],items:[{id:'rations',uid:'cargo-'+build,qty:3,bundle:cargo}]}];
      const r={id:'campaign-'+build,name:'Синтетическая кампания',players:[],npcs:[]};D.S.rooms=[r];D.S.chars=[c];c.hostCampaign={roomId:r.id,role:'npc'};r.npcs=[{id:'npc-'+build,heroId:c.id,heroMode:'link',fighter:D.gmMake(c.name,'','',true,c.id)}];const party=D.partyInit(r);party.money=123;party.locations=[{id:'site-'+build,name:'Лагерь',type:'camp',permanent:true,status:'active'}];party.vehicleSites=[{did:'npc:'+c.id,hero:c.id,vehicle:c.vehicles[0].id,site:'site-'+build}];party.storages[0].items=[{id:'stock-'+build,bundle:stored}];D.save();},build);
    if(pwa){let reg=await p.evaluate(async()=>{try{let r=await navigator.serviceWorker.register('./sw.js');return {ok:true,scope:r.scope};}catch(e){return {ok:false,error:String(e)};}});assert.equal(reg.ok,true,JSON.stringify(reg));await p.waitForFunction(build=>caches.keys().then(k=>k.includes('swdeluxe'+build)),build,{timeout:15000});}
    const snapshot=()=>p.evaluate(()=>{let c=SW.S.chars[0],p=SW.S.rooms[0].party,v=c.vehicles[0],a=c.ge[0],e=v.items[0],x=p.storages[0].items[0];return {hero:c.id,pp:c.res.pp,money:c.money,a:[a.uid,a.qty,a.ov.w],v:[v.id,e.uid,e.qty,e.bundle.root.uid],stock:[x.id,x.bundle.root.uid,x.bundle.root.qty],treasury:p.money,site:p.vehicleSites[0],location:p.locations[0].id};});
    const before=await snapshot();serving=root;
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
    if(pwa){await p.evaluate(async()=>{await navigator.serviceWorker.register('./sw.js');});await p.waitForFunction(current=>caches.keys().then(k=>k.includes('swdeluxe'+current)&&k.filter(x=>x.startsWith('swdeluxe')).length===1),current,{timeout:15000});await p.waitForFunction(async()=>{let r=await navigator.serviceWorker.getRegistration();return r&&r.active&&r.active===navigator.serviceWorker.controller&&r.active.state==='activated'&&!r.installing&&!r.waiting;},null,{timeout:15000});await p.reload({waitUntil:'commit',timeout:15000});await p.waitForFunction(current=>window.SW_BUILD===current&&window.SW?.partyTest,current,{timeout:15000});const cached=await p.evaluate(async current=>{let cache=await caches.open('swdeluxe'+current),r=await cache.match(new URL('index.html',location.href).href,{ignoreSearch:true});return {has:!!r,keys:(await cache.keys()).map(x=>x.url)};},current);assert.ok(cached.has,JSON.stringify(cached));
      const files=Array.from(fs.readFileSync(path.join(root,'sw.js'),'utf8').match(/var SHELL = \[([\s\S]*?)\];/)[1].matchAll(/['"]\.\/([^'"]+)['"]/g),m=>m[1]).filter(x=>/\.(js|html|css|webmanifest)$/.test(x));
      assert.ok(files.length>=20);const expected=Object.fromEntries(files.map(f=>[f,require('node:crypto').createHash('sha256').update(fs.readFileSync(path.join(root,f))).digest('hex')]));
      const actual=await p.evaluate(async ({files,current})=>{const cache=await caches.open('swdeluxe'+current),out={};for(const f of files){const res=await cache.match(new URL(f,location.href).href,{ignoreSearch:true});if(!res){out[f]='missing';continue;}const bytes=await crypto.subtle.digest('SHA-256',await res.arrayBuffer());out[f]=Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');}return out;},{files,current});
      assert.deepEqual(actual,expected);console.log('PASS CACHE '+build+' → '+current+' exact SHA-256 for '+files.length+' cached JS/HTML/CSS/manifest assets');await ctx.setOffline(true);await p.reload({waitUntil:'commit',timeout:15000});await p.waitForFunction(current=>window.SW_BUILD===current&&window.SW?.partyTest,current,{timeout:15000});assert.equal(await p.evaluate(()=>typeof SW.pcPlaceBlocked243),'function');assert.deepEqual(await snapshot(),before);}
    console.log('PASS UPGRADE '+build+' → '+current+' actual old save'+(pwa?' + service worker cache replacement + offline reload':' (network refresh)')+'; UID, quantity, ownership, camp, vehicle, money, PP preserved');await ctx.close();
  }
}finally{if(b)await b.close();server.close();fs.rmSync(temp,{recursive:true,force:true});}})().catch(e=>{console.error(e);process.exitCode=1;});
