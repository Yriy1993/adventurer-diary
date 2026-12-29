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
 let r={code:'CAMP218A',roomId:'roomcamp',masterDid:'master',master:'Мастер',masterBuild:'223',name:'Тест лагеря',rulesRev:1,rulesHave:1,rulesData:{rules:D.cp(D.S.rules),states:{},sig:D.rulesSig()},roster:[],allowMaster:true};
 c.rulesSig=r.rulesData.sig;D.bindCampaignHero(c,r);D.touch(c);D.act.open(c.id);D.fixWire.setup('guest',r);return r;});
 await h.evaluate(r=>{let D=SW,c=D.norm(D.mk());c.id='campnpc';c.name='NPC';c.locked=true;c.ge=[{uid:'npcitem',id:'dagger',qty:2,slot:''}];c.hostCampaign={roomId:r.roomId,role:'npc'};D.S.chars=[c];let f=D.gmMake(c.name,'','',true,c.id),room={id:r.roomId,code:r.code,name:r.name,rulesData:r.rulesData,players:[{did:'player',heroId:'campguest',heroName:'Игрок',name:'Игрок',build:'221',heroRights:{gear:true}}],npcs:[{id:'npc218',heroId:c.id,heroMode:'link',fighter:f}]};D.S.rooms=[room];D.partyInit(room);D.fixWire.setup('host',room);D.ui.tab='camp';D.touch(c);D.act.open(c.id);},room);
 const drain=p=>p.evaluate(()=>SW.fixWire.drain()),deliver=(p,packets)=>p.evaluate(x=>x.forEach(m=>SW.fixWire.receive(m)),packets),
 send=async(a,b)=>{await a.waitForTimeout(100);let packets=(await drain(a)).filter(m=>m.t==='partyPart');if(packets.length){await deliver(b,packets.slice().reverse().concat(packets));await b.waitForTimeout(80);}return packets.length;},poll=async()=>{await g.evaluate(()=>SW.partyTick(true));await send(g,h);return await send(h,g);},
 state=()=>h.evaluate(()=>SW.S.rooms[0].party);


 let wagon=await h.evaluate(()=>{let D=SW,r=D.S.rooms[0],p=r.party;D.partyTest.hostCommand(r,'@master',{id:D.uid(),type:'addVehicle',vid:'cart',name:'Конный экипаж с длинным названием',pay:'free'});let st=p.storages.find(s=>s.vehicle);if(!D.partyTest.hostCommand(r,'@master',{id:D.uid(),type:'storeEscort223',ownership:'shared',storage:st.id,target:'player',targetHero:'campguest',expected:p.rev}).ok)throw Error('Escort assignment failed');D.partyTest.hostCommand(r,'@master',{id:D.uid(),type:'add',kind:'item',qty:1,storage:st.id,bundle:D.partyTest.makeBundle('rations',1)});let c=D.get('campnpc');c.vehicles=[{uid:'moto221',vid:'moto',name:'Очень длинное название личного мотоцикла для проверки ширины',tag:'own',speed:2,wounds:1,ov:{load:60},items:[{id:'rations',qty:1,uid:'cargorations',bundle:D.partyTest.makeBundle('rations',1)}]}];D.touch(c);return st.id;});
 await poll();
 await g.evaluate(()=>{SW.ui.tab='veh';SW.render(true);});
 let shared=g.locator('[data-layout-id="shared-vehicle-'+wagon+'"]');
 check('shared transport has compact stats and already follows its assigned escort',await shared.locator('.vehicle-stats221').count()===1&&await shared.locator('[data-a="campWholeAsk221"]').isDisabled());
 check('whole common vehicle travels with guest; exact stock remains', (await state()).storages.find(s=>s.id===wagon).campTravel221?.hero==='campguest'&&(await state()).storages.find(s=>s.id===wagon).items[0].bundle.root.left===7);

 await shared.locator('[data-a="partyVehicleCargo"]').click();
 for(let width of [320,360,390,430]){await g.setViewportSize({width,height:844});check('shared cargo escort and search separate rows '+width,await g.locator('.camp-escort-line243').first().evaluate(e=>{let b=e.getBoundingClientRect(),search=e.nextElementSibling;return !!search?.matches('.party-storage-search215')&&search.getBoundingClientRect().top>=b.bottom&&document.documentElement.scrollWidth<=innerWidth+1;}));}
 await g.setViewportSize({width:390,height:844});
 await g.evaluate(()=>{SW.ui.tab='camp';SW.render(true);});await g.locator('.camp-create215>summary').click();await g.locator('#camp-name').fill('Лагерь имущества');await g.locator('[data-a="campMake"]').click();await poll();
 let site=(await state()).locations.find(z=>z.name==='Лагерь имущества').id;await h.locator('[data-a="campEnter218"][data-id="'+site+'"]').click();await send(h,g);
 check('common wagon supplies visible in both heroes physically here',await g.locator('.camp-supplies215').textContent().then(t=>t.includes('7'))&&await h.locator('.camp-supplies215').textContent().then(t=>t.includes('7')));
 check('exactly two leave entry points and no separate vehicle leave in camp',await h.locator('.camp-assets [data-a="campLeaveOpen221"]').count()===2&&await h.locator('.camp-assets [data-a="campPark"][data-park="true"]').count()===0);
 await h.locator('[data-a="campLeaveOpen221"][data-id="shared"]').click();await h.locator('[data-a="campLeaveCategory221"][data-id="vehicles"]').click();await h.locator('#camp-search221').fill('несуществующее');check('search filters common vehicle choices',await h.locator('.camp-choice221').first().isHidden());await h.locator('#camp-search221').fill('экипаж');await h.locator('input[name="camp-choice221"]').first().check();await h.locator('[data-a="campLeaveConfirm221"]').click();await send(h,g);
 let st=(await state()).storages.find(s=>s.id===wagon),uid=st.items[0].bundle.root.uid;check('NPC not creator parks truly shared vehicle without copying it',st.campParked221&&st.site===site&&st.items[0].bundle.root.left===7);

 await g.locator('[data-a="campLeaveOpen221"][data-id="shared"]').click();await g.locator('#camp-search221').fill('рационы');await g.locator('.camp-choice221:not([hidden]) input').first().check();await g.locator('[data-a="campLeaveConfirm221"]').click();await poll();
 let pile=(await state()).storages.find(s=>s.sharedSite218);check('guest leaves food from parked common cargo via unified item modal',pile.items[0].bundle.root.uid===uid&&(await state()).storages.find(s=>s.id===wagon).items.length===0);
 await g.locator('summary').filter({hasText:'Общее имущество на месте'}).click();await g.locator('[data-a="campSharedAsk218"]').click();await g.locator('#camp-stock-dest218').selectOption(wagon);await g.locator('[data-a="campSharedCommit218"]').click();await poll();
 check('guest restores same food UID and count via ledger', (await state()).storages.find(s=>s.id===wagon).items[0].bundle.root.uid===uid&&(await state()).storages.find(s=>s.id===wagon).items[0].bundle.root.left===7);
 await h.locator('summary').filter({hasText:'Общее имущество на месте'}).click();await h.locator('[data-a="campWholeAsk221"][data-id="'+wagon+'"]').click();await h.locator('#md [data-a="mok"]').click();await send(h,g);st=(await state()).storages.find(s=>s.id===wagon);check('recovery returns exact ID and cargo, no ownership change',!st.campParked221&&st.campTravel221?.hero==='campnpc'&&st.items[0].bundle.root.uid===uid&&!st.owner);
 await h.evaluate(()=>{SW.ui.tab='veh';SW.render(true);});check('personal and common overview use same compact stats',await h.locator('.personal-vehicles216 .vehicle-stats221').count()===1&&await h.locator('[data-layout-id="shared-vehicle-'+wagon+'"] .vehicle-stats221').count()===1);
 await h.locator('[data-a="personalVehicleOpen216"]').first().click();check('personal management compact cargo with icon, description and take',await h.locator('.personal-cargo-row216.party-item .slotico').count()===1&&await h.locator('[data-a="personalCargoDetails221"]').count()===1&&await h.locator('[data-a="vehout"]').count()===1);
 await h.locator('[data-personal-cargo-search216]').fill('zzzz');check('personal transport item filter works',await h.locator('.personal-cargo-row216').first().isHidden());await h.locator('[data-personal-cargo-search216]').fill('');
 for(let width of [320,360,390,430]){await h.setViewportSize({width,height:844});check('personal cargo and long title no overflow '+width,await h.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1&&Array.from(document.querySelectorAll('.personal-cargo-row216,.store-focus215')).every(e=>e.scrollWidth<=e.clientWidth+1)));}
 await h.locator('[data-a="campPark"][data-park="true"]').click();check('personal vehicle direct parking retains cargo',await h.evaluate(()=>SW.get('campnpc').vehicles[0].items[0].bundle.root.left===7&&(SW.S.rooms[0].party.vehicleSites||[]).some(z=>z.vehicle==='moto221')));
 await h.evaluate(()=>{SW.ui.tab='camp';SW.render(true);});await h.locator('[data-a="campExit"]').click();await send(h,g);
 check('unparked common travels with NPC, parked personal stays; guest no shared stock nearby',await g.locator('.camp-supplies215').textContent().then(t=>!t.includes('7'))&&(await state()).storages.find(s=>s.id===wagon).site==='field');
 await h.evaluate(()=>{SW.ui.tab='veh';SW.render(true);});check('personal parked cargo inaccessible away',await h.locator('[data-a="vehout"]').isDisabled());
 check('no page errors',errors.length===0);console.log(passed+' b221 controlled browser wire checks passed');
 }finally{if(browser)await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
