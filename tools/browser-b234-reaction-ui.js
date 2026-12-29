'use strict';
// Controlled browser-to-browser application protocol; no public MQTT.
const assert=require('node:assert/strict'),http=require('node:http'),path=require('node:path'),fs=require('node:fs');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),types={'.js':'text/javascript','.css':'text/css','.html':'text/html'};
const hooks=`SW.reactWire234={setup:function(role,self,room){
 window.testWire=[];window.testConnected=true;deviceId=function(){return self;};onlConnected=function(){return window.testConnected;};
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
 await h.evaluate(()=>{const D=SW,r={id:'reaction-234',code:'REACT234',name:'Test',players:[],npcs:[],battleVisible:true,battleEpoch:'epoch234',battleDamageMode:'manual',battleRound:{number:1,phase:'active',rev:1,current:'',held:[],done:[],memberDone:[]}};D.S.rooms=[r];D.partyInit(r);for(const did of ['one','two']){r.players.push({did,heroId:'hero-'+did,heroName:did,name:did,build:Number(SW_BUILD),heroRights:{wo:true,sh:true}});const e=D.gmMake(did,'','',true,'');e.id='fighter-'+did;e.netRef={roomId:r.id,did,heroId:'hero-'+did};e.card={r:did==='one'?'Т':'2',s:0};D.S.gm.combat.push(e);}r.battleRound.current=D.gmGroupKey(D.S.gm.combat[0]);r.battleAreaChecks225=['one','two'].map(did=>({id:'request-'+did,attack:'test-attack',epoch:r.battleEpoch,round:1,target:'fighter-'+did,did,heroId:'hero-'+did,source:'Тестовая область',sourceId:'synthetic-source',targetName:did,status:'pending',damage:7}));D.reactWire234.setup('host','master',r);D.save();});
 async function guest(p,did,reload){await p.evaluate(({did,reload})=>{const D=SW,r={code:'REACT234',roomId:'reaction-234',masterDid:'master',master:'Master',masterBuild:String(SW_BUILD),name:'Test',rulesRev:1,rulesHave:1,rulesData:{rules:D.cp(D.S.rules),states:{},sig:D.rulesSig()},roster:[],allowMaster:true};let c=D.get('hero-'+did);if(!reload){c=D.norm(D.mk());c.id='hero-'+did;c.name=did;c.locked=true;c.rulesSig=r.rulesData.sig;D.S.chars=[c];if(!D.bindCampaignHero(c,r))throw Error('binding');D.touch(c);}D.reactWire234.setup('guest',did,r);D.ui.tab='cmb';D.act.open(c.id);}, {did,reload});}
 const snap=did=>h.evaluate(did=>SW.netBattleSnapshot(SW.S.rooms[0],did),did),view=async(p,did)=>p.evaluate(x=>SW.reactWire234.view(x),await snap(did));
 await guest(g1,'one',false);await guest(g2,'two',false);
 // The mandatory reaction interrupts the editor and restores its draft after resolution.
 await g2.evaluate(()=>SW.modal(SW.mh('Редактор','<input id="guard-input" value="несохранённый ввод">','<button data-a="mclose">Закрыть</button>')));
 await view(g1,'one');await view(g2,'two');
 const d1=g1.locator('#area-reaction-dialog'),d2=g2.locator('#area-reaction-dialog');await d1.waitFor({state:'visible',timeout:5000});assert.match(await d1.textContent(),/one/);await d2.waitFor({state:'visible',timeout:5000});assert.match(await d2.textContent(),/two/);
 assert.equal(await g2.locator('#guard-input').count(),0);
 await g2.keyboard.press('Escape');
 assert.equal(await d2.isVisible(),true);
 assert.equal(await g2.locator('#md [data-a="mclose"]').count(),0);
 assert.equal(await g2.evaluate(()=>document.querySelector('#view').inert),true);
 console.log('PASS REACT-UI-01 distinct mandatory reactions interrupt active editors and block dismissal');
 // F5 with an unanswered request must offer it again without manual action.
 await g1.reload();await g1.waitForFunction(()=>window.SW?.reactWire234&&SW.partyInit);await guest(g1,'one',true);await view(g1,'one');await d1.waitFor({state:'visible',timeout:5000});console.log('PASS REACT-UI-02 unanswered automatic reaction opens again after F5');
 // Drop the command at the mocked transport; the actual UI still persists the physical result.
 await g1.evaluate(()=>{window.testWire=[];});await g1.locator('#area-roll225').fill('1');await g1.locator('[data-a="netareaanswer225"]').click();
 const saved=await g1.evaluate(()=>SW.S.netReactionOutbox[0].payload);assert.equal(saved.roll,1);
 await g1.reload();await g1.waitForFunction(()=>window.SW?.reactWire234&&SW.partyInit);await guest(g1,'one',true);assert.equal(await g1.evaluate(()=>SW.S.netReactionOutbox[0].payload.id),saved.id);await view(g1,'one');
 const packets=await g1.evaluate(()=>SW.reactWire234.drain());const cmd=packets.find(x=>x.t==='battleCmd'&&JSON.parse(x.text).id===saved.id);assert.ok(cmd);assert.equal(JSON.parse(cmd.text).roll,1);
 await h.evaluate(m=>{SW.reactWire234.receive(m);SW.reactWire234.receive(m);},cmd);
 const ledger=await h.evaluate(()=>({row:SW.S.rooms[0].battleAreaChecks225.find(x=>x.id==='request-one'),damage:SW.S.rooms[0].battleDamageRequests,receipts:SW.S.rooms[0].battleReceipts}));assert.equal(ledger.row.status,'resolved');assert.equal(ledger.row.roll,1);assert.equal(ledger.damage.filter(x=>x.requestId==='request-one').length,1);assert.equal(ledger.receipts.filter(x=>x.id===saved.id).length,1);
 const ack=(await h.evaluate(()=>SW.reactWire234.drain())).find(x=>x.t==='battleAck'&&JSON.parse(x.text).id===saved.id);assert.ok(ack);await g1.evaluate(x=>SW.reactWire234.receive(x),ack);assert.equal(await g1.evaluate(()=>SW.S.netReactionOutbox.length),0);console.log('PASS REACT-UI-03 physical answer survives dropped delivery and F5, repeat yields one damage and receipt');
 // Master cancellation should close pending guest dialog and not apply damage.
 await h.evaluate(()=>{const D=SW,r=D.S.rooms[0];D.net.state.room=r.id;D.act.netgmopen();});
 const cancel=h.locator('[data-a="netareamaster225"][data-id="request-two"]');if(!await cancel.first().isVisible())await h.locator(".gm-more > summary").click();await cancel.first().click();await h.locator('[data-a="netareamasterapply225"][data-cancel="1"]').click();await view(g2,'two');await d2.waitFor({state:'hidden',timeout:5000});assert.equal(await g2.locator('#guard-input').inputValue(),'несохранённый ввод');assert.equal(await h.evaluate(()=>SW.S.rooms[0].battleAreaChecks225.find(x=>x.id==='request-two').status),'cancelled');assert.equal(await h.evaluate(()=>SW.S.rooms[0].battleDamageRequests.filter(x=>x.requestId==='request-two').length),0);console.log('PASS REACT-UI-04 master cancellation closes the second guest dialog with no damage');
 }finally{await b.close();server.close();}}
run().catch(e=>{console.error(e);process.exitCode=1;server.close();});
