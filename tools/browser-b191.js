'use strict';
const {selectUI,buyUI}=require('./ui-choice-b211');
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
 check('real b192 app boots over HTTP without boot errors',await page.evaluate(expected=>window.SW_BUILD===expected&&SW_BOOT_ERRORS.length===0,process.env.BROWSER_BUILD||'200'));
 await page.evaluate(()=>{
 const D=SW;D.S.rooms=[{id:'roomA',name:'Кампания A',online:false,players:[],npcs:[]},{id:'roomB',name:'Кампания B',online:false,players:[],npcs:[]}];
 let r=D.S.rooms[0];D.partyInit(r);D.partyInit(D.S.rooms[1]);D.S.custom.gear.push({id:'u_long_mobile',n:'Очень длинное название уникального походного предмета',d:'Индивидуальное описание для проверки',c:'misc',sz:'xs',w:0.1,icon:'📦'});
 D.partyTest.hostCommand(r,'@master',{id:'add-a',type:'add',kind:'item',qty:3,bundle:D.partyTest.makeBundle('u_long_mobile',3)});
 D.partyTest.hostCommand(r,'@master',{id:'cash-a',type:'add',kind:'money',qty:30});
 let c=D.norm(D.mk());c.id='npc-sheet';c.name='Полноценный NPC';c.locked=true;c.money=10;c.ge.push({uid:'npc-dagger',id:'dagger',qty:2,slot:'',car:'',free:true,instance:true,ov:{note:'личный экземпляр'}});
 D.S.chars.push(c);r.npcs=[{id:'npc-link',heroId:c.id,heroMode:'link',fighter:{id:'npc-fighter',name:c.name,side:'hero',wild:true}}];D.save();
 D.act.netroomopen('roomA');
 });
 await page.locator('#md [data-a="partyHostOpen"][data-id="roomA"]').click();
 check('campaign management button opens correct shared property modal',await page.locator('#party-host-board').isVisible()&&await page.locator('#md .mh').innerText().then(s=>s.includes('Кампания A')));
 await page.locator('.party-store-toggle[data-id="chest"]').click();
 for(const width of [320,360,390,768,1280]){
  await page.setViewportSize({width,height:800});await page.waitForTimeout(100);
  let geom=await page.locator('.party-item').first().evaluate(e=>{let n=e.querySelector('.party-item-name'),a=e.querySelector('.party-item-actions'),b=e.querySelector('b'),r=e.getBoundingClientRect();return {width:r.width,height:r.height,nw:n.getBoundingClientRect().width,buttonRight:a.getBoundingClientRect().right,right:r.right,scroll:e.scrollWidth,client:e.clientWidth,wordBreak:getComputedStyle(b).wordBreak};});

  check('mobile/desktop card layout '+width+'px '+JSON.stringify(geom),geom.nw>=120&&geom.buttonRight<=geom.right+1&&geom.scroll<=geom.client+1&&geom.height<=160&&geom.wordBreak==='normal');
 }
 await page.setViewportSize({width:360,height:800});
 await page.locator('#party-host-board .party-item [data-a="partyDetails"]').first().click();
 check('item details open full catalogue description',await page.locator('#md').innerText().then(s=>s.includes('Индивидуальное описание для проверки')));
 await page.locator('#party-host-board .party-item [data-a="partyDetails"]').first().click();
 check('inline description closes within same campaign board',await page.locator('#party-host-board').isVisible()&&await page.locator('#md .mh').innerText().then(s=>s.includes('Кампания A')));
 check('journal initially collapsed',await page.locator('.party-log .party-log-toggle').getAttribute('aria-expanded')==='false'&&await page.locator('.party-log .row').count()===0);
 await page.locator('.party-log .party-log-toggle').click();check('journal opens existing history',await page.locator('.party-log .row').count()===2);
 await page.locator('.party-log .party-log-toggle').click();check('journal closes without deleting history',await page.locator('.party-log .row').count()===0&&await page.evaluate(()=>SW.S.rooms[0].party.log.length)===2);
 await page.locator('#md .mf [data-a="netnoticereturn"]').click();
 check('close returns to campaign management',await page.locator('#md [data-a="partyHostOpen"][data-id="roomA"]').isVisible());
 await page.evaluate(()=>{SW.mc();SW.ui.v='gm';SW.ui.gmTab='combat';SW.render();});
 // On the GM panel the campaign roster may be folded before selection.
 let choice=page.locator('[data-a="netgmroom"][data-id="roomB"]');
 if(!await choice.isVisible()){let fold=page.locator('.net-gm-roster summary').first();if(await fold.count())await fold.click();}
 if(!await choice.isVisible())await page.evaluate(()=>SW.act.netgmroom('roomB'));else await choice.click();
 let gm=page.locator('#view [data-a="partyHostOpen"][data-id="roomB"]');
 if(!await gm.isVisible())await gm.evaluate(e=>e.click());else await gm.click();
 await page.locator('#party-host-board .party-store-toggle').first().click();check('master screen selects second campaign and same modal, isolated balance',await page.locator('#md .mh').innerText().then(s=>s.includes('Кампания B'))&&await page.locator('#party-host-board').innerText().then(s=>s.includes('Хранилище пусто')));
 await page.evaluate(()=>{SW.mc();SW.ui.tab='bag';SW.act.open('npc-sheet');});
 check('full NPC sheet shows personal and common tabs in actual UI',await page.locator('[data-a="partyMode"][data-v="personal"]').isVisible()&&await page.locator('[data-a="partyMode"][data-v="party"]').isVisible());
 let sel=page.locator('select[data-c="slot"][data-id="npc-dagger"]');check('existing personal move selector includes shared chest',await sel.locator('option[value="party:chest"]').count()===1);
 await selectUI(sel,'party:chest');await page.locator('#party-move-qty').fill('1');await page.locator('[data-a="partyMoveCommit"]').click();
 check('actual select/quantity modal transfers one exact item without parallel list',await page.evaluate(()=>SW.get('npc-sheet').ge.find(x=>x.uid==='npc-dagger').qty===1&&SW.S.rooms[0].party.storages[0].items.some(x=>x.bundle.root.ov?.note==='личный экземпляр')));
 await page.locator('[data-a="partyMode"][data-v="party"]').click();
 check('NPC common board has no old separate deposit list',await page.locator('#view').innerText().then(s=>s.includes('Общая казна')&&!s.includes('Внести из личного инвентаря')));
 await page.locator('#party-money').fill('2');await page.locator('[data-a="partyDeposit"][data-kind="money"]').click();
 check('NPC deposits money via UI',await page.evaluate(()=>SW.get('npc-sheet').money===8&&SW.S.rooms[0].party.money===32));
 await page.locator('#party-money').fill('1');await page.locator('[data-a="partyWithdraw"][data-kind="money"]').click();
 check('NPC withdraws money via UI',await page.evaluate(()=>SW.get('npc-sheet').money===9&&SW.S.rooms[0].party.money===31));
 await page.reload();await page.waitForFunction(()=>window.SW&&SW.partyTest&&SW.get('npc-sheet'));
 check('real page F5 retains balances, property and journal',await page.evaluate(()=>SW.get('npc-sheet').money===9&&SW.S.rooms[0].party.money===31&&SW.S.rooms[0].party.log.length===5&&SW.S.rooms[0].party.storages[0].items.some(x=>x.bundle.root.ov?.note==='личный экземпляр')));
 // Real guest sheet UI with an explicit seeded, simulated connection/snapshot.
 // The wire tests exercise the transport independently; do not contact public MQTT.
 await page.evaluate(()=>{
   const D=SW,r=D.S.rooms[0],h=D.norm(D.mk());h.id='guest-sheet';h.name='Игрок';h.locked=true;h.money=8;
   let gr={code:'TEST1234',roomId:r.id,masterDid:'GM',masterBuild:'191',name:r.name,rulesData:{rules:D.cp(D.S.rules),states:{},sig:D.rulesSig()}};
   h.campaign={key:D.campaignKey(gr),name:r.name,rev:1,data:D.cp(gr.rulesData)};h.ge.push({uid:'guest-dagger',id:'dagger',qty:2,slot:'',car:'',free:true,instance:true});D.S.chars.push(h);
   r.players.push({did:'GUEST',heroId:h.id,heroName:h.name,build:191});
   window.partyFixture={r,gr,toasts:[]};let oldToast=D.toast;D.toast=function(msg,kind){partyFixture.toasts.push(msg);return oldToast(msg,kind);};
   D.net.online=Object.assign({},D.net.online,{state:{active:true,role:'guest',code:gr.code,masterDid:'GM',sid:1},campaigns:()=>[gr],selfDid:()=> 'GUEST',partyConnected:()=>true,partySend:()=>Promise.resolve(true),heroChanged(){},battleChanged(){}});
   D.ui.partyOpen=false;D.ui.tab='bag';D.act.open(h.id);D.partyGuestMessage(gr,D.cp(D.partyTest.view(r,'GUEST',[],0)));
 });
 await page.setViewportSize({width:320,height:800});
 await selectUI(page.locator('select[data-c="slot"][data-id="guest-dagger"]'),'party:chest');
 await page.locator('#party-move-qty').fill('1');await page.locator('[data-a="partyMoveCommit"]').click();
 check('real guest selection creates one durable escrow, no intermediate toast',await page.evaluate(()=>SW.get('guest-sheet').ge[0].qty===1&&SW.partyTest.local(partyFixture.gr,false).out.length===1&&partyFixture.toasts.length===0));
 await page.evaluate(()=>{let {r,gr}=partyFixture,o=SW.partyTest.local(gr,false).out[0];SW.partyTest.hostCommand(r,'GUEST',o.command);SW.partyGuestMessage(gr,SW.cp(SW.partyTest.view(r,'GUEST',[o.command.id],0)));});
 check('simulated master receipt on real guest page produces one final toast',await page.evaluate(()=>partyFixture.toasts.length===1&&partyFixture.toasts[0].startsWith('Внесено')&&SW.partyTest.local(partyFixture.gr,false).out.length===0));
 await page.locator('[data-a="partyMode"][data-v="party"]').click();
 await page.locator('#view .party-store-toggle[data-id="chest"]').click();
 const guestGeom=await page.locator('#view .party-item').first().evaluate(e=>{let n=e.querySelector('.party-item-name'),act=e.querySelector('.party-item-actions'),r=e.getBoundingClientRect();return [n.getBoundingClientRect().width,act.getBoundingClientRect().right,r.right,e.scrollWidth,e.clientWidth];});
 check('real guest 320px shared card name and controls fit',guestGeom[0]>=120&&guestGeom[1]<=guestGeom[2]+1&&guestGeom[3]<=guestGeom[4]+1);
 await page.locator('#view .party-item').first().locator('[data-a="partyWithdraw"]').click();
 await page.evaluate(()=>{let {r,gr}=partyFixture,o=SW.partyTest.local(gr,false).out[0];SW.partyTest.hostCommand(r,'GUEST',o.command);SW.partyGuestMessage(gr,SW.cp(SW.partyTest.view(r,'GUEST',[o.command.id],0)));});

 check('real guest withdrawal click credits item, only one additional toast',await page.evaluate(()=>partyFixture.toasts.length===2&&partyFixture.toasts[1].startsWith('Получено')&&SW.get('guest-sheet').ge.some(x=>SW.gd(x.id).n==='Очень длинное название уникального походного предмета'&&x.qty===1)));
 check('no uncaught page errors',errors.length===0);
 console.log(count+' real browser b191 checks passed');
 }finally{if(browser)await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
