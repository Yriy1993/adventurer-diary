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
    closeAll: closeAll
  };

})();
