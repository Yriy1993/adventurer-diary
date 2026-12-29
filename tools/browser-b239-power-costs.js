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
    async function setup(power,option,units,other=false,confirm=false) {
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
            c.ed = [{id:'ab_magic',count:1}]; c.pw = [{id:power}]; c.sk.spellcasting = 8; c.res.pp = 30;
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
      if(option)await page.locator('#cp-special-mode239').selectOption(option);if(units)await page.locator('#cp-special-units239').fill(String(units));if(confirm)await page.locator('#cp-special-injury239').check();if(other)await page.locator('#cp-self').uncheck();else if(await page.locator('#cp-self:visible').count())await page.locator('#cp-self').check();
      await page.locator('[data-a="castapply"][data-id="' + power + '"]').click();
      return page;
    }
    function ledger(page) {
      return page.evaluate(() => ({
        pp: SW.get('caster').res.pp, actions: SW.get('caster').combat.actions,
        rows: (SW.S.rooms[0].battleDamageRequests || []).map(x => ({ id:x.id, name:x.name, kind:x.powerKind, damage:x.damage, status:x.status }))
      }));
    }
    async function select(page,name){await page.locator('#md label').filter({hasText:name}).locator('[data-net-target]').check();}
    const injury=await setup('greaterHealing','injury',0,true,true);await select(injury,'Первая цель');await injury.evaluate(()=>{SW.get('first').res.wo=2;SW.get('caster').res.pp=19;});
    await injury.locator('[data-a="netpowerapply"]').click();assert.deepEqual(await ledger(injury),{pp:19,actions:0,rows:[]});await injury.evaluate(()=>SW.get('caster').res.pp=30);await injury.locator('[data-a="netpowerapply"]').click();let x=await ledger(injury);assert.deepEqual([x.pp,x.actions,x.rows.length,x.rows[0].kind],[10,1,1,'manual']);assert.equal(await injury.evaluate(()=>SW.get('first').res.wo),2);assert.match(await injury.evaluate(()=>SW.S.rooms[0].battleDamageRequests[0].note),/20 ОС/);
    console.log('PASS COST-01 greater healing permanent injury requires twenty PP, no automatic wound or injury mutation');
    const disguise=await setup('disguise','size2');x=await ledger(disguise);assert.deepEqual([x.pp,x.actions],[25,1]);assert.equal(await disguise.evaluate(()=>SW.get('caster').res.effects.some(x=>x.powerId==='disguise')),true);
    console.log('PASS COST-02 self disguise selected size difference spends five PP and retains duration record');
    const fly=await setup('fly','double',0,true);await select(fly,'Первая цель');await select(fly,'Вторая цель');assert.match(await fly.locator('#net-power-plan236').innerText(),/ОС: 12/);await fly.locator('[data-a="netpowerapply"]').click();x=await ledger(fly);assert.deepEqual([x.pp,x.actions,x.rows.length],[18,1,2]);
    console.log('PASS COST-03 double-speed flight two paid targets costs twelve PP once');
    const wall=await setup('barrier','segments',3);await wall.locator('#net-power-empty236').check();await wall.locator('[data-a="netpowerapply"]').click();assert.deepEqual(await ledger(wall),{pp:27,actions:1,rows:[]});
    console.log('PASS COST-04 three wall segments cost three PP, explicit terrain without combat targets');
    const teleport=await setup('teleport','distance',2);assert.deepEqual(await ledger(teleport),{pp:24,actions:0,rows:[]});
    console.log('PASS COST-05 teleport two distance intervals cost six PP, movement is not an action');
    const smite=await setup('smite',null,0,true);await select(smite,'Первая цель');await select(smite,'Вторая цель');await smite.locator('[data-a="netpowerapply"]').click();assert.deepEqual(await ledger(smite),{pp:30,actions:0,rows:[]});
    await smite.locator('#net-power-note236-0').fill('Меч');await smite.locator('#net-power-note236-1').fill('Обойма');await smite.locator('[data-a="netpowerapply"]').click();x=await ledger(smite);assert.deepEqual([x.pp,x.actions,x.rows.length],[26,1,2]);assert.equal(x.rows.every(x=>x.kind==='manual'),true);assert.deepEqual(await smite.evaluate(()=>SW.S.rooms[0].battleDamageRequests.map(x=>x.note).sort()),['Меч','Обойма'].sort());
    console.log('PASS COST-06 paid smite requires separate named weapon for each target, manual delivery and one action');
  } finally {await browser.close();server.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;server.close();});
