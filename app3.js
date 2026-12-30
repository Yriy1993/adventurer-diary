/* Дневник Авантюриста · Deluxe — приложение 3: плашка, основное, создание, описания, повышения */
(function () {
  'use strict';
  var D = (window.SW = window.SW || {});
  var esc = D.esc, ic = D.ic, dl = D.dl, cl = D.cl, cp = D.cp;
  var A = D.act;

  /* ---------- R16a-ii-p: сворачиваемые разделы плашки ----------
     Состояние per character: localStorage 'sw.sec.<id>' = {"plq":1,...}, 1 = свёрнут.
     Мусор/невалидный JSON → {} (всё развёрнуто). Ключ не привязан к сборке.
     Разметка одна на всех ширинах; прячет тело только CSS ≤720 (style-add.css). */
  function secKey(id) { return 'sw.sec.' + id; }
  function secRead(c) {
    var o = null;
    try { o = JSON.parse(localStorage.getItem(secKey(c.id)) || '{}'); } catch (e) { o = null; }
    if (!o || typeof o !== 'object' || Object.prototype.toString.call(o) === '[object Array]') o = {};
    return o;
  }
  /* lid — необязательный data-layout-id: блок виден редактору раскладки (ui-layout-editor.js),
     классы/структура .sec не меняются, без lid разметка прежняя */
  function secBox(st, k, t, body, lid) {
    var col = !!st[k];
    return '<div class="sec' + (col ? ' collapsed' : '') + '" data-sec="' + k + '"' +
      (lid ? ' data-layout-id="' + lid + '"' : '') + '>' +
      '<button class="sech" data-a="secfold" data-s="' + k + '" aria-expanded="' + (col ? 'false' : 'true') + '">' +
      '<span class="stt">' + esc(t) + '</span><span class="car">' + ic('chev') + '</span></button>' +
      '<div class="secb">' + body + '</div></div>';
  }

  /* ---------- фрагменты плашки ----------
     Одна разметка на два носителя: aside#sum на широком экране (D.sumH) и
     первая вкладка-заголовок на ≤768px (D.hdrH). Классы и служебные атрибуты
     (data-a, data-i, data-layout-id) те же, поэтому стили style.css работают в
     обоих местах; у страницы-заголовка свой ключ раскладки (TAB_KEYS.hdr). */
  D.sumIdent = function (c, d) {
    var fo = D.find(D.S.folders, c.folder);
    return '<div data-layout-id="sum-ident" style="display:flex;gap:11px;align-items:center;margin-bottom:9px">' + D.seal(c, 62) +
      '<div style="flex:1;min-width:0">' +
      '<input class="nin" data-i="name" placeholder="Имя героя…" value="' + esc(c.name) + '" maxlength="60">' +
      '<input class="cin" data-i="concept" placeholder="концепция…" value="' + esc(c.concept) + '" maxlength="90"></div></div>' +
      '<div class="bds"><span class="b g">' + D.RK[d.rk] + '</span><span class="b">' + D.RC[c.race].n + '</span>' +
      '<span class="b g">★ Дикая карта</span>' +
      '<button class="b bl" data-a="folderpick" data-id="' + c.id + '" style="cursor:pointer">' +
      ic('folder') + ' ' + esc(fo ? fo.n : 'без папки') + '</button>' +
      (d.arc ? '<span class="b v">✦ ' + esc(d.arc.n) + '</span>' : '') + '</div>';
  };
  D.sumProps = function (c, d, secs) {
    return secBox(secs, 'plq', 'Свойства', '<div class="plq">' +
      '<div class="pl" data-layout-id="speed-block"><span>Скорость</span><b>' + d.pace + '</b>' + D.flawBadge(c, 'pace') + '<i>бег ' + dl(D.flawIds(c).some(function (id) { return id === 'lame' || id === 'oneLeg'; }) ? Math.min(d.run, 4) : d.run) + '</i></div>' +
      '<div class="pl" data-layout-id="parry-block"><span>Парирование</span><b>' + d.parry + '</b>' + (d.sld ? '<i>щит +' + d.sld + '</i>' : '') + '</div>' +
      '<div class="pl" data-layout-id="stam-block"><span>Стойкость</span><b>' + d.tough + '</b>' + (d.arm ? '<i>броня +' + d.arm + '</i>' : '') + '</div>' +
      '<div class="pl" data-layout-id="char-block"><span>Харизма</span><b>' + D.sgn(d.cha) + '</b>' + D.flawBadge(c, 'cha') +
      '<div class="adj"><button data-a="cham" data-n="-1">−</button><button data-a="cham" data-n="1">+</button></div></div></div>', 'props-panel');
  };
  D.sumCoins = function (c, d, secs) {
    var coins = '', i;
    for (i = 0; i < Math.max(d.ben, c.res.ben, 1); i++) {
      coins += '<button class="coinb' + (i < c.res.ben ? ' f' : '') + '" data-a="ben" data-n="' + (i + 1) +
        '" title="Монета вдохновения">' + D.coinIco(i < c.res.ben) + '</button>';
    }
    return secBox(secs, 'ben', 'Монеты вдохновения', '<div class="benbox"><div class="bh2">' + D.coinIco(true) + '<span class="bh2t">Монеты вдохновения</span>' +
      '<b>' + c.res.ben + '<i>/' + d.ben + '</i></b>' +
      '<span class="adj"><button data-a="benq" data-n="-1">−</button><button data-a="benq" data-n="1">+</button></span></div>' +
      '<div class="coinrow">' + coins + '</div></div>', 'coins-block');
  };
  /* lid — только для страницы-заголовка: в плашке десктопа «Состояния»
     по-прежнему без data-layout-id (разметка .sum не меняется) */
  D.sumStates = function (c, secs, lid) {
    return secBox(secs, 'st', 'Состояния', D.stateChips(c), lid);
  };

  /* R82-W7: причины блокировки берутся из того же результата D.dv, что и A.lock. */
  D.creationIssues = function (c,d) {
    if (!c || c.locked || c.quillMode || d.ready) return [];
    var out = [];
    if (!String(c.name || '').trim()) out.push({step:'head',t:'Введите имя персонажа'});
    if (d.al > 0) out.push({step:'attrs',t:'Осталось распределить очки атрибутов: ' + d.al});
    if (d.sl > 0) out.push({step:'attrs',t:'Осталось распределить очки навыков: ' + d.sl});
    (d.w || []).forEach(function (w) { if (w.bad) out.push({step:w.step || '',t:w.t}); });
    if (!out.length) out.push({step:'',t:'Проверьте требования создания персонажа'});
    return out;
  };
  D.creationStatus = function (c,d) {
    var count = D.creationIssues(c,d).length;
    return '<button class="creation-status' + (d.ready ? ' ready' : '') + '" data-a="creationjump" data-id="head">' +
      (d.ready ? 'Готов к игре' : 'Осталось: ' + count) + '</button>';
  };
  function creationIssueContent(c,d) {
    var out = D.creationIssues(c,d);
    return '<div class="creation-check-head"><b>' + (d.ready ? 'Герой готов к игре' : 'Что осталось сделать') + '</b>' +
      (out.length ? '<span>' + out.length + '</span>' : '') + '</div>' +
      (out.length ? out.map(function (w) { return w.step ?
        '<button class="creation-issue" data-a="creationjump" data-id="' + esc(w.step) + '"><span>' + esc(w.t) + '</span>' + ic('chev') + '</button>' :
        '<div class="creation-issue"><span>' + esc(w.t) + '</span></div>';
      }).join('') : '<p class="sub">Все обязательные требования выполнены.</p>');
  }
  D.creationDetails = function (c,d) {
    if (!c || c.locked || c.quillMode) return '';
    return '<div class="creation-check" data-creation-issues>' + creationIssueContent(c,d) + '</div>';
  };
  D.creationRefresh = function (c) {
    if (!c || c.locked || c.quillMode) return;
    var d = D.dv(c);
    document.querySelectorAll('[data-creation-issues]').forEach(function (x) { x.innerHTML = creationIssueContent(c,d); });
    document.querySelectorAll('[data-creation-status]').forEach(function (x) { x.innerHTML = D.creationStatus(c,d); });
    document.querySelectorAll('[data-a="lock"]').forEach(function (x) {
      x.disabled = !d.ready;
      if (d.ready) x.removeAttribute('title'); else x.title = 'Выполните оставшиеся требования';
    });
  };
  A.creationjump = function (id) {
    var c = D.cur();
    if (!c || c.locked || c.quillMode || ['head','attrs','hinds','edges','powers','shop'].indexOf(id) < 0) return;
    if (D.create && D.create.isOn() && D.create.go) {
      D.create.go(id);
      return;
    }
    if (id === 'head') {
      if (D.isMb()) { D.ui.tab = 'hdr'; D.render(true); }
      var name = document.querySelector('[data-i="name"]');
      if (name) { name.focus(); name.scrollIntoView({block:'center'}); }
      return;
    }
    D.ui.tab = id === 'shop' ? 'shop' : 'build'; D.render(true);
    var target = document.querySelector('[data-creation-target="' + id + '"]');
    if (target) target.scrollIntoView({block:'start'});
    else window.scrollTo(0,0);
  };
  /* ---------- плашка героя ---------- */
  D.sumH = function (c, d) {
    function ck(ok, label) {
      return '<div class="ck' + (ok ? ' ok' : '') + '"><span class="dot">' + (ok ? '✓' : '') + '</span>' + label + '</div>';
    }
    var lockBtn;
    if (c.quillMode) {
      lockBtn = '<div class="rdy">Правка пером рассказчика</div>';
    } else if (!c.locked) {
      lockBtn = '<button class="btn bg" data-a="lock"' + (d.ready ? '' : ' disabled title="Распределите очки и уберите перерасходы"') + '>' +
        ic('lock') + ' Готов к игре</button>';
    } else if (d.advLeft > 0) {
      lockBtn = '<button class="btn bg" data-a="advopen">' + ic('star') + ' Развитие (' + d.advLeft + ')</button>';
    } else {
      lockBtn = '<div class="rdy">' + ic('lock') + ' Заперт до следующего повышения</div>';
    }
    var secs = secRead(c);
    return D.sumIdent(c, d) + D.sumProps(c, d, secs) + D.sumCoins(c, d, secs) +
      secBox(secs, 'wnd', 'Раны и усталость', D.woundBlock(c), 'wounds-block') +
      D.sumStates(c, secs, 'sum-states') +
      '<div data-layout-id="sum-load">' + D.barW('Нагрузка', d.wt, d.lim, 'g', ' кг') + '</div>' +
      '<div class="cashbox" data-layout-id="sum-cash"><div class="cashhead">' +
      '<svg viewBox="0 0 24 24" class="pouch"><path d="M8 7h8l-1.5-3h-5z"/>' +
      '<path d="M6.5 7h11l1.8 9.5A3.5 3.5 0 0 1 15.9 21H8.1a3.5 3.5 0 0 1-3.4-4.5z"/><path d="M9.5 12.5h5"/></svg>' +
      '<span>' + ((c.locked || c.quillMode) ? 'Казна' : 'Остаток бюджета') + '</span><b>' + D.mn((c.locked || c.quillMode) ? c.money : d.fl) + '</b></div>' +
      (c.locked ? '<div class="cashrow"><input type="number" data-i="moneyin" placeholder="сумма ±" aria-label="Сумма">' +
      '<button class="btn bg sm" data-a="moneyapply">' + ic('check') + ' Провести</button></div>' : '') + '</div>' +
      (!c.locked && !c.quillMode
        ? D.meter('Очки атрибутов', d.asp, d.abud) + D.meter('Очки навыков', d.ssp, d.sbud) +
          D.meter('Очки изъянов', d.spent, d.earn) + D.barM('Средства', d.fl, d.ft)
        : '<div class="met" data-layout-id="sum-xp"><div class="mt"><span>Опыт</span><b>' + c.xp +
          '<i> · повышений ' + c.advSpent + '/' + d.avail + '</i></b></div>' +
          '<div class="bar"><i class="g" style="width:' + cl((c.xp % 5) * 20, 0, 100) + '%"></i></div></div>') +
      (d.w.length ? '<div style="margin:9px 0">' + d.w.filter(function (x) { return c.locked || c.quillMode || (!x.bad && x.t !== 'Впишите имя персонажа'); }).map(function (x) {
        return '<div class="wn' + (x.bad ? ' bad' : '') + '">' + ic('warn') + '<span>' + esc(x.t) + '</span></div>';
      }).join('') + '</div>' : '') +
      D.creationDetails(c,d) +
      '<div class="sb2">' + lockBtn +
      (!c.locked && !c.quillMode ? '<button class="btn bd sm" data-a="resetbuild">' + ic('trash') + ' Сбросить создание</button>' : '') +
      '<div style="display:flex;gap:7px">' +
      '<button class="btn bo sm" style="flex:1" data-a="xpq" data-n="-1">− опыт</button>' +
      '<button class="btn bo sm" style="flex:1" data-a="xpq" data-n="1">+ опыт</button>' +
      '<button class="btn bo sm" style="flex:1" data-a="xpq" data-n="5">+5</button></div>' +
      '<button class="btn bg" data-a="sheet" data-id="' + c.id + '">' + ic('book') + ' Лист персонажа</button>' +
      (c.campaign && c.campaign.key ? '' : '<button class="btn bv sm" data-a="quill">' + ic('spark') + ' Перо рассказчика</button>') +
      '<button class="btn bo sm" data-a="qrshare" data-id="' + c.id + '">' + ic('share') + ' Код для мастера</button>' +
      '<button class="btn bd sm" data-a="del" data-id="' + c.id + '">' + ic('trash') + ' Удалить</button></div>' +
      '<div class="sv" id="sv">автосохранение включено</div>';
  };

  /* ---------- мобильный вид: брейкпоинт 768 ----------
     Тот же порог, что у @media(max-width:768px) в style-add.css: разметку
     выбирает JS, CSS только подстраховывает ширины. >768 — прежний вид. */
  D.isMb = function () {
    try { if (window.matchMedia) return window.matchMedia('(max-width: 768px)').matches; } catch (e) { }
    return (window.innerWidth || 0) <= 768;
  };

  /* ---------- каркас редактора ---------- */
  D.views.editor = function () {
    var c = D.cur(), d = D.dv(c);
    /* R38: на ≤720px создание героя — отдельный полноэкранный экран (ui-create.js).
       Запертый герой и широкий экран идут прежним путём. */
    if (c && !c.locked && window.innerWidth <= 720 && window.SW && window.SW.create) return window.SW.create.render(c, d);

    var mb = D.isMb();
    /* 'hdr' мог остаться в ui.tab с телефона — на широком экране его нет */
    if (!mb && D.ui.tab === 'hdr') D.ui.tab = 'main';
    var order = D.S.pf.tabOrder.filter(function (k) { return D.tabs[k] && (!D.tabs[k].mbOnly || mb); });
    Object.keys(D.tabs).forEach(function (k) {
      if (order.indexOf(k) < 0 && (!D.tabs[k].mbOnly || mb)) order.push(k);
    });
    /* страница-заголовок всегда первой: раскладку .sum на телефоне заменяет она */
    if (mb) { order = order.filter(function (k) { return k !== 'hdr'; }); order.unshift('hdr'); }
    var html = order.map(function (k) {
      var t = D.tabs[k];
      var name = typeof t.n === 'function' ? t.n(c) : t.n;
      var cnt = t.cnt ? t.cnt(c, d) : null;
      var badge = cnt != null ? '<span class="cnt' + (k === 'cmb' ? ' v' : '') + '">' + cnt + '</span>' : '';
      var hdr = k === 'hdr';
      return '<button class="tab' + (D.ui.tab === k ? ' on' : '') + (hdr ? ' hdrtab' : '') +
        '" data-a="tab" data-t="' + k + '"' + (hdr ? '' : ' data-tabdrag="' + k + '"') + '>' + ic(t.i) +
        (hdr ? '<span class="tnm">' + esc(name) + '</span>' : name) + badge + '</button>';
    }).join('');
    var tab = D.tabs[D.ui.tab] || D.tabs.main;
    if (tab.mbOnly && !mb) tab = D.tabs.main;
    /* на телефоне плашки-колонки нет: её блоки живут на вкладке «заголовок»,
       поэтому aside#sum рендерится только на широком экране */
    return (D.campaignHeroBar ? D.campaignHeroBar(c) : '') + '<div class="ed">' + (mb ? '' : '<aside class="sum in" id="sum">' + D.sumH(c, d) + '</aside>') +
      '<div><nav class="tabs in" data-hero="'+esc(c.id)+'">' + html + '</nav>' +
      (mb && !c.locked && !c.quillMode && D.ui.tab !== 'hdr' ? '<div data-creation-status class="creation-midstatus">' + D.creationStatus(c,d) + '</div>' : '') +
      '<section class="pn' + (tab.red ? ' red' : '') + '">' + tab.f(c, d) + '</section></div></div>';
  };
  D.lockBanner = function () {
    return '<div class="ban r">' + ic('lock') + ' Персонаж в игре: создание заперто. Меняются счётчики, казна, опыт, носка, транспорт и трофеи. ' +
      'Развитие — через повышения или «Перо рассказчика».</div>';
  };

  /* ---------- вкладка-заголовок (только ≤768px) ----------
     Первая вкладка, имя = имя героя. Содержит ТОЛЬКО опознание (имя, ранг,
     метки), свойства, монеты вдохновения и состояния. Раскладка страницы
     хранится под своим ключом экрана 'hdr-screen' (ui-layout-editor.js,
     TAB_KEYS.hdr): записи десктопа ('main-screen') не читаются и не пишутся.
     Флаг mbOnly убирает вкладку из списка на широком экране. */
  /* ---------- блоки управления страницы-заголовка (только ≤768px) ----------
     aside#sum на телефоне не рендерится (D.views.editor), поэтому казна, опыт и
     панель действий переезжают сюда. Разметка и data-a повторяют D.sumH один в
     один: обработчики A.moneyapply, A.xpq, A.sheet, A.quill, A.qrshare, A.del
     не дублируются и не меняются. У каждого блока свой data-layout-id, поэтому
     редактор раскладки пишет и читает их под ключом экрана 'hdr-screen'. */
  D.hdrCash = function (c, secs, d) {
    d = d || D.dv(c);
    return secBox(secs, 'cash', (c.locked || c.quillMode) ? 'Казна' : 'Стартовые средства', '<div class="cashbox"><div class="cashhead">' +
      '<svg viewBox="0 0 24 24" class="pouch"><path d="M8 7h8l-1.5-3h-5z"/>' +
      '<path d="M6.5 7h11l1.8 9.5A3.5 3.5 0 0 1 15.9 21H8.1a3.5 3.5 0 0 1-3.4-4.5z"/><path d="M9.5 12.5h5"/></svg>' +
      '<span>' + ((c.locked || c.quillMode) ? 'Казна' : 'Остаток бюджета') + '</span><b>' + D.mn((c.locked || c.quillMode) ? c.money : d.fl) + '</b></div>' +
      (c.locked ? '<div class="cashrow"><input type="number" data-i="moneyin" placeholder="сумма ±" aria-label="Сумма">' +
      '<button class="btn bg sm" data-a="moneyapply">' + ic('check') + ' Провести</button></div>' : '') + '</div>', 'cash-block');
  };
  D.hdrXp = function (c, d, secs) {
    /* статус тот же, что у lockBtn в D.sumH: в игре и очки развития не остались → «Заперт…» */
    var status = '';
    if (c.locked && d.advLeft > 0) {
      status = '<button class="btn bg sm" data-a="advopen">' + ic('star') + ' Развитие (' + d.advLeft + ')</button>';
    } else if (c.locked) {
      status = '<div class="rdy">' + ic('lock') + ' Заперт до следующего повышения</div>';
    }
    return secBox(secs, 'xp', 'Опыт', '<div class="met"><div class="mt"><span>Опыт</span><b>' + c.xp +
      '<i> · повышений ' + c.advSpent + '/' + d.avail + '</i></b></div>' +
      '<div class="bar"><i class="g" style="width:' + cl((c.xp % 5) * 20, 0, 100) + '%"></i></div></div>' +
      '<div style="display:flex;gap:7px">' +
      '<button class="btn bo sm" style="flex:1" data-a="xpq" data-n="-1">− опыт</button>' +
      '<button class="btn bo sm" style="flex:1" data-a="xpq" data-n="1">+ опыт</button>' +
      '<button class="btn bo sm" style="flex:1" data-a="xpq" data-n="5">+5</button></div>' + status, 'xp-block');
  };
  D.hdrAct = function (c, secs, d) {
    /* R36e: кнопка запекания черновика (обработчик A.lock, data-a="lock") — та же
       разметка, что в D.sumH, но первой в блоке «Действия», над «Лист персонажа» */
    var lockBtn = !c.locked && !c.quillMode
      ? '<button class="btn bg" data-a="lock"' + (d && !d.ready ? ' disabled title="Распределите очки и уберите перерасходы"' : '') + '>' +
        ic('lock') + ' Готов к игре</button>'
      : '';
    return secBox(secs, 'act', 'Действия', '<div style="display:flex;flex-direction:column;gap:7px">' + lockBtn +
      '<button class="btn bg" data-a="sheet" data-id="' + c.id + '">' + ic('book') + ' Лист персонажа</button>' +
      (c.campaign && c.campaign.key ? '' : '<button class="btn bv sm" data-a="quill">' + ic('spark') + ' Перо рассказчика</button>') +
      '<button class="btn bo sm" data-a="qrshare" data-id="' + c.id + '">' + ic('share') + ' Код для мастера</button>' +
      '<button class="btn bd sm" data-a="del" data-id="' + c.id + '">' + ic('trash') + ' Удалить</button></div>', 'actions-block');
  };
  D.hdrH = function (c, d) {
    var secs = secRead(c);
    return '<div class="hdrid" data-layout-id="hdr-ident">' + D.sumIdent(c, d) + '</div>' +
      D.sumProps(c, d, secs) + D.sumCoins(c, d, secs) +
      /* на странице-заголовка нет aside#sum: блок «Раны и усталость»
         (усталость, череп, раны) выводим здесь же, иначе на ≤768px
         этих фишек нет вовсе. lid — свой ключ раскладки 'hdr-screen' */
      secBox(secs, 'wnd', 'Раны и усталость', D.woundBlock(c), 'wounds-block') +
      D.sumStates(c, secs, 'states-block') +
      D.hdrCash(c, secs, d) + D.hdrXp(c, d, secs) + D.creationDetails(c,d) + D.hdrAct(c, secs, d);
  };
  D.tabs.hdr = {
    n: function (c) { return String(c.name || '').trim() || 'Заголовок'; },
    i: 'users',
    mbOnly: true,
    f: function (c, d) { return '<div class="hdrpage" id="hdrpage" data-layout-id="char-sheet">' + D.hdrH(c, d) + '</div>'; }
  };
  /* Счётчики на странице-заголовке: плашки aside#sum в мобильном виде нет,
     поэтому D.patchSum (app2.js) дополняется перерисовкой #hdrpage и
     повторным применением раскладки 'hdr-screen'. В режиме правки перерисовки
     нет: иначе пропадут закреплённые смещения блока, с которым сейчас работают. */
  (function () {
    var base = D.patchSum;
    D.patchSum = function () {
      if (typeof base === 'function') base();
      var hero = D.cur(); if (hero && D.creationRefresh) D.creationRefresh(hero);
      if (!D.isMb()) return;
      if (D.layout && typeof D.layout.isEditing === 'function' && D.layout.isEditing()) return;
      var p = document.getElementById('hdrpage'), c = D.cur();
      if (!p || !c) return;
      p.innerHTML = D.hdrH(c, D.dv(c));
      try { if (D.layout && D.layout.apply) D.layout.apply('hdr-screen'); } catch (e) { }
    };
  })();
  /* переход через 768 (поворот экрана, ресайз окна): вкладка-заголовок
     появляется/исчезает без перезагрузки, ui.tab приводится в порядок. */
  (function () {
    if (!window.addEventListener) return;
    var was = D.isMb(), t = null;
    window.addEventListener('resize', function () {
      clearTimeout(t);
      t = setTimeout(function () {
        var now = D.isMb();
        if (now === was) return;
        was = now;
        if (!D.ui || D.ui.v !== 'editor') return;
        if (!now && D.ui.tab === 'hdr') D.ui.tab = 'main';
        try { D.render(true); } catch (e) { }
      }, 180);
    });
  })();

  /* ---------- вкладка «Основное» ---------- */
  D.tabs.main = {
    n: 'Основное', i: 'book',
    cnt: function (c) { return c.injuries.length || null; },
    f: function (c, d) {
      var R = D.RC[c.race];
      /* R66: состояние свёрнутых разделов «Основное» — localStorage sw.main.fold.v1 */
      var FM = {};
      try { FM = JSON.parse(localStorage.getItem('sw.main.fold.v1') || '{}') || {}; } catch (er) { FM = {}; }
      if (c.locked) {
        /* R56b-2b: активная форма — на листе ЧИСЛА ЗВЕРЯ из d.form (копия в D.dv, app7.js:1359-1363);
           c.at/c.sk только читаются, людская запись героя не меняется */
        var fo = d.form || null;
        var attrs = D.AT.map(function (a) {
          var fv = fo ? D.formAt(c, a.id) : null;
          var ids = (fo && fo.sk ? Object.keys(fo.sk) : D.allSkillIds(c)).filter(function (id) {
            return D.skAttr(c, id) === a.id && (fo ? fo.sk[id] > 0 : D.sv(c, id) > 0);
          });
          var ks = (!fo && a.id === 'smarts') ? c.ks.filter(function (k) { return (k.v || 0) > 0; }) : [];
          var tip = fo ? '' : D.injAtTip(c, a.id), injured = !!tip, abase = fv != null ? fv : D.atBase(c, a.id);
          return '<div class="row"' + (injured ? ' title="' + esc(tip) + '" style="cursor:help"' : '') + '><div class="rm"><b>' + a.n + '</b>' +
            (injured ? ' <span class="sev major" title="' + esc(tip) + '">−' + D.injAtApplied(c, a.id) + '</span>' : '') + ' ' +
            D.die(abase, '', 30, fo ? 0 : c.atB[a.id]) +
            (injured ? ' <span class="sev major">увечье: ' + dl(abase) + '</span>' : '') +
            '<small>' + (ids.map(function (id) { return esc(D.skName(c, id)) + ' ' + (fo ? D.traitTxt(fo.sk[id], 0) : D.skTxt(c, id)); }).join(', ') || 'нет изученных навыков') +
            (ks.length ? ' · Знания: ' + ks.map(function (k) { return esc(k.name) + ' ' + D.traitTxt(k.v, k.b); }).join(', ') : '') +
            '</small></div></div>';
        }).join('');
        var edges = c.ed.map(function (e) {
          var f = D.ed(e.id);
          if (!f) return '';
          return '<div class="row"><div class="rm"><b>' + esc(f.n) + '</b>' + ((e.count || 1) > 1 ? ' ×' + e.count : '') +
            '<small>' + esc(f.d || '') + (e.note ? ' · ' + esc(e.note) : '') + '</small></div>' +
            '<button class="btn bh sm" data-a="edinfo" data-id="' + f.id + '">' + ic('book') + ' Описание</button></div>';
        }).join('');
        var hinds = D.allHindIds(c).map(function (id) {
          var f = D.hd(id);
          if (!f) return '';
          var h = D.find(c.hi, id);
          var sev = h ? h.s : 'racial';
          return '<div class="row"><div class="rm"><b>' + esc(f.n) + '</b> <span class="sev ' + (sev === 'racial' ? 'racial' : sev) + '">' +
            (sev === 'major' ? 'большой' : sev === 'racial' ? 'расовый' : 'малый') + '</span>' +
            '<small>' + esc(f.d || '') + '</small></div>' +
            '<button class="btn bh sm" data-a="hiinfo" data-id="' + f.id + '">' + ic('book') + ' Описание</button></div>';
        }).join('');
        var powers = c.pw.length ? '<div data-layout-id="main-powers"' + (FM.powers ? ' class="folded"' : '') + '><div class="gt" data-fold="powers">Силы · '+c.pw.length+'</div><p class="main-fold-preview">'+esc(c.pw.map(function(e){return (D.pwr(e.id)||{}).n||e.id;}).join(' · '))+'</p><div class="power-main215"><span class="b">Пункты силы: '+c.res.pp+'/'+d.ppM+'</span><button class="btn bo sm" data-a="quickpick">Быстрые силы</button></div><div class="rows trait-selected">' + c.pw.map(function (p) {
          var f = D.pwr(p.id);
          if (!f) return '';
          return '<div class="row"><div class="rm"><b>' + (D.powerGlyph215?D.powerGlyph215(f):'') + esc(f.n) + '</b> <span class="pp">' + f.pp + ' ПС</span>' +
            '<small>' + esc(f.d || '') + (p.aspect ? ' · аспект: ' + esc(p.aspect) + (p.aspectEffect?' · '+esc(p.aspectEffect):'') : '') + (p.trap ? ' · личное название: ' + esc(p.trap) : '') + '</small></div>' +
            '<div class="power-main-actions215"><button class="btn bv sm" data-a="pwinfo" data-id="' + p.id + '">' + ic('book') + ' Описание</button><button class="btn bo sm" data-a="powerAspectOpen" data-id="'+esc(p.id)+'">Аспект</button>'+(!(c.combat&&c.combat.active)?'<button class="btn bv sm" data-a="quickcast" data-id="'+esc(p.id)+'">Применить</button>':'')+'</div></div>';
        }).join('') + '</div></div>' : '';
        var quill = c.quill.length ? '<div class="ban v">' + ic('spark') + ' Перо рассказчика: ' +
          c.quill.map(function (q) { return esc(q); }).join('; ') + '</div>' : '';
        return '<div class="ph" data-layout-id="main-dossier"><h2>Досье героя</h2><span class="lft">' + D.RK[d.rk] + ' · опыт ' + c.xp + '</span></div>' +
          D.lockBanner() +
          (fo ? '<div class="ban v">' + ic('spark') + ' Форма: <b>' + esc(fo.n || '') + '</b> — атрибуты и навыки зверя</div>' : '') + quill +
          '<div data-layout-id="main-attrs"' + (FM.attrs ? ' class="folded"' : '') + '><div class="gt" data-fold="attrs">Атрибуты и навыки</div><div class="rows">' + attrs + '</div></div>' +
          '<div data-layout-id="main-edges"' + (FM.edges ? ' class="folded"' : '') + '><div class="gt" data-fold="edges">Черты · '+c.ed.length+'</div><p class="main-fold-preview">'+esc(c.ed.map(function(e){return (D.ed(e.id)||{}).n||e.id;}).join(' · '))+'</p><div class="rows trait-selected">' + (edges || '<p class="sub">Черты не взяты.</p>') + '</div></div>' +
          '<div data-layout-id="main-hinds"' + (FM.hinds ? ' class="folded"' : '') + '><div class="gt" data-fold="hinds">Изъяны · '+D.allHindIds(c).length+'</div><p class="main-fold-preview">'+esc(D.allHindIds(c).map(function(id){return (D.hd(id)||{}).n||id;}).join(' · '))+'</p><div class="rows trait-selected">' + (hinds || '<p class="sub">Изъянов нет.</p>') + '</div></div>' +
          powers + D.injuryBlock(c) +
          '<div data-layout-id="main-appearance"><div class="gt">Внешность и предыстория</div><div class="fg">' +
          '<div class="appearance-row full"><div class="portrait-slot" data-a="avpick" title="Картинка персонажа">' +
          (/^data:image\//i.test(c.avatar || '') || /^https?:\/\//i.test(c.avatar || '')
            ? '<img src="' + esc(c.avatar) + '" alt=""><span class="plus" style="display:none">+</span>'
            : '<span class="plus">+</span>') + '</div>' +
          '<div class="fld"><label>Внешность и характер</label><textarea data-i="desc" placeholder="Как выглядит, как говорит, чего боится…">' + esc(c.desc) + '</textarea></div></div>' +
          '<div class="fld full"><label>Предыстория</label><textarea data-i="cnotes" placeholder="Откуда родом, что ищет, кому должен…">' + esc(c.notes) + '</textarea></div></div></div>';
      }
      return '<div class="ph" data-layout-id="main-setup"><h2>Основное</h2></div>' +
        '<p class="hint">Раса задаёт стартовые особенности. Ранг считается из опыта. Герои игроков всегда Дикие карты: дикий кубик d6 и три раны.</p>' +
        '<div class="fg">' +
        '<div class="fld" data-layout-id="main-setup-race"><label>Раса</label><select data-c="race" data-fk="race">' +
        Object.keys(D.RC).map(function (i) {
          return '<option value="' + i + '"' + (c.race === i ? ' selected' : '') + '>' + D.RC[i].n + '</option>';
        }).join('') + '</select>' +
        '<div class="bds" style="margin-top:8px">' + R.tr.map(function (t) { return '<span class="b g">' + esc(t) + '</span>'; }).join('') + '</div>' +
        '<p class="sub" style="margin-top:6px">' + esc(R.d || '') + '</p></div>' +
        '<div class="fld" data-layout-id="main-setup-xp"><label>Опыт и ранг</label><div class="row" style="margin:0"><div class="rm">' +
        '<b>' + c.xp + ' опыта</b><small>' + D.RK[d.rk] + ' · повышений ' + c.advSpent + ' из ' + d.avail + '</small></div>' +
        D.die(4 + d.rk * 2, 't', 36) + '</div></div>' +
        '<div class="fld full" data-layout-id="main-setup-emblem"><label>Эмблема</label><div class="pick">' + D.EMB.map(function (e) {
          return '<button class="ep' + (c.emb === e ? ' on' : '') + '" data-a="emb" data-v="' + e + '">' + e + '</button>';
        }).join('') + '</div></div>' +
        '<div class="fld full" data-layout-id="main-setup-hue"><label>Цвет печати</label><div class="pick">' + D.HUE.map(function (h) {
          return '<button class="hp' + (c.hue === h ? ' on' : '') + '" style="--h:' + h + '" data-a="hue" data-v="' + h + '" aria-label="Цвет"></button>';
        }).join('') + '<span style="margin-left:8px">' + D.seal(c, 38) + '</span></div></div>' +
        '<div class="fld full" data-layout-id="main-setup-about"><label>Внешность и характер</label><textarea data-i="desc" placeholder="Шрамы, походка, привычки, голос…">' + esc(c.desc) + '</textarea></div>' +
        '<div class="fld full" data-layout-id="main-setup-bio"><label>Предыстория</label><textarea data-i="cnotes" placeholder="Откуда родом, что ищет, кому должен…">' + esc(c.notes) + '</textarea></div></div>';
    }
  };

  /* ---------- атрибуты и навыки ---------- */
  function atSection(c, d) {
    return '<div class="ph"><h2>Атрибуты и навыки</h2>' +
      '<span class="lft' + ((d.al < 0 || d.sl < 0) ? ' bad' : '') + '">атр ' + d.al + ' · нав ' + d.sl + '</span></div>' +
      '<p class="hint">Ступень атрибута — 1 очко. Навык до кости своего атрибута — 1 очко за ступень, выше — 2. ' +
      'Кнопки «−/+» справа задают гарантированную прибавку: Сила d6+1 участвует во всех бросках, уроне и нагрузке. ' +
      'Нажмите на атрибут, чтобы раскрыть его навыки — как в листе персонажа.</p>' +
      (c.locked ? '' : '<div style="margin:0 0 10px"><button class="btn bh sm" data-a="resetat">Сбросить атрибуты</button></div>') +
      D.AT.map(function (a) { return skGroup(c, d, a); }).join('') +
      '<div class="gt">Знания · конкретные специализации' +
      (c.locked ? '' : '<button class="btn bo sm" data-a="ksquick" style="margin-left:auto">' + ic('plus') + ' Своё знание</button>') + '</div>' +
      (c.ks.length ? '<div class="rows">' + c.ks.map(function (k) {
        var v = k.v || 0, cost = v >= 12 ? null : (v === 0 ? 1 : (D.nd(v) <= c.at.smarts ? 1 : 2));
        /* перо рассказчика: очки навыков не мешают */
        var dis = c.locked || v >= 12 || (cost != null && d.sl < cost && !c.quillMode);
        return '<div class="row' + (v === 0 ? ' dim' : '') + '"><div class="rm"><b>Знания (' + esc(k.name) + ')</b>' +
          '<small>Смекалка · отдельный навык' + (c.locked ? '' : ' · название можно править') + '</small>' +
          (c.locked ? '' : '<input class="mi" data-i="ksname" data-id="' + k.id + '" value="' + esc(k.name) + '">') + '</div>' +
          D.step('ks', k.id, v, c.locked || v <= 0, dis, cost != null ? '<b>+' + cost + '</b>' : 'макс', 'k' + k.id, k.b) +
          D.bonusCtl('ks', k.id, k.b || 0) +
          (c.locked ? '' : '<button class="ib" data-a="ksdel" data-id="' + k.id + '">' + ic('x') + '</button>') + '</div>';
      }).join('') + '</div>' : '<p class="sub">Специализаций пока нет. Нажмите «Своё знание» и впишите предмет: Оккультизм, Механика, Военное дело.</p>');
  }
  /* R38a: атрибут и его навыки — одна раскрывающаяся группа (как attrBlock в листе).
     Шапка: кость, название, бейдж увечья, изученные навыки пилюлями, «−/+» атрибута
     и бонус; под шапкой — описание, в раскрытом виде — навыки этого атрибута. */
  function skGroup(c, d, a) {
    var open = !!D.ui.openA[a.id];
    var ids = D.allSkillIds(c).filter(function (id) { return D.skAttr(c, id) === a.id; });
    var trained = ids.filter(function (id) { return D.sv(c, id) > 0; });
    var mini = trained.map(function (id) {
      return '<span>' + D.die(D.sv(c, id), 't', 20, D.sb(c, id)) + esc(D.skName(c, id)) + '</span>';
    }).join('');
    var body = '';
    if (open) {
      body = '<div class="grpb"><div class="rows">' + ids.map(function (id) {
        var v = D.sv(c, id), cost = v >= 12 ? null : D.cost1(c, a.id, v);
        /* перо рассказчика: очки навыков не мешают */
        var dis = c.locked || v >= 12 || (cost != null && d.sl < cost && !c.quillMode);
        var s = D.SK[id];
        return '<div class="row' + (v === 0 ? ' dim' : '') + '"><div class="rm"><b>' + esc(D.skName(c, id)) + '</b>' +
          (s && s.arc ? ' <span class="sev racial">арканный</span>' : '') +
          '<small>' + (v === 0 ? 'не обучен: d4−2 ' : '') + D.bons(d.bo[id]) + '</small></div>' +
          D.step('sk', id, v, c.locked || v <= 0, dis, cost != null ? '<b>+' + cost + '</b>' : 'макс', 's' + id, D.sb(c, id)) +
          D.bonusCtl('sk', id, D.sb(c, id)) +
          (D.isCust(id) && !c.locked ? '<button class="ib" data-a="cskdel" data-id="' + id + '">' + ic('x') + '</button>' : '') + '</div>';
      }).join('') + '</div>' +
        (c.locked ? '' : '<div style="margin-top:9px"><button class="btn bo sm" data-a="cskadd" data-id="' + a.id + '">' +
          ic('plus') + ' Свой навык (' + a.n + ')</button></div>') + '</div>';
    }
    var v = c.at[a.id], s = d.st[a.id];
    var gtip = D.injAtTip(c, a.id), gbase = D.atBase(c, a.id);
    return '<div class="grp atg' + (open ? ' open' : '') + '">' +
      '<div class="grph"' + (gtip ? ' title="' + esc(gtip) + '"' : '') + '>' +
      '<button type="button" class="grpf" data-a="skgrp" data-id="' + a.id + '"' +
      ' aria-expanded="' + (open ? 'true' : 'false') + '">' + D.die(gbase, '', 30, c.atB[a.id]) +
      '<b>' + a.n + '</b>' + (gtip ? ' <span class="sev major">−' + D.injAtApplied(c, a.id) + '</span>' : '') +
      '<span class="sub">' + trained.length + ' изучено</span>' +
      '<span class="mini">' + mini + '</span><span class="car">' + ic('chev') + '</span></button>' +
      '<div class="grpc">' +
      D.step('at', a.id, gbase, c.locked || (!c.quillMode && v <= s), c.locked || (!c.quillMode && (v >= d.am[a.id] || d.al < 1)), '1 оч.', 'a' + a.id, c.atB[a.id]) +
      D.bonusCtl('at', a.id, c.atB[a.id] || 0) + '</div>' +
      '<small class="atd">' + a.d + (s > 4 ? ' · расовый старт ' + dl(s) : '') + (gtip ? ' · увечье: ' + dl(gbase) : '') + '</small>' +
      '</div>' + body + '</div>';
  }

  /* ---------- изъяны ---------- */
  function hiSection(c, d) {
    var fk=D.filterScope('hero-hinds','hinds',{hs:'all',hOnly:false,hCust:false}),key='hero:'+c.id+':hinds:'+(c.locked?'locked':'edit');
    var R = D.RC[c.race];
    var chosen = c.hi.map(function (h) {
      var f = D.hd(h.id);
      if (!f) return '';
      var nr = D.hiNarr(c, h), rc = (R.rh || []).indexOf(h.id) >= 0;
      return '<div class="row"><div class="rm"><b>' + esc(f.n) + '</b> <span class="sev ' + (rc ? 'racial' : nr ? 'minor' : h.s) + '">' +
        (rc ? 'расовый · 0' : nr ? 'сюжетный · 0' : h.s === 'major' ? 'большой · 2' : 'малый · 1') + '</span><small>' + esc(f.d || '') + '</small>' +
        (c.locked ? '' : '<input class="mi" data-i="hinote" data-id="' + h.id + '" placeholder="уточнение…" value="' + esc(h.note || '') + '">') + '</div>' +
        (f.s === 'both' && !c.locked && !nr ? '<select data-c="his" data-id="' + h.id + '" data-fk="hs' + h.id + '">' +
          '<option value="minor"' + (h.s === 'minor' ? ' selected' : '') + '>Малый</option>' +
          '<option value="major"' + (h.s === 'major' ? ' selected' : '') + '>Большой</option></select>' : '') +
        '<button class="btn bh sm" data-a="hiinfo" data-id="' + h.id + '">' + ic('book') + ' Описание</button>' +
        (c.locked ? '' : '<button class="ib" data-a="hidel" data-id="' + h.id + '">' + ic('x') + '</button>') + '</div>';
    }).join('');
    return '<div class="ph"><h2>Изъяны</h2><span class="lft' + (d.hl < 0 ? ' bad' : '') + '">свободно ' + d.hl + ' из ' + d.earn + '</span>' +
      (c.locked ? '' : '<button class="btn bo sm" data-a="newcust" data-kind="hinds">' + ic('plus') + ' Свой изъян</button>') + '</div>' +
      ((R.rh || []).length ? '<div class="ban v">' + ic('spark') + ' Расовые изъяны: ' + R.rh.map(function (i) {
        var h = D.hd(i);
        return '<span class="sev racial">' + esc(h ? h.n : i) + '</span>';
      }).join(' ') + ' — очки за них не начисляются</div>' : '') +
      (chosen ? D.foldBlock(key+':selected','Выбранные изъяны · '+c.hi.length,'<div class="rows trait-selected">'+chosen+'</div>',true,c.hi.map(function(e){return (D.hd(e.id)||{}).n||e.id;}).join(' · ')) : '<p class="sub" style="margin-bottom:13px">Изъяны не взяты.</p>') +
      (c.locked ? '' : '<div class="spd"><h3>Куда потратить очки изъянов</h3>' +
        '<div class="spr"><span class="l">Черты<small>2 очка за черту</small></span>' +
        '<b style="font-family:var(--mo);color:var(--g2)">' + d.paid + ' × 2 = ' + (d.paid * 2) + '</b></div>' +
        [['at', 'Ступень атрибута', '2 очка', 2], ['sk', 'Очко навыков', '1 очко', 1], ['fu', 'Удвоить средства', '1 очко', 1]]
          .map(function (o) {
            return '<div class="spr"><span class="l">' + o[1] + '<small>' + o[2] + '</small></span><div class="qty">' +
              '<button class="sb" data-a="sp" data-k="' + o[0] + '" data-dir="-1"' + (c.sp[o[0]] <= 0 ? ' disabled' : '') + '>' + ic('minus') + '</button>' +
              '<b>' + c.sp[o[0]] + '</b>' +
              '<button class="sb" data-a="sp" data-k="' + o[0] + '" data-dir="1"' + (d.hl < o[3] ? ' disabled' : '') + '>' + ic('plus') + '</button></div></div>';
          }).join('') + '</div>') +
      D.filterPanel(fk,D.searchBox('hq','Найти изъян…',D.ui.hq),'<div class="chs">'+
      [['all', 'Все'], ['major', 'Большие'], ['minor', 'Малые']].map(function (x) {
        return '<button class="ch' + (D.ui.hs === x[0] ? ' on' : '') + '" data-a="hicat" data-v="' + x[0] + '">' + x[1] + '</button>';
      }).join('') +
      '<button class="ch' + (D.ui.hOnly ? ' on' : '') + '" data-a="honly">Доступные</button>' +
      '<button class="ch' + (D.ui.hCust ? ' on' : '') + '" data-a="hcust">Своё</button></div>')+D.foldBlock(key+':catalog','Каталог изъянов','<div class="cat" id="hil">'+hiCat(c,d)+'</div>',!c.locked);
  }
  function hiAvail(c, d, h) {
    if (c.locked && !c.quillMode) return { ok: false, why: 'персонаж в игре' };
    if (D.hh(c, h.id)) return { ok: false, why: 'уже есть' };
    /* перо рассказчика: расовые изъяны и лимиты малых/больших не мешают */
    if (c.quillMode) return { ok: true, why: 'перо рассказчика · без лимитов' };
    if ((D.RC[c.race].rh || []).indexOf(h.id) >= 0) return { ok: false, why: 'расовый' };
    if (h.narr) return { ok: true, why: 'сюжетный · 0 очков' };
    var M = 0, m = 0, ru = D.rulesFor(c);
    c.hi.forEach(function (x) { if (D.hiNarr(c, x)) return; if (x.s === 'major') M++; else m++; });
    if (h.s === 'major' && (M >= ru.majorMax || d.earn + 2 > ru.maxHind)) return { ok: false, why: 'лимит больших' };
    if (h.s === 'minor' && (m >= ru.minorMax || d.earn + 1 > ru.maxHind)) return { ok: false, why: 'лимит малых' };
    if (h.s === 'both' && m >= ru.minorMax && M >= ru.majorMax) return { ok: false, why: 'лимит изъянов' };
    return { ok: true, why: h.s === 'major' ? '+2 очка' : h.s === 'minor' ? '+1 очко' : '+1 или +2' };
  }
  function hiCat(c, d) {
    var q = D.ui.hq.trim().toLowerCase();
    var list = D.HINDS().filter(function (h) {
      if (q && h.n.toLowerCase().indexOf(q) < 0) return false;
      if (D.ui.hs !== 'all' && h.s !== D.ui.hs && h.s !== 'both') return false;
      if (D.ui.hCust && !D.isCust(h.id)) return false;
      if (D.ui.hOnly && !hiAvail(c, d, h).ok) return false;
      return true;
    });
    if (!list.length) return '<p class="sub">Ничего не найдено. Снимите фильтры или измените поиск.</p>';
    return list.map(function (h) {
      var av = hiAvail(c, d, h), have = D.hh(c, h.id);
      return '<div class="cc' + (!av.ok && !have ? ' lock' : '') + (have ? ' have' : '') + (D.isCust(h.id) ? ' cust' : '') + '">' +
        '<h4>' + esc(h.n) + ' <span class="sev ' + (h.s === 'both' ? 'minor' : h.s) + '">' +
        (h.s === 'both' ? 'м/б' : h.s === 'major' ? 'большой' : 'малый') + '</span>' +
        (h.narr ? ' <span class="sev minor">сюжетный · 0</span>' : '') +
        (D.isCust(h.id) ? ' <span class="sev cust">своё</span>' : '') + (have ? ' ✓' : '') + '</h4>' +
        '<p>' + esc(h.d || '') + '</p>' +
        '<div class="cf2"><button class="btn bo sm" data-a="hiadd" data-id="' + h.id + '"' + (av.ok ? '' : ' disabled') + '>' +
        ic('plus') + ' Взять</button>' +
        '<button class="btn bh sm" data-a="hiinfo" data-id="' + h.id + '">' + ic('book') + ' Описание</button>' +
        '<small>' + esc(av.why) + '</small>' +
        (D.isCust(h.id) && !c.locked ? '<button class="ib" data-a="editcust" data-kind="hinds" data-id="' + h.id + '">' + ic('edit') + '</button>' +
          '<button class="ib" data-a="delcust" data-kind="hinds" data-id="' + h.id + '">' + ic('trash') + '</button>' : '') +
        '</div></div>';
    }).join('');
  }

  /* ---------- черты ---------- */
  function edSection(c, d) {
    var fk=D.filterScope('hero-edges','edges',{ec:'all',eOnly:false,eCust:false}),key='hero:'+c.id+':edges:'+(c.locked?'locked':'edit');
    var cats = ['all'];
    D.EDGES().forEach(function (e) { if (cats.indexOf(e.c) < 0) cats.push(e.c); });
    var taken = c.ed.map(function (e) {
      var f = D.ed(e.id);
      if (!f) return '';
      var r = D.req(f, c);
      var lbl = e.src === 'racial' ? 'расовая' : e.src === 'free' ? 'бесплатная' : '2 очка';
      var cls = e.src === 'racial' ? 'racial' : e.src === 'free' ? 'minor' : 'major';
      return '<div class="row' + (r.ok || e.src === 'racial' ? '' : ' dim') + '"><div class="rm"><b>' + esc(f.n) + '</b>' +
        ((e.count || 1) > 1 ? ' ×' + e.count : '') + ' <span class="sev ' + cls + '">' + lbl + '</span>' +
        '<small>' + esc(f.d || '') + '</small>' +
        (c.locked ? '' : '<input class="mi" data-i="ednote" data-id="' + e.id + '" placeholder="примечание…" value="' + esc(e.note || '') + '">') + '</div>' +
        (f.multi && e.src === 'paid' && !c.locked ? '<div class="qty">' +
          '<button class="sb" data-a="edcnt" data-id="' + e.id + '" data-dir="-1">' + ic('minus') + '</button>' +
          '<b>' + (e.count || 1) + '</b>' +
          '<button class="sb" data-a="edcnt" data-id="' + e.id + '" data-dir="1"' + (d.hl < 2 && !c.quillMode ? ' disabled' : '') + '>' + ic('plus') + '</button></div>' : '') +
        '<button class="btn bh sm" data-a="edinfo" data-id="' + f.id + '">' + ic('book') + ' Описание</button>' +
        (e.src !== 'racial' && !c.locked ? '<button class="ib" data-a="eddel" data-id="' + e.id + '">' + ic('x') + '</button>' : '') + '</div>';
    }).join('');
    var freeEdge = null;
    c.ed.forEach(function (e) { if (e.src === 'free') freeEdge = e; });
    var freeName = freeEdge && D.ed(freeEdge.id) ? D.ed(freeEdge.id).n : '';
    return '<div class="ph"><h2>Черты</h2><span class="lft' + (d.hl < 0 ? ' bad' : '') + '">очки изъянов: ' + d.hl + '</span>' +
      (c.locked ? '' : '<button class="btn bo sm" data-a="newcust" data-kind="edges">' + ic('plus') + ' Своя черта</button>') + '</div>' +
      ((D.RC[c.race].free && D.rulesFor(c).humanEdge && !c.locked)
        ? '<div class="ban g">' + ic('star') + ' Бесплатная черта расы: ' + (d.free ? '<b>ещё не выбрана</b>' : '<b>' + esc(freeName) + '</b>') + '</div>' : '') +
      (d.arc ? '<div class="ban v">' + ic('flask') + ' Дар: <b>' + esc(d.arc.n) + '</b> · ' + esc(D.powerParamName(c, d.arc.sk)) +
        ' ' + D.powerParamTxt(c, d.arc.sk) + ' · ' + d.ppM + ' ОС · ' + c.pw.length + '/' + d.slots + ' сил</div>' : '') +
      (taken ? D.foldBlock(key+':selected','Выбранные черты · '+c.ed.length,'<div class="rows trait-selected">'+taken+'</div>',true,c.ed.map(function(e){return (D.ed(e.id)||{}).n||e.id;}).join(' · ')) : '') +
      /* R38a: категории — второй строкой того же липкого блока, отдельного
         .chs.sticky больше нет (он наезжал на поле поиска при прокрутке) */
      D.filterPanel(fk,D.searchBox('eq','Найти черту…',D.ui.eq),'<div class="chs">'+
      '<button class="ch' + (D.ui.eOnly ? ' on' : '') + '" data-a="eonly">Доступные</button>' +
      '<button class="ch' + (D.ui.eCust ? ' on' : '') + '" data-a="ecust">Своё</button>' +
      '<div class="chs wchs">' + cats.map(function (v) {
        return '<button class="ch' + (D.ui.ec === v ? ' on' : '') + '" data-a="edcat" data-v="' + esc(v) + '">' +
          (v === 'all' ? 'Все категории' : esc(v)) + '</button>';
      }).join('')+'</div></div>')+D.foldBlock(key+':catalog','Каталог черт','<div class="cat" id="edl">'+edCat(c,d)+'</div>',!c.locked);
  }
  function edAvail(c, d, e) {
    if (c.locked && !c.quillMode) return { ok: false, why: 'персонаж в игре', have: D.hs(c, e.id) };
    var have = D.hs(c, e.id);
    if (!e.multi && have) return { ok: false, why: 'уже взята', have: have };
    /* перо рассказчика: требования, единственность дара и 2 очка изъянов не мешают */
    if (c.quillMode) return { ok: true, why: 'перо рассказчика · без ограничений', have: have };
    if (e.ab && d.arc && !d.arc.extra && d.arc.id !== e.id) return { ok: false, why: 'дар уже есть', have: have };
    var r = D.req(e, c);
    if (!r.ok) return { ok: false, why: 'требования не выполнены', have: have };
    var free = d.free && (e.r || 0) === 0;
    if (!free && d.hl < 2) return { ok: false, why: 'нужно 2 очка изъянов', have: have };
    return { ok: true, why: free ? 'бесплатно от расы' : '2 очка изъянов', have: have, free: free };
  }
  function edCat(c, d) {
    var q = D.ui.eq.trim().toLowerCase();
    var list = D.EDGES().filter(function (e) {
      if (q && e.n.toLowerCase().indexOf(q) < 0) return false;
      if (D.ui.ec !== 'all' && e.c !== D.ui.ec) return false;
      if (D.ui.eCust && !D.isCust(e.id)) return false;
      if (D.ui.eOnly && !edAvail(c, d, e).ok) return false;
      return true;
    });
    if (!list.length) return '<p class="sub">Ничего не найдено. Снимите фильтры или измените поиск.</p>';
    return list.map(function (e) {
      var av = edAvail(c, d, e);
      return '<div class="cc' + (!av.ok && !av.have ? ' lock' : '') + (av.have ? ' have' : '') + (D.isCust(e.id) ? ' cust' : '') + '">' +
        '<h4>' + esc(e.n) + (av.have && !e.multi ? ' <span style="color:var(--grn)">✓</span>' : '') +
        (D.isCust(e.id) ? ' <span class="sev cust">своё</span>' : '') + '</h4>' +
        '<div class="rq"><span style="border-color:var(--l2);color:var(--g2)">' + esc(e.c || 'Свои') + '</span></div>' +
        D.reqH(e, c) + '<p>' + esc(e.d || '') + '</p>' +
        '<div class="cf2"><button class="btn ' + (av.free ? 'bg' : 'bo') + ' sm" data-a="edadd" data-id="' + e.id + '"' +
        (av.ok ? '' : ' disabled') + '>' + ic('plus') + ' ' + (e.multi && av.have ? 'Ещё раз' : 'Взять') + '</button>' +
        '<button class="btn bh sm" data-a="edinfo" data-id="' + e.id + '">' + ic('book') + ' Описание</button>' +
        '<small>' + esc(av.why) + '</small>' +
        (D.isCust(e.id) && !c.locked ? '<button class="ib" data-a="editcust" data-kind="edges" data-id="' + e.id + '">' + ic('edit') + '</button>' +
          '<button class="ib" data-a="delcust" data-kind="edges" data-id="' + e.id + '">' + ic('trash') + '</button>' : '') +
        '</div></div>';
    }).join('');
  }

  /* ---------- силы ---------- */
  D.pwCatName = function (k) {
    return { attack: 'атака', support: 'поддержка', control: 'контроль', utility: 'польза', summon: 'призыв' }[k] || 'особая';
  };
  function pwCatalog(c, d) {
    var fk=D.filterScope('hero-powers','powers',{pwRank:'all',pwCat:'all',pOnly:false,pCust:false}),key='hero:'+c.id+':powers:'+(c.locked?'locked':'edit');
    var q = D.ui.pq.trim().toLowerCase();
    var list = D.POWERS().filter(function (p) {
      if (c.pw.some(function (x) { return x.id === p.id; })) return false;
      if (q && p.n.toLowerCase().indexOf(q) < 0 && (p.d || '').toLowerCase().indexOf(q) < 0) return false;
      if (D.ui.pwRank !== 'all' && (p.r || 0) !== +D.ui.pwRank) return false;
      if (D.ui.pwCat !== 'all' && p.cat !== D.ui.pwCat) return false;
      if (D.ui.pCust && !D.isCust(p.id)) return false;
      /* перо рассказчика (c.quillMode): фильтр «Доступные» ничего не отсекает */
      if (D.ui.pOnly && !c.quillMode && ((p.r || 0) > d.rk || !d.arc || c.pw.length >= d.slots)) return false;
      return true;
    });
    var filters=D.filterPanel(fk,D.searchBox('pq','Найти силу…',D.ui.pq),'<div class="fr">'+
      '<select data-c="pwrank" data-fk="pwr"><option value="all"' + (D.ui.pwRank === 'all' ? ' selected' : '') + '>Все ранги</option>' +
      D.RK.map(function (r, i) { return '<option value="' + i + '"' + (D.ui.pwRank === String(i) ? ' selected' : '') + '>' + r + '</option>'; }).join('') + '</select>' +
      '<select data-c="pwcat" data-fk="pwc"><option value="all"' + (D.ui.pwCat === 'all' ? ' selected' : '') + '>Все назначения</option>' +
      [['attack', 'Атакующие'], ['support', 'Поддержка'], ['control', 'Контроль'], ['utility', 'Польза'], ['summon', 'Призыв']]
        .map(function (x) { return '<option value="' + x[0] + '"' + (D.ui.pwCat === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select>' +
      '<button class="ch' + (D.ui.pOnly ? ' on' : '') + '" data-a="ponly">Доступные</button>' +
      '<button class="ch' + (D.ui.pCust ? ' on' : '') + '" data-a="pcust">Своё</button></div>');
    if (!list.length) return filters + '<p class="sub">Ничего не найдено. Снимите фильтры или измените поиск.</p>';
    return filters+D.foldBlock(key+':catalog','Каталог сил · '+list.length,'<div class="cat">'+list.map(function (p) {
      /* перо рассказчика: ранг силы, мистический дар и полнота слотов не мешают */
      var rankLock = c.locked || (!c.quillMode && (p.r || 0) > d.rk);
      var full = !c.quillMode && d.arc && c.pw.length >= d.slots;
      return '<div class="cc' + (rankLock || full ? ' lock' : '') + (D.isCust(p.id) ? ' cust' : '') + '" style="border-color:rgba(169,127,255,.28)">' +
        '<h4>' + (D.powerGlyph215?D.powerGlyph215(p):'') + esc(p.n) + (D.isEmptyPower(p) ? ' <span style="font-size:9.5px;color:var(--dim);margin-left:6px">механика не реализована</span>' : '') + ' <span class="pp">' + esc(p.pp) + ' ОС</span>' +
        (D.isCust(p.id) ? ' <span class="sev cust">своё</span>' : '') + '</h4>' +
        '<div class="rq"><span class="' + (rankLock ? 'no' : '') + '">' + D.RK[p.r || 0] + '</span>' +
        '<span style="border-color:rgba(169,127,255,.4);color:var(--v2)">' + esc(p.rg || '') + '</span>' +
        '<span style="border-color:var(--l2);color:var(--g2)">' + esc(D.pwCatName(p.cat)) + '</span></div>' +
        '<p>' + esc(p.d || '') + '</p>' +
        '<div class="cf2">' + ((d.arc || c.quillMode) ? '<button class="btn bv sm" data-a="pw" data-id="' + p.id + '"' +
          (rankLock || full ? ' disabled' : '') + '>' + ic('plus') + ' Изучить</button>' : '') +
        '<button class="btn bh sm" data-a="pwinfo" data-id="' + p.id + '">' + ic('book') + ' Описание</button>' +
        '<button class="ib" data-a="editpow" data-id="' + p.id + '">' + ic('edit') + '</button>' +
        (D.isCust(p.id) ? '<button class="ib" data-a="delpow" data-id="' + p.id + '">' + ic('trash') + '</button>' : '<button class="btn bh sm" data-a="hidepow" data-id="' + p.id + '">Скрыть</button>') +
        '</div></div>';
    }).join('')+'</div>',!c.locked);
  }
  function pwSection(c, d) {
    var head = '<div class="ph"><h2>Силы' + (d.arc ? ' · ' + esc(d.arc.n) : '') + '</h2>' +
      '<button class="btn bv sm" data-a="newcust" data-kind="powers" style="margin-left:auto">' + ic('plus') + ' Создать свою силу</button></div>';
    if (!d.arc) {
      return head + '<div class="ban v">' + ic('flask') + ' Мистического дара пока нет. Возьмите черту «Мистический дар» выше — ' +
        'арканный навык появится автоматически на d4. Свои силы можно создавать заранее: они попадут в список изучения.</div>' + pwCatalog(c, d);
    }
    var chosen = c.pw.map(function (p) {
      var f = D.pwr(p.id);
      if (!f) return '';
      return '<div class="row" style="border-color:rgba(169,127,255,.3)"><div class="rm"><b>' + esc(f.n) + '</b> ' +
        '<span class="pp">' + esc(f.pp) + ' ОС</span>' +
        '<small>' + esc(f.rg || '') + ' · ' + esc(f.du || '') + ' · ' + esc(f.d || '') + '</small>' +
        '<input class="trp" data-i="trap" data-id="' + p.id + '" placeholder="аспект / личное название силы…" value="' + esc(p.trap || '') + '"></div>' +
        (f.cat === 'summon' || (D.pwSummons && D.pwSummons(f).length) ? '<button class="btn bv sm" data-a="summon" data-id="' + p.id + '">' + ic('users') + ' Призвать</button>' : '') +
        '<button class="btn bv sm" data-a="spendpp" data-n="' + (f.ppN || 1) + '">−' + (f.ppN || 1) + ' ОС</button>' +
        '<button class="btn bh sm" data-a="pwinfo" data-id="' + p.id + '">' + ic('book') + ' Описание</button>' +
        (!c.locked ? '<button class="ib" data-a="pw" data-id="' + p.id + '">' + ic('x') + '</button>' : '') + '</div>';
    }).join('');
    return head + (D.powerSkillHtml?D.powerSkillHtml(c):'') + '<div class="ps">' +
      '<div class="pst"><span>'+(d.arc.extra?'Параметр применения силы':'Арканный навык')+'</span><b>' + esc(d.arc.sk?D.powerParamName(c, d.arc.sk):'Не выбран') + '</b>' +
      '<div style="display:flex;align-items:center;gap:8px;margin-top:4px">' + D.die(D.powerParamDie(c, d.arc.sk), 'v', 33, D.powerParamBonus(c, d.arc.sk)) + '</div></div>' +
      '<div class="pst"><span>Пункты силы</span><b>' + c.res.pp + ' / ' + d.ppM + '</b>' +
      '<div class="rq2"><button data-a="ppq" data-n="-1">−1</button><button data-a="ppq" data-n="1">+1</button><button data-a="ppfull">Полный</button></div></div>' +
      '<div class="pst"><span>Изучено сил</span><b>' + c.pw.length + ' / ' + d.slots + '</b></div></div>' +
      (D.setOn('noPP') ? '<div class="ban v">' + ic('flask') + ' Правило «Без пунктов силы»: штраф к проверке равен половине стоимости силы; ' +
        'поддержание −' + D.spv('noPP', 'maint', 1) + ' за каждую активную силу.</div>' : '') +
      (chosen ? D.foldBlock('hero:'+c.id+':powers:'+(c.locked?'locked':'edit')+':selected','Изученные силы · '+c.pw.length,'<div class="rows trait-selected">'+chosen+'</div>',true,c.pw.map(function(e){return (D.pwr(e.id)||{}).n||e.id;}).join(' · ')) : '') + pwCatalog(c, d);
  }

  /* ---------- вкладка «Создание» / «Персонаж» ---------- */
  /* R38: чистые рендеры разделов отдаются наружу — из них ui-create.js собирает
     шаги полноэкранного создания. Внутренности разделов не меняются, только ссылки. */
  D.secs = { at: atSection, hi: hiSection, ed: edSection, pw: pwSection };

  D.tabs.build = {
    n: function (c) { return c.locked ? 'Персонаж' : 'Создание'; },
    i: 'spark',
    cnt: function (c, d) {
      return c.locked ? null : (c.hi.length + c.ed.reduce(function (n, e) { return n + (e.count || 1); }, 0));
    },
    f: function (c, d) {
      var quill = '<div class="ban v" style="align-items:center">' + ic('spark') +
        '<span style="flex:1">Правка по решению ведущего вне опыта: ступени, прибавки, черты, силы и свои навыки.</span>' +
        '<button class="btn bg sm" data-a="quill">' + ic('edit') + ' Перо рассказчика</button></div>';
      if (c.locked) {
        return '<div class="ph"><h2>Персонаж в игре</h2><span class="lft">' + D.RK[d.rk] + '</span></div>' +
          D.lockBanner() + quill +
          '<p class="hint">Полное досье — во вкладке «Основное». Повышения доступны кнопкой «Развитие» на плашке, когда накопится опыт. ' +
          'Ниже — характеристики только для чтения и список сил.</p>' +
          atSection(c, d) + '<div class="gt">Силы</div>' + pwSection(c, d);
      }
      return quill + atSection(c, d) +
        '<div class="gt">Изъяны</div>' + hiSection(c, d) +
        '<div class="gt">Черты</div>' + edSection(c, d) +
        '<div class="gt">Силы</div>' + pwSection(c, d);
    }
  };

  /* ---------- описания ---------- */
  D.edInfoModal = function (id) {
    var e = D.ed(id);
    if (!e) return;
    var fx = e.fx ? Object.keys(e.fx).map(function (k) {
      var v = e.fx[k];
      if (typeof v === 'object') return k + ': ' + Object.keys(v).map(function (s) { return (D.SK[s] ? D.SK[s].n : s) + ' ' + D.sgn(v[s]); }).join(', ');
      return k + ' ' + D.sgn(v);
    }).join('; ') : '';
    D.modal(D.mh(e.n,
      '<div class="pwmeta"><span><i>Ранг</i><b>' + D.RK[e.r || 0] + '</b></span>' +
      '<span><i>Категория</i><b>' + esc(e.c || 'Свои') + '</b></span>' +
      (e.multi ? '<span><i>Берётся</i><b>многократно</b></span>' : '') + '</div>' +
      '<p style="font-size:13.5px;line-height:1.75;color:var(--tx);margin-top:10px">' + esc(e.full || e.d || '') + '</p>' +
      (e.lore ? '<div class="rnote">' + esc(e.lore) + '</div>' : '') +
      (fx ? '<h4>Механика в расчётах</h4><p>' + esc(fx) + '</p>' : '') +
      (e.ab ? '<div class="rnote">Мистический дар: ' + esc(D.AB[e.ab] ? D.AB[e.ab].n : e.ab) + '. ' +
        esc(D.AB[e.ab] ? D.AB[e.ab].d : '') + '</div>' : ''),
      '<button class="btn bg" data-a="mclose">Закрыть</button>'));
  };
  D.hiInfoModal = function (id) {
    var h = D.hd(id);
    if (!h) return;
    D.modal(D.mh(h.n,
      '<div class="pwmeta"><span><i>Тяжесть</i><b>' +
      (h.narr ? 'сюжетный · 0 очков' : h.s === 'major' ? 'большой · 2 очка' : h.s === 'minor' ? 'малый · 1 очко' : 'на выбор') + '</b></span></div>' +
      '<p style="font-size:13.5px;line-height:1.75;color:var(--tx);margin-top:10px">' + esc(h.full || h.d || '') + '</p>' +
      (h.fx ? '<h4>Механика в расчётах</h4><p>' + esc(Object.keys(h.fx).map(function (k) { return k + ' ' + D.sgn(h.fx[k]); }).join('; ')) + '</p>' : ''),
      '<button class="btn bg" data-a="mclose">Закрыть</button>'));
  };
  D.pwInfoModal = function (id) {
    var p = D.pwr(id);
    if (!p) return;
    /* аспект — запись D.ASPECTS по имени; правила аспекта выводим как есть из данных, без расчёта */
    var asp = D.aspectOf ? D.aspectOf(p.aspect) : null;
    var aspFx = asp && asp.fx ? asp.fx.map(function (x) { return '<li><b>' + esc(x[0]) + '</b> — ' + esc(x[1]) + '</li>'; }).join('') : '';
    D.modal(D.mh(p.n,
      '<div class="pwmeta">' + [['Ранг', D.RK[p.r || 0]], ['Пункты силы', p.pp], ['Дистанция', p.rg],
        ['Длительность', p.du], ['Назначение', D.pwCatName(p.cat)]].map(function (x) {
        return '<span><i>' + x[0] + '</i><b>' + esc(x[1] || '—') + '</b></span>';
      }).join('') + (D.pwDmg && D.pwDmg(p) ? '<span><i>Урон</i><b>' + esc(D.pwDmg(p)) + '</b></span>' : '') +
      (D.pwStatuses && D.pwStatuses(p).length ? '<span><i>Статус</i><b>' + esc(D.pwStatuses(p).join(' · ')) + '</b></span>' : '') +
      (D.pwSummons && D.pwSummons(p).length ? '<span><i>Призыв</i><b>' + esc(D.pwSummons(p).join(' · ')) + '</b></span>' : '') +
      (D.pwAttrs && D.pwAttrs(p).length ? '<span><i>Атрибут</i><b>' + esc(D.pwAttrs(p).join(' · ')) + '</b></span>' : '') +
      (D.pwSkills && D.pwSkills(p).length ? '<span><i>Навык</i><b>' + esc(D.pwSkills(p).join(' · ')) + '</b></span>' : '') +
      (D.pwMaxT && D.pwMaxT(p) ? '<span><i>Цели</i><b>' + esc(D.pwMaxTxt(p)) + '</b></span>' : '') +
      (asp ? '<span><i>Аспект</i><b>' + esc(asp.n) + '</b></span>' : '')+(p.cat==='attack'&&D.powerImpact?'<span><i>Воздействие (за столом)</i><b>'+esc(D.IMPACT_TYPES[D.powerImpact(p)])+'</b></span>':'') + '</div>' +
      '<p style="font-size:13.5px;line-height:1.75;color:var(--tx);margin-top:10px">' + esc(p.full || p.d || '') + '</p>' +
      (asp ? '<h4>Аспект: ' + esc(asp.n) + '</h4><p style="color:var(--fa)">' + esc(asp.d || '') + '</p>' +
        (aspFx ? '<ul style="margin:4px 0 0 18px;font-size:13px;line-height:1.7;color:var(--tx)">' + aspFx + '</ul>' : '') : '') +
      (p.mod ? '<h4>Дополнительные эффекты</h4><p>' + esc(p.mod) + '</p>' : '') +
      (p.asp ? '<h4>Типичные аспекты</h4><p style="color:var(--fa)">' + esc(p.asp) + '</p>' : '') +
      (p.lore ? '<div class="rnote">' + esc(p.lore) + '</div>' : '') +
      (p.cat === 'summon' ? '<div class="rnote">Кнопка «Призвать» тратит пункты силы и добавляет союзника в порядок хода мастера.</div>' : ''),
      '<button class="btn bg" data-a="editpow" data-id="' + id + '" style="font-size:13px;padding:9px 14px">' + ic('edit') + ' Изменить</button>' +
      (D.isCust(id) ? '<button class="btn bh" data-a="delpow" data-id="' + id + '">' + ic('trash') + ' Удалить</button>' : '<button class="btn bh" data-a="hidepow" data-id="' + id + '">Скрыть</button>') +
      '<button class="btn bh" data-a="mclose">Закрыть</button>'));
  };

  /* ---------- повышения и перо ---------- */
  D.advModal = function (c, d) {
    var opts = [
      ['edge', 'Новая черта', 'требования и ранг соблюдаются'],
      ['skill', 'Навык +1 ступень', 'любой изученный или новый'],
      ['twoskill', 'Два навыка +1', 'оба ниже своего атрибута'],
      ['attr', 'Атрибут +1 ступень', 'не чаще раза за ранг'],
      ['power', 'Новая сила', 'при наличии дара']
    ];
    D.modal(D.mh('Повышение · ' + (c.name || 'герой'),
      '<p>Опыт ' + c.xp + ' · доступно повышений: <b style="color:var(--g2)">' + d.advLeft + '</b>. ' +
      'Выбор применяется сразу и запекается.</p><div class="rows">' +
      opts.map(function (o) {
        var dis = (o[0] === 'attr' && c.attrUpRanks.indexOf(d.rk) >= 0) || (o[0] === 'power' && !d.arc);
        return '<div class="row' + (dis ? ' dim' : '') + '"><div class="rm"><b>' + o[1] + '</b><small>' + o[2] + '</small></div>' +
          (dis ? '<small style="color:var(--fa)">недоступно</small>' :
            '<button class="btn bg sm" data-a="advpick" data-id="' + o[0] + '">Выбрать</button>') + '</div>';
      }).join('') + '</div>', '<button class="btn bh" data-a="mclose">Позже</button>'));
  };
  D.advStep2 = function (c, kind) {
    var body = '';
    if (kind === 'edge') {
      body = D.fld('Черта', D.sel('ad-e', D.EDGES().map(function (e) {
        var r = D.req(e, c), have = D.hs(c, e.id);
        return [e.id, e.n + (!r.ok ? ' (требования)' : (have && !e.multi) ? ' (уже есть)' : '')];
      }), ''), true);
    } else if (kind === 'skill') {
      body = D.fld('Навык', D.sel('ad-s', D.allSkillIds(c).map(function (id) {
        return [id, D.skName(c, id) + ' ' + D.skTxt(c, id)];
      }), ''), true);
    } else if (kind === 'twoskill') {
      var below = D.allSkillIds(c).filter(function (id) { return D.sv(c, id) > 0 && D.sv(c, id) < c.at[D.skAttr(c, id)]; });
      body = below.length >= 2
        ? '<div class="fg">' + D.fld('Первый навык', D.sel('ad-s1', below.map(function (id) { return [id, D.skName(c, id)]; }), below[0])) +
          D.fld('Второй навык', D.sel('ad-s2', below.map(function (id) { return [id, D.skName(c, id)]; }), below[1])) + '</div>'
        : '<p>Нужно минимум два изученных навыка ниже своего атрибута. Сейчас таких ' + below.length + '.</p>';
    } else if (kind === 'attr') {
      body = D.fld('Атрибут', D.sel('ad-a', D.AT.map(function (a) {
        return [a.id, a.n + ' ' + D.traitTxt(c.at[a.id], c.atB[a.id])];
      }), ''), true);
    } else {
      var pl = D.POWERS().filter(function (p) {
        return (p.r || 0) <= D.rankOf(c.xp) && !c.pw.some(function (x) { return x.id === p.id; });
      });
      body = pl.length ? D.fld('Сила', D.sel('ad-p', pl.map(function (p) { return [p.id, p.n + ' (' + p.pp + ' ОС)']; }), ''), true)
        : '<p>Все доступные по рангу силы уже изучены.</p>';
    }
    D.modal(D.mh('Повышение: применить', body,
      '<button class="btn bh" data-a="mclose">Отмена</button>' +
      '<button class="btn bg" data-a="advapply" data-id="' + kind + '">' + ic('check') + ' Применить и запечь</button>'));
  };
  D.quillModal = function (c) {
    var body = '<p>Правка по решению ведущего без очковых ограничений. Отметка «Перо рассказчика» попадёт в досье и на лист.</p><div class="fg">' +
      D.AT.map(function (a) {
        return D.fld(a.n, D.sel('q-at-' + a.id, [[4, 'd4'], [6, 'd6'], [8, 'd8'], [10, 'd10'], [12, 'd12'], [13, 'd12+1'], [14, 'd12+2']], c.at[a.id])) +
          D.fld(a.n + ' · прибавка', D.inp('q-b-' + a.id, c.atB[a.id] || 0, 'number'));
      }).join('') +
      D.fld('Казна, $', D.inp('q-money', c.money, 'number')) +
      D.fld('Опыт', D.inp('q-xp', c.xp, 'number')) +
      D.fld('Монеты вдохновения', D.inp('q-ben', c.res.ben, 'number')) +
      D.fld('Пункты силы', D.inp('q-pp', c.res.pp, 'number')) +
      D.fld('Черта по решению ведущего', D.sel('q-edge', [['', '— не добавлять —']].concat(D.EDGES().map(function (e) { return [e.id, e.n]; })), ''), true) +
      D.fld('Навык для повышения', D.sel('q-skill', [['', '— не менять —']].concat(D.allSkillIds(c).map(function (id) {
        return [id, D.skName(c, id) + ' ' + D.skTxt(c, id)];
      })), '')) +
      D.fld('Прибавка к выбранному навыку', D.inp('q-skb', 0, 'number')) +
      '<div class="fld full"><label>Создать свой навык</label><div class="fr" style="margin:0">' +
      D.inp('q-csk-n', '') + D.sel('q-csk-a', D.AT.map(function (a) { return [a.id, a.n]; }), 'smarts') +
      D.sel('q-csk-v', [[4, 'd4'], [6, 'd6'], [8, 'd8'], [10, 'd10'], [12, 'd12']], 4) + '</div></div>' +
      D.fld('Запись в досье', D.inp('q-note', 'усиление по решению ведущего'), true) + '</div>';
    D.modal(D.mh('Перо рассказчика', body,
      '<button class="btn bh" data-a="mclose">Отмена</button>' +
      '<button class="btn bg" data-a="quillok">' + ic('spark') + ' Применить</button>'));
  };

  /* ---------- создание своих записей ---------- */
  D.gearFields = function (cat, o) {
    var f = D.fld('Цена, $', D.inp('f-p', o.p || 0, 'number')) + D.fld('Вес, кг', D.inp('f-w', o.w || 0, 'number'));
    var sz = D.fld('Размер носки', D.sel('f-sz', [['xs', 'мелкое'], ['s', 'малое'], ['m', 'среднее'], ['l', 'крупное']], o.sz || 'm'));
    if (cat === 'melee') {
      return f + sz + D.fld('Урон', D.inp('f-dmg', o.dmg || 'Сила+d4')) +
        D.fld('Мин. Сила', D.sel('f-ms', [[0, '—'], [4, 'd4'], [6, 'd6'], [8, 'd8'], [10, 'd10'], [12, 'd12']], o.ms || 0)) +
        D.fld('Защита ±', D.inp('f-par', o.par || 0, 'number')) +
        D.fld('Досягаемость', D.inp('f-reach', o.reach || 0, 'number')) +
        D.fld('ББ', D.inp('f-ap', o.ap || 0, 'number')) +
        '<div class="fld full"><label class="tg"><input type="checkbox" id="f-two"' + (o.two ? ' checked' : '') + '> двуручное</label></div>' +
        D.fld('Примечание', D.inp('f-note', o.note || ''), true);
    }
    if (cat === 'ranged') {
      return f + sz + D.fld('Урон', D.inp('f-dmg', o.dmg || '2d6')) +
        D.fld('Дистанция', D.inp('f-rg', o.rg || '12/24/48')) +
        D.fld('Скорострельность', D.inp('f-rof', o.rof || 1, 'number')) +
        D.fld('Обойма', D.inp('f-sh', o.sh || 0, 'number')) +
        D.fld('ББ', D.inp('f-ap', o.ap || 0, 'number')) +
        D.fld('Мин. Сила', D.sel('f-ms', [[0, '—'], [4, 'd4'], [6, 'd6'], [8, 'd8']], o.ms || 0)) +
        D.fld('Боезапас, id', D.inp('f-ammo', o.ammo || '')) +
        D.fld('Перезарядка', D.inp('f-reload', o.reload || 0, 'number')) +
        '<div class="fld full" style="display:flex;gap:12px;flex-wrap:wrap">' +
        '<label class="tg"><input type="checkbox" id="f-two"' + (o.two ? ' checked' : '') + '> двуручное</label>' +
        '<label class="tg"><input type="checkbox" id="f-auto"' + (o.auto ? ' checked' : '') + '> Авто</label>' +
        '<label class="tg"><input type="checkbox" id="f-semi"' + (o.semi ? ' checked' : '') + '> полуавтомат</label>' +
        '<label class="tg"><input type="checkbox" id="f-burst3"' + (o.burst3 ? ' checked' : '') + '> 3В</label>' +
        '<label class="tg"><input type="checkbox" id="f-shotgun"' + (o.shotgun ? ' checked' : '') + '> дробовик</label>' +
        '<label class="tg"><input type="checkbox" id="f-heavy"' + (o.heavy ? ' checked' : '') + '> тяжёлое</label></div>' +
        D.fld('Примечание', D.inp('f-note', o.note || ''), true);
    }
    if (cat === 'ammo') {
      return f + D.fld('Запас использований', D.inp('f-uses', o.uses || 1, 'number')) +
        D.fld('Урон', D.inp('f-dmg', o.dmg || '')) + D.fld('Шаблон', D.inp('f-tpl', o.tpl || '')) +
        D.fld('Примечание', D.inp('f-note', o.note || ''), true);
    }
    if (cat === 'armor') {
      return f + D.fld('Броня', D.inp('f-ar', o.ar || 1, 'number')) +
        D.fld('Броня против пуль', D.inp('f-arbullet', o.arBullet || 0, 'number')) +
        D.fld('Отменяет ББ', D.inp('f-apcancel', o.apCancel || 0, 'number')) +
        D.fld('Примечание', D.inp('f-note', o.note || ''), true);
    }
    if (cat === 'shield') {
      return f + D.fld('Защита +', D.inp('f-par', o.par || 1, 'number')) +
        D.fld('Броня издалека', D.inp('f-covarmor', o.covArmor || 0, 'number')) +
        D.fld('Примечание', D.inp('f-note', o.note || ''), true);
    }
    if (cat === 'rig') {
      return f + D.fld('Предел пояса', D.inp('f-beltmax', o.beltMax || 0, 'number')) +
        D.fld('Предел спины', D.inp('f-backmax', o.backMax || 0, 'number')) +
        D.fld('+ к нагрузке, кг', D.inp('f-loadplus', o.loadPlus || 0, 'number')) +
        D.fld('Примечание', D.inp('f-note', o.note || ''), true);
    }
    if (cat === 'carrier') {
      return f + D.fld('Вмещает средних', D.inp('f-capm', o.capM || 0, 'number')) +
        D.fld('Вмещает крупных', D.inp('f-capl', o.capL || 0, 'number')) +
        D.fld('+ к нагрузке, кг', D.inp('f-loadplus', o.loadPlus || 0, 'number')) +
        D.fld('Примечание', D.inp('f-note', o.note || ''), true);
    }
    return f + sz +
      D.fld('Урон', D.inp('f-dmg', o.dmg || '')) + D.fld('Дистанция', D.inp('f-rg', o.rg || '')) +
      D.fld('Броня', D.inp('f-ar', o.ar || 0, 'number')) + D.fld('Защита +', D.inp('f-par', o.par || 0, 'number')) +
      '<div class="fld full"><label class="tg"><input type="checkbox" id="f-cons"' + (o.cons ? ' checked' : '') +
      '> Расходник с функциональным эффектом</label></div>' +
      D.fld('Запас использований', D.inp('f-uses', o.uses || 1, 'number')) +
      D.fld('Эффект', D.sel('f-eff', [['', '— просто расходуется —'], ['heal', 'Исцеление ран'],
        ['fatigue', 'Снятие усталости'], ['shock', 'Снятие шока'], ['pp', 'Восстановление ОС'],
        ['power', 'Применить силу из списка'], ['text', 'Свой текст']], o.eff || '')) +
      D.fld('Величина эффекта', D.inp('f-effv', o.effv || 1, 'number')) +
      D.fld('Сила для эффекта', D.sel('f-effpw', [['', '— не нужна —']].concat(D.POWERS().map(function (p) { return [p.id, p.n]; })), o.effpw || ''), true) +
      D.fld('Примечание', D.inp('f-note', o.note || ''), true);
  };
  D.customForm = function (kind, id, addInv) {
    var src = kind === 'edges' ? D.S.custom.edges : kind === 'hinds' ? D.S.custom.hinds :
      kind === 'powers' ? D.S.custom.powers : kind === 'monsters' ? D.S.custom.monsters : D.S.custom.gear;
    var found = D.find(src, id), o = found ? cp(found) : (D.ui.draft || {});
    D.ui.gearAdd = !!addInv;
    var body = '', title;
    if (kind === 'edges') {
      title = 'черта';
      var q = o.q || {}, fx = o.fx || {}, at2 = q.at || {}, sk2 = q.sk || {}, sb = fx.sb || {};
      var skK = Object.keys(sk2), sbK = Object.keys(sb);
      body = '<div class="fg">' + D.fld('Название *', D.inp('f-n', o.n || ''), true) +
        D.fld('Категория', D.inp('f-c', o.c || 'Свои')) +
        D.fld('Ранг', D.sel('f-r', D.RK.map(function (r, i) { return [i, r]; }), o.r || 0)) +
        D.fld('Краткое описание *', D.inp('f-d', o.d || ''), true) +
        '<div class="fld full"><label>Полное описание с примерами</label><textarea id="f-full">' + esc(o.full || '') + '</textarea></div>' +
        '<div class="fld full"><label>Требования: атрибуты</label><div class="fg" style="grid-template-columns:repeat(5,1fr);gap:6px">' +
        D.AT.map(function (a) {
          return '<div><small style="color:var(--fa);font-size:10px">' + a.n.slice(0, 4) + '</small>' +
            D.sel('f-at-' + a.id, [[0, '—'], [4, 'd4'], [6, 'd6'], [8, 'd8'], [10, 'd10'], [12, 'd12']], at2[a.id] || 0) + '</div>';
        }).join('') + '</div></div>' +
        D.fld('Навык-требование', D.sel('f-sk1', [['', '—']].concat(D.SS.map(function (s) { return [s.id, s.n]; })), skK[0] || '')) +
        D.fld('Кость навыка', D.sel('f-sk1v', [[0, '—'], [4, 'd4'], [6, 'd6'], [8, 'd8'], [10, 'd10']], skK[0] ? sk2[skK[0]] : 0)) +
        D.fld('Черта-требование', D.sel('f-ed1', [['', '—']].concat(D.EDGES().map(function (e) { return [e.id, e.n]; })), (q.ed || [])[0] || '')) +
        D.fld('Нужен мистический дар', D.sel('f-arc', [[0, 'нет'], [1, 'да']], q.arc ? 1 : 0)) +
        '<div class="fld full"><label>Эффекты в расчётах</label><div class="fg" style="grid-template-columns:repeat(4,1fr);gap:6px">' +
        [['cha', 'Харизма'], ['pace', 'Шаг'], ['parry', 'Защита'], ['tough', 'Стойкость'], ['size', 'Размер'],
         ['ben', 'Монеты'], ['pp', 'ОС'], ['powers', 'Силы'], ['loadUp', 'Нагр+ступ'], ['runUp', 'Бег+ступ'],
         ['woundIgnore', 'Игнор ран'], ['funds', 'Множ средств']].map(function (x) {
          return '<div><small style="color:var(--fa);font-size:10px">' + x[1] + '</small>' +
            D.inp('f-fx-' + x[0], fx[x[0]] || 0, 'number') + '</div>';
        }).join('') + '</div></div>' +
        D.fld('Бонус навыку', D.sel('f-sb1', [['', '—']].concat(D.SS.map(function (s) { return [s.id, s.n]; })), sbK[0] || '')) +
        D.fld('Величина бонуса', D.inp('f-sb1v', sbK[0] ? sb[sbK[0]] : 0, 'number')) +
        D.fld('Мистический дар', D.sel('f-ab', [['', 'нет']].concat(Object.keys(D.AB).map(function (k) { return [k, D.AB[k].n]; })), o.ab || '')) +
        '<div class="fld full"><label class="tg"><input type="checkbox" id="f-multi"' + (o.multi ? ' checked' : '') +
        '> можно брать несколько раз</label></div></div>';
    } else if (kind === 'hinds') {
      title = 'изъян';
      var f2 = o.fx || {};
      body = '<div class="fg">' + D.fld('Название *', D.inp('f-n', o.n || ''), true) +
        (o.narr
          ? D.fld('Тяжесть', '<div class="sub" style="font-size:12px">сюжетный изъян · 0 очков · лимит не занимает — тяжесть не меняется</div>')
          : D.fld('Тяжесть', D.sel('f-s', [['minor', 'Малый'], ['major', 'Большой'], ['both', 'На выбор']], o.s || 'minor'))) +
        D.fld('Краткое описание *', D.inp('f-d', o.d || ''), true) +
        '<div class="fld full"><label>Полное описание с примерами</label><textarea id="f-full">' + esc(o.full || '') + '</textarea></div>' +
        '<div class="fld full"><label>Эффекты в расчётах</label><div class="fg" style="grid-template-columns:repeat(4,1fr);gap:6px">' +
        [['cha', 'Харизма'], ['pace', 'Шаг'], ['tough', 'Стойкость'], ['size', 'Размер'], ['ben', 'Монеты'],
         ['attrPts', 'Очки атр'], ['skillPts', 'Очки нав'], ['funds', 'Множ средств']].map(function (x) {
          return '<div><small style="color:var(--fa);font-size:10px">' + x[1] + '</small>' +
            D.inp('f-fx-' + x[0], f2[x[0]] || 0, 'number') + '</div>';
        }).join('') + '</div></div></div>';
    } else if (kind === 'powers') {
      title = 'сила';
      body = '<div class="fg">' + D.fld('Название *', D.inp('f-n', o.n || ''), true) +
        D.fld('Ранг', D.sel('f-r', D.RK.map(function (r, i) { return [i, r]; }), o.r || 0)) +
        D.fld('Пункты силы, текст', D.inp('f-pp', o.pp || '1')) +
        D.fld('Базовая цена, число', D.inp('f-ppn', o.ppN || 1, 'number')) +
        D.fld('Дистанция', D.inp('f-rg', o.rg || 'Смекалка')) +
        D.fld('Длительность', D.inp('f-du', o.du || '3 (1/раунд)')) +
        D.fld('Назначение', D.sel('f-cat', [['attack', 'Атакующая'], ['support', 'Поддержка'],
          ['control', 'Контроль'], ['utility', 'Польза'], ['summon', 'Призыв']], o.cat || 'utility')) +
        D.fld('Типичные аспекты', D.inp('f-asp', o.asp || ''), true) +
        D.fld('Краткое описание *', D.inp('f-d', o.d || ''), true) +
        '<div class="fld full"><label>Полное описание с художественными вставками</label><textarea id="f-full">' + esc(o.full || '') + '</textarea></div>' +
        D.fld('Дополнительные эффекты', D.inp('f-mod', o.mod || ''), true) +
        D.fld('Художественный пример', D.inp('f-lore', o.lore || ''), true) + '</div>';
    } else if (kind === 'monsters') {
      title = 'монстр';
      body = '<div class="fg">' + D.fld('Имя *', D.inp('f-n', o.n || ''), true) +
        D.fld('Тип', D.sel('f-t', D.MTYPES.map(function (t) { return [t.id, t.n]; }), D.mtype(o.t) ? o.t : 'beast')) +
        D.fld('Свой тип свободным текстом', D.inp('f-tfree', D.mtype(o.t) ? '' : (o.t || ''))) +
        D.AT.map(function (a) {
          return D.fld(a.n, D.sel('f-' + a.id, [[4, 'd4'], [6, 'd6'], [8, 'd8'], [10, 'd10'], [12, 'd12'], [13, 'd12+1'], [14, 'd12+2']], D.mAtv(o, a.id)));
        }).join('') +
        D.fld('Защита', D.inp('f-par', o.par || 5, 'number')) +
        D.fld('Стойкость', D.inp('f-tgh', o.tgh || 5, 'number')) +
        D.fld('Броня', D.inp('f-arm', o.arm || 0, 'number')) +
        D.fld('Шаг', D.inp('f-pace', o.pace || 6, 'number')) +
        D.fld('Размер', D.inp('f-size', o.size || 0, 'number')) +
        D.fld('Значок', D.sel('f-ico', D.EMB.map(function (e) { return [e, e]; }), o.ico || '👾')) +
        D.fld('Навыки: Название:кость через запятую', D.inp('f-sk', Object.keys(o.sk || {}).map(function (k) {
          return (D.SK[k] ? D.SK[k].n : k) + ':' + o.sk[k];
        }).join(', ')), true) +
        D.fld('Атаки: название|навык|урон через точку с запятой', D.inp('f-atk', (o.atk || []).map(function (a) {
          return a.n + '|' + a.sk + '|' + a.dmg;
        }).join('; ')), true) +
        '<div class="fld full"><label>Особенности</label><textarea id="f-sp">' + esc(o.sp || '') + '</textarea></div>' +
        '<div class="fld full"><label class="tg"><input type="checkbox" id="f-wild"' + (o.wild ? ' checked' : '') +
        '> дикая карта</label></div></div>';
    } else {
      title = 'вещь';
      var cat = o.c || 'misc';
      body = '<div class="fg">' + D.fld('Название *', D.inp('f-n', o.n || ''), true) +
        D.fld('Категория — набор полей меняется', '<select id="f-c" data-c="gearcat">' +
          [['melee', 'Ближний бой'], ['ranged', 'Дальнее оружие'], ['ammo', 'Боезапас'], ['armor', 'Доспехи'],
           ['shield', 'Щиты'], ['rig', 'Разгрузки и пояса'], ['carrier', 'Переноски грузов'], ['misc', 'Прочее и расходники']]
            .map(function (x) { return '<option value="' + x[0] + '"' + (cat === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') +
          '</select>', true) +
        D.fld('Эпоха', D.sel('f-era', [['ancient', 'Доиндустриальная'], ['firearms', 'Пороховая'],
          ['modern', 'Модерн'], ['sci', 'Научная']], o.era || 'ancient')) +
        D.gearFields(cat, o) + '</div>';
    }
    D.modal(D.mh((found ? 'Правка' : 'Новая запись') + ' · ' + title, body,
      '<button class="btn bh" data-a="mclose">Отмена</button>' +
      '<button class="btn bg" data-a="savecust" data-kind="' + kind + '" data-id="' + (id || '') + '">' +
      ic('check') + (addInv ? ' Создать и в инвентарь' : ' Сохранить') + '</button>'));
  };
  D.saveCustom = function (kind, id) {
    var name = D.val('f-n').trim();
    if (!name) { D.SND.play('err'); D.toast('Впишите название', 'err'); return; }
    var src = kind === 'edges' ? D.S.custom.edges : kind === 'hinds' ? D.S.custom.hinds :
      kind === 'powers' ? D.S.custom.powers : kind === 'monsters' ? D.S.custom.monsters : D.S.custom.gear;
    var o = D.find(src, id);
    if (!o) { o = { id: 'u_' + D.uid() }; src.push(o); }
    o.n = name; o.custom = true;
    if (kind === 'edges') {
      o.c = D.val('f-c') || 'Свои'; o.r = +D.val('f-r') || 0;
      o.d = D.val('f-d'); o.full = D.val('f-full'); o.multi = D.chk('f-multi');
      var q = {}, at3 = {}, sk3 = {};
      D.AT.forEach(function (a) { var v = +D.val('f-at-' + a.id) || 0; if (v) at3[a.id] = v; });
      var s1 = D.val('f-sk1'), s1v = +D.val('f-sk1v') || 0;
      if (s1 && s1v) sk3[s1] = s1v;
      var e1 = D.val('f-ed1');
      if (e1) q.ed = [e1];
      if (Object.keys(at3).length) q.at = at3;
      if (Object.keys(sk3).length) q.sk = sk3;
      if (D.val('f-arc') === '1') q.arc = 1;
      o.q = q;
      var fx = {};
      ['cha', 'pace', 'parry', 'tough', 'size', 'ben', 'pp', 'powers', 'loadUp', 'runUp', 'woundIgnore', 'funds']
        .forEach(function (k) { var v = D.numv('f-fx-' + k); if (v) fx[k] = v; });
      var b1 = D.val('f-sb1'), b1v = D.numv('f-sb1v');
      if (b1 && b1v) { fx.sb = {}; fx.sb[b1] = b1v; }
      o.fx = fx;
      var ab = D.val('f-ab');
      if (ab) o.ab = ab; else delete o.ab;
    } else if (kind === 'hinds') {
      if (!o.narr) o.s = D.val('f-s') || o.s || 'minor';
      o.d = D.val('f-d'); o.full = D.val('f-full');
      var f2 = {};
      ['cha', 'pace', 'tough', 'size', 'ben', 'attrPts', 'skillPts', 'funds']
        .forEach(function (k) { var v = D.numv('f-fx-' + k); if (v) f2[k] = v; });
      o.fx = f2;
    } else if (kind === 'powers') {
      o.r = +D.val('f-r') || 0; o.pp = D.val('f-pp') || '1';
      o.ppN = Math.max(1, D.numv('f-ppn')); o.rg = D.val('f-rg'); o.du = D.val('f-du');
      o.cat = D.val('f-cat'); o.asp = D.val('f-asp'); o.d = D.val('f-d');
      o.full = D.val('f-full'); o.mod = D.val('f-mod'); o.lore = D.val('f-lore');
    } else if (kind === 'monsters') {
      var tFree = (D.val('f-tfree') || '').trim(), tHit = null;
      if (tFree) D.MTYPES.forEach(function (x) { if (x.id === tFree.toLowerCase() || x.n.toLowerCase() === tFree.toLowerCase()) tHit = x; });
      o.t = tFree ? (tHit ? tHit.id : tFree) : (D.val('f-t') || 'beast');
      o.ico = D.val('f-ico') || '👾';
      o.at = {};
      D.AT.forEach(function (a) { o.at[D.SHM[a.id]] = parseInt(D.val('f-' + a.id), 10) || 4; });
      o.par = D.numv('f-par') || 5; o.tgh = D.numv('f-tgh') || 5;
      o.arm = D.numv('f-arm'); o.pace = D.numv('f-pace') || 6; o.size = D.numv('f-size');
      o.sk = {};
      D.val('f-sk').split(',').map(function (s) { return s.trim(); }).filter(Boolean).forEach(function (s) {
        var p = s.split(':'), nm = p[0].trim(), found = null;
        D.SS.forEach(function (x) { if (x.n.toLowerCase() === nm.toLowerCase()) found = x; });
        o.sk[found ? found.id : nm] = parseInt(p[1], 10) || 4;
      });
      o.atk = D.val('f-atk').split(';').map(function (s) { return s.trim(); }).filter(Boolean).map(function (s) {
        var p = s.split('|');
        return { n: (p[0] || 'Атака').trim(), sk: (p[1] || 'fighting').trim(), dmg: (p[2] || 'Сила+d4').trim() };
      });
      if (!o.atk.length) o.atk = [{ n: 'Атака', sk: 'fighting', dmg: 'Сила+d4' }];
      o.sp = D.val('f-sp'); o.wild = D.chk('f-wild');
      var mt = D.mtype(o.t);
      o.tr = mt ? mt.tr.slice() : [];
    } else {
      o.c = D.val('f-c'); o.era = D.val('f-era');
      o.p = Math.max(0, D.numv('f-p')); o.w = Math.max(0, D.numv('f-w')); o.sz = D.val('f-sz') || 'm';
      ['dmg', 'rg', 'ammo', 'tpl', 'note'].forEach(function (k) {
        var v = D.val('f-' + k);
        if (v) o[k] = v; else delete o[k];
      });
      ['rof', 'sh', 'ap', 'ms', 'par', 'reach', 'ar', 'arbullet', 'apcancel', 'covarmor', 'uses',
       'capm', 'capl', 'beltmax', 'backmax', 'loadplus', 'reload'].forEach(function (k) {
        var v = D.numv('f-' + k);
        var map = { arbullet: 'arBullet', apcancel: 'apCancel', covarmor: 'covArmor', capm: 'capM', capl: 'capL', beltmax: 'beltMax', backmax: 'backMax', loadplus: 'loadPlus' };
        var key = map[k] || k;
        if (v) o[key] = v; else delete o[key];
      });
      ['two', 'auto', 'semi', 'burst3', 'shotgun', 'heavy'].forEach(function (k) {
        if (D.chk('f-' + k)) o[k] = 1; else delete o[k];
      });
      o.eff = D.val('f-eff'); o.effv = D.numv('f-effv') || 1; o.effpw = D.val('f-effpw');
      if (!o.eff) { delete o.eff; delete o.effpw; }
      if (D.chk('f-cons') || o.eff || o.c === 'ammo') { o.cons = 1; if (!o.uses) o.uses = 1; }
      else delete o.cons;
      o.n = name;
    }
    var addInv = D.ui.gearAdd;
    D.ui.gearAdd = false; D.ui.draft = null;
    if (addInv && kind === 'gear') {
      var c = D.cur();
      if (c) { D.oGe(c, o.id, 1, '', true); D.touch(c); }
    }
    D.save(); D.mc(); D.render(true); D.SND.play('ok');
    D.toast('Сохранено: ' + name + (addInv ? ' · добавлено в инвентарь' : ''), 'ok');
  };
  D.delCustom = function (kind, id) {
    var src = kind === 'edges' ? D.S.custom.edges : kind === 'hinds' ? D.S.custom.hinds :
      kind === 'powers' ? D.S.custom.powers : kind === 'monsters' ? D.S.custom.monsters : D.S.custom.gear;
    D.conf('Удалить свою запись?', 'Она исчезнет из каталога и у всех персонажей, кто её взял.', 'Удалить', function () {
      D.push('удаление записи каталога');
      src.splice(src.indexOf(D.find(src, id)), 1);
      D.S.chars.forEach(function (c) {
        c.ed = c.ed.filter(function (e) { return e.id !== id; });
        c.hi = c.hi.filter(function (h) { return h.id !== id; });
        c.pw = c.pw.filter(function (p) { return p.id !== id; });
        c.ge = c.ge.filter(function (g) { return g.id !== id; });
      });
      D.S.gm.combat = D.S.gm.combat.filter(function (x) { return x.mid !== id; });
      D.save(); D.render(true);
      D.toast('Запись удалена', 'i', 'Отменить');
    });
  };

  /* ---------- действия ---------- */
  A.lock = function () {
    var c = D.cur();
    if (!c || c.locked || c.quillMode) return;
    var d = D.dv(c);
    if (!d.ready) { D.SND.play('err'); return; }
    D.push('запекание героя');
    c.locked = true; c.money = Math.max(0, d.fl);
    D.touch(c); D.SND.play('ok'); D.ui.tab = 'main'; D.render(true);
    D.toast('Герой в игре: остаток средств ушёл в казну', 'ok');
  };
  A.resetbuild = function () {
    var c = D.cur();
    if (!c || c.locked || c.quillMode) return;
    D.conf('Сбросить создание?', 'Атрибуты вернутся к расовым стартам, навыки, черты, изъяны, силы, снаряжение и увечья будут очищены. Очки вернутся в бюджет.', 'Сбросить', function () {
      D.resetBuild(c); D.touch(c); D.SND.play('down'); D.render(true);
      D.toast('Создание сброшено', 'i', 'Отменить');
    });
  };
  A.xpq = function (id, el) {
    var c = D.cur();
    D.progressAdjust(c,'xp',+el.dataset.n);
    D.touch(c); D.SND.play('coin'); D.patchSum();
  };
  A.moneyapply = function () {
    var c = D.cur(), inp = document.querySelector('[data-i="moneyin"]');
    if (!inp) return;
    var v = parseInt(inp.value, 10);
    if (isNaN(v) || !v) { D.SND.play('err'); return; }
    D.progressAdjust(c,'money',v);
    inp.value = '';
    D.touch(c); D.SND.play('coin'); D.patchSum();
    D.toast((v > 0 ? 'Внесено ' : 'Списано ') + D.mn(Math.abs(v)), 'ok');
  };
  A.cham = function (id, el) { var c = D.cur(); c.chaMod = (c.chaMod || 0) + (+el.dataset.n); D.touch(c); D.SND.play('tick'); D.patchSum(); };
  A.ben = function (id, el) {
    var c = D.cur(), n = +el.dataset.n;
    c.res.ben = c.res.ben === n ? n - 1 : n;
    D.touch(c); D.SND.play('coin'); D.patchSum();
  };
  A.benq = function (id, el) { var c = D.cur(); c.res.ben = Math.max(0, c.res.ben + (+el.dataset.n)); D.touch(c); D.SND.play('coin'); D.patchSum(); };
  /* R16a-ii-p: тап по .sech сворачивает раздел плашки; состояние — в localStorage.
     Без полного render(): только класс на .sec, чтобы не терять позицию скролла. */
  A.secfold = function (id, el) {
    var c = D.cur(), k = (el && el.dataset) ? el.dataset.s : '';
    if (!c || !k) return;
    var st = secRead(c);
    st[k] = st[k] ? 0 : 1;
    try { localStorage.setItem(secKey(c.id), JSON.stringify(st)); } catch (e) {}
    var box = el.closest ? el.closest('.sec') : null;
    if (box) box.classList.toggle('collapsed', !!st[k]);
    el.setAttribute('aria-expanded', st[k] ? 'false' : 'true');
    D.SND.play('tab');
  };
  A.wo = function (id, el) {
    var c = D.cur(), n = +el.dataset.n, injN = c.injuries.length;
    var nextWo=c.res.wo===n?n-1:n;
    if(D.woundSet257)D.woundSet257(c,'res',nextWo,D.woundClock257(c));else c.res.wo=nextWo;
    D.dyingCheck(c);
    D.injHealCheck(c);
    D.touch(c); D.SND.play('thud'); D.patchSum();
    if (c.injuries.length !== injN) D.render(true);
  };
  A.fa = function (id, el) {
    var c = D.cur(), n = +el.dataset.n, injN = c.injuries.length;
    c.res.fa = c.res.fa === n ? n - 1 : n;
    D.dyingCheck(c);
    D.injHealCheck(c);
    D.touch(c); D.SND.play('down'); D.patchSum();
    if (c.injuries.length !== injN) D.render(true);
  };
  A.dying = function () {
    var c = D.cur();
    if (c.res.wo > 3 || c.res.fa > 2) {
      c.res.wo = 0; c.res.fa = 0;
      c.states = c.states.filter(function (s) { return s !== 'dying'; });
      D.injHealCheck(c);
    } else {
      if(D.woundSet257)D.woundSet257(c,'res',4,D.woundClock257(c));else c.res.wo=4;
      D.dyingCheck(c);
    }
    D.touch(c); D.SND.play('thud'); D.patchSum();
  };
  A.sttoggle = function (id) {
    var c = D.cur(), i = c.states.indexOf(id);
    if (i >= 0) c.states.splice(i, 1); else c.states.push(id);
    if (id === 'shaken') c.res.sh = i < 0;
    D.touch(c); D.SND.play('tick'); D.patchSum();
  };
  A.at = function (id, el) {
    var c = D.cur(), dir = +el.dataset.dir;
    D.ui.pop = 'a' + id;
    if (D.oAt(c, id, dir)) { D.touch(c); D.SND.play(dir > 0 ? 'tick' : 'down'); D.render(true); }
    else { D.ui.pop = null; D.SND.play('err'); }
  };
  A.sk = function (id, el) {
    var c = D.cur(), dir = +el.dataset.dir;
    D.ui.pop = 's' + id;
    if (D.oSk(c, id, dir)) { D.touch(c); D.SND.play(dir > 0 ? 'tick' : 'down'); D.render(true); }
    else { D.ui.pop = null; D.SND.play('err'); }
  };
  A.ks = function (id, el) {
    var c = D.cur(), dir = +el.dataset.dir;
    D.ui.pop = 'k' + id;
    if (D.oKs(c, id, dir)) { D.touch(c); D.SND.play(dir > 0 ? 'tick' : 'down'); D.render(true); }
    else { D.ui.pop = null; D.SND.play('err'); }
  };
  A.bonus = function (id, el) {
    var c = D.cur(), k = el.dataset.k, delta = +el.dataset.n;
    if (k === 'at') c.atB[id] = cl((c.atB[id] || 0) + delta, -4, 6);
    else if (k === 'sk') c.skB[id] = cl((c.skB[id] || 0) + delta, -4, 6);
    else { var kk = D.find(c.ks, id); if (kk) kk.b = cl((kk.b || 0) + delta, -4, 6); }
    D.touch(c); D.SND.play('tick'); D.render(true);
  };
  A.skgrp = function (id) { D.ui.openA[id] = !D.ui.openA[id]; D.SND.play('tab'); D.render(true); };
  A.cskadd = function (id) {
    D.modal(D.mh('Свой навык', D.fld('Название навыка', D.inp('cs-n', ''), true) +
      '<p>Атрибут: <b style="color:var(--g2)">' + D.AN[id] + '</b>. Навык начнётся с нуля и развивается как обычный.</p>',
      '<button class="btn bh" data-a="mclose">Отмена</button>' +
      '<button class="btn bg" data-a="cskok" data-id="' + id + '">' + ic('plus') + ' Добавить</button>'));
  };
  A.cskok = function (id) {
    var c = D.cur(), nm = D.val('cs-n').trim();
    if (!nm) { D.SND.play('err'); return; }
    c.csk.push({ id: 'u_' + D.uid(), n: nm, a: id, v: 0, b: 0 });
    D.ui.openA[id] = true;
    D.mc(); D.touch(c); D.render(true); D.SND.play('ok');
  };
  A.cskdel = function (id) { var c = D.cur(); c.csk = c.csk.filter(function (x) { return x.id !== id; }); D.touch(c); D.render(true); };
  A.ksquick = function () {
    D.modal(D.mh('Своё знание',
      D.fld('Предмет знания', D.inp('ks-n', ''), true) +
      D.fld('Стартовая кость', D.sel('ks-v', [[0, 'не изучено'], [4, 'd4'], [6, 'd6'], [8, 'd8']], 4)) +
      '<p>Знания — отдельный навык Смекалки для каждого предмета: Оккультизм, Механика, Военное дело, Местные обычаи.</p>',
      '<button class="btn bh" data-a="mclose">Отмена</button>' +
      '<button class="btn bg" data-a="ksok">' + ic('plus') + ' Добавить</button>'));
  };
  A.ksok = function () {
    var c = D.cur(), nm = D.val('ks-n').trim();
    if (!nm) { D.SND.play('err'); return; }
    c.ks.push({ id: D.uid(), name: nm, v: +D.val('ks-v') || 0, b: 0 });
    D.mc(); D.touch(c); D.render(true); D.SND.play('ok');
  };
  A.ksdel = function (id) { var c = D.cur(); c.ks = c.ks.filter(function (x) { return x.id !== id; }); D.touch(c); D.render(true); };
  A.resetat = function () {
    var c = D.cur();
    D.conf('Сбросить атрибуты?', 'Все атрибуты вернутся к расовым стартам, очки вернутся в бюджет.', 'Сбросить', function () {
      D.push('сброс атрибутов');
      var st = D.start(c.race);
      D.AT.forEach(function (x) { c.at[x.id] = st[x.id]; });
      D.touch(c); D.render(true);
    });
  };
  A.sp = function (id, el) {
    var c = D.cur();
    if (D.oSp(c, el.dataset.k, +el.dataset.dir)) { D.touch(c); D.SND.play('tick'); D.render(true); }
    else D.SND.play('err');
  };
  A.hiadd = function (id) {
    var c = D.cur(), r = D.oHi(c, id);
    if (r.ok) { D.touch(c); D.SND.play('ok'); D.render(true); }
    else { D.SND.play('err'); D.toast(r.why, 'err'); }
  };
  A.hidel = function (id) { var c = D.cur(); c.hi = c.hi.filter(function (h) { return h.id !== id; }); D.touch(c); D.render(true); };
  A.hicat = function (id, el) { D.ui.hs = el.dataset.v; D.render(true); };
  A.honly = function () { D.ui.hOnly = !D.ui.hOnly; D.render(true); };
  A.hcust = function () { D.ui.hCust = !D.ui.hCust; D.render(true); };
  A.hiinfo = function (id) { D.hiInfoModal(id); };
  A.edadd = function (id) {
    var c = D.cur(), r = D.oEd(c, id);
    if (r.ok) { D.touch(c); D.SND.play('ok'); D.render(true); }
    else { D.SND.play('err'); D.toast(r.why, 'err'); }
  };
  A.edcnt = function (id, el) {
    var c = D.cur();
    if (+el.dataset.dir > 0) {
      var r = D.oEd(c, id);
      if (r.ok) { D.touch(c); D.render(true); } else D.toast(r.why, 'err');
    } else { D.oEdDel(c, id); D.touch(c); D.render(true); }
  };
  A.eddel = function (id) { var c = D.cur(); D.oEdDel(c, id); D.touch(c); D.SND.play('down'); D.render(true); };
  A.edcat = function (id, el) { D.ui.ec = el.dataset.v; D.render(true); };
  A.eonly = function () { D.ui.eOnly = !D.ui.eOnly; D.render(true); };
  A.ecust = function () { D.ui.eCust = !D.ui.eCust; D.render(true); };
  A.edinfo = function (id) { D.edInfoModal(id); };
  A.pw = function (id) {
    var c = D.cur(), adding = !c.pw.some(function (p) { return p.id === id; });
    if (D.oPw(c, id)) { D.touch(c); D.SND.play(adding ? 'ok' : 'down'); D.render(true); }
    else { D.SND.play('err'); D.toast('Нет дара, лимит сил или ранг мал', 'err'); }
  };
  A.pwinfo = function (id) { D.pwInfoModal(id); };
  A.ponly = function () { D.ui.pOnly = !D.ui.pOnly; D.render(true); };
  A.pcust = function () { D.ui.pCust = !D.ui.pCust; D.render(true); };
  A.spendpp = function (id, el) {
    var c = D.cur(), d = D.dv(c);
    c.res.pp = cl(c.res.pp - (+el.dataset.n), 0, d.ppM);
    D.touch(c); D.SND.play('tick'); D.render(true);
  };
  A.ppq = function (id, el) {
    var c = D.cur(), d = D.dv(c);
    c.res.pp = cl(c.res.pp + (+el.dataset.n), 0, d.ppM);
    D.touch(c); D.SND.play('tick'); D.patchSum();
  };
  A.ppfull = function () { var c = D.cur(); c.res.pp = D.dv(c).ppM; D.touch(c); D.render(true); };
  A.emb = function (id, el) { var c = D.cur(); c.emb = el.dataset.v; D.touch(c); D.SND.play('tick'); D.render(true); };
  A.hue = function (id, el) { var c = D.cur(); c.hue = +el.dataset.v; D.touch(c); D.SND.play('tick'); D.render(true); };
  /* R66: сворачивание разделов «Основное» + слот портрета. Один делегат на документ за всю жизнь страницы. */
  if (!window.__swMainFold) {
    window.__swMainFold = true;
    document.addEventListener('click', function (e) {
      var t = e.target, gt = t && t.closest ? t.closest('.gt[data-fold]') : null;
      if (!gt) return;
      if (window.SW && SW.layout && SW.layout.isEditing && SW.layout.isEditing()) return;
      var k = gt.getAttribute('data-fold'), m = {};
      try { m = JSON.parse(localStorage.getItem('sw.main.fold.v1') || '{}') || {}; } catch (er) { m = {}; }
      if (m[k]) delete m[k]; else m[k] = 1;
      try { localStorage.setItem('sw.main.fold.v1', JSON.stringify(m)); } catch (er) {}
      var w = gt.parentNode;
      while (w && w.nodeType === 1 && !(w.tagName === 'DIV' && (w.getAttribute('data-layout-id') || w.className))) w = w.parentNode;
      if (!w) return;
      var cls = ' ' + String(w.className || '') + ' ';
      if (cls.indexOf(' folded ') >= 0) w.className = cls.replace(/ folded /g, ' ').replace(/^\s+|\s+$/g, '');
      else w.className = (w.className ? w.className + ' ' : '') + 'folded';
    });
    /* битый внешний URL портрета: прячем img и показываем плюсик */
    document.addEventListener('error', function (e) {
      var t = e.target;
      if (t && t.tagName === 'IMG' && t.parentNode && (' ' + String(t.parentNode.className || '') + ' ').indexOf(' portrait-slot ') >= 0) {
        t.style.display = 'none';
        var p = t.parentNode.querySelector('.plus');
        if (p) p.style.display = '';
      }
    }, true);
    document.addEventListener('change', function (e) {
      var t = e.target;
      if (t && t.id === 'av-file' && t.files && t.files[0]) avRead(t.files[0]);
    });
  }
  function avRead(file) {
    var fr = new FileReader();
    fr.onload = function () {
      var img = new Image();
      img.onload = function () {
        var iw = img.width || 240, ih = img.height || 240, sc = Math.min(1, 240 / iw);
        var w = Math.max(1, Math.round(iw * sc)), h = Math.max(1, Math.round(ih * sc));
        var cv = document.createElement('canvas'), x = cv.getContext('2d');
        cv.width = w; cv.height = h;
        x.fillStyle = '#ffffff'; x.fillRect(0, 0, w, h);
        x.drawImage(img, 0, 0, w, h);
        var c = D.cur();
        if (!c) return;
        c.avatar = cv.toDataURL('image/jpeg', 0.7);
        D.touch(c); D.mc(); D.render(true);
      };
      img.onerror = function () { D.toast('Не удалось прочитать картинку', 'err'); };
      img.src = fr.result;
    };
    fr.readAsDataURL(file);
  }
  A.avpick = function () {
    var c = D.cur();
    if (!c) return;
    D.modal(D.mh('Картинка персонажа',
      '<p class="sub">Портрет стоит в блоке «Внешность и предыстория» слева от описания. Ссылка должна начинаться с http:// или https://.</p>' +
      '<input type="file" id="av-file" accept="image/*" hidden>',
      '<button class="btn bo" data-a="avfile">' + ic('plus') + ' С телефона</button>' +
      '<button class="btn bo" data-a="avurl">' + ic('edit') + ' Вставить ссылку</button>' +
      (c.avatar ? '<button class="btn bh" data-a="avdel">' + ic('trash') + ' Убрать</button>' : '') +
      '<button class="btn bh" data-a="mclose">Закрыть</button>'));
  };
  A.avfile = function () { var el = document.getElementById('av-file'); if (el) el.click(); };
  A.avurl = function () {
    var c = D.cur();
    if (!c) return;
    var u = prompt('Ссылка на картинку (http:// или https://)', '');
    if (u == null) return;
    u = String(u).replace(/^\s+|\s+$/g, '');
    if (!/^https?:\/\//i.test(u)) { D.toast('Ссылка должна начинаться с http:// или https://', 'err'); return; }
    c.avatar = u; D.touch(c); D.mc(); D.render(true);
  };
  A.avdel = function () {
    var c = D.cur();
    if (!c) return;
    c.avatar = ''; D.touch(c); D.mc(); D.render(true);
  };
  A.newcust = function (id, el) { D.ui.draft = null; if (el.dataset.kind === 'powers') { D.powerForm(); return; } D.customForm(el.dataset.kind, ''); };
  A.editcust = function (id, el) { D.customForm(el.dataset.kind, id); };
  A.savecust = function (id, el) { D.saveCustom(el.dataset.kind, id); };
  A.delcust = function (id, el) { D.delCustom(el.dataset.kind, id); };
  A.advopen = function () { var c = D.cur(); D.advModal(c, D.dv(c)); };
  A.advpick = function (id) { D.advStep2(D.cur(), id); };
  A.advapply = function (kind) {
    var c = D.cur(), ok = true, msg = '';
    if (kind === 'edge') {
      var eid = D.val('ad-e');
      if (!eid || !D.req(D.ed(eid), c).ok) { ok = false; msg = 'требования черты не выполнены'; }
      else {
        c.ed.push({ id: eid, src: 'paid', count: 1, note: 'повышение' });
        var e = D.ed(eid);
        if (e && e.ab) D.grantArcSkill(c);
      }
    } else if (kind === 'skill') {
      var sid = D.val('ad-s');
      if (sid && D.sv(c, sid) < 12) {
        var cs = D.find(c.csk, sid), nv = D.nd(D.sv(c, sid));
        if (cs) cs.v = nv; else c.sk[sid] = nv;
      } else { ok = false; msg = 'навык уже на пределе'; }
    } else if (kind === 'twoskill') {
      var s1 = D.val('ad-s1'), s2 = D.val('ad-s2');
      if (!s1 || !s2 || s1 === s2) { ok = false; msg = 'нужны два разных навыка'; }
      else {
        [s1, s2].forEach(function (sx) {
          var cx = D.find(c.csk, sx), nv = D.nd(D.sv(c, sx));
          if (cx) cx.v = nv; else c.sk[sx] = nv;
        });
      }
    } else if (kind === 'attr') {
      var aid = D.val('ad-a'), rk = D.rankOf(c.xp);
      if (c.attrUpRanks.indexOf(rk) >= 0 || c.at[aid] >= 12) { ok = false; msg = 'атрибут нельзя поднять в этом ранге'; }
      else { c.at[aid] = D.nd(c.at[aid]); c.attrUpRanks.push(rk); }
    } else {
      var pid = D.val('ad-p');
      if (pid) c.pw.push({ id: pid, trap: '' });
      else { ok = false; msg = 'сила не выбрана'; }
    }
    if (!ok) { D.SND.play('err'); D.toast(msg, 'err'); return; }
    c.advSpent++; c.locked = true;
    D.touch(c); D.mc(); D.SND.play('ok'); D.render(true);
    D.toast('Повышение применено и запечено', 'ok');
  };
  A.quill = function () { D.quillModal(D.cur()); };
  A.quillok = function () {
    var c = D.cur();
    if(!c||(c.campaign&&c.campaign.key))return;
    D.AT.forEach(function (a) {
      c.at[a.id] = +D.val('q-at-' + a.id) || c.at[a.id];
      c.atB[a.id] = D.numv('q-b-' + a.id);
    });
    c.money = Math.max(0, D.numv('q-money'));
    c.xp = Math.max(0, D.numv('q-xp'));
    c.res.ben = Math.max(0, D.numv('q-ben'));
    c.res.pp = Math.max(0, D.numv('q-pp'));
    var qe = D.val('q-edge');
    if (qe && !D.hs(c, qe)) {
      c.ed.push({ id: qe, src: 'paid', count: 1, note: 'Перо рассказчика' });
      var e = D.ed(qe);
      if (e && e.ab) D.grantArcSkill(c);
    }
    var qs = D.val('q-skill');
    if (qs) {
      var cs = D.find(c.csk, qs);
      if (cs) cs.v = D.nd(D.sv(c, qs)); else c.sk[qs] = D.nd(D.sv(c, qs));
      c.skB[qs] = (c.skB[qs] || 0) + D.numv('q-skb');
    }
    var cn = D.val('q-csk-n').trim();
    if (cn) c.csk.push({ id: 'u_' + D.uid(), n: cn, a: D.val('q-csk-a') || 'smarts', v: +D.val('q-csk-v') || 4, b: 0 });
    c.quill.push(D.val('q-note') || 'усиление по решению ведущего');
    c.locked = true;
    D.touch(c); D.mc(); D.SND.play('ok'); D.render(true);
    D.toast('Перо рассказчика: правка внесена', 'ok');
  };
  A.injdel = function (id) {
    var c = D.cur(), j = D.find(c.injuries, id);
    c.injuries = c.injuries.filter(function (x) { return x.id !== id; });
    /* изъян, пришедший из увечья (dyHiAdd: note 'увечье'), не остаётся висеть в c.hi,
       иначе снятие увечья не снимало бы штраф (Уродство/Хромота). Записи, купленные
       или сюжетные (другой note), не трогаем. */
    if (j && j.hind) {
      var left = c.injuries.some(function (x) { return x.hind === j.hind; });
      if (!left) c.hi = c.hi.filter(function (h) { return !(h.id === j.hind && h.note === 'увечье'); });
    }
    D.touch(c); D.render(true);
  };
})();