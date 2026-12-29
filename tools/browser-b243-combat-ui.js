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

async function run(){
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const browser=await chromium.launch();
  try{
    const origin='http://127.0.0.1:'+server.address().port;
    const page=await browser.newPage({viewport:{width:390,height:844}});
    await page.route('**/*',route=>route.request().url().startsWith(origin+'/')?route.continue():route.abort());
    await page.goto(origin+'/index.html');
    await page.waitForFunction(()=>window.SW?.netHostSheetBattle&&SW.partyInit);
    await page.evaluate(()=>{
      const D=SW,room={id:'summon-fixture',name:'Два призыва',npcs:[],players:[],battleDamageMode:'auto'};
      D.S.rooms.push(room);D.partyInit(room);
      const c=D.norm(D.mk());c.id='caller';c.name='Призыватель';c.locked=true;
      c.hostCampaign={roomId:room.id,role:'npc'};c.res.card={r:'Т',s:3};c.res.pp=10;
      c.summoned=[
        {id:'one-summon',name:'Первый призыв',mid:'bodyguard',remain:1,wounds:0,wmax:1},
        {id:'two-summon',name:'Второй призыв',mid:'bodyguard',remain:2,wounds:0,wmax:1}
      ];
      D.S.chars.push(c);
      const owner=D.gmMake(c.name,'','',true,c.id);
      owner.side='hero';room.npcs.push({id:'summoner',heroId:c.id,heroMode:'link',fighter:owner});
      D.act.netnpcadd('summoner',{dataset:{room:room.id}});
      const enemy=D.gmMake('Цель проверки','','bodyguard',true);
      enemy.side='foe';room.npcs.push({id:'enemy',fighter:enemy});
      D.act.netnpcadd('enemy',{dataset:{room:room.id}});
      D.S.gm.combat.find(x=>x.npcRef?.npcId==='enemy').card={r:'2',s:0};
      for(let i=0;i<10;i++){let f=D.gmMake('Дополнительный противник '+i,'','bodyguard',true);f.side='foe';room.npcs.push({id:'extra'+i,fighter:f});D.act.netnpcadd('extra'+i,{dataset:{room:room.id}});D.S.gm.combat.find(x=>x.npcRef?.npcId==='extra'+i).card={r:'2',s:i%4};}

      D.net.state.room=room.id;D.save();D.act.netgmopen();
    });
    await page.locator('[data-a="gnext"]').first().click();
    assert.match(await page.locator('.gm-phase').innerText(),/Призыватель/);assert.ok(await page.locator('[data-a="netnpcback"]:visible').count());
    console.log('PASS b243 visible active name and campaign link');
    assert.ok(await page.locator('[data-gcard]').count()>=12);
    assert.match(await page.locator('[data-gcard]').first().innerText(),/Призыватель/);
    console.log('PASS b243 long initiative list active card first');

    for(const width of [320,360,390,430]){
      await page.setViewportSize({width,height:844});
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'initiative overflow '+width);
    }
    await page.setViewportSize({width:390,height:844});
    console.log('PASS b243 initiative mobile widths 320/360/390/430');

    const sheet=async()=>{
      await page.evaluate(()=>SW.act.open('caller'));
      await page.locator('[data-a="tab"][data-t="cmb"]').first().click();
    };
    const allies=async()=>{
      if(await page.locator('.swdock-pb [data-layout-id="combat-summons"]:visible').count())return;
      const dock=page.locator('[data-dock-btn="combat-summons"]:visible');
      if(await dock.count())await dock.first().click();
      assert.ok(await page.locator('[data-layout-id="combat-summons"]:visible').count());
    };
    const ledger=()=>page.evaluate(()=>{
      const D=SW,room=D.S.rooms[0],q=room.battleRound,c=D.get('caller');
      const list=D.S.gm.combat.filter(x=>x.summonRef);
      return {cards:list.map(x=>x.card),ids:list.map(x=>x.id),caller:D.netHostSheetBattle(c).e.id,
        done:q.memberDone.slice(),attacks:q.allyAttacks||[],remains:c.summoned.map(x=>x.remain),
        damage:(room.battleDamageRequests||[]).map(x=>[x.name,x.damage,x.status]),pp:c.res.pp,actions:c.combat.actions};
    });
    await sheet();
    assert.ok(await page.locator('.battle-place243').count());
    console.log('PASS b243 actual NPC sheet displays battle location');
    const before=await ledger();
    assert.equal(before.ids.length,2);
    assert.deepEqual(before.cards,[{r:'Т',s:3},{r:'Т',s:3}]);
    await allies();
    assert.equal(await page.locator('[data-local-summon] [data-a="netmasterattack224"]').count(),0);
    if(await page.locator('[data-dock-x]:visible').count())await page.locator('[data-dock-x]:visible').click();
    await page.locator('[data-a="combatendturn"]:visible').first().click();
    assert.deepEqual((await ledger()).done,[before.caller]);
    assert.deepEqual((await ledger()).remains,[1,2]);
    console.log('PASS SUMMON-01 companions wait for the full NPC and retain the shared card and the last use');
    await page.evaluate(()=>SW.act.netgmopen());assert.match(await page.locator('.gm-phase').innerText(),/Первый призыв/);assert.match(await page.locator('[data-gcard]').first().innerText(),/Первый призыв/);console.log('PASS b243 next active summon visibly moves to top');await sheet();


    await allies();
    const one=page.locator('[data-local-summon="one-summon"]'),two=page.locator('[data-local-summon="two-summon"]');
    await one.locator('[data-a="netmasterattack224"]').first().click();
    await page.locator('#master-attack-target224').selectOption({label:'Цель проверки'});
    await page.locator('#master-attack-roll224').fill('12');
    await page.locator('#master-attack-dmg224').fill('7');
    await page.locator('[data-a="netmasterattackapply224"]').click();
    const attacked=await ledger();
    assert.deepEqual(attacked.attacks,[before.ids[0]]);
    assert.deepEqual(attacked.damage,[['Цель проверки',7,'applied']]);
    assert.deepEqual([attacked.pp,attacked.actions],[10,0]);
    await page.reload();
    await page.waitForFunction(()=>window.SW?.get?.('caller')&&SW.netHostSheetBattle);
    await sheet();await allies();
    assert.equal(await one.locator('[data-a="netmasterattack224"]').count(),0);
    assert.ok(await two.locator('[data-a="netmasterattack224"]').count()>0);
    await one.locator('[data-a="localSummonDone232"]').click();
    assert.deepEqual((await ledger()).done,[before.caller,before.ids[0]]);
    assert.deepEqual((await ledger()).remains,[1,2]);
    await two.locator('[data-a="localSummonDone232"]').click();
    const finished=await ledger();
    assert.deepEqual(finished.done,[before.caller,...before.ids]);
    assert.deepEqual(finished.remains,[1]);
    assert.equal(await one.count(),0);
    assert.deepEqual(finished.attacks,attacked.attacks);
    console.log('PASS SUMMON-02 one attack and a separate done for each companion, persisted through F5, then one expiry');
  }finally{await browser.close();server.close();}
}
run().catch(error=>{console.error(error);process.exitCode=1;server.close();});
