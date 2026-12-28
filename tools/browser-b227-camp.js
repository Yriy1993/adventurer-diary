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
    const fixture = await page.evaluate(() => {
      const D = SW, room = { id: 'retirement-test', name: 'Проверка', players: [
        { did: 'owner-one', heroId: 'hero-one', build: 226 }, { did: 'owner-two', heroId: 'hero-two', build: 226 }
      ], npcs: [] };
      D.S.rooms.push(room);
      const p = D.partyInit(room);
      p.locations = [
        {id:'vacant',name:'Оставленное место',type:'camp',permanent:false,status:'abandoned'},
        {id:'safe',name:'Постоянное место',type:'inn',permanent:true,status:'active'},
        {id:'other',name:'Другой лагерь',type:'camp',permanent:false,status:'abandoned'}
      ];
      const armor = D.partyTest.makeBundle('dagger', 4), rest = D.partyTest.makeBundle('dagger', 1);
      const holders = { xs: null, s: null, m: null, l: null, xl: null };
      p.storages.push({ id: 'shared-one', name: 'Один склад', kind: 'site', sharedSite218: true, site: 'vacant',
        kg: null, caps: holders, items: [{ id: 'keep', bundle: armor }, { id: 'discard', bundle: rest }] });
      p.storages.push({ id: 'private-dest', name: 'Чужое хранилище', kind: 'site', site: 'safe',
        owner: {did:'owner-two',hero:'hero-two'}, kg: 0, caps: holders, items: [] });
      p.storages.push({ id: 'full-dest', name: 'Заполненный склад', kind: 'site', site: 'safe',
        sharedSite218: true, kg: 0, caps: holders, items: [] });
      p.vehicleSites = [
        { did: 'owner-one', hero: 'hero-one', vehicle: 'same-uid', site: 'vacant' },
        { did: 'owner-two', hero: 'hero-two', vehicle: 'same-uid', site: 'other' }
      ];
      D.save();
      return { item: armor.root.uid };
    });
    const snapshot = () => page.evaluate(() => {
      const p = SW.S.rooms[0].party, st = p.storages.find(x => x.id === 'shared-one');
      return { status: p.locations.find(x => x.id === 'vacant').status, site: st.site,
        rows: st.items.map(x => [x.id,x.bundle.root.uid,x.bundle.root.qty]), vehicles: p.vehicleSites.map(x => [x.did,x.site]) };
    });
    const before = await snapshot();
    const refused = await page.evaluate(() => {
      const D = SW, room = D.S.rooms[0], p = room.party;
      function tryPlan(to) {
        return D.partyTest.hostCommand(room, '@master', { id: D.uid(), type: 'campRetire225', site: 'vacant',
          expected: p.rev, confirm: true, plan: [{ storage: 'shared-one', to: 'destroy',
            items: [{ item: 'keep', to, qty: 2 }, { item: 'discard', to: 'destroy', qty: 0 }] }],
          vehicles: [{ key: JSON.stringify(['owner-one','hero-one','same-uid']), to: 'safe' }] }).ok;
      }
      return [tryPlan('private-dest'), tryPlan('full-dest')];
    });
    assert.deepEqual(refused, [false,false]);
    assert.deepEqual(await snapshot(), before);
    console.log('PASS CAMP-01 forbidden and full destinations leave all stock and parked vehicles in place');

    await page.evaluate(() => SW.act.campMasterOpen('retirement-test'));
    await page.locator('#md summary').filter({ hasText: 'Собранные / оставленные места' }).click();
    await page.locator('[data-a="campRetireAsk225"][data-id="vacant"]').click();
    await page.locator('#camp-retire-shared-one').selectOption('safe', { timeout: 5000 });
    await page.locator('#md summary').filter({ hasText: 'Выбрать предметы и количество' }).click();
    await page.locator('#camp-retire-select-shared-one').check();
    await page.locator('#camp-retire-qty-shared-one-keep').fill('2');
    await page.locator('#camp-retire-dest-shared-one-discard').selectOption('destroy');
    await page.locator('#camp-retire-vehicle-0').selectOption('safe');
    await page.locator('[data-a="campRetireApply225"]').click();
    assert.match(await page.locator('#md .mb').innerText(), /единиц груза: 3/);
    await page.locator('#md [data-a="mok"]').click();
    const expected = { status: 'packed', site: 'safe', rows: [['keep',fixture.item,2]],
      vehicles: [['owner-one','safe'],['owner-two','other']] };
    assert.deepEqual(await snapshot(), expected);
    await page.reload();
    await page.waitForFunction(() => window.SW?.partyTest?.hostCommand);
    assert.deepEqual(await snapshot(), expected);
    console.log('PASS CAMP-02 UI saves part of one stack and moves the correct personal vehicle, with UID and F5');
  } finally {
    await browser.close();
    server.close();
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; server.close(); });
