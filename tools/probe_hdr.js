/* probe_hdr.js — живая проверка мобильной вкладки-заголовка (app3.js D.tabs.hdr).
   Два контекста: 390x844 (≤768) и 1280x900 (>768).
   Проверяем: первая вкладка = имя героя, страница содержит ТОЛЬКО блоки шапки,
   aside#sum на телефоне не рендерится, ключ раскладки 'hdr-screen', сохранение
   раскладки не создаёт записей десктопа, десктоп не изменился.
   Запуск: node tools/probe_hdr.js → JSON-отчёт в консоль. */
'use strict';
const path = require('path');
const fs = require('fs');
const http = require('http');
const { chromium } = require(path.join(__dirname, '..', 'node_modules', 'playwright'));

const ROOT = path.resolve(__dirname, '..');
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml',
};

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

async function openSheet(page) {
  return page.evaluate(() => {
    const D = window.SW;
    if (!D || !D.ui) return { ok: false, why: 'no SW.ui' };
    const chars = (D.S && D.S.chars) || [];
    const c = chars.length ? chars[0] : D.mk();
    if (!chars.length) D.S.chars.unshift(c);
    D.ui.v = 'editor'; D.ui.id = c.id; D.ui.tab = 'main';
    if (typeof D.save === 'function') D.save();
    D.render();
    return { ok: true, id: c.id, name: c.name };
  });
}

function readTabs(page) {
  return page.evaluate(() => Array.from(document.querySelectorAll('nav.tabs .tab')).map((b) => ({
    t: b.dataset.t, text: (b.textContent || '').trim(), hdr: b.classList.contains('hdrtab'),
  })));
}


