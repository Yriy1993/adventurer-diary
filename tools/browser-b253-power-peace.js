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
 const swap=process.env.SELF_TARGET_ONLY==='1'&&process.env.POWER_SWAP_WIDTHS==='1';
 const h=await page(swap?390:1280),g1=await page(swap?1280:390),g2=await page(320);
 await h.evaluate(()=>{const D=SW,r={id:'recovery248',code:'RECV0248',name:'Recovery',players:[],npcs:[],battleVisible:true,battleDamageMode:'approval'};D.S.rooms=[r];D.partyInit(r);r.party.clock=D.clockTest.newClock(1,'12:00');
 r.party.presence=[];r.party.locations=[{id:'camp248',name:'Лагерь проверки',type:'camp',status:'active',permanent:true,night:0,food:0,supplies:'own',sleep:'',healing:'',services:'',creator243:{master:true}}];
 for(const did of ['one','two']){r.players.push({did,heroId:'hero-'+did,heroName:did,name:did,build:Number(SW_BUILD),heroRights:{wo:true,sh:true,fa:true,gear:did==='one'}});r.party.presence.push({did,hero:'hero-'+did,site:'camp248'});const e=D.gmMake(did,'','',true,'');e.id='fighter-'+did;e.netRef={roomId:r.id,did,heroId:'hero-'+did};e.side='hero';D.S.gm.combat.push(e);}
 const c=D.norm(D.mk());c.id='npc-caster';c.name='Дрейк';c.locked=true;c.ed=[{id:'ab_magic',count:1}];c.pw=D.PW.map(p=>({id:p.id}));c.xp=100;c.sk.spellcasting=8;c.res.pp=100;c.res.wo=0;c.cmb.handMode='one';c.ge=[{uid:'weapon-'+c.id,id:'laserPistol',qty:1,slot:'hand1',mag:24,magMax:24}];D.S.chars.push(c);const fighter=D.gmMake(c.name,'','',true,c.id);fighter.side='hero';r.npcs.push({id:'npc-drake',heroId:c.id,heroMode:'link',fighter});D.act.netnpcadd('npc-drake',{dataset:{room:r.id}});
 const foe=D.gmMake('Оборотень','','',true,'');foe.side='foe';foe.tgh=8;foe.arm=0;foe.atk=[{n:'Коготь',sk:'fighting',dmg:'Сила+d8'}];r.npcs.push({id:'foe',fighter:foe});D.act.netnpcadd('foe',{dataset:{room:r.id}});const guard=D.gmMake('Телохранитель','','bodyguard',false,'');guard.side='hero';guard.atk=[{n:'Меч',sk:'fighting',dmg:'Сила+d8'}];guard.sk=[{n:'Драка',v:8}];guard.tgh=6;guard.arm=0;r.npcs.push({id:'guard',fighter:guard});D.act.netnpcadd('guard',{dataset:{room:r.id}});
 D.wire248.setup('host','master',r);D.save();D.render(true);});
 async function guest(p,did,reload){if(reload){await p.waitForFunction(did=>window.SW?.get&&SW.get('hero-'+did)&&SW.partyInit,did,{timeout:20000}).catch(async e=>{console.log('F5 DIAGNOSTIC',await p.evaluate(()=>({ids:SW.S.chars.map(c=>c.id),boot:SW_BOOT_ERRORS,stored:JSON.parse(localStorage.getItem(SW.KEY)||'{}').chars?.map(c=>c.id)})));throw e;});}await p.evaluate(({did,reload})=>{const D=SW,r={code:'RECV0248',roomId:'recovery248',masterDid:'master',master:'Master',masterBuild:String(SW_BUILD),name:'Recovery',rulesRev:1,rulesHave:1,rulesData:{rules:D.cp(D.S.rules),states:{},sig:D.rulesSig()},roster:[],allowMaster:true,rights:{wo:true,sh:true,fa:true,gear:did==='one'}};let c=D.get('hero-'+did);if(!reload){c=D.norm(D.mk());c.id='hero-'+did;c.name=did;c.locked=true;c.money=10000;c.ge=[];c.ed=[{id:'ab_magic',count:1}];c.pw=Object.values(D.PW||{}).map(p=>({id:p.id}));if(!c.pw.length)c.pw=D.PW.map(p=>({id:p.id}));c.xp=100;c.sk.spellcasting=8;c.res.pp=100;c.res.wo=0;c.cmb.handMode='one';c.ge=[{uid:'weapon-'+c.id,id:'laserPistol',qty:1,slot:'hand1',mag:24,magMax:24}];c.rulesSig=r.rulesData.sig;D.S.chars=[c];if(!D.bindCampaignHero(c,r))throw Error('binding');D.touch(c);}D.wire248.setup('guest',did,r);D.ui.tab='cmb';D.act.open(c.id);}, {did,reload});}
 await guest(g1,'one',false);await guest(g2,'two',false);
 const peers=[[g1,'one'],[g2,'two']],drain=p=>p.evaluate(()=>SW.wire248.drain()),deliver=(p,packets)=>p.evaluate(x=>x.forEach(m=>SW.wire248.receive(m)),packets),state=p=>p.evaluate(()=>SW.wire248.state());
 async function pump(wait=0){if(wait)await h.waitForTimeout(wait);let idle=0;for(let i=0;i<20;i++){let count=0;for(const [p] of peers){const packets=await drain(p);count+=packets.length;if(packets.length){await deliver(h,packets);const dup=packets.filter(m=>m.t==='battleCmd'&&['powerBatch','attackBatch'].includes(JSON.parse(m.text).type));if(dup.length)await deliver(h,dup);}}await h.waitForTimeout(95);const replies=await drain(h);count+=replies.length;for(const [p,did] of peers){const packets=replies.filter(m=>m.to===did);if(packets.length)await deliver(p,packets);}idle=count?0:idle+1;if(idle>=6)break;}}
 async function update(){await pump(580);}
 async function request(p){await p.evaluate(()=>SW.wire248.request());}
 const hostOrder=()=>h.locator('[data-a="go"][data-v="gm"]:visible').first().click(),guestOrder=p=>p.locator('[data-a="go"][data-v="gm"]:visible').first().click();
 const hostState=()=>h.evaluate(()=>{const r=SW.S.rooms[0];return {round:r.battleRound||null,epoch:r.battleEpoch,ended:r.battleEndedEpoch,rows:SW.S.gm.combat.map(e=>({id:e.id,turn:e.netTurnSerial,summon:e.netSummonSerial,card:e.card})),view:SW.netBattleSnapshot(r,'one')};});
 async function card(id,rank){await h.locator('[data-a="gpick"][data-id="'+id+'"]:visible').click();await h.locator('#pc-r').selectOption(rank);await h.locator('[data-a="pcok"]').click();}
 async function start(){await card('fighter-one','2');if(await h.locator('[data-a="gpick"][data-id="fighter-two"]:visible').count())await card('fighter-two','3');for(const id of await h.locator('[data-a="gpick"]:visible').evaluateAll(es=>es.map(e=>e.dataset.id))){if(!['fighter-one','fighter-two'].includes(id))await card(id,await h.evaluate(id=>SW.S.gm.combat.find(e=>e.id===id).name==='Дрейк'?'Т':SW.S.gm.combat.find(e=>e.id===id).name==='Телохранитель'?'К':'4',id));}await h.locator('[data-a="gnext"]:visible').click();assert.equal((await hostState()).round.phase,'active');await update();}
 async function finish(force=false,flush=true){if(!await h.locator('[data-a="netbattleend"]:visible').count())await h.locator('.gm-more>summary').click();await h.locator('[data-a="netbattleend"]:visible').first().click();assert.equal(await h.locator('[data-a="netbattleendconfirm244"]').innerText(),force?'Завершить принудительно':'Завершить');await h.locator('[data-a="netbattleendconfirm244"]').click();assert.equal((await hostState()).round,null);if(flush)await update();}

 async function openSheet(p,id){await p.evaluate(id=>{SW.ui.tab='cmb';SW.act.open(id);},id);await p.locator('[data-a="tab"][data-t="cmb"]:visible').first().click();}
 async function cast(p,power){const selector=p.locator('select[data-c="handpower"][data-n="hand1"]:visible');await selector.selectOption(power);await p.locator('[data-a="casthand"][data-n="hand1"][data-id="'+power+'"]:visible').click();return await p.locator('#md').innerText();}
 for(const [p] of peers){await guestOrder(p);await request(p);}
 await hostOrder();await update();

 const shot=async(p,name)=>{if(process.env.POWER_SCREENSHOTS)await p.screenshot({path:process.env.POWER_SCREENSHOTS+'/'+name+'.jpg',type:'jpeg',quality:75});};
 const close=p=>p.locator('#md button[data-a="mclose"]').last().click();
 const clickApply=async(p,id,target)=>{await p.locator('#cp-roll').fill('8');await p.locator('#cp-final').check();await p.locator('[data-a="castapply"][data-id="'+id+'"]').click();if(target)await p.locator('[data-target-id252="'+target+'"]').check();};
 const heal=async(p,id,target)=>{let txt=await cast(p,id);assert.doesNotMatch(txt,/Цель кампании/i);assert.equal(await p.locator('#cp-self').isChecked(),false);await clickApply(p,id,target);assert.equal(await p.locator('[data-net-target]:checked').count(),1);assert.equal(await p.locator('#net-heal-confirm').count(),0);await p.locator('[data-a="netpowerapply"]').click();};
 const pp=p=>p.evaluate(()=>SW.cur().res.pp),wo=(p,id)=>p.evaluate(id=>SW.get(id).res.wo,id);




 const ledger=()=>h.evaluate(()=>SW.S.rooms[0].battleDamageRequests||[]);
 const stats=(p,id)=>p.evaluate(id=>{const c=SW.get(id);return {pp:c.res.pp,wo:c.res.wo,sh:c.res.sh,act:c.combat.actions,active:c.combat.active,mag:c.ge.find(g=>g.id==='laserPistol')?.mag,effects:c.res.effects.map(x=>x.powerId),reason:SW.magicHealReason251(c,'healing')};},id);
 const npc='npc-caster',pc='hero-one';
 async function ready(p){if(p===h)return;for(let i=0;i<6;i++){await p.evaluate(()=>SW.wire248.presence());await update();if(await p.evaluate(()=>SW.net.online.battleAttackReady('RECV0248')))return;}throw Error('actual hero snapshot not ready '+JSON.stringify(await state(p)));}
 async function quick(p,id){let b=p.locator('[data-a="quickcast"][data-id="'+id+'"]:visible');if(!await b.count()){let tile=p.locator('[data-dock-btn="combat-powers"]:visible');if(await tile.count())await tile.first().click();if(!await b.count()){let fold=p.locator('summary:visible').filter({hasText:'Изученные силы'});if(await fold.count())await fold.first().click();}}await b.first().click();}
 async function targetCast(p,id,target,entry='hand'){if(entry==='hand')await cast(p,id);else await quick(p,id);if(id!=='bolt'){await p.locator('#cp-roll').fill('8');await p.locator('#cp-final').check();}await p.locator('[data-a="castapply"][data-id="'+id+'"]').click();if(id!=='bolt')await p.locator('[data-target-id252="'+target+'"]').check();if(p!==h)await ready(p);}
 async function bolt(p,name,rolls,damages,entry='hand'){await targetCast(p,'bolt','',entry);let row=p.locator('#power-targets252 .target-card252').filter({hasText:name});for(let i=1;i<=rolls.length;i++){await row.locator('[data-bolt-shot252="'+i+'"]').check();await row.locator('[id^="net-bolt-roll-"][id$="-'+i+'"]').fill(String(rolls[i-1]));if(damages[i-1]!==null)await row.locator(i===1?'[id^="net-hit-"]':'[id^="net-hit'+i+'-"]').fill(String(damages[i-1]));}await p.locator('#net-power-final').check();await shot(p,'bolt-'+entry+'-'+(await p.evaluate(()=>SW.cur().id)));await p.locator('[data-a="netpowerapply"]').click();let toast=await p.locator('#ts').innerText();await update();return toast;}
 async function targeted(p,id,target,entry='hand'){await targetCast(p,id,target,entry);await p.locator('[data-a="netpowerapply"]').click();await update();}
 async function freePower(p,id,entry='hand'){if(entry==='hand')await cast(p,id);else await quick(p,id);assert.ok(await p.locator('#cp-mode253').count());await p.locator('#cp-mode253').selectOption('free');if(id==='bolt'){await p.locator('#cp-free-count253').selectOption('2');for(let i=1;i<=2;i++){await p.locator('#cp-free-roll253-'+i).fill(i===1?'8':'2');if(i===1)await p.locator('#cp-free-damage253-'+i).fill('9');}}else{await p.locator('#cp-roll').fill('8');await p.locator('#cp-final').check();}await p.locator('[data-a="castapply"][data-id="'+id+'"]').click();await update();}
 async function wound(p,id){await p.evaluate(id=>{let c=SW.get(id);SW.act.open(id);c.res.wo=0;c.res.sh=false;c.states=c.states.filter(x=>x!=='shaken');SW.save();SW.act.wo('',{dataset:{n:'1'}});},id);await update();}
 async function weapon(p,id,target,free){await p.evaluate(id=>{let c=SW.get(id);SW.act.open(id);c.cmb.handMode='one';let g=c.ge.find(g=>g.uid==='weapon-'+id);g.slot='hand1';if(c.cmb.handPower)c.cmb.handPower.hand1=null;SW.save();SW.render(true);},id);await p.locator('[data-a="shoot"][data-id="weapon-'+id+'"]:visible').first().click();if(free){await p.locator('[data-a="netweaponfree253"]').click();await p.locator('#free-weapon-result253').fill('Проверка 8, физический урон 10');await p.locator('[data-a="netweaponfreeapply253"]').click();}else{await p.locator('[data-net-shot="0"]').selectOption(target);await p.locator('#net-roll-0').fill('12');await p.locator('#net-hit-0').fill('12');await p.locator('#net-final-0').check();if(p!==h)await ready(p);await p.locator('[data-a="nettargetapply"]').click();}await update();}
 async function peaceful(){await hostOrder();await finish(false);await update();for(const [p] of peers){await p.evaluate(()=>SW.partyTick(true));await request(p);}await update();await openSheet(h,npc);await openSheet(g1,pc);assert.equal((await stats(h,npc)).active,false);assert.equal((await stats(g1,pc)).active,false);}
 console.log('fixture ready');
 if(process.env.SELF_TARGET_ONLY==='1'){
   const button=(p,id)=>p.locator('#md [data-a="castapply"][data-id="'+id+'"]');
   const roll=async(p,value='8')=>{await p.locator('#cp-roll').fill(value);await p.locator('#cp-final').check();};
   const fits=async(p)=>{
     const width=p.viewportSize().width, box=await p.locator('.mbox').boundingBox();
     assert.ok(box&&box.x>=-1&&box.x+box.width<=width+1);
     assert.ok(await p.locator('.mbox').evaluate(el=>el.scrollWidth<=el.clientWidth+2));
   };
   await h.evaluate(()=>{SW.S.rooms[0].battleDamageMode='auto';SW.save();});
   for(const [p] of peers){await p.evaluate(()=>SW.partyTick(true));await request(p);}
   await update();
   await openSheet(g1,pc);
   const clock=await h.evaluate(()=>SW.roomWoundClock257(SW.S.rooms[0]));
   await g1.evaluate(clock=>{SW.woundSet257(SW.cur(),'res',1,clock);SW.touch(SW.cur());},clock);
   await ready(g1);
   await cast(g1,'healing');await roll(g1);
   const modes=g1.locator('#cp-mode253');
   assert.equal(await modes.inputValue(),'target');
   await modes.selectOption('self');
   assert.match(await button(g1,'healing').innerText(),/Применить на себя/);
   await fits(g1);await shot(g1,'peace-self-healing-'+g1.viewportSize().width);
   await ready(g1);let before=await stats(g1,pc);assert.equal(before.wo,1);
   await button(g1,'healing').click();
   assert.equal(await g1.locator('#power-targets252').count(),0);
   assert.equal(await pp(g1),before.pp-3,await g1.locator('#ts').innerText());
   await update();
   let after=await stats(g1,pc);
   assert.equal(after.pp,before.pp-3);assert.equal(after.act,before.act);assert.equal(after.wo,0,JSON.stringify({before,after,ledger:await ledger(),toast:await g1.locator('#ts').innerText()}));
   let ownHeal=(await ledger()).filter(x=>x.did==='one'&&x.powerId==='healing');
   assert.equal(ownHeal.length,1);assert.equal(ownHeal[0].target,'peace-p:one:hero-one');

   await ready(g1);await cast(g1,'healing');await roll(g1);
   await modes.selectOption('self');await button(g1,'healing').click();
   assert.equal(await pp(g1),after.pp);await close(g1);
   await ready(g1);await freePower(g1,'armor');
   assert.equal(await pp(g1),after.pp-2);
   await ready(g1);await targeted(g1,'armor','peace-n:npc-drake');
   assert.equal((await ledger()).filter(x=>x.did==='one'&&x.powerId==='armor'&&x.target==='peace-n:npc-drake').length,1);
   console.log('PASS peaceful own healing and refusal, free and other target remain available');

   await ready(g1);await cast(g1,'deflection');await roll(g1);
   await modes.selectOption('self');before=await stats(g1,pc);
   await hostOrder();await start();
   if(await button(g1,'deflection').isVisible())await button(g1,'deflection').click();
   assert.equal(await pp(g1),before.pp);
   assert.equal((await ledger()).filter(x=>x.did==='one'&&x.powerId==='deflection').length,0);
   if(await g1.locator('#md button[data-a="mclose"]:visible').count())await close(g1);

   await openSheet(h,npc);
   await h.locator('[data-a="atks"][data-n="1"]:visible').first().click();
   await quick(h,'deflection');await roll(h);
   await h.locator('#cp-self').check();before=await stats(h,npc);
   await close(h);assert.equal((await stats(h,npc)).pp,before.pp);
   await quick(h,'deflection');await roll(h);
   assert.equal(await h.locator('#cp-self').isChecked(),false);
   await h.locator('#cp-self').focus();await h.keyboard.press('Space');
   assert.equal(await h.locator('#cp-self').isChecked(),true);
   await fits(h);await shot(h,'combat-self-shield-'+h.viewportSize().width);
   before=await stats(h,npc);
   await button(h,'deflection').click();
   await h.evaluate(()=>SW.act.castapply('deflection',{dataset:{n:''}}));
   assert.equal(await h.locator('#power-targets252').count(),0);
   after=await stats(h,npc);assert.equal(after.pp,before.pp-2);assert.equal(after.act,before.act+1);
   assert.ok(after.effects.includes('deflection'));
   const shield=(await ledger()).filter(x=>x.did==='master'&&x.powerId==='deflection');
   assert.equal(shield.length,1);assert.equal(shield[0].maintenance270.phase,'active');

   await quick(h,'invisibility');await roll(h);before=await stats(h,npc);
   await button(h,'invisibility').click();
   for(const id of [shield[0].target,'fighter-two'])await h.locator('[data-target-id252="'+id+'"]').check();
   await h.locator('#md [data-a="netpowerapply"]').click();await update();
   after=await stats(h,npc);
   assert.equal(after.pp,before.pp-10);assert.equal(after.act,before.act+1);
   const multi=(await ledger()).filter(x=>x.did==='master'&&x.powerId==='invisibility');
   assert.deepEqual(multi.map(x=>x.target).sort(),[shield[0].target,'fighter-two'].sort());

   await hostOrder();
   for(let i=0;i<7&&!(await h.evaluate(()=>SW.S.gm.combat.some(e=>e.id==='fighter-one'&&SW.netRoundActive(e))));i++){
     await h.locator('[data-a="gnext"]:visible').click();await update();
   }
   await openSheet(g1,pc);await ready(g1);
   await cast(g1,'invisibility');await roll(g1);await g1.locator('#cp-self').check();
   await fits(g1);await shot(g1,'combat-self-invisibility-'+g1.viewportSize().width);
   await ready(g1);before=await stats(g1,pc);
   await button(g1,'invisibility').click();
   assert.equal(await g1.locator('#power-targets252').count(),0);
   await update();
   after=await stats(g1,pc);
   assert.equal(after.pp,before.pp-5);assert.equal(after.act,before.act+1);
   assert.ok(after.effects.includes('invisibility'));
   const invisible=(await ledger()).filter(x=>x.did==='one'&&x.powerId==='invisibility');
   assert.equal(invisible.length,1);assert.equal(invisible[0].target,'fighter-one');
   assert.equal(invisible[0].maintenance270.phase,'active');
   await g1.reload();await guest(g1,'one',true);await update();
   assert.equal((await stats(g1,pc)).pp,after.pp);
   assert.ok((await stats(g1,pc)).effects.includes('invisibility'));
   assert.equal((await ledger()).filter(x=>x.did==='one'&&x.powerId==='invisibility').length,1);
   assert.deepEqual(errors,[]);
   assert.deepEqual(warnings,[]);
   console.log('PASS cancel and stale form, keyboard self choice, one cast/receipt on host and guest, multi-target, maintenance, F5');
   return;
 }
 if(process.env.SUMMON_ONLY==='1'){
   await h.evaluate(()=>{let c=SW.get('npc-caster');c.summoned=[{id:'summon-target253',name:'Призванный телохранитель',mid:'bodyguard',powerId:'summonAlly',remain:3,wounds:0,wmax:1}];SW.S.rooms[0].battleDamageMode='auto';SW.save();SW.render(true);});await update();await request(g1);await update();let target=await h.evaluate(()=>{let n=SW.S.rooms[0].npcs.find(x=>x.summon?.id==='summon-target253'),e=n&&SW.S.gm.combat.find(x=>x.npcRef?.npcId===n.id);return e&&{name:e.name,tgh:e.tgh,arm:e.arm,id:e.id};});assert.ok(target);
   await openSheet(g1,pc);await ready(g1);let before=await stats(g1,pc);await bolt(g1,target.name,[8],[target.tgh+target.arm+4]);assert.equal((await stats(g1,pc)).pp,before.pp-1);let actual=await h.evaluate(id=>({e:SW.S.gm.combat.find(x=>x.id===id),s:SW.get('npc-caster').summoned[0]}),target.id);assert.equal(actual.e.wo,1);assert.equal(actual.s.wounds,1);assert.equal(actual.s.remain,3);assert.equal((await hostState()).round,null);console.log('PASS guest addressed peaceful bolt on actual summon, wound reconciles to owning NPC without initiative');assert.deepEqual(errors,[]);return;
 }
 if(process.env.EPOCH_ONLY==='1'){
   await openSheet(g1,pc);await ready(g1);let before=await stats(g1,pc);await targetCast(g1,'armor','peace-n:npc-drake');
   await hostOrder();await start();let old=before.pp;let apply=g1.locator('[data-a="netpowerapply"]:visible');if(await apply.count())await apply.click();await update();assert.equal((await stats(g1,pc)).pp,old);assert.ok(!(await stats(h,npc)).effects.includes('armor'));assert.equal(await g1.evaluate(()=>SW.S.netAttackOutbox.length),0);console.log('PASS stale peaceful composer after new epoch cannot spend or apply');
   await openSheet(g1,pc);assert.equal((await stats(g1,pc)).active,true);assert.equal(await g1.evaluate(()=>SW.netCastTurnAllowed(SW.cur(),SW.pwr('bolt'))),false);console.log('PASS active campaign turn not misclassified as peace');
   assert.deepEqual(errors,[]);return;
 }
 if(process.env.SOAK_ONLY==='1'){
   await hostOrder();await start();await openSheet(h,npc);let foe=await h.evaluate(()=>SW.S.gm.combat.find(x=>x.name==='Оборотень').id);await bolt(h,'Оборотень',[8],[12]);let state=await h.evaluate(id=>SW.S.gm.combat.find(x=>x.id===id),foe);assert.equal(state.wo,1);
   await hostOrder();let card=h.locator('[data-gcard="'+foe+'"]');if(!await card.locator('.gbody').isVisible())await card.locator('.ghead').click();let meter=card.locator('details.damage-fold250');if(await meter.getAttribute('open')===null)await meter.locator(':scope > summary').click();await card.locator('[data-a="gdsoak"]:visible').click();let after=await h.evaluate(id=>SW.S.gm.combat.find(x=>x.id===id),foe);assert.equal(after.ben,state.ben-1);assert.equal(after.wo,0);assert.equal(after.sh,false);console.log('PASS real soak on master foe after bolt, one coin and wound removed');assert.deepEqual(errors,[]);return;
 }
 if(process.env.WEAPON_ONLY==='1'){
   await h.evaluate(()=>{SW.S.rooms[0].battleDamageMode='auto';SW.save();});await update();await g1.setViewportSize({width:320,height:844});await openSheet(g1,pc);await openSheet(h,npc);
   let before=await stats(g1,pc);await weapon(g1,pc,'peace-n:npc-drake',false);let after=await stats(g1,pc);console.log('guest weapon outcome',before,after,await stats(h,npc),(await ledger()).slice(-2));assert.equal(after.mag,before.mag-1);assert.equal((await stats(h,npc)).sh,true);assert.equal(after.act,0);
   before=after;await weapon(g1,pc,'',true);after=await stats(g1,pc);assert.equal(after.mag,before.mag-1);assert.equal(after.act,0);console.log('PASS guest targeted and free weapon, physical result, exact ammo, 320px');
   await h.evaluate(()=>{let c=SW.get('npc-caster');c.res.sh=false;c.states=c.states.filter(x=>x!=='shaken');SW.save();SW.render(true);});before=await stats(h,npc);await weapon(h,npc,'peace-n:foe',false);assert.equal((await stats(h,npc)).mag,before.mag-1);assert.equal(await h.evaluate(()=>SW.S.rooms[0].npcs.find(x=>x.id==='foe').fighter.sh),true);
   before=await stats(h,npc);await weapon(h,npc,'',true);assert.equal((await stats(h,npc)).mag,before.mag-1);assert.equal((await stats(h,npc)).act,0);console.log('PASS full NPC targeted and free weapon, real effect, 1280px');
   let persisted=await g1.evaluate(()=>{let raw=JSON.parse(localStorage.getItem(SW.KEY));let c=raw.chars.find(x=>x.id==='hero-one');try{let n=SW.norm(JSON.parse(JSON.stringify(c)));return {id:n.id,mag:n.ge.find(g=>g.id==='laserPistol')?.mag};}catch(e){return {error:String(e),stack:String(e.stack)};}});console.log('weapon persisted before F5',persisted);assert.equal(persisted.mag,after.mag);
   await g1.reload();await g1.waitForFunction(()=>window.SW?.wire248);await guest(g1,'one',true);await request(g1);await update();assert.equal((await stats(g1,pc)).mag,after.mag);assert.equal((await stats(g1,pc)).active,false);assert.equal((await hostState()).round,null);console.log('PASS weapon ammo persisted across F5, no initiative restored');
   assert.deepEqual(errors,[]);assert.deepEqual(warnings,[]);return;
 }
 if(process.env.CATEGORY_ONLY==='1'||process.env.EXTRAS==='1'){
   for(const [p,id] of [[h,npc],[g1,pc]]){if(p===g1){await p.setViewportSize({width:320,height:844});await request(p);await update();}await openSheet(p,id);const before=await stats(p,id);
     for(const [power,canTarget] of [['healing',true],['bolt',true],['armor',true],['slow',true],['burst',true],['divination',false],['barrier',false],['teleport',false],['detectArcana',false]]){
       if(p===g1){await request(p);await update();}await cast(p,power);assert.equal(await p.locator('#cp-mode253 option[value="target"]').count(),canTarget?1:0,power);assert.equal(await p.locator('#cp-mode253 option[value="free"]').count(),1,power);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),power+' width');await close(p);
     }
     for(const power of ['summonAlly','shapeChange']){if(p===g1){await request(p);await update();}await cast(p,power);assert.equal(await p.locator('#cp-mode253').count(),0);assert.match(await p.locator('#md').innerText(),/особый штатный путь/);await close(p);}
     assert.equal((await stats(p,id)).pp,before.pp);console.log('PASS peaceful classification/modes + specialized paths for '+id);
   }assert.deepEqual(errors,[]);if(process.env.EXTRAS!=='1')return;
   await openSheet(h,npc);let ppBefore=(await stats(h,npc)).pp;await cast(h,'fly');await h.locator('#cp-mode253').selectOption('free');await h.locator('#cp-special-mode239').selectOption('double');await h.locator('#cp-free-count253').selectOption('2');await h.locator('#cp-roll').fill('8');await h.locator('#cp-final').check();await h.locator('[data-a="castapply"][data-id="fly"]').click();assert.equal((await stats(h,npc)).pp,ppBefore-12);assert.ok(!(await stats(h,npc)).effects.includes('fly'));console.log('PASS free paid-scope flight, double cost x2, no invented target');
 }
 if(process.env.GRENADE_ONLY==='1'||process.env.EXTRAS==='1'){
   await openSheet(h,npc);await h.evaluate(()=>{let c=SW.cur();c.ge.push({uid:'peace-grenade',id:'grenade',qty:2,left:2,slot:'hand2'});c.cmb.handMode='both';SW.save();SW.render(true);});
   const stock=()=>h.evaluate(()=>{let g=SW.cur().ge.find(x=>x.uid==='peace-grenade');return g?.left??g?.qty??0;});
   let before=await stock();await h.locator('[data-a="useammo"][data-id="peace-grenade"]:visible').first().click();await h.locator('#gr-mode253').selectOption('free');await h.locator('#gr-throw').fill('8');await h.locator('#gr-free-note253').fill('Результат по шаблону за столом');await h.locator('[data-a="grenadeapply"]').click();assert.equal(await stock(),before-1);
   before=await stock();await h.locator('[data-a="useammo"][data-id="peace-grenade"]:visible').first().click();await h.locator('#gr-throw').fill('8');let row=h.locator('#gr-targets253 .target-card252').filter({hasText:'Оборотень'});await row.locator('[data-area-target225]').check();await row.locator('[id^="area-dmg225-"]').fill('12');await h.locator('[data-a="grenadeapply"]').click();assert.equal(await stock(),before-1);assert.equal(await h.evaluate(()=>SW.S.rooms[0].npcs.find(x=>x.id==='foe').fighter.sh),true);assert.equal((await stats(h,npc)).act,0);
   console.log('PASS peaceful grenade free and final physically adjudicated area target, charge once');assert.deepEqual(errors,[]);if(process.env.EXTRAS!=='1')return;
   // Check a stale composer over a new epoch, then actual absorption after a fresh bolt.
   await h.evaluate(()=>{let e=SW.S.gm.combat.find(x=>x.name==='Оборотень');e.wo=0;e.sh=false;e.states=[];SW.save();SW.render(true);});
   await openSheet(g1,pc);await ready(g1);let ppBefore=(await stats(g1,pc)).pp;await targetCast(g1,'armor','peace-n:npc-drake');await hostOrder();await start();let apply=g1.locator('[data-a="netpowerapply"]:visible');if(await apply.count())await apply.click();await update();assert.equal((await stats(g1,pc)).pp,ppBefore);assert.ok(!(await stats(h,npc)).effects.includes('armor'));assert.equal(await g1.evaluate(()=>SW.S.netAttackOutbox.length),0);console.log('PASS stale peaceful composer with next epoch cannot spend/apply');
   await openSheet(h,npc);let foe=await h.evaluate(()=>SW.S.gm.combat.find(x=>x.name==='Оборотень').id);await bolt(h,'Оборотень',[8],[12]);let w=await h.evaluate(id=>SW.S.gm.combat.find(x=>x.id===id),foe);assert.equal(w.wo,1);await hostOrder();let card=h.locator('[data-gcard="'+foe+'"]');if(!await card.locator('.gbody').isVisible())await card.locator('.ghead').click();let meter=card.locator('details.damage-fold250');if(await meter.getAttribute('open')===null)await meter.locator(':scope > summary').click();await card.locator('[data-a="gdsoak"]:visible').click();let after=await h.evaluate(id=>SW.S.gm.combat.find(x=>x.id===id),foe);assert.equal(after.ben,w.ben-1);assert.equal(after.wo,0);assert.equal(after.sh,false);console.log('PASS actual soak on local target after bolt');assert.deepEqual(errors,[]);return;
 }
 if(process.env.REFUND_ONLY==='1'||process.env.AMBIGUOUS_ONLY==='1'){
   await openSheet(g1,pc);await ready(g1);assert.equal((await state(g1)).view.data.round,null);
   if(process.env.GRENADE_GUEST==='1'){
     await h.evaluate(()=>{SW.S.rooms[0].battleDamageMode='auto';SW.save();});await update();await g1.evaluate(()=>{let c=SW.cur();c.ge.push({uid:'guest-peace-grenade',id:'grenade',qty:2,left:2,slot:'hand2'});c.cmb.handMode='both';SW.save();SW.render(true);});await ready(g1);
     const stock=()=>g1.evaluate(()=>{let g=SW.cur().ge.find(x=>x.uid==='guest-peace-grenade');return g?.left??g?.qty??0;});
     await g1.locator('[data-a="useammo"][data-id="guest-peace-grenade"]:visible').first().click();await g1.locator('#gr-mode253').selectOption('free');await g1.locator('#gr-throw').fill('8');await g1.locator('#gr-free-note253').fill('Эпицентр вне целей');await g1.locator('[data-a="grenadeapply"]').click();await update();assert.equal(await stock(),1);
     await ready(g1);await g1.locator('[data-a="useammo"][data-id="guest-peace-grenade"]:visible').first().click();await g1.locator('#gr-throw').fill('8');let row=g1.locator('#gr-targets253 .target-card252').filter({hasText:'Дрейк'});await row.locator('[data-area-target225]').check();await row.locator('[id^="area-dmg225-"]').fill('12');await ready(g1);await g1.locator('[data-a="grenadeapply"]').click();await update();assert.equal(await stock(),0);assert.equal((await stats(h,npc)).sh,true);assert.equal((await stats(g1,pc)).act,0);
     console.log('PASS guest free and addressed peaceful grenade with real authority and one charge each');await h.evaluate(()=>{let c=SW.get('npc-caster');c.res.wo=0;c.res.sh=false;c.states=c.states.filter(x=>x!=='shaken');SW.save();SW.render(true);});await g1.evaluate(()=>{let c=SW.cur();c.cmb.handMode='one';SW.render(true);});await update();await ready(g1);
   }
   let ammo=process.env.REFUND_AMMO==='1',before=await stats(g1,pc);
   if(ammo){await g1.locator('[data-a="shoot"][data-id="weapon-'+pc+'"]:visible').first().click();await g1.locator('[data-net-shot="0"]').selectOption('peace-n:npc-drake');await g1.locator('#net-roll-0').fill('12');await g1.locator('#net-hit-0').fill('12');await g1.locator('#net-final-0').check();await ready(g1);await g1.locator('[data-a="nettargetapply"]').click();}else{await targetCast(g1,'armor','peace-n:npc-drake');await g1.locator('[data-a="netpowerapply"]').click();}
   let after=await stats(g1,pc);if(ammo?after.mag!==before.mag-1:after.pp!==before.pp-2)console.log('REFUND spend not yet accepted',await g1.locator('#ts').innerText(),await g1.locator('#md').innerText(),await g1.evaluate(()=>({st:SW.wire248.state(),ready:SW.net.online.battleAttackReady('RECV0248')})));assert.equal(ammo?after.mag:after.pp,ammo?before.mag-1:before.pp-2);const packets=await drain(g1),cmd=packets.find(x=>x.t==='battleCmd'&&JSON.parse(x.text).type===(ammo?'attackBatch':'powerBatch'));assert.ok(cmd,'actual outgoing command');const key=JSON.parse(cmd.text).id;
   if(process.env.AMBIGUOUS_ONLY==='1'){
     // The existing timeout/reconnect query asks strictly for a receipt, not execution.
     const query=Object.assign({},cmd,{text:JSON.stringify(Object.assign({},JSON.parse(cmd.text),{receiptOnly:true}))});await deliver(h,[query,cmd]);let acks=(await drain(h)).filter(x=>x.t==='battleAck'&&JSON.parse(x.text).id===key);assert.equal(acks.length,2);assert.ok(acks.every(x=>JSON.parse(x.text).result==='unknown'&&JSON.parse(x.text).noEffect253!==true));await deliver(g1,acks);assert.equal((await stats(g1,pc)).pp,before.pp-2);assert.ok(!(await stats(h,npc)).effects.includes('armor'));assert.match(await g1.evaluate(()=>SW.S.netReceipts.at(-1).notice.text),/Нет квитанции/);console.log('PASS unknown receipt fences late execution, no blind refund, durable notice');assert.deepEqual(errors,[]);return;
   }
   // Simulate real authority revision changing after the accepted local spend and before delivery.
   await h.evaluate(()=>{let p=SW.S.rooms[0].players.find(x=>x.did==='one');p.heroFullWanted=p.heroFullHave+1;});
   await deliver(h,[cmd,cmd]);let acks=(await drain(h)).filter(x=>x.t==='battleAck'&&JSON.parse(x.text).id===key);assert.equal(acks.length,2);assert.ok(acks.every(x=>JSON.parse(x.text).result==='denied'&&JSON.parse(x.text).noEffect253===true));
   await deliver(g1,acks);assert.equal(ammo?(await stats(g1,pc)).mag:(await stats(g1,pc)).pp,ammo?before.mag:before.pp);assert.ok(!(await stats(h,npc)).effects.includes('armor'));assert.equal((await stats(h,npc)).sh,false);assert.equal(await g1.evaluate(()=>SW.S.netAttackOutbox.length),0);assert.match(await g1.evaluate(()=>SW.S.netReceipts.at(-1).notice.text),/возвращён/);console.log('PASS authoritative proof of technical refusal restores resource exactly once despite duplicate ACK');
   await g1.reload();await g1.waitForFunction(()=>window.SW?.wire248);await guest(g1,'one',true);await deliver(g1,acks);assert.equal(ammo?(await stats(g1,pc)).mag:(await stats(g1,pc)).pp,ammo?before.mag:before.pp);assert.equal(await g1.evaluate(()=>SW.S.netAttackOutbox.length),0);console.log('PASS refund persisted through F5, repeat ignored');
   if(process.env.AMBIGUOUS_AFTER==='1'){
     await request(g1);await update();await openSheet(g1,pc);await ready(g1);let ppBefore=(await stats(g1,pc)).pp;await targetCast(g1,'armor','peace-n:npc-drake');await g1.locator('[data-a="netpowerapply"]').click();assert.equal((await stats(g1,pc)).pp,ppBefore-2);let cmd2=(await drain(g1)).find(x=>x.t==='battleCmd'&&JSON.parse(x.text).type==='powerBatch');assert.ok(cmd2);let key2=JSON.parse(cmd2.text).id;
     const receipt=Object.assign({},cmd2,{text:JSON.stringify(Object.assign({},JSON.parse(cmd2.text),{receiptOnly:true}))});await deliver(h,[receipt,cmd2]);let replies=(await drain(h)).filter(x=>x.t==='battleAck'&&JSON.parse(x.text).id===key2);assert.equal(replies.length,2);assert.ok(replies.every(x=>JSON.parse(x.text).result==='unknown'&&JSON.parse(x.text).noEffect253!==true));await deliver(g1,replies);assert.equal((await stats(g1,pc)).pp,ppBefore-2);assert.ok(!(await stats(h,npc)).effects.includes('armor'));assert.match(await g1.evaluate(()=>SW.S.netReceipts.at(-1).notice.text),/Нет квитанции/);console.log('PASS unknown receipt fences late execution and does not blindly refund; durable notice');
   }
   assert.deepEqual(errors,[]);return;
 }
 if(process.env.APPROVAL_ONLY==='1'){
   await openSheet(h,npc);let before=await stats(h,npc);await quick(h,'smite');await h.locator('#cp-wpn').selectOption('weapon-'+npc);await h.locator('#cp-roll').fill('8');await h.locator('#cp-final').check();await h.locator('[data-a="castapply"][data-id="smite"]').click();await update();assert.ok((await stats(h,npc)).effects.includes('smite'));assert.equal((await stats(h,npc)).pp,before.pp-2);assert.equal((await stats(h,npc)).act,0);console.log('PASS peaceful own weapon gets actual Smite effect via existing binding');
   await hostOrder();
 }
 if(process.env.PEACE_ONLY!=='1'){
 await start();
 let foe=await h.evaluate(()=>SW.S.gm.combat.find(e=>e.name==='Оборотень').id);
 await openSheet(h,npc);for(let i=0;i<4;i++)await h.locator('[data-a="atks"][data-n="1"]:visible').click();
 if(process.env.APPROVAL_ONLY!=='1'){for(const entry of ['hand','quick']){
   const before=await stats(h,npc);
   const toast=await bolt(h,'Оборотень',[8,8,8],[9,9,2],entry);
   const after=await stats(h,npc),target=await h.evaluate(id=>SW.S.gm.combat.find(e=>e.id===id),foe);
   assert.equal(after.pp,before.pp-3);assert.equal(after.act,before.act+1);assert.equal(target.wo,1);assert.equal(target.sh,true);assert.match(toast,/Урон применён/);assert.match(toast,/не пробил/);
   console.log('PASS 3 distinct rolls NPC→master foe via '+entry+', approval mode, actual shock+1 wound and no penetration');
   await h.evaluate(id=>{let e=SW.S.gm.combat.find(x=>x.id===id);e.wo=0;e.sh=false;e.states=[];SW.save();SW.render(true);},foe);
 }
 const beforeMiss=await stats(h,npc),missToast=await bolt(h,'Оборотень',[2],[null]);assert.match(missToast,/Промах/);assert.equal((await stats(h,npc)).pp,beforeMiss.pp-1);assert.equal(await h.evaluate(id=>SW.S.gm.combat.find(e=>e.id===id).sh,foe),false);console.log('PASS miss spends once, no effect');}
 if(process.env.BATTLE_ONLY){
   await hostOrder();await h.locator('[data-a="gnext"]:visible').click();await update();let guard=await h.evaluate(()=>SW.S.gm.combat.find(e=>e.name==='Телохранитель').id);
   await h.locator('[data-gcard="'+guard+'"] [data-a="quickAttack250"]').click();await h.locator('.quick-choice250').first().click();await h.locator('#master-attack-target224').selectOption(foe);await h.locator('#master-attack-roll224').fill('12');await h.locator('#master-attack-dmg224').fill('12');await h.locator('[data-a="netmasterattackapply224"]').click();await update();assert.equal(await h.evaluate(id=>SW.S.gm.combat.find(x=>x.id===id).wo,foe),1);console.log('PASS bodyguard physical attack actual wound in master order');
   await h.evaluate(id=>{let e=SW.S.gm.combat.find(x=>x.id===id);e.wo=0;e.sh=false;e.states=[];SW.save();SW.render(true);},foe);
   await hostOrder();for(let i=0;i<7&&!(await h.evaluate(()=>SW.S.gm.combat.some(e=>e.id==='fighter-one'&&SW.netRoundActive(e))));i++){await h.locator('[data-a="gnext"]:visible').click();await update();}
   await openSheet(g1,pc);await ready(g1);let before=await stats(g1,pc);await targetCast(g1,'bolt','');for(const [name,damage] of [['Оборотень','12'],['Телохранитель','6']]){let row=g1.locator('#power-targets252 .target-card252').filter({hasText:name});await row.locator('[data-bolt-shot252="1"]').check();await row.locator('[id^="net-bolt-roll-"][id$="-1"]').fill('8');await row.locator('[id^="net-hit-"]').fill(damage);}await g1.locator('#net-power-final').check();await g1.locator('[data-a="netpowerapply"]').click();await update();let rows=(await ledger()).filter(x=>x.did==='one'&&x.powerId==='bolt');assert.equal(rows.length,2);assert.ok(rows.every(x=>x.status==='pending'));assert.equal((await stats(g1,pc)).pp,before.pp-2);assert.equal((await stats(g1,pc)).act,before.act+1);assert.equal(await h.evaluate(id=>SW.S.gm.combat.find(x=>x.id===id).wo,foe),0);
   await hostOrder();if(!await h.locator('[data-a="netrequests244"][data-role="host"]:visible').count())await h.locator('.gm-more>summary').click();await h.locator('[data-a="netrequests244"][data-role="host"]:visible').first().click();for(const row of rows){await h.locator('#md [data-a="netdamageaccept"][data-id="'+row.id+'"]:visible').first().click();await update();}
   assert.equal(await h.evaluate(id=>SW.S.gm.combat.find(x=>x.id===id).wo,foe),1);assert.equal(await h.evaluate(id=>SW.S.gm.combat.find(x=>x.id===id).sh,guard),true,JSON.stringify(await ledger()));console.log('PASS guest two targets, approval before effect, one action/price, duplicate packet idempotent');
   if(await h.locator('#md [data-a="mclose"]').count())await close(h);await peaceful();assert.deepEqual(errors,[]);assert.deepEqual(warnings,[]);return;
 }
 await peaceful();}else{for(const [p] of peers){await p.evaluate(()=>SW.partyTick(true));await request(p);}await update();await openSheet(h,npc);await openSheet(g1,pc);}
 console.log('peace scope',await h.evaluate(()=>SW.netPowerTicket249(SW.cur())),await g1.evaluate(()=>SW.netPowerTicket249(SW.cur())));
 // Old-linked NPC did not have hostCampaign; now peaceful target picker works.
 await wound(h,npc);await wound(g1,pc);await ready(g1);let before=await stats(g1,pc);
 await targeted(g1,'healing','peace-n:npc-drake');assert.equal((await stats(h,npc)).wo,0);assert.equal((await stats(g1,pc)).pp,before.pp-3);assert.equal((await stats(g1,pc)).act,0);
 before=await stats(h,npc);await targeted(h,'healing','peace-p:one:hero-one','quick');assert.equal((await stats(g1,pc)).wo,0);assert.equal((await stats(h,npc)).pp,before.pp-3);assert.equal((await stats(h,npc)).act,0);console.log('PASS peaceful PC↔old linked full NPC healing, current wounds and calendar');
 await wound(h,npc);before=await stats(h,npc);await targeted(h,'healing','peace-n:npc-drake');assert.equal((await stats(h,npc)).wo,0);assert.equal((await stats(h,npc)).pp,before.pp-3);console.log('PASS explicit self heal outside combat');
 await h.evaluate(()=>{SW.S.rooms[0].battleDamageMode='auto';SW.save();});await update();await ready(g1);before=await stats(g1,pc);await targeted(g1,'armor','peace-n:npc-drake','quick');assert.ok((await stats(h,npc)).effects.includes('armor'));assert.equal((await stats(g1,pc)).pp,before.pp-2);console.log('PASS peaceful armor actual recipient effect');
 before=await stats(h,npc);await freePower(h,'armor');assert.equal((await stats(h,npc)).pp,before.pp-2);assert.deepEqual((await stats(h,npc)).effects,before.effects);
 before=await stats(g1,pc);await freePower(g1,'bolt','quick');assert.equal((await stats(g1,pc)).pp,before.pp-2);assert.equal((await stats(g1,pc)).act,0);console.log('PASS free power physical results, exact PP, no target/turn');
 // target master-local statblock which stayed in room after combat, visible to master only
 before=await stats(h,npc);await bolt(h,'Оборотень',[8],[9]);assert.equal((await stats(h,npc)).pp,before.pp-1);assert.equal(await h.evaluate(()=>SW.S.rooms[0].npcs.find(x=>x.id==='foe').fighter.sh),true);console.log('PASS peaceful NPC→statblock bolt real shock');
 await h.evaluate(()=>{SW.S.rooms[0].battleDamageMode='auto';SW.save();});await update();await ready(g1);
 before=await stats(g1,pc);await weapon(g1,pc,'peace-n:npc-drake',false);assert.equal((await stats(g1,pc)).mag,before.mag-1);assert.equal((await stats(h,npc)).sh,true);assert.equal((await stats(g1,pc)).act,0);console.log('PASS peaceful guest weapon target, actual hit/receipt and ammo');
 before=await stats(g1,pc);await weapon(g1,pc,'',true);assert.equal((await stats(g1,pc)).mag,before.mag-1);assert.equal((await stats(g1,pc)).act,0);console.log('PASS free weapon exact ammo, no initiative/actions');
 assert.equal((await hostState()).round,null);
 await g1.reload();await g1.waitForFunction(()=>window.SW?.wire248);await guest(g1,'one',true);await request(g1);await update();await openSheet(g1,pc);assert.equal((await stats(g1,pc)).mag,before.mag-1);assert.equal((await stats(g1,pc)).active,false);
 assert.deepEqual(errors,[]);assert.deepEqual(warnings,[]);console.log('PASS peaceful F5 with persisted costs, duplicates not reapplied');
 }finally{await b.close();server.close();}} run().catch(e=>{console.error(e);process.exitCode=1;server.close();});
