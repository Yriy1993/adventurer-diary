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
  let rule={rules:D.cp(D.S.rules),states:{},sig:D.rulesSig()},r={code:'FIX203AA',roomId:'roomfix',masterDid:'master',master:'Мастер',masterBuild:'214',name:'Тест',rulesRev:1,rulesHave:1,rulesData:rule,roster:[],allowMaster:true};
  c.rulesSig=rule.sig;D.bindCampaignHero(c,r);D.combatBegin(c,true);c.res.card={j:true};c.res.wo=1;c.res.fa=1;c.cmb.atks=3;c.cmb.arm1.type='ranged';c.cmb.arm1.mods={cover:-1,range:-2};c.ge=[{uid:'laser',id:'laserPistol',slot:'hand1',qty:1,mag:24,magMax:24,ov:{impact:{physicalType:'unknown',extraImpact:'electricity'}}}];c.cmb.handMode='one';c.ed=[{id:'ab_magic',count:1}];c.pw=[{id:'bolt',aspect:'Электричество',aspectEffect:'Проводник'},{id:'blast',aspect:'Огонь / Жар',aspectEffect:'Бронебойность'}];c.race='elf';c.cmb.mn='rapid';c.cmb.manPhase='active';c.res.pp=10;D.syncActionBudget(c,true);D.touch(c);D.act.open(c.id);D.fixWire.setup('guest',r);return r;
 });
 await h.evaluate(r=>{
  let D=SW,p={did:'player',heroId:'wirehero',heroName:'Контроль',name:'Контроль',build:'214'};
  let room={id:r.roomId,code:r.code,name:r.name,battleVisible:true,battleEpoch:'wireepoch',battleRound:{number:1,rev:1,phase:'active',current:'P',held:[],done:[],memberDone:[]},battleDamageMode:'auto',players:[p],npcs:[]};
  let hero=D.gmMake('Контроль','','',true,'');hero.id='P';hero.side='hero';hero.netRef={roomId:room.id,did:'player',heroId:'wirehero'};hero.card={j:true};
  let robot=D.norm(D.mk());robot.id='robot212';robot.name='Скрытая цель';robot.race='automaton';robot.locked=true;robot.res.wo=0;robot.res.sh=false;robot.hostCampaign={roomId:room.id,role:'hero'};robot.sceneState={water:{state:'immersed',protect:false,pending:0,receipts:[]}};D.S.chars=[robot];let foe=D.gmMake('Цель','','',true,'robot212');foe.id='E';foe.combatRoomId=room.id;foe.par=4;foe.tgh=8;foe.wo=0;foe.sh=false;foe.size=0;foe.card={r:'A',s:0};
  D.S.rooms=[room];D.partyInit(room);room.party.scene={rev:1,name:'Болото',light:-2,weather:'дождь',surface:'трава'};room.party.sceneRevision=1;room.party.sceneRules={electricBase:3,wetElectric:2,immersedElectric:4};let other=D.gmMake('Другая цель','','',true,'');other.id='E2';other.combatRoomId=room.id;other.par=4;other.tgh=8;other.size=0;other.card={r:'K',s:0};D.S.gm.combat=[hero,foe,other];room.battleRound.current=D.gmGroupKey(hero);D.fixWire.setup('host',room);D.save();
 },room);
 const drain=p=>p.evaluate(()=>SW.fixWire.drain()),deliver=(p,packets)=>p.evaluate(x=>x.forEach(m=>SW.fixWire.receive(m)),packets),
 presence=async()=>{await g.evaluate(()=>SW.fixWire.presence());await g.waitForTimeout(70);return (await drain(g)).filter(m=>['presence','heroPart'].includes(m.t));},
 tx=()=>g.evaluate(()=>SW.fixWire.tx()),
 state=()=>h.evaluate(()=>{let r=SW.S.rooms[0],e=SW.S.gm.combat.find(x=>x.id==='E');return {p:r.players[0],receipts:r.battleReceipts||[],rows:r.battleDamageRequests||[],wo:e.wo,sh:e.sh,q:r.battleRound};}),
 view=async()=>{let data=await h.evaluate(()=>SW.netBattleSnapshot(SW.S.rooms[0],'player'));await g.evaluate(x=>SW.fixWire.view(x),data);return data;},
 snapshot=async()=>{let p=await presence();await deliver(h,p);let a=(await drain(h)).filter(m=>m.t==='heroAck');await deliver(g,a);return a;};

 await snapshot();let b=await view();check('scene published without hidden race or water state of target',b.canDamage&&b.sceneInfo.scene.name==='Болото'&&b.order.some(x=>x.id==='E')&&!JSON.stringify(b.order).includes('automaton')&&!JSON.stringify(b.order).includes('immersed')&&!b.sceneInfo.exception);
 await g.evaluate(()=>{SW.ui.tab='cmb';SW.act.open('wirehero');});
 await g.locator('[data-a="shoot"][data-id="laser"]').click();await g.locator('[data-net-shot="0"]').selectOption('E');await g.locator('[data-net-shot="1"]').selectOption('E2');
 await g.locator('#shot-scene-0-distance').fill('5');await g.locator('label.scene-pill:has(input[name="shot-scene-0-cover"][value="0"])').click();await g.locator('#shot-scene-1-distance').fill('11');await g.locator('label.scene-pill:has(input[name="shot-scene-1-cover"][value="-2"])').click();
 check('two targets have distinct night/cover source hints',await g.locator('[data-scene-hint="0"]').textContent().then(s=>s.includes('расовое ночное зрение'))&&await g.locator('[data-scene-hint="1"]').textContent().then(s=>s.includes('−2')||s.includes('-2')));
 await g.locator('#net-roll-0').fill('35');await g.locator('#net-hit-0').fill('9');await g.locator('#net-roll-1').fill('35');await g.locator('#net-hit-1').fill('9');
 await g.locator('[data-a="nettargetapply"]').click();let cmd=(await drain(g)).find(m=>m.t==='battleCmd');check('actual weapon UI emits raw204 with typed impact and independent conditions',!!cmd&&JSON.parse(cmd.text).impact==='electricity'&&JSON.parse(cmd.text).sceneRev===1&&JSON.parse(cmd.text).targets.length===2&&JSON.parse(cmd.text).targets[0].condition.distance===5&&JSON.parse(cmd.text).targets[1].condition.distance===11);
 let payload=JSON.parse(cmd.text);check('second target has exactly four more penalty from light and cover',payload.targets[1].delta-payload.targets[0].delta===4);check('one action and two rounds of ammo saved exactly once',await g.evaluate(()=>SW.get('wirehero').ge[0].mag===22&&SW.get('wirehero').cmb.plan.left===2&&SW.S.netAttackOutbox.length===1));
 await deliver(h,[cmd,cmd]);let res=await h.evaluate(id=>{let r=SW.S.rooms[0],a=SW.S.gm.combat.find(x=>x.id==='E'),b=SW.S.gm.combat.find(x=>x.id==='E2'),rows=r.battleDamageRequests.filter(z=>z.attackId===id);return {a:a.wo,b:b.wo,sh:a.sh,rows:rows,receipts:r.battleReceipts.filter(z=>z.id===id)};},payload.id);check('actual host type applies immersion bonus to correct target once not dry organic target',res.receipts.length===1&&res.receipts[0].result==='applied'&&res.a>res.b&&res.sh&&res.rows.every(z=>z.impact==='electricity'));
 await deliver(g,(await drain(h)).filter(m=>m.t==='battleAck'));await snapshot();await view();
 // Actual powerBatch uses selected aspect, never the catalogue and never a support's thematic aspect.
 await g.evaluate(()=>{let c=SW.get('wirehero');c.cmb.mn='';c.cmb.manPhase='';SW.touch(c);});await snapshot();await view();
 await g.evaluate(()=>SW.castModal('bolt',''));await g.locator('#cp-roll').fill('8');await g.locator('#cp-final').check();await g.locator('[data-a="castapply"][data-id="bolt"]').click();await g.locator('[data-net-target="1"]').check();await g.locator('#net-hit-1').fill('8');await g.locator('[data-a="netpowerapply"]').click();let pc=(await drain(g)).find(m=>m.t==='battleCmd');check('actual personal electrical aspect sent with one explicit effect (manual)',!!pc&&JSON.parse(pc.text).powerId==='bolt'&&JSON.parse(pc.text).aspect==='Электричество'&&JSON.parse(pc.text).aspectEffect==='Проводник'&&JSON.parse(pc.text).impact==='electricity');await deliver(h,[pc,pc]);let pid=JSON.parse(pc.text).id;check('host accepts declared type without applying unsupported conductor formula',await h.evaluate(id=>{let r=SW.S.rooms[0];return r.battleReceipts.filter(z=>z.id===id).length===1&&r.battleReceipts.find(z=>z.id===id).result==='applied'&&r.battleDamageRequests.find(z=>z.requestId===id+':0').damage===10;},pid));await deliver(g,(await drain(h)).filter(m=>m.t==='battleAck'));await snapshot();await view();
 await g.evaluate(()=>SW.castModal('blast',''));await g.locator('#cp-roll').fill('8');await g.locator('#cp-final').check();await g.locator('[data-a="castapply"][data-id="blast"]').click();await g.locator('[data-net-target="1"]').check();await g.locator('#net-hit-1').fill('7');check('fire AP default shown exactly once',await g.locator('#net-ap-1').inputValue()==='2');let before=await g.evaluate(()=>SW.get('wirehero').res.pp);await g.locator('[data-a="netpowerapply"]').click();let fc=(await drain(g)).find(m=>m.t==='battleCmd'),fv=JSON.parse(fc.text);check('fire power extra PP charged once, AP2 in actual packet',fv.impact==='fire'&&fv.aspectEffect==='Бронебойность'&&fv.targets[0].ap===2&&await g.evaluate(before=>SW.get('wirehero').res.pp===before-(SW.pwr('blast').ppN||1)-1,before));await deliver(h,[fc,fc]);check('master accepts one AP2 request without second application',await h.evaluate(id=>SW.S.rooms[0].battleReceipts.filter(z=>z.id===id&&z.result==='applied').length===1,fv.id));
 // Actual host handler for voluntary entry: no card outside a fight and no turn in the middle.
 let out=await h.evaluate(()=>{let D=SW,r=D.S.rooms[0],p=r.players[0];r.players.push({...D.cp(p),did:'late',heroId:'latehero',heroName:'Новый вне боя'});r.battleVisible=false;r.battleRound=null;let q=D.partyTest.hostCommand(r,'late',{id:'join-outside',type:'sceneJoinOrder',hero:'latehero',expected:r.party.rev}),e=D.S.gm.combat.find(x=>x.netRef?.did==='late');return {ok:q.ok,card:e?.card,round:r.battleRound,visible:r.battleVisible};});check('self join outside battle: no dealt card or started round',out.ok&&out.card===null&&!out.round&&!out.visible);
 let middle=await h.evaluate(()=>{let D=SW,r=D.S.rooms[0],p=r.players[0],active=D.S.gm.combat.find(x=>x.id==='E2');r.players.push({...D.cp(p),did:'late2',heroId:'latehero2',heroName:'Новый в раунде'});r.battleVisible=true;r.battleRound={number:4,rev:1,phase:'active',current:D.gmGroupKey(active),held:[],done:[],memberDone:[]};let cmd={id:'join-middle',type:'sceneJoinOrder',hero:'latehero2',expected:r.party.rev},a=D.partyTest.hostCommand(r,'late2',cmd),b=D.partyTest.hostCommand(r,'late2',cmd),e=D.S.gm.combat.find(x=>x.netRef?.did==='late2');return {ok:a.ok&&b.ok,card:e?.card,wait:e?.waitRound,done:r.battleRound.memberDone.includes(e.id),active:D.netRoundActive(e),count:D.S.gm.combat.filter(x=>x.netRef?.did==='late2').length};});check('mid-round self join waits and repeated request is idempotent',middle.ok&&middle.card===null&&middle.wait===4&&middle.done&&!middle.active&&middle.count===1);
 let next=await h.evaluate(()=>{let D=SW,r=D.S.rooms[0];r.battleRound.phase='finished';D.netRoundNext();let e=D.S.gm.combat.find(x=>x.netRef?.did==='late2');return {round:r.battleRound.number,phase:r.battleRound.phase,card:e.card,wait:e.waitRound,done:D.netRoundDone(e)};});check('next round preparation clears wait without auto dealing card',next.round===5&&next.phase==='cards'&&next.card===null&&!next.wait&&!next.done);
 check('no page errors',errors.length===0);console.log(passed+' b214 controlled scene/impact wire checks passed');
 }finally{if(browser)await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
