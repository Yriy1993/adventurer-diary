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
      const room = { id: 'offline-222', name: 'Пробный бой', battleDamageMode: 'auto', online: false, players: [], npcs: [] };
      D.S.rooms = [room];
      for (const [id, rank] of [['drake', 'Т'], ['ally', '2']]) {
        const c = D.norm(D.mk());
        c.id = c.name = id;
        c.locked = true;
        c.hostCampaign = { roomId: room.id, role: 'npc' };
        c.res.card = { r: rank, s: 0 };
        if(id==='drake'){
          c.ed=[{id:'ab_magic',count:1}];
          c.pw=[{id:'bolt'}];
          c.sk.spellcasting=6;
          c.res.pp=1;
        }
        if(id==='drake')c.ge=[
          {uid:'blade224',id:'dagger',qty:1,slot:'hand1'},
          {uid:'ruger224',id:'ruger',qty:1,slot:'chest',mag:9,magMax:9},
          {uid:'unavailable224',id:'ruger',qty:1,slot:'',mag:9,magMax:9}
        ];
        D.S.chars.push(c);
        const fighter = D.gmMake(c.name, '', '', true, c.id);
        fighter.side = id==='drake'?'hero':'foe';
        room.npcs.push({ id: 'npc-' + id, heroId: id, heroMode: 'link', fighter });
        D.act.netnpcadd('npc-' + id, { dataset: { room: room.id } });
      }
      D.partyInit(room);
      D.act.open('drake');
      D.ui.tab = 'camp';
      D.render(true);
    });
    await page.evaluate(() => { SW.ui.v='gm'; SW.ui.gmTab='combat'; SW.render(true); });
    await page.locator('[data-a="gnext"]').first().click();
    await page.evaluate(() => { SW.ui.tab='cmb'; SW.act.open('drake'); SW.castModal('bolt',''); });
    assert.equal(await page.locator('#cp-roll').count(),0);
    await page.locator('[data-a="castapply"][data-id="bolt"]').click();
    await page.locator('[data-bolt-target252="0"][data-bolt-shot252="1"]').check();
    await page.locator('[data-bolt-target252="0"][data-bolt-shot252="2"]').check();
    await page.locator('#net-hit-0').fill('8');
    await page.locator('#net-hit2-0').fill('6');
    if(await page.locator('#net-bolt-roll-0-1').count()){
      await page.locator('#net-bolt-roll-0-1').fill('8');
      await page.locator('#net-bolt-roll-0-2').fill('6');
    }
    await page.locator('#net-power-final').check();
    const counts=()=>page.evaluate(()=>[SW.cur().res.pp,SW.cur().combat.actions,SW.S.rooms[0].battleDamageRequests?.length||0]);
    await page.locator('[data-a="netpowerapply"]').click();
    assert.deepEqual(await counts(),[1,0,0]);
    console.log('PASS insufficient PP leaves the NPC, targets and action budget unchanged');
    await page.evaluate(()=>{SW.cur().res.pp=3;});
    await page.locator('[data-a="netpowerapply"]').click();
    assert.deepEqual(await counts(),[1,1,2]);
    await page.evaluate(()=>SW.act.netpowerapply());
    assert.deepEqual(await counts(),[1,1,2]);
    console.log('PASS two resolved bolts use two PP, one action and separate receipts once');

    await page.evaluate(() => {
      const D=SW,c=D.norm(D.mk());
      c.id='throw225';c.name='Метатель';c.locked=true;
      c.ge=[{uid:'knife225',id:'throwKnife',qty:1,slot:'hand1'},
            {uid:'grenade225',id:'grenade',qty:2,left:2,slot:'belt'}];
      D.S.chars.push(c);D.touch(c);D.ui.tab='cmb';D.act.open(c.id);
    });
    const knife=page.locator('[data-a="shoot"][data-id="knife225"]');
    assert.match(await knife.textContent(),/Метнуть/);
    await knife.click();
    assert.equal(await page.evaluate(()=>SW.cur().ge.some(g=>g.uid==='knife225')),true);
    await page.locator('#md [data-a="mok"]').click();
    assert.equal(await page.evaluate(()=>SW.cur().ge.some(g=>g.uid==='knife225')),false);
    console.log('PASS an ordinary thrown weapon consumes the selected instance without ammunition');

    await page.evaluate(()=>SW.act.useammo('grenade225'));
    await page.locator('#gr-throw').fill('5');
    await page.locator('#gr-dmg').fill('7');
    await page.locator('[data-a="grenadeapply"]').click();
    const left=()=>page.evaluate(()=>SW.get('throw225').ge.find(x=>x.uid==='grenade225')?.qty);
    assert.equal(await left(),1);
    await page.evaluate(()=>SW.act.grenadeapply('grenade225'));
    assert.equal(await left(),1);
    await page.reload();
    await page.waitForFunction(()=>window.SW?.get?.('throw225')&&SW.partyInit);
    assert.equal(await left(),1);
    console.log('PASS one manually resolved grenade is consumed, repeated apply and F5 retain the rest');
    const campResult=await page.evaluate(()=>{
      const D=SW,r={id:'camp225',name:'Проверка лагеря',players:[{did:'g225',heroId:'hero225',build:225}],npcs:[]};
      D.S.rooms.push(r);D.partyInit(r);
      const old=r.party.rev;
      D.partyTest.hostCommand(r,'@master',{id:'camp-other-change',type:'siteCreate',expected:old,name:'Другое место'});
      const command={id:'create225',type:'campMake',hero:'hero225',expected:old,fromSite:'field',spec:{type:'camp',name:'Новый лагерь',permanent:false,night:0,food:0,supplies:'own',sleep:'',healing:'',services:''}};
      const made=D.partyTest.hostCommand(r,'g225',command);
      const replay=D.partyTest.hostCommand(r,'g225',command);
      const denied=D.partyTest.hostCommand(r,'g225',{...command,id:'create-again'});
      return [made.ok,replay.ok,denied.ok,r.party.locations.filter(x=>x.name==='Новый лагерь').length];
    });
    assert.deepEqual(campResult,[true,true,false,1]);
    console.log('PASS unrelated camp revision does not block creation from the road or permit duplicate presence');
    const retirement=await page.evaluate(()=>{
      const D=SW,r=D.S.rooms.find(x=>x.id==='camp225'),p=r.party;
      p.locations.push(
        {id:'retire225',name:'Оставленный лагерь',type:'camp',permanent:false,status:'abandoned'},
        {id:'safe225',name:'Постоянный склад',type:'inn',permanent:true,status:'active'}
      );
      const caps={xs:null,s:null,m:null,l:null,xl:null};
      const make=(id,name,owner)=>({
        id,name,kind:'site',site:'retire225',owner,ownerHidden:!!owner,sharedSite218:!owner,kg:null,caps,
        items:[{id:'row-'+id,bundle:D.partyTest.makeBundle('dagger',1)}]
      });
      const keep=make('keep225','Личный свёрток',{did:'g225',hero:'hero225'});
      const discard=make('discard225','Оставленный запас',null);
      p.storages.push(keep,discard);
      const cmd=(id,attrs={},did='@master')=>D.partyTest.hostCommand(r,did,{
        id,type:'campRetire225',site:'retire225',expected:p.rev,confirm:true,
        plan:[{storage:'keep225',to:'safe225'},{storage:'discard225',to:'destroy'}],...attrs
      });
      const stale=cmd('retire-stale',{expected:p.rev-1});
      const stranger=cmd('retire-guest',{hero:'hero225'},'g225');
      p.holds.push({id:'retire-test-hold',kind:'item',storage:'discard225'});
      const busy=cmd('retire-busy');
      p.holds.pop();
      const incomplete=cmd('retire-incomplete',{plan:[{storage:'keep225',to:'safe225'}]});
      if([stale,stranger,busy,incomplete].some(x=>x.ok)||keep.site!=='retire225'||!p.storages.includes(discard))throw Error('Rejected plan mutated stock');
      const original=keep.items[0].bundle.root.uid;
      const done=cmd('retire-confirmed'),replay=cmd('retire-confirmed');
      const kept=p.storages.find(x=>x.id==='keep225');
      return {done:done.ok,replay:replay.ok,uidSame:kept.items[0].bundle.root.uid===original,owner:kept.owner.hero,
        destination:kept.site,discarded:!p.storages.includes(discard),status:p.locations.find(x=>x.id==='retire225').status};
    });
    assert.deepEqual(retirement,{done:true,replay:true,uidSame:true,owner:'hero225',destination:'safe225',discarded:true,status:'packed'});
    console.log('PASS explicit retirement rejects stale, unauthorized, busy and partial plans, then preserves selected stock once');
    const defense=await page.evaluate(()=>{
      const D=SW,r=D.S.rooms.find(x=>x.id==='camp225');
      r.battleVisible=true;r.battleEpoch='area225';r.battleDamageMode='auto';
      r.battleRound={number:1,phase:'active',rev:1};
      r.players[0].heroRights={wo:true,sh:true};
      r.players.push({did:'other225',heroId:'otherHero225',build:225,heroRights:{wo:true,sh:true}});
      const target=D.gmMake('Цель','','',true,'');
      target.id='area-target';target.netRef={roomId:r.id,did:'g225',heroId:'hero225'};
      D.S.gm.combat.push(target);
      r.battleAreaChecks225=[{id:'area-check',epoch:r.battleEpoch,round:1,source:'Граната',sourceId:'npc',target:target.id,
        targetName:'Цель',did:'g225',heroId:'hero225',damage:7,status:'pending'}];
      const req={check:'area-check',epoch:r.battleEpoch,target:target.id,heroId:'hero225',roll:5};
      const preview=D.netBattleSnapshot(r,'other225').areaChecks225;
      const forbidden=D.netAreaDefenseApply225(r,'other225',req);
      const stale=D.netAreaDefenseApply225(r,'g225',{...req,epoch:'prior-battle'});
      const done=D.netAreaDefenseApply225(r,'g225',req);
      const duplicate=D.netAreaDefenseApply225(r,'g225',{...req,roll:12});
      r.battleEpoch='next-battle';
      const closed=D.netAreaDefenseApply225(r,'g225',req);
      return [preview.length,forbidden,stale,done,duplicate,closed,r.battleDamageRequests.length,r.battleAreaChecks225[0].roll];
    });
    assert.deepEqual(defense,[0,'denied','denied','applied','applied','denied',1,5]);
    console.log('PASS target defense is private, rejects a different owner or epoch and cannot apply damage twice');
  } finally {
    await browser.close();
    server.close();
  }
})().catch(err => { console.error(err); process.exitCode = 1; });
