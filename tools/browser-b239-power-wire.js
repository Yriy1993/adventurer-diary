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
  let rule={rules:D.cp(D.S.rules),states:{},sig:D.rulesSig()},r={code:'FIX203AA',roomId:'roomfix',masterDid:'master',master:'Мастер',masterBuild:String(SW_BUILD),name:'Тест',rulesRev:1,rulesHave:1,rulesData:rule,roster:[],allowMaster:true};
  c.rulesSig=rule.sig;D.bindCampaignHero(c,r);D.combatBegin(c,true);c.res.card={j:true};c.res.wo=1;c.res.fa=1;c.cmb.atks=3;c.cmb.arm1.type='ranged';c.cmb.arm1.mods={cover:-1,range:-2};c.ge=[{uid:'laser',id:'laserPistol',slot:'hand1',qty:1,mag:24,magMax:24}];c.cmb.handMode='one';c.ed=[{id:'ab_magic',count:1}];c.pw=[{id:'greaterHealing'},{id:'smite'}];c.sk.spellcasting=8;c.res.pp=30;D.syncActionBudget(c,true);D.touch(c);D.act.open(c.id);D.fixWire.setup('guest',r);return r;
 });
 await h.evaluate(r=>{
  let D=SW,p={did:'player',heroId:'wirehero',heroName:'Контроль',name:'Контроль',build:String(SW_BUILD)};
  let room={id:r.roomId,code:r.code,name:r.name,battleVisible:true,battleEpoch:'wireepoch',battleRound:{number:1,rev:1,phase:'active',current:'P',held:[],done:[],memberDone:[]},battleDamageMode:'auto',players:[p],npcs:[]};
  let hero=D.gmMake('Контроль','','',true,'');hero.id='P';hero.side='hero';hero.netRef={roomId:room.id,did:'player',heroId:'wirehero'};hero.card={j:true};
  let foe=D.gmMake('Цель','','',true,'');foe.id='E';foe.name='Цель 1';foe.combatRoomId=room.id;foe.par=4;foe.tgh=8;foe.size=0;foe.card={r:'A',s:0};
  D.S.rooms=[room];let foe2=D.cp(foe);foe2.id='E2';foe2.name='Цель 2';D.S.gm.combat=[hero,foe,foe2];room.battleRound.current=D.gmGroupKey(hero);D.fixWire.setup('host',room);D.save();
 },room);
 const drain=p=>p.evaluate(()=>SW.fixWire.drain()),deliver=(p,packets)=>p.evaluate(x=>x.forEach(m=>SW.fixWire.receive(m)),packets),
 presence=async()=>{await g.evaluate(()=>SW.fixWire.presence());await g.waitForTimeout(70);return (await drain(g)).filter(m=>['presence','heroPart'].includes(m.t));},
 tx=()=>g.evaluate(()=>SW.fixWire.tx()),
 state=()=>h.evaluate(()=>{let r=SW.S.rooms[0],e=SW.S.gm.combat.find(x=>x.id==='E');return {p:r.players[0],receipts:r.battleReceipts||[],rows:r.battleDamageRequests||[],wo:e.wo,sh:e.sh,q:r.battleRound};}),
 view=async()=>{let data=await h.evaluate(()=>SW.netBattleSnapshot(SW.S.rooms[0],'player'));await g.evaluate(x=>SW.fixWire.view(x),data);return data;},
 snapshot=async()=>{let p=await presence();await deliver(h,p);let a=(await drain(h)).filter(m=>m.t==='heroAck');await deliver(g,a);return a;};


 await snapshot();let b=await view();check('actual host validates guest revision',(await h.evaluate(()=>SW.fixWire.ready()))===true&&b.canDamage);
 async function cast(id,mode){await g.evaluate(()=>{SW.ui.tab='cmb';SW.act.open('wirehero');});const ability=g.locator('[data-a="quickcast"][data-id="'+id+'"]:visible');const dock=g.locator('[data-dock-btn="combat-powers"]:visible');if(!await ability.count()&&await dock.count())await dock.first().click();if(!await ability.count())await g.locator('summary:visible').filter({hasText:'Изученные силы'}).first().click();await ability.first().click();await g.locator('#cp-roll').fill('8');await g.locator('#cp-final').check();if(mode){await g.locator('#cp-special-mode239').selectOption(mode);await g.locator('#cp-special-injury239').check();}await g.locator('#cp-self').uncheck();await g.locator('[data-a="castapply"][data-id="'+id+'"]').click();}
 await cast('greaterHealing','injury');await g.locator('#md label').filter({hasText:'Цель 1'}).locator('[data-net-target]').check();await g.locator('[data-a="netpowerapply"]').click();
 let saved=await g.evaluate(()=>({pp:SW.get('wirehero').res.pp,actions:SW.get('wirehero').combat.actions,payload:SW.S.netAttackOutbox[0]?.payload}));check('actual new guest injury mode costs twenty PP and one action',saved.pp===10&&saved.actions===1&&saved.payload?.plan236?.cost===20&&saved.payload.plan236.variant==='special239:injury:1');
 let original=(await drain(g)).find(m=>m.t==='battleCmd'&&JSON.parse(m.text).id===saved.payload.id);check('payload emitted',!!original);
 let bad={...saved.payload,id:'bad-injury',at:Date.now(),plan236:{...saved.payload.plan236,cost:10}};await deliver(h,[{...original,text:JSON.stringify(bad)}]);let result=await state();check('master rejects forged special cost',result.receipts.some(x=>x.id==='bad-injury'&&x.result==='denied')&&result.rows.length===0);
 await deliver(h,[original,original]);result=await state();check('master creates one manual injury adjudication, not wound healing',result.receipts.filter(x=>x.id===saved.payload.id&&x.result==='queued').length===1&&result.rows.length===1&&result.rows[0].powerKind==='manual'&&result.rows[0].note.includes('20 ОС'));
 await deliver(g,(await drain(h)).filter(m=>m.t==='battleAck'));check('guest receives receipt',await g.evaluate(()=>SW.S.netAttackOutbox.length===0));
 await snapshot();await view();await cast('smite');for(const [i,name] of ['Цель 1','Цель 2'].entries()){await g.locator('#md label').filter({hasText:name}).locator('[data-net-target]').check();await g.locator('#net-power-note236-'+i).fill('Оружие '+i);}
 await g.locator('[data-a="netpowerapply"]').click();saved=await g.evaluate(()=>({pp:SW.get('wirehero').res.pp,actions:SW.get('wirehero').combat.actions,payload:SW.S.netAttackOutbox[0]?.payload}));check('guest two weapon targets cost four more PP and one action',saved.pp===6&&saved.actions===2&&saved.payload?.plan236?.cost===4);
 original=(await drain(g)).find(m=>m.t==='battleCmd'&&JSON.parse(m.text).id===saved.payload.id);check('second payload emitted',!!original);
 bad={...saved.payload,id:'bad-weapon',at:Date.now(),targets:saved.payload.targets.map((x,i)=>i===0?{id:x.id,damage:x.damage,ap:x.ap}:x)};await deliver(h,[{...original,text:JSON.stringify(bad)}]);result=await state();check('master rejects missing per-target weapon',result.receipts.some(x=>x.id==='bad-weapon'&&x.result==='denied')&&result.rows.length===1);
 await deliver(h,[original,original]);result=await state();check('master queues exactly two distinct weapons and one receipt',result.receipts.filter(x=>x.id===saved.payload.id&&x.result==='queued').length===1&&result.rows.filter(x=>x.powerId==='smite'&&x.powerKind==='manual').length===2);
 check('zero uncaught errors',errors.length===0);console.log(passed+' b239 controlled wire checks passed');
 }finally{if(browser)await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
