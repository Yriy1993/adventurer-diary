/* net.js — сборка 119: первый прототип сетевой игры.
   Прямой канал устройство-устройство (WebRTC data channel) между мастером и игроками.
   Соединение — обменом текстовыми кодами вручную (копировать / вставить).
   Всё только в памяти: D.mk / D.save не трогаются, ничего не сохраняется. */
(function () {
  'use strict';
  var SW = (window.SW = window.SW || {});
  var RTC = window.RTCPeerConnection || window.webkitRTCPeerConnection || null;

  var st = { role: '', name: '', tab: 'host', useStun: false, invite: '', answer: '', peers: {} };

  function errText(e) { return (e && e.message) ? e.message : String(e || 'ошибка'); }
  function toast(msg, kind) { if (SW && typeof SW.toast === 'function') SW.toast(msg, kind || 'i'); }
  function notify() {
    var list = net.onchange || [], i;
    for (i = 0; i < list.length; i++) { try { list[i](); } catch (e) { } }
  }
  function uid() { return 'p' + Date.now().toString(36) + Math.floor(Math.random() * 1679616).toString(36); }

  /* --- R121: диагностика соединения (B3) — только в памяти, адреса не хранятся --- */
  function newDiag() {
    return {
      t0: Date.now(), pcState: '', iceState: '', gatherState: '',
      timeline: [],
      local: { host: 0, srflx: 0, relay: 0, prflx: 0 },
      remote: { host: 0, srflx: 0, relay: 0, prflx: 0 },
      mdnsLocal: false, mdnsRemote: false, lastError: ''
    };
  }
  function dmark(peer, text) {
    var d = peer && peer.diag;
    if (!d) return;
    if (d.timeline.length >= 200) return;
    d.timeline.push([Math.max(0, Date.now() - d.t0), String(text)]);
  }
  function dErr(peer, text) {
    var d = peer && peer.diag;
    if (!d) return;
    d.lastError = String(text || 'ошибка');
    dmark(peer, 'ошибка: ' + d.lastError);
  }
  function typOf(line) {
    var m = /\btyp\s+([a-z]+)/i.exec(String(line || ''));
    return m ? m[1].toLowerCase() : '';
  }
  function addrOf(line) {
    var t = String(line || '').replace(/^a=/, '').split(/\s+/), i = t.indexOf('typ');
    return i >= 2 ? t[i - 2] : '';
  }
  function bump(obj, k) {
    if (k === 'host' || k === 'srflx' || k === 'relay' || k === 'prflx') obj[k] = (obj[k] || 0) + 1;
  }

  /* --- код: 'SWNET1:' + 'O:'|'A:' + base64url(pako.deflate(JSON {id, name, sdp})) --- */
  function b64u(bytes) {
    var s = '', i;
    for (i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return window.btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function unb64u(str) {
    var s = String(str).replace(/-/g, '+').replace(/_/g, '/'), bin, out, i;
    while (s.length % 4) s += '=';
    bin = window.atob(s);
    out = new Uint8Array(bin.length);
    for (i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function enc(kind, obj) {
    if (!window.pako) throw new Error('нет модуля сжатия pako.min.js');
    return 'SWNET1:' + kind + ':' + b64u(window.pako.deflate(JSON.stringify(obj)));
  }
  function dec(code) {
    var s = String(code == null ? '' : code).replace(/\s+/g, '');
    var m = /^SWNET1:([OA]):([A-Za-z0-9_\-=]+)$/.exec(s);
    if (!m) throw new Error('это не сетевой код');
    if (!window.pako) throw new Error('нет модуля сжатия pako.min.js');
    var o = JSON.parse(window.pako.inflate(unb64u(m[2]), { to: 'string' }));
    if (!o || !o.sdp) throw new Error('битый сетевой код');
    return { kind: m[1], id: String(o.id || ''), name: String(o.name || ''), sdp: String(o.sdp) };
  }

  /* --- WebRTC --- */
  function iceConfig() {
    return st.useStun ? [{ urls: 'stun:stun.l.google.com:19302' }] : [];
  }
  function newPc(peer) {
    var pc = new RTC({ iceServers: iceConfig() });
    var d = peer.diag || (peer.diag = newDiag());
    d.pcState = pc.connectionState || '';
    d.iceState = pc.iceConnectionState || '';
    d.gatherState = pc.iceGatheringState || '';
    pc.onconnectionstatechange = function () {
      d.pcState = pc.connectionState || '';
      dmark(peer, 'связь: ' + d.pcState);
      if (pc.connectionState === 'failed') { dErr(peer, 'соединение не установлено (failed)'); peer.status = 'err'; }
      notify();
    };
    pc.oniceconnectionstatechange = function () {
      d.iceState = pc.iceConnectionState || '';
      dmark(peer, 'ICE: ' + d.iceState);
      notify();
    };
    pc.onicegatheringstatechange = function () {
      d.gatherState = pc.iceGatheringState || '';
      if (d.gatherState === 'complete') dmark(peer, 'сбор ICE завершён');
      notify();
    };
    pc.onicecandidate = function (ev) {
      var c = ev && ev.candidate;
      if (!c || !c.candidate) return;
      bump(d.local, typOf(c.candidate));
      var a = String(c.address || addrOf(c.candidate) || '');
      if (/\.local$/i.test(a)) d.mdnsLocal = true;
    };
    return pc;
  }
  function waitIce(pc) {
    return new Promise(function (resolve) {
      if (pc.iceGatheringState === 'complete') { resolve(); return; }
      var done = false, t = null;
      function fin() {
        if (done) return;
        done = true;
        if (t) clearTimeout(t);
        try { pc.removeEventListener('icegatheringstatechange', onCh); } catch (e) { }
        resolve();
      }
      function onCh() { if (pc.iceGatheringState === 'complete') fin(); }
      pc.addEventListener('icegatheringstatechange', onCh);
      t = setTimeout(fin, 5000);
    });
  }
  /* R122: постоянный id устройства (12 символов base36), хранится в localStorage */
  var memDid = '';
  function deviceId() {
    if (memDid) return memDid;
    var k = 'sw.net.did', v = '';
    try { v = String(localStorage.getItem(k) || ''); } catch (e) { v = ''; }
    if (!/^[a-z0-9]{12}$/.test(v)) {
      v = '';
      while (v.length < 12) v += Math.floor(Math.random() * 36).toString(36);
      try { localStorage.setItem(k, v); } catch (e) { }
    }
    memDid = v;
    return v;
  }
  function handle(peer, raw) {
    var m;
    try { m = JSON.parse(String(raw)); } catch (e) { return; }
    if (!m || !m.t) return;
    if (m.t === 'hello') {
      if (m.name) peer.name = String(m.name);
      if (m.did) peer.did = String(m.did).replace(/[^a-z0-9]/gi, '').slice(0, 24);
      peer.status = 'open';
      dmark(peer, 'получен hello');
      toast('Связь с ' + peer.name + ' установлена', 'ok');
      var hs = (net && net.onhello) || [], hi;
      for (hi = 0; hi < hs.length; hi++) { try { hs[hi](peer, m); } catch (e) { } }
      notify();
    } else if (m.t === 'say') {
      dmark(peer, 'получено say');
      toast(String(m.from || peer.name || 'Игрок') + ': ' + String(m.text || ''), 'i');
    } else if (m.t === 'ping') {
      if (peer.dc && peer.dc.readyState === 'open') {
        try { peer.dc.send(JSON.stringify({ t: 'pong', ts: m.ts })); } catch (e) { }
      }
    } else if (m.t === 'pong') {
      peer.rtt = Math.max(0, Date.now() - (Number(m.ts) || Date.now()));
      toast('Круг: ' + peer.rtt + ' мс', 'ok');
      notify();
    } else if (m.t === 'kick') {
      toast('Мастер убрал вас из комнаты', 'err');
      closePeer(peer.id);
    }
  }
  function wire(peer, dc) {
    peer.dc = dc;
    dc.onopen = function () {
      dmark(peer, 'канал открыт');
      try { dc.send(JSON.stringify({ t: 'hello', name: st.name || 'Игрок', did: deviceId() })); } catch (e) { dErr(peer, 'hello не отправлен: ' + errText(e)); }
    };
    dc.onmessage = function (ev) { handle(peer, ev.data); };
    dc.onclose = function () { dmark(peer, 'канал закрыт'); peer.dc = null; if (peer.status === 'open') { peer.status = 'err'; notify(); } };
    dc.onerror = function () { dErr(peer, 'ошибка канала связи'); peer.status = 'err'; notify(); };
  }
  function hostInvite() {
    if (!RTC) { toast('Браузер не поддерживает прямую связь', 'err'); return false; }
    st.role = 'host';
    var id = uid();
    var peer = { id: id, name: '', status: 'wait', rtt: null, pc: null, dc: null, diag: newDiag() };
    dmark(peer, 'создан (мастер)');
    st.peers[id] = peer;
    try {
      var pc = newPc(peer);
      peer.pc = pc;
      wire(peer, pc.createDataChannel('sw'));
      pc.createOffer().then(function (offer) {
        return pc.setLocalDescription(offer);
      }).then(function () {
        return waitIce(pc);
      }).then(function () {
        st.invite = enc('O', { id: id, name: st.name || 'Игрок', sdp: pc.localDescription.sdp });
        notify();
      })['catch'](function (e) { dErr(peer, 'Приглашение не создано: ' + errText(e)); peer.status = 'err'; toast('Приглашение не создано: ' + errText(e), 'err'); notify(); });
    } catch (e) {
      dErr(peer, 'Приглашение не создано: ' + errText(e));
      peer.status = 'err';
      toast('Приглашение не создано: ' + errText(e), 'err');
    }
    notify();
    return true;
  }

  function hostAccept(code) {
    if (!RTC) { toast('Браузер не поддерживает прямую связь', 'err'); return false; }
    var o;
    try { o = dec(code); } catch (e) { toast('Код не принят: ' + errText(e), 'err'); return false; }
    if (o.kind !== 'A') { toast('Это не код ответа игрока', 'err'); return false; }
    var peer = st.peers[o.id];
    if (!peer || !peer.pc) {
      var ids = Object.keys(st.peers), i, p;
      for (i = 0; i < ids.length; i++) {
        p = st.peers[ids[i]];
        if (p && p.status === 'wait' && p.pc && !p.pc.remoteDescription) { peer = p; break; }
      }
    }
    if (!peer || !peer.pc) { toast('Сначала нажмите «Новый игрок»', 'err'); return false; }
    if (o.name) peer.name = o.name;
    var pc = peer.pc;
    pc.setRemoteDescription({ type: 'answer', sdp: o.sdp }).then(function () {
      remoteScan(peer, o.sdp);
      notify();
    })['catch'](function (e) { dErr(peer, 'Ответ не принят: ' + errText(e)); peer.status = 'err'; toast('Ответ не принят: ' + errText(e), 'err'); notify(); });
    return true;
  }

  function guestJoin(code) {
    if (!RTC) { toast('Браузер не поддерживает прямую связь', 'err'); return false; }
    var o;
    try { o = dec(code); } catch (e) { toast('Код не принят: ' + errText(e), 'err'); return false; }
    if (o.kind !== 'O') { toast('Это не код приглашения мастера', 'err'); return false; }
    closeAll();
    st.role = 'guest';
    var id = o.id || uid();
    var peer = { id: id, name: o.name || 'Мастер', status: 'wait', rtt: null, pc: null, dc: null, diag: newDiag() };
    dmark(peer, 'создан (игрок)');
    st.peers = {}; st.peers[id] = peer;
    try {
      var pc = newPc(peer);
      peer.pc = pc;
      pc.ondatachannel = function (ev) { wire(peer, ev.channel); };
      pc.setRemoteDescription({ type: 'offer', sdp: o.sdp }).then(function () {
        remoteScan(peer, o.sdp);
        return pc.createAnswer();
      }).then(function (ans) {
        return pc.setLocalDescription(ans);
      }).then(function () {
        return waitIce(pc);
      }).then(function () {
        st.answer = enc('A', { id: id, name: st.name || 'Игрок', sdp: pc.localDescription.sdp });
        notify();
      })['catch'](function (e) { dErr(peer, 'Ответ не создан: ' + errText(e)); peer.status = 'err'; toast('Ответ не создан: ' + errText(e), 'err'); notify(); });
    } catch (e) {
      dErr(peer, 'Ответ не создан: ' + errText(e));
      peer.status = 'err';
      toast('Ответ не создан: ' + errText(e), 'err');
    }
    notify();
    return true;
  }

  function send(peerId, obj) {
    var p = st.peers[peerId];
    if (!p || !p.dc || p.dc.readyState !== 'open') return false;
    try { p.dc.send(JSON.stringify(obj)); return true; }
    catch (e) { toast('Не отправлено: ' + errText(e), 'err'); return false; }
  }

  function ping(peerId) {
    var p = st.peers[peerId];
    if (!p || !p.dc || p.dc.readyState !== 'open') { toast('Нет связи с игроком', 'err'); return; }
    send(peerId, { t: 'ping', ts: Date.now() });
  }

  function closeAll() {
    var ids = Object.keys(st.peers), i, p;
    for (i = 0; i < ids.length; i++) {
      p = st.peers[ids[i]];
      if (!p) continue;
      try {
        if (p.dc) { p.dc.onopen = p.dc.onmessage = p.dc.onclose = p.dc.onerror = null; p.dc.close(); }
      } catch (e) { }
      try { if (p.pc) { p.pc.ondatachannel = null; p.pc.close(); } } catch (e) { }
      p.dc = null; p.pc = null;
    }
    st.role = '';
    st.peers = {};
    st.invite = '';
    st.answer = '';
    notify();
  }
  function closePeer(id) {
    var p = st.peers[id];
    if (!p) return false;
    try { if (p.dc) { p.dc.onopen = p.dc.onmessage = p.dc.onclose = p.dc.onerror = null; p.dc.close(); } } catch (e) { }
    try { if (p.pc) { p.pc.ondatachannel = null; p.pc.close(); } } catch (e) { }
    p.dc = null; p.pc = null;
    delete st.peers[id];
    notify();
    return true;
  }
  function kick(id) {
    var p = st.peers[id];
    if (!p) return false;
    send(id, { t: 'kick' });
    setTimeout(function () { closePeer(id); }, 300);
    return true;
  }

  /* --- R121: удалённые кандидаты из SDP (только типы и признак .local) --- */
  function remoteScan(peer, sdp) {
    var d = peer && peer.diag;
    if (!d) return;
    var lines = String(sdp || '').split(/\r?\n/), seen = {}, i, ln, t, key, a;
    for (i = 0; i < lines.length; i++) {
      ln = lines[i];
      if (ln.indexOf('a=candidate:') !== 0) continue;
      t = ln.replace(/^a=/, '').split(/\s+/);
      key = (t[0] || '') + '|' + (t[1] || '') + '|' + typOf(ln);
      if (seen[key]) continue;
      seen[key] = 1;
      bump(d.remote, typOf(ln));
      a = addrOf(ln);
      if (/\.local$/i.test(a)) d.mdnsRemote = true;
    }
    dmark(peer, 'удалённый SDP: host ' + (d.remote.host || 0) + ' / srflx ' + (d.remote.srflx || 0));
  }
  function say(text) {
    var ids = Object.keys(st.peers), i, n = 0;
    for (i = 0; i < ids.length; i++) {
      if (send(ids[i], { t: 'say', text: String(text || ''), from: st.name || 'Игрок' })) n++;
    }
    if (!n) toast('Нет связи с собеседником', 'err');
    return n;
  }
  function pickPeer(id) {
    if (id && id !== 'self' && st.peers[id]) return st.peers[id];
    var ids = Object.keys(st.peers);
    return ids.length ? st.peers[ids[0]] : null;
  }
  function diagText(id) {
    var p = pickPeer(id);
    if (!p || !p.diag) return '';
    var d = p.diag, loc = d.local || {}, rem = d.remote || {}, L = [];
    var c = navigator.connection || navigator.mozConnection || navigator.webkitConnection || null;
    var bld = (window.BUILD != null) ? String(window.BUILD) : '';
    if (!bld) {
      var bl = document.getElementById('bldg');
      if (bl) { var bm = String(bl.textContent || '').match(/\d+/); if (bm) bld = bm[0]; }
    }
    if (!bld) bld = '?';
    L.push('сборка: ' + bld);
    L.push('браузер: ' + String(navigator.userAgent || '?'));
    L.push('роль: ' + (st.role === 'host' ? 'мастер' : st.role === 'guest' ? 'игрок' : '—'));
    L.push('STUN: ' + (st.useStun ? 'вкл' : 'выкл'));
    L.push('сеть: ' + (navigator.onLine ? 'онлайн' : 'офлайн') + (c ? ' · effectiveType ' + (c.effectiveType || '—') + ' · type ' + (c.type || '—') : ' · connection нет'));
    L.push('состояния: связь ' + (d.pcState || '—') + ' · ICE ' + (d.iceState || '—') + ' · сбор ' + (d.gatherState || '—'));
    L.push('свои: host ' + (loc.host || 0) + ' · srflx ' + (loc.srflx || 0) + ' · relay ' + (loc.relay || 0) + ' · prflx ' + (loc.prflx || 0) + ' · .local: ' + (d.mdnsLocal ? 'да' : 'нет'));
    L.push('удалённые: host ' + (rem.host || 0) + ' · srflx ' + (rem.srflx || 0) + ' · relay ' + (rem.relay || 0) + ' · prflx ' + (rem.prflx || 0) + ' · .local: ' + (d.mdnsRemote ? 'да' : 'нет'));
    L.push('собеседник: ' + (p.name || '—') + ' · статус: ' + (p.status || '—') + ' · прошло: ' + Math.max(0, Math.round((Date.now() - d.t0) / 1000)) + ' с');
    L.push('журнал:');
    var tl = d.timeline || [], j;
    for (j = 0; j < tl.length; j++) L.push('  +' + tl[j][0] + ' мс ' + tl[j][1]);
    L.push('последняя ошибка: ' + (d.lastError || 'нет'));
    return L.join('\n');
  }

  /* ===== R126: онлайн-подключение (ntfy.sh — только почтовый ящик для сигнализации) ===== */
  var onl = {
    sid: 0, active: false, role: '', code: '', name: '', topic: '', key: null, keyP: null,
    es: null, lastId: '', sinceTs: 0, seen: {}, retry: 0, retryTimer: null, lastEvent: 0,
    joinTimer: null, joinTries: 0, gotOffer: false, masterDid: '', phase: 'off', errText: '',
    hostQ: [], hostBusy: false
  };
  var ONL_ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  function onlOk() {
    return !!(window.crypto && window.crypto.subtle && window.EventSource && window.fetch && window.TextEncoder && window.TextDecoder);
  }
  function onlU8(s) { return new TextEncoder().encode(String(s)); }
  function onlHex(buf) {
    var u = new Uint8Array(buf), s = '', i;
    for (i = 0; i < u.length; i++) s += ('0' + u[i].toString(16)).slice(-2);
    return s;
  }
  function onlB64(buf) {
    var u = new Uint8Array(buf), s = '', i;
    for (i = 0; i < u.length; i++) s += String.fromCharCode(u[i]);
    return btoa(s);
  }
  function onlUnb64(str) {
    var s = atob(String(str)), u = new Uint8Array(s.length), i;
    for (i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
    return u;
  }
  function onlNorm(x) { return String(x || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
  function onlFmt(c) { c = String(c || ''); return c.length === 8 ? c.slice(0, 4) + '-' + c.slice(4) : c; }
  function onlNewCode() {
    var a = new Uint8Array(8), s = '', i;
    if (window.crypto && window.crypto.getRandomValues) window.crypto.getRandomValues(a);
    else for (i = 0; i < 8; i++) a[i] = Math.floor(Math.random() * 256);
    for (i = 0; i < 8; i++) s += ONL_ALPHA.charAt(a[i] % ONL_ALPHA.length);
    return s;
  }
  function onlTopic(code) {
    return window.crypto.subtle.digest('SHA-256', onlU8('topic:' + code)).then(function (h) { return 'swd1-' + onlHex(h).slice(0, 32); });
  }
  function onlKey(code) {
    return window.crypto.subtle.importKey('raw', onlU8(code), 'PBKDF2', false, ['deriveKey']).then(function (k) {
      return window.crypto.subtle.deriveKey({ name: 'PBKDF2', salt: onlU8('swdeluxe-net-1'), iterations: 50000, hash: 'SHA-256' }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    });
  }
  function onlPrep() {
    if (onl.keyP) return onl.keyP;
    var code = onl.code, sid = onl.sid;
    onl.keyP = Promise.all([onlTopic(code), onlKey(code)]).then(function (r) {
      if (sid !== onl.sid) return false;
      onl.topic = r[0]; onl.key = r[1];
      return true;
    });
    return onl.keyP;
  }
  function onlSeal(obj) {
    var iv = window.crypto.getRandomValues(new Uint8Array(12));
    return window.crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, onl.key, onlU8(JSON.stringify(obj))).then(function (ct) {
      return JSON.stringify({ v: 1, iv: onlB64(iv), c: onlB64(ct) });
    });
  }
  function onlOpen(body) {
    var o, iv;
    try { o = JSON.parse(String(body || '')); } catch (e) { return Promise.resolve(null); }
    if (!o || o.v !== 1 || !o.iv || !o.c) return Promise.resolve(null);
    try { iv = onlUnb64(o.iv); } catch (e) { return Promise.resolve(null); }
    return window.crypto.subtle.decrypt({ name: 'AES-GCM', iv: iv }, onl.key, onlUnb64(o.c)).then(function (pt) {
      var m;
      try { m = JSON.parse(new TextDecoder().decode(pt)); } catch (e) { return null; }
      if (!m || !m.t || !m.from) return null;
      if (Math.abs(Date.now() - (Number(m.ts) || 0)) > 120000) return null;
      return m;
    })['catch'](function () { return null; });
  }
  function onlPub(body, tries) {
    var sid = onl.sid;
    return fetch('https://ntfy.sh/' + onl.topic, { method: 'POST', body: body }).then(function (r) {
      if (r.status === 429) {
        if (tries > 0) return new Promise(function (res) { setTimeout(res, 12000); }).then(function () { return (onl.active && sid === onl.sid) ? onlPub(body, tries - 1) : false; });
        toast('Сервис связи перегружен, попробуйте позже', 'err');
        return false;
      }
      return !!r.ok;
    })['catch'](function () { return false; });
  }
  function onlSend(t, ex) {
    if (!onl.active || !onl.key) return Promise.resolve(false);
    ex = ex || {};
    var m = { t: t, from: deviceId(), to: String(ex.to || ''), name: String(ex.name || ''), code: String(ex.code || ''), ts: Date.now() };
    return onlSeal(m).then(function (body) {
      if (body.length > 4000) { toast('Код слишком большой для онлайн-режима, используйте QR или текст', 'err'); return false; }
      return onlPub(body, 3);
    })['catch'](function () { return false; });
  }
  function onlNotify() { try { notify(); } catch (e) { } }
  function onlPhase(p) { if (onl.phase === p) return; onl.phase = p; onlNotify(); }
  function onlPeerByDid(did) {
    var ids = Object.keys(st.peers), i, p;
    for (i = 0; i < ids.length; i++) { p = st.peers[ids[i]]; if (p && p.did === did && p.status === 'open') return p; }
    return null;
  }
  function onlConnected() {
    var ids = Object.keys(st.peers), i, p;
    for (i = 0; i < ids.length; i++) { p = st.peers[ids[i]]; if (p && p.status === 'open' && p.dc && p.dc.readyState === 'open') return true; }
    return false;
  }
  function onlCloseEs() {
    if (!onl.es) return;
    var es = onl.es;
    onl.es = null;
    try { es.onopen = null; es.onmessage = null; es.onerror = null; es.close(); } catch (e) { }
  }
  function onlRetry() {
    if (!onl.active) return;
    if (onl.retryTimer) return;
    var d = [2000, 4000, 8000, 15000][Math.min(onl.retry, 3)];
    onl.retry++;
    if (onl.role === 'host') onlPhase('err'); else onlNotify();
    onl.retryTimer = setTimeout(function () { onl.retryTimer = null; onlOpenEs(); }, d);
  }
  function onlOpenEs() {
    if (!onl.active) return;
    onlCloseEs();
    var sid = onl.sid;
    onlPrep().then(function (ok) {
      if (!ok || !onl.active || sid !== onl.sid) return;
      var since = onl.lastId || String(onl.sinceTs);
      var url = 'https://ntfy.sh/' + onl.topic + '/sse?since=' + encodeURIComponent(since);
      var es;
      try { es = new EventSource(url); } catch (e) { onlRetry(); return; }
      onl.es = es;
      es.onopen = function () {
        if (onl.es !== es) return;
        onl.retry = 0; onl.lastEvent = Date.now();
        if (onl.role === 'host') onlPhase('live'); else onlNotify();
      };
      es.onmessage = function (ev) { if (onl.es !== es) return; onl.lastEvent = Date.now(); onlRecv(ev && ev.data); };
      es.onerror = function () { if (onl.es !== es) return; onlCloseEs(); onlRetry(); };
    })['catch'](function () { onlRetry(); });
  }
  function onlRecv(data) {
    var o;
    try { o = JSON.parse(String(data || '')); } catch (e) { return; }
    if (!o || o.event !== 'message') return;
    if (o.id) { if (onl.seen[o.id]) return; onl.seen[o.id] = 1; onl.lastId = String(o.id); }
    if (!onl.key || !onl.active) return;
    onlOpen(o.message).then(function (m) {
      if (!m || !onl.active) return;
      if (m.from === deviceId()) return;
      if (m.to && m.to !== deviceId()) return;
      if (onl.role === 'host') onlHostMsg(m); else if (onl.role === 'guest') onlGuestMsg(m);
    });
  }
  function onlWaitCode(get, before, pre, ms) {
    return new Promise(function (res) {
      var t0 = Date.now();
      (function chk() {
        if (!onl.active) { res(''); return; }
        var v = String(get() || '');
        if (v && v !== before && v.indexOf(pre) === 0) { res(v); return; }
        if (Date.now() - t0 > ms) { res(''); return; }
        setTimeout(chk, 120);
      })();
    });
  }
  function onlHostMsg(m) {
    if (m.t === 'join') {
      var did = String(m.from || ''), ids, i, p;
      if (!did || onlPeerByDid(did)) return;
      ids = Object.keys(st.peers);
      for (i = 0; i < ids.length; i++) { p = st.peers[ids[i]]; if (p && p.did === did) { try { closePeer(p.id); } catch (e) { } } }
      if (onl.hostQ.indexOf(did) < 0) onl.hostQ.push(did);
      onlPumpQ();
    } else if (m.t === 'answer' && m.to === deviceId() && m.code) {
      try { hostAccept(String(m.code)); } catch (e) { }
    }
  }
  function onlPumpQ() {
    if (onl.hostBusy || !onl.active || onl.role !== 'host' || !onl.hostQ.length) return;
    var did = onl.hostQ.shift();
    if (onlPeerByDid(did)) { onlPumpQ(); return; }
    onl.hostBusy = true;
    var before = String(st.invite || '');
    if (!hostInvite()) { onl.hostBusy = false; onlPumpQ(); return; }
    onlWaitCode(function () { return st.invite; }, before, 'SWNET1:O:', 9000).then(function (code) {
      onl.hostBusy = false;
      if (code && onl.active && onl.role === 'host') onlSend('offer', { to: did, code: code });
      onlPumpQ();
    });
  }
  function onlGuestMsg(m) {
    if (m.t !== 'offer' || m.to !== deviceId() || !m.code) return;
    var md = String(m.from || '');
    if (onl.gotOffer && onl.masterDid === md && onlConnected()) return;
    onl.gotOffer = true; onl.masterDid = md;
    onlPhase('connect');
    var before = String(st.answer || '');
    if (!guestJoin(String(m.code))) { onl.gotOffer = false; onl.errText = 'Не удалось принять приглашение мастера'; onlPhase('err'); return; }
    onlWaitCode(function () { return st.answer; }, before, 'SWNET1:A:', 12000).then(function (code) {
      if (code && onl.active && onl.role === 'guest') onlSend('answer', { to: md, code: code });
    });
  }
  function onlJoinStop() { if (onl.joinTimer) { clearInterval(onl.joinTimer); onl.joinTimer = null; } }
  function onlSendJoin() {
    if (!onl.active || onl.role !== 'guest') return;
    onlPrep().then(function (ok) { if (ok && onl.active && onl.role === 'guest') onlSend('join', { name: onl.name }); });
  }
  function onlJoinStart() {
    onlJoinStop();
    onl.joinTimer = setInterval(function () {
      if (!onl.active || onl.role !== 'guest') { onlJoinStop(); return; }
      if (onlConnected()) { onlJoinStop(); onlPhase('done'); return; }
      if (onl.gotOffer) return;
      if (onl.joinTries >= 6) {
        onlJoinStop();
        onl.errText = 'Мастер не отвечает. Проверьте код и что мастер в сети.';
        toast(onl.errText, 'err');
        onlPhase('err');
        return;
      }
      onl.joinTries++;
      onlSendJoin();
    }, 8000);
  }
  function onlHostOpen(roomCode) {
    if (!onlOk()) { toast('Онлайн-режим недоступен в этом браузере', 'err'); return false; }
    var code = onlNorm(roomCode);
    if (code.length !== 8) return false;
    if (onl.active && onl.role === 'host' && onl.code === code) return true;
    onlStop();
    onl.sid++;
    onl.active = true; onl.role = 'host'; onl.code = code; onl.phase = 'live';
    onl.sinceTs = Math.floor(Date.now() / 1000) - 120;
    onlOpenEs();
    onlNotify();
    return true;
  }
  function onlGuestJoin(roomCode, name) {
    if (!onlOk()) { toast('Онлайн-режим недоступен в этом браузере', 'err'); return false; }
    var code = onlNorm(roomCode);
    if (code.length !== 8) { toast('Код комнаты — 8 символов, например ABCD-2345', 'err'); return false; }
    onlStop();
    onl.sid++;
    onl.active = true; onl.role = 'guest'; onl.code = code; onl.name = String(name || st.name || 'Игрок');
    onl.phase = 'search'; onl.sinceTs = Math.floor(Date.now() / 1000) - 120;
    onl.errText = '';
    onlOpenEs();
    onlSendJoin();
    onlJoinStart();
    onlNotify();
    return true;
  }
  function onlStop() {
    var was = onl.active || !!onl.role;
    onl.active = false;
    onl.sid++;
    onlCloseEs();
    if (onl.retryTimer) { clearTimeout(onl.retryTimer); onl.retryTimer = null; }
    onlJoinStop();
    onl.role = ''; onl.code = ''; onl.topic = ''; onl.key = null; onl.keyP = null;
    onl.lastId = ''; onl.seen = {}; onl.retry = 0; onl.lastEvent = 0;
    onl.gotOffer = false; onl.masterDid = ''; onl.joinTries = 0; onl.errText = '';
    onl.hostQ = []; onl.hostBusy = false; onl.phase = 'off';
    if (was) onlNotify();
  }
  function onlStatus() {
    if (onl.role === 'guest') {
      if (!onl.active) return onl.errText || '';
      if (onlConnected()) return 'Подключено';
      if (onl.phase === 'err') return onl.errText || 'Мастер не отвечает. Проверьте код и что мастер в сети.';
      if (onl.phase === 'connect') return 'Подключаемся…';
      return 'Ищем мастера…';
    }
    if (!onl.active) return 'Онлайн выключен';
    return onl.phase === 'err' ? 'Нет связи с сервисом' : 'Слушаем комнату…';
  }
  function onlVis() {
    if (typeof document === 'undefined' || document.visibilityState !== 'visible') return;
    if (!onl.active) return;
    if (!onl.es || (Date.now() - onl.lastEvent > 20000)) {
      if (onl.retryTimer) { clearTimeout(onl.retryTimer); onl.retryTimer = null; }
      onl.retry = 0;
      onlOpenEs();
    }
    if (onl.role === 'guest' && !onlConnected()) onlSendJoin();
  }
  if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('visibilitychange', onlVis);
  var online = {
    hostOpen: onlHostOpen,
    guestJoin: onlGuestJoin,
    stop: onlStop,
    status: onlStatus,
    newCode: onlNewCode,
    norm: onlNorm,
    fmt: onlFmt,
    state: onl
  };
  var net = SW.net = {
    supported: !!RTC,
    state: st,
    onchange: [],
    hostInvite: hostInvite,
    hostAccept: hostAccept,
    guestJoin: guestJoin,
    send: send,
    ping: ping,
    say: say,
    diagText: diagText,
    onhello: [],
    closePeer: closePeer,
    kick: kick,
    closeAll: closeAll,
    online: online
  };

})();
