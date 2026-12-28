'use strict';
const assert=require('node:assert/strict'),http=require('node:http'),path=require('node:path'),fs=require('node:fs');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),types={'.js':'text/javascript','.css':'text/css','.html':'text/html'};
const server=http.createServer((req,res)=>{const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404).end();return;}res.setHeader('content-type',types[path.extname(f)]||'application/octet-stream');fs.createReadStream(f).pipe(res);});
async function run(){await new Promise(r=>server.listen(0,'127.0.0.1',r));const b=await chromium.launch();try{
 const origin='http://127.0.0.1:'+server.address().port,p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});await p.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());await p.goto(origin+'/index.html');await p.waitForFunction(()=>window.SW?.gameClockLocal&&SW.localCampAction);
 await p.evaluate(()=>{const D=SW;D.S.rules.restMode='survival';for(const id of ['rest-one','rest-two']){const c=D.norm(D.mk());c.id=c.name=id;c.locked=true;D.S.chars.push(c);D.ui.id=c.id;D.ui.v='editor';D.ui.tab='camp';D.touch(c);D.act.open(c.id);D.localCampAction(c,{type:'campMake',spec:{type:'camp',name:'Лагерь',permanent:false,night:0,food:0,supplies:'own',sleep:'Укрытие',healing:'',services:''}});D.gameClockLocal(D.get(c.id),{type:'clockInit',day:12,time:'20:30'});}D.act.open('rest-one');D.ui.tab='camp';D.render(true);});
 const value=()=>p.locator('#local-rest-delta').inputValue(),clock=id=>p.evaluate(id=>SW.get(id).gameClock.elapsed,id);
 await p.locator('[data-a="campDuration215"][data-id="30"]').click();assert.equal(await value(),'30');
 // Deliberate competing presentation refresh, not a substitute for the user's click.
 await p.evaluate(()=>SW.render(true));assert.equal(await value(),'30','render must retain selected 30 minute draft');
 await p.locator('[data-a="localRestAdvance"]').click();assert.match(await p.locator('#md').textContent(),/\+30 мин/);assert.equal(await clock('rest-one'),0);
 await p.locator('#md [data-a="mok"]').click();assert.equal(await clock('rest-one'),30);assert.equal(await clock('rest-two'),0);console.log('PASS REST-DRAFT-01 chosen 30 minutes survive refresh and commit that exact interval once');
 await p.locator('#local-rest-delta').fill('17');await p.evaluate(()=>SW.render(true));assert.equal(await value(),'17');
 await p.evaluate(()=>{SW.act.open('rest-two');SW.ui.tab='camp';SW.render(true);});assert.equal(await value(),'480','draft must not leak between characters');
 await p.evaluate(()=>{SW.act.open('rest-one');SW.ui.tab='camp';SW.render(true);});assert.equal(await value(),'17');
 await p.locator('[data-a="localRestAdvance"]').click();assert.match(await p.locator('#md').textContent(),/\+17 мин/);await p.locator('#md [data-a="mclose"]').last().click();assert.equal(await clock('rest-one'),30);console.log('PASS REST-DRAFT-02 manual duration isolated per hero and cancellation leaves time intact');
 await p.evaluate(()=>{const D=SW,r={id:'host-rest',name:'Тестовая',online:false,players:[],npcs:[],rulesData:{rules:D.cp(D.S.rules),states:{},sig:D.rulesSig()},rulesRev:1};D.S.rooms=[r];D.partyInit(r);const host=(type,data)=>D.partyTest.hostCommand(r,'@master',{type,id:'fixture-'+type,expected:r.party.rev,...data});host('campMake',{spec:{type:'camp',name:'Лагерь мастера',permanent:false,night:0,food:0,supplies:'own',sleep:'Укрытие',healing:'',services:''}});host('clockInit',{day:12,time:'20:30'});D.ui.id=null;D.ui.v='list';D.save();D.render();D.act.netroomopen(r.id);});
 await p.locator('.campaign-panel-nav [data-section="camp"]').click();await p.locator('[data-a="campDuration215"][data-id="30"]').click();assert.equal(await p.locator('#gm-clock-delta').inputValue(),'30');
 await p.evaluate(()=>SW.act.campMasterOpen('host-rest',{dataset:{back:'1'}}));assert.equal(await p.locator('#gm-clock-delta').inputValue(),'30');
 await p.locator('[data-a="clockRestAdvance"]').click();assert.match(await p.locator('#md').textContent(),/\+30 мин/);await p.locator('#md [data-a="mok"]').click();assert.equal(await p.evaluate(()=>SW.S.rooms[0].party.clock.elapsed),30);console.log('PASS REST-DRAFT-03 master camp duration survives panel rebuild and advances the same interval');

 }finally{await b.close();server.close();}}
run().catch(e=>{console.error(e);process.exitCode=1;server.close();});
