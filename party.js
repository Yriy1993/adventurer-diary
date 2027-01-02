/* b195: campaign property, common transport and master operations. The master owns the ledger; guests persist an outbox
   and delivery receipts with their sheets. Never infer a successful transfer
   from transport delivery. A rejected transfer remains recoverable. */
(function(){
  'use strict';
  var D=window.SW,A=D.act,esc=D.esc,cp=D.cp,MASTER='@master',SIZES=['xs','s','m','l','xl'];
  function obj(x){return x&&typeof x==='object'&&!Array.isArray(x);}
  function arr(x){return Array.isArray(x)?x:[];}
  function validId(x){return typeof x==='string'&&x.length>0&&x.length<=100;}
  function positive(n){return Number.isSafeInteger(n)&&n>0;}
  function nonnegative(n){return Number.isSafeInteger(n)&&n>=0;}
  function key(r){return D.campaignKey(r);}
  function now(){return Date.now();}
  function uid(){return D.uid()+'-'+Math.random().toString(36).slice(2,10);}
  function api(){return D.campaignTransport?D.campaignTransport():D.net&&D.net.online;}
  function say(s,k){if(D.toast)D.toast(s,k||'i');}
  function campInputFocused(){
    var el=document.activeElement;
    return !!(el&&el.matches&&el.matches('.camp-board215 input, .camp-board215 select, .camp-board215 textarea'));
  }
  function repaint(){
    var c=D.cur();
    if(D.ui.v!=='editor'||!c||!['bag','shop','veh','camp'].includes(D.ui.tab))return;
    if(D.ui.tab==='camp'&&campInputFocused()){D.ui.campDirtyHero=c.id;return;}
    var open=D.ui.tab==='camp'&&document.querySelector&&document.querySelector('.camp-create215[open]');
    D.ui.campDirtyHero='';
    D.render(true);
    if(open){var fresh=document.querySelector('.camp-create215');if(fresh)fresh.open=true;}
  }
  document.addEventListener('focusout',function(){
    if(!D.ui.campDirtyHero)return;
    setTimeout(function(){
      var c=D.cur();
      if(c&&c.id===D.ui.campDirtyHero&&D.ui.v==='editor'&&D.ui.tab==='camp'&&!campInputFocused())repaint();
    },120);
  });
  function write(fn,barrier){
    if(window.SW_CLOUD_RUNTIME&&!window.SW_CLOUD_RUNTIME.canonicalWrite())return false;
    var before=cp(D.S),out,pocketChanged=0;
    try{out=fn();if(out===false){D.S=before;return false;}reconcileWounds();if(D.pocketNeedsReconcile&&(D.S.chars||[]).some(D.pocketNeedsReconcile))pocketChanged=D.pocketReconcileAll();D.smiteReconcileAll271?.();localStorage.setItem(D.KEY,JSON.stringify(D.S));}
    catch(e){D.S=before;console.warn('Party storage:',e);return false;}
    if(pocketChanged&&D.toast)D.toast('Карманы распределены; излишки в разделе восстановления','i');if(barrier!==false&&D.netCommandBarrier)D.netCommandBarrier();return out===undefined?true:out;
  }
  function blank(){return {v:1,rev:0,mode:'free',steward:'',money:0,storages:[{id:'chest',name:'Сундук отряда',kg:20,caps:{xs:null,s:null,m:6,l:2,xl:0},items:[]}],requests:[],holds:[],receipts:[],log:[]};}
  function party(r){return r&&r.party&&r.party.v===1?r.party:blank();}
  function ensure(r){if(!r.party)r.party=blank();return r.party;}
  function starter(p){var c=chest(p,'chest');return p.starter||{enabled:true,kg:c?c.kg:20,caps:cp(c?c.caps:blank().storages[0].caps)};}
  D.partyInit=ensure;
  function chest(p,id){return arr(p.storages).find(function(s){return s.id===(id||'chest');});}
  // b208: place and carrier are metadata of the existing stock ledger, not copies.
  // Undefined legacy placement remains accessible at the table. An explicit
  // unknown location is inaccessible until the master repairs it.
  function locations(p){return [{id:'field',name:'Текущее место / поле'}].concat(arr(p.locations).filter(function(x){return x&&x.id!=='field';}));}
  function siteExists(p,id){return locations(p).some(function(x){return x.id===id;});}
  var CAMP_TYPES={forest:'Лес',open:'Под открытым небом',camp:'Походный лагерь',inn:'Обычная таверна',clinic:'Лечебница'};
  function campSpec(x){if(!obj(x)||!Object.prototype.hasOwnProperty.call(CAMP_TYPES,x.type)||x.permanent!==true&&x.permanent!==false)return null;
    var name=String(x.name||CAMP_TYPES[x.type]).trim();if(!name||name.length>100)return null;
    function cost(v){return typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=1000000;}
    if(!cost(x.night)||!cost(x.food)||!['own','provided','none'].includes(x.supplies)||['sleep','healing','services'].some(function(k){return typeof x[k]!=='string'||x[k].length>300;}))return null;
    return {type:x.type,name:name,permanent:x.permanent,night:x.night,food:x.food,supplies:x.supplies,sleep:x.sleep,healing:x.healing,services:x.services,status:'active'};
  }
  // b282: geographical locations are the SAME physical site record as a camp.
  // Optional parent only points to a permanent geographical place. Legacy
  // camps, wrecks and carried/parked assets retain their existing semantics.
  function geo282(p,id){return arr(p.locations).find(z=>z.id===id&&z.geo282===true);}
  function geoPath282(p,id){
    var rows=[],seen=new Set();while(id&&id!=='field'){
      if(seen.has(id)||rows.length>=12)return null;seen.add(id);
      var z=siteRecord(p,id);if(!z||!mayEnter(p,id))return null;rows.unshift(z);
      id=z.geo282?z.parent282:'';
    }return rows;
  }
  function publicGeo282(p,id){var chain=geoPath282(p,id);return !!chain&&chain.every(z=>!z.hidden);}
  function geoReachable286(p,id){return !!geoPath282(p,id)?.every(z=>!z.closed286);}
  function geoNpcHidden286(p,site){return !!geo282(p,site)&&!publicGeo282(p,site);}
  function npcPrivate286(p,did,hero){return arr(p.npcPrivacy286).some(a=>a.did===did&&a.hero===hero&&!a.visible);}
  function npcShown286(p,did,hero){return arr(p.npcPrivacy286).some(a=>a.did===did&&a.hero===hero&&a.visible);}
  D.geoNpcHidden286=function(r,n){var p=party(r),did=n.heroId?'npc:'+n.heroId:'statnpc:'+n.id,hero=n.heroId||n.id;return geoNpcHidden286(p,present(p,did,hero))||npcPrivate286(p,did,hero);};
  function geoLabel282(p,z){var chain=z.geo282&&geoPath282(p,z.id);return chain?chain.map(x=>x.name).join(' / '):z.name;}
  var SERVICE_KINDS289=[['night','Ночлег'],['food','Питание'],['repair','Ремонт'],['healing','Лечение'],['trade','Торговля'],['storage','Хранение'],['transport','Перевозка'],['animals','Животные'],['other','Другое']];
  D.placePriceSource289=function(id){if(typeof id!=='string'||!id)return null;if(id.startsWith('veh:')){var v=D.veh(id.slice(4));return v&&Number.isFinite(v.cost)?{id,n:v.n,p:v.cost,era:v.era}:null;}return D.gd(id)||null;};
  function placeServiceSpec289(x){
    if(!obj(x)||typeof x.description!=='string'||x.description.length>1000||typeof x.npcIdea!=='string'||x.npcIdea.length>200||!Array.isArray(x.services)||x.services.length>24||new Set(x.services.map(a=>a?.id)).size!==x.services.length)return null;
    var rows=[];
    for(var a of x.services){
      if(!obj(a)||!validId(a.id)||!SERVICE_KINDS289.some(k=>k[0]===a.kind)||typeof a.name!=='string'||!a.name.trim()||a.name.length>100||typeof a.note!=='string'||a.note.length>300||a.price!==null&&(!Number.isFinite(a.price)||a.price<0||a.price>1000000)||typeof a.source!=='string'||a.source.length>100)return null;
      var item=a.source&&D.placePriceSource289(a.source);
      // A catalogue price is a price for the exact catalogue item, never
      // inferred labour, meal, rent, healing or transport cost.
      var source=item&&Number.isFinite(item.p)&&item.p===a.price&&['trade','animals','transport'].includes(a.kind)?item.id:'';
      rows.push({id:a.id,kind:a.kind,name:a.name.trim(),note:a.note,price:a.price,source});
    }
    if(['night','food'].some(k=>rows.filter(a=>a.kind===k).length>1))return null;
    if(x.level294!==undefined&&!['economy','standard','premium'].includes(x.level294)||x.theme294!==undefined&&!['neutral','ancient','fantasy','firearms','modern','sci'].includes(x.theme294))return null;return {description:x.description,npcIdea:x.npcIdea,services:rows,...(x.level294?{level294:x.level294}:{}),...(x.theme294?{theme294:x.theme294}:{})};
  }
  D.placeServiceSpec289=placeServiceSpec289;
  function placeFields289(spec){
    var night=spec.services.find(a=>a.kind==='night'),food=spec.services.find(a=>a.kind==='food'),healing=spec.services.find(a=>a.kind==='healing');
    return {place289:spec,type:night?'inn':healing?'clinic':'open',night:night?.price??null,food:food?.price??null,supplies:'own',sleep:night?.note||'',healing:healing?.note||'',services:''};
  }
  function placeServiceHtml289(place,edit){
    const rows=arr(place?.services),prefix=edit||'';
    return '<div class="compact-grid285">'+rows.map((a,i)=>'<details class="party-panel"><summary>'+esc(a.name||'Услуга')+' · '+esc(a.price===null?'цена по договорённости':D.mn(a.price))+'</summary>'+(edit?'<label class="fld">Тип'+options(SERVICE_KINDS289,prefix+'kind-'+i,a.kind)+'</label><label class="fld">Название<input id="'+prefix+'name-'+i+'" maxlength="100" value="'+esc(a.name)+'"></label><label class="fld">Условия<input id="'+prefix+'note-'+i+'" maxlength="300" value="'+esc(a.note)+'"></label><label class="fld">Цена (пусто — назначить)<input type="number" min="0" max="1000000" step="0.01" id="'+prefix+'price-'+i+'" value="'+esc(a.price??'')+'"></label>'+btn(prefix==='geo289-'?'geoServiceRemove289':'generatorServiceRemove289','Убрать',String(i))+(prefix==='gen289-'?btn('generatorServiceReroll289','Изменить предложение',String(i)):''):'<p>'+esc(a.note||'')+'</p>')+(a.source?'<p class="sub">Цена каталога: '+esc(D.placePriceSource289(a.source)?.n||a.source)+'</p>':'<p class="sub">'+(a.price===null?'Цена не задана':'Цена ведущего')+'</p>')+'</details>').join('')+'</div>';
  }
  D.placeServiceHtml289=placeServiceHtml289;
  D.placeServiceKinds289=SERVICE_KINDS289;
  function geoSpec282(p,cmd,old){
    var name=typeof cmd.name==='string'?cmd.name.trim():'',kind=typeof cmd.kind282==='string'?cmd.kind282.trim():'',parent=cmd.parent282||'';
    if(!name||name.length>100||!kind||kind.length>60||typeof cmd.hidden!=='boolean'||typeof cmd.explore!=='boolean'||parent&&!geo282(p,parent))return null;
    var chain=parent?geoPath282(p,parent):[];
    if(!chain||chain.length>=12||old&&chain.some(z=>z.id===old.id))return null;
    var place=cmd.place289!==undefined?placeServiceSpec289(cmd.place289):null;if(cmd.place289!==undefined&&!place)return null;
    var legacy=old?{type:old.type,night:old.night,food:old.food,supplies:old.supplies,sleep:old.sleep,healing:old.healing,services:old.services,...(old.place289?{place289:old.place289}:{})}:{type:'open',night:0,food:0,supplies:'own',sleep:'',healing:'',services:''};
    return {geo282:true,name:name,kind282:kind,parent282:parent,hidden:cmd.hidden,explore282:cmd.explore,permanent:true,status:'active',...(place?placeFields289(place):legacy)};
  }
  function geoSubtree282(p,id){return arr(p.locations).filter(z=>z.geo282&&geoPath282(p,z.id)?.some(a=>a.id===id));}
  function siteRecord(p,id){return locations(p).find(function(x){return x.id===id;});}
  function mayEnter(p,id){var site=siteRecord(p,id);return !!site&&site.status!=='packed';}
  function knownCamp220(p,id,did,hero){var site=siteRecord(p,id);return !!site&&mayEnter(p,id)&&(!site.geo282||publicGeo282(p,id))&&(!site.hidden||present(p,did,hero)===id||arr(site.knownHeroes220).some(function(x){return x.did===did&&x.hero===hero;}));}
  function campAudience220(r){return arr(r.players).filter(function(m){return !m.kicked&&m.heroId;}).map(function(m){return {did:m.did,hero:m.heroId,name:actorName(r,m.did)};}).concat(arr(D.S.chars).filter(function(c){return placeRoom(c)===r;}).map(function(c){return {did:'npc:'+c.id,hero:c.id,name:c.name};}));}
  function campPeople220(p,r,site){return arr(p.presence).filter(function(x){return x.site===site&&site!=='field';}).map(function(x){var m=member(r,x.did),c=x.did==='npc:'+x.hero&&D.get(x.hero);return Object.assign({},x,{name:m&&m.heroId===x.hero?actorName(r,x.did):c&&placeRoom(c)===r?c.name:x.did==='statnpc:'+x.hero?(statNpc284(r,x.hero)?.fighter.name||'Статблок (старый снимок)'):'Участник (старый снимок)'});});}

  function presenceBusy(p,did){return p.holds.some(function(h){return h.did===did;})||p.requests.some(function(q){return q.did===did&&['pending','delivery'].includes(q.status);})||p.storages.some(function(st){return storeEscort223(st)?.did===did&&storeBusy(p,st.id);});}
  function setPresence(p,did,hero,site){p.presence=arr(p.presence).filter(function(x){return x.did!==did||x.hero!==hero;}).concat([{did:did,hero:hero,site:site}]);}
  function campInUse(p,r,id){return arr(p.presence).some(function(x){return x.site===id;})||arr(p.vehicleSites).some(function(x){return x.site===id;})||p.storages.some(function(st){return storeSite(p,r,st)===id&&(st.kind!=='site'||st.items.length||storeBusy(p,st.id));});}
  function campActive218(loc){return !!loc&&loc.id!=='field'&&loc.status!=='packed'&&loc.status!=='abandoned';}
  function retireCamp218(p,r,site,deliberate){
    var loc=arr(p.locations).find(function(z){return z.id===site;});
    if(!loc||loc.permanent!==false||loc.status==='packed'||arr(p.presence).some(function(z){return z.site===site;}))return;
    if(campInUse(p,r,site)){loc.status='abandoned';return;}
    loc.status='packed';p.storages=p.storages.filter(function(st){return st.kind!=='site'||st.site!==site;});
  }
  function statNpc284(r,id){return arr(r.npcs).find(n=>n.id===id&&n.fighter&&!n.heroId&&!n.summon&&!n.fighter.dead);}
  function followers282(p,r,did,hero){return arr(p.follow282).filter(f=>f.did===did&&f.hero===hero&&(f.stat?statNpc284(r,f.npc):placeRoom(D.get(f.npc))===r));}
  function statBusy284(r,id){return !!(r.battleRound&&arr(D.S.gm?.combat).some(e=>e.npcRef?.roomId===r.id&&e.npcRef.npcId===id&&!e.dead));}
  function npcBusy282(p,r,id){return !!D.get(id)?.combat?.active||presenceBusy(p,'npc:'+id)||!!(r.battleRound&&arr(D.S.gm?.combat).some(e=>!e.dead&&e.npcRef?.roomId===r.id&&arr(r.npcs).some(n=>n.id===e.npcRef.npcId&&n.heroId===id)));}
  function changePresence218(p,r,did,hero,site,deliberate,following){
    if(!following&&p.follow282&&(did==='npc:'+hero||did==='statnpc:'+hero))p.follow282=p.follow282.filter(f=>f.npc!==hero||!!f.stat!==(did==='statnpc:'+hero));
    if(!following)followers282(p,r,did,hero).forEach(f=>changePresence218(p,r,(f.stat?'statnpc:':'npc:')+f.npc,f.npc,site,deliberate,true));
    var old=arr(p.presence).find(function(z){return z.did===did&&z.hero===hero;});
    setPresence(p,did,hero,site);p.storages.forEach(function(st){var t=storeEscort223(st);if(t&&t.did===did&&t.hero===hero&&!st.carrier){st.site=site;st.campTravel221={did:did,hero:hero};}});if(old&&old.site!==site)retireCamp218(p,r,old.site,deliberate);
  }
  function retireLocal218(p,c,site,deliberate){
    var loc=arr(p.locations).find(function(z){return z.id===site;});if(!loc||loc.permanent!==false||loc.status==='packed')return;
    loc.status=deliberate||arr(p.assets).some(function(e){return e.site===site;})||arr(c.vehicles).some(function(v){return v.placeSite===site;})?'abandoned':'packed';
  }
  function present(p,did,hero){var x=arr(p.presence).find(function(x){return x.did===did&&x.hero===hero;});return x?x.site:'field';}
  function storeEscort223(st){
    if(st.id==='chest'||st.campParked221||st.awaitingEscort223)return null;
    return st.carrier||st.campTravel221||(!st.site||st.site==='field'?st.owner:null);
  }
  function escortName223(r,escort){
    if(!escort)return '';
    var player=member(r,escort.did);
    var npc=escort.did==='npc:'+escort.hero&&D.get(escort.hero);
    return player&&player.heroId===escort.hero?actorName(r,escort.did):npc&&placeRoom(npc)===r?npc.name:'';
  }
  function assignEscort223(p,st,escort){
    if(!st||st.id==='chest'||st.kind!=='vehicle'&&!fullStore(st))return;
    if(!escort){st.awaitingEscort223=true;return;}
    st.campTravel221={did:escort.did,hero:escort.hero};
    st.defaultEscort223=true;if(!st.campOwner223)st.campOwner223=st.owner?cp(st.owner):{did:escort.did,hero:escort.hero};
    st.site=present(p,escort.did,escort.hero);
    delete st.awaitingEscort223;
    delete st.campParked221;
  }
  function storeSite(p,r,st){
    if(st.id==='chest'||st.awaitingEscort223)return null;
    var travel=storeEscort223(st);
    if(travel){var u=member(r,travel.did),c=travel.did==='npc:'+travel.hero&&D.get(travel.hero);if(u&&u.heroId===travel.hero&&!u.kicked||c&&placeRoom(c)===r)return present(p,travel.did,travel.hero);return st.campTravel221?st.site||null:null;}
    return st.site||(arr(p.locations).length||arr(p.presence).length?'field':null);
  }
  function ownsStore(st,did,hero){
    return !!(st&&st.owner&&st.owner.did===did&&st.owner.hero===hero);
  }
  function propertyActor(r,did,cmd){
    if(did!==MASTER||!cmd.npc)return {did:did,hero:cmd.hero};
    var c=D.get(cmd.npc);
    return c&&placeRoom(c)===r?{did:'npc:'+c.id,hero:c.id,name:c.name}:null;
  }
  function wholeStoreRights(p,st,did,hero){
    if(st.wholeMove221===false||st.owner&&!ownsStore(st,did,hero))return 'Целый личный объект перемещает собственник';
    if(!st.owner&&p.mode==='steward'&&!manager(p,did))return 'Перемещение подтверждает распорядитель';
    return '';
  }
  function campStockRights(p,did,build,source,destination){
    if(source?.access==='private'||destination?.access==='private')return 'Для личного содержимого используйте личный инвентарь';
    if(!manager(p,did)&&p.mode==='steward'&&(Number(build)<221||
      source?.owner||source?.wholeMove221===false||destination?.owner||destination?.wholeMove221===false))
      return 'Содержимое предоставленного контейнера перемещает распорядитель';
    return '';
  }
  function storeAccess(p,r,st,did,hero){if(!st)return false;if(did===MASTER)return true;
    if(st.id==='chest')return true;
    if(st.awaitingEscort223)return false;
    if((st.access==='private'||st.kind==='site'&&!st.sharedSite218)&&!ownsStore(st,did,hero))return false;
    if(st.site||st.carrier||st.campTravel221||arr(p.locations).length||arr(p.presence).length){var site=storeSite(p,r,st);return !!site&&mayEnter(p,site)&&(!geo282(p,site)||publicGeo282(p,site))&&present(p,did,hero)===site;}return true;
  }
  function siteLabel(p,site){var x=locations(p).find(function(x){return x.id===site;});return x?geoLabel282(p,x):'Неизвестное место (восстановление)';}
  function stockContainsUid(p,b){var ids=new Set(allRows(b).map(function(x){return x.uid;}));return arr(p.storages).concat(arr(p.wrecks240)).some(function(st){return (st.shell&&allRows(st.shell).some(function(x){return ids.has(x.uid);}))||arr(st.items).some(function(e){return allRows(e.bundle).some(function(x){return ids.has(x.uid);});});})||arr(p.holds).some(function(h){return h.bundle&&allRows(h.bundle).some(function(x){return ids.has(x.uid);})||arr(h.bundles).some(function(b){return allRows(b).some(function(x){return ids.has(x.uid);});});});}
  function personalSite(p,did,hero,site){return p.storages.find(function(st){return st.kind==='site'&&!st.claim286&&st.owner&&st.owner.did===did&&st.owner.hero===hero&&st.site===site;});}
  function member(r,did){return arr(r.players).find(function(p){return p&&p.did===did;});}
  function actorName(r,did){
    if(did===MASTER)return 'Ведущий';
    var m=member(r,did),npc=typeof did==='string'&&did.startsWith('npc:')&&D.get(did.slice(4));
    return m&&(m.heroName||m.name)||npc&&placeRoom(npc)===r&&npc.name||'Участник';
  }
  function manager(p,did){return did===MASTER||p.mode==='steward'&&p.steward===did;}
  function local(r,create){var k=key(r),list=D.S.partyLocal||(D.S.partyLocal=[]),x=list.find(function(v){return v&&v.key===k;});if(!x&&create&&k){x={key:k,view:null,out:[],delivery:[]};list.push(x);}return x;}
  // b201 UI: only the already authorised, persisted guest view. No new commands.
  D.partyGuestPending=function(r){var l=local(r,false),v=l&&l.view;return v?arr(v.requests).filter(function(q){return q.status==='pending'&&(!q.masterOnly||q.did===v.me);}).length:0;};
  function connected(r){var a=api();return !!(r&&a&&a.state&&a.state.active&&a.state.role==='guest'&&a.state.code===r.code&&a.state.masterDid===r.masterDid&&Number(r.masterBuild)>=190&&a.partyConnected&&a.partyConnected());}
  function heroRoom(c){var a=api();return c&&c.campaign&&c.campaign.key&&a&&a.campaigns().find(function(r){return key(r)===c.campaign.key;});}
  function hostRoom(id){return arr(D.S.rooms).find(function(r){return r.id===id;});}
  function canHost(){var a=api();return !(a&&a.state&&a.state.active&&a.state.role==='guest');}
  // The existing full NPC link is room.npcs[].heroId, not a guest campaign binding.
  // Linked sheets retain their own local-table rules, exactly as in npcAttach.
  function npcRoom(c){if(!canHost()||!c||c.campaign&&c.campaign.key||!Array.isArray(c.ge))return null;
    var matches=arr(D.S.rooms).filter(function(r){return arr(r.npcs).some(function(n){return n&&n.fighter&&n.heroId===c.id;});});return (c.hostCampaign&&matches.find(function(r){return r.id===c.hostCampaign.roomId;}))||(matches.length===1?matches[0]:null);}
  function placeRoom(c){var r=npcRoom(c);if(r)return r;if(!canHost()||!c||c.campaign&&c.campaign.key||!c.hostCampaign||!Array.isArray(c.ge))return null;return hostRoom(c.hostCampaign.roomId);}
  function hostActive(r){var a=api();return a&&a.state&&a.state.active&&a.state.role==='host'&&D.net?.state.room===r.id;}
  function isExpanded(r){return !!(r.rulesData&&r.rulesData.rules&&r.rulesData.rules.setting&&r.rulesData.rules.setting.carryRules);}
  function sizeOf(it){return SIZES.indexOf(it&&it.sz)>=0?it.sz:'m';}
  function defOf(b,id){return arr(b.defs).find(function(d){return d.id===id;});}
  function rootDef(b){return D.itemOf(null,b.root,function(id){return defOf(b,id);});}
  function itemName(b){var d=D.itemOf(null,b.root,function(id){return defOf(b,id);});return d&&d.n||b.root.id;}
  function allRows(b){var out=[];function add(g){out.push(g);arr(g&&g.contents).forEach(add);}add(b.root);arr(b.flat).forEach(add);return out;}
  function hasInstanceEdits(b){return !!b&&allRows(b).some(function(g){return g&&g.ov&&(g.ov.def&&Object.keys(g.ov.def).length||g.ov.impact&&Object.keys(g.ov.impact).length);});}
  function oldInstanceClient(m,b){return !!(m&&m.build!=null&&Number(m.build)<207&&hasInstanceEdits(b));}
  function cleanJSON(x,depth){if(depth>14)return false;if(x===null||typeof x==='boolean'||typeof x==='string')return typeof x!=='string'||x.length<=20000;if(typeof x==='number')return Number.isFinite(x);if(typeof x!=='object')return false;if(Array.isArray(x))return x.length<=500&&x.every(function(v){return cleanJSON(v,depth+1);});return Object.keys(x).length<=180&&Object.keys(x).every(function(k){return k!=='__proto__'&&k!=='constructor'&&k!=='prototype'&&cleanJSON(x[k],depth+1);});}
  function validBundle(b){
    if(!obj(b)||!obj(b.root)||!Array.isArray(b.flat)||!Array.isArray(b.defs)||!cleanJSON(b,0)||JSON.stringify(b).length>60000)return false;
    if(!b.defs.every(function(x){return obj(x)&&validId(x.id)&&typeof x.n==='string'&&typeof x.c==='string'&&SIZES.indexOf(x.sz||'m')>=0&&(x.w==null||Number.isFinite(x.w)&&x.w>=0)&&(!x.uses||positive(x.uses));}))return false;
    if(new Set(b.defs.map(function(d){return d.id;})).size!==b.defs.length)return false;
    var rows=allRows(b);if(rows.length>150||!rows.every(function(g){return obj(g)&&validId(g.uid)&&validId(g.id)&&positive(g.qty)&&!!defOf(b,g.id)&&(g.left==null||nonnegative(g.left))&&(g.mag==null||nonnegative(g.mag))&&(g.magMax==null||nonnegative(g.magMax))&&(!g.ov||obj(g.ov)&&(!g.ov.def||!D.instancePatchValid||D.instancePatchValid(g.ov.def))&&(!g.ov.impact||obj(g.ov.impact)&&Object.keys(g.ov.impact).every(function(k){return ['physicalType','extraImpact'].includes(k)&&(!D.impactValue||D.impactValue(k,g.ov.impact[k])===g.ov.impact[k]);}))&&(!Object.prototype.hasOwnProperty.call(g.ov,'w')||Number.isFinite(g.ov.w)&&g.ov.w>=0));}))return false;
    if(new Set(rows.map(function(g){return g.uid;})).size!==rows.length)return false;
    // Flat carrier children must form a rooted acyclic tree (no orphan links).
    return b.flat.every(function(g){var ids=new Set(),x=g;while(x&&x.uid!==b.root.uid&&!ids.has(x.uid)){ids.add(x.uid);x=[b.root].concat(b.flat).find(function(y){return y.uid===x.car;});}return !!x&&x.uid===b.root.uid;});
  }
  function collectDefs(b){
    var seen=new Set(),defs=[];function add(id){if(!id||seen.has(id))return;seen.add(id);var d=D.gd(id);if(!d)return;defs.push(cp(d));if(d.ammo)add(d.ammo);arr(d.allowItems).forEach(add);}
    allRows(b).forEach(function(g){add(g.id);var edit=g.ov&&g.ov.def||{};if(edit.ammo)add(edit.ammo);arr(edit.allowItems).forEach(add);arr(g.allowItems).forEach(add);});b.defs=defs;return validBundle(b);
  }
  function makeBundle(id,qty){var it=D.gd(id);if(!it||!positive(qty))return null;var g={uid:uid(),id:id,qty:qty,slot:'',car:'',free:true,instance:true,left:it.cons||it.c==='ammo'?(it.uses||1)*qty:null,mag:null,magMax:null,ov:null,ench:null};var b={root:g,flat:[],defs:[]};return collectDefs(b)?b:null;}
  function splitOK(g,it,q,children,proportional){if(!positive(q)||q>g.qty)return false;if(q===g.qty)return true;if(children||arr(g.contents).length||g.mag>0||g.ench&&g.ench.charges||g.isContainer||it.isContainer||it.c==='carrier'||D.isGrav&&D.isGrav(g))return false;if(!proportional&&g.left!=null&&g.left!==0&&g.left!==g.qty*(it.uses||1))return false;return true;}
  function splitRec(g,it,q,proportional){var x=cp(g);x.qty=q;if(q<g.qty){x.uid=uid();if(g.left!=null)x.left=proportional?Math.round(g.left*q/g.qty):g.left?q*(it.uses||1):0;if(g.cap!=null){x.cap=Math.round(g.cap*q/g.qty);g.cap-=x.cap;}g.qty-=q;if(g.left!=null)g.left-=x.left;}return x;}
  D.splitStackRecord=function(c,g,q){var it=g&&D.itemOf(c,g);if(!it||!positive(g.qty)||q>=g.qty||!splitOK(g,it,q,descendants(c,g).length,true))return null;var x=splitRec(g,it,q,true);g.splitKeep=x.splitKeep=true;return x;};
  function descendants(c,g){var out=[],ids=new Set([g.uid]);for(var changed=true;changed;){changed=false;arr(c.ge).forEach(function(x){if(x&&x.car&&ids.has(x.car)&&!ids.has(x.uid)){ids.add(x.uid);out.push(x);changed=true;}});}return out;}
  function depositWhy(c,row,loan){
    if(!row||!row.g)return 'Вещь не найдена';var g=row.g,it=D.itemOf(c,g),rows=D.netGearRows(c),children=descendants(c,g),ids=allRows({root:g,flat:children}).map(function(x){return x.uid;});
    if(!it||!positive(g.qty)||rows.filter(function(x){return x.g.uid===g.uid;}).length!==1)return 'Нет уникального экземпляра';
    if(row.list===c.ge&&g.slot&&!(loan&&g.slot==='worn'&&(it.c==='carrier'||it.isContainer||g.isContainer)))return 'Сначала снимите экипировку';
    if(g.qz&&arr(c.ge).some(function(x){return x!==g&&x.slot===g.qz;}))return 'Сначала освободите зону колчана';
    if(arr(c.presets).some(function(x){return x&&arr(x.items).some(function(y){return ids.indexOf(y.uid)>=0;});})||arr(c.res&&c.res.effects).some(function(x){return ids.indexOf(x.wpn)>=0;}))return 'Предмет связан с боевым набором или действующей силой';
    return '';
  }
  function extract(c,id,q,proportional,loan){
    var row=D.netGearRows(c).find(function(x){return x.g.uid===id;}),why=depositWhy(c,row,loan);if(why)return {why:why};
    var g=row.g,it=D.itemOf(c,g),children=descendants(c,g),full=q===g.qty;
    if(!splitOK(g,it,q,children.length,proportional))return {why:'Передайте эту запись целиком (частичные заряды/содержимое) или выберите допустимое количество'};
    var root=splitRec(g,it,q,proportional),b={root:root,flat:cp(children),defs:[]};root.slot='';root.car='';root.homeSlot='';delete root.landedAt;
    b.flat.forEach(function(x){delete x.landedAt;});if(!collectDefs(b))return {why:'Размер или состав записи не поддерживается'};
    if(full){row.list.splice(row.list.indexOf(g),1);c.ge=c.ge.filter(function(x){return children.indexOf(x)<0;});if(c.cmb&&c.cmb.wpn===id)c.cmb.wpn='none';}
    return {bundle:b};
  }
  // Use the canonical item-weight calculator (ammo, loaded magazines, armor)
  // and existing per-carrier size counting, with portable definitions.
  function weight(r,b){var c={ge:[],campaign:{data:r.rulesData||{rules:D.S.rules}}},resolve=function(id){return defOf(b,id);};return D.withHeroRules(c,function(){return allRows(b).reduce(function(n,g){return n+D.itemOwnWeight(c,g,resolve);},0);});}
  function usage(r,p,st){
    var entries=arr(st.items).concat(arr(p.holds).filter(function(h){return h.kind==='item'&&h.storage===st.id;}).map(function(h){return {bundle:h.bundle};})),fake={ge:entries.map(function(e){return {id:e.bundle.root.id,qty:e.bundle.root.qty,slot:'',car:st.id,bundle:e.bundle,ov:e.bundle.root.ov};})};
    var used={count:entries.length,kg:entries.reduce(function(n,e){return n+weight(r,e.bundle);},0)};
    SIZES.forEach(function(sz){used[sz]=D.carUsed(fake,{uid:st.id},sz,null,function(id,x){return defOf(x.bundle,id);});});return used;
  }
  function storageKind(b){var d=rootDef(b),g=b.root;if(!d||g.qty!==1)return '';if(D.isGrav(g))return 'grav';if(d.c==='carrier')return 'carrier';if(d.isContainer||g.isContainer||d.quiverOnly&&d.c!=='ammo')return 'container';return '';}
  function defaultStoreKg(r,p,kind){var d=p&&p.defaults||{};return kind==='grav'?(Number.isFinite(d.gravKg)&&d.gravKg>=0?d.gravKg:Number.isFinite(r.rulesData?.rules?.gravKg)&&r.rulesData.rules.gravKg>=0?r.rulesData.rules.gravKg:150):(Number.isFinite(d.containerKg)&&d.containerKg>=0?d.containerKg:20);}
  function storageLimit(r,b,kg){
    var k=storageKind(b),d=rootDef(b),g=b.root;if(k==='grav'&&kg==null)kg=defaultStoreKg(r,null,'grav');if(!k||!Number.isFinite(kg)||kg<0)return null;
    var rule=r.rulesData&&r.rulesData.rules&&r.rulesData.rules.carrierOv&&r.rulesData.rules.carrierOv[d.id]||{};
    function cap(key){var n=Number(rule[key]??d[key]??0);return nonnegative(n)?n:0;}
    return {kind:k,kg:kg,caps:{xs:null,s:null,m:k==='grav'?D.GRAV_CAPS.m:k==='carrier'?cap('capM'):null,l:k==='grav'?D.GRAV_CAPS.l:k==='carrier'?cap('capL'):null,xl:k==='grav'?D.GRAV_CAPS.xl:k==='carrier'?cap('capO'):null},slots:k==='container'?Math.max(0,Math.round(Number(g.capacity??d.capacity??20))):null};
  }
  function allowedStock(st,b){
    if(st.returning||st.kind==='site'&&!st.sharedSite218||st.kind==='vehicle'&&st.kg<=0)return false;var d=rootDef(b);
    if(st.kind==='grav'&&(D.isGrav(b.root)||d.c==='carrier'))return false;
    if(st.kind==='container'){
      if(!st.shell||b.flat.length||b.root.isContainer||d.isContainer||d.c==='carrier'||D.isGrav(b.root))return false;
      var shell=st.shell.root,def=rootDef(st.shell);
      return D.contAllowed(d,Object.assign({},def,shell),function(id){return defOf(st.shell,id);});
    }
    return true;
  }
  function fitUsed(r,st,b,u,expanded){
    if(!allowedStock(st,b))return false;var sz=sizeOf(rootDef(b));
    if(st.kind==='container'&&st.slots>0&&u.count+1>st.slots)return false;
    if(expanded&&st.kind!=='vehicle'){if(st.caps[sz]!=null&&u[sz]+b.root.qty>st.caps[sz])return false;}
    else if(st.kg!=null&&u.kg+weight(r,b)>st.kg+1e-8)return false;
    return true;
  }
  function fits(r,p,st,b){return fitUsed(r,st,b,usage(r,p,st),isExpanded(r));}
  function portable(b,preserve){
    var c=cp(b),map=Object.create(null),defs=D.S.custom.gear;
    c.defs.forEach(function(d){var old=D.gd(d.id);if(!old||JSON.stringify(old)!==JSON.stringify(d)){map[d.id]=old||defs.some(function(x){return x.id===d.id;})?'u_party_'+uid():d.id;}});
    // A definition whose ammo/filter references were remapped must travel too.
    for(var changed=true;changed;){changed=false;c.defs.forEach(function(d){if(!map[d.id]&&(map[d.ammo]||arr(d.allowItems).some(function(id){return !!map[id];}))){map[d.id]='u_party_'+uid();changed=true;}});}
    function ref(id){return map[id]||id;}
    c.defs.forEach(function(d){if(!map[d.id])return;d.id=ref(d.id);if(d.ammo)d.ammo=ref(d.ammo);if(Array.isArray(d.allowItems))d.allowItems=d.allowItems.map(ref);defs.push(d);});
    var ids=Object.create(null);allRows(c).forEach(function(g){ids[g.uid]=preserve?g.uid:uid();});
    allRows(c).forEach(function(g){g.id=ref(g.id);g.uid=ids[g.uid];if(g.car)g.car=ids[g.car]||'';if(Array.isArray(g.allowItems))g.allowItems=g.allowItems.map(ref);if(g.ov&&g.ov.def){if(g.ov.def.ammo)g.ov.def.ammo=ref(g.ov.def.ammo);if(g.ov.def.ammoFor)g.ov.def.ammoFor=ref(g.ov.def.ammoFor);if(Array.isArray(g.ov.def.allowItems))g.ov.def.allowItems=g.ov.def.allowItems.map(ref);}delete g.landedAt;});c.root.slot='';c.root.car='';c.root.homeSlot='';return c;
  }
  function place(c,b,preserve){
    if(!validBundle(b))return false;
    if(preserve){var ids=new Set(D.netGearRows(c).map(function(x){return x.g.uid;}));if(allRows(b).some(function(g){return ids.has(g.uid);}))return false;}
    var gearBefore=cp(D.S.custom.gear),x=portable(b,preserve),g=x.root,it=D.itemOf(c,g),q=g.qty,where=null,inline=null;
    if(!it){D.S.custom.gear=gearBefore;return false;}
    var good=D.withHeroRules(c,function(){
      if(D.isGrav&&D.isGrav(g)){
        var fake={ge:[g].concat(x.flat),campaign:c.campaign};if(D.gravUsedKg&&D.gravWhy&&x.flat.filter(function(z){return z.car===g.uid;}).some(function(z){return !!D.gravWhy(fake,g.uid,z,z.qty);}))return false;
        where='';return true;
      }
      if(!D.setOn('carryRules')){where='';return true;}
      if(preserve&&it.c==='carrier'&&g.qty===1){var mt=D.mountOf(it),z=D.ZONES.find(function(x){return x.id===mt;});
        if(z&&D.zoneCount(c,mt)<D.zoneCap(c,z)&&!c.ge.some(function(x){var i=D.itemOf(c,x);return x.slot==='worn'&&i&&i.c==='carrier'&&D.mountOf(i)===mt;})){
          g.slot='worn';where='';return true;
        }}
      var host=c.ge.find(function(z){var d=D.gd(z.id);return z.slot==='worn'&&d&&d.c==='carrier'&&!D.carWhy(c,z,it,q,null)&&D.sizeFits(c,it,q,'',null,true)>=q;});
      if(host){where=host.uid;return true;}
      if(!x.flat.length&&!arr(g.contents).length){var grav=arr(D.gravList(c)).find(function(z){return !D.gravWhy(c,z.uid,g,q);});if(grav){where=grav.uid;return true;}
        var ct=arr(D.findContainersFor(it,c)).find(function(z){return z.free;});if(ct){inline=ct.g;return true;}}
      // A single loose object may go into a genuinely free quick-access slot,
      // using exactly the existing slot classification and capacity checks.
      if(q===1&&!x.flat.length){var zone=D.ZONES.find(function(z){return D.zoneFits(c,z,it)&&D.zoneCount(c,z.id)<D.zoneCap(c,z);});if(zone){if(zone.id==='pocket'&&D.pocketEnabled&&D.pocketEnabled(c)){if(!D.pocketAssign(c,g,''))return false;}else g.slot=zone.id;where='';return true;}}
      return false;
    });
    if(good&&preserve&&g.slot==='worn'&&it.c==='carrier'){var test=Object.assign({},c,{ge:c.ge.concat([g],x.flat)});if(['m','l','xl'].some(function(k){return D.carUsed(test,g,k)>D.carCapOf(g,k,test);}))good=false;}
    if(!good){D.S.custom.gear=gearBefore;return false;}
    if(inline){inline.contents=arr(inline.contents);inline.contents.push(g);}
    else{g.car=where||'';c.ge.push(g);x.flat.forEach(function(z){c.ge.push(z);});}
    c.ut=now();return true;
  }
  D.partyTest={blank:blank,party:party,usage:usage,fits:fits,validBundle:validBundle,makeBundle:makeBundle,extract:extract,place:place,write:write};
  function log(p,r,did,action,kind,amount,b,other,label,actorLabel,privateDid){if(!privateDid&&String(did).startsWith('npc:')&&npcPrivate286(p,did,did.slice(4)))privateDid=did;var row={id:uid(),at:now(),actor:actorLabel||actorName(r,did),action:action,kind:kind,qty:amount,name:kind==='money'?'Казна':b?itemName(b):label||'',other:other?actorName(r,other):''};if(privateDid){row.privateDid=privateDid;row.privateActor=did;}p.log.push(row);}
  function logVisible(l,did){return !l.privateDid||did===MASTER||l.privateDid===did||l.privateActor===did;}
  function requestVisible(q,p,did){return q.masterPrivate?did===MASTER||did===q.did:!q.hidden||did===q.did||manager(p,did);}
  function result(ok,why,status){return {ok:ok,why:why||'',status:status||(ok?'applied':'rejected')};}
  function findStock(p,storage,id){var s=chest(p,storage);return s&&s.items.find(function(x){return x.id===id;});}
  function byteSize(x){return new TextEncoder().encode(JSON.stringify(x)).length;}
  function stockSize(p){return byteSize([p.storages,p.holds,arr(p.wrecks240)]);}
  function addStock(r,p,st,b){
    if(!st||!validBundle(b)||!fits(r,p,st,b))return false;
    if(stockSize(p)+byteSize(b)>140000)return false; // packet/storage safety, no count limit within a stack
    st.items.push({id:uid(),bundle:cp(b)});return true;
  }
  function makeStorage(r,p,b,owner,kg,hidden){
    if(!validBundle(b)||p.storages.length>=30)return null;var lim=storageLimit(r,b,kg);if(!lim)return null;
    var shell=cp(b),root=shell.root,children=arr(root.contents).map(function(g){return {root:cp(g),flat:[],defs:cp(b.defs)};});
    delete root.contents;shell.flat=[];
    b.flat.filter(function(g){return g.car===b.root.uid;}).forEach(function(g){
      var ids=new Set([g.uid]),flat=[];for(var changed=true;changed;){changed=false;b.flat.forEach(function(h){if(!ids.has(h.uid)&&ids.has(h.car)){ids.add(h.uid);flat.push(cp(h));changed=true;}});}
      children.push({root:cp(g),flat:flat,defs:cp(b.defs)});
    });
    if(lim.kind==='container'&&b.flat.length||lim.kind!=='container'&&arr(b.root.contents).length)return null;
    var st=Object.assign({id:uid(),name:itemName(shell),shell:shell,items:[],owner:owner||null,ownerHidden:!!hidden},lim);
    // Existing contents must be preserved even if campaign limits differ; no additions until there is space.
    for(var i=0;i<children.length;i++){var x=children[i];x.root.car='';x.root.slot='';x.root.homeSlot='';if(!validBundle(x))return null;st.items.push({id:uid(),bundle:x});}
    if(stockSize(p)+byteSize(st)>140000)return null;
    p.storages.push(st);return st;
  }
  function returnBundle(st,preserve){
    if(!st.shell)return null;var b=cp(st.shell),defs=b.defs,root=b.root,bad=false;
    st.items.forEach(function(e){
      var z=cp(e.bundle),map=Object.create(null),uids=Object.create(null);
      z.defs.forEach(function(d){var old=defs.find(function(y){return y.id===d.id;});if(old&&JSON.stringify(old)!==JSON.stringify(d))map[d.id]='u_party_'+uid();});
      for(var changed=true;changed;){changed=false;z.defs.forEach(function(d){if(!map[d.id]&&(map[d.ammo]||arr(d.allowItems).some(function(i){return map[i];}))){map[d.id]='u_party_'+uid();changed=true;}});}
      function ref(id){return map[id]||id;}
      z.defs.forEach(function(d){d.id=ref(d.id);if(d.ammo)d.ammo=ref(d.ammo);if(Array.isArray(d.allowItems))d.allowItems=d.allowItems.map(ref);if(!defs.some(function(x){return x.id===d.id;}))defs.push(d);});
      allRows(z).forEach(function(g){uids[g.uid]=preserve?g.uid:uid();});
      allRows(z).forEach(function(g){g.id=ref(g.id);g.uid=uids[g.uid];if(g.car)g.car=uids[g.car]||'';if(Array.isArray(g.allowItems))g.allowItems=g.allowItems.map(ref);if(g.ov&&g.ov.def){if(g.ov.def.ammo)g.ov.def.ammo=ref(g.ov.def.ammo);if(g.ov.def.ammoFor)g.ov.def.ammoFor=ref(g.ov.def.ammoFor);if(Array.isArray(g.ov.def.allowItems))g.ov.def.allowItems=g.ov.def.allowItems.map(ref);}});
      if(st.kind==='container'){if(z.flat.length){bad=true;return;}root.contents=arr(root.contents);root.contents.push(z.root);}
      else{z.root.car=root.uid;z.root.slot='';b.flat.push(z.root);Array.prototype.push.apply(b.flat,z.flat);}
    });
    return !bad&&validBundle(b)?b:null;
  }
  function mayReturn(st,did,hero){return ownsStore(st,did,hero)&&!!st.shell&&!st.returning&&!st.awaitingEscort223;}
  function reserveReturn(p,r,q,actor){
    var st=chest(p,q.storage);if(!mayReturn(st,q.did,q.hero)||!storeAccess(p,r,st,q.did,q.hero)||p.holds.some(function(h){return h.storage===st.id&&h.kind==='item';})||p.requests.some(function(x){return x!==q&&x.storage===st.id&&['pending','delivery'].includes(x.status);}))return false;
    var stable=Number(member(r,q.did)?.build)>=208,b=returnBundle(st,stable);if(!b||oldInstanceClient(member(r,q.did),b))return false;
    var h={id:uid(),request:q.id,did:q.did,hero:q.hero,kind:'container',qty:1,storage:st.id,bundle:b,stableUid:stable,hidden:!!q.hidden,at:now(),actor:actor};
    st.returning=h.id;p.holds.push(h);q.status='delivery';q.delivery=h.id;log(p,r,actor,'Возврат контейнера ожидает получения','storage',1,b,q.did,null,null,q.hidden?q.did:null);return true;
  }
  function purchaseBundles(id,q,free,limit){
    var it=D.gd(id);if(!it||!positive(q)||q>999)return null;
    var separate=['armor','rig','carrier','shield','ranged'].includes(it.c)||it.isContainer||it.quiverOnly&&it.c!=='ammo'||D.isGrav(it);
    if(separate&&q>(limit||100))return null;var bs=[];
    for(var i=0;i<(separate?q:1);i++){var b=makeBundle(id,separate?1:q);if(!b)return null;b.root.free=!!free;bs.push(b);}
    return bs;
  }
  function purchaseValid(cmd){return cmd.kind==='item'&&positive(cmd.qty)&&cmd.qty<=999&&Array.isArray(cmd.bundles)&&cmd.bundles.length>0&&cmd.bundles.length<=100&&cmd.bundles.every(function(b){return validBundle(b)&&b.root.id===cmd.item&&!b.flat.length&&!arr(b.root.contents).length;})&&cmd.bundles.reduce(function(n,b){return n+b.root.qty;},0)===cmd.qty&&JSON.stringify(cmd).length<=65000;}
  function addPurchase(r,p,st,cmd){
    if(!st||!purchaseValid(cmd))return false;
    var copy=cp(p),dest=chest(copy,st.id);
    for(var i=0;i<cmd.bundles.length;i++)if(!addStock(r,copy,dest,cmd.bundles[i]))return false;
    st.items=dest.items;return true;
  }
  function vehicleCapacity(v){var d=D.veh(v.vid)||{};return Number(v.ov&&v.ov.load!=null?v.ov.load:d.load!=null?d.load:300);}
  function cargoRule(c){return {rulesData:{rules:D.rulesFor(c)}};}
  function cargoWeight(c,row){if(row.bundle&&validBundle(row.bundle))return weight(cargoRule(c),row.bundle);return D.itemOwnWeight(c,row);}
  function cargoUsed(c,v){return arr(v.items).reduce(function(n,e){return n+cargoWeight(c,e);},0);}
  function cargoKey(e){return e.uid||e.id;}
  function cargoName(e){return e.bundle&&validBundle(e.bundle)?itemName(e.bundle):(D.gd(e.id)||{}).n||e.id;}
  function cargoFind(v,id){return arr(v.items).find(function(e){return cargoKey(e)===id;});}
  function vehicleLocation(c,v){var nr=placeRoom(c),r=nr||heroRoom(c);if(!r)return {site:v.placeSite||'',current:localPlace(c).site,ready:!v.placeSite||solo(c)};
    var l=!nr&&local(r,false),p=nr?party(r):l&&l.view,a=api(),did=nr?'npc:'+c.id:a&&a.selfDid(),id=v.uid||v.id;
    var rec=p&&arr(p.vehicleSites).find(function(x){return x.did===did&&x.hero===c.id&&x.vehicle===id;}),pending=(l&&l.out.some(function(o){return o.status==='pending'&&o.command.type==='campVehicle'&&o.command.vehicle===id;}))||!!(p&&arr(p.holds).some(function(h){return h.action==='wreckDestroy240'&&h.vehicle===id&&h.hero===c.id;}));
    return {site:rec?rec.site:'',current:p?present(p,did,c.id):'field',ready:!pending&&(!rec||!!nr||localReady(r,c)),pending:!!pending};
  }
  D.vehicleCargoAvailable=function(c,v){var x=vehicleLocation(c,v);return !!x.ready&&(!x.site||x.site===x.current);};
  D.vehicleCargoSummary216=function(c,v){var z=vehicleLocation(c,v),cap=vehicleCapacity(v),used=cargoUsed(c,v),x=campContext(c);return {cap:cap,used:used,ready:D.vehicleCargoAvailable(c,v),site:z.site?(x&&x.p?siteLabel(x.p,z.site):'Оставлен в месте'):'',label:fmtNum(used)+' / '+(Number.isFinite(cap)?fmtNum(cap):'неизвестно')};};
  function vehicleParkLocal(c,v,park){if(!solo(c)||!v)return false;return !!write(function(){var h=D.get(c.id),x=personalVehicle(h,v.uid||v.id),p=localPlace(h,true);if(!x||!mayEnter(p,p.site)||x.placeSite&&x.placeSite!==p.site)return false;x.placeSite=park?p.site:'';return true;});}
  function cargoCanAdd(c,v,bs){
    var cap=vehicleCapacity(v),used=cargoUsed(c,v);
    return D.vehicleCargoAvailable(c,v)&&Number.isFinite(cap)&&cap>=0&&bs.length>0&&bs.every(validBundle)&&used+bs.reduce(function(n,b){return n+weight(cargoRule(c),b);},0)<=cap+1e-8&&arr(v.items).length+bs.length<=1000;
  }
  function cargoAdd(c,v,bs){
    if(!cargoCanAdd(c,v,bs))return false;
    v.items=arr(v.items);bs.forEach(function(b){v.items.push({id:b.root.id,qty:b.root.qty,uid:uid(),bundle:cp(b)});});return true;
  }
  // Read-only destination preview on a detached hero, same extract/weight
  // checks as actual cargo transfer. Actual transaction always rechecks.
  D.vehicleCargoDestinations=function(c,ids){
    if(!c.vehicles.length)return [];
    var copy=cp(c),bs=[],why='';
    for(var id of ids){var row=D.netGearRows(copy).find(function(x){return x.g.uid===id;}),x=row&&row.list===copy.ge&&!row.g.slot?extract(copy,id,row.g.qty,true):{why:'Сначала снимите в личную переноску'};if(!x||!x.bundle){why=x&&x.why||'Предмет недоступен';break;}bs.push(x.bundle);}
    return c.vehicles.map(function(v){return {id:'veh:'+(v.uid||v.id),n:(v.name||D.veh(v.vid)?.n||'Транспорт')+' · '+fmtNum(cargoUsed(c,v))+'/'+vehicleCapacity(v)+' кг',why:why||(!D.vehicleCargoAvailable(c,v)?'Транспорт вне доступа':!cargoCanAdd(c,v,bs)?'Не помещается выбранное имущество':'')};});
  };
  function cargoMergeSelected(v,e,newRow){
    if(!e||!newRow||!newRow.bundle)return false;var a=e.bundle?cp(e.bundle):makeBundle(e.id,e.qty),b=newRow.bundle;
    if(!a||!validBundle(a)||!validBundle(b)||a.flat.length||b.flat.length)return false;if(!e.bundle)a.root.free=false;
    var x=a.root,y=b.root,it=rootDef(a);if(!it||['armor','rig','carrier','shield','ranged'].includes(it.c)||x.isContainer||y.isContainer||x.splitKeep||y.splitKeep||arr(x.contents).length||arr(y.contents).length||x.mag!=null||y.mag!=null||x.ench&&x.ench.charges||y.ench&&y.ench.charges||JSON.stringify(a.defs)!==JSON.stringify(b.defs))return false;
    function sig(g){var z=cp(g);['uid','qty','left','cap','instance','slot','car','homeSlot','landedAt','focusMode','splitKeep'].forEach(function(k){delete z[k];});z.ov=z.ov||null;z.ench=z.ench||null;z.mag=z.mag??null;z.magMax=z.magMax??null;z.free=!!z.free;function stable(v){if(Array.isArray(v))return v.map(stable);if(v&&typeof v==='object'){var o=Object.create(null);Object.keys(v).sort().forEach(function(k){o[k]=stable(v[k]);});return o;}return v;}return JSON.stringify(stable(z));}
    if(sig(x)!==sig(y)||(x.left==null)!==(y.left==null)||(x.cap==null)!==(y.cap==null)||!Number.isSafeInteger(x.qty+y.qty))return false;
    x.qty+=y.qty;if(x.left!=null){if(!Number.isSafeInteger(x.left+y.left))return false;x.left+=y.left;}if(x.cap!=null){if(!Number.isSafeInteger(x.cap+y.cap))return false;x.cap+=y.cap;}
    if(!validBundle(a))return false;e.uid=e.uid||uid();e.id=x.id;e.qty=x.qty;e.bundle=a;v.items.splice(v.items.indexOf(newRow),1);return true;
  }
  function cargoTake(c,v,id,q){
    var e=cargoFind(v,id);if(!D.vehicleCargoAvailable(c,v)||!e||!positive(q)||q>e.qty)return false;var b=e.bundle?cp(e.bundle):makeBundle(e.id,e.qty);if(b&&!e.bundle)b.root.free=false;
    if(!b||!validBundle(b)||!splitOK(b.root,rootDef(b),q,b.flat.length,true))return false;
    var whole=q===b.root.qty,x=cp(b);if(!whole){x.root=splitRec(b.root,rootDef(b),q,true);x.flat=[];}
    if(!place(c,x,true))return false;
    if(whole)v.items.splice(v.items.indexOf(e),1);else{e.qty=b.root.qty;if(e.bundle)e.bundle=b;}
    return true;
  }
  function personalVehicle(c,id){return c&&arr(c.vehicles).find(function(v){return (v.uid||v.id)===id;});}
  D.vehicleCargoKey=cargoKey;D.vehicleCargoName=cargoName;D.vehicleCargoWeight=cargoWeight;D.vehicleCargoUsed=cargoUsed;
  D.vehicleCargoPurchase=function(c,v,id,q,free){var bs=purchaseBundles(id,q,free,999);return !!bs&&cargoAdd(c,v,bs);};
  D.vehicleCargoSource=function(c,v,id,q){var before=cp(c),gear=cp(D.S.custom.gear),x=extract(c,id,q,true);if(x.bundle&&cargoAdd(c,v,[x.bundle]))return true;restoreLocal(c,before,gear);return false;};
  D.vehicleCargoTake=cargoTake;
  function vehicleStamp(v){var s=JSON.stringify(v),h1=2166136261,h2=2246822507;for(var i=0;i<s.length;i++){h1=Math.imul(h1^s.charCodeAt(i),16777619);h2=Math.imul(h2^s.charCodeAt(i),3266489917);}return (h1>>>0).toString(36)+':'+(h2>>>0).toString(36);}
  // The new operation fences the actual cargo, independent of JSON key order
  // and normalization of unrelated vehicle fields on F5. Legacy garage edit stamps stay unchanged.
  function cargoStamp238(v){
    function stable(x){if(Array.isArray(x))return x.map(stable);if(x&&typeof x==='object'){var o=Object.create(null);Object.keys(x).sort().forEach(function(k){if(x[k]!==undefined)o[k]=stable(x[k]);});return o;}return x;}
    return vehicleStamp(stable({id:v.uid||v.id,items:arr(v.items).map(function(e){return {id:e.id,uid:cargoKey(e),qty:e.qty,bundle:e.bundle||null};})}));
  }
  function garageCargoSummary238(v){
    var rows=arr(v.items);if(rows.length>100||new Set(rows.map(cargoKey)).size!==rows.length)return null;
    var out=rows.map(function(e){if(!validId(cargoKey(e))||!positive(e.qty))return null;
      if(!e.bundle)return D.gd(e.id)?{root:cargoKey(e),parts:[]}:null;
      if(!validBundle(e.bundle)||e.bundle.root.qty!==e.qty)return null;
      return {root:e.bundle.root.uid,parts:retirementTree238(e.bundle).map(function(node){return {id:node.g.uid,parent:node.parent,depth:node.depth,qty:node.g.qty,name:itemName({root:node.g,defs:e.bundle.defs}).slice(0,200)};})};
    });return out.every(Boolean)?out:null;
  }
  function garageSnapshot(c){
    if(!c||!c.locked)return null;
    var rows=arr(c.vehicles).slice(0,30).map(function(v){var d=D.veh(v.vid)||{},items=arr(v.items);return {id:v.uid||v.id,vid:v.vid||'',name:v.name||d.n||'Транспорт',tag:v.tag||'own',price:v.price??null,free:!!v.free,ov:cp(v.ov||{}),speed:v.speed||0,wounds:v.wounds||0,crits:arr(v.crits).slice(0,100),kg:vehicleCapacity(v),used:cargoUsed(c,v),stamp:vehicleStamp(v),items:items.slice(0,100).map(function(e){return {id:cargoKey(e),name:cargoName(e),qty:e.qty,kg:cargoWeight(c,e)};}),partial:items.length>100};});
    var out={hero:c.id,at:now(),rows:rows,partial:c.vehicles.length>30};
    rows.forEach(function(row,i){var detail=garageCargoSummary238(c.vehicles[i]);if(detail){row.cargo238=true;row.cargoStamp238=cargoStamp238(c.vehicles[i]);var full=wreckSource240(c.vehicles[i]);if(full)row.wreckCargo240=full;row.items.forEach(function(e,j){e.root238=detail[j].root;e.parts238=detail[j].parts;});}});
    // Never lose the existing basic garage view merely because deep details are too large.
    if(byteSize(out)>40000||!cleanJSON(out,0))rows.forEach(function(row){delete row.wreckCargo240;});
    if(byteSize(out)>40000)rows.forEach(function(row){delete row.cargo238;delete row.cargoStamp238;row.items.forEach(function(e){delete e.root238;delete e.parts238;});});
    return byteSize(out)<=40000?out:{hero:c.id,at:now(),rows:[],partial:true};
  }
  function garageValid(g){return obj(g)&&validId(g.hero)&&Number.isFinite(g.at)&&Array.isArray(g.rows)&&g.rows.length<=30&&byteSize(g)<=40000&&cleanJSON(g,0)&&new Set(g.rows.map(function(v){return v.id;})).size===g.rows.length&&g.rows.every(function(v){return obj(v)&&validId(v.id)&&typeof v.name==='string'&&v.name.length<=1000&&typeof v.stamp==='string'&&v.stamp.length<=40&&obj(v.ov)&&Number.isFinite(v.kg)&&Number.isFinite(v.used)&&Array.isArray(v.crits)&&Array.isArray(v.items)&&v.items.length<=100&&v.items.every(function(e){return obj(e)&&validId(e.id)&&typeof e.name==='string'&&positive(e.qty)&&Number.isFinite(e.kg);})&&(!v.cargo238||validCargoSummary238(v))&&(!v.wreckCargo240||wreckSourceValid240(v.wreckCargo240)&&v.wreckCargo240.length===v.items.length&&v.wreckCargo240.every(function(e,i){return e.id===v.items[i].id&&e.bundle.root.qty===v.items[i].qty;}));});}
  function validCargoSummary238(v){
    return v.cargo238===true&&typeof v.cargoStamp238==='string'&&v.cargoStamp238.length<=40&&v.partial!==true&&Array.isArray(v.items)&&v.items.length<=100&&new Set(v.items.map(function(e){return e.id;})).size===v.items.length&&v.items.every(function(e){
      if(!validId(e.root238)||!Array.isArray(e.parts238)||e.parts238.length>149)return false;
      var depths=new Map([[e.root238,0]]);
      return e.parts238.every(function(x){if(!obj(x)||!validId(x.id)||depths.has(x.id)||!depths.has(x.parent)||x.depth!==depths.get(x.parent)+1||!positive(x.qty)||typeof x.name!=='string'||x.name.length>200)return false;depths.set(x.id,x.depth);return true;});
    });
  }
  function remoteCargoPlanValid238(plan){return Array.isArray(plan)&&plan.length<=100&&cleanJSON(plan,0)&&new Set(plan.map(function(x){return x?.item;})).size===plan.length&&plan.every(function(x){return obj(x)&&validId(x.item)&&['retain','destroy'].includes(x.to)&&nonnegative(x.qty)&&(x.to==='retain'?x.qty>0:x.qty===0)&&Array.isArray(x.parts)&&x.parts.length<=149&&new Set(x.parts.map(function(k){return k?.item;})).size===x.parts.length&&x.parts.every(function(k){return obj(k)&&validId(k.item)&&['vehicle','destroy'].includes(k.to)&&nonnegative(k.qty)&&(k.to==='vehicle'?k.qty>0:k.qty===0);});});}
  function validateRemotePlan238(v,plan,destroy){
    if(!validCargoSummary238(v)||!remoteCargoPlanValid238(plan)||plan.length!==v.items.length||typeof destroy!=='boolean')return false;
    return plan.every(function(line){var e=v.items.find(function(x){return x.id===line.item;});return !!e&&line.qty<=e.qty&&(!destroy||line.qty===0)&&line.parts.every(function(part){var g=e.parts238.find(function(x){return x.id===part.item;});return !!g&&part.qty<=g.qty&&(!destroy||part.qty===0);});});
  }
  function getGarage(r,did){var m=member(r,did),g=arr(r.partyGarage).find(function(x){return x.did===did;});return m&&m.heroRights&&m.heroRights.gear&&g&&g.hero===m.heroId?g:null;}
  function saveGarage(r,did,g){
    var m=member(r,did);if(!m||Number(m.build)<195||!m.heroRights||!m.heroRights.gear||!garageValid(g)||g.hero!==m.heroId)return;
    var old=getGarage(r,did);if(old&&old.at>g.at)return;
    if(old&&old.at===g.at&&JSON.stringify(old.rows)===JSON.stringify(g.rows))return;
    write(function(){var live=hostRoom(r.id);if(!live)return false;live.partyGarage=arr(live.partyGarage).filter(function(x){return x.did!==did;}).concat([Object.assign({did:did},cp(g))]);return true;},false);
  }
  function masterTarget(r,t){if(!obj(t))return null;if(t.kind==='npc'){var c=D.get(t.id);return c&&npcRoom(c)===r&&c.locked&&!c.quillMode?{c:c,hero:c.id}:null;}if(t.kind==='player'){var m=member(r,t.id);return m&&Number(m.build)>=195&&validId(m.heroId)&&m.heroRights&&m.heroRights.gear?{m:m,did:m.did,hero:m.heroId}:null;}return null;}
  function heldCash(p){return p.holds.reduce(function(n,h){return n+(h.kind==='money'?h.qty:(h.kind==='shop'||h.kind==='garage')&&h.pay==='treasury'?h.cost||0:0);},0);}
  function masterDelivery(p,r,t,h,label){
    if(p.requests.filter(function(q){return ['pending','delivery'].includes(q.status);}).length>=100||p.holds.some(function(x){return x.did===t.did&&['shop','garage'].includes(x.kind);})||stockSize(p)+byteSize(h)>140000)return result(false,'Дождитесь предыдущей операции или освободите очередь');
    var q={id:uid(),did:t.did,hero:t.hero,kind:h.kind,qty:h.qty,name:label,at:now(),status:'delivery',delivery:h.id,hidden:true,masterPrivate:true};
    h.request=q.id;p.requests.push(q);p.holds.push(h);
    if(h.pay==='treasury'){p.money-=h.cost;log(p,r,MASTER,'Средства зарезервированы','money',h.cost,null,t.did);}
    log(p,r,MASTER,['campCargo238','wreckDestroy240'].includes(h.action)?'Ожидает автоматической квитанции':'Ожидает подтверждения игрока',h.kind,h.qty,null,t.did,label,null,t.did);return result(true,'','delivery');
  }
  function restoreLocal(c,before,gear){Object.keys(c).forEach(function(k){delete c[k];});Object.assign(c,before);D.S.custom.gear=gear;}
  function applyShopLocal(c,h){
    if(!c||!c.locked||c.quillMode||!['free','personal','treasury'].includes(h.pay)||!Array.isArray(h.bundles)||!h.bundles.length||!h.bundles.every(validBundle)||!Number.isFinite(h.cost)||h.cost<0)return false;
    var before=cp(c),gear=cp(D.S.custom.gear);try{
      if(h.pay==='personal'&&!moneyAdd(c,-h.cost))return false;
      if(h.vehicle){var v=personalVehicle(c,h.vehicle);if(!v||!cargoAdd(c,v,h.bundles)){restoreLocal(c,before,gear);return false;}}
      else for(var i=0;i<h.bundles.length;i++)if(!place(c,h.bundles[i])){restoreLocal(c,before,gear);return false;}
      c.ut=now();return true;
    }catch(e){restoreLocal(c,before,gear);return false;}
  }
  function applyGarageLocal(c,h,view){
    if(!c||!c.locked||c.quillMode||!['free','personal','treasury'].includes(h.pay)||!Number.isFinite(h.cost)||h.cost<0)return false;
    var before=cp(c),gear=cp(D.S.custom.gear);try{
      if(h.action==='add'){
        var spec=vehicleSpec(h.spec);if(!spec||h.pay==='personal'&&!moneyAdd(c,-h.cost))return false;
        c.vehicles.push({id:uid(),vid:spec.vid,name:spec.name,tag:'own',price:spec.price,free:spec.pay==='free',items:[],ov:{},speed:0,wounds:0,crits:[]});
      }else{
        var v=personalVehicle(c,h.vehicle);if(!v||(['campCargo238','wreckDestroy240'].includes(h.action)?cargoStamp238(v):vehicleStamp(v))!==h.expected)return false;
        if(h.action==='edit'){var e=h.edit;if(!validVehicleEdit(e))return false;Object.assign(v,{name:e.name,price:e.price,ov:cp(e.ov),speed:e.speed,wounds:e.wounds,crits:cp(e.crits)});}
        else if(h.action==='campCargo238'){if(!applyRemoteCargo238(c,v,h,view))return false;}
        else if(h.action==='wreckDestroy240'){if(!applyWreckRemote240(c,v,h,view))return false;}
        else if(h.action==='delete'){if(!D.vehicleCargoAvailable(c,v)||vehicleLocation(c,v).site)return false;while(v.items.length){var row=v.items[0];if(!cargoTake(c,v,cargoKey(row),row.qty)){restoreLocal(c,before,gear);return false;}}c.vehicles.splice(c.vehicles.indexOf(v),1);c.vehActive=Math.max(0,Math.min(c.vehActive,c.vehicles.length-1));}
        else return false;
      }
      c.ut=now();return true;
    }catch(e){restoreLocal(c,before,gear);return false;}
  }
  function applyRemoteCargo238(c,v,h,view){
    if(!view||!Array.isArray(view.vehicleSites)||!view.vehicleSites.some(function(row){return row.did===h.did&&row.hero===h.hero&&row.vehicle===h.vehicle&&row.site===h.site;})||
      !arr(view.locations).some(function(loc){return loc.id===h.site&&loc.status==='abandoned'&&loc.permanent===false;})||arr(view.presence).some(function(row){return row.site===h.site;}))return false;
    var meta=garageCargoSummary238(v);if(!meta)return false;
    var summary={cargo238:true,cargoStamp238:cargoStamp238(v),items:v.items.map(function(e,i){return {id:cargoKey(e),qty:e.qty,root238:meta[i].root,parts238:meta[i].parts};})};
    if(!validateRemotePlan238(summary,h.plan,h.destroyVehicle))return false;
    var maximum=Math.max(vehicleCapacity(v),cargoUsed(c,v));if(!Number.isFinite(maximum)||maximum<0)return false;var dest={id:'vehicle',kind:'vehicle',name:'Личный груз',kg:maximum,caps:{xs:null,s:null,m:null,l:null,xl:null},items:[]};
    var draft=blank();draft.storages=[dest];var kept=[];
    for(var e of v.items){
      var line=h.plan.find(function(x){return x.item===cargoKey(e);}),b=e.bundle?cp(e.bundle):makeBundle(e.id,e.qty);if(b&&!e.bundle)b.root.free=false;
      if(!validBundle(b)||!retirementBranchPlan(cargoRule(c),draft,b,line.parts,[dest],MASTER,null))return false;
      if(line.qty){if(!splitOK(b.root,rootDef(b),line.qty,b.flat.length,true))return false;if(line.qty<b.root.qty){var original=b.root.uid,root=splitRec(b.root,rootDef(b),line.qty,true);root.uid=original;b.root=root;}if(!validBundle(b))return false;
        kept.push(Object.assign({},cp(e),{id:b.root.id,qty:b.root.qty,bundle:b}));}
    }
    kept=kept.concat(dest.items.map(function(e){return {id:e.bundle.root.id,qty:e.bundle.root.qty,uid:uid(),bundle:e.bundle};}));
    var ids=kept.flatMap(function(e){return allRows(e.bundle).map(function(g){return g.uid;});});
    if(kept.length>1000||new Set(ids).size!==ids.length||kept.reduce(function(n,e){return n+cargoWeight(c,e);},0)>maximum+1e-8||h.destroyVehicle&&kept.length)return false;
    if(h.destroyVehicle){c.vehicles.splice(c.vehicles.indexOf(v),1);c.vehActive=Math.max(0,Math.min(c.vehActive,c.vehicles.length-1));}else v.items=kept;
    return true;
  }
  function validVehicleEdit(e){return obj(e)&&typeof e.name==='string'&&e.name.trim()&&e.name.length<=100&&obj(e.ov)&&Number.isFinite(e.ov.load)&&e.ov.load>=0&&nonnegative(e.speed)&&nonnegative(e.wounds)&&e.wounds<=100&&Array.isArray(e.crits)&&e.crits.length<=100&&e.crits.every(function(x){return typeof x==='string'&&x.length<=160;})&&(e.price==null||Number.isFinite(e.price)&&e.price>=0);}
  function masterBuy(r,p,cmd){
    var bs=purchaseBundles(cmd.item,cmd.qty,cmd.pay==='free'),d=D.gd(cmd.item),pay=cmd.pay,cost=pay==='free'?0:d&&Number(d.p||0)*cmd.qty;
    if(!bs||!['treasury','personal','free'].includes(pay)||!Number.isFinite(cost)||cost<0||pay==='treasury'&&!safeMoney(p.money,-cost))return result(false,'Недостаточно средств или некорректная покупка');
    var target=cmd.target;if(!obj(target))return result(false,'Выберите получателя');
    if(target.kind==='store'){
      if(pay==='personal')return result(false,'Для общего имущества используйте казну или бесплатную выдачу');
      var st=chest(p,target.id);if(!st||!addPurchase(r,p,st,{kind:'item',qty:cmd.qty,item:cmd.item,bundles:bs}))return result(false,'Предметы не помещаются');
      if(pay==='treasury')p.money-=cost;log(p,r,MASTER,pay==='free'?'Выдано в '+st.name:'Куплено в '+st.name,'item',cmd.qty,bs[0]);return result(true);
    }
    var t=masterTarget(r,target);if(!t)return result(false,'Получатель недоступен или нет полномочий');
    var h={id:uid(),did:t.did,hero:t.hero,kind:'shop',qty:cmd.qty,bundles:bs,vehicle:target.vehicle||'',pay:pay,cost:cost,hidden:true,masterPrivate:true,at:now(),label:itemName(bs[0])};
    if(t.c){
      if(!applyShopLocal(t.c,h))return result(false,'Не хватает средств или места у NPC');if(pay==='treasury')p.money-=cost;if(D.npcSyncCombat)D.npcSyncCombat();log(p,r,MASTER,'Выдача NPC: '+t.c.name,'item',cmd.qty,bs[0]);return result(true);
    }
    if(pay==='personal'&&!t.m.heroRights.money)return result(false,'Нет права изменять личные деньги');
    if(h.vehicle){var g=getGarage(r,t.did);if(!g||!g.rows.some(function(v){return v.id===h.vehicle;}))return result(false,'Личный транспорт недоступен');}
    return masterDelivery(p,r,t,h,h.label);
  }
  function masterGarage(r,p,cmd){
    var t=masterTarget(r,cmd.target);if(!t||!['add','edit','delete'].includes(cmd.action))return result(false,'Персонаж или действие недоступны');
    var h={id:uid(),did:t.did,hero:t.hero,kind:'garage',qty:1,pay:'free',cost:0,action:cmd.action,hidden:true,masterPrivate:true,at:now(),vehicle:cmd.vehicle||'',expected:cmd.expected||'',edit:cmd.edit||null,spec:cmd.spec||null,label:'Личный транспорт'};
    if(h.action==='add'){var sp=vehicleSpec(h.spec);if(!sp)return result(false,'Неверная стоимость или транспорт');h.pay=sp.pay;h.cost=sp.price;h.label=sp.name;if(h.pay==='treasury'&&!safeMoney(p.money,-h.cost))return result(false,'Недостаточно общей казны');}
    else if(h.action==='edit'&&!validVehicleEdit(h.edit))return result(false,'Некорректные характеристики');
    if(t.c){if(!applyGarageLocal(t.c,h))return result(false,'Нет места, средств или транспорт изменился');if(h.pay==='treasury')p.money-=h.cost;log(p,r,MASTER,'Личный транспорт NPC: '+t.c.name,'vehicle',1,null,null,h.label);return result(true);}
    if(h.pay==='personal'&&!t.m.heroRights.money)return result(false,'Нет разрешения на личную казну');
    if(h.action!=='add'){var g=getGarage(r,t.did);if(!g||!g.rows.some(function(v){return v.id===h.vehicle&&v.stamp===h.expected;}))return result(false,'Снимок транспорта изменился');}
    return masterDelivery(p,r,t,h,h.label);
  }
  function mayApplyMaster(r,h){var rights=r.rights;return (!rights||rights.gear!==false)&&(!(h.pay==='personal')||!rights||rights.money!==false);}
  function deliveryName(h){if(h.kind==='campCollect')return 'Сбор имущества ×'+h.qty;return h.kind==='money'?D.mn(h.qty):h.kind==='shop'||h.kind==='garage'?h.label+(h.kind==='shop'?' ×'+h.qty:''):itemName(h.bundle)+' ×'+h.qty;}
  function receiveDelivery(c,r,h,view){if(!c)return false;
    if(h.kind==='campCollect'){var before=cp(c),gear=cp(D.S.custom.gear),v=h.vehicle&&personalVehicle(c,h.vehicle);
      try{if(h.vehicle){if(!v||!cargoAdd(c,v,h.bundles)){restoreLocal(c,before,gear);return false;}}
        else for(var i=0;i<h.bundles.length;i++){if(!place(c,h.bundles[i],true)){restoreLocal(c,before,gear);return false;}}
        c.ut=now();return true;}catch(e){restoreLocal(c,before,gear);return false;}
    }if(h.kind==='shop'||h.kind==='garage')return mayApplyMaster(r,h)&&(h.kind==='shop'?applyShopLocal(c,h):applyGarageLocal(c,h,view));return h.kind==='money'?moneyAdd(c,h.qty):place(c,h.bundle,h.stableUid===true);}
  function canReserve(p,r,q){
    if(!positive(q.qty))return false;
    if(q.kind==='money')return p.money>=q.qty;
    var st=chest(p,q.storage),s=findStock(p,q.storage,q.item);return !!st&&!lootSourceLocked287(p,st,q.item)&&!st.returning&&(!st.sharedSite218||String(q.did||'').startsWith('npc:')||Number(member(r,q.did)?.build)>=218)&&storeAccess(p,r,st,q.did,q.hero)&&!!s&&splitOK(s.bundle.root,rootDef(s.bundle),q.qty,arr(s.bundle.flat).length);
  }
  function reserve(p,r,q,actor){
    var target=member(r,q.did);if(!target||target.heroId!==q.hero||!canReserve(p,r,q)||q.kind==='item'&&oldInstanceClient(target,findStock(p,q.storage,q.item)?.bundle))return false;
    var h={id:uid(),request:q.id,did:q.did,hero:q.hero,kind:q.kind,qty:q.qty,storage:q.storage||'chest',at:now(),actor:actor};
    if(q.kind==='money')p.money-=q.qty;else{var st=chest(p,q.storage),s=findStock(p,q.storage,q.item),whole=q.qty===s.bundle.root.qty;
      h.bundle=cp(s.bundle);if(Number(target.build)>=208)h.stableUid=true;if(st.kind==='site'){h.stableUid=true;if(!st.sharedSite218||st.claim286){h.hidden=true;h.masterPrivate=true;}}if(whole)st.items.splice(st.items.indexOf(s),1);else{h.bundle.root=splitRec(s.bundle.root,rootDef(s.bundle),q.qty);h.bundle.flat=[];}}
    p.holds.push(h);q.status='delivery';q.delivery=h.id;log(p,r,actor,'Выдача ожидает получения',q.kind,q.qty,h.bundle,q.did,null,null,h.masterPrivate?q.did:null);return true;
  }
  function safeMoney(n,delta){return nonnegative(n)&&Number.isSafeInteger(delta)&&nonnegative(n+delta);}

  function vehicleSpec(cmd){
    var d=cmd.vid&&D.veh(cmd.vid),name=typeof cmd.name==='string'?cmd.name.trim().slice(0,100):'';
    if(cmd.vid&&!d||!d&&!name||!['personal','treasury','free'].includes(cmd.pay))return null;
    var price=cmd.pay==='free'?0:Number(cmd.price);if(!Number.isFinite(price)||price<0||cmd.pay!=='free'&&price<=0||price>Number.MAX_SAFE_INTEGER)return null;
    var kg=d&&d.load!=null?Number(d.load):300;if(!Number.isFinite(kg)||kg<0)return null;
    return {vid:d?d.id:'',name:name||d.n,price:price,pay:cmd.pay,kg:kg};
  }
  function newStarter(p){var x=cp(starter(p));return {id:'chest',name:'Сундук отряда',kg:x.kg,caps:x.caps,items:[]};}
  // b196: the free chest is a fallback, not an additional permanent store.
  // Never mutate source or destination until every row fits, including reservations.
  function fullStore(st){return st&&st.id!=='chest'&&(st.kind==='vehicle'?st.kg>0:['grav','carrier','container'].includes(st.kind));}
  function fullCount(p,except){return p.storages.filter(function(x){return x.id!==except&&fullStore(x)&&!x.awaitingEscort223&&x.access!=='private';}).length;}
  function reconcileStarter(r,p){
    var c=chest(p,'chest'),stores=p.storages.filter(function(st){return fullStore(st)&&c&&st.access!=='private'&&!st.awaitingEscort223&&!st.carrier&&!st.campParked221&&(!st.campTravel221||st.defaultEscort223)&&(!storeSite(p,r,st)||storeSite(p,r,st)==='field');});
    if(!c){
      if(!fullCount(p)&&starter(p).enabled&&p.storages.length<30){p.storages.push(newStarter(p));log(p,r,MASTER,'Стартовый сундук восстановлен','storage',1,null,null,'Сундук отряда');return true;}
      return false;
    }
    if(!stores.length||storeBusy(p,c.id))return false;
    // Keep an overfull chest until the owner actually distributes the goods.
    // Retry on all successful stock/settings/ack operations, and when a host first opens the room.
    for(var i=0;i<stores.length;i++){var st=stores[i];if(st.returning)continue;var draft=cp(st),ok=true;
      for(var j=0;j<c.items.length;j++){var e=c.items[j];if(!fits(r,p,draft,e.bundle)){ok=false;break;}draft.items.push(e);}
      if(!ok)continue;
      p.starter=cp(starter(p));st.items=draft.items;p.storages.splice(p.storages.indexOf(c),1);
      log(p,r,MASTER,'Стартовый сундук заменён','storage',1,null,null,st.name);return true;
    }
    return false;
  }
  function reconcileStored(r){
    if(!r||!r.party||!canHost())return r;
    var p=party(r),c=chest(p,'chest'),n=fullCount(p);
    if(c?(!n||storeBusy(p,c.id)):(n||!starter(p).enabled||p.storages.length>=30))return r;
    var draft=cp(p);if(!reconcileStarter(r,draft))return r;
    var id=r.id,ok=write(function(){var live=hostRoom(id);if(!live)return false;var p=ensure(live);if(!reconcileStarter(live,p))return false;p.rev++;return true;});
    return hostRoom(id)||r;
  }
  function addVehicle(r,p,cmd,did,escort){
    var v=vehicleSpec(cmd);if(!v)return result(false,'Укажите транспорт и допустимую цену');
    if(v.pay==='treasury'&&!safeMoney(p.money,-v.price))return result(false,'Недостаточно общей казны');
    if(p.storages.length>=30)return result(false,'Слишком много хранилищ');
    var draft=cp(p),id=uid(),st={id:id,name:v.name+' · грузовой отсек',kind:'vehicle',kg:v.kg,caps:{xs:null,s:null,m:null,l:null,xl:null},items:[],vehicle:{id:id,vid:v.vid,name:v.name,tag:'party',price:v.price,free:v.pay==='free',ov:{},speed:0,wounds:0,crits:[],rev:0}};
    assignEscort223(draft,st,escort);
    if(escort){
      st.ownership='shared';
      st.access='shared';
      st.campOwner223={did:escort.did,hero:escort.hero};
    }else st.ownership='unassigned';
    draft.storages.push(st);
    if(stockSize(draft)>140000)return result(false,'Слишком большой объём данных имущества');
    p.storages=draft.storages;if(draft.starter)p.starter=draft.starter;
    if(v.pay==='treasury')p.money-=v.price;
    log(p,r,did,v.pay==='free'?'Получен транспорт':'Приобретён транспорт','vehicle',1,null,null,v.name);
    reconcileStarter(r,p);
    return result(true);
  }
  function editVehicle(r,p,cmd,did){
    var st=chest(p,cmd.storage),v=st&&st.vehicle,ov=cmd.ov;
    if(!v||cmd.expected!==v.rev||!obj(ov)||typeof cmd.name!=='string'||!cmd.name.trim()||cmd.name.length>100||!Number.isFinite(ov.load)||ov.load<0||!nonnegative(cmd.speed)||!nonnegative(cmd.wounds)||cmd.wounds>100||!Array.isArray(cmd.crits)||cmd.crits.length>100||!cmd.crits.every(function(x){return typeof x==='string'&&x.length<=160;})||cmd.price!=null&&(!Number.isFinite(cmd.price)||cmd.price<0))return result(false,'Транспорт изменился или введены некорректные данные');
    var draft=cp(p),d=chest(draft,st.id);d.vehicle=Object.assign({},d.vehicle,{name:cmd.name,ov:cp(ov),speed:cmd.speed,wounds:cmd.wounds,crits:cp(cmd.crits),price:cmd.price,rev:v.rev+1});d.name=cmd.name+' · грузовой отсек';d.kg=ov.load;
    if(!fullCount(draft)&&!chest(draft,'chest')&&starter(draft).enabled&&draft.storages.length>=30)return result(false,'Нет места для стартового сундука');
    p.storages=draft.storages;if(draft.starter)p.starter=draft.starter;log(p,r,did,'Транспорт обновлён','vehicle',1,null,null,d.vehicle.name);return result(true);
  }
  function storeBusy(p,id,item){return p.holds.some(function(h){return h.storage===id&&['item','container','campCollect'].includes(h.kind);})||
    p.requests.some(function(q){return q.storage===id&&['item','container','campCollect'].includes(q.kind)&&['pending','delivery'].includes(q.status)&&(!item||q.item===item);});}
  function moveStock(r,p,cmd){
    var a=chest(p,cmd.storage),b=chest(p,cmd.to),e=a&&findStock(p,a.id,cmd.item);
    if(!a||!b||a===b||a.returning||b.returning||!e||!positive(cmd.qty)||!splitOK(e.bundle.root,rootDef(e.bundle),cmd.qty,e.bundle.flat.length))return false;
    if(p.requests.some(function(q){return q.kind==='item'&&q.storage===a.id&&q.item===e.id&&q.status==='pending';}))return false;
    var x=cp(e.bundle),whole=cmd.qty===e.bundle.root.qty;if(!whole){x.root=splitRec(e.bundle.root,rootDef(e.bundle),cmd.qty);x.flat=[];}else a.items.splice(a.items.indexOf(e),1);
    if(!addStock(r,p,b,x))return false;return x;
  }
  function destroyStore(r,p,cmd,did){
    var st=chest(p,cmd.storage);if(!st||st.claim286||st.returning||storeBusy(p,st.id)||cmd.confirm!==true||!Array.isArray(cmd.plan)||cmd.plan.length!==st.items.length)return result(false,'Есть незавершённые операции или состав хранилища изменился');
    var draft=cp(p),source=chest(draft,st.id),logs=[];if(fullStore(source)&&!fullCount(draft,source.id)&&!chest(draft,'chest')&&starter(draft).enabled)draft.storages.push(newStarter(draft));if(new Set(cmd.plan.map(function(x){return x.item;})).size!==st.items.length)return result(false,'План спасения неполный');
    for(var i=0;i<cmd.plan.length;i++){var line=cmd.plan[i],e=findStock(draft,source.id,line.item);if(!e||line.qty!==e.bundle.root.qty)return result(false,'Состав хранилища изменился');
      var b=e.bundle;if(line.to==='destroy'){source.items.splice(source.items.indexOf(e),1);logs.push(['Уничтожено в '+source.name,b]);}
      else{var dest=chest(draft,line.to);if(!dest||dest.kind==='site'||!moveStock(r,draft,{storage:source.id,to:dest.id,item:e.id,qty:line.qty}))return result(false,'Спасённое имущество не помещается');logs.push(['Спасено: '+source.name+' → '+dest.name,b]);}
    }
    if(source.items.length)return result(false,'Не все вещи обработаны');
    if(source.id==='chest'){draft.starter=cp(starter(draft));draft.starter.enabled=false;}
    draft.storages.splice(draft.storages.indexOf(source),1);
    p.storages=draft.storages;if(draft.starter)p.starter=draft.starter;
    logs.forEach(function(x){log(p,r,did,x[0],'item',x[1].root.qty,x[1]);});log(p,r,did,st.kind==='vehicle'?'Транспорт уничтожен':'Хранилище уничтожено','storage',1,null,null,st.name);return result(true);
  }
  function campRetirementPlan(p,r,site){
    var loc=siteRecord(p,site);
    if(!loc||loc.permanent!==false||loc.status!=='abandoned'||arr(p.presence).some(function(a){return a.site===site;}))return null;
    var cars=arr(p.vehicleSites).filter(function(row){return row.site===site;});
    if(cars.some(function(row){return !validId(row.vehicle)||presenceBusy(p,row.did);}))return null;
    var stores=p.storages.filter(function(st){return storeSite(p,r,st)===site;});
    if(stores.some(function(st){return st.returning||storeBusy(p,st.id)||storeEscort223(st);}))return null;
    return {loc:loc,stores:stores,cars:cars};
  }
  function campRetirementDestinations(p,site,asset){
    return locations(p).filter(function(loc){
      return loc.id!=='field'&&loc.id!==site&&loc.permanent&&mayEnter(p,loc.id)&&
        (!asset.owner?!loc.hidden:knownCamp220(p,loc.id,asset.owner.did,asset.owner.hero));
    });
  }
  function sameOwner(a,b){
    return a&&b?a.did===b.did&&a.hero===b.hero:!a&&!b;
  }
  function retirementPrivate(store){
    return store.access==='private'||store.kind==='site'&&!store.sharedSite218;
  }
  function retirementStockDestinations(r,p,site,source,excluded){
    var allowed=new Set(campRetirementDestinations(p,site,source).map(function(loc){return loc.id;}));
    return p.storages.filter(function(st){
      return st!==source&&!(excluded&&excluded.has(st.id))&&allowed.has(storeSite(p,r,st))&&
        !st.returning&&!st.awaitingEscort223&&!storeBusy(p,st.id)&&sameOwner(st.owner,source.owner)&&
        retirementPrivate(st)===retirementPrivate(source)&&
        (st.kind!=='site'||st.sharedSite218||!!st.owner);
    });
  }
  function retirementBranches(bundle){
    return arr(bundle.root.contents).concat(bundle.flat.filter(function(g){return g.car===bundle.root.uid;}));
  }
  // Enumerate the complete tree, retaining parent links and stable UIDs.
  // Inline contents and flat carrier links are both existing bundle formats.
  function retirementTree238(bundle){
    var rows=[],seen=new Set([bundle.root.uid]);
    function walk(parent,depth){
      arr(parent.contents).concat(bundle.flat.filter(function(g){return g.car===parent.uid;})).forEach(function(g){
        if(seen.has(g.uid))return;seen.add(g.uid);rows.push({g:g,parent:parent.uid,depth:depth});walk(g,depth+1);
      });
    }
    walk(bundle.root,1);return rows;
  }
  function retirementBranchFlat(bundle,branch){
    return descendants({ge:bundle.flat},branch);
  }
  function extractRetirementBranch(bundle,branch){
    var flat=retirementBranchFlat(bundle,branch),ids=new Set(flat.concat(branch).map(function(g){return g.uid;}));
    var parent=allRows(bundle).find(function(g){return Array.isArray(g.contents)&&g.contents.includes(branch);});
    if(parent)parent.contents=parent.contents.filter(function(g){return g!==branch;});
    bundle.flat=bundle.flat.filter(function(g){return !ids.has(g.uid);});
    branch.slot='';branch.car='';branch.homeSlot='';delete branch.landedAt;
    return {root:branch,flat:flat,defs:bundle.defs};
  }
  function retirementBranchPlan(r,p,bundle,choices,destinations,did,owner){
    if(choices===undefined)return true;
    if(!validBundle(bundle))return false;
    var tree=retirementTree238(bundle),depth=new Map(tree.map(function(x){return [x.g.uid,x.depth];}));
    if(!Array.isArray(choices)||choices.length>tree.length||
      new Set(choices.map(function(line){return line?.item;})).size!==choices.length||choices.some(function(line){return !line||!depth.has(line.item);}))return false;
    // Apply deepest explicitly selected branches first, so an ancestor can
    // be destroyed while a nested descendant survives independently.
    for(var line of choices.slice().sort(function(a,b){return depth.get(b.item)-depth.get(a.item);})){
      var branch=retirementTree238(bundle).find(function(x){return x.g.uid===line.item;})?.g;
      var destination=branch&&destinations.find(function(st){return st.id===line.to;});
      if(!branch||!destination&&line.to!=='destroy')return false;
      var part=extractRetirementBranch(bundle,branch),before=part.root.qty,kept=line.to==='destroy'?0:line.qty===undefined?before:line.qty;
      if(!validBundle(part)||!Number.isSafeInteger(kept)||kept<0||kept>before||destination&&!kept||line.to==='destroy'&&line.qty!==undefined&&line.qty!==0)return false;
      if(kept){
        if(!splitOK(part.root,rootDef(part),kept,part.flat.length,true))return false;
        if(kept<before){var original=part.root.uid,root=splitRec(part.root,rootDef(part),kept,true);root.uid=original;part.root=root;}
        if(!retirementAdd238(r,p,destination,part))return false;
        log(p,r,did,'Вложение сохранено: '+destination.name,'item',kept,part,null,null,null,owner?.did);
      }
      if(kept<before)log(p,r,did,'Вложение уничтожено при разборе лагеря','item',before-kept,part,null,null,null,owner?.did);
    }
    return validBundle(bundle);
  }
  function retirementAdd238(r,p,st,b){
    var ids=new Set(arr(st.items).flatMap(function(entry){return allRows(entry.bundle).map(function(g){return g.uid;});}));
    if(allRows(b).some(function(g){return ids.has(g.uid);}))return false;
    // This is a validated same-owner retirement destination, not a public deposit.
    // Reuse the normal capacity test without making an owned site public.
    if(st.kind==='site'&&!st.sharedSite218&&st.owner){
      var preview=Object.assign({},st,{sharedSite218:true});if(!validBundle(b)||!fits(r,p,preview,b)||stockSize(p)+byteSize(b)>140000)return false;
      st.items.push({id:uid(),bundle:cp(b)});return true;
    }
    return addStock(r,p,st,b);
  }
  function retirementBundleCount(bundle){
    return allRows(bundle).reduce(function(n,g){return n+g.qty;},0);
  }
  function retireStock(r,p,site,st,line,keepShell,did,excluded){
    if(line.items===undefined)return true;
    if(!Array.isArray(line.items)||line.items.length!==st.items.length||
      new Set(line.items.map(function(item){return item&&item.item;})).size!==st.items.length)return false;
    var destinations=retirementStockDestinations(r,p,site,st,excluded),retained=[];
    for(var entry of st.items){
      var choice=line.items.find(function(item){return item&&item.item===entry.id;});
      var bundle=cp(entry.bundle),before=bundle.root.qty,kept=choice?.qty;
      if(!Number.isSafeInteger(kept)||kept<0||kept>before||
        !retirementBranchPlan(r,p,bundle,choice.parts,destinations,did,st.owner))return false;
      if(!kept&&choice.to!=='destroy')return false;
      if(kept){
        var destination=choice.to==='retain'&&keepShell?st:destinations.find(function(item){return item.id===choice.to;});
        if(!destination||!splitOK(bundle.root,rootDef(bundle),kept,bundle.flat.length,true))return false;
        if(kept<before){
          var root=splitRec(bundle.root,rootDef(bundle),kept,true);
          // The rest of the original stack is destroyed, so there is no second surviving UID.
          root.uid=entry.bundle.root.uid;
          bundle.root=root;
        }
        if(destination===st)retained.push({id:entry.id,bundle:bundle});
        else if(!retirementAdd238(r,p,destination,bundle))return false;
        log(p,r,did,'Сохранена часть груза: '+destination.name,'item',kept,bundle,null,null,null,st.owner?.did);
      }
      if(kept<before)log(p,r,did,'Уничтожено при разборе лагеря','item',before-kept,entry.bundle,null,null,null,st.owner?.did);
    }
    st.items=retained;
    return true;
  }
  function parkedVehicleKey(row){
    return JSON.stringify([row.did,row.hero,row.vehicle]);
  }
  function parkedVehicleName(r,row){
    var c=row.did==='npc:'+row.hero&&D.get(row.hero);
    var vehicle=c&&placeRoom(c)===r?personalVehicle(c,row.vehicle):getGarage(r,row.did)?.rows.find(function(g){return g.id===row.vehicle;});
    return vehicle?.name||'Личный транспорт';
  }
  function retirementLocalCar238(r,row){
    var c=row.did==='npc:'+row.hero&&D.get(row.hero),v=c&&c.locked&&placeRoom(c)===r&&personalVehicle(c,row.vehicle);
    if(!v)return null;
    var items=arr(v.items).map(function(e){
      var b=e.bundle?cp(e.bundle):makeBundle(e.id,e.qty);if(b&&!e.bundle)b.root.free=false;
      return {id:cargoKey(e),bundle:b};
    });
    if(items.some(function(e){return !validId(e.id)||!validBundle(e.bundle);})||new Set(items.map(function(e){return e.id;})).size!==items.length||
      new Set(items.flatMap(function(e){return allRows(e.bundle).map(function(g){return g.uid;});})).size!==items.flatMap(function(e){return allRows(e.bundle);}).length)return null;
    return {c:c,v:v,stamp:vehicleStamp(v),store:{id:'vehicle:'+row.vehicle,name:parkedVehicleName(r,row),kind:'vehicle',access:'private',owner:{did:row.did,hero:row.hero},items:items}};
  }
  function parkedVehicleRemote238(r,row){
    var t=masterTarget(r,{kind:'player',id:row.did}),garage=t&&Number(t.m.build)>=238&&t.hero===row.hero&&getGarage(r,row.did),v=garage&&garage.rows.find(function(x){return x.id===row.vehicle;});
    return v&&validCargoSummary238(v)?{target:t,vehicle:v}:null;
  }

  // b240: a wreck is a stationary campaign record, never another active vehicle.
  // Host holds the selected manifest inaccessible until the owner's durable receipt.
  function wreckSourceValid240(rows){return Array.isArray(rows)&&rows.length<=100&&new Set(rows.map(e=>e.id)).size===rows.length&&rows.every(e=>validId(e.id)&&validBundle(e.bundle))&&new Set(rows.flatMap(e=>allRows(e.bundle).map(g=>g.uid))).size===rows.flatMap(e=>allRows(e.bundle)).length;}
  function wreckSource240(v){var rows=arr(v.items).map(function(e){var b=e.bundle?cp(e.bundle):makeBundle(e.id,e.qty);if(b&&!e.bundle){b.root.uid=cargoKey(e);b.root.free=false;}return {id:cargoKey(e),bundle:b};});return wreckSourceValid240(rows)?rows:null;}
  function wreckStamp240(rows){return cargoStamp238({id:'wreck240',items:rows.map(e=>({id:e.bundle.root.id,uid:e.bundle.root.uid,qty:e.bundle.root.qty,bundle:e.bundle}))});}
  function wreckSelect240(r,rows,plan){
    if(!wreckSourceValid240(rows)||!remoteCargoPlanValid238(plan)||plan.length!==rows.length)return null;
    var p=blank(),dest={id:'vehicle',name:'Остатки',kind:'vehicle',kg:Number.MAX_SAFE_INTEGER,caps:{xs:null,s:null,m:null,l:null,xl:null},items:[]};p.storages=[dest];
    for(var e of rows){var line=plan.find(x=>x.item===e.id),b=cp(e.bundle);if(!line||line.qty>b.root.qty||!retirementBranchPlan(r,p,b,line.parts,[dest],MASTER,null))return null;
      if(line.qty){if(!splitOK(b.root,rootDef(b),line.qty,b.flat.length,true))return null;if(line.qty<b.root.qty){var original=b.root.uid;b.root=splitRec(b.root,rootDef(b),line.qty,true);b.root.uid=original;}if(!retirementAdd238(r,p,dest,b))return null;}}
    return wreckSourceValid240(dest.items)?dest.items:null;
  }
  function wreckPending240(p,w){return w.pending||p.holds.some(h=>h.wreck===w.id);}
  function wreckActor240(r,did,cmd){var who=propertyActor(r,did,cmd);return who&&who.did!==MASTER&&campAudience220(r).find(a=>a.did===who.did&&a.hero===who.hero);}
  function wreckKey240(a,b){return a&&b&&a.did===b.did&&a.hero===b.hero;}
  function wreckAdmitted240(p,r,site,owner){
    // Explicit presence in that physical scene, active online PCs at the field,
    // and the actual owner. Admission is NOT presence; it requires an explicit visit.
    return campAudience220(r).filter(a=>present(p,a.did,a.hero)===(site||'field')&&(wreckKey240(a,owner)||arr(p.presence).some(z=>wreckKey240(z,a)&&z.site===site)||a.did.startsWith('npc:')&&arr(r.npcs).some(n=>n.heroId===a.hero&&n.fighter)||member(r,a.did)&&now()-Number(member(r,a.did).lastSeen||0)<90000)).map(a=>({did:a.did,hero:a.hero,name:a.name}));
  }
  function wreckMayTake240(p,w,actor,master){return w.owner&&w.access!=='shared'?wreckKey240(w.owner,actor):master||p.mode!=='steward'||manager(p,actor.did);}
  function wreckView240(p,r,did){var who=member(r,did),actor=who&&{did:did,hero:who.heroId};return arr(p.wrecks240).filter(w=>!w.closed&&(did===MASTER||w.admitted.some(a=>wreckKey240(a,actor)))).map(function(w){var x=cp(w);if(did!==MASTER){x.items=w.pending||!w.people.some(a=>wreckKey240(a,actor))||!wreckMayTake240(p,w,actor,false)?[]:x.items;x.canTake=wreckMayTake240(p,w,actor,false);delete x.admitted;delete x.owner;delete x.source;delete x.vehicle; }return x;});}
  function wreckClose240(p,w){if(wreckPending240(p,w))return false;w.people=[];w.items=[];w.closed=true;return true;}
  function applyWreckRemote240(c,v,h,view){
    if(!view||!arr(view.wrecks240).some(w=>w.id===h.wreck&&w.pending===h.id)||h.hero!==c.id)return false;
    var rows=wreckSource240(v),kept=rows&&wreckSelect240(cargoRule(c),rows,h.plan);
    if(!kept||wreckStamp240(kept)!==h.salvageStamp)return false;
    c.vehicles.splice(c.vehicles.indexOf(v),1);c.vehActive=Math.max(0,Math.min(c.vehActive,c.vehicles.length-1));return true;
  }
  function wreckMasterDestroy240(p,r,cmd){
    if(cmd.confirm!==true||cmd.expected!==p.rev||arr(p.wrecks240).filter(w=>!w.closed).length>=30)return result(false,'Снимок изменился или слишком много открытых мест');
    var rows,owner=null,source,car,c,t,site,name,stamp;
    if(cmd.target?.kind==='store'){
      source=chest(p,cmd.target.id);if(!source||source.kind!=='vehicle'||source.returning||storeBusy(p,source.id))return result(false,'Транспорт занят или недоступен');
      rows=cp(source.items);owner=source.owner||null;site=storeSite(p,r,source)||'field';name=source.vehicle?.name||source.name;stamp=wreckStamp240(rows);
    }else{
      t=masterTarget(r,cmd.target);if(!t||t.m&&(t.m.kicked||Number(t.m.build)<240))return result(false,'Нет прав, актуальной b240 или владелец недоступен');
      owner={did:t.c?'npc:'+t.c.id:t.did,hero:t.hero};c=t.c;
      if(arr(p.wrecks240).some(w=>!w.closed&&wreckKey240(w.owner,owner)&&w.vehicle===cmd.vehicle)||p.holds.some(h=>h.hero===t.hero&&h.did===t.did))return result(false,'Операция уже ожидает разрешения');
      car=c?personalVehicle(c,cmd.vehicle):getGarage(r,t.did)?.rows.find(v=>v.id===cmd.vehicle);
      if(!car)return result(false,'Нет актуального транспорта');
      rows=c?wreckSource240(car):car.wreckCargo240;stamp=c?cargoStamp238(car):car.cargoStamp238;name=car.name||'Транспорт';
      site=arr(p.vehicleSites).find(z=>wreckKey240(z,owner)&&z.vehicle===cmd.vehicle)?.site||present(p,owner.did,owner.hero);
    }
    if(!rows||!wreckSourceValid240(rows)||stamp!==cmd.stamp)return result(false,'Нет полного актуального снимка груза');
    var selected=wreckSelect240(r,rows,cmd.plan);if(!selected)return result(false,'Недопустимый план спасения (вложение, количество или UID)');
    // Check cross-ledger collisions excluding only the source store being consumed.
    var draft=cp(p);if(source)draft.storages=draft.storages.filter(z=>z.id!==source.id);
    if(selected.some(e=>stockContainsUid(draft,e.bundle)))return result(false,'UID уже существует в другом хранилище');
    var w={id:uid(),name:('Остатки '+name).slice(0,200),site:site||'field',owner:owner,access:source?(source.access==='private'?'private':'shared'):'private',vehicle:source?source.id:cmd.vehicle,source:source?'store':cmd.target.kind,at:now(),permanent:false,people:[],admitted:wreckAdmitted240(p,r,site,owner),items:selected};
    if(owner&&!w.admitted.some(a=>wreckKey240(a,owner)))w.admitted.push(Object.assign({name:actorName(r,owner.did)},owner));
    if(stockSize(draft)+byteSize(w)>135000)return result(false,'Нет резерва для безопасной передачи груза');
    if(t&&t.m){
      var h={id:uid(),did:t.did,hero:t.hero,kind:'garage',qty:1,pay:'free',cost:0,action:'wreckDestroy240',hidden:true,masterPrivate:true,at:now(),vehicle:cmd.vehicle,expected:stamp,wreck:w.id,plan:cp(cmd.plan),salvageStamp:wreckStamp240(selected),label:w.name};
      if(stockSize(draft)+byteSize(w)+byteSize(h)>135000)return result(false,'Нет резерва передачи');
      var queued=masterDelivery(p,r,t,h,w.name);if(!queued.ok)return queued;w.pending=h.id;
    }else if(c){c.vehicles.splice(c.vehicles.indexOf(car),1);c.vehActive=Math.max(0,Math.min(c.vehActive,c.vehicles.length-1));c.ut=now();}
    else p.storages=p.storages.filter(z=>z!==source);
    if(!w.pending&&owner)p.vehicleSites=arr(p.vehicleSites).filter(z=>!(wreckKey240(z,owner)&&z.vehicle===w.vehicle));
    p.wrecks240=arr(p.wrecks240).concat(w);log(p,r,MASTER,w.pending?'Ожидается автоматическая квитанция':'Созданы остатки','vehicle',1,null,null,w.name,null,owner?.did);return result(true,'',w.pending?'delivery':'applied');
  }
  function wreckAck240(p,r,did,cmd,h,req){var w=arr(p.wrecks240).find(z=>z.id===h.wreck&&!z.closed);if(!w)return result(false,'Нет места операции');
    if(h.action==='wreckDestroy240'){
      if(w.pending!==h.id)return result(false,'Квитанция не соответствует операции');
      if(cmd.received){delete w.pending;p.vehicleSites=arr(p.vehicleSites).filter(z=>!(wreckKey240(z,w.owner)&&z.vehicle===w.vehicle));r.partyGarage=arr(r.partyGarage).map(g=>g.did===did?Object.assign({},g,{rows:g.rows.filter(v=>v.id!==h.vehicle||v.cargoStamp238!==h.expected)}):g);}
      else{delete w.pending;w.closed=true;w.items=[];}
    }else if(!cmd.received){w.items.push({id:uid(),bundle:h.bundle});}
    if(req){req.status=cmd.received?'applied':'rejected';if(!cmd.received)req.why='Состав, права или вместимость изменились; операция отклонена';}
    log(p,r,MASTER,cmd.received?(h.action==='wreckDestroy240'?'Остатки переданы':'Имущество из остатков получено'):(h.action==='wreckDestroy240'?'Разрушение отклонено':'Возвращено в остатки'),h.action==='wreckDestroy240'?'vehicle':'item',h.qty,h.bundle||null,did,w.name,null,w.owner&&w.access!=='shared'?w.owner.did:null);
    p.holds.splice(p.holds.indexOf(h),1);
    if(w.finishPending&&!wreckPending240(p,w)){delete w.finishPending;if(!w.permanent)wreckClose240(p,w);}
    return result(true,'','settled');
  }
  function wreckHost240(p,r,did,cmd){
    var master=did===MASTER;if(cmd.type==='wreckDestroy240')return master?wreckMasterDestroy240(p,r,cmd):result(false,'Только мастер');
    var w=arr(p.wrecks240).find(z=>z.id===cmd.wreck&&!z.closed);if(!w||cmd.expected!==p.rev)return result(false,'Место изменилось, обновите снимок');
    var delegated=master&&cmd.type==='wreckTake240'&&validId(cmd.targetDid)&&validId(cmd.targetHero),who=delegated?campAudience220(r).find(a=>a.did===cmd.targetDid&&a.hero===cmd.targetHero):wreckActor240(r,did,cmd),idx=who?w.people.findIndex(a=>wreckKey240(a,who)):-1;
    if(cmd.type==='wreckMaster240'){
      if(!master||cmd.confirm!==true)return result(false,'Только подтверждённое действие мастера');
      if(cmd.action==='permanent'){if(typeof cmd.value!=='boolean'||w.finishPending)return result(false,'Недопустимое изменение');w.permanent=cmd.value;return result(true);}
      if(cmd.action==='admit'){var allowed=campAudience220(r).find(a=>a.did===cmd.did&&a.hero===cmd.targetHero);if(!allowed)return result(false,'Персонаж не входит в кампанию');if(!w.admitted.some(a=>wreckKey240(a,allowed)))w.admitted.push(allowed);return result(true);}
      if(cmd.action==='remove'){var a=w.people.find(z=>z.did===cmd.did&&z.hero===cmd.targetHero);if(!a)return result(false,'Участник отсутствует');if(w.people.length===1&&!w.permanent&&!wreckPending240(p,w))return wreckClose240(p,w)?result(true):result(false);w.people=w.people.filter(z=>z!==a);if(!w.people.length&&!w.permanent&&wreckPending240(p,w))w.finishPending=true;return result(true);}
      if(cmd.action==='finish'||cmd.action==='delete'){if(cmd.action==='delete'&&!w.permanent)return result(false,'Используйте завершение осмотра');if(wreckPending240(p,w)){if(cmd.action==='delete')return result(false,'Ожидается квитанция');w.finishPending=true;w.people=[];return result(true,'','delivery');}if(cmd.action==='finish'&&w.permanent){w.people=[];return result(true);}return wreckClose240(p,w)?result(true):result(false);}
      return result(false,'Неизвестное действие');
    }
    if(!who||!w.admitted.some(a=>wreckKey240(a,who))||w.pending||w.finishPending)return result(false,'Осмотр пока недоступен');
    if(cmd.type==='wreckEnter240'){if(arr(p.wrecks240).some(z=>z!==w&&!z.closed&&z.people.some(a=>wreckKey240(a,who))))return result(false,'Сначала явно покиньте другое исследуемое место');if(idx<0)w.people.push({did:who.did,hero:who.hero,name:who.name});return result(true);}
    if(cmd.type==='wreckExit240'){if(idx<0)return result(false,'Вы не присутствуете');if(w.people.length===1&&!w.permanent){if(cmd.confirm!==true||wreckPending240(p,w))return result(false,'Нужны подтверждение последнего ухода и окончание передачи');return wreckClose240(p,w)?result(true):result(false);}w.people.splice(idx,1);return result(true);}
    if(cmd.type==='wreckTake240'){
      if(idx<0||!wreckMayTake240(p,w,who,master)||presenceBusy(p,who.did)||delegated&&!who.did.startsWith('npc:')&&!member(r,who.did)?.heroRights?.gear)return result(false,'Нет доступа или есть операция');
      var e=w.items.find(z=>z.id===cmd.item);if(!e||!positive(cmd.qty)||!splitOK(e.bundle.root,rootDef(e.bundle),cmd.qty,e.bundle.flat.length,true))return result(false,'Количество изменилось или нельзя разделить');
      var whole=cmd.qty===e.bundle.root.qty,b=cp(e.bundle),rest=cp(e.bundle.root);if(!whole){if(w.items.length+p.holds.filter(h=>h.wreck===w.id).length>=100)return result(false,'Нет резерва для возврата отдельного стака');b.root=splitRec(rest,rootDef(b),cmd.qty,true);b.flat=[];}
      var localTake=master&&who.did==='npc:'+who.hero;
      if(localTake){var c=D.get(who.hero);if(!c)return result(false,'NPC недоступен');var before=cp(c),gear=cp(D.S.custom.gear);if(!place(c,b,true)){restoreLocal(c,before,gear);return result(false,'Нет места у NPC');}}
      else{var h={id:uid(),did:who.did,hero:who.hero,kind:'item',qty:cmd.qty,action:'wreckTake240',wreck:w.id,bundle:b,stableUid:true,hidden:!!w.owner,masterPrivate:!!w.owner,at:now()};if(stockSize(p)+byteSize(h)>140000)return result(false,'Нет резерва передачи');p.holds.push(h);}
      if(whole)w.items.splice(w.items.indexOf(e),1);else e.bundle.root=rest;
      log(p,r,who.did,localTake?'Получено из '+w.name:'Получение из остатков ожидает квитанции','item',cmd.qty,b,null,null,null,w.owner&&w.access!=='shared'?w.owner.did:null);
      return result(true,'',localTake?'applied':'delivery');
    }return result(false,'Неизвестная операция');
  }

  function masterCampCargo238(p,r,cmd){
    var source=campRetirementPlan(p,r,cmd.site),row=source&&source.cars.find(function(x){return parkedVehicleKey(x)===cmd.key;}),remote=row&&parkedVehicleRemote238(r,row);
    if(!remote||p.rev!==cmd.expected||cmd.confirm!==true||cmd.stamp!==remote.vehicle.cargoStamp238||!validateRemotePlan238(remote.vehicle,cmd.plan,cmd.destroyVehicle))return result(false,'Снимок транспорта изменился, план неполный или нет прав');
    var h={id:uid(),did:row.did,hero:row.hero,kind:'garage',qty:1,pay:'free',cost:0,action:'campCargo238',hidden:true,masterPrivate:true,at:now(),vehicle:row.vehicle,expected:cmd.stamp,
      site:cmd.site,plan:cp(cmd.plan),destroyVehicle:cmd.destroyVehicle,label:'Личный груз · '+remote.vehicle.name};
    return masterDelivery(p,r,remote.target,h,h.label);
  }
  function retireAbandonedCamp(p,r,did,cmd){
    var draft=cp(p),source=campRetirementPlan(draft,r,cmd.site),plan=cmd.plan,cars=cmd.vehicles||[];
    if(!source||cmd.confirm!==true||cmd.expected!==p.rev||!Array.isArray(plan)||plan.length!==source.stores.length||
      new Set(plan.map(function(x){return x&&x.storage;})).size!==plan.length||
      !Array.isArray(cars)||cars.length!==source.cars.length||
      new Set(cars.map(function(row){return row&&row.key;})).size!==cars.length)
      return result(false,'Место занято, изменилось или план неполный');
    var excluded=new Set(source.stores.map(function(st){return st.id;})),localUpdates=[];
    for(var row of source.cars){
      var choice=cars.find(function(item){return item&&item.key===parkedVehicleKey(row);});
      var owner={did:row.did,hero:row.hero};
      var destination=choice&&campRetirementDestinations(draft,cmd.site,{owner:owner}).find(function(loc){return loc.id===choice.to;});
      if(!choice||!destination&&choice.to!=='destroy')return result(false,'Личному транспорту нужно доступное постоянное место');
      // Only local full NPC cargo can join this single-save transaction. Guest
      // cargo is owned by a different save; never silently destroy it from a summary.
      if(choice.items!==undefined||choice.to==='destroy'){
        var local=retirementLocalCar238(r,row);
        if(!local||choice.stamp!==local.stamp||!Array.isArray(choice.items)||!retireStock(r,draft,cmd.site,local.store,choice,!!destination,did,excluded))return result(false,'Личный груз изменился или план/права не позволяют безопасно его изменить');
        var rest=local.store.items.map(function(e){var old=local.v.items.find(function(x){return cargoKey(x)===e.id;});return Object.assign({},cp(old),{id:e.bundle.root.id,qty:e.bundle.root.qty,bundle:e.bundle});});
        localUpdates.push({c:local.c,v:local.v,stamp:local.stamp,items:rest,destroy:choice.to==='destroy'});
      }
      if(destination){row.site=destination.id;log(draft,r,did,'Личный транспорт сохранён в '+destination.name,'vehicle',1,null,null,parkedVehicleName(r,row),null,row.did);}
      else{draft.vehicleSites.splice(draft.vehicleSites.indexOf(row),1);log(draft,r,did,'Личный транспорт уничтожен','vehicle',1,null,null,parkedVehicleName(r,row),null,row.did);}
    }
    for(var st of source.stores){
      var line=plan.find(function(x){return x&&x.storage===st.id;});
      var destination=line&&campRetirementDestinations(draft,cmd.site,st).find(function(loc){return loc.id===line.to;});
      if(!line||!destination&&line.to!=='destroy'||!retireStock(r,draft,cmd.site,st,line,!!destination,did,excluded))
        return result(false,'Проверьте судьбу каждой записи, доступ и вместимость назначения');
      if(destination){
        st.site=destination.id;
        if(st.kind!=='site')st.campParked221=true;
        log(draft,r,did,'Сохранено в '+destination.name,'storage',1,null,null,st.name,null,st.owner?.did);
      }else{
        draft.storages.splice(draft.storages.indexOf(st),1);
        log(draft,r,did,line.items?'Хранилище уничтожено':'Уничтожено с содержимым','storage',1,null,null,st.name,null,st.owner?.did);
      }
    }
    source.loc.status='packed';
    log(draft,r,did,'Оставленный лагерь удалён','site',1,null,null,source.loc.name);
    if(localUpdates.some(function(x){return !x.c.vehicles.includes(x.v)||vehicleStamp(x.v)!==x.stamp;}))return result(false,'Личный транспорт изменился');
    localUpdates.forEach(function(x){if(x.destroy){x.c.vehicles.splice(x.c.vehicles.indexOf(x.v),1);x.c.vehActive=Math.max(0,Math.min(x.c.vehActive,x.c.vehicles.length-1));}else x.v.items=x.items;x.c.ut=now();});
    p.storages=draft.storages;p.vehicleSites=draft.vehicleSites||[];p.locations=draft.locations;p.log=draft.log;
    return result(true);
  }
  function pcBattle243(r,did,hero){return !!(r&&r.battleRound&&arr(D.S.gm?.combat).some(e=>!e.dead&&e.netRef?.roomId===r.id&&e.netRef.did===did&&e.netRef.heroId===hero));}
  var blockedPlace243=new Set(['campMake','campEdit','campRename243','campClose','campAbandon','campCollect','campVehicle','campStoreMove221','campStockMove218','siteCreate','siteEnter','siteLeave','siteRecover','wreckEnter240','wreckExit240','wreckTake240','restPurchase','restShare','restPlan','purchase','purchaseStore','purchaseVehicle','campLeaveBatch243']);
  D.pcBattleState248=function(c){if(!c||placeRoom(c))return 'peace';var p=D.netTargetRows&&D.netTargetRows(c),v=p&&api()?.battleReactionView?.(p.room.code)||p?.b;
    if(v?.fresh){
      if(!v.data.round)return 'peace';
      if(p.e)return p.e.dead?'peace':'active';
      // The master may hide an order or a row; absence alone is not an exit
      // for a PC known to be in this epoch.
      return c.netCombatSync&&c.netCombatSync.epoch===v.data.battleEpoch?'active':'peace';
    }
    if(c.campaign?.key&&(c.netCombatSync||v?.data?.round&&p?.e&&!p.e.dead))return 'unknown';
    return c.combat?.active?'active':'peace';
  };
  D.pcPlaceBlocked243=function(c){return D.pcBattleState248(c)!=='peace';};
  D.pcBattleBlockHtml248=function(c,label){var state=D.pcBattleState248(c);return '<div data-battle-block248="'+state+'">'+(state==='unknown'?'<p class="rnote">'+label+(label==='Лавка'?' временно недоступна':' временно недоступны')+': нет актуального состояния боя. Подключитесь к кампании или обновите снимок.</p><button class="btn bo sm" data-a="netBattleRefresh248">Обновить состояние боя</button>':'<p class="rnote">'+label+(label==='Лавка'?' недоступна':' недоступны')+', пока герой участвует в бою.</p>')+'</div>';};
  function blockPC243(c){if(!D.pcPlaceBlocked243(c))return false;say('Лавка и действия с местами недоступны, пока герой участвует в бою','err');return true;}
  // Discovery drafts are master-only metadata, not a second withdrawable
  // inventory. On opening a group its exact bundles move atomically into the
  // existing site ledger; ordinary reservation, outbox and ACK take over.
  function geoDrafts282(p){return arr(p.discovery282);}
  function geoActivate282(p,r,g){
    if(g.opened||!publicGeo282(p,g.site))return false;
    var st=p.storages.find(z=>z.kind==='site'&&z.sharedSite218&&z.site===g.site&&z.discovery282&&!z.claim286);
    if(!st){if(p.storages.length>=30)return false;st={id:uid(),kind:'site',name:'Добыча · '+siteLabel(p,g.site),site:g.site,sharedSite218:true,discovery282:true,kg:null,caps:{xs:null,s:null,m:null,l:null,xl:null},items:[]};p.storages.push(st);}
    for(var b of g.bundles){if(stockContainsUid(p,b)||!addStock(r,p,st,b))return false;}
    g.bundles=[];g.opened=true;return true;
  }
  function geoClaim286(p,r,g,attempt){
    if(g.opened||!g.hidden||!g.private286||!g.accessStep286||attempt.step!==g.accessStep286||attempt.action==='look'||attempt.status!=='success'||p.storages.length>=30||!publicGeo282(p,g.site))return false;
    var m=member(r,attempt.did);if(!m||m.heroId!==attempt.hero||m.kicked)return false;
    var st={id:uid(),kind:'site',name:'Личный тайник · '+siteLabel(p,g.site),site:g.site,sharedSite218:true,discovery282:true,claim286:g.id,owner:{did:attempt.did,hero:attempt.hero},ownerHidden:true,access:'private',kg:null,caps:{xs:null,s:null,m:null,l:null,xl:null},items:[]};
    p.storages.push(st);for(var b of g.bundles){if(stockContainsUid(p,b)||!addStock(r,p,st,b))return false;}
    g.bundles=[];g.opened=true;g.claim286={did:attempt.did,hero:attempt.hero,storage:st.id,attempt:attempt.id};return true;
  }
  function geoGroupReveal286(p,r,attempt){
    if(attempt.status!=='success'||!attempt.step)return true;
    var groups=arr(p.geoGroups286).filter(g=>g.source===attempt.site&&g.step===attempt.step),ids=new Set(groups.flatMap(g=>g.sites));
    if(!ids.size)return true;
    // Explicit members of a group are disclosed together; a secret ancestor
    // must independently be approved or part of the same group.
    for(var id of ids){var chain=geoPath282(p,id);if(!chain||chain.some(z=>z.hidden&&!ids.has(z.id)))return false;}
    for(var z of arr(p.locations))if(ids.has(z.id))z.hidden=false;
    return geoOpenOrdinary282(p,r);
  }
  var geoCommands286=new Set(['geoAccess286','geoGroup286','geoNpcReveal286']);
  function geoHost286(p,r,did,cmd){
    if(window.SW_CLOUD_RUNTIME||did!==MASTER||cmd.expected!==p.rev)return result(false,'Только ведущий и актуальная ревизия');
    if(cmd.type==='geoAccess286'){
      var z=geo282(p,cmd.site);if(!z||typeof cmd.closed!=='boolean'||!publicGeo282(p,z.id))return result(false,'Место ещё неизвестно');
      z.closed286=cmd.closed;return result(true);
    }
    if(cmd.type==='geoGroup286'){
      var z=geo282(p,cmd.site),cfg=z&&checkConfig285(p,z.id);
      if(!z||!cfg.steps.some(a=>a.id===cmd.step)||!Array.isArray(cmd.sites)||cmd.sites.length>50||new Set(cmd.sites).size!==cmd.sites.length||cmd.sites.some(id=>!geo282(p,id)||id===z.id))return result(false,'Проверьте источник, проверку и места');
      var rows=arr(p.geoGroups286).filter(a=>a.source!==z.id||a.step!==cmd.step);
      if(rows.length>=100)return result(false,'Лимит групп');
      if(cmd.sites.length)rows.push({source:z.id,step:cmd.step,sites:cmd.sites.slice()});
      p.geoGroups286=rows;return result(true);
    }
    if(cmd.type==='geoNpcReveal286'){
      var stat=cmd.stat===true,n=stat&&statNpc284(r,cmd.npc),c=!stat&&D.get(cmd.npc),hero=stat?n?.id:c?.id,d=stat?'statnpc:'+hero:'npc:'+hero;
      var rec=stat?n:arr(r.npcs).find(x=>x.heroId===hero);
      if(!hero||!stat&&placeRoom(c)!==r||typeof cmd.visible!=='boolean'||!cmd.visible&&rec&&(rec.ownerDid||arr(D.S.gm.combat).some(e=>e.npcRef?.roomId===r.id&&e.npcRef.npcId===rec.id))||cmd.visible&&geoNpcHidden286(p,present(p,d,hero)))return result(false,'NPC либо место недоступны');
      p.npcPrivacy286=arr(p.npcPrivacy286).filter(a=>a.did!==d||a.hero!==hero).concat([{did:d,hero,visible:cmd.visible}]);return result(true);
    }
    return result(false,'Неизвестная команда');
  }
  function geoOpenOrdinary282(p,r){
    for(var g of geoDrafts282(p))if(!g.hidden&&!g.opened&&publicGeo282(p,g.site)&&!geoActivate282(p,r,g))return false;
    return true;
  }
  function geoAttempts282(p){return arr(p.search282);}
  function geoHost282(p,r,did,cmd){
    var master=did===MASTER,m=member(r,did),loc=geo282(p,cmd.site);
    if(window.SW_CLOUD_RUNTIME||cmd.expected!==p.rev)return result(false,'Места: нужна актуальная ревизия; в облаке пока недоступно');
    if(cmd.type==='geoSearch282'){
      if(Number(m?.build)>=285||arr(p.checkConfigs285).some(a=>a.site===cmd.site))return result(false,'Используйте актуальный осмотр');
      if(master||Number(m?.build)<282||!loc?.explore282||!publicGeo282(p,loc.id)||present(p,did,cmd.hero)!==loc.id||presenceBusy(p,did)||geoAttempts282(p).some(a=>a.site===loc.id&&a.did===did)||geoAttempts282(p).length>=300)return result(false,'Осмотр недоступен или попытка уже сделана');
      p.search282=geoAttempts282(p).concat([{id:uid(),site:loc.id,did:did,hero:cmd.hero,status:'pending'}]);return result(true);
    }
    if(!master)return result(false,'Только ведущий');
    var draft=cp(p),z=geo282(draft,cmd.site);
    if(cmd.type==='geoCreate282'||cmd.type==='geoEdit282'){
      if(cmd.type==='geoEdit282'&&!z||cmd.type==='geoCreate282'&&arr(p.locations).length>=50)return result(false,'Место отсутствует или лимит мест');
      var spec=geoSpec282(draft,cmd,z);if(!spec)return result(false,'Неверное место или вложенность');
      if(z){
        // No disappearing occupied place or already distributed loot. A
        // previously disclosed place cannot be made secret retroactively.
        if((spec.hidden&&!z.hidden||spec.parent282&&!publicGeo282(draft,spec.parent282))&&geoSubtree282(draft,z.id).some(a=>publicGeo282(draft,a.id)))return result(false,'Уже опубликованное место нельзя снова сделать секретным: прежние снимки и журнал остаются у игроков');
        if((spec.hidden&&!z.hidden||spec.parent282!==z.parent282)&&geoSubtree282(draft,z.id).some(a=>campInUse(draft,r,a.id)||geoDrafts282(draft).some(g=>g.site===a.id&&g.opened)))return result(false,'В месте или вложенных местах есть участники/имущество');
        if(!spec.explore282&&geoDrafts282(draft).some(g=>g.site===z.id&&!g.opened))return result(false,'В месте есть нераскрытая добыча');
        Object.assign(z,{name:spec.name,kind282:spec.kind282,parent282:spec.parent282,hidden:spec.hidden,explore282:spec.explore282},spec.place289?placeFields289(spec.place289):{});
      }else draft.locations=arr(draft.locations).concat([Object.assign(spec,{id:uid(),creator243:{master:true,did:MASTER,hero:''}})]);
      if(arr(draft.locations).some(a=>a.geo282&&!geoPath282(draft,a.id)))return result(false,'Недопустимая глубина вложенности');
      if(!geoOpenOrdinary282(draft,r))return result(false,'Добыча не помещается в журнал мест');
    }else if(cmd.type==='geoFollow282'){
      var stat=cmd.stat===true,n=stat&&statNpc284(r,cmd.npc),c=!stat&&D.get(cmd.npc),target=member(r,cmd.did);
      if((stat?(!n||statBusy284(r,n.id)):(!c||placeRoom(c)!==r||npcBusy282(draft,r,c.id)))||cmd.did&&(!target||target.kicked||target.heroId!==cmd.targetHero||presenceBusy(draft,target.did)))return result(false,'NPC или сопровождаемый герой недоступен');
      var site=cmd.did?present(draft,target.did,target.heroId):cmd.site;
      var nid=stat?n.id:c.id,actor=(stat?'statnpc:':'npc:')+nid;
      if(!mayEnter(draft,site)||!geoReachable286(draft,site))return result(false,'Место недоступно для NPC');
      if(geoNpcHidden286(draft,site)){
        var rec=stat?n:arr(r.npcs).find(x=>x.heroId===c.id);
        if(rec&&(rec.ownerDid||arr(D.S.gm.combat).some(e=>e.npcRef?.roomId===r.id&&e.npcRef.npcId===rec.id)))return result(false,'Сначала уберите NPC из открытого порядка/сопровождения');
        // A newly hidden placement is private until a separate explicit reveal.
        draft.npcPrivacy286=arr(draft.npcPrivacy286).filter(a=>a.did!==actor||a.hero!==nid).concat([{did:actor,hero:nid,visible:false}]);
      }else if(!stat&&!knownCamp220(draft,site,actor,nid))return result(false,'Место недоступно для NPC');
      changePresence218(draft,r,actor,nid,site,false);
      draft.follow282=arr(draft.follow282).filter(f=>f.npc!==nid||!!f.stat!==stat);
      if(cmd.did)draft.follow282.push({npc:nid,did:target.did,hero:target.heroId,...(stat?{stat:true}:{})});
    }else if(cmd.type==='geoLoot282'){
      if(!z?.explore282||typeof cmd.hidden!=='boolean'||typeof cmd.name!=='string'||!cmd.name.trim()||cmd.name.length>100||!positive(cmd.qty)||cmd.qty>100||geoDrafts282(draft).length>=100)return result(false,'Неверная группа или количество');
      var b=makeBundle(cmd.item,cmd.qty);
      if(!b||!validBundle(b)||stockContainsUid(draft,b)||byteSize(geoDrafts282(draft))+byteSize(b)>60000)return result(false,'Предмет недоступен или лимит черновиков');
      var g=cmd.group&&geoDrafts282(draft).find(a=>a.id===cmd.group&&a.site===z.id&&!a.opened&&a.hidden===cmd.hidden);
      if(cmd.group&&!g)return result(false,'Группа уже раскрыта или недоступна');
      if(g){if(g.bundles.length>=30)return result(false,'Лимит группы');g.bundles.push(b);}
      else{if(cmd.private286===true&&(!cmd.hidden||!checkConfig285(draft,z.id).steps.some(a=>a.id===cmd.accessStep286&&!a.hidden)))return result(false,'Для личного тайника выберите открытый этап полного доступа');g={id:uid(),site:z.id,name:cmd.name.trim(),hidden:cmd.hidden,opened:false,bundles:[b],...(cmd.private286===true?{private286:true,accessStep286:cmd.accessStep286}:{})};draft.discovery282=geoDrafts282(draft).concat([g]);}
      if(!g.hidden&&publicGeo282(draft,z.id)&&!geoActivate282(draft,r,g))return result(false,'Добыча не помещается');
    }else if(cmd.type==='geoReveal282'||cmd.type==='geoJudge282'){
      if(!z?.explore282||!publicGeo282(draft,z.id))return result(false,'Сначала откройте место');
      var g=geoDrafts282(draft).find(a=>a.id===cmd.group&&a.site===z.id&&!a.opened);
      if(cmd.type==='geoJudge282'){
        var a=geoAttempts282(draft).find(a=>a.id===cmd.attempt&&a.site===z.id&&a.status==='pending'),user=a&&member(r,a.did);
        if(!a||!user||user.kicked||user.heroId!==a.hero||present(draft,a.did,a.hero)!==z.id||typeof cmd.success!=='boolean'||cmd.success&&!g)return result(false,'Попытка/группа недоступна');
        a.status=cmd.success?'success':'failed';
      }else if(!g)return result(false,'Группа уже открыта или отсутствует');
      if(g?.private286)return result(false,'Личный тайник требует полного доступа героя');
      if(g&&(cmd.type==='geoReveal282'||cmd.success)&&!geoActivate282(draft,r,g))return result(false,'Нет места в существующем журнале имущества');
    }else return result(false,'Неизвестная операция');
    Object.assign(p,draft);return result(true);
  }
  // b285: an ordinary physical check is represented by a party receipt and a
  // private GM journal. The public neutral look action is identical even in
  // a location with no secret object; secret step IDs never enter its view.
  function checkRows285(p){return arr(p.checkJournal285);}
  function checkRun291(p,id){return arr(p.preparedRuns283).find(a=>a.id===id&&!a.site&&a.checks291);}
  function checkAudience291(run,did,hero){return !!run&&!run.closed291&&arr(run.people291).some(a=>a.did===did&&a.hero===hero);}
  function checkConfig285(p,site){var run=checkRun291(p,site);if(run)return run.checks291;return arr(p.checkConfigs285).find(a=>a.site===site)||{site,free:1,steps:[]};}
  function checkParam285(k){return typeof k==='string'&&(Object.prototype.hasOwnProperty.call(D.SK,k)||!!D.powerAttrId(k));}
  function checkName285(k){return D.SK[k]?.n||D.AT.find(a=>'attr:'+a.id===k)?.n||'Проверка';}
  function checkScope285(p,site){if(checkRun291(p,site))return site;return arr(p.preparedRuns283).filter(a=>a.site===site).at(-1)?.id||'';}
  function checkHistory285(p,did,hero,site,action){return checkRows285(p).filter(a=>a.did===did&&a.hero===hero&&a.site===site&&a.action===action&&(a.scope||'')===checkScope285(p,site));}
  function checkAvailable285(p,did,hero,site,step){
    if(step.hidden)return false;
    if(!step.after)return true;
    return checkRows285(p).some(a=>a.did===did&&a.hero===hero&&a.site===site&&(a.scope||'')===checkScope285(p,site)&&a.step===step.after&&a.status===(step.when==='failure'?'failed':'success'));
  }
  function checkActions285(p,did,hero,site){
    var cfg=checkConfig285(p,site), specs=[{id:'look',name:'Осмотр',param:'notice',free:cfg.free}].concat(cfg.steps.filter(a=>checkAvailable285(p,did,hero,site,a)).map(a=>({id:a.id,name:a.name,param:a.param,free:a.free==null?cfg.free:a.free})));
    return specs.map(a=>{var hist=checkHistory285(p,did,hero,site,a.id),old=a.id==='look'&&!checkScope285(p,site)&&geoAttempts282(p).find(x=>x.did===did&&x.hero===hero&&x.site===site),last=hist.at(-1),used=a.id==='look'&&checkRun291(p,site)?checkRows285(p).filter(x=>x.site===site&&x.scope===site&&x.action==='look').length:hist.length+(old?1:0);
      return {id:a.id,name:a.name,param:a.param,cost:used>=a.free?1:0,state:last?last.status==='pending'?'pending':a.id==='look'?(last.group?'success':'nothing'):last.status:old?(old.status==='pending'?'pending':'nothing'):'ready'};
    });
  }
  function checkView285(p,r,did){
    if(window.SW_CLOUD_RUNTIME||did===MASTER)return undefined;
    var m=member(r,did),site=m&&present(p,did,m.heroId);
    if(!m||m.kicked||Number(m.build)<285)return [];
    var out=geo282(p,site)&&publicGeo282(p,site)?[{site,actions:checkActions285(p,did,m.heroId,site)}]:[];
    if(Number(m.build)>=291)for(var run of arr(p.preparedRuns283))if(checkAudience291(checkRun291(p,run.id),did,m.heroId))out.push({site:run.id,scene291:true,title:run.public287||'Проверки сцены',actions:checkActions285(p,did,m.heroId,run.id)});
    return out;
  }
  function checkViewValid285(v){
    return v===undefined||Array.isArray(v)&&v.length<=101&&v.every(z=>obj(z)&&validId(z.site)&&(!z.scene291||z.scene291===true&&typeof z.title==='string'&&z.title.length<=2000)&&Array.isArray(z.actions)&&z.actions.length<=21&&z.actions.every(a=>obj(a)&&validId(a.id)&&typeof a.name==='string'&&a.name.length<=100&&checkParam285(a.param)&&[0,1].includes(a.cost)&&['ready','pending','nothing','success','failed'].includes(a.state)));
  }
  function checkConfigValid285(p,site,free,steps){
    if(!nonnegative(free)||free>20||!Array.isArray(steps)||steps.length>20)return null;
    var seen=new Set(),out=[];
    for(var a of steps){
      if(!obj(a)||!validId(a.id)||a.id==='look'||seen.has(a.id)||typeof a.name!=='string'||!a.name.trim()||a.name.length>100||!checkParam285(a.param)||typeof a.hidden!=='boolean'||!Number.isSafeInteger(a.mod)||Math.abs(a.mod)>100||!positive(a.dc)||a.dc>1000||a.free!==null&&(!nonnegative(a.free)||a.free>20)||a.hidden&&a.free!==null||a.after&&!seen.has(a.after)||!a.hidden&&a.after&&a.when==='failure'&&out.find(x=>x.id===a.after)?.hidden||!['success','failure'].includes(a.when))return null;
      // Hidden steps use the neutral look allowance, otherwise their price
      // would reveal a secret. Prerequisites only reference preceding IDs.
      seen.add(a.id);out.push({id:a.id,name:a.name.trim(),param:a.param,hidden:a.hidden,mod:a.mod,dc:a.dc,free:a.free,after:a.after||'',when:a.when});
    }
    return {site,free,steps:out};
  }
  function trapsAt292(p,site){return arr(p.traps285).filter(a=>a.site===site);}
  function trapKey292(t){return t?.id292||'legacy';}
  function trapConfig285(p,site,id){return trapsAt292(p,site).find(a=>id===undefined||trapKey292(a)===id);}
  function trapValidate285(p,r,site,t){
    var cfg=checkConfig285(p,site),steps=cfg.steps,step=k=>steps.some(a=>a.id===k),players=arr(r.players);
    if(!obj(t)||typeof t.enabled!=='boolean'||typeof t.repeat!=='boolean'||!['look',...steps.map(a=>a.id)].includes(t.trigger)||!['success','failure','any'].includes(t.on)||t.disarm&&!step(t.disarm)||t.detect&&!steps.some(a=>a.id===t.detect&&a.hidden)||!['none','fixed','dice'].includes(t.damageMode)||!nonnegative(t.damage)||t.damage>10000||!nonnegative(t.ap)||t.ap>1000||typeof t.dice!=='string'||t.dice.length>40||t.damageMode==='dice'&&!/^[1-9][0-9]?d(?:4|6|8|10|12|20)(?:[+-][0-9]{1,3})?$/.test(t.dice)||!['opener','group','selected'].includes(t.target)||!Array.isArray(t.targets)||t.targets.length>30||new Set(t.targets).size!==t.targets.length||t.targets.some(d=>!players.some(m=>m.did===d&&!m.kicked))||t.target==='selected'&&!t.targets.length||t.save&&!checkParam285(t.save)||!positive(t.saveDc)||t.saveDc>1000||typeof t.signal!=='string'||t.signal.length>240||t.template&&!preparedRows283(p).some(a=>a.id===t.template)||!Array.isArray(t.loss)||t.loss.length>30||new Set(t.loss).size!==t.loss.length)return null;
    var bundles=geoDrafts282(p).filter(g=>g.site===site&&!g.opened&&g.hidden).flatMap(g=>g.bundles);
    if(t.loss.some(k=>!bundles.some(b=>b.root.uid===k)))return null;
    var lossQty=arr(t.lossQty292);if(t.lossQty292!==undefined&&(!Array.isArray(t.lossQty292)||lossQty.length>30||new Set(lossQty.map(x=>x?.uid)).size!==lossQty.length||lossQty.some(x=>{var b=bundles.find(z=>z.root.uid===x?.uid);return !b||t.loss.includes(x.uid)||!splitOK(b.root,rootDef(b),x.qty,b.flat.length,true); })))return null;
    if(t.disarm&&t.detect&&steps.find(a=>a.id===t.disarm)?.after!==t.detect)return null;
    var effect=t.effect292,mode=t.mode292|| (t.repeat?'repeat':'once');
    if(!['once','repeat','rearm'].includes(mode)||effect!==undefined&&(!D.trapEffectValid292(effect)||effect.damage!==(t.damageMode!=='none'))||t.title292!==undefined&&(typeof t.title292!=='string'||t.title292.length>100)||t.virtual292!==undefined&&typeof t.virtual292!=='boolean')return null;
    return {site,mode292:mode,title292:t.title292||'Ловушка',virtual292:!!t.virtual292,...(effect?{effect292:cp(effect)}:{}),enabled:t.enabled,repeat:mode==='repeat',trigger:t.trigger,on:t.on,disarm:t.disarm||'',detect:t.detect||'',damageMode:t.damageMode,damage:t.damage,dice:t.dice,ap:t.ap,target:t.target,targets:t.targets,save:t.save||'',saveDc:t.saveDc,signal:t.signal,template:t.template||'',loss:t.loss,lossQty292:cp(lossQty),disarmed:false,fired:false};
  }
  function trapEvents285(p){return arr(p.trapEvents285);}
  function trapFire285(p,r,attempt){
    var all=trapsAt292(p,attempt.site).filter(t=>t.enabled),fires=[];
    for(var t of all){
      if(t.disarm&&attempt.step===t.disarm&&attempt.status==='success'){t.disarmed=true;continue;}
      if(!t.disarmed&&(!t.fired||t.repeat)&& (t.trigger===attempt.step||t.trigger===attempt.action)&&(t.on==='any'||t.on===(attempt.status==='success'?'success':'failure')))fires.push(t);
    }
    if(trapEvents285(p).length+fires.length>200)return false;
    for(var t of fires){
    var targets=arr(r.players).filter(m=>!m.kicked&&m.heroId&&present(p,m.did,m.heroId)===attempt.site&&(t.target==='group'||t.target==='selected'&&t.targets.includes(m.did)||t.target==='opener'&&m.did===attempt.did&&m.heroId===attempt.hero)).map(m=>({did:m.did,hero:m.heroId,name:actorName(r,m.did)}));
    var loss=[];
    // Only the specifically designated, still private canonical bundles may
    // be destroyed. Never touch a delivered, reserved, or already public UID.
    for(var g of geoDrafts282(p).filter(g=>g.site===attempt.site&&g.hidden&&!g.opened)){
      g.bundles=g.bundles.filter(b=>{
        var partial=arr(t.lossQty292).find(x=>x.uid===b.root.uid),q=t.loss.includes(b.root.uid)?b.root.qty:partial?Math.min(partial.qty,b.root.qty):0;
        if(!q||!splitOK(b.root,rootDef(b),q,b.flat.length,true))return true;
        loss.push({uid:b.root.uid,qty:q,name:itemName(b)});if(q===b.root.qty)return false;splitRec(b.root,rootDef(b),q,true);return true;
      });
    }
    t.fired=true;
    var event={id:uid(),trap292:trapKey292(t),virtual292:!!t.virtual292,...(t.effect292?{effect292:cp(t.effect292)}:{}),site:attempt.site,attempt:attempt.id,at:now(),targets,loss,signal:t.signal,template:t.template,damageMode:t.damageMode,damage:t.damage,dice:t.dice,ap:t.ap,save:t.save,saveDc:t.saveDc,damageStatus:t.damageMode==='none'&&!t.effect292?.shock&&!t.effect292?.fatigue&&!t.effect292?.states?.length?'none':'pending',launchStatus:t.template?'pending':'none'};
    // Fixed/no-save damage uses existing addressable delivery, no nested save.
    // Unknown authority/rights becomes a visible pending effect, not lost damage.
    if(event.damageStatus==='pending'&&t.damageMode!=='dice'&&!t.save&&targets.length){var rows=D.trapDamage285?.(r,event.id,targets,t.damageMode==='none'?0:t.damage,t.damageMode==='none'?0:t.ap,t.effect292);if(rows){event.damageStatus='queued';event.damageIds=rows;}}
    p.trapEvents285=trapEvents285(p).concat([event]);}return true;
  }
  function trapHost285(p,r,did,cmd){
    if(window.SW_CLOUD_RUNTIME||did!==MASTER||cmd.expected!==p.rev||!geo282(p,cmd.site))return result(false,'Только ведущий и актуальная ревизия');
    if(cmd.type==='trapConfig285'){
      if(checkRows285(p).some(a=>a.site===cmd.site&&a.status==='pending')||trapEvents285(p).some(a=>a.site===cmd.site&&(a.damageStatus==='pending'||a.launchStatus==='pending')))return result(false,'Сначала завершите текущую проверку или эффект');
      var fresh=cmd.trapId==='new',old=fresh?null:trapConfig285(p,cmd.site,cmd.trapId),spec=trapValidate285(p,r,cmd.site,cmd.trap);
      if(fresh&&trapsAt292(p,cmd.site).length>=10||!fresh&&cmd.trapId!==undefined&&!old)return result(false,'Ловушка отсутствует или лимит');if(!spec)return result(false,'Проверьте параметры ловушки, цели и тайник');
      // Editing never rearms an already sprung/disarmed trap. Explicit new
      // check config and new location are separate from an already used trap.
      if(old){spec.fired=old.fired;spec.disarmed=old.disarmed;spec.id292=trapKey292(old);}else spec.id292=uid();
      p.traps285=arr(p.traps285).filter(a=>a!==old).concat([spec]);return result(true);
    }
    if(cmd.type==='trapRearm292'){
      var trap=trapConfig285(p,cmd.site,cmd.trapId);if(!trap||trap.mode292!=='rearm'||(!trap.fired&&!trap.disarmed)||checkRows285(p).some(a=>a.site===cmd.site&&a.status==='pending')||trapEvents285(p).some(a=>a.site===cmd.site&&a.trap292===trapKey292(trap)&&(a.damageStatus==='pending'||a.launchStatus==='pending'||arr(r.battleDamageRequests).some(d=>arr(a.damageIds).includes(d.id)&&d.status==='pending'))))return result(false,'Нельзя взвести до окончания эффекта');
      trap.fired=false;trap.disarmed=false;return result(true);
    }
    var a=trapEvents285(p).find(a=>a.site===cmd.site&&a.id===cmd.event);
    if(!a)return result(false,'Событие отсутствует');
    if(cmd.type==='trapDamage285'){
      if(a.damageStatus!=='pending'||!nonnegative(cmd.damage)||cmd.damage>10000||a.damageMode==='fixed'&&cmd.damage!==a.damage||a.damageMode==='none'&&cmd.damage!==0||!Array.isArray(cmd.saved)||new Set(cmd.saved).size!==cmd.saved.length||cmd.saved.some(d=>!a.save||!a.targets.some(x=>x.did===d)))return result(false,'Эффект уже обработан или результат невалиден');
      var targets=a.targets.filter(t=>!cmd.saved.includes(t.did)),ids=targets.length?D.trapDamage285?.(r,a.id,targets,cmd.damage,a.damageMode==='none'?0:a.ap,a.effect292):[];
      if(!ids)return result(false,'Нет актуальной цели, прав или доступного штатного урона; решите вручную');
      a.damageStatus='queued';a.damageIds=ids;a.saved=cmd.saved;a.finalDamage=cmd.damage;return result(true);
    }
    if(cmd.type==='trapLaunch285'){
      if(a.launchStatus!=='pending')return result(false,'Запуск уже обработан');
      var t=preparedRows283(p).find(t=>t.id===a.template);
      if(!t)return result(false,'Шаблон отсутствует');
      var ret=preparedHost283(p,r,MASTER,{type:'preparedLaunch283',template:t.id,templateRev:t.rev,expected:p.rev});
      if(!ret.ok)return ret;
      a.launchStatus='cards';a.run=p.preparedRuns283.at(-1).id;if(a.virtual292)a.virtualStatus292=D.trapVirtual292?.(r)?'virtual':'manual';return result(true);
    }
    return result(false,'Неизвестный эффект');
  }
  var trapCommands285=new Set(['trapConfig285','trapDamage285','trapLaunch285','trapRearm292']);
  var checkCommands285=new Set(['checkConfig285','checkTry285','checkJudge285']);
  blockedPlace243.add('checkTry285');
  function checkHost285(p,r,did,cmd){
    var run=checkRun291(p,cmd.site),loc=geo282(p,cmd.site)||(run&&!run.closed291?{id:run.id}:null),master=did===MASTER,m=member(r,did),cfg=checkConfig285(p,cmd.site),rows=checkRows285(p);
    if(window.SW_CLOUD_RUNTIME||!loc||cmd.expected!==p.rev)return result(false,'Проверка недоступна или изменились данные');
    if(cmd.type==='checkConfig285'){
      if(run||!master||rows.some(a=>a.site===loc.id&&a.status==='pending'))return result(false,'Только ведущий; завершите текущую проверку');
      var spec=checkConfigValid285(p,loc.id,cmd.free,cmd.steps);if(!spec)return result(false,'Проверьте параметры, порядок и условия');if(arr(p.geoGroups286).some(g=>g.source===loc.id&&!spec.steps.some(a=>a.id===g.step))||geoDrafts282(p).some(g=>g.site===loc.id&&!g.opened&&g.private286&&!spec.steps.some(a=>a.id===g.accessStep286&&!a.hidden)))return result(false,'Этап связан с группой или тайником');if(trapsAt292(p,loc.id).some(trap=>trap.enabled&&[trap.trigger,trap.disarm,trap.detect].filter(a=>a&&a!=='look').some(k=>!spec.steps.some(a=>a.id===k))))return result(false,'Этап связан с ловушкой');
      p.checkConfigs285=arr(p.checkConfigs285).filter(a=>a.site!==loc.id).concat([spec]);return result(true);
    }
    if(cmd.type==='checkTry285'){
      if(master||Number(m?.build)<285||(run?Number(m?.build)<291||!checkAudience291(run,did,cmd.hero):!publicGeo282(p,loc.id)||present(p,did,cmd.hero)!==loc.id)||presenceBusy(p,did)||rows.length>=1200||rows.some(a=>a.did===did&&a.hero===cmd.hero&&a.status==='pending'))return result(false,'Проверка недоступна');
      var a=checkActions285(p,did,cmd.hero,loc.id).find(x=>x.id===cmd.action);
      if(!a||a.state==='pending'||a.cost!==cmd.cost)return result(false,'Проверка недоступна или изменились данные');
      if(a.cost===1){
        var stats=D.netHeroStats(m.heroStats);
        if(!stats?.locked||!D.netAttackRevisionReady(r,m,cmd.heroRev)||!positive(cmd.benBefore)||cmd.benBefore>1000||cmd.benAfter!==cmd.benBefore-1||stats.bennies!==cmd.benAfter||rows.some(x=>x.did===did&&x.hero===cmd.hero&&x.debitRev===cmd.heroRev))return result(false,'Не подтверждён расход фишки');
      }
      var step=cfg.steps.find(x=>x.id===a.id);
      p.checkJournal285=rows.concat([{id:uid(),site:loc.id,scope:checkScope285(p,loc.id),did,hero:cmd.hero,action:a.id,step:step?.id||'',param:a.param,dc:step?.dc||4,mod:step?.mod||0,cost:a.cost,debitRev:a.cost?cmd.heroRev:0,status:'pending',at:now()}]);
      return result(true);
    }
    if(!master)return result(false,'Только ведущий');
    var draft=cp(p),a=checkRows285(draft).find(x=>x.id===cmd.attempt&&x.site===loc.id&&x.status==='pending'),user=a&&member(r,a.did);
    if(!a||!user||user.kicked||user.heroId!==a.hero||!Number.isSafeInteger(cmd.roll)||Math.abs(cmd.roll)>10000||typeof cmd.success!=='boolean')return result(false,'Проверка или участник изменились');
    if(a.action==='look'&&cmd.step){
      var step=cfg.steps.find(x=>x.id===cmd.step&&x.hidden);
      if(!step||step.after&&!rows.some(x=>x.did===a.did&&x.hero===a.hero&&x.site===loc.id&&(x.scope||'')===(a.scope||'')&&x.step===step.after&&x.status===(step.when==='failure'?'failed':'success')))return result(false,'Условие скрытой проверки не выполнено');
      Object.assign(a,{step:step.id,param:step.param,dc:step.dc,mod:step.mod});
    }
    var g=!run&&cmd.group&&geoDrafts282(draft).find(x=>x.id===cmd.group&&x.site===loc.id&&!x.opened);
    if(cmd.group&&(!cmd.success||!g))return result(false,'Добыча не может быть раскрыта');
    a.roll=cmd.roll;a.status=cmd.success?'success':'failed';a.finished=now();
    // Validate prospective reveal BEFORE queueing damage. Any late failure
    // rolls back the entire host write, including the damage journal.
    if(!run&&!trapFire285(draft,r,a))return result(false,'Журнал эффектов заполнен');
    if(!run&&!geoGroupReveal286(draft,r,a))throw Error('Discovery group cannot be materialised');
    if(g){if(g.private286?!geoClaim286(draft,r,g,a):!geoActivate282(draft,r,g))throw Error('Check loot cannot be materialised');a.group=g.id;}
    var event=trapEvents285(draft).find(e=>e.attempt===a.id&&e.launchStatus==='pending');
    // If no combat conflicts, prepare the roster immediately. A round cannot
    // start until the actual (physical or virtual) card selections are made.
    // The durable event keeps one instance ID and the reason for deferral.
    if(event&&!r.battleRound&&!r.initiative&&!D.S.gm.battleRound&&!D.S.gm.initiative){
      var template=preparedRows283(draft).find(t=>t.id===event.template);
      if(template){var launch=preparedHost283(draft,r,MASTER,{type:'preparedLaunch283',template:template.id,templateRev:template.rev,expected:draft.rev});
        if(launch.ok){event.launchStatus='cards';event.run=draft.preparedRuns283.at(-1).id;if(event.virtual292)event.virtualStatus292=D.trapVirtual292?.(r)?'virtual':'manual';}else event.launchWhy=launch.why;}
    }
    Object.assign(p,draft);return result(true);
  }
  var geoCommands282=new Set(['geoCreate282','geoEdit282','geoFollow282','geoLoot282','geoReveal282','geoSearch282','geoJudge282']);
  blockedPlace243.add('geoSearch282');
  // b283: private reusable templates; launch is a separate immutable
  // instance and never gives out loot, modifies cash or starts a round.
  var preparedCommands283=new Set(['preparedSave283','preparedLaunch283','preparedLoot283','preparedClose291']);
  function preparedRows283(p){return arr(p.prepared283);}
  function preparedValidate283(r,p,t){
    if(!obj(t)||typeof t.title!=='string'||!t.title.trim()||t.title.length>100||typeof t.description!=='string'||t.description.length>2000||typeof t.reward!=='string'||t.reward.length>1000||typeof t.site!=='string'||t.site&&!mayEnter(p,t.site)||!sceneValid(t.scene)||!Array.isArray(t.actors)||t.actors.length>30||!Array.isArray(t.loot)||t.loot.length>30||!nonnegative(t.money)||t.money>1000000000)return null;
    var ids=new Set(),actors=[],loot=[];
    for(var a of t.actors){
      if(a?.kind==='npc'){
        if(!validId(a.id)||ids.has(a.id)||!arr(r.npcs).some(n=>n.id===a.id&&n.fighter&&!n.summon))return null;
        ids.add(a.id);actors.push({kind:'npc',id:a.id});
      }else if(a?.kind==='catalog'&&D.mon(a.id)&&positive(a.qty)&&a.qty<=20&&['hero','foe','neutral'].includes(a.side)&&typeof a.wild==='boolean'&&typeof a.name==='string'&&a.name.length<=80){var patch=a.stats288&&D.gmStatPatch288(a.stats288);if(a.stats288&&!patch)return null;actors.push({kind:'catalog',id:a.id,qty:a.qty,side:a.side,wild:a.wild,name:a.name,...(patch?{stats288:patch}:{}),...(a.override288===true?{override288:true}:{})});}
      else return null;
    }
    if(actors.reduce((n,a)=>n+(a.qty||1),0)>60)return null;
    for(var a of t.loot){if(!a||!D.GEAR().some(g=>g.id===a.id)||!positive(a.qty)||a.qty>100)return null;loot.push({id:a.id,qty:a.qty});}
    if(t.once287!==undefined&&typeof t.once287!=='boolean'||t.public287!==undefined&&(typeof t.public287!=='string'||t.public287.length>2000))return null;
    var checks=null,people;
    if(t.checks291!==undefined&&t.checks291!==null){
      if(t.site||!(checks=checkConfigValid285(p,'',t.checks291.free,t.checks291.steps))||!Array.isArray(t.people291)||t.people291.length>30||!t.people291.length)return null;
      var seen=new Set();people=[];
      for(var a of t.people291){var m=member(r,a?.did);if(!m||m.kicked||!validId(a.hero)||m.heroId!==a.hero||seen.has(a.did))return null;seen.add(a.did);people.push({did:a.did,hero:a.hero});}
    }
    return {title:t.title.trim(),description:t.description,reward:t.reward,money:t.money,site:t.site,scene:scenePublic({scene:t.scene}),actors,loot,once287:!!t.once287,public287:t.public287||'',...(checks?{checks291:checks,people291:people}:{})};
  }
  function preparedHost283(p,r,did,cmd){
    if(window.SW_CLOUD_RUNTIME||did!==MASTER||cmd.expected!==p.rev)return result(false,'Только ведущий и актуальная ревизия; в облаке пока недоступно');
    var templates=preparedRows283(p),t=templates.find(a=>a.id===cmd.template);
    if(cmd.type==='preparedSave283'){
      if(cmd.template&&!t||!t&&templates.length>=50)return result(false,'Шаблон не найден или лимит');
      var spec=preparedValidate283(r,p,cmd.draft);if(!spec)return result(false,'Проверьте поля и существующие ссылки');
      p.prepared283=templates.filter(a=>a!==t).concat([Object.assign(spec,{id:t?t.id:uid(),rev:t?t.rev+1:1})]);return result(true);
    }
    if(cmd.type==='preparedClose291'){
      var run=checkRun291(p,cmd.run);if(!run||run.closed291||checkRows285(p).some(a=>a.site===run.id&&a.status==='pending'))return result(false,'Завершите ожидающие проверки');
      run.closed291=true;return result(true);
    }
    if(cmd.type==='preparedLaunch283'){
      if(t?.site&&checkRows285(p).some(a=>a.site===t.site&&a.status==='pending'))return result(false,'Завершите проверки текущего экземпляра');
      if(!t||cmd.templateRev!==t.rev||!preparedValidate283(r,p,t)||t.site&&!publicGeo282(p,t.site)||arr(p.preparedRuns283).length>=100)return result(false,'Шаблон изменился, место скрыто или лимит сцен');
      if(t.checks291&&arr(p.preparedRuns283).filter(a=>a.checks291&&!a.closed291).length>=10)return result(false,'Закройте завершённые проверки сцен');
      if(t.once287&&arr(p.preparedRuns283).some(a=>a.template===t.id))return result(false,'Одноразовая сцена уже запускалась');
      if(arr(p.preparedRuns283).some(a=>a.template===t.id&&arr(D.S.gm.combat).some(e=>e.npcRef?.roomId===r.id&&a.actors.includes(e.npcRef.npcId))))return result(false,'Предыдущий экземпляр ещё в порядке хода');
      var roster=D.preparedRosterPlan283?.(r,t.actors);
      if(!roster)return result(false,'Завершите текущий бой; проверьте уникальных NPC, погибших и лимиты');
      // Generate exact instance bundles before any effects; not a purchase.
      var bundles=t.loot.map(a=>makeBundle(a.id,a.qty));
      if(bundles.some(b=>!b||!validBundle(b))||byteSize(arr(p.preparedRuns283))+byteSize(bundles)>90000)return result(false,'Добыча невалидна или лимит экземпляров');
      var actors=D.preparedRosterApply283(r,roster);if(!actors)throw Error('No prepared roster commit');
      p.scene={...cp(t.scene),rev:(p.scene?.rev||0)+1};
      bumpScene(p,r);
      if(t.site)p.sceneBattlePlace243={epoch:r.battleEpoch||'',label:siteLabel(p,t.site)};
      else delete p.sceneBattlePlace243;
      p.preparedRuns283=arr(p.preparedRuns283).concat([{id:uid(),template:t.id,templateRev:t.rev,title:t.title,description:t.description,public287:t.public287||'',once287:!!t.once287,site:t.site,actors,scene:cp(p.scene),reward:t.reward,money:t.money,bundles,lootReleased:false,phase287:'prepared',...(t.checks291?{checks291:cp(t.checks291),people291:cp(t.people291)}:{})}]);
      return result(true);
    }
    if(cmd.type==='preparedLoot283'){
      var run=arr(p.preparedRuns283).find(a=>a.id===cmd.run);
      var where=run?.site||cmd.site;
      if(!run||run.lootReleased||run.distribution287||!run.bundles.length||!where||where==='field'||!publicGeo282(p,where)||!campActive218(siteRecord(p,where)))return result(false,'Нужен открытый объект сцены с ещё не выложенной добычей');
      var draft=cp(p),a=draft.preparedRuns283.find(a=>a.id===run.id);
      if(!geoActivate282(draft,r,{site:where,bundles:a.bundles,opened:false}))return result(false,'Добыча не помещается в существующее хранилище');
      a.bundles=[];a.lootReleased=true;a.lootSite=where;Object.assign(p,draft);return result(true);
    }
    return result(false,'Неизвестная команда');
  }
  function lootRows287(p){return arr(p.loot287);}
  function lootParticipants287(r,list){return arr(r.players).filter(m=>!m.kicked&&m.heroId&&Number(m.build)>=287&&list.some(x=>x.did===m.did&&x.hero===m.heroId)).map(m=>({did:m.did,hero:m.heroId,name:actorName(r,m.did)}));}
  function lootCommon287(p,r,d){return p.storages.filter(s=>!s.owner&&s.access!=='private'&&!s.returning&&!s.awaitingEscort223&&(s.id==='chest'||!s.claim286&&(!d.site||storeSite(p,r,s)===d.site)&&(!geo282(p,storeSite(p,r,s))||publicGeo282(p,storeSite(p,r,s))))).map(s=>({id:s.id,name:s.name}));}
  function lootEqual287(d){
    var lines=[],n=d.people.length,items=d.items.concat(d.money?[{id:'money',qty:d.money}]:[]);
    for(var a of items){
      var q=n?Math.floor(a.qty/n):0,rest=a.qty-q*n;
      if(a.indivisible&&q&&q!==a.qty){q=0;rest=a.qty;}
      if(q)d.people.forEach(m=>lines.push({item:a.id,to:m.did,qty:q}));
      if(rest)lines.push({item:a.id,to:'common',qty:rest});
    }
    return lines;
  }
  function lootPlanValid287(d,lines){
    if(!Array.isArray(lines)||lines.length>1000)return false;
    var totals=new Map(d.items.map(a=>[a.id,a.qty])),used=new Map(),keys=new Set();
    if(d.money)totals.set('money',d.money);
    for(var a of lines){var key=JSON.stringify([a?.item,a?.to]);if(!a||!totals.has(a.item)||a.to!=='common'&&!d.people.some(m=>m.did===a.to)||!positive(a.qty)||a.qty>totals.get(a.item)||keys.has(key))return false;
      if(d.items.some(x=>x.id===a.item&&x.indivisible&&a.qty!==x.qty))return false;keys.add(key);used.set(a.item,(used.get(a.item)||0)+a.qty);}
    return Array.from(totals).every(([k,v])=>used.get(k)===v);
  }
  function lootCandidates293(r){return D.battleLootCandidates293?.(r)||[];}
  function lootNpc293(r,person){var c=person?.npc293&&D.get(person.hero);return c&&npcRoom(c)===r&&c.locked&&!c.quillMode?c:null;}
  function lootPersonValid293(r,a){if(a?.npc293)return !!lootNpc293(r,a);var m=member(r,a?.did);return !!m&&!m.kicked&&m.heroId===a.hero&&Number(m.build)>=287;}
  function selectLootPeople293(r,candidates,selection){if(!Array.isArray(selection)||selection.length>30||new Set(selection).size!==selection.length)return null;var people=selection.map(id=>candidates.find(a=>a.did===id));return people.every(a=>a&&lootPersonValid293(r,a))?people.map(a=>({did:a.did,hero:a.hero,name:a.name,...(a.npc293?{npc293:true}:{})})):null;}
  function battleLootRows293(p){return arr(p.battleLoot293);}
  function battleLootSave293(p,r,cmd){
    if(window.SW_CLOUD_RUNTIME||!validId(cmd.epoch)||r.battleEpoch!==cmd.epoch||cmd.expected!==p.rev||!Array.isArray(cmd.items)||cmd.items.length>30||!nonnegative(cmd.money)||cmd.money>1000000000||typeof cmd.reward!=='string'||cmd.reward.length>1000)return result(false,'Подготовка боя или награда изменились');
    var old=battleLootRows293(p).find(a=>a.epoch===cmd.epoch);if(old&&old.phase287!=='prepared'||!old&&battleLootRows293(p).length>=50)return result(false,'Бой завершён или лимит наград');
    var candidates=lootCandidates293(r),selection=cmd.people===null?null:selectLootPeople293(r,candidates,cmd.people);if(cmd.people!==null&&!selection)return result(false,'Проверьте участников боя');
    var bundles=[];
    for(var a of cmd.items){if(!a||!D.gd(a.id)||!positive(a.qty)||a.qty>100)return result(false,'Неверный предмет или количество');var b=makeBundle(a.id,a.qty);if(!b||!validBundle(b))return result(false,'Предмет недоступен');bundles.push(b);}
    if(byteSize(bundles)>90000)return result(false,'Добыча слишком велика');
    if(!bundles.length&&!cmd.money&&!cmd.reward){p.battleLoot293=battleLootRows293(p).filter(a=>a!==old);return result(true);}
    var row={id:old?.id||uid(),epoch:cmd.epoch,phase287:'prepared',bundles,money:cmd.money,reward:cmd.reward,people293:selection,lootReleased:false};
    p.battleLoot293=battleLootRows293(p).filter(a=>a!==old).concat(row);return result(true);
  }
  function lootRecord287(p,r,source,items,money,reward,people,site,title){
    if(lootRows287(p).length>=50||!people.length&&source.kind!=='battle'||people.length>30||items.length>30||!nonnegative(money)||money>1000000000||items.some(x=>!validBundle(x.bundle)||!positive(x.qty)||!splitOK(x.bundle.root,rootDef(x.bundle),x.qty,x.bundle.flat.length))||byteSize(items)>90000)return null;
    var d={id:uid(),source,site:site||'',title:String(title||'Добыча').slice(0,100),reward:String(reward||'').slice(0,1000),people,items:items.map(x=>({id:x.bundle.root.uid,sourceId:x.sourceId||'',name:itemName(x.bundle),qty:x.qty,indivisible:x.qty>1&&!splitOK(x.bundle.root,rootDef(x.bundle),1,x.bundle.flat.length)})),money,rev:1,phase:'draft',votes:[],lines:[],common:'',deliveries:[],remaining:[]};
    d.common=lootCommon287(p,r,d).find(s=>s.id==='chest')?.id||lootCommon287(p,r,d)[0]?.id||'';d.lines=lootEqual287(d);
    p.loot287=lootRows287(p).concat([d]);return d;
  }
  D.lootBattleFinish287=function(r,rows,epoch){
    if(window.SW_CLOUD_RUNTIME||!r||!epoch)return;
    var p=party(r),draft=battleLootRows293(p).find(a=>a.epoch===epoch&&a.phase287==='prepared');
    if(draft){
      var candidates=lootCandidates293(r),selected=draft.people293===null?candidates.filter(a=>a.default293):draft.people293.map(a=>candidates.find(x=>x.did===a.did&&x.hero===a.hero)).filter(Boolean);
      selected=selected.filter(a=>lootPersonValid293(r,a));draft.phase287='finished';
      var dist=lootRecord287(p,r,{kind:'battle',id:draft.id},draft.bundles.map(b=>({bundle:b,qty:b.root.qty})),draft.money,draft.reward,selected,'','Добыча боя');
      if(dist){dist.candidates293=cp(candidates);dist.epoch293=epoch;draft.distribution287=dist.id;}else draft.lootReason287='Лимит распределений: награда сохранена у ведущего';
      p.rev++;
    }
    var actors=rows.map(e=>e.npcRef?.npcId).filter(Boolean),players=rows.filter(e=>e.netRef?.roomId===r.id&&!e.dead).map(e=>({did:e.netRef.did,hero:e.netRef.heroId})),people=lootParticipants287(r,players);
    for(var run of arr(p.preparedRuns283).filter(z=>(!z.phase287||z.phase287==='prepared')&&z.actors.some(id=>actors.includes(id)))){
      run.phase287='finished';run.epoch287=epoch;
      if(run.distribution287||!run.bundles.length&&!run.money&&!run.reward)continue;
      var d=lootRecord287(p,r,{kind:'scene',id:run.id},run.bundles.map(b=>({bundle:b,qty:b.root.qty})),run.money,run.reward,people,run.site,run.title);
      if(d){d.epoch293=epoch;run.distribution287=d.id;}else run.lootReason287='Нет допустимых получателей или превышен лимит; награды остались в экземпляре';
      p.rev++;
    }
  };
  function lootSourceLocked287(p,st,item){return lootRows287(p).some(d=>d.phase==='draft'&&d.source.kind==='cache'&&d.source.id===st.id&&d.items.some(a=>a.sourceId===item));}
  function lootView287(p,r,did){
    if(window.SW_CLOUD_RUNTIME)return undefined;
    var m=member(r,did);
    if(did!==MASTER&&Number(m?.build)<287)return undefined;
    return lootRows287(p).filter(d=>did===MASTER||d.people.some(a=>a.did===did&&a.hero===m?.heroId)).map(d=>({id:d.id,title:d.title,reward:d.reward,people:d.people.map(a=>({did:a.did,name:a.name,...(a.npc293?{npc293:true}:{})})),...(did===MASTER&&d.source.kind==='battle'?{candidates293:arr(d.candidates293)}:{}),items:d.items.map(a=>({id:a.id,name:a.name,qty:a.qty,indivisible:a.indivisible})),money:d.money,rev:d.rev,phase:d.phase,votes:d.votes,lines:d.lines,common:d.common,commons:lootCommon287(p,r,d),why:d.why||'',canCancel:d.phase==='draft'&&d.source.kind==='cache'&&(did===MASTER||did===d.source.did),deliveries:d.deliveries.map(x=>({id:x.id,to:x.to,item:x.item,qty:x.qty,status:x.status,retryable:d.remaining.some(a=>a.id===x.id)})),me:did}));
  }
  function lootViewValid287(v,did){return v===undefined||Array.isArray(v)&&v.length<=50&&v.every(d=>obj(d)&&validId(d.id)&&typeof d.title==='string'&&d.title.length<=100&&typeof d.reward==='string'&&d.reward.length<=1000&&['draft','delivery','attention','done'].includes(d.phase)&&d.me===did&&positive(d.rev)&&Array.isArray(d.people)&&d.people.length<=30&&d.people.every(m=>validId(m.did)&&typeof m.name==='string')&&Array.isArray(d.items)&&d.items.length<=30&&d.items.every(a=>validId(a.id)&&typeof a.name==='string'&&positive(a.qty)&&typeof a.indivisible==='boolean')&&nonnegative(d.money)&&Array.isArray(d.votes)&&d.votes.every(x=>d.people.some(m=>m.did===x))&&Array.isArray(d.lines)&&d.lines.length<=1000&&lootPlanValid287(d,d.lines)&&Array.isArray(d.commons)&&d.commons.length<=30&&Array.isArray(d.deliveries)&&d.deliveries.length<=1000&&typeof d.why==='string');}
  function lootSource287(p,d){
    if(d.source.kind==='scene'||d.source.kind==='battle'){
      var run=(d.source.kind==='battle'?battleLootRows293(p):arr(p.preparedRuns283)).find(a=>a.id===d.source.id&&a.distribution287===d.id&&(!a.lootReleased||!a.bundles.length&&a.money===d.money));
      return run?{run,items:run.bundles.map(b=>({id:b.root.uid,bundle:b}))}:null;
    }
    var st=chest(p,d.source.id);
    return st?.claim286&&st.owner?.did===d.source.did&&st.owner?.hero===d.source.hero?{st,items:st.items}:null;
  }
  function lootTakePart287(b,q){
    if(!splitOK(b.root,rootDef(b),q,b.flat.length))return null;
    if(q===b.root.qty)return cp(b);
    var part=cp(b);part.root=splitRec(b.root,rootDef(b),q);part.flat=[];return part;
  }
  function lootHold287(p,r,d,line,bundle,npcs){
    var person=d.people.find(x=>x.did===line.to);
    if(person?.npc293){
      var c=lootNpc293(r,person);if(!c||!npcs)return false;
      var draft=npcs.get(c.id)||cp(c),good=line.item==='money'?moneyAdd(draft,line.qty):place(draft,bundle,true);
      if(!good)return false;npcs.set(c.id,draft);d.deliveries.push({id:uid(),to:person.did,item:line.item,qty:line.qty,status:'applied'});return true;
    }
    var m=member(r,line.to);if(!m||m.kicked||m.heroId!==d.people.find(x=>x.did===line.to)?.hero||Number(m.build)<287||p.holds.length>=100)return false;
    var h={id:uid(),did:m.did,hero:m.heroId,kind:line.item==='money'?'money':'item',qty:line.qty,storage:'',at:now(),actor:MASTER,masterPrivate:true,hidden:true,loot287:d.id,...(bundle?{bundle,stableUid:true}:{})};
    p.holds.push(h);d.deliveries.push({id:h.id,to:line.to,item:line.item,qty:line.qty,status:'delivery'});return true;
  }
  function lootCommit287(p,r,id){
    var draft=cp(p),d=lootRows287(draft).find(a=>a.id===id),source=d&&lootSource287(draft,d);
    if(!d||d.phase!=='draft'||!source||!lootPlanValid287(d,d.lines))return 'Источник или план изменились';
    if(d.people.some(a=>!lootPersonValid293(r,a)))return 'Участник изменился; ведущий должен пересмотреть распределение';
    var npcs=new Map(),gearBefore=cp(D.S.custom.gear),committed=false;try{var common=chest(draft,d.common),allowed=lootCommon287(draft,r,d).some(x=>x.id===d.common);
    for(var a of d.items){
      var e=source.items.find(x=>x.id===(a.sourceId||a.id)&&x.bundle.root.uid===a.id);
      if(!e||!splitOK(e.bundle.root,rootDef(e.bundle),a.qty,e.bundle.flat.length))return 'Состав добычи изменился';
      var full=a.qty===e.bundle.root.qty,part=lootTakePart287(e.bundle,a.qty);
      if(full){if(source.run)source.run.bundles=source.run.bundles.filter(b=>b.root.uid!==a.id);else source.st.items=source.st.items.filter(x=>x.id!==e.id);}
      for(var line of d.lines.filter(x=>x.item===a.id)){
        var b=lootTakePart287(part,line.qty);if(!b)return 'Неделимый предмет';
        if(line.to==='common'){
          if(!allowed||!common||stockContainsUid(draft,b)||!addStock(r,draft,common,b))return 'Общее хранилище недоступно или переполнено';
        }else if(!lootHold287(draft,r,d,line,b,npcs))return 'Недоступный получатель или очередь';
      }
    }
    if(source.run&&source.run.money!==d.money)return 'Размер денежной награды изменился';
    for(var line of d.lines.filter(x=>x.item==='money')){
      if(line.to==='common'){if(!safeMoney(draft.money,line.qty+heldCash(draft)))return 'Переполнение общей казны';draft.money+=line.qty;}
      else if(!safeMoney(draft.money,line.qty+heldCash(draft))||!lootHold287(draft,r,d,line,null,npcs))return 'Денежная выдача недоступна';
    }
    if(source.run){source.run.money=0;source.run.lootReleased=true;source.run.phase287='distributed';}
    d.phase=d.deliveries.some(a=>a.status==='delivery')?'delivery':'done';d.why='';d.rev++;for(var [id,sheet] of npcs)Object.assign(D.get(id),sheet);Object.assign(p,draft);committed=true;return '';}finally{if(!committed)D.S.custom.gear=gearBefore;}
  }
  function lootAck287(p,h,received){
    var d=lootRows287(p).find(x=>x.id===h.loot287),row=d?.deliveries.find(x=>x.id===h.id&&x.status==='delivery');
    if(!d||!row)return result(false,'Квитанция распределения отсутствует');
    row.status=received?'applied':'rejected';
    if(!received)d.remaining.push({id:h.id,item:row.item,to:row.to,qty:h.qty,...(h.bundle?{bundle:h.bundle}:{})});
    p.holds.splice(p.holds.indexOf(h),1);
    if(!d.deliveries.some(x=>x.status==='delivery'))d.phase=d.remaining.length?'attention':'done';
    d.why=d.remaining.length?'Часть не получена, сохранена для повторной адресной выдачи':'';d.rev++;return result(true,'','settled');
  }
  var lootCommands287=new Set(['lootOffer287','lootPlan287','lootVote287','lootForce287','lootRetry287','lootCancel287','battleLootSave293','lootPeople293','lootNpcVote293']);
  function lootHost287(p,r,did,cmd){
    if(window.SW_CLOUD_RUNTIME)return result(false,'Распределение недоступно');
    var master=did===MASTER,m=member(r,did);
    if(cmd.type==='battleLootSave293')return master?battleLootSave293(p,r,cmd):result(false,'Только ведущий');
    if(cmd.type==='lootOffer287'){
      var st=chest(p,cmd.storage);
      if(master||Number(m?.build)<287||cmd.expected!==p.rev||!st?.claim286||!ownsStore(st,did,cmd.hero)||!storeAccess(p,r,st,did,cmd.hero)||!Array.isArray(cmd.items)||!cmd.items.length||cmd.items.length>30||new Set(cmd.items.map(x=>x.item)).size!==cmd.items.length||storeBusy(p,st.id)||lootRows287(p).some(d=>d.source.kind==='cache'&&d.source.id===st.id&&['draft','delivery','attention'].includes(d.phase)))return result(false,'Тайник или предложение недоступны');
      var items=cmd.items.map(a=>{var e=findStock(p,st.id,a.item);return e&&positive(a.qty)&&splitOK(e.bundle.root,rootDef(e.bundle),a.qty,e.bundle.flat.length)?{sourceId:e.id,bundle:e.bundle,qty:a.qty}:null;});
      if(items.some(x=>!x))return result(false,'Проверьте выбранные количества');
      var people=lootParticipants287(r,arr(r.players).filter(m=>present(p,m.did,m.heroId)===st.site).map(m=>({did:m.did,hero:m.heroId})));
      return lootRecord287(p,r,{kind:'cache',id:st.id,did,hero:cmd.hero},items,0,'',people,st.site,'Предложенная добыча')?result(true):result(false,'Не удалось подготовить распределение');
    }
    var d=lootRows287(p).find(x=>x.id===cmd.distribution),own=d&&d.people.find(x=>x.did===did&&x.hero===cmd.hero);
    if(!d||cmd.rev!==d.rev||!master&&!own)return result(false,'Нет доступа или план изменился');
    if(cmd.type==='lootPeople293'){
      if(!master||d.phase!=='draft'||d.source.kind!=='battle')return result(false,'Только ведущий до распределения');
      var people=selectLootPeople293(r,arr(d.candidates293),cmd.people);if(!people)return result(false,'Состав участников изменился');
      d.people=people;d.lines=lootEqual287(d);d.votes=[];d.why='';d.rev++;return result(true);
    }
    if(cmd.type==='lootNpcVote293'){
      if(!master||d.phase!=='draft'||!d.people.some(a=>a.did===cmd.npc&&a.npc293&&lootPersonValid293(r,a))||typeof cmd.agree!=='boolean')return result(false,'Только ведущий за своего NPC');
      d.votes=d.votes.filter(x=>x!==cmd.npc);if(cmd.agree)d.votes.push(cmd.npc);
      if(d.people.every(a=>d.votes.includes(a.did))){var why=lootCommit287(p,r,d.id);if(why)d.why=why;}
      return result(true);
    }
    if(cmd.type==='lootCancel287'){
      if(d.phase!=='draft'||d.source.kind!=='cache'||!master&&d.source.did!==did)return result(false,'Отменить может открывший или ведущий до выдачи');
      p.loot287=lootRows287(p).filter(x=>x!==d);return result(true);
    }
    if(cmd.type==='lootPlan287'){
      if(!master||d.phase!=='draft'||!lootPlanValid287(d,cmd.lines)||cmd.common&&!lootCommon287(p,r,d).some(x=>x.id===cmd.common))return result(false,'Неверный план или недостаточно полномочий');
      d.lines=cp(cmd.lines);d.common=cmd.common||'';d.votes=[];d.why='';d.rev++;return result(true);
    }
    if(cmd.type==='lootVote287'){
      if(master||d.phase!=='draft'||typeof cmd.agree!=='boolean')return result(false,'Согласование недоступно');
      d.votes=d.votes.filter(x=>x!==did);if(cmd.agree)d.votes.push(did);
      if(d.people.every(a=>d.votes.includes(a.did))){var why=lootCommit287(p,r,d.id);if(why)d.why=why;}
      return result(true);
    }
    if(cmd.type==='lootForce287'){
      if(!master||d.phase!=='draft'||cmd.confirm!==true)return result(false,'Только явное подтверждение ведущего');
      var why=lootCommit287(p,r,d.id);if(why){d.why=why;return result(true,why,'pending');}return result(true);
    }
    if(cmd.type==='lootRetry287'){
      if(!master||d.phase!=='attention')return result(false,'Только ведущий после получения квитанций');
      var a=d.remaining.find(x=>x.id===cmd.failed);if(!a)return result(false,'Выдача уже обработана');
      if(cmd.to==='common'){
        if(a.item==='money'){if(!safeMoney(p.money,a.qty+heldCash(p)))return result(false,'Переполнение казны');p.money+=a.qty;}
        else{var dest=chest(p,cmd.common);if(!lootCommon287(p,r,d).some(s=>s.id===cmd.common)||!dest||!addStock(r,p,dest,a.bundle))return result(false,'Добыча не помещается');}
      }else{
        var npcs=new Map(),gearBefore=cp(D.S.custom.gear);
        if(a.item==='money'&&!safeMoney(p.money,a.qty+heldCash(p))||!lootHold287(p,r,d,{item:a.item,to:cmd.to,qty:a.qty},a.bundle,npcs)){D.S.custom.gear=gearBefore;return result(false,'Получатель недоступен');}
        for(var [id,sheet] of npcs)Object.assign(D.get(id),sheet);
      }
      d.remaining=d.remaining.filter(x=>x!==a);d.phase=d.deliveries.some(x=>x.status==='delivery')?'delivery':d.remaining.length?'attention':'done';d.why='';d.rev++;return result(true);
    }
    return result(false,'Неизвестная операция');
  }
  function applyHost(p,r,did,cmd){
    var m=member(r,did),master=did===MASTER,kind=cmd.kind;
    if(!master&&!m)return result(false,'Участник не входит в кампанию');
    if(cmd.type==='maintenance270')return D.maintenanceCommandHost270?.(r,did===MASTER?'master':did,cmd)||result(false,'Поддержание недоступно');
    if(cmd.type!=='deliveryAck'&&cmd.site&&p.holds.some(function(h){return h.action==='campCargo238'&&h.site===cmd.site||h.action==='wreckDestroy240'&&arr(p.wrecks240).some(w=>w.id===h.wreck&&w.site===cmd.site);}))return result(false,'Ожидает автоматическая квитанция личного груза; лагерь временно заблокирован');
    if(cmd.type==='deliveryAck'){
      var h=p.holds.find(function(x){return x.id===cmd.hold&&x.did===did&&x.hero===cmd.hero;});
      if(!h)return result(true,'','settled');
      if(cmd.received!==true&&cmd.received!==false)return result(false,'Некорректное подтверждение');
      if(h.loot287)return lootAck287(p,h,cmd.received);
      var req=p.requests.find(function(x){return x.id===h.request;});
      if(['wreckDestroy240','wreckTake240'].includes(h.action))return wreckAck240(p,r,did,cmd,h,req);
      if(h.kind==='campCollect'){
        var st=chest(p,h.storage);if(!st||st.kind!=='site')return result(false,'Место сбора не найдено');
        if(!cmd.received)h.bundles.forEach(function(b){st.items.push({id:uid(),bundle:b});});
        if(req){req.status=cmd.received?'applied':'rejected';if(!cmd.received)req.why='Нет места для всех выбранных вещей';}
        log(p,r,did,cmd.received?'Имущество собрано':'Сбор отклонён, всё имущество оставлено','site',h.qty,null,null,st.name,null,did);
        p.holds.splice(p.holds.indexOf(h),1);return result(true,'','settled');
      }
      if(h.kind==='shop'||h.kind==='garage'){
        if(h.action==='campCargo238'){
          if(cmd.received){if(h.destroyVehicle)p.vehicleSites=arr(p.vehicleSites).filter(function(row){return !(row.did===h.did&&row.hero===h.hero&&row.vehicle===h.vehicle&&row.site===h.site);});
            // Old cargo contents must not be offered as a fresh plan while the next snapshot arrives.
            r.partyGarage=arr(r.partyGarage).map(function(g){return g.did===h.did?Object.assign({},g,{rows:g.rows.filter(function(v){return v.id!==h.vehicle||v.cargoStamp238!==h.expected;})}):g;});}
          if(req){req.status=cmd.received?'applied':'rejected';if(!cmd.received)req.why='Личный груз не изменён: состав, место или права изменились';}
          log(p,r,MASTER,cmd.received?'Личный груз обработан автоматически':'Личный груз не изменён; требуется актуальный план','vehicle',1,null,did,h.label,null,did);
          p.holds.splice(p.holds.indexOf(h),1);return result(true,'','settled');
        }
        if(!cmd.received&&h.pay==='treasury'){if(!safeMoney(p.money,h.cost))return result(false,'Переполнение казны');p.money+=h.cost;log(p,r,MASTER,'Возвращены зарезервированные средства','money',h.cost,null,did);}
        if(req){req.status=cmd.received?'applied':'rejected';if(!cmd.received)req.why='Недостаточно места/средств, права или транспорт изменились';}
        log(p,r,MASTER,cmd.received?'Доставлено':'Не доставлено',h.kind,h.qty,null,did,h.label,null,did);p.holds.splice(p.holds.indexOf(h),1);return result(true,'','settled');
      }
      if(h.kind==='container'){
        var store=chest(p,h.storage);if(!store||store.returning!==h.id)return result(false,'Хранилище возврата недоступно');
        if(cmd.received)p.storages.splice(p.storages.indexOf(store),1);else delete store.returning;
        if(req){req.status=cmd.received?'applied':'rejected';if(!cmd.received)req.why='Контейнер не принят; оставлен в общем имуществе';}
        log(p,r,did,cmd.received?'Контейнер возвращён собственнику':'Контейнер остался в общем пользовании','storage',1,h.bundle,null,null,null,h.hidden?did:null);
        p.holds.splice(p.holds.indexOf(h),1);return result(true,'','settled');
      }
      if(!cmd.received){if(h.kind==='money'){if(!safeMoney(p.money,h.qty))return result(false,'Переполнение казны');p.money+=h.qty;}
        else{var st=chest(p,h.storage);if(!st)return result(false,'Хранилище недоступно');st.items.push({id:uid(),bundle:h.bundle});}
        if(req){req.status='rejected';req.why='Нет места или персонаж недоступен';}
        log(p,r,did,'Не получено; возвращено в сундук',h.kind,h.qty,h.bundle,null,null,null,h.masterPrivate?did:null);
      }else{if(req)req.status='applied';log(p,r,did,'Получено',h.kind,h.qty,h.bundle,null,null,null,h.masterPrivate?did:null);}
      p.holds.splice(p.holds.indexOf(h),1);return result(true,'','settled');
    }
    if(!master&&(!validId(cmd.hero)||m.heroId!==cmd.hero||m.kicked))return result(false,'Откройте актуального персонажа кампании');
    if(!master&&(blockedPlace243.has(cmd.type)||cmd.type==='withdraw'&&chest(p,cmd.storage)?.kind==='site')&&pcBattle243(r,did,cmd.hero))return result(false,'Герой участвует в бою; лавка и места недоступны');
    if(lootCommands287.has(cmd.type))return lootHost287(p,r,did,cmd);
    if(geoCommands286.has(cmd.type))return geoHost286(p,r,did,cmd);
    if(trapCommands285.has(cmd.type))return trapHost285(p,r,did,cmd);
    if(checkCommands285.has(cmd.type))return checkHost285(p,r,did,cmd);
    if(geoCommands282.has(cmd.type))return geoHost282(p,r,did,cmd);
    if(preparedCommands283.has(cmd.type))return preparedHost283(p,r,did,cmd);
    if(['siteEnter','campMake','campClose','campAbandon'].includes(cmd.type)&&!master&&followers282(p,r,did,cmd.hero).some(f=>f.stat?statBusy284(r,f.npc):npcBusy282(p,r,f.npc)))return result(false,'Сопровождающий NPC занят, сначала завершите его операции');
    if(cmd.type==='campLeaveBatch243'){
      if(master||cmd.expected!==p.rev||!Array.isArray(cmd.rows)||!cmd.rows.length||cmd.rows.length>30||!campActive218(siteRecord(p,cmd.site))||present(p,did,cmd.hero)!==cmd.site)return result(false,'Пакет или место изменились');
      var draft=cp(p),seen=new Set();
      for(var row of cmd.rows){if(!row||!['siteLeave','campVehicle','campStoreMove221','campStockMove218'].includes(row.type)||row.type==='campVehicle'&&row.park!==true||row.type==='campStoreMove221'&&row.park!==true||row.type==='campStockMove218'&&row.to!=='camp218')return result(false,'Недопустимая позиция пакета');
        var k=row.type+':'+(row.storage||'')+':'+(row.item||row.vehicle||'');if(seen.has(k))return result(false,'Повтор позиции');seen.add(k);
        var rr=applyHost(draft,r,did,Object.assign({},row,{id:cmd.id,hero:cmd.hero,site:cmd.site,expected:draft.rev}));if(!rr.ok)return result(false,rr.why||'Позиция не принята');}
      Object.assign(p,draft);return result(true);
    }
    if(cmd.type==='battlePlaceSelect243'){if(!master||cmd.expected!==p.rev||(!siteExists(p,cmd.site)||geo282(p,cmd.site)&&!publicGeo282(p,cmd.site)))return result(false,'Нет полномочий или место изменилось');p.sceneBattlePlace243={epoch:r.battleEpoch||'',label:cmd.site==='field'?'В пути':siteLabel(p,cmd.site)};return result(true);}
    if(cmd.type==='campRename243'){var loc=siteRecord(p,cmd.site),name=typeof cmd.name==='string'?cmd.name.trim():'';if(cmd.expected!==p.rev||!loc||loc.id==='field'||loc.status==='packed'||!name||name.length>100||!master&&(!loc.creator243||loc.creator243.master||present(p,did,cmd.hero)!==loc.id||!knownCamp220(p,loc.id,did,cmd.hero)))return result(false,'Нет права переименования или место изменилось');loc.name=name;log(p,r,did,'Название места изменено','site',1,null,null,name);return result(true);}

    if(['wreckDestroy240','wreckEnter240','wreckExit240','wreckTake240','wreckMaster240'].includes(cmd.type))return wreckHost240(p,r,did,cmd);
    if(['sceneSet','sceneRules','sceneException','sceneJoinOrder'].includes(cmd.type))return sceneHost(p,r,did,cmd);
    if(['restRules','restPlan','restPlanDelete','restPurchase','restShare','restShareReply','restBindRequest','restBindDecision'].includes(cmd.type))return restHost(p,r,did,cmd);
    if(['clockInit','clockDisplay','clockPrefs','clockAdvance','clockVote','clockCommit','clockCancel'].includes(cmd.type))return clockHost(p,r,did,cmd);
    if(cmd.type==='storeEscort223'){
      var st=chest(p,cmd.storage),target=campAudience220(r).find(function(a){return a.did===cmd.target&&a.hero===cmd.targetHero;});
      if(!master||p.rev!==cmd.expected||!st||st.kind!=='vehicle'&&!fullStore(st)||st.returning||storeBusy(p,st.id)||!target)return result(false,'Нужен актуальный объект и персонаж кампании');
      var site=present(p,target.did,target.hero),actual=storeSite(p,r,st);
      if(!mayEnter(p,site)||!st.awaitingEscort223&&actual&&actual!==site)return result(false,'Персонаж должен находиться рядом с имуществом');
      var initial=st.awaitingEscort223&&!st.owner&&st.ownership!=='shared';
      if(initial&&!['personal','shared'].includes(cmd.ownership))return result(false,'Укажите собственника или общий статус');
      if(!initial&&cmd.ownership)return result(false,'Сопровождение не меняет собственность');
      if(initial){
        st.ownership=cmd.ownership;
        if(cmd.ownership==='personal'){
          st.owner={did:target.did,hero:target.hero};
          st.access='private';
        }else st.access='shared';
      }
      delete st.carrier;delete st.campWasCarried221;
      assignEscort223(p,st,target);
      log(p,r,did,initial?(st.owner?'Назначены собственник и сопровождение':'Подтверждён общий статус и назначено сопровождение'):
        'Изменено сопровождение','storage',1,null,null,st.name+' · '+target.name);
      return result(true);
    }
    if(cmd.type==='campStoreMove221'){
      if(cmd.expected!==p.rev||!master&&Number(m.build)<221||typeof cmd.park!=='boolean')return result(false,'Нужна актуальная b221 и ревизия');
      var who=propertyActor(r,did,cmd);
      if(!who||who.did===MASTER)return result(false,'Нужен персонаж кампании');
      var actor=who.did,hero=who.hero;
      var st=chest(p,cmd.storage),site=present(p,actor,hero),actual=st&&storeSite(p,r,st);
      if(!st||st.id==='chest'||st.kind==='site'||st.returning||storeBusy(p,st.id)||presenceBusy(p,actor)||cmd.site!==site||!mayEnter(p,site)||!storeAccess(p,r,st,actor,hero)||actual&&actual!==site)return result(false,'Хранилище вне доступа, занято или снимок изменился');
      var restriction=wholeStoreRights(p,st,actor,hero);
      if(restriction)return result(false,restriction);
      if(cmd.park&&(!campActive218(siteRecord(p,site))||st.campParked221)||!cmd.park&&st.campTravel221&&!st.campParked221)return result(false,'Выберите доступный лагерь или оставленный объект');
      // Keep exactly one ledger object. A travel escort records physical
      // placement only; unlike carrier it does not add personal encumbrance.
      st.site=site;delete st.defaultEscort223;
      if(cmd.park){st.campParked221=true;if(st.carrier)st.campWasCarried221=true;delete st.carrier;delete st.campTravel221;}
      else{delete st.campParked221;if(st.campWasCarried221&&st.kind!=='vehicle'){st.carrier={did:actor,hero:hero};delete st.campWasCarried221;}else{delete st.carrier;st.campTravel221={did:actor,hero:hero};}}
      log(p,r,did,cmd.park?'Общий объект оставлен в месте':'Общий объект взят с собой','storage',1,null,null,st.name,who.name);return result(true);
    }
    if(cmd.type==='campStockMove218'){
      if(cmd.expected!==p.rev||!master&&Number(m.build)<218)return result(false,'Нужна актуальная b218 и ревизия');
      var who=propertyActor(r,did,cmd);
      if(!who)return result(false,'NPC не связан с кампанией');
      var actor=who.did,hero=who.hero;
      var site=siteRecord(p,cmd.site);if(!site||site.id==='field'||!mayEnter(p,site.id)||actor!==MASTER&&present(p,actor,hero)!==site.id)return result(false,'Персонаж отсутствует в месте');
      var a=chest(p,cmd.storage),to=cmd.to&&chest(p,cmd.to);
      var restriction=campStockRights(p,actor,master?226:m.build,a,to);
      if(restriction)return result(false,restriction);
      if(!a||a.id!=='chest'&&storeSite(p,r,a)!==site.id||!storeAccess(p,r,a,actor,hero)||a.kind==='site'&&!a.sharedSite218)return result(false,'Источник вне доступа');
      var draft=cp(p),src=chest(draft,a.id),dest;
      if(cmd.to==='camp218'){
        if(!campActive218(site)||a.kind==='site')return result(false,'Разбейте активный лагерь');
        dest=draft.storages.find(function(st){return st.sharedSite218&&st.kind==='site'&&st.site===site.id;});
        if(!dest){if(draft.storages.length>=30)return result(false,'Лимит хранилищ');dest={id:uid(),kind:'site',sharedSite218:true,site:site.id,name:'Общее оставленное · '+site.name,owner:null,kg:null,caps:{xs:null,s:null,m:null,l:null,xl:null},items:[]};draft.storages.push(dest);}
      }else{
        if(!a.sharedSite218||!to||to.kind==='site'||to.id!=='chest'&&storeSite(p,r,to)!==site.id||!storeAccess(p,r,to,actor,hero))return result(false,'Целевое хранилище вне доступа');
        dest=chest(draft,to.id);
      }
      var moved=moveStock(r,draft,{storage:src.id,to:dest.id,item:cmd.item,qty:cmd.qty});
      if(!moved)return result(false,'Количество, резерв или вместимость не позволяют перенос');
      p.storages=draft.storages;log(p,r,did,cmd.to==='camp218'?'Общее имущество оставлено в месте':'Общее имущество возвращено в хранилище','item',cmd.qty,moved,null,site.name,actor!==did?(D.get(hero)||{}).name:null);return result(true);
    }
    if(cmd.type==='campRemoteCargo238')return master?masterCampCargo238(p,r,cmd):result(false,'Только мастер');
    if(cmd.type==='campRetire225')return master?retireAbandonedCamp(p,r,did,cmd):result(false,'Только мастер');
    if(cmd.type==='campKnowledge220'){
      var loc=siteRecord(p,cmd.site);if(!master||!loc||loc.geo282||!loc.permanent||cmd.expected!==p.rev||typeof cmd.hidden!=='boolean'||!Array.isArray(cmd.heroes)||cmd.heroes.length>300)return result(false,'Настройки известности недоступны');
      var allowed=campAudience220(r);if(cmd.heroes.some(function(x){return !allowed.some(function(a){return a.did===x.did&&a.hero===x.hero;});}))return result(false,'Персонаж отсутствует в кампании');
      loc.hidden=cmd.hidden;loc.knownHeroes220=cmd.heroes.map(function(x){return {did:x.did,hero:x.hero};});return result(true);
    }
    if(['campMake','campEdit','campClose','campAbandon','campCollect','campVehicle','campNpcEnter'].includes(cmd.type)){
      // A new location has no prior record to edit. Guard it by the creator's
      // authoritative position instead of unrelated participants' revisions.
      var createsFromRoad=!master&&cmd.type==='campMake'&&Number(m.build)>=225&&cmd.fromSite==='field';
      if(createsFromRoad&&present(p,did,cmd.hero)!=='field')return result(false,'Вы уже находитесь в другом месте');
      if(!master&&Number(m.build)<209||cmd.expected!==p.rev&&!(createsFromRoad&&nonnegative(cmd.expected)&&cmd.expected<p.rev))
        return result(false,'Нужна b209 и актуальная ревизия места');
      if(cmd.type==='campMake'){
        var spec=campSpec(cmd.spec),actor=did,hero=cmd.hero;if(master&&cmd.npc){var ch=D.get(cmd.npc);if(!ch||placeRoom(ch)!==r)return result(false,'NPC не связан с кампанией');actor='npc:'+ch.id;hero=ch.id;}if(!spec||!master&&spec.permanent&&Number(m.build)<220||arr(p.locations).filter(function(z){return z.status!=='packed';}).length>=50||actor!==MASTER&&presenceBusy(p,actor))return result(false,'Некорректное место, занятое имущество или нет полномочий');
        spec.id=uid();spec.creator243={master:master,did:actor,hero:hero||''};if(actor===MASTER&&spec.permanent&&cmd.hidden===true)spec.hidden=true;p.locations=arr(p.locations).filter(function(z){return z.status!=='packed';}).concat([spec]);if(actor!==MASTER)changePresence218(p,r,actor,hero,spec.id,false);log(p,r,did,'Разбит лагерь / создано место','site',1,null,null,spec.name);return result(true);
      }
      if(cmd.type==='campEdit'){var loc=arr(p.locations).find(function(z){return z.id===cmd.site;}),spec=campSpec(cmd.spec);if(!master||!loc||loc.geo282||loc.status==='packed'||!spec||spec.permanent!==!!loc.permanent)return result(false,'Только мастер, тип места не меняет его статус');Object.assign(loc,spec,{status:loc.status||'active'});log(p,r,did,'План места изменён','site',1,null,null,loc.name);return result(true);}
      if(cmd.type==='campNpcEnter'){
        var c=master&&D.get(cmd.npc),npc=c&&placeRoom(c);if(!c||npc!==r||!knownCamp220(p,cmd.site,'npc:'+c.id,c.id)||!geoReachable286(p,cmd.site)||presenceBusy(p,'npc:'+c.id))return result(false,'NPC или место недоступны');
        changePresence218(p,r,'npc:'+c.id,c.id,cmd.site,false);log(p,r,did,'NPC перешёл в место','site',1,null,null,siteLabel(p,cmd.site),c.name);return result(true);
      }
      if(cmd.type==='campVehicle'){
        var actor=did,hero=cmd.hero,garage,car;
        if(master){var c=D.get(cmd.npc);if(!c||placeRoom(c)!==r)return result(false,'Персонаж не связан с кампанией');actor='npc:'+c.id;hero=c.id;car=personalVehicle(c,cmd.vehicle);}
        else{garage=getGarage(r,did);car=garage&&garage.hero===hero&&garage.rows.find(function(v){return v.id===cmd.vehicle;});}
        var site=present(p,actor,hero),old=arr(p.vehicleSites).find(function(v){return v.did===actor&&v.hero===hero&&v.vehicle===cmd.vehicle;});
        if(!car||!mayEnter(p,site)||old&&old.site!==site||typeof cmd.park!=='boolean'||presenceBusy(p,actor))return result(false,'Транспорт находится вне доступа, снимок изменился или есть незавершённая операция');
        p.vehicleSites=arr(p.vehicleSites).filter(function(v){return v.did!==actor||v.hero!==hero||v.vehicle!==cmd.vehicle;});if(cmd.park)p.vehicleSites.push({did:actor,hero:hero,vehicle:cmd.vehicle,site:site});log(p,r,did,cmd.park?'Транспорт оставлен':'Транспорт снова с героем','vehicle',1,null,null,siteLabel(p,site),null,master?actor:did);return result(true);
      }
      if(cmd.type==='campClose'||cmd.type==='campAbandon'){
        var loc=arr(p.locations).find(function(x){return x.id===cmd.site;});
        if(!loc||loc.status==='packed')return result(false,'Место не существует или уже собрано');
        if(!master||cmd.npc){
          var actor=did,hero=cmd.hero;if(master){var c=D.get(cmd.npc);if(!c||placeRoom(c)!==r)return result(false,'NPC не связан с кампанией');actor='npc:'+c.id;hero=c.id;}
          if(present(p,actor,hero)!==loc.id||presenceBusy(p,actor))return result(false,'Нет доступа или имущество ещё доставляется');
          if(cmd.type==='campClose'&&(loc.permanent||arr(p.presence).some(function(z){return z.site===loc.id&&z.did!==actor;})||campInUse(Object.assign({},p,{presence:arr(p.presence).filter(function(z){return z.did!==actor;})}),r,loc.id)))return result(false,'Лагерь занят или осталось имущество; сначала соберите вещи или выйдите');
          changePresence218(p,r,actor,hero,'field',cmd.type==='campAbandon');log(p,r,did,'Герой покинул место','site',1,null,null,loc.name);return result(true);}

        if(cmd.type==='campClose'){if(loc.permanent||campInUse(p,r,loc.id))return result(false,'Постоянное место либо остались люди, транспорт, имущество или запросы');loc.status='packed';p.storages=p.storages.filter(function(st){return st.kind!=='site'||st.site!==loc.id;});}
        else {if(loc.permanent||arr(p.presence).some(function(z){return z.site===loc.id;}))return result(false,'Нельзя бросить занятый или постоянный лагерь');loc.status='abandoned';}
        log(p,r,did,cmd.type==='campClose'?'Лагерь собран':'Лагерь оставлен (имущество сохранено)','site',1,null,null,loc.name);return result(true);
      }
      if(master)return result(false,'Выбор имущества делает собственник');
      var site=present(p,did,cmd.hero),st=personalSite(p,did,cmd.hero,site);
      if(!mayEnter(p,site)||cmd.site!==site||!st||st.id!==cmd.storage||presenceBusy(p,did)||!Array.isArray(cmd.items)||!cmd.items.length||cmd.items.length>100||new Set(cmd.items).size!==cmd.items.length)return result(false,'Выберите доступные собственные записи');
      var entries=cmd.items.map(function(id){return findStock(p,st.id,id);});if(entries.some(function(e){return !e;}))return result(false,'Состав имущества изменился');
      if(cmd.vehicle){var garage=getGarage(r,did),veh=garage&&garage.hero===cmd.hero&&garage.rows.find(function(v){return v.id===cmd.vehicle;});var park=arr(p.vehicleSites).find(function(v){return v.did===did&&v.hero===cmd.hero&&v.vehicle===cmd.vehicle;});if(!veh||park&&park.site!==site)return result(false,'Транспорт вне доступа');}
      var bs=entries.map(function(e){return cp(e.bundle);});if(byteSize(bs)>60000||p.holds.length>=100)return result(false,'Сбор слишком велик; выберите меньшее количество');
      var q={id:uid(),op:cmd.id,did:did,hero:cmd.hero,kind:'campCollect',qty:entries.length,storage:st.id,name:'Сбор имущества',status:'delivery',at:now(),hidden:true,masterPrivate:true};
      var h={id:uid(),request:q.id,did:did,hero:cmd.hero,kind:'campCollect',qty:entries.length,storage:st.id,vehicle:cmd.vehicle||'',bundles:bs,at:now(),masterPrivate:true,hidden:true,label:'Сбор имущества'};q.delivery=h.id;
      st.items=st.items.filter(function(e){return !entries.includes(e);});p.requests.push(q);p.holds.push(h);log(p,r,did,'Сбор ожидает подтверждения','site',entries.length,null,null,st.name,null,did);return result(true,'','delivery');
    }
    // New location operations require a fresh authoritative revision, and cannot
    // change physical position while any delivery at that store is unresolved.
    if(['siteCreate','siteEnter','storeLocate','siteLeave','siteRecover'].includes(cmd.type)){
      if(!master&&Number(m.build)<208||cmd.expected!==p.rev)return result(false,'Нужна актуальная версия и ревизия имущества');
      if(cmd.type==='siteCreate'){
        if(!master||typeof cmd.name!=='string'||!cmd.name.trim()||cmd.name.length>100||arr(p.locations).length>=50)return result(false,'Только мастер, корректное название и лимит мест');
        var site={id:uid(),name:cmd.name.trim()};p.locations=arr(p.locations).concat([site]);log(p,r,did,'Создано место','site',1,null,null,site.name);return result(true);
      }
      if(cmd.type==='siteEnter'){
        if(master||!knownCamp220(p,cmd.site,did,cmd.hero)||!geoReachable286(p,cmd.site)||p.holds.some(function(h){return h.did===did;})||p.requests.some(function(q){return q.did===did&&['pending','delivery'].includes(q.status);})||p.storages.some(function(st){return storeEscort223(st)?.did===did&&storeBusy(p,st.id);}))return result(false,'Место недоступно или есть незавершённые выдачи');
        changePresence218(p,r,did,cmd.hero,cmd.site,false);log(p,r,did,'Перешёл в место','site',1,null,null,siteLabel(p,cmd.site));return result(true);
      }
      if(cmd.type==='storeLocate'){
        var st=chest(p,cmd.storage),u=cmd.carrier&&member(r,cmd.carrier);
        if(!master||!st||st.id==='chest'||st.kind==='site'||st.awaitingEscort223||storeBusy(p,st.id)||cmd.carrier&&(st.kind==='vehicle'||!u||!u.heroId||Number(u.build)<208)||!cmd.carrier&&(!mayEnter(p,cmd.site)||geo282(p,cmd.site)&&!publicGeo282(p,cmd.site)))return result(false,'Место, переносчик или хранилище недоступны');
        delete st.campParked221;delete st.campTravel221;delete st.campWasCarried221;st.carrier=cmd.carrier?{did:u.did,hero:u.heroId}:null;st.site=cmd.carrier?null:cmd.site;log(p,r,did,'Изменено размещение','storage',1,null,null,st.name);return result(true);
      }
      if(master)return result(false,'Нужен собственник-персонаж');
      var site=present(p,did,cmd.hero);
      if(!mayEnter(p,site)||cmd.site!==site)return result(false,'Персонаж отсутствует в месте');
      if(cmd.type==='siteLeave'){
        var b=cmd.bundle;if(!validBundle(b)||b.root.qty!==cmd.qty||stockContainsUid(p,b)||stockSize(p)+byteSize(b)>140000)return result(false,'Запись недопустима либо UID уже в общем имуществе');
        var st=personalSite(p,did,cmd.hero,site);if(!st){if(p.storages.length>=30)return result(false,'Лимит хранилищ');st={id:uid(),name:'Личное имущество · '+siteLabel(p,site),kind:'site',site:site,owner:{did:did,hero:cmd.hero},ownerHidden:true,kg:null,caps:{xs:null,s:null,m:null,l:null,xl:null},items:[]};p.storages.push(st);}
        st.items.push({id:uid(),bundle:cp(b)});log(p,r,did,'Оставлено в месте','item',b.root.qty,b,null,null,null,did);return result(true);
      }
      var st=personalSite(p,did,cmd.hero,site),e=st&&findStock(p,st.id,cmd.item);if(!e||st.id!==cmd.storage||cmd.qty!==e.bundle.root.qty||p.requests.filter(function(q){return ['pending','delivery'].includes(q.status);}).length>=100)return result(false,'Имущество изменилось или занято');
      var q={id:uid(),op:cmd.id,did:did,hero:cmd.hero,kind:'item',qty:cmd.qty,storage:st.id,item:e.id,name:itemName(e.bundle),at:now(),status:'pending',why:'',hidden:true,masterPrivate:true};
      if(!reserve(p,r,q,did))return result(false,'Имущество недоступно');p.requests.push(q);return result(true,'','delivery');
    }
    // Old commands must not bypass access (including move to another store).
    if(['purchase','deposit','withdraw','move','returnStore','grant','add'].includes(cmd.type)&&cmd.kind!=='money'){
      var st=chest(p,cmd.storage),to=cmd.type==='grant'?member(r,cmd.to):null;
      if(st&&(st.kind==='site'&&!(st.sharedSite218&&cmd.type==='withdraw'&&!master&&Number(m.build)>=218)||!storeAccess(p,r,st,did,cmd.hero)||to&&!storeAccess(p,r,st,to.did,to.heroId)))return result(false,'Хранилище находится вне доступа');
      if(cmd.type==='move'){var dest=chest(p,cmd.to);if(dest&&(dest.kind==='site'||!storeAccess(p,r,dest,did,cmd.hero)))return result(false,'Хранилище назначения вне доступа');}
    }
    if(cmd.type==='masterBuy'||cmd.type==='masterGarage'){if(!master)return result(false,'Только мастер');return cmd.type==='masterBuy'?masterBuy(r,p,cmd):masterGarage(r,p,cmd);}
    if(cmd.type==='addVehicle'||cmd.type==='purchaseVehicle'){
      if(cmd.type==='addVehicle'&&!master||cmd.type==='purchaseVehicle'&&master)return result(false,'Недостаточно полномочий');
      var v=vehicleSpec(cmd);if(!v||master&&v.pay==='personal')return result(false,'Некорректная покупка транспорта');
      if(!master&&(v.pay==='free'||v.pay==='treasury'&&p.mode==='steward'&&!manager(p,did))){
        if(p.requests.filter(function(q){return ['pending','delivery'].includes(q.status);}).length>=100)return result(false,'Очередь запросов заполнена');
        var q={id:uid(),op:cmd.id,did:did,hero:cmd.hero,kind:'vehicle',qty:1,name:v.name,at:now(),status:'pending',why:'',vehicle:{vid:v.vid,name:v.name,pay:v.pay,price:v.price},masterOnly:v.pay==='free'};
        p.requests.push(q);log(p,r,did,v.pay==='free'?'Запрос бесплатного транспорта':'Запрос покупки из казны','vehicle',1,null,null,v.name);return result(true,'','pending');
      }
      var selected=master&&holder243(r,cmd);if(master&&cmd.responsible243&&!selected)return result(false,'Ответственный недоступен');return addVehicle(r,p,cmd,did,master?selected||null:{did:did,hero:cmd.hero});
    }
    if(cmd.type==='editVehicle'){if(!master)return result(false,'Изменяет транспорт только мастер');return editVehicle(r,p,cmd,did);}
    if(cmd.type==='loanStore'||cmd.type==='purchaseStore'||cmd.type==='addStore'){
      if(cmd.type==='addStore'&&!master||cmd.type==='loanStore'&&master||cmd.type==='purchaseStore'&&master)return result(false,'Недостаточно полномочий');
      var b=cmd.bundle,owner=cmd.type==='loanStore'?{did:did,hero:cmd.hero}:null;
      if(!validBundle(b)||!storageKind(b)||!master&&Number(m.build)>=208&&stockContainsUid(p,b)||cmd.type!=='loanStore'&&(b.flat.length||arr(b.root.contents).length))return result(false,'Подходит только отдельный контейнер');
      var cost=cmd.pay==='treasury'?Number((D.gd(b.root.id)||rootDef(b)).p||0):0;
      if(cmd.pay==='treasury'&&(!manager(p,did)&&p.mode!=='free'||!safeMoney(p.money,-cost)||cost<=0))return result(false,'Недостаточно общей казны или полномочий');
      var kg=master&&cmd.kg!=null?cmd.kg:defaultStoreKg(r,p,storageKind(b));
      var selected=master&&holder243(r,cmd);if(master&&cmd.responsible243&&!selected)return result(false,'Ответственный недоступен');var st=makeStorage(r,p,b,owner,kg,cmd.hidden===true);
      if(!st)return result(false,'Недопустимый контейнер или превышен лимит записей');
      assignEscort223(p,st,master?selected||null:{did:did,hero:cmd.hero});
      st.ownership=master?(selected?'shared':'unassigned'):owner?'personal':'shared';
      st.access='shared';
      if(!master&&cmd.type==='purchaseStore')st.campOwner223={did:did,hero:cmd.hero};
      p.money-=cost;log(p,r,did,cmd.type==='loanStore'?'Контейнер передан в общее пользование':'Добавлено общее хранилище','storage',1,b,null,null,null,owner&&cmd.hidden?did:null);return result(true);
    }
    if(cmd.type==='returnStore'){
      var st=chest(p,cmd.storage);if(master||!mayReturn(st,did,cmd.hero)||p.requests.some(function(x){return x.storage===st.id&&x.kind==='container'&&['pending','delivery'].includes(x.status);}))return result(false,'Контейнер не принадлежит этому персонажу или запрос уже открыт');
      if(p.requests.filter(function(q){return ['pending','delivery'].includes(q.status);}).length>=100)return result(false,'Очередь запросов заполнена');
      var q={id:uid(),op:cmd.id,did:did,hero:cmd.hero,actor:did,kind:'container',qty:1,storage:st.id,item:'',name:st.name,at:now(),status:'pending',why:'',hidden:cmd.hidden===true};p.requests.push(q);log(p,r,did,'Запрошен возврат контейнера','storage',1,null,null,st.name,null,q.hidden?did:null);return result(true,'','pending');
    }
    if(cmd.type==='setStoreKg'){var st=chest(p,cmd.storage);if(!master||!st||st.kind==='vehicle'||st.returning||!Number.isFinite(cmd.kg)||cmd.kg<0)return result(false,'Недопустимый лимит');st.kg=cmd.kg;if(st.id==='chest')p.starter=Object.assign({},starter(p),{kg:cmd.kg});log(p,r,did,'Изменён лимит, кг','storage',1,null,null,st.name);return result(true);}
    if(cmd.type==='move'){
      var who=propertyActor(r,did,cmd),a=chest(p,cmd.storage),b=chest(p,cmd.to);
      if(!who||!storeAccess(p,r,a,who.did,who.hero)||!storeAccess(p,r,b,who.did,who.hero))return result(false,'Хранилище находится вне доступа');
      if(!manager(p,who.did)&&p.mode!=='free')return result(false,'Перемещение требует распорядителя');
      if(a.access==='private'||b.access==='private')return result(false,'Используйте личный инвентарь для перемещения частного груза');
      var copy=cp(p),moved=moveStock(r,copy,cmd);if(!moved)return result(false,'Предмет недоступен, зарезервирован либо не помещается');
      p.storages=copy.storages;
      log(p,r,did,'Перемещено: '+a.name+' → '+b.name,'item',cmd.qty,moved,null,null,who.name);
      return result(true);
    }
    if(cmd.type==='destroyStore'){if(!master)return result(false,'Только мастер может уничтожать хранилища');return destroyStore(r,p,cmd,did);}
    if(cmd.type==='settings'){
      if(!master||cmd.containerKg!=null&&(!Number.isFinite(cmd.containerKg)||cmd.containerKg<0)||cmd.gravKg!=null&&(!Number.isFinite(cmd.gravKg)||cmd.gravKg<0)||!['free','steward'].includes(cmd.mode)||typeof cmd.steward!=='string'||cmd.steward&&!member(r,cmd.steward)||!obj(cmd.caps)||!Number.isFinite(cmd.kg)||cmd.kg<0||SIZES.some(function(sz){return cmd.caps[sz]!==null&&!nonnegative(cmd.caps[sz]);}))return result(false,'Некорректные права или вместимость');
      var s0=chest(p,'chest');p.mode=cmd.mode;p.steward=cmd.steward;p.starter=Object.assign({},starter(p),{kg:cmd.kg,caps:cp(cmd.caps)});if(typeof cmd.starterEnabled==='boolean')p.starter.enabled=cmd.starterEnabled;if(p.starter.enabled&&!s0&&!fullCount(p)&&p.storages.length<30){s0=newStarter(p);p.storages.push(s0);}if(s0){s0.kg=cmd.kg;s0.caps=cp(cmd.caps);}if(cmd.containerKg!=null||cmd.gravKg!=null)p.defaults={containerKg:cmd.containerKg??defaultStoreKg(r,p,'carrier'),gravKg:cmd.gravKg??defaultStoreKg(r,p,'grav')};return result(true);
    }
    if(cmd.type==='approve'||cmd.type==='reject'){
      if(!manager(p,did))return result(false,'Недостаточно полномочий');
      var q=p.requests.find(function(x){return x.id===cmd.request&&x.status==='pending';});if(!q)return result(false,'Запрос уже рассмотрен');if(q.masterOnly&&!master)return result(false,'Решение принимает только мастер');
      if(cmd.type==='reject'){q.status='rejected';q.why='Отклонено';log(p,r,did,'Запрос отклонён',q.kind,q.qty,q.kind==='item'&&findStock(p,q.storage,q.item)?.bundle,q.did,q.name,null,q.hidden?q.did:null);return result(true);}
      if(q.did==='npc:'+q.hero&&['item','money'].includes(q.kind)){
        var npc=D.get(q.hero),taken=npc&&npcRoom(npc)===r&&receiveNpcStock(r,p,npc,q);
        if(!taken||!taken.ok)return result(false,taken?.why||'Персонаж больше не связан с кампанией');
        q.status='applied';q.why='';
        log(p,r,did,'Подтверждена выдача персонажу',q.kind,q.qty,taken.bundle,q.did);
        return result(true);
      }
      if(q.kind==='vehicle'){
        var target=member(r,q.did);if(!target||target.heroId!==q.hero)return result(false,'Персонаж больше не связан с кампанией');
        var rr=addVehicle(r,p,q.vehicle,did,{did:q.did,hero:q.hero});if(!rr.ok){q.why=rr.why;return rr;}q.status='applied';q.why='';return result(true);
      }
      if(q.kind==='container'){if(!reserveReturn(p,r,q,did)){q.status='rejected';q.why='Контейнер занят или слишком велик для безопасного возврата';log(p,r,did,'Возврат отклонён',q.kind,1,null,q.did,q.name,null,q.hidden?q.did:null);return result(true,q.why,'rejected');}return result(true,'','delivery');}
      if(!reserve(p,r,q,did)){q.status='rejected';q.why='Имущество или получатель больше недоступны';log(p,r,did,'Запрос отклонён: нет имущества',q.kind,q.qty,null,q.did,q.name);return result(true,q.why,'rejected');}
      return result(true,'','delivery');
    }
    if(!['item','money'].includes(kind)||!positive(cmd.qty))return result(false,'Некорректное количество');
    if(cmd.type==='purchase'){
      if(master||!addPurchase(r,p,chest(p,cmd.storage),cmd))return result(false,'Покупка не помещается или запись недопустима');
      log(p,r,did,'Куплено в сундук','item',cmd.qty,cmd.bundles[0]);return result(true);
    }
    if(cmd.type==='deposit'||cmd.type==='add'){
      if(cmd.type==='add'&&!master||cmd.type==='deposit'&&master)return result(false,'Недостаточно полномочий');
      if(kind==='money'){var heldMoney=heldCash(p);if(!safeMoney(p.money,cmd.qty+heldMoney))return result(false,'Недопустимая сумма');p.money+=cmd.qty;}
      else{if(!validBundle(cmd.bundle)||cmd.bundle.root.qty!==cmd.qty||!master&&Number(m.build)>=208&&stockContainsUid(p,cmd.bundle)||!addStock(r,p,chest(p,cmd.storage),cmd.bundle))return result(false,'Предмет не помещается или запись недопустима');}
      log(p,r,did,cmd.type==='add'?'Добыча добавлена':'Внесено',kind,cmd.qty,cmd.bundle);return result(true);
    }
    if(cmd.type==='withdraw'||cmd.type==='grant'){
      if(cmd.type==='grant'&&!manager(p,did)||cmd.type==='withdraw'&&master)return result(false,'Недостаточно полномочий');
      var to=cmd.type==='grant'?member(r,cmd.to):m;if(!to||!validId(to.heroId))return result(false,'У участника нет привязанного героя');
      var rq={id:uid(),op:cmd.id,did:to.did,hero:to.heroId,actor:did,kind:kind,qty:cmd.qty,storage:cmd.storage||'chest',item:cmd.item||'',at:now(),status:'pending',why:''};
      if(p.requests.filter(function(q){return q.status==='pending'||q.status==='delivery';}).length>=100)return result(false,'Очередь запросов заполнена');
      if(kind==='item'&&oldInstanceClient(to,findStock(p,rq.storage,rq.item)?.bundle))return result(false,'Для изменённого экземпляра требуется b207 у получателя');
      if(!canReserve(p,r,rq))return result(false,'Недостаточно имущества в сундуке');
      var claim=kind==='item'&&chest(p,rq.storage)?.claim286;if(claim){rq.hidden=true;rq.masterPrivate=true;}rq.name=kind==='money'?'Казна':itemName(findStock(p,rq.storage,rq.item).bundle);p.requests.push(rq);
      if(claim||cmd.type==='grant'||p.mode==='free'||manager(p,did)){if(!reserve(p,r,rq,did)){p.requests.pop();return result(false,'Недостаточно имущества');}return result(true,'','delivery');}
      log(p,r,did,'Запрос на получение',kind,cmd.qty,kind==='item'?findStock(p,rq.storage,rq.item).bundle:null);return result(true,'','pending');
    }
    return result(false,'Неизвестная операция');
  }
  function hostCommand(r,did,cmd){
    if(window.SW_CLOUD_RUNTIME&&(!window.SW_CLOUD_RUNTIME.canonicalWrite()||!api()?.allowHostCommand?.(r,did,cmd)))return null;
    if(!r||!obj(cmd)||!validId(cmd.id)||!validId(cmd.type)||!cleanJSON(cmd,0)||JSON.stringify(cmd).length>65000)return result(false,'Некорректная команда');
    var id=r.id,p=party(r),prior=p.receipts.find(function(v){return v.did===did&&v.id===cmd.id;});if(prior)return prior.result;
    // Never evict receipts: a old retry must remain idempotent. Local quota
    // failure stops the mutation rather than accepting an unrecorded command.
    var ret=write(function(){var live=hostRoom(id);if(!live)return false;var s=ensure(live),res=applyHost(s,live,did,cmd);if(res.ok)reconcileStarter(live,s);s.receipts.push({did:did,id:cmd.id,result:res,at:now()});s.rev++;return res;});
    if(ret===false)return null;if(ret.ok&&['preparedLaunch283','preparedLoot283','preparedClose291'].includes(cmd.type)){campPublish220(hostRoom(id),did);if(cmd.type==='preparedLaunch283'&&api()?.battleChanged)api().battleChanged();}if(ret.ok&&(checkCommands285.has(cmd.type)||trapCommands285.has(cmd.type))){campPublish220(hostRoom(id),did);if(['checkJudge285','trapDamage285','trapLaunch285'].includes(cmd.type)&&api()?.battleChanged)api().battleChanged();if(cmd.type==='checkTry285')say('Запрос проверки: '+actorName(hostRoom(id),did));if(cmd.type==='checkJudge285'){var e=trapEvents285(party(hostRoom(id))).find(x=>x.attempt===cmd.attempt);if(e)say(e.signal||'Сработала ловушка');}}if(ret.ok&&lootCommands287.has(cmd.type))campPublish220(hostRoom(id),did);if(ret.ok&&geoCommands286.has(cmd.type))campPublish220(hostRoom(id),did);if(ret.ok&&geoCommands282.has(cmd.type)){campPublish220(hostRoom(id),did);if(cmd.type==='geoSearch282')say('Запрос проверки Внимания: '+actorName(hostRoom(id),did));}if(ret.ok&&['maintenance270','clockAdvance','clockCommit','clockCancel','campMake','campEdit','campClose','campAbandon','campNpcEnter','siteEnter','campKnowledge220','campRetire225','campRemoteCargo238','wreckDestroy240','wreckEnter240','wreckExit240','wreckTake240','wreckMaster240','campVehicle','campStockMove218','campStoreMove221','campLeaveBatch243','campRename243','battlePlaceSelect243','siteLeave','campCollect','storeLocate','storeEscort223','addVehicle','purchaseVehicle','addStore','purchaseStore','loanStore','withdraw','deposit','purchase','move','deliveryAck'].includes(cmd.type))campPublish220(hostRoom(id),did);if(ret.ok&&['maintenance270','sceneSet','sceneRules','sceneException','sceneJoinOrder'].includes(cmd.type)&&api()&&api().battleChanged)api().battleChanged();if(ret.ok&&ret.status==='pending'&&did!==MASTER&&cmd.type!=='maintenance270'){var live=hostRoom(id),q=party(live).requests.find(function(x){return x.op===cmd.id&&x.did===did&&x.status==='pending';});if(q&&D.requestToastOnce)notifyPartyRequest(live,q,true);else if(!party(live).steward||cmd.type==='returnStore'||cmd.type==='purchaseVehicle')say('Новый запрос имущества: '+actorName(r,did));}
    return ret;
  }
  function receiveNpcStock(r,p,c,req){
    if(!canReserve(p,r,req))return result(false,'Недостаточно имущества в сундуке');
    if(req.kind==='money'){
      if(!moneyAdd(c,req.qty))return result(false,'Недопустимый баланс NPC');
      p.money-=req.qty;
      return result(true);
    }
    var st=chest(p,req.storage),entry=findStock(p,req.storage,req.item);
    var remainder=cp(entry.bundle.root),whole=req.qty===remainder.qty,bundle=cp(entry.bundle);
    if(!whole){bundle.root=splitRec(remainder,rootDef(bundle),req.qty);bundle.flat=[];}
    if(!place(c,bundle,true))return result(false,'Нет места у NPC; предмет остаётся в сундуке');
    if(whole)st.items.splice(st.items.indexOf(entry),1);else entry.bundle.root=remainder;
    return Object.assign(result(true),{bundle:bundle});
  }
  function npcTransfer(r,c,cmd){
    var rid=r&&r.id,hid=c&&c.id,why='Не удалось сохранить операцию',kind=cmd.kind,q=cmd.qty,b,status='applied';
    if(!['deposit','withdraw','purchase'].includes(cmd.type)||!['money','item'].includes(kind)||!positive(q))return result(false,'Введите допустимое количество');
    var done=write(function(){
      var h=D.get(hid),room=hostRoom(rid);if(!room||npcRoom(h)!==room){why='NPC не связан с этой кампанией';return false;}
      var p=ensure(room),st=chest(p,cmd.storage||'chest');if(kind==='item'&&st&&(st.kind==='site'&&!(st.sharedSite218&&cmd.type==='withdraw')||!storeAccess(p,room,st,'npc:'+h.id,h.id))){why='Хранилище вне доступа NPC';return false;}
      if(cmd.type==='purchase'){
        var it=D.gd(cmd.item),cost=cmd.free?0:it&&Number(it.p||0)*q;
        cmd.bundles=purchaseBundles(cmd.item,q,cmd.free);
        if(!h.locked||h.quillMode||!it||!Number.isFinite(cost)||cost<0||!moneyAdd(h,-cost)){why='Недостаточно средств или покупка недоступна';return false;}
        if(!addPurchase(room,p,st,cmd)){why='Покупка не помещается в сундук или слишком велика';return false;}b=cmd.bundles[0];
      }else if(cmd.type==='deposit'){
        if(kind==='money'){var reserved=heldCash(p);
          if(!safeMoney(p.money,q+reserved)||!moneyAdd(h,-q)){why='Недостаточно денег или переполнение казны';return false;}p.money+=q;}
        else{var x=extract(h,cmd.item,q,cmd.split===true);if(!x.bundle){why=x.why;return false;}b=x.bundle;if(!addStock(room,p,st,b)){why='Предмет не помещается или запись недопустима';return false;}}
      }else{
        var did='npc:'+h.id,req={kind:kind,qty:q,storage:cmd.storage||'chest',item:cmd.item||'',did:did,hero:h.id};
        if(p.mode==='steward'&&!manager(p,did)){
          if(!canReserve(p,room,req)){why='Недостаточно имущества в сундуке';return false;}
          var pending=p.requests.filter(function(row){return ['pending','delivery'].includes(row.status);});
          if(pending.length>=100||pending.some(function(row){
            return row.did===did&&row.kind===kind&&row.storage===req.storage&&row.item===req.item;
          })){why='Запрос уже ожидает решения или очередь заполнена';return false;}
          var item=kind==='item'&&findStock(p,req.storage,req.item);
          p.requests.push(Object.assign(req,{id:uid(),actor:did,name:item?itemName(item.bundle):'Казна',
            at:now(),status:'pending',why:'',...(npcPrivate286(p,did,h.id)?{masterPrivate:true,masterOnly:true,hidden:true}:{})}));
          status='pending';p.rev++;
          log(p,room,did,'Запрос на получение',kind,q,item?item.bundle:null,null,null,h.name+' (NPC)');
          return true;
        }
        var taken=receiveNpcStock(room,p,h,req);
        if(!taken.ok){why=taken.why;return false;}
        b=taken.bundle;
      }
      h.ut=now();log(p,room,'npc:'+h.id,cmd.type==='purchase'?'Куплено в сундук':cmd.type==='deposit'?'Внесено':'Получено',kind,q,b,null,null,h.name+' (NPC)');reconcileStarter(room,p);p.rev++;
      if(D.npcSyncCombat)D.npcSyncCombat();return true;
    });
    if(done){campPublish220(hostRoom(rid),MASTER);if(api()&&api().battleChanged)api().battleChanged();}
    return done?result(true,'',status):result(false,why);
  }
  D.partyTest.npcRoom=npcRoom;D.partyTest.npcTransfer=npcTransfer;
  function view(r,did,ids,offset){
    var p=party(r),members=arr(r.players).map(function(m){return {did:m.did,hero:m.heroId||'',name:actorName(r,m.did)};}),visibleLogs=p.log.filter(function(l){return logVisible(l,did)&&(did===MASTER||!arr(p.locations).some(function(z){return (z.hidden||z.geo282&&!publicGeo282(p,z.id))&&!knownCamp220(p,z.id,did,member(r,did)?.heroId)&&l.kind==='site'&&l.name===z.name;}));}),start=Math.max(0,visibleLogs.length-Math.max(0,Number(offset)||0)),logs=visibleLogs.slice(Math.max(0,start-80),start);
    return {type:'view',loot287:lootView287(p,r,did),publicScene287:window.SW_CLOUD_RUNTIME||did===MASTER||Number(member(r,did)?.build)<287?undefined:arr(p.preparedRuns283).filter(a=>a.public287&&(a.checks291?checkAudience291(a,did,member(r,did)?.heroId):!a.site||present(p,did,member(r,did)?.heroId)===a.site&&publicGeo282(p,a.site))).at(-1)?.public287,checks285:checkView285(p,r,did),...(p.search282&&did!==MASTER&&Number(member(r,did)?.build)>=282&&Number(member(r,did)?.build)<285?{search282:geoAttempts282(p).filter(a=>a.did===did&&a.hero===member(r,did)?.heroId&&publicGeo282(p,a.site)).map(a=>({site:a.site,status:a.status}))}:{}),lightAreas272:did===MASTER||Number(member(r,did)?.build)>=272?D.lightAreasHost272?.(r):undefined,maintenance270:did===MASTER||Number(member(r,did)?.build)>=270?D.maintenanceHostView270?.(r,did===MASTER?'master':did):undefined,wrecks240:wreckView240(p,r,did),rev:p.rev,mode:p.mode,steward:p.steward,money:p.money,reservedMoney:heldCash(p),expanded:isExpanded(r),members:members,starter:starter(p),defaults:{containerKg:defaultStoreKg(r,p,'carrier'),gravKg:defaultStoreKg(r,p,'grav')},
      clock:clockPublic(p.clock,did),battlePlace243:battlePlace243(r),battlePlaceEpoch243:r.battleEpoch||'',battlePlaceRev243:p.rev,scene:scenePublic(p),sceneRevision:p.sceneRevision||0,sceneRules:sceneConfig(p.sceneRules),sceneException:did===MASTER?null:sceneException(p,did,member(r,did)?.heroId),restRules:restConfig(p.restRules),restPlans:restPlans(p).filter(function(z){return did===MASTER||z.did===did;}),restBindings:arr(p.restBindings).filter(function(z){return did===MASTER||z.did===did;}),restShares:arr(p.restShares).filter(function(z){return did===MASTER||z.from===did||z.to===did;}),locations:locations(p).filter(function(z){return did===MASTER||knownCamp220(p,z.id,did,member(r,did)?.heroId)||z.status==='packed'&&!z.hidden;}).map(function(z){if(did===MASTER)return z;var copy=cp(z);delete copy.knownHeroes220;if(copy.place289)delete copy.place289.npcIdea;return copy;}),vehicleSites:did===MASTER?arr(p.vehicleSites):arr(p.vehicleSites).filter(function(x){return x.did===did;}),presence:did===MASTER?arr(p.presence):arr(p.presence).filter(function(x){return x.did===did||(!String(x.did||'').startsWith('statnpc:')||npcShown286(p,x.did,x.hero)&&Number(member(r,did)?.build)>=286)&&!npcPrivate286(p,x.did,x.hero)&&Number(member(r,did)?.build)>=220&&x.site!=='field'&&knownCamp220(p,x.site,did,member(r,did)?.heroId);}).map(function(x){return Object.assign({},x,{name:member(r,x.did)?.heroId===x.hero?actorName(r,x.did):x.did==='npc:'+x.hero&&placeRoom(D.get(x.hero))===r?(D.get(x.hero)||{}).name||'NPC':x.did==='statnpc:'+x.hero&&npcShown286(p,x.did,x.hero)?statNpc284(r,x.hero)?.fighter.name||'NPC':'Участник'});}),storages:p.storages.filter(function(s){var z=siteRecord(p,storeSite(p,r,s)||'field');if(did!==MASTER&&(s.owner&&npcPrivate286(p,s.owner.did,s.owner.hero)||storeEscort223(s)&&npcPrivate286(p,storeEscort223(s).did,storeEscort223(s).hero)||s.access==='private'&&!ownsStore(s,did,member(r,did)?.heroId)||z&&(z.hidden||z.geo282&&!publicGeo282(p,z.id))&&!knownCamp220(p,z.id,did,member(r,did)?.heroId)))return false;return s.kind!=='site'||did===MASTER||s.sharedSite218&&Number(member(r,did)?.build)>=218||s.owner&&s.owner.did===did&&member(r,did)?.heroId===s.owner.hero;}).map(function(s){var user=member(r,did),access=storeAccess(p,r,s,did,user&&user.heroId);return {site:s.site,...(s.discovery282?{discovery282:true}:{}),...(s.claim286?{claim286:true}:{}),resolvedSite218:storeSite(p,r,s)||'field',campParked221:!!s.campParked221,campTravel221:!!(s.campTravel221||s.carrier),wholeMove221:!s.owner||did===MASTER||s.owner.did===did&&s.owner.hero===user?.heroId,siteName:s.id==='chest'?'Общее хранилище':s.awaitingEscort223?'Ожидает назначения':siteLabel(p,storeSite(p,r,s)||'field'),escortName223:escortName223(r,storeEscort223(s)),purchaseOwner223:escortName223(r,s.campOwner223),ownership:s.ownership,access:s.access,awaitingEscort223:!!s.awaitingEscort223,carrier:s.carrier,accessible:access,id:s.id,name:s.name,kg:s.kg,caps:s.caps,items:access?s.items:[],used:usage(r,p,s),kind:s.kind,sharedSite218:!!s.sharedSite218,slots:s.slots,shell:s.shell,vehicle:s.vehicle,returning:!!s.returning,owner:!s.ownerHidden||did===MASTER||s.owner&&s.owner.did===did||manager(p,did)?s.owner:null};}),
      requests:p.requests.filter(function(q){return requestVisible(q,p,did)&&(q.status==='pending'||q.status==='delivery');}).concat(p.requests.filter(function(q){return requestVisible(q,p,did)&&(q.status==='applied'||q.status==='rejected');}).slice(-80)),
      holds:p.holds.filter(function(h){return h.did===did;}),reserved:p.holds.filter(function(h){return h.masterPrivate?did===MASTER||did===h.did:!h.hidden||h.did===did||manager(p,did);}).map(function(h){return {id:h.id,kind:h.kind,storage:h.storage,qty:h.qty,name:h.kind==='item'||h.kind==='container'?itemName(h.bundle):['shop','garage','campCollect'].includes(h.kind)?h.label:'Казна',did:h.did};}),
      receipts:p.receipts.filter(function(x){return x.did===did&&arr(ids).indexOf(x.id)>=0;}),log:logs,logCount:visibleLogs.length,logOffset:Math.max(0,Number(offset)||0),me:did};
  }
  var viewSending=Object.create(null),viewPending220=Object.create(null),viewOffsets220=Object.create(null);
  function pushView(r,did,ids,offset){
    var a=api(),k=JSON.stringify([r.id,did]);if(!a||!a.partySend||!hostActive(r))return Promise.resolve(false);
    var old=viewPending220[k];if(offset!=null)viewOffsets220[k]=offset;
    if(viewSending[k]){viewPending220[k]={ids:Array.from(new Set(arr(old&&old.ids).concat(arr(ids)))).slice(-100),offset:viewOffsets220[k]||0};return Promise.resolve(false);}
    viewSending[k]=true;return Promise.resolve(a.partySend(did,view(r,did,ids,viewOffsets220[k]||0))).catch(function(){return false;}).then(function(ok){
      delete viewSending[k];var next=viewPending220[k];delete viewPending220[k];var live=hostRoom(r.id);if(next&&live&&hostActive(live))pushView(live,did,next.ids,next.offset);return ok;
    });
  }
  function campPublish220(r,except){
    if(!r)return;
    if(hostActive(r))arr(r.players).filter(function(m){return m.did!==except&&!m.kicked&&m.heroId&&Number(m.build)>=220;}).forEach(function(m){pushView(r,m.did,[],null);});
    refreshCampMaster(r,false);checkRefresh285(r);lootLiveRefresh287();
    var c=D.cur&&D.cur();
    if(c&&placeRoom(c)===r&&D.ui.tab==='camp')repaint();
  }
  D.campPublish220=campPublish220;
  D.partyHostMessage=function(r,did,msg){
    if(!member(r,did)||!obj(msg))return;
    if(msg.type==='get'){if(arr(msg.ids).length>100||!arr(msg.ids).every(validId))return;r=reconcileStored(r);var m=member(r,did);if(arr(r.partyGarage).some(function(g){return g.did===did&&(!m.heroRights||!m.heroRights.gear||g.hero!==m.heroId);}))write(function(){var live=hostRoom(r.id);if(!live)return false;live.partyGarage=arr(live.partyGarage).filter(function(g){return g.did!==did;});return true;},false);if(msg.garage){saveGarage(r,did,msg.garage);if(D.partyGarageRefresh)D.partyGarageRefresh(r.id);}if(msg.clockEffects)saveClockReport(r,did,msg.clockEffects);r=hostRoom(r.id)||r;pushView(r,did,msg.ids,msg.offset);return;}
    if(msg.type!=='cmd'||!obj(msg.command))return;
    var res=hostCommand(r,did,msg.command),live=hostRoom(r.id);if(!res||!live)return;
    pushView(live,did,[msg.command.id],0);if(D.ui.partyHostId===r.id)refreshHost(live);refreshCampMaster(live,false);
  };
  D.partyTest.reconcileStarter=reconcileStarter;D.partyTest.hostCommand=hostCommand;D.partyTest.view=view;D.partyTest.makeStorage=makeStorage;D.partyTest.returnBundle=returnBundle;
  function cForLoad(r){return D.campaignHero(r);}
  function localHero(id,r){var h=D.get(id);return h&&h.campaign&&h.campaign.key===key(r)?h:null;}
  function moneyAdd(h,n){if(!h||!Number.isFinite(h.money)||Math.abs(h.money+n)>Number.MAX_SAFE_INTEGER||h.money+n<0)return false;h.money+=n;h.ut=now();return true;}
  function refund(r,o){var c=D.get(o.command.hero);if(!c)return false;
    if(o.command.type==='checkTry285'){if(o.cost===0)return true;if(o.cost!==1||!nonnegative(c.res.ben)||c.res.ben>=1000)return false;c.res.ben++;c.ut=now();return true;}
    if(o.command.type==='maintenance270'){const cap=D.withHeroRules(c,()=>D.dv(c).ppM);if(!Number.isSafeInteger(o.cost)||o.cost<0||!Number.isFinite(c.res.pp)||!Number.isFinite(cap)||c.res.pp<0)return false;const ceiling=Math.max(cap,Number(o.command.ppBefore)||0);if(c.res.pp+o.cost>ceiling)return false;c.res.pp+=o.cost;c.ut=now();return true;}
    if(o.command.type==='campLeaveBatch243'){var before=cp(c),gear=cp(D.S.custom.gear);for(var row of o.command.rows){if(row.type==='siteLeave'&&!place(c,row.bundle,true)){restoreLocal(c,before,gear);return false;}}return true;}
    if(['purchase','purchaseStore','purchaseVehicle','restPurchase'].includes(o.command.type))return o.cost===0||Number.isFinite(o.cost)&&o.cost>=0&&moneyAdd(c,o.cost);
    if(o.restore&&o.command.bundle){var g=D.netGearRows(c).find(function(x){return x.g.uid===o.restore.uid;}),x=g&&g.g,b=o.command.bundle.root,prev=o.restore;
      if(x&&x.id===prev.id&&(x.slot||'')===(prev.slot||'')&&(x.car||'')===(prev.car||'')&&x.qty===prev.qty&&(x.left??null)===(prev.left??null)&&(x.cap||0)===(prev.cap||0)&&JSON.stringify(x.ov||null)===JSON.stringify(prev.ov||null)&&JSON.stringify(x.ench||null)===JSON.stringify(prev.ench||null)){
        x.qty+=b.qty;if(x.left!=null)x.left+=b.left||0;if(x.cap!=null)x.cap+=b.cap||0;c.ut=now();return true;}}
    return o.command.kind==='money'?moneyAdd(c,o.command.qty):place(c,o.command.bundle,o.command.type==='siteLeave');
  }
  /* b270 uses the existing durable party outbox, host receipts and refund
     transaction. A target request never reserves or spends PP. */
  function maintenanceViewValid270(rows,room){
    return Array.isArray(rows)&&rows.length<=250&&new Set(rows.map(x=>x?.id)).size===rows.length&&rows.every(x=>obj(x)&&validId(x.id)&&x.room===room&&validId(x.cast)&&validId(x.power)&&
      typeof x.name==='string'&&x.name.length<=80&&typeof x.source==='string'&&x.source.length<=80&&typeof x.caster==='boolean'&&typeof x.affected==='boolean'&&(x.caster||x.affected)&&x.host===false&&
      ['active','delivering'].includes(x.phase)&&nonnegative(x.rev)&&nonnegative(x.remain)&&positive(x.cost)&&positive(x.period)&&typeof x.canRequest==='boolean'&&['','pending','declined'].includes(x.request)&&
      (!x.caster||validId(x.sourceHero)&&typeof x.auto==='boolean'&&nonnegative(x.reserve))&&(!x.affected||validId(x.hero))&&(!x.clockId||validId(x.clockId)&&nonnegative(x.end)));
  }
  D.maintenancePartyContext270=function(c){
    if(!c||!c.res)return null;
    const host=npcRoom(c)||placeRoom(c);
    if(host){const rows=D.maintenanceHostView270?.(host,'master')||[];return {r:host,host:true,clock:host.party?.clock,rows:rows.filter(x=>x.sourceHero===c.id||x.targetHero===c.id)};}
    const r=heroRoom(c),l=r&&local(r,false);
    if(!r||Number(r.masterBuild)<270||!l?.view||!maintenanceViewValid270(l.view.maintenance270,r.roomId))return null;
    return {r,host:false,clock:l.view.clock,rows:l.view.maintenance270.filter(x=>x.sourceHero===c.id||x.hero===c.id),fresh:localReady(r,c)};
  };
  D.maintenanceNetworkTime270=function(c,row){if(!row.clockId)return row.remain+' рнд';const w=D.maintenancePartyContext270(c)?.clock;return w?.id===row.clockId?duration263(Math.max(0,row.end-moment263(w))):'Срок неизвестен';};
  D.maintenanceNetworkRows270=function(c){
    const x=D.maintenancePartyContext270(c);if(!x)return [];
    if(!x.host){const b=api()?.battleReactionView?.(x.r.code);if(b?.fresh&&maintenanceViewValid270(b.data?.maintenance270,x.r.roomId))return b.data.maintenance270.filter(z=>z.sourceHero===c.id||z.hero===c.id);}
    return x.rows||[];
  };
  A.maintenanceGMStop270=function(id,el){
    if(!canHost())return;
    const r=hostRoom(el.dataset.room),row=r&&D.maintenanceHostView270?.(r,'master').find(x=>x.id===id);
    if(!row)return;
    const res=hostCommand(r,MASTER,{type:'maintenance270',action:'stop',effect:id,expected:Number(el.dataset.rev),hero:row.sourceHero,id:uid()});
    if(res?.ok){campPublish220(r,MASTER);if(api()?.battleChanged)api().battleChanged();D.render(true);}
  };
  D.maintenanceNetworkAction270=function(c,id,action,options){
    const x=D.maintenancePartyContext270(c),row=x?.rows.find(e=>e.id===id);
    if(!row||row.phase!=='active')return false;
    const cmd={type:'maintenance270',effect:id,expected:row.rev,action,...(options||{})};
    if(x.host){
      const res=hostCommand(x.r,MASTER,{...cmd,hero:c.id,id:uid()});
      if(res){say(res.ok?'Поддержание: изменение сохранено':res.why,res.ok?'ok':'i');campPublish220(x.r,MASTER);if(api()?.battleChanged)api().battleChanged();D.render(true);}
      return !!res?.ok;
    }
    return queue(x.r,c,cmd);
  };
  D.maintenanceRegistrationPending270=function(c){const x=D.maintenancePartyContext270(c),l=x&&!x.host&&local(x.r,false);return !!l?.out?.some(o=>o.command.type==='maintenance270'&&o.command.action==='register'&&o.command.hero===c.id&&o.status==='pending');};
  D.maintenanceRegisterOwned270=function(c,record,kind,activation,beforePP,prior){
    if(!c||!record||D.setOn('noPP')||D.maintenanceLocal270?.(c))return null;
    const ctx=D.maintenancePartyContext270(c);
    // Legacy/mixed build keeps original self mechanic. A new-build offline
    // actor must not create an unregistered authority record.
    if(!ctx){if(c.campaign?.key&&Number(heroRoom(c)?.masterBuild)>=270||npcRoom(c)||placeRoom(c)){if(prior)D.S=prior;return false;}return null;}
    const r=ctx.r,cmd={type:'maintenance270',action:'register',id:uid(),effect:record.id,hero:c.id,recordKind:kind,power:record.trackedPower270||record.powerId,
      activation,remain:record.remain,...(kind==='smite'&&record.wpn?{smiteUid271:record.wpn}:{}),...(kind==='form'&&record.mid?{formMid272:record.mid}:{}),...(kind==='light272'?{lightRoll272:record.lightRoll272,...(record.lightOpposed272!==undefined?{lightOpposed272:record.lightOpposed272}:{})}:{}),...(record.manualVariant270?{variant:record.manualVariant270}:{}),ppBefore:beforePP,ppAfter:c.res.pp};
    if(ctx.host){
      const res=D.maintenanceRegisterHost270(r,'master',cmd);
      if(!res?.ok){if(prior)D.S=prior;return false;}
    }else{
      const l=local(r,false);
      if(!ctx.fresh||!l||l.out.length>=100||l.out.some(o=>o.command.type==='maintenance270'&&['register','extend'].includes(o.command.action)&&o.status==='pending')){if(prior)D.S=prior;return false;}
      record.maintenanceLink270={id:record.id,room:r.roomId,rev:0,pending:true};
      l.out.push({command:cmd,at:now(),status:'pending',cost:activation});
    }
    if(D.save()===false){if(prior)D.S=prior;return false;}
    if(ctx.host){campPublish220(r,MASTER);if(api()?.battleChanged)api().battleChanged();}
    else{if(api()?.heroChanged)api().heroChanged();D.partyTick(true);}
    return true;
  };
  function maintenancePrepare270(h,l,cmd){
    const rows=l.view?.maintenance270,row=arr(rows).find(x=>x.id===cmd.effect&&x.rev===cmd.expected&&x.phase==='active');
    if(!row||l.out.some(o=>o.command.type==='maintenance270'&&o.status==='pending'&&(o.command.effect===cmd.effect||cmd.action==='extend'&&['extend','register'].includes(o.command.action))))return false;
    const source=row.caster&&row.sourceHero===h.id,target=row.affected&&row.hero===h.id;
    if(cmd.action==='fieldContact272')return target&&row.power==='damageField'?0:false;
    if(cmd.action==='request')return target&&!source&&row.canRequest&&!row.request?0:false;
    if(!source)return false;
    if(cmd.action==='stop'||cmd.action==='decline'||cmd.action==='policy'||cmd.action==='autoSkip'||cmd.action==='concentrationStart')return 0;
    if(cmd.action!=='extend'||D.maintenanceNetworkPending270?.(h)||!positive(row.cost)||!Number.isSafeInteger(h.res.pp)||h.res.pp<row.cost||cmd.auto===true&&(!row.auto||h.res.pp-row.cost<row.reserve))return false;
    cmd.cost=row.cost;cmd.ppBefore=h.res.pp;cmd.ppAfter=h.res.pp-row.cost;
    h.res.pp=cmd.ppAfter;h.ut=now();return row.cost;
  }
  function maintenanceSyncView270(r,h,l,v,notices){
    if(!h||!maintenanceViewValid270(v.maintenance270,r.roomId))return false;
    const prev=arr(l.view?.maintenance270),targetRows=v.maintenance270.filter(x=>x.affected&&x.hero===h.id);
    let changed=false;
    // Private complete host projection. No client-side extension or duration
    // decrement; target effect bonuses stay in existing records.
    const keep=e=>{
      if(e.maintenanceLink270?.room!==r.roomId)return true;
      const row=targetRows.find(x=>x.id===e.maintenanceLink270.id);
      if(!row){if(e.maintenanceLink270.pending&&l.out.some(o=>o.command.type==='maintenance270'&&o.command.action==='register'&&o.command.effect===e.id))return true;changed=true;if(e.isTransform)D.formRestoreWeapons(h,e);return false;}
      if(row.rev>=e.maintenanceLink270.rev){if(e.maintenanceLink270.rev!==row.rev)changed=true;D.maintenanceProjectRecord270?.(e,row);}
      return true;
    };
    h.res.effects=arr(h.res.effects).filter(keep);
    h.summoned=arr(h.summoned).filter(keep);
    for(const row of v.maintenance270){
      const old=prev.find(x=>x.id===row.id);
      if(row.caster&&row.sourceHero===h.id&&row.request==='pending'&&old?.request!=='pending')notices.push('Запрос поддержки: '+row.name);
      if(row.affected&&old?.request==='pending'&&row.request==='declined')notices.push('Запрос поддержки отклонён');
      if(row.affected&&old?.request==='pending'&&!row.request&&(row.remain>old.remain||row.end>old.end))notices.push('Продление подтверждено: '+row.name);
      if(old&&old.remain>1&&row.remain===1)notices.push('Последний раунд: '+row.name);
    }
    for(const old of prev)if(!v.maintenance270.some(x=>x.id===old.id))notices.push(old.request==='pending'?'Сила завершилась; запрос продления отменён':'Сила завершилась: '+old.name);
    if(changed)h.ut=now();
    return changed;
  }
  D.maintenanceBattleGuest270=function(r,data){
    if(!Number.isSafeInteger(data?.maintenanceRevision270)||!maintenanceViewValid270(data.maintenance270,r.roomId))return false;
    const h=cForLoad(r),l=local(r,false);
    if(!h||!l||data.maintenanceRevision270<(l.view?.rev||0)||data.maintenanceRevision270<(l.maintenanceBattleRev270||0))return false;
    let changed=false,notices=[];
    const ok=write(()=>{changed=maintenanceSyncView270(r,h,l,{maintenance270:data.maintenance270},notices);l.maintenanceBattleRev270=data.maintenanceRevision270;return true;},false);
    if(ok){if(changed&&api()?.heroChanged)api().heroChanged();D.partyTick(true);}
    return !!ok;
  };
  function maintenanceAuto270(h,l,notices){
    if(!h||!Array.isArray(l.view?.maintenance270)||l.out.length>=100)return false;
    const rows=l.view.maintenance270.filter(x=>x.caster&&x.sourceHero===h.id&&x.phase==='active'&&x.auto&&(x.clockId?l.view.clock?.id===x.clockId&&(positive(x.offerThrough)&&x.end<=x.offerThrough||x.end-moment263(l.view.clock)>0&&x.end-moment263(l.view.clock)<=6):x.remain===1)).sort((a,b)=>a.id.localeCompare(b.id));
    const seen=l.maintenanceAutoSeen270||(l.maintenanceAutoSeen270={});let changed=false;
    for(const row of rows){if(seen[row.id]===row.rev||l.out.length>=100)continue;
      if(l.out.some(o=>o.command.type==='maintenance270'&&o.status==='pending'&&(o.command.effect===row.id||['extend','register'].includes(o.command.action))))break;
      seen[row.id]=row.rev;
      const cmd={type:'maintenance270',effect:row.id,expected:row.rev,action:'extend',auto:true,id:uid(),hero:h.id},cost=maintenancePrepare270(h,l,cmd);
      if(cost!==false){l.out.push({command:cmd,at:now(),status:'pending',cost});changed=true;break;}
      if(notices)notices.push('Автоподдержание пропущено: '+row.name+' · проверьте ОС, резерв и концентрацию');
      if(row.offerThrough){l.out.push({command:{type:'maintenance270',effect:row.id,expected:row.rev,action:'autoSkip',through:row.offerThrough,id:uid(),hero:h.id},at:now(),status:'pending',cost:0});changed=true;break;}
    }
    const ids=new Set(l.view.maintenance270.map(x=>x.id));Object.keys(seen).forEach(id=>{if(!ids.has(id))delete seen[id];});
    return changed;
  }
  function localReady(r,c){var st=local(r,false),v=st&&st.view,a=api();return connected(r)&&v&&now()-(st.seenAt||0)<65000&&v.members.some(function(m){return m.did===a.selfDid()&&m.hero===c.id;});}
  function cachedFits(r,v,st,bs){if(!v||!st)return false;var u=cp(st.used);if(u.count==null)u.count=st.items.length;
    for(var i=0;i<bs.length;i++){var b=bs[i],sz=sizeOf(rootDef(b));if(!fitUsed(r,st,b,u,v.expanded))return false;u[sz]+=b.root.qty;u.kg+=weight(r,b);u.count++;}return true;
  }
  function queue(r,c,cmd){
    if(window.SW_CLOUD_RUNTIME){if(!window.SW_CLOUD_RUNTIME.canonicalWrite()||!api()?.allowQueue?.(r,c,cmd))return false;cmd=api().normalizePlayer(cmd);if(!cmd)return false;}
    if(!localReady(r,c)){say('Нет актуального снимка или герой ещё не подтверждён мастером','err');return false;}
    if((blockedPlace243.has(cmd.type)||cmd.type==='withdraw'&&chest(local(r,false)?.view||{},cmd.storage)?.kind==='site')&&blockPC243(c))return false;
    var why='Операция не сохранена: перепроверьте количество и место';
    var done=write(function(){var h=localHero(c.id,r),l=local(r,true);if(!h||l.out.length>=100)return false;
      cmd=Object.assign({},cmd,{id:uid(),hero:h.id});var cost,restore;
      if(cmd.type==='checkTry285'){
        var a=arr(l.view.checks285).find(z=>z.site===cmd.site)?.actions.find(a=>a.id===cmd.action);
        if(Number(r.masterBuild)<285||cmd.expected!==l.view.rev||!a||a.state==='pending'||l.out.some(o=>o.command.type==='checkTry285'&&o.status==='pending'))return false;
        cost=a.cost;cmd.cost=cost;
        if(cost){if(!positive(h.res.ben)||h.res.ben>1000){why='Нет фишек';return false;}cmd.benBefore=h.res.ben;cmd.benAfter=--h.res.ben;h.ut=now();}
      }
      if(cmd.type==='maintenance270'){cost=maintenancePrepare270(h,l,cmd);if(cost===false){why='Нет полномочий, ОС или актуального срока';return false;}}
      if(cmd.type==='campLeaveBatch243'){if(cmd.expected!==l.view.rev||!Array.isArray(cmd.rows)||cmd.rows.length>30||!cmd.rows.length)return false;
        for(var row of cmd.rows){if(row.type==='siteLeave'){if(!D.canLeaveAsset(h,row.item))return false;var ext=extract(h,row.item,row.qty,false,true);if(!ext.bundle)return false;row.bundle=ext.bundle;row.kind='item';}}
        if(byteSize(cmd)>60000)return false;
      }
      if(cmd.type==='restPurchase'){var w=l.view.clock,loc=siteRecord(l.view,present(l.view,api().selfDid(),h.id)),price=purchasePrice(loc,cmd.kind);if(Number(r.masterBuild)<213||repairable(h)||!clockValid(w)||!positive(cmd.qty)||cmd.qty>100||price===null||cmd.expected!==l.view.rev||cmd.site!==loc.id)return false;cost=price*cmd.qty;cmd.cost=cost;cmd.clockId=w.id;if(!moneyAdd(h,-cost))return false;}
      if(cmd.type==='purchaseVehicle'){
        if(Number(r.masterBuild)<194||!h.locked||h.quillMode)return false;
        var v=vehicleSpec(cmd);if(!v){why='Некорректные параметры транспорта';return false;}cmd.kind='vehicle';cmd.qty=1;cost=v.pay==='personal'?v.price:0;if(!moneyAdd(h,-cost)){why='Недостаточно личных средств';return false;}
      }
      if(cmd.type==='siteLeave'){
        if(Number(r.masterBuild)<208||cmd.expected!==l.view.rev)return false;
        var rr=D.netGearRows(h).find(function(x){return x.g.uid===cmd.item;});if(!rr)return false;
        var amount=cmd.qty==null?rr.g.qty:Number(cmd.qty);if(amount!==rr.g.qty&&Number(r.masterBuild)<218)return false;var x=extract(h,cmd.item,amount,false,true);if(!x.bundle){why=x.why;return false;}cmd.bundle=x.bundle;cmd.kind='item';cmd.qty=x.bundle.root.qty;
      }
      if(cmd.type==='loanStore'){
        if(Number(r.masterBuild)<193)return false;
        var x=extract(h,cmd.item,1,false,true);if(!x.bundle||!storageLimit(r,x.bundle,cmd.kg)){why=x.why||'Неподходящий контейнер или вместимость';return false;}if(Number(r.masterBuild)<207&&hasInstanceEdits(x.bundle)){why='Для изменённого экземпляра требуется b207 у мастера';return false;}cmd.bundle=x.bundle;cmd.kind='item';cmd.qty=1;
      }
      if(cmd.type==='purchaseStore'){
        if(Number(r.masterBuild)<193||!h.locked||h.quillMode)return false;
        var it=D.gd(cmd.item);cmd.bundle=makeBundle(cmd.item,1);if(!it||!cmd.bundle||!storageLimit(r,cmd.bundle,cmd.kg))return false;
        cmd.kind='item';cmd.qty=1;cost=cmd.pay==='treasury'||cmd.free?0:Number(it.p||0);if(!Number.isFinite(cost)||cost<0||cmd.pay==='treasury'&&l.view.mode!=='free'&&l.view.steward!==api().selfDid()||!moneyAdd(h,-cost)){why='Недостаточно средств или прав';return false;}
      }
      if(cmd.type==='purchase'){
        var it=D.gd(cmd.item);if(Number(r.masterBuild)<192||!h.locked||h.quillMode||!it){why='Покупка в сундук недоступна';return false;}
        cost=cmd.free?0:Number(it.p||0)*cmd.qty;cmd.bundles=purchaseBundles(cmd.item,cmd.qty,cmd.free);var sv=l.view&&l.view.storages.find(function(z){return z.id===(cmd.storage||'chest');});
        if(!purchaseValid(cmd)||!cachedFits(r,l.view,sv,cmd.bundles)){why='Покупка не помещается в сундук или слишком велика';return false;}
        if(!Number.isFinite(cost)||cost<0||!moneyAdd(h,-cost)){why='Недостаточно личных средств';return false;}
      }
      if(cmd.type==='deposit'){
        if(cmd.kind==='money'){if(!positive(cmd.qty)||!moneyAdd(h,-cmd.qty))return false;}
        else{var x=extract(h,cmd.item,cmd.qty,cmd.split===true);if(!x.bundle){why=x.why;return false;}if(Number(r.masterBuild)<207&&hasInstanceEdits(x.bundle)){why='Для изменённого экземпляра требуется b207 у мастера';return false;}cmd.bundle=x.bundle;if(cmd.split){var old=D.netGearRows(h).find(function(z){return z.g.uid===cmd.item;});if(old)restore=cp(old.g);}var st=l.view&&l.view.storages.find(function(z){return z.id===(cmd.storage||'chest');}),sz=sizeOf(rootDef(x.bundle));if(!cachedFits(r,l.view,st,[x.bundle])){why='В сундуке нет свободного места';return false;}}
      }
      var row={command:cmd,at:now(),status:'pending',cost:cost,restore:restore};
      if(window.SW_CLOUD_RUNTIME){row.cloudOp=api().makeOperation(l,cmd,row.at);row.cloudPhase='new';}
      l.out.push(row);return true;
    });
    if(!done){say(why,'err');return false;}
    if(api()&&api().heroChanged)api().heroChanged();D.partyTick(true);repaint();return true;
  }
  function validView(v,did){return obj(v)&&lootViewValid287(v.loot287,did)&&checkViewValid285(v.checks285)&&(!v.search282||Array.isArray(v.search282)&&v.search282.length<=300&&v.search282.every(a=>obj(a)&&validId(a.site)&&['pending','success','failed'].includes(a.status)))&&(!v.wrecks240||Array.isArray(v.wrecks240)&&v.wrecks240.length<=30&&v.wrecks240.every(w=>obj(w)&&validId(w.id)&&typeof w.name==='string'&&validId(w.site)&&typeof w.permanent==='boolean'&&Array.isArray(w.people)&&w.people.length<=300&&w.people.every(a=>validId(a.did)&&validId(a.hero)&&typeof a.name==='string')&&wreckSourceValid240(w.items)))&&(!v.scene||sceneValid(v.scene))&&(!v.sceneException||sceneExceptionValid(v.sceneException)&&v.sceneException.did===did)&&restViewValid(v,did)&&v.type==='view'&&v.me===did&&(!v.clock||clockValid(v.clock))&&nonnegative(v.rev)&&nonnegative(v.money)&&Array.isArray(v.members)&&v.members.length<=300&&Array.isArray(v.storages)&&v.storages.length<=30&&v.storages.every(function(s){return obj(s)&&validId(s.id)&&obj(s.caps)&&obj(s.used)&&(!s.vehicle||obj(s.vehicle)&&s.vehicle.id===s.id&&typeof s.vehicle.name==='string'&&nonnegative(s.vehicle.rev)&&nonnegative(s.vehicle.speed)&&nonnegative(s.vehicle.wounds)&&Array.isArray(s.vehicle.crits)&&s.vehicle.crits.every(function(c){return typeof c==='string';}))&&Array.isArray(s.items)&&s.items.every(function(e){return obj(e)&&validId(e.id)&&validBundle(e.bundle);});})&&Array.isArray(v.holds)&&v.holds.every(function(h){return obj(h)&&validId(h.id)&&h.did===did&&validId(h.hero)&&positive(h.qty)&&(h.kind==='money'||['item','container'].includes(h.kind)&&validBundle(h.bundle)||['shop','campCollect'].includes(h.kind)&&Array.isArray(h.bundles)&&h.bundles.length<=100&&h.bundles.every(validBundle)||h.kind==='garage'&&(['add','edit','delete'].includes(h.action)||h.action==='wreckDestroy240'&&validId(h.wreck)&&validId(h.vehicle)&&typeof h.expected==='string'&&typeof h.salvageStamp==='string'&&remoteCargoPlanValid238(h.plan)||h.action==='campCargo238'&&validId(h.site)&&validId(h.vehicle)&&typeof h.expected==='string'&&h.expected.length<=40&&typeof h.destroyVehicle==='boolean'&&remoteCargoPlanValid238(h.plan)));})&&['receipts','requests','reserved','log'].every(function(k){return Array.isArray(v[k]);})&&['free','steward'].includes(v.mode);}
  var viewSaveError=Object.create(null);
  D.partyGuestMessage=function(r,v,cloudMeta){
    if(window.SW_CLOUD_RUNTIME&&(!window.SW_CLOUD_RUNTIME.canonicalWrite()||!api()?.allowView?.(r,v,cloudMeta)))return false;
    var a=api();if(!a||!connected(r)||!validView(v,a.selfDid())||v.lightAreas272!==undefined&&!validLightAreas272(v.lightAreas272)||v.maintenance270!==undefined&&!maintenanceViewValid270(v.maintenance270,r.roomId))return;
    var old=local(r,false),past=old&&old.view;
    if(past&&past.rev>v.rev)return;
    var notices=[],pendingNotices=[],personal=false;
    var ok=write(function(){var l=local(r,true),prev=l.view;
      // Receive receipts even on a repeated revision (may cover a different command).
      arr(v.receipts).forEach(function(rc){var o=l.out.find(function(x){return x.command.id===rc.id&&x.status==='pending';});if(!o||!obj(rc.result)||typeof rc.result.ok!=='boolean')return;
        if(o.command.type==='checkTry285'){
          if(rc.result.ok){l.out.splice(l.out.indexOf(o),1);notices.push('Проверка ожидает ведущего');}
          else if(refund(r,o)){l.out.splice(l.out.indexOf(o),1);personal=personal||o.cost===1;notices.push('Проверка не началась; '+(o.cost?'фишка возвращена':'попробуйте снова'));}
          else{o.status='refund';o.why=rc.result.why;notices.push('Фишка сохранена к возврату');}
          return;
        }
        if(o.command.type==='maintenance270'&&o.command.action==='register'){
          const h=localHero(o.command.hero,r);
          if(!rc.result.ok){
            if(h){D.maintenanceRemove270?.(h,new Set([o.command.effect]));h.ut=now();personal=true;}
            // A rejected registration is technical (not a GM veto of a paid
            // successful targeted cast). Return its reserved activation PP.
            if(refund(r,o)){l.out.splice(l.out.indexOf(o),1);notices.push('Сила не зарегистрирована; технический расход ОС возвращён.');}
            else{o.status='refund';o.why=rc.result.why;notices.push('Сила не зарегистрирована; ОС сохранены к возврату.');}
            return;
          }
          notices.push('Сила зарегистрирована');l.out.splice(l.out.indexOf(o),1);return;
        }
        if(o.command.type==='maintenance270'&&o.command.action==='extend'&&!rc.result.ok){
          if(refund(r,o)){l.out.splice(l.out.indexOf(o),1);personal=true;notices.push('Продление отклонено; резерв ОС возвращён');}
          else{o.status='refund';o.why=rc.result.why;notices.push('Продление отклонено; ОС сохранены к возврату');}
          return;
        }
        if(['deposit','purchase','loanStore','purchaseStore','purchaseVehicle','siteLeave','restPurchase','campLeaveBatch243'].includes(o.command.type)&&!rc.result.ok){if(refund(r,o)){l.out.splice(l.out.indexOf(o),1);personal=true;notices.push((['purchase','purchaseStore','purchaseVehicle','restPurchase'].includes(o.command.type)?'Покупка отклонена, деньги возвращены: ':'Внесение отклонено, имущество возвращено: ')+rc.result.why);}else{o.status='refund';o.why=rc.result.why;notices.push(['purchase','purchaseStore','purchaseVehicle','restPurchase'].includes(o.command.type)?'Покупка отклонена; деньги сохранены к возврату.':'Внесение отклонено; имущество сохранено к возврату. Освободите место.');}}
        else{l.out.splice(l.out.indexOf(o),1);var t=o.command.type,res=rc.result;
          if(t==='deliveryAck')return;
          if(t==='maintenance270'){notices.push(res.ok?'Поддержание: изменение подтверждено':res.why||'Запрос отклонён');return;}
          if(!res.ok||res.status==='rejected')notices.push(res.why||'Операция отклонена');
          else if(t==='campLeaveBatch243')notices.push('Все позиции пакета оставлены');
          else if(t==='campClose')notices.push('Лагерь собран');
          else if(t==='campStockMove218'||t==='campStoreMove221')notices.push('Общее имущество перемещено');
          else if(t==='sceneJoinOrder')notices.push('Герой добавлен в порядок хода без автоматической карты');
          else if(t==='restPurchase'){var h=localHero(o.command.hero,r);if(h){restLog(h,v.clock,(o.command.kind==='food'?'Питание':'Ночлег')+' оплачено · '+o.cost,o.command.id);personal=true;}notices.push('Оплата услуги подтверждена');}
          else if(t==='purchaseVehicle')notices.push(res.status==='pending'?'Запрос транспорта отправлен':'Транспорт группы приобретён');
          else if(t==='purchaseStore'||t==='loanStore')notices.push('Контейнер добавлен в общее имущество');
          else if(t==='returnStore'&&res.status==='pending')notices.push('Запрос возврата отправлен');
          else if(t==='purchase')notices.push('Куплено в сундук: '+itemName(o.command.bundles[0])+' ×'+o.command.qty);
          else if(t==='deposit')notices.push('Внесено: '+(o.command.kind==='money'?D.mn(o.command.qty):itemName(o.command.bundle)+' ×'+o.command.qty));
          else if(t==='withdraw'&&res.status==='pending')notices.push('Запрос отправлен распорядителю');
          else if(t==='grant'&&o.command.to!==v.me||t==='approve'&&!v.requests.some(function(q){return q.id===o.command.request&&q.did===v.me;})||t==='reject')notices.push(t==='reject'?'Запрос отклонён':'Выдача подтверждена');
          // Immediate withdrawal is announced only on durable local receipt.
        }
      });
      v.holds.forEach(function(h){var d=l.delivery.find(function(x){return x.id===h.id;});if(!d){var c=localHero(h.hero,r),received=receiveDelivery(c,r,h,v);d={id:h.id,hero:h.hero,received:received,at:now()};l.delivery.push(d);personal=personal||received;notices.push(h.action==='wreckDestroy240'?(received?'Транспорт уничтожен по решению мастера; остатки переданы':'Транспорт не изменён: состав или права изменились'):h.action==='campCargo238'?(received?'Мастер обработал оставленный личный груз':'Личный груз не изменён: состав, место или права изменились'):received?'Получено: '+deliveryName(h):h.loot287?'Доля не получена; сохранена в распределении для повторной выдачи.':['shop','garage'].includes(h.kind)?'Не удалось получить: недостаточно места, средств, прав или персонаж недоступен.':'Нет места или персонаж недоступен. Имущество остаётся в сундуке.');}
        var ackId='ack-'+h.id;if(!l.out.some(function(o){return o.command.id===ackId;})){var row={command:{type:'deliveryAck',id:ackId,hero:d.hero,hold:h.id,received:d.received},at:now(),status:'pending'};if(window.SW_CLOUD_RUNTIME){row.cloudOp=api().makeOperation(l,row.command,row.at,cloudMeta.revision);row.cloudPhase='new';}l.out.push(row);}
      });
      // Notify steward of new pending requests and requesters of decisions.
      if(prev){v.requests.forEach(function(q){var last=prev.requests.find(function(x){return x.id===q.id;});if(q.status==='pending'&&(!last||last.status!=='pending'||prev.steward!==v.me||prev.mode!=='steward')&&v.steward===v.me&&v.mode==='steward'&&!q.masterOnly&&!q.masterPrivate)pendingNotices.push(q);if(last&&last.status!==q.status&&q.did===v.me&&q.kind==='vehicle'&&q.status==='applied')notices.push('Транспорт подтверждён: '+q.name);if(last&&last.status!==q.status&&q.did===v.me&&q.status==='rejected'&&!(q.delivery&&l.delivery.some(function(d){return d.id===q.delivery&&!d.received;})))notices.push('Запрос отклонён: '+(q.why||q.name));});}
      else if(v.steward===v.me&&v.mode==='steward')v.requests.filter(function(q){return q.status==='pending'&&!q.masterOnly&&!q.masterPrivate;}).forEach(function(q){pendingNotices.push(q);});
      var hc=cForLoad(r);if(hc&&v.clock&&Number(r.masterBuild)>=210){var sync=clockApplyHero(hc,v.clock,v.restRules,{scene:v.scene,rules:v.sceneRules,exception:v.sceneException});if(Number(r.masterBuild)>=214&&D.sceneRoundContext){var rc=D.sceneRoundContext(hc);if(rc&&rc.active&&waterRound(hc,rc.epoch,rc.round,{scene:v.scene,rules:v.sceneRules,exception:v.sceneException},false)){personal=true;notices.push('Погружение: ожидает проверка Выносливости');}}if(Number(r.masterBuild)>=213){arr(v.restBindings).forEach(function(b){if(b.did!==v.me||b.hero!==hc.id||b.status!=='accepted'||b.clockId!==v.clock.id||!nonnegative(b.at)||b.at>v.clock.elapsed)return;var ss=restState(hc);if(ss.receipts.includes(b.id))return;var row=wounds(hc,null).rows.find(function(z){return z.id===b.wound;});if(!row||woundAge(row,v.clock)!==null)return;row.at=b.at;row.clockId=b.clockId;ss.receipts.push(b.id);restLog(hc,v.clock,'Мастер подтвердил возраст старой раны',b.id);personal=true;notices.push('Возраст старой раны подтверждён мастером');});if(prev){arr(v.restShares).forEach(function(q){var last=arr(prev.restShares).find(function(z){return z.id===q.id;});if(!last&&q.to===v.me&&q.status==='pending')notices.push('Новый запрос поделиться припасами');if(last&&last.status!==q.status&&q.from===v.me)notices.push(q.status==='accepted'?'Участник согласился поделиться':'Участник отказался делиться');});}}if(sync.changed)personal=true;if(sync.notice)notices.push(sync.notice);}
      if(prev&&cForLoad(r)&&carriedShared(r,prev,v.me,cForLoad(r).id)!==carriedShared(r,v,v.me,cForLoad(r).id))personal=true;
      if(hc&&v.maintenance270!==undefined&&v.rev>=(l.maintenanceBattleRev270||0))personal=maintenanceSyncView270(r,hc,l,v,notices)||personal;
      l.view=cp(v);l.seenAt=now();if(window.SW_CLOUD_RUNTIME){l.cloudRevision=cloudMeta.revision;l.cloudPartyBase=cloudMeta.partyBase;if(cloudMeta.terminal)l.cloudLastResult=cp(cloudMeta.terminal);}
      if(hc&&v.maintenance270!==undefined&&v.rev>=(l.maintenanceBattleRev270||0))personal=maintenanceAuto270(hc,l,notices)||personal;return true;
    },false);
    if(!ok){if(!viewSaveError[key(r)])say('Не удалось сохранить снимок имущества; повторим при связи','err');viewSaveError[key(r)]=true;return;}delete viewSaveError[key(r)];
    if(personal&&D.netCommandBarrier)D.netCommandBarrier();if(personal&&a.heroChanged)a.heroChanged();notices.forEach(function(n){say(n);});pendingNotices.forEach(function(q){if(D.requestToastOnce)notifyPartyRequest(r,q,false);else say('Новый запрос имущества: '+q.name);});var shown=D.ui.partyShownReady,cur=D.cur(),ready=!!cur&&(D.ui.tab==='camp'?!!campContext(cur)?.ready:!!(localReady(r,cur)&&(D.ui.tab!=='shop'||Number(r.masterBuild)>=192))),readyChanged=shown&&cur&&shown.hero===cur.id&&shown.key===key(r)&&shown.ready!==ready;if(!past||past.rev!==v.rev||past.logOffset!==v.logOffset||past.expanded!==v.expanded||JSON.stringify(past.members)!==JSON.stringify(v.members)||personal||notices.length||readyChanged)repaint();if(prevSceneChanged(past,v)&&D.ui.v==='editor'&&D.ui.tab==='cmb'&&D.cur())D.render(true);if(prevSceneChanged(past,v)&&D.ui.v==='gm')D.render(true);if(personal||notices.length)D.partyTick(true);const hc=cForLoad(r),req=hc&&arr(v.maintenance270).find(x=>x.caster&&x.sourceHero===hc.id&&x.request==='pending'&&!arr(past?.maintenance270).some(y=>y.id===x.id&&y.request==='pending'));if(req)D.maintenanceRequestPrompt270?.(hc,req);clockRefreshOverlay215(r);var freshLoot=arr(v.loot287).find(d=>d.phase==='draft'&&!arr(past?.loot287).some(o=>o.id===d.id));lootLiveRefresh287();if(freshLoot&&D.cur()?.id===cForLoad(r)?.id)A.lootOpen287(freshLoot.id,{dataset:{master:'0'}});
  };
  var sentAt=0,pollAt=0,inflight=false,lastSid=-1,garageSentAt=0,garageSentSig='';
  D.partyTick=function(force){
    if(window.SW_CLOUD_RUNTIME)return; // explicit bounded runtime sync, no legacy polling
    var a=api();if(!a||!a.state||a.state.role!=='guest'||!a.partySend||!a.campaigns)return;
    var r=a.campaigns().find(function(x){return x.code===a.state.code&&x.masterDid===a.state.masterDid;});if(!connected(r))return;
    if(lastSid!==a.state.sid){lastSid=a.state.sid;sentAt=pollAt=garageSentAt=0;garageSentSig='';inflight=false;}
    if(inflight)return;var l=local(r,false),pending=l?l.out.filter(function(o){return o.status==='pending';}):[],n=now(),data;
    if(pending.length&&(force||n-sentAt>=8000)){
      let command=pending[0].command;
      if(command.type==='checkTry285'&&command.cost===1||command.type==='maintenance270'&&['extend','register'].includes(command.action)){
        const proof=a.maintenanceDebitProof270?.();if(!proof)return;
        command={...command,heroRev:proof.rev};
      }
      sentAt=n;data={type:'cmd',command};
    }
    else if(force||n-pollAt>=15000){pollAt=n;data={type:'get',ids:pending.map(function(o){return o.command.id;}).slice(0,100),offset:l&&l.offset||0};if(Number(r.masterBuild)>=210&&l&&l.view&&l.view.clock){var hc=D.campaignHero(r);if(hc)data.clockEffects=clockReport(hc,l.view.clock);}if(Number(r.masterBuild)>=195&&(!r.rights||r.rights.gear!==false)){var h=D.campaignHero(r),g=h&&garageSnapshot(h);if(g){var sig=JSON.stringify([g.hero,g.partial,g.rows]);if(sig!==garageSentSig||n-garageSentAt>=60000){data.garage=g;garageSentSig=sig;garageSentAt=n;}}}}
    if(!data)return;inflight=true;var sid=a.state.sid;Promise.resolve(a.partySend(r.masterDid,data)).catch(function(){return false;}).then(function(ok){if(lastSid===sid){inflight=false;if(!ok&&data.garage)garageSentAt=0;}});
  };
  function recover(r,id){var ok=write(function(){var l=local(r,false),o=l&&l.out.find(function(x){return x.command.id===id&&x.status==='refund';});if(!o||!refund(r,o))return false;l.out.splice(l.out.indexOf(o),1);return true;});say(ok?'Имущество возвращено':'Нет места для возврата',ok?'ok':'err');if(ok&&api()&&api().heroChanged)api().heroChanged();repaint();}
  // Actual runtime entry points for the only approved operation. Ownership and
  // permitted phase are additionally checked by the cloud transaction gate.
  if(window.SW_CLOUD_RUNTIME)D.partyRuntime=Object.freeze({
    local:function(r){return local(r,false);},
    localEnsure:function(r){return local(r,true);},
    seedProperty:function(r,apply,options){if(!window.SW_CLOUD_RUNTIME.canonicalWrite()||typeof apply!=='function')return false;var members=r.players,holder={did:members[0].did,hero:members[0].heroId},cart=D.VEH.find(v=>v.load>0&&v.load<500)||D.VEH.find(v=>v.load>0);var ok=!!(cart&&apply({id:'demo-seed-container',type:'addStore',bundle:makeBundle('gravPack',1),kg:150,pay:'free',responsible243:holder})?.ok&&apply({id:'demo-seed-vehicle',type:'addVehicle',vid:cart.id,name:'Тестовая повозка',price:0,pay:'free',responsible243:holder})?.ok&&apply({id:'demo-seed-settings',type:'settings',mode:options.access,steward:'',kg:20,caps:{xs:null,s:null,m:6,l:2,xl:0}})?.ok);if(!ok)return false;if(options.stock){var st=r.party.storages.find(s=>s.vehicle),b=makeBundle('dagger',1);b.root.ov={note:'Синтетический груз'};if(!st||!apply({id:'demo-seed-stock',type:'add',kind:'item',qty:1,storage:st.id,bundle:b})?.ok)return false;if(options.request){var entry=st.items[0];return !!(entry&&apply({id:'demo-seed-request',type:'withdraw',kind:'item',qty:1,storage:st.id,item:entry.id,hero:holder.hero},holder.did)?.ok);}}return true;},
    view:function(r,did,ids){return view(r,did,ids||[],0);},
    validView:validView,
    hostCommand:function(r,did,cmd){return hostCommand(r,did,cmd);},
    boardHtml:function(r,c,host,confirmedMoney,confirmedView){
      var v=host?(confirmedView||view(r,MASTER,[],0)):local(r,false)?.view;
      if(!v)return '<p class="sub">Нет подтверждённого снимка казны.</p>';
      if(host&&Number.isSafeInteger(confirmedMoney)){v=cp(v);v.money=confirmedMoney;}
      return board(v,c,r,host,false);
    }
  });
  D.partyTest.local=local;D.partyTest.queue=queue;D.partyTest.refund=refund;D.partyTest.validView=validView;
  function btn(a,label,id,extra,disabled){return '<button type="button" class="btn bo sm" data-a="'+a+'" data-id="'+esc(id||'')+'" '+(extra||'')+(disabled?' disabled':'')+'>'+esc(label)+'</button>';}
  function inp(id,n,min,max){return '<input type="number" id="'+esc(id)+'" value="'+esc(String(n))+'" min="'+(min==null?0:min)+'"'+(max==null?'':' max="'+max+'"')+' step="1" style="width:108px;max-width:100%;min-width:0">';}
  function val(id){var el=document.getElementById(id);return el?el.value:'';}
  function qty(id){var n=Number(val(id));return positive(n)?n:0;}
  function options(list,id,selected){return '<select id="'+esc(id)+'" style="max-width:100%;min-width:0">'+list.map(function(o){return '<option value="'+esc(o[0])+'"'+(o[0]===selected?' selected':'')+'>'+esc(o[1])+'</option>';}).join('')+'</select>';}
  function fmtNum(n){return Math.round(n*100)/100;}
  function storageSummary(v,st){if(st.kind==='container')return 'Ячейки: '+st.used.count+' / '+(st.slots||'∞')+(!v.expanded?' · '+fmtNum(st.used.kg)+' / '+(st.kg==null?'∞':st.kg)+' кг':'');return v.expanded&&st.kind!=='vehicle'?SIZES.map(function(sz){return esc(D.sizeName(sz))+': '+fmtNum(st.used[sz])+' / '+(st.caps[sz]==null?'∞':st.caps[sz]);}).join(' · '):'Вес: '+fmtNum(st.used.kg)+' / '+(st.kg==null?'∞':st.kg)+' кг';}
  function nameOfMember(v,id){var x=arr(v.members).find(function(m){return m.did===id;});return x?x.name:'Участник';}
  function actionExtra(kind,storage,other){return 'data-kind="'+kind+'" data-storage="'+esc(storage||'chest')+'"'+(other?' data-to="'+esc(other)+'"':'');}
  function statusLabel(q){return ({pending:'Ожидает решения',delivery:'Зарезервировано; ждёт получения',applied:'Получено',rejected:'Отклонено'})[q.status]||q.status;}
  function ownerChoices243(r){return '<label class="fld">Ответственный за общее имущество'+options([['later','Участники решат позже — до назначения недоступно']].concat(campAudience220(r).map(a=>[JSON.stringify([a.did,a.hero]),a.name])),'party-owner243','later')+'</label>'; }
  function readOwner243(){var v=val('party-owner243');if(!v||v==='later')return null;try{var a=JSON.parse(v);return {did:a[0],hero:a[1]};}catch(e){return null;}}
  function holder243(r,cmd){return cmd.responsible243&&campAudience220(r).find(a=>a.did===cmd.responsible243.did&&a.hero===cmd.responsible243.hero);}
  function openStoreCompose(x,id,loan,free,q){
    var it=D.gd(id),g=loan&&x.row&&x.row.g,defaults=x.host||x.npc?{containerKg:defaultStoreKg(x.r,party(x.r),'carrier'),gravKg:defaultStoreKg(x.r,party(x.r),'grav')}:local(x.r,false)?.view?.defaults||{containerKg:20,gravKg:150},kg=D.isGrav(it)?defaults.gravKg:defaults.containerKg;if(!it||q!==1||!(it.c==='carrier'||it.isContainer||it.quiverOnly&&it.c!=='ammo'||g&&g.isContainer)){say('Выберите один подходящий контейнер','err');return false;}

    D.ui.partyCompose={ctx:x,cmd:{type:loan?'loanStore':x.host?'addStore':'purchaseStore',item:loan||id,free:!!free,kind:'item',qty:1},loan:loan,def:id,kg:kg};
    var html=D.mh(loan?'Передать в общее пользование':'Новое хранилище', '<p>'+esc(it.n)+'</p>'+(x.host?'<label class="fld">Вместимость в базовых правилах, кг<input id="party-store-kg" type="number" min="0" step="0.1" value="'+kg+'"></label>':'<p class="sub">Базовый лимит кампании: '+kg+' кг (мастер может изменить).</p>')+(loan?'<p class="sub">Контейнер и содержимое уйдут из личного инвентаря. Сохраняется собственность; возврат только после согласования.</p><label><input id="party-hidden" type="checkbox">Скрытно</label>':x.host?'<label class="fld">Оплата'+options([['free','Бесплатно'],['treasury','Общая казна']],'party-store-pay','free')+'</label>': '<label class="fld">Оплата'+options(free?[['free','Бесплатно']]:[['personal','Личные деньги'],['treasury','Общая казна']],'party-store-pay',free?'free':'personal')+'</label>'),btn('partyStoreComposeDo','Подтвердить','')+btn('partyComposeBack','Отмена',''));
    if(x.host){D.partyHostModal(html,true);document.querySelector('#md .mb')?.insertAdjacentHTML('beforeend',ownerChoices243(x.r));}else D.modal(html);
    return false;
  }
  A.partyStoreComposeDo=function(){var z=D.ui.partyCompose;if(!z)return;var cmd=z.cmd,it=D.gd(z.def);if(!it)return;if(z.ctx.host)cmd.responsible243=readOwner243();var raw=val('party-store-kg');cmd.kg=z.ctx.host?(raw===''?-1:Number(raw)):z.kg;if(!Number.isFinite(cmd.kg)||cmd.kg<0){say('Укажите вместимость в кг','err');return;}
    cmd.pay=z.loan?'':val('party-store-pay');cmd.hidden=!!document.getElementById('party-hidden')?.checked;if(z.ctx.host)cmd.bundle=makeBundle(z.def,1);if(execute(z.ctx,cmd))composeBack(z.ctx);};
  A.partyNewStore=function(){var x=current();if(!x||!x.host)return;var it=val('party-new-store');if(!it){say('Выберите контейнер','err');return;}openStoreCompose(x,it,null,true,1);};
  A.partyReturnAsk=function(id){var x=current(),st=x&&x.v&&x.v.storages.find(function(s){return s.id===id;});if(!st||!x.c)return;
    D.ui.partyCompose={ctx:x,cmd:{type:'returnStore',storage:id}};
    D.modal(D.mh('Запросить возврат: '+st.name,'<p>Контейнер будет возвращён с текущим содержимым после подтверждения мастера или распорядителя. До решения он остаётся общим.</p><label><input id="party-hidden" type="checkbox">Скрытно</label>',btn('partyReturnDo','Запросить возврат','')+btn('partyComposeBack','Отмена','')));};
  A.partyReturnDo=function(){var z=D.ui.partyCompose;if(!z)return;z.cmd.hidden=!!document.getElementById('party-hidden')?.checked;if(execute(z.ctx,z.cmd))composeBack(z.ctx);};
  // b215 / mockup 3: display state only. Stock and ownership stay authoritative.
  function campStockHere223(st,site){return st.id==='chest'&&st.siteName==='Общее хранилище'||(st.resolvedSite218||st.site||'field')===site;}
  function partyStoreAccess215(v,st,c,host,npc){
    if(host)return true;
    if(st.id==='chest'&&st.siteName==='Общее хранилище')return st.accessible!==false;
    if(st.awaitingEscort223||st.access==='private'&&npc&&!ownsStore(st,'npc:'+c.id,c.id))return false;
    if(st.sharedSite218)return st.accessible!==false&&(!npc||st.site===present(v,'npc:'+c.id,c.id));
    if(st.kind==='site')return st.accessible!==false&&(!npc||!!(st.owner&&st.owner.hero===c.id&&st.owner.did==='npc:'+c.id));
    return st.accessible!==false&&(!npc||((st.resolvedSite218||st.site||'field')===present(v,'npc:'+c.id,c.id)));
  }
  function partyStoreGlyph215(st){return D.ic(st.vehicle?'vehicle215':st.kind==='site'?'pin':st.id==='chest'||st.kind==='container'?'chest215':'bag');}
  function partyStorePlace215(v,st){return (st.siteName||siteLabel(v,st.site||'field'))+(st.carrier?' · несёт '+nameOfMember(v,st.carrier.did):st.campParked221?' · оставлено':st.escortName223?' · сопровождает '+st.escortName223:st.campTravel221?' · с отрядом':'');}
  function partyCapacity215(v,st){
    var dims=st.kind==='site'?[]:st.kind==='container'?[['Ячейки',st.used.count,st.slots||null]]:v.expanded&&st.kind!=='vehicle'?SIZES.map(function(sz){return [D.sizeName(sz),st.used[sz],st.caps[sz]];}):[['кг',st.used.kg,st.kg]];
    if(st.kind==='container'&&!v.expanded)dims.push(['кг',st.used.kg,st.kg]);
    return '<div class="party-capacity215">'+dims.map(function(d){
      var used=Number(d[1])||0,limit=d[2],finite=limit!=null&&Number.isFinite(Number(limit)),full=finite&&(used>Number(limit)),pct=finite?(Number(limit)>0?Math.min(100,Math.max(0,used/Number(limit)*100)):used>0?100:0):0;
      return '<div class="party-cap215'+(full?' over':'')+'"><span>'+esc(d[0])+'</span><b>'+fmtNum(used)+'/'+(finite?fmtNum(Number(limit)):'∞')+'</b>'+(finite?'<span class="party-cap-meter215" aria-hidden="true"><i style="width:'+pct+'%"></i></span>':'')+'</div>';
    }).join('')+'</div>';
  }
  function partyDescription215(b){return allRows(b).map(function(g){var d=D.itemOf(null,g,function(id){return defOf(b,id);});return '<div class="party-description-row215"><b>'+esc(d.n)+' ×'+g.qty+'</b><p class="sub">'+esc([D.gst(d,null),d.w!=null?d.w+' кг':'',d.d,d.note,g.ov&&g.ov.note!==d.note&&g.ov.note,g.mag!=null?'магазин '+g.mag:'',g.left!=null?'остаток '+g.left:'',g.ench&&g.ench.perm&&g.ench.perm.name].filter(Boolean).join(' · '))+'</p></div>';}).join('');}
  function partySearchKey215(r,c,host,st){return journalKey(r,c,host)+'|'+st.id;}
  function partySearchMatch215(q,name){return !q||String(name).toLocaleLowerCase('ru').includes(String(q).trim().toLocaleLowerCase('ru'));}
  function board(v,c,r,host,npc){
    if(!v)return '<div class="party-panel"><p>Общий инвентарь: ожидаем снимок от мастера b190 или новее.</p>'+btn('partyRefresh','Обновить','')+'</div>';
    var self=host?MASTER:npc?'npc:'+c.id:v.me,manage=manager(v,self),ready=host||npc||localReady(r,c),canGrant=manage&&!npc,rows=arr(v.storages),s='',focusKey=journalKey(r,c,host),focusId=(D.ui.partyFocus215||{})[focusKey],focus=rows.find(function(st){return st.id===focusId;});
    if(focus)s+='<section class="party-storage-screen215"><div class="party-panel store-focus215">'+btn('partyStoreBack215','← Все хранилища','')+'<h3>'+partyStoreGlyph215(focus)+' '+esc(focus.name)+'</h3></div>';
    if(!focus){s+='<div class="party-overview-head215"><h2>Имущество отряда</h2><span class="b">'+(v.mode==='free'?'Свободный доступ':'Распорядитель')+'</span></div><div class="party-panel party-treasury215" data-layout-id="inventory-party-treasury"><h3>'+D.ic('bag')+'<span>Общая казна</span><small>'+arr(v.members).length+' участн.</small></h3><div class="party-money-total215">'+D.ic('bag')+'<strong>'+esc(D.mn(v.money))+'</strong></div>'+(v.reservedMoney?'<p class="sub">К выдаче зарезервировано '+esc(D.mn(v.reservedMoney))+'</p>':'')+'<p class="sub">'+(v.mode==='free'?'Свободный доступ':'Через распорядителя: '+esc(v.steward?nameOfMember(v,v.steward):'только мастер'))+' · '+(ready?'Доступно':'Офлайн / устаревшие сведения (только просмотр)')+'</p>';
    if(canGrant)s+='<label class="fld">Получатель для адресной выдачи'+options([['','Выберите участника']].concat(v.members.filter(function(m){return !!m.hero;}).map(function(m){return [m.did,m.name];})),'party-target','')+'</label>';
    s+='<div class="fr party-money-actions215">'+inp('party-money',1,1)+(host?btn('partyMasterAdd','Добавить деньги','',actionExtra('money'),false):btn('partyDeposit','Внести деньги','',actionExtra('money'),!ready))+(host?'':btn('partyWithdraw',v.mode==='steward'&&!manage?'Запросить деньги':'Получить деньги','',actionExtra('money'),!ready||!v.money))+(canGrant?btn('partyGrant','Выдать деньги','',actionExtra('money'),!ready||!v.money):'')+'</div></div>';
    if(host)s+='<details class="party-panel party-admin215"><summary>Места и лагерь</summary>'+btn('campMasterOpen','Лагерь и игровое время',r.id)+'<label class="fld">Новое физическое место <input id="place-name" maxlength="100"></label>'+btn('placeCreateMaster','Создать','')+'</details>';
    else if(c&&!npc&&Number(r.masterBuild)>=208&&v.locations)s+='<div class="party-panel"><b>Местонахождение: '+esc(siteLabel(v,present(v,self,c.id)))+'</b>'+options(v.locations.map(function(z){return [z.id,z.name];}),'place-enter',present(v,self,c.id))+btn('placeEnterGuest','Перейти','', '',!ready)+'</div>';
    }
    else if(canGrant)s+='<div class="party-panel"><label class="fld">Получатель для адресной выдачи'+options([['','Выберите участника']].concat(v.members.filter(function(m){return !!m.hero;}).map(function(m){return [m.did,m.name];})),'party-target','')+'</label></div>';
    var groups=focus?[{name:'',rows:rows}]:[{name:'Хранилища',icon:'chest215',rows:rows.filter(function(z){return !z.campParked221&&!z.vehicle&&z.kind!=='vehicle';})},{name:'Общий транспорт',icon:'vehicle215',rows:rows.filter(function(z){return !z.campParked221&&(z.vehicle||z.kind==='vehicle');})},{name:'Оставлено в лагере',icon:'pin',rows:rows.filter(function(z){return z.campParked221;})}];
    groups.forEach(function(group){if(group.icon==='pin'&&!group.rows.length)return;if(!focus){s+='<section class="party-panel party-group215"><div class="party-stores-head215"><h3>'+D.ic(group.icon)+esc(group.name)+'</h3>'+(host&&group.icon!=='pin'?(group.icon==='vehicle215'?btn('partyVehicleAdd','Добавить',''):'<button type="button" class="btn bo sm" data-a="campOpenDetails215" data-id="party-add-store215" aria-controls="party-add-store215" aria-expanded="false">+ Добавить</button>'):'')+'</div>';if(host&&group.icon==='chest215')s+='<details class="party-inline215" id="party-add-store215"><summary>Новое хранилище</summary><label class="fld">Контейнер'+options([['','Выберите контейнер']].concat(D.GEAR().filter(function(g){return g.c==='carrier'||g.isContainer||g.quiverOnly&&g.c!=='ammo';}).map(function(g){return [g.id,g.n];})),'party-new-store','')+'</label>'+btn('partyNewStore','Добавить хранилище','')+'</details>';s+='<div class="party-store-grid215">';if(!group.rows.length)s+='<p class="sub party-empty215">'+(group.icon==='vehicle215'?'Нет общего транспорта.':'Нет хранилищ.')+'</p>';}
    group.rows.forEach(function(st){if(focus&&focus.id!==st.id)return;var open=focus?true:storeOpen(r,c,host,st.id),access=partyStoreAccess215(v,st,c,host,npc),searchKey=partySearchKey215(r,c,host,st),query=(D.ui.partyQueries215||{})[searchKey]||'';
      s+='<div class="party-panel party-store-card215'+(open?' is-open':'')+(!access?' is-unavailable':'')+'" data-layout-id="inventory-party-store-'+esc(st.id)+'">';
      if(!focus)s+='<button type="button" class="party-log-toggle party-store-toggle" data-a="partyStoreToggle" data-id="'+esc(st.id)+'" aria-expanded="'+open+'"><span class="party-store-icon215">'+partyStoreGlyph215(st)+'</span><b title="'+esc(st.name)+'">'+esc(st.name)+'</b><span class="party-log-chevron">›</span></button>';
      s+='<div class="party-store-count215">'+(access?st.items.length+' поз.':'Вне доступа')+'</div>'+(st.vehicle?D.vehicleStats221(st.vehicle):'')+partyCapacity215(v,st)+'<div class="party-store-meta215"><span class="sub" title="'+esc(partyStorePlace215(v,st))+'">'+D.ic(st.carrier?'users':access?'pin':'lock')+' '+esc(partyStorePlace215(v,st))+'</span></div>';
      if(!access){s+='<p class="sub party-unavailable215">Содержимое недоступно.</p></div>';return;}
      if(!open){if(st.returning)s+='<span class="sub party-status215">Возврат зарезервирован</span>';if(v.expanded&&st.kind!=='vehicle'?SIZES.some(function(sz){return st.caps[sz]!=null&&st.used[sz]>st.caps[sz];}):st.kg!=null&&st.used.kg>st.kg)s+='<span class="sub party-status215">Превышен лимит</span>';s+='</div>';return;}

      if(v.expanded&&st.kind!=='vehicle'?SIZES.some(function(sz){return st.caps[sz]!=null&&st.used[sz]>st.caps[sz];}):st.kg!=null&&st.used.kg>st.kg)s+='<p class="sub">Лимит уменьшен: имеющиеся предметы сохранены, добавление сверх лимита запрещено.</p>';
      if(st.id==='chest'&&rows.some(fullStore))s+='<p class="sub">Временный стартовый сундук: замена ожидает свободного места или завершения операций. Перераспределите вещи; сундук уберётся автоматически.</p>';if(!st.items.length)s+='<p class="sub">Хранилище пусто.</p>';
      if(st.returning)s+='<p class="sub">Возврат зарезервирован, действия заблокированы.</p>';if(st.owner)s+='<p class="sub">Собственник: '+esc(escortName223(r,st.owner)||nameOfMember(v,st.owner.did))+'</p>';else if(st.purchaseOwner223)s+='<p class="sub">Ответственный: '+esc(st.purchaseOwner223)+'</p>';else if(st.vehicle||fullStore(st))s+='<p class="sub">Ответственный не назначен — мастер назначает явно.</p>';if(!open){s+='</div>';return;}
      if(!host&&c&&st.kind!=='site')s+='<div class="camp-escort-line243">'+campWholeButton221(campContext(c),st)+'</div>';
      if(focus)s+='<label class="fld party-storage-search215">Поиск по содержимому<input class="storage-search215" placeholder="Название предмета" type="search" data-storage-search215 data-search-key="'+esc(searchKey)+'" value="'+esc(query)+'"></label>';
      if(st.sharedSite218){if(!partyStoreAccess215(v,st,c,host,npc)){s+='<p class="sub">Вне доступа</p></div>';return;}st.items.forEach(function(e){s+='<div class="row"><div class="rm"><b>'+esc(itemName(e.bundle))+' ×'+e.bundle.root.qty+'</b><small>Общее оставленное имущество</small></div>'+(!host?btn('campSharedAsk218','Вернуть в хранилище',e.id,'data-storage="'+esc(st.id)+'"',!ready||!manage&&v.mode!=='free'&&Number(r.masterBuild)<221)+btn('campSharedTake218',manage||v.mode==='free'?'Взять':'Запросить',e.id,'data-storage="'+esc(st.id)+'"',!ready):'')+'</div>';});if(host)s+=btn('partyDestroyAsk','Уничтожить оставленное имущество',st.id);s+='</div>';return;}
      if(st.kind==='site'){if(npc&&(!st.owner||st.owner.hero!==c.id||st.owner.did!=='npc:'+c.id)){s+='</div>';return;}if(!st.accessible&& !host){s+='<p class="sub">Вне доступа</p></div>';return;}st.items.forEach(function(e){var b=e.bundle,d=rootDef(b);s+='<div class="eqrow party-item"'+(!partySearchMatch215(query,itemName(b))?' hidden':'')+'><div class="party-item-name"><span class="slotico">'+(D.gearGlyph215?D.gearGlyph215(d):esc(d.icon||'📦'))+'</span><div class="eqmain"><b>'+esc(itemName(b))+' ×'+b.root.qty+'</b><small>'+esc(D.gst(d,c))+'</small></div></div><div class="party-item-actions">'+(host?'':btn('placeRecover','Забрать',e.id,'',!ready))+btn('partyDetails','Описание',e.id,'data-storage="'+esc(st.id)+'" aria-expanded="false"')+'</div><div class="party-item-detail215" hidden></div></div>';});if(host)s+=btn('partyDestroyAsk','Уничтожить оставленное имущество',st.id);s+='</div>';return;}
      if(host&&(st.vehicle||fullStore(st))){
        var people=campAudience220(r);
        if(st.awaitingEscort223&&!st.owner&&st.ownership!=='shared')
          s+='<label class="fld">Собственность'+options([['','Выберите статус'],['shared','Общее имущество'],['personal','Собственник — выбранный персонаж']],'store-ownership-'+st.id,'')+'</label>';
        s+='<label class="fld">Сопровождающий'+options([['','Выберите персонажа']].concat(people.map(function(a){return [JSON.stringify([a.did,a.hero]),a.name];})),'store-escort-'+st.id,'')+'</label>'+btn('storeEscortMaster223','Назначить сопровождение',st.id,'',!people.length);
      }
      if(host&&v.locations&&st.id!=='chest'&&!st.awaitingEscort223){s+='<div class="fld"><label>Место / переносчик</label>'+options(v.locations.map(function(z){return ['site:'+z.id,z.name];}).concat(v.members.filter(function(m){return !!m.hero;}).map(function(m){return ['did:'+m.did,'Несёт: '+m.name];})),'place-locate-'+st.id,st.carrier?'did:'+st.carrier.did:'site:'+(st.site||'field'))+btn('placeLocateMaster','Назначить',st.id)+'</div>';}
      if(!partyStoreAccess215(v,st,c,host,npc)){s+='<p class="sub">Вне доступа</p></div>';return;}
      if(!npc&&c&&mayReturn(st,self,c.id))s+=btn('partyReturnAsk','Запросить возврат контейнера',st.id,'',!ready);

      st.items.forEach(function(e){var b=e.bundle,d=rootDef(b);s+='<div class="eqrow party-item"'+(!partySearchMatch215(query,itemName(b))?' hidden':'')+'><div class="party-item-name"><span class="slotico">'+(D.gearGlyph215?D.gearGlyph215(d):esc(d.icon||'📦'))+'</span><div class="eqmain"><b>'+esc(itemName(b))+' <span class="party-count">×'+b.root.qty+'</span></b><small>'+esc([D.sizeName(sizeOf(d)),D.gst(d,c),fmtNum(weight(r,b))+' кг'].filter(Boolean).join(' · '))+(b.root.mag!=null?' · магазин '+b.root.mag:'')+(b.root.left!=null?' · осталось '+b.root.left:'')+(b.flat.length||arr(b.root.contents).length?' · с содержимым':'')+'</small></div></div><div class="party-item-actions"><input class="party-qty" type="number" aria-label="Количество" id="party-q-'+esc(e.id)+'" value="1" min="1" max="'+b.root.qty+'" step="1">'+(host?'':btn('partyWithdraw',v.mode==='steward'&&!manage?'Запросить':'Взять',e.id,actionExtra('item',st.id),!ready||st.returning))+(canGrant?btn('partyGrant','Выдать',e.id,actionExtra('item',st.id),!ready||st.returning):'')+((manage||v.mode==='free')&&rows.some(function(t){return t.id!==st.id&&!t.returning;})?btn('partyStockMove','Переместить',e.id,actionExtra('item',st.id),!ready||st.returning):'')+(!host&&c&&campActive218(siteRecord(v,campContext(c)?.site))&&partyStoreAccess215(v,st,c,false,npc)&&campStockHere223(st,campContext(c)?.site)&&!campStockRights(v,self,npc?226:r.masterBuild,st)&&(npc||Number(r.masterBuild)>=218)?btn('campSharedAsk218','Оставить в лагере',e.id,'data-storage="'+esc(st.id)+'"',!ready):'')+btn('partyDetails','Описание',e.id,'data-storage="'+esc(st.id)+'" aria-expanded="false"',false)+'</div><div class="party-item-detail215" hidden></div></div>';});
      arr(v.reserved).filter(function(h){return h.kind==='item'&&h.storage===st.id;}).forEach(function(h){s+='<p class="sub">Зарезервировано: '+esc(h.name)+' ×'+h.qty+' · '+esc(nameOfMember(v,h.did))+'</p>';});
      if(host&&st.vehicle)s+=btn('partyVehicleEdit','Характеристики транспорта',st.id)+' ';
      if(host){s+=(st.kind==='vehicle'?'':'<div class="fr" style="flex-wrap:wrap"><label>Базовый лимит, кг <input type="number" id="party-kg-'+esc(st.id)+'" min="0" step="0.1" value="'+esc(String(st.kg))+'"></label>'+btn('partySetKg','Сохранить лимит',st.id,'',!!st.returning)+'</div>')+'<div class="fld"><label>Добавить добычу из каталога</label>'+options([['','Выберите предмет']].concat(D.GEAR().map(function(g){return [g.id,g.n];})),'party-add-'+st.id,'')+'<div class="fr" style="flex-wrap:wrap">'+inp('party-addqty-'+st.id,1,1)+btn('partyMasterAdd','Добавить предмет',st.id,actionExtra('item',st.id),false)+'</div></div>'+(st.kind==='vehicle'?btn('wreckSharedDestroy240','Уничтожить → остатки',st.id,'',!!st.returning):'')+btn('partyDestroyAsk',st.kind==='vehicle'?'Разобрать / утилизировать':'Уничтожить хранилище',st.id,'',!!st.returning);}
      s+='</div>';
    });
    if(!focus)s+='</div></section>';});
    if(focus)s+='</section>';
    if(c&&!host&&!npc){
      var localRow=local(r,false);if(localRow&&localRow.out.length){s+='<div class="party-panel"><h4>Операции на этом устройстве</h4>';localRow.out.forEach(function(o){var cmd=o.command;s+='<div class="row" style="flex-wrap:wrap"><span>'+esc(cmd.kind==='money'?D.mn(cmd.qty):cmd.bundle?itemName(cmd.bundle):cmd.bundles?itemName(cmd.bundles[0])+' ×'+cmd.qty:cmd.type)+' · '+esc(o.status==='refund'?'К возврату: '+o.why:'Ожидается подтверждение')+'</span>'+(o.status==='refund'?btn('partyRecover','Вернуть себе',cmd.id):'')+'</div>';});s+='</div>';}
    }
    s+='<div class="party-panel party-log"><button type="button" class="party-log-toggle" data-a="partyLogToggle" aria-expanded="'+(journalOpen(r,c,host)?'true':'false')+'">Запросы и журнал операций <span class="sub">('+v.logCount+')</span><span class="party-pending-count">Необработано: '+v.requests.filter(function(q){return q.status==='pending'&&(!q.masterOnly||host||npc||q.did===self);}).length+'</span><span class="party-log-chevron">▾</span></button>';
    if(!journalOpen(r,c,host))return s+'</div>';
    s+='<h4>Запросы участников</h4>'+(v.requests.length?'':'<p class="sub">Нет запросов.</p>');
    v.requests.slice().reverse().forEach(function(q){s+='<div class="row" style="flex-wrap:wrap"><div class="rm" style="min-width:0"><b>'+esc(nameOfMember(v,q.did))+' · '+esc(q.name||q.kind)+' ×'+q.qty+(q.kind==='vehicle'?' · '+(q.masterOnly?'Бесплатно, только мастер':D.mn(q.vehicle.price)+' из казны'):'')+'</b><small>'+esc(statusLabel(q))+(q.why?' · '+esc(q.why):'')+'</small></div>'+(manage&&q.status==='pending'&&(!q.masterOnly||host||npc)?btn('partyDecision','Принять',q.id,'data-mode="approve"',!ready)+btn('partyDecision','Отклонить',q.id,'data-mode="reject"',!ready):'')+'</div>';});s+='<h4>Журнал операций</h4>';
    s+=(v.log.length?'':'<p class="sub">Операций пока нет.</p>');
    v.log.slice().reverse().forEach(function(l){s+='<div class="row"><div class="rm" style="min-width:0"><b>'+esc(l.actor)+' · '+esc(l.action)+'</b><small>'+esc(l.name)+' ×'+l.qty+(l.other?' → '+esc(l.other):'')+' · '+esc(new Date(l.at).toLocaleString('ru-RU'))+'</small></div></div>';});
    s+='<div class="fr" style="flex-wrap:wrap">'+btn('partyHistory','Новее','', 'data-delta="-80"',!v.logOffset)+btn('partyHistory','Старее','', 'data-delta="80"',v.logOffset+v.log.length>=v.logCount||!ready)+btn('partyRefresh','Обновить','', '',false)+'</div></div>';return s;
  }
  function journalKey(r,c,host){return JSON.stringify([host?'host':'sheet',r.id||key(r),c&&c.id||'']);}
  function storeOpen(r,c,host,id){return !!(D.ui.partyStores&&D.ui.partyStores[journalKey(r,c,host)+'|'+id]);}
  function journalOpen(r,c,host){return !!(D.ui.partyJournal&&D.ui.partyJournal[journalKey(r,c,host)]);}
  // Local placed inventory is the same portable record type as cargo and
  // party stock; leaving physically removes it from carried gear. No shadow
  // copies participate in combat, quick access, shopping, or weight.
  function localPlace(c,create){if(!obj(c.placeState)&&create)c.placeState={v:1,site:'field',locations:[],assets:[],log:[]};return c.placeState||{v:1,site:'field',locations:[],assets:[],log:[]};}
  function solo(c){return c&&!(c.campaign&&c.campaign.key)&&!(c.hostCampaign||D.localCampaignRooms&&D.localCampaignRooms(c).length);}
  D.gearAccess=function(c,g){if(!g)return 'unavailable';if(g.slot==='pocketRecovery'||D.inGrav(c,g)||g.car&&D.carExcluded(c,g))return 'unavailable';if((c.ground||[]).includes(g))return 'ground';if(['hand1','hand2','hands','worn'].includes(g.slot))return 'equipped';if(D.ZONES.some(function(z){return z.id===g.slot;}))return 'quick';if(D.contWorn(c).some(function(x){return x.g===g;})||c.ge.includes(g))return 'extract';return 'unavailable';};
  D.canLeaveAsset=function(c,id){if(!c||!c.locked||D.pcPlaceBlocked243(c))return false;var row=D.netGearRows(c).find(function(x){return x.g.uid===id;});return !!row&&['equipped','quick','extract'].includes(D.gearAccess(c,row.g))&&!depositWhy(c,row,true)&&(solo(c)||!!placeRoom(c)||!!heroRoom(c)&&Number(heroRoom(c).masterBuild)>=208);};
  D.leaveAsset=function(c,id,q){if(!D.canLeaveAsset(c,id))return false;var row=D.netGearRows(c).find(function(x){return x.g.uid===id;}),amount=q==null?row.g.qty:Number(q);if(!positive(amount)||amount>row.g.qty)return false;
    var r=heroRoom(c);if(r){var l=local(r,false),v=l&&l.view;if(!v)return false;var a=api();return queue(r,c,{type:'siteLeave',item:id,qty:amount,site:present(v,a.selfDid(),c.id),expected:v.rev});}
    var nr=placeRoom(c);if(nr){return !!write(function(){var h=D.get(c.id),r=hostRoom(nr.id),p=r&&ensure(r),did='npc:'+c.id;if(!h||!p||placeRoom(h)!==r)return false;var site=present(p,did,h.id),row=D.netGearRows(h).find(function(x){return x.g.uid===id;});if(!row||!mayEnter(p,site))return false;var x=extract(h,id,amount,false,true);if(!x.bundle||stockContainsUid(p,x.bundle)||stockSize(p)+byteSize(x.bundle)>140000)return false;var st=personalSite(p,did,h.id,site);if(!st){if(p.storages.length>=30)return false;st={id:uid(),name:'Личное имущество · '+h.name+' · '+siteLabel(p,site),kind:'site',site:site,owner:{did:did,hero:h.id},ownerHidden:true,kg:null,caps:{xs:null,s:null,m:null,l:null,xl:null},items:[]};p.storages.push(st);}st.items.push({id:uid(),bundle:x.bundle});p.rev++;log(p,r,MASTER,'NPC оставил имущество','item',x.bundle.root.qty,x.bundle,null,null,h.name,did);return true;});}
    if(!solo(c))return false;
    var ok=write(function(){var h=D.get(c.id),p=localPlace(h,true),row=D.netGearRows(h).find(function(x){return x.g.uid===id;});if(!row||!mayEnter(p,p.site))return false;var x=extract(h,id,amount,false,true);if(!x.bundle)return false;arr(p.assets).length>=100&&(x.bundle=null);if(!x.bundle)return false;p.assets=arr(p.assets).concat([{id:uid(),site:p.site,owner:h.id,bundle:x.bundle}]);p.log=arr(p.log).concat([{at:now(),action:'Оставлено',item:x.bundle.root.uid,site:p.site}]);h.ut=now();return true;});return !!ok;
  };
  D.recoverLocalAsset=function(c,id){if(blockPC243(c))return false;var nr=placeRoom(c);if(nr)return !!write(function(){var h=D.get(c.id),r=hostRoom(nr.id),p=r&&ensure(r),did='npc:'+c.id;if(!h||!p||placeRoom(h)!==r)return false;var st=personalSite(p,did,h.id,present(p,did,h.id)),e=st&&st.items.find(function(x){return x.id===id;});if(!e||!siteExists(p,st.site)||!place(h,e.bundle,true))return false;st.items=st.items.filter(function(x){return x!==e;});p.rev++;log(p,r,MASTER,'NPC забрал имущество','item',e.bundle.root.qty,e.bundle,null,null,h.name,did);return true;});if(!solo(c))return false;return !!write(function(){var h=D.get(c.id),p=localPlace(h,true),e=arr(p.assets).find(function(x){return x.id===id;});if(!e||e.owner!==h.id||e.site!==p.site||!siteExists(p,p.site)||!place(h,e.bundle,true))return false;p.assets=p.assets.filter(function(x){return x!==e;});p.log=arr(p.log).concat([{at:now(),action:'Получено',item:e.bundle.root.uid,site:p.site}]);return true;});};
  A.placeLeaveAsk=function(id){var c=D.cur();if(!D.canLeaveAsset(c,id))return;var x=campContext(c);if(x&&x.ready&&campActive218(siteRecord(x.p,x.site))&&(!x.r||x.npc||Number(x.r.masterBuild)>=218)){A.campLeaveItem218(id);return;}D.conf('Оставить имущество здесь?','Вещь и её содержимое останутся в этом месте, вне личного инвентаря.','Оставить',function(){say(D.leaveAsset(c,id)?'Операция сохранена':'Не удалось оставить имущество','i');D.render(true);});};
  A.placeRecover=function(id){var c=D.cur(),r=heroRoom(c),l=r&&local(r,false),v=l&&l.view;
    if(r&&v){var st=v.storages.find(function(s){return s.kind==='site'&&!s.sharedSite218&&s.accessible&&s.items.some(function(e){return e.id===id;});}),e=st&&st.items.find(function(e){return e.id===id;});if(!e)return;queue(r,c,{type:'siteRecover',storage:st.id,item:id,qty:e.bundle.root.qty,site:present(v,v.me,c.id),expected:v.rev});}
    else say(D.recoverLocalAsset(c,id)?'Имущество получено':'Нет места или персонаж отсутствует','i');D.render(true);
  };
  function localSitePanel(c){if(!solo(c))return '';var p=localPlace(c),a=arr(p.assets);return '<details class="party-panel"><summary>Оставленное имущество · '+a.length+'</summary><p class="sub">'+esc(siteLabel(p,p.site))+'</p>'+a.map(function(e){return '<div class="row"><div class="rm"><b>'+esc(itemName(e.bundle))+' ×'+e.bundle.root.qty+'</b><small>'+esc(siteLabel(p,e.site))+'</small></div>'+btn('placeRecover','Забрать',e.id,'',e.site!==p.site||!siteExists(p,e.site))+'</div>';}).join('')+'</details>';}
  A.placeCreateMaster=function(){var x=current();if(!x||!x.host)return;execute(x,{type:'siteCreate',name:D.val('place-name'),expected:x.v.rev});};
  A.storeEscortMaster223=function(id){
    var x=current(),value=D.val('store-escort-'+id);
    if(!x||!x.host||!value)return;
    var a=JSON.parse(value);
    var ownership=D.val('store-ownership-'+id);
    var cmd={type:'storeEscort223',storage:id,target:a[0],targetHero:a[1],expected:x.v.rev};
    if(ownership)cmd.ownership=ownership;
    execute(x,cmd);
  };
  A.placeLocateMaster=function(id){var x=current();if(!x||!x.host)return;var val=D.val('place-locate-'+id);execute(x,{type:'storeLocate',storage:id,site:val.indexOf('site:')===0?val.slice(5):'',carrier:val.indexOf('did:')===0?val.slice(4):'',expected:x.v.rev});};
  A.placeEnterGuest=function(){var c=D.cur(),r=heroRoom(c),l=r&&local(r,false),v=l&&l.view;if(v)queue(r,c,{type:'siteEnter',site:D.val('place-enter'),expected:v.rev});};
  // Old live handlers stay in charge of cost and effects; this guard only rejects inaccessible items.
  ['useq','usefull','usecharge','quickuse','useammo','useammoapply','reload','shoot','strike'].forEach(function(k){var old=A[k];if(typeof old!=='function')return;A[k]=function(id){var c=D.cur(),row=c&&D.netGearRows(c).find(function(x){return x.g.uid===id;});if(row&&['ground','unavailable'].includes(D.gearAccess(c,row.g))){say('Предмет вне доступа: сначала извлеките или верните в инвентарь','err');return;}return old.apply(A,arguments);};});
  function carriedShared(r,v,did,hero){return arr(v&&v.storages).reduce(function(n,st){if(!st.carrier||st.carrier.did!==did||st.carrier.hero!==hero||st.kind==='vehicle'||st.kind==='grav')return n;var kg=st.used&&Number(st.used.kg);return n+(Number.isFinite(kg)&&kg>=0?kg:0)+(st.shell&&validBundle(st.shell)?weight(r,st.shell):0);},0);}
  var ownCarriedWeight=D.carriedWeight;if(ownCarriedWeight)D.carriedWeight=function(c){var n=ownCarriedWeight(c),r=heroRoom(c),l=r&&local(r,false),a=api();return n+(l&&l.view&&a?carriedShared(r,l.view,a.selfDid(),c.id):0);};
  D.localCampAction=function(c,cmd){if(!solo(c)||!c.locked||blockPC243(c))return false;return !!write(function(){
    var h=D.get(c.id),p=localPlace(h,true);if(!h||!p)return false;var site=siteRecord(p,p.site);
    if(cmd.type==='geoCreate282'||cmd.type==='geoEdit282'){
      if(window.SW_CLOUD_RUNTIME||cmd.hidden||cmd.explore)return false;
      var old=geo282(p,cmd.site),spec=geoSpec282(p,cmd,old);
      if(!spec||cmd.type==='geoEdit282'&&!old||cmd.type==='geoCreate282'&&arr(p.locations).length>=50)return false;
      if(old)Object.assign(old,{name:spec.name,kind282:spec.kind282,parent282:spec.parent282},spec.place289?placeFields289(spec.place289):{});
      else p.locations=arr(p.locations).concat([Object.assign(spec,{id:uid()})]);
      if(arr(p.locations).some(a=>a.geo282&&!geoPath282(p,a.id)))return false;
    }
    else if(cmd.type==='campMake'){var spec=campSpec(cmd.spec);if(!spec||arr(p.locations).filter(function(z){return z.status!=='packed';}).length>=50)return false;spec.id=uid();p.locations=arr(p.locations).filter(function(z){return z.status!=='packed';}).concat([spec]);var old=p.site;p.site=spec.id;retireLocal218(p,h,old,false);}
    else if(cmd.type==='campEdit'){var loc=arr(p.locations).find(function(z){return z.id===cmd.site;}),spec=campSpec(cmd.spec);if(!loc||loc.geo282||loc.status==='packed'||!spec||spec.permanent!==!!loc.permanent)return false;Object.assign(loc,spec,{status:loc.status||'active'});}
    else if(cmd.type==='siteEnter'){if(!mayEnter(p,cmd.site))return false;var old=p.site;p.site=cmd.site;if(old!==p.site)retireLocal218(p,h,old,false);}
    else if(cmd.type==='campAbandon'){if(!site||site.id==='field'||cmd.site&&cmd.site!==site.id)return false;if(!site.permanent)site.status='abandoned';p.site='field';}
    else if(cmd.type==='campCollect'){
      if(!site||!mayEnter(p,p.site)||!Array.isArray(cmd.items)||!cmd.items.length||new Set(cmd.items).size!==cmd.items.length)return false;
      var entries=cmd.items.map(function(id){return arr(p.assets).find(function(e){return e.id===id&&e.site===p.site&&e.owner===h.id;});});if(entries.some(function(e){return !e;}))return false;
      var bs=entries.map(function(e){return e.bundle;}),v=cmd.vehicle&&personalVehicle(h,cmd.vehicle);
      if(cmd.vehicle){if(!v||!cargoAdd(h,v,bs))return false;}
      else if(bs.some(function(b){return !place(h,b,true);}))return false;
      p.assets=arr(p.assets).filter(function(e){return !entries.includes(e);});
    }
    else if(cmd.type==='campClose'){if(!site||site.id==='field'||site.permanent||arr(p.assets).some(function(e){return e.site===site.id;})||h.vehicles.some(function(v){return v.placeSite===site.id;}))return false;site.status='packed';p.site='field';}
    else return false;
    p.log=arr(p.log).concat([{at:now(),action:cmd.type,site:p.site}]);h.ut=now();return true;
  });};
  var campForm=function(guest,prefix){var html= '<div class="fg"><label class="fld">Тип'+options(Object.entries(CAMP_TYPES),'camp-type','camp')+'</label><label class="fld">Название (необязательно)<input id="camp-name" maxlength="100"></label><label class="tg"><input type="checkbox" id="camp-permanent"'+(guest?' disabled':'')+'> Постоянное место</label><label class="fld">Ночлег · цена / герой'+inp('camp-night',0,0)+'</label><label class="fld">Еда · цена / герой'+inp('camp-food',0,0)+'</label><label class="fld">Припасы'+options([['own','Свои'],['provided','От заведения'],['none','Нет']],'camp-supplies','own')+'</label><label class="fld">Условия сна<input id="camp-sleep" maxlength="300"></label><label class="fld">Условия лечения<input id="camp-healing" maxlength="300"></label><label class="fld">Доп. услуги<input id="camp-services" maxlength="300"></label></div><p class="sub">План места. Оплата и занятие подтверждаются отдельно.</p>';return prefix?html.replace(/id="camp-/g,'id="'+prefix):html;};
  function readCamp(prefix){prefix=prefix||'camp-';return {type:val(prefix+'type'),name:val(prefix+'name'),permanent:D.chk(prefix+'permanent'),night:Number(val(prefix+'night')),food:Number(val(prefix+'food')),supplies:val(prefix+'supplies'),sleep:val(prefix+'sleep'),healing:val(prefix+'healing'),services:val(prefix+'services')};}
  function campContext(c){var nr=placeRoom(c),r=nr||heroRoom(c),l=!nr&&r&&local(r,false),v=nr?view(nr,MASTER,[],0):l&&l.view;if(!r&&!solo(c))return null;var did=nr?'npc:'+c.id:v&&v.me,p=r?v:localPlace(c);if(nr&&p){p.locations=p.locations.filter(function(z){return knownCamp220(p,z.id,did,c.id)||z.status==='packed'&&!z.hidden;});p.storages=p.storages.filter(s=>!geo282(party(nr),s.site)||publicGeo282(party(nr),s.site));}return {r:r,npc:!!nr,c:c,p:p,site:r&&p?present(p,did,c.id):p&&p.site,did:did,ready:!r||!!nr||!!(v&&localReady(r,c)&&Number(r.masterBuild)>=209)};}
  function campRun(x,cmd){if(!x||!x.ready||blockPC243(x.c))return false;if(!x.r)return D.localCampAction(x.c,cmd);cmd.expected=x.p.rev;
    if(!x.npc&&cmd.type==='campMake'&&Number(x.r.masterBuild)>=225)cmd.fromSite=x.site;
    if(x.npc&&cmd.type==='campCollect')return !!write(function(){var c=D.get(x.c.id),r=hostRoom(x.r.id),p=r&&ensure(r),did='npc:'+c.id;if(!c||!r||placeRoom(c)!==r||presenceBusy(p,did)||present(p,did,c.id)!==cmd.site||p.rev!==cmd.expected||!mayEnter(p,cmd.site))return false;var st=personalSite(p,did,c.id,cmd.site);if(!st||st.id!==cmd.storage||!Array.isArray(cmd.items)||!cmd.items.length||new Set(cmd.items).size!==cmd.items.length)return false;var entries=cmd.items.map(function(id){return findStock(p,st.id,id);});if(entries.some(function(e){return !e;}))return false;var bs=entries.map(function(e){return e.bundle;});if(cmd.vehicle){var v=personalVehicle(c,cmd.vehicle);if(!v||!D.vehicleCargoAvailable(c,v)||!cargoAdd(c,v,bs))return false;}else if(bs.some(function(b){return !place(c,b,true);}))return false;st.items=st.items.filter(function(e){return !entries.includes(e);});p.rev++;log(p,r,MASTER,'NPC собрал оставленное','item',entries.length,null,null,siteLabel(p,cmd.site),c.name,did);return true;});
if(x.npc){if(cmd.type==='siteEnter')cmd.type='campNpcEnter';if(!['campNpcEnter','campMake','campClose','campAbandon','campRename243'].includes(cmd.type))return false;cmd.npc=x.c.id;cmd.id=uid();return !!hostCommand(x.r,MASTER,cmd)?.ok;}return queue(x.r,x.c,cmd);}
  function campGlyph215(loc){return D.ic(loc&&loc.type==='inn'?'bed215':loc&&loc.type==='clinic'?'med215':loc&&loc.type==='forest'?'tree215':loc&&loc.id==='field'?'compass':'tent215');}
  function campInfo(loc){
    if(!loc)return '<p class="sub">Неизвестное место · требуется восстановление</p>';
    var field=loc.id==='field',sup=({own:'Свои припасы',provided:'Припасы заведения',none:'Без припасов'})[loc.supplies];
    return '<div class="camp-meta215"><span class="b">'+esc(loc.kind282||CAMP_TYPES[loc.type]||'Место')+(loc.permanent?' · постоянное':'')+(loc.status==='abandoned'?' · оставлено':'')+'</span>'+(!field&&sup?'<span class="b">'+esc(sup)+'</span>':'')+'</div>'+(!field&&!loc.place289&&(loc.night||loc.food||loc.type==='inn'||loc.type==='clinic')?'<div class="camp-price215"><span>Ночлег <b>'+esc(D.mn(loc.night||0))+'</b></span><span>Еда <b>'+esc(D.mn(loc.food||0))+'</b></span></div>':'')+(loc.place289?'<p>'+esc(loc.place289.description)+'</p><details class="camp-extra"><summary>Услуги · '+loc.place289.services.length+'</summary>'+placeServiceHtml289(loc.place289,'')+'</details>':'')+([loc.sleep,loc.healing,loc.services].some(Boolean)?'<details class="camp-extra"><summary>Условия и услуги</summary><p class="sub">'+esc([loc.sleep&&'Сон: '+loc.sleep,loc.healing&&'Лечение: '+loc.healing,loc.services&&'Услуги: '+loc.services].filter(Boolean).join(' · '))+'</p></details>':'');
  }
  function campAssets(x){if(!x.p)return [];if(!x.r)return arr(x.p.assets).filter(function(e){return e.site===x.site&&e.owner===x.c.id;});var st=personalSite(x.p,x.did,x.c.id,x.site);return st?st.items:[];}
  // Card-first camp presentation. All commands below still use the existing handlers.
  function campClock215(w,action,id){
    var valid=clockValid(w),parts=valid?clockDate(w).split(' · '):['День —','—'];
    var hour=valid?Math.floor(dateMoment263(w)%86400/3600):0,phase=hour<6?'Ночь':hour<12?'Утро':hour<18?'День':hour<22?'Вечер':'Ночь';
    return '<div class="camp-time215 camp-clock-card215"><span>'+D.ic('clock215')+esc(parts[0])+'</span><strong>'+esc(parts[1])+'</strong><button class="btn bo sm" type="button" data-a="'+action+'" data-id="'+esc(id)+'" aria-label="Игровое время">'+(valid?D.ic(hour<6||hour>=18?'moon215':'sun215')+esc(phase):'Задать время')+'</button></div>';
  }
  function campHead215(mode){return '<header class="camp-page-head215"><h2>'+D.ic('flame215')+' Лагерь</h2><span class="b">'+esc(mode)+'</span></header>';}
  function campTile215(icon,title,detail){return '<span class="camp-tile-icon215">'+D.ic(icon)+'</span><span class="camp-tile-text215"><b>'+esc(title)+'</b><small>'+esc(detail)+'</small></span>';}
  function campActionTile215(a,id,icon,title,detail,disabled,extra){return '<button class="camp-tile215" type="button" data-a="'+a+'" data-id="'+esc(id||'')+'" '+(extra||'')+(disabled?' disabled':'')+'>'+campTile215(icon,title,detail)+'</button>';}
  function campSection215(icon,title,aside){return '<div class="camp-section-head215"><h4>'+D.ic(icon)+esc(title)+'</h4>'+(aside?'<span class="sub">'+esc(aside)+'</span>':'')+'</div>';}
  var DUR216=[5,10,20,30,60,120,240,480,1440];
  function durationPresets216(input,selected,disabled,clock){
    return '<div class="duration-presets216'+(clock?' clock-steps':' camp-duration215')+'" data-duration-target="'+esc(input)+'">'+DUR216.map(function(n){
      var title=n===1440?'1 сут':n>=60?n/60+' ч':n+' мин',action=clock?'clockPreset216':input==='rest-plan-min'&&!clock?'durationPlan216':'campDuration215';
      return '<button type="button" class="btn bo sm" data-a="'+action+'" data-id="'+n+'" data-input="'+esc(input)+'"'+(clock?' data-master="'+(input.startsWith('gm-')?'1':'0')+'"':'')+' aria-pressed="'+(selected===n)+'"'+(disabled?' disabled':'')+'>'+title+'</button>';
    }).join('')+'</div>';
  }
  function campDurationTiles215(input,selected,disabled){return durationPresets216(input,selected,disabled,false);}
  // The camp view can be rebuilt while a user is selecting a duration. Keep the
  // unsent value scoped to its exact character/campaign and calendar revision.
  var restDraft234=new Map();
  function restDraftStamp234(w){return clockValid(w)?JSON.stringify([w.id,w.rev]):'';}
  function restDraftValue234(scope,w){var draft=restDraft234.get(scope),stamp=restDraftStamp234(w);return draft&&stamp&&draft.stamp===stamp?draft.value:'480';}
  function restDraftAttrs234(scope,w){return ' data-rest-draft="'+esc(scope)+'" data-rest-stamp="'+esc(restDraftStamp234(w))+'"';}
  function rememberRestDraft234(el){var box=el&&el.closest('.camp-rest-primary215[data-rest-draft]');if(!box||!box.dataset.restStamp)return;var scope=box.dataset.restDraft;restDraft234.set(scope,{stamp:box.dataset.restStamp,value:el.value});if(restDraft234.size>100)restDraft234.delete(restDraft234.keys().next().value);}
  function durationPressed216(box,n){if(box)box.querySelectorAll('button[data-id]').forEach(function(b){b.setAttribute('aria-pressed',String(Number(b.dataset.id)===n));});}
  A.campDuration215=function(id,el){var n=Number(id),input=el&&el.dataset.input;if(!DUR216.includes(n)||!['local-rest-delta','gm-clock-delta','rest-plan-min','rest-repair-min'].includes(input)||el.disabled)return;var e=document.getElementById(input);if(!e||e.disabled||e.max&&n>Number(e.max)||e.min&&n<Number(e.min))return;e.value=String(n);rememberRestDraft234(e);document.querySelectorAll('[data-duration-target="'+input+'"]').forEach(function(box){durationPressed216(box,n);});if(input==='rest-plan-min'){var d=document.getElementById('camp-plan-more215');if(d)d.open=true;}};
  A.durationPlan216=A.campDuration215;
  document.addEventListener('input',function(e){var id=e.target&&e.target.id;if(!['local-rest-delta','gm-clock-delta','rest-plan-min','rest-repair-min'].includes(id))return;rememberRestDraft234(e.target);document.querySelectorAll('[data-duration-target="'+id+'"]').forEach(function(box){durationPressed216(box,Number(e.target.value));});});
  function campSupplyTiles215(stock,aside){return '<div class="camp-tiles215"><div class="camp-tile215 camp-readonly215">'+campTile215('food215',String(stock.food),'Порций еды (дн.)')+'</div><div class="camp-tile215 camp-readonly215">'+campTile215('drop',String(stock.water),'Порций воды (дн.)')+'</div></div>'+(aside?'<p class="sub">'+esc(aside)+'</p>':'');}
  function campWholeWhy221(x,st,park){
    if(!x||!x.r||!x.ready||!x.npc&&Number(x.r.masterBuild)<221)return 'Нужна актуальная b221 и связь';
    if(st.id==='chest'||st.kind==='site'||st.returning||st.awaitingEscort223)return 'Объект не переносится целиком';
    var restriction=wholeStoreRights(x.p,st,x.did,x.c.id);
    if(restriction)return restriction;
    if(!partyStoreAccess215(x.p,st,x.c,false,x.npc)||(st.resolvedSite218||st.site||'field')!==x.site)return 'Объект находится в другом месте';
    if(arr(x.p.reserved).some(function(h){return h.storage===st.id;})||arr(x.p.requests).some(function(q){return q.storage===st.id&&['pending','delivery'].includes(q.status);}))return 'Есть незавершённые выдачи';
    if(park&&(!campActive218(siteRecord(x.p,x.site))||st.campParked221))return 'Нужен активный лагерь и не оставленный объект';
    if(!park&&st.campTravel221&&!st.campParked221)return 'Уже с отрядом';
    return '';
  }
  function campWholeButton221(x,st){if(!x||!x.r||!st||st.id==='chest'||st.kind==='site'||st.awaitingEscort223||!x.npc&&Number(x.r.masterBuild)<221)return '';var park=x.site!=='field'&&!st.campParked221,why=campWholeWhy221(x,st,park);return btn('campWholeAsk221',park?'Оставить целиком':st.campParked221?'Вернуть в общий инвентарь':'Взять с собой',st.id,'data-park="'+park+'"',!!why)+(why?'<small class="sub">'+esc(why)+'</small>':'');}
  A.campWholeAsk221=function(id,el){var c=D.cur(),x=c&&campContext(c),st=x&&chest(x.p,id),park=el.dataset.park==='true';if(!st)return;var why=campWholeWhy221(x,st,park);if(why)return say(why,'err');var hero=c.id,rev=x.p.rev,site=x.site;
    D.conf(park?'Оставить целиком?':'Взять с собой?',st.name+' · содержимое, собственность и характеристики сохраняются. '+(park?'Останется в этом месте.':'Следует с персонажем без смены собственника.'),park?'Оставить':'Взять',function(){var h=D.get(hero),y=h&&campContext(h);if(!y||y.p.rev!==rev||y.site!==site)return say('Снимок обновился, повторите','err');campWholeCommit221(y,id,park);});};
  function campWholeCommit221(x,id,park){var st=chest(x.p,id),why=st?campWholeWhy221(x,st,park):'Объект отсутствует';if(why)return say(why,'err');var cmd={type:'campStoreMove221',storage:id,site:x.site,park:park,expected:x.p.rev};var ok=x.npc?hostCommand(x.r,MASTER,Object.assign({id:uid(),npc:x.c.id},cmd))?.ok:queue(x.r,x.c,cmd);say(ok?'Размещение изменено или ожидает подтверждения':'Перемещение отклонено','i');D.mc();D.render(true);return !!ok;}
  function campSharedRows218(x){
    if(!x.r||!x.p||x.site==='field'||!mayEnter(x.p,x.site))return '';
    var can=x.p.mode==='free'||manager(x.p,x.did),rows=arr(x.p.storages).filter(function(st){return (st.sharedSite218||st.campParked221)&&!st.returning&&partyStoreAccess215(x.p,st,x.c,false,x.npc)&&(st.resolvedSite218||st.site||'field')===x.site;});
    return '<details class="camp-inline215"><summary>Общее имущество на месте</summary>'+(!can?'<p class="sub">Получение для себя и содержимое личных контейнеров по правилам распорядителя.</p>':'')+(rows.map(function(st){return st.kind!=='site'?'<div class="row"><div class="rm"><b>'+esc(st.name)+'</b><small>Оставлено здесь · '+st.items.length+' записей</small></div>'+campWholeButton221(x,st)+'</div>':arr(st.items).map(function(e){return '<div class="row"><div class="rm"><b>'+esc(itemName(e.bundle))+' ×'+e.bundle.root.qty+'</b><small>'+esc(st.name)+'</small></div>'+btn('campSharedAsk218','Вернуть в хранилище',e.id,'data-storage="'+esc(st.id)+'"',!x.ready||!can&&Number(x.r.masterBuild)<221)+btn('campSharedTake218',can?'Взять':'Запросить',e.id,'data-storage="'+esc(st.id)+'"',!x.ready)+'</div>';}).join('');}).join('')||'<p class="sub">Нет оставленного общего имущества.</p>')+'</details>';
  }
  function campAvailable218(x){
    var rows=locations(x.p).filter(function(z){return z.id!=='field'&&z.status!=='packed'&&z.id!==x.site;});
    function section(permanent){
      var group=rows.filter(function(z){return !!z.permanent===permanent;});
      return group.length?'<div class="party-panel"><h4>'+(permanent?'Известные постоянные места':'Доступные временные лагеря')+'</h4>'+group.map(function(z){
        var abandoned=z.status==='abandoned',label=permanent?'Постоянное место':abandoned?'Оставленное имущество':'Лагерь кампании';
        return '<div class="row"><div class="rm"><b>'+esc(z.name)+'</b><small>'+label+'</small></div>'+btn('campEnter218',permanent?'Войти в место':abandoned?'Вернуться за вещами':'Войти в лагерь',z.id,'',!x.ready)+'</div>';
      }).join('')+'</div>':'';
    }
    return section(false)+section(true);
  }
  A.campEnter218=function(id){var x=campContext(D.cur());if(!x||!x.ready||!mayEnter(x.p,id)||id==='field')return;say(campRun(x,{type:'siteEnter',site:id})?'Переход сохранён или запрошен':'Место недоступно','i');D.render(true);};
  function campLeaveRows221(x,scope,cat){
    if(scope==='personal'){
      if(cat==='vehicles')return arr(x.c.vehicles).map(function(v){var z=vehicleLocation(x.c,v);return {id:v.uid||v.id,name:v.name||D.veh(v.vid)?.n||'Транспорт',qty:1,why:z.site?'Уже оставлен':!z.ready?'Ожидает подтверждения':''};});
      return D.netGearRows(x.c).filter(function(z){var def=D.itemOf(x.c,z.g)||{},container=def.c==='carrier'||def.isContainer||z.g.isContainer||D.isGrav(def);return cat==='stores'?container:!container;}).map(function(z){var g=z.g;return {id:g.uid,name:(D.itemOf(x.c,g)||{}).n||g.id,qty:g.qty,why:D.canLeaveAsset(x.c,g.uid)?'':'Снимите экипировку или освободите связанную запись'};});
    }
    if(!x.r)return [];
    var rows=arr(x.p.storages).filter(function(st){return st.kind!=='site'&&(cat==='items'||!st.campParked221);});
    if(cat==='items')return rows.flatMap(function(st){return arr(st.items).map(function(e){return {id:e.id,storage:st.id,name:itemName(e.bundle)+' · '+st.name,qty:e.bundle.root.qty,why:!partyStoreAccess215(x.p,st,x.c,false,x.npc)||!campStockHere223(st,x.site)?'Вне доступа':campStockRights(x.p,x.did,x.npc?226:x.r.masterBuild,st)};});});
    return rows.filter(function(st){return cat==='vehicles'?!!st.vehicle:!st.vehicle;}).map(function(st){return {id:st.id,name:st.name,qty:1,why:campWholeWhy221(x,st,true)};});
  }
  function campLeaveModal221(scope,cat,prior){var c=D.cur(),x=c&&campContext(c);if(!x||!x.ready||!campActive218(siteRecord(x.p,x.site))||scope==='shared'&&!x.r)return;
    var rows=campLeaveRows221(x,scope,cat);if(blockPC243(c))return;D.ui.campLeave221={hero:c.id,site:x.site,rev:prior?prior.rev:x.p.rev,scope:scope,cat:cat,rows:rows,selected:prior?prior.selected:[]};
    var body='<div class="chs">'+[['items','Предметы'],['vehicles','Транспорт'],['stores','Хранилища']].map(function(z){return btn('campLeaveCategory221',z[1],z[0],cat===z[0]?'aria-pressed="true"':'');}).join('')+'</div><label class="fld">Поиск<input type="search" id="camp-search221" placeholder="Название"></label><div class="camp-choice-list221">'+(rows.map(function(z,i){var old=D.ui.campLeave221.selected.find(a=>a.cat===cat&&a.id===z.id&&a.storage===z.storage);return '<div class="row camp-choice221" data-name="'+esc(z.name.toLocaleLowerCase('ru'))+'"><label class="rm"><input type="checkbox" name="camp-choice221" value="'+i+'"'+(z.why?' disabled':'')+(old?' checked':'')+'> <b>'+esc(z.name)+'</b><small>'+esc(z.why||('Доступно: '+z.qty))+'</small></label>'+(z.qty>1?inp(i===0?'camp-amount221':'camp-amount221-'+i,old?old.qty:1,1,z.qty):'')+'</div>';}).join('')||'<p class="sub">Нет объектов этой категории.</p>')+'</div><p class="sub">Выбор сохраняется между категориями. Целый транспорт и контейнер сохраняют содержимое и собственность.</p>';

    D.modal(D.mh(scope==='personal'?'Оставить личное':'Оставить общее',body,btn('campLeaveConfirm221','Подтвердить','')+btn('mclose','Отмена','')));
  }
  A.campLeaveOpen221=function(id){campLeaveModal221(id==='shared'?'shared':'personal','items');};
  function captureLeave243(t){t.selected=t.selected.filter(a=>a.cat!==t.cat);document.querySelectorAll('input[name="camp-choice221"]:checked').forEach(el=>{var i=Number(el.value),z=t.rows[i],q=z.qty>1?qty(i===0?'camp-amount221':'camp-amount221-'+i):1;t.selected.push(Object.assign({},z,{cat:t.cat,qty:q}));});}
  A.campLeaveCategory221=function(id){var t=D.ui.campLeave221;if(t&&['items','vehicles','stores'].includes(id)){captureLeave243(t);campLeaveModal221(t.scope,id,t);}};
  document.addEventListener('input',function(e){if(e.target.id!=='camp-search221')return;var q=e.target.value.toLocaleLowerCase('ru');document.querySelectorAll('.camp-choice221').forEach(function(row){row.hidden=!row.dataset.name.includes(q);});});
  function leaveOne243(t,c,x,z,q){
    if(t.scope==='personal'){if(t.cat==='vehicles'){D.mc();A.campPark(z.id,{dataset:{park:'true'}});return;}if(t.cat==='stores'&&q!==z.qty)return say('Контейнер переносится целиком','err');if(!D.leaveAsset(c,z.id,q))return say('Не удалось оставить имущество','err');}
    else if(t.cat!=='items'){campWholeCommit221(x,z.id,true);return;}
    else{var cmd={type:'campStockMove218',storage:z.storage,item:z.id,qty:q,to:'camp218',site:x.site,expected:x.p.rev};var ok=x.npc?hostCommand(x.r,MASTER,Object.assign({id:uid(),npc:c.id},cmd))?.ok:queue(x.r,c,cmd);if(!ok)return say('Перемещение отклонено','err');}
    D.mc();D.render(true);
  }
  A.campLeaveConfirm221=function(){var t=D.ui.campLeave221,c=D.cur(),x=c&&campContext(c);if(!t||!x||!x.ready||blockPC243(c)||t.hero!==c.id||t.site!==x.site||t.rev!==x.p.rev)return say('Снимок изменился, откройте заново','err');captureLeave243(t);
    if(!t.selected.length||t.selected.length>30)return say('Выберите от 1 до 30 позиций','err');
    for(var z of t.selected){var live=campLeaveRows221(x,t.scope,z.cat).find(a=>a.id===z.id&&a.storage===z.storage);if(!live||live.why||!positive(z.qty)||z.qty>live.qty||z.cat!=='items'&&z.qty!==live.qty)return say('Проверьте доступ и количество каждой позиции','err');}
    if(t.selected.length===1){var z=t.selected[0];return leaveOne243(Object.assign({},t,{cat:z.cat}),c,x,z,z.qty);}
    var rows=t.selected.map(z=>t.scope==='personal'?(z.cat==='vehicles'?{type:'campVehicle',vehicle:z.id,park:true}:{type:'siteLeave',item:z.id,qty:z.qty}):(z.cat==='items'?{type:'campStockMove218',storage:z.storage,item:z.id,qty:z.qty,to:'camp218'}:{type:'campStoreMove221',storage:z.id,park:true}));
    if(x.r&&!x.npc){if(Number(x.r.masterBuild)<243)return say('Для пакета нужна b243','err');if(!queue(x.r,c,{type:'campLeaveBatch243',site:x.site,expected:x.p.rev,rows:rows}))return; say('Пакет ожидает единой квитанции','i');}
    else {var ok=write(function(){var h=D.get(c.id),r=x.r&&hostRoom(x.r.id),p=r?ensure(r):localPlace(h,true),did='npc:'+h.id;if(!h||r&&p.rev!==x.p.rev)return false;
      for(var row of rows){if(row.type==='siteLeave'){var ext=extract(h,row.item,row.qty,false,true);if(!ext.bundle)return false;if(r){if(stockContainsUid(p,ext.bundle)||stockSize(p)+byteSize(ext.bundle)>140000)return false;var st=personalSite(p,did,h.id,x.site);if(!st){if(p.storages.length>=30)return false;st={id:uid(),name:'Личное имущество · '+h.name+' · '+siteLabel(p,x.site),kind:'site',site:x.site,owner:{did:did,hero:h.id},ownerHidden:true,kg:null,caps:{xs:null,s:null,m:null,l:null,xl:null},items:[]};p.storages.push(st);}st.items.push({id:uid(),bundle:ext.bundle});}else{if(arr(p.assets).length>=100)return false;p.assets=arr(p.assets).concat([{id:uid(),site:x.site,owner:h.id,bundle:ext.bundle}]);}}
        else if(r){var ret=applyHost(p,r,MASTER,Object.assign({},row,{npc:h.id,id:uid(),site:x.site,expected:p.rev}));if(!ret.ok)return false;}
        else if(row.type==='campVehicle'){var v=personalVehicle(h,row.vehicle);if(!v||v.placeSite)return false;v.placeSite=x.site;}else return false;}
      if(r){p.rev++;log(p,r,MASTER,'Пакет оставлен','site',rows.length,null,null,siteLabel(p,x.site),h.name,did);}h.ut=now();return true;});
      if(!ok)return say('Пакет не сохранён; ничего не оставлено','err');if(x.r)campPublish220(x.r,MASTER);say('Все позиции оставлены','ok');}
    D.mc();D.render(true);
  };

  A.campLeaveItem218=function(id){var c=D.cur(),x=c&&campContext(c);if(!x||!x.ready||!campActive218(siteRecord(x.p,x.site)))return;var rows=D.netGearRows(c).filter(function(z){return D.canLeaveAsset(c,z.g.uid);});if(!rows.length){say('Нет доступных вещей для оставления','i');return;}D.ui.campLeave218={hero:c.id,site:x.site};D.modal(D.mh('Оставить личное имущество','<label class="fld">Вещь'+options(rows.map(function(z){return [z.g.uid,((D.itemOf(c,z.g)||{}).n||z.g.id)+' ×'+z.g.qty];}),'camp-leave-item218',id||rows[0].g.uid)+'</label><label class="fld">Количество (весь контейнер — целиком)'+inp('camp-leave-qty218',id?rows.find(function(z){return z.g.uid===id;})?.g.qty||1:1,1)+'</label><p class="sub">Оставляется вне веса героя, право собственности не меняется.</p>',btn('campLeaveCommit218','Оставить','')+btn('mclose','Отмена','')));};
  A.campLeaveCommit218=function(){var t=D.ui.campLeave218,c=D.cur(),x=c&&campContext(c),id=val('camp-leave-item218'),q=qty('camp-leave-qty218');if(!t||!x||!x.ready||t.hero!==c.id||t.site!==x.site||!campActive218(siteRecord(x.p,x.site))||!q)return;say(D.leaveAsset(c,id,q)?'Имущество оставлено или ожидает подтверждения':'Не удалось оставить выбранное количество','i');D.mc();D.render(true);};
  A.campSharedAsk218=function(id,el){
    var c=D.cur(),x=c&&campContext(c),st=x&&x.p&&chest(x.p,el.dataset.storage),item=st&&findStock(x.p,st.id,id);
    if(!x||!x.r||!x.ready||!item||!partyStoreAccess215(x.p,st,c,false,x.npc)||x.site==='field'||!campStockHere223(st,x.site)||campStockRights(x.p,x.did,x.npc?226:x.r.masterBuild,st))return;
    var dest=st.sharedSite218?arr(x.p.storages).filter(function(z){return z.kind!=='site'&&!z.returning&&!campStockRights(x.p,x.did,x.npc?226:x.r.masterBuild,st,z)&&partyStoreAccess215(x.p,z,c,false,x.npc)&&campStockHere223(z,x.site);}).map(function(z){return [z.id,z.name];}):campActive218(siteRecord(x.p,x.site))?[['camp218','Оставленное общее имущество']]:[];
    if(!dest.length){say('Нет доступного назначения на этом месте','err');return;}
    D.ui.campShared218={hero:c.id,site:x.site,rev:x.p.rev,storage:st.id,item:id};D.modal(D.mh('Переместить '+itemName(item.bundle),'<label class="fld">Количество'+inp('camp-stock-qty218',1,1,item.bundle.root.qty)+'</label><label class="fld">Назначение'+options(dest,'camp-stock-dest218',dest[0][0])+'</label><p class="sub">Имущество остаётся общим.</p>',btn('campSharedCommit218','Подтвердить перенос','')+btn('mclose','Отмена','')));};
  A.campSharedTake218=function(id,el){var c=D.cur(),x=c&&campContext(c),st=x&&x.p&&chest(x.p,el.dataset.storage),item=st&&findStock(x.p,st.id,id);
    if(!x||!x.r||!x.ready||!st||!st.sharedSite218||st.site!==x.site||!item||!partyStoreAccess215(x.p,st,c,false,x.npc))return;
    D.ui.campTake218={hero:c.id,site:x.site,rev:x.p.rev,storage:st.id,item:id};
    D.modal(D.mh('Получить '+itemName(item.bundle),'<label class="fld">Количество'+inp('camp-take-qty218',1,1,item.bundle.root.qty)+'</label><p class="sub">Получение по действующим правам. Если места нет, имущество остаётся общим.</p>',btn('campSharedTakeCommit218','Взять / запросить','')+btn('mclose','Отмена','')));
  };
  A.campSharedTakeCommit218=function(){var t=D.ui.campTake218,c=D.cur(),x=c&&campContext(c),q=qty('camp-take-qty218');if(!t||!x||!x.ready||t.hero!==c.id||t.site!==x.site||t.rev!==x.p.rev||!q)return say('Состав или место изменилось, откройте заново','err');
    var cmd={type:'withdraw',kind:'item',storage:t.storage,item:t.item,qty:q};
    if(x.npc){var r=npcTransfer(x.r,c,cmd);say(r.ok?(r.status==='pending'?'Запрос ожидает решения':'Получено'):r.why,r.ok?'ok':'err');}else if(Number(x.r.masterBuild)>=218)queue(x.r,c,cmd);else say('Нужна b218 у мастера','err');D.mc();D.render(true);
  };
  A.campSharedCommit218=function(){var t=D.ui.campShared218,c=D.cur(),x=c&&campContext(c),q=qty('camp-stock-qty218');if(!t||!x||!x.ready||t.hero!==c.id||t.site!==x.site||t.rev!==x.p.rev||!q)return say('Состав или место изменилось, откройте заново','err');var cmd={type:'campStockMove218',storage:t.storage,item:t.item,qty:q,to:val('camp-stock-dest218'),site:x.site,expected:t.rev};if(x.npc){cmd.npc=c.id;cmd.id=uid();say(hostCommand(x.r,MASTER,cmd)?.ok?'Перенос сохранён':'Перенос отклонён','i');}else if(Number(x.r.masterBuild)>=218)queue(x.r,c,cmd);else say('Нужна b218 у мастера','err');D.mc();D.render(true);};
  function campPanel(c){if(!c||!c.locked)return '<p class="sub">Завершите создание персонажа, чтобы разбить лагерь.</p>';var x=campContext(c);D.ui.partyShownReady=x?.r&&!x.npc?{hero:c.id,key:key(x.r),ready:x.ready}:null;if(!x||!x.p)return '<p class="sub">Места кампании: ожидаем актуальный снимок мастера.</p>';var loc=siteRecord(x.p,x.site),assets=campAssets(x),parkable=c.vehicles.filter(function(v){return D.vehicleCargoAvailable(c,v);});
    var w=clockForHero(c),field=x.site==='field',activeCamp=campActive218(loc),people=field?[]:arr(x.p.presence).filter(function(a){return a.site===x.site;}),presence=people.length,scene=sceneFor(c).scene;
    var out='<section class="camp-board215 camp-dashboard215">'+campHead215(REST_MODES[restRules(c).mode])+campClock215(w,'clockHeroOpen215',c.id)+'<div class="party-panel camp-place-card camp-current215"><div class="camp-title215"><span class="camp-icon215">'+campGlyph215(loc)+'</span><div><h3>'+esc(field?'В походе':siteLabel(x.p,x.site))+'</h3><span class="sub">'+esc(loc?CAMP_TYPES[loc.type]||'Место':'Неизвестное место')+(!field&&loc?(loc.permanent?' · постоянное':' · временное'):'')+'</span></div><span class="camp-presence215">'+(x.ready?(field?'Вне лагеря':'● Вы здесь'):'Только просмотр')+'</span></div>';
    out+='<div class="camp-context215">'+(scene&&scene.weather?'<span>'+D.ic('sun215')+esc(scene.weather)+'</span>':'')+(loc&&loc.sleep?'<span>'+D.ic('shield')+esc(loc.sleep)+'</span>':'')+(!field&&loc&&x.r?'<span>'+D.ic('users')+' Присутствуют: '+presence+' · '+esc(people.map(function(a){return a.name||arr(x.p.members).find(function(m){return m.did===a.did&&m.hero===a.hero;})?.name||(a.did==='npc:'+a.hero?(D.get(a.hero)||{}).name:null)||'Участник';}).join(', '))+'</span>':'')+'</div><div class="camp-place-actions215">'+(x.r&&loc&&!field&&loc.creator243&&!loc.creator243.master?btn('campRenameOpen243','Переименовать',loc.id):'')+(!field&&loc?btn('campExit','Выйти','', '',!x.ready):'')+(!field&&activeCamp&&!loc.permanent?btn('campClose','Собрать','', '',!x.ready):'')+'<button type="button" class="btn bo sm" data-a="campOpenDetails215" data-id="camp-place-more215" aria-controls="camp-place-more215" aria-expanded="false">'+D.ic('pin')+' О месте</button></div><details id="camp-place-more215" class="camp-inline215"><summary>Место и переход</summary>'+campInfo(loc)+'<div class="camp-move215">'+options(locations(x.p).filter(function(s){return s.id!=='field'&&(campActive218(s)||s.id===x.site);}).map(function(s){return [s.id,s.name];}),'camp-select',x.site)+btn('campEnter','Зайти','', '',!x.ready)+(!field&&loc?btn('campAbandon','Бросить / уйти','', '',!x.ready):'')+(!x.r&&loc&&!field?btn('campEditOpen','Настроить место',loc.id):'')+'</div></details></div>';
    out+=geoHeroHtml282(x)+lootPanel287(x.p,false)+campAvailable218(x);if(field)out+='<details class="party-panel camp-create215"><summary>'+D.ic('tent215')+' Разбить лагерь / место</summary>'+campForm(false)+btn('campMake','Разбить','', '',!x.ready)+'</details>';
    out+=restPanel(c,x,!activeCamp);if(!activeCamp&&field){out+=scenePanel(c)+'<details class="party-panel camp-clock-details215"'+(w&&w.proposal?' open':'')+'><summary>Игровое время · подробности</summary>'+clockPanel(c,x,false)+'</details></section>';return out;}
    out+='<div class="party-panel camp-assets camp-card215">'+campSection215('bag',activeCamp?'Имущество в лагере':'Оставленное имущество','')+(activeCamp?btn('campLeaveOpen221','Оставить личное','personal','',!x.ready)+(x.r?btn('campLeaveOpen221','Оставить общее','shared','',!x.ready):''):'')+campSharedRows218(x)+'<div class="camp-tiles215"><button type="button" class="camp-tile215" data-a="campOpenDetails215" data-id="camp-assets-more215" aria-controls="camp-assets-more215" aria-expanded="false">'+campTile215('chest215','Оставленное',assets.length+' записей')+'</button><button type="button" class="camp-tile215" data-a="campOpenDetails215" data-id="camp-vehicles-more215" aria-controls="camp-vehicles-more215" aria-expanded="false">'+campTile215('vehicle215','Транспорт',c.vehicles.length+' личн.')+'</button></div><details class="camp-inline215" id="camp-assets-more215"'+(assets.length?' open':'')+'><summary>Оставленное имущество здесь</summary>'+(assets.length?assets.map(function(e){return '<label class="tg row"><input type="checkbox" class="camp-asset" value="'+esc(e.id)+'" checked>'+esc(itemName(e.bundle))+' ×'+e.bundle.root.qty+'</label>';}).join(''):'<p class="sub">Нет оставленных вещей.</p>');
    if(assets.length)out+=options([['','Личные переноски (проверка вместимости)']].concat(parkable.map(function(v){return [v.uid||v.id,v.name||D.veh(v.vid)?.n||'Транспорт'];})),'camp-collect-dest','')+btn('campCollect','Собрать выбранное','', '',!x.ready);
    out+='</details><details id="camp-vehicles-more215" class="camp-inline215"'+(c.vehicles.length?' open':'')+'><summary>Личный транспорт</summary>'+c.vehicles.map(function(v){var z=vehicleLocation(c,v);return '<div class="row"><div class="rm"><b>'+esc(v.name||D.veh(v.vid)?.n||'Транспорт')+'</b><small>'+esc(z.site?siteLabel(x.p,z.site):'С героем')+'</small></div>'+(z.site?btn('campPark','Взять с собой',v.uid||v.id,'data-park="false"',!x.ready||z.pending||z.site!==x.site):'')+'</div>';}).join('')+'</details></div>'+scenePanel(c);
    out+='<details class="party-panel camp-clock-details215"'+(w&&w.proposal?' open':'')+'><summary>Игровое время · подробности</summary>'+clockPanel(c,x,false)+'</details><p class="sub camp-hint215">Контейнер можно оставить через контекстное меню инвентаря.</p></section>';return out;}
  A.campOpenDetails215=function(id){var d=document.getElementById(id);if(d&&d.tagName==='DETAILS'){d.open=!d.open;if(d.open)d.querySelector('summary')?.focus();}};
  document.addEventListener('toggle',function(e){var d=e.target;if(!d||!d.id||!['camp-place-more215','camp-plan-more215','camp-assets-more215','camp-vehicles-more215','camp-master-plan215','party-add-store215'].includes(d.id))return;document.querySelectorAll('[data-a="campOpenDetails215"][data-id="'+d.id+'"]').forEach(function(b){b.setAttribute('aria-expanded',String(d.open));});},true);

  function wreckTabs240(master){var on=(master?D.ui.masterPlaces240:D.ui.places240)==='wrecks';return '<div class="chs" style="display:flex;flex-wrap:wrap" role="group" aria-label="Места">'+btn(master?'wreckMasterTab240':'wreckTab240','Лагеря','camps','aria-pressed="'+!on+'"')+btn(master?'wreckMasterTab240':'wreckTab240','Исследуемые места','wrecks','aria-pressed="'+on+'"')+'</div>';}
  A.wreckTab240=function(id){D.ui.places240=id;D.render(true);};
  A.wreckMasterTab240=function(id){D.ui.masterPlaces240=id;var r=hostRoom(D.ui.campMasterRoom);if(r)refreshCampMaster(r,true);};
  function wreckShown240(p,x){return arr(p.wrecks240).filter(w=>!w.closed&&(!x||!x.npc||w.admitted.some(a=>a.did===x.did&&a.hero===x.c.id)));}
  function wreckLinks240(p,master,x){var list=wreckShown240(p,x);return list.length?'<div class="party-panel"><b>Исследуемые остатки транспорта</b>'+list.map(w=>'<div class="row"><span class="rm">'+esc(w.name)+(w.pending?' · ожидает квитанции':'')+'</span>'+btn(master?'wreckMasterLink240':'wreckLink240','Осмотреть остатки',w.id)+'</div>').join('')+'</div>':'';}
  function wreckFocus240(id){requestAnimationFrame(function(){var card=Array.from(document.querySelectorAll('[data-wreck]')).find(el=>el.dataset.wreck===id&&el.classList.contains('party-panel'));if(card)card.scrollIntoView({block:'nearest'});});}
  A.wreckLink240=function(id){D.ui.tab='camp';D.ui.places240='wrecks';D.ui.wreckFocus240=id;D.render(true);wreckFocus240(id);};
  A.wreckMasterLink240=function(id){var r=garageRoom()||hostRoom(D.ui.campMasterRoom);if(!r)return;D.ui.masterPlaces240='wrecks';D.ui.wreckFocus240=id;A.campMasterOpen(r.id,{dataset:{back:'1'}});wreckFocus240(id);};
  function wreckHeroHtml240(c){var x=campContext(c);if(!x||!x.r||!x.p)return '<p class="sub">Исследуемые места доступны в кампании.</p>';var list=wreckShown240(x.p,x);return '<section class="camp-board215">'+(list.map(function(w){var present=w.people.some(a=>a.did===x.did&&a.hero===c.id),allowed=x.npc?wreckMayTake240(x.p,w,{did:x.did,hero:c.id},true):w.canTake;
    return '<div class="party-panel" data-wreck="'+esc(w.id)+'"><h3>'+esc(w.name)+'</h3><p class="sub">'+esc(siteLabel(x.p,w.site))+' · '+(w.permanent?'постоянное':'временное')+' · Присутствуют: '+esc(w.people.map(a=>a.name).join(', ')||'никого')+'</p>'+(w.pending||w.finishPending?'<p class="rnote">Ожидается автоматическая квитанция. Осмотр пока недоступен.</p>':btn(present?'wreckExit240':'wreckEnter240',present?'Уйти':w.people.length?'Вернуться / осмотреть':'Осмотреть',w.id,'',!x.ready))+(present&&allowed&&!w.pending&&!w.finishPending?arr(w.items).map(e=>'<div class="row" style="flex-wrap:wrap"><span class="rm">'+esc(itemName(e.bundle))+' ×'+e.bundle.root.qty+'</span>'+inp('wreck-qty-'+e.id,1,1,e.bundle.root.qty)+btn('wreckTake240','Взять',e.id,'data-wreck="'+esc(w.id)+'"',!x.ready)+'</div>').join('')||'<p class="sub">Ничего не осталось.</p>':present&&!allowed?'<p class="sub">Получение недоступно по правилам собственности или распорядителя.</p>':'')+'</div>';}).join('')||'<p class="sub">Нет доступных исследуемых мест.</p>')+'</section>';}
  function wreckHeroCmd240(cmd){if(blockPC243(D.cur()))return false;var c=D.cur(),x=c&&campContext(c);if(!x||!x.ready||!x.r)return false;cmd.expected=x.p.rev;if(x.npc){cmd.npc=c.id;cmd.id=uid();var ret=hostCommand(x.r,MASTER,cmd);say(ret?.ok?'Место обновлено':ret?.why||'Операция недоступна',ret?.ok?'ok':'err');D.render(true);return !!ret?.ok;}return queue(x.r,c,cmd);}
  A.wreckEnter240=function(id){wreckHeroCmd240({type:'wreckEnter240',wreck:id});};
  A.wreckExit240=function(id){var x=campContext(D.cur()),w=x&&x.p&&arr(x.p.wrecks240).find(z=>z.id===id);if(!w)return;var cmd={type:'wreckExit240',wreck:id};if(w.people.length===1&&!w.permanent)D.conf('Последний уход','Место и всё незабранное имущество исчезнут. Уйти?','Уйти',function(){var cur=campContext(D.cur());if(cur?.c?.id!==x.c.id||cur?.p?.rev!==x.p.rev)return say('Состав места изменился, проверьте ещё раз','err');wreckHeroCmd240(Object.assign(cmd,{confirm:true}));});else wreckHeroCmd240(cmd);};
  A.wreckTake240=function(id,el){var n=qty('wreck-qty-'+id);if(n)wreckHeroCmd240({type:'wreckTake240',wreck:el.dataset.wreck,item:id,qty:n});};
  function wreckMasterHtml240(r){var p=party(r);return '<section class="camp-board215">'+(wreckShown240(p).map(function(w){return '<div class="party-panel" data-wreck="'+esc(w.id)+'"><h3>'+esc(w.name)+'</h3><p class="sub">'+esc(siteLabel(p,w.site))+' · '+(w.permanent?'постоянное':'временное')+'</p>'+(wreckPending240(p,w)?'<p class="rnote">Ожидается квитанция, закрытие отложено.</p>':'')+'<p>Присутствуют: '+esc(w.people.map(a=>a.name).join(', ')||'никого')+'</p>'+w.people.map(a=>'<div class="row"><span class="rm">'+esc(a.name)+'</span>'+btn('wreckMasterAction240','Снять участника',w.id,'data-action="remove" data-person="'+esc(a.did)+'" data-hero="'+esc(a.hero)+'"')+'</div>').join('')+'<label class="fld">Допустить к осмотру'+options([['','Выберите']].concat(campAudience220(r).filter(a=>!w.admitted.some(z=>wreckKey240(z,a))).map(a=>[JSON.stringify([a.did,a.hero]),a.name])),'wreck-admit-'+w.id,'')+'</label>'+btn('wreckMasterAction240','Допустить',w.id,'data-action="admit"')+'<label class="tg"><input type="checkbox" data-a="wreckMasterAction240" data-action="permanent" data-id="'+esc(w.id)+'" '+(w.permanent?'checked':'')+(w.finishPending?' disabled':'')+'> Оставить постоянным</label>'+btn('wreckMasterAction240','Завершить осмотр',w.id,'data-action="finish"')+(w.permanent?btn('wreckMasterAction240','Удалить место',w.id,'data-action="delete"'):'')+'<p class="sub">'+(w.owner&&w.access!=='shared'?'Личное имущество · '+esc(actorName(r,w.owner.did)):'Общее / предоставленное имущество')+'</p>'+(w.people.length&&!w.pending&&!w.finishPending?'<label class="fld">Выдать присутствующему'+options([['','Выберите']].concat(w.people.filter(a=>wreckMayTake240(p,w,a,true)).map(a=>[JSON.stringify([a.did,a.hero]),a.name])),'wreck-grant-'+w.id,'')+'</label>':'')+w.items.map(e=>'<div class="row" style="flex-wrap:wrap"><span class="rm">'+esc(itemName(e.bundle))+' ×'+e.bundle.root.qty+'</span>'+(w.people.length&&!w.pending&&!w.finishPending?inp('wreck-gqty-'+e.id,1,1,e.bundle.root.qty)+btn('wreckMasterGrant240','Выдать',e.id,'data-wreck="'+esc(w.id)+'"'):'')+'</div>').join('')+'</div>';}).join('')||'<p class="sub">Нет исследуемых мест.</p>')+'</section>';}
  A.wreckMasterAction240=function(id,el){var r=hostRoom(D.ui.campMasterRoom),p=r&&party(r),w=p&&arr(p.wrecks240).find(z=>z.id===id&&!z.closed);if(!w||!canHost())return;var action=el.dataset.action,cmd={type:'wreckMaster240',id:uid(),wreck:id,expected:p.rev,action:action,confirm:true,value:!w.permanent,did:el.dataset.person||'',targetHero:el.dataset.hero||''};if(action==='admit'){try{[cmd.did,cmd.targetHero]=JSON.parse(val('wreck-admit-'+id));}catch(e){return;}}var go=function(){var ret=hostCommand(hostRoom(r.id),MASTER,cmd);say(ret?.ok?'Место обновлено':ret?.why||'Операция недоступна',ret?.ok?'ok':'err');A.campMasterOpen(r.id,{dataset:{back:'1'}});};if(['finish','delete','remove'].includes(action))D.conf('Завершить действие?','При последнем уходе временное место и незабранное имущество исчезнут; постоянное место сохранится, если не выбрано удаление. Ожидающие передачи не удаляются.','Подтвердить',go);else go();};
  A.wreckMasterGrant240=function(id,el){var r=hostRoom(D.ui.campMasterRoom),p=r&&party(r),w=p&&arr(p.wrecks240).find(z=>z.id===el.dataset.wreck&&!z.closed),q=qty('wreck-gqty-'+id),target;try{target=JSON.parse(val('wreck-grant-'+w.id));}catch(e){return say('Выберите присутствующего','err');}if(!canHost()||!w||!q)return;var ret=hostCommand(r,MASTER,{type:'wreckTake240',id:uid(),expected:p.rev,wreck:w.id,item:id,qty:q,targetDid:target[0],targetHero:target[1]});say(ret?.ok?'Выдача сохранена':ret?.why||'Операция недоступна',ret?.ok?'ok':'err');refreshCampMaster(r,true);};
  function wreckDestroyOpen240(r,target,id){if(!canHost()||!r)return;D.ui.partyGarageRoom=r.id;var p=party(r),st=target.kind==='store'&&chest(p,target.id),car,rows,stamp,name;
    if(st){rows=st.items;stamp=wreckStamp240(rows);name=st.vehicle?.name||st.name;}else{var t=masterTarget(r,target);if(!t)return;car=t.c?personalVehicle(t.c,id):getGarage(r,t.did)?.rows.find(v=>v.id===id);if(!car)return;rows=t.c?wreckSource240(car):car.wreckCargo240;stamp=t.c?cargoStamp238(car):car.cargoStamp238;name=car.name;}
    if(!rows||!wreckSourceValid240(rows))return say('Нет полного снимка груза. Уничтожение заблокировано.','err');
    D.ui.wreckDestroy240={room:r.id,target:target,vehicle:id,stamp:stamp,expected:p.rev,rows:retirementUiItems238({items:rows})};
    var html='<p>Транспорт будет уничтожен. Укажите количество уцелевшего в одном месте «'+esc('Остатки '+name)+'». 0 означает уничтожение всего стака. Вложения можно сохранить отдельно.</p>'+rows.map(function(e,i){return '<div class="fld"><label>'+esc(itemName(e.bundle))+' ×'+e.bundle.root.qty+' · Уцелело '+inp('wreck-root-'+i,e.bundle.root.qty,0,e.bundle.root.qty)+'</label>'+retirementTree238(e.bundle).map((z,j)=>'<div class="fld" style="margin-left:'+Math.min(3,z.depth)*6+'px"><label>'+esc(itemName({root:z.g,defs:e.bundle.defs}))+' ×'+z.g.qty+options([['parent','Вместе с предметом'],['vehicle','Сохранить отдельно'],['destroy','Уничтожить отдельно']],'wreck-part-'+i+'-'+j,'parent')+inp('wreck-part-qty-'+i+'-'+j,z.g.qty,1,z.g.qty)+'</label></div>').join('')+'</div>';}).join('');
    D.partyHostModal(D.mh('Уничтожение транспорта',html,btn('wreckDestroyApply240','Проверить и уничтожить','')+btn('partyGarageBack','Отмена','')),true);
  }
  A.wreckSharedDestroy240=function(id){var x=current();if(x?.host)wreckDestroyOpen240(x.r,{kind:'store',id:id},id);};
  A.wreckDestroyOpen240=function(id,el){wreckDestroyOpen240(garageRoom(),{kind:el.dataset.kind,id:el.dataset.person},id);};
  A.wreckDestroyApply240=function(){var z=D.ui.wreckDestroy240,r=z&&hostRoom(z.room);if(!r||!canHost())return;var plan=z.rows.map(function(e,i){var q=Number(val('wreck-root-'+i));return {item:e.id,to:q?'retain':'destroy',qty:q,parts:e.parts.map(function(k,j){var to=val('wreck-part-'+i+'-'+j);return {item:k.id,to:to,qty:to==='destroy'?0:Number(val('wreck-part-qty-'+i+'-'+j))};}).filter(k=>k.to!=='parent')};});if(!remoteCargoPlanValid238(plan))return say('Проверьте количество','err');D.conf('Уничтожить транспорт?','Невыбранное имущество уничтожается необратимо. Уцелевшее будет доступно только после безопасного переноса; игрок не подтверждает решение.','Уничтожить',function(){var ret=hostCommand(hostRoom(r.id),MASTER,{type:'wreckDestroy240',id:uid(),target:z.target,vehicle:z.vehicle,stamp:z.stamp,expected:z.expected,plan:plan,confirm:true});say(ret?.ok?'Операция сохранена':ret?.why||'Операция недоступна',ret?.ok?'ok':'err');if(ret?.ok){D.ui.masterPlaces240='wrecks';A.campMasterOpen(r.id,{dataset:{back:'1'}});}});};

  D.tabs.camp={n:'Места',i:'flame215',cnt:function(){return null;},f:function(c){if(D.pcPlaceBlocked243(c))return D.pcBattleBlockHtml248(c,'Места');return wreckTabs240(false)+(D.ui.places240==='wrecks'?wreckHeroHtml240(c):campPanel(c));}};
  A.campRenameOpen243=function(id){var x=campContext(D.cur()),loc=x&&siteRecord(x.p,id);if(!x||!loc||blockPC243(x.c))return;D.ui.campRename243={hero:x.c.id,site:id,rev:x.p.rev};D.modal(D.mh('Название места','<label class="fld">Название<input id="camp-rename243" maxlength="100" value="'+esc(loc.name)+'"></label>',btn('campRenameSave243','Сохранить','')+btn('mclose','Отмена','')));};
  A.campRenameSave243=function(){var t=D.ui.campRename243,c=D.cur(),x=c&&campContext(c);if(!t||!x||t.hero!==c.id||t.rev!==x.p.rev||x.site!==t.site||blockPC243(c))return;if(campRun(x,{type:'campRename243',site:t.site,name:val('camp-rename243')})){D.mc();D.render(true);}};
  A.campEditOpen=function(id,el){var master=!!(el&&el.dataset&&el.dataset.master),r=master&&hostRoom(D.ui.campMasterRoom),c=!master&&D.cur(),x=c&&campContext(c),loc=arr(r?party(r).locations:x&&x.p&&x.p.locations).find(function(z){return z.id===id;});if(!loc||loc.status==='packed'||!master&&(!x||x.r))return;
    D.ui.campEdit={id:id,master:master,hero:c&&c.id,room:r&&r.id};D.modal(D.mh('План места: '+loc.name,campForm(false,'camp-edit-'),btn('campEditCommit','Сохранить','')+btn('mclose','Отмена','')));
    ['type','name','night','food','supplies','sleep','healing','services'].forEach(function(k){var e=document.getElementById('camp-edit-'+k);if(e&&loc[k]!=null)e.value=loc[k];});var flag=document.getElementById('camp-edit-permanent');if(flag){flag.checked=!!loc.permanent;flag.disabled=true;}
  };
  A.campEditCommit=function(){var m=D.ui.campEdit;if(!m)return;var cmd={type:'campEdit',site:m.id,spec:readCamp('camp-edit-')};if(m.master){campMasterCmd(cmd);return;}var c=D.cur();if(!c||c.id!==m.hero)return;if(campRun(campContext(c),cmd)){D.mc();D.render(true);}else say('План недоступен','err');};
  A.campMake=function(){var x=campContext(D.cur()),spec=readCamp();if(x&&x.r&&!x.npc&&Number(x.r.masterBuild)<220)spec.permanent=false;var ok=campRun(x,{type:'campMake',spec:spec});say(ok?'Место создано или запрос отправлен':'Не удалось создать место','i');D.render(true);};
  A.campEnter=function(){var x=campContext(D.cur());say(campRun(x,{type:'siteEnter',site:val('camp-select')})?'Переход сохранён или запрошен':'Место недоступно','i');D.render(true);};
  A.campExit=function(){var x=campContext(D.cur()),l=x&&x.r&&!x.npc&&local(x.r,false);
    if(l&&l.out.some(function(o){return o.status==='pending'&&o.command.hero===x.c.id&&['siteLeave','campCollect','campVehicle','siteEnter','campAbandon','campStockMove218','campStoreMove221','withdraw','deliveryAck'].includes(o.command.type);})){say('Дождитесь подтверждения операции с местом или имуществом от мастера. Вы пока остаётесь здесь.','i');return;}
    say(campRun(x,{type:'siteEnter',site:'field'})?'Выход сохранён или запрошен':'Выход пока недоступен','i');D.render(true);};
  A.campAbandon=function(){var c=D.cur(),x=campContext(c);if(!x||!x.ready)return;D.conf('Оставить лагерь?','Имущество останется в месте, не на временной земле.','Уйти',function(){say(campRun(campContext(D.get(c.id)),{type:'campAbandon',site:x.site})?'Уход сохранён или запрошен':'Не удалось выйти','i');D.render(true);});};
  A.campClose=function(){
    var x=campContext(D.cur()),ok=campRun(x,{type:'campClose',site:x&&x.site});
    if(!ok)say('Не удалось собрать лагерь: проверьте доступ, участников и имущество','err');
    else say(x.r&&!x.npc?'Запрос на сбор отправлен мастеру':'Лагерь собран');
    D.render(true);
  };
  A.campCollect=function(){var x=campContext(D.cur());if(!x||!x.ready)return;var items=Array.from(document.querySelectorAll('.camp-asset:checked')).map(function(e){return e.value;}),st=x.r&&personalSite(x.p,x.did,x.c.id,x.site);if(!items.length){say('Выберите имущество','err');return;}var dest=val('camp-collect-dest');var ok=campRun(x,{type:'campCollect',site:x.site,storage:st&&st.id,items:items,vehicle:dest});say(ok?'Сбор сохранён или отправлен':'Нет места для всех выбранных вещей','i');D.render(true);};
  A.campPark=function(id,el){var c=D.cur(),x=campContext(c),v=c&&personalVehicle(c,id),park=el.dataset.park==='true';if(!x||!x.ready||!v||blockPC243(c))return;var ok;
    if(!x.r)ok=vehicleParkLocal(c,v,park);
    else if(x.npc)ok=!!hostCommand(x.r,MASTER,{type:'campVehicle',id:uid(),npc:c.id,vehicle:id,park:park,expected:x.p.rev})?.ok;
    else ok=queue(x.r,c,{type:'campVehicle',vehicle:id,park:park,expected:x.p.rev});say(ok?'Размещение изменено или ожидает подтверждения':'Размещение недоступно','i');D.render(true);};
  function campMasterHtml(r){if(D.ui.masterPlaces240==='wrecks')return wreckTabs240(true)+wreckMasterHtml240(r);var p=party(r),sites=locations(p).filter(function(loc){return loc.id==='field'||campActive218(loc);}),ordered=sites.filter(function(z){return z.id!=='field';}).concat(sites.filter(function(z){return z.id==='field';}));
    var cards=ordered.map(function(loc){var people=campPeople220(p,r,loc.id),count=people.length;return '<div class="party-panel camp-place-card camp-current215"><div class="camp-title215"><span class="camp-icon215">'+campGlyph215(loc)+'</span><div><h3>'+esc(loc.id==='field'?'В походе':loc.name)+'</h3><span class="sub">'+esc(CAMP_TYPES[loc.type]||'Место')+(loc.id!=='field'?(loc.permanent?' · постоянное':' · временное'):'')+'</span></div></div><div class="camp-context215"><span>'+D.ic('users')+' Присутствуют: '+count+(count?' · '+esc(people.map(function(x){return x.name;}).join(', ')):'')+'</span><span>'+D.ic('chest215')+' Хранилищ: '+p.storages.filter(function(x){return storeSite(p,r,x)===loc.id;}).length+'</span></div>'+(loc.id!=='field'?'<div class="camp-place-actions215">'+btn('campMasterClose','Собрать лагерь',loc.id,'',!!loc.permanent)+btn(loc.geo282?'geoEditOpen282':'campEditOpen','Место',loc.id,'data-master="1"')+(loc.permanent&&!loc.geo282?btn('campKnowledgeOpen220','Известность',loc.id):'')+btn('campMasterAbandon','Бросить',loc.id,'',!!loc.permanent)+'</div>':'')+'<details class="camp-inline215"><summary>О месте</summary>'+campInfo(loc)+'</details></div>';});
    var s=cards[0]||'',others=cards.length>1?'<details class="party-panel camp-other-sites215"><summary>Другие места · '+(cards.length-1)+'</summary>'+cards.slice(1).join('')+'</details>':'';var packed=locations(p).filter(function(loc){return loc.status==='packed'||loc.status==='abandoned';});return wreckTabs240(true)+'<section class="camp-board215 camp-dashboard215">'+campHead215(REST_MODES[restConfig(p.restRules).mode])+campClock215(p.clock,'clockMasterOpen',r.id)+geoMasterHtml282(r)+preparedListHtml283(r)+lootPanel287({loot287:lootView287(p,r,MASTER)},true)+s+(sites.some(campActive218)?restMasterPanel(r):'')+others+'<details class="party-panel camp-create215"><summary>'+D.ic('tent215')+' Создать типовое или постоянное место</summary>'+campForm(false,'camp-master-')+'<label class="tg"><input type="checkbox" id="camp-master-hidden220"> Скрытое постоянное место (известность настроить отдельно)</label>'+btn('campMasterMake','Создать','')+'</details>'+btn('sceneMasterOpen','Сцена',r.id)+(packed.length?'<details class="party-panel"><summary>Собранные / оставленные места · '+packed.length+'</summary>'+packed.map(function(loc){return '<b>'+esc(loc.name)+'</b>'+campInfo(loc)+(loc.status==='abandoned'?btn('campRetireAsk225','Разобрать оставленный лагерь',loc.id):'');}).join('')+'</details>':'')+'</section>';}
  function geoFields282(p,z,master){
    z=z||{};return '<label class="fld">Название<input id="geo-name282" maxlength="100" value="'+esc(z.name||'')+'"></label><label class="fld">Тип (произвольный)<input id="geo-kind282" maxlength="60" placeholder="Город, таверна, конюшня, область…" value="'+esc(z.kind282||'')+'"></label><label class="fld">Внутри'+options([['','Без родителя']].concat(arr(p.locations).filter(a=>a.geo282&&a.id!==z.id&&!geoPath282(p,a.id)?.some(b=>b.id===z.id)).map(a=>[a.id,geoLabel282(p,a)])),'geo-parent282',z.parent282||'')+'</label>'+(master?'<label class="tg"><input id="geo-hidden282" type="checkbox"'+(z.hidden?' checked':'')+'> Скрыто от игроков</label><label class="tg"><input id="geo-explore282" type="checkbox"'+(z.explore282?' checked':'')+'> Исследуемое место</label>':'')+geoServiceEditHtml289(z);
  }
  function checkButtons291(z,x){return '<div class="compact-grid285">'+z.actions.map(a=>'<div class="party-panel"><b>'+esc(a.name)+'</b><p class="sub">'+esc(checkName285(a.param))+' · '+esc(({ready:'Физический бросок',pending:'Ожидает ведущего',nothing:'Осмотр ничего не дал',success:'Успех',failed:'Неудача'})[a.state])+'</p>'+btn('checkTry285',a.cost?'Повтор за фишку':'Запросить проверку',a.id,'data-site="'+esc(z.site)+'"',!x.ready||a.state==='pending'||a.cost===1&&!(x.c?.res?.ben>0))+'</div>').join('')+'</div>';}
  function geoHeroHtml282(x){
    if(window.SW_CLOUD_RUNTIME)return '';
    var z=geo282(x.p,x.site),rows=arr(x.p.locations).filter(a=>a.geo282),out='<details class="party-panel"><summary>Города, области и вложенные места · '+rows.length+'</summary>'+rows.map(a=>'<div class="row"><span class="rm">'+esc(geoLabel282(x.p,a))+' · '+esc(a.kind282)+'</span>'+btn('campEnter218','Перейти',a.id,'',!x.ready||x.site===a.id||!geoReachable286(x.p,a.id))+(!x.r?btn('geoEditOpen282','Изменить',a.id):'')+'</div>').join('')+(!x.r?btn('geoEditOpen282','Создать место','')+(D.generator284?btn('generatorOpen284','Генератор места','place','data-source="place"'):''):'')+'</details>';
    if(x.r&&!x.npc&&Number(x.r.masterBuild)>=291)out+=arr(x.p.checks285).filter(a=>a.scene291).map(a=>'<details class="party-panel" open><summary>'+esc(a.title)+'</summary>'+checkButtons291(a,x)+'</details>').join('');
    if(z&&x.r&&(x.npc||Number(x.r.masterBuild)>=282)){
      var loot=arr(x.p.storages).filter(st=>st.site===z.id&&st.sharedSite218&&st.accessible!==false&&st.discovery282);
      out+=loot.map(st=>'<div class="party-panel"><h4>'+(st.claim286?'Личный тайник':'Открытая добыча')+'</h4>'+st.items.map(e=>'<div class="row"><span class="rm">'+esc(itemName(e.bundle))+' ×'+e.bundle.root.qty+'</span>'+inp('geo-take-'+e.id,1,1,e.bundle.root.qty)+btn('geoTake282','Получить / запросить',e.id,'data-store="'+esc(st.id)+'"',!x.ready)+'</div>').join('')+(st.claim286?btn('lootOfferOpen287','Предложить выбранный остаток',st.id,'',!x.ready):'')+'</div>').join('');

      if(x.npc)return out;
      if(Number(x.r.masterBuild)>=285&&z){
        var acts=arr(x.p.checks285).find(a=>a.site===z.id)?.actions||[];
        return out+'<details class="party-panel" open><summary>Проверки места</summary><div class="compact-grid285">'+acts.map(a=>'<div class="party-panel"><b>'+esc(a.name)+'</b><p class="sub">'+esc(checkName285(a.param))+' · '+esc(({ready:'Физический бросок',pending:'Ожидает ведущего',nothing:'Осмотр ничего не дал',success:'Успех',failed:'Неудача'})[a.state])+'</p>'+btn('checkTry285',a.cost?'Повтор за фишку':'Запросить проверку',a.id,'data-site="'+esc(z.id)+'"',!x.ready||a.state==='pending'||a.cost===1&&!(x.c?.res?.ben>0))+'</div>').join('')+'</div></details>';
      }
      if(!z?.explore282)return out;
      var a=arr(x.p.search282).find(a=>a.site===z.id);
      out+='<div class="party-panel"><h4>Осмотр места</h4><p class="sub">Проверка Внимания за столом; результат подтверждает ведущий.</p>'+(a?'<p>'+esc(({pending:'Ожидает решения ведущего',success:'Успех',failed:'Попытка использована'})[a.status]||'Попытка использована')+'</p>':btn('geoSearch282','Проверка Внимания',z.id,'',!x.ready))+'</div>';
    }return out;
  }
  function geoMasterHtml282(r){
    if(window.SW_CLOUD_RUNTIME)return '';
    var p=party(r),rows=arr(p.locations).filter(z=>z.geo282);
    return '<details class="party-panel"><summary>Города, области, исследуемые места · '+rows.length+'</summary>'+btn('geoEditOpen282','Создать место','','data-master="1"')+(D.generator284?btn('generatorOpen284','Генератор места','place','data-room="'+esc(r.id)+'" data-source="place"'):'')+rows.map(z=>'<div class="party-panel"><b>'+esc(geoLabel282(p,z))+'</b><p class="sub">'+esc(z.kind282)+' · '+(publicGeo282(p,z.id)?geoReachable286(p,z.id)?'Открыто':'Известно · закрыто':'Скрыто')+'</p>'+btn('geoEditOpen282','Изменить',z.id,'data-master="1"')+btn('checkOpen285','Проверки',z.id)+(publicGeo282(p,z.id)?btn('geoAccess286',z.closed286?'Открыть доступ':'Закрыть доступ',z.id,'data-closed="'+(z.closed286?'0':'1')+'"'):'')+(z.explore282?btn('geoLootOpen282','Добыча',z.id):'')+'</div>').join('')+'<h4>Полные NPC: место / сопровождение</h4>'+arr(D.S.chars).filter(c=>placeRoom(c)===r).map(c=>{var f=arr(p.follow282).find(a=>!a.stat&&a.npc===c.id);return '<div class="party-panel"><b>'+esc(c.name)+'</b>'+options(locations(p).filter(z=>mayEnter(p,z.id)).map(z=>['site:'+z.id,geoLabel282(p,z)]).concat(arr(r.players).filter(m=>m.heroId&&!m.kicked).map(m=>['did:'+m.did,'Следовать за '+actorName(r,m.did)])),'geo-npc-'+c.id,f?'did:'+f.did:'site:'+present(p,'npc:'+c.id,c.id))+btn('geoFollowSave282','Назначить',c.id)+btn('geoNpcReveal286',npcPrivate286(p,'npc:'+c.id,c.id)?'Показать':'Скрыть размещение',c.id,'data-visible="'+(npcPrivate286(p,'npc:'+c.id,c.id)?'1':'0')+'"')+'</div>';}).join('')+'<h4>Статблоки NPC · местоположение только ведущему</h4>'+arr(r.npcs).filter(n=>statNpc284(r,n.id)).map(n=>{var f=arr(p.follow282).find(a=>a.stat&&a.npc===n.id);return '<div class="party-panel"><b>'+esc(n.fighter.name)+'</b>'+options(locations(p).filter(z=>mayEnter(p,z.id)).map(z=>['site:'+z.id,geoLabel282(p,z)]).concat(arr(r.players).filter(m=>m.heroId&&!m.kicked).map(m=>['did:'+m.did,'Следовать за '+actorName(r,m.did)])),'geo-stat-'+n.id,f?'did:'+f.did:'site:'+present(p,'statnpc:'+n.id,n.id))+btn('geoFollowSave282','Назначить',n.id,'data-stat="1"')+btn('geoNpcReveal286',npcShown286(p,'statnpc:'+n.id,n.id)?'Скрыть размещение':'Показать',n.id,'data-stat="1" data-visible="'+(npcShown286(p,'statnpc:'+n.id,n.id)?'0':'1')+'"')+'</div>';}).join('')+'</details>';
  }
  D.geoNpcRemoved284=function(r,n){
    if(window.SW_CLOUD_RUNTIME||!r||!n||n.heroId)return;
    var p=party(r),did='statnpc:'+n.id,old=present(p,did,n.id);
    if(!arr(p.presence).some(a=>a.did===did)&&!arr(p.follow282).some(f=>f.stat&&f.npc===n.id))return;
    p.npcPrivacy286=arr(p.npcPrivacy286).filter(a=>a.did!==did);p.presence=arr(p.presence).filter(a=>a.did!==did);p.follow282=arr(p.follow282).filter(f=>!f.stat||f.npc!==n.id);
    retireCamp218(p,r,old,false);p.rev++;
  };
  function geoServiceEditHtml289(z){
    var a=z.place289;return '<details class="party-panel"'+(a?' open':'')+'><summary>Описание и услуги</summary><label class="tg"><input type="checkbox" id="geo289-enabled"'+(a?' checked':'')+'> Настраиваемое заведение</label><label class="fld">Описание для игроков<textarea id="geo289-description" maxlength="1000">'+esc(a?.description||'')+'</textarea></label><label class="fld">Идея NPC (только ведущему, не создаётся автоматически)<input id="geo289-npcIdea" maxlength="200" value="'+esc(a?.npcIdea||'')+'"></label>'+(a?.level294?'<label class="fld">Уровень заведения'+options([['economy','Эконом'],['standard','Обычное'],['premium','Высокий']], 'geo289-level',a.level294)+'</label>':'')+placeServiceHtml289(a,'geo289-')+btn('geoServiceAdd289','Добавить услугу','')+'</details>';
  }
  function geoRead289(t){
    var z=t.draft;Object.assign(z,{name:val('geo-name282'),kind282:val('geo-kind282'),parent282:val('geo-parent282'),hidden:D.chk('geo-hidden282'),explore282:D.chk('geo-explore282')});
    if(D.chk('geo289-enabled')||z.place289){var a=z.place289||{services:[]};a.description=val('geo289-description');a.npcIdea=val('geo289-npcIdea');if(document.getElementById('geo289-level'))a.level294=val('geo289-level');a.services=arr(a.services).map((s,i)=>({...s,kind:val('geo289-kind-'+i),name:val('geo289-name-'+i),note:val('geo289-note-'+i),price:val('geo289-price-'+i)===''?null:Number(val('geo289-price-'+i))}));z.place289=a;}
    return z;
  }
  function geoRender289(t){var r=t.room&&hostRoom(t.room),c=!r&&D.cur(),x=c&&campContext(c),p=r?party(r):x?.p;if(!p)return;D.modal(D.mh('Место',geoFields282(p,t.draft,!!r),btn('geoEditSave282','Сохранить','')+btn('mclose','Отмена','')));}
  A.geoServiceAdd289=function(){var t=D.ui.geo282;if(!t||window.SW_CLOUD_RUNTIME)return;geoRead289(t);var a=t.draft.place289||(t.draft.place289={description:val('geo289-description'),npcIdea:val('geo289-npcIdea'),services:[]});if(a.services.length>=24)return;a.services.push({id:uid(),kind:'other',name:'Услуга',note:'',price:null,source:''});geoRender289(t);};
  A.geoServiceRemove289=function(id){var t=D.ui.geo282;if(!t||window.SW_CLOUD_RUNTIME)return;geoRead289(t);t.draft.place289?.services.splice(Number(id),1);geoRender289(t);};
  D.geoImport289=function(rid,p){
    if(window.SW_CLOUD_RUNTIME||!D.generator284?.valid('place',p))return false;
    var r=rid&&hostRoom(rid),x=!rid&&campContext(D.cur()),state=r?party(r):x&&!x.r&&x.p;
    if(!state||rid&&!canHost())return false;if(r)D.ui.campMasterRoom=r.id;
    var spec=placeServiceSpec289({description:p.description,npcIdea:p.npcIdea,services:p.services289,level294:p.level294,theme294:p.theme294});if(!spec)return false;
    D.ui.geo282={id:'',room:r?.id,hero:x?.c?.id,rev:state.rev,draft:{name:p.title,kind282:p.kind,parent282:'',hidden:false,explore282:false,place289:spec}};
    geoRender289(D.ui.geo282);return true;
  };
  A.geoEditOpen282=function(id,el){if(window.SW_CLOUD_RUNTIME)return;var master=el?.dataset?.master==='1',r=master&&hostRoom(D.ui.campMasterRoom),x=!master&&campContext(D.cur()),p=r?party(r):x&&!x.r&&x.p;if(!p||master&&!canHost())return;var z=id&&geo282(p,id);if(id&&!z)return;
    D.ui.geo282={id:id||'',room:r&&r.id,hero:x?.c?.id,rev:p.rev,draft:z?cp(z):{}};geoRender289(D.ui.geo282);
  };
  A.geoEditSave282=function(){var t=D.ui.geo282;if(!t||window.SW_CLOUD_RUNTIME)return;var d=geoRead289(t),cmd={type:t.id?'geoEdit282':'geoCreate282',site:t.id,name:d.name,kind282:d.kind282,parent282:d.parent282,hidden:!!d.hidden,explore:!!d.explore282,...(d.place289?{place289:d.place289}:{})};
    if(t.room){if(campMasterCmd(Object.assign(cmd,{expected:t.rev})))D.ui.geo282=null;}
    else{var c=D.cur();if(c?.id===t.hero&&D.localCampAction(c,cmd)){D.ui.geo282=null;D.mc();D.render(true);}else say('Проверьте место','err');}
  };
  A.geoFollowSave282=function(id,el){var stat=el?.dataset?.stat==='1',r=hostRoom(D.ui.campMasterRoom),v=val((stat?'geo-stat-':'geo-npc-')+id);if(!r||!canHost()||window.SW_CLOUD_RUNTIME)return;var m=v.startsWith('did:')&&member(r,v.slice(4));campMasterCmd({type:'geoFollow282',npc:id,stat:stat,did:m?m.did:'',targetHero:m?m.heroId:'',site:v.startsWith('site:')?v.slice(5):''});};
  A.geoTake282=function(id,el){var x=campContext(D.cur()),st=x?.p?.storages?.find(s=>s.id===el.dataset.store&&s.discovery282&&s.site===x.site&&s.accessible!==false),n=qty('geo-take-'+id);if(!x?.r||!st||!n||window.SW_CLOUD_RUNTIME)return;var cmd={type:'withdraw',kind:'item',qty:n,storage:st.id,item:id};if(x.npc){var ret=npcTransfer(x.r,x.c,cmd);say(ret.ok?'Получение / запрос сохранены':ret.why,ret.ok?'ok':'err');}else queue(x.r,x.c,cmd);D.render(true);};
  A.geoSearch282=function(id){var x=campContext(D.cur());if(!x?.r||x.npc||!x.ready||window.SW_CLOUD_RUNTIME)return;campRun(x,{type:'geoSearch282',site:id});D.render(true);};
  function geoLootHtml282(r,z){
    var p=party(r),groups=geoDrafts282(p).filter(g=>g.site===z.id),attempts=geoAttempts282(p).filter(a=>a.site===z.id&&a.status==='pending');
    return '<p class="sub">Никаких покупок. Скрытая группа не отправляется игрокам до раскрытия. Для собственного предмета сначала создайте определение в обычном редакторе лавки.</p><label class="fld">Название группы<input id="geo-loot-name282" maxlength="100" value="Находка"></label><label class="fld">Предмет'+options(D.GEAR().map(g=>[g.id,g.n]),'geo-loot-item282','')+'</label><label class="fld">Количество '+inp('geo-loot-qty282',1,1,100)+'</label><label class="tg"><input type="checkbox" id="geo-loot-hidden282" checked> Скрытая группа</label><label class="tg"><input type="checkbox" id="geo-loot-private286"> Личный тайник (после полного доступа)</label>'+options([['','Этап полного доступа']].concat(checkConfig285(p,z.id).steps.filter(a=>!a.hidden).map(a=>[a.id,a.name])),'geo-loot-access286','')+options([['','Новая группа']].concat(groups.filter(g=>!g.opened&&g.hidden).map(g=>[g.id,'Дополнить: '+g.name])),'geo-loot-group282','')+btn('geoLootAdd282','Добавить',z.id)+(!window.SW_CLOUD_RUNTIME&&D.generator284?btn('generatorOpen284','Генератор добычи','treasure','data-source="discovery" data-room="'+esc(r.id)+'" data-site="'+esc(z.id)+'"'):'')+groups.map(g=>'<div class="row"><span class="rm">'+esc(g.name)+' · '+(g.opened?(g.claim286?'Личный тайник выдан':'Раскрыто'):g.bundles.map(b=>esc(itemName(b))+' ×'+b.root.qty).join(', '))+'</span>'+(!g.opened&&!g.private286?btn('geoReveal282','Открыть всем',g.id,'data-site="'+esc(z.id)+'"',!publicGeo282(p,z.id)):'')+'</div>').join('')+attempts.map(a=>'<div class="party-panel"><b>'+esc(actorName(r,a.did))+' · Внимание</b>'+options([['','Выберите группу']].concat(groups.filter(g=>!g.opened).map(g=>[g.id,g.name])),'geo-result-'+a.id,'')+btn('geoJudge282','Успех',a.id,'data-site="'+esc(z.id)+'" data-success="1"')+btn('geoJudge282','Неудача',a.id,'data-site="'+esc(z.id)+'"')+'</div>').join('');
  }
  A.geoLootOpen282=function(id){var r=hostRoom(D.ui.campMasterRoom),z=r&&geo282(party(r),id);if(!z?.explore282||!canHost()||window.SW_CLOUD_RUNTIME)return;D.partyHostModal(D.mh('Добыча · '+z.name,geoLootHtml282(r,z),btn('campMasterOpen','Назад',r.id,'data-back="1"')),true);};
  function geoLootCmd282(cmd){var r=hostRoom(D.ui.campMasterRoom);if(!r||!canHost()||window.SW_CLOUD_RUNTIME)return;var ret=hostCommand(r,MASTER,Object.assign({id:uid(),expected:party(r).rev},cmd));say(ret?.ok?'Сохранено':ret?.why||'Операция недоступна',ret?.ok?'ok':'err');if(ret?.ok)A.geoLootOpen282(cmd.site);}
  D.discoveryImport284=function(rid,site,p){
    var r=hostRoom(rid),z=r&&geo282(party(r),site);
    if(window.SW_CLOUD_RUNTIME||!canHost()||!z?.explore282||!D.generator284?.valid('treasure',p))return false;
    D.ui.campMasterRoom=rid;A.geoLootOpen282(site);
    var it=document.getElementById('geo-loot-item282'),q=document.getElementById('geo-loot-qty282'),n=document.getElementById('geo-loot-name282');
    if(!it||!q||!n)return false;it.value=p.item;q.value=String(p.qty);n.value=(p.description||D.gd(p.item).n).slice(0,100);return true;
  };
  A.geoLootAdd282=function(id){geoLootCmd282({type:'geoLoot282',site:id,group:val('geo-loot-group282'),name:val('geo-loot-name282'),item:val('geo-loot-item282'),qty:qty('geo-loot-qty282'),hidden:D.chk('geo-loot-hidden282'),private286:D.chk('geo-loot-private286'),accessStep286:val('geo-loot-access286')});};
  A.geoReveal282=function(id,el){geoLootCmd282({type:'geoReveal282',group:id,site:el.dataset.site});};
  A.geoJudge282=function(id,el){geoLootCmd282({type:'geoJudge282',site:el.dataset.site,attempt:id,success:el.dataset.success==='1',group:val('geo-result-'+id)});};
  function checkMasterHtml285(r,z){
    var p=party(r),cfg=checkConfig285(p,z.id),steps=cfg.steps,rows=checkRows285(p).filter(a=>a.site===z.id),pending=rows.filter(a=>a.status==='pending'),u=D.ui.checkEdit285;
    var edit=u&&u.site===z.id?u.steps:steps,params=D.AT.map(a=>['attr:'+a.id,a.n]).concat(D.SS.map(a=>[a.id,a.n]));
    return '<p class="sub">Сложности и скрытые этапы видны только ведущему. Физические броски подтверждает ведущий.</p><label class="fld">Бесплатно на проверку'+inp('check-free285',u?.free??cfg.free,0,20)+'</label><div class="compact-grid285">'+edit.map((a,i)=>'<details class="party-panel"><summary>'+esc(a.name||'Новый этап')+'</summary><label class="fld">Название<input id="check-name-'+i+'" value="'+esc(a.name)+'" maxlength="100"></label>'+options(params,'check-param-'+i,a.param)+'<label class="fld">Сложность'+inp('check-dc-'+i,a.dc,1,1000)+'</label><label class="fld">Модификатор'+inp('check-mod-'+i,a.mod,-100,100)+'</label><label class="fld">Попытки (-1 = общие)'+inp('check-allow-'+i,a.free??-1,-1,20)+'</label><label class="tg"><input type="checkbox" id="check-hide-'+i+'"'+(a.hidden?' checked':'')+'> Скрытый осмотр</label>'+options([['','Без условия']].concat(edit.slice(0,i).map(z=>[z.id,z.name])),'check-after-'+i,a.after)+options([['success','После успеха'],['failure','После неудачи']],'check-when-'+i,a.when)+btn('checkMove285','↑',String(i),'data-dir="-1"',i===0)+btn('checkMove285','↓',String(i),'data-dir="1"',i===edit.length-1)+btn('checkDelete285','Удалить',String(i))+'</details>').join('')+'</div>'+btn('checkAdd285','Добавить этап',z.id,'',edit.length>=20)+btn('checkSave285','Сохранить',z.id,'',pending.length>0)+checkJournalHtml285(r,z)+trapHtml285(r,z)+geoGroupHtml286(r,z);
  }
  function checkJournalHtml285(r,z){
    var p=party(r),steps=checkConfig285(p,z.id).steps,rows=checkRows285(p).filter(a=>a.site===z.id),pending=rows.filter(a=>a.status==='pending');
    return '<details id="check-journal285" data-rev="'+p.rev+'" class="party-panel"'+(pending.length?' open':'')+'><summary>Журнал · ожидают '+pending.length+'</summary>'+rows.slice(-80).reverse().map(a=>'<div class="party-panel"><b>'+esc(actorName(r,a.did))+' · '+esc(checkName285(a.param))+'</b><p class="sub">'+esc(a.cost?'Фишка':'Бесплатно')+' · '+esc(a.status)+' · сложность '+a.dc+' / мод. '+a.mod+(a.roll!==undefined?' · бросок '+a.roll:'')+'</p>'+(a.status==='pending'?(a.action==='look'?options([['','Нейтральный осмотр']].concat(steps.filter(s=>s.hidden).map(s=>[s.id,s.name])),'check-step-'+a.id,''):'')+inp('check-roll-'+a.id,4,-10000,10000)+options([['','Без находки']].concat(geoDrafts282(p).filter(g=>g.site===z.id&&!g.opened).map(g=>[g.id,g.name])),'check-group-'+a.id,'')+btn('checkJudge285','Успех',a.id,'data-success="1"')+btn('checkJudge285','Неудача',a.id):'')+'</div>').join('')+'</details>';
  }
  function checkRefresh285(r){var u=D.ui.checkEdit285,el=document.getElementById('check-journal285'),z=u&&u.room===r.id&&(geo282(party(r),u.site)||checkRun291(party(r),u.site));
    if(!el||!z||document.activeElement&&el.contains?.(document.activeElement)&&['INPUT','SELECT','TEXTAREA'].includes(document.activeElement.tagName))return;
    if(el.dataset.rev===String(party(r).rev))return;el.outerHTML=checkJournalHtml285(r,z);
  }
  function trapHtml285(r,z){
    var p=party(r),cfg=checkConfig285(p,z.id),all=trapsAt292(p,z.id),choice=D.ui.trapEdit292?.site===z.id?D.ui.trapEdit292.id:undefined,t=(choice==='new'?null:trapConfig285(p,z.id,choice))||{trigger:'look',on:'any',target:'opener',damageMode:'none',damage:0,ap:0,dice:'2d6',saveDc:4,signal:'',loss:[],targets:[]};
    var id=choice==='new'||!all.length?'new':trapKey292(t),steps=cfg.steps.map(a=>[a.id,a.name]),events=trapEvents285(p).filter(a=>a.site===z.id),bundles=geoDrafts282(p).filter(g=>g.site===z.id&&g.hidden&&!g.opened).flatMap(g=>g.bundles);
    var chk=(id,label,v)=>'<label class="tg"><input type="checkbox" id="'+esc(id)+'"'+(v?' checked':'')+'> '+esc(label)+'</label>';
    return '<details class="party-panel" open><summary>Ловушки · '+all.length+'</summary><div class="compact-grid285">'+all.map(a=>'<div class="party-panel"><b>'+esc(a.title292||'Ловушка')+'</b><p class="sub">'+(a.disarmed?'Обезврежена':a.fired?'Сработала':'Готова')+'</p>'+btn('trapSelect292','Настроить',trapKey292(a))+(a.mode292==='rearm'&&(a.fired||a.disarmed)?btn('trapRearm292','Взвести',trapKey292(a)):'')+'</div>').join('')+btn('trapSelect292','Новая ловушка','new','',all.length>=10)+'</div><details class="party-panel"><summary>Ловушка / сигнал · '+(t.disarmed?'обезврежена':t.fired?'срабатывала':t.enabled?'настроена':'нет')+'</summary>'+'<label class="fld">Название<input id="trap-title292" maxlength="100" value="'+esc(t.title292||'Ловушка')+'"></label>'+chk('trap-enabled285','Включена',t.enabled)+options([['once','Одноразовая'],['repeat','Многократная'],['rearm','Повторно взводимая']],'trap-mode292',t.mode292||(t.repeat?'repeat':'once'))+options([['look','Осмотр']].concat(steps),'trap-trigger285',t.trigger)+options([['any','Любой итог'],['success','Успех'],['failure','Неудача']],'trap-on285',t.on)+ '<label class="fld">Обнаружение'+options([['','Без отдельного этапа']].concat(cfg.steps.filter(a=>a.hidden).map(a=>[a.id,a.name])),'trap-detect285',t.detect||'')+'</label><label class="fld">Обезвреживание'+options([['','Нет']].concat(steps),'trap-disarm285',t.disarm||'')+'</label>'+options([['none','Без урона'],['fixed','Фиксированный'],['dice','Физические кубики']],'trap-mode285',t.damageMode)+inp('trap-damage285',t.damage,0,10000)+'<input id="trap-dice285" value="'+esc(t.dice)+'" maxlength="40" style="max-width:100%"><label class="fld">ББ'+inp('trap-ap285',t.ap,0,1000)+'</label>'+options([['opener','Вскрывающий'],['group','Все присутствующие игроки'],['selected','Выбранные игроки']],'trap-target285',t.target)+arr(r.players).filter(m=>!m.kicked&&m.heroId).map(m=>chk('trap-target-'+m.did,actorName(r,m.did),t.targets.includes(m.did))).join('')+'<label class="fld">Спасбросок (успешный отменяет урон)'+options([['','Нет']].concat(D.AT.map(a=>['attr:'+a.id,a.n]),D.SS.map(a=>[a.id,a.n])),'trap-save285',t.save||'')+'</label>'+inp('trap-save-dc285',t.saveDc,1,1000)+'<details><summary>Дополнительные состояния</summary>'+chk('trap-shock292','Шок',t.effect292?.shock)+ '<label class="fld">Усталость'+inp('trap-fatigue292',t.effect292?.fatigue||0,0,2)+'</label>'+D.trapStates292().map(k=>chk('trap-state-'+k,D.stateDef(k).n,t.effect292?.states?.includes(k))).join('')+'</details><label class="fld">Сигнал ведущему<input id="trap-signal285" maxlength="240" value="'+esc(t.signal)+'"></label>'+options([['','Без боевой сцены']].concat(preparedRows283(p).map(t=>[t.id,t.title])),'trap-template285',t.template||'')+chk('trap-virtual292','Виртуальные карты при подготовке',t.virtual292)+'<details><summary>Уничтожить выбранные приватные позиции при срабатывании</summary>'+bundles.map(b=>'<label class="fld">'+esc(itemName(b)+' ×'+b.root.qty)+inp('trap-loss-qty-'+b.root.uid,t.loss.includes(b.root.uid)?b.root.qty:arr(t.lossQty292).find(x=>x.uid===b.root.uid)?.qty||0,0,b.root.qty)+'</label>').join('')+'</details>'+btn('trapSave285','Сохранить ловушку',z.id,'data-trap=+esc(id)+')+'</details><details class="party-panel"'+(events.some(a=>a.damageStatus==='pending'||a.launchStatus==='pending')?' open':'')+'><summary>Срабатывания · '+events.length+'</summary>'+events.slice(-40).reverse().map(e=>'<div class="party-panel"><b>'+esc(e.signal||'Срабатывание')+'</b><p class="sub">'+esc(e.targets.map(t=>t.name).join(', '))+' · '+esc(e.damageStatus)+(arr(e.damageIds).length?' · '+arr(r.battleDamageRequests).filter(d=>arr(e.damageIds).includes(d.id)).map(d=>esc(d.status)).join(', '):'')+' · '+esc(e.launchStatus)+'</p>'+e.loss.map(l=>'<p class="sub">Утрачено: '+esc(l.name)+' ×'+l.qty+' · '+esc(l.uid)+'</p>').join('')+(e.damageStatus==='pending'?(e.effect292?'<p class="sub">Дополнительно: '+esc([e.effect292.shock?'Шок':'',e.effect292.fatigue?'Усталость +'+e.effect292.fatigue:'',...e.effect292.states.map(k=>D.stateDef(k).n)].filter(Boolean).join(', '))+'</p>':'')+(e.save?'<p>'+esc(checkName285(e.save))+' · сложность '+e.saveDc+'; отметьте успешные физические спасброски.</p>'+e.targets.map(t=>chk('trap-saved-'+e.id+'-'+t.did,t.name,false)).join(''):'')+inp('trap-total-'+e.id,e.damageMode==='fixed'?e.damage:0,0,e.damageMode==='none'?0:10000)+(e.damageMode==='dice'?'<p class="sub">Бросьте '+esc(e.dice)+' за столом и введите итог.</p>':'')+btn('trapApply285','Передать урон',e.id):'')+(e.launchStatus==='pending'?'<p class="sub">Запуск отложен: '+esc(e.launchWhy||'Текущий бой должен завершиться; затем выберите карты обычным способом.')+'</p>'+btn('trapLaunch285','Подготовить бой',e.id,'',!!r.battleRound):e.launchStatus==='cards'?'<p class="sub">Сцена подготовлена; выберите карты и начните бой обычной командой.</p>':'')+'</div>').join('')+'</details></details>';
  }
  A.trapSelect292=function(id){var x=checkEditor285();if(!x)return;D.ui.trapEdit292={site:x.z.id,id};A.checkOpen285(x.z.id);};
  A.trapRearm292=function(id){var x=checkEditor285();if(!x)return;D.conf('Взвести ловушку?','Старые результаты остаются в журнале.','Взвести',()=>{var ret=hostCommand(x.r,MASTER,{type:'trapRearm292',id:uid(),expected:party(x.r).rev,site:x.z.id,trapId:id});say(ret?.ok?'Ловушка взведена':ret?.why||'Недоступно',ret?.ok?'ok':'err');if(ret?.ok)A.checkOpen285(x.z.id);});};
  A.trapSave285=function(id,el){var x=checkEditor285();if(!x)return;var p=party(x.r),t={enabled:D.chk('trap-enabled285'),repeat:val('trap-mode292')==='repeat',mode292:val('trap-mode292'),title292:val('trap-title292'),virtual292:D.chk('trap-virtual292'),effect292:{damage:val('trap-mode285')!=='none',shock:D.chk('trap-shock292'),fatigue:Number(val('trap-fatigue292')),states:D.trapStates292().filter(k=>D.chk('trap-state-'+k))},trigger:val('trap-trigger285'),on:val('trap-on285'),disarm:val('trap-disarm285'),detect:val('trap-detect285'),damageMode:val('trap-mode285'),damage:Number(val('trap-damage285')),dice:val('trap-dice285'),ap:Number(val('trap-ap285')),target:val('trap-target285'),targets:arr(x.r.players).filter(m=>D.chk('trap-target-'+m.did)).map(m=>m.did),save:val('trap-save285'),saveDc:Number(val('trap-save-dc285')),signal:val('trap-signal285'),template:val('trap-template285'),loss:[],lossQty292:geoDrafts282(p).filter(g=>g.site===x.z.id&&!g.opened&&g.hidden).flatMap(g=>g.bundles).map(b=>({uid:b.root.uid,qty:Number(val('trap-loss-qty-'+b.root.uid))})).filter(a=>a.qty>0)};
    var ret=hostCommand(x.r,MASTER,{type:'trapConfig285',id:uid(),expected:x.u.rev,site:x.z.id,trapId:el?.dataset.trap,trap:t});say(ret?.ok?'Ловушка сохранена':ret?.why||'Не сохранено',ret?.ok?'ok':'err');if(ret?.ok){D.ui.trapEdit292=null;A.checkOpen285(x.z.id);}};
  A.trapApply285=function(id){var x=checkEditor285(),e=x&&trapEvents285(party(x.r)).find(a=>a.id===id);if(!e)return;var ret=hostCommand(x.r,MASTER,{type:'trapDamage285',id:uid(),expected:party(x.r).rev,site:x.z.id,event:id,damage:Number(val('trap-total-'+id)),saved:e.save?e.targets.filter(t=>D.chk('trap-saved-'+id+'-'+t.did)).map(t=>t.did):[]});say(ret?.ok?'Урон передан':ret?.why||'Не передан',ret?.ok?'ok':'err');if(ret?.ok)A.checkOpen285(x.z.id);};
  A.trapLaunch285=function(id){var x=checkEditor285();if(!x)return;var rev=party(x.r).rev;D.conf('Подготовить бой по сигналу?','Текущий бой не будет удалён. При конфликте завершите его штатно.','Подготовить',()=>{var ret=hostCommand(x.r,MASTER,{type:'trapLaunch285',id:uid(),expected:rev,site:x.z.id,event:id});say(ret?.ok?'Сцена подготовлена, выберите карты':ret?.why||'Запуск недоступен',ret?.ok?'ok':'err');if(ret?.ok)A.checkOpen285(x.z.id);});};
  function geoGroupHtml286(r,z){
    var p=party(r),cfg=checkConfig285(p,z.id),groups=arr(p.geoGroups286).filter(a=>a.source===z.id);
    return '<details class="party-panel"><summary>Группы обнаружения</summary><p class="sub">Успех выбранной проверки открывает перечисленные места всем. Независимые скрытые тайники остаются скрыты.</p>'+cfg.steps.map(a=>'<details class="party-panel"><summary>'+esc(a.name)+'</summary>'+arr(p.locations).filter(q=>q.geo282&&q.id!==z.id).map(q=>'<label class="tg"><input type="checkbox" id="group-'+esc(a.id)+'-'+esc(q.id)+'"'+(groups.find(g=>g.step===a.id)?.sites.includes(q.id)?' checked':'')+'> '+esc(geoLabel282(p,q))+'</label>').join('')+btn('geoGroupSave286','Сохранить группу',a.id)+'</details>').join('')+'</details>';
  }
  A.geoGroupSave286=function(id){var x=checkEditor285();if(!x)return;var sites=arr(party(x.r).locations).filter(z=>z.geo282&&z.id!==x.z.id&&D.chk('group-'+id+'-'+z.id)).map(z=>z.id),res=hostCommand(x.r,MASTER,{type:'geoGroup286',id:uid(),site:x.z.id,expected:x.u.rev,step:id,sites});say(res?.ok?'Группа сохранена':res?.why||'Не сохранено',res?.ok?'ok':'err');if(res?.ok)A.checkOpen285(x.z.id);};
  A.geoAccess286=function(id,el){campMasterCmd({type:'geoAccess286',site:id,closed:el.dataset.closed==='1'});};
  A.geoNpcReveal286=function(id,el){campMasterCmd({type:'geoNpcReveal286',npc:id,stat:el.dataset.stat==='1',visible:el.dataset.visible==='1'});};
  function checkEditor285(){var u=D.ui.checkEdit285,r=u&&hostRoom(u.room),z=r&&(geo282(party(r),u.site)||checkRun291(party(r),u.site));return !!z&&canHost()&&!window.SW_CLOUD_RUNTIME?{u,r,z}:null;}
  function checkRead285(x){var u=x.u;u.free=Number(val('check-free285'));u.steps=u.steps.map((a,i)=>({id:a.id,name:val('check-name-'+i),param:val('check-param-'+i),dc:Number(val('check-dc-'+i)),mod:Number(val('check-mod-'+i)),free:Number(val('check-allow-'+i))===-1?null:Number(val('check-allow-'+i)),hidden:D.chk('check-hide-'+i),after:val('check-after-'+i),when:val('check-when-'+i)}));}
  function checkRender285(x){D.partyHostModal(D.mh('Проверки · '+esc(x.z.name||x.z.title),checkRun291(party(x.r),x.z.id)?checkJournalHtml285(x.r,x.z):checkMasterHtml285(x.r,x.z),btn('campMasterOpen','Назад',x.r.id,'data-back="1"')),true);}
  A.checkOpen285=function(id){var r=hostRoom(D.ui.campMasterRoom),z=r&&(geo282(party(r),id)||checkRun291(party(r),id));if(!z||!canHost()||window.SW_CLOUD_RUNTIME)return;var cfg=checkConfig285(party(r),id);D.ui.checkEdit285={room:r.id,site:id,free:cfg.free,steps:cp(cfg.steps),rev:party(r).rev};checkRender285(checkEditor285());};
  A.checkAdd285=function(){var x=checkEditor285();if(!x||x.u.steps.length>=20)return;checkRead285(x);x.u.steps.push({id:uid(),name:'Новый этап',param:'notice',dc:4,mod:0,free:null,hidden:false,after:'',when:'success'});checkRender285(x);};
  A.checkDelete285=function(id){var x=checkEditor285(),i=Number(id);if(!x||!x.u.steps[i])return;checkRead285(x);var a=x.u.steps.splice(i,1)[0];x.u.steps.forEach(s=>{if(s.after===a.id)s.after='';});checkRender285(x);};
  A.checkMove285=function(id,el){var x=checkEditor285(),i=Number(id),j=i+Number(el.dataset.dir);if(!x||!x.u.steps[i]||!x.u.steps[j])return;checkRead285(x);[x.u.steps[i],x.u.steps[j]]=[x.u.steps[j],x.u.steps[i]];checkRender285(x);};
  A.checkSave285=function(){var x=checkEditor285();if(!x)return;checkRead285(x);var ret=hostCommand(x.r,MASTER,{type:'checkConfig285',id:uid(),expected:x.u.rev,site:x.z.id,free:x.u.free,steps:x.u.steps});say(ret?.ok?'Настройки сохранены':ret?.why||'Не сохранено',ret?.ok?'ok':'err');if(ret?.ok)A.checkOpen285(x.z.id);};
  A.checkJudge285=function(id,el){var x=checkEditor285();if(!x)return;var ret=hostCommand(x.r,MASTER,{type:'checkJudge285',id:uid(),expected:party(x.r).rev,site:x.z.id,attempt:id,step:val('check-step-'+id),group:val('check-group-'+id),roll:Number(val('check-roll-'+id)),success:el.dataset.success==='1'});say(ret?.ok?'Результат сохранён':ret?.why||'Не сохранено',ret?.ok?'ok':'err');if(ret?.ok)A.checkOpen285(x.z.id);};
  A.checkTry285=function(id,el){var x=campContext(D.cur());if(!x?.r||x.npc||!x.ready||window.SW_CLOUD_RUNTIME)return;campRun(x,{type:'checkTry285',site:el.dataset.site,action:id});D.render(true);};
  D.checkTest285={actions:checkActions285,masterHtml:checkMasterHtml285};
  D.geoTest282={masterHtml:geoMasterHtml282,heroHtml:geoHeroHtml282,lootHtml:geoLootHtml282,public:publicGeo282,path:geoPath282};
  function lootPanel287(v,master){if(window.SW_CLOUD_RUNTIME)return '';var rows=arr(v?.loot287).filter(d=>d.phase!=='done');return (v?.publicScene287?'<p class="party-panel">'+esc(v.publicScene287)+'</p>':'')+(rows.length?'<details class="party-panel" open><summary>Распределение добычи · '+rows.length+'</summary>'+rows.map(d=>btn('lootOpen287',d.title,d.id,'data-master="'+(master?'1':'0')+'"')).join('')+'</details>':'');}
  function lootModalHtml287(d,master){
    var people=d.people.concat([{did:'common',name:'Общее хранилище / казна'}]),rows=d.items.concat(d.money?[{id:'money',name:'Деньги',qty:d.money}]:[]),edit=master&&d.phase==='draft';
    return '<p class="sub">'+esc(d.reward||'')+'</p><p>'+esc(d.phase==='draft'?'Ожидает согласования':d.phase==='delivery'?'Доставка':d.phase==='attention'?'Часть сохранена к повторной выдаче':'Завершено')+' · '+d.votes.length+' / '+d.people.length+'</p>'+(d.why?'<p class="rnote">'+esc(d.why)+'</p>':'')+'<div class="compact-grid285">'+d.people.map(m=>'<div class="party-panel"><b>'+esc(m.name)+'</b><p class="sub">'+(d.votes.includes(m.did)?'Согласовано':'Ожидает')+'</p>'+(edit&&m.npc293?btn('lootNpcVote293',d.votes.includes(m.did)?'Отозвать за NPC':'Согласен за NPC',m.did,'data-agree="'+(d.votes.includes(m.did)?'0':'1')+'"'):'')+'</div>').join('')+'</div>'+rows.map(a=>'<details class="party-panel"><summary>'+esc(a.name)+' ×'+a.qty+'</summary><div class="compact-grid285">'+people.map(m=>{var qty=d.lines.find(x=>x.item===a.id&&x.to===m.did)?.qty||0;return '<label class="fld">'+esc(m.name)+(edit?inp('loot-qty-'+a.id+'-'+m.did,qty,0,a.qty):'<b>'+qty+'</b>')+'</label>';}).join('')+'</div></details>').join('')+(edit&&d.candidates293?'<details><summary>Получатели</summary>'+d.candidates293.map(m=>'<label class="tg"><input type="checkbox" id="loot-person-'+esc(m.did)+'"'+(d.people.some(a=>a.did===m.did)?' checked':'')+'> '+esc(m.name)+'</label>').join('')+btn('lootPeople293','Обновить участников',d.id)+'</details>':'')+(edit?'<label class="fld">Общее хранилище'+options([['','Не выбрано']].concat(d.commons.map(s=>[s.id,s.name])),'loot-common287',d.common)+'</label>'+btn('lootEqual287','Разделить поровну',d.id)+btn('lootSave287','Сохранить распределение',d.id)+btn('lootForce287','Подтвердить принудительно',d.id):!master&&d.phase==='draft'?btn('lootVote287',d.votes.includes(d.me)?'Отозвать согласие':'Согласен',d.id,'data-agree="'+(d.votes.includes(d.me)?'0':'1')+'"'):'')+(d.canCancel?btn('lootCancel287','Отозвать предложение',d.id):'')+d.deliveries.map(x=>'<p class="sub">'+esc(d.people.find(m=>m.did===x.to)?.name||x.to)+' · '+esc(rows.find(a=>a.id===x.item)?.name||'Деньги')+' ×'+x.qty+' · '+esc(x.status)+(master&&d.phase==='attention'&&x.retryable?options(people.map(m=>[m.did,m.name]),'loot-retry-'+x.id,x.to)+btn('lootRetry287','Повторить / переназначить',x.id,'data-dist="'+esc(d.id)+'"'):'')+'</p>').join('');
  }
  function lootContext287(){var u=D.ui.loot287;if(!u||window.SW_CLOUD_RUNTIME)return null;if(u.master){var r=hostRoom(u.room),d=r&&lootView287(party(r),r,MASTER)?.find(a=>a.id===u.id);return r&&d&&canHost()?{r,d,master:true}:null;}var x=campContext(D.cur()),d=x&&arr(x.p?.loot287).find(a=>a.id===u.id);return x?.r&&!x.npc&&d?{r:x.r,c:x.c,d,master:false}:null;}
  A.lootOpen287=function(id,el){if(window.SW_CLOUD_RUNTIME)return;var master=el?.dataset?.master==='1',r=master&&hostRoom(D.ui.campMasterRoom),x=!master&&campContext(D.cur()),d=master&&r?lootView287(party(r),r,MASTER)?.find(a=>a.id===id):x&&arr(x.p?.loot287).find(a=>a.id===id);if(!d)return;D.ui.loot287={id,master,room:r?.id,rev:d.rev};D.modal(D.mh('Распределение добычи','<div id="loot-live287">'+lootModalHtml287(d,master)+'</div>',btn('mclose','Закрыть','')));};
  function lootSend287(x,cmd){cmd.distribution=x.d.id;cmd.rev=cmd.rev??D.ui.loot287?.rev;if(x.master){var ret=hostCommand(x.r,MASTER,{...cmd,id:uid()});say(ret?.ok?ret.why||'Сохранено':ret?.why||'Не сохранено',ret?.ok?'ok':'err');if(ret?.ok){if(cmd.type==='lootCancel287')D.mc();else A.lootOpen287(x.d.id,{dataset:{master:'1'}});}return !!ret?.ok;}return queue(x.r,x.c,cmd);}
  A.lootPeople293=function(){var x=lootContext287();if(x?.master)lootSend287(x,{type:'lootPeople293',people:arr(x.d.candidates293).filter(a=>D.chk('loot-person-'+a.did)).map(a=>a.did)});};
  A.lootNpcVote293=function(id,el){var x=lootContext287();if(x?.master)lootSend287(x,{type:'lootNpcVote293',npc:id,agree:el.dataset.agree==='1'});};
  A.lootEqual287=function(){var x=lootContext287();if(x?.master)lootSend287(x,{type:'lootPlan287',lines:lootEqual287(x.d),common:val('loot-common287')});};
  A.lootSave287=function(){var x=lootContext287();if(!x?.master)return;var lines=[],rows=x.d.items.concat(x.d.money?[{id:'money'}]:[]);for(var a of rows)for(var m of x.d.people.concat([{did:'common'}])){var q=Number(val('loot-qty-'+a.id+'-'+m.did));if(q)lines.push({item:a.id,to:m.did,qty:q});}lootSend287(x,{type:'lootPlan287',lines,common:val('loot-common287')});};
  A.lootForce287=function(){var x=lootContext287();if(!x?.master)return;var rev=D.ui.loot287.rev;D.conf('Завершить без всех согласий?','Будет применён только показанный сохранённый план.','Подтвердить',()=>lootSend287(x,{type:'lootForce287',confirm:true,rev}));};
  A.lootVote287=function(id,el){var x=lootContext287();if(x&&!x.master)lootSend287(x,{type:'lootVote287',agree:el.dataset.agree==='1'});};
  A.lootCancel287=function(){var x=lootContext287();if(!x||!x.d.canCancel)return;D.conf('Отозвать предложение?','Ничего не будет выдано.','Отозвать',()=>{if(lootSend287(x,{type:'lootCancel287'}))D.mc();});};
  function lootLiveRefresh287(){
    var el=document.getElementById('loot-live287'),x=el&&lootContext287();
    if(!el)return;if(!x){D.mc();return;}
    if(document.activeElement&&el.contains?.(document.activeElement)&&['INPUT','SELECT','TEXTAREA'].includes(document.activeElement.tagName))return;
    if(D.ui.loot287.rev!==x.d.rev||el.dataset.votes!==JSON.stringify(x.d.votes)||el.dataset.phase!==x.d.phase||el.dataset.why!==x.d.why){
      el.innerHTML=lootModalHtml287(x.d,x.master);D.ui.loot287.rev=x.d.rev;el.dataset.votes=JSON.stringify(x.d.votes);el.dataset.phase=x.d.phase;el.dataset.why=x.d.why;
    }
  }
  A.lootRetry287=function(id,el){var x=lootContext287();if(x?.master)lootSend287(x,{type:'lootRetry287',failed:id,to:val('loot-retry-'+id),common:x.d.common});};
  A.lootOfferOpen287=function(id){var x=campContext(D.cur()),st=x?.p?.storages?.find(s=>s.id===id&&s.claim286&&s.accessible);if(!x?.r||x.npc||!x.ready||!st||window.SW_CLOUD_RUNTIME)return;D.ui.lootOffer287={storage:id};D.modal(D.mh('Предложить часть тайника',st.items.map(e=>'<label class="fld">'+esc(itemName(e.bundle))+' (до '+e.bundle.root.qty+')'+inp('loot-offer-'+e.id,0,0,e.bundle.root.qty)+'</label>').join(''),btn('lootOffer287','Предложить выбранное',id)+btn('mclose','Отмена','')));};
  A.lootOffer287=function(id){var x=campContext(D.cur()),st=x?.p?.storages?.find(s=>s.id===id&&s.claim286&&s.accessible);if(!x?.r||!st||x.npc)return;var items=st.items.map(e=>({item:e.id,qty:Number(val('loot-offer-'+e.id))})).filter(a=>a.qty>0);if(queue(x.r,x.c,{type:'lootOffer287',storage:id,expected:x.p.rev,items}))D.mc();};
  D.lootOpenAfterBattle287=function(r){if(window.SW_CLOUD_RUNTIME)return;D.campPublish220(r,MASTER);var d=lootRows287(party(r)).find(a=>a.phase==='draft'&&a.epoch293===r.battleEndedEpoch);if(d){D.ui.campMasterRoom=r.id;A.lootOpen287(d.id,{dataset:{master:'1'}});}};
  D.lootTest287={view:lootView287,modal:lootModalHtml287,equal:lootEqual287};
  function battleLootUI293(){var u=D.ui.battleLoot293,r=u&&hostRoom(u.room);return u&&r&&canHost()&&!window.SW_CLOUD_RUNTIME&&r.battleEpoch===u.epoch?{u,r,d:u.draft}:null;}
  function battleLootRead293(x){if(!document.getElementById('battle-loot-money293'))return;x.d.money=Number(val('battle-loot-money293'));x.d.reward=val('battle-loot-reward293');x.d.people=D.chk('battle-loot-auto293')?null:lootCandidates293(x.r).filter(a=>D.chk('battle-loot-person-'+a.did)).map(a=>a.did);x.d.loot=x.d.loot.map((a,i)=>({id:a.id,qty:Number(val('battle-loot-qty-'+i))}));x.u.probability=Number(val('battle-loot-prob293'));x.u.minPrice=Number(val('battle-loot-min293'));x.u.maxPrice=Number(val('battle-loot-max293'));}
  function battleLootHtml293(x){
    var d=x.d,people=lootCandidates293(x.r),foes=D.battleLootFoes293?.(x.r)||[];
    return D.mh('Назначить добычу','<p class="sub">Добыча сохраняется в черновике боя. До конца боя ничего не выдаётся. Подготовленные сцены с наградами остаются отдельными.</p><div class="compact-grid285"><label class="fld">Деньги'+inp('battle-loot-money293',d.money,0,1000000000)+'</label><label class="fld">Иные награды<input id="battle-loot-reward293" maxlength="1000" value="'+esc(d.reward)+'"></label></div><details class="party-panel" open><summary>Предметы · '+d.loot.length+'</summary>'+d.loot.map((a,i)=>'<div class="row"><span class="rm">'+esc(D.gd(a.id)?.n||a.id)+'</span>'+inp('battle-loot-qty-'+i,a.qty,1,100)+btn('battleLootRemove293','Убрать',String(i))+'</div>').join('')+btn('battleLootShop293','Выбрать в лавке','')+'</details><details class="party-panel"><summary>Генератор по составу · '+foes.length+'</summary><p class="sub">'+esc(foes.map(a=>a.name).join(', '))+'</p><div class="compact-grid285"><label class="fld">Шанс на противника %'+inp('battle-loot-prob293',x.u.probability,0,100)+'</label><label class="fld">Цена от'+inp('battle-loot-min293',x.u.minPrice,0,1000000000)+'</label><label class="fld">Цена до'+inp('battle-loot-max293',x.u.maxPrice,0,1000000000)+'</label></div>'+btn('battleLootGenerate293','Добавить пробные находки','', '',!foes.length)+'</details><details class="party-panel"><summary>Получатели</summary><label class="tg"><input type="checkbox" id="battle-loot-auto293"'+(d.people===null?' checked':'')+'> Автоматически живые игроки в конце боя</label>'+people.map(a=>'<label class="tg"><input type="checkbox" id="battle-loot-person-'+esc(a.did)+'"'+((d.people===null?a.default293:d.people.includes(a.did))?' checked':'')+'> '+esc(a.name)+(a.npc293?' · решение ведущего':a.default293?'':' · отдельно')+'</label>').join('')+'<p class="sub">Обычные союзники без личного листа и призванные: ручное распределение через владельца или общее хранилище.</p></details>',btn('battleLootSave293','Сохранить','')+btn('mclose','Отмена',''));
  }
  D.battleLootOpen293=function(r){if(!r||!r.battleEpoch||window.SW_CLOUD_RUNTIME||!canHost()||hostRoom(r.id)!==r)return false;var old=battleLootRows293(party(r)).find(a=>a.epoch===r.battleEpoch&&a.phase287==='prepared');D.ui.battleLoot293={room:r.id,epoch:r.battleEpoch,rev:party(r).rev,probability:50,minPrice:0,maxPrice:100, draft:{money:old?.money||0,reward:old?.reward||'',loot:arr(old?.bundles).map(b=>({id:b.root.id,qty:b.root.qty})),people:old?.people293?old.people293.map(a=>a.did):null}};D.modal(battleLootHtml293(battleLootUI293()));return true;};
  A.battleLootRemove293=function(id){var x=battleLootUI293();if(!x)return;battleLootRead293(x);x.d.loot.splice(Number(id),1);D.modal(battleLootHtml293(x));};
  A.battleLootGenerate293=function(){var x=battleLootUI293();if(!x||!D.generator284)return;battleLootRead293(x);var foes=D.battleLootFoes293(x.r),finds=D.generator284.lootRoll288({theme:'neutral',gearCat:'',priceFilter:true,minPrice:x.u.minPrice,maxPrice:x.u.maxPrice,probability:x.u.probability,minQty:1,maxQty:1,draws:Math.min(20,foes.length)});if(!finds||x.d.loot.length+finds.length>30)return say('Проверьте фильтр и лимит 30 строк','err');finds.forEach(a=>x.d.loot.push({id:a.item,qty:a.qty}));D.modal(battleLootHtml293(x));};
  A.battleLootSave293=function(){var x=battleLootUI293();if(!x)return;battleLootRead293(x);var ret=hostCommand(x.r,MASTER,{type:'battleLootSave293',id:uid(),expected:x.u.rev,epoch:x.u.epoch,items:x.d.loot,money:x.d.money,reward:x.d.reward,people:x.d.people});say(ret?.ok?'Добыча боя сохранена':ret?.why||'Не сохранено',ret?.ok?'ok':'err');if(ret?.ok){D.ui.battleLoot293=null;D.mc();D.render(true);}};
  A.battleLootShop293=function(){var x=battleLootUI293();if(!x)return;battleLootRead293(x);D.ui.partyMasterShop={room:x.r.id,battlePick293:true,target:'',pay:'free'};D.modal(masterShopHtml(x.r,D.ui.partyMasterShop));};
  A.battleLootShopBack293=function(){var x=battleLootUI293();if(x){D.ui.partyMasterShop=null;D.modal(battleLootHtml293(x));}};
  function preparedListHtml283(r){
    if(window.SW_CLOUD_RUNTIME)return '';
    var p=party(r),ts=preparedRows283(p);return (battleLootRows293(p).some(a=>a.lootReason287)?'<details class="party-panel"><summary>Ожидающие награды боя</summary>'+battleLootRows293(p).filter(a=>a.lootReason287).map(a=>'<p class="rnote">'+esc(a.lootReason287)+' · '+esc(D.mn(a.money))+' · '+a.bundles.length+' поз.</p>').join('')+'</details>':'')+'<details class="party-panel"><summary>Подготовленные сцены · '+ts.length+'</summary>'+btn('preparedEdit283','Новая сцена','')+(D.generator284?btn('generatorOpen284','Генераторы','npc','data-room="'+esc(r.id)+'" data-source="campaign"'):'')+ts.map(t=>'<div class="row"><span class="rm">'+esc(t.title)+'<small>'+esc(t.site?siteLabel(p,t.site):'Без места')+'</small></span>'+btn('preparedEdit283','Редактировать',t.id)+btn('preparedLaunch283','Запустить',t.id)+'</div>').join('')+'<details><summary>Запущенные экземпляры · '+arr(p.preparedRuns283).length+'</summary>'+arr(p.preparedRuns283).map(a=>'<div class="party-panel"><b>'+esc(a.title)+'</b><p>'+esc(a.description)+'</p>'+(a.checks291?(a.closed291?'<p class="sub">Проверки завершены</p>':btn('checkOpen285','Журнал проверок',a.id)+btn('preparedClose291','Закрыть проверки',a.id)):'')+'<p class="sub">Награды (вручную): '+esc(a.reward)+' · '+esc(D.mn(a.money))+'</p>'+(a.lootReason287?'<p class="rnote">'+esc(a.lootReason287)+'</p>':'')+a.bundles.map(b=>'<p>'+esc(itemName(b))+' ×'+b.root.qty+'</p>').join('')+(a.bundles.length&&!a.lootReleased&&!a.distribution287?(!a.site?options([['','Выберите открытое место']].concat(locations(p).filter(z=>z.id!=='field'&&campActive218(z)&&publicGeo282(p,z.id)).map(z=>[z.id,geoLabel282(p,z)])),'prep-loot-site-'+a.id,''):'')+btn('preparedLoot283','Выложить добычу в место',a.id):a.lootReleased?'<p class="sub">Добыча выложена</p>':'')+'</div>').join('')+'</details></details>';
  }
  function prepChecksHtml291(r,d){
    var cfg=d.checks291||{free:1,steps:[]},steps=cfg.steps,params=D.AT.map(a=>['attr:'+a.id,a.n]).concat(D.SS.map(a=>[a.id,a.n]));
    return '<details class="party-panel"'+(d.checks291?' open':'')+'><summary>Проверки сцены без места</summary><label class="tg"><input type="checkbox" id="prep-check-enabled291"'+(d.checks291?' checked':'')+'> Использовать проверки экземпляра</label><p class="sub">Только выбранные герои; скрытые этапы имеют общий нейтральный бюджет.</p><div class="compact-grid285">'+arr(r.players).filter(m=>!m.kicked&&m.heroId).map(m=>'<label class="tg"><input type="checkbox" id="prep-person-'+esc(m.did)+'"'+(arr(d.people291).some(a=>a.did===m.did&&a.hero===m.heroId)?' checked':'')+'> '+esc(actorName(r,m.did))+'</label>').join('')+'</div><label class="fld">Бесплатные осмотры'+inp('prep-free291',cfg.free,0,20)+'</label>'+steps.map((a,i)=>'<details class="party-panel"><summary>'+esc(a.name)+'</summary><div class="compact-grid285"><label class="fld">Название<input id="prep-step-name-'+i+'" value="'+esc(a.name)+'" maxlength="100"></label>'+options(params,'prep-step-param-'+i,a.param)+'<label class="fld">Сложность'+inp('prep-step-dc-'+i,a.dc,1,1000)+'</label><label class="fld">Модификатор'+inp('prep-step-mod-'+i,a.mod,-100,100)+'</label><label class="fld">Попытки (-1 общий лимит)'+inp('prep-step-free-'+i,a.free??-1,-1,20)+'</label><label class="tg"><input type="checkbox" id="prep-step-hidden-'+i+'"'+(a.hidden?' checked':'')+'> Скрытый</label>'+options([['','Без условия']].concat(steps.slice(0,i).map(z=>[z.id,z.name])),'prep-step-after-'+i,a.after)+options([['success','После успеха'],['failure','После неудачи']],'prep-step-when-'+i,a.when)+'</div>'+btn('prepStepRemove291','Удалить',String(i))+'</details>').join('')+btn('prepStepAdd291','Добавить этап','', '',steps.length>=20)+'</details>';
  }
  function preparedEditorHtml283(r,d){
    return '<label class="fld">Название сцены<input id="prep-title283" maxlength="100" value="'+esc(d.title)+'"></label><label class="fld">Описание для ведущего<textarea id="prep-description283" maxlength="2000">'+esc(d.description)+'</textarea></label><label class="fld">Публичный текст<textarea id="prep-public287" maxlength="2000">'+esc(d.public287||'')+'</textarea></label><label class="tg"><input type="checkbox" id="prep-once287"'+(d.once287?' checked':'')+'> Одноразовая сцена</label><label class="fld">Привязка'+options([['','Без места']].concat(locations(party(r)).filter(z=>z.id!=='field'&&campActive218(z)).map(z=>[z.id,geoLabel282(party(r),z)])),'prep-site283',d.site)+'</label>'+sceneFields(d.scene,'prep-scene-')+prepChecksHtml291(r,d)+'<h4>Участники</h4>'+d.actors.map((a,i)=>'<div class="row"><span class="rm">'+esc(a.kind==='npc'?(arr(r.npcs).find(n=>n.id===a.id)?.fighter.name||'Недоступный NPC'):(a.name||D.mon(a.id)?.n||a.id)+' ×'+a.qty+' · '+({hero:'Союзник',foe:'Враг',neutral:'Нейтральный'})[a.side])+'</span>'+btn('preparedRemove283','Убрать',String(i),'data-list="actors"')+'</div>').join('')+'<label class="fld">Существующий NPC'+options([['','Выберите']].concat(arr(r.npcs).filter(n=>n.fighter&&!n.summon).map(n=>[n.id,n.fighter.name+(n.heroId?' · полный лист':'')])),'prep-npc283','')+'</label>'+btn('preparedNpc283','Добавить NPC','')+'<label class="fld">Существо из каталога'+options([['','Выберите']].concat(D.MONS().map(m=>[m.id,m.n])),'prep-mon283','')+'</label><label class="fld">Имя (необязательно)<input id="prep-actor-name283" maxlength="80"></label><label class="fld">Количество '+inp('prep-count283',1,1,20)+'</label><label class="fld">Сторона'+options([['foe','Враг'],['hero','Союзник'],['neutral','Нейтральный']],'prep-side283','foe')+'</label><label class="tg"><input id="prep-wild283" type="checkbox"> Дикая карта</label>'+btn('preparedMonster283','Добавить из каталога','')+'<h4>Добыча (не выдаётся при запуске)</h4>'+d.loot.map((a,i)=>'<div class="row"><span class="rm">'+esc(D.gd(a.id)?.n||a.id)+' ×'+a.qty+'</span>'+btn('preparedRemove283','Убрать',String(i),'data-list="loot"')+'</div>').join('')+btn('preparedShop283','Выбрать в лавке','')+(D.generator284?btn('preparedGenerator284','Генератор',''):'')+'<label class="fld">Деньги (награда, выдать вручную)'+inp('prep-money283',d.money,0,1000000000)+'</label><label class="fld">Другие награды<textarea id="prep-reward283" maxlength="1000">'+esc(d.reward)+'</textarea></label>';
  }
  function preparedUI283(){var u=D.ui.prepared283,r=u&&hostRoom(u.room);return u&&r&&canHost()&&!window.SW_CLOUD_RUNTIME?{u,r,d:u.draft}:null;}
  function preparedRead283(x){if(!document.getElementById('prep-title283'))return;Object.assign(x.d,{title:val('prep-title283'),description:val('prep-description283'),public287:val('prep-public287'),once287:D.chk('prep-once287'),site:val('prep-site283'),scene:{...readScene('prep-scene-'),rev:0},money:Number(val('prep-money283')),reward:val('prep-reward283')});
    if(document.getElementById('prep-check-enabled291')){
      var steps=arr(x.d.checks291?.steps).map((a,i)=>{var hidden=D.chk('prep-step-hidden-'+i),free=Number(val('prep-step-free-'+i));return {id:a.id,name:val('prep-step-name-'+i),param:val('prep-step-param-'+i),dc:Number(val('prep-step-dc-'+i)),mod:Number(val('prep-step-mod-'+i)),free:hidden||free===-1?null:free,hidden,after:val('prep-step-after-'+i),when:val('prep-step-when-'+i)};});
      x.d.checks291=D.chk('prep-check-enabled291')?{free:Number(val('prep-free291')),steps}:null;
      x.d.people291=arr(x.r.players).filter(m=>!m.kicked&&m.heroId&&D.chk('prep-person-'+m.did)).map(m=>({did:m.did,hero:m.heroId}));
    }
  }
  A.prepStepAdd291=function(){var x=preparedUI283();if(!x)return;preparedRead283(x);if(!x.d.checks291)x.d.checks291={free:1,steps:[]};if(x.d.checks291.steps.length>=20)return;x.d.checks291.steps.push({id:uid(),name:'Новый этап',param:'notice',mod:0,dc:4,free:null,hidden:false,after:'',when:'success'});preparedRender283(x);};
  A.prepStepRemove291=function(id){var x=preparedUI283();if(!x)return;preparedRead283(x);var steps=x.d.checks291?.steps,a=steps?.[Number(id)];if(!a)return;steps.splice(Number(id),1);steps.forEach(z=>{if(z.after===a.id)z.after='';});preparedRender283(x);};
  function preparedRender283(x){D.partyHostModal(D.mh('Подготовленная сцена',preparedEditorHtml283(x.r,x.d),btn('preparedSave283','Сохранить','')+btn('campMasterOpen','Закрыть без сохранения',x.r.id,'data-back="1"')),true);}
  A.preparedEdit283=function(id){var r=hostRoom(D.ui.campMasterRoom);if(!r||!canHost()||window.SW_CLOUD_RUNTIME)return;var t=id&&preparedRows283(party(r)).find(t=>t.id===id);if(id&&!t)return;D.ui.prepared283={room:r.id,id:id||'',rev:party(r).rev,draft:t?cp(t):{title:'',description:'',site:'',scene:{rev:0,name:'',light:0,weather:'',surface:''},actors:[],loot:[],money:0,reward:''}};preparedRender283(preparedUI283());};
  A.preparedNpc283=function(){var x=preparedUI283(),id=val('prep-npc283');if(!x||!id||x.d.actors.some(a=>a.kind==='npc'&&a.id===id))return;preparedRead283(x);x.d.actors.push({kind:'npc',id});preparedRender283(x);};
  A.preparedMonster283=function(){var x=preparedUI283(),id=val('prep-mon283'),n=qty('prep-count283');if(!x||!D.mon(id)||!n||n>20)return;preparedRead283(x);x.d.actors.push({kind:'catalog',id,qty:n,side:val('prep-side283'),wild:D.chk('prep-wild283'),name:val('prep-actor-name283')});preparedRender283(x);};
  A.preparedRemove283=function(id,el){var x=preparedUI283(),k=el.dataset.list,n=Number(id);if(!x||!['loot','actors'].includes(k)||!nonnegative(n)||n>=x.d[k].length)return;preparedRead283(x);x.d[k].splice(n,1);preparedRender283(x);};
  A.preparedSave283=function(){var x=preparedUI283();if(!x)return;preparedRead283(x);var ret=hostCommand(x.r,MASTER,{type:'preparedSave283',id:uid(),expected:x.u.rev,template:x.u.id,draft:x.d});if(!ret?.ok)return say(ret?.why||'Сцена не сохранена','err');D.ui.prepared283=null;A.campMasterOpen(x.r.id,{dataset:{back:'1'}});};
  A.preparedLaunch283=function(id){var r=hostRoom(D.ui.campMasterRoom),t=r&&preparedRows283(party(r)).find(a=>a.id===id);if(!t||!canHost()||window.SW_CLOUD_RUNTIME)return;if(r.battleRound||r.initiative||D.S.gm.battleRound||D.S.gm.initiative)return say('Сначала завершите текущий бой штатной командой; он не будет заменён автоматически','err');var rev=party(r).rev;D.conf('Запустить сцену?','Участники будут добавлены в существующий порядок, без старта боя, списаний и выдачи добычи.','Запустить',()=>campMasterCmd({type:'preparedLaunch283',template:id,templateRev:t.rev,expected:rev}));};
  A.preparedClose291=function(id){var r=hostRoom(D.ui.campMasterRoom);if(!r||!canHost())return;var rev=party(r).rev;D.conf('Закрыть проверки сцены?','Журнал сохранится, новые запросы будут недоступны.','Закрыть',()=>campMasterCmd({type:'preparedClose291',run:id,expected:rev}));};
  A.preparedLoot283=function(id){var r=hostRoom(D.ui.campMasterRoom);if(!r||!canHost()||window.SW_CLOUD_RUNTIME)return;var rev=party(r).rev,site=val('prep-loot-site-'+id);D.conf('Выложить добычу?','Предметы появятся в месте; получение — через обычные права и квитанции. Деньги не выдаются.','Выложить',()=>campMasterCmd({type:'preparedLoot283',run:id,site:site,expected:rev}));};
  A.preparedShop283=function(){var x=preparedUI283();if(!x)return;preparedRead283(x);D.ui.partyMasterShop={room:x.r.id,scenePick283:true,target:'',pay:'free'};D.partyHostModal(masterShopHtml(x.r,D.ui.partyMasterShop),true);};
  A.preparedShopBack283=function(){var x=preparedUI283();if(!x)return;D.ui.partyMasterShop=null;preparedRender283(x);};
  A.preparedGenerator284=function(){var x=preparedUI283();if(!x||!D.generator284)return;preparedRead283(x);A.generatorOpen284('encounter',{dataset:{room:x.r.id,source:'prepared'}});};
  D.preparedGeneratorBack284=function(){var x=preparedUI283();if(!x)return false;preparedRender283(x);return true;};
  D.preparedImport284=function(rid,mode,p,keep){
    var r=hostRoom(rid);if(!r||!canHost()||window.SW_CLOUD_RUNTIME||!D.generator284?.valid(mode,p)||!['creature','encounter','treasure'].includes(mode))return false;
    if(!keep){D.ui.campMasterRoom=rid;A.preparedEdit283('');}
    var x=preparedUI283();if(!x||x.r!==r)return false;var d=cp(x.d);
    if(mode==='treasure'){
      var finds=p.finds288||[{item:p.item,qty:p.qty}];if(d.loot.length+finds.length>30||!nonnegative(d.money)||d.money+p.money>1000000000)return false;finds.forEach(a=>d.loot.push({id:a.item,qty:a.qty}));d.money+=p.money;
      if(p.description)d.reward=(d.reward?d.reward+'\n':'')+p.description;
    }else{
      var groups=[p].concat(arr(p.groups288));
      if(d.actors.length+groups.length>30||d.actors.reduce((n,a)=>n+(a.qty||1),0)+groups.reduce((n,a)=>n+a.count,0)>60)return false;
      groups.forEach(a=>d.actors.push({kind:'catalog',id:a.mid,qty:a.count,side:a.side,wild:a.wild,name:a.name,...(a.stats288?{stats288:a.stats288}:{}),override288:true}));
      if(mode==='encounter'){if(!d.title)d.title=p.title;d.scene={...d.scene,light:p.light,weather:p.weather,surface:p.surface};}
      if(p.description)d.description=(d.description?d.description+'\n':'')+p.description;
    }
    if(!preparedValidate283(r,party(r),{...d,title:d.title||'Черновик'}))return false;x.u.draft=d;preparedRender283(preparedUI283());return true;
  };
  D.preparedTest283={validate:preparedValidate283,listHtml:preparedListHtml283,editorHtml:preparedEditorHtml283};
  A.campMasterOpen=function(id,el){var r=hostRoom(id);if(!r||!canHost())return;D.ui.campMasterRoom=id;D.partyHostModal(D.mh('Места · '+r.name,'<div id="party-master-camp">'+campMasterHtml(r)+'</div>',btn('netnoticereturn','Назад','')),!!(el&&el.dataset.back));};
  function refreshCampMaster(r,force){var el=document.getElementById('party-master-camp');if(!el||D.ui.campMasterRoom!==r.id)return;if(!force&&document.activeElement&&el.contains(document.activeElement)&&['INPUT','SELECT','TEXTAREA'].includes(document.activeElement.tagName))return;el.innerHTML=campMasterHtml(r);}
  var restParentReturn=A.netnoticereturn;A.netnoticereturn=function(){var wasClock=!!document.querySelector('.clock-panel')&&!document.getElementById('party-master-camp');var out=restParentReturn&&restParentReturn.apply(this,arguments);if(wasClock){var r=hostRoom(D.ui.campMasterRoom);if(r)refreshCampMaster(r,true);}return out;};
  function retirementUiItems238(st){
    return st.items.map(function(entry){return {id:entry.id,uid:entry.bundle.root.uid,qty:entry.bundle.root.qty,total:retirementBundleCount(entry.bundle),
      parts:retirementTree238(entry.bundle).map(function(node){return {id:node.g.uid,parent:node.parent,qty:node.g.qty,depth:node.depth};})};});
  }
  function retirementItemsHtml238(st,stock,keyPrefix){
    if(!st.items.length)return '';
    return '<details><summary>Выбрать предметы и количество</summary><label class="tg"><input type="checkbox" id="camp-retire-select-'+esc(keyPrefix)+'"> Задать отдельную судьбу предметов</label>'+st.items.map(function(entry){
      var key=keyPrefix+'-'+entry.id;
      return '<div class="fld"><label>'+esc(itemName(entry.bundle))+' ×'+entry.bundle.root.qty+'</label>'+
        options([['retain','В сохраняемом хранилище'],['destroy','Уничтожить']].concat(stock),'camp-retire-dest-'+key,'retain')+
        '<label>Сохранить количество'+inp('camp-retire-qty-'+key,entry.bundle.root.qty,1,entry.bundle.root.qty)+'</label>'+
        retirementTree238(entry.bundle).map(function(node,index){var g=node.g,part={root:g,defs:entry.bundle.defs};
          return '<div class="fld" style="margin-left:'+Math.min(3,node.depth)*6+'px"><label>Вложение '+node.depth+' · '+esc(itemName(part))+' ×'+g.qty+
            options([['parent','Вместе с предметом'],['destroy','Уничтожить отдельно']].concat(stock),'camp-retire-part-'+key+'-'+index,'parent')+'</label>'+
            '<label>Количество при отдельном сохранении'+inp('camp-retire-partqty-'+key+'-'+index,g.qty,1,g.qty)+'</label></div>';
        }).join('')+'</div>';
    }).join('')+'<p class="sub">Остаток выбранного стака уничтожается. Вложение можно сохранить отдельно на любой глубине; без отдельного выбора следует за своим предметом.</p></details>';
  }
  function retirementReadItems238(st,keyPrefix){
    return st.items.map(function(entry){var key=keyPrefix+'-'+entry.id,dest=val('camp-retire-dest-'+key);
      var parts=entry.parts.map(function(part,index){var to=val('camp-retire-part-'+key+'-'+index);return {item:part.id,to:to,qty:to==='destroy'?0:qty('camp-retire-partqty-'+key+'-'+index)};}).filter(function(part){return part.to!=='parent';});
      return {item:entry.id,to:dest,qty:dest==='destroy'?0:qty('camp-retire-qty-'+key),parts:parts};});
  }
  function retirementDiscarded238(items,choices,destroy){
    return items.reduce(function(sum,item,j){var choice=choices?.[j];if(!choice)return sum+(destroy?item.total:0);
      var kept=choice.qty,parents=new Map([[item.uid,choice.qty>0]]);item.parts.forEach(function(part){var decision=choice.parts.find(function(x){return x.item===part.id;});var amount=decision?decision.qty:parents.get(part.parent)?part.qty:0;parents.set(part.id,amount>0);kept+=amount;});return sum+item.total-kept;
    },0);
  }
  A.campRetireAsk225=function(site){
    var r=hostRoom(D.ui.campMasterRoom),p=r&&party(r),source=p&&canHost()&&campRetirementPlan(p,r,site);
    if(!source){say('Лагерь занят или ожидает завершения операций с имуществом','err');return;}
    D.ui.campRetire225={room:r.id,site:site,rev:p.rev,stores:source.stores.map(function(st){return {id:st.id,items:retirementUiItems238(st)};}),cars:source.cars.map(function(row){var local=retirementLocalCar238(r,row);return {key:parkedVehicleKey(row),stamp:local?.stamp,items:local?retirementUiItems238(local.store):null};})};
    var rows=source.stores.map(function(st){
      var destinations=campRetirementDestinations(p,site,st).map(function(loc){return [loc.id,'Сохранить в '+loc.name];});
      var stock=retirementStockDestinations(r,p,site,st).map(function(store){return [store.id,store.name+' · '+siteLabel(p,storeSite(p,r,store))];});
      return '<div class="net-campaign-card"><label class="fld">'+esc(st.name)+' · '+st.items.length+' записей'+
        options([['','Выберите'],['destroy',st.kind==='vehicle'?'Разобрать / утилизировать транспорт':'Уничтожить хранилище']].concat(destinations),'camp-retire-'+st.id,'')+'</label>'+
        retirementItemsHtml238(st,stock,st.id)+(st.kind==='vehicle'?btn('campWreckOpen242','Уничтожить → остатки',st.id,'data-store="1"'):'')+'</div>';
    }).join('');
    rows+=source.cars.map(function(row,index){
      var title=parkedVehicleName(r,row)+' · '+actorName(r,row.did);
      var places=campRetirementDestinations(p,site,{owner:row}).map(function(loc){return [loc.id,'Перевезти в '+loc.name];});
      var local=retirementLocalCar238(r,row),remote=!local&&parkedVehicleRemote238(r,row),key='vehicle238-'+index,stock=local?retirementStockDestinations(r,p,site,local.store,new Set(source.stores.map(function(x){return x.id;}))).map(function(st){return [st.id,st.name+' · '+siteLabel(p,storeSite(p,r,st))];}):[];
      return '<div class="net-campaign-card"><label class="fld">'+esc(title)+options([['','Сохранить транспорт и весь груз']].concat(local?[['destroy','Разобрать / утилизировать транспорт']]:[],places),'camp-retire-vehicle-'+index,'')+'</label>'+(local?retirementItemsHtml238(local.store,stock,key):(remote?'<p class="sub">Выборочная обработка личного груза — отдельная операция, без подтверждения игроком. Сначала дождитесь автоматической квитанции, затем завершите разбор.</p>'+btn('campRemoteCargoAsk238','Обработать личный груз',parkedVehicleKey(row)):'<p class="sub">Нет полного актуального снимка личного груза; доступен безопасный перенос транспорта целиком.</p>'))+btn('campWreckOpen242','Уничтожить → остатки',parkedVehicleKey(row))+'</div>';
    }).join('');
    D.modal(D.mh('Разобрать · '+source.loc.name,rows||'<p class="sub">В лагере нет имущества.</p>',
      btn('campRetireApply225','Проверить план','')+btn('mclose','Отмена','')));
  };
  A.campWreckOpen242=function(id,el){var t=D.ui.campRetire225,r=t&&hostRoom(t.room),p=r&&party(r),src=p&&canHost()&&p.rev===t.rev&&campRetirementPlan(p,r,t.site);if(!src)return say('План лагеря изменился; откройте его снова','err');if(el.dataset.store==='1'){if(src.stores.some(st=>st.id===id&&st.kind==='vehicle'))wreckDestroyOpen240(r,{kind:'store',id:id},id);return;}var row=src.cars.find(z=>parkedVehicleKey(z)===id);if(!row)return;wreckDestroyOpen240(r,row.did==='npc:'+row.hero?{kind:'npc',id:row.hero}:{kind:'player',id:row.did},row.vehicle);};
  A.campRemoteCargoAsk238=function(key){
    var t=D.ui.campRetire225,r=t&&hostRoom(t.room),p=r&&party(r),source=p&&canHost()&&campRetirementPlan(p,r,t.site),row=source&&source.cars.find(function(x){return parkedVehicleKey(x)===key;}),remote=row&&parkedVehicleRemote238(r,row);
    if(!remote){say('Не получен полный снимок личного груза','err');return;}
    var v=remote.vehicle,items=v.items.map(function(e){return {id:e.id,uid:e.root238,qty:e.qty,total:e.qty+e.parts238.reduce(function(n,x){return n+x.qty;},0),parts:e.parts238};});
    D.ui.campRemote238={room:r.id,site:t.site,key:key,stamp:v.cargoStamp238,rev:p.rev,items:items};
    var body='<p class="sub">Это отдельное мастерское действие над оставленным автомобилем. Клиент применит его автоматически и отправит квитанцию. Лагерь останется до завершения операции. Несохранённые выборы предыдущего окна не применяются.</p>'+v.items.map(function(e,i){
      return '<div class="net-campaign-card"><label>'+esc(e.name)+' ×'+e.qty+options([['retain','Сохранить в машине'],['destroy','Уничтожить']],'remote-cargo-to238-'+i,'retain')+'</label><label>Сохранить количество'+inp('remote-cargo-qty238-'+i,e.qty,1,e.qty)+'</label>'+e.parts238.map(function(part,j){return '<div class="fld" style="margin-left:'+Math.min(3,part.depth)*6+'px"><label>Вложение · '+esc(part.name)+' ×'+part.qty+options([['parent','Вместе с предметом'],['vehicle','Сохранить отдельно в машине'],['destroy','Уничтожить']],'remote-cargo-part238-'+i+'-'+j,'parent')+'</label><label>Количество при отдельном сохранении'+inp('remote-cargo-partqty238-'+i+'-'+j,part.qty,1,part.qty)+'</label></div>';}).join('')+'</div>';}).join('')+
      '<label class="tg"><input type="checkbox" id="remote-cargo-destroy238"> Утилизировать транспорт без остатков (только если весь груз уничтожается)</label>';
    D.modal(D.mh('Личный груз · '+v.name,body,btn('campRemoteCargoApply238','Проверить операцию','')+btn('mclose','Отмена','')));
  };
  A.campRemoteCargoApply238=function(){
    var t=D.ui.campRemote238,r=t&&hostRoom(t.room);if(!r||!canHost()||D.ui.campMasterRoom!==r.id)return;
    var plan=t.items.map(function(e,i){var to=val('remote-cargo-to238-'+i),parts=e.parts.map(function(part,j){var at=val('remote-cargo-part238-'+i+'-'+j);return {item:part.id,to:at,qty:at==='destroy'?0:qty('remote-cargo-partqty238-'+i+'-'+j)};}).filter(function(x){return x.to!=='parent';});return {item:e.id,to:to,qty:to==='destroy'?0:qty('remote-cargo-qty238-'+i),parts:parts};});
    var destroy=D.chk('remote-cargo-destroy238');if(!remoteCargoPlanValid238(plan)||destroy&&plan.some(function(x){return x.qty||x.parts.some(function(k){return k.qty;});})){say('Выберите однозначную судьбу всего груза','err');return;}
    var count=retirementDiscarded238(t.items,plan,false);
    D.conf('Обработать оставленный личный груз?','Уничтожаемых единиц: '+count+(destroy?'. Транспорт также будет уничтожен.':'. Сохраняемая часть останется в машине.')+' Автоматическая квитанция клиента; лагерь пока не разбирается.','Подтвердить',function(){
      if(D.ui.campRemote238!==t||!canHost()||D.ui.campMasterRoom!==r.id)return;D.ui.campRemote238=null;
      campMasterCmd({type:'campRemoteCargo238',site:t.site,key:t.key,expected:t.rev,stamp:t.stamp,plan:plan,destroyVehicle:destroy,confirm:true});
    });
  };
  A.campRetireApply225=function(){
    var t=D.ui.campRetire225,r=t&&hostRoom(t.room);
    if(!r||!canHost()||D.ui.campMasterRoom!==r.id)return;
    var plan=t.stores.map(function(st){
      var line={storage:st.id,to:val('camp-retire-'+st.id)};
      if(D.chk('camp-retire-select-'+st.id))line.items=retirementReadItems238(st,st.id);
      return line;
    });
    var vehicles=t.cars.map(function(car,index){var line={key:car.key,to:val('camp-retire-vehicle-'+index)},key='vehicle238-'+index;
      if(car.items&&(D.chk('camp-retire-select-'+key)||line.to==='destroy'&&!car.items.length)){line.stamp=car.stamp;line.items=retirementReadItems238(car,key);}return line;});
    function invalid(line){return !line.to||line.items?.some(function(entry){return !entry.to||entry.to!=='destroy'&&!entry.qty||line.to==='destroy'&&entry.to==='retain'||entry.parts.some(function(part){return !part.to||part.to!=='destroy'&&!part.qty;});});}
    if(plan.some(invalid)||vehicles.some(function(line){return invalid(line)||line.to==='destroy'&&!line.items;})){say('Выберите судьбу каждой записи','err');return;}
    var lost=plan.concat(vehicles).filter(function(line){return line.to==='destroy';}).length;
    var discarded=plan.reduce(function(total,line,index){return total+retirementDiscarded238(t.stores[index].items,line.items,line.to==='destroy');},0)+vehicles.reduce(function(total,line,index){return total+retirementDiscarded238(t.cars[index].items||[],line.items,line.to==='destroy');},0);
    D.conf('Удалить оставленный лагерь?','Будет уничтожено хранилищ или транспорта: '+lost+
      '. Уничтожаемых единиц груза: '+discarded+'. Личных машин переедет: '+vehicles.filter(function(x){return x.to!=='destroy';}).length+'.','Удалить',function(){
      if(D.ui.campRetire225!==t||!canHost()||D.ui.campMasterRoom!==r.id)return;
      D.ui.campRetire225=null;
      campMasterCmd({type:'campRetire225',site:t.site,expected:t.rev,plan:plan,vehicles:vehicles,confirm:true});
    });
  };
  function campMasterCmd(cmd){var r=hostRoom(D.ui.campMasterRoom);if(!r||!canHost())return false;var ret=hostCommand(r,MASTER,Object.assign({id:uid(),expected:party(r).rev},cmd));say(ret&&ret.ok?(cmd.type==='campRemoteCargo238'?'Операция поставлена в очередь, ожидается автоматическая квитанция':'Место обновлено'):ret&&ret.why||'Операция недоступна',ret&&ret.ok?'ok':'err');A.campMasterOpen(r.id,{dataset:{back:'1'}});return !!(ret&&ret.ok);}
  A.campMasterMake=function(){campMasterCmd({type:'campMake',spec:readCamp('camp-master-'),hidden:D.chk('camp-master-hidden220')});};
  A.campMasterClose=function(id){D.conf('Собрать лагерь?','Закрытие возможно лишь когда не осталось людей, транспорта или имущества.','Собрать',function(){campMasterCmd({type:'campClose',site:id});});};
  A.campMasterAbandon=function(id){D.conf('Бросить лагерь?','Занятый лагерь бросить нельзя. Оставленное имущество сохранится в месте возврата.','Бросить',function(){campMasterCmd({type:'campAbandon',site:id});});};
  A.campKnowledgeOpen220=function(id){var r=hostRoom(D.ui.campMasterRoom),loc=r&&siteRecord(party(r),id);if(!r||!loc||!loc.permanent)return;D.ui.campKnowledge220={room:r.id,site:id,rev:party(r).rev};D.modal(D.mh('Известность · '+loc.name,'<label class="tg"><input id="camp-hidden220" type="checkbox"'+(loc.hidden?' checked':'')+'> Скрыто, кроме выбранных персонажей</label>'+campAudience220(r).map(function(a){return '<label class="tg"><input type="checkbox" class="camp-known220" data-did="'+esc(a.did)+'" data-hero="'+esc(a.hero)+'"'+(arr(loc.knownHeroes220).some(function(x){return x.did===a.did&&x.hero===a.hero;})?' checked':'')+'> '+esc(a.name)+'</label>';}).join(''),btn('campKnowledgeSave220','Сохранить','')+btn('mclose','Отмена','')));};
  A.campKnowledgeSave220=function(){var t=D.ui.campKnowledge220,r=t&&hostRoom(t.room);if(!r||!canHost())return;var heroes=Array.from(document.querySelectorAll('.camp-known220:checked')).map(function(x){return {did:x.dataset.did,hero:x.dataset.hero};});var ret=hostCommand(r,MASTER,{id:uid(),type:'campKnowledge220',site:t.site,expected:t.rev,hidden:D.chk('camp-hidden220'),heroes:heroes});if(ret?.ok)A.campMasterOpen(r.id,{dataset:{back:'1'}});else say(ret?.why||'Снимок обновился','err');};
  D.campTest={spec:campSpec,context:campContext,vehicleLocation:vehicleLocation,parkLocal:vehicleParkLocal,inUse:campInUse,receive:receiveDelivery};
  /* b263: keep the original minute units for saved timings, rest and forecasts;
     a bounded seconds remainder adds six-second combat rounds exactly. */
  function seconds263(x){return x?.seconds??0;}
  function validSeconds263(x){return x?.seconds===undefined||Number.isSafeInteger(x.seconds)&&x.seconds>=0&&x.seconds<60;}
  function moment263(w){return w.elapsed*60+seconds263(w);}
  function dateMoment263(w){return (w.offset+w.elapsed)*60+(w.offsetSecond??0)+seconds263(w);}
  var duration263=D.duration263;
  function clockValid(w){return obj(w)&&w.v===1&&validId(w.id)&&nonnegative(w.rev)&&nonnegative(w.elapsed)&&validSeconds263(w)&&Number.isSafeInteger(moment263(w))&&Number.isSafeInteger(w.offset)&&Number.isSafeInteger(w.offset+w.elapsed)&&
    (w.offsetSecond===undefined||Number.isSafeInteger(w.offsetSecond)&&Math.abs(w.offsetSecond)<60)&&nonnegative(dateMoment263(w))&&typeof w.confirm==='boolean'&&positive(w.threshold)&&Array.isArray(w.log)&&(!w.proposal||obj(w.proposal)&&validId(w.proposal.id)&&positive(w.proposal.delta)&&Array.isArray(w.proposal.required)&&Array.isArray(w.proposal.votes));}
  function absoluteDate(day,time){if(!positive(day)||typeof time!=='string'||!/^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(time))return null;var a=time.split(':').map(Number),x=(day-1)*1440+a[0]*60+a[1];return nonnegative(x)&&nonnegative(x*60+(a[2]||0))?x:null;}
  function clockDate(w){var t=dateMoment263(w),m=Math.floor(t/60)%1440;return 'День '+(Math.floor(t/86400)+1)+' · '+String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')+':'+String(t%60).padStart(2,'0');}
  function dateSecond263(time){return Number(time.split(':')[2]||0);}
  function newClock(day,time){var a=absoluteDate(day,time);return a===null?null:{v:1,id:uid(),rev:0,elapsed:0,seconds:0,offset:a,offsetSecond:dateSecond263(time),confirm:false,threshold:120,proposal:null,last:null,log:[]};}
  function correctDate263(w,day,time){var a=absoluteDate(day,time);if(a===null)return false;w.offset=a-w.elapsed;w.offsetSecond=dateSecond263(time)-seconds263(w);w.rev++;return true;}
  function clockPublic(w,did){if(!clockValid(w))return null;var a=cp(w);if(did!==MASTER){a.log=a.log.map(function(x){return {id:x.id,from:x.from,to:x.to,delta:x.delta,deltaSeconds:x.deltaSeconds,fromSeconds:x.fromSeconds,toSeconds:x.toSeconds,known:x.known,missing:x.missing};});if(a.proposal){delete a.proposal.stamp;delete a.proposal.forecast;}if(a.last)delete a.last.expired;}return a;}
  function clockForHero(c){if(!c)return null;var nr=placeRoom(c),r=nr||heroRoom(c);if(nr)return party(nr).clock||null;if(r){var l=local(r,false);return l&&l.view&&l.view.clock||null;}return solo(c)?c.gameClock||null:null;}
  function clockReady(c){var nr=placeRoom(c),r=nr||heroRoom(c);return !r||!!nr||Number(r.masterBuild)>=210&&localReady(r,c);}
  // Only an exact declared number/unit, optionally simple maintenance. No
  // alternatives, rolls, summons, forms, or guessed conversion of rounds.
  function longSpec(p,raises){if(!p||typeof p.du!=='string'||p.cat==='summon'||p.id==='shapeChange')return null;var m=/^(\d+)\s*(мин(?:ут[аы]?)?|час(?:а|ов)?)(?:\s*\((\d+)\s*\/\s*(?:(\d+)\s*)?(мин(?:ут[аы]?)?|час(?:а|ов)?)\))?$/.exec(p.du.trim());if(!m)return null;
    function mins(n,u){return Number(n)*(/^час/.test(u)?60:1);}var duration=mins(m[1],m[2]);if(!positive(duration)||duration<=5)return null;
    var cost=m[3]?Number(m[3]):0,period=m[5]?mins(m[4]||1,m[5]):0;
    if(p.id==='envProtection'&&raises>0&&cost===1&&period===60)period=120; // explicit catalogue exception
    return {duration:duration,cost:positive(cost)&&positive(period)?cost:0,period:positive(period)?period:0};
  }
  function timerMoment263(t){return t.ends*60+seconds263(t);}
  function timerValid(t){return obj(t)&&validId(t.clockId)&&nonnegative(t.ends)&&validSeconds263(t)&&nonnegative(timerMoment263(t))&&nonnegative(t.cost)&&nonnegative(t.period);}
  D.gameClockTag=function(c,e,p){var w=clockForHero(c),x=longSpec(p,e.raises||0);if(!clockValid(w)||!clockReady(c)||!x||e.remain!==0||!nonnegative(w.elapsed+x.duration))return false;
    e.gameTime={clockId:w.id,ends:w.elapsed+x.duration,cost:e.by==='remote'?0:x.cost,period:x.period};if(seconds263(w))e.gameTime.seconds=seconds263(w);return true;};
  D.gameClockTagRound270=function(c,e,summon){
    const w=clockForHero(c);
    if(!D.maintenanceLocal270?.(c)||c.combat?.active||!clockValid(w)||!clockReady(c)||!e||e.gameTime||!positive(e.remain)||!positive(e.maintain))return false;
    const end=moment263(w)+e.remain*6,period=(e.maintenance270?.periodRounds||1)*6;
    if(!nonnegative(end)||!positive(period))return false;
    e.gameTime={clockId:w.id,ends:Math.floor(end/60),seconds:end%60,cost:e.maintain,period:0,periodSeconds270:period,round270:true};
    if(!summon){e.remain=0;e.dtxt='игровой срок';}
    return true;
  };
  // Empty/informational powers may be marked manually as already cast at the
  // table. This creates only a countdown marker, no bonuses or activation cost.
  D.gameClockTrack=function(c,pid,raises,mine){if(!c||!c.locked)return false;var ok=write(function(){var h=D.get(c.id),w=clockForHero(h),p=D.pwr(pid),n=Number(raises),x=longSpec(p,n);if(!h||!clockValid(w)||!clockReady(h)||!x||!Number.isInteger(n)||n<0||n>3||timerRows(h,w).some(function(row){return h.res.effects.some(function(e){return e.id===row.id&&e.powerId===pid;});}))return false;
      var e={id:uid(),powerId:pid,name:p.n,by:mine?'self':'remote',remain:0,maintain:0,bonuses:{},raises:n,dtxt:p.du,desc:'Отмечено за столом; только таймер',manualGameTime:true};h.res.effects.push(e);if(!D.gameClockTag(h,e,p))return false;if(mine)D.maintenanceLocalInit270?.(h,e);h.ut=now();return true;});
    if(ok&&D.campaignHeroChanged)D.campaignHeroChanged();return !!ok;};
  D.gameClockEffectLabel=function(c,e){var w=clockForHero(c),t=e&&e.gameTime;return clockValid(w)&&timerValid(t)&&t.clockId===w.id?'игровое время: '+duration263(timerMoment263(t)-moment263(w)):null;};
  D.gameClockExtend=function(c,id,rev){var why='Недостаточно ОС, нет текущего времени или поддержание особое';var ok=write(function(){var h=D.get(c.id),w=clockForHero(h),e=h&&(D.maintenanceFind270?.(h,id)||D.find(h.res.effects,id)),t=e&&e.gameTime,period=t&&(positive(t.periodSeconds270)?t.periodSeconds270:t.period*60);if(!clockValid(w)||!clockReady(h)||!timerValid(t)||t.clockId!==w.id||e.by==='remote'||timerMoment263(t)<=moment263(w)||!positive(t.cost)||!positive(period)||h.res.pp<t.cost||!nonnegative(timerMoment263(t)+period))return false;
      if(D.maintenanceLocal270?.(h)&&D.maintenanceOwn270?.(h,e)){if(!D.maintenanceDebit270(h,e,false,rev===undefined?e.maintenance270.rev:rev))return false;}
      else if(D.maintenanceLocal270?.(h))return false;
      else h.res.pp-=t.cost;const end=timerMoment263(t)+period;t.ends=Math.floor(end/60);t.seconds=end%60;if(t.round270&&e.isTransform||t.round270&&arr(h.summoned).includes(e))e.remain=Math.ceil((end-moment263(w))/6);h.gameClockLog=arr(h.gameClockLog).concat([{kind:'extend',clockId:w.id,elapsed:w.elapsed,name:e.name,cost:t.cost,ends:t.ends}]).slice(-100);h.ut=now();return true;});say(ok?'Длительный эффект продлён':why,ok?'ok':'err');if(ok){D.render(true);if(D.campaignHeroChanged)D.campaignHeroChanged();D.partyTick(true);}return !!ok;};
  D.gameClockManualExtend270=function(c,id,ends,seconds,period){
    const ok=write(()=>{const h=D.get(c.id),w=clockForHero(h),e=D.find(h?.res.effects||[],id),t=e?.gameTime;
      if(!clockValid(w)||!clockReady(h)||!timerValid(t)||t.clockId!==w.id||t.ends!==ends||seconds263(t)!==seconds||timerMoment263(t)<=moment263(w)||!positive(period)||!nonnegative(t.ends+period))return false;
      t.ends+=period;h.ut=now();return true;});
    if(ok){D.render(true);D.campaignHeroChanged?.();D.partyTick(true);}return !!ok;
  };
  function timerRows(c,w){return arr(c&&c.res&&c.res.effects).concat(arr(c?.summoned).filter(e=>e.gameTime?.round270)).filter(function(e){return e&&!e.maintenanceLink270&&(e.remain===0||e.gameTime?.round270)&&timerValid(e.gameTime)&&e.gameTime.clockId===w.id;}).map(function(e){return {id:e.id,name:String(e.name||'Эффект').slice(0,100),ends:e.gameTime.ends,...(seconds263(e.gameTime)?{seconds:seconds263(e.gameTime)}:{})};});}
  function clockReport(c,w){var rows=timerRows(c,w);return {hero:c.id,clockId:w.id,elapsed:w.elapsed,seconds:seconds263(w),rev:w.rev,at:now(),rows:rows.slice(0,100),partial:rows.length>100};}
  function reportValid(g,w){return obj(g)&&validId(g.hero)&&g.clockId===w.id&&nonnegative(g.elapsed)&&validSeconds263(g)&&moment263(g)<=moment263(w)&&nonnegative(g.rev)&&g.rev<=w.rev&&Number.isFinite(g.at)&&Array.isArray(g.rows)&&g.rows.length<=100&&new Set(g.rows.map(function(e){return e.id;})).size===g.rows.length&&g.rows.every(function(e){return obj(e)&&validId(e.id)&&typeof e.name==='string'&&e.name.length<=100&&nonnegative(e.ends)&&validSeconds263(e)&&nonnegative(timerMoment263(e));});}
  function clockLocals(r){return arr(D.S.chars).filter(function(c){return placeRoom(c)===r;});}
  function clockForecast(w,delta,p,r,c){if(!clockValid(w)||!positive(delta)||!nonnegative(w.elapsed+delta)||!nonnegative(dateMoment263(w)+delta*60)||!nonnegative(moment263(w)+delta*60))return null;
    var end=w.elapsed+delta,expired=[],missing=[],required=[],spring=[];
    function checkSpring(h){var sp=h&&h.restState&&h.restState.spring;if(!sp||sp.clockId!==w.id||sp.shutdown||!repairable(h)||!nonnegative(sp.woundAt)||!nonnegative(sp.cycles))return;var period=positive(sp.period)?sp.period:restRules(h).hours*60,cycles=Math.max(0,Math.floor((end-sp.woundAt)/period)-sp.cycles);if(cycles)spring.push({hero:h.id,name:h.name,cycles:cycles,shutdown:cycles>3-h.res.fa});}
    function add(rows,hero,label){rows.forEach(function(e){if(timerMoment263(e)>moment263(w)&&timerMoment263(e)<=moment263(w)+delta*60)expired.push({hero:hero,name:label,effect:e.name,id:e.id,ends:e.ends,...(seconds263(e)?{seconds:seconds263(e)}:{})});});}
    if(r){clockLocals(r).forEach(function(h){add(timerRows(h,w),h.id,h.name);checkSpring(h);});arr(r.players).forEach(function(m){if(!m.heroId||m.kicked)return;required.push({did:m.did,hero:m.heroId,name:m.heroName||m.name||'Игрок'});var g=arr(p.clockReports).find(function(x){return x.did===m.did&&x.hero===m.heroId&&x.clockId===w.id;});if(!g||g.partial||moment263(g)!==moment263(w))missing.push(m.heroName||m.name||m.did);if(g)add(g.rows,m.heroId,m.heroName||m.name||'Игрок');});}
    else if(c){add(timerRows(c,w),c.id,c.name);checkSpring(c);}
    expired.sort(function(a,b){return (a.hero+'|'+a.id).localeCompare(b.hero+'|'+b.id);});required.sort(function(a,b){return a.did.localeCompare(b.did);});missing.sort();
    var stamp=JSON.stringify([w.id,w.elapsed,delta,expired,required.map(function(a){return [a.did,a.hero];}),missing,spring,...(seconds263(w)?[seconds263(w)]:[])]);
    return {end:end,expired:expired,required:required,missing:missing,stamp:stamp,spring:spring};
  }
  function clockApplyHero(c,w,restConfigOverride,sceneOverride){if(!c||!clockValid(w))return {changed:false,notice:''};var prev=c.gameClockSeen;if(prev&&prev.id===w.id&&(moment263(prev)>moment263(w)||prev.rev>w.rev))return {changed:false,notice:''};
    var waterCount=waterSyncClock(c,w,sceneOverride);var springNotice=springSync(c,w,restConfigOverride?restConfig(restConfigOverride):restRules(c));var before=arr(c.res.effects);
    if(D.maintenanceLocal270?.(c)){
      // Advance the actual existing timer at each paid boundary. Expired
      // unmaintained rows are ignored, never resurrected.
      const blocked=new Set();
      for(;;){
        const e=(D.maintenanceRows270?.(c)||before).filter(x=>!blocked.has(x.id)&&D.maintenanceOwn270(c,x)&&timerValid(x.gameTime)&&x.gameTime.clockId===w.id&&timerMoment263(x.gameTime)<=moment263(w))
          .sort((a,b)=>timerMoment263(a.gameTime)-timerMoment263(b.gameTime)||String(a.id).localeCompare(String(b.id)))[0];
        if(!e)break;
        const t=e.gameTime,period=positive(t.periodSeconds270)?t.periodSeconds270:t.period*60,end=timerMoment263(t)+period;
        if(!positive(period)||!nonnegative(end)||!D.maintenanceDebit270(c,e,true,e.maintenance270.rev)){blocked.add(e.id);continue;}
        t.ends=Math.floor(end/60);t.seconds=end%60;c.ut=now();
      }
    }
    var expired=timerRows(c,w).filter(function(e){return timerMoment263(e)<=moment263(w);}),ids=new Set(expired.map(function(x){return x.id;}));if(expired.length){c.res.effects=before.filter(function(e){return !ids.has(e.id)||!timerValid(e.gameTime)||e.gameTime.clockId!==w.id||e.remain!==0||timerMoment263(e.gameTime)>moment263(w);});if(D.maintenanceRemove270)D.maintenanceRemove270(c,new Set(arr(c.summoned).filter(e=>ids.has(e.id)).map(e=>e.id)));c.ut=now();}
    arr(c.summoned).filter(e=>e.gameTime?.round270&&e.gameTime.clockId===w.id).forEach(e=>{e.remain=Math.max(0,Math.ceil((timerMoment263(e.gameTime)-moment263(w))/6));});
    c.gameClockSeen={id:w.id,elapsed:w.elapsed,seconds:seconds263(w),rev:w.rev};
    var advance=prev&&prev.id===w.id?w.elapsed-prev.elapsed:0,advanceSec=prev&&prev.id===w.id?moment263(w)-moment263(prev):0,notice=advance>0?'Игровое время: +'+duration263(advanceSec)+' · '+clockDate(w):'';
    if(waterCount)notice+=(notice?' · ':'')+'Погружение: '+waterCount+' ожидающих проверок Выносливости';
    if(springNotice)notice+=(notice?' · ':'')+springNotice;
    if(expired.length)notice+=(notice?' · ':'')+'Истекло: '+expired.map(function(e){return e.name;}).join(', ');
    if(advanceSec||expired.length)c.gameClockLog=arr(c.gameClockLog).concat([{kind:'apply',clockId:w.id,elapsed:w.elapsed,seconds:seconds263(w),delta:advance,deltaSeconds:advanceSec,expired:expired.map(function(e){return {id:e.id,name:e.name,ends:e.ends};})}]).slice(-100);
    return {changed:!!expired.length||!!springNotice||!!waterCount,notice:notice};
  }
  function clockCommit(w,f,p,r,c,op,isRest){var old=w.elapsed;w.elapsed=f.end;w.rev++;w.proposal=null;var x={id:op,from:old,to:w.elapsed,delta:w.elapsed-old,known:f.expired.length,missing:f.missing.length,expired:f.expired};if(isRest){x.rest=true;if(c&&c.restState)c.restState.plans=arr(c.restState.plans).map(function(z){return Object.assign({},z,{completed:z.start+z.minutes<=x.delta});});if(p)p.restPlans=restPlans(p).map(function(z){return z.clockId===w.id&&!z.completed?Object.assign({},z,{completed:z.start+z.minutes<=x.delta,restOp:op}):z;});}w.last=x;w.log=w.log.concat([x]).slice(-100);
    if(r){D.maintenanceClockSync270?.(r,w);clockLocals(r).forEach(function(h){clockApplyHero(h,w);});}else if(c)clockApplyHero(c,w);
    if(D.npcSyncCombat)D.npcSyncCombat();
  }
  function advanceRoundClock263(w,p,r,c,op){
    if(!clockValid(w)||w.log.some(function(x){return x.id===op;})||!nonnegative(moment263(w)+6)||!nonnegative(dateMoment263(w)+6))return false;
    var old=w.elapsed,oldSecond=seconds263(w),from=moment263(w),end=from+6,expired=[],missing=0;
    var locals=p?clockLocals(r):c?[c]:[];
    function collect(rows,name,hero){rows.forEach(function(z){if(timerMoment263(z)>from&&timerMoment263(z)<=end)expired.push({hero,name,effect:z.name,id:z.id,ends:z.ends,...(seconds263(z)?{seconds:seconds263(z)}:{})});});}
    locals.forEach(function(h){collect(timerRows(h,w),h.name,h.id);});
    if(p)arr(r.players).forEach(function(m){if(!m.heroId||m.kicked)return;var g=arr(p.clockReports).find(function(z){return z.did===m.did&&z.hero===m.heroId&&z.clockId===w.id;});if(!g||g.partial||moment263(g)!==from)missing++;else collect(g.rows,m.heroName||m.name||'Игрок',m.heroId);});
    w.elapsed=Math.floor(end/60);w.seconds=end%60;w.rev++;
    if(w.proposal)w.proposal.invalid=true; // an older manual-time forecast is no longer current
    var x={id:op,from:old,to:w.elapsed,delta:w.elapsed-old,fromSeconds:oldSecond,toSeconds:w.seconds,deltaSeconds:6,known:expired.length,missing:missing,expired:expired};
    w.last=x;w.log=w.log.concat([x]).slice(-100);
    if(p)p.rev++;if(r)D.maintenanceClockSync270?.(r,w);locals.forEach(function(h){clockApplyHero(h,w);});
    return true;
  }
  D.clockRound263=function(r,op){
    if(!r||!r.id||!arr(D.S.rooms).includes(r))return false;
    var p=party(r);return advanceRoundClock263(p.clock,p,r,null,op);
  };
  D.clockSoloRound263=function(c){
    if(!solo(c)||!c.combat?.active)return false;
    return advanceRoundClock263(c.gameClock,null,null,c,uid());
  };
  function clockHost(p,r,did,cmd){var master=did===MASTER,m=member(r,did),w=p.clock;
    if(cmd.type==='clockInit'){if(!master||w)return result(false,'Только мастер, календарь ещё не задан');var x=newClock(cmd.day,cmd.time);if(!x)return result(false,'Введите начальный день и время');p.clock=x;clockLocals(r).forEach(function(c){clockApplyHero(c,x);});return result(true);}
    if(!clockValid(w)||cmd.expected!==w.rev)return result(false,'Игровое время или предложение изменилось');
    if(!master&&(!m||m.kicked||Number(m.build)<210||m.heroId!==cmd.hero||cmd.type!=='clockVote'))return result(false,'Только мастер управляет временем');
    if(cmd.type==='clockDisplay'){if(!master||w.proposal)return result(false,'Сначала отмените предложение');if(!correctDate263(w,cmd.day,cmd.time))return result(false,'Некорректная дата');return result(true);}
    if(cmd.type==='clockPrefs'){if(!master||w.proposal||typeof cmd.confirm!=='boolean'||!positive(cmd.threshold))return result(false,'Некорректный порог или предложение активно');w.confirm=cmd.confirm;w.threshold=cmd.threshold;w.rev++;return result(true);}
    if(cmd.type==='clockCancel'){if(!master||!w.proposal||w.proposal.id!==cmd.proposal)return result(false,'Предложение не существует');D.maintenanceCancelClockOffer270?.(r,w);w.proposal=null;w.rev++;return result(true);}
    if(cmd.type==='clockAdvance'){
      if(!master||w.proposal)return result(false,'Сначала завершите/отмените предложение');var f=clockForecast(w,cmd.delta,p,r);if(!f||cmd.stamp!==f.stamp)return result(false,'Прогноз изменился. Откройте его снова');
      if(w.confirm&&cmd.delta>=w.threshold&&f.required.length){w.proposal={id:uid(),delta:cmd.delta,required:f.required,votes:[],stamp:f.stamp,forecast:f.expired,known:f.expired.length,missing:f.missing,invalid:false,rest:cmd.rest===true};w.rev++;return result(true,'','pending');}
      if(D.maintenancePrepareClock270?.(r,w,cmd.delta,cmd.forceMaintenance270===true))return result(true,'Ожидаются автоматические продления. Повторите промотку после квитанций или подтвердите без ожидания.','pending');
      clockCommit(w,f,p,r,null,cmd.id,cmd.rest===true);return result(true);
    }
    var q=w.proposal;if(!q||cmd.proposal!==q.id||q.invalid)return result(false,'Предложение изменено, отмените и предложите повторно');
    if(cmd.type==='clockVote'){
      if(master||typeof cmd.yes!=='boolean'||!q.required.some(function(a){return a.did===did&&a.hero===cmd.hero;})||!reportValid(cmd.report,w)||cmd.report.hero!==cmd.hero||moment263(cmd.report)!==moment263(w))return result(false,'Нужен актуальный отчёт самого приглашённого персонажа');
      var old=arr(p.clockReports).find(function(x){return x.did===did;});if(old&&old.hero===cmd.hero&&old.clockId===w.id&&old.at>cmd.report.at)return result(false,'Отчёт устарел');
      p.clockReports=arr(p.clockReports).filter(function(x){return x.did!==did;}).concat([Object.assign({did:did},cp(cmd.report))]);
    }
    var f=clockForecast(w,q.delta,p,r);if(!f||q.stamp!==f.stamp){q.invalid=true;w.rev++;return result(false,'Прогноз изменился; отмените предложение');}
    if(cmd.type==='clockVote'){
      if(master||typeof cmd.yes!=='boolean'||!q.required.some(function(a){return a.did===did&&a.hero===cmd.hero;}))return result(false,'Ответить может только приглашённый персонаж');
      q.votes=q.votes.filter(function(v){return v.did!==did;}).concat([{did:did,hero:cmd.hero,yes:cmd.yes}]);w.rev++;return result(true);
    }
    if(cmd.type==='clockCommit'){
      if(!master||!q.required.every(function(a){return q.votes.some(function(v){return v.did===a.did&&v.hero===a.hero&&v.yes===true;});}))return result(false,'Не все приглашённые подтвердили');
      if(D.maintenancePrepareClock270?.(r,w,q.delta,cmd.forceMaintenance270===true))return result(true,'Ожидаются автоматические продления. Повторите промотку после квитанций или подтвердите без ожидания.','pending');
      clockCommit(w,f,p,r,null,cmd.id,q.rest===true);return result(true);
    }
    return result(false,'Неизвестная операция');
  }
  function saveClockReport(r,did,g){var p=party(r),w=p.clock,m=member(r,did);if(!clockValid(w)||!m||m.kicked||Number(m.build)<210||!reportValid(g,w)||g.hero!==m.heroId)return;
    var old=arr(p.clockReports).find(function(x){return x.did===did;});if(old&&old.hero===g.hero&&old.clockId===g.clockId&&old.at>g.at)return;
    if(old&&old.hero===g.hero&&old.clockId===g.clockId&&moment263(old)===moment263(g)&&old.partial===g.partial&&JSON.stringify(old.rows)===JSON.stringify(g.rows))return;
    write(function(){var live=hostRoom(r.id),p=live&&ensure(live),w=p&&p.clock;if(!clockValid(w)||!reportValid(g,w))return false;p.clockReports=arr(p.clockReports).filter(function(x){return x.did!==did;}).concat([Object.assign({did:did},cp(g))]);
      if(w.proposal&&!w.proposal.invalid){var f=clockForecast(w,w.proposal.delta,p,live);if(!f||f.stamp!==w.proposal.stamp){w.proposal.invalid=true;w.rev++;p.rev++;}}return true;},false);
  }
  D.gameClockLocal=function(c,cmd){if(!solo(c)||!c.locked)return false;var info='';var ok=write(function(){var h=D.get(c.id),w=h&&h.gameClock;if(!h)return false;
      if(cmd.type==='clockInit'){if(w)return false;w=newClock(cmd.day,cmd.time);if(!w)return false;h.gameClock=w;clockApplyHero(h,w);return true;}
      if(!clockValid(w)||cmd.expected!==w.rev)return false;
      if(cmd.type==='clockDisplay'){return correctDate263(w,cmd.day,cmd.time);}
      if(cmd.type!=='clockAdvance')return false;
      var f=clockForecast(w,cmd.delta,null,null,h);if(!f||f.stamp!==cmd.stamp)return false;clockCommit(w,f,null,null,h,uid(),cmd.rest===true);info=f.expired.length?' · истекло: '+f.expired.map(function(e){return e.effect;}).join(', '):'';return true;
    });if(ok&&cmd.type==='clockAdvance')say('Игровое время: +'+cmd.delta+' мин'+info,'i');return !!ok;};
  function clockContext(c,master){if(master){var r=hostRoom(D.ui.clockMasterRoom);return r&&canHost()?{r:r,p:party(r),w:party(r).clock,master:true,ready:true}:null;}var x=campContext(c);if(!x)return null;x.w=clockForHero(c);x.master=false;x.ready=x.ready&&clockReady(c);return x;}
  function clockReadDate(prefix){return {day:Number(val(prefix+'day')),time:val(prefix+'time')};}
  function clockInputs(prefix,w){var valid=clockValid(w),t=valid?dateMoment263(w):null,time=valid?clockDate(w).split(' · ')[1]:'';return '<div class="fg"><label class="fld">День<input type="number" min="1" step="1" id="'+prefix+'day" value="'+(t===null?'':Math.floor(t/86400)+1)+'"></label><label class="fld">Время<input type="time" step="1" id="'+prefix+'time" value="'+time+'"></label></div>'; }
  // b215 / mockup 2: this draft is presentation only. The authoritative
  // forecast/stamp, vote, commit and display correction remain unchanged.
  function clockDraftMinutes(hours,minutes){
    if(hours===''||minutes==='')return null;
    var h=Number(hours),m=Number(minutes),n=h*60+m;
    return nonnegative(h)&&nonnegative(m)&&m<60&&positive(n)?n:null;
  }
  function clockDraftPreview(q,n){
    var w=q.w,f=clockForecast(w,n,q.p,q.master?q.r:null,q.c);
    if(!f)return '<p class="sub">Укажите положительный интервал.</p>';
    var end=Object.assign({},w,{elapsed:f.end}),consent=q.master&&w.confirm&&n>=w.threshold&&f.required.length;
    return '<div class="clock-preview-date"><span class="sub">После промотки</span><b>'+esc(clockDate(end))+'</b></div>'+
      '<div class="clock-preview-meta"><span>Истекут эффекты: <b>'+f.expired.length+'</b></span><span>Нет актуальных сведений: <b>'+f.missing.length+'</b></span></div>'+
      (f.expired.length?'<p class="sub">'+esc(f.expired.map(function(e){return e.name+': '+e.effect;}).join('; '))+'</p>':'')+
      (f.missing.length?'<p class="sub">Ожидаем сведения: '+esc(f.missing.join(', '))+'</p>':'')+
      (f.spring.length?'<p class="sub">Пружина: '+esc(f.spring.map(function(z){return z.name+' · просроченных циклов '+z.cycles+(z.shutdown?' · отключение':'');}).join('; '))+'</p>':'')+
      '<p class="sub">'+(consent?'Потребуется согласие участников: '+f.required.length:'Дополнительное согласие участников не требуется.')+'</p>';
  }
  function clockDraftHtml(q,prefix,config){
    var off=!!q.w.proposal||!q.ready,disabled=off?' disabled':'';
    return '<div class="clock-draft215"><h4>Промотать время</h4>'+durationPresets216(prefix+'delta',5,off,true)+
      '<div class="clock-slider215"><div class="clock-slider-label"><label for="'+prefix+'range">Интервал</label><output data-clock-duration>'+5+' мин</output></div><input id="'+prefix+'range" type="range" min="0" max="480" step="5" value="5" data-clock-draft="range"'+disabled+'><div class="clock-ticks"><span>0</span><span>2 ч</span><span>4 ч</span><span>6 ч</span><span>8 ч</span></div></div>'+
      '<div class="clock-exact215"><label class="fld">Часы<input type="number" min="0" step="1" value="0" data-clock-draft="hours"'+disabled+'></label><label class="fld">Минуты<input type="number" min="0" max="59" step="1" value="5" data-clock-draft="minutes"'+disabled+'></label><input id="'+prefix+'delta" type="hidden" value="5"></div>'+
      '<div class="clock-preview215" data-clock-preview aria-live="polite">'+(off?'<p class="sub">Промотка сейчас недоступна.</p>':clockDraftPreview(q,5))+'</div>'+
      '<button class="btn bg clock-advance215" data-a="clockAdvanceAsk" data-id="" '+config+disabled+'>Продолжить · проверить прогноз</button></div>';
  }
  function clockPanel(c,x,master,overlay){var q=master?clockContext(null,true):clockContext(c,false);if(!q)return '';var w=q.w,controller=master||!q.r,prefix=master?'gm-clock-':overlay?'overlay-clock-':'local-clock-',config='data-master="'+(master?'1':'0')+'"';
    var out='<div class="party-panel clock-panel clock-panel215" data-clock-prefix="'+prefix+'"'+(c?' data-clock-hero="'+esc(c.id)+'"':'')+(overlay?' data-clock-overlay="1" data-clock-rev="'+(w?esc(w.id)+':'+w.rev:'')+'"':'')+'><h3>'+D.ic('clock215')+' Игровое время</h3>';
    if(!clockValid(w)){return out+'<p class="sub">Начальная дата ещё не задана.</p>'+(controller?clockInputs(prefix,null)+btn('clockInit','Установить начало','',config):'Мастер задаёт время кампании.')+'</div>';}
    var dateParts=clockDate(w).split(' · '),hour=Math.floor(dateMoment263(w)%86400/3600),phase=hour<6?'Ночь':hour<12?'Утро':hour<18?'День':hour<22?'Вечер':'Ночь';
    out+='<div class="clock-current215"><div class="clock-current-face215"><div><b class="clock-date clock-date215">'+esc(dateParts[1])+'</b><span class="sub">'+esc(dateParts[0])+'</span></div><span class="clock-phase215">'+D.ic(hour<6||hour>=18?'moon215':'sun215')+phase+'</span></div><span class="sub">Прошло '+duration263(moment263(w))+' игрового времени · '+(q.ready?'актуально':'офлайн / устаревшие сведения')+'</span></div>';
    if(!controller)out+='<p class="sub clock-player-note215">Игровое время задаёт кампания. Здесь отображаются предложение мастера и подтверждение, если оно требуется.</p>';
    if(controller){out+='<details><summary>Исправить отображаемую дату (без эффектов)</summary>'+clockInputs(prefix,w)+btn('clockDisplay','Исправить','',config,!!w.proposal)+'</details>';
      if(master)out+='<div class="clock-prefs215"><label class="tg"><input id="gm-clock-confirm" type="checkbox"'+(w.confirm?' checked':'')+'> Подтверждение игроков от порога (мин)</label>'+inp('gm-clock-threshold',w.threshold,1)+btn('clockPrefs','Сохранить','',config,!!w.proposal)+'</div>';
      out+=clockDraftHtml(q,prefix,config);
    }
    if(w.proposal){var pr=w.proposal;out+='<div class="party-panel"><b>Предложение: +'+pr.delta+' мин</b><p class="sub">Известных истекающих эффектов: '+pr.known+' · нет актуальных сведений: '+pr.missing.length+'</p>'+(pr.invalid?'<p class="rnote">Прогноз изменился, мастер должен отменить и предложить заново.</p>':'')+pr.required.map(function(a){var v=pr.votes.find(function(x){return x.did===a.did&&x.hero===a.hero;});return '<p class="sub">'+esc(a.name)+': '+(!v?'ожидается':v.yes?'согласен':'отказ')+'</p>';}).join('');
      if(master)out+=btn('clockCommit','Подтвердить промотку',pr.id,config,pr.invalid||!pr.required.every(function(a){return pr.votes.some(function(v){return v.did===a.did&&v.hero===a.hero&&v.yes===true;});}))+btn('clockCancel','Отменить предложение',pr.id,config);
      else if(q.r&&!q.npc&&q.ready&&!pr.invalid&&pr.required.some(function(a){return a.did===q.did&&a.hero===c.id;}))out+=btn('clockVote','Согласен',pr.id,'data-yes="1"')+btn('clockVote','Отказ',pr.id,'data-yes="0"');
      out+='</div>';
    }
    if(c){var ps=arr(c.pw).map(function(z){return D.heroPower?D.heroPower(c,z.id):D.pwr(z.id);}).filter(function(p){return !!longSpec(p,0);}),external=D.POWERS().filter(function(p){return !!longSpec(p,0);});if(!overlay){var raises=[['0','Без подъёма'],['1','1 подъём'],['2','2 подъёма'],['3','3 подъёма']];out+='<details><summary>Отметить применённую за столом длительную силу</summary>'+(ps.length?options(ps.map(function(p){return [p.id,p.n+' · '+longSpec(p,0).duration+' мин'];}),'clock-track-power','')+options(raises,'clock-track-raises','0')+'<input type="checkbox" id="clock-track-mine" checked hidden>'+btn('clockTrack','Отметить только таймер','', '',!q.ready):'<p class="sub">Нет изученных сил с подходящей длительностью.</p>')+'</details>';if(external.length)out+='<details><summary>Внешняя сила · резервный таймер</summary><p class="sub">Только отметка времени внешнего эффекта, без активации и расхода ПС.</p>'+options(external.map(function(p){return [p.id,p.n+' · '+longSpec(p,0).duration+' мин'];}),'clock-external-power','')+options(raises,'clock-external-raises','0')+btn('clockTrackExternal215','Отметить только внешний таймер','', '',!q.ready)+'</details>';}var rows=timerRows(c,w);if(rows.length)out+='<details><summary>Длительные эффекты · '+rows.length+'</summary>'+rows.map(function(e){var t=D.find(c.res.effects,e.id).gameTime;return '<div class="row"><span>'+esc(e.name)+' · '+Math.max(0,e.ends-w.elapsed)+' мин</span>'+(t.cost&&!overlay?btn('effextend','Продлить · '+t.cost+' ПС',e.id):'')+'</div>';}).join('')+'</details>';}
    if(master&&w.maintenanceOffer270){out+='<p class="sub">Автоподдержание: ожидаются квитанции до промотки '+w.maintenanceOffer270.delta+' мин. Уже оплаченные продления сохраняются.</p>'+btn('clockMaintenanceRetry270','Повторить промотку','',config)+btn('clockMaintenanceForce270','Продвинуть без ожидания','',config);}
    if(c&&arr(c.gameClockLog).length)out+='<details><summary>Фактические изменения персонажа · '+c.gameClockLog.length+'</summary>'+c.gameClockLog.slice().reverse().map(function(e){return '<p class="sub">'+esc(e.kind==='extend'?'Поддержание: '+e.name+' · −'+e.cost+' ПС':'Применено времени: +'+duration263(e.deltaSeconds??((e.delta||0)*60))+(arr(e.expired).length?' · истекли: '+e.expired.map(function(x){return x.name;}).join(', '):''))+'</p>';}).join('')+'</details>';
    out+='<details><summary>Журнал игрового времени · '+w.log.length+'</summary>'+w.log.slice().reverse().map(function(e){return '<p class="sub">+'+duration263(e.deltaSeconds??(e.delta*60))+' · истекло известных: '+e.known+(e.missing?' · неизвестных участников: '+e.missing:'')+(e.expired&&e.expired.length?' · '+esc(e.expired.map(function(x){return x.name+': '+x.effect;}).join(', ')):'')+'</p>';}).join('')+'</details></div>';return out;
  }
  function clockRun(q,cmd){if(!q||!q.ready)return false;if(q.w)cmd.expected=q.w.rev;
    if(q.master){var ret=hostCommand(q.r,MASTER,Object.assign({id:uid()},cmd));say(ret&&ret.ok?(ret.why||(cmd.type==='clockAdvance'||cmd.type==='clockCommit'?'Игровое время / предложение сохранено':'Настройка времени сохранена')):ret&&ret.why||'Операция недоступна',ret&&ret.ok?'ok':'err');if(cmd.rest===true)A.campMasterOpen(q.r.id,{dataset:{back:'1'}});else A.clockMasterOpen(q.r.id,{dataset:{back:'1'}});return !!ret&&ret.ok;}
    if(q.r){if(cmd.type!=='clockVote'||q.npc)return false;cmd.report=clockReport(q.c,q.w);return queue(q.r,q.c,cmd);}
    var ok=D.gameClockLocal(q.c,cmd);if(ok){D.render(true);if(q.prefix==='overlay-clock-')A.clockHeroOpen215(q.c.id);}else say('Проверьте дату или актуальность прогноза','err');return ok;
  }
  A.clockMasterOpen=function(id,el){var r=hostRoom(id);if(!r||!canHost())return;D.ui.clockMasterRoom=id;D.partyHostModal(D.mh('Игровое время · '+r.name,clockPanel(null,null,true),btn('netnoticereturn','Назад','')),!!(el&&el.dataset.back));};
  function clockActionContext(el){var box=el&&el.closest&&el.closest('[data-clock-prefix]'),hero=box&&box.dataset.clockHero?D.get(box.dataset.clockHero):D.cur(),master=!!(el&&el.dataset.master==='1'||box&&box.dataset.clockPrefix==='gm-clock-'),q=clockContext(hero,master);if(q)q.prefix=box?box.dataset.clockPrefix:master?'gm-clock-':'local-clock-';return q;}
  document.addEventListener('input',function(e){
    var el=e.target;if(!el||!el.dataset||!el.dataset.clockDraft||!el.closest)return;
    var box=el.closest('[data-clock-prefix]'),q=clockActionContext(el);if(!box||!q||!q.ready||!q.w||q.w.proposal)return;
    var hours=box.querySelector('[data-clock-draft="hours"]'),minutes=box.querySelector('[data-clock-draft="minutes"]'),range=box.querySelector('[data-clock-draft="range"]'),total=box.querySelector('input[type="hidden"]'),preview=box.querySelector('[data-clock-preview]'),output=box.querySelector('[data-clock-duration]'),go=box.querySelector('.clock-advance215');
    if(!hours||!minutes||!range||!total||!preview||!output||!go)return;
    if(el===range){var n=Number(range.value);hours.value=Math.floor(n/60);minutes.value=n%60;}
    var delta=clockDraftMinutes(hours.value,minutes.value);
    if(el!==range&&delta!==null)range.value=Math.min(480,delta);
    durationPressed216(box.querySelector('.duration-presets216'),delta);total.value=delta===null?'':delta;output.textContent=delta===null?'Укажите интервал':Math.floor(delta/60)+' ч '+delta%60+' мин';preview.innerHTML=clockDraftPreview(q,delta);go.disabled=delta===null||!clockForecast(q.w,delta,q.p,q.master?q.r:null,q.c);
  });
  A.clockPreset216=function(id,el){var n=Number(id),box=el&&el.closest('[data-clock-prefix]'),q=clockActionContext(el);if(!DUR216.includes(n)||!box||el.disabled||!q||!q.ready||!q.w||q.w.proposal)return;var h=box.querySelector('[data-clock-draft="hours"]'),m=box.querySelector('[data-clock-draft="minutes"]');if(!h||!m||h.disabled||m.disabled)return;h.value=Math.floor(n/60);m.value=n%60;h.dispatchEvent(new Event('input',{bubbles:true}));};
  A.clockInit=function(id,el){var q=clockActionContext(el);if(!q)return;clockRun(q,Object.assign({type:'clockInit'},clockReadDate(q.prefix)));};
  A.clockDisplay=function(id,el){var q=clockActionContext(el);if(!q)return;clockRun(q,Object.assign({type:'clockDisplay'},clockReadDate(q.prefix)));};
  A.clockPrefs=function(id,el){var q=clockActionContext(el);if(q&&q.master)clockRun(q,{type:'clockPrefs',confirm:D.chk('gm-clock-confirm'),threshold:Number(val('gm-clock-threshold'))});};
  A.clockAdvanceAsk=function(id,el){var q=clockActionContext(el);if(!q||!q.ready||!q.w||q.w.proposal)return;var n=id?Number(id):Number(val(q.prefix+'delta')),f=clockForecast(q.w,n,q.p,q.master?q.r:null,q.c);if(!f){say('Интервал должен быть положительным целым числом минут','err');return;}
    var w=q.w,txt='+'+n+' мин. Истекают известные эффекты: '+(f.expired.length?f.expired.map(function(e){return e.name+': '+e.effect;}).join('; '):'нет')+(f.missing.length?'. Нет актуального отчёта: '+f.missing.join(', ')+'. Их эффекты будут сверены при получении времени.':'')+(q.master&&w.confirm&&n>=w.threshold&&f.required.length?'. Сначала потребуется согласие всех приглашённых; до этого время не изменится.':'')+(el&&el.dataset.rest==='1'?'. Коллективный отдых: планы выполняются в один интервал; провиант, лечение и проверки подтверждаются отдельно. '+(q.p?restPlans(q.p).filter(function(z){return !z.completed;}).map(function(z){return (z.start+z.minutes>n?'НЕ ПОМЕЩАЕТСЯ: ':'')+REST_ACT[z.action]+' '+z.start+'–'+(z.start+z.minutes);}).join('; '):''):'. Без автоматического лечения, отдыха, расхода или изменения раундов.');
    if(f.spring.length)txt+=' Пружина: '+f.spring.map(function(z){return z.name+' · просроченных циклов '+z.cycles+(z.shutdown?' · отключение':'');}).join('; ');if(q.master&&f.required.length)txt+=' Пружины и приватные запасы игроков сверяются на их устройствах; не являются подтверждённым прогнозом мастера.';
    D.conf('Промотать игровое время?',txt,'Подтвердить',function(){var live=clockContext(q.c&&D.get(q.c.id),q.master);if(!live||!live.w||live.w.rev!==w.rev){say('Время изменилось; откройте новый прогноз','err');return;}live.prefix=q.prefix;clockRun(live,{type:'clockAdvance',delta:n,stamp:f.stamp,rest:!!(el&&el.dataset.rest==='1')});});
  };
  A.clockTrackExternal215=function(){var c=D.cur();if(!c)return;var ok=D.gameClockTrack(c,val('clock-external-power'),Number(val('clock-external-raises')),false);say(ok?'Отмечен внешний таймер; эффект остаётся за столом':'Таймер недоступен или эта сила уже отслеживается','i');D.render(true);};
  A.clockTrack=function(){var c=D.cur();if(!c)return;var ok=D.gameClockTrack(c,val('clock-track-power'),Number(val('clock-track-raises')),D.chk('clock-track-mine'));say(ok?'Отмечен таймер; эффект и стоимость активации остаются за столом':'Таймер недоступен или эта сила уже отслеживается','i');D.render(true);};
  A.clockVote=function(id,el){var q=clockActionContext(el);if(q)clockRun(q,{type:'clockVote',proposal:id,yes:el.dataset.yes==='1'});};
  function runMaintenanceClock270(q,force){if(!q?.master||!q.w?.maintenanceOffer270)return;const w=q.w,delta=w.maintenanceOffer270.delta;if(w.proposal)return clockRun(q,{type:'clockCommit',proposal:w.proposal.id,forceMaintenance270:force});const f=clockForecast(w,delta,q.p,q.r);if(f)clockRun(q,{type:'clockAdvance',delta,stamp:f.stamp,forceMaintenance270:force});}
  A.clockMaintenanceRetry270=function(id,el){runMaintenanceClock270(clockActionContext(el),false);};
  A.clockMaintenanceForce270=function(id,el){const q=clockActionContext(el);if(q?.master)D.conf('Промотать без ожидания?', 'Неоплаченные силы естественно истекут. Уже оплаченные продления сохранятся.', 'Продвинуть',()=>runMaintenanceClock270(q,true));};
  A.clockCommit=function(id,el){var q=clockActionContext(el);if(q&&q.master)clockRun(q,{type:'clockCommit',proposal:id});};
  A.clockCancel=function(id,el){var q=clockActionContext(el);if(q&&q.master)clockRun(q,{type:'clockCancel',proposal:id});};
  /* b213: rest uses the existing game clock and transactional party ledger.
     No real-time timers, automatic dice or private inventory reports. */
  var REST_MODES={narrative:'Упрощённый',standard:'Стандартный',survival:'Выживание'},REST_ACT={sleep:'Сон',heal:'Лечение',repair:'Ремонт',watch:'Дежурство',cook:'Готовка',wind:'Завод',other:'Другое'};
  function restConfig(src){src=src||{};return {mode:Object.hasOwn(REST_MODES,src.mode||src.restMode)?src.mode||src.restMode:'narrative',hours:positive(src.hours||src.springHours)&&Number(src.hours||src.springHours)<=720?Number(src.hours||src.springHours):24,minutes:positive(src.minutes||src.springMinutes)&&Number(src.minutes||src.springMinutes)<=1440?Number(src.minutes||src.springMinutes):5};}
  function restRules(c){var nr=placeRoom(c),r=nr||heroRoom(c),l=r&&!nr&&local(r,false);return restConfig(nr?party(nr).restRules:r?l&&l.view&&l.view.restRules:D.rulesFor(c));}
  function restState(c){var s=c.restState;if(!obj(s)||s.v!==1)s=c.restState={v:1,log:[],receipts:[]};if(!Array.isArray(s.log))s.log=[];if(!Array.isArray(s.receipts))s.receipts=[];return s;}
  function restLog(c,w,text,op){var s=restState(c);s.log=s.log.concat([{id:op||uid(),clockId:w&&w.id||'',at:w&&w.elapsed||0,text:text}]).slice(-100);}
  function wounds(c,known,context){var w=c.woundAgeRef,n=Math.max(0,Math.min(4,Number(c.res.wo)||0));if(!obj(w)||w.v!==1||!Array.isArray(w.rows)||w.rows.length>4||!w.rows.every(function(z){return obj(z)&&validId(z.id)&&(z.at===null||nonnegative(z.at)&&validId(z.clockId)&&validSeconds263(z));})||new Set(w.rows.map(function(z){return z.id;})).size!==w.rows.length){w=c.woundAgeRef={v:1,rows:[],attempts:[]};known=null;}if(!Array.isArray(w.attempts))w.attempts=[];
    if(w.rows.length>n){/* Unspecified wound removal cannot establish which remaining wounds are fresh. Retain the conservative oldest timestamps and IDs, unknown first. */w.rows.sort(function(a,b){function order(z){return z.at===null||context&&woundAge(z,context)===null?-1:z.at*60+seconds263(z);}return order(a)-order(b);});w.rows=w.rows.slice(0,n);}
    while(w.rows.length<n){var row={id:uid(),clockId:known&&known.id||'',at:known?known.elapsed:null};if(known&&seconds263(known))row.seconds=seconds263(known);w.rows.push(row);}var active=new Set(w.rows.map(function(z){return z.id;}));w.attempts=w.attempts.filter(function(t){return obj(t)&&validId(t.actor)&&arr(t.wounds).some(function(id){return active.has(id);});});return w;}
  function woundAge(row,w){if(!row||!(clockValid(w)||D.woundStampValid257?.(w))||row.clockId!==w.id||!nonnegative(row.at)||!validSeconds263(row))return null;var age=moment263(w)-(row.at*60+seconds263(row));return age>=0?age/60:null;}
  function reconcileWounds(){arr(D.S.chars).forEach(function(c){if(c.locked&&c.res&&(c.res.wo||c.woundAgeRef))wounds(c,null);arr(c.summoned).filter(s=>!s.isTransform&&(s.wounds||s.woundAgeRef)).forEach(s=>D.woundSet257(s,'wounds',s.wounds||0,null));var sp=c.restState&&c.restState.spring;if(sp&&nonnegative(sp.lastFa)&&c.res){if(c.res.fa<sp.lastFa)sp.fatigue=Math.max(0,(sp.fatigue||0)-(sp.lastFa-c.res.fa));sp.lastFa=c.res.fa;}});arr(D.S.gm?.combat).filter(e=>!e.netRef&&(e.wo||e.woundAgeRef)).forEach(e=>D.woundSet257(e,'wo',e.wo||0,null));arr(D.S.rooms).forEach(r=>arr(r.npcs).map(n=>n.fighter).filter(e=>e&&(e.wo||e.woundAgeRef)).forEach(e=>D.woundSet257(e,'wo',e.wo||0,null)));}
  var restSave=D.save;D.save=function(){reconcileWounds();return restSave.apply(this,arguments);};
  // Newly added wounds from damage or the explicit wound counter are dated at current game time. Migrated wounds remain unknown.
  D.woundBefore=function(c){wounds(c,null);};D.woundAfterDamage=function(c){var w=clockForHero(c);wounds(c,clockValid(w)&&clockReady(c)?w:null);};
  D.woundClock257=function(c){var w=clockForHero(c);return clockValid(w)&&clockReady(c)?w:null;};
  D.roomWoundClock257=function(r){var w=r&&party(r).clock;return clockValid(w)?w:null;};
  // One existing wound ledger for every actual counter. An adapter exposes
  // the same rows on statblocks/summons, without manufacturing a hero sheet.
  function woundAdapter257(a,field){return field==='res'?a:{res:{wo:a[field]||0},woundAgeRef:a.woundAgeRef};}
  D.woundStamp257=function(w,precise){return clockValid(w)?{id:w.id,elapsed:w.elapsed,...(precise!==false&&seconds263(w)?{seconds:seconds263(w)}:{})}:null;};
  D.woundStampValid257=function(w){return obj(w)&&validId(w.id)&&nonnegative(w.elapsed)&&validSeconds263(w)&&nonnegative(moment263(w))&&Object.keys(w).every(k=>k==='id'||k==='elapsed'||k==='seconds');};
  D.woundRefValid257=function(w,n){return obj(w)&&w.v===1&&Array.isArray(w.rows)&&w.rows.length===n&&n<=4&&new Set(w.rows.map(z=>z?.id)).size===n&&w.rows.every(z=>obj(z)&&validId(z.id)&&(z.at===null&&z.clockId===''||nonnegative(z.at)&&validId(z.clockId)&&validSeconds263(z)))&&Array.isArray(w.attempts)&&w.attempts.length===0;};
  D.woundSet257=function(a,field,next,w){var c=woundAdapter257(a,field),old=c.res.wo;wounds(c,null,w);c.res.wo=Math.max(0,Math.min(4,next));wounds(c,c.res.wo>old&&(clockValid(w)||D.woundStampValid257(w))?w:null,w);if(field!=='res'){a[field]=c.res.wo;a.woundAgeRef=c.woundAgeRef;}return c.res.wo;};
  D.woundCopy257=function(dst,src){if(src.woundAgeRef)dst.woundAgeRef=D.cp(src.woundAgeRef);else delete dst.woundAgeRef;};
  function healAgeReason257(c,w,pid){if(!c.res.wo)return 'noWounds';if(pid==='greaterHealing'||!(clockValid(w)||D.woundStampValid257(w)))return '';var ages=wounds(c,null).rows.map(z=>woundAge(z,w));return ages.some(a=>a!==null&&a<=60)?'':ages.includes(null)?'unknownAge':'oldWounds';}
  D.statWoundReason257=function(a,w,pid){var c=woundAdapter257(D.cp(a),'wo');return healAgeReason257(c,w,pid);};
  D.statWoundHeal257=function(a,w,pid,count){var c=woundAdapter257(a,'wo');if(healAgeReason257(c,w,pid))return false;var n=c.res.wo;if(!(clockValid(w)||D.woundStampValid257(w))||pid==='greaterHealing'){c.res.wo=Math.max(0,n-count);wounds(c,null,w);}else{var ids=wounds(c,null).rows.filter(z=>{var age=woundAge(z,w);return age!==null&&age<=60;}).slice(0,count).map(z=>z.id);c.woundAgeRef.rows=c.woundAgeRef.rows.filter(z=>!ids.includes(z.id));c.res.wo=c.woundAgeRef.rows.length;wounds(c,null);}a.wo=c.res.wo;a.woundAgeRef=c.woundAgeRef;return n-c.res.wo;};
  D.statWoundRows257=function(a,w){var c=woundAdapter257(D.cp(a),'wo');return wounds(c,null).rows.map(z=>({id:z.id,age:woundAge(z,w)}));};
  D.statWoundBind257=function(a,w,index,age){if(!clockValid(w)||!nonnegative(age)||age>w.elapsed)return false;var c=woundAdapter257(a,'wo'),z=wounds(c,null).rows[index];if(!z||woundAge(z,w)!==null)return false;z.clockId=w.id;z.at=w.elapsed-age;z.seconds=seconds263(w);a.woundAgeRef=c.woundAgeRef;return true;};
  // Ordinary magic respects a known clock. Legacy no-clock tables keep their
  // manually entered result; unknown wounds in an initialized calendar are not guessed.
  D.magicHealReason251=function(c,pid,roomClock){if(!D.isHealingPower(pid))return '';if(D.racialHealPolicy(c,'heal'))return 'physiology';var w=roomClock===undefined?clockForHero(c):roomClock;if(pid==='healing'&&clockValid(w)&&roomClock===undefined&&!clockReady(c))return 'clockStale';return healAgeReason257({res:{wo:c.res.wo},woundAgeRef:D.cp(c.woundAgeRef||null)},w,pid);};
  D.magicHealEligible=function(c,pid,w){return !D.magicHealReason251(c,pid,w);};
  D.magicHealApply=function(c,pid,count,roomClock){if(!D.magicHealEligible(c,pid,roomClock))return false;var w=roomClock===undefined?clockForHero(c):roomClock;if(!(clockValid(w)||D.woundStampValid257(w))||pid==='greaterHealing'){var old=c.res.wo;c.res.wo=Math.max(0,old-count);wounds(c,null,w);return old-c.res.wo;}var a=wounds(c,null),ids=a.rows.filter(function(z){var age=woundAge(z,w);return age!==null&&age<=60;}).slice(0,count).map(function(z){return z.id;});a.rows=a.rows.filter(function(z){return !ids.includes(z.id);});c.res.wo=a.rows.length;wounds(c,null);return ids.length;};
  function repairable(c){return D.raceTraits(c).repairNotHealing;}
  function treatmentChoices(c,w,kind,actor){var a=wounds(c,null);return a.rows.filter(function(z){if(kind==='heal'){var age=woundAge(z,w);if(age===null||age>60)return false;}return !a.attempts.some(function(t){return t.actor===actor&&t.kind===kind&&arr(t.wounds).includes(z.id);});});}
  function treatmentMod(c,kind,actor,options){options=options||{};var d=D.dv(c),self=actor===c.id,localActor=!self&&D.get(actor),actorDv=localActor&&D.dv(localActor),own=self?d.pen:actorDv?actorDv.pen:Math.max(0,Math.min(5,Number(options.ownPenalty)||0));if(kind==='natural')return D.powerParamBonus(c,'attr:vigor')-d.pen+(D.hs(c,'fastHealer')?2:0)-(options.travel?2:0)-(options.noCare?2:0)-(options.harsh?2:0)+([0,1,2].includes(options.med)?options.med:0);
    // Self treatment includes the patient's wounds exactly once, plus other personal penalties.
    if(self)own=Math.max(0,own-d.wpen);return -(kind==='heal'?Math.min(4,c.res.wo):0)-own+(options.tools?0:-2)+(options.kitBonus||0)+(self||localActor?D.sb(self?c:localActor,kind==='heal'?'healing':'repair')-(D.sv(self?c:localActor,kind==='heal'?'healing':'repair')?0:2):0);}
  function treatmentPreview(c,w,cmd){if(!c||!c.locked||!clockValid(w)||!clockReady(c)||!['heal','repair','natural'].includes(cmd.kind)||repairable(c)!==(cmd.kind==='repair')||D.formOf&&D.formOf(c)||!validId(cmd.actor)||!Number.isFinite(cmd.roll)||Math.abs(cmd.roll)>1000)return null;
    var a=wounds(c,null),s=restState(c),opt=cmd.options||{},ids=arr(cmd.wounds),duration=cmd.kind==='natural'?0:10;
    if(cmd.kind==='natural'){var dates=a.rows.map(function(z){return woundAge(z,w);}),cycle=(D.hs(c,'fastHealer')?3:5)*1440;if(!dates.length||dates.some(function(x){return x===null;})||!dates.some(function(x){return x>=cycle;})||s.natural&&s.natural.clockId===w.id&&w.elapsed-s.natural.at<cycle)return null;ids=a.rows.filter(function(z){return woundAge(z,w)>=cycle;}).map(function(z){return z.id;});}
    else{var possible=treatmentChoices(c,w,cmd.kind,cmd.actor).map(function(z){return z.id;});if(!ids.length||new Set(ids).size!==ids.length||ids.some(function(id){return !possible.includes(id);}))return null;}
    if(cmd.kind!=='natural'&&cmd.actor===c.id&&c.combat&&c.combat.active)return null;
    var kit=null;if(opt.kit){kit=D.netGearRows(c).find(function(z){return z.g.uid===opt.kit;});var d=kit&&D.itemOf(c,kit.g);if(cmd.kind!=='heal'||cmd.actor!==c.id||!kit||!d||!['healerKit','medkit'].includes(d.id)||!['equipped','quick','extract'].includes(D.gearAccess(c,kit.g))||!(kit.g.left>0))return null;opt=Object.assign({},opt,{tools:true,kitBonus:d.id==='medkit'?2:1});}else opt=Object.assign({},opt,{kitBonus:0});
    var mod=treatmentMod(c,cmd.kind,cmd.actor,opt),total=cmd.roll+mod;return {ids:ids,kit:kit,mod:mod,total:total,heal:Math.min(ids.length,total>=8?2:total>=4?1:0),critical:cmd.kind==='natural'&&cmd.critical===true,duration:duration};}
  function applyTreatment(c,w,cmd,preview){var a=wounds(c,null),s=restState(c),f=preview||treatmentPreview(c,w,cmd);if(!f||s.receipts.includes(cmd.id))return false;
    if(f.duration)a.attempts.push({actor:cmd.actor,kind:cmd.kind,wounds:f.ids.slice(),clockId:w.id,at:w.elapsed});else s.natural={clockId:w.id,at:w.elapsed};
    if(f.kit){var g=f.kit.g;g.left--;if(!g.left&&!(D.itemOf(c,g)||{}).rechargeable)D.oGeDel(c,g.uid);}
    if(f.critical){c.res.wo=Math.min(4,c.res.wo+1);wounds(c,w);if(c.res.wo>3&&!c.states.includes('dying'))c.states.push('dying');}
    else{a.rows=a.rows.filter(function(z){return !f.ids.slice(0,f.heal).includes(z.id);});c.res.wo=a.rows.length;if(f.heal){c.states=c.states.filter(function(k){return k!=='bleeding'&&(k!=='dying'||c.res.wo>3||c.res.fa>2);});if(D.cur()===c)D.injHealCheck(c,false,true);}}
    s.receipts.push(cmd.id);restLog(c,w,(cmd.kind==='repair'?'Ремонт':cmd.kind==='natural'?'Естественное выздоровление':'Лечение')+' · результат '+f.total+' · '+(f.critical?'критпровал, +1 рана':'снято '+f.heal),cmd.id);c.ut=now();return true;}
  // Only an explicit known clock transition charges the spring. No retroactive invented baseline.
  function springSync(c,w,config){if(!repairable(c)||!clockValid(w))return '';var s=restState(c),sp=s.spring;if(!obj(sp)||sp.clockId!==w.id||!nonnegative(sp.woundAt)||!nonnegative(sp.cycles))return '';var period=positive(sp.period)?sp.period:config.hours*60,cycles=Math.max(0,Math.floor((w.elapsed-sp.woundAt)/period));if(cycles<=sp.cycles)return '';var diff=cycles-sp.cycles,applied=0;for(var n=0;n<Math.min(diff,4);n++){if(sp.shutdown)break;if(c.res.fa>=3){sp.shutdown=true;sp.repaired=false;break;}c.res.fa=Math.min(3,c.res.fa+1);sp.fatigue=(sp.fatigue||0)+1;applied++;if(c.res.fa>=3&&!c.states.includes('dying'))c.states.push('dying');}sp.cycles=cycles;sp.lastFa=c.res.fa;var msg='Пружина: '+(applied?'+'+applied+' усталости':'')+(sp.shutdown?' · отключён':'');restLog(c,w,msg);return msg;}
  function springRows(c){return D.netGearRows(c).filter(function(z){return z.g.id==='springCharge'&&z.g.left>0&&['equipped','quick','extract'].includes(D.gearAccess(c,z.g));});}
  function springWind(c,w,config,cmd){var s=restState(c),old=s.spring,active=old&&old.clockId===w.id;if(!repairable(c)||!clockValid(w)||s.receipts.includes(cmd.id)||old&&old.shutdown&&!old.repaired||c.combat&&c.combat.active)return false;var row=springRows(c).find(function(z){return z.g.uid===cmd.item;});if(!row)return false;
    row.g.left--;if(row.g.left<=0)D.oGeDel(c,row.g.uid);s.spring={clockId:w.id,woundAt:w.elapsed,period:config.hours*60,cycles:0,fatigue:0,lastFa:c.res.fa,shutdown:false,repaired:false};if(old&&old.fatigue){c.res.fa=Math.max(0,c.res.fa-old.fatigue);s.spring.lastFa=c.res.fa;if(c.res.fa<=2&&c.res.wo<=3)c.states=c.states.filter(function(k){return k!=='dying';});}s.receipts.push(cmd.id);restLog(c,w,'Пружина полностью заведена · −1 заряд ключа',cmd.id);return true;}
  function supplyKind(g){return ['rations','mre'].includes(g.id)?'food':g.id==='waterskin'?'water':'';}
  function supplyCount(g){return supplyKind(g)&&nonnegative(g.left)?g.left:0;}
  function supplyRows(c,kind){
    var seen=new Set(),rows=D.netGearRows(c).filter(function(z){return supplyKind(z.g)===kind&&supplyCount(z.g)>0&&['equipped','quick','extract'].includes(D.gearAccess(c,z.g));});
    rows.forEach(function(z){seen.add(z.g.uid);});
    arr(c.vehicles).filter(function(v){return D.vehicleCargoAvailable(c,v);}).forEach(function(v){arr(v.items).forEach(function(e){var def=D.gd(e.id),g=e.bundle&&validBundle(e.bundle)?e.bundle.root:!e.bundle&&def?{id:e.id,qty:e.qty,left:(def.uses||1)*e.qty}:null;if(!g||supplyKind(g)!==kind||!supplyCount(g)||g.uid&&seen.has(g.uid))return;if(g.uid)seen.add(g.uid);rows.push({g:g,vehicle:v,cargo:e});});});
    return rows;
  }
  function supplySum(rows){return rows.reduce(function(a,g){var k=supplyKind(g);if(k)a[k]+=supplyCount(g);return a;},{food:0,water:0});}
  function supplyStores221(p,x){return arr(p&&p.storages).filter(function(st){return (st.kind!=='site'||st.sharedSite218)&&st.accessible!==false&&!st.returning&&!st.awaitingEscort223&&(!x||partyStoreAccess215(p,st,x.c,false,x.npc)&&campStockHere223(st,x.site));});}
  function supplyShared(p,x){var seen=new Set();return supplySum(supplyStores221(p,x).flatMap(function(st){return arr(st.items).map(function(e){return e.bundle.root;});}).filter(function(g){if(seen.has(g.uid))return false;seen.add(g.uid);return true;}));}
  function supplyUse(c,w,cmd){if(!clockValid(w)||repairable(c)||!['food','water'].includes(cmd.kind)||!positive(cmd.qty)||cmd.qty>100)return false;var s=restState(c),rows=supplyRows(c,cmd.kind);if(s.receipts.includes(cmd.id)||rows.reduce(function(n,z){return n+supplyCount(z.g);},0)<cmd.qty)return false;var left=cmd.qty;rows.forEach(function(z){if(!left)return;var g=z.g;if(z.cargo&&!z.cargo.bundle){var b=makeBundle(g.id,g.qty);if(!b)throw Error('Invalid legacy supply cargo');b.root.free=false;z.cargo.bundle=b;z.cargo.uid=z.cargo.uid||uid();g=b.root;}var n=Math.min(left,g.left);g.left-=n;left-=n;if(g.left===0){if(z.cargo)z.vehicle.items.splice(z.vehicle.items.indexOf(z.cargo),1);else D.oGeDel(c,g.uid);}});s.receipts.push(cmd.id);restLog(c,w,(cmd.kind==='food'?'Пища':'Вода')+' · из личных запасов, '+cmd.qty+' дн.',cmd.id);return true;}
  function purchasePrice(loc,kind){if(loc?.place289&&!loc.place289.services.some(a=>a.kind===kind&&a.price!==null))return null;return loc&&['food','night'].includes(kind)&&Number.isFinite(loc[kind])&&loc[kind]>=0?loc[kind]:null;}
  function canRestPlan(spec){return obj(spec)&&Object.hasOwn(REST_ACT,spec.action)&&positive(spec.minutes)&&spec.minutes<=10080&&nonnegative(spec.start)&&spec.start<=10080&&spec.start+spec.minutes<=10080&&typeof spec.note==='string'&&spec.note.length<=120;}
  function restPlans(p){return arr(p.restPlans);}
  function restHost(p,r,did,cmd){var master=did===MASTER,m=member(r,did),w=p.clock;if(!master&&(!m||m.kicked||Number(m.build)<213||m.heroId!==cmd.hero)||cmd.expected!==p.rev)return result(false,'Устаревший снимок или версия');
    if(cmd.type==='restRules'){if(!master||w&&w.proposal||!Object.hasOwn(REST_MODES,cmd.mode)||!positive(cmd.hours)||cmd.hours>720||!positive(cmd.minutes)||cmd.minutes>1440)return result(false,'Проверьте параметры');p.restRules=restConfig(cmd);return result(true);}
    if(!clockValid(w))return result(false,'Нет игрового времени');
    if(cmd.type==='restPlan'){if(w.proposal)return result(false,'Сначала завершите предложение времени');var hero=master?cmd.npc:cmd.hero,actor=master?'npc:'+hero:did,c=master&&D.get(hero);if(master&&(!c||placeRoom(c)!==r)||!canRestPlan(cmd.spec)||!validId(hero)||restPlans(p).length>=300)return result(false,'Некорректный план');p.restPlans=restPlans(p).filter(function(z){return z.did!==actor||z.hero!==hero||z.action!==cmd.spec.action||z.start!==cmd.spec.start;}).concat([Object.assign({id:cmd.id,did:actor,hero:hero,clockId:w.id,site:present(p,actor,hero)},cp(cmd.spec))]);return result(true);}
    if(cmd.type==='restPlanDelete'){if(w.proposal)return result(false,'Сначала завершите предложение');var z=restPlans(p).find(function(z){return z.id===cmd.plan;});if(!z||!master&&(z.did!==did||z.hero!==cmd.hero))return result(false,'План недоступен');p.restPlans=restPlans(p).filter(function(a){return a!==z;});return result(true);}
    if(cmd.type==='restPurchase'){if(master||cmd.clockId!==w.id||!positive(cmd.qty)||cmd.qty>100)return result(false,'Покупка недоступна');var loc=siteRecord(p,present(p,did,cmd.hero)),price=purchasePrice(loc,cmd.kind);if(price===null||loc.id!==cmd.site||cmd.cost!==price*cmd.qty)return result(false,'Место/цена изменились');log(p,r,did,cmd.kind==='food'?'Оплачено питание':'Оплачен ночлег','service',cmd.qty,null,null,loc.name);return result(true);}
    if(cmd.type==='restBindRequest'){if(master||!validId(cmd.wound)||!nonnegative(cmd.age)||cmd.age>w.elapsed||cmd.clockId!==w.id||arr(p.restBindings).filter(function(a){return a.status==='pending';}).length>=100)return result(false,'Неверный возраст раны');p.restBindings=arr(p.restBindings).filter(function(a){return a.status==='pending';}).concat(arr(p.restBindings).filter(function(a){return a.status!=='pending';}).slice(-80),[{id:cmd.id,did:did,hero:cmd.hero,wound:cmd.wound,at:w.elapsed-cmd.age,clockId:w.id,status:'pending'}]);return result(true);}
    if(cmd.type==='restBindDecision'){var a=arr(p.restBindings).find(function(z){return z.id===cmd.request&&z.status==='pending';});if(!master||!a||typeof cmd.yes!=='boolean'||a.clockId!==w.id)return result(false,'Заявка недоступна');a.status=cmd.yes?'accepted':'rejected';return result(true);}
    if(cmd.type==='restShare'){if(arr(p.restShares).filter(function(z){return z.status==='pending';}).length>=100)return result(false,'Слишком много запросов');if(master||!validId(cmd.to)||cmd.to===did||!['food','water'].includes(cmd.kind)||!positive(cmd.qty)||cmd.qty>100||!member(r,cmd.to)||member(r,cmd.to).kicked||present(p,did,cmd.hero)!==present(p,cmd.to,member(r,cmd.to).heroId))return result(false,'Участник или место недоступны');p.restShares=arr(p.restShares).filter(function(z){return z.status==='pending';}).concat(arr(p.restShares).filter(function(z){return z.status!=='pending';}).slice(-40)).concat([{id:cmd.id,from:did,to:cmd.to,hero:cmd.hero,kind:cmd.kind,qty:cmd.qty,status:'pending'}]);return result(true);}
    if(cmd.type==='restShareReply'){var q=arr(p.restShares).find(function(z){return z.id===cmd.request&&z.to===did&&z.status==='pending';});if(master||!q||typeof cmd.yes!=='boolean'||!member(r,q.from)||present(p,q.from,member(r,q.from).heroId)!==present(p,did,cmd.hero))return result(false,'Запрос недоступен');q.status=cmd.yes?'accepted':'rejected';return result(true);}
    return result(false,'Неизвестная операция отдыха');}
  function restViewValid(v,did){return (!v.restRules||obj(v.restRules)&&Object.hasOwn(REST_MODES,v.restRules.mode)&&positive(v.restRules.hours)&&v.restRules.hours<=720&&positive(v.restRules.minutes)&&v.restRules.minutes<=1440)&&(!v.restPlans||Array.isArray(v.restPlans)&&v.restPlans.length<=300&&v.restPlans.every(function(z){return canRestPlan(z)&&validId(z.id)&&z.did===did&&validId(z.hero);}))&&(!v.restShares||Array.isArray(v.restShares)&&v.restShares.length<=140&&v.restShares.every(function(q){return obj(q)&&validId(q.id)&&validId(q.from)&&validId(q.to)&&(q.from===did||q.to===did)&&['food','water'].includes(q.kind)&&positive(q.qty)&&['pending','accepted','rejected'].includes(q.status);}))&&(!v.restBindings||Array.isArray(v.restBindings)&&v.restBindings.length<=180&&v.restBindings.every(function(z){return obj(z)&&z.did===did&&validId(z.hero)&&validId(z.wound)&&validId(z.id)&&validId(z.clockId)&&nonnegative(z.at)&&['pending','accepted','rejected'].includes(z.status);}));}
  D.restTest={config:restConfig,wounds:wounds,age:woundAge,choices:treatmentChoices,preview:treatmentPreview,apply:applyTreatment,springSync:springSync,wind:springWind,supplies:supplySum,consume:supplyUse,shared:supplyShared,host:restHost};
  function restActor(c,x,id){if(id===c.id)return true;if(!validId(id))return false;if(id.startsWith('table:'))return id.length>6;if(!x.r)return !!D.get(id);return arr(x.p.members).some(function(m){return m.did===id&&m.hero;})||!!(x.npc&&D.get(id)&&placeRoom(D.get(id))===x.r);}
  function restAction(c,cmd){if(blockPC243(c))return false;var x=campContext(c),w=clockForHero(c);if(!x||!x.ready||x.r&&!x.npc&&Number(x.r.masterBuild)<213||!clockReady(c)||!clockValid(w)||!validId(cmd.id)||cmd.clockId!==w.id)return false;
    var ok=write(function(){var h=D.get(c.id),x=h&&campContext(h),w=clockForHero(h);if(!h||!x||!x.ready||!clockValid(w)||cmd.clockId!==w.id)return false;var s=restState(h),cf=restRules(h),f,pending=s.pending,localClock=!x.r;if(s.receipts.includes(cmd.id))return false;
      if(cmd.type==='supply')return supplyUse(h,w,cmd);
      if(cmd.type==='omit'){if(repairable(h)||cf.mode==='narrative'||!['food','water','sleep'].includes(cmd.kind)||cmd.kind!=='food'&&cf.mode!=='survival')return false;s.receipts.push(cmd.id);restLog(h,w,'Без '+({food:'пищи',water:'воды',sleep:'сна'})[cmd.kind]+' · необходимость проверки определить по Deluxe/правилам стола, ввод вручную',cmd.id);return true;}
      if(cmd.type==='buy'){if(x.r&&!x.npc||repairable(h)||!positive(cmd.qty)||cmd.qty>100)return false;var loc=siteRecord(x.p,x.site),price=purchasePrice(loc,cmd.kind);if(price===null||cmd.cost!==price*cmd.qty||cmd.site!==x.site||!moneyAdd(h,-cmd.cost))return false;s.receipts.push(cmd.id);restLog(h,w,(cmd.kind==='food'?'Питание':'Ночлег')+' оплачено · '+cmd.cost,cmd.id);return true;}
      if(cmd.type==='bind'){if(x.r&&!x.npc||!nonnegative(cmd.age)||cmd.age>w.elapsed)return false;var row=wounds(h,null).rows.find(function(a){return a.id===cmd.wound;});if(!row||woundAge(row,w)!==null)return false;row.at=w.elapsed-cmd.age;row.seconds=seconds263(w);row.clockId=w.id;s.receipts.push(cmd.id);restLog(h,w,'Возраст старой раны привязан вручную',cmd.id);return true;}
      if(cmd.type==='cancel'){if(!pending)return false;if(w.elapsed>pending.start&&pending.cmd.type==='treat'&&pending.cmd.kind!=='natural'){var a=wounds(h,null);a.attempts.push({actor:pending.cmd.actor,kind:pending.cmd.kind,wounds:arr(pending.cmd.wounds).slice(),clockId:w.id,at:pending.start});restLog(h,w,'Занятие отменено после промотки; попытка отмечена без результата');}s.pending=null;s.receipts.push(cmd.id);return true;}
      if(cmd.type==='treat'||cmd.type==='wind'||cmd.type==='springRepair'){
        if(pending||w.proposal)return false;var duration=cmd.type==='wind'?cf.minutes:cmd.kind==='natural'?0:cmd.type==='springRepair'||cmd.kind==='repair'?(positive(cmd.minutes)&&cmd.minutes<=10080?cmd.minutes:10):10;
        if(cmd.type==='treat'){if(!restActor(h,x,cmd.actor)||(f=treatmentPreview(h,w,cmd))===null)return false;}
        else if(cmd.type==='wind'){if(!repairable(h)||!springRows(h).some(function(z){return z.g.uid===cmd.item;})||s.spring&&s.spring.shutdown&&!s.spring.repaired)return false;}
        else if(!repairable(h)||!s.spring||!s.spring.shutdown||s.spring.repaired||!Number.isFinite(cmd.roll)||!restActor(h,x,cmd.actor)||cmd.actor===h.id)return false;
        if(duration&&h.combat&&h.combat.active)return false;
        if(duration&&!localClock){s.pending={cmd:cp(cmd),clockId:w.id,start:w.elapsed,duration:duration,site:x.site,wounds:h.res.wo,expected:f?{total:f.total,heal:f.heal}:null};restLog(h,w,'Начато занятие на '+duration+' мин. Мастер проматывает общее время.');return true;}
        if(duration){var fc=clockForecast(w,duration,null,null,h);if(!fc)return false;if(cmd.type==='treat'){if(!applyTreatment(h,w,cmd,f))return false;}else if(cmd.type==='springRepair'){if(!springRepair(h,w,cmd))return false;}clockCommit(w,fc,null,null,h,cmd.id);}
        if(cmd.type==='wind')return springWind(h,w,cf,cmd);
        if(!duration)return applyTreatment(h,w,cmd,f);return true;
      }
      if(cmd.type==='finish'){if(!pending||pending.clockId!==w.id||w.elapsed<pending.start+pending.duration||pending.site!==x.site||pending.cmd.type==='treat'&&pending.wounds!==h.res.wo)return false;var pc=pending.cmd,atStart=Object.assign({},w,{elapsed:pending.start});
        if(pc.type==='treat'){var f=treatmentPreview(h,atStart,pc);if(!f||pending.expected&&(f.total!==pending.expected.total||f.heal!==pending.expected.heal)||!applyTreatment(h,atStart,pc,f))return false;}
        else if(pc.type==='wind'){if(!springWind(h,w,cf,pc))return false;}
        else if(pc.type==='springRepair'){if(!springRepair(h,w,pc))return false;}else return false;s.pending=null;s.receipts.push(cmd.id);return true;}
      return false;
    });if(ok){if(D.campaignHeroChanged)D.campaignHeroChanged();D.partyTick(true);repaint();}return !!ok;}
  function springRepair(c,w,cmd){var s=restState(c),sp=s.spring;if(!sp||!sp.shutdown||sp.repaired||s.receipts.includes(cmd.id))return false;var total=cmd.roll-Math.max(0,Math.min(5,Number(cmd.options&&cmd.options.ownPenalty)||0))-(cmd.options&&cmd.options.tools?0:2);if(total>=4)sp.repaired=true;s.receipts.push(cmd.id);restLog(c,w,'Восстановление отключённого механизма · '+total+' · '+(sp.repaired?'успех, теперь требуется завод':'провал'),cmd.id);return true;}
  D.restAction=restAction;
  function restCmd(c,cmd){var w=clockForHero(c);return restAction(c,Object.assign({id:uid(),clockId:w&&w.id},cmd));}
  function restConfigForm(cf,prefix){return '<div class="fg"><label class="fld">Режим'+options(Object.entries(REST_MODES),prefix+'mode',cf.mode)+'</label><label class="fld">Пружина, часов работы'+inp(prefix+'hours',cf.hours,1)+'</label><label class="fld">Полный завод, минут'+inp(prefix+'minutes',cf.minutes,1)+'</label></div><p class="sub">Домашний завод; провиант в дневных зарядах каталога. Точные частоты и штрафы выживания — по столу, без автобросков.</p>';}
  function readRestConfig(prefix){return {mode:val(prefix+'mode'),hours:Number(val(prefix+'hours')),minutes:Number(val(prefix+'minutes'))};}
  var restRulesView=D.views.rules;D.views.rules=function(){return restRulesView.apply(this,arguments)+'<div class="party-panel"><h3>Отдых и снабжение · локальные правила</h3>'+restConfigForm(restConfig(D.S.rules),'rest-local-')+btn('restRulesLocal','Сохранить','')+'</div>';};
  A.restRulesLocal=function(){var v=readRestConfig('rest-local-');if(!Object.hasOwn(REST_MODES,v.mode)||!positive(v.hours)||v.hours>720||!positive(v.minutes)||v.minutes>1440)return say('Проверьте параметры','err');var ok=write(function(){Object.assign(D.S.rules,{restMode:v.mode,springHours:v.hours,springMinutes:v.minutes});return true;});say(ok?'Локальные правила сохранены':'Не удалось сохранить','i');D.render(true);};
  A.restRulesHost=function(id){var r=hostRoom(id),v=readRestConfig('rest-gm-');if(!r||!canHost())return;var res=hostCommand(r,MASTER,Object.assign({id:uid(),type:'restRules',expected:party(r).rev},v));say(res&&res.ok?'Правила отдыха сохранены':res&&res.why||'Ошибка сохранения','i');if(res&&res.ok)A.netcampaignrules(id);};
  function restPlanForm(spec,mechanical){spec=spec||{};return '<div class="fg camp-rest-form215"><label class="fld">Занятие'+options(Object.entries(REST_ACT).filter(function(a){return mechanical?!['sleep','heal','cook'].includes(a[0]):!['repair','wind'].includes(a[0]);}),'rest-plan-action',spec.action|| (mechanical?'repair':'sleep'))+'</label><label class="fld">Начало, мин от отдыха'+inp('rest-plan-start',spec.start||0,0)+'</label><label class="fld">Длительность, мин'+inp('rest-plan-min',spec.minutes||60,1)+'</label>'+durationPresets216('rest-plan-min',spec.minutes||60,false,false)+'<label class="fld">Примечание / дежурство<input id="rest-plan-note" maxlength="120" value="'+esc(spec.note||'')+'"></label></div>'+btn('restPlan','Сохранить / предложить','');}
  function restMasterPanel(r){var p=party(r),w=p.clock,s=supplyShared(p),plans=restPlans(p);return '<div class="party-panel camp-card215 camp-rest215">'+campSection215('moon215','Отдых','Отдых отряда')+campDurationTiles215('gm-clock-delta',Number(restDraftValue234('room:'+r.id,w)),!clockValid(w)||!!w?.proposal)+'<div class="camp-plan-head215"><div><b>Дежурства и занятия</b><small>'+plans.length+' планов · '+plans.filter(function(z){return !z.completed;}).length+' незавершённых</small></div><button class="btn bo sm" data-a="campOpenDetails215" data-id="camp-master-plan215" aria-controls="camp-master-plan215" aria-expanded="false">'+D.ic('pencil')+' План</button></div><details class="camp-inline215" id="camp-master-plan215"><summary>Планы участников</summary>'+plans.map(function(z){return '<p class="sub">'+esc(z.did.startsWith('npc:')?(D.get(z.hero)||{}).name||'NPC':actorName(r,z.did))+' · '+esc(REST_ACT[z.action]||'Занятие')+' · '+z.start+'–'+(z.start+z.minutes)+' мин · '+esc(z.note)+(z.completed?' · интервал завершён':'')+btn('restMasterPlanDelete','Убрать',z.id)+'</p>';}).join('')+(plans.length?'':'<p class="sub">Планов ещё нет.</p>')+'</details>'+(clockValid(w)?'<div class="camp-rest-primary215"'+restDraftAttrs234('room:'+r.id,w)+'><label class="fld">Общая длительность, мин'+inp('gm-clock-delta',restDraftValue234('room:'+r.id,w),1)+'</label>'+btn('clockRestAdvance','Предпросмотр отдыха отряда','', 'data-master="1" data-rest="1"',!!w.proposal)+'</div>':'<p class="sub">Установите начало игрового времени.</p>')+arr(p.restBindings).filter(function(z){return z.status==='pending';}).map(function(z){return '<p class="sub">'+esc(actorName(r,z.did))+' · рана получена в игровую минуту '+z.at+' '+btn('restBindDecision','Подтвердить',z.id,'data-yes="1"')+btn('restBindDecision','Отклонить',z.id,'data-yes="0"')+'</p>';}).join('')+'<p class="sub">Питание, проверки и лечение подтверждаются отдельно.</p></div><div class="party-panel camp-card215">'+campSection215('food215','Припасы отряда','Общий запас')+campSupplyTiles215(s,'Личные запасы участников не раскрываются.')+'<details class="camp-inline215"><summary>Подробнее · оценить дни</summary><div class="fr"><label class="fld">Число питающихся'+inp('rest-eaters',Math.max(1,arr(r.players).length),1)+'</label>'+btn('restDays','Оценить общие дни','')+'<span id="rest-days" class="sub"></span></div></details></div>';}
  A.restDays=function(){var r=hostRoom(D.ui.campMasterRoom),n=Number(val('rest-eaters')),el=document.getElementById('rest-days');if(!r||!positive(n)||!el)return;var s=supplyShared(party(r));el.textContent='Еда: '+Math.floor(s.food/n)+' дн. · вода: '+Math.floor(s.water/n)+' дн. (только общие)';};
  A.restMasterPlanDelete=function(id){campMasterCmd({type:'restPlanDelete',plan:id});};
  A.clockRestAdvance=function(id,el){D.ui.clockMasterRoom=D.ui.campMasterRoom;A.clockAdvanceAsk(id,el);};
  function restPanel(c,x,outside){var cf=restRules(c),s=c.restState||{},w=clockForHero(c),mechanical=repairable(c),plans=x.r?restPlans(x.p).filter(function(z){return z.hero===c.id&&z.did===x.did;}):arr(s.plans),pr=plans.find(function(z){return !z.completed;}),stock=supplySum(['food','water'].flatMap(function(k){return supplyRows(c,k).map(function(z){return z.g;});})),shared=supplyShared(x.p,x),pending=s.pending;
    if(x.r&&!x.npc&&Number(x.r.masterBuild)<213)return '<p class="sub">Отдых b213 требует обновления мастера. Прежние места и часы доступны.</p>';var html='<div class="party-panel camp-rest215 camp-card215">'+campSection215('moon215','Отдых',x.r?'Личный план':'Личный отдых')+campDurationTiles215(x.r?'rest-plan-min':'local-rest-delta',x.r?(pr&&pr.minutes||60):Number(restDraftValue234('hero:'+c.id,w)),!!pending||!x.ready)+'<div class="camp-plan-head215"><div><b>Мои занятия</b><small>'+esc(pr?(REST_ACT[pr.action]+' · '+pr.start+'–'+(pr.start+pr.minutes)+' мин'):'План не задан')+'</small></div><button class="btn bo sm" data-a="campOpenDetails215" data-id="camp-plan-more215" aria-controls="camp-plan-more215" aria-expanded="false">'+D.ic('pencil')+' План</button></div><details class="camp-inline215" id="camp-plan-more215"><summary>План и занятия</summary>'+(!clockValid(w)?'<p class="sub">Сначала задайте игровое время. Старые раны без времени — ручное рассмотрение.</p>':'')+plans.map(function(z){return '<p class="sub">'+esc(REST_ACT[z.action])+' · '+z.start+'–'+(z.start+z.minutes)+' мин'+(z.completed?' · интервал завершён':'')+btn('restPlanDelete','Убрать',z.id)+'</p>';}).join('')+restPlanForm(pr,mechanical)+'</details>'+(x.r?'<button class="btn bg camp-primary215" data-a="campOpenDetails215" data-id="camp-plan-more215" aria-controls="camp-plan-more215" aria-expanded="false">Открыть план отдыха</button>':'<div class="camp-rest-primary215"'+restDraftAttrs234('hero:'+c.id,w)+'><label class="fld">Длительность, мин'+inp('local-rest-delta',restDraftValue234('hero:'+c.id,w),1)+'</label>'+btn('localRestAdvance','Предпросмотр отдыха','')+'</div>');
    if(outside)html='<div class="party-panel camp-card215">'+campSection215('heart215','Действия в походе','')+'<p class="sub">Разбейте лагерь для отдыха и планов.</p>';if(pending)html+='<p class="rnote">Занятие начато: '+pending.duration+' мин · осталось '+Math.max(0,pending.start+pending.duration-(w&&w.elapsed||0))+' мин</p>'+btn('restFinish','Применить результат','', '',!w||w.elapsed<pending.start+pending.duration)+btn('restCancel','Отменить занятие','');
    html+='</div><div class="party-panel camp-card215 camp-recovery215">'+campSection215('heart215','Восстановление','');
    if(mechanical){var sp=s.spring,tracked=sp&&w&&sp.clockId===w.id;html+='<p class="sub">Автоматон: не требует еды, воды и сна. +2 к выходу из шока, без штрафа от ран.</p><p class="sub">Пружина: '+(tracked?(sp.shutdown?'Отключена'+(sp.repaired?' · ремонт успешен, нужен завод':' · нужен ремонт'):Math.max(0,(sp.period||cf.hours*60)-(w.elapsed-sp.woundAt))+' мин до исчерпания'):'запас работы не отмечен')+' · зарядов ключа '+springRows(c).reduce(function(n,z){return n+z.g.left;},0)+'</p>'+'<div class="camp-tiles215">'+campActionTile215('restTreatment','repair','gear','Ремонт ран',c.res.wo+' ран',!!pending||!clockValid(w))+campActionTile215('restWind','','key215','Завести пружину','Запас работы',!!pending||!clockValid(w))+'</div>'+(tracked&&sp.shutdown&&!sp.repaired?btn('restTreatment','Ремонт отключения','springRepair','',!!pending):'');}
    else{html+='<div class="camp-tiles215">'+campActionTile215('restTreatment','heal','med215','Лечение','Золотой час',!!pending||!clockValid(w))+campActionTile215('restTreatment','natural','heart215','Выздоровление','Естественное',!!pending||!clockValid(w))+'</div>';}
    html+='</div>';
    if(!mechanical){html+='<div class="party-panel camp-card215 camp-supplies215">'+campSection215('food215','Припасы отряда',x.r?'Доступный общий запас':'Личный запас')+campSupplyTiles215(x.r?shared:stock,x.r?'Личные (включая доступный транспорт): еда '+stock.food+' · вода '+stock.water:'');
      if(cf.mode!=='narrative'){html+='<details class="camp-inline215" id="camp-supply-more215"><summary>Подробнее · питание и снабжение</summary><label class="fld">Количество дневных порций'+inp('rest-qty',1,1)+'</label>'+btn('restConsume','Использовать личную пищу','food','',!stock.food||!clockValid(w))+(cf.mode==='survival'?btn('restConsume','Использовать личную воду','water','',!stock.water||!clockValid(w)):'')+(x.r?btn('restShared','Получить с общего склада','food')+(cf.mode==='survival'?btn('restShared','Вода со склада','water'):'')+(!x.npc?btn('restAskShare','Попросить поделиться','food')+(cf.mode==='survival'?btn('restAskShare','Попросить воду','water'):''):''):'')+btn('restOmit','Без пищи','food')+(cf.mode==='survival'?btn('restOmit','Без воды','water')+btn('restOmit','Без сна','sleep'):'')+'</details>';}
      var loc=siteRecord(x.p,x.site);if(purchasePrice(loc,'food')!==null||purchasePrice(loc,'night')!==null)html+='<p class="sub">Услуги места (отдельная оплата; не бросок и не лечение)</p>'+(purchasePrice(loc,'food')!==null?btn('restBuy','Еда · '+D.mn(loc.food),'food'):'')+(purchasePrice(loc,'night')!==null?btn('restBuy','Ночлег · '+D.mn(loc.night),'night'):'');html+='</div>';}
    html+='<div class="camp-rest-history215">';
    if(x.r&&!x.npc)arr(x.p.restShares).forEach(function(q){html+='<p class="sub">'+esc(q.kind==='food'?'Пища':'Вода')+' ×'+q.qty+' · '+esc(q.status)+'</p>'+(q.to===x.did&&q.status==='pending'?btn('restShareReply','Согласиться поделиться',q.id,'data-yes="1"')+btn('restShareReply','Отказать',q.id,'data-yes="0"'):q.status==='accepted'?'<p class="sub">Согласовано. Владелец передаёт через существующий общий склад; получатель забирает по правам. Автосписания нет.</p>':'');});
    if(w&&c.res.wo){var a=c.woundAgeRef&&arr(c.woundAgeRef.rows)||[];html+='<details><summary>Возраст ран / попытки</summary>'+a.map(function(z,i){var age=woundAge(z,w);return '<p class="sub">Рана '+(i+1)+' · '+(age===null?'время неизвестно':duration263(age*60))+(age===null?btn('restBind',x.r&&!x.npc?'Запросить привязку':'Привязать вручную',z.id):'')+'</p>';}).join('')+'<p class="sub">Попыток: '+arr(c.woundAgeRef&&c.woundAgeRef.attempts).length+'</p></details>';}
    if(arr(s.log).length)html+='<details><summary>Журнал отдыха</summary>'+s.log.slice().reverse().map(function(z){return '<p class="sub">'+esc(z.text)+' · мин '+z.at+'</p>';}).join('')+'</details>';return html+'</div>';}
  A.restPlan=function(){var c=D.cur(),x=c&&campContext(c),spec={action:val('rest-plan-action'),minutes:Number(val('rest-plan-min')),start:Number(val('rest-plan-start')),note:val('rest-plan-note')};if(!x||!x.ready||x.r&&!x.npc&&Number(x.r.masterBuild)<213||!canRestPlan(spec)||repairable(c)&&['sleep','heal','cook'].includes(spec.action)||!repairable(c)&&['repair','wind'].includes(spec.action))return say('Проверьте план','err');var ok=x.npc?hostCommand(x.r,MASTER,{type:'restPlan',id:uid(),npc:c.id,expected:x.p.rev,spec:spec})?.ok:x.r?queue(x.r,c,{type:'restPlan',expected:x.p.rev,spec:spec}):write(function(){var ss=restState(D.get(c.id));ss.plans=arr(ss.plans).filter(function(z){return z.action!==spec.action||z.start!==spec.start;}).concat([Object.assign({id:uid()},spec)]);return true;});say(ok?'План сохранён / отправлен':'Не удалось сохранить план','i');D.render(true);};
  A.restPlanDelete=function(id){var c=D.cur(),x=c&&campContext(c);if(!x||!x.ready)return;var cmd={type:'restPlanDelete',plan:id,expected:x.p.rev};var ok=x.npc?hostCommand(x.r,MASTER,Object.assign({id:uid()},cmd))?.ok:x.r?queue(x.r,c,cmd):write(function(){var ss=restState(D.get(c.id));ss.plans=arr(ss.plans).filter(function(z){return z.id!==id;});return true;});if(ok)D.render(true);};
  A.localRestAdvance=function(){var n=Number(val('local-rest-delta'));if(!positive(n))return say('Интервал должен быть положительным целым числом минут','err');A.clockAdvanceAsk(String(n),{dataset:{rest:'1',master:'0'}});};
  function confirmedRest(cmd,title,txt){var c=D.cur(),w=clockForHero(c);if(!c||!clockValid(w))return say('Нужно игровое время','err');var id=c.id,full=Object.assign({id:uid(),clockId:w.id},cmd);D.conf(title,txt,'Подтвердить',function(){var h=D.get(id);say(h&&restAction(h,full)?'Операция сохранена':'Не выполнено: проверьте время, состояние, имущество или права','i');D.render(true);});}
  A.restConsume=function(kind){var qty=Number(val('rest-qty'));confirmedRest({type:'supply',kind:kind,qty:qty},'Использовать припасы?','Списать '+qty+' дневных порций из личного инвентаря.');};
  A.restOmit=function(kind){confirmedRest({type:'omit',kind:kind},'Остаться без '+({food:'пищи',water:'воды',sleep:'сна'})[kind]+'?','Записать необходимость проверки по условиям стола. Автоматического провала нет.');};
  A.restBuy=function(kind){var c=D.cur(),x=c&&campContext(c),loc=x&&siteRecord(x.p,x.site),price=purchasePrice(loc,kind);if(price===null||!x.ready||repairable(c))return;var cmd={type:'restPurchase',kind:kind,qty:1,site:x.site,expected:x.p.rev,cost:price};if(x.r&&!x.npc){D.conf('Оплатить услугу?',D.mn(price)+' из личных средств, с подтверждением мастера.','Оплатить',function(){queue(x.r,D.get(c.id),cmd);});}else confirmedRest(Object.assign(cmd,{type:'buy'}),'Оплатить услугу?',D.mn(price)+' из личных средств.');};
  A.restShared=function(kind){var c=D.cur(),x=campContext(c),rows=x&&x.r&&supplyStores221(x.p,x).flatMap(function(s){return arr(s.items).filter(function(e){return supplyKind(e.bundle.root)===kind&&supplyCount(e.bundle.root)>0;}).map(function(e){return {s:s,e:e};});});if(!rows||!rows.length)return say('Доступных припасов нет','i');D.modal(D.mh('Получить припасы',rows.map(function(z){return '<p>'+esc(z.s.name)+' · '+esc(itemName(z.e.bundle))+' ×'+z.e.bundle.root.qty+' · '+supplyCount(z.e.bundle.root)+' дн. '+btn('restSharedTake',splitOK(z.e.bundle.root,rootDef(z.e.bundle),1,z.e.bundle.flat.length)?'Получить 1 ед.':'Получить остаток целиком',z.e.id,'data-storage="'+esc(z.s.id)+'"')+'</p>';}).join('')+'<p class="sub">Получение через действующие права склада (целая единица или неделимый остаток), затем использование из личных запасов.</p>',btn('mclose','Назад','')));};
  A.restSharedTake=function(id,el){if(blockPC243(D.cur()))return;var c=D.cur(),x=campContext(c);if(!x||!x.ready||!x.r)return;var st=chest(x.p,el.dataset.storage),item=st&&findStock(x.p,st.id,id);if(!item||!supplyStores221(x.p,x).includes(st))return say('Припасы вне доступа','err');var cmd={type:'withdraw',kind:'item',qty:splitOK(item.bundle.root,rootDef(item.bundle),1,item.bundle.flat.length)?1:item.bundle.root.qty,item:id,storage:el.dataset.storage};D.mc();execute({r:x.r,c:c,npc:x.npc,host:false},cmd);};
  A.restAskShare=function(kind){var c=D.cur(),x=campContext(c);if(!x||!x.ready||!x.r||x.npc||Number(x.r.masterBuild)<213)return;D.modal(D.mh('Попросить поделиться',options(arr(x.p.members).filter(function(m){return m.did!==x.did&&m.hero;}).map(function(m){return [m.did,m.name];}),'rest-share-to','')+inp('rest-share-qty',1,1),btn('restShareSend','Отправить запрос',kind)+btn('mclose','Отмена','')));};
  A.restShareSend=function(kind){var c=D.cur(),x=campContext(c);if(x&&x.ready&&x.r&&queue(x.r,c,{type:'restShare',to:val('rest-share-to'),kind:kind,qty:Number(val('rest-share-qty')),expected:x.p.rev}))D.mc();};
  A.restShareReply=function(id,el){var c=D.cur(),x=campContext(c);if(x&&x.r&&x.ready)queue(x.r,c,{type:'restShareReply',request:id,yes:el.dataset.yes==='1',expected:x.p.rev});};
  A.restBind=function(id){D.modal(D.mh('Ручная привязка раны','<p>Только по известному времени от мастера. Не угадывать.</p>'+inp('rest-age',0,0),btn('restBindOk','Подтвердить',id)+btn('mclose','Отмена','')));};
  A.restBindOk=function(id){var c=D.cur(),x=campContext(c),w=clockForHero(c),age=Number(val('rest-age'));if(!x||!x.ready||!clockValid(w))return;var ok=x.r&&!x.npc?queue(x.r,c,{type:'restBindRequest',wound:id,age:age,clockId:w.id,expected:x.p.rev}):restCmd(c,{type:'bind',wound:id,age:age});if(ok)D.mc();else say('Не удалось привязать рану','err');};
  A.restBindDecision=function(id,el){var r=hostRoom(D.ui.campMasterRoom);if(!r||!canHost())return;var q=hostCommand(r,MASTER,{type:'restBindDecision',id:uid(),request:id,yes:el.dataset.yes==='1',expected:party(r).rev});say(q&&q.ok?'Решение сохранено':'Запрос недоступен','i');A.campMasterOpen(r.id,{dataset:{back:'1'}});};
  A.restWind=function(item){var c=D.cur(),rows=springRows(c);if(!rows.length)return say('Нет доступных зарядов заводного ключа','err');var row=rows.find(function(z){return z.g.uid===item;})||rows[0];confirmedRest({type:'wind',item:row.g.uid},'Полный завод пружины?',restRules(c).minutes+' игровых минут и один существующий заряд ключа. В кампании дождитесь общей промотки и завершите занятие.');};
  A.restFinish=function(){var c=D.cur();if(restCmd(c,{type:'finish'}))say('Результат сохранён','ok');else say('Время, раны или место изменились. Проверьте занятие.','err');D.render(true);};
  A.restCancel=function(){var c=D.cur();if(restCmd(c,{type:'cancel'}))say('Занятие отменено, уже прошедшее время не возвращается','i');D.render(true);};
  A.restTreatment=function(kind,el){var c=D.cur(),x=c&&campContext(c),w=clockForHero(c);if(!c||!x||!clockValid(w))return say('Нужно игровое время','err');if(kind==='heal'&&!D.racialHealGuard(c,'heal'))return;if((kind==='repair'||kind==='springRepair')&&!repairable(c))return;var a=wounds(c,null),kit=el&&el.dataset.kit||'',actors=[[c.id,'Сам персонаж']].concat(x.r?arr(x.p.members).filter(function(m){return m.did!==x.did&&m.hero;}).map(function(m){return [m.did,m.name];}):arr(D.S.chars).filter(function(h){return h.id!==c.id&&h.locked;}).map(function(h){return [h.id,h.name];}));actors.push(['table:external','Другой лечащий за столом']);
    var html='<p class="sub">'+(kind==='natural'?'Выносливость каждые 5 суток (+2 / 3 суток при Быстром исцелении).':'Введите физический бросок. '+(kind==='heal'?'Золотой час: до 60 игровых минут включительно в начале попытки. ':'Ремонт механизма. ')+'10 минут за попытку, без автобросков.')+'</p>'+(kind!=='natural'?'<label class="fld">Исполнитель'+options(actors,'rest-healer',c.id)+'</label><label class="fld">Имя другого лечащего за столом (если выбран)<input id="rest-external" maxlength="80"></label><label class="fld">Штрафы другого исполнителя (если не свой лист)'+inp('rest-own-penalty',0,0)+'</label><label class="tg"><input id="rest-tools" type="checkbox" '+(kit?'checked':'')+'> Базовые средства / инструменты</label>':'')+'<label class="fld">Исходный результат броска (свой: '+esc(D.rollParamLabel(c,kind==='natural'?'attr:vigor':kind==='heal'?'healing':'repair'))+')'+inp('rest-roll',4,0)+'</label>'+((kind==='repair'||kind==='springRepair')?'<label class="fld">Длительность ремонта, мин (по мастеру)'+inp('rest-repair-min',10,1)+'</label>'+durationPresets216('rest-repair-min',10,false,false):'')+(kind==='natural'?'<label class="tg"><input type="checkbox" id="rest-critical"> Критпровал</label>'+['travel','noCare','harsh'].map(function(k,i){return '<label class="tg"><input type="checkbox" id="rest-'+k+'"> '+['Тяжёлое путешествие −2','Нет ухода −2','Суровые условия −2'][i]+'</label>';}).join('')+options([['0','Медицинский уход 0'],['1','Уход +1'],['2','Уход +2']],'rest-med','0'):kind==='springRepair'?'':a.rows.map(function(z,i){var age=woundAge(z,w);return '<label class="tg"><input type="checkbox" class="rest-wound" value="'+esc(z.id)+'" '+(kind==='repair'||age!==null&&age<=60?'checked':'disabled')+'> Рана '+(i+1)+' · '+(age===null?'неизвестно':age+' мин')+'</label>';}).join(''))+'<div id="rest-preview" class="out">Результат будет проверен перед подтверждением.</div>';
    D.ui.restTreatment={hero:c.id,kind:kind,kit:kit,clock:w.id};D.modal(D.mh(kind==='natural'?'Естественное выздоровление':kind==='heal'?'Золотой час':'Ремонт',html,btn('restTreatmentPreview','Рассчитать','')+btn('restTreatmentOk','Подтвердить','')+btn('mclose','Отмена','')));};
  function readRestTreatment(){var r=D.ui.restTreatment,c=D.cur();if(!r||!c||r.hero!==c.id)return null;var actor=r.kind==='natural'?c.id:val('rest-healer');if(actor==='table:external'){var name=val('rest-external').trim().toLowerCase();if(!name)return null;actor='table:'+name;}return {type:r.kind==='springRepair'?'springRepair':'treat',kind:r.kind,actor:actor,wounds:Array.from(document.querySelectorAll('.rest-wound:checked')).map(function(z){return z.value;}),roll:Number(val('rest-roll')),minutes:Number(val('rest-repair-min'))||10,critical:D.chk('rest-critical'),options:{kit:r.kit,tools:D.chk('rest-tools'),ownPenalty:Number(val('rest-own-penalty')),travel:D.chk('rest-travel'),noCare:D.chk('rest-noCare'),harsh:D.chk('rest-harsh'),med:Number(val('rest-med'))}};}
  A.restTreatmentPreview=function(){var c=D.cur(),cmd=readRestTreatment(),w=clockForHero(c),f=cmd&&treatmentPreview(c,w,cmd),box=document.getElementById('rest-preview');if(box)box.textContent=cmd&&cmd.type==='springRepair'?'Ремонт: результат '+(cmd.roll-(cmd.options.tools?0:2)-cmd.options.ownPenalty):f?'Модификатор '+D.sgn(f.mod)+' · итог '+f.total+' · снято '+f.heal:'Проверка сейчас недоступна: время, физиология, возраст раны или попытка.';};
  A.restTreatmentOk=function(){var c=D.cur(),cmd=readRestTreatment(),w=clockForHero(c);if(!cmd||!w||w.id!==D.ui.restTreatment.clock)return;if(cmd.type==='treat'&&!treatmentPreview(c,w,cmd))return say('Попытка недоступна','err');D.mc();confirmedRest(cmd,'Подтвердить занятие?',cmd.kind==='natural'?'Применить физический бросок.':(cmd.kind==='repair'||cmd.kind==='springRepair'?cmd.minutes:10)+' игровых минут на попытку. В кампании завершить после общей промотки, без второй промотки.');};
  // Route old explicit ordinary treatment and winding entry points through the same checked UI.
  A.natheal=function(){if(!D.racialHealGuard(D.cur(),'heal'))return;if(clockValid(clockForHero(D.cur())))A.restTreatment('natural');else say('Задайте игровое время и привяжите старые раны в лагере','i');};
  A.nathealok=function(){if(!D.racialHealGuard(D.cur(),'heal'))return;A.natheal();};
  D.healKitModal=function(id){if(!D.racialHealGuard(D.cur(),'heal'))return;if(clockValid(clockForHero(D.cur())))A.restTreatment('heal',{dataset:{kit:id}});else say('Для обычного лечения задайте время и рассмотрите старые раны в лагере','i');};
  A.healkitapply=function(id){if(D.racialHealGuard(D.cur(),'heal'))D.healKitModal(id);};
  var oldQuickRest=D.quickUse;D.quickUse=function(id){var c=D.cur(),row=c&&D.netGearRows(c).find(function(z){return z.g.uid===id;});if(row&&row.g.id==='springCharge')return A.restWind(id);return oldQuickRest.apply(this,arguments);};
  var oldConsRest=A.consapply;A.consapply=function(id){var c=D.cur(),row=c&&D.netGearRows(c).find(function(z){return z.g.uid===id;});if(row&&row.g.id==='springCharge')return A.restWind(id);return oldConsRest.apply(this,arguments);};
  A.rest=function(){if(D.cur()){D.ui.tab='camp';D.render(true);}};
  var oldCanAct=D.canAct;D.canAct=function(c){if(c&&repairable(c)&&c.restState&&c.restState.spring&&c.restState.spring.shutdown)return false;return oldCanAct.apply(this,arguments);};
  function globalClockHero(){
    var c=D.cur()||D.ui.returnSheet&&D.get(D.ui.returnSheet.id),a=api(),state=a&&a.state;
    if(!canHost()){
      var r=state&&a.campaigns().find(function(x){return x.code===state.code;});
      if(r&&D.campaignHero)c=D.campaignHero(r)||c;
      if(!c||!heroRoom(c))return null;
    }
    return c&&c.locked?c:null;
  }
  A.clockHeroOpen215=function(id,el){var c=D.get(id),q=c&&clockContext(c,false);if(!c||!c.locked||!q)return;D.modal(D.mh('Игровое время · '+c.name,clockPanel(c,null,false,true),btn('clockHeroOpen215','Обновить',c.id)+btn('mclose','Закрыть','')));if(el&&q.r&&!q.npc)D.partyTick(true);};
  function clockRefreshOverlay215(r){var box=document.querySelector&&document.querySelector('#md [data-clock-overlay]');if(!box)return;var c=D.get(box.dataset.clockHero),room=c&&heroRoom(c);if(!room||key(room)!==key(r))return;var w=clockForHero(c),rev=w?w.id+':'+w.rev:'';if(box.dataset.clockRev!==rev)A.clockHeroOpen215(c.id);}

  A.globalClock=function(){var c=globalClockHero();if(!canHost()){if(c)return A.clockHeroOpen215(c.id);return;}var r=hostRoom(D.net&&D.net.state&&D.net.state.room),rooms=arr(D.S.rooms);if(r)return A.clockMasterOpen(r.id);if(c&&solo(c))return A.clockHeroOpen215(c.id);if(rooms.length===1)return A.clockMasterOpen(rooms[0].id);if(!rooms.length&&c)return A.clockHeroOpen215(c.id);D.modal(D.mh('Игровое время',rooms.map(function(z){return btn('clockMasterOpen',z.name,z.id);}).join('')||'<p class="sub">Выберите персонажа или кампанию.</p>',btn('mclose','Закрыть','')));};
  function refreshMasterClock263(){
    var box=document.querySelector?.('#md [data-clock-prefix="gm-clock-"]'),r=box&&hostRoom(D.ui.clockMasterRoom),w=r&&party(r).clock;if(!box||!clockValid(w))return;
    var face=box.querySelector('.clock-current-face215'),parts=clockDate(w).split(' · ');if(!face)return;
    var day=face.querySelector('div>.sub'),time=face.querySelector('.clock-date215'),passed=box.querySelector('.clock-current215>.sub'),phase=face.querySelector('.clock-phase215'),hour=Math.floor(dateMoment263(w)%86400/3600),label=hour<6?'Ночь':hour<12?'Утро':hour<18?'День':hour<22?'Вечер':'Ночь';
    if(day)day.textContent=parts[0];if(time)time.textContent=parts[1];if(passed)passed.textContent='Прошло '+duration263(moment263(w))+' игрового времени · актуально';
    if(phase)phase.innerHTML=D.ic(hour<6||hour>=18?'moon215':'sun215')+label;
  }
  var restRender=D.render;D.render=function(){var out=restRender.apply(this,arguments),e=document.getElementById('global-clock');if(e)e.hidden=!(canHost()&&arr(D.S.rooms).length||globalClockHero());refreshMasterClock263();return out;};
  D.shockRecoveryMod=function(c){return (repairable(c)?2:0)+(D.hs(c,'combatReflexes')?2:0)+D.powerParamBonus(c,'attr:spirit')-D.dv(c).pen;};
  var restCombatTab=D.tabs.cmb&&D.tabs.cmb.f;if(restCombatTab)D.tabs.cmb.f=function(c,d){var html=restCombatTab.apply(this,arguments);return repairable(c)&&D.isShaken(c)?'<div class="party-panel">'+btn('restShock','Выход из шока · '+D.sgn(D.shockRecoveryMod(c)),'')+'</div>'+html:html;};
  A.restShock=function(){var c=D.cur();if(!c||!repairable(c)||!D.isShaken(c))return;D.modal(D.mh('Выход из шока','<p>Характер: '+esc(D.rollParamLabel(c,'attr:spirit'))+' · расовый +2, действующие личные модификаторы: итого '+D.sgn(D.shockRecoveryMod(c))+'</p>'+inp('rest-shock-roll',4,0),btn('restShockOk','Записать бросок','')+btn('mclose','Отмена','')));};
  A.restShockOk=function(){var c=D.cur(),raw=Number(val('rest-shock-roll'));if(!c||!repairable(c)||!D.isShaken(c)||!Number.isFinite(raw)||Math.abs(raw)>1000)return;var total=raw+D.shockRecoveryMod(c);D.conf('Записать выход из шока?','Итог '+total+'; '+(total>=4?'снять шок, действия/подъём по порядку Deluxe за столом':'шок остаётся')+'.','Записать',function(){var h=D.get(c.id);if(!h||!D.isShaken(h))return;var ok=write(function(){if(total>=4){h.res.sh=false;h.states=h.states.filter(function(k){return k!=='shaken';});if(h.stTimers)delete h.stTimers.shaken;}restLog(h,clockForHero(h),'Выход из шока · '+total);return true;});if(ok){D.mc();D.render(true);if(D.campaignHeroChanged)D.campaignHeroChanged();}say(ok?'Проверка записана':'Не сохранено','i');});};
  /* b214: scene is campaign metadata, not a new combat engine. Raw204 retains
     host parry/size and personal penalty reconciliation. Water is applied only
     by the owner of the actual target sheet; no private physiology in snapshots. */
  var SCENE_LIGHT={'0':'Норма','-1':'Сумрак','-2':'Темнота','-4':'Абсолютный мрак','-6':'Мрак −6 (особое правило)'},WATER_STATE={dry:'Сухой',wet:'Мокрый',immersed:'Погружённый'};
  function sceneConfig(src){src=src||{};function integer(k,n,lo,hi){var x=Number(src[k]);return src[k]!==''&&src[k]!=null&&Number.isSafeInteger(x)&&x>=lo&&x<=hi?x:n;}var near=integer('nightNear',5,0,1000),far=Math.max(near,integer('nightFar',10,0,1000));return {nightMode:src.nightMode==='deluxe'?'deluxe':'distance',nightNear:near,nightFar:far,electricBase:integer('electricBase',null,0,100),wetElectric:integer('wetElectric',2,0,100),immersedElectric:integer('immersedElectric',4,0,100),waterMinutes:integer('waterMinutes',1,1,1000),waterRounds:integer('waterRounds',1,1,1000),fixedAspect:D.aspectChoiceValid(src.fixedAspect||'','')?src.fixedAspect||'':''};}
  function prevSceneChanged(a,b){return !!b&&JSON.stringify([a&&a.scene,a&&a.sceneException,a&&a.sceneRules])!==JSON.stringify([b.scene,b.sceneException,b.sceneRules]);}
  function sceneValid(s){return obj(s)&&nonnegative(s.rev)&&typeof s.name==='string'&&s.name.length<=100&&Object.hasOwn(SCENE_LIGHT,String(s.light))&&typeof s.weather==='string'&&s.weather.length<=120&&typeof s.surface==='string'&&s.surface.length<=120;}
  function scenePublic(p){var s=p&&p.scene;return sceneValid(s)?{rev:s.rev,name:s.name,light:s.light,weather:s.weather,surface:s.surface}:null;}
  function sceneException(p,did,hero){return arr(p&&p.sceneExceptions).find(function(z){return z.did===did&&z.hero===hero;})||null;}
  function battlePlace243(r){var p=party(r),epoch=r.battleEpoch||'',chosen=p.sceneBattlePlace243;if(chosen&&chosen.epoch===epoch)return chosen.label;var rows=arr(D.S.gm?.combat).filter(e=>!e.dead&&(e.netRef?.roomId===r.id||e.npcRef?.roomId===r.id||e.combatRoomId===r.id)),sites=new Set();for(var e of rows){if(e.netRef)sites.add(present(p,e.netRef.did,e.netRef.heroId));else{var n=arr(r.npcs).find(n=>n.id===e.npcRef?.npcId),h=n&&n.heroId||e.fromChar;if(h)sites.add(present(p,'npc:'+h,h));}}var label=sites.size>1?'Разные места — уточняет мастер':sites.size===1?([...sites][0]==='field'?'В пути':siteLabel(p,[...sites][0])):'В пути';if(epoch&&r.battleRound?.phase==='active'&&sites.size&&r.party===p){p.sceneBattlePlace243={epoch:epoch,label:label};}return label;}
  D.battlePlace243=battlePlace243;
  function sceneFor(c){var nr=c&&placeRoom(c),r=nr||c&&heroRoom(c),l=r&&!nr&&local(r,false),p=nr?party(nr):l&&l.view;var info=r?{scene:scenePublic(p),revision:p&&p.sceneRevision||0,rules:sceneConfig(p&&p.sceneRules),exception:nr?sceneException(p,'npc:'+c.id,c.id):p&&p.sceneException||null}: {scene:sceneValid(D.S.tableScene)?D.S.tableScene:null,revision:D.S.tableScene&&D.S.tableScene.rev||0,rules:sceneConfig(D.rulesFor(c)),exception:c&&c.sceneState&&c.sceneState.exception||null};if(r&&!nr&&D.netTargetRows){var b=D.netTargetRows(c),si=b&&b.b&&b.b.data.sceneInfo;if(si&&nonnegative(si.revision)&&si.revision>info.revision&&(!si.scene||sceneValid(si.scene))&&(!si.exception||sceneExceptionValid(si.exception)&&si.exception.hero===c.id))info={scene:si.scene,revision:si.revision,rules:sceneConfig(si.rules),exception:si.exception};}return info;}
  D.pcBattlePlace243=function(c){var r=placeRoom(c)||heroRoom(c);if(!r)return localPlace(c).site==='field'?'В пути':siteLabel(localPlace(c),localPlace(c).site);if(placeRoom(c))return battlePlace243(r);var b=D.netTargetRows&&D.netTargetRows(c),v=local(r,false)?.view;var si=b?.b?.data?.sceneInfo,epoch=b?.b?.data?.battleEpoch;if(v&&v.battlePlaceEpoch243===epoch&&Number(v.rev)>=Number(si?.battlePlaceRev243||0))return v.battlePlace243||'Место уточняет мастер';return si?.battlePlace243||v?.battlePlace243||'Место уточняет мастер';};
  D.sceneFor=sceneFor;D.sceneRevision=function(r){return party(r).sceneRevision||0;};D.scenePublic=scenePublic;D.sceneConfig=sceneConfig;
  D.sceneCampaignInfo=function(r,did,hero){var p=party(r);return {lightAreas272:D.lightAreasHost272?.(r),battlePlace243:battlePlace243(r),battlePlaceRev243:p.rev,deckCount243:r.initiative&&D.initDeckValid(r.initiative)?r.initiative.pool.length:null,scene:scenePublic(p),revision:p.sceneRevision||0,rules:sceneConfig(p.sceneRules),exception:sceneException(p,did,hero)};};
  function sceneExceptionValid(z){return obj(z)&&validId(z.did)&&validId(z.hero)&&(z.light===''||Object.hasOwn(SCENE_LIGHT,String(z.light)))&&typeof z.note==='string'&&z.note.length<=120&&(z.water===''||Object.hasOwn(WATER_STATE,z.water))&&(z.protect===null||typeof z.protect==='boolean');}
  function sceneRuleInput(cmd){var base=cmd.electricBase===''||cmd.electricBase===null?null:cmd.electricBase;return ['distance','deluxe'].includes(cmd.nightMode)&&nonnegative(cmd.nightNear)&&nonnegative(cmd.nightFar)&&cmd.nightFar>=cmd.nightNear&&cmd.nightFar<=1000&&(base===null||nonnegative(base)&&base<=100)&&nonnegative(cmd.wetElectric)&&cmd.wetElectric<=100&&nonnegative(cmd.immersedElectric)&&cmd.immersedElectric<=100&&positive(cmd.waterMinutes)&&cmd.waterMinutes<=1000&&positive(cmd.waterRounds)&&cmd.waterRounds<=1000&&D.aspectChoiceValid(cmd.fixedAspect||'','');}
  function bumpScene(p,r){p.sceneRevision=(p.sceneRevision||0)+1;if(r.battleRound)r.battleRound.rev=(r.battleRound.rev||0)+1;}
  function sceneHost(p,r,did,cmd){if(cmd.type==='sceneJoinOrder'){var m=member(r,did);if(did===MASTER||!m||m.kicked||Number(m.build)<214||m.heroId!==cmd.hero||cmd.expected!==p.rev||!D.netBattleAddParticipant)return result(false,'Нужен актуальный снимок участника');return D.netBattleAddParticipant(r,did)?result(true):result(false,'Герой уже в порядке или снимок недоступен');}if(did!==MASTER||cmd.expected!==p.rev)return result(false,'Только мастер, нужен актуальный снимок');if(cmd.type==='sceneSet'){var s={rev:(p.scene&&p.scene.rev||0)+1,name:cmd.name,light:cmd.light,weather:cmd.weather,surface:cmd.surface};if(!sceneValid(s))return result(false,'Проверьте параметры сцены');p.scene=s;bumpScene(p,r);return result(true);}
    if(cmd.type==='sceneRules'){if(!sceneRuleInput(cmd))return result(false,'Проверьте параметры');p.sceneRules=sceneConfig(cmd);bumpScene(p,r);if(p.scene)p.scene.rev++;return result(true);}
    if(cmd.type==='sceneException'){var m=member(r,cmd.did),npc=cmd.did&&cmd.did.startsWith('npc:')&&D.get(cmd.hero),z={did:cmd.did,hero:cmd.hero,light:cmd.light,water:cmd.water,protect:cmd.protect,note:cmd.note};if(!sceneExceptionValid(z)||!(m&&!m.kicked&&m.heroId===cmd.hero||npc&&placeRoom(npc)===r&&cmd.did==='npc:'+npc.id))return result(false,'Цель или условие недоступны');p.sceneExceptions=arr(p.sceneExceptions).filter(function(a){return a.did!==z.did||a.hero!==z.hero;});if(z.light!==''||z.note||z.water!==''||z.protect!==null)p.sceneExceptions.push(z);bumpScene(p,r);if(p.scene)p.scene.rev++;if(npc){var info={scene:scenePublic(p),rules:sceneConfig(p.sceneRules),exception:z};waterSyncClock(npc,p.clock,info);var rc=D.sceneRoundContext&&D.sceneRoundContext(npc);if(rc&&rc.active)waterRound(npc,rc.epoch,rc.round,info,false);}return result(true);}
    return result(false,'Неизвестная команда сцены');}
  function lightValue(v){return Object.hasOwn(SCENE_LIGHT,String(v))?Number(v):null;}
  function sceneLight(c,raw,distance,rules,magicOverride){var n=lightValue(raw),cf=sceneConfig(rules),dist=distance!==''&&distance!==null&&Number.isFinite(Number(distance))&&Number(distance)>=0?Number(distance):null;if(n===null)return {value:0,source:'не указано'};var best=n,reason='освещение';
    if((D.formOf?.(c)?(D.mon?.(D.formOf(c).mid)?.tr||[]).includes('nightVision'):D.raceTraits(c).nightVision)&&n<0&&n>=-2){if(cf.nightMode==='deluxe'||dist!==null&&dist<=cf.nightNear){best=0;reason='расовое ночное зрение';}else if(dist!==null&&dist<=cf.nightFar){best=-Math.floor(Math.abs(n)/2);reason='расовое ночное зрение, половина';}else if(dist===null)reason='расовое зрение: укажите клетки или исключение';}
    var w=clockForHero(c),magic=magicOverride===undefined?arr(c&&c.res&&c.res.effects).filter(function(e){return e.powerId==='darksight'&&e.gameTime&&clockValid(w)&&e.gameTime.clockId===w.id&&timerMoment263(e.gameTime)>moment263(w);}).reduce(function(m,e){return Math.max(m,Number(e.raises)>0?2:1);},0):magicOverride;
    if(magic&&n<0){var v=magic>=2&&Math.abs(n)<=6?0:-Math.floor(Math.abs(n)/2);if(v>best||v===best&&reason==='освещение'){best=v;reason=magic>=2?'магическое ночное зрение (подъём)':'магическое ночное зрение (половина)';}}
    return {value:best,source:reason};}
  D.sceneMagicReady=function(c){return clockValid(clockForHero(c))&&clockReady(c);};
  D.sceneLight=sceneLight;
  function validLightAreas272(rows){return Array.isArray(rows)&&rows.length<=60&&rows.every(x=>x&&validId(x.id)&&['light','dark'].includes(x.mode))&&new Set(rows.map(x=>x.id)).size===rows.length;}
  D.validLightAreas272=validLightAreas272;
  D.lightAutomation272=function(c){const nr=placeRoom(c),r=nr||heroRoom(c);if(nr)return nr.battleAutomation?.effects!==false;if(r){const b=api()?.battleReactionView?.(r.code);return b?.data?.automation?.effects!==false;}return true;};
  D.gameEffectActive272=function(c,e){const w=clockForHero(c);return e?.gameTime?clockValid(w)&&timerValid(e.gameTime)&&w.id===e.gameTime.clockId&&timerMoment263(e.gameTime)>moment263(w):e?.remain>0;};
  function activeLightLocal272(c,e){return e?.powerId==='light'&&['light','dark'].includes(e.lightMode272)&&D.gameEffectActive272(c,e);}
  D.lightAreasFor272=function(c){
    if(!c)return [];
    const nr=placeRoom(c),r=nr||heroRoom(c);if(nr)return D.lightAreasHost272?.(nr)||[];
    if(r){const b=api()?.battleReactionView?.(r.code),l=local(r,false);
      if(b?.fresh&&validLightAreas272(b.data?.sceneInfo?.lightAreas272)&&Number(b.data.sceneInfo.revision)>=Number(l?.view?.sceneRevision||0))return b.data.sceneInfo.lightAreas272;
      return localReady(r,c)&&validLightAreas272(l?.view?.lightAreas272)?l.view.lightAreas272:[];
    }
    return arr(c.res.effects).filter(e=>activeLightLocal272(c,e)).map(e=>({id:e.id,mode:e.lightMode272}));
  };
  function lightSelection272(rows,ids,base){
    const list=validLightAreas272(rows)?rows:[],chosen=(ids||[]).map(id=>list.find(x=>x.id===id));
    const modes=new Set(chosen.filter(Boolean).map(x=>x.mode));
    if(chosen.some(x=>!x)||modes.size>1)return {value:base,invalid:true,source:'Область изменилась или пересекается — уточните у ведущего'};
    return {value:modes.has('light')?0:modes.has('dark')?-6:base,source:modes.has('light')?'Свет · область':modes.has('dark')?'Тьма · область':'сцена ведущего'};
  }
  D.lightSelection272=lightSelection272;
  D.sceneAreasValid272=function(r,z){return z?.areas272===undefined||!lightSelection272(D.lightAreasHost272?.(r)||[],z.areas272,0).invalid;};
  D.lightFields272=function(prefix,rows,selected=[]){
    return (rows||[]).map((a,i)=>'<label class="tg"><input type="checkbox" name="'+esc(prefix)+'-area272" value="'+esc(a.id)+'"'+(selected.includes(a.id)?' checked':'')+'> В области действия: '+(a.mode==='light'?'Свет':'Тьма')+' '+(i+1)+'</label>').join('');
  };

  // Only illumination is adjusted. Visual checks are opt-in, not every skill.
  D.sceneVision271=function(c,distance='',raw,info){
    info=info||sceneFor(c);
    const base=raw!==undefined?raw:info.exception&&info.exception.light!==''&&info.exception.light!=null?info.exception.light:info.scene?.light??0;
    return sceneLight(c,base,distance,info.rules);
  };
  D.sceneFallbackLight271=function(c,arm){
    const info=sceneFor(c),raw=Number(arm?.mods?.light)||0;
    if(Number(window.SW_BUILD)>=272)return D.sceneVision271(c,'',info.scene?.light??0,info).value;
    if(!info.scene&&!info.exception&&!raw)return null;
    return D.sceneVision271(c,'',raw||undefined,info).value;
  };
  A.sceneVisionOpen271=function(){
    const c=D.cur();if(!c)return;
    const info=sceneFor(c),raw=info.exception?.light!==''&&info.exception?.light!=null?info.exception.light:info.scene?.light??0;
    D.modal(D.mh('Проверка, требующая зрения','<p class="sub">Только штраф за освещение. Прочие штрафы и физические кубики учитываются отдельно.</p>'+D.fld('Освещение',D.sel('vision-light271',Object.entries(SCENE_LIGHT),String(raw)))+D.fld('Расстояние в клетках (если известно)',D.inp('vision-dist271','','number'))+'<p class="out" id="vision-out271">'+esc(D.sgn(D.sceneVision271(c).value))+'</p>',btn('sceneVisionCalc271','Рассчитать','')+btn('mclose','Закрыть','')));
  };
  A.sceneVisionCalc271=function(){const c=D.cur(),out=document.getElementById('vision-out271');if(!c||!out)return;const raw=val('vision-light271'),dist=val('vision-dist271');if(lightValue(raw)===null||dist!==''&&(!Number.isFinite(Number(dist))||Number(dist)<0))return;const x=D.sceneVision271(c,dist,raw);out.textContent='Освещение: '+D.sgn(x.value)+' · '+x.source;};

  function sceneRange(w,d,scale){if(d===''||d===null||!Number.isFinite(Number(d))||Number(d)<0)return null;var s=String(w&&w.rg||''),m=/^\s*(\d+)\s*\/\s*(\d+)\s*\/\s*(\d+)\s*$/.exec(s);if(!m)return null;var a=m.slice(1).map(n=>Number(n)*(scale||1)),x=Number(d);if(x>a[2])return null;return x<=a[0]?0:x<=a[1]?-2:-4;}
  D.sceneRange=sceneRange;
  function conditionValid(z){return obj(z)&&(z.fieldContact272===undefined||typeof z.fieldContact272==='boolean')&&(z.distance===''||typeof z.distance==='number'&&Number.isFinite(z.distance)&&z.distance>=0&&z.distance<=100000)&&['auto',0,-2,-4].includes(z.range)&&[0,-1,-2,-4,-6].includes(z.cover)&&(z.light==='auto'||lightValue(z.light)!==null)&&['auto',0,-8,-6,-4,-2,2,4,6,8].includes(z.size)&&(z.areas272===undefined||Array.isArray(z.areas272)&&z.areas272.length<=60&&z.areas272.every(validId)&&new Set(z.areas272).size===z.areas272.length);}
  D.sceneConditionValid=conditionValid;
  function defaultCondition(arm){var m=arm&&arm.mods||{};return {distance:'',range:'auto',cover:[0,-1,-2,-4,-6].includes(Number(m.cover))?Number(m.cover):0,light:'auto',size:'auto'};}
  D.sceneDefaultCondition=defaultCondition;
  D.sceneAttackMods=function(c,arm,w,e,z,info){if(!conditionValid(z))return null;info=info||sceneFor(c);var m=Object.assign({},arm.mods||{}),base=info.exception&&info.exception.light!==''&&info.exception.light!=null?Number(info.exception.light):info.scene?Number(info.scene.light):Number(m.light)||0,area=z.areas272===undefined?null:lightSelection272(D.lightAreasFor272(c),z.areas272,info.scene?.light??0),light=area?area.value:z.light==='auto'?base:z.light,far=w&&w.c==='ranged'&&D.farsight242?D.farsight242(c):0,r=sceneRange(w,z.distance,far===2?2:1),l=sceneLight(c,light,z.distance,info.rules);m.cover=z.cover;m.light=l.value;if(w&&w.c==='ranged')m.range=z.range==='auto'?(far&&D.farsightRange242?D.farsightRange242(c,r===null?Number(m.range)||0:r):r===null?Number(m.range)||0:r):z.range;else m.range=0;
    var mm=/^\s*(\d+)\s*\/\s*(\d+)\s*\/\s*(\d+)\s*$/.exec(String(w&&w.rg||'')),outside=!!(w&&w.c==='ranged'&&mm&&z.distance!==''&&Number(z.distance)>Number(mm[3])*(far===2?2:1)&&z.range==='auto');var size=Number.isFinite(e&&e.targetSize)?(D.relativeSize269?D.relativeSize269(e.targetSize,D.dv(c).size):e.targetSize):z.size==='auto'?Number(m.size)||0:z.size;return {outOfRange:outside,areaInvalid272:!!area?.invalid,areaSource272:area?.source,mods:m,size:size,manualSize:z.size==='auto'?Number(m.size)||0:z.size,light:l,rangeKnown:r!==null,rangeSource:z.range==='auto'?(r===null?'из счётчика; укажите диапазон/клетки':'дальность из каталога, 1 клетка = 1 м')+(far?' · Зоркость: половина штрафов'+(far===2?', диапазоны ×2':''):''):'ручное исключение',lightSource:area?area.source:z.light==='auto'?(info.exception&&info.exception.light!==''?'индивидуальное исключение':info.scene?'сцена':'счётчик'):'ручное исключение'};};
  function waterState(c){var s=c.sceneState;if(!obj(s))s=c.sceneState={};var w=s.water;if(!obj(w)||!Object.hasOwn(WATER_STATE,w.state)||typeof w.protect!=='boolean'||!nonnegative(w.pending))w=s.water={state:'dry',protect:false,pending:0,receipts:[]};if(!Array.isArray(w.receipts))w.receipts=[];return w;}
  function waterEffective(c,info){var w=c&&c.sceneState&&c.sceneState.water||{state:'dry',protect:false},e=(info||sceneFor(c)).exception;return {state:e&&Object.hasOwn(WATER_STATE,e.water)?e.water:Object.hasOwn(WATER_STATE,w.state)?w.state:'dry',protect:e&&typeof e.protect==='boolean'?e.protect:w.protect===true};}
  D.sceneWater=waterEffective;
  D.sceneElectrical=function(c,impact,info){if(!c||!D.raceTraits(c).repairNotHealing||impact!=='electricity')return {bonus:0,manual:false,source:''};info=info||sceneFor(c);var w=waterEffective(c,info),cf=sceneConfig(info.rules),extra=w.protect?0:w.state==='immersed'?cf.immersedElectric:w.state==='wet'?cf.wetElectric:0;return {bonus:(cf.electricBase===null?0:cf.electricBase)+extra,manual:cf.electricBase===null,source:'Электричество · '+WATER_STATE[w.state]+(w.protect?' · водозащита':'')+(cf.electricBase===null?' · базовая слабость вручную':' · базовая '+D.sgn(cf.electricBase))+(extra?' · вода '+D.sgn(extra):'')};};
  function waterSyncClock(c,clock,info){if(!c||!D.raceTraits(c).repairNotHealing||!clockValid(clock))return 0;info=info||sceneFor(c);var s=waterState(c),e=waterEffective(c,info),active=e.state==='immersed'&&!e.protect,combat=!!(c.combat&&c.combat.active||D.sceneBattleStatus&&D.sceneBattleStatus(c)),config=sceneConfig(info.rules),before=s.pending;if(s.clockId===clock.id&&nonnegative(s.lastMinute)&&s.lastMinute>clock.elapsed)return 0;if(s.clockId!==clock.id||!nonnegative(s.lastMinute)||s.inWater!==active||s.inCombat!==!!combat){s.clockId=clock.id;s.lastMinute=clock.elapsed;s.minuteRemainder=0;}else if(active&&!combat){var elapsed=clock.elapsed-s.lastMinute+(s.minuteRemainder||0),n=Math.floor(elapsed/config.waterMinutes);s.pending=Math.min(Number.MAX_SAFE_INTEGER,s.pending+n);s.minuteRemainder=elapsed%config.waterMinutes;}s.lastMinute=clock.elapsed;s.inWater=active;s.inCombat=!!combat;return s.pending-before;}
  function waterRound(c,epoch,round,info,baseline){if(!c||!D.raceTraits(c).repairNotHealing||!validId(epoch)||!positive(round))return 0;var s=waterState(c),e=waterEffective(c,info||sceneFor(c)),active=e.state==='immersed'&&!e.protect,cf=sceneConfig((info||sceneFor(c)).rules),before=s.pending;
    if(s.epoch!==epoch||!positive(s.lastRound)||s.roundActive!==active){s.epoch=epoch;s.lastRound=round;s.roundRemainder=0;if(active&&!baseline&&(s.checkedEpoch!==epoch||s.checkedRound!==round)){s.roundRemainder=1;if(cf.waterRounds===1){s.pending=Math.min(Number.MAX_SAFE_INTEGER,s.pending+1);s.roundRemainder=0;}s.checkedEpoch=epoch;s.checkedRound=round;}}
    else if(round>s.lastRound&&active){var elapsed=round-s.lastRound+(s.roundRemainder||0);s.pending=Math.min(Number.MAX_SAFE_INTEGER,s.pending+Math.floor(elapsed/cf.waterRounds));s.roundRemainder=elapsed%cf.waterRounds;s.checkedEpoch=epoch;s.checkedRound=round;}if(round>s.lastRound)s.lastRound=round;s.roundActive=active;return s.pending-before;}
  function waterSet(c,state,protect){if(!c||!D.raceTraits(c).repairNotHealing||!Object.hasOwn(WATER_STATE,state)||typeof protect!=='boolean')return false;var s=waterState(c),w=clockForHero(c);waterSyncClock(c,w);s.state=state;s.protect=protect;waterSyncClock(c,w);var rc=D.sceneRoundContext&&D.sceneRoundContext(c),active=!!(c.combat&&c.combat.active);if(rc&&rc.active)waterRound(c,rc.epoch,rc.round,null,false);else if(active&&!c.netCombatSync){var epoch=s.localEpoch||'local:'+c.id;s.localEpoch=epoch;waterRound(c,epoch,c.combat.round||1,null,false);}return true;}
  function waterResolve(c,id,count,failed){if(!c||!D.raceTraits(c).repairNotHealing||!validId(id)||!positive(count)||!nonnegative(failed)||failed>count)return false;var s=waterState(c);if(s.receipts.includes(id)||count>s.pending)return false;s.pending-=count;s.receipts.push(id);c.res.fa=Math.min(3,c.res.fa+failed);if(c.res.fa>=3&&!c.states.includes('dying'))c.states.push('dying');restLog(c,clockForHero(c),'Погружение: '+count+' физических проверок Выносливости; провалов '+failed,id);return true;}
  D.sceneWaterSync=waterSyncClock;D.sceneWaterRound=waterRound;D.sceneWaterSet=waterSet;D.sceneWaterResolve=waterResolve;
  D.sceneTest={config:sceneConfig,light:sceneLight,range:sceneRange,host:sceneHost,exception:sceneException,waterSet:waterSet,waterClock:waterSyncClock,waterRound:waterRound,waterResolve:waterResolve};
  function sceneText(info){var s=info&&info.scene,e=info&&info.exception;if(!sceneValid(s))return 'Сцена не задана';return (s.name||'Место')+' · '+SCENE_LIGHT[String(s.light)]+(s.weather?' · '+s.weather:'')+(s.surface?' · '+s.surface:'')+(e&&e.light!==''&&e.light!=null?' · лично: '+SCENE_LIGHT[String(e.light)]:'')+(e&&e.note?' · '+e.note:'');}
  D.sceneText=sceneText;
  function sceneFields(s,prefix){s=sceneValid(s)?s:{name:'',light:0,weather:'',surface:''};return '<div class="fg"><label class="fld">Место<input id="'+prefix+'name" maxlength="100" value="'+esc(s.name)+'"></label><label class="fld">Освещение'+options(Object.entries(SCENE_LIGHT),prefix+'light',String(s.light))+'</label><label class="fld">Погода<input id="'+prefix+'weather" maxlength="120" value="'+esc(s.weather)+'"></label><label class="fld">Поверхность<input id="'+prefix+'surface" maxlength="120" value="'+esc(s.surface)+'"></label></div><p class="sub">Погода/поверхность описательно. Дождь сам по себе не наносит рану и не объявляет всех погружёнными.</p>';}
  function readScene(prefix){return {name:val(prefix+'name'),light:Number(val(prefix+'light')),weather:val(prefix+'weather'),surface:val(prefix+'surface')};}
  function sceneRulesFields(cf,prefix){return '<div class="fg"><label class="fld">Расовое ночное зрение'+options([['distance','Домашние дистанции'],['deluxe','Deluxe без границ дистанции'] ],prefix+'nightMode',cf.nightMode)+'</label><label class="fld">Без штрафа, клеток'+inp(prefix+'nightNear',cf.nightNear,0)+'</label><label class="fld">Половина до, клеток'+inp(prefix+'nightFar',cf.nightFar,0)+'</label><label class="fld">Базовая электрическая слабость автоматона (пусто — вручную)<input type="number" min="0" max="100" id="'+prefix+'electricBase" value="'+(cf.electricBase===null?'':cf.electricBase)+'"></label><label class="fld">Мокрый, доп. урон'+inp(prefix+'wetElectric',cf.wetElectric,0)+'</label><label class="fld">Погружённый, доп. урон'+inp(prefix+'immersedElectric',cf.immersedElectric,0)+'</label><label class="fld">Проверка вне боя, мин'+inp(prefix+'waterMinutes',cf.waterMinutes,1)+'</label><label class="fld">Проверка в бою, раундов'+inp(prefix+'waterRounds',cf.waterRounds,1)+'</label><label class="fld">Фиксированный аспект для новых сил'+options([['','Выбор для каждой']].concat(arr(D.ASPECTS).map(function(a){return [a.n,a.n];})),prefix+'fixedAspect',cf.fixedAspect)+'</label></div><p class="sub">1 клетка = 1 метр; каталог дальностей не пересчитывается. Магическое Ночное зрение отдельно. Базовая слабость без числа — ручная, защита от воды её не отменяет.</p>';}
  function readSceneRules(prefix){var x={nightMode:val(prefix+'nightMode'),electricBase:val(prefix+'electricBase')===''?null:Number(val(prefix+'electricBase')),fixedAspect:val(prefix+'fixedAspect')};['nightNear','nightFar','wetElectric','immersedElectric','waterMinutes','waterRounds'].forEach(function(k){x[k]=Number(val(prefix+k));});return x;}
  // Profile identity is optional (only what a player already shares with the master).
  // Unknown race remains unknown; advanced fields are always reachable and keep current values.
  function sceneWaterExpanded215(a,e){
    return !!(a.mechanical||e.water||typeof e.protect==='boolean');
  }
  function sceneExceptionsHtml(r){
    var p=party(r),actors=arr(r.players).filter(function(m){return m.heroId&&!m.kicked;}).map(function(m){
      var identity=m.heroRights&&m.heroRights.profile&&m.heroProfile&&arr(m.heroProfile.identity)||[];
      return {did:m.did,hero:m.heroId,name:actorName(r,m.did),mechanical:!!(D.RC&&D.RC.automaton&&identity.includes(D.RC.automaton.n))};
    }).concat(clockLocals(r).map(function(c){return {did:'npc:'+c.id,hero:c.id,name:c.name,mechanical:D.raceTraits(c).repairNotHealing};}));
    return '<details class="scene-exceptions215"><summary>Индивидуальные исключения · '+actors.length+'</summary><div class="scene-exception-grid215">'+actors.map(function(a){
      var k='scx-'+a.did,e=sceneException(p,a.did,a.hero)||{light:'',water:'',protect:null,note:''},special=sceneWaterExpanded215(a,e);
      return '<div class="party-panel scene-exception215"><h4>'+esc(a.name)+(a.mechanical?' <span class="b">Автоматон</span>':'')+'</h4><div class="scene-exception-fields215"><label class="fld">Освещение'+options([['','Как сцена']].concat(Object.entries(SCENE_LIGHT)),k+'-light',String(e.light))+'</label><label class="fld">Примечание<input id="'+esc(k)+'-note" value="'+esc(e.note)+'" maxlength="120"></label></div><details class="scene-water215"'+(special?' open':'')+'><summary>Особые условия · вода</summary><div class="scene-exception-fields215"><label class="fld">Состояние'+options([['','Без указания']].concat(Object.entries(WATER_STATE)),k+'-water',e.water)+'</label><label class="fld">Водозащита'+options([['','Личный выбор'],['yes','Действует'],['no','Не действует']],k+'-protect',e.protect===null?'':e.protect?'yes':'no')+'</label></div></details><div class="scene-exception-save215">'+btn('sceneExceptionSave','Сохранить',a.hero,'data-did="'+esc(a.did)+'" data-room="'+esc(r.id)+'"')+'</div></div>';
    }).join('')+'</div><p class="sub">Исключение получают только его участник и мастер.</p></details>';
  }
  function sceneMasterHtml(r){var p=party(r);return '<div class="party-panel"><h3>Сцена</h3><p>Место боя: '+esc(battlePlace243(r))+'</p>'+options(locations(p).map(z=>[z.id,z.id==='field'?'В пути':z.name]),'battle-place243','field')+btn('battlePlaceSave243','Уточнить место боя',r.id)+'<p class="sub">'+esc(sceneText({scene:scenePublic(p)}))+'</p>'+sceneFields(p.scene,'scene-host-')+btn('sceneMasterSave','Сохранить сцену',r.id)+sceneExceptionsHtml(r)+'</div>';}
  A.battlePlaceSave243=function(id){var r=hostRoom(id);if(!r||!canHost())return;var ret=hostCommand(r,MASTER,{type:'battlePlaceSelect243',id:uid(),expected:party(r).rev,site:val('battle-place243')});if(ret?.ok)A.sceneMasterOpen(id,{dataset:{back:'1'}});};
  A.sceneMasterOpen=function(id,el){var r=hostRoom(id);if(!r||!canHost())return;D.partyHostModal(D.mh('Сцена · '+r.name,sceneMasterHtml(r),btn('netnoticereturn','Назад','')),!!(el&&el.dataset.back));};
  A.sceneMasterSave=function(id){var r=hostRoom(id),s=readScene('scene-host-');if(!r||!canHost())return;var q=hostCommand(r,MASTER,Object.assign({id:uid(),type:'sceneSet',expected:party(r).rev},s));say(q&&q.ok?'Сцена сохранена':q&&q.why||'Ошибка','i');if(q&&q.ok)A.sceneMasterOpen(id,{dataset:{back:'1'}});};
  A.sceneExceptionSave=function(id,el){var r=hostRoom(el.dataset.room),did=el.dataset.did,k='scx-'+did,p=val(k+'-protect'),l=val(k+'-light');if(!r||!canHost())return;var q=hostCommand(r,MASTER,{id:uid(),type:'sceneException',expected:party(r).rev,did:did,hero:id,light:l===''?'':Number(l),water:val(k+'-water'),protect:p===''?null:p==='yes',note:val(k+'-note')});say(q&&q.ok?'Личное исключение сохранено':q&&q.why||'Ошибка','i');if(q&&q.ok)A.sceneMasterOpen(r.id,{dataset:{back:'1'}});};
  A.sceneRulesHost=function(id){var r=hostRoom(id);if(!r||!canHost())return;var q=hostCommand(r,MASTER,Object.assign({id:uid(),type:'sceneRules',expected:party(r).rev},readSceneRules('scene-gm-')));say(q&&q.ok?'Правила сцены сохранены':q&&q.why||'Ошибка','i');if(q&&q.ok)A.netcampaignrules(id);};
  var oldSceneRules=D.views.rules;D.views.rules=function(){return oldSceneRules.apply(this,arguments)+'<div class="party-panel"><h3>Сцена · локальные правила</h3>'+sceneRulesFields(sceneConfig(D.S.rules),'scene-local-rules-')+btn('sceneRulesLocal','Сохранить правила сцены','')+'</div>';};
  A.sceneRulesLocal=function(){var v=readSceneRules('scene-local-rules-');if(!sceneRuleInput(v))return say('Проверьте параметры','err');var ok=write(function(){Object.assign(D.S.rules,v,{electricBase:v.electricBase===null?'':String(v.electricBase)});return true;});say(ok?'Правила сохранены':'Не сохранено','i');D.render(true);};
  A.sceneLocalOpen=function(){var c=D.cur();if(c&&!solo(c)||!canHost())return;D.modal(D.mh('Локальная сцена',sceneFields(D.S.tableScene,'scene-local-'),btn('sceneLocalSave','Сохранить','')+btn('mclose','Отмена','')));};
  A.sceneLocalSave=function(){var c=D.cur(),s=Object.assign({rev:(D.S.tableScene&&D.S.tableScene.rev||0)+1},readScene('scene-local-'));if(c&&!solo(c)||!canHost()||!sceneValid(s))return say('Проверьте параметры','err');if(write(function(){D.S.tableScene=s;return true;})){D.mc();D.render(true);}};
  function scenePanel(c){if(!c||!c.locked)return '';var info=sceneFor(c),e=info.exception,w=waterEffective(c,info),local=solo(c),h='<details class="party-panel"><summary>Сцена · '+esc(info.scene?info.scene.name||'Место':'не задана')+'</summary><p class="sub">'+esc(sceneText(info))+'</p>'+(local?btn('sceneLocalOpen','Настроить локальную сцену','')+btn('sceneLocalTarget','Условия · рука 1','hand1')+btn('sceneLocalTarget','Условия · рука 2','hand2'):placeRoom(c)?btn('sceneMasterOpen','Настроить сцену',placeRoom(c).id):'');if(!local&&!placeRoom(c)){var x=campContext(c),b=D.netTargetRows&&D.netTargetRows(c);if(x&&x.r&&Number(x.r.masterBuild)>=214&&(!b||!b.e))h+=btn('sceneJoinOrder','Вступить в порядок хода','', '',!x.ready);else if(b&&b.e&&b.e.waitingNext)h+='<p class="sub">Вы в порядке, ожидаете следующий раунд.</p>';}h+=btn('sceneVisionOpen271','Проверка зрения','');if(D.raceTraits(c).nightVision)h+='<p class="sub">Расовое зрение: '+(info.rules.nightMode==='deluxe'?'Deluxe без границы':info.rules.nightNear+' / '+info.rules.nightFar+' клеток')+'; абсолютный мрак не снимается. Магическое зрение — отдельно.</p>';
    if(D.raceTraits(c).repairNotHealing){var ws=c.sceneState&&c.sceneState.water,pending=ws&&ws.pending||0,b=D.sceneElectrical(c,'electricity',info);h+='<p class="sub">Вода: '+esc(WATER_STATE[w.state])+(w.protect?' · водозащита':'')+' · электричество '+D.sgn(b.bonus)+(b.manual?' + базовая вручную':'')+'</p><div class="fr scene-pills">'+Object.entries(WATER_STATE).map(function(z){return btn('sceneWaterSet',z[1],z[0],'aria-pressed="'+(z[0]===w.state)+'"',!!(e&&e.water));}).join('')+btn('sceneWaterProtect',w.protect?'Водозащита: да':'Водозащита: нет','', '',!!(e&&typeof e.protect==='boolean'))+'</div><p class="sub">Ожидает физических проверок Выносливости: '+pending+'</p>'+btn('sceneWaterChecks','Записать результаты','', '',!pending)+(e&&(e.water||e.protect!==null)?'<p class="sub">Явное исключение мастера имеет приоритет.</p>':'');}return h+'</details>';}
  D.scenePanel=scenePanel;
  A.sceneJoinOrder=function(){var c=D.cur(),x=c&&campContext(c);if(!x||!x.r||x.npc||!x.ready||Number(x.r.masterBuild)<214)return say('Ожидайте актуальный снимок мастера','i');if(queue(x.r,c,{type:'sceneJoinOrder',expected:x.p.rev}))say('Запрос вступления отправлен; карта не выдаётся автоматически','i');};
  A.sceneWaterSet=function(state){var c=D.cur(),info=sceneFor(c),e=info.exception;if(!c||e&&e.water)return;var ok=write(function(){var h=D.get(c.id);return waterSet(h,state,waterState(h).protect);});if(ok){D.render(true);if(D.campaignHeroChanged)D.campaignHeroChanged();}say(ok?'Состояние воды сохранено':'Изменение не сохранено','i');};
  A.sceneWaterProtect=function(){var c=D.cur(),info=sceneFor(c),e=info.exception;if(!c||e&&typeof e.protect==='boolean')return;var w=waterEffective(c,info),ok=write(function(){var h=D.get(c.id);return waterSet(h,waterState(h).state,!w.protect);});if(ok)D.render(true);say(ok?'Водозащита сохранена':'Изменение не сохранено','i');};
  A.sceneWaterChecks=function(){var c=D.cur(),s=c&&c.sceneState&&c.sceneState.water;if(!s||!s.pending)return;D.modal(D.mh('Проверки при погружении','<p>Ожидается '+s.pending+' проверок Выносливости. Введите число проведённых физических проверок и число провалов. За каждый провал +1 усталости, без автоброска.</p><div class="fg"><label class="fld">Проведено'+inp('water-check-count',s.pending,1)+'</label><label class="fld">Провалов'+inp('water-check-failed',0,0)+'</label></div>',btn('sceneWaterCheckOk','Подтвердить','')+btn('mclose','Отмена','')));};
  A.sceneWaterCheckOk=function(){var c=D.cur(),count=Number(val('water-check-count')),failed=Number(val('water-check-failed')),op=uid();if(!c||!positive(count)||!nonnegative(failed)||failed>count)return say('Проверьте число проверок','err');D.conf('Записать физические проверки?','Проведено '+count+', провалов '+failed+'.','Подтвердить',function(){var ok=write(function(){return waterResolve(D.get(c.id),op,count,failed);});if(ok){D.mc();D.render(true);if(D.campaignHeroChanged)D.campaignHeroChanged();}say(ok?'Результаты сохранены':'Количество или состояние изменились','i');});};
  var sceneCombatTab=D.tabs.cmb&&D.tabs.cmb.f;if(sceneCombatTab)D.tabs.cmb.f=function(c,d){return '<p class="sub battle-place243">Место боя: '+esc(D.pcBattlePlace243(c))+'</p>'+scenePanel(c)+sceneCombatTab.apply(this,arguments);};
  var sceneGm=D.views.gm;if(sceneGm)D.views.gm=function(){if(!canHost())return sceneGm.apply(this,arguments);var r=hostRoom(D.net&&D.net.state&&D.net.state.room);if(!r){var rooms=arr(D.S.rooms).filter(function(x){return x.battleVisible;});if(rooms.length===1)r=rooms[0];}var c=D.cur(),info=r&&canHost()?{scene:scenePublic(party(r))}:sceneFor(c);return '<div class="party-panel scene-summary"><b>Место боя: '+esc(r?battlePlace243(r):c?D.pcBattlePlace243(c):'В пути')+' · '+esc(sceneText(info))+'</b>'+ (canHost()?(r?btn('sceneMasterOpen','Сцена',r.id):btn('sceneLocalOpen','Локальная сцена','')):'')+'</div>'+sceneGm.apply(this,arguments);};
  D.sceneIncomingFields=function(c){if(!D.raceTraits(c).repairNotHealing)return '';var kind=c.sceneState&&c.sceneState.incomingType||'unknown',b=D.sceneElectrical(c,kind);return '<label class="mf"><span>Подтверждённое воздействие</span>'+options(Object.entries(D.IMPACT_TYPES),'scene-incoming-type',kind)+'</label>'+(b.source?'<p class="sub">'+esc(b.source)+(c.cmb.dmgFinal?' · итог без повторного добавления':' · '+D.sgn(b.bonus))+'</p>':'');};
  document.addEventListener('change',function(e){if(!e.target||e.target.id!=='scene-incoming-type')return;var c=D.cur(),v=e.target.value;if(!c||D.impactValue('extraImpact',v)!==v)return;write(function(){var h=D.get(c.id);waterState(h);h.sceneState.incomingType=v;return true;});D.render(true);});
  // Individual power choices: the catalogue definition, original trap text and
  // selected effect remain separate. Only attack aspects can declare damage type.
  A.powerAspectOpen=function(id){var c=D.cur(),p=D.heroPower(c,id),row=c&&arr(c.pw).find(function(z){return z.id===id;});if(!c||!p||!row)return;if(c.combat&&c.combat.active||D.netCombatManaged&&D.netCombatManaged(c)){D.modal(D.mh('Аспект · '+p.n,'<p>Запись изученной силы не меняется в бою. '+(D.hs(c,'wizard')?'Волшебник: дополнительное действие и проверка Колдовства по книге; вариант на ходу согласуйте и учитывайте вручную.':'Текущий аспект: '+esc(row.aspect||'не выбран'))+'</p>',btn('mclose','Закрыть','')));return;}var cf=sceneFor(c).rules,asp=cf.fixedAspect||row.aspect||'',fx=D.aspectOf(asp),chosen=row.aspect===asp?row.aspectEffect||'':'';D.ui.learnedAspect={hero:c.id,id:id,original:JSON.stringify(row)};D.modal(D.mh('Аспект · '+p.n,'<p class="sub">Выбор на записи героя, не в каталоге. '+(cf.fixedAspect?'Правило стола: фиксированный аспект '+esc(cf.fixedAspect)+'.':'Повествовательный вариант без дополнительного эффекта допустим.')+'</p><label class="fld">Аспект'+options(cf.fixedAspect?[[cf.fixedAspect,cf.fixedAspect]]:[['','Без аспекта']].concat(arr(D.ASPECTS).map(function(a){return [a.n,a.n];})),'learned-aspect',asp)+'</label><div id="learned-aspect-effect">'+aspectEffectHtml(fx,chosen)+'</div><p class="sub">Выбирается не более одного согласованного эффекта. Огненная Бронебойность: ББ 2 и +1 ОС автоматически; прочие — вручную. Изменение аспекта во время применения «Волшебником» — вручную по условиям Deluxe.</p>',btn('powerAspectSave','Сохранить','')+btn('mclose','Позже','')));};
  function aspectEffectHtml(fx,selected){return '<p class="sub">'+esc(fx&&fx.d||'')+'</p><label class="fld">Дополнительный эффект'+options([['','Нет (повествовательный)']].concat(arr(fx&&fx.fx).filter(function(z){var m=D.ui.learnedAspect;return !m||D.aspectEffectCompatible(D.pwr(m.id),fx.n,z[0]);}).map(function(z){return [z[0],z[0]];})),'learned-effect',selected||'')+'</label><label class="tg"><input type="checkbox" id="learned-effect-confirm"'+(selected?' checked':'')+'> Дополнительный эффект согласован с мастером</label><p class="sub" id="learned-effect-detail">'+esc(arr(fx&&fx.fx).find(function(z){return z[0]===selected;})?.[1]||'')+'</p>';}
  document.addEventListener('change',function(e){if(!e.target)return;if(e.target.id==='learned-aspect'){var box=document.getElementById('learned-aspect-effect');if(box)box.innerHTML=aspectEffectHtml(D.aspectOf(e.target.value),'');}else if(e.target.id==='learned-effect'){var box=document.getElementById('learned-effect-detail'),fx=D.aspectOf(val('learned-aspect'));if(box)box.textContent=arr(fx&&fx.fx).find(function(z){return z[0]===e.target.value;})?.[1]||'';var cb=document.getElementById('learned-effect-confirm');if(cb)cb.checked=false;}});
  A.powerAspectSave=function(){var z=D.ui.learnedAspect,c=D.cur(),asp=val('learned-aspect'),fx=val('learned-effect');if(!z||!c||z.hero!==c.id||!D.aspectEffectCompatible(D.pwr(z.id),asp,fx)||fx&&!D.chk('learned-effect-confirm')||sceneFor(c).rules.fixedAspect&&sceneFor(c).rules.fixedAspect!==asp)return say('Недопустимый аспект','err');var ok=write(function(){var c=D.get(z.hero),p=c&&arr(c.pw).find(function(p){return p.id===z.id;});if(!p||JSON.stringify(p)!==z.original)return false;if(asp)p.aspect=asp;else delete p.aspect;if(fx)p.aspectEffect=fx;else delete p.aspectEffect;return true;});if(ok){D.ui.learnedAspect=null;D.mc();D.render(true);}say(ok?'Аспект сохранён в записи героя':'Запись изменилась','i');};
  var oldLearn=A.pw;if(oldLearn)A.pw=function(id){var c=D.cur(),before=c&&c.pw.some(function(p){return p.id===id;});var out=oldLearn.apply(this,arguments);c=D.cur();if(!before&&c&&c.pw.some(function(p){return p.id===id;})){var cf=sceneFor(c).rules;if(cf.fixedAspect)write(function(){D.get(c.id).pw.find(function(p){return p.id===id;}).aspect=cf.fixedAspect;return true;});A.powerAspectOpen(id);}return out;};
  var oldAdvance=A.advapply;if(oldAdvance)A.advapply=function(){var c=D.cur(),before=c?new Set(c.pw.map(function(p){return p.id;})):new Set(),out=oldAdvance.apply(this,arguments);c=D.cur();var p=c&&c.pw.find(function(p){return !before.has(p.id);});if(p){var cf=sceneFor(c).rules;if(cf.fixedAspect)write(function(){D.get(c.id).pw.find(function(z){return z.id===p.id;}).aspect=cf.fixedAspect;return true;});A.powerAspectOpen(p.id);}return out;};
  function scenePills(prefix,kind,values,selected){return '<div class="scene-pills scene-'+kind+'261"><span class="sub">'+({range:'Дистанция',cover:'Укрытие',light:'Свет',size:'Размер'})[kind]+'</span>'+values.map(function(z){return '<label class="scene-pill"><input type="radio" name="'+prefix+'-'+kind+'" value="'+esc(String(z[0]))+'"'+(String(z[0])===String(selected)?' checked':'')+'><span>'+esc(z[1])+'</span></label>';}).join('')+'</div>';}
  function sceneSelect261(prefix,kind,label,values,selected){return '<label class="fld scene-select261">'+esc(label)+'<select name="'+prefix+'-'+kind+'">'+values.map(function(z){return '<option value="'+esc(String(z[0]))+'"'+(String(z[0])===String(selected)?' selected':'')+'>'+esc(z[1])+'</option>';}).join('')+'</select></label>';}
  D.sceneConditionFields=function(prefix,z,hidden,known,melee,field){z=conditionValid(z)?z:defaultCondition();return '<div class="scene-target-controls">'+(melee?'<input type="hidden" id="'+prefix+'-distance" value=""><input type="hidden" name="'+prefix+'-range" value="0">':'<label class="fld">Дистанция, м / клетки<input type="number" min="0" max="100000" step="1" id="'+prefix+'-distance" value="'+esc(String(z.distance))+'" placeholder="Неизвестна"></label>'+sceneSelect261(prefix,'range','Диапазон',[['auto','Авто / счётчик'],[0,'Ближняя'],[-2,'Средняя'],[-4,'Дальняя']],z.range))+scenePills(prefix,'cover',[[0,'Нет'],[-1,'−1'],[-2,'−2'],[-4,'−4'],[-6,'−6']],z.cover)+'<input type="hidden" name="'+prefix+'-light" value="auto"><input type="hidden" id="'+prefix+'-mode272" value="1">'+D.lightFields272(prefix,D.lightAreasFor272(D.cur()),z.areas272||[])+(field?'<label class="tg"><input type="checkbox" id="'+prefix+'-field272"'+(z.fieldContact272?' checked':'')+'> Контакт с Разрушительным полем при попадании</label>':'')+(hidden?'<p class="sub scene-size-note261">Размер скрыт — определяет мастер.</p><input type="hidden" name="'+prefix+'-size" value="auto">':Number.isFinite(known)?'<p class="sub scene-size-note261">Категория цели: '+D.sgn(known)+'; поправка относительно атакующего (решает мастер)</p><input type="hidden" name="'+prefix+'-size" value="auto">':scenePills(prefix,'size',[['auto','Авто / счётчик'],[-6,'−6'],[-4,'−4'],[-2,'−2'],[0,'0'],[2,'+2'],[4,'+4'],[6,'+6']].concat(Math.abs(z.size)===8?[[z.size,D.sgn(z.size)+' (старое)']]:[]),z.size))+'</div>';};
  D.sceneReadCondition=function(prefix){var dist=val(prefix+'-distance');function choice(k){var el=document.querySelector('input[name="'+prefix+'-'+k+'"]:checked')||document.querySelector('select[name="'+prefix+'-'+k+'"]')||document.querySelector('input[type="hidden"][name="'+prefix+'-'+k+'"]');return el&&el.value==='auto'?'auto':el?Number(el.value):null;}var z={distance:dist===''?'':Number(dist),range:choice('range'),cover:choice('cover'),light:choice('light'),size:choice('size')};const f=document.getElementById(prefix+'-field272');if(f)z.fieldContact272=!!f.checked;if(document.getElementById(prefix+'-mode272'))z.areas272=Array.from(document.querySelectorAll('input[name="'+prefix+'-area272"]:checked')).map(x=>x.value);return conditionValid(z)?z:null;};
  D.sceneConditionHint=function(m){return m?(m.areaInvalid272?'Пересечение или истечение области: уточните у ведущего · ':'')+'Укрытие '+D.sgn(m.mods.cover)+' · свет '+D.sgn(m.mods.light)+' ('+m.light.source+'; '+m.lightSource+') · дистанция '+D.sgn(m.mods.range)+' ('+m.rangeSource+')'+(m.outOfRange?' · вне дальности: выберите ручное исключение':''):'';};
  D.sceneLocalAttack=function(c,arm,w){if(!solo(c)||!c.sceneState||!obj(c.sceneState.localTargets))return null;var slot=arm===c.cmb.arm2?'hand2':'hand1',z=c.sceneState.localTargets[slot];if(!conditionValid(z))return null;if(Number(window.SW_BUILD)>=272&&!Array.isArray(z.areas272))z={...z,areas272:[]};if(Array.isArray(z.areas272)){const valid=new Set(D.lightAreasFor272(c).map(x=>x.id));z={...z,areas272:z.areas272.filter(id=>valid.has(id))};}return D.sceneAttackMods(c,arm,w,null,z,sceneFor(c));};
  A.sceneLocalTarget=function(slot){var c=D.cur();if(!c||!solo(c)||!['hand1','hand2'].includes(slot))return;var arm=slot==='hand2'?c.cmb.arm2:c.cmb.arm1,z=c.sceneState&&c.sceneState.localTargets&&c.sceneState.localTargets[slot]||defaultCondition(arm);D.modal(D.mh('Условия отдельной атаки · '+(slot==='hand1'?'основная рука':'неосновная рука'),D.sceneConditionFields('scene-local-target',z,false,null)+'<p class="sub">Заменяет только эти четыре поправки выбранной руки, без двойного счёта. Остальные счётчики работают отдельно.</p>',btn('sceneLocalTargetSave','Сохранить',slot)+btn('sceneLocalTargetClear','Сбросить',slot)+btn('mclose','Отмена','')));};
  A.sceneLocalTargetSave=function(slot){var c=D.cur(),z=D.sceneReadCondition('scene-local-target');if(!c||!solo(c)||!z||!['hand1','hand2'].includes(slot)||z.areas272&&D.lightSelection272(D.lightAreasFor272(c),z.areas272,0).invalid)return say('Проверьте условия','err');if(write(function(){var h=D.get(c.id);if(!obj(h.sceneState))h.sceneState={};if(!obj(h.sceneState.localTargets))h.sceneState.localTargets={};h.sceneState.localTargets[slot]=z;return true;})){D.mc();D.render(true);}};
  A.sceneLocalTargetClear=function(slot){var c=D.cur();if(!c||!solo(c)||!['hand1','hand2'].includes(slot))return;if(write(function(){var h=D.get(c.id);if(h.sceneState&&h.sceneState.localTargets)delete h.sceneState.localTargets[slot];return true;})){D.mc();D.render(true);}};
  D.sceneCombatEnded=function(c){if(c&&D.raceTraits(c).repairNotHealing){var s=waterState(c),w=clockForHero(c);if(clockValid(w)){s.inCombat=false;s.lastMinute=w.elapsed;s.clockId=w.id;s.minuteRemainder=0;}}};
  D.sceneNetworkRound=function(c,epoch,round,baseline){if(!c||!D.raceTraits(c).repairNotHealing)return 0;waterSyncClock(c,clockForHero(c));return waterRound(c,epoch,round,null,baseline);};
  D.sceneLocalRound=function(c,start){if(!c||!D.raceTraits(c).repairNotHealing||c.netCombatSync)return;var rc=D.sceneRoundContext&&D.sceneRoundContext(c);if(rc){if(rc.active)D.sceneNetworkRound(c,rc.epoch,rc.round,false);return;}var s=waterState(c);if(start||!validId(s.localEpoch))s.localEpoch='local-'+uid();var w=clockForHero(c);waterSyncClock(c,w);var n=waterRound(c,s.localEpoch,c.combat.round||1,null,false);if(n&&D.cur()===c)say('Погружение: '+n+' новых физических проверок','i');};
  D.clockTest={panel:clockPanel,draftMinutes:clockDraftMinutes,draftPreview:clockDraftPreview,newClock:newClock,valid:clockValid,absoluteDate:absoluteDate,date:clockDate,parseLong:longSpec,forecast:clockForecast,apply:clockApplyHero,report:clockReport,saveReport:saveClockReport,forHero:clockForHero};
  D.placeModel={locations:locations,siteExists:siteExists,present:present,storeAccess:storeAccess,local:localPlace,solo:solo,siteLabel:siteLabel,localPanel:localSitePanel};
  D.partyTest.board=board;D.partyTest.storageAccess215=partyStoreAccess215;D.partyTest.storageDescription215=partyDescription215;D.partyTest.storageSearch215=partySearchMatch215;D.partyTest.storageFocus215=setStorageFocus215;
  function refreshHost(r,force){if(window.SW_CLOUD_RUNTIME){D.render(true);return;}var el=document.getElementById('party-host-board');if(el&&D.ui.partyHostId===r.id){if(!force&&document.activeElement&&el.contains&&el.contains(document.activeElement)&&['INPUT','SELECT'].indexOf(document.activeElement.tagName)>=0)return;el.innerHTML=board(view(r,MASTER,[],D.ui.partyHostOffset||0),null,r,true);}}
  function current(){var gc=hostRoom(D.ui.partyGarageRoom);if(gc&&document.getElementById('party-master-garage')&&canHost())return {r:gc,host:true,garage:true,c:null,v:view(gc,MASTER,[],0)};var h=hostRoom(D.ui.partyHostId),el=document.getElementById('party-host-board');if(h&&el&&canHost())return {r:h,host:true,c:null,v:window.SW_CLOUD_RUNTIME?api().confirmedHostView():view(h,MASTER,[],D.ui.partyHostOffset||0)};
    var c=D.cur(),n=npcRoom(c),r=n||heroRoom(c),l=!n&&r&&local(r,false);return r?{r:r,c:c,host:false,npc:!!n,v:n?view(n,MASTER,[],D.ui.partyNpcOffset||0):l&&l.view}:null;}
  function execute(ctx,cmd){if(!ctx)return false;if(window.SW_CLOUD_RUNTIME&&ctx.host)return !!api()?.prepareMasterCommand?.(ctx.r,cmd);if(ctx.npc&&cmd.type==='purchaseStore'){var why='Не удалось создать хранилище',ok=write(function(){var r=hostRoom(ctx.r.id),h=D.get(ctx.c.id),p=r&&ensure(r),it=D.gd(cmd.item);if(!p||npcRoom(h)!==r||!it)return false;var b=makeBundle(cmd.item,1),cost=cmd.free?0:Number(it.p||0);if(cmd.pay==='treasury'){if(p.mode!=='free'&&!manager(p,'npc:'+h.id)||!safeMoney(p.money,-cost)){why='Недостаточно общей казны или полномочий';return false;}p.money-=cost;}else if(!moneyAdd(h,-cost)){why='Недостаточно личных средств';return false;}var st=makeStorage(r,p,b,null,defaultStoreKg(r,p,storageKind(b)),false);if(!st)return false;st.ownership='shared';assignEscort223(p,st,{did:'npc:'+h.id,hero:h.id});reconcileStarter(r,p);p.rev++;log(p,r,'npc:'+h.id,'Добавлено общее хранилище','storage',1,b,null,null,h.name);return true;});say(ok?'Хранилище добавлено':why,ok?'ok':'err');return !!ok;}if(ctx.npc&&(cmd.type==='deposit'||cmd.type==='withdraw')){var rr=npcTransfer(ctx.r,ctx.c,cmd);say(rr.ok?(rr.status==='pending'?'Запрос ожидает решения':cmd.type==='deposit'?'Внесено':'Получено'):rr.why,rr.ok?'ok':'err');repaint();return rr.ok;}if(ctx.host||ctx.npc){if(!canHost())return false;cmd.id=uid();if(ctx.npc&&cmd.type==='move')cmd.npc=ctx.c.id;var ret=hostCommand(ctx.r,MASTER,cmd);say(ret?(ret.ok&&ret.status==='delivery'?'Операция в очереди до подтверждения получателя':ret.ok&&ret.status!=='rejected'?'Изменения сохранены':ret.why):'Не удалось сохранить операцию',ret&&ret.ok&&ret.status!=='rejected'?'ok':'err');if(ret){if(ctx.npc)repaint();else refreshHost(hostRoom(ctx.r.id),true);}return !!(ret&&ret.ok);}return queue(ctx.r,ctx.c,cmd);}
  D.partyRulesHtml=function(r){var p=party(r),s=starter(p);return '<div class="net-campaign-rules"><h4>Сцена и расовые правила</h4>'+sceneRulesFields(sceneConfig(p.sceneRules),'scene-gm-')+btn('sceneRulesHost','Сохранить правила сцены',r.id)+'</div><div class="net-campaign-rules"><h4>Отдых и снабжение</h4>'+restConfigForm(restConfig(p.restRules),'rest-gm-')+btn('restRulesHost','Сохранить правила отдыха',r.id)+'</div><div class="net-campaign-rules"><h4>Общее имущество отряда</h4><p class="sub">Сундук и казна принадлежат кампании. Настройки не изменяют личные вещи героев.</p><div class="fld"><label>Доступ</label>'+options([['free','Свободный доступ'],['steward','Через распорядителя']],'party-mode',p.mode)+'</div><div class="fld"><label>Распорядитель</label>'+options([['','Не назначен (только мастер)']].concat(arr(r.players).map(function(x){return [x.did,actorName(r,x.did)];})),'party-steward',p.steward)+'</div><div class="fld"><label>Базовая вместимость, кг</label><input id="party-cap-kg" type="number" min="0" step="0.01" value="'+esc(String(s.kg))+'"></div><label class="tg"><input type="checkbox" id="party-starter-enabled"'+(s.enabled?' checked':'')+'> Восстанавливать бесплатный сундук без общих хранилищ</label><p class="sub">Расширенная вместимость (пусто — без ограничения)</p><div class="fg">'+SIZES.map(function(sz){return '<label class="fld">'+esc(D.sizeName(sz))+'<input id="party-cap-'+sz+'" type="number" min="0" step="1" value="'+(s.caps[sz]==null?'':s.caps[sz])+'"></label>';}).join('')+'</div><label class="fld">Новые обычные хранилища, базовый лимит кг<input id="party-default-kg" type="number" min="0" step="0.1" value="'+defaultStoreKg(r,p,'carrier')+'"></label><label class="fld">Новые гравиконтейнеры, базовый лимит кг<input id="party-grav-kg" type="number" min="0" step="0.1" value="'+defaultStoreKg(r,p,'grav')+'"></label><div class="net-campaign-actions">'+btn('partySettings','Сохранить настройки имущества',r.id)+'</div></div>';};
  A.partySettings=function(id){if(!canHost())return;var r=hostRoom(id);if(!r)return;var caps={};SIZES.forEach(function(sz){var v=val('party-cap-'+sz);caps[sz]=v===''?null:Number(v);});var ret=hostCommand(r,MASTER,{id:uid(),type:'settings',starterEnabled:!!document.getElementById('party-starter-enabled')?.checked,mode:val('party-mode'),steward:val('party-steward'),kg:val('party-cap-kg')===''?-1:Number(val('party-cap-kg')),containerKg:val('party-default-kg')===''?-1:Number(val('party-default-kg')),gravKg:val('party-grav-kg')===''?-1:Number(val('party-grav-kg')),caps:caps});say(ret&&ret.ok?'Настройки имущества сохранены':ret?ret.why:'Не удалось сохранить','i');if(ret&&ret.ok)A.netcampaignrules(id);};
  A.partyHostOpen=function(id,el){if(!canHost())return;var r=hostRoom(id);if(!r)return;r=reconcileStored(r);var keep=!!(el&&el.dataset.back==='1'&&D.ui.partyHostId===id);D.ui.partyHostId=id;if(!keep)D.ui.partyHostOffset=0;
    var html=D.mh('Имущество · '+r.name,'<div id="party-host-board">'+board(view(r,MASTER,[],D.ui.partyHostOffset),null,r,true)+'</div>',btn('netnoticereturn','Закрыть',''));
    if(D.partyHostModal)D.partyHostModal(html,keep);else D.modal(html);};
  A.partyMode=function(id,el){D.ui.partyOpen=el.dataset.v==='party';D.ui.partyHeroId=id;D.ui.partyHostId='';D.ui.partyNpcOffset=0;D.render(true);if(D.ui.partyOpen)D.partyTick(true);};
  var oldBag=D.tabs.bag.f;
  D.tabs.bag.f=function(c,d){var n=npcRoom(c),r=n||heroRoom(c);if(!r){D.ui.partyShownReady=null;return localSitePanel(c)+oldBag(c,d);}D.ui.partyShownReady=n?null:{hero:c.id,key:key(r),ready:!!localReady(r,c)};var open=D.ui.partyOpen&&D.ui.partyHeroId===c.id,tab='<div class="chs" data-layout-id="inventory-party-tabs"><button class="ch'+(!open?' on':'')+'" data-a="partyMode" data-id="'+esc(c.id)+'" data-v="personal">Личный инвентарь</button><button class="ch'+(open?' on':'')+'" data-a="partyMode" data-id="'+esc(c.id)+'" data-v="party">Общий инвентарь</button></div>';var l=!n&&local(r,false);return tab+(open?board(n?view(n,MASTER,[],D.ui.partyNpcOffset||0):l&&l.view,c,r,false,!!n):oldBag(c,d));};
  A.partyDeposit=function(id,el){var x=current(),kind=el.dataset.kind;if(!x||x.host)return;execute(x,{type:'deposit',kind:kind,qty:qty(kind==='money'?'party-money':'party-ownqty-'+id),item:id,storage:'chest'});};
  A.partyWithdraw=function(id,el){var x=current(),kind=el.dataset.kind;if(!x||x.host)return;execute(x,{type:'withdraw',kind:kind,qty:qty(kind==='money'?'party-money':'party-q-'+id),item:id,storage:el.dataset.storage});};
  A.partyGrant=function(id,el){var x=current(),kind=el.dataset.kind;if(!x)return;execute(x,{type:'grant',kind:kind,to:val('party-target'),qty:qty(kind==='money'?'party-money':'party-q-'+id),item:id,storage:el.dataset.storage});};
  A.partyMasterAdd=function(id,el){var x=current(),kind=el.dataset.kind;if(!x||!x.host)return;var q=qty(kind==='money'?'party-money':'party-addqty-'+id),b=kind==='item'?makeBundle(val('party-add-'+id),q):null;if(kind==='item'&&!b){say('Выберите предмет и допустимое количество','err');return;}execute(x,{type:'add',kind:kind,qty:q,bundle:b,storage:el.dataset.storage});};
  A.partyDecision=function(id,el){var x=current();if(x)execute(x,{type:el.dataset.mode,request:id});};
  A.partyRecover=function(id){var x=current();if(x&&!x.host)recover(x.r,id);};
  A.partyRefresh=function(){var x=current();if(x&&x.host)refreshHost(x.r);else if(x&&x.npc)repaint();else D.partyTick(true);};
  A.partyHistory=function(id,el){var x=current();if(!x)return;var offset=Math.max(0,(x.v&&x.v.logOffset||0)+Number(el.dataset.delta));if(x.host){D.ui.partyHostOffset=offset;refreshHost(x.r,true);}else if(x.npc){D.ui.partyNpcOffset=offset;repaint();}else{var l=local(x.r,true);l.offset=offset;D.partyTick(true);}};
  function boardRefresh(x){if(x.host)refreshHost(hostRoom(x.r.id),true);else repaint();}
  function setStorageFocus215(k,id){var f=D.ui.partyFocus215||(D.ui.partyFocus215={}),m=D.ui.partyStores||(D.ui.partyStores={});if(f[k])m[k+'|'+f[k]]=false;if(id){f[k]=id;m[k+'|'+id]=true;}else delete f[k];}
  A.partyStoreToggle=function(id){var x=current();if(!x||!x.v||!x.v.storages.some(function(st){return st.id===id;}))return;var k=journalKey(x.r,x.c,x.host),f=D.ui.partyFocus215||{};setStorageFocus215(k,f[k]===id?null:id);boardRefresh(x);var page=document.querySelector&&document.querySelector('.party-storage-screen215');if(page&&page.scrollIntoView)page.scrollIntoView({block:'start'});};
  A.partyStoreBack215=function(){var x=current();if(!x)return;setStorageFocus215(journalKey(x.r,x.c,x.host),null);boardRefresh(x);var page=document.querySelector&&document.querySelector('.party-stores-head215');if(page&&page.scrollIntoView)page.scrollIntoView({block:'start'});};
  document.addEventListener('input',function(e){var t=e.target;if(!t.matches||!t.matches('[data-storage-search215]'))return;var box=t.closest('.party-store-card215'),q=t.value;if(t.dataset.searchKey)(D.ui.partyQueries215||(D.ui.partyQueries215={}))[t.dataset.searchKey]=q;if(box)box.querySelectorAll('.party-item').forEach(function(row){var name=row.querySelector('.party-item-name b');row.hidden=!!name&&!partySearchMatch215(q,name.textContent);});});
  A.partyStockMove=function(id,el){var x=current(),st=x&&x.v&&x.v.storages.find(function(s){return s.id===el.dataset.storage;}),e=st&&st.items.find(function(t){return t.id===id;});if(!e)return;var q=qty('party-q-'+id);if(!q||q>e.bundle.root.qty){say('Выберите количество','err');return;}var dest=x.v.storages.filter(function(s){return s.id!==st.id&&!s.returning&&s.kind!=='site';});
    D.ui.partyCompose={ctx:x,cmd:{type:'move',storage:st.id,item:id,qty:q}};
    var body=dest.length<=3?options(dest.map(function(s){return [s.id,s.name];}),'party-move-to',''):'<input type="hidden" id="party-move-to" value=""><div class="party-destinations215" role="group" aria-label="Хранилище назначения">'+dest.map(function(d){var allowed=partyStoreAccess215(x.v,d,x.c,x.host,x.npc)&&(x.host||x.npc||d.kind!=='site');return '<button class="btn bo party-dest215" data-a="partyMoveChoice215" data-id="'+esc(d.id)+'" aria-pressed="false"'+(!allowed?' disabled':'')+'><span class="party-store-icon215">'+partyStoreGlyph215(d)+'</span><span><b>'+esc(d.name)+'</b><small>'+esc(partyStorePlace215(x.v,d))+'</small></span></button>';}).join('')+'</div>';
    var html=D.mh('Переместить '+itemName(e.bundle)+' ×'+q,body,btn('partyStockMoveDo','Переместить','')+btn('partyComposeBack','Отмена',''));
    if(x.host)D.partyHostModal(html,true);else D.modal(html);};
  A.partyMoveChoice215=function(id,el){var z=D.ui.partyCompose,input=document.getElementById('party-move-to');if(!z||!input||!el||el.disabled||!z.ctx.v.storages.some(function(st){return st.id===id&&!st.returning&&st.kind!=='site'&&st.id!==z.cmd.storage;}))return;input.value=id;var list=el.closest('.party-destinations215');if(list)list.querySelectorAll('[data-a="partyMoveChoice215"]').forEach(function(b){b.setAttribute('aria-pressed',String(b===el));});};
  function composeBack(x){D.ui.partyCompose=null;if(window.SW_CLOUD_RUNTIME){D.mc();D.render(true);return;}if(x.garage)A.partyGarageOpen(x.r.id,{dataset:{back:'1'}});else if(x.host)A.partyHostOpen(x.r.id,{dataset:{back:'1'}});else{D.mc();repaint();}}
  A.partyComposeBack=function(){var z=D.ui.partyCompose;if(z)composeBack(z.ctx);};
  A.partyStockMoveDo=function(){var z=D.ui.partyCompose;if(!z)return;z.cmd.to=val('party-move-to');if(!z.cmd.to){say('Выберите хранилище назначения','err');return;}if(execute(z.ctx,z.cmd))composeBack(z.ctx);};
  A.partySetKg=function(id){var x=current(),v=val('party-kg-'+id);if(x&&x.host&&v!=='')execute(x,{type:'setStoreKg',storage:id,kg:Number(v)});};
  A.partyDestroyAsk=function(id){var x=current();if(!x||!x.host)return;var st=x.v.storages.find(function(s){return s.id===id;});if(!st)return;
    var dest=x.v.storages.filter(function(s){return s.id!==id&&!s.returning&&s.kind!=='site'&&(s.kind!=='vehicle'||s.kg>0);});if(fullStore(st)&&!dest.some(fullStore)&&!dest.some(function(s){return s.id==='chest';})&&x.v.starter&&x.v.starter.enabled)dest.push({id:'chest',name:'Восстановленный стартовый сундук'});D.ui.partyCompose={ctx:x,cmd:{type:'destroyStore',storage:id},entries:st.items.map(function(e){return {item:e.id,qty:e.bundle.root.qty};})};
    var html=D.mh('Уничтожение: '+st.name,'<p class="sub">Назначьте судьбу каждого стака. Ничего не удаляется автоматически; операция недоступна при незавершённых переводах.</p>'+st.items.map(function(e){return '<label class="fld">'+esc(itemName(e.bundle))+' ×'+e.bundle.root.qty+options([['','Выберите'],['destroy','Уничтожить']].concat(dest.map(function(s){return [s.id,'Спасти → '+s.name];})),'party-destroy-'+e.id,'')+'</label>';}).join(''),btn('partyDestroyDo','Подтвердить уничтожение','')+btn('partyComposeBack','Отмена',''));
    D.partyHostModal(html,true);};
  A.partyDestroyDo=function(){var z=D.ui.partyCompose;if(!z||!z.ctx.host)return;var plan=z.entries.map(function(e){return Object.assign({},e,{to:val('party-destroy-'+e.item)});});if(plan.some(function(e){return !e.to;})){say('Выберите судьбу каждой записи','err');return;}z.cmd.plan=plan;z.cmd.confirm=true;if(execute(z.ctx,z.cmd))composeBack(z.ctx);};
  A.partyLogToggle=function(){var x=current();if(!x)return;var map=D.ui.partyJournal||(D.ui.partyJournal={}),k=journalKey(x.r,x.c,x.host);map[k]=!map[k];if(x.host)refreshHost(x.r,true);else repaint();};
  // Existing personal inventory destination controls call this one operation.
  D.inventoryCommit=function(fn){var ok=write(function(){var r=fn();if(r===false)return false;if(D.npcSyncCombat)D.npcSyncCombat();if(D.netRoundReconcile)D.netRoundReconcile();if(D.npcSyncCombat)D.npcSyncCombat();return true;},false);if(ok){D.ui.saved=now();if(api()&&api().battleChanged)api().battleChanged();}return ok;};
  function storageOptions(r,c,n,ready,selected){var l=!n&&local(r,false),rows=n?party(r).storages:l&&l.view&&l.view.storages||[{id:'chest',name:'Сундук отряда'}],usable=rows.filter(function(st){return !st.returning&&st.kind!=='site'&&st.accessible!==false&&(!n||storeAccess(party(r),r,st,'npc:'+c.id,c.id))&&(st.kind!=='vehicle'||st.kg>0);});
    var absent=selected&&selected.indexOf('party:')===0&&selected!=='party:new'&&!usable.some(function(st){return 'party:'+st.id===selected;});
    return (absent?'<option value="'+esc(selected)+'" selected disabled>Хранилище недоступно · выберите другое</option>':'')+usable.map(function(st){var value='party:'+st.id;return '<option value="'+esc(value)+'"'+(selected===value?' selected':'')+(ready?'':' disabled')+'>'+esc(st.name)+(ready?'':' · недоступно')+'</option>';}).join('');}
  D.partyShopOption=function(c,selected){var n=npcRoom(c),r=n||heroRoom(c);if(!r||!c.locked||c.quillMode)return '';var ready=n||Number(r.masterBuild)>=192&&localReady(r,c);D.ui.partyShownReady=n?null:{hero:c.id,key:key(r),ready:!!ready};return storageOptions(r,c,n,ready,selected)+(ready&&(n||Number(r.masterBuild)>=193)?'<option value="party:new"'+(selected==='party:new'?' selected':'')+'>Новое общее хранилище</option>':'');};
  D.partyShopDestinations=function(c,id,q,free){
    var n=npcRoom(c),r=n||heroRoom(c);if(!r||!c.locked||c.quillMode)return [];
    var l=!n&&local(r,false),v=n?view(n,MASTER,[],0):l&&l.view,ready=n||Number(r.masterBuild)>=192&&localReady(r,c),bs=purchaseBundles(id,q,free),rows=v?v.storages:[];
    D.ui.partyShownReady=n?null:{hero:c.id,key:key(r),ready:!!ready};
    var out=rows.filter(function(st){return !st.returning&&st.kind!=='site'&&st.accessible!==false&&(!n||storeAccess(party(r),r,st,'npc:'+c.id,c.id))&&(st.kind!=='vehicle'||st.kg>0);}).map(function(st){return {id:'party:'+st.id,n:st.name,uiGroup:st.kind==='vehicle'?'Транспорт':null,capacity:storageSummary(v,st),why:!ready?'Нет актуального соединения':!bs||!cachedFits(r,v,st,bs)?'Не помещается выбранное количество':''};});
    if(!v)out.push({id:'party:unavailable',n:'Общие хранилища',why:'Ожидаем актуальный снимок'});
    var b=q===1&&makeBundle(id,1);
    if(b&&storageKind(b))out.push({id:'party:new',n:'Создать новое общее хранилище',why:!ready||!n&&Number(r.masterBuild)<193?'Недоступно без связи':rows.length>=30?'Слишком много хранилищ':''});
    return out;
  };
  D.partyShopPending=function(c){var r=heroRoom(c),l=r&&local(r,false),rows=l&&l.out.filter(function(o){return o.command.hero===c.id&&['purchase','purchaseStore','purchaseVehicle','restPurchase'].includes(o.command.type);});if(!rows||!rows.length)return '';var pending=rows.filter(function(o){return o.status==='pending';}),refunds=rows.length-pending.length,cost=pending.reduce(function(n,o){return n+(o.cost||0);},0);return '<p class="sub party-shop-pending">'+(pending.length?'Покупки в сундук ожидают решения: '+pending.length+' · зарезервировано '+esc(D.mn(cost)):'')+(refunds?' · Возврат средств: '+refunds+' (см. общий инвентарь)':'')+'</p>';};
  D.partyShopBuy=function(c,id,q,free,storage){if(blockPC243(c))return false;var n=npcRoom(c),r=n||heroRoom(c);if(!r){say('Кампания недоступна','err');return false;}if(storage==='new'){return openStoreCompose({r:r,c:c,npc:!!n,host:false},id,null,free,q);}var cmd={type:'purchase',kind:'item',item:id,qty:q,free:!!free,storage:storage||'chest'};if(n){var ret=npcTransfer(r,c,cmd);say(ret.ok?'Куплено в сундук':ret.why,ret.ok?'ok':'err');return ret.ok;}return queue(r,c,cmd);};
  D.partySplit=function(c,id,q,storage){var x=moveContext(c,id);if(!x)return false;return execute(x,{type:'deposit',kind:'item',qty:q,item:id,storage:storage||'chest',split:true});};
  D.partyMoveOption=function(c,g){
    var n=npcRoom(c),r=n||heroRoom(c),row=r&&D.netGearRows(c).find(function(x){return x.g===g;});
    if(!row)return '';
    var ready=n||localReady(r,c),out=depositWhy(c,row)?'':storageOptions(r,c,n,ready,'');
    var it=D.gd(g.id);if(!n&&Number(r.masterBuild)>=193&&it&&g.qty===1&&!depositWhy(c,row,true)&&(it.c==='carrier'||it.isContainer||g.isContainer))out+='<option value="party:loan"'+(ready?'':' disabled')+'>Передать контейнер в общее пользование</option>';return out;
  };
  function moveContext(c,id){var n=npcRoom(c),r=n||heroRoom(c);return r?{r:r,c:c,npc:!!n,host:false,row:D.netGearRows(c).find(function(x){return x.g.uid===id;})}:null;}
  D.partyLoanButton=function(c,g){var r=heroRoom(c),row=r&&D.netGearRows(c).find(function(x){return x.g===g;}),it=D.gd(g.id);return r&&Number(r.masterBuild)>=193&&row&&it&&g.qty===1&&!depositWhy(c,row,true)&&(it.c==='carrier'||it.isContainer||g.isContainer)?'<button type="button" class="btn bo xs loan-icon" data-a="partyLoanWorn" data-id="'+esc(g.uid)+'" aria-label="В общее пользование" title="В общее пользование"'+(!localReady(r,c)?' disabled':'')+'>⇄</button>':'';};
  A.partyLoanWorn=function(id){var c=D.cur();if(c)D.partyMove(c,id,'loan');};
  D.partyMove=function(c,id,storage){
    storage=storage||'chest';
    var x=moveContext(c,id);if(storage==='loan'&&x&&x.row)return openStoreCompose(x,x.row.g.id,id,false,1);var why=x&&depositWhy(c,x.row);if(!x||why){say(why||'Кампания недоступна','err');repaint();return;}
    var g=x.row.g,it=D.gd(g.id),full=!splitOK(g,it,1,descendants(c,g).length);
    if(g.qty===1){if(execute(x,{type:'deposit',kind:'item',qty:g.qty,item:id,storage:storage})){D.mc();repaint();}else repaint();return;}
    repaint();D.ui.partyMove={hero:c.id,room:x.r.id||key(x.r),item:id,storage:storage};
    D.modal(D.mh('В общее хранилище: '+D.itemOf(c,g).n,'<label class="fld">Количество (до '+g.qty+')'+inp('party-move-qty',g.qty,full?g.qty:1,g.qty)+'</label>'+(full?'<p class="sub">Эта запись переносится только целиком (заряды или содержимое).</p>':''),btn('partyMoveCommit','Переместить',id)+btn('partyMoveCancel','Отмена','')));
  };
  A.partyMoveCommit=function(id){var m=D.ui.partyMove,c=D.cur(),x=c&&moveContext(c,id);
    if(!m||!x||m.hero!==c.id||m.item!==id||m.room!==(x.r.id||key(x.r))){say('Персонаж или кампания изменились','err');return;}
    if(execute(x,{type:'deposit',kind:'item',qty:qty('party-move-qty'),item:id,storage:m.storage})){D.ui.partyMove=null;D.mc();repaint();}
  };
  A.partyMoveCancel=function(){D.ui.partyMove=null;D.mc();repaint();};
  function vehicleContext(c){var n=npcRoom(c),r=n||heroRoom(c),l=!n&&r&&local(r,false);return r?{r:r,c:c,npc:!!n,host:false,v:n?view(n,MASTER,[],0):l&&l.view}:null;}
  D.partyVehicleContext=vehicleContext;
  A.partyVehicleAdd=function(){var x=current();if(!x||!x.host)return;D.ui.partyVehicleCompose=x;D.vehAddModal(true);document.querySelector('#md .mb')?.insertAdjacentHTML('beforeend',ownerChoices243(x.r));};
  D.partyVehicleAcquire=function(c,spec){
    var x=D.ui.partyVehicleCompose||vehicleContext(c);if(!x)return false;
    if(x.host){var cmd=x.personal?{type:'masterGarage',target:x.personal,action:'add',spec:spec}:Object.assign({type:'addVehicle'},spec);if(!x.personal&&spec.pay==='personal')return false;if(!x.personal)cmd.responsible243=readOwner243();if(execute(x,cmd)){D.ui.partyVehicleCompose=null;if(x.garage)A.partyGarageOpen(x.r.id,{dataset:{back:'1'}});else A.partyHostOpen(x.r.id,{dataset:{back:'1'}});}return true;}
    if(x.npc){var why='Транспорт не добавлен',done=write(function(){var r=hostRoom(x.r.id),h=D.get(c.id);if(!r||npcRoom(h)!==r)return false;var p=ensure(r),v=vehicleSpec(spec);if(!v)return false;if(v.pay==='personal'&&!moneyAdd(h,-v.price)){why='Недостаточно личных средств';return false;}var rr=addVehicle(r,p,spec,MASTER,{did:'npc:'+h.id,hero:h.id});if(!rr.ok){why=rr.why;return false;}p.rev++;return true;});say(done?'Транспорт группы добавлен':why,done?'ok':'err');if(done){D.mc();repaint();}return true;}
    if(Number(x.r.masterBuild)<194){say('Мастер должен обновиться до b194','err');return true;}
    spec.type='purchaseVehicle';if(queue(x.r,c,spec)){D.mc();repaint();}return true;
  };
  A.partyVehicleCancel=function(){var x=D.ui.partyVehicleCompose;D.ui.partyVehicleCompose=null;if(x&&x.garage)A.partyGarageOpen(x.r.id,{dataset:{back:'1'}});else if(x&&x.host)A.partyHostOpen(x.r.id,{dataset:{back:'1'}});else D.mc();};
  D.vehicleStats221=function(v,controls){var d=D.veh(v.vid)||{},o=v.ov||{},n=function(k,def){return o[k]??d[k]??def;};return '<div class="rrow vehicle-stats221"><span>Уск/ПС <b>'+esc(n('acc',5))+' / '+esc(n('top',16))+'</b></span><span>Стойкость <b>'+esc(n('tgh',10))+' ('+esc(n('arm',2))+')</b></span><span>Экипаж <b>'+esc(n('crew','1+3'))+'</b></span>'+(controls?'':'<span>Скорость <b>'+(v.speed||0)+'</b></span><span>Ранения <b>'+(v.wounds||0)+'</b></span>')+'</div>';};
  D.vehicleCargoItem221=function(c,g){var b=g.bundle&&validBundle(g.bundle)?g.bundle:null,d=b?rootDef(b):D.gd(g.id)||{},name=cargoName(g),left=b&&b.root.left;return {name:name,icon:D.gearGlyph215?D.gearGlyph215(d):esc(d.icon||'📦'),detail:[D.gst(d,c),fmtNum(cargoWeight(c,g))+' кг',left!=null?'осталось '+left:'',b&&(b.flat.length||arr(b.root.contents).length)?'с содержимым':''].filter(Boolean).join(' · ')};};
  A.personalCargoDetails221=function(id){var c=D.cur(),v=c&&c.vehicles[c.vehActive],g=v&&cargoFind(v,id);if(!g||!D.vehicleCargoAvailable(c,v))return;var b=g.bundle||makeBundle(g.id,g.qty);if(b)D.modal(D.mh(cargoName(g),partyDescription215(b),btn('mclose','Закрыть','')));};
  D.personalVehiclePark221=function(c,v){var x=campContext(c),z=vehicleLocation(c,v);if(!x||!x.ready||!z.ready||z.site&&z.site!==x.site||!z.site&&!campActive218(siteRecord(x.p,x.site)))return '';return btn('campPark',z.site?'Взять с собой':'Оставить в лагере',v.uid||v.id,'data-park="'+(!z.site)+'"');};
  function vehicleCard250(key,label,preview,body,layoutId,selected){
    var html=D.foldBlock('vehicle250:'+key,label,body,false,preview,'party-panel vehicle-card250');
    if(typeof selected==='boolean')html=html.replace(/^<details([^>]*)>/,function(_,attrs){return '<details'+attrs.replace(/ open(?= |$)/,'')+' data-force-open="1"'+(selected?' open':'')+'>';});
    return html.replace('<details ','<details data-layout-id="'+esc(layoutId)+'" ').replace('<summary>','<summary><span class="vehicle-fold-icon250">'+D.ic('vehicle215')+'</span>');
  }
  D.vehicleCard250=vehicleCard250;
  function sharedVehicleHtml(st,host,ready){var v=st.vehicle,d=D.veh(v.vid)||{},o=v.ov||{},n=function(k,def){return o[k]??d[k]??def;};
    return vehicleCard250('shared:'+st.id,v.name+' · группы',fmtNum(st.used.kg)+' / '+st.kg+' кг · '+st.items.length+' записей',(!st.owner&&!st.purchaseOwner223?'<p class="sub">Ответственный не назначен. Мастер назначает явно в имуществе.</p>':'')+D.vehicleStats221(v)+'<p class="sub">Отсек: '+fmtNum(st.used.kg)+' / '+st.kg+' кг · '+st.items.length+' записей</p>'+(v.crits.length?'<p>'+esc(v.crits.join(' · '))+'</p>':'')+(n('wpn','')?'<p class="sub">Вооружение: '+esc(n('wpn',''))+'</p>':'')+(n('d','')?'<p class="sub">'+esc(n('d',''))+'</p>':'')+'<div class="vehicle-actions261">'+(host?btn('partyGarageCargo215','Грузовой отсек',st.id)+btn('partyVehicleEdit','Характеристики',st.id)+btn('wreckSharedDestroy240','Уничтожить → остатки',st.id)+btn('partyDestroyAsk','Разобрать / утилизировать',st.id):btn('partyVehicleCargo','Грузовой отсек',st.id,'',!ready)+btn('partyVehicleShop','Купить в отсек',st.id,'',!ready||st.kg<=0)+campWholeButton221(campContext(D.cur()),st))+'</div>', 'shared-vehicle-'+st.id);
  }
  D.partyVehiclePanel=function(c){var x=vehicleContext(c);if(!x||D.ui.vehTag==='own')return '';var v=x.v,ready=x.npc||localReady(x.r,c);return '<div class="gt">Транспорт группы · '+esc(x.r.name)+'</div>'+(v?v.storages.filter(function(s){var d=s.vehicle&&D.veh(s.vehicle.vid)||{};return s.vehicle&&(D.ui.vehType==='all'||d.type===D.ui.vehType)&&(D.ui.vehTag!=='mil'||d.military);}).map(function(s){return sharedVehicleHtml(s,false,ready&&partyStoreAccess215(v,s,c,false,x.npc));}).join('')||'<p class="sub">Общего транспорта пока нет.</p>':'<p class="sub">Ожидаем сведения о транспорте группы.</p>');};
  A.partyGarageCargo215=function(id){var x=current();if(!x||!x.host||!x.v.storages.some(function(st){return st.id===id&&st.vehicle;}))return;var k=journalKey(x.r,null,true);setStorageFocus215(k,id);A.partyHostOpen(x.r.id);};
  A.partyVehicleCargo=function(id){var c=D.cur(),x=vehicleContext(c);if(!x)return;D.ui.tab='bag';D.ui.partyOpen=true;D.ui.partyHeroId=c.id;setStorageFocus215(journalKey(x.r,c,false),id);D.render(true);D.partyTick(true);};
  A.partyVehicleShop=function(id){var c=D.cur();if(!c)return;D.ui.tab='shop';D.ui.shopTarget={hero:c.id,dest:'party:'+id};D.render(true);};
  A.partyVehicleEdit=function(id){var x=current(),st=x&&x.v&&x.v.storages.find(function(s){return s.id===id;});if(!x||!x.host||!st||!st.vehicle)return;
    D.ui.partyCompose={ctx:x,cmd:{type:'editVehicle',storage:id,expected:st.vehicle.rev}};
    D.partyHostModal(D.vehEditHtml(st.vehicle,'partyVehicleSave','partyComposeBack',true),true);
  };
  A.partyVehicleSave=function(){var z=D.ui.partyCompose;if(!z||!z.ctx.host)return;Object.assign(z.cmd,D.vehEditRead(true));if(execute(z.ctx,z.cmd))composeBack(z.ctx);};
  function partyRequestContext(z){
    if(z.host){var r=hostRoom(z.room),q=r&&party(r).requests.find(function(x){return x.id===z.id&&x.status==='pending';});return r&&q&&canHost()?{r:r,q:q,host:true,c:null}:null;}
    var a=api(),r=a&&a.campaigns().find(function(x){return key(x)===z.room;}),l=r&&local(r,false),c=r&&D.campaignHero(r),v=l&&l.view,q=v&&v.requests.find(function(x){return x.id===z.id&&x.status==='pending';});return r&&c&&q&&!q.masterOnly&&!q.masterPrivate&&v.mode==='steward'&&v.steward===v.me&&localReady(r,c)?{r:r,q:q,c:c,host:false}:null;
  }
  function notifyPartyRequest(r,q,host){var z={host:host,room:host?r.id:key(r),id:q.id};D.requestToastOnce(JSON.stringify(['party',z.room,z.id,host?'master':'steward']),'Новый запрос: '+q.name,function(){openPartyRequest(z);});}
  function openPartyRequest(z){var x=partyRequestContext(z);if(!x){say('Запрос уже рассмотрен или недоступен','i');return;}var q=x.q,v=x.host?view(x.r,MASTER,[],0):local(x.r,false).view;D.ui.partyToastDecision=z;
    var what=q.kind==='vehicle'?(q.masterOnly?'Бесплатное получение транспорта':'Покупка транспорта из казны: '+D.mn(q.vehicle.price)):q.kind==='container'?'Возврат личного контейнера вместе с содержимым':q.kind==='money'?'Выдача из общей казны':'Выдача имущества';
    D.modal(D.mh('Рассмотреть запрос','<p>'+esc(what)+'</p><p><b>'+esc(nameOfMember(v,q.did))+' · '+esc(q.name)+' ×'+q.qty+'</b></p>'+(q.why?'<p class="sub">'+esc(q.why)+'</p>':'')+(q.hidden?'<p class="sub">Скрытая операция: сведения не публикуются другим участникам.</p>':''),btn('mclose','Позже','')+btn('partyToastDecision','Отклонить',q.id,'data-mode="reject"')+btn('partyToastDecision','Подтвердить',q.id,'data-mode="approve"')));
  }
  A.partyToastDecision=function(id,el){var z=D.ui.partyToastDecision,x=z&&z.id===id&&partyRequestContext(z);if(!x){say('Запрос уже рассмотрен или недоступен','i');D.mc();return;}var mode=el.dataset.mode;if(!['approve','reject'].includes(mode))return;
    if(execute(x,{type:mode,request:id})){D.ui.partyToastDecision=null;D.mc();repaint();}
  };
  D.partyRequestScan=function(r){if(!canHost()||!r||!D.requestToastOnce)return;party(r).requests.filter(function(q){return q.status==='pending';}).forEach(function(q){notifyPartyRequest(r,q,true);});};
  function npcTargets(r){return arr(r.npcs).filter(function(n){return n&&n.fighter&&n.heroId;}).map(function(n){return D.get(n.heroId);}).filter(function(c){return c&&c.locked&&!c.quillMode;});}
  function playerTargets(r){return arr(r.players).filter(function(m){return m&&Number(m.build)>=195&&m.heroId&&m.heroRights&&m.heroRights.gear;});}
  function targets(r){
    var out=party(r).storages.filter(function(s){return !s.returning&&(s.kind!=='vehicle'||s.kg>0);}).map(function(s){return [JSON.stringify({kind:'store',id:s.id}),s.name];});
    npcTargets(r).forEach(function(c){out.push([JSON.stringify({kind:'npc',id:c.id}),'NPC · '+c.name]);arr(c.vehicles).forEach(function(v){out.push([JSON.stringify({kind:'npc',id:c.id,vehicle:v.uid||v.id}),c.name+' · '+(v.name||(D.veh(v.vid)||{}).n||'Транспорт')]);});});
    playerTargets(r).forEach(function(m){out.push([JSON.stringify({kind:'player',id:m.did}),'Игрок · '+actorName(r,m.did)]);var g=getGarage(r,m.did);arr(g&&g.rows).forEach(function(v){out.push([JSON.stringify({kind:'player',id:m.did,vehicle:v.id}),actorName(r,m.did)+' · '+v.name]);});});return out;
  }
  function masterShopState(){var z=D.ui.partyMasterShop,r=z&&hostRoom(z.room);return r&&canHost()?{z:z,r:r}:null;}
  D.preparedShopMode283=function(){return !!(D.partyMasterShopRendering&&(D.ui.partyMasterShop?.scenePick283||D.ui.partyMasterShop?.battlePick293));};
  D.partyMasterShopActive=function(){return !!(masterShopState()&&document.getElementById('party-master-shop'));};
  function shopRules(r,fn){D.filterScope('shop-master','shop',{shopEra:'all',shopCat:'all',shopCust:false});D.partyMasterShopRendering=true;try{return D.withHeroRules({campaign:{data:r.rulesData||{rules:D.S.rules}}},fn);}finally{D.partyMasterShopRendering=false;}}
  function masterShopHtml(r,z){if(z.battlePick293)return D.mh('Добыча боя · без покупки','<div id="party-master-shop">'+shopRules(r,function(){return D.shopH({master:true,controls:'<p class="sub">Выбор только в черновик боя.</p>'});})+'</div>',btn('battleLootShopBack293','К добыче',''));if(z.scenePick283)return D.mh('Добыча сцены · без покупки','<div id="party-master-shop">'+shopRules(r,function(){return D.shopH({master:true,controls:'<p class="sub">Выбор только в черновик сцены, без денег и выдачи.</p>'});})+'</div>',btn('preparedShopBack283','К сцене',''));var list=targets(r);if(z.target===null)z.target=list[0]&&list[0][0]||'';else if(!list.some(function(t){return t[0]===z.target;}))z.target='';
    var controls='<p class="sub">Кампания: '+esc(r.name)+' · общая казна '+esc(D.mn(party(r).money))+'</p><label class="fld">Получатель / назначение'+options([['','Выберите']].concat(list),'party-shop-target',z.target)+'</label><label class="fld">Оплата'+options([['treasury','Общая казна'],['personal','Личные средства получателя']],'party-shop-pay',z.pay)+'</label><p class="sub">«Нашёл» — бесплатная выдача. Общие хранилища оплачиваются из казны. Для игрока покупка завершится после сохранения на его устройстве; при отказе деньги из общей казны вернутся.</p>';
    return D.mh('Лавка · '+r.name,'<div id="party-master-shop">'+shopRules(r,function(){return D.shopH({master:true,controls:controls});})+'</div>',btn('netnoticereturn','Закрыть',''));
  }
  A.partyMasterShopOpen=function(id,el){if(!canHost())return;var r=reconcileStored(hostRoom(id));if(!r)return;var keep=!!(el&&el.dataset.back==='1'&&D.ui.partyMasterShop&&D.ui.partyMasterShop.room===id);if(!keep)D.ui.partyMasterShop={room:id,target:null,pay:'treasury'};D.partyHostModal(masterShopHtml(r,D.ui.partyMasterShop),keep);};
  function masterShopRefresh(){var x=masterShopState(),box=document.getElementById('party-master-shop');if(!x||!box)return;var y=box.parentNode&&box.parentNode.scrollTop;D.partyHostModal(masterShopHtml(x.r,x.z),true);box=document.getElementById('party-master-shop');if(box&&box.parentNode)box.parentNode.scrollTop=y||0;}
  A.partyMasterShopBack=function(){var x=masterShopState();if(x?.z.scenePick283||x?.z.battlePick293){masterShopRefresh();return;}if(x)A.partyMasterShopOpen(x.r.id,{dataset:{back:'1'}});};
  D.partyMasterShopRows=function(){var x=masterShopState();return x?shopRules(x.r,function(){return D.shopRowsLive(null);}):'';};
  document.addEventListener('change',function(e){if(!D.partyMasterShopActive()||!e.target)return;var z=D.ui.partyMasterShop;if(e.target.id==='party-shop-target')z.target=e.target.value;if(e.target.id==='party-shop-pay')z.pay=e.target.value;},true);
  ['shopera','shopcat','shopcust'].forEach(function(k){var old=A[k];A[k]=function(id,el){if(!D.partyMasterShopActive()){D.filterScope('shop-player','shop',{shopEra:'all',shopCat:'all',shopCust:false});return old&&old.apply(this,arguments);}D.filterScope('shop-master','shop',{shopEra:'all',shopCat:'all',shopCust:false});if(k==='shopera')D.ui.shopEra=el.dataset.v;else if(k==='shopcat')D.ui.shopCat=el.dataset.v;else D.ui.shopCust=!D.ui.shopCust;masterShopRefresh();};});
  function openMasterGear(id){var x=masterShopState();if(!x||!D.partyMasterShopActive())return false;D.ui.masterGearEdit={room:x.r.id,base:id||''};D.ui.draft=null;D.ui.pendingIcon=null;D.ui.pendingImg=null;D.ui.instanceEdit=null;D.withHeroRules({campaign:{data:x.r.rulesData||{rules:D.S.rules}}},function(){D.customForm('gear',id||'',false);});return true;}
  A.masterGearImport=function(){var x=masterShopState();if(!x||!D.partyMasterShopActive())return;D.ui.masterGearEdit={room:x.r.id,base:'',importing:true};D.modal(D.mh('Импорт определения предмета','<p>Вставьте код из лавки. Это отдельная запись каталога, не выдача экземпляра.</p><textarea id="master-gear-code"></textarea>',btn('masterGearImportOk','Открыть редактор','')+btn('mclose','Отмена','')));};
  A.masterGearImportOk=function(){var ctx=D.ui.masterGearEdit,x=masterShopState(),draft=D.catalogueImportDraft&&D.catalogueImportDraft(val('master-gear-code'));if(!ctx||!ctx.importing||!x||!draft)return say('Код определения не читается или содержит индивидуальный экземпляр','err');ctx.draft=draft;ctx.importing=false;D.ui.draft=cp(draft);D.ui.pendingIcon=null;D.ui.pendingImg=null;D.customForm('gear','',false);};
  var masterForm=D.customForm;D.customForm=function(kind,id,addInv){var ctx=D.ui.masterGearEdit;if(ctx&&kind==='gear'){var x=masterShopState();if(!x||ctx.room!==x.r.id)return;var out=masterForm.call(this,kind,id,false),fields=document.querySelectorAll('input[name="f-mode"]');Array.from(fields).forEach(function(e){e.checked=e.value==='new';e.disabled=e.value==='replace';});var title=document.querySelector('#md .mb');if(title&&!title.querySelector('.master-gear-note')){var note=document.createElement('p');note.className='sub master-gear-note';note.textContent='Лавка мастера: создаётся отдельная локальная каталожная копия, купленные экземпляры не меняются.';title.prepend(note);}return out;}return masterForm.apply(this,arguments);};
  var prevMasterNew=A.newgear,prevMasterEdit=A.editshop,prevMasterSave=A.savegear,prevMasterClose=A.mclose;
  A.newgear=function(){if(openMasterGear(''))return;return prevMasterNew.apply(this,arguments);};A.editshop=function(id){if(openMasterGear(id))return;return prevMasterEdit.apply(this,arguments);};
  A.savegear=function(id){var ctx=D.ui.masterGearEdit;if(!ctx)return prevMasterSave.apply(this,arguments);var x=masterShopState(),name=val('f-n').trim();if(!x||ctx.room!==x.r.id||!name||name.length>100||val('f-c')==='carrier'&&!val('f-mount'))return say('Проверьте название, категорию и кампанию','err');var base=ctx.draft||ctx.base&&D.gd(ctx.base),out=D.withHeroRules({campaign:{data:x.r.rulesData||{rules:D.S.rules}}},function(){return D.readGearFields(base?cp(base):{},name,false);});if(document.getElementById('f-full'))out.full=val('f-full');out.id='u_'+uid();out.origin='player';delete out.del;var ok=write(function(){D.S.custom.gear.push(out);return true;});if(!ok)return say('Не удалось сохранить копию','err');D.ui.masterGearEdit=null;D.ui.draft=null;D.ui.gearAdd=false;A.partyMasterShopOpen(x.r.id,{dataset:{back:'1'}});say('Создана отдельная каталожная запись','ok');};
  A.mclose=function(){var ctx=D.ui.masterGearEdit;if(ctx){D.ui.masterGearEdit=null;D.ui.draft=null;D.ui.gearAdd=false;if(canHost()&&hostRoom(ctx.room)){A.partyMasterShopOpen(ctx.room,{dataset:{back:'1'}});return;}}return prevMasterClose.apply(this,arguments);};
  D.partyMasterShopBuy=function(id,q,free){var x=masterShopState();if(!x||!D.partyMasterShopActive())return false;if(x.z.battlePick293){var e=battleLootUI293();if(!e||e.r!==x.r||!D.GEAR().some(g=>g.id===id)||!positive(q)||q>100||e.d.loot.length>=30)return false;e.d.loot.push({id,qty:q});if(D.ui.shopCounts)delete D.ui.shopCounts[id];say('Добавлено в черновик боя','ok');return true;}if(x.z.scenePick283){var e=preparedUI283();if(!e||e.r!==x.r||!D.GEAR().some(g=>g.id===id)||!positive(q)||q>100||e.d.loot.length>=30)return false;e.d.loot.push({id:id,qty:q});if(D.ui.shopCounts)delete D.ui.shopCounts[id];say('Добавлено в черновик сцены','ok');return true;}var target;try{target=JSON.parse(val('party-shop-target'));}catch(e){say('Выберите получателя','err');return false;}
    var cmd={id:uid(),type:'masterBuy',item:id,qty:q,target:target,pay:free?'free':val('party-shop-pay')},rr=hostCommand(x.r,MASTER,cmd);if(!rr||!rr.ok){say(rr?rr.why:'Не удалось сохранить','err');return false;}if(D.ui.shopCounts)delete D.ui.shopCounts[id];say(rr.status==='delivery'?'Выдача в очереди, ждём подтверждения игрока':'Операция сохранена','ok');if(api()&&api().battleChanged)api().battleChanged();masterShopRefresh();return true;};
  function personalGarageRows(r,target){if(target.kind==='npc'){var c=D.get(target.id);return c&&npcRoom(c)===r?garageSnapshot(c)?.rows||[]:[];}var g=getGarage(r,target.id);return arr(g&&g.rows);}
  function garageTargetHtml(r,t,name,rows,fresh){
    var s='<div class="party-panel"><h4>'+esc(name)+'</h4>'+btn('partyGarageAdd','Добавить личный транспорт',t.id,'data-kind="'+t.kind+'"')+(fresh?'':'<p class="sub">Последний снимок; изменения проверяются на устройстве владельца.</p>');
    rows.forEach(function(v){if(arr(party(r).wrecks240).some(w=>!w.closed&&w.pending&&w.vehicle===v.id&&w.owner?.hero===(t.kind==='npc'?t.id:member(r,t.id)?.heroId)))return;var d=D.veh(v.vid)||{},o=v.ov||{},n=function(k,df){return o[k]??d[k]??df;};
      var payload=D.vehicleStats221(v)+'<p class="sub">Отсек: '+fmtNum(v.used)+' / '+v.kg+' кг · '+v.items.length+' записей</p>'+
        (v.crits.length?'<p>'+esc(v.crits.join(' · '))+'</p>':'')+(n('wpn','')?'<p class="sub">Вооружение: '+esc(n('wpn',''))+'</p>':'')+(n('d','')?'<p class="sub">'+esc(n('d',''))+'</p>':'')+
        D.foldBlock('garage-cargo250:'+r.id+':'+t.kind+':'+t.id+':'+v.id,'Содержимое · '+v.items.length,v.items.map(function(e){return '<div class="row"><small>'+esc(e.name)+' ×'+e.qty+' · '+fmtNum(e.kg)+' кг</small></div>';}).join('')+(v.partial?'<small>Показана часть большого отсека.</small>':'')||'<p class="sub">Отсек пуст.</p>',false,'','vehicle-cargo250')+
        '<div class="vehicle-actions261">'+btn('partyGarageEdit','Править',v.id,'data-kind="'+t.kind+'" data-person="'+esc(t.id)+'"')+btn('partyGarageDelete','Удалить',v.id,'data-kind="'+t.kind+'" data-person="'+esc(t.id)+'"')+btn('wreckDestroyOpen240','Уничтожить',v.id,'data-kind="'+t.kind+'" data-person="'+esc(t.id)+'"')+'</div>';
      s+=vehicleCard250('personal:'+r.id+':'+t.kind+':'+t.id+':'+v.id,v.name+' · личный',fmtNum(v.used)+' / '+v.kg+' кг · '+v.items.length+' записей',payload,'personal-vehicle-'+v.id);});
    return s+'</div>';
  }
  function garageBody(r){var v=view(r,MASTER,[],0),out='<div class="party-panel"><h3>Транспорт группы</h3>'+btn('partyVehicleAdd','Добавить общий транспорт','')+'</div>'+v.storages.filter(function(s){return s.vehicle;}).map(function(s){return sharedVehicleHtml(s,true,true);}).join('');
    npcTargets(r).forEach(function(c){var t={kind:'npc',id:c.id};out+=garageTargetHtml(r,t,'NPC · '+c.name,personalGarageRows(r,t),true);});
    playerTargets(r).forEach(function(m){var t={kind:'player',id:m.did},g=getGarage(r,m.did);out+=garageTargetHtml(r,t,'Игрок · '+actorName(r,m.did),personalGarageRows(r,t),!!g&&now()-g.at<65000);});return out+wreckLinks240(v,true);
  }
  A.partyGarageOpen=function(id,el){if(!canHost())return;var r=reconcileStored(hostRoom(id));if(!r)return;D.ui.partyGarageRoom=id;D.partyHostModal(D.mh('Транспорт · '+r.name,'<div id="party-master-garage">'+garageBody(r)+'</div>',btn('netnoticereturn','Закрыть','')),!!(el&&el.dataset.back==='1'));};
  D.partyGarageRefresh=function(id){var box=document.getElementById('party-master-garage'),r=hostRoom(id);if(!box||!r||D.ui.partyGarageRoom!==id||!canHost())return;var h=garageBody(r);if(box._html!==h){box.innerHTML=h;box._html=h;}};
  function garageRoom(){return canHost()&&hostRoom(D.ui.partyGarageRoom);}
  A.partyGarageAdd=function(id,el){var r=garageRoom(),t={kind:el.dataset.kind,id:id};if(!r||!masterTarget(r,t))return;D.ui.partyVehicleCompose={r:r,c:null,host:true,garage:true,personal:t};D.vehAddModal(true);};
  A.partyGarageEdit=function(id,el){var r=garageRoom(),t={kind:el.dataset.kind,id:el.dataset.person},row=r&&personalGarageRows(r,t).find(function(v){return v.id===id;});if(!row)return;D.ui.partyGarageEdit={room:r.id,target:t,vehicle:id,expected:row.stamp};D.partyHostModal(D.vehEditHtml(row,'partyGarageEditDo','partyGarageBack',true),true);};
  A.partyGarageBack=function(){var r=garageRoom();if(r)A.partyGarageOpen(r.id,{dataset:{back:'1'}});};
  function garageCommit(r,cmd){cmd=Object.assign({id:uid(),type:'masterGarage'},cmd);var res=hostCommand(r,MASTER,cmd);say(res&&res.ok?(res.status==='delivery'?'Операция в очереди, ждём подтверждения игрока':'Транспорт обновлён'):res?res.why:'Не удалось сохранить',res&&res.ok?'ok':'err');if(res&&res.ok)A.partyGarageOpen(r.id,{dataset:{back:'1'}});return !!(res&&res.ok);}
  A.partyGarageEditDo=function(){var z=D.ui.partyGarageEdit,r=z&&hostRoom(z.room);if(!r||!canHost())return;garageCommit(r,{target:z.target,vehicle:z.vehicle,expected:z.expected,action:'edit',edit:D.vehEditRead(true)});};
  A.partyGarageDelete=function(id,el){var r=garageRoom(),t={kind:el.dataset.kind,id:el.dataset.person},row=r&&personalGarageRows(r,t).find(function(v){return v.id===id;});if(!row)return;D.conf('Удалить личный транспорт?','Груз транспорта «'+row.name+'» вернётся в личный инвентарь владельца. Если он не помещается, ничего не изменится.','Удалить',function(){garageCommit(r,{target:t,vehicle:id,expected:row.stamp,action:'delete'});});};
  // The actual vehicle mutation handlers must not act on a parked vehicle from afar.
  ['vehspeed','vehwo','vehroll','vehrepair','vehrepairok','vehcritdel','vehedit','veheditok','vehtag','vehfrombag','itv'].forEach(function(k){var old=A[k];if(typeof old!=='function')return;A[k]=function(){var c=D.cur(),v=c&&c.vehicles[c.vehActive];if(v&&!D.vehicleCargoAvailable(c,v)){say('Транспорт оставлен в другом месте','err');return;}return old.apply(A,arguments);};});
  if(D.tabs.veh&&D.tabs.veh.f){var originalVeh=D.tabs.veh.f;D.tabs.veh.f=function(c,d){var v=c.vehicles[c.vehActive],html=originalVeh.call(this,c,d);var x=campContext(c),links=x&&x.p?wreckLinks240(x.p,false,x):'';return links+(x?.npc&&v&&D.ui.vehTag!=='party'?'<div class="party-panel">'+btn('wreckNpcDestroy242','Уничтожить → остатки',v.uid||v.id)+'</div>':'')+(v&&!D.vehicleCargoAvailable(c,v)?'<p class="rnote">Транспорт недоступен. Возвращение и получение — во вкладке «Места».</p>'+html:html);};}
  A.wreckNpcDestroy242=function(id){var c=D.cur(),x=c&&campContext(c);if(x?.npc&&personalVehicle(c,id))wreckDestroyOpen240(x.r,{kind:'npc',id:c.id},id);};
  function cargoAction(fn,vehicleId){var c=D.cur(),v=c&&(vehicleId?personalVehicle(c,vehicleId):c.vehicles[c.vehActive]);if(!v||!D.vehicleCargoAvailable(c,v)){say('Транспорт оставлен в другом месте','err');return false;}var id=v.uid||v.id,hid=c.id,count=0,ok=D.inventoryCommit(function(){var h=D.get(hid),veh=personalVehicle(h,id);if(!veh)return false;count=fn(h,veh);if(!count)return false;h.ut=now();return true;});say(ok?'Груз обновлён':'Нет места или предмет нельзя безопасно переместить',ok?'ok':'err');if(ok){D.mc();D.render(true);if(D.campaignHeroChanged)D.campaignHeroChanged();}return !!ok;}
  D.vehicleCargoMoveMany=function(ids,vehicleId){return cargoAction(function(c,v){var n=0;for(var i=0;i<ids.length;i++){var g=D.netGearRows(c).find(function(x){return x.g.uid===ids[i];});if(!g||!D.vehicleCargoSource(c,v,g.g.uid,g.g.qty))return 0;n+=g.g.qty;}return n;},vehicleId);};
  A.itvok=function(){if(D.vehicleCargoMoveMany(arr(D.ui.invSel).slice()))D.ui.invSel=[];};
  A.vfbok=function(){var ids=arr(D.ui.vehSel).slice();if(cargoAction(function(c,v){var n=0;for(var i=0;i<ids.length;i++){var e=cargoFind(v,ids[i]);if(!e||!cargoTake(c,v,ids[i],e.qty))return 0;n++;}return n;}))D.ui.vehSel=[];};
  A.vehout=function(id){cargoAction(function(c,v){return cargoTake(c,v,id,1)?1:0;});};
  A.vehq=function(id,el){if(Number(el.dataset.dir)<=0){A.vehout(id);return;}cargoAction(function(c,v){var e=cargoFind(v,id),row=e&&D.netGearRows(c).find(function(x){return x.list===c.ge&&x.g.id===e.id&&!depositWhy(c,x);});if(!row||!D.vehicleCargoSource(c,v,row.g.uid,1))return 0;cargoMergeSelected(v,e,v.items[v.items.length-1]);return 1;});};
  A.vehdel=function(){var c=D.cur(),v=c&&c.vehicles[c.vehActive];if(!v)return;if(vehicleLocation(c,v).site){say('Сначала возьмите оставленный транспорт с собой','err');return;}D.conf('Удалить транспорт?','Всё содержимое вернётся в личное хранилище. Если оно не помещается, транспорт останется без изменений.','Удалить',function(){var live=D.cur(),active=live&&live.vehicles[live.vehActive];if(!live||live.id!==c.id||!active||(active.uid||active.id)!==(v.uid||v.id)){say('Выбран другой транспорт','err');return;}cargoAction(function(h,veh){while(veh.items.length){var e=veh.items[0];if(!cargoTake(h,veh,cargoKey(e),e.qty))return 0;}h.vehicles.splice(h.vehicles.indexOf(veh),1);h.vehActive=Math.max(0,Math.min(h.vehActive,h.vehicles.length-1));return 1;});});};
  D.partyTest.addVehicle=addVehicle;D.partyTest.editVehicle=editVehicle;D.partyTest.garageSnapshot=garageSnapshot;D.partyTest.saveGarage=saveGarage;D.partyTest.getGarage=getGarage;D.partyTest.vehicleStamp=vehicleStamp;D.partyTest.cargoAdd=cargoAdd;D.partyTest.cargoTake=cargoTake;
  A.partyDetails=function(id,el){var x=current(),st=x&&x.v&&x.v.storages.find(function(s){return s.id===el.dataset.storage;}),row=st&&st.items.find(function(e){return e.id===id;});if(!row||!partyStoreAccess215(x.v,st,x.c,x.host,x.npc))return;var b=row.bundle,card=el.closest&&el.closest('.party-item'),detail=card&&card.querySelector('.party-item-detail215');if(detail){var show=detail.hidden;if(show)detail.innerHTML=partyDescription215(b);detail.hidden=!show;el.setAttribute('aria-expanded',String(show));return;}var html=D.mh('Предмет: '+itemName(b),partyDescription215(b),x.host?btn('partyHostOpen','Назад к сундуку',x.r.id,'data-back="1"'):btn('mclose','Закрыть',''));if(x.host&&D.partyHostModal)D.partyHostModal(html,true);else D.modal(html);};

  // The stack splitter is available only after this module loads. Migrate
  // old physical pocket records now, rather than while app1 parses the save.
  if(D.pocketNeedsReconcile&&(D.S.chars||[]).some(D.pocketNeedsReconcile))D.save();
})();
