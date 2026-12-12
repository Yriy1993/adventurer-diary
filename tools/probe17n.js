#!/usr/bin/env node
'use strict';
/*
 * tools/probe17n.js — R17n diagnostic instrument (NOT part of the app).
 *
 * Reproduces the real user scenario headlessly at 390x844 mobile/touch:
 *   1. load index.html (fresh localStorage)
 *   2. reach the character sheet (create/open a character if none)
 *   3. capture baseline rects + tools/r17n_before.png
 *   4. make and SAVE an arrangement (drag one unit) -> reload
 *   5. capture rects of the saved state (this is what the user sees)
 *   6. click the pencil (#edbtn) -> wait -> capture rects + tools/r17n_after.png
 *   7. write a diff table to tools/r17n_report.json
 *
 * Usage: node tools/probe17n.js
 */

const path = require('path');
const fs = require('fs');
const http = require('http');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(__dirname, 'r17n_report.json');
const SUMMARY = path.join(__dirname, 'r17n_summary.txt');
const SHOT_BEFORE = path.join(__dirname, 'r17n_before.png');
const SHOT_AFTER = path.join(__dirname, 'r17n_after.png');
const VIEWPORT = { width: 390, height: 844 };

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

/* the app refuses to boot from file:// (see the loader diagnostics), so the
   probe serves the folder itself — same origin shape as start.bat/serve.py */
function serve() {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      const rel = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html';
      const file = path.join(ROOT, rel);
      if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
        res.writeHead(404); res.end('404'); return;
      }
      res.writeHead(200, {
        'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
        'Cache-Control': 'no-store',
      });
      fs.createReadStream(file).pipe(res);
    });
    srv.listen(0, '127.0.0.1', () => resolve({ srv, port: srv.address().port }));
  });
}


const log = [];
function note(s) { log.push(String(s)); trace('note: ' + s); flush(); }

function oneLine(e) {
  const s = (e && (e.message || e.stack)) || String(e);
  return String(s).split(/\r?\n/)[0].trim();
}

/* progress is flushed after every step: the probe is launched detached and
   read from disk, so a killed run still leaves the measurements behind */
let LIVE = null;
function flush() {
  if (!LIVE) return;
  try { fs.writeFileSync(OUT, JSON.stringify(LIVE, null, 1), 'utf8'); } catch (e) { }
  try { fs.writeFileSync(SUMMARY, summarise(LIVE), 'utf8'); } catch (e) { }
}
function trace(s) {
  try { fs.appendFileSync(path.join(__dirname, 'r17n_trace.txt'), new Date().toISOString() + ' ' + s + '\n', 'utf8'); } catch (e) { }
}

/* compact, line-per-fact rendering of the run — the JSON is the raw evidence */
function summarise(r) {
  const L = [];
  L.push('ok: ' + r.ok + (r.fatal ? '  FATAL: ' + r.fatal : ''));
  if (r.boot) L.push('build: ' + r.boot.build + '  view: ' + r.boot.view + '  chars: ' + r.boot.chars);
  if (r.sheet) L.push('sheet: ' + JSON.stringify(r.sheet));
  if (r.tabs) L.push('tabs: ' + JSON.stringify(r.tabs));
  if (r.drags) L.push('drags: ' + JSON.stringify(r.drags));
  if (r.saved) L.push('saved: ' + JSON.stringify(r.saved));
  if (r.storage_after_save) L.push('storage keys after save: ' + Object.keys(r.storage_after_save).join(', '));
  L.push('diff entries: ' + (r.diff || []).length);
  (r.diff || []).forEach((d) => {
    if (d.note) { L.push('  ' + d.k + '  ' + d.note); return; }
    L.push('  ' + d.k.padEnd(22) +
      ' before ' + [d.before.x, d.before.y, d.before.w, d.before.h].join(',') +
      ' -> after ' + [d.after.x, d.after.y, d.after.w, d.after.h].join(',') +
      '  d=' + [d.d.dx, d.d.dy, d.d.dw, d.d.dh].join(',') +
      '  mh ' + d.before.mh + '->' + d.after.mh);
  });
  L.push('console during entry: ' + (r.console_edit || []).length);
  (r.console_edit || []).forEach((c) => L.push('  ' + c));
  L.push('errors: ' + (r.errors || []).length);
  (r.errors || []).slice(0, 20).forEach((c) => L.push('  ! ' + c));
  L.push('warns(total run): ' + (r.warns || []).length);
  (r.warns || []).slice(0, 40).forEach((c) => L.push('  ~ ' + c));
  return L.join('\n') + '\n';
}

