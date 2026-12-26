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
      st.room=room.id||room.roomId;st.peers={};st.peers[peer]={did:peer,name:peer,status:'open',transport:'mqtt',lastSeen:Date.now()};
      Object.assign(onl,{active:true,role:role,code:room.code,masterDid:'master',sid:onl.sid+1,key:true,subOk:true,connectedOnce:true,presBusy:false});
    },
    view:function(data){battleViews[onl.code]={sid:onl.sid,at:Date.now(),data:data,stale:false};},
    tx:function(){return heroTx&&{rev:heroTx.rev,acked:heroTx.acked,ready:heroTx.attackReady,full:JSON.parse(heroTx.full)};},
    presence:function(){sendHeroPresence('test',onl.sid);},
    flush:function(){battleAttackFlush(battleRoom(),true);},
    submit:function(v,f){return battleSubmitAttack(v,f);},
    receive:function(m){
      var p=st.peers[m.from];
      if(m.t==='presence')onlRememberHero(p,m);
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
 const room=await g.evaluate(()=>{
  let D=SW,c=D.norm(D.mk());c.id='wirehero';c.name='Контроль';c.locked=true;c.at.strength=6;D.S.chars=[c];D.ui.id=c.id;D.ui.v='editor';D.ui.tab='cmb';
  let rule={rules:D.cp(D.S.rules),states:{},sig:D.rulesSig()},r={code:'FIX203AA',roomId:'roomfix',masterDid:'master',master:'Мастер',masterBuild:'207',name:'Тест',rulesRev:1,rulesHave:1,rulesData:rule,roster:[],allowMaster:true};
  c.rulesSig=rule.sig;D.bindCampaignHero(c,r);D.combatBegin(c,true);c.res.card={j:true};c.res.wo=1;c.res.fa=1;c.cmb.atks=3;c.cmb.arm1.type='ranged';c.cmb.arm1.mods={cover:-1,range:-2};c.ge=[{uid:'laser',id:'laserPistol',slot:'hand1',qty:1,mag:24,magMax:24}];c.cmb.handMode='one';D.syncActionBudget(c,true);D.touch(c);D.act.open(c.id);D.fixWire.setup('guest',r);return r;
 });
 await h.evaluate(r=>{
  let D=SW,p={did:'player',heroId:'wirehero',heroName:'Контроль',name:'Контроль',build:'207'};
  let room={id:r.roomId,code:r.code,name:r.name,battleVisible:true,battleEpoch:'wireepoch',battleRound:{number:1,rev:1,phase:'active',current:'P',held:[],done:[],memberDone:[]},battleDamageMode:'auto',players:[p],npcs:[]};
  let hero=D.gmMake('Контроль','','',true,'');hero.id='P';hero.side='hero';hero.netRef={roomId:room.id,did:'player',heroId:'wirehero'};hero.card={j:true};
  let foe=D.gmMake('Цель','','',true,'');foe.id='E';foe.combatRoomId=room.id;foe.par=4;foe.tgh=8;foe.size=0;foe.card={r:'A',s:0};
  room.rulesData=r.rulesData;D.S.rooms=[room];D.S.gm.combat=[hero,foe];room.battleRound.current=D.gmGroupKey(hero);D.fixWire.setup('host',room);D.save();
 },room);
 const drain=p=>p.evaluate(()=>SW.fixWire.drain()),deliver=(p,packets)=>p.evaluate(x=>x.forEach(m=>SW.fixWire.receive(m)),packets),
 presence=async()=>{await g.evaluate(()=>SW.fixWire.presence());await g.waitForTimeout(70);return (await drain(g)).filter(m=>['presence','heroPart'].includes(m.t));},
 tx=()=>g.evaluate(()=>SW.fixWire.tx()),
 state=()=>h.evaluate(()=>{let r=SW.S.rooms[0],e=SW.S.gm.combat.find(x=>x.id==='E');return {p:r.players[0],receipts:r.battleReceipts||[],rows:r.battleDamageRequests||[],wo:e.wo,sh:e.sh,q:r.battleRound};}),
 view=async()=>{let data=await h.evaluate(()=>SW.netBattleSnapshot(SW.S.rooms[0],'player'));await g.evaluate(x=>SW.fixWire.view(x),data);return data;},
 snapshot=async()=>{let p=await presence();await deliver(h,p);let a=(await drain(h)).filter(m=>m.t==='heroAck');await deliver(g,a);return a;};

 await snapshot();await view();
 let p=(await state()).p,inv=p.heroInventory;
 check('actual fragmented dossier includes exact instance editable fields',inv.rows.find(x=>x.uid==='laser').baseId==='laserPistol'&&inv.rows.find(x=>x.uid==='laser').editDef.dmg==='1-3d6');
 const queue=(patch,sig)=>h.evaluate(([patch,sig])=>SW.net.online.inventoryEditQueue('player',sig,{uid:'laser',baseId:'laserPistol',patch}),[patch,sig]);
 await h.evaluate(()=>{SW.net.state.room=SW.S.rooms[0].id;SW.act.netprofileopen('player',{dataset:{room:SW.S.rooms[0].id}});});
 await h.locator('[data-a="netinstanceedit"][data-uid="laser"]').click();check('master opens the existing full instance editor',await h.locator('#f-ap').count()===1&&await h.locator('#f-n').inputValue()==='Лазерный пистолет');
 await h.locator('#f-ap').fill('7');await h.locator('#f-n').fill('Именной лазер');await h.locator('#f-dmg-die').selectOption('d8');await h.locator('#f-dmg-cnt').fill('2');await h.locator('#f-dmg-bonus').fill('1');await h.locator('[data-a="savegear"]').click();
 let q;check('master form queues authorized exact edit',await h.evaluate(()=>SW.S.rooms[0].resourceOutbox.some(x=>x.field==='gearEdit'&&!x.result)));
 let command=(await drain(h)).find(x=>x.t==='resource');check('edit uses existing persistent resource wire',!!command&&JSON.parse(command.text).field==='gearEdit');
 await deliver(g,[command,command]);let ack=(await drain(g)).filter(x=>x.t==='resourceAck');
 check('duplicate delivery edits once, retains magazine and catalogue',ack.length===2&&await g.evaluate(()=>{let D=SW,c=D.get('wirehero'),g=c.ge[0];return D.itemOf(c,g).ap===7&&D.itemOf(c,g).dmg==='2d8+1'&&g.mag===24&&D.gd(g.id).ap!==7&&D.S.netReceipts.filter(x=>x.result==='applied').length===1;}));
 await deliver(h,ack);let fence=(await drain(h)).filter(x=>x.t==='snapshotReq');check('master edit triggers existing attack revision fence',fence.length>=1&&!(await h.evaluate(()=>SW.fixWire.ready())));
 await deliver(g,fence);await snapshot();await view();
 check('new snapshot reflects edited weapon', (await state()).p.heroInventory.rows.find(x=>x.uid==='laser').editDef.ap===7);
 await g.evaluate(()=>{SW.ui.tab='cmb';SW.act.open('wirehero');});await g.locator('[data-a="shoot"][data-id="laser"]').click();await g.locator('[data-net-shot="0"]').selectOption('E');
 check('actual network shot composer uses instance AP',await g.locator('#net-ap-0').inputValue()==='7');
 await g.locator('[data-a="nettargetclose"]').click();
 inv=(await state()).p.heroInventory;q=await queue({ap:8},inv.sig);check('second operation queued with current gear signature',q.ok);
 command=(await drain(h)).find(x=>x.t==='resource');await g.evaluate(()=>{let c=SW.get('wirehero');c.ge[0].mag--;SW.touch(c);});
 await deliver(g,[command]);ack=(await drain(g)).filter(x=>x.t==='resourceAck');check('concurrent local inventory change rejects stale master operation',ack.some(x=>JSON.parse(x.text).result==='conflict')&&await g.evaluate(()=>SW.itemOf(SW.get('wirehero'),SW.get('wirehero').ge[0]).ap===7));
 await deliver(h,ack);await g.reload();await g.waitForFunction(()=>window.SW&&SW.fixWire&&SW.get('wirehero'));await g.evaluate(r=>SW.fixWire.setup('guest',r),room);
 await deliver(g,[command]);ack=(await drain(g)).filter(x=>x.t==='resourceAck');check('F5 retains edit and conflict receipt',ack.some(x=>JSON.parse(x.text).result==='conflict')&&await g.evaluate(()=>{let c=SW.get('wirehero');return SW.itemOf(c,c.ge[0]).ap===7&&c.ge[0].mag===23;}));
 await snapshot();await view();inv=(await state()).p.heroInventory;
 await h.evaluate(()=>SW.S.rooms[0].players[0].heroRights.gear=false);q=await queue({ap:9},inv.sig);check('master queue rejects absent gear permission',!q.ok);
 await h.evaluate(()=>{let p=SW.S.rooms[0].players[0];p.heroRights.gear=true;p.build='204';});q=await queue({ap:9},inv.sig);check('old b204 player explicitly rejected for new instance edit',!q.ok);
 await h.reload();await h.waitForFunction(()=>window.SW&&SW.fixWire&&SW.S.rooms.length);await h.evaluate(()=>SW.fixWire.setup('host',SW.S.rooms[0]));check('master F5 retains applied and conflict records',await h.evaluate(()=>{let a=SW.S.rooms[0].resourceOutbox;return a.some(x=>x.field==='gearEdit'&&x.result==='applied')&&a.some(x=>x.field==='gearEdit'&&x.result==='conflict');}));
 check('no browser page errors',errors.length===0);console.log(passed+' passed, 0 failed');
 }finally{if(browser)await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
