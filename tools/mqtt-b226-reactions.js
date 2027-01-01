'use strict';

// Real MQTT with three isolated browser contexts and a synthetic campaign.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..');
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
const timeout = 45_000;
const expectedBuild = process.env.BROWSER_BUILD || '268';
const burst = process.argv.includes('--burst');
const shock260 = process.argv.includes('--shock260');
const release265 = process.argv.includes('--release265');
const protection266 = process.argv.includes('--protection266');
const replay267 = process.argv.includes('--replay267');
const condition267 = process.argv.includes('--blind267')?'blind':process.argv.includes('--entangle267')?'entangle':'';
const mobility266 = process.argv.includes('--mobility266');
const guestGrenade = process.argv.includes('--guest-grenade');
const interruptAttack = process.argv.includes('--interrupt-attack');
const npcSummon = process.argv.includes('--npc-summon');
const guestSummon = process.argv.includes('--guest-summon');

async function run() {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const browser = await chromium.launch();
  const url = 'http://127.0.0.1:' + server.address().port + '/index.html';
  let phase = 'start';
  try {
    let pauseFirstOutbound = false;
    async function client(interruptible = false) {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
      if (interruptible) {
        await context.routeWebSocket(/^wss?:\/\//, browserSocket => {
          const broker = browserSocket.connectToServer();
          browserSocket.onMessage(data => {
            if (!pauseFirstOutbound) broker.send(data);
          });
        });
      }
      const page = await context.newPage();
      await page.goto(url);
      await page.waitForFunction(() => window.SW?.net?.online && SW.netBattleSnapshot);
      return { context, page };
    }
    const [host, first, second] = await Promise.all([client(), client(!release265&&!protection266&&!mobility266), client()]);
    phase = 'connect real guests and receive rules';
    const code = await host.page.evaluate(() => {
      const D = SW, api = D.net.online, code = api.newCode();
      const room = { id: 'reactions-test', name: 'Проверка синхронизации', code, online: true,
        battleDamageMode: 'auto', players: [], npcs: [], rulesRev: 1,
        rulesData: { rules: D.cp(D.S.rules), states: {}, sig: D.rulesSig() } };
      D.S.rooms = [room];
      D.net.state.room = room.id;
      D.save();
      api.hostOpen(code);
      return code;
    });
    async function join(page, id) {
      await page.evaluate(code => SW.net.online.guestJoin(code), code);
      await page.waitForFunction(() => SW.net.online.campaigns().some(r => r.rulesData && r.rulesHave === r.rulesRev), null, { timeout });
      return page.evaluate(({id,guestGrenade,guestSummon,shock260,release265,protection266,mobility266}) => {
        const D = SW, api = D.net.online, room = api.campaigns()[0];
        const c = D.norm(D.mk());
        c.id = c.name = id; c.locked = true; c.rulesSig = room.rulesData.sig;
        if(release265&&id==='Первый боец'){
          c.ed=[{id:'ab_magic',count:1}];c.pw=[{id:'bolt'}];c.sk.spellcasting=8;c.res.pp=10;c.cmb.atks=2;
          c.ge=[{uid:'live-laser265',id:'laserPistol',slot:'hand1',qty:1,mag:20,magMax:24},
            {uid:'live-stock265',id:'battery',slot:'belt',qty:1,left:2}];
        }
        if(mobility266&&id==='Первый боец'){
          c.ed=[{id:'ab_magic',count:1}];c.pw=[{id:'bolt'}];c.sk.spellcasting=8;c.res.pp=10;
          c.ge=[{uid:'live-mobility-laser',id:'laserPistol',slot:'hand1',qty:1,mag:24,magMax:24}];
          D.netApplyTimedPower(c,'quickness',8,'');D.netApplyTimedPower(c,'speed',8,'');
        }
        if(protection266){
          if(id==='Первый боец'){c.cmb.atks=2;c.sk.shooting=8;c.ge=[{uid:'live-laser266',id:'laserPistol',slot:'hand1',qty:1,mag:24,magMax:24}];}
          else c.res.effects=[{id:'live-invisible266',name:'Невидимость',powerId:'invisibility',remain:3,raises:0}];
        }
        if(shock260){c.res.sh=true;c.states=['shaken'];c.res.ben=3;c.at.spirit=8;}
        if(guestSummon&&id==='Первый боец'){
          c.pw=[{id:'summonAlly'}];
          c.summoned=[{id:'live-guest-summon',name:'Телохранитель',mid:'bodyguard',powerId:'summonAlly',remain:1,wounds:0,wmax:1}];
        }
        if(guestGrenade&&id==='Первый боец')c.ge=[{uid:'guest-grenade',id:'grenade',qty:2,left:2,slot:''}];
        D.S.chars.push(c); D.bindCampaignHero(c, room); D.touch(c); D.act.open(c.id);
        api.heroChanged();
        return api.selfDid();
      }, {id,guestGrenade,guestSummon,shock260,release265,protection266,mobility266});
    }
    const ids = await Promise.all([join(first.page, 'Первый боец'), join(second.page, 'Второй боец')]);
    await host.page.waitForFunction(ids => ids.every(did => SW.S.rooms[0].players.some(p => p.did === did && p.heroId && p.heroStats)), ids, { timeout });
    if(protection266)await host.page.waitForFunction(()=>SW.S.rooms[0].players.some(p=>p.heroId==='Второй боец'&&SW.netHeroStats(p.heroStats)?.defense266?.invisible),null,{timeout});
    console.log('PASS MQTT-REACT-01 two isolated guests receive rules and register their sheets');

    phase = 'prepare synthetic roster and begin the round in the UI';
    const npc = await host.page.evaluate(({ids,burst,condition267,guestGrenade,npcSummon,guestSummon,shock260,release265,protection266,mobility266}) => {
      const D = SW, room = D.S.rooms[0], npc = D.norm(D.mk());
      npc.id = 'test-npc'; npc.name = 'Ведущий боец'; npc.locked = true;
      npc.ge = [{ uid: 'test-grenade', id: 'grenade', qty: 2, left: 2, slot: '' }];
      if(protection266)D.netApplyTimedPower(npc,'deflection',4,'');
      if(release265)npc.res.effects=[{id:'host-only265',name:'Закрытый эффект',desc:'Эффект ведущего',remain:2}];
      if(burst||condition267){
        npc.ed=[{id:'ab_magic',count:1}];npc.pw=[{id:condition267||'burst'}];npc.sk.spellcasting=8;npc.res.pp=10;
      }
      if(npcSummon)npc.summoned=[{id:'live-npc-summon',name:'Союзник ведущего',mid:'bodyguard',remain:1,wounds:0,wmax:1}];
      npc.hostCampaign = { roomId: room.id, role: 'npc' };
      npc.res.card = { r: guestGrenade||guestSummon||shock260||release265||protection266||mobility266?'2':'Т', s: 3 };
      D.S.chars.push(npc); D.touch(npc);
      const fighter = D.gmMake(npc.name, '', '', true, npc.id);
      fighter.side = 'foe';
      room.npcs = [{ id: 'npc-record', heroId: npc.id, heroMode: 'link', fighter }];
      D.act.netnpcadd('npc-record', { dataset: { room: room.id } });
      ids.forEach((did, i) => {
        if (!D.netBattleAddParticipant(room, did)) throw Error('Could not prepare participant');
        const row = D.S.gm.combat.find(x => x.netRef?.did === did);
        row.card = { r: shock260||release265||protection266||mobility266?(i===0?'Т':'К'):(guestGrenade||guestSummon)&&i===0?'Т':String(2 + i), s: 0 };
      });
      room.battleVisible = true;
      D.save(); D.act.netgmopen();
      return npc.id;
    }, {ids,burst,condition267,guestGrenade,npcSummon,guestSummon,shock260,release265,protection266,mobility266});
    await host.page.locator('[data-a="gnext"]').first().click();
    await host.page.waitForFunction(() => SW.S.rooms[0].battleRound?.phase === 'active');



    if(condition267){
      phase=condition267+' addressed b267 MQTT';
      const [master,one,two]=[host.page,first.page,second.page],blind=condition267==='blind';
      for(const page of [master,one,two])assert.equal(await page.evaluate(()=>String(SW_BUILD)),expectedBuild);
      async function sheet(page,id){
        await page.evaluate(id=>SW.act.open(id),id);
        await page.locator('[data-a="tab"][data-t="cmb"]:visible').first().click();
      }
      await sheet(master,npc);
      const dock=master.locator('[data-dock-btn="combat-powers"]:visible');if(await dock.count())await dock.first().click();
      const cast=master.locator('[data-a="quickcast"][data-id="'+condition267+'"]:visible');
      if(!await cast.count())await master.locator('summary:visible').filter({hasText:'Изученные силы'}).first().click();
      await cast.first().click();
      await master.locator('#cp-roll').fill('8');await master.locator('#cp-final').check();
      await master.locator('[data-a="castapply"][data-id="'+condition267+'"]').click();
      await master.locator('#net-power-variant236').selectOption('medium');
      const names=['Первый боец','Второй боец'];
      for(const name of names)await master.locator('#md label').filter({hasText:name}).locator('[data-net-target]').check();
      await master.locator('[data-a="netpowerapply"]').click();
      await Promise.all([one,two].map(page=>page.locator('#area-roll225').waitFor({timeout})));
      for(const [index,page] of [one,two].entries()){
        assert.match(await page.locator('#area-reaction-dialog').innerText(),new RegExp(names[index]));
      }
      await one.reload();await one.locator('#area-roll225').waitFor({timeout});
      pauseFirstOutbound=true;
      await one.locator('#area-roll225').fill(blind?'12':'6');
      if(blind)await one.locator('#area-natural237').check();
      await one.locator('[data-a="netareaanswer225"]').click();
      await one.waitForFunction(()=>SW.S.netReactionOutbox.length===1,null,{timeout});
      await two.locator('#area-roll225').fill(blind?'8':'4');
      await two.locator('[data-a="netareaanswer225"]').click();
      pauseFirstOutbound=false;
      await one.reload();
      await master.waitForFunction(()=>SW.S.rooms[0].battleAreaChecks225?.filter(x=>x.status==='resolved').length===2,null,{timeout});
      assert.deepEqual(await master.evaluate(npc=>{const c=SW.get(npc);return [c.res.pp,c.combat.actions,SW.S.rooms[0].battleDamageRequests.length];},npc),[6,1,blind?1:2]);
      if(blind){
        await one.waitForFunction(name=>SW.blindVisionPenalty267(SW.get(name),true)===-6,names[0],{timeout});
      }else{
        await Promise.all([one,two].map((page,i)=>page.waitForFunction(({name,level})=>SW.entangleLevel267(SW.get(name))===level,{name:names[i],level:i+1},{timeout})));
      }
      for(const [page,other] of [[one,names[1]],[two,names[0]]]){
        const data=await page.evaluate(other=>{const api=SW.net.online,r=api.campaigns()[0];return api.battleView(r.code).data.order.find(e=>e.name===other);},other);
        assert.ok(data);assert.equal(data.entangle267,undefined);assert.equal(data.blindFlash267,undefined);
        assert.doesNotMatch(JSON.stringify(data.state.labels),/Ослеплён|В путах|Скован путами/);
      }
      console.log('PASS MQTT b267 '+condition267+': addressed responses, F5 resubmission, one application per target, private state');
      if(!blind){
        phase='entangle guest escape and aid';
        await master.evaluate(()=>SW.act.netgmopen());
        async function advanceTo(name){
          for(let step=0;step<3;step++){
            if(await master.evaluate(name=>{
              const e=SW.S.gm.combat.find(x=>x.netRef?.heroId===name);
              return e&&SW.netRoundActive(e);
            },name))return;
            await master.locator('[data-a="gnext"]:visible').first().click();
          }
          assert.fail('Turn unavailable: '+name);
        }
        await advanceTo(names[1]);
        await sheet(two,names[1]);
        const ready=page=>page.waitForFunction(()=>{const api=SW.net.online,r=api.campaigns()[0],b=r&&api.battleView(r.code);return b?.fresh&&b.data.order.some(e=>e.owned&&e.kind==='pc'&&e.active)&&api.battleAttackReady(r.code);},null,{timeout});
        await ready(two).catch(async error=>{console.error(await two.evaluate(()=>{const api=SW.net.online,r=api.campaigns()[0],b=api.battleView(r.code);return {fresh:b?.fresh,canDamage:b?.data.canDamage,blocked:b?.data.attackBlocked,own:b?.data.order.filter(e=>e.owned).map(e=>[e.name,e.active,e.entangle267]),ready:api.battleAttackReady(r.code)};}));throw error;});
        await two.locator('#net-personal-combat [data-a="entangleescape267"]').click();
        await two.locator('#escape-target267').selectOption({label:names[0]});
        await two.locator('#escape-attr267').selectOption('strength');
        await two.locator('#escape-roll267').fill('6');
        await two.locator('[data-a="entangleescapeapply267"]').click();
        await one.waitForFunction(name=>SW.entangleLevel267(SW.get(name))===0,names[0],{timeout});
        assert.equal(await two.evaluate(name=>SW.get(name).combat.actions,names[1]),1);
        assert.equal(await two.evaluate(name=>SW.entangleLevel267(SW.get(name)),names[1]),2);
        await advanceTo(names[0]);
        await sheet(one,names[0]);await ready(one);
        await one.locator('#net-personal-combat [data-a="entangleescape267"]').click();
        await one.locator('#escape-target267').selectOption({label:names[1]});
        await one.locator('#escape-roll267').fill('6');
        await one.locator('[data-a="entangleescapeapply267"]').click();
        await two.waitForFunction(name=>SW.entangleLevel267(SW.get(name))===0,names[1],{timeout});
        assert.equal(await one.evaluate(name=>SW.get(name).combat.actions,names[0]),1);
        console.log('PASS MQTT b267 Entangle: Strength −2 aid consumes one action and clears the addressed state at 4');
      }
      return;
    }
    if(mobility266){
      phase='mobility live MQTT b266';
      const [master,one,two]=[host.page,first.page,second.page];
      for(const p of [master,one,two])assert.equal(await p.evaluate(()=>String(SW_BUILD)),expectedBuild);
      const hero='Первый боец', target=await master.evaluate(()=>SW.S.gm.combat.find(x=>x.npcRef?.npcId==='npc-record').id);
      const ready=()=>one.waitForFunction(()=>{const api=SW.net.online,r=api.campaigns()[0];return !!(r&&api.battleView(r.code)?.data.round?.phase==='active'&&api.battleAttackReady(r.code));},null,{timeout});
      const own=one.locator('#gm-guest-order .gcard').filter({has:one.locator('.gname').getByText(hero,{exact:true})});
      const ledger=()=>one.evaluate(hero=>{const c=SW.get(hero);return [c.combat.actions,c.ge[0].mag,c.res.pp,c.cmb.running266||0];},hero);
      await ready();
      await one.evaluate(hero=>SW.act.open(hero),hero);
      await one.locator('[data-a="tab"][data-t="cmb"]:visible').first().click();
      const run=one.locator('[data-a="speedRun266"]');
      const notices=[];
      one.on('console',m=>{if(m.type()==='warning'||m.type()==='error')notices.push(m.text());});
      await ready();
      await run.click();
      await one.waitForFunction(hero=>SW.get(hero)?.cmb.running266===2,hero,{timeout:6000}).catch(async error=>{
        console.error('Mobility run',await one.evaluate(hero=>{const c=SW.get(hero);return {current:SW.cur()?.id,
          actions:c.combat.actions,active:c.combat.active,turn:SW.mobilitySheetTurn266(c),run:c.cmb.running266,
          powers:SW.mobilityEffects266(c.res.effects),message:document.querySelector('.toast')?.textContent};},hero),notices);
        throw error;
      });
      assert.deepEqual(await ledger(),[0,24,10,2]);
      await master.waitForFunction(()=>SW.S.rooms[0].players.some(p=>SW.netHeroStats(p.heroStats)?.mobility266?.running===2),null,{timeout});
      await one.locator('[data-a="go"][data-v="gm"]:visible').first().click();
      await ready();
      await one.evaluate(()=>{window.mobilityToasts266=[];const toast=SW.toast;SW.toast=function(t,...rest){window.mobilityToasts266.push(String(t));return toast.call(this,t,...rest);};});
      const shots=one.locator('[data-net-shot="0"]');
      for(let attempt=0;attempt<3;attempt++){
        await ready();await one.evaluate(()=>{window.mobilityToasts266.length=0;});
        await own.locator('[data-a="quickAttack250"]').click();
        await one.locator('#md .quick-choice250').filter({hasText:/лазерный пистолет/iu}).click();
        await one.waitForFunction(()=>document.querySelector('[data-net-shot="0"]')||
          window.mobilityToasts266.some(t=>t.includes('Ход или доступная атака изменились')),null,{timeout:6000});
        if(await shots.isVisible())break;
        assert.deepEqual(await ledger(),[0,24,10,2]);
        await one.locator('#md .mf [data-a="mclose"]').click();
      }
      assert.ok(await shots.isVisible());
      await shots.selectOption(target);
      await one.locator('#net-roll-0').fill('1');await one.locator('#net-final-0').check();
      await one.locator('[data-a="nettargetapply"]').click();
      await master.waitForFunction(id=>SW.S.rooms[0].battleDamageRequests?.some(x=>x.target===id&&x.attackOutcome==='miss'),target,{timeout});
      await one.waitForFunction(()=>SW.S.netAttackOutbox.length===0,null,{timeout});
      assert.deepEqual(await ledger(),[1,23,10,2]);
      await one.reload();await one.waitForFunction(()=>window.SW?.net?.online);
      await one.evaluate(code=>SW.net.online.guestJoin(code),code);
      await ready();
      await one.evaluate(hero=>SW.act.open(hero),hero);
      await one.locator('[data-a="tab"][data-t="cmb"]:visible').first().click();
      await one.locator('[data-a="shoot"][data-id="live-mobility-laser"]:visible').first().waitFor();
      assert.equal(await one.locator('[data-a="shoot"][data-id="live-mobility-laser"]:visible').first().isDisabled(),true);
      assert.deepEqual(await ledger(),[1,23,10,2]);
      await two.waitForFunction(()=>{const api=SW.net.online,r=api.campaigns()[0];return api.battleView(r.code)?.data.order.some(x=>x.name==='Первый боец');},null,{timeout});
      assert.equal(await two.evaluate(()=>{const api=SW.net.online,r=api.campaigns()[0];return api.battleView(r.code).data.order.find(e=>e.name==='Первый боец').mobility266;}),undefined);
      assert.equal(await master.evaluate(()=>SW.S.rooms[0].battleDamageRequests.length),1);
      console.log('PASS MQTT mobility: raised Speed free run, private Quickness, one RoF-1 shot and no second after F5');
      return;
    }
    if(protection266){
      phase='protection live MQTT b266';
      const [master,one,two]=[host.page,first.page,second.page];
      for(const p of [master,one,two])assert.equal(await p.evaluate(()=>String(SW_BUILD)),expectedBuild);
      const [firstId,secondId,npcId]=await master.evaluate(()=>{
        const e=SW.S.gm.combat;
        return [e.find(x=>x.netRef?.heroId==='Первый боец').id,e.find(x=>x.netRef?.heroId==='Второй боец').id,e.find(x=>x.npcRef?.npcId==='npc-record').id];
      });
      const waitFresh=p=>p.waitForFunction(()=>{const api=SW.net.online,r=api.campaigns()[0];const b=r&&api.battleView(r.code);return !!(b?.fresh&&b.data.round?.phase==='active'&&api.battleAttackReady(r.code));},null,{timeout});
      const own=one.locator('#gm-guest-order .gcard').filter({has:one.locator('.gname').getByText('Первый боец',{exact:true})});
      await one.evaluate(()=>{window.protectionToasts266=[];const toast=SW.toast;SW.toast=function(text,...rest){window.protectionToasts266.push(String(text));return toast.call(this,text,...rest);};});
      await one.locator('[data-a="go"][data-v="gm"]:visible').first().click();await waitFresh(one);
      function targetView(p){return p.evaluate(()=>{
        const api=SW.net.online,r=api.campaigns()[0],data=api.battleView(r.code).data;
        return {targetIds:data.order.find(e=>e.kind==='pc'&&e.owned).directTargets266,text:JSON.stringify(data)};
      });}
      const original=await targetView(one);
      assert.ok(!original.targetIds.includes(secondId));
      assert.doesNotMatch(original.text,/live-invisible266|defense266/);
      const secret=master.locator('[data-gcard="'+secondId+'"] [data-a="protectionOrder266"]');
      await secret.click();
      await master.locator('#protection-attacker266').selectOption(firstId);
      await master.locator('#protection-roll266').fill('10');
      await master.locator('[data-a="protectionSight266"][data-state="roll"]').click();
      await master.locator('#md .mf [data-a="mclose"]').click();
      await one.waitForFunction(id=>{const api=SW.net.online,r=api.campaigns()[0],v=api.battleView(r.code);const e=v?.data.order.find(e=>e.kind==='pc'&&e.owned);return v?.fresh&&e&&(!e.directTargets266||e.directTargets266.includes(id));},secondId,{timeout});
      async function attack(target,result){
        const choice=one.locator('[data-net-shot="0"]');
        const spend=()=>one.evaluate(()=>{const c=SW.get('Первый боец');return [c.combat.actions,c.ge[0].mag,SW.S.netAttackOutbox.length];});
        const before=await spend();
        for(let attempt=0;attempt<3;attempt++){
          await waitFresh(one);
          await one.evaluate(()=>{window.protectionToasts266.length=0;});
          await own.locator('[data-a="quickAttack250"]').click();
          await one.locator('#md .quick-choice250').filter({hasText:/лазерный пистолет/iu}).click();
          await one.waitForFunction(()=>document.querySelector('[data-net-shot="0"]')||
            window.protectionToasts266.some(t=>t.includes('Ход или доступная атака изменились')),null,{timeout:6000});
          if(await choice.isVisible())break;
          assert.deepEqual(await spend(),before);
          await one.locator('#md .mf [data-a="mclose"]').click();
        }
        assert.ok(await choice.isVisible(),'The weapon picker should open on a current snapshot');
        await choice.selectOption(target);
        await one.locator('#net-roll-0').fill(String(result));
        await one.locator('#net-hit-0').fill('10');await one.locator('#net-final-0').check();
        await one.locator('[data-a="nettargetapply"]').click();
        await master.waitForFunction(id=>SW.S.rooms[0].battleDamageRequests?.some(x=>x.target===id&&x.attackOutcome==='miss'),target,{timeout});
      }
      // Retain the actual saved command to simulate losing its acknowledgement.
      // No attack is composed again and no transport hook is installed.
      if(replay267)await one.evaluate(()=>{
        const write=Storage.prototype.setItem;
        Storage.prototype.setItem=function(key,value){
          const result=write.call(this,key,value);
          if(this===localStorage&&key===SW.KEY){
            const row=JSON.parse(value).netAttackOutbox?.find(x=>x.payload.type==='attackBatch');
            if(row&&!window.issuedAttack267)window.issuedAttack267=row;
          }
          return result;
        };
      });
      await attack(npcId,7);
      await one.waitForFunction(()=>SW.S.netAttackOutbox.length===0,null,{timeout});
      let replayState;
      if(replay267){
        const id=await one.evaluate(()=>{
          const row=window.issuedAttack267;
          if(!row)return null;
          const state=JSON.parse(localStorage.getItem(SW.KEY));
          state.netAttackOutbox=[row];
          localStorage.setItem(SW.KEY,JSON.stringify(state));
          return row.payload.id;
        });
        assert.ok(id,'Expected the original persisted attack');
        replayState=await master.evaluate(id=>{
          const room=SW.S.rooms[0];
          return {id,receipt:room.battleReceipts.find(x=>x.id===id),rows:room.battleDamageRequests.length};
        },id);
        assert.equal(replayState.receipt.result,'applied');
      }
      await one.reload();await one.waitForFunction(()=>window.SW?.net?.online);
      await one.evaluate(code=>{window.protectionToasts266=[];const toast=SW.toast;SW.toast=function(text,...rest){window.protectionToasts266.push(String(text));return toast.call(this,text,...rest);};SW.net.online.guestJoin(code);},code);
      await one.locator('[data-a="go"][data-v="gm"]:visible').first().click();await waitFresh(one);
      phase='protection live MQTT '+expectedBuild+' after F5';
      if(replayState){
        assert.deepEqual(await one.evaluate(()=>{const c=SW.get('Первый боец');return [c.combat.actions,c.ge[0].mag,SW.S.netAttackOutbox.length];}),[1,23,0]);
        assert.deepEqual(await master.evaluate(id=>{
          const room=SW.S.rooms[0];
          return {id,receipt:room.battleReceipts.find(x=>x.id===id),rows:room.battleDamageRequests.length};
        },replayState.id),replayState);
        console.log('PASS MQTT replay: original acknowledged attack restored at F5 with the same receipt and no new spend or result');
      }
      await attack(secondId,9);
      assert.equal(await two.evaluate(()=>SW.get('Второй боец').res.sh),false);
      assert.deepEqual(await one.evaluate(()=>{const c=SW.get('Первый боец');return [c.combat.actions,c.ge[0].mag];}),[2,22]);
      assert.equal(await master.evaluate(()=>SW.S.rooms[0].battleDamageRequests.filter(x=>x.attackOutcome==='miss').length),2);
      console.log('PASS MQTT protection: same build, private individual Notice, Shield and noticed Invisibility cause separate misses, reconnect preserves authorised target and exact spend');
      return;
    }
    if(release265){
      phase='release b265 live MQTT';
      const [master,one,two]=[host.page,first.page,second.page];
      for(const p of [master,one,two])assert.equal(await p.evaluate(()=>String(SW_BUILD)),'265');
      const ready=async p=>p.waitForFunction(()=>{const api=SW.net.online,r=api.campaigns()[0];return r&&api.battleAttackReady(r.code);},null,{timeout});
      const turn=p=>p.locator('#gm-guest-order [data-a="netguestturn"]:not([data-action]):visible').first();
      const close=p=>p.locator('#md .mf [data-a="mclose"]').click();
      const card=(p,name)=>p.locator('#gm-guest-order .gcard').filter({has:p.locator('.gname').getByText(name,{exact:true})});
      const own=card(one,'Первый боец'),foreign=card(one,'Ведущий боец');
      await one.evaluate(()=>{window.liveToast265=[];const origin=SW.toast;SW.toast=function(...args){window.liveToast265.push(String(args[0]));return origin.apply(this,args);};});
      await one.locator('[data-a="go"][data-v="gm"]:visible').first().click();await ready(one);
      await foreign.locator('[data-a="orderMemo265"]').click();
      assert.equal(await foreign.locator('[data-a="orderMemo265"] b').count(),0);
      assert.doesNotMatch(await one.locator('#order-memo-live265').innerText(),/Закрытый эффект/);
      const viewText=await one.evaluate('JSON.stringify(SW.net.online.battleView(SW.net.online.campaigns()[0].code).data)');
      assert.doesNotMatch(viewText,/Закрытый эффект/);await close(one);
      await master.locator('.gcard').filter({hasText:'Ведущий боец'}).locator('[data-a="orderMemo265"]').click();
      assert.match(await master.locator('#order-memo-live265').innerText(),/Закрытый эффект/);await close(master);
      await own.locator('[data-a="quickAttack250"]').click();
      await one.locator('#md .quick-reload265').click();
      const spend=()=>one.evaluate(()=>{const c=SW.get('Первый боец');return [c.ge.find(g=>g.uid==='live-laser265').mag,c.ge.find(g=>g.uid==='live-stock265')?.left||0,c.combat.actions,c.res.pp];});
      assert.deepEqual(await spend(),[22,0,1,10]);
      if(await one.locator('#md .mf [data-a="mclose"]:visible').count())await close(one);
      await ready(one);await own.locator('[data-a="quickAttack250"]').click();
      const powers=one.locator('#md details[data-compact-fold^="quick264-powers:"]');
      if(!await powers.evaluate(x=>x.open))await powers.locator('summary').click();
      phase='live Bolt from PC actions';
      await powers.getByRole('button',{name:/Стрела/}).click();
      const cast=one.locator('[data-a="castapply"][data-id="bolt"]');
      await cast.waitFor({timeout:5000}).catch(async error=>{
        console.error(await one.evaluate(()=>({modal:document.getElementById('md').innerText,toasts:window.liveToast265,screen:SW.ui.v,active:SW.net.online.battleView(SW.net.online.campaigns()[0].code)?.data.round})));
        throw error;
      });
      await cast.click();
      const target=one.locator('#power-targets252 .target-card252').filter({hasText:'Ведущий боец'});
      await target.locator('[data-bolt-shot252="1"]').check();
      await target.locator('[id^="net-bolt-roll-"][id$="-1"]').fill('8');
      await target.locator('[id^="net-hit-"]').fill('8');
      await one.locator('#net-power-final').check();await one.locator('[data-a="netpowerapply"]').click();
      await master.waitForFunction(()=>SW.isShaken(SW.get('test-npc')),null,{timeout});
      assert.deepEqual(await spend(),[22,0,2,9]);
      await one.reload();await one.waitForFunction(()=>window.SW?.net?.online);
      await one.evaluate(code=>SW.net.online.guestJoin(code),code);
      await one.locator('[data-a="go"][data-v="gm"]:visible').first().click();
      await one.waitForFunction(()=>{const api=SW.net.online,r=api.campaigns()[0],b=r&&api.battleView(r.code);return b?.fresh&&b.data.round?.number===1;},null,{timeout});
      assert.deepEqual(await spend(),[22,0,2,9]);
      await turn(one).click();
      await two.locator('[data-a="go"][data-v="gm"]:visible').first().click();
      await turn(two).click();
      await master.locator('#shock-roll260').fill('8');
      await master.locator('[data-a="shockAnswer260"][data-choice="roll"]').click();
      await master.locator('[data-a="gnext"]:visible').click();
      await master.waitForFunction(()=>{const r=SW.S.rooms[0];return r.battleRound?.phase==='finished'&&SW.battleDuration263(r)===6;},null,{timeout});
      await one.waitForFunction(()=>{const api=SW.net.online,r=api.campaigns()[0],b=r&&api.battleView(r.code);return b?.fresh&&b.data.round?.seconds263===6;},null,{timeout});
      assert.equal((await spend())[0],22);
      console.log('PASS b265 live MQTT: same build, one reload debit, real Bolt effect, private memo, F5 reconnect, exactly six seconds');
      return;
    }
    if(shock260){
      phase='Shaken PC on live MQTT';
      const firstDialog=first.page.locator('#shock-dialog260');
      await firstDialog.waitFor({timeout});
      assert.equal(await second.page.locator('#shock-dialog260').count(),0);
      await first.page.locator('#shock-roll260').fill('3');
      await first.page.locator('[data-a="shockAnswer260"][data-choice="roll"]').click();
      await firstDialog.waitFor({state:'hidden',timeout});
      assert.equal(await first.page.evaluate(()=>SW.get('Первый боец').res.sh),true);
      await first.page.locator('[data-a="go"][data-v="gm"]:visible').first().click();
      await first.page.locator('[data-a="shockOpen260"]:visible').first().click();
      await first.page.locator('[data-a="shockAnswer260"][data-choice="personal"]').click();
      await first.page.waitForFunction(()=>{const c=SW.get('Первый боец');return !c.res.sh&&c.res.ben===2&&SW.canAct(c);},null,{timeout});
      await host.page.waitForFunction(()=>SW.S.rooms[0].battleDamageRequests.some(x=>x.shock260==='coin'&&x.status==='applied'),null,{timeout});
      await first.page.locator('#gm-guest-order [data-a="netguestturn"]:not([data-action]):visible').first().click();
      await second.page.locator('#shock-dialog260').waitFor({timeout});
      await second.page.locator('#shock-roll260').fill('4');
      await second.page.locator('[data-a="shockAnswer260"][data-choice="roll"]').click();
      await second.page.waitForFunction(()=>{const c=SW.get('Второй боец');return !c.res.sh&&c.res.ben===3&&!SW.canAct(c);},null,{timeout});
      await host.page.waitForFunction(()=>SW.S.rooms[0].battleDamageRequests.some(x=>x.shock260==='success'&&x.status==='applied'),null,{timeout});
      const result=await host.page.evaluate(()=>SW.S.rooms[0].battleDamageRequests.filter(x=>x.shock260).map(x=>[x.shock260,x.status]));
      assert.deepEqual(result,[['coin','applied'],['success','applied']]);
      assert.equal(await first.page.evaluate(()=>SW.get('Первый боец').res.ben),2);
      assert.equal(await first.page.evaluate(()=>SW.get('Первый боец').combat.actions),0);
      assert.equal(await second.page.evaluate(()=>SW.get('Второй боец').combat.actions),0);
      console.log('PASS live MQTT b260: one PC failed and spent a personal coin, second PC succeeded with actions restricted, results delivered once');
      return;
    }
    if(!guestGrenade)await host.page.evaluate(npc => { SW.ui.tab = 'cmb'; SW.act.open(npc); }, npc);
    await Promise.all([first, second].map(({ page }) => page.waitForFunction(() => {
      const api = SW.net.online, r = api.campaigns()[0], b = r && api.battleView(r.code);
      return b?.fresh && b.data.round?.phase === 'active';
    }, null, { timeout })));

    if(guestSummon){
      phase='the guest summon waits for its owner and retains the last round after F5';
      const openAllies=async()=>{
        await first.page.locator('[data-a="tab"][data-t="cmb"]').first().click();
        const open=first.page.locator('[data-a="netallyopen"]:visible');
        if(!await open.count()){
          const dock=first.page.locator('[data-dock-btn="combat-allies"]:visible');
          if(await dock.count())await dock.first().click();
        }
        await open.first().click();
      };
      const summon=first.page.locator('#md [data-gcard]').filter({hasText:'Телохранитель'});
      await openAllies();
      await summon.getByText('Ждёт призывателя').waitFor({timeout});
      assert.equal(await summon.locator('[data-a="netallyattack"]').count(),0);
      await first.page.locator('#md .mf [data-a="netnoticereturn"]').click();
      await first.page.locator('[data-a="netguestturn"][data-action="finish"]:visible').first().click();
      await first.page.waitForFunction(()=>{
        const api=SW.net.online,r=api.campaigns()[0],c=SW.cur(),view=api.battleView(r.code);
        const ally=view?.data.allies.find(a=>a.summonId==='live-guest-summon');
        return view?.fresh&&view.data.order.some(e=>e.id===ally?.fighterId&&e.active&&e.summonerPending===false)&&
          c?.netCombatSync?.serial===1&&c.netCombatSync.summonSerial===0&&c.summoned[0]?.remain===1;
      },null,{timeout});
      await first.page.reload();
      await first.page.waitForFunction(()=>window.SW?.get?.('Первый боец')&&SW.netBattleSnapshot);
      await first.page.evaluate(()=>SW.act.open('Первый боец'));
      await first.page.waitForFunction(()=>{
        const D=window.SW,api=D?.net?.online,r=api?.campaigns()[0],c=D?.cur?.();
        return r&&c?.netCombatSync?.summonSerial===0&&c.summoned[0]?.remain===1&&api.battleAttackReady(r.code);
      },null,{timeout});
      phase='guest summon hits a different real guest and ends separately';
      await openAllies();
      const action=summon.locator('[data-a="netallyattack"]:visible');
      if(!await action.count())await summon.locator('.ghead').click();
      await action.first().click();
      await first.page.locator('#ally-target').selectOption({label:'Второй боец'});
      await first.page.locator('#ally-hit').fill('12');
      await first.page.locator('#ally-damage').fill('5');
      await first.page.locator('[data-a="netallyattackok"]').click();
      await second.page.waitForFunction(()=>SW.cur()?.res.sh===true,null,{timeout});
      await host.page.waitForFunction(()=>{
        const room=SW.S.rooms[0],rows=room.battleDamageRequests;
        return rows?.length===1&&rows[0].status==='applied';
      },null,{timeout});
      await openAllies();
      assert.equal(await summon.locator('[data-a="netallyattack"]').count(),0);
      await summon.locator('[data-a="netguestturn"]:not([data-action])').click();
      await first.page.waitForFunction(()=>{
        const c=window.SW?.get?.('Первый боец');
        return c?.netCombatSync?.summonSerial===1&&c.summoned.length===0;
      },null,{timeout});
      await host.page.waitForFunction(()=>!SW.S.rooms[0].npcs.some(n=>n.summon?.id==='live-guest-summon'),null,{timeout});
      console.log('PASS MQTT-SUMMON-02 guest companion acts after owner, survives F5 at its last turn, then expires once');
      return;
    }
    if(npcSummon){
      phase='full NPC hands off the shared card to the summoned fighter';
      const open=host.page.locator('[data-a="localSummons217"]:visible');
      const openAllies=async()=>{
        if(!await open.count()){
          const dock=host.page.locator('[data-dock-btn="combat-allies"]:visible');
          if(await dock.count())await dock.first().click();
        }
        await open.first().click();
      };
      await openAllies();
      assert.equal(await host.page.locator('#md [data-a="netmasterattack224"]').count(),0);
      await host.page.locator('#md .mf [data-a="mclose"]').click();
      await host.page.locator('[data-a="combatendturn"]:visible').first().click();
      await openAllies();
      const summon=host.page.locator('[data-local-summon="live-npc-summon"]');
      await summon.locator('[data-a="netmasterattack224"]').first().click();
      await host.page.locator('#master-attack-target224').selectOption({label:'Первый боец'});
      await host.page.locator('#master-attack-roll224').fill('12');
      await host.page.locator('#master-attack-dmg224').fill('5');
      await host.page.locator('[data-a="netmasterattackapply224"]').click();
      phase='the real guest receives the damage and the summon ends separately';
      await first.page.waitForFunction(()=>SW.cur()?.res.sh===true,null,{timeout});
      await host.page.waitForFunction(()=>{
        const room=SW.S.rooms[0],rows=room.battleDamageRequests;
        return rows?.length===1&&rows[0].status==='applied';
      },null,{timeout});
      await openAllies();
      assert.equal(await summon.locator('[data-a="netmasterattack224"]').count(),0);
      await summon.locator('[data-a="localSummonDone232"]').click();
      assert.equal(await summon.count(),0);
      const result=await host.page.evaluate(npc=>{
        const room=SW.S.rooms[0],q=room.battleRound,c=SW.get(npc);
        return [q.memberDone.length,q.allyAttacks.length,c.summoned.length,c.ge.find(x=>x.uid==='test-grenade').qty,room.battleDamageRequests.length];
      },npc);
      assert.deepEqual(result,[2,1,0,2,1]);
      console.log('PASS MQTT-SUMMON-01 full NPC summon attacks a real guest once, finishes separately and expires');
      return;
    }
    if(guestGrenade){
      phase = 'send a PC grenade to a guest and the master NPC';
      await host.page.waitForFunction(did => {
        const room=SW.S.rooms[0],player=room.players.find(p=>p.did===did);
        return player?.heroInventory?.rows.some(row=>row.uid==='guest-grenade'&&row.areaReady)&&
          SW.netAttackRevisionReady(room,player,player.heroFullHave);
      },ids[0],{timeout});
      await first.page.locator('[data-a="tab"][data-t="bag"]').first().click();
      const grenade=first.page.locator('[data-a="useammo"][data-id="guest-grenade"]:visible');
      await grenade.first().click();
      await first.page.locator('#gr-throw').fill('6');
      await first.page.locator('#md summary').filter({hasText:'Цели в окончательной области'}).click();
      for(const name of ['Ведущий боец','Второй боец']){
        const row=first.page.locator('#md .net-campaign-card').filter({hasText:name});
        await row.locator('[data-area-target225]').check();
        await row.locator('[id^="area-dmg225-"]').fill('7');
        await row.locator('[id^="area-dodge225-"]').check();
      }
      const waitAttackReady=()=>first.page.waitForFunction(()=>{
        const api=SW.net.online,room=api.campaigns()[0];
        return room&&api.battleAttackReady(room.code);
      },null,{timeout});
      await waitAttackReady();
      await first.page.evaluate(()=>{
        window.testGrenadeNotices=[];
        new MutationObserver(()=>{
          const text=document.querySelector('#ts')?.innerText;
          if(text&&!window.testGrenadeNotices.includes(text))window.testGrenadeNotices.push(text);
        }).observe(document.querySelector('#ts'),{subtree:true,childList:true});
      });
      const send=first.page.locator('#md [data-a="grenadeapply"]');
      const closed=()=>send.waitFor({state:'hidden',timeout:6000}).then(()=>true).catch(()=>false);
      pauseFirstOutbound=interruptAttack;
      await send.click();
      try {
        if(!await closed()){
          const spend=await first.page.evaluate(()=>({
            qty:SW.cur().ge.find(x=>x.uid==='guest-grenade')?.qty,actions:SW.cur().combat.actions,
            notice:window.testGrenadeNotices.join(' '),pending:SW.S.netAttackOutbox.length
          }));
          assert.deepEqual([spend.qty,spend.actions,spend.pending],[2,0,0]);
          assert.match(spend.notice,/Ожидаем|Бой изменился|Дождитесь/);
          pauseFirstOutbound=false;
          await waitAttackReady();
          pauseFirstOutbound=interruptAttack;
          await send.click();
          assert.equal(await closed(),true);
        }
        if(interruptAttack){
          const pending=await first.page.evaluate(()=>({
            id:SW.S.netAttackOutbox.find(x=>x.payload.area==='handGrenade')?.payload.id,
            qty:SW.cur().ge.find(x=>x.uid==='guest-grenade')?.qty,actions:SW.cur().combat.actions
          }));
          assert.ok(pending.id);
          assert.deepEqual([pending.qty,pending.actions],[1,1]);
          assert.equal(await host.page.evaluate(id=>!!SW.S.rooms[0].battleReceipts?.some(x=>x.id===id),pending.id),false);
          pauseFirstOutbound=false;
          await first.page.reload();
          await first.page.waitForFunction(()=>window.SW?.get?.('Первый боец')&&SW.netBattleSnapshot);
          await first.page.evaluate(()=>SW.act.open('Первый боец'));
          console.log('PASS MQTT-GRENADE-F5 one recorded throw and spend before interrupted send, then retransmitted after F5');
        }
        await second.page.locator('#area-roll225').waitFor({timeout});
      } catch(error) {
        const authority=await host.page.evaluate(did=>{
          const room=SW.S.rooms[0],player=room.players.find(p=>p.did===did);
          return {ready:SW.netAttackRevisionReady(room,player,player.heroFullHave),
            checks:room.battleAreaChecks225?.map(row=>[row.targetName,row.status]),
            receipts:room.battleReceipts?.map(row=>row.result),rights:player.heroRights?.gear,
            round:[room.battleRound?.phase,room.battleRound?.rev],candidates:SW.S.gm.combat.map(e=>[e.name,SW.netRoundActive(e)])};
        },ids[0]);
        const sheet=await first.page.evaluate(()=>({
          dialog:document.querySelector('#md h3')?.textContent,toast:document.querySelector('#ts')?.innerText,
          notices:window.testGrenadeNotices,input:document.querySelector('#gr-throw')?.value,
          targets:Array.from(document.querySelectorAll('#md [data-area-target225]:checked')).length,
          outbox:SW.S.netAttackOutbox?.map(x=>[x.payload.type,x.payload.area]),
          items:SW.cur().ge.find(x=>x.uid==='guest-grenade')?.qty,actions:SW.cur().combat.actions
        }));
        console.error('Synthetic authority and sender',authority,sheet);
        throw error;
      }
      assert.match(await second.page.locator('#area-reaction-dialog').innerText(),/Второй боец/);
      assert.equal(await first.page.locator('#area-roll225').count(),0);
      phase = 'resolve NPC and guest separately and verify one consumption';
      const npcButton=host.page.locator('[data-a="netareamaster225"]').filter({hasText:'Ведущий боец'});
      await npcButton.first().evaluate(el=>{const more=el.closest('details'); if(more&&!more.open)more.querySelector('summary').click();});
      await npcButton.first().click();
      await host.page.locator('#area-master-roll225').fill('6');
      await host.page.getByRole('button',{name:'Подтвердить за цель'}).click();
      await second.page.locator('#area-roll225').fill('5');
      await second.page.locator('[data-a="netareaanswer225"]').click();
      await host.page.waitForFunction(() => {
        const room=SW.S.rooms[0],checks=room.battleAreaChecks225;
        return checks?.length===2&&checks.every(row=>row.status==='resolved')&&room.battleDamageRequests?.length===1;
      },null,{timeout});
      await first.page.waitForFunction(() => window.SW?.S?.netAttackOutbox?.length===0,null,{timeout});
      const result=await first.page.evaluate(()=>({qty:SW.cur().ge.find(x=>x.uid==='guest-grenade').qty,actions:SW.cur().combat.actions}));
      assert.deepEqual(result,{qty:1,actions:1});
      console.log('PASS MQTT-GRENADE-01 PC commits one grenade and one action, guest and NPC defend separately');
      return;
    }

    phase = 'publish two defenses through the sheet';
    await first.page.evaluate(() => SW.conf('Другой ввод', 'Заполните поле', 'Готово', () => {}));
    await first.page.locator('#md .mb').evaluate(el => {
      const field = document.createElement('input'); field.id = 'test-in-progress'; el.append(field);
    });
    await first.page.locator('#test-in-progress').fill('черновик');
    if(burst){
      const dock=host.page.locator('[data-dock-btn="combat-powers"]:visible');
      if(await dock.count())await dock.first().click();
      const cast=host.page.locator('[data-a="quickcast"][data-id="burst"]:visible');
      if(!await cast.count())await host.page.locator('summary:visible').filter({hasText:'Изученные силы'}).first().click();
      await cast.first().click();
      await host.page.locator('#cp-roll').fill('8');
      await host.page.locator('#cp-final').check();
      await host.page.locator('[data-a="castapply"][data-id="burst"]').click();
      for(const name of ['Первый боец','Второй боец']){
        const row=host.page.locator('#md .net-campaign-card').filter({hasText:name});
        await row.locator('[data-net-target]').check();
        await row.locator('[id^="net-hit-"]').fill('7');
      }
      await host.page.locator('#net-power-final').check();
      await host.page.locator('[data-a="netpowerapply"]').click();
    }else{
      const grenade=host.page.locator('[data-a="useammo"][data-id="test-grenade"]');
      if(!await grenade.count())await host.page.locator('[data-a="tab"][data-t="bag"]').first().click();
      await grenade.first().click({timeout:8000});
      await host.page.locator('#gr-throw').fill('6');
      const previewDamage=host.page.locator('#gr-dmg');
      if(await previewDamage.count())await previewDamage.fill('7');
      await host.page.locator('#md summary').filter({hasText:'Цели в окончательной области'}).click();
      for(const name of ['Первый боец','Второй боец']){
        const row=host.page.locator('#md .net-campaign-card').filter({hasText:name});
        await row.locator('[data-area-target225]').check();
        await row.locator('[id^="area-dmg225-"]').fill('7');
        await row.locator('[id^="area-dodge225-"]').check();
      }
      await host.page.locator('#md [data-a="grenadeapply"]').click();
    }
    try {
      await second.page.locator('#area-roll225').waitFor({ timeout });
    } catch (error) {
      const authority = await host.page.evaluate(() => ({
        phase: SW.S.rooms[0].battleRound?.phase, pending: SW.S.rooms[0].battleAreaChecks225?.map(x => [x.targetName,x.status]),
        toast: document.querySelector('#ts')?.innerText, modal: document.querySelector('#md h3')?.textContent,
        actors: SW.S.rooms[0].players.map(p => [p.heroName,p.build,p.heroRights?.wo,p.heroRights?.sh])
      }));
      const recipients = await Promise.all([first,second].map(({ page }) => page.evaluate(() => {
        const api=SW.net.online, room=api.campaigns()[0], view=room&&api.battleView(room.code);
        return { fresh:view?.fresh, count:view?.data.areaChecks225?.length, phase:view?.data.round?.phase,
          toast:document.querySelector('#ts')?.innerText, modal:document.querySelector('#md h3')?.textContent };
      })));
      console.error('Synthetic authority and recipient state', authority, recipients);
      throw error;
    }
    assert.match(await second.page.locator('#area-reaction-dialog').innerText(), /Второй боец/);
    assert.equal(await first.page.locator('#test-in-progress').inputValue(), 'черновик');
    await first.page.locator('#md .mf [data-a="mclose"]').click();
    await first.page.locator('#area-roll225').waitFor({ timeout });
    assert.match(await first.page.locator('#area-reaction-dialog').innerText(), /Первый боец/);
    console.log('PASS MQTT-REACT-02 addressed dialogs open automatically without overwriting existing input');

    phase = 'F5 before response, then after acknowledged responses';
    await first.page.reload();
    await first.page.locator('#area-roll225').waitFor({ timeout });
    const firstRoll=burst?8:6,secondRoll=burst?7:5;
    pauseFirstOutbound = true;
    await first.page.locator('#area-roll225').fill(String(firstRoll));
    await first.page.locator('[data-a="netareaanswer225"]').click();
    await first.page.waitForFunction(roll => SW.S.netReactionOutbox.some(row => row.payload.roll === roll),firstRoll);
    await second.page.locator('#area-roll225').fill(String(secondRoll));
    await second.page.locator('[data-a="netareaanswer225"]').click();
    await host.page.waitForFunction(roll => SW.S.rooms[0].battleAreaChecks225?.some(row => row.roll === roll), secondRoll, { timeout });
    assert.equal(await host.page.evaluate(() => SW.S.rooms[0].battleAreaChecks225.find(row =>
      row.targetName === 'Первый боец').status), 'pending');
    pauseFirstOutbound = false;
    await first.page.reload();
    await host.page.waitForFunction(() => SW.S.rooms[0].battleAreaChecks225?.length === 2 &&
      SW.S.rooms[0].battleAreaChecks225.every(row => row.status === 'resolved'), null, { timeout });
    const result = await host.page.evaluate(({npc,burst}) => ({
      rolls: SW.S.rooms[0].battleAreaChecks225.map(row => row.roll).sort((a,b)=>a-b),
      damage: SW.S.rooms[0].battleDamageRequests.length,
      left: burst?SW.get(npc).res.pp:SW.get(npc).ge.find(item => item.uid === 'test-grenade').qty,
      actions: SW.get(npc).combat.actions,
      rule: SW.S.rooms[0].battleAreaChecks225[0].rule
    }), {npc,burst});
    assert.deepEqual(result, { rolls: [secondRoll,firstRoll], damage: 1, left: burst?8:1, actions:1,
      rule:burst?'opposedAgility':undefined });
    await first.page.reload();
    await first.page.waitForFunction(() => {
      const api = window.SW?.net?.online, room = api?.campaigns()[0], view = room && api.battleView(room.code);
      return view?.fresh && view.data.areaOutcomes?.some(row => row.status === 'resolved');
    }, null, { timeout });
    assert.equal(await first.page.locator('#area-roll225').count(), 0);
    console.log('PASS MQTT-REACT-03 F5 restores pending defense and retransmits a saved physical result after an interrupted send');
  } catch (error) {
    console.error('Live stage:', phase);
    throw error;
  } finally {
    await browser.close();
    server.close();
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; server.close(); });
