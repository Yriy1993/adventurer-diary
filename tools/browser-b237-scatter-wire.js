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
  c.rulesSig=rule.sig;D.bindCampaignHero(c,r);D.combatBegin(c,true);c.res.card={j:true};c.res.wo=1;c.res.fa=1;c.cmb.atks=3;c.cmb.arm1.type='ranged';c.cmb.arm1.mods={cover:-1,range:-2};c.ge=[{uid:'laser',id:'laserPistol',slot:'hand1',qty:1,mag:24,magMax:24}];c.cmb.handMode='one';c.ed=[{id:'ab_magic',count:1}];c.pw=[{id:'blast'}];c.sk.spellcasting=8;c.res.pp=10;D.syncActionBudget(c,true);D.touch(c);D.act.open(c.id);D.fixWire.setup('guest',r);return r;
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
 await g.evaluate(()=>{SW.ui.tab='cmb';SW.act.open('wirehero');});
 const dock=g.locator('[data-dock-btn="combat-powers"]:visible');if(await dock.count())await dock.first().click();
 const ability=g.locator('[data-a="quickcast"][data-id="blast"]:visible');if(!await ability.count())await g.locator('summary:visible').filter({hasText:'Изученные силы'}).first().click();
 await ability.first().click();await g.locator('#cp-roll').fill('2');await g.locator('#cp-final').check();await g.locator('[data-a="castapply"][data-id="blast"]').click();
 for(const name of ['Цель 1','Цель 2']){const row=g.locator('#md .net-campaign-card').filter({hasText:name});await row.locator('[data-net-target]').check();await row.locator('[id^="net-hit-"]').fill('8');}
 await g.locator('#net-blast-mode').selectOption('large');await g.locator('#net-power-final').check();await g.locator('[data-a="netpowerapply"]').click();check('unconfirmed scatter spends nothing',await g.evaluate(()=>SW.get('wirehero').res.pp===10&&SW.get('wirehero').combat.actions===0));
 await g.locator('#net-scatter237').check();await g.locator('[data-a="netpowerapply"]').click();
 let saved=await g.evaluate(()=>({pp:SW.get('wirehero').res.pp,actions:SW.get('wirehero').combat.actions,payload:SW.S.netAttackOutbox[0]?.payload}));check('scatter carries actual failed roll, costs four PP and one action',saved.pp===6&&saved.actions===1&&saved.payload.scatter237===true&&saved.payload.roll===2&&saved.payload.targets.length===2);
 const original=(await drain(g)).find(m=>m.t==='battleCmd'&&JSON.parse(m.text).id===saved.payload.id);check('payload emitted',!!original);
 let bad={...saved.payload,id:'bad-scatter',at:Date.now()};delete bad.scatter237;await deliver(h,[{...original,text:JSON.stringify(bad)}]);let result=await state();check('unmarked failed roll refused at master',result.receipts.some(x=>x.id==='bad-scatter'&&x.result==='denied')&&result.rows.length===0);
 await deliver(h,[original,original]);result=await state();check('master accepts confirmed scatter only once, both targets retain failed casting roll',result.receipts.filter(x=>x.id===saved.payload.id&&x.result==='applied').length===1&&result.rows.filter(x=>x.powerId==='blast'&&x.roll===2&&x.scatter237===true).length===2);
 await deliver(g,(await drain(h)).filter(m=>m.t==='battleAck'));check('guest receives receipt',await g.evaluate(()=>SW.S.netAttackOutbox.length===0));
 check('no browser errors',errors.length===0);console.log(passed+' b237 scatter checks passed');
 }finally{if(browser)await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
