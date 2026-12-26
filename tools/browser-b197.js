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
 check('b197 app boots',await page.evaluate(expected=>window.SW_BUILD===expected&&SW_BOOT_ERRORS.length===0,process.env.BROWSER_BUILD||'198'));
 await page.setViewportSize({width:320,height:800});
 await page.evaluate(()=>{
 let D=SW,rule={rules:D.cp(D.S.rules),states:{},sig:D.rulesSig()};
 let r={id:'host-a',name:'Очень длинное название одинаковой кампании',online:false,players:[],npcs:[],rulesData:rule,rulesRev:1};
 let r2={...D.cp(r),id:'host-b'};D.S.rooms=[r,r2];D.partyInit(r);D.partyInit(r2);
 let c=D.norm(D.mk());c.id='free';c.name='Независимый';let n=D.norm(D.mk());n.id='legacy-npc';n.name='Старый скрытый NPC';n.locked=true;D.S.chars=[c,n];
 r.npcs=[{id:'npc1',heroId:n.id,heroMode:'link',fighter:D.gmMake(n.name,'','',true,n.id)}];
 D.save();D.ui.v='list';D.render();
 });
 const folder=id=>page.locator('details[data-compact-fold="campaign-folder:'+id+'"]');
 check('two independent host folders and free folder exist',await folder('host:host-a').count()===1&&await folder('host:host-b').count()===1&&await folder('free').count()===1);
 check('one local NPC card not copied',await folder('host:host-a').locator('[data-card="legacy-npc"]').count()===1&&await page.locator('[data-card="legacy-npc"]').count()===1);
 await folder('host:host-b').locator('summary').click();await page.waitForTimeout(100);
 check('folder folds',await folder('host:host-b').getAttribute('open')===null);
 await page.reload();await page.waitForFunction(()=>window.SW&&SW.get&&SW.get('legacy-npc')&&SW.partyTest);
 check('folder fold retained F5',await folder('host:host-b').getAttribute('open')===null);
 await page.locator('input[data-i="q"]').fill('скрытый');
 check('search restores visible matching actual card',await page.locator('[data-card="legacy-npc"]').isVisible()&&await page.locator('[data-card="free"]').count()===0);
 await page.locator('input[data-i="q"]').fill('');
 await folder('host:host-a').locator('[data-role="hero"]').click();
 let heroId=await page.evaluate(()=>SW.cur().id);
 check('host folder creates draft using its campaign snapshot',await page.evaluate(()=>SW.cur().hostCampaign.roomId==='host-a'&&SW.cur().hostCampaign.role==='hero'&&SW.cur().campaign.data.sig===SW.S.rooms[0].rulesData.sig&&!SW.cur().locked));
 await page.evaluate(()=>{SW.ui.v='list';SW.render();});
 await folder('host:host-a').locator('[data-role="npc"]').click();
 let npcId=await page.evaluate(()=>SW.cur().id);
 check('NPC draft is distinguished and not registered prematurely',await page.evaluate(()=>SW.cur().hostCampaign.role==='npc-pending'&&SW.S.rooms[0].npcs.length===1));
 await page.evaluate(()=>{let c=SW.cur();c.name='Полный NPC';c.locked=true;SW.save();SW.save();});
 check('existing save path registers completed NPC once, not a second hero',await page.evaluate(id=>SW.S.rooms[0].npcs.filter(n=>n.heroId===id).length===1&&SW.get(id).hostCampaign.role==='npc'&&SW.S.chars.filter(c=>c.id===id).length===1,npcId));
 await page.reload();await page.waitForFunction(id=>window.SW&&SW.get&&SW.get(id)&&SW.partyTest,npcId);
 check('NPC and master draft survive F5 in same folder',await folder('host:host-a').locator('[data-card]').count()===3);
 await page.locator('[data-card="'+heroId+'"] [data-a="dup"]').click();
 check('independent clone appears in free folder',await folder('free').locator('[data-card]').count()===2);
 await page.evaluate(()=>{let D=SW;D.S.rooms[0].name='Переименование';D.save();D.refreshCampaignFolders();});
 check('rename immediately changes derived heading without merging',await folder('host:host-a').locator('summary').innerText().then(s=>s.includes('Переименование'))&&await folder('host:host-b').count()===1);
 for(const width of [320,360,390,430,1280]){
  await page.setViewportSize({width,height:800});await page.evaluate(()=>SW.render(true));
  check('folder layout no overflow '+width,await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2&&![...document.querySelectorAll('.campaign-folder-actions button')].some(e=>e.getBoundingClientRect().width>innerWidth)));
 }
 await page.evaluate(()=>{SW.net.state.room='host-a';SW.act.netroomdel();});
 await page.locator('#swCfYes').click();
 await page.evaluate(()=>{SW.mc();SW.ui.v='list';SW.render();});
 check('confirmed deletion preserves all associated sheets and clears host binding',await page.evaluate(id=>SW.S.rooms.length===1&&SW.get(id)&&!SW.get(id).hostCampaign,npcId)&&await folder('free').locator('[data-card]').count()===5);
 // Independent guest profile with real persisted campaign invitations, no broker.
 const guest=await browser.newContext({viewport:{width:320,height:800},isMobile:true,hasTouch:true,deviceScaleFactor:1});
 await guest.route('**/*',r=>r.request().url().startsWith(url.split('/index.html')[0])?r.continue():r.abort());
 const p2=await guest.newPage();p2.on('pageerror',e=>errors.push(e.message));await p2.goto(url);await p2.waitForFunction(()=>window.SW&&SW.partyTest&&SW.net?.online);
 await p2.evaluate(()=>{let D=SW,rules={rules:D.cp(D.S.rules),states:{},sig:D.rulesSig()};D.S.chars=[];D.S.rooms=[];D.save();localStorage.setItem('sw.net.campaigns.v1',JSON.stringify([{code:'GUEST001',roomId:'a',masterDid:'GM1',name:'Гость',rulesRev:1,rulesHave:1,rulesData:rules},{code:'GUEST002',roomId:'a',masterDid:'GM2',name:'Гость',rulesRev:1,rulesHave:1,rulesData:rules}]));});
 await p2.reload();await p2.waitForFunction(()=>window.SW&&SW.partyTest&&SW.net?.online&&document.querySelector('[data-a="netheronew"]'));
 check('guest invites identical names distinct, no hidden host sheets',await p2.locator('[data-a="netheronew"]').count()===2&&await p2.locator('[data-card]').count()===0);
 await p2.locator('[data-a="netheronew"][data-id="GUEST001"]').click();
 check('guest creates bound draft with campaign rules',await p2.evaluate(()=>SW.cur().campaign.key===SW.campaignKey(SW.net.online.campaigns()[0])&&!SW.cur().locked&&SW.cur().rulesSig===SW.net.online.campaigns()[0].rulesData.sig));
 await p2.evaluate(()=>{SW.ui.v='list';SW.render();});
 check('one active hero blocks second draft for same campaign',await p2.locator('[data-a="netheronew"][data-id="GUEST001"]').isDisabled()&&await p2.locator('[data-a="netheronew"][data-id="GUEST002"]').isEnabled());
 await p2.reload();await p2.waitForFunction(()=>window.SW&&SW.partyTest&&document.querySelector('[data-card]'));
 check('guest bound draft survives F5 exactly once',await p2.locator('[data-card]').count()===1);
 await p2.evaluate(()=>{SW.net.online.forgetCampaign('GUEST001');SW.refreshCampaignFolders();});
 check('forget campaign leaves local independent sheet accessible',await p2.locator('details[data-compact-fold="campaign-folder:free"] [data-card]').count()===1&&await p2.locator('[data-a="netheronew"]').count()===1);
 check('no fatal/uncaught errors',errors.length===0&&await page.evaluate(()=>!document.querySelector('#ft')?.getClientRects().length)&&await p2.evaluate(()=>!document.querySelector('#ft')?.getClientRects().length));
 console.log(count+' real browser b197 checks passed');
 }finally{if(browser)await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
