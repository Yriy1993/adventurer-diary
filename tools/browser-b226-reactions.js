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
    await page.waitForFunction(() => window.SW?.netBattleSnapshot && SW.partyInit);
    // Controlled fixture for the authority and recipient-filter contracts. No live transport.
    const result = await page.evaluate(() => {
      const D = SW;
      const room = { id: 'reaction-campaign', players: [], npcs: [], battleVisible: true,
        battleEpoch: 'reaction-battle', battleRound: { number: 2, phase: 'finished', rev: 5 } };
      D.S.rooms.push(room);
      for (const id of ['one', 'two']) {
        room.players.push({ did: id, heroId: 'hero-' + id, build: 226, heroRights: { wo: true, sh: true } });
        const fighter = D.gmMake('Test ' + id, '', '', true, '');
        fighter.id = 'fighter-' + id;
        fighter.netRef = { roomId: room.id, did: id, heroId: 'hero-' + id };
        D.S.gm.combat.push(fighter);
      }
      const rows = Array.from({ length: 22 }, (_, index) => {
        const did = index === 21 ? 'two' : 'one';
        return { id: 'request-' + index, attack: 'attack-' + index, epoch: room.battleEpoch,
          round: 2, target: 'fighter-' + did, did, heroId: 'hero-' + did, source: 'Test source',
          sourceId: 'test-source', targetName: 'Test ' + did, status: 'pending', damage: 5 };
      });
      const expired = { ...rows[0], id: 'expired', round: 1 };
      room.battleAreaChecks225 = [expired, ...rows];
      function answer(row, roll) {
        return D.netAreaDefenseApply225(room, row.did, {
          target: row.target, heroId: row.heroId, epoch: row.epoch, round: row.round, check: row.id, roll
        });
      }
      const snapshotOne = D.netBattleSnapshot(room, 'one').areaChecks225;
      const snapshotTwo = D.netBattleSnapshot(room, 'two').areaChecks225;
      const late = answer(expired, 1);
      const finishedEarly = D.netRoundFinish(room);
      const resolved = answer(rows[0], 6);
      const replay = answer(rows[0], 1);
      return { first: snapshotOne.map(x => x.id), second: snapshotTwo.map(x => x.id),
        late, finishedEarly, resolved, replay, roll: rows[0].roll };
    });
    const expected = { first: Array.from({ length: 21 }, (_, index) => 'request-' + index),
      second: ['request-21'], late: 'denied', finishedEarly: false, resolved: 'applied', replay: 'applied', roll: 6 };
    if (process.env.SW_TEST_SCENARIO !== 'acl') {
      assert.deepEqual(result, expected);
      console.log('PASS REACT-01 authoritative round, separate recipients, 21 requests and idempotent answer');
    }

    const acl = await page.evaluate(() => {
      const D = SW, npc = D.norm(D.mk());
      npc.id = 'npc-test'; npc.name = 'NPC'; npc.locked = true;
      const room = { id: 'acl-campaign', players: [
        { did: 'steward', heroId: 'steward-hero', build: 226 },
        { did: 'guest', heroId: 'guest-hero', build: 226 }
      ], npcs: [{ id: 'npc-record', heroId: npc.id, fighter: {} }] };
      npc.hostCampaign = { roomId: room.id, role: 'npc' };
      D.S.chars.push(npc); D.S.rooms.push(room);
      const p = D.partyInit(room);
      p.mode = 'steward'; p.steward = 'steward'; p.money = 10;
      p.locations = [{ id: 'camp', name: 'Camp', type: 'camp', status: 'active', permanent: false }];
      p.presence = [
        { did: 'npc:' + npc.id, hero: npc.id, site: 'camp' },
        { did: 'steward', hero: 'steward-hero', site: 'camp' },
        { did: 'guest', hero: 'guest-hero', site: 'camp' }
      ];
      p.storages.push({ id: 'common', name: 'Shared', kind: 'vehicle', site: 'camp', ownership: 'shared',
        kg: 300, caps: { xs: null, s: null, m: null, l: null, xl: null }, items: [] });
      const execute = (did, type, fields) => D.partyTest.hostCommand(room, did, {
        id: D.uid(), type, expected: room.party.rev, ...fields
      });
      const whole = { type: 'campStoreMove221', storage: 'common', site: 'camp', park: true };
      const npcMove = execute('@master', whole.type, { ...whole, npc: npc.id });
      const guestMove = execute('guest', whole.type, { ...whole, hero: 'guest-hero' });
      const stewardMove = execute('steward', whole.type, { ...whole, hero: 'steward-hero' });
      const req = D.partyTest.npcTransfer(room, npc, { type: 'withdraw', qty: 3, kind: 'money' });
      const before = [room.party.money, D.get(npc.id).money];
      const request = room.party.requests.at(-1)?.id;
      const approved = request&&execute('steward', 'approve', { hero: 'steward-hero', request }).ok;
      const after = [room.party.money, D.get(npc.id).money];
      return { npc: npcMove.ok, guest: guestMove.ok, steward: stewardMove.ok,
        pending: req.status, approved, debit: before[0] - after[0], credit: after[1] - before[1] };
    });
    assert.deepEqual(acl, { npc: false, guest: false, steward: true, pending: 'pending', approved: true, debit: 3, credit: 3 });
    console.log('PASS ACL-01 NPC and guest obey the same steward gate and approval transfers funds once');

    const gift = await page.evaluate(() => {
      const room = SW.S.rooms.find(r => r.id === 'acl-campaign');
      const ret = SW.partyTest.hostCommand(room, '@master', {
        id: 'gift', type: 'addVehicle', vid: 'cart', name: 'Подарок', pay: 'free'
      });
      if (!ret.ok) throw Error(ret.why);
      SW.act.partyHostOpen(room.id);
      return room.party.storages.find(st => st.vehicle).id;
    });
    await page.locator('.party-store-toggle[data-id="' + gift + '"]').click();
    const escort = page.locator('#store-escort-' + gift);
    const assign = page.locator('[data-a="storeEscortMaster223"][data-id="' + gift + '"]');
    await escort.selectOption(JSON.stringify(['steward','steward-hero']));
    await assign.click();
    assert.equal(await page.evaluate(id => SW.S.rooms.find(r => r.id === 'acl-campaign').party
      .storages.find(st => st.id === id).awaitingEscort223, gift), true);
    await page.locator('#store-ownership-' + gift).selectOption('personal');
    await escort.selectOption(JSON.stringify(['steward','steward-hero']));
    await assign.click();

    await escort.selectOption(JSON.stringify(['guest','guest-hero']));
    await assign.click();
    const title = () => page.evaluate(id => {
      const room=SW.S.rooms.find(r => r.id === 'acl-campaign');
      const st=room.party.storages.find(st => st.id === id);
      return { owner: st.owner, escort: st.campTravel221, private: st.access === 'private',
        recipientSees: SW.partyTest.view(room, 'steward', [], 0).storages.some(st => st.id === id),
        escortSees: SW.partyTest.view(room, 'guest', [], 0).storages.some(st => st.id === id) };
    }, gift);
    const expectedTitle = { owner: { did: 'steward', hero: 'steward-hero' },
      escort: { did: 'guest', hero: 'guest-hero' }, private: true, recipientSees: true, escortSees: false };
    assert.deepEqual(await title(), expectedTitle);
    await page.reload();
    await page.waitForFunction(() => window.SW?.partyTest?.hostCommand);
    assert.deepEqual(await title(), expectedTitle);
    console.log('PASS ACL-02 explicit title, independent escort, private snapshot and F5 use the same vehicle');
  } finally {
    await browser.close();
    server.close();
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; server.close(); });
