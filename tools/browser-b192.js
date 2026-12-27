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
 check('b192 boots with real Chromium',await page.evaluate(expected=>window.SW_BUILD===expected&&SW_BOOT_ERRORS.length===0,process.env.BROWSER_BUILD||'200'));

 await page.evaluate(()=>{
  const D=SW;D.S.rules.setting.carryRules=false;let r={id:'shopRoom',name:'Кампания',online:false,players:[],npcs:[]};D.S.rooms=[r];D.partyInit(r);
  let c=D.norm(D.mk());c.id='shopper';c.name='Покупатель';c.locked=true;c.money=10000;r.npcs=[{id:'full',heroId:c.id,fighter:{name:c.name,side:'hero',wild:true}}];D.S.chars=[c];D.save();D.ui.tab='shop';D.act.open(c.id);
 });
 await page.setViewportSize({width:320,height:800});
 await page.locator('#shopq').fill('кинжал');let row=page.locator('.gr2').filter({has:page.locator('[data-a="shopbuy"][data-id="dagger"]')}).first();
 check('shop has default 1, plus/minus without header destination',await row.locator('.shop-qty-value').innerText()==='1'&&await page.locator('#shop-veh').count()===0);
 await row.locator('[data-a="shopqty"][data-n="1"]').click();await row.locator('[data-a="shopqty"][data-n="1"]').click();await row.locator('[data-a="shopqty"][data-n="-1"]').click();await row.locator('[data-a="shopqty"][data-n="1"]').click();
 check('quantity buttons and total update without rerender',await row.locator('.shop-qty-value').innerText()==='3'&&await row.locator('.shop-total').innerText()===await page.evaluate(()=>SW.mn(SW.gd('dagger').p*3)));
 let geom=await row.evaluate(e=>{let r=e.getBoundingClientRect(),q=e.querySelector('.shop-quantity').getBoundingClientRect();return [r.right,q.right,e.scrollWidth,e.clientWidth]});
 check('mobile buy controls fit 320px card',geom[1]<=geom[0]+1&&geom[2]<=geom[3]+1);
 await row.locator('[data-a="shopbuy"]').click();await buyUI(page.locator('[data-a="buydest"][data-v="pack"]'));
 check('batch personal purchase: one stack, exact cost, quantity resets',await page.evaluate(()=>SW.cur().ge.length===1&&SW.cur().ge[0].qty===3&&SW.cur().money===10000-3*SW.gd('dagger').p)&&await row.locator('.shop-qty-value').innerText()==='1');
 await row.locator('[data-a="shopqty"][data-n="1"]').click();await row.locator('[data-a="shopbuy"]').click();await buyUI(page.locator('[data-a="buydest"][data-v="party:chest"]'));
 check('NPC purchase directly into common storage from actual shop UI',await page.evaluate(()=>SW.cur().money===10000-5*SW.gd('dagger').p&&SW.cur().ge[0].qty===3&&SW.S.rooms[0].party.storages[0].items.reduce((n,x)=>n+x.bundle.root.qty,0)===2));
 await page.evaluate(()=>{SW.ui.tab='bag';SW.render(true);});
 let split=page.locator('[data-a="bagsplit"]').first();await split.click();
 check('universal split dialog defaults to separate stack',await page.locator('#sl-action').inputValue()==='same');
 await page.locator('#sl-q').fill('1');await page.locator('[data-a="gsplitok"]').click();
 check('ordinary split creates two stacks in same personal storage',await page.evaluate(()=>SW.cur().ge.length===2&&SW.cur().ge.map(x=>x.qty).sort().join(',')==='1,2'&&SW.cur().ge.every(x=>x.splitKeep)));
 await page.reload();await page.waitForFunction(()=>window.SW&&SW.partyShopBuy&&SW.get('shopper'));await page.evaluate(()=>{SW.ui.tab='shop';SW.act.open('shopper');SW.ui.shopQ='кинжал';SW.render(true);});
 await page.locator('[data-a="shopbuy"][data-id="dagger"]').click();await buyUI(page.locator('[data-a="buydest"][data-v="pack"]'));
 check('F5 and subsequent purchase do not merge separated stacks back',await page.evaluate(()=>SW.cur().ge.length===3&&SW.cur().ge.filter(x=>x.splitKeep).length===2&&SW.cur().ge.reduce((n,x)=>n+x.qty,0)===4));
 await page.evaluate(()=>{SW.ui.tab='bag';SW.render(true);});
 let uid=await page.evaluate(()=>SW.cur().ge.find(x=>x.qty===2).uid);await page.locator('[data-a="bagsplit"][data-id="'+uid+'"]').click();await selectUI(page.locator('#sl-action'),'party:chest');await page.locator('[data-a="gsplitok"]').click();
 check('split partial stack directly into common chest by actual modal',await page.evaluate(()=>SW.cur().ge.find(x=>x.qty===2)===undefined&&SW.cur().ge.reduce((n,x)=>n+x.qty,0)===3&&SW.S.rooms[0].party.storages[0].items.reduce((n,x)=>n+x.bundle.root.qty,0)===3));
 // Explicit discard confirmation, no deletion until confirm.
 await page.evaluate(()=>{let g=SW.cur().ge.find(x=>x.splitKeep);g.qty=3;g.ov={note:'личная вещь'};SW.save();SW.render(true);});
 uid=await page.evaluate(()=>SW.cur().ge.find(x=>x.qty===3).uid);await page.locator('[data-a="bagsplit"][data-id="'+uid+'"]').click();await selectUI(page.locator('#sl-action'),'discard');await page.locator('[data-a="gsplitok"]').click();
 check('discard requires confirmation before mutation',await page.evaluate(id=>SW.cur().ge.find(x=>x.uid===id).qty===3,uid)&&await page.locator('#md').innerText().then(s=>s.includes('Выбросить предметы?')));
 await page.locator('#md [data-a="mok"]').click();check('confirmed discard removes only selected part preserving modifications',await page.evaluate(id=>SW.cur().ge.find(x=>x.uid===id).qty===2&&SW.cur().ge.find(x=>x.uid===id).ov.note==='личная вещь',uid));
 // Exercise local destinations and all-or-nothing capacity from real runtime.
 let res=await page.evaluate(()=>{const D=SW,c=D.cur();D.S.rules.setting.carryRules=true;let g=c.ge.find(x=>x.qty===2);c.ge.push({uid:'grav',id:'gravPack',qty:1,slot:'',car:'',free:true,instance:true});let x=D.inventorySplit(c,g.uid,1,'move','grav:grav');return [x,D.cur().ge.some(x=>x.car==='grav'&&x.ov?.note==='личная вещь')];});
 check('partial split moved to existing personal grav container retaining modification',res[0].ok&&res[1]);
 res=await page.evaluate(()=>{const D=SW,c=D.cur();c.ge.push({uid:'moving',id:'dagger',qty:2,slot:'',car:'',free:true});let pre=JSON.stringify(c.ge),x=D.inventorySplit(c,'moving',1,'move','car:missing');return [x,JSON.stringify(D.cur().ge)===pre];});
 check('failed personal move leaves exact source inventory untouched',!res[0].ok&&res[1]);
 res=await page.evaluate(()=>{const D=SW,c=D.cur();let x=D.inventorySplit(c,'moving',1,'ground','');return [x,D.cur().ge.find(x=>x.uid==='moving').qty,D.cur().ge.some(x=>x.car==='grav'&&x.id==='dagger')||D.cur().ground.some(x=>x.id==='dagger')];});
 check('explicit ground uses existing overflow/grav redirection',res[0].ok&&res[1]===1&&res[2]);
 res=await page.evaluate(()=>{const D=SW,c=D.cur();let pre=JSON.stringify(c.ge),money=c.money,x=D.shopCommitQuantity(c,'shortSword',20,false,'grav:grav');return [x,JSON.stringify(D.cur().ge)===pre,D.cur().money===money];});
 check('oversized mass purchase rolls back all personal items and money',!res[0].ok&&res[1]&&res[2]);
 res=await page.evaluate(()=>{const D=SW,c=D.cur();c.money=0;let pre=JSON.stringify(c.ge),x=D.shopCommitQuantity(c,'dagger',3,false,'grav:grav');return [x,JSON.stringify(D.cur().ge)===pre,D.cur().money===0];});
 check('insufficient funds checked before personal purchase',!res[0].ok&&res[1]&&res[2]);
 // Selected vehicle capacity uses the same catalogue weight/cargo capacity as the transport panel.
 res=await page.evaluate(()=>{const D=SW,c=D.cur();c.money=1000;c.vehicles=[{id:'cart',vid:'',name:'Телега',items:[],ov:{load:1}}];let x=D.shopCommitQuantity(c,'dagger',3,false,'veh:cart');return [x,D.cur().money,D.cur().vehicles[0].items.length];});
 check('vehicle capacity rejects whole batch without debit',!res[0].ok&&res[1]===1000&&res[2]===0);
 res=await page.evaluate(()=>{const D=SW,c=D.cur();let x=D.shopCommitQuantity(c,'dagger',2,false,'veh:cart');return [x,D.cur().money,D.cur().vehicles[0].items[0].qty];});
 check('vehicle purchase places exact batch if weight fits',res[0].ok&&res[1]===950&&res[2]===2);
 // Guest shop with seeded simulated connection and real durable master receipt.
 await page.evaluate(()=>{
  const D=SW,r=D.S.rooms[0],h=D.norm(D.mk());h.id='guest-buyer';h.name='Игрок';h.locked=true;h.money=1000;
  let gr={code:'TEST1234',roomId:r.id,masterDid:'GM',masterBuild:'192',name:r.name,rulesData:{rules:D.cp(D.S.rules),states:{},sig:D.rulesSig()}};h.campaign={key:D.campaignKey(gr),name:r.name,rev:1,data:D.cp(gr.rulesData)};D.S.chars.push(h);r.players.push({did:'GUEST',heroId:h.id,heroName:h.name,build:192});
  window.partyFixture={r,gr,toasts:[]};let oldToast=D.toast;D.toast=function(msg,kind){partyFixture.toasts.push(msg);return oldToast(msg,kind);};
  D.net.online=Object.assign({},D.net.online,{state:{active:true,role:'guest',code:gr.code,masterDid:'GM',sid:1},campaigns:()=>[gr],selfDid:()=> 'GUEST',partyConnected:()=>true,partySend:()=>Promise.resolve(true),heroChanged(){},battleChanged(){}});
  D.ui.tab='shop';D.ui.shopQ='кинжал';D.act.open(h.id);D.partyGuestMessage(gr,D.cp(D.partyTest.view(r,'GUEST',[],0)));
 });
 await page.locator('[data-a="shopqty"][data-id="dagger"][data-n="1"]').click();await page.locator('[data-a="shopbuy"][data-id="dagger"]').click();await buyUI(page.locator('[data-a="buydest"][data-v="party:chest"]'));
 check('real guest purchase UI reserves one exact batch and no intermediate toast',await page.evaluate(()=>SW.cur().money===950&&SW.cur().ge.length===0&&SW.partyTest.local(partyFixture.gr,false).out.length===1&&partyFixture.toasts.length===0));
 const navBefore=await page.locator('nav.tabs[data-hero]').evaluate(e=>e.scrollLeft);
 await page.evaluate(()=>{let {r,gr}=partyFixture,o=SW.partyTest.local(gr,false).out[0];SW.partyTest.hostCommand(r,'GUEST',o.command);SW.partyGuestMessage(gr,SW.cp(SW.partyTest.view(r,'GUEST',[o.command.id],0)));SW.partyGuestMessage(gr,SW.cp(SW.partyTest.view(r,'GUEST',[o.command.id],0)));});
 check('network receipt rerender preserves main nav position',Math.abs(await page.locator('nav.tabs[data-hero]').evaluate(e=>e.scrollLeft)-navBefore)<2);
 check('real guest receipt no duplicate charge or toast',await page.evaluate(()=>SW.cur().money===950&&SW.partyTest.local(partyFixture.gr,false).out.length===0&&partyFixture.toasts.length===1&&partyFixture.toasts[0].includes('Куплено')));
 check('header remains free of obsolete selector after purchase',await page.locator('#shop-veh').count()===0);
 check('no uncaught page errors',errors.length===0);console.log(count+' real browser b192 checks passed');
 }finally{if(browser)await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
