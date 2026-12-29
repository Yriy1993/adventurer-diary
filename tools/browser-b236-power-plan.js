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
    async function setup(power) {
      const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
      await page.route('**/*', route => route.request().url().startsWith(origin + '/') ? route.continue() : route.abort());
      await page.goto(origin + '/index.html');
      await page.waitForFunction(() => window.SW?.partyInit && SW.netHostSheetBattle && SW.castModal);
      await page.evaluate(power => {
        const D = SW, room = { id: 'power-fixture', name: 'Проверка', players: [], npcs: [], battleDamageMode: 'auto' };
        D.S.rooms.push(room); D.partyInit(room);
        for (const [id, name, card] of [['caster', 'Заклинатель', 'Т'], ['first', 'Первая цель', '2'], ['second', 'Вторая цель', '3']]) {
          const c = D.norm(D.mk());
          c.id = id; c.name = name; c.locked = true;
          c.hostCampaign = { roomId: room.id, role: 'npc' };
          c.res.card = { r: card, s: 0 };
          if (id === 'caster') {
            c.ed = [{id:'ab_magic',count:1}]; c.pw = [{id:power}]; c.sk.spellcasting = 8; c.res.pp = 10;
          }
          D.S.chars.push(c);
          const fighter = D.gmMake(c.name, '', '', true, c.id);
          fighter.side = id === 'second' ? 'foe' : 'hero';
          room.npcs.push({ id: 'npc-' + id, heroId: id, heroMode: 'link', fighter });
          D.act.netnpcadd('npc-' + id, { dataset: { room: room.id } });
        }
        D.act.netgmopen();
      }, power);
      await page.locator('[data-a="gnext"]').first().click();
      await page.evaluate(() => SW.act.open('caster'));
      await page.locator('[data-a="tab"][data-t="cmb"]').first().click();
      const dock = page.locator('[data-dock-btn="combat-powers"]:visible');
      if (await dock.count()) await dock.first().click();
      const ability = page.locator('[data-a="quickcast"][data-id="' + power + '"]:visible');
      if (!await ability.count()) {
        const summary = page.locator('summary:visible').filter({ hasText: 'Изученные силы' });
        await summary.first().click({ timeout: 5000 });
      }
      await ability.first().click({ timeout: 5000 });
      await page.locator('#cp-roll').fill('8');
      await page.locator('#cp-final').check();
      if (power === 'boostLower') await page.locator('#cp-choice').selectOption('boost:at:strength');
      if (await page.locator('#cp-self').count()) await page.locator('#cp-self').uncheck();
      await page.locator('[data-a="castapply"][data-id="' + power + '"]').click();
      return page;
    }
    function ledger(page) {
      return page.evaluate(() => ({
        pp: SW.get('caster').res.pp, actions: SW.get('caster').combat.actions,
        rows: (SW.S.rooms[0].battleDamageRequests || []).map(x => ({ id:x.id, name:x.name, kind:x.powerKind, damage:x.damage, status:x.status }))
      }));
    }
    async function select(page,name){
      await page.locator('#md label').filter({hasText:name}).locator('[data-net-target]').check();
    }
    const boost=await setup('boostLower');
    await select(boost,'Первая цель'); await select(boost,'Вторая цель');
    assert.match(await boost.locator('#net-power-plan236').innerText(),/ОС: 4/);
    await boost.locator('[data-a="netpowerapply"]').click();
    assert.deepEqual([(await ledger(boost)).pp,(await ledger(boost)).actions],[6,1]);
    for (const id of ['first','second']) assert.equal(await boost.evaluate(id=>SW.get(id).res.effects.some(x=>x.powerId==='boostLower'),id),true);
    await boost.evaluate(()=>SW.act.netpowerapply());
    assert.equal((await ledger(boost)).rows.length,2);
    console.log('PASS PLAN-01 two paid boosts cost four PP, one action, two individual effects; duplicate ignored');
    const vision=await setup('darksight');
    await select(vision,'Первая цель'); await select(vision,'Вторая цель');
    assert.match(await vision.locator('#net-power-plan236').innerText(),/ОС: 2/);
    await vision.locator('[data-a="netpowerapply"]').click();
    assert.deepEqual([(await ledger(vision)).pp,(await ledger(vision)).actions],[8,1]);
    console.log('PASS PLAN-02 two darksight targets cost two PP and one action');
    const blind=await setup('blind');
    await select(blind,'Первая цель'); await select(blind,'Вторая цель');
    await blind.locator('[data-a="netpowerapply"]').click();
    assert.deepEqual(await ledger(blind),{pp:10,actions:0,rows:[]});
    await blind.locator('#net-power-variant236').selectOption('medium');
    assert.match(await blind.locator('#net-power-plan236').innerText(),/ОС: 4/);
    await blind.evaluate(()=>SW.get('caster').res.pp=3);
    await blind.locator('[data-a="netpowerapply"]').click();
    assert.deepEqual(await ledger(blind),{pp:3,actions:0,rows:[]});
    await blind.evaluate(()=>SW.get('caster').res.pp=10);
    await blind.locator('[data-a="netpowerapply"]').click();
    assert.deepEqual([(await ledger(blind)).pp,(await ledger(blind)).actions,(await ledger(blind)).rows.length],[6,1,0]);
    const checks=await blind.evaluate(()=>SW.S.rooms[0].battleAreaChecks225);
    assert.equal(checks.filter(x=>x.powerId==='blind'&&x.status==='pending').length,2);
    await blind.locator('[data-a="go"][data-v="gm"]:visible').first().click();
    for (const name of ['Первая цель','Вторая цель']) {
      const button=blind.locator('[data-a="netareamaster225"]').filter({hasText:name});
      if(!await button.isVisible())await blind.locator('details').filter({has:button}).last().locator(':scope > summary').click();
      await button.click(); await blind.locator('#area-master-roll225').fill('1');
      await blind.locator('[data-a="netareamasterapply225"]:not([data-cancel])').click();
    }
    assert.equal((await ledger(blind)).rows.length,2);
    console.log('PASS PLAN-03 single mode rejects two targets, insufficient PP atomic, medium mode accepted');
    const blast=await setup('blast');
    await blast.locator('[data-a="netpowerapply"]').click();
    assert.deepEqual(await ledger(blast),{pp:10,actions:0,rows:[]});
    await select(blast,'Первая цель');
    await blast.locator('[data-a="netpowerapply"]').click();
    assert.deepEqual(await ledger(blast),{pp:10,actions:0,rows:[]});
    await blast.locator('#md label').filter({hasText:'Первая цель'}).locator('[data-net-target]').uncheck();
    await blast.locator('#net-power-empty236').check();
    await blast.locator('[data-a="netpowerapply"]').click();
    assert.deepEqual(await ledger(blast),{pp:8,actions:1,rows:[]});
    console.log('PASS PLAN-04 blank damage and implicit empty target list rejected, explicit empty area spends once');
  } finally { await browser.close(); await new Promise(resolve=>server.close(resolve)); }
}
run().catch(e=>{console.error(e);process.exitCode=1;});