(async () => {
  const out = { mobile: {}, desktop: {}, errors: [] };
  const { srv, port } = await serve();
  const url = 'http://127.0.0.1:' + port + '/index.html';
  const browser = await chromium.launch({ headless: true });
  try {
    /* ---------------- мобильный контекст ---------------- */
    const mctx = await browser.newContext({
      viewport: { width: 390, height: 844 }, screen: { width: 390, height: 844 },
      deviceScaleFactor: 2, isMobile: true, hasTouch: true,
    });
    const page = await mctx.newPage();
    page.on('pageerror', (e) => out.errors.push('mobile: ' + (e.message || String(e))));
    await page.goto(url, { waitUntil: 'load' });
    await page.waitForFunction(() => !!(window.SW && window.SW.ui && window.SW.render), null, { timeout: 25000 });
    await page.waitForTimeout(900);

    out.mobile.sheet = await openSheet(page);
    await page.waitForTimeout(500);
    out.mobile.tabs = await readTabs(page);
    out.mobile.mb = await page.evaluate(() => window.SW.isMb());
    out.mobile.hasAside = await page.evaluate(() => !!document.getElementById('sum'));

    await page.evaluate(() => { const b = document.querySelector('nav.tabs .tab'); if (b) b.click(); });
    await page.waitForTimeout(400);
    out.mobile.hdrOpen = await page.evaluate(() => {
      const p = document.getElementById('hdrpage');
      const txt = p ? p.textContent : '';
      return {
        tab: window.SW.ui.tab, page: !!p,
        aside: !!document.getElementById('sum'),
        blocks: p ? Array.from(p.querySelectorAll('[data-layout-id]')).map((e) => e.dataset.layoutId) : [],
        secs: p ? Array.from(p.querySelectorAll('.sec[data-sec]')).map((e) => e.dataset.sec) : [],
        hasSpeed: /Скорость/.test(txt), hasParry: /Парирование/.test(txt),
        hasTough: /Стойкость/.test(txt), hasCha: /Харизма/.test(txt),
        hasCoins: /Монеты вдохновения/.test(txt), hasStates: /Состояния/.test(txt),
        hasWounds: /Раны и усталость/.test(txt), hasCash: /Казна/.test(txt),
      };
    });

    out.mobile.benBefore = await page.evaluate(() => window.SW.cur().res.ben);
    // обычные вкладки на телефоне: по-прежнему работают, плашки-колонки нет
    out.mobile.otherTab = await page.evaluate(() => {
      const D = window.SW;
      D.ui.tab = 'main'; D.render(true);
      return {
        tab: D.ui.tab,
        aside: !!document.getElementById('sum'),
        hdrPage: !!document.getElementById('hdrpage'),
        sectionLen: (document.querySelector('section.pn') || {}).innerHTML ? document.querySelector('section.pn').innerHTML.length : 0,
        activeLabel: (() => { const b = document.querySelector('nav.tabs .tab.on'); return b ? (b.textContent || '').trim() : null; })(),
      };
    });
    await page.evaluate(() => { const b = document.querySelector('nav.tabs .tab'); if (b) b.click(); });
    await page.waitForTimeout(300);
    await page.evaluate(() => {
      const b = document.querySelector('#hdrpage [data-a="benq"][data-n="1"]');
      if (b) b.click();
    });
    await page.waitForTimeout(350);
    out.mobile.benAfter = await page.evaluate(() => ({
      ben: window.SW.cur().res.ben,
      blocks: document.querySelectorAll('#hdrpage [data-layout-id]').length,
      aside: !!document.getElementById('sum'),
    }));

    out.mobile.edit = await page.evaluate(() => {
      const L = window.SW.layout;
      window.enterLayoutEditMode();
      return { key: L.activeKey ? L.activeKey() : null, screen: L.screenKey(), editing: L.isEditing() };
    });
    const box = await page.evaluate(() => {
      const el = document.querySelector('#hdrpage [data-layout-id="props-panel"]');
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + 24 };
    });
    if (box) {
      await page.mouse.move(box.x, box.y);
      await page.mouse.down();
      for (let i = 1; i <= 8; i++) { await page.mouse.move(box.x + i * 5, box.y + i * 2); await page.waitForTimeout(20); }
      await page.mouse.up();
      await page.waitForTimeout(300);
    }
    out.mobile.saved = await page.evaluate(() => {
      window.exitLayoutEditMode(true);
      const raw = localStorage.getItem('sw.ui.layout.v1');
      const j = raw ? JSON.parse(raw) : null;
      const screens = (j && j.screens) || {};
      return { keys: Object.keys(screens), hdrBlocks: screens['hdr-screen'] ? Object.keys(screens['hdr-screen']) : [] };
    });

    await page.reload({ waitUntil: 'load' });
    await page.waitForFunction(() => !!(window.SW && window.SW.ui && window.SW.render), null, { timeout: 25000 });
    await page.waitForTimeout(900);
    out.mobile.reload = await page.evaluate(() => {
      const D = window.SW;
      const chars = (D.S && D.S.chars) || [];
      if (chars.length) { D.ui.v = 'editor'; D.ui.id = chars[0].id; D.ui.tab = 'hdr'; D.render(); }
      const el = document.querySelector('#hdrpage [data-layout-id="props-panel"]');
      return {
        tab: D.ui.tab, aside: !!document.getElementById('sum'),
        applied: el ? el.getAttribute('data-ule-applied') : null,
        style: el ? el.getAttribute('style') : null,
      };
    });
    await mctx.close();

    /* ---------------- десктопный контекст ---------------- */
    const dctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const dpage = await dctx.newPage();
    dpage.on('pageerror', (e) => out.errors.push('desktop: ' + (e.message || String(e))));
    await dpage.goto(url, { waitUntil: 'load' });
    await dpage.waitForFunction(() => !!(window.SW && window.SW.ui && window.SW.render), null, { timeout: 25000 });
    await dpage.waitForTimeout(900);
    out.desktop.sheet = await openSheet(dpage);
    await dpage.waitForTimeout(500);
    out.desktop.tabs = await readTabs(dpage);
    out.desktop.mb = await dpage.evaluate(() => window.SW.isMb());
    out.desktop.aside = await dpage.evaluate(() => {
      const s = document.getElementById('sum');
      const txt = s ? s.textContent : '';
      return {
        exists: !!s, blocks: s ? s.querySelectorAll('[data-layout-id]').length : 0,
        secs: s ? Array.from(s.querySelectorAll('.sec[data-sec]')).map((e) => e.dataset.sec) : [],
        hasProps: /Свойства/.test(txt), hasCoins: /Монеты вдохновения/.test(txt),
        hasWounds: /Раны и усталость/.test(txt), hasStates: /Состояния/.test(txt), hasCash: /Казна/.test(txt),
        hasStatesLid: !!s && !!s.querySelector('.sec[data-sec="st"][data-layout-id]'),
        hasHdrPage: !!document.getElementById('hdrpage'),
      };
    });
    out.desktop.hdrTab = await dpage.evaluate(() => {
      const D = window.SW;
      D.ui.tab = 'hdr'; D.render(true);
      const on = document.querySelector('nav.tabs .tab.on');
      return { tab: D.ui.tab, activeLabel: on ? (on.textContent || '').trim() : null, hdrBtn: !!document.querySelector('.tab.hdrtab') };
    });
    await dctx.close();
  } catch (e) {
    out.errors.push('probe: ' + ((e && e.message) || String(e)));
  } finally {
    await browser.close();
    srv.close();
  }
  console.log(JSON.stringify(out, null, 1));
})();
