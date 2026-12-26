/* b192: campaign property. The master owns the ledger; guests persist an outbox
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
  function api(){return D.net&&D.net.online;}
  function say(s,k){if(D.toast)D.toast(s,k||'i');}
  function repaint(){if(D.ui.v==='editor'&&(D.ui.tab==='bag'||D.ui.tab==='shop')&&D.cur())D.render(true);}
  function write(fn,barrier){
    var before=cp(D.S),out;
    try{out=fn();if(out===false){D.S=before;return false;}localStorage.setItem(D.KEY,JSON.stringify(D.S));}
    catch(e){D.S=before;console.warn('Party storage:',e);return false;}
    if(barrier!==false&&D.netCommandBarrier)D.netCommandBarrier();return out===undefined?true:out;
  }
  function blank(){return {v:1,rev:0,mode:'free',steward:'',money:0,storages:[{id:'chest',name:'Сундук отряда',kg:20,caps:{xs:null,s:null,m:6,l:2,xl:0},items:[]}],requests:[],holds:[],receipts:[],log:[]};}
  function party(r){return r&&r.party&&r.party.v===1?r.party:blank();}
  function ensure(r){if(!r.party)r.party=blank();return r.party;}
  D.partyInit=ensure;
  function chest(p,id){return arr(p.storages).find(function(s){return s.id===(id||'chest');});}
  function member(r,did){return arr(r.players).find(function(p){return p&&p.did===did;});}
  function actorName(r,did){var m=member(r,did);return did===MASTER?'Ведущий':m&&(m.heroName||m.name)||'Участник';}
  function manager(p,did){return did===MASTER||p.mode==='steward'&&p.steward===did;}
  function local(r,create){var k=key(r),list=D.S.partyLocal||(D.S.partyLocal=[]),x=list.find(function(v){return v&&v.key===k;});if(!x&&create&&k){x={key:k,view:null,out:[],delivery:[]};list.push(x);}return x;}
  function connected(r){var a=api();return !!(r&&a&&a.state&&a.state.active&&a.state.role==='guest'&&a.state.code===r.code&&a.state.masterDid===r.masterDid&&Number(r.masterBuild)>=190&&a.partyConnected&&a.partyConnected());}
  function heroRoom(c){var a=api();return c&&c.campaign&&c.campaign.key&&a&&a.campaigns().find(function(r){return key(r)===c.campaign.key;});}
  function hostRoom(id){return arr(D.S.rooms).find(function(r){return r.id===id;});}
  function canHost(){var a=api();return !(a&&a.state&&a.state.active&&a.state.role==='guest');}
  // The existing full NPC link is room.npcs[].heroId, not a guest campaign binding.
  // Linked sheets retain their own local-table rules, exactly as in npcAttach.
  function npcRoom(c){if(!canHost()||!c||c.campaign&&c.campaign.key||!Array.isArray(c.ge))return null;
    return arr(D.S.rooms).find(function(r){return arr(r.npcs).some(function(n){return n&&n.fighter&&n.heroId===c.id;});})||null;}
  function hostActive(r){var a=api();return a&&a.state&&a.state.active&&a.state.role==='host'&&D.net.state.room===r.id;}
  function isExpanded(r){return !!(r.rulesData&&r.rulesData.rules&&r.rulesData.rules.setting&&r.rulesData.rules.setting.carryRules);}
  function sizeOf(it){return SIZES.indexOf(it&&it.sz)>=0?it.sz:'m';}
  function defOf(b,id){return arr(b.defs).find(function(d){return d.id===id;});}
  function rootDef(b){return defOf(b,b.root.id);}
  function itemName(b){var d=D.itemOf(null,b.root,function(id){return defOf(b,id);});return d&&d.n||b.root.id;}
  function allRows(b){var out=[];function add(g){out.push(g);arr(g&&g.contents).forEach(add);}add(b.root);arr(b.flat).forEach(add);return out;}
  function cleanJSON(x,depth){if(depth>14)return false;if(x===null||typeof x==='boolean'||typeof x==='string')return typeof x!=='string'||x.length<=20000;if(typeof x==='number')return Number.isFinite(x);if(typeof x!=='object')return false;if(Array.isArray(x))return x.length<=500&&x.every(function(v){return cleanJSON(v,depth+1);});return Object.keys(x).length<=180&&Object.keys(x).every(function(k){return k!=='__proto__'&&k!=='constructor'&&k!=='prototype'&&cleanJSON(x[k],depth+1);});}
  function validBundle(b){
    if(!obj(b)||!obj(b.root)||!Array.isArray(b.flat)||!Array.isArray(b.defs)||!cleanJSON(b,0)||JSON.stringify(b).length>60000)return false;
    if(!b.defs.every(function(x){return obj(x)&&validId(x.id)&&typeof x.n==='string'&&typeof x.c==='string'&&SIZES.indexOf(x.sz||'m')>=0&&(x.w==null||Number.isFinite(x.w)&&x.w>=0)&&(!x.uses||positive(x.uses));}))return false;
    if(new Set(b.defs.map(function(d){return d.id;})).size!==b.defs.length)return false;
    var rows=allRows(b);if(rows.length>150||!rows.every(function(g){return obj(g)&&validId(g.uid)&&validId(g.id)&&positive(g.qty)&&!!defOf(b,g.id)&&(g.left==null||nonnegative(g.left))&&(g.mag==null||nonnegative(g.mag))&&(g.magMax==null||nonnegative(g.magMax))&&(!g.ov||obj(g.ov)&&(!Object.prototype.hasOwnProperty.call(g.ov,'w')||Number.isFinite(g.ov.w)&&g.ov.w>=0));}))return false;
    if(new Set(rows.map(function(g){return g.uid;})).size!==rows.length)return false;
    // Flat carrier children must form a rooted acyclic tree (no orphan links).
    return b.flat.every(function(g){var ids=new Set(),x=g;while(x&&x.uid!==b.root.uid&&!ids.has(x.uid)){ids.add(x.uid);x=[b.root].concat(b.flat).find(function(y){return y.uid===x.car;});}return !!x&&x.uid===b.root.uid;});
  }
  function collectDefs(b){
    var seen=new Set(),defs=[];function add(id){if(!id||seen.has(id))return;seen.add(id);var d=D.gd(id);if(!d)return;defs.push(cp(d));if(d.ammo)add(d.ammo);arr(d.allowItems).forEach(add);}
    allRows(b).forEach(function(g){add(g.id);arr(g.allowItems).forEach(add);});b.defs=defs;return validBundle(b);
  }
  function makeBundle(id,qty){var it=D.gd(id);if(!it||!positive(qty))return null;var g={uid:uid(),id:id,qty:qty,slot:'',car:'',free:true,instance:true,left:it.cons||it.c==='ammo'?(it.uses||1)*qty:null,mag:null,magMax:null,ov:null,ench:null};var b={root:g,flat:[],defs:[]};return collectDefs(b)?b:null;}
  function splitOK(g,it,q,children,proportional){if(!positive(q)||q>g.qty)return false;if(q===g.qty)return true;if(children||arr(g.contents).length||g.mag>0||g.ench&&g.ench.charges||g.isContainer||it.isContainer||it.c==='carrier'||D.isGrav&&D.isGrav(g))return false;if(!proportional&&g.left!=null&&g.left!==0&&g.left!==g.qty*(it.uses||1))return false;return true;}
  function splitRec(g,it,q,proportional){var x=cp(g);x.qty=q;if(q<g.qty){x.uid=uid();if(g.left!=null)x.left=proportional?Math.round(g.left*q/g.qty):g.left?q*(it.uses||1):0;if(g.cap!=null){x.cap=Math.round(g.cap*q/g.qty);g.cap-=x.cap;}g.qty-=q;if(g.left!=null)g.left-=x.left;}return x;}
  D.splitStackRecord=function(c,g,q){var it=g&&D.gd(g.id);if(!it||!positive(g.qty)||q>=g.qty||!splitOK(g,it,q,descendants(c,g).length,true))return null;var x=splitRec(g,it,q,true);g.splitKeep=x.splitKeep=true;return x;};
  function descendants(c,g){var out=[],ids=new Set([g.uid]);for(var changed=true;changed;){changed=false;arr(c.ge).forEach(function(x){if(x&&x.car&&ids.has(x.car)&&!ids.has(x.uid)){ids.add(x.uid);out.push(x);changed=true;}});}return out;}
  function depositWhy(c,row){
    if(!row||!row.g)return 'Вещь не найдена';var g=row.g,it=D.gd(g.id),rows=D.netGearRows(c),children=descendants(c,g),ids=allRows({root:g,flat:children}).map(function(x){return x.uid;});
    if(!it||!positive(g.qty)||rows.filter(function(x){return x.g.uid===g.uid;}).length!==1)return 'Нет уникального экземпляра';
    if(row.list===c.ge&&g.slot)return 'Сначала снимите экипировку';
    if(g.qz&&arr(c.ge).some(function(x){return x!==g&&x.slot===g.qz;}))return 'Сначала освободите зону колчана';
    if(arr(c.presets).some(function(x){return x&&arr(x.items).some(function(y){return ids.indexOf(y.uid)>=0;});})||arr(c.res&&c.res.effects).some(function(x){return ids.indexOf(x.wpn)>=0;}))return 'Предмет связан с боевым набором или действующей силой';
    return '';
  }
  function extract(c,id,q,proportional){
    var row=D.netGearRows(c).find(function(x){return x.g.uid===id;}),why=depositWhy(c,row);if(why)return {why:why};
    var g=row.g,it=D.gd(g.id),children=descendants(c,g),full=q===g.qty;
    if(!splitOK(g,it,q,children.length,proportional))return {why:'Передайте эту запись целиком (частичные заряды/содержимое) или выберите допустимое количество'};
    var root=splitRec(g,it,q,proportional),b={root:root,flat:cp(children),defs:[]};root.slot='';root.car='';root.homeSlot='';delete root.landedAt;
    b.flat.forEach(function(x){delete x.landedAt;});if(!collectDefs(b))return {why:'Размер или состав записи не поддерживается'};
    if(full){row.list.splice(row.list.indexOf(g),1);c.ge=c.ge.filter(function(x){return children.indexOf(x)<0;});if(c.cmb&&c.cmb.wpn===id)c.cmb.wpn='none';}
    return {bundle:b};
  }
  // Use the canonical item-weight calculator (ammo, loaded magazines, armor)
  // and existing per-carrier size counting, with portable definitions.
  function weight(r,b){var c={ge:[],campaign:{data:r.rulesData||{rules:D.S.rules}}},resolve=function(id){return defOf(b,id);};return D.withHeroRules(c,function(){return allRows(b).reduce(function(n,g){var d=defOf(b,g.id),x=cp(g);if(g.ov&&g.ov.w!=null){d=cp(d);d.w=g.ov.w;}return n+D.itemOwnWeight(c,x,function(id){return id===g.id?d:resolve(id);});},0);});}
  function usage(r,p,st){
    var entries=arr(st.items).concat(arr(p.holds).filter(function(h){return h.kind==='item'&&h.storage===st.id;}).map(function(h){return {bundle:h.bundle};})),fake={ge:entries.map(function(e){return {id:e.bundle.root.id,qty:e.bundle.root.qty,slot:'',car:st.id,bundle:e.bundle};})};
    var used={kg:entries.reduce(function(n,e){return n+weight(r,e.bundle);},0)};
    SIZES.forEach(function(sz){used[sz]=D.carUsed(fake,{uid:st.id},sz,null,function(id,x){return defOf(x.bundle,id);});});return used;
  }
  function fits(r,p,st,b){var u=usage(r,p,st),sz=sizeOf(rootDef(b));return isExpanded(r)?st.caps[sz]==null||u[sz]+b.root.qty<=st.caps[sz]:u.kg+weight(r,b)<=st.kg+1e-8;}
  function portable(b){
    var c=cp(b),map=Object.create(null),defs=D.S.custom.gear;
    c.defs.forEach(function(d){var old=D.gd(d.id);if(!old||JSON.stringify(old)!==JSON.stringify(d)){map[d.id]=old||defs.some(function(x){return x.id===d.id;})?'u_party_'+uid():d.id;}});
    // A definition whose ammo/filter references were remapped must travel too.
    for(var changed=true;changed;){changed=false;c.defs.forEach(function(d){if(!map[d.id]&&(map[d.ammo]||arr(d.allowItems).some(function(id){return !!map[id];}))){map[d.id]='u_party_'+uid();changed=true;}});}
    function ref(id){return map[id]||id;}
    c.defs.forEach(function(d){if(!map[d.id])return;d.id=ref(d.id);if(d.ammo)d.ammo=ref(d.ammo);if(Array.isArray(d.allowItems))d.allowItems=d.allowItems.map(ref);defs.push(d);});
    var ids=Object.create(null);allRows(c).forEach(function(g){ids[g.uid]=uid();});
    allRows(c).forEach(function(g){g.id=ref(g.id);g.uid=ids[g.uid];if(g.car)g.car=ids[g.car]||'';if(Array.isArray(g.allowItems))g.allowItems=g.allowItems.map(ref);delete g.landedAt;});c.root.slot='';c.root.car='';c.root.homeSlot='';return c;
  }
  function place(c,b){
    if(!validBundle(b))return false;
    var gearBefore=cp(D.S.custom.gear),x=portable(b),g=x.root,it=D.gd(g.id),q=g.qty,where=null,inline=null;
    if(!it){D.S.custom.gear=gearBefore;return false;}
    var good=D.withHeroRules(c,function(){
      if(!D.setOn('carryRules')||D.isGrav&&D.isGrav(g)){where='';return true;}
      var host=c.ge.find(function(z){var d=D.gd(z.id);return z.slot==='worn'&&d&&d.c==='carrier'&&!D.carWhy(c,z,it,q,null)&&D.sizeFits(c,it,q,'',null,true)>=q;});
      if(host){where=host.uid;return true;}
      if(!x.flat.length&&!arr(g.contents).length){var grav=arr(D.gravList(c)).find(function(z){return !D.gravWhy(c,z.uid,g,q);});if(grav){where=grav.uid;return true;}
        var ct=arr(D.findContainersFor(it,c)).find(function(z){return z.free;});if(ct){inline=ct.g;return true;}}
      // A single loose object may go into a genuinely free quick-access slot,
      // using exactly the existing slot classification and capacity checks.
      if(q===1&&!x.flat.length){var zone=D.ZONES.find(function(z){return D.zoneFits(c,z,it)&&D.zoneCount(c,z.id)<D.zoneCap(c,z);});if(zone){g.slot=zone.id;where='';return true;}}
      return false;
    });
    if(!good){D.S.custom.gear=gearBefore;return false;}
    if(inline){inline.contents=arr(inline.contents);inline.contents.push(g);}
    else{g.car=where||'';c.ge.push(g);x.flat.forEach(function(z){c.ge.push(z);});}
    c.ut=now();return true;
  }
  D.partyTest={blank:blank,party:party,usage:usage,fits:fits,validBundle:validBundle,makeBundle:makeBundle,extract:extract,place:place,write:write};
  function log(p,r,did,action,kind,amount,b,other,label,actorLabel){p.log.push({id:uid(),at:now(),actor:actorLabel||actorName(r,did),action:action,kind:kind,qty:amount,name:kind==='money'?'Казна':b?itemName(b):label||'',other:other?actorName(r,other):''});}
  function result(ok,why,status){return {ok:ok,why:why||'',status:status||(ok?'applied':'rejected')};}
  function findStock(p,storage,id){var s=chest(p,storage);return s&&s.items.find(function(x){return x.id===id;});}
  function byteSize(x){return new TextEncoder().encode(JSON.stringify(x)).length;}
  function stockSize(p){return byteSize([p.storages,p.holds]);}
  function addStock(r,p,st,b){
    if(!st||!validBundle(b)||!fits(r,p,st,b))return false;
    if(stockSize(p)+byteSize(b)>140000)return false; // packet/storage safety, no count limit within a stack
    st.items.push({id:uid(),bundle:cp(b)});return true;
  }
  function purchaseBundles(id,q,free){
    var it=D.gd(id);if(!it||!positive(q)||q>999)return null;
    var separate=['armor','rig','carrier','shield','ranged'].includes(it.c)||it.isContainer||it.quiverOnly&&it.c!=='ammo'||D.isGrav(it);
    if(separate&&q>100)return null;var bs=[];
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
  function canReserve(p,r,q){
    if(!positive(q.qty))return false;
    if(q.kind==='money')return p.money>=q.qty;
    var s=findStock(p,q.storage,q.item);return !!s&&splitOK(s.bundle.root,rootDef(s.bundle),q.qty,arr(s.bundle.flat).length);
  }
  function reserve(p,r,q,actor){
    var target=member(r,q.did);if(!target||target.heroId!==q.hero||!canReserve(p,r,q))return false;
    var h={id:uid(),request:q.id,did:q.did,hero:q.hero,kind:q.kind,qty:q.qty,storage:q.storage||'chest',at:now(),actor:actor};
    if(q.kind==='money')p.money-=q.qty;else{var st=chest(p,q.storage),s=findStock(p,q.storage,q.item),whole=q.qty===s.bundle.root.qty;
      h.bundle=cp(s.bundle);if(whole)st.items.splice(st.items.indexOf(s),1);else{h.bundle.root=splitRec(s.bundle.root,rootDef(s.bundle),q.qty);h.bundle.flat=[];}}
    p.holds.push(h);q.status='delivery';q.delivery=h.id;log(p,r,actor,'Выдача ожидает получения',q.kind,q.qty,h.bundle,q.did);return true;
  }
  function safeMoney(n,delta){return nonnegative(n)&&Number.isSafeInteger(delta)&&nonnegative(n+delta);}
  function applyHost(p,r,did,cmd){
    var m=member(r,did),master=did===MASTER,kind=cmd.kind;
    if(!master&&!m)return result(false,'Участник не входит в кампанию');
    if(cmd.type==='deliveryAck'){
      var h=p.holds.find(function(x){return x.id===cmd.hold&&x.did===did&&x.hero===cmd.hero;});
      if(!h)return result(true,'','settled');
      if(cmd.received!==true&&cmd.received!==false)return result(false,'Некорректное подтверждение');
      var req=p.requests.find(function(x){return x.id===h.request;});
      if(!cmd.received){if(h.kind==='money'){if(!safeMoney(p.money,h.qty))return result(false,'Переполнение казны');p.money+=h.qty;}
        else{var st=chest(p,h.storage);if(!st)return result(false,'Хранилище недоступно');st.items.push({id:uid(),bundle:h.bundle});}
        if(req){req.status='rejected';req.why='Нет места или персонаж недоступен';}
        log(p,r,did,'Не получено; возвращено в сундук',h.kind,h.qty,h.bundle);
      }else{if(req)req.status='applied';log(p,r,did,'Получено',h.kind,h.qty,h.bundle);}
      p.holds.splice(p.holds.indexOf(h),1);return result(true,'','settled');
    }
    if(!master&&(!validId(cmd.hero)||m.heroId!==cmd.hero))return result(false,'Откройте актуального персонажа кампании');
    if(cmd.type==='settings'){
      if(!master||!['free','steward'].includes(cmd.mode)||typeof cmd.steward!=='string'||cmd.steward&&!member(r,cmd.steward)||!obj(cmd.caps)||!Number.isFinite(cmd.kg)||cmd.kg<0||SIZES.some(function(sz){return cmd.caps[sz]!==null&&!nonnegative(cmd.caps[sz]);}))return result(false,'Некорректные права или вместимость');
      var s0=chest(p,'chest');p.mode=cmd.mode;p.steward=cmd.steward;s0.kg=cmd.kg;s0.caps=cp(cmd.caps);return result(true);
    }
    if(cmd.type==='approve'||cmd.type==='reject'){
      if(!manager(p,did))return result(false,'Недостаточно полномочий');
      var q=p.requests.find(function(x){return x.id===cmd.request&&x.status==='pending';});if(!q)return result(false,'Запрос уже рассмотрен');
      if(cmd.type==='reject'){q.status='rejected';q.why='Отклонено';log(p,r,did,'Запрос отклонён',q.kind,q.qty,q.kind==='item'&&findStock(p,q.storage,q.item)?.bundle,q.did,q.name);return result(true);}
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
      if(kind==='money'){var heldMoney=p.holds.filter(function(h){return h.kind==='money';}).reduce(function(n,h){return n+h.qty;},0);if(!safeMoney(p.money,cmd.qty+heldMoney))return result(false,'Недопустимая сумма');p.money+=cmd.qty;}
      else{if(!validBundle(cmd.bundle)||cmd.bundle.root.qty!==cmd.qty||!addStock(r,p,chest(p,cmd.storage),cmd.bundle))return result(false,'Предмет не помещается или запись недопустима');}
      log(p,r,did,cmd.type==='add'?'Добыча добавлена':'Внесено',kind,cmd.qty,cmd.bundle);return result(true);
    }
    if(cmd.type==='withdraw'||cmd.type==='grant'){
      if(cmd.type==='grant'&&!manager(p,did)||cmd.type==='withdraw'&&master)return result(false,'Недостаточно полномочий');
      var to=cmd.type==='grant'?member(r,cmd.to):m;if(!to||!validId(to.heroId))return result(false,'У участника нет привязанного героя');
      var rq={id:uid(),op:cmd.id,did:to.did,hero:to.heroId,actor:did,kind:kind,qty:cmd.qty,storage:cmd.storage||'chest',item:cmd.item||'',at:now(),status:'pending',why:''};
      if(p.requests.filter(function(q){return q.status==='pending'||q.status==='delivery';}).length>=100)return result(false,'Очередь запросов заполнена');
      if(!canReserve(p,r,rq))return result(false,'Недостаточно имущества в сундуке');
      rq.name=kind==='money'?'Казна':itemName(findStock(p,rq.storage,rq.item).bundle);p.requests.push(rq);
      if(cmd.type==='grant'||p.mode==='free'||manager(p,did)){if(!reserve(p,r,rq,did)){p.requests.pop();return result(false,'Недостаточно имущества');}return result(true,'','delivery');}
      log(p,r,did,'Запрос на получение',kind,cmd.qty,kind==='item'?findStock(p,rq.storage,rq.item).bundle:null);return result(true,'','pending');
    }
    return result(false,'Неизвестная операция');
  }
  function hostCommand(r,did,cmd){
    if(!r||!obj(cmd)||!validId(cmd.id)||!validId(cmd.type)||!cleanJSON(cmd,0)||JSON.stringify(cmd).length>65000)return result(false,'Некорректная команда');
    var id=r.id,p=party(r),prior=p.receipts.find(function(v){return v.did===did&&v.id===cmd.id;});if(prior)return prior.result;
    // Never evict receipts: a old retry must remain idempotent. Local quota
    // failure stops the mutation rather than accepting an unrecorded command.
    var ret=write(function(){var live=hostRoom(id);if(!live)return false;var s=ensure(live),res=applyHost(s,live,did,cmd);s.receipts.push({did:did,id:cmd.id,result:res,at:now()});s.rev++;return res;});
    if(ret===false)return null;if(ret.ok&&ret.status==='pending'&&did!==MASTER&&!party(hostRoom(id)).steward)say('Новый запрос имущества: '+actorName(r,did));
    return ret;
  }
  function npcTransfer(r,c,cmd){
    var rid=r&&r.id,hid=c&&c.id,why='Не удалось сохранить операцию',kind=cmd.kind,q=cmd.qty,b;
    if(!['deposit','withdraw','purchase'].includes(cmd.type)||!['money','item'].includes(kind)||!positive(q))return result(false,'Введите допустимое количество');
    var done=write(function(){
      var h=D.get(hid),room=hostRoom(rid);if(!room||npcRoom(h)!==room){why='NPC не связан с этой кампанией';return false;}
      var p=ensure(room),st=chest(p,cmd.storage||'chest');
      if(cmd.type==='purchase'){
        var it=D.gd(cmd.item),cost=cmd.free?0:it&&Number(it.p||0)*q;
        cmd.bundles=purchaseBundles(cmd.item,q,cmd.free);
        if(!h.locked||h.quillMode||!it||!Number.isFinite(cost)||cost<0||!moneyAdd(h,-cost)){why='Недостаточно средств или покупка недоступна';return false;}
        if(!addPurchase(room,p,st,cmd)){why='Покупка не помещается в сундук или слишком велика';return false;}b=cmd.bundles[0];
      }else if(cmd.type==='deposit'){
        if(kind==='money'){var reserved=p.holds.filter(function(x){return x.kind==='money';}).reduce(function(n,x){return n+x.qty;},0);
          if(!safeMoney(p.money,q+reserved)||!moneyAdd(h,-q)){why='Недостаточно денег или переполнение казны';return false;}p.money+=q;}
        else{var x=extract(h,cmd.item,q,cmd.split===true);if(!x.bundle){why=x.why;return false;}b=x.bundle;if(!addStock(room,p,st,b)){why='Предмет не помещается или запись недопустима';return false;}}
      }else{
        if(!canReserve(p,room,{kind:kind,qty:q,storage:cmd.storage||'chest',item:cmd.item})){why='Недостаточно имущества в сундуке';return false;}
        if(kind==='money'){if(!moneyAdd(h,q)){why='Недопустимый баланс NPC';return false;}p.money-=q;}
        else{var e=findStock(p,st.id,cmd.item),whole=q===e.bundle.root.qty;b=cp(e.bundle);
          if(!whole){b.root=splitRec(e.bundle.root,rootDef(e.bundle),q);b.flat=[];}
          if(!place(h,b)){why='Нет места у NPC; предмет остаётся в сундуке';return false;}
          if(whole)st.items.splice(st.items.indexOf(e),1);}
      }
      h.ut=now();log(p,room,MASTER,cmd.type==='purchase'?'Куплено в сундук':cmd.type==='deposit'?'Внесено':'Получено',kind,q,b,null,null,h.name+' (NPC)');p.rev++;
      if(D.npcSyncCombat)D.npcSyncCombat();return true;
    });
    if(done&&api()&&api().battleChanged)api().battleChanged();
    return done?result(true):result(false,why);
  }
  D.partyTest.npcRoom=npcRoom;D.partyTest.npcTransfer=npcTransfer;
  function view(r,did,ids,offset){
    var p=party(r),members=arr(r.players).map(function(m){return {did:m.did,hero:m.heroId||'',name:actorName(r,m.did)};}),start=Math.max(0,p.log.length-Math.max(0,Number(offset)||0)),logs=p.log.slice(Math.max(0,start-80),start);
    return {type:'view',rev:p.rev,mode:p.mode,steward:p.steward,money:p.money,reservedMoney:p.holds.filter(function(h){return h.kind==='money';}).reduce(function(n,h){return n+h.qty;},0),expanded:isExpanded(r),members:members,
      storages:p.storages.map(function(s){return {id:s.id,name:s.name,kg:s.kg,caps:s.caps,items:s.items,used:usage(r,p,s)};}),
      requests:p.requests.filter(function(q){return q.status==='pending'||q.status==='delivery';}).concat(p.requests.filter(function(q){return q.status==='applied'||q.status==='rejected';}).slice(-80)),
      holds:p.holds.filter(function(h){return h.did===did;}),reserved:p.holds.map(function(h){return {id:h.id,kind:h.kind,storage:h.storage,qty:h.qty,name:h.kind==='item'?itemName(h.bundle):'Казна',did:h.did};}),
      receipts:p.receipts.filter(function(x){return x.did===did&&arr(ids).indexOf(x.id)>=0;}),log:logs,logCount:p.log.length,logOffset:Math.max(0,Number(offset)||0),me:did};
  }
  var viewSending=Object.create(null);
  function pushView(r,did,ids,offset){var a=api(),k=JSON.stringify([r.id,did]);if(!a||!a.partySend||viewSending[k])return Promise.resolve(false);viewSending[k]=true;return Promise.resolve(a.partySend(did,view(r,did,ids,offset))).catch(function(){return false;}).then(function(ok){delete viewSending[k];return ok;});}
  D.partyHostMessage=function(r,did,msg){
    if(!member(r,did)||!obj(msg))return;
    if(msg.type==='get'){if(arr(msg.ids).length>100||!arr(msg.ids).every(validId))return;pushView(r,did,msg.ids,msg.offset);return;}
    if(msg.type!=='cmd'||!obj(msg.command))return;
    var res=hostCommand(r,did,msg.command),live=hostRoom(r.id);if(!res||!live)return;
    pushView(live,did,[msg.command.id],0);if(D.ui.partyHostId===r.id)refreshHost(live);
  };
  D.partyTest.hostCommand=hostCommand;D.partyTest.view=view;
  function localHero(id,r){var h=D.get(id);return h&&h.campaign&&h.campaign.key===key(r)?h:null;}
  function moneyAdd(h,n){if(!h||!Number.isFinite(h.money)||Math.abs(h.money+n)>Number.MAX_SAFE_INTEGER||h.money+n<0)return false;h.money+=n;h.ut=now();return true;}
  function refund(r,o){var c=D.get(o.command.hero);if(!c)return false;
    if(o.command.type==='purchase')return o.cost===0||Number.isFinite(o.cost)&&o.cost>=0&&moneyAdd(c,o.cost);
    if(o.restore&&o.command.bundle){var g=D.netGearRows(c).find(function(x){return x.g.uid===o.restore.uid;}),x=g&&g.g,b=o.command.bundle.root,prev=o.restore;
      if(x&&x.id===prev.id&&(x.slot||'')===(prev.slot||'')&&(x.car||'')===(prev.car||'')&&x.qty===prev.qty&&(x.left??null)===(prev.left??null)&&(x.cap||0)===(prev.cap||0)&&JSON.stringify(x.ov||null)===JSON.stringify(prev.ov||null)&&JSON.stringify(x.ench||null)===JSON.stringify(prev.ench||null)){
        x.qty+=b.qty;if(x.left!=null)x.left+=b.left||0;if(x.cap!=null)x.cap+=b.cap||0;c.ut=now();return true;}}
    return o.command.kind==='money'?moneyAdd(c,o.command.qty):place(c,o.command.bundle);
  }
  function localReady(r,c){var st=local(r,false),v=st&&st.view,a=api();return connected(r)&&v&&now()-(st.seenAt||0)<65000&&v.members.some(function(m){return m.did===a.selfDid()&&m.hero===c.id;});}
  function cachedFits(r,v,st,bs){if(!v||!st)return false;var u=cp(st.used);
    for(var i=0;i<bs.length;i++){var b=bs[i],sz=sizeOf(rootDef(b));if(v.expanded){if(st.caps[sz]!=null&&u[sz]+b.root.qty>st.caps[sz])return false;u[sz]+=b.root.qty;}else{u.kg+=weight(r,b);if(u.kg>st.kg+1e-8)return false;}}return true;
  }
  function queue(r,c,cmd){
    if(!localReady(r,c)){say('Нет актуального снимка или герой ещё не подтверждён мастером','err');return false;}
    var why='Операция не сохранена: перепроверьте количество и место';
    var done=write(function(){var h=localHero(c.id,r),l=local(r,true);if(!h||l.out.length>=100)return false;
      cmd=Object.assign({},cmd,{id:uid(),hero:h.id});var cost,restore;
      if(cmd.type==='purchase'){
        var it=D.gd(cmd.item);if(Number(r.masterBuild)<192||!h.locked||h.quillMode||!it){why='Покупка в сундук недоступна';return false;}
        cost=cmd.free?0:Number(it.p||0)*cmd.qty;cmd.bundles=purchaseBundles(cmd.item,cmd.qty,cmd.free);var sv=l.view&&l.view.storages.find(function(z){return z.id==='chest';});
        if(!purchaseValid(cmd)||!cachedFits(r,l.view,sv,cmd.bundles)){why='Покупка не помещается в сундук или слишком велика';return false;}
        if(!Number.isFinite(cost)||cost<0||!moneyAdd(h,-cost)){why='Недостаточно личных средств';return false;}
      }
      if(cmd.type==='deposit'){
        if(cmd.kind==='money'){if(!positive(cmd.qty)||!moneyAdd(h,-cmd.qty))return false;}
        else{var x=extract(h,cmd.item,cmd.qty,cmd.split===true);if(!x.bundle){why=x.why;return false;}cmd.bundle=x.bundle;if(cmd.split){var old=D.netGearRows(h).find(function(z){return z.g.uid===cmd.item;});if(old)restore=cp(old.g);}var st=l.view&&l.view.storages.find(function(z){return z.id===(cmd.storage||'chest');}),sz=sizeOf(rootDef(x.bundle));if(!st||l.view.expanded&&st.caps[sz]!=null&&st.used[sz]+x.bundle.root.qty>st.caps[sz]||!l.view.expanded&&st.used.kg+weight(r,x.bundle)>st.kg+1e-8){why='В сундуке нет свободного места';return false;}}
      }
      l.out.push({command:cmd,at:now(),status:'pending',cost:cost,restore:restore});return true;
    });
    if(!done){say(why,'err');return false;}
    if(api()&&api().heroChanged)api().heroChanged();D.partyTick(true);repaint();return true;
  }
  function validView(v,did){return obj(v)&&v.type==='view'&&v.me===did&&nonnegative(v.rev)&&nonnegative(v.money)&&Array.isArray(v.members)&&v.members.length<=300&&Array.isArray(v.storages)&&v.storages.length<=30&&v.storages.every(function(s){return obj(s)&&validId(s.id)&&obj(s.caps)&&obj(s.used)&&Array.isArray(s.items)&&s.items.every(function(e){return obj(e)&&validId(e.id)&&validBundle(e.bundle);});})&&Array.isArray(v.holds)&&v.holds.every(function(h){return obj(h)&&validId(h.id)&&h.did===did&&validId(h.hero)&&positive(h.qty)&&(h.kind==='money'||h.kind==='item'&&validBundle(h.bundle));})&&['receipts','requests','reserved','log'].every(function(k){return Array.isArray(v[k]);})&&['free','steward'].includes(v.mode);}
  var viewSaveError=Object.create(null);
  D.partyGuestMessage=function(r,v){
    var a=api();if(!a||!connected(r)||!validView(v,a.selfDid()))return;
    var old=local(r,false),past=old&&old.view;
    if(past&&past.rev>v.rev)return;
    var notices=[],personal=false;
    var ok=write(function(){var l=local(r,true),prev=l.view;
      // Receive receipts even on a repeated revision (may cover a different command).
      arr(v.receipts).forEach(function(rc){var o=l.out.find(function(x){return x.command.id===rc.id&&x.status==='pending';});if(!o||!obj(rc.result)||typeof rc.result.ok!=='boolean')return;
        if((o.command.type==='deposit'||o.command.type==='purchase')&&!rc.result.ok){if(refund(r,o)){l.out.splice(l.out.indexOf(o),1);personal=true;notices.push((o.command.type==='purchase'?'Покупка отклонена, деньги возвращены: ':'Внесение отклонено, имущество возвращено: ')+rc.result.why);}else{o.status='refund';o.why=rc.result.why;notices.push(o.command.type==='purchase'?'Покупка отклонена; деньги сохранены к возврату.':'Внесение отклонено; имущество сохранено к возврату. Освободите место.');}}
        else{l.out.splice(l.out.indexOf(o),1);var t=o.command.type,res=rc.result;
          if(t==='deliveryAck')return;
          if(!res.ok||res.status==='rejected')notices.push(res.why||'Операция отклонена');
          else if(t==='purchase')notices.push('Куплено в сундук: '+itemName(o.command.bundles[0])+' ×'+o.command.qty);
          else if(t==='deposit')notices.push('Внесено: '+(o.command.kind==='money'?D.mn(o.command.qty):itemName(o.command.bundle)+' ×'+o.command.qty));
          else if(t==='withdraw'&&res.status==='pending')notices.push('Запрос отправлен распорядителю');
          else if(t==='grant'&&o.command.to!==v.me||t==='approve'&&!v.requests.some(function(q){return q.id===o.command.request&&q.did===v.me;})||t==='reject')notices.push(t==='reject'?'Запрос отклонён':'Выдача подтверждена');
          // Immediate withdrawal is announced only on durable local receipt.
        }
      });
      v.holds.forEach(function(h){var d=l.delivery.find(function(x){return x.id===h.id;});if(!d){var c=localHero(h.hero,r),received=!!c&&(h.kind==='money'?moneyAdd(c,h.qty):place(c,h.bundle));d={id:h.id,hero:h.hero,received:received,at:now()};l.delivery.push(d);personal=personal||received;notices.push(received?'Получено: '+(h.kind==='money'?D.mn(h.qty):itemName(h.bundle)+' ×'+h.qty):'Нет места или персонаж недоступен. Имущество остаётся в сундуке.');}
        var ackId='ack-'+h.id;if(!l.out.some(function(o){return o.command.id===ackId;}))l.out.push({command:{type:'deliveryAck',id:ackId,hero:d.hero,hold:h.id,received:d.received},at:now(),status:'pending'});
      });
      // Notify steward of new pending requests and requesters of decisions.
      if(prev){v.requests.forEach(function(q){var last=prev.requests.find(function(x){return x.id===q.id;});if(q.status==='pending'&&(!last||last.status!=='pending'||prev.steward!==v.me||prev.mode!=='steward')&&v.steward===v.me&&v.mode==='steward')notices.push('Новый запрос имущества: '+q.name);if(last&&last.status!==q.status&&q.did===v.me&&q.status==='rejected'&&!(q.delivery&&l.delivery.some(function(d){return d.id===q.delivery&&!d.received;})))notices.push('Запрос отклонён: '+(q.why||q.name));});}
      else if(v.steward===v.me&&v.mode==='steward')v.requests.filter(function(q){return q.status==='pending';}).forEach(function(q){notices.push('Новый запрос имущества: '+q.name);});
      l.view=cp(v);l.seenAt=now();return true;
    },false);
    if(!ok){if(!viewSaveError[key(r)])say('Не удалось сохранить снимок имущества; повторим при связи','err');viewSaveError[key(r)]=true;return;}delete viewSaveError[key(r)];
    if(personal&&D.netCommandBarrier)D.netCommandBarrier();if(personal&&a.heroChanged)a.heroChanged();notices.forEach(function(n){say(n);});var shown=D.ui.partyShownReady,cur=D.cur(),readyChanged=shown&&cur&&shown.hero===cur.id&&shown.key===key(r)&&shown.ready!==!!(localReady(r,cur)&&(D.ui.tab!=='shop'||Number(r.masterBuild)>=192));if(!past||past.rev!==v.rev||past.logOffset!==v.logOffset||past.expanded!==v.expanded||JSON.stringify(past.members)!==JSON.stringify(v.members)||personal||notices.length||readyChanged)repaint();if(personal||notices.length)D.partyTick(true);
  };
  var sentAt=0,pollAt=0,inflight=false,lastSid=-1;
  D.partyTick=function(force){
    var a=api();if(!a||!a.state||a.state.role!=='guest'||!a.partySend||!a.campaigns)return;
    var r=a.campaigns().find(function(x){return x.code===a.state.code&&x.masterDid===a.state.masterDid;});if(!connected(r))return;
    if(lastSid!==a.state.sid){lastSid=a.state.sid;sentAt=pollAt=0;inflight=false;}
    if(inflight)return;var l=local(r,false),pending=l?l.out.filter(function(o){return o.status==='pending';}):[],n=now(),data;
    if(pending.length&&(force||n-sentAt>=8000)){sentAt=n;data={type:'cmd',command:pending[0].command};}
    else if(force||n-pollAt>=15000){pollAt=n;data={type:'get',ids:pending.map(function(o){return o.command.id;}).slice(0,100),offset:l&&l.offset||0};}
    if(!data)return;inflight=true;var sid=a.state.sid;Promise.resolve(a.partySend(r.masterDid,data)).catch(function(){}).then(function(){if(lastSid===sid)inflight=false;});
  };
  function recover(r,id){var ok=write(function(){var l=local(r,false),o=l&&l.out.find(function(x){return x.command.id===id&&x.status==='refund';});if(!o||!refund(r,o))return false;l.out.splice(l.out.indexOf(o),1);return true;});say(ok?'Имущество возвращено':'Нет места для возврата',ok?'ok':'err');if(ok&&api()&&api().heroChanged)api().heroChanged();repaint();}
  D.partyTest.local=local;D.partyTest.queue=queue;D.partyTest.refund=refund;D.partyTest.validView=validView;
  function btn(a,label,id,extra,disabled){return '<button type="button" class="btn bo sm" data-a="'+a+'" data-id="'+esc(id||'')+'" '+(extra||'')+(disabled?' disabled':'')+'>'+esc(label)+'</button>';}
  function inp(id,n,min,max){return '<input type="number" id="'+esc(id)+'" value="'+esc(String(n))+'" min="'+(min==null?0:min)+'"'+(max==null?'':' max="'+max+'"')+' step="1" style="width:108px;max-width:100%;min-width:0">';}
  function val(id){var el=document.getElementById(id);return el?el.value:'';}
  function qty(id){var n=Number(val(id));return positive(n)?n:0;}
  function options(list,id,selected){return '<select id="'+esc(id)+'" style="max-width:100%;min-width:0">'+list.map(function(o){return '<option value="'+esc(o[0])+'"'+(o[0]===selected?' selected':'')+'>'+esc(o[1])+'</option>';}).join('')+'</select>';}
  function fmtNum(n){return Math.round(n*100)/100;}
  function nameOfMember(v,id){var x=arr(v.members).find(function(m){return m.did===id;});return x?x.name:'Участник';}
  function actionExtra(kind,storage,other){return 'data-kind="'+kind+'" data-storage="'+esc(storage||'chest')+'"'+(other?' data-to="'+esc(other)+'"':'');}
  function statusLabel(q){return ({pending:'Ожидает решения',delivery:'Зарезервировано; ждёт получения',applied:'Получено',rejected:'Отклонено'})[q.status]||q.status;}
  function board(v,c,r,host,npc){
    if(!v)return '<div class="party-panel"><p>Общий инвентарь: ожидаем снимок от мастера b190 или новее.</p>'+btn('partyRefresh','Обновить','')+'</div>';
    var self=host||npc?MASTER:v.me,manage=host||npc||v.mode==='steward'&&v.steward===self,ready=host||npc||localReady(r,c),canGrant=manage&&!npc,rows=arr(v.storages),s='';
    s+='<div class="party-panel" data-layout-id="inventory-party-treasury"><h3>Общая казна: '+esc(D.mn(v.money))+'</h3>'+(v.reservedMoney?'<p class="sub">К выдаче зарезервировано '+esc(D.mn(v.reservedMoney))+'</p>':'')+'<p class="sub">'+(v.mode==='free'?'Свободный доступ':'Через распорядителя: '+esc(v.steward?nameOfMember(v,v.steward):'только мастер'))+' · '+(ready?'Доступно':'Офлайн / устаревшие сведения (только просмотр)')+'</p>';
    if(canGrant)s+='<label class="fld">Получатель для адресной выдачи'+options([['','Выберите участника']].concat(v.members.filter(function(m){return !!m.hero;}).map(function(m){return [m.did,m.name];})),'party-target','')+'</label>';
    s+='<div class="fr" style="flex-wrap:wrap;gap:6px">'+inp('party-money',1,1)+(host?btn('partyMasterAdd','Добавить деньги','',actionExtra('money'),false):btn('partyDeposit','Внести деньги','',actionExtra('money'),!ready))+(host?'':btn('partyWithdraw',v.mode==='steward'&&!manage?'Запросить деньги':'Получить деньги','',actionExtra('money'),!ready||!v.money))+(canGrant?btn('partyGrant','Выдать деньги','',actionExtra('money'),!ready||!v.money):'')+'</div></div>';
    rows.forEach(function(st){s+='<div class="party-panel" data-layout-id="inventory-party-store-'+esc(st.id)+'"><h3>'+esc(st.name)+'</h3><p class="sub">'+(v.expanded?SIZES.map(function(sz){return esc(D.sizeName(sz))+': '+fmtNum(st.used[sz])+' / '+(st.caps[sz]==null?'∞':st.caps[sz]);}).join(' · '):'Вес: '+fmtNum(st.used.kg)+' / '+st.kg+' кг')+'</p>';
      if(v.expanded?SIZES.some(function(sz){return st.caps[sz]!=null&&st.used[sz]>st.caps[sz];}):st.used.kg>st.kg)s+='<p class="sub">Лимит уменьшен: имеющиеся предметы сохранены, добавление сверх лимита запрещено.</p>';
      if(!st.items.length)s+='<p class="sub">Сундук пуст.</p>';
      st.items.forEach(function(e){var b=e.bundle,d=rootDef(b);s+='<div class="eqrow party-item"><div class="party-item-name"><span class="slotico">'+esc(d.icon||'📦')+'</span><div class="eqmain"><b>'+esc(itemName(b))+' <span class="party-count">×'+b.root.qty+'</span></b><small>'+esc(D.sizeName(sizeOf(d)))+(b.root.mag!=null?' · магазин '+b.root.mag:'')+(b.root.left!=null?' · осталось '+b.root.left:'')+(b.flat.length||arr(b.root.contents).length?' · с содержимым':'')+'</small></div></div><div class="party-item-actions"><input class="party-qty" type="number" aria-label="Количество" id="party-q-'+esc(e.id)+'" value="1" min="1" max="'+b.root.qty+'" step="1">'+(host?'':btn('partyWithdraw',v.mode==='steward'&&!manage?'Запросить':'Получить',e.id,actionExtra('item',st.id),!ready))+(canGrant?btn('partyGrant','Выдать',e.id,actionExtra('item',st.id),!ready):'')+btn('partyDetails','Описание',e.id,'data-storage="'+esc(st.id)+'"',false)+'</div></div>';});
      arr(v.reserved).filter(function(h){return h.kind==='item'&&h.storage===st.id;}).forEach(function(h){s+='<p class="sub">Зарезервировано: '+esc(h.name)+' ×'+h.qty+' · '+esc(nameOfMember(v,h.did))+'</p>';});
      if(host){s+='<div class="fld"><label>Добавить добычу из каталога</label>'+options([['','Выберите предмет']].concat(D.GEAR().map(function(g){return [g.id,g.n];})),'party-add-'+st.id,'')+'<div class="fr" style="flex-wrap:wrap">'+inp('party-addqty-'+st.id,1,1)+btn('partyMasterAdd','Добавить предмет',st.id,actionExtra('item',st.id),false)+'</div></div>';}
      s+='</div>';
    });
    if(c&&!host&&!npc){
      var localRow=local(r,false);if(localRow&&localRow.out.length){s+='<div class="party-panel"><h4>Операции на этом устройстве</h4>';localRow.out.forEach(function(o){var cmd=o.command;s+='<div class="row" style="flex-wrap:wrap"><span>'+esc(cmd.kind==='money'?D.mn(cmd.qty):cmd.bundle?itemName(cmd.bundle):cmd.bundles?itemName(cmd.bundles[0])+' ×'+cmd.qty:cmd.type)+' · '+esc(o.status==='refund'?'К возврату: '+o.why:'Ожидается подтверждение')+'</span>'+(o.status==='refund'?btn('partyRecover','Вернуть себе',cmd.id):'')+'</div>';});s+='</div>';}
    }
    s+='<div class="party-panel party-log"><button type="button" class="party-log-toggle" data-a="partyLogToggle" aria-expanded="'+(journalOpen(r,c,host)?'true':'false')+'">Запросы и журнал операций <span class="sub">('+v.logCount+')</span><span class="party-pending-count">Необработано: '+v.requests.filter(function(q){return q.status==='pending';}).length+'</span><span class="party-log-chevron">▾</span></button>';
    if(!journalOpen(r,c,host))return s+'</div>';
    s+='<h4>Запросы участников</h4>'+(v.requests.length?'':'<p class="sub">Нет запросов.</p>');
    v.requests.slice().reverse().forEach(function(q){s+='<div class="row" style="flex-wrap:wrap"><div class="rm" style="min-width:0"><b>'+esc(nameOfMember(v,q.did))+' · '+esc(q.name||q.kind)+' ×'+q.qty+'</b><small>'+esc(statusLabel(q))+(q.why?' · '+esc(q.why):'')+'</small></div>'+(manage&&q.status==='pending'?btn('partyDecision','Принять',q.id,'data-mode="approve"',!ready)+btn('partyDecision','Отклонить',q.id,'data-mode="reject"',!ready):'')+'</div>';});s+='<h4>Журнал операций</h4>';
    s+=(v.log.length?'':'<p class="sub">Операций пока нет.</p>');
    v.log.slice().reverse().forEach(function(l){s+='<div class="row"><div class="rm" style="min-width:0"><b>'+esc(l.actor)+' · '+esc(l.action)+'</b><small>'+esc(l.name)+' ×'+l.qty+(l.other?' → '+esc(l.other):'')+' · '+esc(new Date(l.at).toLocaleString('ru-RU'))+'</small></div></div>';});
    s+='<div class="fr" style="flex-wrap:wrap">'+btn('partyHistory','Новее','', 'data-delta="-80"',!v.logOffset)+btn('partyHistory','Старее','', 'data-delta="80"',v.logOffset+v.log.length>=v.logCount||!ready)+btn('partyRefresh','Обновить','', '',false)+'</div></div>';return s;
  }
  function journalKey(r,c,host){return JSON.stringify([host?'host':'sheet',r.id||key(r),c&&c.id||'']);}
  function journalOpen(r,c,host){return !!(D.ui.partyJournal&&D.ui.partyJournal[journalKey(r,c,host)]);}
  D.partyTest.board=board;
  function refreshHost(r,force){var el=document.getElementById('party-host-board');if(el&&D.ui.partyHostId===r.id){if(!force&&document.activeElement&&el.contains&&el.contains(document.activeElement)&&['INPUT','SELECT'].indexOf(document.activeElement.tagName)>=0)return;el.innerHTML=board(view(r,MASTER,[],D.ui.partyHostOffset||0),null,r,true);}}
  function current(){var h=hostRoom(D.ui.partyHostId),el=document.getElementById('party-host-board');if(h&&el&&canHost())return {r:h,host:true,c:null,v:view(h,MASTER,[],D.ui.partyHostOffset||0)};
    var c=D.cur(),n=npcRoom(c),r=n||heroRoom(c),l=!n&&r&&local(r,false);return r?{r:r,c:c,host:false,npc:!!n,v:n?view(n,MASTER,[],D.ui.partyNpcOffset||0):l&&l.view}:null;}
  function execute(ctx,cmd){if(!ctx)return false;if(ctx.npc&&(cmd.type==='deposit'||cmd.type==='withdraw')){var rr=npcTransfer(ctx.r,ctx.c,cmd);say(rr.ok?(cmd.type==='deposit'?'Внесено':'Получено'):rr.why,rr.ok?'ok':'err');repaint();return rr.ok;}if(ctx.host||ctx.npc){if(!canHost())return false;cmd.id=uid();var ret=hostCommand(ctx.r,MASTER,cmd);say(ret?(ret.ok&&ret.status!=='rejected'?'Изменения сохранены':ret.why):'Не удалось сохранить операцию',ret&&ret.ok&&ret.status!=='rejected'?'ok':'err');if(ret){if(ctx.npc)repaint();else refreshHost(hostRoom(ctx.r.id),true);}return !!(ret&&ret.ok);}return queue(ctx.r,ctx.c,cmd);}
  D.partyRulesHtml=function(r){var p=party(r),s=chest(p,'chest');return '<div class="net-campaign-rules"><h4>Общее имущество отряда</h4><p class="sub">Сундук и казна принадлежат кампании. Настройки не изменяют личные вещи героев.</p><div class="fld"><label>Доступ</label>'+options([['free','Свободный доступ'],['steward','Через распорядителя']],'party-mode',p.mode)+'</div><div class="fld"><label>Распорядитель</label>'+options([['','Не назначен (только мастер)']].concat(arr(r.players).map(function(x){return [x.did,actorName(r,x.did)];})),'party-steward',p.steward)+'</div><div class="fld"><label>Базовая вместимость, кг</label><input id="party-cap-kg" type="number" min="0" step="0.01" value="'+esc(String(s.kg))+'"></div><p class="sub">Расширенная вместимость (пусто — без ограничения)</p><div class="fg">'+SIZES.map(function(sz){return '<label class="fld">'+esc(D.sizeName(sz))+'<input id="party-cap-'+sz+'" type="number" min="0" step="1" value="'+(s.caps[sz]==null?'':s.caps[sz])+'"></label>';}).join('')+'</div><div class="net-campaign-actions">'+btn('partySettings','Сохранить настройки имущества',r.id)+'</div></div>';};
  A.partySettings=function(id){if(!canHost())return;var r=hostRoom(id);if(!r)return;var caps={};SIZES.forEach(function(sz){var v=val('party-cap-'+sz);caps[sz]=v===''?null:Number(v);});var ret=hostCommand(r,MASTER,{id:uid(),type:'settings',mode:val('party-mode'),steward:val('party-steward'),kg:val('party-cap-kg')===''?-1:Number(val('party-cap-kg')),caps:caps});say(ret&&ret.ok?'Настройки имущества сохранены':ret?ret.why:'Не удалось сохранить','i');if(ret&&ret.ok)A.netcampaignrules(id);};
  A.partyHostOpen=function(id,el){if(!canHost())return;var r=hostRoom(id);if(!r)return;var keep=!!(el&&el.dataset.back==='1'&&D.ui.partyHostId===id);D.ui.partyHostId=id;if(!keep)D.ui.partyHostOffset=0;
    var html=D.mh('Имущество · '+r.name,'<div id="party-host-board">'+board(view(r,MASTER,[],D.ui.partyHostOffset),null,r,true)+'</div>',btn('netnoticereturn','Закрыть',''));
    if(D.partyHostModal)D.partyHostModal(html,keep);else D.modal(html);};
  A.partyMode=function(id,el){D.ui.partyOpen=el.dataset.v==='party';D.ui.partyHeroId=id;D.ui.partyHostId='';D.ui.partyNpcOffset=0;D.render(true);if(D.ui.partyOpen)D.partyTick(true);};
  var oldBag=D.tabs.bag.f;
  D.tabs.bag.f=function(c,d){var n=npcRoom(c),r=n||heroRoom(c);if(!r){D.ui.partyShownReady=null;return oldBag(c,d);}D.ui.partyShownReady=n?null:{hero:c.id,key:key(r),ready:!!localReady(r,c)};var open=D.ui.partyOpen&&D.ui.partyHeroId===c.id,tab='<div class="chs" data-layout-id="inventory-party-tabs"><button class="ch'+(!open?' on':'')+'" data-a="partyMode" data-id="'+esc(c.id)+'" data-v="personal">Личный инвентарь</button><button class="ch'+(open?' on':'')+'" data-a="partyMode" data-id="'+esc(c.id)+'" data-v="party">Общий инвентарь</button></div>';var l=!n&&local(r,false);return tab+(open?board(n?view(n,MASTER,[],D.ui.partyNpcOffset||0):l&&l.view,c,r,false,!!n):oldBag(c,d));};
  A.partyDeposit=function(id,el){var x=current(),kind=el.dataset.kind;if(!x||x.host)return;execute(x,{type:'deposit',kind:kind,qty:qty(kind==='money'?'party-money':'party-ownqty-'+id),item:id,storage:'chest'});};
  A.partyWithdraw=function(id,el){var x=current(),kind=el.dataset.kind;if(!x||x.host)return;execute(x,{type:'withdraw',kind:kind,qty:qty(kind==='money'?'party-money':'party-q-'+id),item:id,storage:el.dataset.storage});};
  A.partyGrant=function(id,el){var x=current(),kind=el.dataset.kind;if(!x)return;execute(x,{type:'grant',kind:kind,to:val('party-target'),qty:qty(kind==='money'?'party-money':'party-q-'+id),item:id,storage:el.dataset.storage});};
  A.partyMasterAdd=function(id,el){var x=current(),kind=el.dataset.kind;if(!x||!x.host)return;var q=qty(kind==='money'?'party-money':'party-addqty-'+id),b=kind==='item'?makeBundle(val('party-add-'+id),q):null;if(kind==='item'&&!b){say('Выберите предмет и допустимое количество','err');return;}execute(x,{type:'add',kind:kind,qty:q,bundle:b,storage:el.dataset.storage});};
  A.partyDecision=function(id,el){var x=current();if(x)execute(x,{type:el.dataset.mode,request:id});};
  A.partyRecover=function(id){var x=current();if(x&&!x.host)recover(x.r,id);};
  A.partyRefresh=function(){var x=current();if(x&&x.host)refreshHost(x.r);else if(x&&x.npc)repaint();else D.partyTick(true);};
  A.partyHistory=function(id,el){var x=current();if(!x)return;var offset=Math.max(0,(x.v&&x.v.logOffset||0)+Number(el.dataset.delta));if(x.host){D.ui.partyHostOffset=offset;refreshHost(x.r,true);}else if(x.npc){D.ui.partyNpcOffset=offset;repaint();}else{var l=local(x.r,true);l.offset=offset;D.partyTick(true);}};
  A.partyLogToggle=function(){var x=current();if(!x)return;var map=D.ui.partyJournal||(D.ui.partyJournal={}),k=journalKey(x.r,x.c,x.host);map[k]=!map[k];if(x.host)refreshHost(x.r,true);else repaint();};
  // Existing personal inventory destination controls call this one operation.
  D.inventoryCommit=function(fn){var ok=write(function(){var r=fn();if(r===false)return false;if(D.npcSyncCombat)D.npcSyncCombat();if(D.netRoundReconcile)D.netRoundReconcile();if(D.npcSyncCombat)D.npcSyncCombat();return true;},false);if(ok){D.ui.saved=now();if(api()&&api().battleChanged)api().battleChanged();}return ok;};
  D.partyShopOption=function(c){var n=npcRoom(c),r=n||heroRoom(c);if(!r||!c.locked||c.quillMode)return '';var ready=n||Number(r.masterBuild)>=192&&localReady(r,c);D.ui.partyShownReady=n?null:{hero:c.id,key:key(r),ready:!!ready};return '<option value="party:chest"'+(ready?'':' disabled')+'>Сундук отряда'+(ready?'':' · недоступно')+'</option>';};
  D.partyShopPending=function(c){var r=heroRoom(c),l=r&&local(r,false),rows=l&&l.out.filter(function(o){return o.command.hero===c.id&&o.command.type==='purchase';});if(!rows||!rows.length)return '';var pending=rows.filter(function(o){return o.status==='pending';}),refunds=rows.length-pending.length,cost=pending.reduce(function(n,o){return n+(o.cost||0);},0);return '<p class="sub party-shop-pending">'+(pending.length?'Покупки в сундук ожидают решения: '+pending.length+' · зарезервировано '+esc(D.mn(cost)):'')+(refunds?' · Возврат средств: '+refunds+' (см. общий инвентарь)':'')+'</p>';};
  D.partyShopBuy=function(c,id,q,free){var n=npcRoom(c),r=n||heroRoom(c);if(!r){say('Кампания недоступна','err');return false;}var cmd={type:'purchase',kind:'item',item:id,qty:q,free:!!free,storage:'chest'};if(n){var ret=npcTransfer(r,c,cmd);say(ret.ok?'Куплено в сундук':ret.why,ret.ok?'ok':'err');return ret.ok;}return queue(r,c,cmd);};
  D.partySplit=function(c,id,q){var x=moveContext(c,id);if(!x)return false;return execute(x,{type:'deposit',kind:'item',qty:q,item:id,storage:'chest',split:true});};
  D.partyMoveOption=function(c,g){
    var n=npcRoom(c),r=n||heroRoom(c),row=r&&D.netGearRows(c).find(function(x){return x.g===g;});
    if(!row||depositWhy(c,row))return '';
    var ready=n||localReady(r,c);
    return '<option value="party:chest"'+(ready?'':' disabled')+'>Сундук отряда'+(ready?'':' · офлайн')+'</option>';
  };
  function moveContext(c,id){var n=npcRoom(c),r=n||heroRoom(c);return r?{r:r,c:c,npc:!!n,host:false,row:D.netGearRows(c).find(function(x){return x.g.uid===id;})}:null;}
  D.partyMove=function(c,id){
    var x=moveContext(c,id),why=x&&depositWhy(c,x.row);if(!x||why){say(why||'Кампания недоступна','err');repaint();return;}
    var g=x.row.g,it=D.gd(g.id),full=!splitOK(g,it,1,descendants(c,g).length);
    if(g.qty===1){if(execute(x,{type:'deposit',kind:'item',qty:g.qty,item:id,storage:'chest'})){D.mc();repaint();}else repaint();return;}
    repaint();D.ui.partyMove={hero:c.id,room:x.r.id||key(x.r),item:id};
    D.modal(D.mh('В сундук отряда: '+D.itemOf(c,g).n,'<label class="fld">Количество (до '+g.qty+')'+inp('party-move-qty',g.qty,full?g.qty:1,g.qty)+'</label>'+(full?'<p class="sub">Эта запись переносится только целиком (заряды или содержимое).</p>':''),btn('partyMoveCommit','Переместить',id)+btn('partyMoveCancel','Отмена','')));
  };
  A.partyMoveCommit=function(id){var m=D.ui.partyMove,c=D.cur(),x=c&&moveContext(c,id);
    if(!m||!x||m.hero!==c.id||m.item!==id||m.room!==(x.r.id||key(x.r))){say('Персонаж или кампания изменились','err');return;}
    if(execute(x,{type:'deposit',kind:'item',qty:qty('party-move-qty'),item:id,storage:'chest'})){D.ui.partyMove=null;D.mc();repaint();}
  };
  A.partyMoveCancel=function(){D.ui.partyMove=null;D.mc();repaint();};
  A.partyDetails=function(id,el){var x=current(),st=x&&x.v&&x.v.storages.find(function(s){return s.id===el.dataset.storage;}),row=st&&st.items.find(function(e){return e.id===id;});if(!row)return;var b=row.bundle,html=D.mh('Предмет: '+itemName(b),allRows(b).map(function(g){var d=D.itemOf(null,g,function(id){return defOf(b,id);});return '<div class="row"><div class="rm"><b>'+esc(d.n)+' ×'+g.qty+'</b><small>'+esc([d.dmg,d.rg,d.w!=null?d.w+' кг':'',d.d,d.note,g.ov&&g.ov.note!==d.note&&g.ov.note,g.mag!=null?'магазин '+g.mag:'',g.left!=null?'остаток '+g.left:'',g.ench&&g.ench.perm&&g.ench.perm.name].filter(Boolean).join(' · '))+'</small></div></div>';}).join(''),x.host?btn('partyHostOpen','Назад к сундуку',x.r.id,'data-back="1"'):btn('mclose','Закрыть',''));if(x.host&&D.partyHostModal)D.partyHostModal(html,true);else D.modal(html);};
})();
