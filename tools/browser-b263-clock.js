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

 const h=process.env.SOLO==='1'||process.env.BOOT==='1'?null:await page(1280),g=await page(390);
 const geom=async p=>{let x=await p.evaluate(()=>({w:innerWidth,doc:document.documentElement.scrollWidth,modal:document.querySelector('#md .mbox')?.scrollWidth,client:document.querySelector('#md .mbox')?.clientWidth}));assert.ok(x.doc<=x.w+1,JSON.stringify(x));if(x.modal&&x.client)assert.ok(x.modal<=x.client+2,JSON.stringify(x));};
 if(process.env.BOOT==='1'){
   await g.evaluate(()=>{const D=SW,c=D.norm(D.mk());c.id='boot263';c.name='Boot';c.locked=true;c.ge=[{uid:'boot-w',id:'ak47',qty:1,slot:'hands',mag:0,magMax:30},{uid:'boot-a',id:'medium',qty:1,left:100,slot:''},{uid:'boot-g',id:'grenade',qty:1,left:1,slot:''}];D.S.chars=[c];D.S.gm.combat=[D.gmMake('Test actor','','',true,'')];D.S.gm.legacyBattleSeconds263=6;D.save();});
   let release;const fence=new Promise(r=>release=r);await g.route(/\/party\.js(?:\?|$)/,async route=>{if(route.request().resourceType()!=='script'){await route.fallback();return;}await fence;await route.continue();});
   await g.reload({waitUntil:'domcontentloaded'});await g.waitForFunction(()=>window.SW?.wire248&&!SW.partyInit);
   await g.evaluate(()=>{SW.ui.tab='cmb';SW.act.open('boot263');});assert.equal(await g.locator('#ft:visible').count(),0);
   assert.ok(await g.locator('[data-a="reload"][data-id="boot-w"]').count()||await g.locator('[data-dock-btn="combat-hands"]').count());
   await g.evaluate(()=>{SW.ui.v='gm';SW.render(true);});assert.match(await g.locator('.battle-time263').first().textContent(),/6 с/);assert.equal(await g.locator('#ft:visible').count(),0);
   release();await g.waitForFunction(()=>window.SW?.partyInit);await g.evaluate(()=>SW.render(true));assert.equal(await g.locator('#ft:visible').count(),0);assert.deepEqual(errors,[]);
   console.log('PASS actual F5 and early combat/order rendering while party.js is deliberately delayed');return;
 }
 if(process.env.SOLO==='1'){
   await g.evaluate(()=>{let D=SW,c=D.norm(D.mk());c.id='solo263';c.name='Solo';c.locked=true;c.gameClock=D.clockTest.newClock(1,'23:59:54');D.S.chars=[c];D.save();D.ui.tab='cmb';D.act.open(c.id);});
   await g.locator('[data-a="combatstart"]:visible').first().click();
   await g.locator('[data-a="combatendturn"]:visible').first().click();
   const state=()=>g.evaluate(()=>{let c=SW.get('solo263');return [SW.clockTest.date(c.gameClock),c.gameClock.elapsed,c.gameClock.seconds,c.combat.seconds263,c.combat.active,c.combat.round];});
   assert.deepEqual(await state(),['День 2 · 00:00:00',0,6,6,true,2]);
   await g.reload();await g.waitForFunction(()=>window.SW?.wire248&&SW.partyInit);await g.evaluate(()=>{SW.ui.tab='cmb';SW.act.open('solo263');});
   assert.deepEqual(await state(),['День 2 · 00:00:00',0,6,6,true,2]);
   await g.locator('[data-a="combatend"]:visible').first().click();
   assert.deepEqual(await state(),['День 2 · 00:00:00',0,6,undefined,false,0]);
   assert.deepEqual(errors,[]);console.log('PASS solo actual start/endturn/F5/force end no partial round');return;
 }
 await h.evaluate(()=>{
 const D=SW,r={id:'round263',code:'TIME0263',name:'Календарь',players:[{did:'one',heroId:'hero-one',heroName:'Игрок',name:'one',build:263,heroRights:{wo:true,sh:true,fa:true,gear:true}}],npcs:[],battleVisible:true,battleDamageMode:'auto'};
 D.S.rooms=[r];D.partyInit(r);const w=D.clockTest.newClock(1,'23:00');delete w.seconds;delete w.offsetSecond;w.elapsed=59;r.party.clock=w;
 const c=D.norm(D.mk());c.id='npc263';c.name='Полный NPC';c.locked=true;c.hostCampaign={roomId:r.id,role:'npc'};c.res.wo=2;c.woundAgeRef={v:1,rows:[{id:'known263',clockId:w.id,at:0},{id:'unknown263',clockId:'',at:null}],attempts:[]};
 c.res.effects=[{id:'old-long',name:'Старый эффект',remain:0,gameTime:{clockId:w.id,ends:60,cost:0,period:0}},{id:'seconds-long',name:'Точный эффект',remain:0,gameTime:{clockId:w.id,ends:60,seconds:6,cost:0,period:0}}];D.S.chars=[c];
 const e=D.gmMake('Игрок','','',true,'');e.id='fighter-one';e.netRef={roomId:r.id,did:'one',heroId:'hero-one'};e.side='hero';D.S.gm.combat.push(e);
 const f=D.gmMake(c.name,'','',true,c.id);f.side='hero';r.npcs.push({id:'local-npc',heroId:c.id,heroMode:'link',fighter:f});
 D.wire248.setup('host','master',r);D.act.netnpcadd('local-npc',{dataset:{room:r.id}});D.save();D.render(true);
 });
 async function guest(reload){
   await g.evaluate(reload=>{const D=SW,r={code:'TIME0263',roomId:'round263',masterDid:'master',master:'Master',masterBuild:'263',name:'Календарь',rulesRev:1,rulesHave:1,rulesData:{rules:D.cp(D.S.rules),states:{},sig:D.rulesSig()},roster:[],allowMaster:true,rights:{wo:true,sh:true,fa:true,gear:true}};
   let c=D.get('hero-one');if(!reload){c=D.norm(D.mk());c.id='hero-one';c.name='Игрок';c.locked=true;c.rulesSig=r.rulesData.sig;D.S.chars=[c];if(!D.bindCampaignHero(c,r))throw Error('binding');D.touch(c);}D.wire248.setup('guest','one',r);D.ui.tab='cmb';D.act.open(c.id);},reload);
 }
 await guest(false);
 let packets=[];
 const drain=p=>p.evaluate(()=>SW.wire248.drain()),deliver=(p,ms)=>p.evaluate(ms=>ms.forEach(m=>SW.wire248.receive(m)),ms);
 async function pump(wait=450){if(wait)await h.waitForTimeout(wait);let idle=0;for(let i=0;i<30;i++){const out=await drain(g);if(out.length){packets.push(...out.filter(m=>m.t==='battleCmd'&&JSON.parse(m.text).type==='turn'));await deliver(h,out);}await h.waitForTimeout(85);const replies=(await drain(h)).filter(m=>m.to==='one');if(replies.length)await deliver(g,replies);idle=out.length||replies.length?0:idle+1;if(idle>=5)break;}}
 const order=p=>p.locator('[data-a="go"][data-v="gm"]:visible').first().click();
 async function refresh(){await g.evaluate(()=>{SW.wire248.presence();SW.wire248.request();SW.partyTick(true);});await pump();}
 await order(h);await order(g);await refresh();
 const npc=await h.evaluate(()=>SW.S.gm.combat.find(x=>x.npcRef?.npcId==='local-npc').id);
 const card=async(id,rank)=>{await h.locator('[data-a="gpick"][data-id="'+id+'"]:visible').click();await h.locator('#pc-r').selectOption(rank);await h.locator('[data-a="pcok"]').click();};
 const next=async()=>{await h.locator('[data-a="gnext"]:visible').click();await pump();};
 const own=()=>g.locator('#gm-guest-order [data-gcard="guest:TIME0263:fighter-one"]');
 const finishPC=async()=>{await own().locator('[data-a="netguestturn"]:not([data-action])').click();await pump();};
 const hostState=()=>h.evaluate(()=>{const D=SW,r=D.S.rooms[0],w=r.party.clock,c=D.get('npc263');return {n:r.battleRound?.number,phase:r.battleRound?.phase,seconds:D.battleDuration263(r),elapsed:w.elapsed,rem:w.seconds??0,date:D.clockTest.date(w),canHeal:D.magicHealEligible(c,'healing'),age:D.statWoundRows257({wo:c.res.wo,woundAgeRef:c.woundAgeRef},w).map(x=>x.age),effects:c.res.effects.map(x=>x.id),epoch:r.battleEpoch,log:w.log.filter(x=>x.deltaSeconds===6).length};});
 const remoteState=()=>g.evaluate(()=>{const D=SW,c=D.get('hero-one'),w=D.clockTest.forHero(c),v=D.wire248.state().view;return {seconds:v?.data?.round?.seconds263,date:w?D.clockTest.date(w):null,elapsed:w?.elapsed,rem:w?.seconds??0};});
 async function assertTime(n,sync=true){const z=await hostState();assert.equal(z.seconds,n*6);assert.equal(z.log,n);assert.equal(z.elapsed,59+Math.floor(n/10));assert.equal(z.rem,n*6%60);if(sync){await g.evaluate(()=>SW.partyTick(true));await pump();const v=await remoteState();assert.deepEqual(v,{seconds:z.seconds,date:z.date,elapsed:z.elapsed,rem:z.rem});}return z;}
 async function start(){await card(npc,'Т');await card('fighter-one','К');await next();}
 await start();await assertTime(0);
 // A held NPC may return after the other actor completes the window; same round must not add another six.
 await h.locator('[data-gcard="'+npc+'"] [data-a="netmasterhold"][data-action="hold"]').click();await pump();await assertTime(0);
 await finishPC();let z=await assertTime(1);assert.equal(z.phase,'finished');
 await h.locator('[data-gcard="'+npc+'"] [data-a="netmasterhold"][data-action="resume"]').click();await pump();await next();await assertTime(1);
 console.log('PASS held actor resumes same round, one completed-round increment, both peers agree');
 for(let n=2;n<=11;n++){
   await next();assert.equal((await hostState()).phase,'cards');await assertTime(n-1,false);
   await start();await assertTime(n-1,false);await next();await assertTime(n-1,false);
   await finishPC();z=await assertTime(n);console.log('PASS actual campaign round '+n+' · '+z.date);
   if(n===9)assert.ok(z.canHeal&&z.age[0]===59.9&&z.age[1]===null);
   if(n===10){
     assert.ok(z.canHeal&&z.age[0]===60&&z.age[1]===null&&!z.effects.includes('old-long')&&z.effects.includes('seconds-long'));
     const duplicate=packets.at(-1);assert.ok(duplicate);await deliver(h,[duplicate,duplicate]);await pump();await assertTime(10);
     await h.reload();await h.waitForFunction(()=>window.SW?.wire248&&SW.partyInit);await h.evaluate(()=>{const D=SW;D.wire248.setup('host','master',D.S.rooms[0]);D.ui.v='gm';D.render(true);});
     await g.reload();await g.waitForFunction(()=>window.SW?.wire248&&SW.partyInit);await guest(true);await order(g);await refresh();await assertTime(10);
     await deliver(h,[duplicate]);await pump();await assertTime(10);console.log('PASS tenth round midnight and golden hour exact, repeated actual wire message before/after F5 counted once');
   }
   if(n===11){assert.ok(!z.canHeal&&z.age[0]===60.1&&z.age[1]===null&&!z.effects.includes('seconds-long'));console.log('PASS 59:54, 60:00, 60:06 legacy wound and second-based effect boundaries');}
 }
 for(const width of [320,390,1280]){await h.setViewportSize({width,height:844});await g.setViewportSize({width,height:844});await geom(h);await geom(g);assert.match(await h.locator('.battle-time263:visible').first().innerText(),/1 мин 6 с/);assert.match(await g.locator('.battle-time263:visible').first().innerText(),/1 мин 6 с/);}
 console.log('PASS battle duration visible on both sides at 320/390/1280');
 await next();await start();await next();let pre=await hostState();assert.equal(pre.seconds,66);
 if(!await h.locator('[data-a="netbattleend"]:visible').count())await h.locator('.gm-more>summary').click();
 await h.locator('[data-a="netbattleend"]:visible').first().click();await h.locator('[data-a="netbattleendconfirm244"]').click();await pump();
 let ended=await hostState();assert.equal(ended.log,11);assert.equal(ended.rem,6);assert.equal(ended.seconds,0);assert.notEqual(ended.epoch,pre.epoch);
 await start();assert.equal((await hostState()).seconds,0);await next();await finishPC();let newBattle=await hostState();assert.equal(newBattle.seconds,6);assert.equal(newBattle.log,12);assert.equal(newBattle.rem,12);
 await next();await h.locator('[data-a="gmdeal"]:visible').first().click();await pump();let dealt=await hostState();assert.equal(dealt.seconds,6);assert.equal(dealt.log,12);console.log('PASS forced end without incomplete-round credit, independent new battle duration and no time on deal');
 // Calendar correction UI: preserve elapsed, add seconds to displayed date.
 await h.setViewportSize({width:320,height:844});
 await h.evaluate(()=>SW.act.clockMasterOpen('round263'));await geom(h);
 await h.locator('details').filter({hasText:'Исправить отображаемую дату'}).locator('summary').click();
 await h.locator('#gm-clock-day').fill('4');await h.locator('#gm-clock-time').fill('08:15:27');
 await h.locator('[data-a="clockDisplay"]:visible').click();const corr=await hostState();assert.equal(corr.date,'День 4 · 08:15:27');assert.equal(corr.rem,12);
 for(const width of [320,390,1280]){await h.setViewportSize({width,height:844});await geom(h);}
 assert.deepEqual(errors,[]);assert.deepEqual(warnings,[]);console.log('PASS calendar seconds correction and mobile geometry, zero JS / snapshot errors');
 }finally{await b.close();server.close();}}
run().catch(e=>{console.error(e);process.exit(1);});
