#!/usr/bin/env node
'use strict';
/*
 * tools/selftest.js — headless smoke test for the app shell.
 * NOT part of the app: nothing in tools/ is loaded by index.html or sw.js.
 *
 * Usage:  node tools/selftest.js
 * Env:    SELFTEST_BUILD=200  expected BUILD number shown in the header badge
 *                           (default 200)
 *
 * Exit:   0 = page loaded, badge read, screenshot written
 *         1 = failure, one line "FAIL: <reason>" on stderr
 */

const path = require('path');
const fs = require('fs');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const PAGE_URL = 'file:///' + path.join(ROOT, 'index.html').replace(/\\/g, '/');
const SHOT = process.env.SELFTEST_SCREENSHOT || path.join(__dirname, 'selftest.png');
const EXPECTED_BUILD = String(process.env.SELFTEST_BUILD || '247').trim();

const VIEWPORT = { width: 390, height: 844 };

function oneLine(e) {
  const s = (e && (e.message || e.stack)) || String(e);
  return String(s).split(/\r?\n/)[0].trim();
}

function fail(reason) {
  process.stderr.write('FAIL: ' + oneLine(reason) + '\n');
  process.exitCode = 1;
}

function digits(text) {
  const m = String(text || '').match(/\d+/);
  return m ? m[0] : null;
}

async function main() {
  const errors = [];
  const warnings = [];

  if (!fs.existsSync(path.join(ROOT, 'index.html'))) {
    return fail('index.html not found at ' + ROOT);
  }

  let browser = null;
  try {
    browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM_EXECUTABLE || undefined });
  } catch (e) {
    return fail('Chromium launch failed: ' + oneLine(e));
  }

  try {
    const context = await browser.newContext({
      viewport: VIEWPORT,
      screen: VIEWPORT,
      deviceScaleFactor: 3,
      isMobile: true,
      hasTouch: true,
      userAgent:
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 ' +
        '(KHTML, like Gecko) Version/17.0 Mobile/15E152 Safari/604.1',
    });
    const page = await context.newPage();

    page.on('console', (msg) => {
      const type = msg.type();
      if (type === 'error') errors.push(msg.text());
      else if (type === 'warning') warnings.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push('pageerror: ' + oneLine(err)));
    page.on('crash', () => errors.push('page crashed'));

    let response = null;
    try {
      response = await page.goto(PAGE_URL, { waitUntil: 'load', timeout: 30000 });
    } catch (e) {
      return fail('navigation to index.html failed: ' + oneLine(e));
    }
    if (response && !response.ok() && response.status() !== 0) {
      return fail('index.html responded ' + response.status());
    }

    // let deferred boot code (SW_BOOT / layout render) settle
    await page.waitForTimeout(1200);

    // ---- read title + BUILD badge -------------------------------------
    const info = await page.evaluate(() => {
      const SELECTORS = ['#bldg', '#bstamp', '[data-build]', '.bldg', '.build', '#build'];
      const candidates = [];
      for (const sel of SELECTORS) {
        let el = null;
        try {
          el = document.querySelector(sel);
        } catch (e) {
          continue;
        }
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        const text = (el.textContent || '').trim();
        const visible = !!(rect.width || rect.height) && getComputedStyle(el).visibility !== 'hidden';
        candidates.push({ sel, id: el.id || null, text, visible });
      }
      return {
        title: document.title,
        internalBuild:window.SW_BUILD,
        displayVersion:document.getElementById('bldg')?.textContent,
        bootVersion:document.getElementById('boot-version')?.textContent,
        candidates,
        bodyText: document.body ? document.body.innerText || '' : '',
      };
    });

    const usable = info.candidates.filter((c) => c.visible && digits(c.text));
    const pick = usable[0] || info.candidates.filter((c) => digits(c.text))[0] || null;
    let build = info.internalBuild?String(info.internalBuild):pick ? digits(pick.text) : null;
    if(info.internalBuild&&info.displayVersion!==undefined){const n=Number(info.internalBuild),v=Math.floor(n/100)+'.'+String(n%100).padStart(2,'0');if(info.displayVersion!==v||info.bootVersion!==v)return fail('display or boot version mismatch');}
    let buildSource = pick ? pick.sel + ' "' + pick.text + '"' : null;

    if (!build) {
      // last resort: the header prints the stamp as "сб. 48"
      const m = info.bodyText.match(/сб\.?\s*(\d{1,4})/i);
      if (m) {
        build = m[1];
        buildSource = 'body text "сб. ' + m[1] + '"';
      }
    }

    // ---- screenshot ---------------------------------------------------
    let shotOk = false;
    try {
      await page.screenshot({ path: SHOT, fullPage: true });
      shotOk = fs.existsSync(SHOT) && fs.statSync(SHOT).size > 0;
    } catch (e) {
      shotOk = false;
    }

    // ---- report (numbers/counts only, no raw logs) ---------------------
    const out = [];
    out.push('title: ' + (info.title || '(empty)'));
    out.push('build: ' + (build || 'NOT FOUND') + ' (expected ' + EXPECTED_BUILD + ')');
    if (buildSource) out.push('build_source: ' + buildSource);
    out.push('viewport: ' + VIEWPORT.width + 'x' + VIEWPORT.height + ' mobile');
    out.push('console_errors: ' + errors.length);
    out.push('console_warnings: ' + warnings.length);
    out.push('screenshot: ' + (shotOk ? 'tools/selftest.png (yes)' : 'NO'));
    process.stdout.write(out.join('\n') + '\n');

    if (!info.title) return fail('page title is empty');
    if (!build) return fail('BUILD badge not found or has no number');
    if (!shotOk) return fail('screenshot was not saved');
    if (build !== EXPECTED_BUILD) {
      return fail('BUILD mismatch: badge says ' + build + ', expected ' + EXPECTED_BUILD);
    }

    process.exitCode = 0;
  } catch (e) {
    return fail(oneLine(e));
  } finally {
    if (browser) {
      try {
        await browser.close();
      } catch (e) {
        /* ignore */
      }
    }
  }
}

main();
