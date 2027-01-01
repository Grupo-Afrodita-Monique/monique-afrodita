// SW v232 - Red-segura: nunca causa bucles de recarga.
// Estrategia: network-first para todo; cache solo como respaldo offline.
var CACHE = 'monique-v232';
self.addEventListener('install', function(e) {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(function(c) {
    // v231: se precarga solo lo minimo. Antes bajaba el index completo, tailwind,
    // el logo y la bienvenida en cada instalacion (mas de 800 KB sin necesidad).
    return c.addAll(['./manifest.json', './icon-192.png']).catch(function(){});
  }));
});
self.addEventListener('activate', function(e) {
  e.waitUntil(caches.keys().then(function(keys) {
    return Promise.all(keys.filter(function(k) { return k !== CACHE && k.indexOf('monique-tienda-') !== 0; })
      .map(function(k) { return caches.delete(k); }));
  }).then(function() { return self.clients.claim(); }));
});
self.addEventListener('fetch', function(e) {
  if (e.request.method !== 'GET') return;
  var url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.indexOf(self.registration.scope.replace(self.location.origin, '')) !== 0) return;
  e.respondWith(
    fetch(e.request).then(function(resp) {
      if (resp && resp.ok) {
        var copy = resp.clone();
        caches.open(CACHE).then(function(c) { c.put(e.request, copy); }).catch(function(){});
      }
      return resp;
    }).catch(function() {
      return caches.match(e.request).then(function(hit) {
        if (hit) return hit;
        if (e.request.mode === 'navigate') {
          return caches.match('./').then(function(home) {
            if (home) return home;
            return new Response('<!DOCTYPE html><html lang="es"><head><meta charset="utf-8">' +
              '<meta name="viewport" content="width=device-width,initial-scale=1"><title>Monique</title>' +
              '<style>body{margin:0;min-height:100vh;display:flex;flex-direction:column;align-items:center;' +
              'justify-content:center;gap:16px;padding:28px;text-align:center;font-family:system-ui,sans-serif;' +
              'background:#fff8fc;color:#2a2230}a{background:#ae056c;color:#fff;text-decoration:none;' +
              'border-radius:12px;padding:14px 26px;font-weight:700}</style></head><body>' +
              '<div style="font-size:2.4rem">&#128260;</div>' +
              '<h2 style="font-family:Georgia,serif;font-weight:400">Sin conexi&oacute;n</h2>' +
              '<a href="./index.html">Recargar</a></body></html>',
              { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
          });
        }
        return Response.error();
      });
    })
  );
});
