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
 let r={code:'CAMP218A',roomId:'roomcamp',masterDid:'master',master:'Мастер',masterBuild:String(SW_BUILD),name:'Тест лагеря',rulesRev:1,rulesHave:1,rulesData:{rules:D.cp(D.S.rules),states:{},sig:D.rulesSig()},roster:[],allowMaster:true};
 c.rulesSig=r.rulesData.sig;D.bindCampaignHero(c,r);D.touch(c);D.act.open(c.id);D.fixWire.setup('guest',r);return r;});
 await h.evaluate(r=>{let D=SW,c=D.norm(D.mk());c.id='campnpc';c.name='NPC';c.locked=true;c.ge=[{uid:'npcitem',id:'dagger',qty:2,slot:''}];c.hostCampaign={roomId:r.roomId,role:'npc'};D.S.chars=[c];let f=D.gmMake(c.name,'','',true,c.id),room={id:r.roomId,code:r.code,name:r.name,rulesData:r.rulesData,players:[{did:'player',heroId:'campguest',heroName:'Игрок',name:'Игрок',build:String(SW_BUILD),heroRights:{gear:true}}],npcs:[{id:'npc218',heroId:c.id,heroMode:'link',fighter:f}]};D.S.rooms=[room];D.partyInit(room);D.fixWire.setup('host',room);D.ui.tab='camp';D.touch(c);D.act.open(c.id);},room);
 const drain=p=>p.evaluate(()=>SW.fixWire.drain()),deliver=(p,packets)=>p.evaluate(x=>x.forEach(m=>SW.fixWire.receive(m)),packets),
 send=async(a,b)=>{await a.waitForTimeout(100);let packets=(await drain(a)).filter(m=>m.t==='partyPart');if(packets.length){await deliver(b,packets.slice().reverse().concat(packets));await b.waitForTimeout(80);}return packets.length;},poll=async()=>{await g.evaluate(()=>SW.partyTick(true));await send(g,h);return await send(h,g);},
 state=()=>h.evaluate(()=>SW.S.rooms[0].party);
 await poll();await g.evaluate(()=>SW.render(true));check('empty campaign start shows only trek, clock and permitted outside actions',await g.locator('.camp-current215 h3').textContent()==='В походе'&&await g.locator('.camp-rest215').count()===0&&await g.locator('.camp-assets').count()===0);
 await g.locator('.camp-create215>summary').click();await g.locator('#camp-name').fill('Лагерь игрока');await g.locator('[data-a="campMake"]').click();await poll();await g.evaluate(()=>SW.render(true));let loc=(await state()).locations.find(x=>x.name==='Лагерь игрока');check('player creation through duplicate real wire exactly one active camp',!!loc&&(await state()).locations.length===1&&(await state()).presence.some(x=>x.did==='player'&&x.site===loc.id));
 await h.evaluate(()=>SW.render(true));check('master NPC sees existing player camp from field',await h.locator('[data-a="campEnter218"][data-id="'+loc.id+'"]').count()===1);await h.locator('[data-a="campEnter218"][data-id="'+loc.id+'"]').click();check('NPC voluntarily enters same camp, guest remains', (await state()).presence.filter(x=>x.site===loc.id).length===2);await poll();await g.evaluate(()=>SW.render(true));

 // A second stack and carried vehicle selected across categories.
 await g.evaluate(()=>{let c=SW.cur();c.ge.push({uid:'batch-ration',id:'rations',qty:5,slot:'',car:''});c.vehicles=[{id:'batch-car',name:'Телега',vid:'motorcycle',items:[],ov:{load:100},crits:[]}];SW.touch(c);SW.render(true);});
 for(let k=0;k<4;k++)await poll();
 await g.locator('[data-a="campLeaveOpen221"][data-id="personal"]').click();
 if(Number(await g.evaluate(()=>SW_BUILD))===242){check('b242 has single radio and global count',await g.locator('input[name="camp-choice221"][type="radio"]').count()>0&&await g.locator('#camp-amount221').count()===1);return;}
 let choices=g.locator('input[name="camp-choice221"]');check('multi select checkboxes with quantities',await g.locator('input[name="camp-choice221"][type="checkbox"]').count()>=2);
 await choices.nth(0).check();await choices.nth(1).check();await g.locator('#camp-amount221').fill('2');await g.locator('#camp-amount221-1').fill('3');
 await g.locator('[data-a="campLeaveCategory221"][data-id="vehicles"]').click();await g.locator('input[name="camp-choice221"]').first().check();
 await g.locator('[data-a="campLeaveCategory221"][data-id="items"]').click();check('selections and independent quantities survived category switch',await g.locator('input[name="camp-choice221"]:checked').count()===2&&await g.locator('#camp-amount221').inputValue()==='2'&&await g.locator('#camp-amount221-1').inputValue()==='3');
 await g.locator('[data-a="campLeaveConfirm221"]').click();check('batch pending is saved before delivery',await g.evaluate(()=>SW.S.partyLocal.some(l=>l.out.some(o=>o.command.type==='campLeaveBatch243'))));await g.reload();await g.waitForFunction(()=>window.SW?.fixWire&&SW.partyTest);await g.evaluate(r=>{SW.fixWire.setup('guest',r);SW.act.open('campguest');SW.ui.tab='camp';SW.render(true);},room);for(let i=0;i<8;i++){await poll();if((await state()).vehicleSites?.some(z=>z.vehicle==='batch-car'))break;}
 let p=await state(),own=p.storages.find(st=>st.owner?.did==='player');check('one batch preserves both stack quantities and vehicle location',own?.items?.length===2&&own.items.map(e=>e.bundle.root.qty).sort().join()==='2,3'&&p.vehicleSites.some(z=>z.vehicle==='batch-car'));
 const r1=await h.evaluate(()=>SW.S.rooms[0].party.receipts.filter(x=>x.result?.ok).length);await poll();check('duplicate delivery does not repeat batch',(await state()).storages.find(st=>st.owner?.did==='player').items.length===2);
 await g.reload();await g.waitForFunction(()=>window.SW?.fixWire&&SW.partyTest);await g.evaluate(r=>{SW.fixWire.setup('guest',r);SW.act.open('campguest');SW.ui.tab='camp';SW.render(true);},room);for(let n=0;n<3;n++)await poll();check('F5 preserves exact remaining quantities',await g.evaluate(()=>SW.get('campguest').ge.find(x=>x.uid==='knife218').qty===2&&SW.get('campguest').ge.find(x=>x.uid==='batch-ration').qty===2));
 // Rename a player-created location with authenticated member identity.
 await g.evaluate(()=>SW.render(true));await g.locator('[data-a="campRenameOpen243"]').click();await g.locator('#camp-rename243').fill('Новый лагерь');await g.locator('[data-a="campRenameSave243"]').click();for(let n=0;n<5;n++)await poll();check('player rename keeps site ID and property', (await state()).locations.find(z=>z.id===loc.id).name==='Новый лагерь'&&(await state()).storages.find(z=>z.owner?.did==='player').items.length===2);
 // Two physical shared containers, explicit responsible, same physical camp.
 await h.evaluate(()=>SW.act.partyHostOpen('roomcamp'));if(!await h.locator('#party-new-store').isVisible())await h.locator('[data-a="campOpenDetails215"][data-id="party-add-store215"]').click();await h.locator('#party-new-store').selectOption('backpack');await h.locator('[data-a="partyNewStore"]').click();await h.locator('#party-owner243').selectOption(JSON.stringify(['player','campguest']));await h.locator('[data-a="partyStoreComposeDo"]').click();check('master creation selects an actual responsible character in UI',(await state()).storages.some(st=>st.campOwner223?.did==='player'&&st.kind==='carrier'));let containers=await h.evaluate(()=>{let D=SW,r=D.S.rooms[0],arr=[r.party.storages.find(st=>st.campOwner223?.did==='player'&&st.kind==='carrier').id];for(let id of ['gravPack']){let b=D.partyTest.makeBundle(id,1);let x=D.partyTest.hostCommand(r,'@master',{id:'add243-'+id,type:'addStore',kind:'item',qty:1,bundle:b,kg:150,free:true,responsible243:{did:'player',hero:'campguest'}});if(!x.ok)throw Error(x.why);arr.push(r.party.storages.at(-1).id);}return arr;});
 let negative=await h.evaluate(({site,ids})=>{let D=SW,r=D.S.rooms[0],p=r.party,old=JSON.stringify(p.storages);let res=D.partyTest.hostCommand(r,'player',{id:'bad243',type:'campLeaveBatch243',hero:'campguest',site,expected:p.rev,rows:[{type:'campStoreMove221',storage:ids[0],park:true},{type:'campStoreMove221',storage:'unknown',park:true}]});return !res.ok&&JSON.stringify(p.storages)===old;},{site:loc.id,ids:containers});check('invalid batch leaves whole ledger unchanged',negative);
 for(let i=0;i<5;i++)await poll();await g.evaluate(()=>SW.render(true));await g.locator('[data-a="campLeaveOpen221"][data-id="shared"]').click();await g.locator('[data-a="campLeaveCategory221"][data-id="stores"]').click();
 const enabled=g.locator('input[name="camp-choice221"]:enabled');check('two assigned physical containers selectable',await enabled.count()===2);await enabled.nth(0).check();await enabled.nth(1).check();await g.locator('[data-a="campLeaveConfirm221"]').click();for(let i=0;i<6;i++)await poll();
 check('shared batch parks both assigned stores with responsibility preserved',(await state()).storages.filter(st=>containers.includes(st.id)&&st.campParked221&&st.campOwner223?.did==='player').length===2);

 let noRename=await h.evaluate(()=>{let D=SW,r=D.S.rooms[0],p=r.party;p.locations.push({id:'legacy243',name:'Старое место',type:'camp',status:'active',permanent:true,night:0,food:0,supplies:'own',sleep:'',healing:'',services:''});let d=D.partyTest.hostCommand(r,'player',{id:'legacy-rename243',hero:'campguest',type:'campRename243',site:'legacy243',name:'Чужое',expected:p.rev});return !d.ok&&p.locations.find(x=>x.id==='legacy243').name==='Старое место';});check('legacy unknown-author site cannot be renamed by guest',noRename);
 const guard=await h.evaluate(()=>{let D=SW,r=D.S.rooms[0],p=r.party;let attacker=D.gmMake('Игрок','','',true,'');attacker.netRef={roomId:r.id,did:'player',heroId:'campguest'};r.battleVisible=true;r.battleEpoch='test243';r.battleRound={number:1,phase:'active',rev:1,done:[],held:[],memberDone:[]};D.S.gm.combat=[attacker];let rc=D.partyTest.hostCommand(r,'player',{id:'blocked243',hero:'campguest',type:'siteEnter',site:'field',expected:p.rev});return {rc,site:p.presence.find(z=>z.did==='player').site,label:D.battlePlace243(r)};});check('host rejects participating PC leaving through stale modal',!guard.rc.ok&&guard.site===loc.id&&guard.label==='Новый лагерь');
 await g.evaluate(()=>{let c=SW.get('campguest');c.combat.active=true;SW.ui.tab='shop';SW.render(true);});check('shop panel explains combat restriction',await g.locator('body').innerText().then(s=>s.includes('Лавка недоступна')));
 await g.evaluate(()=>{SW.ui.tab='camp';SW.render(true);});check('places panel explains combat restriction',await g.locator('body').innerText().then(s=>s.includes('Места недоступны')));

 // Mixed initial locations: use the master scene modal, not a movement command.
 let mixed=await h.evaluate(()=>{let D=SW,r=D.S.rooms[0],p=r.party;let npc=D.gmMake('NPC','','',true,'campnpc');npc.npcRef={roomId:r.id,npcId:'npc218'};D.S.gm.combat.push(npc);let n=p.presence.find(z=>z.did==='npc:campnpc');if(n)n.site='field';r.battleEpoch='mixed243';delete p.sceneBattlePlace243;let before=JSON.stringify(p.presence);p.scene={rev:4,name:'Старая сцена',light:0,weather:'дождь',surface:'камни'};let label=D.battlePlace243(r);D.act.sceneMasterOpen(r.id);return {label,before,scene:JSON.stringify(p.scene)};});
 check('mixed participant locations are explicit, not guessed',mixed.label.includes('Разные места'));
 await h.locator('#battle-place243').selectOption(loc.id);await h.locator('[data-a="battlePlaceSave243"]').click();
 check('master picks battle location without moving heroes or resetting scene',await h.evaluate(x=>{let r=SW.S.rooms[0];return SW.battlePlace243(r)==='Новый лагерь'&&JSON.stringify(r.party.presence)===x.before&&JSON.stringify(r.party.scene)===x.scene;},mixed));
 await g.evaluate(()=>{let c=SW.get('campguest');c.combat.active=false;SW.ui.tab='camp';SW.render(true);});
 for(let width of [320,360,390,430]){await g.setViewportSize({width,height:844});check('places no page overflow '+width,await g.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));}
 check('no page errors',errors.length===0);console.log(passed+' b243 checks passed');
 }finally{if(browser)await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
