/* Дневник Авантюриста · R32 — нижняя полоса иконок и окошки блоков вкладки «Бой».
   Только DOM: ничего не вызывает из D.*, разметку единиц не меняет, раскладку
   (sw.ui.layout.v1) не читает, не пишет и не удаляет.
   Блоки ПЕРЕНОСЯТСЯ, а не копируются: на их месте в листе остаётся скрытый
   маркер <i data-dock-slot="<id>">, живой узел живёт в теле окошка.
   Работает только на ≤720px и только на активной вкладке «Бой». */
(function () {
  'use strict';

  var KEY = 'sw.ui.dock.v1';      /* {"combat-screen":["<data-layout-id>", …]} — отдельно от layout */
  var SCREEN = 'combat-screen';
  var MTAB = 'cmb';               /* data-t кнопки вкладки «Бой» (app3.js:150) */
  var MQ = '(max-width:720px)';
  var PANEL_ID = 'swDockPanel';

  /* единицы вкладки «Бой» — реальные data-layout-id из D.tabs.cmb.f (app7.js:5054+).
     R48: шестая единица «combat-memo» — блок «Памятка раунда» (h4 + .initcard,
     app7.js:5167); кнопка A.memo внутри блока по-прежнему открывает модалку #md */
  /* R53: седьмая единица «combat-summons» — блок «Призывы» (app7.js:5183+,
     статблок каждого призванного существа). Блока в листе нет, пока у героя
     нет призывов, поэтому кнопка до первого призыва disabled (present[id]) */
  var UNITS = [
    { id: 'combat-powers', icon: 'flask', cap: 'Силы', title: 'Силы · Магия' },
    { id: 'combat-counters', icon: 'target', cap: 'Счётчики', title: 'Счётчики' },
    { id: 'combat-maneuvers', icon: 'sword', cap: 'Манёвры', title: 'Манёвры' },
    { id: 'combat-memo', icon: 'book', cap: 'Памятка', title: 'Памятка раунда' },
    { id: 'combat-quick', icon: 'bag', cap: 'Доступ', title: 'Быстрый доступ' },
    { id: 'combat-ammo', icon: 'drop', cap: 'Боезапас', title: 'Боезапас' },
    { id: 'combat-summons', icon: 'users', cap: 'Союзники', title: 'Союзники и призванные существа' }
  ];
  var BY_ID = {};
  UNITS.forEach(function (u) { BY_ID[u.id] = u; });

  var store = null;      /* разобранное содержимое ключа */
  var docked = [];       /* id в порядке полосы */
  var live = {};         /* id -> перенесённый живой узел */
  var present = {};      /* id -> есть ли блок в текущем рендере листа */
  var openId = '';       /* открытое окошко (одно на всё) */
  var strip = null, panel = null, panelBody = null, panelTitleEl = null;
  var built = false, applying = false, raf = 0, mo = null;

  function escHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function svgIcon(name) {
    return '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href="#i-' +
      name + '"/></svg>';
  }

  /* ---------- хранилище ---------- */

  function validList(list) {
    return Object.prototype.toString.call(list) === '[object Array]' &&
      list.every(function (id) { return typeof id === 'string'; });
  }

  function readStore() {
    var raw = null, obj = null;
    try { raw = localStorage.getItem(KEY); } catch (e) { raw = null; }
    if (raw) {
      try { obj = JSON.parse(raw); } catch (e) { obj = null; }
      /* ключ есть и читается — он главнее, ничего не перезаписываем;
         незнакомые id просто не попадают в полосу (лишних не выдумываем) */
      if (obj && typeof obj === 'object' && validList(obj[SCREEN])) {
        store = obj;
        docked = obj[SCREEN].filter(function (id) { return !!BY_ID[id]; });
        /* R48: единицы, появившиеся позже сохранённого порядка («combat-memo»),
           дописываются в конец — уже выбранный порядок пользователя не трогаем */
        var extra = [];
        UNITS.forEach(function (u) { if (docked.indexOf(u.id) < 0) extra.push(u.id); });
        if (extra.length) { docked = docked.concat(extra); persistOrder(); }
        return;
      }
    }
    /* ключа нет (или он битый): сеем один раз теми единицами, что реально
       есть на листе; если лист ещё не отрисован — всеми известными */
    store = {};
    var seed = [];
    UNITS.forEach(function (u) {
      if (document.querySelector('#view [data-layout-id="' + u.id + '"]')) seed.push(u.id);
    });
    if (!seed.length) seed = UNITS.map(function (u) { return u.id; });
    store[SCREEN] = seed;
    docked = seed.slice();
    try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) {}
  }

  /* ---------- разметка полосы и окошка (строится один раз) ---------- */

  function build() {
    if (built) return;
    built = true;

    strip = document.createElement('div');
    strip.id = 'swDock';
    strip.className = 'swdock';
    strip.setAttribute('role', 'toolbar');
    strip.setAttribute('aria-label', 'Блоки вкладки «Бой»');
    renderStrip();

    panel = document.createElement('div');
    panel.id = PANEL_ID;
    panel.className = 'swdock-panel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'false');
    panel.setAttribute('aria-label', 'Блок боя');
    panel.innerHTML = '<div class="swdock-ph"><b class="swdock-pt"></b>' +
      '<button type="button" class="swdock-x" data-dock-x aria-label="Закрыть">' +
      svgIcon('x') + '</button></div><div class="swdock-pb"></div>';
    panelTitleEl = panel.querySelector('.swdock-pt');
    panelBody = panel.querySelector('.swdock-pb');

    document.body.appendChild(panel);
    document.body.appendChild(strip);

    strip.addEventListener('pointerdown', barDown, false);

    strip.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('[data-dock-btn]') : null;
      if (!b) return;
      e.preventDefault(); e.stopPropagation();
      toggle(b.getAttribute('data-dock-btn'));
    }, false);

    panel.addEventListener('click', function (e) {
      var x = e.target && e.target.closest ? e.target.closest('[data-dock-x]') : null;
      if (!x) return;
      e.preventDefault(); e.stopPropagation();
      close();
    }, false);
  }

  /* заголовок блока берём у самого блока: первый .ftitle/h4/h3/h2,
     без иконки, без <small>, без правой колонки (span с margin-left:auto).
     Кнопка внутри заголовка (шеврон «Манёвров») пропускается — берётся текст. */
  function titleOf(node, id) {
    var head = node.querySelector ? node.querySelector('.ftitle, h4, h3, h2') : null;
    if (head) {
      var out = '';
      (function walk(el) {
        for (var n = el.firstChild; n; n = n.nextSibling) {
          if (n.nodeType === 3) { out += n.nodeValue; continue; }
          if (n.nodeType !== 1) continue;
          var tag = n.tagName.toLowerCase();
          if (tag === 'svg' || tag === 'small' || tag === 'input') continue;
          if (n.style && n.style.marginLeft === 'auto') continue;
          /* R48: свёрнутая строка эффектов (.effstrip) в заголовке «Памятки
             раунда» — не часть названия, в шапку окошка её текст не идёт */
          if (n.classList && n.classList.contains('effstrip')) continue;
          walk(n);
        }
      })(head);
      out = out.replace(/^[▾▸▴◂\s]+/, '').replace(/\s+/g, ' ').trim();
      if (out) return out;
    }
    return (BY_ID[id] && BY_ID[id].title) || id;
  }

  /* ---------- порядок полосы: долгое нажатие + перенос (R48, шаблон R36j) ----------
     Тач: ~500 мс удержания без сдвига больше 10px — кнопка «взята» (.swdock-grabbed),
     полоса получает .swdock-grabbing, скролл гасится touchmove/preventDefault.
     Палец, ушедший больше 10px до срока, — обычный жест: перенос не стартует.
     Мышь — перенос начинается со сдвигом; щелчок без сдвига открывает окошко.
     Отпускание: кнопка встаёт на место кнопки-цели (.swdock-over), новый порядок
     пишется в sw.ui.dock.v1 (та же схема, меняется только порядок), полоса
     перерисовывается из сохранённого списка. */

  var GRAB_MS = 500, TOL = 10;
  var dragOver = null;

  function renderStrip() {
    if (!strip) return;
    strip.innerHTML = docked.map(function (id) {
      var u = BY_ID[id];
      return '<button type="button" class="swdock-b" data-dock-btn="' + id + '"' +
        ' aria-controls="' + PANEL_ID + '" aria-expanded="false" title="' + escHtml(u.title) + '">' +
        svgIcon(u.icon) + '<span class="swdock-c">' + escHtml(u.cap) + '</span></button>';
    }).join('');
    setStripState();
  }

  function persistOrder() {
    if (!store) store = {};
    store[SCREEN] = docked.slice();
    try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) {}
  }

  function reorder(from, to) {
    var f = docked.indexOf(from), t = docked.indexOf(to);
    if (f < 0 || t < 0 || f === t) return false;
    docked.splice(f, 1);
    docked.splice(t, 0, from);
    persistOrder();
    renderStrip();
    return true;
  }

  function barDown(e) {
    var b = e.target && e.target.closest ? e.target.closest('[data-dock-btn]') : null;
    if (!b || (e.button != null && e.button > 0)) return;
    var from = b.getAttribute('data-dock-btn');
    var touch = e.pointerType === 'touch';
    var gx = e.clientX, gy = e.clientY, grabbed = false, timer = null;

    function mark(el) {
      if (dragOver === el) return;
      if (dragOver) dragOver.classList.remove('swdock-over');
      dragOver = el;
      if (dragOver) dragOver.classList.add('swdock-over');
    }
    function move(ev) {
      var u = document.elementFromPoint(ev.clientX, ev.clientY);
      var el = u && u.closest ? u.closest('[data-dock-btn]') : null;
      if (el && el.getAttribute('data-dock-btn') === from) el = null;
      mark(el);
    }
    function stopScroll(ev) { if (ev.cancelable) ev.preventDefault(); }
    function grab() {
      timer = null; grabbed = true;
      b.classList.add('swdock-grabbed');
      if (strip) strip.classList.add('swdock-grabbing');
      if (touch) document.addEventListener('touchmove', stopScroll, { passive: false });
    }
    function off() {
      document.removeEventListener('pointermove', watch);
      document.removeEventListener('pointerup', finish);
      document.removeEventListener('pointercancel', finish);
      document.removeEventListener('touchmove', stopScroll);
      if (timer) { clearTimeout(timer); timer = null; }
      b.classList.remove('swdock-grabbed');
      if (strip) strip.classList.remove('swdock-grabbing');
      mark(null);
      grabbed = false;
    }
    function watch(ev) {
      if (!grabbed) {
        if (Math.abs(ev.clientX - gx) + Math.abs(ev.clientY - gy) <= TOL) return;
        if (touch) { off(); return; }     /* палец ушёл до срока — обычный жест */
        grab();                           /* мышь: перенос начинается со сдвигом */
      }
      move(ev);
    }
    function finish() {
      var was = grabbed;
      var to = dragOver ? dragOver.getAttribute('data-dock-btn') : '';
      off();
      if (!was) return;                   /* тап — обычный клик откроет окошко */
      var did = to ? reorder(from, to) : false;
      if (!touch && !did) return;         /* мышь без переноса — клик проходит */
      /* клик, оставшийся после переноса, не должен открывать окошко */
      var kill = function (ce) {
        document.removeEventListener('click', kill, true);
        ce.stopPropagation(); ce.preventDefault();
      };
      document.addEventListener('click', kill, true);
      setTimeout(function () { document.removeEventListener('click', kill, true); }, 350);
    }

    if (touch) timer = setTimeout(grab, GRAB_MS);
    document.addEventListener('pointermove', watch);
    document.addEventListener('pointerup', finish);
    document.addEventListener('pointercancel', finish);
  }

  /* ---------- окошко ---------- */

  function setStripState() {
    if (!strip) return;
    Array.prototype.forEach.call(strip.querySelectorAll('[data-dock-btn]'), function (b) {
      var id = b.getAttribute('data-dock-btn');
      var on = !!openId && id === openId;
      b.classList.toggle('on', on);
      b.setAttribute('aria-expanded', on ? 'true' : 'false');
      b.classList.toggle('card-needed',id==='combat-memo'&&!!live[id]&&live[id].dataset.cardNeeded==='1');
      b.disabled = !present[id];
      b.setAttribute('aria-disabled', present[id] ? 'false' : 'true');
    });
  }

  function syncPanel(keepScroll) {
    var on = !!openId && !!live[openId];
    if (!on) {
      if (panel) panel.classList.remove('open');
      setStripState();
      return;
    }
    var node = live[openId];
    var t = titleOf(node, openId);
    if (panelTitleEl) panelTitleEl.textContent = t;
    panel.setAttribute('aria-label', t);
    Array.prototype.forEach.call(panelBody.children, function (c) {
      c.classList.toggle('swdock-cur', c === node);
    });
    panel.classList.add('open');
    if (keepScroll) panelBody.scrollTop = keepScroll;
    setStripState();
  }

  function toggle(id) {
    if (!id || !present[id]) return;
    if (openId === id) { close(); return; }
    openId = id;
    if (panelBody) panelBody.scrollTop = 0;
    syncPanel(0);
  }

  function close() {
    openId = '';
    if (panel) panel.classList.remove('open');
    setStripState();
  }

  /* ---------- перенос единиц (не копирование) ---------- */

  function markerOf(id) {
    var v = document.getElementById('view');
    return v ? v.querySelector('i[data-dock-slot="' + id + '"]') : null;
  }

  function freshOf(id) {
    var v = document.getElementById('view');
    return v ? v.querySelector('[data-layout-id="' + id + '"]') : null;
  }

  function dropLive(id) {
    var n = live[id];
    if (n && n.parentNode) n.parentNode.removeChild(n);
    delete live[id];
  }

  /* Редактор раскладки (✎) пишет на единицу инлайновую геометрию (position/
     left/top/width/height/z-index/transform…). В окошке она не нужна и ломает
     вид, поэтому на ПЕРЕНЕСЁННОМ экземпляре она снимается, а исходное значение
     атрибута style запоминается и возвращается при отпускании. Сохранённая
     раскладка (sw.ui.layout.v1) при этом не трогается: свежий узел листа
     приходит от рендера и получает геометрию заново от движка правки. */
  var GEOM = ['position', 'left', 'right', 'top', 'bottom', 'width', 'height',
    'min-width', 'min-height', 'max-width', 'max-height', 'z-index', 'transform',
    'margin', 'margin-top', 'margin-left', 'flex', 'flex-basis', 'grid-area',
    'grid-column', 'grid-row', 'order', 'align-self', 'float'];

  function unplace(node) {
    if (typeof node.__swDockStyle !== 'string') {
      node.__swDockStyle = node.getAttribute('style') || '';
    }
    for (var i = 0; i < GEOM.length; i++) node.style.removeProperty(GEOM[i]);
  }

  function replaceStyle(node) {
    if (typeof node.__swDockStyle !== 'string') return;
    if (node.__swDockStyle) node.setAttribute('style', node.__swDockStyle);
    else node.removeAttribute('style');
    delete node.__swDockStyle;
  }

  /* маркер стоит ровно там, где был блок; живой узел уходит в тело окошка */
  function dockOne(id) {
    var node = freshOf(id);
    var m = markerOf(id);
    if (node) {
      if (!m && node.parentNode) {
        m = document.createElement('i');
        m.setAttribute('data-dock-slot', id);
        m.style.display = 'none';
        node.parentNode.insertBefore(m, node);
      }
      if (live[id] && live[id] !== node) dropLive(id);   /* устаревший узел — вон */
      if (live[id] !== node) {
        live[id] = node;
        unplace(node);
        panelBody.appendChild(node);
      }
      present[id] = true;
      return;
    }
    if (live[id]) {
      if (m) { present[id] = true; return; }             /* уже перенесён, маркер на месте */
      dropLive(id);                                      /* лист перерисован без блока */
    }
    present[id] = false;
  }

  /* вернуть блоки на их места перед маркерами; если маркера нет (лист
     перерисован) — просто отпустить перенесённый узел: свежий уже в листе */
  function releaseAll() {
    Object.keys(live).forEach(function (id) {
      var n = live[id], m = markerOf(id);
      if (n && n.parentNode) n.parentNode.removeChild(n);
      if (n) replaceStyle(n);
      if (n && m && m.parentNode) m.parentNode.insertBefore(n, m);
      if (m && m.parentNode) m.parentNode.removeChild(m);
      delete live[id];
    });
    var v = document.getElementById('view');
    if (v) Array.prototype.forEach.call(v.querySelectorAll('i[data-dock-slot]'),
      function (m) { if (m.parentNode) m.parentNode.removeChild(m); });
    close();
  }

  /* ---------- условия ---------- */

  function narrow() {
    try { return window.matchMedia(MQ).matches; } catch (e) { return window.innerWidth <= 720; }
  }

  function onCombatTab() {
    var t = document.querySelector('#view nav.tabs .tab.on');
    return !!t && t.getAttribute('data-t') === MTAB;
  }

  function gate() { return narrow() && onCombatTab(); }

  function setPad() {
    var h = strip ? (strip.offsetHeight || 58) : 58;
    document.documentElement.style.setProperty('--sw-dock-h', h + 'px');
  }

  function show() {
    document.documentElement.classList.add('swdock-on');
    setPad();
  }

  function hide() {
    document.documentElement.classList.remove('swdock-on');
    if (panel) panel.classList.remove('open');
  }

  /* ---------- основной цикл ---------- */

  function reconcile() {
    if (applying) return;
    applying = true;
    try {
      if (!store) readStore();
      if (!gate() || !docked.length) { releaseAll(); hide(); return; }
      build();
      var keep = (openId && panelBody) ? panelBody.scrollTop : 0;
      for (var i = 0; i < docked.length; i++) dockOne(docked[i]);
      show();
      if (openId && !live[openId]) openId = '';   /* блок исчез из листа */
      syncPanel(keep);
    } finally {
      applying = false;
      /* собственные вставки/переносы не должны считаться перерисовкой листа */
      if (mo) mo.takeRecords();
    }
  }

  // b203: render hands and dock slots in one layout pass, before scroll/focus restoration.
  // Resize/observer fallback remains for layout editing and other DOM changes.
  if(window.SW)window.SW.combatDockSync=function(){
    if(raf){cancelAnimationFrame(raf);raf=0;}
    reconcile();
  };

  function schedule() {
    if (raf) return;
    raf = requestAnimationFrame(function () { raf = 0; reconcile(); });
  }

  function init() {
    readStore();
    build();
    var view = document.getElementById('view');
    if (view && window.MutationObserver) {
      mo = new MutationObserver(function () { schedule(); });
      try { mo.observe(view, { childList: true }); } catch (e) { mo = null; }
    }
    window.addEventListener('resize', schedule, false);
    window.addEventListener('orientationchange', schedule, false);
    try {
      var mql = window.matchMedia(MQ);
      if (mql.addEventListener) mql.addEventListener('change', schedule);
      else if (mql.addListener) mql.addListener(schedule);
    } catch (e) {}
    /* смена вкладки может не менять детей #view до следующего кадра — подстраховка */
    document.addEventListener('click', schedule, true);
    document.addEventListener('keydown', function (e) {
      if (!openId) return;
      var md = document.getElementById('md');
      if (md && !md.hidden) return;            /* Esc принадлежит модалке приложения */
      if (e.key === 'Escape' || e.key === 'Esc' || e.keyCode === 27) { close(); }
    }, false);
    schedule();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
