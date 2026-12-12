/* ui-layout-editor.js — фундамент универсального редактора раскладки UI.
   Хранит позиции/размеры блоков по экранам и даёт точки входа:
   enterLayoutEditMode(screenKey) / exitLayoutEditMode(saveChanges).
   Драг и ресайз здесь НЕ реализованы: слой — только каркас-носитель,
   к которому будущий перетаскиватель прицепится через data-layout-id. */
(function () {
  'use strict';
  var D = (window.SW = window.SW || {});
  var L = (D.layout = D.layout || {});

  var KEY = 'sw.ui.layout.v1';
  var VERSION = 1;
  var LAYER_ID = 'ule-layer';

  /* ---------- состояние ---------- */
  /* { screenKey: { blockId: {x,y,w,h,zIndex,collapsed} } } */
  var state = {};
  var dirty = {};       /* screenKey -> true, правки без сохранения */
  var snapshots = {};   /* screenKey -> копия на момент входа в режим */
  var active = null;    /* { key, layer, count } | null */
  var hooked = null;    /* живая обёртка D.render */
  var loaded = false;

  /* ---------- конфиг слоя drag/resize ---------- */
  L.config = isObj(L.config) ? L.config : { gridStep: 8, magnetDist: 10 };
  if (L.config.gridStep == null) L.config.gridStep = 8;
  if (L.config.magnetDist == null) L.config.magnetDist = 10;
  /* SW.layout.gridStep — алиас к config.gridStep (шаг сетки настраивается) */
  try {
    Object.defineProperty(L, 'gridStep', {
      configurable: true,
      get: function () { return num(L.config.gridStep, 8); },
      set: function (v) { L.config.gridStep = num(v, 8); }
    });
  } catch (e) { L.gridStep = num(L.config.gridStep, 8); }

  /* ключи экранов: 'main-screen', 'combat-screen', 'list-screen' и т.д. */
  var TAB_KEYS = {
    main: 'main-screen', cmb: 'combat-screen', bag: 'bag-screen',
    veh: 'veh-screen', build: 'build-screen', res: 'res-screen',
    nt: 'nt-screen', shop: 'shop-screen', hdr: 'hdr-screen'
  };

  /* ---------- утилиты ---------- */
  function isObj(o) {
    return !!o && typeof o === 'object' && Object.prototype.toString.call(o) !== '[object Array]';
  }
  function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function keys(o) { var r = [], k; for (k in o) if (own(o, k)) r.push(k); return r; }
  function clone(o) { try { return JSON.parse(JSON.stringify(o)); } catch (e) { return {}; } }
  function num(v, def) { v = parseFloat(v); return isFinite(v) ? v : def; }
  function log(m) { if (window.console && console.log) console.log('[ui-layout] ' + m); }
  function warn(m, e) { if (window.console && console.warn) console.warn('[ui-layout] ' + m, e || ''); }

  /* ---------- нормализация данных из localStorage ---------- */
  function cleanBlock(b) {
    if (!isObj(b)) return null;
    var out = {}, any = false, nums = ['x', 'y', 'w', 'h', 'zIndex'], i, k, v;
    for (i = 0; i < nums.length; i++) {
      k = nums[i];
      if (b[k] == null || b[k] === '') continue;
      v = num(b[k], null);
      if (v === null) continue;
      if (k === 'zIndex') v = Math.round(v);
      else if (k === 'w' || k === 'h') v = Math.max(1, v);
      out[k] = v; any = true;
    }
    if (b.collapsed != null) { out.collapsed = !!b.collapsed; any = true; }
    return any ? out : null;
  }
  function cleanScreen(s) {
    if (!isObj(s)) return null;
    var out = {}, any = false, list = keys(s), i, b;
    for (i = 0; i < list.length; i++) {
      b = cleanBlock(s[list[i]]);
      if (b) { out[list[i]] = b; any = true; }
    }
    return any ? out : null;
  }

  /* ---------- загрузка / сохранение ---------- */
  L.load = function () {
    state = {}; loaded = true;
    var raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) { raw = null; }
    if (!raw) { log('load: сохранённой раскладки нет — чистое состояние'); return state; }
    var data = null;
    try { data = JSON.parse(raw); } catch (e) { warn('load: битый JSON — пустая раскладка'); return state; }
    var src = isObj(data) && isObj(data.screens) ? data.screens : (isObj(data) ? data : null);
    if (!src) { warn('load: неожиданный формат — пустая раскладка'); return state; }
    var list = keys(src), i, s;
    for (i = 0; i < list.length; i++) {
      s = cleanScreen(src[list[i]]);
      if (s) state[list[i]] = s;
    }
    log('load: экранов ' + keys(state).length);
    return state;
  };

  L.save = function () {
    var payload = { v: VERSION, saved: Date.now(), screens: state };
    try { localStorage.setItem(KEY, JSON.stringify(payload)); }
    catch (e) { warn('save: localStorage недоступен', e); return false; }
    dirty = {};
    log('save: экранов ' + keys(state).length);
    return true;
  };
  /* ---------- доступ к состоянию ---------- */
  L.state = function () { return state; };
  L.screen = function (screenKey) { return (screenKey && state[screenKey]) || {}; };
  L.block = function (screenKey, blockId) {
    return (screenKey && blockId && state[screenKey] && state[screenKey][blockId]) || null;
  };
  L.setBlock = function (screenKey, blockId, patch) {
    if (!screenKey || !blockId || !isObj(patch)) return null;
    var cur = (state[screenKey] && state[screenKey][blockId]) || {};
    var merged = {}, k, allow = ['x', 'y', 'w', 'h', 'zIndex', 'collapsed'], i;
    for (k in cur) if (own(cur, k)) merged[k] = cur[k];
    for (i = 0; i < allow.length; i++) {
      k = allow[i];
      if (own(patch, k)) merged[k] = patch[k];
    }
    var b = cleanBlock(merged);
    if (!b) return null;
    if (!state[screenKey]) state[screenKey] = {};
    state[screenKey][blockId] = b;
    dirty[screenKey] = true;
    return b;
  };
  L.clearScreen = function (screenKey) {
    if (!screenKey) return false;
    delete state[screenKey];
    dirty[screenKey] = true;
    log('clear: ' + screenKey);
    return true;
  };
  L.isDirty = function (screenKey) { return !!dirty[screenKey]; };
  L.isEditing = function () { return !!active; };
  L.activeKey = function () { return active ? active.key : null; };

  /* ---------- ключ текущего экрана из SW.ui ---------- */
  L.screenKey = function () {
    var ui = D.ui || {};
    if (ui.v === 'editor') {
      var t = ui.tab || 'main';
      return TAB_KEYS[t] || ('editor-' + t + '-screen');
    }
    return (ui.v || 'list') + '-screen';
  };

  /* ---------- разметка: только opt-in элементы с data-layout-id ---------- */
  function viewEl() {
    return document.getElementById('view') || document.getElementById('app') || document.body;
  }
  function blockEls() {
    var root = viewEl();
    if (!root || !root.querySelectorAll) return [];
    return root.querySelectorAll('[data-layout-id]');
  }
  /* уникальные id размеченных блоков — проверка разметки и лог «layout-ids applied» */
  function markedIds() {
    var els = blockEls(), ids = [], i, id;
    for (i = 0; i < els.length; i++) {
      id = els[i].getAttribute('data-layout-id');
      if (id && ids.indexOf(id) < 0) ids.push(id);
    }
    return ids;
  }

  /* применяет сохранённые координаты; без data-layout-id — безопасный no-op */
  L.apply = function (screenKey) {
    var key = screenKey || L.screenKey();
    var rec = state[key];
    if (!rec) return 0;
    var els = blockEls(), i, el, id, b, s, n = 0;
    for (i = 0; i < els.length; i++) {
      el = els[i];
      id = el.getAttribute('data-layout-id');
      b = rec[id];
      if (!b) continue;
      s = el.style;
      if (b.w != null) s.width = b.w + 'px';
      if (b.h != null) s.height = b.h + 'px';
      if (b.zIndex != null) s.zIndex = String(b.zIndex);
      if (b.x != null || b.y != null) {
        if (!s.position || s.position === 'static') s.position = 'relative';
        s.left = (b.x || 0) + 'px';
        s.top = (b.y || 0) + 'px';
      }
      el.setAttribute('data-ule-applied', '1');
      n++;
    }
    return n;
  };

  /* ---------- откат и сброс внутри сессии правки ----------
     Сравнение снимка со state — каноническое: порядок ключей и полей не важен.
     resetUndo: state возвращается к снимку входа, хранилище НЕ трогается.
     resetDefaults: запись экрана уходит из state и из localStorage, inline-стили,
     выставленные apply(), снимаются — блоки встают по разметке HTML. */
  function canonScreen(rec) {
    var ids = keys(rec || {}).sort(), out = [], i, j, id, b, fk;
    for (i = 0; i < ids.length; i++) {
      id = ids[i]; b = rec[id] || {};
      fk = keys(b).sort();
      out.push(id + '{' + fk.join(',') + '}');
      for (j = 0; j < fk.length; j++) out.push(id + '.' + fk[j] + '=' + String(b[fk[j]]));
    }
    return out.join('|');
  }
  function hasSessionChanges(key) {
    if (!key) return false;
    return canonScreen(state[key]) !== canonScreen(snapshots[key]);
  }
  function dropAppliedInline() {
    var els = blockEls(), i, el, s, n = 0;
    for (i = 0; i < els.length; i++) {
      el = els[i];
      if (!el.getAttribute || el.getAttribute('data-ule-applied') !== '1') continue;
      s = el.style;
      if (s) {
        s.width = ''; s.height = ''; s.zIndex = ''; s.left = ''; s.top = '';
        if (s.position === 'relative') s.position = '';   /* ставил apply() */
      }
      el.removeAttribute('data-ule-applied');
      n++;
    }
    return n;
  }
  L.resetUndo = function () {
    if (!active) { log('reset-undo: режим не включён — безопасный no-op'); return false; }
    var key = active.key;
    if (!hasSessionChanges(key)) { log('reset-undo ' + key + ': правок в сессии нет'); return false; }
    if (snapshots[key] && keys(snapshots[key]).length) state[key] = clone(snapshots[key]);
    else delete state[key];
    delete dirty[key];
    L.apply(key);      /* раскладка на момент входа, как при отмене выхода */
    syncLayer();
    log('reset-undo ' + key);
    return true;
  };
  L.resetDefaults = function () {
    if (!active) { log('reset-default: режим не включён — безопасный no-op'); return false; }
    var key = active.key;
    delete state[key];
    snapshots[key] = {};      /* откатывать больше нечего */
    delete dirty[key];
    dropAppliedInline();      /* снимаем только то, что ставил apply() */
    L.apply(key);             /* записи нет — блоки остаются в разметке HTML */
    if (keys(state).length) L.save();          /* прочие экраны сохраняем */
    else { try { localStorage.removeItem(KEY); } catch (e) { warn('reset-default: localStorage недоступен', e); } }
    syncLayer();
    if (D.toast) D.toast('Настройки сброшены');
    log('reset-default ' + key);
    return true;
  };

  /* ---------- слой режима правки ---------- */
  function injectStyle() {
    if (document.getElementById('ule-style')) return;
    var st = document.createElement('style');
    st.id = 'ule-style';
    st.textContent = [
      /* слой живёт в координатах документа (не viewport-fixed): блоки ниже сгиба
         попадают внутрь слоя, back-жест не уводит страницу */
      '#ule-layer{position:absolute;top:0;left:0;width:100%;z-index:9000;pointer-events:none;}',
      /* в правке блок не тянет за собой прокрутку и свайп-назад */
      'body.ule-on [data-layout-id]{touch-action:none;}',
      /* плашка: сама по себе — только картинка (pointer-events:none). Иначе полоса
         у нижней кромки окна (слой z-index:9000) перехватывает клики по блокам,
         которые под ней оказались, — нижние блоки страницы нельзя ни выделить,
         ни тянуть, ни тянуть за угол. Нажимаются только кнопки: им pointer-events:auto. */
      '#ule-layer .ule-bar{position:fixed;left:50%;bottom:16px;transform:translateX(-50%);display:flex;',
      'gap:8px;align-items:center;padding:8px 12px;border-radius:12px;background:rgba(18,18,22,.92);',
      'color:#f2e7cf;font:13px/1.2 system-ui,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.45);pointer-events:none;}',
      '#ule-layer .ule-lbl{white-space:nowrap;opacity:.85;pointer-events:none;}',
      '#ule-layer .ule-btn{cursor:pointer;pointer-events:auto;padding:6px 10px;border-radius:8px;border:1px solid rgba(255,255,255,.25);',
      'background:none;color:inherit;font:inherit;}',
      '#ule-layer .ule-btn.gold{border-color:#c9a227;background:#c9a227;color:#1b1b1b;font-weight:600;}',
      '#ule-layer .ule-btn[disabled]{opacity:.4;cursor:default;pointer-events:none;}',
      '#ule-layer .ule-tag{position:fixed;border:1px dashed rgba(201,162,39,.85);border-radius:6px;pointer-events:none;}',
      'body.ule-on #view{outline:1px dashed rgba(201,162,39,.35);outline-offset:-2px;}'
    ].join('');
    (document.head || document.documentElement).appendChild(st);
  }

  function buildLayer(key) {
    var host = viewEl();
    var old = document.getElementById(LAYER_ID);
    if (old && old.parentNode) old.parentNode.removeChild(old);

    var layer = document.createElement('div');
    layer.id = LAYER_ID;
    layer.setAttribute('data-ule-screen', key);

    var els = blockEls();
    var bar = document.createElement('div');
    bar.className = 'ule-bar';

    var lbl = document.createElement('span');
    lbl.className = 'ule-lbl';
    lbl.textContent = 'Раскладка: ' + key + ' · блоков ' + els.length;

    var save = document.createElement('button');
    save.type = 'button';
    save.className = 'ule-btn gold';
    save.textContent = 'Сохранить';
    save.onclick = function () { L.exitLayoutEditMode(true); };

    var cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.className = 'ule-btn';
    cancel.textContent = 'Отмена';
    cancel.onclick = function () { L.exitLayoutEditMode(false); };

    /* откат сессии (в памяти) и полный сброс экрана (с хранилищем) */
    var undoR = document.createElement('button');
    undoR.type = 'button';
    undoR.className = 'ule-btn';
    undoR.textContent = 'Отменить';
    undoR.disabled = !hasSessionChanges(key);   /* плашка живёт только в правке */
    undoR.onclick = function () { L.resetUndo(); };

    var resetD = document.createElement('button');
    resetD.type = 'button';
    resetD.className = 'ule-btn';
    resetD.textContent = 'Сбросить настройки';
    resetD.disabled = false;   /* active на первом buildLayer ещё null — плашка и есть правка */
    resetD.onclick = function () { L.resetDefaults(); };

    bar.appendChild(lbl); bar.appendChild(save); bar.appendChild(cancel);
    bar.appendChild(undoR); bar.appendChild(resetD);
    layer.appendChild(bar);

    /* обводим блоки рамкой-мишенью; перетаскивания пока нет */
    var i, el, r, tag;
    for (i = 0; i < els.length; i++) {
      el = els[i];
      r = el.getBoundingClientRect ? el.getBoundingClientRect() : null;
      if (!r) continue;
      tag = document.createElement('div');
      tag.className = 'ule-tag';
      tag.setAttribute('data-ule-for', el.getAttribute('data-layout-id') || ('#' + i));
      tag.style.left = r.left + 'px';
      tag.style.top = r.top + 'px';
      tag.style.width = r.width + 'px';
      tag.style.height = r.height + 'px';
      layer.appendChild(tag);
    }

    if (host) host.appendChild(layer);
    return layer;
  }
  /* ---------- публичный API ---------- */
  L.enterLayoutEditMode = function (screenKey) {
    if (!loaded) L.load();
    var key = screenKey || L.screenKey();
    if (!key || typeof key !== 'string') {
      warn('enter: экран не определён — безопасный no-op');
      return false;
    }
    if (active) {
      if (active.key === key) { log('enter ' + key + ': режим уже активен'); return true; }
      log('enter: переключаю ' + active.key + ' -> ' + key);
      L.exitLayoutEditMode(false);
    }
    if (!viewEl()) { warn('enter ' + key + ': нет контейнера экрана — безопасный no-op'); return false; }
    if (!state[key]) state[key] = {};
    snapshots[key] = clone(state[key]);
    injectStyle();
    active = { key: key, layer: buildLayer(key), count: blockEls().length };
    if (document.body && document.body.classList) document.body.classList.add('ule-on');
    attachDnd();
    var marked = markedIds();
    log('layout-ids applied: ' + marked.length + ' blocks marked' + (marked.length ? ' · ' + marked.join(', ') : ''));
    log('enter ' + key + ' · блоков в разметке: ' + active.count +
      (active.count ? '' : ' (без data-layout-id — пока только каркас слоя)'));
    return true;
  };

  L.exitLayoutEditMode = function (saveChanges) {
    var key = active ? active.key : L.screenKey();
    if (!active) { log('exit ' + key + ': режим не был включён — безопасный no-op'); return false; }
    if (document.body && document.body.classList) document.body.classList.remove('ule-on');
    detachDnd();
    var old = document.getElementById(LAYER_ID);
    if (old && old.parentNode) old.parentNode.removeChild(old);
    active = null;

    if (saveChanges) {
      delete snapshots[key];
      if (!keys(state[key] || {}).length) delete state[key]; /* пустой экран не пишем */
      var ok = L.save();
      L.apply(key);
      log('exit ' + key + ': раскладка сохранена');
      return ok;
    }
    if (snapshots[key]) {
      if (keys(snapshots[key]).length) state[key] = snapshots[key];
      else delete state[key];
      delete snapshots[key];
    }
    delete dirty[key];
    L.apply(key);
    log('exit ' + key + ': изменения отменены');
    return true;
  };

  /* ---------- хук в рендер: точки прикрепления ---------- */
  function afterRender() {
    if (active) {
      var now = L.screenKey();
      if (now !== active.key) {
        log('render: экран ' + now + ', закрываю режим ' + active.key);
        L.exitLayoutEditMode(false);
        return;
      }
      injectStyle();
      active.layer = buildLayer(active.key); /* DOM пересобран — слой пересоздаём */
      active.count = blockEls().length;
      dndRefresh();
      return;
    }
    var key = L.screenKey();
    if (state[key]) L.apply(key);
  }

  L.installRenderHook = function () {
    if (typeof D.render !== 'function') return false;
    if (hooked && D.render === hooked) return true;
    if (D.render.__ule) return false;
    var orig = D.render;
    var wrap = function () {
      var out = orig.apply(this, arguments);
      try { afterRender(); } catch (e) { warn('render hook: ошибка', e); }
      return out;
    };
    wrap.__ule = true;
    wrap.__uleOrig = orig;
    D.render = wrap;
    hooked = wrap;
    log('hook: рендер обёрнут, точка прикрепления готова');
    return true;
  };

  /* =====================================================================
     drag-resize слой: виртуальная проекция блока под курсором.
     Реальные элементы не двигаются до drop: пока идёт жест, рисуем клон
     (opacity .4), после отпускания пишем координаты через L.setBlock()
     и раскладываем все блоки из состояния через L.apply().
     Сетка: SW.layout.gridStep (= config.gridStep), по умолчанию 8px.
     Магниты: SW.layout.config.magnetDist, по умолчанию 10px.
     ===================================================================== */
  var DND_ID = 'ule-dnd';
  var HS = 12;                         /* сторона квадрата-хэндла, px */
  var MIN_W = 140, MIN_H = 44;         /* минимальный размер блока */
  var HANDLES = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
  var CURSOR = {
    nw: 'nwse-resize', se: 'nwse-resize', ne: 'nesw-resize', sw: 'nesw-resize',
    n: 'ns-resize', s: 'ns-resize', e: 'ew-resize', w: 'ew-resize'
  };
  var dnd = null;        /* текущая операция {el,id,mode,dir,base,others,p,moved} */
  var dndBound = false;  /* слушатели навешены */
  var clickGuard = 0;    /* время последнего drop — подавить клик */
  var projEl = null, gvEl = null, ghEl = null;

  function stepSize() {
    var v = num(L.gridStep, num(L.config && L.config.gridStep, 8));
    return v > 0 ? v : 8;
  }
  function magnetSize() {
    var v = num(L.config && L.config.magnetDist, 10);
    return v > 0 ? v : 0;
  }
  function snapVal(v, st) { return Math.round(v / st) * st; }

  function injectDndStyle() {
    if (document.getElementById('ule-dnd-style')) return;
    var st = document.createElement('style');
    st.id = 'ule-dnd-style';
    st.textContent = [
      '#ule-dnd{position:fixed;left:0;top:0;right:0;bottom:0;z-index:9600;pointer-events:none;}',
      '#ule-dnd .ule-proj{position:fixed;display:none;opacity:.4;box-sizing:border-box;pointer-events:none;',
      'border:1px solid #c9a227;border-radius:6px;background:rgba(201,162,39,.18);}',
      '#ule-dnd .ule-proj.on{display:block;}',
      '#ule-dnd .ule-proj-lbl{position:absolute;right:2px;bottom:2px;font:10px/1.2 system-ui,sans-serif;',
      'color:#f2e7cf;background:rgba(18,18,22,.78);padding:1px 4px;border-radius:4px;white-space:nowrap;}',
      '#ule-dnd .ule-guide{position:fixed;display:none;background:rgba(201,162,39,.6);pointer-events:none;}',
      '#ule-dnd .ule-guide.on{display:block;}',
      '#ule-dnd .ule-guide.v{width:1px;top:0;bottom:0;}',
      '#ule-dnd .ule-guide.h{height:1px;left:0;right:0;}',
      '#ule-dnd .ule-hs{position:absolute;left:0;top:0;right:0;bottom:0;}',
      '#ule-dnd .ule-h{position:absolute;pointer-events:auto;background:rgba(201,162,39,.9);',
      'border:1px solid #1b1b1b;border-radius:3px;box-sizing:border-box;touch-action:none;}',
      'body.ule-drag,body.ule-drag *{cursor:move !important;-webkit-user-select:none;user-select:none;}'
    ].join('');
    (document.head || document.documentElement).appendChild(st);
  }

  function ensureRoot() {
    injectDndStyle();
    var root = document.getElementById(DND_ID), hs, sp;
    if (!root) {
      root = document.createElement('div');
      root.id = DND_ID;
      (document.body || document.documentElement).appendChild(root);
    }
    projEl = root.querySelector('.ule-proj');
    if (!projEl) {
      projEl = document.createElement('div');
      projEl.className = 'ule-proj';
      sp = document.createElement('span');
      sp.className = 'ule-proj-lbl';
      projEl.appendChild(sp);
      root.appendChild(projEl);
    }
    gvEl = root.querySelector('.ule-guide.v');
    if (!gvEl) { gvEl = document.createElement('div'); gvEl.className = 'ule-guide v'; root.appendChild(gvEl); }
    ghEl = root.querySelector('.ule-guide.h');
    if (!ghEl) { ghEl = document.createElement('div'); ghEl.className = 'ule-guide h'; root.appendChild(ghEl); }
    hs = root.querySelector('.ule-hs');
    if (!hs) { hs = document.createElement('div'); hs.className = 'ule-hs'; root.appendChild(hs); }
    return root;
  }
  /* ---------- геометрия: сетка и магниты ---------- */
  function handlePos(dir, r) {
    var l = 0.5, t = 0.5;
    if (dir.indexOf('w') >= 0) l = 0; else if (dir.indexOf('e') >= 0) l = 1;
    if (dir.indexOf('n') >= 0) t = 0; else if (dir.indexOf('s') >= 0) t = 1;
    return { x: r.left + r.width * l, y: r.top + r.height * t };
  }
  function elById(id) {
    var els = blockEls(), i;
    for (i = 0; i < els.length; i++) if (els[i].getAttribute('data-layout-id') === id) return els[i];
    return null;
  }
  /* прямоугольники всех блоков, кроме перетаскиваемого + контейнер экрана */
  function collectOthers(skipEl) {
    var out = [], els = blockEls(), i, el, r, hr;
    var host = viewEl();
    hr = host && host.getBoundingClientRect ? host.getBoundingClientRect() : null;
    if (hr) out.push({ left: hr.left, top: hr.top, right: hr.right, bottom: hr.bottom,
      cx: hr.left + hr.width / 2, cy: hr.top + hr.height / 2 });
    for (i = 0; i < els.length; i++) {
      el = els[i];
      if (el === skipEl) continue;
      r = el.getBoundingClientRect ? el.getBoundingClientRect() : null;
      if (!r || (!r.width && !r.height)) continue;
      out.push({ left: r.left, top: r.top, right: r.right, bottom: r.bottom,
        cx: r.left + r.width / 2, cy: r.top + r.height / 2 });
    }
    return out;
  }
  /* ближайшее выравнивание по оси: массив «моих» рёбер -> рёбра других блоков */
  function nearest(edges, axis, md, others) {
    var best = null, i, j, k, e, o, list, d;
    for (i = 0; i < edges.length; i++) {
      e = edges[i];
      for (j = 0; j < others.length; j++) {
        o = others[j];
        list = axis === 'x' ? [o.left, o.right] : [o.top, o.bottom];
        for (k = 0; k < 2; k++) {
          d = list[k] - e;
          if (Math.abs(d) <= md && (!best || Math.abs(d) < Math.abs(best.d))) best = { d: d, at: list[k] };
        }
      }
    }
    return best;
  }
  /* base: текущие смещения из state + реальный прямоугольник элемента */
  function baseOf(el, id) {
    var b = L.block(L.activeKey(), id) || {}, r = el.getBoundingClientRect();
    return {
      x: num(b.x, 0), y: num(b.y, 0),
      w: num(b.w, Math.round(r.width)), h: num(b.h, Math.round(r.height)),
      wNull: (b.w == null), hNull: (b.h == null),
      rect: { left: r.left, top: r.top, width: r.width, height: r.height }
    };
  }
  /* предсказание прямоугольника при перемещении: сетка, затем магниты */
  function projectMove(dx, dy) {
    var b = dnd.base, st = stepSize(), md = magnetSize(), m;
    var nx = snapVal(b.x + dx, st), ny = snapVal(b.y + dy, st);
    var w = b.w, h = b.h;
    var left = b.rect.left + (nx - b.x), top = b.rect.top + (ny - b.y);
    var gx = null, gy = null;
    if (md > 0) {
      m = nearest([left, left + w], 'x', md, dnd.others);
      if (m) { nx += m.d; left += m.d; gx = m.at; }
      m = nearest([top, top + h], 'y', md, dnd.others);
      if (m) { ny += m.d; top += m.d; gy = m.at; }
    }
    return { x: nx, y: ny, w: w, h: h, left: left, top: top, gx: gx, gy: gy };
  }
  /* предсказание прямоугольника при ресайзе: тащим только один угол/сторону */
  function projectResize(dx, dy) {
    var b = dnd.base, dir = dnd.dir, st = stepSize(), md = magnetSize(), m;
    var x = b.x, y = b.y, w = b.w, h = b.h, left, top, gx = null, gy = null;
    if (dir.indexOf('e') >= 0) w = snapVal(b.w + dx, st);
    if (dir.indexOf('w') >= 0) w = snapVal(b.w - dx, st);
    if (dir.indexOf('s') >= 0) h = snapVal(b.h + dy, st);
    if (dir.indexOf('n') >= 0) h = snapVal(b.h - dy, st);
    if (w < MIN_W) w = MIN_W;
    if (h < MIN_H) h = MIN_H;
    if (dir.indexOf('w') >= 0) x = b.x + (b.w - w);   /* правый край на месте */
    if (dir.indexOf('n') >= 0) y = b.y + (b.h - h);   /* нижний край на месте */
    left = b.rect.left + (x - b.x);
    top = b.rect.top + (y - b.y);
    if (md > 0) {
      if (dir.indexOf('e') >= 0) {
        m = nearest([left + w], 'x', md, dnd.others);
        if (m && w + m.d >= MIN_W) { w += m.d; gx = m.at; }
      } else if (dir.indexOf('w') >= 0) {
        m = nearest([left], 'x', md, dnd.others);
        if (m && w - m.d >= MIN_W) { w -= m.d; x += m.d; left += m.d; gx = m.at; }
      }
      if (dir.indexOf('s') >= 0) {
        m = nearest([top + h], 'y', md, dnd.others);
        if (m && h + m.d >= MIN_H) { h += m.d; gy = m.at; }
      } else if (dir.indexOf('n') >= 0) {
        m = nearest([top], 'y', md, dnd.others);
        if (m && h - m.d >= MIN_H) { h -= m.d; y += m.d; top += m.d; gy = m.at; }
      }
    }
    return { x: x, y: y, w: w, h: h, left: left, top: top, gx: gx, gy: gy };
  }
  /* ---------- отрисовка проекции и направляющих ---------- */
  function paint() {
    var p = dnd && dnd.p;
    if (!projEl || !p) return;
    projEl.classList.add('on');
    projEl.style.left = p.left + 'px';
    projEl.style.top = p.top + 'px';
    projEl.style.width = p.w + 'px';
    projEl.style.height = p.h + 'px';
    var lbl = projEl.querySelector('.ule-proj-lbl');
    if (lbl) lbl.textContent = Math.round(p.w) + '×' + Math.round(p.h) + ' · ' + Math.round(p.x) + ',' + Math.round(p.y);
    if (gvEl) {
      if (p.gx == null) gvEl.classList.remove('on');
      else { gvEl.classList.add('on'); gvEl.style.left = Math.round(p.gx) + 'px'; }
    }
    if (ghEl) {
      if (p.gy == null) ghEl.classList.remove('on');
      else { ghEl.classList.add('on'); ghEl.style.top = Math.round(p.gy) + 'px'; }
    }
  }
  function hideProj() {
    if (projEl) projEl.classList.remove('on');
    if (gvEl) gvEl.classList.remove('on');
    if (ghEl) ghEl.classList.remove('on');
  }

  /* ---------- жизненный цикл жеста ---------- */
  function beginOperation(el, id, mode, dir, e) {
    var b = baseOf(el, id), hs;
    dnd = {
      el: el, id: id, mode: mode, dir: dir, base: b, moved: false,
      startX: e.clientX, startY: e.clientY,
      others: collectOthers(el),
      p: { x: b.x, y: b.y, w: b.w, h: b.h, left: b.rect.left, top: b.rect.top, gx: null, gy: null }
    };
    ensureRoot();
    hs = document.querySelector('#' + DND_ID + ' .ule-hs');
    if (hs) hs.style.display = 'none';
    if (document.body && document.body.classList) document.body.classList.add('ule-drag');
    paint();
  }

  function endOperation() {
    var hs;
    dnd = null;
    hideProj();
    if (document.body && document.body.classList) document.body.classList.remove('ule-drag');
    hs = document.querySelector('#' + DND_ID + ' .ule-hs');
    if (hs) hs.style.display = '';
    dndRefresh();
  }

  /* пересобрать теги-рамки и хэндлы по фактическим позициям из state */
  function syncLayer() {
    if (!active) return;
    active.layer = buildLayer(active.key);
    active.count = blockEls().length;
    dndRefresh();
  }

  /* ESC: состояние до drop не менялось — блоки просто возвращаются к state */
  function cancelOperation() {
    if (!dnd) return false;
    var key = L.activeKey(), id = dnd.id;
    endOperation();
    if (key) { L.apply(key); syncLayer(); }
    log('dnd: отмена · ' + id);
    return true;
  }
  /* ---------- хэндлы ресайза поверх блоков ---------- */
  function dndRefresh() {
    if (!active) return;
    var root = ensureRoot(), hs = root.querySelector('.ule-hs');
    if (!hs) return;
    if (dnd) { hs.style.display = 'none'; return; }   /* во время жеста хэндлы прячем */
    hs.style.display = '';
    while (hs.firstChild) hs.removeChild(hs.firstChild);
    var els = blockEls(), i, el, r, id, j, d, p, h;
    for (i = 0; i < els.length; i++) {
      el = els[i];
      id = el.getAttribute('data-layout-id');
      if (!id) continue;
      r = el.getBoundingClientRect ? el.getBoundingClientRect() : null;
      if (!r || (!r.width && !r.height)) continue;
      for (j = 0; j < HANDLES.length; j++) {
        d = HANDLES[j];
        p = handlePos(d, r);
        h = document.createElement('div');
        h.className = 'ule-h';
        h.setAttribute('data-ule-block', id);
        h.setAttribute('data-ule-dir', d);
        h.style.left = (p.x - HS / 2) + 'px';
        h.style.top = (p.y - HS / 2) + 'px';
        h.style.width = HS + 'px';
        h.style.height = HS + 'px';
        h.style.cursor = CURSOR[d] || 'nwse-resize';
        hs.appendChild(h);
      }
    }
  }
  /* ---------- слушатели ---------- */
  function onDown(e) {
    if (!active || !L.isEditing()) return;
    if (e.button != null && e.button !== 0) return;
    var t = e.target, hs, blk, id, el;
    if (!t || !t.closest) return;
    hs = t.closest('.ule-h');
    if (hs) {
      id = hs.getAttribute('data-ule-block') || '';
      el = elById(id);
      if (!el) return;
      e.preventDefault(); e.stopPropagation();
      beginOperation(el, id, 'resize', hs.getAttribute('data-ule-dir') || 'se', e);
      return;
    }
    blk = t.closest('[data-layout-id]');
    if (!blk) return;
    id = blk.getAttribute('data-layout-id');
    if (!id) return;
    e.preventDefault(); e.stopPropagation();   /* блок не должен сработать как кнопка */
    beginOperation(blk, id, 'move', '', e);
  }

  function onMove(e) {
    if (!dnd) return;
    var dx = e.clientX - dnd.startX, dy = e.clientY - dnd.startY;
    if (!dnd.moved && Math.abs(dx) + Math.abs(dy) < 3) return;   /* клик без смещения */
    dnd.moved = true;
    dnd.p = dnd.mode === 'resize' ? projectResize(dx, dy) : projectMove(dx, dy);
    if (e.cancelable) e.preventDefault();
    paint();
  }

  function onUp() {
    if (!dnd) return;
    var op = dnd, key = L.activeKey(), p, patch, b;
    if (!op.moved) { endOperation(); return; }   /* без смещения state не трогаем */
    p = op.p;
    patch = { x: Math.round(p.x), y: Math.round(p.y) };
    if (op.mode === 'resize' || !op.base.wNull) patch.w = Math.round(p.w);
    if (op.mode === 'resize' || !op.base.hNull) patch.h = Math.round(p.h);
    endOperation();
    if (!key) return;
    b = L.setBlock(key, op.id, patch);
    if (!b) { warn('dnd: setBlock отклонён для ' + op.id); return; }
    L.apply(key);                 /* все блоки получают координаты из state */
    clickGuard = Date.now();
    syncLayer();                  /* рамки и хэндлы — по новым позициям */
  }

  function onKey(e) {
    if (!active) return;
    if (e.key !== 'Escape' && e.keyCode !== 27) return;
    e.preventDefault(); e.stopPropagation();
    if (dnd) { cancelOperation(); return; }
    L.exitLayoutEditMode(false);   /* снимок экрана восстанавливает exit */
  }

  /* в режиме правки клик по блоку не должен запускать логику экрана */
  function onClickGuard(e) {
    if (!active) return;
    var t = e.target;
    if (clickGuard && Date.now() - clickGuard < 400) {
      clickGuard = 0;
      e.preventDefault(); e.stopPropagation();
      return;
    }
    if (t && t.closest && t.closest('[data-layout-id]')) { e.preventDefault(); e.stopPropagation(); }
  }
  function onNativeDrag(e) { if (active) e.preventDefault(); }
  /* ---------- подключение слоя к режиму правки ---------- */
  function attachDnd() {
    if (dndBound) { dndRefresh(); return; }
    dndBound = true;
    document.addEventListener('pointerdown', onDown, true);
    document.addEventListener('keydown', onKey, true);
    document.addEventListener('click', onClickGuard, true);
    document.addEventListener('dragstart', onNativeDrag, true);
    window.addEventListener('pointermove', onMove, true);
    window.addEventListener('pointerup', onUp, true);
    window.addEventListener('pointercancel', onUp, true);
    window.addEventListener('resize', dndRefresh);
    window.addEventListener('scroll', dndRefresh, true);
    dndRefresh();
    log('dnd: слой перетаскивания подключён (grid ' + stepSize() + 'px, магнит ' + magnetSize() + 'px)');
  }

  function detachDnd() {
    var root = document.getElementById(DND_ID);
    if (dndBound) {
      dndBound = false;
      document.removeEventListener('pointerdown', onDown, true);
      document.removeEventListener('keydown', onKey, true);
      document.removeEventListener('click', onClickGuard, true);
      document.removeEventListener('dragstart', onNativeDrag, true);
      window.removeEventListener('pointermove', onMove, true);
      window.removeEventListener('pointerup', onUp, true);
      window.removeEventListener('pointercancel', onUp, true);
      window.removeEventListener('resize', dndRefresh);
      window.removeEventListener('scroll', dndRefresh, true);
      log('dnd: слой перетаскивания отключён');
    }
    dnd = null;
    clickGuard = 0;
    hideProj();
    if (root && root.parentNode) root.parentNode.removeChild(root);
    projEl = gvEl = ghEl = null;
    if (document.body && document.body.classList) document.body.classList.remove('ule-drag');
  }

  /* =====================================================================
     ULE-3 · НАСТРОЙКИ, ГРУППА, СИНХРОННОСТЬ СО СКРОЛЛОМ (appended).
     Существующие функции (beginOperation/onMove/onUp/projectMove/
     projectResize/buildLayer/apply/load/save) НЕ правятся: блок подменяет
     ЛОКАЛЬНЫЕ биндинги уже объявленных функций (stepSize, magnetSize,
     paint, dndRefresh, syncLayer, L.apply, L.enter/exitLayoutEditMode)
     после их объявления и до первого вызова.
     Слой остаётся viewport-anchored: вся геометрия редактора — это
     getBoundingClientRect/клиентские координаты, поэтому «покрытие всей
     страницы» реализовано сеткой на всю высоту документа (#ule3-page) и
     компенсацией прокрутки в жесте, а не сменой position у #ule-layer.
     ===================================================================== */
  (function () {
    'use strict';
    var CFG_KEY = 'sw.ui.layout.cfg.v1';
    var CFG = { grid: true, step: 8, magnet: true, dist: 10, guides: true };
    var MINW = 40, MINH = 28;
    var SEL = [];              /* выделенные data-layout-id */
    var G = null;              /* текущий групповой жест */
    var panelOpen = false;
    var lastPtr = { x: 0, y: 0 };
    var lastScroll = { x: 0, y: 0 };

    function scX() { return window.pageXOffset || window.scrollX || 0; }
    function scY() { return window.pageYOffset || window.scrollY || 0; }

    /* ---------- настройки: сетка / магниты / направляющие ---------- */
    function cfgApply() {
      L.config.gridStep = CFG.grid ? CFG.step : 8;
      L.config.magnetDist = CFG.magnet ? CFG.dist : 0;
      L.config.gridOn = CFG.grid;
      L.config.magnetOn = CFG.magnet;
      L.config.guides = CFG.guides;
    }
    function cfgLoad() {
      var o = null;
      try { o = JSON.parse(localStorage.getItem(CFG_KEY) || 'null'); } catch (e) { o = null; }
      if (o && typeof o === 'object') {
        if (typeof o.grid === 'boolean') CFG.grid = o.grid;
        if (typeof o.magnet === 'boolean') CFG.magnet = o.magnet;
        if (typeof o.guides === 'boolean') CFG.guides = o.guides;
        CFG.step = Math.max(1, Math.min(64, num(o.step, 8)));
        CFG.dist = Math.max(0, Math.min(80, num(o.dist, 10)));
      }
      cfgApply();
      log('ule3: настройки на входе ' + JSON.stringify(CFG));
    }
    function cfgSave() {
      cfgApply();
      try { localStorage.setItem(CFG_KEY, JSON.stringify(CFG)); }
      catch (e) { warn('ule3: настройки не сохранены', e); }
      log('ule3: настройки → grid=' + CFG.grid + ' step=' + CFG.step +
        ' magnet=' + CFG.magnet + ' dist=' + CFG.dist + ' guides=' + CFG.guides);
      syncPage();
    }

    /* ---------- подмена шага сетки и радиуса магнита ---------- */
    stepSize = function () { return CFG.grid ? Math.max(1, Math.round(CFG.step)) : 1; };
    magnetSize = function () { return CFG.magnet ? Math.max(0, Math.round(CFG.dist)) : 0; };

    /* ---------- направляющие гасятся поверх живого paint ---------- */
    var _paint = paint;
    paint = function () {
      var r = _paint.apply(null, arguments);
      if (!CFG.guides) {
        if (gvEl) gvEl.classList.remove('on');
        if (ghEl) ghEl.classList.remove('on');
      }
      return r;
    };

    /* ---------- стили блока ---------- */
    function injectSelStyle() {
      if (document.getElementById('ule3-style')) return;
      var st = document.createElement('style');
      st.id = 'ule3-style';
      st.textContent = [
        '#ule3-page{position:absolute;left:0;top:0;width:100%;pointer-events:none;display:none;background-color:rgba(233,171,52,.03);',
        'background-image:linear-gradient(to right,rgba(233,171,52,.07) 1px,transparent 1px),',
        'linear-gradient(to bottom,rgba(233,171,52,.07) 1px,transparent 1px);}',
        '#ule3-page.on{display:block;}',
        '#ule3-sel{position:absolute;inset:0;pointer-events:none;}',
        '#ule3-sel .ule3-box{position:absolute;box-sizing:border-box;border:2px dashed rgba(233,171,52,.95);',
        'border-radius:6px;pointer-events:auto;cursor:move;touch-action:none;}',
        '#ule3-sel .ule3-lbl{position:absolute;top:-19px;left:0;pointer-events:none;font:11px/1.4 system-ui,sans-serif;',
        'color:#f2e7cf;background:rgba(18,18,22,.88);padding:0 6px;border-radius:4px;white-space:nowrap;}',
        '#ule3-sel .ule3-h{position:absolute;width:12px;height:12px;margin:-6px 0 0 -6px;background:#e9ab34;',
        'border:1px solid #2a2010;border-radius:2px;pointer-events:auto;}',
        '#ule3-sel .ule3-g{position:absolute;pointer-events:none;display:none;}',
        '#ule3-sel .ule3-gv{top:0;bottom:0;width:0;border-left:1px dashed rgba(120,220,255,.95);}',
        '#ule3-sel .ule3-gh{left:0;right:0;height:0;border-top:1px dashed rgba(120,220,255,.95);}',
        '#ule3-sel .ule3-g.on{display:block;}',
        '.ule3-pick{outline:2px solid rgba(233,171,52,.6)!important;outline-offset:2px;}',
        '#ule3-cfg{position:fixed;right:14px;bottom:70px;width:236px;display:none;z-index:9030;',
        'pointer-events:auto;background:rgba(18,18,22,.95);color:#f2e7cf;border-radius:12px;',
        'padding:10px 12px;font:12.5px/1.5 system-ui,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.5);}',
        '#ule3-cfg.on{display:block;}',
        '#ule3-cfg .r{display:flex;align-items:center;gap:6px;margin:4px 0;}',
        '#ule3-cfg .r input[type=number]{width:56px;background:#0e0e12;color:#f2e7cf;',
        'border:1px solid rgba(233,171,52,.5);border-radius:6px;padding:2px 4px;}',
        '#ule3-cfg .t{font-size:11px;letter-spacing:1px;text-transform:uppercase;color:#c9a227;margin-bottom:6px;}',
        '#ule3-cfg .hint{font-size:11px;color:#9d958a;margin-top:6px;line-height:1.35;}'
      ].join('');
      (document.head || document.documentElement).appendChild(st);
    }
    /* ---------- сетка на всю высоту документа (визуальное покрытие страницы) ---------- */
    function layerRoot() {
      var root = null;
      if (L.isEditing()) { try { root = ensureRoot(); } catch (e) { root = null; } }
      return root || document.getElementById(DND_ID) || document.getElementById(LAYER_ID);
    }
    function pageEl() {
      var root = layerRoot();
      if (!root) return null;
      var pg = root.querySelector('#ule3-page');
      if (!pg) {
        pg = document.createElement('div');
        pg.id = 'ule3-page';
        root.appendChild(pg);
      }
      return pg;
    }
    /* компенсация прокрутки для fixed-детей слоя: transform предка делает слой
       их containing block, поэтому сами они больше не «прилипают» к окну */
    function syncFixedChildren(root, y) {
      var ih = window.innerHeight || (document.documentElement ? document.documentElement.clientHeight : 0) || 0;
      var bar, cfg, tags, i, r, tr, dy;
      /* fixed-дети слоя становятся absolute только когда у слоя есть transform.
         Поэтому сдвиг считаем от ФАКТИЧЕСКОЙ позиции слоя в окне (rect.top), а не
         от предположения «слой прижат к верхней кромке документа»: при верном
         положении слоя результат совпадает со старым (y + ih), при съехавшем —
         плашка всё равно остаётся у нижней кромки окна, а не висит над блоками. */
      r = root.getBoundingClientRect ? root.getBoundingClientRect() : null;
      tr = root.style ? root.style.transform : '';
      dy = (tr && tr !== 'none' && r) ? (ih - r.top) : 0;
      /* плашка редактора — у нижней кромки окна (CSS bottom:16px + свой сдвиг) */
      bar = root.querySelector('.ule-bar');
      if (bar) bar.style.transform = 'translateX(-50%) translateY(' + dy + 'px)';
      /* панель настроек сетки — над плашкой (CSS bottom:70px) */
      cfg = root.querySelector('#ule3-cfg');
      if (cfg) cfg.style.transform = 'translateY(' + dy + 'px)';
      /* метки блоков — в клиентских координатах, снятых при сборке слоя */
      tags = root.querySelectorAll('.ule-tag');
      for (i = 0; i < tags.length; i++) tags[i].style.transform = 'translateY(' + y + 'px)';
    }
    function syncPage() {
      var pg = pageEl();
      var y = scY();
      var de = document.documentElement;
      var h = Math.max(de.scrollHeight || 0, document.body ? document.body.scrollHeight : 0, window.innerHeight || 0);
      /* слой — absolute в координатах документа; двигаем ТОЛЬКО transform'ом:
         композитится без пересчёта макета, top остаётся 0 (CSS #ule-layer) */
      /* высоту слою НЕ задаём: иначе absolute-слой ниже начала окна раздувает
         scrollHeight страницы на величину прокрутки (петля «страница растёт») */
      var root = document.getElementById(LAYER_ID);
      if (root) {
        root.style.transform = 'translateY(' + (-y) + 'px)';
        syncFixedChildren(root, y);
      } else {
        warn('ule3: syncPage — слой #' + LAYER_ID + ' не найден, сетка не переставлена');
      }
      if (!pg) { log('ule3: сетка не построена — нет слоя #ule-layer'); return; }
      /* сетка внутри трансформированного слоя живёт в координатах документа
         (top:0) и едет вместе с контейнером; в постороннем (нетрансформированном)
         слое компенсируем прокрутку, иначе она уезжает от страницы */
      pg.style.top = (root && pg.parentNode === root) ? '0px' : (-y) + 'px';
      if (pg.__uleH !== h) {
        pg.__uleH = h;
        log('ule3: слой/сетка синхронизированы · высота документа ' + h + 'px · scrollY=' + scY());
      }
      pg.style.height = h + 'px';
      pg.style.backgroundSize = stepSize() + 'px ' + stepSize() + 'px';
      if (CFG.guides && L.isEditing()) pg.classList.add('on');
      else pg.classList.remove('on');
    }

    /* ---------- скролл: слой едет за контентом одним transform'ом ----------
       transform композитится на отдельном слое (без layout thrashing), поэтому
       нативный window.scroll не пересобирает макет. fixed-детей слоя
       (.ule-bar, #ule3-cfg, .ule-tag) трансформированный предок делает
       absolute-относительными — их сдвиг компенсируется в syncFixedChildren.
       Сетка/выделение/жесты живут в #ule-dnd, их трансформация не касается. */
    function syncLayerScroll() {
      var root = document.getElementById(LAYER_ID);
      if (!root) return;                 /* вне правки слоя нет — синхронизировать нечего */
      var y = scY();
      root.style.transform = 'translateY(' + (-y) + 'px)';
      syncFixedChildren(root, y);
    }

    /* ---------- панель настроек в панели редактора ---------- */
    function barEl() {
      var layer = document.getElementById(LAYER_ID);
      return layer ? layer.querySelector('.ule-bar') : null;
    }
    function syncPanel() {
      var p = document.getElementById('ule3-cfg');
      if (!p) return;
      var q = function (k) { return p.querySelector('[data-ule3="' + k + '"]'); };
      var g = q('grid'), s = q('step'), m = q('magnet'), d = q('dist'), gd = q('guides');
      if (g) g.checked = !!CFG.grid;
      if (m) m.checked = !!CFG.magnet;
      if (gd) gd.checked = !!CFG.guides;
      if (s) { s.value = CFG.step; s.disabled = !CFG.grid; }
      if (d) { d.value = CFG.dist; d.disabled = !CFG.magnet; }
    }
    function onCfgChange(e) {
      var t = e.target, k;
      if (!t || !t.getAttribute) return;
      k = t.getAttribute('data-ule3');
      if (!k) return;
      if (k === 'grid') CFG.grid = !!t.checked;
      else if (k === 'magnet') CFG.magnet = !!t.checked;
      else if (k === 'guides') CFG.guides = !!t.checked;
      else if (k === 'step') CFG.step = Math.max(1, Math.min(64, Math.round(num(t.value, 8))));
      else if (k === 'dist') CFG.dist = Math.max(0, Math.min(80, Math.round(num(t.value, 10))));
      else return;
      cfgSave();
      syncPanel();
      if (k !== 'grid' && k !== 'magnet') {
        try { dndRefresh(); } catch (err) { warn('ule3: пересчёт после настройки', err); }
      }
    }
    function ensurePanel() {
      var layer = document.getElementById(LAYER_ID);
      if (!layer) return null;
      var p = layer.querySelector('#ule3-cfg');
      if (p) {
        if (panelOpen) p.classList.add('on'); else p.classList.remove('on');
        return p;
      }
      p = document.createElement('div');
      p.id = 'ule3-cfg';
      p.innerHTML = [
        '<div class="t">Сетка и привязки</div>',
        '<div class="r"><input type="checkbox" data-ule3="grid"><span>Привязка к сетке</span>',
        '<input type="number" min="1" max="64" step="1" data-ule3="step" title="шаг, px"></div>',
        '<div class="r"><input type="checkbox" data-ule3="magnet"><span>Магниты</span>',
        '<input type="number" min="0" max="80" step="1" data-ule3="dist" title="радиус, px"></div>',
        '<div class="r"><input type="checkbox" data-ule3="guides"><span>Направляющие и сетка</span></div>',
        '<div class="hint">Shift+клик или Ctrl+клик — добавить блок в группу. Группа двигается за общий бокс и масштабируется его ручками.</div>'
      ].join('');
      layer.appendChild(p);
      p.addEventListener('change', onCfgChange, false);
      p.addEventListener('input', onCfgChange, false);
      p.addEventListener('pointerdown', function (e) { e.stopPropagation(); }, true);
      syncPanel();
      if (panelOpen) p.classList.add('on');
      return p;
    }
    function togglePanel(force) {
      panelOpen = (force == null) ? !panelOpen : !!force;
      var p = ensurePanel();
      if (!p) { warn('ule3: панель настроек недоступна вне режима правки'); return; }
      if (panelOpen) { p.classList.add('on'); syncPanel(); } else p.classList.remove('on');
      log('ule3: панель настроек ' + (panelOpen ? 'открыта' : 'закрыта'));
    }
    function ensureBar() {
      injectSelStyle();
      var bar = barEl();
      if (bar && !bar.querySelector('[data-ule3-gear]')) {
        var b = document.createElement('button');
        b.className = 'ule-btn';
        b.setAttribute('data-ule3-gear', '1');
        b.title = 'Настройки сетки, магнитов и направляющих';
        b.textContent = '⚙';
        b.onclick = function (e) { e.preventDefault(); e.stopPropagation(); togglePanel(); };
        bar.insertBefore(b, bar.firstChild);
        log('ule3: шестерня настроек добавлена в панель редактора');
      }
      ensurePanel();
      syncPage();
    }
    /* ---------- выделение: пометка и общий бокс ---------- */
    function markSel() {
      var i, el;
      for (i = 0; i < SEL.length; i++) {
        el = elById(SEL[i]);
        if (el && el.classList) el.classList.add('ule3-pick');
      }
    }
    function unmarkAll() {
      var els = blockEls(), i;
      for (i = 0; i < els.length; i++) if (els[i].classList) els[i].classList.remove('ule3-pick');
    }
    function selEls() {
      var out = [], i, el;
      for (i = 0; i < SEL.length; i++) { el = elById(SEL[i]); if (el) out.push(el); }
      return out;
    }
    function unionRect(els) {
      var i, r, l = Infinity, t = Infinity, rr = -Infinity, b = -Infinity, has = false;
      for (i = 0; i < els.length; i++) {
        r = els[i].getBoundingClientRect ? els[i].getBoundingClientRect() : null;
        if (!r || (!r.width && !r.height)) continue;
        has = true;
        if (r.left < l) l = r.left;
        if (r.top < t) t = r.top;
        if (r.left + r.width > rr) rr = r.left + r.width;
        if (r.top + r.height > b) b = r.top + r.height;
      }
      return has ? { left: l, top: t, width: rr - l, height: b - t } : null;
    }

    var GD = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
    var GCUR = {
      nw: 'nwse-resize', n: 'ns-resize', ne: 'nesw-resize', e: 'ew-resize',
      se: 'nwse-resize', s: 'ns-resize', sw: 'nesw-resize', w: 'ew-resize'
    };

    function selCont() {
      var root = layerRoot();
      if (!root) return null;
      var c = root.querySelector('#ule3-sel');
      if (c) return c;
      c = document.createElement('div');
      c.id = 'ule3-sel';
      c.style.display = 'none';
      var box = document.createElement('div');
      box.className = 'ule3-box';
      box.setAttribute('data-ule3-box', '1');
      var lbl = document.createElement('div');
      lbl.className = 'ule3-lbl';
      box.appendChild(lbl);
      var i, h;
      for (i = 0; i < GD.length; i++) {
        h = document.createElement('div');
        h.className = 'ule3-h';
        h.setAttribute('data-ule3-gdir', GD[i]);
        h.style.setProperty('cursor', GCUR[GD[i]], 'important');
        box.appendChild(h);
      }
      c.appendChild(box);
      var gv = document.createElement('div'); gv.className = 'ule3-g ule3-gv'; c.appendChild(gv);
      var gh = document.createElement('div'); gh.className = 'ule3-g ule3-gh'; c.appendChild(gh);
      root.appendChild(c);
      return c;
    }
    function placeHandles(box, rect) {
      var hs = box.querySelectorAll('.ule3-h'), i, d, x, y;
      var cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
      for (i = 0; i < hs.length; i++) {
        d = hs[i].getAttribute('data-ule3-gdir');
        x = d.indexOf('w') >= 0 ? rect.left : d.indexOf('e') >= 0 ? rect.left + rect.width : cx;
        y = d.indexOf('n') >= 0 ? rect.top : d.indexOf('s') >= 0 ? rect.top + rect.height : cy;
        hs[i].style.left = (x - rect.left) + 'px';
        hs[i].style.top = (y - rect.top) + 'px';
      }
    }
    function paintSel() {
      var c = document.getElementById('ule3-sel');
      var live = L.isEditing() && SEL.length > 1;
      if (!live) {
        if (c) c.style.display = 'none';
        if (!L.isEditing()) unmarkAll();
        return;
      }
      c = selCont();
      if (!c) return;
      var rect = (G && G.p && G.p.rect) ? G.p.rect : unionRect(selEls());
      if (!rect) { c.style.display = 'none'; return; }
      c.style.display = 'block';
      var box = c.querySelector('.ule3-box');
      box.style.left = Math.round(rect.left) + 'px';
      box.style.top = Math.round(rect.top) + 'px';
      box.style.width = Math.max(1, Math.round(rect.width)) + 'px';
      box.style.height = Math.max(1, Math.round(rect.height)) + 'px';
      var lbl = box.querySelector('.ule3-lbl');
      if (lbl) lbl.textContent = 'группа ' + SEL.length + ' · ' + Math.round(rect.width) + '×' + Math.round(rect.height);
      placeHandles(box, rect);
      var gv = c.querySelector('.ule3-gv'), gh = c.querySelector('.ule3-gh');
      var gx = (G && G.gx != null) ? G.gx : null, gy = (G && G.gy != null) ? G.gy : null;
      if (CFG.guides && gx != null && gv) { gv.classList.add('on'); gv.style.left = Math.round(gx) + 'px'; }
      else if (gv) gv.classList.remove('on');
      if (CFG.guides && gy != null && gh) { gh.classList.add('on'); gh.style.top = Math.round(gy) + 'px'; }
      else if (gh) gh.classList.remove('on');
      markSel();
    }

    function toggleSel(id) {
      var i = SEL.indexOf(id), on;
      if (i < 0) { SEL.push(id); on = true; } else { SEL.splice(i, 1); on = false; }
      log('ule3: блок ' + id + (on ? ' добавлен в группу' : ' убран из группы') +
        ' · в группе ' + SEL.length + (SEL.length ? ': ' + SEL.join(', ') : ''));
      paintSel();
    }
    function clearSel(silent) {
      if (!SEL.length) return;
      SEL = [];
      unmarkAll();
      if (!silent) log('ule3: выделение снято');
      paintSel();
    }

    /* ---------- магниты: края и центры прочих блоков + контейнера ---------- */
    function magnetEdges(skip) {
      var els = blockEls(), xs = [], ys = [], i, el, r, id, host = viewEl(), hr;
      hr = host && host.getBoundingClientRect ? host.getBoundingClientRect() : null;
      if (hr && hr.width) {
        xs.push(hr.left, hr.left + hr.width / 2, hr.left + hr.width);
        ys.push(hr.top, hr.top + hr.height / 2, hr.top + hr.height);
      }
      for (i = 0; i < els.length; i++) {
        el = els[i];
        id = el.getAttribute('data-layout-id');
        if (!id || skip.indexOf(id) >= 0) continue;
        r = el.getBoundingClientRect();
        if (!r || (!r.width && !r.height)) continue;
        xs.push(r.left, r.left + r.width / 2, r.left + r.width);
        ys.push(r.top, r.top + r.height / 2, r.top + r.height);
      }
      return { xs: xs, ys: ys };
    }
    function bestSnap(g, list, dist) {
      var i, j, d, best = null;
      for (i = 0; i < g.length; i++) {
        for (j = 0; j < list.length; j++) {
          d = list[j] - g[i];
          if (Math.abs(d) <= dist && (!best || Math.abs(d) < Math.abs(best.d))) best = { d: d, at: list[j] };
        }
      }
      return best;
    }
    /* ---------- групповой жест: перенос и масштаб ---------- */
    function itemsOf(ids) {
      var out = [], i, el, r, st, key = L.activeKey();
      for (i = 0; i < ids.length; i++) {
        el = elById(ids[i]);
        if (!el) { warn('ule3: блок не найден — ' + ids[i]); continue; }
        r = el.getBoundingClientRect();
        if (!r || (!r.width && !r.height)) { warn('ule3: нулевой бокс — ' + ids[i] + ' пропущен'); continue; }
        st = (key ? L.block(key, ids[i]) : null) || {};
        out.push({
          id: ids[i], x: num(st.x, 0), y: num(st.y, 0),
          rx: r.left, ry: r.top, rw: r.width, rh: r.height
        });
      }
      return out;
    }
    function beginGroup(e, mode, dir) {
      var items = itemsOf(SEL), rect;
      if (items.length < 2) { warn('ule3: в группе меньше двух блоков — жест отдан редактору'); return false; }
      rect = unionRect(selEls());
      if (!rect) { warn('ule3: общий бокс группы не посчитан'); return false; }
      G = {
        mode: mode, dir: dir || '', items: items,
        sx: e.clientX, sy: e.clientY,
        r0: rect, p: { rect: rect },
        mag: magnetEdges(SEL.slice()),
        moved: false, gx: null, gy: null
      };
      e.preventDefault(); e.stopPropagation();
      if (document.body && document.body.classList) document.body.classList.add('ule-drag');
      log('ule3: жест группы · ' + mode + (dir ? ' ' + dir : '') +
        ' · блоков ' + items.length + ' · бокс ' + Math.round(rect.width) + '×' + Math.round(rect.height));
      paintSel();
      return true;
    }
    function projectGroupMove(dx, dy) {
      var r0 = G.r0, st = stepSize(), d = magnetSize();
      var x = r0.left + dx, y = r0.top + dy, gx = null, gy = null, m;
      if (CFG.grid) { x = snapVal(x, st); y = snapVal(y, st); }
      if (d > 0) {
        m = bestSnap([x, x + r0.width / 2, x + r0.width], G.mag.xs, d);
        if (m) { x += m.d; gx = m.at; }
        m = bestSnap([y, y + r0.height / 2, y + r0.height], G.mag.ys, d);
        if (m) { y += m.d; gy = m.at; }
      }
      G.gx = gx; G.gy = gy;
      return { left: x, top: y, width: r0.width, height: r0.height };
    }
    function projectGroupResize(dx, dy) {
      var r0 = G.r0, d = G.dir, st = stepSize(), md = magnetSize(), m;
      var l = r0.left, t = r0.top, rr = r0.left + r0.width, b = r0.top + r0.height;
      var gx = null, gy = null;
      if (d.indexOf('w') >= 0) l = r0.left + dx;
      if (d.indexOf('e') >= 0) rr = r0.left + r0.width + dx;
      if (d.indexOf('n') >= 0) t = r0.top + dy;
      if (d.indexOf('s') >= 0) b = r0.top + r0.height + dy;
      if (CFG.grid) { l = snapVal(l, st); rr = snapVal(rr, st); t = snapVal(t, st); b = snapVal(b, st); }
      if (md > 0) {
        if (d.indexOf('w') >= 0) { m = bestSnap([l], G.mag.xs, md); if (m) { l += m.d; gx = m.at; } }
        if (d.indexOf('e') >= 0) { m = bestSnap([rr], G.mag.xs, md); if (m) { rr += m.d; gx = m.at; } }
        if (d.indexOf('n') >= 0) { m = bestSnap([t], G.mag.ys, md); if (m) { t += m.d; gy = m.at; } }
        if (d.indexOf('s') >= 0) { m = bestSnap([b], G.mag.ys, md); if (m) { b += m.d; gy = m.at; } }
      }
      if (rr - l < MINW) { if (d.indexOf('w') >= 0) l = rr - MINW; else rr = l + MINW; }
      if (b - t < MINH) { if (d.indexOf('n') >= 0) t = b - MINH; else b = t + MINH; }
      G.gx = gx; G.gy = gy;
      return { left: l, top: t, width: rr - l, height: b - t };
    }
    function onGroupMove(e) {
      var dx, dy, p;
      if (!G) return;
      dx = e.clientX - G.sx;
      dy = e.clientY - G.sy;
      if (!G.moved && Math.abs(dx) + Math.abs(dy) < 3) return;
      G.moved = true;
      p = G.mode === 'resize' ? projectGroupResize(dx, dy) : projectGroupMove(dx, dy);
      G.p = { rect: p };
      if (e.cancelable) e.preventDefault();
      paintSel();
    }
    function commitGroup() {
      var g = G, key, p, sxr, syr, i, it, b, patch, n = 0, skip = 0;
      if (!g) return;
      if (!g.moved) { G = null; paintSel(); return; }
      key = L.activeKey();
      p = g.p.rect;
      sxr = g.r0.width ? p.width / g.r0.width : 1;
      syr = g.r0.height ? p.height / g.r0.height : 1;
      G = null;
      if (document.body && document.body.classList) document.body.classList.remove('ule-drag');
      if (!key) { warn('ule3: нет ключа экрана — групповая правка не записана'); paintSel(); return; }
      for (i = 0; i < g.items.length; i++) {
        it = g.items[i];
        if (g.mode === 'move') {
          patch = {
            x: Math.round(it.x + (p.left - g.r0.left)),
            y: Math.round(it.y + (p.top - g.r0.top))
          };
        } else {
          patch = {
            x: Math.round(it.x + (p.left - g.r0.left) + (it.rx - g.r0.left) * (sxr - 1)),
            y: Math.round(it.y + (p.top - g.r0.top) + (it.ry - g.r0.top) * (syr - 1))
          };
          if (Math.abs(sxr - 1) > 1e-6) patch.w = Math.max(MINW, Math.round(it.rw * sxr));
          if (Math.abs(syr - 1) > 1e-6) patch.h = Math.max(MINH, Math.round(it.rh * syr));
        }
        b = L.setBlock(key, it.id, patch);
        if (b) n++; else { skip++; warn('ule3: setBlock отклонён для ' + it.id); }
      }
      log('ule3: группа ' + g.mode + ' → записано ' + n + (skip ? ', отклонено ' + skip : '') +
        ' · бокс ' + Math.round(p.width) + '×' + Math.round(p.height));
      L.apply(key);
      syncLayer();
      paintSel();
    }
    function cancelGroup() {
      if (!G) return false;
      var moved = G.moved;
      G = null;
      if (document.body && document.body.classList) document.body.classList.remove('ule-drag');
      paintSel();
      log('ule3: групповой жест отменён' + (moved ? ' (позиции не записаны)' : ''));
      return true;
    }
    /* ---------- диспетчер указателя: наши цели раньше движка редактора ---------- */
    function onPtr(e) { lastPtr.x = e.clientX; lastPtr.y = e.clientY; }

    /* блок под курсором сквозь наш общий бокс (для Shift/Ctrl+клика) */
    function underPoint(x, y) {
      var c = document.getElementById('ule3-sel'), prev = c ? c.style.display : null, el;
      if (c) c.style.display = 'none';
      el = document.elementFromPoint ? document.elementFromPoint(x, y) : null;
      if (c) c.style.display = prev == null ? '' : prev;
      if (!el || !el.closest) return null;
      return el.closest('[data-layout-id]');
    }

    /* элементы управления внутри блока: их клик/фокус/ввод гасить нельзя */
    var CTL_SEL = 'a,button,input,select,textarea,label,summary,[contenteditable="true"],[data-a]';
    function ctlOf(t, blk) {
      var c = (t && t.closest) ? t.closest(CTL_SEL) : null;
      return !!(c && blk && (c === blk || blk.contains(c)));
    }

    function onDown3(e) {
      if (!L.isEditing()) return;
      if (e.button != null && e.button !== 0) return;
      var t = e.target, gd, blk, id;
      var mod = !!(e.shiftKey || e.ctrlKey || e.metaKey);
      if (!t || !t.closest) return;
      if (mod) {
        blk = underPoint(e.clientX, e.clientY);
        if (blk) {
          id = blk.getAttribute('data-layout-id');
          if (id) { e.preventDefault(); e.stopPropagation(); toggleSel(id); return; }
        }
      }
      gd = t.closest('[data-ule3-gdir]');
      if (gd) {
        if (SEL.length > 1) beginGroup(e, 'resize', gd.getAttribute('data-ule3-gdir') || 'se');
        return;
      }
      if (t.closest('[data-ule3-box]')) {
        if (SEL.length > 1) beginGroup(e, 'move', '');
        return;
      }
      if (t.closest('#ule3-cfg') || t.closest('[data-ule3-gear]')) return;
      blk = t.closest('[data-layout-id]');
      if (!blk) { if (!mod) clearSel(true); return; }
      id = blk.getAttribute('data-layout-id');
      if (!id) return;
      if (SEL.length > 1 && SEL.indexOf(id) >= 0) { beginGroup(e, 'move', ''); return; }
      if (SEL.length) clearSel(true);
      /* блок не должен запускать прокрутку страницы, back-жест и меню */
      if (!ctlOf(t, blk)) {
        if (e.cancelable) { try { e.preventDefault(); } catch (err) {} }
        log('ule3: pointerdown по блоку · id=' + id + ' · default подавлен · sel=' + SEL.length);
      } else {
        log('ule3: pointerdown по элементу управления блока · id=' + id + ' · default сохранён');
      }
      /* одиночный драг «за тело» остаётся за движком редактора (onDown → 'move') */
    }

    function onGroupUp(e) {
      if (!G) return;
      if (e && e.cancelable) { try { e.preventDefault(); } catch (err) {} }
      if (e) e.stopPropagation();
      commitGroup();
    }
    function onKey3(e) {
      if (!G) return;
      if (e.key !== 'Escape' && e.keyCode !== 27) return;
      e.preventDefault(); e.stopPropagation();
      cancelGroup();
    }

    /* ---------- скролл: слой живёт в координатах окна → компенсируем ---------- */
    function syncScroll() {
      var cx = scX(), cy = scY(), dsx = cx - lastScroll.x, dsy = cy - lastScroll.y;
      var i, dx, dy;
      lastScroll = { x: cx, y: cy };
      if (!L.isEditing()) return;
      /* слой и рамка группы едут вместе с контентом: переставляем слой и
         перерисовываем бокс, иначе рамка отрывается от блоков при прокрутке */
      try { syncPage(); if (SEL.length > 1) paintSel(); }
      catch (err3) { warn('ule3: пересборка слоя на скролле', err3); }
      if (dsx || dsy) log('ule3: скролл ' + cx + ',' + cy + ' · слой переставлен · sel=' + SEL.length);
      if (dsx || dsy) {
        if (dnd && dnd.moved) {
          dnd.startX += dsx;      /* проекция едет вместе с контентом */
          dnd.startY += dsy;
          try {
            dx = lastPtr.x - dnd.startX;
            dy = lastPtr.y - dnd.startY;
            dnd.p = dnd.mode === 'resize' ? projectResize(dx, dy) : projectMove(dx, dy);
            paint();
          } catch (err) { warn('ule3: компенсация скролла в жесте', err); }
        }
        if (G && G.moved) {
          G.sx += dsx;
          G.sy += dsy;
          for (i = 0; i < G.mag.xs.length; i++) G.mag.xs[i] -= dsx;
          for (i = 0; i < G.mag.ys.length; i++) G.mag.ys[i] -= dsy;
          try { onGroupMove({ clientX: lastPtr.x, clientY: lastPtr.y, cancelable: false }); }
          catch (err2) { warn('ule3: пересчёт группы при скролле', err2); }
        }
      }
      syncPage();
      paintSel();
    }

    /* ---------- интеграция: подмена ЛОКАЛЬНЫХ биндингов (движок не правится) ---------- */
    var _dndRefresh = dndRefresh;
    dndRefresh = function () {
      var r = _dndRefresh.apply(null, arguments);
      if (L.isEditing()) { try { ensureBar(); paintSel(); } catch (e) { warn('ule3: dndRefresh', e); } }
      return r;
    };
    var _syncLayer = syncLayer;
    syncLayer = function () {
      var r = _syncLayer.apply(null, arguments);
      if (L.isEditing()) { try { ensureBar(); paintSel(); } catch (e) { warn('ule3: syncLayer', e); } }
      return r;
    };
    var _apply = L.apply;
    L.apply = function () {
      var r = _apply.apply(L, arguments);
      if (L.isEditing()) { try { markSel(); } catch (e) { warn('ule3: markSel', e); } }
      return r;
    };
    var _enter = L.enterLayoutEditMode;
    L.enterLayoutEditMode = function () {
      var r = _enter.apply(L, arguments);
      try {
        lastScroll = { x: scX(), y: scY() };
        injectSelStyle(); ensureBar(); paintSel(); syncPage();
        log('ule3: вход в правку · сетка ' + (CFG.grid ? CFG.step + 'px' : 'выкл') +
          ' · магниты ' + (CFG.magnet ? CFG.dist + 'px' : 'выкл') +
          ' · направляющие ' + (CFG.guides ? 'вкл' : 'выкл'));
      } catch (e) { warn('ule3: enter', e); }
      return r;
    };
    var _exit = L.exitLayoutEditMode;
    L.exitLayoutEditMode = function () {
      cancelGroup();
      clearSel(true);
      var r = _exit.apply(L, arguments);
      try { syncPage(); } catch (e) { warn('ule3: exit', e); }
      log('ule3: выход из правки · выделение сброшено');
      return r;
    };

    /* длинный тап / правый клик по блоку в правке не должен открывать меню */
    function onCtx3(e) {
      if (!L.isEditing()) return;
      var t = e.target;
      if (!t || !t.closest) return;
      if (!t.closest('[data-layout-id]')) return;
      if (e.cancelable) { try { e.preventDefault(); } catch (err) {} }
      log('ule3: contextmenu подавлен при правке блока');
    }
    window.addEventListener('contextmenu', onCtx3, true);
    window.addEventListener('pointerdown', onDown3, true);
    window.addEventListener('pointermove', onPtr, true);
    window.addEventListener('pointermove', onGroupMove, true);
    window.addEventListener('pointerup', onGroupUp, true);
    window.addEventListener('pointercancel', onGroupUp, true);
    window.addEventListener('keydown', onKey3, true);
    window.addEventListener('scroll', syncScroll, true);
    window.addEventListener('scroll', syncLayerScroll, true);
    window.addEventListener('resize', function () {
      if (!L.isEditing()) return;
      try { syncPage(); paintSel(); } catch (e) { warn('ule3: resize', e); }
    }, false);

    cfgLoad();
    injectSelStyle();
    log('ule3: готово · настройки, группа (Shift/Ctrl+клик), компенсация скролла');
  })();

  L.refreshDragLayer = dndRefresh;    /* ручной пересчёт хэндлов после внешних правок DOM */

  /* ---------- глобальные точки входа ---------- */
  window.enterLayoutEditMode = L.enterLayoutEditMode;
  window.exitLayoutEditMode = L.exitLayoutEditMode;
  window.layoutScreenKey = L.screenKey;   /* ключ экрана для кнопки в шапке */

  function boot() {
    L.load();
    if (!L.installRenderHook() && document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', L.installRenderHook);
    }
  }
  boot();
})();
