/* Дневник Авантюриста · Deluxe — приложение 2: интерфейс, список, папки, обмен файлами */
(function () {
  'use strict';
  var D = (window.SW = window.SW || {});
  var esc = D.esc, ic = D.ic, cl = D.cl, dl = D.dl, cp = D.cp;
  var $ = function (s) { return document.querySelector(s); };
  D.$ = $;

  /* ---------- звук ---------- */
  D.soundVolume=function(){var n=Number(D.S&&D.S.pf&&D.S.pf.soundVolume);return Number.isFinite(n)?Math.max(0,Math.min(100,n)):38;};
  D.SND = {
    ctx: null, on: true, master: null,
    get: function () {
      if (!this.on) return null;
      try {
        if (!this.ctx) {
          var A = window.AudioContext || window.webkitAudioContext;
          if (!A) return null;
          this.ctx = new A();
          this.master = this.ctx.createGain();
          this.master.gain.value = D.soundVolume()/100;
          this.master.connect(this.ctx.destination);
        }
        if (this.ctx.state === 'suspended') this.ctx.resume();
        return this.ctx;
      } catch (e) { return null; }
    },
    tone: function (f, dur, type, vol) {
      var c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain();
      o.type = type || 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(vol || 0.1, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.02);
    },
    noise: function (dur, vol, freq) {
      var c = this.ctx, t = c.currentTime, len = Math.floor(c.sampleRate * dur);
      var b = c.createBuffer(1, len, c.sampleRate), a = b.getChannelData(0);
      for (var i = 0; i < len; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / len);
      var s = c.createBufferSource(); s.buffer = b;
      var f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq || 2000;
      var g = c.createGain(); g.gain.value = vol || 0.06;
      s.connect(f); f.connect(g); g.connect(this.master); s.start(t);
    },
    play: function (kind) {
      if (!this.get()) return;
      try {
        if (kind === 'tick') { this.noise(0.04, 0.07, 2600); this.tone(1500, 0.05, 'square', 0.035); }
        else if (kind === 'down') { this.noise(0.04, 0.05, 1300); this.tone(800, 0.06, 'square', 0.035); }
        else if (kind === 'tab') { this.noise(0.07, 0.035, 900); }
        else if (kind === 'coin') { this.tone(2093, 0.18, 'sine', 0.07); this.tone(2637, 0.22, 'sine', 0.045); }
        else if (kind === 'ok') { this.tone(523, 0.12, 'triangle', 0.08); this.tone(784, 0.18, 'triangle', 0.07); }
        else if (kind === 'thud') { this.tone(110, 0.18, 'sine', 0.11); this.noise(0.06, 0.06, 500); }
        else if (kind === 'flip') { this.noise(0.08, 0.05, 1600); }
        else if (kind === 'err') { this.tone(170, 0.11, 'square', 0.045); }
      } catch (e) { /* звук не критичен */ }
    }
  };

  /* ---------- кости и шаги ---------- */
  var SHAPES = {
    4: ['<polygon points="24,5 44,42 4,42"/>', 31],
    6: ['<rect x="7" y="7" width="34" height="34" rx="7"/>', 25],
    8: ['<polygon points="24,4 44,24 24,44 4,24"/>', 25],
    10: ['<polygon points="24,3 43,20 24,45 5,20"/>', 25],
    12: ['<polygon points="24,4 43,18 36,42 12,42 5,18"/>', 25]
  };
  D.die = function (v, type, size, bonus) {
    var face = v > 12 ? 12 : (v || 4);
    var s = SHAPES[face] || SHAPES[6];
    var label = v === 0 ? '—' : (v > 12 ? '12+' + (v - 12) : String(v));
    var bs = bonus ? '<tspan font-size="10" fill="#ffd67e">' + (bonus > 0 ? '+' + bonus : bonus) + '</tspan>' : '';
    return '<svg class="die ' + (type || '') + (v === 0 ? ' z' : '') + '" width="' + (size || 44) +
      '" height="' + (size || 44) + '" viewBox="0 0 48 48">' + s[0] +
      '<text x="24" y="' + s[1] + '" font-size="' + (v > 12 ? 11 : (bonus ? 13 : 16)) + '">' + label + bs + '</text></svg>';
  };
  D.step = function (kind, id, v, disM, disP, hint, popKey, bonus) {
    return '<div class="stp">' +
      '<button class="sb" data-a="' + kind + '" data-id="' + esc(id) + '" data-dir="-1" data-fk="' + kind + esc(id) + 'm"' + (disM ? ' disabled' : '') + ' aria-label="Меньше">' + ic('minus') + '</button>' +
      '<span class="sd' + (D.ui.pop === popKey ? ' pop' : '') + '">' + D.die(v, kind === 'at' ? '' : 't', 45, bonus) + '</span>' +
      '<button class="sb" data-a="' + kind + '" data-id="' + esc(id) + '" data-dir="1" data-fk="' + kind + esc(id) + 'p"' + (disP ? ' disabled' : '') + ' aria-label="Больше">' + ic('plus') + '</button>' +
      (hint ? '<span class="cst">' + hint + '</span>' : '') + '</div>';
  };
  D.bonusCtl = function (kind, id, val) {
    return '<span class="bplus" title="Гарантированная прибавка">' +
      '<button class="sb mini" data-a="bonus" data-k="' + kind + '" data-id="' + esc(id) + '" data-n="-1">−</button>' +
      '<b>' + (val > 0 ? '+' + val : val) + '</b>' +
      '<button class="sb mini" data-a="bonus" data-k="' + kind + '" data-id="' + esc(id) + '" data-n="1">+</button></span>';
  };

  /* ---------- измерители ---------- */
  D.meter = function (label, spent, total) {
    var over = spent > total, n = Math.min(total, 18), p = '', i;
    for (i = 0; i < n; i++) p += '<span class="pip' + (i < spent ? (over && i >= total ? ' o' : ' f') : '') + '"></span>';
    if (over) for (i = 0; i < Math.min(spent - total, 6); i++) p += '<span class="pip o"></span>';
    return '<div class="met"><div class="mt"><span>' + label + '</span><b class="' + (over ? 'bad' : '') + '">' +
      spent + '<i>/' + total + '</i></b></div><div class="pips">' + p + '</div></div>';
  };
  D.barW = function (label, cur, total, cls, unit) {
    var pc = total ? cl(100 * cur / total, 0, 100) : 0, bad = cur > total;
    return '<div class="met"><div class="mt"><span>' + label + '</span><b class="' + (bad ? 'bad' : '') + '">' +
      cur + '<i>/' + total + (unit || '') + '</i></b></div>' +
      '<div class="bar"><i class="' + (bad ? 'bad' : (cls || '')) + '" style="width:' + pc + '%"></i></div></div>';
  };
  D.barM = function (label, left, total, cls) {
    var bad = left < 0, used = Math.max(0, total - Math.max(0, left));
    var pc = total ? cl(100 * used / total, 0, 100) : 0;
    return '<div class="met"><div class="mt"><span>' + label + '</span><b class="' + (bad ? 'bad' : '') + '">' +
      D.mn(left) + '<i> из ' + D.mn(total) + '</i></b></div>' +
      '<div class="bar"><i class="' + (bad ? 'bad' : (cls || '')) + '" style="width:' + (bad ? 100 : pc) + '%"></i></div></div>';
  };
  D.seal = function (c, size) {
    size = size || 50;
    return '<span class="seal" style="--hue:hsl(' + c.hue + ',65%,52%);width:' + size + 'px;height:' + size +
      'px;font-size:' + Math.round(size * 0.46) + 'px">' + c.emb + '</span>';
  };
  D.bons = function (list) {
    return (list || []).map(function (b) {
      return '<span class="bon' + (b.n < 0 ? ' neg' : '') + '">' + D.sgn(b.n) + ' ' + esc(b.s) + '</span>';
    }).join(' ');
  };
  D.reqH = function (e, c) {
    var q = e.q || {}, p = [{ l: D.RK[e.r || 0], ok: D.rankOf(c.xp) >= (e.r || 0) || (D.setOn('bornHero') && !c.locked) }], a, s;
    if (q.at) for (a in q.at) p.push({ l: D.AN[a] + ' ' + dl(q.at[a]), ok: c.at[a] >= q.at[a] });
    if (q.sk) for (s in q.sk) p.push({ l: D.skName(c, s) + ' ' + dl(q.sk[s]), ok: D.sv(c, s) >= q.sk[s] });
    if (q.ed) q.ed.forEach(function (i) { var d = D.ed(i); p.push({ l: d ? d.n : i, ok: D.hs(c, i) }); });
    if (q.any) p.push({
      l: q.any.map(function (x) { return D.skName(c, x[0]) + ' ' + dl(x[1]); }).join(' или '),
      ok: q.any.some(function (x) { return D.sv(c, x[0]) >= x[1]; })
    });
    if (q.arc) p.push({ l: 'Мистический дар', ok: !!D.arcane(c) });
    if (c.quillMode) p.forEach(function (x) { x.ok = true; });
    return '<div class="rq">' + p.map(function (x) {
      return '<span class="' + (x.ok ? '' : 'no') + '">' + (x.ok ? '✓ ' : '✗ ') + esc(x.l) + '</span>';
    }).join('') + '</div>';
  };
  D.coinIco = function (filled) {
    return '<svg viewBox="0 0 24 24" class="coinic' + (filled ? ' f' : '') + '"><circle cx="12" cy="12" r="9"/>' +
      '<path d="M12 7l1.6 3.4 3.7.4-2.8 2.6.8 3.6-3.3-1.9-3.3 1.9.8-3.6L6.7 10.8l3.7-.4z"/></svg>';
  };

  /* ---------- раны: усталость слева, череп в центре, раны справа ---------- */
  D.woundBlock = function (c) {
    var wo = cl(c.res.wo, 0, 4), fa = cl(c.res.fa, 0, 3), d = D.dv(c), i;
    var h = '<div class="wrow"><div class="wside"><span class="wlbl">Усталость' + (d.fpen ? ' −' + d.fpen : '') + '</span><div class="wicons">';
    for (i = 2; i >= 1; i--) h += '<button class="wic' + (i <= fa ? ' ff' : '') + '" data-a="fa" data-n="' + i + '" title="Усталость ' + i + '">' + ic('zz') + '</button>';
    h += '</div></div><div class="wmid"><span class="wlbl">При смерти</span>' +
      '<button class="wic big sk' + ((wo > 3 || fa > 2) ? ' f' : '') + '" data-a="dying" title="Четвёртая рана или третья усталость">' + ic('skull') + '</button></div>' +
      '<div class="wside"><span class="wlbl">Раны' + (d.wpen ? ' −' + d.wpen : '') + '</span><div class="wicons">';
    for (i = 1; i <= 3; i++) h += '<button class="wic' + (i <= wo ? ' f' : '') + '" data-a="wo" data-n="' + i + '" title="Рана ' + i + '">' + ic('drop') + '</button>';
    h += '</div></div></div>';
    if (d.pen) h += '<div class="wpen2">Штраф к проверкам и Шагу: <b>−' + d.pen + '</b>' +
      (d.loadPen ? ' · перегруз −' + d.loadPen + ' к Ловкости и Силе' : '') + '</div>';
    return h;
  };
  D.stateChips = function (c) {
    return '<div class="stchips">' + D.stateList().map(function (s) {
      var on = c.states.indexOf(s.id) >= 0;
      return '<button class="ch' + (on ? ' on' : '') + '" data-a="sttoggle" data-id="' + s.id +
        '" title="' + esc(D.stateDef(s.id).d) + '">' + esc(s.n) + '</button>';
    }).join('') + '</div>';
  };
  D.injuryBlock = function (c) {
    var rows = c.injuries.map(function (j) {
      var eff = j.at ? D.AN[j.at] + ' −1 ступень' : (j.hind && D.hd(j.hind) ? D.hd(j.hind).d : 'по решению ведущего');
      return '<div class="row"><div class="rm"><b>' + esc(j.n) + '</b> ' +
        (j.temp ? '<span class="sev minor">временное</span>' : '<span class="sev major">постоянное</span>') +
        '<small>' + esc(eff) + '</small></div>' +
        '<button class="ib" data-a="injdel" data-id="' + j.id + '" title="Убрать">' + ic('x') + '</button></div>';
    }).join('');
    return '<div class="gt">Увечья</div>' +
      (rows ? '<div class="rows">' + rows + '</div>' : '<p class="sub">Увечий нет.</p>') +
      '<div class="fr" style="margin-top:8px"><button class="btn bd sm" data-a="injury">' + ic('skull') + ' Таблица увечий 2d6</button></div>';
  };

  /* ---------- тосты и модальные окна ---------- */
  D.toast = function (msg, kind, action) {
    var box = $('#ts');
    if (!box) return;
    var el = document.createElement('div'), interactive=action&&typeof action==='object'&&typeof action.open==='function',life = action ? 6800 : 4200;
    el.className = 'toast';
    el.innerHTML = ic(kind === 'err' ? 'warn' : kind === 'ok' ? 'check' : 'spark') +
      '<span class="m">' + esc(msg) + '</span>' +
      (interactive?'<button type="button" class="a request-toast-action">'+esc(action.label||'Открыть')+'</button>':action?'<button class="a" data-a="undo">' + esc(action) + '</button>':'') +
      '<button class="ib" style="width:26px;height:26px;border:none" data-a="tx">' + ic('x') + '</button>' +
      '<span class="tb" style="--life:' + life + 'ms"></span>';
    if (kind === 'err') el.style.borderColor = 'rgba(230,72,46,.5)';
    if(interactive){el.classList.add('request-toast');el.addEventListener('click',function(e){if(e.target.closest('[data-a="tx"]'))return;D.closeToast(el);action.open();});}
    box.appendChild(el);
    var guard = 0;
    while (box.children.length > 4 && guard < 10) { box.firstChild.remove(); guard++; }
    el._t = setTimeout(function () { D.closeToast(el); }, life);
  };
  var requestToastSeen=null;
  D.requestToastOnce=function(key,msg,open){
    if(!requestToastSeen){try{requestToastSeen=JSON.parse(localStorage.getItem('sw.requests.toast.v1')||'[]');if(!Array.isArray(requestToastSeen))requestToastSeen=[];}catch(e){requestToastSeen=[];}}
    if(requestToastSeen.indexOf(key)>=0)return false;requestToastSeen.push(key);requestToastSeen=requestToastSeen.slice(-500);
    try{localStorage.setItem('sw.requests.toast.v1',JSON.stringify(requestToastSeen));}catch(e){}
    D.toast(msg,'i',open?{label:'Рассмотреть',open:open}:undefined);return true;
  };
  D.closeToast = function (el) {
    if (!el || el._closed) return;
    el._closed = true;
    clearTimeout(el._t);
    el.classList.add('out');
    setTimeout(function () { if (el.parentNode) el.remove(); }, 220);
  };
  var modalScroll = null;
  D.modal = function (html) {
    var r = $('#md');
    if (modalScroll === null) {
      modalScroll = window.scrollY || window.pageYOffset || 0;
      document.body.style.setProperty('--sw-modal-top', -modalScroll + 'px');
      document.documentElement.classList.add('sw-modal-open');
      document.body.classList.add('sw-modal-open');
    }
    r.hidden = false;
    r.innerHTML = '<div class="scrim" data-a="mclose"></div><div class="mbox">' + html + '</div>';
  };
  D.mc = function () {
    if (D.cloudClose266) D.cloudClose266();
    $('#md').hidden = true; $('#md').innerHTML = ''; D.ui.cf = null;
    if (modalScroll !== null) {
      var y = modalScroll; modalScroll = null;
      document.body.classList.remove('sw-modal-open');
      document.documentElement.classList.remove('sw-modal-open');
      document.body.style.removeProperty('--sw-modal-top');
      window.scrollTo({top:y,left:0,behavior:'instant'});
    }
  };
  D.conf = function (title, text, okLabel, fn) {
    D.ui.cf = fn;
    D.modal('<div class="mh"><h3>' + esc(title) + '</h3><button class="ib" data-a="mclose">' + ic('x') + '</button></div>' +
      '<div class="mb"><p>' + esc(text) + '</p></div>' +
      '<div class="mf"><button class="btn bh" data-a="mclose">Отмена</button>' +
      '<button class="btn bg" data-a="mok">' + esc(okLabel) + '</button></div>');
  };
  D.val = function (id) { var e = document.getElementById(id); return e ? e.value : ''; };
  D.numv = function (id) { var v = parseFloat(D.val(id)); return isNaN(v) ? 0 : v; };
  D.chk = function (id) { var e = document.getElementById(id); return !!(e && e.checked); };
  D.fld = function (label, inner, full) {
    return '<div class="fld' + (full ? ' full' : '') + '"><label>' + label + '</label>' + inner + '</div>';
  };
  D.inp = function (id, v, type) {
    return '<input id="' + id + '" type="' + (type || 'text') + '" value="' + esc(v == null ? '' : v) + '">';
  };

  /* R81-W3: постоянное имя профиля (не зависит от персонажа, комнаты и транспорта) */
  var PROFILE_KEY = 'sw.user.name.v1';
  function profileClean(v) { return String(v == null ? '' : v).replace(/^\s+|\s+$/g, '').slice(0, 60).replace(/^\s+|\s+$/g, ''); }
  function profileFromSession() {
    var o = null;
    try { var raw = localStorage.getItem('sw.net.session.v1'); if (!raw) return null; o = JSON.parse(raw); } catch (e) { return null; }
    if (!o || typeof o !== 'object' || Object.prototype.toString.call(o) === '[object Array]') return null;
    var role = o.role === 'host' ? 'host' : (o.role === 'guest' ? 'guest' : ''), nm = profileClean(o.name);
    if (!role) return null;
    if (role === 'host') nm = profileClean(nm.replace(/^Мастер(\s+|$)/, ''));
    return (!nm || nm === 'Игрок' || nm === 'Мастер') ? null : nm;
  }
  D.profileName = function () {
    var raw = null, mig;
    try { raw = localStorage.getItem(PROFILE_KEY); } catch (e) { raw = null; }
    if (raw !== null) return profileClean(raw);
    mig = profileFromSession();
    if (mig) { try { localStorage.setItem(PROFILE_KEY, mig); } catch (e) { } return mig; }
    try { localStorage.setItem(PROFILE_KEY, ''); } catch (e) { }
    return '';
  };
  D.profileSetName = function (value) {
    var v = profileClean(value);
    try { localStorage.setItem(PROFILE_KEY, v); } catch (e) { }
    try { if (window.SW && SW.net && typeof SW.net.profileChanged === 'function') SW.net.profileChanged(); } catch (e) { }
    return v;
  };
  D.profileDisplayName = function (role) {
    var base = D.profileName();
    if (role !== 'host') return base || 'Игрок';
    var b = profileClean(base.replace(/^Мастер(\s+|$)/, ''));
    return b ? ('Мастер ' + b) : 'Мастер';
  };
  D.profileSyncFields = function (srcId) {
    var v = D.profileName();
    ['profile-name', 'net-name'].forEach(function (id) {
      var el = (id === srcId) ? null : document.getElementById(id);
      if (el && el.value !== v) el.value = v;
    });
  };
  D.sel = function (id, opts, v) {
    return '<select id="' + id + '">' + opts.map(function (o) {
      var a = Array.isArray(o) ? o[0] : o, b = Array.isArray(o) ? o[1] : o;
      return '<option value="' + esc(a) + '"' + (String(a) === String(v) ? ' selected' : '') + '>' + esc(b) + '</option>';
    }).join('') + '</select>';
  };
  D.mh = function (title, body, foot) {
    return '<div class="mh"><h3>' + esc(title) + '</h3><button class="ib" data-a="mclose">' + ic('x') + '</button></div>' +
      '<div class="mb">' + body + '</div><div class="mf">' + foot + '</div>';
  };
  D.okBtn = function (action, id) {
    return '<button class="btn bh" data-a="mclose">Отмена</button>' +
      '<button class="btn bg" data-a="' + action + '"' + (id ? ' data-id="' + id + '"' : '') + '>' + ic('check') + ' Сохранить</button>';
  };
  D.searchBox = function (key, placeholder, value) {
    return '<label class="sr">' + ic('search') + '<input data-i="' + key + '" placeholder="' + esc(placeholder) +
      '" value="' + esc(value) + '"></label>';
  };

  /* b196: a single, UI-only filter and fold store. Nothing is written into a
     character/campaign save or sent over the network. Scope families let
     existing handlers continue to update their ordinary D.ui fields. */
  var UIC_KEY='sw.ui.compact.v1',uiCompact=null,filterFamilies=Object.create(null),filterSpecs=Object.create(null);
  function compactState(){if(uiCompact)return uiCompact;try{uiCompact=JSON.parse(localStorage.getItem(UIC_KEY)||'{}');}catch(e){uiCompact={};}if(!uiCompact||typeof uiCompact!=='object'||Array.isArray(uiCompact))uiCompact={};['filters','folds','bags','nav'].forEach(function(k){if(!uiCompact[k]||typeof uiCompact[k]!=='object'||Array.isArray(uiCompact[k]))uiCompact[k]={};});return uiCompact;}
  function saveCompact(){try{localStorage.setItem(UIC_KEY,JSON.stringify(compactState()));}catch(e){}}
  function compatibleUi(v,d){return Array.isArray(d)?Array.isArray(v)&&v.length<100&&v.every(function(x){return typeof x==='string';}):typeof v===typeof d;}
  D.filterScope=function(key,family,defaults){
    var state=compactState(),old=filterFamilies[family];filterSpecs[key]={family:family,defaults:defaults};
    if(old!==key){
      if(old&&filterSpecs[old])saveFilters(old);
      var saved=state.filters[key],values=saved&&saved.values||{};
      Object.keys(defaults).forEach(function(k){var d=defaults[k];D.ui[k]=cp(compatibleUi(values[k],d)?values[k]:!old&&compatibleUi(D.ui[k],d)?D.ui[k]:d);});
      filterFamilies[family]=key;
    }return key;
  };
  function saveFilters(key){var spec=filterSpecs[key];if(!spec)return;var m=compactState().filters,old=m[key]||{},values={};Object.keys(spec.defaults).forEach(function(k){var d=spec.defaults[k],v=D.ui[k];values[k]=cp(compatibleUi(v,d)?v:d);});
    if(JSON.stringify(old.values)!==JSON.stringify(values)){m[key]={open:!!old.open,values:values};saveCompact();}
  }
  D.filterCount=function(key){var spec=filterSpecs[key];if(!spec)return 0;return Object.keys(spec.defaults).reduce(function(n,k){var d=spec.defaults[k],v=D.ui[k];return n+(Array.isArray(d)?(Array.isArray(v)?v.length:0):v!==d?1:0);},0);};
  D.filterPanel=function(key,search,controls,extra){
    saveFilters(key);var open=!!(compactState().filters[key]||{}).open,count=D.filterCount(key);
    return '<div class="filter-wrap" data-filter-section="'+esc(key)+'"><div class="filter-row">'+(search||'')+'<button type="button" class="btn bo sm filter-toggle" data-a="filterToggle" data-id="'+esc(key)+'" aria-expanded="'+open+'"><span class="filter-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 5h18l-7 8v6l-4-2v-4z"/></svg></span> Фильтры <span class="filter-count">'+count+'</span><span class="filter-chevron" aria-hidden="true">▾</span></button>'+(extra||'')+'</div><div class="filter-body"'+(open?'':' hidden')+'>'+controls+'<button type="button" class="btn bh sm filter-reset" data-a="filterReset" data-id="'+esc(key)+'"'+(!count?' disabled':'')+'>Сбросить фильтры</button></div></div>';
  };
  D.foldBlock=function(key,label,body,defaultOpen,preview,cls,forceOpen){
    var m=compactState().folds,open=forceOpen|| (Object.prototype.hasOwnProperty.call(m,key)?!!m[key]:!!defaultOpen);
    return '<details class="compact-fold '+esc(cls||'')+'" data-compact-fold="'+esc(key)+'"'+(forceOpen?' data-force-open="1"':'')+(open?' open':'')+'><summary><b>'+esc(label)+'</b>'+(preview?'<span class="fold-preview">'+esc(preview)+'</span>':'')+'</summary><div class="compact-fold-body">'+body+'</div></details>';
  };
  document.addEventListener('toggle',function(e){var el=e.target;if(!el||!el.isConnected||!el.dataset||!el.dataset.compactFold||el.dataset.forceOpen)return;var key=el.dataset.compactFold,m=compactState().folds;if(m[key]!==el.open){m[key]=el.open;saveCompact();}},true);
  D.bagUi=function(hero,mode,available,defaultTab){var m=compactState().bags,key=hero+'|'+mode,x=m[key];if(!x||typeof x!=='object'||Array.isArray(x))x=m[key]={tab:defaultTab,order:[]};var old=JSON.stringify(x);x.order=(Array.isArray(x.order)?x.order:[]).filter(function(k,i,a){return available.includes(k)&&a.indexOf(k)===i;});available.forEach(function(k){if(x.order.indexOf(k)<0)x.order.push(k);});if(!available.includes(x.tab))x.tab=defaultTab;if(old!==JSON.stringify(x))saveCompact();return x;};
  D.bagUiSave=function(){saveCompact();};
  function keepNav(view){
    var nav=view.querySelector('nav.tabs[data-hero]');if(!nav)return;var key=nav.dataset.hero,s=compactState().nav,target=Number(s[key])||0;
    function fit(){if(!nav.isConnected)return;nav.scrollLeft=Math.max(0,target);var active=nav.querySelector('.tab.on');if(active){var a=active.getBoundingClientRect(),b=nav.getBoundingClientRect();if(a.left<b.left)nav.scrollLeft-=b.left-a.left;else if(a.right>b.right)nav.scrollLeft+=a.right-b.right;}target=nav.scrollLeft;s[key]=target;}
    fit();var x=nav.scrollLeft;if(window.requestAnimationFrame)window.requestAnimationFrame(function(){if(nav.isConnected&&Math.abs(nav.scrollLeft-x)<2)fit();});
    var timer=null;nav.addEventListener('scroll',function(){if(!nav.isConnected)return;s[key]=nav.scrollLeft;if(timer)clearTimeout(timer);timer=setTimeout(function(){saveCompact();},120);},{passive:true});
  }

  window.addEventListener('pagehide',function(){var nav=document.querySelector('#view nav.tabs[data-hero]');if(nav){compactState().nav[nav.dataset.hero]=nav.scrollLeft;saveCompact();}});
  /* ---------- отрисовка ---------- */
  // b215: remember only a real local sheet (including a master's NPC), not a roster identity.
  function rememberSheet(){
    if(!['editor','sheet'].includes(D.ui.v)||!D.cur())return;
    var c=D.cur(),old=D.ui.returnSheet;
    D.ui.returnSheet={id:c.id,v:D.ui.v,tab:D.ui.tab,scroll:old&&old.id===c.id&&old.tab===D.ui.tab?old.scroll:0};
  }
  function returnButton(){
    var state=D.ui.returnSheet,c=state&&D.get(state.id),el=$('#return-hero215');if(!el)return;
    el.hidden=!c;if(!c)return;
    var name=String(c.name||'').trim()||'Герой';el.textContent=Array.from(name)[0].toLocaleUpperCase('ru');el.title='К персонажу: '+name;el.setAttribute('aria-label',el.title);el.setAttribute('aria-current',String(D.ui.id===c.id&&['editor','sheet'].includes(D.ui.v)));
  }
  document.addEventListener('click',function(e){
    if(!e.target.closest||!e.target.closest('#top [data-a="go"],[data-a="netbattlequick"],[data-a="netbattleopen"]'))return;
    rememberSheet();if(D.ui.returnSheet&&['editor','sheet'].includes(D.ui.v))D.ui.returnSheet.scroll=window.scrollY||0;
  },true);
  D.render = function (soft) {
    try {
      var view = $('#view');
      if (!view) return;
      var y = window.scrollY;
      var oldNav=view.querySelector('nav.tabs[data-hero]');if(oldNav){compactState().nav[oldNav.dataset.hero]=oldNav.scrollLeft;saveCompact();}
      // A details toggle event is asynchronous. Capture actual open state before a synchronous rerender replaces its DOM.
      if(oldNav&&D.ui.openCont)view.querySelectorAll('details[data-zone-group]').forEach(function(e){D.ui.openCont['b211-zone:'+oldNav.dataset.hero+':'+e.dataset.zoneGroup]=e.open;});
      var ae = document.activeElement;
      var fk = ae && ae.dataset ? ae.dataset.fk : null;
      var ss = ae && ae.selectionStart;
      var sum = $('#sum'), st = sum ? sum.scrollTop : 0;
      document.body.dataset.v = D.ui.v;
      if ((D.ui.v === 'editor' || D.ui.v === 'sheet') && !D.cur()) { D.ui.v = 'list'; D.ui.id = null; }
      rememberSheet();returnButton();
      if (!soft) { D.nav(); D.crumbs(); }
      var fn = D.views[D.ui.v] || D.views.list;
      view.innerHTML = fn();
      keepNav(view);
      if (soft) {
        var anims = view.querySelectorAll('.in');
        for (var i = 0; i < anims.length; i++) anims[i].classList.remove('in');
      }
      D.bulkH();
      D.shockRefresh260?.();
      D.refreshMemo265?.();
      if(D.ui.v==='editor'&&D.ui.tab==='cmb'&&D.combatDockSync)D.combatDockSync();
      window.scrollTo(0, y);
      var sum2 = $('#sum');
      if (sum2) sum2.scrollTop = st;
      if (fk) {
        var el = document.querySelector('[data-fk="' + fk + '"]');
        if (el && !el.disabled) {
          el.focus({ preventScroll: true });
          if (ss != null && el.setSelectionRange && el.type === 'text') {
            try { el.setSelectionRange(ss, ss); } catch (e) { }
          }
        }
      }
      if (D.ui.pop) setTimeout(function () { D.ui.pop = null; }, 340);
      var boot = $('#boot');
      if (boot) boot.style.display = 'none';
    } catch (e) { D.fatal(e); }
  };
  D.patchSum = function () {
    var c = D.cur();
    if (!c) return;
    var s = $('#sum');
    if (s && D.sumH) { var t = s.scrollTop; s.innerHTML = D.sumH(c, D.dv(c)); s.scrollTop = t; }
  };
  D.patchCard = function (id) {
    var e = null, idx = 0;
    D.S.gm.combat.forEach(function (x, i) { if (x.id === id) { e = x; idx = i; } });
    if (!e || !D.gmCard) return;
    if(D.netRoundManaged&&D.netRoundManaged(e)){D.render(true);return;}
    var el = document.querySelector('[data-gcard="' + id + '"]');
    if (el) {
      var tmp = document.createElement('div');
      tmp.innerHTML = D.gmCard(e, idx);
      if (tmp.firstChild) el.parentNode.replaceChild(tmp.firstChild, el);
    }
  };
  D.fatal = function (e) {
    try {
      var b = document.getElementById('ft');
      if (!b) return;
      b.style.display = 'block';
      var m = e && e.message ? e.message : String(e);
      var st = e && e.stack ? String(e.stack).split('\n').slice(0, 3).join(' | ') : '';
      b.innerHTML = '<b>Ошибка приложения</b>' + esc(m) + '<br><span style="opacity:.7">' + esc(st) + '</span>' +
        '<div class="fa"><button class="btn bg sm" onclick="location.reload()">Перезагрузить</button>' +
        '<button class="btn bd sm" onclick="try{localStorage.removeItem(\'' + D.KEY + '\')}catch(x){};location.reload()">Сбросить данные</button>' +
        '<button class="btn bh sm" onclick="document.getElementById(\'ft\').style.display=\'none\'">Скрыть</button></div>';
      var bo = document.getElementById('boot');
      if (bo) bo.style.display = 'none';
    } catch (x) { }
  };

  /* ---------- навигация ---------- */
  D.nav = function () {
    var items = [['list', 'Персонажи', 'users'], ['ref', 'Справочник', 'compass'], ['rules', 'Лок. правила', 'gear'], ['gm', D.netIsGuest&&D.netIsGuest()?'Порядок хода':'Мастер', 'cards']];
    $('#nav').innerHTML = items.map(function (x) {
      return '<button class="nv' + (x[0] === 'gm' ? ' gm' : '') + (D.ui.v === x[0] ? ' on' : '') +
        '" data-a="go" data-v="' + x[0] + '" aria-label="'+esc(x[1])+'" title="'+esc(x[1])+'">' + ic(x[2]) + '<span>' + x[1] + '</span></button>';
    }).join('');
  };
  D.crumbs = function () {
    var c = D.cur(), h = '';
    if (c && D.ui.v !== 'list' && D.ui.v !== 'editor' && D.ui.v !== 'sheet') {
      h += '<button class="cb back" data-a="open" data-id="' + c.id + '">' + ic('back') + ' ' + esc(c.name || 'Без имени') + '</button>';
    }
    if (c && (D.ui.v === 'editor' || D.ui.v === 'sheet')) {
      h += '<button class="cb' + (D.ui.v === 'editor' ? ' on' : '') + '" data-a="open" data-id="' + c.id + '">' + esc(c.name || 'Без имени') + '</button>';
    }
    if (D.ui.v === 'sheet') h += '<span style="color:var(--fa)">›</span><button class="cb on">Лист</button>';
    $('#crumbs').innerHTML = h;
  };

  /* ---------- файлы ---------- */
  D.dload = function (name, data) {
    var b = new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' });
    var u = URL.createObjectURL(b), a = document.createElement('a');
    a.href = u; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(u); }, 2000);
  };
  D.tload = function (name, text) {
    var b = new Blob([text], { type: 'text/plain;charset=utf-8' });
    var u = URL.createObjectURL(b), a = document.createElement('a');
    a.href = u; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(u); }, 2000);
  };
  D.slug = function (s) {
    return (s || 'hero').toLowerCase().replace(/[^a-zа-яё0-9]+/gi, '-').replace(/^-+|-+$/g, '') || 'hero';
  };
  D.exp1 = function (id) {
    var c = D.get(id);
    if (!c) return;
    D.dload(D.slug(c.name) + '.deluxe.json', { app: 'swdeluxe', v: 17, char: c, custom: D.S.custom });
    D.toast('Персонаж выгружен', 'ok');
  };
  D.expN = function (ids) {
    var a = D.S.chars.filter(function (c) { return ids.indexOf(c.id) >= 0; });
    if (!a.length) return;
    D.dload('personazhi.deluxe.json', { app: 'swdeluxe', v: 17, chars: a, custom: D.S.custom });
    D.toast('Выгружено: ' + a.length, 'ok');
  };
  D.backup = function () {
    D.dload('dnevnik-backup.json', { app: 'swdeluxe', v: 17, chars: D.S.chars, folders: D.S.folders, custom: D.S.custom, notes: D.S.notes, rules: D.S.rules, states: D.S.states, gm: D.S.gm, pf: D.S.pf });
    D.toast('Резервная копия сохранена', 'ok');
  };
  D.imp = function (file) {
    var r = new FileReader();
    r.onload = function () {
      try {
        var d = JSON.parse(r.result), added = 0, arr = [];
        if (d.char) arr = [d.char];
        else if (Array.isArray(d.chars)) arr = d.chars;
        else if (Array.isArray(d)) arr = d;
        else if (d.at && d.name != null) arr = [d];
        arr.forEach(function (x) {
          var c = D.norm(x);
          c.id = D.uid(); c.ut = Date.now();
          D.detachCampaign(c); /* imported heroes are independent copies */
          D.S.chars.unshift(c); added++;
        });
        if (Array.isArray(d.folders)) d.folders.forEach(function (f) { if (!D.find(D.S.folders, f.id)) D.S.folders.push(f); });
        if (d.custom) for (var k in D.S.custom) {
          if (Array.isArray(d.custom[k])) d.custom[k].forEach(function (it) {
            /* powOv/pwHide: только по id (у оверрайда нет имени, x.n === it.n дал бы ложное совпадение) */
            var byId = k === 'powOv' || k === 'pwHide';
            if (!D.S.custom[k].some(function (x) { return byId ? x.id === it.id : (x.id === it.id || x.n === it.n); })) D.S.custom[k].push(it);
          });
        }
        if (Array.isArray(d.notes)) d.notes.forEach(function (n) {
          D.S.notes.push({ id: D.uid(), title: n.title || '', body: n.body || '', pin: !!n.pin, charId: '', ct: n.ct || Date.now(), ut: Date.now() });
        });
        if (d.rules && !added) D.S.rules = Object.assign(D.S.rules, d.rules);
        if (!added && !d.custom && !d.notes) throw new Error('в файле нет данных дневника');
        D.save(); D.render(); D.SND.play('ok');
        D.toast('Принято персонажей: ' + added, 'ok');
      } catch (e) { D.SND.play('err'); D.toast('Файл не прочитан: ' + e.message, 'err'); }
    };
    r.readAsText(file);
  };

  /* ---------- список персонажей ---------- */
  function filtered() {
    var q = D.ui.q.trim().toLowerCase(), a = D.S.chars.slice(), chip = D.S.pf.chip;
    if (chip === 'casters') a = a.filter(function (c) { return D.arcane(c); });
    else if (chip === 'warriors') a = a.filter(function (c) { return D.sv(c, 'fighting') >= 8 || D.sv(c, 'shooting') >= 8; });
    else if (chip === 'locked') a = a.filter(function (c) { return c.locked; });
    else if (chip === 'draft') a = a.filter(function (c) { return !c.locked; });
    else if (chip.indexOf('folder:') === 0) a = a.filter(function (c) { return c.folder === chip.slice(7); });
    if (q) a = a.filter(function (c) { return (c.name + ' ' + c.concept + ' ' + D.RC[c.race].n).toLowerCase().indexOf(q) >= 0; });
    if (D.S.pf.sort === 'name') a.sort(function (x, y) { return x.name.localeCompare(y.name, 'ru'); });
    else if (D.S.pf.sort === 'new') a.sort(function (x, y) { return y.ut - x.ut; });
    else if (D.S.pf.sort === 'xp') a.sort(function (x, y) { return y.xp - x.xp; });
    return a;
  }
  D.filtered = filtered;

  /* b197: folders are a projection of authoritative local sheets and campaign IDs.
     The same card is rendered once even for a broken/ambiguous old association. */
  D.campaignFolders=function(){
    var list=[],host=new Map(),guest=new Map(),api=D.net&&D.net.online,activeGuest=!!(api&&api.state&&api.state.active&&api.state.role==='guest');
    (D.S.rooms||[]).forEach(function(r){if(!r||!r.id)return;var g={id:'host:'+r.id,name:r.name||'Кампания',role:'host',roomId:r.id,canCreate:!activeGuest&&(!r.rulesData||!!D.campaignData(r.rulesData)),rows:[]};host.set(r.id,g);list.push(g);});
    (api&&api.campaigns?api.campaigns():[]).forEach(function(r){if(!r||!r.code)return;var key=D.campaignKey(r),g={id:'guest:'+(key||r.code),name:r.name||'Кампания',role:'guest',code:r.code,canCreate:!!(key&&r.rulesData&&r.rulesHave===r.rulesRev&&r.rulesRev>0&&!D.campaignHero(r)),rows:[]};if(key&&guest.has(key))return;if(key)guest.set(key,g);list.push(g);});
    var free={id:'free',name:'Свободные персонажи',role:'free',rows:[]},broken={id:'broken',name:'Требуют проверки привязки',role:'broken',rows:[]};
    D.S.chars.forEach(function(c){
      var cs=c.campaign&&c.campaign.key,hs=D.localCampaignRooms(c),g=cs?guest.get(cs):hs.length===1?host.get(hs[0].id):null;
      // Do not hide malformed/ambiguous legacy sheets, or auto-migrate them.
      if(c.campaignBroken||hs.length>1||cs&&(hs.length||c.hostCampaign)||c.hostCampaign&&!host.has(c.hostCampaign.roomId)||cs&&!g||c.hostCampaign&&c.hostCampaign.role==='npc'&&!hs.some(function(r){return (Array.isArray(r.npcs)?r.npcs:[]).some(function(n){return n&&n.heroId===c.id;});}))broken.rows.push(c);
      else (g||free).rows.push(c);
    });list.push(free);if(broken.rows.length)list.push(broken);return list;
  };
  function folderSignature(groups){return JSON.stringify(groups.map(function(g){return [g.id,g.name,g.canCreate,g.rows.map(function(c){return c.id;})];}));}
  D.refreshCampaignFolders=function(){if(D.ui.v!=='list')return;var el=$('#grid');if(!el)return;var g=D.campaignFolders();if(D.ui.campaignFolderSig!==folderSignature(g))el.innerHTML=D.gridH(g);};
  D.gridH=function(groups){
    groups=groups||D.campaignFolders();D.ui.campaignFolderSig=folderSignature(groups);
    var a=filtered(),search=!!D.ui.q.trim()||D.S.pf.chip!=='all';
    return groups.map(function(g){
      var rows=a.filter(function(c){return g.rows.includes(c);});if(search&&!rows.length)return '';
      var buttons=g.role==='host'?'<button class="btn bo sm" data-a="campaignHostNew" data-id="'+esc(g.roomId)+'" data-role="hero"'+(g.canCreate?'':' disabled')+'>+ Герой мастера</button><button class="btn bo sm" data-a="campaignHostNew" data-id="'+esc(g.roomId)+'" data-role="npc"'+(g.canCreate?'':' disabled')+'>+ Полный NPC</button><button class="btn bo sm" data-a="netnpcback" data-id="'+esc(g.roomId)+'">К кампании</button>':g.role==='guest'?'<button class="btn bo sm" data-a="netheronew" data-id="'+esc(g.code)+'"'+(g.canCreate?'':' disabled')+'>+ Герой игрока</button><button class="btn bo sm" data-a="campaignFolderOpen" data-id="'+esc(g.code)+'">К кампании</button>':g.role==='free'?'<button class="btn bo sm" data-a="new">+ Свободный герой</button>':'';
      var role=g.role==='host'?'Мастер':g.role==='guest'?'Игрок':g.role==='broken'?'Проверьте кампанию, листы сохранены':'Локально';
      return D.foldBlock('campaign-folder:'+g.id,g.name+' · '+g.rows.length,'<div class="campaign-folder-actions">'+buttons+'</div><div class="grid campaign-folder-grid">'+(rows.length?cardsH(rows):'<p class="sub">Нет персонажей.</p>')+'</div>',true,role,'campaign-folder',search&&rows.length>0);
    }).join('')||'<div class="emp"><h3>Никого не нашли</h3><button class="btn bo" data-a="clearf">Сбросить фильтры</button></div>';
  };
  function cardsH(a) {
    var draggable = D.S.pf.sort === 'manual';
    return a.map(function (c, i) {
      var d = D.dv(c), sel = D.ui.sel.indexOf(c.id) >= 0;
      var bad = c.locked ? 0 : d.w.filter(function (x) { return x.bad; }).length;
      var fo = D.find(D.S.folders, c.folder);
      return '<article class="card in' + (sel ? ' sel' : '') + '" style="--d:' + Math.min(i * 40, 320) + 'ms" data-card="' + c.id + '">' +
        '<div class="ct">' + (draggable ? '<span class="grip" data-drag="' + c.id + '">' + ic('grip') + '</span>' : '') +
        D.seal(c) + '<div class="cid"><h3>' + esc(c.name || 'Без имени') + '</h3>' +
        '<p>' + esc(c.concept || 'концепция не задана') + '</p></div>' +
        '<input type="checkbox" class="box" data-c="sel" data-id="' + c.id + '"' + (sel ? ' checked' : '') + ' aria-label="Выбрать"></div>' +
        '<div class="md">' + D.AT.map(function (x) {
          /* TASK B: превью в списке показывает ту же кость, что лист и «Основное» (D.atBase) */
          return '<span' + (D.injAtTip(c, x.id) ? ' title="' + esc(D.injAtTip(c, x.id)) + '"' : '') + '>' +
            D.die(D.atBase(c, x.id), '', 33, c.atB[x.id]) + '<i>' + x.n.slice(0, 3) + '</i></span>';
        }).join('') + '</div>' +
        '<div class="bds"><span class="b g">' + D.RK[d.rk] + '</span><span class="b">' + D.RC[c.race].n + '</span>' +
        '<span class="b g">★ Дикая карта</span>' +
        (fo ? '<span class="b bl">' + esc(fo.n) + '</span>' : '') +
        (c.hostCampaign&&c.hostCampaign.role==='npc-pending'?'<span class="b v">Черновик NPC</span>':D.localCampaignRooms(c).some(function(r){return (Array.isArray(r.npcs)?r.npcs:[]).some(function(n){return n&&n.heroId===c.id;});})?'<span class="b v">NPC мастера</span>':c.hostCampaign?'<span class="b v">Герой мастера</span>':'') +
        (c.campaign ? '<span class="b v">' + esc((c.campaign.key ? 'Кампания: ' : 'Правила: ') + c.campaign.name) + '</span>' : '') +
        '<span class="b bl">Опыт ' + c.xp + '</span>' +
        (c.locked ? '<span class="b g">в игре</span>' : '<span class="b r">черновик</span>') +
        (d.arc ? '<span class="b v">✦ ' + esc(d.arc.n) + '</span>' : '') +
        (c.injuries.length ? '<span class="b r">увечья ' + c.injuries.length + '</span>' : '') +
        (bad ? '<span class="b r">⚠ ' + bad + '</span>' : '') + '</div>' +
        '<div class="cf"><time>' + D.fd(c.ut) + '</time>' +
        '<button class="btn bg sm" data-a="open" data-id="' + c.id + '">Открыть</button>' +
        (c.locked&&!(c.campaign&&c.campaign.key)&&!c.hostCampaign&&!D.localCampaignRooms(c).length&&(D.S.rooms||[]).length?'<button class="btn bo sm" data-a="netnpcfromhero" data-id="'+esc(c.id)+'">В NPC</button>':'') +
        '<button class="ib" data-a="folderpick" data-id="' + c.id + '" title="Переместить в папку">' + ic('folder') + '</button>' +
        '<button class="ib" data-a="qrshare" data-id="' + c.id + '" title="Поделиться кодом">' + ic('share') + '</button>' +
        '<button class="ib" data-a="dup" data-id="' + c.id + '" title="Дублировать">' + ic('copy') + '</button>' +
        '<button class="ib" data-a="exp" data-id="' + c.id + '" title="Выгрузить JSON">' + ic('down') + '</button>' +
        '<button class="ib" data-a="del" data-id="' + c.id + '" title="Удалить">' + ic('trash') + '</button></div></article>';
    }).join('');
  };

  D.bulkH = function () {
    var b = $('#bk'), n = D.ui.sel.length;
    if (!n || D.ui.v !== 'list') { b.hidden = true; return; }
    b.hidden = false;
    b.innerHTML = '<b style="font-family:var(--mo);color:var(--g2)">' + n + '</b>' +
      '<span style="font-size:13px;color:var(--dim)">выбрано</span>' +
      '<button class="btn bo sm" data-a="bulkfolder">' + ic('folder') + ' В папку</button>' +
      '<button class="btn bo sm" data-a="bulkexp">' + ic('down') + ' Выгрузить</button>' +
      '<button class="btn bd sm" data-a="bulkdel">' + ic('trash') + ' Удалить</button>' +
      '<button class="ib" data-a="bulkclear">' + ic('x') + '</button>';
  };

  D.views.list = function () {
    var chips = [['all', 'Все'], ['draft', 'Черновики'], ['locked', 'В игре'], ['casters', 'Заклинатели'], ['warriors', 'Воины']];
    D.S.folders.forEach(function (f) { chips.push(['folder:' + f.id, f.n]); });
    var total = D.S.chars.length,groups=D.campaignFolders();
    return '<div class="lh in"><div><h1 class="big">Мои персонажи</h1>' +
      '<p class="sub">' + total + ' ' + D.plu(total, 'персонаж', 'персонажа', 'персонажей') +
      ' · кампаний: '+groups.filter(function(g){return g.role==='host'||g.role==='guest';}).length+' · ручных папок: ' + D.S.folders.length + ' · данные хранятся на этом устройстве</p></div>' +
      '<div style="display:flex;gap:9px;flex-wrap:wrap">' +
      '<button class="btn bo sm" data-a="go" data-v="notes">' + ic('note') + ' Заметки</button>' +
      '<button class="btn bo sm" data-a="qrscan">' + ic('search') + ' Принять по коду</button>' +
      '<button class="btn bo sm" data-a="netopen">' + ic('share') + ' Сетевая игра</button>' +
      '<button class="btn bo sm" data-a="folderadd">' + ic('folder') + ' Папки</button>' +
      '<button class="btn bo sm" data-a="import">' + ic('up') + ' Импорт</button>' +
      '<button class="btn bp" data-a="new">' + ic('plus') + ' Новый персонаж</button></div></div>' +
      '<div class="tl sticky in" style="--d:30ms"><div class="fld full" style="margin:0"><label>Имя игрока</label>' +
      '<input id="profile-name" type="text" placeholder="Введите имя" value="' + esc(D.profileName()) + '"></div></div>' +
      '<div class="tl sticky in" style="--d:50ms">' + D.searchBox('q', 'Поиск по имени, концепции, расе…', D.ui.q) +
      '<select data-c="sort" data-fk="sortsel">' +
      [['manual', 'Вручную — перетаскиванием'], ['new', 'Сначала изменённые'], ['name', 'По имени'], ['xp', 'По опыту']]
        .map(function (o) { return '<option value="' + o[0] + '"' + (D.S.pf.sort === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') +
      '</select></div>' +
      '<div class="chs sticky in" style="--d:90ms">' + chips.map(function (x) {
        return '<button class="ch' + (D.S.pf.chip === x[0] ? ' on' : '') + '" data-a="chip" data-v="' + esc(x[0]) + '">' + esc(x[1]) + '</button>';
      }).join('') + '</div>' +
      '<div class="campaign-folder-list" id="grid">' + D.gridH(groups) + '</div>';
  };

  /* ---------- окна папок и типажей ---------- */
  D.archModal = function () {
    D.modal(D.mh('Новый персонаж',
      '<p>Готовые типажи приходят запечёнными: очки распределены, снаряжение куплено, дальше только развитие. Пустой шаблон — черновик по правилам Deluxe.</p>' +
      '<div class="arch">' + D.ARCH.map(function (a, i) {
        return '<button data-a="archpick" data-id="' + i + '"><span style="font-size:26px">' + a.e + '</span>' +
          '<b>' + esc(a.n) + '</b><small>' + esc(a.c) + ' · запечён</small></button>';
      }).join('') +
      '<button data-a="archpick" data-id="-1"><span style="font-size:26px">✎</span><b>Пустой</b><small>по правилам создания</small></button>'+(!window.SW_CLOUD_RUNTIME&&D.generator284?'<button data-a="generatorOpen284" data-id="npc"><span style="font-size:26px">✎</span><b>Генератор</b><small>локальный черновик</small></button>':'')+'</div>',
      '<button class="btn bh" data-a="mclose">Отмена</button>'));
  };
  D.folderModal = function () {
    var rows = D.S.folders.map(function (f) {
      var n = D.S.chars.filter(function (c) { return c.folder === f.id; }).length;
      return '<div class="row"><div class="rm"><b>' + esc(f.n) + '</b><small>' + n + ' ' + D.plu(n, 'персонаж', 'персонажа', 'персонажей') + '</small></div>' +
        '<button class="btn bo sm" data-a="foldergoto" data-id="' + f.id + '">Показать</button>' +
        '<button class="ib" data-a="folderren" data-id="' + f.id + '">' + ic('edit') + '</button>' +
        '<button class="ib" data-a="folderdel" data-id="' + f.id + '">' + ic('trash') + '</button></div>';
    }).join('');
    D.modal(D.mh('Папки персонажей',
      '<div class="rows">' + (rows || '<p class="sub">Папок пока нет. Создайте первую ниже.</p>') + '</div>' +
      '<div class="fg" style="margin-top:12px">' + D.fld('Название новой папки', D.inp('fd-n', ''), true) + '</div>',
      '<button class="btn bh" data-a="mclose">Закрыть</button>' +
      '<button class="btn bg" data-a="folderaddok">' + ic('plus') + ' Создать папку</button>'));
  };
  D.folderPick = function (ids) {
    var list = Array.isArray(ids) ? ids : [ids];
    var rows = D.S.folders.map(function (f) {
      return '<div class="row"><div class="rm"><b>' + esc(f.n) + '</b></div>' +
        '<button class="btn bo sm" data-a="folderset" data-n="' + f.id + '" data-ids="' + list.join(',') + '">Переместить</button></div>';
    }).join('');
    D.modal(D.mh('Переместить в папку',
      '<p>Выбрано персонажей: ' + list.length + '. Папка — это фильтр в списке, персонаж может лежать только в одной.</p>' +
      '<div class="rows">' + rows +
      '<div class="row"><div class="rm"><b>Без папки</b><small>Убрать из всех папок</small></div>' +
      '<button class="btn bh sm" data-a="folderset" data-n="" data-ids="' + list.join(',') + '">Убрать</button></div></div>' +
      '<div class="fg" style="margin-top:12px">' + D.fld('Или создать новую и переместить', D.inp('fd-new', ''), true) + '</div>',
      '<button class="btn bh" data-a="mclose">Отмена</button>' +
      '<button class="btn bg" data-a="foldernewmove" data-ids="' + list.join(',') + '">' + ic('plus') + ' Создать и переместить</button>'));
  };

  /* ---------- действия ---------- */
  var A = D.act;
  A.go = function (id, el) {
    D.ui.v = el.dataset.v;
    if (D.ui.v !== 'editor' && D.ui.v !== 'sheet') D.ui.id = null;
    D.SND.play('tab'); D.render();
    /* R36b: на телефоне переход на «Заметки»/«Мастер»/«Справочник» больше
       не прыгает в начало страницы — D.render уже вернул прежний offset */
    if (window.innerWidth > 720) window.scrollTo(0, 0);
  };
  A.open = function (id) {
    D.ui.v = 'editor'; D.ui.id = id;
    var c = D.get(id);
    if (c && c.locked && D.ui.tab === 'build') D.ui.tab = 'main';
    D.SND.play('tab'); D.render(); window.scrollTo(0, 0);
  };
  A.returnHero215=function(){
    var z=D.ui.returnSheet;if(!z||!D.get(z.id))return;var y=z.scroll||0;
    if(D.ui.id===z.id&&D.ui.v===z.v)return;
    D.ui.tab=z.tab;delete D.ui.netBattleReturn;
    if(z.v==='sheet')A.sheet(z.id);else A.open(z.id);
    window.scrollTo(0,y);
  };
  A.sheet = function (id) { D.ui.v = 'sheet'; D.ui.id = id; D.SND.play('tab'); D.render(); window.scrollTo(0, 0); };
  A.tab = function (id, el) {
    var y0=window.scrollY||0;D.ui.tab=el.dataset.t;D.SND.play('tab');D.render(true);
    function back(){window.scrollTo(0,y0);}if(window.requestAnimationFrame)window.requestAnimationFrame(function(){back();window.requestAnimationFrame(back);});else setTimeout(back,16);
  };
  A.filterToggle=function(id,el){var wrap=el.closest('[data-filter-section]'),body=wrap&&wrap.querySelector('.filter-body');if(!body)return;var open=body.hidden;body.hidden=!open;el.setAttribute('aria-expanded',String(open));var m=compactState().filters;m[id]=Object.assign({},m[id],{open:open});saveCompact();};
  A.filterReset=function(id){var spec=filterSpecs[id];if(!spec)return;D.filterScope(id,spec.family,spec.defaults);Object.keys(spec.defaults).forEach(function(k){D.ui[k]=cp(spec.defaults[k]);});saveFilters(id);
    if(D.partyMasterShopActive&&D.partyMasterShopActive()&&D.act.partyMasterShopBack)D.act.partyMasterShopBack();else D.render(true);
  };
  A.new = function () { D.archModal(); };
  A.archpick = function (id) {
    var ix = parseInt(id, 10);
    D.mc();
    var c = ix >= 0 ? D.buildArch(ix) : D.mk();
    c.rulesSig = D.rulesSig(); /* 118: отпечаток правил на момент создания героя */
    D.S.chars.unshift(c);
    D.ui.v = 'editor'; D.ui.id = c.id; D.ui.tab = ix >= 0 ? 'main' : 'build';
    D.save(); D.SND.play('ok'); D.render(); window.scrollTo(0, 0);
    if (ix >= 0) D.toast('Типаж готов и запечён: дальше только развитие', 'ok');
  };
  D.openGeneratedDraft284=function(profile){
    if(window.SW_CLOUD_RUNTIME||D.netIsGuest?.()||!D.generatorApplyHero284)return false;
    var c=D.mk();c.rulesSig=D.rulesSig();
    if(!D.generatorApplyHero284(c,profile))return false;
    D.S.chars.unshift(c);
    if(!D.save()){D.S.chars=D.S.chars.filter(x=>x!==c);return false;}
    D.mc();D.ui.v='editor';D.ui.id=c.id;D.ui.tab='build';D.render();window.scrollTo?.(0,0);return true;
  };
  A.dup = function (id) {
    var o = D.get(id);
    if (!o) return;
    var k = cp(o);
    k.id = D.uid(); k.name = (o.name || 'Герой') + ' (копия)';
    D.detachCampaign(k);
    k.ct = k.ut = Date.now();
    k.ge.forEach(function (g) { g.uid = D.uid(); });
    D.S.chars.splice(D.S.chars.indexOf(o) + 1, 0, k);
    D.save(); D.SND.play('ok'); D.render(true);
    D.toast('Копия создана', 'ok');
  };
  A.del = function (id) {
    var o = D.get(id);
    if (!o) return;
    D.push('удаление «' + (o.name || 'Без имени') + '»');
    D.S.chars = D.S.chars.filter(function (x) { return x.id !== id; });
    if (D.ui.id === id) { D.ui.v = 'list'; D.ui.id = null; }
    D.ui.sel = D.ui.sel.filter(function (x) { return x !== id; });
    D.save(); D.SND.play('thud'); D.render(true);
    D.toast('Удалён: ' + (o.name || 'Без имени'), 'i', 'Отменить');
    if (D.campaignHeroChanged) D.campaignHeroChanged();
  };
  A.exp = function (id) { D.exp1(id); };
  A.bulkexp = function () { D.expN(D.ui.sel.slice()); };
  A.bulkdel = function () {
    var n = D.ui.sel.length;
    D.push('удаление ' + n + ' персонажей');
    D.S.chars = D.S.chars.filter(function (x) { return D.ui.sel.indexOf(x.id) < 0; });
    D.ui.sel = [];
    D.save(); D.render(true);
    D.toast('Удалено: ' + n, 'i', 'Отменить');
    if (D.campaignHeroChanged) D.campaignHeroChanged();
  };
  A.bulkclear = function () { D.ui.sel = []; D.render(true); };
  A.bulkfolder = function () { if (D.ui.sel.length) D.folderPick(D.ui.sel.slice()); };
  A.clearf = function () { D.ui.q = ''; D.S.pf.chip = 'all'; D.save(); D.render(true); };
  A.import = function () { $('#file').click(); };
  A.backup = function () { D.backup(); };
  A.wipe = function () {
    D.conf('Сбросить всё?', 'Персонажи, папки, заметки, свой каталог, бой и правила будут удалены с этого устройства.', 'Сбросить', function () {
      D.push('полный сброс');
      D.S.chars = []; D.S.folders = []; D.S.notes = [];
      D.S.custom = { edges: [], hinds: [], powers: [], gear: [], monsters: [] };
      D.S.gm = { combat: [], gen: null, full: null, turn: 0, ben: 3 };
      D.ui.v = 'list'; D.ui.id = null;
      D.save(); D.render();
      D.toast('Блокнот сброшен', 'i', 'Отменить');
    });
  };
  A.sound = function () {
    D.SND.on = !D.SND.on;
    D.S.pf.sound = D.SND.on;
    D.save();
    $('#snd').innerHTML = ic(D.SND.on ? 'sound' : 'mute');
    if (D.SND.on) D.SND.play('ok');
  };
  A.servicemenu=function(){var m=$('#service-menu'),b=$('#service-menu-toggle');if(!m||!b)return;m.hidden=!m.hidden;b.setAttribute('aria-expanded',String(!m.hidden));};
  function serviceClose(){var m=$('#service-menu'),b=$('#service-menu-toggle');if(m&&b){m.hidden=true;b.setAttribute('aria-expanded','false');}}
  document.addEventListener('click',function(e){var m=$('#service-menu'),b=$('#service-menu-toggle');if(m&&!m.hidden&&b&&!b.contains(e.target)&&(!m.contains(e.target)||e.target.closest('[data-a]')))serviceClose();},true);
  document.addEventListener('keydown',function(e){var m=$('#service-menu');if(e.key==='Escape'&&m&&!m.hidden){e.preventDefault();e.stopImmediatePropagation();serviceClose();$('#service-menu-toggle').focus({preventScroll:true});}},true);
  A.soundpanel=function(){var enabled=D.SND.on!==false,notify=D.netNoticeSoundOn&&D.netNoticeSoundOn();D.modal(D.mh('Звук','<div class="fld"><button class="btn bo" aria-pressed="'+enabled+'" data-a="soundtoggle212">Звуки интерфейса: '+(enabled?'вкл.':'выкл.')+'</button><button class="btn bo" aria-pressed="'+!!notify+'" data-a="soundnotice212">Звуки уведомлений: '+(notify?'вкл.':'выкл.')+'</button><label class="fld">Громкость <span id="sound-volume-value">'+D.soundVolume()+'%</span><input id="sound-volume212" type="range" min="0" max="100" value="'+D.soundVolume()+'"></label><p class="sub">Общее отключение звука приглушает и уведомления.</p></div>','<button class="btn bo" data-a="mclose">Закрыть</button>'));};
  function updateVolume(e){if(e.target.id!=='sound-volume212')return;var n=Number(e.target.value);if(!Number.isFinite(n)||n<0||n>100)return;D.S.pf.soundVolume=n;if(D.SND.master)D.SND.master.gain.value=n/100;var el=$('#sound-volume-value');if(el)el.textContent=n+'%';if(e.type==='change')D.save();}
  document.addEventListener('input',updateVolume);document.addEventListener('change',updateVolume);
  A.soundtoggle212=function(){A.sound();A.soundpanel();};
  A.soundnotice212=function(){if(A.netnoticesound)A.netnoticesound();A.soundpanel();};
  A.install = function () {
    if (window._installPrompt) {
      window._installPrompt.prompt();
      window._installPrompt.userChoice.then(function (choice) {
        window._installPrompt = null;
        $('#inst').hidden = !!(choice&&choice.outcome==='accepted');
      });
    }else D.toast('Если приложение не установлено, используйте меню браузера: Установить приложение / На главный экран.','i');
  };
  /* ---------- кнопка «Редактор интерфейса» (#ledw) ----------
     Источник истины — body.ule-on: его ставит enterLayoutEditMode и снимает
     exitLayoutEditMode (ui-layout-editor.js:355/365), поэтому подсветка верна
     и после «Сохранить»/«Отмена» в плашке редактора и по Esc. */
  D.layoutEditing = function () {
    return !!(document.body && document.body.classList && document.body.classList.contains('ule-on'));
  };
  D.layoutBtnSync = function () {
    var b = document.getElementById('ledw');
    if (!b || !b.classList) return;
    var on = D.layoutEditing();
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
  };
  A.layoutedit = function () {
    var on = D.layoutEditing(), key = '';
    try { key = (window.layoutScreenKey && window.layoutScreenKey()) || ''; } catch (e) { key = ''; }
    try { console.log('layout-edit-toggle ' + key); } catch (e) { }
    if (on) {
      if (typeof window.exitLayoutEditMode === 'function') window.exitLayoutEditMode(true);
    } else if (typeof window.enterLayoutEditMode === 'function') {
      window.enterLayoutEditMode(key || undefined);
    }
    D.layoutBtnSync();
  };
  (function () {
    D.layoutBtnSync();
    if (!window.MutationObserver || !document.body) return;
    new MutationObserver(function () { D.layoutBtnSync(); })
      .observe(document.body, { attributes: true, attributeFilter: ['class'] });
  })();
  A.chip = function (id, el) { D.S.pf.chip = el.dataset.v; D.save(); D.SND.play('tab'); D.render(true); };
  A.folderadd = function () { D.folderModal(); };
  A.folderaddok = function () {
    var n = D.val('fd-n').trim();
    if (!n) { D.SND.play('err'); D.toast('Впишите название папки', 'err'); return; }
    D.S.folders.push({ id: D.uid(), n: n });
    D.save(); D.mc(); D.render(true);
    D.toast('Папка «' + n + '» создана', 'ok');
  };
  A.folderren = function (id) {
    var f = D.find(D.S.folders, id);
    if (!f) return;
    D.modal(D.mh('Переименовать папку', D.fld('Название', D.inp('fd-r', f.n), true), D.okBtn('folderrenok', id)));
  };
  A.folderrenok = function (id) {
    var f = D.find(D.S.folders, id);
    if (f) { f.n = D.val('fd-r').trim() || f.n; D.save(); D.mc(); D.folderModal(); D.render(true); }
  };
  A.folderdel = function (id) {
    D.S.folders = D.S.folders.filter(function (f) { return f.id !== id; });
    D.S.chars.forEach(function (c) { if (c.folder === id) c.folder = ''; });
    if (D.S.pf.chip === 'folder:' + id) D.S.pf.chip = 'all';
    D.save(); D.mc(); D.folderModal(); D.render(true);
  };
  A.foldergoto = function (id) { D.S.pf.chip = 'folder:' + id; D.mc(); D.save(); D.render(true); };
  A.folderpick = function (id) { D.folderPick(id || D.ui.id); };
  A.folderset = function (id, el) {
    var fid = el.dataset.n || '';
    (el.dataset.ids || '').split(',').forEach(function (cid) {
      var c = D.get(cid);
      if (c) { c.folder = fid; c.ut = Date.now(); }
    });
    D.save(); D.mc(); D.render(true); D.SND.play('ok');
    D.toast(fid ? 'Перемещено в папку' : 'Убрано из папок', 'ok');
  };
  A.foldernewmove = function (id, el) {
    var n = D.val('fd-new').trim();
    if (!n) { D.SND.play('err'); D.toast('Впишите название папки', 'err'); return; }
    var f = { id: D.uid(), n: n };
    D.S.folders.push(f);
    (el.dataset.ids || '').split(',').forEach(function (cid) {
      var c = D.get(cid);
      if (c) { c.folder = f.id; c.ut = Date.now(); }
    });
    D.save(); D.mc(); D.render(true); D.SND.play('ok');
    D.toast('Папка создана, персонажи перемещены', 'ok');
  };
  A.mclose = function () { D.mc(); };
  A.mok = function () { var fn = D.ui.cf; D.mc(); if (fn) fn(); };
  A.undo = function (id, el) { D.closeToast(el.closest('.toast')); D.undo(); };
  A.tx = function (id, el) { D.closeToast(el.closest('.toast')); };
  A.print = function () { window.print(); };
})();