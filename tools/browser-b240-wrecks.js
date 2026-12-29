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
 const room=await g.evaluate(()=>{let D=SW,c=D.norm(D.mk());c.id='campguest';c.name='Игрок';c.locked=true;let first=D.partyTest.makeBundle('dagger',5),pack=D.partyTest.makeBundle('backpack',1),ration=D.partyTest.makeBundle('rations',3);pack.root.contents=[ration.root];pack.defs=pack.defs.concat(ration.defs);first.root.ov={w:0};c.vehicles=[{id:'guest-car',name:'Машина гостя',vid:'motorcycle',ov:{load:100},crits:[],items:[{id:'dagger',uid:'cargo-one',qty:5,bundle:first},{id:'backpack',uid:'cargo-two',qty:1,bundle:pack}]},{id:'guest-car2',name:'Вторая машина',vid:'motorcycle',ov:{load:100},crits:[],items:[{id:'dagger',uid:'cargo-three',qty:2,bundle:D.partyTest.makeBundle('dagger',2)}]}];window.original238={first:first.root.uid,ration:ration.root.uid};D.S.chars=[c];D.ui.id=c.id;D.ui.v='editor';D.ui.tab='camp';
 let r={code:'CAMP218A',roomId:'roomcamp',masterDid:'master',master:'Мастер',masterBuild:String(SW_BUILD),name:'Тест лагеря',rulesRev:1,rulesHave:1,rulesData:{rules:D.cp(D.S.rules),states:{},sig:D.rulesSig()},roster:[],allowMaster:true};
 c.rulesSig=r.rulesData.sig;D.bindCampaignHero(c,r);D.touch(c);D.act.open(c.id);D.fixWire.setup('guest',r);return r;});
 await h.evaluate(r=>{let D=SW,c=D.norm(D.mk());c.id='campnpc';c.name='NPC';c.locked=true;c.ge=[{uid:'npcitem',id:'dagger',qty:2,slot:''}];c.hostCampaign={roomId:r.roomId,role:'npc'};D.S.chars=[c];let f=D.gmMake(c.name,'','',true,c.id),room={id:r.roomId,code:r.code,name:r.name,rulesData:r.rulesData,players:[{did:'player',heroId:'campguest',heroName:'Игрок',name:'Игрок',build:String(SW_BUILD),heroRights:{gear:true}}],npcs:[{id:'npc218',heroId:c.id,heroMode:'link',fighter:f}]};D.S.rooms=[room];let p=D.partyInit(room);p.locations=[{id:'safe',name:'Постоянное место',type:'inn',permanent:true,status:'active'},{id:'vacant',name:'Оставленный лагерь',type:'camp',permanent:false,status:'abandoned'},{id:'vacant2',name:'Другой лагерь',type:'camp',permanent:false,status:'abandoned'}];p.vehicleSites=[{did:'player',hero:'campguest',vehicle:'guest-car',site:'vacant'},{did:'player',hero:'campguest',vehicle:'guest-car2',site:'vacant2'}];D.fixWire.setup('host',room);D.save();D.ui.tab='camp';D.touch(c);D.act.open(c.id);},room);
 const drain=p=>p.evaluate(()=>SW.fixWire.drain()),deliver=(p,packets)=>p.evaluate(x=>x.forEach(m=>SW.fixWire.receive(m)),packets),
 send=async(a,b)=>{await a.waitForTimeout(100);let packets=(await drain(a)).filter(m=>m.t==='partyPart');if(packets.length){await deliver(b,packets.slice().reverse().concat(packets));await b.waitForTimeout(80);}return packets.length;},poll=async()=>{await g.evaluate(()=>SW.partyTick(true));await send(g,h);return await send(h,g);},
 state=()=>h.evaluate(()=>SW.S.rooms[0].party);


 const ids=await g.evaluate(()=>window.original238),cargo=()=>g.evaluate(()=>SW.get('campguest').vehicles.map(v=>({id:v.id,items:v.items}))),hostGarage=()=>h.evaluate(()=>SW.S.rooms[0].partyGarage);
 for(let i=0;i<5;i++){await poll();if((await hostGarage())?.[0]?.rows?.[0]?.wreckCargo240)break;}
 check('authorized garage snapshot contains actual portable bundles',(await hostGarage())[0].rows[0].wreckCargo240[0].bundle.root.uid===ids.first);
 async function open(){await h.evaluate(()=>SW.act.partyGarageOpen('roomcamp'));await h.locator('[data-a="wreckDestroyOpen240"][data-id="guest-car"]').click();}
 async function plan(viaCamp=false){if(viaCamp){await h.evaluate(()=>SW.act.campMasterOpen('roomcamp'));await h.locator('#md summary').filter({hasText:'Собранные / оставленные места'}).click();await h.locator('[data-a="campRetireAsk225"][data-id="vacant"]').click();await h.locator('[data-a="campWreckOpen242"]').click();}else await open();await h.locator('#wreck-root-0').fill('2');await h.locator('#wreck-root-1').fill('0');await h.locator('#wreck-part-1-0').selectOption('vehicle');await h.locator('#wreck-part-qty-1-0').fill('1');await h.locator('[data-a="wreckDestroyApply240"]').click();await h.locator('#md [data-a="mok"]').click();}
 await plan(Number(await h.evaluate(()=>SW_BUILD))>=242);let p=await state(),w=p.wrecks240?.at(-1);check('master UI reserves canonical place, no phantom presence',w&&w.pending&&w.items.length===2&&w.people.length===0&&p.holds.length===1);
 check('selected UID, quantity and nested property preserved in reservation',w.items.some(e=>e.bundle.root.uid===ids.first&&e.bundle.root.qty===2&&e.bundle.root.ov.w===0)&&w.items.some(e=>e.bundle.root.uid===ids.ration&&e.bundle.root.qty===1));
 let view=await h.evaluate(()=>SW.partyTest.view(SW.S.rooms[0],'player',[],0));check('reserved cargo inaccessible to guest',view.wrecks240[0].items.length===0);
 const cmd=(type,props={},did='@master')=>h.evaluate(({type,props,did})=>{let D=SW,r=D.S.rooms[0];return D.partyTest.hostCommand(r,did,{id:D.uid(),expected:r.party.rev,hero:'campguest',type,...props})},{type,props,did});
 let no=await cmd('wreckEnter240',{wreck:w.id},'player');check('cannot inspect pending wreck',!no.ok);
 await g.evaluate(()=>{let e=SW.get('campguest').vehicles[0].items[0];e.qty=6;e.bundle.root.qty=6;SW.save();});let previous=await cargo();
 for(let i=0;i<8;i++){await poll();if(!(await state()).holds.length)break;}
 check('changed cargo rejects without loss or available duplicate',JSON.stringify(await cargo())===JSON.stringify(previous)&&(await state()).wrecks240.at(-1).closed===true&&(await state()).wrecks240.at(-1).items.length===0);
 for(let i=0;i<8;i++){await poll();if((await hostGarage())?.[0]?.rows?.find(x=>x.id==='guest-car')?.items[0]?.qty===6)break;}
 await g.evaluate(()=>window.wireConnected=false);await plan();w=(await state()).wrecks240.at(-1);check('offline master decision durable, no player approval',w.pending&&(await cargo()).length===2);
 await h.reload();await h.waitForFunction(()=>window.SW?.fixWire&&SW.partyTest);await h.evaluate(()=>SW.fixWire.setup('host',SW.S.rooms[0]));check('F5 master preserves exact reservation',(await state()).wrecks240.at(-1).id===w.id&&(await state()).holds.length===1);
 await g.reload();await g.waitForFunction(()=>window.SW?.fixWire&&SW.partyTest);await g.evaluate(r=>{SW.fixWire.setup('guest',r);SW.act.open('campguest');},room);
 for(let i=0;i<8;i++){await poll();if((await cargo()).length===1)break;}
 check('remote auto removes only exact vehicle, no approval',(await cargo()).map(v=>v.id).join()==='guest-car2');
 await g.reload();await g.waitForFunction(()=>window.SW?.fixWire&&SW.partyTest);await g.evaluate(r=>{SW.fixWire.setup('guest',r);SW.act.open('campguest');},room);
 for(let i=0;i<8;i++){await poll();if(!(await state()).holds.length)break;}
 p=await state();w=p.wrecks240.at(-1);check('durable ACK activates exact same two bundles',!w.pending&&w.items.length===2&&!p.vehicleSites.some(z=>z.vehicle==='guest-car')&&(await cargo()).length===1);
 await g.evaluate(()=>{SW.ui.tab='veh';SW.render(true);});await g.locator('[data-a="wreckLink240"]').click();await g.locator('[data-a="wreckEnter240"]').click();for(let i=0;i<8;i++){await poll();if((await state()).wrecks240.at(-1).people.length===1)break;}
 check('vehicle link visits same canonical wreck',(await state()).wrecks240.at(-1).people[0].hero==='campguest');
 // Last exit requires explicit confirmation. Make permanent to allow leaving and returning.
 let fail=await cmd('wreckExit240',{wreck:w.id},'player');check('last temporary exit requires confirmation',!fail.ok);
 check('master can make permanent',(await cmd('wreckMaster240',{wreck:w.id,action:'permanent',confirm:true,value:true})).ok);
 check('permanent exit preserves exact cargo',(await cmd('wreckExit240',{wreck:w.id},'player')).ok&&(await state()).wrecks240.at(-1).items.length===2);
 check('can return to permanent place',(await cmd('wreckEnter240',{wreck:w.id},'player')).ok);
 for(let i=0;i<5;i++)await poll();await g.evaluate(()=>{SW.ui.tab='camp';SW.ui.places240='wrecks';SW.render(true);});
 const entry=(await state()).wrecks240.at(-1).items.find(e=>e.bundle.root.uid===ids.first);await g.locator('#wreck-qty-'+entry.id).fill('1');await g.locator('[data-a="wreckTake240"][data-id="'+entry.id+'"]').click();
 for(let i=0;i<8;i++){await poll();if(!(await state()).holds.length&&(await state()).wrecks240.at(-1).items.some(e=>e.bundle.root.uid===ids.first&&e.bundle.root.qty===1))break;}
 p=await state();check('partial withdrawal conserved after ACK',p.wrecks240.at(-1).items.some(e=>e.bundle.root.uid===ids.first&&e.bundle.root.qty===1)&&!p.holds.length&&await g.evaluate(()=>SW.get('campguest').ge.some(e=>e.id==='dagger'&&e.qty===1)));
 check('master finish preserves permanent place',(await cmd('wreckMaster240',{wreck:w.id,action:'finish',confirm:true})).ok&&!(await state()).wrecks240.at(-1).closed);
 check('master explicit delete removes remaining cargo',(await cmd('wreckMaster240',{wreck:w.id,action:'delete',confirm:true})).ok&&(await state()).wrecks240.at(-1).closed);
 check('zero uncaught errors',errors.length===0);console.log(passed+' b240 controlled wreck checks passed');
 }catch(e){console.error(e);process.exitCode=1;}finally{if(browser)await browser.close();server.close();}})();
