'use strict';
// Optional live test, isolated synthetic campaign. Does not read real saves.
const {chromium}=require('playwright'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),types={'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.svg':'image/svg+xml'};
const server=http.createServer((req,res)=>{let file=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');fs.createReadStream(file).pipe(res);});
(async()=>{let browser,h,g;
 try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port+'/index.html';
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 async function page(){let ctx=await browser.newContext(),p=await ctx.newPage();p.on('pageerror',e=>console.log('PAGE ERROR',e.message));await p.goto(url);await p.waitForFunction(()=>window.SW&&SW.partyTest&&SW.net?.online);return p;}
 h=await page();g=await page();
 let code=await h.evaluate(()=>{let D=SW,api=D.net.online,code=api.newCode(),r={id:'isolated-b221-'+Date.now(),name:'Технический тест b221',online:true,code:code,players:[],npcs:[],rulesData:{rules:D.cp(D.S.rules),states:{},sig:D.rulesSig()},rulesRev:1,battleDamageMode:'auto'};D.S.rooms=[r];D.net.state.room=r.id;D.save();api.hostOpen(code);return code;});
 await g.evaluate(code=>SW.net.online.guestJoin(code),code);
 try{await g.waitForFunction(()=>SW.net.online.campaigns().some(r=>r.rulesData&&r.rulesHave===r.rulesRev),{},{timeout:45000});}catch(e){console.log('BROKER STATUS',await h.evaluate(()=>SW.net.online.status()),await g.evaluate(()=>SW.net.online.status()));throw e;}

 console.log('PASS live isolated guest joined and obtained rules');
 let gd=await g.evaluate(()=>{let D=SW,a=D.net.online,r=a.campaigns()[0],c=D.norm(D.mk());c.id='liveGuest221';c.name='Test Guest';c.locked=true;c.rulesSig=r.rulesData.sig;c.ge=[{uid:'liveknife',id:'dagger',qty:3,slot:''}];c.res.pp=30;c.pw=[{id:'summonAlly'}];D.S.chars=[c];D.bindCampaignHero(c,r);D.touch(c);D.act.open(c.id);D.ui.tab='camp';D.render(true);a.heroChanged();D.partyTick(true);return {hero:c.id,did:a.selfDid()};});
 await h.waitForFunction(d=>SW.S.rooms[0].players.some(p=>p.did===d.did&&p.heroId===d.hero),gd,{timeout:45000});
 await h.evaluate(()=>{let D=SW,r=D.S.rooms[0],c=D.norm(D.mk());c.id='liveNpc221';c.name='Test NPC';c.locked=true;c.hostCampaign={roomId:r.id,role:'npc'};c.ge=[{uid:'liveNPCknife',id:'dagger',qty:2,slot:''}];c.res.pp=30;c.pw=[{id:'summonAlly'}];D.S.chars=[c];r.npcs=[{id:'npc221',heroId:c.id,heroMode:'link',fighter:D.gmMake(c.name,'','',true,c.id)}];D.partyInit(r);D.touch(c);D.act.open(c.id);D.ui.tab='camp';D.render(true);let p=r.party;D.partyTest.hostCommand(r,'@master',{id:D.uid(),type:'addVehicle',vid:'cart',name:'Live wagon',pay:'free'});let car=p.storages.find(s=>s.vehicle);D.partyTest.hostCommand(r,'@master',{id:D.uid(),type:'add',kind:'item',qty:1,storage:car.id,bundle:D.partyTest.makeBundle('rations',1)});});
 await g.waitForFunction(()=>SW.campTest.context(SW.cur())?.ready,{},{timeout:45000});
 let wagon=await h.evaluate(()=>SW.S.rooms[0].party.storages.find(s=>s.vehicle).id);
 await g.evaluate(id=>{let D=SW,c=D.cur(),x=D.campTest.context(c);D.partyTest.queue(x.r,c,{type:'campStoreMove221',storage:id,site:'field',park:false,expected:x.p.rev});},wagon);
 await h.waitForFunction(id=>SW.S.rooms[0].party.storages.find(s=>s.id===id)?.campTravel221?.hero==='liveGuest221',wagon,{timeout:45000});
 await g.waitForFunction(id=>SW.campTest.context(SW.cur())?.p?.storages.find(s=>s.id===id)?.campTravel221,wagon,{timeout:45000});
 await g.locator('.camp-create215>summary').click();await g.locator('#camp-name').fill('Live guest camp');await g.locator('[data-a="campMake"]').click();
 await h.waitForFunction(()=>SW.S.rooms[0].party.locations.some(z=>z.name==='Live guest camp'),{},{timeout:45000});
 let site=await h.evaluate(()=>SW.S.rooms[0].party.locations.find(z=>z.name==='Live guest camp').id);
 await h.locator('[data-a="campEnter218"][data-id="'+site+'"]').click({timeout:45000});
 await g.waitForFunction(()=>document.querySelector('.camp-context215')?.textContent.includes('Присутствуют: 2'),{},{timeout:45000});console.log('PASS live guest creates and NPC enters; named presence delivered');
 await h.evaluate(id=>{let D=SW,r=D.S.rooms[0],p=r.party,c=D.cur();D.partyTest.hostCommand(r,'@master',{id:'live-park221',npc:c.id,type:'campStoreMove221',storage:id,site:D.placeModel.present(p,'npc:'+c.id,c.id),park:true,expected:p.rev});},wagon);
 await g.waitForFunction(id=>SW.campTest.context(SW.cur())?.p?.storages.find(s=>s.id===id)?.campParked221,wagon,{timeout:45000});console.log('PASS live common transport parked by NPC, guest received');
 await g.evaluate(()=>{let D=SW,c=D.cur();D.leaveAsset(c,'liveknife',1);});
 await h.waitForFunction(()=>SW.S.rooms[0].party.storages.some(s=>s.owner?.hero==='liveGuest221'&&s.items.some(e=>e.bundle.root.qty===1)),{},{timeout:45000});console.log('PASS live personal partial leave');
 await g.locator('[data-a="campExit"]').click();await h.waitForFunction(d=>SW.placeModel.present(SW.S.rooms[0].party,d.did,d.hero)==='field',gd,{timeout:45000});
 await h.locator('[data-a="campExit"]').click();await h.waitForFunction(id=>SW.S.rooms[0].party.locations.find(z=>z.id===id)?.status==='abandoned',site,{timeout:45000});console.log('PASS live last exit preserves abandoned property');
 await h.locator('.camp-create215>summary').click();await h.locator('#camp-name').fill('Live NPC camp');await h.locator('[data-a="campMake"]').click();
 let site2=await h.evaluate(()=>SW.S.rooms[0].party.locations.find(z=>z.name==='Live NPC camp').id);
 await g.locator('[data-a="campEnter218"][data-id="'+site2+'"]').click({timeout:45000});
 await h.waitForFunction(d=>SW.placeModel.present(SW.S.rooms[0].party,d.did,d.hero)===SW.S.rooms[0].party.locations.find(z=>z.name==='Live NPC camp').id,gd,{timeout:45000});console.log('PASS live NPC creates, guest enters');
 await h.evaluate(d=>{let D=SW,r=D.S.rooms[0],c=D.get('liveNpc221');D.netBattleAddParticipant(r,d.did);D.act.netnpcadd('npc221',{dataset:{room:r.id}});D.ui.id=c.id;D.act.open(c.id);D.act.summonDo('summonAlly','bodyguard',{outcome:'success'});D.gmAdd('Test foe','','',false,'');r.battleVisible=true;D.act.netdeckvirtual();D.netRoundDeal();D.netRoundNext();D.save();},gd);
 await h.waitForFunction(()=>SW.S.rooms[0].battleRound?.phase==='active',{},{timeout:45000});console.log('PASS live mixed host roster begins round');
 await g.reload();await g.waitForFunction(()=>window.SW&&SW.net?.online&&SW.get('liveGuest221'),{},{timeout:45000});await g.evaluate(()=>{let D=SW;D.act.open('liveGuest221');D.ui.tab='camp';D.render(true);D.partyTick(true);});await g.waitForFunction(()=>SW.campTest.context(SW.cur())?.ready,{},{timeout:45000});
 await g.waitForFunction(id=>SW.campTest.context(SW.cur())?.site===id,site2,{timeout:45000});console.log('PASS live guest reconnect/F5 retains camp');
 }catch(e){console.error(e);process.exitCode=1;}finally{if(browser)await browser.close();server.close();}})();
