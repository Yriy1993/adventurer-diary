'use strict';
// b245 integration: real master + two guest browser profiles, controlled app wire, no live MQTT.
const assert=require('node:assert/strict'),http=require('node:http'),path=require('node:path'),fs=require('node:fs');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),types={'.js':'text/javascript','.css':'text/css','.html':'text/html'};
const hooks=`SW.reactWire234={setup:function(role,self,room){
 window.testWire=[];window.testConnected=true;window.testRoom=room;deviceId=function(){return self;};onlConnected=function(){return window.testConnected;};
 onlSendOne=function(t,to,pl){if(!window.testConnected)return Promise.resolve(false);window.testWire.push(Object.assign({t,to,from:self,ts:Date.now()},pl));return Promise.resolve(true);};
 onlCampaignList=function(){return role==='guest'?[room]:[];};onlCampaignHostRoom=function(){return role==='host'?SW.S.rooms[0]:null;};
 SW.net.online.selfDid=deviceId;SW.net.online.partyConnected=onlConnected;st.room=room.id||room.roomId;st.peers={};for(const did of (role==='host'?['one','two']:['master']))st.peers[did]={did,name:did,status:'open',transport:'mqtt',lastSeen:Date.now()};
 Object.assign(onl,{active:true,role,code:room.code,masterDid:'master',sid:onl.sid+1,key:true,subOk:true,connectedOnce:true,presBusy:false});},
 view:function(data){battleViews[onl.code]={sid:onl.sid,at:Date.now(),data,stale:false};SW.netCombatSnapshot(battleRoom(),data);reactionFlush(battleRoom());onlNotify();},
 drain:function(){return window.testWire.splice(0);},receive:function(m){if(m.t==='partyPart')partyWireReceive(st.peers[m.from],m,onl.role==='host');else if(m.t==='battleCmd')battleHostCommand(st.peers[m.from],m);else if(m.t==='battleAck')battleAck(m);}};`;
