'use strict';
// Controlled application wire: only the connection and final transport send are
// substituted. Actual battleGet, battleDirty, battlePart, validation, ACK and
// campaign party handlers run unchanged. No direct snapshot injection.
const assert=require('node:assert/strict'),http=require('node:http'),path=require('node:path'),fs=require('node:fs');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),types={'.js':'text/javascript','.css':'text/css','.html':'text/html'};
const hooks=`SW.wire248={setup:function(role,self,room){
 window.testWire=[];window.testConnected=true;window.testRoom=room;deviceId=function(){return self;};onlConnected=function(){return window.testConnected;};
 onlSendOne=function(t,to,pl){if(!window.testConnected)return Promise.resolve(false);window.testWire.push(Object.assign({t,to,from:self,ts:Date.now()},pl));return Promise.resolve(true);};
 onlCampaignList=function(){return role==='guest'?[room]:[];};onlCampaignHostRoom=function(){return role==='host'?SW.S.rooms[0]:null;};
 SW.net.online.selfDid=deviceId;SW.net.online.partyConnected=onlConnected;st.room=room.id||room.roomId;st.peers={};
 for(const did of (role==='host'?['one','two']:['master']))st.peers[did]={did,name:did,status:'open',transport:'mqtt',lastSeen:Date.now()};
 Object.assign(onl,{active:true,role,code:room.code,masterDid:'master',sid:onl.sid+1,key:true,subOk:true,connectedOnce:true,presBusy:false});onlNotify();},
 drain:function(){return window.testWire.splice(0);},receive:function(m){if(!window.testConnected)return;if(onl.role==='host')onlHostMsg(m);else onlGuestMsg(m);},
 request:function(){battleRequest(false);},presence:function(){sendHeroPresence('test',onl.sid);},flush:function(){battleAttackFlush(battleRoom(),true);},disconnect:function(){window.testConnected=false;onlNotify();},reconnect:function(){onl.sid++;window.testConnected=true;battleRequest(false);onlNotify();},
 state:function(){var r=battleRoom(),v=r&&battleSnapshotView(r.code),c=r&&SW.campaignHero(r);return {req:battleReq&&{id:battleReq.id,dirty:battleReq.dirty},view:v,active:c?.combat.active,marker:c?.netCombatSync,blocked:c&&SW.pcPlaceBlocked243(c),build:SW_BUILD};}
 };`;
