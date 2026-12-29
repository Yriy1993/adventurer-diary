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
 await h.evaluate(()=>{const D=SW,r={id:'recovery248',code:'RECV0248',name:'Recovery',players:[],npcs:[],battleVisible:true,battleDamageMode:'auto'};D.S.rooms=[r];D.partyInit(r);
 r.party.presence=[];r.party.locations=[{id:'camp248',name:'Лагерь проверки',type:'camp',status:'active',permanent:true,night:0,food:0,supplies:'own',sleep:'',healing:'',services:'',creator243:{master:true}}];
 for(const did of ['one','two']){r.players.push({did,heroId:'hero-'+did,heroName:did,name:did,build:Number(SW_BUILD),heroRights:{wo:true,sh:true,fa:true,gear:did==='one'}});r.party.presence.push({did,hero:'hero-'+did,site:'camp248'});const e=D.gmMake(did,'','',true,'');e.id='fighter-'+did;e.netRef={roomId:r.id,did,heroId:'hero-'+did};e.side='hero';D.S.gm.combat.push(e);}
 const c=D.norm(D.mk());c.id='npc-caster';c.name='Дрейк';c.locked=true;c.hostCampaign={roomId:r.id,role:'npc'};c.ed=[{id:'ab_magic',count:1}];c.pw=D.PW.map(p=>({id:p.id}));c.xp=100;c.sk.spellcasting=8;c.res.pp=100;c.res.wo=2;c.woundAges=[0,0];D.S.chars.push(c);const fighter=D.gmMake(c.name,'','',true,c.id);fighter.side='hero';r.npcs.push({id:'npc-drake',heroId:c.id,heroMode:'link',fighter});D.act.netnpcadd('npc-drake',{dataset:{room:r.id}});
 D.wire248.setup('host','master',r);D.save();D.render(true);});
 async function guest(p,did,reload){await p.evaluate(({did,reload})=>{const D=SW,r={code:'RECV0248',roomId:'recovery248',masterDid:'master',master:'Master',masterBuild:String(SW_BUILD),name:'Recovery',rulesRev:1,rulesHave:1,rulesData:{rules:D.cp(D.S.rules),states:{},sig:D.rulesSig()},roster:[],allowMaster:true,rights:{wo:true,sh:true,fa:true,gear:did==='one'}};let c=D.get('hero-'+did);if(!reload){c=D.norm(D.mk());c.id='hero-'+did;c.name=did;c.locked=true;c.money=10000;c.ge=[];c.ed=[{id:'ab_magic',count:1}];c.pw=Object.values(D.PW||{}).map(p=>({id:p.id}));if(!c.pw.length)c.pw=D.PW.map(p=>({id:p.id}));c.xp=100;c.sk.spellcasting=8;c.res.pp=100;c.res.wo=2;c.woundAges=[0,0];c.rulesSig=r.rulesData.sig;D.S.chars=[c];if(!D.bindCampaignHero(c,r))throw Error('binding');D.touch(c);}D.wire248.setup('guest',did,r);D.ui.tab='cmb';D.act.open(c.id);}, {did,reload});}
 await guest(g1,'one',false);await guest(g2,'two',false);
 const peers=[[g1,'one'],[g2,'two']],drain=p=>p.evaluate(()=>SW.wire248.drain()),deliver=(p,packets)=>p.evaluate(x=>x.forEach(m=>SW.wire248.receive(m)),packets),state=p=>p.evaluate(()=>SW.wire248.state());
 async function pump(wait=0){if(wait)await h.waitForTimeout(wait);let idle=0;for(let i=0;i<20;i++){let count=0;for(const [p] of peers){const packets=await drain(p);count+=packets.length;if(packets.length){await deliver(h,packets);const dup=packets.filter(m=>m.t==='battleCmd'&&JSON.parse(m.text).type==='powerBatch');if(dup.length)await deliver(h,dup);}}await h.waitForTimeout(95);const replies=await drain(h);count+=replies.length;for(const [p,did] of peers){const packets=replies.filter(m=>m.to===did);if(packets.length)await deliver(p,packets);}idle=count?0:idle+1;if(idle>=6)break;}}
 async function update(){await pump(580);}
 async function request(p){await p.evaluate(()=>SW.wire248.request());}
 const hostOrder=()=>h.locator('[data-a="go"][data-v="gm"]:visible').first().click(),guestOrder=p=>p.locator('[data-a="go"][data-v="gm"]:visible').first().click();
 const hostState=()=>h.evaluate(()=>{const r=SW.S.rooms[0];return {round:r.battleRound||null,epoch:r.battleEpoch,ended:r.battleEndedEpoch,rows:SW.S.gm.combat.map(e=>({id:e.id,turn:e.netTurnSerial,summon:e.netSummonSerial,card:e.card})),view:SW.netBattleSnapshot(r,'one')};});
 async function card(id,rank){await h.locator('[data-a="gpick"][data-id="'+id+'"]:visible').click();await h.locator('#pc-r').selectOption(rank);await h.locator('[data-a="pcok"]').click();}
 async function start(){await card('fighter-one','Т');if(await h.locator('[data-a="gpick"][data-id="fighter-two"]:visible').count())await card('fighter-two','2');for(const id of await h.locator('[data-a="gpick"]:visible').evaluateAll(es=>es.map(e=>e.dataset.id))){if(!['fighter-one','fighter-two'].includes(id))await card(id,'3');}await h.locator('[data-a="gnext"]:visible').click();assert.equal((await hostState()).round.phase,'active');await update();}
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


 await h.evaluate(()=>{let r=SW.S.rooms[0];r.party.clock=SW.clockTest.newClock(1,'12:00');r.battleDamageMode='approval';SW.save();});
 await update();await start();
 const ledger=()=>h.evaluate(()=>SW.S.rooms[0].battleDamageRequests||[]);
 const wstatus=(p,id)=>p.evaluate(id=>{let c=SW.get(id),w=SW.clockTest.forHero(c);return {wo:c.res.wo,w:w?.id,rows:c.woundAgeRef?.rows,why:SW.magicHealReason251?.(c,'healing')};},id);
 // Fixture: use the actual campaign clock on host; on guests obtain it through the party snapshot.
 for(const [p] of peers)await p.evaluate(()=>SW.partyTick(true));await update();
 console.log('CLOCK',await wstatus(g1,'hero-one'),await wstatus(g2,'hero-two'),await wstatus(h,'npc-caster'));
 assert.ok((await wstatus(h,'npc-caster')).w,'host clock missing');
 assert.equal((await wstatus(h,'npc-caster')).why,'unknownAge','historical unknown wound must remain unknown');
 // Enter new wounds by normal controls, then check they have the date of the current clock.
 await openSheet(h,'npc-caster');await h.evaluate(()=>{let c=SW.cur();c.res.wo=0;SW.save();SW.act.wo('',{dataset:{n:'1'}});});
 assert.equal((await wstatus(h,'npc-caster')).why,'');
 await openSheet(g1,'hero-one');for(let i=0;i<4;i++)await g1.locator('[data-a="atks"][data-n="1"]:visible').click();await update();
 let before=await pp(g1),id=await h.evaluate(()=>SW.S.gm.combat.find(e=>e.name==='Дрейк').id);await heal(g1,'healing',id);await update();
 assert.equal(await pp(g1),before-3);assert.equal(await wo(h,'npc-caster'),0);assert.equal((await ledger()).filter(x=>x.powerId==='healing').at(-1).status,'applied');console.log('PASS PC -> full NPC actual wound, damage approval mode but effects automatic');
 // NPC acts next; clock on player is required for the fresh wound test.
 await guestOrder(g1);await g1.locator('[data-a="netguestturn"][data-id="fighter-one"]:not([data-action])').click();await update();
 await openSheet(g1,'hero-one');await g1.evaluate(()=>{let c=SW.cur();c.res.wo=0;SW.save();SW.act.wo('',{dataset:{n:'1'}});});
 await update();assert.ok((await wstatus(g1,'hero-one')).w,'guest clock missing');assert.equal((await wstatus(g1,'hero-one')).why,'');
 await openSheet(h,'npc-caster');for(let i=0;i<4;i++)await h.locator('[data-a="atks"][data-n="1"]:visible').click();before=await pp(h);
 await heal(h,'healing','fighter-one');await update();assert.equal(await pp(h),before-3);assert.equal(await wo(g1,'hero-one'),0);assert.equal((await ledger()).filter(x=>x.powerId==='healing').at(-1).status,'applied');
 console.log('PASS full NPC -> PC actual fresh wound and receipt');
 // Directly verify known expired and undated records without altering real profile.
 await h.evaluate(()=>{const c=SW.cur(),w=SW.clockTest.forHero(c);w.elapsed=120;SW.act.wo('',{dataset:{n:'1'}});c.woundAgeRef.rows[0].at=0;SW.save();});
 assert.equal((await wstatus(h,'npc-caster')).why,'oldWounds');
 console.log('PASS expired wound cannot be healed by ordinary healing');
 assert.deepEqual(errors,[]);console.log('PASS targeted healing regression');
 }finally{await b.close();server.close();}}
run().catch(e=>{console.error(e);process.exitCode=1;server.close();});
