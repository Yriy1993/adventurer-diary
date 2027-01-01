/* CLOUD-05B · Synthetic local UI only. NO account, endpoint, API or game save.
   Reuses CLOUD-01/05A validators, session and immutable durable outbox. */
import {canonical,copy,makeOperation,receipt,connectionConfig,equalScope,CloudError} from './contract.mjs';
import {measurement,usageSnapshot,assessUsage} from './finance.mjs';
import {CloudSession} from './session.mjs';
import {DurableOutbox} from './outbox.mjs';
import {MockProvider,createTestServer} from './mock-provider.mjs';
import {applyFinancialGuard,recoverPausedReceipts} from './financial-guard.mjs';

export const DEMO_PREFIX='sw.fin276.demo.v1:';
const STATE_KEY=DEMO_PREFIX+'settings', MAX_AGE=300000, RECOVERY_MAX=5, RESERVE_CENTS=20;
const DEFAULT_BUDGET=5000, RECOVERY_CENTS=100;
const SCENARIOS=Object.freeze({
  normal:'Обычные показатели', warn70:'Предупреждение 70% (цель 50 ₽)', warn90:'Предупреждение 90% (цель 50 ₽)',
  forecast:'Прогноз 55 ₽ (выше цели 50 ₽)', limit:'Расход 50 ₽ (лимит при цели 50 ₽)',
  stale:'Устаревшие показатели', unavailable:'Нет данных', lost:'Ответ на операцию потерян'
});
const REASONS={manual:'Мастер остановил демо', limit:'Внутренний лимит демо', metrics_unavailable:'Данные отсутствуют или устарели',
  unknown_commit:'Неизвестен результат операции', storage:'Локальное демо-хранилище недоступно'};
const Q=[['functionCalls','Вызовы функций','call','выз.',1000000,21000],['functionGiBH','Время функций','GiB*h','ГиБ·ч',10,1.25],
  ['ydbRU','Запросы к БД','RU','RU',1000000,140000],['gatewayCalls','Запросы шлюза','request','запр.',100000,12000],
  ['ydbStorageGiBH','Хранение БД','GiB*h','ГиБ·ч',null,4.2]];
const BASE={providerId:'test',accountRef:'finance-demo-account',campaignId:'finance-demo-campaign'};
const MASTER=Object.freeze({...BASE,actorId:'finance-demo-master'}), PLAYER=Object.freeze({...BASE,actorId:'finance-demo-player'});
const config=connectionConfig({providerId:'test',accountRef:BASE.accountRef});
const op=(scope,id,rev)=>makeOperation({scope,baseRevision:rev,epoch:'finance-demo-epoch',kind:'test.increment',payload:{amount:1}},
  {newId:()=>id,now:()=>1});
const known=op(MASTER,'demo-lost-receipt',0), unsent=op(MASTER,'demo-unsent-master',1), playerUnsent=op(PLAYER,'demo-unsent-player',0);
const knownReceipt=receipt({protocol:1,scope:MASTER,operationId:known.id,operationEpoch:known.epoch,status:'applied',
  reason:null,epoch:known.epoch,revision:1},known);
const reasonText=r=>REASONS[r]||'Демо приостановлено';
const int=(x,min,max)=>Number.isSafeInteger(x)&&x>=min&&x<=max;

export function parseBudget(value){
  if(typeof value!=='string'||!/^\d{1,4}(?:[.,]\d{1,2})?$/.test(value.trim()))return null;
  const [whole,fraction='']=value.trim().replace(',','.').split('.');
  const cents=Number(whole)*100+Number(fraction.padEnd(2,'0'));
  return int(cents,200,100000)?cents:null;
}
function month(now){
  const shift=3*3600000,d=new Date(now+shift);
  const a=Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),1)-shift,b=Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,1)-shift;
  return {a,b};
}
function initial(now){return {v:1,budget:DEFAULT_BUDGET,scenario:'normal',updatedAt:now,paused:false,reason:'',
  fence:0,recoveryUsed:0,unknownStarted:false,lastNow:now};}
