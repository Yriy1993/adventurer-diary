'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),types={'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.svg':'image/svg+xml'};
const server=http.createServer((req,res)=>{const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404);res.end();return;}res.setHeader('content-type',types[path.extname(f)]||'application/octet-stream');fs.createReadStream(f).pipe(res);});
let n=0;function check(msg,v){assert.ok(v,msg);console.log('PASS '+msg);n++;}
(async()=>{let b;try{await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});await ctx.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(base+'/index.html');await p.waitForFunction(()=>window.SW&&SW.partyTest);
await p.evaluate(()=>{let D=SW,c=D.norm(D.mk());c.id='ui216';c.name='Герой';c.locked=true;c.ge=[{uid:'pistol',id:'laserPistol',slot:'hand1',qty:1,mag:20,magMax:20},{uid:'dagger',id:'dagger',slot:'hand2',qty:1}];c.vehicles=[{uid:'cargo1',vid:'truck',name:'Длинное название личного грузового транспорта',ov:{load:0.1},items:[{id:'dagger',qty:2}],tag:'own'},{uid:'cargo2',vid:'cart',name:'Пустая повозка',items:[],tag:'own'}];D.S.chars=[c];D.ui.id=c.id;D.ui.v='editor';D.ui.tab='cmb';D.touch(c);D.act.open(c.id);});
await p.locator('[data-a="handLayout215"][data-id="side"]').click();check('two whole-width parameter blocks',await p.locator('.hand-params216').count()===2);
for(const width of [320,360,390,430,1280]){await p.setViewportSize({width,height:844});check('hand geometry '+width,await p.locator('.hand-params216').evaluateAll(a=>a.every(e=>{let r=e.getBoundingClientRect(),t=e.querySelector('b').getBoundingClientRect();return t.width>=r.width-2&&r.left>=-1&&r.right<=innerWidth+1&&document.documentElement.scrollWidth<=innerWidth+1;})));}
const hands=p.locator('[data-layout-id="combat-hands"]');
const lower=p.locator('.combat-lower230');
const [handsBox,lowerBox]=await Promise.all([hands.boundingBox(),lower.boundingBox()]);
check('desktop hand block spans the full combat width',Math.abs(handsBox.width-lowerBox.width)<2);
check('shoot and strike controls retained',await p.locator('[data-a="shoot"]').count()>0&&await p.locator('[data-a="strike"]').count()>0);
await p.locator('[data-a="handLayout215"][data-id="stack"]').click();check('stack mode still available',await p.locator('.hand-layout-stack').count()===1);
await p.evaluate(()=>{SW.ui.tab='veh';SW.render(true);});check('personal vehicle tiles compact and overflow visible',await p.locator('.personal-vehicles216 .party-store-card215').count()===2&&await p.locator('.personal-vehicles216 .over').count()===1&&await p.locator('[data-a="vehout"]').count()===0);
for(const width of [320,360,390,430,1280]){await p.setViewportSize({width,height:844});check('vehicle grid geometry '+width,await p.locator('.personal-vehicles216').evaluate(e=>e.scrollWidth<=e.clientWidth+1&&document.documentElement.scrollWidth<=innerWidth+1));}
await p.locator('[data-a="personalVehicleOpen216"]').first().click();check('selected cargo and actions',await p.locator('[data-a="vehout"]').count()===1&&await p.locator('[data-a="vehedit"]').count()===1);
await p.locator('[data-personal-cargo-search216]').fill('zzzz');check('cargo search hides nonmatching row',await p.locator('.personal-cargo-row216').first().isHidden());await p.locator('[data-personal-cargo-search216]').fill('');check('clear search restores row',await p.locator('.personal-cargo-row216').first().isVisible());
await p.locator('[data-a="personalVehicleBack216"]').click();await p.locator('[data-a="personalVehicleOpen216"]').last().click();check('empty cargo preserved',await p.locator('text=Отсек пуст.').count()>0);
await p.locator('[data-a="personalVehicleBack216"]').click();
await p.evaluate(()=>{
  const c=SW.cur(),v=c.vehicles[0];
  v.items=Array.from({length:13},(_,i)=>({uid:'cargo-ui-'+i,id:'rations',qty:i+1}));
  SW.touch(c);
});
await p.locator('[data-a="personalVehicleOpen216"][data-id="cargo1"]').click();
const title=p.locator('.personal-vehicle-focus230 h4');
check('vehicle type has its own line below the title',await title.locator('small').evaluate(el=>getComputedStyle(el).display==='block'));
const cargo=p.locator('.personal-cargo230'),summary=cargo.locator('summary');
check('loaded cargo lists 13 rows',await cargo.locator('.personal-cargo-row216').count()===13);
const captureDir=process.env.SW_VISUAL_SCREENSHOTS;
if(captureDir)fs.mkdirSync(captureDir,{recursive:true});
for(const width of [320,360,390,430,1280]){
  await p.setViewportSize({width,height:844});
  check('loaded cargo geometry '+width,await p.locator('.personal-cargo230,.personal-vehicle-focus230,.personal-cargo-row216').evaluateAll(a=>a.every(e=>e.scrollWidth<=e.clientWidth+1&&e.getBoundingClientRect().right<=innerWidth+1)));
  if(captureDir)await p.screenshot({path:path.join(captureDir,'b230-cargo-'+width+'.png'),fullPage:true});
}
await summary.click();
check('cargo collapses without losing any row',await cargo.locator('.personal-cargo-row216').first().isHidden()&&await cargo.locator('.personal-cargo-row216').count()===13);
await p.locator('[data-a="personalVehicleBack216"]').click();
await p.locator('[data-a="personalVehicleOpen216"][data-id="cargo1"]').click();
check('same cargo retains its folded state',await cargo.locator('.personal-cargo-row216').first().isHidden());
await summary.click();
check('open cargo restores access to the first row',await cargo.locator('[data-a="vehout"]').first().isEnabled());
await p.evaluate(()=>{let c=SW.cur();SW.localCampAction(c,{type:'campMake',spec:{type:'camp',name:'Тест',permanent:false,night:0,food:0,supplies:'own',sleep:'Укрытие',healing:'',services:''}});SW.gameClockLocal(c,{type:'clockInit',day:1,time:'08:00'});SW.ui.tab='camp';SW.render(true);});
await p.locator('[data-a="campDuration215"][data-id="20"]').click();check('camp 20-minute preset fills only',await p.locator('#local-rest-delta').inputValue()==='20'&&await p.evaluate(()=>SW.cur().gameClock.elapsed===0));
await p.locator('#local-rest-delta').fill('37');check('manual duration clears preset selection',await p.locator('[data-duration-target="local-rest-delta"] [aria-pressed="true"]').count()===0);
await p.locator('.camp-clock-details215>summary').click();await p.locator('[data-a="clockPreset216"][data-id="1440"]').click();check('full day updates hours and draft but not clock',await p.locator('[data-clock-draft="hours"]').inputValue()==='24'&&await p.locator('#local-clock-delta').inputValue()==='1440'&&await p.evaluate(()=>SW.cur().gameClock.elapsed===0));
await p.locator('[data-a="clockPreset216"][data-id="20"]').click();await p.locator('[data-a="clockAdvanceAsk"][data-id=""]').click();check('confirmation before advance',await p.evaluate(()=>SW.cur().gameClock.elapsed===0));await p.locator('#md [data-a="mok"]').click();check('confirmed advances exactly once',await p.evaluate(()=>SW.cur().gameClock.elapsed===20));
const desktop=await b.newContext({viewport:{width:1280,height:900},storageState:await ctx.storageState(),serviceWorkers:'block'});
await desktop.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
const desk=await desktop.newPage();
desk.on('pageerror',e=>errors.push(e.message));
await desk.goto(base+'/index.html');
await desk.waitForFunction(()=>window.SW?.get?.('ui216'));
await desk.evaluate(()=>SW.act.open('ui216'));
await desk.locator('[data-a="tab"][data-t="cmb"]').first().click();
await desk.locator('[data-a="handLayout215"][data-id="side"]').click();
const [deskHands,deskLower]=await Promise.all([
  desk.locator('[data-layout-id="combat-hands"]').boundingBox(),desk.locator('.combat-lower230').boundingBox()
]);
check('desktop context keeps both hand panels across the view',Math.abs(deskHands.width-deskLower.width)<2);
if(captureDir)await desk.screenshot({path:path.join(captureDir,'b230-combat-desktop.png'),fullPage:true});
await desk.locator('[data-a="tab"][data-t="veh"]').first().click();
await desk.locator('[data-a="personalVehicleOpen216"][data-id="cargo1"]').click();
const deskCargo=desk.locator('.personal-cargo230');
if(await deskCargo.getAttribute('open')===null)await deskCargo.locator('summary').click();
check('desktop context keeps 13 accessible cargo rows',await deskCargo.locator('[data-a="vehout"]:visible:enabled').count()===13);
if(captureDir)await desk.screenshot({path:path.join(captureDir,'b230-cargo-desktop.png'),fullPage:true});
await desktop.close();
check('no JS errors',errors.length===0);console.log(n+' browser UI checks passed');
}finally{if(b)await b.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
