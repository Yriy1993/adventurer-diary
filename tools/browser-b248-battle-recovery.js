'use strict';
// Controlled application wire: only the connection and final transport send are
// substituted. Actual battleGet, battleDirty, battlePart, validation, ACK and
// campaign party handlers run unchanged. No direct snapshot injection.
const assert=require('node:assert/strict'),http=require('node:http'),path=require('node:path'),fs=require('node:fs');
const {chromium}=require('playwright'),{buyUI}=require('./ui-choice-b211');
const root=path.resolve(__dirname,'..'),types={'.js':'text/javascript','.css':'text/css','.html':'text/html'};
const hooks=`SW.wire248={setup:function(role,self,room){
 window.testWire=[];window.testConnected=true;window.testRoom=room;deviceId=function(){return self;};onlConnected=function(){return window.testConnected;};
 onlSendOne=function(t,to,pl){if(!window.testConnected)return Promise.resolve(false);window.testWire.push(Object.assign({t,to,from:self,ts:Date.now()},pl));return Promise.resolve(true);};
 onlCampaignList=function(){return role==='guest'?[room]:[];};onlCampaignHostRoom=function(){return role==='host'?SW.S.rooms[0]:null;};
 SW.net.online.selfDid=deviceId;SW.net.online.partyConnected=onlConnected;st.room=room.id||room.roomId;st.peers={};
 for(const did of (role==='host'?['one','two']:['master']))st.peers[did]={did,name:did,status:'open',transport:'mqtt',lastSeen:Date.now()};
 Object.assign(onl,{active:true,role,code:room.code,masterDid:'master',sid:onl.sid+1,key:true,subOk:true,connectedOnce:true,presBusy:false});onlNotify();},
 drain:function(){return window.testWire.splice(0);},receive:function(m){if(!window.testConnected)return;if(onl.role==='host')onlHostMsg(m);else onlGuestMsg(m);},
 request:function(){battleRequest(false);},disconnect:function(){window.testConnected=false;onlNotify();},reconnect:function(){onl.sid++;window.testConnected=true;battleRequest(false);onlNotify();},
 state:function(){var r=battleRoom(),v=r&&battleSnapshotView(r.code),c=r&&SW.campaignHero(r);return {req:battleReq&&{id:battleReq.id,dirty:battleReq.dirty},view:v,active:c?.combat.active,marker:c?.netCombatSync,blocked:c&&SW.pcPlaceBlocked243(c),build:SW_BUILD};}
 };`;
