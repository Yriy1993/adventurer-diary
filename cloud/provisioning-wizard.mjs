/* b278 — local only. Static sanitized 06C projections; no network, Python or provider.
   All actions are explicit navigation between synthetic snapshots, never real writes. */
import {PROVISIONING_FIXTURES as fixtures} from './provisioning-fixtures.mjs';
export const WIZARD_KEY='sw.provision278.demo.v1:settings';
const PREVIEW=fixtures.preview,CASES=fixtures.cases,TTL=120000;
const scenarios={normal:'Обычный сценарий',unknown:'Потерянный ответ при создании',stale:'Истёкшее согласие',permission:'Отказ прав',budget:'Недостаточный бюджет',foreign:'Чужой ресурс',cleanupUnknown:'Потерянный ответ при удалении'};
const labels={'runtime-sa':'Сервисный аккаунт приложения','gateway-sa':'Сервисный аккаунт шлюза',database:'База YDB Serverless','secret-ref':'Ссылка на хранилище секрета (метаданные)','runtime-db-grant':'Право приложения на БД','runtime-secret-grant':'Право чтения секрета',schema:'Схема базы',function:'Приватная функция','gateway-invoker-grant':'Право шлюза вызвать функцию',gateway:'HTTPS-шлюз (JWT)'};
const quotaLabels={service_accounts:'Сервисные аккаунты',database:'База данных',secret_ref:'Метаданные секрета',function:'Функция',gateway:'Шлюз',grants:'Назначения прав',schema:'Схема'};
const reasons={observation_unknown:'Результат операции неизвестен. Сначала сверка.',approval_expired:'Срок подтверждения истёк. Никаких новых действий.',permission_missing:'Не хватает разрешений или квот.',budget_exceeded:'Оценка превышает демонстрационный бюджет.',ownership_conflict:'Обнаружен чужой или неоднозначный ресурс. Не трогаем его.',cleanup_reapproval:'Нужно новое согласие на оставшиеся ресурсы.',offline:'Демо-связь прервана. Никаких действий.',cancelled:'Создание отменено.'};
const titles={draft:'Черновик',approved:'Согласие получено',partial:'Частично выполнено',ready:'Готово (только демо)',resumed:'Возобновлено (только демо)',stopped:'Остановлено (только демо)',unknown:'Результат неизвестен',recovered:'Квитанция сверена',stale:'Согласие истекло',foreign:'Конфликт владения',cancelled:'Отменено',cancelledRecovered:'Отменено',rolledBack:'Частичный откат завершён',rolledBackRecovered:'Частичный откат завершён',cleanupUnknown:'Удаление: неизвестный результат',cleanupRecovered:'Сверка удаления завершена',cleaned:'Демо-ресурсы удалены'};
const terminal=new Set(['cleaned','rolledBack','rolledBackRecovered','stale']);
const setOf=new Set(['draft',...Object.keys(CASES)]);
const initial=()=>({version:1,step:1,budget:5000,scenario:'normal',checked:null,preflight:'',phase:'draft',started:null,rev:0,online:true,blocked:''});
const integer=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const time=n=>n===null||integer(n,0,Number.MAX_SAFE_INTEGER);
const clone=x=>JSON.parse(JSON.stringify(x));
export function parseWizardBudget(v){if(typeof v!=='string'||!/^\d{1,4}(?:[.,]\d{1,2})?$/.test(v.trim()))return null;const [w,f='']=v.trim().replace(',','.').split('.');const n=Number(w)*100+Number(f.padEnd(2,'0'));return integer(n,200,100000)?n:null;}
function decode(raw){
  const s=JSON.parse(raw);
  if(!s||Object.keys(s).sort().join(',')!==Object.keys(initial()).sort().join(',')||s.version!==1||!integer(s.step,1,5)||!integer(s.budget,200,100000)||!Object.hasOwn(scenarios,s.scenario)||!time(s.checked)||!time(s.started)||!integer(s.rev,0,Number.MAX_SAFE_INTEGER-1)||typeof s.online!=='boolean'||!setOf.has(s.phase)||!['','pass','permission_missing','budget_exceeded'].includes(s.preflight)||!['','approval_expired'].includes(s.blocked))throw Error('invalid wizard storage');
  if(s.phase==='draft'&&(s.step>4||s.started!==null)||s.phase!=='draft'&&s.step!==5||s.phase==='approved'&&s.started!==null||!['draft','approved'].includes(s.phase)&&s.started===null||s.preflight==='pass'&&s.checked===null)throw Error('invalid wizard state');
  return s;
}
export function createProvisioningWizard(storage,{now=Date.now}={}){
  if(!storage||typeof storage.getItem!=='function'||typeof storage.setItem!=='function')throw Error('storage');
  let raw=storage.getItem(WIZARD_KEY),s=raw===null?initial():decode(raw),notice='',consent=null,confirm=null,broken=false;
  function save(){
    try{if(storage.getItem(WIZARD_KEY)!==raw)throw Error('conflict');const next=JSON.stringify(s);storage.setItem(WIZARD_KEY,next);raw=next;}
    catch{broken=true;consent=null;confirm=null;throw Error('wizard storage unavailable');}
  }
  if(raw===null)save();
  // Never restore permission to start an operation after F5/remount.
  if(s.phase==='approved'){s.phase='draft';s.step=3;s.checked=null;s.preflight='';s.rev++;notice='После открытия нужна новая проверка и согласие.';save();}
  function clock(){const n=now();if(!integer(n,0,Number.MAX_SAFE_INTEGER))throw Error('clock');return n;}
  function fresh(){const n=clock();return s.checked!==null&&n>=s.checked&&n-s.checked<TTL;}
  function forwardFresh(){const n=clock();return s.started!==null&&n>=s.started&&n-s.started<TTL;}
  function isDraft(){return s.phase==='draft';}
  function planKey(){return JSON.stringify([1,s.rev,s.budget,s.scenario,s.checked,PREVIEW.region,PREVIEW.resources.map(r=>r.key)]);}
  function changed(){s.rev++;s.checked=null;s.preflight='';consent=null;confirm=null;save();}
  function result(phase,message){s.phase=phase;s.step=5;s.rev++;consent=null;confirm=null;notice=message||'';save();}
  function view(){
    if(broken)throw Error('storage');
    const projection=s.phase==='draft'?null:clone(CASES[s.phase]);
    const expired=['partial','recovered','unknown'].includes(s.phase)&&!forwardFresh();
    const reason=expired?'approval_expired':s.blocked||projection?.reason||'';
    const selected=projection?.resources||PREVIEW.resources.map(x=>({key:x.key,state:'pending',observation:'not_started'}));
    return {...clone(s),preview:clone(PREVIEW),projection,resources:selected,notice,confirm:confirm?clone(confirm):null,reason,expired,
      preflightFresh:fresh(),canApprove:isDraft()&&s.step===4&&s.online&&s.preflight==='pass'&&fresh(),
      canStart:s.phase==='approved'&&s.online&&fresh()&&consent===planKey(),
      canContinue:['partial','recovered'].includes(s.phase)&&s.online&&!expired,
      canCancel:['partial','recovered','unknown'].includes(s.phase),
      canRecover:['unknown','cleanupUnknown'].includes(s.phase)&&s.online,
      canStop:['ready','resumed'].includes(s.phase)&&s.online,
      canResume:s.phase==='stopped'&&s.online,
      canCleanup:['ready','resumed','stopped','cleanupRecovered','cancelled','cancelledRecovered'].includes(s.phase)&&s.online};
  }
  function message(t){notice=t;return false;}
  function editBudget(v){if(!isDraft())return false;const n=parseWizardBudget(v);if(n===null){changed();return message('Введите сумму от 2 до 1 000 ₽, до двух знаков после запятой.');}if(s.budget!==n){s.budget=n;changed();}return true;}
  function editScenario(v){if(!isDraft()||!Object.hasOwn(scenarios,v))return false;if(s.scenario!==v){s.scenario=v;changed();}return true;}
  function back(){if(!isDraft()||s.step===1)return false;s.step--;confirm=null;consent=null;save();return true;}
  function next(){if(!isDraft()||s.step>=4)return false;if(s.step===3&&(s.preflight!=='pass'||!fresh()))return message('Сначала пройдите проверку демо-параметров.');s.step++;save();return true;}
  function preflight(){
    if(!isDraft()||s.step!==3||!s.online)return message('Демо-связь недоступна.');
    s.checked=clock();s.preflight=s.scenario==='permission'?'permission_missing':s.scenario==='budget'||s.budget*10000<PREVIEW.projectedMicro+PREVIEW.otherMicro+PREVIEW.recoveryMicro?'budget_exceeded':'pass';
    s.rev++;confirm=null;consent=null;notice=s.preflight==='pass'?'Демо-проверка пройдена. Реальные права и расходы не проверялись.':reasons[s.preflight];save();return s.preflight==='pass';
  }
  function ask(kind){
    const v=view(),allowed={approve:v.canApprove,continue:v.canContinue,stop:v.canStop,resume:v.canResume,cleanup:v.canCleanup};
    if(!allowed[kind])return message('Действие недоступно. Проверьте состояние.');
    confirm={kind,phase:s.phase,rev:s.rev,key:planKey(),at:clock()};return true;
  }
  function confirmAction(){
    const c=confirm;confirm=null;
    if(!c||!s.online||c.phase!==s.phase||c.rev!==s.rev||c.key!==planKey()||clock()<c.at||clock()-c.at>=TTL)return message('Подтверждение устарело. Повторите проверку.');
    const v=view();
    if(c.kind==='approve'&&v.canApprove){s.phase='approved';s.step=5;consent=planKey();notice='Согласие относится только к этому демо-плану. Нажмите «Начать имитацию». ';save();return true;}
    if(c.kind==='continue'&&v.canContinue){result('ready','Все десять синтетических шагов подтверждены. Реальных ресурсов нет.');return true;}
    if(c.kind==='stop'&&v.canStop){result('stopped','Демо-вход закрыт. Это не физическая остановка облака.');return true;}
    if(c.kind==='resume'&&v.canResume){result('resumed','Демо возобновлено вручную. Финансовая защита не изменена.');return true;}
    if(c.kind==='cleanup'&&v.canCleanup){
      const phase=s.phase==='cancelled'?'rolledBack':s.phase==='cancelledRecovered'?'rolledBackRecovered':s.scenario==='cleanupUnknown'&&s.phase!=='cleanupRecovered'?'cleanupUnknown':'cleaned';
      result(phase,phase==='cleanupUnknown'?'Ответ на удаление потерян. Сначала сверка, затем новое согласие.':'Подтверждённые демо-ресурсы удалены по квитанциям. Игровые данные не затронуты.');return true;
    }
    return message('Действие уже недоступно.');
  }
  function start(){
    if(s.phase!=='approved')return false;
    if(!view().canStart){s.phase='draft';s.step=3;s.checked=null;s.preflight='';s.rev++;consent=null;confirm=null;save();return message('Нужно новое согласие и проверка.');}
    s.started=s.checked;result(s.scenario==='unknown'?'unknown':s.scenario==='foreign'?'foreign':s.scenario==='stale'?'stale':'partial','Только синтетическая проекция 06C.');return true;
  }
  function recover(){
    if(!view().canRecover)return message('Сверка недоступна.');
    result(s.phase==='unknown'?'recovered':'cleanupRecovered','Выполнена демо-сверка. Никаких новых операций.');return true;
  }
  function cancel(){
    if(!view().canCancel)return false;
    if(s.phase==='unknown')return message('Сначала сверка неизвестного результата; отмена не удаляет ресурсы.');
    result(s.phase==='partial'?'cancelled':'cancelledRecovered','Демо отменено, подтверждённые ресурсы сохранены до отдельного отката.');return true;
  }
  function toggleOffline(){s.online=!s.online;s.rev++;consent=null;confirm=null;notice=s.online?'Демо-связь восстановлена вручную, ничего не запущено автоматически.':'Демо-связь прервана.';if(s.phase==='approved'){s.phase='draft';s.step=3;s.checked=null;s.preflight='';}save();return true;}
  function recheck(){if(s.phase!=='approved')return false;s.phase='draft';s.step=3;s.checked=null;s.preflight='';s.rev++;consent=null;confirm=null;save();return true;}
  function newDraft(){if(!terminal.has(s.phase))return false;s=initial();confirm=null;consent=null;notice='Новый локальный черновик. Старые игровые данные не изменены.';save();return true;}
  function cancelConfirm(){confirm=null;return true;}
  return Object.freeze({view,editBudget,editScenario,back,next,preflight,ask,confirmAction,cancelConfirm,start,recover,cancel,toggleOffline,newDraft,recheck});
}

