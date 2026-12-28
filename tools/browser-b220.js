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
 let r={code:'CAMP218A',roomId:'roomcamp',masterDid:'master',master:'Мастер',masterBuild:'220',name:'Тест лагеря',rulesRev:1,rulesHave:1,rulesData:{rules:D.cp(D.S.rules),states:{},sig:D.rulesSig()},roster:[],allowMaster:true};
 c.rulesSig=r.rulesData.sig;D.bindCampaignHero(c,r);D.touch(c);D.act.open(c.id);D.fixWire.setup('guest',r);return r;});
 await h.evaluate(r=>{let D=SW,c=D.norm(D.mk());c.id='campnpc';c.name='NPC';c.locked=true;c.ge=[{uid:'npcitem',id:'dagger',qty:2,slot:''}];c.hostCampaign={roomId:r.roomId,role:'npc'};D.S.chars=[c];let f=D.gmMake(c.name,'','',true,c.id),room={id:r.roomId,code:r.code,name:r.name,rulesData:r.rulesData,players:[{did:'player',heroId:'campguest',heroName:'Игрок',name:'Игрок',build:'220',heroRights:{gear:true}}],npcs:[{id:'npc218',heroId:c.id,heroMode:'link',fighter:f}]};D.S.rooms=[room];D.partyInit(room);D.fixWire.setup('host',room);D.ui.tab='camp';D.touch(c);D.act.open(c.id);},room);
 const drain=p=>p.evaluate(()=>SW.fixWire.drain()),deliver=(p,packets)=>p.evaluate(x=>x.forEach(m=>SW.fixWire.receive(m)),packets),
 send=async(a,b)=>{await a.waitForTimeout(100);let packets=(await drain(a)).filter(m=>m.t==='partyPart');if(packets.length){await deliver(b,packets.slice().reverse().concat(packets));await b.waitForTimeout(80);}return packets.length;},poll=async()=>{await g.evaluate(()=>SW.partyTick(true));await send(g,h);return await send(h,g);},
 state=()=>h.evaluate(()=>SW.S.rooms[0].party);

 await poll();
 check('empty NPC and guest show no fictitious presence or exit',await h.locator('.camp-current215 h3').textContent()==='В походе'&&await g.locator('.camp-current215 h3').textContent()==='В походе'&&await h.locator('[data-a="campExit"]').count()===0&&await g.locator('[data-a="campExit"]').count()===0&&!((await h.locator('.camp-current215').textContent()).includes('Присутствуют:')));
 await g.locator('.camp-create215>summary').click();await g.locator('#camp-name').fill('Лагерь игрока');await g.locator('[data-a="campMake"]').click();await poll();let loc=(await state()).locations.find(x=>x.name==='Лагерь игрока');
 check('NPC updates without forced render immediately after guest wire command',!!loc&&await h.locator('[data-a="campEnter218"][data-id="'+loc.id+'"]').count()===1);
 await h.locator('[data-a="campEnter218"][data-id="'+loc.id+'"]').click();await send(h,g);
 check('NPC entrance pushed to guest without get',await g.locator('.camp-context215').textContent().then(t=>t.includes('Присутствуют: 2')&&t.includes('NPC')&&t.includes('Игрок')));
 check('NPC and guest agree on site and names',await h.locator('.camp-current215 h3').textContent()===await g.locator('.camp-current215 h3').textContent()&&await h.locator('.camp-context215').textContent().then(t=>t.includes('Присутствуют: 2')&&t.includes('NPC')&&t.includes('Игрок')));
 check('active camp has no duplicate create form',await h.locator('.camp-create215').count()===0&&await g.locator('.camp-create215').count()===0);
 await g.locator('[data-a="campExit"]').click();await poll();check('guest field and NPC alone consistent',await g.locator('.camp-current215 h3').textContent()==='В походе'&&await h.locator('.camp-context215').textContent().then(t=>t.includes('Присутствуют: 1')&&!t.includes('Игрок')));
 await h.locator('[data-a="campExit"]').click();await send(h,g);check('explicit last exit removes empty camp on both',!(await state()).locations.some(x=>x.id===loc.id&&x.status==='active')&&await g.locator('[data-a="campEnter218"][data-id="'+loc.id+'"]').count()===0);
 await h.locator('.camp-create215>summary').click();await h.locator('#camp-name').fill('Лагерь NPC');await h.locator('[data-a="campMake"]').click();await send(h,g);let npcLoc=(await state()).locations.find(x=>x.name==='Лагерь NPC');check('NPC creation pushed to guest without get',!!npcLoc&&await g.locator('[data-a="campEnter218"][data-id="'+npcLoc.id+'"]').count()===1);
 await g.locator('[data-a="campEnter218"][data-id="'+npcLoc.id+'"]').click();await poll();check('guest enters NPC camp independently',await g.locator('.camp-current215 h3').textContent()==='Лагерь NPC'&&await h.locator('.camp-context215').textContent().then(t=>t.includes('Присутствуют: 2')));
 await g.locator('[data-a="campExit"]').click();await poll();
 await g.locator('.camp-create215>summary').click();await g.locator('#camp-name').fill('Таверна игрока');await g.locator('#camp-permanent').check();await g.locator('[data-a="campMake"]').click();await poll();let perm=(await state()).locations.find(x=>x.name==='Таверна игрока');check('modern player creates permanent place',!!perm&&perm.permanent);
 await g.locator('[data-a="campExit"]').click();await poll();check('permanent place persists and separate list',await g.locator('.party-panel').filter({hasText:'Известные постоянные места'}).filter({hasText:'Таверна игрока'}).count()>0);
 let concealed=await h.evaluate(()=>{let D=SW,r=D.S.rooms[0],spec={type:'inn',name:'Тайная таверна',permanent:true,night:0,food:0,supplies:'own',sleep:'',healing:'',services:''};D.partyTest.hostCommand(r,'@master',{id:D.uid(),type:'campMake',expected:r.party.rev,spec,hidden:true});return r.party.locations.at(-1).id;});await send(h,g);
 check('hidden location never appears on guest or NPC',await g.locator('[data-a="campEnter218"][data-id="'+concealed+'"]').count()===0&&await h.locator('[data-a="campEnter218"][data-id="'+concealed+'"]').count()===0);
 await h.evaluate(id=>{let D=SW,r=D.S.rooms[0];D.partyTest.hostCommand(r,'@master',{id:D.uid(),type:'campKnowledge220',expected:r.party.rev,site:id,hidden:true,heroes:[{did:'player',hero:'campguest'}]});},concealed);await send(h,g);
 check('knowledge explicitly granted only to selected hero',await g.locator('[data-a="campEnter218"][data-id="'+concealed+'"]').count()===1&&await h.locator('[data-a="campEnter218"][data-id="'+concealed+'"]').count()===0);
 await g.locator('[data-a="campEnter218"][data-id="'+concealed+'"]').click();await poll();await g.reload();await g.waitForFunction(()=>window.SW&&SW.fixWire&&SW.partyTest&&SW.partyTick&&SW.get('campguest'));await g.evaluate(r=>{let D=SW;D.fixWire.setup('guest',r);D.act.open('campguest');D.ui.tab='camp';D.render(true);},room);await poll();await g.evaluate(()=>{SW.ui.tab='camp';SW.render(true);});
 check('F5 restores correct private place and presence',await g.locator('.camp-current215 h3').textContent()==='Тайная таверна'&&await g.locator('.camp-context215').textContent().then(t=>t.includes('Присутствуют: 1')));
 check('no page errors',errors.length===0);console.log(passed+' b220 controlled browser wire checks passed');
 }finally{if(browser)await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
