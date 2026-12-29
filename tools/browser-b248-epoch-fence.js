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
 request:function(){battleRequest(false);},disconnect:function(){window.testConnected=false;onlNotify();},reconnect:function(){onl.sid++;window.testConnected=true;battleRequest(false);onlNotify();},
 state:function(){var r=battleRoom(),v=r&&battleSnapshotView(r.code),c=r&&SW.campaignHero(r);return {req:battleReq&&{id:battleReq.id,dirty:battleReq.dirty},view:v,active:c?.combat.active,marker:c?.netCombatSync,blocked:c&&SW.pcPlaceBlocked243(c),build:SW_BUILD};}
 };`;
const server=http.createServer((req,res)=>{const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404).end();return;}res.setHeader('content-type',types[path.extname(f)]||'application/octet-stream');if(f===path.join(root,'net.js')){let s=fs.readFileSync(f,'utf8'),i=s.lastIndexOf('})();');res.end(s.slice(0,i)+hooks+s.slice(i));}else fs.createReadStream(f).pipe(res);});
async function run(){await new Promise(r=>server.listen(0,'127.0.0.1',r));const b=await chromium.launch();try{
 const origin='http://127.0.0.1:'+server.address().port,errors=[],warnings=[];
 async function page(width){const p=await b.newPage({viewport:{width,height:844},serviceWorkers:'block'});await p.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());p.setDefaultTimeout(10000);p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='warning'&&m.text().includes('Battle snapshot'))warnings.push(m.text());});await p.goto(origin+'/index.html');await p.waitForFunction(()=>window.SW?.wire248&&SW.partyInit);return p;}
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
 await g1.locator('[data-a="netguestturn"][data-id="fighter-one"]:not([data-action])').click();
 const held=(await drain(g1)).find(m=>m.t==='battleCmd'&&JSON.parse(m.text).type==='turn');assert.ok(held);
 await finish();await start();const before=await hostState();assert.notEqual(before.epoch,firstEpoch);assert.equal(before.round.rev,JSON.parse(held.text).rev);
 await deliver(h,[held,held]);await update();const after=await hostState();
 console.log('OLD TURN',JSON.stringify({payload:JSON.parse(held.text),before:before.round,after:after.round}));
 assert.deepEqual(after.round,before.round);assert.equal(JSON.parse(held.text).epoch,firstEpoch);assert.equal(after.rows.find(x=>x.id==='fighter-one').turn,0);assert.equal(await h.evaluate(id=>SW.S.rooms[0].battleReceipts.find(x=>x.id===id).result,JSON.parse(held.text).id),'conflict');console.log('PASS delayed old command rejected in the next epoch with same round/rev');
 await finish();
 await g1.locator('[data-a="netguestcard"][data-id="fighter-one"]').click();await g1.locator('#cs-rank').selectOption('12');await g1.locator('#cs-suit').selectOption('0');await g1.locator('[data-a="cardok"]').click();
 const heldCard=(await drain(g1)).find(m=>m.t==='battleCmd'&&JSON.parse(m.text).type==='card');assert.ok(heldCard);
 const cardPayload=JSON.parse(heldCard.text);assert.equal(cardPayload.rev,0);await start();await finish();const prep=await hostState();assert.notEqual(prep.epoch,cardPayload.epoch);
 await deliver(h,[heldCard,heldCard]);await update();const unchanged=await hostState();assert.equal(unchanged.round,null);assert.ok(unchanged.rows.every(e=>e.card===null));
 assert.equal(await h.evaluate(id=>SW.S.rooms[0].battleReceipts.find(x=>x.id===id).result,cardPayload.id),'conflict');assert.equal(errors.length,0);assert.equal(warnings.length,0);
 console.log('PASS delayed physical card rejected in different epoch at identical preparation revision');
 }finally{await b.close();server.close();}}
run().catch(e=>{console.error(e);process.exitCode=1;server.close();});
