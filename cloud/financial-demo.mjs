/* CLOUD-05G · static 05F gateway projections, local demo only. NO real authority,
   account, endpoint, API or game save. Existing session and receipt-only outbox. */
import {canonical,copy,makeOperation,receipt,connectionConfig,equalScope,CloudError} from './contract.mjs';
import {FINANCIAL_FIXTURES} from './financial-fixtures.mjs';
import {CloudSession} from './session.mjs';
import {DurableOutbox} from './outbox.mjs';
import {MockProvider,createTestServer} from './mock-provider.mjs';
import {recoverPausedReceipts} from './financial-guard.mjs';

export const DEMO_PREFIX='sw.fin277.demo.v1:';
const STATE_KEY=DEMO_PREFIX+'settings', RECOVERY_MAX=5;
const DEFAULT_BUDGET=5000, DEFAULT_RESERVE=20, RECOVERY_CENTS=100;
const SCENARIOS=Object.freeze({
  normal:'Обычные показатели (биллинг запаздывает)', warn70:'Предупреждение 70% (цель 50 ₽)', warn90:'Предупреждение 90% (цель 50 ₽)',
  forecast:'Прогноз недоступен', limit:'Расход 50 ₽ (лимит при цели 50 ₽)',
  stale:'Устаревший оперативный учёт', unavailable:'Нет подтверждённых данных', external:'Внешние расходы превысили резерв',
  lost:'Ответ на операцию потерян', permanent:'Необратимый стоп (только демо)'
});
const REASONS={manual:'Мастер остановил демо', limit:'Внутренний лимит демо', monthly_limit:'Лимит месячного резерва',
  metrics_unavailable:'Данные отсутствуют или устарели', local_counters_stale:'Данные отсутствуют или устарели: оперативный учёт',
  baseline_period_unknown:'Данные отсутствуют или устарели: нет доказанной границы бюджета',
  bound_expired:'Срок подтверждённого ограничения истёк', external_bound_exceeded:'Внешние расходы превысили границу',
  uncovered_limit:'Лимит неподтверждённых резервов', unknown_commit:'Неизвестен результат операции',
  unresolved_operation:'Неизвестен результат операции', emergency_stop:'Независимый необратимый стоп демо',
  storage:'Локальное демо-хранилище недоступно'};
const Q=[['functionCalls','Вызовы функций','выз.'],['functionGiBH','Время функций','ГиБ·ч'],
  ['ydbRU','Запросы к БД','RU'],['gatewayCalls','Запросы шлюза','запр.'],['ydbStorageGiBH','Хранение БД','ГиБ·ч']];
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
export function parseReserve(value){
  if(typeof value!=='string'||!/^\d(?:[.,]\d{1,2})?$/.test(value.trim()))return null;
  const [whole,fraction='']=value.trim().replace(',','.').split('.');
  const cents=Number(whole)*100+Number(fraction.padEnd(2,'0'));
  return int(cents,20,RECOVERY_CENTS)?cents:null;
}
export function parseThresholds(warn1,warn2){
  if(![warn1,warn2].every(v=>typeof v==='string'&&/^\d{1,2}$/.test(v.trim())))return null;
  const a=Number(warn1),b=Number(warn2);
  return int(a,1,98)&&int(b,a+1,99)?[a,b,100]:null;
}
function initial(now){return {v:2,budget:DEFAULT_BUDGET,reserve:DEFAULT_RESERVE,warn1:70,warn2:90,
  scenario:'normal',updatedAt:now,paused:false,reason:'',permanentStop:false,
  fence:0,recoveryUsed:0,unknownStarted:false,lastNow:now};}
