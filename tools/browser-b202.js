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
 let page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(url);await page.waitForFunction(()=>window.SW&&SW.partyTest);
 let observations=await page.evaluate(()=>{
 let D=SW,c=D.norm(D.mk());c.id='b202';c.name='Проверка расчётов';c.locked=true;c.at.strength=6;D.S.chars=[c];D.ui.id=c.id;D.ui.v='editor';D.ui.tab='cmb';
 const z=id=>D.ZONES.find(x=>x.id===id),out={},eq=(a,b)=>Math.abs(a-b)<1e-8;
 let g={uid:'one',id:'dagger',slot:'',qty:1,ov:{w:7}};c.ge=[g];out.individual=eq(D.dv(c).wt,7)&&eq(D.itemWeight(c,g),7);
 g.qty=3;g.ov.w=1.25;out.stack=eq(D.dv(c).wt,3.75);g.ov.w=0;out.zero=eq(D.dv(c).wt,0);delete g.ov;out.base=eq(D.dv(c).wt,1.5);
 D.S.rules.pockets=9;out.pockets=D.zoneCap(c,z('pocket'))===9;out.belt=D.rigLimits(c).belt===D.zoneCap(c,z('belt'));
 c.ge=[];D.combatBegin(c,true);c.cmb.atks=3;c.cmb.plan.attacks=3;c.cmb.plan.left=3;c.cmb.extraActions=2;const html=D.tabs.cmb.f(c,D.dv(c));out.penalty=D.tnArm(c,c.cmb.arm1)===8&&html.includes('Штраф -4');
 c.cmb.extraActions=0;c.cmb.atks=2;c.cmb.plan.attacks=2;c.cmb.plan.left=1;c.combat.actions=1;out.notDouble=D.tnArm(c,c.cmb.arm1)===6&&D.tabs.cmb.f(c,D.dv(c)).includes('Штраф -2');
 // The actual live normalized hero: nested flat/inline contents, shared and cargo.
 c.combat.active=false;c.cmb.extraActions=0;D.S.rules.setting.carryRules=true;
 let pack={uid:'pack',id:'backpack',slot:'worn',qty:1},trunk={uid:'trunk',id:'trunk',slot:'',car:'pack',qty:1,contents:[{uid:'inner',id:'dagger',qty:2,ov:{w:1}}]},child={uid:'flat',id:'dagger',slot:'',car:'trunk',qty:1,ov:{w:7}};
 c.ge=[pack,trunk,child];out.nestedWeight=eq(D.dv(c).wt,18)&&eq(D.itemWeight(c,pack),18);
 let copy=D.cp(c);copy.ground=[copy.ge.shift()];copy.ground[0].slot='';out.groundNotCarried=eq(D.dv(copy).wt,0)&&eq(D.itemWeight(copy,copy.ground[0]),18);
 // Real operation refuses nesting into itself; old cycle is repaired on load without dropping records.
 let before=JSON.stringify(c.ge);out.selfDenied=!D.oSlot(c,pack.uid,'car:'+pack.uid).ok&&JSON.stringify(c.ge)===before;
 let cycle=D.cp(c);cycle.ge[0].car='trunk';cycle.ge[1].car='pack';cycle.ge[0].slot='';let norm=D.norm(cycle);out.cycleRepair=norm.ge.length===3&&norm.ge[0].uid==='pack'&&norm.ge[1].contents.length===1&&(!norm.ge[0].car||!norm.ge[1].car);
 let dropped={uid:'ground-root',id:'quiver',slot:'',qty:1,landedAt:Date.now(),contents:[{uid:'ammo-child',id:'arrows',qty:1,left:5}],capacity:20,ov:{w:2}};c.ground=[dropped];let fresh=D.norm(c).ground[0];out.groundF5=fresh.uid==='ground-root'&&fresh.contents?.[0].left===5&&fresh.capacity===20&&fresh.ov.w===2;
 // Overflow moves actual record, keeping child UID and instance fields.
 D.S.rules.carrierOv.backpack={capM:0,capL:0,capO:0};
 c.ground=[];D.recheckCarry(c);out.overflowTree=c.ground.some(x=>x.uid==='trunk'&&x.contents?.[0].uid==='inner')&&c.ge.some(x=>x.uid==='flat'&&x.car==='trunk');
 D.S.rules.carrierOv.backpack={capM:1,capL:2,capO:0};
 let medium={uid:'medium',id:'shortSword',slot:'',car:'pack',qty:1},grav={uid:'grav',id:'gravPack',slot:'',qty:1},fromGrav={uid:'fromgrav',id:'shortSword',slot:'',car:'grav',qty:1};
 c.ge=[pack,medium,grav,fromGrav];out.noFalseFree=D.sizeFits(c,D.gd('shortSword'),1,'',fromGrav,true)===0&&D.sizeFits(c,D.gd('shortSword'),1,'',medium,true)===1;
 out.qtyGate=!D.oGeQty(c,medium.uid,1)&&medium.qty===1;
 D.S.rules.setting.carryRules=false;let override={uid:'heavy',id:'dagger',slot:'',car:'grav',qty:2,ov:{w:7}};c.ge=[grav,override];D.S.rules.gravKg=14;out.gravWeight=eq(D.gravUsedKg(c,'grav'),14)&&D.dv(c).wt===0&&!!D.gravWhy(c,'grav',{id:'dagger'},1);
 let ammo={uid:'ammo',id:'arrows',slot:'',qty:2,left:5,ov:{w:4}};out.ammo=eq(D.itemOwnWeight(c,ammo),2);ammo.left=0;out.emptyAmmo=D.itemOwnWeight(c,ammo)===0;
 let r={id:'host202',name:'Тест',players:[],rulesData:{rules:D.cp(D.S.rules),states:{},sig:D.rulesSig()}};D.S.rooms=[r];D.partyInit(r);
 let b=D.partyTest.makeBundle('dagger',2);b.root.ov={w:7};let st=r.party.storages[0];out.sharedFit=D.partyTest.fits(r,r.party,st,b);b.root.qty=3;out.sharedReject=!D.partyTest.fits(r,r.party,st,b);
 b.root.qty=2;out.cargo=eq(D.vehicleCargoUsed(c,{items:[{id:'dagger',qty:2,bundle:b}]}),14);
 // Test plan, free actions and separations (personal roll / target number).
 c.ge=[{uid:'load',id:'dagger',qty:1,slot:'',ov:{w:16}}];D.combatBegin(c,true);c.cmb.atks=1;c.cmb.plan.attacks=1;c.cmb.plan.left=1;c.cmb.extraActions=0;
 c.res.wo=1;c.res.fa=1;c.res.effects=[{id:'quick',powerId:'quickness',remain:2,bonuses:{actFree:1,atk:2}}];c.res.card={j:true};
 c.cmb.arm1.mods={cover:-2};out.freeAndManual=D.actionPenalty(c)===0&&D.tnArm(c,c.cmb.arm1)===5;
 let mods=D.attackPersonalMods(c,'hand1','fighting',true);out.personal=mods.total===-3&&mods.parts.some(x=>x.n==='перегруз');
 c.res.effects=[];c.res.card=null;c.res.wo=0;c.res.fa=0;c.cmb.arm1.mods={};c.ge=[];c.cmb.extraActions=2;c.cmb.atks=3;c.cmb.plan.attacks=3;c.cmb.plan.left=3;D.touch(c);
 D.ui.tab='cmb';D.act.open(c.id);
 return out;
 });
 let fails=0;for(let [n,v] of Object.entries(observations)){console.log((v?'PASS ':'FAIL ')+n);if(v)count++;else fails++;}if(fails)throw Error(fails+' targeted failures');
 for(let width of [320,360,390,430,1280]){
  await page.setViewportSize({width,height:800});await page.evaluate(()=>SW.render(true));await page.waitForTimeout(100);
  check('combat fits '+width,await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await page.evaluate(()=>{SW.ui.tab='bag';SW.render(true);});check('inventory fits '+width,await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await page.evaluate(()=>{SW.ui.tab='cmb';SW.render(true);});
 }
 await page.reload();await page.waitForFunction(()=>window.SW&&SW.partyTest);
 check('F5 retains character and new canonical penalty',await page.evaluate(()=>{let c=SW.get('b202');return !!c&&c.cmb.extraActions===2&&c.cmb.atks===3&&SW.actionPenalty(c)===-4;}));
 // Partial sale of a charge-bearing stack uses the canonical split (units, charges, weight and money).
 await page.evaluate(()=>{let D=SW,c=D.get('b202');c.ge=[{uid:'sale',id:'arrows',qty:2,left:10,slot:'',ov:{w:4}}];c.money=20;c.locked=true;D.ui.tab='bag';D.act.open(c.id);D.act.sell('sale');});
 await page.locator('#sl-q').fill('1');await page.locator('#sl-p').fill('3');
 await page.locator('[data-a="sellok"]').click();
 check('partial sale keeps charge proportion and exact money',await page.evaluate(()=>{let D=SW,c=D.cur(),g=c.ge.find(x=>x.uid==='sale');return c.money===23&&g.qty===1&&g.left===5&&Math.abs(D.itemWeight(c,g)-2)<1e-8;}));
 // Actual network shot dialog with an isolated authoritative snapshot and intercepted wire send.
 await page.evaluate(()=>{
 let D=SW,c=D.get('b202'),api=D.net.online,rule={rules:D.cp(D.S.rules),states:{},sig:D.rulesSig()},r={code:'GUEST202',roomId:'room202',masterDid:'GM202',master:'Мастер',masterBuild:'202',name:'Тест',rulesRev:1,rulesHave:1,rulesData:rule,roster:[]};
 c.rulesSig=rule.sig;D.bindCampaignHero(c,r);Object.assign(api.state,{role:'guest',active:true,code:r.code,masterDid:r.masterDid});
 api.campaigns=()=>[r];api.battleRequest=()=>true;api.battleCanCommand=()=>true;
 window.s202={published:true,battleEpoch:'room202:epoch',round:{number:1,phase:'active',rev:1},canDamage:true,order:[{id:'P',name:c.name,owned:true,kind:'pc',side:'hero',active:true,cardValue:null,turnSerial:1,state:{wo:0,fa:0,sh:false}},{id:'E',name:'Цель',kind:'foe',side:'foe',targetable:true,targetSize:0,targetParry:4,state:{wo:0,fa:0,sh:false}}],allies:[]};
 api.battleView=()=>({fresh:true,data:window.s202});window.cmd202=[];api.battleCommand=v=>{cmd202.push(v);return true;};D.ui.tab='cmb';D.act.open(c.id);
 D.netWeaponTarget(c,{n:'Удар',c:'melee',sk:'fighting',dmg:'Сила'},'',()=>true,'hand1',null,false);
 });
 await page.locator('[data-net-shot="0"]').selectOption('E');
 await page.locator('#net-roll-0').fill('7');await page.locator('#net-hit-0').fill('5');
 await page.locator('[data-a="nettargetapply"]').click();
 check('network command uses the same action penalty',await page.evaluate(()=>cmd202.length===1&&cmd202[0].type==='attackBatch'&&cmd202[0].targets[0].delta===4));
 check('no uncaught browser errors',errors.length===0);console.log(count+' real browser b202 checks passed');
 }finally{if(browser)await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
