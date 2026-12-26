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
 let code=await h.evaluate(()=>{let D=SW,api=D.net.online,code=api.newCode(),r={id:'isolated-b203-'+Date.now(),name:'Технический тест b203',online:true,code:code,players:[],npcs:[],rulesData:{rules:D.cp(D.S.rules),states:{},sig:D.rulesSig()},rulesRev:1,battleDamageMode:'auto'};D.S.rooms=[r];D.net.state.room=r.id;D.save();api.hostOpen(code);return code;});
 await g.evaluate(code=>SW.net.online.guestJoin(code),code);
 try{await g.waitForFunction(()=>SW.net.online.campaigns().some(r=>r.rulesData&&r.rulesHave===r.rulesRev),{},{timeout:45000});}catch(e){console.log('BROKER STATUS',await h.evaluate(()=>SW.net.online.status()),await g.evaluate(()=>SW.net.online.status()));throw e;}
 console.log('PASS isolated guest joined and obtained campaign rules');
 let guestData=await g.evaluate(()=>{let D=SW,api=D.net.online,r=api.campaigns()[0],c=D.norm(D.mk());c.id='testhero';c.name='Test hero';c.locked=true;c.at.strength=6;c.rulesSig=r.rulesData.sig;D.S.chars=[c];D.bindCampaignHero(c,r);c.res.wo=1;c.res.fa=1;c.ge=[{uid:'laser',id:'laserPistol',slot:'hand1',qty:1,mag:24,magMax:24}];D.touch(c);api.heroChanged();D.ui.tab='cmb';D.act.open(c.id);return {id:c.id,did:api.selfDid()};});
 await h.waitForFunction(d=>SW.S.rooms[0].players.some(p=>p.did===d.did&&p.heroId===d.id&&p.heroStats?.attackPen===2),guestData,{timeout:45000});
 console.log('PASS effective wound/fatigue snapshot actually received');
 let target=await h.evaluate(d=>{let D=SW,r=D.S.rooms[0],p=r.players.find(p=>p.did===d.did);D.act.netbattleadd(p.did,{dataset:{room:r.id}});let hero=D.S.gm.combat.find(e=>e.netRef?.did===p.did);hero.card={j:true};let foe=D.gmMake('Test opponent','','',true,'');foe.combatRoomId=r.id;foe.card={r:'2',s:0};foe.par=4;foe.tgh=5;foe.size=0;D.S.gm.combat.push(foe);r.battleVisible=true;r.battleEpoch=r.id+':test';r.battleRound={number:1,rev:1,phase:'active',current:D.gmGroupKey(hero),held:[],done:[],memberDone:[]};D.save();D.net.online.battleChanged();return foe.id;},guestData);
 await g.evaluate(()=>SW.net.online.battleRequest(true));
 await g.waitForFunction(()=>{let a=SW.net.online,r=a.campaigns()[0],b=r&&a.battleView(r.code);return b?.fresh&&b.data.order.some(e=>e.owned&&e.active&&e.cardValue?.j);},{},{timeout:45000});
 console.log('PASS authoritative Joker and active turn delivered');
 await g.evaluate(()=>{let D=SW,c=D.cur();c.cmb.atks=3;c.cmb.arm1.mods={cover:-1,range:-2};c.cmb.arm1.type='ranged';c.cmb.handMode='one';D.syncActionBudget(c,true);D.touch(c);D.render(true);});
 async function shot(roll){await g.locator('[data-a="shoot"][data-id="laser"]').click();await g.locator('[data-net-shot="0"]').selectOption(target);await g.locator('#net-roll-0').fill(String(roll));await g.locator('#net-hit-0').fill('8');console.log('HINT',await g.locator('[data-net-shot-tn="0"]').textContent());// b203.1: the same open composer remains unspent until its exact hero
 // revision is acknowledged. Re-click the same explicit operation, never create
 // a second composer or a new ID when waiting for a receipt.
 let apply=g.locator('[data-a="nettargetapply"]'),deadline=Date.now()+45000;
 do{await apply.click();if(!await apply.count())return;await g.waitForTimeout(1000);}while(Date.now()<deadline);
 throw Error('Hero snapshot acknowledgement not received in 45 seconds');}
 await shot(10);
 await h.waitForFunction(()=>SW.S.rooms[0].battleDamageRequests?.some(x=>x.attackOutcome==='miss'),{},{timeout:45000});console.log('PASS real miss received, no damage',await h.evaluate(()=>SW.S.gm.combat.find(e=>!e.netRef).wo===0&&!SW.S.gm.combat.find(e=>!e.netRef).sh));
 await g.waitForFunction(()=>SW.net.online.battleCanCommand(),{},{timeout:45000});
 await shot(23);
 await h.waitForFunction(()=>SW.S.rooms[0].battleDamageRequests?.some(x=>x.attackRaises===3&&x.damage===10),{},{timeout:45000});console.log('PASS real three raises and Joker damage',await h.evaluate(()=>SW.S.gm.combat.find(e=>!e.netRef).wo===1));
 await g.waitForFunction(()=>SW.net.online.battleCanCommand(),{},{timeout:45000});
 await h.evaluate(()=>{let D=SW,r=D.S.rooms[0];r.battleRound.phase='finished';D.netRoundNext();D.net.online.battleChanged();});
 await g.waitForFunction(()=>SW.cur()?.res.card===null,{},{timeout:45000});console.log('PASS real new round clears Joker');
 console.log('LIVE MQTT complete');
 }finally{if(g)await g.evaluate(()=>SW.net.online.stop()).catch(()=>{});if(h)await h.evaluate(()=>SW.net.online.stop()).catch(()=>{});if(browser)await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
