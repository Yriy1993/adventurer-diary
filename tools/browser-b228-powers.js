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
      if(power!=='bolt'){await page.locator('#cp-roll').fill('8');await page.locator('#cp-final').check();}
      if (power === 'armor') await page.locator('#cp-self').uncheck();
      await page.locator('[data-a="castapply"][data-id="' + power + '"]').click();
      return page;
    }
    function ledger(page) {
      return page.evaluate(() => ({
        pp: SW.get('caster').res.pp, actions: SW.get('caster').combat.actions,
        rows: (SW.S.rooms[0].battleDamageRequests || []).map(x => ({ id:x.id, name:x.name, kind:x.powerKind, damage:x.damage, status:x.status }))
      }));
    }
    const blast = await setup('blast');
    assert.deepEqual(await ledger(blast), { pp:10, actions:0, rows:[] });
    await blast.locator('#net-blast-mode').selectOption('large', { timeout: 5000 });
    for (const [name, damage] of [['Первая цель','9'], ['Вторая цель','7']]) {
      const row = blast.locator('#md .net-campaign-card').filter({ hasText:name });
      await row.locator('[data-net-target]').check();
      await row.locator('[id^="net-hit-"]').fill(damage);
    }
    await blast.locator('#net-power-final').check();
    await blast.locator('[data-a="netpowerapply"]').click();
    let result = await ledger(blast);
    assert.deepEqual([result.pp,result.actions], [6,1]);
    assert.deepEqual(result.rows.map(row => [row.name,row.kind,row.damage,row.status]).sort(),
      [['Вторая цель','attack',7,'applied'],['Первая цель','attack',9,'applied']]);
    assert.equal(new Set(result.rows.map(row => row.id)).size,2);
    console.log('PASS POWER-01 NPC Blast opens target selection, spends four PP once and applies separate results');

    const bolt = await setup('bolt');
    for (const [name, damage] of [['Первая цель','8'], ['Вторая цель','6']]) {
      const row = bolt.locator('#md .net-campaign-card').filter({ hasText:name });
      await row.locator('[data-bolt-shot252="1"]').check();
      await row.locator('[id^="net-hit-"]').fill(damage);
      await row.locator('[id^="net-bolt-roll-"][id$="-1"]').fill(damage==='8'?'8':'5');
    }
    assert.match(await bolt.locator('#net-power-plan236').innerText(),/Стрел: 2.*ОС: 2/);
    await bolt.locator('#net-power-final').check();
    await bolt.locator('[data-a="netpowerapply"]').click();
    result=await ledger(bolt);
    assert.deepEqual([result.pp,result.actions], [8,1]);
    assert.deepEqual(result.rows.map(row => [row.name,row.damage]).sort(), [['Вторая цель',6],['Первая цель',8]]);
    console.log('PASS POWER-02 two real targets receive separate same-action Bolt results');

    const armor = await setup('armor');
    await armor.getByLabel('Первая цель', {exact:true}).check();
    await armor.locator('[data-a="netpowerapply"]').click();
    result=await ledger(armor);
    assert.deepEqual([result.pp,result.actions], [8,1]);
    assert.deepEqual(result.rows.map(row => [row.name,row.kind,row.status]), [['Первая цель','effect','applied']]);
    assert.equal(await armor.evaluate(() => SW.get('first').res.effects.some(x => x.powerId === 'armor' && x.remain === 3 && x.maintain === 0)),true);
    console.log('PASS POWER-03 targeted temporary power applies to a full NPC without treating it as damage');

    const burst = await setup('burst');
    for (const [name, damage] of [['Первая цель','9'], ['Вторая цель','7']]) {
      const row = burst.locator('#md .net-campaign-card').filter({ hasText:name });
      await row.locator('[data-net-target]').check();
      await row.locator('[id^="net-hit-"]').fill(damage);
    }
    await burst.locator('#net-power-final').check();
    await burst.locator('[data-a="netpowerapply"]').click();
    assert.deepEqual(await ledger(burst),{ pp:8, actions:1, rows:[] });
    await burst.locator('#area-master-roll225').waitFor({timeout:5000});
    await burst.locator('#md [data-a="netbattleend"]').click();
    assert.match(await burst.locator('#md').innerText(),/Незакрытые заявки/);
    assert.match(await burst.locator('#md').innerText(),/Первая цель/);
    assert.match(await burst.locator('#md').innerText(),/Вторая цель/);
    assert.equal(await burst.locator('#md [data-a="netbattleendconfirm244"]').innerText(),'Завершить принудительно');
    await burst.getByRole('button',{name:'Назад',exact:true}).click();
    assert.equal(await burst.evaluate(()=>SW.S.rooms[0].battleAreaChecks225.filter(row=>row.status==='pending').length),2);
    await burst.locator('[data-a="go"][data-v="gm"]:visible').first().click();
    await burst.locator('.gm-more > summary').click();
    for (const [name, roll] of [['Первая цель','8'], ['Вторая цель','7']]) {
      const button = burst.locator('[data-a="netareamaster225"]').filter({hasText:name});
      if(!await button.isVisible()){
        const group=burst.locator('details').filter({has:button}).last();
        await group.locator(':scope > summary').click({timeout:5000});
      }
      await button.click({timeout:5000});
      assert.match(await burst.locator('#md .mb').innerText(),/сложность 8/);
      await burst.locator('#area-master-roll225').fill(roll);
      await burst.locator('[data-a="netareamasterapply225"]:not([data-cancel])').click();
    }
    const defended=await ledger(burst);
    assert.deepEqual(defended.rows.map(row=>[row.name,row.damage,row.status]),[['Вторая цель',7,'applied']]);
    assert.deepEqual([defended.pp,defended.actions],[8,1]);
    console.log('PASS POWER-04 opposed Burst uses the actual casting total and leaves no damage on a tied defense');

    const statblock = await browser.newPage({ viewport: { width:390, height:844 } });
    await statblock.route('**/*', route => route.request().url().startsWith(origin + '/') ? route.continue() : route.abort());
    await statblock.goto(origin + '/index.html');
    await statblock.waitForFunction(() => window.SW?.partyInit && SW.netMasterAttackButton224);
    const attacker = await statblock.evaluate(() => {
      const room={id:'statblock-battle',name:'Проверка',players:[],npcs:[],battleDamageMode:'auto'};
      SW.S.rooms.push(room);
      const foe=SW.gmMake('Противник','','',false,'');
      const target=SW.gmMake('Цель','','',true,'');
      foe.atk=[{n:'Удар',sk:'fighting',dmg:'d6',ap:0}];
      foe.side='foe'; target.side='hero'; foe.card={r:'Т',s:0}; target.card={r:'2',s:0};
      foe.combatRoomId=room.id; target.combatRoomId=room.id;
      SW.S.gm.combat.push(foe,target);
      SW.act.netgmopen();
      return foe.id;
    });
    await statblock.locator('[data-a="gnext"]').first().click();
    const card=statblock.locator('[data-gcard="'+attacker+'"]');
    const attack=card.locator('[data-a="netmasterattack224"]');
    if(!await attack.isVisible())await card.locator('.ghead').click();
    await attack.click({timeout:5000});
    assert.equal(await statblock.locator('#master-attack-range224').count(),0);
    await statblock.locator('#master-attack-roll224').fill('12');
    await statblock.locator('#master-attack-dmg224').fill('8');
    await statblock.locator('[data-a="netmasterattackapply224"]').click();
    assert.equal(await attack.count(),0);
    assert.deepEqual(await statblock.evaluate(actor=>[
      SW.S.rooms[0].battleRound.allyAttacks.includes(actor),SW.S.rooms[0].battleDamageRequests.length
    ],attacker),[true,1]);
    console.log('PASS ATTACK-01 master statblock melee uses a single automatic attack and has no range field');
  } finally {
    await browser.close();
    server.close();
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; server.close(); });
