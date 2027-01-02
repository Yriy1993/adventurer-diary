/* 07C1 actual browser runtime, treasury only. No test hooks, Node modules,
   secret issuer or MQTT transport imported. All game writes go through the
   canonical same-save dispatch/outbox and the existing party handlers. */
import {canonical,operation,equalScope,receipt as verifyReceipt,CloudError} from './contract.mjs';
import {fingerprint as hashFingerprint,planPagedFinish,PageAssembler} from './runtime-paging.mjs';
const wire=x=>JSON.parse(JSON.stringify(x)),same=(a,b)=>canonical(wire(a))===canonical(wire(b));
const fingerprint=x=>hashFingerprint(wire(x));
const fail=(code,msg)=>{throw new CloudError(code,msg);};
const validCmd=c=>c&&Object.keys(c).sort().join(',')==='hero,id,kind,qty,type'&&c.type==='deposit'&&c.kind==='money'&&Number.isSafeInteger(c.qty)&&c.qty>0;
const resultOk=r=>r&&typeof r.ok==='boolean'&&typeof r.why==='string'&&['applied','rejected'].includes(r.status)&&r.ok===(r.status==='applied');
const MAX_JOURNAL=12;
export function mountTreasury({D,root,runtime,transact,setUIAllowed}){
 const p=runtime.profile,gm=p.role==='gm',scope=p.scope,epoch=p.epoch,party=D.partyRuntime;
 if(!party||D.net||!runtime.owned())fail('forbidden','runtime boundary');
 const docs=root.document,main=docs.getElementById('view'),top=docs.getElementById('top');if(!main)fail('invalid','app DOM');
 if(top)top.inert=true;
 let busy=false,status='Только синтетическая казна. Обновите подтверждённый снимок.',quota=false,stopped=false,dispatchPermission=null,viewPermission=null;
 const room=()=>gm?D.S.rooms[0]:guestRoom();
 const hero=()=>D.S.chars[0];
 function guestRoom(){const c=hero();return {code:p.code,roomId:scope.campaignId,masterDid:p.masterDid,name:'Синтетическая казна',masterBuild:281,rulesData:c.campaign.data,rulesRev:c.campaign.rev,rulesHave:c.campaign.rev};}
 const local=()=>gm?null:party.local(room());
 const journal=()=>room().cloudRuntime;
 const pending=()=>local()?.out?.find(x=>x.cloudOp);
 const getActive=()=>journal()?.rows.find(x=>!x.done);
 function readSaved(){const raw=root.localStorage.getItem(D.KEY);if(!raw)fail('storage','canonical save missing');return JSON.parse(raw);}
 function save(fn){
  return transact(()=>{
   const before=wire(D.S),raw=root.localStorage.getItem(D.KEY);
   const v=fn();if(v===false){D.S=before;fail('storage','change refused');}
   if(!D.save()){
    const after=root.localStorage.getItem(D.KEY);D.S=before;
    if(after!==raw)runtime.stop('Ответ сохранения потерян; перезагрузите страницу.');
    fail('storage','canonical save refused');
   }
   return v;
  });
 }
 // Existing party API uses the *selected campaign transport*; this object
 // is never installed as SW.net or an MQTT peer and has no legacy methods.
 const transport=Object.freeze({
  state:Object.freeze({active:true,role:gm?'host':'guest',code:p.code,masterDid:p.masterDid,sid:1}),
  campaigns:()=>gm?[]:[room()],selfDid:()=>p.did,partyConnected:()=>runtime.owned(),heroChanged(){},
  allowQueue(r,c,cmd){return !gm&&!stopped&&!quota&&!pending()&&runtime.owned()&&r.roomId===scope.campaignId&&c.id===p.heroId&&cmd.type==='deposit'&&cmd.kind==='money'&&Number.isSafeInteger(cmd.qty)&&cmd.qty>0&&Number.isSafeInteger(local()?.cloudRevision);},
  makeOperation(l,cmd,at){if(!validCmd(cmd)||cmd.hero!==p.heroId||!Number.isSafeInteger(l.cloudRevision)||l.out.some(x=>x.cloudOp))fail('forbidden','queue scope');return operation({scope,id:cmd.id,epoch,baseRevision:l.cloudRevision,kind:'game.deposit',payload:{command:wire(cmd)},createdAt:at});},
  allowHostCommand(r,did,cmd){return gm&&runtime.owned()&&dispatchPermission&&r.id===scope.campaignId&&did===dispatchPermission.did&&same(cmd,dispatchPermission.cmd);},
  allowView(r,v,m){return !gm&&runtime.owned()&&viewPermission&&r.roomId===scope.campaignId&&same(v,viewPermission.v)&&same(m,viewPermission.m);}
 });
 D.cloudCampaignTransport=transport;
 if(!gm){D.ui.v='editor';D.ui.id=p.heroId;D.ui.tab='bag';D.ui.partyOpen=true;D.ui.partyHeroId=p.heroId;}
 if(gm&&!room().cloudRuntime){
  save(()=>{D.partyInit(room());room().party.money=p.initialMoney;room().cloudRuntime={configured:false,confirmedRevision:0,confirmedMoney:p.initialMoney,rows:[]};for(const m of p.members)party.view(room(),m.did,[]);return true;});
 }
 function render(){
  if(!runtime.owned())return;
  const amount=docs.getElementById('party-money')?.value||'1';
  const rev=gm?journal()?.confirmedRevision:local()?.cloudRevision;
  const row=gm?getActive():pending();
  const body=party.treasuryHtml(room(),gm?null:hero(),gm,gm?journal().confirmedMoney:undefined);
  main.innerHTML='<section class="party-panel" id="demo-treasury"><h2>Облако · локальная проверка казны</h2><p class="sub">Синтетическая кампания · '+(gm?'Ведущий':'Игрок')+' · другие игровые действия недоступны</p><p id="demo-status" role="status"></p><p>Подтверждённая ревизия: <strong id="demo-rev"></strong></p><p id="demo-pending"></p><div id="demo-existing-board"></div><div class="fr"><button id="demo-sync" class="btn bo sm">Обновить / продолжить</button><button id="demo-stop" class="btn bd sm">Отключиться</button></div></section>';
  docs.getElementById('demo-status').textContent=status;
  docs.getElementById('demo-rev').textContent=rev==null?'нет снимка':String(rev);
  docs.getElementById('demo-pending').textContent=row?'Ожидает точного результата: '+(gm?row.op.id:row.cloudOp.id):(local()?.cloudLastResult?'Последний результат: '+local().cloudLastResult.status:'Нет незавершённых операций');
  const box=docs.createElement('div');box.innerHTML=body;
  const treasury=box.querySelector('.party-treasury215');if(treasury){
   for(const el of treasury.querySelectorAll('button'))if(gm||el.dataset.a!=='partyDeposit'||el.dataset.kind!=='money')el.remove();
   if(gm){treasury.querySelector('.party-money-actions215')?.remove();treasury.querySelectorAll('label').forEach(el=>el.remove());}
   docs.getElementById('demo-existing-board').appendChild(treasury);
   const inp=docs.getElementById('party-money');if(inp)inp.value=amount;
   const deposit=treasury.querySelector('[data-a="partyDeposit"]');if(deposit)deposit.disabled=deposit.disabled||!!row||busy||quota||stopped;
  }else docs.getElementById('demo-existing-board').textContent='Нет подтверждённого снимка казны.';
  const sync=docs.getElementById('demo-sync');sync.disabled=busy||stopped;sync.addEventListener('click',()=>syncOnce());
  docs.getElementById('demo-stop').addEventListener('click',()=>runtime.stop());
 }
 // Only existing deposit action, amount field, and explicit local sync/stop
 // are interactive; no rest, combat, import/reset or generic editor handler.
 setUIAllowed(e=>{
  const t=e.target,button=t?.closest?.('button');
  if(['demo-sync','demo-stop'].includes(button?.id))return e.type==='click'||e.type==='keydown';
  if(t?.id==='party-money'&&t.closest?.('#demo-existing-board'))return ['click','input','change','keydown'].includes(e.type);
  return e.type==='click'&&button?.dataset.a==='partyDeposit'&&button.dataset.kind==='money'&&!!button.closest('#demo-existing-board')&&!button.disabled;
 });
 const actualDeposit=D.act.partyDeposit;
 D.act.partyDeposit=function(id,el){
  if(gm||busy||stopped||quota||el?.dataset.kind!=='money'||!el.closest?.('#demo-existing-board')||pending()||!runtime.owned())return;
  const before=readSaved();
  transact(()=>actualDeposit(id,el));
  const row=pending(),after=readSaved();if(row&&after.partyLocal?.some(l=>l.out?.some(x=>x.cloudOp?.id===row.cloudOp.id))){
   status='Внесение сохранено локально в очереди; ещё не подтверждено.';render();void syncOnce();
  }else{if(!same(before,after))runtime.stop('Неоднозначное сохранение; требуется перезагрузка.');else{status='Внесение не выполнено: проверьте средства или снимок.';render();}}
 };
 // Actual party handler calls repaint; redraw the same scoped UI and never
 // fall through to generic editor actions.
 D.render=render;
 async function rpc(action,payload=null,recovery=false){
  if(!runtime.owned())fail('forbidden','writer lost');
  const r=await runtime.request(recovery?'recovery':'rpc',{action,payload},true);
  if(!runtime.owned())fail('forbidden','writer lost');
  return r;
 }
 function statusError(r){
  if(r.status===429){quota=true;fail('quota','Финансовая пауза. После явного reconcile в локальной консоли нажмите «Обновить».');}
  if(r.status===401){runtime.stop('Сессия истекла или доступ отозван. Войдите заново.','login');fail('forbidden','Сессия недействительна.');}
  if(r.status===409)fail('conflict','Конфликт версии, аренды или состояния; повтор закрыт.');
  if(r.status===403)fail('forbidden','Нет полномочий для этой операции.');
  if(r.status!==200)fail('unavailable','Запрос не подтверждён: HTTP '+r.status);
  return r.data;
 }
 function verifyHead(s){if(!equalScope(s?.scope,scope)||s.epoch!==epoch||s.state?.mode!=='synthetic-game-fixture'||!Number.isSafeInteger(s.revision)||!Number.isSafeInteger(s.eventCursor))fail('forbidden','scope/revision');return s;}
 function validTreasuryView(v,s,own){
  if(!party.validView(v,p.did)||v.me!==p.did||v.rev!==s.revision||!Number.isSafeInteger(v.money)||v.money<0||v.members.length!==2||p.members.some(m=>!v.members.some(x=>x.did===m.did&&x.hero===m.heroId))||v.storages.length!==1||v.storages[0].id!=='chest'||v.storages[0].items.length||v.clock||v.scene||v.requests.length||v.holds.length||v.reserved.length||v.receipts.length>(own?1:0)||v.receipts.some(x=>x.did!==p.did||x.id!==own?.id))fail('forbidden','projection');
 }
 async function assemble(head){
  const a=new PageAssembler(head,scope,epoch);a.addBatch(head.state.firstPages);
  const left=Array.from({length:a.m.pages},(_,i)=>i).filter(i=>!a.parts.has(i));
  for(let i=0;i<left.length;i+=4)a.addBatch(statusError(await rpc('read',{generation:a.m.generation,indices:left.slice(i,i+4)})));
  return a.complete();
 }
 async function verifyResult(reply,op){
  if(reply?.operationId!==op.id||reply.fingerprint!==await fingerprint(op))fail('conflict','exact receipt identity');
  if(reply.phase==='terminal'){const rc=verifyReceipt(reply.receipt,op);if(!resultOk(reply.gameResult)||(rc.status==='applied')!==reply.gameResult.ok)fail('conflict','result');}
  return reply;
 }
 async function applyPlayerHead(head,row){
  const reply=head.state.gameReceipt;
  if(row){if(!reply||reply.phase==='absent'){status='Квитанции нет; сохранённое намерение не повторяется вслепую.';return;}await verifyResult(reply,row.cloudOp);if(reply.phase!=='terminal'){status='Запрос ожидает ведущего; деньги зарезервированы.';return;}}
  const s=await assemble(head),v=s.state.party;const last=local()?.cloudLastResult;
  validTreasuryView(v,s,row?.cloudOp||(last&&last.revision===s.revision?last:null));
  if(!row&&v.receipts.some(x=>!last||last.revision!==s.revision||!same(last.result,x.result)))fail('conflict','old receipt mismatch');
  if(s.revision<(local()?.cloudRevision??0))fail('conflict','stale view');
  const terminal=row?{id:row.cloudOp.id,status:reply.gameResult.ok?'confirmed':'rejected',revision:s.revision,result:wire(reply.gameResult)}:null;
  if(row&&(reply.receipt.revision!==s.revision||!v.receipts.some(x=>x.id===row.cloudOp.id&&same(x.result,reply.gameResult))))fail('conflict','terminal/view mismatch');
  const m={revision:s.revision,terminal};const raw=root.localStorage.getItem(D.KEY);
  transact(()=>{viewPermission={v:wire(v),m:wire(m)};try{D.partyGuestMessage(room(),wire(v),m);}finally{viewPermission=null;}});
  const l=local(),saved=readSaved().partyLocal?.find(x=>x.key===D.campaignKey(room()));
  if(l?.cloudRevision!==s.revision||saved?.cloudRevision!==s.revision||row&&(l.out.some(x=>x.cloudOp?.id===row.cloudOp.id)||saved.out.some(x=>x.cloudOp?.id===row.cloudOp.id))){
   if(root.localStorage.getItem(D.KEY)!==raw)runtime.stop('Сохранение снимка неоднозначно; перезагрузите.');
   fail('storage','snapshot not durably applied');
  }
  status=terminal?(terminal.status==='confirmed'?'Внесение подтверждено ведущим.':'Операция отклонена; возврат обработан существующим механизмом.'):'Получен подтверждённый снимок.';
 }
 async function playerSync(){
  let row=pending();
  if(row){
   const op=operation(wire(row.cloudOp));
   if(row.cloudPhase==='new'||row.cloudPhase==='quota'){
    save(()=>{pending().cloudPhase='attempted';});
    let r;try{r=await rpc('submit',op);}catch(e){status='Ответ неизвестен; сначала проверим точную квитанцию.';throw e;}
    if(r.status===429){save(()=>{pending().cloudPhase='quota';});statusError(r);}
    if(r.status===409){save(()=>{pending().cloudPhase='fenced';});statusError(r);}
    const reply=await verifyResult(statusError(r),op);
    if(!['pending','claimed','terminal'].includes(reply.phase))fail('conflict','phase');
    save(()=>{pending().cloudPhase='submitted';});status='Отправлено; ждём игровой результат.';
    return;
   }
   if(row.cloudPhase==='attempted'){
    const reply=statusError(await rpc('receipt',op,true));
    if(reply.phase==='absent'){save(()=>{pending().cloudPhase='fenced';});fail('conflict','Неизвестный результат; квитанция отсутствует, повтор закрыт.');}
    await verifyResult(reply,op);save(()=>{pending().cloudPhase='submitted';});
   }
   if(row.cloudPhase==='fenced'){status='Операция закрыта до безопасного разрешения конфликта (08).';return;}
  }
  row=pending();
  const head=verifyHead(statusError(await rpc('read',row?{first:true,receipt:row.cloudOp}:{first:true})));
  await applyPlayerHead(head,row);
 }
 function initialViews(){return p.members.map(a=>({actorId:a.actorId,view:wire(party.view(room(),a.did,[]))}));}
 function rowFor(id){return journal().rows.find(x=>x.op.id===id);}
 async function step(id,slot,expected){
  let row=rowFor(id),st=slot==='claim'?row.claimStep:row.steps[slot],op=operation(wire(st.op));
  if(st.reply)return st.reply;
  if(st.phase==='fenced')fail('conflict','Неизвестный результат закрыт.');
  let response;
  if(st.phase==='attempted'){
   response=statusError(await rpc('receipt',op,true));
   if(response.phase==='absent'){
    save(()=>{const s=slot==='claim'?rowFor(id).claimStep:rowFor(id).steps[slot];s.phase='fenced';});fail('conflict','Квитанция отсутствует; повтор закрыт.');
   }
  }else{
   save(()=>{const s=slot==='claim'?rowFor(id).claimStep:rowFor(id).steps[slot];s.phase='attempted';});
   const r=await rpc('submit',op);
   if(r.status===429){save(()=>{const s=slot==='claim'?rowFor(id).claimStep:rowFor(id).steps[slot];s.phase='quota';});statusError(r);}
   if(r.status===409){save(()=>{const s=slot==='claim'?rowFor(id).claimStep:rowFor(id).steps[slot];s.phase='fenced';});statusError(r);}
   response=statusError(r);
  }
  if(response.phase!==expected||response.operationId!==op.id||response.fingerprint!==await fingerprint(op))fail('conflict','step receipt');
  save(()=>{const s=slot==='claim'?rowFor(id).claimStep:rowFor(id).steps[slot];s.reply=wire(response);s.phase='confirmed';});
  return response;
 }
 async function gmSync(){
  if(!journal().configured){
   const views=initialViews();const r=await runtime.request('configure',{partyRevision:0,views},true);
   if(!runtime.owned())fail('forbidden','writer');
   if(r.status!==200||!r.data.configured||r.data.epoch!==epoch||r.data.revision!==0)fail('conflict','configuration');
   save(()=>{journal().configured=true;});status='Кампания готова; игроки могут обновить снимок.';return;
  }
  let row=getActive();
  if(!row){
   const s=verifyHead(statusError(await rpc('read')));
   if(s.revision!==journal().confirmedRevision)fail('conflict','master revision');
   const pending=s.state.pending;if(!pending){status='Нет ожидающих запросов.';return;}
   if(pending.phase!=='pending')fail('conflict','claimed without local journal');
   const op=operation(wire(pending.operation)),cmd=op.payload.command,a=p.members.find(m=>m.actorId===op.scope.actorId);
   if(op.kind!=='game.deposit'||op.epoch!==epoch||op.baseRevision!==s.revision||op.scope.campaignId!==scope.campaignId||op.scope.accountRef!==scope.accountRef||op.scope.providerId!==scope.providerId||!a||!validCmd(cmd)||cmd.hero!==a.heroId||cmd.id!==op.id||pending.fingerprint!==await fingerprint(op))fail('forbidden','intent');
   if(journal().rows.length>=MAX_JOURNAL)fail('quota','journal full');
   const claimOp=operation({scope,id:'claim:'+op.id,epoch,baseRevision:op.baseRevision,kind:'game.claim',payload:{actorId:op.scope.actorId,operationId:op.id,fingerprint:pending.fingerprint},createdAt:op.createdAt});
   save(()=>journal().rows.push({op:wire(op),fp:pending.fingerprint,did:a.did,claimStep:{op:claimOp,phase:'new'},effect:false,done:false}));
   row=getActive();
  }
  const id=row.op.id,claim=await step(id,'claim','claimed');row=rowFor(id);
  if(claim.claimId!==row.claimStep.op.id||claim.intentFingerprint!==row.fp||!same(claim.intent,row.op)||!Number.isSafeInteger(claim.partyRevision))fail('conflict','claim');
  if(!row.effect){
   const before=wire(D.S),raw=root.localStorage.getItem(D.KEY);
   transact(()=>{
    const r=room(),j=rowFor(id);if(r.party.rev!==claim.partyRevision||r.party.receipts.some(x=>x.did===j.did&&x.id===id))fail('conflict','game revision');
    // Exact dispatch pointer is staged in the same canonical object BEFORE
    // existing hostCommand performs the only game effect save.
    j.effect=true;j.partyBefore=r.party.rev;j.claimId=claim.claimId;
    dispatchPermission={did:j.did,cmd:j.op.payload.command};
    try{party.hostDeposit(r,j.did,wire(j.op.payload.command));}finally{dispatchPermission=null;}
   });
   const saved=readSaved().rooms[0],j=saved.cloudRuntime.rows.find(x=>x.op.id===id),rc=saved.party.receipts.find(x=>x.id===id&&x.did===rowFor(id).did);
   if(!j?.effect||!rc||saved.party.rev!==claim.partyRevision+1||!same(saved,room())){
    D.S=before;if(root.localStorage.getItem(D.KEY)!==raw)runtime.stop('Ответ канонической записи потерян; перезагрузите.');
    fail('storage','canonical effect not proven');
   }
  }
  row=rowFor(id);
  if(!row.steps){
   const r=room(),saved=readSaved().rooms[0],rc=saved.party.receipts.find(x=>x.id===id&&x.did===row.did);
   if(!rc||!row.effect||!same(saved,r)||r.party.rev!==row.partyBefore+1||!resultOk(rc.result))fail('conflict','saved effect');
   const views=p.members.map(a=>({actorId:a.actorId,view:wire(party.view(r,a.did,a.did===row.did?[id]:[]))}));
   const finish=operation({scope,id:'finish:'+claim.claimId,epoch,baseRevision:row.op.baseRevision,kind:'game.finish',createdAt:row.op.createdAt,payload:{actorId:row.op.scope.actorId,operationId:id,fingerprint:row.fp,claimId:claim.claimId,result:wire(rc.result),views}});
   const plan=await planPagedFinish(finish,claim);
   if(!runtime.owned())fail('forbidden','writer lost');
   save(()=>{const j=rowFor(id);j.steps=[...plan.stage.map(op=>({op,phase:'new'})),{op:plan.finish,phase:'new'}];j.result=wire(rc.result);});
  }
  row=rowFor(id);
  for(let i=0;i<row.steps.length;i++){
   const last=i===row.steps.length-1,reply=await step(id,i,last?'terminal':'staged');
   if(last){
    const j=rowFor(id),op=j.steps[i].op,rc=verifyReceipt(reply.receipt,op);
    if(rc.status!=='applied'||rc.revision!==j.op.baseRevision+1||!same(reply.gameResult,j.result))fail('conflict','publish receipt');
    save(()=>{const row=rowFor(id);row.done=true;journal().confirmedRevision=rc.revision;journal().confirmedMoney=room().party.money;});
    status='Результат опубликован: ревизия '+rc.revision+'.';
   }
  }
 }
 async function syncOnce(){
  if(busy||stopped||!runtime.owned())return;
  busy=true;quota=false;render();
  try{if(gm)await gmSync();else await playerSync();}
  catch(e){status=String(e.message||'Нет подтверждённого результата.');if(e.code==='conflict'||e.code==='forbidden')stopped=true;}
  finally{busy=false;render();}
 }
 render();
 return Object.freeze({syncOnce,render});
}
