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
 check('b196 app boots',await page.evaluate(expected=>window.SW_BUILD===expected&&SW_BOOT_ERRORS.length===0,process.env.BROWSER_BUILD||'200'));
 await page.setViewportSize({width:320,height:800});
 await page.evaluate(()=>{
 let D=SW,c=D.norm(D.mk());c.id='b196hero';c.name='Очень длинное имя опытного авантюриста';c.locked=true;c.money=10000;
 D.S.rules.setting.carryRules=true;
 let second=D.GEAR().find(g=>g.c==='carrier'&&D.mountOf(g)==='belt');
 c.ge=[{uid:'a',id:'backpack',slot:'worn',car:'',qty:1},{uid:'b',id:second?.id||'trunk',slot:'worn',car:'',qty:1},{uid:'g',id:'gravPack',slot:'',car:'',qty:1},{uid:'d',id:'dagger',slot:'',car:'a',qty:2,ov:{note:'Длинное описание особого предмета'}}];
 c.vehicles=[{id:'one',vid:'canoe',name:'Очень длинное название личного транспортного средства',items:[],ov:{load:1}}];
 let r={id:'ui196',name:'Очень длинное название кампании',players:[],npcs:[{id:'full',heroId:c.id,fighter:{name:c.name,side:'hero',wild:true}}]};D.S.rooms=[r];D.partyInit(r);
 D.partyTest.hostCommand(r,'@master',{id:'vehicle196',type:'addVehicle',vid:'canoe',price:0,pay:'free',name:'Отрядный катер'});
 let draft=D.norm(D.mk());draft.id='draft196';draft.name='Создание персонажа';draft.locked=false;
 D.S.chars=[c,draft];D.save();D.ui.tab='bag';D.act.open(c.id);
 });
 check('expanded bag defaults to main backpack',await page.locator('[data-a="bagview"][data-v="car:a"]').getAttribute('class').then(x=>x.includes('on')));
 await page.locator('[data-a="bagview"][data-v="all"]').click();
 check('summary has exactly one actionable real record',await page.locator('[data-a="iteminfo"][data-id="d"]').count()===1&&await page.locator('[data-a="bagsplit"][data-id="d"]').count()===1);
 await page.locator('[data-a="bagsplit"][data-id="d"]').click();await selectUI(page.locator('#sl-action'),'move');await selectUI(page.locator('#sl-dest'),'grav:g');await page.locator('[data-a="gsplitok"]').click();
 check('summary split uses real placement and preserves source properties',await page.evaluate(()=>SW.cur().ge.find(x=>x.uid==='d').qty===1&&SW.cur().ge.some(x=>x.car==='g'&&x.ov?.note==='Длинное описание особого предмета')));
 await page.locator('[data-a="bagview"][data-v="car:b"]').click();
 let first=page.locator('[data-bagdrag="car:a"]'),second=page.locator('[data-bagdrag="car:b"]');
 await first.scrollIntoViewIfNeeded();let a=await first.boundingBox(),b=await second.boundingBox(),cdp=await context.newCDPSession(page);
 const touch=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]});
 await touch('touchStart',a.x+a.width/2,a.y+a.height/2);await page.waitForTimeout(650);
 check('actual long press enters drag mode',await first.evaluate(e=>e.classList.contains('tab-grabbed')));
 await touch('touchMove',b.x+b.width/2,b.y+b.height/2);await page.waitForTimeout(100);await touch('touchEnd',0,0);await page.waitForTimeout(400);
 check('touch reorder changes carrier order without selecting another tab',await page.evaluate(()=>[...document.querySelectorAll('[data-bagdrag]')].map(e=>e.dataset.bagdrag).slice(0,2).join(',')==='car:b,car:a'&&document.querySelector('[data-v="car:b"].on')));
 await page.reload();await page.waitForFunction(()=>window.SW&&SW.get&&SW.get('b196hero')&&SW.partyTest);
 await page.evaluate(()=>{SW.ui.tab='bag';SW.act.open('b196hero');});
 check('carrier tab and order persist across reload',await page.evaluate(()=>[...document.querySelectorAll('[data-bagdrag]')].map(e=>e.dataset.bagdrag).slice(0,2).join(',')==='car:b,car:a'&&document.querySelector('[data-v="car:b"].on')));
 check('ground icon separate and merge button retained',await page.locator('.bag-tabactions [data-v="ground"][aria-label="На земле"]').isVisible()&&await page.locator('.bag-tabactions [data-a="mergestacks"]').isVisible());
 await page.evaluate(()=>{SW.ui.tab='shop';SW.render(true);});
 const filter=(key)=>page.locator('[data-filter-section="'+key+'"]'),fp=filter('shop-player');
 check('shop filter collapsed initially; search outside',await fp.locator('.filter-toggle').getAttribute('aria-expanded')==='false'&&await fp.locator('#shopq').isVisible());
 await fp.locator('.filter-toggle').click();await fp.locator('[data-a="shopera"][data-v="ancient"]').click();await fp.locator('.filter-toggle').click();
 check('selected filter count remains visible while collapsed',await fp.locator('.filter-count').innerText()==='1'&&await fp.locator('.filter-body').isHidden());
 await page.evaluate(()=>SW.act.partyMasterShopOpen('ui196'));
 let fm=filter('shop-master');
 check('master and player filters are independent',await fm.locator('.filter-count').innerText()==='0');
 await fm.locator('.filter-toggle').click();await fm.locator('[data-a="shopera"][data-v="modern"]').click();
 await page.evaluate(()=>{SW.mc();SW.ui.tab='shop';SW.render(true);});
 check('player filter restored after master modal',await fp.locator('.filter-count').innerText()==='1'&&await fp.locator('.filter-body').isHidden());
 await page.reload();await page.waitForFunction(()=>window.SW&&SW.get&&SW.get('b196hero')&&SW.partyTest);
 await page.evaluate(()=>{SW.ui.tab='shop';SW.act.open('b196hero');});
 check('player filter and collapsed state restored after F5',await fp.locator('.filter-count').innerText()==='1'&&await fp.locator('.filter-body').isHidden());
 await fp.locator('.filter-toggle').click();await fp.locator('.filter-reset').click();
 check('reset restores all conditions',await fp.locator('.filter-count').innerText()==='0');
 await fp.locator('.filter-toggle').click();await page.locator('#shopq').fill('кинжал');
 let money=await page.evaluate(()=>SW.cur().money);await page.locator('[data-a="shopbuy"][data-id="dagger"]').click();
 let dest=page.locator('#md [data-a="buydest"]');
 check('unified chooser includes personal carriers, grav, cargo, common vehicle and ground',await dest.count()>5&&await page.locator('#md [data-v="car:a"]').count()===1&&await page.locator('#md [data-v="grav:g"]').count()===1&&await page.locator('#md [data-v="veh:one"]').count()===1&&await page.locator('#md [data-v^="party:"]').count()>=1&&await page.locator('#md [data-v="ground"]').count()===1);
 check('opening chooser does not pay',await page.evaluate(n=>SW.cur().money===n,money));
 await buyUI(page.locator('#md [data-v="grav:g"]'));check('chosen destination charges once and places exact item',await page.evaluate(n=>SW.cur().money===n-SW.gd('dagger').p&&SW.cur().ge.some(x=>x.car==='g'&&x.id==='dagger'),money));
 await page.locator('[data-a="shopqty"][data-id="dagger"][data-n="1"]').click();await page.locator('[data-a="shopqty"][data-id="dagger"][data-n="1"]').click();await page.locator('[data-a="shopbuy"][data-id="dagger"]').click();
 check('whole batch capacity failure shown in chooser',await page.locator('#md [data-v="veh:one"]').isDisabled());
 await page.evaluate(()=>SW.mc());
 await page.locator('[data-a="shopfree"][data-id="dagger"]').click();check('found opens same chooser',await dest.count()>5);await page.evaluate(()=>SW.mc());
 await page.evaluate(()=>{SW.ui.tab='nt';SW.render(true);});await page.waitForTimeout(100);
 const nav=()=>page.evaluate(()=>{let n=document.querySelector('nav.tabs[data-hero]'),a=n.querySelector('.tab.on').getBoundingClientRect(),b=n.getBoundingClientRect();return {left:n.scrollLeft,visible:a.left>=b.left-2&&a.right<=b.right+2};});
 let pos=await nav();check('active far-right tab in viewport',pos.visible&&pos.left>0);
 await page.evaluate(()=>SW.render(true));await page.waitForTimeout(100);let next=await nav();check('rerender preserves horizontal position and active tab',next.visible&&Math.abs(next.left-pos.left)<2);
 await page.evaluate(()=>{SW.modal(SW.mh('Проверка','<p>Окно</p>',''));SW.mc();SW.render(true);});await page.waitForTimeout(100);next=await nav();check('modal close preserves nav position',next.visible&&Math.abs(next.left-pos.left)<2);
 await page.evaluate(()=>{SW.act.open('draft196');SW.act.open('b196hero');SW.ui.tab='nt';SW.render(true);});await page.waitForTimeout(100);next=await nav();
 check('character switch restores its own navigation offset',next.visible&&Math.abs(next.left-pos.left)<2);
 await page.evaluate(()=>{SW.ui.tab='build';SW.render(true);});
 let cat=page.locator('details[data-compact-fold="hero:b196hero:hinds:locked:catalog"]');
 check('locked character catalogue initially folded',await cat.getAttribute('open')===null);
 await cat.locator('summary').click();await page.waitForTimeout(100);
 check('catalogue can be expanded explicitly',await cat.getAttribute('open')!==null);
 await page.reload();await page.waitForFunction(()=>window.SW&&SW.get&&SW.get('b196hero')&&SW.partyTest);
 await page.evaluate(()=>{SW.act.open('b196hero');SW.ui.tab='build';SW.render(true);});
 check('catalogue fold state survives reload',await cat.getAttribute('open')!==null);
 await page.evaluate(()=>{SW.ui.tab='shop';SW.act.open('draft196');SW.ui.shopQ='кинжал';SW.render(true);if(SW.create.isOn())SW.create.go('shop');});
 await page.locator('[data-a="shopbuy"][data-id="dagger"]').click();
 check('creation shop remains direct draft purchase without destination modal',await page.evaluate(()=>SW.get('draft196').ge.some(g=>g.id==='dagger')&&!document.querySelector('#md [data-a="buydest"]')));
 await page.evaluate(()=>{let c=SW.get('b196hero');c.hi=[{id:SW.HINDS()[0].id,s:'minor',note:''}];c.ed=[{id:SW.EDGES()[0].id,src:'free',count:1,note:''}];c.pw=[{id:'armor',trap:'Личный аспект'}];SW.save();SW.act.open(c.id);SW.ui.tab='build';SW.render(true);});
 let selected=page.locator('details[data-compact-fold="hero:b196hero:hinds:locked:selected"]');
 check('selected trait, edge and power rows retain the actual info actions',await selected.locator('[data-a="hiinfo"]').count()===1&&await page.locator('details[data-compact-fold="hero:b196hero:edges:locked:selected"] [data-a="edinfo"]').count()===1&&await page.locator('details[data-compact-fold="hero:b196hero:powers:locked:selected"] [data-a="pwinfo"]').count()===1);
 await selected.locator('summary').click();check('collapsed selected section still shows the chosen name',await selected.locator('.fold-preview').isVisible()&&await selected.locator('.fold-preview').innerText().then(x=>x.length>0));
 await page.evaluate(()=>{SW.ui.tab='shop';SW.render(true);SW.layout.enterLayoutEditMode('shop-screen');});
 check('existing layout editor can enter with shop layout IDs intact',await page.locator('#ule-layer').count()===1&&await page.locator('[data-layout-id="shop-head"]').count()===1);
 await page.evaluate(()=>SW.layout.exitLayoutEditMode(false));
 // Geometry audit: all real sheet tabs, master screens, references and major modals.
 const issues=[];let screens=0;
 async function geometry(label,width){
   await page.waitForTimeout(15);
   const v=await page.evaluate(()=>{let root=document.documentElement;let el=[...document.querySelectorAll('#view button,#view input,#view select,#md button,#md input,#md select')].filter(e=>{let b=e.getBoundingClientRect();if(!b.width||!b.height)return false;let p=e.parentElement;while(p&&p!==document.body){let cs=getComputedStyle(p);if(['auto','scroll','hidden','clip'].includes(cs.overflowX)&&p.scrollWidth>p.clientWidth+1)return false;p=p.parentElement;}return b.left<-2||b.right>innerWidth+2;}).slice(0,8).map(e=>({text:(e.textContent||e.id).trim().slice(0,40),left:Math.round(e.getBoundingClientRect().left),right:Math.round(e.getBoundingClientRect().right)}));return {doc:root.scrollWidth,inner:innerWidth,controls:el,fatal:!!document.querySelector('#ft')?.getClientRects().length,boot:SW_BOOT_ERRORS.length};});
   screens++;if(v.doc>v.inner+2||v.controls.length||v.fatal||v.boot)issues.push({label,width,...v});
 }
 for(const width of [320,360,390,430,1280]){
  await page.setViewportSize({width,height:800});
  for(const tab of ['hdr','main','build','cmb','bag','shop','veh','res','nt']){
   if(tab==='hdr'&&width===1280)continue;
   await page.evaluate(tab=>{SW.mc();SW.ui.v='editor';SW.ui.id='b196hero';SW.ui.tab=tab;SW.render(true);},tab);await geometry(tab,width);if(width===320&&['main','build','bag','shop','veh','cmb'].includes(tab))await page.screenshot({path:'/tmp/b196-'+tab+'-320.png'});
  }
  for(const tab of ['combat','best','gen','tables']){
   await page.evaluate(tab=>{SW.mc();SW.ui.v='gm';SW.ui.gmTab=tab;SW.render(true);},tab);await geometry('gm-'+tab,width);
   if(tab==='gen'){await page.evaluate(()=>{SW.ui.genTab='full';SW.render(true);});await geometry('gm-full',width);}
  }
  await page.evaluate(()=>{SW.mc();SW.ui.v='ref';SW.render(true);});await geometry('reference',width);
  for(const action of ['partyHostOpen','partyMasterShopOpen','partyGarageOpen','netcampaignrules']){
   await page.evaluate(action=>{SW.mc();SW.act[action]('ui196');},action);await geometry(action,width);
  }
  await page.evaluate(()=>{SW.mc();SW.act.netnpccreate('',{dataset:{room:'ui196'}});});await geometry('npc-compact-create',width);
  await page.evaluate(()=>{SW.mc();SW.ui.tab='build';SW.act.open('draft196');if(SW.create.isOn())SW.create.go('hinds');});await geometry('creation-development',width);
  await page.evaluate(()=>{SW.ui.tab='shop';SW.render(true);if(SW.create.isOn())SW.create.go('shop');});await geometry('creation-shop',width);
  await page.evaluate(()=>{SW.mc();SW.ui.v='editor';SW.ui.id='b196hero';SW.ui.tab='shop';SW.ui.shopQ='кинжал';SW.render(true);});await page.locator('[data-a="shopbuy"][data-id="dagger"]').click();await geometry('buy-modal',width);
  if(width===320||width===1280)await page.screenshot({path:'/tmp/b196-shop-'+width+'.png'});
  await page.evaluate(()=>SW.mc());
 }
 console.log('GEOMETRY '+JSON.stringify({screens,issues}));
 check('all audited viewports no overflow or fatal errors',issues.length===0);
 check('zero uncaught errors',errors.length===0);console.log(count+' real browser b196 checks passed; '+screens+' screen layouts audited');
 }finally{if(browser)await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
