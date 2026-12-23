/* Дневник Авантюриста · R38 — полноэкранное создание героя (только ≤720px).
   Встраивается в вид редактора: `D.views.editor` (app3.js:135) при ширине ≤720px
   отдаёт незапертый черновик сюда, вместо полосы вкладок и длинного потока
   вкладки «Создание». Запертый герой и широкий экран идут прежним путём.
   Разметку шагов дают СУЩЕСТВУЮЩИЕ рендеры (своей разметки не выдумываем):
   Основное — D.tabs.main.f, Атрибуты/Изъяны/Черты/Силы — D.secs.*, Лавка —
   D.shopH(), Заголовок — D.hdrH (там же кнопка «Готов к игре», обработчик A.lock).
   Переключение шага меняет только тело окна: D.render не зовём.
   Своё хранилище: 'sw.ui.create.v1' = {"<charId>":"<stepId>"}. */
(function () {
  'use strict';

  var KEY = 'sw.ui.create.v1';
  var MQ = '(max-width:720px)';
  var BOX = 'swCreate';
  var BODY = 'swcrBody';
  var NAME = 'swcrName';

  /* порядок шагов фиксирован; icon — существующие спрайты #i-* из index.html */
  var STEPS = [
    { id: 'main', icon: 'book', cap: 'Основное', ttl: 'Основное' },
    { id: 'attrs', icon: 'target', cap: 'Атрибуты', ttl: 'Атрибуты и навыки' },
    { id: 'hinds', icon: 'warn', cap: 'Изъяны', ttl: 'Изъяны' },
    { id: 'edges', icon: 'shield', cap: 'Черты', ttl: 'Черты' },
    { id: 'powers', icon: 'flask', cap: 'Силы', ttl: 'Силы' },
    { id: 'shop', icon: 'bag', cap: 'Лавка', ttl: 'Лавка и трофеи' },
    { id: 'head', icon: 'users', cap: 'Заголовок', ttl: 'Заголовок' }
  ];
  var BY = {};
  STEPS.forEach(function (s) { BY[s.id] = s; });

  var store = null;   /* разобранное содержимое ключа */
  var cur = '';       /* открытый шаг */
  var curId = '';     /* чей он (id персонажа) */

  function S() { return window.SW || null; }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function svgIcon(name) {
    return '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href="#i-' +
      name + '"/></svg>';
  }

  function nameOf(c) {
    var n = String((c && c.name) || '').trim();
    return n || 'Новый герой';
  }

  /* ---------- хранилище ---------- */

  function readStore() {
    var raw = null, obj = null;
    try { raw = localStorage.getItem(KEY); } catch (e) { raw = null; }
    if (raw) {
      try { obj = JSON.parse(raw); } catch (e) { obj = null; }
    }
    store = (obj && typeof obj === 'object') ? obj : {};
  }

  function saved(id) {
    if (!store) readStore();
    var v = store[id];
    return typeof v === 'string' ? v : '';
  }

  function remember(id, step) {
    if (!store) readStore();
    if (store[id] === step) return;
    store[id] = step;
    try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) {}
  }

  /* ---------- шаги ---------- */

  /* «Силы» живут только при мистическом даре: d.arc приходит из D.dv.
     Перо рассказчика (c.quillMode, app7.js A.quillopen) снимает и этот замок:
     вкладка «Создание» тогда правит силы свободно, как на широком экране. */
  function usable(c, d, id) {
    if (!BY[id]) return false;
    if(c&&c.quillMode&&id==='shop')return false;
    if (id === 'powers' && !(d && d.arc) && !(c && c.quillMode)) return false;
    return true;
  }

  function stepOf(c, d) {
    if (curId !== c.id) { curId = c.id; cur = saved(c.id); }
    if (!usable(c, d, cur)) cur = c.quillMode?'attrs':'main';
    return cur;
  }

  /* тело шага: чужие рендеры, ничего своего */
  function body(c, d, id) {
    var D = S();
    if (!D) return '';
    var secs = D.secs;
    switch (id) {
      case 'attrs': return secs ? secs.at(c, d) : '';
      case 'hinds': return secs ? secs.hi(c, d) : '';
      case 'edges': return secs ? secs.ed(c, d) : '';
      case 'powers': return secs ? secs.pw(c, d) : '';
      case 'shop': return D.shopH ? D.shopH() : '';
      case 'head': return D.hdrH ? D.hdrH(c, d) : '';
    }
    return D.tabs.main.f(c, d);
  }

  function strip(c, d, id) {
    return '<div class="swcr-bar" role="toolbar" aria-label="Шаги создания">' +
      STEPS.filter(function(s){return !c.quillMode||s.id!=='shop';}).map(function (s) {
        var off = !usable(c, d, s.id);
        return '<button type="button" class="swcr-sb' + (s.id === id ? ' on' : '') +
          '" data-swcr-step="' + s.id + '" aria-pressed="' + (s.id === id ? 'true' : 'false') +
          '" aria-disabled="' + (off ? 'true' : 'false') + '"' + (off ? ' disabled' : '') +
          ' title="' + esc(s.ttl) + '">' + svgIcon(s.icon) +
          '<span class="swcr-c">' + esc(s.cap) + '</span></button>';
      }).join('') + '</div>';
  }

  /* ---------- окно ---------- */

  function render(c, d) {
    if (!c) return '';
    if (!store) readStore();
    var id = stepOf(c, d);
    return '<div class="swcr'+(c.quillMode?' swcr-quill':'')+'" id="' + BOX + '" data-cid="' + esc(c.id) + '"' +
      ' role="region" aria-label="Создание персонажа">' +
      '<div class="swcr-hd"><b class="swcr-nm" id="' + NAME + '">' + esc(nameOf(c)) + '</b>' +
      (c.quillMode?'<div class="quillbar"><span>Правка пером · казна '+esc(S().mn(c.money))+'</span>'+(c.campaign&&c.campaign.key?'<small>Завершает мастер</small>':'<button class="btn bg sm" data-a="quilldone">Завершить правку</button>')+'</div>':'')+
      (!c.quillMode && S().creationStatus ? '<div data-creation-status>' + S().creationStatus(c,d) + '</div>' : '') +
      '<button type="button" class="swcr-x" data-swcr-x="1"' +
      ' aria-label="Выйти, не завершая создание" title="Выйти">' + svgIcon('back') + '</button></div>' +
      '<div class="swcr-b" id="' + BODY + '">' + (S().campaignHeroBar ? S().campaignHeroBar(c) : '') + body(c, d, id) + '</div>' +
      strip(c, d, id) + '</div>';
  }

  /* ---------- сохранение прокрутки тела ----------
     D.render() перестраивает #view целиком (кнопки data-a, ввод в поиске),
     поэтому .swcr-b создаётся заново и прыгает в начало. Запоминаем scrollTop
     в фазе захвата — до обработчиков приложения — и возвращаем его в
     requestAnimationFrame, то есть уже после перерисовки. */
  var keepB = null;

  function bodyEl() { return document.getElementById(BODY); }

  function grabScroll(e) {
    var box = document.getElementById(BOX);
    if (!box || !e || !e.target || !e.target.closest) return;
    if (!box.contains(e.target)) return;
    /* шаг и ✕ сами решают позицию: новый шаг всегда с начала */
    if (e.target.closest('[data-swcr-step],[data-swcr-x],[data-a="creationjump"]')) { keepB = null; return; }
    var b = bodyEl();
    if (!b) return;
    var y = b.scrollTop;
    /* нулевой замер не затирает сохранённую позицию, пока rAF не сработал */
    if (y > 0 || keepB == null) keepB = y;
    if (keepB > 0) requestAnimationFrame(restoreScroll);
  }

  function restoreScroll() {
    var y = keepB;
    keepB = null;
    var b = bodyEl();
    if (b && y > 0) b.scrollTop = y;
  }

  /* перерисовка ТОЛЬКО тела и полосы: без D.render, без потери позиции страницы */
  function paint() {
    var D = S();
    var box = document.getElementById(BOX);
    if (!D || !box || !D.cur) return;
    var c = D.cur();
    if (!c) return;
    var d = D.dv(c);
    var id = stepOf(c, d);
    var b = document.getElementById(BODY);
    if (b) { b.innerHTML = (D.campaignHeroBar ? D.campaignHeroBar(c) : '') + body(c, d, id); b.scrollTop = 0; }
    var nm = document.getElementById(NAME);
    if (nm) nm.textContent = nameOf(c);
    var status = box.querySelector('[data-creation-status]');
    if (status && D.creationStatus) status.innerHTML = D.creationStatus(c,d);
    var bar = box.querySelector('.swcr-bar');
    if (bar) {
      var wrap = document.createElement('div');
      wrap.innerHTML = strip(c, d, id);
      if (wrap.firstChild) bar.parentNode.replaceChild(wrap.firstChild, bar);
    }
  }

  function go(id) {
    var D = S();
    if (!D || !D.cur) return;
    var c = D.cur();
    if (!c) return;
    var d = D.dv(c);
    if (!usable(c, d, id)) return;
    curId = c.id; cur = id;
    remember(c.id, id);
    paint();
  }

  /* ✕ — выйти, ничего не запекая: черновик жив, его можно открыть снова */
  function exit() {
    var D = S();
    if (!D) return;
    D.ui.v = 'list';
    if (D.render) D.render();
  }

  function onClick(e) {
    var t = e.target;
    if (!t || !t.closest) return;
    var x = t.closest('[data-swcr-x]');
    if (x) { e.preventDefault(); e.stopPropagation(); exit(); return; }
    var b = t.closest('[data-swcr-step]');
    if (!b) return;
    e.preventDefault(); e.stopPropagation();
    if (b.disabled) return;
    go(b.getAttribute('data-swcr-step'));
  }

  function narrow() {
    try { return window.matchMedia(MQ).matches; } catch (e) { return window.innerWidth <= 720; }
  }

  window.SW = window.SW || {};
  window.SW.create = {
    render: render,
    go: go,
    isOn: function () { return narrow() && !!document.getElementById(BOX); }
  };

  document.addEventListener('click', onClick, false);
  /* прокрутка тела шага переживает перерисовки приложения (раскрытие навыков,
     шаг «−/+», ввод в поле поиска) — фаза захвата, до обработчиков данных */
  ['click', 'input', 'change'].forEach(function (t) {
    document.addEventListener(t, grabScroll, true);
  });
})();