function decode(raw){
  const s=JSON.parse(raw);
  if(!s||Object.keys(s).sort().join(',')!==Object.keys(initial(0)).sort().join(',')||s.v!==1||
    !int(s.budget,200,100000)||!Object.hasOwn(SCENARIOS,s.scenario)||!int(s.updatedAt,0,Number.MAX_SAFE_INTEGER)||
    !int(s.lastNow,0,Number.MAX_SAFE_INTEGER)||typeof s.paused!=='boolean'||(s.paused?!Object.hasOwn(REASONS,s.reason):s.reason!=='')||
    !int(s.fence,0,Number.MAX_SAFE_INTEGER-1)||!int(s.recoveryUsed,0,RECOVERY_MAX)||typeof s.unknownStarted!=='boolean')
    throw new CloudError('storage','invalid demo state; preserved');
  return s;
}
function fixtureSnapshot(state,now){
  // Storage period and snapshot asOf are simulation data only, not billing data.
  const {a,b}=month(state.updatedAt);
  const asOf=state.scenario==='stale'?Math.max(0,state.updatedAt-MAX_AGE-1000):state.updatedAt;
  const unknown=state.scenario==='unavailable';
  const m=(n,q='actual')=>unknown?measurement(null,'unavailable'):measurement(n,q,asOf);
  let gross=12.35,pay=0,forecast=22;
  if(state.scenario==='warn70'){gross=35;pay=30;forecast=35;}
  if(state.scenario==='warn90'){gross=45;pay=40;forecast=45;}
  if(state.scenario==='forecast')forecast=55;
  if(state.scenario==='limit'){gross=50;pay=47;forecast=55;}
  return {...usageSnapshot({providerId:'test',accountRef:BASE.accountRef,scope:'account',currency:'RUB',updatedAt:asOf,
    billingPeriodStart:a,billingPeriodEnd:b,quotas:Q.map(([id,,unit,,free,consumed])=>({id,unit,periodStart:a,periodEnd:b,
      consumed:m(consumed),freeLimit:unknown?measurement(null,'unavailable'):measurement(free===null?(b-a)/3600000:free,'actual',asOf)})),
    charges:m(gross),discounts:m(gross-pay-(pay===0?10:2)),grantsApplied:m(pay===0?10:2),grantRemaining:m(990),
    payable:m(pay),forecast:m(forecast,'estimate')}),timezone:'UTC+03:00'};
}
// Guard logic is reused for freshness/scope/critical quality and recovery;
// fixture-only budget condition illustrates 05A projected admission rejection.
// In production an authenticated SERVER decision is required.
export function createFinancialDemo(storage,{now=Date.now}={}){
  if(!storage||typeof storage.getItem!=='function'||typeof storage.setItem!=='function')throw new CloudError('storage','demo storage unavailable');
  const first=storage.getItem(STATE_KEY);
  let state=first===null?initial(now()):decode(first), raw=first, busy=false, notice='', broken=false;
  const namespaced={getItem:k=>storage.getItem(DEMO_PREFIX+k),setItem:(k,v)=>storage.setItem(DEMO_PREFIX+k,v)};
  const masterQueue=new DurableOutbox(namespaced,MASTER,{limit:8}),playerQueue=new DurableOutbox(namespaced,PLAYER,{limit:8});
  // Fixed fixture receipt, not a resubmission or actual server-side operation.
  const server=createTestServer([{...MASTER,role:'master'},{...PLAYER,role:'player'}],{newEpoch:()=>known.epoch});
  server.campaigns.set(canonical([BASE.accountRef,BASE.campaignId]),{epoch:known.epoch,revision:1,counter:1,events:[
    {cursor:1,epoch:known.epoch,revision:1,type:'test.increment',counter:1}
  ],receipts:new Map([[canonical([MASTER.actorId,known.id]),{request:canonical(known),receipt:knownReceipt}]])});
  const provider=new MockProvider(server,{now});
  provider.submit=async()=>{throw new CloudError('forbidden','finance demo never submits');};
  const session=new CloudSession(provider,masterQueue,config,MASTER);
  if(first===null){
    if(!playerQueue.all().length)playerQueue.enqueue(playerUnsent);
    save();
  }
  if(state.unknownStarted&&!masterQueue.all().some(r=>r.op.id===known.id))throw new CloudError('storage','missing demo outbox; preserved');
  if(masterQueue.all().some(r=>r.op.id===known.id)){
    if(!state.unknownStarted){state.unknownStarted=true;save();}
    if(masterQueue.pending().some(r=>r.op.id===known.id))latch('unknown_commit');
  }
  if(state.paused)session.setPaused(true);
  function save(){
    const next=JSON.stringify(state);
    try{
      if(storage.getItem(STATE_KEY)!==raw)throw new CloudError('conflict','demo writer changed');
      storage.setItem(STATE_KEY,next);raw=next;
    }catch{broken=true;state.paused=true;state.reason='storage';session.setPaused(true);throw new CloudError('storage','demo storage unavailable');}
  }
  function latch(reason){
    if(!state.paused||state.reason!==reason){state.paused=true;state.reason=reason;state.fence++;session.setPaused(true);save();}
    else if(!session.paused)session.setPaused(true);
  }
  function outstanding(){return state.unknownStarted&&masterQueue.pending().some(r=>r.op.id===known.id);}
  function simulatedReason(snapshot,ts){
    if(ts<state.lastNow)return 'metrics_unavailable';
    // Ask existing 05A bridge to assess unpaused candidate, not auto-resume.
    const assessment=applyFinancialGuard(session,{paused:false,fence:state.fence,snapshot},{now:ts,maxAgeMs:MAX_AGE});
    if(assessment.reason)return 'metrics_unavailable';
    if(outstanding())return 'unknown_commit';
    const used=Math.ceil(Math.max(snapshot.charges.value,snapshot.payable.value)*100);
    // Explicit hypothetical reserved cost; actual data in this fixture are synthetic.
    const reserved=2*RESERVE_CENTS;
    if(used+reserved+RESERVE_CENTS>state.budget-RECOVERY_CENTS)return 'limit';
    return '';
  }
  function evaluate(){
    if(broken)throw new CloudError('storage','demo storage unavailable');
    const ts=now(), snapshot=fixtureSnapshot(state,ts), critical=simulatedReason(snapshot,ts);
    if(critical&&!state.paused)latch(critical);
    if(ts>=state.lastNow&&ts!==state.lastNow){state.lastNow=ts;save();}
    if(state.paused&&!session.paused&&!busy)session.setPaused(true);
    return {snapshot,critical,ts};
  }
  function queueView(q){return {pending:q.pending().length,receipts:q.all().length-q.pending().length};}
  function view(role){
    const {snapshot,critical,ts}=evaluate();
    const publicStatus={paused:state.paused,reason:state.paused?reasonText(state.reason):'Демо готово',
      queue:queueView(role==='master'?masterQueue:playerQueue),notice:role==='master'?notice:''};
    if(role!=='master')return publicStatus; // no finance fields in player projection
    const a=assessUsage(snapshot,{currency:'RUB',amount:state.budget/100},{now:ts,maxAgeMs:MAX_AGE});
    const gross=snapshot.charges.value;
    const ratio=gross===null?null:(Math.max(gross,snapshot.payable.value)+.4)/(state.budget/100-1)*100;
    const l=ratio===null?0:ratio>=100?100:ratio>=90?90:ratio>=70?70:0;
    const warnings=a.warnings.map(x=>({...x})); // presentation only; never use legacy shouldPause for forecast
    if(l)warnings.push({kind:'guard',level:l,quality:'estimate'});
    return {...publicStatus,snapshot,critical:critical?reasonText(critical):'',canResume:state.paused&&!critical&&!busy,
      fence:state.fence,scenario:state.scenario,budget:state.budget/100,daily:Math.min(10,state.budget/100),reserve:.2,
      recoveryBudget:1,recoveryUsed:state.recoveryUsed,recoveryLeft:RECOVERY_MAX-state.recoveryUsed,
      estimateReserved:.4,stale:a.stale,warningLevels:warnings,busy,unknown:outstanding(),asOf:snapshot.updatedAt};
  }
  function checkMaster(role){if(role!=='master'||busy||broken)throw new CloudError('forbidden','master demo only');}
  function scenario(role,name){
    checkMaster(role);if(!Object.hasOwn(SCENARIOS,name))throw new CloudError('invalid','scenario');
    if(name==='lost'){
      if(!masterQueue.all().some(r=>r.op.id===known.id))masterQueue.enqueue(known);
      if(!masterQueue.all().some(r=>r.op.id===unsent.id))masterQueue.enqueue(unsent);
      state.unknownStarted=true;
    }
    state.scenario=name;state.updatedAt=now();notice='Синтетические показатели обновлены. Пауза не снимается автоматически.';save();
    evaluate();return view(role);
  }
  function budget(role,value){
    checkMaster(role);const n=parseBudget(value);
    if(n===null){notice='Введите сумму от 2 до 1 000 ₽ (до двух знаков после запятой).';return false;}
    state.budget=n;notice='Ориентир изменён только для демо. Для реального guard нужно отдельное подтверждение.';save();evaluate();return true;
  }
  function pause(role){checkMaster(role);latch('manual');notice='Демо приостановлено. Очередь сохранена.';}
  async function recover(role){
    checkMaster(role);evaluate();
    if(!state.paused||state.recoveryUsed>=RECOVERY_MAX)throw new CloudError('quota','recovery unavailable');
    busy=true;
    try{
      // Count before each local receipt read; preserve allowance on failure or F5.
      await provider.connect(config,MASTER);
      const result=await recoverPausedReceipts(session,async(scope,operation)=>{
        if(!equalScope(scope,MASTER)||state.recoveryUsed>=RECOVERY_MAX)throw new CloudError('quota','recovery limit');
        state.recoveryUsed++;save();return provider.getReceipt(scope,operation);
      },{limit:RECOVERY_MAX-state.recoveryUsed});
      notice='Проверено '+result.checked+', подтверждено '+result.acknowledged+'. Осталось в очереди '+result.remaining+'. Ничего не отправлено.';
      return result;
    }finally{busy=false;}
  }
  async function resume(role,expectedFence,confirmed){
    checkMaster(role);const {critical}=evaluate();
    if(confirmed!==true||!state.paused||expectedFence!==state.fence||critical){notice='Возобновление недоступно: нужна явная проверка условий и подтверждение.';return false;}
    busy=true;
    try{
      session.setPaused(false);
      if(!await session.connect()){session.setPaused(true);notice='Демо не смогло восстановить состояние.';return false;}
      const finalReason=simulatedReason(fixtureSnapshot(state,now()),now());
      if(finalReason||session.paused||expectedFence!==state.fence){latch(finalReason||'manual');notice='Условия изменились. Возобновление отменено.';return false;}
      // No flush or submit, even when local mock connect succeeds.
      state.paused=false;state.reason='';state.fence++;save();notice='Демо возобновлено вручную. Очередь не отправлена.';return true;
    }catch{session.setPaused(true);state.paused=true;state.reason='storage';throw new CloudError('storage','demo resume failed');}
    finally{busy=false;}
  }
  return Object.freeze({view,scenario,budget,pause,recover,resume});
}

