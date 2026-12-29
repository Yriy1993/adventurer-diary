'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const root = path.resolve(process.env.SW_TEST_ROOT || path.join(__dirname, '..'));
const mime = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html' };
const server = http.createServer((request, response) => {
  const file = path.resolve(root, '.' + new URL(request.url, 'http://localhost').pathname);
  if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
    response.writeHead(404).end();
    return;
  }
  response.setHeader('content-type', mime[path.extname(file)] || 'application/octet-stream');
  fs.createReadStream(file).pipe(response);
});

async function run() {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const browser = await chromium.launch();
  try {
    const origin = 'http://127.0.0.1:' + server.address().port;
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await page.route('**/*', route => route.request().url().startsWith(origin + '/') ? route.continue() : route.abort());
    await page.goto(origin + '/index.html');
    await page.waitForFunction(() => window.SW?.partyTest?.hostCommand);
    const ids=await page.evaluate(()=>{
      const D=SW,r={id:'retirement-238',name:'Проверка',players:[],npcs:[]};D.S.rooms=[r];const p=D.partyInit(r),caps={xs:null,s:null,m:null,l:null,xl:null};
      p.locations=[{id:'safe',name:'Постоянное место',type:'inn',permanent:true,status:'active'},...['deep','npc-camp','npc-destroy'].map(id=>({id,name:id,type:'camp',permanent:false,status:'abandoned'}))];
      let root=D.partyTest.makeBundle('backpack',1),child=D.partyTest.makeBundle('backpack',1),ration=D.partyTest.makeBundle('rations',5),dagger=D.partyTest.makeBundle('dagger',2);
      ration.root.ov={w:0};child.root.contents=[ration.root];root.root.contents=[child.root];dagger.root.car=root.root.uid;dagger.root.slot='carry';root.flat=[dagger.root];root.defs=root.defs.concat(ration.defs,dagger.defs);
      assertBundle(root);
      p.storages.push({id:'deep-source',name:'Вложенный склад',kind:'site',sharedSite218:true,site:'deep',kg:null,caps,items:[{id:'root',bundle:root}]},{id:'deep-dest',name:'Склад назначения',kind:'site',sharedSite218:true,site:'safe',kg:null,caps,items:[]});
      const c=D.norm(D.mk());c.id='npc238';c.name='NPC';c.locked=true;c.hostCampaign={roomId:r.id,role:'npc'};let first=D.partyTest.makeBundle('dagger',4),second=D.partyTest.makeBundle('rations',3),salvage=D.partyTest.makeBundle('dagger',2);
      c.vehicles=[{id:'local-car',name:'Личная машина',vid:'motorcycle',ov:{load:100},items:[{id:'dagger',uid:'cargo-one',qty:4,bundle:first},{id:'rations',uid:'cargo-two',qty:3,bundle:second}],crits:[]},{id:'local-car2',name:'Другая машина',vid:'motorcycle',ov:{load:100},items:[{id:'dagger',uid:'cargo-three',qty:2,bundle:salvage}],crits:[]}];D.S.chars=[D.norm(c)];r.npcs=[{id:'npc-link',heroId:c.id,heroMode:'link',fighter:D.gmMake(c.name,'','',true,c.id)}];
      p.vehicleSites=[{did:'npc:'+c.id,hero:c.id,vehicle:'local-car',site:'npc-camp'},{did:'npc:'+c.id,hero:c.id,vehicle:'local-car2',site:'npc-destroy'}];
      p.storages.push({id:'npc-safe',name:'Личный склад NPC',kind:'site',access:'private',owner:{did:'npc:'+c.id,hero:c.id},site:'safe',kg:100,caps,items:[]});
      D.save();return {root:root.root.uid,child:child.root.uid,ration:ration.root.uid,dagger:dagger.root.uid,first:first.root.uid,salvage:salvage.root.uid};
      function assertBundle(b){if(!D.partyTest.validBundle(b))throw Error('fixture invalid');}
    });
    const state=()=>page.evaluate(()=>{let p=SW.S.rooms[0].party,c=SW.get('npc238');return {locations:p.locations.map(x=>[x.id,x.status]),deep:p.storages.find(x=>x.id==='deep-dest').items,personal:p.storages.find(x=>x.id==='npc-safe').items,vehicles:c.vehicles,sites:p.vehicleSites};});
    async function open(site){await page.evaluate(()=>SW.act.campMasterOpen('retirement-238'));await page.locator('#md summary').filter({hasText:'Собранные / оставленные места'}).click();await page.locator('[data-a="campRetireAsk225"][data-id="'+site+'"]').click();}
    async function submit(){await page.locator('[data-a="campRetireApply225"]').click();await page.locator('#md [data-a="mok"]').click();}
    await open('deep');await page.locator('#camp-retire-deep-source').selectOption('destroy');await page.locator('#md summary').filter({hasText:'Выбрать предметы и количество'}).click();await page.locator('#camp-retire-select-deep-source').check();await page.locator('#camp-retire-dest-deep-source-root').selectOption('destroy');
    await page.locator('#camp-retire-part-deep-source-root-0').selectOption('destroy');await page.locator('#camp-retire-part-deep-source-root-1').selectOption('deep-dest');await page.locator('#camp-retire-partqty-deep-source-root-1').fill('2');
    await page.locator('[data-a="campRetireApply225"]').click();assert.match(await page.locator('#md .mb').innerText(),/единиц груза: 7/);await page.locator('#md [data-a="mok"]').click();
    let x=await state();assert.equal(x.locations.find(r=>r[0]==='deep')[1],'packed');assert.equal(x.deep.length,1);assert.deepEqual([x.deep[0].bundle.root.uid,x.deep[0].bundle.root.qty,x.deep[0].bundle.root.ov.w],[ids.ration,2,0]);assert.ok(!JSON.stringify(x.deep).includes(ids.root)&&!JSON.stringify(x.deep).includes(ids.child));
    console.log('PASS CARGO-01 deep independent partial inline stack survives destruction of both ancestors, exact UID/modification and count');
    async function npcPlan(){await open('npc-camp');await page.locator('#camp-retire-vehicle-0').selectOption('safe');await page.locator('#md summary').filter({hasText:'Выбрать предметы и количество'}).click();await page.locator('#camp-retire-select-vehicle238-0').check();await page.locator('#camp-retire-qty-vehicle238-0-cargo-one').fill('2');await page.locator('#camp-retire-dest-vehicle238-0-cargo-two').selectOption('destroy');}
    await npcPlan();await page.evaluate(()=>{let e=SW.get('npc238').vehicles[0].items[0];e.qty=5;e.bundle.root.qty=5;SW.save();});const before=await state();await submit();assert.deepEqual(await state(),before);
    console.log('PASS CARGO-02 stale NPC vehicle snapshot refuses entire retirement, cargo and site unchanged');
    await npcPlan();await submit();x=await state();let v=x.vehicles.find(v=>v.id==='local-car');assert.equal(x.locations.find(r=>r[0]==='npc-camp')[1],'packed');assert.equal(x.sites.find(r=>r.vehicle==='local-car').site,'safe');assert.deepEqual(v.items.map(e=>[e.uid,e.bundle.root.uid,e.qty]),[['cargo-one',ids.first,2]]);
    await page.reload();await page.waitForFunction(()=>window.SW?.partyTest?.hostCommand);assert.deepEqual(await state(),x);
    console.log('PASS CARGO-03 partial local NPC cargo and move to permanent site committed together, F5 retains precise UID');
    await open('npc-destroy');await page.locator('#camp-retire-vehicle-0').selectOption('destroy');await page.locator('#md summary').filter({hasText:'Выбрать предметы и количество'}).click();await page.locator('#camp-retire-select-vehicle238-0').check();await page.locator('#camp-retire-dest-vehicle238-0-cargo-three').selectOption('npc-safe');await page.locator('#camp-retire-qty-vehicle238-0-cargo-three').fill('1');await submit();
    x=await state();assert.equal(x.locations.find(r=>r[0]==='npc-destroy')[1],'packed');assert.equal(x.vehicles.some(v=>v.id==='local-car2'),false);assert.equal(x.sites.some(v=>v.vehicle==='local-car2'),false);assert.deepEqual(x.personal.map(e=>[e.bundle.root.uid,e.bundle.root.qty]),[[ids.salvage,1]]);
    console.log('PASS CARGO-04 explicit destruction of local NPC vehicle salvages selected cargo into same-owner permanent storage');
  } finally {await browser.close();server.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;server.close();});
