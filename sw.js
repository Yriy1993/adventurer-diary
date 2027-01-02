var CACHE = 'swdeluxe291';
var SHELL = [
  './index.html', './reset.html', './manifest.webmanifest',
  './style.css', './style-add.css', './icon.svg', './icon-192.png', './icon-512.png',
  './data1.js','./data2.js','./data3.js','./data4.js','./data5.js',
  './app1.js','./app2.js','./app3.js','./app4.js','./app5.js','./cloud-connect.js','./app6.js','./app7.js',
  './ui-layout-editor.js', './ui-dock.js', './ui-create.js', './pako.min.js', './jsQR.min.js', './campaign-public.js', './net.js','./party.js','./generators.js',
  './cloud/runtime-boundary.js','./cloud/runtime-game.mjs','./cloud/runtime-paging.mjs','./cloud/contract.mjs','./cloud/finance.mjs','./cloud/session.mjs','./cloud/outbox.mjs','./cloud/mock-provider.mjs','./cloud/financial-guard.mjs','./cloud/financial-demo.mjs', './cloud/financial-fixtures.mjs','./cloud/provisioning-wizard.mjs','./cloud/provisioning-fixtures.mjs'
];
self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) {
      return Promise.all(SHELL.map(function (f) {
        return c.add(f).catch(function () {});
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (ks) {
      return Promise.all(ks.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    }).then(function () {
      return caches.open(CACHE).then(function (c) {
        return c.keys().then(function (keys) {
          return Promise.all(keys.map(function (k) {
            // Resolve relative assets against the worker registration scope (also works on Pages subpaths).
            var p = k.url.split('?')[0];
            if (!SHELL.some(function(f){return new URL(f,self.registration.scope).href===p;})) return c.delete(k);
          }));
        });
      });
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('message', function (e) {
  if (e.data === 'skip') self.skipWaiting();
  if (e.data === 'purge') e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.map(function (k) { return caches.delete(k); })); }));
});
function offlinePage() {
  return new Response('<!doctype html><meta charset="utf-8"><body style="background:#08191a;color:#ffd67e;font:16px system-ui;padding:40px;text-align:center"><h2>Блокнот недоступен</h2><p>Нет сети, и кэш пуст — откройте приложение хотя бы раз при интернете.</p>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  var u = new URL(e.request.url);
  if (u.origin !== location.origin) return;
  var page = e.request.mode === 'navigate' || /\/(index|check|reset)\.html?$/.test(u.pathname) || u.pathname.endsWith('/');
  if (page) {
    e.respondWith(
      caches.open(CACHE).then(function (c) {
        var want = /reset\.html?$/.test(u.pathname) ? 'reset.html' : 'index.html';
        return c.match(want, { ignoreSearch: true }).then(function (hit) {
          if (hit) {
            fetch(e.request, { cache: 'no-store' }).then(function (r) {
              if (r && r.ok) c.put(want, r.clone()).catch(function () {});
            }).catch(function () {});
            return hit;
          }
          return fetch(e.request).then(function (r) {
            if (r && r.ok) c.put(want, r.clone()).catch(function () {});
            return r;
          }).catch(function () { return offlinePage(); });
        });
      }).catch(function () { return offlinePage(); })
    );
    return;
  }

  // subresources: cache-first (ignore query strings), refresh in background, never resolve to undefined
  e.respondWith(
    caches.open(CACHE).then(function (c) {
      return c.match(e.request, { ignoreSearch: true })
        .then(function (hit) { return hit || c.match(u.origin + u.pathname, { ignoreSearch: true }); })
        .then(function (hit) {
          var net = fetch(e.request, { cache: 'no-store' }).then(function (r) {
            if (r && r.ok) { var cp = r.clone(); c.put(u.origin + u.pathname, cp).catch(function () {}); }
            return r;
          });
          if (hit) { net.catch(function () {}); return hit; }
          return net.catch(function () {
            return new Response('', { status: 504, statusText: 'Offline' });
          });
        });
    }).catch(function () { return new Response('', { status: 504, statusText: 'Offline' }); })
  );
});
