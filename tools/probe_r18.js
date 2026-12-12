#!/usr/bin/env node
'use strict';
/*
 * tools/probe_r18.js — R18 layout-scaling instrument (NOT part of the app).
 *
 * Walks every screen (nav pills) and every tab of the character sheet at two
 * viewports, then repeats the sweep with each [data-layout-id] block forced to
 * 160px / 120px wide — exactly what the layout editor does when the user drags
 * a block smaller. Reports per screen:
 *   pageX : document horizontal scroll (documentElement.scrollWidth - innerWidth)
 *   spill : elements whose box leaves the block frame (real spill, clip or not)
 *   narrow: interactive elements crushed below 16px (unusable after shrinking)
 *
 * Usage: node tools/probe_r18.js
 */

const path = require('path');
const fs = require('fs');
const http = require('http');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(__dirname, 'r18_report.txt');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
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


/* ---- in-page scanner (serialised as a function, run via page.evaluate) ---- */

function SCAN(forceWidth) {
  const pageOver = document.documentElement.scrollWidth - window.innerWidth;
  const blocks = [];
  const spill = [];
  const narrow = [];
  const list = Array.from(document.querySelectorAll('[data-layout-id]'));
  if (forceWidth) list.forEach((b) => { b.style.width = forceWidth + 'px'; });
  list.forEach((b) => {
    const br = b.getBoundingClientRect();
    if (!br.width || !br.height) return;
    const id = b.getAttribute('data-layout-id');
    const bcs = getComputedStyle(b);
    blocks.push({
      id: id, w: Math.round(br.width),
      cls: String(b.className || '').split(' ')[0],
      disp: bcs.display,
      cols: bcs.gridTemplateColumns,
      wrap: bcs.flexWrap,
    });

    b.querySelectorAll('*').forEach((el) => {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      /* <svg>/<use> в Chrome отдают габариты КАРТИНКИ, а не бокса: иконка
         шириной 18px рапортует 150px, хотя визуально обрезана своей вьюпорт-
         рамкой. Это не вылет разметки — такие узлы в отчёт не берём. */
      if (el.namespaceURI === 'http://www.w3.org/2000/svg') return;

      const over = Math.round(r.right - br.right);
      const edge = Math.round(br.left - r.left);
      if (over > 2 || edge > 2) {
        /* цепочка предков с ширинами + виновник в computed-стилях */
        const chain = [];
        let p = el.parentElement;
        for (let k = 0; k < 3 && p; k++) {
          chain.push(p.tagName.toLowerCase() +
            (p.className ? '.' + String(p.className).split(' ')[0] : '') +
            ':' + Math.round(p.getBoundingClientRect().width));
          p = p.parentElement;
        }
        const cs = getComputedStyle(el);
        const ps = el.parentElement ? getComputedStyle(el.parentElement) : null;
        spill.push({
          id: id, over: over > 0 ? over : -edge, tag: el.tagName.toLowerCase(),
          w: Math.round(r.width),
          cls: String(el.className || '').slice(0, 28),
          txt: String(el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 22),
          chain: chain.join(' < '),
          cs: 'minW=' + cs.minWidth + ' flex=' + cs.flex + ' w=' + cs.width +
            ' | p:' + (ps ? ps.display + ' cols=' + ps.gridTemplateColumns +
              ' wrap=' + ps.flexWrap : '-'),
        });
      }

    });

    b.querySelectorAll('button,input,select,textarea,.btn,.sgb,.htb,.ib').forEach((el) => {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      if (r.width < 16 || r.height < 12) {
        narrow.push({
          id: id, w: Math.round(r.width), h: Math.round(r.height),
          tag: el.tagName.toLowerCase(),
          cls: String(el.className || '').slice(0, 24),
          txt: String(el.textContent || '').trim().slice(0, 18),
        });
      }
    });
  });
  if (forceWidth) list.forEach((b) => { b.style.width = ''; });
  return { pageOver: pageOver, blocks: blocks, spill: spill, narrow: narrow };
}

function uniqSpill(spill) {
  const seen = {};
  return spill.filter((s) => {
    const k = s.id + '|' + s.tag + '|' + s.cls + '|' + s.over;
    if (seen[k]) return false;
    seen[k] = 1; return true;
  });
}

function fmtSpill(s) {
  return uniqSpill(s.spill).slice(0, 4)
    .map((x) => x.id + '>' + x.tag + (x.cls ? '.' + String(x.cls).split(' ')[0] : '') +
      ' w=' + x.w + ' ' + (x.over > 0 ? '+' : '') + x.over + 'px «' + x.txt + '»' +
      '\n          ∈ ' + x.chain + '\n          ' + x.cs).join('\n         ');
}

