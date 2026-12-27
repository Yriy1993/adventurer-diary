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
 const room=await g.evaluate(()=>{let D=SW,c=D.norm(D.mk());c.id='clockwire';c.name='Контроль';c.locked=true;c.res.pp=10;D.S.chars=[c];D.ui.id=c.id;D.ui.v='editor';D.ui.tab='camp';
 let rule={rules:D.cp(D.S.rules),states:{},sig:D.rulesSig()},r={code:'TIME210A',roomId:'roomtime',masterDid:'master',master:'Мастер',masterBuild:'210',name:'Тест часов',rulesRev:1,rulesHave:1,rulesData:rule,roster:[],allowMaster:true};
 c.rulesSig=rule.sig;D.bindCampaignHero(c,r);D.touch(c);D.act.open(c.id);D.fixWire.setup('guest',r);return r;});
 await h.evaluate(r=>{let D=SW,room={id:r.roomId,code:r.code,name:r.name,rulesData:r.rulesData,players:[{did:'player',heroId:'clockwire',heroName:'Контроль',name:'Контроль',build:'210',heroRights:{gear:true}}],npcs:[]};D.S.rooms=[room];D.partyInit(room);D.fixWire.setup('host',room);D.save();D.act.clockMasterOpen(room.id);},room);
 const drain=p=>p.evaluate(()=>SW.fixWire.drain()),deliver=(p,packets)=>p.evaluate(x=>x.forEach(m=>SW.fixWire.receive(m)),packets),
 send=async(a,b)=>{await a.waitForTimeout(100);let packets=(await drain(a)).filter(m=>m.t==='partyPart');if(packets.length){await deliver(b,packets.slice().reverse().concat(packets));await b.waitForTimeout(80);}return packets.length;},
 poll=async()=>{await g.evaluate(()=>SW.partyTick(true));await send(g,h);return await send(h,g);},
 state=()=>h.evaluate(()=>SW.S.rooms[0].party.clock);
 await h.locator('#gm-clock-day').fill('1');await h.locator('#gm-clock-time').fill('08:00');await h.locator('[data-a="clockInit"][data-master="1"]').click();
 await h.locator('#gm-clock-confirm').check();await h.locator('[data-a="clockPrefs"]').click();
 let views=await poll();check('real party fragments deliver new clock to independent guest',views>0&&await g.evaluate(()=>SW.clockTest.forHero(SW.cur())?.elapsed===0));
 await g.evaluate(()=>{let c=SW.cur();if(!c.pw.some(p=>p.id==='disguise'))c.pw.push({id:'disguise'});SW.touch(c);SW.render(true);});if(!await g.locator('summary').filter({hasText:'Отметить применённую за столом'}).isVisible())await g.locator('.camp-clock-details215>summary').click();await g.locator('summary').filter({hasText:'Отметить применённую за столом'}).click();await g.locator('#clock-track-power').selectOption('disguise');await g.locator('[data-a="clockTrack"]').click();
 await poll();check('actual guest timer report reaches master via party get',await h.evaluate(()=>SW.S.rooms[0].party.clockReports.some(x=>x.rows.some(e=>e.name==='Маска'&&e.ends===10))));
 await h.evaluate(()=>SW.act.clockMasterOpen('roomtime',{dataset:{back:'1'}}));await h.locator('[data-a="clockPreset216"][data-id="480"][data-master="1"]').click();await h.locator('[data-a="clockAdvanceAsk"][data-id=""]').click();check('actual master forecast names remote expiring effect',await h.locator('#md').textContent().then(x=>x.includes('Маска')));await h.locator('#md [data-a="mok"]').click();
 check('proposal does not advance clock', (await state()).elapsed===0&&!!(await state()).proposal);
 await poll();check('guest receives proposal and has vote button',await g.locator('[data-a="clockVote"][data-yes="1"]').count()===1);
 await g.locator('[data-a="clockVote"][data-yes="1"]').click();await send(g,h);await send(h,g);
 check('actual fragmented duplicated vote recorded once and no advance', (await state()).proposal.votes.length===1&&(await state()).proposal.votes[0].yes&&(await state()).elapsed===0);
 await h.evaluate(()=>SW.act.clockMasterOpen('roomtime',{dataset:{back:'1'}}));await h.locator('[data-a="clockCommit"]').click();
 check('explicit master commit advances exact 480 minutes', (await state()).elapsed===480&&(await state()).log.length===1);
 await g.reload();await g.waitForFunction(()=>window.SW&&SW.fixWire&&SW.clockTest&&SW.get('clockwire'));await g.evaluate(r=>{SW.fixWire.setup('guest',r);SW.ui.tab='camp';SW.act.open('clockwire');},room);
 check('guest before new view did not advance on F5',await g.evaluate(()=>SW.clockTest.forHero(SW.cur()).elapsed===0&&SW.cur().res.effects.length===1));
 await poll();await poll();check('new clock applies one expiry after F5 and duplicate packets, no PP spend',await g.evaluate(()=>SW.clockTest.forHero(SW.cur()).elapsed===480&&SW.cur().res.effects.length===0&&SW.cur().res.pp===10));
 await h.reload();await h.waitForFunction(()=>window.SW&&SW.fixWire&&SW.clockTest&&SW.S.rooms.length);await h.evaluate(()=>SW.fixWire.setup('host',SW.S.rooms[0]));check('master F5 persists exact one advancement', (await state()).elapsed===480&&(await state()).log.length===1);
 check('no page errors',errors.length===0);console.log(passed+' b210 controlled browser wire checks passed');
 }finally{if(browser)await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