const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=v=>typeof v==='number'&&Number.isFinite(v)?v.toLocaleString('ru-RU',{maximumFractionDigits:6}):'Нет данных';
const money=v=>v===null||v===undefined?'Нет данных':num(v)+' ₽ · демо';
const quality=q=>q==='actual'?'Факт (демо)':q==='estimate'?'Оценка (демо)':'Нет данных';
const date=t=>Number.isSafeInteger(t)?new Date(t+3*3600000).toISOString().slice(0,16).replace('T',' ')+ ' МСК':'Нет данных';
const val=m=>money(m?.value)+' <small>'+esc(quality(m?.quality))+'</small>';
const btn=(a,t,disabled=false,primary=false)=>'<button type="button" class="btn '+(primary?'bg':'bo')+' sm" data-fin276="'+a+'"'+(disabled?' disabled':'')+'>'+esc(t)+'</button>';
const row=(k,v)=>'<div class="fin276-row"><span>'+esc(k)+'</span><span>'+v+'</span></div>';
const notice='<p class="sub fin276-disclaimer"><b>Демо — не подключено к реальному аккаунту.</b> Все суммы, действия и очереди вымышлены.</p>';
const warningLabel=k=>({guard:'Внутренний резерв', 'budget-payable':'К оплате', 'budget-forecast':'Прогноз'})[k]||Q.find(x=>x[0]===k)?.[1]||'Квота';