const server=http.createServer((req,res)=>{const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404).end();return;}res.setHeader('content-type',types[path.extname(f)]||'application/octet-stream');if(f===path.join(root,'net.js')){let s=fs.readFileSync(f,'utf8'),i=s.lastIndexOf('})();');res.end(s.slice(0,i)+hooks+s.slice(i));}else fs.createReadStream(f).pipe(res);});
async function run(){await new Promise(r=>server.listen(0,'127.0.0.1',r));const b=await chromium.launch();try{
 const origin='http://127.0.0.1:'+server.address().port,errors=[],warnings=[];
 async function page(width){const p=await b.newPage({viewport:{width,height:844},serviceWorkers:'block'});await p.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());p.setDefaultTimeout(30000);p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='warning'&&m.text().includes('Battle snapshot'))warnings.push(m.text());});await p.goto(origin+'/index.html');await p.waitForFunction(()=>window.SW?.wire248&&SW.partyInit);return p;}
 const [h,g1,g2]=await Promise.all([page(1280),page(390),page(1280)]);
 await h.evaluate(()=>{const D=SW,r={id:'recovery248',code:'RECV0248',name:'Recovery',players:[],npcs:[],battleVisible:true,battleDamageMode:'auto'};D.S.rooms=[r];D.partyInit(r);
 r.party.presence=[];r.party.locations=[{id:'camp248',name:'Лагерь проверки',type:'camp',status:'active',permanent:true,night:0,food:0,supplies:'own',sleep:'',healing:'',services:'',creator243:{master:true}}];
 for(const did of ['one','two']){r.players.push({did,heroId:'hero-'+did,heroName:did,name:did,build:Number(SW_BUILD),heroRights:{wo:true,sh:true,gear:did==='one'}});r.party.presence.push({did,hero:'hero-'+did,site:'camp248'});const e=D.gmMake(did,'','',true,'');e.id='fighter-'+did;e.netRef={roomId:r.id,did,heroId:'hero-'+did};e.side='hero';D.S.gm.combat.push(e);}
 D.wire248.setup('host','master',r);D.save();D.render(true);});
 async function guest(p,did,reload){await p.evaluate(({did,reload})=>{const D=SW,r={code:'RECV0248',roomId:'recovery248',masterDid:'master',master:'Master',masterBuild:String(SW_BUILD),name:'Recovery',rulesRev:1,rulesHave:1,rulesData:{rules:D.cp(D.S.rules),states:{},sig:D.rulesSig()},roster:[],allowMaster:true,rights:{wo:true,sh:true,gear:did==='one'}};let c=D.get('hero-'+did);if(!reload){c=D.norm(D.mk());c.id='hero-'+did;c.name=did;c.locked=true;c.money=10000;c.ge=[{uid:did+'-dagger',id:'dagger',qty:4,slot:''}];c.rulesSig=r.rulesData.sig;D.S.chars=[c];if(!D.bindCampaignHero(c,r))throw Error('binding');D.touch(c);}D.wire248.setup('guest',did,r);D.ui.tab='cmb';D.act.open(c.id);}, {did,reload});}
 await guest(g1,'one',false);await guest(g2,'two',false);
 const peers=[[g1,'one'],[g2,'two']],drain=p=>p.evaluate(()=>SW.wire248.drain()),deliver=(p,packets)=>p.evaluate(x=>x.forEach(m=>SW.wire248.receive(m)),packets),state=p=>p.evaluate(()=>SW.wire248.state());
 async function pump(wait=0){if(wait)await h.waitForTimeout(wait);let idle=0;for(let i=0;i<20;i++){let count=0;for(const [p] of peers){const packets=await drain(p);count+=packets.length;if(packets.length)await deliver(h,packets);}await h.waitForTimeout(95);const replies=await drain(h);count+=replies.length;for(const [p,did] of peers){const packets=replies.filter(m=>m.to===did);if(packets.length)await deliver(p,packets);}idle=count?0:idle+1;if(idle>=7)break;}}
 async function update(){await pump(580);}
 async function request(p){await p.evaluate(()=>SW.wire248.request());}
 const hostOrder=()=>h.locator('[data-a="go"][data-v="gm"]:visible').first().click(),guestOrder=p=>p.locator('[data-a="go"][data-v="gm"]:visible').first().click();
 const hostState=()=>h.evaluate(()=>{const r=SW.S.rooms[0];return {round:r.battleRound||null,epoch:r.battleEpoch,ended:r.battleEndedEpoch,rows:SW.S.gm.combat.map(e=>({id:e.id,turn:e.netTurnSerial,summon:e.netSummonSerial,card:e.card})),view:SW.netBattleSnapshot(r,'one')};});
 async function card(id,rank){await h.locator('[data-a="gpick"][data-id="'+id+'"]:visible').click();await h.locator('#pc-r').selectOption(rank);await h.locator('[data-a="pcok"]').click();}
 async function start(){await card('fighter-one','Т');if(await h.locator('[data-a="gpick"][data-id="fighter-two"]:visible').count())await card('fighter-two','2');await h.locator('[data-a="gnext"]:visible').click();assert.equal((await hostState()).round.phase,'active');await update();}
 async function finish(force=false,flush=true){if(!await h.locator('[data-a="netbattleend"]:visible').count())await h.locator('.gm-more>summary').click();await h.locator('[data-a="netbattleend"]:visible').first().click();assert.equal(await h.locator('[data-a="netbattleendconfirm244"]').innerText(),force?'Завершить принудительно':'Завершить');await h.locator('[data-a="netbattleendconfirm244"]').click();assert.equal((await hostState()).round,null);if(flush)await update();}
 for(const [p] of peers){await guestOrder(p);await request(p);}
 await hostOrder();await update();for(const [p] of peers){assert.ok((await state(p)).view?.fresh,JSON.stringify(await state(p)));assert.equal((await state(p)).blocked,false);}
 await start();let s=await state(g1);assert.equal(s.view?.data.round?.phase,'active');assert.equal(s.blocked,true);assert.match(await g1.locator('#gm-guest-order').innerText(),/one · Раунд 1/);
 const firstEpoch=s.view.data.battleEpoch;

 await g1.locator('[data-a="netguestturn"][data-id="fighter-one"]:not([data-action])').click();await update();s=await state(g1);assert.equal(s.marker.serial,1);assert.equal(s.marker.summonSerial,1);assert.equal((await state(g2)).view.data.order.find(e=>e.id==='fighter-two').active,true);
 console.log('PASS actual start, guest turn, serial '+s.marker.serial+'/'+s.marker.summonSerial);
 await finish();const endHost=await hostState();s=await state(g1);
 console.log('END host serials:',JSON.stringify(endHost.rows),'guest:',JSON.stringify({fresh:s.view?.fresh,round:s.view?.data.round,blocked:s.blocked,marker:s.marker}),'warnings:',JSON.stringify(warnings));
 if(process.env.EXPECT_B247_FAILURE==='1'){
   assert.equal(endHost.rows.find(e=>e.id==='fighter-one').turn,0);assert.equal(endHost.rows.find(e=>e.id==='fighter-one').summon,1);
   assert.equal(s.view.data.battleEpoch,firstEpoch);assert.equal(s.blocked,true);assert.ok(warnings.some(x=>x.includes('rejected by wire validation')));
   assert.equal((await state(g2)).view.data.round,null);
   await g1.reload();await g1.waitForFunction(()=>window.SW?.wire248);await guest(g1,'one',true);await guestOrder(g1);await request(g1);await update();s=await state(g1);assert.equal(s.view,null);assert.equal(s.blocked,true);assert.match(await g1.locator('#gm-guest-order').innerText(),/Ожидаем снимок/);
   await g1.locator('[data-a="go"][data-v="list"]:visible').first().click();await g1.locator('[data-a="open"][data-id="hero-one"]:visible').first().click();await g1.locator('[data-a="tab"][data-t="shop"]:visible').first().click();assert.match(await g1.locator('#view').innerText(),/Лавка недоступна/);assert.equal(await g1.locator('#shopq').count(),0);
   await g1.locator('[data-a="tab"][data-t="camp"]:visible').first().click();assert.match(await g1.locator('#view').innerText(),/Места недоступны/);assert.equal(await g1.locator('[data-a="campLeaveOpen221"]').count(),0);await guestOrder(g1);
   console.log('PASS REPRO b247 actual F5 sheet tabs: shop and places remain locked, camp property action absent');
   await start();s=await state(g1);assert.equal(s.view,null);assert.equal(s.blocked,true);console.log('PASS REPRO b247 ordinary end, F5 no order / blocked, new round still no order; unaffected guest receives end');return;
 }
 assert.equal(s.view.data.round,null);assert.equal(s.blocked,false);assert.equal(s.active,false);assert.equal(s.marker,null);
 assert.notEqual(s.view.data.battleEpoch,firstEpoch);assert.equal(warnings.length,0);
 for(const [p] of peers){assert.match(await p.locator('#gm-guest-order').innerText(),/Бой завершён/);assert.equal(await p.locator('.guest-battle-card').count(),0);assert.equal((await state(p)).blocked,false);}
 console.log('PASS ordinary end without F5: both queues disappear and saved active marker clears');
 const sheet=async(p,did)=>{let l=p.locator('[data-a="open"][data-id="hero-'+did+'"]:visible');if(!await l.count()){await p.locator('[data-a="go"][data-v="list"]:visible').first().click();l=p.locator('[data-a="open"][data-id="hero-'+did+'"]:visible');}await l.first().click();};
 const tab=(p,t)=>p.locator('[data-a="tab"][data-t="'+t+'"]:visible').first().click();
 const money=p=>p.evaluate(()=>SW.cur().money),qty=p=>p.evaluate(()=>SW.cur().ge.filter(x=>x.id==='dagger').reduce((n,x)=>n+x.qty,0));
 async function partyPoll(){for(const [p] of peers)await p.evaluate(()=>SW.partyTick(true));await pump();}
 async function peaceful(p,did){await sheet(p,did);await tab(p,'shop');assert.ok(await p.locator('#shopq').isVisible());await tab(p,'camp');assert.ok(await p.locator('[data-a="wreckTab240"]').count());assert.doesNotMatch(await p.locator('#view').innerText(),/Места недоступны/);}
 // Exact reported sequence: ordinary end, F5, normal tabs and actual operations, then start again.
 await g1.reload();await g1.waitForFunction(()=>window.SW?.wire248);await guest(g1,'one',true);await request(g1);await update();s=await state(g1);assert.equal(s.view.data.round,null);assert.equal(s.marker,null);assert.equal(s.blocked,false);
 await peaceful(g1,'one');await peaceful(g2,'two');await partyPoll();
 await tab(g1,'shop');await g1.locator('#shopq').fill('кинжал');const beforeMoney=await money(g1),beforeQty=await qty(g1),cost=await g1.evaluate(()=>SW.gd('dagger').p);await g1.locator('[data-a="shopbuy"][data-id="dagger"]').click();await buyUI(g1.locator('[data-a="buydest"][data-v="pack"]'));assert.equal(await money(g1),beforeMoney-cost);assert.equal(await qty(g1),beforeQty+1);
 await tab(g1,'bag');await g1.locator('[data-a="partyMode"][data-v="party"]').click();await partyPoll();assert.ok(await g1.locator('[data-a="partyDeposit"][data-kind="money"]').isEnabled());const cash=await money(g1),treasury=await h.evaluate(()=>SW.S.rooms[0].party.money);await g1.locator('#party-money').fill('2');await g1.locator('[data-a="partyDeposit"][data-kind="money"]').click();await partyPoll();await partyPoll();assert.equal(await money(g1),cash-2);assert.equal(await h.evaluate(()=>SW.S.rooms[0].party.money),treasury+2);
 await tab(g1,'camp');await partyPoll();assert.ok(await g1.locator('[data-a="campLeaveOpen221"][data-id="personal"]').isEnabled());const n=await qty(g1);await g1.locator('[data-a="campLeaveOpen221"][data-id="personal"]').click();await g1.locator('input[name="camp-choice221"][type="checkbox"]').first().check();await g1.locator('#camp-amount221').fill('1');await g1.locator('[data-a="campLeaveConfirm221"]').click();await partyPoll();await partyPoll();assert.equal(await qty(g1),n-1);assert.equal(await h.evaluate(()=>SW.S.rooms[0].party.storages.find(s=>s.owner?.did==='one').items[0].bundle.root.qty),1);
 console.log('PASS F5, real personal purchase, common treasury deposit, camp property operation; no loss or duplication');
 // Stay on peaceful screens: begin and end must cause actual rerender without tab switch/F5.
 await tab(g1,'shop');await tab(g2,'camp');await start();assert.match(await g1.locator('#view').innerText(),/Лавка недоступна/);assert.match(await g2.locator('#view').innerText(),/Места недоступны/);
 await guestOrder(g1);await update();assert.match(await g1.locator('#gm-guest-order').innerText(),/one · Раунд 1/);assert.ok(await g1.locator('[data-a="netguestturn"][data-id="fighter-one"]:not([data-action])').isVisible());
 await g1.locator('[data-a="netguestturn"][data-id="fighter-one"]:not([data-action])').click();await update();assert.equal((await state(g1)).marker.serial,1);
 await sheet(g1,'one');await tab(g1,'shop');assert.match(await g1.locator('#view').innerText(),/Лавка недоступна/);
 // Delay an actual generated response, then deliver dirty notice before old fragments.
 await request(g1);await deliver(h,await drain(g1));await h.waitForTimeout(200);
 const old=(await drain(h)).filter(m=>m.t==='battlePart'&&m.to==='one');assert.ok(old.length>0);
 const oldEpoch=(await state(g1)).view.data.battleEpoch;await finish(false,false);await h.waitForTimeout(650);
 const dirty=(await drain(h)).filter(m=>m.t==='battleDirty');assert.ok(dirty.some(m=>m.to==='one'));for(const [p,did] of peers)await deliver(p,dirty.filter(m=>m.to===did));
 await deliver(g1,old.slice().reverse().concat(old));assert.equal((await state(g1)).view.data.battleEpoch,oldEpoch);assert.equal((await state(g1)).view.fresh,false);assert.equal((await state(g1)).blocked,true);
 assert.match(await g1.locator('#view').innerText(),/Лавка недоступна|нет актуального состояния боя/);await update();assert.ok(await g1.locator('#shopq').isVisible());assert.ok(await g2.locator('[data-a="wreckTab240"]').count());assert.equal((await state(g1)).marker,null);await deliver(g1,old.concat(old));assert.equal((await state(g1)).marker,null);assert.equal((await state(g1)).view.data.round,null);
 console.log('PASS new round, second finish, automatic shop/place rerender; delayed and duplicate old fragments cannot revive battle');
 // Real leave operation for one participant; both profiles remain connected.
 await guestOrder(g1);await update();await g1.locator('[data-a="netguestcard"][data-id="fighter-one"]').click();await g1.locator('#cs-rank').selectOption('12');await g1.locator('#cs-suit').selectOption('0');await g1.locator('[data-a="cardok"]').click();await update();assert.equal((await hostState()).round.phase,'cards');assert.equal((await hostState()).rows[0].card.r,'Т');console.log('PASS retained roster can still choose own physical card for the next battle');
 await start();await sheet(g2,'two');await tab(g2,'cmb');
 const leave=g2.locator('[data-a="netbattleleave"]:visible');if(!await leave.count())console.log('LEAVE UI',await g2.locator('#view').innerText());await leave.click();
 await g2.locator('#md button').filter({hasText:/^Выйти$/}).click();await update();
 assert.equal((await state(g2)).blocked,false);assert.equal((await state(g2)).marker,null);assert.equal((await hostState()).rows.some(x=>x.id==='fighter-two'),false);assert.equal((await state(g1)).blocked,true);
 await peaceful(g2,'two');console.log('PASS nonparticipating PC can use peaceful screens while another PC is in active battle');
 // Approved and unresolved rows represent distinct authority decisions, as in
 // the b245 scenario. The actual wire must deliver only the approved result.
 await h.evaluate(()=>{let r=SW.S.rooms[0],row={did:'master',heroId:'master-npc',sender:'Ведущий',target:'fighter-one',name:'one',damage:2,ap:0,epoch:r.battleEpoch,status:'pending',at:Date.now()};r.battleDamageRequests=[{...row,id:'approved-248',delivery:{did:'one',heroId:'hero-one'}},{...row,id:'unapproved-248'}];});
 await finish(true);await update();assert.equal((await state(g1)).blocked,false);assert.equal((await state(g2)).blocked,false);
 let rows=await h.evaluate(()=>SW.S.rooms[0].battleDamageRequests.map(x=>[x.id,x.status]));assert.deepEqual(rows,[['approved-248','applied'],['unapproved-248','rejected']]);
 assert.equal(await g1.evaluate(()=>SW.S.netReceipts.filter(row=>row.id==='battle:approved-248').length),1);assert.equal(await g1.evaluate(()=>SW.S.netReceipts.filter(row=>row.id==='battle:unapproved-248').length),0);
 await g1.reload();await g1.waitForFunction(()=>window.SW?.wire248);await guest(g1,'one',true);await request(g1);await update();assert.equal(await g1.evaluate(()=>SW.S.netReceipts.filter(row=>row.id==='battle:approved-248').length),1);
 console.log('PASS forced finish preserves exactly one approved delivery and rejects unresolved request, including F5');
 // Legacy b247 host save contains impossible 0/1 counters. No validator relaxation.
 await h.evaluate(()=>{let e=SW.S.gm.combat.find(x=>x.id==='fighter-one');e.netTurnSerial=0;e.netSummonSerial=1;localStorage.setItem(SW.KEY,JSON.stringify(SW.S));});
 await h.reload();await h.waitForFunction(()=>window.SW?.wire248);await h.evaluate(()=>{SW.wire248.setup('host','master',SW.S.rooms[0]);});await hostOrder();await request(g1);await update();assert.equal((await state(g1)).view.data.order.find(x=>x.owned&&x.kind==='pc').summonSerial,0);
 await start();assert.equal((await hostState()).rows[0].summon,0);assert.equal((await state(g1)).view.data.round.phase,'active');assert.equal((await state(g2)).blocked,false);
 // Reconnect while known active: UI must not offer a bypass until authority answers.
 await sheet(g1,'one');await tab(g1,'shop');await g1.evaluate(()=>SW.wire248.reconnect());assert.equal((await state(g1)).blocked,true);await tab(g1,'camp');assert.match(await g1.locator('#view').innerText(),/нет актуального состояния боя/);await g1.locator('[data-a="netBattleRefresh248"]').click();await update();assert.equal((await state(g1)).view.data.round.phase,'active');assert.equal((await state(g1)).blocked,true);
 await finish();assert.equal((await state(g1)).blocked,false);assert.ok(await g1.locator('[data-a="wreckTab240"]').count());
 // Miss more than one epoch: saved marker belongs to a battle older than
 // the host's single endedEpoch. Reconnect must reset, not replay old turns.
 await start();const oldMarker=(await state(g1)).marker.epoch;await g1.evaluate(()=>SW.wire248.disconnect());assert.equal((await state(g1)).blocked,true);
 await finish();await start();await finish();await start();const current=await hostState();assert.notEqual(current.ended,oldMarker);assert.notEqual(current.epoch,oldMarker);
 await g1.evaluate(()=>SW.wire248.reconnect());await update();let recovered=await state(g1);assert.equal(recovered.marker.epoch,current.epoch);assert.equal(recovered.marker.serial,0);assert.equal(recovered.blocked,true);await finish();assert.equal((await state(g1)).blocked,false);
 console.log('PASS reconnect after missing multiple epochs resets marker and accepts latest authoritative round');
 assert.equal(await h.evaluate(()=>SW.S.rooms[0].players.find(p=>p.did==='two').heroRights.gear),false);for(const p of [h,g1,g2])assert.deepEqual(await p.evaluate(()=>[SW_BUILD,SW_BOOT_ERRORS.length]),[process.env.BROWSER_BUILD||'248',0]);
 assert.equal(errors.length,0,JSON.stringify(errors));assert.equal(warnings.length,0,JSON.stringify(warnings));
 console.log('PASS old b247 counters, reconnect while active, automatic peaceful recovery, explicit gear=false unchanged');
 }finally{await b.close();server.close();}}
run().catch(e=>{console.error(e);process.exitCode=1;server.close();});