async function main() {
  const errors = [];
  const warns = [];
  const console_all = [];
  let browser = null;
  let server = null;
  const result = { ok: false, steps: [], diff: [], console_edit: [], errors: [], warns: [] };
  LIVE = result;
  flush();

  if (!fs.existsSync(path.join(ROOT, 'index.html'))) {
    process.stderr.write('FAIL: index.html not found\n');
    return;
  }

  try {
    trace('start');
    server = await serve();
    trace('server on ' + server.port);
    const PAGE_URL = 'http://127.0.0.1:' + server.port + '/index.html';
    browser = await chromium.launch({ headless: true });
    trace('browser up');
    const context = await browser.newContext({
      viewport: VIEWPORT,
      screen: VIEWPORT,
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
      serviceWorkers: 'block',
      userAgent:
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 ' +
        '(KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
    });
    const page = await context.newPage();


    page.on('console', (m) => {
      const t = m.type();
      const txt = m.text();
      console_all.push(t + ': ' + txt);
      if (t === 'error') errors.push(txt);
      else if (t === 'warning') warns.push(txt);
    });
    page.on('pageerror', (e) => errors.push('pageerror: ' + oneLine(e)));

    const load = async () => {
      trace('goto');
      await page.goto(PAGE_URL, { waitUntil: 'load', timeout: 30000 });
      trace('loaded ' + page.url());
      /* the loader may bounce once through "?fresh=" while it drops an old
         cache marker; wait until the app itself is up */
      await page.waitForFunction(() => !!(window.SW && window.SW.ui && typeof window.SW.render === 'function'),
        null, { timeout: 25000 });
      trace('app up');
      await page.waitForTimeout(1200);
    };

    // ---- 1. first load ------------------------------------------------
    await load();

    const boot = await page.evaluate(() => ({
      build: (document.getElementById('bldg') || {}).textContent || '',
      hasEdBtn: !!document.getElementById('edbtn'),
      edBtnHidden: (document.getElementById('edbtn') || {}).hidden,
      view: (window.SW && window.SW.ui) ? window.SW.ui.v : null,
      tab: (window.SW && window.SW.ui) ? window.SW.ui.tab : null,
      chars: (window.SW && window.SW.S && window.SW.S.chars) ? window.SW.S.chars.length : null,
      bodyStart: (document.body.innerText || '').slice(0, 300),
    }));
    result.boot = boot;
    note('boot: ' + JSON.stringify(boot));

    // ---- 2. reach the character sheet --------------------------------
    async function ensureSheet() {
      const st = await page.evaluate(() => {
        const D = window.SW;
        if (!D || !D.ui) return { ok: false, why: 'no SW' };
        if (D.ui.v === 'editor') return { ok: true, where: 'already' };
        const chars = (D.S && D.S.chars) || [];
        if (chars.length) {
          D.ui.v = 'editor'; D.ui.id = chars[0].id; D.ui.tab = D.ui.tab || 'main';
          D.render(); return { ok: true, where: 'open-existing', id: chars[0].id };
        }
        if (typeof D.mk === 'function') {
          const c = D.mk();
          D.S.chars.unshift(c);
          D.ui.v = 'editor'; D.ui.id = c.id; D.ui.tab = 'main';
          if (typeof D.save === 'function') D.save();
          D.render();
          return { ok: true, where: 'created', id: c.id };
        }
        return { ok: false, why: 'no chars and no D.mk' };
      });
      await page.waitForTimeout(900);
      return st;
    }
    const sheet = await ensureSheet();
    note('sheet: ' + JSON.stringify(sheet));
    result.sheet = sheet;

    const tabInfo = await page.evaluate(() => {
      const ids = [];
      document.querySelectorAll('section.pn').forEach((s) => {
        ids.push({
          id: s.id || null,
          units: s.querySelectorAll('[data-edit-id]').length,
          h: Math.round(s.getBoundingClientRect().height),
        });
      });
      return ids;
    });
    result.tabs = tabInfo;
    note('tabs: ' + JSON.stringify(tabInfo));

    if (!tabInfo.length) throw new Error('no section.pn rendered');

    // ---- measurement helper ------------------------------------------
    const MEASURE = () => {
      const out = [];
      const conts = Array.from(document.querySelectorAll('section.pn'));
      const sum = document.getElementById('sum');
      if (sum) conts.push(sum);
      conts.forEach((s, ci) => {
        const r0 = s.getBoundingClientRect();
        const cs0 = getComputedStyle(s);
        out.push({
          kind: 'container',
          key: 'c:' + (s.id || 'pn') + '#' + ci,
          id: s.id || 'pn',
          x: Math.round(r0.left + window.scrollX),
          y: Math.round(r0.top + window.scrollY),
          w: Math.round(r0.width),
          h: Math.round(r0.height),
          pos: cs0.position, disp: cs0.display,
          mh: Math.round(parseFloat(cs0.minHeight) || 0),
        });
        s.querySelectorAll('[data-edit-id]').forEach((el) => {
          const r = el.getBoundingClientRect();
          const cs = getComputedStyle(el);
          const eid = el.getAttribute('data-edit-id') || el.__eid || '?';
          out.push({
            kind: 'unit',
            key: 'u:' + eid,
            id: eid,
            x: Math.round(r.left + window.scrollX),
            y: Math.round(r.top + window.scrollY),
            w: Math.round(r.width),
            h: Math.round(r.height),
            pos: cs.position, disp: cs.display,
            mh: Math.round(parseFloat(cs.minHeight) || 0),
          });
        });
      });
      return out;
    };

    const snap = async (tag) => {
      const v = await page.evaluate(MEASURE);
      result.steps.push({ tag, rects: v });
      flush();
      return v;
    };

    // ---- 3. baseline -------------------------------------------------
    const base = await snap('baseline');
    note('baseline: ' + base.length + ' rects');
    await page.screenshot({ path: SHOT_BEFORE, fullPage: true });

    // ---- 4. make a saved arrangement --------------------------------
    const entered = await page.evaluate(() => {
      const btn = document.getElementById('edbtn');
      if (!btn || btn.hidden) return { ok: false, why: 'no pencil' };
      btn.click();
      return { ok: true };
    });
    await page.waitForTimeout(800);
    note('edit-entry-1: ' + JSON.stringify(entered));
    result.entry1 = await snap('entry1');

    /* a saved arrangement with SEVERAL units — one saved record is not the
       user's situation. Each gesture is driven in-page (scroll into view, then
       real pointer events), because the sheet is taller than the viewport. */
    const DRAG_LIST = [
      { id: 'gt-1', dy: 64 },
      { id: 'sum-cashbox-1', dy: 40, plate: true },
      { id: 'sum-sec-st-1', dy: 30, plate: true },
    ];
    const dragUnit = async (spec) => {
      const res = await page.evaluate((s) => {
        const root = s.plate ? document.getElementById('sum') : document.querySelector('section.pn');
        if (!root) return { ok: false, why: 'no root' };
        const el = Array.from(root.querySelectorAll('[data-edit-id]'))
          .find((u) => u.getAttribute('data-edit-id') === s.id);
        if (!el) return { ok: false, why: 'unit gone' };
        el.scrollIntoView({ block: 'center' });
        const r = el.getBoundingClientRect();
        const x = Math.round(r.left + Math.min(60, r.width / 2));
        const y = Math.round(r.top + Math.min(12, r.height / 2));
        const mk = (type, cx, cy) => new PointerEvent(type, {
          bubbles: true, cancelable: true, composed: true,
          pointerId: 1, pointerType: 'touch', isPrimary: true,
          button: 0, buttons: type === 'pointerup' ? 0 : 1,
          clientX: cx, clientY: cy,
        });
        const tgt = document.elementFromPoint(x, y) || el;
        tgt.dispatchEvent(mk('pointerdown', x, y));
        for (let i = 1; i <= 8; i++) {
          const cy = y + Math.round((s.dy * i) / 8);
          window.dispatchEvent(mk('pointermove', x, cy));
          document.dispatchEvent(mk('pointermove', x, cy));
        }
        const ye = y + s.dy;
        window.dispatchEvent(mk('pointerup', x, ye));
        const r2 = el.getBoundingClientRect();
        return { ok: true, id: s.id, at: String(tgt.className || tgt.tagName), movedPx: Math.round(r2.top - r.top) };
      }, spec);
      await page.waitForTimeout(400);
      return res;
    };

    const drags = [];
    for (const spec of DRAG_LIST) {
      const d = await dragUnit(spec);
      drags.push(d);
      note('drag ' + spec.id + ': ' + JSON.stringify(d));
    }
    result.drags = drags;

    const saved = await page.evaluate(() => {
      const bar = document.getElementById('edbar');
      if (!bar) return { ok: false, why: 'no bar' };
      const btns = Array.from(bar.querySelectorAll('button'));
      const ok = btns.find((b) => /Закрепить/.test(b.textContent));
      if (!ok) return { ok: false, why: 'no save button' };
      ok.click();
      return { ok: true };
    });
    await page.waitForTimeout(900);
    note('saved: ' + JSON.stringify(saved));
    result.saved = saved;

    result.storage_after_save = await page.evaluate(() => {
      const o = {};
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (/^sw\.edit/.test(k)) o[k] = localStorage.getItem(k);
      }
      return o;
    });
    note('storage keys: ' + Object.keys(result.storage_after_save).join(', '));
    // ---- 5. reload -> the saved arrangement is what the user sees ----
    await load();
    await ensureSheet();
    await page.waitForTimeout(800);
    const savedView = await snap('saved_view');
    note('saved_view: ' + savedView.length + ' rects');

    // ---- 6. pencil -> edit entry ------------------------------------
    console_all.length = 0;
    const clicked = await page.evaluate(() => {
      const btn = document.getElementById('edbtn');
      if (!btn) return { ok: false, why: 'no #edbtn' };
      if (btn.hidden) return { ok: false, why: '#edbtn hidden' };
      btn.click();
      return { ok: true };
    });
    await page.waitForTimeout(1400);
    const after = await snap('after_entry');
    await page.screenshot({ path: SHOT_AFTER, fullPage: true });
    result.clicked = clicked;
    result.console_edit = console_all.slice();
    note('clicked: ' + JSON.stringify(clicked));
    note('console during entry: ' + console_all.length + ' lines');

    // ---- 7. diff -----------------------------------------------------
    const keyOf = (r) => r.key;
    const mapA = new Map();
    savedView.forEach((r) => mapA.set(keyOf(r), r));
    const diff = [];
    after.forEach((r) => {
      const k = keyOf(r);
      const a = mapA.get(k);
      if (!a) { diff.push({ k, note: 'new in edit mode', after: r }); return; }
      const dx = r.x - a.x, dy = r.y - a.y, dw = r.w - a.w, dh = r.h - a.h;
      if (Math.abs(dx) + Math.abs(dy) + Math.abs(dw) + Math.abs(dh) > 2) {
        diff.push({
          k, kind: r.kind,
          before: { x: a.x, y: a.y, w: a.w, h: a.h, pos: a.pos, mh: a.mh },
          after: { x: r.x, y: r.y, w: r.w, h: r.h, pos: r.pos, mh: r.mh },
          d: { dx, dy, dw, dh },
        });
      }
      mapA.delete(k);
    });
    mapA.forEach((a, k) => diff.push({ k, note: 'missing in edit mode', before: a }));
    result.diff = diff;
    flush();

    result.errors = errors;
    result.warns = warns;
    result.ok = true;
  } catch (e) {
    result.fatal = oneLine(e);
    result.errors = errors;
    result.warns = warns;
  } finally {
    result.log = log;
    try { fs.writeFileSync(OUT, JSON.stringify(result, null, 1), 'utf8'); } catch (e) { }
    try { fs.writeFileSync(SUMMARY, summarise(result), 'utf8'); } catch (e) { }
    if (browser) { try { await browser.close(); } catch (e) { } }
    if (server) { try { server.srv.close(); } catch (e) { } }

  }
  process.stdout.write('wrote ' + OUT + '\n');
}

main();

