/* Дневник Авантюриста · Deluxe — приложение 5: окно мастера, порядок хода, бестиарий, генераторы */
(function () {
  'use strict';
  var D = (window.SW = window.SW || {});
  var esc = D.esc, ic = D.ic, dl = D.dl, cl = D.cl, cp = D.cp;
  var A = D.act;

  /* ---------- карты ---------- */
  D.drawCard = function () {
    return Math.random() < 2 / 54 ? { j: true } : { r: D.CARDS[Math.floor(Math.random() * 13)], s: Math.floor(Math.random() * 4) };
  };
  D.cardVal = function (cd) {
    if (!cd) return -1;
    if (cd.j) return 100;
    var order = { '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8, '9': 9, '10': 10, 'В': 11, 'Д': 12, 'К': 13, 'Т': 14 };
    return (order[cd.r] || 0) * 4 + (3 - cd.s);
  };
  D.cardLabel = function (cd) { return cd.j ? 'Джокер' : cd.r + D.SUITS[cd.s]; };
  // b205: one finite physical deck, stable identities 0..53 (two distinct Jokers).
  D.initCard=function(id){return id>=52?{j:true}:{r:D.CARDS[Math.floor(id/4)],s:id%4};};
  D.initEdges=function(c){return ['quick','levelHeaded','improvedLevelHeaded'].filter(function(k){return c&&D.hs(c,k);});};
  function initShuffle(ids,rng){for(var i=ids.length-1;i>0;i--){var n=Math.floor((rng||Math.random)()*(i+1)),x=ids[i];ids[i]=ids[n];ids[n]=x;}return ids;}
  D.initDeck=function(rng){return {v:1,pool:initShuffle(Array.from({length:54},function(_,i){return i;}),rng),discard:[],hands:[],joker:false,round:1};};
  D.initDeckValid=function(d){
    if(!d||d.v!==1||!Array.isArray(d.pool)||!Array.isArray(d.discard)||!Array.isArray(d.hands)||typeof d.joker!=='boolean'||!Number.isSafeInteger(d.round)||d.round<1)return false;
    var keys=new Set(),ids=d.pool.concat(d.discard);
    for(var h of d.hands){if(!h||typeof h.key!=='string'||keys.has(h.key)||!Array.isArray(h.drawn)||!h.drawn.includes(h.best)||typeof h.confirmed!=='boolean')return false;keys.add(h.key);ids=ids.concat(h.drawn);}
    return ids.length===54&&new Set(ids).size===54&&ids.every(function(x){return Number.isInteger(x)&&x>=0&&x<54;});
  };
  D.initHand=function(d,k){return D.initDeckValid(d)?d.hands.find(function(h){return h.key===k;}):null;};
  D.initDraw=function(d,k,edges,confirm,minimumRank){
    if(!D.initDeckValid(d)||typeof k!=='string')return null;
    var old=D.initHand(d,k);if(old){if(confirm)old.confirmed=true;return old;}
    var n=edges.includes('improvedLevelHeaded')?3:edges.includes('levelHeaded')?2:1,drawn=[],pool=d.pool.slice(),best=null;
    function take(){if(!pool.length)return false;var x=pool.pop();drawn.push(x);if(best===null||D.cardVal(D.initCard(x))>D.cardVal(D.initCard(best)))best=x;return true;}
    for(var i=0;i<n;i++)if(!take())return null;
    var minimum=Math.max(edges.includes('quick')?16:0,minimumRank===8?24:0);
    while(best<minimum){if(!take())return null;}
    var hand={key:k,drawn:drawn,best:best,confirmed:!!confirm};
    d.pool=pool;d.hands.push(hand);if(drawn.some(function(x){return x>=52;}))d.joker=true;return hand;
  };
  D.initDeckAdvance=function(d,held,rng){
    if(!D.initDeckValid(d))return false;
    var keep=[];d.hands.forEach(function(h){if(held.includes(h.key)&&h.best<52){d.discard.push.apply(d.discard,h.drawn.filter(function(x){return x!==h.best;}));keep.push({key:h.key,drawn:[h.best],best:h.best,confirmed:true});}else d.discard.push.apply(d.discard,h.drawn);});
    d.hands=keep;if(d.joker){d.pool=initShuffle(d.pool.concat(d.discard),rng);d.discard=[];}d.joker=false;d.round++;return true;
  };
  D.initDeckRecycle=function(d,rng){if(!D.initDeckValid(d)||!d.discard.length)return false;d.pool=initShuffle(d.pool.concat(d.discard),rng);d.discard=[];return true;};
  D.initHandText=function(h){return h?h.drawn.map(function(x){return D.cardLabel(D.initCard(x));}).join(' / ')+' → '+D.cardLabel(D.initCard(h.best)):'';};
  D.mobilityOrderHtml266=function(m,id,code,ready=true){
    if(!m)return '';
    const notes=[];
    if(m.quickness)notes.push(m.quickness===2?'Проворство · карта 8+':'Проворство');
    if(m.run)notes.push(m.run===2?'Бег · без штрафа':'Бег объявлен');
    else if(m.speed)notes.push(m.speed===2?'Ускорение · бег свободный':'Ускорение');
    if(m.wait)notes.push('Ожидает результат действия');
    const button=m.canRun&&ready?'<button class="btn bo xs" data-a="statblockRun266" data-id="'+esc(id)+'"'+
      (code?' data-code="'+esc(code)+'"':'')+'>Объявить бег</button>':'';
    return '<span class="sub">'+esc(notes.join(' · '))+'</span>'+button;
  };
  function miniCard(cd, id) {
    var e=D.find(D.S.gm.combat,id),h=e&&(e.combatRoomId||e.netRef||e.npcRef?D.netRoundChoice&&D.netRoundChoice(e):D.S.gm.initiative&&D.initHand(D.S.gm.initiative,D.gmGroupKey(e)));
    if(h&&!h.confirmed)return '<button class="btn bo sm" data-a="gcard" data-id="'+esc(id)+'">'+esc(D.initHandText(h))+' · Подтвердить</button>';

    if (!cd) return '<button class="minicard" data-a="gcard" data-id="' + id + '" title="Тянуть карту"><span class="r" style="color:#8a6a30">?</span></button>';
    if (cd.j) return '<button class="minicard jok" data-a="gcard" data-id="' + id + '"><span class="r" style="font-size:10px">ДЖОКЕР</span><span class="s">🃏</span></button>';
    return '<button class="minicard ' + ((cd.s === 2 || cd.s === 1) ? 'red' : '') + '" data-a="gcard" data-id="' + id + '">' +
      '<span class="r">' + cd.r + '</span><span class="s">' + D.SUITS[cd.s] + '</span></button>';
  }

  /* ---------- боец ---------- */
  D.gmMake = function (name, player, mid, wild, fromChar) {
    var e = {
      id: D.uid(), name: name || 'Без имени', player: player || '', mid: mid || '', fromChar: fromChar || '',
      card: null, wo: 0, fa: 0, sh: false, ben: wild ? 3 : 0, states: [], wild: !!wild, dead: false,
      side: fromChar ? 'hero' : 'foe', ico: '', edges: [], tr: [], feat: null,
      at: { agility: 6, smarts: 4, spirit: 4, strength: 6, vigor: 6 }, sk: [],
      par: 5, tgh: 5, pace: 6, arm: 0, size: 0, sp: '', pw: [], ge: [],
      atk: [{ n: 'Атака', sk: 'fighting', dmg: 'Сила+d6' }],
      dmg: { u: 12, ap: 0 }, log: []
    };
    if (mid) {
      var m = D.mon(mid);
      if (m) {
        e.at = {};
        D.AT.forEach(function (a) { e.at[a.id] = D.mAtv(m, a.id); });
        e.sk = Object.keys(m.sk || {}).map(function (k) { return { n: D.SK[k] ? D.SK[k].n : k, v: m.sk[k] }; });
        e.par = m.par; e.tgh = m.tgh; e.pace = m.pace; e.arm = m.arm || 0;
        e.size = m.size || 0; e.sp = m.sp || ''; e.ico = m.ico || '';
        e.atk = cp(m.atk || [{ n: 'Атака', sk: 'fighting', dmg: 'Сила+d6' }]);
        e.pw = m.pw ? cp(m.pw) : [];
        e.ge = m.ge ? cp(m.ge) : [];
        e.tr = m.tr ? cp(m.tr) : [];
        var mt = D.mtype(m.t);
        if (mt) mt.tr.forEach(function (t) { if (e.tr.indexOf(t) < 0) e.tr.push(t); });
        e.wild = wild || !!m.wild;
        e.ben = e.wild ? 3 : 0;
        if (m.t === 'ally' || m.t === 'summon') e.side = 'hero';
        e.name = name || m.n;
      }
    }
    if (fromChar) {
      var c = D.get(fromChar);
      if (c) {
        var d = D.dv(c);
        e.at = cp(c.at);if(D.heroSize269?.(c).delta)e.at.strength=D.atBase(c,'strength');
        e.sk = D.allSkillIds(c).filter(function (id) { return D.sv(c, id) > 0; })
          .map(function (id) { return { n: D.skName(c, id), v: D.skTot(c, id) }; });
        e.par = d.parry; e.tgh = d.tough; e.pace = d.pace; e.arm = d.arm; e.size = d.size;
        e.sp = c.concept || ''; e.wild = true; e.ben = c.res.ben; e.ico = c.emb;
        e.wo = c.res.wo; e.fa = c.res.fa; e.sh = c.res.sh; e.states = cp(c.states);
        e.pw = c.pw.map(function (p) { return p.id; });
        e.edges = c.ed.filter(function (x) {
          var f = D.ed(x.id);
          return f && f.c === 'Боевые';
        }).map(function (x) { return x.id; });
        e.atk = D.hands(c).list.map(function (x) {
          return { n: x.i.n, sk: D.weaponSkill(x.i), dmg: String(x.i.dmg || 'Сила+d4').replace(/str/g, 'Сила') };
        });
        if (!e.atk.length) e.atk = [{ n: 'Кулаки', sk: 'fighting', dmg: 'Сила' }];
        e.name = name || c.name || 'Герой';
        e.dmg.u = 12;
      }
    }
    return e;
  };
  D.gmAdd=function(name,player,mid,wild,fromChar){
    var e=D.gmMake(name,player,mid,wild,fromChar);e.combatRoomId=D.netBattleRoomId&&D.netBattleRoomId()||'';D.S.gm.combat.push(e);D.save();return e;
  };

  /* b163: independent combatants, optional common initiative card. */
  D.gmGroupKey=function(e){if(D.mobilityOwnCard266?.(e))return 'e:'+e.id;var owner=D.netAllyTurnKey&&D.netAllyTurnKey(e);if(owner)return owner;return e&&e.initGroup?'g:'+e.initGroup:'e:'+(e&&e.id);};
  D.gmSameTurn=function(e,active){return !!(e&&active&&!e.dead&&!active.dead&&D.gmGroupKey(e)===D.gmGroupKey(active));};
  D.gmCluster=function(list){
    var groups=new Map(),dead=[];
    list.forEach(function(e){if(e.dead){dead.push(e);return;}var k=D.gmGroupKey(e);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(e);});
    list.splice(0,list.length,...Array.from(groups.values()).flat(),...dead);
  };
  D.gmSetCard=function(e,card){
    D.S.gm.combat.forEach(function(x){if(x===e||(!x.dead&&!e.dead&&D.gmSameTurn(x,e)))x.card=cp(card);});
  };
  D.gmBulkAdd=function(name,player,mid,wild,count,group){
    if(!Number.isInteger(count)||count<1||count>30)return [];
    var list=D.S.gm.combat,added=[],gid=group&&count>1?D.uid():'';
    var used=new Set(list.map(function(e){return e.name;})),number=1;
    for(var i=0;i<count;i++){
      var label=name;
      if(count>1){do{label=name+' '+number++;}while(used.has(label));}
      var e=D.gmMake(label,player,mid,wild,'');e.combatRoomId=D.netBattleRoomId&&D.netBattleRoomId()||'';if(gid){e.initGroup=gid;e.initGroupName=name;}
      used.add(label);added.push(e);
    }
    list.push.apply(list,added);D.save();return added;
  };
  A.gdetach=function(id){
    var e=D.find(D.S.gm.combat,id);if(!e||!e.initGroup)return;if(e.card&&(D.S.gm.initiative||D.netRoundChoice&&D.netRoundChoice(e))){D.toast('Разделяйте группу на новой подготовке без карты','i');return;}
    delete e.initGroup;delete e.initGroupName;D.save();D.render(true);
  };
  A.gbgroup=function(id){
    var m=D.mon(id);if(!m)return;
    D.modal(D.mh('Добавить противников · '+m.n,'<div class="fg"><div class="fld"><label>Количество (1–30)</label><input id="gb-count" type="number" min="1" max="30" value="3"></div><div class="fld"><label>Инициатива</label><select id="gb-init"><option value="group">Общая карта</option><option value="solo">Отдельные карты</option></select></div></div>','<button class="btn bo" data-a="mclose">Отмена</button><button class="btn bg" data-a="gbgroupok" data-id="'+esc(id)+'">В бой</button>'));
  };
  A.gbgroupok=function(id){
    var m=D.mon(id),n=Number(D.val('gb-count'));if(!m||!Number.isInteger(n)||n<1||n>30){D.toast('Введите от 1 до 30 бойцов','err');return;}
    D.gmBulkAdd(m.n,'',id,false,n,D.val('gb-init')==='group');D.mc();D.ui.gmTab='combat';D.render(true);
  };

  /* ---------- индивидуальный счётчик урона бойца ---------- */
  function damageFold250(id,body){
    return D.foldBlock('damage250:'+id,'Счётчик урона',body,false,'','dmgbox-full damage-fold250').replace('<summary>','<summary><span class="damage-icon250">'+ic('target')+'</span>');
  }
  function compactState250(wo,fa,sh,labels,cap){
    return '<div class="gder gstate-count250">Раны <b>'+esc(wo??0)+(cap?'/'+cap:'')+'</b> · Усталость <b>'+esc(fa??0)+'</b>'+(sh?' · <b class="r">ШОК</b>':'')+'</div>'+
      ((labels||[]).length?'<div class="gstatechips250">'+labels.map(x=>'<span class="b">'+esc(x)+'</span>').join('')+'</div>':'');
  }
  function gmDmgBox(e) {
    var res = D.calcDamage(e.dmg && e.dmg.u != null ? e.dmg.u : 12, D.gmTough269?D.gmTough269(e):e.tgh || 4,
      (e.dmg && e.dmg.ap) || 0, e.arm || 0, D.isShaken(e));
    var log = (e.log || []).slice(0, 3);
    return damageFold250(e.id,'<div class="dmgbox" style="padding:9px">' +
      '<div class="fr" style="margin:6px 0 0;gap:6px">' +
      '<label class="sub" style="flex:1;min-width:70px">Урон<input type="number" data-c="gdu" data-id="' + e.id +
      '" value="' + (e.dmg && e.dmg.u != null ? e.dmg.u : 12) + '" style="width:100%;padding:5px 7px"></label>' +
      '<label class="sub" style="flex:1;min-width:70px">ББ<input type="number" data-c="gdap" data-id="' + e.id +
      '" value="' + ((e.dmg && e.dmg.ap) || 0) + '" style="width:100%;padding:5px 7px"></label>' +
      '<label class="sub" style="flex:1;min-width:70px">Стойк. (база)<input type="number" data-c="gdt" data-id="' + e.id +
      '" value="' + (e.tgh || 4) + '" style="width:100%;padding:5px 7px"></label></div>' +
      '<div class="out" style="font-size:11.5px;margin-top:6px">' +
      '<b style="color:' + (res.hit ? 'var(--r2)' : 'var(--fa)') + '">' + (res.hit ? 'Пробил' : 'Не пробил') + '</b> · ' +
      esc(res.text) + '</div>' +
      '<div class="fr" style="margin:7px 0 0;gap:5px">' +
      '<button class="btn bd sm" data-a="gdapply" data-id="' + e.id + '">' + ic('drop') + ' Применить</button>' +
      '<button class="btn bo sm" data-a="gdsoak" data-id="' + e.id + '">' + ic('shield') + ' Впитать</button>' +
      '<button class="btn bh sm" data-a="gdclear" data-id="' + e.id + '">Сброс</button></div>' +
      (log.length ? '<div class="bds" style="margin-top:6px">' + log.map(function (l) {
        return '<span class="b r" style="font-size:9px">' + esc(l) + '</span>';
      }).join('') + '</div>' : '') + '</div>');
  }
  function gmWounds(e) {
    var cap = e.wild ? 3 : 1, wo = e.wo || 0, fa = e.fa || 0, i;
    var h = '<div class="gw"><div class="gwcol"><span>Усталость</span><div class="wicons">';
    for (i = 2; i >= 1; i--) {
      h += '<button class="wic' + (i <= fa ? ' ff' : '') + '" style="width:20px;height:20px" data-a="gfa" data-id="' + e.id +
        '" data-n="' + i + '">' + ic('zz') + '</button>';
    }
    h += '</div></div><div class="gwcol"><span>При смерти</span>' +
      '<button class="wic sk' + ((wo > cap || fa > 2) ? ' f' : '') + '" style="width:24px;height:24px" data-a="gdying" data-id="' + e.id + '">' +
      ic('skull') + '</button></div><div class="gwcol"><span>Раны</span><div class="wicons">';
    for (i = 1; i <= cap; i++) {
      h += '<button class="wic' + (i <= wo ? ' f' : '') + '" style="width:20px;height:20px" data-a="gwo" data-id="' + e.id +
        '" data-n="' + i + '">' + ic('drop') + '</button>';
    }
    h += '</div></div></div>';
    var pen = Math.min(wo, 3) + Math.min(fa, 2);
    return h + (pen ? '<div class="wpen2">штраф −' + pen + '</div>' : '')+(D.gmWoundAgeHtml257?D.gmWoundAgeHtml257(e):'');
  }

  /* ---------- R22: сворачивание карточек бойцов (только вид) ----------
     Состояние в localStorage 'sw.gm.cardCollapse' = {"<id>":true}. Мусор/невалидный
     JSON → {} (все карточки развёрнуты). Тело .gbody гасит CSS (style-add.css). */
  var GCC_KEY = 'sw.gm.cardCollapse';
  function gccRead() {
    var o = null;
    try { o = JSON.parse(localStorage.getItem(GCC_KEY) || '{}'); } catch (e) { o = null; }
    if (!o || typeof o !== 'object' || Object.prototype.toString.call(o) === '[object Array]') o = {};
    return o;
  }
  function gccHas(id) { var o = gccRead(); return o[id] !== false; }
  function gccWrite(o) { try { localStorage.setItem(GCC_KEY, JSON.stringify(o)); } catch (e) { } }
  /* тап по .ghead сворачивает/разворачивает карточку. Без перерисовки:
     только класс на .gcard, чтобы не терять позицию скролла и порядок боя. */
  A.gfold = function (id, el, ev) {
    var t = ev && ev.target;
    /* кнопки шапки (.gtools), ручка перетаскивания (.grip) и мини-карта не сворачивают */
    if (t && t.closest && (t.closest('.gtools') || t.closest('.grip') || t.closest('.minicard'))) return;
    var card = (el && el.closest) ? el.closest('.gcard') : null;
    if (!card) return;
    var k = card.dataset.gcard || id;
    if (!k) return;
    var o = gccRead();
    o[k] = !gccHas(k);
    gccWrite(o);
    card.classList.toggle('collapsed', !!o[k]);
    if (el.setAttribute) el.setAttribute('aria-expanded', o[k] ? 'false' : 'true');
    if (D.SND) D.SND.play('tab');
  };

  /* ---------- R28: «Мёртв / Оживить» ----------
     В данных бойца меняется только флаг e.dead: статы, раны, карта и лог
     остаются как были. Мёртвый уезжает в конец порядка хода (устойчивый
     порядок внутри групп), карточка гасится и сворачивается — класс .dead
     плюс запись в 'sw.gm.cardCollapse', а сам боец исключается из
     «Следующего хода», «Раздать всем» и «По картам» (A.gnext/A.gmdeal/A.gmsort).
     Повторный клик оживляет: карточка снова развёрнута, но остаётся в конце
     списка — прежнюю позицию не восстанавливаем. */
  A.gdead = function (id) {
    var list = D.S.gm.combat, e = D.find(list, id);
    if (!e) return;
    var turnId = list[D.S.gm.turn || 0] ? list[D.S.gm.turn || 0].id : '';
    e.dead = !e.dead;
    if(!e.dead&&e.autoDead){delete e.autoDead;e.wo=Math.min(e.wo||0,1);e.fa=Math.min(e.fa||0,2);e.states=(e.states||[]).filter(function(k){return k!=='dying';});}
    if(!e.dead&&e.initGroup){var peer=list.find(function(x){return x!==e&&D.gmSameTurn(x,e);});if(peer)e.card=cp(peer.card||null);}
    var alive = [], gone = [];
    list.forEach(function (x) { (x.dead ? gone : alive).push(x); });
    list.length = 0;
    Array.prototype.push.apply(list, alive.concat(gone));D.gmCluster(list);
    var o = gccRead();
    if (e.dead) o[e.id] = true; else delete o[e.id];
    gccWrite(o);
    /* активный ход держим на прежнем бойце; если он же и выбыл — на первом живом */
    var idx = -1;
    list.forEach(function (x, k) { if (x.id === turnId) idx = k; });
    if (idx < 0 || list[idx].dead) {
      idx = -1;
      for (var k = 0; k < list.length; k++) if (!list[k].dead) { idx = k; break; }
      if (idx < 0) idx = 0;
    }
    D.S.gm.turn = idx;
    D.save(); D.SND.play(e.dead ? 'down' : 'ok'); D.render(true);
    D.toast(e.dead ? e.name + ' выбывает из боя' : e.name + ' возвращается в бой', e.dead ? 'i' : 'ok');
  };

  /* R23: тап по заголовку-шеврону или по самому абзацу описания сворачивает /
     разворачивает описание боя. Без D.render — только класс .fold (CSS прячет
     лишние строки), состояние пишется в localStorage. */
  A.gcdesc = function () {
    var p = document.getElementById('gc-hint'), b = document.getElementById('gc-hint-t');
    if (!p) return;
    var open = !p.classList.toggle('fold');
    p.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (b) {
      b.classList.toggle('fold', !open);
      b.setAttribute('aria-expanded', open ? 'true' : 'false');
      b.setAttribute('title', open ? 'Свернуть описание' : 'Показать описание');
    }
    try { localStorage.setItem(GCH_KEY, open ? '1' : '0'); } catch (e) { }
  };

  D.netBattleMini=function(e,compact){
    var info=D.netBattleInfo&&D.netBattleInfo(e),s=info&&info.stats,prof=info&&D.netProfile&&D.netProfile(info.player.heroProfile);
    if(!s)return '<span class="sub">Снимок недоступен</span>';
    function dieText(v){var m=String(v||'').match(/^d(4|6|8|10|12)([+-]\d+)?$/i);return m?D.die(+m[1],'',26,Number(m[2]||0)):'<b>'+esc(v||'—')+'</b>';}
    return '<div class="gats">'+D.AT.map(function(a){return '<span class="gat">'+dieText(s.attrs[a.id])+'<i>'+esc(a.n.slice(0,3))+'</i></span>';}).join('')+'</div>'+
      '<div class="gder">Скор <b>'+s.pace+'</b> · Парир <b>'+s.parry+'</b> · Стойк <b>'+s.tough+(s.armor?' ('+s.armor+')':'')+'</b></div>'+
      (compact?compactState250(s.wounds,s.fatigue,s.shaken,s.states,3):'<div class="gskills">'+(prof?prof.skills.slice(0,8).map(function(x){return '<span class="gsk">'+dieText(x[1])+esc(x[0])+'</span>';}).join(''):'')+'</div>');
  };
  function netQuick(e,info){
    var s=info.stats,p=info.player,pending=(info.room.resourceOutbox||[]).some(function(x){return x.did===p.did&&!x.result;}),id=esc(e.id);
    function btn(field,n,html,cls,active,title){var limit=field==='wo'?s.wounds>3||s.form:field==='fa'?s.fatigue>2||s.form:field==='sh'?s.form:field==='ben'?n<0&&s.bennies<=0||n>0&&s.bennies>=1000:false;
      return '<button class="'+cls+(active?' f':'')+'" data-a="netquickresource" data-id="'+id+'" data-field="'+field+'" data-n="'+n+'" title="'+esc(title)+'" aria-label="'+esc(title)+'"'+(!info.online||!s.locked||pending||limit||!p.heroRights||!p.heroRights[field]?' disabled':'')+'>'+html+'</button>';}
    var w='',f='';for(var i=1;i<=3;i++)w+=btn('wo',i,ic('drop'),'wic',i<=s.wounds,(i<=s.wounds?'Снять 1 рану':'Добавить 1 рану'));
    for(var j=2;j>=1;j--)f+=btn('fa',j,ic('zz'),'wic'+(j<=s.fatigue?' ff':''),false,(j<=s.fatigue?'Снять 1 усталость':'Добавить 1 усталость'));
    return '<div class="net-quick"><div class="gw"><div class="gwcol"><span>Усталость</span><div class="wicons">'+f+'</div></div><div class="gwcol"><span>Раны</span><div class="wicons">'+w+'</div></div><div class="gwcol"><span>Шок</span>'+btn('sh',s.shaken?0:1,ic('warn'),'wic',s.shaken,'Переключить шок')+'</div></div>'+
      '<div class="gbtns"><span class="gben">'+D.coinIco(true)+'<b>'+s.bennies+'</b>'+btn('ben',-1,'−','sb mini',false,'Списать фишку')+btn('ben',1,'+','sb mini',false,'Добавить фишку')+'</span></div>'+
      (pending?'<p class="sub">Ожидаем подтверждение игрока…</p>':!info.online?'<p class="sub">Последний снимок · вне сети</p>':'')+'</div>';
  }
  function combatSummary(cb,compact){if(!cb)return '';var effects=(cb.effects||[]).map(x=>'<span class="b g">'+esc(x.name)+(x.count?' · '+x.count:'')+'</span>');
    var equipment=compact?[]:(cb.weapons||[]).map(x=>'<span class="b">'+esc(x.name)+' '+x.count+'/'+x.max+'</span>').concat((cb.ammo||[]).map(x=>'<span class="b">'+esc(x.name)+' '+x.count+'</span>'));
    return '<div class="gder">Действия <b>'+cb.left+'/'+cb.total+'</b>'+(cb.maneuver?' · '+esc(cb.maneuver):'')+'</div><div class="'+(compact?'gstatechips250':'gskills')+'">'+equipment.concat(effects).join('')+'</div>';
  }
  D.netBattleBody=function(e){
    var info=D.netBattleInfo && D.netBattleInfo(e),s=info&&info.stats;
    if(!s)return '<p class="sub">Герой больше не привязан или снимок недоступен.</p>';
    var prof=D.netProfile&&D.netProfile(info.player.heroProfile);
    var d=e.netDamage||{u:12,ap:0},res=D.calcDamage(d.u,s.tough,d.ap,s.armor,s.shaken);
    return '<div class="net-battle-grid"><div class="gleft"><div class="sub">'+esc(info.room.name||'Партия')+' · '+(info.online?'В сети':'Не в сети')+'</div>'+D.netBattleMini(e)+combatSummary(s.combat)+'<div class="gder">ОС <b>'+s.pp+'/'+s.ppMax+'</b></div>'+
      (prof?'<div class="ged">'+prof.edges.map(function(x){return '<span class="b g">'+esc(x)+'</span>';}).join('')+'</div>':'')+'</div><div class="gright">'+netQuick(e,info)+'</div>'+
      damageFold250(e.id,'<div class="dmgbox"><div class="fr"><label class="sub">Урон<input class="net-dmg-u" type="number" value="'+d.u+'"></label><label class="sub">ББ<input class="net-dmg-ap" type="number" value="'+d.ap+'"></label><label class="sub">Стойкость <b>'+s.tough+'</b></label></div>'+
      '<div class="out">'+esc(res.text)+'</div><button class="btn bo sm" data-a="netdamagecalc" data-id="'+esc(e.id)+'">Рассчитать</button><button class="btn bg sm" data-a="netmasterdamage" data-id="'+esc(e.id)+'"'+((!D.netAutomation||D.netAutomation(info.room).damage)&&info.player.build>=173&&info.player.heroRights&&info.player.heroRights.wo&&info.player.heroRights.sh?'':' disabled')+'>Применить</button><small class="sub">Впитывание выполняется игроком.</small></div>')+'</div>'+
      (D.netPlayerActions?D.netPlayerActions(info.room,info.player,false):'');
  };
  document.addEventListener('input',function(ev){var t=ev.target;if(!t.matches?.('.net-dmg-u,.net-dmg-ap'))return;var card=t.closest('.net-battle-card'),e=card&&D.find(D.S.gm.combat,card.dataset.gcard);if(!e||!e.netRef||t.value===''||!Number.isFinite(Number(t.value)))return;
    e.netDamage=e.netDamage||{u:12,ap:0};if(t.matches('.net-dmg-u'))e.netDamage.u=Math.max(0,Math.min(10000,Number(t.value)));else e.netDamage.ap=Math.max(0,Math.min(1000,Number(t.value)));
  });
  A.netdamagecalc=function(id,el){
    var e=D.find(D.S.gm.combat,id),card=el&&el.closest('.gcard');if(!e||!e.netRef||!card)return;
    var u=Number(card.querySelector('.net-dmg-u').value),ap=Number(card.querySelector('.net-dmg-ap').value);
    if(!Number.isFinite(u)||!Number.isFinite(ap))return;
    e.netDamage={u:Math.max(0,Math.min(10000,u)),ap:Math.max(0,Math.min(1000,ap))};
    card.querySelector('.net-battle-live').innerHTML=D.netBattleBody(e);
  };
  A.netmasterdamage=function(id,el){var e=D.find(D.S.gm.combat,id),card=el&&el.closest('.gcard');if(!e||!card)return;var u=Number(card.querySelector('.net-dmg-u').value),ap=Number(card.querySelector('.net-dmg-ap').value);if(!D.netMasterDamageApply||!D.netMasterDamageApply(e,u,ap))D.toast('Не удалось отправить урон: проверьте числа и разрешения','err');};
  D.gmCombatKind=function(e){return e.netRef||e.fromChar?'pc':e.side==='hero'?'ally':e.side==='neutral'?'neutral':'foe';};
  function combatClass(e,active){return ' combat-'+D.gmCombatKind(e)+(active?' combat-active':'')+(D.netRoundDone&&D.netRoundDone(e)?' combat-done':'');}
  function netBattleCard(e,i){
    var info=D.netBattleInfo && D.netBattleInfo(e), id=esc(e.id),fold=gccHas(e.id),active=(D.netRoundActive?D.netRoundActive(e):D.gmSameTurn(e,D.S.gm.combat[D.S.gm.turn||0]));
    return '<div class="gcard net-battle-card'+combatClass(e,active)+(fold?' collapsed':'')+'" data-gcard="'+id+'" style="border-color:'+(active?'var(--gold)':'rgba(121,207,106,.55)')+'">'+
      '<div class="ghead" data-a="gfold" data-id="'+id+'" aria-expanded="'+(!fold)+'"><span class="grip" data-gdrag="'+id+'">'+ic('grip')+'</span>'+
      '<span class="ord">'+(i+1)+'</span><b class="gname">'+esc(info?info.player.heroName:e.name)+'</b><span class="b g">★ Сетевой герой</span>'+(D.orderMemoButton265?.(e)||'')+'<span class="gcar">'+ic('chev')+'</span></div>'+
      '<div class="gstatus">'+(active?'<span class="b g">ХОДИТ</span>':D.netRoundDone&&D.netRoundDone(e)?'<span class="b">Ход завершён</span>':'')+'<span class="b">'+esc(e.player||'Игрок')+'</span>'+
      (D.netRoundHoldButtons?D.netRoundHoldButtons(e):'')+'<span class="gtools">'+miniCard(e.card,id)+(D.netBattleHideButton?D.netBattleHideButton(e):'')+(D.netBattleRevealButton?D.netBattleRevealButton(e):'')+'<span class="battle-protection266">'+(D.protectionOrderButton266?.(e)||'')+D.mobilityOrderHtml266(D.mobilityOrder266?.(e),id)+'</span><button class="ib" data-a="gpick" data-id="'+id+'" title="Карта вручную">'+ic('cards')+'</button>'+
      '<button class="ib" data-a="gdel" data-id="'+id+'" title="Убрать из боя">'+ic('x')+'</button></span></div>'+
      '<div class="gcollapsed-stats net-battle-mini">'+D.netBattleMini(e,true)+'</div><div class="gbody"><div class="net-battle-live">'+D.netBattleBody(e)+'</div></div></div>';
  }
  D.gmCard = function (e, i, draft288) {
    if(draft288)return D.gmDraftCard288(e,i);
    if(e.netRef)return netBattleCard(e,i);
    var active = (D.netRoundActive?D.netRoundActive(e):D.gmSameTurn(e,D.S.gm.combat[D.S.gm.turn||0])), hero = e.side === 'hero';
    var border = active ? 'var(--gold)' : hero ? 'rgba(121,207,106,.55)' : 'rgba(224,69,44,.5)';
    var bg = active ? 'rgba(238,176,60,.12)' : hero ? 'rgba(121,207,106,.07)' : 'rgba(224,69,44,.07)';
    /* R29: состояния меняют ПОКАЗЫВАЕМЫЕ Скор/Парир; базовые e.pace/e.par не мутируем */
    var sm = D.combatDisplayStateMods267?.(e) || D.stateModsOf(e.states || []), basePar = e.par || 4, basePace = D.statblockPace266?.(e) ?? e.pace ?? 6;
    var dispPar = basePar + sm.parry;
    var dispPace = sm.paceSet != null ? sm.paceSet : basePace;
    if (sm.paceAdd) dispPace = Math.max(0, dispPace + sm.paceAdd);
    if (sm.crouch) dispPace = Math.floor(dispPace / 2);
    var modVal = function (v, base) {
      return v === base ? '<b>' + v + '</b>' : '<b class="mod" style="color:var(--gold)" title="база ' + base + '">' + base + '→' + v + '</b>';
    };
    var deriv = '<div class="gder">Скор ' + modVal(dispPace, basePace) + ' · Парир ' + modVal(dispPar, basePar) + ' · Стойк <b>' +
      (D.gmTough269?D.gmTough269(e):e.tgh || 4) + (e.arm ? ' (' + e.arm + ')' : '') + '</b></div>';
    var attrs = D.AT.map(function (a) {
      return '<span class="gat">' + D.die(a.id==='strength'&&D.gmStrength269?D.gmStrength269(e)??D.mAtv(e,a.id):D.mAtv(e, a.id), '', 26) + '<i>' + a.n.slice(0, 3) + '</i></span>';
    }).join('');
    var attacks = (e.atk||[]).map(function (a,index) {
      var v = 4;
      (e.sk || []).forEach(function (s) { if (s.n === (D.SK[a.sk] ? D.SK[a.sk].n : a.sk)) v = s.v; });
      /* R29: штрафы броска атаки от состояний — подписью в строке атаки */
      var atx = D.stateAtkTxt(D.stateAtkMods({ states: e.states || [] }, true)).replace(/^\s*·\s*/, '');
      return '<div class="gatk"><span class="nm">' + esc(a.n) + '<i>' + esc(D.SK[a.sk] ? D.SK[a.sk].n : a.sk) + '</i>' +
        (atx ? '<small style="display:block;font-size:9.5px;color:var(--gold)">' + atx + '</small>' : '') + '</span>' +
        D.die(v, 't', 22) + (e.wild ? '<em title="Дикий кубик · лучший результат">d6 ДК</em>' : '') + '<b>' + esc(a.dmg) + '</b>'+(D.netMasterAttackButton224?D.netMasterAttackButton224(e,index):'')+'</div>';
    }).join('');
    var powers = (e.pw && e.pw.length) ? '<div class="gpw">✦ ' + e.pw.map(function (p) {
      var f = D.pwr(p);
      return f ? esc(f.n) : esc(p);
    }).join(', ') + '</div>' : '';
    var edges = (e.edges && e.edges.length) ? '<div class="ged">' + e.edges.map(function (x) {
      var f = D.ed(x);
      return '<span class="b g">' + esc(f ? f.n : x) + '</span>';
    }).join('') + '</div>' : '';
    var traits = (e.tr && e.tr.length) ? '<div class="ged">' + e.tr.map(function (t) {
      var f = D.MTRAITS[t];
      return '<span class="b v" title="' + esc(f ? f.d : '') + '">' + esc(f ? f.n : t) + '</span>';
    }).join('') + '</div>' : '';
    /* R30: активные состояния — кликабельные чипы (тап снимает состояние).
       Полный список по-прежнему в модалке за кнопкой «Состояния» (.gstatus,
       data-a="gststate"). Модификаторы R29 не тронуты — они читают e.states. */
    var states = (e.states && e.states.length) ? '<div class="stchips gchips">' + e.states.map(function (s) {
      var sd = D.stateDef(s) || {};
      return '<button class="ch on" data-a="gmsttoggle" data-id="' + e.id + '" data-k="' + esc(s) +
        '" title="' + esc(sd.d || 'Снять состояние') + '">' + esc(sd.n || s) + '</button>';
    }).join('') + '</div>' : '';
    var skills = (e.sk && e.sk.length) ? e.sk.slice(0, 8).map(function (s) {
      return '<span class="gsk">' + D.die(s.v, 't', 20) + esc(s.n) + '</span>';
    }).join('') : '<span class="sub">навыки не заданы</span>';
    var gear = (e.ge && e.ge.length) ? '<div class="ged">' + e.ge.map(function (x) {
      var it = D.gd(x);
      return it ? '<span class="b bl">' + esc(it.n) + '</span>' : '';
    }).join('') + '</div>' : '';
    var mini = '';
    if (e.fromChar) {
      var c = D.get(e.fromChar);
      if (c) {
        var d = D.dv(c);
        mini = '<div class="gmini"><div class="gmrow"><span>Опыт <b>' + c.xp + '</b></span><span>' + D.RK[d.rk] + '</span>' +
          '<span>Казна <b>' + D.mn(c.money) + '</b></span>' +
          (d.arc ? '<span>ОС <b>' + c.res.pp + '/' + d.ppM + '</b></span>' : '') + '</div>' +
          '<div class="gmrow">' + D.hands(c).list.map(function (x) { return '<span class="b">' + esc(x.i.n) + '</span>'; }).join('') +
          c.ge.filter(function (g) { return g.slot === 'worn'; }).map(function (g) {
            var it = D.itemOf(c, g);
            return '<span class="b bl">' + esc(it.n) + '</span>';
          }).join('') + '</div>' +
          (c.hi.length ? '<div class="gmrow">' + c.hi.map(function (h) {
            var f = D.hd(h.id);
            return '<span class="b r">' + esc(f ? f.n : h.id) + '</span>';
          }).join('') + '</div>' : '') +
          (c.injuries.length ? '<div class="gmrow">' + c.injuries.map(function (j) {
            return '<span class="b r">' + esc(j.n) + '</span>';
          }).join('') + '</div>' : '') + '</div>';
      }
    }
    var cap = e.wild ? 3 : 1;
    var ccol = gccHas(e.id);
    /* R28: выбывший боец всегда показан свёрнутым и погашенным (.dead) */
    var dead = !!e.dead, dcol = ccol || dead;
    return '<div class="gcard' + combatClass(e,active) + (dcol ? ' collapsed' : '') + (dead ? ' dead' : '') + '" style="border-color:' + border + ';background:' + bg + '" data-gcard="' + e.id + '">' +
      '<div class="ghead" data-a="gfold" data-id="' + e.id + '" aria-expanded="' + (dcol ? 'false' : 'true') + '" title="Свернуть / развернуть"><span class="grip" data-gdrag="' + e.id + '">' + ic('grip') + '</span>' +
      '<span class="ord">' + (i + 1) + '</span>' +
      (e.ico ? '<span class="gico">' + e.ico + '</span>' : '') +
      '<b class="gname">' + esc(e.name) + '</b>' +
      '<span class="b ' + (e.wild ? 'g' : '') + '">' + (e.wild ? '★ дикий' : 'статист') + '</span>' +
      (e.npcRef?'<span class="b bl">NPC кампании</span>':'')+
      (e.initGroup?'<span class="b bl">Группа: '+esc(e.initGroupName||'')+'</span>':'')+
      '<span class="b ' + (hero ? 'g' : 'r') + '">' + (D.gmCombatKind(e)==='pc'?'герой':hero?'союзник':e.side==='neutral'?'нейтральный':'враг') + '</span>' +
      (D.orderMemoButton265?.(e)||'')+'<span class="gcar" aria-hidden="true">' + ic('chev') + '</span></div>' +
      /* R25: строка состояния (БР, ХОДИТ, мини-карта, иконки) — второй ряд под шапкой */
      '<div class="gstatus">' +
      '<span class="b bl">БР ' + D.battleRating(e) + '</span>' +
      (e.size ? '<span class="b">размер ' + D.sgn(e.size) + '</span>' : '') +
      (e.player ? '<span class="b">' + esc(e.player) + '</span>' : '') +
      (e.sh ? '<span class="b r">ШОК</span>' : '') +
      ((e.wo || 0) > cap || (e.fa || 0) > 2 ? '<span class="b r">ПРИ СМЕРТИ</span>' : '') +
      (dead ? '<span class="b r dd">МЁРТВ</span>' : '') + (D.netRoundFateButton?D.netRoundFateButton(e):'') + (D.netRoundHoldButtons?D.netRoundHoldButtons(e):'') + (D.quickMasterAttackButton250?D.quickMasterAttackButton250(e):'') + (D.entangleMasterButton267?.(e)||'') +
      (active ? '<span class="b g">ХОДИТ</span>' : D.netRoundDone&&D.netRoundDone(e)?'<span class="b">Ход завершён</span>':'') +
      /* R30: кнопка «Состояния» перенесена из .gtools влево — сразу после «ХОДИТ»;
         чуть крупнее прочих .ib (правило R30 в style-add.css). data-a/data-id прежние */
      '<button class="ib gstbtn" data-a="gststate" data-id="' + e.id + '" title="Состояния">' + ic('warn') + '</button>' +
      '<span class="gtools">' + miniCard(e.card, e.id) + (D.netBattleHideButton?D.netBattleHideButton(e):'') + (D.netBattleRevealButton?D.netBattleRevealButton(e):'') + (D.netAllyAssignButton?D.netAllyAssignButton(e):'') +(D.protectionOrderButton266?.(e)||'')+D.mobilityOrderHtml266(D.mobilityOrder266?.(e),e.id)+
      (e.initGroup?'<button class="btn bo sm" data-a="gdetach" data-id="'+e.id+'">Отделить</button>':'') +
      '<button class="ib" data-a="gpick" data-id="' + e.id + '" title="Карта вручную">' + ic('cards') + '</button>' +
      '<button class="ib" data-a="gwild" data-id="' + e.id + '" title="Дикий / статист"' + (e.fromChar ? ' disabled' : '') + '>' + ic('star') + '</button>' +
      '<button class="ib" data-a="gmside" data-id="' + e.id + '" title="Герой / враг">' + ic('users') + '</button>' +
      '<button class="ib" data-a="gmedges" data-id="' + e.id + '" title="Черты">' + ic('spark') + '</button>' +
      '<button class="ib gdead" data-a="gdead" data-id="' + e.id + '" title="Мёртв / Оживить" aria-pressed="' + (dead ? 'true' : 'false') + '">' + ic('skull') + '</button>' +
      '<button class="ib" data-a="gedit" data-id="' + e.id + '" title="Статблок">' + ic('edit') + '</button>' +
      '<button class="ib" data-a="gdel" data-id="' + e.id + '" title="Убрать из боя">' + ic('x') + '</button></span>' +
      '</div>' +
      /* R25a: мини-статы свёрнутой карточки (кубики + производные + навыки).
         Скрыты по умолчанию, показывает CSS только при .collapsed — данные те же
         переменные attrs/skills, механика и расчёты не тронуты. */
      '<div class="gcollapsed-stats"><div class="gats">' + attrs + '</div>' + deriv +
      compactState250(e.wo,e.fa,e.sh,(e.states||[]).map(k=>(D.stateDef(k)||{}).n||k),cap)+'</div>' +
      '<div class="gbody"><div class="gleft"><div class="gats">' + attrs + '</div>' + deriv +
      '<div class="gskills">' + skills + '</div>' + edges + traits + states + gear + mini + '</div>' +
      /* R26: счётчик урона — отдельным рядом во всю ширину, между статами и атаками */
      gmDmgBox(e) +
      '<div class="gmid">' + attacks + powers + (e.sp ? '<p class="gsp">' + esc(e.sp) + '</p>' : '') + '</div>' +
      '<div class="gright">' + gmWounds(e) +
      '<div class="gbtns">'+(D.masterShockButton260?D.masterShockButton260(e):'')+'<button class="ib" data-a="gsh" data-id="' + e.id + '" title="Шок">' + ic('warn') + '</button>' +
      (!e.netRef&&!e.summonRef&&(D.S.gm.ben||0)>0?'<button class="btn bo xs master-coin250" data-a="gmasterben" data-id="'+esc(e.id)+'" title="Потратить монету ведущего" aria-label="Потратить монету ведущего · '+D.S.gm.ben+'">'+D.coinIco(true)+' <b>'+D.S.gm.ben+'</b></button>':'')+
      (e.wild ? '<span class="gben" title="Личные монеты бойца">' + D.coinIco(true) + '<b>' + (e.ben != null ? e.ben : 0) + '</b>' +
        '<button class="sb mini" data-a="gben" data-id="' + e.id + '" data-n="-1">−</button>' +
        '<button class="sb mini" data-a="gben" data-id="' + e.id + '" data-n="1">+</button></span>' : '') + '</div>' +
      '</div></div></div>';
  };

  /* ---------- R23: сворачивание описания боя (только вид) ----------
     Состояние в localStorage 'sw.gm.hintOpen' = '1' | '0'. Без записи описание
     развёрнуто на широком экране и свёрнуто (две строки) на мобильном ≤720px.
     Класс .fold на абзаце гасит CSS (style-add.css, R23); гонять D.render не
     нужно — правим класс, чтобы не терять позицию скролла. Механика боя,
     порядок хода и карточки .gcard не тронуты. */
  var GCH_KEY = 'sw.gm.hintOpen';
  function gchRead() {
    var v = null;
    try { v = localStorage.getItem(GCH_KEY); } catch (e) { v = null; }
    if (v === '1') return true;
    if (v === '0') return false;
    return !(window.matchMedia && window.matchMedia('(max-width:720px)').matches);
  }

  /* ---------- порядок хода ---------- */
  D.gmGuestCard=function(e,i,r,b,extra){
    if(extra===undefined&&D.netAllyCardExtra)extra=D.netAllyCardExtra(e,r,b);
    var id='guest:'+r.code+':'+e.id,fold=gccHas(id),kind=['pc','ally','foe','neutral'].includes(e.kind)?e.kind:e.side==='hero'?'ally':e.side==='neutral'?'neutral':'foe';
    var label={pc:'Герой',ally:'Союзник',foe:'Враг',neutral:'Нейтральный'}[kind],card=e.card||'?',red=/[♥♦]/.test(card),st=e.state;
    var stats=e.stats||[],names=['Ловкость','Смекалка','Характер','Сила','Выносливость'];
    function dieText(v){var m=String(v).match(/^d(4|6|8|10|12)([+-]\d+)?$/i);return m&&D.die?D.die(+m[1],'',26,Number(m[2]||0)):'<b>'+esc(v)+'</b>';}
    var attrs=stats.filter(function(z){return names.indexOf(z.name)>=0;}).map(function(z){return '<span class="gat">'+dieText(z.value)+'<i>'+esc(z.name.slice(0,3))+'</i></span>';}).join('');
    var deriv=stats.filter(function(z){return names.indexOf(z.name)<0;}).map(function(z){return esc(({Шаг:'Скор',Защита:'Парир',Стойкость:'Стойк',Броня:'Броня'})[z.name]||z.name)+' <b>'+esc(z.value)+'</b>';}).join(' · ');
    var skills=(e.skills||[]).map(function(x){return '<span class="gsk">'+dieText(x.value)+esc(x.name)+'</span>';}).join('');
    var compactMini=attrs||deriv?'<div class="gats">'+attrs+'</div><div class="gder">'+deriv+'</div>':'<p class="sub">Характеристики не раскрыты.</p>';
    var mini=attrs||deriv||skills?'<div class="gats">'+attrs+'</div><div class="gder">'+deriv+'</div><div class="gskills">'+skills+'</div>':'<p class="sub">Характеристики не раскрыты.</p>';
    var states=st?compactState250(st.wo,st.fa,st.sh,st.labels,e.wild===true?3:e.wild===false?1:0):'';
    return '<div class="gcard guest-battle-card combat-'+kind+(e.active?' combat-active':'')+(e.completed?' combat-done':'')+(fold?' collapsed':'')+(e.dead?' dead':'')+'" data-gcard="'+esc(id)+'"><div class="ghead" data-a="gfold" data-id="'+esc(id)+'" aria-expanded="'+(!fold)+'"><span class="ord">'+(i+1)+'</span><b class="gname">'+esc(e.name)+'</b><span class="b">'+label+'</span>'+(e.wild===true?'<span class="b g">★ дикий</span>':e.wild===false?'<span class="b">статист</span>':'')+(D.orderMemoButton265?.(e,r,b)||'')+'<span class="gcar">'+ic('chev')+'</span></div><div class="gstatus">'+(e.completed?'<span class="b">Ход завершён</span>':e.summonerPending?'<span class="b">Ждёт призывателя</span>':e.active?'<span class="b g">ХОДИТ</span>':'')+(st&&st.sh?'<span class="b r">ШОК</span>':'')+(st&&st.incap?'<span class="b r">ПРИ СМЕРТИ</span>':'')+(e.dead?'<span class="b r">ВЫБЫЛ</span>':'')+'<span class="gtools"><span class="minicard'+(red?' red':'')+'"><span class="r">'+esc(card)+'</span></span>'+(b.fresh&&e.owned&&e.kind==='pc'&&!e.dead&&!e.held&&(!b.data.round||b.data.round.phase==='cards')?'<button class="btn bo sm" data-a="netguestcard" data-code="'+esc(r.code)+'" data-id="'+esc(e.id)+'">'+(b.data.initiativeMode==='virtual'?(e.initConfirmed?'Карта назначена':e.initDraw?'Подтвердить':'Тянуть'):'Выбрать карту')+'</button>':'')+(e.owned&&e.initDraw?'<span class="sub">'+esc(e.initDraw)+'</span>':'')+D.mobilityOrderHtml266(e.mobility266,e.id,r.code,b.fresh)+(e.held?'<span class="b">'+(e.cardValue&&e.cardValue.j?'Джокер · ждёт':'Отложен')+'</span>':'')+(b.fresh&&e.owned&&e.held&&!e.summonerPending&&b.data.round&&b.data.round.phase!=='cards'?'<button class="btn bo sm" data-a="netguestturn" data-action="resume" data-code="'+esc(r.code)+'" data-id="'+esc(e.id)+'">'+(e.cardValue&&e.cardValue.j?'Начать ход (джокер)':e.requested?'Запрос передан':'Вернуться в ход')+'</button>':'')+(b.fresh&&e.owned&&e.active&&!e.summonerPending&&b.data.round?D.combatIcon250('netguestturn',e.id,'clock215','Отложить',' data-action="hold" data-code="'+esc(r.code)+'"')+D.combatIcon250('netguestturn',e.id,'note','Заготовить действие',' data-action="prepare" data-code="'+esc(r.code)+'"'):'')+(b.fresh&&e.owned&&e.active&&!e.summonerPending&&b.data.round&&b.data.round.phase==='active'?'<button class="btn bg sm" data-a="netguestturn" data-code="'+esc(r.code)+'" data-id="'+esc(e.id)+'">'+(e.last?'Завершить раунд':'Завершить ход')+'</button>':'')+(b.fresh&&e.owned&&!e.dead?D.combatIcon250('netguestvisibility',e.id,e.shared?'eye215':'eyeoff215',e.shared?'Скрыть от других':'Показать всем',' data-code="'+esc(r.code)+'"',!!e.shared):'')+(b.fresh&&b.data.canDamage&&!e.dead&&e.side==='foe'?'<button class="btn bo sm" data-a="netdamageopen" data-code="'+esc(r.code)+'" data-id="'+esc(e.id)+'">Нанести урон</button>':'')+(D.quickGuestAttackButton250?D.quickGuestAttackButton250(e,r,b):'')+(b.fresh&&D.guestShockButton260?D.guestShockButton260(e):'')+'</span></div><div class="gcollapsed-stats">'+compactMini+states+(e.owned?combatSummary(e.combat,true):'')+'</div><div class="gbody"><div class="gleft">'+mini+'</div><div class="gright">'+states+(e.owned?combatSummary(e.combat):'')+(extra||'')+'</div></div></div>';
  };
  function gmCombat() {
    if(D.netIsGuest&&D.netIsGuest())return D.netGuestCombatHtml();
    var list = D.netRoundDisplay?D.netRoundDisplay(D.S.gm.combat):D.S.gm.combat, sd = D.sceneDiff(), dOpen = gchRead();
    var managed=D.netBattleRoomId&&D.netBattleRoomId(),round=D.S.gm.battleRound,netbar=D.netRoundBar?D.netRoundBar():'';
    var phase=netbar?netbar.match(/<span class="b">([^<]+)<\/span>/):null;
    var state=phase?phase[1]:round?'Раунд '+round.number+' · '+({cards:'Выбор карт',active:'В бою',finished:'Завершён'})[round.phase]:'Порядок хода';
    return '<div class="gmbar cmp gmbar211"><span class="gm-phase">'+esc(state)+(D.roundFocus243&&D.roundFocus243()?' · '+esc(D.roundFocus243()):'')+'</span>'+(D.battleDurationBar263?D.battleDurationBar263():'')+'<button class="btn bg" data-a="gnext">'+ic('chev')+' '+(D.netRoundNextLabel?D.netRoundNextLabel():'Следующий ход')+'</button>'+(D.battleLootButton293?.()||'')+(D.netRoundDeckCount?D.netRoundDeckCount():'')+
      '<button class="btn bo sm" data-a="gmdeal" aria-label="'+(managed?'Раздать недостающие':'Раздать всем')+'" title="'+(managed?'Раздать недостающие':'Раздать всем')+'">'+ic('cards')+' <span>Карты</span></button>'+
      '<details class="gm-more"><summary aria-label="Полное управление боем" title="Полное управление боем">⋯</summary><div class="gm-more-panel">'+netbar+(!managed&&!netbar?D.localInitiativeBar():'')+
      '<button class="btn bo sm" data-a="gmsort">'+ic('cards')+' По картам</button>'+
      '<button class="btn bo sm" data-a="gmclear">'+ic('trash')+' Очистить бой</button>'+(D.netRoundFinishButton?D.netRoundFinishButton():'')+
      '<span class="gbr">Герои <b>'+sd.hero+'</b> · Враги <b>'+sd.foe+'</b> · '+(list.some(function(e){return e.netRef;})?'<i>БР только локальных бойцов</i>':'<i>'+sd.label+'</i> (×'+sd.ratio+')')+'</span>'+
      '<span class="gbr">Монеты ведущего <b>'+(D.S.gm.ben||0)+'</b><button class="sb mini" data-a="gmben" data-n="-1">−</button><button class="sb mini" data-a="gmben" data-n="1">+</button></span></div></details></div>'+
      '<h2 class="gch">' + ic('cards') + ' Порядок хода' +
      '<button class="gch-t' + (dOpen ? '' : ' fold') + '" id="gc-hint-t" data-a="gcdesc"' +
      ' aria-expanded="' + (dOpen ? 'true' : 'false') + '" title="' + (dOpen ? 'Свернуть описание' : 'Показать описание') + '"' +
      ' aria-label="Описание боя">' + ic('chev') + '</button></h2>' +
      '<p class="hint cmpHint' + (dOpen ? '' : ' fold') + '" id="gc-hint" data-a="gcdesc"' +
      ' aria-expanded="' + (dOpen ? 'true' : 'false') + '">У каждого бойца свой счётчик урона: впишите урон и ББ атакующего, Стойкость подставляется своя. ' +
      '«Применить» ставит шок и раны прямо на карточку, «Впитать» тратит монету и снимает раны. ' +
      'Статист выбывает при первом ранении, дикая карта терпит три. Перетаскивайте за ручку.</p>' +
      D.foldBlock('gm-add215','Добавить бойца','<div class="fr cmp">' +
      '<select id="gc-char" style="flex:1;min-width:140px"><option value="">— герой группы —</option>' +
      D.S.chars.map(function (c) { return '<option value="' + c.id + '">' + esc(c.name || 'Без имени') + '</option>'; }).join('') + '</select>' +
      '<select id="gc-mon" style="flex:1;min-width:140px"><option value="">— из бестиария —</option>' +
      D.MONS().map(function (m) { return '<option value="' + m.id + '">' + (m.ico ? m.ico + ' ' : '') + esc(m.n) + '</option>'; }).join('') + '</select>' +
      '<input id="gc-name" placeholder="или своё имя…" style="flex:1;min-width:120px">' +
      '<input id="gc-player" placeholder="игрок" style="flex:0 0 90px">' +
      '<label class="tg"><input type="checkbox" id="gc-wild"> дикий</label>' +
      '<label class="sub">Количество <input id="gc-count" type="number" min="1" max="30" value="1" style="width:65px"></label>'+
      '<label class="tg"><input type="checkbox" id="gc-group"> Общая карта</label>'+
      '<button class="btn bg sm" data-a="gcadd">' + ic('plus') + ' В бой</button>' +
      ((D.S.rooms||[]).length?'<button class="btn bo sm" data-a="netbattlepick">Из сетевого отряда</button><button class="btn bo sm" data-a="netnpcpick">NPC кампании</button>':'')+'</div>',!list.length,'','gm-add215') +
      (list.length ? (D.netCombatSections?D.netCombatSections(list,false,D.gmCard):list.map(function (e, i) { return D.gmCard(e, i); }).join(''))
        : '<div class="emp"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.2"><use href="#i-cards"/></svg>' +
          '<h3>В бою пока никого</h3><p>Добавьте героя группы, монстра из бестиария или своего бойца.</p></div>');
  }

  /* ---------- бестиарий ---------- */
  function gmBest() {
    var fk=D.filterScope('gm-bestiary','bestiary',{bestT:'',bestCust:false});
    var q = D.ui.bestQ.trim().toLowerCase(), cur = D.ui.bestT || '';
    var all = D.MONS();
    /* R63: чипы типов строятся из того, что реально есть в бестиарии (встроенное + своё) */
    var present = {}, order = [];
    all.forEach(function (m) {
      var k = m.t || '__other';
      if (!present[k]) { present[k] = 1; order.push(k); }
    });
    var types = D.MTYPES.map(function (t) { return t.id; }).filter(function (id) { return present[id]; })
      .concat(order.filter(function (id) { return !D.mtype(id) && id !== '__other'; }));
    if (present.__other) types.push('__other');
    function tName(id) { var t = D.mtype(id); return t ? t.n : (id === '__other' ? 'Прочее' : id); }
    var list = all.filter(function (m) {
      if (D.ui.bestCust && !D.isCust(m.id)) return false;
      if (cur && (m.t || '__other') !== cur) return false;
      if (q) {
        var hay = m.n + ' ' + (m.sp || '') + ' ' + (m.tr || []).map(function (t) {
          var f = D.MTRAITS[t];
          return f ? f.n + ' ' + (f.d || '') : t;
        }).join(' ');
        if (hay.toLowerCase().indexOf(q) < 0) return false;
      }
      return true;
    });
    return '<h2>' + ic('skull') + ' Бестиарий</h2>' +
      '<p class="hint">Боевой рейтинг: половина максимального урона стандартной атаки плюс боевые черты и особенности ' +
      'плюс ступени Стойкости выше пяти; у статиста результат делится пополам.</p>' +
      D.filterPanel(fk,D.searchBox('bestq','Поиск по имени и особенностям…',D.ui.bestQ),'<div class="chs"><button class="ch'+(D.ui.bestCust?' on':'')+'" data-a="bestcust">Своё</button>'+
      '<button class="ch' + (cur ? '' : ' on') + '" data-a="besttype" data-v="">Все</button>' +
      types.map(function (id) {
        return '<button class="ch' + (cur === id ? ' on' : '') + '" data-a="besttype" data-v="' + id + '">' + esc(tName(id)) + '</button>';
      }).join('')+'</div>','<button class="btn bv sm" data-a="newcust" data-kind="monsters">'+ic('plus')+' Свой монстр</button>')+
      '<div class="pwgrid">' + (list.map(function (m) {
        var stat = { at: m.at, tgh: m.tgh, atk: m.atk, sp: m.sp, tr: m.tr, wild: false, edges: [] };
        var wild = Object.assign({}, stat, { wild: true });
        var mt = D.mtype(m.t);
        return '<div class="pwcard static' + (D.isCust(m.id) ? ' cust' : '') + '">' +
          '<h4>' + (m.ico ? m.ico + ' ' : '') + esc(m.n) + (D.isCust(m.id) ? ' <span class="sev cust">своё</span>' : '') + '</h4>' +
          '<div class="pwmeta"><span><i>Тип</i><b>' + esc(mt ? mt.n : m.t) + '</b></span>' +
          '<span><i>Защита</i><b>' + m.par + '</b></span>' +
          '<span><i>Стойкость</i><b>' + m.tgh + (m.arm ? ' (' + m.arm + ')' : '') + '</b></span>' +
          '<span><i>Шаг</i><b>' + m.pace + '</b></span>' +
          (m.size ? '<span><i>Размер</i><b>' + D.sgn(m.size) + '</b></span>' : '') +
          '<span><i>БР статист</i><b>' + D.battleRating(stat) + '</b></span>' +
          '<span><i>БР дикий</i><b>' + D.battleRating(wild) + '</b></span></div>' +
          '<p class="mono">' + D.AT.map(function (a) { return a.n.slice(0, 3) + ' ' + dl(D.mAtv(m, a.id)); }).join(' · ') + '</p>' +
          (m.atk ? '<p class="violet">' + m.atk.map(function (a) { return esc(a.n) + ': ' + esc(a.dmg); }).join(' · ') + '</p>' : '') +
          (m.tr && m.tr.length ? '<div class="ged">' + m.tr.map(function (t) {
            var f = D.MTRAITS[t];
            return '<span class="b v" title="' + esc(f ? f.d : '') + '">' + esc(f ? f.n : t) + '</span>';
          }).join('') + '</div>' : '') +
          (m.sp ? '<p>' + esc(m.sp) + '</p>' : '') +
          '<div class="cf2"><button class="btn bo sm" data-a="gbadd" data-id="' + m.id + '">' + ic('cards') + ' В бой</button>' +
          '<button class="btn bo sm" data-a="gbgroup" data-id="'+esc(m.id)+'">Несколько</button>'+
          '<button class="btn bh sm" data-a="gbaddw" data-id="' + m.id + '">' + ic('star') + ' Диким</button>' +
          (D.isCust(m.id) ? '<button class="ib" data-a="editcust" data-kind="monsters" data-id="' + m.id + '">' + ic('edit') + '</button>' +
            '<button class="ib" data-a="delcust" data-kind="monsters" data-id="' + m.id + '">' + ic('trash') + '</button>' : '') +
          '</div></div>';
      }).join('') || '<p class="sub">Ничего не найдено. Снимите фильтр или измените поиск.</p>') + '</div>';
  }

  /* ---------- генераторы ---------- */
  function genPreview(g) {
    if (!g.role || !g.size) return '';
    var role = g.role.data, size = g.size.data;
    var str = size.st ? 12 + size.st : role.at.st;
    var wpn = size.st ? 'Сила+d12+' + size.st : role.wpn;
    var tgh = size.tgh + (g.arm || 0);
    var atk = [{ n: 'Атака', sk: 'fighting', dmg: wpn }];
    (g.ge || []).forEach(function (x) {
      var it = D.gd(x);
      if (it && it.dmg) atk.push({ n: it.n, sk: it.c === 'melee' ? 'fighting' : 'shooting', dmg: it.dmg });
    });
    var e = { at: role.at, tgh: tgh, atk: atk, sp: g.spec ? g.spec.note : '', tr: g.tr || [], wild: !!g.wild, edges: g.edges || [] };
    return '<div class="genstep"><h4>Предпросмотр статблока</h4><div class="out">' +
      D.AT.map(function (a) { return a.n + ' ' + dl(role.at[D.SHM[a.id]] || 4); }).join(' · ') +
      '<br>Защита <b>' + role.par + '</b> · Стойкость <b>' + tgh + (g.arm ? ' (' + g.arm + ')' : '') + '</b>' +
      ' · Шаг <b>' + (g.pace || 6) + '</b> · Размер <b>' + D.sgn(size.size || 0) + '</b>' +
      '<br>Атаки: ' + atk.map(function (a) { return esc(a.n) + ' ' + esc(a.dmg); }).join(' · ') +
      '<br>Боевой рейтинг: <b>' + D.battleRating(e) + '</b>' +
      (g.ge && g.ge.length ? '<br>Снаряжение: ' + g.ge.map(function (x) {
        var it = D.gd(x);
        return it ? esc(it.n) : '';
      }).filter(Boolean).join(', ') : '') +
      (g.pws && g.pws.length ? '<br>Силы: ' + g.pws.map(function (x) {
        var p = D.pwr(x);
        return p ? esc(p.n) : '';
      }).filter(Boolean).join(', ') : '') +
      (g.edges && g.edges.length ? '<br>Черты: ' + g.edges.map(function (x) {
        var f = D.ed(x);
        return f ? esc(f.n) : '';
      }).filter(Boolean).join(', ') : '') + '</div></div>';
  }
  function pickerList(kind, selected, q, cat) {
    var out = [];
    if (kind === 'gear') {
      D.GEAR().forEach(function (x) {
        if (cat && x.c !== cat) return;
        if (q && x.n.toLowerCase().indexOf(q) < 0) return;
        out.push({ id: x.id, n: x.n, d: D.gst(x, null), on: selected.indexOf(x.id) >= 0 });
      });
    } else if (kind === 'powers') {
      D.POWERS().forEach(function (x) {
        if (q && x.n.toLowerCase().indexOf(q) < 0) return;
        out.push({ id: x.id, n: x.n, d: x.pp + ' ОС · ' + (x.d || ''), on: selected.indexOf(x.id) >= 0 });
      });
    } else {
      D.EDGES().forEach(function (x) {
        if (cat && x.c !== cat) return;
        if (q && x.n.toLowerCase().indexOf(q) < 0) return;
        out.push({ id: x.id, n: x.n, d: x.d || '', on: selected.indexOf(x.id) >= 0 });
      });
    }
    return out.slice(0, 60);
  }
  function pickerBlock(kind, title, g, key) {
    var sel = g[key] || [],fk=D.filterScope('generator-'+D.ui.genTab+'-'+kind,'gen-'+kind,{['pickC_'+kind]:''});
    var q = (D.ui['pickQ_' + kind] || '').toLowerCase();
    var cat = D.ui['pickC_' + kind] || '';
    var items = pickerList(kind, sel, q, cat);
    var cats = kind === 'gear' ? D.GEAR_CATS.filter(function (x) { return x[0] !== 'cons'; })
      : kind === 'edges' ? [['Предыстория', 'Предыстория'], ['Боевые', 'Боевые'], ['Силы', 'Силы'], ['Социальные', 'Социальные'], ['Странные', 'Странные']]
        : null;
    return '<div class="genstep"><h4>' + title + '<span class="sub" style="margin-left:auto">выбрано: ' + sel.length + '</span></h4>' +
      (function(){var search='<label class="sr">'+ic('search')+'<input data-i="pickq" data-kind="'+kind+'" placeholder="Поиск…" value="'+esc(D.ui['pickQ_'+kind]||'')+'"></label>';return cats?D.filterPanel(fk,search,'<label class="fld">Категория<select data-c="pickc" data-kind="'+kind+'"><option value="">все категории</option>'+cats.map(function(x){return '<option value="'+esc(x[0])+'"'+(cat===x[0]?' selected':'')+'>'+esc(x[1])+'</option>';}).join('')+'</select></label>'):'<div class="fr">'+search+'</div>';})()+
      (sel.length ? '<div class="chips" style="margin-bottom:8px">' + sel.map(function (id) {
        var src = kind === 'gear' ? D.gd(id) : kind === 'powers' ? D.pwr(id) : D.ed(id);
        return '<label class="on"><input type="checkbox" checked data-c="genpick" data-kind="' + kind + '" data-id="' + id + '"> ' +
          esc(src ? src.n : id) + '</label>';
      }).join('') + '</div>' : '') +
      '<div class="chips" style="max-height:190px;overflow:auto">' +
      (items.map(function (x) {
        return '<label class="' + (x.on ? 'on' : '') + '" title="' + esc(x.d) + '">' +
          '<input type="checkbox" data-c="genpick" data-kind="' + kind + '" data-id="' + x.id + '"' + (x.on ? ' checked' : '') + '> ' +
          esc(x.n) + '</label>';
      }).join('') || '<span class="sub">Ничего не найдено.</span>') + '</div>' +
      '<div class="fr" style="margin:8px 0 0"><button class="btn bh sm" data-a="genpicknone" data-kind="' + kind + '">Снять всё</button>' +
      '<span class="sub">Список закрыт в компактный блок: отметьте нужное, выбранное остаётся сверху.</span></div></div>';
  }
  function draftInput(id, value) {
    return '<input id="' + id + '" data-i="' + id + '" type="text" value="' + esc(value) + '">';
  }
  D.gmDraftInput = function (key, value) {
    var g = key === 'gn-name' ? D.S.gm.gen : D.S.gm.full;
    var field = { 'gn-name': 'name', 'gf-n': 'n', 'gf-sk': 'skDraft', 'gf-atk': 'atkDraft', gfsp: 'sp' }[key];
    if (!g || !field || typeof value !== 'string') return false;
    g[field] = value;
    D.save();
    return true;
  };
  function gmGenQuick() {
    var g = D.S.gm.gen || (D.S.gm.gen = {});
    function box(key, title, rows, cur) {
      var extra = '';
      if (key === 'spec' && cur && /Мистический дар/.test(cur.label)) {
        extra = '<div class="fg" style="margin-top:8px">' +
          D.fld('Дар', '<select data-c="genab">' + Object.keys(D.AB).map(function (k) {
            return '<option value="' + k + '"' + ((g.ab || 'magic') === k ? ' selected' : '') + '>' + D.AB[k].n + '</option>';
          }).join('') + '</select>') +
          D.fld('Силы дара', '<select data-c="genpwlist" multiple size="4">' + D.POWERS().filter(function (p) {
            return (p.r || 0) <= 1;
          }).map(function (p) {
            return '<option value="' + p.id + '"' + ((g.pws || []).indexOf(p.id) >= 0 ? ' selected' : '') + '>' +
              esc(p.n) + ' (' + p.pp + ' ОС)</option>';
          }).join('') + '</select>') + '</div>';
      }
      return '<div class="genstep"><h4>' + title +
        '<button class="btn bo sm" data-a="gdraw" data-id="' + key + '" style="margin-left:auto">' + ic('cards') + ' Тянуть карту</button></h4>' +
        (cur ? '<div class="out">Карта <b>' + esc(cur.card) + '</b> → <b>' + esc(cur.label) + '</b>' +
          (cur.note ? '<br>' + esc(cur.note) : '') + '</div>' : '<div class="out dim">Ещё не тянули.</div>') + extra +
        '<div style="margin-top:6px"><select data-c="genset" data-k="' + key + '"><option value="">— выбрать вручную —</option>' +
        rows.map(function (r, i) {
          return '<option value="' + i + '"' + (cur && cur.idx === i ? ' selected' : '') + '>' + esc(r[0]) + ' · ' + esc(r[1]) + '</option>';
        }).join('') + '</select></div></div>';
    }
    return '<p class="hint">Пять шагов буклета: тип, роль, размер, особое свойство и финальные штрихи. ' +
      'Карта тянется кнопкой или выбирается вручную. Снаряжение, силы и черты добавляются галочками ниже и сразу влияют на статблок.</p>' +
      '<div class="fr"><button class="btn bg sm" data-a="gauto">' + ic('spark') + ' Собрать случайно</button>' +
      '<button class="btn bh sm" data-a="greset">' + ic('x') + ' Сбросить</button>' +
      '<label class="tg" style="margin-left:auto"><input type="checkbox" data-c="genwild"' + (g.wild ? ' checked' : '') + '> дикая карта</label></div>' +
      box('type', 'Шаг 1 · Тип', D.GEN.type, g.type) +
      box('role', 'Шаг 2 · Роль', D.GEN.role, g.role) +
      box('size', 'Шаг 3 · Размер', D.GEN.size, g.size) +
      box('spec', 'Шаг 4 · Особое свойство', D.GEN.spec, g.spec) +
      pickerBlock('gear', 'Шаг 5 · Снаряжение и оружие', g, 'ge') +
      pickerBlock('powers', 'Силы', g, 'pws') +
      pickerBlock('edges', 'Черты', g, 'edges') +
      genPreview(g) +
      '<div class="genstep"><h4>Шаг 6 · Финальные штрихи</h4><div class="fr" style="margin:0">' +
      '<input id="gn-name" data-i="gn-name" placeholder="Имя чудовища…" value="' + esc(g.name || '') + '" style="flex:1;min-width:160px">' +
      '<button class="btn bg sm" data-a="gsave">' + ic('check') + ' В бестиарий</button>' +
      '<button class="btn bo sm" data-a="gtocombat">' + ic('cards') + ' Сразу в бой</button></div></div>';
  }
  function gmGenFull() {
    var g = D.S.gm.full || (D.S.gm.full = {
      at: { agility: 6, smarts: 4, spirit: 4, strength: 6, vigor: 6 },
      sk: [], atk: [], pws: [], edges: [], ge: [], tr: [], par: 5, tgh: 5, arm: 0, pace: 6, size: 0, t: 'beast'
    });
    var mt = D.mtype(g.t || 'beast');
    var autoTr = mt ? mt.tr : [];
    var allTr = autoTr.concat((g.tr || []).filter(function (t) { return autoTr.indexOf(t) < 0; }));
    var str = g.at.strength || 6;
    var atk = (g.atk && g.atk.length) ? g.atk.slice() : [{ n: 'Атака', sk: 'fighting', dmg: 'Сила+d6' }];
    (g.ge || []).forEach(function (x) {
      var it = D.gd(x);
      if (it && it.dmg) atk.push({ n: it.n, sk: it.c === 'melee' ? 'fighting' : 'shooting', dmg: it.dmg });
    });
    var e = { at: g.at, tgh: (g.tgh || 5) + (g.arm || 0), atk: atk, sp: g.sp, tr: allTr, wild: !!g.wild, edges: g.edges || [] };
    return '<p class="hint">Расширенный генератор: компактная форма как у персонажа, но без очковых ограничений. ' +
      'Тип существа подставляет свои особенности из бестиария, размер меняет Стойкость и модификатор атаки по нему. ' +
      'Черты, силы и снаряжение отмечаются галочками, атаки собираются из оружия автоматически и правятся вручную.</p>' +
      '<div class="fg">' +
      D.fld('Имя *', draftInput('gf-n', g.n || ''), true) +
      D.fld('Тип существа', '<select data-c="gftype">' + D.MTYPES.map(function (t) {
        return '<option value="' + t.id + '"' + ((g.t || 'beast') === t.id ? ' selected' : '') + '>' + t.n + '</option>';
      }).join('') + '</select>') +
      D.fld('Значок', '<select data-c="gfico">' + D.EMB.map(function (x) {
        return '<option value="' + x + '"' + ((g.ico || '👾') === x ? ' selected' : '') + '>' + x + '</option>';
      }).join('') + '</select>') +
      D.AT.map(function (a) {
        return D.fld(a.n, '<select data-c="gfat" data-id="' + a.id + '">' +
          [[4, 'd4'], [6, 'd6'], [8, 'd8'], [10, 'd10'], [12, 'd12'], [13, 'd12+1'], [14, 'd12+2'], [16, 'd12+4'], [18, 'd12+6'], [20, 'd12+8'], [22, 'd12+10']]
            .map(function (o) { return '<option value="' + o[0] + '"' + ((g.at[a.id] || 4) === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') +
          '</select>');
      }).join('') +
      D.fld('Защита', '<input type="number" data-c="gfnum" data-k="par" value="' + (g.par || 5) + '">') +
      D.fld('Стойкость без брони', '<input type="number" data-c="gfnum" data-k="tgh" value="' + (g.tgh || 5) + '">') +
      D.fld('Броня', '<input type="number" data-c="gfnum" data-k="arm" value="' + (g.arm || 0) + '">') +
      D.fld('Шаг', '<input type="number" data-c="gfnum" data-k="pace" value="' + (g.pace || 6) + '">') +
      D.fld('Размер', '<select data-c="gfsize">' + D.SIZES.map(function (s) {
        return '<option value="' + s.v + '"' + ((g.size || 0) === s.v ? ' selected' : '') + '>' +
          D.sgn(s.v) + ' ' + s.n + ' · атака по нему ' + D.sgn(s.atk) + '</option>';
      }).join('') + '</select>') +
      D.fld('Навыки: Название:кость через запятую', draftInput('gf-sk', typeof g.skDraft === 'string' ? g.skDraft : (g.sk || []).map(function (s) { return s.n + ':' + s.v; }).join(', ')), true) +
      D.fld('Атаки: название|навык|урон через ;', draftInput('gf-atk', typeof g.atkDraft === 'string' ? g.atkDraft : (g.atk || []).map(function (a) { return a.n + '|' + a.sk + '|' + a.dmg; }).join('; ')), true) +
      '<div class="fld full"><label>Особенности и слабости</label><textarea data-i="gfsp" placeholder="Регенерация кроме огня; ужас −2; захват…">' + esc(g.sp || '') + '</textarea></div>' +
      '<div class="fld full"><label class="tg"><input type="checkbox" data-c="gfwild"' + (g.wild ? ' checked' : '') +
      '> дикая карта: дикий кубик, три монеты, три раны</label></div></div>' +
      (allTr.length ? '<div class="gt">Особенности типа и выбранные</div><div class="bds">' + allTr.map(function (t) {
        var f = D.MTRAITS[t];
        return '<span class="b v" title="' + esc(f ? f.d : '') + '">' + esc(f ? f.n : t) +
          (autoTr.indexOf(t) >= 0 ? ' · тип' : '') + '</span>';
      }).join('') + '</div>' : '') +
      '<div class="genstep"><h4>Дополнительные особенности</h4><div class="chips" style="max-height:150px;overflow:auto">' +
      Object.keys(D.MTRAITS).map(function (t) {
        var on = (g.tr || []).indexOf(t) >= 0 || autoTr.indexOf(t) >= 0;
        return '<label class="' + (on ? 'on' : '') + '" title="' + esc(D.MTRAITS[t].d) + '">' +
          '<input type="checkbox" data-c="gftr" data-id="' + t + '"' + (on ? ' checked' : '') +
          (autoTr.indexOf(t) >= 0 ? ' disabled' : '') + '> ' + esc(D.MTRAITS[t].n) + '</label>';
      }).join('') + '</div></div>' +
      pickerBlock('edges', 'Черты', g, 'edges') +
      pickerBlock('powers', 'Силы', g, 'pws') +
      pickerBlock('gear', 'Снаряжение и оружие', g, 'ge') +
      '<div class="genstep"><h4>Итоговый статблок</h4><div class="out">' +
      D.AT.map(function (a) { return a.n + ' ' + dl(g.at[a.id] || 4); }).join(' · ') +
      '<br>Защита <b>' + (g.par || 5) + '</b> · Стойкость <b>' + ((g.tgh || 5) + (g.arm || 0)) +
      (g.arm ? ' (' + g.arm + ')' : '') + '</b> · Шаг <b>' + (g.pace || 6) + '</b> · Размер <b>' + D.sgn(g.size || 0) + '</b>' +
      '<br>Атаки: ' + atk.map(function (a) { return esc(a.n) + ' ' + esc(a.dmg); }).join(' · ') +
      '<br>Боевой рейтинг: <b>' + D.battleRating(e) + '</b>' +
      (g.ge && g.ge.length ? '<br>Снаряжение: ' + g.ge.map(function (x) { var it = D.gd(x); return it ? esc(it.n) : ''; }).filter(Boolean).join(', ') : '') +
      '</div></div>' +
      '<div class="fr" style="margin-top:10px">' +
      '<button class="btn bg sm" data-a="gfsave">' + ic('check') + ' В бестиарий</button>' +
      '<button class="btn bo sm" data-a="gftocombat">' + ic('cards') + ' Сохранить и в бой</button>' +
      '<button class="btn bh sm" data-a="gfreset">' + ic('x') + ' Очистить форму</button></div>';
  }
  function gmGen() {
    return '<h2>' + ic('spark') + ' Генератор монстров</h2><div class="chs">' +
      [['quick', 'Быстрый по буклету'], ['full', 'Расширенный']].map(function (x) {
        return '<button class="ch' + (D.ui.genTab === x[0] ? ' on' : '') + '" data-a="gentab" data-v="' + x[0] + '">' + x[1] + '</button>';
      }).join('') + '</div>' + (D.ui.genTab === 'full' ? gmGenFull() : gmGenQuick());
  }
  function gmTables() {
    return '<h2>' + ic('book') + ' Таблицы боя</h2>' +
      '<button class="btn sm filttog" data-a="tblfilt">Показать фильтры</button>' +
      '<div class="chs tblnav collapsed">' + D.TBL.map(function (t, i) {
        return '<button class="ch" data-a="gtblgo" data-id="' + i + '">' + esc(t.t) + '</button>';
      }).join('') + '</div>' +
      D.TBL.map(function (t, i) {
        return '<div id="gtbl-' + i + '" class="tblanchor"><h3>' + esc(t.t) + '</h3>' + D.tblHTML(t) + '</div>';
      }).join('') +
      '<h3>Манёвры</h3>' + D.tblHTML({
        cols: ['Манёвр', 'Условие', 'Эффект'],
        rows: D.MAN.map(function (m) { return [m.n, m.cond, m.full]; })
      });
  }
  D.tblHTML = function (t) {
    if (!t || !t.cols) return '';
    return '<div class="tblwrap"><table class="tbl"><thead><tr>' +
      t.cols.map(function (c) { return '<th>' + esc(c) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      t.rows.map(function (r) {
        return '<tr>' + r.map(function (v, i) { return '<td' + (i === 0 ? ' class="k"' : '') + '>' + esc(v) + '</td>'; }).join('') + '</tr>';
      }).join('') + '</tbody></table></div>';
  };
  D.findTable = function (n) { return D.find(D.TBL, n) || D.TBL.filter(function (t) { return t.t === n; })[0]; };

  D.views.gm = function () {
    var guest=D.netIsGuest&&D.netIsGuest(),tab = D.ui.gmTab;if(guest&&tab!=='combat'&&tab!=='tables')tab=D.ui.gmTab='combat';
    var nav = [['combat', 'Порядок хода', 'cards'], ['best', 'Бестиарий', 'skull'], ['gen', 'Генератор', 'spark'], ['tables', 'Таблицы боя', 'book']];
    if(guest)nav=nav.filter(function(x){return x[0]==='combat'||x[0]==='tables';});
    var body = tab === 'combat' ? (guest?D.netGuestGmRoster():D.netGmRoster ? D.netGmRoster() : '') + gmCombat() : tab === 'best' ? gmBest() : tab === 'gen' ? gmGen() : gmTables();
    return '<div class="lh in" data-layout-id="gm-screen"><div><h1 class="big">'+(guest?'Порядок хода':'Окно мастера')+'</h1>' +
      (guest?(D.ui.netBattleReturn?'<button class="btn bo sm" data-a="netbattleback">Назад к бою</button>':''):'<p class="sub">Порядок хода с индивидуальными счётчиками урона, боевой рейтинг и сложность сцены, бестиарий с особенностями типов, два генератора и все таблицы</p>')+'</div></div>' +
      '<div class="gmwrap" data-gm-role="'+(guest?'guest':'master')+'" data-layout-id="gm-wrap"><aside class="gmnav in" data-layout-id="gm-nav">' + nav.map(function (x) {
        return '<button class="' + (tab === x[0] ? 'on' : '') + '" data-a="gmtab" data-id="' + x[0] + '">' + ic(x[2]) + x[1] + '</button>';
      }).join('') + '</aside><div class="gmsec in" data-layout-id="gm-sec">' + body + '</div></div>';
  };

  /* ---------- сборка монстра ---------- */
  D.genPick = function (key, idx, card, silent) {
    var arr = D.GEN[key], row = arr[idx];
    if (!row) return;
    var data = null;
    if (key === 'role') data = { at: cp(row[2].at), sk: cp(row[2].sk), par: row[2].par, wpn: row[2].wpn };
    if (key === 'size') data = cp(row[2]);
    if (!D.S.gm.gen) D.S.gm.gen = {};
    D.S.gm.gen[key] = {
      idx: idx, card: card || row[0], label: row[1],
      note: (key === 'type' || key === 'spec') ? row[2] : '', data: data
    };
    var g = D.S.gm.gen;
    if (key === 'type' && row[3]) {
      var mt = D.mtype(row[3]);
      g.tr = mt ? mt.tr.slice() : [];
      var pm = /Шаг (\d+)/.exec(row[2] || '');
      if (pm) g.pace = parseInt(pm[1], 10);
    }
    if (key === 'size' && data) {
      var sm = D.SIZES.filter(function (s) { return s.v === data.size; })[0];
      if (sm && data.size >= 4) g.arm = Math.max(g.arm || 0, 2);
    }
    if (key === 'spec' && row[3]) {
      g.tr = g.tr || [];
      if (g.tr.indexOf(row[3]) < 0) g.tr.push(row[3]);
      if (row[3] === 'armor') g.arm = Math.max(g.arm || 0, 2);
    }
    if (!silent) { D.save(); D.render(true); }
  };
  D.genName = function (g) {
    var a = ['Когте', 'Тене', 'Крово', 'Гнило', 'Скало', 'Пепло', 'Ледо', 'Громо', 'Черно', 'Косто'];
    var b = ['зуб', 'шип', 'коготь', 'глаз', 'вой', 'хвост', 'крыл', 'жал', 'грыз', 'лап'];
    var s = a[Math.floor(Math.random() * a.length)] + b[Math.floor(Math.random() * b.length)];
    return s.charAt(0).toUpperCase() + s.slice(1) + (g && g.type ? ' ' + g.type.label.toLowerCase() : '');
  };
  D.genBuild = function () {
    var g = D.S.gm.gen || {};
    if (!g.role || !g.size) return null;
    var role = g.role.data, size = g.size.data;
    var str = size.st ? 12 + size.st : role.at.st;
    var at = cp(role.at);
    at.st = str;
    var atk = [{ n: 'Атака', sk: 'fighting', dmg: size.st ? 'Сила+d12+' + size.st : role.wpn }];
    if (g.spec && /Стрелковое/.test(g.spec.label)) atk.push({ n: 'Дальняя атака', sk: 'shooting', dmg: '2d6' });
    var arm = g.arm || 0;
    (g.ge || []).forEach(function (x) {
      var it = D.gd(x);
      if (!it) return;
      if (it.dmg) atk.push({ n: it.n, sk: it.c === 'melee' ? 'fighting' : 'shooting', dmg: it.dmg });
      if (it.ar) arm = Math.max(arm, it.ar);
    });
    var tr = (g.tr || []).slice();
    if (g.spec && /Мистический дар/.test(g.spec.label) && !g.pws) g.pws = ['bolt'];
    return {
      id: 'u_' + D.uid(), n: g.name || D.genName(g), t: (g.type && D.GEN.type[g.type.idx][3]) || 'beast',
      ico: g.ico || '👾', at: at, sk: cp(role.sk), par: role.par,
      tgh: size.tgh, arm: arm, pace: g.pace || 6, size: size.size || 0,
      atk: atk, pw: g.pws || [], ge: g.ge || [], edges: g.edges || [], tr: tr,
      sp: (g.spec ? g.spec.label + '. ' + (g.spec.note || '') : ''), wild: !!g.wild, custom: true
    };
  };
  D.parseFullGen = function () {
    var g = D.S.gm.full || {};
    var nm = D.val('gf-n').trim();
    if (!nm) return null;
    var sk = {};
    D.val('gf-sk').split(',').map(function (s) { return s.trim(); }).filter(Boolean).forEach(function (s) {
      var p = s.split(':'), n2 = p[0].trim(), f = null;
      D.SS.forEach(function (x) { if (x.n.toLowerCase() === n2.toLowerCase()) f = x; });
      sk[f ? f.id : n2] = parseInt(p[1], 10) || 4;
    });
    var atk = D.val('gf-atk').split(';').map(function (s) { return s.trim(); }).filter(Boolean).map(function (s) {
      var p = s.split('|');
      return { n: (p[0] || 'Атака').trim(), sk: (p[1] || 'fighting').trim(), dmg: (p[2] || 'Сила+d4').trim() };
    });
    var arm = g.arm || 0;
    (g.ge || []).forEach(function (x) {
      var it = D.gd(x);
      if (!it) return;
      if (it.dmg) atk.push({ n: it.n, sk: it.c === 'melee' ? 'fighting' : 'shooting', dmg: it.dmg });
      if (it.ar) arm = Math.max(arm, it.ar);
    });
    if (!atk.length) atk = [{ n: 'Атака', sk: 'fighting', dmg: 'Сила+d4' }];
    var mt = D.mtype(g.t || 'beast');
    var tr = mt ? mt.tr.slice() : [];
    (g.tr || []).forEach(function (t) { if (tr.indexOf(t) < 0) tr.push(t); });
    return {
      id: 'u_' + D.uid(), n: nm, t: g.t || 'beast', ico: g.ico || '👾',
      at: { ag: g.at.agility, sm: g.at.smarts, sp: g.at.spirit, st: g.at.strength, vg: g.at.vigor },
      sk: sk, par: g.par || 5, tgh: (g.tgh || 5), arm: arm, pace: g.pace || 6, size: g.size || 0,
      atk: atk, pw: g.pws || [], ge: g.ge || [], edges: g.edges || [], tr: tr,
      sp: g.sp || '', wild: !!g.wild, custom: true
    };
  };

  /* ---------- модальные окна мастера ---------- */
  D.gmStatFields288=function(e){return       '<div class="fg">' +
      D.AT.map(function (a) {
        return D.fld(a.n, D.sel('ge-' + a.id, [[4, 'd4'], [6, 'd6'], [8, 'd8'], [10, 'd10'], [12, 'd12'],
          [13, 'd12+1'], [14, 'd12+2'], [16, 'd12+4'], [18, 'd12+6'], [20, 'd12+8'], [22, 'd12+10']], D.mAtv(e, a.id)));
      }).join('') +
      D.fld('Защита', D.inp('ge-par', e.par, 'number')) +
      D.fld('Стойкость', D.inp('ge-tgh', e.tgh, 'number')) +
      D.fld('Броня', D.inp('ge-arm', e.arm || 0, 'number')) +
      D.fld('Шаг', D.inp('ge-pace', e.pace, 'number')) +
      D.fld('Размер', D.inp('ge-size', e.size || 0, 'number')) +
      D.fld('Атаки: название|навык|урон через ;', D.inp('ge-atk', (e.atk || []).map(function (a) {
        return a.n + '|' + a.sk + '|' + a.dmg;
      }).join('; ')), true) +
      D.fld('Навыки: Название:кость через запятую', D.inp('ge-sk', (e.sk || []).map(function (s) { return s.n + ':' + s.v; }).join(', ')), true) +
      '<div class="fld full"><label>Силы</label><div class="chips" style="max-height:130px;overflow:auto">' +
      D.POWERS().map(function (p) {
        var on = (e.pw || []).indexOf(p.id) >= 0;
        return '<label class="' + (on ? 'on' : '') + '"><input type="checkbox" data-c="gepw" data-id="' + p.id + '"' +
          (on ? ' checked' : '') + '> ' + esc(p.n) + '</label>';
      }).join('') + '</div></div>' +
      '<div class="fld full"><label>Снаряжение</label><div class="chips" style="max-height:130px;overflow:auto">' +
      D.GEAR().filter(function (x) { return ['melee', 'ranged', 'armor', 'shield'].indexOf(x.c) >= 0; }).map(function (x) {
        var on = (e.ge || []).indexOf(x.id) >= 0;
        return '<label class="' + (on ? 'on' : '') + '"><input type="checkbox" data-c="gege" data-id="' + x.id + '"' +
          (on ? ' checked' : '') + '> ' + esc(x.n) + '</label>';
      }).join('') + '</div></div>' +
      '<div class="fld full"><label>Особенности</label><textarea id="ge-sp">' + esc(e.sp || '') + '</textarea></div>' +
      D.fld('Особенностей для БР, пусто — авто', D.inp('ge-feat', e.feat == null ? '' : e.feat, 'number')) +
      '<div class="fld full"><label class="tg"><input type="checkbox" id="ge-wild"' + (e.wild ? ' checked' : '') +
      (e.fromChar ? ' disabled' : '') + '> дикая карта</label></div></div>';};
  D.gmEditModal = function (id) {
    var e = D.find(D.S.gm.combat, id);
    if (!e) return;
    D.modal(D.mh('Статблок: ' + e.name,D.gmStatFields288(e),D.okBtn('geditok',id)));
  };
  D.gmStatPatch288=function(e){
    if(!e||!e.at||!D.AT.every(a=>Number.isSafeInteger(e.at[a.id])&&e.at[a.id]>=2&&e.at[a.id]<=100)||!['par','tgh','pace','arm','size'].every(k=>Number.isSafeInteger(e[k])&&Math.abs(e[k])<=1000&&(k==='size'||e[k]>=0))||typeof e.sp!=='string'||e.sp.length>4000||e.feat!==null&&(!Number.isSafeInteger(e.feat)||e.feat<0||e.feat>1000)||!Array.isArray(e.atk)||!e.atk.length||e.atk.length>30||e.atk.some(a=>!a||!['n','sk','dmg'].every(k=>typeof a[k]==='string'&&a[k].length<=120))||!Array.isArray(e.sk)||e.sk.length>100||e.sk.some(a=>!a||typeof a.n!=='string'||a.n.length>100||!Number.isSafeInteger(a.v)||a.v<0||a.v>1000)||!['pw','ge','tr','edges'].every(k=>Array.isArray(e[k])&&e[k].length<=100&&e[k].every(x=>typeof x==='string'&&x.length<=100)))return null;
    var out={};['at','par','tgh','pace','arm','size','sp','feat','atk','sk','pw','ge','tr','edges'].forEach(k=>out[k]=D.cp(e[k]));out.at=Object.fromEntries(D.AT.map(a=>[a.id,e.at[a.id]]));return out;
  };
  D.gmDraftFighter288=function(row){
    var m=D.mon(row.mid||row.id);if(!m)return null;
    var e=D.gmMake(row.name||m.n,'',m.id,!!row.wild,'');
    if(row.stats288){var patch=D.gmStatPatch288(row.stats288);if(!patch)return null;Object.assign(e,patch);}
    e.wild=!!row.wild;e.ben=e.wild?3:0;e.side=row.side;return e;
  };
  D.gmDraftCard288=function(e,i){
    return '<details class="gcard" style="min-width:0"><summary class="ghead"><b class="gname">'+esc(e.name)+'</b><span class="b">'+(e.wild?'★ Дикая карта':'Статист')+'</span><span class="b bl">БР '+D.battleRating(e)+'</span></summary><div class="gder">Шаг '+e.pace+' · Защита '+e.par+' · Стойкость '+e.tgh+(e.arm?' ('+e.arm+')':'')+'</div><p class="mono">'+D.AT.map(a=>esc(a.n.slice(0,3))+' '+dl(D.mAtv(e,a.id))).join(' · ')+'</p><p>'+e.atk.map(a=>esc(a.n)+' · '+esc(a.dmg)).join(' · ')+'</p><p>'+esc(e.sp||'')+'</p>'+e.tr.map(t=>'<span class="b v">'+esc(D.MTRAITS[t]?.n||t)+'</span>').join('')+'<div><button class="btn bo sm" data-a="generatorStatEdit288" data-id="'+i+'">Редактор статблока</button></div></details>';
  };
  D.gmEdgesModal = function (id) {
    var e = D.find(D.S.gm.combat, id);
    if (!e) return;
    var br = D.battleRating(e);
    D.modal(D.mh('Черты бойца: ' + e.name,
      '<p>Боевой рейтинг сейчас <b style="color:var(--g2)">' + br + '</b>. Каждая черта и особенность добавляют +1. ' +
      'Рекомендация: ' + (br < 4 ? '1 черта' : br < 8 ? '1–2 черты' : br < 14 ? '2–3 черты' : '3 и более') + '.</p>' +
      '<div class="cat">' + D.EDGES().map(function (x) {
        var on = (e.edges || []).indexOf(x.id) >= 0;
        return '<button class="cc pick' + (on ? ' have' : '') + '" data-a="gmtedge" data-id="' + id + '" data-n="' + x.id + '">' +
          '<h4>' + esc(x.n) + (on ? ' ✓' : '') + '</h4><p>' + esc(x.d || '') + '</p></button>';
      }).join('') + '</div>', '<button class="btn bg" data-a="mclose">Готово</button>'));
  };
  D.gmStatesModal = function (id) {
    var e = D.find(D.S.gm.combat, id);
    if (!e) return;
    D.modal(D.mh('Состояния: ' + e.name,
      '<div class="rows">' + D.stateList().map(function (s) {
        var on = (e.states || []).indexOf(s.id) >= 0;
        return '<label class="row" style="cursor:pointer"><div class="rm"><b>' + esc(s.n) + '</b>' +
          '<small>' + esc(D.stateDef(s.id).d) + '</small></div>' +
          '<input type="checkbox" data-c="gmstate" data-id="' + id + '" data-k="' + s.id + '"' + (on ? ' checked' : '') + '></label>';
      }).join('') + '</div>', '<button class="btn bg" data-a="mclose">Готово</button>'));
  };
  D.gmPickCard = function (id) {
    const e=D.find(D.S.gm.combat,id), raised=e&&D.mobilityOrder266?.(e)?.quickness===2;
    D.modal(D.mh('Карта вручную', (raised?'<p class="sub">Проворство позволяет перетянуть физическую карту до 8 или старше.</p>':'')+
      '<div class="fg">' + D.fld('Достоинство', D.sel('pc-r', D.CARDS, D.CARDS[12])) +
      D.fld('Масть', D.sel('pc-s', [[0, '♠ пики'], [1, '♥ червы'], [2, '♦ бубны'], [3, '♣ трефы']], 0)) + '</div>',
      '<button class="btn bo" data-a="pcjoker" data-id="' + id + '">Джокер</button>' +
      '<button class="btn bg" data-a="pcok" data-id="' + id + '">' + ic('check') + ' Поставить</button>'));
  };

  /* ---------- действия мастера ---------- */
  A.gmtab = function (id) {
    if(D.netIsGuest&&D.netIsGuest()&&id!=='combat'&&id!=='tables')return;
    /* R36g: уходим из «Таблиц боя» — снимаем возможную заморозку страницы */
    if (document.body.classList.contains('filters-open')) A.tblfilt('tblfilt', document.querySelector('.gmsec > .filttog'));
    D.ui.gmTab = id; D.SND.play('tab'); D.render(true);
  };
  A.gentab = function (id, el) { D.ui.genTab = el.dataset.v; D.render(true); };
  A.bestcust = function () { D.ui.bestCust = !D.ui.bestCust; D.render(true); };
  A.besttype = function (id, el) { D.ui.bestT = el.dataset.v || ''; D.render(true); };
  A.gnext = function () {
    if(D.netRoundNext&&D.netRoundNext())return;
    var list = D.S.gm.combat, n = list.length,g=D.S.gm;
    if (!n) { D.SND.play('err'); return; }
    /* R28: выбывшие бойцы ход не получают — ищем ближайшего живого по кругу */
    var cur = D.S.gm.turn || 0, next = -1;
    var current=list[cur],fallback=-1;
    for (var k = 1; k <= n; k++) {
      var c = (cur + k) % n;
      if (!list[c].dead) { if(fallback<0)fallback=c;if(!D.gmSameTurn(list[c],current)){next=c;break;} }
    }
    if(next<0)next=fallback;
    if (next < 0) { D.SND.play('err'); D.toast('В бою не осталось живых бойцов', 'err'); return; }
    g.initiativeBoundary=next<=cur;
    if(g.initiativeBoundary)g.legacyBattleSeconds263=(g.legacyBattleSeconds263||0)+6;
    D.S.gm.turn = next;
    /* R29: тик таймеров состояний у ЖИВЫХ бойцов; истёкшие снимаются (R28 dead не тронут) */
    list.forEach(function (e) {
      if (e.dead || !e.stTimers) return;
      e.states = e.states || [];
      for (var tk in e.stTimers) {
        e.stTimers[tk] = (e.stTimers[tk] || 0) - 1;
        if (e.stTimers[tk] > 0) continue;
        delete e.stTimers[tk];
        var si = e.states.indexOf(tk);
        if (si >= 0) e.states.splice(si, 1);
        if (tk === 'shaken') e.sh = false;
      }
    });
    D.save(); D.SND.play('tick'); D.render(true);
    var live=list[next].netRef && D.netBattleInfo && D.netBattleInfo(list[next]);
    D.toast('Ходит: ' + (live?live.player.heroName:list[next].name), 'ok');
  };
  A.gmben = function (id, el) {
    D.S.gm.ben = Math.max(0, (D.S.gm.ben || 0) + (+el.dataset.n));
    D.save(); D.SND.play('coin'); D.render(true);
  };
  A.gcadd = function () {
    var chId = D.val('gc-char'), mid = D.val('gc-mon');
    var nm = D.val('gc-name').trim(), pl = D.val('gc-player').trim(), wild = D.chk('gc-wild');
    var count=Number(D.val('gc-count')||1),group=D.chk('gc-group');
    if(!Number.isInteger(count)||count<1||count>30||(chId&&count>1)){D.toast('Количество 1–30; герой добавляется по одному','err');return;}
    if (chId) {
      var c = D.get(chId);
      D.gmAdd(c ? c.name : nm, pl, '', true, chId);
      D.toast('Герой в бою: дикая карта, счётчик урона свой', 'ok');
    } else if (mid) {
      var m = D.mon(mid);
      D.gmBulkAdd(nm || (m ? m.n : 'Монстр'), pl, mid, wild,count,group);
      D.toast('Монстр в бою', 'ok');
    } else if (nm) {
      D.gmBulkAdd(nm, pl, '', wild,count,group);
      D.toast('Боец добавлен', 'ok');
    } else { D.SND.play('err'); D.toast('Выберите героя, монстра или впишите имя', 'err'); return; }
    D.ui.gmTab = 'combat'; D.SND.play('ok'); D.render(true);
  };
  function localRows(){return D.S.gm.combat.filter(function(e){return !e.netRef&&!e.combatRoomId&&!e.dead&&(e.wo||0)<=(e.wild?3:1)&&(e.fa||0)<=2;});}
  D.localDeckStart=function(){var g=D.S.gm,rows=localRows();if(g.initiative&&D.initDeckValid(g.initiative))return true;
    if(!rows.length||rows.some(function(e){return e.card;})&&!g.initiativeBoundary){D.toast('Виртуальную колоду можно включить на новой подготовке раунда','i');return false;}
    rows.forEach(function(e){e.card=null;});g.id='';g.initiative=D.initDeck();g.battleEpoch=D.uid();g.battleRound={number:1,rev:1,phase:'cards',current:'',done:[],held:[],prepared:{},requests:[]};g.initiativeBoundary=false;return true;};
  A.gdeckvirtual=function(){if(D.localDeckStart()){D.save();D.render(true);}};
  D.localInitiativeBar=function(){return !D.S.gm.initiative&&!D.S.gm.battleRound?'<button class="btn bo sm" data-a="gdeckvirtual">Виртуальная колода</button>':'';};
  A.gcard = function (id) {
    var e = D.find(D.S.gm.combat, id);
    if (!e||e.dead) return;
    if(D.netRoundCanCard&&!D.netRoundCanCard(e))return;
    var before=cp(D.S);
    if(!D.netRoundRandom||D.netRoundRandom(e)===null){if(!D.localDeckStart()||!D.netRoundRandom(e))return;}
    if(!e.card)return;
    if(D.save()===false){D.S=before;D.render(true);D.toast('Карта не сохранена, расход отменён','err');return;} D.SND.play('flip'); D.render(true);
    if (e.card.j) D.toast(e.name + ': джокер! +2 к проверкам и урону', 'ok');
  };
  /* R28: выбывшие бойцы всегда в конце списка, внутри групп — по карте.
     Array.prototype.sort стабилен, поэтому прежний порядок внутри каждой
     группы сохраняется. */
  function gmByCard(x, y) {
    if (!!x.dead !== !!y.dead) return x.dead ? 1 : -1;
    return D.cardVal(y.card) - D.cardVal(x.card);
  }
  A.gmdeal = function () {
    if(D.netRoundDeal&&D.netRoundDeal())return;
    /* карту тянет только живой: у выбывших прежняя карта не меняется */
    if(D.localDeckStart())D.netRoundDeal();
  };
  A.gpick = function (id) { if((D.S.gm.initiative&&!(D.netBattleRoomId&&D.netBattleRoomId())||D.netRoundChoice&&D.netRoundChoice(D.find(D.S.gm.combat,id)))){D.toast('Виртуальная карта не заменяется вручную','i');return;}var e=D.find(D.S.gm.combat,id);if(e&&D.netRoundCanCard&&!D.netRoundCanCard(e)){D.toast('Карты выбираются до начала раунда','i');return;} D.gmPickCard(id); };
  A.pcok = function (id) {
    var e = D.find(D.S.gm.combat, id);
    if (e&&(!D.netRoundCanCard||D.netRoundCanCard(e))&&(!(D.S.gm.initiative)||e.combatRoomId)) { var cd={r:D.val('pc-r'),s:+D.val('pc-s')};var result=D.netRoundSetCard?D.netRoundSetCard(e,cd):null;if(result===false)return;if(result===null)D.gmSetCard(e,cd); D.mc(); D.save(); D.SND.play('flip'); D.render(true); }
  };
  A.pcjoker = function (id) {
    var e = D.find(D.S.gm.combat, id);
    if (e&&(!D.netRoundCanCard||D.netRoundCanCard(e))&&(!(D.S.gm.initiative)||e.combatRoomId)) { var cd={j:true};var result=D.netRoundSetCard?D.netRoundSetCard(e,cd):null;if(result===false)return;if(result===null)D.gmSetCard(e,cd); D.mc(); D.save(); D.SND.play('flip'); D.render(true); D.toast('Джокер!', 'ok'); }
  };
  A.gwild = function (id) {
    var e = D.find(D.S.gm.combat, id);
    if (!e || e.fromChar) return;
    e.wild = !e.wild;
    e.ben = e.wild ? 3 : 0;
    if (!e.wild) e.wo = Math.min(e.wo, 1);
    D.save(); D.SND.play('tick'); D.render(true);
  };
  A.gmside = function (id) {
    var e = D.find(D.S.gm.combat, id);
    if (!e) return;
    e.side = e.side === 'hero' ? 'foe' : 'hero';
    D.save(); D.render(true);
  };
  A.gmasterben=function(id){
    var e=D.find(D.S.gm.combat,id),pool=D.S.gm.ben;
    if(!e||e.netRef||e.summonRef||D.netIsGuest&&D.netIsGuest()||!Number.isSafeInteger(pool)||pool<1)return;
    D.S.gm.ben=pool-1;
    if(D.save()===false){D.S.gm.ben=pool;D.toast('Расход монеты не сохранён','err');return;}
    D.SND.play('coin');D.render(true);
  };
  A.gben = function (id, el) {
    var e = D.find(D.S.gm.combat, id);
    if (!e) return;
    e.ben = Math.max(0, (e.ben || 0) + (+el.dataset.n));
    D.save(); D.SND.play('coin'); D.patchCard(id);
  };
  A.gwo = function (id, el) {
    var e = D.find(D.S.gm.combat, id);
    if (!e) return;
    var n = +el.dataset.n, cap = e.wild ? 3 : 1;
    if(e.netRef||D.netIsGuest&&D.netIsGuest()||!Number.isInteger(n)||n<1||n>cap)return;
    var next=e.wo===n?n-1:n;if(D.gmWoundSet257)D.gmWoundSet257(e,next);else e.wo=next;
    if (e.wo > cap && e.states.indexOf('dying') < 0) e.states.push('dying');
    if (e.wo <= cap) e.states = e.states.filter(function (s) { return s !== 'dying'; });
    D.save(); D.SND.play('thud'); D.patchCard(id);
  };
  A.gfa = function (id, el) {
    var e = D.find(D.S.gm.combat, id);
    if (!e) return;
    var n = +el.dataset.n;
    e.fa = e.fa === n ? n - 1 : n;
    D.save(); D.SND.play('down'); D.patchCard(id);
  };
  A.gdying = function (id) {
    var e = D.find(D.S.gm.combat, id);
    if (!e) return;
    var cap = e.wild ? 3 : 1;
    if(e.netRef||D.netIsGuest&&D.netIsGuest())return;
    if (e.wo > cap) { if(D.gmWoundSet257)D.gmWoundSet257(e,0);else e.wo=0; e.states = e.states.filter(function (s) { return s !== 'dying'; }); }
    else { if(D.gmWoundSet257)D.gmWoundSet257(e,cap+1);else e.wo=cap+1; if (e.states.indexOf('dying') < 0) e.states.push('dying'); }
    D.save(); D.SND.play('thud'); D.patchCard(id);
  };
  A.gsh = function (id) {
    var e = D.find(D.S.gm.combat, id);
    if (!e) return;
    e.sh = !e.sh;
    if (e.sh) { if (e.states.indexOf('shaken') < 0) e.states.push('shaken'); }
    else e.states = e.states.filter(function (s) { return s !== 'shaken'; });
    D.save(); D.SND.play('thud'); D.patchCard(id);
  };
  D.gmApplyDamage=function(e,damage,ap){
    if(!e||e.netRef)return null;
    e.dmg={u:damage,ap:ap};e.states=e.states||[];
    /* R45: если «Потрясён» стоит чипом/галочкой, а флаг отстал — подтягиваем флаг,
       иначе счётчик отмечает на одну рану меньше (повторное попадание по потрясённой цели) */
    if (D.isShaken(e) && !e.sh) e.sh = true;
    var res = D.calcDamage(e.dmg.u || 0, D.gmTough269?D.gmTough269(e):e.tgh || 4, e.dmg.ap || 0, e.arm || 0, D.isShaken(e));
    e.log = e.log || [];
    if (!res.hit) e.log.unshift('Урон не пробил');
    else {
      e.sh = true;
      if (e.states.indexOf('shaken') < 0) e.states.push('shaken');
      var cap = e.wild ? 3 : 1;
      var oldWo=e.wo||0,next=Math.min(cap+1,oldWo+res.wounds);if(D.gmWoundSet257)D.gmWoundSet257(e,next);else e.wo=next;
      if (e.wo > cap && e.states.indexOf('dying') < 0) e.states.push('dying');
      e.log.unshift('Шок' + (res.wounds ? ' + ' + res.wounds + ' ран' : ''));
    }
    e.log = e.log.slice(0, 3);
    return res;
  };
  A.gdapply = function (id) {
    var e = D.find(D.S.gm.combat, id);
    if (!e) return;
    var res=D.gmApplyDamage(e,e.dmg?e.dmg.u||0:12,e.dmg&&e.dmg.ap||0);
    if(!res)return;
    D.save(); D.SND.play(res.hit ? 'thud' : 'down'); D.render(true);
    D.toast(e.name + ': ' + (res.hit ? 'шок' + (res.wounds ? ' и ' + res.wounds + ' ран' : '') : 'урон не пробил'), res.hit ? 'ok' : 'i');
  };
  A.gdsoak = function (id) {
    var e = D.find(D.S.gm.combat, id);
    if (!e) return;
    if (!e.wild || (e.ben || 0) <= 0) { D.SND.play('err'); D.toast('Впитывание требует дикую карту и монету', 'err'); return; }
    e.ben--;
    var removed = Math.min(e.wo || 0, 1);
    if(D.gmWoundSet257)D.gmWoundSet257(e,Math.max(0,(e.wo||0)-1));else e.wo=Math.max(0,(e.wo||0)-1);
    var cap = e.wild ? 3 : 1;
    if (e.wo <= cap) {
      e.states = e.states.filter(function (s) { return s !== 'dying'; });
      if (e.wo === 0) { e.sh = false; e.states = e.states.filter(function (s) { return s !== 'shaken'; }); }
    }
    e.log = e.log || [];
    e.log.unshift('Впитано ' + removed + ' ран');
    e.log = e.log.slice(0, 3);
    D.save(); D.SND.play('ok'); D.render(true);
    D.toast(e.name + ': впитана 1 рана, монета потрачена', 'ok');
  };
  A.gdclear = function (id) {
    var e = D.find(D.S.gm.combat, id);
    if (!e) return;
    if(D.gmWoundSet257)D.gmWoundSet257(e,0);else e.wo=0; e.fa = 0; e.sh = false; e.states = []; e.log = [];
    D.save(); D.render(true);
  };
  A.gststate = function (id) { D.gmStatesModal(id); };
  /* R30: чип активного состояния в карточке бойца — тап снимает состояние.
     Делегация клика общая (`app7.js:27-35`: closest('[data-a]') → D.act[...]),
     поэтому app7.js не правится. Логика зеркалит ветку снятия чекбокса
     data-c="gmstate": splice id из e.states, сброс e.sh для shaken, удаление
     таймера ходов. Модификаторы R29 не меняются — они читают e.states. */
  A.gmsttoggle = function (id, el) {
    var e = D.find(D.S.gm.combat, id);
    if (!e || !el) return;
    var k = el.dataset.k;
    if (!k) return;
    e.states = e.states || [];
    var i = e.states.indexOf(k);
    if (i >= 0) e.states.splice(i, 1);
    if (k === 'shaken') e.sh = false;
    if (e.stTimers) delete e.stTimers[k];
    D.save(); D.patchCard(id);
  };
  A.gmedges = function (id) { D.gmEdgesModal(id); };
  A.gmtedge = function (id, el) {
    var e = D.find(D.S.gm.combat, id);
    if (!e) return;
    e.edges = e.edges || [];
    var t = el.dataset.n, i = e.edges.indexOf(t);
    if (i >= 0) e.edges.splice(i, 1); else e.edges.push(t);
    D.save(); D.gmEdgesModal(id); D.patchCard(id);
  };
  A.gedit = function (id) { D.gmEditModal(id); };
  D.gmReadStat288=function(e){
    e.at = {};
    D.AT.forEach(function (a) { e.at[a.id] = +D.val('ge-' + a.id) || 4; });
    e.par = D.numv('ge-par'); e.tgh = D.numv('ge-tgh'); e.arm = D.numv('ge-arm');
    e.pace = D.numv('ge-pace'); e.size = D.numv('ge-size');
    e.sp = D.val('ge-sp');
    e.feat = D.val('ge-feat') === '' ? null : D.numv('ge-feat');
    e.pw = [];
    document.querySelectorAll('[data-c="gepw"]:checked').forEach(function (x) { e.pw.push(x.dataset.id); });
    e.ge = [];
    document.querySelectorAll('[data-c="gege"]:checked').forEach(function (x) { e.ge.push(x.dataset.id); });
    e.atk = D.val('ge-atk').split(';').map(function (s) { return s.trim(); }).filter(Boolean).map(function (s) {
      var p = s.split('|');
      return { n: (p[0] || 'Атака').trim(), sk: (p[1] || 'fighting').trim(), dmg: (p[2] || 'Сила+d4').trim() };
    });
    if (!e.atk.length) e.atk = [{ n: 'Атака', sk: 'fighting', dmg: 'Сила+d4' }];
    e.sk = D.val('ge-sk').split(',').map(function (s) { return s.trim(); }).filter(Boolean).map(function (s) {
      var p = s.split(':');
      return { n: p[0].trim(), v: parseInt(p[1], 10) || 4 };
    });
    if (!e.fromChar) { e.wild = D.chk('ge-wild'); e.ben = e.wild ? 3 : 0; }
    return e;
  };
  A.geditok = function (id) {
    var e = D.find(D.S.gm.combat, id);
    if (!e) return;
    D.gmReadStat288(e);
    D.mc(); D.save(); D.SND.play('ok'); D.render(true);
  };
  A.gdel = function (id) {
    if(D.netBattleGuardRemoval&&D.netBattleGuardRemoval(id))return;
    if(D.npcSyncCombat)D.npcSyncCombat();
    var active=D.S.gm.combat[D.S.gm.turn||0];
    D.S.gm.combat = D.S.gm.combat.filter(function (x) { return x.id !== id; });
    var pos=D.S.gm.combat.findIndex(function(x){return x===active||D.gmSameTurn(x,active);});
    if(pos>=0)D.S.gm.turn=pos;else if ((D.S.gm.turn || 0) >= D.S.gm.combat.length) D.S.gm.turn = 0;if(!D.S.gm.combat.length)delete D.S.gm.legacyBattleSeconds263;
    D.save(); D.SND.play('down'); D.render(true);
  };
  A.gmsort = function () {
    D.S.gm.combat.sort(gmByCard);D.gmCluster(D.S.gm.combat);
    D.S.gm.turn = 0;
    D.save(); D.SND.play('flip'); D.render(true);
    D.toast('Отсортировано по картам: пики старшие', 'ok');
  };
  A.gmclear = function () {
    if(D.netBattleGuardRemoval&&D.netBattleGuardRemoval())return;
    D.conf('Очистить бой?', 'Список порядка хода опустеет. Персонажи и бестиарий не пострадают.', 'Очистить', function () {
      if(D.netBattleGuardRemoval&&D.netBattleGuardRemoval())return;
      var before=cp(D.S),network=D.netBattleRecordClear&&D.netBattleRecordClear();
      if(!network)D.push('очистка боя');
      if(D.npcSyncCombat)D.npcSyncCombat();
      D.S.gm.combat = []; D.S.gm.turn = 0;delete D.S.gm.initiative;delete D.S.gm.battleRound;delete D.S.gm.battleEpoch;delete D.S.gm.battleTime263;delete D.S.gm.legacyBattleSeconds263;delete D.S.gm.initiativeBoundary;
      if(D.save()===false){D.S=before;D.render(true);D.toast('Очистка не сохранена','err');return;}
      if(network&&D.netCommandBarrier)D.netCommandBarrier();
      D.render(true);
      D.toast('Бой очищен', 'i',network?'':'Отменить');
    });
  };
  A.gbadd = function (id) {
    var m = D.mon(id);
    D.gmAdd(m ? m.n : 'Монстр', '', id, false, '');
    D.ui.gmTab = 'combat'; D.SND.play('ok'); D.render(true);
  };
  A.gbaddw = function (id) {
    var m = D.mon(id);
    D.gmAdd(m ? m.n : 'Монстр', '', id, true, '');
    D.ui.gmTab = 'combat'; D.SND.play('ok'); D.render(true);
  };
  A.gdraw = function (key) {
    var arr = D.GEN[key];
    D.genPick(key, Math.floor(Math.random() * arr.length), D.cardLabel(D.drawCard()));
    D.SND.play('flip');
  };
  A.gauto = function () {
    D.S.gm.gen = {};
    ['type', 'role', 'size', 'spec'].forEach(function (k) {
      D.genPick(k, Math.floor(Math.random() * D.GEN[k].length), D.cardLabel(D.drawCard()), true);
    });
    var g = D.S.gm.gen;
    g.ab = 'magic'; g.pws = ['bolt']; g.ge = []; g.edges = [];
    g.name = D.genName(g);
    D.save(); D.SND.play('ok'); D.render(true);
    D.toast('Монстр собран: ' + g.name, 'ok');
  };
  A.greset = function () { D.S.gm.gen = null; D.save(); D.render(true); };
  A.gfreset = function () { D.S.gm.full = null; D.save(); D.render(true); };
  A.genpicknone = function (id, el) {
    var kind = el.dataset.kind;
    var key = kind === 'gear' ? 'ge' : kind === 'powers' ? 'pws' : 'edges';
    var store = D.ui.genTab === 'full' ? D.S.gm.full : D.S.gm.gen;
    if (store) store[key] = [];
    D.save(); D.render(true);
  };
  A.gsave = function () {
    var g = D.S.gm.gen;
    if (g) g.name = D.val('gn-name').trim() || g.name;
    var built = D.genBuild();
    if (!built) { D.SND.play('err'); D.toast('Сначала выберите роль и размер', 'err'); return; }
    D.S.custom.monsters.push(built);
    D.S.gm.gen = null;
    D.save(); D.SND.play('ok'); D.ui.gmTab = 'best'; D.render(true);
    D.toast('Монстр сохранён в бестиарий: ' + built.n, 'ok');
  };
  A.gtocombat = function () {
    var g = D.S.gm.gen;
    if (g) g.name = D.val('gn-name').trim() || g.name;
    var built = D.genBuild();
    if (!built) { D.SND.play('err'); D.toast('Сначала выберите роль и размер', 'err'); return; }
    D.S.custom.monsters.push(built);
    D.gmAdd(built.n, '', built.id, built.wild, '');
    D.S.gm.gen = null;
    D.save(); D.SND.play('ok'); D.ui.gmTab = 'combat'; D.render(true);
    D.toast('Монстр сохранён и добавлен в бой', 'ok');
  };
  A.gfsave = function () {
    var built = D.parseFullGen();
    if (!built) { D.SND.play('err'); D.toast('Впишите имя монстра', 'err'); return; }
    D.S.custom.monsters.push(built);
    D.S.gm.full = null;
    D.save(); D.SND.play('ok'); D.ui.gmTab = 'best'; D.render(true);
    D.toast('Монстр сохранён: ' + built.n, 'ok');
  };
  A.gftocombat = function () {
    var built = D.parseFullGen();
    if (!built) { D.SND.play('err'); D.toast('Впишите имя монстра', 'err'); return; }
    D.S.custom.monsters.push(built);
    D.gmAdd(built.n, '', built.id, built.wild, '');
    D.S.gm.full = null;
    D.save(); D.SND.play('ok'); D.ui.gmTab = 'combat'; D.render(true);
    D.toast('Монстр сохранён и в бою', 'ok');
  };
  A.gtblgo = function (id) {
    /* R36g: перед переходом к таблице снимаем заморозку и сворачиваем фильтры,
       иначе зафиксированное body не даст прокрутить к якорю */
    if (document.body.classList.contains('filters-open')) A.tblfilt('tblfilt', document.querySelector('.gmsec > .filttog'));
    var el = document.getElementById('gtbl-' + id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  /* R36b: «Показать фильтры» — сворачивает/разворачивает строку чипов.
     Состояние не сохраняется: при открытии вкладки блок всегда свёрнут. */
  A.tblfilt = function (id, el) {
    var box = document.querySelector('.gmsec .chs.tblnav');
    if (!box) return;
    var hidden = box.classList.toggle('collapsed');
    /* R36g: фильтры открыты → тело страницы заморожено (body.filters-open),
       скроллится только сам блок фильтров (max-height:50vh; overflow-y:auto).
       body становится position:fixed, поэтому текущий скролл страницы
       переносим в top, а при закрытии возвращаем плавно на место. */
    if (!hidden) {
      box.dataset.fy = String(window.pageYOffset || 0);
      document.body.style.top = '-' + box.dataset.fy + 'px';
      document.body.classList.add('filters-open');
    } else {
      var fy = parseInt(box.dataset.fy, 10) || 0;
      document.body.classList.remove('filters-open');
      document.body.style.top = '';
      window.scrollTo(0, fy);
    }
    if (el) el.textContent = hidden ? 'Показать фильтры' : 'Скрыть фильтры';
    D.SND.play('tab');
  };
})();