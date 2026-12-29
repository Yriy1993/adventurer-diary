'use strict';
// Controlled browser-to-browser application protocol; no public MQTT.
const assert=require('node:assert/strict'),http=require('node:http'),path=require('node:path'),fs=require('node:fs');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),types={'.js':'text/javascript','.css':'text/css','.html':'text/html'};
const hooks=`SW.reactWire234={setup:function(role,self,room){
 window.testWire=[];window.testConnected=true;window.testRoom=room;deviceId=function(){return self;};onlConnected=function(){return window.testConnected;};
 onlSendOne=function(t,to,pl){if(!window.testConnected)return Promise.resolve(false);window.testWire.push(Object.assign({t,to,from:self,ts:Date.now()},pl));return Promise.resolve(true);};
 onlCampaignList=function(){return role==='guest'?[room]:[];};onlCampaignHostRoom=function(){return role==='host'?SW.S.rooms[0]:null;};
 st.room=room.id||room.roomId;st.peers={};for(const did of (role==='host'?['one','two']:['master']))st.peers[did]={did,name:did,status:'open',transport:'mqtt',lastSeen:Date.now()};
 Object.assign(onl,{active:true,role,code:room.code,masterDid:'master',sid:onl.sid+1,key:true,subOk:true,connectedOnce:true,presBusy:false});},
 view:function(data){battleViews[onl.code]={sid:onl.sid,at:Date.now(),data,stale:false};reactionFlush(battleRoom());onlNotify();},
 drain:function(){return window.testWire.splice(0);},receive:function(m){if(m.t==='battleCmd')battleHostCommand(st.peers[m.from],m);else if(m.t==='battleAck')battleAck(m);}};`;
