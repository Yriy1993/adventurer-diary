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
      const room = { id: 'offline-222', name: 'Пробный бой', online: false, players: [], npcs: [] };
      D.S.rooms = [room];
      for (const [id, rank] of [['drake', 'Т'], ['ally', '2']]) {
        const c = D.norm(D.mk());
        c.id = c.name = id;
        c.locked = true;
        c.hostCampaign = { roomId: room.id, role: 'npc' };
        c.res.card = { r: rank, s: 0 };
        D.S.chars.push(c);
        const fighter = D.gmMake(c.name, '', '', true, c.id);
        fighter.side = 'hero';
        room.npcs.push({ id: 'npc-' + id, heroId: id, heroMode: 'link', fighter });
        D.act.netnpcadd('npc-' + id, { dataset: { room: room.id } });
      }
      D.partyInit(room);
      D.act.open('drake');
      D.ui.tab = 'camp';
      D.render(true);
    });
    await page.locator('[data-a="campOpenDetails215"][data-id="camp-place-more215"]').click();
    assert.equal(await page.locator('#camp-select option[value="field"]').count(), 0);
    console.log('PASS camp road is not selectable as a physical place');

    await page.evaluate(() => {
      const D = SW;
      D.ui.v = 'gm';
      D.ui.gmTab = 'combat';
      D.render(true);
    });
    await page.locator('[data-a="gnext"]').first().click();
    await page.evaluate(() => {
      const D = SW, c = D.get('drake');
      c.res.effects = [{ id: 'effect222', name: 'Тестовый эффект', remain: 2, maintain: 0 }];
      D.ui.tab = 'cmb';
      D.act.open(c.id);
    });
    const controls = page.locator('#net-personal-combat');
    assert.match(await controls.textContent(), /Раунд 1.*Ваш ход/);
    assert.equal(await page.locator('[data-a="combatstart"]').count(), 0);
    assert.equal(await page.evaluate(() => SW.cur().combat.round), 1);
    console.log('PASS offline NPC uses the authoritative round and active turn');

    await controls.locator('[data-a="combatendturn"]').click();
    assert.match(await controls.textContent(), /Ход завершён/);
    const status = () => page.evaluate(() => {
      const p = SW.netHostSheetBattle(SW.cur());
      return [p.q.memberDone.length, p.q.memberDone.includes(p.e.id), SW.cur().res.effects[0]?.remain];
    });
    assert.deepEqual(await status(), [1, true, 1]);
    await page.evaluate(() => SW.act.combatendturn());
    assert.deepEqual(await status(), [1, true, 1]);
    console.log('PASS end turn applies to one NPC and duplicate does not tick effects');

    await page.reload();
    await page.waitForFunction(() => window.SW?.get?.('drake')&&SW.partyInit);
    await page.evaluate(() => { SW.ui.tab = 'cmb'; SW.act.open('drake'); });
    assert.match(await controls.textContent(), /Раунд 1.*Ход завершён/);
    assert.deepEqual(await status(), [1, true, 1]);
    console.log('PASS F5 preserves the completed turn and effect counter');
  } finally {
    await browser.close();
    server.close();
  }
})().catch(err => { console.error(err); process.exitCode = 1; });
