/* net.js — сетевой слой «Дневника Авантюриста».
   Два независимых транспорта:
   1) офлайн WebRTC data channel — прямой канал устройство-устройство, обмен текстовыми кодами
      и QR вручную (hostInvite / hostAccept / guestJoin, коды SWNET1:O:/A:, используется pako);
   2) онлайн MQTT поверх WebSocket (WSS) — два брокера параллельно (HiveMQ + EMQX), комната
      задаётся кодом из 8 знаков, сообщения шифруются AES-GCM-256 (PBKDF2), WebRTC не используется.
   Активная MQTT-сессия и принятые приглашения хранятся отдельно от листов персонажей. */
(function () {
  'use strict';
  var SW = (window.SW = window.SW || {});
  // Shared campaign transport boundary; cloud is not an MQTT peer.
  SW.campaignTransport=function(){return window.SW_CLOUD_RUNTIME?(SW.cloudCampaignTransport||null):(SW.net&&SW.net.online);};
  // Cloud runtime has a separate authenticated owner. No MQTT/WebRTC peer
  // or automatic session restoration is created in this mode.
  if(window.SW_CLOUD_RUNTIME)return;
  var RTC = window.RTCPeerConnection || window.webkitRTCPeerConnection || null;

  var st = { role: '', name: '', tab: 'host', useStun: false, invite: '', answer: '', peers: {} };
  /* R81-W3: отображаемое имя по реальной роли соединения из постоянного профиля */
  function profDisplay(role) {
    try { if (typeof SW.profileDisplayName === 'function') return String(SW.profileDisplayName(role) || ''); } catch (e) { }
    return role === 'host' ? 'Мастер' : 'Игрок';
  }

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
    if (typeof onl !== 'undefined' && onl && onl.active) { toast('Сначала отключите онлайн-режим', 'err'); return false; }
    if (!RTC) { toast('Браузер не поддерживает прямую связь', 'err'); return false; }
    st.role = 'host'; st.name = profDisplay('host');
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
    if (typeof onl !== 'undefined' && onl && onl.active) { toast('Сначала отключите онлайн-режим', 'err'); return false; }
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
    if (typeof onl !== 'undefined' && onl && onl.active) { toast('Сначала отключите онлайн-режим', 'err'); return false; }
    if (!RTC) { toast('Браузер не поддерживает прямую связь', 'err'); return false; }
    var o;
    try { o = dec(code); } catch (e) { toast('Код не принят: ' + errText(e), 'err'); return false; }
    if (o.kind !== 'O') { toast('Это не код приглашения мастера', 'err'); return false; }
    closeAll();
    st.role = 'guest'; st.name = profDisplay('guest');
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
    if (!p) return false;
    if (p.transport === 'mqtt') {
      /* MQTT: true = сообщение принято к асинхронной отправке, не подтверждение доставки */
      if (!peerLive(p) || !onl.active || !onl.key || !obj) return false;
      if (obj.t === 'say') { onlSend('say', p.did, { text: String(obj.text || ''), name: String(obj.from || st.name || 'Игрок') }, 2); return true; }
      if (obj.t === 'ping') { onlSend('ping', p.did, { pts: (obj.pts != null ? obj.pts : (obj.ts != null ? obj.ts : Date.now())) }, 1); return true; }
      if (obj.t === 'kick') { onlSend('kick', p.did, { by: String(st.name || 'Мастер') }, 1); return true; }
      return false;
    }
    if (!p.dc || p.dc.readyState !== 'open') return false;
    try { p.dc.send(JSON.stringify(obj)); return true; }
    catch (e) { toast('Не отправлено: ' + errText(e), 'err'); return false; }
  }

  function ping(peerId) {
    var p = pickPeer(peerId);
    if (!p) { toast('Нет связи с игроком', 'err'); return; }
    if (p.transport === 'mqtt') {
      if (!peerLive(p) || !onl.active || !onl.key) { toast('Нет связи с игроком', 'err'); return; }
      onlSend('ping', p.did, { pts: Date.now() }, 1);
      return;
    }
    if (!p.dc || p.dc.readyState !== 'open') { toast('Нет связи с игроком', 'err'); return; }
    send(p.id, { t: 'ping', ts: Date.now() });
  }

  function closeAll() {
    if (typeof onl !== 'undefined' && onl && onl.active) onlStop();
    var ids = Object.keys(st.peers), i, p;
    for (i = 0; i < ids.length; i++) {
      p = st.peers[ids[i]];
      if (!p || p.transport === 'mqtt') continue;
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
    if (p.transport === 'mqtt') { delete st.peers[id]; notify(); return true; }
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
    if (p.transport === 'mqtt') {
      if (!onlKickStart(id)) { closePeer(id); return true; }
      notify();
      return true;
    }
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
  function peerLive(p) {
    if (!p) return false;
    if (p.transport === 'mqtt') return p.status === 'open';
    return !!(p.dc && p.dc.readyState === 'open');
  }
  function pickPeer(id) {
    if (id && id !== 'self' && st.peers[id]) return st.peers[id];
    var ids = Object.keys(st.peers), i;
    for (i = 0; i < ids.length; i++) if (peerLive(st.peers[ids[i]])) return st.peers[ids[i]];
    return ids.length ? st.peers[ids[0]] : null;
  }
  function diagText(id) {
    var p = pickPeer(id);
    var d = p && p.diag, loc = (d && d.local) || {}, rem = (d && d.remote) || {}, L = [];
    var c = navigator.connection || navigator.mozConnection || navigator.webkitConnection || null;
    var bld = (window.BUILD != null) ? String(window.BUILD) : '';
    if (!bld) {
      var bl = document.getElementById('bldg');
      if (bl) { var bm = String(bl.textContent || '').match(/\d+/); if (bm) bld = bm[0]; }
    }
    if (!bld) bld = '?';
    L.push('сборка: ' + bld);
    L.push('браузер: ' + String(navigator.userAgent || '?'));
    L.push('роль: ' + (st.role === 'host' ? 'мастер' : st.role === 'guest' ? 'игрок' : onl.role === 'host' ? 'мастер (онлайн)' : onl.role === 'guest' ? 'игрок (онлайн)' : '—'));
    L.push('сеть: ' + (navigator.onLine ? 'онлайн' : 'офлайн') + (c ? ' · effectiveType ' + (c.effectiveType || '—') + ' · type ' + (c.type || '—') : ' · connection нет'));
    if (p && p.transport === 'mqtt') {
      L.push('транспорт: MQTT (WebRTC не используется)');
      L.push('собеседник: ' + (p.name || '—') + ' · статус: ' + (p.status || '—') + ' · статус связи: ' + (peerLive(p) ? 'в сети' : 'не в сети') + ' · круг: ' + (p.rtt != null ? p.rtt + ' мс' : '—'));
      L.push('последний сигнал участника: ' + (p.lastSeen ? Math.max(0, Math.round((Date.now() - p.lastSeen) / 1000)) + ' с назад' : 'нет'));
      L.push('журнал MQTT:');
      var tl = (d && d.timeline) || [], j;
      for (j = 0; j < tl.length; j++) L.push('  +' + tl[j][0] + ' мс ' + tl[j][1]);
      L.push('последняя ошибка MQTT: ' + ((d && d.lastError) || 'нет'));
    } else if (p && d) {
      L.push('транспорт: WebRTC (офлайн-код)');
      L.push('STUN: ' + (st.useStun ? 'вкл' : 'выкл'));
      L.push('состояния: связь ' + (d.pcState || '—') + ' · ICE ' + (d.iceState || '—') + ' · сбор ' + (d.gatherState || '—'));
      L.push('свои: host ' + (loc.host || 0) + ' · srflx ' + (loc.srflx || 0) + ' · relay ' + (loc.relay || 0) + ' · prflx ' + (loc.prflx || 0) + ' · .local: ' + (d.mdnsLocal ? 'да' : 'нет'));
      L.push('удалённые: host ' + (rem.host || 0) + ' · srflx ' + (rem.srflx || 0) + ' · relay ' + (rem.relay || 0) + ' · prflx ' + (rem.prflx || 0) + ' · .local: ' + (d.mdnsRemote ? 'да' : 'нет'));
      L.push('собеседник: ' + (p.name || '—') + ' · статус: ' + (p.status || '—') + ' · прошло: ' + Math.max(0, Math.round((Date.now() - d.t0) / 1000)) + ' с');
      L.push('журнал:');
      var tl2 = d.timeline || [], j2;
      for (j2 = 0; j2 < tl2.length; j2++) L.push('  +' + tl2[j2][0] + ' мс ' + tl2[j2][1]);
      L.push('последняя ошибка: ' + (d.lastError || 'нет'));
    } else {
      L.push('транспорт: WebRTC не активен');
    }
    L.push('онлайн: ' + (onlStatus() || '—') + ' · транспорт MQTT · роль ' + (onl.role === 'host' ? 'мастер' : onl.role === 'guest' ? 'игрок' : '—') + ' · фаза: ' + (onl.phase || '—'));
    L.push('MQTT: ' + (mqttState.connected ? 'подключён' : 'отключён') + ' · брокеры ' + (mqttState.up || 0) + '/2 · активный: ' + (mqttState.broker || 'none') + ' · переподключений ' + (mqttState.reconnects || 0));
    L.push('ключ комнаты: ' + (onl.key ? 'готов' : 'нет') + ' · подписка: ' + (onl.subOk ? 'готова' : 'нет') + ' · последняя связь с участником: ' + (onl.lastPeerMsg ? Math.max(0, Math.round((Date.now() - onl.lastPeerMsg) / 1000)) + ' с назад' : 'нет') + ' · повторов ' + onl.retry);
    L.push('онлайн-счётчики: отправлено ' + onlCnt.pubOk + ' · ошибок отправки ' + onlCnt.pubFail + ' · последняя отправка ' + (onlCnt.pubStatus || '—') + ' · принято ' + onlCnt.recv + ' · формат ' + onlCnt.igFmt + ' · расшифровка ' + onlCnt.igDec + ' · старое ' + onlCnt.igOld + ' · не мне ' + onlCnt.igNotMe + ' · дубли ' + onlCnt.igDup + ' · открытий потока ' + onlCnt.esOpen + ' · последнее событие ' + (onlCnt.lastEvent ? Math.max(0, Math.round((Date.now() - onlCnt.lastEvent) / 1000)) + ' с назад' : 'нет'));
    L.push('онлайн-ошибка: ' + (onl.errText || onlCnt.esErr || 'нет'));
    return L.join('\n');
  }

  /* ===== R128/R129: MQTT-клиент по WebSocket (без библиотек, QoS 0) =====
     Два брокера работают параллельно: HiveMQ и EMQX. Отправка идёт в оба,
     приём дублируется и отсекается по телу записки (onl.seen), без переключений.
     Транспорт только для служебных записок онлайн-режима, шифрование — как раньше. */
  var MQTT_BROKERS = [
    { id: 'hivemq', url: 'wss://broker.hivemq.com:8884/mqtt' },
    { id: 'emqx', url: 'wss://broker.emqx.io:8084/mqtt' }
  ];
  var mqttState = { broker: 'none', connected: false, reconnects: 0, up: 0 };
  var mqttPid = 1;
  function mqttRndHex(n) {
    var a = new Uint8Array(n / 2), s = '', i;
    if (window.crypto && window.crypto.getRandomValues) window.crypto.getRandomValues(a);
    else for (i = 0; i < a.length; i++) a[i] = Math.floor(Math.random() * 256);
    for (i = 0; i < a.length; i++) s += ('0' + a[i].toString(16)).slice(-2);
    return s;
  }
  function mqttStr(s) {
    var u = new TextEncoder().encode(String(s));
    var out = new Uint8Array(u.length + 2);
    out[0] = (u.length >> 8) & 255; out[1] = u.length & 255;
    out.set(u, 2);
    return out;
  }
  function mqttCat(parts) {
    var len = 0, i, out, off = 0;
    for (i = 0; i < parts.length; i++) len += parts[i].length;
    out = new Uint8Array(len);
    for (i = 0; i < parts.length; i++) { out.set(parts[i], off); off += parts[i].length; }
    return out;
  }
  function mqttVarLen(n) {
    var out = [], b;
    do { b = n % 128; n = Math.floor(n / 128); if (n > 0) b = b | 128; out.push(b); } while (n > 0);
    return new Uint8Array(out);
  }
  function mqttPacket(type, body) {
    return mqttCat([new Uint8Array([type]), mqttVarLen(body.length), body]);
  }
  function mqttConnectPkt(cid) {
    var vh = mqttCat([
      new Uint8Array([0x00, 0x04, 0x4d, 0x51, 0x54, 0x54]), /* "MQTT" */
      new Uint8Array([0x04, 0x02, 0x00, 0x3c]),             /* уровень 4, чистая сессия, keep-alive 60 с */
      mqttStr(cid)
    ]);
    return mqttPacket(0x10, vh);
  }
  function mqttSubPkt(topic, pid) {
    var body = mqttCat([new Uint8Array([(pid >> 8) & 255, pid & 255]), mqttStr(topic), new Uint8Array([0x00])]);
    return mqttPacket(0x82, body);
  }
  function mqttPubPkt(topic, payload) {
    var p = (payload instanceof Uint8Array) ? payload : new TextEncoder().encode(String(payload));
    return mqttPacket(0x30, mqttCat([mqttStr(topic), p]));
  }
  function mqttReadLen(u8, pos) {
    var mult = 1, val = 0, b, i = pos;
    do {
      if (i >= u8.length) return null;
      b = u8[i++];
      val += (b & 127) * mult;
      mult *= 128;
      if (mult > 2097152) return null;
    } while (b & 128);
    return { len: val, next: i };
  }

  /* Одно соединение с брокером: mqttConnect(url) → Promise<{send, subscribe, close, onDisconnect}> */
  function mqttConnect(brokerUrl, timeoutMs) {
    return new Promise(function (resolve, reject) {
      if (!window.WebSocket) { reject(new Error('WebSocket недоступен')); return; }
      var ws;
      try { ws = new WebSocket(brokerUrl, 'mqtt'); } catch (e) { reject(new Error('WebSocket: ' + errText(e))); return; }
      ws.binaryType = 'arraybuffer';
      var done = false, connected = false, byUser = false;
      var rx = new Uint8Array(0);
      var subs = {}, subWait = {}, discFns = [], pingT = null;
      var cl = { url: brokerUrl, ready: false };

      function raw(u8) {
        if (ws.readyState !== 1) return false;
        try { ws.send(u8); return true; } catch (e) { return false; }
      }
      function stopPing() { if (pingT) { clearInterval(pingT); pingT = null; } }
      function fail(err) {
        if (done) return;
        done = true;
        stopPing();
        try { ws.onopen = ws.onmessage = ws.onclose = ws.onerror = null; ws.close(); } catch (e) { }
        reject(err instanceof Error ? err : new Error(String(err || 'ошибка MQTT')));
      }
      var tm = setTimeout(function () { fail(new Error('таймаут подключения MQTT')); }, timeoutMs || 8000);

      function deliver(topic, payload) {
        var list = subs[topic] || [], text = new TextDecoder().decode(payload), i;
        for (i = 0; i < list.length; i++) { try { list[i](topic, text); } catch (e) { } }
      }
      function onPacket(type, body) {
        var kind = type & 0xf0;
        if (kind === 0x20) {
          var rc = body.length > 1 ? body[1] : 1;
          if (rc !== 0) { fail(new Error('брокер отказал (CONNACK ' + rc + ')')); return; }
          connected = true; done = true;
          clearTimeout(tm);
          pingT = setInterval(function () { raw(new Uint8Array([0xc0, 0x00])); }, 30000);
          cl.ready = true;
          resolve(cl);
        } else if (kind === 0x90) {
          var id = body.length >= 2 ? ((body[0] << 8) | body[1]) : 0;
          if (subWait[id]) { var f = subWait[id]; delete subWait[id]; f(body.length>=3&&body[2]!==0x80&&body[2]<=2); }
        } else if (kind === 0x30) {
          if (body.length < 2) return;
          var tl = (body[0] << 8) | body[1];
          if (body.length < 2 + tl) return;
          deliver(new TextDecoder().decode(body.subarray(2, 2 + tl)), body.subarray(2 + tl));
        } else if (kind === 0xe0) {
          try { ws.close(); } catch (e) { }
        }
      }
      function drain() {
        var pos = 0;
        while (rx.length - pos >= 2) {
          var lr = mqttReadLen(rx, pos + 1);
          if (!lr) break;
          var total = lr.next + lr.len;
          if (rx.length < total) break;
          onPacket(rx[pos], rx.subarray(lr.next, total));
          pos = total;
        }
        rx = pos >= rx.length ? new Uint8Array(0) : rx.slice(pos);
      }
      ws.onopen = function () { raw(mqttConnectPkt('swd-' + mqttRndHex(8))); };
      ws.onmessage = function (ev) {
        var d = ev && ev.data, u8;
        if (!d) return;
        if (d instanceof ArrayBuffer) u8 = new Uint8Array(d);
        else if (d && d.buffer instanceof ArrayBuffer) u8 = new Uint8Array(d.buffer, d.byteOffset, d.byteLength);
        else if (typeof d === 'string') u8 = new TextEncoder().encode(d);
        else return;
        rx = mqttCat([rx, u8]);
        drain();
      };
      ws.onerror = function () { if (!connected) fail(new Error('ошибка WebSocket')); };
      ws.onclose = function () {
        stopPing();
        if (!connected) { fail(new Error('соединение закрыто')); return; }
        connected = false; cl.ready = false;
        var list = discFns, i;
        discFns = [];
        if (!byUser) { for (i = 0; i < list.length; i++) { try { list[i](); } catch (e) { } } }
      };
      cl.send = function (topic, payload) {
        if (!connected || ws.readyState !== 1) return false;
        return raw(mqttPubPkt(topic, payload));
      };
      cl.subscribe = function (topic, onMsg) {
        if (!subs[topic]) subs[topic] = [];
        if (onMsg && subs[topic].indexOf(onMsg) < 0) subs[topic].push(onMsg);
        if (!connected || ws.readyState !== 1) return Promise.resolve(false);
        var id = mqttPid; mqttPid = (mqttPid % 65000) + 1;
        return new Promise(function (res) {
          var t = setTimeout(function () { delete subWait[id]; res(false); }, 5000);
          subWait[id] = function (ok) { clearTimeout(t); res(ok); };
          if (!raw(mqttSubPkt(topic, id))) { clearTimeout(t); delete subWait[id]; res(false); }
        });
      };
      cl.close = function () {
        byUser = true;
        stopPing();
        try { raw(new Uint8Array([0xe0, 0x00])); } catch (e) { }
        try { ws.onopen = ws.onmessage = ws.onclose = ws.onerror = null; ws.close(); } catch (e) { }
        connected = false; cl.ready = false;
      };
      cl.onDisconnect = function (fn) { if (typeof fn === 'function') discFns.push(fn); };
    });
  }
  /* Менеджер соединения (R129): два независимых сокета — hivemq и emqx — работают
     параллельно; у каждого свой повтор с нарастающей паузой. Переключений нет. */
  var MQTT_IDS = ['hivemq', 'emqx'];
  var mqtt = {
    clients: { hivemq: null, emqx: null },
    connecting: { hivemq: null, emqx: null },
    timers: { hivemq: null, emqx: null },
    attempts: { hivemq: 0, emqx: 0 },
    sent: { hivemq: {}, emqx: {} },
    closed: true, subs: {}
  };
  function mqttBrokerOf(id) {
    for (var i = 0; i < MQTT_BROKERS.length; i++) if (MQTT_BROKERS[i].id === id) return MQTT_BROKERS[i];
    return MQTT_BROKERS[0];
  }
  function mqttRefresh() {
    var up = [], i, id;
    for (i = 0; i < MQTT_IDS.length; i++) {
      id = MQTT_IDS[i];
      if (mqtt.clients[id] && mqtt.clients[id].ready) up.push(id);
    }
    mqttState.up = up.length;
    mqttState.connected = up.length > 0;
    mqttState.broker = up.length ? up.join('+') : 'none';
    if (onl && onl.active) { try { onlBrokerChange(); } catch (e) { } }
  }
  function mqttRoute(topic, text) {
    var list = mqtt.subs[topic] || [], i;
    for (i = 0; i < list.length; i++) { try { list[i](text, topic); } catch (e) { } }
  }
  function mqttSchedule(id) {
    if (mqtt.closed || mqtt.timers[id]) return;
    var d = [2000, 4000, 8000, 15000, 30000, 60000][Math.min(mqtt.attempts[id], 5)];
    mqtt.attempts[id]++;
    mqttState.reconnects++;
    mqtt.timers[id] = setTimeout(function () {
      mqtt.timers[id] = null;
      if (mqtt.closed) return;
      mqttOpen(id)['catch'](function () { mqttSchedule(id); });
    }, d);
  }
  function mqttLost(cl) {
    var id = null, i, k;
    for (i = 0; i < MQTT_IDS.length; i++) { k = MQTT_IDS[i]; if (mqtt.clients[k] === cl) id = k; }
    if (!id) return;
    mqtt.clients[id] = null; mqtt.sent[id] = {};
    mqttRefresh();
    if (mqtt.closed) return;
    mqttSchedule(id);
  }
  function mqttResub(id, cl, topic) {
    /* R130: единая точка подписки — mqttSubOn (с диагностикой) */
    mqttSubOn(id, cl, topic);
  }
  function mqttOpen(id) {
    if (mqtt.clients[id] && mqtt.clients[id].ready) return Promise.resolve(mqtt.clients[id]);
    if (mqtt.connecting[id]) return mqtt.connecting[id];
    if (mqtt.timers[id]) { clearTimeout(mqtt.timers[id]); mqtt.timers[id] = null; }
    mqtt.closed = false;
    var b = mqttBrokerOf(id);
    var p = mqttConnect(b.url, 8000).then(function (cl) {
      if (mqtt.connecting[id] === p) mqtt.connecting[id] = null;
      if (mqtt.closed) { try { cl.close(); } catch (e) { } throw new Error('соединение закрыто'); }
      mqtt.clients[id] = cl; mqtt.attempts[id] = 0; mqtt.sent[id] = {};
      mqttRefresh();
      cl.onDisconnect(function () { mqttLost(cl); });
      var keys = Object.keys(mqtt.subs), i;
      /* R130: подключившийся брокер подписывается на ВСЕ активные темы (в т.ч. заведённые до его входа) */
      for (i = 0; i < keys.length; i++) mqttSubOn(id, cl, keys[i]);
      return cl;
    })['catch'](function (e) {
      if (mqtt.connecting[id] === p) mqtt.connecting[id] = null;
      mqttRefresh();
      throw e;
    });
    mqtt.connecting[id] = p;
    return p;
  }
  function mqttEnsure() {
    mqtt.closed = false;
    var i, id, ready = null;
    for (i = 0; i < MQTT_IDS.length; i++) {
      id = MQTT_IDS[i];
      if (mqtt.clients[id] && mqtt.clients[id].ready) ready = mqtt.clients[id];
    }
    if (ready) {
      /* R130: второй брокер догоняет фоном — его подписки досылаются в mqttOpen */
      var kick = function (bid) { mqttOpen(bid)['catch'](function () { mqttSchedule(bid); }); };
      for (i = 0; i < MQTT_IDS.length; i++) {
        id = MQTT_IDS[i];
        if (mqtt.clients[id] && mqtt.clients[id].ready) continue;
        if (mqtt.connecting[id]) continue;
        kick(id);
      }
      mqttRefresh();
      return Promise.resolve(ready);
    }
    return new Promise(function (res, rej) {
      var left = MQTT_IDS.length, done = false;
      function openOne(bid) {
        mqttOpen(bid).then(function (cl) {
          if (done) return;
          done = true; mqttRefresh(); res(cl);
        }, function () {
          mqttSchedule(bid);
          left--;
          if (left <= 0 && !done) { done = true; mqttRefresh(); rej(new Error('нет ни одного брокера MQTT')); }
        });
      }
      for (var j = 0; j < MQTT_IDS.length; j++) openOne(MQTT_IDS[j]);
    });
  }
  function mqttSend(topic, body) {
    return new Promise(function (res) {
      var done = false;
      var tm = setTimeout(function () { if (done) return; done = true; res('timeout'); }, 9000);
      function fin(v) { if (done) return; done = true; clearTimeout(tm); res(v); }
      mqttEnsure().then(function () {
        var n = 0, i, id, cl;
        for (i = 0; i < MQTT_IDS.length; i++) {
          id = MQTT_IDS[i]; cl = mqtt.clients[id];
          if (cl && cl.ready && cl.send(topic, body)) n++;
        }
        fin(n > 0 ? 'ok' : 'fail');
      }, function () { fin('fail'); });
    });
  }
  function mqttSubOn(id, cl, topic) {
    var map=mqtt.sent[id],prior=map[topic];
    if(prior===true)return Promise.resolve(true);
    if(prior&&typeof prior.then==='function')return prior;
    var job=cl.subscribe(topic,mqttRoute).then(function(ok){
      if(mqtt.clients[id]!==cl||mqtt.sent[id]!==map||map[topic]!==job)return false;
      map[topic]=!!ok;return !!ok;
    },function(){if(mqtt.sent[id]===map&&map[topic]===job)map[topic]=false;return false;});
    map[topic]=job;return job;
  }
  function mqttSubscribe(topic, onMessage) {
    if (!mqtt.subs[topic]) mqtt.subs[topic] = [];
    if (onMessage && mqtt.subs[topic].indexOf(onMessage) < 0) mqtt.subs[topic].push(onMessage);
    return mqttEnsure().then(function () {
      /* R130: подписка уходит во ВСЕ готовые сокеты; отставший брокер догоняет в mqttOpen */
      var jobs = [], i, id, cl;
      for (i = 0; i < MQTT_IDS.length; i++) {
        id = MQTT_IDS[i]; cl = mqtt.clients[id];
        if (cl && cl.ready) jobs.push(mqttSubOn(id, cl, topic));
      }
      return new Promise(function(resolve){var remaining=jobs.length;if(!remaining){resolve(false);return;}jobs.forEach(function(job){job.then(function(ok){if(ok)resolve(true);else if(--remaining===0)resolve(false);},function(){if(--remaining===0)resolve(false);});});});
    })['catch'](function () { return false; });
  }
  function mqttUnsubscribe(topic, fn) {
    var list = mqtt.subs[topic], i, k;
    if (!list) return;
    i = list.indexOf(fn);
    if (i >= 0) list.splice(i, 1);
    if (!list.length) {
      delete mqtt.subs[topic];
      /* R130: сброс отметок подписки, чтобы повторная подписка на тему снова ушла на оба брокера */
      for (k = 0; k < MQTT_IDS.length; k++) delete mqtt.sent[MQTT_IDS[k]][topic];
    }
  }
  function mqttClose() {
    mqtt.closed = true;
    var i, id, cl;
    for (i = 0; i < MQTT_IDS.length; i++) {
      id = MQTT_IDS[i];
      if (mqtt.timers[id]) { clearTimeout(mqtt.timers[id]); mqtt.timers[id] = null; }
      cl = mqtt.clients[id];
      mqtt.clients[id] = null; mqtt.sent[id] = {}; mqtt.attempts[id] = 0; mqtt.connecting[id] = null;
      if (cl) { try { cl.close(); } catch (e) { } }
    }
    mqttRefresh();
  }
  /* ===== R132: онлайн-подключение — прямой канал сообщений поверх MQTT (WebRTC не используется) ===== */
  var onl = {
    sid: 0, active: false, role: '', code: '', name: '', topic: '', key: null, keyP: null,
    es: null, subOk: false, subBusy: false, lastId: '', sinceTs: 0, seen: {}, retry: 0, retryTimer: null, lastEvent: 0,
    joinTimer: null, joinTries: 0, joinBusy: false, presTimer: null, gotOffer: false, masterDid: '', phase: 'off', errText: '',
    hostQ: [], hostBusy: false, mqttState: mqttState,
    lastPeerMsg: 0, kickTries: 0, kickTimer: null, kickWait: null, kickAckBy: '',
    presDue: 0, presBusy: false, presMsgId: '', presTries: 0, accBusy: false,
    upPrev: 0, lastJoinAt: 0, lastJoinDid: '', connectedOnce: false, kickedStop: false
  };
  /* R127: счётчики онлайн-обмена (только в памяти, не сбрасываются при stop) */
  var onlCnt = {
    pubOk: 0, pubFail: 0, pubStatus: '', recv: 0,
    igFmt: 0, igDec: 0, igOld: 0, igNotMe: 0, igDup: 0,
    esOpen: 0, esErr: '', lastEvent: 0
  };
  var ONL_ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  function onlOk() {
    return !!(window.crypto && window.crypto.subtle && window.WebSocket && window.TextEncoder && window.TextDecoder);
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
  function onlSeal(obj, key) {
    var iv = window.crypto.getRandomValues(new Uint8Array(12));
    return window.crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, key || onl.key, onlU8(JSON.stringify(obj))).then(function (ct) {
      return JSON.stringify({ v: 2, iv: onlB64(iv), c: onlB64(ct) });
    });
  }
  function onlOpenEx(body, key) {
    var o, iv;
    try { o = JSON.parse(String(body || '')); } catch (e) { return Promise.resolve({ m: null, why: 'fmt' }); }
    if (!o || o.v !== 2 || !o.iv || !o.c) return Promise.resolve({ m: null, why: 'fmt' });
    try { iv = onlUnb64(o.iv); } catch (e) { return Promise.resolve({ m: null, why: 'fmt' }); }
    return window.crypto.subtle.decrypt({ name: 'AES-GCM', iv: iv }, key || onl.key, onlUnb64(o.c)).then(function (pt) {
      var m;
      try { m = JSON.parse(new TextDecoder().decode(pt)); } catch (e) { return { m: null, why: 'dec' }; }
      /* R132: конверт v2 (p:'m1' у игровых сообщений); поля конверта отдельно от полезной нагрузки */
      if (!m || !m.t || !m.from) return { m: null, why: 'fmt' };
      if (Math.abs(Date.now() - (Number(m.ts) || 0)) > 120000) return { m: null, why: 'old' };
      return { m: m, why: '' };
    })['catch'](function () { return { m: null, why: 'dec' }; });
  }
  function onlOpen(body, key) {
    return onlOpenEx(body, key).then(function (r) { return r.m; });
  }
  function onlPub(body, tries, topic, keep, quiet) {
    var sid = onl.sid, tp = topic || onl.topic;
    var ok = keep || function () { return onl.active && sid === onl.sid; };
    onlCnt.pubStatus = '';
    return mqttSend(tp, body).then(function (r) {
      onlCnt.pubStatus = r;
      if (r === 'ok') { onlCnt.pubOk++; return true; }
      if (tries > 0) return new Promise(function (res) { setTimeout(res, 12000); }).then(function () { return ok() ? onlPub(body, tries - 1, topic, keep, quiet) : false; });
      onlCnt.pubFail++;
      if (!quiet) toast('Сервис связи недоступен, попробуйте позже', 'err');
      return false;
    })['catch'](function () { onlCnt.pubStatus = 'fail'; onlCnt.pubFail++; return false; });
  }
  /* R132: конверт {t,from,to,ts,id,pts} + полезная нагрузка {name,text} — нагрузка не может подменить отправителя */
  function onlSend(t, to, pl, tries, keep, quiet) {
    if (!onl.active || !onl.key) return Promise.resolve(false);
    var sid = onl.sid;
    pl = pl || {};
    var m = {
      p: 'm1', id: sid + ':' + t + ':' + Date.now().toString(36) + Math.floor(Math.random() * 1679616).toString(36),
      t: t, from: deviceId(), to: String(to || ''), ts: Date.now(), pts: (pl.pts != null ? Number(pl.pts) : null),
      name: String(pl.name || ''), text: String(pl.text || '')
    };
    return onlSeal(m).then(function (body) {
      if (body.length > 4000) { if (!quiet) toast('Слишком большое сообщение для онлайн-режима', 'err'); return false; }
      if (!onl.active || sid !== onl.sid) return false;
      return onlPub(body, (tries == null ? 2 : tries), null,
        keep || function () { return onl.active && sid === onl.sid; }, quiet);
    })['catch'](function () { return false; });
  }
  function onlNotify() { try { notify(); } catch (e) { } }
  function onlPhase(p, sid) {
    if (sid != null && sid !== onl.sid) return;
    if (onl.phase === p) return;
    onl.phase = p; onlNotify();
  }
  function onlPeer(did) {
    if (!did) return null;
    var ids = Object.keys(st.peers), i, p;
    for (i = 0; i < ids.length; i++) { p = st.peers[ids[i]]; if (p && p.transport === 'mqtt' && p.did === did) return p; }
    return null;
  }
  function onlPeerByDid(did) {
    var p = onlPeer(did);
    return (p && p.status === 'open') ? p : null;
  }
  function onlConnected() {
    var ids = Object.keys(st.peers), i, p;
    for (i = 0; i < ids.length; i++) { p = st.peers[ids[i]]; if (p && p.status === 'open' && peerLive(p)) return true; }
    return false;
  }
  function onlCloseEs() {
    var sub = onl.es;
    onl.es = null; onl.subOk = false;
    if (!sub) return;
    try { mqttUnsubscribe(sub.topic, sub.onMsg); } catch (e) { }
    onlResetSub(sub.topic);
  }
  function onlRetry() {
    if (!onl.active) return;
    if (onl.retryTimer) return;
    var sid = onl.sid;
    var d = [2000, 4000, 8000, 15000][Math.min(onl.retry, 3)];
    onl.retry++;
    if (onl.role === 'host') onlPhase('err'); else onlNotify();
    onl.retryTimer = setTimeout(function () {
      onl.retryTimer = null;
      if (!onl.active || sid !== onl.sid) return;
      onlOpenEs();
    }, d);
  }
  function onlOpenEs() {
    if (!onl.active) return;
    if (onl.subBusy) return;
    onlCloseEs();
    var sid = onl.sid;
    onl.subBusy = true;
    onlPrep().then(function (ok) {
      if (!ok || !onl.active || sid !== onl.sid) { onl.subBusy = false; return; }
      return mqttEnsure().then(function () {
        if (!onl.active || sid !== onl.sid) { onl.subBusy = false; return; }
        var sub = {
          topic: onl.topic,
          onMsg: function (text) {
            if (onl.es !== sub || !onl.active || sid !== onl.sid) return;
            onl.lastEvent = Date.now(); onlCnt.lastEvent = onl.lastEvent;
            onlRecv(text);
          }
        };
        onl.es = sub;
        return mqttSubscribe(onl.topic, sub.onMsg).then(function (ok2) {
          onl.subBusy = false;
          if (onl.es !== sub || !onl.active || sid !== onl.sid) return;
          if (!ok2) { onlCnt.esErr = 'ошибка подписки MQTT'; onlCloseEs(); onlRetry(); return; }
          onl.subOk = true;
          onl.retry = 0; onl.lastEvent = Date.now();
          onlCnt.esOpen++; onlCnt.esErr = ''; onlCnt.lastEvent = onl.lastEvent;
          onl.upPrev = mqttState.up || 0;
          if (onl.role === 'host') onlPhase('live'); else onlNotify();
          onlAnnounce();
        });
      }, function () {
        onl.subBusy = false;
        if (!onl.active || sid !== onl.sid) return;
        onlCnt.esErr = 'нет брокера MQTT';
        if (onl.role === 'host') onlPhase('err'); else onlNotify();
        onlRetry();
      });
    })['catch'](function () { onl.subBusy = false; onlCnt.esErr = 'ошибка подготовки ключа'; onlRetry(); });
  }
  function onlRecv(data) {
    var body = String(data || '');
    if (!body) { onlCnt.igFmt++; return; }
    onlCnt.recv++;
    if (onl.seen[body]) { onlCnt.igDup++; return; }
    onl.seen[body] = 1;
    var keys = Object.keys(onl.seen);
    if (keys.length > 300) delete onl.seen[keys[0]];
    if (!onl.key || !onl.active) return;
    var sid = onl.sid;
    onlOpenEx(body).then(function (r) {
      if (!onl.active || sid !== onl.sid) return;
      var m = r.m;
      if (!m) { if (r.why === 'old') onlCnt.igOld++; else if (r.why === 'dec') onlCnt.igDec++; else onlCnt.igFmt++; return; }
      /* R132: сообщения старой сигнализации (build 131) и чужие форматы не обрабатываются */
      if (m.p !== 'm1') { onlCnt.igOld++; return; }
      if (m.from === deviceId()) { onlCnt.igNotMe++; return; }
      if (m.to && m.to !== deviceId()) { onlCnt.igNotMe++; return; }
      if (!m.to && m.t !== 'join' && m.t !== 'presence') { onlCnt.igNotMe++; return; }
      if (onl.role === 'host') onlHostMsg(m); else if (onl.role === 'guest') onlGuestMsg(m);
    });
  }
  /* R132: прямой протокол поверх MQTT. join → welcome → presence/say/ping/pong/leave/kick. WebRTC не участвует. */
  /* R82-W1: список кампаний гостя не зависит от активной сессии и отмены правок героя. */
  var ONL_CAMPAIGNS_KEY = 'sw.net.campaigns.v1', onlCampaigns = null;
  /* R82-W2: separate campaign rules cache; never apply to the player's own table. */
  var onlRulesRx = null, onlRulesReq = null;
  function onlRulesValid(v) {
    return !!(v && typeof v === 'object' && typeof v.sig === 'string' &&
      v.rules && typeof v.rules === 'object' && !Array.isArray(v.rules) &&
      v.states && typeof v.states === 'object' && !Array.isArray(v.states));
  }
  function onlCampaignText(v, max) {
    return typeof v === 'string' ? v.trim().slice(0, max) : '';
  }
  var rightKeys=['wo','fa','ben','sh','quill','profile','xp','money','gear'];
  function campaignRights(room){var o={};rightKeys.forEach(function(k){o[k]=true;});o.gear=room?.rights?.gear!==false;return o;}
  function netRights(raw,legacy){var o={};rightKeys.forEach(function(k){o[k]=raw&&typeof raw==='object'?raw[k]===true:!!legacy&&['wo','fa','ben','sh'].indexOf(k)>=0;});return o;}
  function savedCampaignRights(row){
    var rights=netRights(row.rights,row.allowMaster===true);
    // Missing gear preference used the campaign default before the first reload.
    if(row.rights==null||typeof row.rights==='object'&&!Array.isArray(row.rights)&&!Object.hasOwn(row.rights,'gear'))rights.gear=true;
    return rights;
  }
  SW.netRights=netRights;
  function rosterNorm(raw){return (Array.isArray(raw)?raw:[]).slice(0,20).filter(function(p){return p&&typeof p.did==='string'&&p.did.length<=80;}).map(function(p){return {did:p.did,name:onlCampaignText(p.name,48)||'Игрок',hero:onlCampaignText(p.hero,48),online:p.online===true};});}
  function publicNorm(raw){
    if(!raw)return null;
    if(typeof SW.publicWireData==='function')return SW.publicWireData(raw);
    if(typeof raw.notes!=='string')return null;
    return {notes:raw.notes.slice(0,2000),chronicle:(Array.isArray(raw.chronicle)?raw.chronicle:[]).slice(-30).filter(function(x){return x&&typeof x.id==='string'&&x.id.length<=80&&typeof x.text==='string'&&Number.isFinite(x.at);}).map(function(x){return {id:x.id,title:onlCampaignText(x.title,80),text:x.text.slice(0,600),at:x.at};})};
  }
  var publicRx=null,publicReq=null;
  function publicRequest(r){
    if(!r.publicRev||r.publicHave===r.publicRev)return;
    if(publicReq&&publicReq.sid===onl.sid&&publicReq.rev===r.publicRev&&Date.now()-publicReq.at<10000)return;
    publicReq={sid:onl.sid,rev:r.publicRev,at:Date.now()};
    onlSendOne('publicGet',onl.masterDid,{text:JSON.stringify({roomId:r.roomId,rev:r.publicRev})},1,onl.sid,true);
  }
  function publicSend(p,m){
    var r=onlCampaignHostRoom(),v;try{v=JSON.parse(m.text||'');}catch(e){return;}
    if(!p||p.kicked||p.status!=='open'||p.did!==m.from||m.to!==deviceId()||!r||!v||v.roomId!==r.id||v.rev!==r.publicRev||!(r.players||[]).some(function(x){return x&&x.did===p.did;}))return;
    var data=publicNorm(r.publicData||{notes:''});if(!data)return;
    var wire=onlB64(onlU8(JSON.stringify(data))),n=Math.ceil(wire.length/1800),sid=onl.sid,rev=r.publicRev;
    if(n>64)return;
    var job=Promise.resolve(true);for(var i=0;i<n;i++)(function(j){job=job.then(function(ok){if(!ok||sid!==onl.sid||r.publicRev!==rev||p.kicked)return false;return onlSendOne('publicPart',p.did,{text:JSON.stringify({roomId:r.id,rev:rev,i:j,n:n,part:wire.slice(j*1800,(j+1)*1800)})},1,sid,true);});})(i);
  }
  function publicReceive(m){
    if(m.to!==deviceId())return;
    var r=onlCampaignList().find(function(x){return x.code===onl.code&&x.masterDid===m.from;}),v;
    try{v=JSON.parse(m.text||'');}catch(e){return;}
    if(!r||!v||v.roomId!==r.roomId||v.rev!==r.publicRev||r.publicHave===v.rev||!Number.isInteger(v.n)||v.n<1||v.n>64||!Number.isInteger(v.i)||v.i<0||v.i>=v.n||typeof v.part!=='string'||v.part.length>1800||!/^[A-Za-z0-9+/=]+$/.test(v.part))return;
    if(!publicRx||publicRx.sid!==onl.sid||publicRx.rev!==v.rev||publicRx.n!==v.n)publicRx={sid:onl.sid,rev:v.rev,n:v.n,parts:new Array(v.n),count:0};
    var x=publicRx;if(x.parts[v.i]===undefined)x.count++;x.parts[v.i]=v.part;if(x.count!==x.n)return;publicRx=null;
    try{var data=publicNorm(JSON.parse(new TextDecoder().decode(onlUnb64(x.parts.join('')))));if(!data)return;var oldData=r.publicData,oldHave=r.publicHave;r.publicData=data;r.publicHave=v.rev;if(!onlCampaignSave()){r.publicData=oldData;r.publicHave=oldHave;publicReq=null;return;}onlNotify();}catch(e){}
  }
  /* b199 application operations on the existing authenticated MQTT messages.
     No topic, envelope, encryption, retry transport or public snapshot framing changes. */
  function publicReady(requested){
    if(!requested||!onl.active||onl.role!=='guest'||!onlConnected()||metadataSid!==onl.sid||!onl.masterDid)return false;
    var r=onlCampaignList().find(function(x){return x.code===onl.code&&x.masterDid===onl.masterDid;});
    return !!(r&&r.roomId&&r.roomId===requested.roomId&&r.masterDid===requested.masterDid&&r.code===requested.code&&Number(r.masterBuild)>=199);
  }
  function publicEdit(requested,cmd){
    if(!publicReady(requested)||!SW.publicCommandValid||!SW.publicCommandValid(cmd)||SW.publicCommandFits&&!SW.publicCommandFits(requested,cmd))return Promise.resolve(false);
    var text=JSON.stringify({roomId:requested.roomId,cmd:cmd});if(onlU8(text).length>2560)return Promise.resolve(false);
    return onlSendOne('publicEdit',onl.masterDid,{text:text},1,onl.sid,true);
  }
  function publicHostEdit(p,m){
    var r=onlCampaignHostRoom(),v;
    if(!battleAuthorized(p,m,r)||p.did!==m.from||!SW.publicApply||!SW.publicCommandValid||typeof m.text!=='string'||onlU8(m.text).length>2560)return;
    try{v=JSON.parse(m.text);}catch(e){return;}
    if(!v||v.roomId!==r.id||!SW.publicCommandValid(v.cmd))return;
    var reply=SW.publicApply(r,p.did,v.cmd);if(!reply)return;
    onlSendOne('publicAck',p.did,{text:JSON.stringify({roomId:r.id,id:v.cmd.id,result:reply})},1,onl.sid,true);
  }
  function publicGuestAck(m){
    var r=onlCampaignList().find(function(x){return x.code===onl.code&&x.masterDid===m.from;}),v;
    if(!r||m.to!==deviceId()||!SW.publicAck)return;
    try{v=JSON.parse(m.text||'');}catch(e){return;}
    if(!v||v.roomId!==r.roomId||!v.result||!Number.isSafeInteger(v.result.revision)||v.result.revision<0)return;
    if(!SW.publicAck(r,v))return;
    if(v.result.revision>r.publicRev){r.publicRev=v.result.revision;onlCampaignSave();}
    publicRequest(r);onlNotify();
  }
  function onlCampaignList() {
    if (onlCampaigns) return onlCampaigns;
    onlCampaigns = [];
    try {
      var rows = JSON.parse(localStorage.getItem(ONL_CAMPAIGNS_KEY) || '[]');
      if (!Array.isArray(rows)) return onlCampaigns;
      rows.forEach(function (r) {
        if (!r || typeof r.code !== 'string' || !/^[A-Z0-9]{8}$/.test(r.code)) return;
        if (onlCampaigns.some(function (x) { return x.code === r.code; })) return;
        onlCampaigns.push({ code: r.code, roomId: onlCampaignText(r.roomId, 80),
          name: onlCampaignText(r.name, 120) || 'Кампания', master: onlCampaignText(r.master, 80) || 'Мастер',
          masterDid: onlCampaignText(r.masterDid, 80), roster:rosterNorm(r.roster),rosterCount:Number.isSafeInteger(r.rosterCount)&&r.rosterCount>=rosterNorm(r.roster).length?r.rosterCount:null,rosterPartial:!!r.rosterPartial,chat:r.chat===true,masterBuild:onlCampaignText(r.masterBuild,12), allowMaster:r.allowMaster===true, rights:savedCampaignRights(r), joined: Number(r.joined) || 0,
          nameRev: Number(r.nameRev) || 0, rulesRev: Number(r.rulesRev) || 0,
          publicRev:Number(r.publicRev)||0,publicHave:publicNorm(r.publicData)?Number(r.publicHave)||0:0,publicData:publicNorm(r.publicData),
          rulesHave: onlRulesValid(r.rulesData) ? Number(r.rulesHave) || 0 : 0,
          rulesData: onlRulesValid(r.rulesData) ? r.rulesData : null });
      });
    } catch (e) { }
    return onlCampaigns;
  }
  function onlCampaignSave() {
    try { localStorage.setItem(ONL_CAMPAIGNS_KEY, JSON.stringify(onlCampaignList()));return true; }
    catch (e) { toast('Не удалось сохранить список кампаний на устройстве', 'err');return false; }
  }
  function onlCampaignForget(code) {
    var rows = onlCampaignList(), i = rows.findIndex(function (r) { return r.code === code; });
    if (i < 0) return false;
    var removed = rows.splice(i, 1)[0];
    onlCampaignSave();
    if (typeof SW.campaignHeroLeave === 'function') SW.campaignHeroLeave(removed);
    return true;
  }
  function onlCampaignHostRoom() {
    var rooms = SW.S && SW.S.rooms;
    if (!Array.isArray(rooms)) return null;
    return rooms.find(function (r) { return r && r.id === st.room && onlNorm(r.code) === onl.code; }) || null;
  }
  function onlCampaignHostText() {
    var room = onlCampaignHostRoom();
    if (!room) return '';
    var raw=(room.players||[]).filter(function(p){return p&&p.did;});
    var list=rosterNorm(raw.map(function(p){return {did:p.did,name:p.name,hero:p.heroName,online:!!onlPeerByDid(p.did)};}));
    var info={campaign:1,id:onlCampaignText(room.id,80),name:onlCampaignText(room.name,120)||'Партия',nameRev:Number(room.nameRev)||0,rulesRev:Number(room.rulesRev)||0,publicRev:Number(room.publicRev)||0,build:onlCampaignText(String(window.SW_BUILD||''),12),chat:true,roster:list,rosterCount:raw.length,rosterPartial:raw.length>list.length};
    while(encodeURIComponent(JSON.stringify(info)).length>2450&&list.length){list.pop();info.rosterPartial=true;}return JSON.stringify(info);
  }
  function onlCampaignChanged() {
    if (onl.active && onl.role === 'host') onlPresenceGo();
  }
  /* Ask only when the advertised revision is missing; retry on later heartbeats. */
  function onlRulesRequest(r) {
    if (!(r.rulesRev > 0) || r.rulesHave === r.rulesRev) return;
    if (onlRulesReq && onlRulesReq.sid === onl.sid && onlRulesReq.rev === r.rulesRev &&
        Date.now() - onlRulesReq.at < 10000) return;
    onlRulesReq = { sid: onl.sid, rev: r.rulesRev, at: Date.now() };
    onlSendOne('rulesGet', onl.masterDid, { text: JSON.stringify({ rev: r.rulesRev }) }, 1, onl.sid, true);
  }
  function onlRulesSend(p, m) {
    var room = onlCampaignHostRoom(), req;
    if (!p || p.kicked || p.status !== 'open' || !room || !onlRulesValid(room.rulesData)) return;
    try { req = JSON.parse(m.text); } catch (e) { return; }
    if (!req || req.rev !== room.rulesRev) return;
    var wire = onlB64(onlU8(JSON.stringify(room.rulesData))), total = Math.ceil(wire.length / 1800);
    if (!total || total > 128) return;
    var sid = onl.sid, rev = room.rulesRev;
    /* Each fragment is below the existing encrypted 4000-character envelope limit. */
    var job = Promise.resolve(true);
    for (var i = 0; i < total; i++) (function (idx) {
      job = job.then(function (ok) {
        if (!ok || sid !== onl.sid || !onl.active || p.kicked || room.rulesRev !== rev) return false;
        return onlSendOne('rulesPart', p.did, { text: JSON.stringify({rev:rev, i:idx, n:total,
          part:wire.slice(idx * 1800, (idx + 1) * 1800)}) }, 1, sid, true);
      });
    })(i);
  }
  function onlRulesReceive(m) {
    var r = onlCampaignList().find(function (x) { return x.code === onl.code; }), o;
    if (!r || r.masterDid !== m.from) return;
    try { o = JSON.parse(m.text); } catch (e) { return; }
    if (!o || o.rev !== r.rulesRev || r.rulesHave === o.rev || !Number.isInteger(o.n) ||
        o.n < 1 || o.n > 128 || !Number.isInteger(o.i) || o.i < 0 || o.i >= o.n ||
        typeof o.part !== 'string' || o.part.length > 1800 || !/^[A-Za-z0-9+/=]+$/.test(o.part)) return;
    if (!onlRulesRx || onlRulesRx.sid !== onl.sid || onlRulesRx.rev !== o.rev || onlRulesRx.n !== o.n)
      onlRulesRx = { sid:onl.sid, rev:o.rev, n:o.n, parts:new Array(o.n), count:0 };
    var rx = onlRulesRx;
    if (rx.parts[o.i] === undefined) rx.count++;
    rx.parts[o.i] = o.part;
    if (rx.count !== rx.n) return;
    onlRulesRx = null;
    try {
      var data = JSON.parse(new TextDecoder().decode(onlUnb64(rx.parts.join(''))));
      if (!onlRulesValid(data)) return;
      r.rulesData = data; r.rulesHave = o.rev;
      onlCampaignSave();
      if (typeof SW.syncCampaignHero === 'function') SW.syncCampaignHero(r);
      onlNotify();
    } catch (e) { }
  }
  var metadataSid=-1,metadataRefreshAt=0,metadataRefreshSid=-1;
  function onlRefreshMetadata(){
    if(!onl.active||onl.role!=='guest'||!onl.masterDid||!onl.key||!onl.subOk)return;
    if(metadataRefreshSid===onl.sid&&Date.now()-metadataRefreshAt<10000)return;
    metadataRefreshSid=onl.sid;metadataRefreshAt=Date.now();
    onlSendOne('join',onl.masterDid,{name:onl.name,text:JSON.stringify({hero:1,build:String(window.SW_BUILD||''),name:''})},2,onl.sid,true);
  }
  function onlCampaignRemember(m, allowNew) {
    if (!onl.active || onl.role !== 'guest' || onl.masterDid !== m.from || !/^[A-Z0-9]{8}$/.test(onl.code)) return;
    var rows = onlCampaignList(), r = rows.find(function (x) { return x.code === onl.code; });
    if (!r && !allowNew) return;
    var info = null, changed = false;
    try { var parsed = JSON.parse(m.text || ''); if (parsed && parsed.campaign === 1 && typeof parsed.id==='string' && parsed.id && parsed.id.length<=80) info = parsed; } catch (e) { }
    if (!r) {
      r = { code: onl.code, roomId: '', name: 'Кампания', master: 'Мастер', masterDid: '', joined: Date.now(), nameRev: 0, rulesRev: 0, rulesHave: 0, rulesData: null };
      r.rights=savedCampaignRights(r);
      rows.push(r); changed = true;
    }
    function update(k, v) { if (v && r[k] !== v) { r[k] = v; changed = true; } }
    update('master', onlCampaignText(m.name, 80));
    if(r.masterDid && r.masterDid!==m.from){delete battleViews[r.code];battleReq=null;battleRx=null;r.roomId='';r.masterBuild='';r.chat=false;r.rosterCount=null;r.roster=[];r.rosterPartial=false;r.allowMaster=false;r.rights=netRights(null,false);r.publicRev=0;r.publicHave=0;r.publicData=null;publicRx=null;publicReq=null;r.rulesRev=0;r.rulesHave=0;r.rulesData=null;r.nameRev=0;changed=true;}
    update('masterDid', onlCampaignText(m.from, 80));
    if (info) {
      metadataSid=onl.sid;
      if(r.roomId && r.roomId!==info.id){r.rosterCount=null;r.roster=[];r.rosterPartial=false;delete battleViews[r.code];battleReq=null;battleRx=null;r.allowMaster=false;r.rights=netRights(null,false);r.publicRev=0;r.publicHave=0;r.publicData=null;publicRx=null;publicReq=null;r.rulesRev=0;r.rulesHave=0;r.rulesData=null;r.nameRev=0;changed=true;}
      update('roomId', onlCampaignText(info.id, 80));
      var build=onlCampaignText(info.build,12);if(r.masterBuild!==build){r.masterBuild=build;changed=true;}
      var nr = Number(info.nameRev) || 0, rr = Number(info.rulesRev) || 0;
      if (nr >= (r.nameRev || 0)) { update('name', onlCampaignText(info.name, 120)); update('nameRev', nr); }
      if (rr > (r.rulesRev || 0)) update('rulesRev', rr);
      if(Number(info.publicRev)>(r.publicRev||0))update('publicRev',Number(info.publicRev));
      var roster=rosterNorm(info.roster),count=Number.isSafeInteger(info.rosterCount)&&info.rosterCount>=roster.length?info.rosterCount:null;if(r.rosterCount!==count){r.rosterCount=count;changed=true;}if(JSON.stringify(r.roster||[])!==JSON.stringify(roster)||r.rosterPartial!==!!info.rosterPartial||r.chat!==(info.chat===true)){r.roster=roster;r.rosterPartial=!!info.rosterPartial;r.chat=info.chat===true;changed=true;}
    }
    if (changed) {
      onlCampaignSave();
      if (typeof SW.syncCampaignHero === 'function') {try{SW.syncCampaignHero(r);}catch(e){console.warn('Campaign sheet sync:',e);}}
    }
    onlRulesRequest(r);publicRequest(r);battleRequest(false);
    if(info)guestChatFlush();
    return changed;
  }
  function onlPeerNew(did, name) {
    var id = 'm_' + String(did || '').replace(/[^a-z0-9]/gi, '').slice(0, 24);
    var p = { id: id, transport: 'mqtt', did: String(did || ''), name: String(name || ''), status: 'open', lastSeen: Date.now(), rtt: null, diag: newDiag() };
    p.diag.transport = 'mqtt';
    dmark(p, 'MQTT-участник создан');
    st.peers[id] = p;
    return p;
  }
  function onlPeerName(p, name) {
    if (!p) return false;
    var nm = String(name || '').replace(/^\s+|\s+$/g, '');
    if (!nm || nm === p.name) return false;
    p.name = nm; dmark(p, 'имя участника обновлено');
    if (onl.role === 'host') onlHello(p);
    onlNotify();
    return true;
  }
  function onlPeerTouch(p, name) {
    if (!p) return false;
    var nm = String(name || '').replace(/^\s+|\s+$/g, '');
    p.lastSeen = Date.now();
    onl.lastPeerMsg = p.lastSeen;
    if (p.status !== 'open') {
      if (nm) p.name = nm;
      p.status = 'open';
      dmark(p, 'участник снова в сети');
      toast('Связь с ' + (p.name || 'Игрок') + ' восстановлена', 'ok');
      onlHello(p);
      onlNotify();
      onlPresenceGo();
      return true;
    }
    if (nm) onlPeerName(p, name);
    return false;
  }
  function onlPeerOff(did, why) {
    var p = onlPeer(did), was = !!(p && p.status === 'open');
    if (!p) return false;
    p.status = 'off'; dmark(p, 'участник не в сети' + (why ? ': ' + why : ''));
    if (was) onlNotify();
    return was;
  }
  /* onhello — только при первом подключении и восстановлении после обрыва, не на каждый heartbeat */
  function onlHello(p) {
    var hs = (net && net.onhello) || [], i;
    dmark(p, 'получен hello');
    for (i = 0; i < hs.length; i++) { try { hs[i](p, { t: 'hello', name: p.name }); } catch (e) { } }
  }
  function onlPresStop() { if (onl.presTimer) { clearInterval(onl.presTimer); onl.presTimer = null; } }
  function onlPresStart() {
    onlPresStop();
    if (!onl.active) return;
    var sid = onl.sid;
    onl.presTimer = setInterval(function () {
      if (!onl.active || sid !== onl.sid) { onlPresStop(); return; }
      onlTick();
    }, 15000);
  }
  /* индикатор роли мастера обновляем текстом, без перерисовки модала (нет рекурсии hostOpen) */
  function onlStatusNow() {
    if (typeof document === 'undefined' || !document.getElementById) return;
    if (onl.role !== 'host') return;
    var el = document.getElementById('rm-online-status');
    if (el) el.textContent = onlStatus();
  }
  function onlAnnounce() {
    if (!onl.active) return;
    if (onl.role === 'guest') onlSendJoin();
    else onlPresenceGo();
  }
  function onlPresenceGo() {
    if (!onl.active || !onl.key || !onl.subOk || onl.presBusy) return;
    onl.presBusy = true;
    onl.presTries++;
    var id = 'pr' + onl.sid + ':' + onl.presTries + ':' + Date.now().toString(36);
    onl.presMsgId = id;
    onl.presDue = Date.now() + 30000;
    onlPresPeer(id, onl.sid);
    onl.presBusy = false;
  }
  /* R82-W5: compact, read-only snapshot. Accept only a bounded whitelist; never import a sheet. */
  function onlHeroStats(raw) {
    if (!raw || typeof raw !== 'object' || raw.v !== 1 || typeof raw.locked !== 'boolean' || typeof raw.shaken !== 'boolean') return null;
    var s = {v:1, locked:raw.locked, quill:raw.quill===true}, limits = {rank:[0,4], xp:[0,10000000], pace:[0,1000], parry:[-1000,1000],
      tough:[-1000,1000], armor:[-1000,1000], wounds:[0,4], fatigue:[0,3], bennies:[0,1000], pp:[0,100000], ppMax:[0,100000], formWounds:[0,1000]};
    for (var k in limits) {
      var i = raw[k], l = limits[k];
      if (!Number.isFinite(i) || i < l[0] || i > l[1]) return null;
      s[k] = i;
    }
    for(var k of ['heal257','greaterHeal257'])if(typeof raw[k]==='string'&&(raw[k]===''||SW.healReasonText251?.(raw[k])))s[k]=raw[k];
    const protectedState=raw.defense266;
    if(protectedState&&[0,2,4].includes(protectedState.shield)){
      const x=protectedState.invisible;
      s.defense266={shield:protectedState.shield,invisible:x&&[4,6].includes(x.notice)&&typeof x.id==='string'&&x.id.length>0&&x.id.length<=80?{id:x.id,notice:x.notice}:null};
    }
    const mobility=raw.mobility266;
    if(mobility&&[0,1,2].includes(mobility.speed)&&[0,1,2].includes(mobility.quickness))s.mobility266={speed:mobility.speed,quickness:mobility.quickness,running:[1,2].includes(mobility.running)?mobility.running:0};
    if(typeof raw.wild260==='boolean')s.wild260=raw.wild260;
    if(Number.isInteger(raw.attackPen)&&raw.attackPen>=0&&raw.attackPen<=5)s.attackPen=raw.attackPen;
    if(Number.isFinite(raw.size)&&raw.size>=-20&&raw.size<=1000)s.size=raw.size;
    var cb=raw.combat;if(cb&&typeof cb.active==='boolean'&&Number.isSafeInteger(cb.round)&&cb.round>=0&&cb.round<=1000000&&Number.isSafeInteger(cb.total)&&cb.total>=0&&cb.total<=1000&&Number.isSafeInteger(cb.left)&&cb.left>=0&&cb.left<=1000){function ammoRows(rows,max){return Array.isArray(rows)?rows.slice(0,max).filter(function(x){return x&&Number.isSafeInteger(x.count)&&x.count>=0&&x.count<=1000000;}).map(function(x){return {name:onlCampaignText(x.name,60),count:x.count,max:Number.isSafeInteger(x.max)&&x.max>=0&&x.max<=1000000?x.max:undefined};}):[];}s.combat={active:cb.active,round:cb.round,total:cb.total,left:cb.left,maneuver:onlCampaignText(cb.maneuver,60),effects:ammoRows(cb.effects,12),ammo:ammoRows(cb.ammo,15),weapons:ammoRows(cb.weapons,4)};}s.initEdges=Array.isArray(raw.initEdges)?['quick','levelHeaded','improvedLevelHeaded'].filter(function(k){return raw.initEdges.indexOf(k)>=0;}):[];s.incap=raw.incap===true;s.shaken = raw.shaken;s.states=Array.isArray(raw.states)?raw.states.slice(0,20).map(function(x){return onlCampaignText(x,60);}).filter(Boolean):[];if(Number.isFinite(raw.money)&&raw.money>=0&&raw.money<=1000000000)s.money=raw.money;
    if(Array.isArray(raw.summons)){if(raw.summons.length>5||raw.summons.some(function(x){return !x||['id','mid','powerId'].some(function(k){return typeof x[k]!=='string'||!x[k]||x[k].length>80;})||!Number.isInteger(x.remain)||x.remain<0||x.remain>100000||!Number.isInteger(x.wounds)||x.wounds<0||x.wounds>4||x.corpseId!=null&&(typeof x.corpseId!=='string'||x.corpseId.length>80);}))return null;
      if(new Set(raw.summons.map(function(x){return x.id;})).size!==raw.summons.length)return null;
      s.summons=raw.summons.map(function(x){return {id:x.id,mid:x.mid,powerId:x.powerId,remain:x.remain,wounds:x.wounds,ace:x.ace===true,corpseId:x.corpseId||null};});}
    s.form = onlCampaignText(raw.form,60);
    if(typeof raw.formId270==='string'&&raw.formId270.length<=80)s.formId270=raw.formId270;if(typeof raw.formMid272==='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(raw.formMid272))s.formMid272=raw.formMid272;
    if(typeof raw.maintenanceWeird270==='boolean')s.maintenanceWeird270=raw.maintenanceWeird270;
    if(Array.isArray(raw.maintenanceSelfRecords270)&&raw.maintenanceSelfRecords270.length<=80&&raw.maintenanceSelfRecords270.every(x=>typeof x==='string'&&x.length>0&&x.length<=80))s.maintenanceSelfRecords270=raw.maintenanceSelfRecords270.slice();
    if(Array.isArray(raw.smiteEnded271)&&raw.smiteEnded271.length<=250&&raw.smiteEnded271.every(x=>typeof x==='string'&&x.length>0&&x.length<=80))s.smiteEnded271=raw.smiteEnded271.slice();
    if(Array.isArray(raw.maintenancePending270)&&raw.maintenancePending270.length<=20&&raw.maintenancePending270.every(x=>typeof x==='string'&&x.length>0&&x.length<=80))s.maintenancePending270=raw.maintenancePending270.slice();
    s.attrs = {};
    var ats = ['agility','smarts','spirit','strength','vigor'];
    for (var a = 0; a < ats.length; a++) {
      var id = ats[a], val = raw.attrs && raw.attrs[id];
      if (typeof val !== 'string' || !val || val.length > 24) return null;
      s.attrs[id] = val;
    }
    return s;
  }
  /* Reuse the same validator when rendering the persisted cache. */
  SW.netHeroStats = onlHeroStats;
  function gearSig(c){
    var str=JSON.stringify([c.ge||[],c.ground||[]]),a=2166136261,b=5381;
    for(var i=0;i<str.length;i++){a=Math.imul(a^str.charCodeAt(i),16777619);b=Math.imul(b,33)^str.charCodeAt(i);}
    return 'g'+(a>>>0).toString(16).padStart(8,'0')+(b>>>0).toString(16).padStart(8,'0');
  }
  var gearDetailWanted=null;
  function gearSnapshot(c,full){
    var editBudget=12000,room=onlCampaignList().find(function(r){return r.code===onl.code&&r.masterDid===onl.masterDid;}),edit=full&&room&&Number(room.masterBuild)>=207&&SW.instanceEditable,all=SW.netGearRows?SW.netGearRows(c):((c.ge||[]).concat(c.ground||[]).map(function(g){return {g:g,place:''};})),rows=[];
    all.slice(0,full?2000:35).forEach(function(row){var g=row.g,it=SW.itemOf(c,g);if(!it||!g.uid||!Number.isInteger(g.qty)||g.qty<1)return;
      var x={uid:onlCampaignText(g.uid,80),name:onlCampaignText(it.n,full?160:44),qty:g.qty,place:onlCampaignText(row.place,full?160:32),take:!!(SW.netGearCanTake&&SW.netGearCanTake(c,g)),why:full&&SW.netGearTakeWhy?SW.netGearTakeWhy(c,g):undefined};
      if(edit){x.baseId=g.id;if(Number(room.masterBuild)>=229&&SW.handGrenade225?.(it)&&['equipped','quick','extract'].includes(SW.gearAccess(c,g)))x.areaReady=true;var def=SW.instanceEditable(c,g),bytes=def?onlU8(JSON.stringify(def)).length:0,wanted=gearDetailWanted&&gearDetailWanted.sid===onl.sid&&gearDetailWanted.roomId===room.roomId&&gearDetailWanted.uid===g.uid;
        if(def&&(wanted&&bytes<=24000||bytes<=editBudget)){x.editDef=def;if(!wanted)editBudget-=bytes;}}
      rows.push(x);
    });
    return {v:1,sig:gearSig(c),rows:rows,partial:rows.length!==all.length};
  }
  function onlInventory(raw){
    if(!raw||raw.v!==1||typeof raw.sig!=='string'||!/^g[0-9a-f]{16}$/.test(raw.sig)||!Array.isArray(raw.rows))return null;
    return {v:1,sig:raw.sig,partial:raw.partial===true||raw.rows.length>2000,rows:raw.rows.slice(0,2000).filter(function(x){return x&&typeof x.uid==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(x.uid)&&Number.isInteger(x.qty)&&x.qty>0&&x.qty<=100000;}).map(function(x){var rec={uid:x.uid,name:onlCampaignText(x.name,160),qty:x.qty,place:onlCampaignText(x.place,160),take:x.take===true,why:onlCampaignText(x.why,100)};
      if(typeof x.baseId==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(x.baseId)){rec.baseId=x.baseId;if(x.areaReady===true)rec.areaReady=true;if(SW.instancePatchValid&&SW.instancePatchValid(x.editDef)&&onlU8(JSON.stringify(x.editDef)).length<=24000)rec.editDef=x.editDef;}return rec;})};
  }
  SW.netInventory=onlInventory;
  SW.smiteSnapshot271=function(c,r){
    const active=(c.res.effects||[]).filter(e=>e.maintenanceLink270).map(e=>e.id);
    const hold=new Set();
    for(const row of SW.S.netAttackOutbox||[]){
      if(row.payload?.heroId!==c.id||row.roomId!==r.roomId||row.masterDid!==r.masterDid)continue;
      const diff=row.refund253?.changes?.find(x=>x.key==='effects');
      if(!Array.isArray(diff?.before)||!Array.isArray(diff.after))continue;
      for(const e of diff.before)if(e.powerId==='smite'&&e.maintenanceLink270&&!diff.after.some(x=>x.id===e.id))hold.add(e.id);
    }
    const seen=Array.from(new Set(active.concat([...hold])));
    return {seen:seen.slice(0,80),ended:(Array.isArray(c.res.smiteEnded271)?c.res.smiteEnded271:[]).filter(id=>!seen.includes(id)).slice(-250)};
  };
  function onlGuestHeroText(full) {
    var r = onlCampaignList().find(function (x) { return x.code === onl.code; });
    var c = r && typeof SW.campaignHero === 'function' ? SW.campaignHero(r) : null;
    var data = {hero:1, build:onlCampaignText(String(window.SW_BUILD||''),12), name:c ? onlCampaignText(c.name,60) || 'Без имени' : ''};
    if (!c) return JSON.stringify(data);
    data.heroId = onlCampaignText(c.id,80);data.rights=campaignRights(r);
    try {
      SW.withHeroRules(c, function () {
        var d = SW.dv(c), form = SW.formOf ? SW.formOf(c) : null, attrs = {};
        ['agility','smarts','spirit','strength','vigor'].forEach(function (id) {
          var fv = form && SW.formAt ? SW.formAt(c,id) : null;
          attrs[id] = SW.traitTxt(fv != null ? fv : SW.atBase(c,id), form ? 0 : (c.atB[id] || 0));
        });
        data.stats = onlHeroStats({v:1, locked:!!c.locked, quill:!!c.quillMode, rank:d.rk, xp:c.xp, pace:d.pace, parry:d.parry, tough:d.tough,
          armor:d.arm, size:d.size, defense266:Number(r?.masterBuild)>=266?SW.defensePowerInfo266?.(c.res.effects):undefined, mobility266:Number(r?.masterBuild)>=266?{...SW.mobilityEffects266?.(c.res.effects),running:c.combat.active?c.cmb.running266:0}:undefined, heal257:SW.magicHealReason251?.(c,'healing'),greaterHeal257:SW.magicHealReason251?.(c,'greaterHealing'),wounds:c.res.wo, fatigue:c.res.fa, attackPen:d.pen, shaken:SW.isShaken(c), wild260:!!c.wild, incap:(c.states||[]).indexOf('dying')>=0, bennies:c.res.ben, pp:c.res.pp, ppMax:d.ppM,
          summons:(c.summoned||[]).filter(function(s){return !s.isTransform&&!s.isDoppelganger&&s.mid&&s.powerId;}).slice(0,5).map(function(s){return {id:s.id,mid:s.mid,powerId:s.powerId,remain:Math.max(0,Math.trunc(s.remain||0)),wounds:Math.min(4,Math.max(0,Math.trunc(s.wounds||0))),ace:!!s.ace,corpseId:s.corpseId||null};}),combat:SW.combatPresence&&(function(){var cb=SW.combatPresence(c);if(!data.rights.gear){cb.ammo=[];cb.weapons=[];}return cb;})(),initEdges:SW.initEdges?SW.initEdges(c):(c.ed||[]).map(function(e){return e.id;}),states:(c.states||[]).slice(0,20).map(function(k){var st=SW.stateDef&&SW.stateDef(k);return st&&st.n||String(k);}),form:form && form.name || '', formMid272:Number(r?.masterBuild)>=272?form?.mid:undefined,formId270:Number(r?.masterBuild)>=270?(form?.id||''):undefined,maintenanceWeird270:Number(r?.masterBuild)>=270?SW.arcane(c)?.type==='weird':undefined,maintenanceSelfRecords270:Number(r?.masterBuild)>=270?SW.smiteSnapshot271(c,r).seen:undefined,smiteEnded271:Number(r?.masterBuild)>=271?SW.smiteSnapshot271(c,r).ended:undefined,maintenancePending270:Number(r?.masterBuild)>=270?(c.res.effects||[]).concat(c.summoned||[]).filter(e=>e.maintenanceLink270?.pending).map(e=>e.id).slice(0,20):undefined, formWounds:form ? (+form.wounds || 0) : 0, attrs:attrs,money:data.rights.money||data.rights.profile?c.money:undefined});
        if(data.rights.gear)data.inventory=gearSnapshot(c,full);
        if(data.rights.profile){
          var prof={v:1,money:Number.isFinite(c.money)?c.money:0,skills:[],edges:[],hinds:[],powers:[],states:[],skillIds:[],identity:[]};
          var keys=full?SW.allSkillIds(c):Object.keys(c.sk||{}).filter(function(k){return c.sk[k]>0;}).slice(0,30);
          keys.slice(0,1000).forEach(function(k){prof.skills.push([onlCampaignText(SW.skName(c,k),100),onlCampaignText(SW.skTxt(c,k),24)]);if(full&&/^[a-zA-Z0-9_-]{1,80}$/.test(k))prof.skillIds.push([k,onlCampaignText(SW.skName(c,k)+' · '+SW.skTxt(c,k),100)]);});
          if(full)(c.ks||[]).forEach(function(x){prof.skills.push([onlCampaignText(x.name,100),SW.traitTxt(x.v,x.b||0)]);});
          (c.ed||[]).slice(0,full?1000:24).forEach(function(x){var e=SW.ed(x.id);if(e)prof.edges.push(onlCampaignText(e.n+(x.count>1?' ×'+x.count:''),100));});
          (c.hi||[]).slice(0,full?1000:24).forEach(function(x){var h=SW.hd(x.id);if(h)prof.hinds.push(onlCampaignText(h.n+(x.s==='major'?' (тяж.)':x.s==='minor'?' (лег.)':''),100));});
          if(full){
            prof.identity=[c.concept,SW.RC[c.race]&&SW.RC[c.race].n,c.wild?'Дикая карта':'Статист'].filter(Boolean).map(function(x){return onlCampaignText(x,160);});
            prof.powers=(c.pw||[]).slice(0,1000).map(function(x){var p=SW.pwr(x.id);return p?onlCampaignText(p.n+' · '+p.pp+' ОС',160):'';}).filter(Boolean);
            prof.states=(c.states||[]).slice(0,1000).map(function(x){return onlCampaignText(SW.stateDef?SW.stateDef(x).n:String(x),100);});
            (c.res.effects||[]).slice(0,1000).forEach(function(x){if(x.name)prof.states.push(onlCampaignText(x.name+(x.remain?' · '+x.remain+' рнд':''),160));});
            prof.resources=['Харизма: '+d.cha,'Размер: '+d.size,'Бег: '+d.run].concat((c.res.extra||[]).slice(0,1000).map(function(x){return onlCampaignText(x.name,100)+': '+x.cur+'/'+x.max;}));
            SW.allHindIds(c).forEach(function(k){if(!(c.hi||[]).some(function(x){return x.id===k;})){var h=SW.hd(k);if(h)prof.hinds.push(onlCampaignText(h.n,100));}});
            prof.powerSkill=onlCampaignText(SW.powerSkillPolicy(c),100);
            prof.powerAttrs=SW.AT.map(function(a){var k='attr:'+a.id;return [k,onlCampaignText(SW.powerParamName(c,k)+' · '+SW.powerParamTxt(c,k),100)];});
            prof.powerSkillName=onlCampaignText(d.arc&&d.arc.sk?SW.powerParamName(c,d.arc.sk):'',100);
            prof.extraPower=!!(SW.extraPowerPoints&&SW.extraPowerPoints(c)>0&&!SW.arcane(c));
            prof.partial=keys.length>1000||(c.ed||[]).length>1000||(c.hi||[]).length>1000||(c.pw||[]).length>1000||(c.states||[]).length>1000;
          }
          data.profile=prof;
          while(!full && encodeURIComponent(JSON.stringify(data)).length>2450 && (prof.skills.length||prof.edges.length||prof.hinds.length)){
            prof.partial=true;var lists=[prof.skills,prof.edges,prof.hinds].sort(function(a,b){return b.length-a.length;});lists[0].pop();
          }
        }
        if(!full&&data.inventory){while(encodeURIComponent(JSON.stringify(data)).length>2450&&data.inventory.rows.length){data.inventory.rows.pop();data.inventory.partial=true;}}
      });
    } catch (e) { /* Name-only fallback keeps join/presence working even on an unusual sheet. */ }
    return JSON.stringify(data);
  }
  function onlProfile(raw){
    if(!raw||raw.v!==1||!Number.isFinite(raw.money))return null;
    function strings(k,max){return (Array.isArray(raw[k])?raw[k]:[]).slice(0,1000).map(function(x){return onlCampaignText(x,max);}).filter(Boolean);}
    function pairs(k){return (Array.isArray(raw[k])?raw[k]:[]).slice(0,2000).filter(function(x){return Array.isArray(x)&&typeof x[0]==='string'&&typeof x[1]==='string';}).map(function(x){return [onlCampaignText(x[0],100),onlCampaignText(x[1],100)];});}
    return {v:1,money:raw.money,partial:raw.partial===true,skills:pairs('skills'),edges:strings('edges',100),hinds:strings('hinds',100),powers:strings('powers',160),states:strings('states',160),resources:strings('resources',160),identity:strings('identity',160),skillIds:pairs('skillIds'),powerAttrs:pairs('powerAttrs').filter(function(x){return !!SW.powerAttrId(x[0]);}),powerSkill:onlCampaignText(raw.powerSkill,100),powerSkillName:onlCampaignText(raw.powerSkillName,100),extraPower:raw.extraPower===true};
  }
  SW.netProfile=onlProfile;
  var heroTx=null,heroRx=Object.create(null),heroSerial=0,heroFence=null;
  function attackFullText(r,sid){
    var full=onlGuestHeroText(true);
    if(Number(r.masterBuild)<204)return full;
    var data=JSON.parse(full);
    data.attackToken=heroFence&&heroFence.sid===sid&&heroFence.roomId===r.roomId?heroFence.token:'';
    return JSON.stringify(data);
  }
  function heroSendAck(room,p,rev){
    var data={roomId:room.id,rev:rev};
    if(Number(window.SW_BUILD)>=204&&Number(p.build)>=204){
      data.attackToken=p.attackToken||'';
      data.attackReady=!!(SW.netAttackRevisionReady&&SW.netAttackRevisionReady(room,p,rev));
      // Do not acknowledge a revision not committed to durable host storage.
      if(SW.save()===false)return;
    }
    onlSendOne('heroAck',p.did,{text:JSON.stringify(data)},1,onl.sid,true);
  }
  function attackFenceChanged(r,did){
    var p=(r.players||[]).find(function(x){return x.did===did;});
    if(!p||Number(p.build)<204)return;
    p.attackToken=uid();
    if(SW.save()===false)return;
    onlSendOne('snapshotReq',did,{text:JSON.stringify({roomId:r.id,attackToken:p.attackToken})},1,onl.sid,true);
  }
  function heroAttackAck(m){
    try{
      var ha=JSON.parse(m.text);
      if(!heroTx||heroTx.sid!==onl.sid||ha.roomId!==heroTx.roomId||ha.rev!==heroTx.rev)return;
      var wasReady=!!(heroTx.acked&&heroTx.attackReady);
      heroTx.acked=true;
      var r=battleRoom();
      if(!r||Number(r.masterBuild)<204)return;
      if(typeof ha.attackToken!=='string'||ha.attackToken.length>80)return;
      var sent=JSON.parse(heroTx.full);
      if(sent.attackToken!==ha.attackToken){
        heroFence={sid:onl.sid,roomId:r.roomId,token:ha.attackToken};heroTx=null;onlHeroChanged();if(wasReady)onlNotify();return;
      }
      heroTx.attackReady=ha.attackReady===true;
      // b259: repaint the order action when the authoritative sheet becomes ready.
      if(wasReady!==heroTx.attackReady)onlNotify();
    }catch(e){}
  }
  function sendHeroPresence(id,sid){
    var r=onlCampaignList().find(function(x){return x.code===onl.code&&x.masterDid===onl.masterDid;});
    if(!r||!(Number(r.masterBuild)>=160)||!r.roomId){onlSendOne('presence',onl.masterDid,{id:id,name:onl.name,text:onlGuestHeroText(false)},1,sid,true);return;}
    // Keep the pre-spend acknowledged snapshot frozen until the same-ID command
    // has a receipt. A post-spend presence must not overtake its own command.
    if(Number(r.masterBuild)>=204&&attackOutbox(r)&&Date.now()-attackOutbox(r).payload.at<=120000){battleAttackFlush(r);return;}
    var full=attackFullText(r,sid),data=JSON.parse(full);
    if(!data.heroId){heroTx=null;onlSendOne('presence',onl.masterDid,{name:onl.name,text:full},1,sid,true);return;}
    if(!heroTx||heroTx.sid!==sid||heroTx.roomId!==r.roomId||heroTx.full!==full){
      heroSerial=Math.max(Date.now(),heroSerial+1);
      heroTx={sid:sid,roomId:r.roomId,full:full,rev:heroSerial,wire:onlB64(onlU8(full))};
    }
    var tx=heroTx,compact={hero:1,build:data.build,name:data.name,heroId:data.heroId,rights:data.rights,fullRev:tx.rev},n=Math.ceil(tx.wire.length/1800);
    if(!n||n>128)compact.fullTooLarge=true;
    onlSendOne('presence',onl.masterDid,{name:onl.name,text:JSON.stringify(compact)},1,sid,true).then(function(ok){
      if(!ok||compact.fullTooLarge||heroTx!==tx||tx.sending||tx.acked)return;
      tx.sending=true;
      var job=Promise.resolve(true);
      for(var i=0;i<n;i++)(function(j){job=job.then(function(ok){
        if(!ok||heroTx!==tx||sid!==onl.sid)return false;
        return onlSendOne('heroPart',onl.masterDid,{text:JSON.stringify({roomId:tx.roomId,heroId:data.heroId,rev:tx.rev,i:j,n:n,part:tx.wire.slice(j*1800,(j+1)*1800)})},1,sid,true);
      });})(i);
      job.then(function(){tx.sending=false;},function(){tx.sending=false;});
    });
  }
  function receiveHeroPart(p,m){
    var room=onlCampaignHostRoom(),o;
    if(!room||!p||p.kicked||p.status!=='open'||m.to!==deviceId())return;
    try{o=JSON.parse(m.text);}catch(e){return;}
    var pl=(room.players||[]).find(function(x){return x&&x.did===p.did;});
    if(!pl||!o||o.roomId!==room.id||o.heroId!==pl.heroId||!Number.isSafeInteger(o.rev)||o.rev<(pl.heroFullWanted||0)||o.rev<=(pl.heroFullHave||0)||!Number.isInteger(o.n)||o.n<1||o.n>128||!Number.isInteger(o.i)||o.i<0||o.i>=o.n||typeof o.part!=='string'||o.part.length>1800||!/^[A-Za-z0-9+/=]+$/.test(o.part))return;
    var rx=heroRx[p.did];
    if(rx&&rx.sid===onl.sid&&rx.rev>o.rev)return;
    if(!rx||rx.sid!==onl.sid||rx.roomId!==room.id||rx.heroId!==o.heroId||rx.rev!==o.rev)rx=heroRx[p.did]={sid:onl.sid,roomId:room.id,heroId:o.heroId,rev:o.rev,n:o.n,parts:new Array(o.n),count:0};
    if(rx.n!==o.n)return;
    if(rx.parts[o.i]===undefined){rx.parts[o.i]=o.part;rx.count++;}
    else if(rx.parts[o.i]!==o.part){delete heroRx[p.did];return;}
    if(rx.count!==rx.n)return;
    delete heroRx[p.did];
    try{
      var data=JSON.parse(new TextDecoder().decode(onlUnb64(rx.parts.join(''))));
      if(!data||data.heroId!==pl.heroId||data.hero!==1||!onlHeroStats(data.stats)||JSON.stringify(netRights(data.rights,false))!==JSON.stringify(pl.heroRights))return;
      if((pl.heroRights.profile&&!onlProfile(data.profile))||(pl.heroRights.gear&&!onlInventory(data.inventory)))return;
      onlRememberHero(p,{text:JSON.stringify(data),ts:Math.max(Number(m.ts)||0,pl.heroAt||0)},o.rev);
      if(pl.heroFullHave===o.rev)heroSendAck(room,pl,o.rev);
    }catch(e){}
  }
  function onlRememberHero(p,m,fullRev) {
    var room = onlCampaignHostRoom(), data;
    if (!room || !p || p.kicked || !Array.isArray(room.players)) return;
    try { data = JSON.parse(m.text || ''); } catch(e) { return; }
    if (!data || data.hero !== 1 || typeof data.name !== 'string') return;
    var pl = room.players.find(function (x) { return x && x.did === p.did; });
    var ts = Number(m.ts) || Date.now(), name = onlCampaignText(data.name,60);
    if (!pl || ts < (pl.heroAt || 0)) return;
    var id = onlCampaignText(data.heroId,80), stats = name && id ? onlHeroStats(data.stats) : null;
    var changed = pl.heroName !== name, build=onlCampaignText(data.build,12), same = name && (id ? id === pl.heroId : !changed);
    if(Number.isSafeInteger(data.fullRev)&&data.fullRev>0&&same&&data.fullRev<(pl.heroFullWanted||0))return;
    if((pl.build||'')!==build){pl.build=build;changed=true;}
    if(Number.isSafeInteger(data.fullRev)&&data.fullRev>0){
      if(!same){delete pl.heroStats;delete pl.heroStatsAt;delete pl.heroProfile;delete pl.heroInventory;delete pl.heroFullHave;delete pl.heroAttackToken;delete pl.attackToken;delete heroRx[p.did];}
      var nr=netRights(data.rights,false);
      if(!nr.profile&&pl.heroProfile){delete pl.heroProfile;changed=true;}if(!nr.gear&&pl.heroInventory){delete pl.heroInventory;changed=true;}if(JSON.stringify(pl.heroRights)!==JSON.stringify(nr))changed=true;
      pl.heroId=id;pl.heroName=name;pl.heroRights=nr;pl.heroAt=ts;pl.heroReceivedAt=Date.now();
      var wanted=pl.heroFullWanted;
      pl.heroFullWanted=data.fullRev;pl.heroFullTooLarge=data.fullTooLarge===true;
      if(!same||wanted!==data.fullRev||changed){SW.save();onlNotify();}
      if(pl.heroFullHave===data.fullRev)heroSendAck(room,pl,data.fullRev);
      return;
    }
    if(fullRev){if(fullRev<(pl.heroFullWanted||0))return;pl.heroFullWanted=fullRev;pl.heroFullHave=fullRev;pl.heroFullTooLarge=false;
      if(typeof data.attackToken==='string'&&data.attackToken.length<=80)pl.heroAttackToken=data.attackToken;else delete pl.heroAttackToken;
      changed=true;}
    else {delete pl.heroFullWanted;delete pl.heroFullHave;delete pl.heroFullTooLarge;delete pl.heroAttackToken;delete heroRx[p.did];}

    if (stats) {
      if (!same || JSON.stringify(pl.heroStats) !== JSON.stringify(stats)) {
        pl.heroStats = stats; pl.heroStatsAt = Date.now(); changed = true;
      }
    } else if (!same && pl.heroStats) {
      delete pl.heroStats; delete pl.heroStatsAt; changed = true;
    }
    if (id !== (pl.heroId || '') && (id || !same)) { pl.heroId = id; changed = true; }
    var rights=data.rights&&id&&name?netRights(data.rights,false):null,profile=rights&&rights.profile?onlProfile(data.profile):null;
    if(JSON.stringify(pl.heroRights||null)!==JSON.stringify(rights)){pl.heroRights=rights;changed=true;}
    if(JSON.stringify(pl.heroProfile||null)!==JSON.stringify(profile)){pl.heroProfile=profile;changed=true;}
    var inventory=rights&&rights.gear?onlInventory(data.inventory):null;
    if(JSON.stringify(pl.heroInventory||null)!==JSON.stringify(inventory)){pl.heroInventory=inventory;changed=true;}
    pl.heroAt = ts; pl.heroName = name; pl.heroReceivedAt=Date.now();
    if(stats&&SW.netSummonReconcile&&SW.netSummonReconcile(room,pl,stats))changed=true;
    if (changed && typeof SW.save === 'function') { SW.save(); onlNotify(); }
  }
  function requestHero(did){
    var r=onlCampaignHostRoom(),p=onlPeer(did);
    if(!r||!onl.active||onl.role!=='host'||!p||p.status!=='open'||p.kicked||!(r.players||[]).some(function(x){return x&&x.did===did;}))return false;
    onlSendOne('snapshotReq',did,{text:r.id},1,onl.sid,true);return true;
  }
  function onlHeroChanged() {
    if (onl.active && onl.role === 'guest' && onl.masterDid) onlPresenceGo();
  }
  function onlPresPeer(id, sid) {
    if (!onl.active || sid !== onl.sid) return;
    var ids = Object.keys(st.peers), i, p, n = 0;
    if (onl.role === 'guest') {
      guestChatFlush();
      if (onl.masterDid) sendHeroPresence(id,sid);
      return;
    }
    var info = onlCampaignHostText();
    for (i = 0; i < ids.length; i++) {
      p = st.peers[ids[i]];
      if (p && p.transport === 'mqtt' && p.did && p.status === 'open') { n++; onlSendOne('presence', p.did, { id: id, name: onl.name, text: info }, 1, sid, true); }
    }
    if (!n && onl.lastJoinDid) onlSendOne('presence', onl.lastJoinDid, { id: id, name: onl.name, text: info }, 1, sid, true);
  }
  function onlSendOne(t, to, pl, tries, sid, quiet) {
    if (!onl.active || sid !== onl.sid) return Promise.resolve(false);
    return onlSend(t, to, pl, tries, function () { return onl.active && sid === onl.sid; }, quiet);
  }
  /* R82-W9: адресные сообщения с подтверждением сохранения, не чтения. */
  var noticeSent=Object.create(null), NOTICE_KEY='sw.net.notices.v1', NOTICE_LIMIT=100;
  function noticeKind(k){return ['normal','good','bad','story'].indexOf(k)>=0?k:'normal';}
  function noticeRead(){
    try {var a=JSON.parse(localStorage.getItem(NOTICE_KEY)||'[]');return Array.isArray(a)?a:[];}catch(e){return [];}
  }
  var CHAT_KEY='sw.net.guestChat.v1',guestChatSent=Object.create(null);
  function guestChatRead(){try{var a=JSON.parse(localStorage.getItem(CHAT_KEY)||'[]');return Array.isArray(a)?a:[];}catch(e){return [];}}
  function guestChatSave(rows){try{localStorage.setItem(CHAT_KEY,JSON.stringify(rows));return true;}catch(e){return false;}}
  function guestChatRoom(){return onlCampaignList().find(function(r){return r.code===onl.code&&r.masterDid===onl.masterDid;});}
  function guestChatFlush(){
    if(!onl.active||onl.role!=='guest'||!onlConnected())return;
    var r=guestChatRoom();if(!r||!r.roomId||metadataSid!==onl.sid){onlRefreshMetadata();return;}if(!r.chat)return;
    guestChatRead().filter(function(x){return x.roomId===r.roomId&&x.masterDid===r.masterDid&&!x.acked;}).slice(0,5).forEach(function(x){
      if(guestChatSent[x.id]&&Date.now()-guestChatSent[x.id]<8000)return;guestChatSent[x.id]=Date.now();
      onlSendOne('guestChat',r.masterDid,{text:JSON.stringify({id:x.id,roomId:r.roomId,to:x.to,text:x.message})},1,onl.sid,true);
    });
  }
  function guestChatQueue(to,text){
    var r=guestChatRoom();text=onlCampaignText(text,300);
    if(!onl.active||onl.role!=='guest')return {ok:false,why:'Сначала подключитесь к кампании'};
    if(!r||!r.roomId||!r.chat){onlRefreshMetadata();return {ok:false,why:metadataSid===onl.sid&&r&&r.roomId?'Мастер не объявил поддержку чата':'Ожидаем сведения о мастере; повторите отправку после восстановления связи'};}
    var target=(r.roster||[]).find(function(x){return x.did===to;});
    if(!text||!(to==='all'||to==='master'||target&&to!==deviceId()))return {ok:false,why:'Введите текст и выберите участника'};
    var rows=guestChatRead(),pending=rows.filter(function(x){return !x.acked;});if(pending.length>=50)return {ok:false,why:'Очередь сообщений заполнена'};
    var label=to==='all'?'Всем':to==='master'?'Мастеру':target.name;
    var row={id:uid(),roomId:r.roomId,masterDid:r.masterDid,to:to,message:text,text:label+': '+text,kind:'normal',at:Date.now(),outgoing:true,acked:0};
    if(!guestChatSave(rows.filter(function(x){return !!x.acked;}).slice(-200).concat(pending,[row])))return {ok:false,why:'Не удалось сохранить сообщение'};
    if(metadataSid!==onl.sid)onlRefreshMetadata();guestChatFlush();onlNotify();return {ok:true};
  }
  function guestChatAck(m){
    var r=guestChatRoom(),v;try{v=JSON.parse(m.text||'');}catch(e){return;}
    if(!r||m.from!==r.masterDid||m.to!==deviceId()||!v||v.roomId!==r.roomId||['accepted','rejected'].indexOf(v.status)<0)return;
    var rows=guestChatRead(),x=rows.find(function(a){return a.id===v.id&&a.roomId===r.roomId&&a.masterDid===r.masterDid;});
    if(x&&!x.acked){x.acked=Date.now();x.rejected=v.status==='rejected';if(guestChatSave(rows)){delete guestChatSent[x.id];guestChatFlush();onlNotify();}}
  }
  function hostGuestChat(p,m){
    var r=onlCampaignHostRoom(),v;if(!r||!p||p.kicked||p.status!=='open'||m.to!==deviceId()||!(r.players||[]).some(function(x){return x.did===p.did;}))return;
    try{v=JSON.parse(m.text||'');}catch(e){return;}
    if(!v||v.roomId!==r.id||typeof v.id!=='string'||!v.id||v.id.length>80||typeof v.to!=='string'||!onlCampaignText(v.text,300)||v.text.length>300)return;
    function ack(status){onlSendOne('guestChatAck',p.did,{text:JSON.stringify({id:v.id,roomId:r.id,status:status})},1,onl.sid,true);}
    var logs=Array.isArray(r.guestMessages)?r.guestMessages:[],old=logs.find(function(x){return x.id===v.id&&x.did===p.did;});if(old){ack('accepted');return;}
    var all=(r.players||[]).filter(function(x){return x&&x.did&&x.did!==p.did;});
    var targets=v.to==='master'?[]:v.to==='all'?all:all.filter(function(x){return x.did===v.to;});
    if(v.to!=='master'&&v.to!=='all'&&!targets.length){ack('rejected');return;}
    var rows=r.noticeOutbox||[],pending=rows.filter(function(x){return x&&!x.acked;});if(pending.length+targets.length>NOTICE_LIMIT)return;
    var capacity=NOTICE_LIMIT-pending.length-targets.length,done=capacity?rows.filter(function(x){return x&&x.acked;}).slice(-capacity):[];
    var sender=onlCampaignText(p.name,48)||'Игрок',text=sender+': '+v.text,oldRows=r.noticeOutbox,oldLogs=r.guestMessages;
    r.noticeOutbox=done.concat(pending,targets.map(function(x){return {id:uid(),did:x.did,name:onlCampaignText(x.name,80),sender:sender,text:text,kind:'normal',at:Date.now(),acked:0};}));
    r.guestMessages=logs.concat([{id:v.id,did:p.did,name:sender,sender:sender,text:(v.to==='all'?'Всем':v.to==='master'?'Мастеру':(targets[0].name||'Игрок'))+' · '+v.text,kind:'normal',at:Date.now(),acked:Date.now(),incoming:true}]).slice(-2000);
    try{localStorage.setItem(SW.KEY,JSON.stringify(SW.S));}catch(e){r.noticeOutbox=oldRows;r.guestMessages=oldLogs;return;}
    ack('accepted');targets.forEach(function(x){noticeFlush(onlPeer(x.did));});
    if(v.to==='all'||v.to==='master'){if(SW.netNoticeToast)SW.netNoticeToast({kind:'normal',text:text,sender:sender});else toast(text,'i');}
    SW.save();onlNotify();
  }
  function noticeList(code,all){
    var r=onlCampaignList().find(function(x){return x.code===code;});if(!r)return [];
    var rows=noticeRead().concat(guestChatRead()).concat((SW.S.netReceipts||[]).filter(function(x){return x && x.notice;}).map(function(x){return x.notice;}))
      .filter(function(x){return x && x.roomId===r.roomId && x.masterDid===r.masterDid;}).sort(function(a,b){return a.at-b.at;});return all?rows:rows.slice(-100);
  }
  function noticeReceive(m){
    if(m.to!==deviceId() || !onl.masterDid || m.from!==onl.masterDid)return;
    var r=onlCampaignList().find(function(x){return x.code===onl.code && x.masterDid===onl.masterDid;}),v;
    try{v=JSON.parse(m.text||'');}catch(e){return;}
    if(!r||!r.roomId||v&&v.roomId!==r.roomId){onlRefreshMetadata();return;}
    if(!v || typeof v.id!=='string' || !v.id || v.id.length>80 ||
      typeof v.text!=='string' || !v.text.trim() || v.text.length>400)return;
    var rows=noticeRead(),old=rows.some(function(x){return x && x.roomId===r.roomId && x.masterDid===r.masterDid && x.id===v.id;});
    if(!old){
      var rec={id:v.id,roomId:r.roomId,masterDid:r.masterDid,text:v.text,sender:onlCampaignText(v.sender,48),kind:noticeKind(v.kind),at:Date.now()};
      rows.push(rec);
      try{localStorage.setItem(NOTICE_KEY,JSON.stringify(rows.slice(-1000)));}catch(e){toast('Не удалось сохранить уведомление','err');return;}
      if(SW.netNoticeToast)SW.netNoticeToast(rec);else toast(rec.text,'i');
      onlNotify();
    }
    onlSendOne('noticeAck',onl.masterDid,{text:JSON.stringify({id:v.id,roomId:r.roomId})},1,onl.sid,true);
  }
  function noticeFlush(p){
    var r=onlCampaignHostRoom();
    if(!r || !p || p.kicked || p.status!=='open' || !onl.active || onl.role!=='host' ||
      !(r.players||[]).some(function(x){return x && x.did===p.did;}))return;
    var now=Date.now();
    (r.noticeOutbox||[]).filter(function(x){return x && x.did===p.did && !x.acked;}).slice(0,8).forEach(function(x){
      if(noticeSent[x.id] && now-noticeSent[x.id]<8000)return;
      noticeSent[x.id]=now;
      onlSendOne('notice',p.did,{text:JSON.stringify({id:x.id,roomId:r.id,text:x.text,kind:x.kind,sender:x.sender||''})},1,onl.sid,true);
    });
  }
  function noticeQueue(did,text,kind){
    var r=onlCampaignHostRoom();
    if(!r || !onl.active || onl.role!=='host')return {ok:false,why:'Откройте онлайн-сессию мастера'};
    text=onlCampaignText(text,400);if(!text)return {ok:false,why:'Введите текст'};
    var targets=(r.players||[]).filter(function(p){return p && p.did && (!did || p.did===did);});
    if(!targets.length)return {ok:false,why:'Нет получателей'};
    var rows=Array.isArray(r.noticeOutbox)?r.noticeOutbox:[];
    var pending=rows.filter(function(x){return x && !x.acked;});
    if(pending.length+targets.length>NOTICE_LIMIT)return {ok:false,why:'Очередь заполнена, дождитесь доставки'};
    var done=rows.filter(function(x){return x && x.acked;}).slice(-Math.max(0,NOTICE_LIMIT-pending.length-targets.length));
    if(NOTICE_LIMIT-pending.length-targets.length===0)done=[];
    r.noticeOutbox=done.concat(pending);
    targets.forEach(function(p){
      r.noticeOutbox.push({id:uid(),did:p.did,name:onlCampaignText(p.name,80),text:text,kind:noticeKind(kind),at:Date.now(),acked:0});
    });
    SW.save();
    targets.forEach(function(p){noticeFlush(onlPeer(p.did));});
    onlNotify();return {ok:true,count:targets.length};
  }
  function noticeAck(p,m){
    var r=onlCampaignHostRoom(),v;
    if(!p || p.kicked || !r || m.to!==deviceId())return;
    try{v=JSON.parse(m.text||'');}catch(e){return;}
    if(!v || v.roomId!==r.id)return;
    var x=(r.noticeOutbox||[]).find(function(x){return x && x.id===v.id && x.did===p.did;});
    if(x && !x.acked){x.acked=Date.now();delete noticeSent[x.id];SW.save();onlNotify();noticeFlush(p);}
  }
  /* R82-W10: CAS on the guest's authoritative sheet; durable receipt and sheet written together. */
  var resourceSent=Object.create(null), resourceFields={wo:['Раны','wounds',3],fa:['Усталость','fatigue',2],ben:['Фишки','bennies',1000],sh:['Шок','shaken',1],quill:['Перо рассказчика','quill',1],xp:['Опыт','xp',10000000],money:['Деньги','money',1000000000]};
  function resourceValid(field,v){return Object.prototype.hasOwnProperty.call(resourceFields,field) && ((field==='sh'||field==='quill')?typeof v==='boolean':(field==='money'?Number.isFinite(v):Number.isInteger(v))&&v>=0&&v<=resourceFields[field][2]);}
  function resourceDeltaOK(field,delta){return field==='sh'||field==='quill'?delta===0||delta===1:field==='money'?Number.isFinite(delta)&&Math.abs(delta-Math.round(delta))<1e-6&&Math.round(delta)!==0&&Math.abs(delta)<=10000000:field==='xp'?Number.isInteger(delta)&&delta!==0&&Math.abs(delta)<=1000:delta===1||delta===-1;}
  function resourceText(f,v){return resourceFields[f][0]+': '+((f==='sh'||f==='quill')?(v?'да':'нет'):v);}
  function resourcePermission(code,allow,field){
    var r=onlCampaignList().find(function(x){return x.code===code;});if(!r)return false;
    var rights=netRights(r.rights,r.allowMaster);
    if(field){if(rightKeys.indexOf(field)<0)return false;rights[field]=!!allow;}
    else ['wo','fa','ben','sh'].forEach(function(k){rights[k]=!!allow;});
    var oldRights=r.rights,oldAllow=r.allowMaster;
    r.rights=rights;r.allowMaster=['wo','fa','ben','sh'].every(function(k){return rights[k];});
    try{localStorage.setItem(ONL_CAMPAIGNS_KEY,JSON.stringify(onlCampaignList()));}catch(e){r.rights=oldRights;r.allowMaster=oldAllow;toast('Не удалось сохранить разрешения','err');return false;}
    onlHeroChanged();onlNotify();return true;
  }
  function resourceFlush(p){
    var r=onlCampaignHostRoom();if(!r||!p||p.kicked||p.status!=='open'||onl.role!=='host'||!onl.active)return;
    if(!(r.players||[]).some(function(x){return x&&x.did===p.did;}))return;
    var x=(r.resourceOutbox||[]).find(function(x){return x.did===p.did&&!x.result;});
    if(!x || (resourceSent[x.id] && Date.now()-resourceSent[x.id]<8000))return;
    resourceSent[x.id]=Date.now();
    onlSendOne('resource',p.did,{text:JSON.stringify({id:x.id,roomId:r.id,heroId:x.heroId,field:x.field,expected:x.expected,value:x.value,mode:x.mode,text:x.text,kind:x.kind,woundStamp257:x.woundStamp257})},1,onl.sid,true);
  }
  function resourceQueue(did,field,delta,mode,text,kind){
    var r=onlCampaignHostRoom(),p=r && (r.players||[]).find(function(x){return x && x.did===did;}),s=p&&onlHeroStats(p.heroStats);
    if(!onl.active||onl.role!=='host'||!s||(!s.locked&&!(field==='quill'&&s.quill))||!p.heroId||!Object.prototype.hasOwnProperty.call(resourceFields,field))return {ok:false,why:'Нет готового героя в активной кампании'};
    if(p.heroFullWanted&&p.heroFullWanted!==p.heroFullHave)return {ok:false,why:'Ожидается актуальный снимок героя'};
    if(p.heroRights&&!netRights(p.heroRights,false)[field])return {ok:false,why:'Игрок не разрешил это действие'};
    if(['silent','auto','custom','both'].indexOf(mode)<0)return {ok:false,why:'Выберите уведомление'};
    text=onlCampaignText(text,340);if((mode==='custom'||mode==='both')&&!text)return {ok:false,why:'Введите текст'};
    var prev=s[resourceFields[field][1]],value=(field==='sh'||field==='quill')?delta===1:prev+delta;
    if(!resourceValid(field,prev)||!resourceValid(field,value)||prev===value|| !resourceDeltaOK(field,delta))return {ok:false,why:'Изменение выходит за допустимые пределы или не требуется'};
    return resourceEnqueue(r,p,field,prev,value,mode,text,kind);
  }
  function requestGearDetail(did,item){
    var r=onlCampaignHostRoom(),p=r&&(r.players||[]).find(function(x){return x.did===did;});
    if(!onl.active||onl.role!=='host'||!p||Number(p.build)<207||!p.heroRights||!p.heroRights.gear||!p.heroInventory||!p.heroInventory.rows.some(function(x){return x.uid===item;}))return false;
    onlSendOne('snapshotReq',did,{text:JSON.stringify({roomId:r.id,gearUid:item})},1,onl.sid,true);return true;
  }
  function gearEditValue(v){return !!(v&&typeof v==='object'&&typeof v.uid==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(v.uid)&&typeof v.baseId==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(v.baseId)&&SW.instancePatchValid&&SW.instancePatchValid(v.patch)&&Object.keys(v.patch).length&&onlU8(JSON.stringify(v)).length<=1600);}
  function inventoryEditQueue(did,expected,value){
    var r=onlCampaignHostRoom(),p=r&&(r.players||[]).find(function(x){return x.did===did;}),s=p&&onlHeroStats(p.heroStats),inv=p&&onlInventory(p.heroInventory);
    if(!onl.active||onl.role!=='host'||!p||Number(p.build)<207||!s||!s.locked||!p.heroRights||!p.heroRights.gear||!inv||inv.sig!==expected||!p.heroFullHave||p.heroFullWanted!==p.heroFullHave)return {ok:false,why:'Нужен актуальный снимок и новая сборка игрока'};
    if(!gearEditValue(value))return {ok:false,why:'Изменение невалидно или слишком длинное для сетевой операции; сократите или разделите правку'};
    var row=inv.rows.find(function(x){return x.uid===value.uid&&x.baseId===value.baseId&&x.editDef;});if(!row)return {ok:false,why:'Запросите актуальные данные экземпляра'};
    return resourceEnqueue(r,p,'gearEdit',expected,value,'auto','','normal','Редактирование: '+row.name);
  }
  function inventoryQueue(did,expected,value,mode,text,kind){
    var r=onlCampaignHostRoom(),p=r&&(r.players||[]).find(function(x){return x&&x.did===did;}),s=p&&onlHeroStats(p.heroStats),inv=p&&onlInventory(p.heroInventory);
    if(!onl.active||onl.role!=='host'||!s||!s.locked||!p.heroId||!p.heroRights||!p.heroRights.gear||!inv||inv.sig!==expected||(p.heroFullWanted&&p.heroFullWanted!==p.heroFullHave))return {ok:false,why:'Нужен актуальный снимок инвентаря и разрешение игрока'};
    if(!gearValue(value)||['silent','auto','custom','both'].indexOf(mode)<0)return {ok:false,why:'Недопустимое действие'};
    var id=value.slice(5);
    if(value.indexOf('give:')===0&&(!SW.find(SW.GE,id)||!SW.gd(id)||(SW.S.custom.gear||[]).some(function(x){return x.id===id;})))return {ok:false,why:'Можно выдавать только стандартные предметы'};
    if(value.indexOf('take:')===0&&!inv.rows.some(function(x){return x.uid===id&&x.take;}))return {ok:false,why:'Предмет нельзя изъять дистанционно'};
    text=onlCampaignText(text,340);if((mode==='custom'||mode==='both')&&!text)return {ok:false,why:'Введите текст'};
    var label=value.indexOf('give:')===0?'Выдать: '+SW.gd(id).n:'Изъять: '+(inv.rows.find(function(x){return x.uid===id;})||{}).name;return resourceEnqueue(r,p,'gear',expected,value,mode,text,kind,label);
  }
  function powerPolicyValid(v){return typeof v==='string'&&/^(none|choice|fixed:(?:[a-zA-Z0-9_-]{1,80}|attr:(?:agility|smarts|spirit|strength|vigor)))$/.test(v);}
  function powerSkillQueue(did,expected,value){
    var r=onlCampaignHostRoom(),p=r&&(r.players||[]).find(function(x){return x&&x.did===did;}),s=p&&onlHeroStats(p.heroStats),pr=p&&onlProfile(p.heroProfile);
    if(!onl.active||onl.role!=='host'||!s||!s.quill||!p.heroRights||!p.heroRights.quill||!pr||!pr.extraPower||!p.heroFullHave||p.heroFullWanted!==p.heroFullHave||pr.powerSkill!==expected)return {ok:false,why:'Откройте Перо и дождитесь актуального досье'};
    if(!powerPolicyValid(value)||value===expected||(value.indexOf('fixed:')===0&&!pr.skillIds.concat(pr.powerAttrs).some(function(x){return x[0]===value.slice(6);})))return {ok:false,why:'Недопустимый параметр или настройка не изменена'};
    return resourceEnqueue(r,p,'powerSkill',expected,value,'auto','','normal','Параметр применения силы');
  }
  function gearValue(v){return typeof v==='string'&&/^(give|take):[a-zA-Z0-9_-]{1,80}$/.test(v);}
  function resourceEnqueue(r,p,field,prev,value,mode,text,kind,label){
    var did=p.did,rows=r.resourceOutbox||[];
    if(rows.some(function(x){return x.did===did&&!x.result;}))return {ok:false,why:'Дождитесь результата предыдущего действия'};
    var pending=rows.filter(function(x){return !x.result;});if(pending.length>=100)return {ok:false,why:'Очередь заполнена'};
    var done=rows.filter(function(x){return x.result;}).slice(-(100-pending.length-1));if(pending.length===99)done=[];
    r.resourceOutbox=done.concat(pending,[{id:uid(),did:did,heroId:p.heroId,name:p.heroName,field:field,expected:prev,value:value,mode:mode,text:text,kind:noticeKind(kind),label:onlCampaignText(label,100),at:Date.now(),result:'',woundStamp257:field==='wo'&&value>prev&&Number(p.build)>=257?SW.woundStamp257(SW.roomWoundClock257(r),Number(p.build)>=263):undefined}]);
    if(SW.save()===false){r.resourceOutbox=rows;return {ok:false,why:'Не удалось сохранить очередь'};}resourceFlush(onlPeer(did));onlNotify();return {ok:true};
  }
  function resourceReceive(m){
    if(m.to!==deviceId()||m.from!==onl.masterDid)return;
    var r=onlCampaignList().find(function(x){return x.code===onl.code&&x.masterDid===onl.masterDid;}),v;
    try{v=JSON.parse(m.text||'');}catch(e){return;}
    if(!r||!v||v.roomId!==r.roomId||typeof v.id!=='string'||!v.id||v.id.length>80||typeof v.heroId!=='string'||v.woundStamp257!==undefined&&v.woundStamp257!==null&&!SW.woundStampValid257(v.woundStamp257)||
      (v.field==='powerSkill'?(!powerPolicyValid(v.expected)||!powerPolicyValid(v.value)||v.expected===v.value):v.field==='gear'||v.field==='gearEdit'?typeof v.expected!=='string'||!/^g[0-9a-f]{16}$/.test(v.expected)||(v.field==='gear'?!gearValue(v.value):!gearEditValue(v.value)):
      !resourceValid(v.field,v.expected)||!resourceValid(v.field,v.value)||v.expected===v.value||
      !resourceDeltaOK(v.field,(v.field==='sh'||v.field==='quill')?(v.value?1:0):v.value-v.expected))||['silent','auto','custom','both'].indexOf(v.mode)<0||
      typeof v.text!=='string'||v.text.length>340)return;
    var rows=SW.S.netReceipts||[],old=rows.find(function(x){return x&&x.roomId===r.roomId&&x.masterDid===r.masterDid&&x.id===v.id;});
    function ack(result){onlSendOne('resourceAck',onl.masterDid,{text:JSON.stringify({roomId:r.roomId,id:v.id,result:result})},1,onl.sid,true);}
    if(old){ack(old.result);return;}
    var c=SW.campaignHero(r),result='applied',before=null,record={id:v.id,roomId:r.roomId,masterDid:r.masterDid,at:Date.now()};
    if(!campaignRights(r)[v.field==='powerSkill'?'quill':v.field==='gearEdit'?'gear':v.field])result='denied';
    else if(!c||(!c.locked&&!((v.field==='quill'||v.field==='powerSkill')&&c.quillMode))||c.id!==v.heroId)result='hero';
    else if((v.field==='powerSkill'?SW.powerSkillPolicy(c):(v.field==='gear'||v.field==='gearEdit')?gearSig(c):v.field==='quill'?!!c.quillMode:v.field==='money'||v.field==='xp'?c[v.field]:c.res[v.field])!==v.expected)result='conflict';
    else if(['wo','fa','sh'].indexOf(v.field)>=0 && ((SW.formOf&&SW.formOf(c))||c.res.wo>3||c.res.fa>2||(c.states||[]).indexOf('dying')>=0))result='special';
    if(result==='applied'){
      before=JSON.parse(JSON.stringify(c));
      var gearMsg='';
      if(v.field==='gear'){try{gearMsg=SW.withHeroRules(c,function(){return v.value.indexOf('give:')===0?SW.netGearGrant(c,v.value.slice(5)):SW.netGearTake(c,v.value.slice(5));});}catch(e){gearMsg='';}if(!gearMsg){Object.keys(c).forEach(function(k){delete c[k];});Object.assign(c,before);result='special';}}
      else if(v.field==='gearEdit'){var err;try{err=SW.withHeroRules(c,function(){return SW.applyInstancePatch(c,v.value.uid,v.value.baseId,v.value.patch);});}catch(e){err='Не удалось изменить экземпляр';}if(err){result='special';Object.keys(c).forEach(function(k){delete c[k];});Object.assign(c,before);}else{var row=SW.netGearRows(c).find(function(x){return x.g.uid===v.value.uid;});gearMsg='Мастер изменил экземпляр: '+(row?SW.itemOf(c,row.g).n:v.value.uid);}}
      else if(v.field==='powerSkill'){if(!SW.withHeroRules(c,function(){return SW.setPowerSkillPolicy(c,v.value);}))result='special';else gearMsg='Параметр применения силы: '+(v.value==='choice'?'выбирает игрок':v.value==='none'?'не назначен':SW.powerParamName(c,c.powerSkill));}
      else if(v.field==='quill'){if(!SW.setQuill||!SW.setQuill(c,v.value))result='special';}else if(v.field==='xp'||v.field==='money'){SW.progressAdjust(c,v.field,v.value-v.expected);}else if(v.field==='wo'&&SW.woundSet257)SW.woundSet257(c,'res',v.value,Number(r.masterBuild)>=257&&v.value>v.expected?v.woundStamp257:SW.woundClock257(c));else c.res[v.field]=v.value;
      if(v.field==='sh'){
        c.states=(c.states||[]).filter(function(x){return x!=='shaken';});if(v.value)c.states.push('shaken');
        if(!v.value&&c.stTimers)delete c.stTimers.shaken;
      }
      if((v.field==='wo'||v.field==='fa')&&SW.injHealCheck)SW.withHeroRules(c,function(){SW.injHealCheck(c,false,true);});
      if(result==='applied')c.ut=Date.now();
      if(result==='applied'&&v.mode!=='silent'){
        var auto=(v.field==='gear'||v.field==='gearEdit'||v.field==='powerSkill')?gearMsg:resourceText(v.field,v.expected)+' → '+resourceText(v.field,v.value),msg=v.mode==='auto'?auto:v.mode==='both'?v.text+' · '+auto:v.text;
        record.notice={id:v.id,roomId:r.roomId,masterDid:r.masterDid,text:msg,kind:noticeKind(v.kind),at:record.at};
      }
    }
    record.result=result;SW.S.netReceipts=SW.retainNetReceipts270?SW.retainNetReceipts270(rows.concat([record])):rows.concat([record]).slice(-2000);
    try{localStorage.setItem(SW.KEY,JSON.stringify(SW.S));}
    catch(e){SW.S.netReceipts=rows;if(before){Object.keys(c).forEach(function(k){delete c[k];});Object.assign(c,before);}return;}
    if(result==='applied'){
      if(SW.netCommandBarrier)SW.netCommandBarrier();
      if(record.notice&&SW.netNoticeToast)SW.netNoticeToast(record.notice);
      if(SW.cur()===c&&SW.render)SW.render(true);
      onlHeroChanged();
    }
    ack(result);onlNotify();
  }
  function resourceAck(p,m){
    var r=onlCampaignHostRoom(),v;if(!r||!p||p.kicked||m.to!==deviceId())return;
    try{v=JSON.parse(m.text||'');}catch(e){return;}
    if(!v||v.roomId!==r.id||['applied','denied','hero','conflict','special'].indexOf(v.result)<0)return;
    var x=(r.resourceOutbox||[]).find(function(x){return x.id===v.id&&x.did===p.did;});
    if(x&&!x.result){x.result=v.result;x.finished=Date.now();delete resourceSent[x.id];if(v.result==='applied')attackFenceChanged(r,p.did);SW.save();onlNotify();}
  }
  /* b190: independent campaign property channel, over the existing authenticated envelope.
     Transfer command IDs and receipts are persisted by party.js, not this transient assembler. */
  var partyRx=Object.create(null),partyRxDone=Object.create(null),partyRxSid=-1;
  // b191: commands keep the original limit; full views may exceed it even
  // with a small item ledger (member names, requests, receipts and journal).
  // Bound inflated bytes independently of fragment count to prevent zip bombs.
  var PARTY_PART=1500,PARTY_CMD_PARTS=256,PARTY_VIEW_BYTES=8*1024*1024,
      PARTY_VIEW_PARTS=Math.ceil(PARTY_VIEW_BYTES*4/3/PARTY_PART)+2,PARTY_RX_TTL=120000;
  function partyCodec(){return typeof window!=='undefined'&&window.pako;}
  function partyInflate(bytes){
    var codec=partyCodec();if(!codec)throw Error('Missing party compression codec');
    var inflater=new codec.Inflate({chunkSize:16384}),parts=[],len=0;
    inflater.onData=function(part){len+=part.length;if(len>PARTY_VIEW_BYTES)throw Error('Party view too large');parts.push(part);};
    if(!inflater.push(bytes,true)||inflater.err||!inflater.ended)throw Error('Invalid compressed party view');
    var out=new Uint8Array(len),i=0;parts.forEach(function(p){out.set(p,i);i+=p.length;});return out;
  }
  function partyWireSend(to,data){
    if(!onl.active||!onlConnected()||!data||typeof data!=='object')return Promise.resolve(false);
    var host=onl.role==='host',r=host?onlCampaignHostRoom():battleRoom(),roomId=r&&(host?r.id:r.roomId);
    if(!r||!roomId||(host?!battleAuthorized(onlPeer(to),{to:deviceId()},r):to!==r.masterDid))return Promise.resolve(false);
    var view=host&&data.type==='view',bytes=onlU8(JSON.stringify(data)),z=0,codec=partyCodec();
    if(view&&bytes.length>PARTY_VIEW_BYTES)return Promise.resolve(false);
    var peer=host&&(r.players||[]).find(function(p){return p.did===to;});
    // b190 peers can still receive uncompressed ordinary b190-sized views.
    if(view&&bytes.length>PARTY_CMD_PARTS*PARTY_PART*3/4&&codec&&peer&&Number(peer.build)>=191){
      try{var packed=codec.deflate(bytes);if(packed.length<bytes.length){bytes=packed;z=1;}}catch(e){}
    }
    var wire=onlB64(bytes),n=Math.ceil(wire.length/PARTY_PART),sid=onl.sid,id=uid();
    if(n<1||n>(view?PARTY_VIEW_PARTS:PARTY_CMD_PARTS))return Promise.resolve(false);
    var job=Promise.resolve(true);
    for(var i=0;i<n;i++)(function(j){job=job.then(function(ok){if(!ok||onl.sid!==sid)return false;
      if(host&&!battleAuthorized(onlPeer(to),{to:deviceId()},r))return false;
      var packet={roomId:roomId,id:id,i:j,n:n,part:wire.slice(j*PARTY_PART,(j+1)*PARTY_PART)};if(z)packet.z=1;
      return onlSendOne('partyPart',to,{text:JSON.stringify(packet)},1,sid,true);
    });})(i);
    return job;
  }
  function partyWireReceive(p,m,host){
    var r=host?onlCampaignHostRoom():battleRoom(),v;
    if(!r||m.to!==deviceId()||(host?!battleAuthorized(p,m,r):m.from!==r.masterDid))return;
    try{v=JSON.parse(m.text||'');}catch(e){return;}
    if(!v||v.roomId!==(host?r.id:r.roomId)||typeof v.id!=='string'||!v.id||v.id.length>80||!Number.isInteger(v.n)||v.n<1||v.n>(host?PARTY_CMD_PARTS:PARTY_VIEW_PARTS)||!Number.isInteger(v.i)||v.i<0||v.i>=v.n||typeof v.part!=='string'||!v.part.length||v.part.length>PARTY_PART||v.i<v.n-1&&v.part.length!==PARTY_PART||!/^[A-Za-z0-9+/=]+$/.test(v.part)||v.z!==undefined&&(v.z!==1||host))return;
    if(partyRxSid!==onl.sid){partyRxSid=onl.sid;partyRx=Object.create(null);partyRxDone=Object.create(null);}
    var now=Date.now(),key=JSON.stringify([v.roomId,m.from,v.id]),keys=Object.keys(partyRx);
    keys.forEach(function(k){if(now-partyRx[k].at>PARTY_RX_TTL)delete partyRx[k];});
    Object.keys(partyRxDone).forEach(function(k){if(now-partyRxDone[k]>PARTY_RX_TTL)delete partyRxDone[k];});
    if(partyRxDone[key])return;
    var x=partyRx[key];if(!x){
      var active=Object.keys(partyRx),maxParts=host?PARTY_CMD_PARTS:PARTY_VIEW_PARTS;
      // Retain at most 32 command assemblers / two large views. A fresh
      // retry can replace the oldest incomplete view, never a delivered one.
      var maxActive=host?32:2;
      if(active.length>=maxActive){
        if(host)return;
        active.sort(function(a,b){return partyRx[a].at-partyRx[b].at;});delete partyRx[active[0]];
      }
      x=partyRx[key]={at:now,n:v.n,z:v.z||0,parts:new Array(Math.min(v.n,maxParts)),count:0};
    }
    if(x.n!==v.n||x.z!==(v.z||0)){delete partyRx[key];return;}
    if(x.parts[v.i]===undefined){x.count++;x.at=now;}else if(x.parts[v.i]!==v.part){delete partyRx[key];return;}
    x.parts[v.i]=v.part;if(x.count!==x.n)return;delete partyRx[key];
    try{var bytes=onlUnb64(x.parts.join(''));if(x.z)bytes=partyInflate(bytes);
      if(!host&&bytes.length>PARTY_VIEW_BYTES)return;
      var data=JSON.parse(new TextDecoder().decode(bytes));if(!host&&(x.z||x.n>PARTY_CMD_PARTS)&&data.type!=='view')return;
      // The transport de-duplicates complete packets only transiently; the
      // persisted operation/receipt IDs in party.js remain authoritative.
      if(Object.keys(partyRxDone).length>=256){var oldest=Object.keys(partyRxDone).sort(function(a,b){return partyRxDone[a]-partyRxDone[b];})[0];delete partyRxDone[oldest];}
      partyRxDone[key]=now;
      if(host&&SW.partyHostMessage)SW.partyHostMessage(r,p.did,data);
      else if(!host&&SW.partyGuestMessage)SW.partyGuestMessage(r,data);
    }catch(e){console.warn('Party message:',e);}
  }
  /* b164: per-recipient combat snapshots; bounded chunks and host-authoritative commands. */
  var battleRx=null,battleReq=null,battleViews=Object.create(null),battlePending=null,battleTimer=null,battleSig='';
  // One snapshot response per authenticated request within the replay window.
  // Retries use a fresh request ID; no stale snapshot bytes are stored or resent.
  var battleSent273=new Map();
  // b275: bind every authenticated fragment to one immutable response, even
  // if another host process answers a replay of the same request ID. The
  // request ID itself is also unguessable across guest reloads.
  function battleNonce275(){return onlHex(window.crypto.getRandomValues(new Uint8Array(16)));}
  function battleRoom(){return onlCampaignList().find(function(r){return r.code===onl.code&&r.masterDid===onl.masterDid;});}
  function battleRequest(force){
    var r=battleRoom();if(!onl.active||onl.role!=='guest'||!r||!r.roomId||!(Number(r.masterBuild)>=164)||!onl.key)return;
    if(battleReq&&battleReq.sid===onl.sid&&Date.now()-battleReq.at<12000){
      if(force)battleReq.dirty=true;return;
    }
    clearTimeout(battleTimer);var sid=onl.sid;
    battleReq={sid:sid,id:Number(window.SW_BUILD)>=275?'b'+battleNonce275():uid(),at:Date.now(),dirty:false};battleRx=null;
    var req=battleReq;
    battleTimer=setTimeout(function(){if(onl.sid===sid&&battleReq===req&&onlConnected())battleRequest(false);},12100);
    onlSendOne('battleGet',onl.masterDid,{text:JSON.stringify({roomId:r.roomId,id:req.id})},1,sid,true);
  }
  function battleSnapshotView(code){
    var v=battleViews[code],r=battleRoom();
    if(!v||!r||r.code!==code||v.sid!==onl.sid)return null;
    return {data:v.data,fresh:onl.active&&onl.role==='guest'&&onlConnected()&&Date.now()-v.at<65000&&!v.stale};
  }
  function battleReactionView(code){
    var v=battleSnapshotView(code);
    return v?{data:JSON.parse(JSON.stringify(v.data)),fresh:v.fresh}:null;
  }
  function battleView(code){
    if(battlePending&&battlePending.sid!==onl.sid)battlePending=null;
    var v=battleReactionView(code),r=battleRoom();
    if(v)v.fresh=v.fresh&&!battlePending&&!attackOutbox(r);
    return v;
  }
  function battleAuthorized(p,m,r){return !!(r&&p&&!p.kicked&&p.status==='open'&&m.to===deviceId()&&(r.players||[]).some(function(x){return x&&x.did===p.did;}));}
  function battleSend(p,m){
    var r=onlCampaignHostRoom(),v;try{v=JSON.parse(m.text||'');}catch(e){return;}
    if(!battleAuthorized(p,m,r)||m.from!==p.did||!v||v.roomId!==r.id||typeof v.id!=='string'||!v.id||v.id.length>80||!SW.netBattleSnapshot)return;
    var now=Date.now(),key=JSON.stringify([r.id,p.did,v.id]);
    for(const [k,at] of battleSent273)if(now-at>=120000)battleSent273.delete(k);
    if(battleSent273.has(key)||battleSent273.size>=2048)return;
    var data=SW.netBattleSnapshot(r,p.did),player=(r.players||[]).find(function(x){return x.did===p.did;});
    // b164–179 clients reject more than nine rows; size still travels in targetSize when authorized.
    if(!(Number(player&&player.build)>=180))(data.order||[]).forEach(function(x){if(Array.isArray(x.stats)&&x.stats.length===10)x.stats=x.stats.filter(function(z){return z.name!=='Размер';}).slice(0,9);});
    var wire=onlB64(onlU8(JSON.stringify(data))),n=Math.ceil(wire.length/1800),sid=onl.sid;
    if(n<1||n>64)return;
    var snapshot275=Number(window.SW_BUILD)>=275?battleNonce275():undefined;
    battleSent273.set(key,now);
    var job=Promise.resolve(true);for(var i=0;i<n;i++)(function(j){job=job.then(function(ok){if(!ok||sid!==onl.sid||p.kicked||!(r.players||[]).some(function(x){return x.did===p.did;}))return false;
      return onlSendOne('battlePart',p.did,{text:JSON.stringify({roomId:r.id,id:v.id,i:j,n:n,snapshot275:snapshot275,part:wire.slice(j*1800,(j+1)*1800)})},1,sid,true);});})(i);
  }
  function battleReceive(m){
    var r=battleRoom(),v;try{v=JSON.parse(m.text||'');}catch(e){return;}
    if(!r||m.to!==deviceId()||m.from!==r.masterDid||!v||v.roomId!==r.roomId||!battleReq||battleReq.sid!==onl.sid||v.id!==battleReq.id||
      !Number.isInteger(v.n)||v.n<1||v.n>64||!Number.isInteger(v.i)||v.i<0||v.i>=v.n||typeof v.part!=='string'||v.part.length>1800||!/^[A-Za-z0-9+/=]+$/.test(v.part)||
      (Number(r.masterBuild)>=275||v.snapshot275!==undefined)&&(typeof v.snapshot275!=='string'||!/^[0-9a-f]{32}$/.test(v.snapshot275)))return;
    // Late, conflicting or inconsistent fragments cannot be merged with a
    // different response under the same request ID. Preserve last accepted
    // view as stale, abandon the ambiguous request and fetch a new one.
    if(Date.now()-battleReq.at>=12000||battleRx&&(battleRx.id!==v.id||battleRx.n!==v.n||battleRx.snapshot275!==v.snapshot275||battleRx.parts[v.i]!==undefined&&battleRx.parts[v.i]!==v.part)){
      if(battleViews[r.code])battleViews[r.code].stale=true;
      clearTimeout(battleTimer);battleReq=null;battleRx=null;battleRequest(false);onlNotify();return;
    }
    if(!battleRx)battleRx={id:v.id,n:v.n,snapshot275:v.snapshot275,parts:new Array(v.n),count:0};
    if(battleRx.parts[v.i]!==undefined)return;
    battleRx.count++;battleRx.parts[v.i]=v.part;if(battleRx.count!==v.n)return;
    var receivedReq=battleReq;
    try{var data=JSON.parse(new TextDecoder().decode(onlUnb64(battleRx.parts.join(''))));if(!data||!Array.isArray(data.allies)||data.allies.length>10||!data.allies.every(function(x){return x&&typeof x.id==='string'&&typeof x.token==='string'&&typeof x.heroId==='string'&&typeof x.name==='string'&&x.state&&Number.isInteger(x.state.wo)&&Number.isInteger(x.state.fa)&&typeof x.state.sh==='boolean'&&['at','skills','attacks','states'].every(function(k){return Array.isArray(x[k])&&x[k].length<=30;});}))return;
      if(data.allies.some(x=>x.woundAgeRef257!==undefined&&!SW.woundRefValid257(x.woundAgeRef257,x.state.wo)))return;
      if([...(Array.isArray(data.order)?data.order:[]),...(Array.isArray(data.peacePower249)?data.peacePower249:[])].some(x=>x&&['heal257','greaterHeal257'].some(k=>x[k]!==undefined&&x[k]!==''&&!SW.healReasonText251(x[k]))))return;
      if(Array.isArray(data.incoming)&&data.incoming.some(x=>x?.woundStamp257!==undefined&&x.woundStamp257!==null&&!SW.woundStampValid257(x.woundStamp257)))return;
      if(data.order!==undefined&&(!Array.isArray(data.order)||data.order.length>120||!data.order.every(function(x){return x&&typeof x.id==='string'&&typeof x.name==='string'&&typeof x.card==='string'&&typeof x.active==='boolean'&&typeof x.dead==='boolean'&&(x.stats===undefined||Array.isArray(x.stats)&&x.stats.length<=10&&x.stats.every(function(z){return z&&typeof z.name==='string'&&typeof z.value==='string';}));})))return;
      if(data.order&&data.order.some(x=>x.wild!==undefined&&typeof x.wild!=='boolean')||data.allies.some(x=>x.attackMods250!==undefined&&(!x.attackMods250||!['melee','ranged'].every(k=>Number.isInteger(x.attackMods250[k])&&Math.abs(x.attackMods250[k])<=100))))return;
      if(data.order&&data.order.some(function(x){return x.skills!==undefined&&(!Array.isArray(x.skills)||x.skills.length>8||x.skills.some(function(y){return !y||typeof y.name!=='string'||typeof y.value!=='string'||y.name.length>60||y.value.length>24;}));}))return;
      if(data.order&&data.order.some(function(x){return x.state!==undefined&&(!x.state||!Number.isInteger(x.state.wo)||!Number.isInteger(x.state.fa)||typeof x.state.sh!=='boolean'||typeof x.state.incap!=='boolean'||!Array.isArray(x.state.labels)||x.state.labels.length>20||x.state.labels.some(function(v){return typeof v!=='string'||v.length>60;}));}))return;
      if(data.order&&data.order.some(function(x){var c=x.cardValue;return c!=null&&(!c||typeof c!=='object'||!(c.j===true||SW.CARDS.indexOf(c.r)>=0&&Number.isInteger(c.s)&&c.s>=0&&c.s<4));}))return;
      if(data.peacePower249&&Array.isArray(data.peacePower249)&&data.peacePower249.some(x=>x&&(x.targetParry!==undefined&&(!Number.isFinite(x.targetParry)||Math.abs(x.targetParry)>1000)||x.targetSize!==undefined&&x.targetSize!==null&&(!Number.isFinite(x.targetSize)||Math.abs(x.targetSize)>1000)||x.targetSizeHidden!==undefined&&typeof x.targetSizeHidden!=='boolean')))return;
      if(data.peacePower249!==undefined&&(!Array.isArray(data.peacePower249)||data.round!==null||data.peacePower249.length>120||data.peacePower249.some(x=>!x||typeof x.id!=='string'||x.id.length>80||typeof x.name!=='string'||x.name.length>80||x.targetable!==true||x.dead!==false||typeof x.powerHeal!=='boolean'||typeof x.powerSuccor!=='boolean'||x.state!==undefined&&(!x.state||!Number.isInteger(x.state.wo)||!Number.isInteger(x.state.fa)||typeof x.state.sh!=='boolean'))))return;
      if(data.round!=null&&(!Number.isSafeInteger(data.round.number)||data.round.number<1||!Number.isSafeInteger(data.round.rev)||data.round.rev<1||['active','cards','finished'].indexOf(data.round.phase)<0||data.round.seconds263!==undefined&&(!Number.isSafeInteger(data.round.seconds263)||data.round.seconds263<0||data.round.seconds263%6!==0||data.round.seconds263/6>data.round.number)))return;
      if(data.automation!==undefined&&(!data.automation||!['damage','hits','effects'].every(function(k){return typeof data.automation[k]==='boolean';})))return;
      if(data.summonIssues!==undefined&&(!Array.isArray(data.summonIssues)||data.summonIssues.length>5||!data.summonIssues.every(function(x){return x&&typeof x.id==='string'&&x.id.length<=80&&['owner','capacity','invalid','corpse'].indexOf(x.reason)>=0;})))return;
      if(data.myDamage!==undefined&&(!Array.isArray(data.myDamage)||data.myDamage.length>5||!data.myDamage.every(function(x){return x&&typeof x.name==='string'&&['pending','applied','rejected'].indexOf(x.status)>=0&&Number.isInteger(x.damage)&&Number.isInteger(x.ap)&&(x.effect253===undefined||typeof x.effect253==='string'&&x.effect253.length<=80); })))return;
      if(data.order&&data.order.some(function(x){return x.summonerPending!==undefined&&typeof x.summonerPending!=='boolean'||
        x.summonSerial!==undefined&&(!Number.isSafeInteger(x.summonSerial)||x.summonSerial<0||
          !Number.isSafeInteger(x.turnSerial)||x.summonSerial>x.turnSerial);}))return;
      if(data.order&&data.order.some(function(x){var cb=x.combat;return cb!==undefined&&(!cb||!Number.isSafeInteger(cb.left)||!Number.isSafeInteger(cb.total)||typeof cb.maneuver!=='string'||['ammo','weapons','effects'].some(function(k){return cb[k]!=null&&(!Array.isArray(cb[k])||cb[k].length>15||cb[k].some(function(y){return !y||typeof y.name!=='string'||!Number.isSafeInteger(y.count)||y.count<0;}));}));}))return;
      if(data.battleEpoch!=null&&(typeof data.battleEpoch!=='string'||data.battleEpoch.length>100)||data.order&&data.order.some(function(x){return x.turnSerial!==undefined&&(!Number.isSafeInteger(x.turnSerial)||x.turnSerial<0||x.turnSerial>1000000);}))return;
      if(data.endedEpoch!=null&&(typeof data.endedEpoch!=='string'||data.endedEpoch.length>100)||data.exit!=null&&(!data.exit||['epoch','fighter','heroId'].some(function(k){return typeof data.exit[k]!=='string'||data.exit[k].length>100;}))||data.order&&data.order.some(function(x){return x.targetSize!=null&&[-4,-2,0,2,4,6,8].indexOf(x.targetSize)<0;}))return;
      if(data.areaChecks225!==undefined&&(!Array.isArray(data.areaChecks225)||data.areaChecks225.length>(Number(window.SW_BUILD)>=226?60:20)||data.areaChecks225.some(function(x){return !x||typeof x.id!=='string'||x.id.length>80||typeof x.target!=='string'||x.target.length>80||typeof x.source!=='string'||x.source.length>120||!Number.isSafeInteger(x.round)||x.round<1;})))return;
      if(data.areaChecks225?.some(function(x){if(x.rule===undefined)return false;
        if(x.rule==='field272')return Number(window.SW_BUILD)<272||![6,8].includes(x.dice272)||typeof x.epoch!=='string'||x.epoch.length>100||typeof x.peace270!=='boolean';
        if(x.rule==='growth270')return Number(window.SW_BUILD)<270||!Number.isSafeInteger(x.difficulty)||x.difficulty<4||x.difficulty>10000||!SW.growthChoice269?.(x.choice)||typeof x.epoch!=='string'||typeof x.peace270!=='boolean';
        if(x.rule==='concentration270')return Number(window.SW_BUILD)<270||!['wound','shock'].includes(x.kind270)||!Number.isSafeInteger(x.difficulty)||x.difficulty<0||x.difficulty>10000||typeof x.epoch!=='string'||x.epoch.length>100||typeof x.peace270!=='boolean';
        if(x.rule==='powerDefense237')return Number(window.SW_BUILD)<237||typeof x.choice!=='string'||x.choice.length>160||!SW.powerDefense237||!SW.powerDefense237(x.powerId,x.castRoll,x.choice);
        return x.rule!=='opposedAgility'||!Number.isInteger(x.difficulty)||x.difficulty<4||x.difficulty>10000;}))return;
      if(data.sceneInfo?.lightAreas272!==undefined&&!SW.validLightAreas272?.(data.sceneInfo.lightAreas272))return;
      if(data.reactionRules!==undefined&&data.reactionRules!==true)return;
      if(data.areaWeapons!==undefined&&data.areaWeapons!==true||
        data.gearForAreaWeapons!==undefined&&typeof data.gearForAreaWeapons!=='boolean')return;
      if(data.areaOutcomes!==undefined&&(!Array.isArray(data.areaOutcomes)||data.areaOutcomes.length>100||
        data.areaOutcomes.some(function(x){
          return !x||typeof x.id!=='string'||x.id.length>80||typeof x.epoch!=='string'||
            x.epoch.length>100||['resolved','cancelled'].indexOf(x.status)<0||
            x.source!==undefined&&(typeof x.source!=='string'||x.source.length>120)||
            x.targetName!==undefined&&(typeof x.targetName!=='string'||x.targetName.length>80);
        })))return;
      if(data.attackNotices244!==undefined&&(!Array.isArray(data.attackNotices244)||data.attackNotices244.length>32||
        data.attackNotices244.some(function(x){
          return !x||typeof x.id!=='string'||x.id.length>80||typeof x.source!=='string'||x.source.length>80||
            typeof x.target!=='string'||x.target.length>80||typeof x.result!=='string'||x.result.length>60;
        })))return;
      if(data.order?.some(e=>e.entangle267!==undefined&&(!e.owned||![0,1,2].includes(e.entangle267))))return;
      if(data.order?.some(e=>e.blindFlash267!==undefined&&(!e.owned||typeof e.blindFlash267!=='boolean')))return;
      if(data.order?.some(e=>e.mobility266!==undefined&&(!e.owned||!e.mobility266||
        !['speed','quickness','run'].every(k=>[0,1,2].includes(e.mobility266[k]))||
        !['canRun','wait'].every(k=>typeof e.mobility266[k]==='boolean'))))return;
      if(data.order?.some(e=>e.directTargets266!==undefined&&(!e.owned||!Array.isArray(e.directTargets266)||e.directTargets266.length>120||e.directTargets266.some(id=>typeof id!=='string'||id.length>80))))return;
      if(data.order?.some(e=>e.shock260!==undefined&&(!e.owned||!e.shock260||typeof e.shock260.pending!=='boolean'||typeof e.shock260.noActs!=='boolean'||typeof e.shock260.wait!=='boolean'||e.shock260.outcome!==undefined&&!['fail','success','raise','coin'].includes(e.shock260.outcome))))return;
      if(data.incoming?.some(x=>x?.shock260!==undefined&&!['success','raise','coin'].includes(x.shock260)))return;
      if(Array.isArray(data.incoming)&&data.incoming.some(x=>x?.trapEffect292!==undefined&&(Number(window.SW_BUILD)<292||!SW.trapEffectValid292?.(x.trapEffect292)||x.powerKind||x.shock260||!x.trapEffect292.damage&&(x.damage!==0||x.ap!==0))))return;
      if(data.incoming!==undefined&&(!Array.isArray(data.incoming)||data.incoming.length>20||data.incoming.some(function(x){return !x||typeof x.id!=='string'||x.id.length>80||typeof x.heroId!=='string'||x.heroId.length>80||!Number.isInteger(x.damage)||x.damage<0||x.damage>10000||!Number.isInteger(x.ap)||x.ap<0||x.ap>1000||x.powerKind!==undefined&&(x.powerKind!=='attack'&&x.powerKind!=='heal'&&x.powerKind!=='effect'||x.powerKind==='effect'&&(typeof x.note!=='string'||x.note.length>160)||typeof x.powerId!=='string'||x.powerId.length>80||!Number.isInteger(x.roll)||x.roll<(x.scatter237===true&&x.powerKind==='attack'&&x.powerId==='blast'&&Number(window.SW_BUILD)>=237?-10000:4)||x.roll>10000||x.scatter237!==undefined&&(x.scatter237!==true||x.powerKind!=='attack'||x.powerId!=='blast'||x.roll>=4||Number(window.SW_BUILD)<237));})))return;
      var dirty=battleReq.dirty;clearTimeout(battleTimer);battleRx=null;battleReq=null;
      // A newer change arrived while this response was in flight. Its payload
      // is no longer authoritative: retain the last accepted stale view and
      // request again in finally, without replaying sheet/defense state.
      if(dirty)return;
      var hero=SW.campaignHero&&SW.campaignHero(r),wasBlocked=hero&&SW.pcPlaceBlocked243&&SW.pcPlaceBlocked243(hero);
      var previousRound=battleViews[r.code]?.data?.round,clockChanged=data.round?.seconds263!==undefined&&previousRound?.seconds263!==data.round.seconds263;
      battleViews[r.code]={sid:onl.sid,at:Date.now(),data:data,stale:false};if(clockChanged&&SW.partyTick)SW.partyTick(true);if(SW.netCombatSnapshot){try{SW.netCombatSnapshot(r,data);}catch(err){console.warn('Battle sheet sync:',err);}}if(SW.netCardRetry)SW.netCardRetry(r);if(SW.netBattleIncomingApply)(data.incoming||[]).forEach(function(x){var result=SW.netBattleIncomingApply(r,x);if(result)onlSendOne('battleResult',onl.masterDid,{text:JSON.stringify({roomId:r.roomId,id:x.id,heroId:x.heroId,result:result,penetrated:!!(SW.netBattleIncomingPenetrated&&SW.netBattleIncomingPenetrated(r,x)),healReason251:SW.netBattleIncomingHealReason251?.(r,x),healedWounds257:SW.netBattleIncomingHealed257?.(r,x),smiteUid271:SW.netBattleIncomingSmite271?.(r,x),concentration270:Number(window.SW_BUILD)>=270?SW.netBattleIncomingConcentration270?.(r,x):undefined})},1,onl.sid,true);});if(SW.maintenanceBattleGuest270&&data.maintenance270!==undefined)SW.maintenanceBattleGuest270(r,data);if(hero&&SW.cur()===hero&&SW.ui.v==='editor'&&['camp','shop','bag','veh'].includes(SW.ui.tab)&&wasBlocked!==SW.pcPlaceBlocked243(hero))SW.render(true);onlNotify();
    }catch(e){console.warn('Battle snapshot:',e);}finally{if(battleReq===receivedReq){console.warn('Battle snapshot rejected by wire validation');battleRx=null;}else if(!battleReq&&dirty)battleRequest(false);}
  }
  function attackOutbox(r){
    return r&&(SW.S.netAttackOutbox||[]).find(function(x){return x.roomId===r.roomId&&x.masterDid===r.masterDid&&!x.healPending257;});
  }
  var attackSent=null,healPoll257=new Map();
  function pollHealing257(r,force){if(!r||!onl.active||onl.role!=='guest'||!onlConnected()||Number(r.masterBuild)<257)return;var now=Date.now(),rows=(SW.S.netAttackOutbox||[]).filter(x=>x.roomId===r.roomId&&x.masterDid===r.masterDid&&x.healPending257===true&&healingPayload257(x.payload));rows.forEach(x=>{var last=healPoll257.get(x.payload.id);if(!force&&last&&last.sid===onl.sid&&now-last.at<8000)return;healPoll257.set(x.payload.id,{sid:onl.sid,at:now});onlSendOne('battleCmd',onl.masterDid,{text:JSON.stringify(Object.assign({},x.payload,{receiptOnly:true}))},1,onl.sid,true);});}
  function battleAttackStatus(code){
    var r=battleRoom(),row=r&&r.code===code&&attackOutbox(r);
    return row?(Number(r.masterBuild)<204?'Версия мастера изменилась. Проверка квитанции предыдущей атаки пока недоступна.':(row.receiptOnly===true||Date.now()-row.payload.at>120000)?'Проверяем квитанцию старой атаки; повторно расходовать ресурсы не нужно.':'Атака сохранена локально, ожидаем квитанцию мастера. Не повторяйте выстрел.'):'';
  }
  function battleAttackFlush(r,force){
    pollHealing257(r,force);var row=attackOutbox(r);
    if(!row||!onl.active||onl.role!=='guest'||!onlConnected())return;
    if(Number(r.masterBuild)<204){if(Date.now()-row.payload.at>150000)attackFinish(r,row,'unknown');return;}
    var v=row.payload,now=Date.now(),view=battleViews[r.code],data=view&&view.sid===onl.sid&&view.data,q=data&&data.round,
      queryOnly=row.receiptOnly===true||now-v.at>120000||!!(data&&((v.round===0&&v.rev===0?(data.battleEpoch||data.endedEpoch||null):data.battleEpoch)!==v.epoch||(v.round===0&&v.rev===0?!!q||!Array.isArray(data.peacePower249):!data.published||!q||q.number>v.round||q.number===v.round&&(q.rev>v.rev||q.phase!=='active'))));
    // After reconnect/F5, do not retransmit an executable attack until the
    // master has supplied the current round; receipt-only queries remain safe.
    if(!queryOnly&&(!data||view.stale||now-view.at>=65000)){battleRequest(false);return;}
    if(queryOnly&&!row.receiptOnly){row.receiptOnly=true;SW.save();}
    if(!attackSent||attackSent.id!==v.id||attackSent.sid!==onl.sid)attackSent={id:v.id,sid:onl.sid,at:0,queryAt:0};
    if(queryOnly&&!attackSent.queryAt)attackSent.queryAt=now;
    queryOnly=queryOnly||!!attackSent.queryAt;
    // On expiration or a known change of turn/epoch, only query the receipt.
    if(queryOnly&&now-attackSent.queryAt>30000&&!row.healPending257){
      attackFinish(r,row,'unknown');return;
    }
    if(!force&&now-attackSent.at<8000)return;
    attackSent.at=now;
    onlSendOne('battleCmd',onl.masterDid,{text:JSON.stringify(queryOnly?Object.assign({},v,{receiptOnly:true}):v)},1,onl.sid,true);
  }
  function refundable253(c){return c?{pp:c.res.pp,ge:JSON.parse(JSON.stringify(c.ge||[])),effects:JSON.parse(JSON.stringify(c.res.effects||[])),smiteEnded271:JSON.parse(JSON.stringify(c.res.smiteEnded271||[])),combat:JSON.parse(JSON.stringify(c.combat)),cmb:JSON.parse(JSON.stringify(c.cmb)),log:JSON.parse(JSON.stringify(c.res.log||[]))}:null;}
  function captureRefund253(before,after){if(!before||!after)return null;var a=refundable253(before),b=refundable253(after),keys=Object.keys(a).filter(k=>JSON.stringify(a[k])!==JSON.stringify(b[k]));return {changes:keys.map(k=>({key:k,before:a[k],after:b[k]}))};}
  // b257: a confirmed non-applied healing may refund only its PP debit.
  // Never restore another action's log, counters, gear or round state.
  // A later resource edit is preserved by an additive correction; if the
  // cap would be exceeded (e.g. recovery while waiting), flag for GM review.
  SW.refundHealPP257=function(c,debit){if(!c||!debit||!Number.isInteger(debit.before)||!Number.isInteger(debit.after)||debit.after<0||debit.before<debit.after)return false;
    var n=debit.before-debit.after;if(!n)return true;var cap=SW.withHeroRules(c,()=>SW.dv(c).ppM);if(!Number.isFinite(cap)||!Number.isFinite(c.res.pp)||c.res.pp<0||c.res.pp+n>cap)return false;c.res.pp+=n;c.ut=Date.now();return true;};
  function healingPayload257(v){return v?.type==='powerBatch'&&SW.isHealingPower(v.powerId)&&v.targets?.length===1;}
  function healReceipt257(r,did,v){if(!healingPayload257(v))return null;var row=(r.battleDamageRequests||[]).find(x=>x.did===did&&x.heroId===v.heroId&&x.requestId===v.id+':0'&&x.powerKind==='heal'&&x.powerId===v.powerId);
    if(!row)return null;if(row.status==='pending'&&row.delivery)return {healPending257:true};
    if(row.status==='rejected'&&SW.healReasonText251(row.healReason251))return {healReason251:row.healReason251,noEffect253:true};return null;}
  function refundAttack253(r,row){var c=SW.campaignHero(r),x=row.refund253;if(!c||c.id!==row.payload.heroId||!x||!Array.isArray(x.changes))return false;
    var state=refundable253(c),keys=new Set();if(x.changes.some(v=>!v||!Object.hasOwn(state,v.key)||keys.has(v.key)||(keys.add(v.key),JSON.stringify(state[v.key])!==JSON.stringify(v.after))))return false;
    // Do not restore an action budget belonging to a different round. A later
    // change of gear/PP/log is ambiguous; leave it for explicit GM resolution.
    var b=battleSnapshotView(r.code),q=b?.data?.round,peace=row.payload.round===0&&row.payload.rev===0;
    if(!b?.fresh||(peace?(q!==null||(b.data.battleEpoch||b.data.endedEpoch||null)!==row.payload.epoch):(!q||q.phase!=='active'||q.number!==row.payload.round||q.rev!==row.payload.rev||b.data.battleEpoch!==row.payload.epoch)))return false;
    x.changes.forEach(v=>{var data=JSON.parse(JSON.stringify(v.before));if(v.key==='pp'||v.key==='effects'||v.key==='log'||v.key==='smiteEnded271')c.res[v.key]=data;else c[v.key]=data;});c.ut=Date.now();return true;
  }
  function attackFinish(r,row,result,noEffect253,healReason251){
    var before=JSON.parse(JSON.stringify(SW.S)),old=SW.S.netAttackOutbox,isHeal=healingPayload257(row.payload),refunded=!isHeal&&result==='denied'&&noEffect253===true&&refundAttack253(r,row);
    if(isHeal&&noEffect253===true&&['denied','rejected'].includes(result)&&!refunded){var c=SW.campaignHero(r),debit=row.refund253?.changes?.find(x=>x.key==='pp');if(c?.id===row.payload.heroId&&row.refund253?.changes)refunded=SW.refundHealPP257(c,debit||{before:0,after:0});}

    SW.S.netAttackOutbox=old.filter(function(x){return x!==row;});healPoll257.delete(row.payload.id);
    var message=result==='applied'?'Мастер сохранил результат атаки; фактический эффект см. в журнале':result==='queued'?'Заявка передана мастеру / цели, эффект ещё не подтверждён':refunded?'Технический отказ без эффекта. Расход возвращён.':result==='unknown'?'Нет квитанции атаки. Проверьте журнал с мастером; не повторяйте выстрел автоматически.':'Атака отклонена. Проверьте журнал и состояние с мастером; расход не возвращён автоматически.';
    if(isHeal){var why=SW.healReasonText251(healReason251);message=result==='applied'?'Исцеление учтено; фактический результат в журнале':result==='queued'?'Исцеление ожидает результата цели':result==='unknown'?'Нет итоговой квитанции Исцеления; ОС не возвращены вслепую. Сверьте журнал с ведущим.':'Исцеление отклонено: '+(why||'состояние цели или боя изменилось')+(refunded?' · Расход ОС возвращён.':' · Расход автоматически не возвращён; сверить с ведущим.');}
    if(['denied','unknown','rejected'].includes(result)){var id='attack-resolution:'+row.payload.id;var nextReceipts=(SW.S.netReceipts||[]).filter(x=>x.id!==id).concat([{id:id,roomId:r.roomId,masterDid:r.masterDid,result:result,at:Date.now(),notice:{id:id,roomId:r.roomId,masterDid:r.masterDid,text:message,kind:'normal',at:Date.now()}}]);SW.S.netReceipts=SW.retainNetReceipts270?SW.retainNetReceipts270(nextReceipts):nextReceipts.slice(-2000);}
    if(SW.save()===false){SW.S=before;return false;}
    if(refunded&&SW.netCommandBarrier)SW.netCommandBarrier();attackSent=null;heroTx=null;
    if(battleViews[r.code])battleViews[r.code].stale=true;
    battleReq=null;battleRx=null;
    toast(message,['applied','queued'].indexOf(result)>=0||refunded?'ok':'i');
    onlHeroChanged();battleRequest(true);onlNotify();return true;
  }
  function battleAttackReady(code){
    var r=battleRoom(),b=r&&battleView(r.code);
    return !!(r&&r.code===code&&b?.fresh&&!b.data.attackBlocked&&!attackOutbox(r)&&acknowledgedAttackSnapshot(r));
  }
  function acknowledgedAttackSnapshot(r){
    var tx=heroTx;
    if(!tx||tx.sid!==onl.sid||tx.roomId!==r.roomId||!tx.acked||!tx.attackReady)return null;
    return tx.full===attackFullText(r,onl.sid)?tx:null;
  }
  function maintenanceDebitProof270(){const r=battleRoom(),tx=r&&acknowledgedAttackSnapshot(r);if(!tx){onlHeroChanged();return null;}return {rev:tx.rev};}
  function battleSubmitAttack(payload,perform){
    var r=battleRoom(),b=r&&battleView(r.code),q=b&&b.data.round,peace=['powerBatch','attackBatch'].includes(payload.type)&&payload.round===0&&payload.rev===0;
    if(!r||Number(r.masterBuild)<204||payload.calc!=='raw204'||['attackBatch','powerBatch'].indexOf(payload.type)<0||!b||!b.fresh||b.data.attackProtocol!=='raw204'||(peace?(b.data.battleEpoch||b.data.endedEpoch||null):b.data.battleEpoch)!==payload.epoch||(peace?(Number(r.masterBuild)<(payload.type==='attackBatch'?253:249)||q!==null||!Array.isArray(b.data.peacePower249)):(!q||!b.data.published||q.phase!=='active'||q.number!==payload.round||q.rev!==payload.rev))){
      toast('Ожидаем актуальный снимок боя; действие и боезапас не потрачены','i');battleRequest(true);return false;
    }
    if(attackOutbox(r)){toast('Дождитесь квитанции предыдущей атаки. Расхода нет.','i');return false;}
    if(healingPayload257(payload)&&(SW.S.netAttackOutbox||[]).filter(x=>x.roomId===r.roomId&&x.masterDid===r.masterDid&&x.healPending257).length>=20){toast('Слишком много ожидающих исцелений. Дождитесь результатов; ОС не списаны.','i');return false;}
    var tx=acknowledgedAttackSnapshot(r);
    if(b.data.attackBlocked||!tx||JSON.parse(tx.full).heroId!==payload.heroId){
      toast('Ожидаем подтверждение актуального состояния героя мастером. Расхода нет; повторите после синхронизации.','i');onlHeroChanged();return false;
    }
    var v=Object.assign({},payload,{heroRev:tx.rev,id:uid(),roomId:r.roomId,at:Date.now()}),
      row={roomId:r.roomId,masterDid:r.masterDid,payload:v},before=JSON.parse(JSON.stringify(SW.S)),save=SW.save,ok=false;
    // The local spend and pending wire command are committed in the same sheet
    // write. A synchronous perform may call touch/save; defer those writes until
    // the outbox is attached. Never re-run perform on a retry or after F5.
    try{
      SW.save=function(){return true;};
      ok=!!perform();
    }catch(e){console.warn('Attack local spend:',e);}
    finally{SW.save=save;}
    if(!ok){
      if(JSON.stringify(SW.S)!==JSON.stringify(before)){SW.S=before;if(SW.netCommandBarrier)SW.netCommandBarrier();if(SW.mc)SW.mc();SW.render(true);}
      return false;
    }
    row.refund253=captureRefund253((before.chars||[]).find(c=>c.id===payload.heroId),SW.get(payload.heroId));
    SW.S.netAttackOutbox=(SW.S.netAttackOutbox||[]).concat([row]);
    if(SW.save()===false){
      SW.S=before;if(SW.netCommandBarrier)SW.netCommandBarrier();if(SW.mc)SW.mc();SW.render(true);
      toast('Атака не сохранена и не отправлена. Откройте её заново.','err');return false;
    }
    if(SW.netCommandBarrier)SW.netCommandBarrier();
    battleAttackFlush(r,true);onlNotify();return true;
  }
  // Defense replies are independent of turn revision and ammunition writes.
  // An answer may be retried only against the same open request in a fresh snapshot.
  var reactionSent=new Map();
  function reactionRows(r){
    return (SW.S.netReactionOutbox||[]).filter(function(row){
      return row.roomId===r.roomId&&row.masterDid===r.masterDid;
    });
  }
  function battleReactionAnswer(code,check){
    var r=battleRoom();
    var row=r&&r.code===code&&reactionRows(r).find(function(item){return item.payload.check===check;});
    return row?{roll:row.payload.roll,naturalOne237:row.payload.naturalOne237,willing270:row.payload.willing270,refused:row.refused===true}:null;
  }
  function openReaction(v,payload){
    if(v?.fresh&&(v.data.areaChecks225||[]).some(row=>['concentration270','growth270','field272'].includes(row.rule)&&row.id===payload.check&&row.target===payload.target&&row.round===payload.round&&row.epoch===payload.epoch))return true;
    if(!v||!v.fresh||!v.data.published||v.data.battleEpoch!==payload.epoch||
      v.data.round?.number!==payload.round||v.data.round.phase==='cards')return false;
    return (v.data.areaChecks225||[]).some(function(row){
      return row.id===payload.check&&row.target===payload.target&&row.round===payload.round;
    });
  }
  function updateReactionOutbox(rows){
    var original=SW.S.netReactionOutbox;
    SW.S.netReactionOutbox=rows;
    if(SW.save()!==false)return true;
    SW.S.netReactionOutbox=original;
    return false;
  }
  function reactionFinish(row,result){
    var next=(SW.S.netReactionOutbox||[]).map(function(item){
      return item!==row?item:result==='applied'||result==='resolved'||result==='cancelled'?null:
        Object.assign({},row,{refused:true});
    }).filter(Boolean);
    if(!updateReactionOutbox(next))return false;
    reactionSent.delete(row.payload.id);
    toast(result==='applied'||result==='resolved'?'Защита подтверждена':result==='cancelled'?'Мастер отменил защиту':
      'Ответ не подтверждён. Физический результат сохранён для повтора по открытому запросу.','i');
    return true;
  }
  function reactionFlush(r){
    if(!r||Number(r.masterBuild)<226)return;
    var view=battleSnapshotView(r.code),hero=SW.campaignHero(r);
    if(!view||!view.fresh||!hero)return;
    var now=Date.now();
    reactionRows(r).forEach(function(row){
      var v=row.payload;
      if(v.heroId!==hero.id)return;
      var outcome=(view.data.areaOutcomes||[]).find(function(x){return x.id===v.check&&x.epoch===v.epoch;});
      if(outcome){reactionFinish(row,outcome.status);return;}
      if(row.refused||!openReaction(view,v))return;
      var sent=reactionSent.get(v.id);
      if(sent&&sent.sid===onl.sid&&now-sent.at<8000)return;
      reactionSent.set(v.id,{sid:onl.sid,at:now});
      onlSendOne('battleCmd',onl.masterDid,{text:JSON.stringify(Object.assign({},v,{at:now}))},1,onl.sid,true);
    });
  }
  function battleSubmitReaction(payload){
    var r=battleRoom(),view=r&&battleSnapshotView(r.code),hero=r&&SW.campaignHero(r);
    if(!r||Number(r.masterBuild)<226||!hero||hero.id!==payload.heroId||!openReaction(view,payload)||
      !Number.isInteger(payload.roll)||Math.abs(payload.roll)>10000)return false;
    var previous=reactionRows(r).find(function(row){return row.payload.check===payload.check;});
    if(previous&&!previous.refused)return false;
    var row={roomId:r.roomId,masterDid:r.masterDid,payload:Object.assign({},payload,{
      type:'areaDefense225',id:uid(),roomId:r.roomId
    })};
    var rows=(SW.S.netReactionOutbox||[]).filter(function(item){return item!==previous;});
    if(!updateReactionOutbox(rows.concat([row]))){
      toast('Результат не записан и не отправлен','err');return false;
    }
    reactionFlush(r);
    onlNotify();
    return true;
  }
  function battleCanCommand(){var r=battleRoom();if(battlePending&&battlePending.sid!==onl.sid)battlePending=null;var b=r&&battleView(r.code);return !!(r&&onl.active&&onl.role==='guest'&&b&&b.fresh&&!battlePending);}
  function battleCommand(payload){
    var r=battleRoom();if(battlePending&&battlePending.sid!==onl.sid)battlePending=null;
    if(!r||!onl.active||onl.role!=='guest'||!battleView(r.code)||!battleView(r.code).fresh||battlePending||payload.calc==='raw204')return;
    var v=Object.assign({},payload,{id:uid(),roomId:r.roomId,at:Date.now()}),sid=onl.sid;
    battlePending={id:v.id,sid:sid};onlNotify();
    onlSendOne('battleCmd',onl.masterDid,{text:JSON.stringify(v)},1,sid,true);
    setTimeout(function(){if(battlePending&&battlePending.id===v.id&&battlePending.sid===sid){battlePending=null;toast('Ответ мастера не получен. Обновите снимок перед повтором.','i');if(battleViews[r.code])battleViews[r.code].stale=true;battleRequest(true);onlNotify();}},30000);
  }
  function battleHostCommand(p,m){
    var r=onlCampaignHostRoom(),v;try{v=JSON.parse(m.text||'');}catch(e){return;}
    if(!battleAuthorized(p,m,r)||!v||v.roomId!==r.id||typeof v.id!=='string'||!v.id||v.id.length>80||typeof v.target!=='string'||v.target.length>80||!Number.isFinite(v.at)||['ally','allyJoin','damage','reveal','turn','card','damageBatch','powerBatch','leaveBattle','attackBatch'].indexOf(v.type)<0&&v.type!=='areaDefense225'&&v.type!=='shake260')return;
    function ack(result,noEffect253,healReason251,healPending257){onlSendOne('battleAck',p.did,{text:JSON.stringify({roomId:r.id,id:v.id,result:result,noEffect253:noEffect253===true||undefined,healReason251,healPending257})},1,onl.sid,true);}
    var logs=r.battleReceipts||[],old=logs.find(function(x){return x.id===v.id&&x.did===p.did;});if(old){ack(old.result,old.noEffect253,old.healReason251,old.healPending257);return;}
    if(v.receiptOnly===true||Math.abs(Date.now()-v.at)>120000){
      if(v.calc==='raw204'&&['attackBatch','powerBatch'].indexOf(v.type)>=0){
        // A terminal receipt for this ID also fences an originally delayed
        // packet arriving after the receipt-only query (clock skew included).
        r.battleReceipts=logs.concat([{id:v.id,did:p.did,result:'unknown',at:Date.now()}]).slice(-2000);
        try{localStorage.setItem(SW.KEY,JSON.stringify(SW.S));}catch(e){r.battleReceipts=logs;return;}
        ack('unknown');
      }
      return;
    }
    var before=JSON.parse(JSON.stringify(SW.S)),result='denied';
    try{if(v.type==='ally'&&SW.netAllyApply)result=SW.netAllyApply(r,p.did,v);else if(v.type==='allyJoin'&&SW.netAllyJoin)result=SW.netAllyJoin(r,p.did,v);else if(v.type==='damage'&&SW.netBattleDamageApply&&!SW.netShockDamageBlocked260?.(r,p.did,v.heroId))result=SW.netBattleDamageApply(r,p.did,v);else if(v.type==='damageBatch'&&SW.netBattleBatchDamage)result=SW.netBattleBatchDamage(r,p.did,v);else if(v.type==='attackBatch'&&SW.netBattleAttackBatch)result=SW.netBattleAttackBatch(r,p.did,v);else if(v.type==='powerBatch'&&SW.netBattlePowerBatch)result=SW.netBattlePowerBatch(r,p.did,v);else if(v.type==='areaDefense225'&&SW.netAreaDefenseApply225)result=SW.netAreaDefenseApply225(r,p.did,v);else if(v.type==='reveal'&&SW.netBattleRevealApply)result=SW.netBattleRevealApply(r,p.did,v);else if(v.type==='shake260'&&SW.netShockAnswer260)result=SW.netShockAnswer260(r,p.did,v);else if(v.type==='turn'&&SW.netRoundApply)result=SW.netRoundApply(r,p.did,v);else if(v.type==='leaveBattle'&&SW.netRoundLeave)result=SW.netRoundLeave(r,p.did,v);else if(v.type==='card'&&SW.netRoundCardApply)result=SW.netRoundCardApply(r,p.did,v);var noEffect253=result==='denied'&&v.calc==='raw204'&&['attackBatch','powerBatch'].includes(v.type)&&JSON.stringify(SW.S)===JSON.stringify(before);if(SW.netRoundReconcile)SW.netRoundReconcile();if(SW.npcSyncCombat)SW.npcSyncCombat();}catch(e){SW.S=before;return;}
    var heal=healReceipt257(r,p.did,v);if(heal?.noEffect253)noEffect253=true;
    r.battleReceipts=logs.concat([{id:v.id,did:p.did,result:result,noEffect253:noEffect253||undefined,healReason251:heal?.healReason251,healPending257:heal?.healPending257,at:Date.now()}]).slice(-2000);
    try{localStorage.setItem(SW.KEY,JSON.stringify(SW.S));}catch(e){SW.S=before;return;}
    if(result==='applied'||result==='queued'){if(SW.netCommandBarrier)SW.netCommandBarrier();SW.save();if(SW.ui.v==='gm')SW.render(true);if(['attackBatch','powerBatch'].includes(v.type)&&SW.netBattleAttackToast)SW.netBattleAttackToast(r,p.did,v.id);}
    ack(result,noEffect253,heal?.healReason251,heal?.healPending257);onlNotify();
  }
  function battleAck(m){
    var r=battleRoom(),v;try{v=JSON.parse(m.text||'');}catch(e){return;}
    if(!r||m.from!==r.masterDid||m.to!==deviceId()||!v||v.roomId!==r.roomId )return;
    var row=(SW.S.netAttackOutbox||[]).find(x=>x.roomId===r.roomId&&x.masterDid===r.masterDid&&x.payload.id===v.id);
    if(row){
      if(v.result==='queued'&&v.healPending257===true&&healingPayload257(row.payload)){if(!row.healPending257){row.healPending257=true;if(SW.save()===false){delete row.healPending257;return;}attackSent=null;heroTx=null;onlHeroChanged();toast('Исцеление ожидает результата цели. Повторно ОС не списываются.','i');onlNotify();}return;}
      if(['applied','queued','denied','unknown','rejected'].indexOf(v.result)>=0)attackFinish(r,row,v.result,v.noEffect253,v.healReason251);return;}
    var reaction=reactionRows(r).find(function(item){return item.payload.id===v.id;});
    if(reaction){
      if(['applied','denied','unknown','rejected'].indexOf(v.result)>=0&&reactionFinish(reaction,v.result)){
        if(battleViews[r.code])battleViews[r.code].stale=true;
        battleRequest(true);onlNotify();
      }
      return;
    }
    if(!battlePending||battlePending.sid!==onl.sid||battlePending.id!==v.id)return;
    battlePending=null;if(battleViews[r.code])battleViews[r.code].stale=true;battleReq=null;battleRx=null;toast(v.result==='applied'?'Мастер сохранил изменение':v.result==='queued'?'Заявка передана мастеру':'Изменение не принято; обновляем данные',['applied','queued'].indexOf(v.result)>=0?'ok':'i');battleRequest(true);onlNotify();
  }
  var battleDirtyTimer=null;
  function battleChanged(){
    if(!onl.active||onl.role!=='host')return;var r=onlCampaignHostRoom();if(!r)return;
    var sig=JSON.stringify([onl.sid,r.npcs||[],r.battleDamageRequests||[],r.battleAreaChecks225||[],r.battleDamageMode,r.battleAutomation,r.battleRound,r.sight266,r.battleEpoch,r.battleEndedEpoch,!!r.battleVisible,r.players&&r.players.map(function(p){return [p.did,p.heroId,p.heroStats,p.battleExit,p.summonIssues,p.attackToken,SW.netAttackBlocked&&SW.netAttackBlocked(r,p)];}),SW.S.gm.combat,SW.S.gm.turn]);
    if(sig===battleSig)return;battleSig=sig;
    clearTimeout(battleDirtyTimer);var sid=onl.sid;
    battleDirtyTimer=setTimeout(function(){if(sid!==onl.sid||!onl.active||onl.role!=='host')return;
      (r.players||[]).forEach(function(p){if(p&&Number(p.build)>=164&&onlPeerByDid(p.did))onlSendOne('battleDirty',p.did,{text:r.id},0,sid,true);});
    },500);
  }
  function onlHostMsg(m) {
    var did = String(m.from || ''), p, sid = onl.sid;
    if (!did) return;
    if (m.t === 'join') {
      /* повторный join не создаёт дубль: отвечаем welcome снова, чтобы восстановить потерянный ответ */
      p = onlPeer(did);
      var jn = String(m.name || '').replace(/^\s+|\s+$/g, ''), jren = false;
      if (!p) { p = onlPeerNew(did, jn || 'Игрок'); onlHello(p); }
      else if (jn && jn !== p.name) { p.name = jn; if (p.status === 'open') jren = true; }
      p.lastSeen = Date.now(); onl.lastPeerMsg = p.lastSeen;
      onl.lastJoinDid = did;
      dmark(p, 'получен join');
      if (p.status !== 'open') { p.status = 'open'; dmark(p, 'join: снова в сети'); onlHello(p); }
      else if (jren) onlHello(p);
      if (p.kicked) { onlSendOne('kick', did, { by: String(st.name || 'Мастер') }, 1, sid, true); return; }
      try{if(Number(JSON.parse(m.text||'{}').build)<160)onlRememberHero(p,m);}catch(e){}
      if (!p.welcomeDue || Date.now() >= p.welcomeDue) {
        p.welcomeDue = Date.now() + 5000;
        onlSendOne('welcome', did, { name: (st.name || onl.name || 'Мастер'), text: onlCampaignHostText() }, 2, sid, true);
      }
      onlPresenceGo();
      noticeFlush(p);resourceFlush(p);
      onlNotify();
      return;
    }
    if (m.t === 'leave') { onlPeerOff(did, 'leave'); return; }
    p = onlPeer(did);
    if (p&&!p.kicked) {
      var hr=onlCampaignHostRoom(),packetRoom='';try{packetRoom=JSON.parse(m.text||'{}').roomId;}catch(e){}
      if(p.status!=='open'&&m.to===deviceId()&&hr&&packetRoom===hr.id&&['battleGet','battleCmd','guestChat','noticeAck','heroPart','resourceAck','partyPart'].indexOf(m.t)>=0&&(hr.players||[]).some(function(x){return x.did===did;}))onlPeerTouch(p,m.name);
      else{p.lastSeen=Date.now();onl.lastPeerMsg=p.lastSeen;}
    }
    if (m.t === 'presence') {
      if (!p) { p = onlPeerNew(did, m.name || 'Игрок'); onlHello(p); onlNotify(); }
      else if (p.status !== 'open') { onlPeerTouch(p, m.name); }
      else { dmark(p, 'получен presence'); onlPeerName(p, m.name); }
      onlRememberHero(p,m);noticeFlush(p);resourceFlush(p);
      return;
    }
    if(m.t==='partyPart'){partyWireReceive(p,m,true);return;}
    if(m.t==='battleGet'){battleSend(p,m);return;}
    if(m.t==='battleCmd'){battleHostCommand(p,m);return;}
    if(m.t==='battleResult'){var room=onlCampaignHostRoom(),v;try{v=JSON.parse(m.text||'');}catch(e){return;}
      if(battleAuthorized(p,m,room)&&v&&v.roomId===room.id&&SW.netBattleDamageResult){var before=JSON.parse(JSON.stringify(SW.S));if(SW.netBattleDamageResult(room,p.did,v)){
        var d=(room.battleDamageRequests||[]).find(x=>x.id===v.id),rec=d&&d.powerKind==='heal'&&SW.isHealingPower(d.powerId)&&(room.battleReceipts||[]).find(x=>x.id===d.attackId&&x.did===d.did&&x.healPending257);
        if(rec){rec.result=d.status;delete rec.healPending257;if(d.status==='rejected'&&SW.healReasonText251(d.healReason251)){rec.noEffect253=true;rec.healReason251=d.healReason251;}}
        if(v.result==='applied')attackFenceChanged(room,p.did);
        if(SW.save()===false){SW.S=before;return;}
        if(rec)onlSendOne('battleAck',rec.did,{text:JSON.stringify({roomId:room.id,id:rec.id,result:rec.result,noEffect253:rec.noEffect253,healReason251:rec.healReason251})},1,onl.sid,true);
        if(SW.netBattleResultToast253)SW.netBattleResultToast253(room,v.id);onlNotify();}}return;}
    if(m.t==='heroPart'){receiveHeroPart(p,m);return;}
    if(m.t==='guestChat'){hostGuestChat(p,m);return;}
    if (m.t === 'noticeAck'){noticeAck(p,m);return;}
    if (m.t === 'resourceAck'){resourceAck(p,m);return;}
    if (m.t === 'pong') {
      if (p) { p.rtt = Math.max(0, Date.now() - (Number(m.pts) || Date.now())); dmark(p, 'получен pong'); onlNotify(); }
      return;
    }
    if (m.t === 'ping') {
      if (!p) p = onlPeerNew(did, m.name || 'Игрок');
      dmark(p, 'получен ping');
      onlSendOne('pong', did, { pts: (m.pts != null ? m.pts : m.ts) }, 1, sid, true);
      return;
    }
    if (m.t === 'say') {
      if (!p) p = onlPeerNew(did, m.name || 'Игрок');
      dmark(p, 'получено say');
      toast(String(p.name || 'Игрок') + ': ' + String(m.text || ''), 'i');
      return;
    }
    if(m.t==='publicEdit'){publicHostEdit(p,m);return;}
    if(m.t==='publicGet'){publicSend(p,m);return;}
    if (m.t === 'rulesGet') { onlRulesSend(p, m); return; }
    if (m.t === 'kickAck') { if (onl.kickWait && onl.kickWait.did === did) onlKickAck(did); return; }
  }
  function onlGuestMsg(m) {
    var did = String(m.from || ''), p, sid = onl.sid;
    if (!did) return;
    if (m.t === 'welcome') {
      /* гость считает себя подключённым только после адресованного welcome от мастера */
      if (onl.masterDid && onl.masterDid !== did) return;
      onl.masterDid = did;
      onlCampaignRemember(m, true);
      onl.gotOffer = true;
      onlJoinStop();
      onl.joinTries = 0;
      p = onlPeer(did);
      var first = !onl.connectedOnce;
      if (!p) p = onlPeerNew(did, m.name || 'Мастер');
      else if (m.name) p.name = String(m.name);
      p.lastSeen = Date.now(); onl.lastPeerMsg = p.lastSeen;
      onl.connectedOnce = true;
      onlPresStart();
      if (p.status !== 'open' || first) {
        p.status = 'open';
        dmark(p, first ? 'получен welcome' : 'получен welcome: снова в сети');
        if (!first) toast('Связь с ' + (p.name || 'Мастер') + ' восстановлена', 'ok');
        onlHello(p);
      } else dmark(p, 'повторный welcome');
      onlPhase('done');
      onlHeroChanged();guestChatFlush();if(metadataSid!==sid)onlRefreshMetadata();
      onlNotify();
      return;
    }
    if (m.t === 'kick') {
      /* мастер исключил: уведомление, лучшая попытка подтверждения, полная остановка, без автоповторов входа */
      if (onl.masterDid && onl.masterDid !== did) return;
      onlCampaignForget(onl.code);
      toast('Мастер убрал вас из комнаты', 'err');
      var kk = onl.key, kt = onl.topic;
      if (kk && kt) {
        var ack = { p: 'm1', id: 'ka:' + Date.now().toString(36) + Math.floor(Math.random() * 1679616).toString(36), t: 'kickAck', from: deviceId(), to: did, ts: Date.now(), pts: null, name: '', text: '' };
        onlSeal(ack, kk).then(function (body) { try { if (body.length <= 4000) onlRawPub(kt, body); } catch (e) { } })['catch'](function () { });
      }
      onlStop('kicked');
      return;
    }
    if (m.t === 'leave') { onlPeerOff(did, 'leave'); return; }
    if (!onl.masterDid || did !== onl.masterDid) return;
    p = onlPeer(did);
    if (p) {if(p.status!=='open'&&m.to===deviceId()&&onl.connectedOnce)onlPeerTouch(p,m.name);else{p.lastSeen=Date.now();onl.lastPeerMsg=p.lastSeen;}}
    if(m.t==='snapshotReq'&&m.to===deviceId()){var rr=onlCampaignList().find(function(x){return x.code===onl.code&&x.masterDid===did;});
      if(rr&&rr.roomId===m.text){heroTx=null;onlHeroChanged();}
      else if(rr&&Number(rr.masterBuild)>=204){try{var fence=JSON.parse(m.text);if(fence.roomId===rr.roomId&&typeof fence.attackToken==='string'&&fence.attackToken.length<=80){heroFence={sid:onl.sid,roomId:rr.roomId,token:fence.attackToken};heroTx=null;onlHeroChanged();}else if(fence.roomId===rr.roomId&&Number(rr.masterBuild)>=207&&typeof fence.gearUid==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(fence.gearUid)&&campaignRights().gear){gearDetailWanted={sid:onl.sid,roomId:rr.roomId,uid:fence.gearUid};heroTx=null;onlHeroChanged();}}catch(e){}}
      return;}
    if(m.t==='heroAck'&&m.to===deviceId()){heroAttackAck(m);return;}
    if(m.t==='partyPart'){partyWireReceive(p,m,false);return;}
    if(m.t==='battlePart'){battleReceive(m);return;}
    if(m.t==='battleAck'){battleAck(m);return;}
    if(m.t==='battleDirty'){var br=battleRoom();if(br&&m.to===deviceId()&&m.text===br.roomId){if(battleViews[br.code])battleViews[br.code].stale=true;battleRequest(true);onlNotify();}return;}
    if(m.t==='guestChatAck'){guestChatAck(m);return;}
    if(m.t==='notice'){noticeReceive(m);return;}
    if(m.t==='resource'){resourceReceive(m);return;}
    if(m.t==='publicAck'){publicGuestAck(m);return;}
    if(m.t==='publicPart'){if(m.to===deviceId())publicReceive(m);return;}
    if (m.t === 'rulesPart') { if (m.to === deviceId()) onlRulesReceive(m); return; }
    if (m.t === 'presence') {
      if (onlCampaignRemember(m, false)) onlNotify();
      if (!p) { p = onlPeerNew(did, m.name || 'Мастер'); onlHello(p); onlNotify(); }
      else if (p.status !== 'open') { onlPeerTouch(p, m.name); }
      else { dmark(p, 'получен presence'); onlPeerName(p, m.name); }
      return;
    }
    if (m.t === 'pong') {
      if (p) { p.rtt = Math.max(0, Date.now() - (Number(m.pts) || Date.now())); dmark(p, 'получен pong'); onlNotify(); }
      return;
    }
    if (m.t === 'ping') {
      if (!p) p = onlPeerNew(did, m.name || 'Мастер');
      dmark(p, 'получен ping');
      onlSendOne('pong', did, { pts: (m.pts != null ? m.pts : m.ts) }, 1, sid, true);
      return;
    }
    if (m.t === 'say') {
      if (!p) p = onlPeerNew(did, m.name || 'Мастер');
      dmark(p, 'получено say');
      toast(String(p.name || 'Мастер') + ': ' + String(m.text || ''), 'i');
      return;
    }
  }
  /* R132: ограниченное подтверждение kick (QoS 0 не гарантирует доставку; без постоянного бана) */
  function onlKickStart(id) {
    var p = st.peers[id];
    if (!p || p.transport !== 'mqtt') return false;
    if (!peerLive(p) || !onl.active || !onl.key) return false;
    p.kicked = true;
    onl.kickWait = { id: id, did: p.did, sid: onl.sid, tries: 0, timer: null };
    dmark(p, 'исключение отправлено');
    onlKickTry(onl.kickWait);
    return true;
  }
  function onlKickTry(kw) {
    if (!kw || onl.kickWait !== kw || !kw.id) return;
    if (!onl.active || kw.sid !== onl.sid) { onl.kickWait = null; return; }
    if (kw.tries >= 3) {
      var p = st.peers[kw.id];
      if (p) { dErr(p, 'исключение не подтверждено (доставка MQTT не гарантирована)'); closePeer(kw.id); }
      onl.kickWait = null;
      return;
    }
    kw.tries++;
    onlSendOne('kick', kw.did, { by: String(st.name || 'Мастер') }, 0, kw.sid, true);
    kw.timer = setTimeout(function () { kw.timer = null; onlKickTry(kw); }, 1800);
  }
  function onlKickAck(did) {
    var kw = onl.kickWait;
    if (!kw || kw.did !== did) return;
    if (kw.timer) { clearTimeout(kw.timer); kw.timer = null; }
    var p = st.peers[kw.id];
    if (p) dmark(p, 'исключение подтверждено');
    onl.kickWait = null;
    closePeer(kw.id);
  }
  function onlJoinStop() { if (onl.joinTimer) { clearInterval(onl.joinTimer); onl.joinTimer = null; } }
  /* join уходит только после готовности подписки хотя бы на одном брокере */
  function onlSendJoin() {
    if (!onl.active || onl.role !== 'guest') return;
    if (!onl.subOk || !onl.key) return;
    if (onl.joinBusy) return;
    if (onl.gotOffer && onlConnected()) return;
    var sid = onl.sid;
    onl.joinBusy = true;
    onl.joinTries++;
    onl.lastJoinAt = Date.now();
    onlSendOne('join', '', { name: onl.name, text:JSON.stringify({hero:1,build:String(window.SW_BUILD||''),name:''}) }, 2, sid, true).then(function (ok) {
      if (sid !== onl.sid) return;
      onl.joinBusy = false;
      if (!ok) { onl.errText = 'Сервис связи недоступен'; onlNotify(); }
      else if (onl.errText) { onl.errText = ''; onlNotify(); }
    })['catch'](function () { if (sid === onl.sid) onl.joinBusy = false; });
  }
  function onlJoinStart() {
    onlJoinStop();
    if (!onl.active || onl.role !== 'guest') return;
    var sid = onl.sid;
    onl.joinTimer = setInterval(function () {
      if (!onl.active || sid !== onl.sid || onl.role !== 'guest') { onlJoinStop(); return; }
      if (onlConnected()) return;
      onlSendJoin();
    }, 8000);
  }
  function onlRawPub(topic, body) {
    if (mqtt.closed || !topic || !body) return false;
    var n = 0, i, id, cl;
    for (i = 0; i < MQTT_IDS.length; i++) {
      id = MQTT_IDS[i]; cl = mqtt.clients[id];
      try { if (cl && cl.ready && cl.send(topic, body)) n++; } catch (e) { }
    }
    return n > 0;
  }
  /* best-effort leave со старыми ключами; не ждём бесконечно и не переподключаем MQTT */
  function onlLeave(topic, key, to) {
    if (!to || !topic || !key) return Promise.resolve(false);
    var m = { p: 'm1', id: 'lv:' + Date.now().toString(36) + Math.floor(Math.random() * 1679616).toString(36), t: 'leave', from: deviceId(), to: String(to), ts: Date.now(), pts: null, name: '', text: '' };
    return onlSeal(m, key).then(function (body) {
      if (body.length > 4000) return false;
      return onlRawPub(topic, body);
    })['catch'](function () { return false; });
  }
  function onlResetSub(topic) {
    if (!topic) return;
    var i, id;
    for (i = 0; i < MQTT_IDS.length; i++) { id = MQTT_IDS[i]; if (mqtt.sent[id]) delete mqtt.sent[id][topic]; }
  }
  /* один таймер на сессию: presence ~30 с, офлайн после ~90 с без сигналов */
  function onlTick() {
    if (!onl.active) return;
    var now = Date.now(), ids = Object.keys(st.peers), i, p, lost = false;
    if(onl.es&&onl.topic){MQTT_IDS.forEach(function(id){var cl=mqtt.clients[id];if(cl&&cl.ready&&mqtt.sent[id][onl.topic]!==true)mqttSubOn(id,cl,onl.topic);});}
    for (i = 0; i < ids.length; i++) {
      p = st.peers[ids[i]];
      if (!p || p.transport !== 'mqtt') continue;
      if (p.status === 'open' && now - (p.lastSeen || 0) > 90000) { p.status = 'off'; dmark(p, 'нет сигналов 90 с'); lost = true; }
    }
    if (lost) { onlNotify(); if (onl.role === 'host') onlPresenceGo(); }
    if(onl.role==='guest'&&onlConnected()){if(metadataSid!==onl.sid)onlRefreshMetadata();guestChatFlush();var br=battleRoom(),view=br&&battleViews[br.code];if(br&&SW.S.netAttackOutbox?.some(x=>x.roomId===br.roomId&&x.masterDid===br.masterDid))battleAttackFlush(br);if(br)reactionFlush(br);if(!view||view.sid!==onl.sid||view.stale||now-view.at>30000)battleRequest(false);}
    if(onl.role==='host')ids.forEach(function(id){noticeFlush(st.peers[id]);});
    if(SW.partyTick&&onlConnected())SW.partyTick();
    if (now >= (onl.presDue || 0)) {
      onl.presDue = now + 30000;
      if (onl.role === 'host') onlPresenceGo();
      else if (onl.role === 'guest') {
        if (onlConnected()) onlPresenceGo();
        else if (onl.connectedOnce && !onl.joinTimer) onlJoinStart();
      }
    }
  }
  function onlBrokerChange() {
    if (!onl.active) return;
    var up = mqttState.up || 0, prev = onl.upPrev || 0;
    onl.upPrev = up;
    if (up > 0 && prev === 0) {
      if (!onl.subOk && !onl.subBusy) {
        if (onl.retryTimer) { clearTimeout(onl.retryTimer); onl.retryTimer = null; }
        onl.retry = 0;
        onlOpenEs();
      } else if (onl.subOk) {
        if (onl.role === 'host' || onlConnected()) onlPresenceGo(); else onlSendJoin();
      }
    }
    onlStatusNow();
    onlNotify();
  }
  /* новая онлайн-сессия несовместима с офлайн-пирами WebRTC */
  function onlOfflineClear() {
    var ids = Object.keys(st.peers), i, p;
    for (i = 0; i < ids.length; i++) {
      p = st.peers[ids[i]];
      if (!p || p.transport === 'mqtt') continue;
      try { if (p.dc) { p.dc.onopen = p.dc.onmessage = p.dc.onclose = p.dc.onerror = null; p.dc.close(); } } catch (e) { }
      try { if (p.pc) { p.pc.ondatachannel = null; p.pc.close(); } } catch (e) { }
      delete st.peers[ids[i]];
    }
    st.invite = ''; st.answer = '';
  }
  /* R81-W2: активная онлайн-сессия переживает перезагрузку (sw.net.session.v1) */
  var ONL_SESS_KEY = 'sw.net.session.v1';
  function onlSessClear() { try { localStorage.removeItem(ONL_SESS_KEY); } catch (e) { } }
  function onlSessRead() {
    var raw = null, o = null;
    try { raw = localStorage.getItem(ONL_SESS_KEY); } catch (e) { raw = null; }
    if (!raw) return null;
    try { o = JSON.parse(raw); } catch (e) { o = null; }
    if (!o || typeof o !== 'object' || Object.prototype.toString.call(o) === '[object Array]') { onlSessClear(); return null; }
    var role = o.role === 'host' ? 'host' : (o.role === 'guest' ? 'guest' : '');
    var code = onlNorm(o.code);
    if (!role || code.length !== 8) { onlSessClear(); return null; }
    var roomId = String(o.roomId || '');
    if (role === 'host' && !roomId) { onlSessClear(); return null; }
    return { v: 1, role: role, name: String(o.name || '').slice(0, 80), code: code, roomId: role === 'host' ? roomId : '' };
  }
  function onlSessSave(rec) {
    if (!rec) return;
    var code = onlNorm(rec.code);
    if (!code || code.length !== 8) return;
    var o = { v: 1, role: rec.role === 'host' ? 'host' : 'guest', name: String(rec.name || '').slice(0, 80), code: code };
    if (o.role === 'host') o.roomId = String(rec.roomId || '');
    try { localStorage.setItem(ONL_SESS_KEY, JSON.stringify(o)); } catch (e) { }
  }
  function onlHostOpen(roomCode) {
    if (!onlOk()) { toast('Онлайн-режим недоступен в этом браузере', 'err'); return false; }
    var code = onlNorm(roomCode);
    if (code.length !== 8) return false;
    if (onl.active && onl.role === 'host' && onl.code === code) return true;
    onlStop();
    onlOfflineClear();
    onl.sid++;
    onl.active = true; onl.role = 'host'; onl.code = code; onl.phase = 'live';
    onl.name = profDisplay('host'); st.name = onl.name;
    onl.sinceTs = Math.floor(Date.now() / 1000) - 120;
    onlPresStart();
    onlOpenEs();
    onlSessSave({ role: 'host', name: onl.name, code: code, roomId: st.room });
    onlNotify();
    return true;
  }
  function onlGuestJoin(roomCode, name) {
    if (!onlOk()) { toast('Онлайн-режим недоступен в этом браузере', 'err'); return false; }
    var code = onlNorm(roomCode);
    if (code.length !== 8) { toast('Код комнаты — 8 символов, например ABCD-2345', 'err'); return false; }
    if (onl.active && onl.role === 'guest' && onl.code === code) return true;
    onlStop();
    onlOfflineClear();
    onl.sid++;
    onl.active = true; onl.role = 'guest'; onl.code = code; onl.name = profDisplay('guest'); st.name = onl.name;
    st.room = '';
    onl.phase = 'search'; onl.sinceTs = Math.floor(Date.now() / 1000) - 120;
    onl.errText = ''; onl.gotOffer = false; onl.masterDid = ''; onl.connectedOnce = false;
    onlJoinStart();
    onlOpenEs();
    onlSessSave({ role: 'guest', name: onl.name, code: code, roomId: '' });
    onlNotify();
    return true;
  }
  /* R81-W3: смена имени профиля при активной онлайн-сессии — без переподключения и пакетов */
  function onlProfileSync() {
    if (!onl.active) return false;
    var nm = profDisplay(onl.role === 'host' ? 'host' : 'guest');
    if (!nm || nm === onl.name) return false;
    onl.name = nm; st.name = nm;
    onlSessSave({ role: onl.role === 'host' ? 'host' : 'guest', name: nm, code: onl.code, roomId: onl.role === 'host' ? st.room : '' });
    return true;
  }
  function onlFinishStop(job) {
    var done = false, tm = null;
    function fin() {
      if (done) return;
      done = true;
      if (tm) { clearTimeout(tm); tm = null; }
      if (!onl.active) mqttClose();
    }
    if (!job) { fin(); return; }
    tm = setTimeout(fin, 600);
    job.then(fin, fin);
  }
  function onlStop(reason) {
    var was = onl.active || !!onl.role;
    var topic = onl.topic, key = onl.key;
    var ids = Object.keys(st.peers), i, p, job = null;
    if (was && mqttState.connected && key && topic) {
      /* leave — best-effort старыми ключами до очистки; таймаут 90 с — запасной путь */
      for (i = 0; i < ids.length; i++) {
        p = st.peers[ids[i]];
        if (p && p.transport === 'mqtt' && p.did && p.status === 'open') job = onlLeave(topic, key, p.did);
      }
    }
    onl.active = false;
    onl.sid++;clearTimeout(battleTimer);battleReq=null;battleRx=null;
    onlCloseEs();
    if (onl.retryTimer) { clearTimeout(onl.retryTimer); onl.retryTimer = null; }
    onlJoinStop();
    onlPresStop();
    if (onl.kickWait) { if (onl.kickWait.timer) clearTimeout(onl.kickWait.timer); onl.kickWait = null; }
    for (i = 0; i < ids.length; i++) {
      p = st.peers[ids[i]];
      if (p && p.transport === 'mqtt') delete st.peers[ids[i]];
    }
    if (st.role === 'host' || st.role === 'guest') { st.role = ''; st.invite = ''; st.answer = ''; }
    onl.role = ''; onl.code = ''; onl.topic = ''; onl.key = null; onl.keyP = null;
    onl.lastId = ''; onl.seen = {}; onl.retry = 0; onl.lastEvent = 0; onl.lastPeerMsg = 0;
    onl.gotOffer = false; onl.masterDid = ''; onl.joinTries = 0; onl.joinBusy = false; onl.errText = '';
    onl.hostQ = []; onl.hostBusy = false; onl.phase = 'off';
    onlSessClear();
    onl.subOk = false; onl.subBusy = false; onl.upPrev = 0; onl.connectedOnce = false;
    onl.presDue = 0; onl.presBusy = false; onl.presTries = 0; onl.lastJoinDid = ''; onl.kickAckBy = '';
    onl.kickedStop = (reason === 'kicked');
    onlFinishStop(job);
    if (was) { onlStatusNow(); onlNotify(); }
  }
  function onlStatus() {
    if (onl.role === 'guest') {
      if (!onl.active) return onl.kickedStop ? 'Онлайн выключен' : (onl.errText || 'Онлайн выключен');
      if (!onlOk()) return 'Нет связи с сервисом';
      if (!mqttState.connected) return 'Восстанавливаем связь…';
      if (onlConnected()) return 'Подключено';
      if (onl.phase === 'done') return 'Восстанавливаем связь…';
      return 'Ищем мастера…';
    }
    if (!onl.active) return 'Онлайн выключен';
    if (!mqttState.connected) return 'Восстанавливаем связь…';
    if (!onl.subOk) return 'Подключаемся…';
    if (onlConnected()) return 'Подключено';
    return 'Ожидание игроков';
  }
  function onlVis() {
    if (typeof document === 'undefined' || document.visibilityState !== 'visible') return;
    if (!onl.active) return;
    if (!mqttState.connected) {
      mqtt.closed = false;
      var i, id;
      for (i = 0; i < MQTT_IDS.length; i++) {
        id = MQTT_IDS[i];
        if (!mqtt.clients[id] || !mqtt.clients[id].ready) { if (!mqtt.connecting[id]) mqttOpen(id)['catch'](function () { mqttSchedule(id); }); }
      }
    }
    if (!onl.subOk && !onl.subBusy) {
      if (onl.retryTimer) { clearTimeout(onl.retryTimer); onl.retryTimer = null; }
      onl.retry = 0;
      onlOpenEs();
    } else if (onl.subOk) {
      if (onl.role === 'guest' && !onlConnected()) onlSendJoin();
      else onlPresenceGo();
    }
    onlNotify();
  }
  if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('visibilitychange', onlVis);
  function onlSelfTest(onStep) {
    var out=[],T=8000;
    function step(line){out.push(line);try{if(onStep)onStep(line);}catch(e){}}
    function wt(p,ms){return new Promise(function(resolve){var done=false,t=setTimeout(function(){if(!done){done=true;resolve({timeout:true});}},ms);Promise.resolve(p).then(function(v){if(!done){done=true;clearTimeout(t);resolve({v:v});}},function(e){if(!done){done=true;clearTimeout(t);resolve({err:String(e&&e.message||e)});}});});}
    var sub=!!(window.crypto&&window.crypto.subtle),ws=typeof WebSocket!=='undefined';
    step('Среда: crypto.subtle '+(sub?'да':'нет')+' · WebSocket '+(ws?'да':'нет')+' · сеть '+(navigator.onLine?'онлайн':'офлайн'));
    if(!sub||!ws){step('Итог: среда не поддерживает онлайн');return Promise.resolve(out);}
    var code=onlNewCode();
    return wt(Promise.all([onlTopic(code),onlKey(code)]),T).then(function(r){
      if(!r.v){step('Итог: ошибка подготовки темы и ключа');return out;}
      var topic=r.v[0],key=r.v[1];
      step('Временная тема и ключ готовы. Проверяем каждый брокер отдельно.');
      function test(b){
        var start=Date.now(),cl;
        return mqttConnect(b.url,T).then(function(c){
          cl=c;step(b.id+' · соединение: '+(Date.now()-start)+' мс');
          var ts=Date.now(),from=deviceId(),receipt;var echo=new Promise(function(resolve){receipt=resolve;});
          return c.subscribe(topic,function(receivedTopic,payload){
            if(receivedTopic!==topic)return;
            onlOpenEx(payload,key).then(function(x){if(x.m&&x.m.t==='test'&&x.m.ts===ts&&x.m.from===from&&x.m.broker===b.id)receipt(true);});
          }).then(function(ok){
            if(!ok){step(b.id+' · подписка: отказ или таймаут SUBACK');return false;}
            step(b.id+' · подписка: подтверждена');
            return onlSeal({t:'test',from:from,ts:ts,broker:b.id},key).then(function(body){
              var pub=Date.now();if(!c.send(topic,body)){step(b.id+' · отправка: ошибка');return false;}
              step(b.id+' · отправка: передано в WebSocket (не подтверждение доставки)');
              return wt(echo,T).then(function(q){step(b.id+' · круг: '+(q.v?(Date.now()-pub)+' мс':'нет эха за 8 с'));return !!q.v;});
            });
          });
        }).catch(function(e){step(b.id+' · ошибка: '+String(e&&e.message||e));return false;}).then(function(ok){if(cl)cl.close();return {id:b.id,ok:ok};});
      }
      return Promise.all(MQTT_BROKERS.map(test)).then(function(rows){
        var ok=rows.filter(function(x){return x.ok;}).map(function(x){return x.id;});
        step(ok.length?'Итог: эхо подтверждено через '+ok.join(', ')+'. Между устройствами нужен хотя бы один общий доступный брокер.':'Итог: ни один брокер не подтвердил полный круг.');return out;
      });
    });
  }
  var online = {
    hostOpen: onlHostOpen,
    guestJoin: onlGuestJoin,
    stop: onlStop,
    status: onlStatus,
    newCode: onlNewCode,
    norm: onlNorm,
    fmt: onlFmt,
    selfTest: onlSelfTest,
    cnt: onlCnt,
    mqttState: mqttState,
    state: onl,
    sessionRead: onlSessRead,
    sessionClear: onlSessClear,
    campaigns: function () { return onlCampaignList().map(function (r) { return JSON.parse(JSON.stringify(r)); }); },
    publicEdit:publicEdit,publicReady:publicReady,
    campaignChanged: onlCampaignChanged,
    heroChanged: onlHeroChanged,refreshMetadata:onlRefreshMetadata,requestHero:requestHero,battleView:battleView,battleRequest:battleRequest,battleCommand:battleCommand,battleCanCommand:battleCanCommand,battleSubmitAttack:battleSubmitAttack,battleAttackReady:battleAttackReady,battleAttackStatus:battleAttackStatus,battleChanged:battleChanged,
    battleReactionView:battleReactionView,battleSubmitReaction:battleSubmitReaction,battleReactionAnswer:battleReactionAnswer,maintenanceDebitProof270:maintenanceDebitProof270,
    noticeQueue:noticeQueue,guestChatQueue:guestChatQueue,selfDid:deviceId,partySend:partyWireSend,partyConnected:onlConnected,
    notices:noticeList,
    resourceQueue:resourceQueue,resourcePermission:resourcePermission,inventoryQueue:inventoryQueue,inventoryEditQueue:inventoryEditQueue,requestGearDetail:requestGearDetail,powerSkillQueue:powerSkillQueue,
    forgetCampaign: onlCampaignForget
  };
  var net = SW.net = {
    supported: !!RTC || onlOk(),
    state: st,
    onchange: [],
    hostInvite: hostInvite,
    hostAccept: hostAccept,
    guestJoin: guestJoin,
    send: send,
    ping: ping,
    say: say,
    diagText: diagText,
    peerLive: peerLive,
    onhello: [],
    closePeer: closePeer,
    kick: kick,
    closeAll: closeAll,
    online: online,
    profileChanged: onlProfileSync
  };
  /* R81-W2: восстановление активной онлайн-сессии при запуске (если приложение уже готово) */
  if (SW && typeof SW.netInitialize === 'function') { try { SW.netInitialize(); } catch (e) { } }

})();
