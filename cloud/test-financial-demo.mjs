import test from 'node:test';
import assert from 'node:assert/strict';
import {createFinancialDemo,renderFinancialDemo,parseBudget,parseReserve,parseThresholds,DEMO_PREFIX} from './financial-demo.mjs';
function fixture(){
  let now=Date.parse('2027-01-02T10:00:00Z');
  const map=new Map([['realGameSave','untouched'],['room-credential','not-a-demo-credential']]);
  const storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
  const open=()=>createFinancialDemo(storage,{now:()=>now});return {map,storage,open,advance:n=>now+=n,demo:open()};
}
test('normal demo shows synthetic zero payable and separate forecast and charges',()=>{
  const {demo}=fixture(),v=demo.view('master');
  assert.equal(v.projection.providerBilled.money.payable.value,'0');assert.equal(v.projection.providerBilled.money.payable.quality,'actual');
  assert.equal(v.projection.providerBilled.money.forecast.quality,'unavailable');assert.equal(v.budget,50);assert.equal(v.paused,false);
  assert.equal(Object.keys(v.projection.providerBilled.matchedBilled).length,5);const html=renderFinancialDemo(v,'master');
  assert.match(html,/Демо — не подключено к реальному аккаунту/);assert.match(html,/0 ₽ · демо/);
  assert.match(html,/Квоты и расходы/);assert.doesNotMatch(html,/<details[^>]* open/);
});
test('player projection has no account financial data, no controls, own queue only',()=>{
  const {demo}=fixture(),p=demo.view('player');
  assert.deepEqual(Object.keys(p).sort(),['notice','paused','queue','reason']);
  assert.equal(p.queue.pending,1);const h=renderFinancialDemo(p,'player');
  for(const s of ['К оплате','Квоты и расходы','Ориентир','finance-demo-account','data-fin276','₽'])assert.ok(!h.includes(s));
  assert.throws(()=>demo.scenario('player','unavailable'));assert.throws(()=>demo.pause('player'));assert.throws(()=>demo.budget('player','5'));
});
test('70/90 estimates warn without automatic stop; actual budget cap latches',()=>{
  const {demo}=fixture();
  for(const [scenario,level] of [['warn70',70],['warn90',90]]){
    const v=demo.scenario('master',scenario);assert.ok(v.warningLevels.some(w=>w.level===level));assert.equal(v.paused,false);
  }
  assert.equal(demo.scenario('master','limit').paused,true);
  assert.equal(demo.scenario('master','normal').paused,true);
});
test('unavailable separate from zero, stale automatically stops; no auto resume',async()=>{
  const {demo}=fixture();
  const v=demo.scenario('master','unavailable');assert.equal(v.projection.providerBilled.money.payable.value,null);
  assert.equal(v.paused,true);assert.match(renderFinancialDemo(v,'master',{open:true}),/Нет данных/);
  assert.equal(await demo.resume('master',v.fence,true),false);
  assert.equal(demo.scenario('master','stale').stale,true);
  const a=demo.scenario('master','normal');assert.equal(a.paused,true);assert.equal(a.canResume,true);
  assert.equal(await demo.resume('master',a.fence,false),false);assert.equal(await demo.resume('master',a.fence-1,true),false);
  assert.equal(await demo.resume('master',a.fence,true),true);assert.equal(demo.view('master').paused,false);
});
test('stale on clock expiry and backwards skew cannot resume without valid fresh metrics',async()=>{
  const {demo,advance}=fixture();advance(300001);const v=demo.view('master');
  assert.equal(v.paused,true);assert.equal(v.stale,true);assert.equal(await demo.resume('master',v.fence,true),false);
  const a=demo.scenario('master','normal');assert.equal(a.canResume,true);
  advance(-1000);assert.equal(demo.view('master').canResume,false);
});
test('budget validation and persistence; low valid budget stops demo without touching real data',async()=>{
  const {demo,open,map}=fixture();
  for(const x of ['','0','-1','1.99','1e9','NaN','50.001','1001','<script>'])assert.equal(parseBudget(x),null);
  assert.equal(parseBudget('50,25'),5025);assert.equal(demo.budget('master','-1'),false);
  assert.equal(demo.view('master').budget,50);assert.equal(demo.budget('master','2'),true);
  assert.equal(demo.view('master').paused,true);const restarted=open();assert.equal(restarted.view('master').budget,2);
  assert.equal(restarted.view('master').paused,true);
  assert.equal(restarted.budget('master','50,25'),true);assert.equal(restarted.view('master').paused,true);
  assert.equal(map.get('realGameSave'),'untouched');assert.equal(map.get('room-credential'),'not-a-demo-credential');
  assert.ok([...map.keys()].filter(k=>!['realGameSave','room-credential'].includes(k)).every(k=>k.startsWith(DEMO_PREFIX)));
});
test('lost response blocks resume until exact receipt; unsent operation remains across F5',async()=>{
  const {demo,open}=fixture(),v=demo.scenario('master','lost');
  assert.equal(v.paused,true);assert.equal(v.unknown,true);assert.equal(v.queue.pending,2);
  assert.equal(await demo.resume('master',v.fence,true),false);
  const a=open();assert.equal(a.view('master').queue.pending,2);
  const res=await a.recover('master');assert.equal(res.acknowledged,1);assert.equal(res.remaining,1);
  assert.equal(a.view('master').unknown,false);const b=open(),bv=b.view('master');
  assert.equal(bv.queue.pending,1);assert.equal(bv.queue.receipts,1);assert.equal(bv.paused,true);
  assert.equal(await b.resume('master',bv.fence,true),true);
  assert.equal(b.view('master').queue.pending,1);assert.equal(b.view('player').queue.pending,1);
});
test('bounded recovery persists attempts and never consumes an absent receipt',async()=>{
  const {demo,open}=fixture();demo.scenario('master','lost');await demo.recover('master');
  const a=open();for(let i=0;i<3;i++)await a.recover('master');
  assert.equal(a.view('master').recoveryLeft,0);assert.equal(a.view('master').queue.pending,1);
  await assert.rejects(a.recover('master'));assert.equal(open().view('master').queue.pending,1);
});
test('corrupt demo state fails closed without deleting data',()=>{
  const {map,open}=fixture();const key=DEMO_PREFIX+'settings';map.set(key,'broken');
  assert.throws(open);assert.equal(map.get(key),'broken');
});
test('storage collision on second writer is fail closed',()=>{
  const {demo,open}=fixture();const another=open();demo.pause('master');assert.throws(()=>another.budget('master','55'));
  assert.equal(open().view('master').paused,true);
});