const server=http.createServer((req,res)=>{const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404).end();return;}res.setHeader('content-type',types[path.extname(f)]||'application/octet-stream');if(f===path.join(root,'net.js')){let s=fs.readFileSync(f,'utf8'),i=s.lastIndexOf('})();');res.end(s.slice(0,i)+hooks+s.slice(i));}else fs.createReadStream(f).pipe(res);});
async function run(){await new Promise(r=>server.listen(0,'127.0.0.1',r));const b=await chromium.launch();try{
 const origin='http://127.0.0.1:'+server.address().port;async function page(){const p=await b.newPage({viewport:{width:390,height:844},serviceWorkers:'block'});await p.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());await p.goto(origin+'/index.html');await p.waitForFunction(()=>window.SW?.reactWire234&&SW.netBattleSnapshot&&SW.partyInit);return p;}
 const [h,g1,g2]=await Promise.all([page(),page(),page()]);const errors=[];for(const p of [h,g1,g2])p.on('pageerror',e=>errors.push(e.message));
 await h.evaluate(()=>{const D=SW,r={id:'reaction-234',code:'REACT234',name:'Test',players:[],npcs:[],battleVisible:true,battleEpoch:'epoch234',battleDamageMode:'auto',battleRound:{number:1,phase:'active',rev:1,current:'',held:[],done:[],memberDone:[]}};D.S.rooms=[r];D.partyInit(r);r.party.locations=[{id:'camp245',name:'Лагерь интеграции',type:'camp',status:'active',permanent:true,night:0,food:0,supplies:'own',sleep:'',healing:'',services:'',creator243:{master:true}}];r.party.presence=[{did:'one',hero:'hero-one',site:'camp245'},{did:'two',hero:'hero-two',site:'camp245'},{did:'npc:caster',hero:'caster',site:'camp245'}];for(const did of ['one','two']){r.players.push({did,heroId:'hero-'+did,heroName:did,name:did,build:Number(SW_BUILD),heroRights:{wo:true,sh:true}});const e=D.gmMake(did,'','',true,'');e.id='fighter-'+did;e.netRef={roomId:r.id,did,heroId:'hero-'+did};e.card={r:did==='one'?'Т':'2',s:0};D.S.gm.combat.push(e);}let c=D.norm(D.mk());c.id='caster';c.name='Заклинатель';c.locked=true;c.hostCampaign={roomId:r.id,role:'npc'};c.ed=[{id:'ab_magic',count:1}];c.pw=[{id:'confusion'}];c.sk.spellcasting=8;c.res.pp=10;c.res.card={r:'Т',s:1};D.S.chars.push(c);let f=D.gmMake(c.name,'','',true,c.id);f.side='hero';r.npcs.push({id:'npc-caster',heroId:c.id,heroMode:'link',fighter:f});D.act.netnpcadd('npc-caster',{dataset:{room:r.id}});let live=D.S.gm.combat.find(x=>x.npcRef?.npcId==='npc-caster');live.card={r:'Т',s:1};r.battleRound.current=D.gmGroupKey(live);D.act.netgmopen();D.reactWire234.setup('host','master',r);D.save();});
 async function guest(p,did,reload){await p.evaluate(({did,reload})=>{const D=SW,r={code:'REACT234',roomId:'reaction-234',masterDid:'master',master:'Master',masterBuild:String(SW_BUILD),name:'Test',rulesRev:1,rulesHave:1,rulesData:{rules:D.cp(D.S.rules),states:{},sig:D.rulesSig()},roster:[],allowMaster:true};let c=D.get('hero-'+did);if(!reload){c=D.norm(D.mk());c.id='hero-'+did;c.name=did;c.locked=true;c.ge=[{uid:did+'-dagger',id:'dagger',qty:4,slot:''},{uid:did+'-rations',id:'rations',qty:5,slot:''}];c.rulesSig=r.rulesData.sig;D.S.chars=[c];if(!D.bindCampaignHero(c,r))throw Error('binding');if(did==='one'){c.res.sh=true;c.res.wo=1;c.states.push('shaken');}D.touch(c);}D.reactWire234.setup('guest',did,r);D.ui.tab='cmb';D.act.open(c.id);}, {did,reload});}
 const snap=did=>h.evaluate(did=>SW.netBattleSnapshot(SW.S.rooms[0],did),did),view=async(p,did)=>p.evaluate(x=>SW.reactWire234.view(x),await snap(did));
 await guest(g1,'one',false);await guest(g2,'two',false);

 const drain=p=>p.evaluate(()=>SW.reactWire234.drain()),deliver=(p,packets)=>p.evaluate(x=>x.forEach(m=>SW.reactWire234.receive(m)),packets);
 async function partyPoll(){for(const p of [g1,g2])await p.evaluate(()=>SW.partyTick(true));await g1.waitForTimeout(120);for(const p of [g1,g2]){let packets=(await drain(p)).filter(m=>m.t==='partyPart');await deliver(h,packets.slice().reverse().concat(packets));}await h.waitForTimeout(150);let replies=(await drain(h)).filter(m=>m.t==='partyPart');for(const [p,did] of [[g1,'one'],[g2,'two']])await deliver(p,replies.filter(m=>m.to===did));}
 await partyPoll();await view(g1,'one');await view(g2,'two');
 for(const [p,did] of [[g1,'one'],[g2,'two']]){
   const state=await p.evaluate(()=>({blocked:SW.pcPlaceBlocked243(SW.cur()),place:SW.pcBattlePlace243(SW.cur())}));assert.deepEqual(state,{blocked:true,place:'Лагерь интеграции'});
   await p.evaluate(()=>SW.act.netbattleopen('REACT234'));
   assert.ok(await p.locator('[data-a="campaignGuestOpen"]:visible').count());assert.ok(await p.locator('[data-a="netrequests244"]:visible').count());assert.match(await p.locator('body').innerText(),/Место боя: Лагерь интеграции/);assert.match(await p.locator('#gm-guest-order').innerText(),/Заклинатель · Раунд 1/);
   await p.evaluate(did=>{SW.ui.tab='camp';SW.act.open('hero-'+did);SW.render(true);},did);assert.match(await p.locator('body').innerText(),/Места недоступны/);
 }
 const rejected=await h.evaluate(()=>{let r=SW.S.rooms[0];return SW.partyTest.hostCommand(r,'one',{id:'blocked245',type:'siteEnter',hero:'hero-one',site:'field',expected:r.party.rev});});assert.equal(rejected.ok,false);
 console.log('PASS INTEGRATION-01 two guests see location, active name, campaign and requests simultaneously; site UI and host guard block both participants');


 await h.evaluate(()=>SW.act.open('caster'));
 await h.locator('[data-a="tab"][data-t="cmb"]').first().click();
 const dock=h.locator('[data-dock-btn="combat-powers"]:visible');if(await dock.count())await dock.first().click();
 const ability=h.locator('[data-a="quickcast"][data-id="confusion"]:visible');if(!await ability.count())await h.locator('summary:visible').filter({hasText:'Изученные силы'}).first().click();
 await ability.first().click();await h.locator('#cp-roll').fill('8');await h.locator('#cp-final').check();await h.locator('[data-a="castapply"][data-id="confusion"]').click();
 for(const did of ['one','two'])await h.locator('#md label').filter({hasText:did}).locator('[data-net-target]').check();
 await h.locator('[data-a="netpowerapply"]').click();
 const initial=await h.evaluate(()=>({pp:SW.get('caster').res.pp,actions:SW.get('caster').combat.actions,checks:SW.S.rooms[0].battleAreaChecks225}));
 assert.equal(initial.pp,8);assert.equal(initial.actions,1);assert.equal(initial.checks.length,2);assert.equal(new Set(initial.checks.map(x=>x.did)).size,2);
 await view(g1,'one');await view(g2,'two');
 const d1=g1.locator('#area-reaction-dialog'),d2=g2.locator('#area-reaction-dialog');await d1.waitFor({state:'visible',timeout:5000});await d2.waitFor({state:'visible',timeout:5000});assert.match(await d1.innerText(),/Сложность 4/);assert.match(await g1.locator('#md').innerText(),/Смекалка −4/);assert.match(await g2.locator('#md').innerText(),/Смекалка −4/);
 console.log('PASS DEF-WIRE-01 real NPC confusion spends two PP one action and separate Smarts -4 reactions automatically open on two guests');
 // First guest answers successfully, second guest's reply is held until forced finish.
 await g1.keyboard.press('Escape');assert.ok(await d1.isVisible());
 await g1.evaluate(()=>{window.testWire=[];});await g1.locator('#area-roll225').fill('8');await g1.locator('[data-a="netareaanswer225"]').click();const saved=await g1.evaluate(()=>SW.S.netReactionOutbox[0].payload);
 await g1.reload();await g1.waitForFunction(()=>window.SW?.reactWire234&&SW.partyInit);await guest(g1,'one',true);await view(g1,'one');const cmd=(await drain(g1)).find(x=>x.t==='battleCmd'&&JSON.parse(x.text).id===saved.id);assert.ok(cmd);await deliver(h,[cmd,cmd]);
 await g2.locator('#area-roll225').fill('1');await g2.locator('[data-a="netareaanswer225"]').click();const late=(await drain(g2)).find(x=>x.t==='battleCmd');assert.ok(late);

 // These rows represent a previously approved delivery and a separate,
 // unreviewed request. Only the approved one can enter a guest snapshot.
 await h.evaluate(()=>{
   const r=SW.S.rooms[0];
   const row={did:'master',heroId:'caster',sender:'Ведущий',target:'fighter-one',name:'one',damage:2,ap:0,
     epoch:r.battleEpoch,status:'pending',at:Date.now()};
   r.battleDamageRequests=[
     {...row,id:'approved-246',delivery:{did:'one',heroId:'hero-one'}},
     {...row,id:'unapproved-246',target:'fighter-two',name:'two'}
   ];
 });
 const sentBeforeEnd=await snap('one');
 assert.deepEqual(sentBeforeEnd.incoming.map(row=>row.id),['approved-246']);
 assert.deepEqual((await snap('two')).incoming,[]);
 await h.evaluate(()=>SW.act.netgmopen());if(!await h.locator('[data-a="netbattleend"]:visible').count())await h.locator('.gm-more>summary').click();await h.locator('[data-a="netbattleend"]:visible').first().click();assert.match(await h.locator('#md').innerText(),/Незакрытые заявки будут отменены/);await h.locator('[data-a="netbattleendconfirm244"]').click();
 await deliver(h,[late,late]);const after=await h.evaluate(()=>{let r=SW.S.rooms[0];return {round:r.battleRound||null,ended:r.battleEndedEpoch,checks:r.battleAreaChecks225,rows:r.battleDamageRequests||[],receipts:r.battleReceipts};});assert.equal(after.round,null);assert.equal(after.ended,'epoch234');assert.equal(after.checks.find(x=>x.did==='one').status,'resolved');assert.equal(after.checks.find(x=>x.did==='two').status,'cancelled');assert.deepEqual(after.rows.map(row=>[row.id,row.status]),[['approved-246','pending'],['unapproved-246','rejected']]);assert.equal(after.receipts.filter(x=>x.id===saved.id).length,1);
 await view(g1,'one');await view(g2,'two');for(const p of [g1,g2]){await p.waitForTimeout(200);assert.equal(await p.evaluate(()=>SW.pcPlaceBlocked243(SW.cur())),false);assert.equal(await p.locator('#area-reaction-dialog').isVisible(),false);}
 const sentAfterEnd=await snap('one');
 assert.deepEqual(sentAfterEnd.incoming,sentBeforeEnd.incoming);
 assert.deepEqual((await snap('two')).incoming,[]);
 await g1.evaluate(rows=>rows.forEach(row=>SW.netBattleIncomingApply(window.testRoom,row)),sentBeforeEnd.incoming.concat(sentAfterEnd.incoming));
 assert.equal(await g1.evaluate(()=>SW.S.netReceipts.filter(row=>row.id==='battle:approved-246').length),1);
 console.log('PASS INTEGRATION-246 approved delivery from before forced finish applies once; unresolved damage is never sent');
 console.log('PASS INTEGRATION-02 real mandatory reactions, F5 replay, forced finish and late duplicate cancel; both PC place guards release');
 // Retained initiative entries are only preparation now; host accepts post-finish property.
 for(let i=0;i<3;i++)await partyPoll();
 await g1.evaluate(()=>{SW.ui.tab='camp';SW.act.open('hero-one');SW.render(true);});await g2.evaluate(()=>{SW.ui.tab='camp';SW.act.open('hero-two');SW.render(true);});
 await g1.locator('[data-a="campLeaveOpen221"][data-id="personal"]').click();
 let picks=g1.locator('input[name="camp-choice221"][type="checkbox"]');assert.ok(await picks.count()>=2);await picks.nth(0).check();await picks.nth(1).check();await g1.locator('#camp-amount221').fill('2');await g1.locator('#camp-amount221-1').fill('3');await g1.locator('[data-a="campLeaveConfirm221"]').click();
 for(let i=0;i<6;i++)await partyPoll();
 const stock=await h.evaluate(()=>SW.S.rooms[0].party.storages.find(s=>s.owner?.did==='one'));assert.equal(stock.items.length,2);assert.deepEqual(stock.items.map(e=>e.bundle.root.qty).sort(),[2,3]);assert.equal(await g1.evaluate(()=>SW.cur().ge.find(x=>x.uid==='one-dagger').qty),2);assert.equal(await g2.evaluate(()=>SW.cur().ge.find(x=>x.uid==='two-dagger').qty),4);
 assert.equal(errors.length,0);console.log('PASS INTEGRATION-03 after finish, real batch property accepted once; second guest unchanged, retained roster does not block places');
 }finally{await b.close();server.close();}}
run().catch(e=>{console.error(e);process.exitCode=1;server.close();});
