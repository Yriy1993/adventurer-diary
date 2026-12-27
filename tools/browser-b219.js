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
 let D=SW,c=D.norm(D.mk());c.id='summoner';c.name='Игрок-призыватель';c.locked=true;c.res.pp=30;c.pw=[{id:'summonAlly'}];D.S.chars=[c];D.ui.id=c.id;D.ui.v='editor';D.ui.tab='cmb';
 let r={code:'SUM217AA',roomId:'summonRoom',masterDid:'master',master:'Мастер',masterBuild:'217',name:'Тест',rulesRev:1,rulesHave:1,rulesData:{rules:D.cp(D.S.rules),states:{},sig:D.rulesSig()},roster:[],allowMaster:true};
 c.rulesSig=r.rulesData.sig;D.bindCampaignHero(c,r);D.touch(c);D.act.open(c.id);D.fixWire.setup('guest',r);return r;});
 await h.evaluate(r=>{let D=SW,room={id:r.roomId,code:r.code,name:r.name,battleVisible:true,players:[{did:'player',heroId:'summoner',heroName:'Игрок-призыватель',name:'Игрок',build:'217'},{did:'other',heroId:'otherHero',heroName:'Другой',build:'217'}],npcs:[]};D.S.rooms=[room,{id:'otherRoom',name:'Другая кампания',players:[],npcs:[]}];D.partyInit(room);D.fixWire.setup('host',room);D.save();},room);
 const drain=p=>p.evaluate(()=>SW.fixWire.drain()),deliver=(p,packets)=>p.evaluate(x=>x.forEach(m=>SW.fixWire.receive(m)),packets),
 presence=async()=>{await g.evaluate(()=>SW.fixWire.presence());await g.waitForTimeout(70);return (await drain(g)).filter(m=>['presence','heroPart'].includes(m.t));},
 view=async()=>{let data=await h.evaluate(()=>SW.netBattleSnapshot(SW.S.rooms[0],'player'));await g.evaluate(x=>SW.fixWire.view(x),data);return data;},
 snapshot=async()=>{let p=await presence();await deliver(h,p);let a=(await drain(h)).filter(m=>m.t==='heroAck');await deliver(g,a);return p;};
 await snapshot();await view();
 await g.evaluate(()=>SW.act.summonDo('summonAlly','bodyguard',{outcome:'success'}));
 let first=await g.evaluate(()=>SW.cur().summoned[0]?.id);check('prebattle guest canonical summon created and PP spent once',!!first&&await g.evaluate(()=>SW.cur().res.pp===30-(SW.pwr('summonAlly').ppN||3)));
 let packets=await snapshot(),vv=await view();check('prebattle roster visible no combat card',vv.allies.length===1&&!vv.allies[0].live&&vv.order.length===0);await deliver(h,packets);check('duplicate wire snapshot no second roster row',await h.evaluate(()=>SW.S.rooms[0].npcs.length===1&&SW.S.gm.combat.length===0));
 await h.evaluate(()=>{let r=SW.S.rooms[0];SW.netBattleAddParticipant(r,'player');SW.save();});vv=await view();check('owner enters order with preexisting summon, no card',vv.allies[0].live&&vv.order.length===2&&vv.order.every(e=>!e.card));
 let ids=await h.evaluate(()=>{let D=SW,r=D.S.rooms[0],owner=D.S.gm.combat.find(e=>e.netRef);D.gmSetCard(owner,{r:D.CARDS[12],s:0});r.battleRound={number:1,rev:1,phase:'active',current:D.gmGroupKey(owner),held:[],done:[],memberDone:[]};D.save();return D.S.gm.combat.map(e=>e.id);});vv=await view();check('existing summon shares owner card via existing group',vv.order.every(e=>e.cardValue?.r===vv.order[0].cardValue.r&&e.active));
 await g.evaluate(()=>{let c=SW.cur();c.combat.active=true;SW.act.summonDo('summonAlly','bodyguard',{outcome:'success'});});await snapshot();vv=await view();check('second identical summon immediately eligible on caster card mid-round',vv.allies.length===2&&vv.order.length===3&&vv.order.every(e=>!e.waitingNext&&e.active));
 check('other participant receives no owned summon details',await h.evaluate(()=>SW.netBattleSnapshot(SW.S.rooms[0],'other').allies.length===0&&SW.S.rooms[1].npcs.length===0));
 await h.evaluate(()=>{let r=SW.S.rooms[0];r.battleRound.phase='finished';SW.netRoundNext();});vv=await view();check('next round retains both summons and clears wait flags/cards',vv.allies.length===2&&vv.order.every(e=>!e.waitingNext&&!e.card));
 await h.evaluate(()=>{let D=SW;D.act.netdeckvirtual();D.netRoundDeal();});vv=await view();check('virtual draw shares one group/card for both summons',vv.order.length===3&&vv.order.every(e=>e.cardValue&&JSON.stringify(e.cardValue)===JSON.stringify(vv.order[0].cardValue))&&await h.evaluate(()=>SW.S.rooms[0].initiative&&Object.keys(SW.S.rooms[0].initiative.hands||{}).length===1));
 await h.evaluate(()=>{let D=SW,r=D.S.rooms[0];r.battleRound.phase='active';r.battleRound.current=D.gmGroupKey(D.S.gm.combat.find(e=>e.netRef));});
 let ids2=await h.evaluate(()=>SW.S.gm.combat.map(e=>e.id));await h.reload();await h.waitForFunction(()=>window.SW&&SW.fixWire&&SW.S.rooms.length===2);await h.evaluate(()=>{SW.fixWire.setup('host',SW.S.rooms[0]);SW.save();});check('host F5 preserves exact fighter IDs',await h.evaluate(ids=>JSON.stringify(SW.S.gm.combat.map(e=>e.id))===JSON.stringify(ids),ids2));
 await view();await g.evaluate(id=>SW.act.summondel(id),first);await snapshot();vv=await view();check('release removes only one matching companion',vv.allies.length===1&&vv.order.length===2&&!vv.allies.some(a=>a.summonId===first));
 // Master NPC uses actual canonical summon path, independent of guest.
 await h.evaluate(()=>{let D=SW,r=D.S.rooms[0],c=D.norm(D.mk());c.id='NPC217';c.name='Мастерский NPC';c.locked=true;c.res.pp=20;c.pw=[{id:'summonAlly'}];c.hostCampaign={roomId:r.id,role:'npc'};D.S.chars=[c];let f=D.gmMake(c.name,'','',true,c.id);r.npcs.push({id:'npc217',fighter:f,heroId:c.id,heroMode:'link'});D.ui.id=c.id;D.ui.v='editor';D.ui.tab='cmb';D.touch(c);D.act.open(c.id);D.act.summonDo('summonAlly','bodyguard',{outcome:'success'});});
 check('NPC has roster summon outside initiative',await h.evaluate(()=>{let r=SW.S.rooms[0],c=SW.get('NPC217');return c.summoned.length===1&&r.npcs.some(n=>n.summon?.localHero===c.id)&&!SW.S.gm.combat.some(e=>e.summonerHero217===c.id);}));
 await h.evaluate(()=>{let D=SW,r=D.S.rooms[0],owner=D.S.gm.combat.find(e=>e.netRef);r.battleRound.phase='active';r.battleRound.current=D.gmGroupKey(owner);D.act.netnpcadd('npc217',{dataset:{room:'summonRoom'}});});check('NPC companion enters current battle immediately',await h.evaluate(()=>{let e=SW.S.gm.combat.find(e=>e.summonerHero217==='NPC217');return !!e&&e.waitRound===SW.S.rooms[0].battleRound.number&&!SW.netRoundActive(e);}));
 await h.evaluate(()=>{let D=SW,c=D.get('NPC217'),e=D.S.gm.combat.find(e=>e.summonerHero217===c.id);e.wo=1;D.save();});check('NPC combat wounds synchronized back to same summon',await h.evaluate(()=>SW.get('NPC217').summoned[0].wounds===1));
 await h.evaluate(()=>{let D=SW,c=D.get('NPC217');c.summoned[0].remain=1;D.summonTick217(c,true);D.touch(c);});check('canonical expiry removes NPC entry not guest or caster',await h.evaluate(()=>!SW.get('NPC217').summoned.length&&!SW.S.gm.combat.some(e=>e.summonerHero217==='NPC217')&&SW.S.gm.combat.some(e=>e.npcRef?.npcId==='npc217')&&SW.S.rooms[0].npcs.some(n=>n.ownerDid==='player')));

 // Mixed roster: real full NPC, summons, guest, ordinary assigned ally, enemy.
 await h.evaluate(()=>{let D=SW,r=D.S.rooms[0],npc=D.S.gm.combat.find(e=>e.npcRef?.npcId==='npc217');r.battleRound.phase='finished';D.netRoundNext();delete r.initiative;D.S.gm.combat.forEach(e=>e.card=null);let c=D.get('NPC217');D.ui.id=c.id;D.act.open(c.id);D.act.summonDo('summonAlly','bodyguard',{outcome:'success'});let f=D.gmMake('Кабаныч','','bodyguard',false);f.side='hero';r.npcs.push({id:'normal219',fighter:f,ownerDid:'player',ownerHeroId:'summoner',ownerToken:'token'});D.act.netnpcadd('normal219',{dataset:{room:r.id}});D.gmAdd('Матёрый волк','','',false,'');D.save();D.ui.v='gm';D.ui.gmTab='combat';D.render(true);});
 await h.evaluate(()=>SW.act.netdeckvirtual());let npcId=await h.evaluate(()=>SW.S.gm.combat.find(e=>e.npcRef?.npcId==='npc217').id);
 await h.locator('[data-gcard="'+npcId+'"] [data-a="gcard"]').first().click();
 check('NPC virtual card explicitly offers confirmation',await h.locator('[data-gcard="'+npcId+'"] [data-a="gcard"]').first().textContent().then(t=>t.includes('Подтвердить')));
 await h.locator('[data-gcard="'+npcId+'"] [data-a="gcard"]').first().click();
 await h.evaluate(()=>SW.netRoundDeal());
 check('mixed roster shares cards and confirms all distinct groups',await h.evaluate(()=>{let D=SW,r=D.S.rooms[0];return D.S.gm.combat.length>=6&&r.initiative.hands.length===3&&r.initiative.hands.every(h=>h.confirmed)&&D.S.gm.combat.every(e=>e.card);}));
 await h.locator('[data-a="gnext"]').first().click();
 check('mixed roster round starts through actual GM action',await h.evaluate(()=>SW.S.rooms[0].battleRound.phase==='active'));
 check('summons adjacent to NPC and guest owner in published order',await h.evaluate(()=>{let D=SW,r=D.S.rooms[0],rows=D.netBattleSnapshot(r,'player').order;return D.S.gm.combat.filter(e=>e.summonRef).every(e=>{let owner=D.summonOwner219(e);return owner&&rows.findIndex(x=>x.id===e.id)===rows.findIndex(x=>x.id===owner.id)+1;});}));
 await h.evaluate(()=>{let D=SW,r=D.S.rooms[0],q=r.battleRound,owner=D.S.gm.combat.find(e=>e.netRef),k=D.gmGroupKey(owner);q.current=k;q.phase='active';q.held=[];q.jokers=[];q.done=[];q.memberDone=[];while(q.current===k&&q.phase==='active')D.netRoundNext();});
 let done=await h.evaluate(()=>{let D=SW,r=D.S.rooms[0],q=r.battleRound,owner=D.S.gm.combat.find(e=>e.netRef);return {ids:D.S.gm.combat.filter(e=>D.gmSameTurn(e,owner)).map(e=>e.id),serial:owner.netTurnSerial,phase:q.phase};});
 check('guest group completes while other groups remain',done.phase==='active');
 await g.evaluate(()=>{let D=SW,c=D.cur(),copy=D.cp(c.summoned[0]);copy.id=D.uid();c.summoned.push(copy);D.touch(c);});await snapshot();
 check('new summon after caster acted reopens only itself; no repeat turn',await h.evaluate(x=>{let D=SW,r=D.S.rooms[0],owner=D.S.gm.combat.find(e=>e.netRef),group=D.S.gm.combat.filter(e=>D.gmSameTurn(e,owner));return owner.netTurnSerial===x.serial&&x.ids.every(id=>D.netRoundDone(group.find(e=>e.id===id)))&&group.some(e=>!x.ids.includes(e.id)&&!D.netRoundDone(e));},done));
 check('no page errors',errors.length===0);console.log(passed+' b219 controlled checks passed');
 }finally{if(browser)await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
