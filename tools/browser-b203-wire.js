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
  let rule={rules:D.cp(D.S.rules),states:{},sig:D.rulesSig()},r={code:'FIX203AA',roomId:'roomfix',masterDid:'master',master:'Мастер',masterBuild:'204',name:'Тест',rulesRev:1,rulesHave:1,rulesData:rule,roster:[],allowMaster:true};
  c.rulesSig=rule.sig;D.bindCampaignHero(c,r);D.combatBegin(c,true);c.res.card={j:true};c.res.wo=1;c.res.fa=1;c.cmb.atks=3;c.cmb.arm1.type='ranged';c.cmb.arm1.mods={cover:-1,range:-2};c.ge=[{uid:'laser',id:'laserPistol',slot:'hand1',qty:1,mag:24,magMax:24}];c.cmb.handMode='one';D.syncActionBudget(c,true);D.touch(c);D.act.open(c.id);D.fixWire.setup('guest',r);return r;
 });
 await h.evaluate(r=>{
  let D=SW,p={did:'player',heroId:'wirehero',heroName:'Контроль',name:'Контроль',build:'204'};
  let room={id:r.roomId,code:r.code,name:r.name,battleVisible:true,battleEpoch:'wireepoch',battleRound:{number:1,rev:1,phase:'active',current:'P',held:[],done:[],memberDone:[]},battleDamageMode:'auto',players:[p],npcs:[]};
  let hero=D.gmMake('Контроль','','',true,'');hero.id='P';hero.side='hero';hero.netRef={roomId:room.id,did:'player',heroId:'wirehero'};hero.card={j:true};
  let foe=D.gmMake('Цель','','',true,'');foe.id='E';foe.combatRoomId=room.id;foe.par=4;foe.tgh=8;foe.size=0;foe.card={r:'A',s:0};
  D.S.rooms=[room];D.S.gm.combat=[hero,foe];room.battleRound.current=D.gmGroupKey(hero);D.fixWire.setup('host',room);D.save();
 },room);
 const drain=p=>p.evaluate(()=>SW.fixWire.drain()),deliver=(p,packets)=>p.evaluate(x=>x.forEach(m=>SW.fixWire.receive(m)),packets),
 presence=async()=>{await g.evaluate(()=>SW.fixWire.presence());await g.waitForTimeout(70);return (await drain(g)).filter(m=>['presence','heroPart'].includes(m.t));},
 tx=()=>g.evaluate(()=>SW.fixWire.tx()),
 state=()=>h.evaluate(()=>{let r=SW.S.rooms[0],e=SW.S.gm.combat.find(x=>x.id==='E');return {p:r.players[0],receipts:r.battleReceipts||[],rows:r.battleDamageRequests||[],wo:e.wo,sh:e.sh,q:r.battleRound};}),
 view=async()=>{let data=await h.evaluate(()=>SW.netBattleSnapshot(SW.S.rooms[0],'player'));await g.evaluate(x=>SW.fixWire.view(x),data);return data;},
 snapshot=async()=>{let p=await presence();await deliver(h,p);let a=(await drain(h)).filter(m=>m.t==='heroAck');await deliver(g,a);return a;};
 let packets=await presence();check('full snapshot uses existing fragmented presence',packets.some(m=>m.t==='presence')&&packets.some(m=>m.t==='heroPart'));
 let compact=packets.filter(m=>m.t==='presence'),parts=packets.filter(m=>m.t==='heroPart');await deliver(h,compact);
 const earlyTx=await tx();check('no ACK before complete snapshot',!(await drain(h)).some(m=>m.t==='heroAck')&&!earlyTx.acked);
 // Reverse fragments, deliver first twice. Exact revision must be acknowledged only once assembled.
 await deliver(h,[parts.at(-1),...parts.slice().reverse()]);let ack=(await drain(h)).filter(m=>m.t==='heroAck');check('reordered duplicate fragments produce complete snapshot/ACK',ack.length===1&&(await state()).p.heroFullHave===earlyTx.rev&&(await state()).p.heroStats.attackPen===2);
 // Drop the ACK; identical compact presence requests ACK again without new revision.
 let again=await presence();await deliver(h,again);ack=(await drain(h)).filter(m=>m.t==='heroAck');check('lost hero ACK retried using same full revision',ack.length>=1&&JSON.parse(ack[0].text).rev===earlyTx.rev);
 await deliver(g,ack);check('guest receives verified readiness', (await tx()).ready===true);
 let b=await view();check('actual host validates guest state',(await h.evaluate(()=>SW.fixWire.ready()))===true&&b.canDamage);
 const payload=()=>g.evaluate(()=>{let q=SW.net.online.battleView('FIX203AA').data;return {type:'attackBatch',target:'E',heroId:'wirehero',epoch:q.battleEpoch,round:q.round.number,rev:q.round.rev,calc:'raw204',kind:'ranged',man:'',sizePolicy:'host',targets:[{id:'E',roll:10,damage:10,ap:0,delta:7,manualSize:0,damageFinal:false,damageDelta:0}]};});
 // Stale locally changed wounds/fatigue/effective penalty reject pre-spend.
 for(const [wo,fa,expected] of [[2,1,3],[2,2,4],[1,1,2]]){
  await g.evaluate(([wo,fa])=>{let c=SW.get('wirehero');c.res.wo=wo;c.res.fa=fa;SW.touch(c);},[wo,fa]);
  let v=await payload();let accepted=await g.evaluate(v=>SW.fixWire.submit(v,()=>{throw Error('must not spend');}),v);
  check('pre-spend rejects changed wounds/fatigue '+wo+'/'+fa,accepted===false&&(await g.evaluate(()=>SW.get('wirehero').ge[0].mag))===24);
  let p=await presence();await deliver(h,p);await deliver(g,(await drain(h)).filter(m=>m.t==='heroAck'));await view();
  check('acknowledged exact effective penalty '+expected,(await state()).p.heroStats.attackPen===expected&&(await tx()).ready===true);
 }
 // Delay the next revision: new compact invalidates old snapshot, attack with
 // unavailable revision is denied at the genuine wire handler, no target mutation.
 await g.evaluate(()=>{let c=SW.get('wirehero');c.ed=[{id:'nervesOfSteel',count:1}];SW.touch(c);});
 packets=await presence();let rev=(await tx()).rev;await deliver(h,packets.filter(m=>m.t==='presence'));
 let direct={...(await payload()),id:'early',roomId:room.roomId,at:Date.now(),heroRev:rev};
 const cmd=v=>({t:'battleCmd',to:'master',from:'player',text:JSON.stringify(v),ts:Date.now()});
 await deliver(h,[cmd(direct)]);let result=await state();
 check('command before required fragments denied, receipt saved',result.receipts.find(x=>x.id==='early')?.result==='denied'&&!result.sh&&result.wo===0);
 await deliver(h,packets.filter(m=>m.t==='heroPart'));await deliver(g,(await drain(h)).filter(m=>m.t==='heroAck'));await view();
 check('new effect penalty makes new snapshot current',(await state()).p.heroStats.attackPen===1&&(await tx()).ready);
 await deliver(h,[cmd(direct)]);result=await state();check('repeat previously denied command cannot execute after snapshot arrives',result.receipts.filter(x=>x.id==='early').length===1&&!result.sh&&result.wo===0);
 // Old fragments/compact following a new full revision cannot roll back cache.
 await deliver(h,compact.concat(parts));check('late old revision ignored',(await state()).p.heroFullHave===rev);
 // Actual UI weapon shot, exact revision gate AND atomic outbox/ammo/action write.
 await g.evaluate(()=>{let c=SW.get('wirehero');c.ed=[];SW.touch(c);SW.render(true);});await snapshot();await view();
 await g.evaluate(()=>{SW.ui.tab='cmb';SW.act.open('wirehero');});
 await g.locator('[data-a="shoot"][data-id="laser"]').click();await g.locator('[data-net-shot="0"]').selectOption('E');
 await g.locator('#net-roll-0').fill('10');await g.locator('#net-hit-0').fill('10');
 await g.locator('[data-a="nettargetapply"]').click();
 let local=await g.evaluate(()=>{let c=SW.get('wirehero'),s=JSON.parse(localStorage.getItem(SW.KEY));return {mag:c.ge[0].mag,left:c.cmb.plan.left,out:s.netAttackOutbox,storedMag:s.chars.find(c=>c.id==='wirehero').ge[0].mag};});
 check('real weapon UI atomically saves one shot, one action, same-ID outbox',local.mag===23&&local.storedMag===23&&local.left===2&&local.out.length===1&&local.out[0].payload.calc==='raw204');
 let command=(await drain(g)).find(m=>m.t==='battleCmd');check('actual UI command carries acknowledged pre-spend revision',JSON.parse(command.text).heroRev===(await tx()).rev);
 await g.evaluate(()=>SW.fixWire.presence());check('post-spend snapshot held while receipt pending',!(await drain(g)).some(m=>m.t==='heroPart'||m.t==='presence'));
 await deliver(h,[command]);result=await state();const id=JSON.parse(command.text).id;
 check('host commits miss and receipt, no target damage',result.receipts.find(x=>x.id===id)?.result==='applied'&&result.rows.find(x=>x.attackId===id)?.attackOutcome==='miss'&&!result.sh&&result.wo===0);
 // Discard battle ACK, F5 client, retry by original persisted ID only.
 await drain(h);await h.reload();await h.waitForFunction(()=>window.SW&&SW.partyTest&&SW.fixWire&&SW.S.rooms.length);
 await h.evaluate(()=>SW.fixWire.setup('host',SW.S.rooms[0]));check('host F5 retains the applied attack and receipt',(await state()).receipts.some(x=>x.id===id)&&(await state()).rows.some(x=>x.attackId===id));
 await g.reload();await g.waitForFunction(()=>window.SW&&SW.partyTest&&SW.fixWire&&SW.get('wirehero'));
 await g.evaluate(r=>SW.fixWire.setup('guest',r),room);
 check('F5 pending local spend not repeated',await g.evaluate(()=>SW.get('wirehero').ge[0].mag===23&&SW.get('wirehero').cmb.plan.left===2&&SW.S.netAttackOutbox.length===1));
 await g.evaluate(()=>SW.fixWire.flush());check('F5 waits for current round before executable retry',!(await drain(g)).some(m=>m.t==='battleCmd'));
 await view();await g.evaluate(()=>SW.fixWire.flush());let retry=(await drain(g)).find(m=>m.t==='battleCmd');check('F5 retransmits identical command ID and payload',retry&&retry.text===command.text);
 await deliver(h,[retry,retry]);result=await state();check('lost ACK and duplicate retry only one receipt and one journal entry',result.receipts.filter(x=>x.id===id).length===1&&result.rows.filter(x=>x.attackId===id).length===1);
 await deliver(g,(await drain(h)).filter(m=>m.t==='battleAck'));check('guest durable outbox cleared only by receipt',await g.evaluate(()=>SW.S.netAttackOutbox.length===0&&JSON.parse(localStorage.getItem(SW.KEY)).netAttackOutbox.length===0));
 await snapshot();await view();
 // Master resource queue and ACK fence: a full snapshot predating authority mutation cannot execute.
 await h.evaluate(()=>{let r=SW.S.rooms[0];r.resourceOutbox=[{id:'gm-wound',did:'player',heroId:'wirehero',field:'wo',expected:1,value:2,mode:'silent',text:'',result:''}];});
 let hp=await state(),oldRev=hp.p.heroFullHave;
 let blocked={...(await payload()),id:'master-pending',roomId:room.roomId,at:Date.now(),heroRev:oldRev};
 await deliver(h,[cmd(blocked)]);check('master pending modification fenced',(await state()).receipts.find(x=>x.id==='master-pending')?.result==='denied');
 await deliver(g,[{t:'resource',from:'master',to:'player',text:JSON.stringify({id:'gm-wound',roomId:room.roomId,heroId:'wirehero',field:'wo',expected:1,value:2,mode:'silent',text:'',kind:'normal'})}]);
 let resourceAck=(await drain(g)).filter(m=>m.t==='resourceAck');check('actual resource handler applied master wound',await g.evaluate(()=>SW.get('wirehero').res.wo===2)&&resourceAck.length===1);
 await deliver(h,resourceAck);let fence=(await drain(h)).filter(m=>m.t==='snapshotReq');check('master applied mutation issues explicit revision fence',fence.length===1&&!(await h.evaluate(()=>SW.fixWire.ready())));
 await deliver(g,fence);await snapshot();await view();check('new master-fenced snapshot acknowledged',(await h.evaluate(()=>SW.fixWire.ready()))&&(await state()).p.heroStats.attackPen===3);
 // Expired or receipt-only unknown ID gets terminal receipt, late original cannot execute.
 let expired={...(await payload()),id:'expired',roomId:room.roomId,at:Date.now(),heroRev:(await tx()).rev};
 await deliver(h,[cmd({...expired,receiptOnly:true}),cmd(expired)]);result=await state();check('receipt-only unknown terminal even when original arrives later',result.receipts.filter(x=>x.id==='expired').length===1&&result.receipts.find(x=>x.id==='expired').result==='unknown'&&!result.rows.some(x=>x.attackId==='expired'));
 // Guest actual attacking power UI: ready handshake first, PP/action once and
 // outgoing Joker, regardless of defender.
 await g.evaluate(()=>{let D=SW,c=D.get('wirehero');c.ed=[{id:'ab_magic',count:1}];c.pw=[{id:'bolt'}];c.res.pp=10;D.touch(c);D.ui.tab='cmb';D.act.open(c.id);});
 await snapshot();await view();
 await g.evaluate(()=>SW.castModal('bolt',''));await g.locator('#cp-roll').fill('8');await g.locator('#cp-final').check();
 await g.locator('[data-a="castapply"][data-id="bolt"]').click();
 // Modifier changes while the finalized power check is in the target composer.
 await g.evaluate(()=>{let c=SW.get('wirehero');c.res.fa=2;SW.touch(c);});
 await snapshot();await view();
 await g.locator('[data-net-target="0"]').check();await g.locator('#net-hit-0').fill('7');await g.locator('[data-a="netpowerapply"]').click();
 check('changed power check after compose cannot spend PP/action',await g.evaluate(()=>SW.get('wirehero').res.pp===10&&SW.get('wirehero').cmb.plan.left===2&&!SW.S.netAttackOutbox.length));
 await g.getByRole('button',{name:'Отмена',exact:true}).click();
 await g.evaluate(()=>{let c=SW.get('wirehero');c.res.fa=1;SW.touch(c);});
 await snapshot();await view();await g.evaluate(()=>SW.castModal('bolt',''));await g.locator('#cp-roll').fill('8');await g.locator('#cp-final').check();
 await g.locator('[data-a="castapply"][data-id="bolt"]').click();
 // Find target E in actual projection; hero P excluded.
 await g.locator('[data-net-target="0"]').check();await g.locator('#net-hit-0').fill('7');
 await g.locator('[data-a="netpowerapply"]').click();
 let powerCmd=(await drain(g)).find(m=>m.t==='battleCmd');
 check('actual attack power uses revision and spends 1 PP/action',powerCmd&&JSON.parse(powerCmd.text).calc==='raw204'&&JSON.parse(powerCmd.text).type==='powerBatch'&&await g.evaluate(()=>SW.get('wirehero').res.pp===9&&SW.get('wirehero').cmb.plan.left===1));
 await deliver(h,[powerCmd,powerCmd]);result=await state();
 let powerId=JSON.parse(powerCmd.text).id;
 check('wire power applies attacker Joker once and dedupes',result.receipts.filter(x=>x.id===powerId).length===1&&result.rows.find(x=>x.requestId===powerId+':0')?.damage===9&&result.sh);
 await deliver(g,(await drain(h)).filter(m=>m.t==='battleAck'));await snapshot();await view();
 // Failed storage must roll back a real client weapon spend, no packet.
 await g.evaluate(()=>{SW.ui.tab='cmb';SW.act.open('wirehero');});
 async function openShot(){await g.locator('[data-a="shoot"][data-id="laser"]').click();await g.locator('[data-net-shot="0"]').selectOption('E');await g.locator('#net-roll-0').fill('23');await g.locator('#net-hit-0').fill('10');}
 await openShot();
 await g.evaluate(()=>{window.savedSave=SW.save;SW.save=()=>false;});
 await g.locator('[data-a="nettargetapply"]').click();
 await g.evaluate(()=>{SW.save=window.savedSave;});
 check('failed atomic storage rolls back ammo/action and sends no command',await g.evaluate(()=>SW.get('wirehero').ge[0].mag===23&&SW.get('wirehero').cmb.plan.left===1&&!SW.S.netAttackOutbox.length)&&!(await drain(g)).some(m=>m.t==='battleCmd'));
 // Disconnect before applying; nothing spent, retry only after reconnect.
 await openShot();await g.evaluate(()=>window.wireConnected=false);
 await g.locator('[data-a="nettargetapply"]').click();
 check('offline before application leaves action/ammo unchanged',await g.evaluate(()=>SW.get('wirehero').ge[0].mag===23&&SW.get('wirehero').cmb.plan.left===1&&!SW.S.netAttackOutbox.length));
 await g.evaluate(()=>window.wireConnected=true);await view();
 await g.locator('[data-a="nettargetapply"]').click();let delayed=(await drain(g)).find(m=>m.t==='battleCmd');check('reconnect sends one new explicit shot',!!delayed&&await g.evaluate(()=>SW.get('wirehero').ge[0].mag===22&&SW.get('wirehero').cmb.plan.left===0));
 // The command is not yet delivered. A new round makes it receipt-only.
 await h.evaluate(()=>{let r=SW.S.rooms[0];r.battleRound.number++;r.battleRound.rev++;SW.save();});await view();
 await g.evaluate(()=>SW.fixWire.flush());let query=(await drain(g)).find(m=>m.t==='battleCmd');
 check('new round while pending only queries the original ID',query&&JSON.parse(query.text).receiptOnly===true&&JSON.parse(query.text).id===JSON.parse(delayed.text).id);
 await deliver(h,[query,delayed]);result=await state();let delayedId=JSON.parse(delayed.text).id;
 check('old round command does not apply damage or journal an attack',result.receipts.find(x=>x.id===delayedId)?.result==='unknown'&&!result.rows.some(x=>x.attackId===delayedId));
 await deliver(g,(await drain(h)).filter(m=>m.t==='battleAck'));check('no automatic refund for uncertain previous physical shot',await g.evaluate(()=>SW.get('wirehero').ge[0].mag===22&&!SW.S.netAttackOutbox.length));
 // Actual ally compose/submit path: master's own ally state is authority,
 // owner revision merely fences the participant state.
 await h.evaluate(()=>{let D=SW,r=D.S.rooms[0],a=D.gmMake('Союзник','','',false,'');a.id='ALLY';a.side='hero';a.npcRef={roomId:r.id,npcId:'ally1'};a.wo=1;a.fa=1;a.card={j:true};a.atk=[{n:'Лук',sk:'shooting',dmg:'2d6',ap:0}];r.npcs.push({id:'ally1',ownerDid:'player',ownerHeroId:'wirehero',ownerToken:'token',fighter:D.cp(a)});D.S.gm.combat.push(a);D.save();});
 await snapshot();let allyView=await view();check('real owner ally is available on current turn',allyView.allies.some(a=>a.id==='ally1')&&allyView.order.some(a=>a.id==='ALLY'&&a.active));
 await g.evaluate(()=>SW.act.netallyattack('ally1',{dataset:{n:'0',code:'FIX203AA'}}));
 check('ranged ally uses explicit distance, cover and lighting inputs',await g.locator('#ally-range').count()===1&&await g.locator('#ally-cover').count()===1&&await g.locator('#ally-light').count()===1);
 await g.locator('#ally-range').fill('-2');await g.locator('#ally-cover').fill('-1');await g.locator('#ally-light').fill('-1');
 await g.locator('#ally-target').selectOption('E');await g.locator('#ally-hit').fill('12');await g.locator('#ally-damage').fill('7');await g.locator('[data-a="netallyattackok"]').click();
 let allyCmd=(await drain(g)).find(m=>m.t==='battleCmd');check('real ally UI emits negotiated revision',allyCmd&&JSON.parse(allyCmd.text).calc==='raw204'&&JSON.parse(allyCmd.text).allyId==='ally1');
 check('ranged ally carries the summed four-point manual penalty through the existing wire field',JSON.parse(allyCmd.text).targets[0].delta===4);
 await deliver(h,[allyCmd,allyCmd]);result=await state();let allyId=JSON.parse(allyCmd.text).id;
 check('ally attack own Joker once and dedupe',result.receipts.filter(x=>x.id===allyId).length===1&&result.rows.find(x=>x.attackId===allyId)?.damage===9);
 await deliver(g,(await drain(h)).filter(m=>m.t==='battleAck'));
 check('no browser errors',errors.length===0);console.log(passed+' b203 fix1 controlled browser wire checks passed');
 }finally{if(browser)await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