async function sweep(page, label, lines) {
  const normal = await page.evaluate(SCAN, null);
  const hard = await page.evaluate(SCAN, 160);
  const tiny = await page.evaluate(SCAN, 140);
  lines.push('[' + label + '] blocks=' + normal.blocks.length +
    ' pageX=' + normal.pageOver +
    ' | 160px: pageX=' + hard.pageOver + ' spill=' + uniqSpill(hard.spill).length +
    ' | 140px: pageX=' + tiny.pageOver + ' spill=' + uniqSpill(tiny.spill).length +
    ' narrow=' + tiny.narrow.length);
  lines.push('    roots: ' + normal.blocks.map((b) =>
    b.cls + '/' + b.disp + (b.cols && b.cols !== 'none' ? '[' + b.cols + ']' : '') +
    (b.wrap && b.wrap !== 'nowrap' ? '{' + b.wrap + '}' : '')).join(' '));

  const s = fmtSpill(hard);
  if (s) lines.push('    160: ' + s);
  const t = fmtSpill(tiny);
  if (t) lines.push('    140: ' + t);
  if (tiny.narrow.length) {
    lines.push('    narrow: ' + tiny.narrow.slice(0, 6)
      .map((x) => x.id + '>' + x.tag + '.' + String(x.cls).split(' ')[0] + ' ' + x.w + 'x' + x.h).join(', '));
  }
}


async function main() {
  const lines = [];
  const errors = [];
  let server = null;
  let browser = null;
  try {
    server = await serve();
    const URL = 'http://127.0.0.1:' + server.port + '/index.html';
    browser = await chromium.launch({ headless: true });

    const VIEWPORTS = [
      { width: 390, height: 844, mobile: true },
      { width: 1440, height: 900, mobile: false },
    ];

    for (const vp of VIEWPORTS) {
      const ctx = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        serviceWorkers: 'block',
        isMobile: vp.mobile,
        hasTouch: vp.mobile,
      });
      const page = await ctx.newPage();
      page.on('pageerror', (e) => errors.push('pageerror: ' + String(e.message).split('\n')[0]));
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 120));
      });

      await page.goto(URL, { waitUntil: 'load', timeout: 30000 });
      await page.waitForFunction(
        () => !!(window.SW && window.SW.ui && typeof window.SW.render === 'function'),
        null, { timeout: 25000 });
      await page.waitForTimeout(1000);

      const boot = await page.evaluate(() => {
        const D = window.SW;
        if (!D) return { ok: false };
        if (!(D.S.chars || []).length && typeof D.mk === 'function') D.S.chars.unshift(D.mk());
        if (D.S.chars.length) {
          D.ui.v = 'editor';
          D.ui.id = D.S.chars[0].id;
          D.ui.tab = D.ui.tab || 'main';
        }
        D.render(true);
        return { ok: true, chars: D.S.chars.length, tab: D.ui.tab, view: D.ui.v };
      });
      await page.waitForTimeout(800);
      lines.push('==== engine ' + vp.width + 'x' + vp.height + ' boot=' + JSON.stringify(boot));

      /* лист персонажа: вкладки Основное / Бой / Снаряжение / Лавка / Транспорт /
         Создание / Ресурсы / Заметки — это и есть экраны из задания */
      const sheetTabs = await page.$$eval('.tabs .tab', (t) => t.length);
      lines.push('sheet tabs: ' + sheetTabs);
      for (let t = 0; t < sheetTabs; t++) {
        const tn = await page.evaluate((idx) => {
          const el = document.querySelectorAll('.tabs .tab')[idx];
          if (!el) return '?';
          const tx = (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 16);
          el.click();
          return tx;
        }, t);
        await page.waitForTimeout(500);
        await sweep(page, 'sheet/tab#' + t + ':' + tn, lines);
      }

      /* каждый навигационный пилюль — отдельный экран */
      const navCount = await page.$$eval('#nav button', (b) => b.length);
      for (let i = 0; i < navCount; i++) {
        const name = await page.evaluate((idx) => {
          const b = document.querySelectorAll('#nav button')[idx];
          if (!b) return '?';
          const t = (b.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 18);
          b.click();
          return t;
        }, i);
        await page.waitForTimeout(650);
        await sweep(page, 'nav#' + i + ':' + name, lines);
      }

      await ctx.close();
    }
  } catch (e) {
    errors.push('FATAL: ' + String((e && e.message) || e).split('\n')[0]);
  } finally {
    if (browser) await browser.close().catch(() => { });
    if (server) server.srv.close();
  }
  lines.push('errors: ' + errors.length);
  errors.slice(0, 12).forEach((e) => lines.push('  ! ' + e));
  fs.writeFileSync(OUT, lines.join('\n') + '\n', 'utf8');
  process.stdout.write(lines.join('\n') + '\n');
  process.exitCode = errors.length ? 1 : 0;
}

main();
