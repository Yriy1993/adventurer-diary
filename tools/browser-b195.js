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
 check('b195 app boots',await page.evaluate(expected=>window.SW_BUILD===expected&&SW_BOOT_ERRORS.length===0,process.env.BROWSER_BUILD||'200'));
 await page.setViewportSize({width:320,height:800});
 await page.evaluate(()=>{let D=SW,r={id:'r195',name:'Кампания',players:[],npcs:[]};D.S.rooms=[r];D.S.chars=[];D.S.rules.setting.carryRules=false;D.partyInit(r);D.partyTest.hostCommand(r,'@master',{id:'cash',type:'add',kind:'money',qty:1000});D.save();D.ui.v='gm';D.act.netroomopen(r.id);});
 check('three master quick actions in campaign UI',await page.locator('#md [data-a="partyMasterShopOpen"]').count()===1&&await page.locator('#md [data-a="partyGarageOpen"]').count()===1&&await page.locator('#md [data-a="partyHostOpen"]').count()===1);
 await page.locator('#md [data-a="partyMasterShopOpen"]').click();await page.locator('#shopq').fill('кинжал');
 let row=page.locator('.gr2').filter({has:page.locator('[data-a="shopbuy"][data-id="dagger"]')}).first();
 check('master full catalogue opens with no own character, actual search/categories/quantity',await row.isVisible()&&await page.locator('#shop-cats,[data-layout-id="shop-cats"]').count()===1&&await page.evaluate(()=>SW.S.chars.length===0));
 await row.locator('[data-a="shopqty"][data-n="1"]').click();await row.locator('[data-a="shopqty"][data-n="1"]').click();
 check('master uses same quantity and live total controls',await row.locator('.shop-qty-value').innerText()==='3'&&await row.locator('.shop-total').innerText()===await page.evaluate(()=>SW.mn(SW.gd('dagger').p*3)));
 await row.locator('[data-a="shopinfo"]').click();check('full item card can return to master catalogue',await page.locator('[data-a="partyMasterShopBack"]').isVisible());await page.locator('[data-a="partyMasterShopBack"]').click();
 await page.locator('[data-a="shopbuy"][data-id="dagger"]').click();
 check('master purchase from treasury in actual modal with exact quantity',await page.evaluate(()=>SW.S.rooms[0].party.money===925&&SW.S.rooms[0].party.storages[0].items[0].bundle.root.qty===3));
 await page.locator('[data-a="shopfree"][data-id="dagger"]').click();check('free issue does not debit treasury',await page.evaluate(()=>SW.S.rooms[0].party.money===925&&SW.S.rooms[0].party.storages[0].items.reduce((n,e)=>n+e.bundle.root.qty,0)===4));
 await page.evaluate(()=>{const D=SW,r=D.S.rooms[0],npc=D.norm(D.mk());npc.id='npc195';npc.name='Купец';npc.locked=true;npc.money=1000;D.S.chars.push(npc);r.npcs=[{id:'full',heroId:npc.id,fighter:{name:npc.name,side:'hero',wild:true}}];D.save();D.act.partyGarageOpen(r.id);});
 await page.locator('[data-a="partyGarageAdd"][data-id="npc195"]').click();await page.locator('#va-vid').selectOption('canoe');await selectUI(page.locator('#va-pay'),'free');await page.locator('[data-a="vehaddok"]').click();
 check('master adds personal transport for NPC via reused transport form',await page.evaluate(()=>SW.get('npc195').vehicles.length===1&&SW.get('npc195').vehicles[0].vid==='canoe'&&SW.get('npc195').vehicles[0].tag==='own'));
 let vid=await page.evaluate(()=>SW.get('npc195').vehicles[0].id);
 await page.locator('[data-a="partyGarageEdit"][data-id="'+vid+'"]').click();await page.locator('#ve-n').fill('Баркас NPC');await page.locator('#ve-load').fill('30');await page.locator('[data-a="partyGarageEditDo"]').click();
 check('master edits NPC vehicle from same panel',await page.evaluate(()=>SW.get('npc195').vehicles[0].name==='Баркас NPC'&&SW.get('npc195').vehicles[0].ov.load===30));
 await page.evaluate(()=>SW.act.partyMasterShopOpen('r195'));
 await selectUI(page.locator('#party-shop-target'),JSON.stringify({kind:'npc',id:'npc195',vehicle:vid}));await selectUI(page.locator('#party-shop-pay'),'personal');await page.locator('#shopq').fill('кинжал');await page.locator('[data-a="shopqty"][data-id="dagger"][data-n="1"]').click();await page.locator('[data-a="shopbuy"][data-id="dagger"]').click();
 check('actual master selects NPC cargo and payer, full bundle persisted',await page.evaluate(()=>SW.get('npc195').money===950&&SW.get('npc195').vehicles[0].items[0].bundle.root.qty===2&&SW.get('npc195').ge.length===0));
 let bounds=await page.locator('.gr2').filter({has:page.locator('[data-a="shopbuy"][data-id="dagger"]')}).first().evaluate(e=>[e.scrollWidth,e.clientWidth]);check('master shop row fits 320px',bounds[0]<=bounds[1]+1);
 // proper host notifications and duplicate command verification
 await page.evaluate(()=>{const D=SW,r=D.S.rooms[0];r.players=[{did:'P1',heroId:'guest-hero',heroName:'Игрок',build:195,heroRights:{gear:true,money:true}}];D.partyTest.hostCommand(r,'@master',{id:'settings',type:'settings',mode:'steward',steward:'',kg:20,caps:{xs:null,s:null,m:6,l:2,xl:0}});let c={id:'request1',type:'withdraw',kind:'item',qty:1,item:r.party.storages[0].items[0].id,hero:'guest-hero'};D.partyTest.hostCommand(r,'P1',c);D.partyTest.hostCommand(r,'P1',c);});
 check('new request interactive toast appears once on duplicate packet',await page.locator('.request-toast').filter({hasText:'Новый запрос'}).count()===1);
 await page.locator('.request-toast .request-toast-action').click();
 check('toast opens compact actionable request with target and amount',await page.locator('#md [data-a="partyToastDecision"][data-mode="approve"]').isVisible()&&await page.locator('#md').innerText().then(s=>s.includes('Игрок')));
 await page.locator('#md [data-a="partyToastDecision"][data-mode="reject"]').click();
 check('toast rejection uses host ledger status and closes modal',await page.evaluate(()=>SW.S.rooms[0].party.requests.at(-1).status==='rejected'&&SW.S.rooms[0].party.holds.length===0));
 await page.evaluate(()=>{let D=SW,r=D.S.rooms[0];r.battleDamageRequests=[{id:'damage-toast',requestId:'damage-test',did:'P1',heroId:'guest-hero',sender:'Игрок',target:'some',name:'Цель',damage:7,ap:0,mode:'approval',status:'pending',at:Date.now()}];D.netDamageToastScan(r);D.netDamageToastScan(r);});
 check('existing damage requests share same deduplicated interactive toast',await page.locator('.request-toast').filter({hasText:'Новая заявка урона'}).count()===1);
 await page.locator('.request-toast').filter({hasText:'Новая заявка урона'}).locator('.request-toast-action').click();await page.locator('#md [data-a="netdamagetoast"][data-mode="reject"]').click();
 check('existing damage decision path used from toast without changing automation',await page.evaluate(()=>SW.S.rooms[0].battleDamageRequests[0].status==='rejected'));
 await page.reload();await page.waitForFunction(()=>window.SW&&SW.get&&SW.get('npc195')&&SW.partyTest);
 check('personal cargo bundle survives real F5',await page.evaluate(()=>SW.get('npc195').vehicles[0].items[0].bundle.root.qty===2));
 await page.evaluate(()=>{SW.ui.tab='veh';SW.act.open('npc195');});
 await page.locator('[data-a="personalVehicleOpen216"]').first().click();await page.locator('[data-a="vehout"]').first().click();
 check('actual personal cargo withdrawal preserves full record and decrements exact quantity',await page.evaluate(()=>SW.get('npc195').ge.some(g=>g.id==='dagger'&&g.qty===1)&&SW.get('npc195').vehicles[0].items[0].bundle.root.qty===1));
 await page.locator('[data-a="vehq"][data-dir="1"]').first().click();
 check('personal cargo plus restores compatible stack without losing quantity',await page.evaluate(()=>SW.get('npc195').vehicles[0].items.reduce((n,e)=>n+e.qty,0)===2&&SW.get('npc195').ge.length===0));
 // Same real browser, explicit simulated online guest and existing durable party protocol.
 await page.evaluate(()=>{let D=SW,r=D.S.rooms[0];D.ui.v='gm';D.act.partyMasterShopOpen(r.id);});
 await selectUI(page.locator('#party-shop-target'),JSON.stringify({kind:'player',id:'P1'}));await selectUI(page.locator('#party-shop-pay'),'treasury');await page.locator('#shopq').fill('кинжал');await page.locator('[data-a="shopbuy"][data-id="dagger"]').click();
 check('master UI queues remote hero delivery without creating local hero copy',await page.evaluate(()=>SW.S.rooms[0].party.holds.some(h=>h.kind==='shop'&&h.did==='P1')&&SW.S.chars.every(c=>c.id!=='guest-hero')));
 await page.evaluate(()=>{
 let D=SW,r=D.S.rooms[0],h=D.norm(D.mk());h.id='guest-hero';h.name='Игрок';h.locked=true;h.money=100;
 let gr={code:'TEST1234',roomId:r.id,masterDid:'GM',masterBuild:'195',name:r.name,rulesData:{rules:D.cp(D.S.rules),states:{},sig:D.rulesSig()},rights:{gear:true,money:true}};
 h.campaign={key:D.campaignKey(gr),name:r.name,rev:1,data:D.cp(gr.rulesData)};D.S.chars.push(h);window.b195Fixture={r,gr};
 D.net.online=Object.assign({},D.net.online,{state:{active:true,role:'guest',code:gr.code,masterDid:'GM',sid:11},campaigns:()=>[gr],selfDid:()=> 'P1',partyConnected:()=>true,partySend:()=>Promise.resolve(true),heroChanged(){},battleChanged(){}});
 D.mc();D.ui.tab='bag';D.act.open(h.id);let v=D.cp(D.partyTest.view(r,'P1',[],0));D.partyGuestMessage(gr,v);D.partyGuestMessage(gr,v);
 });
 check('remote hero receives master delivery once in actual guest runtime',await page.evaluate(()=>SW.get('guest-hero').ge.reduce((n,g)=>n+g.qty,0)===1&&SW.get('guest-hero').money===100));
 await page.evaluate(()=>{let D=SW,{r,gr}=b195Fixture,l=D.partyTest.local(gr,false),o=l.out.find(x=>x.command.type==='deliveryAck');D.partyTest.hostCommand(r,'P1',o.command);D.partyGuestMessage(gr,D.cp(D.partyTest.view(r,'P1',[o.command.id],0)));});
 check('remote master delivery acknowledgement settles exact hold',await page.evaluate(()=>SW.S.rooms[0].party.holds.length===0&&SW.S.rooms[0].party.requests.at(-1).status==='applied'));
 check('zero uncaught errors',errors.length===0);console.log(count+' real browser b195 checks passed');
 }finally{if(browser)await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