export function renderFinancialDemo(v,role,{open=false,confirm=false}={}){
  if(role!=='master')return '<section class="cloud266-card fin276-player"><h4>Статус облачного демо</h4><p class="sub">Демо — реальная синхронизация не подключена.</p><p role="status">'+esc(v.reason)+'</p><p>Моя демо-очередь: '+v.queue.pending+' ожидают, '+v.queue.receipts+' подтверждено.</p></section>';
  const s=v.snapshot;
  let h='<section class="cloud266-card fin276"><h4>Квоты и расходы</h4>'+notice+
    '<p role="status" class="fin276-status'+(v.paused?' fin276-paused':'')+'"><b>'+esc(v.reason)+'</b>'+(v.critical&&v.critical!==v.reason?' · '+esc(v.critical):'')+'</p>'+
    '<div class="fin276-summary">'+row('К оплате',val(s.payable))+row('Ориентир / месяц',esc(money(v.budget)))+
    row('Прогноз',val(s.forecast))+row('Актуальность',esc(date(s.updatedAt))+(v.stale?' <small>Устарело</small>':''))+'</div>';
  if(v.warningLevels.length)h+='<div class="fin276-alert" role="status">'+v.warningLevels.map(w=>'<span>'+esc(warningLabel(w.kind))+' '+w.level+'% · '+esc(quality(w.quality))+'</span>').join('')+'</div>';
  h+='<details class="fin276-detail"'+(open?' open':'')+'><summary>Подробности и управление демо</summary>'+
    '<div class="fin276-body"><p class="sub">Провайдер: локальная модель Yandex Cloud; аккаунт: finance-demo-account (вымышленный), период '+esc(date(s.billingPeriodStart))+' — '+esc(date(s.billingPeriodEnd))+' · UTC+03:00.</p>'+
    '<div class="fin276-metrics">'+row('Начисления до скидок',val(s.charges))+row('Скидки',val(s.discounts))+row('Грант применён',val(s.grantsApplied))+row('Остаток гранта',val(s.grantRemaining))+'</div>'+
    '<h5>Бесплатные квоты · демо</h5><div class="fin276-quotas">'+s.quotas.map(q=>{
      const item=Q.find(x=>x[0]===q.id);return row(item[1],esc(num(q.consumed.value))+' / '+esc(num(q.freeLimit.value))+' '+esc(item[3])+' <small>'+esc(quality(q.consumed.quality))+' / '+esc(quality(q.freeLimit.quality))+'</small>');
    }).join('')+'</div><h5>Локальная защита · демо</h5>'+
    row('Дневной ориентир',esc(money(v.daily)))+row('Резерв на операцию',esc(money(v.reserve)))+
    row('Оценка локального резерва',esc(money(v.estimateReserved)))+row('Резерв сверки квитанций',esc(money(v.recoveryBudget)))+
    row('Проверок квитанций осталось',v.recoveryLeft+' из 5 · демо')+
    row('Очередь мастера',v.queue.pending+' ожидают / '+v.queue.receipts+' подтверждено · демо')+
    row('Поколение защиты (fence)',String(v.fence))+
    '<p class="sub">Ориентир не является жёстким пределом начислений. Прогноз только предупреждает. Реальные квоты, расходы и настройки не изменяются.</p>'+
    '<label class="fin276-label" for="finance-budget276">Месячный ориентир, ₽ (только демо)</label><div class="fin276-input"><input id="finance-budget276" type="text" inputmode="decimal" maxlength="7" value="'+esc(String(v.budget))+'" autocomplete="off">'+btn('budget','Сохранить · демо',v.busy)+'</div>'+
    '<label class="fin276-label" for="finance-scenario276">Сценарий демо</label><select id="finance-scenario276"'+(v.busy?' disabled':'')+'>'+Object.entries(SCENARIOS).map(([k,t])=>'<option value="'+k+'"'+(v.scenario===k?' selected':'')+'>'+esc(t)+'</option>').join('')+'</select>'+btn('refresh','Обновить показатели · демо',v.busy)+
    '<div class="fin276-actions">'+btn('pause','Приостановить облако · демо',v.paused||v.busy)+btn('recover','Проверить квитанции · демо',!v.paused||!v.recoveryLeft||!v.queue.pending||v.busy)+btn('resume','Возобновить · демо',!v.canResume,true)+'</div>'+
    (confirm?'<div class="fin276-confirm" role="group" aria-label="Подтверждение возобновления"><p>Возобновить только локальное демо? Проверка актуальности и неизвестной операции повторится. Очередь не будет отправлена автоматически.</p><div class="fin276-actions">'+btn('confirm','Подтвердить · демо',v.busy||!v.canResume,true)+btn('cancel','Отмена',v.busy)+'</div></div>':'')+
    (v.notice?'<p role="status" class="sub fin276-message">'+esc(v.notice)+'</p>':'')+'</div></details></section>';
  return h;
}

