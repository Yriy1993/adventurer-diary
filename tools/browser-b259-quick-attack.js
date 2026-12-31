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
 async function page(width){const p=await b.newPage({viewport:{width,height:844},serviceWorkers:'block'});await p.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());p.setDefaultTimeout(60000);p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='warning'&&m.text().includes('Battle snapshot'))warnings.push(m.text());});await p.goto(origin+'/index.html');await p.waitForFunction(()=>window.SW?.wire248&&SW.partyInit);await p.evaluate(()=>{window.testToasts=[];const orig=SW.toast;SW.toast=function(...args){window.testToasts.push(String(args[0]));return orig.apply(this,args);};});return p;}
 const h=await page(1280),g1=await page(390),g2=await page(320);

 if(process.env.SPEED266==='solo'){
   g1.setDefaultTimeout(10000);
   assert.deepEqual(await g1.evaluate(()=>{
     const D=SW,d=D.initDeck(),tail=[52,20,0];
     d.pool=d.pool.filter(x=>!tail.includes(x)).concat(tail);
     const hand=D.initDraw(d,'mobility',['quick','levelHeaded'],false,8);
     const saved=JSON.stringify(d);
     const same=D.initDraw(d,'mobility',[],true,8);
     return {drawn:same.drawn,best:same.best,valid:D.initDeckValid(d),
       already:hand===same&&same.confirmed&&JSON.parse(saved).pool.length===d.pool.length};
   }),{drawn:[0,20,52],best:52,valid:true,already:true});
   await g1.evaluate(()=>{
     const D=SW,c=D.norm(D.mk());c.id='speed-solo';c.name='Проверка движения';c.locked=true;c.res.wo=1;
     c.res.effects=[{id:'old-speed266',powerId:'speed',bonuses:{pace:6},remain:2},
       {id:'old-quick-a266',powerId:'quickness',bonuses:{actFree:1,atk:2},remain:2},
       {id:'old-quick-b266',powerId:'quickness',bonuses:{actFree:1},remain:2}];
     D.S.chars=[c];D.ui.tab='cmb';D.act.open(c.id);D.touch(c);
   });
   const turn=g1.locator('[data-a="combatendturn"]:visible').first(),run=g1.locator('[data-a="speedRun266"]:visible');
   await g1.locator('[data-a="combatstart"]:visible').first().click();
   const values=()=>g1.evaluate(()=>{
     const D=SW,c=D.get('speed-solo'),d=D.dv(c),p=D.syncActionBudget(c);
     return [d.pace,p.attacks,p.left,D.actionPenalty(c)||0,c.combat.actions,c.cmb.running266||0,d.fxAtk];
   });
   assert.deepEqual(await values(),[11,2,2,0,0,0,2]);
   await run.click();assert.deepEqual(await values(),[11,2,1,0,1,1,2]);
   await g1.reload();await g1.waitForFunction(()=>window.SW?.wire248);
   await g1.evaluate(()=>{SW.ui.tab='cmb';SW.act.open('speed-solo');});
   assert.deepEqual(await values(),[11,2,1,0,1,1,2]);
   assert.equal(await run.count(),0);
   await turn.click();
   assert.deepEqual(await values(),[11,2,2,0,0,0,2]);
   await turn.click();
   assert.deepEqual(await values(),[5,1,1,0,0,0,0]);
   await g1.evaluate(()=>{const D=SW,c=D.cur();D.netApplyTimedPower(c,'speed',8,'');D.netApplyTimedPower(c,'quickness',8,'');D.touch(c);D.render(true);});
   await g1.locator('[data-a="atks"][data-n="1"]:visible').first().click();
   assert.deepEqual(await values(),[11,3,3,-2,0,0,0]);
   await run.click();
   assert.deepEqual(await values(),[11,3,3,-2,0,2,0]);
   assert.match(await g1.locator('[data-layout-id="combat-speed-run"]').innerText(),/без штрафа/);
   await g1.evaluate(()=>{const c=SW.cur();c.states.push('prone');SW.touch(c);SW.render(true);});
   assert.equal((await values())[0],2);
   assert.deepEqual(errors,[]);
   console.log('PASS b266 solo Speed and Quickness: legacy, wounds, prone, exact action budgets, run, F5, expiration and 3 actions at −2');
   return;
 }
 if(process.env.SHOCK260==='solo'){
   await g1.evaluate(()=>{const D=SW,c=D.norm(D.mk());c.id='shock-solo';c.name='Одиночный герой';c.locked=true;c.at.spirit=8;c.res.ben=3;D.S.chars=[c];D.act.sheet(c.id);});
   g1.setDefaultTimeout(10000);
   const manual=g1.locator('[data-a="sh"]:visible').first();
   await manual.click();
   assert.equal(await g1.evaluate(()=>SW.cur().res.sh),true);
   await manual.click();
   assert.equal(await g1.evaluate(()=>SW.cur().res.sh),false);
   await manual.click();
   await g1.evaluate(()=>SW.act.open('shock-solo'));
   await g1.locator('[data-a="tab"][data-t="cmb"]:visible').first().click();
   await g1.locator('[data-a="combatstart"]:visible').first().click();
   await g1.locator('#shock-roll260').fill('4');
   await g1.locator('[data-a="shockAnswer260"][data-choice="roll"]').click();
   assert.deepEqual(await g1.evaluate(()=>[SW.cur().res.sh,SW.canAct(SW.cur()),SW.cur().res.ben]),[false,false,3]);
   await g1.reload();await g1.waitForFunction(()=>window.SW?.wire248);
   await g1.evaluate(()=>{SW.ui.tab='cmb';SW.act.open('shock-solo');});
   assert.equal(await g1.locator('#shock-dialog260').count(),0);
   assert.equal(await g1.evaluate(()=>SW.canAct(SW.cur())),false);
   await g1.locator('[data-a="combatendturn"]:visible').first().click();
   assert.equal(await g1.evaluate(()=>SW.canAct(SW.cur())),true);
   assert.deepEqual(errors,[]);
   console.log('PASS real solo Shaken counter outside battle, successful roll is free-actions-only after F5 and expires next turn');
   return;
 }


 await h.evaluate(()=>{
 const D=SW,r={id:'recovery248',code:'RECV0248',name:'UI 259',players:[],npcs:[],battleVisible:true,battleDamageMode:'auto'};D.S.rooms=[r];D.partyInit(r);
 for(const did of ['one','two']){r.players.push({did,heroId:'hero-'+did,heroName:did,name:did,build:Number(SW_BUILD),heroRights:{wo:true,sh:true,fa:true,gear:did==='one'}});const e=D.gmMake(did,'','',true,'');e.id='fighter-'+did;e.netRef={roomId:r.id,did,heroId:'hero-'+did};e.side='hero';D.S.gm.combat.push(e);}
 const c=D.norm(D.mk());c.id='npc-caster';c.name='Дрейк';c.locked=true;c.xp=20;c.hostCampaign={roomId:r.id,role:'npc'};c.ed=[{id:'ab_magic',count:1}];c.pw=[{id:'healing'},{id:'summonAlly'},{id:'bolt'},{id:'blast'}];c.sk.spellcasting=8;c.sk.fighting=10;c.sk.shooting=8;c.at.strength=12;c.res.pp=20;c.cmb.atks=2;c.cmb.handMode='both';
 c.ge=[{uid:'npc-dagger',id:'dagger',qty:1,slot:'hand1'},{uid:'npc-laser',id:'laserPistol',qty:1,slot:'hand2',mag:24,magMax:24}];
 c.summoned=[{id:'local-summon250',name:'Личный призыв',mid:'bodyguard',powerId:'summonAlly',remain:3,wounds:0,wmax:1}];
 D.S.chars=[c];
 const f=D.gmMake(c.name,'','',true,c.id);f.side='hero';r.npcs.push({id:'npc-drake',heroId:c.id,heroMode:'link',fighter:f});D.act.netnpcadd('npc-drake',{dataset:{room:r.id}});
 const foe=D.gmMake('Противник','','',false,'');foe.at.strength=12;foe.sk=[{n:'Драка',v:10},{n:'Стрельба',v:6}];foe.atk=[{n:'Коготь',sk:'fighting',dmg:'Сила+d8'},{n:'Бросок',sk:'shooting',dmg:'2d6'}];foe.side='foe';foe.fa=1;r.npcs.push({id:'enemy250',fighter:foe});D.act.netnpcadd('enemy250',{dataset:{room:r.id}});
 for(const [id,nm,owner] of [['ordinary250','Телохранитель','one'],['npc-ordinary250','Союзник Дрейка','npc']]){
  const a=D.gmMake(nm,'','bodyguard',false);a.side='hero';a.atk=[{n:'Удар',sk:'fighting',dmg:'Сила+d6'},{n:'Толчок',sk:'fighting',dmg:'Сила'}];a.sk=[{n:'Драка',v:8}];
  const n={id,fighter:a,ownerToken:'token-'+id};if(owner==='one'){n.ownerDid='one';n.ownerHeroId='hero-one';}else n.ownerNpc235={id:'npc-drake',hero:c.id};r.npcs.push(n);D.act.netnpcadd(id,{dataset:{room:r.id}});
 }
 const none=D.gmMake('Без атак','','',false,'');none.atk=[];none.side='neutral';r.npcs.push({id:'noattack256',fighter:none});D.act.netnpcadd('noattack256',{dataset:{room:r.id}});
 D.wire248.setup('host','master',r);D.save();D.render(true);
 });
 async function guest(p,did,reload){await p.evaluate(({did,reload})=>{const D=SW,r={code:'RECV0248',roomId:'recovery248',masterDid:'master',master:'Master',masterBuild:String(SW_BUILD),name:'UI 259',rulesRev:1,rulesHave:1,rulesData:{rules:D.cp(D.S.rules),states:{},sig:D.rulesSig()},roster:[],allowMaster:true,rights:{wo:true,sh:true,fa:true,gear:did==='one'}};let c=D.get('hero-'+did);if(!reload){c=D.norm(D.mk());c.id='hero-'+did;c.name=did;c.locked=true;c.xp=20;c.ed=[{id:'ab_magic',count:1}];c.pw=[{id:'healing'},{id:'summonAlly'},{id:'bolt'},{id:'blast'}];c.sk.spellcasting=8;c.res.pp=20;c.ge=[];c.rulesSig=r.rulesData.sig;if(did==='one'){c.ge=[{uid:'pc-laser',id:'laserPistol',qty:1,slot:'hand1',mag:24,magMax:24},{uid:'pc-grenade',id:'grenade',qty:2,left:2,slot:''}];c.sk.shooting=8;c.cmb.arm1.man='rapid';c.cmb.atks=2;c.cmb.handMode='one';}if(did==='one')c.summoned=[{id:'guest-summon250',name:'Призыв игрока',mid:'bodyguard',powerId:'summonAlly',remain:3,wounds:0,wmax:1}];D.S.chars=[c];if(!D.bindCampaignHero(c,r))throw Error('binding');D.touch(c);}D.wire248.setup('guest',did,r);D.ui.tab='cmb';D.act.open(c.id);}, {did,reload});}
 await guest(g1,'one',false);await guest(g2,'two',false);
 if(process.env.SHOCK260)await g1.evaluate(()=>{const c=SW.get('hero-one');c.res.sh=true;c.states=['shaken'];c.at.spirit=8;c.res.wo=1;c.res.fa=1;c.ed.push({id:'combatReflexes',count:1});c.res.ben=3;SW.touch(c);});
 const peers=[[g1,'one'],[g2,'two']],drain=p=>p.evaluate(()=>SW.wire248.drain()),deliver=(p,packets)=>p.evaluate(x=>x.forEach(m=>SW.wire248.receive(m)),packets),state=p=>p.evaluate(()=>SW.wire248.state());
 const duplicateShock=[],protectionPackets=[];let holdShock260=false;
 async function pump(wait=0){if(wait)await h.waitForTimeout(wait);let idle=0;for(let i=0;i<24;i++){let count=0;for(const [p] of peers){const packets=await drain(p);count+=packets.length;if(packets.length){await deliver(h,holdShock260?packets.filter(m=>m.t!=='battleCmd'||JSON.parse(m.text).type!=='shake260'):packets);if(process.env.PROTECTION266||process.env.SPEED266==='network'){protectionPackets.push(...packets.filter(m=>m.t==='battleCmd'&&JSON.parse(m.text).type==='attackBatch'));}if(process.env.SHOCK260){const commands=packets.filter(m=>m.t==='battleCmd'&&JSON.parse(m.text).type==='shake260');if(commands.length){duplicateShock.push(...commands);if(!holdShock260)await deliver(h,commands);}}}}await h.waitForTimeout(95);const replies=await drain(h);count+=replies.length;for(const [p,did] of peers){const packets=replies.filter(m=>m.to===did);if(packets.length)await deliver(p,packets);}idle=count?0:idle+1;if(idle>=7)break;}}
 const update=()=>pump(580),request=p=>p.evaluate(()=>SW.wire248.request()),hostOrder=()=>h.locator('[data-a="go"][data-v="gm"]:visible').first().click(),guestOrder=p=>p.locator('[data-a="go"][data-v="gm"]:visible').first().click();
 const close=async p=>{let b=p.locator('#md button[data-a="netnoticereturn"]:visible');if(await b.count())await b.last().click();if(await p.locator('#md:not([hidden]) .mbox').count())await p.evaluate(()=>SW.mc());};
 const shot=async(p,name)=>{if(process.env.UI_SHOTS)await p.screenshot({path:process.env.UI_SHOTS+'/'+name+'.jpg',type:'jpeg',quality:75});};
 const geometry=async(p,label)=>{const a=await p.evaluate(()=>({w:innerWidth,doc:document.documentElement.scrollWidth,modal:document.querySelector('#md .mbox')?.scrollWidth,client:document.querySelector('#md .mbox')?.clientWidth}));assert.ok(a.doc<=a.w+1,label+': '+JSON.stringify(a));if(a.modal&&a.client)assert.ok(a.modal<=a.client+2,label+' modal '+JSON.stringify(a));};
 async function sheet(p,id){await p.evaluate(id=>{SW.ui.tab='cmb';SW.act.open(id);},id);await p.locator('[data-a="tab"][data-t="cmb"]:visible').first().click();}
 async function dock(p){const a=p.locator('[data-dock-btn="combat-summons"]:visible');assert.ok(await a.isEnabled());assert.match((await a.innerText())+' '+(await a.getAttribute('title'))+' '+(await a.getAttribute('aria-label')),/Союзники/);await a.click();}
 async function undock(p){await p.locator('[data-dock-x]:visible').click();}
 for(const [p] of peers){await p.evaluate(()=>SW.wire248.presence());await guestOrder(p);await request(p);}await hostOrder();await update();
 const ids=await h.evaluate(()=>SW.S.gm.combat.map(e=>({id:e.id,name:e.name,n:e.npcRef?.npcId,ref:e.summonRef,atk:e.atk?.length})));
 console.log('Fighter fixtures',JSON.stringify(ids));
 const foe=ids.find(x=>x.n==='enemy250').id,npc=ids.find(x=>x.n==='npc-drake').id,ally=ids.find(x=>x.n==='ordinary250').id,localAlly=ids.find(x=>x.n==='npc-ordinary250').id,none=ids.find(x=>x.n==='noattack256').id;
 const ownSummon=ids.find(x=>x.ref==='local-summon250')?.id,guestSummon=ids.find(x=>x.ref==='guest-summon250')?.id;assert.ok(ownSummon&&guestSummon,'Both real summons must enter roster');
 const masterCard=id=>h.locator('[data-gcard="'+id+'"]'),guestCard=(p,id)=>p.locator('#gm-guest-order [data-gcard="guest:RECV0248:'+id+'"]'),attack=card=>card.locator('[data-a="quickAttack250"]');
 async function button(card,enabled){await card.waitFor();const btn=attack(card);assert.equal(await btn.count(),1,await card.innerText());assert.ok(await btn.isVisible());assert.equal(await btn.isEnabled(),enabled,await card.innerText());if(!enabled)assert.equal(await btn.getAttribute('disabled'),'');}
 async function absent(card){assert.equal(await attack(card).count(),0);}
 async function shock(id,value){
   if(!value&&await h.locator('#shock-dialog260').isVisible()){
     await h.locator('#shock-roll260').fill('8');
     await h.locator('[data-a="shockAnswer260"][data-choice="roll"]').click();
   }else{
     await masterCard(id).locator('[data-a="gststate"]').click();
     const flag=h.locator('#md input[data-c="gmstate"][data-k="shaken"]');
     if(await flag.isChecked()!==value)await flag.click();
   }
   await update();
   const done=h.locator('#md button.btn.bg[data-a="mclose"]');
   if(await done.isVisible())await done.click();
   await update();
   assert.equal(await h.evaluate(id=>SW.isShaken(SW.S.gm.combat.find(e=>e.id===id)),id),value);
 }
 const powerFold=p=>p.locator('#md details[data-compact-fold^="quick264-powers:"]');
 const gearFold=p=>p.locator('#md details[data-compact-fold^="quick264-gear:"]');
 async function showFold(group){if(await group.count()&&!await group.evaluate(el=>el.open))await group.locator('summary').click();}
 async function card(id,rank){await h.locator('[data-a="gpick"][data-id="'+id+'"]:visible').click();await h.locator('#pc-r').selectOption(rank);await h.locator('[data-a="pcok"]').click();}
 const gmView=async p=>{assert.deepEqual(await p.evaluate(()=>[SW.ui.v,SW.ui.id,SW.cur()?.id||null]),['gm',null,null]);};
 async function bolt(p,rowName,damage){await showFold(powerFold(p));await p.locator('.quick-choice250').filter({hasText:'Стрела'}).click();await gmView(p);await p.locator('[data-a="castapply"][data-id="bolt"]').click();
 const row=p.locator('#power-targets252 .target-card252').filter({has:p.getByRole('checkbox',{name:rowName+' · стрела 1',exact:true})});await row.locator('[data-bolt-shot252="1"]').check();await row.locator('[id^="net-bolt-roll-"][id$="-1"]').fill('8');await row.locator('[id^="net-hit-"]').fill(String(damage));await p.locator('#net-power-final').check();await geometry(p,'Bolt');if(p!==h)await readyPC(p);await p.locator('[data-a="netpowerapply"]').click();await p.locator('[data-a="netpowerapply"]').waitFor({state:'hidden',timeout:8000});await gmView(p);}
 async function readyPC(p){for(let i=0;i<8;i++){await p.evaluate(()=>SW.wire248.presence());await update();if(await p.evaluate(()=>SW.net.online.battleAttackReady('RECV0248')))return;}throw Error('PC snapshot not acknowledged');}
 const active=()=>h.evaluate(()=>SW.S.gm.combat.filter(e=>SW.netRoundActive(e)).map(e=>e.id));
 const next=async()=>{await h.locator('[data-a="gnext"]:visible').click();await update();};



 if(process.env.SPEED266==='network'){
   h.setDefaultTimeout(15000);g1.setDefaultTimeout(15000);
   await h.evaluate(({ally,ownSummon})=>{
     const D=SW;
     for(const id of [ally,ownSummon]){
       const e=D.S.gm.combat.find(x=>x.id===id);
       e.protectionEffects266=[{id:'raise-'+id,powerId:'quickness',raises:1,remain:1}];
       if(id===ally)e.protectionEffects266.push({id:'run-'+id,powerId:'speed',raises:1,remain:3});
     }
     D.save();D.render(true);
   },{ally,ownSummon});
   await g1.evaluate(()=>{
     const D=SW,c=D.get('hero-one');
     c.cmb.atks=1;D.netApplyTimedPower(c,'quickness',8,'');D.netApplyTimedPower(c,'speed',8,'');
     D.touch(c);D.wire248.presence();
   });
   await update();
   await h.locator('.gm-more summary').click();
   await h.locator('[data-a="netdeckvirtual"]:visible').click();
   await h.evaluate(()=>{
     const D=SW,r=D.S.rooms[0],deck=r.initiative,tail=[43,30,27,48,0];
     deck.pool=deck.pool.filter(x=>!tail.includes(x)).concat(tail);
     D.save();
   });
   await h.locator('[data-a="gmdeal"]:visible').click();
   const hands=()=>h.evaluate(ids=>{
     const D=SW,r=D.S.rooms[0];
     return ids.map(id=>{const e=D.S.gm.combat.find(x=>x.id===id),key=D.gmGroupKey(e),hand=D.initHand(r.initiative,key);
       return {key,card:e.card?.r,drawn:hand?.drawn,solo:D.mobilityOwnCard266(e)};
     });
   },['fighter-one',ally,ownSummon,npc,foe,guestSummon]);
   const before=await hands();
   assert.equal(new Set(before.slice(0,3).map(x=>x.key)).size,3);
   assert.equal(before[0].solo,false);
   for(const i of [1,2]){assert.equal(before[i].solo,true);assert.ok(before[i].drawn.some(x=>x>=24));}
   assert.ok(before.slice(0,3).some(x=>x.drawn.length>1&&x.drawn.includes(0)));
   await next();await update();
   const ownRow=()=>state(g1).then(x=>x.view.data.order.find(e=>e.id==='fighter-one'));
   assert.deepEqual((await ownRow()).mobility266,{speed:2,quickness:2,run:0,canRun:false,wait:false});
   assert.equal((await state(g2)).view.data.order.find(e=>e.id==='fighter-one').mobility266,undefined);
   assert.equal((await ownRow()).active,true);
   const count=()=>g1.evaluate(()=>{const c=SW.get('hero-one');return [c.combat.actions,c.res.pp];});
   for(const expected of [[1,19],[2,18]]){
     await readyPC(g1);
     await attack(guestCard(g1,'fighter-one')).click();
     await bolt(g1,'Противник',0);
     await update();
     assert.deepEqual(await count(),expected);
   }
   await button(guestCard(g1,'fighter-one'),false);
   assert.equal(await h.evaluate(()=>SW.S.rooms[0].battleDamageRequests.filter(x=>x.powerId==='bolt').length),2);
   const allyRow=()=>state(g1).then(x=>x.view.data.order.find(e=>e.id===ally));
   for(let i=0;i<9&&!(await allyRow()).active;i++)await next();
   assert.equal((await allyRow()).active,true);
   const run=guestCard(g1,ally).locator('[data-a="statblockRun266"]');
   await run.click();await update();
   assert.equal((await allyRow()).mobility266.run,2);
   assert.equal(await run.count(),0);
   await h.reload();await h.waitForFunction(()=>window.SW?.wire248);
   await h.evaluate(()=>SW.wire248.setup('host','master',SW.S.rooms[0]));
   await hostOrder();await request(g1);await update();
   assert.equal((await allyRow()).mobility266.run,2);
   assert.deepEqual(await hands(),before);
   await h.evaluate(()=>{SW.S.rooms[0].battleDamageMode='approval';SW.save();SW.render(true);});
   await update();
   async function allyStrike(value){
     await readyPC(g1);
     await attack(guestCard(g1,ally)).click();
     await g1.locator('.quick-choice250').filter({hasText:'Удар'}).click();
     await g1.locator('#ally-target').selectOption(foe);
     await g1.locator('#ally-hit').fill(String(value));await g1.locator('#ally-damage').fill('0');
     await g1.locator('#ally-final').check();
     await g1.locator('[data-a="netallyattackok"]').click();await update();
   }
   await allyStrike(12);
   assert.equal((await allyRow()).mobility266.wait,true);
   await button(guestCard(g1,ally),false);
   await h.locator('.gm-more summary').click();
   await h.locator('.gm-more [data-a="netrequests244"][data-role="host"]').click();
   await h.locator('#battle-requests244 [data-a="netdamageaccept"]').first().click();
   await close(h);await update();
   assert.equal((await allyRow()).mobility266.wait,false);
   await button(guestCard(g1,ally),true);
   await allyStrike(1);
   await button(guestCard(g1,ally),false);
   const allyReceipts=()=>h.evaluate(id=>SW.S.rooms[0].battleDamageRequests.filter(x=>x.sourceFighter266===id).map(x=>x.status),ally);
   assert.deepEqual(await allyReceipts(),['applied','applied']);
   assert.equal(protectionPackets.length,2);
   await deliver(h,protectionPackets);await update();
   assert.deepEqual(await allyReceipts(),['applied','applied']);
   for(let i=0;i<10&&await h.evaluate(()=>SW.S.rooms[0].battleRound.phase==='active');i++)await next();
   assert.equal(await h.evaluate(()=>SW.S.rooms[0].battleRound.phase),'finished');
   await next();
   assert.deepEqual((await hands()).slice(1,3).map(x=>x.solo),[false,false]);
   assert.deepEqual(errors,[]);assert.deepEqual(warnings,[]);
   console.log('PASS b266 controlled network: actor-specific 8+ deck, own ally and summon cards, private snapshots, repeat cast, owned ally free run, sequential attacks, replay, F5 and return to shared initiative after expiry');
   return;
 }
 if(process.env.PROTECTION266){
   const hp=()=>h.evaluate(()=>{const D=SW,r=D.S.rooms[0];return D.S.gm.combat.map(e=>({id:e.id,active:D.netRoundActive(e),stats:e.netRef&&D.netBattleInfo(e)?.stats,local:D.get(e.fromChar||'')?.res.effects}));});
   const known=p=>state(p).then(s=>s.view.data.order.find(e=>e.id==='fighter-one').directTargets266);
   const privateId='invisible-fixture266';
   const old=await h.evaluate(()=>{
     const c=SW.get('npc-caster'),d=SW.dv(c),id=SW.uid();
     c.res.effects.push({id,powerId:'deflection',remain:3,bonuses:{parry:2}});
     const next=SW.dv(c);
     return {parry:d.parry,after:next.parry,armor:d.arm,afterArmor:next.arm,shield:SW.defensePowerInfo266(c.res.effects).shield};
   });
   assert.deepEqual(old,{parry:old.parry,after:old.parry,armor:old.armor,afterArmor:old.armor,shield:2});
   await h.evaluate(()=>SW.touch(SW.get('npc-caster')));
   await g2.evaluate(id=>{const c=SW.get('hero-two');c.res.effects.push({id,powerId:'invisibility',name:'Невидимость',remain:3,raises:0});SW.touch(c);},privateId);
   await g2.evaluate(()=>SW.wire248.presence());await update();
   await card('fighter-one','Т');await card(foe,'К');await card(npc,'Д');await card('fighter-two','3');await card(none,'2');await next();await readyPC(g1);
   assert.ok(!(await known(g1)).includes('fighter-two'));
   assert.doesNotMatch(JSON.stringify((await state(g1)).view.data),/invisible-fixture266|defense266/);
   assert.ok((await hp()).find(x=>x.id==='fighter-two').stats.defense266.invisible);
   const selectProtection=()=>masterCard('fighter-two').locator('[data-a="protectionOrder266"]').click();
   async function notice(value){await selectProtection();await h.locator('#protection-attacker266').selectOption('fighter-one');await h.locator('#protection-roll266').fill(String(value));await h.locator('[data-a="protectionSight266"][data-state="roll"]').click();await close(h);await update();}
   await notice(7);assert.ok(!(await known(g1)).includes('fighter-two'));
   await notice(8);assert.ok(!(await known(g1))|| (await known(g1)).includes('fighter-two'));
   const stateFor=source=>h.evaluate(source=>{const r=SW.S.rooms[0],sourceRow=SW.S.gm.combat.find(e=>e.id===source),target=SW.S.gm.combat.find(e=>e.id==='fighter-two');return SW.attackProtection266(r,sourceRow,target,false);},source);
   assert.deepEqual(await stateFor('fighter-one'),{allowed:true,penalty:4});
   const otherActors=[ally,localAlly,foe,npc,ownSummon,guestSummon];
   for(const id of otherActors)assert.deepEqual(await stateFor(id),{allowed:false,penalty:0});
   await notice(7);assert.deepEqual(await stateFor('fighter-one'),{allowed:true,penalty:4});
   await h.reload();await h.waitForFunction(()=>window.SW?.wire248);
   await h.evaluate(()=>{SW.wire248.setup('host','master',SW.S.rooms[0]);});
   await hostOrder();await request(g1);await update();
   assert.deepEqual(await stateFor('fighter-one'),{allowed:true,penalty:4});
   assert.deepEqual(await stateFor(ally),{allowed:false,penalty:0});
   async function shoot(label,id,roll){
     await readyPC(g1);
     await attack(guestCard(g1,'fighter-one')).click();
     await g1.locator('.quick-choice250').filter({hasText:label}).click();
     await g1.locator('[data-net-shot="0"]').selectOption(id);
     await g1.locator('#net-roll-0').fill(String(roll));await g1.locator('#net-hit-0').fill('9');
     await g1.locator('#net-final-0').check();await geometry(g1,'protection shot');
     await g1.locator('[data-a="nettargetapply"]').click();await update();
   }
   await g1.setViewportSize({width:320,height:844});
   await shoot(/лазерный пистолет/i,npc,7);
   const receipts=()=>h.evaluate(()=>SW.S.rooms[0].battleDamageRequests.map(x=>({target:x.target,outcome:x.attackOutcome,noDamage:x.noDamage})));
   assert.deepEqual((await receipts()).at(-1),{target:npc,outcome:'miss',noDamage:true});
   await shoot(/лазерный пистолет/i,'fighter-two',9);
   assert.deepEqual((await receipts()).at(-1),{target:'fighter-two',outcome:'miss',noDamage:true});
   assert.equal(await g2.evaluate(()=>SW.isShaken(SW.get('hero-two'))),false);
   const beforeReplay=await receipts();assert.equal(protectionPackets.length,2);
   await deliver(h,protectionPackets);await update();assert.deepEqual(await receipts(),beforeReplay);
   await g2.evaluate(()=>{const c=SW.get('hero-two');c.res.effects[0]={id:'raised-fixture266',powerId:'invisibility',name:'Невидимость',remain:3,raises:1};SW.touch(c);SW.wire248.presence();});await update();
   assert.deepEqual(await stateFor('fighter-one'),{allowed:false,penalty:0});
   await notice(9);assert.deepEqual(await stateFor('fighter-one'),{allowed:false,penalty:0});
   await notice(10);assert.deepEqual(await stateFor('fighter-one'),{allowed:true,penalty:0});
   await selectProtection();assert.match(await h.locator('#md').innerText(),/Внимание −6/);await geometry(h,'GM notice desktop');
   await h.locator('#protection-attacker266').selectOption('fighter-one');
   await h.locator('[data-a="protectionSight266"][data-state="clear"]').click();await close(h);await update();
   assert.deepEqual(await stateFor('fighter-one'),{allowed:true,penalty:0});
   assert.deepEqual(await stateFor(ally),{allowed:false,penalty:0});
   await g2.evaluate(()=>{const c=SW.get('hero-two');c.res.effects=[];SW.touch(c);SW.wire248.presence();});await update();
   for(const id of otherActors)assert.deepEqual(await stateFor(id),{allowed:true,penalty:0});
   assert.deepEqual(errors,[]);assert.deepEqual(warnings,[]);
   console.log('PASS b266: legacy migration, GM private Notice, per-actor sight+F5, protected miss vs NPC and remote PC, replacement, special sense, removal and mobile UI');
   return;
 }
 if(process.env.RELEASE265){
   const memo=card=>card.locator('[data-a="orderMemo265"]');
   const reload=p=>p.locator('#md .quick-reload265');
   const mtext=p=>p.locator('#order-memo-live265').innerText();
   const gear=p=>p.locator('#md details[data-compact-fold^="quick264-gear:"]');
   const local=(p,id,uid,ammo)=>p.evaluate(({id,uid,ammo})=>{
     const c=SW.get(id);
     return [c.ge.find(g=>g.uid===uid).mag,c.ge.find(g=>g.uid===ammo)?.left||0,c.combat.actions];
   },{id,uid,ammo});
   await g1.evaluate(()=>{
     const c=SW.get('hero-one');
     c.ge.find(g=>g.uid==='pc-laser').mag=20;
     c.ge.find(g=>g.uid==='pc-grenade').slot='belt';
     c.summoned[0].remain=1;
     c.ge.push({uid:'quick-cell265',id:'battery',qty:1,left:2,slot:'belt'},
       {uid:'bag-cell265',id:'battery',qty:1,left:10,slot:''});
     c.res.effects=[{id:'one265',name:'Личный эффект',remain:1,desc:'Проверяемое усиление',bonuses:{parry:1}},
       {id:'two265',name:'Замедление проверки',remain:2,desc:'Проверяемое ослабление',bonuses:{pace:-2}}];
     SW.touch(c);
   });
   await h.evaluate(()=>{
     const c=SW.get('npc-caster');
     c.ge=[{uid:'npc-rifle265',id:'laserRifle',qty:1,slot:'hands',mag:22,magMax:24},
       {uid:'npc-cell265',id:'battery',qty:1,left:4,slot:'belt'}];
     c.res.effects=[{id:'private265',name:'Закрытый эффект ведущего',remain:2,desc:'Памятка ведущего'}];
     SW.touch(c);SW.render(true);
   });
   await card('fighter-one','Т');await card(npc,'К');await card(foe,'Д');await card('fighter-two','3');await card(none,'2');await next();await readyPC(g1);
   for(const width of [320,390,1280]){
     await g1.setViewportSize({width,height:844});await geometry(g1,'order memo '+width);
     const own=guestCard(g1,'fighter-one');
     if(!(await own.evaluate(el=>el.classList.contains('collapsed'))))await own.locator('.ghead').click({position:{x:6,y:6}});
     assert.equal(await memo(own).locator('b').innerText(),'3');
     await memo(own).click();await geometry(g1,'memo '+width);
     assert.match(await mtext(g1),/Личный эффект.*последний раунд/s);
     assert.match(await mtext(g1),/Замедление проверки.*Шаг -2/s);await close(g1);
   }
   for(const [p,card] of [[g2,guestCard(g2,'fighter-one')],[g1,guestCard(g1,npc)],[g1,guestCard(g1,foe)],[g1,guestCard(g1,ally)]]){
     assert.equal(await memo(card).locator('b').count(),0);
     await memo(card).click();assert.doesNotMatch(await mtext(p),/Закрытый эффект|Личный эффект|Замедление проверки/);await close(p);
   }
   assert.doesNotMatch(JSON.stringify((await state(g2)).view.data),/Закрытый эффект|Личный эффект|Замедление проверки/);
   await memo(masterCard(npc)).click();assert.match(await mtext(h),/Закрытый эффект/);await close(h);
   await memo(guestCard(g1,guestSummon)).click();assert.match(await mtext(g1),/Срок существования/);await close(g1);
   await memo(masterCard(ownSummon)).click();assert.match(await mtext(h),/Срок существования/);await close(h);
   await g1.setViewportSize({width:320,height:844});
   await attack(guestCard(g1,'fighter-one')).click();
   await gear(g1).locator('summary').click();assert.match(await gear(g1).innerText(),/Боезапас:.*2/);
   assert.doesNotMatch(await gear(g1).innerText(),/Боезапас:.*12/);
   assert.equal(await gear(g1).locator('button[data-id*="quick-cell265"]').count(),0);
   assert.match(await g1.locator('#md .quick-hand264').first().innerText(),/20\/24 · запас 2/);
   await g1.locator('#md .mf [data-a="mclose"]').click();
   assert.deepEqual(await local(g1,'hero-one','pc-laser','quick-cell265'),[20,2,0]);
   await attack(guestCard(g1,'fighter-one')).click();await reload(g1).click();await readyPC(g1);await close(g1);
   assert.deepEqual(await local(g1,'hero-one','pc-laser','quick-cell265'),[22,0,1]);
   await attack(guestCard(g1,'fighter-one')).click();
   assert.ok(await reload(g1).isDisabled());assert.match(await reload(g1).innerText(),/быстром доступе/);await close(g1);
   await g1.reload();await g1.waitForFunction(()=>window.SW?.wire248);await guest(g1,'one',true);await guestOrder(g1);await request(g1);await update();
   assert.deepEqual(await local(g1,'hero-one','pc-laser','quick-cell265'),[22,0,1]);assert.equal(await memo(guestCard(g1,'fighter-one')).locator('b').innerText(),'3');
   await guestCard(g1,'fighter-one').locator('[data-a="netguestturn"]:not([data-action])').click();await update();
   assert.equal(await memo(guestCard(g1,'fighter-one')).locator('b').innerText(),'2');
   await memo(guestCard(g1,'fighter-one')).click();assert.doesNotMatch(await mtext(g1),/Личный эффект/);assert.match(await mtext(g1),/Замедление.*последний раунд/s);await close(g1);
   for(let i=0;i<5&&!(await active()).includes(npc);i++)await next();
   await g1.waitForFunction(()=>!SW.get('hero-one').summoned.some(s=>s.id==='guest-summon250'));
   await update();assert.equal(await memo(guestCard(g1,'fighter-one')).locator('b').innerText(),'1');
   await attack(masterCard(npc)).click();assert.equal(await h.locator('#md .quick-hand264').count(),1);
   assert.equal(await reload(h).count(),1);await reload(h).click();
   assert.deepEqual(await local(h,'npc-caster','npc-rifle265','npc-cell265'),[24,2,1]);
   assert.ok(await reload(h).isDisabled());assert.match(await reload(h).innerText(),/Магазин полон/);await close(h);
   assert.deepEqual(errors,[]);assert.deepEqual(warnings,[]);
   console.log('PASS b265 controlled: compact ammo, PC partial reload, NPC two-handed/full, debit and F5, private and shared memo, expiry, 320/390/1280');
   return;
 }
 if(process.env.ACTIONS264){
   const powers=p=>p.locator('#md details[data-compact-fold^="quick264-powers:"]');
   const gear=p=>p.locator('#md details[data-compact-fold^="quick264-gear:"]');
   const row=(p,a,uid,slot)=>p.locator('#md [data-a="quickAttackSelect250"]').filter({hasText:/.+/}).and(p.locator('[data-id='+JSON.stringify(JSON.stringify([a,uid,slot]))+']'));
   const show=async d=>{if(!(await d.evaluate(e=>e.open)))await d.locator('summary').click();};
   const data=(p,id)=>p.evaluate(id=>{const c=SW.get(id);return {atks:c.cmb.atks,actions:c.combat.actions,pp:c.res.pp,slots:c.ge.map(g=>[g.uid,g.slot]),wo:c.res.wo};},id);
   await g1.evaluate(()=>{const c=SW.get('hero-one');c.ge.find(g=>g.uid==='pc-grenade').slot='belt';c.ge.push({uid:'quick-dagger',id:'dagger',qty:1,slot:'belt'},{uid:'bag-dagger',id:'dagger',qty:1,slot:''},{uid:'quick-potion',id:'potionHeal',qty:1,left:1,slot:'belt'});SW.touch(c);});
   await card('fighter-one','Т');await card(npc,'К');await card(foe,'Д');await card('fighter-two','3');await card(none,'2');await next();await readyPC(g1);
   await button(guestCard(g1,'fighter-one'),true);await attack(guestCard(g1,'fighter-one')).click();await geometry(g1,'PC actions 390');
   assert.equal(await g1.locator('#md .quick-hand264').count(),2);await show(powers(g1));await show(gear(g1));
   assert.ok(await row(g1,'casthand','healing','hand2').isEnabled());assert.ok(await row(g1,'casthand','summonAlly','hand2').isVisible());
   assert.ok(await row(g1,'takehand','quick-dagger','hand2').isEnabled());assert.equal(await row(g1,'takehand','bag-dagger','hand2').count(),0);
   assert.ok(await row(g1,'quickuse','quick-potion','').isEnabled());assert.ok(await row(g1,'useammo','pc-grenade','').isEnabled());
   await g1.setViewportSize({width:320,height:844});await geometry(g1,'PC actions 320');await shot(g1,'b264-pc');
   const before=await data(g1,'hero-one');await g1.locator('#md [data-a="quickPlan264"][data-id="1"]').click();await readyPC(g1);await attack(guestCard(g1,'fighter-one')).click();
   assert.equal((await data(g1,'hero-one')).atks,before.atks+1);await show(gear(g1));await show(powers(g1));
   await row(g1,'casthand','healing','hand2').click();await gmView(g1);assert.ok(await g1.locator('[data-a="castapply"][data-id="healing"]').isVisible());await close(g1);
   assert.equal((await data(g1,'hero-one')).pp,before.pp);await attack(guestCard(g1,'fighter-one')).click();await show(gear(g1));await row(g1,'takehand','quick-dagger','hand2').click();await readyPC(g1);await attack(guestCard(g1,'fighter-one')).click();
   assert.equal((await data(g1,'hero-one')).actions,before.actions+1);assert.ok((await data(g1,'hero-one')).slots.some(x=>x[0]==='quick-dagger'&&x[1]==='hand2'));await show(powers(g1));
   assert.ok(await row(g1,'casthand','healing','').isDisabled());assert.ok(await g1.locator('#md [data-a="quickPlan264"][data-id="1"]').isDisabled());await show(gear(g1));await row(g1,'quickuse','quick-potion','').click();await gmView(g1);await readyPC(g1);await g1.locator('[data-a="consapply"]').click();await update();assert.equal((await data(g1,'hero-one')).actions,before.actions+2);assert.ok(!(await data(g1,'hero-one')).slots.some(x=>x[0]==='quick-potion'));await close(g1);
   await g1.locator('#gm-guest-order [data-gcard="guest:RECV0248:fighter-one"] [data-a="netguestturn"]:not([data-action])').click();await update();for(let j=0;j<5&&!(await active()).includes(npc);j++)await next();
   await button(masterCard(npc),true);await attack(masterCard(npc)).click();await show(powers(h));assert.ok(await row(h,'casthand','bolt','').isDisabled());assert.equal(await h.locator('#md .quick-hand264').count(),2);await geometry(h,'NPC actions');await close(h);
   await h.evaluate(()=>{const c=SW.get('npc-caster');c.ge.find(g=>g.uid==='npc-dagger').slot='belt';SW.touch(c);SW.render(true);});await attack(masterCard(npc)).click();await show(powers(h));assert.ok(await row(h,'casthand','bolt','hand1').isEnabled());await shot(h,'b264-npc');
   const beforeNPC=await data(h,'npc-caster'),twoTgh=await g2.evaluate(()=>SW.dv(SW.get('hero-two')).tough);await bolt(h,'two',twoTgh+1);await update();assert.ok(await g2.evaluate(()=>SW.isShaken(SW.get('hero-two'))));const afterNPC=await data(h,'npc-caster');assert.equal(afterNPC.pp,beforeNPC.pp-1);assert.equal(afterNPC.actions,beforeNPC.actions+1);
   assert.deepEqual(errors,[]);console.log('PASS b264: PC/NPC live actions, free hand, gear, fold, plan, exact hand transfer, potion, no overflow');return;
 }
 if(process.env.SHOCK260){
   const dialog=p=>p.locator('#shock-dialog260');
   async function confirm(p,value){
     await dialog(p).waitFor({timeout:10000});
     await p.locator('#shock-roll260').fill(String(value));
     await p.locator('[data-a="shockAnswer260"][data-choice="roll"]').click();
     if(p!==h)await update();
   }
   const guestShock=()=>g1.evaluate(()=>{const c=SW.get('hero-one');return {sh:SW.isShaken(c),ben:c.res.ben,actions:c.combat.actions,gated:!SW.canAct(c)};});
   const fighter=id=>h.evaluate(id=>{const e=SW.S.gm.combat.find(x=>x.id===id);return {sh:SW.isShaken(e),ben:e.ben};},id);
   const clearFighter=id=>h.evaluate(id=>{const e=SW.S.gm.combat.find(x=>x.id===id);return !SW.isShaken(e);},id);
   const finishGuest=async(id)=>{
     await guestCard(g1,id).locator('[data-a="netguestturn"]:not([data-action])').click();
     await update();
   };

   if(process.env.SHOCK260==='deferred'){
     await card(foe,'Т');await card('fighter-one','К');await card(npc,'Д');await card('fighter-two','3');await card(none,'2');
     await next();
     await masterCard(foe).locator('[data-a="netmasterhold"][data-action="hold"]').click();
     await update();
     assert.equal(await dialog(h).count(),0);
     await shock(foe,true);
     assert.equal(await dialog(h).count(),0);
     await masterCard(foe).locator('[data-a="netmasterhold"][data-action="resume"]').click();
     await dialog(h).waitFor({timeout:10000});
     await confirm(h,8);
     assert.ok(await clearFighter(foe));
     await button(masterCard(foe),true);
     assert.deepEqual(errors,[]);
     console.log('PASS Shaken acquired on hold, mandatory check only on resuming the turn');
     return;
   }
   await h.evaluate(ids=>{
     for(const id of ids){const e=SW.S.gm.combat.find(x=>x.id===id);e.sh=true;e.states=[...(e.states||[]),'shaken'];}
     const c=SW.get('npc-caster');c.res.sh=true;c.states=['shaken'];c.at.spirit=10;
     SW.save();SW.render(true);
   },[foe,npc,ally,localAlly,ownSummon,guestSummon]);
   // Start on a different screen and recover the same outstanding request after F5.
   await g1.locator('[data-a="go"][data-v="list"]:visible').first().click();
   await card('fighter-one','Т');await card(foe,'К');await card(npc,'Д');await card('fighter-two','3');await card(none,'2');
   await next();
   if(process.env.SHOCK260==='baseline'){
     assert.equal(await dialog(g1).count(),0);
     assert.equal((await guestShock()).sh,true);
     console.log('BASE b259: active Shaken PC receives no recovery dialog away from combat');
     return;
   }
   await dialog(g1).waitFor({timeout:10000});
   assert.match(await dialog(g1).innerText(),/Характер d8.*d6 ДК/);
   assert.match(await dialog(g1).innerText(),/Раны −1.*Усталость −1.*Боевая закалка \+2/);
   await geometry(g1,'mandatory Shock 390');
   assert.equal(await dialog(g2).count(),0);
   await g1.evaluate(()=>SW.wire248.disconnect());
   await g1.locator('#shock-roll260').fill('12');
   await g1.locator('[data-a="shockAnswer260"][data-choice="roll"]').click();
   assert.equal((await guestShock()).sh,true);
   await g1.evaluate(()=>SW.wire248.reconnect());await update();
   assert.ok(await dialog(g1).isVisible());
   await g1.reload();await g1.waitForFunction(()=>window.SW?.wire248);
   await guest(g1,'one',true);await guestOrder(g1);await request(g1);await update();
   await dialog(g1).waitFor({timeout:10000});

   if(process.env.SHOCK260==='late'){
     const ben=(await guestShock()).ben;
     holdShock260=true;
     await g1.locator('[data-a="shockAnswer260"][data-choice="personal"]').click();
     await update();
     assert.equal(duplicateShock.length,1);
     if(!await h.locator('[data-a="netbattleend"]:visible').count())await h.locator('.gm-more>summary').click();
     await h.locator('[data-a="netbattleend"]:visible').first().click();
     await h.locator('[data-a="netbattleendconfirm244"]').click();await update();
     holdShock260=false;
     await deliver(h,duplicateShock);await update();
     const packet=JSON.parse(duplicateShock[0].text);
     assert.equal(await h.evaluate(id=>SW.S.rooms[0].battleReceipts.find(row=>row.id===id)?.result,packet.id),'denied');
     assert.equal((await guestShock()).ben,ben);
     assert.equal((await guestShock()).sh,true);
     assert.equal((await state(g1)).view.data.round,null);
     assert.equal(await dialog(g1).count(),0);
     assert.deepEqual(errors,[]);assert.deepEqual(warnings,[]);
     console.log('PASS late actual coin command after force end denied without effect or debit');
     return;
   }
   if(process.env.SHOCK260==='coin'){
     await confirm(g1,3);
     await dialog(g1).waitFor({state:'hidden',timeout:10000});
     assert.equal((await guestShock()).sh,true);
     const ben=(await guestShock()).ben;
     await guestCard(g1,'fighter-one').locator('[data-a="shockOpen260"]').click();
     await g1.locator('[data-a="shockAnswer260"][data-choice="personal"]').click();
     await update();
     assert.deepEqual(await guestShock(),{sh:false,ben:ben-1,actions:0,gated:false});
     await update();
     assert.equal((await guestShock()).ben,ben-1);
     assert.ok(duplicateShock.length>=2);
     await deliver(h,duplicateShock);await update();
     assert.equal((await guestShock()).ben,ben-1);
     await g1.reload();await g1.waitForFunction(()=>window.SW?.wire248);await guest(g1,'one',true);await request(g1);await update();
     assert.equal((await guestShock()).ben,ben-1);assert.equal(await dialog(g1).count(),0);
     assert.deepEqual(errors,[]);assert.deepEqual(warnings,[]);
     console.log('PASS Shaken PC, failed check then personal coin, one debit on duplicates and F5');
     return;
   }
   await confirm(g1,4);
   await dialog(g1).waitFor({state:'hidden',timeout:10000});
   assert.deepEqual(await guestShock(),{sh:false,ben:3,actions:0,gated:true});
   await g1.reload();await g1.waitForFunction(()=>window.SW?.wire248);
   await guest(g1,'one',true);await guestOrder(g1);await request(g1);await update();
   assert.equal(await dialog(g1).count(),0);assert.equal((await guestShock()).gated,true);
   await button(guestCard(g1,'fighter-one'),false);
   await finishGuest('fighter-one');
   const allyIds=[ally,guestSummon];
   for(let i=0;i<2;i++){
     await dialog(g1).waitFor({timeout:10000});
     assert.doesNotMatch(await dialog(g1).innerText(),/ДК/);
     const pending=(await state(g1)).view.data.order.filter(e=>e.owned&&e.shock260?.pending);
     const title=(await g1.locator('#md h3').innerText()).replace('Выход из Шока · ','');
     const id=pending.find(e=>e.name===title).id;
     assert.ok(allyIds.includes(id));
     await confirm(g1,8);assert.ok(await clearFighter(id));
   }
   for(const id of allyIds)await finishGuest(id);
   // The master's ordinary extra fails, then uses a coin from the GM pool.
   await dialog(h).waitFor({timeout:10000});assert.match(await h.locator('#md h3').innerText(),/Противник/);
   assert.doesNotMatch(await dialog(h).innerText(),/ДК/);
   const pool=await h.evaluate(()=>SW.S.gm.ben);
   await confirm(h,3);assert.equal((await fighter(foe)).sh,true);await button(masterCard(foe),false);
   await masterCard(foe).locator('.ghead').click();
   await masterCard(foe).locator('[data-a="shockOpen260"]').click();
   await h.locator('[data-a="shockAnswer260"][data-choice="master"]').click();
   assert.equal((await fighter(foe)).sh,false);assert.equal(await h.evaluate(()=>SW.S.gm.ben),pool-1);
   await next();
   await dialog(h).waitFor({timeout:10000});assert.match(await dialog(h).innerText(),/Характер d10.*d6 ДК/);
   await confirm(h,8);assert.equal(await h.evaluate(()=>SW.isShaken(SW.get('npc-caster'))),false);
   await button(masterCard(npc),true);
   await attack(masterCard(npc)).click();
   await h.locator('.quick-choice250').filter({hasText:'Кинжал'}).click();
   await h.locator('[data-net-shot="0"]').selectOption(foe);
   await h.locator('#net-roll-0').fill('12');await h.locator('#net-hit-0').fill('0');await h.locator('#net-final-0').check();
   await h.locator('[data-a="nettargetapply"]').click();
   assert.equal(await h.evaluate(()=>SW.get('npc-caster').combat.actions),1);
   await next();
   await dialog(h).waitFor({timeout:10000});
   const localPending=(await h.locator('#md h3').innerText()).includes('Личный призыв')?ownSummon:localAlly;
   await confirm(h,8);assert.ok(await clearFighter(localPending));
   await dialog(h).waitFor({timeout:10000});
   await h.locator('[data-a="shockEnd260"]').click();
   assert.match(await h.locator('#md').innerText(),/Выход из Шока/);
   await h.locator('[data-a="netbattleendconfirm244"]').click();await update();
   assert.equal((await state(g1)).view.data.round,null);
   assert.equal((await guestShock()).gated,false);
   assert.deepEqual(errors,[]);assert.deepEqual(warnings,[]);
   console.log('PASS Shaken PC success with free actions only, F5, two owned actors, GM coin, full NPC raise, forced finish');
   return;
 }
 if(process.env.PC_FOCUS){
   await g1.evaluate(()=>{const c=SW.get('hero-one');c.ge.find(g=>g.uid==='pc-grenade').slot='belt';SW.touch(c);});
   await card('fighter-one','Т');await card(foe,'К');await card(npc,'Д');await card('fighter-two','3');await card(none,'2');await next();await readyPC(g1);
   await button(guestCard(g1,'fighter-one'),true);await absent(guestCard(g2,'fighter-one'));await absent(masterCard('fighter-one'));
   for(const w of [320,390,1280]){await g1.setViewportSize({width:w,height:844});await attack(guestCard(g1,'fighter-one')).click();await showFold(powerFold(g1));await geometry(g1,'active PC choices '+w);assert.ok(await powerFold(g1).getByRole('button',{name:/Стрела/}).isEnabled());await g1.locator('#md [data-a="mclose"]').last().click();}
   await g1.setViewportSize({width:320,height:844});await attack(guestCard(g1,'fighter-one')).click();await g1.locator('.quick-choice250').filter({hasText:/лазерный пистолет/i}).click();await gmView(g1);
   const target=process.env.NEUTRAL?none:foe,foeTgh=await h.evaluate(id=>SW.S.gm.combat.find(x=>x.id===id).tgh,target);
   await g1.locator('[data-net-shot="0"]').selectOption(target);await g1.locator('#net-roll-0').fill('20');await g1.locator('#net-hit-0').fill(String(foeTgh+1));await g1.locator('#net-final-0').check();await geometry(g1,'weapon 320');
   await readyPC(g1);await g1.locator('[data-a="nettargetapply"]').click();await update();await gmView(g1);assert.deepEqual(await g1.evaluate(()=>[SW.get('hero-one').combat.actions,SW.get('hero-one').ge.find(x=>x.uid==='pc-laser').mag]),[1,23],JSON.stringify(await g1.evaluate(()=>({toasts:testToasts.slice(-8),md:document.querySelector('#md')?.innerText,outbox:SW.S.netAttackOutbox}))));assert.ok(await h.evaluate(id=>SW.isShaken(SW.S.gm.combat.find(x=>x.id===id)),target));
   await readyPC(g1);await attack(guestCard(g1,'fighter-one')).click();await showFold(gearFold(g1));await g1.locator('.quick-choice250').filter({hasText:/гранат/i}).click();await gmView(g1);assert.ok(await g1.locator('#gr-throw').count());await geometry(g1,'grenade 320');await g1.locator('#md [data-a="mclose"]').last().click();assert.equal(await g1.evaluate(()=>SW.get('hero-one').ge.find(x=>x.uid==='pc-grenade').qty),2);
   // Deliberate fixture depletion (not a user operation) before a new chooser.
   await g1.evaluate(()=>{const c=SW.get('hero-one');c.res.pp=0;c.ge.find(x=>x.uid==='pc-laser').mag=0;SW.touch(c);SW.render(true);});await readyPC(g1);await attack(guestCard(g1,'fighter-one')).click();
   await showFold(powerFold(g1));await showFold(gearFold(g1));
   for(const name of [/Стрела/,/Взрыв/])assert.ok(await powerFold(g1).getByRole('button',{name}).isDisabled());
   assert.equal(await g1.locator('#md .quick-choice250').filter({hasText:/лазерный пистолет/i}).count(),0);
   assert.match(await gearFold(g1).innerText(),/гранат/i);
   await g1.locator('#md [data-a="mclose"]').last().click();
   // Only the authoritative snapshot's gear permission may expose the area item.
   // Change the controlled guest fixture's permission; then send the normal
   // full sheet/presence and request the master's actual snapshot.
   await g1.evaluate(()=>{window.testRoom.rights.gear=false;SW.touch(SW.get('hero-one'));});
   await readyPC(g1);await request(g1);await update();assert.equal((await state(g1)).view.data.gearForAreaWeapons,false);
   if(await attack(guestCard(g1,'fighter-one')).isEnabled()){await attack(guestCard(g1,'fighter-one')).click();await showFold(gearFold(g1));assert.doesNotMatch(await gearFold(g1).innerText(),/гранат/i);await g1.locator('#md [data-a="mclose"]').last().click();}
   await g1.evaluate(()=>SW.wire248.disconnect());await button(guestCard(g1,'fighter-one'),false);
   for(const p of [h,g1,g2])assert.equal(await p.locator('#ft:visible').count(),0,await p.locator('#ft').innerText());assert.deepEqual(errors,[]);assert.deepEqual(warnings,[]);
   console.log('PASS PC focus '+(process.env.NEUTRAL?'neutral':'foe')+': real damage from weapon, grenade window from accessible stock, no charge on cancel, depleted weapon action omitted and powers disabled, private gear excluded, disconnected disabled, geometry, rights, no fatal or JS errors');return;
 }
 if(process.env.PC_ROUND){
   // One deliberately short, actual round: PC first, held enemy, Drake's
   // full NPC group last. This avoids repeating the already verified enemy
   // and NPC physical/magical checks.
   await card('fighter-one','Т');await card(foe,'К');await card('fighter-two','Д');await card(none,'3');await card(npc,'2');await next();await readyPC(g1);
   const phase=()=>h.evaluate(()=>SW.S.rooms[0].battleRound.phase),label=()=>h.locator('[data-a="gnext"]:visible').innerText();
   await button(guestCard(g1,'fighter-one'),true);await absent(guestCard(g2,'fighter-one'));await attack(guestCard(g1,'fighter-one')).click();const pp=await g1.evaluate(()=>SW.get('hero-one').res.pp),drakeTgh=await h.evaluate(()=>SW.dv(SW.get('npc-caster')).tough);
   await bolt(g1,'Дрейк',drakeTgh+1);await update();assert.deepEqual(await g1.evaluate(()=>[SW.get('hero-one').combat.actions,SW.get('hero-one').res.pp]),[1,pp-1],JSON.stringify(await g1.evaluate(()=>testToasts.slice(-8))));assert.ok(await h.evaluate(()=>SW.isShaken(SW.get('npc-caster'))));await gmView(g1);console.log('PASS PC Bolt actual NPC shock and one PP/action, same order');
   await readyPC(g1);await attack(guestCard(g1,'fighter-one')).click();await showFold(powerFold(g1));await g1.locator('.quick-choice250').filter({hasText:'Стрела'}).click();const stalePP=await g1.evaluate(()=>SW.get('hero-one').res.pp);assert.match(await guestCard(g1,'fighter-one').locator('[data-a="netguestturn"]:not([data-action])').innerText(),/Завершить ход/);
   await next();if(await g1.locator('[data-a="castapply"]').count())await g1.locator('[data-a="castapply"]').click();await gmView(g1);assert.equal(await g1.evaluate(()=>SW.get('hero-one').res.pp),stalePP);await close(g1);console.log('PASS stale caster dialog rejected without debit');
   await button(guestCard(g1,guestSummon),true);await attack(guestCard(g1,guestSummon)).click();assert.ok(await g1.locator('.quick-choice250').count());await close(g1);
   await shock(ally,true);await button(guestCard(g1,ally),false);await shock(ally,false);await button(guestCard(g1,ally),true);await absent(guestCard(g2,ally));
   await attack(guestCard(g1,ally)).click();assert.equal(await g1.locator('.quick-choice250').count(),2);await g1.locator('.quick-choice250').filter({hasText:'Удар'}).click();await g1.locator('#ally-target').selectOption(foe);await g1.locator('#ally-hit').fill('12');await g1.locator('#ally-damage').fill('0');await g1.locator('#ally-final').check();await readyPC(g1);await g1.locator('[data-a="netallyattackok"]').click();await update();await button(guestCard(g1,ally),false);assert.ok(await h.evaluate(id=>SW.S.rooms[0].battleRound.allyAttacks.includes(id),ally));
   await guestCard(g1,ally).locator('.gstatus [data-a="netguestturn"][data-id="'+ally+'"]:not([data-action])').click();await update();assert.ok((await state(g1)).view.data.order.find(e=>e.id===ally).completed);
   for(let i=0;i<5&&!(await active()).includes(foe);i++)await next();assert.ok((await active()).includes(foe));console.log('PASS guest bodyguard actual attack once, summon after owner, rights and shock gates');
   await masterCard(foe).locator('[data-a="netmasterhold"][data-action="hold"]').click();await update();assert.match(await label(),/Завершить ход/);
   for(let i=0;i<8&&!(await active()).includes(npc);i++)await next();assert.ok((await active()).includes(npc));
   await h.locator('#shock-roll260').fill('8');await h.locator('[data-a="shockAnswer260"][data-choice="roll"]').click();
   assert.equal(await h.evaluate(()=>SW.isShaken(SW.get('npc-caster'))),false);assert.match(await label(),/Завершить ход/);
   await masterCard(foe).locator('[data-a="netmasterhold"][data-action="resume"]').click();await update();assert.ok((await active()).includes(foe));assert.match(await label(),/Завершить ход/);await next();assert.ok((await active()).includes(npc));assert.match(await label(),/Завершить ход/);
   await next();assert.ok(!(await active()).includes(npc));assert.equal(await phase(),'active');const finished=[];
   for(let i=0;i<5&&await phase()==='active';i++){const ids=await active(),text=await label();finished.push({ids,text});assert.equal(text.includes('Завершить раунд'),ids.length===1);await next();}
   assert.equal(await phase(),'finished');assert.ok(finished.some(x=>x.ids.includes(localAlly)));console.log('PASS deferred and restored turn, Drake then his ally/summon and final member label',JSON.stringify(finished));
   for(const p of [h,g1,g2])assert.equal(await p.locator('#ft:visible').count(),0,await p.locator('#ft').innerText());assert.deepEqual(errors,[]);assert.deepEqual(warnings,[]);console.log('PASS no page, fatal banner or protocol errors');return;
 }
 for(const id of [foe,npc,localAlly,ownSummon])await button(masterCard(id),false);
 for(const id of [ally,guestSummon,'fighter-one',none])await absent(masterCard(id));
 for(const id of [ally,guestSummon])await button(guestCard(g1,id),false);
 for(const id of [ally,guestSummon,npc,ownSummon])await absent(guestCard(g2,id));await button(guestCard(g1,'fighter-one'),false);await button(guestCard(g2,'fighter-two'),false);await absent(guestCard(g2,'fighter-one'));
 for(const w of [320,390,1280]){await h.setViewportSize({width:w,height:844});await geometry(h,'GM '+w);await g1.setViewportSize({width:w,height:844});await geometry(g1,'PC '+w);await button(masterCard(npc),false);await button(guestCard(g1,ally),false);await button(guestCard(g1,'fighter-one'),false);}
 await h.setViewportSize({width:1280,height:844});await g1.setViewportSize({width:390,height:844});
 console.log('PASS permanently visible disabled before turn, actual NPC/foe/ordinary/summons, foreign and no-attack hidden, all widths');
 await card(foe,'Т');await card(npc,'К');await card('fighter-one','Д');await card('fighter-two','2');await card(none,'3');await next();assert.ok((await active()).includes(foe));
 await button(masterCard(foe),true);await button(masterCard(npc),false);await shock(foe,true);await button(masterCard(foe),false);
 // Re-check direct stale action as well as native disabled status.
 await h.evaluate(id=>SW.act.quickAttack250(id,{dataset:{role:'master',code:'recovery248'}}),foe);assert.equal(await h.locator('.quick-choice250').count(),0);await shock(foe,false);await button(masterCard(foe),true);
 await attack(masterCard(foe)).click();assert.equal(await h.locator('.quick-choice250').count(),2);assert.match(await h.locator('#md').innerText(),/Драка d10/);assert.match(await h.locator('#md').innerText(),/Сила d12 \+ d8/);assert.doesNotMatch(await h.locator('#md').innerText(),/d6 ДК/);await h.locator('.quick-choice250').filter({hasText:'Коготь'}).click();await h.locator('#master-attack-target224').selectOption('fighter-two');await h.locator('#master-attack-roll224').fill('12');await h.locator('#master-attack-dmg224').fill('0');await h.locator('[data-a="netmasterattackapply224"]').click();await update();await button(masterCard(foe),false);
 console.log('PASS master enemy shock disables action; choice uses real dice and after actual attack remains disabled');
 await next();assert.ok((await active()).includes(npc));await button(masterCard(npc),true);await shock(npc,true);await button(masterCard(npc),false);await shock(npc,false);await button(masterCard(npc),true);await button(masterCard(localAlly),true);await button(masterCard(ownSummon),false);
 await attack(masterCard(npc)).click();await showFold(powerFold(h));assert.match(await h.locator('#md').innerText(),/d6 ДК/);assert.ok(await powerFold(h).getByRole('button',{name:/Стрела/}).isDisabled());assert.match(await powerFold(h).innerText(),/1 ОС/);await h.locator('.quick-choice250').filter({hasText:/лазерный пистолет/i}).click();assert.ok(await h.locator('#net-weapon-draft').count());await gmView(h);assert.match(await h.locator('#md').innerText(),/d6 ДК/);await geometry(h,'actual NPC weapon dialog');
 const tgh=await h.evaluate(id=>SW.S.gm.combat.find(x=>x.id===id).tgh,foe);await h.locator('[data-net-shot="0"]').selectOption(foe);await h.locator('#net-roll-0').fill('12');await h.locator('#net-hit-0').fill(String((tgh||5)+1));await h.locator('#net-final-0').check();await h.locator('[data-a="nettargetapply"]').click();await update();assert.deepEqual(await h.evaluate(()=>[SW.get('npc-caster').combat.actions,SW.get('npc-caster').ge.find(x=>x.uid==='npc-laser').mag]),[1,23]);assert.ok(await h.evaluate(id=>SW.isShaken(SW.S.gm.combat.find(x=>x.id===id)),foe),'actual hit must change target');
 await gmView(h);await button(masterCard(npc),true);
 await h.evaluate(()=>{const c=SW.get('npc-caster');c.ge.find(g=>g.uid==='npc-dagger').slot='belt';SW.touch(c);SW.render(true);});
 await attack(masterCard(npc)).click();const npcPP=await h.evaluate(()=>SW.get('npc-caster').res.pp);const twoTgh=await g2.evaluate(()=>SW.dv(SW.get('hero-two')).tough);await bolt(h,'two',twoTgh+1);await update();assert.ok(await g2.evaluate(()=>SW.isShaken(SW.get('hero-two'))),'NPC Bolt changed remote PC');assert.deepEqual(await h.evaluate(()=>[SW.get('npc-caster').combat.actions,SW.get('npc-caster').res.pp]),[2,npcPP-1]);assert.ok(await h.evaluate(()=>SW.S.rooms[0].battleDamageRequests.some(x=>x.powerId==='bolt'&&x.sender==='Дрейк')));await button(masterCard(npc),false);
 console.log('PASS Дрейк: real hand weapon and Bolt, actual target shock, one ammo, one PP and action each, exhausted budget disabled');
 await next();await button(masterCard(npc),false);await button(masterCard(ownSummon),true);await attack(masterCard(ownSummon)).click();assert.ok(await h.locator('.quick-choice250').count());await close(h);await button(masterCard(localAlly),true);await attack(masterCard(localAlly)).click();assert.equal(await h.locator('.quick-choice250').count(),2);await close(h);
 console.log('PASS Master summons wait for owner then enable, local ally opens existing attack choices');
 for(const p of [h,g1,g2])assert.equal(await p.locator('#ft:visible').count(),0,await p.locator('#ft').innerText());
 assert.deepEqual(errors,[]);assert.deepEqual(warnings,[]);console.log('PASS NPC/foe no page, fatal banner or protocol errors');
 }finally{await b.close();server.close();}}
run().catch(e=>{console.error(e);process.exitCode=1;server.close();});
