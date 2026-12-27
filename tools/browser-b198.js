'use strict';
// Run separately from the autonomous VM checks. Uses real Chromium and app boot,
// a local HTTP server, seeded campaign fixtures, no external broker.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),types={'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.svg':'image/svg+xml'};
let count=0;function check(msg,v){assert.ok(v,msg);console.log('PASS '+msg);count++;}
const server=http.createServer((req,res)=>{let file=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');fs.createReadStream(file).pipe(res);});
(async()=>{let browser;
 try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port+'/index.html';
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 let context=await browser.newContext({viewport:{width:360,height:800},isMobile:true,hasTouch:true,deviceScaleFactor:1});
 await context.route('**/*',r=>r.request().url().startsWith(url.split('/index.html')[0])?r.continue():r.abort());
 let page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(url);await page.waitForFunction(()=>window.SW&&SW.partyTest&&SW.act.partyHostOpen&&document.querySelector('#view')?.innerHTML.length>100);
 check('b198 app boots',await page.evaluate(expected=>window.SW_BUILD===expected&&SW_BOOT_ERRORS.length===0,process.env.BROWSER_BUILD||'200'));
 await page.setViewportSize({width:320,height:800});
 await page.evaluate(()=>{
 let D=SW,rule={rules:D.cp(D.S.rules),states:{},sig:D.rulesSig()};
 let r={id:'panel1',name:'Очень длинное название кампании мастера',online:false,players:[],npcs:[],rulesData:rule,rulesRev:1};
 let r2={...D.cp(r),id:'panel2'};D.S.rooms=[r,r2];D.partyInit(r);D.partyInit(r2);
 for(let i=0;i<12;i++)r.players.push({did:'P'+i,name:'Участник '+i,heroId:'',heroName:'',build:198});
 let e=D.gmMake('Боец панели','','',true,'');e.id='battle1';e.combatRoomId=r.id;D.S.gm.combat=[e];D.save();
 window.stops=0;let stop=D.net.online.stop;D.net.online.stop=function(){stops++;return stop.apply(this,arguments);};
 D.act.netroomopen(r.id);
 });
 const panel=page.locator('[data-campaign-panel]'),nav=panel.locator('.campaign-panel-nav'),body=panel.locator('.campaign-panel-content');
 const tab=sec=>nav.locator('[data-section="'+sec+'"]');
 check('master compact panel exposes eleven sections and quick battle',await nav.locator('button').count()===11&&await tab('camp').count()===1&&await panel.locator('.campaign-panel-head [data-a="netgmopen"]').count()===1&&await body.locator('#rm-players').count()===1);
 check('danger controls absent from default view',await page.locator('[data-a="netroomdel"]').count()===0&&await page.locator('#rm-name').count()===0);
 await tab('rules').click();check('rules section uses actual campaign controls only',await body.locator('[data-a="netdamagemodeok"]').count()===1&&await body.locator('#rm-players').count()===0);
 await page.locator('#md .mb').evaluate(e=>e.scrollTop=100);let y=await page.locator('#md .mb').evaluate(e=>e.scrollTop);
 await page.evaluate(()=>document.querySelector('.campaign-panel-nav [data-section="members"]').click());await page.evaluate(()=>document.querySelector('.campaign-panel-nav [data-section="rules"]').click());
 check('section scroll restored on switching',Math.abs(await page.locator('#md .mb').evaluate(e=>e.scrollTop)-y)<=2);
 check('section navigation never disconnects or changes current fight',await page.evaluate(()=>stops===0&&SW.S.gm.combat[0].id==='battle1'&&SW.net.state.room==='panel1'));
 await tab('service').click();check('service contains diagnostics and separate danger fold',await body.locator('[data-a="netdiag"]').count()===1&&await body.locator('[data-a="netroomdel"]').isHidden());
 await body.locator('details').filter({has:page.locator('[data-a="netroomdel"]')}).locator('summary').click();
 await body.locator('[data-a="netroomdel"]').click();await page.locator('#swCfNo').click();
 check('cancel destructive action returns to actual service section with room intact',await panel.getAttribute('data-section')==='service'&&await page.evaluate(()=>SW.S.rooms.length===2));
 await tab('property').click();check('property tab opens existing authoritative inventory dialog',await page.locator('#party-host-board').count()===1);
 await page.locator('#md .mh [data-a="netnoticereturn"]').click();
 check('return from inventory selects its originating section, not campaign list',await panel.getAttribute('data-section')==='property');
 await tab('shop').click();check('shop tab opens canonical master shop',await page.locator('#party-master-shop').count()===1);
 await page.locator('#md .mh [data-a="netnoticereturn"]').click();await tab('transport').click();
 check('transport tab opens canonical garage',await page.locator('#party-master-garage').count()===1);
 await page.locator('#md .mh [data-a="netnoticereturn"]').click();await tab('npc').click();
 await body.locator('details').first().locator('summary').click();
 await body.locator('[data-a="netnpccreate"]:not([data-ally])').click();
 check('NPC tab opens existing NPC creation',await page.locator('#npc-name').count()===1);
 await page.keyboard.press('Escape');
 check('closing NPC child preserves active campaign tab',await panel.getAttribute('data-section')==='npc');
 // Nested NPC list from canonical GM screen.
 await panel.locator('.campaign-panel-head [data-a="netgmopen"]').click();
 await page.evaluate(()=>SW.act.netnpcpick());
 await page.locator('#md [data-a="netnpccreate"]:not([data-ally])').click();
 check('nested modal opens from NPC list',await page.locator('#npc-name').count()===1);
 await page.keyboard.press('Escape');
 check('nested close returns to NPC list rather than closing everything',await page.locator('#md .mh').innerText().then(s=>s.includes('NPC кампании'))&&await page.locator('#npc-name').count()===0);
 await page.keyboard.press('Escape');check('second close returns to battle view',await page.locator('#md').isHidden()&&await page.evaluate(()=>SW.ui.v==='gm'&&SW.S.gm.combat[0].id==='battle1'));
 await page.evaluate(()=>{SW.act.netroomopen('panel1');SW.S.rooms[0].party.requests.push({id:'pending198',status:'pending',kind:'item',name:'Тест'});SW.S.rooms[0].battleDamageRequests=[{id:'d198',status:'pending',sender:'Игрок',name:'Цель',damage:7}];SW.netRefresh();});
 check('unprocessed requests visible in badges from any section',await nav.locator('[data-campaign-badge="property"]').innerText()==='1'&&await nav.locator('[data-campaign-badge="battle"]').innerText()==='1'&&await panel.locator('.campaign-pending').count()===0&&await nav.locator('[data-campaign-badge="members"]').innerText()==='12');
 await tab('chronicle').click();await page.evaluate(()=>{SW.act.netroomopen('panel2');});
 check('other campaign has independent default section',await panel.getAttribute('data-section')==='members');
 await page.evaluate(()=>SW.act.netroomopen('panel1'));check('first campaign retains selected section',await panel.getAttribute('data-section')==='chronicle');
 await page.evaluate(()=>SW.mc());await page.reload();await page.waitForFunction(()=>window.SW&&SW.partyTest&&SW.net?.online);
 await page.evaluate(()=>SW.act.netroomopen('panel1'));check('F5 restores section and underlying battle state',await panel.getAttribute('data-section')==='chronicle'&&await page.evaluate(()=>SW.S.gm.combat[0].id==='battle1'));
 for(const width of [320,360,390,430,1280]){
  await page.setViewportSize({width,height:800});
  for(const sec of ['members','rules','npc','battle','notes','chronicle','service']){
   await tab(sec).click();check('panel '+sec+' fits '+width,await page.evaluate(()=>{let p=document.querySelector('[data-campaign-panel]'),r=p.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1&&document.documentElement.scrollWidth<=innerWidth+1&&!document.querySelector('#ft')?.getClientRects().length;}));
  }
 }
 await page.setViewportSize({width:320,height:800});await tab('members').click();await page.screenshot({path:'/tmp/b198-host-320.png'});
 // Independent guest profile with cached invitation; no host records in local state.
 const guest=await browser.newContext({viewport:{width:320,height:800},isMobile:true,hasTouch:true,deviceScaleFactor:1});
 await guest.route('**/*',r=>r.request().url().startsWith(url.split('/index.html')[0])?r.continue():r.abort());
 const p2=await guest.newPage();p2.on('pageerror',e=>errors.push(e.message));await p2.goto(url);await p2.waitForFunction(()=>window.SW&&SW.partyTest&&SW.net?.online);
 await p2.evaluate(()=>{let D=SW,rules={rules:D.cp(D.S.rules),states:{},sig:D.rulesSig()},r={code:'GUEST001',roomId:'one',masterDid:'GM1',name:'Кампания игрока',rulesRev:1,rulesHave:1,rulesData:rules,publicData:{notes:'Общая заметка',chronicle:[]}};D.S.chars=[];D.S.rooms=[];let c=D.mk();c.id='guest198';c.locked=true;c.money=100; c.rulesSig=rules.sig;D.bindCampaignHero(c,r);D.S.chars=[c];D.save();localStorage.setItem('sw.net.campaigns.v1',JSON.stringify([r]));});
 await p2.reload();await p2.waitForFunction(()=>window.SW&&SW.partyTest&&document.querySelector('[data-a="campaignFolderOpen"]'));
 await p2.locator('[data-a="campaignFolderOpen"]').click();let gp=p2.locator('[data-campaign-panel]'),gn=gp.locator('.campaign-panel-nav');
 check('guest panel has only nine applicable sections, no master controls',await gn.locator('button').count()===9&&await p2.locator('[data-a="partyMasterShopOpen"],[data-a="netroomdel"]').count()===0);
 await gn.locator('[data-section="notes"]').click();await gp.locator('.public-entry summary').click();check('offline guest can read persisted common snapshot',await gp.locator('.campaign-panel-content').innerText().then(s=>s.includes('Общая заметка')));
 await gn.locator('[data-section="property"]').click();await gp.locator('[data-a="campaignGuestSheet"]').click();
 check('guest property action opens original sheet and shared inventory',await p2.evaluate(()=>SW.cur().id==='guest198'&&SW.ui.tab==='bag'&&SW.ui.partyOpen===true&&SW.net.online.state.active===false));
 await p2.evaluate(()=>SW.act.netheroback('guest198'));check('return to campaign retains guest property tab',await gp.getAttribute('data-section')==='property');
 await gn.locator('[data-section="transport"]').click();await gp.locator('[data-a="campaignGuestSheet"]').click();
 check('guest transport goes to original transport page without connecting',await p2.evaluate(()=>SW.ui.tab==='veh'&&!SW.net.online.state.active));
 check('zero uncaught errors',errors.length===0);console.log(count+' real browser b198 checks passed');
 }finally{if(browser)await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
