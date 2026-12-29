'use strict';
// Controlled HTTP/browser regression. Guest snapshot is injected at the transport boundary;
// the actual sheet controls and cast handler are exercised, not a direct simulated cast.
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),types={'.js':'text/javascript','.css':'text/css','.html':'text/html'};
const hooks=`SW.castGuardWire={setup:function(room){
  deviceId=function(){return 'player';}; onlConnected=function(){return true;};
  onlSendOne=function(){return Promise.resolve(true);}; onlCampaignList=function(){return [room];};
  Object.assign(onl,{active:true,role:'guest',code:room.code,masterDid:room.masterDid,sid:onl.sid+1,key:true,subOk:true,connectedOnce:true,presBusy:false});
},view:function(data,stale){battleViews[onl.code]={sid:onl.sid,at:Date.now(),data:data,stale:!!stale};}};`;
const server=http.createServer((req,res)=>{const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404).end();return;}res.setHeader('content-type',types[path.extname(f)]||'application/octet-stream');if(f===path.join(root,'net.js')){let s=fs.readFileSync(f,'utf8'),i=s.lastIndexOf('})();');res.end(s.slice(0,i)+hooks+s.slice(i));}else fs.createReadStream(f).pipe(res);});
async function run(){await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch();try{
 const origin='http://127.0.0.1:'+server.address().port;
 async function page(){const p=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:'block'});await p.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());await p.goto(origin+'/index.html');await p.waitForFunction(()=>window.SW?.castGuardWire&&SW.netHostSheetBattle&&SW.castModal&&SW.partyInit);return p;}
 const host=await page();
 await host.evaluate(()=>{const D=SW,room={id:'cast-guard',name:'Cast guard',players:[],npcs:[],battleDamageMode:'auto'};D.S.rooms=[room];D.partyInit(room);
  for(const [id,card] of [['caster','2'],['other','Т']]){const c=D.norm(D.mk());c.id=c.name=id;c.locked=true;c.hostCampaign={roomId:room.id,role:'npc'};c.res.card={r:card,s:0};c.res.pp=10;c.ed=[{id:'ab_magic',count:1}];c.pw=[{id:'blast'},{id:'armor'}];c.sk.spellcasting=8;D.S.chars.push(c);const f=D.gmMake(c.name,'','',true,id);f.side=id==='caster'?'hero':'foe';room.npcs.push({id:'npc-'+id,heroId:id,heroMode:'link',fighter:f});D.act.netnpcadd('npc-'+id,{dataset:{room:room.id}});}D.net.state.room=room.id;D.save();D.act.netgmopen();});
 await host.locator('[data-a="gnext"]').first().click();
 await host.evaluate(()=>{SW.ui.tab='cmb';SW.act.open('caster');});
 const counts=p=>p.evaluate(()=>{const c=SW.cur();return [c.res.pp,c.combat.actions,c.res.effects.length,!!c.cmb.attackCommitted];});
 async function cast(p,power,roll){const button=p.locator('[data-a="quickcast"][data-id="'+power+'"]:visible');if(!await button.count()){const dock=p.locator('[data-dock-btn="combat-powers"]:visible');if(await dock.count())await dock.first().click();}if(!await button.count())await p.locator('summary:visible').filter({hasText:'Изученные силы'}).first().click();await button.first().click();if(!await p.locator('#cp-roll').count())return false;await p.locator('#cp-roll').fill(String(roll));await p.locator('#cp-final').check();await p.locator('[data-a="castapply"][data-id="'+power+'"]').click();return true;}
 async function close(p){const b=p.locator('#md .mf [data-a="mclose"]:visible');if(await b.count())await b.first().click();}
 const before=await counts(host);assert.equal(await host.evaluate(()=>SW.netRoundActive(SW.netHostSheetBattle(SW.cur()).e)),false);
 assert.equal(await cast(host,'blast',2),false);assert.deepEqual(await counts(host),before,'off-turn NPC failed cast must not spend PP or actions');await close(host);
 assert.equal(await cast(host,'armor',8),false);assert.deepEqual(await counts(host),before,'off-turn self-cast must not add effect or spend PP');await close(host);
 console.log('PASS CAST-GUARD-01 NPC failed attack and successful self-cast out of turn preserve resources');
 await host.evaluate(()=>{SW.ui.v='gm';SW.ui.gmTab='combat';SW.render(true);});await host.locator('[data-a="gnext"]').first().click();await host.evaluate(()=>{SW.ui.tab='cmb';SW.act.open('caster');});
 assert.equal(await host.evaluate(()=>SW.netRoundActive(SW.netHostSheetBattle(SW.cur()).e)),true);
 await cast(host,'blast',2);assert.deepEqual((await counts(host)).slice(0,2),[10,0]);await host.locator('#net-power-empty236').check();await host.locator('[data-a="netpowerapply"]').click();assert.deepEqual((await counts(host)).slice(0,2),[10,0]);await host.locator('#net-scatter237').check();await host.locator('[data-a="netpowerapply"]').click();assert.deepEqual((await counts(host)).slice(0,2),[8,1]);console.log('PASS CAST-GUARD-02 active failed Blast accounts once for confirmed scatter; no spend before confirmation');
 const guest=await page();await guest.evaluate(()=>{const D=SW,c=D.norm(D.mk());c.id='guest-caster';c.name='Guest';c.locked=true;c.res.pp=10;c.ed=[{id:'ab_magic',count:1}];c.pw=[{id:'blast'},{id:'armor'}];c.sk.spellcasting=8;D.S.chars=[c];const r={code:'CG234TST',roomId:'guard-room',masterDid:'master',master:'Master',masterBuild:String(SW_BUILD),name:'Fixture',rulesRev:1,rulesHave:1,rulesData:{rules:D.cp(D.S.rules),states:{},sig:D.rulesSig()},roster:[],allowMaster:true};c.rulesSig=r.rulesData.sig;const assertBind=D.bindCampaignHero(c,r);if(!assertBind)throw Error('fixture binding failed');D.castGuardWire.setup(r);D.combatBegin(c,true);D.touch(c);D.ui.tab='cmb';D.act.open(c.id);const data={published:true,battleEpoch:'cg234',round:{number:1,phase:'active',rev:1},canDamage:true,order:[{id:'guest-fighter',owned:true,kind:'pc',active:false,targetable:true,name:'Guest',cardValue:{r:'2',s:0},state:{}},{id:'enemy',owned:false,kind:'npc',active:true,targetable:true,name:'Enemy',state:{}}],initiativeMode:'manual',attackProtocol:'raw204'};D.castGuardWire.view(data,false);window.guardFixture=data;D.render(true);});
 assert.equal(await guest.evaluate(()=>SW.netCombatManaged(SW.cur())),true);
 const gb=await counts(guest);assert.equal(await cast(guest,'blast',2),false);assert.deepEqual(await counts(guest),gb,'off-turn guest failed cast');await close(guest);
 await guest.evaluate(()=>{guardFixture.order[0].active=true;guardFixture.order[1].active=false;SW.castGuardWire.view(guardFixture,true);SW.render(true);});assert.equal(await cast(guest,'armor',8),false);assert.deepEqual(await counts(guest),gb,'stale guest must not spend');await close(guest);
 console.log('PASS CAST-GUARD-03 guest off-turn and stale snapshot do not spend PP or apply effects');
 }finally{await browser.close();server.close();}}
run().catch(e=>{console.error(e);process.exitCode=1;server.close();});
