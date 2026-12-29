'use strict';
// Targeted UI: a campaign containing only local NPCs still uses its own initiative
// toolbar, while a standalone battle must retain the local deck entry.
const assert=require('node:assert/strict'),http=require('node:http'),path=require('node:path'),fs=require('node:fs');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),types={'.js':'text/javascript','.css':'text/css','.html':'text/html'};
const server=http.createServer((req,res)=>{const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404).end();return;}res.setHeader('content-type',types[path.extname(f)]||'application/octet-stream');fs.createReadStream(f).pipe(res);});
async function run(){await new Promise(r=>server.listen(0,'127.0.0.1',r));const b=await chromium.launch();try{
 const origin='http://127.0.0.1:'+server.address().port;
 const page=async()=>{const p=await b.newPage({viewport:{width:390,height:844},serviceWorkers:'block'});await p.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());await p.goto(origin+'/index.html');await p.waitForFunction(()=>window.SW?.netHostSheetBattle&&SW.partyInit);return p;};
 const h=await page();await h.evaluate(()=>{const D=SW,r={id:'ui-deck247',name:'Кампания NPC',players:[],npcs:[]};D.S.rooms=[r];D.partyInit(r);const c=D.norm(D.mk());c.id='owner';c.name='Полный NPC';c.locked=true;c.hostCampaign={roomId:r.id,role:'npc'};D.S.chars=[c];const o=D.gmMake(c.name,'','',true,c.id);o.side='hero';r.npcs.push({id:'owner-npc',heroId:c.id,heroMode:'link',fighter:o});const e=D.gmMake('Противник','','bodyguard',true);e.side='foe';r.npcs.push({id:'enemy',fighter:e});for(const n of r.npcs)D.act.netnpcadd(n.id,{dataset:{room:r.id}});D.net.state.room=r.id;D.save();D.render(true);});
 await h.locator('[data-a="go"][data-v="gm"]:visible').first().click();await h.locator('.gm-more>summary').click();
 const campaign=h.locator('[data-a="netdeckvirtual"]:visible'),local=h.locator('[data-a="gdeckvirtual"]:visible');
 assert.equal(await campaign.count(),1);
 if(process.env.EXPECT_B246_DUPLICATE==='1'){assert.equal(await local.count(),1);console.log('PASS REPRO b246 NPC-only campaign shows both local and campaign virtual deck buttons');return;}
 assert.equal(await local.count(),0,'campaign toolbar must not offer a second local virtual deck');
 for(const width of [320,390,1280]){await h.setViewportSize({width,height:844});await h.waitForTimeout(100);if(!await campaign.isVisible())await h.locator('.gm-more>summary').click();assert.equal(await campaign.count(),1);assert.equal(await local.count(),0);assert.ok(await h.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));}
 await h.setViewportSize({width:390,height:844});if(!await campaign.isVisible())await h.locator('.gm-more>summary').click();if(process.env.UI_SHOT_DIR)await h.screenshot({path:path.join(process.env.UI_SHOT_DIR,'master-deck-fixed-390.png')});await campaign.click();assert.ok(await h.evaluate(()=>SW.S.rooms[0].initiative&&SW.initDeckValid(SW.S.rooms[0].initiative)));assert.equal(await h.evaluate(()=>!!SW.S.gm.initiative),false);assert.match(await h.locator('.gmbar211').innerText(),/Колода|Осталось|Вне колоды/);console.log('PASS b247 only campaign deck control at 320/390/1280, actual click opens campaign deck');
 const p=await page();await p.evaluate(()=>{const D=SW,e=D.gmMake('Один местный боец','','bodyguard',true);D.S.gm.combat=[e];D.save();D.render(true);});await p.locator('[data-a="go"][data-v="gm"]:visible').first().click();await p.locator('.gm-more>summary').click();assert.equal(await p.locator('[data-a="netdeckvirtual"]:visible').count(),0);assert.equal(await p.locator('[data-a="gdeckvirtual"]:visible').count(),1);await p.locator('[data-a="gdeckvirtual"]').click();assert.ok(await p.evaluate(()=>SW.S.gm.initiative&&SW.initDeckValid(SW.S.gm.initiative)));console.log('PASS standalone local battle retains its only virtual deck entry and actual click');
 }finally{await b.close();server.close();}}
run().catch(e=>{console.error(e);process.exitCode=1;server.close();});
