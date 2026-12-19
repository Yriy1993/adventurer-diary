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
    pc.onconnectionstatechange = function () {
      if (pc.connectionState === 'failed') { peer.status = 'err'; notify(); }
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
  function handle(peer, raw) {
    var m;
    try { m = JSON.parse(String(raw)); } catch (e) { return; }
    if (!m || !m.t) return;
    if (m.t === 'hello') {
      if (m.name) peer.name = String(m.name);
      peer.status = 'open';
      toast('Связь с ' + peer.name + ' установлена', 'ok');
      notify();
    } else if (m.t === 'ping') {
      if (peer.dc && peer.dc.readyState === 'open') {
        try { peer.dc.send(JSON.stringify({ t: 'pong', ts: m.ts })); } catch (e) { }
      }
    } else if (m.t === 'pong') {
      peer.rtt = Math.max(0, Date.now() - (Number(m.ts) || Date.now()));
      toast('Круг: ' + peer.rtt + ' мс', 'ok');
      notify();
    }
  }
  function wire(peer, dc) {
    peer.dc = dc;
    dc.onopen = function () {
      try { dc.send(JSON.stringify({ t: 'hello', name: st.name || 'Игрок' })); } catch (e) { }
    };
    dc.onmessage = function (ev) { handle(peer, ev.data); };
    dc.onclose = function () { peer.dc = null; if (peer.status === 'open') { peer.status = 'err'; notify(); } };
    dc.onerror = function () { peer.status = 'err'; notify(); };
  }
  function hostInvite() {
    if (!RTC) { toast('Браузер не поддерживает прямую связь', 'err'); return false; }
    st.role = 'host';
    var id = uid();
    var peer = { id: id, name: '', status: 'wait', rtt: null, pc: null, dc: null };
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
      })['catch'](function (e) { peer.status = 'err'; toast('Приглашение не создано: ' + errText(e), 'err'); notify(); });
    } catch (e) {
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
      notify();
    })['catch'](function (e) { peer.status = 'err'; toast('Ответ не принят: ' + errText(e), 'err'); notify(); });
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
    var peer = { id: id, name: o.name || 'Мастер', status: 'wait', rtt: null, pc: null, dc: null };
    st.peers = {}; st.peers[id] = peer;
    try {
      var pc = newPc(peer);
      peer.pc = pc;
      pc.ondatachannel = function (ev) { wire(peer, ev.channel); };
      pc.setRemoteDescription({ type: 'offer', sdp: o.sdp }).then(function () {
        return pc.createAnswer();
      }).then(function (ans) {
        return pc.setLocalDescription(ans);
      }).then(function () {
        return waitIce(pc);
      }).then(function () {
        st.answer = enc('A', { id: id, name: st.name || 'Игрок', sdp: pc.localDescription.sdp });
        notify();
      })['catch'](function (e) { peer.status = 'err'; toast('Ответ не создан: ' + errText(e), 'err'); notify(); });
    } catch (e) {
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

  var net = SW.net = {
    supported: !!RTC,
    state: st,
    onchange: [],
    hostInvite: hostInvite,
    hostAccept: hostAccept,
    guestJoin: guestJoin,
    send: send,
    ping: ping,
    closeAll: closeAll
  };

})();