let browserDemo;
export function mountFinancialDemo(el,role,isActive,{storage,now=Date.now}={}){
  if(!el||!['master','player'].includes(role)||typeof isActive!=='function'||!isActive())return;
  let open=false,confirmFence=null,timer=null;
  try{
    if(!browserDemo)browserDemo=createFinancialDemo(storage||globalThis.sessionStorage,{now});
    const demo=browserDemo;
    function render(){
      if(timer!==null){clearTimeout(timer);timer=null;}
      if(!isActive())return;
      const prev=el.querySelector('details');if(prev)open=prev.hasAttribute("open");
      const v=demo.view(role);
      el.innerHTML=renderFinancialDemo(v,role,{open,confirm:confirmFence!==null});
      // One local UI expiry timer only. No polling, network or automatic resume.
      if(role==='master'&&!v.stale&&v.asOf+MAX_AGE>=now())timer=setTimeout(()=>{if(isActive())render();},Math.max(1,v.asOf+MAX_AGE-now()+1));
    }
    async function handle(action){
      if(role!=='master'||!isActive())return;
      try{
        if(action==='budget'){demo.budget(role,el.querySelector('#finance-budget276').value);confirmFence=null;}
        if(action==='pause'){demo.pause(role);confirmFence=null;}
        if(action==='refresh'){demo.scenario(role,demo.view(role).scenario);confirmFence=null;}
        if(action==='recover'){confirmFence=null;const pending=demo.recover(role);render();await pending;}
        if(action==='resume'){const v=demo.view(role);if(v.canResume)confirmFence=v.fence;}
        if(action==='confirm'&&confirmFence!==null){const f=confirmFence;confirmFence=null;const pending=demo.resume(role,f,true);render();await pending;}
        if(action==='cancel')confirmFence=null;
        render();
      }catch{if(isActive())el.innerHTML='<p class="sub">Демо приостановлено: не удалось подтвердить локальное состояние. Очередь не отправлена.</p>';}
    }
    const click=e=>{const b=e.target.closest?.('[data-fin276]');if(!b||b.disabled||!el.contains(b))return;void handle(b.dataset.fin276);};
    const change=e=>{if(role==='master'&&isActive()&&e.target.id==='finance-scenario276'){
      try{confirmFence=null;demo.scenario(role,e.target.value);render();}catch{el.innerHTML='<p class="sub">Демо недоступно: состояние не изменено.</p>';}
    }};
    el.addEventListener('click',click);el.addEventListener('change',change);
    const dispose=()=>{if(timer!==null)clearTimeout(timer);timer=null;el.removeEventListener('click',click);el.removeEventListener('change',change);};
    render();
    return dispose;
  }catch{el.innerHTML='<p class="sub">Демо — не подключено к реальному аккаунту. Локальное хранилище демо недоступно; сохранения не затронуты.</p>';}
}
