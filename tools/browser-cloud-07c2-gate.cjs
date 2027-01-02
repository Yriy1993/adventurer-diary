'use strict';
// Native acceptance script for separately authorized local Codex run.
// Requires already installed Playwright + Chromium; never installs or connects
// to real provider. Default mixed treasury/property, --treasury-only baseline,
// --before-commit intentionally drops source request before gateway.
const assert=require('node:assert/strict'),path=require('node:path'),readline=require('node:readline'),{spawn}=require('node:child_process');
const root=path.resolve(__dirname,'..'),treasury=process.argv.includes('--treasury-only'),before=process.argv.includes('--before-commit');
let pw;try{pw=require('playwright');}catch{try{pw=require('playwright-core');}catch{console.log('SKIP native Chromium/Playwright unavailable');process.exit(77);}}
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function localServer(){
 const child=spawn(process.env.PYTHON||'python',['-B','cloud/yandex/demo_runtime.py','--synthetic-loopback',...(treasury?['--treasury-only']:[])],{cwd:root,stdio:['pipe','pipe','inherit']});
 const iterator=readline.createInterface({input:child.stdout})[Symbol.asyncIterator]();
 async function line(){const r=await iterator.next();assert(!r.done,'local server stopped');return r.value;}
 const first=await line(),url=first.match(/http:\/\/127\.0\.0\.1:[0-9]+\/demo\//)?.[0];assert(url,'local URL');
 const codes=[];for(let i=0;i<3;i++){const l=await line();assert(l.startsWith('one-time local invitation '),'synthetic invitation');codes.push(l.split(' ').at(-1));}
 await line(); // private terminal instructions; never print local invitations
 return {url,codes,async reconcile(){await delay(1100);for(let n=0;n<2;n++){child.stdin.write('reconcile\n');const l=await line();if(/'accepted': True/.test(l)&&/'observed': True/.test(l)&&/'resume': 200/.test(l))return;if(n===0&&/'resume': 429/.test(l)){await delay(10500);continue;}throw Error('synthetic reconciliation refused');}},async close(){child.stdin.write('quit\n');child.stdin.end();await Promise.race([new Promise(r=>child.once('exit',r)),delay(4000)]);if(child.exitCode==null)child.kill();}};
}
async function run(){
 let browser;try{browser=await pw.chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});}catch(e){console.log('SKIP native browser unavailable:',e.message.split('\n')[0]);process.exitCode=77;return;}
 let s;const contexts=[],outside=[],websockets=[];
 try{
  s=await localServer();
  const open=async(i,w)=>{const context=await browser.newContext({viewport:{width:w,height:820}});contexts.push(context);const page=await context.newPage();page.on('websocket',ws=>websockets.push(ws.url()));page.on('request',req=>{if(!req.url().startsWith(new URL(s.url).origin)&&!req.url().startsWith('data:'))outside.push(req.url());});await page.goto(s.url);await page.locator('#code').fill(s.codes[i]);await page.locator('#go').click();await page.locator('#demo-status').waitFor({timeout:30000});assert.equal(await page.evaluate(()=>window.SW_BUILD),'281');return page;};
  const G=await open(0,1280),A=await open(1,390),B=await open(2,320);
  const local=page=>page.evaluate(()=>{const D=window.SW,L=D.S.partyLocal[0];return {money:D.S.chars[0]?.money,ge:D.S.chars[0]?.ge,view:L?.view,revision:L?.cloudRevision,out:L?.out,receipt:L?.cloudLastResult};});
  const host=()=>G.evaluate(()=>{const r=window.SW.S.rooms[0];return {money:r.party.money,storages:r.party.storages,receipts:r.party.receipts,rev:r.cloudRuntime.confirmedRevision,journal:r.cloudRuntime.rows};});
  const sync=async page=>{await page.locator('#demo-sync').click();await page.locator('#demo-sync').waitFor({state:'visible'});await page.waitForFunction(()=>!document.getElementById('demo-sync')?.disabled,{},{timeout:20000});};
  const again=async(page,cond)=>{await s.reconcile();await sync(page);if(!(await cond())){await delay(10500);await s.reconcile();await sync(page);}assert(await cond(),'expected confirmed checkpoint');};
  await again(G,()=>G.evaluate(()=>window.SW.S.rooms[0].cloudRuntime.configured));await s.reconcile();await sync(A);await sync(B);
  for(const page of [G,A,B])assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'native overflow');
  console.log('PASS native 1280/390/320 and initial scoped profiles');
  const seedReceipts=(await host()).receipts.map(x=>x.id);
  assert.equal((await local(A)).money,20);assert.equal((await local(B)).money,20);assert.equal((await host()).money,40);
  await s.reconcile();await A.locator('#party-money').fill('7');await A.locator('[data-a="partyDeposit"][data-kind="money"]').click();await A.waitForFunction(()=>window.SW.S.partyLocal[0].out[0]?.cloudPhase==='submitted');
  const op=(await local(A)).out[0].cloudOp;assert.equal((await local(A)).money,13);
  const second=await A.context().newPage();await second.goto(s.url+'app');await second.locator('#bm').filter({hasText:'Профиль занят другой вкладкой'}).waitFor({timeout:10000});assert.equal(await second.evaluate(()=>!!window.SW_CLOUD_RUNTIME),false);await second.close();
  assert((await A.evaluate(async()=>await navigator.locks.query())).held.length>=1);
  // Drop release before server sees it; native browser must wait for actual
  // holder expiry with no manual second F5 and no new operation.
  const started=Date.now();await A.route('**/demo/release',route=>route.abort());await A.reload();await A.locator('#demo-status').waitFor({timeout:30000});await A.unroute('**/demo/release');
  assert.deepEqual((await local(A)).out[0].cloudOp,op);assert.equal((await local(A)).money,13);
  console.log('PASS native dropped release, automatic F5 and true second Web Lock, ms='+ (Date.now()-started));
  await again(G,async()=>(await host()).rev===1);await s.reconcile();await sync(A);await sync(B);
  assert.equal((await local(A)).revision,1);assert.equal((await local(B)).revision,1);
  const container=(await local(B)).view.storages.find(x=>!x.vehicle),uid='fixture-07b-item-'+await B.evaluate(()=>window.SW_CLOUD_RUNTIME.profile.did);
  let dropped=false,acceptedStatus=null,submits=0;
  B.on('request',req=>{
   if(new URL(req.url()).pathname==='/demo/rpc'&&req.postDataJSON()?.action==='submit')submits++;
  });
  await B.route('**/demo/rpc',async route=>{
   let payload;try{payload=route.request().postDataJSON();}catch{}
   if(!dropped&&payload?.action==='submit'&&payload.payload?.kind===(treasury?'game.deposit':'game.party')){dropped=true;if(!before)acceptedStatus=(await route.fetch()).status();await route.abort();return;}await route.continue();
  });
  await s.reconcile();
  if(treasury){await B.locator('#party-money').fill('5');await B.locator('[data-a="partyDeposit"][data-kind="money"]').click();}
  else{
   await B.locator('[data-a="partyMode"][data-v="personal"]').click();
   const select=B.locator('[data-cloud-move][data-id="'+uid+'"]');
   const option=await select.evaluate((el,dest)=>[...el.options].findIndex(x=>x.value===dest),'party:'+container.id);
   assert(option>0);assert.equal(await select.isVisible(),false);
   const choices=B.locator('[data-cloud-move][data-id="'+uid+'"] + .choice211');
   assert.equal(await choices.locator('[data-choice-index="0"]').isDisabled(),true);
   await choices.locator('[data-choice-index="'+option+'"]').click();
  }
  await B.waitForFunction(()=>window.SW.S.partyLocal[0].out[0]?.cloudPhase==='attempted');
  await B.waitForFunction(()=>!document.getElementById('demo-sync').disabled);assert(dropped);await B.unroute('**/demo/rpc');
  const opB=(await local(B)).out[0].cloudOp;
  assert.equal(submits,1);assert.equal(acceptedStatus,before?null:200);
  if(!treasury){
   const command=opB.payload.command;
   assert.equal(command.bundle.root.uid,uid);assert.equal(command.qty,1);
   assert.equal(command.hero,await B.evaluate(()=>window.SW_CLOUD_RUNTIME.profile.heroId));
   await B.reload();await B.locator('#demo-status').waitFor({timeout:30000});
   assert.deepEqual((await local(B)).out[0].cloudOp,opB);
   assert.equal((await local(B)).out[0].cloudPhase,'attempted');
   assert.equal(submits,1);
  }
  if(before){
   await B.locator('#demo-sync').click();
   await B.waitForFunction(()=>window.SW.S.partyLocal[0].out[0]?.cloudPhase==='fenced');
   assert.deepEqual((await local(B)).out[0].cloudOp,opB);
   assert.equal((await host()).rev,1);assert.equal(await B.locator('#demo-sync').isDisabled(),true);
   assert.equal(submits,1);
   console.log('PASS native loss before submit, absent receipt fenced');return;
  }
  await sync(B);
  assert.deepEqual((await local(B)).out[0].cloudOp,opB);
  await again(G,async()=>(await host()).rev===2);await s.reconcile();await sync(A);await sync(B);
  const h=await host(),a=await local(A),b=await local(B);assert.equal(a.revision,2);assert.equal(b.revision,2);assert(!b.out.length);assert.equal(a.money,13);
  if(treasury){assert.equal(b.money,15);assert.equal(h.money,52);}
  else{assert.equal(b.money,20);assert.equal(h.money,47);assert(!b.ge.some(x=>x.uid===uid));const items=h.storages.flatMap(x=>x.items).filter(x=>x.bundle.root.uid===uid);assert.equal(items.length,1);assert.equal(items[0].bundle.root.qty,1);assert.equal(b.view.storages.flatMap(x=>x.items).filter(x=>x.bundle.root.uid===uid).length,1);assert(!JSON.stringify(a.view).includes('PRIVATE-'));}
  assert.deepEqual(h.receipts.map(x=>x.id).sort(),[...seedReceipts,op.id,opB.id].sort());
  assert.deepEqual([a.receipt.id,a.receipt.revision,b.receipt.id,b.receipt.revision],[op.id,1,opB.id,2]);
  assert(!JSON.stringify(a.view).includes(opB.id)&&!JSON.stringify(b.view).includes(op.id));
  assert.equal(submits,1);assert.equal(h.journal.length,2);assert(h.journal.every(x=>x.done));assert.equal(websockets.length,0);assert.equal(outside.length,0);
  for(const page of [G,A,B])assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'native mixed view overflow');
  console.log('PASS native mixed or treasury scenario, exact source receipt recovery after response loss, confirmed rev2; no external transport');
 }finally{for(const context of contexts)await context.close().catch(()=>{});if(s)await s.close();await browser.close();}
}
run().catch(e=>{console.error('FAIL',e.message);process.exitCode=1;});
