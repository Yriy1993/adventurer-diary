'use strict';
// Browser-to-browser controlled delivery. Only the encrypted transport is replaced;
// production hero fragment assembly, ACK, command transaction and GM handlers run.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),types={'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.svg':'image/svg+xml'};
let passed=0;function check(msg,v){assert.ok(v,msg);console.log('PASS '+msg);passed++;}
const hooks=`
  // Test instrumentation, only in the local test server's response.
  SW.fixWire={
    setup:function(role,room,guest){
      var self=role==='guest'?(guest||'player'):'master',peer=role==='guest'?'master':'player';
      window.wirePackets=[];window.wireConnected=true;
      onlSendOne=function(t,to,pl){window.wirePackets.push(Object.assign({t:t,to:to,from:self,ts:Date.now()},pl));return Promise.resolve(true);};
      deviceId=function(){return self;};onlConnected=function(){return window.wireConnected;};
      onlCampaignList=function(){return role==='guest'?[room]:[];};
      onlCampaignHostRoom=function(){return role==='host'?SW.S.rooms[0]:null;};
      SW.net.online.selfDid=deviceId;SW.net.online.partyConnected=onlConnected;st.room=room.id||room.roomId;st.peers={};st.peers[peer]={did:peer,name:peer,status:'open',transport:'mqtt',lastSeen:Date.now()};
      if(role==='host')st.peers.player2={did:'player2',name:'player2',status:'open',transport:'mqtt',lastSeen:Date.now()};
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



 const g=await page(),g2=await page(),h=await page();
 const room=await g.evaluate(()=>{let D=SW;return {code:'WRECK240',roomId:'roomwreck',masterDid:'master',master:'Мастер',masterBuild:String(SW_BUILD),name:'Тест остатков',rulesRev:1,rulesHave:1,rulesData:{rules:D.cp(D.S.rules),states:{},sig:D.rulesSig()},roster:[],allowMaster:true};});
 for(const [p,id,did] of [[g,'hero1','player'],[g2,'hero2','player2']])await p.evaluate(({r,id,did})=>{let D=SW,c=D.norm(D.mk());c.id=id;c.name=id;c.locked=true;c.rulesSig=r.rulesData.sig;D.S.chars=[c];D.bindCampaignHero(c,r);D.touch(c);D.ui.tab='camp';D.act.open(c.id);D.fixWire.setup('guest',r,did);},{r:room,id,did});
 await h.evaluate(r=>{let D=SW,c=D.norm(D.mk());c.id='npc240';c.name='NPC';c.locked=true;c.hostCampaign={roomId:r.roomId,role:'npc'};let first=D.partyTest.makeBundle('dagger',3);c.vehicles=[{id:'npc-car',name:'Одинаковое имя',vid:'motorcycle',ov:{load:100},crits:[],items:[{id:'dagger',uid:'npc-cargo',qty:3,bundle:first}]}];D.S.chars=[c];let f=D.gmMake(c.name,'','',true,c.id),room={id:r.roomId,code:r.code,name:r.name,rulesData:r.rulesData,players:['player','player2'].map((did,i)=>({did,heroId:'hero'+(i+1),heroName:'Герой '+i,name:did,lastSeen:Date.now(),build:String(SW_BUILD),heroRights:{gear:true}})),npcs:[{id:'npc240',heroId:c.id,heroMode:'link',fighter:f}]};D.S.rooms=[room];D.partyInit(room);D.fixWire.setup('host',room);D.save();D.ui.tab='camp';D.touch(c);D.act.open(c.id);
 const cmd=(type,props)=>D.partyTest.hostCommand(room,'@master',{id:D.uid(),expected:room.party.rev,type,...props});cmd('addVehicle',{vid:D.VEH.find(v=>v.load>0).id,name:'Одинаковое имя',pay:'free',price:0});let st=room.party.storages.find(s=>s.vehicle);st.items=[{id:'shared-cargo',bundle:D.partyTest.makeBundle('dagger',3)}];D.save();},room);
 const drain=p=>p.evaluate(()=>SW.fixWire.drain()),deliver=(p,packets)=>p.evaluate(x=>x.forEach(m=>SW.fixWire.receive(m)),packets),send=async(a,b,who)=>{await a.waitForTimeout(80);let packets=(await drain(a)).filter(m=>m.t==='partyPart'&&(!who||m.to===who));if(packets.length){await deliver(b,packets.slice().reverse().concat(packets));await b.waitForTimeout(50);}},push=async()=>{let ps=(await drain(h)).filter(m=>m.t==='partyPart');await deliver(g,ps.filter(m=>m.to==='player'));await deliver(g2,ps.filter(m=>m.to==='player2'));},poll=async()=>{await g.evaluate(()=>SW.partyTick(true));await g2.evaluate(()=>SW.partyTick(true));await send(g,h);await send(g2,h);await push();},state=()=>h.evaluate(()=>SW.S.rooms[0].party);
 const cmd=(type,props={},did='@master',hero='hero1')=>h.evaluate(({type,props,did,hero})=>{let D=SW,r=D.S.rooms[0];return D.partyTest.hostCommand(r,did,{id:D.uid(),expected:r.party.rev,hero,type,...props});},{type,props,did,hero});
 await h.evaluate(()=>SW.act.partyGarageOpen('roomwreck'));await h.locator('[data-a="wreckDestroyOpen240"][data-id="npc-car"]').click();await h.locator('#wreck-root-0').fill('2');await h.locator('[data-a="wreckDestroyApply240"]').click();await h.locator('#md [data-a="mok"]').click();
 let p=await state(),np=p.wrecks240[0];check('full NPC destruction commits atomically and preserves personal owner',np.owner.hero==='npc240'&&np.items[0].bundle.root.qty===2&&await h.evaluate(()=>SW.get('npc240').vehicles.length===0));
 // Group vehicle uses the same master UI but produces another canonical record.
 await h.evaluate(()=>SW.act.partyGarageOpen('roomwreck'));await h.locator('[data-a="wreckSharedDestroy240"]').click();await h.locator('[data-a="wreckDestroyApply240"]').click();await h.locator('#md [data-a="mok"]').click();
 p=await state();let w=p.wrecks240[1];check('same-named common and NPC wrecks distinct; no active shared vehicle',np.name===w.name&&np.id!==w.id&&!p.storages.some(s=>s.vehicle)&&w.items[0].bundle.root.qty===3);
 check('initial admission uses real current participants but starts unvisited',w.admitted.some(a=>a.did==='player2')&&w.people.length===0&&!w.pending);
 for(let i=0;i<5;i++)await poll();
 for(const pg of [g,g2]){await pg.evaluate(()=>{SW.ui.tab='camp';SW.ui.places240='wrecks';SW.render(true);});await pg.locator('[data-a="wreckEnter240"][data-id="'+w.id+'"]').click();for(let i=0;i<5;i++)await poll();}
 check('two independent guest profiles explicitly present',(await state()).wrecks240[1].people.length===2);
 check('one guest can explicitly leave while other stays',(await cmd('wreckExit240',{wreck:w.id},'player2','hero2')).ok&&(await state()).wrecks240[1].people.length===1);
 check('departed guest can explicitly return',(await cmd('wreckEnter240',{wreck:w.id},'player2','hero2')).ok&&(await state()).wrecks240[1].people.length===2);
 check('guest not admitted to personal loot cannot take it',!(await cmd('wreckTake240',{wreck:np.id,item:np.items[0].id,qty:1},'player')).ok);
 for(let i=0;i<5;i++)await poll();
 // Explicit master grant uses the same durable hold and exact actor, not a local clone.
 await h.evaluate(()=>{SW.ui.masterPlaces240='wrecks';SW.act.campMasterOpen('roomwreck');});await h.locator('#wreck-grant-'+w.id).selectOption(JSON.stringify(['player','hero1']));await h.locator('[data-a="wreckMasterGrant240"][data-id="'+w.items[0].id+'"]').click();
 await push();for(let i=0;i<8;i++){await poll();if(!(await state()).holds.length)break;}
 check('master grant to named present guest uses automatic durable delivery',(await state()).wrecks240[1].items[0].bundle.root.qty===2&&!((await state()).holds.length)&&await g.evaluate(()=>SW.get('hero1').ge.some(e=>e.id==='dagger'&&e.qty===1)));
 // Both guests choose the whole item from identical revision, send both before host broadcasts.
 for(const pg of [g,g2]){await pg.evaluate(()=>SW.render(true));await pg.locator('#wreck-qty-'+w.items[0].id).fill('2');await pg.locator('[data-a="wreckTake240"][data-id="'+w.items[0].id+'"]').click();}
 await send(g,h);await send(g2,h);p=await state();check('concurrent pickup reserves only one bundle',p.holds.filter(z=>z.action==='wreckTake240').length===1&&p.wrecks240[1].items.length===0);
 check('master cannot silently lose pending cargo on forced finish',(await cmd('wreckMaster240',{wreck:w.id,action:'finish',confirm:true})).ok&&(await state()).wrecks240[1].finishPending===true&&!(await state()).wrecks240[1].closed);
 await push();for(let i=0;i<10;i++){await poll();if(!(await state()).holds.length)break;}
 p=await state();check('forced closure defers until receipt and closes only afterward',!p.holds.length&&p.wrecks240[1].closed===true);let total=0;for(const [pg,id] of [[g,'hero1'],[g2,'hero2']])total+=await pg.evaluate(id=>SW.get(id).ge.filter(e=>e.id==='dagger').reduce((n,e)=>n+e.qty,0),id);check('grant plus concurrent pickup delivered all three items once',total===3);
 // NPC can collect from its own wreck via actual sheet, last exit explicitly confirms closure.
 await h.evaluate(()=>{SW.mc();SW.ui.tab='camp';SW.ui.places240='wrecks';SW.act.open('npc240');SW.render(true);});await h.locator('[data-a="wreckEnter240"][data-id="'+np.id+'"]').click();await h.locator('#wreck-qty-'+np.items[0].id).fill('1');await h.locator('[data-a="wreckTake240"][data-id="'+np.items[0].id+'"]').click();check('NPC collection commits locally with no delivery hold',await h.evaluate(()=>SW.get('npc240').ge.some(e=>e.id==='dagger'&&e.qty===1))&&!(await state()).holds.length);
 await h.locator('[data-a="wreckExit240"][data-id="'+np.id+'"]').click();await h.locator('#md [data-a="mok"]').click();check('confirmed last departure destroys only remaining temporary cargo',(await state()).wrecks240[0].closed===true&&(await state()).wrecks240[0].items.length===0);
 // Expanded carry rules: a multi-item stack with no carrier cannot be taken; source remains intact.
 await h.evaluate(()=>{let D=SW,r=D.S.rooms[0],c=D.get('npc240');D.S.rules.setting.carryRules=true;r.rulesData.rules.setting.carryRules=true;c.ge=[];let b=D.partyTest.makeBundle('dagger',3);c.vehicles.push({id:'capacity-car',name:'Проверка вместимости',vid:'motorcycle',ov:{load:100},crits:[],items:[{id:'dagger',uid:'capacity-cargo',qty:3,bundle:b}]});D.save();SW.act.partyGarageOpen(r.id);});
 await h.locator('[data-a="wreckDestroyOpen240"][data-id="capacity-car"]').click();await h.locator('[data-a="wreckDestroyApply240"]').click();await h.locator('#md [data-a="mok"]').click();let cap=(await state()).wrecks240.at(-1);
 await h.evaluate(()=>{SW.mc();SW.ui.tab='camp';SW.ui.places240='wrecks';SW.act.open('npc240');SW.render(true);});await h.locator('[data-a="wreckEnter240"][data-id="'+cap.id+'"]').click();await h.locator('#wreck-qty-'+cap.items[0].id).fill('3');await h.locator('[data-a="wreckTake240"][data-id="'+cap.items[0].id+'"]').click();
 check('expanded capacity refusal keeps all quantities and no NPC mutation',(await state()).wrecks240.at(-1).items[0].bundle.root.qty===3&&await h.evaluate(()=>SW.get('npc240').ge.length===0));
 // Empty wreck must remain available until explicit inspection, even with no participant.
 await h.evaluate(()=>{let D=SW,c=D.get('npc240');c.vehicles.push({id:'empty-car',name:'Пустая машина',vid:'motorcycle',ov:{load:100},crits:[],items:[]});D.save();if(Number(SW_BUILD)>=242){SW.mc();SW.ui.tab='veh';SW.act.open('npc240');SW.render(true);}else SW.act.partyGarageOpen('roomwreck');});
 if(Number(await h.evaluate(()=>SW_BUILD))>=242)await h.locator('[data-a="wreckNpcDestroy242"][data-id="empty-car"]').click();else await h.locator('[data-a="wreckDestroyOpen240"][data-id="empty-car"]').click();await h.locator('[data-a="wreckDestroyApply240"]').click();await h.locator('#md [data-a="mok"]').click();let empty=(await state()).wrecks240.at(-1);check('empty new wreck remains without phantom presence',empty.items.length===0&&empty.people.length===0&&!empty.closed);
 for(let width of [320,360,390,430]){await h.setViewportSize({width,height:820});await h.evaluate(()=>SW.render(true));check('places tabs fit mobile '+width,await h.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));}
 check('zero uncaught errors',errors.length===0);console.log(passed+' b240 lifecycle checks passed');
 }catch(e){console.error(e);process.exitCode=1;}finally{if(browser)await browser.close();server.close();}})();
