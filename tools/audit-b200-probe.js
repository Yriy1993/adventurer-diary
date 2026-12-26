'use strict';
// Diagnostic observations, not assertions that known defects must remain.
// AUDIT_ROOT points to an unmodified b200 checkout (or omit to inspect current app).
// Real Chromium, local HTTP, synthetic hero; all external requests blocked.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(process.env.AUDIT_ROOT||path.join(__dirname,'..')),types={'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.svg':'image/svg+xml'};
const server=http.createServer((req,res)=>{let file=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');fs.createReadStream(file).pipe(res);});
(async()=>{let browser;
 try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port+'/index.html';
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 let p=await browser.newPage();await p.route('**/*',r=>r.request().url().startsWith(url.split('/index.html')[0])?r.continue():r.abort());await p.goto(url);await p.waitForFunction(()=>window.SW&&SW.partyTest);
 console.log(JSON.stringify(await p.evaluate(()=>{
 let D=SW,c=D.norm(D.mk());c.id='probe';c.locked=true;c.at.strength=6;D.S.chars=[c];D.ui.id=c.id;D.ui.v='editor';D.ui.tab='cmb';
 const zones=()=>Object.fromEntries(D.ZONES.map(z=>[z.id,{cap:D.zoneCap(c,z),count:D.zoneCount(c,z.id)}]));
 let results={build:SW_BUILD,base:{d:D.dv(c).lim,rig:D.rigLimits(c),zones:zones()}};
 D.S.rules.pockets=9;results.base.overridePockets={pocketCount:D.pocketCount(),cap:zones().pocket.cap};
 D.S.rules.setting.carryRules=true;results.exp={rig:D.rigLimits(c),zones:zones()};D.S.rules.sp.carryRules={pockets:11,mult:3};results.exp.override={pocketCount:D.pocketCount(),cap:zones().pocket.cap,lim:D.dv(c).lim};
 D.S.rules.setting.carryRules=false;c.ge=[{uid:'d',id:'dagger',slot:'',qty:1,ov:{w:7}}];results.weight={catalog:D.gd('dagger').w,itemOf:D.itemOf(c,c.ge[0]).w,carried:D.dv(c).wt};
 c.ge=[];D.combatBegin(c,true);c.cmb.atks=1;c.cmb.plan.attacks=1;c.cmb.plan.left=1;c.cmb.extraActions=2;let d=D.dv(c);results.penalty={tn:D.tnArm(c,c.cmb.arm1),top:D.tabs.cmb.f(c,d).match(/Штраф -?\d+/)?.[0]};
 c.ground=[{uid:'recent',id:'dagger',qty:1,landedAt:Date.now()-19*60000},{uid:'old',id:'dagger',qty:1,landedAt:Date.now()-21*60000}];results.groundAfterNormalize=D.norm(c).ground.map(g=>g.uid);
 return results;
 }),null,2));
 }finally{if(browser)await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