function decode(raw){
  const s=JSON.parse(raw);
  if(!s||Object.keys(s).sort().join(',')!==Object.keys(initial(0)).sort().join(',')||s.v!==2||
    !int(s.budget,200,100000)||!int(s.reserve,20,RECOVERY_CENTS)||!int(s.warn1,1,98)||!int(s.warn2,s.warn1+1,99)||
    !Object.hasOwn(SCENARIOS,s.scenario)||!int(s.updatedAt,0,Number.MAX_SAFE_INTEGER)||
    !int(s.lastNow,0,Number.MAX_SAFE_INTEGER)||typeof s.paused!=='boolean'||(s.paused?!Object.hasOwn(REASONS,s.reason):s.reason!=='')||
    typeof s.permanentStop!=='boolean'||(s.permanentStop&&!s.paused)||
    !int(s.fence,0,Number.MAX_SAFE_INTEGER-1)||!int(s.recoveryUsed,0,RECOVERY_MAX)||typeof s.unknownStarted!=='boolean')
    throw new CloudError('storage','invalid demo state; preserved');
  return s;
}
function fixtureSnapshot(name){
  const f=FINANCIAL_FIXTURES.cases[name];
  if(!f||f.gm.contractVersion!==1||f.gm.kind!=='gm-financial'||f.gm.mode!=='synthetic-fixture'||
      f.gm.view.productionEnabled!==false||f.player.kind!=='player-status')throw new CloudError('invalid','fixture contract');
  return f;
}
// Static 05F GM/server projections, no second ledger or actual authority.
// Presentation-only scenario/budget gates; real server decisions not simulated as facts.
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
  function sample(){
    return fixtureSnapshot(state.scenario==='lost'&&state.unknownStarted&&!outstanding()?'recovered':state.scenario);
  }
  function timing(f,ts){
    const v=f.gm.view,elapsed=Math.max(0,ts-state.updatedAt);
    const virtualNow=f.clockMs+elapsed;
    const stale=!Number.isSafeInteger(v.localAsOf)||virtualNow-v.localAsOf>v.freshnessSeconds*1000||!v.localCounters.fresh;
    return {virtualNow,stale,expiry:Number.isSafeInteger(v.localAsOf)?state.updatedAt+v.freshnessSeconds*1000-(f.clockMs-v.localAsOf):null};
  }
  function simulatedReason(f,ts){
    const v=f.gm.view,t=timing(f,ts);
    if(state.permanentStop||v.permanentStop)return 'emergency_stop';
    if(ts<state.lastNow)return 'metrics_unavailable';
    if(outstanding())return 'unknown_commit';
    if(v.critical)return Object.hasOwn(REASONS,v.critical)?v.critical:'metrics_unavailable';
    if(t.stale)return 'local_counters_stale';
    if(v.resumeProblem)return Object.hasOwn(REASONS,v.resumeProblem)?v.resumeProblem:'metrics_unavailable';
    // Compare hypothetical next reserve against a static *server estimate*.
    // No new holds, no re-estimation of already admitted ledger rows, no costs.
    const upper=v.conservativeGrossUpper.valueMicro, next=state.reserve*10000, cap=state.budget*10000-v.recoveryReserveMicro;
    if(!int(upper,0,Number.MAX_SAFE_INTEGER))return 'metrics_unavailable';
    if(upper+next>cap)return 'limit';
    const u=v.ledger.uncovered.valueMicro, ext=v.externalUpper.valueMicro, prior=v.priorExternalCarry.valueMicro;
    if(![u,ext,prior].every(x=>int(x,0,Number.MAX_SAFE_INTEGER)))return 'metrics_unavailable';
    if(u+ext+prior+next>v.uncoveredCapMicro)return 'uncovered_limit';
    return '';
  }
  function evaluate(){
    if(broken)throw new CloudError('storage','demo storage unavailable');
    const ts=now(), f=sample(),critical=simulatedReason(f,ts);
    if(critical&&(!state.paused||critical==='emergency_stop'&&state.reason!==critical))latch(critical);
    if(ts>=state.lastNow&&ts!==state.lastNow){state.lastNow=ts;save();}
    if(state.paused&&!session.paused&&!busy)session.setPaused(true);
    return {f,critical,ts,...timing(f,ts)};
  }
  function queueView(q){return {pending:q.pending().length,receipts:q.all().length-q.pending().length};}
  function recoveryLeft(f){return state.permanentStop?0:Math.min(RECOVERY_MAX-state.recoveryUsed,f.gm.view.recoveryRemaining);}
  function view(role){
    const {f,critical,ts,stale,virtualNow,expiry}=evaluate();
    const publicStatus={paused:state.paused,reason:state.paused?(role==='master'?reasonText(state.reason):'Демо приостановлено'):'Демо готово',
      queue:queueView(role==='master'?masterQueue:playerQueue),notice:role==='master'?notice:''};
    if(role!=='master')return publicStatus; // safe own queue/status only
    const v=f.gm.view,levels=[state.warn1,state.warn2,100],warnings=[];
    function warn(kind,n,limit){
      if(!int(n,0,Number.MAX_SAFE_INTEGER)||!int(limit,1,Number.MAX_SAFE_INTEGER))return;
      const level=[...levels].reverse().find(x=>n*100>=limit*x);
      if(level)warnings.push({kind,level,quality:'estimate'});
    }
    const upper=v.conservativeGrossUpper.valueMicro;
    warn('normal_month',upper,state.budget*10000-v.recoveryReserveMicro);
    const nums=[v.ledger.uncovered.valueMicro,v.externalUpper.valueMicro,v.priorExternalCarry.valueMicro];
    if(nums.every(x=>int(x,0,Number.MAX_SAFE_INTEGER)))warn('uncovered_exposure',nums[0]+nums[1]+nums[2],v.uncoveredCapMicro);
    return {...publicStatus,projection:copy(v),contractVersion:1,critical:critical?reasonText(critical):'',canResume:state.paused&&!critical&&!busy,
      fence:state.fence,scenario:state.scenario,budget:state.budget/100,daily:v.dayMicro/1000000,reserve:state.reserve/100,
      thresholds:levels,recoveryBudget:v.recoveryReserveMicro/1000000,recoveryUsed:state.recoveryUsed,recoveryLeft:recoveryLeft(f),
      stale,warningLevels:warnings,busy,unknown:outstanding(),virtualNow,localExpiry:expiry,permanentStop:state.permanentStop};
  }
  function checkMaster(role){if(role!=='master'||busy||broken)throw new CloudError('forbidden','master demo only');}
  function scenario(role,name){
    checkMaster(role);if(!Object.hasOwn(SCENARIOS,name))throw new CloudError('invalid','scenario');
    if(name==='lost'){
      if(!masterQueue.all().some(r=>r.op.id===known.id))masterQueue.enqueue(known);
      if(!masterQueue.all().some(r=>r.op.id===unsent.id))masterQueue.enqueue(unsent);
      state.unknownStarted=true;
    }
    if(name==='permanent'){state.permanentStop=true;state.paused=true;state.reason='emergency_stop';state.fence++;session.setPaused(true);}
    state.scenario=name;state.updatedAt=now();notice='Выбран статический снимок 05F. Пауза не снимается автоматически.';save();
    evaluate();return view(role);
  }
  function budget(role,value){
    checkMaster(role);const n=parseBudget(value);
    if(n===null){notice='Введите сумму от 2 до 1 000 ₽ (до двух знаков после запятой).';return false;}
    state.budget=n;notice='Ориентир изменён только для демо. Для реального guard нужно отдельное подтверждение.';save();evaluate();return true;
  }
  function reserve(role,value){
    checkMaster(role);const n=parseReserve(value);
    if(n===null){notice='Введите резерв от 0,20 до 1 ₽ (до двух знаков).';return false;}
    state.reserve=n;notice='Изменён только гипотетический следующий резерв демо.';save();evaluate();return true;
  }
  function thresholds(role,a,b){
    checkMaster(role);const n=parseThresholds(a,b);
    if(n===null){notice='Введите возрастающие целые пороги 1–99%, последний фиксирован: 100%.';return false;}
    [state.warn1,state.warn2]=n;notice='Пороги предупреждений изменены только в демо.';save();evaluate();return true;
  }
  function pause(role){checkMaster(role);if(!state.permanentStop)latch('manual');notice='Демо приостановлено. Очередь сохранена.';}
  async function recover(role){
    checkMaster(role);const {f}=evaluate(),limit=recoveryLeft(f);
    if(!state.paused||limit<=0)throw new CloudError('quota','recovery unavailable');
    busy=true;
    try{
      // Count before each local receipt read; preserve allowance on failure or F5.
      await provider.connect(config,MASTER);
      const result=await recoverPausedReceipts(session,async(scope,operation)=>{
        if(!equalScope(scope,MASTER)||state.recoveryUsed>=RECOVERY_MAX)throw new CloudError('quota','recovery limit');
        state.recoveryUsed++;save();return provider.getReceipt(scope,operation);
      },{limit});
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
      const finalReason=simulatedReason(sample(),now());
      if(finalReason||session.paused||expectedFence!==state.fence){latch(finalReason||'manual');notice='Условия изменились. Возобновление отменено.';return false;}
      // No flush or submit, even when local mock connect succeeds.
      state.paused=false;state.reason='';state.fence++;save();notice='Демо возобновлено вручную. Очередь не отправлена.';return true;
    }catch{session.setPaused(true);state.paused=true;state.reason='storage';throw new CloudError('storage','demo resume failed');}
    finally{busy=false;}
  }
  return Object.freeze({view,scenario,budget,reserve,thresholds,pause,recover,resume});
}

