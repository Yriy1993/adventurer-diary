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
    if(process.env.ENTANGLE267){
      const page=await setup('entangle');
      const stats=()=>page.evaluate(()=>{
        const D=SW;
        return ['first','second'].map(id=>{
          const c=D.get(id),v=D.dv(c),m=D.attackPersonalMods(c,'hand1','fighting',true,v);
          return {level:D.entangleLevel267(c),pace:v.pace,parry:v.parry,physical:D.entangleSkill267(c,'agility'),
            spirit:D.entangleSkill267(c,'spirit'),penalty:m.parts.find(m=>m.n==='Путы')?.v||0,actions:c.combat.actions};
        });
      });
      const base=await stats();
      await page.locator('#net-power-variant236').waitFor({timeout:5000});
      assert.deepEqual(await page.locator('#net-power-variant236 option').evaluateAll(options=>options.map(x=>x.value)),['single','medium']);
      await page.locator('#net-power-variant236').selectOption('medium');
      await select(page,'Первая цель');await select(page,'Вторая цель');
      await page.locator('[data-a="netpowerapply"]').click();
      assert.equal((await ledger(page)).pp,6);
      const resolved=new Set();
      for(let i=0;i<2;i++){
        const roll=page.locator('#area-master-roll225');
        if(!await roll.isVisible()){
          await page.locator('[data-a="go"][data-v="gm"]:visible').first().click();
          await page.locator('.gm-more summary').click();
          await page.locator('.gm-more [data-a="netareamaster225"]').first().click();
        }
        await roll.waitFor({timeout:5000});
        const first=(await page.locator('#md h3').innerText()).includes('Первая цель');
        assert.ok(!resolved.has(first));resolved.add(first);
        await defend(page,first?'Первая цель':'Вторая цель',first?6:4);
      }
      const bound=[{...base[0],level:1,pace:base[0].pace-2,physical:1,penalty:-2},
        {...base[1],level:2,pace:0,physical:2}];
      assert.deepEqual(await stats(),bound);
      await page.reload();await page.waitForFunction(()=>window.SW?.entangleLevel267);
      assert.deepEqual(await stats(),bound);
      console.log('PASS ENT-01 opposed checks by target, both levels, linked Pace and skill modifiers, no Parry penalty, F5');
      await page.setViewportSize({width:1280,height:844});
      await page.evaluate(()=>SW.act.netgmopen());
      async function toTurn(id){
        for(let i=0;i<5;i++){
          if(await page.evaluate(id=>{
            const e=SW.S.gm.combat.find(x=>x.npcRef?.npcId==='npc-'+id);
            return e&&SW.netRoundActive(e);
          },id))return;
          await page.locator('[data-a="gnext"]:visible').first().click();
        }
        assert.fail('Turn unavailable: '+id);
      }
      await toTurn('second');
      const escape=page.locator('.gcard').filter({has:page.locator('.gname',{hasText:'Вторая цель'})}).locator('[data-a="entangleescape267"]');
      await escape.click();
      await page.locator('#escape-roll267').fill('4');
      await page.locator('[data-a="entangleescapeapply267"]').click();
      assert.deepEqual(await stats(),[bound[0],{...base[1],actions:1}]);
      await toTurn('first');
      await page.locator('.gcard').filter({has:page.locator('.gname',{hasText:'Первая цель'})}).locator('[data-a="entangleescape267"]').click();
      await page.locator('#escape-attr267').selectOption('strength');
      await page.locator('#escape-roll267').fill('3');
      await page.locator('[data-a="entangleescapeapply267"]').click();
      assert.deepEqual(await stats(),[{...bound[0],actions:1},base[1]]);
      console.log('PASS ENT-02 self-release by Agility succeeds at 4 and failed Strength check consumes one action');
      return;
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
    const blind=await setup('blind');
    const before=await blind.evaluate(()=>SW.dv(SW.get('first')).parry);
    await blind.locator('#net-power-variant236').selectOption('medium');
    await select(blind,'Первая цель');await select(blind,'Вторая цель');
    assert.equal(await blind.locator('#md [data-net-target]:checked').count(),2);
    await blind.locator('[data-a="netpowerapply"]').click();
    assert.equal(await blind.evaluate(()=>SW.S.rooms[0].battleAreaChecks225.length),2);
    await blind.locator('#area-master-roll225').waitFor({timeout:5000});
    assert.match(await blind.locator('#md h3').textContent(),/Ловкость −4/);
    const answered=new Set();
    for(let i=0;i<2;i++){
      const roll=blind.locator('#area-master-roll225');
      if(!await roll.isVisible()){
        await blind.locator('[data-a="go"][data-v="gm"]:visible').first().click();
        await blind.locator('.gm-more summary').click();
        await blind.locator('.gm-more [data-a="netareamaster225"]').first().click();
      }
      await roll.waitFor({timeout:5000});
      const name=(await blind.locator('#md h3').innerText()).includes('Первая цель')?'Первая цель':'Вторая цель';
      assert.ok(!answered.has(name));answered.add(name);
      await defend(blind,name,name==='Первая цель'?12:8,name==='Первая цель');
    }
    const fullState=()=>blind.evaluate(()=>{
      const D=SW,c=D.get('first'),r=D.S.rooms[0];
      return {parry:D.dv(c).parry,vision:D.blindVisionPenalty267(c,true),nonvisual:D.blindVisionPenalty267(c,false),
        wounds:c.res.wo,shaken:D.isShaken(c),outcomes:r.battleAreaChecks225.map(x=>x.blindOutcome267).sort(),
        applied:r.battleDamageRequests.map(x=>[x.powerKind,x.note,x.status])};
    });
    assert.deepEqual(await fullState(),{parry:before-2,vision:-6,nonvisual:0,wounds:0,shaken:true,
      outcomes:['averted','full'],applied:[['effect','blindFull267','applied']]});
    await blind.reload();await blind.waitForFunction(()=>window.SW?.blindVisionPenalty267);
    assert.equal((await fullState()).vision,-6);
    await blind.evaluate(()=>{const D=SW,c=D.get('first');c.res.sh=false;c.states=c.states.filter(id=>id!=='shaken');D.touch(c);});
    assert.equal((await fullState()).parry,before);
    assert.equal((await fullState()).vision,0);
    console.log('PASS DEF-02 natural Agility one, no wounds, two numeric modifiers only where applicable, F5 and Shaken recovery');

    const flash=await setup('blind');
    await flash.setViewportSize({width:1280,height:844});
    const flashBefore=await flash.evaluate(()=>SW.dv(SW.get('first')).parry);
    await select(flash,'Первая цель');await flash.locator('[data-a="netpowerapply"]').click();
    await defend(flash,'Первая цель',7);
    const flashState=()=>flash.evaluate(()=>{
      const D=SW,c=D.get('first'),r=D.S.rooms[0];
      return {parry:D.dv(c).parry,shaken:D.isShaken(c),vision:D.blindVisionPenalty267(c,true),
        outcome:r.battleAreaChecks225[0].blindOutcome267,note:r.battleDamageRequests[0].note};
    });
    assert.deepEqual(await flashState(),{parry:flashBefore-2,shaken:true,vision:0,outcome:'flash',note:'blindFlash267'});
    await flash.locator('[data-a="go"][data-v="gm"]:visible').first().click();
    for(let i=0;i<3&&(await flashState()).parry!==flashBefore;i++)await flash.locator('[data-a="gnext"]:visible').first().click();
    assert.equal((await flashState()).parry,flashBefore);
    assert.equal((await flashState()).shaken,true);
    console.log('PASS DEF-02 flash expires at the target turn and retains Shaken');

    if(process.env.BLIND267)return;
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
