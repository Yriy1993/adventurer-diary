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
 const extra=process.env.EXTRA==='1',h=extra?null:await page(1280),g1=extra?null:await page(390),g2=await page(320);



 async function setup(p,role,carry) {
 await p.evaluate(({role,carry})=>{
 const D=SW;if(!window.testToasts){window.testToasts=[];const orig=D.toast;D.toast=function(...args){window.testToasts.push(String(args[0]));return orig.apply(this,args);};}const c=D.norm(D.mk());c.id=role;c.name=role==='host'?'Полный NPC':'Герой';c.locked=true;c.at.strength=12;c.sk.shooting=8;c.money=1000;c.cmb.handMode='one';
 D.S.rules.setting.carryRules=carry;
 c.ge=[{uid:'test-weapon',id:'ak47',qty:1,slot:'hands',mag:0,magMax:30},...['small','medium','large'].map(id=>({uid:'test-'+id,id,qty:1,left:100,slot:''}))];
 D.S.chars=[c];
 if(role==='host'){const r={id:'ammo-262',code:'AMMO0262',name:'Тест',players:[],npcs:[],battleVisible:true};D.S.rooms=[r];D.partyInit(r);c.hostCampaign={roomId:r.id,role:'npc'};const f=D.gmMake(c.name,'','',true,c.id);f.side='hero';r.npcs.push({id:'ammo-npc',heroId:c.id,heroMode:'link',fighter:f});D.wire248.setup('host','master',r);}
 D.save();D.ui.tab='cmb';D.act.open(c.id);
 },{role,carry});
 }
 const state=p=>p.evaluate(()=>{const D=SW,c=D.cur(),w=D.itemOf(c,c.ge[0]);return{carry:D.setOn('carryRules'),ammo:w.ammo,mag:c.ge[0].mag,small:c.ge.find(g=>g.id==='small')?.left,medium:c.ge.find(g=>g.id==='medium')?.left,large:c.ge.find(g=>g.id==='large')?.left,pool:D.pools(c,w.ammo).map(g=>g.id),toast:window.testToasts?.slice(-1)[0]};});
 async function geometry(p){assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));}
 const reload=p=>p.locator('[data-a="reload"][data-id="test-weapon"]:visible').first();
 async function openHands(p){if(!await reload(p).count()){const b=p.locator('[data-dock-btn="combat-hands"]:visible');if(await b.count())await b.click();}await reload(p).waitFor();}
 for(const p of extra?[]:[h,g1,g2]){
 const role=p===h?'host':'pc';
 await setup(p,role,p!==g2);
 await openHands(p);await geometry(p);
 const before=await state(p);assert.equal(before.ammo,'medium');assert.deepEqual(before.pool,['medium']);
 await reload(p).click();
 const got=await state(p);assert.deepEqual([got.mag,got.small,got.medium,got.large],[30,100,70,100]);console.log('PASS peaceful reload',role,p.viewportSize(),got);
 // saved old-style item without an instance override; reload and check real persistence
 await p.reload();await p.waitForFunction(()=>window.SW?.wire248&&SW.partyInit);await p.evaluate(role=>{SW.ui.tab='cmb';SW.act.open(role);},role);
 await openHands(p);assert.deepEqual([(await state(p)).mag,(await state(p)).medium],[30,70]);
 // Exercise existing instance editor, which must show category and preserve a manual change.
 await p.evaluate(()=>{SW.ui.tab='gear';SW.render(true);});const edit=p.locator('[data-a="edititem"][data-id="test-weapon"]:visible').first();if(await edit.count())await edit.click();else await p.evaluate(()=>SW.act.edititem('test-weapon'));
 const select=p.locator('#f-ammo');await select.waitFor();assert.equal(await select.inputValue(),'medium');
 assert.ok((await select.locator('option').allTextContents()).some(t=>t.includes('Большой калибр')));
 await select.selectOption('small');await p.locator('[data-a="savegear"]:visible').click();
 assert.equal((await state(p)).ammo,'small');
 console.log('PASS editor saves explicit override independently',role,p.viewportSize());
 }

 await setup(g2,'pc',false);
 await g2.evaluate(()=>{const D=SW,c=D.cur();c.ge=c.ge.filter(g=>g.id!=='medium');D.touch(c);D.ui.tab='shop';D.render(true);});
 await g2.locator('#shopq').fill('Пули средний');
 const money=await g2.evaluate(()=>SW.cur().money),price=await g2.evaluate(()=>SW.gd('medium').p);
 await g2.locator('[data-a="shopbuy"][data-id="medium"]').click();
 const dest=g2.locator('[data-a="buydest"][data-v="pack"]');
 await dest.evaluate(el=>{const d=el.closest('details');if(d)d.open=true;});await dest.click();
 assert.equal(await g2.evaluate(()=>SW.cur().money),money-price);
 await g2.evaluate(()=>{SW.ui.tab='cmb';SW.render(true);});await openHands(g2);await reload(g2).click();
 const purchased=await state(g2);assert.deepEqual([purchased.mag,purchased.medium,purchased.small,purchased.large],[30,70,100,100]);
 console.log('PASS actual shop purchase of compatible fictional resource and exact debit');
 await g2.locator('[data-a="shoot"][data-id="test-weapon"]:visible').first().click();
 let fired=await state(g2);assert.equal(fired.mag,29);assert.equal(fired.medium,70);
 console.log('PASS one simulated attack consumes one loaded counter only');
 await g2.evaluate(()=>{SW.ui.tab='shop';SW.render(true);});
 await g2.locator('[data-a="newgear"]:visible').first().click();
 await g2.locator('#f-c').selectOption('ranged');
 await g2.locator('#f-n').fill('Синтетический предмет для теста');
 await g2.locator('#f-ammo').selectOption('battery');
 await g2.locator('#f-sh').fill('4');
 await g2.locator('[data-a="savegear"]:visible').click();
 assert.equal(await g2.evaluate(()=>SW.GEAR().find(x=>x.n==='Синтетический предмет для теста')?.ammo),'battery');
 console.log('PASS real creation form saves selected game ammunition category');
 if(extra){assert.deepEqual(errors,[]);return;}
 // Simulate ordinary active solo combat through the real start button separately in both modes.
 for(const p of [g1,g2]){
 await setup(p,'pc',p===g1);
 await openHands(p);
 const dockClose=p.locator('[data-dock-x]:visible');if(await dockClose.count())await dockClose.click();
 await p.locator('[data-a="combatstart"]:visible').first().click();await openHands(p);
 assert.ok(await p.evaluate(()=>SW.cur().combat.active));
 await reload(p).click();let got=await state(p);assert.deepEqual([got.mag,got.medium],[0,100]);assert.match(got.toast,/быстром доступе/);
 // Explicit handler injection cannot bypass quick-only constraint.
 await p.evaluate(()=>{SW.act.chargefrom('test-medium');SW.act.chargeall('medium');});
 assert.deepEqual([(await state(p)).mag,(await state(p)).medium],[0,100]);
 // Valid quick belt fixture: one source in an available zone, not a fictional chest slot.
 await p.evaluate(()=>{const D=SW,c=D.cur(),m=c.ge.find(g=>g.id==='medium');m.slot='belt';D.touch(c);D.render(true);});
 await openHands(p);await reload(p).click();got=await state(p);assert.deepEqual([got.mag,got.medium,got.small,got.large],[30,70,100,100]);
 console.log('PASS battle pack denied, quick source accepted',p.viewportSize());
 }
 // Check the whole effective game catalog's declared groups resolve, variants not mixed.
 const catalogue=await h.evaluate(()=>{const D=SW,gear=D.GEAR(),ammo=gear.filter(x=>x.c==='ammo');return gear.filter(g=>g.c==='ranged').map(g=>({id:g.id,fam:g.ammo||null,compatible:ammo.filter(a=>D.ammoFits(g,a)).map(a=>a.id)}));});
 const missing=catalogue.filter(x=>x.fam&&!x.compatible.length);assert.deepEqual(missing,[]);
 assert.deepEqual(catalogue.find(x=>x.id==='ak47').compatible,['medium']);
 console.log('PASS catalog rows',catalogue.length,'families',Array.from(new Set(catalogue.map(x=>x.fam))), 'no missing');console.log('CATALOG '+JSON.stringify(catalogue.reduce((a,x)=>(a[x.fam||'manual']=(a[x.fam||'manual']||0)+1,a),{})));
 assert.deepEqual(errors,[]);
 console.log('PASS no JavaScript errors');
 }finally{await b.close();server.close();}}
run().catch(e=>{console.error(e);process.exit(1);});