const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=v=>typeof v==='string'&&/^-?\d+(?:\.\d+)?$/.test(v)?v.replace('.',','):typeof v==='number'&&Number.isFinite(v)?v.toLocaleString('ru-RU',{maximumFractionDigits:6}):'Нет данных';
const money=v=>v===null||v===undefined?'Нет данных':num(v)+' ₽ · демо';
const quality=q=>q==='actual'?'Факт (демо)':q==='estimate'?'Оценка (демо)':'Нет данных';
const date=t=>Number.isSafeInteger(t)?new Date(t+3*3600000).toISOString().slice(0,19).replace('T',' ')+ ' МСК':'Нет данных';
const val=m=>esc(money(m?.value))+' <small>'+esc(quality(m?.quality))+'</small>';
const micro=m=>val({value:m?.valueMicro==null?null:m.valueMicro/1000000,quality:m?.quality});
const btn=(a,t,disabled=false,primary=false)=>'<button type="button" class="btn '+(primary?'bg':'bo')+' sm" data-fin276="'+a+'"'+(disabled?' disabled':'')+'>'+esc(t)+'</button>';
const row=(k,v)=>'<div class="fin276-row"><span>'+esc(k)+'</span><span>'+v+'</span></div>';
const notice='<p class="sub fin276-disclaimer"><b>Демо — не подключено к реальному аккаунту.</b> Все суммы, действия и очереди вымышлены. Реальная эксплуатация отключена.</p>';
const warningLabel=k=>({normal_month:'Внутренний месячный резерв',uncovered_exposure:'Неподтверждённые резервы'})[k]||'Оценка';
const input=(id,value,mode='decimal')=>'<input id="'+id+'" type="text" inputmode="'+mode+'" maxlength="7" value="'+esc(String(value))+'" autocomplete="off">';
export function renderFinancialDemo(v,role,{open=false,confirm=false}={}){
  if(role!=='master')return '<section class="cloud266-card fin276-player"><h4>Статус облачного демо</h4><p class="sub">Демо — реальная синхронизация не подключена.</p><p role="status">'+esc(v.reason)+'</p><p>Моя демо-очередь: '+v.queue.pending+' ожидают, '+v.queue.receipts+' подтверждено.</p></section>';
  const s=v.projection,b=s.providerBilled, c=b.coverage, m=b.money, l=s.ledger;
  let h='<section class="cloud266-card fin276"><h4>Квоты и расходы</h4>'+notice+
    '<p role="status" class="fin276-status'+(v.paused?' fin276-paused':'')+'"><b>'+esc(v.reason)+'</b>'+(v.critical&&v.critical!==v.reason?' · '+esc(v.critical):'')+'</p>'+
    '<div class="fin276-summary">'+row('К оплате (предварительно)',val(m.payable))+row('Ориентир / месяц',esc(money(v.budget)))+
    row('Прогноз',val(m.forecast))+row('Оперативный учёт',esc(date(s.localAsOf))+(v.stale?' <small>Устарело</small>':''))+'</div>';
  if(v.warningLevels.length)h+='<div class="fin276-alert" role="status">'+v.warningLevels.map(w=>'<span>'+esc(warningLabel(w.kind))+' '+w.level+'% · '+esc(quality(w.quality))+'</span>').join('')+'</div>';
  h+='<details class="fin276-detail"'+(open?' open':'')+'><summary>Подробности и управление демо</summary><div class="fin276-body">'+
    '<h5>Предварительный биллинг · вымышленный аккаунт</h5>'+
    '<p class="sub">Область: весь платёжный аккаунт, не кампания. Выборка '+esc(c?.start??'Нет данных')+' — '+esc(c?.endInclusive??'Нет данных')+' (UTC); группировка DAY '+esc(b.dailyGrouping?.account??'Нет данных')+'.</p>'+
    row('Получено: аккаунт',esc(date(b.fetchAt?.account)))+row('Получено: SKU',esc(date(b.fetchAt?.sku)))+
    row('Подтверждённая граница биллинга',esc(date(b.watermark)))+
    '<div class="fin276-metrics">'+row('Начисления до скидок',val(m.charges))+row('Скидки',val(m.discounts))+row('Грант применён',val(m.grantsApplied))+row('Остаток гранта',val(m.grantRemaining))+'</div>'+
    '<h5>Бесплатные квоты · справочные значения</h5><p class="sub">Совпавшие оплачиваемые SKU, не полный расход аккаунта. Остатки квот не рассчитаны.</p><div class="fin276-quotas">'+Q.map(([id,label,display])=>{
      const q=b.matchedBilled[id],ref=s.quotaReference[id];
      return row(label,esc(num(q?.value))+' '+esc(display)+' <small>'+esc(quality(q?.quality))+'</small><br>Справочно: '+esc(num(ref?.value))+' '+esc(ref?.unit==='GiB-month'?'ГиБ·месяц':display));
    }).join('')+'</div><h5>Локальная защита · демо</h5>'+
    row('Синтетическая исходная граница',esc(date(s.baseline?.authoritativeCutoff)))+row('Исходные начисления',val(s.baseline?{value:s.baseline.gross,quality:s.baseline.quality}:null))+
    row('Оперативные счётчики (наблюдение)',esc(num(s.localCounters.normal))+' / сверка '+esc(num(s.localCounters.recovery)))+
    row('Контрольная точка счётчиков',esc(num(s.localCounters.checkpointNormal))+' / сверка '+esc(num(s.localCounters.checkpointRecovery)))+
    row('Непокрытый резерв',micro(l.uncovered))+row('Покрыто / в обработке',esc(num(l.coveredCount))+' / '+esc(num(l.inflight)))+
    row('Внешний расход (наблюдение)',val(s.externalObserved))+row('Внешний резерв',micro(s.externalUpper))+
    row('Неконтролируемый внешний риск','Не доказан в production')+row('Перенос внешнего резерва',micro(s.priorExternalCarry))+row('Консервативная верхняя оценка',micro(s.conservativeGrossUpper))+
    row('Точный общий итог',val(s.exactCombinedTotal))+row('Дневной ориентир',esc(money(v.daily)))+
    row('Резерв на следующую операцию',esc(money(v.reserve)))+row('Резерв сверки квитанций',esc(money(v.recoveryBudget)))+
    row('Проверок квитанций осталось',v.recoveryLeft+' из 5 · демо')+
    row('Очередь мастера',v.queue.pending+' ожидают / '+v.queue.receipts+' подтверждено · демо')+
    row('Поколение защиты (fence)',String(v.fence))+
    '<p class="sub">Ориентир не является жёстким пределом начислений. Биллинг запаздывает; оценка не суммируется с ним как факт. Реальные квоты, расходы и настройки не изменяются.</p>'+
    '<label class="fin276-label" for="finance-budget276">Месячный ориентир, ₽ (только демо)</label><div class="fin276-input">'+input('finance-budget276',v.budget)+btn('budget','Сохранить · демо',v.busy)+'</div>'+
    '<label class="fin276-label" for="finance-reserve277">Резерв на операцию, ₽ (только демо)</label><div class="fin276-input">'+input('finance-reserve277',v.reserve)+btn('reserve','Сохранить резерв',v.busy)+'</div>'+
    '<label class="fin276-label" for="finance-warn1277">Пороги предупреждений, % (только демо)</label><div class="fin276-input fin277-thresholds">'+input('finance-warn1277',v.thresholds[0],'numeric')+input('finance-warn2277',v.thresholds[1],'numeric')+'<span>100%</span>'+btn('thresholds','Сохранить пороги',v.busy)+'</div>'+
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
      if(role==='master'&&!v.stale&&Number.isSafeInteger(v.localExpiry)&&v.localExpiry>=now())timer=setTimeout(()=>{if(isActive())render();},Math.max(1,v.localExpiry-now()+1));
    }
    async function handle(action){
      if(role!=='master'||!isActive())return;
      try{
        if(action==='budget'){demo.budget(role,el.querySelector('#finance-budget276').value);confirmFence=null;}
        if(action==='reserve'){demo.reserve(role,el.querySelector('#finance-reserve277').value);confirmFence=null;}
        if(action==='thresholds'){demo.thresholds(role,el.querySelector('#finance-warn1277').value,el.querySelector('#finance-warn2277').value);confirmFence=null;}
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
