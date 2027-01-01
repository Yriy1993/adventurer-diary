#!/usr/bin/env node
'use strict';
/* tools/r39c.js — headless размерный стенд для формата обмена (R39c).
   Ничего из tools/ не грузится приложением. Запуск: node tools/r39c.js  */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');

function env() {
  const sb = { console };
  sb.window = sb;
  const el = () => ({ style: {}, dataset: {}, classList: { add() { }, remove() { }, toggle() { }, contains() { return false; } }, appendChild() { }, removeChild() { }, setAttribute() { }, addEventListener() { }, querySelector() { return null; }, querySelectorAll() { return []; }, focus() { }, closest() { return null; }, getBoundingClientRect() { return { width: 0, height: 0, top: 0, left: 0 }; }, textContent: '', innerHTML: '', value: '' });
  sb.document = {
    getElementById: () => null, querySelector: () => null,
    querySelectorAll: () => [], createElement: el, addEventListener() { },
    body: el(), documentElement: el(), head: el(), title: ''
  };
  sb.localStorage = { getItem: () => null, setItem() { }, removeItem() { } };
  sb.navigator = { userAgent: 'node', clipboard: { writeText: () => Promise.resolve() } };
  sb.location = { origin: 'http://x', pathname: '/index.html', hash: '', href: 'http://x/index.html' };
  sb.setTimeout = setTimeout; sb.clearTimeout = clearTimeout; sb.setInterval = setInterval;
  sb.requestAnimationFrame = (f) => setTimeout(f, 0);
  sb.matchMedia = () => ({ matches: false, addEventListener() { } });
  sb.btoa = global.btoa; sb.atob = global.atob;
  sb.TextEncoder = global.TextEncoder; sb.TextDecoder = global.TextDecoder;
  vm.createContext(sb);
  for (const f of ['pako.min.js', 'data1.js', 'data2.js', 'data3.js', 'data4.js', 'data5.js', 'app1.js', 'app6.js']) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), sb, { filename: f });
  }
  return sb;
}

const sb = env();
const D = sb.SW;

