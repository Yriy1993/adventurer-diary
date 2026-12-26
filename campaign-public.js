/* b199: campaign-owned public records, independent from personal character notes.
   The host's existing room.publicData is canonical; guests keep its last snapshot.
   Existing net.js publicGet/publicPart handles distribution. Only explicit submissions
   enter the operation journal; local drafts are never included in a snapshot. */
(function(){
  'use strict';
  var D=window.SW,A=D.act,esc=D.esc,cp=D.cp,MAX_ROWS=30,MAX_RECEIPTS=2000,MAX_WIRE=60000,MAX_DRAFTS=80;
  var DRAFT_KEY='sw.campaign.public.drafts.v1',UI_KEY='sw.campaign.public.ui.v1',authorMaster='@master',compose=null,sent=Object.create(null),ui=null;
  var kinds=['notes','chronicle'],actions=['create','edit','delete'];
  function arr(x){return Array.isArray(x)?x:[];}
  function obj(x){return x&&typeof x==='object'&&!Array.isArray(x);}
  function uid(){return String(D.uid());}
  function idOK(s){return typeof s==='string'&&s.length>0&&s.length<=80&&/^[A-Za-z0-9_.:-]+$/.test(s);}
  function validInt(x){return Number.isSafeInteger(x)&&x>=0;}
  function textOK(s,n){return typeof s==='string'&&s.length<=n;}
  function authorOK(s){return s===authorMaster||typeof s==='string'&&s.startsWith('guest:')&&s.length<=86;}
  function actorId(did){return did===null?authorMaster:'guest:'+did;}
  function guestApi(){return D.net&&D.net.online;}
  function hostRoom(id){return arr(D.S.rooms).find(function(r){return r&&r.id===id;});}
  function guestRoom(code){var api=guestApi();return api&&api.campaigns&&api.campaigns().find(function(r){return r.code===code;});}
  function context(role,id){
    var r=role==='host'?hostRoom(id):role==='guest'?guestRoom(id):null;
    if(!r||role==='host'&&D.netIsGuest&&D.netIsGuest()||role==='guest'&&!D.campaignKey(r))return null;
    return {role:role,r:r,id:id,key:role+':'+(role==='host'?r.id:D.campaignKey(r))};
  }
  function guestDid(){var api=guestApi();return api&&api.selfDid?api.selfDid():'';}
  function canSend(x){var a=guestApi();return x.role==='host'||!!(a&&a.state&&a.state.active&&a.state.role==='guest'&&a.state.code===x.r.code&&a.state.masterDid===x.r.masterDid&&Number(x.r.masterBuild)>=199&&a.publicReady&&a.publicReady(x.r));}
  function legacyEntry(s){return {id:'legacy-notes',title:'Общие заметки',text:s,authorId:authorMaster,author:'Мастер (старые записи)',at:0,ut:0,rev:1,gameDate:''};}
  function normalizedEntry(x,kind){
    if(!obj(x)||!idOK(x.id)||!textOK(x.text,kind==='notes'?2000:600)||!textOK(x.title==null?'':x.title,80)||x.gameDate!=null&&!textOK(x.gameDate,80))return null;
    var legacy=x.authorId==null&&x.rev==null;
    if(!legacy&&(!authorOK(x.authorId)||!textOK(x.author,80)||!validInt(x.rev)||!x.rev||!validInt(x.at)||!validInt(x.ut)))return null;
    var at=validInt(x.at)?x.at:0;
    return {id:x.id,title:x.title||'',text:x.text,authorId:legacy?authorMaster:x.authorId,author:legacy?'Мастер (старые записи)':x.author||'Участник',at:at,ut:legacy?at:x.ut,rev:legacy?1:x.rev,gameDate:textOK(x.gameDate,80)?x.gameDate:''};
  }
  // Old "notes" string is migrated into exactly one record, with its text intact.
  // Never truncate an authoritative existing record. Malformed old records block
  // a write instead of being silently dropped. Wire notes is a compatibility view.
  D.publicNormalize=function(raw,wire){
    if(raw==null)raw={notes:'',chronicle:[]};
    if(!obj(raw)||raw.notes!=null&&typeof raw.notes!=='string'||raw.notesEntries!=null&&!Array.isArray(raw.notesEntries)||raw.chronicle!=null&&!Array.isArray(raw.chronicle))return null;
    var notes=Array.isArray(raw.notesEntries)?raw.notesEntries:raw.notes?[legacyEntry(raw.notes)]:[],chrono=arr(raw.chronicle),seen=new Set(),out={notes:'',notesEntries:[],chronicle:[]};
    if(notes.length+chrono.length>1000)return null;
    for(var i=0;i<notes.length+chrono.length;i++){
      var kind=i<notes.length?'notes':'chronicle',x=normalizedEntry(i<notes.length?notes[i]:chrono[i-notes.length],kind);
      if(!x||seen.has(x.id))return null;seen.add(x.id);out[kind==='notes'?'notesEntries':'chronicle'].push(x);
    }
    if(wire)out.notes=out.notesEntries.map(function(x){return (x.id==='legacy-notes'?'':x.title?x.title+'\n':'')+x.text;}).join('\n\n').slice(0,2000);
    return out;
  };
  function byteCount(x){try{return new TextEncoder().encode(JSON.stringify(x)).length;}catch(e){return Infinity;}}
  D.publicWireData=function(raw){var x=D.publicNormalize(raw,true);return x&&byteCount(x)<=MAX_WIRE?x:null;};
  function rowsOf(data,kind){return data[kind==='notes'?'notesEntries':'chronicle'];}
  function findEntry(r,kind,id){var data=D.publicNormalize(r.publicData,false);return data&&rowsOf(data,kind).find(function(x){return x.id===id;});}
  function canEdit(role,x){return role==='host'||!!(guestDid()&&x.authorId===actorId(guestDid()));}
  function result(status,rev,version,entry){return {status:status,revision:validInt(rev)?rev:0,version:validInt(version)?version:0,entry:entry||''};}
  D.publicCommandValid=function(cmd){return obj(cmd)&&idOK(cmd.id)&&idOK(cmd.entry)&&kinds.includes(cmd.kind)&&actions.includes(cmd.action)&&validInt(cmd.expected)&&(cmd.action==='create'?cmd.expected===0&&cmd.entry===cmd.id:cmd.expected>0)&&(cmd.action==='delete'||textOK(cmd.title,80)&&textOK(cmd.text,2000)&&!!cmd.text.trim()&&textOK(cmd.gameDate,80));};
  function notifyChanged(r){
    try{var api=guestApi();if(api&&api.state&&api.state.active&&api.state.role==='host'&&D.net.state.room===r.id&&api.campaignChanged)api.campaignChanged();}catch(e){}
    try{if(D.refreshPublicPanels)D.refreshPublicPanels();}catch(e){}
  }
  D.publicCommandFits=function(r,cmd){
    var payload=JSON.stringify({roomId:r.roomId,cmd:cmd});if(byteCount({roomId:r.roomId,cmd:cmd})>2560)return false;
    // Include JSON escaping of the inner text, AES-GCM tag and base64 expansion.
    var envelope={p:'m1',id:'x'.repeat(80),t:'publicEdit',from:'x'.repeat(80),to:'x'.repeat(80),ts:9999999999999,pts:null,name:'',text:payload};
    return 4*Math.ceil((byteCount(envelope)+16)/3)+64<=3900;
  };
  // did=null is the local master path, never a value read from a guest packet.
  // Wire callers obtain did from the authenticated current room member.
  D.publicApply=function(r,did,cmd){
    var master=did===null,rev=r&&r.publicRev||0;
    if(!r||!validInt(rev)||hostRoom(r.id)!==r||master&&D.netIsGuest&&D.netIsGuest()||!master&&(typeof did!=='string'||!did||did.length>80))return result('denied',rev);
    var member=master?null:arr(r.players).find(function(p){return p&&p.did===did;});
    if(!master&&!member)return result('denied',rev);
    if(!D.publicCommandValid(cmd))return result('invalid',rev);
    var actor=actorId(did),receipts=r.publicReceipts;
    if(receipts!=null&&!Array.isArray(receipts))return result('invalid',rev);
    receipts=arr(receipts);
    var previous=receipts.find(function(x){return x&&x.actor===actor&&x.id===cmd.id;});
    if(previous)return previous.result?cp(previous.result):result('invalid',rev);
    if(receipts.length>=MAX_RECEIPTS)return result('journalFull',rev);
    var data=D.publicNormalize(r.publicData,false);
    if(!data)return result('invalid',rev);
    var rows=rowsOf(data,cmd.kind),existing=rows.find(function(x){return x.id===cmd.entry;}),status='applied',version=existing?existing.rev:0,now=Date.now();
    if(cmd.action==='create'){
      if(data.notesEntries.concat(data.chronicle).some(function(x){return x.id===cmd.entry;}))status='conflict';
      else if(rows.length>=MAX_ROWS)status='limit';
      else if(cmd.text.length>600)status='limit';
      else{version=1;rows.push({id:cmd.entry,title:cmd.title.trim(),text:cmd.text,authorId:actor,author:master?'Мастер':String(member.name||member.heroName||'Игрок').slice(0,80),at:now,ut:now,rev:1,gameDate:cmd.gameDate.trim()});}
    }else if(!existing)status='conflict';
    else if(!master&&existing.authorId!==actor)status='denied';
    else if(existing.rev!==cmd.expected)status='conflict';
    else if(cmd.action==='delete'){rows.splice(rows.indexOf(existing),1);version=existing.rev+1;}
    else if(cmd.text.length>(master&&cmd.kind==='notes'&&existing.id==='legacy-notes'?2000:600)||existing.rev>=Number.MAX_SAFE_INTEGER-1)status='limit';
    else{existing.title=cmd.title.trim();existing.text=cmd.text;existing.gameDate=cmd.gameDate.trim();existing.ut=Math.max(now,existing.ut+1);version=++existing.rev;}
    if(status==='applied'&&!D.publicWireData(data))status='limit';
    var next=status==='applied'?Math.max(now,(validInt(rev)?rev:0)+1):rev,reply=result(status,next,version,cmd.entry);
    var oldData=r.publicData,oldReceipts=r.publicReceipts,oldRev=r.publicRev;
    r.publicReceipts=receipts.concat([{actor:actor,id:cmd.id,result:reply}]);
    if(status==='applied'){r.publicData=data;r.publicRev=next;}
    var saved=false;try{saved=D.save()===true;}catch(e){}
    if(!saved){r.publicData=oldData;r.publicReceipts=oldReceipts;r.publicRev=oldRev;return result('storage',rev,version,cmd.entry);}
    if(status==='applied')notifyChanged(r);
    return cp(reply);
  };
  function readDrafts(){try{var raw=localStorage.getItem(DRAFT_KEY),v=raw?JSON.parse(raw):[];return Array.isArray(v)?v:null;}catch(e){return null;}}
  function storeDrafts(rows){try{localStorage.setItem(DRAFT_KEY,JSON.stringify(rows));return true;}catch(e){return false;}}
  function draftFor(key,id){return arr(readDrafts()).find(function(d){return d&&d.key===key&&d.id===id;});}
  function putDraft(d){var rows=readDrafts();if(!rows)return false;var i=rows.findIndex(function(x){return x&&x.key===d.key&&x.id===d.id;});if(i<0){if(rows.length>=MAX_DRAFTS)return false;rows.push(cp(d));}else rows[i]=cp(d);return storeDrafts(rows);}
  function dropDraft(d){var rows=readDrafts();return !!rows&&storeDrafts(rows.filter(function(x){return !x||x.key!==d.key||x.id!==d.id;}));}
  D.publicDrafts=function(key){return cp(arr(readDrafts()).filter(function(d){return d&&d.key===key;}));};
  function draftContext(d){if(!d)return null;var x=context(d.role,d.scope);return x&&x.key===d.key?x:null;}
  function draftCommand(d){return {id:d.id,entry:d.entry,kind:d.kind,action:d.action,expected:d.expected,title:d.title,text:d.text,gameDate:d.gameDate};}
  function statusText(s){return ({editing:'Локальный черновик',offline:'Сохранено локально · нет связи',pending:'Ожидает подтверждения мастера',conflict:'Конфликт версий · текст сохранён',denied:'Недостаточно прав · текст сохранён',storage:'Не удалось сохранить у мастера',limit:'Достигнут лимит записей/объёма',journalFull:'Журнал операций заполнен',invalid:'Запись или данные недопустимы'})[s]||'Черновик';}
  function refresh(){if(D.refreshPublicPanels)D.refreshPublicPanels();}
  function settle(d,v){
    if(!v||!['applied','conflict','denied','storage','limit','journalFull','invalid'].includes(v.status))return;
    if(v.status==='applied'){if(dropDraft(d)){delete sent[d.key+'|'+d.id];D.toast('Общая запись сохранена мастером','ok');}else D.toast('Запись сохранена; не удалось убрать локальный черновик','err');}
    else{d.status=v.status;d.reply=v;if(!putDraft(d))D.toast('Не удалось сохранить состояние черновика','err');else D.toast(statusText(v.status),'i');}
    refresh();
  }
  D.publicAck=function(r,v){if(!r||!v||!idOK(v.id)||!obj(v.result))return false;var x=context('guest',r.code),d=x&&draftFor(x.key,v.id);if(!d||!['pending','storage'].includes(d.status)||!['applied','conflict','denied','storage','limit','journalFull','invalid'].includes(v.result.status)||v.result.entry&&v.result.entry!==d.entry||!validInt(v.result.revision)||!validInt(v.result.version))return false;settle(d,v.result);return true;};
  function sendPending(d,x){
    var api=guestApi();if(!x||!canSend(x)||d.status!=='pending'||!api||!api.publicEdit)return false;
    var k=x.key+'|'+d.id;if(sent[k]&&Date.now()-sent[k]<8000)return false;sent[k]=Date.now();
    Promise.resolve(api.publicEdit(x.r,draftCommand(d))).catch(function(){return false;});return true;
  }
  D.publicRetryPending=function(){var api=guestApi();if(!api||!api.state||!api.state.active||api.state.role!=='guest')return;arr(readDrafts()).filter(function(d){var x=d&&d.role==='guest'&&d.status==='pending'&&draftContext(d);return x&&canSend(x);}).slice(0,8).forEach(function(d){sendPending(d,draftContext(d));});};
  function localDraft(x,kind,action,entry){
    var id=uid();return {id:id,entry:entry?entry.id:id,key:x.key,role:x.role,scope:x.id,kind:kind,action:action,expected:entry?entry.rev:0,title:entry?entry.title:'',text:entry?entry.text:'',gameDate:entry?entry.gameDate:'',status:'editing',at:Date.now()};
  }
  function renewedDraft(d){var fresh=cp(d);fresh.id=uid();if(fresh.action==='create')fresh.entry=fresh.id;fresh.status='editing';delete fresh.reply;return fresh;}
  function submit(d,x,retrySame){
    var old=null;
    if(!retrySame&&['denied','limit','journalFull','invalid'].includes(d.status)){old=cp(d);d=renewedDraft(d);}
    if(!D.publicCommandValid(draftCommand(d))){D.toast('Введите текст записи','err');return false;}
    if(x.role==='guest'&&!D.publicCommandFits(x.r,draftCommand(d))){D.toast('Слишком много текста для сетевой операции; сократите запись','err');return false;}
    if(x.role==='guest'&&!canSend(x)){if(retrySame){D.toast('Нет связи с мастером, запрос сохранён','i');return false;}d.status='offline';if(!putDraft(d)){D.toast('Не удалось сохранить локальный черновик','err');return false;}if(old)dropDraft(old);D.toast('Сохранено локально. Подключитесь, чтобы отправить','i');refresh();return true;}
    d.status='pending';delete d.reply;if(!putDraft(d)){D.toast('Не удалось сохранить черновик, операция не отправлена','err');return false;}if(old)dropDraft(old);
    if(x.role==='host')settle(d,D.publicApply(x.r,null,draftCommand(d)));
    else{sendPending(d,x);D.toast('Запрос в очереди до подтверждения мастера','i');refresh();}
    return true;
  }
  function uiRead(){if(ui)return ui;try{ui=JSON.parse(localStorage.getItem(UI_KEY)||'{}')||{};}catch(e){ui={};}if(!obj(ui))ui={};return ui;}
  function searchKey(x,kind){return x.key+'|'+kind;}
  function searchValue(x,kind){var q=uiRead()[searchKey(x,kind)];return typeof q==='string'?q:'';}
  function searchSet(x,kind,q){uiRead()[searchKey(x,kind)]=q.slice(0,100);try{localStorage.setItem(UI_KEY,JSON.stringify(uiRead()));}catch(e){}}
  function attrs(x,kind,id){return ' data-role="'+x.role+'" data-room="'+esc(x.id)+'" data-kind="'+kind+'"'+(id?' data-id="'+esc(id)+'"':'');}
  function btn(a,label,x,kind,id,cls){return '<button class="btn '+(cls||'bo')+' sm" data-a="'+a+'"'+attrs(x,kind,id)+'>'+esc(label)+'</button>';}
  function stamp(n){return n?new Date(n).toLocaleString('ru-RU'):'дата неизвестна';}
  function listHtml(x,kind){
    var data=D.publicNormalize(x.r.publicData,false);if(!data)return '<p class="sub">Старые записи требуют проверки. Изменения заблокированы; данные не удалены.</p>';
    var q=searchValue(x,kind).trim().toLowerCase(),rows=rowsOf(data,kind).slice().sort(function(a,b){return b.at-a.at;});
    if(q)rows=rows.filter(function(n){return (n.title+' '+n.text+' '+n.author+' '+n.gameDate).toLowerCase().includes(q);});
    return rows.map(function(n){var body='<p class="sub">'+esc(n.author)+' · '+esc(stamp(n.at))+(n.ut!==n.at?' · изменено '+esc(stamp(n.ut)):'')+(n.gameDate?' · игровая дата '+esc(n.gameDate):'')+'</p><div class="net-public-text">'+esc(n.text)+'</div>';
      if(canEdit(x.role,n))body+='<div class="net-campaign-actions">'+btn('publicEdit','Правка',x,kind,n.id)+btn('publicDelete','Удалить',x,kind,n.id,'bd')+'</div>';
      return D.foldBlock('public:'+x.key+'|'+kind+'|'+n.id,n.title||'Без названия',body,false,n.author+' · '+stamp(n.at),'public-entry',!!q);
    }).join('')||'<p class="sub">'+(q?'Нет совпадений.':'Пока нет записей.')+'</p>';
  }
  function draftsHtml(x,kind){
    var rows=readDrafts();if(!rows)return '<p class="sub">Не удалось прочитать локальные черновики. Публикация заблокирована до восстановления.</p>';
    return rows.filter(function(d){return d&&d.key===x.key&&d.kind===kind;}).map(function(d){
      var pending=['pending','storage'].includes(d.status),current=d.status==='conflict'&&findEntry(x.r,kind,d.entry);
      return '<div class="public-draft"><b>'+esc(d.title||'Черновик')+'</b><small>'+esc(statusText(d.status))+'</small>'+
      (current?'<small>Актуальная версия '+current.rev+': '+esc(current.text.slice(0,130))+'</small>':'')+
      '<div class="net-campaign-actions">'+btn('publicDraftOpen',pending?'Посмотреть':'Открыть',x,kind,d.id)+(pending||d.status==='storage'?btn('publicDraftRetry','Повторить отправку',x,kind,d.id):'')+
      (!pending?btn('publicDraftDiscard','Удалить черновик',x,kind,d.id,'bd'):'')+'</div></div>';
    }).join('');
  }
  function panelStatus(x){return 'Видят участники этой кампании. '+(!canSend(x)?'Последний сохранённый снимок; изменения можно оставить черновиком.':x.role==='guest'&&x.r.publicHave!==x.r.publicRev?'Ожидаем актуальный снимок; сохранение проверит версию.':'Сохранение подтверждает мастер.');}
  D.publicPanel=function(r,role,kind){var x=context(role,role==='host'?r.id:r.code);if(!x||!kinds.includes(kind))return '';
    var data=D.publicNormalize(x.r.publicData,false),count=data?rowsOf(data,kind).length:0,on=canSend(x);
    return '<div class="public-panel" data-public-panel="'+esc(x.key)+'" data-role="'+role+'" data-room="'+esc(x.id)+'" data-kind="'+kind+'">'+
      '<div class="ph"><h3>'+(kind==='notes'?'Общие заметки':'Хроника')+'</h3><span class="sub" data-public-count>'+count+'/'+MAX_ROWS+'</span><button class="btn bg sm" data-a="publicNew"'+attrs(x,kind,null)+(data&&count<MAX_ROWS?'':' disabled')+'>Добавить</button>'+'</div>'+
      '<p class="sub" data-public-status>'+esc(panelStatus(x))+'</p>'+
      '<label class="sr">'+D.ic('search')+'<input data-public-search placeholder="Поиск по тексту, автору, дате…" value="'+esc(searchValue(x,kind))+'"></label>'+
      '<div data-public-list>'+listHtml(x,kind)+'</div><div data-public-drafts>'+draftsHtml(x,kind)+'</div></div>';
  };
  D.refreshPublicPanels=function(){document.querySelectorAll('.public-panel').forEach(function(el){var x=context(el.dataset.role,el.dataset.room),kind=el.dataset.kind;if(!x||x.key!==el.dataset.publicPanel)return;var a=el.querySelector('[data-public-list]'),b=el.querySelector('[data-public-drafts]'),h=listHtml(x,kind),d=draftsHtml(x,kind),data=D.publicNormalize(x.r.publicData,false),count=data?rowsOf(data,kind).length:0,c=el.querySelector('[data-public-count]'),add=el.querySelector('[data-a="publicNew"]');var status=el.querySelector('[data-public-status]');if(status)status.textContent=panelStatus(x);if(c)c.textContent=count+'/'+MAX_ROWS;if(add)add.disabled=!data||count>=MAX_ROWS;if(a&&a._html!==h){a.innerHTML=h;a._html=h;}if(b&&b._html!==d){b.innerHTML=d;b._html=d;}});};
  function formDraft(){if(!compose)return null;var title=document.getElementById('public-title'),text=document.getElementById('public-text'),date=document.getElementById('public-game-date');if(title&&text&&date&&!['pending','storage'].includes(compose.status)){compose.title=title.value;compose.text=text.value;compose.gameDate=date.value;}return compose;}
  function editModal(d,x){
    compose=cp(d);
    var readonly=['pending','storage'].includes(d.status),current=d.status==='conflict'&&findEntry(x.r,d.kind,d.entry),limit=x.role==='host'&&d.kind==='notes'&&d.entry==='legacy-notes'?2000:600;
    var hint=d.action==='delete'?'Черновик удаления общей записи. Подтверждение удалит её у всех участников.':readonly?'Запрос ожидает окончательного подтверждения. До ответа его нельзя менять.':d.status==='conflict'?'Версия изменилась. Ваш текст сохранён; сравните его с актуальной записью.':'Запись станет общей только после явного сохранения.';
    var body='<p class="sub">'+esc(hint)+'</p>'+(current?'<div class="public-draft"><b>Актуальная версия '+current.rev+'</b><small>'+esc(current.title)+'</small><div class="net-public-text">'+esc(current.text)+'</div></div>':'')+
      '<div class="fld"><label>Название</label><input id="public-title" maxlength="80" value="'+esc(d.title)+'"'+(readonly?' readonly':'')+'></div>'+
      '<div class="fld"><label>Текст ('+limit+' символов)</label><textarea id="public-text" maxlength="'+limit+'" rows="7"'+(readonly?' readonly':'')+'>'+esc(d.text)+'</textarea></div>'+
      '<div class="fld"><label>Игровая дата (необязательно)</label><input id="public-game-date" maxlength="80" value="'+esc(d.gameDate)+'"'+(readonly?' readonly':'')+'></div><p class="sub">'+esc(statusText(d.status))+'</p>';
    var foot='<button class="btn bo" data-a="netnoticereturn">Закрыть</button>';
    if(!readonly)foot+=d.status==='conflict'?'<button class="btn bo" data-a="publicRebase">'+(current?'Взять актуальную версию за основу':'Сохранить как новую')+'</button>':'<button class="btn bg" data-a="publicSubmit">'+(canSend(x)?d.action==='delete'?'Подтвердить удаление':'Сохранить':'Сохранить черновик')+'</button>';
    D.campaignPublicModal(D.mh(d.kind==='notes'?'Общая заметка':'Событие хроники',body,foot));
  }
  function openFromEl(el){return el&&context(el.dataset.role,el.dataset.room);}
  A.publicNew=function(id,el){var x=openFromEl(el),kind=el&&el.dataset.kind;if(!x||!kinds.includes(kind)||!readDrafts()||readDrafts().length>=MAX_DRAFTS){D.toast('Нет места для нового черновика или кампания недоступна','err');return;}editModal(localDraft(x,kind,'create',null),x);};
  A.publicEdit=function(id,el){var x=openFromEl(el),kind=el&&el.dataset.kind,n=x&&kinds.includes(kind)&&findEntry(x.r,kind,id);if(!n||!canEdit(x.role,n))return;editModal(localDraft(x,kind,'edit',n),x);};
  A.publicDelete=function(id,el){var x=openFromEl(el),kind=el&&el.dataset.kind,n=x&&kinds.includes(kind)&&findEntry(x.r,kind,id);if(!n||!canEdit(x.role,n))return;var d=localDraft(x,kind,'delete',n);D.confirmBox('Удалить общую запись?',n.title||'Без названия',function(){var live=draftContext(d);if(live)submit(d,live);},null,'Удалить');};
  A.publicDraftOpen=function(id,el){var x=openFromEl(el),d=x&&draftFor(x.key,id);if(d)editModal(d,x);};
  A.publicDraftRetry=function(id,el){var x=openFromEl(el),d=x&&draftFor(x.key,id);if(!d||!['pending','storage'].includes(d.status))return;if(d.status==='pending'){if(x.role==='host')settle(d,D.publicApply(x.r,null,draftCommand(d)));else if(canSend(x)){delete sent[x.key+'|'+d.id];sendPending(d,x);}else D.toast('Нет связи с мастером, запрос сохранён','i');}else submit(d,x,true);};
  A.publicDraftDiscard=function(id,el){var x=openFromEl(el),d=x&&draftFor(x.key,id);if(!d||['pending','storage'].includes(d.status))return;D.confirmBox('Удалить локальный черновик?',d.title||'Без названия',function(){if(dropDraft(d))refresh();},null,'Удалить');};
  A.publicSubmit=function(){var d=formDraft(),x=draftContext(d);if(!d||!x||['pending','storage','conflict'].includes(d.status))return;if(submit(d,x)){compose=null;A.netnoticereturn();refresh();}};
  A.publicRebase=function(){var d=formDraft(),x=draftContext(d);if(!d||!x||d.status!=='conflict')return;if(x.role==='guest'&&x.r.publicHave!==x.r.publicRev){D.toast('Дождитесь актуального снимка кампании','i');return;}var old=cp(d),n=findEntry(x.r,d.kind,d.entry);if(n&&!canEdit(x.role,n)){D.toast('Нет прав на актуальную запись','err');return;}
    var fresh=cp(d);fresh.id=uid();fresh.status='editing';delete fresh.reply;fresh.expected=n?n.rev:0;fresh.action=n?d.action==='delete'?'delete':'edit':'create';if(!n)fresh.entry=fresh.id;
    // Save replacement before removing the conflicting draft; never overwrite it on failure.
    if(!putDraft(fresh)){D.toast('Не удалось сохранить обновлённый черновик','err');return;}dropDraft(old);A.netnoticereturn();editModal(fresh,x);
  };
  document.addEventListener('input',function(e){
    var el=e.target;if(!el)return;
    if(el.matches&&el.matches('[data-public-search]')){var p=el.closest('.public-panel'),x=p&&context(p.dataset.role,p.dataset.room);if(x){searchSet(x,p.dataset.kind,el.value);var a=p.querySelector('[data-public-list]');if(a)a.innerHTML=listHtml(x,p.dataset.kind);}return;}
    if(['public-title','public-text','public-game-date'].includes(el.id)){
      var d=formDraft();if(!d||['pending','storage'].includes(d.status))return;
      if(['denied','limit','journalFull','invalid'].includes(d.status)){var old=cp(d),fresh=renewedDraft(d);if(putDraft(fresh)){dropDraft(old);compose=fresh;return;}D.toast('Локальный черновик не сохранён: проверьте свободное место','err');return;}
      if(!putDraft(d))D.toast('Локальный черновик не сохранён: проверьте свободное место','err');
    }
  },true);
  // b200: both entry points share a category selector; private data is never
  // converted to a public record. The selected campaign is explicit in the diary.
  var noteKinds=['personal','notes','chronicle'];
  function notesChoice(){var k=uiRead().notesCategory;return noteKinds.includes(k)?k:'personal';}
  function notesUiSet(key,value){uiRead()[key]=value;try{localStorage.setItem(UI_KEY,JSON.stringify(uiRead()));}catch(e){}}
  function notesTabs(){
    var k=notesChoice(),labels=['Личные','Общие','Хроника'];
    return '<nav class="notes-category-tabs" aria-label="Категории заметок">'+noteKinds.map(function(v,i){
      return '<button class="btn '+(v===k?'bg':'bo')+' sm" data-a="notesCategory" data-kind="'+v+'" aria-pressed="'+(v===k)+'">'+labels[i]+'</button>';
    }).join('')+'</nav>';
  }
  function heroContext(c){
    if(c&&c.campaign&&c.campaign.key){var api=guestApi(),r=api&&api.campaigns&&api.campaigns().find(function(x){return D.campaignHero(x)===c;});return r&&context('guest',r.code);}
    if(c&&D.localCampaignRooms){var rooms=D.localCampaignRooms(c);if(rooms.length===1)return context('host',rooms[0].id);}
    return null;
  }
  function diaryContexts(){
    var api=guestApi(),all=arr(D.S.rooms).map(function(r){return r&&context('host',r.id);}).concat(arr(api&&api.campaigns&&api.campaigns()).map(function(r){return r&&context('guest',r.code);}));
    return all.filter(function(x,i){return x&&all.findIndex(function(y){return y&&y.key===x.key;})===i;});
  }
  function diaryContext(){
    var choices=diaryContexts(),saved=uiRead().notesCampaign,x=choices.find(function(y){return y.key===saved;}),hero=heroContext(D.cur()||D.get(D.ui.lastCharId));
    if(!saved&&!x&&hero)x=choices.find(function(y){return y.key===hero.key;});
    if(!saved&&!x&&choices.length===1)x=choices[0];
    return {choices:choices,x:x||null};
  }
  function campaignPicker(info){
    if(!info.choices.length)return '';
    return '<label class="notes-campaign-picker">Кампания<select data-notes-campaign aria-label="Кампания для общих записей"><option value="">Выберите кампанию</option>'+info.choices.map(function(x){
      return '<option value="'+esc(x.key)+'"'+(info.x&&x.key===info.x.key?' selected':'')+'>'+esc((x.r.name||'Кампания')+' · '+(x.role==='host'?'Мастер':'Игрок')+' · '+(x.r.code||x.id))+'</option>';
    }).join('')+'</select></label>';
  }
  function sharedNotes(x,k){return x?D.publicPanel(x.r,x.role,k):'<p class="sub notes-empty">Общие записи доступны в кампании. '+(D.ui.v==='notes'?(diaryContexts().length?'Выберите кампанию выше.':'Сначала создайте кампанию или присоединитесь к ней.'):'У этого героя нет однозначной привязки к кампании.')+'</p>';}
  A.notesCategory=function(id,el){var k=el&&el.dataset.kind;if(!noteKinds.includes(k))return;notesUiSet('notesCategory',k);D.render(true);};
  document.addEventListener('change',function(e){
    var el=e.target;if(!el||!el.matches||!el.matches('[data-notes-campaign]'))return;
    if(!el.value||diaryContexts().some(function(x){return x.key===el.value;})){notesUiSet('notesCampaign',el.value||'none');D.render(true);}
  },true);
  // Opening/creating a private record always opens the private editor, never
  // silently publishes it even if the last selected category was shared.
  if(D.noteNew){var oldNoteNew=D.noteNew;D.noteNew=function(){notesUiSet('notesCategory','personal');return oldNoteNew.apply(D,arguments);};}
  if(A.noteopen){var oldNoteOpen=A.noteopen;A.noteopen=function(){notesUiSet('notesCategory','personal');return oldNoteOpen.apply(A,arguments);};}
  if(D.views&&D.views.notes){var personalDiary=D.views.notes;D.views.notes=function(){
    var k=notesChoice();
    if(k==='personal')return '<div class="notes-ui notes-diary">'+notesTabs()+personalDiary()+'</div>';
    var info=diaryContext();
    return '<div class="notes-ui notes-diary">'+notesTabs()+'<h1 class="big">Заметки</h1>'+campaignPicker(info)+sharedNotes(info.x,k)+'</div>';
  };}
  if(D.tabs&&D.tabs.nt){var personalNotes=D.tabs.nt.f;D.tabs.nt.f=function(c,d){
    var k=notesChoice();
    return '<div class="notes-ui notes-sheet">'+notesTabs()+(k==='personal'?'<p class="sub">Личные заметки остаются только на этом устройстве.</p>'+personalNotes(c,d):sharedNotes(heroContext(c),k))+'</div>';
  };}
})();
