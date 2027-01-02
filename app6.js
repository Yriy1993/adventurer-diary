/* Дневник Авантюриста · Deluxe — приложение 6: справочник, правила стола, заметки, обмен кодом */
(function () {
  'use strict';
  var D = (window.SW = window.SW || {});
  var esc = D.esc, ic = D.ic, dl = D.dl, cl = D.cl, cp = D.cp;
  var A = D.act;

  /* ================= QR ================= */
  var QR = (function () {
    var EXP = new Array(512), LOG = new Array(256), x = 1, i;
    for (i = 0; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 0x100) x ^= 0x11D; }
    for (i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
    function mul(a, b) { return (a === 0 || b === 0) ? 0 : EXP[LOG[a] + LOG[b]]; }
    function poly(n) {
      var g = [1], j, t, ng;
      for (t = 0; t < n; t++) {
        ng = [];
        for (j = 0; j <= g.length; j++) ng.push(0);
        for (j = 0; j < g.length; j++) { ng[j] ^= g[j]; ng[j + 1] ^= mul(g[j], EXP[t]); }
        g = ng;
      }
      return g;
    }
    function ecc(data, n) {
      var g = poly(n), res = [], k, j;
      for (k = 0; k < n; k++) res.push(0);
      for (k = 0; k < data.length; k++) {
        var f = data[k] ^ res[0];
        res.shift(); res.push(0);
        for (j = 0; j < n; j++) res[j] ^= mul(g[j + 1], f);
      }
      return res;
    }
    /* Версии 1–20, уровень коррекции L (ISO/IEC 18004):
       [ecc на блок, блоков1, данных1, блоков2, данных2] */
    var SPEC = {
      1: [7, 1, 19, 0, 0], 2: [10, 1, 34, 0, 0], 3: [15, 1, 55, 0, 0], 4: [20, 1, 80, 0, 0],
      5: [26, 1, 108, 0, 0], 6: [18, 2, 68, 0, 0], 7: [20, 2, 78, 0, 0], 8: [24, 2, 97, 0, 0],
      9: [30, 2, 116, 0, 0], 10: [18, 2, 68, 2, 69], 11: [20, 4, 81, 0, 0], 12: [24, 2, 92, 2, 93],
      13: [26, 4, 107, 0, 0], 14: [30, 3, 115, 1, 116], 15: [22, 5, 87, 1, 88], 16: [24, 5, 98, 1, 99],
      17: [28, 1, 107, 5, 108], 18: [30, 5, 120, 1, 121], 19: [28, 3, 113, 4, 114], 20: [28, 3, 107, 5, 108]
    };
    /* Координаты центров выравнивающих узоров (декартово произведение минус три угла) */
    var ALIGN = {
      1: [], 2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30], 6: [6, 34], 7: [6, 22, 38], 8: [6, 24, 42],
      9: [6, 26, 46], 10: [6, 28, 50], 11: [6, 30, 54], 12: [6, 32, 58], 13: [6, 34, 62], 14: [6, 26, 46, 66],
      15: [6, 26, 48, 70], 16: [6, 26, 50, 74], 17: [6, 30, 54, 78], 18: [6, 30, 56, 82],
      19: [6, 30, 58, 86], 20: [6, 34, 62, 90]
    };
    function fmtBits(mask) {
      var d = (1 << 3) | mask, v = d << 10, k;
      for (k = 4; k >= 0; k--) if ((v >> (k + 10)) & 1) v ^= 0x537 << k;
      return ((d << 10) | v) ^ 0x5412;
    }
    function verBits(ver) {
      var v = ver << 12, k;
      for (k = 5; k >= 0; k--) if ((v >> (k + 12)) & 1) v ^= 0x1F25 << k;
      return (ver << 12) | v;
    }
    function maskFn(k, r, c) {
      switch (k) {
        case 0: return (r + c) % 2 === 0;
        case 1: return r % 2 === 0;
        case 2: return c % 3 === 0;
        case 3: return (r + c) % 3 === 0;
        case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
        case 5: return (r * c) % 2 + (r * c) % 3 === 0;
        case 6: return ((r * c) % 2 + (r * c) % 3) % 2 === 0;
        default: return ((r + c) % 2 + (r * c) % 3) % 2 === 0;
      }
    }
    function bytes(s) {
      if (window.TextEncoder) return Array.prototype.slice.call(new TextEncoder().encode(s));
      var e = unescape(encodeURIComponent(s)), a = [];
      for (var q = 0; q < e.length; q++) a.push(e.charCodeAt(q));
      return a;
    }
    function make(text) {
      var data = bytes(text), ver = 0, v, spec, dcap;
      for (v = 1; v <= 20; v++) {
        spec = SPEC[v];
        dcap = spec[1] * spec[2] + spec[3] * spec[4];
        var need = 4 + (v < 10 ? 8 : 16) + data.length * 8;
        if (need <= dcap * 8) { ver = v; break; }
      }
      if (!ver) return null;
      spec = SPEC[ver];
      dcap = spec[1] * spec[2] + spec[3] * spec[4];
      var bits = [], k, j;
      function put(val, cnt) { for (var q = cnt - 1; q >= 0; q--) bits.push((val >> q) & 1); }
      put(4, 4);
      put(data.length, ver < 10 ? 8 : 16);
      for (k = 0; k < data.length; k++) put(data[k], 8);
      var term = Math.min(4, dcap * 8 - bits.length);
      for (k = 0; k < term; k++) bits.push(0);
      while (bits.length % 8) bits.push(0);
      var cw = [];
      for (k = 0; k < bits.length; k += 8) {
        var b = 0;
        for (j = 0; j < 8; j++) b = (b << 1) | bits[k + j];
        cw.push(b);
      }
      var pads = [0xEC, 0x11], pi = 0;
      while (cw.length < dcap) { cw.push(pads[pi % 2]); pi++; }
      var blocks = [], eccs = [], off = 0, bi;
      for (bi = 0; bi < spec[1]; bi++) {
        var blk = cw.slice(off, off + spec[2]); off += spec[2];
        blocks.push(blk); eccs.push(ecc(blk, spec[0]));
      }
      for (bi = 0; bi < spec[3]; bi++) {
        var blk2 = cw.slice(off, off + spec[4]); off += spec[4];
        blocks.push(blk2); eccs.push(ecc(blk2, spec[0]));
      }
      var out = [], maxD = Math.max(spec[2], spec[4] || 0);
      for (k = 0; k < maxD; k++) for (j = 0; j < blocks.length; j++) if (k < blocks[j].length) out.push(blocks[j][k]);
      for (k = 0; k < spec[0]; k++) for (j = 0; j < eccs.length; j++) out.push(eccs[j][k]);
      var n = 17 + 4 * ver, m = [], fx = [];
      for (k = 0; k < n; k++) {
        var row = [], fr = [];
        for (j = 0; j < n; j++) { row.push(0); fr.push(false); }
        m.push(row); fx.push(fr);
      }
      function set(r, c, val) { m[r][c] = val; fx[r][c] = true; }
      function finder(r0, c0) {
        for (var dr = -1; dr < 8; dr++) for (var dc = -1; dc < 8; dc++) {
          var r = r0 + dr, c = c0 + dc;
          if (r < 0 || r >= n || c < 0 || c >= n) continue;
          var ins = dr >= 0 && dr < 7 && dc >= 0 && dc < 7;
          set(r, c, ins && (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4)) ? 1 : 0);
        }
      }
      finder(0, 0); finder(0, n - 7); finder(n - 7, 0);
      for (k = 8; k < n - 8; k++) { var tv = k % 2 === 0 ? 1 : 0; set(6, k, tv); set(k, 6, tv); }
      var ap = ALIGN[ver];
      for (var a = 0; a < ap.length; a++) for (var b2 = 0; b2 < ap.length; b2++) {
        var rr = ap[a], cc = ap[b2];
        if ((rr <= 8 && cc <= 8) || (rr <= 8 && cc >= n - 9) || (rr >= n - 9 && cc <= 8)) continue;
        for (var dr2 = -2; dr2 <= 2; dr2++) for (var dc2 = -2; dc2 <= 2; dc2++) {
          set(rr + dr2, cc + dc2, Math.max(Math.abs(dr2), Math.abs(dc2)) !== 1 ? 1 : 0);
        }
      }
      for (k = 0; k < 9; k++) { if (!fx[8][k]) set(8, k, 0); if (!fx[k][8]) set(k, 8, 0); }
      for (k = 0; k < 8; k++) { if (!fx[8][n - 1 - k]) set(8, n - 1 - k, 0); if (!fx[n - 1 - k][8]) set(n - 1 - k, 8, 0); }
      set(n - 8, 8, 1);
      if (ver >= 7) {
        var bv = verBits(ver);
        for (k = 0; k < 18; k++) {
          var bit = (bv >> k) & 1, aa = n - 11 + k % 3, bb = Math.floor(k / 3);
          set(bb, aa, bit); set(aa, bb, bit);
        }
      }
      var idx = 0, up = true, col = n - 1, total = out.length * 8;
      while (col > 0) {
        if (col === 6) col--;
        for (k = 0; k < n; k++) {
          var r2 = up ? n - 1 - k : k;
          for (j = 0; j < 2; j++) {
            var c2 = col - j;
            if (!fx[r2][c2]) {
              m[r2][c2] = idx < total ? ((out[idx >> 3] >> (7 - (idx & 7))) & 1) : 0;
              idx++;
            }
          }
        }
        up = !up; col -= 2;
      }
      var best = null, bestScore = Infinity;
      for (var mk = 0; mk < 8; mk++) {
        var cand = [];
        for (k = 0; k < n; k++) cand.push(m[k].slice());
        for (k = 0; k < n; k++) for (j = 0; j < n; j++) if (!fx[k][j] && maskFn(mk, k, j)) cand[k][j] ^= 1;
        var fm = fmtBits(mk);
        for (k = 0; k < 15; k++) {
          var fb = (fm >> k) & 1;
          if (k < 6) cand[8][k] = fb;
          else if (k === 6) cand[8][7] = fb;
          else if (k === 7) cand[8][8] = fb;
          else if (k === 8) cand[7][8] = fb;
          else cand[14 - k][8] = fb;
          if (k < 8) cand[8][n - 1 - k] = fb;
          else cand[n - 15 + k][8] = fb;
        }
        var dark = 0, runPen = 0, r3, c3;
        for (k = 0; k < n; k++) for (j = 0; j < n; j++) dark += cand[k][j];
        for (k = 0; k < n; k++) {
          var runR = 1, runC = 1;
          for (j = 1; j < n; j++) {
            runR = cand[k][j] === cand[k][j - 1] ? runR + 1 : 1;
            runC = cand[j][k] === cand[j - 1][k] ? runC + 1 : 1;
            if (runR === 5) runPen += 3; else if (runR > 5) runPen++;
            if (runC === 5) runPen += 3; else if (runC > 5) runPen++;
          }
        }
        for (r3 = 0; r3 < n - 1; r3++) for (c3 = 0; c3 < n - 1; c3++) {
          var vv = cand[r3][c3];
          if (vv === cand[r3][c3 + 1] && vv === cand[r3 + 1][c3] && vv === cand[r3 + 1][c3 + 1]) runPen += 3;
        }
        var score = runPen + Math.floor(Math.abs(dark * 100 / (n * n) - 50) / 5) * 10;
        if (score < bestScore) { bestScore = score; best = cand; }
      }
      return best;
    }
    return {
      ok: function (t) { return !!make(t); },
      svg: function (text, px) {
        var m = make(text);
        if (!m) return '';
        var n = m.length, q = 4, size = n + q * 2, d = '', r, c;
        for (r = 0; r < n; r++) for (c = 0; c < n; c++) if (m[r][c]) d += 'M' + (c + q) + ' ' + (r + q) + 'h1v1h-1z';
        return '<svg viewBox="0 0 ' + size + ' ' + size + '" width="' + px + '" height="' + px +
          '" shape-rendering="crispEdges"><rect width="' + size + '" height="' + size + '" fill="#fff"/>' +
          '<path d="' + d + '" fill="#08191a"/></svg>';
      }
    };
  })();

  function b64u(s) {
    return btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function unb64u(t) {
    t = String(t).replace(/-/g, '+').replace(/_/g, '/');
    while (t.length % 4) t += '=';
    return decodeURIComponent(escape(atob(t)));
  }
  /* Код обмена сжимается. Открытый base64 раздувал персонажа до ~2.8 КБ: в QR такой
     объём не влезает, а в мессенджере строка рвётся на несколько сообщений. Теперь
     JSON → pako.deflate → base64url, а к результату приписан префикс 'z' (метка
     формата). Коды без префикса читаются по-старому: JSON всегда начинается с «{»,
     его base64 — всегда с «eyJ», так что 'z' с прежним форматом не пересекается. */
  function b64uBytes(u8) {
    var s = '', i, CH = 0x8000;
    for (i = 0; i < u8.length; i += CH) s += String.fromCharCode.apply(null, u8.subarray(i, i + CH));
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function bytesOfB64u(t) {
    t = String(t).replace(/-/g, '+').replace(/_/g, '/');
    while (t.length % 4) t += '=';
    var s = atob(t), u = new Uint8Array(s.length), i;
    for (i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
    return u;
  }
  function pack(s) {
    try { if (window.pako) return 'z' + b64uBytes(pako.deflate(String(s))); } catch (e) { }
    return b64u(s); /* без pako — прежний длинный код, приём совместим */
  }
  function unpack(t) {
    t = String(t || '');
    if (t.charAt(0) !== 'z') return unb64u(t);
    if (!window.pako) throw new Error('нет модуля сжатия pako.min.js');
    return pako.inflate(bytesOfB64u(t.slice(1)), { to: 'string' });
  }
  /* --- R39b: компактный код ----------------------------------------------------
     Прежний 'z' выдавал на персонажа ~1388 символов. Причины: в JSON ехали полные
     имена полей, значения, совпадающие с шаблоном D.mk() (их всё равно добирает
     D.norm), и по 13 случайных символов uid на каждый предмет — случайные строки
     deflate не сжимает вовсе. Теперь объект «сушится» ДО сжатия: ключи → коды PK
     (порядок задаёт PK_LONG), null/false/''/пустые объекты/значения шаблона
     выбрасываются, uid заменяются ссылками '~n' и на приёме рождаются заново —
     внутри кода они нужны только для связей (наборы, эффекты, wpn, car).
     Сжатие — deflateRaw level 9 (без заголовка zlib и adler, −6 байт), кодирование
     — прежний base64url: 64 знака = 6 бит, плотнее в строке '#p=' не позволяет
     алфавит приёма (payloadOf). Метки: 'b' — сушёный deflate, 'j' — сушёный JSON
     без сжатия (на мелких кодах короче deflate), 'z' — прежний deflate, без метки
     — прежний открытый base64. Приём понимает все четыре, старые коды не тронуты. */
  var PK_LONG = ['name', 'concept', 'race', 'emb', 'hue', 'wild', 'desc', 'notes', 'folder',
    'atB', 'skB', 'csk', 'injuries', 'states', 'quill', 'injPicks', 'advSpent', 'attrUpRanks',
    'locked', 'money', 'chaMod', 'ground', 'presets', 'vehicles', 'vehActive', 'res', 'cmb',
    'rules', 'combat', 'uid', 'vid', 'tag', 'items', 'speed', 'wounds', 'crits', 'price',
    'free', 'qty', 'slot', 'left', 'mag', 'magMax', 'ench', 'instance', 'homeSlot', 'focusMode',
    'car', 'carActive', 'cap', 'landedAt', 'note', 'narr', 'temp', 'trap', 'hind', 'perm',
    'src', 'count', 'row', 'ben', 'card', 'extra', 'effects', 'log', 'cur', 'max', 'raises',
    'shots', 'wpn', 'bonuses', 'dmg', 'actFree', 'actCap', 'gang', 'atks', 'other', 'mode',
    'tpar', 'range', 'cover', 'light', 'size', 'starred', 'bleedShown', 'dyingShown', 'adren',
    'adrenLeft', 'handPower', 'handMode', 'handUsed', 'power1', 'power2'];
  var PK = {}, RPK = {}, PKN = 0, PKBASE = null, PKDROP = false;
  var PKTX = { char: 'c', item: 'i', veh: 'v', rules: 'r' };
  var PKXT = { c: 'char', i: 'item', v: 'veh', r: 'rules' };
  (function () {
    /* коды только из заглавных: в данных нет ключей с заглавной буквы, поэтому
       обратное развёртывание не может столкнуться с настоящим именем поля */
    var A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', i, c;
    for (i = 0; i < PK_LONG.length; i++) {
      c = A.charAt(i % 26) + (i >= 26 ? String(Math.floor(i / 26)) : '');
      PK[PK_LONG[i]] = c; RPK[c] = PK_LONG[i];
    }
  })();
  /* --- R39c: каталожные индексы ------------------------------------------------
     Каталоги (D.GE, D.SS, D.EG, D.HN, D.PW) одинаковы на всех устройствах этой
     сборки, поэтому имя записи можно не передавать — достаточно её номера.
     Ссылка: '#<tag><base36>': '#g3' — четвёртый предмет D.GE, '#sa' — навык,
     '#e2' — черта, '#h7' — изъян, '#p0' — сила. Именно СТРОКА, а не число:
     числовое значение в данных (кость, запас, цена) неотличимо от номера, и
     обратное развёртывание испортило бы настоящие числа; строки с '#' в данных
     не встречаются, кроме этих ссылок.
     Новый формат помечен меткой 'i' (сушёный deflate с индексами). Приём:
     'i' — ссылки разворачиваются по текущему каталогу; номер вне каталога
     (каталог разошёлся между сборками) остаётся строкой '#g3' — данные не
     теряются и не подменяются чужой записью, предмет просто не узнан.
     Старые метки 'b', 'j', 'z' и код без метки читаются прежним путём. */
  var IXM = null, IXR = null;
  function ixBuild() {
    if (IXM) return IXM;
    IXM = {}; IXR = {};
    var tags = [['g', D.GE], ['s', D.SS], ['e', D.EG], ['h', D.HN], ['p', D.PW]], t, list, i, id, ref;
    for (t = 0; t < tags.length; t++) {
      list = tags[t][1] || [];
      for (i = 0; i < list.length; i++) {
        id = list[i] && list[i].id;
        /* первый каталог выигрывает: свои записи (u_…) в индекс не попадают */
        if (typeof id !== 'string' || !id || IXM[id] !== undefined) continue;
        ref = '#' + tags[t][0] + i.toString(36);
        IXM[id] = ref; IXR[ref] = id;
      }
    }
    return IXM;
  }
  /* Object-карта отвечает на чужие имена ('constructor' и т.п.) функцией — берём только строки */
  function ixGet(m, s) { var v = m[s]; return typeof v === 'string' ? v : s; }
  function pkIx(o) {
    var r, k;
    if (typeof o === 'string') { ixBuild(); return ixGet(IXM, o); }
    if (!o || typeof o !== 'object') return o;
    ixBuild();
    if (Array.isArray(o)) {
      r = [];
      for (k = 0; k < o.length; k++) r.push(pkIx(o[k]));
      return r;
    }
    r = {};
    for (k in o) r[ixGet(IXM, k)] = pkIx(o[k]);
    return r;
  }
  function pkUnIx(o) {
    var r, k;
    // Receiver may never have shared a payload in this session.
    ixBuild();
    if (typeof o === 'string') return ixGet(IXR, o);
    if (!o || typeof o !== 'object') return o;
    if (Array.isArray(o)) {
      r = [];
      for (k = 0; k < o.length; k++) r.push(pkUnIx(o[k]));
      return r;
    }
    r = {};
    for (k in o) r[ixGet(IXR, k)] = pkUnIx(o[k]);
    return r;
  }

  function pkEq(a, b) {
    if (a === b) return true;
    if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
    if (Array.isArray(a) !== Array.isArray(b)) return false;
    var ka = Object.keys(a), i;
    if (ka.length !== Object.keys(b).length) return false;
    for (i = 0; i < ka.length; i++) if (!pkEq(a[ka[i]], b[ka[i]])) return false;
    return true;
  }
  function pkBase() {
    if (!PKBASE) {
      PKBASE = {};
      try { var b = D.mk(); for (var k in b) PKBASE[k] = b[k]; } catch (e) { }
      delete PKBASE.id; delete PKBASE.ct; delete PKBASE.ut;
    }
    return PKBASE;
  }
  /* первая проходка: какие uid вообще встречаются (uid предметов и id транспорта) */
  function pkUids(o, map) {
    var k, v;
    if (Array.isArray(o)) { for (k = 0; k < o.length; k++) pkUids(o[k], map); return; }
    if (!o || typeof o !== 'object') return;
    for (k in o) {
      v = o[k];
      if (typeof v === 'string') {
        if ((k === 'uid' || (k === 'id' && o.vid !== undefined)) && v && !map[v]) map[v] = '~' + (++PKN);
      } else pkUids(v, map);
    }
  }
  function pkSlim(o, map, base, keepScalars) {
    var r, k, v;
    if (typeof o === 'string') return map[o] || o;
    if (!o || typeof o !== 'object') return o;
    if (Array.isArray(o)) {
      r = [];
      for (k = 0; k < o.length; k++) r.push(pkSlim(o[k], map, null, keepScalars));
      return r;
    }
    r = {};
    for (k in o) {
      v = o[k];
      if (v === undefined || !keepScalars && (v === null || v === false || v === '')) continue;
      if (PKDROP && typeof v === 'object' && !Object.keys(v).length) continue; /* {} и [] — шаблон */
      if (base && base[k] !== undefined && pkEq(v, base[k])) continue;  /* равно D.mk() */
      r[PK[k] || k] = pkSlim(v, map, null, keepScalars);
    }
    return r;
  }
  function pkFat(o, ids) {
    var r, k, i;
    if (typeof o === 'string') {
      if (/^~\d+$/.test(o)) { i = o.slice(1); if (!ids[i]) ids[i] = D.uid(); return ids[i]; }
      return o;
    }
    if (!o || typeof o !== 'object') return o;
    if (Array.isArray(o)) {
      r = [];
      for (k = 0; k < o.length; k++) r.push(pkFat(o[k], ids));
      return r;
    }
    r = {};
    for (k in o) r[RPK[k] || k] = pkFat(o[k], ids);
    return r;
  }
  function pkObj(o, ix) {
    var t = o && o.t, d, map = {};
    try { d = o && o.d ? JSON.parse(JSON.stringify(o.d)) : {}; } catch (e) { d = {}; }
    /* вычисляемое и служебное: id и время выдаются заново, журнал боя не передаём */
    if (t === 'char') { delete d.id; delete d.ct; delete d.ut; if (d.res) delete d.res.log; }
    if (Array.isArray(d.ground)) d.ground.forEach(function (g) { delete g.landedAt; });
    PKN = 0;
    PKDROP = (t === 'char');   /* пустые контейнеры выбрасываем только там, где приём идёт через D.norm */
    pkUids(d, map);
    if (ix) d = pkIx(d);       /* R39c: имена каталога → ссылки '#g3' (uid ссылки '~1' это не трогает) */
    return [PKTX[t] || '', pkSlim(d, map, t === 'char' ? pkBase() : null, t === 'rules')];
  }
  function pkOpen(s, ix) {
    var o = JSON.parse(s), d;
    if (!Array.isArray(o)) return s;
    d = pkFat(o[1], {});
    if (ix) d = pkUnIx(d);     /* R39c: ссылки '#g3' → имена каталога */
    return JSON.stringify({ t: PKXT[o[0]] || 'char', d: d });
  }
  /* последнее определение pack/unpack в файле — работает оно; call-sites не тронуты */
  pack = function (s) {
    var txt = String(s);
    try {
      if (window.pako) {
        var o = JSON.parse(txt), best = null, c, z;
        /* R39c: три варианта, побеждает короткий — индексы выигрывают на крупных
           кодах, на мелких разница нулевая и остаётся прежний 'j'/'b' */
        try {
          c = JSON.stringify(pkObj(o, true));
          best = 'i' + b64uBytes(pako.deflateRaw(c, { level: 9 }));
        } catch (e) { best = null; }
        c = JSON.stringify(pkObj(o, false));
        z = 'b' + b64uBytes(pako.deflateRaw(c, { level: 9 }));
        if (!best || z.length < best.length) best = z;
        z = 'j' + b64u(c);
        if (z.length < best.length) best = z;
        return best;
      }
    } catch (e) { }
    return b64u(txt); /* без pako — прежний длинный код, приём совместим */
  };
  unpack = function (t) {
    t = String(t || '').trim();
    var f = t.charAt(0), s;
    if (f === 'z' || f === 'b' || f === 'i') {
      if (!window.pako) throw new Error('нет модуля сжатия pako.min.js');
      s = (f === 'z' ? pako.inflate : pako.inflateRaw)(bytesOfB64u(t.slice(1)), { to: 'string' });
      if (f === 'z') return s;
      return pkOpen(s, f === 'i');
    }
    if (f === 'j') return pkOpen(unb64u(t.slice(1)));
    return unb64u(t); /* прежний открытый base64: JSON начинается с '{' → 'eyJ' */
  };
  /* R39c: точки входа формата для стенда tools/r39c.js (в приложении не используются) */
  D.codePack = pack; D.codeUnpack = unpack;


  function payloadOf(text) {
    var t = String(text || '').trim();
    var m = /[#&]p=([A-Za-z0-9\-_]+)/.exec(t);
    return m ? m[1] : t;
  }
  D.shareModal = function (title, payload, extra) {
    var url = location.origin + location.pathname + '#p=' + payload;
    var fits = QR.ok(url);
    D.modal('<div class="mh"><h3>' + esc(title) + '</h3><button class="ib" data-a="mclose">' + ic('x') + '</button></div>' +
      '<div class="mb"><p>Отсканируйте код камерой или передайте строку сообщением. ' +
      'Приём — кнопка «Принять по коду» у получателя.</p>' +
      (fits ? '<div class="qrwrap">' + QR.svg(url, 244) + '</div>'
        : '<div class="rnote">Данные слишком велики для QR-кода. Передайте строку ниже или выгрузите JSON-файл.</div>') +
      '<textarea style="min-height:86px;font:11px var(--mo)" readonly>' + esc(url) + '</textarea>' +
      '<p class="sub" style="margin-top:6px">Символов: ' + url.length + (fits ? ' · код читается камерой' : ' · используйте строку или файл') + '</p></div>' +
      '<div class="mf">' + (extra || '') +
      '<button class="btn bo" data-a="qrcopy">' + ic('copy') + ' Копировать строку</button>' +
      '<button class="btn bg" data-a="mclose">Готово</button></div>');
  };
  D.qrShare = function (id) {
    var c = D.get(id);
    if (!c) return;
    var o = cp(c);
    delete o.id;
    D.shareModal('Код персонажа · ' + (c.name || 'герой'), pack(JSON.stringify({ t: 'char', d: o })),
      '<button class="btn bo" data-a="exp" data-id="' + id + '">' + ic('down') + ' JSON</button>');
  };
  D.rulesShare = function () {
    D.shareModal('Код локальных правил стола', pack(JSON.stringify({ t: 'rules', d: { rules: D.S.rules, states: D.S.states } })));
  };
  D.vehShare = function () {
    var c = D.cur();
    if (!c || !c.vehicles.length) { D.toast('Нет транспорта для передачи', 'err'); return; }
    var v = c.vehicles[c.vehActive];
    D.shareModal('Код транспорта · ' + (v.name || (D.veh(v.vid) || {}).n || 'машина'),
      pack(JSON.stringify({ t: 'veh', d: v })));
  };
  D.itemShare = function (uid) {
    var c = D.cur();
    if (!c) return;
    var g = D.findU(c.ge, uid), i = g ? D.itemOf(c, g) : null;
    if (!g || !i) { D.toast('Предмет не найден', 'err'); return; }
    if(D.hasInventoryChildren(c,g)){D.toast('Код не переносит содержимое. Сначала освободите контейнер или используйте имущество кампании','err');return;}
    var o = { id: g.id, n: i.n, c: i.c, era: i.era, qty: g.qty, free: g.free, ov: g.ov&&D.cp(g.ov), ench: g.ench };
    if(D.impactOf&&['melee','ranged','ammo','shield'].includes(i.c)){var impact=D.impactOf(i);if(impact.physical!=='unknown'||impact.extra!=='unknown'||i.physicalType!=null||i.extraImpact!=null){o.ov=Object.assign({},o.ov||{},{impact:{physicalType:impact.physical,extraImpact:impact.extra}});}}
    ['p', 'w', 'sz', 'dmg', 'rg', 'rof', 'sh', 'ap', 'ms', 'par', 'reach', 'covArmor', 'ar', 'arBullet',
     'apCancel', 'two', 'auto', 'semi', 'burst3', 'shotgun', 'heavy', 'reload', 'positional', 'tpl',
     'capM', 'capL', 'beltMax', 'backMax', 'loadPlus', 'cons', 'uses', 'eff', 'effv', 'effpw', 'note', 'ammo', 'd']
      .forEach(function (k) { if (i[k] != null) o[k] = i[k]; });
    D.shareModal('Код предмета · ' + i.n, pack(JSON.stringify({ t: 'item', d: o })),
      '<button class="btn bd" data-a="itemgive" data-id="' + uid + '">' + ic('share') + ' Передать и убрать у себя</button>');
  };
  D.itemReceive = function () {
    D.modal('<div class="mh"><h3>Принять предмет</h3><button class="ib" data-a="mclose">' + ic('x') + '</button></div>' +
      '<div class="mb"><p>Вставьте код предмета от другого игрока. Предмет появится в инвентаре открытого персонажа ' +
      'и соберётся в стак с одинаковыми.</p>' +
      '<textarea id="it-in" style="min-height:96px;font:11px var(--mo)" placeholder="http://…#p=eyJ0… или eyJ0…"></textarea></div>' +
      '<div class="mf"><button class="btn bh" data-a="mclose">Отмена</button>' +
      '<button class="btn bg" data-a="itapply">' + ic('up') + ' Принять предмет</button></div>');
  };
  // Catalogue-only import reuses the established item-code decoder, without a hero,
  // quantity, private instance override or inventory placement.
  D.catalogueImportDraft=function(text){try{if(typeof text!=='string'||text.length>100000)return null;var o=JSON.parse(unpack(payloadOf(text))),d=o&&o.d;if(o.t!=='item'||!d||typeof d!=='object'||Array.isArray(d)||d.ench||d.ov&&Object.keys(d.ov).some(function(k){return k!=='impact';}))return null;var out={};for(var k of Object.keys(d)){if(['id','qty','free','ov'].includes(k))continue;var x={[k]:d[k]};if(D.instancePatchValid(x))out[k]=D.cp(d[k]);else if(k==='positional'&&(typeof d[k]==='boolean'||d[k]===0||d[k]===1))out[k]=d[k];else return null;}if(!out.n||!out.c||!out.era)return null;if(d.ov&&d.ov.impact){if(!D.instancePatchValid(d.ov.impact)||Object.keys(d.ov.impact).some(function(k){return !['physicalType','extraImpact'].includes(k);}))return null;Object.assign(out,D.cp(d.ov.impact));}return out;}catch(e){return null;}};
  D.applyItem = function (text, removeUid) {
    try {
      var o = JSON.parse(unpack(payloadOf(text)));
      if (o.t !== 'item') throw new Error('это код не предмета');
      var c = D.cur();
      if (!c) throw new Error('сначала откройте персонажа-получателя');
      if(removeUid&&D.hasInventoryChildren(c,D.findU(c.ge,removeUid)))throw new Error('сначала освободите контейнер');
      var d = o.d, nid = D.isCust(d.id) ? d.id : 'u_' + D.uid();
      if(d.ov&&d.ov.impact){
        if(!Object.keys(d.ov.impact).every(function(k){return ['physicalType','extraImpact'].includes(k)&&D.impactValue(k,d.ov.impact[k])===d.ov.impact[k];}))throw new Error('Неизвестный тип воздействия');
        if(c.ge.some(function(g){return g.id===nid&&!g.slot;}))throw new Error('Для изменённого предмета с таким ID используйте общее имущество: существующий стак сохранён');
        var typedQty=d.qty||1;if(!Number.isSafeInteger(typedQty)||typedQty<1||D.sizeFits(c,D.gd(nid)||d,typedQty,'')<typedQty)throw new Error('Не хватает места: примените код после освобождения переноски');
      }
      if (!D.gd(nid)) {
        var it = { id: nid, n: d.n || 'Предмет', c: d.c || 'misc', era: d.era || 'ancient', custom: true };
        ['p', 'w', 'sz', 'dmg', 'rg', 'rof', 'sh', 'ap', 'ms', 'par', 'reach', 'covArmor', 'ar', 'arBullet',
         'apCancel', 'two', 'auto', 'semi', 'burst3', 'shotgun', 'heavy', 'reload', 'positional', 'tpl',
         'capM', 'capL', 'beltMax', 'backMax', 'loadPlus', 'cons', 'uses', 'eff', 'effv', 'effpw', 'note', 'ammo', 'd']
          .forEach(function (k) { if (d[k] != null) it[k] = d[k]; });
        D.S.custom.gear.push(it);
      }
      D.oGe(c, nid, d.qty || 1, '', !!d.free);
      if (d.ov || d.ench) {
        var last = null;
        c.ge.forEach(function (g) { if (g.id === nid && !g.slot) last = g; });
        if (last) { last.ov = d.ov || null; last.ench = d.ench || null; }
      }
      if (removeUid) D.oGeDel(c, removeUid);
      D.touch(c); D.save(); D.mc(); D.render(true); D.SND.play('ok');
      D.toast('Принят предмет: ' + (d.n || 'без названия'), 'ok');
    } catch (e) { D.SND.play('err'); D.toast('Код не читается: ' + e.message, 'err'); }
  };
  /* --- R39d: приём QR-кода камерой ----------------------------------------------
     jsQR.min.js (UMD, window.jsQR) грузится в CORE последним; кнопка «Сканировать»
     ставится только если библиотека уже на месте и браузер умеет
     navigator.mediaDevices.getUserMedia — на телефоне (≤720px) это всегда, на
     десктопе — если есть камера и страница в защищённом контексте. Иначе
     остаётся ручной ввод, а при отказе в доступе или отсутствии библиотеки
     модалка пишет «Камера недоступна. Введите код вручную.».
     Поток живёт только пока открыта модалка: останавливается на успешном
     декоде и на любом закрытии (scrim, ✕ и «Отмена» несут data-a="mclose" —
     клик перехватывается в фазе захвата на #md, то есть раньше обработчика
     app2, который закроет окно). */
  var SCAN = { stream: null, raf: 0, gen: 0, ts: 0, video: null, canvas: null, ctx: null, hooked: 0, target: '' };
  function scanReady() {
    var md = navigator.mediaDevices;
    return !!(window.jsQR && md && md.getUserMedia);
  }
  function scanMsg(t) {
    var m = document.getElementById('qr-scan-msg');
    if (!m) return;
    m.textContent = t || '';
    m.style.display = t ? '' : 'none';
  }
  function scanFail(v) {
    if (v) v.style.display = 'none';
    scanMsg('Камера недоступна. Введите код вручную.');
  }
  D.qrScanStop = function () {
    SCAN.gen++;
    if (SCAN.raf) { cancelAnimationFrame(SCAN.raf); SCAN.raf = 0; }
    if (SCAN.stream) {
      try { SCAN.stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) { }
      SCAN.stream = null;
    }
    if (SCAN.video) {
      try { SCAN.video.pause(); } catch (e) { }
      SCAN.video.srcObject = null;
    }
    var w = document.getElementById('qr-scan');
    if (w) w.style.display = 'none';
    SCAN.video = null; SCAN.canvas = null; SCAN.ctx = null; SCAN.target = '';
  };
  /* ~10 кадров в секунду: декоду хватает, телефон не греется */
  function scanTick() {
    var v = SCAN.video;
    if (!SCAN.stream || !v || !SCAN.ctx) return;
    var now = Date.now();
    if (now - SCAN.ts >= 100) {
      SCAN.ts = now;
      if (v.readyState >= 2 && v.videoWidth) {
        var w = Math.min(640, v.videoWidth), h = Math.round(v.videoHeight * w / v.videoWidth), cv = SCAN.canvas, img = null;
        if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
        SCAN.ctx.drawImage(v, 0, 0, w, h);
        try { img = SCAN.ctx.getImageData(0, 0, w, h); } catch (e) { img = null; }
        if (img && window.jsQR) {
          var r = window.jsQR(img.data, w, h, { inversionAttempts: 'dontInvert' });
          if (r && r.data) { var target=SCAN.target; D.qrScanStop(); if(target==='cloud') D.cloudAcceptCode266(r.data); else if(D.qrApply(r.data)!=='cloud-preview') D.mc(); return; }
        }
      }
    }
    SCAN.raf = requestAnimationFrame(scanTick);
  }
  D.qrScanStart = function () {
    var w = document.getElementById('qr-scan'), v = document.getElementById('qr-video');
    if (!scanReady()) { scanFail(v); return; }
    if (!w || !v) return;
    scanMsg('');
    w.style.display = ''; v.style.display = '';
    SCAN.video = v;
    if (!SCAN.canvas) {
      SCAN.canvas = document.createElement('canvas');
      SCAN.canvas.style.display = 'none';
      w.appendChild(SCAN.canvas);
    }
    SCAN.ctx = SCAN.canvas.getContext('2d', { willReadFrequently: true }) || SCAN.canvas.getContext('2d');
    if (SCAN.stream) return;                    /* уже сканируем */
    var g = ++SCAN.gen;
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false })
      .then(function (s) {
        /* модалку закрыли, пока браузер спрашивал доступ — поток сразу гасим */
        if (g !== SCAN.gen) { try { s.getTracks().forEach(function (t) { t.stop(); }); } catch (e) { } return; }
        SCAN.stream = s; SCAN.ts = 0;
        v.srcObject = s;
        v.muted = true;
        v.setAttribute('playsinline', '');
        var p = v.play();
        if (p && p.catch) p.catch(function () { });
        scanTick();
      }, function () { if (g === SCAN.gen) scanFail(v); });
  };
  function scanHook() {
    var md = document.getElementById('md');
    if (!md || SCAN.hooked) return;
    SCAN.hooked = 1;
    md.addEventListener('click', function (e) {
      var t = e.target;
      while (t && t !== md) {
        if (t.getAttribute && t.getAttribute('data-a') === 'mclose') { D.qrScanStop(); return; }
        t = t.parentNode;
      }
    }, true);
  }
  D.qrReceive = function () {
    var can = scanReady();
    D.modal('<div class="mh"><h3>Принять по коду</h3><button class="ib" data-a="mclose">' + ic('x') + '</button></div>' +
      '<div class="mb"><p>Вставьте строку или ссылку' + (can ? ' или наведите камеру на QR-код' : '') +
      ': персонаж, локальные правила стола, транспорт или предмет. ' +
      'Персонаж с совпадающим именем обновится, остальные добавятся новыми.</p>' +
      '<textarea id="qr-in" style="min-height:112px;font:11px var(--mo)" placeholder="http://…#p=eyJ0… или eyJ0…"></textarea>' +
      (can ? '<div class="fr" style="margin-top:8px"><button class="btn bo sm" data-a="qrscanstart">' + ic('search') + ' Сканировать</button></div>' +
        '<div id="qr-scan" style="display:none;margin-top:8px">' +
        '<video id="qr-video" playsinline muted style="display:block;width:100%;max-width:320px;background:#000;border-radius:8px"></video>' +
        '<p id="qr-scan-msg" class="sub" style="display:none;margin-top:6px"></p></div>' : '') +
      '</div>' +
      '<div class="mf"><button class="btn bh" data-a="mclose">Отмена</button>' +
      '<button class="btn bg" data-a="qraply">' + ic('up') + ' Принять</button></div>');
    scanHook();
  };
  D.qrApply = function (text) {
    /* b266: отдельный облачный код никогда не проходит в импорт персонажа/сетевые коды. */
    if (typeof text === 'string' && text.trim().indexOf('SWCLOUD1:') === 0) { D.cloudAcceptCode266(text); return 'cloud-preview'; }
    /* R120: сетевые коды не отдаём старым форматам */
    if (typeof text === 'string' && text.indexOf('SWNET1:') === 0) { D.netOnScan(text); return; }
    try {
      var o = JSON.parse(unpack(payloadOf(text)));
      if (o.t === 'item') { D.applyItem(text); return; }
      if (o.t === 'char') {
        var c = D.norm(o.d);
        D.detachCampaign(c);
        c.ut = Date.now();
        if (!D.S.folders.length) D.S.folders.push({ id: D.uid(), n: 'Принятые' });
        var ex = null;
        D.S.chars.forEach(function (x) { if (x.name && x.name === c.name && !(x.campaign && x.campaign.key)) ex = x; });
        if (ex) {
          c.id = ex.id; c.folder = ex.folder || D.S.folders[0].id;
          D.S.chars[D.S.chars.indexOf(ex)] = c;
          D.toast('Обновлён: ' + c.name, 'ok');
        } else {
          c.id = D.uid(); c.folder = D.S.folders[0].id;
          D.S.chars.unshift(c);
          D.toast('Принят: ' + (c.name || 'без имени'), 'ok');
        }
      } else if (o.t === 'rules') {
        var importedRules=D.cp(o.d.rules||{});D.carryRuleMigrate(importedRules);D.S.rules = Object.assign(D.S.rules, importedRules);
        // b189: legacy value is imported solely for backward-compatible rule fingerprints.
        D.S.rules.jointpw = (Array.isArray(o.d.rules && o.d.rules.jointpw) ? o.d.rules.jointpw : []).filter(function (id) { return typeof id === 'string'; });
        D.S.states = o.d.states || D.S.states;
        D.toast('Локальные правила стола приняты', 'ok');
      } else if (o.t === 'veh') {
        var c2 = D.cur();
        if (!c2) { D.toast('Откройте персонажа-получателя транспорта', 'err'); return; }
        var v = o.d;
        v.id = D.uid();
        c2.vehicles.push(v);
        D.touch(c2);
        D.toast('Транспорт принят в гараж', 'ok');
      } else throw new Error('неизвестный тип данных');
      D.save(); D.mc(); D.render(true); D.SND.play('ok');
    } catch (e) { D.SND.play('err'); D.toast('Код не читается: ' + e.message, 'err'); }
  };

  /* ================= справочник ================= */
  function gearTable() {
    var fk=D.filterScope('reference-gear','reference-gear',{refGearEra:'all',refGearCat:'all'});
    var cats = [['melee', 'Ближний бой'], ['ranged', 'Дальнее оружие'], ['ammo', 'Боезапас и взрывчатка'],
      ['armor', 'Доспехи'], ['shield', 'Щиты'], ['rig', 'Разгрузки и пояса'], ['carrier', 'Переноски грузов'], ['misc', 'Прочее и расходники']];
    var eras = [['all', 'Все эпохи'], ['ancient', 'Доиндустриальная'], ['firearms', 'Пороховая'], ['modern', 'Модерн'], ['sci', 'Научная']];
    var nav = '<div class="chs tblnav">' + eras.map(function (x) {
      return '<button class="ch' + (D.ui.refGearEra === x[0] ? ' on' : '') + '" data-a="refgearera" data-v="' + x[0] + '">' + x[1] + '</button>';
    }).join('') + '</div><div class="chs">' + cats.map(function (x) {
      return '<button class="ch' + (D.ui.refGearCat === x[0] ? ' on' : '') + '" data-a="refgearcat" data-v="' + x[0] + '">' + x[1] + '</button>';
    }).join('') + '<button class="ch' + (D.ui.refGearCat === 'all' ? ' on' : '') + '" data-a="refgearcat" data-v="all">Все категории</button></div>';
    var body = cats.filter(function (cc) {
      return D.ui.refGearCat === 'all' || D.ui.refGearCat === cc[0];
    }).map(function (cc) {
      var list = D.GEAR().filter(function (g) {
        return g.c === cc[0] && (D.ui.refGearEra === 'all' || g.era === D.ui.refGearEra);
      });
      if (!list.length) return '';
      return '<h3>' + cc[1] + ' <span class="sub" style="display:inline">· ' + list.length + '</span></h3>' +
        D.tblHTML({
          cols: ['Предмет', 'Параметры', 'Цена', 'Вес'],
          rows: list.map(function (g) {
            return [g.n, D.gst(g, null), g.military ? 'военное' : D.mn(g.p || 0), (g.w || 0) + ' кг'];
          })
        });
    }).join('');
    return D.filterPanel(fk,'',nav) + (body || '<p class="sub">Под выбранные фильтры ничего не подходит.</p>');
  }
  function vehTable() {
    var fk=D.filterScope('reference-vehicles','reference-vehicles',{refVehType:'all'});
    var groups = [['all', 'Все'], ['ground', 'Наземный'], ['water', 'Водный'], ['air', 'Воздушный']];
    var nav = '<div class="chs tblnav">' + groups.map(function (g) {
      return '<button class="ch' + (D.ui.refVehType === g[0] ? ' on' : '') + '" data-a="refvehtype" data-v="' + g[0] + '">' + g[1] + '</button>';
    }).join('') + '</div>';
    var body = groups.slice(1).filter(function (g) {
      return D.ui.refVehType === 'all' || D.ui.refVehType === g[0];
    }).map(function (g) {
      var list = D.VEH.filter(function (v) { return v.type === g[0]; });
      if (!list.length) return '';
      return '<h3>' + g[1] + '</h3>' + D.tblHTML({
        cols: ['Транспорт', 'Уск/ПС', 'Стойкость (броня)', 'Экипаж', 'Груз, кг', 'Цена', 'Примечания'],
        rows: list.map(function (v) {
          var extra = [];
          if (v.offroad) extra.push('внедорожник');
          if (v.tracked) extra.push('гусеничный');
          if (v.amph) extra.push('амфибия');
          if (v.hover) extra.push('парящий');
          if (v.heavyArmor) extra.push('тяжёлая броня');
          if (v.nvg) extra.push('ПНВ');
          if (v.stab) extra.push('стабилизатор −1');
          if (v.stab2) extra.push('стабилизатор 0');
          return [v.n, v.acc + '/' + v.top, v.tgh + ' (' + v.arm + ')', v.crew, String(v.load || 0),
            v.military ? 'военное' : D.mn(v.cost || 0),
            (v.wpn ? v.wpn + '. ' : '') + (extra.length ? extra.join(', ') + '. ' : '') + (v.d || '')];
        })
      });
    }).join('');
    return D.filterPanel(fk,'',nav)+body;
  }
  function pwBrowser() {
    var fk=D.filterScope('reference-powers','powers',{pwRank:'all',pwCat:'all',pCust:false});
    var q = D.ui.pq.trim().toLowerCase();
    var list = D.POWERS().filter(function (p) {
      if (D.ui.pwRank !== 'all' && (p.r || 0) !== +D.ui.pwRank) return false;
      if (D.ui.pwCat !== 'all' && p.cat !== D.ui.pwCat) return false;
      if (D.ui.pCust && !D.isCust(p.id)) return false;
      if (q && p.n.toLowerCase().indexOf(q) < 0 && (p.d || '').toLowerCase().indexOf(q) < 0 &&
        (p.full || '').toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    return D.filterPanel(fk,D.searchBox('pq','Поиск по названию и описанию…',D.ui.pq),'<div class="fr">'+
      '<select data-c="pwrank" data-fk="rpwr"><option value="all"' + (D.ui.pwRank === 'all' ? ' selected' : '') + '>Все ранги</option>' +
      D.RK.map(function (r, i) { return '<option value="' + i + '"' + (D.ui.pwRank === String(i) ? ' selected' : '') + '>' + r + '</option>'; }).join('') + '</select>' +
      '<select data-c="pwcat" data-fk="rpwc"><option value="all"' + (D.ui.pwCat === 'all' ? ' selected' : '') + '>Все назначения</option>' +
      [['attack', 'Атакующие'], ['support', 'Поддержка'], ['control', 'Контроль'], ['utility', 'Польза'], ['summon', 'Призыв']]
        .map(function (x) { return '<option value="' + x[0] + '"' + (D.ui.pwCat === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select>' +
      '<button class="ch' + (D.ui.pCust ? ' on' : '') + '" data-a="pcust">Своё</button></div>',
      '<button class="btn bv sm" data-a="newcust" data-kind="powers">' + ic('plus') + ' Своя сила</button>' + (D.S.custom.pwHide.length ? '<button class="btn bh sm" data-a="hiddenlist">Скрытые силы (' + D.S.custom.pwHide.length + ')</button>' : '') + '')+
      '<div class="pwgrid">' + (list.map(function (p) {
        return '<button class="pwcard" data-a="pwinfo" data-id="' + p.id + '">' +
          '<h4>' + esc(p.n) + (D.isCust(p.id) ? ' <span class="sev cust">своё</span>' : '') + '</h4>' +
          '<div class="pwmeta"><span><i>Ранг</i><b>' + D.RK[p.r || 0] + '</b></span>' +
          '<span><i>ОС</i><b>' + esc(p.pp) + '</b></span>' +
          '<span><i>Дист.</i><b>' + esc(p.rg || '—') + '</b></span>' +
          '<span><i>Длит.</i><b>' + esc(p.du || '—') + '</b></span>' +
          (D.pwDmg && D.pwDmg(p) ? '<span><i>Урон</i><b>' + esc(D.pwDmg(p)) + '</b></span>' : '') +
          (D.pwStatuses && D.pwStatuses(p).length ? '<span><i>Статус</i><b>' + esc(D.pwStatuses(p).join(', ')) + '</b></span>' : '') +
          (D.pwSummons && D.pwSummons(p).length ? '<span><i>Призыв</i><b>' + esc(D.pwSummons(p).join(', ')) + '</b></span>' : '') +
          (D.pwAttrs && D.pwAttrs(p).length ? '<span><i>Атрибут</i><b>' + esc(D.pwAttrs(p).join(', ')) + '</b></span>' : '') +
          (D.pwSkills && D.pwSkills(p).length ? '<span><i>Навык</i><b>' + esc(D.pwSkills(p).join(', ')) + '</b></span>' : '') +
          (D.pwMaxT && D.pwMaxT(p) ? '<span><i>Цели</i><b>' + esc(D.pwMaxTxt(p)) + '</b></span>' : '') +
          (p.aspect && D.aspectOf && D.aspectOf(p.aspect) ? '<span><i>Аспект</i><b>' + esc(p.aspect) + '</b></span>' : '') + '</div>' +
          '<p>' + esc(p.d || '') + '</p><span class="more">' + ic('book') + ' полное описание и аспекты</span></button>';
      }).join('') || '<p class="sub">Ничего не найдено. Снимите фильтры или измените поиск.</p>') + '</div>';
  }
  function bestTable() {
    var fk=D.filterScope('reference-bestiary','bestiary',{bestCust:false});
    var q = D.ui.bestQ.trim().toLowerCase();
    var list = D.MONS().filter(function (m) {
      if (D.ui.bestCust && !D.isCust(m.id)) return false;
      if (q && m.n.toLowerCase().indexOf(q) < 0 && (m.sp || '').toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    return D.filterPanel(fk,D.searchBox('bestq','Поиск по имени и особенностям…',D.ui.bestQ),'<div class="chs">'+
      '<button class="ch' + (D.ui.bestCust ? ' on' : '') + '" data-a="bestcust">Своё</button></div>',
      '<button class="btn bv sm" data-a="newcust" data-kind="monsters">' + ic('plus') + ' Свой монстр</button>')+
      '<div class="pwgrid">' + (list.map(function (m) {
        var stat = { at: m.at, tgh: m.tgh, atk: m.atk, sp: m.sp, tr: m.tr, wild: false, edges: [] };
        var mt = D.mtype(m.t);
        return '<div class="pwcard static' + (D.isCust(m.id) ? ' cust' : '') + '">' +
          '<h4>' + (m.ico ? m.ico + ' ' : '') + esc(m.n) + '</h4>' +
          '<div class="pwmeta"><span><i>Тип</i><b>' + esc(mt ? mt.n : m.t) + '</b></span>' +
          '<span><i>Защита</i><b>' + m.par + '</b></span>' +
          '<span><i>Стойкость</i><b>' + m.tgh + (m.arm ? ' (' + m.arm + ')' : '') + '</b></span>' +
          '<span><i>Шаг</i><b>' + m.pace + '</b></span>' +
          '<span><i>БР</i><b>' + D.battleRating(stat) + '</b></span></div>' +
          '<p class="mono">' + D.AT.map(function (a) { return a.n.slice(0, 3) + ' ' + dl(D.mAtv(m, a.id)); }).join(' · ') + '</p>' +
          (m.atk ? '<p class="violet">' + m.atk.map(function (a) { return esc(a.n) + ': ' + esc(a.dmg); }).join(' · ') + '</p>' : '') +
          (m.tr && m.tr.length ? '<div class="ged">' + m.tr.map(function (t) {
            var f = D.MTRAITS[t];
            return '<span class="b v" title="' + esc(f ? f.d : '') + '">' + esc(f ? f.n : t) + '</span>';
          }).join('') + '</div>' : '') +
          (m.sp ? '<p>' + esc(m.sp) + '</p>' : '') +
          '<button class="btn bo sm" data-a="gbadd" data-id="' + m.id + '">' + ic('cards') + ' В бой</button></div>';
      }).join('') || '<p class="sub">Ничего не найдено.</p>') + '</div>';
  }
  function refBlock(b) {
    if (b.t === 'p') return '<p>' + b.v + '</p>';
    if (b.t === 'h') return '<h3>' + esc(b.v) + '</h3>';
    if (b.t === 'note') return '<div class="rnote">' + b.v + '</div>';
    if (b.t === 'ul') return '<ul>' + b.v.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>';
    if (b.t === 'ol') return '<ol>' + b.v.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ol>';
    if (b.t === 'table') return D.tblHTML(b);
    if (b.t === 'tbl') return D.tblHTML(D.findTable(b.n2));
    if (b.t === 'man') return D.tblHTML({ cols: ['Манёвр', 'Условие', 'Правило'], rows: D.MAN.map(function (m) { return [m.n, m.cond, m.full]; }) });
    if (b.t === 'states') return D.tblHTML({ cols: ['Состояние', 'Эффект'], rows: D.stateList().map(function (s) { var d = D.stateDef(s.id); return [d.n, d.d]; }) });
    if (b.t === 'injury') {
      return '<div class="fr"><button class="btn bo sm" data-a="injury">' + ic('skull') + ' Бросок по таблице увечий</button></div>' +
        D.tblHTML({
          cols: ['2d6', 'Увечье', 'Эффект'],
          rows: D.INJURY.map(function (r) {
            return [r.min + (r.max !== r.min ? '–' + r.max : ''), r.n,
              r.d + (r.sub ? ' ' + r.sub.map(function (s) { return s.min + '–' + s.max + ' ' + s.n + ': ' + s.d; }).join(' ') : '')];
          })
        });
    }
    if (b.t === 'setting') {
      return '<div class="rows">' + D.SETTING.map(function (s) {
        var on = D.setOn(s.id);
        return '<div class="row"><div class="rm"><b>' + esc(s.n) + '</b><small>' + esc(s.d) + '</small></div>' +
          '<span class="b ' + (on ? 'g' : '') + '">' + (on ? 'включено' : 'выключено') + '</span></div>';
      }).join('') + '</div><div class="rnote">Переключатели и параметры — в разделе «Локальные правила стола».</div>';
    }
    if (b.t === 'aspects') {
      return D.ASPECTS.map(function (a) {
        return '<div class="asp"><h4>' + esc(a.n) + '</h4><p class="sub">' + esc(a.d) + '</p><ul>' +
          a.fx.map(function (f) { return '<li><b>' + esc(f[0]) + '</b> — ' + esc(f[1]) + '</li>'; }).join('') + '</ul></div>';
      }).join('');
    }
    if (b.t === 'vehicles') return vehTable();
    if (b.t === 'gear') return gearTable();
    if (b.t === 'powers') return pwBrowser();
    if (b.t === 'best') return bestTable();
    if (b.t === 'carriers') {
      return D.tblHTML({
        cols: ['Переноска', 'Эпоха', 'Средних', 'Крупных', 'Огромных', '+ кг нагрузки', 'Вес', 'Цена'],
        rows: D.GEAR().filter(function (g) { return g.c === 'carrier'; }).map(function (g) {
          return [g.n, g.era, String(D.carrierStat(g.id, 'capM')), String(D.carrierStat(g.id, 'capL')),
            String(D.carrierStat(g.id, 'capO')), String(D.carrierStat(g.id, 'loadPlus')), (D.carrierStat(g.id, 'w')) + ' кг', D.mn(D.carrierStat(g.id, 'p'))];
        })
      }) + '<div class="rnote">Значения редактируются в карточке переноски (Лавка или Инвентарь → «Своя вещь»).</div>';
    }
    if (b.t === 'mtraits') {
      return D.tblHTML({
        cols: ['Особенность', 'Правило'],
        rows: Object.keys(D.MTRAITS).map(function (k) { return [D.MTRAITS[k].n, D.MTRAITS[k].d]; })
      });
    }
    if (b.t === 'mtypes') {
      return D.tblHTML({
        cols: ['Тип', 'Наследуемые особенности', 'Описание'],
        rows: D.MTYPES.map(function (t) {
          return [t.n, t.tr.map(function (k) { return D.MTRAITS[k] ? D.MTRAITS[k].n : k; }).join(', ') || '—', t.d];
        })
      });
    }
    if (b.t === 'sizes') {
      return D.tblHTML({
        cols: ['Размер', 'Категория', 'Пример', 'Отн. обычного', 'Стойкость'],
        rows: D.SIZES.map(function (s) { return [D.sgn(s.v), D.growthInfo269(s.v,[]).category, s.ex, D.sgn(D.sizeScale269(s.v)), D.sgn(s.tgh)]; })
      });
    }
    if (b.t === 'tables') {
      return '<div class="chs tblnav">' + D.TBL.map(function (t, i) {
        return '<button class="ch" data-a="tblgo" data-id="' + i + '">' + esc(t.t) + '</button>';
      }).join('') + '</div>' + D.TBL.map(function (t, i) {
        return '<div id="tbl-' + i + '" class="tblanchor"><h3>' + esc(t.t) + '</h3>' + D.tblHTML(t) + '</div>';
      }).join('');
    }
    return '';
  }
  D.views.ref = function () {
    var q = D.ui.rq.trim().toLowerCase();
    var secs = D.REF.filter(function (s) {
      if (!q) return true;
      var txt = s.t + ' ' + s.b.map(function (b) {
        return typeof b.v === 'string' ? b.v : (Array.isArray(b.v) ? b.v.join(' ') : '');
      }).join(' ');
      if (s.id === 'powerlist') txt += ' ' + D.POWERS().map(function (p) { return p.n + ' ' + p.d + ' ' + p.full; }).join(' ');
      if (s.id === 'gear' || s.id === 'carrying') txt += ' ' + D.GEAR().map(function (g) { return g.n; }).join(' ');
      if (s.id === 'bestiary') txt += ' ' + D.MONS().map(function (m) { return m.n + ' ' + m.sp; }).join(' ');
      if (s.id === 'maneuvers') txt += ' ' + D.MAN.map(function (m) { return m.n + ' ' + m.full; }).join(' ');
      if (s.id === 'tables') txt += ' ' + D.TBL.map(function (t) { return t.t; }).join(' ');
      if (s.id === 'transport') txt += ' ' + D.VEH.map(function (v) { return v.n; }).join(' ');
      if (s.id === 'aspects') txt += ' ' + D.ASPECTS.map(function (a) { return a.n; }).join(' ');
      return txt.toLowerCase().indexOf(q) >= 0;
    });
    return '<div class="lh in"><div><h1 class="big">Справочник Deluxe</h1>' +
      '<p class="sub">Правила, манёвры, состояния, силы и аспекты, снаряжение, переноски, транспорт, ' +
      'ситуативные правила, ликантропы, Сердце науки, бестиарий и все таблицы</p></div>' +
      '<button class="btn bo sm" data-a="print">' + ic('print') + ' Печать</button></div>' +
      '<div class="tl sticky in">' + D.searchBox('rq', 'Поиск по всему справочнику…', D.ui.rq) +
      '<span class="sub">' + secs.length + ' ' + D.plu(secs.length, 'раздел', 'раздела', 'разделов') + '</span></div>' +
      '<div class="ref"><aside class="rnav in">' + D.REF.map(function (s) {
        return '<button class="' + (D.ui.refSec === s.id ? 'on' : '') + '" data-a="refgo" data-id="' + s.id + '">' +
          ic(s.i || 'book') + esc(s.t) + '</button>';
      }).join('') + '</aside><div>' +
      (secs.length ? secs.map(function (s) {
        return '<section class="rsec in" id="ref-' + s.id + '"><h2>' + ic(s.i || 'book') + esc(s.t) + '</h2>' +
          s.b.map(refBlock).join('') + '</section>';
      }).join('') : '<div class="emp"><h3>Ничего не найдено</h3>' +
        '<p>Попробуйте другое слово: манёвр, укрытие, увечье, транспорт, аспект, союзник, ликантроп.</p></div>') +
      '</div></div>';
  };

  /* ================= правила стола ================= */
  D.views.rules = function () {
    var R = D.S.rules;
    function num(k, label, hint, max, step) {
      return '<div class="setc"><b>' + label + '</b><small>' + hint + '</small>' +
        '<input type="number" min="0" step="' + (step || 1) + '" max="' + max + '" value="' + R[k] +
        '" data-c="rule" data-k="' + k + '" data-fk="r' + k + '"></div>';
    }
    return '<div class="lh in" data-layout-id="rules-screen"><div><h1 class="big">Локальные правила стола</h1>' +
      '<p class="sub">Отпечаток правил: <b>' + D.rulesSig() + '</b></p>' +
      '<p class="sub">Базовые лимиты создания, правила игровых миров, переноски грузов и тексты состояний. Действуют здесь для героев без собственного снимка правил.</p></div>' +
      '<div style="display:flex;gap:9px;flex-wrap:wrap">' +
      '<button class="btn bo sm" data-a="preset" data-v="deluxe">Пресет Deluxe</button>' +
      '<button class="btn bo sm" data-a="preset" data-v="home">Домашний 15 / 15</button>' +
      '<button class="btn bg sm" data-a="rulesshare">' + ic('share') + ' Поделиться правилами</button></div></div>' +
      '<div class="rnote">Изменения не обновляют правила существующих кампаний. Мастер может отдельно перенести этот набор в разделе «Правила кампании» нужной комнаты.</div>' +
      '<div class="setg in">' +
      num('attrPts', 'Очки атрибутов', 'Deluxe: 5.', 30) +
      num('skillPts', 'Очки навыков', 'Deluxe: 15.', 40) +
      num('funds', 'Стартовые средства', 'Deluxe: $500.', 100000) +
      num('maxHind', 'Максимум очков изъянов', 'Deluxe: 4.', 10) +
      num('majorMax', 'Больших изъянов', 'Deluxe: 1.', 3) +
      num('minorMax', 'Малых изъянов', 'Deluxe: 2.', 6) +
      num('loadMult', 'Множитель нагрузки', 'кг на кость Силы. Deluxe: 2,5.', 20, 0.5) +
      num('pockets', 'Карманы (базовый режим)', 'Простые ячейки.', 100) + num('beltBase', 'Пояс (базовый режим)', 'Ячейки пояса.', 100) +
      '<div class="setc"><b>Гравиконтейнер, кг</b><small>Базовые переноски: 150 кг по умолчанию. Расширенные — по размерам.</small><input type="number" min="0" max="100000" step="0.1" value="'+D.gravKg(null)+'" data-c="rule" data-k="gravKg" data-fk="rgravKg"></div>' +
      '<div class="setc' + (R.humanEdge ? ' on' : '') + '"><b>Бесплатная черта человека</b>' +
      '<small>Deluxe: человек берёт одну черту на ранге Новичок бесплатно.</small>' +
      '<label class="tg"><input type="checkbox" data-c="ruleb" data-k="humanEdge"' + (R.humanEdge ? ' checked' : '') + '> разрешить</label></div>' +
      '</div>' +
      '<div class="gt">Правила игровых миров · неконфликтующие включаются вместе</div>' +
      '<div class="setg">' + D.SETTING.map(function (s) {
        var on = R.setting[s.id] === true;
        return '<div class="setc' + (on ? ' on' : '') + '"><b>' + esc(s.n) + '</b><small>' + esc(s.d) + '</small>' +
          '<label class="tg"><input type="checkbox" data-c="setting" data-k="' + s.id + '"' + (on ? ' checked' : '') + '> включить</label>' +
          (s.params.length && on ? '<div class="fg" style="margin-top:9px;grid-template-columns:1fr">' +
            D.ruleParams(s).map(function (p) {
              return D.fld(p.label, '<input type="' + (p.type === 'num' ? 'number' : 'text') +
                '" step="0.5" data-c="sparam" data-s="' + s.id + '" data-k="' + p.k +
                '" value="' + esc(R.sp[s.id] && R.sp[s.id][p.k] != null ? R.sp[s.id][p.k] : p.def) + '">');
            }).join('') + '</div>' : '') + '</div>';
      }).join('') + '</div>' +
      (R.setting.carryRules === true ? '' :
        '<div class="rnote">Расширенные переноски выключены: действуют базовые правила книги — нагрузка Сила×2,5 кг, ' +
        'штраф −1 за каждую кратность максимума, без сумки только мелочь по карманам. ' +
        'Включите правило выше; вместимость переносок задаётся в карточке каждой переноски.</div>') +
      '<div class="gt">Эффекты состояний · текст виден игроку и ведущему</div>' +
      '<div class="rows">' + D.stateList().map(function (s) {
        return '<div class="row"><div class="rm" style="flex:0 0 150px"><b>' + esc(s.n) + '</b></div>' +
          '<input class="mi" style="margin:0;flex:2" data-i="stateeff" data-id="' + s.id +
          '" value="' + esc(D.stateDef(s.id).d) + '" data-fk="st' + s.id + '"></div>';
      }).join('') + '</div>' +
      '<div class="gt">Данные и обмен</div><div class="setg" data-layout-id="rules-data">' +
      '<div class="setc"><b>Резервная копия</b><small>Персонажи, папки, каталог, заметки, бой и правила одним файлом.</small>' +
      '<button class="btn bg sm" data-a="backup">' + ic('down') + ' Скачать копию</button></div>' +
      '<div class="setc"><b>Восстановление</b><small>Добавит персонажей и свой каталог из файла.</small>' +
      '<button class="btn bo sm" data-a="import">' + ic('up') + ' Загрузить файл</button></div>' +
      '<div class="setc"><b>Приём по коду</b><small>Персонаж, правила, транспорт или предмет.</small>' +
      '<button class="btn bo sm" data-a="qrscan">' + ic('search') + ' Принять по коду</button></div>' +
      '<div class="setc"><b>Свой каталог</b><small>Черты ' + D.S.custom.edges.length + ' · Изъяны ' + D.S.custom.hinds.length +
      ' · Силы ' + D.S.custom.powers.length + ' · Вещи ' + D.S.custom.gear.filter(function (x) { return !x.del; }).length + ' · Монстры ' + D.S.custom.monsters.length + '</small>' +
      '<button class="btn bo sm" data-a="expcustom">' + ic('down') + ' Выгрузить каталог</button></div>' +
      '<div class="setc"><b>Полный сброс</b><small>Удалит всё с этого устройства. Действие можно отменить сразу после.</small>' +
      '<button class="btn bd sm" data-a="wipe">' + ic('trash') + ' Сбросить дневник</button></div></div>';
  };

  /* ================= заметки ================= */
  D.noteNew = function (charId) {
    var n = { id: D.uid(), title: '', body: '', pin: false, charId: charId || '', ct: Date.now(), ut: Date.now() };
    D.S.notes.unshift(n);
    D.ui.noteId = n.id;
    D.ui.v = 'notes';
    D.save(); D.render(); D.SND.play('ok');
    setTimeout(function () {
      var i = document.querySelector('[data-i="ntitle"]');
      if (i) i.focus();
    }, 70);
  };
  D.noteDel = function (id) {
    if (!D.find(D.S.notes, id)) return;
    D.push('удаление заметки');
    D.S.notes = D.S.notes.filter(function (x) { return x.id !== id; });
    if (D.ui.noteId === id) D.ui.noteId = null;
    D.save(); D.render(true); D.SND.play('thud');
    D.toast('Заметка удалена', 'i', 'Отменить');
  };
  D.views.notes = function () {
    var c = D.cur(), q = D.ui.nq.trim().toLowerCase();
    var list = D.S.notes.slice().sort(function (a, b) {
      return (b.pin ? 1 : 0) - (a.pin ? 1 : 0) || b.ut - a.ut;
    }).filter(function (n) {
      return !q || ((n.title || '') + ' ' + (n.body || '')).toLowerCase().indexOf(q) >= 0;
    });
    var cur = D.find(D.S.notes, D.ui.noteId);
    if (!cur && list.length) cur = list[0];
    var items = list.map(function (n) {
      var ch = n.charId ? D.get(n.charId) : null;
      return '<button class="ni' + (cur && n.id === cur.id ? ' on' : '') + '" data-a="notesel" data-id="' + n.id + '">' +
        '<b>' + (n.pin ? '📌 ' : '') + esc(n.title || 'Без названия') + '</b>' +
        '<small>' + (ch ? esc(ch.name) + ' · ' : '') + D.fd(n.ut) + '</small></button>';
    }).join('');
    var editor = cur
      ? '<div class="ned in"><input class="tt" data-i="ntitle" data-id="' + cur.id + '" placeholder="Заголовок…" value="' + esc(cur.title) + '">' +
        '<div class="fr"><span class="sub">' + D.fdt(cur.ut) + '</span>' +
        '<button class="btn ' + (cur.pin ? 'bg' : 'bo') + ' sm" data-a="notepin" data-id="' + cur.id + '">' +
        ic('pin') + ' ' + (cur.pin ? 'Открепить' : 'Закрепить') + '</button>' +
        '<select data-c="notechar" data-id="' + cur.id + '" data-fk="nc"><option value="">Без привязки (личная)</option>' +
        D.S.chars.map(function (x) {
          return '<option value="' + x.id + '"' + (cur.charId === x.id ? ' selected' : '') + '>' + esc(x.name || 'Без имени') + '</option>';
        }).join('') + '</select>' +
        '<button class="btn bo sm" data-a="noteexp" data-id="' + cur.id + '">' + ic('down') + ' В файл</button>' +
        '<button class="btn bd sm" data-a="notedel" data-id="' + cur.id + '">' + ic('trash') + '</button></div>' +
        '<textarea data-i="nbody" data-id="' + cur.id + '" placeholder="Улики, имена, планы, долги, обещания…">' + esc(cur.body) + '</textarea>' +
        '<div class="sub" id="nsave" style="margin-top:8px">автосохранение включено</div></div>'
      : '<div class="emp in"><h3>Заметок пока нет</h3><p>Запишите первую улику или имя — заметки хранятся вместе с дневником.</p><br>' +
        '<button class="btn bp" data-a="notenew">' + ic('plus') + ' Первая заметка</button></div>';
    return '<div class="lh in" data-layout-id="notes-screen"><div><h1 class="big">Заметки</h1>' +
      '<p class="sub">' + D.S.notes.length + ' ' + D.plu(D.S.notes.length, 'запись', 'записи', 'записей') +
      ' · закрепленные сверху · привязка к персонажу по желанию</p></div>' +
      '<div style="display:flex;gap:9px;flex-wrap:wrap">' +
      '<button class="btn bo sm" data-a="notesexpall">' + ic('down') + ' Выгрузить все</button>' +
      '<button class="btn bp" data-a="notenew"' + (c ? ' data-char="' + c.id + '"' : '') + '>' + ic('plus') + ' Новая заметка</button></div></div>' +
      '<div class="tl sticky in" data-layout-id="notes-search">' + D.searchBox('nq', 'Поиск по заголовкам и тексту…', D.ui.nq) + '</div>' +
      '<div class="nts" data-layout-id="notes-body"><aside class="nlist in" data-layout-id="notes-page-list">' + (items || '<p class="sub" style="padding:8px">Ничего не найдено.</p>') +
      '</aside><div data-layout-id="notes-editor">' + editor + '</div></div>';
  };

  /* ================= действия ================= */
  A.refgo = function (id) {
    D.ui.refSec = id;
    D.render(true);
    var el = document.getElementById('ref-' + id);
    if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 74, behavior: 'smooth' });
  };
  A.tblgo = function (id) {
    var el = document.getElementById('tbl-' + id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  A.refgearcat = function (id, el) { D.ui.refGearCat = el.dataset.v; D.render(true); };
  A.refgearera = function (id, el) { D.ui.refGearEra = el.dataset.v; D.render(true); };
  A.refvehtype = function (id, el) { D.ui.refVehType = el.dataset.v; D.render(true); };
  A.preset = function (id, el) {
    var v = el.dataset.v;
    D.S.rules.attrPts = v === 'deluxe' ? 5 : 15;
    D.S.rules.skillPts = 15;
    D.S.rules.loadMult = 2.5;
    D.S.rules.funds = 500;
    D.S.rules.maxHind = 4;
    D.S.rules.majorMax = 1;
    D.S.rules.minorMax = 2;
    D.save(); D.SND.play('ok'); D.render(true);
    D.toast('Пресet применён: ' + (v === 'deluxe' ? 'Deluxe 5 / 15' : 'домашний 15 / 15'), 'ok');
  };
  A.expcustom = function () {
    D.dload('svoy-katalog.json', { app: 'swdeluxe', v: 17, custom: D.S.custom });
    D.toast('Свой каталог выгружен', 'ok');
  };
  A.qrshare = function (id) { D.qrShare(id || D.ui.id); };
  A.qrscan = function () { D.qrReceive(); };
  A.qrscanstart = function () { D.qrScanStart(); };
  A.qraply = function () { D.qrScanStop(); D.qrApply(D.val('qr-in')); };
  A.qrcopy = function () {
    var ta = document.querySelector('#md textarea');
    if (!ta) return;
    ta.select();
    if (navigator.clipboard) {
      navigator.clipboard.writeText(ta.value).then(function () { D.toast('Строка скопирована', 'ok'); },
        function () { D.toast('Выделите и скопируйте вручную', 'i'); });
    } else {
      try { document.execCommand('copy'); D.toast('Строка скопирована', 'ok'); }
      catch (e) { D.toast('Выделите и скопируйте вручную', 'i'); }
    }
  };
  /* ---------- R119: сетевая игра (WebRTC, обмен кодами вручную) ---------- */
  /* R121: строка диагностики соединения (B3) */
  function netDiagLine(p) {
    var d = p && p.diag;
    if (!d) return '';
    if (p.transport === 'mqtt') {
      var net = window.SW && window.SW.net;
      var ms = net && net.online && net.online.mqttState;
      var sec2 = p.lastSeen ? Math.max(0, Math.round((Date.now() - p.lastSeen) / 1000)) : 0;
      return 'MQTT · брокеры ' + ((ms && ms.up) || 0) + '/2' +
        (p.rtt != null ? ' · круг ' + p.rtt + ' мс' : '') +
        ' · ' + (net && net.peerLive ? (net.peerLive(p) ? 'в сети' : 'не в сети') : '—') +
        ' · ' + sec2 + ' с' + (d.lastError ? ' · ошибка: ' + esc(d.lastError) : '');
    }
    var loc = d.local || {}, rem = d.remote || {};
    var sec = Math.max(0, Math.round((Date.now() - (d.t0 || Date.now())) / 1000));
    return 'ICE: ' + esc(d.iceState || '—') + ' · связь: ' + esc(d.pcState || '—') +
      ' · адресов host ' + (loc.host || 0) + ' / srflx ' + (loc.srflx || 0) +
      ' · имена .local: ' + (d.mdnsLocal ? 'да' : 'нет') +
      ' · удалённых host ' + (rem.host || 0) + ' / srflx ' + (rem.srflx || 0) +
      ' · ' + sec + ' с';
  }
  function netDiagHtml(p, id) {
    if (!p || !p.diag) return '';
    return '<div class="fr" style="gap:6px;align-items:center;flex-wrap:wrap;margin:0 0 8px">' +
      '<span class="sub">' + netDiagLine(p) + '</span>' +
      '<button class="btn bo sm" data-a="netdiag" data-id="' + esc(id) + '">Диагностика</button></div>';
  }
  function netPeersHtml(net) {
    var st = net.state, ids = Object.keys(st.peers || {});
    if (!ids.length) return '<p class="sub">Игроков пока нет.</p>';
    return ids.map(function (id) {
      var p = st.peers[id];
      var live = netPeerLive(p);
      var lbl = p.status === 'open' ? (live ? 'подключён' : 'не в сети') : p.status === 'err' ? 'ошибка' : p.status === 'off' ? 'не в сети' : 'ожидание';
      var cls = p.status === 'open' ? (live ? 'g' : 'bl') : p.status === 'err' ? 'r' : 'bl';
      return '<div class="fr" style="gap:6px;align-items:center;flex-wrap:wrap;margin-bottom:2px">' +
        '<span class="b ' + cls + '">' + lbl + '</span>' +
        '<b>' + esc(p.name || 'Игрок') + '</b>' +
        (p.transport === 'mqtt' ? '<span class="sub">MQTT</span>' : '') +
        (p.rtt != null ? '<span class="b bl">' + p.rtt + ' мс</span>' : '') +
        '<button class="btn bo sm" data-a="netping" data-id="' + esc(id) + '">Тест связи</button></div>' +
        netDiagHtml(p, id);
    }).join('');
  }
  function netStatusHtml(net) {
    var st = net.state, ids = Object.keys(st.peers || {});
    var p = ids.length ? st.peers[ids[0]] : null;
    if (!p) return '<p class="sub">Ожидание мастера…</p>';
    var open = p.status === 'open';
    var txt = open ? 'Подключено к ' + esc(p.name || 'мастеру') : (p.status === 'err' ? 'Ошибка связи' : 'Ожидание мастера…');
    var cls = open ? 'g' : (p.status === 'err' ? 'r' : 'bl');
    return '<div class="fr" style="gap:6px;align-items:center;flex-wrap:wrap">' +
      '<span class="b ' + cls + '">' + txt + '</span>' +
      (p.rtt != null ? '<span class="b bl">' + p.rtt + ' мс</span>' : '') +
      '<button class="btn bo sm" data-a="netping" data-id="' + esc(p.id) + '">Тест связи</button></div>' +
      netDiagHtml(p, 'self');
  }
  /* R120: QR сетевого кода (тот же qrwrap, что в D.shareModal) */
  function netQrHtml(code) {
    if (!code) return '';
    if (QR.ok(code)) return '<div class="qrwrap">' + QR.svg(code, 280) + '</div>';
    return '<p class="rnote">Код слишком большой для QR, используйте текст</p>';
  }
  /* R122: постоянные комнаты мастера (C1) — логика */
  function netRoomUid() {
    var s = 'r' + Date.now().toString(36);
    while (s.length < 12) s += Math.floor(Math.random() * 36).toString(36);
    return s;
  }
  function netRoomGet(id) {
    var rs = (D.S.rooms && Array.isArray(D.S.rooms)) ? D.S.rooms : [], i;
    if (!id) return null;
    for (i = 0; i < rs.length; i++) if (rs[i] && rs[i].id === id) return rs[i];
    return null;
  }
  function netPeerLive(p) {
    var net = window.SW && window.SW.net;
    if (net && typeof net.peerLive === 'function') return !!net.peerLive(p);
    if (!p) return false;
    if (p.transport === 'mqtt') return p.status === 'open';
    return !!(p.dc && p.dc.readyState === 'open');
  }
  function netPeerByDid(did) {
    var net = window.SW && window.SW.net;
    if (!net || !did) return null;
    var ps = net.state.peers || {}, ks = Object.keys(ps), i, p;
    for (i = 0; i < ks.length; i++) { p = ps[ks[i]]; if (p && p.did === did && netPeerLive(p)) return p; }
    return null;
  }
  var netOnlineMap = {};
  function netRoomTouchDid(did, now) {
    var rs = (D.S.rooms && Array.isArray(D.S.rooms)) ? D.S.rooms : [], ri, pi, room, any = false;
    for (ri = 0; ri < rs.length; ri++) {
      room = rs[ri]; if (!room || !room.players) continue;
      for (pi = 0; pi < room.players.length; pi++) {
        if (room.players[pi] && room.players[pi].did === did) { room.players[pi].lastSeen = now; any = true; }
      }
    }
    return any;
  }
  D.netOnChange = function () {
    var net = window.SW && window.SW.net;
    if (!net) return;
    var ps = net.state.peers || {}, ks = Object.keys(ps), i, p, pid, did, now = Date.now(), any = false;
    for (i = 0; i < ks.length; i++) {
      p = ps[ks[i]];
      if (p && p.did && netPeerLive(p)) netOnlineMap[p.id] = p.did;
    }
    for (pid in netOnlineMap) {
      if (!Object.prototype.hasOwnProperty.call(netOnlineMap, pid)) continue;
      p = ps[pid];
      if (p && netPeerLive(p)) continue;
      did = netOnlineMap[pid];
      delete netOnlineMap[pid];
      if (netRoomTouchDid(did, now)) any = true;
    }
    if (any && typeof D.save === 'function') D.save();
  };
  function netRoomOnHello(peer, msg) {
    var net = window.SW && window.SW.net;
    if (!net || !peer) return;
    var did = peer.did || '';
    if (!did) return;
    netOnlineMap[peer.id] = did;
    var api = netOnlApi();
    /* R81-W2: при активной онлайн-сессии игрока мастер не попадает в локально выбранный зал */
    if (api && api.state && api.state.active && api.state.role === 'guest') return;
    var room = netRoomGet(net.state.room);
    if (!room) return;
    if (api && api.state && api.state.active && api.state.role === 'host' && api.norm(String(room.code || '')) !== api.state.code) return;
    if (!Array.isArray(room.players)) room.players = [];
    var now = Date.now(), p = null, i;
    for (i = 0; i < room.players.length; i++) if (room.players[i] && room.players[i].did === did) { p = room.players[i]; break; }
    if (p) {
      if (msg && msg.name) p.name = String(msg.name);
      else if (peer.name) p.name = String(peer.name);
      p.lastSeen = now;
    } else {
      room.players.push({ did: did, name: (msg && msg.name) ? String(msg.name) : (peer.name || 'Игрок'), firstSeen: now, lastSeen: now });
    }
    if (typeof D.save === 'function') D.save();
    if (D.netRefresh) D.netRefresh();
  }
  /* R122: постоянные комнаты мастера (C1) — HTML списка комнат, комнаты и игроков */
  function netRoomFmtTime(ms) {
    if (!ms) return '—';
    var d = new Date(ms);
    function p2(n) { return (n < 10 ? '0' : '') + n; }
    return p2(d.getDate()) + '.' + p2(d.getMonth() + 1) + ' ' + p2(d.getHours()) + ':' + p2(d.getMinutes());
  }
  /* R82-W5: the GM sees gameplay fields only, never inventory, notes or private rules. */
  D.netHeroStatsHtml = function (pl, online, compact) {
    var s = D.netHeroStats && D.netHeroStats(pl.heroStats);
    if (!pl.heroName) return '';
    if (!s) return '<div class="sub">Характеристики пока не получены.</div>';
    var cells = [['Шаг',s.pace],['Защита',s.parry],['Стойкость',s.tough],['Броня',s.armor],
      ['Раны',s.wounds],['Усталость',s.fatigue],['Фишки',s.bennies],['ПС',s.pp + '/' + s.ppMax]];
    var attrs = [['Ловкость','agility'],['Смекалка','smarts'],['Характер','spirit'],['Сила','strength'],['Выносливость','vigor']];
    return '<div class="net-hero-stats"><div class="net-hero-stats-meta"><span>' + esc(D.RK[s.rank] || '') +
      ' · ' + s.xp + ' опыта' + (s.locked ? '' : s.quill ? ' · перо рассказчика' : ' · черновик') + '</span><span>' +
      (online ? 'Снимок обновлён' : 'Последний снимок') + ' ' + netRoomFmtTime(pl.heroStatsAt) + '</span></div>' +
      '<div class="net-hero-statgrid'+(compact?' compact':'')+'">' + cells.map(function (p) { return '<span>' + p[0] + '<b>' + esc(String(p[1])) + '</b></span>'; }).join('') + '</div>' +
      (compact?'<div class="gats">'+attrs.map(function(p){var v=String(s.attrs[p[1]]||'—'),m=v.match(/^d(4|6|8|10|12)([+-]\d+)?$/i);return '<span class="gat" title="'+esc(p[0])+'">'+(m&&D.die?D.die(+m[1],'',26,Number(m[2]||0)):'<b>'+esc(v)+'</b>')+'<i>'+esc(p[0].slice(0,3))+'</i></span>';}).join('')+'</div>':'<div class="net-hero-attrs">' + attrs.map(function (p) { return '<span>' + p[0] + ' <b>' + esc(s.attrs[p[1]]) + '</b></span>'; }).join('') + '</div>') +
      (s.shaken ? '<div class="net-hero-condition">Герой в шоке</div>' : '') +
      (s.form ? '<div class="sub">Облик: ' + esc(s.form) + ' · раны формы: ' + s.formWounds + ' (счётчики героя отдельно)</div>' : '') + '</div>';
  };
  /* R82-W8: сохранять раскрытие даже при обновлении снимка. */
  var netFoldState = {};
  try { netFoldState = JSON.parse(localStorage.getItem('sw.net.folds.v1') || '{}') || {}; } catch(e) {}
  function netFold(key,title,body,defaultOpen,extra) {
    var open=Object.prototype.hasOwnProperty.call(netFoldState,key)?!!netFoldState[key]:!!defaultOpen;
    return '<details class="net-fold' + (extra?' '+extra:'') + '" data-netfold="' + esc(key) + '"' + (open?' open':'') +
      '><summary>' + title + '</summary><div class="net-fold-body">' + body + '</div></details>';
  }
  document.addEventListener('toggle',function(e) {
    var el=e.target,key=el && el.dataset && el.dataset.netfold;
    if (!key || !el.isConnected) return;
    netFoldState[key]=!!el.open;
    try { localStorage.setItem('sw.net.folds.v1',JSON.stringify(netFoldState)); } catch(x) {}
  },true);
  /* R82-W9: локальная настройка звуков независимо от кампании и общих правил. */
  var noticeSound=false;
  try{noticeSound=localStorage.getItem('sw.net.noticeSound')==='1';}catch(e){}
  function noticeTitle(kind){return ({normal:'Сообщение мастера',good:'Благословение',bad:'Проклятие',story:'Событие истории',combat:'Полученный урон'})[kind]||'Сообщение мастера';}
  D.netNoticeToast=function(rec){
    D.toast((rec.sender?'Сообщение игрока':noticeTitle(rec.kind))+': '+rec.text,rec.kind==='bad'||rec.kind==='combat'?'err':rec.kind==='good'?'ok':'i');
    var box=document.getElementById('ts'),el=box && box.lastElementChild;
    if(el){el.classList.add('net-notice-toast','net-notice-'+(rec.kind==='combat'?'bad':['good','bad','story'].indexOf(rec.kind)>=0?rec.kind:'normal'));
      clearTimeout(el._t);var life=Math.min(24000,Math.max(8000,3500+String(rec.text||'').length*50));
      var bar=el.querySelector('.tb');if(bar)bar.style.setProperty('--life',life+'ms');
      el._t=setTimeout(function(){D.closeToast(el);},life);
    }
    if(noticeSound && D.SND && D.SND.on) D.SND.play(({good:'coin',bad:'err',story:'ok',normal:'tick',combat:'err'})[rec.kind]||'tick');
  };
  D.netNoticeSoundOn=function(){return noticeSound;};
  A.netnoticesound=function(){
    noticeSound=!noticeSound;
    try{localStorage.setItem('sw.net.noticeSound',noticeSound?'1':'0');}catch(e){}
    if(noticeSound && D.SND && D.SND.on)D.SND.play('ok');
    var el=document.getElementById('net-notice-sound');if(el){el.textContent=noticeSound?'Звуки уведомлений: вкл.':'Звуки уведомлений: выкл.';el.setAttribute('aria-pressed',String(noticeSound));}
  };
  function netNoticeCan(room){
    var api=netOnlApi(),s=api && api.state;
    return !!(room && s && s.active && s.role==='host' && D.net.state.room===room.id && api.norm(String(room.code||''))===s.code);
  }
  function noticeHistoryHtml(rows,host){
    return rows.length?rows.slice().reverse().map(function(x){
      return '<div class="net-notice-log net-notice-'+(x.kind==='combat'?'bad':['good','bad','story'].indexOf(x.kind)>=0?x.kind:'normal')+'"><b>'+
        esc(x.outgoing||host&&!x.incoming?'Исходящее':x.incoming||x.sender?'Сообщение игрока':noticeTitle(x.kind))+'</b><p>'+esc(x.text)+'</p><small>'+esc(netRoomFmtTime(x.at))+(x.outgoing?' · '+(x.rejected?'Отклонено':x.acked?'Принято мастером':'Ожидает передачи'):host?' · '+esc(x.name||'Игрок')+' · '+(x.incoming?'Принято':x.cancelled?'Отменено':x.acked?'Доставлено':'Ожидает доставки'):'')+'</small></div>';
    }).join(''):'<p class="sub">Уведомлений пока нет.</p>';
  }
  A.netnoticehistory=function(code){
    var api=netOnlApi(),room=code==='host' && netRoomGet(D.net.state.room);
    var rows=visibleNotices(room?'host':'guest',room||netCampaignRow(code));noticeHistoryIds=new Set(rows.map(function(n){return n.id;}));
    markNoticeSeen(room?'host':'guest',room||netCampaignRow(code),rows);
    netSubModal(D.mh('История уведомлений','<div id="net-notice-history" data-notice-code="'+esc(code)+'">'+noticeHistoryHtml(rows,!!room)+'</div>',
      '<button class="btn bo" data-a="netnoticereturn">Назад</button>'));
  };
  var netParent=null;
  function netRootBody(){return document.querySelector('#md .mb[data-net-root]');}
  function showNetChild(html){D.modal(html.replace(/data-a="mclose"/g,'data-a="netnoticereturn"'));var box=document.querySelector('#md .mbox'),scrim=document.querySelector('#md .scrim');if(box)box.dataset.netSub='1';if(scrim)scrim.dataset.a='netnoticereturn';}
  function modalSnapshot(box){
    var clone=box.cloneNode(true),a=box.querySelectorAll('input,textarea,select'),b=clone.querySelectorAll('input,textarea,select');
    a.forEach(function(el,i){var x=b[i];if(!x)return;if(el.tagName==='TEXTAREA')x.textContent=el.value;else if(el.tagName==='SELECT')Array.from(x.options).forEach(function(o,j){o.toggleAttribute('selected',el.options[j].selected);});else{if(el.type!=='file')x.setAttribute('value',el.value);x.toggleAttribute('checked',el.checked);}});
    return clone.innerHTML;
  }
  function captureNetParent(){
    var root=netRootBody(),box=document.querySelector('#md .mbox[data-net-sub]');
    if(root){var panel=rememberCampaignPanel(root);netParent={root:true,scroll:root.scrollTop,panel:panel};}
    else if(box){var body=box.querySelector('.mb');netParent={html:modalSnapshot(box),scroll:body?body.scrollTop:0,parent:netParent,notice:noticeCompose,resource:resourceCompose,profile:profileCompose};}
    else netParent=null;
  }
  function netSubModal(html){captureNetParent();showNetChild(html);}
  D.partyHostModal=function(html,keep){
    if(!keep){
      var root=netRootBody(),panel=root&&root.querySelector('[data-campaign-panel]');
      if(panel){var k=html.includes('id="party-host-board"')?'property':html.includes('id="party-master-shop"')?'shop':html.includes('id="party-master-garage"')?'transport':html.includes('id="party-master-camp"')?'camp':'';if(k)setPanelSection(panel.dataset.campaignPanel,k);}
      netSubModal(html);
    }else showNetChild(html);
  };
  A.netnoticereturn=function(){
    var p=netParent;D.ui.cf=null;noticeCompose=null;resourceCompose=null;profileCompose=null;
    if(p&&p.html){netParent=p.parent;noticeCompose=p.notice;resourceCompose=p.resource;profileCompose=p.profile;showNetChild(p.html);var b=document.querySelector('#md .mb');if(b)b.scrollTop=p.scroll;D.netRefresh();}
    else if(p&&p.root){netParent=null;var changed=p.panel&&panelChoice(p.panel.key)!==p.panel.section;D.netModal(changed?undefined:p.scroll);}
    else{netParent=null;D.mc();}
  };
  function installCampaignConfirm(){
    if(D.campaignConfirmInstalled)return;D.campaignConfirmInstalled=true;
    var plain=D.conf,plainBox=D.confirmBox;
    D.conf=function(title,text,label,fn){
      if(!netRootBody()&&!document.querySelector('#md .mbox[data-net-sub]'))return plain.apply(D,arguments);
      captureNetParent();plain(title,text,label,function(){A.netnoticereturn();if(fn)fn();});
      document.querySelectorAll('#md [data-a="mclose"]').forEach(function(e){e.dataset.a='netnoticereturn';});
    };
    if(plainBox)D.confirmBox=function(title,text,yes,no,label){
      if(!netRootBody()&&!document.querySelector('#md .mbox[data-net-sub]'))return plainBox.apply(D,arguments);
      netSubModal(D.mh(title,'<p class="sub">'+esc(text)+'</p>','<button class="btn bh" id="swCfNo" data-a="campaignConfirmNo">Отмена</button><button class="btn bg" id="swCfYes" data-a="campaignConfirmYes">'+esc(label||'Подтвердить')+'</button>'));
      D.ui.campaignConfirm={yes:yes,no:no};
      document.querySelectorAll('#md [data-a="netnoticereturn"]').forEach(function(e){e.dataset.a='campaignConfirmNo';});
    };
  }
  function finishCampaignConfirm(yes){var c=D.ui.campaignConfirm;D.ui.campaignConfirm=null;A.netnoticereturn();var fn=c&&(yes?c.yes:c.no);if(fn)fn();}
  A.campaignConfirmYes=function(){finishCampaignConfirm(true);};A.campaignConfirmNo=function(){finishCampaignConfirm(false);};
  var noticeCompose=null;
  A.netnoticeopen=function(did){
    var room=netRoomGet(D.net.state.room);
    if(!netNoticeCan(room)){D.toast('Откройте онлайн-сессию мастера','err');return;}
    var all=did==='all',pl=!all && (room.players||[]).find(function(p){return p && p.did===did;});
    if(!all && !pl)return;
    noticeCompose={roomId:room.id,did:all?'':did};
    netSubModal(D.mh('Оповещение', '<p class="sub">Получатель: '+esc(all?'Все участники кампании':pl.name||'Игрок')+'</p>'+
      '<div class="fg"><div class="fld full"><label>Сообщение (до 400 символов)</label><textarea id="net-notice-text" maxlength="400" rows="4" placeholder="Напишите событие истории…"></textarea></div>'+
      '<div class="fld full"><label>Оформление</label><select id="net-notice-kind"><option value="normal">Обычное</option><option value="good">Благословение</option><option value="bad">Проклятие</option><option value="story">Событие истории</option></select></div></div>',
      '<button class="btn bo" data-a="netnoticereturn">Отмена</button><button class="btn bg" data-a="netnoticesend">Отправить</button>'));
  };
  A.netnoticesend=function(){
    var p=noticeCompose,room=p && netRoomGet(p.roomId),api=netOnlApi();
    if(!p || !netNoticeCan(room) || !api || !api.noticeQueue){D.toast('Сессия изменилась','err');return;}
    var res=api.noticeQueue(p.did,D.val('net-notice-text'),D.val('net-notice-kind'));
    if(!res.ok){D.toast(res.why,'err');return;}
    noticeCompose=null;A.netnoticereturn();D.toast('В очереди: '+res.count+' получателей. Статус доставки в истории.','ok');
  };
  /* R82-W10: explicit participant permission and bounded resource edits. */
  var netRightNames={wo:'Раны',fa:'Усталость',ben:'Фишки',sh:'Шок',quill:'Перо рассказчика',profile:'Просмотр досье',xp:'Опыт',money:'Деньги',gear:'Инвентарь'};
  A.netresourcepermission=function(code,el){
    var api=netOnlApi(),r=api&&api.campaigns().find(function(x){return x.code===code;});
    if(!r||!api.resourcePermission)return;
    var field=el&&el.dataset.field,rights=D.netRights(r.rights,r.allowMaster);
    api.resourcePermission(code,field?!rights[field]:!r.allowMaster,field);D.netModal();
  };
  A.netherorefresh=function(){var api=netOnlApi(),r=selectedGuestRoom();if(api&&api.state.active&&api.state.role==='guest'&&(!r||guestConnected(r))){api.heroChanged();D.toast('Запрошено обновление снимка героя','ok');}else D.toast('Подключитесь к кампании','i');};
  function netResourcePermissionHtml(r){
    var gear=r.rights?.gear!==false;
    return '<div class="net-resource-permission"><p class="sub">Мастер управляет ресурсами и развитием привязанного героя. Личные заметки и предыстория не передаются.</p>'+
      '<button class="btn bo sm" data-a="netresourcepermission" data-field="gear" data-id="'+esc(r.code)+'" aria-pressed="'+gear+'">'+
      (gear?'Запретить мастеру управление инвентарём':'Разрешить мастеру управление инвентарём')+'</button> '+
      '<button class="btn bo sm" data-a="netherorefresh">Обновить снимок героя</button></div>';
  }
  function netHeroBlock(pl){
    if(!pl.heroId||!pl.heroName)return 'Игроку нужно привязать героя';
    var s=D.netHeroStats&&D.netHeroStats(pl.heroStats);
    if(!s)return 'Ожидаем характеристики героя';
    if(!s.locked)return s.quill?'Герой открыт пером рассказчика':'Игроку нужно завершить создание';
    return '';
  }
  D.netResourceButton=function(room,pl){
    var why=netHeroBlock(pl)||(!netNoticeCan(room)?'Откройте онлайн-сессию этой кампании':'')||(pl.heroRights&&!['wo','fa','ben','sh'].some(function(k){return pl.heroRights[k];})?'Игрок не разрешил боевые ресурсы':'');
    return '<button class="btn bg sm" data-a="netresourceopen" data-id="'+esc(pl.did)+'"'+(why?' disabled title="'+esc(why)+'"':'')+'>Управление ресурсами</button>';
  };
  function netBattleButton(room,pl){
    var why=netHeroBlock(pl),added=!why&&netBattleEntry(room,pl);
    return '<button class="btn bo sm" data-a="netbattleadd" data-id="'+esc(pl.did)+'" data-room="'+esc(room.id)+'"'+(why||added?' disabled':'')+'>'+(added?'В бою':'Добавить в порядок хода')+'</button>';
  }
  function netPlayerActions(room,pl,withBattle){
    var why=netHeroBlock(pl);
    return '<div class="net-campaign-actions">'+(withBattle?netBattleButton(room,pl):'')+D.netResourceButton(room,pl)+
      '<button class="btn bo sm" data-a="netnoticeopen" data-id="'+esc(pl.did)+'"'+(netNoticeCan(room)?'':' disabled')+'>Сообщение</button></div>'+
      (why?'<p class="sub net-action-hint">'+esc(why)+'.</p>':!netNoticeCan(room)?'<p class="sub">Действия мастера доступны в активной онлайн-кампании.</p>':pl.heroRights&&!['wo','fa','ben','sh'].some(function(k){return pl.heroRights[k];})?'<p class="sub">Игрок не разрешил изменение боевых ресурсов.</p>':'')+
      '<div class="net-campaign-actions"><button class="btn bo sm" data-a="netprofileopen" data-id="'+esc(pl.did)+'" data-room="'+esc(room.id)+'">Досье персонажа</button></div>';
  }
  D.netPlayerActions=netPlayerActions;
  var resourceCompose=null,profileCompose=null;
  A.netresourceopen=function(did){
    var room=netRoomGet(D.net.state.room),p=room&&(room.players||[]).find(function(x){return x&&x.did===did;});
    if(!p||!netNoticeCan(room)||netHeroBlock(p)||(p.heroRights&&!['wo','fa','ben','sh'].some(function(k){return p.heroRights[k];}))){D.toast('Нужен готовый герой активной кампании','err');return;}
    resourceCompose={roomId:room.id,did:did,heroId:p.heroId,stats:D.netHeroStats(p.heroStats)};
    netSubModal(D.mh('Действие мастера · '+p.heroName,D.netHeroStatsHtml(p,!!netPeerByDid(did))+
      '<div class="fg"><div class="fld full"><label>Действие</label><select id="net-res-action">'+
      ['wo:1|Добавить 1 рану','wo:-1|Снять 1 рану','fa:1|Добавить 1 усталость','fa:-1|Снять 1 усталость','ben:1|Добавить 1 фишку','ben:-1|Снять 1 фишку','sh:1|Наложить шок','sh:0|Снять шок'].map(function(x){var y=x.split('|');return '<option value="'+y[0]+'"'+(p.heroRights&&!p.heroRights[y[0].split(':')[0]]?' disabled':'')+'>'+y[1]+'</option>';}).join('')+
      '</select></div><div class="fld full"><label>Уведомление</label><select id="net-res-mode"><option value="auto">Автоматическое</option><option value="silent">Скрытно</option><option value="custom">Мой текст</option><option value="both">Мой текст + изменение</option></select></div>'+
      '<div class="fld full"><label>Текст для режимов «Мой текст»</label><textarea id="net-res-text" maxlength="340" rows="3"></textarea></div>'+
      '<div class="fld full"><label>Оформление</label><select id="net-res-kind"><option value="normal">Обычное</option><option value="good">Благословение</option><option value="bad">Проклятие</option><option value="story">Событие истории</option></select></div></div>'+
      '<p class="sub">Мастер управляет привязанным героем. Если его параметр изменился до доставки, действие будет отклонено.</p>',
      '<button class="btn bo" data-a="netnoticereturn">Отмена</button><button class="btn bg" data-a="netresourcesend">Отправить</button>'));
  };
  A.netresourcesend=function(){
    var p=resourceCompose,room=p&&netRoomGet(p.roomId),api=netOnlApi(),act=D.val('net-res-action').split(':');
    if(p&&p.progress)act[1]=D.val('net-res-delta');
    if(!p||!netNoticeCan(room)||!api||!api.resourceQueue)return;
    var pl=(room.players||[]).find(function(x){return x&&x.did===p.did;});
    var field=({wo:'wounds',fa:'fatigue',ben:'bennies',sh:'shaken',quill:'quill',xp:'xp',money:'money'})[act[0]],fresh=pl&&D.netHeroStats(pl.heroStats);if(!pl||pl.heroId!==p.heroId||!fresh||!field||fresh[field]!==p.stats[field]){D.toast('Параметр изменился. Откройте действие заново.','err');return;}
    var res=api.resourceQueue(p.did,act[0],Number(act[1]),D.val('net-res-mode'),D.val('net-res-text'),D.val('net-res-kind'));
    if(!res.ok){D.toast(res.why,'err');return;}
    var wasQuill=p.quill||p.progress;resourceCompose=null;if(wasQuill)A.netprofileback();else A.netnoticereturn();D.toast('Действие отправлено в очередь; результат в журнале.','ok');
  };
  function resourceHistory(room){
    var labels={wo:'Раны',fa:'Усталость',ben:'Фишки',sh:'Шок',quill:'Перо рассказчика',xp:'Опыт',money:'Деньги',gear:'Инвентарь',powerSkill:'Параметр применения силы'},results={applied:'Применено',denied:'Игрок не разрешил',hero:'Герой недоступен',conflict:'Параметр изменился',special:'Особое состояние, нужна ручная правка',cancelled:'Отменено'};
    return (room.resourceOutbox||[]).slice().reverse().map(function(x){return '<div class="net-notice-log"><b>'+esc(x.name||'Герой')+' · '+esc(labels[x.field]||'Параметр')+'</b><p>'+
      (x.field==='gear'?esc(x.label||'Изменение инвентаря'):esc(String(x.expected))+' → '+esc(String(x.value)))+'</p><small>'+esc(results[x.result]||'Ожидает подтверждения')+' · '+esc(netRoomFmtTime(x.at))+'</small></div>';}).join('')||'<p class="sub">Действий пока нет.</p>';
  }
  A.netresourcehistory=function(){
    var r=netRoomGet(D.net.state.room);if(!r)return;
    netSubModal(D.mh('Журнал действий мастера','<div id="net-resource-history">'+resourceHistory(r)+'</div>','<button class="btn bo" data-a="netnoticereturn">Назад</button>'));
  };
  function netProfileHtml(room,pl){
    var s=D.netHeroStats&&D.netHeroStats(pl.heroStats),rights=pl.heroRights,profile=D.netProfile&&D.netProfile(pl.heroProfile);
    var out=D.netHeroStatsHtml(pl,!!netPeerByDid(pl.did));
    out+='<div class="net-campaign-actions"><button class="btn bo sm" data-a="netprofilerefresh" data-id="'+esc(pl.did)+'"'+(!netNoticeCan(room)||!netPeerByDid(pl.did)?' disabled':'')+'>Запросить свежий снимок</button></div><p class="sub">Снимок обновляется при действиях героя и автоматически в сети. Вне сети показаны последние полученные данные.</p>';
    if(pl.heroFullWanted&&pl.heroFullWanted!==pl.heroFullHave)out+='<p class="sub">'+(pl.heroFullTooLarge?'Снимок превышает предел передачи.':'Ожидается полный снимок; ниже последние сохранённые данные.')+'</p>';
    out+='<h4>Доступные действия</h4><div class="net-right-grid">'+Object.keys(netRightNames).map(function(k){return '<span>'+esc(netRightNames[k])+': <b>'+(!rights?'не получено':rights[k]?'да':'нет')+'</b></span>';}).join('')+'</div>';
    out+='<h4>Перо рассказчика</h4><div class="net-campaign-actions"><button class="btn bg sm" data-a="netquillopen" data-id="'+esc(pl.did)+'"'+(!s||!(s.locked||s.quill)||!rights||!rights.quill||!netNoticeCan(room)?' disabled':'')+'>'+(s&&s.quill?'Завершить правку':'Разрешить правку')+'</button></div>';
    if(profile&&profile.extraPower&&rights&&rights.quill&&s&&s.quill){
      var selected=profile.powerSkill==='choice'?'Выбирает игрок'+(profile.powerSkillName?' · '+profile.powerSkillName:''):profile.powerSkillName||'Не назначен';
      out+='<div class="fld"><label>Параметр применения силы</label><b>'+esc(selected)+'</b>'+D.powerPickHtml({action:'netpowerskill',did:pl.did,manage:true,current:profile.powerSkill,attrs:profile.powerAttrs,skills:profile.skillIds,disabled:!netNoticeCan(room)||!pl.heroFullHave||pl.heroFullWanted!==pl.heroFullHave})+'</div>';
    }
    out+='<p class="sub">Перо разблокирует создание на устройстве игрока, не переносит его в другой раздел принудительно.</p>';
    out+='<h4>Награды и казна</h4><div class="net-campaign-actions">'+['xp','money'].map(function(k){
      return '<button class="btn bo sm" data-a="netprogressopen" data-id="'+esc(pl.did)+'" data-field="'+k+'"'+(!s||!s.locked||!rights||!rights[k]||!netNoticeCan(room)||!Number.isFinite(s[k])?' disabled':'')+'>'+netRightNames[k]+(s&&Number.isFinite(s[k])?' · '+esc(String(s[k])):'')+'</button>';
    }).join('')+'</div>';
    var inventory=D.netInventory&&D.netInventory(pl.heroInventory);
    out+='<h4>Инвентарь</h4>';
    if(rights&&rights.gear&&inventory){
      out+='<div class="net-campaign-actions"><button class="btn bg sm" data-a="netgearopen" data-id="'+esc(pl.did)+'" data-op="give"'+(!s||!s.locked||!netNoticeCan(room)?' disabled':'')+'>Выдать предмет</button></div>'+
        (inventory.rows.length?inventory.rows.map(function(g){return '<div class="net-gear-row"><span>'+esc(g.name)+' ×'+g.qty+(g.place?'<small> · '+esc(g.place)+'</small>':'')+(!g.take&&g.why?'<small> · '+esc(g.why)+'</small>':'')+'</span><button class="btn bo sm" data-a="netgearopen" data-op="take" data-id="'+esc(pl.did)+'" data-uid="'+esc(g.uid)+'"'+(!g.take||!s||!s.locked||!netNoticeCan(room)||(pl.heroFullWanted&&pl.heroFullWanted!==pl.heroFullHave)?' disabled title="'+esc(g.why||'Недоступно: защищённый предмет или ожидается актуальный снимок')+'"':'')+'>'+(g.take?'Изъять 1':'Защищён')+'</button>'+(Number(pl.build)>=207&&g.baseId?'<button class="btn bo sm" data-a="netinstanceedit" data-id="'+esc(pl.did)+'" data-uid="'+esc(g.uid)+'">'+(g.editDef?'Править':'Запросить правку')+'</button>':'')+'</div>';}).join(''):'<p class="sub">Список пуст.</p>')+
        '<p class="sub">Изъятие доступно для свободных вещей, включая оружие в переноске. Экипировка, боевые наборы, заряженные и изменённые вещи, неполные расходники, боеприпасы и контейнеры защищены.'+(inventory.partial?' Показана часть инвентаря.':'')+'</p>';
    }else out+='<p class="sub">Снимок ещё не получен или старая версия игрока не предоставила доступ.</p>';
    if(profile&&rights&&rights.profile){
      out+='<h4>Деньги: '+esc(String(profile.money))+'</h4><h4>Навыки</h4><div class="net-right-grid">'+profile.skills.map(function(x){return '<span>'+esc(x[0])+' <b>'+esc(x[1])+'</b></span>';}).join('')+'</div><h4>Черты</h4><p>'+esc(profile.edges.join(', ')||'—')+'</p><h4>Изъяны</h4><p>'+esc(profile.hinds.join(', ')||'—')+'</p>'+'<h4>Основные сведения</h4><p>'+esc(profile.identity.join(' · ')||'—')+'</p><h4>Силы</h4><p>'+esc(profile.powers.join(', ')||'—')+'</p>'+(profile.powerSkillName?'<p>Параметр применения: '+esc(profile.powerSkillName)+'</p>':'')+'<h4>Состояния</h4><p>'+esc(profile.states.join(', ')||'—')+'</p><h4>Дополнительные показатели</h4><p>'+esc(profile.resources.join(' · ')||'—')+'</p>'+(profile.partial?'<p class="sub">Сокращённый снимок (лимит пакета).</p>':'');
    }else out+='<p class="sub">Расширенное досье ещё не получено или старая версия игрока не предоставила доступ.</p>';
    return out;
  }
  A.netprofileopen=function(did,el){
    var room=el&&el.dataset&&netRoomGet(el.dataset.room),pl=room&&(room.players||[]).find(function(x){return x&&x.did===did;});if(!pl)return;
    profileCompose={roomId:room.id,did:did};
    var api=netOnlApi();if(api&&api.requestHero&&netNoticeCan(room))api.requestHero(did);
    netSubModal(D.mh('Досье · '+(pl.heroName||pl.name||'Игрок'),'<div id="net-profile-live">'+netProfileHtml(room,pl)+'</div>','<button class="btn bo" data-a="netnoticereturn">Назад</button>'));
  };
  A.netprofilerefresh=function(did){var api=netOnlApi();if(api&&api.requestHero&&api.requestHero(did))D.toast('Запрос снимка отправлен','ok');else D.toast('Герой сейчас не в сети','i');};
  A.netpowerskill=function(did,el){
    var p=profileCompose,room=p&&netRoomGet(p.roomId),pl=room&&(room.players||[]).find(function(x){return x&&x.did===did;}),pr=pl&&D.netProfile(pl.heroProfile),api=netOnlApi();
    if(!pr||!api||!api.powerSkillQueue||!netNoticeCan(room))return;
    var r=api.powerSkillQueue(did,pr.powerSkill,el&&el.dataset.value);D.toast(r.ok?'Настройка отправлена':r.why,r.ok?'ok':'err');
  };
  A.netquillopen=function(did){
    var p=profileCompose,room=p&&netRoomGet(p.roomId),pl=room&&(room.players||[]).find(function(x){return x&&x.did===did;}),s=pl&&D.netHeroStats(pl.heroStats);
    if(!s||!pl.heroRights||!pl.heroRights.quill||!netNoticeCan(room)||!(s.locked||s.quill))return;
    resourceCompose={roomId:room.id,did:did,heroId:pl.heroId,stats:s,quill:true};
    /* Preserve the original room/GM return context when replacing the dossier. */
    D.modal(D.mh(s.quill?'Завершить правку пером':'Разблокировать пером','<p>Герой: '+esc(pl.heroName)+'</p><p class="sub">Изменение применяется к привязанному герою этой кампании.</p><div class="fld"><label>Сопровождение</label><select id="net-res-mode"><option value="auto">Автоматическое</option><option value="silent">Скрытно</option><option value="custom">Мой текст</option><option value="both">Мой текст + изменение</option></select></div><div class="fld"><label>Текст</label><textarea id="net-res-text" maxlength="340"></textarea></div><div class="fld"><label>Оформление</label><select id="net-res-kind"><option value="normal">Обычное</option><option value="good">Благословение</option><option value="bad">Проклятие</option><option value="story">Событие истории</option></select></div><input type="hidden" id="net-res-action" value="quill:'+(s.quill?'0':'1')+'">','<button class="btn bo" data-a="netprofileback">Назад в досье</button><button class="btn bg" data-a="netresourcesend">Отправить</button>').replace('data-a="mclose"','data-a="netprofileback"'));
    var scrim=document.querySelector('#md .scrim');if(scrim)scrim.dataset.a='netprofileback';
  };
  A.netprogressopen=function(did,el){
    var p=profileCompose,room=p&&netRoomGet(p.roomId),pl=room&&(room.players||[]).find(function(x){return x&&x.did===did;}),s=pl&&D.netHeroStats(pl.heroStats),field=el&&el.dataset.field;
    if(!s||!s.locked||!pl.heroRights||!pl.heroRights[field]||!netNoticeCan(room)||['xp','money'].indexOf(field)<0||!Number.isFinite(s[field]))return;
    resourceCompose={roomId:room.id,did:did,heroId:pl.heroId,stats:s,progress:true};
    D.modal(D.mh(netRightNames[field]+' · '+pl.heroName,'<p>Текущее значение: <b>'+esc(String(s[field]))+'</b></p><div class="fld"><label>Изменение (+ начислить, − списать)</label><input id="net-res-delta" type="number" step="1" value="1"></div><div class="fld"><label>Сопровождение</label><select id="net-res-mode"><option value="auto">Автоматическое</option><option value="silent">Скрытно</option><option value="custom">Мой текст</option><option value="both">Мой текст + изменение</option></select></div><div class="fld"><label>Текст</label><textarea id="net-res-text" maxlength="340"></textarea></div><div class="fld"><label>Оформление</label><select id="net-res-kind"><option value="normal">Обычное</option><option value="good">Благословение</option><option value="bad">Проклятие</option><option value="story">Событие истории</option></select></div><input type="hidden" id="net-res-action" value="'+field+':0">','<button class="btn bo" data-a="netprofileback">Назад в досье</button><button class="btn bg" data-a="netresourcesend">Отправить</button>').replace('data-a="mclose"','data-a="netprofileback"'));var scrim=document.querySelector('#md .scrim');if(scrim)scrim.dataset.a='netprofileback';
  };
  A.netinstanceedit=function(did,el){
    var p=profileCompose,r=p&&netRoomGet(p.roomId),pl=r&&(r.players||[]).find(function(x){return x.did===did;}),api=netOnlApi(),inv=pl&&D.netInventory(pl.heroInventory),row=inv&&inv.rows.find(function(x){return x.uid===el.dataset.uid;});
    if(!r||!pl||Number(pl.build)<207||!pl.heroRights||!pl.heroRights.gear||!netNoticeCan(r)||!row||!row.baseId)return;
    if(!row.editDef){if(api.requestGearDetail(did,row.uid))D.toast('Запрошены данные экземпляра. Откройте правку после обновления досье.','i');return;}
    if(!pl.heroFullHave||pl.heroFullHave!==pl.heroFullWanted){D.toast('Ожидаем актуальный снимок','i');return;}
    var sig=inv.sig,uid=row.uid,baseId=row.baseId;D.openInstanceEditor({qty:row.qty,baseId:baseId,original:row.editDef,rulesHero:{campaign:{data:r.rulesData}},after:function(){A.netprofileback();},commit:function(patch){var result=api.inventoryEditQueue(did,sig,{uid:uid,baseId:baseId,patch:patch});return {ok:result.ok,why:result.why,pending:result.ok};}});
  };
  A.netgearopen=function(did,el){
    var p=profileCompose,room=p&&netRoomGet(p.roomId),pl=room&&(room.players||[]).find(function(x){return x&&x.did===did;}),s=pl&&D.netHeroStats(pl.heroStats),inv=pl&&D.netInventory(pl.heroInventory),op=el&&el.dataset.op;
    if(!s||!s.locked||!inv||!pl.heroRights||!pl.heroRights.gear||!netNoticeCan(room)||['give','take'].indexOf(op)<0)return;
    var row=op==='take'&&inv.rows.find(function(x){return x.uid===el.dataset.uid&&x.take;});if(op==='take'&&!row)return;
    resourceCompose={roomId:room.id,did:did,heroId:pl.heroId,gear:true,sig:inv.sig,op:op};
    var choice=op==='give'?'<div class="fld"><label>Предмет из штатной лавки</label><select id="net-gear-item">'+D.GEAR().filter(function(it){return D.find(D.GE,it.id)&&!(D.S.custom.gear||[]).some(function(x){return x.id===it.id;});}).map(function(it){return '<option value="'+esc(it.id)+'">'+esc(it.n)+'</option>';}).join('')+'</select></div><p class="sub">Бесплатно: в базовом режиме — в рюкзак; в расширенном — в свободную подходящую переноску, затем контейнер или на землю. Подберите вещь с земли, пока она не исчезла по обычным правилам.</p>':'<p>Изъять одну единицу: <b>'+esc(row.name)+'</b></p><input type="hidden" id="net-gear-item" value="'+esc(row.uid)+'">';
    D.modal(D.mh((op==='give'?'Выдать предмет':'Изъять предмет')+' · '+pl.heroName,choice+'<div class="fld"><label>Сопровождение</label><select id="net-res-mode"><option value="auto">Автоматическое</option><option value="silent">Скрытно</option><option value="custom">Мой текст</option><option value="both">Мой текст + изменение</option></select></div><div class="fld"><label>Текст</label><textarea id="net-res-text" maxlength="340"></textarea></div><div class="fld"><label>Оформление</label><select id="net-res-kind"><option value="normal">Обычное</option><option value="good">Благословение</option><option value="bad">Проклятие</option><option value="story">Событие истории</option></select></div>','<button class="btn bo" data-a="netprofileback">Назад в досье</button><button class="btn bg" data-a="netgearsend">Отправить</button>').replace('data-a="mclose"','data-a="netprofileback"'));var scrim=document.querySelector('#md .scrim');if(scrim)scrim.dataset.a='netprofileback';
  };
  A.netgearsend=function(){
    var p=resourceCompose,r=p&&netRoomGet(p.roomId),pl=r&&(r.players||[]).find(function(x){return x&&x.did===p.did;}),api=netOnlApi();
    if(!p||!p.gear||!pl||pl.heroId!==p.heroId||!netNoticeCan(r)||!api||!api.inventoryQueue)return;
    var res=api.inventoryQueue(p.did,p.sig,p.op+':'+D.val('net-gear-item'),D.val('net-res-mode'),D.val('net-res-text'),D.val('net-res-kind'));
    if(!res.ok){D.toast(res.why,'err');return;}resourceCompose=null;A.netprofileback();D.toast('Действие отправлено в очередь; результат в журнале.','ok');
  };
  A.netprofileback=function(){
    var p=profileCompose,room=p&&netRoomGet(p.roomId),pl=room&&(room.players||[]).find(function(x){return x&&x.did===p.did;});
    resourceCompose=null;if(!pl){A.netnoticereturn();return;}
    D.modal(D.mh('Досье · '+(pl.heroName||pl.name||'Игрок'),'<div id="net-profile-live">'+netProfileHtml(room,pl)+'</div>','<button class="btn bo" data-a="netnoticereturn">Назад</button>').replace('data-a="mclose"','data-a="netnoticereturn"'));var scrim=document.querySelector('#md .scrim');if(scrim)scrim.dataset.a='netnoticereturn';
  };
  function netRoomPlayersHtml(room) {
    var ps=(room && room.players)||[];
    return ps.length ? ps.filter(Boolean).map(function(pl) {
      var peer=netPeerByDid(pl.did), s=D.netHeroStats && D.netHeroStats(pl.heroStats);
      var title='<span class="net-player-ident"><b>' + esc(pl.heroName || 'Герой не выбран') + '</b><small>' + esc(pl.name || 'Игрок') + (pl.build?' · сб. '+esc(pl.build):' · версия неизвестна') +
        '</small></span><span class="net-gm-online'+(peer?' on':'')+'">'+(peer?'В сети':'Не в сети')+'</span>'+
        (s?'<span class="net-player-wounds">Раны: '+s.wounds+'/3</span>':'');
      var body=D.netHeroStatsHtml(pl,!!peer,true)+netPlayerActions(room,pl,true)+'<div class="net-campaign-actions">'+
        (peer?'<button class="btn bo sm" data-a="netping" data-id="'+esc(peer.id)+'">Тест связи</button>':'')+
        '<button class="btn bd sm" data-a="netroomdrop" data-id="'+esc(pl.did)+'">Убрать</button></div>';
      return netFold(JSON.stringify(['player',room.id,pl.did]),title,body,false,'net-player-fold');
    }).join(''):'<p class="sub">В комнате пока нет игроков. Передайте код приглашения.</p>';
  }
  /* Инициатива хранит ссылку, не копию героя. При смене героя ссылка не переназначается. */
  D.netBattleInfo=function(e) {
    var ref=e && e.netRef,r=ref && netRoomGet(ref.roomId);
    var pl=r && (r.players||[]).find(function(p){return p && p.did===ref.did && p.heroId===ref.heroId && p.heroName;});
    if(!pl)return null;
    var api=netOnlApi(),st=api && api.state,online=!!(st && st.active && st.role==='host' && D.net.state.room===r.id &&
      api.norm(String(r.code||''))===st.code && netPeerByDid(pl.did));
    return {room:r,player:pl,online:online,stats:D.netHeroStats && D.netHeroStats(pl.heroStats)};
  };
  A.netquickresource=function(id,el){
    var e=D.find(D.S.gm.combat,id),info=e&&D.netBattleInfo(e),api=netOnlApi(),f=el&&el.dataset.field,n=Number(el&&el.dataset.n);
    if(!info||!info.online||!info.stats||!info.stats.locked||!api||!api.resourceQueue)return;
    var cur=f==='wo'?info.stats.wounds:f==='fa'?info.stats.fatigue:null;
    if(cur!==null)n=n<=cur?-1:1;
    var result=api.resourceQueue(info.player.did,f,n,'auto','','normal');
    if(!result.ok)D.toast(result.why,'err');else D.toast('Действие отправлено','ok');
    D.netRefresh();
  };
  function netBattleEntry(r,pl) {
    return D.S.gm.combat.find(function(e){return e.netRef && e.netRef.roomId===r.id && e.netRef.did===pl.did && e.netRef.heroId===pl.heroId;});
  }
  // Joining the order is not dealing a card or taking a turn. In the middle
  // of a round the new member is marked done until roundPrepare resets it.
  D.netBattleAddParticipant=function(r,did){var pl=r&&(r.players||[]).find(function(p){return p&&p.did===did&&!p.kicked;}),s=pl&&D.netHeroStats&&D.netHeroStats(pl.heroStats);if(!s||!s.locked||!pl.heroId||!pl.heroName||netBattleEntry(r,pl))return false;if(pl.battleExit)delete pl.battleExit;var q=r.battleRound,e={id:D.uid(),name:pl.heroName,player:pl.name||'',side:'hero',wild:true,card:null,dead:false,netTurnSerial:0,netRef:{roomId:r.id,did:pl.did,heroId:pl.heroId}};if(pl.entangle267?.heroId===pl.heroId&&[1,2].includes(pl.entangle267.level))e.entangle267=pl.entangle267.level;D.S.gm.combat.push(e);alignAllyTurn(e);if(!q||q.phase!=='cards')e.card=null;if(q&&(q.phase==='active'||q.phase==='finished')){e.waitRound=q.number;q.memberDone=q.memberDone||[];if(!q.memberDone.includes(e.id))q.memberDone.push(e.id);q.rev++;}if(Number(pl.build)>=217)D.netSummonReconcile(r,pl,s);return true;};
  A.netbattleadd=function(did,el){var r=el&&el.dataset&&netRoomGet(el.dataset.room);var before=D.cp(D.S);if(D.netIsGuest()||!D.netBattleAddParticipant(r,did)){D.toast('Нужен готовый герой с полученным снимком, не добавленный ранее','err');return;}if(D.save()===false){D.S=before;D.toast('Не удалось сохранить вступление','err');return;}netParent=null;D.mc();D.ui.v='gm';D.ui.gmTab='combat';D.render(true);D.toast('Герой добавлен в порядок хода'+(r.battleRound&&r.battleRound.phase!=='cards'?' · ждёт следующего раунда':''),'ok');};
  A.netgmopen=function(){if(D.net && D.net.state.room)netGmRoomChoice=D.net.state.room;rememberCampaignPanel(netRootBody());netParent=null;D.mc();D.ui.v='gm';D.ui.gmTab='combat';D.render(true);};
  /* R82-W6: read-only party in the GM initiative screen. No copy into the local combat model. */
  var netGmRoomChoice = '';
  function netGmRoom(){
    var rooms = (D.S.rooms || []).filter(function (r) { return r && r.id; });
    if (!rooms.length) return '';
    var net = D.net, api = netOnlApi(), state = api && api.state;
    var active = state && state.active && state.role === 'host' && net ?
      rooms.find(function (r) { return r.id === net.state.room && api.norm(String(r.code || '')) === state.code; }) : null;
    var r = active || rooms.find(function (x) { return x.id === netGmRoomChoice; }) ||
      (net && rooms.find(function (x) { return x.id === net.state.room; })) || rooms[0];
    return {room:r,rooms:rooms,active:active};
  }
  D.netGmRosterHtml = function () {
    var ctx=netGmRoom();if(!ctx)return '';
    var r=ctx.room,rooms=ctx.rooms,active=ctx.active;
    var players = (r.players || []).filter(function (pl) { return pl && pl.did; });
    var choices = active ? '' : '<div class="net-gm-room-choices" aria-label="Выбор кампании">' +
      rooms.map(function (x) { return '<button class="ch' + (x.id === r.id ? ' on' : '') + '" data-a="netgmroom" data-id="' +
        esc(x.id) + '" aria-pressed="' + (x.id === r.id ? 'true' : 'false') + '">' + esc(x.name || 'Партия') + '</button>'; }).join('') + '</div>';
    return '<div class="net-gm-heading"><div><h3>' + esc(r.name || 'Партия') + '</h3><span class="sub">' +
      (active ? 'Активная сетевая комната' : 'Сохранённые данные кампании') + '</span></div>' +
      '<div class="net-campaign-actions"><button class="btn bo sm" data-a="netcampaignrules" data-id="'+esc(r.id)+'">Правила кампании</button><button class="btn bo sm" data-a="partyMasterShopOpen" data-id="'+esc(r.id)+'">Лавка</button><button class="btn bo sm" data-a="partyGarageOpen" data-id="'+esc(r.id)+'">Транспорт</button><button class="btn bo sm" data-a="partyHostOpen" data-id="'+esc(r.id)+'">Имущество</button><button class="btn bo sm" data-a="netnpcpick">NPC</button><button class="btn bo sm" data-a="netnpcback" data-id="'+esc(r.id)+'">К кампании</button></div></div>' + choices +
      '<div class="net-campaign-actions"><button class="btn bg sm" data-a="netnoticeopen" data-id="all"'+(active?'':' disabled')+'>Оповестить всех</button><button class="btn bo sm" data-a="netnoticehistory" data-id="host"'+(active?'':' disabled')+'>История уведомлений</button><button class="btn bo sm" data-a="netresourcehistory"'+(active?'':' disabled')+'>Журнал действий</button></div>'+
      '<div class="net-gm-cards">' + (players.length ? players.map(function (pl) {
        var online = !!(active && netPeerByDid(pl.did));
        var stats=D.netHeroStats&&D.netHeroStats(pl.heroStats);
        var title='<span class="net-player-ident"><b>'+esc(pl.heroName||'Герой не выбран')+'</b><small>'+esc(pl.name||'Игрок')+(pl.build?' · сб. '+esc(pl.build):' · версия неизвестна')+'</small></span><span class="net-gm-online'+(online?' on':'')+'">'+(online?'В сети':'Не в сети')+'</span>'+(stats?'<span class="net-player-wounds">Раны: '+stats.wounds+'/3</span>':'');
        return netFold(JSON.stringify(['gm-player',r.id,pl.did]),title,D.netHeroStatsHtml(pl,online)+netPlayerActions(r,pl,true),true,'net-player-fold');
      }).join('') : '<p class="sub">В кампании пока нет игроков.</p>') + '</div>'+battleMasterControls(r);
  };
  D.netGmRoster = function () {
    if (!(D.S.rooms || []).some(function (r) { return r && r.id; })) return '';
    var ctx=netGmRoom();return (ctx?'<div class="fr"><button class="btn bo sm" data-a="netnpcback" data-id="'+esc(ctx.room.id)+'">К кампании</button></div>':'')+netFold('gm-network-roster','Сетевой отряд <span class="sub">· управление и инициатива</span>','<div id="gm-network-roster">'+D.netGmRosterHtml()+'</div>',!(D.S.gm&&D.S.gm.combat&&D.S.gm.combat.length),'net-gm-roster');
  };
  A.netbattlepick=function(){
    var ctx=netGmRoom(),r=ctx&&ctx.room;
    if(!r){D.toast('Сначала создайте кампанию','i');return;}
    netSubModal(D.mh('Из сетевого отряда','<p class="sub">'+esc(r.name)+'</p>'+((r.players||[]).filter(Boolean).map(function(pl){
      return '<div class="net-campaign-card"><b>'+esc(pl.heroName||'Герой не выбран')+'</b><small>'+esc(pl.name||'Игрок')+'</small>'+netBattleButton(r,pl)+(netHeroBlock(pl)?'<div class="sub">'+esc(netHeroBlock(pl))+'</div>':'')+'</div>';
    }).join('')||'<p class="sub">Нет игроков кампании.</p>'),'<button class="btn bo" data-a="netnoticereturn">Закрыть</button>'));
  };
  /* R82-W13: NPCs are master-owned, room-scoped persistent combat statblocks. */
  function npcList(room){return room&&Array.isArray(room.npcs)?room.npcs.filter(function(x){return x&&x.id&&x.fighter&&typeof x.fighter==='object';}):[];}
  function npcFind(room,id){return room&&npcList(room).find(function(n){return n.id===id;});}
  function npcLive(room,id){if(!room)return null;return D.S.gm.combat.find(function(e){return e.npcRef&&e.npcRef.roomId===room.id&&e.npcRef.npcId===id;});}
  function npcSnapshot(e){var x=JSON.parse(JSON.stringify(e));delete x.npcRef;delete x.netRef;delete x.initGroup;delete x.initGroupName;delete x.combatRoomId;delete x.battleHidden;delete x.battleReveal;delete x.battleNameHidden;delete x.battleAlias;x.card=null;x.fromChar='';x.log=(x.log||[]).slice(0,40);return x;}
  /* b162: the sheet and combat counters share changes, not initialization.
     Existing divergent b161 values are preserved until an actual edit. */
  var npcCounterKeys=['wo','fa','sh','ben'],npcStatKeys=['at','sk','par','tgh','pace','arm','size','sp','ico','pw','edges','atk'];
  function npcSame(a,b){return JSON.stringify(a)===JSON.stringify(b);}
  function npcSheetValues(c){
    var v=D.withHeroRules(c,function(){return D.gmMake(c.name,'','',true,c.id);});
    const f=D.formOf(c);if(f){for(const a of D.AT){const x=D.formAt(c,a.id);if(x!=null)v.at[a.id]=x;}v.atk=D.cp(f.stats?.atk||[]);v.pw=[];v.sk=Object.keys(f.stats?.sk||{}).filter(k=>['strength','agility'].includes(D.skAttr(c,k))).map(k=>({n:D.skName(c,k),v:f.stats.sk[k]})).concat(D.allSkillIds(c).filter(id=>!['strength','agility'].includes(D.skAttr(c,id))&&D.sv(c,id)>0).map(id=>({n:D.skName(c,id),v:D.skTot(c,id)})));}v.stTimers=D.cp(c.stTimers||{});v.card=D.cp(c.res.card||null);
    var out={};npcCounterKeys.concat(npcStatKeys,['states','stTimers','card']).forEach(function(k){out[k]=D.cp(v[k]===undefined?null:v[k]);});
    return out;
  }
  function npcLocalSheet(n){var c=n.heroId&&D.get(n.heroId);return c&&!(c.campaign&&c.campaign.key)?c:null;}
  function woundRoom257(e,r){return r||netRoomGet(e.npcRef?.roomId||e.combatRoomId)||null;}
  function woundFighterClock257(e,r){r=woundRoom257(e,r);if(r)return D.roomWoundClock257(r);var c=D.get(e.summonerHero217||e.fromChar);return c&&D.woundClock257(c);}
  D.gmWoundSet257=function(e,next,r){
    if(!e||e.netRef||D.netIsGuest())return false;
    r=woundRoom257(e,r);var n=r&&e.npcRef&&npcFind(r,e.npcRef.npcId),c=n&&npcLocalSheet(n),w=woundFighterClock257(e,r);
    // A linked combat card writes the existing full sheet directly, before any
    // save/reconcile can turn a newly-created wound into an undated legacy one.
    if(c){D.woundSet257(c,'res',next,w);e.wo=c.res.wo;D.woundCopy257(e,c);}
    else D.woundSet257(e,'wo',next,w);
    return true;
  };
  D.gmWoundAgeHtml257=function(e){if(!e.wo||e.netRef)return '';var r=woundRoom257(e),n=r&&e.npcRef&&npcFind(r,e.npcRef.npcId);if(n&&npcLocalSheet(n))return '';var w=woundFighterClock257(e,r);if(!w)return '';
    var rows=D.statWoundRows257(e,w);return '<details><summary>Возраст ран</summary>'+rows.map((z,i)=>'<p class="sub">Рана '+(i+1)+' · '+(z.age===null?'время неизвестно <button class="btn bo sm" data-a="gWoundBind257" data-id="'+esc(e.id)+'" data-n="'+i+'">Указать возраст</button>':D.duration263(z.age*60))+'</p>').join('')+'</details>';};
  var woundBind257=null;
  A.gWoundBind257=function(id,el){var e=D.S.gm.combat.find(x=>x.id===id),w=e&&woundFighterClock257(e),i=Number(el.dataset.n);if(!e||e.netRef||D.netIsGuest()||!w||D.statWoundRows257(e,w)[i]?.age!==null)return;woundBind257={id,i,wo:e.wo,ref:JSON.stringify(e.woundAgeRef),clock:w.id};D.modal(D.mh('Возраст раны','<p class="sub">Укажите фактический возраст старой раны в игровых минутах.</p>'+D.fld('Минут назад',D.inp('gw-age257','','number')),'<button class="btn bo" data-a="mclose">Отмена</button><button class="btn bg" data-a="gWoundBindConfirm257">Сохранить</button>'));};
  A.gWoundBindConfirm257=function(){var t=woundBind257,e=t&&D.S.gm.combat.find(x=>x.id===t.id),w=e&&woundFighterClock257(e),raw=D.val('gw-age257');if(!e||e.netRef||D.netIsGuest()||!w||w.id!==t.clock||e.wo!==t.wo||JSON.stringify(e.woundAgeRef)!==t.ref||raw===''){D.toast('Возраст или состояние раны изменились','i');return;}var before=D.cp(D.S);if(!D.statWoundBind257(e,w,t.i,Number(raw))){D.toast('Введите допустимый возраст раны','i');return;}if(D.save()===false){D.S=before;D.toast('Возраст не сохранён','err');return;}woundBind257=null;D.mc();D.render(true);};
  function npcSyncSheet(n,e,live){
    var c=npcLocalSheet(n);if(!c)return;
    var v=npcSheetValues(c),prev=n.sheetSync,old=n.fighter;
    if(prev){
      npcCounterKeys.concat(['states','stTimers']).concat(live?['card']:[]).forEach(function(k){
        var fromSheet=!npcSame(v[k],prev[k]),fromCombat=live&&!npcSame(k==='stTimers'?(e[k]||{}):e[k],k==='card'?(n.lastCard||null):(k==='stTimers'?(old[k]||{}):old[k]));
        if(fromSheet){e[k]=D.cp(v[k]);}
        else if(fromCombat){
          if(k==='states'||k==='stTimers')c[k]=D.cp(e[k]|| (k==='states'?[]:{}));
          else if(k==='wo'&&D.woundSet257)D.woundSet257(c,'res',e.wo||0,null);else c.res[k]=D.cp(e[k]|| (k==='card'?null:k==='sh'?false:0));
        }
      });
      // Recalculate after combat state edits; only changed derived values replace manual overrides.
      v=npcSheetValues(c);
      npcStatKeys.forEach(function(k){if(!npcSame(v[k],prev[k]))e[k]=D.cp(v[k]);});
    }
    D.woundCopy257?.(e,c);n.sheetSync=v;if(live)n.lastCard=D.cp(e.card||null);
  }
  D.npcSyncCombat=function(){
    (D.S.rooms||[]).forEach(function(r){npcList(r).forEach(function(n){
      var live=npcLive(r,n.id),e=live||n.fighter;
      if(n.heroId&&npcReady){try{npcSyncSheet(n,e,!!live);}catch(err){console.warn('NPC sync:',err);}}
      if(live)n.fighter=npcSnapshot(e);
      if(n.ownerDid&&!allyOwner(r,n,e)){n.ownerDid='';n.ownerHeroId='';n.ownerToken=D.uid();}
      if(n.ownerNpc235&&!allyLocalOwner235(r,n,e)){delete n.ownerNpc235;n.ownerToken=D.uid();}
    });});
  };
  // app7 installs the last calculation wrappers after its initial D.load().
  var npcReady=false,npcLoad=D.load;
  D.load=function(){
    npcReady=false;var ok=npcLoad.apply(D,arguments);
    setTimeout(function(){npcReady=true;D.npcSyncCombat();reconcileLocalSummons217();syncSummonCards219();if(D.combatBegin)(D.S.chars||[]).forEach(syncHostSheetBattle);},0);
    return ok;
  };
  var netSave=D.save;
  D.save=function(){D.smiteReconcileAll271?.();for(const actor of [...(D.S.chars||[]),...(D.S.gm.combat||[])])discardRecoveredBlind267(actor);campaignHostFinalize();var backup=D.pocketNeedsReconcile&&D.splitStackRecord&&(D.S.chars||[]).some(D.pocketNeedsReconcile)?D.cp(D.S):null;var changed=backup?D.pocketReconcileAll():0;D.npcSyncCombat();if(npcReady)reconcileLocalSummons217();syncSummonCards219();if(D.netRoundReconcile)D.netRoundReconcile();if(npcReady&&D.combatBegin)(D.S.chars||[]).forEach(syncHostSheetBattle);D.npcSyncCombat();var api=netOnlApi();if(api&&api.battleChanged)api.battleChanged();var saved=netSave.apply(D,arguments);if(saved===false&&backup)D.S=backup;else if(changed)D.toast('Карманы распределены; излишки в разделе восстановления','i');return saved;};
  function npcRoomFrom(el){return el&&el.dataset&&netRoomGet(el.dataset.room);}
  /* b197: the room ID identifies a host's local membership. Guest keys remain
     untouched. NPC drafts become existing canonical room.npcs records on lock. */
  function campaignHostNew284(id,role,profile){
    if(window.SW_CLOUD_RUNTIME&&profile)return false;
    var r=netRoomGet(id);if(r&&!D.netIsGuest()&&!r.rulesData)netRulesEnsure(r);var snap=r&&D.campaignData(r.rulesData);
    if(!r||D.netIsGuest()||!snap||role==='npc-pending'&&npcList(r).length>=200){D.toast('Кампания или правила недоступны','err');return false;}
    var c=D.mk();c.hostCampaign={roomId:r.id,role:role};c.campaign={key:'',name:r.name||'Кампания',rev:r.rulesRev||1,data:snap};c.rulesSig=snap.sig;
    if(profile&&!D.generatorApplyHero284?.(c,profile))return false;
    D.S.chars.unshift(c);if(!D.save()){D.S.chars=D.S.chars.filter(function(x){return x!==c;});D.toast('Не удалось сохранить новый лист','err');return false;}
    D.mc();D.ui.tab='build';A.open(c.id);return true;
  }
  A.campaignHostNew=function(id,el){return campaignHostNew284(id,el&&el.dataset.role==='npc'?'npc-pending':'hero');};
  D.campaignGeneratedDraft284=function(id,profile){return campaignHostNew284(id,'npc-pending',profile);};
  function campaignHostFinalize(){
    if(!npcReady||D.netIsGuest())return;
    D.S.chars.forEach(function(c){
      var h=c.hostCampaign;if(!h||h.role!=='npc-pending'||!c.locked||c.quillMode||c.campaign&&c.campaign.key)return;
      var r=netRoomGet(h.roomId);if(!r||npcList(r).length>=200||D.localCampaignRooms(c).length!==1)return;
      if(npcList(r).some(function(n){return n.heroId===c.id;})){h.role='npc';return;}
      try{var e=D.withHeroRules(c,function(){return D.gmMake(c.name,'','',true,c.id);});e.side='hero';e.stTimers=D.cp(c.stTimers||{});r.npcs=npcList(r).concat([{id:D.uid(),fighter:npcSnapshot(e),heroId:c.id,heroMode:'link',sheetSync:npcSheetValues(c)}]);h.role='npc';}catch(err){console.warn('NPC draft registration:',err);}
    });
  }
  D.campaignHostFinalize=campaignHostFinalize;
  A.campaignFolderOpen=function(code){
    var r=netCampaignRow(code);if(!r)return;
    A.campaignGuestOpen(code);
  };

  function npcCards(room){
    return '<div class="net-campaign-actions"><button class="btn bg sm" data-a="netnpccreate" data-room="'+esc(room.id)+'">Создать NPC</button><button class="btn bo sm" data-a="netnpcfromhero" data-room="'+esc(room.id)+'">Из группы</button></div>'+
      (npcList(room).map(function(n){var e=npcLive(room,n.id)||n.fighter,live=!!npcLive(room,n.id);
        return netFold(JSON.stringify(['npc',room.id,n.id]),'<span class="net-player-ident"><b>'+esc(e.name)+'</b><small>'+(e.wild?'Дикая карта':'Статист')+' · '+(e.side==='hero'?'Союзник':e.side==='neutral'?'Нейтральный':'Противник')+'</small></span><span class="net-player-wounds">'+(live?'В бою':'Раны: '+(e.wo||0)+'/'+(e.wild?3:1))+'</span>',
          '<div class="net-hero-statgrid">'+[['Шаг',e.pace],['Защита',e.par],['Стойкость',D.gmTough269(e)],['Фишки',e.ben||0]].map(function(x){return '<span>'+x[0]+'<b>'+esc(String(x[1]))+'</b></span>';}).join('')+'</div>'+
          '<div class="net-campaign-actions"><button class="btn bg sm" data-a="netnpcadd" data-room="'+esc(room.id)+'" data-id="'+esc(n.id)+'"'+(live?' disabled':'')+'>'+(live?'В бою':'Добавить в порядок хода')+'</button>'+
          '<button class="btn bo sm" data-a="netnpcedit" data-room="'+esc(room.id)+'" data-id="'+esc(n.id)+'"'+(live?' disabled':'')+'>Имя и сторона</button>'+
          '<button class="btn bd sm" data-a="netnpcdelete" data-room="'+esc(room.id)+'" data-id="'+esc(n.id)+'"'+(live?' disabled':'')+'>Удалить NPC</button>'+
          (n.heroId&&D.get(n.heroId)?'<button class="btn bo sm" data-a="netnpcsheet" data-id="'+esc(n.heroId)+'">Лист '+(n.heroMode==='link'?'оригинала':'копии')+'</button><button class="btn bo sm" data-a="netnpcsourceupdate" data-room="'+esc(room.id)+'" data-id="'+esc(n.id)+'"'+(live?' disabled':'')+'>Обновить из листа</button>':'')+'</div>'+
          (n.heroId?'<p class="sub">'+(n.heroMode==='link'?'Источник: оригинал.':'Источник: независимая копия.')+' Изменения листа и боевых счётчиков синхронизируются. '+(!D.get(n.heroId)?'Лист источника удалён.':'')+'</p>':'')+
          (!live&&!n.heroId?(e.protectionEffects266||[]).filter(fx=>fx.powerId==='growthShrink'&&fx.remain>0).map(fx=>'<p class="sub">'+esc(D.sgn(fx.sizeSteps269)+' размер · '+fx.remain+' рнд')+' <button class="btn bo xs" data-a="growthNpcAdjust269" data-mode="extend" data-room="'+esc(room.id)+'" data-npc="'+esc(n.id)+'" data-id="'+esc(fx.id)+'">Продлить (2 ОС заклинателя)</button> <button class="btn bo xs" data-a="growthNpcAdjust269" data-mode="stop" data-room="'+esc(room.id)+'" data-npc="'+esc(n.id)+'" data-id="'+esc(fx.id)+'">Снять</button></p>').join(''):'')+
          allyOwnerHtml(room,n,e)+(live?'<p class="sub">Изменения боевой карточки сохраняются в NPC.</p>':'<p class="sub">Для редактирования статблока добавьте NPC в бой.</p>'),false,'net-player-fold');
      }).join('')||'<p class="sub">В кампании пока нет NPC.</p>');
  }
  A.growthNpcAdjust269=function(id,el){
    if(D.netIsGuest())return;var room=el.dataset.room,npc=el.dataset.npc,mode=el.dataset.mode;
    function work(){var r=netRoomGet(room),n=r&&npcFind(r,npc);if(!n||n.heroId||npcLive(r,npc))return;var fx=D.find(n.fighter.protectionEffects266||[],id);if(!fx||fx.powerId!=='growthShrink')return;
      if(D.inventoryCommit(function(){if(mode==='extend')return D.growthExtend269(fx);if(mode!=='stop')return false;n.fighter.protectionEffects266=n.fighter.protectionEffects266.filter(x=>x.id!==id);return true;})){D.render(true);D.netRefresh();}}
    if(mode==='extend')D.confirmBox('Поддержание чужой силы','Заклинатель подтвердил оплату 2 ОС?',work);else if(mode==='stop')work();
  };
  /* b164: ownership is scoped to the campaign and the exact bound hero. */
  function allyEligible(n,e){return !!(n&&!n.heroId&&e&&e.side==='hero'&&(!e.wild||n.summon));}
  function allyOwner(r,n,e){return allyEligible(n,e)&&n.ownerDid&&(r.players||[]).find(function(p){return p&&p.did===n.ownerDid&&p.heroId===n.ownerHeroId;})||null;}
  // Ordinary allies of a full local NPC use the same persistent campaign record,
  // but are never represented as a network DID or exposed as a guest's owned ally.
  function localOwnerRecords235(r){return npcList(r).filter(function(n){var c=npcLocalSheet(n);return c&&!n.summon&&(!c.hostCampaign||c.hostCampaign.roomId===r.id);});}
  function allyLocalOwner235(r,n,e){
    if(!allyEligible(n,e)||n.summon||n.ownerDid||!n.ownerNpc235)return null;
    return localOwnerRecords235(r).find(function(o){return o.id===n.ownerNpc235.id&&o.heroId===n.ownerNpc235.hero;})||null;
  }
  function localAllyLeader235(e){
    var r=e?.npcRef&&netRoomGet(e.npcRef.roomId),n=r&&npcFind(r,e.npcRef.npcId),owner=n&&allyLocalOwner235(r,n,e);
    return owner?npcLive(r,owner.id)||null:null;
  }
  function allyPlayerOptions(r,n){
    var local=n&&allyLocalOwner235(r,n,npcLive(r,n.id)||n.fighter);
    return '<option value="">Мастер</option>'+(r.players||[]).filter(function(p){return p&&p.heroId&&p.heroName;}).map(function(p){return '<option value="'+esc(p.did)+'"'+(n&&n.ownerDid===p.did&&n.ownerHeroId===p.heroId?' selected':'')+'>'+esc(p.heroName)+' · '+esc(p.name)+'</option>';}).join('')+
      localOwnerRecords235(r).map(function(o){return '<option value="npc:'+esc(o.id)+'"'+(local===o?' selected':'')+'>'+esc(npcLocalSheet(o).name)+' · NPC</option>';}).join('');
  }
  function allyChoice235(r,value){
    if(!value)return {player:null,local:null};
    var player=(r.players||[]).find(function(p){return p&&p.did===value&&p.heroId;});
    if(player)return {player:player,local:null};
    var local=localOwnerRecords235(r).find(function(o){return 'npc:'+o.id===value;});
    return local?{player:null,local:local}:null;
  }
  function allyLimit(r,n,pl,local){return !!((pl||local)&&npcList(r).filter(function(x){var e=npcLive(r,x.id)||x.fighter;return x!==n&&!x.summon&&(pl?allyOwner(r,x,e)===pl:allyLocalOwner235(r,x,e)===local);}).length>=5);}
  function allySet(n,pl,local){n.ownerDid=pl?pl.did:'';n.ownerHeroId=pl?pl.heroId:'';if(local)n.ownerNpc235={id:local.id,hero:local.heroId};else delete n.ownerNpc235;n.ownerToken=D.uid();}
  function allyAssignmentReady235(r){return !r.battleRound||r.battleRound.phase==='cards'&&(!r.initiative||!roundRows(r).some(function(e){return D.initHand(r.initiative,D.gmGroupKey(e));}));}
  function allyOwnerHtml(r,n,e){
    if(!allyEligible(n,e))return '';
    var pl=allyOwner(r,n,e);if(n.summon)return '<small>Призыв: '+esc(n.summon.localHero?(D.get(n.summon.localHero)||{}).name||'NPC':pl?pl.heroName||pl.name:'—')+'</small>';
    var local=allyLocalOwner235(r,n,e);return '<div class="net-campaign-actions"><small>Управление: '+esc(pl?(pl.heroName||pl.name):local?(npcLocalSheet(local).name+' · NPC'):'Мастер')+'</small><button class="btn bo sm" data-a="netallyassign" data-room="'+esc(r.id)+'" data-id="'+esc(n.id)+'">Назначить управление</button></div>';
  }
  D.netAllyAssignButton=function(e){
    if(e.netRef||e.fromChar||e.summonRef||e.side!=='hero'||e.wild)return '';
    var ctx=netGmRoom(),r=netRoomGet(battleRoomOf(e))||(ctx&&ctx.room);
    if(!r)return '';
    var n=e.npcRef&&npcFind(r,e.npcRef.npcId);
    if(e.npcRef&&!allyEligible(n,e))return '';
    return n?'<button class="btn bo sm" data-a="netallyassign" data-room="'+esc(r.id)+'" data-id="'+esc(n.id)+'">'+(allyOwner(r,n,e)||allyLocalOwner235(r,n,e)?'Сменить владельца':'Назначить управление')+'</button>':'<button class="btn bo sm" data-a="netallyassignlive" data-room="'+esc(r.id)+'" data-id="'+esc(e.id)+'">Назначить управление</button>';
  };
  A.netallyassignlive=function(id,el){
    var r=npcRoomFrom(el),e=D.find(D.S.gm.combat,id);if(!r||!e||e.netRef||e.npcRef||e.fromChar||e.wild||e.side!=='hero'||(battleRoomOf(e)&&battleRoomOf(e)!==r.id))return;
    allyAssign={room:r.id,live:id};
    netSubModal(D.mh('Управление · '+e.name,'<div class="fld"><label>Игрок или полный NPC (статист будет сохранён в кампании)</label><select id="ally-owner">'+allyPlayerOptions(r,null)+'</select></div>','<button class="btn bo" data-a="netnoticereturn">Отмена</button><button class="btn bg" data-a="netallyassignok">Сохранить</button>'));
  };
  var allyAssign=null;
  A.netallyassign=function(id,el){
    var r=npcRoomFrom(el),n=npcFind(r,id),e=n&&(npcLive(r,id)||n.fighter);if(!allyEligible(n,e)||n.summon)return;
    allyAssign={room:r.id,id:id};
    var oldParent=netParent,root=netRootBody();
    netSubModal(D.mh('Управление · '+e.name,'<div class="fld"><label>Кто управляет статистом</label><select id="ally-owner">'+allyPlayerOptions(r,n)+'</select></div>','<button class="btn bo" data-a="netnoticereturn">Отмена</button><button class="btn bg" data-a="netallyassignok">Сохранить</button>'));

  };
  A.netallyassignok=function(){
    var r=allyAssign&&netRoomGet(allyAssign.room),n=npcFind(r,allyAssign&&allyAssign.id),e=n&&(npcLive(r,n.id)||n.fighter);var fresh=allyAssign&&allyAssign.live&&D.find(D.S.gm.combat,allyAssign.live);if(fresh&&r&&!fresh.netRef&&!fresh.npcRef&&!fresh.fromChar&&!fresh.wild&&fresh.side==='hero'&&(!battleRoomOf(fresh)||battleRoomOf(fresh)===r.id)){e=fresh;n={id:D.uid(),fighter:npcSnapshot(e)};}
    if(!r||!allyEligible(n,e)||n.summon||D.netIsGuest())return;
    if(!allyAssignmentReady235(r)){D.toast('Назначайте союзника до раздачи карт или после окончания боя','i');return;}
    var choice=allyChoice235(r,D.val('ally-owner'));if(!choice)return;
    if(allyLimit(r,n,choice.player,choice.local)){D.toast('У персонажа уже пять союзников','err');return;}
    if(fresh&&(!choice.player&&!choice.local||npcList(r).length>=200)){D.toast('Выберите доступного персонажа','i');return;}
    if(!D.inventoryCommit(function(){
      if(fresh){r.npcs=npcList(r).concat([n]);e.npcRef={roomId:r.id,npcId:n.id};delete e.combatRoomId;delete e.initGroup;delete e.initGroupName;}
      allySet(n,choice.player,choice.local);
      if(npcLive(r,n.id)){e.card=null;alignAllyTurn(e);}
      return true;
    })){D.toast('Назначение не сохранено','err');return;}
    allyAssign=null;A.netnoticereturn();D.render(true);D.netRefresh();D.toast('Управление сохранено','ok');
  };
  function battleRoomOf(e){return e.netRef&&e.netRef.roomId||e.npcRef&&e.npcRef.roomId||e.combatRoomId||'';}
  D.netBattleRoomId=function(){var api=netOnlApi();return api&&api.state.active&&api.state.role==='host'&&D.net.state.room||'';};
  function summonOwner219(e){
    if(!e||!e.summonRef)return null;
    var room=battleRoomOf(e),r=netRoomGet(room),n=r&&e.npcRef&&npcFind(r,e.npcRef.npcId);
    return n&&n.summon&&n.ownerDid?D.S.gm.combat.find(function(z){return z.netRef&&z.netRef.roomId===room&&z.netRef.did===n.ownerDid&&z.netRef.heroId===n.ownerHeroId;})||null:
      D.S.gm.combat.find(function(z){return z!==e&&!z.summonRef&&battleRoomOf(z)===room&&(n&&n.summon&&n.summon.ownerNpc?z.npcRef&&z.npcRef.npcId===n.summon.ownerNpc:e.summonerHero217&&z.fromChar===e.summonerHero217);})||null;
  }
  D.summonOwner219=summonOwner219;
  D.netAllyTurnKey=function(e){
    if(!e)return '';
    var caster=summonOwner219(e)||localAllyLeader235(e);if(caster)return D.gmGroupKey(caster);
    var ref=e.netRef,r=netRoomGet(battleRoomOf(e)),p=ref&&r&&(r.players||[]).find(function(pl){return pl.did===ref.did&&pl.heroId===ref.heroId;});
    if(!ref&&e.npcRef&&r){var n=npcFind(r,e.npcRef.npcId);p=allyOwner(r,n,e);}
    return p?'owner:'+JSON.stringify([r.id,p.did,p.heroId]):'';
  };
  function alignAllyTurn(e){
    if(!e||!D.netAllyTurnKey(e))return;
    var list=D.S.gm.combat,other=list.find(function(x){return x!==e&&D.gmSameTurn(x,e)&&x.netRef;})||list.find(function(x){return x!==e&&D.gmSameTurn(x,e);});
    if(other)D.gmSetCard(e,other.card||null);
    var active=list[D.S.gm.turn||0];D.gmCluster(list);D.S.gm.turn=Math.max(0,list.indexOf(active));
  }
  /* b167: requests carry rolled damage/AP only; damage calculations stay on the master. */
  /* b175: the caster's persisted summon list owns duration; the master owns combat counters. */
  D.netSummonReconcile=function(r,p,stats){
    if(!r||!p||Number(p.build)<175||!stats||!Array.isArray(stats.summons))return false;
    var owner=netBattleEntry(r,p),issues=[],newMode=Number(p.build)>=217,maintenanceChanged271=false;
    if(Number(p.build)>=270){
      for(const row of maintenanceRows270(r).filter(x=>(x.did===p.did&&x.heroId===p.heroId&&['form','summon','manual','light272'].includes(x.maintenance270.recordKind)||x.maintenance270.recordKind==='smite'&&x.maintenance270.target.kind==='pc'&&x.maintenance270.target.did===p.did&&x.maintenance270.target.hero===p.heroId)&&x.maintenance270.phase==='active')){
        const m=row.maintenance270;if(m.recordKind==='smite'&&stats.smiteEnded271?.includes(row.id)){maintenanceChanged271=maintenanceEnd270(r,row,'weaponUnavailable271')||maintenanceChanged271;continue;}const seen=m.recordKind==='form'?stats.formId270===row.id:m.recordKind==='summon'?stats.summons.some(x=>x.id===row.id):stats.maintenanceSelfRecords270?.includes(row.id);
        if(seen)m.seenRecord270=true;else if(m.seenRecord270&&(m.recordKind==='form'?stats.formId270!==undefined:m.recordKind==='summon'||Array.isArray(stats.maintenanceSelfRecords270)))maintenanceChanged271=maintenanceEnd270(r,row,'dismissed')||maintenanceChanged271;
      }
      stats=D.cp(stats);stats.summons=stats.summons.filter(x=>!damageRows(r).some(row=>row.id===x.id&&row.did===p.did&&row.heroId===p.heroId&&row.maintenance270?.recordKind==='summon'&&row.maintenance270.phase==='ended')&&(!stats.maintenancePending270?.includes(x.id)||maintenanceRows270(r).some(row=>row.id===x.id&&row.did===p.did&&row.heroId===p.heroId))).map(x=>{
        const row=maintenanceRows270(r).find(row=>row.id===x.id&&row.did===p.did&&row.heroId===p.heroId&&row.maintenance270.recordKind==='summon');return row?{...x,remain:row.maintenance270.remain}:x;
      });
    }
    var list=npcList(r),rows=D.S.gm.combat,changed=maintenanceChanged271,ids=new Set(stats.summons.map(function(x){return x.id;}));
    list.filter(function(n){return n.summon&&n.ownerDid===p.did&&(n.ownerHeroId!==p.heroId||!ids.has(n.summon.id));}).forEach(function(n){
      var live=npcLive(r,n.id),idx=rows.indexOf(live);if(idx>=0){if(n.summon.corpse&&!n.summon.corpseSceneEnded)rows[idx]=D.cp(n.summon.corpse);else rows.splice(idx,1);}list=list.filter(function(x){return x!==n;});changed=true;
    });
    stats.summons.forEach(function(x){
      var old=list.find(function(n){return n.summon&&n.summon.id===x.id&&n.ownerDid===p.did&&n.ownerHeroId===p.heroId;});
      if(old){if(old.summon.remain!==x.remain){old.summon.remain=x.remain;changed=true;}if(newMode&&!owner){var gone=npcLive(r,old.id);if(gone){old.fighter=npcSnapshot(gone);var gi=rows.indexOf(gone);if(old.summon.corpse&&!old.summon.corpseSceneEnded){rows[gi]=D.cp(old.summon.corpse);old.summon.corpseSceneEnded=true;}else rows.splice(gi,1);changed=true;}}if(newMode&&owner&&!npcLive(r,old.id)&&!old.fighter.dead&&rows.length<120){var live=npcSnapshot(old.fighter);live.id=old.fighter.id;live.npcRef={roomId:r.id,npcId:old.id};live.card=D.cp(owner.card||null);rows.push(live);summonWait217(r,live);changed=true;}return;}
      if(!owner&&(!newMode||x.powerId==='zombie')){issues.push({id:x.id,reason:"owner"});return;}
      if(list.filter(function(n){return n.summon&&n.ownerDid===p.did&&n.ownerHeroId===p.heroId;}).length>=5||list.length>=200||rows.length>=120){issues.push({id:x.id,reason:"capacity"});return;}
      var pw=D.pwr(x.powerId),m=D.mon(x.mid);if(!pw||pw.cat!=='summon'||!m||Number(p.build)>=184&&D.summonOpts&&!D.summonOpts(pw,x.powerId,Number.isInteger(stats.rank)?stats.rank:0).some(function(o){return o.id===x.mid;})){issues.push({id:x.id,reason:'invalid'});return;}
      var corpse=null;if(x.powerId==='zombie'){if(['zombieM','skeleton'].indexOf(x.mid)<0||!x.corpseId){issues.push({id:x.id,reason:'corpse'});return;}corpse=rows.find(function(e){return e.id===x.corpseId&&battleRoomOf(e)===r.id&&e.dead&&!e.netRef&&!e.battleHidden&&!e.summonRef;});if(!corpse){issues.push({id:x.id,reason:"corpse"});return;}}
      var e=D.gmMake(m.n,'',x.mid,!!m.wild),n={id:D.uid(),fighter:null,ownerDid:p.did,ownerHeroId:p.heroId,ownerToken:D.uid(),summon:{id:x.id,remain:x.remain,corpse:corpse?D.cp(corpse):null}};
      e.side='hero';e.card=D.cp(owner&&owner.card||null);e.summonRef=x.id;e.summonAce=!!x.ace;e.npcRef={roomId:r.id,npcId:n.id};e.wo=Math.min(e.wild?3:1,x.wounds||0);if(x.ace){e.tr=e.tr||[];if(e.tr.indexOf('hardy')<0)e.tr.push('hardy');}
      if(corpse){e.id=corpse.id;rows[rows.indexOf(corpse)]=e;}else if(owner)rows.push(e);
      n.fighter=npcSnapshot(e);list.push(n);r.npcs=list;changed=true;
      if(newMode&&owner)summonWait217(r,e);
      if(!newMode&&r.battleRound&&r.battleRound.phase==='active'){r.battleRound.memberDone=(r.battleRound.memberDone||[]).filter(function(k){return k!==e.id;});r.battleRound.rev++;}
    });
    if(JSON.stringify(p.summonIssues||[])!==JSON.stringify(issues)){p.summonIssues=issues;changed=true;}
    if(changed){r.npcs=list;if(r.battleRound&&r.battleRound.phase==='active')r.battleRound.rev++;}
    return changed;
  };
  function summonWait217(r,e){
    var q=r&&r.battleRound;if(!q||q.phase==='cards')return;
    var k=D.gmGroupKey(e),owner=summonOwner219(e);
    // An existing owner with a playable card grants a new summon one turn,
    // never resets any previously completed member. A late-joining owner
    // without a turn, or an already ended round, waits for the next deal.
    if(q.phase==='active'&&owner&&roundAlive(owner)&&roundCardValid(owner.card)&&owner.waitRound!==q.number){
      if((q.done||[]).includes(k)){
        q.memberDone=Array.from(new Set((q.memberDone||[]).concat(roundRows(r).filter(function(x){return x!==e&&D.gmGroupKey(x)===k;}).map(function(x){return x.id;}))));
        q.done=q.done.filter(function(x){return x!==k;});
      }
      delete e.waitRound;q.rev++;return;
    }
    e.waitRound=q.number;q.memberDone=q.memberDone||[];
    if(!q.memberDone.includes(e.id))q.memberDone.push(e.id);q.rev++;
  }
  function summonsOf217(c){return (c.summoned||[]).filter(function(x){return !x.isTransform&&x.id&&(x.durationType==='особая'||x.remain>0)&&(!x.isDoppelganger&&x.mid&&D.mon(x.mid));});}
  function summonFighter217(c,x){
    var e=D.gmMake(x.name,'',x.mid,!!x.stats?.wild);
    e.fromChar='';e.side='hero';e.summonRef=x.id;e.summonAce=!!x.ace;e.summonerHero217=c.id;e.wo=Math.min(e.wild?3:1,x.wounds||0);D.woundCopy257?.(e,x);if(x.ace&&!e.tr.includes('hardy'))e.tr.push('hardy');return e;
  }
  // Derived roster/initiative entries point back to the same summon ID. Only
  // master-local sheets are read here; guest sheets are handled by the wire path.
  function reconcileLocalSummons217(){
    var rows=D.S.gm.combat,rooms=D.S.rooms||[];
    rooms.forEach(function(r){
      var list=npcList(r),sources=list.filter(function(n){return n.heroId&&npcLocalSheet(n);});
      list=list.filter(function(n){
        if(!n.summon||!n.summon.localHero)return true;
        var src=sources.find(function(x){return x.heroId===n.summon.localHero;}),c=src&&npcLocalSheet(src),x=c&&summonsOf217(c).find(function(x){return x.id===n.summon.id;});
        if(x||!c&&sources.some(function(z){return z.heroId===n.summon.localHero;}))return true;var live=npcLive(r,n.id),idx=rows.indexOf(live);if(idx>=0)rows.splice(idx,1);if(r.battleRound)r.battleRound.rev++;return false;
      });
      sources.forEach(function(src){
        var c=npcLocalSheet(src),owner=npcLive(r,src.id);
        summonsOf217(c).forEach(function(x){
          var n=list.find(function(z){return z.summon&&z.summon.localHero===c.id&&z.summon.id===x.id;});
          if(!n){if(list.length>=200)return;var e=summonFighter217(c,x);n={id:D.uid(),fighter:npcSnapshot(e),summon:{id:x.id,localHero:c.id,ownerNpc:src.id,remain:x.remain,lastWounds:x.wounds||0}};list.push(n);r.npcs=list;}
          n.summon.remain=x.remain;
          var live=npcLive(r,n.id),target=live||n.fighter;
          if((x.wounds||0)!==n.summon.lastWounds){target.wo=x.wounds||0;D.woundCopy257?.(target,x);}else if(target.wo!==n.summon.lastWounds){x.wounds=target.wo||0;D.woundCopy257?.(x,target);}else if(target.woundAgeRef)D.woundCopy257?.(x,target);
          n.summon.lastWounds=x.wounds||0;
          if(!owner&&live){n.fighter=npcSnapshot(live);rows.splice(rows.indexOf(live),1);}
          if(owner&&!live&&!n.fighter.dead&&rows.length<120){live=npcSnapshot(n.fighter);live.npcRef={roomId:r.id,npcId:n.id};live.card=D.cp(owner.card||null);rows.push(live);summonWait217(r,live);}
        });
      });
      r.npcs=list;
    });
    // Ordinary GM local battle, no campaign NPC. Do not copy transformations.
    rows.slice().filter(function(e){return e.summonerHero217&&!e.npcRef;}).forEach(function(e){var c=D.get(e.summonerHero217),owner=rows.find(function(a){return a.fromChar===e.summonerHero217&&!a.npcRef&&battleRoomOf(a)===battleRoomOf(e);}),x=c&&summonsOf217(c).find(function(x){return x.id===e.summonRef;});if(!owner||!x){rows.splice(rows.indexOf(e),1);return;}if((x.wounds||0)!==(e.summonLastWounds217||0)){e.wo=x.wounds||0;D.woundCopy257?.(e,x);}else{x.wounds=e.wo||0;if(e.woundAgeRef)D.woundCopy257?.(x,e);}e.summonLastWounds217=x.wounds||0;});
    rows.slice().filter(function(e){return e.fromChar&&!e.netRef&&!e.npcRef;}).forEach(function(owner){var c=D.get(owner.fromChar);if(!c||c.campaign&&c.campaign.key)return;summonsOf217(c).forEach(function(x){if(rows.some(function(e){return e.summonerHero217===c.id&&e.summonRef===x.id&&battleRoomOf(e)===battleRoomOf(owner);})||rows.length>=120)return;var e=summonFighter217(c,x);e.combatRoomId=battleRoomOf(owner);e.card=D.cp(owner.card||null);e.summonLastWounds217=x.wounds||0;rows.push(e);summonWait217(roundRoomFor(owner),e);});});
  }
  D.reconcileLocalSummons217=reconcileLocalSummons217;
  function syncSummonCards219(){D.S.gm.combat.forEach(function(e){var owner=linkedLeader266(e);if(owner)e.card=D.cp(owner.card||null);});}

  D.summonsMasterClock217=function(c){return !!(c&&D.S.gm.combat.some(function(e){if(e.netRef||e.summonRef||e.dead)return false;var r=roundRoomFor(e),n=r&&e.npcRef&&npcFind(r,e.npcRef.npcId);return r&&r.battleRound&&r.battleRound.phase==='active'&&(e.fromChar===c.id||n&&n.heroId===c.id);}));};
  D.summonStatus217=function(c,x){if(x.isTransform)return '';var e=D.S.gm.combat.find(function(e){return e.summonerHero217===c.id&&e.summonRef===x.id;});return e?(e.dead?'Выбыл':e.waitRound!=null?'В порядке хода · ждёт следующего раунда':'В порядке хода · карта призывателя'):'Вне боя · призыв '+c.name;};
  function automation(r){var a=r&&r.battleAutomation||{};return {damage:a.damage!==false,hits:a.hits!==false,effects:a.effects!==false};}
  D.netAutomation=automation;
  function damageMode(r){return ['manual','approval','auto'].indexOf(r.battleDamageMode)>=0?r.battleDamageMode:'approval';}
  function damageRows(r){return Array.isArray(r.battleDamageRequests)?r.battleDamageRequests:[];}
  function damageNumbers(d,ap){return Number.isInteger(d)&&d>=0&&d<=10000&&Number.isInteger(ap)&&ap>=0&&ap<=1000;}
  function damageTarget(r,id){return (D.S.gm.combat||[]).find(function(e){if(e.id!==id||battleRoomOf(e)!==r.id||e.battleHidden||e.dead)return false;if(!e.netRef)return true;var p=battleOwner(r,e);return p&&Number(p.build)>=173&&p.heroRights&&p.heroRights.wo&&p.heroRights.sh;});}
  // Peaceful casts use the existing powerBatch, revision and damage receipt path.
  // Round/revision zero are a distinct scope, never a substitute for an active turn.
  var peacefulPowers249=new Set(['healing','greaterHealing','succor','armor','warriorGift','boostLower','deflection','darksight','speed','quickness','farsight','envProtection','invisibility','wallWalker','speakLanguage','intangibility','fly','disguise','smite','burrow','growthShrink','damageField','light','bolt','blast','burst','wave','slow','banish','drainPP','puppet','stun','blind','entangle','dispel','havoc','confusion','slumber','fear','mindReading']);
  function peaceSelf253(pw,choice){return !!pw&&(pw.cat==='support'&&!String(choice||'').startsWith('lower:')||areaPowerTargets236.has(pw.id)||['invisibility','disguise','intangibility','darksight','wallWalker','speakLanguage','burrow','fly','damageField'].includes(pw.id));}
  function peaceKind253(pw,choice){return pw.id==='burst'||powerDefense237(pw.id,4,choice)||pw.id==='boostLower'&&String(choice||'').startsWith('lower:')?'manual':powerKind(pw);}
  D.peaceCanTarget253=function(c,pw){return !!(powerContext249(c)?.peace&&peacePowerAllowed249(pw,''));};
  D.peaceContext253=function(c){var p=powerContext249(c);return !!(p?.peace&&p.b.fresh&&p.e.active&&(p.local||Number(p.room.masterBuild)>=253));};
  D.peaceGate253=function(c){if(!D.peaceContext253(c)||c.combat?.active||D.isShaken(c)||c.res.wo>3||c.res.fa>2||(c.states||[]).includes('dying')){D.toast('Нужно подтверждённое мирное состояние и персонаж без шока / при смерти; расхода нет','i');return false;}return true;};
  function peacePowerAllowed249(pw,choice){return !!(pw&&peacefulPowers249.has(pw.id));}
  function peaceSender249(r,did,heroId){
    var p=(r.players||[]).find(x=>x.did===did&&x.heroId===heroId&&!x.kicked&&Number(x.build)>=249);
    return p&&D.netHeroStats(p.heroStats)?.locked?p:null;
  }
  function peaceRecipients249(r,did){
    var rows=[],masterView=did==='master'&&!(r.players||[]).some(p=>p.did===did);
    (r.players||[]).forEach(function(p){
      if(!peaceSender249(r,p.did,p.heroId)||p.did!==did&&(!p.heroRights?.wo||!p.heroRights?.sh))return;
      var id='peace-p:'+p.did+':'+p.heroId;if(id.length>80)return;
      rows.push({id:id,name:String(p.heroName||p.name).slice(0,80),netRef:{roomId:r.id,did:p.did,heroId:p.heroId},wild:true});
    });
    npcList(r).forEach(function(n){
      var c=npcLocalSheet(n),live=npcLive(r,n.id),e=live||n.fighter;
      // Do not publish private master NPCs simply because they exist in a campaign.
      // Guests see only already published friendly fighters or their assigned ally.
      if(e.dead||!masterView&&D.geoNpcHidden286?.(r,n)||!masterView&&!(live&&r.battleVisible&&!live.battleHidden&&!live.battleNameHidden||n.ownerDid===did&&allyOwner(r,n,e)))return;
      var id='peace-n:'+n.id;if(id.length>80)return;
      rows.push(Object.assign({},e,{id:id,name:String(c?.name||e.name).slice(0,80),npcRef:{roomId:r.id,npcId:n.id},_peaceLive:live||(!c?n.fighter:null)}));
    });
    return rows.slice(0,120);
  }
  function peaceEpoch249(r){return r.battleEpoch||r.battleEndedEpoch||null;}
  function closePeaceRequests249(r){damageRows(r).forEach(x=>{if(x.peace249&&x.status==='pending'&&!x.delivery&&(r.battleRound||x.epoch!==peaceEpoch249(r))){x.status='rejected';x.finished=Date.now();}});}
  function peaceTarget249(r,did,id){return peaceRecipients249(r,did).find(e=>e.id===id);}
  function peaceRows249(r,did){
    return peaceRecipients249(r,did).map(function(e){
      var p=e.netRef&&battleOwner(r,e),c=!p&&localPowerRecipient(r,e),st=p?D.netHeroStats(p.heroStats):c?{wounds:c.res.wo,fatigue:c.res.fa,shaken:c.res.sh}:null;
      var visibleStats=did==='master'&&!(r.players||[]).some(x=>x.did===did)||p?.did===did||e._peaceLive&&battleOwner(r,e._peaceLive)?.did===did;
      return {id:e.id,name:e.name,targetable:true,dead:false,damageField272:D.damageFieldFor272(r,e)>0,...healFields257(r,e,visibleStats||!p||r.battleVisible&&!!netBattleEntry(r,p)&&!netBattleEntry(r,p).battleHidden),powerHeal:true,powerSuccor:!p||p.did===did||!!p.heroRights?.fa,
        targetParry:visibleStats?(p?D.netHeroStats(p.heroStats)?.parry:c?D.withHeroRules(c,()=>D.dv(c).parry):battleParry(e)):undefined,
        targetSize:visibleStats?battleSize(e):undefined,targetSizeHidden:!visibleStats,
        state:p&&!(did==='master'&&!(r.players||[]).some(x=>x.did===did))&&p.did!==did&&!(r.battleVisible&&netBattleEntry(r,p)&&!netBattleEntry(r,p).battleHidden)?undefined:{wo:st?st.wounds:e.wo||0,fa:p&&!p.heroRights?.fa?0:st?st.fatigue:e.fa||0,sh:st?!!st.shaken:!!e.sh}};
    });
  }
  function powerTarget249(r,did,id,peace){if(peace)return peaceTarget249(r,did,id);const target=damageTarget(r,id);if(target)return target;const own=roundRows(r).find(e=>e.id===id&&!e.battleHidden&&!e.dead&&e.netRef?.did===did),p=own&&battleOwner(r,own);return Number(p?.build)>=270?own:null;}
  function powerKind(p){return !p?'':(['bolt','blast','burst'].indexOf(p.id)>=0?'attack':['healing','greaterHealing','succor'].indexOf(p.id)>=0?'heal':D.netTimedPower&&D.netTimedPower(p.id)?'effect':'manual');}
  function localPowerRecipient(r,e){
    var n=e.npcRef&&npcFind(r,e.npcRef.npcId);
    return n&&npcLocalSheet(n)||e.fromChar&&D.get(e.fromChar)||null;
  }
  const gmApplyBefore272=D.gmApplyDamage;
  D.gmApplyDamage=function(e,damage,ap){
    const r=e&&woundRoom257(e),c=r&&localPowerRecipient(r,e),fm=c&&D.formOf(c);
    if(!fm)return gmApplyBefore272(e,damage,ap);
    return D.withHeroRules(c,()=>{
      const v=D.dv(c),res=D.calcDamage(damage,v.tough,ap,v.arm,D.isShaken(c));
      D.applyDamage(c,res,true,D.woundStamp257(D.roomWoundClock257(r)));
      if(res.wounds>0)D.maintenanceConcentrationHost270(r,e,'wound',damage,D.uid());
      res.formHandled272=true;return res;
    });
  };
  function powerDeliveryKind(r,e,pw,kind,choice){
    var owner=e.netRef&&battleOwner(r,e);
    if(kind!=='attack'&&!automation(r).effects)return 'manual';
    if(kind==='heal'&&owner&&D.isHealingPower&&D.isHealingPower(pw.id)&&Number(owner.build)<212)return 'manual';
    if(kind==='effect'){
      if(pw.id==='boostLower'&&choice.startsWith('lower:'))return 'manual';
      if(pw.id==='smite'&&(owner?Number(owner.build)<271:!localPowerRecipient(r,e)))return 'manual';
      if(owner?Number(owner.build)<183||pw.id==='darksight'&&Number(owner.build)<214||pw.id==='farsight'&&Number(owner.build)<242||pw.id==='growthShrink'&&Number(owner.build)<269:!localPowerRecipient(r,e)&&((!r.battleRound&&pw.id!=='growthShrink')||!statblockTimedPowers266.has(pw.id)))
        return 'manual';
    }
    return kind;
  }
  function powerLabel(row){var label=row.powerId?(D.pwr(row.powerId)||{}).n||row.powerId:'',growth=row.powerId==='growthShrink'&&D.growthChoice269?.(row.note);return growth?growth.label:row.powerId==='smite'&&row.powerKind==='manual'?label+' · оружие/боезапас за столом':label;}
  var healReasons251={physiology:'Физиология цели исключает обычное исцеление',noWounds:'У цели нет ран',unknownAge:'Возраст раны неизвестен: укажите его в разделе лечения / отдыха или на карточке бойца',oldWounds:'Золотой час истёк',clockStale:'Нет актуального игрового времени цели',technical:'Не удалось применить эффект к листу'};
  D.healReasonText251=function(code){return Object.hasOwn(healReasons251,code)?healReasons251[code]:'';};
  function healReason257(r,e,pid){if(!D.isHealingPower(pid)||!automation(r).effects)return '';var c=localPowerRecipient(r,e);
    if(c)return D.withHeroRules(c,()=>D.magicHealReason251(c,pid,D.roomWoundClock257(r)));
    if(e.netRef){var p=battleOwner(r,e),s=p&&D.netHeroStats(p.heroStats);return s?.[pid==='healing'?'heal257':'greaterHeal257']||(!s?.wounds&&s?'noWounds':'');}
    var mon=e.mid&&D.mon&&D.mon(e.mid);if(mon&&mon.t==='construct')return 'physiology';return D.statWoundReason257(e._peaceLive||e,D.roomWoundClock257(r),pid);
  }
  function healFields257(r,e,visible){return visible&&automation(r).effects?{heal257:healReason257(r,e,'healing'),greaterHeal257:healReason257(r,e,'greaterHealing')}:{};}
  function targetHealReason257(e,pid){return pid==='healing'?e.heal257:pid==='greaterHealing'?e.greaterHeal257:'';}
  function isDefenseShaken237(x){return x.powerKind==='effect'&&['stun','confusion'].includes(x.powerId)&&x.note==='defenseShaken237'&&x.damage===0&&x.ap===0;}
  function blindDelivery267(row){
    return row.powerId==='blind'&&row.powerKind==='effect'&&row.damage===0&&row.ap===0&&
      ['blindFlash267','blindFull267'].includes(row.note);
  }
  function togglePowerState267(actor,id,on){
    const states=actor.states||[],has=states.includes(id);
    if(has===on)return false;
    actor.states=on?states.concat(id):states.filter(x=>x!==id);
    return true;
  }
  function setEntangle267(actor,level){
    const partial=togglePowerState267(actor,'entanglePartial267',level===1);
    const full=togglePowerState267(actor,'entangleFull267',level===2);
    return partial||full;
  }
  function entangleLevel267(e){
    return Math.max(e.entangle267||0,D.entangleLevel267(e));
  }
  function applyEntangle267(r,e,level){
    if(entangleLevel267(e)===level)return;
    if(r.battleRound)r.battleRound.rev++;
    if(e.netRef){
      const owner=battleOwner(r,e);
      if(level){
        e.entangle267=level;
        if(owner)owner.entangle267={heroId:owner.heroId,level};
      }else{
        delete e.entangle267;
        if(owner)delete owner.entangle267;
      }
    }else setEntangle267(e,level);
    const c=localPowerRecipient(r,e);
    if(c)setEntangle267(c,level);
  }
  function escapeRoll267(roll,attr,self){
    return Number.isInteger(roll)&&Math.abs(roll)<=10000&&(attr==='strength'||self&&attr==='agility');
  }
  function applyEscape267(r,actor,target,attr,roll){
    if(roll-(actor===target?0:2)>=4&&entangleLevel267(target)>0){
      applyEntangle267(r,target,0);
      return true;
    }
    return false;
  }
  function netEscape267(r,p,hero,q,v){
    if(!p||Number(p.build)<267||!hero||!q||!r.battleVisible||v.calc!=='raw204'||
      r.battleEpoch!==v.epoch||q.number!==v.round||q.rev!==v.rev||!D.netAttackRevisionReady(r,p,v.heroRev))return 'denied';
    let actor=hero;
    if(v.allyId!==undefined){
      const n=npcFind(r,v.allyId),live=n&&npcLive(r,n.id),owner=live&&allyOwner(r,n,live);
      if(!owner||owner.did!==p.did||owner.heroId!==v.heroId||v.token!==n.ownerToken||live.battleHidden||
         D.isShaken(live)||!statblockAttackAvailable(r,live))return 'denied';
      actor=live;
    }
    const target=damageTarget(r,v.target);
    if(!target||!D.netRoundActive(actor)||!summonTurnReady(q,actor)||shockBlocks260(r,actor)||
       quicknessPending266(r,actor)||!escapeRoll267(v.roll,v.attribute,actor===target)||
       (actor===target&&!entangleLevel267(actor)))return 'denied';
    if(actor!==hero)recordStatblockAttack(r,actor);
    applyEscape267(r,actor,target,v.attribute,v.roll);
    return 'applied';
  }
  function applyBlind267(r,e,row){
    const c=localPowerRecipient(r,e);
    if(c&&!applyDefenseShaken237(c))return false;
    if(!e.netRef){e.sh=true;togglePowerState267(e,'shaken',true);}
    if(row.note==='blindFull267'){
      if(!e.netRef)togglePowerState267(e,'blindFull267',true);
      if(c)togglePowerState267(c,'blindFull267',true);
    }else{
      const current=r.battleRound;
      e.blindFlashUntil267=Math.max(e.blindFlashUntil267||0,current.number+(e.blindStart267===current.number?1:0));
      if(!e.netRef)togglePowerState267(e,'blindFlash267',true);
      if(c)togglePowerState267(c,'blindFlash267',true);
    }
    return true;
  }
  function refreshBlindTurns267(r){
    const q=r.battleRound;
    if(q?.phase!=='active')return;
    for(const e of roundRows(r)){
      if(shockTurn260(r,e)&&e.blindStart267!==q.number){
        e.blindStart267=q.number;
        if(e.blindFlashUntil267>0&&e.blindFlashUntil267<=q.number){
          delete e.blindFlashUntil267;
          togglePowerState267(e,'blindFlash267',false);
          const c=localPowerRecipient(r,e);
          if(c)togglePowerState267(c,'blindFlash267',false);
        }
      }
    }
  }
  function discardRecoveredBlind267(actor){
    if(actor?.states?.includes('blindFull267')&&!D.isShaken(actor))return togglePowerState267(actor,'blindFull267',false);
    return false;
  }
  function applyDefenseShaken237(c){
    if(!c||!c.res||D.formOf&&D.formOf(c))return false;
    c.res.sh=true;c.states=Array.from(new Set((c.states||[]).concat('shaken')));return true;
  }
  /* b270 host lifecycle. The original delivery row is retained while its
     effect is live; guest/host sheet records are projections, not clocks.
     Party command receipts provide durable debit/reject compensation. */
  function maintenanceTouch270(r,m){m.rev++;var p=D.partyInit(r);p.rev++;if(m.recordKind==='light272')p.sceneRevision=(p.sceneRevision||0)+1;}
  function maintenanceTarget270(r,e){
    if(e.netRef)return {kind:'pc',did:e.netRef.did,hero:e.netRef.heroId};
    if(e.npcRef)return {kind:'npc',id:e.npcRef.npcId};
    if(e.fromChar)return {kind:'char',id:e.fromChar};
    return {kind:'fighter',id:e._peaceLive?.id||e.id};
  }
  function maintenanceTargetEqual270(a,b){return !!a&&!!b&&a.kind===b.kind&&a.id===b.id&&a.did===b.did&&a.hero===b.hero;}
  function maintenanceActor270(r,t){
    if(t.kind==='pc')return roundRows(r).find(e=>e.netRef?.did===t.did&&e.netRef?.heroId===t.hero)||null;
    if(t.kind==='npc'){var n=npcFind(r,t.id);return n&&(npcLive(r,n.id)||n.fighter)||null;}
    if(t.kind==='fighter')return D.S.gm.combat.find(e=>e.id===t.id&&battleRoomOf(e)===r.id)||null;
    return roundRows(r).find(e=>e.fromChar===t.id)||null;
  }
  function maintenanceSheet270(r,t){if(t.kind==='pc')return null;if(t.kind==='char')return D.get(t.id)||null;if(t.kind==='npc'){const n=npcFind(r,t.id);if(n)return npcLocalSheet(n)||null;}const e=maintenanceActor270(r,t);return e?localPowerRecipient(r,e):null;}
  function maintenanceOwner270(r,t){
    if(t.kind==='pc')return (r.players||[]).find(p=>p.did===t.did&&p.heroId===t.hero&&!p.kicked)||null;
    const e=maintenanceActor270(r,t);return e&&battleOwner(r,e)||null;
  }
  function maintenanceClockMoment270(w){return Number.isSafeInteger(w?.elapsed)&&w.elapsed>=0&&Number.isInteger(w.seconds??0)?w.elapsed*60+(w.seconds||0):null;}
  function maintenanceRows270(r){return damageRows(r).filter(x=>{
    const m=x.maintenance270,t=m?.target;return !!(m&&t&&['pc','npc','char','fighter'].includes(t.kind)&&
      ['delivering','active'].includes(m.phase)&&Number.isSafeInteger(m.rev)&&m.rev>=0&&Number.isSafeInteger(m.cost)&&m.cost>0&&Number.isSafeInteger(m.period)&&m.period>0&&Number.isSafeInteger(m.remain)&&m.remain>=0&&
      (!m.clockId||Number.isSafeInteger(m.end)&&m.end>=0)&&typeof m.cast==='string');
  });}
  function maintenanceFriendly270(r,row,e){
    if(e.battleHidden||e.side==='foe')return false;
    const src=row.did==='master'?roundRows(r).find(a=>localPowerRecipient(r,a)?.id===row.heroId):
      netBattleEntry(r,(r.players||[]).find(p=>p.did===row.did&&p.heroId===row.heroId));
    return src?.side==='foe'?false:(e.netRef||e.side==='hero'||e.side==='ally'||e.side==='npc'||e.npcRef)&&e.side!=='foe';
  }
  D.maintenanceBeginHost270=function(r,row,e){
    if(row.maintenance270)return row.maintenance270;
    if(!['effect','manual'].includes(row.powerKind)||!Number.isInteger(row.roll)||row.roll<4||!D.maintenanceSpec270||!automation(r).effects||D.withHeroRules({campaign:{data:r.rulesData||{rules:D.S.rules}}},()=>D.setOn('noPP')))return null;
    const caster=row.did==='master'?D.get(row.heroId):(r.players||[]).find(p=>p.did===row.did&&p.heroId===row.heroId&&Number(p.build)>=270);
    const target=maintenanceTarget270(r,e),owner=maintenanceOwner270(r,target);
    // New protocol applies only to new-build participants. Baseline fixture/
    // old saves use the pre-existing manual path, not guessed ownership.
    if(!caster||target.kind==='pc'&&Number(owner?.build)<270)return null;
    const p=D.pwr(row.powerId),spec=row.maintenanceVariant270?D.maintenanceSpec270(p,row.roll>=8?1:0,row.maintenanceVariant270):D.maintenanceSpec270(p,row.roll>=8?1:0,'round')||D.maintenanceSpec270(p,row.roll>=8?1:0,'clock');
    if(!spec)return null;
    const w=r.party?.clock,at=maintenanceClockMoment270(w),roundClock=!!(row.peace249&&spec.kind==='round'&&at!==null&&w.id),clock=spec.kind==='clock'||roundClock;
    if(clock&&(at===null||typeof w.id!=='string'))return null;
    const m=row.maintenance270={target,cast:row.attackId||row.requestId||row.id,phase:'delivering',friendly:!!maintenanceFriendly270(r,row,e),
      cost:spec.cost,period:roundClock?6:clock?spec.period*60:spec.period,remain:roundClock?spec.rounds:clock?0:spec.rounds,rev:0,auto:false,reserve:0,request:'',manual:row.powerKind==='manual',...(clock?{clockId:w.id,end:at+(roundClock?spec.rounds*6:spec.minutes*60),roundClock}:{})};
    maintenanceTouch270(r,m);return m;
  };
  function maintenanceWire270(r,row,did){
    const m=row.maintenance270,owner=maintenanceOwner270(r,m.target),target=maintenanceActor270(r,m.target);
    const caster=row.did===did, affected=owner?.did===did,host=did==='master';
    if(!caster&&!affected&&!host)return null;
    const source=host||caster?row.sender:row.did==='master'?'Заклинатель':row.sender;
    const name=host?row.name:caster?(target&&!target.battleHidden?battlePublicName(target,did):m.target.kind==='pc'?row.name:'Цель силы'):row.name;
    return {id:row.id,room:r.id,cast:m.cast,power:row.powerId,name:String(name||'Цель').slice(0,80),source:String(source||'Заклинатель').slice(0,80),caster,affected,host,sourceHero:caster||host?row.heroId:undefined,
      hero:affected?owner.heroId:undefined,targetActor:target&&(affected||caster||host)&&!target.battleHidden?target.id:undefined,manual:!!m.manual,recordKind:m.recordKind,targetHero:host?maintenanceSheet270(r,m.target)?.id:undefined,phase:m.phase,remain:m.remain,cost:m.cost,period:m.period,rev:m.rev,clockId:m.clockId,end:m.end,auto:caster||host?m.auto:undefined,reserve:caster||host?m.reserve:undefined,offerThrough:caster||host?m.offerThrough:undefined,
      canRequest:affected&&!caster&&m.friendly,request:caster||affected||host?m.request:'',roll:affected?row.roll:undefined,note:affected?row.note:undefined};
  }
  D.lightAreasHost272=function(r){return maintenanceRows270(r).filter(x=>x.maintenance270.recordKind==='light272'&&x.maintenance270.phase==='active'&&['light','dark'].includes(x.maintenance270.lightMode272)).map(x=>({id:x.id,mode:x.maintenance270.lightMode272})).slice(0,60);};
  D.maintenanceHostView270=function(r,did){return maintenanceRows270(r).map(x=>maintenanceWire270(r,x,did)).filter(Boolean);};
  function maintenanceSyncHost270(r,row){
    const m=row.maintenance270,e=maintenanceActor270(r,m.target),c=maintenanceSheet270(r,m.target),summon=['form','summon'].includes(m.recordKind),list=c?(summon?c.summoned:c.res.effects):e?.protectionEffects266;
    if(!list)return;
    const fx=list.find(x=>x.maintenanceLink270?.id===row.id);
    if(!fx)return;
    if(m.phase==='ended'){
      if(c){if(summon){c.summoned=list.filter(x=>x!==fx);if(fx.isTransform)D.formRestoreWeapons(c,fx);}else c.res.effects=list.filter(x=>x!==fx);}else e.protectionEffects266=list.filter(x=>x!==fx);
      if(c)c.ut=Date.now();return;
    }
    D.maintenanceProjectRecord270?.(fx,maintenanceWire270(r,row,'master'));
    if(c)c.ut=Date.now();
  }
  function maintenanceEnd270(r,row,why){
    const m=row.maintenance270;if(!m||m.phase==='ended')return false;
    m.phase='ended';m.request='';m.auto=false;delete m.offerThrough;delete m.skipThrough;m.ended=why;
    if(row.delivery){delete row.delivery;row.status='rejected';row.finished=Date.now();}
    maintenanceTouch270(r,m);maintenanceSyncHost270(r,row);
    if(m.recordKind==='summon'&&row.did!=='master'){
      const list=npcList(r),n=list.find(n=>n.ownerDid===row.did&&n.ownerHeroId===row.heroId&&n.summon?.id===row.id);
      if(n){const live=npcLive(r,n.id);if(live)battleRemove(r,[live],true);r.npcs=list.filter(x=>x!==n);}
    }
    return true;
  }
  D.smiteReconcileAll271=function(){
    if(!D.smitePrune271)return;
    for(const c of D.S.chars||[])D.smitePrune271(c);
    for(const r of D.S.rooms||[])for(const row of maintenanceRows270(r)){
      const m=row.maintenance270;
      if(row.powerId!=='smite'||m.manual||m.phase!=='active'||m.target.kind==='pc')continue;
      const c=maintenanceSheet270(r,m.target);if(!c||!D.maintenanceFind270(c,row.id))maintenanceEnd270(r,row,'weaponUnavailable271');
    }
  };
  function maintenanceActivated270(r,row){
    const m=row.maintenance270;if(!m||m.phase!=='delivering')return;
    m.phase='active';maintenanceTouch270(r,m);
    // Match existing replacement semantics; growth and boost/lower stack.
    if(!m.manual&&!['growthShrink','boostLower'].includes(row.powerId))
      maintenanceRows270(r).filter(x=>x!==row&&!x.maintenance270.manual&&x.powerId===row.powerId&&maintenanceTargetEqual270(x.maintenance270.target,m.target)&&x.maintenance270.phase==='active'&&(row.powerId!=='smite'||!m.smiteUid271||!x.maintenance270.smiteUid271||m.smiteUid271===x.maintenance270.smiteUid271)).forEach(x=>maintenanceEnd270(r,x,'replaced'));
  }
  function maintenanceAttachHost270(r,row,recipient,e){
    const m=row.maintenance270;if(!m)return;
    const list=recipient?.res.effects||e.protectionEffects266,fx=list&&list[list.length-1];
    if(fx?.powerId!==row.powerId)return;
    D.maintenanceProjectRecord270?.(fx,maintenanceWire270(r,row,'master'));
    maintenanceActivated270(r,row);
  }
  function maintenanceCaster270(r,row){return row.did==='master'?D.get(row.heroId):null;}
  function maintenancePendingCaster270(r,row){const c=maintenanceCaster270(r,row);return !!(c&&D.maintenancePending270?.(c).length||pendingReactions(r).some(x=>x.rule==='concentration270'&&x.casterDid270===row.did&&x.casterId270===row.heroId));}
  function maintenanceExtendHost270(r,row,auto,paid,due=false){
    const m=row.maintenance270;if(!m||m.phase!=='active'||maintenancePendingCaster270(r,row)||m.clockId&&!due&&maintenanceClockMoment270(r.party?.clock)>=m.end||!m.clockId&&m.remain<=0)return false;
    if(auto&&!m.auto)return false;
    if(!paid){const c=maintenanceCaster270(r,row);if(!c||!Number.isFinite(c.res.pp)||c.res.pp<m.cost||auto&&c.res.pp-m.cost<m.reserve)return false;c.res.pp-=m.cost;c.ut=Date.now();}
    if(m.clockId){m.end+=m.period;if(m.roundClock)m.remain=Math.max(0,Math.ceil((m.end-maintenanceClockMoment270(r.party?.clock))/6));}else m.remain+=m.period;
    m.request='';if(m.offerThrough&&m.end>m.offerThrough){delete m.offerThrough;delete m.skipThrough;}maintenanceTouch270(r,m);maintenanceSyncHost270(r,row);return true;
  }
  /* Existing self-only item/shape/summon cast creates its existing record
     and a registration in the same local transaction. No second cast or
     second PP charge. The host adopts that identity and time. */
  D.maintenanceRegisterHost270=function(r,did,cmd){
    const fail=why=>({ok:false,why,status:'rejected'}),ok=()=>({ok:true,why:'',status:'applied'}),p=(r.players||[]).find(x=>x.did===did&&x.heroId===cmd.hero&&!x.kicked),
      c=did==='master'?D.get(cmd.hero):null,stats=p&&D.netHeroStats(p.heroStats);
    if(D.withHeroRules({campaign:{data:r.rulesData||{rules:D.S.rules}}},()=>D.setOn('noPP'))||!(c||p&&Number(p.build)>=270&&stats?.locked)||typeof cmd.effect!=='string'||!cmd.effect||cmd.effect.length>80||!['form','summon','smite','manual','light272'].includes(cmd.recordKind))return fail('Сила не принадлежит участнику');
    const old=damageRows(r).find(x=>x.id===cmd.effect);
    if(old)return old.did===did&&old.heroId===cmd.hero&&old.maintenance270?.recordKind===cmd.recordKind?ok():fail('ID эффекта уже занят');
    const manual=cmd.recordKind==='manual',area=cmd.recordKind==='light272',pid=manual?cmd.power:{form:'shapeChange',summon:'summonAlly',smite:'smite',light272:'light'}[cmd.recordKind],pw=D.pwr(pid),rank=c?D.rankOf(c.xp):stats.rank,
      spec=(manual||area)&&D.maintenanceSpec270(pw,0,cmd.variant);
    if(!pw||manual&&(!spec||['shapeChange','summonAlly'].includes(pid))||area&&(!D.lightMode272(cmd.variant)||!spec||D.lightAreasHost272(r).length>=60||!automation(r).effects||p&&Number(p.build)<272||!Number.isSafeInteger(cmd.lightRoll272)||cmd.lightRoll272<4||cmd.lightRoll272>10000||cmd.lightOpposed272!==undefined&&(!Number.isSafeInteger(cmd.lightOpposed272)||Math.abs(cmd.lightOpposed272)>10000||cmd.lightRoll272<=cmd.lightOpposed272)||spec.kind==='clock'&&maintenanceClockMoment270(r.party?.clock)===null))return fail('Неизвестный срок ручной силы');
    const activation=manual?0:cmd.recordKind==='form'?3+rank:pw.ppN,remain=area?(spec.kind==='clock'?0:spec.rounds):manual?(spec.kind==='clock'?spec.minutes*10:spec.rounds):cmd.recordKind==='form'?10:3,
      period=area?(spec.kind==='clock'?spec.period*60:spec.period):manual?(spec.kind==='clock'?spec.period*10:spec.period):cmd.recordKind==='form'?10:1;
    if(cmd.power!==pid||cmd.activation!==activation||cmd.remain!==remain||!Number.isSafeInteger(cmd.ppBefore)||!Number.isSafeInteger(cmd.ppAfter)||cmd.ppBefore-cmd.ppAfter!==activation||cmd.ppAfter<0||
       p&&(!D.netAttackRevisionReady(r,p,cmd.heroRev)||stats.pp!==cmd.ppAfter||cmd.ppBefore>stats.ppMax)||c&&c.res.pp!==cmd.ppAfter)return fail('Стоимость или исходная длительность не совпадают');
    if(cmd.recordKind==='form'&&(p&&Number(p.build)>=272||c&&cmd.formMid272!==undefined)&&(!D.formAllowed272(D.mon(cmd.formMid272),rank)||c&&D.formOf(c)?.mid!==cmd.formMid272||p&&(stats.formId270!==cmd.effect||stats.formMid272!==cmd.formMid272)))return fail('Форма или её ранг не подтверждены');
    if(cmd.recordKind==='smite'&&cmd.smiteUid271!==undefined&&(typeof cmd.smiteUid271!=='string'||!/^[A-Za-z0-9_-]{1,80}$/.test(cmd.smiteUid271)||c&&D.maintenanceFind270(c,cmd.effect)?.wpn!==cmd.smiteUid271))return fail('Неверный экземпляр оружия');
    if(c&&!D.maintenanceFind270(c,cmd.effect))return fail('Запись силы отсутствует');
    const n=c&&npcList(r).find(x=>npcLocalSheet(x)===c),target=p?{kind:'pc',did:p.did,hero:p.heroId}:n?{kind:'npc',id:n.id}:{kind:'char',id:c.id};
    if(c&&!n&&!D.localCampaignRooms(c).includes(r))return fail('Персонаж не в кампании');
    const name=String(p?.heroName||c?.name||'Заклинатель').slice(0,80),
      row={id:cmd.effect,requestId:cmd.id,did,heroId:cmd.hero,sender:name,target:p?'peace-p:'+p.did+':'+p.heroId:n?'peace-n:'+n.id:c.id,name,
        powerId:pid,powerKind:manual?'manual':'effect',roll:area?cmd.lightRoll272:4,note:area?cmd.variant:'',status:'applied',epoch:peaceEpoch249(r),peace249:!r.battleRound,damage:0,ap:0,at:Date.now(),
        maintenance270:{target,cast:cmd.effect,recordKind:cmd.recordKind,...(cmd.recordKind==='form'&&cmd.formMid272?{formMid272:cmd.formMid272}:{}),...(area?{lightMode272:D.lightMode272(cmd.variant)}:{}),...(cmd.recordKind==='smite'&&cmd.smiteUid271?{smiteUid271:cmd.smiteUid271}:{}),phase:'active',friendly:true,cost:manual?spec.cost:1,manual,period,remain,rev:0,auto:false,reserve:0,request:''}};
    if(cmd.recordKind==='form')maintenanceRows270(r).filter(x=>x.did===did&&x.heroId===cmd.hero&&x.maintenance270.recordKind==='form').forEach(x=>maintenanceEnd270(r,x,'replaced'));
    if(cmd.recordKind==='smite')maintenanceRows270(r).filter(x=>x.maintenance270.recordKind==='smite'&&maintenanceTargetEqual270(x.maintenance270.target,target)&&(!cmd.smiteUid271||!x.maintenance270.smiteUid271||x.maintenance270.smiteUid271===cmd.smiteUid271)).forEach(x=>maintenanceEnd270(r,x,'replaced'));
    const w=r.party?.clock,at=maintenanceClockMoment270(w);if(area&&spec.kind==='clock'){Object.assign(row.maintenance270,{clockId:w.id,end:at+spec.minutes*60,period:spec.period*60});}else if(!r.battleRound&&at!==null&&w.id){Object.assign(row.maintenance270,{clockId:w.id,end:at+remain*6,period:period*6,roundClock:true});}
    maintenanceTouch270(r,row.maintenance270);appendDamage(r,damageRows(r),row);
    if(c){const fx=D.maintenanceFind270(c,cmd.effect);D.maintenanceProjectRecord270(fx,maintenanceWire270(r,row,'master'));}
    else if(p&&cmd.recordKind==='summon')D.netSummonReconcile(r,p,stats);
    return ok();
  };
  D.maintenanceCommandHost270=function(r,did,cmd){
    if(cmd.action==='register')return D.maintenanceRegisterHost270(r,did,cmd);
    const fail=(why)=>({ok:false,why,status:'rejected'}),ok=(status='applied')=>({ok:true,why:'',status});
    const row=maintenanceRows270(r).find(x=>x.id===cmd.effect),m=row?.maintenance270,p=(r.players||[]).find(x=>x.did===did&&x.heroId===cmd.hero&&!x.kicked);
    const master=did==='master'&&!p,source=row&&(row.did===did&&row.heroId===cmd.hero||master&&row.did==='master'&&row.heroId===cmd.hero);
    const owner=m&&maintenanceOwner270(r,m.target),target=!!(p&&owner?.did===did&&owner.heroId===cmd.hero);
    if(!row||!m||m.phase!=='active'&&!(master&&cmd.action==='stop'&&m.phase==='delivering')||m.rev!==cmd.expected||(!master&&(!p||Number(p.build)<270)))return fail('Сила или её срок уже изменились');
    if(cmd.action==='fieldContact272'){if(!target&&!(master&&maintenanceSheet270(r,m.target)?.id===cmd.hero))return fail('Только носитель поля или ведущий');return fieldManualHost272(r,row,cmd,did)?ok():fail('Контакт или захват недоступен');}
    if(cmd.action==='request'){
      if(!target||source||!m.friendly||m.request)return fail('Запрос недоступен');
      m.request='pending';maintenanceTouch270(r,m);return ok('pending');
    }
    if(cmd.action==='stop'){
      if(!source&&!master)return fail('Нет полномочий');
      maintenanceEnd270(r,row,'stop');return ok();
    }
    if(!source)return fail('Решение доступно только заклинателю');
    if(cmd.action==='concentrationStart'){
      if(maintenancePendingCaster270(r,row))return fail('Проверка уже ожидается');
      const actor=roundRows(r).find(e=>did==='master'?localPowerRecipient(r,e)?.id===cmd.hero:e.netRef?.did===did&&e.netRef?.heroId===cmd.hero)||
        (did==='master'?peaceRecipients249(r,'master').find(e=>localPowerRecipient(r,e)?.id===cmd.hero):peaceTarget249(r,did,'peace-p:'+did+':'+cmd.hero));
      if(!actor||!D.maintenanceConcentrationHost270(r,actor,cmd.trigger,cmd.total,cmd.id))return fail('Нет активной поддерживаемой силы или неверная причина');
      return ok();
    }
    if(cmd.action==='decline'){
      if(m.request!=='pending')return fail('Запрос уже рассмотрен');
      m.request='declined';maintenanceTouch270(r,m);return ok();
    }
    if(cmd.action==='autoSkip'){
      if(!m.auto||!m.offerThrough||m.offerThrough!==cmd.through)return fail('Автоматический интервал уже изменился');
      m.skipThrough=m.offerThrough;delete m.offerThrough;maintenanceTouch270(r,m);return ok();
    }
    if(cmd.action==='policy'){
      if(typeof cmd.auto!=='boolean'||!Number.isSafeInteger(cmd.reserve)||cmd.reserve<0||cmd.reserve>10000)return fail('Неверные настройки');
      m.auto=cmd.auto;m.reserve=cmd.reserve;if(!m.auto){delete m.offerThrough;delete m.skipThrough;}maintenanceTouch270(r,m);return ok();
    }
    if(cmd.action==='extend'){
      if(master)return maintenanceExtendHost270(r,row,cmd.auto===true,false)?ok():fail('Продление невозможно');
      // Client reserves its own PP in the same persisted party outbox write.
      // Host validates the exact price, current identity/revision and plausible
      // before/after sheet amount; negative receipts trigger additive refund.
      const stats=D.netHeroStats(p.heroStats);
      if(cmd.cost!==m.cost||!Number.isSafeInteger(cmd.ppBefore)||!Number.isSafeInteger(cmd.ppAfter)||cmd.ppBefore-cmd.ppAfter!==m.cost||cmd.ppAfter<0||
        !stats||!D.netAttackRevisionReady(r,p,cmd.heroRev)||cmd.ppBefore>stats.ppMax||stats.pp!==cmd.ppAfter||cmd.auto===true&&(!m.auto||cmd.ppAfter<m.reserve))return fail('Стоимость или ОС не подтверждены');
      return maintenanceExtendHost270(r,row,cmd.auto===true,true)?ok():fail('Срок или концентрация изменились');
    }
    return fail('Неизвестная операция');
  };
  D.maintenanceTickTarget270=function(r,e,summonOnly=false){
    const ref=maintenanceTarget270(r,e);
    maintenanceRows270(r).filter(x=>!x.maintenance270.clockId&&(x.maintenance270.recordKind==='summon')===summonOnly&&maintenanceTargetEqual270(x.maintenance270.target,ref)).forEach(row=>{
      const m=row.maintenance270;if(m.remain===1&&m.auto&&row.did==='master')maintenanceExtendHost270(r,row,true,false);
      m.remain--;
      if(m.remain<=0)maintenanceEnd270(r,row,'expired');
      else{maintenanceTouch270(r,m);maintenanceSyncHost270(r,row);}
    });
  };
  D.maintenancePrepareClock270=function(r,w,delta,force=false){
    const from=maintenanceClockMoment270(w),through=from+delta*60;if(from===null||!Number.isSafeInteger(through))return 0;
    let pending=0;
    for(const row of maintenanceRows270(r)){
      const m=row.maintenance270;
      const relevant=row.did!=='master'&&m.phase==='active'&&m.clockId===w.id&&m.auto&&m.end<=through;
      if(!relevant||force){if(m.offerThrough!==undefined){delete m.offerThrough;maintenanceTouch270(r,m);}continue;}
      if(m.skipThrough===through)continue;
      if(m.offerThrough!==through){m.offerThrough=through;delete m.skipThrough;maintenanceTouch270(r,m);}
      pending++;
    }
    if(pending&&!force)w.maintenanceOffer270={delta,through};else delete w.maintenanceOffer270;
    return pending;
  };
  D.maintenanceCancelClockOffer270=function(r,w){
    delete w.maintenanceOffer270;
    for(const row of maintenanceRows270(r)){const m=row.maintenance270;if(m.offerThrough!==undefined||m.skipThrough!==undefined){delete m.offerThrough;delete m.skipThrough;maintenanceTouch270(r,m);}}
  };
  D.maintenanceClockSync270=function(r,w){
    const at=maintenanceClockMoment270(w);if(at===null)return;
    for(;;){
      const row=maintenanceRows270(r).filter(x=>x.maintenance270.clockId===w.id&&x.maintenance270.end<=at).sort((a,b)=>a.maintenance270.end-b.maintenance270.end||a.id.localeCompare(b.id))[0];
      if(!row)break;
      if(row.did==='master'&&row.maintenance270.auto&&maintenanceExtendHost270(r,row,true,false,true))continue;
      maintenanceEnd270(r,row,'expired');
    }
    maintenanceRows270(r).filter(row=>row.maintenance270.clockId===w.id&&row.maintenance270.roundClock).forEach(row=>{const m=row.maintenance270,left=Math.max(0,Math.ceil((m.end-at)/6));if(left!==m.remain){m.remain=left;maintenanceTouch270(r,m);maintenanceSyncHost270(r,row);}});
  };
  /* Concentration uses the existing mandatory reaction queue, physical
     result, persistence and host/guest answer receipts. */
  D.maintenanceConcentrationHost270=function(r,e,kind,total,event,wounds){
    if(!r||!e||!['wound','shock'].includes(kind)||kind==='wound'&&(!Number.isSafeInteger(total)||total<0||total>10000))return false;
    const c=localPowerRecipient(r,e),p=e.netRef&&battleOwner(r,e),did=p?.did||'master',hero=p?.heroId||c?.id||e.id;
    if(c&&D.arcane(c)?.type==='weird'||p?.heroStats?.maintenanceWeird270===true)return false;
    const effects=maintenanceRows270(r).filter(x=>x.maintenance270.phase==='active'&&x.did===did&&x.heroId===hero).map(x=>x.id);
    if(!effects.length)return false;
    const checks=areaChecks225(r),prior=checks.find(x=>x.rule==='concentration270'&&x.attack===event&&x.casterId270===hero&&x.casterDid270===did);
    if(prior)return prior;
    const q=r.battleRound,epoch=q?r.battleEpoch:'peace:'+r.id;
    const row={id:D.uid(),attack:event,epoch,round:q?.number||1,rule:'concentration270',kind270:kind,difficulty:kind==='wound'?total:4,wounds270:Number.isSafeInteger(wounds)&&wounds>0?wounds:undefined,effectIds270:effects,
      casterId270:hero,casterDid270:did,source:'Концентрация',sourceId:hero,sourceDid:did,target:e.id,targetName:e.name||c?.name||p?.heroName||'Заклинатель',
      did:p?.did||'',heroId:p?.heroId||'',status:'pending',peace270:!q};
    storeReactionQueue(r,checks,pendingReactions(r).concat(row));D.partyInit(r).rev++;return row;
  };
  function maintenanceResolveConcentration270(r,row,roll,actor,soaked=false){
    if(row.status!=='pending'||!currentReaction(r,row)||!Number.isSafeInteger(roll)||Math.abs(roll)>10000)return false;
    if(soaked&&(row.kind270!=='wound'||!(row.wounds270>0)))return false;
    const success=soaked|| (row.kind270==='wound'?roll>row.difficulty:roll>=row.difficulty);
    if(!success)maintenanceRows270(r).filter(x=>row.effectIds270.includes(x.id)).forEach(x=>maintenanceEnd270(r,x,'concentration'));
    closeReaction(row,'resolved',actor,actor==='master'?'Ведущий внёс физический итог':'');row.roll=soaked?null:roll;row.soaked270=soaked;row.evaded=success;
    D.partyInit(r).rev++;return true;
  }
  D.maintenanceNetworkPending270=function(c){
    if(!c||!D.netCampaignPowerSheet249?.(c))return false;
    if(D.maintenanceRegistrationPending270?.(c))return true;
    const host=D.localCampaignRooms(c);
    if(host.length)return host.some(r=>pendingReactions(r).some(x=>x.rule==='concentration270'&&x.casterDid270==='master'&&x.casterId270===c.id));
    const ctx=reactionContext();return !!(ctx&&ctx.c===c&&guestReactions(ctx.view).some(x=>x.rule==='concentration270'));
  };
  D.maintenanceNetworkCheck270=function(c){
    if(!D.maintenanceNetworkPending270(c))return false;
    if(D.maintenanceRegistrationPending270?.(c)){D.toast('Ожидается регистрация силы','i');return true;}scheduleReactions();D.toast('Ожидается обязательная проверка концентрации','i');return true;
  };
  D.maintenanceNetworkSheetDamage270=function(c,res,lostForm,quiet=false){
    if(!c||!res?.wounds||D.netIsGuest())return false;
    const rooms=D.localCampaignRooms(c);if(rooms.length!==1)return false;
    const r=rooms[0],n=npcList(r).find(n=>npcLocalSheet(n)===c),e=n&&(npcLive(r,n.id)||n.fighter);
    if(!e)return false;
    if(lostForm){const row=maintenanceRows270(r).find(x=>x.id===lostForm&&x.did==='master'&&x.heroId===c.id&&x.maintenance270.recordKind==='form');if(row)maintenanceEnd270(r,row,'formDefeated');}
    if(quiet)return false;return D.maintenanceConcentrationHost270(r,e,'wound',res.finalDamage270,D.uid());
  };
  function damageDeliver(r,row,e){if(row.peace249&&e._peaceLive&&!localPowerRecipient(r,e))e=e._peaceLive;if(row.powerId==='smite'&&row.powerKind==='effect'&&!e.netRef&&!D.withHeroRules(localPowerRecipient(r,e)||{},()=>D.smiteBind(localPowerRecipient(r,e),row.note))){row.mode='approval';row.smiteChoice271=true;return true;}if(row.powerId&&row.powerKind==='manual'){row.status='applied';row.finished=Date.now();if(D.maintenanceBeginHost270(r,row,e))maintenanceActivated270(r,row);return true;}if(row.powerId==='entangle'&&row.powerKind==='effect'){
    const level=row.note==='entangleFull267'?2:1;
    applyEntangle267(r,e,Math.max(level,entangleLevel267(e)));
    row.status='applied';row.finished=Date.now();return true;
  }if(blindDelivery267(row)){
    if(!r.battleRound||!applyBlind267(r,e,row)){row.status='rejected';row.finished=Date.now();return true;}
    if(!e.netRef){row.status='applied';row.finished=Date.now();return true;}
  }if(!e.netRef){
    if(isDefenseShaken237(row)){
      var c=localPowerRecipient(r,e),wasShaken=D.isShaken(c||e);if(c&&!applyDefenseShaken237(c)){row.status='rejected';row.finished=Date.now();return true;}
      e.sh=true;e.states=Array.from(new Set((e.states||[]).concat('shaken')));if(!wasShaken)D.maintenanceConcentrationHost270(r,e,'shock',4,row.id);
    }else if(row.powerKind==='effect'){
      D.maintenanceBeginHost270(r,row,e);
      if(row.powerId==='smite'&&row.maintenance270){row.maintenance270.recordKind='smite';row.maintenance270.smiteUid271=row.note;}
      var recipient=localPowerRecipient(r,e);
      var applied=recipient&&D.withHeroRules(recipient,function(){
        return D.netApplyTimedPower&&D.netApplyTimedPower(recipient,row.powerId,row.roll,row.note||'');
      });
      if(!applied&&!(!recipient&&(r.battleRound||row.powerId==='growthShrink')&&setStatblockTimedPower266(e,row.powerId,row.roll,row.note))){row.status='rejected';row.finished=Date.now();if(row.maintenance270)maintenanceEnd270(r,row,'rejected');return true;}
      maintenanceAttachHost270(r,row,recipient,e);
    }else if(row.powerKind==='heal'){
      var c=localPowerRecipient(r,e),why=healReason257(r,e,row.powerId),oldWo=c?c.res.wo:e.wo||0;
      if(why){row.healReason251=why;row.status='rejected';row.finished=Date.now();return true;}
      if(c&&D.netPowerHeal){var healed=D.withHeroRules(c,function(){return D.netPowerHeal(c,row.powerId,row.roll,D.roomWoundClock257(r));});if(!healed){row.healReason251=D.magicHealReason251?.(c,row.powerId,D.roomWoundClock257(r))||'technical';row.status='rejected';row.finished=Date.now();return true;}}else{
        var mon=e.mid&&D.mon&&D.mon(e.mid);if(D.racialHealPolicy&&D.isHealingPower(row.powerId)&&mon&&mon.t==='construct'){row.status='rejected';row.finished=Date.now();return true;}
        var count=row.roll>=8?2:1;e.states=e.states||[];
        if(row.powerId==='succor'){e.fa=Math.max(0,(e.fa||0)-count);e.sh=false;e.states=e.states.filter(function(k){return k!=='shaken';});if(e.stTimers)delete e.stTimers.shaken;}
        else{var healed=D.statWoundHeal257(e,D.roomWoundClock257(r),row.powerId,count);if(healed===false){row.healReason251='technical';row.status='rejected';row.finished=Date.now();return true;}if(e.wo<=(e.wild?3:1))e.states=e.states.filter(function(k){return k!=='dying';});}
      }
      if(D.isHealingPower(row.powerId))row.effect253='Исцелено ран: '+Math.max(0,oldWo-(c?c.res.wo:e.wo||0));
    }else{var n=e.npcRef&&npcFind(r,e.npcRef.npcId),c=n&&npcLocalSheet(n)||e.fromChar&&D.get(e.fromChar),extra=c&&D.sceneElectrical&&!row.impactFinal?D.sceneElectrical(c,row.impact):{bonus:0};var oldWo=row.peace249&&c?c.res.wo:e.wo||0,result;
      if(row.peace249&&c){result=D.withHeroRules(c,function(){var fm=D.formOf(c),v=D.dv(c),calc=D.calcDamage(row.damage+extra.bonus,v.tough,row.ap,v.arm,D.isShaken(c));D.applyDamage(c,calc,true,D.woundStamp257(D.roomWoundClock257(r)));if(fm){if(calc.wounds>0)D.maintenanceConcentrationHost270(r,e,'wound',row.damage+extra.bonus,row.id);calc.formHandled272=true;}return calc;});}
      else result=D.gmApplyDamage(e,row.damage+extra.bonus,row.ap);
      if(!result)return false;if(result.wounds>0&&!result.formHandled272)D.maintenanceConcentrationHost270(r,e,'wound',row.damage+extra.bonus,row.id,c&&D.formOf(c)?undefined:result.wounds);row.effect253=result.hit?'Урон применён · Шок'+(result.wounds?' · ран +'+Math.max(0,(row.peace249&&c?c.res.wo:e.wo||0)-oldWo):''):'Урон не пробил Стойкость';if(result.hit&&!row.peace249)grantBattleStat(r,e,row.did,'tgh');}row.status='applied';row.finished=Date.now();return true;}var p=battleOwner(r,e);if(!p)return false;
    if(row.powerKind==='effect')D.maintenanceBeginHost270(r,row,e);
    if(row.powerId==='smite'&&row.maintenance270)row.maintenance270.recordKind='smite';
    row.delivery={did:p.did,heroId:p.heroId,woundStamp257:Number(p.build)>=257?D.woundStamp257(D.roomWoundClock257(r),Number(p.build)>=263):undefined};return true;}
  // Called only inside the authoritative party write. Addressed prevalidated
  // game damage reuses the established incoming/receipt/soak path without
  // requiring an active round or creating a combatant.
  D.trapStates292=function(){return D.stateList().map(x=>x.id).filter(k=>!['shaken','dying','bleeding','incap'].includes(k));};
  D.trapEffectValid292=function(v){return !!v&&typeof v==='object'&&typeof v.damage==='boolean'&&typeof v.shock==='boolean'&&Number.isInteger(v.fatigue)&&v.fatigue>=0&&v.fatigue<=2&&Array.isArray(v.states)&&v.states.length<=10&&new Set(v.states).size===v.states.length&&v.states.every(k=>D.trapStates292().includes(k));};
  D.trapDamage285=function(r,event,targets,damage,ap,effect){
    if(effect!==undefined&&(!D.trapEffectValid292(effect)||!effect.damage&&(damage!==0||ap!==0)||!effect.damage&&!effect.shock&&!effect.fatigue&&!effect.states.length||((effect.shock||effect.fatigue||effect.states.length)&&!automation(r).effects)))return null;
    if(window.SW_CLOUD_RUNTIME||!r||(!effect||effect.damage)&&!automation(r).damage||!damageNumbers(damage,ap)||!Array.isArray(targets)||targets.length>30||damageRows(r).filter(x=>x.status==='pending').length+targets.length>100)return null;
    var plan=[];
    for(var t of targets){
      var p=(r.players||[]).find(m=>m.did===t.did&&m.heroId===t.hero&&!m.kicked&&Number(m.build)>=285);
      var stats=D.netHeroStats(p?.heroStats);
      if(!p||!stats?.locked||(!effect||effect.damage)&&(!p.heroRights?.wo||!p.heroRights?.sh)||effect&&(Number(p.build)<292||((effect.shock||effect.states.length)&&!p.heroRights?.sh)||(effect.fatigue&&(!p.heroRights?.fa||stats.fatigue+effect.fatigue>2))))return null;
      var active=r.battleRound&&netBattleEntry(r,p),e=active?damageTarget(r,active.id):peaceTarget249(r,'master','peace-p:'+p.did+':'+p.heroId);
      if(!e||!e.netRef)return null;
      var req=event+':'+p.did;
      if(damageRows(r).some(x=>x.requestId===req))return null;
      plan.push({e,row:{id:D.uid(),requestId:req,did:'master',heroId:'master',sender:'Мастер',target:e.id,name:e.name,damage,ap,...(effect?{trapEffect292:D.cp(effect)}:{}),mode:'auto',epoch:active?r.battleEpoch:peaceEpoch249(r),peace249:!active,status:'pending',at:Date.now()}});
    }
    for(var x of plan){if(!damageDeliver(r,x.row,x.e))throw Error('Trap addressed damage delivery changed');appendDamage(r,damageRows(r),x.row);}
    return plan.map(x=>x.row.id);
  };
  D.netBattleDamageResult=function(r,did,v){var row=damageRows(r).find(function(x){return x.id===v.id&&x.status==='pending'&&x.delivery&&x.delivery.did===did&&x.delivery.heroId===v.heroId;});if(!row||['applied','rejected'].indexOf(v.result)<0)return false;if(row.powerId==='smite'&&row.powerKind==='effect'&&v.result==='applied'){if(typeof v.smiteUid271!=='string'||!/^[A-Za-z0-9_-]{1,80}$/.test(v.smiteUid271))return false;row.note=v.smiteUid271;if(row.maintenance270){row.maintenance270.smiteUid271=v.smiteUid271;row.maintenance270.recordKind='smite';}}row.status=v.result;row.finished=Date.now();if(v.result==='applied'&&row.powerKind==='heal'&&D.isHealingPower(row.powerId)&&Number.isInteger(v.healedWounds257)&&v.healedWounds257>=0&&v.healedWounds257<=2)row.effect253='Исцелено ран: '+v.healedWounds257;if(v.result==='applied'&&row.trapEffect292&&!row.trapEffect292.damage)row.effect253='Эффект ловушки применён';else if(v.result==='applied'&&(!row.powerKind||row.powerKind==='attack'))row.effect253=v.penetrated===true?'Урон применён':'Урон не пробил Стойкость';if(v.result==='rejected'&&row.powerKind==='heal'&&D.healReasonText251(v.healReason251))row.healReason251=v.healReason251;if(v.result==='applied'&&v.penetrated===true&&row.powerKind!=='heal'&&row.powerKind!=='manual'&&row.powerKind!=='effect'){var e=D.S.gm.combat.find(function(x){return x.id===row.target&&battleRoomOf(x)===r.id;});if(e)grantBattleStat(r,e,row.did,'tgh');}delete row.delivery;
    if(row.maintenance270){if(row.status==='applied'){maintenanceActivated270(r,row);if(row.powerId==='smite'&&(r.players||[]).find(p=>p.did===did&&p.heroId===v.heroId)?.heroStats?.smiteEnded271?.includes(row.id))maintenanceEnd270(r,row,'weaponUnavailable271');}else maintenanceEnd270(r,row,'rejected');}
    if(v.result==='applied'&&v.concentration270&&Number((r.players||[]).find(p=>p.did===did)?.build)>=270){
      const x=v.concentration270,actor=powerTarget249(r,row.did,row.target,row.peace249)||(r.players||[]).some(p=>p.did===did&&p.heroId===v.heroId)&&{id:'peace-p:'+did+':'+v.heroId,name:'Заклинатель',netRef:{did,heroId:v.heroId}};
      if(x.kind==='wound'&&typeof x.lostForm==='string'){
        const lost=maintenanceRows270(r).find(a=>a.id===x.lostForm&&a.did===did&&a.heroId===v.heroId&&a.maintenance270.recordKind==='form');
        if(lost)maintenanceEnd270(r,lost,'formDefeated');
      }
      if(actor&&x.kind==='wound'&&(!row.powerKind||row.powerKind==='attack')&&Number.isSafeInteger(x.total)&&x.total>=row.damage&&x.total<=10000&&(x.total===row.damage||row.impact==='electricity'))D.maintenanceConcentrationHost270(r,actor,'wound',x.total,row.id,x.wounds);
      if(actor&&x.kind==='shock'&&(isDefenseShaken237(row)||blindDelivery267(row)||row.trapEffect292?.shock))D.maintenanceConcentrationHost270(r,actor,'shock',4,row.id);
    }
    if(row.shock260&&v.result==='rejected'&&r.battleEpoch===row.epoch&&r.battleRound?.number===row.shockRound260)r.battleRound.shockResults260=(r.battleRound.shockResults260||[]).filter(x=>x.target!==row.target);
    if(row.refundHeal257){var debit=row.refundHeal257;delete row.refundHeal257;if(row.status==='rejected'&&D.healReasonText251(row.healReason251)){var caster=D.get(row.heroId);row.healRefund257=!!(caster&&D.refundHealPP257(caster,debit));}}
    return true;};
  /* b181: one private receipt/notification for each committed incoming damage event. */
  D.netBattleIncomingConcentration270=function(r,x){return (D.S.netReceipts||[]).find(a=>a.id==='battle:'+x.id&&a.masterDid===r.masterDid&&a.roomId===r.roomId)?.concentration270;};
  D.netBattleIncomingApply=function(r,x,weaponChoice271){
    var c=D.campaignHero(r),rows=D.S.netReceipts||[],id='battle:'+x.id,old=rows.find(function(a){return a.id===id&&a.masterDid===r.masterDid&&a.roomId===r.roomId;});if(old)return old.result;
    if(!c||!c.locked||c.id!==x.heroId||x.trapEffect292!==undefined&&(!D.trapEffectValid292(x.trapEffect292)||x.powerKind||x.shock260||!x.trapEffect292.damage&&(x.damage!==0||x.ap!==0))||x.maintenance270&&(x.maintenance270.id!==x.id||x.maintenance270.room!==r.roomId||!x.maintenance270.affected||x.maintenance270.hero!==x.heroId))return 'rejected';
    if(x.powerId==='smite'&&x.powerKind==='effect'&&weaponChoice271===undefined){
      D.requestToastOnce?.(JSON.stringify(['smite271',r.roomId,x.id]),'Сокрушение: выберите оружие. '+D.smiteWarning271,()=>A.smiteGuestOpen271(x.id));
      return null;
    }
    var before=D.cp(c),result='applied',penetrated=false,message='',privateReject='',healReason='',healedWounds257,concentrationDamage270,wasShaken270=D.isShaken(c);
    try{D.withHeroRules(c,function(){
      if(x.shock260){
        if(!D.isShaken(c)||x.shock260==='coin'&&(!c.wild||!(c.res.ben>0)))throw Error('Shock already cleared or no personal coin');
        if(x.shock260==='coin')c.res.ben--;
        shockClear260(c);message=shockText260[x.shock260];
      }else if(x.powerKind==='heal'){
        var beforeWo=c.res.wo;healReason=D.magicHealReason251?.(c,x.powerId,x.woundStamp257)||'';
        if(!D.netPowerHeal||!D.netPowerHeal(c,x.powerId,x.roll,x.woundStamp257)){healReason=healReason||'technical';privateReject=D.healReasonText251(healReason);throw Error('healing rejected');}
        if(D.isHealingPower(x.powerId))healedWounds257=Math.max(0,beforeWo-c.res.wo);message=x.powerId==='succor'?'Получена поддержка: снят шок, уменьшена усталость':'Исцеление: снято ран '+healedWounds257;
      }else if(x.powerKind==='effect'){
        if(blindDelivery267(x)){
          if(!applyDefenseShaken237(c))throw Error('form requires manual adjudication');
          if(x.note==='blindFull267')togglePowerState267(c,'blindFull267',true);
        }else if(isDefenseShaken237(x)){if(!applyDefenseShaken237(c))throw Error('form requires manual adjudication');}
        else if(!D.netApplyTimedPower||!D.netApplyTimedPower(c,x.powerId,x.roll,x.powerId==='smite'?weaponChoice271:x.note||'',x.maintenance270))throw Error('unknown timed power');
        if((blindDelivery267(x)||isDefenseShaken237(x))&&!wasShaken270&&D.isShaken(c))concentrationDamage270={kind:'shock'};
        message='На вашего героя наложена сила: '+powerLabel(x)+(x.powerId==='smite'?' · '+D.smiteWarning271:'');
      }else if(x.trapEffect292&&!x.trapEffect292.damage){message='Эффект ловушки';}
      else{
        var extra=D.sceneElectrical&&!x.impactFinal?D.sceneElectrical(c,x.impact):{bonus:0},d=D.dv(c),res=D.calcDamage(x.damage+extra.bonus,d.tough,x.ap,d.arm,D.isShaken(c)),fm=D.formOf&&D.formOf(c),wo=fm?(+fm.wounds||0):c.res.wo;
        D.applyDamage(c,res,true,x.woundStamp257);penetrated=!!res.hit;if(res.wounds>0)concentrationDamage270={kind:'wound',total:x.damage+extra.bonus,wounds:fm?undefined:Math.max(0,c.res.wo-wo),lostForm:fm&&!D.formOf(c)?fm.id:undefined};
        var parts=['Урон: '+(x.damage+extra.bonus)];if(extra.source)parts.push(extra.source);if(x.physicalImpact&&D.impactValue&&D.impactValue('physicalType',x.physicalImpact)===x.physicalImpact)parts.push('Физический тип: '+D.PHYSICAL_TYPES[x.physicalImpact]);
        if(!res.hit)parts.push('Не пробил Стойкость');
        else if(fm){
          var fw=Math.max(0,(+fm.wounds||0)-wo);
          if(fw)parts.push('Раны формы: +'+fw);
          if(!D.formOf(c))parts.push('Форма повержена');
          else if(!fw)parts.push('Без новых ран формы');
        }else{
          var wounds=Math.max(0,c.res.wo-wo);
          if(wounds)parts.push('Раны: +'+wounds);
          if(D.isShaken(c))parts.push('Шок');
          if(c.res.wo>3||(c.states||[]).indexOf('dying')>=0)parts.push('При смерти');
        }
        message=parts.join(' · ');
      }
      if(x.trapEffect292){
        var ef=x.trapEffect292;
        if((ef.shock||ef.fatigue||ef.states.length)&&(D.formOf(c)||c.res.wo>3||c.res.fa+ef.fatigue>2||(c.states||[]).includes('dying')))throw Error('Special state requires manual adjudication');
        if(ef.shock){if(!applyDefenseShaken237(c))throw Error('Shock unavailable');if(!wasShaken270&&!concentrationDamage270)concentrationDamage270={kind:'shock'};}
        if(ef.fatigue){c.res.fa+=ef.fatigue;D.injHealCheck?.(c,false,true);}
        for(var k of ef.states){if(togglePowerState267(c,k,true)&&D.STATE_TURNS[k]&&c.combat?.active){c.stTimers=c.stTimers||{};c.stTimers[k]=D.STATE_TURNS[k];}}
        message+=' · '+[ef.shock?'Шок':'',ef.fatigue?'Усталость +'+ef.fatigue:'',...ef.states.map(k=>D.stateDef(k).n)].filter(Boolean).join(' · ');
      }
    });c.ut=Date.now();}catch(e){Object.keys(c).forEach(function(k){delete c[k];});Object.assign(c,before);result='rejected';}
    var record={id:id,masterDid:r.masterDid,roomId:r.roomId,result:result,penetrated:result==='applied'&&penetrated,at:Date.now(),concentration270:result==='applied'?concentrationDamage270:undefined,maintenance270:!!(x.maintenance270||concentrationDamage270||x.powerId==='smite'),smiteUid271:x.powerId==='smite'&&result==='applied'?weaponChoice271:undefined};
    if(result==='rejected'&&x.powerKind==='heal')record.healReason251=healReason||'technical';if(result==='applied'&&Number.isInteger(healedWounds257))record.healedWounds257=healedWounds257;
    if(result==='applied'&&message)record.notice={id:id,roomId:r.roomId,masterDid:r.masterDid,text:message,kind:x.powerKind==='heal'?'good':x.powerKind==='effect'?'normal':'combat',at:record.at};
    D.S.netReceipts=D.retainNetReceipts270?D.retainNetReceipts270(rows.concat([record])):rows.concat([record]).slice(-2000);try{localStorage.setItem(D.KEY,JSON.stringify(D.S));}catch(e){D.S.netReceipts=rows;Object.keys(c).forEach(function(k){delete c[k];});Object.assign(c,before);return null;}
    if(result==='rejected'&&privateReject&&D.toast)D.toast(privateReject,'i');
    if(result==='applied'){
      if(D.netCommandBarrier)D.netCommandBarrier();
      if(record.notice&&D.netNoticeToast){try{D.netNoticeToast(record.notice);}catch(e){console.warn('Battle damage notification:',e);}}
      D.touch(c);if(D.cur()===c){D.render(true);if(D.dyingMaybe)D.dyingMaybe(c);}
    }return result;
  };
  D.netBattleIncomingHealReason251=function(r,x){return (D.S.netReceipts||[]).find(a=>a.id==='battle:'+x.id&&a.masterDid===r.masterDid&&a.roomId===r.roomId)?.healReason251;};
  D.netBattleIncomingHealed257=function(r,x){return (D.S.netReceipts||[]).find(a=>a.id==='battle:'+x.id&&a.masterDid===r.masterDid&&a.roomId===r.roomId)?.healedWounds257;};
  D.netBattleIncomingPenetrated=function(r,x){var row=(D.S.netReceipts||[]).find(function(a){return a.id==='battle:'+x.id&&a.masterDid===r.masterDid&&a.roomId===r.roomId;});return !!(row&&row.result==='applied'&&row.penetrated);};
  D.netBattleIncomingSmite271=function(r,x){return (D.S.netReceipts||[]).find(a=>a.id==='battle:'+x.id&&a.masterDid===r.masterDid&&a.roomId===r.roomId)?.smiteUid271;};
  function smiteGuestContext271(c,id){
    const api=netOnlApi();if(!api||!c)return null;
    const r=api.campaigns?.().find(z=>D.campaignHero(z)?.id===c.id),b=r&&api.battleReactionView(r.code);
    const x=b?.fresh&&b.data.incoming?.find(z=>z.id===id&&z.heroId===c.id&&z.powerId==='smite'&&z.powerKind==='effect');
    if(!x||(D.S.netReceipts||[]).some(a=>a.id==='battle:'+id&&a.masterDid===r.masterDid&&a.roomId===r.roomId))return null;
    return {r,x,api};
  }
  D.smitePendingHtml271=function(c){
    const api=netOnlApi(),r=c&&api?.campaigns?.().find(z=>D.campaignHero(z)?.id===c.id),b=r&&api.battleReactionView(r.code);
    return (b?.fresh?b.data.incoming||[]:[]).filter(x=>smiteGuestContext271(c,x.id)).map(x=>'<button class="btn bg sm" data-a="smiteGuestOpen271" data-id="'+esc(x.id)+'">Сокрушение: выбрать оружие</button>').join('');
  };
  A.smiteGuestOpen271=function(id){
    const c=D.cur(),ctx=smiteGuestContext271(c,id);if(!ctx){D.toast('Ожидайте актуальную заявку на листе цели','i');return;}
    const opts=D.smiteOptions271(c);
    D.modal(D.mh('Сокрушение · выбор оружия','<p>'+esc(D.smiteWarning271)+'</p>'+D.fld('Один доступный экземпляр',D.sel('smite-guest271',[['','Выберите'],...opts],''))+'<p class="sub">Отдельный предмет, заряженный магазин или доступный боезапас. Естественное оружие исключено; цель не платит ОС.</p>',
      '<button class="btn bo" data-a="mclose">Позже</button><button class="btn bd" data-a="smiteGuestPick271" data-id="'+esc(id)+'" data-n="reject">Отклонить</button><button class="btn bg" data-a="smiteGuestPick271" data-id="'+esc(id)+'">Применить</button>'));
  };
  A.smiteGuestPick271=function(id,el){
    const c=D.cur(),ctx=smiteGuestContext271(c,id),reject=el?.dataset.n==='reject',uid=reject?'':D.val('smite-guest271');
    if(!ctx||!reject&&!D.smiteBind(c,uid)){D.toast('Выберите доступный экземпляр','i');return;}
    const result=D.netBattleIncomingApply(ctx.r,ctx.x,uid);
    if(!result)return;ctx.api.battleRequest(true);D.mc();D.render(true);
  };
  function damageSender(r,did,heroId){
    var p=(r.players||[]).find(function(x){return x&&x.did===did&&x.heroId===heroId;}),hero=p&&netBattleEntry(r,p);
    var stats=p&&D.netHeroStats&&D.netHeroStats(p.heroStats);return p&&hero&&!hero.dead&&stats&&stats.locked?p:null;
  }
  D.netAttackDetail=function(roll,base,delta){var tn=Math.max(2,base+delta),raises=roll==null||roll<tn?0:Math.floor((roll-tn)/4);return {tn:tn,raises:raises,outcome:roll==null?'manual':roll<tn?'miss':raises?'raise':'hit'};};
  D.netAttackOutcome=function(roll,base,delta){return D.netAttackDetail(roll,base,delta).outcome;};
  // Legacy commands already contain Joker in delta and their damage is final.
  // b203 raw commands exclude authority-owned wound/fatigue and Joker from delta.
  // b204 capability (b203 fix1): exact acknowledged full hero revision, never
  // substitute an older OR newer cache. Master-originated changes fence it too.
  D.netAttackBlocked=function(r,p){
    return (r.resourceOutbox||[]).some(function(x){return x.did===p.did&&x.heroId===p.heroId&&!x.result;})||
      damageRows(r).some(function(x){return x.status==='pending'&&x.delivery&&x.delivery.did===p.did&&x.delivery.heroId===p.heroId;});
  };
  D.netAttackRevisionReady=function(r,p,rev){
    return !!(p&&Number(p.build)>=204&&Number.isSafeInteger(rev)&&rev>0&&p.heroFullHave===rev&&p.heroFullWanted===rev&&
      typeof p.heroAttackToken==='string'&&p.heroAttackToken===(p.attackToken||'')&&Number.isInteger(p.heroStats&&p.heroStats.attackPen)&&
      p.heroStats.attackPen>=0&&p.heroStats.attackPen<=5&&!D.netAttackBlocked(r,p));
  };
  function statblockAttackPenalty235(e,ranged,skill){
    var state=D.stateAtkMods?D.stateAtkMods(e,!ranged).reduce(function(n,m){return n+(m.v||0);},0):0;
    const r=roundRoomFor(e),run=e.running266===1&&r&&!battleMobility266(r,e).quickness?2:0;
    const entangle=D.entangleSkill267(e,D.SK[skill||(ranged?'shooting':'fighting')]?.a);
    return (e.summonAce?0:Math.min(3,e.wo||0))+Math.min(2,e.fa||0)-state+run+(entangle===1?2:0);
  }
  function hostAttackPenalty(p,hero,ally,kind,skill){
    if(ally)return statblockAttackPenalty235(ally,kind==='ranged',skill);
    var st=D.netHeroStats(p.heroStats);
    if(!st)return null;
    return Number.isFinite(st.attackPen)?st.attackPen:Math.min(3,st.wounds||0)+Math.min(2,st.fatigue||0);
  }
  D.combatDisplayStateMods267=function(e){
    const states=e.states||[],r=roundRoomFor(e);
    const derived=r&&localPowerRecipient(r,e);
    return D.stateModsOf(derived?states.filter(id=>!['blindFlash267','blindFull267','entanglePartial267','entangleFull267'].includes(id)):states);
  };
  function entanglePace267(e,pace){
    if(!Number.isFinite(pace))return pace;
    const r=roundRoomFor(e);
    if(r&&localPowerRecipient(r,e))return pace;
    const level=entangleLevel267(e);
    return level===2?0:Math.max(0,pace-(level===1?2:0));
  }
  function battleParry(e){var info=e.netRef&&D.netBattleInfo(e);if(info&&info.stats&&Number.isFinite(info.stats.parry))return info.stats.parry;
    var mods=D.combatDisplayStateMods267(e);return Number.isFinite(e.par)?e.par+(mods.parry||0):4;}
  function battleRawSize269(e){if(!e)return null;var info=e.netRef&&D.netBattleInfo(e);return info&&info.stats?info.stats.size:e.netRef?null:D.gmSizeInfo269(e).size;}
  function battleSize(e){return D.netSizeModifier(battleRawSize269(e));}
  function battleRelativeSize269(attacker,target){return D.relativeSize269(battleSize(target),battleRawSize269(attacker));}
  D.battleRelativeSize269=battleRelativeSize269;
  function grantBattleStat(r,e,did,key){
    if(!e||!did||did==='master'||e.battleHidden||!(r.players||[]).some(function(p){return p.did===did;})||revealKeys(e,did).indexOf(key)>=0)return;
    var owner=battleOwner(r,e);if(owner&&owner.did===did)return;
    var rows=Array.isArray(e.battleReveal)?e.battleReveal:[],row=rows.find(function(x){return x&&x.did===did;});
    if(!row){row={did:did,keys:[]};rows.push(row);}if(!Array.isArray(row.keys))row.keys=[];row.keys.push(key);e.battleReveal=rows;
  }
  function attackLabel(x){return x.attackOutcome?({miss:'Промах',hit:'Попадание',raise:'Попадание · '+(x.attackRaises||1)+' подъём(ов)',manual:x.noDamage?'Промах (вручную)':'Попадание (вручную)',gone:'Цель уже выбыла'}[x.attackOutcome]||'Атака'):'';}
  function attackResolution253(x){var hit=attackLabel(x);if(x.noDamage)return hit||'Промах';var outcome=x.status==='pending'?(x.delivery?'Ожидает подтверждения цели':'Ожидает ведущего'):x.status==='rejected'?'Эффект не применён'+(D.healReasonText251(x.healReason251)?' · '+D.healReasonText251(x.healReason251):''):x.manualRecord||x.powerKind==='manual'?'Учтено вручную':x.effect253||'Применено';return [hit,outcome].filter(Boolean).join(' · ');}
  function appendDamage(r,rows,row){if(r.battleRound?.phase==='active')row.round266=r.battleRound.number;var live=x=>x.status==='pending'||!!x.maintenance270;r.battleDamageRequests=rows.filter(live).concat(rows.filter(x=>!live(x)).slice(-200),row);}
  D.damageFieldFor272=function(r,e){
    if(!r||!e||!automation(r).effects)return 0;
    const target=maintenanceTarget270(r,e),rows=maintenanceRows270(r).filter(x=>x.powerId==='damageField'&&!x.maintenance270.manual&&x.maintenance270.phase==='active'&&maintenanceTargetEqual270(x.maintenance270.target,target));
    return rows.reduce((n,x)=>Math.max(n,x.roll>=8?8:6),0);
  };
  function fieldActor272(r,row,peace){
    if(peace)return peaceRecipients249(r,'master').find(e=>row.did==='master'?localPowerRecipient(r,e)?.id===row.heroId:e.netRef?.did===row.did&&e.netRef?.heroId===row.heroId);
    return roundRows(r).find(e=>row.sourceFighter266?e.id===row.sourceFighter266:row.did==='master'?(e.id===row.heroId||localPowerRecipient(r,e)?.id===row.heroId):e.netRef?.did===row.did&&e.netRef?.heroId===row.heroId);
  }
  function fieldQueue272(r,bearer,victim,event,level,kind,peace){
    if(!bearer||!victim||bearer.id===victim.id||![6,8].includes(level)||typeof event!=='string')return false;
    const checks=areaChecks225(r),pending=pendingReactions(r),epoch=peace?'peace:'+r.id:r.battleEpoch,round=peace?1:r.battleRound?.number;
    if(checks.some(x=>x.rule==='field272'&&x.attack===event))return true;
    if(!epoch||!round||pending.length>=60)return false;
    const owner=battleOwner(r,bearer),remote=owner&&Number(owner.build)>=272;
    const row={id:D.uid(),attack:event,rule:'field272',fieldKind272:kind,dice272:level,victim272:victim.id,epoch,round,peace270:!!peace,source:'Разрушительное поле',sourceId:localPowerRecipient(r,bearer)?.id||bearer.netRef?.heroId||bearer.id,sourceDid:'master',target:bearer.id,targetName:bearer.name,did:remote?owner.did:'master',heroId:remote?owner.heroId:localPowerRecipient(r,bearer)?.id||bearer.id,status:'pending'};
    storeReactionQueue(r,checks,pending.concat(row));return true;
  }
  function fieldOnAttack272(r,row,target){
    if(!row.fieldContact272||row.noDamage||row.attackOutcome==='miss'||row.fieldReaction272)return true;
    const level=D.damageFieldFor272(r,target),actor=fieldActor272(r,row,!!row.peace249);
    if(!level||!actor)return true; // area ended before actual contact was confirmed; do not fabricate
    if(!fieldQueue272(r,target,actor,row.id,level,'attack',!!row.peace249))return false;
    row.fieldReaction272=true;return true;
  }
  function fieldResolve272(r,row,roll,actor){
    if(row.status!=='pending'||!currentReaction(r,row)||!damageNumbers(roll,0))return false;
    const victim=row.peace270?peaceTarget249(r,'master',row.victim272):damageTarget(r,row.victim272);
    if(!victim||damageRows(r).filter(x=>x.status==='pending').length>=100)return false;
    if(!damageRows(r).some(x=>x.requestId===row.id&&x.fieldResponse272)){
      const d={id:D.uid(),requestId:row.id,did:'master',heroId:row.sourceId,sender:'Разрушительное поле',target:victim.id,name:victim.name,mode:automation(r).damage?damageMode(r):'manual',manualRecord:!automation(r).damage,peace249:row.peace270||undefined,epoch:row.peace270?peaceEpoch249(r):r.battleEpoch,status:'pending',at:Date.now(),attackId:row.id,powerId:'damageField',powerKind:'attack',roll:4,damage:roll,ap:0,fieldResponse272:true};
      if(d.mode==='auto'&&!damageDeliver(r,d,victim))return false;
      appendDamage(r,damageRows(r),d);
    }
    closeReaction(row,'resolved',actor,'Физический урон поля');row.roll=roll;return true;
  }
  function fieldManualHost272(r,row,cmd,did){
    const m=row.maintenance270,peace=!r.battleRound,bearer=peace?peaceRecipients249(r,'master').find(x=>maintenanceTargetEqual270(maintenanceTarget270(r,x),m.target)):maintenanceActor270(r,m.target),victim=powerTarget249(r,did,cmd.target272,peace);
    if(row.powerId!=='damageField'||m.phase!=='active'||!bearer||!victim||bearer.id===victim.id||cmd.confirm272!==true||!['contact','grapple'].includes(cmd.kind272)||cmd.kind272==='grapple'&&peace||cmd.epoch272!==(peace?peaceEpoch249(r):r.battleEpoch)||cmd.round272!==(peace?0:r.battleRound.number))return false;
    const event=cmd.kind272==='grapple'?'grapple:'+row.id+':'+victim.id+':'+r.battleEpoch+':'+r.battleRound.number:'contact:'+cmd.id;
    return fieldQueue272(r,bearer,victim,event,row.roll>=8?8:6,cmd.kind272,peace);
  }
  D.fieldContactContext272=function(c){const p=powerContext249(c);return p&&p.b?.fresh?{targets:targetRows(p).filter(x=>x.id!==p.e.id),epoch:p.b.data.battleEpoch||null,round:p.peace?0:p.q.number}:null;};
  A.fieldContactOpen272=function(){
    const c=D.cur(),level=D.damageFieldLevel272(c);if(!level)return;
    const ctx=D.fieldContactContext272(c),net=D.netCampaignPowerSheet249(c);
    if(net&&!ctx){D.toast('Ожидаем актуальные цели кампании','i');return;}
    D.modal(D.mh('Разрушительное поле · 2d'+level,'<p class="sub">Отметьте только фактически подтверждённый контакт. Захваченная цель: один раз в раунд. Без новой атаки или расхода действия.</p>'+
      D.fld('Условие',D.sel('field-kind272',ctx?.round===0?[['contact','Контакт']]:[['contact','Контакт'],['grapple','Захват в текущем раунде']],'contact'))+
      (net?D.fld('Цель',D.sel('field-target272',[['','Выберите'],...ctx.targets.map(x=>[x.id,x.name])],'')):D.fld('Цель за столом',D.inp('field-local-target272','','text'))+D.fld('Физический урон 2d'+level,D.inp('field-local-roll272','','number')))+
      '<label class="tg"><input type="checkbox" id="field-confirm272"> Контакт / захват подтверждён за столом</label>',
      '<button class="btn bo" data-a="mclose">Отмена</button><button class="btn bg" data-a="fieldContactApply272">Подтвердить</button>'));
  };
  A.fieldContactApply272=function(){
    const c=D.cur(),level=D.damageFieldLevel272(c),kind=D.val('field-kind272'),ctx=D.fieldContactContext272(c);
    if(!level||!D.chk('field-confirm272')||!['contact','grapple'].includes(kind))return;
    if(D.netCampaignPowerSheet249(c)){
      const uid=D.val('field-target272'),row=(D.maintenanceNetworkRows270(c)||[]).find(x=>x.power==='damageField'&&x.phase==='active'&&(x.hero===c.id||x.targetHero===c.id));
      if(!ctx||!row||!ctx.targets.some(x=>x.id===uid)||kind==='grapple'&&!ctx.round)return;
      if(D.maintenanceNetworkAction270(c,row.id,'fieldContact272',{target272:uid,kind272:kind,confirm272:true,epoch272:ctx.epoch,round272:ctx.round}))D.mc();
    }else{
      const name=D.val('field-local-target272').trim().slice(0,80),raw=D.val('field-local-roll272'),roll=Number(raw);
      if(!name||raw===''||!damageNumbers(roll,0)||kind==='grapple'&&!c.combat?.active)return;
      const key=kind==='grapple'?JSON.stringify([c.combat?.round,c.res.effects.find(e=>e.powerId==='damageField')?.id,name]):null;
      if(key&&(c.cmb.fieldGrapple272||[]).includes(key)){D.toast('Захват уже учтён в этом раунде','i');return;}
      if(D.inventoryCommit(()=>{if(key)c.cmb.fieldGrapple272=(c.cmb.fieldGrapple272||[]).concat(key).slice(-100);D.combatLog(c,'Разрушительное поле → '+name+': '+roll+' урона за столом');return true;})){D.mc();D.toast('Урон отмечен за столом','ok');D.render(true);}
    }
  };
  D.netBattleDamageApply=function(r,did,v,senderName,powerValidated,impactValidated,peace,attackValidated){
    if(v.fieldContact272===true&&!attackValidated)return 'denied';const actor=(r.players||[]).find(x=>x.did===did&&x.heroId===v.heroId);if(Number(actor?.build)>=272&&actor.heroStats?.formId270&&!attackValidated)return 'denied';
    if(v.powerKind==='effect'&&!powerValidated||(v.impact!==undefined||v.physicalImpact!==undefined)&&!impactValidated)return 'denied';
    if(!(peace?powerValidated&&!r.battleRound&&peaceSender249(r,did,v.heroId):r.battleVisible&&damageSender(r,did,v.heroId))||!damageNumbers(v.damage,v.ap))return 'denied';
    var e=powerTarget249(r,did,v.target,peace);if(!e)return 'denied';
    var rows=damageRows(r),old=rows.find(function(x){return x.requestId===v.id&&x.did===did;});if(old)return old.status==='pending'?'queued':old.status;
    if(rows.filter(function(x){return x.status==='pending';}).length>=100)return 'denied';
    var p=peace?peaceSender249(r,did,v.heroId):damageSender(r,did,v.heroId),mode=damageMode(r),row={id:D.uid(),requestId:v.id,did:did,heroId:v.heroId,sender:senderName||p.heroName||p.name,target:e.id,name:e.name,damage:v.damage,ap:v.ap,mode:mode,epoch:peace?peaceEpoch249(r):r.battleEpoch||null,status:'pending',at:Date.now()};
    if(impactValidated&&(!v.powerId||v.powerKind==='attack')){row.impact=v.impact;row.physicalImpact=v.physicalImpact;if(!v.powerId&&!v.impactConfirmed)row.mode='approval';}var owner=e.netRef&&battleOwner(r,e);if(row.impact==='electricity'&&owner&&Number(owner.build)<214){row.manualRecord=true;row.mode='manual';}
    if((!v.powerId||v.powerKind==='attack')&&!automation(r).damage){row.manualRecord=true;row.mode='manual';}
    if(v.sourceFighter266)row.sourceFighter266=v.sourceFighter266;
    if(v.fieldContact272===true){row.fieldContact272=true;if(v.attackOutcome==='manual'&&row.mode==='auto')row.mode='approval';}if(v.attackId)row.attackId=v.attackId;if(v.attackOutcome){row.attackOutcome=v.attackOutcome;row.attackRoll=v.attackRoll;row.attackRaises=v.attackRaises;row.attackId=v.attackId;row.noDamage=!!v.noDamage;}
    if(peace)row.peace249=true;if(v.powerId){row.powerId=v.powerId;row.powerKind=v.powerKind;row.roll=v.roll;row.note=v.note||'';if(powerValidated&&v.scatter237===true)row.scatter237=true;if(row.powerKind==='manual')row.mode='manual';else if(row.powerKind==='heal'&&automation(r).effects)row.mode='auto';}
    if(powerValidated&&v.areaReview266)row.mode='approval';if(powerValidated&&typeof v.maintenanceVariant270==='string')row.maintenanceVariant270=v.maintenanceVariant270;
    // Both voluntary and resisted transformations need the GM's physical adjudication.
    // Host keeps the exact paid variant; no untrusted target can set the decision.
    if(powerValidated&&row.powerId==='growthShrink'){if(!D.growthChoice269(row.note))return 'denied';row.mode='approval';row.growthCheck269=true;}
    if(row.noDamage){row.status='applied';row.finished=Date.now();}else if(row.mode==='auto'&&(!fieldOnAttack272(r,row,e)||!damageDeliver(r,row,e)))return 'denied';
    appendDamage(r,rows,row);
    return row.status==='pending'?'queued':row.status;
  };
  D.netShockDamageBlocked260=function(r,did,heroId){const p=damageSender(r,did,heroId);return !!p&&(!!r.battleRound&&shockBlocks260(r,netBattleEntry(r,p))||pendingReactions(r).some(x=>x.rule==='concentration270'&&x.casterDid270===did&&x.casterId270===heroId));};
  D.netBattleBatchDamage=function(r,did,v){
    var p=damageSender(r,did,v.heroId),hero=p&&netBattleEntry(r,p);if(!r.battleVisible||!p||!hero||shockBlocks260(r,hero)||!D.netRoundActive(hero)||!r.battleRound||r.battleEpoch!==v.epoch||r.battleRound.number!==v.round||r.battleRound.rev!==v.rev||!Array.isArray(v.targets)||!v.targets.length||v.targets.length>12)return 'denied';
    var ids=new Set();if(v.targets.some(function(x){if(!x||typeof x.id!=='string'||ids.has(x.id)||!damageNumbers(x.damage,x.ap)||!damageTarget(r,x.id))return true;ids.add(x.id);return false;}))return 'denied';
    if(damageRows(r).filter(function(x){return x.status==='pending';}).length+v.targets.length>100)return 'denied';
    var queued=false;for(var i=0;i<v.targets.length;i++){var x=v.targets[i],res=D.netBattleDamageApply(r,did,{id:v.id+':'+i,heroId:v.heroId,target:x.id,damage:x.damage,ap:x.ap});if(res==='denied')throw Error('batch damage rejected');if(res==='queued')queued=true;}return queued?'queued':'applied';
  };
  function allyAttackKind(a){return a&&['shooting','throwing'].indexOf(a.sk)>=0?'ranged':'melee';}
  function statblockAttackAvailable(r,fighter){
    const q=r.battleRound;
    if(!q||!fighter)return false;
    const count=(q.allyAttacks||[]).filter(id=>id===fighter.id).length;
    const capacity=battleMobility266(r,fighter).quickness&&fighter.running266!==1?2:1;
    return count<capacity&&!quicknessPending266(r,fighter);
  }
  function battleFiringUsed266(r,e,key){
    return r.battleRound?.firing266?.find(x=>x.actor===e.id&&x.key===key)?.count||0;
  }
  function recordBattleFiring266(r,e,key,count){
    const q=r.battleRound;
    q.firing266=q.firing266||[];
    const entry=q.firing266.find(x=>x.actor===e.id&&x.key===key);
    if(entry)entry.count+=count;
    else q.firing266.push({actor:e.id,key,count});
  }
  function statblockWeaponReady266(r,e,a,index){
    if(D.entangleSkill267(e,D.SK[a.sk]?.a)===2)return false;
    return a.sk!=='shooting'||!battleMobility266(r,e).quickness||
      battleFiringUsed266(r,e,index)<D.weaponRate266(a);
  }
  function recordStatblockAttack(r,fighter,a,index){
    const q=r.battleRound;
    q.allyAttacks=(q.allyAttacks||[]).concat([fighter.id]);
    if(a?.sk==='shooting')recordBattleFiring266(r,fighter,index,1);
    return true;
  }
  D.netBattleAttackBatch=function(r,did,v){
    if(pendingReactions(r).some(x=>x.rule==='concentration270'&&x.casterDid270===did&&x.casterId270===v.heroId))return 'denied';
    var peace=v.round===0&&v.rev===0,p=peace?peaceSender249(r,did,v.heroId):damageSender(r,did,v.heroId),hero=p&&(peace?{id:'peace-p:'+did+':'+v.heroId}:netBattleEntry(r,p)),q=r.battleRound,ally=null;
    if(peace&&(!p||Number(p.build)<253||q||peaceEpoch249(r)!==v.epoch||D.netHeroStats(p.heroStats)?.shaken||D.netHeroStats(p.heroStats)?.incap||D.netHeroStats(p.heroStats)?.combat?.active||v.allyId!==undefined||v.area!==undefined&&v.area!=='handGrenade'))return 'denied';
    if(v.area==='escape267')return netEscape267(r,p,hero,q,v);
    if(v.area!==undefined)return Number(p?.build)>=272&&p.heroStats?.formId270?'denied':applyGuestGrenade(r,p,hero,q,v);
    if(v.allyId!==undefined){
      var n=npcFind(r,v.allyId),live=n&&npcLive(r,n.id),owner=live&&allyOwner(r,n,live),weapon=live&&Number.isInteger(v.weapon)&&(live.atk||[])[v.weapon];
      if(!p||!owner||owner.did!==did||owner.heroId!==v.heroId||v.token!==n.ownerToken||live.battleHidden||!weapon||v.kind!==allyAttackKind(weapon)||v.man!==''||!Array.isArray(v.targets)||v.targets.length!==1||!v.targets[0]||v.targets[0].id===live.id||v.sizePolicy!=='host'||!q )return 'denied';
      ally=live;hero=live;
    }
    if(p&&Number(p.build)>=272&&!ally){
      const prior=Array.isArray(v.targets)&&damageRows(r).filter(x=>x.attackId===v.id&&x.did===did&&x.heroId===v.heroId);if(prior&&prior.length&&prior.length===v.targets.length)return prior.some(x=>x.status==='pending')?'queued':'applied';
      const f=p.heroStats?.formId270,claim=v.formAttack272;
      if(f){const row=maintenanceRows270(r).find(x=>x.id===f&&x.did===did&&x.heroId===v.heroId&&x.maintenance270.recordKind==='form'&&x.maintenance270.phase==='active'),m=row&&D.mon(row.maintenance270.formMid272||p.heroStats.formMid272),a=m?.atk?.[claim?.index];if(!claim||claim.id!==f||!Number.isInteger(claim.index)||!row||!a||!D.SK[a.sk]||v.kind!==(['shooting','throwing'].includes(a.sk)?'ranged':'melee')||v.man!==''||v.targets?.length!==1||v.fireWeapon266!==undefined||v.weaponUid!==undefined)return 'denied';}
      else if(claim!==undefined)return 'denied';
    }
    if(!p||!hero||!peace&&(shockBlocks260(r,hero)||!r.battleVisible||!D.netRoundActive(hero)||!q||r.battleEpoch!==v.epoch||q.number!==v.round||q.rev!==v.rev)||!Array.isArray(v.targets)||!v.targets.length||v.targets.length>12||['ranged','melee'].indexOf(v.kind)<0)return 'denied';
    if(!peace&&(ally?D.entangleSkill267(ally,D.SK[weapon.sk]?.a)===2:entangleLevel267(hero)===2))return 'denied';
    var oldRows=damageRows(r).filter(function(x){return x.attackId===v.id&&x.did===did;});if(oldRows.length===v.targets.length)return oldRows.some(function(x){return x.status==='pending';})?'queued':'applied';
    if((Number(p.build)>=204&&v.calc!=='raw204')||(v.calc==='raw204'&&!D.netAttackRevisionReady(r,p,v.heroRev)))return 'denied';
    if(ally&&(D.isShaken(ally)||!summonTurnReady(q,ally)||!statblockAttackAvailable(r,ally)||
      !statblockWeaponReady266(r,ally,weapon,v.weapon))||!peace&&!ally&&quicknessPending266(r,hero))return 'denied';
    let checkCount=0;
    if(v.fireWeapon266!==undefined){
      if(peace||ally||v.kind!=='ranged'||Number(p.build)<266||!p.heroRights?.gear||
        typeof v.fireWeapon266!=='string'||!v.fireWeapon266||v.fireWeapon266.length>80)return 'denied';
      const gear=p.heroInventory?.rows?.find(g=>g.uid===v.fireWeapon266);
      const base=gear?.baseId&&D.gd(gear.baseId),w=base&&Object.assign({},base,gear.editDef);
      if(w?.c==='ranged'&&w.sk!=='throwing'){
        checkCount=D.weaponChecks266(w,v.man,v.targets.length);
        if(battleMobility266(r,hero).quickness&&battleFiringUsed266(r,hero,v.fireWeapon266)+checkCount>D.weaponRate266(w))return 'denied';
      }
    }
    var max=v.man==='rapid'?(v.kind==='ranged'?6:3):v.man==='auto'?Math.max(1,Math.min(12,Number(v.rof)||1)):v.man==='suppress'?12:1;
    if(v.targets.length>max||v.targets.some(function(x){return !x||typeof x.id!=='string'||peace&&x.id===hero.id||!powerTarget249(r,did,x.id,peace)||!Number.isInteger(x.delta)||Math.abs(x.delta)>100||x.roll!==null&&(!Number.isInteger(x.roll)||Math.abs(x.roll)>10000)||x.damage!==null&&!damageNumbers(x.damage,x.ap)||!damageNumbers(0,x.ap)||v.sizePolicy==='host'&&(!Number.isInteger(x.manualSize)||Math.abs(x.manualSize)>8);}))return 'denied';
    if(damageRows(r).filter(function(x){return x.status==='pending';}).length+v.targets.length>100)return 'denied';
    if(v.sceneRev!==undefined&&(!D.sceneRevision||Number(p.build)<214||v.sceneRev!==D.sceneRevision(r)||v.targets.some(function(x){return !D.sceneConditionValid(x.condition)||D.sceneAreasValid272&&!D.sceneAreasValid272(r,x.condition);})))return 'denied';if(v.impact!==undefined&&(!D.impactValue||Number(p.build)<214||D.impactValue('extraImpact',v.impact)!==v.impact||v.impact==='unknown'||v.sceneRev===undefined))return 'denied';if(v.physicalImpact!==undefined&&(!D.impactValue||Number(p.build)<214||D.impactValue('physicalType',v.physicalImpact)!==v.physicalImpact||v.physicalImpact==='unknown'||v.sceneRev===undefined))return 'denied';var impactConfirmed=false;if(v.impact!==undefined||v.physicalImpact!==undefined){var gear=p.heroRights&&p.heroRights.gear&&p.heroInventory&&Array.isArray(p.heroInventory.rows)&&p.heroInventory.rows.find(function(g){return g.uid===v.weaponUid;});if(gear&&gear.editDef){var typed=D.impactOf(Object.assign({id:gear.baseId},gear.editDef));if(v.impact!==undefined&&typed.extra!==v.impact||v.physicalImpact!==undefined&&typed.physical!==v.physicalImpact)return 'denied';impactConfirmed=true;}}
    var raw=v.calc==='raw203'||v.calc==='raw204',pen=raw||ally?hostAttackPenalty(p,hero,ally,v.kind,weapon?.sk):0,joker=hero.card&&hero.card.j?2:0;
    if(v.calc!==undefined&&!raw||raw&&(v.sizePolicy!=='host'||pen===null||v.targets.some(function(x){return typeof x.damageFinal!=='boolean'||!Number.isInteger(x.damageDelta)||Math.abs(x.damageDelta)>100||x.damageFinal&&x.damageDelta!==0||x.damage!==null&&!damageNumbers(Math.max(0,x.damage+(x.damageFinal?0:x.damageDelta+joker)),x.ap); })))return 'denied';
    if(v.fieldTouch272!==undefined&&(v.fieldTouch272!==true||v.kind!=='melee'||ally||!D.damageFieldFor272(r,peace?peaceTarget249(r,did,hero.id):hero)))return 'denied';
    if(v.targets.some(x=>x.condition?.fieldContact272===true&&(v.kind!=='melee'||Number(p.build)<272||!D.damageFieldFor272(r,powerTarget249(r,did,x.id,peace)))))return 'denied';
    const area=v.man==='suppress';
    if(v.targets.some(x=>!D.attackProtection266(r,hero,powerTarget249(r,did,x.id,peace),area).allowed))return 'denied';
    var initial=v.targets.map(function(x){
      var e=powerTarget249(r,did,x.id,peace),size=battleRelativeSize269(hero,e),delta=D.attackProtection266(r,hero,e,area).penalty+x.delta-(v.sizePolicy==='host'?(Number.isFinite(size)?size:x.manualSize):0)+(raw||ally?pen-joker:0);
      var hit=automation(r).hits?D.netAttackDetail(x.roll,v.kind==='melee'?battleParry(e):4,delta):{outcome:'manual',raises:0};
      return {entry:e,size:size,outcome:hit.outcome,raises:hit.raises,damage:raw&&x.damage!==null&&!x.damageFinal?Math.max(0,x.damage+x.damageDelta+joker):x.damage};
    }),queued=false;
    for(var i=0;i<v.targets.length;i++){var x=v.targets[i],hit=initial[i],old=damageRows(r).find(function(z){return z.requestId===v.id+':'+i&&z.did===did;});if(old){if(old.status==='pending')queued=true;continue;}
      var noDamage=x.damage===null||hit.outcome==='miss';
      if(!powerTarget249(r,did,x.id,peace)){appendDamage(r,damageRows(r),{id:D.uid(),requestId:v.id+':'+i,did:did,heroId:v.heroId,sender:p.heroName||p.name,target:x.id,name:hit.entry.name,epoch:r.battleEpoch,attackId:v.id,attackOutcome:'gone',noDamage:true,damage:0,ap:x.ap,status:'applied',at:Date.now()});continue;}
      var res=D.netBattleDamageApply(r,did,{id:v.id+':'+i,heroId:v.heroId,sourceFighter266:ally?.id,target:x.id,damage:noDamage?0:hit.damage,ap:x.ap,attackOutcome:hit.outcome,attackRaises:hit.raises,attackRoll:x.roll,attackId:v.id,noDamage:noDamage,fieldContact272:x.condition?.fieldContact272===true,impact:v.impact,physicalImpact:v.physicalImpact,impactConfirmed:impactConfirmed},ally&&ally.name,peace,v.impact!==undefined||v.physicalImpact!==undefined,peace,true);
      if(res==='denied')throw Error('attack batch rejected');if(!peace&&automation(r).hits&&(hit.outcome==='hit'||hit.outcome==='raise'||hit.outcome==='manual'&&!noDamage)){if(v.kind==='melee')grantBattleStat(r,hit.entry,did,'par');if(v.man!=='suppress'&&Number.isFinite(hit.size))grantBattleStat(r,hit.entry,did,'size');}if(res==='queued')queued=true;
    }if(ally)recordStatblockAttack(r,ally,weapon,v.weapon);
    if(checkCount)recordBattleFiring266(r,hero,v.fireWeapon266,checkCount);
    return queued?'queued':'applied';
  };
  D.netBattleResultToast253=function(r,id){var row=damageRows(r).find(x=>x.id===id);if(row)D.toast(row.name+': '+attackResolution253(row)+(row.healRefund257===true?' · ОС возвращены':row.healRefund257===false?' · ОС требуют сверки':''),'i');};
  D.netBattleAttackToast=function(r,did,id){var rows=damageRows(r).filter(function(x){return x.did===did&&x.attackId===id;});if(rows.length)D.toast(rows[0].sender+' → '+rows.map(function(x){return x.name+': '+attackResolution253(x);}).join(' · '),'i');};
  D.netMasterDamageApply=function(e,d,ap){var info=D.netBattleInfo(e),r=info&&info.room,p=info&&info.player;if(!r||!automation(r).damage||!info.stats||!info.stats.locked||!p.heroRights||!p.heroRights.wo||!p.heroRights.sh||Number(p.build)<173||!damageNumbers(d,ap))return false;
    var rows=damageRows(r);if(rows.filter(function(x){return x.status==='pending';}).length>=100)return false;
    var row={id:D.uid(),requestId:D.uid(),did:'master',heroId:'master',sender:'Мастер',target:e.id,name:e.name||p.heroName,damage:d,ap:ap,mode:'auto',epoch:r.battleEpoch||null,status:'pending',at:Date.now()},before=D.cp(D.S);
    if(!damageDeliver(r,row,e))return false;appendDamage(r,rows,row);
    try{localStorage.setItem(D.KEY,JSON.stringify(D.S));}catch(err){D.S=before;return false;}
    if(D.netCommandBarrier)D.netCommandBarrier();D.save();D.render(true);D.netRefresh();D.toast('Урон отправлен: '+(p.heroName||e.name),'ok');return true;
  };
  D.netBattlePowerBatch=function(r,did,v){
    var peace=v.round===0&&v.rev===0, p=peace?peaceSender249(r,did,v.heroId):damageSender(r,did,v.heroId),hero=p&&netBattleEntry(r,p),pw=D.pwr(v.powerId),kind=pw&&peace?peaceKind253(pw,v.note):powerKind(pw);
    if(Number(p?.build)>=272&&p.heroStats?.formId270||pw?.id==='light'&&Number(p?.build)>=272)return 'denied';
    if(p&&pendingReactions(r).some(x=>x.rule==='concentration270'&&x.casterDid270===did&&x.casterId270===v.heroId))return 'denied';
    if(peace&&p&&(D.netHeroStats(p.heroStats)?.shaken||D.netHeroStats(p.heroStats)?.incap||D.netHeroStats(p.heroStats)?.combat?.active))return 'denied';
    var detailed=v.boltCount!==undefined,modern=v.plan236!==undefined,empty=v.emptyArea236===true,scatter=v.scatter237===true,plan=null;
    var self270=v.self270===true&&p&&Number(p.build)>=270&&D.netTimedPower?.(pw?.id)&&!String(v.note||'').startsWith('lower:')&&Array.isArray(v.targets)&&v.targets.length===1&&v.targets[0].id===(peace?'peace-p:'+did+':'+v.heroId:hero?.id);
    if(v.self270!==undefined&&!self270)return 'denied';
    if(v.scatter237!==undefined&&(!scatter||!modern||!p||Number(p.build)<237||pw?.id!=='blast'||!Number.isInteger(v.roll)||v.roll>=4))return 'denied';
    if(modern&&pw?.id==='teleport'&&Number(p?.build)>=239)return 'denied';
    if(modern){
      if(!p||Number(p.build)<236||v.calc!=='raw204'||!v.plan236||typeof v.plan236.variant!=='string'||!Number.isInteger(v.plan236.cost)||!Array.isArray(v.targets))return 'denied';
      plan=powerPlan236(pw,v.plan236.variant,v.targets.length,v.boltCount);
      if(!plan||plan.special&&Number(p.build)<239||plan.cost!==v.plan236.cost||empty&&(!plan.area||v.targets.length!==0)||!empty&&!v.targets.length||v.target!==(v.targets[0]?.id||''))return 'denied';
    }else if(v.emptyArea236!==undefined)return 'denied';
    if(detailed&&(pw?.id!=='bolt'||Number(p?.build)<228||!Number.isInteger(v.boltCount)||
      v.boltCount<1||v.boltCount>3||v.targets?.length!==v.boltCount))return 'denied';
    if(!pw||pw.rg==='на себя'&&!(modern&&pw.id==='invisibility')||pw.id==='smite'&&(!modern||Number(p?.build)<239)||D.pwRouteable&&D.pwRouteable(pw)||!p||(peace?(!modern||r.battleRound||!peacePowerAllowed249(pw,v.note)||peaceEpoch249(r)!==v.epoch):(!hero||shockBlocks260(r,hero)||!r.battleVisible||!D.netRoundActive(hero)||!r.battleRound||r.battleEpoch!==v.epoch||r.battleRound.number!==v.round||r.battleRound.rev!==v.rev))||!Array.isArray(v.targets)||!v.targets.length&&!empty||v.targets.length>12||!Number.isInteger(v.roll)||v.roll<(detailed||scatter?-10000:4)||v.roll>10000||typeof v.note!=='string'||v.note.length>160)return 'denied';
    if(!peace&&quicknessPending266(r,hero))return 'denied';
    if(pw.id==='growthShrink'&&(!modern||Number(p.build)<269||!plan?.special||v.note!==v.plan236.variant||!D.growthChoice269(v.note)||v.targets.length!==1))return 'denied';
    if(plan?.special?.manual)kind='manual';
    if(kind==='effect'&&(!(Number(p.build)>=183)||pw.id==='darksight'&&Number(p.build)<214||pw.id==='smite'&&Number(p.build)<271))kind='manual';
    if(pw.id==='smite'&&kind==='effect'&&v.note!=='')return 'denied';
    if(pw.id==='darksight'&&kind==='effect'&&automation(r).effects&&maintenanceClockMoment270(r.party?.clock)===null)return 'denied';
    if(kind==='effect'&&!D.timedPowerChoice(pw.id,v.note,pw.id==='warriorGift'&&p.heroStats&&Number.isInteger(p.heroStats.rank)?p.heroStats.rank:pw.id==='warriorGift'?-1:null,null))return 'denied';
    if((kind==='attack'&&Number(p.build)>=204&&v.calc!=='raw204')||(v.calc!==undefined&&(v.calc!=='raw204'||kind==='attack'&&v.rawDamage!==true||kind!=='attack'&&!modern||!D.netAttackRevisionReady(r,p,v.heroRev))))return 'denied';
    var extraDamage=v.rawDamage===true&&v.damageFinal===false&&hero?.card&&hero.card.j?2:0;if(v.rawDamage!==undefined&&(v.rawDamage!==true||kind!=='attack'||typeof v.damageFinal!=='boolean'))return 'denied';
    var max=plan?plan.max:pw.id==='bolt'?3:kind==='attack'?12:pw.id==='boostLower'?5:1,seen=new Set();
    if(v.targets.length>max||v.targets.some(function(x){if(!x||typeof x.id!=='string'||(peace?x.id==='peace-p:'+did+':'+v.heroId&&!self270&&!peaceSelf253(pw,v.note):x.id===hero.id&&!self270&&!(modern&&(areaPowerTargets236.has(pw.id)||paidPowerTargets236.has(pw.id)&&!['slow','confusion'].includes(pw.id))))||seen.has(x.id)&&pw.id!=='bolt'||pw.id==='smite'&&kind==='manual'&&(!x.note||typeof x.note!=='string'||!x.note.trim())||x.note!==undefined&&(!modern||kind!=='manual'||typeof x.note!=='string'||x.note.length>100)||!damageNumbers(x.damage,x.ap)||!damageNumbers(x.damage+extraDamage,x.ap)||!powerTarget249(r,did,x.id,peace))return true;var e=powerTarget249(r,did,x.id,peace),owner=e.netRef&&battleOwner(r,e);if(kind==='heal'&&owner&&(Number(owner.build)<174||pw.id==='succor'&&!(peace&&owner.did===did)&&(!owner.heroRights||!owner.heroRights.fa)))return true;seen.add(x.id);return false;}))return 'denied';
    if(detailed&&v.targets.some(function(x){
      return !Number.isInteger(x.attackRoll)||Math.abs(x.attackRoll)>10000||
        x.noDamage!==(x.attackRoll<4)||x.noDamage&&x.damage!==0;
    }))return 'denied';
    if(v.sceneRev!==undefined&&(kind!=='attack'||!D.sceneRevision||Number(p.build)<214||v.sceneRev!==D.sceneRevision(r)||v.targets.some(function(x){return !D.sceneConditionValid(x.condition)||D.sceneAreasValid272&&!D.sceneAreasValid272(r,x.condition);})))return 'denied';if(v.impact!==undefined&&(kind!=='attack'||v.sceneRev===undefined||!D.aspectChoiceValid||!D.aspectChoiceValid(v.aspect,'')||!v.aspect||D.powerImpact(Object.assign({},pw,{aspect:v.aspect}))!==v.impact||v.impact==='unknown'))return 'denied';if(v.aspectEffect!==undefined&&(!v.impact||!D.aspectEffectCompatible||!D.aspectEffectCompatible(pw,v.aspect,v.aspectEffect)||D.aspectCastExtra(Object.assign({},pw,{aspect:v.aspect,aspectEffect:v.aspectEffect})).ap&&v.targets.some(function(x){return x.ap<2;})))return 'denied';
    var defense=!peace&&modern&&Number(p.build)>=237&&powerDefense237(pw.id,v.roll,v.note);
    if(defense&&!empty){
      if(v.reaction!=='powerDefense237')return 'denied';
      return queuePowerDefense237(r,{did:did,heroId:v.heroId,name:p.heroName||p.name},v.id,v.targets,pw,v.roll,v.note)?'queued':'denied';
    }
    if(v.reaction!==undefined){
      if(v.reaction!=='opposedAgility' ||pw.id!=='burst'||Number(p.build)<228)return 'denied';
      var by={did:did,heroId:v.heroId,name:p.heroName||p.name};
      return queuePowerReactions(r,by,v.id,v.targets,v.roll,extraDamage,v.impact)?'queued':'denied';
    }
    if(damageRows(r).filter(function(x){return x.status==='pending';}).length+v.targets.length>100)return 'denied';
    const targetRows=v.targets.map(x=>{
      const e=powerTarget249(r,did,x.id,peace),roll=detailed?x.attackRoll:v.roll;
      const adjusted=kind==='attack'&&protectedPowerRoll266(r,hero,e,pw.id,roll,scatter);
      return {x,e,roll,adjusted};
    });
    if(targetRows.some(x=>x.adjusted?.blocked))return 'denied';
    var queued=false,rejected=false;
    for(const [i,{x,e,roll,adjusted}] of targetRows.entries()){
      const actual=scatter&&e.netRef&&Number(battleOwner(r,e)?.build)<237?'manual':powerDeliveryKind(r,e,pw,kind,v.note);
      const miss=!!(x.noDamage||adjusted?.miss);
      const raises=adjusted?.raises??(detailed?Math.max(0,Math.floor((roll-4)/4)):undefined);
      const outcome=detailed||adjusted?.roll!==undefined?(miss?'miss':raises?'raise':'hit'):undefined;
      const res=D.netBattleDamageApply(r,did,{
        id:v.id+':'+i,heroId:v.heroId,target:x.id,damage:miss?0:x.damage+extraDamage,ap:x.ap,powerId:pw.id,powerKind:actual,roll,
        attackOutcome:outcome,attackRaises:raises,attackId:v.id,attackRoll:detailed?roll:undefined,noDamage:miss,
        note:pw.id==='growthShrink'?v.note:actual==='manual'?[plan?.special?.label,v.note,x.note].filter(Boolean).join(' · ').slice(0,160):v.note,
        impact:v.impact,scatter237:scatter||undefined,areaReview266:adjusted?.review,maintenanceVariant270:plan?.special?.variant
      },null,true,v.impact!==undefined,peace);
      if(res==='denied')throw Error('power batch rejected');
      if(res==='queued')queued=true;if(res==='rejected')rejected=true;
    }
    return queued?'queued':rejected?'rejected':'applied';
  };
  function queueGrowthTarget270(r,row,e){
    const p=e?.netRef&&battleOwner(r,e),q=r.battleRound;
    if(!p||Number(p.build)<270||row.growthPending270||row.status!=='pending'||pendingReactions(r).length>=60)return false;
    const reaction={id:D.uid(),attack:row.id,epoch:q?r.battleEpoch:'peace:'+r.id,round:q?.number||1,rule:'growth270',difficulty:row.roll,
      peace270:!q,source:'Изменение размера',sourceId:row.heroId,sourceDid:row.did,target:e.id,targetName:e.name,did:p.did,heroId:p.heroId,
      growthRow270:row.id,choice:row.note,status:'pending'};
    row.growthPending270=reaction.id;storeReactionQueue(r,areaChecks225(r),pendingReactions(r).concat(reaction));return true;
  }
  function growthReactionResolve270(r,check,roll,actor,willing){
    const row=damageRows(r).find(x=>x.id===check.growthRow270&&x.growthPending270===check.id&&x.status==='pending'&&!x.delivery);
    const target=row&&powerTarget249(r,row.did,row.target,row.peace249);
    if(!row||!target||check.status!=='pending'||!currentReaction(r,check)||typeof willing!=='boolean'||!willing&&(!Number.isSafeInteger(roll)||Math.abs(roll)>10000))return false;
    delete row.growthPending270;
    row.growthDecision269={willing,roll:willing?null:roll};
    if(!willing&&roll>=row.roll){row.status='rejected';row.finished=Date.now();row.effect253='Цель сопротивлялась превращению';}
    else if(!damageDeliver(r,row,target))return false;
    closeReaction(check,'resolved',actor,actor==='master'?'Ведущий внёс итог':'');check.roll=willing?null:roll;check.evaded=!willing&&roll>=row.roll;return true;
  }
  function damageDecision(r,id,apply,d,ap,impactFinal,growthDecision){
    var row=damageRows(r).find(function(x){return x.id===id&&x.status==='pending';});if(!row||row.delivery)return false;
    var e=powerTarget249(r,row.did,row.target,row.peace249);
    var authoredByMaster=row.did==='master'&&!(r.players||[]).some(function(p){return p.did===row.did;});
    if(apply&&(!e||!damageNumbers(d,ap)||(row.peace249?(r.battleRound||peaceEpoch249(r)!==row.epoch||!authoredByMaster&&!peaceSender249(r,row.did,row.heroId)):!authoredByMaster&&(!r.battleVisible||!damageSender(r,row.did,row.heroId)))))return false;
    if(apply&&row.powerId==='smite'&&row.powerKind==='effect'&&!e.netRef){
      const c=localPowerRecipient(r,e),uid=growthDecision?.weapon271;
      if(!c||!D.withHeroRules(c,()=>D.smiteBind(c,uid)))return false;
      row.note=uid;
    }
    if(apply&&row.growthCheck269){
      if(growthDecision?.delegate===true)return queueGrowthTarget270(r,row,e);
      if(row.growthPending270){const t=areaChecks225(r).find(x=>x.id===row.growthPending270);if(!t)return false;return growthReactionResolve270(r,t,growthDecision?.roll,'master',!!growthDecision?.willing);}
      if(!growthDecision||typeof growthDecision.willing!=='boolean'||(!growthDecision.willing&&(!Number.isInteger(growthDecision.roll)||Math.abs(growthDecision.roll)>10000)))return false;
      row.growthDecision269={willing:growthDecision.willing,roll:growthDecision.willing?null:growthDecision.roll};
      if(!growthDecision.willing&&growthDecision.roll>=row.roll){row.status='rejected';row.finished=Date.now();row.effect253='Цель сопротивлялась превращению';return true;}
    }
    if(apply){row.damage=d;row.ap=ap;if(impactFinal===true&&row.impact==='electricity')row.impactFinal=true;if(row.manualRecord){if(!fieldOnAttack272(r,row,e))return false;row.status='applied';row.finished=Date.now();if(row.powerKind==='manual'&&D.maintenanceBeginHost270(r,row,e))maintenanceActivated270(r,row);return true;}if(!fieldOnAttack272(r,row,e)||!damageDeliver(r,row,e))return false;row.appliedDamage=d;row.appliedAP=ap;}else{if(row.growthPending270){const t=areaChecks225(r).find(x=>x.id===row.growthPending270);if(t&&t.status==='pending')closeReaction(t,'cancelled','master','Эффект отклонён');delete row.growthPending270;}row.status='rejected';row.finished=Date.now();}return true;
  }
  function damageCommit(r,id,apply,d,ap,impactFinal,growthDecision){
    var before=D.cp(D.S);if(!damageDecision(r,id,apply,d,ap,impactFinal,growthDecision)){D.toast('Цель, отправитель или запрос больше недоступны','err');return false;}
    D.npcSyncCombat();
    try{localStorage.setItem(D.KEY,JSON.stringify(D.S));}catch(e){D.S=before;D.toast('Не удалось сохранить действие','err');return false;}
    if(D.netCommandBarrier)D.netCommandBarrier();D.save();D.render(true);D.netRefresh();var row=damageRows(r).find(x=>x.id===id);D.toast(apply&&row?row.name+': '+attackResolution253(row)+(D.healReasonText251(row.healReason251)?' · '+D.healReasonText251(row.healReason251):''):'Запрос отклонён','i');return true;
  }
  /* b186: campaign-wide rules live in one shared panel, independent of combat and connection. */
  function campaignRulesHtml(r){
    var a=automation(r),checks=[['damage','Передавать и применять урон'],['hits','Проверять попадание автоматически'],['effects','Применять сетевые эффекты и лечение сил']].map(function(x){return '<label class="tg"><input type="checkbox" id="net-auto-'+x[0]+'"'+(a[x[0]]?' checked':'')+'> '+x[1]+'</label>';}).join('');
    return '<div class="net-campaign-rules"><h4>Снимок правил этой кампании</h4>'+
      '<p class="sub">Отдельный набор для участников этой комнаты. Изменения локальных правил сами по себе сюда не передаются.</p>'+
      (r.rulesData?netRulesSummary(r.rulesData):'<div class="sub">Снимок ещё не создан.</div>')+
      '<div class="net-campaign-actions"><button class="btn bo sm" data-a="netrulescapture" data-id="'+esc(r.id)+'">Обновить из локальных правил</button></div>'+
      '<h4>Заявки урона и сил</h4><div class="fld"><label for="net-damage-mode">Режим обработки</label><select id="net-damage-mode">'+[['manual','Ручной — мастер может исправить числа'],['approval','Подтверждение — принять или отклонить'],['auto','Автоматически — сразу применить']].map(function(x){return '<option value="'+x[0]+'"'+(damageMode(r)===x[0]?' selected':'')+'>'+x[1]+'</option>';}).join('')+'</select></div>'+
      '<h4>Автоматизация боя</h4><div class="net-campaign-checks">'+checks+'</div>'+
      '<p class="sub">Если урон или эффекты выключены, заявки остаются у мастера для учёта за столом. Карты, сообщения, состояния, призыв и локальные расчёты продолжают работать. Скрытые показатели цели не раскрываются автоматически при отключённой проверке попадания.</p>'+
      '<div class="net-campaign-actions"><button class="btn bg sm" data-a="netdamagemodeok" data-id="'+esc(r.id)+'">Сохранить настройки кампании</button></div>'+
      (D.partyRulesHtml?D.partyRulesHtml(r):'')+'</div>';
  }
  A.netcampaignrules=function(id){
    var r=netRoomGet(id);if(!r||D.netIsGuest())return;
    netSubModal(D.mh('Правила кампании · '+r.name,campaignRulesHtml(r),'<button class="btn bo" data-a="netnoticereturn">Закрыть</button>'));
  };
  A.netdamagemodeok=function(id){
    var r=netRoomGet(id),m=D.val('net-damage-mode'),d=document.getElementById('net-auto-damage'),h=document.getElementById('net-auto-hits'),e=document.getElementById('net-auto-effects');
    if(!r||D.netIsGuest()||['manual','approval','auto'].indexOf(m)<0||!d||!h||!e)return;
    r.battleDamageMode=m;r.battleAutomation={damage:d.checked,hits:h.checked,effects:e.checked};D.save();D.render(true);D.netRefresh();D.toast('Настройки кампании сохранены','ok');
  };
  function damageMasterHtml(r,history){
    var rows=damageRows(r),pending=rows.filter(function(x){return x.status==='pending';});
    return (pending.map(function(x){if(x.delivery)return '<div class="net-campaign-card"><b>'+esc(x.sender)+' → '+esc(x.name)+'</b><small>'+(x.powerId?esc(powerLabel(x)):'Урон '+x.damage)+' · ожидает подтверждения цели</small></div>';return '<div class="net-campaign-card"><b>'+esc(x.sender)+' → '+esc(x.name)+'</b><small>'+(x.impact?' · воздействие '+esc(D.IMPACT_TYPES[x.impact]||'не указано'):'')+(x.powerId?esc(powerLabel(x))+' · бросок '+x.roll+(x.note?' · '+esc(x.note):'')+(x.powerKind==='attack'?' · урон '+x.damage+' · ББ '+x.ap:x.powerKind==='manual'?' · эффект учитывается вручную':''):'Урон '+x.damage+' · ББ '+x.ap)+'</small><div class="net-campaign-actions"><button class="btn bg sm" data-a="netdamageaccept" data-room="'+esc(r.id)+'" data-id="'+esc(x.id)+'">'+(x.manualRecord||x.powerKind==='manual'?'Учтено вручную':x.mode==='manual'&&(!x.powerKind||x.powerKind==='attack')?'Проверить числа':'Применить')+'</button><button class="btn bd sm" data-a="netdamagereject" data-room="'+esc(r.id)+'" data-id="'+esc(x.id)+'">Отклонить</button></div></div>';}).join('')||'<p class="sub">Нет заявок урона и сил.</p>')+
      rows.filter(function(x){return x.status!=='pending'&&(history||x.epoch===r.battleEpoch);}).slice(history?-200:-5).reverse().map(function(x){return '<p class="sub">'+esc(x.sender)+' → '+esc(x.name)+' · '+(x.attackOutcome?esc(attackLabel(x))+' · ':'')+(x.status==='applied'?esc(x.effect253||'Учтён'):'Отклонён'+(D.healReasonText251(x.healReason251)?' · '+esc(D.healReasonText251(x.healReason251)):''))+'</p>';}).join('');
  }
  function openGrowthApproval269(r,row){
    var spec=D.growthChoice269(row.note);if(!spec)return;
    const e=powerTarget249(r,row.did,row.target,row.peace249),guest=e?.netRef&&battleOwner(r,e),delegate=Number(guest?.build)>=270&&!row.growthPending270;
    D.modal(D.mh('Изменение размера · '+row.name,'<p class="sub">'+esc(row.sender+' · '+spec.label+' · проверка '+row.roll)+'</p><p>Дистанция — Смекалка. Если цель не согласна, её итог Характера должен быть не ниже '+row.roll+', чтобы избежать превращения. Геометрию, пространство и снаряжение определяет ведущий.</p>'+
      '<label class="tg"><input type="checkbox" id="growth-willing269"> Цель согласна, не сопротивляется</label>'+D.fld('Итог Характера цели (если сопротивляется)',D.inp('growth-resist269','','number')),
      '<button class="btn bo" data-a="mclose">Позже</button><button class="btn bd" data-a="netdamagereject" data-room="'+esc(r.id)+'" data-id="'+esc(row.id)+'">Отклонить</button>'+(delegate?'<button class="btn bg" data-a="growthDelegate270" data-room="'+esc(r.id)+'" data-id="'+esc(row.id)+'">Ответ фактической цели</button>':'')+'<button class="btn bg" data-a="growthApprove269" data-room="'+esc(r.id)+'" data-id="'+esc(row.id)+'">Подтвердить результат</button>'));
  }
  A.growthDelegate270=function(id,el){if(D.netIsGuest())return;const r=netRoomGet(el.dataset.room);if(r&&damageCommit(r,id,true,0,0,false,{delegate:true}))D.mc();};
  A.growthApprove269=function(id,el){
    if(D.netIsGuest())return;var r=netRoomGet(el.dataset.room),row=r&&damageRows(r).find(x=>x.id===id&&x.status==='pending'&&!x.delivery&&x.growthCheck269);
    if(!row)return;var willing=D.chk('growth-willing269'),raw=D.val('growth-resist269'),roll=Number(raw);
    if(!willing&&(raw===''||!Number.isInteger(roll)||Math.abs(roll)>10000)){D.toast('Укажите итог Характера или согласие цели','i');return;}
    if(damageCommit(r,id,true,0,0,false,{willing,roll}))D.mc();
  };
  function openSmiteMaster271(r,row){
    const e=powerTarget249(r,row.did,row.target,row.peace249),c=e&&localPowerRecipient(r,e);if(!c)return;
    const opts=D.withHeroRules(c,()=>D.smiteOptions271(c));
    D.modal(D.mh('Сокрушение · '+esc(c.name),'<p>'+esc(D.smiteWarning271)+'</p>'+D.fld('Один доступный экземпляр',D.sel('smite-master271',[['','Выберите'],...opts],'')),
      '<button class="btn bo" data-a="mclose">Позже</button><button class="btn bd" data-a="netdamagereject" data-room="'+esc(r.id)+'" data-id="'+esc(row.id)+'">Отклонить</button><button class="btn bg" data-a="smiteMasterPick271" data-room="'+esc(r.id)+'" data-id="'+esc(row.id)+'">Применить</button>'));
  }
  A.smiteMasterPick271=function(id,el){
    if(D.netIsGuest())return;const r=netRoomGet(el.dataset.room),row=r&&damageRows(r).find(x=>x.id===id&&x.status==='pending'&&!x.delivery&&x.powerId==='smite'&&x.powerKind==='effect'),e=row&&powerTarget249(r,row.did,row.target,row.peace249),c=e&&localPowerRecipient(r,e),uid=D.val('smite-master271');
    if(!c||!D.withHeroRules(c,()=>D.smiteBind(c,uid))){D.toast('Оружие недоступно','i');return;}
    if(damageCommit(r,id,true,0,0,false,{weapon271:uid}))D.mc();
  };
  A.netdamageaccept=function(id,el){
    var r=netRoomGet(el.dataset.room),row=r&&damageRows(r).find(function(x){return x.id===id&&x.status==='pending';});if(!row)return;
    if(row.growthCheck269){openGrowthApproval269(r,row);return;}if(row.powerId==='smite'&&row.powerKind==='effect'&&localPowerRecipient(r,powerTarget249(r,row.did,row.target,row.peace249)||{})){openSmiteMaster271(r,row);return;}
    if(row.manualRecord||row.mode!=='manual'||row.powerKind&&row.powerKind!=='attack'){damageCommit(r,id,true,row.damage,row.ap);return;}
    D.modal(D.mh('Проверить урон · '+row.name,'<div class="fg"><div class="fld"><label>Урон</label><input id="net-dmg-u" type="number" min="0" max="10000" value="'+row.damage+'"></div><div class="fld"><label>Бронебойность</label><input id="net-dmg-ap" type="number" min="0" max="1000" value="'+row.ap+'"></div></div>'+(row.impact==='electricity'?'<label class="tg"><input id="net-impact-final" type="checkbox"> Уязвимость уже учтена в уроне</label>':'')+'','<button class="btn bo" data-a="mclose">Отмена</button><button class="btn bg" data-a="netdamageok" data-room="'+esc(r.id)+'" data-id="'+esc(id)+'">Применить</button>'));
  };
  A.netdamageok=function(id,el){var r=netRoomGet(el.dataset.room);if(r&&damageCommit(r,id,true,Number(D.val('net-dmg-u')),Number(D.val('net-dmg-ap')),!!(document.getElementById('net-impact-final')||{}).checked))D.mc();};
  A.netdamagereject=function(id,el){var r=netRoomGet(el.dataset.room);if(r)damageCommit(r,id,false,0,0);};
  function openDamageToast(roomId,id){var r=netRoomGet(roomId),q=r&&!D.netIsGuest()&&damageRows(r).find(function(x){return x.id===id&&x.status==='pending'&&!x.delivery;});if(!q){D.toast('Заявка уже рассмотрена или недоступна','i');return;}
    if(q.growthCheck269){openGrowthApproval269(r,q);return;}if(q.powerId==='smite'&&q.powerKind==='effect'&&localPowerRecipient(r,powerTarget249(r,q.did,q.target,q.peace249)||{})){openSmiteMaster271(r,q);return;}
    var adjust=q.mode==='manual'&&!q.manualRecord,body='<p><b>'+esc(q.sender)+' → '+esc(q.name)+'</b></p><p>'+esc(q.powerId?powerLabel(q):'Урон')+' · '+(q.roll?'бросок '+q.roll+' · ':'')+esc(String(q.damage))+' / ББ '+esc(String(q.ap))+'</p>'+(q.note?'<p class="sub">'+esc(q.note)+'</p>':'')+(q.impact?' · воздействие '+esc(D.IMPACT_TYPES[q.impact]||'не указано'):'');
    if(adjust)body+='<div class="fg"><label class="fld">Урон<input id="net-dmg-u" type="number" min="0" max="10000" value="'+q.damage+'"></label><label class="fld">ББ<input id="net-dmg-ap" type="number" min="0" max="1000" value="'+q.ap+'"></label></div>'+(q.impact==='electricity'?'<label class="tg"><input id="net-impact-final" type="checkbox"> Уязвимость уже учтена в уроне</label>':'');
    D.modal(D.mh('Заявка урона / силы',body,'<button class="btn bo" data-a="mclose">Позже</button><button class="btn bd" data-a="netdamagetoast" data-mode="reject" data-room="'+esc(roomId)+'" data-id="'+esc(id)+'">Отклонить</button><button class="btn bg" data-a="netdamagetoast" data-mode="approve" data-room="'+esc(roomId)+'" data-id="'+esc(id)+'">'+(q.manualRecord||q.powerKind==='manual'?'Учтено вручную':'Подтвердить')+'</button>'));
  }
  A.netdamagetoast=function(id,el){var r=netRoomGet(el.dataset.room),q=r&&!D.netIsGuest()&&damageRows(r).find(function(x){return x.id===id&&x.status==='pending'&&!x.delivery;});if(!q){D.toast('Заявка уже рассмотрена','i');D.mc();return;}var apply=el.dataset.mode==='approve',adjust=q.mode==='manual'&&!q.manualRecord;
    if(damageCommit(r,id,apply,adjust?Number(D.val('net-dmg-u')):q.damage,adjust?Number(D.val('net-dmg-ap')):q.ap,adjust&&!!(document.getElementById('net-impact-final')||{}).checked))D.mc();
  };
  D.netDamageToastScan=function(r){if(!r||D.netIsGuest()||!D.requestToastOnce)return;damageRows(r).filter(function(q){return q.status==='pending'&&!q.delivery;}).forEach(function(q){D.requestToastOnce(JSON.stringify(['battle',r.id,q.id]),'Новая заявка '+(q.powerId?'силы':'урона')+': '+q.sender+' → '+q.name,function(){openDamageToast(r.id,q.id);});});};
  function battleMasterControls(r){
    var free=D.S.gm.combat.filter(function(e){return !battleRoomOf(e);}).length;
    return '<div class="net-campaign-actions"><button class="btn bo sm" data-a="netbattlepublish" data-id="'+esc(r.id)+'">'+(r.battleVisible?'Скрыть порядок хода':'Показать порядок хода игрокам')+'</button>'+
      (r.battleVisible?'<button class="btn bo sm" data-a="netbattleinclude" data-id="'+esc(r.id)+'"'+(free?'':' disabled')+'>Привязать бойцов без кампании ('+free+')</button>':'')+'</div>'+netFold(JSON.stringify(['damage',r.id]),'Заявки урона и сил','<div data-damage-room="'+esc(r.id)+'">'+damageMasterHtml(r)+'</div>',true);
  }
  A.netbattlepublish=function(id){
    var r=netRoomGet(id);if(!r)return;var root=netRootBody(),pos=root?root.scrollTop:null;
    if(r.battleVisible){if(warnPendingReactions(r))return;r.battleVisible=false;D.save();if(pos!==null)D.netModal(pos);D.netRefresh();D.render(true);return;}
    D.conf('Показать порядок хода?','Игроки увидят имена, карты и стороны участников боя этой кампании. Свободные бойцы текущего порядка хода будут привязаны к кампании; характеристики остаются закрыты.', 'Показать',function(){
      r.battleVisible=true;D.S.gm.combat.forEach(function(e){if(!battleRoomOf(e))e.combatRoomId=r.id;});D.save();if(pos!==null)D.netModal(pos);D.netRefresh();D.render(true);
    });
  };
  A.netbattleinclude=function(id){
    var r=netRoomGet(id);if(!r||!r.battleVisible)return;if(!D.S.gm.combat.some(function(e){return !battleRoomOf(e);})){D.toast('Нет свободных бойцов без кампании','i');return;}var root=netRootBody(),pos=root?root.scrollTop:null;
    D.conf('Привязать свободных бойцов?','Только бойцы без другой кампании будут добавлены в этот порядок хода.','Добавить',function(){D.S.gm.combat.forEach(function(e){if(!battleRoomOf(e))e.combatRoomId=r.id;});D.save();if(pos!==null)D.netModal(pos);D.netRefresh();D.render(true);});
  };
  D.combatIcon250=function(action,id,icon,label,attrs,pressed){
    return '<button type="button" class="ib combat-icon250" data-a="'+esc(action)+'" data-id="'+esc(id)+'" title="'+esc(label)+'" aria-label="'+esc(label)+'"'+(pressed===undefined?'':' aria-pressed="'+!!pressed+'"')+(attrs||'')+'>'+ic(icon)+'</button>';
  };
  D.netBattleHideButton=function(e){
    return battleRoomOf(e)?D.combatIcon250('netbattlehide',e.id,e.battleHidden?'eyeoff215':'eye215',e.battleHidden?'Показать игрокам':'Скрыть от игроков','',!!e.battleHidden):'';
  };
  A.netbattlehide=function(id){var e=D.find(D.S.gm.combat,id);if(!e||!battleRoomOf(e))return;e.battleHidden=!e.battleHidden;D.save();D.render(true);};
  /* b166: disclosure is a field allowlist, not a redacted copy of a statblock. */
  function battlePublicName(e,did){return String(e.battleNameHidden&&!revealKeys(e,did).includes('name')?(e.battleAlias||('Неизвестное существо · '+String(e.id).slice(-4))):e.name||'').slice(0,80);}
  function revealFields(){return D.AT.map(function(a){return {key:'at:'+a.id,label:a.n};}).concat([{key:'pace',label:'Шаг'},{key:'par',label:'Защита'},{key:'tgh',label:'Стойкость'},{key:'arm',label:'Броня'},{key:'size',label:'Размер'},{key:'skills',label:'Навыки'},{key:'name',label:'Настоящее название (если скрыто)'}]);}
  function revealKeys(e,did){
    var valid=revealFields().map(function(f){return f.key;});
    return Array.from(new Set((Array.isArray(e.battleReveal)?e.battleReveal:[]).filter(function(row){return row&&(row.did==='all'||row.did===did)&&Array.isArray(row.keys);}).reduce(function(a,row){return a.concat(row.keys);},[]))).filter(function(k){return valid.indexOf(k)>=0;});
  }
  function battleOwner(r,e){
    if(e.netRef)return (r.players||[]).find(function(p){return p.did===e.netRef.did&&p.heroId===e.netRef.heroId;});
    if(e.npcRef&&e.npcRef.roomId===r.id)return allyOwner(r,npcFind(r,e.npcRef.npcId),e);
    return null;
  }
  function revealStats(e,did,owned,info){
    var keys=owned?revealFields().map(function(f){return f.key;}):revealKeys(e,did),s=info&&info.stats;
    return revealFields().filter(function(f){return f.key!=='name'&&f.key!=='skills'&&keys.indexOf(f.key)>=0;}).map(function(f){
      var attr=f.key.indexOf('at:')===0, id=f.key.slice(3),v;
      if(s)v=attr?s.attrs[id]:s[({pace:'pace',par:'parry',tgh:'tough',arm:'armor',size:'size'})[f.key]];
      else {v=attr?(id==='strength'?D.gmStrength269(e):e.at&&e.at[id]):f.key==='pace'?D.statblockPace266(e):f.key==='tgh'?D.gmTough269(e):f.key==='size'?D.gmSizeInfo269(e).size:e[f.key];if(attr&&Number.isFinite(v))v=D.dl(v);}
      if(f.key==='par')v=battleParry(e);if(f.key==='pace'&&!s)v=entanglePace267(e,v);return typeof v==='string'||Number.isFinite(v)?{name:f.label,value:String(v)}:null;
    }).filter(Boolean);
  }
  function battlePublicSkills(e,did,owned,info){if(!owned&&revealKeys(e,did).indexOf('skills')<0)return [];var p=info&&D.netProfile&&D.netProfile(info.player.heroProfile);return (info?(p?p.skills:[]):(e.sk||[]).map(function(x){return [x.n,'d'+x.v];})).slice(0,8).map(function(x){return {name:String(x[0]).slice(0,60),value:String(x[1]).slice(0,24)};});}
  function battlePublicState(e,info,owned){
    var s=info&&info.stats,room=e&&woundRoom257(e),fm=room&&!e.netRef&&D.formOf(localPowerRecipient(room,e)),form=!!s?.formId270||!!fm,wo=form?(s?s.formWounds||0:fm.wounds||0):s?s.wounds:e.wo||0,fa=form?0:s?s.fatigue:e.fa||0,sh=s?s.shaken:!!e.sh;
    return {wo:Math.trunc(wo),fa:Math.trunc(fa),sh:sh,incap:wo>(e.wild?3:1)||fa>2||!!(s&&s.incap)||(!s&&(e.states||[]).indexOf('dying')>=0),
      labels:(s?s.states||[]:(e.states||[]).map(function(k){var st=D.stateDef(k);return st&&st.n||String(k);})).filter(label=>owned||!['Ослеплён вспышкой','Полностью ослеплён','В путах','Скован путами'].includes(label)).slice(0,20).map(function(x){return String(x).slice(0,60);})};
  }
  D.netBattleRevealApply=function(r,did,v){
    var e=D.S.gm.combat.find(function(x){return x.id===v.target&&battleRoomOf(x)===r.id;});
    var owner=e&&battleOwner(r,e);
    if(!owner||owner.did!==did||owner.heroId!==v.heroId||typeof v.show!=='boolean'||e.dead)return 'denied';
    if(v.show)e.battleReveal=[{did:'all',keys:revealFields().filter(function(f){return f.key!=='name';}).map(function(f){return f.key;})}];
    else e.battleReveal=[];
    return 'applied';
  };
  A.netguestvisibility=function(id,el){
    var api=netOnlApi(),r=guestBattleRow(el.dataset.code),b=r&&api.battleView(r.code),c=r&&D.campaignHero(r);
    var e=b&&b.data.order.find(function(x){return x.id===id;});
    if(!b||!b.fresh||!c||!e||!e.owned)return;
    api.battleCommand({type:'reveal',target:id,heroId:c.id,show:!e.shared});
  };
  D.netBattleRevealButton=function(e){
    return battleRoomOf(e)?D.combatIcon250('netrevealopen',e.id,'users','Видимость') : '';
  };
  var revealCompose=null;
  A.netrevealopen=function(id,el){
    var e=D.find(D.S.gm.combat,id),r=e&&netRoomGet(battleRoomOf(e));if(!r)return;
    var did=el&&el.dataset.did||'all',p=(r.players||[]).find(function(pl){return pl.did===did;});if(did!=='all'&&!p)return;
    revealCompose={room:r.id,id:id,did:did};
    var rows=Array.isArray(e.battleReveal)?e.battleReveal:[],row=rows.find(function(x){return x.did===did;}),own=row&&Array.isArray(row.keys)?row.keys:[];
    var audiences=[{did:'all',name:'Всем'}].concat((r.players||[]).filter(function(pl){return pl&&pl.did;}).map(function(pl){return {did:pl.did,name:pl.heroName||pl.name};}));
    D.modal(D.mh('Видимость · '+e.name,'<div class="net-campaign-actions">'+audiences.map(function(a){return '<button class="btn '+(a.did===did?'bg':'bo')+' sm" data-a="netrevealopen" data-id="'+esc(id)+'" data-did="'+esc(a.did)+'">'+esc(a.name)+'</button>';}).join('')+'</div><p class="sub">'+(did==='all'?'Видно каждому участнику кампании.':'Личный доступ дополнительно к общему.')+'</p>'+((e.side==='foe'||e.side==='neutral')&&did==='all'?'<div class="fld"><label class="tg"><input type="checkbox" id="battle-name-hidden"'+(e.battleNameHidden?' checked':'')+'> Скрыть настоящее название</label><label>Название для игроков</label><input id="battle-alias" maxlength="80" value="'+esc(e.battleAlias||'')+'" placeholder="Неизвестное существо"></div>':'')+'<div class="net-campaign-actions"><button class="btn bo sm" data-a="netrevealall" data-id="on">Выбрать всё</button><button class="btn bo sm" data-a="netrevealall" data-id="off">Снять всё</button></div><div class="fg">'+revealFields().map(function(f){return '<label class="tg"><input type="checkbox" data-reveal-key="'+esc(f.key)+'"'+(own.indexOf(f.key)>=0?' checked':'')+'> '+esc(f.label)+'</label>';}).join('')+'</div>','<button class="btn bo" data-a="mclose">Отмена</button><button class="btn bg" data-a="netrevealok">Сохранить</button>'));
  };
  A.netrevealall=function(id){if(!revealCompose)return;document.querySelectorAll('[data-reveal-key]').forEach(function(e){if(e.dataset.revealKey!=='name')e.checked=id==='on';});};
  A.netrevealok=function(){
    var p=revealCompose,e=p&&D.find(D.S.gm.combat,p.id),r=p&&netRoomGet(p.room);if(!e||!r||battleRoomOf(e)!==r.id||p.did!=='all'&&!(r.players||[]).some(function(x){return x.did===p.did;}))return;
    var selected=Array.from(document.querySelectorAll('[data-reveal-key]:checked')).map(function(x){return x.dataset.revealKey;}),keys=revealFields().map(function(f){return f.key;}).filter(function(k){return selected.indexOf(k)>=0;});
    if(p.did==='all'&&document.getElementById('battle-name-hidden')){e.battleNameHidden=D.chk('battle-name-hidden');e.battleAlias=D.val('battle-alias').trim().slice(0,80);}
    e.battleReveal=(Array.isArray(e.battleReveal)?e.battleReveal:[]).filter(function(x){return x&&x.did!==p.did;});
    if(keys.length)e.battleReveal.push({did:p.did,keys:keys});
    revealCompose=null;D.mc();D.save();D.render(true);D.toast('Видимость характеристик обновлена','ok');
  };
  /* b170: authoritative per-campaign round; local unrelated combat remains unchanged. */
  function roundRoom(){var id=D.netBattleRoomId();if(id)return netRoomGet(id);var ctx=netGmRoom(),r=ctx&&ctx.room;if(r&&roundRows(r).length&&!D.S.gm.combat.some(function(e){return !battleRoomOf(e)&&!e.dead;}))return r;return localRoundRoom();}
  function localRoundRoom(){var g=D.S.gm;if(!g.initiative&&!g.battleRound)return null;g.id='';return g;}
  function roundRoomFor(e){var id=battleRoomOf(e);return id?netRoomGet(id):localRoundRoom();}
  function roundRows(r){return D.S.gm.combat.filter(function(e){return battleRoomOf(e)===r.id;});}
  function battleLootLive293(r){
    var out=[],add=a=>{if(a&&!out.some(x=>x.did===a.did))out.push(a);};
    for(var e of roundRows(r)){
      if(e.netRef){var m=(r.players||[]).find(x=>x.did===e.netRef.did&&x.heroId===e.netRef.heroId&&!x.kicked);if(m&&Number(m.build)>=287)add({did:m.did,hero:m.heroId,name:m.heroName||m.name||e.name||'Герой',default293:!e.dead});}
      else if(e.npcRef&&e.side==='hero'){var n=npcFind(r,e.npcRef.npcId),c=n&&npcLocalSheet(n);if(c&&c.locked&&!n.summon)add({did:'npc:'+c.id,hero:c.id,name:c.name||e.name,npc293:true,default293:false});}
    }
    for(var m of r.players||[])if(!m.kicked&&m.heroId&&Number(m.build)>=287&&m.battleExit?.epoch===r.battleEpoch&&m.battleExit.heroId===m.heroId)add({did:m.did,hero:m.heroId,name:m.heroName||m.name||'Герой',default293:false});
    return out;
  }
  D.battleLootCandidates293=function(r){if(window.SW_CLOUD_RUNTIME||!r||!r.battleEpoch)return [];var live=battleLootLive293(r),seen=r.lootSeen293?.epoch===r.battleEpoch?r.lootSeen293.people:[];for(var a of seen||[])if(!live.some(x=>x.did===a.did))live.push({...a,default293:false});return live.slice(0,60);};
  D.battleLootFoes293=function(r){return window.SW_CLOUD_RUNTIME||!r?[]:roundRows(r).filter(e=>e.side==='foe'&&!npcFind(r,e.npcRef?.npcId)?.summon).map(e=>({id:e.id,mid:e.mid||'',name:e.name||'Противник'}));};
  D.battleLootButton293=function(){var r=roundRoom();return !window.SW_CLOUD_RUNTIME&&r&&r.id&&r.battleEpoch&&roundRows(r).length?'<button class="btn bo sm" data-a="battleLootOpen293">Назначить добычу</button>':'';};
  A.battleLootOpen293=function(){var r=roundRoom();if(r&&r.id&&!D.netIsGuest())D.battleLootOpen293?.(r);};

  D.mobilityOwnCard266=function(e){
    return !!(e&&roundRoomFor(e)?.battleRound?.mobilitySolo266?.includes(e.id));
  };
  function linkedLeader266(e){
    return D.mobilityOwnCard266(e)?null:summonOwner219(e)||localAllyLeader235(e);
  }
  function mobilitySolo266(r){
    return roundRows(r).filter(e=>roundAlive(e)&&!e.netRef&&
      (summonOwner219(e)||localAllyLeader235(e)||battleRoomOf(e)&&battleOwner(r,e)||e.initGroup)&&
      battleMobility266(r,e).quickness===2).map(e=>e.id);
  }
  function prepareMobilityCards266(r){
    if(!r.battleRound){
      const ids=mobilitySolo266(r);
      if(ids.length)r.battleRound={number:1,rev:0,phase:'cards',current:'',done:[],held:[],prepared:{},requests:[],mobilitySolo266:ids};
    }
    const q=r.battleRound;
    if(q?.phase==='cards'&&!q.mobilitySolo266)q.mobilitySolo266=mobilitySolo266(r);
  }
  function roundAlive(e){return !e.dead&&!(e.netRef?battlePublicState(e,D.netBattleInfo(e)).incap:(e.states||[]).indexOf('dying')>=0||(e.wo||0)>(e.wild?3:1)||(e.fa||0)>2);}
  function summonOrder219(rows){
    var out=[],members=new Set(rows);
    rows.forEach(function(e){var owner=linkedLeader266(e);if(owner&&members.has(owner))return;out.push(e);rows.forEach(function(x){if(linkedLeader266(x)===e)out.push(x);});});return out;
  }
  function roundGroups(r){var seen=new Set();return summonOrder219(roundRows(r).filter(roundAlive).sort(function(a,b){return D.cardVal(b.card)-D.cardVal(a.card)||Number(!!b.netRef)-Number(!!a.netRef);})).filter(function(e){var k=D.gmGroupKey(e);if(seen.has(k))return false;seen.add(k);return true;});}
  function memberDone(q,e){return !!(q&&(q.done.indexOf(D.gmGroupKey(e))>=0||(q.memberDone||[]).indexOf(e.id)>=0));}
  function groupRemaining(r,k){var q=r.battleRound;return roundRows(r).filter(function(e){return roundAlive(e)&&D.gmGroupKey(e)===k&&!memberDone(q,e);});}
  function roundPending(r){var q=r.battleRound;return roundGroups(r).filter(function(e){var k=D.gmGroupKey(e);return !q||groupRemaining(r,k).length>0&&(q.held||[]).indexOf(k)<0&&(!r.initiative||!!(D.initHand(r.initiative,k)&&D.initHand(r.initiative,k).confirmed));});}
  function jokerWaiting(r){var q=r.battleRound;return q&&(q.jokers||[]).some(function(k){return (q.held||[]).indexOf(k)>=0&&groupRemaining(r,k).length>0;});}
  function summonTurnReady(q,e){
    if(D.mobilityOwnCard266(e))return true;
    var owner=summonOwner219(e);
    var room=owner?.netRef&&roundRoomFor(owner);
    if(owner?.netRef&&(!room||!(Number(battleOwner(room,owner)?.build)>=232)))return true;
    return !owner||!roundAlive(owner)||memberDone(q,owner);
  }
  function finishSummonDurations(r,q){
    if(!q.summonTicks?.length)return;
    q.summonTicks=q.summonTicks.filter(function(id){
      var owner=roundRows(r).find(function(e){return e.id===id;});
      if(!owner)return false;
      if(roundRows(r).some(e=>roundAlive(e)&&!memberDone(q,e)&&summonOwner219(e)===owner))return true;
      D.maintenanceTickTarget270(r,owner,true);
      if(owner.netRef)owner.netSummonSerial=owner.netTurnSerial;
      else {
        var n=owner.npcRef&&npcFind(r,owner.npcRef.npcId),c=n&&npcLocalSheet(n);
        if(c&&D.summonTick217)D.summonTick217(c,true,function(s){return !s.isTransform;});
      }
      return false;
    });
  }
  // The host's persisted epoch and round are the receipt. A reopened held
  // turn in the same round, repeated commands and saves cannot add six again.
  function battleTime263(r){
    var q=r?.battleRound,epoch=r?.battleEpoch,t=r?.battleTime263;
    if(!q||!epoch)return null;
    if(!t||t.epoch!==epoch||!Number.isSafeInteger(t.lastRound)||t.lastRound<0||t.lastRound>q.number||
      !Number.isSafeInteger(t.seconds)||t.seconds<0||t.seconds%6||t.seconds/6>t.lastRound){
      // A migrated battle starts tracking here; never reconstruct past time.
      t=r.battleTime263={epoch,lastRound:q.phase==='finished'?q.number:q.number-1,seconds:0};
    }
    return t;
  }
  function finishRoundTime263(r,q){
    var t=battleTime263(r);
    if(!t||q.number<=t.lastRound||!Number.isSafeInteger(t.seconds+6))return;
    t.lastRound=q.number;t.seconds+=6;
    if(D.clockRound263)D.clockRound263(r,'round:'+r.battleEpoch+':'+q.number);
  }
  D.battleDuration263=function(r){return r&&r.battleRound?battleTime263(r)?.seconds||0:0;};
  D.battleDurationBar263=function(){
    var r=roundRoom(),q=r?.battleRound,t=q?D.battleDuration263(r):r?0:D.S.gm.legacyBattleSeconds263||0;
    return (q||D.S.gm.combat.length)?'<span class="b battle-time263" aria-label="Длительность боя">Бой '+D.duration263(t)+'</span>':'';
  };
  function roundReconcile(r,skipClock){
    var q=r.battleRound;if(!q)return;
    battleTime263(r);
    if(q.phase!=='active')return;
    finishSummonDurations(r,q);
    var pending=roundPending(r),old=q.current;
    if(!pending.some(function(e){return D.gmGroupKey(e)===q.current;})){q.current=q.suspended&&pending.some(function(e){return D.gmGroupKey(e)===q.suspended;})?q.suspended:pending.length?D.gmGroupKey(pending[0]):'';q.suspended='';if(old!==q.current)q.rev++;if(!pending.length&&!jokerWaiting(r)){if(!skipClock)finishRoundTime263(r,q);q.phase='finished';q.rev++;}}
  }
  D.netRoundReconcile=function(){
    (D.S.rooms||[]).concat(localRoundRoom()?[localRoundRoom()]:[]).forEach(function(r){
      var rows=roundRows(r);if(!rows.length){if(r.battleRound&&r.battleEpoch)r.battleEndedEpoch=r.battleEpoch;delete r.battleRound;delete r.battleTime263;delete r.battleDeck;delete r.battleShuffle;delete r.initiative;delete r.battleEpoch;closePeaceRequests249(r);return;}
      if(!r.battleEpoch)r.battleEpoch=D.uid();
      if(!window.SW_CLOUD_RUNTIME&&r.id)r.lootSeen293={epoch:r.battleEpoch,people:D.battleLootCandidates293(r)};
      rows.forEach(function(e){
        if(!e.netRef&&!e.wild&&!e.dead&&!roundAlive(e)){e.dead=true;e.autoDead=true;}
        // b247 could persist an old summon counter after resetting the turn
        // counter. Repair only that impossible relation, not valid durations.
        if(e.netRef&&Number.isSafeInteger(e.netSummonSerial)&&e.netSummonSerial>(e.netTurnSerial||0))e.netSummonSerial=e.netTurnSerial||0;
      });
      roundReconcile(r);refreshBlindTurns267(r);closePeaceRequests249(r);if(D.sceneNetworkRound&&r.battleRound&&r.battleRound.phase==='active')rows.forEach(function(e){if(e.netRef||e.dead||!e.card)return;var n=e.npcRef&&npcFind(r,e.npcRef.npcId),c=n&&npcLocalSheet(n)||e.fromChar&&D.get(e.fromChar);if(c)D.sceneNetworkRound(c,r.battleEpoch,r.battleRound.number,false);});
    });if(D.sceneCombatEnded)(D.S.chars||[]).forEach(function(c){if(c.sceneState&&c.sceneState.water&&c.sceneState.water.inCombat&&!c.combat.active&&!D.sceneBattleStatus(c))D.sceneCombatEnded(c);});
  };
  D.sceneRoundContext=function(c){if(!c)return null;var e=(D.S.gm.combat||[]).find(function(e){var r=roundRoomFor(e),n=r&&e.npcRef&&npcFind(r,e.npcRef.npcId);return !e.netRef&&!e.dead&&r&&r.battleRound&&(e.fromChar===c.id||n&&n.heroId===c.id);});if(e){var r=roundRoomFor(e);return {epoch:r.battleEpoch,round:r.battleRound.number,active:r.battleRound.phase==='active'&&!!e.card};}if(c.netCombatSync){var p=personalBattle(c);if(p&&p.e&&p.q)return {epoch:p.b.data.battleEpoch,round:p.q.number,active:p.q.phase==='active'&&!!p.e.cardValue};}return null;};
  D.sceneBattleStatus=function(c){return !!D.sceneRoundContext(c);};
  function roundBegin(r){prepareMobilityCards266(r);var q=r.battleRound;if(q&&q.phase!=='cards')return false;
    roundRows(r).forEach(function(e){var owner=linkedLeader266(e);if(owner)e.card=D.cp(owner.card||null);});
    var groups=roundGroups(r),held=(q&&q.held||[]).slice(),eligible=groups.filter(function(e){return held.indexOf(D.gmGroupKey(e))<0;});if(!groups.length||eligible.some(function(e){var h=r.initiative&&D.initHand(r.initiative,D.gmGroupKey(e));return !e.card||r.initiative&&(!h||!h.confirmed);}))return false;
    var jokers=eligible.filter(function(e){return e.card&&e.card.j;}).map(D.gmGroupKey),pending=eligible.filter(function(e){return !e.card.j;});
    r.battleRound={number:q?q.number:1,rev:q?q.rev+1:1,phase:pending.length||jokers.length?'active':'finished',current:pending.length?D.gmGroupKey(pending[0]):'',done:[],memberDone:[],held:held.concat(jokers),jokers:jokers,mobilitySolo266:q?.mobilitySolo266||[],prepared:q&&q.prepared||{},requests:[]};battleTime263(r);return true;
  }
  function roundPrepare(r){
    var q=r.battleRound;if(!q||q.phase!=='finished'||pendingReactions(r).length)return false;battleTime263(r);
    const nextSolo=mobilitySolo266(r),expiredGroups=new Set((q.mobilitySolo266||[]).filter(id=>!nextSolo.includes(id)).map(id=>'e:'+id));
    const held=(q.held||[]).filter(k=>!(q.jokers||[]).includes(k)&&!expiredGroups.has(k));
    if(r.initiative&&!D.initDeckAdvance(r.initiative,held))return false;
    archiveExpiredReactions(r);
    if(r.battleShuffle||roundRows(r).some(function(e){return e.card&&e.card.j;})){delete r.battleDeck;delete r.battleShuffle;}
    roundRows(r).forEach(function(e){if(!roundAlive(e))return;if(e.waitRound!=null&&e.waitRound<=q.number)delete e.waitRound;if(!held.includes(D.gmGroupKey(e))||e.card&&e.card.j)e.card=null;var n=e.npcRef&&npcFind(r,e.npcRef.npcId),c=n&&npcLocalSheet(n);if(!e.stTimers||c&&c.combat&&c.combat.hostFighter===e.id)return;
      e.states=e.states||[];Object.keys(e.stTimers).forEach(function(k){if(--e.stTimers[k]>0)return;delete e.stTimers[k];e.states=e.states.filter(function(s){return s!==k;});if(k==='shaken')e.sh=false;});});
    r.battleRound={number:q.number+1,rev:q.rev+1,phase:'cards',current:'',done:[],memberDone:[],held,mobilitySolo266:nextSolo,prepared:q.prepared||{},requests:[]};return true;
  }
  function roundComplete(r,e,force){var q=r.battleRound;if(!q||q.phase!=='active'||!e||!roundAlive(e)||D.gmGroupKey(e)!==q.current||memberDone(q,e)||!force&&!summonTurnReady(q,e))return false;
    var k=q.current,rows=force?groupRemaining(r,k):[e];
    if(rows.some(x=>shockPending260(r,x)||shockDelivery260(r,x)||pendingReactions(r).some(a=>a.rule==='concentration270'&&(a.target===x.id||a.casterDid270===(x.netRef?.did||'master')&&a.casterId270===(x.netRef?.heroId||localPowerRecipient(r,x)?.id||x.id))))){D.toast('Ожидается результат выхода из Шока','i');return false;}
    q.memberDone=q.memberDone||[];
    rows.forEach(function(x){
      q.memberDone.push(x.id);
      delete x.running266;
      D.maintenanceTickTarget270(r,x);
      if(x.protectionEffects266)x.protectionEffects266=x.protectionEffects266.filter(effect=>effect.maintenanceLink270||--effect.remain>0);
      if(x.netRef){
        if(Number(battleOwner(r,x)?.build)>=232){
          x.netSummonSerial=x.netSummonSerial??(x.netTurnSerial||0);
          q.summonTicks=(q.summonTicks||[]).concat(x.id);
        }
        x.netTurnSerial=(x.netTurnSerial||0)+1;return;
      }
      if(x.summonRef)return;
      var n=x.npcRef&&npcFind(r,x.npcRef.npcId),c=n&&npcLocalSheet(n)||x.fromChar&&D.get(x.fromChar);
      if(!c)return;
      if(c.combat&&c.combat.hostFighter===x.id&&D.combatTick){
        D.withHeroRules(c,function(){D.combatTick(c,true);});
        c.res.card=D.cp(x.card||null);
      }
      if(D.summonTick217&&summonsOf217(c).length){
        if(n?.heroId)q.summonTicks=(q.summonTicks||[]).concat(x.id);
        else D.summonTick217(c,true,function(s){return !s.isTransform;});
      }
    });
    finishSummonDurations(r,q);
    q.rev++;if(!groupRemaining(r,k).length){q.done.push(k);q.current='';roundReconcile(r);}return true;}
  function roundDefer(r,e,prepared){var q=r.battleRound,k=D.gmGroupKey(e);if(!q||q.phase!=='active'||q.current!==k||!roundAlive(e)||memberDone(q,e)||q.suspended||shockPending260(r,e)||shockDelivery260(r,e))return false;q.held=q.held||[];q.held.push(k);q.prepared=q.prepared||{};if(prepared)q.prepared[k]=prepared;q.current='';roundReconcile(r);return true;}
  function roundResume(r,e){var q=r.battleRound,k=D.gmGroupKey(e);if(!q||!roundAlive(e)||q.phase==='cards'||q.suspended||memberDone(q,e)||r.initiative&&!D.initHand(r.initiative,k)||(q.held||[]).indexOf(k)<0)return false;battleTime263(r);q.held=q.held.filter(function(x){return x!==k;});q.requests=(q.requests||[]).filter(function(x){return x!==k;});if(q.prepared)delete q.prepared[k];q.suspended=q.current;q.current=k;q.phase='active';q.rev++;return true;}
  D.netRoundApply=function(r,did,v){
    var q=r.battleRound,e=roundRows(r).find(function(e){return e.id===v.target;}),p=e&&battleOwner(r,e);
    if(!r.battleVisible||!p||p.did!==did||p.heroId!==v.heroId||e.battleHidden)return 'denied';
    if(!q||(Number(p.build)>=248||v.epoch!==undefined)&&v.epoch!==r.battleEpoch||q.number!==v.round||q.rev!==v.rev||!summonTurnReady(q,e))return 'conflict';
    var k=D.gmGroupKey(e);if(v.action==='hold'||v.action==='prepare'){if(v.action==='prepare'&&(typeof v.note!=='string'||!v.note.trim()||v.note.length>160))return 'denied';return roundDefer(r,e,v.action==='prepare'?v.note.trim():'')?'applied':'conflict';}
    if(v.action==='resume'||v.action==='joker'){if((q.held||[]).indexOf(k)<0||q.phase==='cards'||q.suspended)return 'conflict';if(e.card&&e.card.j)return roundResume(r,e)?'applied':'conflict';q.requests=q.requests||[];if(q.requests.indexOf(k)<0){q.requests.push(k);q.rev++;}return 'applied';}
    if(v.action==='run266')return !e.netRef&&Number(p.build)>=266&&declareStatblockRun266(r,e)?'applied':'denied';
    if(v.action&&v.action!=='finish')return 'denied';return roundComplete(r,e,false)?'applied':'conflict';
  };
  function roundCardValid(c){return !!(c&&typeof c==='object'&&(c.j===true||D.CARDS.indexOf(c.r)>=0&&Number.isInteger(c.s)&&c.s>=0&&c.s<4));}
  function roundCardClean(c){return c.j===true?{j:true}:{r:c.r,s:c.s};}
  function roundCardAvailable(r,e,c){var k=D.gmGroupKey(e),rows=roundRows(r).filter(function(x){return !x.dead&&D.gmGroupKey(x)!==k&&x.card;});if(c.j)return new Set(rows.filter(function(x){return x.card.j;}).map(D.gmGroupKey)).size<2;return !rows.some(function(x){return !x.card.j&&x.card.r===c.r&&x.card.s===c.s;});}
  D.netRoundSetCard=function(e,c){var r=roundRoomFor(e);if(!r)return null;prepareMobilityCards266(r);if(r.initiative||!D.netRoundCanCard(e)||!roundCardValid(c)||!roundCardAvailable(r,e,c)){D.toast('Эта карта уже занята или раунд начался','i');return false;}D.gmSetCard(e,roundCardClean(c));if(c.j)r.battleShuffle=true;if(Array.isArray(r.battleDeck)){var i=r.battleDeck.findIndex(function(x){return c.j?x.j:!x.j&&x.r===c.r&&x.s===c.s;});if(i>=0)r.battleDeck.splice(i,1);}if(r.battleRound)r.battleRound.rev++;return true;};
  D.netRoundCardApply=function(r,did,v){var e=roundRows(r).find(function(e){return e.id===v.target;}),p=e&&battleOwner(r,e),q=r.battleRound;
    if(!r.battleVisible||!p||p.did!==did||p.heroId!==v.heroId||!e.netRef||e.dead||e.battleHidden)return 'denied';
    if(v.deal===true||v.confirm===true){if(Number(p.build)<205||!r.initiative||!q||q.phase!=='cards'||v.epoch!==r.battleEpoch||q.number!==v.round||q.rev!==v.rev||!roundAlive(e)||!D.netRoundCanCard(e))return 'denied';var h=D.initHand(r.initiative,D.gmGroupKey(e));if(v.confirm===true&&v.deal===true||v.confirm===true&&(!h||h.confirmed)||v.deal===true&&h)return 'conflict';return roundVirtual(r,e,v.confirm===true)?'applied':'conflict';}
    if((Number(p.build)>=248||v.epoch!==undefined)&&v.epoch!==r.battleEpoch)return 'conflict';
    if(r.initiative||!roundCardValid(v.card))return 'denied';
    prepareMobilityCards266(r);q=r.battleRound;
    if((q?q.number:1)!==v.round||(q?q.rev:0)!==v.rev||q&&q.phase!=='cards'||!roundCardAvailable(r,e,v.card))return 'conflict';
    if(!q)q=r.battleRound={number:1,rev:0,phase:'cards',current:'',done:[],held:[],prepared:{},requests:[]};
    D.gmSetCard(e,roundCardClean(v.card));if(v.card.j)r.battleShuffle=true;if(Array.isArray(r.battleDeck)){var i=r.battleDeck.findIndex(function(x){return v.card.j?x.j:!x.j&&x.r===v.card.r&&x.s===v.card.s;});if(i>=0)r.battleDeck.splice(i,1);}q.rev++;return 'applied';
  };
  function roundEdges(e){var info=e.netRef&&D.netBattleInfo(e),c=e.fromChar&&D.get(e.fromChar);if(!c&&e.npcRef){var r=netRoomGet(e.npcRef.roomId),n=npcFind(r,e.npcRef.npcId);c=n&&D.get(n.heroId);}return info&&info.stats?info.stats.initEdges||[]:c?D.initEdges(c):e.edges||[];}
  function roundVirtual(r,e,auto){
    prepareMobilityCards266(r);
    e=linkedLeader266(e)||e;
    if(!D.netRoundCanCard(e)||!roundAlive(e))return false;
    if(!r.initiative){
      if(roundRows(r).some(function(x){return roundAlive(x)&&x.card;})){D.toast('Включите колоду на подготовке без назначенных карт','i');return false;}
      r.initiative=D.initDeck();delete r.battleDeck;delete r.battleShuffle;
      if(!r.battleRound)r.battleRound={number:1,rev:1,phase:'cards',current:'',done:[],held:[],prepared:{},requests:[]};
    }
    var k=D.gmGroupKey(e),old=D.initHand(r.initiative,k);if(old&&old.confirmed)return true;var h=old?(old.confirmed?old:D.initDraw(r.initiative,k,[],true)):D.initDraw(r.initiative,k,roundEdges(e),auto,battleMobility266(r,e).quickness===2?8:0);
    if(!h){D.toast('Колода исчерпана. Перераздайте доступный сброс.','i');return false;}
    D.gmSetCard(e,D.initCard(h.best));r.battleRound.rev++;
    return true;
  }
  D.netRoundChoice=function(e){var r=e&&roundRoomFor(e);return r&&r.initiative&&D.initHand(r.initiative,D.gmGroupKey(e));};
  D.netRoundRandom=function(e){var r=roundRoomFor(e);if(!r)return null;if(!D.netRoundCanCard(e))return false;var h=r.initiative&&D.initHand(r.initiative,D.gmGroupKey(e));if(h&&h.confirmed)return true;
    if(!roundVirtual(r,e,false))return false;D.toast(D.initHandText(D.initHand(r.initiative,D.gmGroupKey(e)))+' · повторите для подтверждения','i');return true;};
  D.trapVirtual292=function(r){if(window.SW_CLOUD_RUNTIME||!r||r.initiative||r.battleRound||roundRows(r).some(x=>roundAlive(x)&&x.card))return false;r.initiative=D.initDeck();delete r.battleDeck;delete r.battleShuffle;r.battleRound={number:1,rev:1,phase:'cards',current:'',done:[],held:[],prepared:{},requests:[]};return true;};
  A.netdeckvirtual=function(){var r=roundRoom();if(!r||r.initiative||r.battleRound&&r.battleRound.phase!=='cards'||roundRows(r).some(function(e){return roundAlive(e)&&e.card;})){D.toast('Включение только на новой подготовке без назначенных карт','i');return;}r.initiative=D.initDeck();delete r.battleDeck;delete r.battleShuffle;if(!r.battleRound)r.battleRound={number:1,rev:0,phase:'cards',current:'',done:[],held:[],prepared:{},requests:[]};r.battleRound.rev++;D.save();D.render(true);};
  A.netdeckrecycle=function(){var r=roundRoom();if(r&&r.battleRound&&r.battleRound.phase==='cards'&&D.initDeckRecycle(r.initiative)){r.battleRound.rev++;D.save();D.render(true);}};
  A.netdeckmanual=function(){var r=roundRoom();if(!r||!r.initiative||!r.battleRound||r.battleRound.phase!=='cards'){D.toast('Переключение только при подготовке раунда','i');return;}D.conf('Перейти на реальные карты?','Назначенные карты и отложенные ходы останутся, незавершённый виртуальный выбор будет принят. Виртуальная колода будет сброшена.','Перейти',function(){if(roundRoom()!==r||!r.battleRound||r.battleRound.phase!=='cards')return;delete r.initiative;r.battleRound.rev++;D.save();D.render(true);});};
  var cardWaiting=null;
  D.netRoundCardPick=function(c){var r=activeGuestRoom(),api=netOnlApi(),b=r&&api.battleView(r.code),e=b&&b.data.order.find(function(e){return e.owned&&e.kind==='pc';}),q=b&&b.data.round;
    if(!r||!c||D.campaignHero(r)!==c)return false;if(!e&&b&&b.fresh){if(c.netCombatSync&&b.data.battleEpoch===c.netCombatSync.epoch){D.toast('Мастер ещё не открыл порядок хода','i');return true;}return false;}
    if(!b||!b.fresh){cardWaiting={code:r.code,hero:c.id};D.modal(D.mh('Выбор карты','<p id="net-card-wait">Получаем актуальный раунд от мастера…</p>','<button class="btn bo" data-a="mclose">Отмена</button>'));api.battleRequest(true);setTimeout(function(){var el=document.getElementById('net-card-wait');if(el)el.textContent='Ответ мастера пока не получен. Закройте окно и повторите выбор карты.';},12000);return true;}
    if(e.dead||e.held||q&&q.phase!=='cards'){D.toast('Карты выбираются до начала раунда','i');return true;}
    if(b.data.initiativeMode==='virtual'){
      if(Number(r.masterBuild)<205)return true;
      if(e.initConfirmed){D.toast('Карта уже подтверждена','i');return true;}
      api.battleCommand({type:'card',target:e.id,heroId:c.id,epoch:b.data.battleEpoch,round:q.number,rev:q.rev,deal:!e.initDraw,confirm:!!e.initDraw});return true;
    }
    D.modal.cardSelect(c,function(picked){if(!picked)return;var latest=api.battleView(r.code),lq=latest&&latest.data.round,le=latest&&(latest.data.order||[]).find(function(x){return x.id===e.id&&x.owned&&!x.dead&&!x.held;});
      if(!latest||!latest.fresh||latest.data.battleEpoch!==b.data.battleEpoch||!le||lq&&lq.phase!=='cards'||(lq?lq.number:1)!==(q?q.number:1)){D.toast('Раунд обновился, выберите карту заново','i');api.battleRequest(true);return;}
      api.battleCommand({type:'card',target:e.id,heroId:c.id,epoch:latest.data.battleEpoch,round:lq?lq.number:1,rev:lq?lq.rev:0,card:picked.j?{j:true}:{r:D.CARDS[picked.r],s:picked.s}});});return true;
  };
  D.netCardRetry=function(r){var w=cardWaiting,c=r&&D.campaignHero(r);if(!w||!r||w.code!==r.code||!c||w.hero!==c.id)return;cardWaiting=null;if(!document.getElementById('net-card-wait'))return;D.mc();if(!D.netRoundCardPick(c))D.toast('Герой ещё не добавлен в бой','i');};
  A.netguestcard=function(id,el){var r=guestBattleRow(el.dataset.code),c=r&&D.campaignHero(r);if(c)D.netRoundCardPick(c);};
  D.netRoundHoldButtons=function(e){var r=roundRoomFor(e),q=r&&r.battleRound,k=D.gmGroupKey(e);if(!q||!roundAlive(e)||memberDone(q,e))return '';
    var held=(q.held||[]).indexOf(k)>=0,request=(q.requests||[]).indexOf(k)>=0,note=q.prepared&&q.prepared[k];
    if(held)return '<span class="b">Отложен'+(request?' · запрос игрока':'')+'</span>'+(note?'<span class="sub">'+esc(note)+'</span>':'')+(q.phase!=='cards'&&!q.suspended?'<button class="btn bo sm" data-a="netmasterhold" data-id="'+esc(e.id)+'" data-action="resume" >'+(e.card&&e.card.j?'Начать ход (джокер)':'Разрешить ход')+'</button>':'');
    return q.phase==='active'&&q.current===k&&!q.suspended?D.combatIcon250('netmasterhold',e.id,'clock215','Отложить',' data-action="hold"')+D.combatIcon250('netmasterhold',e.id,'note','Заготовить',' data-action="prepare"'):'';
  };
  A.netmasterhold=function(id,el){var e=D.find(D.S.gm.combat,id),r=e&&roundRoomFor(e);if(!r)return;if(el.dataset.action==='prepare'){D.modal(D.mh('Заготовить действие','<div class="fld"><label>Действие и условие</label><input id="prepare-note" maxlength="160"></div>','<button class="btn bo" data-a="mclose">Отмена</button><button class="btn bg" data-a="netprepareok">Заготовить</button>'));D.ui.netPrepareSend=function(note){if(roundDefer(r,e,note)){D.save();D.render(true);}};return;}if(el.dataset.action==='resume'?roundResume(r,e):roundDefer(r,e,'')){D.save();D.render(true);}};
  D.netRoundActive=function(e){var r=roundRoomFor(e),q=r&&r.battleRound;return q?roundAlive(e)&&!memberDone(q,e)&&q.phase==='active'&&D.gmGroupKey(e)===q.current&&(!r.initiative||!!D.initHand(r.initiative,q.current)):D.gmSameTurn(e,D.S.gm.combat[D.S.gm.turn||0]);};
  D.netRoundManaged=function(e){var r=roundRoomFor(e);return !!(r&&r.battleRound);};
  D.netRoundDone=function(e){var r=roundRoomFor(e),q=r&&r.battleRound;return memberDone(q,e);};
  function roundDisplay(r,rows){var q=r.battleRound;if(!q)return summonOrder219(rows.slice());function rank(e){return e.dead?5:!roundAlive(e)?4:D.netRoundDone(e)?3:q.jokers&&q.jokers.indexOf(D.gmGroupKey(e))>=0&&(q.held||[]).indexOf(D.gmGroupKey(e))>=0?0:D.netRoundActive(e)?1:2;}
    return summonOrder219(rows.slice().sort(function(a,b){return rank(a)-rank(b)||D.cardVal(b.card)-D.cardVal(a.card);}));}
  D.netCombatSections=function(list,guest,render){list=list.slice().sort(function(a,b){function active(e){return guest?e.active&&!e.summonerPending&&!e.completed: D.netRoundActive(e)&&summonTurnReady(roundRoomFor(e)?.battleRound,e);}return Number(!!active(b))-Number(!!active(a));});var groups=[[],[],[],[]],head=['','Ход завершён','Выбыли из текущего боя','Мёртвые'];list.forEach(function(e,i){var gone=e.dead?3:(guest?e.state&&e.state.incap:!roundAlive(e))?2:(guest?e.completed:D.netRoundDone(e))?1:0;groups[gone].push({e:e,i:i});});return groups.map(function(rows,k){return rows.length?(k?'<div class="gt" style="border-top:1px solid var(--ln);margin:14px 0 7px;padding-top:8px;color:var(--dim)">'+head[k]+'</div>':'')+rows.map(function(x){return render(x.e,x.i);}).join(''):'';}).join('');};
  D.netRoundDisplay=function(list){var r=roundRoom();return r&&r.battleRound?roundDisplay(r,roundRows(r)).concat(list.filter(function(e){return battleRoomOf(e)!==r.id;})):list;};
  D.netRoundBar=function(){var r=roundRoom();if(!r)return '';var q=r.battleRound,phase=q?q.phase:'cards';return '<span class="b">Раунд '+(q?q.number:1)+' · '+({cards:'Выбор карт',active:'В бою',finished:'Завершён'})[phase]+'</span>'+(r.initiative?'<span class="b">Колода '+r.initiative.pool.length+'</span><button class="btn bo sm" data-a="netdeckrecycle">Сброс в колоду</button><button class="btn bo sm" data-a="netdeckmanual">Реальные карты</button>':'<button class="btn bo sm" data-a="netdeckvirtual">Виртуальная колода</button>')+battleRequestsButton244(r,false)+areaMaster225(r);};
  function battleRemove(r,rows,skipClock){
    var ids=new Set(rows.map(function(e){return e.id;}));if(D.npcSyncCombat)D.npcSyncCombat();
    D.S.gm.combat=D.S.gm.combat.filter(function(e){return !ids.has(e.id);});D.S.gm.turn=0;
    (r.battleDamageRequests||[]).forEach(function(x){if(x.status==='pending'&&!x.delivery&&ids.has(x.target)){x.status='rejected';x.finished=Date.now();}});
    if(r.battleRound)r.battleRound.rev++;roundReconcile(r,skipClock);
  }
  function maintenanceLeaveBattle270(r){
    const w=r.party?.clock,at=maintenanceClockMoment270(w);if(at===null||!w.id)return;
    for(const row of maintenanceRows270(r)){const m=row.maintenance270;if(m.clockId||!(m.remain>0))continue;
      m.clockId=w.id;m.end=at+m.remain*6;m.period*=6;m.roundClock=true;maintenanceTouch270(r,m);maintenanceSyncHost270(r,row);}
  }
  D.netRoundFinish=function(r,force){
    if(!r||!force&&(pendingReactions(r).length||roundRows(r).some(e=>shockPending260(r,e))))return false;
    var rows=roundRows(r);if(!rows.length&&!r.battleRound)return false;
    if(r.battleRound)D.lootBattleFinish287?.(r,rows,r.battleEpoch);
    r.battleEndedEpoch=r.battleEpoch||null;
    maintenanceLeaveBattle270(r);
    if(force)pendingReactions(r).forEach(function(row){if(row.rule==='concentration270')maintenanceResolveConcentration270(r,row,-10000,'master');else closeReaction(row,'cancelled','master','Бой завершён принудительно');});
    archiveExpiredReactions(r);
    var keep=rows.filter(function(e){return e.side==='hero'||e.netRef;}),remove=rows.filter(function(e){return keep.indexOf(e)<0;});
    battleRemove(r,remove,true);
    damageRows(r).forEach(function(x){
      // A delivery already has authority approval and awaits the recipient's receipt.
      if(x.status==='pending'&&!x.delivery){x.status='rejected';x.finished=Date.now();}
    });
    npcList(r).forEach(function(n){if(n.summon&&n.summon.corpse)n.summon.corpseSceneEnded=true;});
    delete r.sight266;
    keep.forEach(function(e){if(e.protectionEffects266)e.protectionEffects266=e.protectionEffects266.filter(x=>x.maintenanceLink270||x.powerId==='growthShrink'&&x.remain>0);delete e.running266;delete e.blindFlashUntil267;delete e.blindStart267;togglePowerState267(e,'blindFlash267',false);e.card=null;e.netTurnSerial=0;delete e.netSummonSerial;delete e.waitRound;});
    delete r.battleRound;delete r.battleTime263;delete r.battleEpoch;delete r.battleDeck;delete r.battleShuffle;delete r.initiative;
    if(keep.length)r.battleEpoch=D.uid();
    (r.players||[]).forEach(function(p){delete p.battleExit;});
    return true;
  };
  D.netRoundLeave=function(r,did,v){var p=(r.players||[]).find(function(x){return x.did===did&&x.heroId===v.heroId;}),e=p&&netBattleEntry(r,p);if(!e||e.id!==v.target||!r.battleEpoch||v.epoch!==r.battleEpoch)return 'denied';
    var rows=roundRows(r).filter(function(x){return x===e||battleOwner(r,x)===p;});
    if(rows.some(e=>shockPending260(r,e)||shockDelivery260(r,e))||pendingReactions(r).some(function(row){return rows.some(function(fighter){return fighter.id===row.target;});}))return 'denied';
    p.battleExit={epoch:r.battleEpoch,fighter:e.id,heroId:p.heroId};
    var summoned=npcList(r).filter(function(n){return n.summon&&n.ownerDid===p.did&&n.ownerHeroId===p.heroId;});
    battleRemove(r,rows);summoned.forEach(function(n){if(n.summon.corpse&&!n.summon.corpseSceneEnded&&!D.S.gm.combat.some(function(e){return e.id===n.summon.corpse.id;}))D.S.gm.combat.push(D.cp(n.summon.corpse));});if(Number(p.build)>=217){summoned.forEach(function(n){if(n.summon.corpse)n.summon.corpseSceneEnded=true;});}else r.npcs=npcList(r).filter(function(n){return summoned.indexOf(n)<0;});return 'applied';
  };
  D.netRoundFinishButton=function(){
    var r=roundRoom();
    return r&&(roundRows(r).length||r.battleRound)?'<button class="btn bd sm" data-a="netbattleend">Завершить бой</button>':'';
  };
  function unfinishedBattle244(r){
    return pendingReactions(r).map(function(row){return [row.id,row.source+' → '+row.targetName];}).concat(
      roundRows(r).filter(e=>shockPending260(r,e)).map(e=>['shock:'+e.id,'Выход из Шока · '+e.name]),
      damageRows(r).filter(function(row){return row.status==='pending'&&!row.delivery;}).map(function(row){
        return [row.id,row.sender+' → '+row.name];
      }));
  }
  function finishBattlePrompt(r){
    var list=unfinishedBattle244(r);
    var warning=list.length?'<p>Незакрытые заявки будут отменены:</p><ul>'+list.map(function(request){
      return '<li>'+esc(request[1])+'</li>';
    }).join('')+'</ul>':'';
    D.modal(D.mh('Завершить бой?',warning+
      '<p>Враги и нейтральные бойцы уйдут из порядка хода. Герои и союзники останутся без карт. Подтверждённые результаты будут доставлены. История сохранится.</p>',
      '<button class="btn bo" data-a="mclose">Назад</button><button class="btn bd" data-a="netbattleendconfirm244" data-id="'+
      esc(r.id)+'" data-epoch="'+esc(r.battleEpoch||'')+'" data-queue="'+esc(JSON.stringify(list.map(function(request){return request[0];})))+'">'+
      (list.length?'Завершить принудительно':'Завершить')+'</button>'));
  }
  A.netbattleend=function(id,el){
    var r=D.ui.areaMasterAnswer225&&el?.dataset.room===D.ui.areaMasterAnswer225.room?netRoomGet(el.dataset.room):roundRoom();
    if(r&&!D.netIsGuest())finishBattlePrompt(r);
  };
  A.netbattleendconfirm244=function(id,el){
    var r=D.ui.areaMasterAnswer225?.room===id?netRoomGet(id):roundRoom();
    if(D.netIsGuest()||!r||r.id!==id||(r.battleEpoch||'')!==el.dataset.epoch)return;
    var requests=unfinishedBattle244(r);
    if(JSON.stringify(requests.map(function(request){return request[0];}))!==el.dataset.queue){
      finishBattlePrompt(r);return;
    }
    if(!D.inventoryCommit(function(){return D.netRoundFinish(r,requests.length>0);})){
      D.toast('Завершение боя не сохранено','err');return;
    }
    D.mc();D.render(true);D.netRefresh();D.toast('Сетевой бой завершён','ok');D.lootOpenAfterBattle287?.(r);
  };
  A.netbattleleave=function(){var c=D.cur(),p=c&&personalBattle(c),api=netOnlApi();if(!p||!p.e||!p.b||!p.b.fresh)return;D.conf('Выйти из боя?','Герой и его союзники выйдут из порядка хода. Кампания останется подключённой. Мастер сможет снова добавить героя.','Выйти',function(){var now=personalBattle(c);if(!now||!now.e||!now.b||!now.b.fresh||now.b.data.battleEpoch!==p.b.data.battleEpoch)return;api.battleCommand({type:'leaveBattle',target:now.e.id,heroId:c.id,epoch:now.b.data.battleEpoch});});};
  D.roundFocus243=function(){var r=roundRoom(),q=r?.battleRound;return q?.phase==='active'?roundDisplay(r,roundRows(r)).find(e=>D.netRoundActive(e)&&summonTurnReady(q,e))?.name||'':!r?D.S.gm.combat[D.S.gm.turn||0]?.name||'':'';};
  D.netRoundDeckCount=function(){
    var r=roundRoom(),deck=r?r.initiative:D.S.gm.initiative;
    if(!deck||!D.initDeckValid(deck))return '';
    var left=deck.pool.length;
    return '<span class="b" title="Карты у бойцов и в сбросе">Вне колоды '+(54-left)+' · осталось '+left+'</span>';
  };
  // The next button completes a single member, not the whole initiative group.
  function lastRoundMember259(r,e){
    var q=r?.battleRound;
    return !!(q?.phase==='active'&&e&&D.netRoundActive(e)&&summonTurnReady(q,e)&&
      !roundRows(r).some(x=>x!==e&&roundAlive(x)&&!memberDone(q,x)&&x.waitRound!==q.number));
  }
  D.netRoundNextLabel=function(){var r=roundRoom(),q=r&&r.battleRound;return !r?'Следующий ход':!q||q.phase==='cards'?'Начать раунд':q.phase==='finished'?'Новый раунд':!q.current&&jokerWaiting(r)?'Ожидаем джокера':lastRoundMember259(r,groupRemaining(r,q.current).find(e=>summonTurnReady(q,e)))?'Завершить раунд':'Завершить ход';};
  D.netRoundNext=function(){var r=roundRoom();if(!r)return false;var q=r.battleRound;
    if(q&&q.phase==='finished'&&warnPendingReactions(r))return true;
    var before=D.cp(D.S),ok=!q||q.phase==='cards'?roundBegin(r):q.phase==='finished'?roundPrepare(r):roundComplete(r,groupRemaining(r,q.current).find(function(e){return summonTurnReady(q,e);}),false);
    if(!ok){var missing=roundGroups(r).filter(function(e){var k=D.gmGroupKey(e),h=r.initiative&&D.initHand(r.initiative,k);return !(q&&q.held||[]).includes(k)&&(!e.card||r.initiative&&(!h||!h.confirmed));});D.toast(q&&q.phase==='active'&&!q.current&&jokerWaiting(r)?'Ожидаем ход джокера':missing.length?'Назначьте и подтвердите карты: '+missing.map(function(e){return e.name;}).join(', '):'Нет живых бойцов или раунд недоступен','i');return true;}if(D.save()===false&&before)D.S=before;D.render(true);return true;};
  D.netRoundDeal=function(){var r=roundRoom();if(!r)return false;var before=D.cp(D.S),q=r.battleRound;if(q&&q.phase!=='cards'){D.toast('Карты раздаются только при подготовке раунда','i');return true;}
    prepareMobilityCards266(r);
    roundGroups(r).forEach(function(e){if((!q||(q.held||[]).indexOf(D.gmGroupKey(e))<0)&&(!e.card||r.initiative&&D.initHand(r.initiative,D.gmGroupKey(e))&&!D.initHand(r.initiative,D.gmGroupKey(e)).confirmed))roundVirtual(r,e,true);});if(D.save()===false){D.S=before;D.toast('Раздача не сохранена','err');}D.render(true);return true;};
  D.netRoundFateButton=function(e){return battleRoomOf(e)&&!e.netRef&&e.wild&&!e.dead&&!roundAlive(e)?'<button class="btn bo sm" data-a="netroundfate" data-id="'+esc(e.id)+'">При смерти: решение</button>':'';};
  A.netroundfate=function(id){var e=D.find(D.S.gm.combat,id);if(!e||!D.netRoundFateButton(e))return;var r=netRoomGet(battleRoomOf(e)),n=e.npcRef&&npcFind(r,e.npcRef.npcId),c=n&&n.heroId&&D.get(n.heroId);D.modal(D.mh('При смерти · '+e.name,'<p>Мастер выбирает исход. Для полного листа NPC доступна существующая таблица увечий.</p>','<button class="btn bo" data-a="mclose">Оставить при смерти</button>'+(c?'<button class="btn bg" data-a="netroundinjury" data-id="'+esc(id)+'">Проверка и увечья</button>':'')+'<button class="btn bd" data-a="netroundkill" data-id="'+esc(id)+'">Убить</button>'));};
  A.netroundkill=function(id){var e=D.find(D.S.gm.combat,id);if(!e||!D.netRoundFateButton(e))return;D.mc();A.gdead(id);};
  A.netroundinjury=function(id){var e=D.find(D.S.gm.combat,id),r=e&&netRoomGet(battleRoomOf(e)),n=e&&e.npcRef&&npcFind(r,e.npcRef.npcId),c=n&&D.get(n.heroId);if(!c||!D.netRoundFateButton(e))return;D.mc();A.open(c.id);if(D.cur()===c&&D.dyingModal)D.dyingModal();};
  D.netRoundCanCard=function(e){var r=roundRoomFor(e),q=r&&r.battleRound;return !q||q.phase==='cards'&&(q.held||[]).indexOf(D.gmGroupKey(e))<0;};
  A.netguestturn=function(id,el){var api=netOnlApi(),r=guestBattleRow(el.dataset.code),b=r&&api.battleView(r.code),c=r&&D.campaignHero(r),q=b&&b.data.round;
    if(!b||!b.fresh||!q||!c||!(b.data.order||[]).some(function(e){return e.id===id&&e.owned&&!e.summonerPending&&(e.active||e.held)&&!e.shock260?.pending&&!e.shock260?.wait;}))return;
    var action=el.dataset.action||'finish';function send(note){api.battleCommand({type:'turn',target:id,heroId:c.id,epoch:b.data.battleEpoch,round:q.number,rev:q.rev,action:action,note:note});}
    if(action==='prepare'){D.modal(D.mh('Заготовить действие','<div class="fld"><label>Действие и условие</label><input id="prepare-note" maxlength="160"></div>','<button class="btn bo" data-a="mclose">Отмена</button><button class="btn bg" data-a="netprepareok">Заготовить</button>'));D.ui.netPrepareSend=send;}else send();
  };
  A.netprepareok=function(){var note=D.val('prepare-note').trim(),send=D.ui.netPrepareSend;if(!note||!send)return;D.ui.netPrepareSend=null;D.mc();send(note);};
  D.netSizeModifier=function(size){return D.sizeScale269?D.sizeScale269(size):null;};

  // A result belongs to one fighter's turn. A pending roll is derived from the
  // authoritative turn and Shaken status, so saving/reloading cannot lose it.
  function shockTurn260(r,e){
    const q=r?.battleRound;
    if(q?.phase!=='active'||!e||!D.netRoundActive(e)||!summonTurnReady(q,e))return false;
    const owner=!e.netRef&&battleOwner(r,e);
    const leader=owner?netBattleEntry(r,owner):localAllyLeader235(e);
    return !leader||leader===e||!roundAlive(leader)||D.gmGroupKey(leader)!==q.current||memberDone(q,leader);
  }
  function shockResult260(r,e){
    return r?.battleRound?.shockResults260?.find(row=>row.target===e.id);
  }
  function shockDelivery260(r,e){
    return e.netRef&&damageRows(r).find(row=>row.target===e.id&&row.shock260&&row.status==='pending'&&row.delivery);
  }
  function shockSheet260(r,e){
    const npc=e.npcRef&&npcFind(r,e.npcRef.npcId);
    return npc&&npcLocalSheet(npc)||e.fromChar&&D.get(e.fromChar)||null;
  }
  function shockFlag260(r,e){
    if(e.netRef)return !!D.netBattleInfo(e)?.stats?.shaken;
    return D.isShaken(shockSheet260(r,e)||e);
  }
  function shockPending260(r,e){
    if(!shockTurn260(r,e)||shockResult260(r,e)||shockDelivery260(r,e)||!shockFlag260(r,e))return false;
    const owner=battleOwner(r,e);
    return !owner||Number(owner.build)>=260;
  }
  function shockBlocks260(r,e){
    const q=r?.battleRound;
    return !!(e&&(shockFlag260(r,e)||shockDelivery260(r,e)||q?.phase==='active'&&!memberDone(q,e)&&shockResult260(r,e)?.outcome==='success'));
  }
  function shockClear260(actor){
    if(actor.res)actor.res.sh=false;else actor.sh=false;
    actor.states=(actor.states||[]).filter(id=>id!=='shaken'&&id!=='blindFull267');
    if(actor.stTimers)delete actor.stTimers.shaken;
  }
  const shockText260={
    fail:'Провал · Шок остаётся. Только свободные действия и обычный Шаг.',
    success:'Успех · Шок снят. До конца хода только свободные действия и обычный Шаг.',
    raise:'Подъём · Шок снят. Можно действовать.',
    coin:'Монета потрачена · Шок снят.'
  };
  function shockOutcome260(roll){return roll<4?'fail':roll<8?'success':'raise';}
  function shockDetails260(c,e){
    const traits=e?.tr||[];
    const construct=c?D.raceTraits(c).repairNotHealing:traits.includes('construct');
    const undead=traits.includes('undead'),regen=traits.includes('regenFast');
    const ignoreWounds=construct||undead||traits.includes('elemental');
    const defense=c&&D.dv(c);
    const wounds=defense?defense.wpen:ignoreWounds?0:Math.min(3,e.wo||0);
    const fatigue=defense?defense.fpen:Math.min(2,e.fa||0);
    const reflexes=c?!!D.ec(c,'combatReflexes'):(e.edges||[]).includes('combatReflexes');
    const card=e?e.card:c.res.card;
    return {
      die:c?D.traitTxt(D.atBase(c,'spirit'),c.atB?.spirit):Number.isFinite(e.at?.spirit)?'d'+e.at.spirit:'',
      wild:c?!!c.wild:!!e.wild,
      wounds:wounds||0,fatigue:fatigue||0,reflexes:reflexes?2:0,construct:construct?2:0,undead:undead?2:0,regen:regen?2:0,joker:card?.j?2:0
    };
  }
  function shockCoinCount260(r,e,c,owner){
    const personal=(c?c.wild:e.wild)?c?c.res.ben:e.ben||0:0;
    return {personal,master:e&&!owner&&e.side==='foe'&&!e.summonRef?D.S.gm.ben||0:0};
  }
  function shockRoomCommit260(r,e,p,choice,roll){
    const q=r.battleRound,active=shockTurn260(r,e),old=shockResult260(r,e),c=shockSheet260(r,e);
    if(!q||!roundAlive(e)||!shockFlag260(r,e)||shockDelivery260(r,e))return false;
    if(choice==='roll'&&(!shockPending260(r,e)||!Number.isInteger(roll)||Math.abs(roll)>10000))return false;
    if(choice!=='roll'&&choice!=='personal'&&choice!=='master')return false;
    const stats=e.netRef&&p&&D.netHeroStats(p.heroStats);
    const coins=shockCoinCount260(r,e,c,p);
    if(choice==='personal'&&!(stats?stats.wild260===true&&stats.bennies>0:coins.personal>0)||choice==='master'&&!(coins.master>0))return false;
    const outcome=choice==='roll'?shockOutcome260(roll):'coin';
    if(e.netRef&&outcome!=='fail'){
      if(!stats||damageRows(r).filter(row=>row.status==='pending').length>=100)return false;
      const row={id:D.uid(),target:e.id,name:e.name,did:'master',heroId:p.heroId,mode:'auto',sender:'Выход из Шока',damage:0,ap:0,
        shock260:outcome,shockRound260:q.number,epoch:r.battleEpoch,status:'pending',at:Date.now(),delivery:{did:p.did,heroId:p.heroId}};
      appendDamage(r,damageRows(r),row);
    }else if(outcome!=='fail'){
      if(choice==='master')D.S.gm.ben--;
      else if(choice==='personal'){if(c)c.res.ben--;else e.ben--;}
      shockClear260(e);
      if(c){shockClear260(c);c.ut=Date.now();}
    }
    if(active&&old?.outcome!=='success'){
      q.shockResults260=(q.shockResults260||[]).filter(row=>row.target!==e.id);
      q.shockResults260.push({target:e.id,outcome});
    }
    q.rev++;
    return true;
  }
  D.netShockAnswer260=function(r,did,v){
    const q=r.battleRound, e=roundRows(r).find(row=>row.id===v.target),p=e&&battleOwner(r,e);
    if(!r.battleVisible||!p||Number(p.build)<260||p.did!==did||p.heroId!==v.heroId||e.battleHidden||
      !q||r.battleEpoch!==v.epoch||q.number!==v.round||q.rev!==v.rev||v.choice==='master')return 'denied';
    return shockRoomCommit260(r,e,p,v.choice,v.roll)?'applied':'denied';
  };
  function shockPublic260(r,e,owner,owned){
    if(!owned||Number(owner.build)<260||!r.battleRound)return undefined;
    const pending=shockPending260(r,e),result=shockResult260(r,e),delivery=shockDelivery260(r,e);
    if(!pending&&!result&&!delivery&&!shockFlag260(r,e))return undefined;
    return {pending,outcome:result?.outcome,wait:!!delivery,noActs:shockBlocks260(r,e),
      personal:e.netRef?undefined:shockCoinCount260(r,e,null,owner).personal,
      dice:e.netRef?undefined:shockDetails260(null,e)};
  }
  function localShockTurn260(c){
    if(!c?.combat?.active||c.combat.hostFighter||c.netCombatSync||D.netCombatManaged(c))return false;
    const hand=c.combat.initiative&&D.initHand(c.combat.initiative,c.id);
    return !hand||hand.confirmed;
  }
  function soloShockResult260(c){
    return c.combat.shock260?.round===c.combat.round?c.combat.shock260.outcome:undefined;
  }
  D.soloShockPending260=function(c){
    return localShockTurn260(c)&&!soloShockResult260(c)&&D.isShaken(c)&&!(c.states||[]).includes('dying');
  };
  D.shockNoActs260=function(c){
    if(!c)return false;
    const local=hostSheetBattle(c);
    if(local?.q.phase==='active')return shockBlocks260(local.room,local.e);
    const guest=personalBattle(c);
    if(guest?.q?.phase==='active'&&guest.e?.shock260?.noActs)return true;
    return !!(c.combat?.active&&(D.isShaken(c)||soloShockResult260(c)==='success'));
  };
  D.shockManualBlocked260=function(c){
    if(!c||!D.isShaken(c))return false;
    const hosted=hostSheetBattle(c);
    if(hosted)return false; // The master retains explicit counter correction on their NPC.
    if(!c.combat?.active&&!c.netCombatSync)return false;
    D.toast('В бою снимите Шок проверкой Характера или монетой','i');return true;
  };
  function soloShockCommit260(c,choice,roll){
    if(!localShockTurn260(c)||!D.isShaken(c)||choice==='roll'&&!D.soloShockPending260(c)||choice==='personal'&&(!c.wild||!(c.res.ben>0)))return false;
    const outcome=choice==='roll'?shockOutcome260(roll):'coin';
    if(!D.inventoryCommit(function(){
      if(choice==='personal')c.res.ben--;
      if(outcome!=='fail')shockClear260(c);
      if(soloShockResult260(c)!=='success')c.combat.shock260={round:c.combat.round,outcome};
      c.ut=Date.now();return true;
    }))return false;
    D.toast(c.name+' · '+shockText260[outcome],'i');return true;
  }

  // Own sheets and already authorised snapshots are the only player sources.
  // This view adds no fields to the campaign payload.
  function orderMemo265(e,r,b){
    if(b){
      if(!b.fresh||!e.owned)return {rows:[],known:false};
      const c=e.kind==='pc'&&D.campaignHero(r);
      const ally=(b.data.allies||[]).find(x=>x.fighterId===e.id&&x.heroId===D.campaignHero(r)?.id);
      const rows=c?D.sheetMemo265?.(c)||[]:[];
      if(ally?.summonId&&!ally.dead)rows.push(summonMemo265(ally.name,ally.remain,'Срок существования'));
      return {rows,controls:c?D.maintenanceMemo270?.(c)||'':ally?D.maintenanceNetworkMemo270?.(D.campaignHero(r),(b.data.maintenance270||[]).filter(x=>x.targetActor===e.id))||'':'',known:!!(c||ally)};
    }
    const n=e.npcRef&&npcFind(r,e.npcRef.npcId),c=localPowerRecipient(r,e);
    const info=e.netRef&&D.netBattleInfo(e),rows=c?D.sheetMemo265?.(c)||[]:[];
    if(info){
      (info.stats?.combat?.effects||[]).forEach(effect=>rows.push({
        name:effect.name,detail:'Описание неизвестно',duration:effect.count>0?effect.count+' рнд':'Срок неизвестен',last:effect.count===1
      }));
      npcList(r).filter(x=>x.summon&&x.ownerDid===info.player.did&&
        x.ownerHeroId===info.player.heroId&&!x.summon.corpse&&!x.fighter.dead).forEach(x=>
          rows.push(summonMemo265(x.fighter.name,x.summon.remain,'Призыв')));
    }
    if(n?.summon&&!e.dead)rows.push(summonMemo265(e.name,n.summon.remain,'Срок существования'));
    const ref=r&&maintenanceTarget270(r,e),related=r?maintenanceRows270(r).filter(x=>maintenanceTargetEqual270(x.maintenance270.target,ref)||c&&x.did==='master'&&x.heroId===c.id):[];
    const controls=related.map(x=>'<div class="sl"><span class="nm">'+esc(powerLabel(x))+'<small>'+esc(x.sender)+' → '+esc(x.name)+' · '+(x.maintenance270.clockId?'игровой срок':x.maintenance270.remain+' рнд')+'</small></span><button class="btn bh xs" data-a="maintenanceGMStop270" data-room="'+esc(r.id)+'" data-id="'+esc(x.id)+'" data-rev="'+x.maintenance270.rev+'">Стоп</button></div>').join('');
    return {rows,controls:(c?D.maintenanceMemo270?.(c)||'':'')+controls,known:!!(c||info?.stats||!e.netRef)};
  }
  function summonMemo265(name,remain,detail){
    return {name,detail,duration:Number.isInteger(remain)&&remain>0?remain+' рнд':'Срок неизвестен',last:remain===1};
  }
  D.orderMemoButton265=function(e,r,b){
    if(!b)r=roundRoomFor(e);
    const count=orderMemo265(e,r,b).rows.length;
    return '<span class="order-memo265"><button type="button" class="btn bo xs'+(count?'':' memo-empty265')+
      '" data-a="orderMemo265" data-id="'+esc(e.id)+'"'+(b?' data-code="'+esc(r.code)+'"':'')+
      ' aria-label="Памятка · '+esc(e.name)+'">'+ic('note')+' <span>Памятка</span>'+(count?' <b>'+count+'</b>':'')+'</button></span>';
  };
  function memoSelection265(id,code){
    if(code){
      const ctx=reactionContext(),b=ctx?.view;
      if(ctx?.r.code!==code||!b)return null;
      const e=(b.data.order||[]).find(x=>x.id===id);
      return e&&{label:e.name,...orderMemo265(e,ctx.r,b)};
    }
    if(D.netIsGuest())return null;
    const e=D.find(D.S.gm.combat,id);
    return e&&{label:e.name,...orderMemo265(e,roundRoomFor(e),null)};
  }
  function memoBody265(m){
    if(!m?.known)return '<p class="sub">Доступных сведений об эффектах нет.</p>';
    if(!m.rows.length)return m.controls||'<p class="sub">Активных эффектов и призывов в памятке нет.</p>';
    return '<ul class="memo-rows265">'+m.rows.map(row=>'<li'+(row.last?' class="memo-last265"':'')+
      '><b>'+esc(row.name)+'</b><span>'+esc(row.duration)+(row.last?' · последний раунд':'')+
      '</span><small>'+esc(row.detail||'Описание неизвестно')+'</small></li>').join('')+'</ul>'+(m.controls||'');
  }
  var memoSelectionKey265=null;
  A.orderMemo265=function(id,el){
    const code=el.dataset.code||'',m=memoSelection265(id,code);
    if(!m)return;
    memoSelectionKey265={id,code};
    D.modal(D.mh('Памятка · '+m.label,'<div id="order-memo-live265">'+memoBody265(m)+'</div>',
      '<button class="btn bo" data-a="mclose">Закрыть</button>'));
  };
  D.refreshMemo265=function(){
    if(!document.getElementById('order-memo-live265')||!memoSelectionKey265)return;
    const {id,code}=memoSelectionKey265;
    updateCampaign('order-memo-live265',memoBody265(memoSelection265(id,code)));
  };

  const protectionPowers266=new Set(['deflection','invisibility']);
  const statblockTimedPowers266=new Set([...protectionPowers266,'speed','quickness','growthShrink','damageField']);
  // Legacy Shield saved a Parry bonus. Its magnitude identifies a raise, but
  // is no longer applied to the defender's Parry.
  D.defensePowerInfo266=function(effects){
    let shield=0,invisible=null;
    for(const effect of Array.isArray(effects)?effects:[]){
      if(!effect)continue;
      if(effect.powerId==='deflection'){
        const raised=effect.raises==null?effect.bonuses?.parry>=4:effect.raises>0;
        shield=Math.max(shield,raised?4:2);
      }else if(effect.powerId==='invisibility'&&typeof effect.id==='string'&&effect.id.length>0&&effect.id.length<=80){
        const notice=effect.raises>0?6:4;
        if(!invisible||notice>=invisible.notice)invisible={id:effect.id,notice};
      }
    }
    return {shield,invisible};
  };
  function defensePowerFor266(r,e){
    return e.netRef?D.netBattleInfo(e)?.stats?.defense266||{shield:0,invisible:null}:
      D.defensePowerInfo266(localPowerRecipient(r,e)?.res.effects||e.protectionEffects266);
  }
  function battleMobility266(r,e){
    return e.netRef?D.netBattleInfo(e)?.stats?.mobility266||{speed:0,quickness:0}:
      D.mobilityEffects266(localPowerRecipient(r,e)?.res.effects||e.protectionEffects266);
  }
  function quicknessPending266(r,e){
    if(!battleMobility266(r,e).quickness)return false;
    const c=localPowerRecipient(r,e),owner=e.netRef&&battleOwner(r,e);
    const id=owner?.heroId||c?.id||e.id,did=owner?.did||'master';
    return damageRows(r).some(x=>x.epoch===r.battleEpoch&&x.round266===r.battleRound?.number&&x.status==='pending'&&
      (x.sourceFighter266?x.sourceFighter266===e.id:x.heroId===id&&x.did===did))||
      pendingReactions(r).some(x=>x.epoch===r.battleEpoch&&x.sourceId===id&&x.sourceDid===did);
  }
  function statblockRunLevel266(r,e){
    if(!r?.battleRound||e.netRef||localPowerRecipient(r,e)||e.running266||
      !roundAlive(e)||!D.netRoundActive(e)||!summonTurnReady(r.battleRound,e)||shockBlocks260(r,e)||
      ['prone','grappled','immobil'].some(id=>e.states?.includes(id))||entangleLevel267(e)===2||!(e.pace>0)||
      r.battleRound.allyAttacks?.includes(e.id))return 0;
    return battleMobility266(r,e).speed;
  }
  function declareStatblockRun266(r,e){
    const level=statblockRunLevel266(r,e);
    if(!level)return false;
    e.running266=level;
    r.battleRound.rev++;
    return true;
  }
  function mobilityView266(r,e){
    const powers=battleMobility266(r,e),run=e.netRef?powers.running||0:e.running266||localPowerRecipient(r,e)?.cmb.running266||0;
    if(!powers.speed&&!powers.quickness&&!run)return undefined;
    return {speed:powers.speed,quickness:powers.quickness,run,canRun:!!statblockRunLevel266(r,e),wait:quicknessPending266(r,e)};
  }
  D.mobilityOrder266=function(e){
    const r=roundRoomFor(e);
    return r?mobilityView266(r,e):null;
  };
  A.statblockRun266=function(id,el){
    if(D.netIsGuest()){
      const api=netOnlApi(),r=guestBattleRow(el.dataset.code),b=r&&api.battleView(r.code),c=r&&D.campaignHero(r),q=b?.data.round;
      if(!b?.fresh||!q||!c||!b.data.order.some(x=>x.id===id&&x.owned&&x.mobility266?.canRun))return;
      api.battleCommand({type:'turn',target:id,heroId:c.id,epoch:b.data.battleEpoch,round:q.number,rev:q.rev,action:'run266'});
      return;
    }
    const e=D.find(D.S.gm.combat,id),r=e&&roundRoomFor(e);
    if(r&&D.inventoryCommit(()=>declareStatblockRun266(r,e))){D.render(true);D.netRefresh();}
  };
  function statblockPace266(r,e){
    if(localPowerRecipient(r,e))return e.pace;
    return e.pace*(battleMobility266(r,e).speed?2:1);
  }
  D.statblockPace266=function(e){const r=roundRoomFor(e);return r?statblockPace266(r,e):e.pace;};
  function sight266(r,attacker,target,effect){
    return (Array.isArray(r.sight266)?r.sight266:[]).find(x=>x.epoch===r.battleEpoch&&x.attacker===attacker?.id&&x.target===target.id&&x.effect===effect.id);
  }
  D.attackProtection266=function(r,attacker,target,area){
    const {shield,invisible}=defensePowerFor266(r,target);
    if(!automation(r).hits)return {allowed:true,penalty:0};
    const sight=invisible&&!area&&sight266(r,attacker,target,invisible);
    // Area templates can include an unseen creature. Raised Invisibility
    // modifies Notice only. An explicit special sense can see clearly.
    return {allowed:!invisible||!!area||!!sight,penalty:shield+(sight&&!sight.clear&&invisible.notice===4?4:0)};
  };

  function protectedPowerRoll266(r,actor,target,pid,raw,scatter){
    if(pid!=='bolt'&&pid!=='blast')return null;
    const defense=D.attackProtection266(r,actor,target,pid==='blast');
    if(!defense.allowed)return {blocked:true};
    if(!defense.penalty)return null;
    if(scatter)return {review:true};
    const roll=raw-defense.penalty;
    return {roll,miss:roll<4,raises:Math.max(0,Math.floor((roll-4)/4))};
  }
  function recordAreaMiss266(r,by,attack,target,roll){
    appendDamage(r,damageRows(r),{
      id:D.uid(),requestId:attack+':'+target.id,did:by.did,heroId:by.heroId,sender:by.name,
      target:target.id,name:target.name,mode:damageMode(r),epoch:r.battleEpoch,status:'applied',
      at:Date.now(),finished:Date.now(),attackId:attack,damage:0,ap:0,attackOutcome:'miss',attackRoll:roll,noDamage:true
    });
  }
  function directTargets266(r,actor,owned){
    if(!owned||!r.battleRound)return undefined;
    const visible=roundRows(r).filter(x=>x!==actor&&(!x.netRef||D.netBattleInfo(x))&&damageTarget(r,x.id)===x).slice(0,120);
    const allowed=visible.filter(x=>D.attackProtection266(r,actor,x,false).allowed);
    return allowed.length===visible.length?undefined:allowed.map(x=>x.id);
  }
  function directView266(p,actor,target){
    if(p.local){
      const r=p.local.room,e=roundRows(r).find(x=>x.id===target.id);
      return !e||D.attackProtection266(r,p.local.e,e,false).allowed;
    }
    return !Array.isArray(actor?.directTargets266)||actor.directTargets266.includes(target.id);
  }
  function setStatblockTimedPower266(e,pid,roll,choice){
    if(!statblockTimedPowers266.has(pid)||!Number.isInteger(roll)||roll<4)return false;
    var size=pid==='growthShrink'?D.growthChoice269(choice):null;if(pid==='growthShrink'){if(!size)return false;size.sizeSteps269=D.growthAppliedSteps269(D.gmSizeInfo269(e).size,size.sizeSteps269);if(!size.sizeSteps269)return false;}
    e.protectionEffects266=(e.protectionEffects266||[]).filter(x=>pid==='growthShrink'||x.powerId!==pid);
    e.protectionEffects266.push({id:D.uid(),powerId:pid,raises:roll>=8?1:0,remain:3,...(size?{sizeSteps269:size.sizeSteps269}: {})});
    return true;
  }
  D.protectionOrderButton266=function(e){
    if(D.netIsGuest())return '';
    const r=roundRoomFor(e);
    if(!r?.battleRound)return '';
    return defensePowerFor266(r,e).invisible||e.protectionEffects266?.length?
      '<button class="btn bo xs" data-a="protectionOrder266" data-id="'+esc(e.id)+'">'+(e.protectionEffects266?.some(x=>!protectionPowers266.has(x.powerId))?'Эффекты сил':'Защита сил')+'</button>':'';
  };
  let protectionDialog266=null;
  A.protectionOrder266=function(id){
    if(D.netIsGuest())return;
    const target=D.find(D.S.gm.combat,id),r=target&&roundRoomFor(target);
    if(!target||!D.protectionOrderButton266(target)||!r)return;
    const {invisible}=defensePowerFor266(r,target);
    const attackers=roundRows(r).filter(x=>x!==target&&roundAlive(x));
    protectionDialog266={id,epoch:r.battleEpoch,invisible:invisible?.id};
    const options=attackers.map(x=>{
      const seen=invisible&&sight266(r,x,target,invisible);
      return [x.id,x.name+(seen?(seen.clear?' · особое чувство':' · обнаружил'):'')];
    });
    const detect=invisible&&options.length?
      '<p class="sub">Внимание −'+invisible.notice+'. Введите итог с прочими поправками. Особое чувство ведущий отмечает отдельно.</p>'+
      D.fld('Кто обнаруживает',D.sel('protection-attacker266',options,options[0][0]))+
      D.fld('Итог Внимания',D.inp('protection-roll266','','number'))+
      '<div class="fr"><button class="btn bg" data-a="protectionSight266" data-state="roll">Подтвердить проверку</button>'+
      '<button class="btn bo" data-a="protectionSight266" data-state="clear">Видит особым чувством</button>'+
      '<button class="btn bo" data-a="protectionSight266" data-state="forget">Отменить обнаружение</button></div>':'';
    const effects=(target.protectionEffects266||[]).map(x=>
      '<p>'+esc(D.pwr(x.powerId)?.n||x.powerId)+(x.powerId==='growthShrink'?' · '+D.sgn(x.sizeSteps269||0)+' размер':'')+' · '+x.remain+' рнд '+(x.powerId==='growthShrink'?'<button class="btn bo xs" data-a="growthStatExtend269" data-id="'+esc(x.id)+'">Продлить (2 ОС заклинателя)</button>':'')+'<button class="btn bo xs" data-a="protectionRemove266" data-id="'+esc(x.id)+'">Снять</button></p>').join('');
    D.modal(D.mh('Защита сил · '+target.name,detect+effects,'<button class="btn bo" data-a="mclose">Закрыть</button>'));
  };
  A.growthStatExtend269=function(id){
    if(D.netIsGuest())return;var t=protectionDialog266,e=t&&D.find(D.S.gm.combat,t.id),r=e&&roundRoomFor(e);
    var effect=e&&D.find(e.protectionEffects266||[],id),remain=effect?.remain;if(!r?.battleRound||r.battleEpoch!==t.epoch||!(remain>0))return;
    D.confirmBox('Поддержание чужой силы','Заклинатель подтвердил оплату 2 ОС?',function(){var live=D.find(D.S.gm.combat,t.id),room=live&&roundRoomFor(live),fx=live&&D.find(live.protectionEffects266||[],id);if(!room?.battleRound||room.battleEpoch!==t.epoch)return;if(D.inventoryCommit(()=>!!fx&&fx.remain===remain&&D.growthExtend269(fx))){D.render(true);D.netRefresh();}});
  };
  A.protectionSight266=function(id,el){
    const t=protectionDialog266,target=t&&D.find(D.S.gm.combat,t.id),r=target&&roundRoomFor(target);
    const invisible=r&&defensePowerFor266(r,target).invisible,action=el.dataset.state;
    const attacker=r&&roundRows(r).find(x=>x.id===D.val('protection-attacker266'));
    const raw=D.val('protection-roll266'),roll=Number(raw);
    if(D.netIsGuest()||!r?.battleRound||r.battleEpoch!==t.epoch||!invisible||invisible.id!==t.invisible||
      !attacker||attacker===target||!roundAlive(attacker)||!['roll','clear','forget'].includes(action))return;
    if(action==='roll'&&(!raw||!Number.isInteger(roll)||Math.abs(roll)>10000)){D.toast('Введите целый итог Внимания','i');return;}
    const detected=action==='clear'||action==='roll'&&roll-invisible.notice>=4;
    if(!D.inventoryCommit(()=>{
      const previous=sight266(r,attacker,target,invisible);
      if(previous&&action==='roll'&&!detected)return true;
      r.sight266=(Array.isArray(r.sight266)?r.sight266:[]).filter(x=>x.epoch===r.battleEpoch&&x!==previous);
      if(detected)r.sight266.push({epoch:r.battleEpoch,attacker:attacker.id,target:target.id,effect:invisible.id,clear:action==='clear'});
      r.sight266=r.sight266.slice(-500);
      if(!!previous!==detected||detected&&previous?.clear!==(action==='clear'))r.battleRound.rev++;
      return true;
    }))return;
    D.toast(action==='forget'?'Обнаружение снято':detected?'Цель обнаружена':'Проверка Внимания не прошла','i');
    D.render(true);D.netRefresh();A.protectionOrder266(target.id);
  };
  A.protectionRemove266=function(id){
    const t=protectionDialog266,e=t&&D.find(D.S.gm.combat,t.id),r=e&&roundRoomFor(e);
    if(D.netIsGuest()||!r?.battleRound||r.battleEpoch!==t.epoch||!e.protectionEffects266?.some(x=>x.id===id))return;
    if(D.inventoryCommit(()=>{e.protectionEffects266=e.protectionEffects266.filter(x=>x.id!==id);return true;})){
      D.mc();D.render(true);D.netRefresh();
    }
  };
  function battleOrder(r,did){
    var list=D.S.gm.combat,active=list[D.S.gm.turn||0];
    if(!r.battleVisible)return [];
    return roundDisplay(r,list.filter(function(e){return battleRoomOf(e)===r.id&&!e.battleHidden&&(!e.netRef||D.netBattleInfo(e));})).slice(0,120).map(function(e){
      var info=e.netRef&&D.netBattleInfo(e),owner=battleOwner(r,e),owned=!!(owner&&owner.did===did),ih=owned&&r.initiative&&D.initHand(r.initiative,D.gmGroupKey(e));return {id:e.id,owned:owned,damageField272:D.damageFieldFor272(r,e)>0,blindFlash267:owned&&e.netRef&&Number(owner.build)>=267?!!e.blindFlashUntil267:undefined,entangle267:owned&&Number(owner.build)>=267?entangleLevel267(e):undefined,mobility266:owned&&Number(owner.build)>=266?mobilityView266(r,e):undefined,directTargets266:directTargets266(r,e,owned),shock260:shockPublic260(r,e,owner,owned),initDraw:ih?D.initHandText(ih):undefined,initConfirmed:ih?ih.confirmed:undefined,turnSerial:owned&&e.netRef?e.netTurnSerial||0:undefined,summonSerial:owned&&e.netRef&&Number(owner.build)>=232?Math.min(e.netSummonSerial??(e.netTurnSerial||0),e.netTurnSerial||0):undefined,combat:owned&&info&&info.stats?info.stats.combat:undefined,shared:revealKeys(e,'all').some(function(k){return k!=='name';}),name:info?String(info.player.heroName||'').slice(0,80):battlePublicName(e,did),kind:D.gmCombatKind(e),wild:!!e.wild,targetable:!!damageTarget(r,e.id),targetParry:owned||revealKeys(e,did).indexOf('par')>=0?battleParry(e):undefined,targetSize:owned||revealKeys(e,did).indexOf('size')>=0?battleSize(e):undefined,targetSizeHidden:!owned&&revealKeys(e,did).indexOf('size')<0&&Number.isFinite(battleSize(e)),raisable:!!(e.dead&&!e.netRef&&!e.summonRef),...healFields257(r,e,!!battlePublicState(e,info)),powerHeal:!e.netRef||!!(owner&&Number(owner.build)>=174),powerSuccor:!e.netRef||!!(owner&&Number(owner.build)>=174&&owner.heroRights&&owner.heroRights.fa),
        side:e.side==='hero'?'hero':e.side==='neutral'?'neutral':'foe',card:e.card?D.cardLabel(e.card):'',cardValue:e.card?roundCardClean(e.card):null,held:!!(r.battleRound&&!memberDone(r.battleRound,e)&&(r.battleRound.held||[]).indexOf(D.gmGroupKey(e))>=0),requested:!!(r.battleRound&&(r.battleRound.requests||[]).indexOf(D.gmGroupKey(e))>=0),active:!!(r.battleRound&&D.netRoundActive(e)),summonerPending:owned&&Number(owner.build)>=232&&e.summonRef?!summonTurnReady(r.battleRound,e):undefined,waitingNext:!!(r.battleRound&&e.waitRound===r.battleRound.number),completed:D.netRoundDone(e),last:lastRoundMember259(r,e),dead:!!e.dead,state:battlePublicState(e,info,owned),stats:revealStats(e,did,owned,info),skills:battlePublicSkills(e,did,owned,info)};
    });
  }
  function allyState(e){return {wo:e.wo||0,fa:e.fa||0,sh:!!e.sh};}
  // Keep the b225 save and wire keys. The round and epoch own the lifetime
  // of a request independently of whose turn it is or whether a peer is online.
  function areaChecks225(r){return Array.isArray(r.battleAreaChecks225)?r.battleAreaChecks225:[];}
  function currentReaction(r,row){
    if(row.rule==='field272')return row.peace270?(!r.battleRound&&!!peaceTarget249(r,'master',row.victim272)):!!(r.battleRound&&row.epoch===r.battleEpoch&&row.round===r.battleRound.number&&damageTarget(r,row.victim272));
    if(row.rule==='growth270')return damageRows(r).some(x=>x.id===row.growthRow270&&x.status==='pending'&&x.growthPending270===row.id);
    if(row.rule==='concentration270')return Array.isArray(row.effectIds270)&&maintenanceRows270(r).some(x=>row.effectIds270.includes(x.id)&&x.maintenance270.phase==='active');
    var q=r.battleRound;
    return !!(q&&r.battleEpoch&&row.epoch===r.battleEpoch&&row.round===q.number&&(q.phase==='active'||q.phase==='finished')&&(row.rule!=='powerDefense237'||powerDefense237(row.powerId,row.castRoll,row.choice)));
  }
  function pendingReactions(r){
    return areaChecks225(r).filter(function(row){return row.status==='pending'&&currentReaction(r,row);});
  }
  function closeReaction(row,status,actor,reason){
    row.status=status;
    row.actor=actor;
    row.finished=Date.now();
    if(reason)row.reason=reason;
  }
  function archiveExpiredReactions(r){
    areaChecks225(r).forEach(function(row){
      if(row.status==='pending'&&!currentReaction(r,row))
        closeReaction(row,'cancelled','system','Срок запроса истёк в предыдущей сборке');
    });
  }
  function warnPendingReactions(r,target){
    var rows=pendingReactions(r).filter(function(row){return !target||row.target===target;});
    if(!rows.length)return false;
    var names=[...new Set(rows.map(function(row){return row.targetName;}))].join(', ');
    D.toast('Ожидают защиты: '+names+'. Подтвердите результат или отмените запрос в порядке хода.','i');
    return true;
  }
  D.netBattleGuardRemoval=function(target){
    return (D.S.rooms||[]).some(function(room){return warnPendingReactions(room,target);});
  };
  D.netBattleRecordClear=function(){
    var linked=(D.S.rooms||[]).filter(function(room){
      return room.battleEpoch&&(room.battleRound||roundRows(room).length);
    });
    linked.forEach(D.netRoundFinish);
    return linked.length>0;
  };
  function battleSource244(r,did,sourceId){
    var e=roundRows(r).find(function(fighter){
      return fighter.id===sourceId||fighter.fromChar===sourceId||fighter.netRef?.heroId===sourceId;
    });
    return e&&!e.battleHidden?battlePublicName(e,did):'Источник скрыт';
  }
  function reactionSource244(r,row,did){
    var label=row.powerId?powerLabel(row):row.rule==='opposedAgility'?'Поток':'Граната';
    return label+' · '+battleSource244(r,did,row.sourceId);
  }
  function attackNotices244(r,player){
    if(!player||!(Number(player.build)>=244))return undefined;
    return damageRows(r).filter(function(row){
      if(!['miss','hit','raise','manual'].includes(row.attackOutcome))return false;
      var target=roundRows(r).find(function(e){return e.id===row.target;});
      return target&&battleOwner(r,target)===player;
    }).slice(-32).map(function(row){
      return {id:row.id,source:battleSource244(r,player.did,row.heroId),
        target:String(row.name||'').slice(0,80),result:attackResolution253(row)};
    });
  }
  function reactionSnapshot(r,player){
    if(!player||Number(player.build)<225)return undefined;
    var rows=pendingReactions(r).filter(function(row){
      return (r.battleVisible||['concentration270','growth270','field272'].includes(row.rule)&&row.peace270)&&row.did===player.did&&row.heroId===player.heroId&&(!row.rule||Number(player.build)>=(row.rule==='field272'?272:['concentration270','growth270'].includes(row.rule)?270:row.rule==='powerDefense237'?237:228));
    });
    return rows.slice(0,Number(player.build)>=226?60:20).map(function(row){
      var preview={id:row.id,target:row.target,round:row.round,source:Number(player.build)>=244?reactionSource244(r,row,player.did):row.source};
      if(row.rule==='field272'){preview.rule=row.rule;preview.dice272=row.dice272;preview.peace270=row.peace270;preview.epoch=row.epoch;preview.source='Разрушительное поле';}else if(row.rule==='growth270'){preview.rule=row.rule;preview.difficulty=row.difficulty;preview.peace270=row.peace270;preview.epoch=row.epoch;preview.source='Изменение размера';preview.choice=row.choice;}else if(row.rule==='concentration270'){preview.rule=row.rule;preview.kind270=row.kind270;preview.wounds270=row.wounds270;preview.difficulty=row.difficulty;preview.peace270=row.peace270;preview.epoch=row.epoch;preview.source='Концентрация';}else if(row.rule==='opposedAgility'){preview.rule=row.rule;preview.difficulty=row.difficulty;}else if(row.rule==='powerDefense237'){preview.rule=row.rule;preview.powerId=row.powerId;preview.castRoll=row.castRoll;preview.choice=row.choice;}
      return preview;
    });
  }
  function reactionOutcomeSnapshot(r,player){
    if(!player||Number(player.build)<226)return undefined;
    return areaChecks225(r).filter(function(row){
      return row.did===player.did&&row.heroId===player.heroId&&typeof row.epoch==='string'&&
        typeof row.id==='string'&&(row.status==='resolved'||row.status==='cancelled');
    }).slice(-100).map(function(row){
      var preview={id:row.id,epoch:row.epoch,status:row.status};
      if(Number(player.build)>=244){preview.source=reactionSource244(r,row,player.did);preview.targetName=String(row.targetName||'').slice(0,80);}
      return preview;
    });
  }
  D.netGrenadeContext=function(c){
    var p=powerContext249(c);
    if(p?.peace)return {battle:p,eligible:!!(p.b.fresh&&p.e.active&&(p.local||Number(p.room.masterBuild)>=253)&&!D.isShaken(c)&&c.res.wo<=3&&c.res.fa<=2)};
    p=sheetBattle(c);if(!p||!D.netCombatManaged(c))return null;
    return {battle:p,eligible:!!(p.b?.fresh&&p.e?.active&&p.q?.phase==='active'&&
      (p.local||p.b.data.areaWeapons===true)&&p.b.data.canDamage)};
  };
  function grenadeTargets(p){
    return (p.b.data.order||[]).filter(function(e){return e.targetable&&!e.dead;});
  }
  D.netAreaGrenadeHtml225=function(c){
    var ctx=D.netGrenadeContext(c);
    if(!ctx?.eligible)return '';
    var fields=grenadeTargets(ctx.battle).map(function(e,i){
      return targetCard252('<label class="tg"><input type="checkbox" data-area-target225="'+esc(e.id)+'"> '+targetName252(e)+'</label>',
        '<div class="target-numbers252">'+targetNumber252('area-dmg225-'+i,'Урон с учётом укрытия',null,0,10000)+'</div>'+
        (ctx.battle.peace?'<p class="sub">Окончательный урон после физической защиты / отпрыгивания.</p>':'<label class="tg"><input type="checkbox" id="area-dodge225-'+i+'"> Цель видит опасность и может отпрыгнуть</label>'),false);
    }).join('');
    return fields?'<details'+(ctx.battle.peace?' open':'')+'><summary>Цели в окончательной области</summary><p class="sub">Отметьте бойцов после физической проверки и определения эпицентра. Для каждой цели укажите отдельный урон. '+(ctx.battle.peace?'Вне боя встречные защиты и отклонение определяются за столом.':'Защита появляется только там, где разрешена.')+'</p>'+fields+'</details>':'';
  };
  // Defense specification from Deluxe, pp. 111–122. Only the two pure
  // Shaken results are automated; geometry, eligibility, and complex states stay at the table.
  function powerDefense237(id,roll,choice){
    if(!Number.isInteger(roll)||roll<4||roll>10000)return null;
    var raise=roll>=8,defs={
      blind:['Ловкость',raise?-4:-2,4,false],
      banish:['Характер',0,roll,false],
      puppet:['Характер',0,roll,false],
      mindReading:['Смекалка',0,roll,false],
      drainPP:['Сверхъестественный навык',0,roll,false],
      stun:['Выносливость',raise?-2:0,4,true],
      confusion:['Смекалка',raise?-4:-2,4,true],
      wave:['Сила',raise?-2:0,4,false],
      havoc:['Сила',raise?-2:0,4,false],
      slumber:['Характер',raise?-2:0,4,false],
      slow:['Характер',0,roll,false],
      entangle:['Ловкость',0,roll,false],
      fear:['Проверка страха',raise?-2:0,4,false],
      boostLower:typeof choice==='string'&&choice.startsWith('lower:')?['Характер',0,roll,false]:null
    };var def=Object.hasOwn(defs,id)?defs[id]:null;
    return def?{label:def[0]+(def[1]?' −'+Math.abs(def[1]):''),modifier:def[1],difficulty:def[2],shock:def[3]}:null;
  }
  D.powerDefense237=powerDefense237;
  function reactionCheck(row){
    if(row.rule==='field272')return {label:'Урон поля 2d'+row.dice272,modifier:0,difficulty:0};
    if(row.rule==='growth270')return {label:'Характер · изменение размера',modifier:0,difficulty:row.difficulty};
    if(row.rule==='concentration270')return {label:(row.kind270==='wound'?'Сверхъестественный навык':'Смекалка')+' · концентрация',modifier:0,difficulty:row.difficulty};
    if(row.rule==='powerDefense237')return powerDefense237(row.powerId,row.castRoll,row.choice);
    return row.rule==='opposedAgility'?{modifier:0,difficulty:row.difficulty,label:'Встречная Ловкость'}:
      {modifier:-2,difficulty:4,label:'Ловкость −2'};
  }
  function queuePowerReactions(r,by,attack,targets,roll,bonus,impact){
    var checks=areaChecks225(r),pending=pendingReactions(r);
    var known=checks.filter(function(x){
      return x.epoch===r.battleEpoch&&x.attack===attack&&x.sourceDid===by.did&&x.sourceId===by.heroId;
    });
    if(known.length)return targets.every(function(t){return known.some(function(row){return row.target===t.id;});});
    if(!targets.length||targets.length+pending.length>60)return false;
    const misses=[];
    var rows=targets.map(function(t){
      var target=damageTarget(r,t.id),owner=target&&battleOwner(r,target);
      if(!target||!damageNumbers(t.damage+bonus,t.ap))return null;
      const difficulty=roll-D.attackProtection266(r,null,target,true).penalty;
      if(difficulty<4)misses.push(target);
      return {id:D.uid(),attack:attack,epoch:r.battleEpoch,round:r.battleRound.number,rule:'opposedAgility',
        difficulty,source:'Поток · '+String(by.name||'').slice(0,105),sourceId:by.heroId,sourceDid:by.did,
        target:target.id,targetName:target.name,did:owner?owner.did:'',heroId:owner?owner.heroId:'',
        damage:t.damage+bonus,ap:t.ap,impact:impact,status:'pending'};
    });
    if(rows.some(function(row){return !row;}))return false;
    if(damageRows(r).filter(x=>x.status==='pending').length+misses.length>100)return false;
    misses.forEach(target=>recordAreaMiss266(r,by,attack,target,roll));
    storeReactionQueue(r,checks,pending.concat(rows.filter(x=>x.difficulty>=4)));
    return true;
  }
  function queuePowerDefense237(r,by,attack,targets,pw,roll,choice){
    var spec=powerDefense237(pw.id,roll,choice),checks=areaChecks225(r),pending=pendingReactions(r);
    if(!spec||!targets.length||targets.length+pending.length>60)return false;
    var known=checks.filter(function(x){return x.epoch===r.battleEpoch&&x.attack===attack&&x.sourceDid===by.did&&x.sourceId===by.heroId;});
    if(known.length)return targets.every(function(t){return known.some(function(row){return row.target===t.id;});});
    var rows=targets.map(function(t){
      var e=damageTarget(r,t.id),owner=e&&battleOwner(r,e);if(!e)return null;
      return {id:D.uid(),attack:attack,epoch:r.battleEpoch,round:r.battleRound.number,rule:'powerDefense237',
        powerId:pw.id,castRoll:roll,choice:choice,source:pw.n+' · '+String(by.name||'').slice(0,85),sourceDid:by.did,sourceId:by.heroId,
        target:e.id,targetName:e.name,did:owner?owner.did:'',heroId:owner?owner.heroId:'',note:t.note||'',status:'pending'};
    });
    if(rows.some(function(row){return !row;}))return false;
    storeReactionQueue(r,checks,pending.concat(rows));return true;
  }
  function blindOutcome267(roll,check,naturalOne){
    if(naturalOne)return 'full';
    return roll+check.modifier<check.difficulty?'flash':'averted';
  }
  function blindManualNote267(outcome){
    return outcome==='full'
      ?'Единица на кубике Ловкости. Шок, Защита −2 и проверки, требующие зрения, −6 до выхода из Шока.'
      :'Шок и Защита −2 до следующего хода цели.';
  }
  function reactionEffect237(r,row,e,roll,check,blindOutcome){
    if(damageRows(r).filter(function(x){return x.status==='pending';}).length>=100)return false;
    const entangle=row.powerId==='entangle'?(row.castRoll-roll-check.modifier>=4?'entangleFull267':'entanglePartial267'):null;
    var owner=e.netRef&&battleOwner(r,e),recipient=localPowerRecipient(r,e),opposedTimed=row.powerId==='slow'||row.powerId==='boostLower'&&typeof row.choice==='string'&&row.choice.startsWith('lower:'),
      automatic=automation(r).effects&&!(recipient&&D.formOf&&D.formOf(recipient))&&((blindOutcome||entangle)&&(!owner||Number(owner.build)>=267)||check.shock&&(!owner||Number(owner.build)>=237)||opposedTimed&&(owner?Number(owner.build)>=242:!!recipient));
    // In an opposed check the raise is measured against this particular defender, not against TN 4.
    var resultRoll=opposedTimed?(row.castRoll-(roll+check.modifier)>=4?8:4):row.castRoll;
    var damage={id:D.uid(),requestId:row.id,did:row.sourceDid||'master',heroId:row.sourceId,sender:row.source,target:e.id,name:e.name,
      mode:automatic?damageMode(r):'manual',epoch:row.epoch,status:'pending',at:Date.now(),attackId:row.attack,damage:0,ap:0,
      powerId:row.powerId,powerKind:automatic?'effect':'manual',roll:automatic?resultRoll:row.castRoll,note:automatic?(entangle||(blindOutcome?(blindOutcome==='full'?'blindFull267':'blindFlash267'):check.shock?'defenseShaken237':row.powerId==='slow'?'opposedSlow242':row.choice)):
        ((entangle?D.stateDef(entangle).d+' ':blindOutcome?blindManualNote267(blindOutcome)+' ':'Защита '+(roll+check.modifier)+' < '+check.difficulty+' · уточнить эффект за столом. ')+(row.note||row.choice||'')).slice(0,160)};
    if(!automatic)damage.manualRecord=true;
    if(damage.mode==='auto'&&!damageDeliver(r,damage,e))return false;
    appendDamage(r,damageRows(r),damage);return true;
  }
  function storeReactionQueue(r,checks,pending){
    archiveExpiredReactions(r);
    r.battleAreaChecks225=checks.filter(function(x){return x.status!=='pending';}).slice(-100).concat(pending);
    scheduleReactions();
  }
  function areaDamage225(r,row,target){
    var damage={id:D.uid(),requestId:row.id,did:row.sourceDid||'master',heroId:row.sourceId,sender:row.source,target:target.id,name:target.name,mode:damageMode(r),epoch:row.epoch,status:'pending',at:Date.now(),attackId:row.attack,damage:row.damage,ap:row.ap||0};
    if(row.rule==='opposedAgility'){
      damage.powerId='burst';damage.powerKind='attack';damage.roll=row.difficulty;damage.impact=row.impact;
    }
    var owner=target.netRef&&battleOwner(r,target);
    if(row.areaReview266)damage.mode='approval';
    if(!automation(r).damage||damage.impact==='electricity'&&owner&&Number(owner.build)<214){damage.mode='manual';damage.manualRecord=true;}
    if(damageRows(r).filter(function(x){return x.status==='pending';}).length>=100)return false;
    if(damage.mode==='auto'&&!damageDeliver(r,damage,target))return false;
    appendDamage(r,damageRows(r),damage);
    return true;
  }
  function registerGrenade(r,by,attack,selected,roll){
    var checks=areaChecks225(r),pending=pendingReactions(r);
    var known=checks.filter(function(x){
      return x.epoch===r.battleEpoch&&x.attack===attack&&x.sourceDid===by.did&&x.sourceId===by.heroId;
    });
    if(known.length||damageRows(r).some(function(row){return row.attackId===attack&&row.did===by.did;}))return 'queued';
    if(!Array.isArray(selected)||!selected.length||selected.length>12||
      selected.some(function(x){return !x||typeof x.id!=='string'||typeof x.dodge!=='boolean'||
        !damageNumbers(x.damage,0)||!damageTarget(r,x.id);})||
      new Set(selected.map(function(x){return x.id;})).size!==selected.length||
      pending.length+selected.filter(function(x){return x.dodge;}).length>60||
      damageRows(r).filter(function(row){return row.status==='pending';}).length+
        selected.filter(function(x){return !x.dodge;}).length>100)return 'denied';
    for(var x of selected){
      var e=damageTarget(r,x.id),owner=battleOwner(r,e),row={id:D.uid(),attack:attack,epoch:r.battleEpoch,
        round:r.battleRound.number,source:by.name,sourceDid:by.did,sourceId:by.heroId,target:e.id,targetName:e.name,
        did:owner?owner.did:'',heroId:owner?owner.heroId:'',damage:x.damage,status:'pending'};
      const penalty=D.attackProtection266(r,null,e,true).penalty;
      if(roll>=4&&roll-penalty<4){recordAreaMiss266(r,by,attack,e,roll);continue;}
      if(roll<4&&penalty)row.areaReview266=true;
      if(x.dodge)pending.push(row);
      else if(!areaDamage225(r,row,e))throw Error('Grenade target no longer accepts damage');
    }
    storeReactionQueue(r,checks,pending);
    return pending.some(function(x){return x.attack===attack&&x.sourceDid===by.did;})||
      damageRows(r).some(function(x){return x.attackId===attack&&x.did===by.did&&x.status==='pending';})?'queued':'applied';
  }
  function applyGuestGrenade(r,p,hero,q,v){
    if(v.round===0&&v.rev===0){
      if(v.area!=='handGrenade'||Number(p?.build)<253||q||peaceEpoch249(r)!==v.epoch||v.calc!=='raw204'||!D.netAttackRevisionReady(r,p,v.heroRev)||!Number.isInteger(v.throwRoll)||Math.abs(v.throwRoll)>10000||!Array.isArray(v.targets)||!v.targets.length||v.targets.length>12||v.target!==v.targets[0]?.id||new Set(v.targets.map(x=>x?.id)).size!==v.targets.length||v.targets.some(x=>!x||x.dodge!==false||!damageNumbers(x.damage,0)||!peaceTarget249(r,p.did,x.id)))return 'denied';
      var gear=p.heroRights?.gear&&p.heroInventory?.rows?.find(row=>row.uid===v.weaponUid);if(!gear?.areaReady||!D.handGrenade225(D.gd(gear.baseId)))return 'denied';
      if(damageRows(r).filter(x=>x.status==='pending').length+v.targets.length>100)return 'denied';
      var queued=false;for(var i=0;i<v.targets.length;i++){var x=v.targets[i],res=D.netBattleDamageApply(r,p.did,{id:v.id+':'+i,heroId:v.heroId,target:x.id,damage:x.damage,ap:0,attackId:v.id,attackOutcome:'manual'},'Граната · '+(p.heroName||p.name),true,false,true);if(res==='denied')throw Error('Peaceful grenade target rejected');if(res==='queued')queued=true;}return queued?'queued':'applied';
    }
    if(entangleLevel267(hero||{})===2||v.area!=='handGrenade'||Number(p?.build)<229||v.allyId!==undefined||v.calc!=='raw204'||
      !r.battleVisible||!hero||!q||shockBlocks260(r,hero)||quicknessPending266(r,hero)||!D.netRoundActive(hero)||r.battleEpoch!==v.epoch||
      q.number!==v.round||q.rev!==v.rev||!D.netAttackRevisionReady(r,p,v.heroRev)||
      !Number.isInteger(v.throwRoll)||Math.abs(v.throwRoll)>10000)return 'denied';
    var gear=p.heroRights?.gear&&p.heroInventory?.rows?.find(function(row){return row.uid===v.weaponUid;});
    if(!gear?.areaReady||!D.handGrenade225(D.gd(gear.baseId)))return 'denied';
    return registerGrenade(r,{did:p.did,heroId:p.heroId,name:'Граната · '+String(p.heroName||p.name).slice(0,100)},v.id,v.targets,v.throwRoll);
  }
  D.netAreaGrenadeCommit225=function(c,it,uid,draft,roll,perform){
    var ctx=D.netGrenadeContext(c),p=ctx?.battle;
    if(!ctx?.eligible||!!p.peace!==!!draft.peace253||p.peace&&!D.peaceGate253(c)||p.room.code!==draft.code||p.b.data.battleEpoch!==draft.epoch||
      p.q.number!==draft.round||p.q.rev!==draft.rev){
      D.toast('Бой изменился. Откройте бросок после обновления порядка хода. Предмет не расходован.','i');return false;
    }
    var selected=Array.from(document.querySelectorAll('#md [data-area-target225]')).map(function(el,i){
      var raw=D.val('area-dmg225-'+i);
      return el.checked?{id:el.dataset.areaTarget225,damage:raw===''?NaN:Number(raw),dodge:D.chk('area-dodge225-'+i)}:null;
    }).filter(Boolean);
    var rows=grenadeTargets(p);
    if(!selected.length||selected.length>12||selected.some(function(x){
      return !damageNumbers(x.damage,0)||!rows.some(function(e){return e.id===x.id;});
    })){D.toast('Отметьте цели и укажите их урон','i');return false;}
    if(p.local&&p.peace){var r=p.local.room,op=D.uid(),hits=selected.map((x,i)=>{var e=peaceTarget249(r,'master',x.id);return e?{target:e,row:{id:D.uid(),requestId:op+':'+i,did:'master',heroId:c.id,sender:c.name,target:e.id,name:e.name,mode:automation(r).damage?damageMode(r):'manual',manualRecord:!automation(r).damage,peace249:true,epoch:peaceEpoch249(r),status:'pending',at:Date.now(),attackId:op,damage:x.damage,ap:0,attackOutcome:'manual'}}:null;});if(hits.some(x=>!x))return false;return commitHostAttack(r,hits,perform);}
    if(p.local)return D.inventoryCommit(function(){
      var by={did:'master',heroId:c.id,name:String(it.n).slice(0,120)};
      return registerGrenade(p.local.room,by,D.uid(),selected,roll)!=='denied'&&perform();
    });
    var api=netOnlApi();
    if(!attackVersionOK(p.room,p.b,api))return false;
    if(!p.b.data.gearForAreaWeapons){D.toast('Для передачи гранаты разрешите ведущему видеть инвентарь','i');return false;}
    return api.battleSubmitAttack({type:'attackBatch',calc:'raw204',area:'handGrenade',heroId:c.id,
      target:selected[0].id,weaponUid:uid,throwRoll:roll,epoch:draft.epoch,round:draft.round,rev:draft.rev,
      targets:selected},perform);
  };
  function resolveReaction(r,row,roll,actor,naturalOne,willing270){
    if(row.status!=='pending'||!currentReaction(r,row)||!Number.isInteger(roll)||Math.abs(roll)>10000)return false;
    if(row.rule==='field272')return fieldResolve272(r,row,roll,actor);
    if(row.rule==='growth270')return growthReactionResolve270(r,row,roll,actor,!!willing270);
    if(row.rule==='concentration270')return maintenanceResolveConcentration270(r,row,roll,actor);
    var target=damageTarget(r,row.target),check=reactionCheck(row);
    const blindOutcome=row.rule==='powerDefense237'&&row.powerId==='blind'?blindOutcome267(roll,check,naturalOne===true):null;
    const evaded=blindOutcome?blindOutcome==='averted':roll+check.modifier>=check.difficulty;
    if(!target||!evaded&&!(row.rule==='powerDefense237'?reactionEffect237(r,row,target,roll,check,blindOutcome):areaDamage225(r,row,target)))return false;
    if(blindOutcome)row.blindOutcome267=blindOutcome;
    closeReaction(row,'resolved',actor,actor==='master'?'Ведущий внёс физический результат за цель':'');
    row.roll=roll;
    if(row.rule==='powerDefense237'&&row.powerId==='blind')row.naturalOne237=naturalOne===true;
    row.evaded=evaded;
    return true;
  }
  D.netAreaDefenseApply225=function(r,did,v){
    const focus=areaChecks225(r).find(x=>['concentration270','growth270','field272'].includes(x.rule)&&x.id===v.check&&x.target===v.target);
    if(focus){
      const p=(r.players||[]).find(x=>x.did===did&&x.heroId===v.heroId&&!x.kicked&&Number(x.build)>=270);
      if(!p||focus.did!==did||focus.heroId!==v.heroId||focus.epoch!==v.epoch||focus.round!==v.round)return 'denied';
      if(focus.status==='resolved')return 'applied';
      if(focus.rule==='field272')return Number(p.build)>=272&&fieldResolve272(r,focus,v.roll,did)?'applied':'denied';
      return (focus.rule==='growth270'?typeof v.willing270==='boolean'&&growthReactionResolve270(r,focus,v.roll,did,v.willing270):maintenanceResolveConcentration270(r,focus,v.roll,did,v.soaked270===true))?'applied':'denied';
    }
    var target=damageTarget(r,v.target),p=target&&battleOwner(r,target);
    var row=areaChecks225(r).find(function(x){return x.id===v.check&&x.target===v.target;});
    if(!r.battleVisible||!p||!row||p.did!==did||p.heroId!==v.heroId||
      row.did!==did||row.heroId!==v.heroId||row.epoch!==v.epoch||
      (v.round!==undefined&&row.round!==v.round)||!currentReaction(r,row))return 'denied';
    if(row.status==='resolved')return 'applied';
    if(v.naturalOne237!==undefined&&(typeof v.naturalOne237!=='boolean'||row.rule!=='powerDefense237'||row.powerId!=='blind'))return 'denied';
    if(row.rule==='powerDefense237'&&row.powerId==='blind'&&typeof v.naturalOne237!=='boolean')return 'denied';
    return resolveReaction(r,row,v.roll,did,v.naturalOne237)?'applied':'denied';
  };
  var reactionTimer=null,seenMasterReactions=new Set(),reactionModal=null,pausedModal244=null;
  var renderModal244=D.modal;
  function reactionContext(){
    var r=activeGuestRoom(),c=r&&D.campaignHero(r),api=netOnlApi(),p=c&&personalBattle(c);
    if(!c||!api)return null;
    var view=api.battleReactionView?api.battleReactionView(r.code):p?.b;
    return view&&{r:r,c:c,api:api,view:view};
  }
  function guestReactions(view){
    var data=view&&view.data,q=data&&data.round;
    const focus=(data?.areaChecks225||[]).filter(row=>['concentration270','growth270','field272'].includes(row.rule));
    if(!q||!data.published||q.phase==='cards')return focus;
    var targets=new Set((data.order||[]).filter(function(fighter){return fighter.owned;}).map(function(fighter){return fighter.id;}));
    return (data.areaChecks225||[]).filter(function(row){return ['concentration270','growth270','field272'].includes(row.rule)||targets.has(row.target)&&row.round===q.number;});
  }
  function reactionKey(ctx,row){
    return JSON.stringify([ctx.r.masterDid,ctx.r.roomId,ctx.c.id,ctx.view.data.battleEpoch,row.id]);
  }
  function areaGuest225(p){
    var api=netOnlApi(),view=api.battleReactionView?api.battleReactionView(p.room.code):p.b;
    var rows=guestReactions(view);
    if(!rows.length)return '';
    var buttons=rows.map(function(row){
      var saved=api.battleReactionAnswer&&api.battleReactionAnswer(p.room.code,row.id);
      var waiting=saved&&!saved.refused;
      return '<button class="btn bo sm" data-a="netareaguest225" data-id="'+esc(row.id)+'"'+
        (!view.fresh||waiting?' disabled':'')+'>'+ (waiting?'Ждём подтверждения · ':esc(reactionCheck(row).label)+' · ')+esc(row.source)+'</button>';
    }).join('');
    return '<span class="b">Запросы защиты: '+rows.length+'</span>'+buttons;
  }
  function openReactionDialog(ctx,row){
    var old=ctx.api.battleReactionAnswer&&ctx.api.battleReactionAnswer(ctx.r.code,row.id);
    if(old&&!old.refused)return;
    var key=reactionKey(ctx,row),legacy=Number(ctx.r.masterBuild)<226;
    if(reactionModal?.key===key)return;
    reactionModal={key:key,epoch:['concentration270','growth270','field272'].includes(row.rule)?row.epoch:ctx.view.data.battleEpoch,id:row.id,required:!legacy};
    var note=legacy?'<p>Передайте физический результат ведущему. Его версия принимает подтверждение через окно ведущего.</p>':
      D.fld('Физический результат',D.inp('area-roll225',old?.roll??'','number'))+(row.rule==='growth270'?'<label class="tg"><input type="checkbox" id="growth-willing270"'+(old?.willing270?' checked':'')+'> Я согласен на действие силы; не сопротивляюсь</label>':'')+(row.rule==='powerDefense237'&&row.powerId==='blind'?'<label class="tg"><input type="checkbox" id="area-natural237"'+(old?.naturalOne237?' checked':'')+'> Единица на кубике самой Ловкости (не диком)</label>':'');
    if(row.rule==='concentration270'&&row.kind270==='wound'&&row.wounds270>0){
      const done=ctx.c.res.concentrationSoaks270?.[row.id]||0,left=Math.max(0,row.wounds270-done);
      note+=left&&ctx.c.res.ben>0?D.fld('Впитывание · осталось '+left+' ран',D.inp('area-soak270','','number'))+'<button class="btn bo" data-a="netConcentrationSoak270">Впитать за монету</button>':!left?'<p class="sub">Все ранения этого воздействия впитаны.</p><button class="btn bg" data-a="netConcentrationSoak270">Подтвердить впитывание</button>':'';
    }
    var target=ctx.view.data.order.find(function(fighter){return fighter.id===row.target;});
    var check=reactionCheck(row);
    var instructions=row.rule==='field272'?'Введите физический урон 2d'+row.dice272+' (сумма кубиков с взрывами), без новой атаки или ОС.':row.rule==='growth270'?'Можно согласиться либо ввести итог Характера. Результат не ниже '+check.difficulty+' предотвращает изменение размера.':row.rule==='concentration270'?'Введите окончательный физический итог со всеми поправками. Нужно '+(row.kind270==='wound'?'строго больше ':'не меньше ')+check.difficulty+'. При провале поддерживаемые силы прекращаются.':row.rule==='powerDefense237'?'Введите физический результат с вашими поправками, не включая '+(check.modifier?'штраф этой силы '+check.modifier:'поправку силы (0)')+'. Сложность '+check.difficulty+'. '+(row.powerId==='blind'?'Единица на кости Ловкости вызывает полную слепоту.':check.shock?'При провале — шок без ран.':'Прочие условия и последствия уточняет ведущий.'):
      check.modifier?'Сложность '+check.difficulty+' после штрафа −2. Введите результат с остальными поправками, приложение вычтет только этот штраф.':
      'Введите итог Ловкости с вашими поправками. Чтобы избежать урона, нужен результат не ниже '+check.difficulty+'.';
    showReaction244(D.mh(check.label+' · '+row.source,'<p id="area-reaction-dialog">'+esc(target?.name||ctx.c.name)+' · раунд '+row.round+
      '. '+instructions+'</p>'+note,
      legacy?'<button class="btn bo" data-a="mclose">Закрыть</button>':
        (row.rule==='field272'?'':'<button class="btn bo" data-a="netreactionreroll244"'+(ctx.c.res.ben>0?'':' disabled')+'>Повтор за монету · '+ctx.c.res.ben+'</button>')+
        '<button class="btn bg" data-a="netareaanswer225">Ответить</button>'),!legacy);
  }
  function showReaction244(html,required){
    var md=document.getElementById('md');
    if(!md.hidden){
      var contents=document.createDocumentFragment(),focus=document.activeElement;
      while(md.firstChild)contents.append(md.firstChild);
      pausedModal244={contents:contents,focus:focus,confirm:D.ui.cf};
      D.ui.cf=null;
    }
    renderModal244.call(D,html);
    if(!required)return;
    md.querySelectorAll('[data-a="mclose"]').forEach(function(button){
      if(button.tagName==='BUTTON')button.remove();else button.removeAttribute('data-a');
    });
    md.querySelector('.mbox').setAttribute('role','dialog');
    md.querySelector('.mbox').setAttribute('aria-modal','true');
    ['top','view','ts','ft','bk'].forEach(function(id){
      var element=document.getElementById(id);
      if(element&&!element.inert){element.inert=true;element.dataset.reactionInert244='1';}
    });
    md.querySelector('#area-roll225')?.focus();
  }
  D.modal=function(html){if(!reactionModal?.required)return renderModal244.call(this,html);};
  if(typeof document!=='undefined')document.addEventListener('keydown',function(event){
    if(reactionModal?.required&&event.key==='Escape'){
      event.preventDefault();event.stopImmediatePropagation();
    }
  },true);
  function masterReactionRoom244(){
    var ctx=netGmRoom();
    return ctx&&(ctx.active||ctx.room);
  }

  var shockDialog260=null;
  function shockCandidates260(){
    if(D.netIsGuest()){
      const ctx=reactionContext(),data=ctx?.view?.data;
      if(!ctx?.view.fresh||!data?.round||Number(ctx.r.masterBuild)<260)return [];
      return (data.order||[]).filter(e=>e.owned&&e.shock260).map(e=>{
        const isPC=e.kind==='pc',c=isPC?ctx.c:null,check=e.shock260;
        const dice=isPC?shockDetails260(c,null):check.dice;
        return {key:JSON.stringify([ctx.r.roomId,data.battleEpoch,data.round.number,e.id]),e,c,ctx,dice,
          pending:check.pending,wait:check.wait,personal:isPC&&c.wild?c.res.ben:check.personal||0,master:0};
      });
    }
    const r=roundRoom();
    if(r?.battleRound){
      return roundRows(r).filter(e=>!e.netRef&&!battleOwner(r,e)&&roundAlive(e)&&shockFlag260(r,e)).map(e=>{
        const c=shockSheet260(r,e);
        return {key:JSON.stringify([r.id,r.battleEpoch,r.battleRound.number,e.id]),r,e,c,dice:shockDetails260(c,e),
          pending:shockPending260(r,e),...shockCoinCount260(r,e,c,null)};
      });
    }
    const c=D.cur();
    if(!localShockTurn260(c)||!D.isShaken(c)||(c.states||[]).includes('dying'))return [];
    return [{key:JSON.stringify(['sheet',c.id,c.combat.round]),c,dice:shockDetails260(c,null),
      pending:D.soloShockPending260(c),personal:c.wild?c.res.ben:0,master:0}];
  }
  function showShock260(t,manual){
    if(reactionModal||!t?.dice||t.wait)return;
    const name=t.e?.name||t.c.name,dice=t.dice,required=t.pending&&!manual;
    shockDialog260={key:t.key,required,roomId:t.ctx?.r.roomId,manual};
    reactionModal={required,shock260:true};
    const mods=[dice.wounds?'Раны −'+dice.wounds:'',dice.fatigue?'Усталость −'+dice.fatigue:'',
      dice.reflexes?'Боевая закалка +'+dice.reflexes:'',dice.construct?'Механизм +'+dice.construct:'',
      dice.undead?'Нежить +'+dice.undead:'',dice.regen?'Быстрая регенерация +'+dice.regen:'',dice.joker?'Джокер +'+dice.joker:''].filter(Boolean);
    const buttons=(t.personal>0?'<button class="btn bo" data-a="shockAnswer260" data-choice="personal">Личная монета · '+t.personal+'</button>':'')+
      (t.master>0?'<button class="btn bo" data-a="shockAnswer260" data-choice="master">Монета ведущего · '+t.master+'</button>':'')+
      (t.pending?'<button class="btn bg" data-a="shockAnswer260" data-choice="roll">Подтвердить</button>':'')+
      (required&&t.r?'<button class="btn bo" data-a="shockEnd260">Завершить бой</button>':'')+
      (required?'':'<button class="btn bo" data-a="mclose">Закрыть</button>');
    showReaction244(D.mh('Выход из Шока · '+name,
      '<div id="shock-dialog260"><p><b>Характер '+esc(dice.die||'уточните за столом')+
      '</b>'+(dice.wild?' · d6 ДК, берите лучший результат':'')+'</p>'+
      '<p class="sub">'+esc(mods.length?mods.join(' · '):'Раны, усталость и особые бонусы отсутствуют')+
      '. Учитывайте Командира в радиусе, ситуативные поправки и особые запреты за столом.</p>'+
      (t.pending?'<p class="sub">Сложность 4, подъём от 8. При провале или простом успехе доступны только свободные действия и обычный Шаг без бега.</p>'+
      '<div class="target-numbers252">'+targetNumber252('shock-roll260','Итог с поправками',null,-10000,10000)+'</div>':
      '<p class="sub">Монета снимает Шок. В свой ход после провала она позволяет действовать, как при подъёме.</p>')+
      '<p id="shock-status260" class="sub" aria-live="polite"></p></div>',buttons),required);
    if(required)document.getElementById('shock-roll260')?.focus();
  }
  function closeShock260(){
    shockDialog260=null;
    if(reactionModal?.shock260){reactionModal.required=false;D.mc();}
  }
  function scanShock260(){
    const candidates=shockCandidates260();
    if(shockDialog260){
      const t=candidates.find(x=>x.key===shockDialog260.key),api=reactionContext()?.api;
      if(shockDialog260.roomId){
        const ctx=reactionContext();
        if(!D.netIsGuest()||activeGuestRoom()?.roomId!==shockDialog260.roomId){closeShock260();return true;}
        if(!ctx?.view.fresh)return true;
      }
      if(!t||!t.pending&&(!shockDialog260.manual||t.wait)||t.wait){closeShock260();return true;}
      const status=document.getElementById('shock-status260');
      if(status&&t.ctx&&status.textContent&&api?.battleCanCommand?.()){
        status.textContent='';document.querySelectorAll('#md [data-a="shockAnswer260"]').forEach(button=>button.disabled=false);
      }
      return true;
    }
    const next=candidates.find(t=>t.pending);
    if(!next||reactionModal||D.ui.areaMasterAnswer225||document.querySelector('#md:not([hidden]) [data-a="netbattleendconfirm244"]'))return false;
    showShock260(next,false);return true;
  }
  D.shockRefresh260=function(){scheduleReactions();};
  D.shockCoinSheet260=function(c){
    const t=shockCandidates260().find(x=>x.c===c&&(!x.e||x.e.kind==='pc'||!x.ctx));
    if(!t){if(c?.netCombatSync&&D.isShaken(c)){D.toast('Ожидаем актуальный порядок хода','i');return true;}return false;}
    if(!t.personal&&!t.master){D.toast('Нет доступных монет','i');return true;}
    showShock260(t,true);return true;
  };
  A.shockOpen260=function(id){
    const t=shockCandidates260().find(x=>x.e?.id===id);
    if(t)showShock260(t,!t.pending);
  };
  function shockButton260(e,guest){
    const p=guest?e.shock260:null,r=!guest&&roundRoomFor(e);
    const own=guest?e.owned:r?.battleRound&&!e.netRef&&!battleOwner(r,e);
    if(!own||!(guest?p?.noActs:shockBlocks260(r,e)))return '';
    const pending=guest?p.pending:shockPending260(r,e),wait=guest?p.wait:shockDelivery260(r,e);
    const canClear=guest?!!e.state?.sh:shockFlag260(r,e);
    if(wait)return '<span class="b">Подтверждаем выход из Шока</span>';
    if(!canClear)return '<span class="b">Только свободные действия</span>';
    return '<button class="btn bo sm" data-a="shockOpen260" data-id="'+esc(e.id)+'"'+(wait?' disabled':'')+'>'+
      (wait?'Подтверждаем выход из Шока':pending?'Проверка Характера':'Посмотреть выход из Шока')+'</button>';
  }
  D.masterShockButton260=function(e){return shockButton260(e,false);};
  D.guestShockButton260=function(e){return shockButton260(e,true);};
  A.shockEnd260=function(){
    const t=shockCandidates260().find(x=>x.key===shockDialog260?.key);
    if(!t?.r||D.netIsGuest())return;
    closeShock260();finishBattlePrompt(t.r);
  };
  A.shockAnswer260=function(id,el){
    const t=shockCandidates260().find(x=>x.key===shockDialog260?.key);
    const choice=el.dataset.choice,raw=D.val('shock-roll260'),roll=Number(raw);
    if(!t||t.wait)return;
    if(choice==='roll'&&(!t.pending||raw===''||!Number.isInteger(roll)||Math.abs(roll)>10000)){
      D.toast('Введите целый итог физической проверки','i');return;
    }
    if(t.ctx){
      const {api,c,view}=t.ctx,d=view.data,q=d.round;
      if(!api.battleCanCommand?.())return;
      document.querySelectorAll('#md [data-a="shockAnswer260"]').forEach(button=>button.disabled=true);
      document.getElementById('shock-status260').textContent='Ждём подтверждения ведущего…';
      api.battleCommand({type:'shake260',target:t.e.id,heroId:c.id,epoch:d.battleEpoch,round:q.number,rev:q.rev,choice,roll:choice==='roll'?roll:undefined});
      return;
    }
    if(t.r){
      if(!D.inventoryCommit(()=>shockRoomCommit260(t.r,t.e,null,choice,roll))){D.toast('Результат не сохранён','i');return;}
      D.toast(t.e.name+' · '+shockText260[choice==='roll'?shockOutcome260(roll):'coin'],'i');
    }else if(!soloShockCommit260(t.c,choice,roll))return;
    closeShock260();D.render(true);D.netRefresh();
  };
  function scheduleReactions(){
    if(reactionTimer!==null)return;
    reactionTimer=setTimeout(function(){
      reactionTimer=null;
      if((!reactionModal||reactionModal.shock260)&&scanShock260())return;
      if(D.netIsGuest()){
        var ctx=reactionContext();
        if(!ctx||!ctx.view.fresh)return;
        var rows=guestReactions(ctx.view);
        if(reactionModal&&!rows.some(function(row){return reactionKey(ctx,row)===reactionModal.key;})){
          reactionModal.required=false;D.mc();return;
        }
        if(reactionModal)return;
        var next=rows.find(function(row){
          var saved=ctx.api.battleReactionAnswer?.(ctx.r.code,row.id);
          return !saved||saved.refused;
        });
        if(next)openReactionDialog(ctx,next);
        return;
      }
      if(reactionModal){reactionModal.required=false;D.mc();return;}
      var r=masterReactionRoom244();
      if(!r||D.ui.areaMasterAnswer225)return;
      var row=pendingReactions(r).find(function(item){return !item.did&&!seenMasterReactions.has(item.id);});
      if(row)openMasterReaction244(r,row);
    },0);
  }
  A.netareaguest225=function(id){
    var ctx=reactionContext(),row=ctx&&ctx.view.fresh&&guestReactions(ctx.view).find(function(item){return item.id===id;});
    if(row)openReactionDialog(ctx,row);
  };
  A.netConcentrationSoak270=function(){
    const ctx=reactionContext(),t=reactionModal,row=ctx&&t&&guestReactions(ctx.view).find(x=>reactionKey(ctx,x)===t.key&&x.rule==='concentration270'&&x.kind270==='wound'&&x.wounds270>0);
    if(!row||!ctx.view.fresh)return;
    const c=ctx.c,old=c.res.concentrationSoaks270?.[row.id]||0,left=Math.max(0,row.wounds270-old),raw=D.val('area-soak270');
    if(left){
      if(!raw.trim()||!D.inventoryCommit(()=>{const v=D.soakApply270(c,left,Number(raw));if(!v)return false;(c.res.concentrationSoaks270||(c.res.concentrationSoaks270={}))[row.id]=old+v.removed;c.ut=Date.now();return true;}))return;
      ctx.api.heroChanged?.();
    }
    if((c.res.concentrationSoaks270?.[row.id]||0)>=row.wounds270){
      if(ctx.api.battleSubmitReaction({target:row.target,check:row.id,heroId:c.id,epoch:row.epoch,round:row.round,roll:0,soaked270:true})){t.required=false;D.mc();}
      return;
    }
    t.required=false;D.mc();openReactionDialog(ctx,row);
  };
  A.netareaanswer225=function(){
    var ctx=reactionContext(),t=reactionModal,raw=D.val('area-roll225');
    if(!t||!ctx||!ctx.view.fresh||!ctx.api.battleSubmitReaction)return;
    var row=guestReactions(ctx.view).find(function(item){return reactionKey(ctx,item)===t.key;});
    const willing=row?.rule==='growth270'&&D.chk('growth-willing270');
    if(!row||!willing&&(raw===''||!Number.isInteger(Number(raw))||Math.abs(Number(raw))>10000)){
      D.toast('Введите целый физический результат для текущей защиты','i');return;
    }
    if(ctx.api.battleSubmitReaction({target:row.target,check:row.id,heroId:ctx.c.id,
      epoch:t.epoch,round:row.round,roll:willing?0:Number(raw),willing270:row.rule==='growth270'?!!willing:undefined,naturalOne237:row.rule==='powerDefense237'&&row.powerId==='blind'?D.chk('area-natural237'):undefined})){
      t.required=false;D.mc();
    }
  };
  A.netreactionreroll244=function(){
    var ctx=reactionContext(),t=reactionModal;
    if(!t?.required||!ctx?.view.fresh||!(ctx.c.res.ben>0))return;
    if(!D.inventoryCommit(function(){ctx.c.res.ben--;ctx.c.ut=Date.now();return true;})){
      D.toast('Расход монеты не сохранён','err');return;
    }
    var button=document.querySelector('[data-a="netreactionreroll244"]'),roll=document.getElementById('area-roll225');
    button.textContent='Повтор за монету · '+ctx.c.res.ben;
    button.disabled=ctx.c.res.ben===0;roll.value='';roll.focus();
    var natural=document.getElementById('area-natural237');if(natural)natural.checked=false;
    D.net?.online?.heroChanged?.();
  };
  var closeBeforeReactions=D.mc;
  D.mc=function(){
    if(reactionModal?.required)return;
    var masterAnswer=D.ui.areaMasterAnswer225,wasReaction=reactionModal||masterAnswer;
    if(masterAnswer){
      var room=netRoomGet(masterAnswer.room),pending=room?pendingReactions(room):[];
      // Closing a master's window postpones the rest of the current queue.
      if(pending.some(function(row){return row.id===masterAnswer.id;}))
        pending.forEach(function(row){rememberMasterReaction244(row.id);});
    }
    if(reactionModal?.shock260)shockDialog260=null;
    reactionModal=null;D.ui.areaMasterAnswer225=null;
    if(wasReaction&&pausedModal244){
      var md=document.getElementById('md'),paused=pausedModal244;
      pausedModal244=null;md.replaceChildren(paused.contents);D.ui.cf=paused.confirm;paused.focus?.focus();
    }else closeBeforeReactions.apply(D,arguments);
    document.querySelectorAll('[data-reaction-inert244]').forEach(function(element){
      element.inert=false;delete element.dataset.reactionInert244;
    });
    scheduleReactions();
  };
  function areaMaster225(r){
    var rows=pendingReactions(r);
    return rows.map(function(x){return '<button class="btn bo sm" data-a="netareamaster225" data-room="'+esc(r.id)+'" data-id="'+esc(x.id)+'">'+esc(reactionCheck(x).label)+' · '+esc(x.targetName)+'</button>';}).join('');
  }
  function rememberMasterReaction244(id){
    seenMasterReactions.add(id);
    if(seenMasterReactions.size>200)seenMasterReactions.delete(seenMasterReactions.values().next().value);
  }
  function openMasterReaction244(r,row){
    rememberMasterReaction244(row.id);
    var check=reactionCheck(row);
    showReaction244(D.mh(check.label+' · '+row.targetName,'<p>'+esc(row.source)+' · раунд '+row.round+
      (row.rule==='field272'?' · физический урон 2d'+row.dice272+'. Введите сумму кубиков поля':' · сложность '+check.difficulty+'. Введите физический результат за цель')+(row.rule==='powerDefense237'&&check.modifier?' без штрафа этой силы ('+check.modifier+')':'')+'. После подтверждения её ответ уже ничего не изменит.</p>'+
      D.fld('Физический результат',D.inp('area-master-roll225','','number'))+(row.rule==='concentration270'&&row.kind270==='wound'&&row.wounds270>0?'<label class="tg"><input type="checkbox" id="concentration-master-soaked270"> Все ранения этого воздействия фактически впитаны</label>':'')+(row.rule==='powerDefense237'&&row.powerId==='blind'?'<label class="tg"><input type="checkbox" id="area-master-natural237"> Единица на кубике самой Ловкости</label>':''),'<button class="btn bo" data-a="mclose">Закрыть</button><button class="btn bd" data-a="netareamasterapply225" data-cancel="1">Отменить запрос</button><button class="btn bg" data-a="netareamasterapply225">Подтвердить за цель</button>'+
      '<button class="btn bo" data-a="netbattleend" data-room="'+esc(r.id)+'">Завершить бой</button>'));
    D.ui.areaMasterAnswer225={id:row.id,room:r.id};
  }
  A.netareamaster225=function(id,el){
    var r=el?.dataset.room?netRoomGet(el.dataset.room):roundRoom();
    var row=r&&pendingReactions(r).find(function(x){return x.id===id;});
    if(!D.netIsGuest()&&row)openMasterReaction244(r,row);
  };
  A.netareamasterapply225=function(id,el){
    var t=D.ui.areaMasterAnswer225,r=t&&netRoomGet(t.room),row=r&&pendingReactions(r).find(function(x){return x.id===t.id;});
    if(D.netIsGuest()||!row)return;
    var raw=D.val('area-master-roll225'),cancel=el.dataset.cancel==='1';
    const soaked=row.rule==='concentration270'&&D.chk('concentration-master-soaked270');if(!cancel&&!soaked&&raw==='')return;
    if(!D.inventoryCommit(function(){
      if(cancel){if(row.rule==='concentration270')return maintenanceResolveConcentration270(r,row,-10000,'master');closeReaction(row,'cancelled','master','Ведущий отменил запрос');return true;}
      if(soaked)return maintenanceResolveConcentration270(r,row,0,'master',true);return resolveReaction(r,row,Number(raw),'master',row.rule==='powerDefense237'&&row.powerId==='blind'?D.chk('area-master-natural237'):undefined);
    })){D.toast('Ответ не сохранён','err');return;}
    D.mc();D.render(true);D.netRefresh();
  };
  function battleRequestsLabel244(room,guest){
    var view=guest&&netOnlApi()?.battleReactionView?.(room.code);
    var count=guest?(view?.data.areaChecks225||[]).length:
      pendingReactions(room).length+damageRows(room).filter(function(row){return row.status==='pending';}).length;
    return 'Заявки'+(count?' · '+count:'');
  }
  function battleRequestsButton244(room,guest){
    return '<button class="btn bo sm" data-a="netrequests244" data-role="'+(guest?'guest':'host')+
      '" data-id="'+esc(guest?room.code:room.id)+'">'+battleRequestsLabel244(room,guest)+'</button>';
  }
  function defenseHistory244(rows){
    return rows.slice().reverse().map(function(row){
      return '<p class="sub">'+esc(row.source||'Защита')+(row.targetName?' → '+esc(row.targetName):'')+
        ' · '+(row.status==='cancelled'?'Отменена':row.evaded===true?'Защита успешна':row.evaded===false?'Защита не пройдена':'Разрешена')+'</p>';
    }).join('')||'<p class="sub">История пока пуста.</p>';
  }
  function battleLogRows246(rows){return rows.map(function(x){return '<p class="sub">'+esc(x.name)+' · '+(x.attackOutcome?esc(attackLabel(x))+' · ':'')+(x.noDamage?'Без урона':x.powerId?esc(powerLabel(x))+(x.powerKind==='attack'?' · '+x.damage+' / ББ '+x.ap:''):esc(String(x.damage))+' / ББ '+esc(String(x.ap)))+' · '+(x.status==='pending'?'Ожидает подтверждения':x.status==='applied'?esc(x.effect253||'Учтён'):'Отклонён'+(D.healReasonText251(x.healReason251)?' · '+esc(D.healReasonText251(x.healReason251)):''))+'</p>';}).join('');}
  function battleRequestsBody244(room,guest){
    if(guest){
      var view=netOnlApi()?.battleReactionView?.(room.code);
      if(!view)return '<p class="sub">Ожидаем данные от мастера.</p>';
      return (areaGuest225({room:room})||'<p class="sub">Нет ожидающих проверок.</p>')+
        '<h4>История защит</h4>'+defenseHistory244(view.data.areaOutcomes||[])+
        (view.data.myDamage?.length?'<h4>Отправленные атаки и силы</h4>'+battleLogRows246(view.data.myDamage):'');
    }
    return (areaMaster225(room)||'<p class="sub">Нет ожидающих проверок.</p>')+
      '<h4>Урон и силы</h4>'+damageMasterHtml(room,true)+'<h4>История защит</h4>'+
      defenseHistory244(areaChecks225(room).filter(function(row){return row.status!=='pending';}));
  }
  A.netrequests244=function(id,el){
    var guest=el.dataset.role==='guest',room=guest?activeGuestRoom():netRoomGet(id);
    if(!room||(guest?room.code!==id:D.netIsGuest()))return;
    D.modal(D.mh('Заявки · '+(room.name||'Бой'),'<div id="battle-requests244" data-role="'+(guest?'guest':'host')+
      '" data-room="'+esc(id)+'">'+battleRequestsBody244(room,guest)+'</div>',
      '<button class="btn bo" data-a="mclose">Закрыть</button>'));
  };
  function refreshBattleRequests244(){
    document.querySelectorAll('[data-a="netrequests244"]').forEach(function(button){
      var guest=button.dataset.role==='guest',room=guest?activeGuestRoom():netRoomGet(button.dataset.id);
      if(!room)return;
      button.textContent=battleRequestsLabel244(room,guest);
    });
    var node=document.getElementById('battle-requests244');
    if(!node)return;
    var guest=node.dataset.role==='guest',room=guest?activeGuestRoom():netRoomGet(node.dataset.room);
    if(room)updateCampaign('battle-requests244',battleRequestsBody244(room,guest));
  }
  function scanShockNotices260(){
    const ctx=reactionContext(),data=ctx?.view?.data;
    if(!ctx?.view.fresh||!data?.round)return;
    for(const e of data.order||[]){
      const outcome=e.owned&&e.shock260?.outcome;
      if(outcome)D.requestToastOnce?.(JSON.stringify(['shock',ctx.r.roomId,data.battleEpoch,data.round.number,e.id,outcome]),e.name+' · '+shockText260[outcome]);
    }
  }
  function scanAttackNotices244(){
    var r=activeGuestRoom(),view=r&&netOnlApi()?.battleReactionView?.(r.code);
    if(!view?.fresh||!D.requestToastOnce)return;
    (view.data.attackNotices244||[]).forEach(function(row){
      D.requestToastOnce(JSON.stringify(['attack',r.masterDid,r.roomId,row.id]),
        row.source+' → '+row.target+' · '+row.result);
    });
  }
  D.netBattleSnapshot=function(r,did){
    var recipient=(r.players||[]).find(function(x){return x.did===did;});var allies=npcList(r).map(function(n){
      var live=npcLive(r,n.id),e=live||n.fighter,p=allyOwner(r,n,e);if(!p||p.did!==did)return null;
      return {id:n.id,token:n.ownerToken,heroId:p.heroId,nightVision272:Number(p.build)>=272?(e.tr||[]).includes('nightVision'):undefined,name:String(e.name||'').slice(0,80),live:!!live,fighterId:live&&live.id,acted:!!(live&&r.battleRound&&!statblockAttackAvailable(r,live)),dead:!!e.dead,state:allyState(e),summonId:n.summon&&n.summon.id,woundAgeRef257:n.summon&&Number(recipient?.build)>=257&&e.woundAgeRef&&D.woundRefValid257(e.woundAgeRef,e.wo||0)?D.cp(e.woundAgeRef):undefined,wild:!!e.wild,attackMods250:{melee:-statblockAttackPenalty235(e,false)+(e.card?.j?2:0),ranged:-statblockAttackPenalty235(e,true)+(e.card?.j?2:0)},remain:n.summon&&n.summon.remain,
        at:D.AT.map(function(a){return {name:a.n,value:(a.id==='strength'?D.gmStrength269(e):e.at&&e.at[a.id])||4};}),pace:entanglePace267(e,statblockPace266(r,e)),par:battleParry(e),tgh:D.gmTough269(e),armor:e.arm,
        skills:(e.sk||[]).slice(0,24).map(function(s){return {n:String(s.n).slice(0,60),v:s.v};}),
        attacks:(e.atk||[]).slice(0,8).map(function(a,i){return {spent266:!statblockWeaponReady266(r,e,a,i)||undefined,n:String(a.n).slice(0,60),dmg:String(a.dmg).slice(0,60),kind:allyAttackKind(a),skill:String(a.sk||'fighting').slice(0,60),ap:Number.isInteger(a.ap)&&a.ap>=0&&a.ap<=1000?a.ap:0};}),states:(e.states||[]).slice(0,20).map(function(k){var st=D.stateDef(k);return String(st&&st.n||k).slice(0,60);})};
    }).filter(Boolean).slice(0,recipient&&Number(recipient.build)>=175?10:5);
    var p=(r.players||[]).find(function(x){return x.did===did;});return {maintenance270:Number(p?.build)>=270?D.maintenanceHostView270(r,did):undefined,maintenanceRevision270:Number(p?.build)>=270?r.party?.rev||0:undefined,peacePower249:Number(p?.build)>=249&&!r.battleRound?peaceRows249(r,did):undefined,attackNotices244:attackNotices244(r,p),areaChecks225:reactionSnapshot(r,p),areaOutcomes:reactionOutcomeSnapshot(r,p),reactionRules:Number(p?.build)>=228?true:undefined,areaWeapons:Number(p?.build)>=229?true:undefined,gearForAreaWeapons:Number(p?.build)>=229?!!p.heroRights?.gear:undefined,sceneInfo:D.sceneCampaignInfo&&p&&Number(p.build)>=214?D.sceneCampaignInfo(r,did,p.heroId):undefined,initiativeMode:r.initiative?'virtual':'manual',attackProtocol:'raw204',attackBlocked:!!(p&&D.netAttackBlocked(r,p)),automation:automation(r),allies:allies,summonIssues:p&&p.summonIssues||[],order:battleOrder(r,did),battleEpoch:r.battleEpoch||null,round:r.battleRound?{number:r.battleRound.number,phase:r.battleRound.phase,rev:r.battleRound.rev,...(Number(p?.build)>=263?{seconds263:D.battleDuration263(r)}:{})}:null,endedEpoch:r.battleEndedEpoch||null,exit:p&&p.battleExit||null,published:!!r.battleVisible,canDamage:!!(p&&damageSender(r,did,p.heroId)),incoming:damageRows(r).filter(function(x){return p&&x.status==='pending'&&x.delivery&&x.delivery.did===did&&x.delivery.heroId===p.heroId&&(x.powerKind!=='effect'||Number(p.build)>=183)&&(!isDefenseShaken237(x)||Number(p.build)>=237)&&(x.powerId!=='growthShrink'||Number(p.build)>=269)&&(!x.trapEffect292||Number(p.build)>=292);}).slice(0,20).map(function(x){return {id:x.id,heroId:x.delivery.heroId,maintenance270:x.maintenance270&&Number(p.build)>=270?maintenanceWire270(r,x,did):undefined,shock260:Number(p.build)>=260?x.shock260:undefined,trapEffect292:Number(p.build)>=292?x.trapEffect292:undefined,woundStamp257:x.delivery.woundStamp257,damage:x.damage,ap:x.ap,powerId:x.powerId,powerKind:x.powerKind,roll:x.roll,scatter237:Number(p.build)>=237?x.scatter237:undefined,note:x.powerKind==='effect'?x.note:undefined,impact:Number(p.build)>=214?x.impact:undefined,physicalImpact:Number(p.build)>=214?x.physicalImpact:undefined,impactFinal:Number(p.build)>=214?x.impactFinal:undefined};}),myDamage:damageRows(r).filter(function(x){return x.did===did&&p&&x.heroId===p.heroId&&x.epoch===(x.peace249?peaceEpoch249(r):r.battleEpoch);}).sort(function(a,b){return a.at-b.at;}).slice(-5).map(function(x){var e=D.S.gm.combat.find(function(e){return e.id===x.target&&battleRoomOf(e)===r.id;});return {name:x.peace249?(peaceTarget249(r,did,x.target)?.name||'Цель вне доступных участников'):e&&!e.battleHidden&&r.battleVisible?battlePublicName(e,did):'Цель вне видимого боя',status:x.status,damage:x.noDamage&&!Number.isInteger(x.damage)?0:x.damage,ap:x.noDamage&&!Number.isInteger(x.ap)?0:x.ap,powerId:x.powerId,powerKind:x.powerKind,healReason251:x.healReason251,effect253:x.effect253?(x.powerKind==='heal'||x.powerId==='growthShrink'?x.effect253:x.effect253.startsWith('Урон не пробил')?'Урон не пробил Стойкость':'Урон применён'):undefined,attackOutcome:x.attackOutcome,attackRaises:x.attackRaises,noDamage:x.noDamage,impact:x.impact,physicalImpact:x.physicalImpact};})};
  };
  D.netAllyApply=function(r,did,v){
    var n=npcFind(r,v.target),live=n&&npcLive(r,n.id),e=n&&(live||n.fighter),p=allyOwner(r,n,e);
    if(!p||p.did!==did||v.token!==n.ownerToken||v.heroId!==p.heroId||e.dead)return 'denied';
    var field=v.field,old=allyState(e)[field],value=v.value;
    if(['wo','fa','sh'].indexOf(field)<0||old!==v.expected||value===old)return 'conflict';
    if(field==='sh'&&value===false&&live&&r.battleRound)return 'denied';
    if(field==='sh'?typeof value!=='boolean':!Number.isInteger(value)||value<0||value>(field==='wo'?(e.wild?3:1):2))return 'denied';
    if(field==='wo'){if(D.woundSet257){var c=npcLocalSheet(n);if(c){D.woundSet257(c,'res',value,D.roomWoundClock257(r));e.wo=value;D.woundCopy257(e,c);}else D.woundSet257(e,'wo',value,D.roomWoundClock257(r));}else e.wo=value;}else e[field]=value;e.states=e.states||[];
    if(field==='sh'){e.states=e.states.filter(function(k){return k!=='shaken';});if(value)e.states.push('shaken');else if(e.stTimers)delete e.stTimers.shaken;}
    if(live)n.fighter=npcSnapshot(e);
    return 'applied';
  };
  function guestBattleRow(code){var api=netOnlApi();return api&&api.campaigns().find(function(r){return r.code===code;});}
  /* b172: only accepted master turns advance the existing sheet's effects and state. */
  function personalBattle(c){var r=activeGuestRoom(),api=netOnlApi();if(!r||!c||D.campaignHero(r)!==c||Number(r.masterBuild)<172)return null;
    var b=api.battleView(r.code),e=b&&(b.data.order||[]).find(function(e){return e.owned&&e.kind==='pc';});return {room:r,b:b,e:e,q:b&&b.data.round};}
  function hostSheetBattle(c){
    if(!c||D.netIsGuest()||c.campaign&&c.campaign.key)return null;
    var matches=D.S.gm.combat.filter(function(e){
      if(!e.npcRef||e.netRef||e.summonRef)return false;
      var r=netRoomGet(e.npcRef.roomId),n=npcFind(r,e.npcRef.npcId);
      return r&&r.battleRound&&n&&npcLocalSheet(n)===c&&(!c.hostCampaign||c.hostCampaign.roomId===r.id);
    });
    if(matches.length!==1)return null;
    var e=matches[0],r=netRoomGet(e.npcRef.roomId);
    return {room:r,e:e,q:r.battleRound};
  }
  D.netHostSheetBattle=hostSheetBattle;
  function syncHostSheetBattle(c){
    if(D.netIsGuest()||c.campaign&&c.campaign.key)return;
    var p=hostSheetBattle(c);
    if(!p){
      if(c.combat.hostFighter){
        c.combat.active=false;c.combat.round=0;c.combat.actions=0;
        delete c.combat.hostFighter;
      }
      return;
    }
    if(p.q.phase==='active'&&p.e.waitRound!==p.q.number&&!p.e.dead&&(!c.combat.active||c.combat.hostFighter!==p.e.id)){
      D.withHeroRules(c,function(){D.combatBegin(c,true);});
      c.combat.hostFighter=p.e.id;
    }
    c.combat.round=p.q.number;
  }
  function finishHostSheet(c){
    var p=hostSheetBattle(c);
    if(!p)return false;
    if(!D.netRoundActive(p.e)){D.toast('Сейчас не ход этого NPC','i');return true;}
    var before=D.cp(D.S);
    if(roundComplete(p.room,p.e,false)&&D.save()===false){
      D.S=before;D.toast('Ход не сохранён','err');
    }
    D.render(true);
    return true;
  }
  D.reloadTurn265=function(c){
    const local=hostSheetBattle(c);
    if(local?.q.phase==='active'&&!D.netRoundActive(local.e))return 'Сейчас не ход этого NPC';
    if(c.netCombatSync&&c.combat?.active){
      const p=personalBattle(c);
      if(!p?.b?.fresh)return 'Ожидаем актуальный ход от ведущего';
      if(p.q?.phase!=='active'||!p.e?.active||p.e.completed)return 'Сейчас не ваш ход';
    }
    return '';
  };
  D.netCombatManaged=function(c){if(hostSheetBattle(c))return true;var p=personalBattle(c);return !!(p?(p.e||c.netCombatSync&&(!p.b||p.b.data.battleEpoch===c.netCombatSync.epoch)):c?.campaign?.key&&c.netCombatSync);};
  D.mobilitySheetTurn266=function(c){
    const local=hostSheetBattle(c);if(local)return !!(local.q?.phase==='active'&&D.netRoundActive(local.e));
    if(!D.netCombatManaged(c))return true;
    const p=personalBattle(c);
    return !!(p?.b?.fresh&&p.q?.phase==='active'&&p.e?.active);
  };
  D.mobilityManual266=function(c){
    const local=hostSheetBattle(c);
    return local?automation(local.room).effects===false:personalBattle(c)?.b?.data.automation?.effects===false;
  };
  D.quicknessSheetPending266=function(c){
    const local=hostSheetBattle(c);
    return local?quicknessPending266(local.room,local.e):!!personalBattle(c)?.e?.mobility266?.wait;
  };
  function orderLink(r){return '<button class="btn bo sm" data-a="netbattlequick" data-id="'+esc(r.code)+'">'+ic('cards')+' Порядок хода</button>';}
  // Only render the already filtered battle snapshot delivered to this player.
  function quickOrder215(r,b){
    if(!b||!b.fresh||!b.data||battleIdle248(b.data)||!(b.data.order||[]).length)return orderLink(r);
    var rows=b.data.order.filter(function(x){return !x.dead;});
    if(!rows.length)return orderLink(r);
    return '<div class="quick-order215">'+netFold('quick-order215:'+r.code,'Краткий порядок хода', '<ol>'+rows.map(function(x){return '<li'+(x.active?' class="active" aria-current="step"':'')+'>'+esc(x.name||'Участник')+(x.active?' · ходит':x.completed?' · завершил':'')+'</li>';}).join('')+'</ol>',false,'quick-order-fold215')+orderLink(r)+'</div>';
  }
  D.netOrderLink=function(c){var r=activeGuestRoom(),api=netOnlApi();return r&&D.campaignHero(r)===c?quickOrder215(r,api&&api.battleView(r.code)):'';};
  D.netMemoCardState=function(c){
    var p=personalBattle(c);if(!p||!p.e&&!D.netCombatManaged(c))return null;
    var e=p.e,q=p.q,fresh=p.b&&p.b.fresh,can=!!(fresh&&e&&!e.dead&&!e.held&&(!q||q.phase==='cards')),needed=can&&!e.cardValue;
    if(p.b&&p.b.data.initiativeMode==='virtual'&&e){var vcan=can&&!e.initConfirmed;return {needed:vcan,html:!fresh?'<p class="sub">Ожидаем мастера</p>':'<p class="sub">'+esc(e.initDraw||'Виртуальная колода мастера')+(vcan?'<button class="btn bo sm" data-a="netguestcard" data-code="'+esc(p.room.code)+'" data-id="'+esc(e.id)+'">'+(e.initDraw?'Подтвердить':'Тянуть')+'</button>':'')+'</p>'};}
    return {needed:needed,html:can?'<p class="combat-card-prompt">'+(needed?'Выберите карту раунда.':'Карта выбрана. Можно изменить до начала раунда.')+' <button class="btn bo sm" data-a="netguestcard" data-code="'+esc(p.room.code)+'" data-id="'+esc(e.id)+'">Выбрать карту</button></p>':!fresh?'<p class="sub">Ожидаем актуальный раунд от мастера.</p>':''};
  };
  A.netbattlequick=function(code){var c=D.cur(),r=activeGuestRoom();if(!c||!r||r.code!==code||D.campaignHero(r)!==c)return;D.ui.netBattleReturn={id:c.id,scroll:window.scrollY||0};A.netbattleopen(code);};
  A.netbattleback=function(){var r=D.ui.netBattleReturn;delete D.ui.netBattleReturn;if(!r||!D.get(r.id))return;D.ui.tab='cmb';A.open(r.id);window.scrollTo(0,r.scroll);};
  // A retained roster is preparation, never an active battle. The previous
  // epoch is useful for history; the authoritative round owns participation.
  function battleIdle248(data){return data.round===null&&!!data.endedEpoch&&!(data.order||[]).some(function(e){return !!e.cardValue;});}
  D.netCombatSnapshot=function(r,data){
    var c=D.campaignHero(r),q=data.round,e=(data.order||[]).find(function(x){return x.owned&&x.kind==='pc';});if(!c)return false;
    var prev=c.netCombatSync,exit=data.exit,reset=false;
    // A validated new epoch also proves the old one ended, even if several
    // battles passed while this participant was offline. A hidden same-epoch
    // order is NOT proof of leaving combat.
    if(prev&&(data.round===null||data.battleEpoch&&data.battleEpoch!==prev.epoch||
      (!e||e.id!==prev.fighter)&&(data.endedEpoch===prev.epoch||exit&&exit.heroId===c.id&&exit.epoch===prev.epoch&&exit.fighter===prev.fighter))){
      D.withHeroRules(c,function(){if(c.combat?.active&&D.combatReset)D.combatReset(c,true);c.res.card=null;c.netCombatSync=null;D.touch(c);});if(D.cur()===c)D.render(true);reset=true;if(!e||!data.battleEpoch)return true;
    }
    // Preserve the ability to select a card for preparation without creating
    // a persistent active-battle marker from the retained roster.
    if(data.round===null){
      var prepCard=e&&e.cardValue||null,changedOutside=false;
      if(e&&JSON.stringify(c.res.card)!==JSON.stringify(prepCard)){c.res.card=D.cp(prepCard);changedOutside=true;}
      (data.allies||[]).forEach(function(x){var s=(c.summoned||[]).find(function(y){return y.id===x.summonId;});if(s&&(s.wounds!==x.state.wo||x.woundAgeRef257&&JSON.stringify(s.woundAgeRef)!==JSON.stringify(x.woundAgeRef257))){s.wounds=x.state.wo;if(x.woundAgeRef257)s.woundAgeRef=D.cp(x.woundAgeRef257);changedOutside=true;}});
      if(changedOutside){D.touch(c);if(D.cur()===c&&D.ui.v==='editor'&&D.ui.tab==='cmb')D.render(true);}
      return reset||changedOutside;
    }
    if(!e||!data.battleEpoch||!Number.isSafeInteger(e.turnSerial)){var changedOutside=false;(data.allies||[]).forEach(function(x){var s=(c.summoned||[]).find(function(y){return y.id===x.summonId;});if(s&&(s.wounds!==x.state.wo||x.woundAgeRef257&&JSON.stringify(s.woundAgeRef)!==JSON.stringify(x.woundAgeRef257))){s.wounds=x.state.wo;if(x.woundAgeRef257)s.woundAgeRef=D.cp(x.woundAgeRef257);changedOutside=true;}});if(changedOutside)D.touch(c);return changedOutside;}
    var old=c.netCombatSync,same=old&&old.epoch===data.battleEpoch&&old.fighter===e.id,changed=false;
    var delaySummons=Number.isSafeInteger(e.summonSerial)&&e.summonSerial>=0&&e.summonSerial<=e.turnSerial;
    if(same&&(e.turnSerial<old.serial||delaySummons&&e.summonSerial<old.summonSerial))return false;
    function apply(){
      // First join establishes a baseline, not a replay of past actions.
      if(!same){c.netCombatSync={epoch:data.battleEpoch,fighter:e.id,serial:e.turnSerial};changed=true;}
      var marker=c.netCombatSync,delta=e.turnSerial-marker.serial;
      var summonBaseline=marker.summonSerial??(same?marker.serial:e.summonSerial);
      if(q&&q.phase==='active'&&!e.waitingNext&&!c.combat.active&&D.combatBegin){D.combatBegin(c,true);changed=true;}
      if(delta>0&&delta<=100&&D.combatTick&&c.combat.active){for(var i=0;i<delta;i++){D.combatTick(c,true,delaySummons);marker.serial++;}changed=true;}
      else if(delta>0){marker.serial=e.turnSerial;changed=true;D.toast('Пропущенные ходы: проверьте эффекты и длительности вручную','i');}
      if(delaySummons&&marker.summonSerial!==e.summonSerial){
        var summonDelta=e.summonSerial-summonBaseline;
        if(summonDelta>0&&summonDelta<=100&&D.summonTick217){
          for(var j=0;j<summonDelta;j++)D.summonTick217(c,true,function(s){return !s.isTransform;});
        }else if(summonDelta>0)D.toast('Проверьте длительности призывов за пропущенные ходы','i');
        marker.summonSerial=e.summonSerial;changed=true;
      }else if(!delaySummons&&marker.summonSerial!==undefined){delete marker.summonSerial;changed=true;}
      if(Number.isInteger(e.entangle267)&&setEntangle267(c,e.entangle267))changed=true;
      if(typeof e.blindFlash267==='boolean'&&togglePowerState267(c,'blindFlash267',e.blindFlash267))changed=true;
      var card=e.cardValue||null;if(JSON.stringify(c.res.card)!==JSON.stringify(card)){c.res.card=D.cp(card);changed=true;}
      if(q&&c.combat.active&&c.combat.round!==q.number){c.combat.round=q.number;changed=true;}if(D.sceneNetworkRound&&q&&q.phase==='active'&&!e.waitingNext&&c.combat.active&&D.sceneNetworkRound(c,data.battleEpoch,q.number,!same)){changed=true;D.toast('Погружение: ожидают физические проверки','i');}
      (data.allies||[]).forEach(function(x){if(!x.summonId)return;var s=(c.summoned||[]).find(function(y){return y.id===x.summonId;});if(s&&(s.wounds!==x.state.wo||x.woundAgeRef257&&JSON.stringify(s.woundAgeRef)!==JSON.stringify(x.woundAgeRef257))){s.wounds=x.state.wo;if(x.woundAgeRef257)s.woundAgeRef=D.cp(x.woundAgeRef257);changed=true;}});
      if(changed)D.touch(c);
    }
    D.withHeroRules(c,apply);
    // After reconnect the sheet may already have the same round and still show local controls.
    var needsAreaControls=data.areaChecks225?.length&&!document.getElementById('net-personal-combat');
    if((changed||needsAreaControls)&&D.cur()===c&&D.ui.v==='editor'&&D.ui.tab==='cmb')D.render(true);
    return changed;
  };
  let escapeDraft267=null;
  function escapeButton267(id){
    return '<button class="btn bo sm" data-a="entangleescape267" data-id="'+esc(id||'')+'">Освобождение из пут</button>';
  }
  function escapeContext267(id){
    const c=D.cur();
    if(D.netIsGuest()){
      const p=c&&personalBattle(c),b=p?.b;
      if(!b?.fresh||!b.data.canDamage||p.q?.phase!=='active'||Number(p.room.masterBuild)<267)return null;
      const ally=id&&(b.data.allies||[]).find(x=>x.id===id&&x.heroId===c.id);
      if(id&&!ally||ally&&(ally.acted||ally.state?.sh||ally.dead))return null;
      const actor=ally?b.data.order.find(x=>x.id===ally.fighterId&&x.owned):p.e;
      if(!actor?.active||actor.summonerPending||actor.dead||actor.state?.incap||actor.shock260?.noActs)return null;
      const rows=b.data.order.filter(e=>e.targetable&&!e.dead&&(e.id!==actor.id||actor.entangle267));
      return {c,actor,ally,rows,q:p.q,epoch:b.data.battleEpoch,code:p.room.code,remote:true};
    }
    const local=!id&&c&&hostSheetBattle(c),actor=id?D.find(D.S.gm.combat,id):local?.e;
    if(!actor){
      if(id||!c?.combat?.active||!D.entangleLevel267(c)||D.netCombatManaged(c))return null;
      return {c,actor:c,rows:[c],q:{number:c.combat.round,rev:0},code:'',epoch:null};
    }
    const r=local?.room||roundRoomFor(actor);
    if(!r?.battleRound||battleOwner(r,actor)||!D.netRoundActive(actor)||shockBlocks260(r,actor)||
      !summonTurnReady(r.battleRound,actor))return null;
    const sheet=localPowerRecipient(r,actor);
    if(!sheet&&!statblockAttackAvailable(r,actor))return null;
    const rows=roundRows(r).filter(e=>damageTarget(r,e.id)===e&&entangleLevel267(e));
    return {c:sheet,actor,rows,r,q:r.battleRound,code:r.id,epoch:r.battleEpoch};
  }
  D.entangleMasterButton267=function(e){
    if(e.netRef)return '';
    const p=escapeContext267(e.id);
    return p?.rows.length?escapeButton267(e.id):'';
  };
  D.entangleSoloButton267=function(c){return c.combat.active&&D.entangleLevel267(c)?escapeButton267(''):'';};
  A.entangleescape267=function(id){
    const p=escapeContext267(id);
    if(!p?.rows.length)return;
    const self=p.rows.find(e=>e.id===p.actor.id);
    escapeDraft267={id,actor:p.actor.id,code:p.code,epoch:p.epoch,round:p.q.number,rev:p.q.rev};
    const body='<div class="fg">'+D.fld('Кто освобождается',D.sel('escape-target267',p.rows.map(e=>[e.id,e.name]),self?.id))+
      D.fld('Характеристика',D.sel('escape-attr267',[['strength','Сила'],['agility','Ловкость']],self?'agility':'strength'))+
      D.fld('Физический результат',D.inp('escape-roll267','','number'))+'</div>'+
      '<p class="sub">Себя можно освободить Силой или Ловкостью. Для помощи тому, до кого можно дотянуться, используется Сила, приложение вычитает 2. Введите результат с остальными поправками. Сложность 4, расходуется одно действие.</p>';
    D.modal(D.mh('Освобождение из пут · '+p.actor.name,body,
      '<button class="btn bo" data-a="mclose">Отмена</button><button class="btn bg" data-a="entangleescapeapply267">Применить</button>'));
  };
  A.entangleescapeapply267=function(){
    const t=escapeDraft267,p=t&&escapeContext267(t.id);
    if(!p||p.actor.id!==t.actor||p.code!==t.code||p.epoch!==t.epoch||p.q.number!==t.round||p.q.rev!==t.rev){
      D.toast('Ход изменился. Откройте проверку заново','i');return;
    }
    const target=p.rows.find(e=>e.id===D.val('escape-target267')),attr=D.val('escape-attr267'),raw=D.val('escape-roll267'),roll=Number(raw);
    if(!target||raw===''||!escapeRoll267(roll,attr,p.actor.id===target.id)){
      D.toast('Проверьте цель, характеристику и результат','i');return;
    }
    const spend=()=>{
      if(p.c&&!p.ally){
        if(!D.actGate(p.c))return false;
        D.addAction(p.c,p.actor.id===target.id?'Освобождение из пут':'Помощь в освобождении из пут');
        p.c.ut=Date.now();
      }else if(!p.remote)recordStatblockAttack(p.r,p.actor);
      return true;
    };
    if(p.remote){
      if(!netOnlApi()?.battleSubmitAttack({type:'attackBatch',calc:'raw204',area:'escape267',heroId:p.c.id,
        allyId:p.ally?.id,token:p.ally?.token,target:target.id,attribute:attr,roll,epoch:p.epoch,round:t.round,rev:t.rev},spend))return;
    }else{
      let freed=false;
      if(!D.inventoryCommit(()=>{
        if(!spend())return false;
        if(p.r)freed=applyEscape267(p.r,p.actor,target,attr,roll);
        else if(roll>=4){setEntangle267(p.c,0);freed=true;}
        return true;
      }))return;
      D.toast(freed?'Путы сняты':'Освободиться из пут не удалось',freed?'ok':'i');
    }
    escapeDraft267=null;D.mc();D.render(true);
  };
  D.netCombatControlHtml=function(c,splitLeave){
    var local=hostSheetBattle(c);
    if(local){
      var e=local.e,q=local.q,active=D.netRoundActive(e);
      var status=e.dead?'Выбыл':q.phase==='cards'?'Выбор карт':e.waitRound===q.number?'Ожидает следующего раунда':D.netRoundDone(e)?'Ход завершён':active?'Ваш ход':'Ожидание хода';
      return '<span class="b g">Раунд '+q.number+'</span><span class="b">'+status+'</span>'+
        battleRequestsButton244(local.room,false)+shockButton260(e,false)+D.speedRunHtml266(c)+(active&&roundRows(local.room).some(x=>entangleLevel267(x)&&damageTarget(local.room,x.id)===x)?escapeButton267(''):'')+(active?'<button class="btn bg sm" data-a="combatendturn">'+(lastRoundMember259(local.room,e)?'Завершить раунд':'Завершить ход')+'</button>':'');
    }
    var p=personalBattle(c);if(!p)return D.netCombatManaged(c)?'<span class="b">Состояние боя неизвестно. Подключитесь к кампании для обновления.</span>':null;if(!p.e&&!D.netCombatManaged(c))return null;if(!p.b||!p.e)return '<span class="b">Ожидаем свежий порядок хода от мастера</span>'+orderLink(p.room);var b=p.b,e=p.e,q=p.q,fresh=b.fresh,code=esc(p.room.code),id=esc(e.id);
    if(battleIdle248(b.data))return '<span class="b">'+(fresh?'Бой завершён':'Обновляем состояние боя…')+'</span>'+orderLink(p.room)+battleRequestsButton244(p.room,true);
    function btn(action,label,cls){return '<button class="btn '+cls+' sm" data-a="netguestturn" data-action="'+action+'" data-code="'+code+'" data-id="'+id+'">'+label+'</button>';}
    return '<span class="b g">Раунд '+(q?q.number:1)+'</span><span class="b">'+(!fresh?'Ожидаем мастера':e.dead?'Выбыл':!q||q.phase==='cards'?'Выбор карт':e.held?(e.cardValue&&e.cardValue.j?'Джокер · ждёт своего момента':'Ход отложен'):e.active?'Ваш ход':e.waitingNext?'Ожидает следующего раунда':e.completed?'Ход завершён':'Ожидание хода')+'</span>'+
      quickOrder215(p.room,b)+battleRequestsButton244(p.room,true)+areaGuest225(p)+shockButton260(e,true)+D.speedRunHtml266(c)+(fresh&&e.active&&b.data.canDamage&&Number(p.room.masterBuild)>=267?escapeButton267(''):'')+
      (fresh&&q&&q.phase==='active'&&e.active?btn('finish',e.last?'Завершить раунд':'Завершить ход','bg')+btn('hold','Отложить','bo')+btn('prepare','Заготовить','bo'):'')+
      (fresh&&q&&q.phase!=='cards'&&e.held?btn('resume',e.cardValue&&e.cardValue.j?'Начать ход (джокер)':'Вернуться в ход','bo'):'')+(splitLeave?'':D.netCombatLeaveHtml(c));
  };
  D.netCombatLeaveHtml=function(c){var p=personalBattle(c);return p&&p.e&&p.q&&p.b&&p.b.fresh&&Number(p.room.masterBuild)>=176?'<button class="btn bh sm" data-a="netbattleleave">Выйти из боя</button>':'';};
  D.netCombatEndTurn=function(c){if(finishHostSheet(c))return true;var p=personalBattle(c);if(!p||!p.e){if(!D.netCombatManaged(c))return false;D.toast('Ожидаем актуальный порядок хода от мастера','i');return true;}if(!p.b||!p.e||!p.b.fresh||!p.q||!p.e.active||p.q.phase!=='active'){D.toast('Сейчас не ваш ход или нет свежего снимка','i');return true;}
    A.netguestturn(p.e.id,{dataset:{code:p.room.code,action:'finish'}});return true;
  };
  function allyCardControls(x,e,r,b,skipWounds){
    var active=b.fresh,disabled=!active||x.dead?' disabled':'',st=x.state;
    function btn(field,value,label){return '<button class="btn bo sm" data-a="netallychange" data-code="'+esc(r.code)+'" data-id="'+esc(x.id)+'" data-field="'+field+'" data-value="'+value+'"'+disabled+'>'+label+'</button>';}
    function attackLabel(z){var strength=(x.at||[]).find(function(a){return a.name==='Сила';});return z.n+': '+String(z.dmg).replace(/Сила|str/gi,function(m){return 'Сила'+(strength?' (d'+strength.value+')':'');});}
    var attacks=(x.attacks||[]).map(function(z,i){return '<div class="hrow"><span>'+esc(attackLabel(z))+'</span>'+(active&&e.active&&!e.summonerPending&&!e.shock260?.noActs&&!x.dead&&!x.acted&&!z.spent266&&b.data.canDamage&&Number(r.masterBuild)>=182?'<button class="btn bo sm" data-a="netallyattack" data-code="'+esc(r.code)+'" data-id="'+esc(x.id)+'" data-n="'+i+'">Атака</button>':'')+'</div>';}).join('');
    const escape=active&&e.active&&!e.summonerPending&&!e.shock260?.noActs&&!x.dead&&!x.acted&&!st.sh&&b.data.canDamage&&Number(r.masterBuild)>=267?escapeButton267(x.id):'';
    return attacks+escape+(x.acted?'<p class="sub">Атака в этом раунде выполнена.</p>':'')+'<div class="net-campaign-actions">'+(!x.live&&!x.dead&&!x.summonId&&Number(r.masterBuild)>=168?'<button class="btn bg sm" data-a="netallyjoin" data-code="'+esc(r.code)+'" data-id="'+esc(x.id)+'"'+disabled+'>Добавить в бой</button>':'')+(skipWounds?'':x.wild?(st.wo>0?btn('wo',st.wo-1,'− рана'):'')+'<span>Раны '+st.wo+'/3</span>'+(st.wo<3?btn('wo',st.wo+1,'+ рана'):''):btn('wo',st.wo?0:1,'Рана '+st.wo+'/1'))+(x.live&&b.data.round&&st.sh?shockButton260(e,true):btn('sh',!st.sh,st.sh?'Снять шок':'Шок'))+(st.fa>0?btn('fa',st.fa-1,'− усталость'):'')+'<span>Усталость '+st.fa+'/2</span>'+(st.fa<2?btn('fa',st.fa+1,'+ усталость'):'')+'</div>';
  }
  D.netAllyCardExtra=function(e,r,b){var x=(b.data.allies||[]).find(function(a){return a.fighterId===e.id;});return x?allyCardControls(x,e,r,b):'';};
  function allyGuestHtml(r,ordinaryOnly){
    var api=netOnlApi(),c=r&&D.campaignHero(r),b=r&&api&&api.battleView&&api.battleView(r.code);
    if(!b)return '<p class="sub">Снимок союзников ещё не получен. Подключитесь к мастеру.</p>';
    var rows=(b.data.allies||[]).filter(function(x){return c&&x.heroId===c.id&&(!ordinaryOnly||!x.summonId);});
    return (b.fresh?'':'<p class="sub">Нет свежего снимка; управление отключено.</p>')+(rows.map(function(x,i){
      var e=(b.data.order||[]).find(function(y){return y.id===x.fighterId;});
      if(!e)e={id:'ally:'+x.id,name:x.name,kind:'ally',side:'hero',wild:!!x.wild,owned:false,dead:x.dead,active:false,stats:(x.at||[]).map(function(z){return {name:z.name,value:D.dl(z.value)};}).concat([{name:'Шаг',value:String(x.pace)},{name:'Защита',value:String(x.par)},{name:'Стойкость',value:String(x.tgh)},{name:'Броня',value:String(x.armor)}]),skills:(x.skills||[]).map(function(z){return {name:z.n,value:'d'+z.v};}),state:Object.assign({labels:x.states||[]},x.state)};
      return D.gmGuestCard(e,i,r,b,(x.summonId?'<p class="sub">Призыв: '+esc(c.name)+(x.live?'':' · вне боя')+'</p>':'')+allyCardControls(x,e,r,b));
    }).join('')||'<p class="sub">Мастер пока не назначил вам союзников.</p>');
  }
  function attackVersionOK(r,b,api){
    if(!!(Number(r.masterBuild)>=204)===(b.data.attackProtocol==='raw204'))return true;
    D.toast('Версия мастера изменилась. Ожидаем согласование; расхода нет.','i');
    if(api.refreshMetadata)api.refreshMetadata();api.battleRequest(true);return false;
  }
  // One manual scene adjustment contract for both master and guest statblocks.
  function statblockConditions235(prefix,suffix,ranged,areas){
    return (ranged?D.fld('Штраф дистанции',D.inp(prefix+'range'+suffix,0,'number')):'')+
      D.fld('Укрытие',D.inp(prefix+'cover'+suffix,0,'number'))+(areas===undefined?D.fld('Освещение',D.inp(prefix+'light'+suffix,0,'number')):'<p class="sub">Освещение сцены ведущего</p>'+D.lightFields272(prefix+suffix,areas));
  }
  function statblockConditionsRead235(prefix,suffix,ranged,scene,areas,nightVision){
    var range=ranged?Number(D.val(prefix+'range'+suffix)):0,cover=Number(D.val(prefix+'cover'+suffix)),light=Number(D.val(prefix+'light'+suffix)),z;
    if(areas!==undefined){
      const ids=Array.from(document.querySelectorAll('input[name="'+prefix+suffix+'-area272"]:checked')).map(x=>x.value),result=D.lightSelection272(areas,ids,scene?.light??0);
      if(result.invalid)return null;light=nightVision&&result.value<0&&result.value>=-2?0:result.value;
      z={distance:'',range,cover,light:'auto',size:'auto',areas272:ids};
    }
    return [0,-2,-4].includes(range)&&[0,-1,-2,-4,-6].includes(cover)&&[0,-1,-2,-4,-6].includes(light)?{penalty:-range-cover-light,condition:z}:null;
  }
  var allyAttackCompose=null;
  D.attackDiceHtml250=function(skill,damage,mods,wild,effect){
    return '<div class="attack-dice250"><div><small>Проверка · '+(wild?'лучший результат':'кость навыка')+'</small><b>'+esc(skill)+'</b>'+(wild?'<span class="attack-wild250">d6 ДК</span>':'')+'<small>'+esc(mods||'Поправки уточняются в диалоге цели')+'</small></div><div><small>'+(effect?'Эффект':'Урон · сумма кубиков')+'</small><b>'+esc(damage)+'</b></div></div>';
  };
  function attackFormula250(formula,str){
    return String(formula||'—').replace(/Сила|str/gi,()=>str?'Сила '+str:'Сила').replace(/\s*\+\s*/g,' + ');
  }
  function guestAttackDice250(x,e,w){
    var name=D.SK[w.skill]?.n||w.skill,sk=(x.skills||[]).find(a=>a.n===name),str=(x.at||[]).find(a=>a.name==='Сила'),mod=x.attackMods250?.[w.kind==='ranged'?'ranged':'melee'];
    return D.attackDiceHtml250(name+(sk?' '+D.dl(sk.v):' · не указан'),attackFormula250(w.dmg,str&&D.dl(str.value)),Number.isFinite(mod)?'Поправки бойца '+D.sgn(mod)+' · цель отдельно':'Поправки бойца уточняет мастер',x.wild);
  }
  function masterAttackDice250(e,a){
    var ranged=allyAttackKind(a)==='ranged',name=D.SK[a.sk]?.n||a.sk||'Навык',sk=(e.sk||[]).find(z=>z.n===name);
    return D.attackDiceHtml250(name+(sk?' '+D.dl(sk.v):' · не указан'),attackFormula250(a.dmg||a.d,D.dl(D.gmStrength269(e)??D.mAtv(e,'strength'))),'Поправки бойца '+D.sgn(-statblockAttackPenalty235(e,ranged,a.sk)+(e.card?.j?2:0))+' · цель отдельно',e.wild);
  }
  function allyAttackContext(code,id,weapon){
    var r=guestBattleRow(code),api=netOnlApi(),b=r&&api.battleView(code),c=r&&D.campaignHero(r),x=b&&(b.data.allies||[]).find(function(a){return a.id===id;}),e=x&&(b.data.order||[]).find(function(a){return a.id===x.fighterId;});
    if(!r||Number(r.masterBuild)<182||!c||!x||x.heroId!==c.id||!b.fresh||!b.data.canDamage||!e||!e.owned||!e.active||e.summonerPending||e.dead||e.shock260?.noActs||e.state?.sh||e.state?.incap||x.state?.sh||x.state?.incap||x.dead||x.acted||!b.data.round||b.data.round.phase!=='active'||!(x.attacks||[])[weapon])return null;
    if(x.attacks[weapon].spent266||e.entangle267===2&&['strength','agility'].includes(D.SK[x.attacks[weapon].skill]?.a))return null;
    return {r:r,b:b,c:c,x:x,e:e,w:x.attacks[weapon],api:api,targets:(b.data.order||[]).filter(function(a){return a.targetable&&!a.dead&&a.id!==e.id&&directView266({},e,a);})};
  }
  A.netallyattack=function(id,el){
    var weapon=Number(el.dataset.n),p=allyAttackContext(el.dataset.code,id,weapon);if(!p)return;
    allyAttackCompose={code:p.r.code,id:id,weapon:weapon,epoch:p.b.data.battleEpoch,round:p.b.data.round.number,rev:p.b.data.round.rev,token:p.x.token};

    var fields='<div class="target-numbers252">'+targetNumber252('ally-hit','Попадание',null,-10000,10000)+
      targetNumber252('ally-damage','Урон',null,0,10000)+targetNumber252('ally-ap','ББ',p.w.ap||'',0,1000)+
      targetNumber252('ally-delta','Прочий штраф',0,-100,100)+'</div><div class="fg attack-conditions261">'+
      statblockConditions235('ally-','',p.w.kind==='ranged',Number(p.r.masterBuild)>=272?p.b.data.sceneInfo?.lightAreas272||[]:undefined)+'</div>'+
      ((!p.w.kind||p.w.kind==='melee')&&p.targets.some(x=>x.damageField272)?'<label class="tg"><input type="checkbox" id="ally-field272"> Фактический контакт с полем</label>':'')+'<label class="tg"><input type="checkbox" id="ally-final"> Урон уже итоговый</label>';
    D.modal(D.mh('Атака · '+p.x.name,'<p class="sub">'+esc(p.w.n)+'</p>'+guestAttackDice250(p.x,p.e,p.w)+
      singleAttackTarget252('ally-target',p.targets,fields,true),
      '<button class="btn bo" data-a="mclose">Отмена</button><button class="btn bg" data-a="netallyattackok">Отправить</button>'));
  };
  A.netallyattackok=function(){
    var t=allyAttackCompose,p=t&&allyAttackContext(t.code,t.id,t.weapon);if(!p||p.b.data.battleEpoch!==t.epoch||p.b.data.round.number!==t.round||p.b.data.round.rev!==t.rev||p.x.token!==t.token){D.toast('Ход или союзник изменился','i');return;}
    var id=D.val('ally-target'),hit=D.val('ally-hit'),d=D.val('ally-damage'),ap=Number(D.val('ally-ap')||0),delta=Number(D.val('ally-delta')||0),roll=hit===''?null:Number(hit),damage=d===''?null:Number(d);
    var condition=statblockConditionsRead235('ally-','',p.w.kind==='ranged',p.b.data.sceneInfo?.scene,Number(p.r.masterBuild)>=272?p.b.data.sceneInfo?.lightAreas272||[]:undefined,p.x.nightVision272);if(condition){delta+=condition.penalty;if(condition.condition&&D.chk('ally-field272')){if(p.w.kind!=='melee'||!p.targets.some(x=>x.id===id&&x.damageField272))return;condition.condition.fieldContact272=true;}}
    if(!condition||!p.targets.some(function(e){return e.id===id;})||roll!==null&&(!Number.isInteger(roll)||Math.abs(roll)>10000)||!damageNumbers(damage===null?0:damage,ap)||!Number.isInteger(delta)||Math.abs(delta)>100||roll===null&&damage===null){D.toast('Выберите цель и введите корректный результат','err');return;}
    if(!attackVersionOK(p.r,p.b,p.api))return;
    var raw=Number(p.r.masterBuild)>=203,final=!!document.getElementById('ally-final').checked,bonus=p.e.cardValue&&p.e.cardValue.j?2:0;if(damage!==null&&!damageNumbers(damage+(final?0:bonus),ap))return;var revised=Number(p.r.masterBuild)>=204,payload={calc:revised?'raw204':raw?'raw203':undefined,type:'attackBatch',target:id,heroId:p.c.id,allyId:p.x.id,token:p.x.token,weapon:t.weapon,epoch:t.epoch,round:t.round,rev:p.b.data.round.rev,kind:p.w.kind,man:'',rof:1,sizePolicy:'host',targets:[{id:id,roll:roll,damage:raw||damage===null||final?damage:damage+bonus,ap:ap,delta:delta,manualSize:0,damageFinal:raw?final:undefined,damageDelta:raw?0:undefined,...(condition.condition?{condition:condition.condition}:{})}]};if(condition.condition)payload.sceneRev=p.b.data.sceneInfo?.revision||0;
    if(revised){if(!p.api.battleSubmitAttack(payload,function(){return true;}))return;}
    allyAttackCompose=null;D.mc();if(!revised)p.api.battleCommand(payload);
  };
  D.netIsGuest=function(){var api=netOnlApi();return !!(api&&api.state.active&&api.state.role==='guest');};
  function activeGuestRoom(){var api=netOnlApi();return D.netIsGuest()&&api.campaigns().find(function(r){return r.code===api.state.code&&r.masterDid===api.state.masterDid;});}
  D.netGuestGmRosterHtml=function(){var r=activeGuestRoom();if(!r)return '<p class="sub">Ожидаем данные кампании.</p>';return '<div class="net-gm-heading"><h3>'+esc(r.name||'Кампания')+'</h3><div class="net-campaign-actions"><button class="btn bo sm" data-a="campaignGuestOpen" data-id="'+esc(r.code)+'">К кампании</button><button class="btn bo sm" data-a="netheroopen" data-id="'+esc(r.code)+'">Лист</button></div></div>'+netGuestParty(r)+netFold(JSON.stringify(['gm-my-allies',r.code]),'Мои союзники',allyGuestHtml(r),true);};
  D.netGuestGmRoster=function(){var r=activeGuestRoom();return (r?'<div class="fr"><button class="btn bo sm" data-a="campaignGuestOpen" data-id="'+esc(r.code)+'">К кампании</button></div>':'')+netFold('gm-guest-roster','Сетевой отряд','<div id="gm-guest-roster">'+D.netGuestGmRosterHtml()+'</div>',true,'net-gm-roster');};
  function battleGuestHtml(r){
    if(!r)return '<p class="sub">Состояние боя неизвестно. Подключитесь к кампании для обновления.</p>';
    var api=netOnlApi(),b=r&&api&&api.battleView(r.code);
    var attackStatus=r&&api&&api.battleAttackStatus&&api.battleAttackStatus(r.code),statusHtml=attackStatus?'<p class="sub">'+esc(attackStatus)+'</p>':'';
    if(!b)return statusHtml+battleRequestsButton244(r,true)+'<p class="sub">Ожидаем снимок порядка хода от мастера…</p>';if(!b.data.published)return statusHtml+battleRequestsButton244(r,true)+'<p class="sub">Мастер пока не открыл порядок хода.</p>';
    var c=D.campaignHero(r),p=c&&personalBattle(c);
    if(battleIdle248(b.data))return statusHtml+battleRequestsButton244(r,true)+'<p class="sub">'+(b.fresh?'Бой завершён. Ожидаем подготовку следующего боя.':'Обновляем состояние боя…')+'</p>'+
      (b.fresh&&p?.e&&!p.e.dead?'<button class="btn bo sm" data-a="netguestcard" data-code="'+esc(r.code)+'" data-id="'+esc(p.e.id)+'">Выбрать карту следующего боя</button>':'');
    return statusHtml+battleRequestsButton244(r,true)+(p?areaGuest225(p):'')+(b.data.round?'<p class="sub">'+esc((b.data.order||[]).find(e=>e.active&&!e.summonerPending&&!e.completed)?.name||'')+' · Раунд '+b.data.round.number+' · '+({cards:'Выбор карт',active:'В бою',finished:'Завершён'})[b.data.round.phase]+(Number.isSafeInteger(b.data.round.seconds263)?' · <span class="battle-time263">Бой '+D.duration263(b.data.round.seconds263)+'</span>':'')+'</p>':'')+(Number.isInteger(b.data.sceneInfo?.deckCount243)?'<p class="sub">Колода: осталось '+b.data.sceneInfo.deckCount243+' · вне колоды '+(54-b.data.sceneInfo.deckCount243)+'</p>':'')+(b.fresh?'':'<p class="sub">Обновляем порядок хода · последний снимок, действия временно недоступны.</p>')+
      (D.netCombatSections(b.data.order||[],true,function(e,i){return D.gmGuestCard(e,i,r,b);})||'<p class="sub">Нет видимых бойцов.</p>')+((b.data.myDamage||[]).length?netFold(JSON.stringify(['battle-log',r.code]),'Журнал боя',battleLogRows246(b.data.myDamage),false):'');
  }
  A.netBattleRefresh248=function(){var r=activeGuestRoom(),api=netOnlApi();if(r){api.battleRequest(true);D.toast('Запрашиваем актуальное состояние боя','i');}else D.toast('Подключитесь к кампании и повторите обновление','i');};
  D.netGuestCombatHtml=function(){var r=activeGuestRoom(),c=r&&D.campaignHero(r);return (D.sceneText&&D.sceneFor&&c?'<p class="sub">Место боя: '+esc(D.pcBattlePlace243?D.pcBattlePlace243(c):'Уточняет мастер')+' · '+esc(D.sceneText(D.sceneFor(c)))+'</p>':'')+'<h2 class="gch">'+ic('cards')+' Порядок хода</h2><div id="gm-guest-order">'+battleGuestHtml(activeGuestRoom())+'</div>';};
  /* b173: compact target selector; existing attack consumes actions/ammo once on Apply. */
  var targetCompose=null,targetDrafts=new Map();
  function sheetBattle(c){
    var owner=D.netHostSheetBattle&&D.netHostSheetBattle(c);
    if(owner){
      var r=owner.room,rows=roundRows(r).filter(function(e){return damageTarget(r,e.id)===e;}).map(function(e){
        var info=e.netRef&&D.netBattleInfo(e),parry=e.netRef?info?.stats?.parry:battleParry(e);
        var controller=e.netRef&&battleOwner(r,e);
        return {id:e.id,name:e.name,active:D.netRoundActive(e),targetable:true,targetParry:parry,
          targetSize:battleSize(e),state:allyState(e),...healFields257(r,e,true),powerHeal:!e.netRef||Number(controller?.build)>=174,
          powerSuccor:!e.netRef||Number(controller?.build)>=174&&controller.heroRights?.fa};
      });
      return {local:owner,room:{code:r.id,masterBuild:224},e:Object.assign({},rows.find(e=>e.id===owner.e.id)||{id:owner.e.id}, {active:D.netRoundActive(owner.e)}),q:owner.q,b:{fresh:true,data:{order:rows,battleEpoch:r.battleEpoch,canDamage:true,automation:automation(r)}}};
    }
    return D.netTargetRows(c);
  }
  D.netTargetRows=function(c){var p=personalBattle(c);if(!p||Number(p.room.masterBuild)<173||!p.e&&p.b&&p.b.fresh&&!c.netCombatSync)return null;return p;};
  function targetRows(p,direct=false){return p&&p.e&&p.b&&p.b.data.order.filter(function(e){return e.targetable&&!e.dead&&e.id!==p.e.id&&(!direct||directView266(p,p.e,e));})||[];}

  function targetDetails252(body,selected,open,attributes){
    return '<details class="target-details252" '+(attributes||'')+(selected?'':' hidden')+
      (open?' open':'')+'><summary>Броски и условия</summary>'+body+'</details>';
  }

  function targetSelect252(attributes,rows,selected,empty){
    var options=empty?'<option value="">Не выбрана</option>':'';
    return '<select '+attributes+'>'+options+rows.map(function(e){
      return '<option value="'+esc(e.id)+'"'+(selected===e.id?' selected':'')+'>'+esc(e.name)+'</option>';
    }).join('')+'</select>';
  }
  function singleAttackTarget252(id,rows,body,unselected){
    return targetCard252('<label class="fld target-select252"><span>Цель</span>'+
      targetSelect252('id="'+id+'" data-single-target252',rows,unselected?'':rows[0]?.id,unselected)+'</label>',body,!unselected);
  }
  if(typeof document!=='undefined')document.addEventListener('change',function(event){
    var select=event.target;
    if(select.matches('[data-single-target252], [data-area-target225]'))
      revealTargetDetails252(select.closest('.target-card252')?.querySelector('[data-target-details252]'),
        select.type==='checkbox'?select.checked:!!select.value);
  });
  function targetName252(e){
    var state=e.state||{};
    return esc(e.name)+' <small>'+esc([state.sh?'Шок':'',state.wo?'Ран: '+state.wo:'',state.fa?'Усталость: '+state.fa:''].filter(Boolean).join(' · '))+'</small>';
  }
  function targetCard252(header,body,selected){
    return '<div class="net-campaign-card target-card252">'+header+
      (body?targetDetails252(body,selected,selected,'data-target-details252'):'')+'</div>';
  }
  function targetNumber252(id,label,value,min,max){
    return '<label class="target-number252"><span>'+esc(label)+'</span><input id="'+id+'" type="number" step="1" '+
      (min==null?'':'min="'+min+'" ')+(max==null?'':'max="'+max+'" ')+
      'value="'+esc(value??'')+'" placeholder="—"></label>';
  }
  function targetScene252(t,e,i){
    return t.sceneEnabled?D.sceneConditionFields('power-scene-'+i,D.sceneDefaultCondition(),!!e.targetSizeHidden,e.targetSize)+
      '<p class="sub" data-power-scene-hint="'+i+'"></p>':'';
  }
  function boltFields252(t){
    return t.rows.map(function(e,i){
      var picks='',fields='';
      for(var shot=1;shot<=3;shot++){
        var id=i+'-'+shot;
        picks+='<label class="bolt-pick252" title="Стрела '+shot+'"><input type="checkbox" data-bolt-target252="'+i+
          '" data-bolt-shot252="'+shot+'" aria-label="'+esc(e.name)+' · стрела '+shot+'"><span>'+shot+'</span></label>';
        fields+='<div class="target-numbers252" data-bolt-fields252="'+id+'" hidden>'+
          targetNumber252('net-bolt-roll-'+id,'Проверка '+shot,'',-10000,10000)+
          targetNumber252('net-hit'+(shot===1?'':shot)+'-'+i,'Урон '+shot,'',0,10000)+'</div>';
      }
      return targetCard252('<div class="bolt-target252"><span>'+targetName252(e)+'</span><div class="bolt-picks252">'+picks+'</div></div>',
        fields+'<div class="target-numbers252">'+targetNumber252('net-ap-'+i,'ББ',t.ap252,0,1000)+'</div>'+targetScene252(t,e,i),false);
    }).join('');
  }
  function powerTargetFields252(t){
    if(t.detailedBolt)return boltFields252(t);
    return t.rows.map(function(e,i){
      var body=t.kind==='attack'?'<div class="target-numbers252">'+
        targetNumber252('net-hit-'+i,'Урон',null,0,10000)+targetNumber252('net-ap-'+i,'ББ',t.ap252,0,1000)+'</div>'+
        (t.pw.id==='bolt'?'<div class="target-numbers252">'+targetNumber252('net-hit2-'+i,'Урон 2',null,0,10000)+
          targetNumber252('net-hit3-'+i,'Урон 3',null,0,10000)+'</div>':'')+targetScene252(t,e,i):
        t.plan236&&t.kind==='manual'?'<label class="fld">Уточнение для цели<input id="net-power-note236-'+i+
          '" maxlength="100" placeholder="'+(t.pw.id==='smite'?'Конкретное оружие / обойма':'Результат за столом')+'"></label>':t.pw.id==='smite'?'<p class="sub">Оружие выбирает владелец или ведущий. '+esc(D.smiteWarning271)+'</p>':'';
      var why=t.kind==='heal'?targetHealReason257(e,t.pw.id):'';return targetCard252('<label class="tg"><input type="checkbox" data-net-target="'+i+'" data-target-id252="'+esc(e.id)+'"> '+targetName252(e)+(why?' <small>'+esc(D.healReasonText251(why))+'</small>':'')+'</label>',body,false);
    }).join('');
  }
  function targetSlot(c,slot){return slot==='hand2'?'hand2':'hand1';}
  function targetGear(c,slot){return (c.ge||[]).find(function(g){return g.slot===slot||slot==='hand1'&&g.slot==='hands';});}
  function targetKey(c,p,slot,uid){return JSON.stringify([c.id,p.room.code,p.b.data.battleEpoch,p.q?p.q.number:1,p.e.turnSerial||0,slot,uid||'unarmed']);}
  function targetDraft(c,p,slot,uid,create){if(!p||!p.e||!p.b)return null;var key=targetKey(c,p,slot,uid),d=targetDrafts.get(key);if(!d&&create){d={selected:[],values:Object.create(null)};targetDrafts.set(key,d);while(targetDrafts.size>80)targetDrafts.delete(targetDrafts.keys().next().value);}return d;}
  D.netTargetSelection=function(c,arm){var p=sheetBattle(c);if(!p||!p.e||!p.b)return null;var slot=arm===c.cmb.arm2?'hand2':'hand1',g=targetGear(c,slot),d=targetDraft(c,p,slot,g&&g.uid,false);if(!d)return null;
    var rows=targetRows(p),chosen=d.selected.map(function(id){return rows.find(function(e){return e.id===id;});}).filter(Boolean),e=chosen[0];var w=g&&D.itemOf(c,g),v=(d.shots||[]).find(function(z){return z.id===e?.id;}),sceneMods=e&&v&&v.condition&&D.sceneAttackMods&&Number(p.room.masterBuild)>=214?D.sceneAttackMods(c,arm,w,e,v.condition):null;return e?{modifier:D.relativeSize269(e.targetSize,D.dv(c).size),sizeHidden:!!e.targetSizeHidden,parry:e.targetParry,kind:w&&w.c==='ranged'?'ranged':'melee',name:e.name,count:chosen.length,stale:!p.b.fresh,sceneMods:sceneMods}:null;
  };
  D.netTargetSize=function(c,arm){var t=D.netTargetSelection(c,arm);return t&&Number.isFinite(t.modifier)?t:null;};
  D.netWeaponAP=function(c,w,man){
    var base=Math.max(0,Number(w&&w.ap)||0),extra=0,mixed=false;
    if(w&&w.c==='ranged'&&!w.sh&&w.ammo&&D.pools){var sources=D.pools(c,w.ammo),need=D.shotCost(w,man)||1,types=new Set();
      sources.forEach(function(g){if(need<=0)return;var available=g.left!=null?g.left:g.qty;if(!(available>0))return;types.add(Math.max(0,Number((D.itemOf(c,g)||{}).ap)||0));need-=Math.min(need,available);});
      if(types.size){extra=types.values().next().value;mixed=types.size>1;}
    }
    return {value:Math.max(base,extra)||'',mixed:mixed,ammoAP:extra};
  };
  D.netAttackSlots=function(w,man){if(D.isThrownWeapon&&D.isThrownWeapon(w))return 1;return man==='rapid'?(w.c==='ranged'?6:3):man==='auto'?Math.max(1,Math.min(12,w.rof||1)):man==='suppress'?12:1;};
  D.netAttackShotCost=function(w,man,count){return man==='rapid'?count:man==='auto'?Math.max(1,w.rof||1)*count:D.shotCost(w,man);};

  function weaponShotFields(c,t,ap){
    var arm=t.slot==='hand2'?c.cmb.arm2:c.cmb.arm1,shots=t.draft.shots||[];
    return Array.from({length:t.max},function(_,i){
      var v=shots[i]||{},selected=Object.hasOwn(v,'id')?v.id:t.draft.selected[i]||'';
      var controls='<label class="fld target-select252"><span>'+(t.max>1?'Цель атаки '+(i+1):'Цель')+'</span>'+
        targetSelect252('data-net-shot="'+i+'"',t.rows,selected,true)+'</label>';
      if(t.preview)return '<div class="net-campaign-card target-card252" data-weapon-card252>'+controls+'</div>';
      var e=t.rows.find(z=>z.id===selected),conditions=t.sceneEnabled&&D.sceneConditionFields?
        '<div data-scene-shot="'+i+'">'+D.sceneConditionFields('shot-scene-'+i,v.condition||D.sceneDefaultCondition(arm),!!e?.targetSizeHidden,e?.targetSize,t.kind==='melee',t.kind==='melee'&&!!e?.damageField272)+
        '</div><p class="sub" data-scene-hint="'+i+'"></p>':'';
      var fields='<div class="target-numbers252">'+
        (t.man==='suppress'?'':targetNumber252('net-roll-'+i,'Попадание',v.roll,-10000,10000))+
        targetNumber252('net-hit-'+i,'Урон',v.damage,0,10000)+targetNumber252('net-ap-'+i,'ББ',v.ap??ap,0,1000)+
        '</div><label class="tg"><input type="checkbox" id="net-final-'+i+'"'+(v.damageFinal?' checked':'')+
        '> Урон уже итоговый</label><p class="sub" data-net-shot-damage="'+i+'"></p><p class="sub" data-net-shot-tn="'+i+'"></p>'+conditions;
      return '<div class="net-campaign-card target-card252" data-weapon-card252>'+controls+
        targetDetails252(fields,!!selected,!!selected,'data-target-details252')+'</div>';
    }).join('');
  }
  function refreshWeaponTargets252(){
    var cards=Array.from(document.querySelectorAll('#net-weapon-draft [data-weapon-card252]'));
    var last=cards.reduce((index,card,i)=>card.querySelector('select').value?i:index,-1);
    cards.forEach(function(card,i){
      card.hidden=i>last+1;
      revealTargetDetails252(card.querySelector('[data-target-details252]'),!!card.querySelector('select').value);
    });
  }
  function attackDelta(c,t,e,host,authority,shot){var arm=t.slot==='hand2'?c.cmb.arm2:c.cmb.arm1,scene=t.sceneEnabled&&shot&&shot.condition&&D.sceneAttackMods?D.sceneAttackMods(c,arm,t.w,e,shot.condition):null,size=host?0:scene?scene.size:Number.isFinite(e.targetSize)?D.relativeSize269(e.targetSize,D.dv(c).size):Number((arm.mods||{}).size)||0,model=D.attackModel(c,arm,size,4,t.w,scene);return authority?model.clientDelta:model.delta;}
  function damageBonus(c,t){return D.attackDamageBonus(c,t.slot==='hand2'?c.cmb.arm2:c.cmb.arm1,t.w,t.uid||null);}
  function shotHints(t,c){
    if(!t.v178)return;
    if(t.sceneEnabled&&D.sceneAttackMods)document.querySelectorAll('#net-weapon-draft [data-scene-hint]').forEach(function(el){var v=t.draft.shots[Number(el.dataset.sceneHint)],e=v&&t.rows.find(function(z){return z.id===v.id;}),arm=t.slot==='hand2'?c.cmb.arm2:c.cmb.arm1,m=v&&v.condition&&D.sceneAttackMods(c,arm,t.w,e,v.condition);el.textContent=m?D.sceneConditionHint(m):'';});
    if(t.preview)return;
    document.querySelectorAll('#net-weapon-draft [data-net-shot-damage]').forEach(function(el){var v=t.draft.shots[Number(el.dataset.netShotDamage)],b=damageBonus(c,t);el.textContent=v&&v.damageFinal?'Итог без автопоправок':('Автопоправка '+D.sgn(b)+(v&&v.damage!==''&&v.damage!=null?' · итог '+Math.max(0,Number(v.damage)+b):''));});
    document.querySelectorAll('#net-weapon-draft [data-net-shot-tn]').forEach(function(el){
      var v=(t.draft.shots||[])[Number(el.dataset.netShotTn)],e=v&&t.rows.find(function(x){return x.id===v.id;});
      if(!e){el.textContent='';return;}if(t.manualHits||t.man==='suppress'){el.textContent='Попадание определяется за столом.';return;}
      var base=t.kind==='melee'?e.targetParry:4;
      if(!Number.isFinite(base)||e.targetSizeHidden){el.textContent=(!Number.isFinite(base)?'Защита скрыта':'Размер цели скрыт')+': попадание определит мастер.';return;}
      var result=D.netAttackDetail(v.roll==null||v.roll===''?null:Number(v.roll),base,attackDelta(c,t,e,false,false,v));
      el.textContent='Сложность '+result.tn+' · '+(result.outcome==='manual'?'подъём +4':result.outcome==='miss'?'промах':result.outcome==='hit'?'попадание':result.raises+' подъём(ов) (+d6 к урону один раз)');
    });
  }
  function weaponTargetFields(c,t,ap){
    var arm=t.slot==='hand2'?c.cmb.arm2:c.cmb.arm1;
    return t.rows.map(function(e,i){var st=e.state||{},v=t.draft.values[e.id]||{},selected=t.draft.selected.indexOf(e.id)>=0,tn=Number.isFinite(e.targetSize)&&D.tnArm?D.tnArm(c,arm,D.relativeSize269(e.targetSize,D.dv(c).size)):null;
      return '<div class="net-campaign-card"><label class="tg"><input type="checkbox" data-net-target="'+i+'"'+(selected?' checked':'')+'> '+esc(e.name)+' <small>'+esc([st.sh?'Шок':'',st.wo?'Ран: '+st.wo:'',st.fa?'Усталость: '+st.fa:''].filter(Boolean).join(' · '))+'</small></label>'+(tn!=null?'<p class="sub">Сложность '+tn+' · размер '+(e.targetSize>0?'+':'')+e.targetSize+'</p>':'')+(t.preview?'':'<div class="fg"><div class="fld"><label>Итог урона (пусто — промах)</label><input id="net-hit-'+i+'" type="number" min="0" max="10000" placeholder="—" value="'+esc(v.damage==null?'':v.damage)+'"></div><div class="fld"><label>ББ</label><input id="net-ap-'+i+'" type="number" min="0" max="1000" placeholder="—" value="'+esc(v.ap==null?ap:v.ap)+'"></div></div>')+'</div>';
    }).join('');
  }
  function saveWeaponDraft(){var t=targetCompose;if(!t||!document.getElementById('net-weapon-draft'))return;
    if(t.v178){var previous=t.draft.shots||[];t.draft.shots=Array.from(document.querySelectorAll('#net-weapon-draft [data-net-shot]')).map(function(x,i){var old=previous[i]||{},v={id:x.value};if(t.sceneEnabled&&D.sceneReadCondition){var c=D.cur(),arm=t.slot==='hand2'?c.cmb.arm2:c.cmb.arm1,e=t.rows.find(function(z){return z.id===v.id;});if(!t.draft.conditions)t.draft.conditions=Object.create(null);if(old.id!==v.id){if(old.id&&old.condition)t.draft.conditions[old.id]=old.condition;v.condition=t.draft.conditions[v.id]||D.sceneDefaultCondition(arm);var box=document.querySelector('[data-scene-shot="'+i+'"]');if(box)box.innerHTML=D.sceneConditionFields('shot-scene-'+i,v.condition,!!(e&&e.targetSizeHidden),e&&e.targetSize,t.kind==='melee',t.kind==='melee'&&!!e?.damageField272);}else v.condition=D.sceneReadCondition('shot-scene-'+i)||old.condition||D.sceneDefaultCondition(arm);if(v.id)t.draft.conditions[v.id]=v.condition;}['roll','damage','ap'].forEach(function(k){var el=document.getElementById('net-'+({roll:'roll',damage:'hit',ap:'ap'}[k])+'-'+i);v[k]=el?el.value:old[k];});var final=document.getElementById('net-final-'+i);v.damageFinal=final?final.checked:!!old.damageFinal;return v;});t.draft.selected=t.draft.shots.map(function(x){return x.id;}).filter(Boolean);var c=D.cur();if(c&&c.id===t.hero)shotHints(t,c);refreshWeaponTargets252();return;}
    var checked=Array.from(document.querySelectorAll('#net-weapon-draft [data-net-target]:checked')).map(function(x){return t.rows[Number(x.dataset.netTarget)];}).filter(Boolean).map(function(x){return x.id;});
    t.draft.selected=t.draft.selected.filter(function(id){return checked.indexOf(id)>=0;}).concat(checked.filter(function(id){return t.draft.selected.indexOf(id)<0;}));
    if(!t.preview)t.rows.forEach(function(e,i){var h=document.getElementById('net-hit-'+i),ap=document.getElementById('net-ap-'+i);if(h&&ap)t.draft.values[e.id]={damage:h.value,ap:ap.value};});
  }
  if(typeof document!=='undefined'){document.addEventListener('input',e=>{if(document.getElementById('net-weapon-draft'))D.quickModalRun259(e,saveWeaponDraft);});document.addEventListener('change',e=>{if(document.getElementById('net-weapon-draft'))D.quickModalRun259(e,saveWeaponDraft);});}
  D.netTargetButton=function(c,slot){var p=sheetBattle(c);if(!p||!p.e)return '';var g=targetGear(c,slot),d=targetDraft(c,p,slot,g&&g.uid,false),rows=targetRows(p),count=d?d.selected.filter(function(id){return rows.some(function(e){return e.id===id;});}).length:0;var target=D.netTargetSelection(c,slot==='hand2'?c.cmb.arm2:c.cmb.arm1);return '<button class="btn bo sm" data-a="nettargetpick" data-n="'+slot+'">Цели'+(target?' · '+esc(target.name)+(count>1?' +'+(count-1):''):'')+'</button>';};
  A.nettargetpick=function(id,el){var c=D.cur(),slot=targetSlot(c,el.dataset.n),g=targetGear(c,slot),w=g?D.itemOf(c,g):{n:'Удар кулаком',c:'melee',dmg:D.hs(c,'martialArtist')?'Сила+d4':'Сила',sk:'fighting'};if(w){var arm=slot==='hand2'?c.cmb.arm2:c.cmb.arm1;D.netWeaponTarget(c,w,arm&&arm.man||c.cmb.mn,null,slot,g&&g.uid,true);}};
  function weaponContext253(c){var p=powerContext249(c);return p?.peace?p:sheetBattle(c);}
  D.netWeaponTarget=function(c,w,man,perform,slot,uid,preview){if(D.formOf(c)&&!w.formId272){D.toast('Снаряжение в облике недоступно','i');return true;}if(D.shockNoActs260(c)){D.actGate(c);return true;}var p=weaponContext253(c);if(!p){if(D.netCampaignPowerSheet249(c)){D.toast('Ожидаем актуальное состояние кампании; расхода нет','i');return true;}return false;}if(p.peace&&!D.peaceGate253(c))return true;if(!p.e||!p.b||!p.b.fresh||!p.b.data.canDamage){D.toast(!p.b||!p.b.fresh?'Ожидаем свежий порядок хода от мастера':!p.e?'Персонаж ещё не в опубликованном порядке хода':p.b.data.attackBlocked?'Мастер ещё не подтвердил актуальный лист для атаки':'Атака пока недоступна по правилам боя','i');var api=netOnlApi();if(api)api.battleRequest(true);return true;}
    if(!preview&&!p.peace&&(!p.e.active||!p.q||p.q.phase!=='active')){D.toast('Сейчас не ваш ход. Для реакции согласуйте действие с мастером.','i');return true;}
    slot=targetSlot(c,slot);var rows=targetRows(p,man!=='suppress'),v178=Number(p.room.masterBuild)>=178,max=v178?D.netAttackSlots(w,man):man==='auto'||man==='suppress'?Math.max(1,Math.min(12,w&&w.rof||1)):man==='rapid'?3:1,draft=targetDraft(c,p,slot,uid,true),ap=D.netWeaponAP(c,w,man);
    draft.selected=draft.selected.filter(function(id){return rows.some(function(e){return e.id===id;});}).slice(0,max);
    targetCompose={peace253:!!p.peace,hero:c.id,code:p.room.code,epoch:p.b.data.battleEpoch,round:p.q?p.q.number:1,serial:p.e.turnSerial||0,rows:rows,max:max,perform:perform,slot:slot,uid:uid,preview:!!preview,draft:draft,v178:v178,w:w,raw203:Number(p.room.masterBuild)>=203,man:man,kind:w.c==='ranged'?'ranged':'melee',rof:w.rof||1,v179:Number(p.room.masterBuild)>=179,manualHits:!!(p.b.data.automation&&p.b.data.automation.hits===false),sceneEnabled:Number(p.room.masterBuild)>=214&&!!D.sceneAttackMods,sceneRev:D.sceneFor?D.sceneFor(c).revision:0,localRev:p.local?p.q.rev:null,impact:D.impactOf?D.impactOf(w).extra:'unknown',physicalImpact:D.impactOf?D.impactOf(w).physical:'unknown'};
    var sk=D.weaponSkill(w),attack=D.rollParamLabel(c,sk),damage=D.rollFormula(c,w.dmg||w.d||'—');if(D.attackPersonalMods){var personal=D.attackPersonalMods(c,slot,sk,w.c==='melee'||w.c==='shield');attack+=' · все поправки уже в сложности';}
    D.modal(D.mh('Цели · '+(w&&w.n||'Удар'),'<div id="net-weapon-draft"><p class="sub">'+(D.impactLabel?esc(D.impactLabel(w))+' · за столом · ':'')+(ap.value?' · ББ '+ap.value:'')+(ap.mixed?' · Смешанный боезапас: уточните ББ попаданий вручную.':'')+'</p>'+(D.sheetAttackDice250?D.sheetAttackDice250(c,slot,w):'<p class="sub">'+esc(attack)+' · '+esc(damage)+'</p>')+(targetCompose.sceneEnabled&&(targetCompose.impact!=='unknown'||targetCompose.physicalImpact!=='unknown')?'<label class="tg"><input id="weapon-impact-confirm" type="checkbox" checked> Тип подтверждён для этой атаки</label>':'')+'<p class="sub">'+(preview?'Выберите цели заранее. Счётчик использует размер первой выбранной цели.':v178?'Выберите цели для отдельных атак. Бросок попадания необязателен: без него пустой урон означает промах. Вводите исходный результат физических кубиков без автоматических поправок. Урон: включите кубик подъёма за столом, приложение прибавит указанные бонусы. Для ручного итога отметьте флажок.':'Выберите до '+max+' целей. Введите итог урона за столом, включая бонусы; пустое поле — промах. Боезапас и действие спишутся при применении.')+'</p>'+(v178?weaponShotFields(c,targetCompose,ap.value):weaponTargetFields(c,targetCompose,ap.value))+'</div>','<button class="btn bo" data-a="nettargetclose">Закрыть</button>'+(p.peace&&!preview?'<button class="btn bo" data-a="netweaponfree253">Свободное применение</button>':'')+'<button class="btn bg" data-a="nettargetapply">'+(preview?'Выбрать':p.peace?'Применить к цели':'Применить')+'</button>'));if(v178)saveWeaponDraft();return true;
  };
  function peaceWeaponReady253(t,c,p){if(!t||!t.peace253||!p?.peace||!p.b.fresh||!c||c.id!==t.hero||p.room.code!==t.code||p.b.data.battleEpoch!==t.epoch||!D.peaceGate253(c))return false;
    var g=t.uid?targetGear(c,t.slot):null,arm=t.slot==='hand2'?c.cmb.arm2:c.cmb.arm1;return t.w.formId272?D.formOf(c)?.id===t.w.formId272:(!t.uid||g?.uid===t.uid&&JSON.stringify(D.itemOf(c,g))===JSON.stringify(t.w))&&(arm?.man||c.cmb.mn)===t.man;
  }
  A.netweaponfree253=function(){var t=targetCompose,c=D.cur(),p=c&&weaponContext253(c);if(!peaceWeaponReady253(t,c,p)){D.toast('Оружие или состояние кампании изменились; расхода нет','i');return;}
    D.modal(D.mh('Свободное применение · '+t.w.n,'<p class="sub">Без цели, боевого действия и инициативы. Укажите физический результат за столом; расход боезапаса по выбранному режиму.</p>'+D.fld('Число атак / очередей',D.sel('free-weapon-count253',Array.from({length:t.max},(_,i)=>[i+1,String(i+1)]),1))+D.fld('Результат проверки / итог за столом',D.inp('free-weapon-result253','','text'))+'<p class="sub" id="free-weapon-cost253"></p>','<button class="btn bo" data-a="mclose">Отмена</button><button class="btn bg" data-a="netweaponfreeapply253">Применить свободно</button>'));freeWeaponHint253();
  };
  function freeWeaponHint253(){var box=document.getElementById('free-weapon-cost253'),t=targetCompose;if(!box||!t)return;var count=Number(D.val('free-weapon-count253'));box.textContent=t.kind==='ranged'?'Боезапас: '+(D.netAttackShotCost(t.w,t.man,count)||1):'Без расхода боезапаса';}
  if(typeof document!=='undefined')document.addEventListener('change',freeWeaponHint253);
  A.netweaponfreeapply253=function(){var t=targetCompose,c=D.cur(),p=c&&weaponContext253(c);if(!peaceWeaponReady253(t,c,p)){D.toast('Оружие или состояние кампании изменились; расхода нет','i');return;}
    var count=Number(D.val('free-weapon-count253')),note=D.val('free-weapon-result253').trim().slice(0,160);if(!Number.isInteger(count)||count<1||count>t.max||!note){D.toast('Укажите число и физический результат; расхода нет','i');return;}
    var before=D.cp(D.S),save=D.save,ok=false;try{D.save=()=>true;ok=!!t.perform(count);if(ok){var live=D.get(t.hero);live.combat.log.unshift({t:Date.now(),txt:'Свободное применение '+t.w.n+' · '+note});live.res.log=live.combat.log=live.combat.log.slice(0,6);live.ut=Date.now();}}catch(e){ok=false;}finally{D.save=save;}
    if(!ok||D.save()===false){D.S=before;D.render(true);D.toast('Применение не сохранено; расход отменён','err');return;}
    if(D.netCommandBarrier)D.netCommandBarrier();if(D.campaignHeroChanged)D.campaignHeroChanged();targetCompose=null;D.mc();D.render(true);D.toast('Свободное применение · '+note+' · без цели','i');
  };
  A.nettargetclose=function(){saveWeaponDraft();D.mc();D.render(true);};
  function hostWeaponApply(p,t,c,shots){
    var r=p.local.room,e=p.local.e,q=r.battleRound;
    if(!t.perform||(p.peace?!peaceWeaponReady253(t,c,p):q!==p.q||q.rev!==t.localRev||!D.netRoundActive(e))){
      D.toast('Ход изменился, откройте атаку заново','i');return false;
    }
    var rows=damageRows(r),op=D.uid();
    if(rows.filter(function(x){return x.status==='pending';}).length+shots.length>100)return false;
    var hits=shots.map(function(s,i){
      var target=powerTarget249(r,'master',s.id,p.peace);if(!target)return null;var roll=s.roll==null||s.roll===''?null:Number(s.roll),damage=s.damage==null||s.damage===''?null:Number(s.damage),ap=Number(s.ap||0),v={id:s.id,targetSize:battleSize(target)};
      var info=target.netRef&&D.netBattleInfo(target),base=t.kind==='melee'?(target.netRef?info?.stats?.parry:battleParry(target)):4;
      const defense=D.attackProtection266(r,e,target,t.man==='suppress');if(!defense.allowed)return null;
      var hit=automation(r).hits&&t.man!=='suppress'&&Number.isFinite(base)?D.netAttackDetail(roll,base,attackDelta(c,t,v,false,false,s)+defense.penalty):{outcome:'manual',raises:0};
      var raw=damage===null||hit.outcome==='miss'?0:Math.max(0,damage+(s.damageFinal?0:damageBonus(c,t)));
      var row={id:D.uid(),requestId:op+':'+i,did:'master',heroId:c.id,sender:c.name,target:target.id,name:target.name,mode:damageMode(r),epoch:p.peace?peaceEpoch249(r):r.battleEpoch,peace249:p.peace||undefined,status:'pending',at:Date.now(),attackId:op,damage:raw,ap:ap,attackOutcome:hit.outcome,attackRoll:roll,attackRaises:hit.raises,noDamage:damage===null||hit.outcome==='miss',fieldContact272:s.condition?.fieldContact272===true};
      if(row.fieldContact272&&(!D.damageFieldFor272(r,target)||t.kind!=='melee'))return null;if(row.fieldContact272&&hit.outcome==='manual'&&row.mode==='auto')row.mode='approval';
      if(!automation(r).damage){row.mode='manual';row.manualRecord=true;}
      var confirm=document.getElementById('weapon-impact-confirm');
      if(!confirm||confirm.checked){if(t.impact!=='unknown')row.impact=t.impact;if(t.physicalImpact!=='unknown')row.physicalImpact=t.physicalImpact;}
      if(row.impact==='electricity'&&target.netRef&&Number(battleOwner(r,target)?.build)<214){row.mode='manual';row.manualRecord=true;}
      return damageNumbers(raw,ap)?{target:target,row:row}:null;
    });
    if(hits.some(function(x){return !x;}))return false;
    return commitHostAttack(r,hits,t.perform);
  }
  function commitHostAttack(r,hits,perform){
    if(damageRows(r).filter(function(x){return x.status==='pending';}).length+hits.length>100)return false;
    var before=D.cp(D.S),save=D.save,ok=false;
    var heal=hits.length===1&&hits[0].row.powerKind==='heal'&&D.isHealingPower(hits[0].row.powerId)?hits[0]:null;
    if(heal){var why=healReason257(r,heal.target,heal.row.powerId);if(why){D.toast(D.healReasonText251(why)+'; ОС не списаны','i');return false;}}
    try{
      // Commit the action and all target receipts together on the master.
      D.save=function(){return true;};
      if(!perform(hits.length))return false;
      hits.forEach(function(h){
        if(h.row.mode==='approval'&&!h.row.fieldContact272&&!h.target.netRef&&!h.row.manualRecord&&automation(r).damage&&(!h.row.powerKind||h.row.powerKind==='attack'))h.row.mode='auto';if(h.row.noDamage){h.row.status='applied';h.row.finished=Date.now();}
        else if(h.row.mode==='auto'&&(!fieldOnAttack272(r,h.row,h.target)||!damageDeliver(r,h.row,h.target)))throw Error('Target no longer accepts damage');
        appendDamage(r,damageRows(r),h.row);
      });
      if(heal){var old=before.chars.find(c=>c.id===heal.row.heroId),live=D.get(heal.row.heroId);if(old&&live){
        var debit={before:old.res.pp,after:live.res.pp};if(heal.row.status==='pending'&&heal.row.delivery)heal.row.refundHeal257=debit;
        else if(heal.row.status==='rejected'&&D.healReasonText251(heal.row.healReason251))heal.row.healRefund257=D.refundHealPP257(live,debit);
      }}
      ok=true;
    }catch(err){
      D.toast('Атака не сохранена','err');
    }finally{
      D.save=save;
      if(!ok&&JSON.stringify(D.S)!==JSON.stringify(before)){D.S=before;D.render(true);}
    }
    if(!ok)return false;
    if(D.save()===false){D.S=before;D.render(true);D.toast('Атака не сохранена','err');return false;}
    if(D.netCommandBarrier)D.netCommandBarrier();
    if(hits.length)D.toast(hits.map(function(h){return h.row.name+': '+attackResolution253(h.row);}).join(' · '),'i');
    return true;
  }
  var masterAttack224=null;
  function masterAttacker224(e){
    if(!e||D.netIsGuest()||e.netRef)return null;
    var r=netRoomGet(battleRoomOf(e));
    return r&&!shockBlocks260(r,e)&&D.netRoundActive(e)&&summonTurnReady(r.battleRound,e)&&!battleOwner(r,e)&&statblockAttackAvailable(r,e)?r:null;
  }
  function ownedSheetAlly235(c,r,n){return !!(c&&r&&n&&(n.summon?.localHero===c.id||npcLocalSheet(allyLocalOwner235(r,n,npcLive(r,n.id)||n.fighter)||{})===c));}
  D.netMasterAttackButton224=function(e,index,controller){
    var r=masterAttacker224(e),n=r&&e.npcRef&&npcFind(r,e.npcRef.npcId);
    return r&&!n?.heroId&&(e.atk||[])[index]&&statblockWeaponReady266(r,e,e.atk[index],index)&&(!controller||ownedSheetAlly235(D.get(controller),r,n))?'<button class="btn bo xs" data-a="netmasterattack224" data-id="'+esc(e.id)+'" data-n="'+index+'"'+(controller?' data-controller="'+esc(controller)+'"':'')+'>Выбрать цель</button>':'';
  };
  // Visibility is ownership + an actual attack route; readiness is determined
  // separately by the same live turn and action gates used to open the form.
  function masterQuickScope256(e){
    if(!e||e.netRef||D.netIsGuest())return null;
    var room=netRoomGet(battleRoomOf(e)),n=room&&e.npcRef&&npcFind(room,e.npcRef.npcId),c=n&&npcLocalSheet(n);
    if(!room||battleOwner(room,e))return null;
    if(n?.heroId){if(!c||!c.locked||c.hostCampaign&&c.hostCampaign.roomId!==room.id)return null;}
    else if(!(e.atk||[]).length)return null;
    return {role:c?'sheet':'master',id:e.id,hero:c?.id||'',name:e.name,room:room.id,e:e,r:room,c:c};
  }
  function masterChoices250(id,scope){
    scope=scope||masterQuickScope256(D.find(D.S.gm.combat,id));if(!scope)return null;
    var e=scope.e,room=scope.r,c=scope.c,q=room.battleRound;
    if(!q||q.phase!=='active'||!D.netRoundActive(e)||!roundAlive(e)||shockBlocks260(room,e)||!summonTurnReady(q,e))return null;
    var hasTargets=roundRows(room).some(x=>x!==e&&damageTarget(room,x.id)===x),options=[],panel=null;
    if(!c&&!hasTargets)return null;
    if(c){
      var owner=hostSheetBattle(c);if(!owner||owner.e!==e||!c.locked||!D.quickSheetActions264)return null;
      panel=D.quickSheetActions264(c,hasTargets);if(!panel)return null;options=panel.options;
    }else if(masterAttacker224(e))options=(e.atk||[]).map((a,i)=>statblockWeaponReady266(room,e,a,i)?{key:String(i),label:a.n,html:masterAttackDice250(e,a),index:i}:null).filter(Boolean);
    if(!panel&&!options.length)return null;
    return {role:scope.role,id:e.id,hero:scope.hero,name:e.name,room:room.id,epoch:room.battleEpoch,round:q.number,rev:q.rev,options:options,panel:panel};
  }
  function guestQuickScope256(code,id){
    var r=guestBattleRow(code),b=r&&netOnlApi()?.battleView(code),c=r&&D.campaignHero(r),e=b&&(b.data.order||[]).find(z=>z.id===id);
    if(!c||!e?.owned||code!==activeGuestRoom()?.code)return null;
    if(e.kind==='pc'&&c.locked)return {role:'guestSheet',id:id,hero:c.id,name:e.name,room:code,b:b,e:e,c:c};
    var x=(b.data.allies||[]).find(z=>z.fighterId===id);
    if(!x||!x.live||x.heroId!==c.id||!x.token||!(x.attacks||[]).length)return null;
    return {role:'guest',id:id,ally:x.id,token:x.token,name:x.name,room:code,b:b,x:x};
  }
  function guestChoices250(code,id,scope){
    scope=scope||guestQuickScope256(code,id);if(!scope)return null;
    var b=scope.b,x=scope.x;
    if(scope.role==='guestSheet'){
      var e=scope.e,c=scope.c,q=b.data.round;
      var personal=personalBattle(c);
      if(!b.fresh||!b.data.published||!b.data.canDamage||!q||q.phase!=='active'||!e.active||e.dead||e.completed||e.state?.sh||e.state?.incap||
        personal?.e?.id!==id||!netOnlApi()?.battleAttackReady(code))return null;
      var panel=D.quickSheetActions264?.(c,!!targetRows(personal).length);
      return panel?{role:'guestSheet',id:id,hero:c.id,name:scope.name,room:code,epoch:b.data.battleEpoch,round:q.number,rev:q.rev,options:panel.options,panel:panel}:null;
    }
    var options=(x.attacks||[]).map((a,i)=>{var p=allyAttackContext(code,x.id,i);return p&&p.targets.length?{key:String(i),label:a.n,html:guestAttackDice250(x,p.e,a),index:i}:null;}).filter(Boolean);
    return options.length?{role:'guest',id:id,ally:x.id,token:x.token,name:x.name,room:code,epoch:b.data.battleEpoch,round:b.data.round.number,rev:b.data.round.rev,options:options}:null;
  }
  function quickButton250(scope,ready){var title=scope&&['sheet','guestSheet'].includes(scope.role)?'Действия':'Атака';return scope?'<button type="button" class="btn bo sm quick-attack250" data-a="quickAttack250" data-id="'+esc(scope.id)+'" data-role="'+scope.role+'" data-code="'+esc(scope.room)+'" title="'+(ready?'Выбрать доступное действие':'Сейчас действия недоступны')+'" aria-label="'+title+' · '+esc(scope.name)+'"'+(ready?'':' disabled')+'>'+ic('sword')+' '+title+'</button>':'';}
  D.quickMasterAttackButton250=function(e){var scope=masterQuickScope256(e);return quickButton250(scope,scope&&masterChoices250(e.id,scope));};
  D.quickGuestAttackButton250=function(e,r,b){var scope=e.owned&&guestQuickScope256(r.code,e.id);return quickButton250(scope,scope&&b.fresh&&guestChoices250(r.code,e.id,scope));};
  var quickCompose250=null;
  D.quickDice264=function(skill,damage,mods,wild){return '<div class="quick-dice264"><span><b>'+esc(skill)+'</b>'+(wild?' <span class="attack-wild250">d6 ДК</span>':'')+'</span><span>Урон <b>'+esc(damage)+'</b></span><small>'+esc(mods)+'</small></div>';};
  function quickRow264(o){
    return '<button type="button" class="btn bo '+(o.action==='reload'?'quick-reload265':'quick-choice250 quick-choice264')+'" data-a="quickAttackSelect250" data-id="'+esc(o.key)+'"'+(o.reason?' disabled title="'+esc(o.reason)+'"':'')+'><b>'+esc(o.label)+'</b>'+o.html+(o.reason?'<small class="quick-reason264">'+esc(o.reason)+'</small>':'')+'</button>';
  }
  function quickPanel264(ctx){
    var p=ctx.panel;if(p.form272)return '<div class="quick-panel264"><p class="sub">'+esc(p.hands[0].name)+' · раны формы отдельно · осталось '+p.left+' действий</p><div class="quick-grid264">'+p.options.map(quickRow264).join('')+'</div></div>';var rows=p.options.filter(o=>!o.variant||o.variant===ctx.hand264),list=group=>rows.filter(o=>o.group===group).map(quickRow264).join('')||'<span class="sub">Нет доступных позиций</span>';
    var hand=p.hands.map(h=>'<div class="quick-hand264"><small>'+esc(p.two?'Обе руки':h.slot==='hand1'?'Основная рука':'Вторая рука')+'</small><b>'+esc(h.name)+'</b>'+(h.desc?'<small>'+esc(h.desc)+'</small>':'')+(h.injured?'<small class="quick-reason264">Увечье руки</small>':'')+(h.reload?quickRow264(h.reload.option):'')+'</div>');
    var handPick=p.free.length===2?'<div class="quick-pick264"><span class="sub">Свободная рука</span>'+p.free.map(s=>'<button class="btn bo xs'+(ctx.hand264===s?' active':'')+'" aria-pressed="'+(ctx.hand264===s)+'" data-a="quickHand264" data-id="'+s+'">'+(s==='hand1'?'Основная':'Вторая')+'</button>').join('')+'</div>':'';
    return '<div class="quick-panel264"><div class="quick-plan264"><b>Действий</b><div class="qty"><button class="sb" data-a="quickPlan264" data-id="-1"'+(p.locked||p.atks<=1?' disabled':'')+' aria-label="Уменьшить число действий">'+ic('minus')+'</button><b>'+p.atks+'</b><button class="sb" data-a="quickPlan264" data-id="1"'+(p.locked||p.atks>=5?' disabled':'')+' aria-label="Увеличить число действий">'+ic('plus')+'</button></div><span class="b r">Штраф '+D.sgn(p.pen)+'</span><small>Выполнено '+p.spent+' / '+p.capacity+' · осталось '+p.left+(p.locked?' · план зафиксирован':'')+'</small></div>'+
      '<div class="quick-hands264'+(p.two?' two':'')+'">'+(p.two?hand[0]:hand.join(''))+'</div>'+handPick+'<div class="quick-grid264">'+list('hands')+'</div>'+
      D.foldBlock('quick264-gear:'+ctx.hero,'Быстрый доступ','<p class="sub quick-ammo265">Боезапас: '+esc(p.ammo.join(' · ')||'нет')+'</p><div class="quick-grid264">'+list('gear')+'</div>',false,String(rows.filter(o=>o.group==='gear').length),'quick-fold264')+
      D.foldBlock('quick264-powers:'+ctx.hero,'Силы','<p class="sub"><b>'+esc(p.noPP?'Без ОС':p.pp+'/'+p.ppMax+' ОС')+'</b> · '+(!p.free.length?'Обе руки заняты или недоступны. Освободите руку.':p.free.length===1?'Доступна '+(p.free[0]==='hand1'?'основная':'вторая')+' рука':'Выберите свободную руку выше.')+'</p><div class="quick-grid264">'+list('powers')+'</div>',false,(p.noPP?'Без ОС':p.pp+'/'+p.ppMax+' ОС')+' · '+rows.filter(o=>o.group==='powers').length,'quick-fold264')+
      '<button class="btn bo sm" data-a="quickGear264">Управление экипировкой</button></div>';
  }
  function quickContext264(old){
    if(!old||D.ui.v!=='gm')return null;
    var c=['guest','guestSheet'].includes(old.role)?guestChoices250(old.room,old.id):masterChoices250(old.id);
    return c&&c.role===old.role&&c.hero===old.hero&&c.token===old.token&&c.epoch===old.epoch&&c.round===old.round&&c.rev===old.rev?c:null;
  }
  function openQuick264(ctx,hand){
    if(ctx.panel)ctx.hand264=ctx.panel.free.includes(hand)?hand:ctx.panel.free[0]||'';
    quickCompose250=ctx;
    D.modal(D.mh((ctx.panel?'Действия':'Атака')+' · '+ctx.name,ctx.panel?quickPanel264(ctx):'<div class="quick-attacks250">'+ctx.options.map(quickRow264).join('')+'</div>','<button class="btn bo" data-a="mclose">Отмена</button>'));
  }
  A.quickHand264=function(slot){var old=quickCompose250,ctx=quickContext264(old);if(!ctx?.panel?.free.includes(slot))return;openQuick264(ctx,slot);};
  A.quickPlan264=function(delta){
    var old=quickCompose250,ctx=quickContext264(old),p=ctx?.panel,n=Number(delta);
    if(!p||p.locked||![-1,1].includes(n)||p.atks+n<1||p.atks+n>5)return;
    runQuickHero259(ctx,()=>A.atks('',{dataset:{n:String(n)}}));
    var fresh=ctx.role==='guestSheet'?guestChoices250(ctx.room,ctx.id):masterChoices250(ctx.id);
    if(fresh&&fresh.hero===ctx.hero&&fresh.epoch===ctx.epoch&&fresh.round===ctx.round)openQuick264(fresh,old.hand264);
    else{quickCompose250=null;D.mc();}
  };
  A.quickGear264=function(){var ctx=quickContext264(quickCompose250);if(!ctx?.panel)return;quickCompose250=null;D.mc();D.ui.tab='cmb';A.open(ctx.hero);};
  A.quickAttack250=function(id,el){
    if(D.ui.v!=='gm')return;
    var ctx=['guest','guestSheet'].includes(el.dataset.role)?guestChoices250(el.dataset.code,id):masterChoices250(id);
    if(!ctx){D.toast('Нет доступных атак или ход изменился','i');return;}
    openQuick264(ctx);
  };
  A.quickAttackSelect250=function(key){
    if(D.ui.v!=='gm')return;
    var old=quickCompose250,ctx=old&&(['guest','guestSheet'].includes(old.role)?guestChoices250(old.room,old.id):masterChoices250(old.id)),option=ctx&&ctx.options.find(o=>o.key===key);
    if(!ctx||ctx.role!==old.role||ctx.hero!==old.hero||ctx.token!==old.token||ctx.epoch!==old.epoch||ctx.round!==old.round||ctx.rev!==old.rev||!option||option.reason||option.variant&&option.variant!==old.hand264||!old.options.some(o=>o.key===key&&o.label===option.label&&o.html===option.html&&!o.reason)){D.toast('Ход или доступная атака изменились; откройте заново','i');return;}
    quickCompose250=null;
    if(ctx.role==='guest'){A.netallyattack(ctx.ally,{dataset:{code:ctx.room,n:String(option.index)}});return;}
    if(ctx.role==='master'){A.netmasterattack224(ctx.id,{dataset:{n:String(option.index)}});return;}
    // The existing sheet actions need D.cur(), not a navigated sheet. Bind
    // only the synchronous modal action to its owner; never change ui.id,
    // ui.v or the return-to-sheet history. A replaced/closed dialog ends scope.
    D.mc();
    ctx.selected259=key;
    runQuickHero259(ctx,()=>A[option.action](option.uid||'',{dataset:{n:option.slot}}));
    if(['takehand','reload'].includes(option.action)){var fresh=ctx.role==='guestSheet'?guestChoices250(ctx.room,ctx.id):masterChoices250(ctx.id);if(fresh&&fresh.hero===ctx.hero&&fresh.epoch===ctx.epoch&&fresh.round===ctx.round)openQuick264(fresh,old.hand264);}
  };
  var quickDialog259=null;
  function runQuickHero259(ctx,fn){
    var c=D.get(ctx.hero);if(!c)return;
    var cur=D.cur,view=D.ui.v;
    D.cur=()=>D.get(ctx.hero);
    try{return D.withHeroRules(c,fn);}
    finally{
      D.cur=cur;
      var box=document.querySelector('#md:not([hidden]) .mbox');
      quickDialog259=box&&box.querySelector('#net-weapon-draft, [data-a="castapply"], [data-a="netpowerapply"], #gr-throw, [data-a="consapply"], [data-a="healkitapply"], [data-a="summonadd"], [data-a="transformadd"]')&&D.ui.v===view?{ctx:ctx,box:box,view:view}:null;
    }
  }
  D.quickModalRun259=function(event,fn){
    var binding=quickDialog259;
    if(!binding||binding.box!==document.querySelector('#md:not([hidden]) .mbox')||
      !event.target.closest?.('#md'))return fn();
    if(D.ui.v!==binding.view){quickDialog259=null;D.mc();D.toast('Откройте атаку заново из порядка хода','i');return;}
    var action=event.target.closest?.('[data-a]')?.dataset.a;
    if(action==='mclose'){quickDialog259=null;return fn();}
    var old=binding.ctx;
    if(event.type==='input'||event.type==='change')return D.get(old.hero)?runQuickHero259(old,fn):undefined;
    var ctx=old.role==='guestSheet'?guestChoices250(old.room,old.id):masterChoices250(old.id);
    // Revalidate ownership and live turn for each submission. Existing
    // weapon/power composers additionally verify their own item, cast and draft.
    if(!ctx||ctx.role!==old.role||ctx.hero!==old.hero||ctx.epoch!==old.epoch||ctx.round!==old.round||ctx.rev!==old.rev||!ctx.options.some(o=>o.key===old.selected259&&!o.reason)){
      quickDialog259=null;D.mc();D.toast('Ход или доступная атака изменились; откройте заново','i');return;
    }
    return runQuickHero259(old,fn);
  };
  A.netmasterattack224=function(id,el){
    var e=D.find(D.S.gm.combat,id),r=masterAttacker224(e),index=Number(el.dataset.n);
    var a=e&&(e.atk||[])[index];
    var n=r&&e.npcRef&&npcFind(r,e.npcRef.npcId);
    var controller=el.dataset.controller||'';
    if(!r||!a||!statblockWeaponReady266(r,e,a,index)||n?.heroId||controller&&(D.cur()?.id!==controller||!ownedSheetAlly235(D.cur(),r,n)))return;
    var ranged=allyAttackKind(a)==='ranged',rows=roundRows(r).filter(function(x){return x!==e&&damageTarget(r,x.id)===x&&D.attackProtection266(r,e,x,false).allowed;});
    if(!rows.length){D.toast('В кампании нет доступных целей','i');return;}
    masterAttack224={id:id,index:index,room:r.id,epoch:r.battleEpoch,rev:r.battleRound.rev,controller:controller};

    var fields='<div class="target-numbers252">'+targetNumber252('master-attack-roll224','Попадание',null,-10000,10000)+
      targetNumber252('master-attack-dmg224','Урон',null,0,10000)+targetNumber252('master-attack-ap224','ББ',a.ap||0,0,1000)+
      '</div><div class="fg attack-conditions261">'+statblockConditions235('master-attack-','224',ranged,D.lightAreasHost272(r))+'</div>'+
      '<p class="sub">Пустой бросок означает ручное попадание, пустой урон означает промах. Урон включает кубик подъёма, когда применим.</p>'+
      (!ranged&&rows.some(x=>D.damageFieldFor272(r,x))?'<label class="tg"><input type="checkbox" id="master-field272"> Фактический контакт с полем</label>':'')+'<label class="tg"><input type="checkbox" id="master-attack-final235" checked> Урон уже итоговый</label>';
    var body=masterAttackDice250(e,a)+singleAttackTarget252('master-attack-target224',rows,fields,false);
    D.modal(D.mh(e.name+' · '+a.n,body,'<button class="btn bo" data-a="mclose">Отмена</button><button class="btn bg" data-a="netmasterattackapply224">Применить</button>'));
  };
  A.netmasterattackapply224=function(){
    var t=masterAttack224,e=t&&D.find(D.S.gm.combat,t.id),r=masterAttacker224(e),a=e&&t&&(e.atk||[])[t.index];
    if(!r||!a||!statblockWeaponReady266(r,e,a,t.index)||e.npcRef&&npcFind(r,e.npcRef.npcId)?.heroId||r.id!==t.room||r.battleEpoch!==t.epoch||r.battleRound.rev!==t.rev||t.controller&&(D.cur()?.id!==t.controller||!ownedSheetAlly235(D.cur(),r,e.npcRef&&npcFind(r,e.npcRef.npcId)))){
      D.toast('Ход изменился, откройте атаку заново','i');return;
    }
    var target=damageTarget(r,D.val('master-attack-target224'));
    var rVal=D.val('master-attack-roll224'),dVal=D.val('master-attack-dmg224');
    var roll=rVal===''?null:Number(rVal),damage=dVal===''?null:Number(dVal),ap=Number(D.val('master-attack-ap224'));
    var ranged=allyAttackKind(a)==='ranged',condition=statblockConditionsRead235('master-attack-','224',ranged,r.party?.scene,D.lightAreasHost272(r),(e.tr||[]).includes('nightVision')),final=D.chk('master-attack-final235');
    if(damage!==null&&!final&&e.card?.j)damage+=2;
    if(!target||target===e||roll!==null&&(!Number.isInteger(roll)||Math.abs(roll)>10000)||!damageNumbers(damage??0,ap)||!condition||roll===null&&damage===null){
      D.toast('Проверьте цель, результат и поправки','err');return;
    }
    var info=target.netRef&&D.netBattleInfo(target),base=ranged?4:target.netRef?info?.stats?.parry:battleParry(target);
    const defense=D.attackProtection266(r,e,target,false);if(!defense.allowed){D.toast('Цель сейчас недоступна','i');return;}
    var penalty=defense.penalty+statblockAttackPenalty235(e,ranged,a.sk)-(e.card&&e.card.j?2:0)-(battleRelativeSize269(e,target)||0)+condition.penalty;
    var hit=automation(r).hits&&Number.isFinite(base)?D.netAttackDetail(roll,base,penalty):{outcome:'manual',raises:0};
    var op=D.uid(),row={id:D.uid(),requestId:op,did:'master',heroId:e.id,sender:e.name,target:target.id,name:target.name,mode:damageMode(r),epoch:r.battleEpoch,status:'pending',at:Date.now(),attackId:op,damage:damage??0,ap:ap,attackOutcome:hit.outcome,attackRoll:roll,attackRaises:hit.raises,noDamage:damage===null||hit.outcome==='miss'};
    if(D.chk('master-field272')){if(ranged||!D.damageFieldFor272(r,target))return;row.fieldContact272=true;if(hit.outcome==='manual'&&row.mode==='auto')row.mode='approval';}if(!automation(r).damage){row.mode='manual';row.manualRecord=true;}
    if(commitHostAttack(r,[{target:target,row:row}],function(){return recordStatblockAttack(r,e,a,t.index);})){masterAttack224=null;D.mc();D.render(true);}
  };
  A.nettargetapply=function(){var t=targetCompose,c=D.cur(),p=c&&weaponContext253(c),api=netOnlApi();if(!t||!p||!p.e||!p.b||!p.b.fresh||!!p.peace!==t.peace253||p.peace&&!peaceWeaponReady253(t,c,p)||!p.peace&&!t.preview&&(!p.e.active||!p.q||p.q.phase!=='active')||c.id!==t.hero||p.room.code!==t.code||p.b.data.battleEpoch!==t.epoch||(p.q?p.q.number:1)!==t.round||(p.e.turnSerial||0)!==t.serial){D.toast('Порядок хода изменился, откройте цели заново','i');return;}
    if(!p.local&&!t.preview&&(!attackVersionOK(p.room,p.b,api)||t.raw203!==(Number(p.room.masterBuild)>=203))){D.toast('Откройте цели заново после обновления версии мастера','i');return;}
    saveWeaponDraft();var ids=t.draft.selected,targets=[];
    if(t.sceneEnabled&&!t.preview&&D.sceneFor(c).revision!==t.sceneRev){D.toast('Сцена изменилась, откройте цели заново; расхода нет','i');return;}if(t.w.formId272&&D.formOf(c)?.id!==t.w.formId272){D.toast('Облик изменился; расхода нет','i');return;}if(t.sceneEnabled&&!t.preview&&D.impactOf&&!t.w.formId272){var gear=targetGear(c,t.slot),current=gear?D.itemOf(c,gear):t.w;if(D.impactOf(current).extra!==t.impact||D.impactOf(current).physical!==t.physicalImpact){D.toast('Тип воздействия изменился; откройте атаку заново','i');return;}}
    if(t.v178){var shots=(t.draft.shots||[]).filter(function(x){return x.id;});if(t.preview){targetCompose=null;D.mc();D.render(true);return;}if(!shots.length||shots.length>t.max){D.toast('Выберите цели','err');return;}const enchanted=D.smiteAmmoRemaining271?.(c,t.uid)||0;if(t.kind==='ranged'&&enchanted>0&&enchanted<D.netAttackShotCost(t.w,t.man,shots.length)&&shots.some(x=>x.damage!==''&&x.damage!=null&&!x.damageFinal)){D.toast('Смешанный боезапас: укажите итоговый урон отдельно для зачарованных и обычных снарядов; расхода нет','i');return;}
      for(var j=0;j<shots.length;j++){var x=shots[j],e=targetRows(p,t.man!=='suppress').find(function(y){return y.id===x.id;}),roll=t.man==='suppress'||x.roll==null||x.roll===''?null:Number(x.roll),damage=x.damage==null||x.damage===''?null:Number(x.damage),ap=Number(x.ap||0);if(!e||roll!==null&&(!Number.isInteger(roll)||Math.abs(roll)>10000)||!damageNumbers(damage===null?0:damage,ap)){D.toast('Проверьте цели и числа','err');return;}var ar=t.slot==='hand2'?c.cmb.arm2:c.cmb.arm1;var bonus=damageBonus(c,t),final=!!x.damageFinal,adjusted=damage===null?null:Math.max(0,damage+(final?0:bonus));if(adjusted!==null&&!damageNumbers(adjusted,ap)){D.toast('Проверьте итог урона','err');return;}var shot={id:e.id,roll:roll,damage:t.raw203?damage:adjusted,ap:ap,delta:attackDelta(c,t,e,t.v179,t.raw203,x),manualSize:t.sceneEnabled&&x.condition?D.sceneAttackMods(c,ar,t.w,e,x.condition).manualSize:Number((ar.mods||{}).size)||0};if(t.sceneEnabled){if(!D.sceneConditionValid(x.condition)){D.toast('Проверьте условия атаки','err');return;}var conditionModel=D.sceneAttackMods(c,ar,t.w,e,x.condition);if(conditionModel.areaInvalid272){D.toast('Области изменились или пересекаются; уточните у ведущего','i');return;}if(conditionModel.outOfRange){D.toast('За пределами дальности; укажите ручное исключение. Расхода нет.','i');return;}shot.condition=x.condition;}if(t.raw203){shot.damageFinal=final;shot.damageDelta=final?0:bonus-(c.res.card&&c.res.card.j?2:0);}targets.push(shot);}
      var revised=Number(p.room.masterBuild)>=204,payload={type:'attackBatch',target:targets[0].id,heroId:c.id,epoch:t.epoch,round:t.round,rev:p.q.rev,kind:t.kind,man:t.man,rof:t.rof,sizePolicy:t.v179?'host':'legacy',calc:revised?'raw204':t.raw203?'raw203':undefined,targets:targets};if(t.sceneEnabled){payload.sceneRev=t.sceneRev;var confirmImpact=!document.getElementById('weapon-impact-confirm')||document.getElementById('weapon-impact-confirm').checked;if(confirmImpact&&t.impact!=='unknown')payload.impact=t.impact;if(confirmImpact&&t.physicalImpact!=='unknown')payload.physicalImpact=t.physicalImpact;if((payload.impact||payload.physicalImpact)&&t.uid&&(!p.room.rights||p.room.rights.gear!==false))payload.weaponUid=t.uid;}
      if(t.w.fieldTouch272)payload.fieldTouch272=true;if(t.w.formId272)payload.formAttack272={id:t.w.formId272,index:t.w.formIndex272};
      if(!p.peace&&!p.local&&t.kind==='ranged'&&t.uid&&Number(p.room.masterBuild)>=266&&p.room.rights?.gear)payload.fireWeapon266=t.uid;
      if(p.local){if(!hostWeaponApply(p,t,c,shots))return;}
      else if(revised){if(!api.battleSubmitAttack(payload,function(){return t.perform(targets.length);}))return;}
      else {if(api.battleCanCommand&&!api.battleCanCommand()){D.toast('Ожидаем подтверждение мастера','i');return;}if(!t.perform(targets.length))return;}
      t.draft.shots=shots.map(function(x){return {id:x.id,condition:x.condition};});t.draft.values=Object.create(null);targetCompose=null;D.mc();if(!revised)api.battleCommand(payload);return;
    }if(ids.length>t.max||!t.preview&&!ids.length){D.toast('Выберите допустимое количество целей','err');return;}
    for(var i=0;i<ids.length;i++){var e=targetRows(p,t.man!=='suppress').find(function(x){return x.id===ids[i];});if(!e){D.toast('Цель недоступна','err');return;}if(t.preview)continue;var v=t.draft.values[e.id]||{},d=String(v.damage==null?'':v.damage),ap=Number(v.ap||0);if(d.trim()!==''&&!damageNumbers(Number(d),ap)){D.toast('Проверьте цели и числа','err');return;}if(d.trim()!=='')targets.push({id:e.id,damage:Number(d),ap:ap});}
    if(t.preview){targetCompose=null;D.mc();D.render(true);return;}
    if(api.battleCanCommand&&!api.battleCanCommand()){D.toast('Ожидаем подтверждение мастера','i');return;}if(!t.perform())return;t.draft.values=Object.create(null);targetCompose=null;D.mc();if(targets.length)api.battleCommand({type:'damageBatch',target:targets[0].id,heroId:c.id,epoch:t.epoch,round:t.round,rev:p.q.rev,targets:targets});
  };
  function powerCheckSignature(c){
    var source=D.powerSource(c),sk=source&&source.sk;
    return JSON.stringify([sk||'',sk&&D.powerCheckBonus?D.powerCheckBonus(c,sk):null]);
  }
  var powerCompose=null;
  var blastModes={standard:2,damage:4,large:4,both:6};
  // Deluxe target modes; cost is per activation except for expressly paid targets.
  // The actual tabletop template is still chosen physically by the group.
  var paidPowerTargets236=new Set(['slow','envProtection','invisibility','darksight','wallWalker','burrow','fly','confusion','boostLower','smite']);
  var areaPowerTargets236=new Set(['blast','burst','wave','stun','blind','entangle','havoc','slumber','fear','light','barrier']);
  var powerVariants236={
    blind:[['single','Одна цель · 2 ОС',2,1],['medium','Средний шаблон · 4 ОС',4,12],['large','Большой шаблон · 6 ОС',6,12]],
    entangle:[['single','Одна цель · 2 ОС',2,1],['medium','Средний шаблон · 4 ОС',4,12]],
    havoc:[['medium','Средний шаблон · 2 ОС',2,12],['large','Большой шаблон · 4 ОС',4,12]],
    fly:[['normal','Обычный Шаг · 3 ОС/цель',3,5],['double','Двойной Шаг · 6 ОС/цель',6,5]]
  };
  // Cost options shared by the initial physical-cast dialog and target composer.
  // Complex effects stay explicitly manual instead of fabricating injuries/terrain.
  var extraModes239={
    greaterHealing:[['wounds','Раны / яд / болезнь · 10 ОС',10],['injury','Постоянное увечье · 20 ОС',20,true,-4]],
    disguise:[['size0','Размер без дополнительной стоимости · 3 ОС',3],['size1','Одна ступень разницы · 4 ОС',4],['size2','Две ступени разницы · 5 ОС',5]],
    fly:[['normal','Обычный Шаг · 3 ОС/цель',3],['double','Двойной Шаг · 6 ОС/цель',6]],
    light:[['light','Свет · 30 мин (1 ОС / 10 мин) · 2 ОС',2],['dark','Тьма · 3 раунда (1 ОС / раунд) · 2 ОС',2]],
    detectArcana:[['detect','Обнаружить · 3 раунда (1 ОС / раунд) · 2 ОС',2],['conceal','Скрыть · 1 час (1 ОС / час) · 2 ОС',2,true]],
    growthShrink:[['grow','Увеличение',2],['shrink','Уменьшение',2]],
    barrier:[['segments','Связанные секции стены',1,true]],
    teleport:[['distance','Перемещение',3,true,0,true]]
  };
  function extraUnits239(id){return ['growthShrink','barrier','teleport'].includes(id);}
  function specialPowerPlan239(pw,variant){
    if(!pw||!Object.hasOwn(extraModes239,pw.id)||typeof variant!=='string'||!variant.startsWith('special239:'))return null;
    var parts=variant.split(':'),mode=extraModes239[pw.id].find(function(x){return x[0]===parts[1];}),units=Number(parts[2]);
    if(parts.length!==3||!mode||!Number.isInteger(units)||units<1||units>(extraUnits239(pw.id)?100:1)||String(units)!==parts[2])return null;
    return {variant:variant,cost:mode[2]*units,label:mode[1]+(extraUnits239(pw.id)?' ×'+units+' · '+mode[2]*units+' ОС':''),manual:!!mode[3],penalty:mode[4]||0,movement:!!mode[5]};
  }
  D.powerSpecialFields239=function(pw){if(!pw||!Object.hasOwn(extraModes239,pw.id))return '';
    var modes=extraModes239[pw.id],extra=extraUnits239(pw.id)?D.fld(pw.id==='teleport'?'Число интервалов (10 клеток / 15 при подъёме)':pw.id==='barrier'?'Количество секций':'Ступени изменения размера',D.inp('cp-special-units239',1,'number')):'';
    var guidance=pw.id==='greaterHealing'?'<label class="tg"><input type="checkbox" id="cp-special-injury239"> Для увечья: мастер подтвердил единственную попытку, 1d6 часов; штраф −4 (если бросок не итоговый, учтётся автоматически). Результат вручную.</label>':pw.id==='growthShrink'?'<p class="sub">2 ОС за ступень · 3 раунда (2 ОС/раунд). Уменьшение минимум −2. Ведущий разрешает согласие или встречный Характер. Геометрия и снаряжение — за столом.</p><p class="sub" id="growth-cost269">Цена: 2 ОС</p>':pw.id==='teleport'?'<p class="sub">3 ОС за интервал. Это перемещение, дистанция, дополнительные проверки и усталость пассажиров учитываются за столом.</p>':pw.id==='barrier'?'<p class="sub">1 ОС за секцию. Геометрия и удержание — за столом.</p>':pw.id==='light'?'<p class="sub">Большой шаблон определяется за столом. Предмет в руках противника: встречная Ловкость.</p><label class="tg"><input type="checkbox" id="cp-light-held272"> Предмет в руках оппонента</label>'+D.fld('Итог Ловкости держателя (если требуется)',D.inp('cp-light-resist272','','number')):'';
    return D.fld('Вариант силы',D.sel('cp-special-mode239',modes.map(function(x){return [x[0],x[1]];}),modes[0][0]))+extra+guidance;
  };
  function showGrowthCost269(){var out=document.getElementById('growth-cost269');if(!out)return;var plan=D.growthChoice269('special239:'+D.val('cp-special-mode239')+':'+Number(D.val('cp-special-units239')));out.textContent=plan?'Цена: '+plan.cost+' ОС':'Укажите ступени';}
  if(typeof document!=='undefined'){document.addEventListener('input',showGrowthCost269);document.addEventListener('change',showGrowthCost269);}
  D.powerSpecialRead239=function(pw){if(!pw||!Object.hasOwn(extraModes239,pw.id))return null;
    var n=extraUnits239(pw.id)?Number(D.val('cp-special-units239')):1,plan=specialPowerPlan239(pw,'special239:'+D.val('cp-special-mode239')+':'+n);
    if(!plan||pw.id==='greaterHealing'&&plan.manual&&!D.chk('cp-special-injury239'))return false;
    return plan;
  };
  function powerContext249(c){
    var p=sheetBattle(c);if(p?.q)return p;
    if(!c||!c.locked)return null;
    if(D.netIsGuest()){
      var g=personalBattle(c);if(!g?.b||g.b.data.round!==null||!Array.isArray(g.b.data.peacePower249)||c.netCombatSync||c.combat?.active)return null;
      var id='peace-p:'+netOnlApi().selfDid()+':'+c.id,rows=g.b.data.peacePower249;
      return Object.assign({},g,{peace:true,q:{number:0,rev:0,phase:'peace'},e:Object.assign({},rows.find(e=>e.id===id)||{id:id},{active:true}),b:{fresh:g.b.fresh,data:Object.assign({},g.b.data,{order:rows,canDamage:true,battleEpoch:g.b.data.battleEpoch||g.b.data.endedEpoch||null})}});
    }
    var rooms=D.localCampaignRooms(c),r=rooms.length===1?rooms[0]:null,n=r&&npcList(r).find(n=>npcLocalSheet(n)===c);
    if(!r||!n||r.battleRound||n.fighter.dead||c.combat?.active)return null;
    var rows=peaceRows249(r,'master'),id='peace-n:'+n.id;
    return {peace:true,local:{room:r,e:n.fighter},room:{code:r.id,masterBuild:253},e:Object.assign({},rows.find(e=>e.id===id)||{id:id},{active:true}),q:{number:0,rev:0,phase:'peace'},b:{fresh:true,data:{order:rows,battleEpoch:peaceEpoch249(r),canDamage:true,automation:automation(r)}}};
  }
  D.netCampaignPowerSheet249=function(c){return !!(c&&(c.campaign?.key||D.localCampaignRooms(c).length));};
  D.netPowerTicket249=function(c){var p=powerContext249(c);return p?.b?.fresh&&p.e&&p.q?JSON.stringify([c.id,p.room.code,p.b.data.battleEpoch,p.q.number,p.q.rev,p.q.phase,p.e.id]):'';};
  function modernPower236(p){return !!(p&&(p.local||Number(p.room.masterBuild)>=236));}
  function powerPlan236(pw,variant,count,boltCount){
    if(!pw||!Number.isInteger(count)||count<0)return null;
    var pp=pw.ppN||1,max=paidPowerTargets236.has(pw.id)?5:areaPowerTargets236.has(pw.id)?12:1,area=areaPowerTargets236.has(pw.id);
    if(pw.id==='bolt'){
      if(!['normal','boost'].includes(variant)||!Number.isInteger(boltCount)||boltCount<1||boltCount>3||count!==boltCount||variant==='boost'&&boltCount!==1)return null;
      return {cost:variant==='boost'?2:boltCount,max:3,area:false};
    }
    var special=specialPowerPlan239(pw,variant);
    if(special)pp=special.cost;
    else if(pw.id==='blast'){if(!Object.hasOwn(blastModes,variant))return null;pp=blastModes[variant];}
    else if(powerVariants236[pw.id]){var option=powerVariants236[pw.id].find(function(x){return x[0]===variant;});if(!option)return null;pp=option[2];max=option[3];area=area&&max>1;}
    else if(variant!=='default')return null;
    if(count>max||count===0&&!area)return null;
    return {cost:pp*(paidPowerTargets236.has(pw.id)?count:1),max:max,area:area,special:special};
  }
  D.quickPowerCost259=function(pw){
    var variant=pw.id==='bolt'?'normal':pw.id==='blast'?'standard':powerVariants236[pw.id]?.[0]?.[0]||
      (extraModes239[pw.id]?'special239:'+extraModes239[pw.id][0][0]+':1':'default');
    return powerPlan236(pw,variant,1,1)?.cost;
  };
  D.peaceFreePowerLimit253=function(pw){return pw.id==='bolt'?3:paidPowerTargets236.has(pw.id)?5:1;};
  D.peaceFreePowerPlan253=function(pw,variant,count,special){if(!Number.isInteger(count)||count<1||count>D.peaceFreePowerLimit253(pw))return null;if(pw.id==='bolt')return powerPlan236(pw,variant,count,count);return powerPlan236(pw,special?.variant||variant||'default',count,1);};
  D.peaceFreePowerVariants253=function(pw){if(Object.hasOwn(extraModes239,pw.id))return [];return pw.id==='blast'?[['standard','Средний · 2 ОС'],['damage','Средний · 4 ОС'],['large','Большой · 4 ОС'],['both','Большой · 6 ОС']]:powerVariants236[pw.id]||[];};
  function powerVariant236(t){var pw=t.pw;if(t.special239)return t.special239.variant;return pw.id==='blast'?D.val('net-blast-mode'):pw.id==='bolt'?(t.detailedBolt?D.val('net-bolt-mode252'):D.chk('net-bolt-boost')?'boost':'normal'):powerVariants236[pw.id]?D.val('net-power-variant236'):'default';}
  function maintenanceSelfAllowed270(p,pw,choice){
    return !!(!D.setOn('noPP')&&p&&(p.local||Number(p.room.masterBuild)>=270)&&D.netTimedPower?.(pw?.id)&&pw.id!=='smite'&&!String(choice||'').startsWith('lower:'));
  }
  D.maintenanceSelfNetwork270=function(c,pw,choice){return maintenanceSelfAllowed270(powerContext249(c),pw,choice);};
  function powerTargetRows236(p,pw,modern,choice){
    var own=maintenanceSelfAllowed270(p,pw,choice)||p.peace?peaceSelf253(pw,choice):modern&&(areaPowerTargets236.has(pw.id)||paidPowerTargets236.has(pw.id)&&!['slow','confusion'].includes(pw.id));
    var rows=targetRows(p,pw.id==='bolt');if(own&&p.e&&!p.e.dead&&(p.e.targetable||maintenanceSelfAllowed270(p,pw,choice))&&!rows.some(x=>x.id===p.e.id))rows=rows.concat([p.e]);return rows;
  }
  function powerRecipientRows(p,pw,kind,modern,choice){
    return powerTargetRows236(p,pw,modern,choice).filter(e=>kind!=='heal'||(pw.id==='succor'?e.powerSuccor:e.powerHeal));
  }
  D.netPeacePowerSelf=function(c,pw,choice,special){
    var p=powerContext249(c);
    if(!p?.peace||!D.netPowerAvailable(c,pw)||!modernPower236(p)||special===false||special?.manual||
      !peaceSelf253(pw,choice)||pw.id==='smite'||areaPowerTargets236.has(pw.id))return false;
    var kind=peaceKind253(pw,choice);
    return (kind==='effect'||kind==='heal')&&powerRecipientRows(p,pw,kind,true,choice).some(e=>e.id===p.e.id);
  };
  D.netPowerRequiresTarget=function(c,pw){return modernPower236(powerContext249(c))&&!!pw&&(areaPowerTargets236.has(pw.id)||['slow','confusion','banish','drainPP','puppet','mindReading','dispel','barrier'].includes(pw.id));};
  function powerPlanHtml236(pw){
    return (powerCompose?.special239?'<p class="sub">'+esc(powerCompose.special239.label)+'</p>':powerVariants236[pw.id]?D.fld('Вариант',D.sel('net-power-variant236',powerVariants236[pw.id].map(function(x){return [x[0],x[1]];}),powerVariants236[pw.id][0][0])):'')+
      (areaPowerTargets236.has(pw.id)?'<label class="tg"><input type="checkbox" id="net-power-empty236"> В окончательной области нет целей (явно потратить силу)</label>':'')+
      '<p class="sub" id="net-power-plan236"></p>';
  }
  function powerPlanHints236(){
    var t=powerCompose,box=document.getElementById('net-power-plan236');if(!t?.plan236||!box)return;
    var count=Array.from(document.querySelectorAll('#md [data-net-target]:checked')).length,variant=powerVariant236(t),bolt=t.detailedBolt?selectedBolts252().length:Number(D.val('net-bolt-count'));
    if(t.detailedBolt){
      var actual=powerPlan236(t.pw,variant,bolt,bolt),extra=D.aspectCastExtra?.(t.pw).pp||0;
      box.textContent='Стрел: '+bolt+'/'+(variant==='boost'?1:3)+' · ОС: '+(actual?actual.cost+extra:0)+(actual?(t.peace253?' · вне боя':' · 1 действие'):'');return;
    }
    var n=t.pw.id==='bolt'?bolt:count,plan=powerPlan236(t.pw,variant,n,bolt),preview=powerPlan236(t.pw,variant,n||1,bolt||1),empty=document.getElementById('net-power-empty236');
    if(empty){empty.disabled=!preview?.area;if(empty.disabled)empty.checked=false;}
    var extra=D.aspectCastExtra?D.aspectCastExtra(t.pw).pp:0;
    box.textContent=plan&&((count>0&&!empty?.checked)||(count===0&&empty?.checked&&plan.area))?'Целей: '+count+' · ОС: '+(plan.cost+extra)+(t.peace253?' · вне боя':' · 1 действие'):'Выберите допустимые цели'+(preview?.area?' или явно пустую область':'')+'.';
  }

  function powerOptions(pw,opposed){
    if(pw.id==='blast')return D.fld('Область и урон',D.sel('net-blast-mode',[
      ['standard','Средний · 2d6 · 2 ОС'],['damage','Средний · 3d6 · 4 ОС'],
      ['large','Большой · 2d6 · 4 ОС'],['both','Большой · 3d6 · 6 ОС']
    ],'standard'))+'<p class="sub">Отметьте цели в окончательной области по физическому шаблону и проверке за столом.</p>';
    if(pw.id==='burst'&&powerCompose?.peace253)return '<p class="sub">Встречную Ловкость и результаты определяет стол; мирная заявка ручная.</p>';
    if(pw.id==='burst')return opposed?
      '<p class="sub">Отметьте бойцов в конусе. Каждый получает отдельную встречную проверку Ловкости против результата силы.</p>':
      '<p class="sub">Встречную Ловкость для этой версии решает стол. Отметьте только получателей урона.</p>';
    return '';
  }
  function detailedPowerTargets(p){
    return !!(p&&(p.local||Number(p.room.masterBuild)>=228));
  }
  D.netDetailedPowerTargets=function(c){return detailedPowerTargets(powerContext249(c));};
  D.netBlastScatter237=function(c){var p=powerContext249(c);return !!(p&&(p.local||Number(p.room.masterBuild)>=237));};
  // An unsuccessful or self-targeted cast can bypass the target composer.
  // Recheck the authoritative turn before any resource mutation, including a stale guest snapshot.
  D.netCastTurnAllowed=function(c,pw){
    if(D.maintenanceNetworkCheck270(c))return false;
    var context=powerContext249(c);if(context?.peace&&context.b.fresh)return D.peaceGate253(c);
    if(!D.netCombatManaged(c))return !D.netCampaignPowerSheet249(c);
    var p=sheetBattle(c),fresh=p&&p.b&&p.b.fresh&&p.e&&p.q;
    if(fresh&&!p.e.dead&&!p.local?.e.dead){
      if(p.q.phase==='active'&&p.e.active)return true;
      // Preserve approved preparation of summons/forms between rounds.
      if(D.pwRouteable(pw)&&(p.q.phase==='cards'||p.q.phase==='finished'))return true;
    }
    D.toast('Ожидаем ваш ход и свежий снимок боя; ОС и действие не списаны','i');return false;
  };
  D.netPowerAvailable=function(c,pw){var p=powerContext249(c);return !!(p&&Number(p.room.masterBuild)>=174&&pw&&(!p.peace||peacePowerAllowed249(pw,''))&&!D.pwRouteable(pw)&&(pw.id!=='smite'||p.local||Number(p.room.masterBuild)>=239)&&pw.id!=='teleport'&&(pw.rg!=='на себя'||pw.id==='invisibility'&&modernPower236(p)));};
  D.netPowerTarget=function(c,pw,roll,perform,choice,special,selfOnly270,peaceSelf){
    if(!D.netPowerAvailable(c,pw))return false;
    var p=powerContext249(c);if(!p.e||!p.b||!p.b.fresh||!p.b.data.canDamage||!p.e.active||!p.q||p.peace&&!peacePowerAllowed249(pw,choice)){D.toast('Ожидаем ваш ход и свежий снимок боя','i');return true;}
    if(p.peace&&!peacePowerAllowed249(pw,choice)){D.toast('Встречная сила требует боя кампании; расхода нет','i');return true;}
    if(pw.id==='growthShrink'&&!p.local&&Number(p.room.masterBuild)<269){D.toast('Ведущему требуется b269; расхода нет','i');return true;}
    if(special&&!p.local&&Number(p.room.masterBuild)<239){if(special.cost!==(pw.ppN||1)||special.manual||special.movement){D.toast('Ведущему требуется b239 для этого варианта; расхода нет','i');return true;}special=null;}
    var modern=modernPower236(p),kind=special?.manual?'manual':p.peace?peaceKind253(pw,choice):powerKind(pw);if(kind==='effect'&&(Number(p.room.masterBuild)<183||pw.id==='smite'&&Number(p.room.masterBuild)<271&&!p.local||pw.id==='darksight'&&Number(p.room.masterBuild)<214||pw.id==='farsight'&&Number(p.room.masterBuild)<242&&!p.local))kind='manual';var rows=powerRecipientRows(p,pw,kind,modern,choice).filter(e=>!selfOnly270&&!peaceSelf||e.id===p.e.id),max=pw.id==='bolt'?3:kind==='attack'||modern&&areaPowerTargets236.has(pw.id)?12:pw.id==='boostLower'||modern&&paidPowerTargets236.has(pw.id)?5:1;
    var opposed=!p.peace&&pw.id==='burst'&&!!(p.local||p.b.data.reactionRules);
    var plan={self270:!!selfOnly270,peace253:!!p.peace,special239:special||null,plan236:modern,scatter237:pw.id==='blast'&&roll<4&&D.netBlastScatter237(c),opposed:opposed,detailedBolt:pw.id==='bolt'&&detailedPowerTargets(p),sceneEnabled:Number(p.room.masterBuild)>=214&&kind==='attack'&&!!D.sceneConditionFields,sceneRev:D.sceneFor?D.sceneFor(c).revision:0,hero:c.id,code:p.room.code,epoch:p.b.data.battleEpoch,round:p.q.number,rev:p.q.rev,phase:p.q.phase,rows:rows,max:max,pw:pw,kind:kind,roll:roll,checkSig:powerCheckSignature(c),perform:perform,choice:choice||''};

    // A confirmed self target needs no second form when all inputs are already present.
    if((selfOnly270||peaceSelf)&&modern&&rows.length===1&&(kind==='heal'||kind==='effect')&&
      (special||!Object.hasOwn(powerVariants236,pw.id))){
      plan.ownId=p.e.id;
      if(applyPowerTargets(plan))D.ui.castTicket249=null;
      return true;
    }
    if(peaceSelf){D.toast('Цель недоступна; ОС не списаны','i');return true;}
    powerCompose=plan;
    powerCompose.ap252=D.aspectCastExtra?.(pw).ap||0;
    powerCompose.wild252=p.local?p.local.e.wild!==false:true;
    var body=powerTargetFields252(powerCompose);
    var boltMode=powerCompose.detailedBolt?'<div class="target-numbers252">'+
      D.fld('Режим',D.sel('net-bolt-mode252',[['normal','Обычные · 1 ОС за стрелу'],['boost','Усиленная · 2 ОС']], 'normal'))+
      '</div><p class="sub" id="net-bolt-help252"></p>':'';
    var source=D.powerSource(c),powerHint=source&&source.sk?'Проверка: '+D.rollParamLabel(c,source.sk)+' · ':'';
    if(powerCompose.detailedBolt)powerHint+=D.powerCheckBonus?'Поправки к навыку '+D.sgn(D.powerCheckBonus(c,source.sk))+(D.blindVisionPenalty267(c,true)?' · если требуется зрение, учтите −6 в итогах стрел':'')+' · ':'';
    D.modal(D.mh('Цели · '+pw.n,'<p class="sub">'+(kind==='attack'&&D.powerImpact?esc('Воздействие: '+D.IMPACT_TYPES[D.powerImpact(pw)]+' · уточнить за столом')+'<br>':'')+esc(powerCompose.detailedBolt?powerHint.replace(/ · $/,''):powerHint+(kind==='attack'?'Урон: '+D.rollFormula(c,pw.d||'—'):'Результат: '+roll))+'</p>'+powerOptions(pw,opposed)+(p.b.data.automation?.effects===false&&kind!=='attack'?'<p class="sub">Автоматизация эффектов отключена правилами кампании; ведущий учитывает результат вручную.</p>':'')+(['deflection','invisibility'].includes(pw.id)?'<p class="sub">Для Щита поправка применяется к проверке атаки по цели, в том числе в области. Обнаружение Невидимости отмечает ведущий отдельно для каждого бойца.</p>':'')+(kind==='effect'?'<p class="sub">Полный лист получает временный эффект; неподдерживаемый статблок — ручную заявку.</p>':'')+boltMode+(modern?powerPlanHtml236(pw):'')+(powerCompose.scatter237?'<p class="sub">Провал Взрыва: определите отклонение и окончательную область по правилам артиллерии за столом.</p><label class="tg"><input type="checkbox" id="net-scatter237"> Ведущий подтвердил окончательный эпицентр</label>':'')+(powerCompose.detailedBolt?'':'<p class="sub">До '+max+' целей. '+(kind==='attack'?(modern&&areaPowerTargets236.has(pw.id)?'Укажите урон каждой цели в окончательной области (даже ноль). Если целей нет, отметьте пустую область. ':'Исходный урон вводится после бросков за столом; пусто — промах. ')+'Джокер автоматически, если не отмечен итог.':kind==='heal'?'Исцеление проверяет применимость на листе цели и применяется автоматически, если автоматизация эффектов включена.':kind==='effect'?'Временный эффект передаётся поддержанному герою. Встречное ослабление и поддержание чужой силы решаются за столом.':pw.id==='entangle'?'Каждая цель отвечает проверкой Ловкости против результата заклинателя. Если автоматизация эффектов включена, исход определяет ступень Пут.':pw.id==='blind'?'Каждая цель отвечает проверкой Ловкости и отмечает единицу на кубике характеристики. Если автоматизация эффектов включена, исход определяет ступень Ослепления.':'Эффект, встречные проверки и длительность учитывает мастер вручную; автоматического урона/состояния нет.')+'</p>')+'<div id="power-targets252">'+body+'</div>'+(kind==='attack'?'<label class="tg"><input type="checkbox" id="net-power-final"> Урон уже итоговый</label>':'')+(pw.id==='bolt'&&!powerCompose.detailedBolt?'<div class="fld"><label>Число стрел (1–3, включая промахи)</label><input id="net-bolt-count" type="number" min="1" max="3" value="1"></div><label class="tg"><input id="net-bolt-boost" type="checkbox"> Одна усиленная стрела (2 ОС)</label>':'')+(kind==='manual'?'<div class="fld"><label>Уточнение результата за столом</label><input id="net-power-note" maxlength="160"></div>':''),'<button class="btn bo" data-a="mclose">Отмена</button><button class="btn bg" data-a="netpowerapply">Применить</button>'));
    if(selfOnly270){const box=document.querySelector('#power-targets252 [data-net-target]');if(box)box.checked=true;}
    refreshPowerTargets252();powerSceneHints();powerPlanHints236();return true;
  };

  function selectedBolts252(){
    return Array.from(document.querySelectorAll('#power-targets252 [data-bolt-target252]:checked'));
  }
  function revealTargetDetails252(details,visible){
    if(!details)return;
    if(visible&&details.hidden)details.open=true;
    details.hidden=!visible;
  }
  function refreshPowerTargets252(event){
    var form=document.getElementById('power-targets252'),t=powerCompose;
    if(!form||!t)return;
    if(t.detailedBolt){
      var boost=D.val('net-bolt-mode252')==='boost',limit=boost?1:3;
      selectedBolts252().slice(limit).forEach(function(box){box.checked=false;});
      var bolts=selectedBolts252(),picked=new Set(bolts.map(box=>box.dataset.boltTarget252+'-'+box.dataset.boltShot252));
      form.querySelectorAll('[data-bolt-target252]').forEach(function(box){
        box.disabled=!box.checked&&bolts.length>=limit;
      });
      form.querySelectorAll('[data-bolt-fields252]').forEach(function(row){
        row.hidden=!picked.has(row.dataset.boltFields252);
      });
      form.querySelectorAll('.target-card252').forEach(function(card){
        revealTargetDetails252(card.querySelector('[data-target-details252]'),!!card.querySelector('[data-bolt-target252]:checked'));
      });
      document.getElementById('net-bolt-help252').textContent='Урон '+(boost?'3d6':'2d6')+
        ' за попадание: сложите кубы урона. Введите итог проверки каждой выбранной стрелы с поправками.'+
        (t.wild252?' Не забудьте бросить d6 ДК и учесть его при выборе итогового результата за столом.':'');
      return;
    }
    var checked=Array.from(form.querySelectorAll('[data-net-target]:checked'));
    var max=t.plan236?powerPlan236(t.pw,powerVariant236(t),1,1)?.max||t.max:t.max;
    if(max===1&&event?.target.matches('[data-net-target]:checked')){
      checked.filter(box=>box!==event.target).forEach(function(box){box.checked=false;});
    }
    form.querySelectorAll('.target-card252').forEach(function(card){
      revealTargetDetails252(card.querySelector('[data-target-details252]'),!!card.querySelector('[data-net-target]:checked'));
    });
  }
  document.addEventListener('change',refreshPowerTargets252);
  function powerSceneHints(){var t=powerCompose,c=D.cur();if(!t||!t.sceneEnabled||!c||!D.sceneReadCondition)return;document.querySelectorAll('[data-power-scene-hint]').forEach(function(el){var i=Number(el.dataset.powerSceneHint),z=D.sceneReadCondition('power-scene-'+i),e=t.rows[i],m=z&&D.sceneAttackMods(c,{mods:{}},{c:'ranged',rg:t.pw.rg},e,z);el.textContent=m?D.sceneConditionHint(m)+' · '+(e&&e.targetSizeHidden?'размер определяет мастер':'размер '+D.sgn(m.size))+' · учесть по фактической силе, итоговый общий бросок уже введён.':'';});}
  document.addEventListener('change',e=>{if(document.querySelector('[data-power-scene-hint]'))D.quickModalRun259(e,powerSceneHints);});document.addEventListener('input',e=>{if(document.querySelector('[data-power-scene-hint]'))D.quickModalRun259(e,powerSceneHints);});document.addEventListener('change',powerPlanHints236);document.addEventListener('input',powerPlanHints236);

  function readDetailedBolt(t,p,shots){
    var targets=[],rows=targetRows(p,true);
    for(var box of shots){
      var index=Number(box.dataset.boltTarget252),shot=Number(box.dataset.boltShot252),target=t.rows[index];
      if(!target||!rows.some(row=>row.id===target.id))return null;
      var id=index+'-'+shot,raw=D.val('net-bolt-roll-'+id),input=D.val('net-hit'+(shot===1?'':shot)+'-'+index);
      var roll=Number(raw),ap=Number(D.val('net-ap-'+index)||0);
      if(raw===''||!Number.isInteger(roll)||Math.abs(roll)>10000)return null;
      var miss=roll<4,damage=miss?0:Number(input);
      if(!damageNumbers(damage,ap)||!miss&&input==='')return null;
      targets.push({id:target.id,attackRoll:roll,damage:damage,ap:ap,noDamage:miss});
    }
    return targets;
  }
  A.netpowerapply=function(){applyPowerTargets(powerCompose);};
  function applyPowerTargets(t){var c=D.cur(),p=c&&t&&powerContext249(c),api=netOnlApi();if(!t||!p||!p.e||!p.b||!p.b.fresh||!p.e.active||p.peace&&!D.peaceGate253(c)||c.id!==t.hero||p.room.code!==t.code||p.b.data.battleEpoch!==t.epoch||!p.q||p.q.number!==t.round||p.q.rev!==t.rev||p.q.phase!==t.phase||t.ownId&&p.e.id!==t.ownId){D.toast('Порядок хода изменился, откройте силу заново','i');return;}
    var shots=t.detailedBolt?selectedBolts252():[];
    var ix=t.ownId?[t.rows.findIndex(e=>e.id===t.ownId)]:t.detailedBolt?Array.from(new Set(shots.map(box=>Number(box.dataset.boltTarget252)))):
      Array.from(document.querySelectorAll('#power-targets252 [data-net-target]:checked')).map(x=>Number(x.dataset.netTarget));
    var targets=[],cost=t.pw.ppN||1;
    var empty=!t.ownId&&t.plan236&&D.chk('net-power-empty236'),variant=t.plan236?powerVariant236(t):'',plan=null;
    if(t.scatter237&&!D.chk('net-scatter237')){D.toast('Уточните окончательный эпицентр у ведущего; ОС не списаны','i');return;}
    if(!t.plan236&&(!ix.length||ix.length>t.max)||t.plan236&&empty&&ix.length){D.toast('Выберите допустимое количество целей','err');return;}
    if(t.pw.id==='bolt'){var count=t.detailedBolt?shots.length:Number(D.val('net-bolt-count')),boost=t.detailedBolt?variant==='boost':D.chk('net-bolt-boost');if(!Number.isInteger(count)||count<ix.length||count>3||boost&&count!==1){D.toast('Проверьте число стрел','err');return;}cost=boost?2:count;}
    if(t.pw.id==='blast'){var mode=D.val('net-blast-mode');if(!Object.hasOwn(blastModes,mode))return;cost=blastModes[mode];}
    if(t.plan236){plan=powerPlan236(t.pw,variant,t.pw.id==='bolt'?count:ix.length,count);if(!plan||(!ix.length&&!(empty&&plan.area))||(empty&&!plan.area)){D.toast('Проверьте вариант и число целей; расхода нет','i');return;}cost=plan.cost;}
    if(t.detailedBolt){
      targets=readDetailedBolt(t,p,shots);
      if(!targets){D.toast('Введите отдельную итоговую проверку каждой стрелы. Для попадания нужен урон.','i');return;}
    }
    for(var i=0;!t.detailedBolt&&i<ix.length;i++){var j=ix[i],e=t.rows[j],d=t.kind==='attack'?D.val('net-hit-'+j):'0',ap=t.kind==='attack'?Number(D.val('net-ap-'+j)):0;if(!e||!powerRecipientRows(p,t.pw,t.kind,t.plan236,t.choice).some(x=>x.id===e.id)||t.plan236&&areaPowerTargets236.has(t.pw.id)&&t.kind==='attack'&&d.trim()===''||d.trim()!==''&&!damageNumbers(Number(d),ap)){D.toast('Проверьте цели и числа','err');return;}if(d.trim()!=='')targets.push({id:e.id,damage:Number(d),ap:ap,note:t.plan236&&t.kind==='manual'?D.val('net-power-note236-'+j).trim().slice(0,100)||undefined:undefined});if(t.pw.id==='bolt'){for(var k=2;k<=3;k++){var extra=D.val('net-hit'+k+'-'+j);if(extra.trim()!==''){if(!damageNumbers(Number(extra),ap)){D.toast('Проверьте урон стрел','err');return;}targets.push({id:e.id,damage:Number(extra),ap:ap});}}}}
    if(t.kind==='heal'&&D.isHealingPower(t.pw.id)&&p.b.data.automation?.effects!==false){var latest=powerTargetRows236(p,t.pw,t.plan236,t.choice),why=targets.map(x=>targetHealReason257(latest.find(y=>y.id===x.id)||{},t.pw.id)).find(Boolean);if(why){D.toast(D.healReasonText251(why)+'; ОС не списаны','i');return;}}
    if(t.pw.id==='smite'&&t.kind==='manual'&&targets.some(function(x){return !x.note;})){D.toast('Укажите оружие каждой цели; ОС не списаны','i');return;}
    if(t.pw.id==='bolt'&&targets.length>count){D.toast('Попаданий больше, чем стрел','err');return;}
    var baseCost=cost,aspectExtra=D.aspectCastExtra?D.aspectCastExtra(t.pw):{pp:0,ap:0};cost+=aspectExtra.pp;if(aspectExtra.ap)targets.forEach(function(x){x.ap=Math.max(x.ap,aspectExtra.ap);});
    if(!p.local&&(t.kind==='attack'||t.plan236)&&!attackVersionOK(p.room,p.b,api))return;if(t.sceneEnabled&&D.sceneFor(c).revision!==t.sceneRev){D.toast('Сцена изменилась; расхода нет','i');return;}
    if(Number(p.room.masterBuild)>=204&&t.checkSig!==powerCheckSignature(c)){D.toast('Поправки проверки силы изменились. Откройте силу заново; расхода нет.','i');return;}
    var rawDamage=t.kind==='attack'&&Number(p.room.masterBuild)>=203,damageFinal=t.kind!=='attack'||!!(document.getElementById('net-power-final')||{}).checked,bonus=t.kind==='attack'&&!damageFinal&&c.res.card&&c.res.card.j?2:0;if(targets.some(function(x){return !damageNumbers(x.noDamage?0:x.damage+bonus,x.ap);}))return;if(!rawDamage)targets.forEach(function(x){if(!x.noDamage)x.damage+=bonus;});
    var note=t.pw.id==='growthShrink'?t.choice:t.kind==='effect'?t.choice:t.kind==='manual'?([t.choice,D.val('net-power-note').trim()].filter(Boolean).join(' · ').slice(0,160)):'';var revised=(!p.local&&t.plan236)||(targets.length&&rawDamage&&Number(p.room.masterBuild)>=204),payload={type:'powerBatch',self270:t.self270||undefined,target:targets.length?targets[0].id:'',heroId:c.id,epoch:t.epoch,round:t.round,rev:t.rev,powerId:t.pw.id,roll:t.detailedBolt?Math.max.apply(null,targets.map(function(x){return x.attackRoll;})):t.roll,
      boltCount:t.detailedBolt?count:undefined,plan236:t.plan236?{variant:variant,cost:baseCost}:undefined,emptyArea236:empty||undefined,scatter237:t.scatter237||undefined,note:note,rawDamage:rawDamage||undefined,damageFinal:rawDamage?damageFinal:undefined,calc:revised?'raw204':undefined,targets:targets};if(t.sceneEnabled){var live=D.heroPower&&D.heroPower(c,t.pw.id);if(!live||!t.pw.manualAspect&&(live.aspect!==t.pw.aspect||live.aspectEffect!==t.pw.aspectEffect)){D.toast('Аспект изменился; откройте силу заново','i');return;}payload.sceneRev=t.sceneRev;var impact=t.pw.manualAspect?'unknown':D.powerImpact(live);if(impact!=='unknown'){payload.impact=impact;payload.aspect=live.aspect;if(live.aspectEffect)payload.aspectEffect=live.aspectEffect;}for(var j=0;j<targets.length;j++){var ix0=t.rows.findIndex(function(e){return e.id===targets[j].id;});targets[j].condition=D.sceneReadCondition('power-scene-'+ix0);if(!targets[j].condition||targets[j].condition.areas272&&D.lightSelection272(D.lightAreasFor272(c),targets[j].condition.areas272,0).invalid){D.toast('Проверьте условия целей и пересечения областей','err');return;}}}
    var defense=!p.peace&&(p.local||Number(p.room.masterBuild)>=237)&&powerDefense237(t.pw.id,t.roll,t.choice);
    if(defense&&!empty){
      if(p.local){
        var host=p.local.room,by={did:'master',heroId:c.id,name:c.name};
        if(!commitHostAttack(host,[],function(){return t.perform(cost)&&queuePowerDefense237(host,by,D.uid(),targets,t.pw,t.roll,t.choice);}))return;
        powerCompose=null;D.mc();D.render(true);return;
      }
      payload.reaction='powerDefense237';
    }
    if(t.opposed&&!empty){
      if(!targets.length){D.toast('Введите урон для целей в конусе','i');return;}
      if(p.local){
        var host=p.local.room,by={did:'master',heroId:c.id,name:c.name};
        if(!commitHostAttack(host,[],function(){
          return t.perform(cost)&&queuePowerReactions(host,by,D.uid(),targets,t.roll,bonus,payload.impact);
        }))return;
        powerCompose=null;D.mc();D.render(true);return;
      }
      payload.reaction='opposedAgility';
    }
    if(p.local){
      var r=p.local.room,op=D.uid();
      if(targets.some(s=>!powerTarget249(r,'master',s.id,p.peace))){D.toast('Цель недоступна; расхода нет','i');return;}var hits=targets.map(function(s,i){
        var e=powerTarget249(r,'master',s.id,p.peace);
        var kind=t.scatter237&&e.netRef&&Number(battleOwner(r,e)?.build)<237?'manual':powerDeliveryKind(r,e,t.pw,t.kind,note);
        const adjusted=kind==='attack'&&protectedPowerRoll266(r,p.local.e,e,t.pw.id,s.attackRoll??t.roll,t.scatter237);
        if(adjusted?.blocked)return null;
        const miss=!!(s.noDamage||adjusted?.miss),raises=adjusted?.raises??(s.attackRoll>=8?Math.floor((s.attackRoll-4)/4):0);
        var row={id:D.uid(),requestId:op+':'+i,did:'master',heroId:c.id,sender:c.name,target:e.id,name:e.name,
          damage:miss?0:s.damage+bonus,ap:s.ap,mode:damageMode(r),epoch:p.peace?peaceEpoch249(r):r.battleEpoch||null,status:'pending',at:Date.now(),
          attackId:op,attackOutcome:miss?'miss':raises?'raise':s.attackRoll>=4||adjusted?.roll!==undefined?'hit':kind==='attack'?'manual':undefined,
          attackRaises:raises,attackRoll:s.attackRoll,noDamage:miss,
          peace249:p.peace||undefined,powerId:t.pw.id,powerKind:kind,roll:s.attackRoll??t.roll,scatter237:t.scatter237||undefined,impact:payload.impact,note:t.pw.id==='growthShrink'?t.choice:kind==='manual'?[t.special239?.label,note,s.note].filter(Boolean).join(' · ').slice(0,160):note};
        if(adjusted?.review)row.mode='approval';
        if(kind==='heal'&&automation(r).effects)row.mode='auto';
        if(kind==='manual'||kind==='attack'&&!automation(r).damage||
          row.impact==='electricity'&&e.netRef&&Number(battleOwner(r,e)?.build)<214){row.mode='manual';row.manualRecord=true;}
        if(t.special239?.variant)row.maintenanceVariant270=t.special239.variant;if(t.pw.id==='growthShrink'){row.mode='approval';row.growthCheck269=true;}
        return {target:e,row:row};
      });
      if(hits.some(x=>!x)||!commitHostAttack(r,hits,function(){return t.perform(cost);}))return;
      powerCompose=null;D.mc();D.render(true);return true;
    }
    if(revised){if(!api.battleSubmitAttack(payload,function(){return t.perform(cost);}))return;}
    else {if(targets.length&&api.battleCanCommand&&!api.battleCanCommand()){D.toast('Ожидаем подтверждение мастера','i');return;}if(!t.perform(cost))return;}
    powerCompose=null;D.mc();if(!revised&&targets.length)api.battleCommand(payload);
    return true;
  }
  D.netSpecialPowerTicket=function(c){
    return D.netPowerTicket249(c)||'';
  };
  function specialTicketReady235(c,ticket){if(!ticket||ticket===D.netSpecialPowerTicket(c))return true;D.toast('Ход или снимок изменились; откройте силу заново','i');return false;}
  D.netSpecialPowerBeforeCast=function(c,pw,ticket){
    if(!specialTicketReady235(c,ticket))return false;
    if(!D.netCombatManaged(c))return true;
    if(!D.netCastTurnAllowed(c,pw))return false;
    var p=powerContext249(c);if(!p?.q)return false;
    // Preparation between rounds is a preserved project rule. An actual cast
    // in the active round uses the same action budget as ordinary powers.
    if(p.q.phase!=='active')return true;
    if(!D.actGate(c))return false;
    D.addAction(c,'Сила: '+pw.n);return true;
  };
  D.netSummonBeforeCast=function(c,pw,corpseId,ticket){
    if(!specialTicketReady235(c,ticket))return false;
    if(hostSheetBattle(c)||powerContext249(c)?.local){
      if((c.summoned||[]).filter(function(s){return !s.isTransform;}).length>=5){D.toast('В сетевой версии — до пяти призванных существ','err');return false;}
      return D.netSpecialPowerBeforeCast(c,pw,ticket);
    }
    var p=D.netTargetRows(c),pb=personalBattle(c);if(!p&&pb&&Number(pb.room.masterBuild)>=217)p=pb;if(!p||Number(p.room.masterBuild)<175)return true;
    if(Number(p.room.masterBuild)>=217&&p.b&&p.b.fresh&&(!p.q||!p.e)&&pw.id!=='zombie'){if((c.summoned||[]).filter(function(s){return !s.isTransform;}).length>=5){D.toast('В сетевой версии — до пяти призванных существ','err');return false;}return true;}
    if(!p.b||!p.b.fresh||!p.e||!p.e.active){D.toast('Призыв доступен в свой ход при свежем снимке боя','i');return false;}
    if((c.summoned||[]).filter(function(s){return !s.isTransform;}).length>=5){D.toast('В сетевой версии — до пяти призванных существ','err');return false;}
    if(pw.id==='zombie'&&(!corpseId||!p.b.data.order.some(function(e){return e.id===corpseId&&e.raisable;}))){D.toast('Выберите доступное тело','err');return false;}
    return D.netSpecialPowerBeforeCast(c,pw,ticket);
  };
  var corpseCompose=null;
  D.netZombieTarget=function(c,ro){
    var p=D.netTargetRows(c);if(!p||Number(p.room.masterBuild)<175)return false;
    if(!p.b||!p.b.fresh||!p.e||!p.e.active||!p.q){D.toast('Ожидаем ваш ход и свежий снимок боя','i');return true;}
    var rows=p.b.data.order.filter(function(e){return e.raisable;});if(!rows.length){D.toast('Нет доступных тел в порядке хода','i');return true;}
    corpseCompose={hero:c.id,code:p.room.code,epoch:p.b.data.battleEpoch,round:p.q.number,rev:p.q.rev,rows:rows,roll:ro};
    D.modal(D.mh('Поднять нежить','<p class="sub">Выберите тело в бою. Стоимость — 3 ОС за тело; исходная карточка заменяется управляемой нежитью.</p><div class="fld"><label>Тело</label><select id="net-corpse">'+rows.map(function(e,i){return '<option value="'+i+'">'+esc(e.name)+'</option>';}).join('')+'</select></div><div class="fld"><label>Нежить</label><select id="net-undead"><option value="zombieM">Зомби</option><option value="skeleton">Скелет</option></select></div>','<button class="btn bo" data-a="mclose">Отмена</button><button class="btn bg" data-a="netzombieapply">Поднять</button>'));return true;
  };
  A.netzombieapply=function(){var t=corpseCompose,c=D.cur(),p=c&&D.netTargetRows(c),e=t&&t.rows[Number(D.val('net-corpse'))],mid=D.val('net-undead');if(!t||!p||!p.e||!p.b||!p.b.fresh||!p.e.active||c.id!==t.hero||p.room.code!==t.code||p.b.data.battleEpoch!==t.epoch||!p.q||p.q.number!==t.round||p.q.rev!==t.rev||!e||!p.b.data.order.some(function(x){return x.id===e.id&&x.raisable;})||['zombieM','skeleton'].indexOf(mid)<0){D.toast('Тело или порядок хода изменились','i');return;}corpseCompose=null;D.mc();A.summonDo('zombie',mid,t.roll,e.id);};
  D.netSummonStatus=function(c,s){var p=D.netTargetRows(c)||personalBattle(c);if(s.isTransform)return '';if(s.isDoppelganger)return 'Двойник пока ведётся вручную';if(!p||Number(p.room.masterBuild)<175)return D.summonStatus217(c,s);var x=p.b&&(p.b.data.allies||[]).find(function(x){return x.summonId===s.id;});var issue=p.b&&(p.b.data.summonIssues||[]).find(function(x){return x.id===s.id;});return x?(x.dead?'Выбыл из боя':x.live?((p.b.data.order||[]).some(function(e){return e.id===x.fighterId&&e.waitingNext;})?'В порядке хода · ждёт следующего раунда':'В порядке хода'):'Вне боя · призыв '+c.name):issue?({corpse:'Тело больше недоступно',invalid:'Существо не разрешено силой или рангом',capacity:'Лимит существ достигнут',owner:'Призыватель вне боя'}[issue.reason]||'Призыв отклонён'):'Ожидает подтверждения мастера';};
  D.netSummonWound=function(c,s,d){var p=D.netTargetRows(c)||personalBattle(c);if(!p||Number(p.room.masterBuild)<175||s.isTransform||s.isDoppelganger)return false;
    var x=p.b&&p.b.data.allies.find(function(x){return x.summonId===s.id;});if(!x||!p.b.fresh||x.dead){D.toast('Ожидаем подтверждение призыва от мастера','i');return true;}
    var value=Math.max(0,Math.min(x.wild?3:1,x.state.wo+d));if(value!==x.state.wo)A.netallychange(x.id,{dataset:{code:p.room.code,field:'wo',value:String(value)}});return true;
  };
  var damageCompose=null;
  A.netdamageopen=function(id,el){
    var r=guestBattleRow(el.dataset.code),api=netOnlApi(),b=r&&api.battleView(r.code),e=b&&(b.data.order||[]).find(function(x){return x.id===id;});
    if(!b||!b.fresh||!b.data.canDamage||!e||e.dead||e.side!=='foe')return;
    damageCompose={code:r.code,id:id};D.modal(D.mh('Нанести урон · '+e.name,'<div class="fg"><div class="fld"><label>Итог броска урона</label><input id="guest-damage-u" type="number" min="0" max="10000" value="0"></div><div class="fld"><label>Бронебойность (ББ)</label><input id="guest-damage-ap" type="number" min="0" max="1000" value="0"></div></div><p class="sub">Стойкость и броню учитывает мастер.</p>','<button class="btn bo" data-a="mclose">Отмена</button><button class="btn bg" data-a="netdamagesend">Отправить</button>'));
  };
  A.netdamagesend=function(){
    var p=damageCompose,r=p&&guestBattleRow(p.code),api=netOnlApi(),b=r&&api.battleView(r.code),c=r&&D.campaignHero(r),d=Number(D.val('guest-damage-u')),ap=Number(D.val('guest-damage-ap'));
    if(!c||!b||!b.fresh||!b.data.canDamage||!damageNumbers(d,ap)||!(b.data.order||[]).some(function(e){return e.id===p.id&&!e.dead&&e.side==='foe';})){D.toast('Проверьте числа и подключение','err');return;}
    damageCompose=null;D.mc();api.battleCommand({type:'damage',target:p.id,heroId:c.id,damage:d,ap:ap});
  };
    A.netbattleopen=function(id){
    var api=netOnlApi(),r=api&&api.campaigns().find(function(x){return x.code===id||D.campaignHero(x)===D.cur();});if(!r)return;
    if(!D.netIsGuest()||api.state.code!==r.code){D.toast('Подключитесь к этой кампании','i');return;}rememberCampaignPanel(netRootBody());netParent=null;D.mc();D.ui.v='gm';D.ui.gmTab='combat';D.render();api.battleRequest(true);
  };
  var allyGuestCode='';
  function localAllies235(c){
    if(!c||D.netIsGuest()||c.campaign?.key)return [];
    return (D.S.rooms||[]).flatMap(function(r){return npcList(r).filter(function(n){var owner=allyLocalOwner235(r,n,npcLive(r,n.id)||n.fighter);return owner&&npcLocalSheet(owner)===c;}).map(function(n){return {r:r,n:n};});});
  }
  D.netAlliesButton=function(c){return c&&c.campaign&&c.campaign.key?'<button class="btn bo sm" data-a="netallyopen" data-id="'+esc(c.campaign.key)+'">Мои союзники</button><button class="btn bo sm" data-a="netbattleopen" data-id="'+esc(c.campaign.key)+'">Порядок хода</button>':c&&(summonsOf217(c).length||localAllies235(c).length)?'<button class="btn bo sm" data-a="localSummons217">Мои союзники</button>':'';};
  A.summonManage243=function(){var c=D.cur();if(!c)return;if(c.campaign?.key)A.netallyopen(c.campaign.key);else A.localSummons217();};
  function localSummonRow250(c,x,inline){
    var p=hostSheetBattle(c);

      var n=p&&npcList(p.room).find(function(entry){return entry.summon?.localHero===c.id&&entry.summon.id===x.id;});
      var fighter=n&&npcLive(p.room,n.id),available=fighter&&D.netRoundActive(fighter)&&summonTurnReady(p.q,fighter);
      var acts=fighter?(fighter.atk||[]).map(function(a,i){
        var button=D.netMasterAttackButton224(fighter,i,c.id);
        return '<div class="row"><span>'+esc(a.n)+' · '+esc(a.dmg||a.d||'')+'</span>'+(available?button:'')+'</div>';
      }).join(''):'';
      var done=available?'<button class="btn bo sm" data-a="localSummonDone232" data-id="'+esc(fighter.id)+'">Конец хода союзника</button>':'';
      var state=available?'Ход союзника':fighter&&memberDone(p.q,fighter)?'Ход завершён':D.summonStatus217(c,x);
      return '<div class="net-campaign-card" data-local-summon="'+esc(x.id)+'">'+(inline?'':'<b>'+esc(x.name)+'</b>')+'<p class="sub">'+
        esc(state)+' · раны '+(fighter?.wo??x.wounds??0)+'/'+(x.wmax||1)+(fighter?.sh?' · Шок':'')+(fighter?.fa?' · Усталость '+fighter.fa:'')+'</p>'+acts+done+'</div>';

  }
  function localAlliesHtml250(c){
    var p=hostSheetBattle(c);
    return localAllies235(c).map(function(entry){
      var r=entry.r,n=entry.n,f=npcLive(r,n.id),e=f||n.fighter,available=f&&p&&p.room===r&&D.netRoundActive(f);
      var attacks=available?(f.atk||[]).map(function(a,i){var button=D.netMasterAttackButton224(f,i,c.id);return button?'<div class="row"><span>'+esc(a.n)+'</span>'+button+'</div>':'';}).join(''):'';
      var done=available?'<button class="btn bo sm" data-a="localSummonDone232" data-id="'+esc(f.id)+'">Конец хода союзника</button>':'';
      var join=!f&&!e.dead&&allyAssignmentReady235(r)?'<button class="btn bo sm" data-a="localAllyJoin235" data-id="'+esc(n.id)+'" data-room="'+esc(r.id)+'">Добавить в бой</button>':'';
      var state=available?'Ход союзника':f&&memberDone(r.battleRound,f)?'Ход завершён':f?'В порядке хода':'Вне боя';
      return '<div class="net-campaign-card" data-local-ally="'+esc(n.id)+'"><b>'+esc(e.name)+'</b><p class="sub">Обычный союзник · '+esc(state)+' · раны '+(e.wo||0)+'/'+(e.wild?3:1)+(e.sh?' · Шок':'')+'</p>'+attacks+done+join+'</div>';

    }).join('');
  }
  D.netSheetAllies250=function(c){
    if(!c)return '';
    var r=activeGuestRoom();if(r&&D.campaignHero(r)===c)return allyGuestHtml(r,true);
    if(c.campaign?.key)return '<p class="sub">Подключитесь к кампании для актуальных союзников.</p>';
    return localAlliesHtml250(c)||'<p class="sub">Обычных союзников нет.</p>';
  };
  D.netSummonControl250=function(c,s){
    if(!c||!s||s.isTransform||s.isDoppelganger)return '';
    var r=activeGuestRoom(),api=netOnlApi();
    if(r&&D.campaignHero(r)===c){
      var b=api.battleView(r.code),x=b&&(b.data.allies||[]).find(a=>a.summonId===s.id&&a.heroId===c.id),e=x&&(b.data.order||[]).find(a=>a.id===x.fighterId);
      if(!x)return '<p class="sub">Ожидаем подтверждение призыва от мастера.</p>';
      e=e||{id:'ally:'+x.id,active:false};
      return (e.active&&b.fresh&&e.owned&&!e.summonerPending&&b.data.round?.phase==='active'?'<button class="btn bo sm" data-a="netguestturn" data-code="'+esc(r.code)+'" data-id="'+esc(e.id)+'">Конец хода союзника</button>':'')+allyCardControls(x,e,r,b,true);
    }
    return c.campaign?.key?'':localSummonRow250(c,s,true);
  };
  A.localSummons217=function(){
    var c=D.cur();if(!c)return;
    var html=summonsOf217(c).map(x=>localSummonRow250(c,x,false)).join('')+localAlliesHtml250(c);
    D.modal(D.mh('Мои союзники',html||'<p class="sub">Действующих союзников нет.</p>','<button class="btn bo" data-a="mclose">Закрыть</button>'));
  };
  A.localSummonDone232=function(id,el){
    var inline=!!el?.closest?.('.allies-panel250');var c=D.cur(),p=c&&hostSheetBattle(c),fighter=p&&roundRows(p.room).find(function(e){return e.id===id;});
    var n=fighter?.npcRef&&npcFind(p.room,fighter.npcRef.npcId);
    if(!ownedSheetAlly235(c,p?.room,n)||!D.netRoundActive(fighter)||!summonTurnReady(p.q,fighter))return;
    if(D.inventoryCommit(function(){return roundComplete(p.room,fighter,false);})){
      D.mc();D.render(true);if(!inline)A.localSummons217();
    }
  };
  A.localAllyJoin235=function(id,el){
    var inline=!!el?.closest?.('.allies-panel250');var c=D.cur(),r=npcRoomFrom(el),n=r&&npcFind(r,id);if(!ownedSheetAlly235(c,r,n)||n.summon||!allyAssignmentReady235(r)||n.fighter.dead)return;
    if(D.inventoryCommit(function(){return npcAddToCombat(r,n);})){
      D.mc();D.render(true);if(!inline)A.localSummons217();
    }
  };
  A.netallyopen=function(id){
    var api=netOnlApi(),r=api&&api.campaigns().find(function(x){var c=D.campaignHero(x);return x.code===id||(c&&c===D.cur());});if(!r)return;
    allyGuestCode=r.code;netSubModal(D.mh('Мои союзники','<div id="net-my-allies">'+allyGuestHtml(r)+'</div>','<button class="btn bo" data-a="netnoticereturn">Закрыть</button>'));api.battleRequest(true);
  };
  A.netallyjoin=function(id,el){var r=guestBattleRow(el.dataset.code),api=netOnlApi(),b=r&&api.battleView(r.code),c=r&&D.campaignHero(r),x=b&&b.data.allies.find(function(a){return a.id===id;});if(!x||!b.fresh||!c||x.heroId!==c.id||x.live||x.dead)return;api.battleCommand({type:'allyJoin',target:id,token:x.token,heroId:c.id});};
  A.netallychange=function(id,el){
    var r=guestBattleRow(el.dataset.code),api=netOnlApi(),b=r&&api.battleView(r.code),x=b&&b.data.allies.find(function(a){return a.id===id;}),f=el.dataset.field,c=r&&D.campaignHero(r);
    if(!x||!b.fresh||!c||x.heroId!==c.id)return;
    api.battleCommand({type:'ally',target:id,token:x.token,heroId:c.id,field:f,expected:x.state[f],value:f==='sh'?el.dataset.value==='true':Number(el.dataset.value)});
  };
  function npcSection(room){return '<div class="net-campaign-actions"><button class="btn bg sm" data-a="netnpccreate" data-ally="1" data-room="'+esc(room.id)+'">Создать союзника игрока</button></div>'+netFold(JSON.stringify(['npcs',room.id]),'<b>NPC кампании</b><span>'+npcList(room).length+'</span>','<div data-npc-room="'+esc(room.id)+'">'+npcCards(room)+'</div>',false);}
  var npcCompose=null;
  function npcEligible(c){return c&&c.locked&&!c.quillMode&&!(c.campaign&&c.campaign.key);}
  function npcSourceLinked(id){return (D.S.rooms||[]).some(function(r){return npcList(r).some(function(n){return n.heroId===id;});});}
  A.netnpcfromhero=function(id,el){
    var r=npcRoomFrom(el),c=id&&D.get(id),rooms=D.S.rooms||[],heroes=D.S.chars.filter(npcEligible);
    if(!rooms.length||!heroes.length){D.toast('Нужны кампания и завершённый локальный герой','i');return;}
    if(c&&!npcEligible(c))return;
    var oldParent=netParent,root=netRootBody();
    netSubModal(D.mh('Герой группы → NPC','<div class="fg"><div class="fld full"><label>Кампания</label><select id="npc-src-room">'+rooms.map(function(x){return '<option value="'+esc(x.id)+'"'+(r&&x.id===r.id?' selected':'')+'>'+esc(x.name)+'</option>';}).join('')+'</select></div>'+
      '<div class="fld full"><label>Герой</label><select id="npc-src-hero">'+heroes.map(function(x){return '<option value="'+esc(x.id)+'"'+(c&&c.id===x.id?' selected':'')+'>'+esc(x.name||'Без имени')+'</option>';}).join('')+'</select></div>'+
      '<div class="fld full"><label>Источник</label><select id="npc-src-mode"><option value="copy">Повторно использовать копию или создать</option><option value="newcopy">Создать отдельную новую копию</option><option value="link">Связать с оригиналом (одна кампания)</option></select></div>'+
      '<div class="fld full"><label>Сторона в бою</label><select id="npc-src-side"><option value="hero">Союзник</option><option value="foe">Противник</option></select></div></div><p class="sub">Изменения листа и боевых счётчиков синхронизируются. Ручное обновление может заменить старые отдельно сохранённые значения. Удаление NPC не удаляет героя или копию. Правила локального героя сохраняются.</p>',
      '<button class="btn bo" data-a="netnoticereturn">Отмена</button><button class="btn bg" data-a="netnpcsourcecommit">Создать NPC</button>'));

  };
  function npcCopyCandidates(r,c){
    return D.S.chars.filter(function(h){
      if(h.id===c.id||!npcEligible(h))return false;
      var o=h.npcOrigin;
      return o?o.sourceId===c.id&&o.roomId===r.id:h.name===(c.name||'Герой')+' (NPC)';
    }).filter(function(h){return !npcSourceLinked(h.id)||npcList(r).some(function(n){return n.heroId===h.id;});});
  }
  var npcReuse=null;
  function npcAttach(r,c,h,mode,side){
    if(!r||!npcEligible(c)||!npcEligible(h)||npcList(r).length>=200)return;
    if(npcSourceLinked(h.id)||h.hostCampaign&&h.hostCampaign.roomId!==r.id){D.toast('Этот лист уже связан с кампанией','i');return;}
    var e=D.withHeroRules(c,function(){return D.gmMake(h.name,'','',true,c.id);});e.side=side;
    if(mode==='copy'&&h.id!==c.id)h.npcOrigin={sourceId:c.id,roomId:r.id};
    if(!D.get(h.id))D.S.chars.push(h);if(h.hostCampaign)h.hostCampaign.role='npc';
    e.stTimers=D.cp(h.stTimers||{});r.npcs=npcList(r).concat([{id:D.uid(),fighter:npcSnapshot(e),heroId:h.id,heroMode:mode}]);
    D.save();npcReuse=null;A.netnoticereturn();D.render(true);D.netRefresh();D.toast('NPC добавлен в кампанию','ok');
  }
  function npcNewCopy(r,c,side){
    var h=D.cp(c);h.id=D.uid();h.name=(c.name||'Герой')+' (NPC)';h.ct=h.ut=Date.now();D.detachCampaign(h);npcAttach(r,c,h,'copy',side);
  }
  A.netnpcsourcecommit=function(){
    var r=netRoomGet(D.val('npc-src-room')),c=D.get(D.val('npc-src-hero')),mode=D.val('npc-src-mode'),side=D.val('npc-src-side')==='foe'?'foe':'hero';
    if(!r||!npcEligible(c)||npcList(r).length>=200){D.toast('Кампания или герой недоступны','err');return;}
    if(mode==='link')return npcAttach(r,c,c,'link',side);
    if(mode==='newcopy')return npcNewCopy(r,c,side);
    var candidates=npcCopyCandidates(r,c);
    if(c.npcOrigin||/ \(NPC\)$/.test(c.name||''))candidates.unshift(c);
    if(!candidates.length)return npcNewCopy(r,c,side);
    npcReuse={room:r.id,source:c.id,side:side,ids:candidates.map(function(h){return h.id;})};
    D.modal(D.mh('Найден существующий лист NPC','<p class="sub">Выберите лист, чтобы не создавать дубликат. Уже добавленные NPC не будут добавлены повторно. Старые листы не удаляются.</p><div class="fld"><label>Лист</label><select id="npc-reuse">'+candidates.map(function(h){return '<option value="'+esc(h.id)+'">'+esc(h.name)+' · '+esc(h.id.slice(-6))+(npcSourceLinked(h.id)?' (уже связан)':'')+'</option>';}).join('')+'<option value="">Создать новую отдельную копию</option></select></div>','<button class="btn bo" data-a="netnoticereturn">Отмена</button><button class="btn bg" data-a="netnpcsourcechoose">Продолжить</button>'));
  };
  A.netnpcsourcechoose=function(){
    var p=npcReuse,r=p&&netRoomGet(p.room),c=p&&D.get(p.source),id=D.val('npc-reuse'),h=id&&D.get(id);
    if(!r||!npcEligible(c)||id&&(!h||!p.ids.includes(id)))return;
    if(!id)return npcNewCopy(r,c,p.side);
    if(!npcEligible(h)||npcSourceLinked(h.id)||h.hostCampaign&&h.hostCampaign.roomId!==r.id){D.toast('Лист уже связан с кампанией; новая копия не создана','i');return;}
    // Existing sheet: use its current stats, not the original's stats.
    var e=D.withHeroRules(h,function(){return D.gmMake(h.name,'','',true,h.id);});e.side=p.side;e.stTimers=D.cp(h.stTimers||{});
    if(h.id!==c.id)h.npcOrigin={sourceId:c.id,roomId:r.id};
    if(npcList(r).length>=200)return;
    r.npcs=npcList(r).concat([{id:D.uid(),fighter:npcSnapshot(e),heroId:h.id,heroMode:'copy'}]);if(h.hostCampaign)h.hostCampaign.role='npc';
    D.save();npcReuse=null;A.netnoticereturn();D.render(true);D.netRefresh();D.toast('Существующий лист NPC добавлен','ok');
  };
  A.netnpcsheet=function(id){if(!D.get(id))return;netParent=null;D.mc();A.open(id);};
  A.netnpcsourceupdate=function(id,el){
    var r=npcRoomFrom(el),n=npcFind(r,id),c=n&&D.get(n.heroId);
    if(!npcEligible(c)||npcLive(r,id))return;
    var root=netRootBody(),pos=root?root.scrollTop:null;
    D.conf('Обновить NPC из листа?','Текущие боевые показатели NPC будут заменены значениями из листа. Сам лист не изменится.','Обновить',function(){
      if(npcLive(r,id)||!npcEligible(c))return;
      var e=D.withHeroRules(c,function(){return D.gmMake(n.fighter.name,'','',true,c.id);});e.side=n.fighter.side;n.fighter=npcSnapshot(e);n.sheetSync=npcSheetValues(c);D.save();if(pos!==null)D.netModal(pos);D.render(true);D.netRefresh();D.toast('Статблок обновлён','ok');
    });
  };
  A.netnpcpick=function(){
    var ctx=netGmRoom();if(!ctx)return;
    netSubModal(D.mh('NPC кампании · '+ctx.room.name,npcCards(ctx.room),'<button class="btn bo" data-a="netnoticereturn">Закрыть</button>'));
  };
  A.netnpccreate=function(id,el){
    var room=npcRoomFrom(el);if(!room)return;
    var ally=el&&el.dataset.ally==='1';npcCompose={roomId:room.id,id:'',ally:ally};
    var oldParent=netParent,root=netRootBody();
    netSubModal(D.mh(ally?'Создать союзника игрока':'Создать NPC', '<div class="fg"><div class="fld full"><label>Имя (для бестиария можно оставить пустым)</label><input id="npc-name" maxlength="80"></div>'+
      '<div class="fld full"><label>Основа статблока</label><select id="npc-mon"><option value="">Свободный боец</option>'+D.MONS().map(function(m){return '<option value="'+esc(m.id)+'">'+esc(m.n)+'</option>';}).join('')+'</select></div>'+
      (ally?'<div class="fld full"><label>Управление статистом</label><select id="npc-ally-owner">'+allyPlayerOptions(room,null)+'</select></div><p class="sub">Простой союзник, не полный персонаж. До пяти на персонажа.</p>':'<div class="fld"><label>Сторона</label><select id="npc-side"><option value="foe">Противник</option><option value="hero">Союзник</option><option value="neutral">Нейтральный</option></select></div><div class="fld"><label class="tg"><input type="checkbox" id="npc-wild"> Дикая карта</label></div>')+'</div>',
      '<button class="btn bo" data-a="netnoticereturn">Отмена</button><button class="btn bg" data-a="netnpcsave">Создать</button>'));

  };
  D.openGeneratedStatblock284=function(id,p){
    if(window.SW_CLOUD_RUNTIME||D.netIsGuest()||!netRoomGet(id)||!D.generator284?.valid('creature',p))return false;
    A.netnpccreate('',{dataset:{room:id}});
    var name=document.getElementById('npc-name'),mon=document.getElementById('npc-mon'),side=document.getElementById('npc-side'),wild=document.getElementById('npc-wild');
    if(!name||!mon||!side||!wild)return false;
    name.value=p.name;mon.value=p.mid;side.value=p.side;wild.checked=p.wild; if(npcCompose){npcCompose.preview288={mid:p.mid,stats288:p.stats288||null,override288:true};}return true;
  };
  A.netnpcedit=function(id,el){
    var room=npcRoomFrom(el),n=npcFind(room,id);if(!n||npcLive(room,id))return;
    npcCompose={roomId:room.id,id:id};
    var oldParent=netParent,root=netRootBody();
    netSubModal(D.mh('NPC · '+n.fighter.name,'<div class="fg"><div class="fld full"><label>Имя</label><input id="npc-name" maxlength="80" value="'+esc(n.fighter.name)+'"></div><div class="fld full"><label>Сторона</label><select id="npc-side"><option value="foe"'+(n.fighter.side==='foe'?' selected':'')+'>Противник</option><option value="hero"'+(n.fighter.side==='hero'?' selected':'')+'>Союзник</option><option value="neutral"'+(n.fighter.side==='neutral'?' selected':'')+'>Нейтральный</option></select></div></div>','<button class="btn bo" data-a="netnoticereturn">Отмена</button><button class="btn bg" data-a="netnpcsave">Сохранить</button>'));

  };
  A.netnpcsave=function(){
    var p=npcCompose,r=p&&netRoomGet(p.roomId);if(!r)return;
    var name=D.val('npc-name').trim().slice(0,80),side=p.ally?'hero':(['hero','neutral'].includes(D.val('npc-side'))?D.val('npc-side'):'foe');
    if(p.id){var n=npcFind(r,p.id);if(!n||npcLive(r,p.id)||!name){D.toast('Введите имя свободного NPC','err');return;}n.fighter.name=name;n.fighter.side=side;}
    else{
      var mid=D.val('npc-mon'),m=mid&&D.mon(mid);if(!name&&!m){D.toast('Введите имя или выберите существо','err');return;}
      if(npcList(r).length>=200){D.toast('Достигнут лимит NPC кампании','err');return;}
      var choice=p.ally?allyChoice235(r,D.val('npc-ally-owner')):null;
      if(p.ally&&(!choice||!choice.player&&!choice.local||allyLimit(r,null,choice.player,choice.local))){D.toast('Персонаж недоступен или у него уже пять союзников','err');return;}
      var e=p.preview288&&m&&p.preview288.mid===mid?D.gmDraftFighter288({mid,name:name||m.n,wild:!p.ally&&D.chk('npc-wild'),side,stats288:p.preview288.stats288}):D.gmMake(name||(m&&m.n),'',m?mid:'',!p.ally&&D.chk('npc-wild'),'');if(!e)return;e.side=side;if(p.ally){e.wild=false;e.ben=0;}
      var n={id:D.uid(),fighter:npcSnapshot(e)};if(p.ally)allySet(n,choice.player,choice.local);r.npcs=npcList(r).concat([n]);
    }
    D.save();npcCompose=null;A.netnoticereturn();D.render(true);D.netRefresh();D.toast('NPC сохранён','ok');
  };
  function npcAddToCombat(r,n){
    if(D.geoNpcHidden286?.(r,n))return false;
    var id=n.id;if(npcLive(r,id))return false;
    var e=npcSnapshot(n.fighter);e.id=D.uid();e.npcRef={roomId:r.id,npcId:id};if(n.heroId){var c=npcLocalSheet(n);if(c){e.card=D.cp(c.res.card||null);n.lastCard=D.cp(e.card);}}D.S.gm.combat.push(e);alignAllyTurn(e);return true;
  }
  // Prepared scene uses the same catalogue constructor, NPC record and
  // order insertion as the ordinary master editor. No cards/round are started.
  D.preparedRosterPlan283=function(r,rows){
    if(window.SW_CLOUD_RUNTIME||!r||!Array.isArray(rows)||rows.length>30||r.battleRound||r.initiative||D.S.gm.battleRound||D.S.gm.initiative)return null;
    var plan=[],seen=new Set(),fresh=0,existing=D.S.gm.combat;
    for(var row of rows){
      if(row.kind==='npc'){
        var n=npcFind(r,row.id),live=n&&npcLive(r,n.id),c=n&&npcLocalSheet(n);
        if(!n||D.geoNpcHidden286?.(r,n)||seen.has(n.id)||n.fighter.dead||live?.dead||n.summon||n.heroId&&(!c||!npcEligible(c))||c&&c.res?.dead)return null;
        seen.add(n.id);plan.push({record:n,live:!!live});
      }else if(row.kind==='catalog'){
        var m=D.mon(row.id);if(!m||!Number.isInteger(row.qty)||row.qty<1||row.qty>20||!['hero','foe','neutral'].includes(row.side)||typeof row.wild!=='boolean'||typeof row.name!=='string'||row.name.length>80)return null;
        for(var i=0;i<row.qty;i++){
          var e=row.override288||row.stats288?D.gmDraftFighter288(row):D.gmMake(row.name||m.n,'',m.id,row.wild,'');if(!e)return null;e.side=row.side;
          plan.push({record:{id:D.uid(),fighter:npcSnapshot(e)},fresh:true});fresh++;
        }
      }else return null;
    }
    if(fresh+npcList(r).length>200||existing.length+plan.filter(a=>!a.live).length>120)return null;
    return plan;
  };
  D.preparedRosterApply283=function(r,plan){
    if(window.SW_CLOUD_RUNTIME||!Array.isArray(plan))return false;
    var existing=D.S.gm.combat.slice(),turn=D.S.gm.turn,added=[];
    plan.forEach(a=>{if(a.fresh)r.npcs=npcList(r).concat([a.record]);if(!a.live){if(!npcAddToCombat(r,a.record))throw Error('Prepared NPC insertion changed');added.push(npcLive(r,a.record.id));}});
    // alignAllyTurn may cluster during insertion; do not reorder any prior
    // combatants or change the current pointer when preparing a scene.
    D.S.gm.combat=existing.concat(added);D.S.gm.turn=turn;
    return plan.map(a=>a.record.id);
  };
  D.netAllyJoin=function(r,did,v){var n=npcFind(r,v.target),e=n&&(npcLive(r,n.id)||n.fighter),p=allyOwner(r,n,e);if(!p||p.did!==did||v.token!==n.ownerToken||v.heroId!==p.heroId||e.dead||n.summon&&Number(p.build)>=217&&!netBattleEntry(r,p))return 'denied';return npcLive(r,n.id)||npcAddToCombat(r,n)?'applied':'denied';};
  A.netnpcadd=function(id,el){var r=npcRoomFrom(el),n=npcFind(r,id);if(!n||!npcAddToCombat(r,n))return;
    D.save();netParent=null;D.mc();D.ui.v='gm';D.ui.gmTab='combat';D.render(true);D.toast('NPC добавлен в бой','ok');
  };
  A.netnpcdelete=function(id,el){
    var r=npcRoomFrom(el),n=npcFind(r,id);if(!n||npcLive(r,id))return;
    var root=netRootBody(),pos=root?root.scrollTop:null;
    D.conf('Удалить NPC?',n.fighter.name,'Удалить',function(){if(npcLive(r,id))return;D.geoNpcRemoved284?.(r,n);r.npcs=npcList(r).filter(function(x){return x.id!==id;});var c=n.heroId&&D.get(n.heroId);if(c&&c.hostCampaign&&c.hostCampaign.roomId===r.id&&c.hostCampaign.role==='npc')c.hostCampaign=null;D.save();if(pos!==null)D.netModal(pos);D.netRefresh();D.toast('NPC удалён','ok');});
  };
  A.netgmroom = function (id) {
    if (!(D.S.rooms || []).some(function (r) { return r && r.id === id; })) return;
    netGmRoomChoice = id;
    var el = document.getElementById('gm-network-roster');
    if (el) { el.innerHTML = D.netGmRosterHtml(); el._netHtml = el.innerHTML; }
  };
  /* R82-W1: один вид списка для своих комнат и сохранённых приглашений. */
  var netRoomsList = false;
  /* R82-W2: take an independent snapshot, not a reference to the global table. */
  function netRulesCapture(room) {
    var data = JSON.parse(JSON.stringify({ rules: D.S.rules, states: D.S.states || {}, sig: D.rulesSig() }));
    if (new TextEncoder().encode(JSON.stringify(data)).length > 172800) {
      D.toast('Снимок правил слишком велик для сетевой передачи', 'err'); return false;
    }
    room.rulesData = data;
    room.rulesRev = Math.max(Date.now(), (Number(room.rulesRev) || 0) + 1);
    D.S.chars.forEach(function(c){if(c.hostCampaign&&c.hostCampaign.roomId===room.id){var data=D.campaignData(room.rulesData);if(data){c.campaign={key:'',name:room.name||'Кампания',rev:room.rulesRev,data:data};c.rulesSig=data.sig;}}});
    D.save(); return true;
  }
  function netRulesEnsure(room) {
    if (!room.rulesData || !room.rulesRev) netRulesCapture(room);
  }
  function netRulesSummary(data) {
    if (!data || !data.rules) return '';
    var r = data.rules;
    var active = (D.SETTING || []).filter(function (s) { return r.setting && r.setting[s.id] === true; })
      .map(function (s) { return esc(s.n); });
    return '<div class="net-rule-grid">' +
      '<span>Атрибуты <b>' + esc(String(r.attrPts)) + '</b></span>' +
      '<span>Навыки <b>' + esc(String(r.skillPts)) + '</b></span>' +
      '<span>Средства <b>' + esc(String(r.funds)) + '</b></span>' +
      '<span>Изъяны <b>' + esc(String(r.maxHind)) + '</b></span><span>Гравиконтейнер (баз.) <b>'+esc(String(Number.isFinite(r.gravKg)?r.gravKg:150))+' кг</b></span></div>' +
      '<div class="sub">Правила мира: ' + (active.join(', ') || 'Нет дополнительных') + '</div>' +
      '<div class="sub">Отпечаток: ' + esc(data.sig || '—') + '</div>';
  }
  function netCampaignRow(code) {
    var api = netOnlApi();
    return api && api.campaigns().find(function (r) { return r.code === code; }) || null;
  }
  function netCampaignByHero(c) {
    var api = netOnlApi();
    return c && c.campaign && c.campaign.key && api &&
      api.campaigns().find(function (r) { return D.campaignKey(r) === c.campaign.key; }) || null;
  }
  function netHeroFresh(r) {
    return !!(D.campaignKey(r) && r.rulesData && r.rulesRev > 0 && r.rulesHave === r.rulesRev);
  }
  D.syncCampaignHero = function (r) {
    var c = D.campaignHero(r);
    if (!c) return;
    var changed = false;
    if (r.name && c.campaign.name !== r.name) { c.campaign.name = r.name; changed = true; }
    if (netHeroFresh(r) && r.rulesHave > c.campaign.rev) {
      var data = D.campaignData(r.rulesData);
      if (data) { c.campaign.data = data; c.campaign.rev = r.rulesHave; c.rulesSig = data.sig; changed = true; }
    }
    if (changed) {
      D.save(); if (D.campaignHeroChanged) D.campaignHeroChanged();
      if (D.render && (D.ui.v === 'list' || D.cur() === c)) D.render(true);
    }
  };
  D.campaignHeroLeave = function (r) {
    var c = D.campaignHero(r);
    if (!c){if(D.refreshCampaignFolders)D.refreshCampaignFolders();return;}
    D.detachCampaign(c); D.save();
    if (D.render && (D.ui.v === 'list' || D.cur() === c)) D.render(true);
  };
  var netHeroDebounce = null;
  D.campaignHeroChanged = function () {
    clearTimeout(netHeroDebounce);
    netHeroDebounce = setTimeout(function () {
      var api = netOnlApi(); if (api && api.heroChanged) api.heroChanged();
    }, 350);
  };
  var netHeroTouch = D.touch;
  D.touch = function (c) {
    netHeroTouch.apply(this, arguments);
    var api = netOnlApi();
    if (c && c.campaign && c.campaign.key && api && api.state.active && api.state.role === 'guest') {
      var r = (api.campaigns ? api.campaigns() : []).find(function (x) { return x.code === api.state.code; });
      if (D.campaignHero(r) === c) D.campaignHeroChanged();
    }
  };
  A.netnpcback=function(id){
    var r=netRoomGet(id),net=D.net;if(!r||!net)return;
    if(netRoomHostLocked(id)){D.toast('Эта кампания не является текущей. Подключение сохранено.','i');return;}
    netRoomsList=false;net.state.tab='rooms';net.state.room=id;D.netModal();
  };
  D.campaignHeroBar = function (c) {
    if(c&&!(c.campaign&&c.campaign.key)){
      var rs=D.localCampaignRooms(c);
      if(rs.length)return '<div class="net-hero-bar"><span>'+ (c.hostCampaign&&c.hostCampaign.role==='hero'?'Герой мастера':c.hostCampaign&&c.hostCampaign.role==='npc-pending'?'Полный NPC · после создания':'NPC мастера')+'</span>'+rs.map(function(r){return '<button class="btn bo sm" data-a="netnpcback" data-id="'+esc(r.id)+'">К кампании · '+esc(r.name)+'</button>';}).join('')+'</div>';
    }
    if (!c || !c.campaign) return '';
    return '<div class="net-hero-bar"><span>' + esc((c.campaign.key ? 'Кампания: ' : 'Правила: ') + c.campaign.name) +
      '</span>' + (c.campaign.key ? '<button class="btn bo sm" data-a="netheroback" data-id="' + esc(c.id) + '">К кампании</button>' : '') + '</div>';
  };
  function netGuestHeroHtml(r) {
    var c = D.campaignHero(r);
    if (c) return '<div class="net-campaign-hero"><b>' + esc(c.name || 'Без имени') + '</b>' +
      '<div class="sub">' + (c.locked ? 'Персонаж кампании' : 'Черновик персонажа') + '</div>' +
      '<div class="net-campaign-actions"><button class="btn bg sm" data-a="netheroopen" data-id="' + esc(r.code) + '">Лист персонажа</button>' +
      '<button class="btn bo sm" data-a="netherounbind" data-id="' + esc(r.code) + '">Отвязать</button></div></div>';
    return '<div class="net-campaign-hero"><b>Персонаж не выбран</b>' +
      (netHeroFresh(r) ? '<div class="net-campaign-actions"><button class="btn bg sm" data-a="netheropicker" data-id="' + esc(r.code) + '">Выбрать или создать</button></div>' :
        '<div class="sub">Сначала получите актуальные правила кампании.</div>') + '</div>';
  }
  function netGuestRulesHtml(r) {
    if (!r) return '';
    var pending = r.rulesRev && r.rulesHave !== r.rulesRev;
    return '<div class="net-campaign-rules"><b>Правила кампании</b>' +
      '<p class="sub">Снимок от мастера для этой кампании. Локальные правила стола не изменяются.</p>' +
      (pending ? '<div class="sub">Ожидаем актуальный снимок от мастера…</div>' :
        !r.rulesData ? '<div class="sub">Мастер пока не передал правила.</div>' : '') +
      (r.rulesData ? netRulesSummary(r.rulesData) : '') +
      '</div>';
  }
  function netGuestParty(r){
    var api=netOnlApi(),on=api&&api.state.active&&api.state.role==='guest'&&api.state.code===r.code,enabled=on&&r.chat;
    function button(to){return '<button class="btn bo sm" data-a="netguestchatopen" data-code="'+esc(r.code)+'" data-id="'+esc(to)+'"'+(!enabled?' disabled':'')+'>Сообщение</button>';}
    return '<div class="net-campaign-card"><b>Мастер · '+esc(r.master)+(r.masterBuild?' · сб. '+esc(r.masterBuild):' · версия неизвестна')+'</b>'+button('master')+(r.masterBuild&&r.masterBuild!==String(window.SW_BUILD||'')?'<p class="sub">Сборки различаются. Для полной работы сетевых функций обновите приложение на обоих устройствах.</p>':'')+'</div>'+
      (r.roster||[]).map(function(p){var me=api&&api.selfDid&&p.did===api.selfDid();return '<div class="net-campaign-card"><b>'+esc(p.hero||p.name)+(me?' (вы)':'')+'</b><small>'+esc(p.name)+' · '+(on?(p.online?'В сети':'Не в сети'):'Последний состав')+'</small>'+(me?'':button(p.did))+'</div>';}).join('')+
      '<div class="net-campaign-actions"><button class="btn bg sm" data-a="netguestchatopen" data-code="'+esc(r.code)+'" data-id="all"'+(!enabled?' disabled':'')+'>Написать всем</button></div>'+
      (r.rosterPartial?'<p class="sub">Состав сокращён из-за ограничения размера сообщения.</p>':'')+(!r.chat?'<p class="sub">Ожидаем список от мастера новой версии.</p>':'<p class="sub">Сообщения проходят через мастера; адресация не является отдельным приватным шифрованием.</p>');
  }
  var guestChatCompose=null;
  A.netguestchatopen=function(to,el){
    var api=netOnlApi(),r=api&&api.campaigns().find(function(x){return x.code===el.dataset.code;});if(!r||!r.chat||!api.state.active||api.state.role!=='guest'||api.state.code!==r.code)return;
    var p=(r.roster||[]).find(function(x){return x.did===to;});if(!p&&to!=='all'&&to!=='master')return;
    guestChatCompose={code:r.code,to:to};
    netSubModal(D.mh('Сообщение','<p>Кому: '+esc(to==='all'?'Всем участникам':to==='master'?r.master:p.name)+'</p><textarea id="net-guest-chat" maxlength="300" rows="4" placeholder="Напишите сообщение…"></textarea>','<button class="btn bo" data-a="netnoticereturn">Отмена</button><button class="btn bg" data-a="netguestchatsend">Отправить</button>'));
  };
  A.netguestchatsend=function(){var api=netOnlApi(),p=guestChatCompose;if(!p||!api||api.state.code!==p.code||!api.guestChatQueue)return;var res=api.guestChatQueue(p.to,D.val('net-guest-chat'));if(!res.ok){D.toast(res.why,'err');return;}guestChatCompose=null;A.netnoticereturn();D.toast('Сообщение в очереди','ok');};
  /* b199: the same shared view is used on the campaign panel and notes tab. */
  D.campaignPublicModal=function(html){netSubModal(html);};
  function publicHostNotes(room){return D.publicPanel?D.publicPanel(room,'host','notes'):'<p class="sub">Загрузка заметок…</p>';}
  function publicHostChronicle(room){return D.publicPanel?D.publicPanel(room,'host','chronicle'):'<p class="sub">Загрузка хроники…</p>';}
  /* b198: UI-only navigation, keyed by immutable room identity, not name. */
  var campaignPanelState={},netSelectedGuest='';
  try{campaignPanelState=JSON.parse(localStorage.getItem('sw.campaign.panel.v1')||'{}')||{};}catch(e){}
  if(!campaignPanelState||typeof campaignPanelState!=='object'||Array.isArray(campaignPanelState))campaignPanelState={};
  var hostSections=[['members','Участники','users'],['battle','Порядок хода','cards'],['npc','NPC','skull'],['property','Имущество','bag'],['shop','Лавка','bag'],['transport','Транспорт','gear'],['camp','Места','flame215'],['notes','Заметки','note'],['chronicle','Хроника','book'],['rules','Правила','gear'],['service','Связь','share']];
  var guestSections=hostSections.filter(function(x){return x[0]!=='shop'&&x[0]!=='camp';}).map(function(x){return x[0]==='npc'?['npc','Союзники','users']:x;});
  function panelKey(role,r){return role+':'+(role==='host'?r.id:D.campaignKey(r)||r.code);}
  function panelState(key){var x=campaignPanelState[key];if(!x||typeof x!=='object'||Array.isArray(x))x=campaignPanelState[key]={section:'members',scroll:{},nav:0};if(!x.scroll||typeof x.scroll!=='object')x.scroll={};return x;}
  function savePanel(){try{localStorage.setItem('sw.campaign.panel.v1',JSON.stringify(campaignPanelState));}catch(e){}}
  function panelChoice(key){var x=panelState(key),sections=key.startsWith('host:')?hostSections:guestSections;return sections.some(function(s){return s[0]===x.section;})?x.section:'members';}
  function setPanelSection(key,section){var sections=key.startsWith('host:')?hostSections:guestSections;if(!sections.some(function(x){return x[0]===section;}))return false;panelState(key).section=section;savePanel();return true;}
  function rememberCampaignPanel(root){var p=root&&root.querySelector('[data-campaign-panel]');if(!p)return null;var key=p.dataset.campaignPanel,section=p.dataset.section,x=panelState(key),nav=p.querySelector('.campaign-panel-nav');x.scroll[section]=root.scrollTop;if(nav)x.nav=nav.scrollLeft;savePanel();return {key:key,section:section};}
  function restorePanelNav(root){var p=root&&root.querySelector('[data-campaign-panel]'),n=p&&p.querySelector('.campaign-panel-nav');if(!n)return;var x=panelState(p.dataset.campaignPanel);n.scrollLeft=x.nav||0;var a=n.querySelector('.on');if(a){var ar=a.getBoundingClientRect(),nr=n.getBoundingClientRect();if(ar.left<nr.left)n.scrollLeft-=nr.left-ar.left;else if(ar.right>nr.right)n.scrollLeft+=ar.right-nr.right;}x.nav=n.scrollLeft;}
  var panelScrollTimer=null;
  document.addEventListener('scroll',function(e){var root=netRootBody();if(!root||!root.querySelector('[data-campaign-panel]')||e.target!==root&&!e.target.matches?.('.campaign-panel-nav'))return;clearTimeout(panelScrollTimer);panelScrollTimer=setTimeout(function(){if(root.isConnected)rememberCampaignPanel(root);},120);},true);
  if(window.addEventListener)window.addEventListener('pagehide',function(){rememberCampaignPanel(netRootBody());});
  // Read state belongs to this device/campaign, not to the MQTT delivery acknowledgement.
  var noticeHistoryIds=new Set(),noticeSeen={};
  try{noticeSeen=JSON.parse(localStorage.getItem('sw.net.noticeSeen.v1')||'{}')||{};}catch(e){}
  if(typeof noticeSeen!=='object'||Array.isArray(noticeSeen))noticeSeen={};
  function noticeRows(role,r){var api=netOnlApi();return role==='host'?(r.noticeOutbox||[]).concat(r.guestMessages||[]):api&&api.notices?api.notices(r.code,true):[];}
  function isIncoming(role,n){return role==='host'?!!n.incoming:!n.outgoing;}
  function seenKey(role,r){return panelKey(role,r);}
  function noticeStats(role,r){var seen=noticeSeen[seenKey(role,r)],ids=new Set(Array.isArray(seen)?seen:[]),rows=noticeRows(role,r);
    return {unread:rows.filter(function(n){return isIncoming(role,n)&&!ids.has(n.id);}).length,outgoing:rows.filter(function(n){return !isIncoming(role,n)&&!n.acked&&!n.cancelled&&!n.rejected;}).length};
  }
  function visibleNotices(role,r,keep){if(!r)return [];var rows=noticeRows(role,r).slice().sort(function(a,b){return a.at-b.at;}),seen=noticeSeen[seenKey(role,r)],ids=new Set(Array.isArray(seen)?seen:[]),tail=new Set(rows.slice(-100));
    return rows.filter(function(n){return tail.has(n)||keep&&keep.has(n.id)||(isIncoming(role,n)?!ids.has(n.id):!n.acked&&!n.cancelled&&!n.rejected);});}
  function markNoticeSeen(role,r,rows){if(!r)return;var k=seenKey(role,r),old=Array.isArray(noticeSeen[k])?noticeSeen[k]:[],next=Array.from(new Set(old.concat(rows.filter(function(n){return isIncoming(role,n);}).map(function(n){return n.id;})))).slice(-4000);if(JSON.stringify(old)===JSON.stringify(next))return;noticeSeen[k]=next;try{localStorage.setItem('sw.net.noticeSeen.v1',JSON.stringify(noticeSeen));}catch(e){}}
  function pendingCounts(role,r){var host=role==='host',api=!host&&netOnlApi(),b=api&&api.battleView&&api.battleView(r.code),rows=b&&b.data&&b.data.myDamage||[],own=rows.filter(function(q){return q.status==='pending';}).length;return {
    members:host?(r.players||[]).filter(Boolean).length:Number.isSafeInteger(r.rosterCount)&&r.rosterCount>=(r.roster||[]).length?r.rosterCount:(r.rosterPartial?'≥'+(r.roster||[]).filter(Boolean).length:(r.roster||[]).filter(Boolean).length),
    battle:host?(r.battleDamageRequests||[]).filter(function(q){return q.status==='pending';}).length+((r.battleRound&&r.battleRound.requests)||[]).length:own&&rows.length===5?'≥'+own:own,
    property:host?(r.party&&r.party.requests||[]).filter(function(q){return q.status==='pending';}).length:D.partyGuestPending?D.partyGuestPending(r):0
  };}
  function historyBadge(role,r){var n=noticeStats(role,r);return '<span data-campaign-history="notices"> · Непрочитано: '+n.unread+' · Ожидают доставки: '+n.outgoing+'</span>';}
  function resourceBadge(r){return '<span data-campaign-history="resources"> · Ожидают: '+(r.resourceOutbox||[]).filter(function(x){return !x.result;}).length+'</span>';}
  function panelNav(role,r,key,section){var counts=pendingCounts(role,r),rows=role==='host'?hostSections:guestSections,actions={property:'partyHostOpen',shop:'partyMasterShopOpen',transport:'partyGarageOpen',camp:'campMasterOpen'};
    return '<nav class="campaign-panel-nav" aria-label="Разделы кампании">'+rows.map(function(x){var direct=role==='host'&&actions[x[0]],v=counts[x[0]]||0;
      return '<button class="campaign-panel-tab'+(x[0]===section?' on':'')+'" data-a="'+(direct||'campaignPanelTab')+'" data-id="'+esc(direct?r.id:x[0])+'" data-section="'+x[0]+'" aria-current="'+(x[0]===section?'page':'false')+'">'+ic(x[2])+'<span>'+esc(x[1])+'</span><span class="campaign-badge" data-campaign-badge="'+x[0]+'"'+(!v&&x[0]!=='members'?' hidden':'')+'>'+v+'</span></button>';
    }).join('')+'</nav>';}
  A.campaignPanelTab=function(section){var root=netRootBody(),p=root&&root.querySelector('[data-campaign-panel]');if(!p)return;var key=p.dataset.campaignPanel;rememberCampaignPanel(root);if(setPanelSection(key,section))D.netModal(panelState(key).scroll[section]||0);};
  D.campaignPanelState=function(key){return D.cp(panelState(key));};
  function selectedGuestRoom(){var api=netOnlApi();if(!api)return null;var rows=api.campaigns();return rows.find(function(r){return r.code===netSelectedGuest;})||(api.state.active&&api.state.role==='guest'?rows.find(function(r){return r.code===api.state.code;}):null)||null;}
  A.campaignGuestOpen=function(code){if(!netCampaignRow(code))return;netSelectedGuest=code;netTr='online';D.net.state.tab='guest';D.netModal();};
  A.campaignGuestSheet=function(code,el){var r=netCampaignRow(code),c=r&&D.campaignHero(r),tab=el&&el.dataset.tab;if(!c||!c.locked||!['bag','veh','nt'].includes(tab))return;rememberCampaignPanel(netRootBody());netParent=null;D.mc();D.ui.tab=tab;if(tab==='bag'){D.ui.partyOpen=true;D.ui.partyHeroId=c.id;}A.open(c.id);if(tab==='bag'&&D.partyTick)D.partyTick(true);};
  function guestConnected(r){var api=netOnlApi();return !!(api&&api.state.active&&api.state.role==='guest'&&api.state.code===r.code&&api.state.masterDid===r.masterDid);}
  function guestSection(r,section){
    var c=D.campaignHero(r),on=guestConnected(r),pending=(r.publicRev&&r.publicHave!==r.publicRev)?'<p class="sub">Ожидаем обновление…</p>':'';
    if(section==='members')return netFold(JSON.stringify(['guest-hero',r.code]),'Персонаж кампании',netGuestHeroHtml(r),true)+netFold(JSON.stringify(['guest-party',r.code]),'Участники кампании',netGuestParty(r),true)+netFold(JSON.stringify(['guest-permission',r.code]),'Управление мастера',on?netResourcePermissionHtml(r):'<p class="sub">Подключитесь к этой кампании.</p>',false)+'<button class="btn bo sm" data-a="netnoticehistory" data-id="'+esc(r.code)+'">История уведомлений' +historyBadge('guest',r)+'</button>'+(on?battleRequestsButton244(r,true):'');
    if(section==='battle')return (on?battleRequestsButton244(r,true):'')+'<p class="sub">Используется текущий порядок хода кампании.</p><button class="btn bg" data-a="netbattleopen" data-id="'+esc(r.code)+'"'+(!on?' disabled':'')+'>Открыть порядок хода</button>';
    if(section==='npc')return allyGuestHtml(r);
    if(section==='property'||section==='transport')return '<p class="sub">'+(c?'Откройте существующий лист, чтобы увидеть '+(section==='property'?'общее имущество.':'личный и общий транспорт.'):'Сначала выберите персонажа.')+'</p><button class="btn bg" data-a="campaignGuestSheet" data-id="'+esc(r.code)+'" data-tab="'+(section==='property'?'bag':'veh')+'"'+(!c||!c.locked?' disabled':'')+'>'+(section==='property'?'Общий инвентарь':'Транспорт персонажа')+'</button>';
    if(section==='notes')return pending+(D.publicPanel?D.publicPanel(r,'guest','notes'):'');
    if(section==='chronicle')return pending+(D.publicPanel?D.publicPanel(r,'guest','chronicle'):'');
    if(section==='rules')return netGuestRulesHtml(r);
    return '<p class="sub">'+(on?'Эта кампания подключена.':'Сохранённый снимок кампании. Подключение меняется только по вашему действию.')+'</p><button class="btn bg sm" data-a="netcampaignjoin" data-id="'+esc(r.code)+'">'+(on?'Обновить соединение':'Подключиться')+'</button>'+ (on?netGuestConnectionHtml()+'<button class="btn bd sm" data-a="netoff">Отключить</button>':'')+'<div class="campaign-danger"><button class="btn bd sm" data-a="netcampaignforget" data-id="'+esc(r.code)+'"'+(on?' disabled':'')+'>Убрать из списка</button></div>';
  }
  function netGuestCampaignHtml(){
    var r=selectedGuestRoom();if(!r)return '';var key=panelKey('guest',r),section=panelChoice(key),on=guestConnected(r);
    return '<div class="campaign-panel" data-campaign-panel="'+esc(key)+'" data-section="'+section+'"><div class="campaign-panel-head"><div><b>'+esc(r.name)+'</b><small>'+esc(r.master)+(on?' · '+esc(netGuestOnlStatus()):' · сохранённая кампания')+'</small></div><button class="btn bo sm" data-a="netcampaignlist">К списку</button><button class="btn bo sm" data-a="netbattleopen" data-id="'+esc(r.code)+'"'+(!on?' disabled':'')+'>'+ic('cards')+' Бой</button></div>'+panelNav('guest',r,key,section)+'<div class="campaign-panel-content">'+guestSection(r,section)+'</div></div>';
  }
  function netCampaignGuestsHtml(){
    var api=netOnlApi(),rows=api&&api.campaigns?api.campaigns():[];
    return rows.map(function(r){return '<article class="net-campaign-card'+(guestConnected(r)?' net-campaign-current':'')+'"><div class="net-campaign-meta"><span>Игрок</span><span>'+ (guestConnected(r)?esc(api.status()):'Не подключено')+'</span></div><div class="net-campaign-title">'+esc(r.name)+'</div><div class="sub">'+esc(r.master)+'</div><div class="net-campaign-actions"><button class="btn bg sm" data-a="campaignGuestOpen" data-id="'+esc(r.code)+'">Открыть</button></div></article>';}).join('')||'<p class="sub">После первого подключения к мастеру здесь появится кампания.</p>';
  }
  function netRoomsHtml(net) {
    var rs = (D.S.rooms && Array.isArray(D.S.rooms)) ? D.S.rooms : [], out = [], i, r;
    for (i = 0; i < rs.length; i++) {
      r = rs[i]; if (!r) continue;
      var api = netOnlApi(), current = api && api.state.active && api.state.role === 'host' && net.state.room === r.id;
      out.push('<article class="net-campaign-card' + (current ? ' net-campaign-current' : '') + '">' +
        '<div class="net-campaign-meta"><span>Мастер</span><span class="net-campaign-status">' + (current ? esc(api.status()) : 'Не подключено') + '</span></div>' +
        '<div class="net-campaign-title">' + esc(r.name || 'Партия') + '</div>' +
        '<div class="sub">Игроков: ' + ((r.players && r.players.length) || 0) + '</div>' +
        '<div class="net-campaign-actions"><button class="btn bo sm" data-a="netroomopen" data-id="' + esc(r.id) + '">Открыть</button></div></article>');
    }
    if (!out.length) return '<p class="sub">Комнат пока нет. Создайте комнату, чтобы запоминать игроков между сессиями.</p>';
    return out.join('');
  }
  function netRoomsTabHtml(net) {
    return '<div class="net-campaign-board"><div class="net-campaign-create"><div class="fg"><div class="fld full"><label>Название новой кампании</label>' + D.inp('rm-new', 'Партия') + '</div></div>' +
      '<button class="btn bg sm" data-a="netroomcreate">Создать комнату</button></div>' +
      '<h4>Кампании, которые я веду</h4><div id="rm-list" class="net-campaign-grid">' + netRoomsHtml(net) + '</div>' +
      '<h4>Кампании, в которых я играю</h4><div id="rm-guest-list" class="net-campaign-grid">' + netCampaignGuestsHtml() + '</div></div>';
  }
  /* R126: онлайн-подключение комнаты (код комнаты, статус, разметка) */
  function netOnlApi() { return (window.SW && window.SW.net && window.SW.net.online) || null; }
  function netOnlReady() {
    return !!(window.crypto && window.crypto.subtle && window.WebSocket && window.TextEncoder && window.TextDecoder);
  }
  function netRoomCode(room) {
    if (!room) return '';
    if (!room.code || String(room.code).length !== 8) {
      var api = netOnlApi();
      room.code = api ? api.newCode() : '';
      try { D.save(); } catch (e) { }
    }
    return String(room.code || '');
  }
  function netOnlStatusHost() {
    var net = window.SW && window.SW.net, api = netOnlApi();
    var room = netRoomGet(net.state.room);
    if (!api || !room || room.online === false) return 'Онлайн выключен';
    if (!netOnlReady()) return 'Онлайн-режим недоступен в этом браузере';
    return api.status();
  }
  function netOnlSync() {
    var net = window.SW && window.SW.net, api = netOnlApi();
    var room = netRoomGet(net.state.room);
    if (!api || !room) return 'Онлайн выключен';
    if (room.online === false) { api.stop(); return 'Онлайн выключен'; }
    if (!netOnlReady()) return 'Онлайн-режим недоступен в этом браузере';
    if (api.state && api.state.active && api.state.role === 'guest') return api.status();
    var code = api.norm(netRoomCode(room));
    if (api.state && api.state.active && api.state.role === 'host') {
      if (api.state.code !== code) return 'Сначала отключите текущее сетевое подключение';
      return api.status();
    }
    api.hostOpen(code);
    return api.status();
  }
  function netGuestOnlStatus() {
    var api = netOnlApi();
    return (api && api.state && api.state.role === 'guest') ? api.status() : '';
  }
  function netSelfTestHtml() {
    return '<div class="fr" style="gap:6px;margin-top:6px;flex-wrap:wrap">' +
      '<button class="btn bo sm" id="net-selftest-btn" data-a="netselftest">Проверить онлайн-сервис</button>' +
      '<button class="btn bo sm" data-a="netselftestcopy">' + ic('copy') + ' Скопировать отчёт</button></div>' +
      '<pre id="net-selftest" class="sub" style="white-space:pre-wrap;word-break:break-word;margin:6px 0 0;font-size:11px;max-height:180px;overflow:auto"></pre>';
  }
  function netOnlHostHtml(room) {
    var api = netOnlApi();
    var code = api ? api.fmt(netRoomCode(room)) : netRoomCode(room);
    return '<div id="net-online-host" style="border:1px solid rgba(128,128,128,.35);border-radius:8px;padding:8px;margin:8px 0">' +
      '<label class="sub" style="display:flex;gap:6px;align-items:center;margin-bottom:6px">' +
      '<input type="checkbox" id="rm-online" data-a="netonlinetoggle" data-id="rm-online"' + (room.online === false ? '' : ' checked') + '> Онлайн-подключение</label>' +
      '<div class="fr" style="gap:8px;align-items:center;flex-wrap:wrap">' +
      '<span id="rm-code" style="font:700 22px var(--mo);letter-spacing:2px">' + esc(code) + '</span>' +
      '<button class="btn bo sm" data-a="netcodecopy">' + ic('copy') + ' Копировать</button></div>' +
      '<div class="fr" style="gap:6px;flex-wrap:wrap;margin-top:6px">' +
      '<button class="btn bg sm" data-a="netonlineon">' + ic('up') + ' Подключить онлайн</button>' +
      '<button class="btn bo sm" data-a="netsay" data-id="host">Сказать всем: привет</button>' +
      '<button class="btn bo sm" data-a="netping" data-id="self">Тест связи</button>' +
      '<button class="btn bo sm" data-a="netdiag" data-id="self">Диагностика MQTT</button></div>' +
      '<div id="rm-online-status" class="sub" style="margin-top:4px">' + esc(netOnlStatusHost()) + '</div>' + netSelfTestHtml() + '</div>';
  }
  function netGuestOnlCode() {
    var api = netOnlApi();
    if (!api || !api.state || !api.state.active || api.state.role !== 'guest' || !api.state.code) return '';
    return api.fmt(api.state.code);
  }
  function netGuestConnectionHtml() {
    return netFold('guest-online-connection','Онлайн-подключение','<div id="net-online-guest" style="margin-bottom:8px">' +
      '<div class="fg"><div class="fld full"><label>Код комнаты (онлайн)</label>' + D.inp('net-code', netGuestOnlCode()) + '</div></div>' +
      '<div class="fr" style="gap:6px;margin:6px 0"><button class="btn bg sm" data-a="netonlinejoin">' + ic('up') + ' Войти по коду</button>' +
      '<button class="btn bo sm" data-a="netsay" data-id="guest">Сказать мастеру: привет</button>' +
      '<button class="btn bo sm" data-a="netping" data-id="self">Тест связи</button>' +
      '<button class="btn bo sm" data-a="netdiag" data-id="self">Диагностика MQTT</button></div>' +
      '<div id="net-online-status" class="sub">' + esc(netGuestOnlStatus()) + '</div>' + netSelfTestHtml() + '</div>',!(netOnlApi()&&netOnlApi().state.active)) +
      '<button class="btn bo sm" data-a="netcampaignlist">Мои кампании</button>';
  }
  function netGuestOnlHtml(){return '<div id="net-guest-campaign">'+netGuestCampaignHtml()+'</div>'+(selectedGuestRoom()?'':netGuestConnectionHtml());}
  function hostSection(room,net,tr,section){
    if(section==='members')return '<div class="net-campaign-actions">'+(netNoticeCan(room)?'<button class="btn bg sm" data-a="netnoticeopen" data-id="all">Оповестить всех</button>':'')+'<button class="btn bo sm" data-a="netnoticehistory" data-id="host">История уведомлений'+historyBadge('host',room)+'</button><button class="btn bo sm" data-a="netresourcehistory">Журнал действий'+resourceBadge(room)+'</button>'+battleRequestsButton244(room,false)+'</div><h4>Игроки · <span id="rm-count">'+(room.players||[]).length+'</span></h4><div id="rm-players">'+netRoomPlayersHtml(room)+'</div>';
    if(section==='battle')return battleRequestsButton244(room,false)+'<button class="btn bg net-open-gm" data-a="netgmopen">'+ic('cards')+' Перейти в окно мастера</button>'+battleMasterControls(room);
    if(section==='npc')return npcSection(room);
    if(section==='property'||section==='shop'||section==='transport'||section==='camp')return '<p class="sub">Откройте соответствующий раздел кнопкой навигации. Используется существующее окно кампании.</p>';
    if(section==='notes')return publicHostNotes(room);
    if(section==='chronicle')return publicHostChronicle(room);
    if(section==='rules')return campaignRulesHtml(room);
    var sec=tr==='local'?'<label class="sub"><input type="checkbox" id="rm-stun"'+(room.stun?' checked':'')+'> Использовать STUN</label>'+netHostHtml(net):tr==='cloud'?netCloudHtml():netOnlHostHtml(room);
    return '<div class="fg"><div class="fld full"><label>Ваше имя</label>'+D.inp('net-name',D.profileName())+'</div></div>'+netTrTabsHtml()+'<button class="btn bo sm net-sound-toggle" id="net-notice-sound" data-a="netnoticesound" aria-pressed="'+noticeSound+'">Звуки уведомлений: '+(noticeSound?'вкл.':'выкл.')+'</button>'+sec+
      '<div class="fld"><label>Название кампании</label>'+D.inp('rm-name',room.name||'Партия')+'</div><button class="btn bo sm" data-a="netroomren">Переименовать</button>'+
      netFold(JSON.stringify(['danger',room.id]),'Служебные и опасные действия','<button class="btn bh sm" data-a="netroomclose">Закрыть комнату и отключить</button> <button class="btn bd sm" data-a="netroomdel">Удалить комнату</button>',false);
  }
  function netRoomViewHtml(net,tr){
    var r=netRoomGet(net.state.room);if(!r)return '<p class="sub">Комната не найдена.</p>';if(D.netIsGuest())return '<p>Сначала отключитесь от текущей игровой кампании.</p><button class="btn bo" data-a="netcampaignlist">К списку</button>';
    var key=panelKey('host',r),section=panelChoice(key);
    return '<div class="campaign-panel" data-campaign-panel="'+esc(key)+'" data-section="'+section+'"><div class="campaign-panel-head"><div><b>'+esc(r.name||'Партия')+'</b><small id="rm-connection-summary">'+esc(tr==='online'?netOnlStatusHost():tr==='local'?'Локальная связь':'Облако')+'</small></div><button class="btn bo sm" data-a="netcampaignlist">К списку</button><button class="btn bg sm" data-a="netgmopen">'+ic('cards')+' Бой</button></div>'+panelNav('host',r,key,section)+'<div class="campaign-panel-content">'+hostSection(r,net,tr,section)+'</div></div>';
  }
  function netHostHtml(net) {
    var st = net.state;
    return '<div class="fr" style="gap:6px;flex-wrap:wrap;margin-bottom:8px">' +
      '<button class="btn bo sm" data-a="netinvite">' + ic('share') + ' Новый игрок</button>' +
      '<button class="btn bo sm" data-a="netsay" data-id="host">Сказать всем: привет</button></div>' +
      '<div class="fg"><div class="fld full"><label>Код приглашения</label>' +
      '<textarea id="net-inv" readonly style="min-height:86px;font:11px var(--mo)" placeholder="Нажмите «Новый игрок»">' + esc(st.invite || '') + '</textarea></div></div>' +
      '<div id="net-qr-inv" style="margin:6px 0">' + netQrHtml(st.invite) + '</div>' +
      '<div class="fr" style="gap:6px;margin:6px 0 10px"><button class="btn bo sm" data-a="netcopy" data-id="net-inv">' + ic('copy') + ' Копировать</button></div>' +
      '<div class="fg"><div class="fld full"><label>Ответ игрока</label>' +
      '<textarea id="net-ans" style="min-height:86px;font:11px var(--mo)" placeholder="Вставьте код ответа игрока"></textarea></div></div>' +
      '<div class="fr" style="gap:6px;flex-wrap:wrap;margin:6px 0 10px"><button class="btn bg sm" data-a="netaccept">' + ic('up') + ' Принять</button>' +
      '<button class="btn bo sm" data-a="netscan">' + ic('search') + ' Сканировать ответ игрока</button></div>' +
      '<div id="net-peers">' + netPeersHtml(net) + '</div>';
  }
  function netGuestHtml(net) {
    return netGuestOnlHtml() + netGuestOldHtml(net);
  }
  function netGuestOldHtml(net) {
    var st = net.state;
    return '<div class="fr" style="gap:6px;flex-wrap:wrap;margin-bottom:8px">' +
      '<button class="btn bo sm" data-a="netscan">' + ic('search') + ' Сканировать код комнаты</button>' +
      '<button class="btn bo sm" data-a="netsay" data-id="guest">Сказать мастеру: привет</button></div>' +
      '<div class="fg"><div class="fld full"><label>Код комнаты</label>' +
      '<textarea id="net-in" style="min-height:86px;font:11px var(--mo)" placeholder="Вставьте код приглашения мастера"></textarea></div></div>' +
      '<div class="fr" style="gap:6px;margin:6px 0 10px"><button class="btn bg sm" data-a="netjoin">' + ic('up') + ' Принять код</button></div>' +
      '<div class="fg"><div class="fld full"><label>Код ответа для мастера</label>' +
      '<textarea id="net-out" readonly style="min-height:86px;font:11px var(--mo)" placeholder="Появится после принятия кода">' + esc(st.answer || '') + '</textarea></div></div>' +
      '<div id="net-qr-ans" style="margin:6px 0">' + netQrHtml(st.answer) + '</div>' +
      '<div class="fr" style="gap:6px;margin:6px 0 10px"><button class="btn bo sm" data-a="netcopy" data-id="net-out">' + ic('copy') + ' Копировать</button></div>' +
      '<div id="net-status">' + netStatusHtml(net) + '</div>';
  }
  D.netReadFields = function () {
    var net = window.SW && window.SW.net;
    if (!net) return;
    /* R81-W3: имя хранится в постоянном профиле; сетевое отображаемое имя здесь не перезаписывается */
    var s = document.getElementById('net-stun');
    if (s) net.state.useStun = !!s.checked;
    var r = document.getElementById('rm-stun');
    if (r) {
      net.state.useStun = !!r.checked;
      var room = netRoomGet(net.state.room);
      if (room) room.stun = !!r.checked;
    }
  };
  /* R81: транспортные вкладки (UI-разделение способов подключения) */
  var netTr = 'online';
  function netTrGet() { return netTr === 'local' ? 'local' : (netTr === 'cloud' ? 'cloud' : 'online'); }
  function netSwitch(items,active,prefix,label) {
    return '<div class="net-switch" role="group" aria-label="'+esc(label)+'">'+items.map(function(x){
      return '<button class="net-switch-btn'+(active===x[0]?' on':'')+'" data-a="nettab" data-id="'+prefix+x[0]+'" aria-pressed="'+(active===x[0])+'">'+esc(x[1])+'</button>';
    }).join('')+'</div>';
  }
  function netTrTabsHtml() {
    return netSwitch([['local','Без интернета'],['online','Онлайн'],['cloud','Облако']],netTrGet(),'tr:','Способ подключения');
  }
  /* b266: entirely local demonstration; never changes D.S or the real network.
     One fixture per tab, no real provider login/endpoint/credentials. */
  var cloudDemo266 = D.createCloudDemo266 ? D.createCloudDemo266() : null;
  var cloudProvider266='yandex',cloudSetup266=false,cloudHostError266='',cloudInput266='',cloudTimer266=null;
  var cloudStatus266={idle:'Не настроено',connected:'Подключено',offline:'Нет связи',disconnected:'Отключено',
    preview:'Проверьте приглашение',pending:'Ожидание подтверждения…',error:'Ошибка',expired:'Срок истёк',revoked:'Приглашение отозвано',reused:'Код уже использован'};
  var cloudErr266={invalid:'Неверный формат. Введите только код облачного демо, не ссылку и не код другого режима.',
    unknown:'Приглашение не найдено в этой вкладке или не подходит к демо-кампании.',
    expired:'Срок приглашения истёк. Попросите новое демо-приглашение.',
    revoked:'Приглашение отозвано. Попросите новое демо-приглашение.',
    reused:'Код уже использован. Попросите новый код.',
    offline:'Нет связи с локальным демо. Восстановите демо-связь и повторите.',
    already:'Сначала отключитесь от текущего демо.',pending:'Подтверждение уже выполняется.',
    limit:'Лимит демо-кодов исчерпан. Обновите страницу для нового демо.',random:'Не удалось создать демо-код в этом браузере.'};
  function cloudButton266(a,t,id,primary){
    return '<button class="btn '+(primary?'bg':'bo')+' sm" data-a="'+a+'"'+(id?' data-id="'+id+'"':'')+'>'+esc(t)+'</button>';
  }
  function cloudInfo266(inv){
    return '<div class="net-campaign-hero"><b>'+esc(inv.campaign)+'</b><p class="sub">Провайдер: Yandex Cloud (демо) · Роль: игрок<br>Действует до '+esc(new Date(inv.expires).toLocaleTimeString('ru-RU'))+'</p></div>';
  }
  function cloudStatusHtml266(role,state){
    return '<p class="cloud266-status" role="status" aria-live="polite"><b>Демо: '+esc(cloudStatus266[state]||'Не настроено')+'</b></p>';
  }
  function cloudHeader266(){
    return '<p class="sub cloud266-warning"><b>Облако пока не настроено.</b> Реальное подключение недоступно. Демо работает только в этой вкладке, без интернета, не изменяет кампании и персонажей.</p>';
  }
  /* b276: isolated local financial demo. Lazy client-only ESM, no provider requests.
     Mount in the current panel without replacing the QR/code input or another role. */
  var cloudFinance276Promise=null,cloudFinance276Dispose=null;
  function cloudFinance276Unmount(){if(cloudFinance276Dispose){cloudFinance276Dispose();cloudFinance276Dispose=null;}}
  function cloudFinance276Placeholder(role){
    return '<div id="cloud-finance276" data-finance-role="'+role+'"><p class="sub">Демо финансового контроля загружается…</p></div>';
  }
  function cloudFinance276Mount(){
    var el=document.getElementById('cloud-finance276');
    if(!el||netTrGet()!=='cloud')return;
    var role=el.dataset.financeRole;
    function active(){
      var net=window.SW&&window.SW.net;
      return document.getElementById('cloud-finance276')===el&&netTrGet()==='cloud'&&net&&
        ((role==='master'&&net.state.tab==='host'&&cloudProvider266==='yandex')||(role==='player'&&net.state.tab==='guest'));
    }
    if(!active())return;
    if(!cloudFinance276Promise)cloudFinance276Promise=import('./cloud/financial-demo.mjs').catch(function(){cloudFinance276Promise=null;return null;});
    cloudFinance276Promise.then(function(mod){
      if(!active())return;
      if(!mod){el.textContent='Демо финансового контроля недоступно. Реальное облако не подключено.';return;}
      var storage=null;try{storage=window.sessionStorage;}catch(e){}
      cloudFinance276Unmount();cloudFinance276Dispose=mod.mountFinancialDemo(el,role,active,{storage:storage,now:function(){return Date.now();}})||null;
    });
  }
  /* b278: separate fixture-only local setup wizard, GM role only. */
  var cloudWizard278Promise=null,cloudWizard278Dispose=null;
  function cloudWizard278Unmount(){if(cloudWizard278Dispose){cloudWizard278Dispose();cloudWizard278Dispose=null;}}
  function cloudWizard278Mount(){
    var el=document.getElementById('cloud-wizard278');
    if(!el)return;
    function active(){var net=window.SW&&window.SW.net;return document.getElementById('cloud-wizard278')===el&&netTrGet()==='cloud'&&net&&net.state.tab==='host'&&cloudProvider266==='yandex'&&cloudSetup266;}
    if(!active())return;
    if(!cloudWizard278Promise)cloudWizard278Promise=import('./cloud/provisioning-wizard.mjs').catch(function(){cloudWizard278Promise=null;return null;});
    cloudWizard278Promise.then(function(mod){
      if(!active())return;
      if(!mod){el.textContent='Демонстрационный режим. Мастер настройки недоступен.';return;}
      var storage=null;try{storage=window.sessionStorage;}catch(e){}
      cloudWizard278Unmount();cloudWizard278Dispose=mod.mountProvisioningWizard(el,active,{storage:storage,now:function(){return Date.now();}})||null;
    });
  }
  function netCloudHtml(){
    if(!cloudDemo266)return cloudHeader266()+'<p class="sub">Модуль демо недоступен. Обновите приложение.</p>';
    var v=cloudDemo266.view(),inv=v.latest;
    var providers='<div class="net-switch cloud266-providers" role="group" aria-label="Облачный провайдер">'+
      '<button class="net-switch-btn'+(cloudProvider266==='yandex'?' on':'')+'" aria-pressed="'+(cloudProvider266==='yandex')+'" data-a="cloudprovider266" data-id="yandex">Yandex Cloud<br><small>Основной</small></button>'+
      '<button class="net-switch-btn'+(cloudProvider266==='cloudflare'?' on':'')+'" aria-pressed="'+(cloudProvider266==='cloudflare')+'" data-a="cloudprovider266" data-id="cloudflare">Cloudflare<br><small>В будущем</small></button></div>';
    var setup=cloudProvider266==='cloudflare'?'<p class="sub">Cloudflare пока недоступен. Поддержка запланирована.</p>':
      '<div class="net-campaign-actions">'+cloudButton266('cloudsetup266','Настроить облако',null,true)+'</div>'+
      (cloudSetup266?'<div id="cloud-wizard278"><p class="sub">Демонстрационный режим. Мастер настройки загружается…</p></div>':'');
    var demo='<section class="cloud266-card"><h4>Локальное демо мастера · Yandex Cloud</h4>'+cloudStatusHtml266('host',v.host)+
      '<div class="net-campaign-actions">'+(!v.active?cloudButton266('cloudstart266','Запустить демо',null,true):
      cloudButton266('cloudoffline266',v.online?'Пауза демо-связи':'Восстановить демо-связь')+cloudButton266('cloudstop266','Отключить демо'))+'</div>'+
      (v.active&&v.online?'<div class="net-campaign-actions">'+cloudButton266('cloudissue266','Создать демо-приглашение',null,true)+'</div>':'')+
      (cloudHostError266?'<p role="alert" class="sub">'+esc(cloudErr266[cloudHostError266]||'Ошибка демо')+'</p>':'');
    if(inv)demo+=cloudInfo266(inv)+'<p class="sub">Код: '+esc(inv.status==='available'?'готов к использованию':cloudStatus266[inv.status]||inv.status)+'</p>'+
      (inv.status==='available'?'<textarea id="cloud-invite266" class="cloud266-code" readonly aria-label="Демо-приглашение">'+esc(inv.code)+'</textarea>'+netQrHtml(inv.code)+
        '<div class="net-campaign-actions">'+cloudButton266('netcopy','Копировать код','cloud-invite266')+cloudButton266('cloudrevoke266','Отозвать')+cloudButton266('nettab','Я игрок','guest',true)+'</div>':
        inv.status==='reused'?'<div class="net-campaign-actions">'+cloudButton266('cloudrevoke266','Отозвать демо-сессию')+'</div>':'');
    demo+='<p class="sub">Для проверки скопируйте код, переключитесь на «Я игрок» в этой же вкладке и подтвердите вход. Код действует 2 минуты и используется один раз.</p></section>';
    return cloudHeader266()+providers+setup+(cloudProvider266==='yandex'?cloudFinance276Placeholder('master'):'')+demo;
  }
  function cloudGuestHtml266(){
    if(!cloudDemo266)return cloudHeader266()+'<p class="sub">Модуль демо недоступен. Обновите приложение.</p>';
    var v=cloudDemo266.view(),error=v.error;
    var h=cloudHeader266()+'<section class="cloud266-card"><h4>Подключение игрока</h4><p class="sub">Аккаунт Yandex Cloud или Cloudflare игроку не нужен. Получите приглашение от мастера. Здесь доступны только тестовые приглашения этой вкладки.</p>'+cloudStatusHtml266('guest',v.guest);
    if(error)h+='<p role="alert" class="sub">'+esc(cloudErr266[error]||'Ошибка демо')+'</p>';
    if(v.joined) h+='<div class="net-campaign-hero"><b>'+esc(v.joined.campaign)+'</b><p class="sub">Вымышленный игрок · ваши персонажи не привязаны к демо.</p></div>'+
      '<div class="net-campaign-actions">'+cloudButton266('cloudleave266','Выйти из демо')+(v.guest==='offline'?cloudButton266('cloudresume266','Повторить связь',null,true):'')+'</div>';
    else if(v.preview)h+=cloudInfo266(v.preview)+'<p class="sub">Присоединиться только к локальному демо?</p><div class="net-campaign-actions">'+
      (v.guest!=='pending'?cloudButton266('cloudconfirm266',v.guest==='offline'?'Повторить':'Подтвердить',null,true):'')+cloudButton266('cloudcancel266','Отмена')+'</div>';
    else h+='<label for="cloud-code266">Код приглашения</label><textarea id="cloud-code266" class="cloud266-code" maxlength="128" placeholder="SWCLOUD1:DEMO:…" autocomplete="off">'+esc(cloudInput266)+'</textarea>'+
      '<div class="net-campaign-actions">'+cloudButton266('cloudpreview266','Проверить код',null,true)+(scanReady()?cloudButton266('netscan','Сканировать QR','cloud'):'')+cloudButton266('cloudcancel266','Очистить')+'</div>'+
      (scanReady()?'':'<p class="sub">Камера недоступна. Введите код вручную.</p>')+
      '<div class="net-campaign-actions">'+cloudButton266('nettab','К мастеру / создать демо','host')+'</div>';
    return h+'</section>'+cloudFinance276Placeholder('player');
  }
  function cloudViewRefresh266(){
    // Timer only updates the open Cloud panel, never opens a modal or alters another transport.
    var e=document.getElementById('cloud266-panel');
    if(netTrGet()==='cloud'&&e){var active=document.activeElement;if(active&&active.id==='cloud-code266'){cloudInput266=String(active.value||'').slice(0,128);return;}D.netModal();}
  }
  function cloudGuard266(){return netTrGet()==='cloud'&&!!cloudDemo266;}
  function cloudScheduleExpiry266(){
    if(cloudTimer266!==null)clearTimeout(cloudTimer266);
    var v=cloudDemo266.view(),inv=v.latest;
    if(inv&&inv.status==='available')cloudTimer266=setTimeout(function(){cloudTimer266=null;cloudViewRefresh266();},Math.max(1,inv.expires-Date.now()+10));
  }
  D.cloudAcceptCode266=function(text){
    if(!cloudDemo266){D.toast('Модуль облачного демо недоступен','err');return;}
    var net=window.SW&&window.SW.net;if(!net)return;
    netTr='cloud';net.state.tab='guest';
    cloudInput266=typeof text==='string'&&text.length<=128?text.trim():'';
    var r=cloudDemo266.inspect(cloudInput266);
    if(r.reason==='already')D.toast(cloudErr266.already,'i');
    D.netModal();
  };
  A.cloudprovider266=function(id){if(!cloudGuard266()||(id!=='yandex'&&id!=='cloudflare'))return;cloudProvider266=id;cloudSetup266=false;D.netModal();};
  A.cloudsetup266=function(){if(!cloudGuard266()||cloudProvider266!=='yandex')return;cloudSetup266=!cloudSetup266;D.netModal();};
  A.cloudstart266=function(){if(!cloudGuard266())return;cloudHostError266='';cloudDemo266.start();D.netModal();};
  A.cloudstop266=function(){if(!cloudGuard266())return;cloudDemo266.stop();cloudHostError266='';cloudInput266='';cloudScheduleExpiry266();D.netModal();};
  A.cloudoffline266=function(){if(!cloudGuard266())return;cloudDemo266.setOnline(!cloudDemo266.view().online);D.netModal();};
  A.cloudissue266=function(){if(!cloudGuard266())return;var r=cloudDemo266.issue();cloudHostError266=r.ok?'':r.reason;cloudScheduleExpiry266();D.netModal();};
  A.cloudrevoke266=function(){if(!cloudGuard266())return;cloudDemo266.revoke();cloudScheduleExpiry266();D.netModal();};
  A.cloudpreview266=function(){if(!cloudGuard266())return;D.cloudAcceptCode266(D.val('cloud-code266'));};
  A.cloudconfirm266=function(){
    if(!cloudGuard266())return;
    var r=cloudDemo266.begin();D.netModal();
    if(r.ok)setTimeout(function(){if(!cloudGuard266()||!document.getElementById('cloud266-panel')||window.SW.net.state.tab!=='guest'){cloudDemo266.cancelPending();return;}cloudDemo266.finish(r.id);cloudViewRefresh266();},300);
  };
  A.cloudcancel266=function(){if(!cloudGuard266())return;cloudDemo266.cancel();cloudInput266='';D.netModal();};
  A.cloudleave266=function(){if(!cloudGuard266())return;cloudDemo266.disconnect();cloudInput266='';D.netModal();};
  A.cloudresume266=function(){if(!cloudGuard266())return;cloudDemo266.resume();D.netModal();};
  A.cloudscanback266=function(){D.qrScanStop();if(cloudGuard266())D.netModal();};
  D.cloudClose266=function(){cloudWizard278Unmount();cloudFinance276Unmount();if(!cloudDemo266)return;if(document.getElementById('cloud266-panel')||SCAN.target==='cloud'){cloudDemo266.cancelPending();D.qrScanStop();}};
  function netLocalBodyHtml(net, tab) {
    var st = net.state;
    var stun = '<label class="sub" style="display:flex;gap:6px;align-items:center;margin:6px 0 8px">' +
      '<input type="checkbox" id="net-stun"' + (st.useStun ? ' checked' : '') + '> Использовать STUN (нужен интернет)</label>';
    if (tab === 'guest') return stun + netGuestOldHtml(net);
    if (tab === 'host') return stun + netHostHtml(net);
    return !netRoomsList && netRoomGet(st.room) ? netRoomViewHtml(net, 'local') : netRoomsTabHtml(net);
  }
  function netOnlBodyHtml(net, tab) {
    if (tab === 'guest') return netGuestOnlHtml();
    var room = netRoomGet(net.state.room);
    if (!room || (tab === 'rooms' && netRoomsList)) return netRoomsTabHtml(net);
    return tab === 'host' ? netOnlHostHtml(room) : netRoomViewHtml(net, 'online');
  }
  function netCloudBodyHtml(net, tab) {
    return '<div id="cloud266-panel">'+(tab==='guest'?cloudGuestHtml266():tab==='host'?netCloudHtml():cloudHeader266()+'<p class="sub">Облачных кампаний пока нет. Существующие комнаты доступны во вкладках «Онлайн» и «Без интернета».</p>'+cloudButton266('nettab','Я мастер','host')+cloudButton266('nettab','Я игрок','guest',true))+'</div>';
  }
  D.netModal = function (restoreScroll) {
    cloudWizard278Unmount();cloudFinance276Unmount();
    var old=netRootBody(),previous=rememberCampaignPanel(old),scroll=typeof restoreScroll==='number'?restoreScroll:old?old.scrollTop:0;
    netParent=null;
    var net = window.SW && window.SW.net;
    if (!net) return;
    var st = net.state, tab = st.tab === 'guest' ? 'guest' : (st.tab === 'rooms' ? 'rooms' : 'host');
    var tr = netTrGet();
    var compact=tr!=='cloud'&&(tab==='rooms'&&!netRoomsList&&!!netRoomGet(st.room)||tab==='guest'&&tr==='online'&&!!selectedGuestRoom());
    var body = (compact?'':(tr==='cloud'?'':'<div class="fg"><div class="fld full"><label>Ваше имя</label>' + D.inp('net-name', D.profileName()) + '</div></div>' +
      '<button class="btn bo sm net-sound-toggle" id="net-notice-sound" data-a="netnoticesound" aria-pressed="'+noticeSound+'">Звуки уведомлений: '+(noticeSound?'вкл.':'выкл.')+'</button>')+
      netTrTabsHtml() +
      netSwitch([['host','Я мастер'],['guest','Я игрок'],['rooms','Комнаты']],tab,'','Роль')) +
      (tr === 'local' ? netLocalBodyHtml(net, tab) : tr === 'cloud' ? netCloudBodyHtml(net, tab) : netOnlBodyHtml(net, tab));
    if (tr === 'local'&&!compact) body += '<p class="sub" style="margin-top:8px">Не подключается? На компьютере разрешите браузер в брандмауэре Windows для общедоступных сетей или раздайте Wi-Fi с телефона мастера.</p>';
    D.modal(D.mh('Сетевая игра', body,
      (compact||tr==='cloud'?'':'<button class="btn bd" data-a="netoff">' + ic('x') + ' Отключить</button>') +
      '<button class="btn bg" data-a="mclose">Готово</button>').replace('<div class="mb">','<div class="mb" data-net-root="1">'));
    var root=netRootBody(),panel=root&&root.querySelector('[data-campaign-panel]');if(root){if(panel&&typeof restoreScroll!=='number'&&(!previous||previous.key!==panel.dataset.campaignPanel||previous.section!==panel.dataset.section))scroll=panelState(panel.dataset.campaignPanel).scroll[panel.dataset.section]||0;root.scrollTop=scroll;restorePanelNav(root);}
    if(tr==='cloud'){cloudWizard278Mount();cloudFinance276Mount();}
  };
  function updateCampaign(id, html) {
    var el = document.getElementById(id);
    if (el && el._netHtml !== html) {
      if(id==='net-guest-campaign'&&document.activeElement&&el.contains(document.activeElement)&&document.activeElement.matches('input,textarea,select'))return;
      var oldPick=id==='net-profile-live'&&el.querySelector('.power-picker[open]'),oldScroll=oldPick&&oldPick.querySelector('.power-pick-scroll'),y=oldScroll?oldScroll.scrollTop:0;
      el.innerHTML = html; el._netHtml = html;
      var pick=oldPick&&el.querySelector('.power-picker');if(pick){pick.open=true;pick.querySelector('.power-pick-scroll').scrollTop=y;}
    }
  }
  D.netRefresh = function () {
    scheduleReactions();
    var net = window.SW && window.SW.net;
    if (!net) return;
    var scrollRoot=netRootBody(),scrollTop=scrollRoot?scrollRoot.scrollTop:0,oldNav=scrollRoot&&scrollRoot.querySelector('.campaign-panel-nav');if(oldNav){var pk=oldNav.closest('[data-campaign-panel]').dataset.campaignPanel;panelState(pk).nav=oldNav.scrollLeft;}
    var inv = document.getElementById('net-inv'); if (inv) inv.value = net.state.invite || '';
    var out = document.getElementById('net-out'); if (out) out.value = net.state.answer || '';
    var peers = document.getElementById('net-peers'); if (peers) peers.innerHTML = netPeersHtml(net);
    var status = document.getElementById('net-status'); if (status) status.innerHTML = netStatusHtml(net);
    var qi = document.getElementById('net-qr-inv'); if (qi) qi.innerHTML = netQrHtml(net.state.invite);
    var qa = document.getElementById('net-qr-ans'); if (qa) qa.innerHTML = netQrHtml(net.state.answer);
    var hs = document.getElementById('rm-online-status'); if (hs) hs.textContent = netOnlStatusHost();
    var cs = document.getElementById('rm-connection-summary'); if(cs&&netTrGet()==='online')cs.textContent=netOnlStatusHost();
    var cnt=document.getElementById('rm-count'), cr=netRoomGet(net.state.room);if(cnt && cr)cnt.textContent=(cr.players||[]).length;
    var gs = document.getElementById('net-online-status'); if (gs) gs.textContent = netGuestOnlStatus();
    document.querySelectorAll('[data-damage-room]').forEach(function(el){var r=netRoomGet(el.dataset.damageRoom);if(r){var h=damageMasterHtml(r);if(el._netHtml!==h){el.innerHTML=h;el._netHtml=h;}}});
    var gmWrap=document.querySelector('.gmwrap[data-gm-role]'),guest=D.netIsGuest();if(D.ui.v==='gm'&&gmWrap&&gmWrap.dataset.gmRole!==(guest?'guest':'master'))D.render();
    var nav=document.querySelector('[data-a="go"][data-v="gm"] span');if(nav)nav.textContent=guest?'Порядок хода':'Мастер';
    var peaceBlock=document.querySelector('[data-battle-block248]');
    if(peaceBlock&&D.ui.v==='editor'&&D.cur()&&D.pcBattleState248&&peaceBlock.dataset.battleBlock248!==D.pcBattleState248(D.cur()))D.render(true);
    var personal=document.getElementById('net-personal-combat');if(personal){var c=D.cur(),h=D.netCombatControlHtml(c,true);if(h!==null){updateCampaign('net-personal-combat',h);if(document.getElementById('net-personal-leave215'))updateCampaign('net-personal-leave215',D.netCombatLeaveHtml(c));}else if(!document.getElementById('md').innerHTML||document.getElementById('md').hidden)D.render(true);}
    var prompt=document.getElementById('combat-card-prompt');if(prompt){var cs=D.netMemoCardState(D.cur());if(cs){updateCampaign('combat-card-prompt',cs.html);var memo=prompt.closest('[data-layout-id="combat-memo"]');if(memo)memo.dataset.cardNeeded=cs.needed?'1':'0';var dock=document.querySelector('[data-dock-btn="combat-memo"]');if(dock)dock.classList.toggle('card-needed',cs.needed);}}
    if(document.getElementById('gm-guest-order'))updateCampaign('gm-guest-order',battleGuestHtml(activeGuestRoom()));
    if(document.getElementById('gm-guest-roster'))updateCampaign('gm-guest-roster',D.netGuestGmRosterHtml());
    if(document.getElementById('net-my-allies'))updateCampaign('net-my-allies',allyGuestHtml(guestBattleRow(allyGuestCode)));
    if(document.getElementById('combat-allies-live250'))updateCampaign('combat-allies-live250',D.netSheetAllies250(D.cur()));
    document.querySelectorAll('[data-sheet-summon250]').forEach(el=>{var c=D.cur(),s=c&&(c.summoned||[]).find(x=>x.id===el.dataset.sheetSummon250);if(!s)return;var html=D.netSummonControl250(c,s);if(el._netHtml!==html){el.innerHTML=html;el._netHtml=html;}});
    if(document.getElementById('net-profile-live')&&profileCompose){var pr=netRoomGet(profileCompose.roomId),pp=pr&&(pr.players||[]).find(function(x){return x&&x.did===profileCompose.did;});if(pp)updateCampaign('net-profile-live',netProfileHtml(pr,pp));else updateCampaign('net-profile-live','<p class="sub">Игрок больше не в кампании.</p>');}
    if(document.getElementById('net-resource-history') && cr)updateCampaign('net-resource-history',resourceHistory(cr));
    var nh=document.getElementById('net-notice-history');
    if(nh){var nc=nh.dataset.noticeCode,nr=nc==='host'&&netRoomGet(net.state.room),na=netOnlApi(),rows=visibleNotices(nr?'host':'guest',nr||netCampaignRow(nc),noticeHistoryIds);rows.forEach(function(n){noticeHistoryIds.add(n.id);});
      markNoticeSeen(nr?'host':'guest',nr||netCampaignRow(nc),rows);updateCampaign('net-notice-history',noticeHistoryHtml(rows,!!nr));}
    if (document.getElementById('rm-guest-list')) updateCampaign('rm-guest-list', netCampaignGuestsHtml());
    if (document.getElementById('rm-list')) updateCampaign('rm-list', netRoomsHtml(net));
    if (document.getElementById('net-guest-campaign')) {var wasGuest=!!document.querySelector('#net-guest-campaign [data-campaign-panel]');updateCampaign('net-guest-campaign', netGuestCampaignHtml());if(wasGuest&&!selectedGuestRoom()){D.netModal();return;}}
    if (document.getElementById('gm-network-roster')) updateCampaign('gm-network-roster', D.netGmRosterHtml());
    var activeRoom=!guest&&roundRoom(),orderSig=activeRoom&&activeRoom.battleRound?JSON.stringify([activeRoom.battleRound.rev,roundRows(activeRoom).map(function(e){return [e.id,e.dead];})]):'';
    if(!guest&&D.ui.v==='gm'&&D.ui.gmTab==='combat'&&orderSig&&D.ui.netOrderSig!==orderSig){D.ui.netOrderSig=orderSig;D.render(true);}
    if (!guest && D.ui.v==='gm' && D.ui.gmTab==='combat') (D.S.gm.combat||[]).forEach(function(e,i){
      if(!e.netRef)return;
      var info=D.netBattleInfo(e);if(info)e.name=info.player.heroName;
      const protection=document.querySelector('[data-gcard="'+e.id+'"] .battle-protection266');
      const protectionHtml=D.protectionOrderButton266(e)+D.mobilityOrderHtml266(D.mobilityOrder266(e),e.id);
      if(protection&&protection.innerHTML!==protectionHtml)protection.innerHTML=protectionHtml;
      var el=document.querySelector('[data-gcard="'+e.id+'"] .net-battle-live');
      var memo=document.querySelector('[data-gcard="'+e.id+'"] .order-memo265'),memoHtml=D.orderMemoButton265(e);if(memo&&memo.outerHTML!==memoHtml)memo.outerHTML=memoHtml;
      if(el && D.netBattleBody&&!(document.activeElement&&el.contains(document.activeElement)&&document.activeElement.matches('.net-dmg-u,.net-dmg-ap'))){var html=D.netBattleBody(e);if(el.innerHTML!==html)el.innerHTML=html;}
      var mini=document.querySelector('[data-gcard="'+e.id+'"] .net-battle-mini');if(mini&&D.netBattleMini){var mh=D.netBattleMini(e,true);if(mini.innerHTML!==mh)mini.innerHTML=mh;}
      var name=document.querySelector('[data-gcard="'+e.id+'"] .gname');if(name && name.textContent!==e.name)name.textContent=e.name;
    });
    if (document.getElementById('rm-players')) {
      var rr = netRoomGet(net.state.room); if (rr) updateCampaign('rm-players', netRoomPlayersHtml(rr));
    }
    if(!guest&&cr){if(D.netDamageToastScan)D.netDamageToastScan(cr);if(D.partyRequestScan)D.partyRequestScan(cr);}
    refreshBattleRequests244();scanAttackNotices244();scanShockNotices260();D.refreshMemo265();
    if(D.refreshCampaignFolders)D.refreshCampaignFolders();if(D.refreshPublicPanels)D.refreshPublicPanels();if(D.publicRetryPending)D.publicRetryPending();
    if(scrollRoot){scrollRoot.scrollTop=scrollTop;if(oldNav!==scrollRoot.querySelector('.campaign-panel-nav'))restorePanelNav(scrollRoot);var p=scrollRoot.querySelector('[data-campaign-panel]');if(p){var host=p.dataset.campaignPanel.startsWith('host:'),r=host?cr:selectedGuestRoom();if(r){var role=host?'host':'guest',counts=pendingCounts(role,r);Object.keys(counts).forEach(function(k){var e=p.querySelector('[data-campaign-badge="'+k+'"]');if(e){e.textContent=counts[k];e.hidden=!counts[k]&&k!=='members';}});var n=p.querySelector('[data-campaign-history="notices"]'),rs=p.querySelector('[data-campaign-history="resources"]'),rc=p.querySelector('#rm-count'),stats=noticeStats(role,r);if(n)n.textContent=' · Непрочитано: '+stats.unread+' · Ожидают доставки: '+stats.outgoing;if(rs&&host)rs.textContent=' · Ожидают: '+(r.resourceOutbox||[]).filter(function(x){return !x.result;}).length;if(rc)rc.textContent=counts.members;}}}

  };
  /* R120: сетевой код из QR-сканера (SWNET1:O:… / SWNET1:A:…) */
  D.netOnScan = function (data) {
    var net = window.SW && window.SW.net;
    var s = String(data || '');
    if (!net || s.indexOf('SWNET1:') !== 0) return;
    if (s.indexOf('SWNET1:O:') === 0) {
      net.state.tab = 'guest';
      netTr = 'local';
      D.toast('Готовим ответ…', 'ok');
      net.guestJoin(s);
    } else if (s.indexOf('SWNET1:A:') === 0) {
      net.state.tab = 'host';
      netTr = 'local';
      net.hostAccept(s);
    } else return;
    setTimeout(function () { A.netopen(); }, 60);
  };
  function netOnlBind() {
    var net = window.SW && window.SW.net;
    if (!net) return;
    if (net.onchange.indexOf(D.netRefresh) < 0) net.onchange.push(D.netRefresh);
    if (net.onchange.indexOf(D.netOnChange) < 0) net.onchange.push(D.netOnChange);
    if (Array.isArray(net.onhello) && net.onhello.indexOf(netRoomOnHello) < 0) net.onhello.push(netRoomOnHello);
  }
  /* R81-W2: активная хост-сессия онлайн несовместима с другим залом */
  function netRoomHostLocked(roomId) {
    var net = window.SW && window.SW.net, api = netOnlApi();
    if (!net || !api || !api.state || !api.state.active) return false;
    return api.state.role !== 'host' || net.state.room !== roomId;
  }
  /* R81-W2: восстановление сохранённой онлайн-сессии при запуске; модал не открывается */
  D.netInitialize = function () {
    var net = window.SW && window.SW.net, api = netOnlApi();
    if (!net || !api || typeof api.sessionRead !== 'function') return;
    netOnlBind();installCampaignConfirm();
    if(D.refreshCampaignFolders)D.refreshCampaignFolders();
    var rec = api.sessionRead();
    if (!rec || !netOnlReady()) return;
    if (rec.role === 'guest') {
      net.state.role = 'guest';
      net.state.tab = 'guest';
      net.state.room = '';
      net.state.name = D.profileDisplayName('guest');
      netTr = 'online';
      api.guestJoin(rec.code, net.state.name);
      return;
    }
    if (rec.role === 'host') {
      var room = netRoomGet(rec.roomId);
      if (!room || room.online === false || api.norm(String(room.code || '')) !== rec.code) { api.sessionClear(); return; }
      net.state.role = 'host';
      net.state.tab = 'rooms';
      net.state.room = room.id;
      net.state.useStun = !!room.stun;
      net.state.name = D.profileDisplayName('host');
      netTr = 'online';
      netRulesEnsure(room);
      api.hostOpen(rec.code);
      return;
    }
    api.sessionClear();
  };
  A.netopen = function () {
    var net = window.SW && window.SW.net;
    if (!net || !net.supported) { D.toast('Браузер не поддерживает сетевую связь', 'err'); return; }
    netOnlBind();
    D.netModal();
  };
  A.nettab = function (id) {
    var net = window.SW && window.SW.net;
    if (!net) return;
    D.netReadFields();
    var s = String(id || '');
    if (s.indexOf('tr:') === 0) {
      if(netTrGet()==='cloud'&&s!=='tr:cloud'&&cloudDemo266)cloudDemo266.cancelPending();
      netTr = s === 'tr:local' ? 'local' : (s === 'tr:cloud' ? 'cloud' : 'online');
      D.netModal();
      return;
    }
    if(netTrGet()==='cloud'&&cloudDemo266&&id!=='guest'&&cloudDemo266.view().guest==='pending')cloudDemo266.cancelPending();
    net.state.tab = id === 'guest' ? 'guest' : (id === 'rooms' ? 'rooms' : 'host');
    D.netModal();
  };
  A.netinvite = function () {
    var net = window.SW && window.SW.net;
    if (!net) return;
    D.netReadFields();
    net.hostInvite();
  };
  A.netaccept = function () {
    var net = window.SW && window.SW.net;
    if (!net) return;
    D.netReadFields();
    if (net.hostAccept(D.val('net-ans'))) { var ta = document.getElementById('net-ans'); if (ta) ta.value = ''; }
  };
  A.netjoin = function () {
    var net = window.SW && window.SW.net;
    if (!net) return;
    D.netReadFields();
    if (net.guestJoin(D.val('net-in'))) { var ta = document.getElementById('net-in'); if (ta) ta.value = ''; }
  };
  /* R126: онлайн-режим — код комнаты, переключатель, вход игрока по коду */
  A.netcodecopy = function () {
    var net = window.SW && window.SW.net;
    if (!net) return;
    var room = netRoomGet(net.state.room);
    if (!room) return;
    var api = netOnlApi();
    var code = api ? api.fmt(netRoomCode(room)) : netRoomCode(room);
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(code).then(function () { D.toast('Код скопирован: ' + code, 'ok'); }, function () { D.toast('Код: ' + code, 'i'); });
      } else D.toast('Код: ' + code, 'i');
    } catch (e) { D.toast('Код: ' + code, 'i'); }
  };
  A.netonlinetoggle = function (id, el) {
    var net = window.SW && window.SW.net;
    if (!net) return;
    D.netReadFields();
    var room = netRoomGet(net.state.room);
    if (!room) return;
    var v = (el && el.checked !== undefined) ? !!el.checked : (room.online === false);
    room.online = v;
    try { D.save(); } catch (e) { }
    var api = netOnlApi();
    if (api) { if (v) { if (netOnlReady()) api.hostOpen(netRoomCode(room)); else D.toast('Онлайн-режим недоступен в этом браузере', 'err'); } else api.stop(); }
    D.netModal();
  };
  A.netcampaignlist = function () {
    var net = window.SW && window.SW.net;
    if (!net) return;
    D.netReadFields();
    netSelectedGuest='';netRoomsList = true;
    net.state.tab = 'rooms';
    D.netModal();
  };
  function netCampaignJoin(code) {
    var net = window.SW && window.SW.net, api = netOnlApi();
    if (!net || !api) return false;
    code = api.norm(code);
    if (api.state.active && (api.state.role !== 'guest' || api.state.code !== code)) {
      D.toast('Сначала отключите текущее сетевое подключение', 'i'); return false;
    }
    if (!api.guestJoin(code, D.profileDisplayName('guest'))) return false;
    netSelectedGuest=code;net.state.tab = 'guest'; netTr = 'online';
    return true;
  }
  A.netcampaignjoin = function (code) {
    var api = netOnlApi();
    if (!api || netTrGet() !== 'online' || !api.campaigns().some(function (r) { return r.code === code; })) return;
    if (netCampaignJoin(code)) D.netModal();
  };
  A.netheropicker = function (code) {
    var r = netCampaignRow(code);
    if (!netHeroFresh(r) || D.campaignHero(r)) { D.toast('Получите правила или отвяжите текущего героя', 'i'); return; }
    var rows = D.S.chars.map(function (c) {
      var allowed = D.campaignHeroEligible(c,r), reason = allowed ? 'Подходит' :
        (c.campaign && c.campaign.key)||c.hostCampaign||D.localCampaignRooms(c).length ? 'Уже в кампании' : !c.rulesSig ? 'Нет отпечатка правил' : 'Другие правила';
      return '<div class="net-hero-option"><b>' + esc(c.name || 'Без имени') + '</b><span class="sub">' + esc(reason) + '</span>' +
        (allowed ? '<button class="btn bo sm" data-a="netherobind" data-id="' + esc(code) + '" data-hero="' + esc(c.id) + '">Выбрать</button>' : '') + '</div>';
    }).join('');
    netSubModal(D.mh('Персонаж · ' + r.name,
      '<div class="net-campaign-card">' + netRulesSummary(r.rulesData) +
      '<div class="net-campaign-actions"><button class="btn bg" data-a="netheronew" data-id="' + esc(code) + '">Создать нового</button></div></div>' +
      '<h4>Существующие персонажи</h4><div class="net-hero-options">' + (rows || '<p class="sub">Пока нет персонажей.</p>') + '</div>',
      '<button class="btn bo" data-a="netcampaignlist">К кампаниям</button>'));
  };
  function netBindHero(code,c,create) {
    var r = netCampaignRow(code);
    if (!netHeroFresh(r) || D.campaignHero(r)) { D.toast('Кампания недоступна или персонаж уже выбран', 'err'); return; }
    if (create) { c = D.mk(); c.rulesSig = r.rulesData.sig; }
    if (!D.bindCampaignHero(c,r)) { D.toast('Персонаж не подходит по правилам или уже привязан', 'err'); return; }
    if (create) D.S.chars.unshift(c);
    D.save(); D.campaignHeroChanged(); D.mc();
    if (create || !c.locked) D.ui.tab = 'build';
    A.open(c.id);
  }
  A.netherobind = function (code,el) { netBindHero(code, D.get(el && el.dataset.hero), false); };
  A.netheronew = function (code) { netBindHero(code,null,true); };
  A.netheroopen = function (code) {
    var r = netCampaignRow(code), c = D.campaignHero(r);
    if (!c) return;
    rememberCampaignPanel(netRootBody());netParent=null;D.mc(); A.open(c.id);
  };
  A.netheroback = function (id) {
    var c = D.get(id), r = netCampaignByHero(c), api = netOnlApi(), net = D.net;
    if (!r || !api || !net) { D.toast('Приглашение кампании недоступно', 'i'); return; }
    netOnlBind();A.campaignGuestOpen(r.code);
  };
  A.netherounbind = function (code) {
    var r = netCampaignRow(code), c = D.campaignHero(r);
    if (!c) return;
    D.confirmBox('Отвязать персонажа', 'Лист и полученные правила сохранятся на устройстве. После отвязки можно выбрать другого героя.', function () {
      var now = netCampaignRow(code);
      if (D.campaignHero(now) !== c) return;
      D.detachCampaign(c); D.save(); D.campaignHeroChanged();
      if (D.render) D.render(true);
      setTimeout(function () { D.netModal(); }, 0);
    }, function () { setTimeout(function () { D.netModal(); }, 0); }, 'Отвязать');
  };
  A.netcampaignforget = function (code) {
    var api = netOnlApi();
    if (!api || !api.campaigns().some(function (r) { return r.code === code; })) return;
    if (api.state.active && api.state.role === 'guest' && api.state.code === code) {
      D.toast('Сначала отключитесь от этой кампании', 'i'); return;
    }
    D.confirmBox('Убрать кампанию из списка', 'Удалить сохранённое приглашение с этого устройства? Герой останется личной копией с полученными правилами. Для нового входа понадобится код мастера.', function () {
      if (api.state.active && api.state.role === 'guest' && api.state.code === code) return;
      api.forgetCampaign(code);if(netSelectedGuest===code)netSelectedGuest='';
      setTimeout(function () { A.netcampaignlist(); }, 0);
    }, function () { setTimeout(function () { D.netModal(); }, 0); }, 'Убрать');
  };
  A.netonlinejoin = function () {
    var net = window.SW && window.SW.net;
    var api = netOnlApi();
    if (!net || !api) return;
    D.netReadFields();
    var el = document.getElementById('net-code');
    netCampaignJoin(el ? String(el.value || '') : '');
    D.netRefresh();
  };
  A.netonlineon = function () {
    var net = window.SW && window.SW.net;
    if (!net) return;
    D.netReadFields();
    var room = netRoomGet(net.state.room);
    if (!room) { D.toast('Сначала откройте комнату', 'i'); return; }
    room.online = true;
    try { D.save(); } catch (e) { }
    netOnlSync();
    D.netModal();
  };
  /* R127: самотест онлайн-сервиса и отчёт */
  A.netselftest = function () {
    var api = netOnlApi();
    var pre = document.getElementById('net-selftest');
    var btn = document.getElementById('net-selftest-btn');
    if (!api || !api.selfTest) { D.toast('Онлайн-режим недоступен в этом браузере', 'i'); return; }
    if (btn && btn.disabled) return;
    if (btn) btn.disabled = true;
    if (pre) pre.textContent = '';
    try {
      api.selfTest(function (line) {
        if (pre) { pre.textContent += (pre.textContent ? '\n' : '') + line; pre.scrollTop = pre.scrollHeight; }
      }).then(function (lines) {
        if (pre && lines && lines.length) pre.textContent = lines.join('\n');
        if (btn) btn.disabled = false;
      }, function () {
        if (pre) pre.textContent += '\nОшибка самотеста';
        if (btn) btn.disabled = false;
      });
    } catch (e) { if (btn) btn.disabled = false; D.toast('Ошибка самотеста', 'err'); }
  };
  A.netselftestcopy = function () {
    var pre = document.getElementById('net-selftest');
    var txt = pre ? String(pre.textContent || '') : '';
    var bld = String(window.SW_BUILD||window.BUILD||'');
    if (!bld) { var bl = document.getElementById('bldg'); if (bl) { var bm = String(bl.textContent || '').match(/\d+/); if (bm) bld = bm[0]; } }
    if (!bld) bld = '?';
    var full = 'сборка: ' + bld + '\nбраузер: ' + String(navigator.userAgent || '?') + '\n' + (txt || 'Отчёт пуст — сначала запустите проверку');
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(full).then(function () { D.toast('Отчёт скопирован', 'ok'); }, function () { D.toast('Не удалось скопировать отчёт', 'err'); });
      } else D.toast('Не удалось скопировать отчёт', 'err');
    } catch (e) { D.toast('Не удалось скопировать отчёт', 'err'); }
  };
  /* R120: сканирование сетевых кодов камерой */
  A.netscan = function (id) {
    D.netReadFields();
    var cloud=id==='cloud'&&cloudGuard266();
    if(cloud)cloudInput266=String(D.val('cloud-code266')||'').slice(0,128);
    D.qrScanStop();
    SCAN.target=cloud?'cloud':'';
    D.modal('<div class="mh"><h3>Сканировать код</h3><button class="ib" data-a="mclose">' + ic('x') + '</button></div>' +
      '<div class="mb"><p>'+(cloud?'Наведите камеру на QR-код облачного демо. Другие форматы не применяются.':'Наведите камеру на QR-код приглашения или ответа.')+'</p>' +
      '<div id="qr-scan" style="display:none;margin-top:8px">' +
      '<video id="qr-video" playsinline muted style="display:block;width:100%;max-width:320px;background:#000;border-radius:8px"></video>' +
      '<p id="qr-scan-msg" class="sub" style="display:none;margin-top:6px"></p></div></div>' +
      '<div class="mf"><button class="btn bh" data-a="'+(cloud?'cloudscanback266':'mclose')+'">Отмена</button></div>');
    scanHook();
    D.qrScanStart();
  };
  A.netping = function (id) {
    var net = window.SW && window.SW.net;
    if (net) net.ping(id);
  };
  /* R121: «привет» всем / мастеру и копирование отчёта диагностики */
  A.netsay = function (id) {
    var net = window.SW && window.SW.net;
    if (!net) return;
    D.netReadFields();
    net.say(id === 'guest' ? 'Привет' : 'Привет от мастера');
  };
  A.netdiag = function (id) {
    var net = window.SW && window.SW.net;
    if (!net) return;
    var txt = net.diagText(id || 'self');
    if (!txt) { D.toast('Нет данных диагностики', 'i'); return; }
    if (navigator.clipboard) {
      navigator.clipboard.writeText(txt).then(function () { D.toast('Отчёт скопирован', 'ok'); },
        function () { D.toast('Не удалось скопировать отчёт', 'err'); });
    } else {
      var ta = document.createElement('textarea');
      ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { }
      if (ta.parentNode) ta.parentNode.removeChild(ta);
      D.toast(ok ? 'Отчёт скопирован' : 'Не удалось скопировать отчёт', ok ? 'ok' : 'err');
    }
  };
  A.netcopy = function (id) {
    var ta = document.getElementById(id);
    if (!ta) return;
    ta.select();
    if (navigator.clipboard) {
      navigator.clipboard.writeText(ta.value).then(function () { D.toast('Строка скопирована', 'ok'); },
        function () { D.toast('Выделите и скопируйте вручную', 'i'); });
    } else {
      try { document.execCommand('copy'); D.toast('Строка скопирована', 'ok'); }
      catch (e) { D.toast('Выделите и скопируйте вручную', 'i'); }
    }
  };
  A.netoff = function () {
    var net = window.SW && window.SW.net;
    if (!net) return;
    if (net.online && net.online.stop) net.online.stop();
    net.closeAll();
    D.toast('Соединения закрыты', 'i');
  };
  /* R122: постоянные комнаты мастера (C1) — создание, открытие, переименование, удаление, уборка игрока */
  A.netroomcreate = function () {
    var net = window.SW && window.SW.net;
    if (!net) return;
    D.netReadFields();
    if (netRoomHostLocked(null)) { D.toast('Сначала отключите текущее сетевое подключение', 'i'); return; }
    if (!Array.isArray(D.S.rooms)) D.S.rooms = [];
    var nm = String(D.val('rm-new') || '').replace(/^\s+|\s+$/g, '') || 'Партия';
    var room = { id: netRoomUid(), name: nm.slice(0,120), created: Date.now(), stun: !!net.state.useStun, players: [] };
    if(D.partyInit)D.partyInit(room);
    D.S.rooms.push(room);
    netRulesEnsure(room);
    netRoomsList = false;
    net.state.tab = 'rooms';
    net.state.room = room.id;
    net.state.useStun = !!room.stun;
    D.save();
    if (netTrGet() === 'online' && room.online !== false) netOnlSync();
    D.netModal();
    if(D.refreshCampaignFolders)D.refreshCampaignFolders();D.toast('Комната создана: ' + nm, 'ok');
  };
  A.netroomopen = function (id) {
    var net = window.SW && window.SW.net;
    if (!net) return;
    var room = netRoomGet(id);
    if (!room) { D.toast('Комната не найдена', 'err'); return; }
    if (netRoomHostLocked(room.id)) { D.toast('Сначала отключите текущее сетевое подключение', 'i'); return; }
    netRulesEnsure(room);
    var same = net.state.room === room.id;
    netRoomsList = false;
    net.state.tab = 'rooms';
    if (!same) { net.state.room = room.id; net.state.useStun = !!room.stun; net.closeAll(); }
    if (netTrGet() === 'online' && room.online !== false) netOnlSync();
    D.netModal();
  };
  A.netroomclose = function () {
    if (window.SW && window.SW.net && window.SW.net.online) window.SW.net.online.stop();
    var net = window.SW && window.SW.net;
    if (!net) return;
    net.state.room = '';
    D.netModal();
  };
  A.netroomren = function () {
    var net = window.SW && window.SW.net;
    if (!net) return;
    var room = netRoomGet(net.state.room);
    if (!room) return;
    var nm = String(D.val('rm-name') || '').replace(/^\s+|\s+$/g, '') || 'Партия';
    room.name = nm.slice(0,120);
    D.S.chars.forEach(function(c){if(c.hostCampaign&&c.hostCampaign.roomId===room.id&&c.campaign)c.campaign.name=room.name;});
    room.nameRev = Math.max(Date.now(), (Number(room.nameRev) || 0) + 1);
    D.save();
    var api = netOnlApi();
    if (api && api.campaignChanged) api.campaignChanged();
    D.netModal();
    if(D.refreshCampaignFolders)D.refreshCampaignFolders();D.toast('Комната переименована: ' + room.name, 'ok');
  };
  A.netrulescapture = function (id) {
    var net = window.SW && window.SW.net, api = netOnlApi();
    var room = net && netRoomGet(id||net.state.room),root=netRootBody(),pos=root?root.scrollTop:null;
    if (!room||D.netIsGuest()) return;
    function restore(){setTimeout(function(){if(pos!==null&&net.state.room===room.id)D.netModal(pos);else A.netcampaignrules(room.id);},0);}
    D.confirmBox('Обновить правила кампании', 'Заменить снимок этой кампании текущими локальными правилами стола? Другие кампании, локальные правила игроков и настройки автоматизации не изменятся.', function () {
      var live=netRoomGet(room.id);if(!live||D.netIsGuest())return;
      if (netRulesCapture(live)) {
        if (api && api.campaignChanged&&net.state.room===room.id) api.campaignChanged();
        D.toast('Правила кампании обновлены', 'ok');
      }
      restore();
    }, restore, 'Обновить');
  };
  A.netroomdel = function () {
    var net = window.SW && window.SW.net;
    if (!net) return;
    var room = netRoomGet(net.state.room);
    if (!room) return;
    D.confirmBox('Удалить комнату', 'Удалить комнату «' + (room.name || 'Партия') + '»? Игроки, список NPC и хранилища кампании, включая оставленное имущество, будут удалены. Уже добавленные NPC останутся в бою без привязки. Сначала заберите или сохраните нужное имущество.', function () {
      if (net.online) net.online.stop();
      var rs = D.S.rooms || [], i;
      for (i = 0; i < rs.length; i++) if (rs[i] && rs[i].id === room.id) { rs.splice(i, 1); break; }
      (D.S.gm.combat||[]).forEach(function(e){if(e.npcRef&&e.npcRef.roomId===room.id)delete e.npcRef;});
      D.S.chars.forEach(function(c){if(c.hostCampaign&&c.hostCampaign.roomId===room.id)c.hostCampaign=null;});
      net.state.room = '';
      D.save();
      if(D.refreshCampaignFolders)D.refreshCampaignFolders();D.netModal();
      D.toast('Комната удалена', 'i');
    });
  };
  A.netroomdrop = function (did) {
    var net = window.SW && window.SW.net;
    if (!net) return;
    var room = netRoomGet(net.state.room);
    if (!room) return;
    var ps = room.players || [], i, pl = null;
    for (i = 0; i < ps.length; i++) if (ps[i] && ps[i].did === did) { pl = ps[i]; break; }
    if (!pl) return;
    D.confirmBox('Убрать игрока', 'Убрать игрока ' + (pl.name || 'Игрок') + ' из комнаты?', function () {
      var peer = netPeerByDid(did);
      if (peer) { try { net.kick(peer.id); } catch (e) { } }
      var arr = room.players || [], j;
      for (j = 0; j < arr.length; j++) if (arr[j] && arr[j].did === did) { arr.splice(j, 1); break; }
      room.noticeOutbox=(room.noticeOutbox||[]).filter(function(x){return x.did!==did || x.acked;});
      (room.resourceOutbox||[]).forEach(function(x){if(x.did===did&&!x.result)x.result='cancelled';});
      if (typeof D.save === 'function') D.save();
      if (D.netRefresh) D.netRefresh();
    }, null, 'Убрать');
  };
  A.rulesshare = function () { D.rulesShare(); };
  A.vehshare = function () { D.vehShare(); };
  A.itemshare = function (uid) { D.itemShare(uid); };
  A.itemreceive = function () { D.itemReceive(); };
  A.itapply = function () { D.applyItem(D.val('it-in')); };
  A.itemgive = function (uid) {
    var ta = document.querySelector('#md textarea'),c=D.cur();
    if(!ta||!c)return;
    if(D.hasInventoryChildren(c,D.findU(c.ge,uid))){D.toast('Сначала освободите контейнер','err');return;}
    D.applyItem(ta.value, uid);
    D.toast('Предмет передан: у вас он убран, у получателя добавлен', 'ok');
  };
  A.notenew = function (id, el) { D.noteNew(el.dataset.char || (D.cur() ? D.cur().id : '')); };
  A.notesel = function (id) { D.ui.noteId = id; D.SND.play('tab'); D.render(true); };
  A.noteopen = function (id) { D.ui.noteId = id; D.ui.v = 'notes'; D.render(); window.scrollTo(0, 0); };
  A.notepin = function (id) {
    D.S.notes.forEach(function (x) { if (x.id === id) x.pin = !x.pin; });
    D.save(); D.render(true);
  };
  A.notedel = function (id) { D.noteDel(id); };
  A.noteexp = function (id) {
    var n = D.find(D.S.notes, id);
    if (n) D.tload(D.slug(n.title || 'zametka') + '.txt', (n.title || '') + '\n\n' + (n.body || ''));
  };
  A.notesexpall = function () {
    D.tload('zametki.txt', D.S.notes.map(function (x) {
      return '=== ' + (x.title || 'Без названия') + ' ===\n' + (x.body || '');
    }).join('\n\n'));
    D.toast('Заметки выгружены', 'ok');
  };
})();