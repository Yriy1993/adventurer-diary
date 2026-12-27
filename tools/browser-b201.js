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
 check('b201 app boots',await page.evaluate(expected=>window.SW_BUILD===expected&&SW_BOOT_ERRORS.length===0,process.env.BROWSER_BUILD||'201'));
 await page.evaluate(()=>{
  let D=SW,c=D.norm(D.mk());c.id='b201hero';c.name='Очень длинное имя персонажа';c.locked=true;c.ge=[{uid:'d',id:'dagger',slot:'hand1',qty:1},{uid:'d2',id:'dagger',slot:'hand2',qty:1}];
  D.S.chars=[c];D.save();D.ui.tab='cmb';D.act.open(c.id);D.act.combatstart();
 });
 let dock=page.locator('[data-dock-btn="combat-memo"]'),memo=page.locator('[data-layout-id="combat-memo"]');
 await dock.waitFor();check('local combat after start highlights memo',await dock.evaluate(e=>e.classList.contains('card-needed')));
 check('fixed read-only indicators appear when inactive',await page.locator('.sticon-fixed.inactive').count()===3&&await page.locator('.sticon-fixed[data-a]').count()===0);
 await dock.click();await memo.locator('[data-a="cardpick"]').click();await page.locator('[data-a="cardjoker"]').click();
 await page.waitForFunction(()=>SW.cur().res.card?.j===true);check('manual card selection preserves joker',await page.evaluate(()=>SW.cur().res.card.j));
 await page.waitForFunction(()=>!document.querySelector('[data-dock-btn="combat-memo"]')?.classList.contains('card-needed'));check('manual card selection removes highlight',!await dock.evaluate(e=>e.classList.contains('card-needed')));
 await memo.locator('[data-a="cardclear"]').click();await memo.locator('[data-a="card"]').click();
 check('local random draw still available',await page.evaluate(()=>!!SW.cur().res.card));
 await page.evaluate(()=>{let c=SW.cur();c.res.wo=2;c.res.fa=1;c.res.sh=true;c.states=['shaken'];SW.touch(c);SW.render(true);});
 check('fixed states retain positions and show numeric values',await page.locator('.sticon-fixed').count()===3&&await page.locator('.sticon-fixed.inactive').count()===0&&await page.locator('.sticon-fixed .wcount').allTextContents().then(x=>x.join(',')==='2,1'));
 if(await page.locator('#swDockPanel').count()&&await dock.getAttribute('aria-expanded')==='true')await dock.click();
 for(let width of [320,360,390,430,1280]){
  await page.setViewportSize({width,height:800});
  await page.locator('[data-a="handLayout215"][data-id="'+(width===1280?'side':'stack')+'"]').click();await page.waitForTimeout(100);
  check('combat fits '+width,await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1&&[...document.querySelectorAll('[data-layout-id="combat-hands"] .hcard')].every(e=>{let r=e.getBoundingClientRect();return r.left>=-1&&r.right<=innerWidth+1&&e.scrollWidth<=e.clientWidth+1;})));
  check('hand arrangement '+width,await page.evaluate(w=>{let h=[...document.querySelectorAll('[data-layout-id="combat-hands"] .hcard')];if(h.length!==2)return false;let a=h[0].getBoundingClientRect(),b=h[1].getBoundingClientRect();return w===1280?Math.abs(a.top-b.top)<2:b.top>a.top;},width));
 }
 await page.setViewportSize({width:360,height:800});
 await page.evaluate(()=>{
  let D=SW,c=D.cur(),api=D.net.online,rule={rules:D.cp(D.S.rules),states:{},sig:D.rulesSig()};
  let r={code:'GUEST201',roomId:'room201',masterDid:'GM201',master:'Мастер',masterBuild:'201',name:'Тестовая кампания',rulesRev:1,rulesHave:1,rulesData:rule,roster:[{did:'P',name:'Игрок',online:true},{did:'Q',name:'Офлайн',online:false}]};
  D.combatReset(c,true);c.rulesSig=rule.sig;D.bindCampaignHero(c,r);c.res.wo=0;c.res.fa=0;c.res.sh=false;c.states=[];
  Object.assign(api.state,{role:'guest',active:true,code:r.code,masterDid:r.masterDid});
  api.campaigns=()=>[r];api.battleRequest=()=>true;
  window.snap201={published:true,battleEpoch:'room201:epoch',round:{number:1,phase:'cards',rev:1},order:[{id:'P',name:c.name,owned:true,kind:'pc',side:'hero',cardValue:null,card:'',turnSerial:0,state:{wo:0,fa:0,sh:false}}],allies:[]};
  api.battleView=()=>({fresh:true,data:window.snap201});window.commands201=[];api.battleCommand=v=>{commands201.push(v);return true;};
  D.ui.tab='cmb';D.act.open(c.id);
 });
 check('network top has quick order and no duplicate card action',await page.locator('#net-personal-combat [data-a="netbattlequick"]').count()===1&&await page.locator('#net-personal-combat [data-a="netguestcard"]').count()===0);
 await page.waitForFunction(()=>document.querySelector('[data-dock-btn="combat-memo"]')?.classList.contains('card-needed'));
 check('network memo highlights card request',await dock.evaluate(e=>e.classList.contains('card-needed')));
 if(await dock.getAttribute('aria-expanded')!=='true')await dock.click();
 check('network memo provides direct choose action',await memo.locator('[data-a="netguestcard"]').isVisible());
 await memo.locator('[data-a="netguestcard"]').click();await page.locator('[data-a="cardok"]').click();
 check('existing master command receives one card request and no optimistic local card',await page.evaluate(()=>commands201.length===1&&commands201[0].type==='card'&&SW.cur().res.card===null));
 await page.evaluate(()=>{snap201.order[0].cardValue={r:'A',s:1};snap201.order[0].card='Туз';snap201.round.rev=2;SW.netCombatSnapshot(SW.net.online.campaigns()[0],snap201);SW.netRefresh();});
 check('confirmed card removes highlight',!await dock.evaluate(e=>e.classList.contains('card-needed')));
 // Scroll the real control below the fixed app header/tabs before clicking.
 // The former direct click sometimes started under the fixed header after dock reflow.
 if(await dock.getAttribute('aria-expanded')==='true')await dock.click();
 await page.waitForFunction(()=>document.querySelector('[data-dock-btn="combat-memo"]')?.getAttribute('aria-expanded')!=='true');
 const quick=page.locator('#net-personal-combat [data-a="netbattlequick"]');
 await quick.evaluate(e=>e.scrollIntoView({block:'center',inline:'nearest'}));
 await page.waitForFunction(()=>{let e=document.querySelector('#net-personal-combat [data-a="netbattlequick"]'),r=e?.getBoundingClientRect();return !!r&&e.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));});
 await quick.click();
 check('quick order opens existing guest battle view',await page.locator('#gm-guest-order').count()===1&&await page.locator('[data-a="netbattleback"]').isVisible());
 await page.locator('[data-a="netbattleback"]').click();check('back returns to same hero and combat tab',await page.evaluate(()=>SW.cur().id==='b201hero'&&SW.ui.tab==='cmb'&&SW.ui.v==='editor'));
 // Fresh host context; persisted local history and real panel rendering.
 const host=await browser.newContext({viewport:{width:320,height:800},isMobile:true,hasTouch:true,deviceScaleFactor:1});
 await host.route('**/*',r=>r.request().url().startsWith(url.split('/index.html')[0])?r.continue():r.abort());
 const hp=await host.newPage();hp.on('pageerror',e=>errors.push(e.message));await hp.goto(url);await hp.waitForFunction(()=>window.SW&&SW.partyTest&&SW.net?.online);
 await hp.evaluate(()=>{
  let D=SW,stats={v:1,locked:true,shaken:true,rank:0,xp:5,pace:6,parry:5,tough:6,armor:1,wounds:2,fatigue:1,bennies:3,pp:3,ppMax:10,formWounds:0,attrs:{agility:'d6',smarts:'d4',spirit:'d8',strength:'d6',vigor:'d10'}};
  let r={id:'host201',name:'Кампания',online:false,players:[{did:'P',name:'Игрок',heroId:'hero',heroName:'Длинное имя героя',heroStats:stats},{did:'Q',name:'Офлайн',heroName:''}],noticeOutbox:[{id:'o',name:'Игрок',text:'Исходящее',kind:'normal',at:10,acked:0}],guestMessages:[{id:'i',name:'Игрок',sender:'Игрок',text:'Входящее',kind:'normal',at:20,acked:20,incoming:true}],resourceOutbox:[{id:'r',name:'Игрок',field:'wo',expected:0,value:1,result:'',at:30}],battleDamageRequests:[{id:'d',status:'pending'}]};
  D.S.rooms=[r];D.partyInit(r);r.party.requests.push({id:'p',status:'pending'});D.save();D.act.netroomopen(r.id);
 });
 const panel=hp.locator('[data-campaign-panel]'),nav=panel.locator('.campaign-panel-nav'),body=panel.locator('.campaign-panel-content');
 check('host badges show two participants including offline, independent battle and property',await nav.locator('[data-campaign-badge="members"]').innerText()==='2'&&await nav.locator('[data-campaign-badge="battle"]').innerText()==='1'&&await nav.locator('[data-campaign-badge="property"]').innerText()==='1');
 check('notice and action labels show distinct queues',await body.locator('[data-a="netnoticehistory"]').innerText().then(x=>x.includes('Непрочитано: 1')&&x.includes('Ожидают доставки: 1'))&&await body.locator('[data-a="netresourcehistory"]').innerText().then(x=>x.endsWith('1')));
 check('misleading aggregate badge removed',await panel.locator('.campaign-pending').count()===0);
 await body.locator('.net-player-fold summary').first().click();
 check('compact participant retains all eight metrics, five attributes and dossier action',await body.locator('.net-hero-statgrid.compact > span').count()===8&&await body.locator('.gats .gat').count()===5&&await body.locator('[data-a="netprofileopen"]').count()===2);
 for(let width of [320,360,390,430,1280]){
  await hp.setViewportSize({width,height:800});check('expanded participant fits '+width,await hp.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1&&[...document.querySelectorAll('.net-hero-statgrid.compact,.net-player-fold .gats')].every(e=>e.scrollWidth<=e.clientWidth+1)));
 }
 await body.locator('[data-a="netnoticehistory"]').click();
 check('history shows incoming and outgoing pending',await hp.locator('#net-notice-history').innerText().then(x=>x.includes('Входящее')&&x.includes('Ожидает доставки')));
 await hp.locator('#md .mh [data-a="netnoticereturn"]').click();
 check('read clears incoming only',await body.locator('[data-a="netnoticehistory"]').innerText().then(x=>x.includes('Непрочитано: 0')&&x.includes('Ожидают доставки: 1')));
 await hp.reload();await hp.waitForFunction(()=>window.SW&&SW.partyTest&&SW.net?.online);await hp.evaluate(()=>SW.act.netroomopen('host201'));
 check('F5 remembers read status, pending outgoing preserved',await body.locator('[data-a="netnoticehistory"]').innerText().then(x=>x.includes('Непрочитано: 0')&&x.includes('Ожидают доставки: 1')));
 check('zero uncaught errors',errors.length===0);console.log(count+' real browser b201 checks passed');
 }finally{if(browser)await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
