// Monique · Tienda — service worker v1
// Red primero (siempre muestra lo último); la copia guardada es solo para cuando no hay internet.
var CACHE = 'monique-tienda-v1';
var BASE = [
  './', './index.html', './manifest.json', './productos.json',
  './icon-192.png', './icon-512.png'
];
self.addEventListener('install', function (e) {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(BASE.map(function (u) {
      return c.add(new Request(u, { cache: 'reload' })).catch(function () {});
    }));
  }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== location.origin) return;              // el pago y las funciones van siempre a la red
  e.respondWith(
    fetch(req).then(function (res) {
      if (res && res.ok && (req.destination === 'image' || /\.(html|json|js|css|png|jpg|webp)$/.test(url.pathname))) {
        var copia = res.clone();
        caches.open(CACHE).then(function (c) { c.put(req, copia); });
      }
      return res;
    }).catch(function () {
      return caches.match(req).then(function (r) {
        return r || (req.mode === 'navigate' ? caches.match('./index.html') : Response.error());
      });
    })
  );
});
