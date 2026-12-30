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
 await h.evaluate(matrix=>{const D=SW,r={id:'recovery248',code:'RECV0248',name:'Recovery',players:[],npcs:[],battleVisible:true,battleDamageMode:'auto'};D.S.rooms=[r];D.partyInit(r);
 r.party.presence=[];r.party.locations=[{id:'camp248',name:'Лагерь проверки',type:'camp',status:'active',permanent:true,night:0,food:0,supplies:'own',sleep:'',healing:'',services:'',creator243:{master:true}}];
 for(const did of ['one','two']){r.players.push({did,heroId:'hero-'+did,heroName:did,name:did,build:Number(SW_BUILD),heroRights:{wo:true,sh:true,fa:true,gear:did==='one'}});r.party.presence.push({did,hero:'hero-'+did,site:'camp248'});const e=D.gmMake(did,'','',true,'');e.id='fighter-'+did;e.netRef={roomId:r.id,did,heroId:'hero-'+did};e.side='hero';D.S.gm.combat.push(e);}
 const c=D.norm(D.mk());c.id='npc-caster';c.name='Дрейк';c.locked=true;c.hostCampaign={roomId:r.id,role:'npc'};c.ed=[{id:'ab_magic',count:1}];c.pw=D.PW.map(p=>({id:p.id}));c.xp=100;c.sk.spellcasting=8;c.res.pp=100;c.res.wo=2;c.woundAges=[0,0];D.S.chars.push(c);const fighter=D.gmMake(c.name,'','',true,c.id);fighter.side='hero';r.npcs.push({id:'npc-drake',heroId:c.id,heroMode:'link',fighter});D.act.netnpcadd('npc-drake',{dataset:{room:r.id}});
 if(matrix){const e=D.gmMake('Третья цель','','',true,'');e.side='hero';r.npcs.push({id:'extra-252',fighter:e});D.act.netnpcadd('extra-252',{dataset:{room:r.id}});}
 D.wire248.setup('host','master',r);D.save();D.render(true);},!!process.env.TARGETS252);
 async function guest(p,did,reload){if(reload)await p.waitForFunction(did=>window.SW?.get&&SW.get('hero-'+did)&&SW.partyInit,did,{timeout:20000});await p.evaluate(({did,reload})=>{const D=SW,r={code:'RECV0248',roomId:'recovery248',masterDid:'master',master:'Master',masterBuild:String(SW_BUILD),name:'Recovery',rulesRev:1,rulesHave:1,rulesData:{rules:D.cp(D.S.rules),states:{},sig:D.rulesSig()},roster:[],allowMaster:true,rights:{wo:true,sh:true,fa:true,gear:did==='one'}};let c=D.get('hero-'+did);if(!reload){c=D.norm(D.mk());c.id='hero-'+did;c.name=did;c.locked=true;c.money=10000;c.ge=[];c.ed=[{id:'ab_magic',count:1}];c.pw=Object.values(D.PW||{}).map(p=>({id:p.id}));if(!c.pw.length)c.pw=D.PW.map(p=>({id:p.id}));c.xp=100;c.sk.spellcasting=8;c.res.pp=100;c.res.wo=2;c.woundAges=[0,0];c.rulesSig=r.rulesData.sig;D.S.chars=[c];if(!D.bindCampaignHero(c,r))throw Error('binding');D.touch(c);}D.wire248.setup('guest',did,r);D.ui.tab='cmb';D.act.open(c.id);}, {did,reload});}
 await guest(g1,'one',false);await guest(g2,'two',false);
 const peers=[[g1,'one'],[g2,'two']],drain=p=>p.evaluate(()=>SW.wire248.drain()),deliver=(p,packets)=>p.evaluate(x=>x.forEach(m=>SW.wire248.receive(m)),packets),state=p=>p.evaluate(()=>SW.wire248.state());
 async function pump(wait=0){if(wait)await h.waitForTimeout(wait);let idle=0;for(let i=0;i<20;i++){let count=0;for(const [p] of peers){const packets=await drain(p);count+=packets.length;if(packets.length){await deliver(h,packets);const dup=packets.filter(m=>m.t==='battleCmd'&&JSON.parse(m.text).type==='powerBatch');if(dup.length)await deliver(h,dup);}}await h.waitForTimeout(95);const replies=await drain(h);count+=replies.length;for(const [p,did] of peers){const packets=replies.filter(m=>m.to===did);if(packets.length)await deliver(p,packets);}idle=count?0:idle+1;if(idle>=6)break;}}
 async function update(){await pump(580);}
 async function request(p){await p.evaluate(()=>SW.wire248.request());}
 const hostOrder=()=>h.locator('[data-a="go"][data-v="gm"]:visible').first().click(),guestOrder=p=>p.locator('[data-a="go"][data-v="gm"]:visible').first().click();
 const hostState=()=>h.evaluate(()=>{const r=SW.S.rooms[0];return {round:r.battleRound||null,epoch:r.battleEpoch,ended:r.battleEndedEpoch,rows:SW.S.gm.combat.map(e=>({id:e.id,name:e.name,turn:e.netTurnSerial,summon:e.netSummonSerial,card:e.card})),view:SW.netBattleSnapshot(r,'one')};});
 async function card(id,rank){await h.locator('[data-a="gpick"][data-id="'+id+'"]:visible').click();await h.locator('#pc-r').selectOption(rank);await h.locator('[data-a="pcok"]').click();}
 async function start(){await card('fighter-one','Т');if(await h.locator('[data-a="gpick"][data-id="fighter-two"]:visible').count())await card('fighter-two','2');for(const id of await h.locator('[data-a="gpick"]:visible').evaluateAll(es=>es.map(e=>e.dataset.id))){if(!['fighter-one','fighter-two'].includes(id))await card(id,process.env.TARGETS252&&(await hostState()).rows.find(row=>row.id===id)?.name==='Дрейк'?'5':'3');}await h.locator('[data-a="gnext"]:visible').click();assert.equal((await hostState()).round.phase,'active');await update();}
 async function finish(force=false,flush=true){if(!await h.locator('[data-a="netbattleend"]:visible').count())await h.locator('.gm-more>summary').click();await h.locator('[data-a="netbattleend"]:visible').first().click();assert.equal(await h.locator('[data-a="netbattleendconfirm244"]').innerText(),force?'Завершить принудительно':'Завершить');await h.locator('[data-a="netbattleendconfirm244"]').click();assert.equal((await hostState()).round,null);if(flush)await update();}

 async function openSheet(p,id){await p.evaluate(id=>{SW.ui.tab='cmb';SW.act.open(id);},id);await p.locator('[data-a="tab"][data-t="cmb"]:visible').first().click();}
 async function cast(p,power){const selector=p.locator('select[data-c="handpower"][data-n="hand1"]:visible');await selector.selectOption(power);await p.locator('[data-a="casthand"][data-n="hand1"][data-id="'+power+'"]:visible').click();return await p.locator('#md').innerText();}
 for(const [p] of peers){await guestOrder(p);await request(p);}
 await hostOrder();await update();

 const shot=async(p,name)=>{if(process.env.POWER_SCREENSHOTS)await p.screenshot({path:process.env.POWER_SCREENSHOTS+'/'+name+'.jpg',type:'jpeg',quality:75});};
 const close=p=>p.locator('#md button[data-a="mclose"]').last().click();

 const clickApply=async(p,id,target)=>{
   if(id!=='bolt'){await p.locator('#cp-roll').fill('8');await p.locator('#cp-final').check();}
   await p.locator('[data-a="castapply"][data-id="'+id+'"]').click();
   if(target){
     if(id==='bolt'){
       const row=await p.evaluate(id=>(SW.netTargetRows(SW.cur())?.b?.data?.order||[]).find(e=>e.id===id)?.name,target);
       await p.locator('#power-targets252 .target-card252').filter({hasText:row}).locator('[data-bolt-shot252="1"]').check();
     }else await p.locator('[data-target-id252="'+target+'"]').check();
   }
 };
 const heal=async(p,id,target)=>{let txt=await cast(p,id);assert.doesNotMatch(txt,/Цель кампании/i);assert.equal(await p.locator('#cp-self').isChecked(),false);await clickApply(p,id,target);assert.equal(await p.locator('[data-net-target]:checked').count(),1);assert.equal(await p.locator('#net-heal-confirm').count(),0);if(p!==h){for(let i=0;i<6;i++){await p.evaluate(()=>SW.wire248.presence());await update();if(await p.evaluate(()=>SW.net.online.battleAttackReady('RECV0248')))break;}}await p.locator('[data-a="netpowerapply"]').click();};
 const pp=p=>p.evaluate(()=>SW.cur().res.pp),wo=(p,id)=>p.evaluate(id=>SW.get(id).res.wo,id);

 if(process.env.RIGHTS_ONLY==='1'){
   await h.evaluate(()=>{SW.S.gm.combat=[];SW.S.rooms[0].battleVisible=false;SW.save();});await update();await request(g1);await update();
   let data=(await state(g1)).view.data;assert.equal(data.round,null);assert.ok(data.peacePower249.some(e=>e.name==='two'&&e.state===undefined));assert.ok(!data.peacePower249.some(e=>e.name==='Дрейк'));
   await h.evaluate(()=>{SW.S.rooms[0].players.find(x=>x.did==='two').heroRights.wo=false;SW.save();});
   // Only the caster exchanges messages after the authoritative permission is revoked.
   await request(g1);for(let i=0;i<15;i++){let p=await drain(g1);if(p.length)await deliver(h,p);await h.waitForTimeout(100);let q=(await drain(h)).filter(m=>m.to==='one');if(q.length)await deliver(g1,q);}
   assert.ok(!(await state(g1)).view.data.peacePower249.some(e=>e.name==='two'));
   await openSheet(g1,'hero-one');await g1.locator('select[data-c="handpower"][data-n="hand1"]:visible').selectOption('healing');await shot(g1,'00-hand-healing-button');await g1.locator('[data-a="casthand"][data-n="hand1"][data-id="healing"]:visible').click();assert.doesNotMatch(await g1.locator('#md').innerText(),/Цель кампании/i);
   let before=await pp(g1);assert.equal(await g1.locator('#cp-mode253').inputValue(),'target');await clickApply(g1,'healing','peace-p:one:hero-one');for(let i=0;i<6;i++){await g1.evaluate(()=>SW.wire248.presence());await update();if(await g1.evaluate(()=>SW.net.online.battleAttackReady('RECV0248')))break;}await g1.locator('[data-a="netpowerapply"]').click();await update();assert.equal(await pp(g1),before-3);assert.equal(await wo(g1,'hero-one'),0);
   before=await pp(g1);await cast(g1,'bolt');assert.equal(await g1.locator('#cp-mode253 option').count(),2);assert.equal(await pp(g1),before);await close(g1);
   console.log('PASS peaceful targets: private wound state absent, hidden NPC absent, revoked recipient absent; explicit self heal and two modes without spend on cancel');
   assert.deepEqual(errors,[]);return;
 }
 await start();
 const ledger=()=>h.evaluate(()=>SW.S.rooms[0].battleDamageRequests||[]);
 const action=p=>p.evaluate(()=>SW.cur().combat.actions);
 const targetId=async(p,name)=>{await clickApply(p,'healing');return p.locator('#power-targets252 .target-card252').filter({hasText:name}).locator('[data-target-id252]').getAttribute('data-target-id252');};
 const roster=await h.evaluate(()=>SW.S.gm.combat.map(e=>({id:e.id,name:e.name})));
 const npcId=roster.find(e=>e.name==='Дрейк').id;
 const catalogue=await h.evaluate(()=>SW.PW.map(p=>({id:p.id,cat:p.cat,rg:p.rg})));
 const excluded=new Set(['beastFriend','zombie','summonAlly','shapeChange','divination','teleport']);
 async function matrix(p,who){
   let before=await pp(p),acts=await action(p),count=0;
   for(const power of catalogue){
     if(count%5===0){await request(g1);await update();console.log(who+' matrix '+count+'/'+catalogue.length);}
     const first=await cast(p,power.id);
     if(!/Применить:/.test(first))throw Error(who+' first route '+power.id+' '+JSON.stringify(await p.evaluate(()=>({boot:SW_BOOT_ERRORS,toast:document.body.innerText.slice(-600)}))));
     if(!excluded.has(power.id)){
       assert.doesNotMatch(first,/Цель кампании/i);
       if(power.id!=='bolt'){await p.locator('#cp-roll').fill('8');await p.locator('#cp-final').check();}
       if(power.id==='boostLower')await p.locator('#cp-choice').selectOption('boost:at:strength');
       if(power.id==='warriorGift'){const gift=await p.locator('#cp-choice optgroup[label="Доступные"] option').first().getAttribute('value');await p.locator('#cp-choice').selectOption(gift);}
       await p.locator('[data-a="castapply"][data-id="'+power.id+'"]').click();
       assert.match(await p.locator('#md').innerText(),/Цели ·/,who+' second route '+power.id);
       assert.ok(await p.locator('[data-net-target], [data-bolt-target252]').count()||await p.locator('#net-power-empty236').count(),who+' no rows '+power.id);
     }else{
       assert.equal(await p.locator('#cp-target249').count(),0,who+' special duplicate picker '+power.id);
     }
     await close(p);count++;
   }
   assert.equal(await pp(p),before);assert.equal(await action(p),acts);console.log('PASS '+who+' catalogue real hand clicks '+count+'; cancelled all without spend');
 }
 async function actual(p,id,target,configure){await cast(p,id);await clickApply(p,id,target);if(configure)await configure(p);await p.locator('[data-a="netpowerapply"]').click();}

 if(process.env.TARGETS252){
   const mode=process.env.TARGETS252;
   const cases=mode==='a'?[
     {counts:[3],cost:3},{counts:[2,1],cost:3},{counts:[1,1,1],cost:3}
   ]:mode==='two'?[{counts:[2],cost:2}]:[
     {counts:[1],cost:1},{counts:[1,1],cost:2},{counts:[1],cost:2,boost:true}
   ];
   for(const [p,hero,role,width] of [[g1,'hero-one','PC',mode==='a'?320:390],[h,'npc-caster','NPC',1280]]){
     await p.setViewportSize({width,height:844});
     await openSheet(p,hero);
     for(let i=1;i<cases.length;i++)await p.locator('[data-a="atks"][data-n="1"]:visible').click();
     await update();
     for(const [number,example] of cases.entries()){
       const witnessHit=mode==='a'?number===0:number===1;
       const names=role==='PC'?['two','Дрейк','Третья цель']:['one','two','Третья цель'];
       const pre=await cast(p,'bolt');
       assert.doesNotMatch(pre,/цель кампании|выбрать на следующем шаге/i);
       await clickApply(p,'bolt');
       const form=p.locator('#power-targets252');
       assert.equal(await p.locator('#net-bolt-wild252, [name="bolt-wild252"]').count(),0);
       assert.match(await p.locator('#net-bolt-help252').innerText(),/d6 ДК/);
       assert.equal(await form.locator('details:visible').count(),0);
       if(example.boost)await p.locator('#net-bolt-mode252').selectOption('boost');
       if(number===0){
         const toggle=form.locator('.bolt-pick252 input:not(:disabled)').first();
         const visual=()=>toggle.evaluate(e=>{const s=getComputedStyle(e.nextElementSibling),i=getComputedStyle(e.nextElementSibling,'::before'),r=e;return {bg:s.backgroundColor,outline:s.outlineStyle,mask:i.maskImage,w:r.offsetWidth,h:r.offsetHeight};});
         const off=await visual();assert.equal(off.bg,'rgb(23, 47, 42)');assert.equal(off.w,38);assert.equal(off.h,38);assert.match(off.mask,/data:image/);
         await toggle.focus();await toggle.press('Space');assert.ok(await toggle.isChecked());
         const on=await visual();assert.equal(on.bg,'rgb(89, 76, 44)');assert.equal(on.outline,'solid');
         await toggle.press('Space');assert.equal(await toggle.isChecked(),false);
       }
       for(const [i,count] of example.counts.entries()){
         const card=form.locator('.target-card252').filter({hasText:names[i]});
         for(let shot=1;shot<=count;shot++){
           await card.locator('[data-bolt-shot252="'+shot+'"]').check();
           const roll=card.locator('[id^="net-bolt-roll-"][id$="-'+shot+'"]');
           const miss=shot===count&&i===example.counts.length-1&&!example.boost;
           await roll.fill(miss?'3':'8');
           if(!miss)await card.locator('[id^="net-hit'+(shot===1?'':shot)+'-"]').fill(witnessHit&&i===0&&shot===1?'8':'0');
         }
         const summary=card.locator('summary').first(),first=card.locator('[id^="net-bolt-roll-"][id$="-1"]');
         const value=await first.inputValue();await summary.click();await summary.click();assert.equal(await first.inputValue(),value);
         if(number===0&&i===0){const toggle=card.locator('[data-bolt-shot252="1"]');await toggle.uncheck();assert.equal(await first.isVisible(),false);await toggle.check();assert.equal(await first.inputValue(),value);}
       }
       if(number===0)await shot(p,'b258-'+role+'-'+width);
       if(example.boost){
         assert.equal(await form.locator('[data-bolt-target252]:disabled').first().evaluate(e=>getComputedStyle(e.nextElementSibling).opacity),'0.42');
         if(process.env.POWER_SCREENSHOTS)await shot(p,'b258-boost-'+role+'-'+width);
         assert.equal(await form.locator('[data-bolt-target252]:disabled').count(),await form.locator('[data-bolt-target252]').count()-1);
         // Enter the final physical check only; no separate Wild Die input or assignment.
         await form.locator('[id^="net-bolt-roll-"]:visible').fill('5');
         await p.locator('#net-bolt-mode252').selectOption('normal');
         await p.locator('#net-bolt-mode252').selectOption('boost');
         assert.equal(await form.locator('[id^="net-bolt-roll-"]:visible').inputValue(),'5');
       }
       assert.match(await p.locator('#net-power-plan236').innerText(),new RegExp('ОС: '+example.cost));
       assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth||document.querySelector('#md .mb').scrollWidth>document.querySelector('#md .mb').clientWidth+1),false);
       await p.locator('#net-power-final').check();
       await update();
       const ppBefore=await pp(p),actionBefore=await action(p),priorIds=new Set((await ledger()).map(row=>row.id));
       await p.locator('[data-a="netpowerapply"]').click();
       await p.locator('[data-a="netpowerapply"]').waitFor({state:'hidden',timeout:8000});
       await update();
       assert.equal(await pp(p),ppBefore-example.cost);
       assert.equal(await action(p),actionBefore+1);
       const newRows=(await ledger()).filter(row=>!priorIds.has(row.id));
       assert.equal(newRows.length,example.counts.reduce((sum,n)=>sum+n,0));
       assert.deepEqual(names.slice(0,example.counts.length).map(name=>newRows.filter(row=>row.name===name).length),example.counts);
       assert.equal(newRows.filter(row=>row.noDamage).length,example.boost?0:1,
         JSON.stringify(newRows.map(row=>({name:row.name,roll:row.attackRoll,damage:row.damage,outcome:row.attackOutcome,noDamage:row.noDamage}))));
       if(example.boost)assert.equal(newRows[0].attackRoll,5);
       if(witnessHit){
         const recipient=role==='PC'?g2:g1,recipientId=role==='PC'?'hero-two':'hero-one';
         assert.equal(await recipient.evaluate(id=>SW.get(id).res.sh,recipientId),true);
       }
       console.log('PASS '+role+' Bolt '+example.counts.join('+')+(example.boost?' strengthened':'')+' at '+width+'px');
     }
     if(role==='PC'){
       await guestOrder(g1);
       await g1.locator('[data-a="netguestturn"][data-id="fighter-one"]:not([data-action])').click();
       await update();
     }
   }
   assert.deepEqual(errors,[]);
   return;
 }
 let before,pt;
 if(process.env.REPLAY_ONLY!=='1'){await openSheet(g1,'hero-one');for(let i=0;i<4;i++)await g1.locator('[data-a="atks"][data-n="1"]:visible').click();await update();
 if(process.env.MODES_ONLY==='1'){
   async function review(row){
     await hostOrder();if(!await h.locator('[data-a="netrequests244"][data-role="host"]:visible').count())await h.locator('.gm-more>summary').click();
     await h.locator('[data-a="netrequests244"][data-role="host"]:visible').first().click();await h.locator('#md [data-a="netdamageaccept"][data-id="'+row.id+'"]').click();await update();
     if(await h.locator('#md button[data-a="mclose"]').count())await close(h);
   }
   await h.evaluate(()=>{SW.S.rooms[0].battleDamageMode='approval';SW.save();});await update();await heal(g1,'healing','fighter-two');await update();
   let row=(await ledger()).find(x=>x.powerId==='healing');assert.equal(row.status,'pending');assert.equal(await wo(g2,'hero-two'),2);await review(row);assert.equal(await wo(g2,'hero-two'),0);await openSheet(g2,'hero-two');await shot(g2,'05-healed-recipient');console.log('PASS approval: hand Heal waits for actual master acceptance, then changes recipient');if(process.env.MIN_HEAL_ONLY==='1'){assert.deepEqual(errors,[]);return;}
   await h.evaluate(()=>{const r=SW.S.rooms[0];r.battleDamageMode='auto';r.battleAutomation={hits:true,damage:true,effects:false};SW.save();});await g2.evaluate(()=>{let c=SW.get('hero-two');c.res.wo=2;SW.touch(c);});await update();
   await heal(g1,'healing','fighter-two');await update();row=(await ledger()).filter(x=>x.powerId==='healing').at(-1);assert.equal(row.powerKind,'manual');assert.equal(row.status,'pending');await review(row);assert.equal(await wo(g2,'hero-two'),2);console.log('PASS disabled effects: hand Heal is manual, no automatic wound change');
   await h.evaluate(()=>{SW.S.rooms[0].battleAutomation={hits:true,damage:true,effects:true};SW.save();});await update();
   let costBefore=await pp(g1);await actual(g1,'bolt','fighter-two',async p=>{
     const two=p.locator('#md .net-campaign-card').filter({hasText:'two'}),npc=p.locator('#md .net-campaign-card').filter({hasText:'Дрейк'});
     await npc.locator('[data-bolt-shot252="1"]').check();await two.locator('[id^="net-bolt-roll-"][id$="-1"]').fill('8');await two.locator('[id^="net-hit-"]').fill('7');await npc.locator('[id^="net-bolt-roll-"][id$="-1"]').fill('3');await p.locator('#net-power-final').check();
   });await update();assert.equal(await pp(g1),costBefore-2);const bolts=(await ledger()).filter(x=>x.powerId==='bolt');assert.equal(bolts.length,2);assert.equal(new Set(bolts.map(x=>x.target)).size,2);assert.ok(bolts.some(x=>x.noDamage));console.log('PASS PC hand Bolt two distinct targets, individual hit/miss, one expense');
   costBefore=await pp(g1);await actual(g1,'blast','fighter-two',async p=>{const npc=p.locator('#md .net-campaign-card').filter({hasText:'Дрейк'});await npc.locator('[data-net-target]').check();await npc.locator('[id^="net-hit-"]').fill('0');await p.locator('#md .net-campaign-card').filter({hasText:'two'}).locator('[id^="net-hit-"]').fill('0');await p.locator('#net-power-final').check();});await update();assert.equal(await pp(g1),costBefore-2);assert.equal((await ledger()).filter(x=>x.powerId==='blast').length,2);console.log('PASS PC hand Blast separate results in template');
   await guestOrder(g1);await g1.locator('[data-a="netguestturn"][data-id="fighter-one"]:not([data-action])').click();await update();await openSheet(h,'npc-caster');await h.locator('[data-a="atks"][data-n="1"]:visible').click();
   await actual(h,'deflection','fighter-one');await update();assert.ok(await g1.evaluate(()=>SW.get('hero-one').res.effects.some(e=>e.powerId==='deflection')));await openSheet(g1,'hero-one');await shot(g1,'06-PC-shield-recipient');
   await cast(h,'boostLower');await h.locator('#cp-choice').selectOption('boost:at:strength');await clickApply(h,'boostLower','fighter-one');await h.locator('[data-a="netpowerapply"]').click();await update();assert.ok(await g1.evaluate(()=>SW.get('hero-one').res.effects.some(e=>e.powerId==='boostLower'&&e.steps===2)));console.log('PASS NPC hand Shield and Boost actual effects on remote PC');
   assert.deepEqual(errors,[]);return;
 }

 if(process.env.MATRIX!=='0')await matrix(g1,'PC');
 if(process.env.MATRIX==='only'){await guestOrder(g1);await g1.locator('[data-a="netguestturn"][data-id="fighter-one"]:not([data-action])').click();await update();await openSheet(h,'npc-caster');await matrix(h,'full NPC');assert.deepEqual(errors,[]);return;}
 before=await pp(g1);
 if(process.env.TAIL_ONLY!=='1'){await cast(g1,'healing');await shot(g1,'01-PC-hand-heal-picker');await close(g1);
 await heal(g1,'healing','fighter-two');
 await update();assert.equal(await pp(g1),before-3);assert.equal(await wo(g2,'hero-two'),0);console.log('PASS PC hand heal other PC');
 before=await pp(g1);await heal(g1,'healing',npcId);await update();assert.equal(await pp(g1),before-3);assert.equal(await wo(h,'npc-caster'),0);console.log('PASS PC hand heal full NPC');
 // For each extra real action declare a fresh normal local plan, not bypass wire.
 // Existing engine may permit several actions per turn; use a new round if not.
 await openSheet(g1,'hero-one');await cast(g1,'bolt');await clickApply(g1,'bolt','fighter-two');assert.equal(await g1.locator('[data-bolt-target252]:checked').count(),1);await shot(g1,'02-PC-bolt-targets');
 let row=g1.locator('#md .net-campaign-card').filter({hasText:'two'});await row.locator('[id^="net-bolt-roll-"][id$="-1"]').fill('8');await row.locator('[id^="net-hit-"]').fill('9');await g1.locator('#net-power-final').check();await update();before=await pp(g1);await g1.locator('[data-a="netpowerapply"]').click();await update();assert.equal(await pp(g1),before-1);console.log('PASS PC hand Bolt');
 await cast(g1,'boostLower');await g1.locator('#cp-choice').selectOption('boost:at:strength');await clickApply(g1,'boostLower','fighter-two');before=await pp(g1);await g1.locator('[data-a="netpowerapply"]').click();await update();assert.equal(await pp(g1),before-2);assert.ok(await g2.evaluate(()=>SW.get('hero-two').res.effects.some(e=>e.powerId==='boostLower'&&e.traitId==='strength'&&e.steps===2)));console.log('PASS boost target actual trait effect');
 before=await pp(g1);await actual(g1,'deflection','fighter-two');await update();assert.equal(await pp(g1),before-2);assert.ok(await g2.evaluate(()=>SW.get('hero-two').res.effects.some(e=>e.powerId==='deflection'&&e.raises===1&&e.remain===3)));console.log('PASS Shield actual timed state on target');}
 await guestOrder(g1);await g1.locator('[data-a="netguestturn"][data-id="fighter-one"]:not([data-action])').click();await update();
 await openSheet(h,'npc-caster');for(let i=0;i<4;i++)await h.locator('[data-a="atks"][data-n="1"]:visible').click();if(process.env.MATRIX!=='0')await matrix(h,'full NPC');
 if(process.env.TAIL_ONLY!=='1'){await cast(h,'healing');await shot(h,'03-NPC-hand-heal-picker');await close(h);
 let wounds=await wo(g1,'hero-one');before=await pp(h);await heal(h,'healing','fighter-one');await update();assert.equal(await pp(h),before-3);assert.equal(await wo(g1,'hero-one'),Math.max(0,wounds-2));console.log('PASS NPC Drake heals PC through authoritative delivery');
 await actual(h,'bolt','fighter-one',async p=>{let row=p.locator('#md .net-campaign-card').filter({hasText:'one'});await row.locator('[id^="net-bolt-roll-"][id$="-1"]').fill('8');await row.locator('[id^="net-hit-"]').fill('7');await p.locator('#net-power-final').check();});await update();
 assert.ok((await ledger()).some(x=>x.sender==='Дрейк'&&x.powerId==='bolt'&&x.status==='applied'));console.log('PASS NPC Bolt');
 await actual(h,'blast','fighter-one',async p=>{let row=p.locator('#md .net-campaign-card').filter({hasText:'one'});await row.locator('[id^="net-hit-"]').fill('9');await p.locator('#net-power-final').check();});await update();
 assert.ok((await ledger()).some(x=>x.sender==='Дрейк'&&x.powerId==='blast'&&x.status==='applied'));console.log('PASS NPC Blast');}
 await actual(h,'envProtection','fighter-one',async p=>{await p.locator('#net-power-note').fill('Защита от холода, срок по столу');});await update();
 let manual=(await ledger()).find(x=>x.sender==='Дрейк'&&x.powerId==='envProtection'&&x.status==='pending');assert.ok(manual);
 await hostOrder();if(!await h.locator('[data-a="netrequests244"][data-role="host"]:visible').count())await h.locator('.gm-more>summary').click();await h.locator('[data-a="netrequests244"][data-role="host"]:visible').first().click();await h.locator('#md [data-a="netdamageaccept"][data-id="'+manual.id+'"]').click();await update();assert.equal((await ledger()).find(x=>x.id===manual.id).status,'applied');if(await h.locator('#md button[data-a="mclose"]').count())await close(h);console.log('PASS narrative manual effect reviewed by master');
 await openSheet(h,'npc-caster');await cast(h,'boostLower');await h.locator('#cp-choice').selectOption('lower:at:strength');await clickApply(h,'boostLower','fighter-one');await h.locator('[data-a="netpowerapply"]').click();await update();
 if(!await g1.locator('#area-roll225:visible').count()){await guestOrder(g1);await update();if(!await g1.locator('#area-roll225:visible').count()){const def=g1.locator('[data-a="netareaguest225"]:visible');if(!await def.count())await g1.locator('[data-a="netrequests244"][data-role="guest"]:visible').first().click();await def.first().click();}}await g1.locator('#area-roll225').fill('4');await g1.locator('[data-a="netareaanswer225"]').click();await update();
 assert.ok(await g1.evaluate(()=>SW.get('hero-one').res.effects.some(e=>e.powerId==='boostLower'&&e.traitId==='strength'&&e.steps<0)));console.log('PASS separate real defense and lowering result');
 await hostOrder();await finish(false);
 await openSheet(g1,'hero-one');await cast(g1,'healing');pt=await targetId(g1,'two');await close(g1);
 before=await pp(g1);await heal(g1,'healing',pt);await update();assert.equal(await pp(g1),before-3);console.log('PASS peace PC healing using durable campaign operation');
 await openSheet(h,'npc-caster');await cast(h,'healing');pt=await targetId(h,'one');await close(h);
 before=await pp(h);await heal(h,'healing',pt);await update();assert.equal(await pp(h),before-3);console.log('PASS peace NPC healing');}else{await hostOrder();await finish(false);}
 // Actual peace campaign replay after F5, with no initiative roster.
 await h.evaluate(()=>{SW.S.gm.combat=[];SW.save();});await g2.evaluate(()=>{const c=SW.get('hero-two');c.res.wo=2;SW.touch(c);});await update();await request(g1);await update();
 await openSheet(g1,'hero-one');await cast(g1,'healing');pt=await targetId(g1,'two');await close(g1);assert.ok(pt.startsWith('peace-p:'));await g1.reload();await g1.waitForFunction(()=>window.SW?.wire248);await guest(g1,'one',true);await request(g1);await update();await openSheet(g1,'hero-one');
 await g1.locator('select[data-c="handpower"][data-n="hand1"]:visible').selectOption('healing');
 for(let i=0;i<5;i++){await g1.evaluate(()=>SW.wire248.presence());await update();if(await g1.evaluate(()=>SW.net.online.battleAttackReady('RECV0248')))break;}
 assert.ok(await g1.evaluate(()=>SW.net.online.battleAttackReady('RECV0248')),JSON.stringify(await state(g1)));
 await g1.setViewportSize({width:320,height:844});before=await pp(g1);await heal(g1,'healing',pt);const pending=await g1.evaluate(()=>SW.S.netAttackOutbox[0]?.payload);
 if(!pending)throw Error('peace submit did not create outbox: '+JSON.stringify(await g1.evaluate(()=>({pp:SW.cur()?.res.pp,ready:SW.net.online.battleAttackReady('RECV0248'),text:document.querySelector('#md')?.innerText,toast:document.body.innerText.slice(-800),view:SW.wire248.state().view}))));assert.equal(pending.round,0);
 const oldWire=(await drain(g1)).find(m=>m.t==='battleCmd'&&JSON.parse(m.text).id===pending.id);assert.ok(oldWire);
 await g1.reload();await g1.waitForFunction(()=>window.SW?.wire248);await guest(g1,'one',true);await request(g1);await update();await g1.evaluate(()=>SW.wire248.flush());await update();await deliver(h,[oldWire,oldWire]);await update();
 assert.equal(await g1.evaluate(()=>SW.get('hero-one').res.pp),before-3);assert.equal((await ledger()).filter(x=>x.requestId===pending.id+':0').length,1);assert.equal(await g1.evaluate(()=>SW.S.netAttackOutbox.length),0);assert.equal(await wo(g2,'hero-two'),0);console.log('PASS no initiative roster, durable peace cast before F5, replay once');
 const forged={...oldWire,text:JSON.stringify({...pending,id:'forged-old-epoch249',epoch:'old-epoch-249',at:Date.now()})};await deliver(h,[forged]);assert.ok(await h.evaluate(()=>SW.S.rooms[0].battleReceipts.some(x=>x.id==='forged-old-epoch249'&&x.result==='denied')));console.log('PASS old epoch refused');
 await openSheet(h,'npc-caster');await cast(h,'divination');assert.equal(await h.locator('#cp-target249').count(),0);assert.equal(await h.locator('#cp-mode253').inputValue(),'free');await h.locator('#cp-free-note253').fill('Ответ ведущего: да');before=await pp(h);await clickApply(h,'divination');assert.equal(await pp(h),before-5);console.log('PASS self-only divination manual result');
 await request(g1);await update();let privateView=(await state(g1)).view.data.peacePower249;assert.ok(privateView.some(e=>e.name==='two'&&e.state===undefined));assert.ok(!privateView.some(e=>e.name==='Дрейк'));
 await h.evaluate(()=>{SW.S.rooms[0].players.find(x=>x.did==='two').heroRights.wo=false;SW.save();});
 await request(g1);for(let i=0;i<15;i++){let p=await drain(g1);if(p.length)await deliver(h,p);await h.waitForTimeout(100);let q=(await drain(h)).filter(m=>m.to==='one');if(q.length)await deliver(g1,q);}
 assert.ok(!(await state(g1)).view.data.peacePower249.some(e=>e.name==='two'));
 await g1.setViewportSize({width:320,height:844});await openSheet(g1,'hero-one');await g1.locator('select[data-c="handpower"][data-n="hand1"]:visible').selectOption('healing');await shot(g1,'00-hand-healing-button');await g1.locator('[data-a="casthand"][data-n="hand1"][data-id="healing"]:visible').click();assert.doesNotMatch(await g1.locator('#md').innerText(),/Цель кампании/i);assert.equal(await g1.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await shot(g1,'04-PC-320-peace');await close(g1);
 before=await pp(g1);await cast(g1,'bolt');assert.equal(await g1.locator('#cp-mode253 option').count(),2);assert.equal(await pp(g1),before);await close(g1);console.log('PASS rights, private state, hidden NPC, no roster and 320px geometry; peace Bolt modes without spend on cancel');
 console.log('errors',errors,warnings);assert.deepEqual(errors,[]);assert.deepEqual(warnings,[]);
 }finally{await b.close();server.close();}}
run().catch(e=>{console.error(e);process.exitCode=1;server.close();});