const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>(n/1000000).toLocaleString('ru-RU',{maximumFractionDigits:2})+' ₽';
const button=(a,t,off=false,primary=false)=>'<button type="button" class="btn '+(primary?'bg':'bo')+' sm" data-wiz278="'+a+'"'+(off?' disabled':'')+'>'+esc(t)+'</button>';
const actions=h=>'<div class="wiz278-actions">'+h+'</div>';
const info='<p class="sub wiz278-disclaimer"><b>Демонстрационный режим.</b> Реальное подключение недоступно. Нет запросов к облаку, расходов и изменений игровых данных.</p>';
const statuses={not_started:'Не начато',owned:'Подтверждено демо-квитанцией',absent:'Не создано',unknown:'Неизвестно',conflict:'Чужое / конфликт',deleted:'Удалено по демо-квитанции'};
const list=(resources,withStatus=false)=>'<ul class="wiz278-list">'+resources.map(r=>'<li>'+esc(labels[r.key]||r.key)+(withStatus?' <small>'+esc(statuses[r.observation]||'Нет данных')+'</small>':'')+'</li>').join('')+'</ul>';
export function renderProvisioningWizard(v){
  let h='<section class="cloud266-card wiz278"><h4>Мастер настройки облака</h4>'+info+'<p class="wiz278-step">Шаг '+v.step+' из 5 · '+esc(['Провайдер','Авторизация','Проверка','План','Результат'][v.step-1])+'</p>';
  if(v.step===1)h+='<div class="wiz278-grid"><div class="fin276-row"><b>Yandex Cloud</b><small>Основной · выбран</small></div><div class="fin276-row"><b>Cloudflare</b><small>В будущем · недоступен</small></div></div>';
  if(v.step===2)h+='<h5>Официальная авторизация владельца</h5><p>Официальный браузер или установленный YC CLI (yc init). Вход в Яндекс ID не даёт прав управления Cloud. Сейчас это только инструкция, не вход.</p><a class="btn bo sm" href="https://console.yandex.cloud/" target="_blank" rel="noopener noreferrer">Официальная консоль ↗</a><p class="sub">Демо не запрашивает пароли, IAM, ключи или токены. Реальная авторизация и проверка прав недоступны.</p>';
  if(v.step===3){
    h+='<label for="wiz278-budget">Месячный ориентир, ₽ (только демо)</label><input id="wiz278-budget" type="text" inputmode="decimal" maxlength="7" value="'+esc(String(v.budget/100))+'"><p class="sub">50 ₽ — ориентир по умолчанию, не жёсткий предел. Регион: ru-central1 (демо). Отдельно: права на выбранный каталог, сервисные аккаунты, базу, функцию, шлюз и метаданные секрета. Реальные права и квоты неизвестны.</p><label for="wiz278-scenario">Сценарий проверки</label><select id="wiz278-scenario">'+Object.entries(scenarios).map(([k,t])=>'<option value="'+k+'"'+(v.scenario===k?' selected':'')+'>'+esc(t)+'</option>').join('')+'</select>';
    h+='<p role="status" class="sub">'+esc(v.preflight==='pass'?(v.preflightFresh?'Демо-проверка пройдена':'Проверка устарела'):reasons[v.preflight]||'Демо-проверка ещё не выполнена')+'</p>'+actions(button('preflight','Проверить демо-параметры',!v.online,true))+'<details><summary>Квоты (занятость реального аккаунта неизвестна)</summary><ul class="wiz278-list">'+v.preview.quota.map(q=>'<li>'+esc(quotaLabels[q.key]||q.key)+' · нужно '+q.need+' / демо-доступно '+q.available+'</li>').join('')+'</ul></details>';
  }
  if(v.step===4)h+='<h5>План: десять синтетических шагов</h5>'+list(v.preview.resources)+'<p class="sub">Оценка сценария '+money(v.preview.projectedMicro)+'; прочие предполагаемые '+money(v.preview.otherMicro)+'; резерв сверки '+money(v.preview.recoveryMicro)+'. Реальные внешние расходы, остатки квот и точная итоговая сумма: нет данных. Не гарантированный предел.</p>'+actions(button('approve','Согласиться на имитацию создания',!v.canApprove,true));
  if(v.step===5){
    h+='<p role="status" class="fin276-status"><b>'+esc(titles[v.phase]||'Демо приостановлено')+'</b>'+(v.reason?' · '+esc(reasons[v.reason]||'Требуется проверка'):'')+'</p><p class="sub">Состояние демо-входа: '+esc(v.projection?.ingress==='ready-demo'?'готово':v.projection?.ingress==='closed'?'закрыто':v.projection?.ingress==='deleted'?'удалено':v.projection?.ingress==='unknown'?'неизвестно':'не создано')+'. Реальный провайдер не подключён.</p>';
    h+='<details'+(v.phase==='cleanupUnknown'||v.phase==='unknown'?' open':'')+'><summary>Ресурсы и квитанции ('+v.resources.length+')</summary>'+list(v.resources,true)+'</details>';
    h+=actions((v.phase==='approved'?button('start','Начать имитацию',!v.canStart,true)+button('recheck','Повторить проверку'):'')+(v.canContinue?button('continue','Продолжить имитацию',false,true):'')+(v.canRecover?button('recover','Сверить результат',false,true):'')+(v.canCancel?button('cancel','Отменить создание'): '')+(v.canStop?button('stop','Остановить демо'): '')+(v.canResume?button('resume','Возобновить демо'): '')+(v.canCleanup?button('cleanup',['cancelled','cancelledRecovered'].includes(v.phase)?'Откатить подтверждённые демо-ресурсы':'Удалить демо-ресурсы'): '')+(terminal.has(v.phase)?button('new','Новый черновик'): ''));
  }
  if(v.confirm)h+='<div class="fin276-confirm" role="group" aria-label="Подтверждение"><p>'+esc(({approve:'Подтвердить только имитацию перечисленных ресурсов?',continue:'Продолжить только синтетический сценарий после проверки?',stop:'Закрыть только демо-вход? Это не физическая остановка.',resume:'Возобновить только демо? Реальная финансовая политика не изменится.',cleanup:'Удалить только подтверждённые собственные демо-ресурсы? Личные сохранения останутся. При неизвестном результате понадобится новое согласие.'})[v.confirm.kind])+'</p>'+actions(button('confirm','Подтвердить · демо',false,true)+button('reject','Отмена'))+'</div>';
  if(v.notice)h+='<p role="status" class="sub">'+esc(v.notice)+'</p>';
  h+=actions(v.phase==='draft'?(v.step>1?button('back','Назад'):'')+(v.step<4?button('next','Далее',v.step===3&&(v.preflight!=='pass'||!v.preflightFresh),true):''):'');
  h+=actions(button('offline',v.online?'Прервать демо-связь':'Восстановить демо-связь'))+'</section>';
  return h;
}
export function mountProvisioningWizard(el,isActive,{storage,now=Date.now}={}){
  if(!el||typeof isActive!=='function'||!isActive())return;
  try{
    const demo=createProvisioningWizard(storage||globalThis.sessionStorage,{now});
    const render=()=>{if(isActive())el.innerHTML=renderProvisioningWizard(demo.view());};
    function click(e){const b=e.target.closest?.('[data-wiz278]');if(!b||b.disabled||!el.contains(b)||!isActive())return;try{
      const a=b.dataset.wiz278;if(['approve','continue','stop','resume','cleanup'].includes(a))demo.ask(a);else if(a==='confirm')demo.confirmAction();else if(a==='reject')demo.cancelConfirm();else if(a==='offline')demo.toggleOffline();else if(a==='new')demo.newDraft();else if(a==='preflight'){const budget=el.querySelector('#wiz278-budget');if(!budget||demo.editBudget(budget.value))demo.preflight();}else if(['back','next','start','recover','cancel','recheck'].includes(a))demo[a]();render();
    }catch{el.textContent='Демонстрационный режим. Локальное состояние недоступно, операции не выполняются.';}}
    function change(e){if(!isActive())return;try{if(e.target.id==='wiz278-budget'){demo.editBudget(e.target.value);return;}else if(e.target.id==='wiz278-scenario')demo.editScenario(e.target.value);else return;render();}catch{el.textContent='Демонстрационный режим. Локальное состояние недоступно.';}}
    el.addEventListener('click',click);el.addEventListener('change',change);render();return ()=>{el.removeEventListener('click',click);el.removeEventListener('change',change);};
  }catch{el.textContent='Демонстрационный режим. Локальное состояние недоступно, сохранения не затронуты.';}
}