import {FINANCIAL_FIXTURES} from './financial-fixtures.mjs';
import {readFileSync} from 'node:fs';
test('exact static 05F contract, separate source clocks and unknown quota',()=>{
  assert.deepEqual(FINANCIAL_FIXTURES,JSON.parse(readFileSync(new URL('./yandex/financial_ui_fixtures.json',import.meta.url))));
  const {demo,advance}=fixture(),v=demo.view('master'),h=renderFinancialDemo(v,'master',{open:true});
  assert.equal(v.projection.providerBilled.watermark,null);
  assert.equal(v.projection.providerBilled.matchedBilled.ydbRU.value,null);
  assert.equal(v.projection.exactCombinedTotal.value,null);
  assert.match(h,/ГиБ·месяц/);assert.match(h,/12,35 ₽/);assert.match(h,/Остатки квот не рассчитаны/);
  advance(1000);assert.deepEqual(demo.view('master').projection,v.projection);
  const a=demo.scenario('master','forecast');assert.equal(a.paused,false);assert.equal(a.projection.providerBilled.money.forecast.value,null);
});
test('local reserve and thresholds validate and persist without changing fixture',()=>{
  const {demo,open}=fixture(),v=demo.view('master');
  for(const s of ['0','0.19','1.01','NaN','0.201'])assert.equal(parseReserve(s),null);
  assert.equal(parseReserve('0,35'),35);
  for(const [a,b] of [['0','90'],['90','70'],['70','70'],['99','100'],['1.5','90']])assert.equal(parseThresholds(a,b),null);
  assert.equal(demo.reserve('master','0,35'),true);assert.equal(demo.thresholds('master','20','85'),true);
  assert.equal(open().view('master').reserve,.35);assert.deepEqual(open().view('master').thresholds,[20,85,100]);
  assert.deepEqual(open().view('master').projection,v.projection);
  assert.throws(()=>demo.reserve('player','0.5'));assert.throws(()=>demo.thresholds('player','20','80'));
});
test('external exposure and permanent stop remain fail closed through F5',async()=>{
  const {demo,open}=fixture();assert.equal(demo.scenario('master','external').paused,true);
  const p=demo.scenario('master','permanent');assert.equal(p.recoveryLeft,0);
  const a=open();a.scenario('master','normal');assert.equal(a.view('master').canResume,false);
  assert.equal(await a.resume('master',a.view('master').fence,true),false);
  assert.equal(a.view('player').reason,'Демо приостановлено');
});
test('legacy demo namespace and real saves are preserved',()=>{
  const {map,open}=fixture();map.set('sw.fin276.demo.v1:settings','legacy');
  open().view('master');assert.equal(map.get('sw.fin276.demo.v1:settings'),'legacy');
});
