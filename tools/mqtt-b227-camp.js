'use strict';

// Real MQTT with three isolated browser contexts and a synthetic campaign.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..');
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
const timeout = 45_000;

async function run() {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const browser = await chromium.launch();
  const url = 'http://127.0.0.1:' + server.address().port + '/index.html';
  let phase = 'start';
  try {
    async function client() {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
      const page = await context.newPage();
      await page.goto(url);
      await page.waitForFunction(() => window.SW?.net?.online && SW.netBattleSnapshot);
      return { context, page };
    }
    const [host, first, second] = await Promise.all([client(), client(), client()]);
    phase = 'connect real guests and receive rules';
    const code = await host.page.evaluate(() => {
      const D = SW, api = D.net.online, code = api.newCode();
      const room = { id: 'reactions-test', name: 'Проверка синхронизации', code, online: true,
        battleDamageMode: 'auto', players: [], npcs: [], rulesRev: 1,
        rulesData: { rules: D.cp(D.S.rules), states: {}, sig: D.rulesSig() } };
      D.S.rooms = [room];
      D.net.state.room = room.id;
      D.save();
      api.hostOpen(code);
      return code;
    });
    async function join(page, id) {
      await page.evaluate(code => SW.net.online.guestJoin(code), code);
      await page.waitForFunction(() => SW.net.online.campaigns().some(r => r.rulesData && r.rulesHave === r.rulesRev), null, { timeout });
      return page.evaluate(id => {
        const D = SW, api = D.net.online, room = api.campaigns()[0];
        const c = D.norm(D.mk());
        c.id = id === 'Первый боец' ? 'first-owner' : 'second-owner'; c.name = id; c.locked = true; c.rulesSig = room.rulesData.sig;
        c.vehicles=[{uid:'same-test-uid',vid:'cart',name:'Test cargo',tag:'own',items:[{uid:'personal-cargo-original',id:'rations',qty:1}]}]; D.S.chars.push(c); D.bindCampaignHero(c, room); D.touch(c); D.act.open(c.id);
        api.heroChanged();
        return api.selfDid();
      }, id);
    }
    const ids = await Promise.all([join(first.page, 'Первый боец'), join(second.page, 'Второй боец')]);
    await host.page.waitForFunction(ids => ids.every(did => SW.S.rooms[0].players.some(p => p.did === did && p.heroId && p.heroStats)), ids, { timeout });
    console.log('PASS MQTT-CAMP-00 two isolated guests receive rules and register their sheets');

    phase = 'prepare placed cargo and two real owners';
    const original = await host.page.evaluate(ids => {
      const D=SW,room=D.S.rooms[0],p=D.partyInit(room);
      const players=ids.map(did=>room.players.find(pl=>pl.did===did));
      const [a,b]=players;
      p.locations=[
        {id:'vacant',name:'Оставленный лагерь',type:'camp',permanent:false,status:'abandoned'},
        {id:'safe',name:'Приют',type:'inn',permanent:true,status:'active'},
        {id:'unrelated',name:'Другой лагерь',type:'camp',permanent:false,status:'abandoned'}
      ];
      p.vehicleSites=[
        {did:a.did,hero:a.heroId,vehicle:'same-test-uid',site:'vacant'},
        {did:b.did,hero:b.heroId,vehicle:'same-test-uid',site:'unrelated'}
      ];
      const kept=D.partyTest.makeBundle('dagger',4), discard=D.partyTest.makeBundle('dagger',1);
      p.storages.push({id:'select-stock',name:'Склад лагеря',kind:'site',site:'vacant',sharedSite218:true,
        items:[{id:'one',bundle:kept},{id:'two',bundle:discard}],kg:null,
        caps:{xs:null,s:null,m:null,l:null,xl:null}});
      D.save(); D.act.campMasterOpen(room.id);
      return kept.root.uid;
    },ids);
    await first.page.locator('[data-a="tab"][data-t="camp"]').first().click();
    await first.page.waitForFunction(() => {
      const D=window.SW, c=D?.cur();
      return c&&D.campTest?.context(c)?.p?.vehicleSites?.some(row=>row.site==='vacant');
    },null,{timeout});
    phase = 'confirm the plan through the master UI and observe guest snapshots';
    await host.page.locator('#md summary').filter({hasText:'Собранные / оставленные места'}).click();
    await host.page.locator('[data-a="campRetireAsk225"][data-id="vacant"]').click();
    await host.page.locator('#camp-retire-select-stock').selectOption('safe');
    await host.page.locator('#md summary').filter({hasText:'Выбрать предметы и количество'}).click();
    await host.page.locator('#camp-retire-select-select-stock').check();
    await host.page.locator('#camp-retire-qty-select-stock-one').fill('2');
    await host.page.locator('#camp-retire-dest-select-stock-two').selectOption('destroy');
    await host.page.locator('#camp-retire-vehicle-0').selectOption('safe');
    await host.page.locator('[data-a="campRetireApply225"]').click();
    await host.page.locator('#md [data-a="mok"]').click();
    await first.page.waitForFunction(() => {
      const D=window.SW,c=D?.cur(),p=c&&D.campTest?.context(c)?.p;
      return p?.vehicleSites?.some(row=>row.site==='safe');
    },null,{timeout});
    const ledger=await host.page.evaluate(() => {
      const p=SW.S.rooms[0].party,st=p.storages.find(s=>s.id==='select-stock');
      return {site:st.site,rows:st.items.map(x=>[x.bundle.root.uid,x.bundle.root.qty]),cars:p.vehicleSites.map(x=>x.site)};
    });
    assert.deepEqual(ledger,{site:'safe',rows:[[original,2]],cars:['safe','unrelated']});
    const vehicleState=()=>first.page.evaluate(()=>{
      const car=SW.get('first-owner').vehicles[0];
      return {id:car.uid||car.id,items:car.items.map(x=>[x.bundle?.root?.uid||x.uid,x.bundle?.root?.qty||x.qty,x.id||x.bundle?.root?.id])};
    });
    const before=await vehicleState();
    await first.page.reload();
    await first.page.waitForFunction(() => window.SW?.get?.('first-owner')&&SW.campTest);
    await first.page.evaluate(()=>SW.act.open('first-owner'));
    await first.page.locator('[data-a="tab"][data-t="camp"]').first().click();
    await first.page.waitForFunction(() => {
      const c=SW.get('first-owner'),ctx=SW.campTest.context(c);
      return ctx?.ready&&ctx.p.vehicleSites?.some(row=>row.site==='safe');
    },null,{timeout});
    assert.deepEqual(await vehicleState(),before);
    console.log('PASS MQTT-CAMP-01 selective stock, one parked vehicle, separate owner and unchanged cargo after F5');
  } catch (error) {
    console.error('Live stage:', phase);
    throw error;
  } finally {
    await browser.close();
    server.close();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; server.close(); });