const server=http.createServer((req,res)=>{const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404).end();return;}res.setHeader('content-type',types[path.extname(f)]||'application/octet-stream');if(f===path.join(root,'net.js')){let s=fs.readFileSync(f,'utf8'),i=s.lastIndexOf('})();');res.end(s.slice(0,i)+hooks+s.slice(i));}else fs.createReadStream(f).pipe(res);});
async function run(){await new Promise(r=>server.listen(0,'127.0.0.1',r));const b=await chromium.launch();try{
 const origin='http://127.0.0.1:'+server.address().port,errors=[],warnings=[];
 async function page(width){const p=await b.newPage({viewport:{width,height:844},serviceWorkers:'block'});await p.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());p.setDefaultTimeout(60000);p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='warning'&&m.text().includes('Battle snapshot'))warnings.push(m.text());});await p.goto(origin+'/index.html');await p.waitForFunction(()=>window.SW?.wire248&&SW.partyInit);return p;}
 const h=await page(1280),g1=await page(390),g2=await page(320);

 await h.evaluate(()=>{
 const D=SW,r={id:'recovery248',code:'RECV0248',name:'UI 250',players:[],npcs:[],battleVisible:true,battleDamageMode:'auto'};D.S.rooms=[r];D.partyInit(r);
 for(const did of ['one','two']){r.players.push({did,heroId:'hero-'+did,heroName:did,name:did,build:Number(SW_BUILD),heroRights:{wo:true,sh:true,fa:true,gear:did==='one'}});const e=D.gmMake(did,'','',true,'');e.id='fighter-'+did;e.netRef={roomId:r.id,did,heroId:'hero-'+did};e.side='hero';D.S.gm.combat.push(e);}
 const c=D.norm(D.mk());c.id='npc-caster';c.name='Дрейк';c.locked=true;c.xp=20;c.hostCampaign={roomId:r.id,role:'npc'};c.ed=[{id:'ab_magic',count:1}];c.pw=[{id:'healing'},{id:'summonAlly'}];c.sk.spellcasting=8;c.sk.fighting=10;c.sk.shooting=8;c.at.strength=12;c.res.pp=20;c.cmb.atks=2;c.cmb.handMode='both';
 c.ge=[{uid:'npc-dagger',id:'dagger',qty:1,slot:'hand1'},{uid:'npc-laser',id:'laserPistol',qty:1,slot:'hand2',mag:24,magMax:24}];
 c.summoned=[{id:'local-summon250',name:'Личный призыв',mid:'bodyguard',powerId:'summonAlly',remain:3,wounds:0,wmax:1}];
 const bundle=D.partyTest.makeBundle('dagger',2);c.vehicles=[{id:'personal250',uid:'personal250',vid:D.VEH.find(v=>Number(v.load)>0).id,name:'Личный мотоцикл',tag:'own',price:1,free:false,ov:{load:100},speed:2,wounds:1,crits:['Повреждение'],items:[{id:'dagger',uid:'cargo250',qty:2,bundle}]}];D.S.chars=[c];
 const f=D.gmMake(c.name,'','',true,c.id);f.side='hero';r.npcs.push({id:'npc-drake',heroId:c.id,heroMode:'link',fighter:f});D.act.netnpcadd('npc-drake',{dataset:{room:r.id}});
 const foe=D.gmMake('Противник','','',false,'');foe.at.strength=12;foe.sk=[{n:'Драка',v:10},{n:'Стрельба',v:6}];foe.atk=[{n:'Коготь',sk:'fighting',dmg:'Сила+d8'},{n:'Бросок',sk:'shooting',dmg:'2d6'}];foe.side='foe';foe.fa=1;r.npcs.push({id:'enemy250',fighter:foe});D.act.netnpcadd('enemy250',{dataset:{room:r.id}});
 for(const [id,nm,owner] of [['ordinary250','Обычный союзник игрока','one'],['npc-ordinary250','Обычный союзник NPC','npc']]){
  const a=D.gmMake(nm,'','bodyguard',false);a.side='hero';a.atk=[{n:'Удар',sk:'fighting',dmg:'Сила+d6'},{n:'Толчок',sk:'fighting',dmg:'Сила'}];a.sk=[{n:'Драка',v:8}];
  const n={id,fighter:a,ownerToken:'token-'+id};if(owner==='one'){n.ownerDid='one';n.ownerHeroId='hero-one';}else n.ownerNpc235={id:'npc-drake',hero:c.id};r.npcs.push(n);D.act.netnpcadd(id,{dataset:{room:r.id}});
 }
 const res=D.partyTest.hostCommand(r,'@master',{id:'vehicle-command250',type:'addVehicle',vid:D.VEH.find(v=>Number(v.load)>0).id,name:'Общий мотоцикл',price:0,pay:'free'});if(!res.ok)throw Error('shared vehicle '+JSON.stringify(res));
 D.wire248.setup('host','master',r);D.save();D.render(true);
 });
 async function guest(p,did,reload){await p.evaluate(({did,reload})=>{const D=SW,r={code:'RECV0248',roomId:'recovery248',masterDid:'master',master:'Master',masterBuild:String(SW_BUILD),name:'UI 250',rulesRev:1,rulesHave:1,rulesData:{rules:D.cp(D.S.rules),states:{},sig:D.rulesSig()},roster:[],allowMaster:true,rights:{wo:true,sh:true,fa:true,gear:did==='one'}};let c=D.get('hero-'+did);if(!reload){c=D.norm(D.mk());c.id='hero-'+did;c.name=did;c.locked=true;c.xp=20;c.ed=[{id:'ab_magic',count:1}];c.pw=[{id:'healing'},{id:'summonAlly'}];c.sk.spellcasting=8;c.res.pp=20;c.ge=[];c.rulesSig=r.rulesData.sig;if(did==='one'){c.ge=[{uid:'pc-laser',id:'laserPistol',qty:1,slot:'hand1',mag:24,magMax:24}];c.sk.shooting=8;c.cmb.arm1.man='rapid';}if(did==='one')c.summoned=[{id:'guest-summon250',name:'Призыв игрока',mid:'bodyguard',powerId:'summonAlly',remain:3,wounds:0,wmax:1}];D.S.chars=[c];if(!D.bindCampaignHero(c,r))throw Error('binding');D.touch(c);}D.wire248.setup('guest',did,r);D.ui.tab='cmb';D.act.open(c.id);}, {did,reload});}
 await guest(g1,'one',false);await guest(g2,'two',false);
 const peers=[[g1,'one'],[g2,'two']],drain=p=>p.evaluate(()=>SW.wire248.drain()),deliver=(p,packets)=>p.evaluate(x=>x.forEach(m=>SW.wire248.receive(m)),packets),state=p=>p.evaluate(()=>SW.wire248.state());
 async function pump(wait=0){if(wait)await h.waitForTimeout(wait);let idle=0;for(let i=0;i<24;i++){let count=0;for(const [p] of peers){const packets=await drain(p);count+=packets.length;if(packets.length)await deliver(h,packets);}await h.waitForTimeout(95);const replies=await drain(h);count+=replies.length;for(const [p,did] of peers){const packets=replies.filter(m=>m.to===did);if(packets.length)await deliver(p,packets);}idle=count?0:idle+1;if(idle>=7)break;}}
 const update=()=>pump(580),request=p=>p.evaluate(()=>SW.wire248.request()),hostOrder=()=>h.locator('[data-a="go"][data-v="gm"]:visible').first().click(),guestOrder=p=>p.locator('[data-a="go"][data-v="gm"]:visible').first().click();
 const close=async p=>{let b=p.locator('#md button[data-a="netnoticereturn"]:visible');if(await b.count())await b.last().click();if(await p.locator('#md:not([hidden]) .mbox').count())await p.evaluate(()=>SW.mc());};
 const shot=async(p,name)=>{if(process.env.UI_SHOTS)await p.screenshot({path:process.env.UI_SHOTS+'/'+name+'.jpg',type:'jpeg',quality:75});};
 const geometry=async(p,label)=>{const a=await p.evaluate(()=>({w:innerWidth,doc:document.documentElement.scrollWidth,modal:document.querySelector('#md .mbox')?.scrollWidth,client:document.querySelector('#md .mbox')?.clientWidth}));assert.ok(a.doc<=a.w+1,label+': '+JSON.stringify(a));if(a.modal&&a.client)assert.ok(a.modal<=a.client+2,label+' modal '+JSON.stringify(a));};
 async function sheet(p,id){await p.evaluate(id=>{SW.ui.tab='cmb';SW.act.open(id);},id);await p.locator('[data-a="tab"][data-t="cmb"]:visible').first().click();}
 async function dock(p){const a=p.locator('[data-dock-btn="combat-summons"]:visible');assert.ok(await a.isEnabled());assert.match((await a.innerText())+' '+(await a.getAttribute('title'))+' '+(await a.getAttribute('aria-label')),/Союзники/);await a.click();}
 async function undock(p){await p.locator('[data-dock-x]:visible').click();}
 for(const [p] of peers){await p.evaluate(()=>SW.wire248.presence());await guestOrder(p);await request(p);}await hostOrder();await update();
 if(process.env.COUNTERS_ONLY==='1'){
   await sheet(g1,'hero-one');await dock(g1);const support=g1.locator('.swdock-pb [data-layout-id="combat-allies"]');
   const prev=await g1.evaluate(()=>SW.armOf(SW.get('hero-one')).gang||0);await support.locator('[data-a="gang"][data-n="1"]').click();assert.equal(await g1.evaluate(()=>SW.armOf(SW.get('hero-one')).gang),prev+1);await support.locator('[data-a="gang"][data-n="-1"]').click();assert.equal(await g1.evaluate(()=>SW.armOf(SW.get('hero-one')).gang),prev);await undock(g1);
   await hostOrder();const remote=h.locator('[data-gcard="fighter-one"]');await remote.locator('.ghead').click();const meter=remote.locator('details.damage-fold250');assert.equal(await meter.getAttribute('open'),null);await meter.locator(':scope > summary').click();await meter.locator('.net-dmg-u').fill('19');await meter.locator('.net-dmg-ap').fill('3');await meter.locator(':scope > summary').click();await g1.evaluate(()=>SW.wire248.presence());await update();await meter.locator(':scope > summary').click();assert.equal(await meter.locator('.net-dmg-u').inputValue(),'19');assert.equal(await meter.locator('.net-dmg-ap').inputValue(),'3');
   const foe=await h.evaluate(()=>{SW.S.gm.ben=3;SW.render(true);return SW.S.gm.combat.find(e=>e.npcRef?.npcId==='enemy250').id;});const card=h.locator('[data-gcard="'+foe+'"]');await card.locator('.ghead').click();const personal=await h.evaluate(id=>SW.S.gm.combat.find(e=>e.id===id).ben,foe);assert.match(await card.locator('[data-a="gmasterben"]').getAttribute('aria-label'),/3/);await card.locator('[data-a="gmasterben"]').click();assert.equal(await h.evaluate(()=>SW.S.gm.ben),2);assert.equal(await h.evaluate(id=>SW.S.gm.combat.find(e=>e.id===id).ben,foe),personal);
   assert.deepEqual(errors,[]);assert.deepEqual(warnings,[]);console.log('PASS manual support, remote damage draft through refresh, separate master coin');return;
 }
 // Master garage: both compact cards use same fold and keep original actions and cargo.
 const garage=h.locator('[data-a="partyGarageOpen"]');if(!await garage.first().isVisible()){const d=h.locator('details').filter({has:garage}).last();if(await d.count())await d.locator(':scope > summary').click();}await garage.first().click();
 const shared=h.locator('#md details.vehicle-card250[data-layout-id^="shared-vehicle-"]').first(),personal=h.locator('#md details.vehicle-card250[data-layout-id^="personal-vehicle-"]').first();
 assert.ok(await shared.count());assert.ok(await personal.count());assert.equal(await shared.getAttribute('open'),null);assert.equal(await personal.getAttribute('open'),null);
 await shot(h,'01-transport-desktop');await h.setViewportSize({width:320,height:844});await geometry(h,'garage 320');await personal.locator(':scope > summary').click();assert.ok(await personal.locator('[data-a="partyGarageEdit"]').isVisible());assert.match(await personal.innerText(),/Груз|Отсек/);await personal.locator('details.vehicle-cargo250 > summary').click();assert.match(await personal.innerText(),/Кинжал/);await shared.locator(':scope > summary').click();assert.ok(await shared.locator('[data-a="partyGarageCargo215"]').isVisible());await shot(h,'02-transport-320');await geometry(h,'garage expanded 320');await close(h);await h.setViewportSize({width:1280,height:844});
 console.log('PASS common and personal master garage use identical expandable cards, original cargo and action buttons');
 // Unified panel for PC and NPC, already usable without a separate modal.
 await sheet(g1,'hero-one');await dock(g1);let panel=g1.locator('.swdock-pb');assert.match(await panel.innerText(),/Ручная поддержка/);assert.match(await panel.innerText(),/Обычный союзник игрока/);assert.match(await panel.innerText(),/Призыв игрока/);assert.equal(await g1.locator('[data-layout-id="combat-allies"]').count(),1);await shot(g1,'03-allies-PC');await geometry(g1,'allies 390');await undock(g1);
 await sheet(h,'npc-caster');panel=h.locator('[data-layout-id="combat-summons"]:visible');assert.match(await panel.innerText(),/Обычный союзник NPC/);assert.match(await panel.innerText(),/Личный призыв/);await panel.scrollIntoViewIfNeeded();await shot(h,'04-allies-NPC');
 console.log('PASS unified allies tile PC and full NPC: ordinary, summoned, manual support');
 await hostOrder();let ids=await h.evaluate(()=>SW.S.gm.combat.map(e=>({id:e.id,name:e.name,n:e.npcRef?.npcId,ref:e.summonRef})));
 const foe=ids.find(x=>x.n==='enemy250').id,npc=ids.find(x=>x.n==='npc-drake').id,ally=ids.find(x=>x.n==='ordinary250').id,localAlly=ids.find(x=>x.n==='npc-ordinary250').id;
 async function card(id,rank){await h.locator('[data-a="gpick"][data-id="'+id+'"]:visible').click();await h.locator('#pc-r').selectOption(rank);await h.locator('[data-a="pcok"]').click();}
 await card(foe,'Т');await card(npc,'К');await card('fighter-one','Д');await card('fighter-two','2');
 // Existing owner-linked allies use leader cards in roundBegin.
 await h.locator('[data-a="gnext"]:visible').click();await update();
 const active=()=>h.evaluate(()=>SW.S.gm.combat.filter(e=>SW.netRoundActive(e)).map(e=>e.id));
 assert.ok((await active()).includes(foe),JSON.stringify(await active()));
 let box=h.locator('[data-gcard="'+foe+'"]');assert.ok(await box.locator('.gcollapsed-stats').isVisible());assert.match(await box.locator('.gcollapsed-stats').innerText(),/Раны.*Усталость/);assert.equal(await box.locator('.gcollapsed-stats .gskills:visible').count(),0);
 assert.ok(await box.locator('[data-a="netmasterhold"][data-action="hold"][aria-label="Отложить"]').isVisible());assert.ok(await box.locator('[data-a="netrevealopen"][aria-label="Видимость"]').isVisible());
 assert.ok(await h.locator('[data-gcard="'+npc+'"] [data-a="quickAttack250"]').isDisabled());
 await h.setViewportSize({width:320,height:844});await geometry(h,'order collapsed 320');await shot(h,'05-order-collapsed-320');await box.locator('.ghead').click();
 assert.ok(await box.locator('.gbody').isVisible());let dmg=box.locator('details.damage-fold250');assert.equal(await dmg.getAttribute('open'),null);await dmg.locator(':scope > summary').click();await dmg.locator('[data-c="gdu"]').fill('17');await dmg.locator('[data-c="gdu"]').blur();dmg=box.locator('details.damage-fold250');await dmg.locator(':scope > summary').click();await dmg.locator(':scope > summary').click();assert.equal(await dmg.locator('[data-c="gdu"]').inputValue(),'17');await shot(h,'06-damage-counter');await geometry(h,'damage expanded 320');
 await box.locator('.ghead').click();await h.setViewportSize({width:1280,height:844});
 console.log('PASS compact cards and persistent damage draft, icon controls, inactive quick attack disabled');
 await box.locator('[data-a="quickAttack250"]').click();assert.equal(await h.locator('.quick-choice250').count(),2);assert.match(await h.locator('#md').innerText(),/Драка d10/);assert.match(await h.locator('#md').innerText(),/Сила d12 \+ d8/);assert.doesNotMatch(await h.locator('#md').innerText(),/d6 ДК/);await shot(h,'07-statist-choice');await h.locator('.quick-choice250').filter({hasText:'Коготь'}).click();assert.match(await h.locator('#md').innerText(),/Драка d10/);await h.locator('#master-attack-target224').selectOption('fighter-two');await h.locator('#master-attack-roll224').fill('12');await h.locator('#master-attack-dmg224').fill('0');await h.locator('[data-a="netmasterattackapply224"]').click();await update();assert.ok(await box.locator('[data-a="quickAttack250"]').isDisabled());console.log('PASS master statistic quick choice, real dice, one attack only');
 await h.locator('[data-a="gnext"]:visible').click();await update();assert.ok((await active()).includes(npc),JSON.stringify(await active()));
 box=h.locator('[data-gcard="'+npc+'"]');await box.locator('[data-a="quickAttack250"]').click();assert.match(await h.locator('#md').innerText(),/d6 ДК/);await shot(h,'08-NPC-attack-choice');await h.locator('.quick-choice250').filter({hasText:'Кинжал'}).click();
 assert.ok(await h.locator('#net-weapon-draft').count());assert.match(await h.locator('#md').innerText(),/d6 ДК/);await shot(h,'09-NPC-weapon-dialog');await h.locator('[data-net-shot="0"]').selectOption(foe);await h.locator('#net-roll-0').fill('12');await h.locator('#net-hit-0').fill('0');await h.locator('#net-final-0').check();await h.locator('[data-a="nettargetapply"]').click();await update();assert.equal(await h.evaluate(()=>SW.get('npc-caster').combat.actions),1);
 await hostOrder();await h.locator('[data-gcard="'+npc+'"] [data-a="quickAttack250"]').click();await h.locator('.quick-choice250').filter({hasText:/лазерный пистолет/i}).click();await h.locator('[data-net-shot="0"]').selectOption(foe);await h.locator('#net-roll-0').fill('12');await h.locator('#net-hit-0').fill('0');await h.locator('#net-final-0').check();await h.locator('[data-a="nettargetapply"]').click();await update();assert.equal(await h.evaluate(()=>SW.get('npc-caster').combat.actions),2);assert.equal(await h.evaluate(()=>SW.get('npc-caster').ge.find(x=>x.uid==='npc-laser').mag),23);
 console.log('PASS NPC quick attacks use real sheet weapons, modifiers, action and ammo once');
 await hostOrder();for(let i=0;i<6&&!(await active()).includes('fighter-one');i++){await h.locator('[data-a="gnext"]:visible').click();await update();}
 assert.ok((await active()).includes('fighter-one'),JSON.stringify(await active()));
 await sheet(g1,'hero-one');
 const beforeIds=await h.evaluate(()=>SW.S.rooms[0].battleDamageRequests.map(row=>row.id));
 await g1.locator('[data-a="shoot"][data-id="pc-laser"]:visible').first().click();
 await g1.locator('[data-net-shot="0"]').selectOption(foe);
 await g1.locator('#net-roll-0').fill('12');
 await g1.locator('#net-hit-0').fill('0');
 await g1.locator('#net-final-0').check();
 await g1.locator('[data-net-shot="1"]').selectOption('fighter-two');
 await g1.locator('#net-roll-1').fill('3');
 await g1.locator('#net-final-1').check();
 await geometry(g1,'two physical targets 390');
 await g1.locator('[data-a="nettargetapply"]').click();
 await update();
 assert.deepEqual(await g1.evaluate(()=>[SW.cur().combat.actions,SW.cur().ge[0].mag]),[1,22]);
 const shots=await h.evaluate(ids=>SW.S.rooms[0].battleDamageRequests.filter(row=>!ids.includes(row.id)),beforeIds);
 assert.equal(shots.length,2);
 assert.equal(new Set(shots.map(row=>row.attackId)).size,1);
 console.log('PASS PC sheet weapon uses two targets, two rounds and one action');
 await guestOrder(g1);await guestOrder(g2);await update();await g1.locator('[data-a="netguestturn"][data-id="fighter-one"]:not([data-action])').click();await update();
 assert.equal(await g2.locator('[data-a="quickAttack250"][data-id="'+ally+'"]').count(),0);
 const allyCard=g1.locator('#gm-guest-order [data-gcard="guest:RECV0248:'+ally+'"]');await allyCard.locator('[data-a="quickAttack250"]').click();assert.equal(await g1.locator('.quick-choice250').count(),2);await shot(g1,'10-guest-ally-attack');await g1.locator('.quick-choice250').filter({hasText:'Удар'}).click();await g1.locator('#ally-target').selectOption(foe);await g1.locator('#ally-hit').fill('12');await g1.locator('#ally-damage').fill('0');await g1.locator('#ally-final').check();await g1.evaluate(()=>SW.wire248.presence());await update();await g1.locator('[data-a="netallyattackok"]').click();await update();assert.ok(await allyCard.locator('[data-a="quickAttack250"]').isDisabled());console.log('PASS owned ordinary ally quick attack; foreign guest forbidden; no duplicate');
 await hostOrder();if(!await h.locator('[data-a="netbattleend"]:visible').count())await h.locator('.gm-more>summary').click();await h.locator('[data-a="netbattleend"]:visible').first().click();await h.locator('[data-a="netbattleendconfirm244"]').click();await update();assert.equal((await state(g1)).view.data.round,null);
 await g1.reload();await g1.waitForFunction(()=>window.SW?.wire248);await guest(g1,'one',true);await request(g1);await update();await sheet(g1,'hero-one');await dock(g1);assert.match(await g1.locator('.swdock-pb').innerText(),/Обычные союзники/);await undock(g1);assert.equal(await g1.evaluate(()=>SW.get('hero-one').netCombatSync||null),null);
 assert.deepEqual(errors,[]);assert.deepEqual(warnings,[]);console.log('PASS finish, F5, compact panel retained, no previous battle revived');
 }finally{await b.close();server.close();}}
run().catch(e=>{console.error(e);process.exitCode=1;server.close();});