function b64u(s) {
  const b = Buffer.from(String(s), 'utf8');
  return b.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function b64uBytes(bytes) {
  return Buffer.from(bytes).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}


/* крупный персонаж: 22 предмета, 14 навыков, 8 черт, 4 изъяна, 6 сил */
function bigChar() {
  const c = D.mk();
  c.name = 'Дрейк';
  c.concept = 'Наёмный клинок из Грейвальда, ветеран пограничных войн';
  c.race = 'human'; c.emb = '⚔️'; c.hue = 42;
  c.folder = 'Группа';
  c.desc = 'Высокий, обветренный, с косым шрамом через левую бровь. Носит старый панцирь с чужого плеча и никогда не снимает перчатки. ' +
    'Говорит мало, считает вслух только деньги. В бою держится левого края строя, прикрывая стрелков.';
  c.notes = 'Долг кузнецу: 120 монет. Письмо от сестры из Хольма. Подозревает, что наниматель знает о засаде у брода больше, чем говорит.';
  c.at = { agility: 6, smarts: 5, spirit: 5, strength: 8, vigor: 7 };
  c.atB = { strength: 1 };
  const skIds = ['fighting', 'shooting', 'athletics', 'notice', 'stealth', 'intimidation', 'persuasion', 'healing', 'riding', 'survival', 'common', 'repair', 'throwing', 'gambling'];
  c.sk = {};
  skIds.forEach((id, i) => { if (D.SK[id]) c.sk[id] = 4 + (i % 3) * 2; });
  c.skB = { fighting: 1, shooting: 1 };
  c.ks = [{ id: D.uid(), name: 'Знание: Грейвальд', v: 6, b: 0 }, { id: D.uid(), name: 'Знание: наёмные отряды', v: 4, b: 0 }];
  c.csk = [{ id: 'u_' + D.uid(), n: 'Знание: осады', a: 'smarts', v: 4, b: 0 }];
  const eIds = ['brawny', 'twoFisted', 'fleetFooted', 'quick', 'block', 'dodge', 'nervesOfSteel', 'levelHeaded'];
  c.ed = eIds.filter((id) => D.find(D.EG, id)).map((id, i) => ({ id, src: i < 2 ? 'racial' : 'paid', count: 1, note: '' }));
  const hIds = ['bloodthirsty', 'mean', 'stubborn', 'obese'];
  c.hi = hIds.filter((id) => D.find(D.HN, id)).map((id) => ({ id, s: 'minor', note: '' }));
  const pIds = ['bolt', 'heal', 'boost', 'protect', 'blast', 'speed'];
  c.pw = pIds.filter((id) => D.find(D.PW, id)).map((id) => ({ id, trap: '' }));
  const gIds = [];
  ['melee', 'ranged', 'armor', 'misc', 'cons'].forEach((cat) => {
    let n = 0;
    D.GE.forEach((g) => { if (g.c === cat && n < 6 && gIds.length < 24) { gIds.push(g.id); n++; } });
  });
  const slots = ['hand1', 'belt', 'torso', 'hand2', '', '', '', 'back', 'back', '', '', '', 'back', 'feet', 'hands', 'head', 'belt', 'belt', '', '', 'belt', 'belt', '', ''];
  c.ge = [];
  gIds.forEach((id, i) => {
    const it = D.find(D.GE, id);
    if (!it) return;
    c.ge.push({
      uid: D.uid(), id: id, qty: (i % 4 === 0 ? 3 : 1), slot: slots[i] || '', free: false,
      left: it.cons ? (it.uses || 1) : null, ov: null, ench: null, instance: !!slots[i]
    });
  });
  c.money = 245;
  c.presets = [
    { n: 'Бой', items: [{ uid: c.ge[0].uid, slot: 'hand1' }, { uid: c.ge[1].uid, slot: 'hand2' }] },
    { n: 'Стрельба', items: [{ uid: c.ge[4].uid, slot: 'hand1' }] },
    null
  ];
  c.vehicles = [{ id: D.uid(), vid: 'horse', name: 'Гнедко', tag: 'конь', items: [], speed: 0, wounds: 0, crits: [], ov: {} }];
  c.res.ben = 3;
  c.res.wo = 1; c.res.fa = 0;
  c.res.extra = [{ id: D.uid(), n: 'Благословение', t: 'wound', v: 1 }];
  c.res.effects = [{ wpn: c.ge[0].uid, src: 'power', n: 'Меткость', t: 2 }];
  c.cmb.wpn = c.ge[0].uid; c.cmb.mode = 'melee'; c.cmb.tn = 4;
  c.sp = { at: 2, sk: 9, fu: 1 };
  c.xp = 27; c.advSpent = 8;
  delete c.id; delete c.ct; delete c.ut;
  return c;
}

const C = bigChar();
const raw = JSON.stringify({ t: 'char', d: C });
const code = D.codePack(raw);

/* справочная таблица ёмкости QR (уровень L, байты) — из R39a */
const QR_BYTES = { 10: 271, 11: 321, 12: 367, 13: 425, 14: 458, 15: 520, 16: 586, 17: 644, 18: 718, 19: 792, 20: 858 };
function qrVer(len) { for (const v of Object.keys(QR_BYTES)) if (len <= QR_BYTES[v]) return +v; return null; }

function mask(o) {
  if (Array.isArray(o)) return o.map(mask);
  if (!o || typeof o !== 'object') return o;
  const r = {};
  for (const k in o) {
    if (k === 'ct' || k === 'ut' || k === 'uid' || k === 'wpn' || k === 'car' || (k === 'id' && (o.vid !== undefined || o.uid !== undefined || /^u?_?[a-z0-9]{10,}$/.test(String(o[k]))))) r[k] = '*';
    else r[k] = mask(o[k]);
  }
  return r;
}
function deep(a, b, p) {
  if (typeof a !== typeof b) return (p || '') + ': type ' + typeof a + '/' + typeof b;
  if (!a || typeof a !== 'object') return a === b ? null : (p || '') + ': ' + JSON.stringify(a) + ' != ' + JSON.stringify(b);
  if (Array.isArray(a) !== Array.isArray(b)) return (p || '') + ': array mismatch';
  const ka = Object.keys(a), kb = Object.keys(b);
  if (ka.length !== kb.length) return (p || '') + ': keys ' + ka.length + '/' + kb.length;
  for (const k of ka) { if (!(k in b)) return (p || '') + ': missing ' + k; const d = deep(a[k], b[k], (p ? p + '.' : '') + k); if (d) return d; }
  return null;
}
const back = D.codeUnpack(code);
let rt = 'FAIL';
try {
  const bo = JSON.parse(back);
  const d = deep(mask(D.norm(C)), mask(D.norm(bo.d)));
  rt = d ? 'FAIL ' + d : 'OK';
} catch (e) { rt = 'FAIL ' + e.message; }

const oldZ = 'z' + b64uBytes(sb.pako.deflate(raw));
const oldPlain = b64u(raw);
let legacy = 'FAIL';
try { legacy = 'z:' + (D.codeUnpack(oldZ) === raw ? 'OK' : 'FAIL') + ' plain:' + (D.codeUnpack(oldPlain) === raw ? 'OK' : 'FAIL'); }
catch (e) { legacy = 'FAIL ' + e.message; }

const out = [];
out.push('catalogs: gear=' + D.GE.length + ' sk=' + D.SS.length + ' ed=' + D.EG.length + ' hi=' + D.HN.length + ' pw=' + D.PW.length);
out.push('char: items=' + C.ge.length + ' skills=' + Object.keys(C.sk).length + ' edges=' + C.ed.length + ' hinds=' + C.hi.length + ' powers=' + C.pw.length);
out.push('raw_json: ' + raw.length);
out.push('code: ' + code.length + ' (' + code.charAt(0) + ')');
const ul = code.length + 23;
out.push('qr: ' + (qrVer(ul) ? 'v' + qrVer(ul) : 'too big') + ' (url ' + ul + ')');
out.push('roundtrip: ' + rt);
out.push('legacy: ' + legacy);

/* прикидка выигрыша от каталожных индексов: те же данные, но id → '#<tag><base36>' */
const ix = {};
const cat = [['g', D.GE], ['s', D.SS], ['e', D.EG], ['h', D.HN], ['p', D.PW]];
cat.forEach(([tag, list]) => list.forEach((o, i) => { if (o && typeof o.id === 'string' && !ix[o.id]) ix[o.id] = '#' + tag + i.toString(36); }));
function sim(o) {
  if (typeof o === 'string') return ix[o] || o;
  if (!o || typeof o !== 'object') return o;
  if (Array.isArray(o)) return o.map(sim);
  const r = {};
  for (const k in o) r[ix[k] || k] = sim(o[k]);
  return r;
}
const sRaw = JSON.stringify({ t: 'char', d: C });
const sIx = JSON.stringify(sim({ t: 'char', d: C }));
const z1 = sb.pako.deflateRaw(sRaw, { level: 9 }).length;
const z2 = sb.pako.deflateRaw(sIx, { level: 9 }).length;
out.push('sim(no slim): raw ' + sRaw.length + '→' + sIx.length + ' chars, deflate ' + z1 + '→' + z2 + ' bytes, b64 ' +
  b64uBytes(sb.pako.deflateRaw(sRaw, { level: 9 })).length + '→' + b64uBytes(sb.pako.deflateRaw(sIx, { level: 9 })).length);
out.push('text share: desc+notes=' + (C.desc.length + C.notes.length) + ' chars raw');
function zlen(o) { return sb.pako.deflateRaw(JSON.stringify(o), { level: 9 }).length; }
const noText = JSON.parse(JSON.stringify(C)); noText.desc = ''; noText.notes = '';
const noGe = JSON.parse(JSON.stringify(C)); noGe.ge = [];
out.push('skeleton (empty char, slim): ' + D.codePack(JSON.stringify({ t: 'char', d: D.mk() })).length);

/* --- приёмочные проверки R39c ------------------------------------------------- */
function fromB64u(s) { return Buffer.from(String(s).replace(/-/g, '+').replace(/_/g, '/'), 'base64'); }
function iRebuild(code, fn) {
  const txt = sb.pako.inflateRaw(fromB64u(code.slice(1)), { to: 'string' });
  return 'i' + b64uBytes(sb.pako.deflateRaw(fn(txt), { level: 9 }));
}
const t = [];
/* (1) вынужденный старый путь 'b': подменяем первый deflateRaw на заведомо длинный */
const orig = sb.pako.deflateRaw;
let call = 0;
sb.pako.deflateRaw = function (d, o) { call++; return call === 1 ? orig(require('crypto').randomBytes(4000), o) : orig(d, o); };
let forced = '';
try { forced = D.codePack(raw); } catch (e) { forced = 'ERR ' + e.message; }
sb.pako.deflateRaw = orig;
let fb = 'FAIL';
try {
  const bo = JSON.parse(D.codeUnpack(forced));
  const d = deep(mask(D.norm(C)), mask(D.norm(bo.d)));
  fb = forced.charAt(0) + ':' + (d ? 'FAIL ' + d : 'OK');
} catch (e) { fb = 'FAIL ' + e.message; }
t.push('forced-legacy-b: ' + fb);
/* (2) чужой номер каталога: ссылка остаётся строкой, без исключения */
let oor = 'FAIL';
try {
  const bad = iRebuild(code, (s) => s.replace(/#g/g, '#Q'));
  const bo = JSON.parse(D.codeUnpack(bad));
  const g = bo.d.ge[0] && bo.d.ge[0].id;
  oor = (typeof g === 'string' && g.charAt(0) === '#' && g.charAt(1) === 'Q') ? 'OK (kept "' + g + '")' : 'FAIL ' + JSON.stringify(g);
} catch (e) { oor = 'FAIL ' + e.message; }
t.push('unknown-ref: ' + oor);
/* (3) предмет и правила — короткие коды, метка выбирается по факту */
const itCode = D.codePack(JSON.stringify({ t: 'item', d: D.GE[0] }));
const ruCode = D.codePack(JSON.stringify({ t: 'rules', d: { rules: D.S.rules, states: D.S.states } }));
const same = (a, b) => { const d = deep(mask(a), mask(b)); return d ? 'FAIL ' + d : 'OK'; };
t.push('item: ' + itCode.length + ' (' + itCode.charAt(0) + ') ' + same(D.GE[0], JSON.parse(D.codeUnpack(itCode)).d));
t.push('rules: ' + ruCode.length + ' (' + ruCode.charAt(0) + ') ' + same({ rules: D.S.rules, states: D.S.states }, JSON.parse(D.codeUnpack(ruCode)).d));
out.push('acceptance:');
t.forEach((x) => out.push('  ' + x));
console.log(out.join('\n'));

// The historical probe printed FAIL but exited 0; make acceptance failures
// machine-readable, without treating the measured QR length itself as failure.
const failures=(rt==='OK'?0:1)+(legacy.includes('z:OK')?0:1)+(legacy.includes('plain:OK')?0:1)+t.filter(x=>x.includes('FAIL')).length;
console.log((7-failures)+' PASS / '+failures+' FAIL codec acceptance checks');
if(failures)process.exitCode=1;
