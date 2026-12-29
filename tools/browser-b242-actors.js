'use strict';
// Browser-to-browser controlled delivery, summons. Only the encrypted transport is replaced;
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
 let D=SW,c=D.norm(D.mk());c.id='summoner';c.name='Игрок-призыватель';c.locked=true;c.res.pp=30;c.xp=20;c.ed=[{id:'ab_magic',count:1}];c.sk.spellcasting=8;c.pw=[{id:'summonAlly'}];D.S.chars=[c];D.ui.id=c.id;D.ui.v='editor';D.ui.tab='cmb';
 let r={code:'SUM217AA',roomId:'summonRoom',masterDid:'master',master:'Мастер',masterBuild:String(SW_BUILD),name:'Тест',rulesRev:1,rulesHave:1,rulesData:{rules:D.cp(D.S.rules),states:{},sig:D.rulesSig()},roster:[],allowMaster:true};
 c.rulesSig=r.rulesData.sig;D.bindCampaignHero(c,r);D.touch(c);D.act.open(c.id);D.fixWire.setup('guest',r);return r;});
 await h.evaluate(r=>{let D=SW,room={id:r.roomId,code:r.code,name:r.name,battleVisible:true,battleEpoch:'actors242',battleDamageMode:'auto',players:[{did:'player',heroId:'summoner',heroName:'Игрок-призыватель',name:'Игрок',build:String(SW_BUILD)},{did:'other',heroId:'otherHero',heroName:'Другой',build:String(SW_BUILD)}],npcs:[]};D.S.rooms=[room,{id:'otherRoom',name:'Другая кампания',players:[],npcs:[]}];D.partyInit(room);D.fixWire.setup('host',room);D.save();},room);
 const drain=p=>p.evaluate(()=>SW.fixWire.drain()),deliver=(p,packets)=>p.evaluate(x=>x.forEach(m=>SW.fixWire.receive(m)),packets),
 presence=async()=>{await g.evaluate(()=>SW.fixWire.presence());await g.waitForTimeout(70);return (await drain(g)).filter(m=>['presence','heroPart'].includes(m.t));},
 view=async()=>{let data=await h.evaluate(()=>SW.netBattleSnapshot(SW.S.rooms[0],'player'));await g.evaluate(x=>SW.fixWire.view(x),data);return data;},
 snapshot=async()=>{let p=await presence();await deliver(h,p);let a=(await drain(h)).filter(m=>m.t==='heroAck');await deliver(g,a);return p;};

 await snapshot();await view();
 await g.evaluate(()=>SW.act.summonDo('summonAlly','bodyguard',{outcome:'success'}));await snapshot();
 check('PC summons canonical companion with no independent card',await h.evaluate(()=>SW.S.rooms[0].npcs.length===1&&SW.S.gm.combat.length===0));
 const ids=await h.evaluate(()=>{let D=SW,r=D.S.rooms[0];D.netBattleAddParticipant(r,'player');let owner=D.S.gm.combat.find(e=>e.netRef),ally=D.S.gm.combat.find(e=>e.summonRef),foe=D.gmMake('Враг-мастер','','bodyguard',true);foe.side='foe';r.npcs.push({id:'foe242',fighter:foe});D.act.netnpcadd('foe242',{dataset:{room:r.id}});let enemy=D.S.gm.combat.find(e=>e.npcRef?.npcId==='foe242');D.gmSetCard(owner,{r:'Т',s:0});enemy.card={r:'2',s:0};r.battleRound={number:1,rev:1,phase:'active',current:D.gmGroupKey(owner),held:[],done:[],memberDone:[]};D.save();return {owner:owner.id,ally:ally.id,enemy:enemy.id};});
 await snapshot();let v=await view(),a=v.allies[0];check('guest summoned companion must wait until caster completes',v.order.find(e=>e.id===ids.ally).summonerPending===true&&v.order.find(e=>e.id===ids.ally).cardValue.r===v.order.find(e=>e.id===ids.owner).cardValue.r);
 await g.evaluate(()=>{SW.ui.tab='cmb';SW.act.open('summoner');SW.render(true);});let finish=g.locator('[data-a="netguestturn"][data-action="finish"][data-id="'+ids.owner+'"]:visible');if(!await finish.count())await g.evaluate(id=>SW.act.netguestturn(id,{dataset:{code:'SUM217AA',action:'finish'}}),ids.owner);else await finish.first().click();
 await g.waitForTimeout(100);let packets=(await drain(g)).filter(m=>m.t==='battleCmd');check('caster finish emits command',packets.length>0);await deliver(h,packets);await deliver(g,(await drain(h)).filter(m=>m.t==='battleAck'));await snapshot();v=await view();check('caster done separately, summon becomes available',v.order.find(e=>e.id===ids.owner).completed&&!v.order.find(e=>e.id===ids.ally).summonerPending);
 await g.evaluate(()=>{SW.ui.tab='cmb';SW.act.open('summoner');SW.render(true);});let order=g.locator('[data-a="netbattleopen"]:visible');if(!await order.count()){let dock=g.locator('[data-dock-btn="combat-allies"]:visible');if(await dock.count())await dock.first().click();}await order.first().click();check('guest campaign link visible outside folded roster',await g.locator('[data-a="campaignGuestOpen"]:visible').count()>0);check('guest order displays authoritative battle location',await g.locator('body').innerText().then(s=>s.includes('Место боя: В пути')));await g.evaluate(()=>{SW.ui.tab='cmb';SW.act.open('summoner');SW.render(true);});let alliesLink=g.locator('[data-a="netallyopen"]:visible,[data-a="summonManage243"]:visible');if(!await alliesLink.count()){let dock=g.locator('[data-dock-btn="combat-allies"]:visible');if(await dock.count())await dock.first().click();}await alliesLink.first().click();check('PC opens actual allies modal from combat sheet',await g.locator('#net-my-allies').isVisible());let attack=g.locator('[data-a="netallyattack"][data-id="'+a.id+'"]');if(!await attack.isVisible())await g.locator('.ghead:visible').first().click();await attack.first().click();
 check('guest summon melee does not offer range penalty',await g.locator('#ally-range').count()===0&&await g.locator('#ally-cover').count()===1&&await g.locator('#ally-light').count()===1);
 await g.locator('#ally-target').selectOption(ids.enemy);await g.locator('#ally-hit').fill('12');await g.locator('#ally-damage').fill('7');await g.locator('[data-a="netallyattackok"]').click();
 const attackCmd=(await drain(g)).find(m=>m.t==='battleCmd'&&JSON.parse(m.text).type==='attackBatch');assert.ok(attackCmd);await deliver(h,[attackCmd,attackCmd]);await deliver(g,(await drain(h)).filter(m=>m.t==='battleAck'));
 check('guest summon attack commits once using its own statblock and does not spend caster PP',await h.evaluate(id=>{let r=SW.S.rooms[0];return r.battleReceipts.filter(z=>z.id===id).length===1&&r.battleDamageRequests.filter(z=>z.attackId===id).length===1;},JSON.parse(attackCmd.text).id)&&await g.evaluate(()=>SW.get('summoner').res.pp===27));
 v=await view();await g.evaluate(()=>SW.act.netallyopen('SUM217AA'));let allyDone=g.locator('[data-a="netguestturn"]:not([data-action])[data-id="'+ids.ally+'"]:visible');if(!await allyDone.count())await g.locator('.ghead:visible').first().click();await allyDone.first().click();await g.waitForTimeout(100);await deliver(h,(await drain(g)).filter(m=>m.t==='battleCmd'));await deliver(g,(await drain(h)).filter(m=>m.t==='battleAck'));v=await view();check('guest summon separately finishes and next enemy turn opens',v.order.find(e=>e.id===ids.ally).completed&&v.order.find(e=>e.id===ids.enemy).active);
 // The actual GM enemy statblock attack goes through the same existing manual dice/conditions route.
 await h.evaluate(()=>SW.act.netgmopen());let foeAttack=h.locator('[data-a="netmasterattack224"][data-id="'+ids.enemy+'"]:visible');if(!await foeAttack.count())await h.locator('.gcard[data-gcard="'+ids.enemy+'"] .ghead').first().click();await foeAttack.first().click();
 check('master enemy melee uses physical roll, lighting and cover, no range',await h.locator('#master-attack-roll224').count()===1&&await h.locator('#master-attack-cover224').count()===1&&await h.locator('#master-attack-light224').count()===1&&await h.locator('#master-attack-range224').count()===0);
 await h.locator('#master-attack-target224').selectOption(ids.owner);await h.locator('#master-attack-roll224').fill('12');await h.locator('#master-attack-dmg224').fill('8');await h.locator('[data-a="netmasterattackapply224"]').click();
 check('master enemy emits one damage request without fictitious PP or skill',await h.evaluate(id=>SW.S.rooms[0].battleDamageRequests.filter(z=>z.heroId===id).length===1,ids.enemy));
 check('zero uncaught errors',errors.length===0);console.log(passed+' b242 actor checks passed');
 }finally{if(browser)await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
