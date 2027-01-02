/* b281, explicit local application bootstrap. Not loaded by the normal PWA.
   No secrets stored in browser storage. The actual Web Lock is held until the
   document is fenced; the local storage facade is not an advisory lock. */
(function(root){
 'use strict';
 const MODE='synthetic-loopback-07c1',KEY='swdeluxe.v17',id=x=>typeof x==='string'&&/^[A-Za-z0-9_.:-]{1,128}$/.test(x);
 const blocked=()=>{throw new Error('Demo writer fenced');};
 function validate(p){
  if(!p||p.mode!==MODE||!['gm','player'].includes(p.role)||!p.scope||!id(p.scope.actorId)||!id(p.scope.campaignId)||!p.scope.campaignId.startsWith('fixture-07b-')||!id(p.scope.accountRef)||!id(p.scope.providerId)||!id(p.epoch)||!id(p.masterDid)||!id(p.did)||p.namespace!=='demo07c1:'+p.scope.campaignId+':'+p.scope.actorId||p.code!=='DEMO07C1'||!['treasury','property'].includes(p.domain)||!['free','steward'].includes(p.propertyAccess)||typeof p.seedStock!=='boolean'||typeof p.seedRequest!=='boolean'||![40,Number.MAX_SAFE_INTEGER-1].includes(p.initialMoney)||typeof p.csrf!=='string'||p.csrf.length<32||!Number.isInteger(p.expiresIn)||p.expiresIn<=0||!Array.isArray(p.members)||p.members.length!==2||p.members.some(m=>!id(m.did)||!id(m.heroId))||new Set(p.members.map(m=>m.did)).size!==2||new Set(p.members.map(m=>m.heroId)).size!==2)blocked();
  if(p.role==='gm'?(p.did!==p.masterDid||p.heroId!==null||p.members.some(m=>!id(m.actorId))):(p.heroId==null||p.members.filter(m=>m.did===p.did&&m.heroId===p.heroId).length!==1))blocked();
  return Object.freeze({...p,scope:Object.freeze({...p.scope}),members:Object.freeze(p.members.map(m=>Object.freeze({...m})))});
 }
 function facade(native,prefix,owned,canonicalWrite){
  const key=k=>{if(typeof k!=='string'||!k||k.length>512)blocked();return prefix+':'+k;};
  return Object.freeze({
   getItem(k){if(!owned())blocked();return native.getItem(key(k));},
   setItem(k,v){if(!owned()||k===KEY&&!canonicalWrite())blocked();native.setItem(key(k),String(v));},
   removeItem(k){if(!owned()||k===KEY)blocked();native.removeItem(key(k));},
   clear:blocked,key:blocked,get length(){return 0;}
  });
 }
 function rawMatches(raw,p){
  if(!raw||!Array.isArray(raw.chars)||!Array.isArray(raw.rooms))return false;
  if(p.role==='gm')return raw.chars.length===0&&raw.rooms.length===1&&raw.rooms[0].id===p.scope.campaignId&&raw.rooms[0].code===p.code&&Array.isArray(raw.rooms[0].players)&&raw.rooms[0].players.length===2&&p.members.every(m=>raw.rooms[0].players.filter(x=>x.did===m.did&&x.heroId===m.heroId&&!x.kicked).length===1);
  return raw.rooms.length===0&&raw.chars.length===1&&raw.chars[0].id===p.heroId&&raw.chars[0].campaign?.key===JSON.stringify([p.scope.campaignId,p.masterDid])&&raw.chars[0].locked===true;
 }
 async function start(w){
  // The actual server supplies this script only on the authenticated /demo/app
  // document. No URL switch can activate the normal app.
  if(w.location.protocol!=='http:'||w.location.hostname!=='127.0.0.1'||w.location.pathname!=='/demo/app'||w.location.hash||w.location.search||!w.isSecureContext||!w.navigator.locks?.request)blocked();
  let active=false,held=false,releaseLock,lease=0,holder=null,timer=null,permit=0,initialized=false,mounted=false,stopped=false,p=null,uiAllowed=()=>false,waitCancel=null,offlineRetry=false;
  const inflight=new Set();
  const START_ATTEMPTS=5,START_BUDGET=22000;
  const mono=()=>w.performance.now(), wall=()=>Date.now();
  let wallLease=0;
  const owned=()=>held&&active&&!stopped&&mono()<lease&&wall()<wallLease;
  const canonicalWrite=()=>owned()&&permit>0;
  function show(msg,action=null){const e=w.document.getElementById('boot');if(e){e.style.display='';const b=w.document.getElementById('bm');if(b){b.textContent=msg;if(action){const btn=w.document.createElement('button');btn.id='demo-retry';btn.type='button';btn.className='btn bo sm';btn.textContent=action==='login'?'Войти заново':'Повторить подключение';btn.addEventListener('click',()=>{offlineRetry=false;if(action==='login')w.location.assign('/demo/');else if(w.navigator.onLine!==false)w.location.reload();});b.appendChild(btn);}}}const status=w.document.getElementById('net');if(status)status.textContent=msg;}
  const authReason=r=>r?.data?.error==='session_revoked'?'Доступ отозван. Войдите заново.':r?.data?.error==='session_expired'?'Сессия истекла. Войдите заново.':'Требуется повторный вход.';
  const startupError=(msg,action='retry')=>Object.assign(Error(msg),{demoAction:action});
  function sleep(ms){return new Promise((resolve,reject)=>{if(stopped)return reject(startupError('Подключение отменено.'));let t;waitCancel=()=>{w.clearTimeout(t);waitCancel=null;reject(startupError('Подключение отменено.'));};t=w.setTimeout(()=>{waitCancel=null;resolve();},ms);});}

  const request=async(path,data={},withOwner=false,deadlineMs=null)=>{
   if(!['session','claim','renew','release','configure','rpc','recovery'].includes(path))blocked();
   const headers={'Content-Type':'application/json'};if(p)headers['X-Demo-CSRF']=p.csrf;if(withOwner){if(!holder)blocked();headers['X-Demo-Holder']=holder;}
   const b=JSON.stringify(data);if(new TextEncoder().encode(b).length>8192)blocked();
   if(stopped&&path!=='release')blocked();
   const controller=new AbortController();if(path!=='release')inflight.add(controller);
   const limit=path==='release'?3000:path==='claim'||path==='session'?5000:10000;
   const timeout=w.setTimeout(()=>controller.abort(),deadlineMs===null?limit:Math.max(1,Math.min(limit,deadlineMs-mono())));
   try{
   const res=await w.fetch('/demo/'+path,{method:'POST',credentials:'same-origin',cache:'no-store',redirect:'error',headers,body:b,signal:controller.signal,...(path==='release'?{keepalive:true}:{})});
   if(stopped&&path!=='release')blocked();
   const len=res.headers?.get('Content-Length');if(len!==null&&len!==undefined&&(!/^\d+$/.test(len)||Number(len)>8192))blocked();
   const reader=res.body?.getReader();if(!reader)blocked();let size=0;const chunks=[];
   try{while(true){const item=await reader.read();if(item.done)break;if(!(item.value instanceof Uint8Array)||size+item.value.length>8192){await reader.cancel();blocked();}chunks.push(item.value);size+=item.value.length;}}finally{reader.releaseLock();}
   const all=new Uint8Array(size);let offset=0;for(const chunk of chunks){all.set(chunk,offset);offset+=chunk.length;}
   const raw=new TextDecoder('utf-8',{fatal:true}).decode(all);
   let json;try{json=JSON.parse(raw);}catch{blocked();}
   return {status:res.status,data:json,retryAfter:res.headers?.get('Retry-After')??null};
   }finally{w.clearTimeout(timeout);inflight.delete(controller);}
  };
  function fence(reason='Демо отключено. Перезагрузите страницу для нового входа.',action='retry',auto=false){
   if(stopped)return;stopped=true;active=false;permit=0;held=false;offlineRetry=auto;if(timer!=null)w.clearTimeout(timer);
   if(waitCancel)waitCancel();for(const ctl of inflight)ctl.abort();inflight.clear();
   // No callback can write between invalidation and release. Best effort,
   // keepalive is not relied on; a successor waits for server lease expiry.
   if(holder)request('release',{},true).catch(()=>{});
   if(releaseLock)releaseLock();show(reason,action);
  }
  async function acquire(){
   const begin=mono(),end=begin+START_BUDGET;
   for(let i=0;i<START_ATTEMPTS;i++){
    if(stopped||!held||w.navigator.onLine===false)throw startupError('Нет связи. Изменения заблокированы.');
    if(mono()>=end)break;
    const startMono=mono(),startWall=wall(),r=await request('claim',{},false,end);
    if(stopped||!held)blocked();
    if(r.status===200){
     if(typeof r.data.holder!=='string'||r.data.holder.length<32||!Number.isInteger(r.data.expiresIn)||r.data.expiresIn<=1||r.data.expiresIn>15)blocked();
     holder=r.data.holder;lease=startMono+(r.data.expiresIn-1)*1000;wallLease=startWall+(r.data.expiresIn-1)*1000;active=true;
     if(!owned())blocked();return;
    }
    if(r.status===401)throw startupError(authReason(r),'login');
    if(r.status===429)throw startupError('Финансовая остановка. После разрешённого восстановления повторите подключение.');
    if(r.status!==409||r.data?.error!=='writer_occupied')throw startupError('Подключение не подтверждено: HTTP '+r.status+'.');
    // We hold native Web Locks but the old server holder may still be alive.
    // Wait only on this precise conflict, never request takeover.
    const n=r.data.retryAfter,h=r.retryAfter,known=Number.isInteger(n)&&n>=1&&n<=15&&(h===null||h===String(n));
    const delay=(known?n*1000:Math.min(4000,500*2**i))+100+Math.floor(Math.random()*151);
    show('Восстанавливается: ожидается освобождение предыдущего подключения'+(known?' (около '+n+' с).':'.'));
    if(i===START_ATTEMPTS-1||mono()+delay>=end)break;
    await sleep(delay);
   }
   throw startupError('Предыдущее подключение ещё занято. Изменения заблокированы.');
  }
  async function heartbeat(){
   if(!owned()){fence();return;}
   const startMono=mono(),startWall=wall();
   try{
    const r=await request('renew',{},true);
    if(stopped)return;if(r.status===401){fence(authReason(r),'login');return;}if(r.status===429){fence('Финансовая остановка. Повторите после разрешённого восстановления.');return;}if(!owned()||r.status!==200||!Number.isInteger(r.data.expiresIn)||r.data.expiresIn<=1||r.data.expiresIn>15){fence('Владение потеряно. Изменения заблокированы.');return;}
    lease=startMono+(r.data.expiresIn-1)*1000;wallLease=startWall+(r.data.expiresIn-1)*1000;
    if(!owned()){fence();return;}timer=w.setTimeout(heartbeat,4000);
   }catch{fence('Связь или владение потеряны. Изменения заблокированы.','retry',w.navigator.onLine===false);}
  }
  try{
   if(w.navigator.serviceWorker?.controller||w.navigator.serviceWorker?.getRegistrations&&(await w.navigator.serviceWorker.getRegistrations()).length)blocked();
   for(const event of ['pagehide','freeze'])w.addEventListener(event,()=>fence('Документ закрыт; изменения заблокированы.'),{capture:true});
   w.addEventListener('pageshow',e=>{if(e.persisted)fence();},{capture:true});
   w.document.addEventListener('visibilitychange',()=>{if(active&&!owned())fence();});
   w.document.addEventListener('freeze',()=>fence(),{capture:true});
   w.addEventListener('offline',()=>fence('Нет связи. Сохранение и транспорт остановлены.','retry',true));
   w.addEventListener('online',()=>{if(offlineRetry){offlineRetry=false;w.location.reload();}});
   if(w.navigator.onLine===false){fence('Нет связи. Подключение остановлено.','retry',true);blocked();}
   show('Восстанавливается подключение…');
   const s=await request('session');if(s.status===401)throw startupError(authReason(s),'login');if(s.status!==200)blocked();p=validate(s.data);
   // Lock identity is the server-bound namespace, not a localStorage flag.
   await new Promise((resolve,reject)=>{
    w.navigator.locks.request(p.namespace,{mode:'exclusive',ifAvailable:true},async lock=>{
     if(!lock){reject(startupError('Профиль занят другой вкладкой'));return;}
     held=true;
     try{
      await acquire();
      const l=facade(w.localStorage,p.namespace+':local',owned,canonicalWrite),s=facade(w.sessionStorage,p.namespace+':session',owned,canonicalWrite);
      Object.defineProperty(w,'localStorage',{value:l,writable:false,configurable:false});
      Object.defineProperty(w,'sessionStorage',{value:s,writable:false,configurable:false});
      if(w.localStorage!==l||w.sessionStorage!==s)blocked();
      // Validate existing canonical state before the app loader reads it. No
      // migration or silent replacement when the current save is malformed.
      const raw=l.getItem(KEY);if(raw!==null&&!rawMatches(JSON.parse(raw),p))blocked();
      timer=w.setTimeout(heartbeat,4000);
      // The Web Locks callback remains pending for the full writer lifecycle.
      resolve();await new Promise(r=>{releaseLock=r;if(stopped)r();});
     }catch(e){fence(e.message||'Подключение не подтверждено.',e.demoAction||'retry');reject(e);}
    }).catch(reject);
   });
   function transact(fn){
    if(!owned()||!initialized||permit!==0||typeof fn!=='function')blocked();
    permit++;
    try{const out=fn();if(out&&typeof out.then==='function')blocked();return out;}finally{permit--;}
   }
   const runtime=Object.freeze({
    mode:MODE,profile:p,owned,canonicalWrite,stop:fence,legacyAllowed:()=>false,
    initialize(D){
     if(initialized||!owned())blocked();
     const raw=w.localStorage.getItem(KEY);
     if(raw!==null){if(!D.load()||!rawMatches(D.S,p))blocked();initialized=true;return true;}
     permit++;
     try{
      const data=JSON.parse(JSON.stringify({rules:D.S.rules,states:D.S.states||{},sig:D.rulesSig()}));
      if(p.role==='gm'){
       D.S.chars=[];D.S.rooms=[{id:p.scope.campaignId,code:p.code,name:'Синтетическая казна',players:p.members.map(m=>({did:m.did,heroId:m.heroId,heroName:m.heroId,build:281,heroRights:{gear:true}})),npcs:[],battleVisible:false,rulesRev:1,rulesData:data,publicRev:0,publicData:{notes:'',chronicle:[]}}];
      }else{
       const c=D.norm(D.mk());c.id=p.heroId;c.name=p.heroId;c.notes='PRIVATE-'+p.heroId;c.rulesSig=data.sig;c.money=20;c.locked=true;D.S.chars=[c];D.S.rooms=[];
       const room={code:p.code,roomId:p.scope.campaignId,masterDid:p.masterDid,name:'Синтетическая казна',masterBuild:281,rulesData:data,rulesRev:1,rulesHave:1};
       if(!D.bindCampaignHero(c,room))blocked();
      }
      if(!rawMatches(D.S,p)||!D.save())blocked();
      initialized=true;return true;
     }finally{permit--;}
    },
    async mount(D){if(!owned()||!initialized||mounted){fence();blocked();}mounted=true;
     try{
      const mod=await import('./runtime-game.mjs');if(!owned())blocked();
      return mod.mountCampaign({D,root:w,runtime,transact,setUIAllowed:f=>{uiAllowed=f;}});
     }catch(e){fence('Локальный игровой режим заблокирован: '+e.message);throw e;}
    },
    request
   });
   // Non-writable marker, only after successful authenticated bootstrap/lock.
   Object.defineProperty(w,'SW_CLOUD_RUNTIME',{value:runtime,writable:false,configurable:false});
   // Block mutation/UI events until the explicit scoped screen has mounted.
   for(const event of ['click','dblclick','change','input','keydown','submit','drop','paste']){
    w.document.addEventListener(event,e=>{if(e.type==='click'&&e.target?.id==='demo-retry')return;if(owned()&&uiAllowed(e))return;e.preventDefault();e.stopImmediatePropagation();},{capture:true});
   }
   return runtime;
  }catch(e){fence(e.message||'Локальное демо не открыто.',e.demoAction||'retry');throw e;}
 }
 if(typeof module==='object'&&module.exports)module.exports={start,validate,facade,rawMatches};
 else Object.defineProperty(root,'SW_DEMO_BOOT',{value:start(root),writable:false,configurable:false});
})(typeof window==='undefined'?globalThis:window);
