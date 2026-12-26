/* Monique PWA - service worker v2
   Estrategia: precache del shell + network-first para navegacion
   + cache-first para estaticos. Nunca rompe la app si falta la red. */
var VERSION = 'monique-pwa-v266';
var SHELL = [
  './index.html',
  './productos.json',
  './manifest.json',
  './html5-qrcode.min.js',
  './tailwind.js',
  './logo-home.jpg',
  './favicon.png',
  './icon-96.png',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png',
  './cuotas.html'
];

self.addEventListener('install', function (e) {
  self.skipWaiting();
  e.waitUntil(
    caches.open(VERSION).then(function (cache) {
      // uno por uno: si un archivo falla, igual instala el resto
      return Promise.all(SHELL.map(function (url) {
        return cache.add(new Request(url, { cache: 'reload' })).catch(function () {});
      }));
    })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        if (k !== VERSION) return caches.delete(k);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('message', function (e) {
  if (e.data && e.data.action === 'skip-waiting') self.skipWaiting();
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;

  var url;
  try { url = new URL(req.url); } catch (err) { return; }

  // no tocar otros dominios (backend, fotos de Base44, CDNs)
  if (url.origin !== self.location.origin) return;

  // Navegacion: red primero, cache como respaldo (offline)
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then(function (resp) {
        if (resp && resp.ok) {
          var copy = resp.clone();
          caches.open(VERSION).then(function (c) { c.put('./index.html', copy); }).catch(function () {});
        }
        return resp;
      }).catch(function () {
        return caches.match('./index.html').then(function (hit) {
          return hit || new Response('<h1>Sin conexion</h1>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
        });
      })
    );
    return;
  }

  // Estaticos del sitio: cache primero, y se refresca en segundo plano
  e.respondWith(
    caches.match(req).then(function (hit) {
      if (hit) {
        fetch(req).then(function (resp) {
          if (resp && resp.ok) {
            var copy = resp.clone();
            caches.open(VERSION).then(function (c) { c.put(req, copy); }).catch(function () {});
          }
        }).catch(function () {});
        return hit;
      }
      return fetch(req).then(function (resp) {
        if (resp && resp.ok && url.origin === self.location.origin) {
          var copy = resp.clone();
          caches.open(VERSION).then(function (c) { c.put(req, copy); }).catch(function () {});
        }
        return resp;
      }).catch(function () {
        return caches.match('./index.html');
      });
    })
  );
});
