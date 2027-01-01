import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createProvisioningWizard,renderProvisioningWizard,parseWizardBudget,WIZARD_KEY} from './provisioning-wizard.mjs';
import {PROVISIONING_FIXTURES as fixtures} from './provisioning-fixtures.mjs';
function f(){
  let time=1000000;const map=new Map([['hero','unchanged'],['sw.fin277.demo.v1:settings','finance-sentinel']]);
  const storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
  const open=()=>createProvisioningWizard(storage,{now:()=>time});
  return {map,open,w:open(),advance:n=>time+=n};
}
const go=(w,scenario='normal')=>{assert(w.next());assert(w.next());assert(w.editScenario(scenario));assert(w.preflight());assert(w.next());};
const confirm=(w,k)=>{assert(w.ask(k));assert(w.confirmAction());};
const start=(w,scenario='normal')=>{go(w,scenario);confirm(w,'approve');assert(w.start());};
const ready=(w,scenario='normal')=>{start(w,scenario);confirm(w,'continue');};
test('exact sanitized server fixture parity, no private IDs',()=>{
  assert.deepEqual(fixtures,JSON.parse(readFileSync(new URL('./provisioning/lifecycle_ui_fixtures.json',import.meta.url))));
  assert.equal(fixtures.preview.productionEnabled,false);assert.equal(fixtures.preview.resources.length,10);
  assert.doesNotMatch(JSON.stringify(fixtures),/fx-res-|fx-journal|fx-account|approval_id|proof/);
});
test('five steps and explicit synthetic marker everywhere',()=>{
  const {w}=f();assert.match(renderProvisioningWizard(w.view()),/Шаг 1 из 5/);assert.match(renderProvisioningWizard(w.view()),/Cloudflare/);
  w.next();assert.match(renderProvisioningWizard(w.view()),/Официальная авторизация/);assert.match(renderProvisioningWizard(w.view()),/не даёт прав управления Cloud/);
  w.next();assert.match(renderProvisioningWizard(w.view()),/50 ₽/);assert(!w.next());w.preflight();w.next();
  assert.match(renderProvisioningWizard(w.view()),/десять синтетических шагов/);assert.match(renderProvisioningWizard(w.view()),/нет данных/);
  confirm(w,'approve');assert.equal(w.view().phase,'approved');assert.match(renderProvisioningWizard(w.view()),/Демонстрационный режим/);
});
test('back/forward preserves draft but changes invalidate preflight',()=>{
  const {w}=f();go(w);assert(w.back());assert(w.editBudget('55,25'));assert.equal(w.view().budget,5525);assert(!w.next());w.preflight();w.next();w.back();w.back();w.next();assert.equal(w.view().budget,5525);
});
test('changed scenario invalidates stored consent and preflight',()=>{
  const {w}=f();go(w);w.ask('approve');w.back();w.editScenario('unknown');assert(!w.confirmAction());assert(!w.next());assert(w.preflight());assert(w.next());
});
test('budget validation and denial, no simulated resources',()=>{
  const {w}=f();for(const s of ['0','2.001','1001','NaN','<script>'])assert.equal(parseWizardBudget(s),null);
  w.next();w.next();w.editBudget('10');assert(!w.preflight());assert.equal(w.view().preflight,'budget_exceeded');assert.equal(w.view().phase,'draft');assert(!w.next());
});
test('permission preflight denial independent from creation',()=>{
  const {w}=f();w.next();w.next();w.editScenario('permission');assert(!w.preflight());assert.equal(w.view().preflight,'permission_missing');assert(!w.ask('approve'));assert(!w.start());
});
test('approval expiry requires new preflight, no automatic start',()=>{
  const {w,advance}=f();go(w);w.ask('approve');advance(120000);assert(!w.confirmAction());assert(!w.start());w.back();w.preflight();w.next();confirm(w,'approve');advance(120000);assert(!w.start());assert.equal(w.view().phase,'draft');
});
test('F5 before start resets consent and preserves safe settings',()=>{
  const {w,open}=f();go(w);confirm(w,'approve');const a=open();assert.equal(a.view().phase,'draft');assert.equal(a.view().step,3);assert.equal(a.view().budget,5000);assert(!a.start());
});
test('happy fixture flow, stop/resume/cleanup explicit',()=>{
  const {w,map}=f();ready(w);assert.deepEqual(w.view().projection,fixtures.cases.ready);confirm(w,'stop');assert.deepEqual(w.view().projection,fixtures.cases.stopped);confirm(w,'resume');assert.deepEqual(w.view().projection,fixtures.cases.resumed);confirm(w,'cleanup');assert.deepEqual(w.view().projection,fixtures.cases.cleaned);
  assert.equal(map.get('hero'),'unchanged');assert.equal(map.get('sw.fin277.demo.v1:settings'),'finance-sentinel');assert.equal([...map.keys()].filter(k=>k===WIZARD_KEY).length,1);
});
test('unknown outcome recovery never advances automatically',()=>{
  const {w,open}=f();start(w,'unknown');assert.equal(w.view().phase,'unknown');assert(!w.ask('continue'));const a=open();assert(a.recover());assert.equal(a.view().phase,'recovered');assert.equal(a.view().projection.resources[0].observation,'owned');assert(!a.start());confirm(a,'continue');assert.equal(a.view().phase,'ready');
});
test('partial F5 offline no change or automatic replay',()=>{
  const {w,open}=f();start(w);w.toggleOffline();const a=open();assert.equal(a.view().phase,'partial');assert.equal(a.view().online,false);assert(!a.ask('continue'));a.toggleOffline();assert.equal(a.view().phase,'partial');confirm(a,'continue');assert.equal(a.view().phase,'ready');
});
test('partial continuation cannot extend original consent',()=>{
  const {w,advance}=f();go(w);confirm(w,'approve');advance(119000);assert(w.start());advance(1000);assert(w.view().expired);assert(!w.ask('continue'));assert(w.cancel());assert.equal(w.view().resources.filter(x=>x.observation==='owned').length,3);confirm(w,'cleanup');assert.equal(w.view().phase,'rolledBack');
});
test('cancel after unknown requires readback then only owned rollback',()=>{
  const {w}=f();start(w,'unknown');assert(!w.cancel());assert(w.recover());assert(w.cancel());assert.equal(w.view().resources.filter(x=>x.observation==='owned').length,1);confirm(w,'cleanup');assert.equal(w.view().phase,'rolledBackRecovered');
});
test('foreign collision cannot proceed or delete or restart active scenario',()=>{
  const {w}=f();start(w,'foreign');assert.equal(w.view().phase,'foreign');assert(!w.ask('continue'));assert(!w.ask('cleanup'));assert(!w.newDraft());
});
test('cleanup unknown requires recovery and fresh explicit consent',()=>{
  const {w,open}=f();ready(w,'cleanupUnknown');confirm(w,'cleanup');assert.equal(w.view().phase,'cleanupUnknown');assert(!w.ask('cleanup'));const a=open();assert(a.recover());assert.equal(a.view().phase,'cleanupRecovered');assert(!a.confirmAction());confirm(a,'cleanup');assert.equal(a.view().phase,'cleaned');
});
test('expired cleanup confirmation remains non-destructive',()=>{
  const {w,advance}=f();ready(w);w.ask('cleanup');advance(120000);assert(!w.confirmAction());assert.equal(w.view().phase,'ready');confirm(w,'cleanup');assert.equal(w.view().phase,'cleaned');
});
test('no arbitrary live inputs, secret fields, network or actual authority',()=>{
  const {w}=f();go(w);const h=renderProvisioningWizard(w.view());assert.doesNotMatch(h,/type="password"|fx-res-|https:\/\/[^"]*workers\.dev/);assert.match(h,/Реальное подключение недоступно/);assert(!w.editScenario('https://actual.example'));
});
test('corrupt storage preserved and second writer fails closed',()=>{
  const {w,open,map}=f();const other=open();w.next();assert.throws(()=>other.next());map.set(WIZARD_KEY,'corrupt');assert.throws(open);assert.equal(map.get(WIZARD_KEY),'corrupt');
});

test('invalid edit invalidates even a previously passing preflight',()=>{const {w}=f();go(w);w.back();assert.equal(w.editBudget('invalid'),false);assert.equal(w.view().preflight,'');assert(!w.next());});
