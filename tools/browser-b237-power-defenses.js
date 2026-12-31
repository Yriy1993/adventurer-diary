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
    async function setup(power,roll=8) {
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
      await page.locator('#cp-roll').fill(String(roll));
      await page.locator('#cp-final').check();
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
    async function select(page,name){await page.locator('#md label').filter({hasText:name}).locator('[data-net-target]').check();}
    async function defend(page,name,roll,dieOne=false){
      await page.locator('#area-master-roll225').waitFor({timeout:5000});
      assert.ok((await page.locator('#md h3').innerText()).includes(name));
      await page.locator('#area-master-roll225').fill(String(roll));
      if(dieOne)await page.locator('#area-master-natural237').check();
      await page.locator('[data-a="netareamasterapply225"]:not([data-cancel])').click();
    }
    const stun=await setup('stun');
    await select(stun,'Первая цель'); await select(stun,'Вторая цель');
    await stun.locator('[data-a="netpowerapply"]').click();
    assert.deepEqual(await ledger(stun),{pp:8,actions:1,rows:[]});
    await stun.evaluate(()=>{let c=SW.get('first');c.res.sh=true;c.res.wo=1;c.states.push('shaken');SW.save();});
    await stun.locator('#area-master-roll225').waitFor({timeout:5000});
    assert.match(await stun.locator('#md h3').textContent(),/Выносливость −2/);
    await defend(stun,'Первая цель',5);await defend(stun,'Вторая цель',6);
    let state=await stun.evaluate(()=>({first:[SW.get('first').res.sh,SW.get('first').res.wo],second:[SW.get('second').res.sh,SW.get('second').res.wo],rows:SW.S.rooms[0].battleDamageRequests}));
    assert.deepEqual(state.first,[true,1]);assert.deepEqual(state.second,[false,0]);assert.equal(state.rows.length,1);assert.equal(state.rows[0].powerId,'stun');
    console.log('PASS DEF-01 Stun uses Vigor -2 on raise; failed already-shaken target gains no wound and tied defense passes');
    const blind=await setup('blind');await select(blind,'Первая цель');await select(blind,'Вторая цель');await blind.locator('#net-power-variant236').selectOption('medium');
    await blind.locator('[data-a="netpowerapply"]').click();await blind.locator('#area-master-roll225').waitFor({timeout:5000});
    assert.match(await blind.locator('#md h3').textContent(),/Ловкость −4/);
    for(let i=0;i<2;i++){
      await blind.locator('#area-master-roll225').waitFor({timeout:5000});
      const first=(await blind.locator('#md h3').innerText()).includes('Первая цель');
      await defend(blind,first?'Первая цель':'Вторая цель',first?12:8,first);
    }
    state=await blind.evaluate(()=>({checks:SW.S.rooms[0].battleAreaChecks225,rows:SW.S.rooms[0].battleDamageRequests,first:SW.get('first').res.wo}));
    assert.equal(state.first,0);assert.equal(state.rows.length,1);assert.match(state.rows[0].note,/Единица/);assert.equal(state.rows[0].powerKind,'manual');assert.equal(state.checks.find(x=>x.targetName==='Первая цель').naturalOne237,true);
    assert.match(state.rows[0].note,/Защита −2.*зрения, −6.*до выхода из Шока/);
    assert.deepEqual(state.checks.map(x=>x.blindOutcome267).sort(),['averted','full']);
    console.log('PASS DEF-02 Blind natural trait die one overrides successful total, exact manual consequences, no fabricated damage');
    const flash=await setup('blind');await select(flash,'Первая цель');await flash.locator('[data-a="netpowerapply"]').click();
    await defend(flash,'Первая цель',7);
    const flashResult=await flash.evaluate(()=>({outcome:SW.S.rooms[0].battleAreaChecks225[0].blindOutcome267,request:SW.S.rooms[0].battleDamageRequests[0]}));
    assert.equal(flashResult.outcome,'flash');
    assert.match(flashResult.request.note,/Шок и Защита −2 до следующего хода цели/);
    const wave=await setup('wave');await select(wave,'Первая цель');await select(wave,'Вторая цель');await wave.locator('[data-a="netpowerapply"]').click();await wave.locator('#area-master-roll225').waitFor({timeout:5000});
    assert.match(await wave.locator('#md h3').textContent(),/Сила −2/);
    await defend(wave,'Первая цель',2);await defend(wave,'Вторая цель',6);
    state=await wave.evaluate(()=>({rows:SW.S.rooms[0].battleDamageRequests,first:SW.get('first').res.wo}));assert.equal(state.first,0);assert.equal(state.rows.length,1);assert.equal(state.rows[0].powerKind,'manual');
    console.log('PASS DEF-03 Wave requests Strength, failure is manual geometry rather than automatic damage');
    const scatter=await setup('blast',2);const target=scatter.locator('#md .net-campaign-card').filter({hasText:'Первая цель'});await target.locator('[data-net-target]').check();await target.locator('[id^="net-hit-"]').fill('7');await scatter.locator('#net-blast-mode').selectOption('large');await scatter.locator('#net-power-final').check();
    await scatter.locator('[data-a="netpowerapply"]').click();assert.deepEqual(await ledger(scatter),{pp:10,actions:0,rows:[]});await scatter.locator('#net-scatter237').check();await scatter.locator('[data-a="netpowerapply"]').click();let result=await ledger(scatter);assert.deepEqual([result.pp,result.actions,result.rows.length,result.rows[0].damage],[6,1,1,7]);assert.equal(await scatter.evaluate(()=>SW.S.rooms[0].battleDamageRequests[0].scatter237),true);
    console.log('PASS DEF-04 failed Blast requires confirmed scattered template and charges selected mode once');
  } finally { await browser.close(); await new Promise(resolve=>server.close(resolve)); }
}
run().catch(e=>{console.error(e);process.exitCode=1;});
