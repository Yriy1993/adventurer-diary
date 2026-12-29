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
 for(let i=0;i<4;i++){await poll();if((await hostGarage())?.[0]?.rows?.[0]?.cargo238)break;}
 check('authorized garage snapshot contains complete stable nested cargo summary',(await hostGarage())[0].rows[0].cargo238===true&& (await hostGarage())[0].rows[0].items[1].parts238[0].id===ids.ration);
 const unauthorized=await h.evaluate(()=>{let D=SW,r=D.S.rooms[0];return D.partyTest.hostCommand(r,'player',{id:D.uid(),type:'campRemoteCargo238',site:'vacant',key:JSON.stringify(['player','campguest','guest-car']),expected:r.party.rev,confirm:true,plan:[],destroyVehicle:true});});check('guest cannot schedule a master cargo operation',unauthorized.ok===false&&(await state()).holds.length===0);
 async function open(site){await h.evaluate(()=>SW.act.campMasterOpen('roomcamp'));await h.locator('#md summary').filter({hasText:'Собранные / оставленные места'}).click();await h.locator('[data-a="campRetireAsk225"][data-id="'+site+'"]').click();await h.locator('[data-a="campRemoteCargoAsk238"]').click();}
 async function plan(){await open('vacant');await h.locator('#remote-cargo-qty238-0').fill('2');await h.locator('#remote-cargo-to238-1').selectOption('destroy');await h.locator('#remote-cargo-part238-1-0').selectOption('vehicle');await h.locator('#remote-cargo-partqty238-1-0').fill('1');await h.locator('[data-a="campRemoteCargoApply238"]').click();await h.locator('#md [data-a="mok"]').click();}
 // First send a stale plan: mutate the guest vehicle before delivering the held operation.
 await plan();check('real master UI creates one automatic hold, keeps camp abandoned',(await state()).holds.length===1&&(await state()).locations.find(x=>x.id==='vacant').status==='abandoned');
 await g.evaluate(()=>{let e=SW.get('campguest').vehicles[0].items[0];e.qty=6;e.bundle.root.qty=6;SW.save();});let previous=await cargo();
 for(let i=0;i<5;i++){await poll();if(!(await state()).holds.length)break;}
 check('stale stamp rejects automatic operation without cargo or camp mutation',JSON.stringify(await cargo())===JSON.stringify(previous)&&(await state()).holds.length===0&&(await state()).requests.at(-1).status==='rejected'&&(await state()).locations.find(x=>x.id==='vacant').status==='abandoned');
 for(let i=0;i<5;i++){await poll();if((await hostGarage())?.[0]?.rows?.find(x=>x.id==='guest-car')?.items[0]?.qty===6)break;}
 check('fresh summary eventually reflects changed cargo',(await hostGarage())[0].rows.find(x=>x.id==='guest-car').items[0].qty===6);
 await g.evaluate(()=>window.wireConnected=false);await plan();check('offline guest has no approval dialog and master hold blocks retirement',(await state()).holds.length===1&&JSON.stringify(await cargo())===JSON.stringify(previous));
 let reject=await h.evaluate(()=>{let D=SW,r=D.S.rooms[0],p=r.party;return D.partyTest.hostCommand(r,'@master',{id:D.uid(),type:'campRetire225',site:'vacant',expected:p.rev,confirm:true,plan:[],vehicles:[{key:JSON.stringify(['player','campguest','guest-car']),to:'safe'}]});});check('camp cannot be deleted while receipt pending',reject.ok===false&&(await state()).locations.find(x=>x.id==='vacant').status==='abandoned');
 await h.reload();await h.waitForFunction(()=>window.SW?.fixWire&&SW.partyTest);await h.evaluate(()=>SW.fixWire.setup('host',SW.S.rooms[0]));check('master pending hold survives F5',(await state()).holds.length===1);
 await g.reload();await g.waitForFunction(()=>window.SW?.fixWire&&SW.partyTest);await g.evaluate(r=>{SW.fixWire.setup('guest',r);SW.act.open('campguest');},room);
 // Reconnect, deliver the host view once but leave the automatic ACK undelivered.
 for(let i=0;i<5;i++){await poll();if((await cargo())[0].items[0].qty===2)break;}
 let kept=await cargo();check('guest receives master operation automatically, retains exact UID and nested salvaged stack',kept[0].items.length===2&&kept[0].items[0].bundle.root.uid===ids.first&&kept[0].items[0].qty===2&&kept[0].items[0].bundle.root.ov.w===0&&kept[0].items[1].bundle.root.uid===ids.ration&&kept[0].items[1].qty===1);
 await g.reload();await g.waitForFunction(()=>window.SW?.fixWire&&SW.partyTest);await g.evaluate(r=>{SW.fixWire.setup('guest',r);SW.act.open('campguest');},room);
 for(let i=0;i<8;i++){await poll();if(!(await state()).holds.length)break;}
 assert.deepEqual(await cargo(),kept);
 check('F5 plus replay settles original automatic technical receipt, cargo unchanged and camp still abandoned',(await state()).holds.length===0&&(await state()).requests.at(-1).status==='applied'&&(await state()).locations.find(x=>x.id==='vacant').status==='abandoned');
 // The final ordinary retirement can now move the vehicle without another destructive operation.
 await h.evaluate(()=>SW.act.campMasterOpen('roomcamp'));await h.locator('#md summary').filter({hasText:'Собранные / оставленные места'}).click();await h.locator('[data-a="campRetireAsk225"][data-id="vacant"]').click();await h.locator('#camp-retire-vehicle-0').selectOption('safe');await h.locator('[data-a="campRetireApply225"]').click();await h.locator('#md [data-a="mok"]').click();
 check('master finishes camp only after ACK',(await state()).locations.find(x=>x.id==='vacant').status==='packed'&&(await state()).vehicleSites.find(x=>x.vehicle==='guest-car').site==='safe');
 for(let i=0;i<4;i++)await poll();
 await open('vacant2');for(const width of [320,360,390,430]){await h.setViewportSize({width,height:844});check('remote cargo modal fits '+width,await h.locator('#md .mb').evaluate(e=>e.scrollWidth<=e.clientWidth+1&&document.documentElement.scrollWidth<=innerWidth+1));}await h.locator('#remote-cargo-destroy238').check();await h.locator('[data-a="campRemoteCargoApply238"]').click();check('cannot destroy a vehicle with retained cargo by accident',(await state()).holds.length===0);await h.locator('#remote-cargo-to238-0').selectOption('destroy');await h.locator('[data-a="campRemoteCargoApply238"]').click();await h.locator('#md [data-a="mok"]').click();
 for(let i=0;i<8;i++){await poll();if(!(await state()).holds.length)break;}
 check('explicit whole remote vehicle destruction deletes only that vehicle and exact parked record after receipt',(await cargo()).length===1&&(await cargo())[0].id==='guest-car'&&!(await state()).vehicleSites.some(x=>x.vehicle==='guest-car2')&&(await state()).requests.at(-1).status==='applied');
 check('zero uncaught errors',errors.length===0);console.log(passed+' b238 controlled remote cargo checks passed');
 }finally{if(browser)await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
