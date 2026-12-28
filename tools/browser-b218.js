'use strict';
// Browser-to-browser controlled delivery. Only the encrypted transport is replaced;
// production hero fragment assembly, ACK, command transaction and GM handlers run.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),types={'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.svg':'image/svg+xml'};
let passed=0;function check(msg,v){assert.ok(v,msg);console.log('PASS '+msg);passed++;}
const hooks=`
  // Test instrumentation, only in the local test server's response.
  SW.fixWire={
    setup:function(role,room){
      var self=role==='guest'?'player':'master',peer=role==='guest'?'master':'player';
      window.wirePackets=[];window.wireConnected=true;
      onlSendOne=function(t,to,pl){window.wirePackets.push(Object.assign({t:t,to:to,from:self,ts:Date.now()},pl));return Promise.resolve(true);};
      deviceId=function(){return self;};onlConnected=function(){return window.wireConnected;};
      onlCampaignList=function(){return role==='guest'?[room]:[];};
      onlCampaignHostRoom=function(){return role==='host'?SW.S.rooms[0]:null;};
      SW.net.online.selfDid=deviceId;SW.net.online.partyConnected=onlConnected;st.room=room.id||room.roomId;st.peers={};st.peers[peer]={did:peer,name:peer,status:'open',transport:'mqtt',lastSeen:Date.now()};
      Object.assign(onl,{active:true,role:role,code:room.code,masterDid:'master',sid:onl.sid+1,key:true,subOk:true,connectedOnce:true,presBusy:false});
    },
    view:function(data){battleViews[onl.code]={sid:onl.sid,at:Date.now(),data:data,stale:false};},
    tx:function(){return heroTx&&{rev:heroTx.rev,acked:heroTx.acked,ready:heroTx.attackReady,full:JSON.parse(heroTx.full)};},
    presence:function(){sendHeroPresence('test',onl.sid);},
    flush:function(){battleAttackFlush(battleRoom(),true);},
    submit:function(v,f){return battleSubmitAttack(v,f);},
    receive:function(m){
      var p=st.peers[m.from];
      if(m.t==='partyPart')partyWireReceive(p,m,onl.role==='host');
      else if(m.t==='presence')onlRememberHero(p,m);
      else if(m.t==='heroPart')receiveHeroPart(p,m);
      else if(m.t==='heroAck'&&m.from==='master')heroAttackAck(m);
      else if(m.t==='battleCmd')battleHostCommand(p,m);
      else if(m.t==='battleAck')battleAck(m);
      else if(m.t==='resourceAck')resourceAck(p,m);
      else if(m.t==='resource')resourceReceive(m);
      else if(m.t==='snapshotReq')onlGuestMsg(m);
    },
    drain:function(){return window.wirePackets.splice(0);},
    ready:function(){return SW.netAttackRevisionReady(SW.S.rooms[0],SW.S.rooms[0].players[0],SW.S.rooms[0].players[0].heroFullHave);},
    current:function(){return SW.S.rooms[0].players[0];}
  };
`;
const server=http.createServer((req,res)=>{let file=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');if(file===path.join(root,'net.js')){let s=fs.readFileSync(file,'utf8'),i=s.lastIndexOf('})();');res.end(s.slice(0,i)+hooks+s.slice(i));}else fs.createReadStream(file).pipe(res);});
(async()=>{let browser;try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port+'/index.html';
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 let errors=[];async function page(){let c=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});await c.route('**/*',r=>r.request().url().startsWith(url.split('/index.html')[0])?r.continue():r.abort());let p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(url);await p.waitForFunction(()=>window.SW&&SW.partyTest&&SW.fixWire);return p;}


 const g=await page(),h=await page();
 const room=await g.evaluate(()=>{let D=SW,c=D.norm(D.mk());c.id='campguest';c.name='Игрок';c.locked=true;c.ge=[{uid:'knife218',id:'dagger',qty:4,slot:'',ov:{def:{w:0,n:'Личный клинок'}}}];D.S.chars=[c];D.ui.id=c.id;D.ui.v='editor';D.ui.tab='camp';
 let r={code:'CAMP218A',roomId:'roomcamp',masterDid:'master',master:'Мастер',masterBuild:'218',name:'Тест лагеря',rulesRev:1,rulesHave:1,rulesData:{rules:D.cp(D.S.rules),states:{},sig:D.rulesSig()},roster:[],allowMaster:true};
 c.rulesSig=r.rulesData.sig;D.bindCampaignHero(c,r);D.touch(c);D.act.open(c.id);D.fixWire.setup('guest',r);return r;});
 await h.evaluate(r=>{let D=SW,c=D.norm(D.mk());c.id='campnpc';c.name='NPC';c.locked=true;c.ge=[{uid:'npcitem',id:'dagger',qty:2,slot:''}];c.hostCampaign={roomId:r.roomId,role:'npc'};D.S.chars=[c];let f=D.gmMake(c.name,'','',true,c.id),room={id:r.roomId,code:r.code,name:r.name,rulesData:r.rulesData,players:[{did:'player',heroId:'campguest',heroName:'Игрок',name:'Игрок',build:'218',heroRights:{gear:true}}],npcs:[{id:'npc218',heroId:c.id,heroMode:'link',fighter:f}]};D.S.rooms=[room];D.partyInit(room);D.fixWire.setup('host',room);D.ui.tab='camp';D.touch(c);D.act.open(c.id);},room);
 const drain=p=>p.evaluate(()=>SW.fixWire.drain()),deliver=(p,packets)=>p.evaluate(x=>x.forEach(m=>SW.fixWire.receive(m)),packets),
 send=async(a,b)=>{await a.waitForTimeout(100);let packets=(await drain(a)).filter(m=>m.t==='partyPart');if(packets.length){await deliver(b,packets.slice().reverse().concat(packets));await b.waitForTimeout(80);}return packets.length;},poll=async()=>{await g.evaluate(()=>SW.partyTick(true));await send(g,h);return await send(h,g);},
 state=()=>h.evaluate(()=>SW.S.rooms[0].party);
 await poll();await g.evaluate(()=>SW.render(true));check('empty campaign start shows only trek, clock and permitted outside actions',await g.locator('.camp-current215 h3').textContent()==='В походе'&&await g.locator('.camp-rest215').count()===0&&await g.locator('.camp-assets').count()===0);
 await g.locator('.camp-create215>summary').click();await g.locator('#camp-name').fill('Лагерь игрока');await g.locator('[data-a="campMake"]').click();await poll();await g.evaluate(()=>SW.render(true));let loc=(await state()).locations.find(x=>x.name==='Лагерь игрока');check('player creation through duplicate real wire exactly one active camp',!!loc&&(await state()).locations.length===1&&(await state()).presence.some(x=>x.did==='player'&&x.site===loc.id));
 await h.evaluate(()=>SW.render(true));check('master NPC sees existing player camp from field',await h.locator('[data-a="campEnter218"][data-id="'+loc.id+'"]').count()===1);await h.locator('[data-a="campEnter218"][data-id="'+loc.id+'"]').click();check('NPC voluntarily enters same camp, guest remains', (await state()).presence.filter(x=>x.site===loc.id).length===2);await poll();await g.evaluate(()=>SW.render(true));
 await g.locator('[data-a="campLeaveOpen221"][data-id="personal"]').click();await g.locator('input[name="camp-choice221"]').first().check();await g.locator('#camp-amount221').fill('2');await g.locator('[data-a="campLeaveConfirm221"]').click();await poll();await g.evaluate(()=>SW.render(true));let st=(await state()).storages.find(s=>s.owner?.did==='player');check('partial personal leave via UI preserves characteristics, exact quantity and source UID',st.items[0].bundle.root.qty===2&&st.items[0].bundle.root.ov.def.w===0&&await g.evaluate(()=>SW.cur().ge.find(x=>x.uid==='knife218').qty===2));
 let uid=st.items[0].bundle.root.uid;await h.locator('[data-a="campLeaveOpen221"][data-id="personal"]').click();await h.locator('input[name="camp-choice221"]').first().check();await h.locator('[data-a="campLeaveConfirm221"]').click();check('NPC direct leave stores its own item not guest item',(await state()).storages.some(s=>s.owner?.hero==='campnpc'&&s.items.length===1)&&st.items[0].bundle.root.uid===uid);
 await h.evaluate(()=>{let D=SW,r=D.S.rooms[0],p=r.party,host=(type,o)=>D.partyTest.hostCommand(r,'@master',{id:D.uid(),type,expected:p.rev,...o});host('storeLocate',{storage:'chest',site:p.presence[0].site});host('add',{kind:'item',qty:3,storage:'chest',bundle:D.partyTest.makeBundle('dagger',3)});D.render(true);});await poll();await g.evaluate(()=>SW.render(true));
 await g.locator('[data-a="campLeaveOpen221"][data-id="shared"]').click();await g.locator('input[name="camp-choice221"]').first().check();await g.locator('#camp-amount221').fill('2');await g.locator('[data-a="campLeaveConfirm221"]').click();await poll();let shared=(await state()).storages.find(s=>s.sharedSite218);check('common leave remains shared and does not change player inventory',shared.items[0].bundle.root.qty===2&&await g.evaluate(()=>SW.cur().ge.reduce((n,x)=>n+x.qty,0)===2));
 await g.evaluate(()=>SW.render(true));await g.locator('summary').filter({hasText:'Общее имущество на месте'}).click();await g.locator('[data-a="campSharedTake218"]').click();await g.locator('#camp-take-qty218').fill('1');await g.locator('[data-a="campSharedTakeCommit218"]').click();await poll();await poll();check('shared retrieval through durable hold credits exactly once',await g.evaluate(()=>SW.cur().ge.reduce((n,x)=>n+x.qty,0)===3)&&(await state()).storages.find(s=>s.sharedSite218).items[0].bundle.root.qty===1);
 await g.evaluate(()=>{SW.ui.tab='bag';SW.render(true);SW.act.partyMode(SW.cur().id,{dataset:{v:'party'}});});await poll();await g.locator('.party-store-toggle[data-id="chest"]').click();check('direct common inventory shows leave in actual camp',await g.locator('[data-a="campSharedAsk218"]').count()===1);await g.locator('[data-a="campSharedAsk218"]').click();await g.locator('[data-a="campSharedCommit218"]').click();await poll();check('direct common inventory leaves remaining stack in camp',!(await state()).storages.find(z=>z.id==='chest').items.length&&(await state()).storages.find(z=>z.sharedSite218).items.reduce((n,z)=>n+z.bundle.root.qty,0)===2);await g.evaluate(()=>{SW.ui.tab='camp';SW.render(true);});
 await g.locator('[data-a="campExit"]').click();await poll();check('guest leaves, NPC remains in active camp',(await state()).presence.some(x=>x.did==='npc:campnpc'&&x.site===loc.id)&&(await state()).locations[0].status==='active');
 await h.evaluate(()=>SW.render(true));await h.locator('[data-a="campExit"]').click();check('last leaves camp with assets, recovery only', (await state()).locations[0].status==='abandoned'&&(await state()).storages.find(s=>s.owner?.did==='player').items[0].bundle.root.uid===uid);
 await g.reload();await g.waitForFunction(()=>window.SW&&SW.fixWire&&SW.partyTest&&SW.partyTick&&SW.get('campguest'));await g.evaluate(r=>{SW.fixWire.setup('guest',r);SW.ui.tab='camp';SW.act.open('campguest');},room);await poll();await g.evaluate(()=>SW.render(true));check('F5 outside camp, abandoned site not active',await g.locator('.camp-rest215').count()===0&&await g.locator('[data-a="campEnter218"][data-id="'+loc.id+'"]').textContent()==='Вернуться за вещами');
 await g.locator('summary').filter({hasText:'Оставленное имущество · места возврата'}).click();await g.locator('[data-a="campEnter218"][data-id="'+loc.id+'"]').click();await poll();await g.evaluate(()=>SW.render(true));await g.locator('[data-a="campCollect"]').click();await poll();await poll();check('owner returns through recovery place and preserves split UID',await g.evaluate(uid=>SW.cur().ge.some(x=>x.uid===uid&&x.qty===2&&x.ov.def.w===0),uid));
 await h.reload();await h.waitForFunction(()=>window.SW&&SW.partyTest&&SW.fixWire&&SW.get('campnpc'));await h.evaluate(()=>{SW.fixWire.setup('host',SW.S.rooms[0]);SW.ui.tab='camp';SW.act.open('campnpc');});check('host F5 retains recovery site, NPC property and guest presence', (await state()).locations[0].status==='abandoned'&&(await state()).storages.some(s=>s.owner?.hero==='campnpc'&&s.items.length===1)&&(await state()).presence.some(x=>x.did==='player'&&x.site===loc.id));
 await h.locator('summary').filter({hasText:'Оставленное имущество · места возврата'}).click();await h.locator('[data-a="campEnter218"][data-id="'+loc.id+'"]').click();await h.locator('[data-a="campCollect"]').click();check('NPC recovers own property through existing collection atomically',await h.evaluate(()=>SW.get('campnpc').ge.reduce((n,x)=>n+x.qty,0)===2)&&!(await state()).storages.find(s=>s.owner?.hero==='campnpc').items.length);
 for(let width of [320,360,390,430,1280]){await g.setViewportSize({width,height:844});check('camp recovery layout '+width,await g.locator('.camp-dashboard215').evaluate(e=>e.scrollWidth<=e.clientWidth+1&&document.documentElement.scrollWidth<=innerWidth+1));}
 check('no page errors',errors.length===0);console.log(passed+' b218 controlled browser wire checks passed');
 }finally{if(browser)await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
