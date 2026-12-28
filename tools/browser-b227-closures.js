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
    await page.waitForFunction(() => window.SW?.partyInit && SW.netAreaDefenseApply225);
    await page.evaluate(() => {
      const D=SW,room={id:'round-cleanup',name:'Проверка',players:[],npcs:[]};
      D.S.rooms.push(room);
      const c=D.norm(D.mk());
      c.id='cleanup-npc';c.name='Цель с защитой';c.locked=true;c.res.card={r:'Т',s:0};
      c.hostCampaign={roomId:room.id,role:'npc'};
      D.S.chars.push(c);
      room.npcs.push({id:'target',heroId:c.id,heroMode:'link',fighter:D.gmMake(c.name,'','',true,c.id)});
      D.act.netnpcadd('target',{dataset:{room:room.id}});
      D.act.netgmopen();
    });
    await page.locator('[data-a="gnext"]').first().click();
    await page.evaluate(() => {
      const D=SW,room=D.S.rooms[0],target=D.S.gm.combat[0];
      room.battleAreaChecks225=[{id:'pending',attack:'committed',epoch:room.battleEpoch,round:room.battleRound.number,
        source:'Проверка',sourceId:'caster',target:target.id,targetName:target.name,status:'pending',damage:7}];
      D.save();
    });
    await page.locator('.gm-more > summary').click();
    await page.locator('[data-a="gmclear"]').click();
    assert.match(await page.locator('#ts').innerText(),/Ожидают защиты/);
    assert.deepEqual(await page.evaluate(() => [
      SW.S.gm.combat.length,SW.S.rooms[0].battleAreaChecks225[0].status
    ]),[1,'pending']);
    console.log('PASS REACT-02 alternate clear button preserves pending defense and its target');
  } finally {
    await browser.close();
    server.close();
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; server.close(); });
