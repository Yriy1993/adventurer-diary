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
 check('b199 app boots',await page.evaluate(expected=>window.SW_BUILD===expected&&SW_BOOT_ERRORS.length===0,process.env.BROWSER_BUILD||'200'));
 await page.setViewportSize({width:320,height:800});
 await page.evaluate(()=>{
 let D=SW,rule={rules:D.cp(D.S.rules),states:{},sig:D.rulesSig()};
 let r={id:'public-room',name:'Кампания коллективных записей',online:false,players:[{did:'P1',name:'Игрок первый',heroId:'guest-hero',heroName:'Авантюрист',build:199},{did:'P2',name:'Второй',build:199}],npcs:[],rulesData:rule,rulesRev:1,publicRev:1,publicData:{notes:'Старая общая заметка',chronicle:[{id:'legacy-event',title:'Прежнее событие',text:'Исходный текст хроники',at:10}]}};
 D.S.rooms=[r];D.partyInit(r);let c=D.mk();c.id='host199';c.name='Локальный герой';c.locked=true;c.hostCampaign={roomId:r.id,role:'hero'};c.campaign={key:'',name:r.name,rev:1,data:rule};D.S.chars=[c];
 D.S.notes=[{id:'personal',charId:c.id,title:'Личная заметка',body:'СЕКРЕТНО_ТОЛЬКО_ЛОКАЛЬНО',ct:Date.now(),ut:Date.now()}];D.save();D.act.netroomopen(r.id);
 });
 const root=page.locator('[data-campaign-panel]'),panel=(kind)=>page.locator('.public-panel[data-kind="'+kind+'"]'),tab=sec=>root.locator('.campaign-panel-nav [data-section="'+sec+'"]');
 await tab('notes').click();await panel('notes').locator('.public-entry summary').click();
 check('legacy shared notes visible in new actual editor',await panel('notes').innerText().then(s=>s.includes('Старая общая заметка')));
 await panel('notes').locator('[data-a="publicNew"]').click();await page.locator('#public-title').fill('Новая общая заметка');await page.locator('#public-text').fill('Запись ведущего');await page.locator('[data-a="publicSubmit"]').click();
 check('master new note saved alongside legacy text',await page.evaluate(()=>SW.S.rooms[0].publicData.notesEntries.length===2&&SW.S.rooms[0].publicData.notesEntries.some(n=>n.text==='Запись ведущего'&&n.authorId==='@master')));
 await panel('notes').locator('[data-public-search]').fill('ведущего');check('search expands matching entry only',await panel('notes').locator('.public-entry').count()===1&&await panel('notes').innerText().then(s=>s.includes('Запись ведущего')));
 await panel('notes').locator('[data-public-search]').fill('');
 await panel('notes').locator('[data-a="publicNew"]').click();await page.locator('#public-title').fill('Черновик после F5');await page.locator('#public-text').fill('Незавершённый текст ведущего');
 await page.reload();await page.waitForFunction(()=>window.SW&&SW.publicPanel&&SW.partyTest);
 await page.evaluate(()=>SW.act.netroomopen('public-room'));
 check('unfinished typed text autosaved before F5',await panel('notes').locator('.public-draft').innerText().then(s=>s.includes('Черновик после F5')));
 await panel('notes').locator('[data-a="publicDraftOpen"]').click();check('restored draft has exact text',await page.locator('#public-text').inputValue()==='Незавершённый текст ведущего');
 await page.locator('[data-a="publicSubmit"]').click();
 await tab('chronicle').click();await panel('chronicle').locator('[data-a="publicNew"]').click();await page.locator('#public-title').fill('Сюжетное событие');await page.locator('#public-text').fill('Переход через горы');await page.locator('#public-game-date').fill('12-й день');await page.locator('[data-a="publicSubmit"]').click();
 check('chronicle keeps old records and optional game date',await page.evaluate(()=>SW.S.rooms[0].publicData.chronicle.length===2&&SW.S.rooms[0].publicData.chronicle.some(n=>n.gameDate==='12-й день'&&n.authorId==='@master')));
 let entry=panel('chronicle').locator('.public-entry').filter({hasText:'Сюжетное событие'});await entry.locator('summary').click();await entry.locator('[data-a="publicEdit"]').click();await page.locator('#public-text').fill('Переход через горы и лес');await page.locator('[data-a="publicSubmit"]').click();
 check('master edit increments version and retains creation date',await page.evaluate(()=>SW.S.rooms[0].publicData.chronicle.some(n=>n.title==='Сюжетное событие'&&n.rev===2&&n.ut>=n.at&&n.text.endsWith('и лес'))));
 entry=panel('chronicle').locator('.public-entry').filter({hasText:'Сюжетное событие'});if(await entry.getAttribute('open')===null)await entry.locator('summary').click();
 await entry.locator('[data-a="publicDelete"]').click();await page.locator('#swCfNo').click();
 check('cancel deletion keeps chronicle entry and parent context',await entry.count()===1&&await root.getAttribute('data-section')==='chronicle');
 if(await entry.getAttribute('open')===null)await entry.locator('summary').click();await entry.locator('[data-a="publicDelete"]').click();await page.locator('#swCfYes').click();
 check('confirmed deletion removes only selected chronicle entry',await page.evaluate(()=>SW.S.rooms[0].publicData.chronicle.length===1&&SW.S.rooms[0].publicData.chronicle[0].id==='legacy-event'));
 // Existing character note tab reads the same room state, not copies.
 await page.evaluate(()=>{SW.mc();SW.ui.tab='nt';SW.act.open('host199');});
 check('personal note and shared panels are visibly separate',await page.locator('#view').innerText().then(s=>s.includes('Личная заметка')&&s.includes('Личные заметки остаются только на этом устройстве.'))&&await panel('notes').count()===0&&await panel('chronicle').count()===0&&await page.locator('.notes-category-tabs button').count()===3);
 await page.locator('.notes-category-tabs [data-kind="notes"]').click();await panel('notes').locator('[data-a="publicNew"]').click();await page.locator('#public-title').fill('Из листа');await page.locator('#public-text').fill('Одна общая запись');await page.locator('[data-a="publicSubmit"]').click();
 check('creating from sheet does not duplicate personal notes',await page.evaluate(()=>SW.S.notes.length===1&&SW.S.rooms[0].publicData.notesEntries.some(n=>n.title==='Из листа')&&!JSON.stringify(SW.publicWireData(SW.S.rooms[0].publicData)).includes('СЕКРЕТНО_ТОЛЬКО_ЛОКАЛЬНО')));
 // b200: private diary geometry and the same three categories across entry points.
 await page.evaluate(()=>SW.act.noteopen('personal'));
 const noteTab=(kind)=>page.locator('.notes-category-tabs [data-kind="'+kind+'"]');
 for(let width of [320,360,390,430,1280]){
  await page.setViewportSize({width,height:800});
  check('private diary icons and action heights compact '+width,await page.locator('.notes-diary').evaluate(e=>{
    const nodes=[...e.querySelectorAll('.lh .btn,.sr')];return nodes.length>=3&&nodes.every(n=>n.getBoundingClientRect().height<=64)&&[...e.querySelectorAll('svg.ic')].every(n=>n.getBoundingClientRect().height<=20)&&document.documentElement.scrollWidth<=innerWidth+2;
  }));
 }
 await noteTab('notes').click();check('global diary shares authoritative records and not private editor',await panel('notes').locator('.public-entry').count()===4&&await page.locator('[data-i="nbody"]').count()===0);
 await noteTab('chronicle').click();check('global chronicle is isolated from notes',await panel('chronicle').count()===1&&await panel('notes').count()===0);
 await page.reload();await page.waitForFunction(()=>window.SW&&SW.publicPanel&&SW.partyTest);
 await page.evaluate(()=>{SW.ui.v='notes';SW.render();});
 check('category survives actual reload',await panel('chronicle').count()===1&&await noteTab('chronicle').getAttribute('aria-pressed')==='true');
 await noteTab('personal').click();
 check('private title and body remain after switching categories',await page.locator('[data-i="nbody"]').inputValue()==='СЕКРЕТНО_ТОЛЬКО_ЛОКАЛЬНО');
 // Independent guest profile; seed an actual last-known public snapshot, then
 // simulate only the authenticated host operation/receipt boundary.
 const guest=await browser.newContext({viewport:{width:320,height:800},isMobile:true,hasTouch:true,deviceScaleFactor:1});
 await guest.route('**/*',r=>r.request().url().startsWith(url.split('/index.html')[0])?r.continue():r.abort());
 const p2=await guest.newPage();p2.on('pageerror',e=>errors.push(e.message));await p2.goto(url);await p2.waitForFunction(()=>window.SW&&SW.publicPanel&&SW.partyTest);
 let snap=await page.evaluate(()=>{let r=SW.S.rooms[0];return {publicData:SW.publicWireData(r.publicData),publicRev:r.publicRev,publicHave:r.publicRev,rulesData:r.rulesData};});
 await p2.evaluate(s=>{let D=SW,r={...s,code:'GUEST001',roomId:'public-room',masterDid:'GM',masterBuild:'199',name:'Кампания игрока',rulesRev:1,rulesHave:1};D.S.chars=[];D.S.rooms=[];let c=D.mk();c.id='guest-hero';c.name='Герой гостя';c.rulesSig=s.rulesData.sig;c.locked=true;D.bindCampaignHero(c,r);D.S.chars=[c];D.S.notes=[{id:'gp',charId:c.id,title:'Личное гостя',body:'ПРИВАТНЫЙ_ТЕКСТ'}];D.save();localStorage.setItem('sw.net.campaigns.v1',JSON.stringify([r]));},snap);
 await p2.reload();await p2.waitForFunction(()=>window.SW&&SW.publicPanel&&document.querySelector('[data-a="campaignFolderOpen"]'));
 await p2.locator('[data-a="campaignFolderOpen"]').click();
 const gp=p2.locator('[data-campaign-panel]'),gt=sec=>gp.locator('.campaign-panel-nav [data-section="'+sec+'"]'),gn=p2.locator('.public-panel[data-kind="notes"]');
 await gt('notes').click();check('offline guest can see cached shared text but cannot edit master entries',await gn.locator('.public-entry').count()===4&&await gn.locator('[data-a="publicEdit"]').count()===0);
 await gn.locator('[data-a="publicNew"]').click();await p2.locator('#public-title').fill('Улика игрока');await p2.locator('#public-text').fill('Черновик игрока');await p2.locator('[data-a="publicSubmit"]').click();
 check('offline submit stores draft, does not claim publication',await p2.evaluate(()=>SW.publicDrafts('guest:'+SW.campaignKey(SW.net.online.campaigns()[0]))[0].status==='offline'));
 await p2.reload();await p2.waitForFunction(()=>window.SW&&SW.publicPanel&&document.querySelector('[data-a="campaignFolderOpen"]'));
 await p2.locator('[data-a="campaignFolderOpen"]').click();
 check('offline draft survives guest F5 and restored section',await gn.locator('.public-draft').innerText().then(s=>s.includes('Улика игрока')));
 await p2.evaluate(()=>{let D=SW,r=D.net.online.campaigns()[0];window.publicFixture={r,sends:[]};D.net.online=Object.assign({},D.net.online,{state:{active:true,role:'guest',code:r.code,masterDid:'GM',sid:1},campaigns:()=>[r],selfDid:()=> 'P1',publicReady:()=>true,publicEdit(_r,cmd){publicFixture.sends.push(D.cp(cmd));return Promise.resolve(true);},partyConnected:()=>false,heroChanged(){},battleChanged(){},status:()=> 'Тестовая связь',notices:()=>[]});D.netRefresh();});
 await gn.locator('[data-a="publicDraftOpen"]').click();await p2.locator('[data-a="publicSubmit"]').click();
 let operation=await p2.evaluate(()=>publicFixture.sends[0]);
 check('guest submits only explicit public content, not personal notes',operation.text==='Черновик игрока'&&!JSON.stringify(operation).includes('ПРИВАТНЫЙ_ТЕКСТ'));
 const hostApply=async(cmd)=>page.evaluate(cmd=>{let r=SW.S.rooms[0],result=SW.publicApply(r,'P1',cmd);return {result,snapshot:{publicData:SW.publicWireData(r.publicData),publicRev:r.publicRev,publicHave:r.publicRev}};},cmd);
 let ack=await hostApply(operation);await p2.evaluate(({id,ack})=>{Object.assign(publicFixture.r,ack.snapshot);SW.publicAck(publicFixture.r,{id,result:ack.result});SW.netRefresh();},{id:operation.id,ack});
 check('master confirmation adds one shared row and clears draft',await gn.locator('.public-entry').count()===5&&await gn.locator('.public-draft').count()===0&&ack.result.status==='applied');
 let own=gn.locator('.public-entry').filter({hasText:'Улика игрока'});await own.locator('summary').click();await own.locator('[data-a="publicEdit"]').click();await p2.locator('#public-text').fill('Моя новая версия');
 await page.evaluate(id=>{let r=SW.S.rooms[0],n=r.publicData.notesEntries.find(x=>x.id===id);SW.publicApply(r,null,{id:'host-race',kind:'notes',action:'edit',entry:id,expected:n.rev,title:n.title,text:'Изменено мастером',gameDate:''});},operation.entry);
 await p2.locator('[data-a="publicSubmit"]').click();let stale=await p2.evaluate(()=>publicFixture.sends.at(-1)),conflict=await hostApply(stale);
 await p2.evaluate(({id,ack})=>{Object.assign(publicFixture.r,ack.snapshot);SW.publicAck(publicFixture.r,{id,result:ack.result});SW.netRefresh();},{id:stale.id,ack:conflict});
 check('concurrent write displays conflict and keeps the local draft',conflict.result.status==='conflict'&&await gn.locator('.public-draft').innerText().then(s=>s.includes('Конфликт версий')));
 await gn.locator('[data-a="publicDraftOpen"]').click();check('conflict dialog shows master version and exact private draft text',await p2.locator('#md').innerText().then(s=>s.includes('Изменено мастером'))&&await p2.locator('#public-text').inputValue()==='Моя новая версия');
 await p2.locator('[data-a="publicRebase"]').click();await p2.locator('[data-a="publicSubmit"]').click();let next=await p2.evaluate(()=>publicFixture.sends.at(-1));let success=await hostApply(next);
 await p2.evaluate(({id,ack})=>{Object.assign(publicFixture.r,ack.snapshot);SW.publicAck(publicFixture.r,{id,result:ack.result});SW.netRefresh();},{id:next.id,ack:success});
 check('explicit rebase sends new operation, host applies latest edit',next.id!==stale.id&&next.expected>stale.expected&&success.result.status==='applied'&&await gn.locator('.public-draft').count()===0);
 let duplicated=await hostApply(next);check('repeated delivery leaves canonical quantity and revision unchanged',duplicated.result.revision===success.result.revision&&duplicated.snapshot.publicData.notesEntries.length===success.snapshot.publicData.notesEntries.length);
 await p2.evaluate(()=>{SW.mc();SW.ui.tab='nt';SW.act.open('guest-hero');});
 check('guest sheet retains local note',await p2.locator('#view').innerText().then(s=>s.includes('Личное гостя')));
 await p2.locator('.notes-category-tabs [data-kind="notes"]').click();check('guest sheet reads latest common entry',await p2.locator('.public-panel[data-kind="notes"] .public-entry').count()===5);
 let personalShared=p2.locator('.public-panel[data-kind="notes"] .public-entry').filter({hasText:'Улика игрока'});
 if(await personalShared.getAttribute('open')===null)await personalShared.locator('summary').click();await personalShared.locator('[data-a="publicDelete"]').click();await p2.locator('#swCfYes').click();
 let deletion=await p2.evaluate(()=>publicFixture.sends.at(-1)),deleted=await hostApply(deletion);await p2.evaluate(({id,ack})=>{Object.assign(publicFixture.r,ack.snapshot);SW.publicAck(publicFixture.r,{id,result:ack.result});SW.netRefresh();},{id:deletion.id,ack:deleted});
 check('guest confirmed own deletion updates both views while private note remains',deletion.action==='delete'&&deleted.result.status==='applied'&&await p2.locator('.public-panel[data-kind="notes"] .public-entry').count()===4&&await p2.evaluate(()=>SW.S.notes[0].body==='ПРИВАТНЫЙ_ТЕКСТ'));
 // Real mobile and desktop geometry for record list and long editor.
 await page.evaluate(()=>{SW.ui.v='list';SW.render();SW.act.netroomopen('public-room');});await tab('notes').click();await page.evaluate(()=>{let r=SW.S.rooms[0],id='long-title';SW.publicApply(r,null,{id,entry:id,kind:'notes',action:'create',expected:0,title:'Очень длинное русское название общей заметки авантюристов и их приключений',text:'Большое описание события '.repeat(22),gameDate:'длинная игровая дата'});});
 for(let width of [320,360,390,430,1280]){
  await page.setViewportSize({width,height:800});await page.evaluate(()=>SW.netModal());
  check('shared record list fits '+width,await panel('notes').evaluate(e=>e.getBoundingClientRect().right<=innerWidth+2&&document.documentElement.scrollWidth<=innerWidth+2));
  if(width===320)await page.screenshot({path:'/tmp/b199-list-320.png'});
  await panel('notes').locator('[data-a="publicNew"]').click();
  check('record editor fully within viewport '+width,await page.locator('#md .mbox').evaluate(e=>{let r=e.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+2&&r.top>=0&&r.bottom<=innerHeight+2;}));
  await page.locator('#md .mh [data-a="netnoticereturn"]').click();
 }
 check('zero uncaught errors and fatal overlays',errors.length===0&&await page.evaluate(()=>!document.querySelector('#ft')?.getClientRects().length)&&await p2.evaluate(()=>!document.querySelector('#ft')?.getClientRects().length));
 console.log(count+' real browser b199 checks passed');
 }finally{if(browser)await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