const server=http.createServer((req,res)=>{const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404).end();return;}res.setHeader('content-type',types[path.extname(f)]||'application/octet-stream');if(f===path.join(root,'net.js')){let s=fs.readFileSync(f,'utf8'),i=s.lastIndexOf('})();');res.end(s.slice(0,i)+hooks+s.slice(i));}else fs.createReadStream(f).pipe(res);});
async function run(){await new Promise(r=>server.listen(0,'127.0.0.1',r));const b=await chromium.launch();try{
 const origin='http://127.0.0.1:'+server.address().port;async function page(){const p=await b.newPage({viewport:{width:390,height:844},serviceWorkers:'block'});await p.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());await p.goto(origin+'/index.html');await p.waitForFunction(()=>window.SW?.reactWire234&&SW.netBattleSnapshot&&SW.partyInit);return p;}
 const [h,g1,g2]=await Promise.all([page(),page(),page()]);
 await h.evaluate(()=>{const D=SW,r={id:'reaction-234',code:'REACT234',name:'Test',players:[],npcs:[],battleVisible:true,battleEpoch:'epoch234',battleDamageMode:'auto',battleRound:{number:1,phase:'active',rev:1,current:'',held:[],done:[],memberDone:[]}};D.S.rooms=[r];D.partyInit(r);for(const did of ['one','two']){r.players.push({did,heroId:'hero-'+did,heroName:did,name:did,build:Number(SW_BUILD),heroRights:{wo:true,sh:true}});const e=D.gmMake(did,'','',true,'');e.id='fighter-'+did;e.netRef={roomId:r.id,did,heroId:'hero-'+did};e.card={r:did==='one'?'Т':'2',s:0};D.S.gm.combat.push(e);}let c=D.norm(D.mk());c.id='caster';c.name='Заклинатель';c.locked=true;c.hostCampaign={roomId:r.id,role:'npc'};c.xp=20;c.ed=[{id:'ab_magic',count:1}];c.pw=[{id:'boostLower'}];c.sk.spellcasting=8;c.res.pp=10;c.res.card={r:'Т',s:1};D.S.chars.push(c);let f=D.gmMake(c.name,'','',true,c.id);f.side='hero';r.npcs.push({id:'npc-caster',heroId:c.id,heroMode:'link',fighter:f});D.act.netnpcadd('npc-caster',{dataset:{room:r.id}});let live=D.S.gm.combat.find(x=>x.npcRef?.npcId==='npc-caster');live.card={r:'Т',s:1};r.battleRound.current=D.gmGroupKey(live);D.act.netgmopen();D.reactWire234.setup('host','master',r);D.save();});
 async function guest(p,did,reload){await p.evaluate(({did,reload})=>{const D=SW,r={code:'REACT234',roomId:'reaction-234',masterDid:'master',master:'Master',masterBuild:String(SW_BUILD),name:'Test',rulesRev:1,rulesHave:1,rulesData:{rules:D.cp(D.S.rules),states:{},sig:D.rulesSig()},roster:[],allowMaster:true};let c=D.get('hero-'+did);if(!reload){c=D.norm(D.mk());c.id='hero-'+did;c.name=did;c.locked=true;c.at.strength=8;c.rulesSig=r.rulesData.sig;D.S.chars=[c];if(!D.bindCampaignHero(c,r))throw Error('binding');if(did==='one'){c.res.sh=true;c.res.wo=1;c.states.push('shaken');}D.touch(c);}D.reactWire234.setup('guest',did,r);D.ui.tab='cmb';D.act.open(c.id);}, {did,reload});}
 const snap=did=>h.evaluate(did=>SW.netBattleSnapshot(SW.S.rooms[0],did),did),view=async(p,did)=>p.evaluate(x=>SW.reactWire234.view(x),await snap(did));
 await guest(g1,'one',false);await guest(g2,'two',false);

 await h.evaluate(()=>SW.act.open('caster'));
 await h.locator('[data-a="tab"][data-t="cmb"]').first().click();
 const dock=h.locator('[data-dock-btn="combat-powers"]:visible');if(await dock.count())await dock.first().click();
 const ability=h.locator('[data-a="quickcast"][data-id="boostLower"]:visible');if(!await ability.count())await h.locator('summary:visible').filter({hasText:'Изученные силы'}).first().click();
 await ability.first().click();await h.locator('#cp-roll').fill('8');await h.locator('#cp-final').check();await h.locator('#cp-choice').selectOption('lower:at:strength');await h.locator('[data-a="castapply"][data-id="boostLower"]').click();
 for(const did of ['one','two'])await h.locator('#md label').filter({hasText:did}).locator('[data-net-target]').check();
 await h.locator('[data-a="netpowerapply"]').click();

 const initial=await h.evaluate(()=>({pp:SW.get('caster').res.pp,actions:SW.get('caster').combat.actions,checks:SW.S.rooms[0].battleAreaChecks225}));
 assert.equal(initial.pp,6);assert.equal(initial.actions,1);assert.equal(initial.checks.length,2);
 await view(g1,'one');await view(g2,'two');
 const d1=g1.locator('#area-reaction-dialog'),d2=g2.locator('#area-reaction-dialog');await d1.waitFor({state:'visible',timeout:5000});await d2.waitFor({state:'visible',timeout:5000});assert.match(await d1.innerText(),/Сложность 8/);assert.match(await g1.locator('#md').innerText(),/Характер/);
 console.log('PASS POWER-242 boostLower paid once, per-target opposed Spirit dialogs');
 await g1.evaluate(()=>{window.testWire=[];});await g1.locator('#area-roll225').fill('7');await g1.locator('[data-a="netareaanswer225"]').click();const saved=await g1.evaluate(()=>SW.S.netReactionOutbox[0].payload);
 await g1.reload();await g1.waitForFunction(()=>window.SW?.reactWire234&&SW.partyInit);await guest(g1,'one',true);await view(g1,'one');const cmd=(await g1.evaluate(()=>SW.reactWire234.drain())).find(x=>x.t==='battleCmd'&&JSON.parse(x.text).id===saved.id);assert.ok(cmd);await h.evaluate(m=>{SW.reactWire234.receive(m);SW.reactWire234.receive(m);},cmd);
 await g2.locator('#area-roll225').fill('4');await g2.locator('[data-a="netareaanswer225"]').click();const two=(await g2.evaluate(()=>SW.reactWire234.drain())).find(x=>x.t==='battleCmd');assert.ok(two);await h.evaluate(m=>SW.reactWire234.receive(m),two);
 const ledger=await h.evaluate(()=>({checks:SW.S.rooms[0].battleAreaChecks225,rows:SW.S.rooms[0].battleDamageRequests,receipts:SW.S.rooms[0].battleReceipts}));assert.equal(ledger.checks.find(x=>x.did==='one').evaded,false);assert.equal(ledger.checks.find(x=>x.did==='two').evaded,false);assert.equal(ledger.rows.length,2);assert.equal(ledger.rows[0].powerId,'boostLower');assert.equal(ledger.rows[0].roll,4);assert.equal(ledger.receipts.filter(x=>x.id===saved.id).length,1);
 const first=await snap('one'),second=await snap('two');assert.equal(first.incoming.length,1);assert.equal(second.incoming.length,1);assert.equal(first.incoming[0].powerKind,'effect');
 for(const attempt of [1,2])assert.equal(await g1.evaluate(x=>SW.netBattleIncomingApply(window.testRoom,x),first.incoming[0]),'applied');
 const hero=await g1.evaluate(()=>{let c=SW.get('hero-one');return {effects:c.res.effects.filter(e=>e.powerId==='boostLower'),die:SW.atEff(c,'strength'),w:c.res.wo,pp:c.res.pp,receipts:SW.S.netReceipts};});assert.equal(hero.w,1);assert.equal(hero.effects.length,1);assert.equal(hero.effects[0].remain,3);assert.equal(hero.effects[0].raises,0);assert.equal(hero.effects[0].maintain,0);assert.equal(hero.receipts.filter(x=>x.id==='battle:'+first.incoming[0].id).length,1);
assert.equal(hero.die,6);assert.equal(hero.effects[0].steps,-1);
 assert.equal(second.incoming[0].roll,8);assert.equal(await g2.evaluate(x=>SW.netBattleIncomingApply(window.testRoom,x),second.incoming[0]),'applied');assert.equal(await g2.evaluate(()=>SW.atEff(SW.get('hero-two'),'strength')),4);assert.equal(await g2.evaluate(()=>SW.get('hero-two').res.effects[0].steps),-2);
 console.log('PASS POWER-242 boostLower exact opposed margin, durable replay, no extra wound or recipient PP charge');
 await g1.reload();await g1.waitForFunction(()=>window.SW?.reactWire234&&SW.partyInit);await guest(g1,'one',true);
 assert.equal(await g1.evaluate(()=>SW.get('hero-one').res.effects.filter(e=>e.powerId==='boostLower').length),1);
 await g1.evaluate(()=>{let D=SW,c=D.get('hero-one');c.combat.active=true;D.combatTick(c,true);D.combatTick(c,true);});assert.equal(await g1.evaluate(()=>SW.get('hero-one').res.effects.find(e=>e.powerId==='boostLower').remain),1);
 await g1.evaluate(()=>SW.combatTick(SW.get('hero-one'),true));assert.ok(await g1.evaluate(()=>!SW.get('hero-one').res.effects.some(e=>e.powerId==='boostLower')));
 console.log('PASS POWER-242 boostLower survives F5 and expires on third real combat tick without paying from target');
 }finally{await b.close();server.close();}}
run().catch(e=>{console.error(e);process.exitCode=1;server.close();});
