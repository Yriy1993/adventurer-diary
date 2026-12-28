'use strict';

const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const mime = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html' };
const server = http.createServer((req, res) => {
  const file = path.resolve(root, '.' + new URL(req.url, 'http://localhost').pathname);
  if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
    res.writeHead(404).end();
    return;
  }
  res.setHeader('content-type', mime[path.extname(file)] || 'application/octet-stream');
  fs.createReadStream(file).pipe(res);
});

(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const origin = 'http://127.0.0.1:' + server.address().port;
    await page.route('**/*', route => route.request().url().startsWith(origin + '/') ? route.continue() : route.abort());
    await page.goto(origin + '/index.html');
    await page.waitForFunction(() => window.SW?.partyTest?.hostCommand);
    const initial = await page.evaluate(() => {
      const D = SW, c = D.norm(D.mk());
      c.id = 'escort223';
      c.name = 'Проводник';
      c.locked = true;
      c.hostCampaign = { roomId: 'room223', role: 'npc' };
      const r = { id: 'room223', name: 'Кампания', players: [{ did: 'guest223', heroId: 'hero223', build: 223 }], npcs: [{ id: 'npc223', heroId: c.id, fighter: {} }] };
      D.S.chars = [c];
      D.S.rooms = [r];
      D.partyInit(r);
      const cmd = (type, extra) => D.partyTest.hostCommand(r, '@master', { type, id: D.uid(), expected: r.party.rev, ...extra });
      if (!cmd('addVehicle', { vid: 'cart', name: 'Экипаж', price: 0, pay: 'free' }).ok) throw Error('Vehicle creation');
      const car = r.party.storages.find(s => s.vehicle);
      const pending = D.partyTest.view(r, 'guest223', [], 0).storages.find(s => s.id === car.id);
      if (!cmd('add', { kind: 'item', qty: 1, storage: car.id, bundle: D.partyTest.makeBundle('rations', 1) }).ok) throw Error('Cargo preparation');
      const uid = car.uid || car.vehicle.id;
      const itemUid = r.party.storages.find(s => s.id === car.id).items[0].bundle.root.uid;
      const bad = cmd('storeEscort223', { storage: car.id, target: 'npc:'+c.id, targetHero: 'unknown' });
      D.act.partyHostOpen(r.id);
      return { id: car.id, uid, itemUid, pending: pending.awaitingEscort223, accessible: pending.accessible, denied: !bad.ok };
    });
    assert.equal(initial.pending, true);
    assert.equal(initial.accessible, false);
    assert.equal(initial.denied, true);
    console.log('PASS master gift waits for an explicit valid escort and has no guest access');

    await page.locator('.party-store-toggle[data-id="' + initial.id + '"]').click();
    await page.locator('#store-ownership-' + initial.id).selectOption('shared');
    await page.locator('#store-escort-' + initial.id).selectOption(JSON.stringify(['npc:escort223', 'escort223']));
    await page.locator('[data-a="storeEscortMaster223"][data-id="' + initial.id + '"]').click();
    await page.evaluate(() => { SW.mc(); SW.ui.tab = 'camp'; SW.act.open('escort223'); });

    const ledger = () => page.evaluate(id => {
      const D = SW, r = D.S.rooms[0], matches = r.party.storages.filter(s => s.id === id), st = matches[0];
      const camp = D.campTest.context(D.get('escort223'));
      const outside = D.partyTest.view(r, 'guest223', [], 0).storages.find(s => s.id === id);
      return { copies: matches.length, uid: st.vehicle.id, item: st.items[0].bundle.root.uid, site: st.site, current: camp.site, accessible: outside.accessible, servings: D.restTest.shared(camp.p,camp).food, parked: !!st.campParked221, last: r.party.locations?.at(-1)?.status };
    }, initial.id);
    assert.equal((await ledger()).site, 'field');
    await page.locator('.camp-create215>summary').click();
    await page.locator('#camp-name').fill('Лагерь сопровождения');
    await page.locator('[data-a="campMake"]').click();
    let inside = await ledger();
    assert.equal(inside.site, inside.current);
    assert.notEqual(inside.site, 'field');
    assert.equal(inside.accessible, false);
    assert.equal(inside.servings, 7);
    console.log('PASS normal camp entry moves escorted cargo and exposes exactly seven servings');

    await page.locator('[data-a="campExit"]').click();
    let back = await ledger();
    assert.deepEqual([back.site, back.uid, back.item, back.copies, back.last], ['field', initial.uid, initial.itemUid, 1, 'packed']);
    console.log('PASS ordinary departure returns the same store and item and closes an empty camp');

    await page.reload();
    await page.waitForFunction(() => window.SW?.get?.('escort223') && SW.campTest);
    assert.deepEqual(await ledger(), back);
    console.log('PASS gear identity, escort and location survive F5');
  } finally {
    await browser.close();
    server.close();
  }
})().catch(err => { console.error(err); process.exitCode = 1; });
