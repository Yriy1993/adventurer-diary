'use strict';
// Controlled delivery and genuine browser handlers; no external MQTT broker.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),types={'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.svg':'image/svg+xml'};
let passed=0,failed=0;function check(msg,v){console.log((v?'PASS ':'FAIL ')+msg);v?passed++:failed++;}
const server=http.createServer((req,res)=>{let file=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');fs.createReadStream(file).pipe(res);});
(async()=>{let browser;try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port+'/index.html';
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 let context=await browser.newContext({viewport:{width:360,height:800},isMobile:true,hasTouch:true,deviceScaleFactor:1});
 await context.route('**/*',r=>r.request().url().startsWith(url.split('/index.html')[0])?r.continue():r.abort());
 let page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(url);await page.waitForFunction(()=>window.SW&&SW.partyTest);
 await page.evaluate(()=>{let D=SW,c=D.norm(D.mk());c.id='deckhero';c.name='Контроль';c.locked=true;D.S.chars=[c];D.ui.id=c.id;D.ui.v='editor';D.ui.tab='cmb';D.combatBegin(c,true);c.res.card=null;c.combat.initiative=D.initDeck(()=>0);c.combat.initiative.pool=c.combat.initiative.pool.filter(x=>x!==20).concat(20);D.touch(c);D.act.open(c.id);});
 await page.locator('[data-dock-btn="combat-memo"]').click();
 await page.locator('[data-layout-id="combat-memo"] [data-a="card"]').click();
 check('solo real UI draws exact card and pending choice',await page.evaluate(()=>{let c=SW.cur();return c.res.card.r==='7'&&c.combat.initiative.pool.length===53&&!c.combat.initiative.hands[0].confirmed;}));
 await page.reload();await page.waitForFunction(()=>window.SW&&SW.partyTest&&SW.get('deckhero'));
 check('solo F5 pending exact card survives',await page.evaluate(()=>{let c=SW.get('deckhero');return c.combat.initiative.pool.length===53&&c.res.card.r==='7'&&!c.combat.initiative.hands[0].confirmed;}));
 await page.evaluate(()=>{SW.ui.tab='cmb';SW.act.open('deckhero');});
 if(!await page.locator('[data-layout-id="combat-memo"] [data-a="card"]').isVisible())await page.locator('[data-dock-btn="combat-memo"]').click();
 await page.locator('[data-layout-id="combat-memo"] [data-a="card"]').click();
 check('solo confirm same result no new draw',await page.evaluate(()=>SW.cur().combat.initiative.hands[0].confirmed&&SW.cur().combat.initiative.pool.length===53));
 await page.locator('[data-a="combatendturn"]').click();check('solo round advance clears card preserves pool',await page.evaluate(()=>{let c=SW.cur();return c.res.card===null&&c.combat.initiative.pool.length===53&&c.combat.initiative.discard.length===1;}));
 const states=await page.evaluate(()=>{
 let D=SW,stats={v:1,locked:true,shaken:false,wounds:0,fatigue:0,attackPen:0,rank:0,xp:0,pace:6,parry:4,tough:5,armor:0,bennies:3,pp:0,ppMax:0,formWounds:0,attrs:{agility:'d6',smarts:'d6',spirit:'d6',strength:'d6',vigor:'d6'},initEdges:['levelHeaded','quick']};
 let p={did:'player',heroId:'deckhero',heroName:'Hero',build:205,heroStats:stats,heroRights:{wo:true,sh:true}},r={id:'deckroom',code:'DECKTEST',name:'Test',battleVisible:true,battleEpoch:'deckepoch',battleRound:{number:1,rev:1,phase:'cards',current:'',held:[],done:[],memberDone:[]},players:[p],npcs:[],initiative:D.initDeck(()=>0)};
 let hero=D.gmMake('Hero','','',true,'');hero.id='P';hero.netRef={roomId:r.id,did:'player',heroId:'deckhero'};hero.side='hero';let foe=D.gmMake('Enemy','','',true,'');foe.id='E';foe.combatRoomId=r.id;D.S.rooms=[r];D.S.gm.combat=[hero,foe];r.initiative.pool=r.initiative.pool.filter(x=>![8,28,12].includes(x)).concat(12,28,8);
 let out=[],v={heroId:'deckhero',target:'P',epoch:'deckepoch',round:1,rev:1,deal:true};
 out.push(['forged owner rejected',D.netRoundCardApply(r,'other',v)==='denied']);
 out.push(['wrong battle epoch rejected',D.netRoundCardApply(r,'player',{...v,epoch:'wrong'})==='denied']);
 out.push(['actual host player draw LH Quick best 9 two cards',D.netRoundCardApply(r,'player',v)==='applied'&&hero.card.r==='9'&&r.initiative.pool.length===52]);
 let len=r.initiative.pool.length;out.push(['repeat draw denies without consuming',D.netRoundCardApply(r,'player',{...v,rev:r.battleRound.rev})==='conflict'&&r.initiative.pool.length===len]);
 let pub=D.netBattleSnapshot(r,'other'),own=D.netBattleSnapshot(r,'player');out.push(['own selection private; remainder not projected',!pub.order.some(e=>e.initDraw)&&own.order.find(e=>e.id==='P').initDraw&&!(JSON.stringify(pub).includes('"pool"'))]);
 out.push(['old manual attempt denied in virtual mode',D.netRoundCardApply(r,'player',{...v,deal:false,rev:r.battleRound.rev,card:{j:true}})==='denied']);
 out.push(['confirm same exact card',D.netRoundCardApply(r,'player',{...v,deal:false,confirm:true,rev:r.battleRound.rev})==='applied'&&r.initiative.pool.length===len]);
 D.netRoundRandom(foe);D.netRoundRandom(foe);out.push(['host draw confirm consumes one card',r.initiative.pool.length===51&&D.initHand(r.initiative,D.gmGroupKey(foe)).confirmed]);
 D.save();return out;
 });
 for(const [msg,v] of states)check(msg,!!v);
 await page.reload();await page.waitForFunction(()=>window.SW&&SW.partyTest&&SW.S.rooms.some(r=>r.id==='deckroom'));
 check('host F5 preserves independent deck and chosen cards',await page.evaluate(()=>SW.S.rooms.find(r=>r.id==='deckroom').initiative.pool.length===51&&SW.S.gm.combat.find(e=>e.id==='P').card.r==='9'));
 await page.evaluate(()=>{let D=SW,a=D.gmMake('Local A','','',true,''),b=D.gmMake('Local B','','',true,'');a.id='LA';b.id='LB';D.S.gm.combat.push(a,b);D.ui.v='gm';D.ui.gmTab='combat';D.render(true);});
 await page.locator('.gm-more summary').click();await page.locator('[data-a="gdeckvirtual"]').click();
 await page.evaluate(()=>{let d=SW.S.gm.initiative;d.pool=d.pool.filter(x=>![44,20].includes(x)).concat(20,44);});
 await page.locator('[data-a="gmdeal"]').click();
 check('local GM actual auto-deal uses own two distinct cards',await page.evaluate(()=>SW.S.gm.initiative.pool.length===52&&SW.S.gm.combat.find(x=>x.id==='LA').card.r==='К'&&SW.S.rooms[0].initiative.pool.length===51));
 await page.locator('[data-a="gnext"]').click();check('local GM shares authoritative round engine',await page.evaluate(()=>SW.S.gm.battleRound.phase==='active'&&SW.netRoundActive(SW.S.gm.combat.find(x=>x.id==='LA'))));
 await page.locator('[data-a="netmasterhold"][data-id="LA"][data-action="hold"]').click();
 check('local GM Hold advances independent second group',await page.evaluate(()=>SW.S.gm.battleRound.held.includes('e:LA')&&SW.netRoundActive(SW.S.gm.combat.find(x=>x.id==='LB'))));
 await page.locator('[data-a="gnext"]').click();await page.locator('[data-a="gnext"]').click();
 check('local GM held card persists into new preparation',await page.evaluate(()=>SW.S.gm.battleRound.phase==='cards'&&SW.S.gm.battleRound.number===2&&SW.S.gm.combat.find(x=>x.id==='LA').card.r==='К'&&SW.S.gm.initiative.pool.length===52));
 await page.reload();await page.waitForFunction(()=>window.SW&&SW.partyTest&&SW.S.gm.initiative);
 check('local GM F5 retains held card and deck',await page.evaluate(()=>SW.S.gm.battleRound.held.includes('e:LA')&&SW.S.gm.initiative.pool.length===52));
 await page.evaluate(()=>{SW.ui.v='gm';SW.ui.gmTab='combat';SW.render(true);});
 await page.locator('.gm-more summary').click();await page.locator('[data-a="netdeckmanual"]').click();await page.getByRole('button',{name:'Перейти',exact:true}).click();
 check('explicit switch to physical preserves Hold and new preparation',await page.evaluate(()=>!SW.S.gm.initiative&&SW.S.gm.battleRound.held.includes('e:LA')&&SW.S.gm.combat.find(x=>x.id==='LA').card.r==='К'));

 for(const w of [320,360,390,430,1280]){await page.setViewportSize({width:w,height:800});await page.evaluate(()=>{SW.ui.v='gm';SW.ui.gmTab='combat';SW.render(true);});check('layout '+w,await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));}
 check('no page errors',errors.length===0);console.log(passed+' passed, '+failed+' failed');if(failed)process.exitCode=1;
 }finally{if(browser)await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
