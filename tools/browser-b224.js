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
    await page.waitForFunction(() => window.SW?.netHostSheetBattle&&SW.partyInit);
    await page.evaluate(() => {
      const D = SW;
      const room = { id: 'offline-222', name: 'Пробный бой', battleDamageMode: 'auto', online: false, players: [], npcs: [] };
      D.S.rooms = [room];
      for (const [id, rank] of [['drake', 'Т'], ['ally', '2']]) {
        const c = D.norm(D.mk());
        c.id = c.name = id;
        c.locked = true;
        c.hostCampaign = { roomId: room.id, role: 'npc' };
        c.res.card = { r: rank, s: 0 };
        if(id==='drake')c.ge=[
          {uid:'blade224',id:'dagger',qty:1,slot:'hand1'},
          {uid:'ruger224',id:'ruger',qty:1,slot:'chest',mag:9,magMax:9},
          {uid:'unavailable224',id:'ruger',qty:1,slot:'',mag:9,magMax:9}
        ];
        D.S.chars.push(c);
        const fighter = D.gmMake(c.name, '', '', true, c.id);
        fighter.side = id==='drake'?'hero':'foe';
        room.npcs.push({ id: 'npc-' + id, heroId: id, heroMode: 'link', fighter });
        D.act.netnpcadd('npc-' + id, { dataset: { room: room.id } });
      }
      D.partyInit(room);
      D.act.open('drake');
      D.ui.tab = 'camp';
      D.render(true);
    });
    await page.evaluate(() => { SW.ui.tab = 'cmb'; SW.act.open('drake'); });
    await page.locator('[data-a="presetedit"]').first().click();
    assert.equal(await page.locator('#ps-ruger224').count(), 1);
    assert.equal(await page.locator('#ps-unavailable224').count(), 0);
    await page.locator('#ps-ruger224').selectOption('hand1');
    await page.locator('[data-a="presetsave"]').click();
    assert.equal(await page.evaluate(() => SW.cur().presets[0].items[0].uid), 'ruger224');
    console.log('PASS quick chest weapon can be configured, backpack weapon excluded');

    await page.evaluate(() => { const D=SW;D.ui.v='gm';D.ui.gmTab='combat';D.render(true); });
    assert.doesNotMatch(await page.locator('.gmbar211').textContent(), /Вне колоды/);
    await page.locator('[data-a="gnext"]').first().click();
    const enemy = await page.evaluate(() => {
      const D=SW;D.ui.tab='cmb';D.act.open('drake');
      const c=D.cur();
      c.cmb.atks=2;
      D.syncActionBudget(c,true);
      D.addAction(c,'Небоевое действие');
      D.act.mn('wild');
      D.touch(c);
      D.render(true);
      return D.S.gm.combat.find(x=>x.name==='ally').id;
    });
    const check = () => page.evaluate(() => {
      const D=SW,c=D.cur(),r=D.S.rooms[0],target=D.S.gm.combat.find(x=>x.name==='ally');
      return { actions:c.combat.actions, committed:!!c.cmb.attackCommitted, tile:c.cmb.mn, targetShaken:target.sh, receipts:r.battleDamageRequests?.length||0, remain:c.cmb.plan.left };
    });
    const before = await check();
    assert.equal(before.actions, 1);
    assert.equal(before.committed, false);
    assert.equal(before.tile, 'wild');

    const strike=page.locator('[data-a="strike"][data-id="blade224"]');
    await strike.click();
    assert.equal(await page.locator('#shot-scene-0-distance').getAttribute('type'), 'hidden');
    await page.locator('[data-net-shot="0"]').selectOption(enemy);
    await page.locator('#net-roll-0').fill('12');
    await page.locator('#net-hit-0').fill('6');
    await page.locator('#net-final-0').check();
    await page.locator('[data-a="nettargetclose"]').click();
    assert.deepEqual(await check(), before);
    console.log('PASS melee hides range and cancelling target draft spends no action');

    await strike.click();
    await page.locator('[data-net-shot="0"]').selectOption(enemy);
    await page.locator('#net-roll-0').fill('12');
    await page.locator('#net-hit-0').fill('9');
    await page.locator('#net-final-0').check();
    await page.locator('[data-a="nettargetapply"]').click();
    const after=await check();
    assert.equal(after.actions, before.actions+1);
    assert.equal(after.committed, true);
    assert.equal(after.targetShaken, true);
    assert.equal(after.receipts, 1);
    await page.evaluate(() => SW.act.mn('wild'));
    assert.equal((await check()).tile,after.tile);
    console.log('PASS NPC composer commits one physical attack and locks the manoeuvre');

    await page.reload();
    await page.waitForFunction(() => window.SW?.get?.('drake')&&SW.partyInit);
    await page.evaluate(() => { SW.ui.tab='cmb'; SW.act.open('drake'); });
    assert.deepEqual(await check(),after);
    console.log('PASS F5 preserves the consumed action, target result and manoeuvre lock');
  } finally {
    await browser.close();
    server.close();
  }
})().catch(err => { console.error(err); process.exitCode = 1; });
