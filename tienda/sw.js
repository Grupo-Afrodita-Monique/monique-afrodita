// Monique · Tienda — service worker v7
// Red primero (siempre muestra lo último). El caché es solo respaldo sin internet.
// v2: no guarda fotos (eran cientos y llenaban el teléfono), solo borra SUS cachés,
//     y NUNCA devuelve un error de navegación: eso era lo que dejaba la pantalla negra.
var CACHE = 'monique-tienda-v10';
var PREFIJO = 'monique-tienda-';
var SHELL = ['./', './index.html', './manifest.json', './productos.json', './icon-192.png', './icon-512.png'];

var AVISO = '<!DOCTYPE html><html lang="es"><head><meta charset="utf-8">' +
  '<meta name="viewport" content="width=device-width,initial-scale=1"><title>Monique</title><style>' +
  'body{margin:0;min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;' +
  'gap:16px;padding:28px;text-align:center;font-family:system-ui,-apple-system,sans-serif;background:#fff8fc;color:#2a2230}' +
  'h2{font-family:Georgia,serif;font-weight:400;font-size:1.3rem;margin:0}p{font-size:.9rem;color:#6b6273;max-width:320px;line-height:1.5;margin:0}' +
  'a{background:#ae056c;color:#fff;text-decoration:none;border-radius:12px;padding:14px 26px;font-weight:700;display:inline-block}' +
  '</style></head><body><div style="font-size:2.4rem">&#128260;</div><h2>No pudimos cargar la tienda</h2>' +
  '<p>Revis&aacute; tu conexi&oacute;n a internet y volv&eacute; a intentar.</p>' +
  '<a href="./index.html?pwa=1">Recargar</a></body></html>';

function avisoHtml() {
  return new Response(AVISO, { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}

self.addEventListener('install', function (e) {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(SHELL.map(function (u) {
      return c.add(new Request(u, { cache: 'reload' })).catch(function () {});
    }));
  }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      // Solo borra los cachés de la TIENDA. Antes borraba también los de la app base
      // y la base borraba los de la tienda: se rompían entre ellas.
      return Promise.all(keys.filter(function (k) {
        return k.indexOf(PREFIJO) === 0 && k !== CACHE;
      }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== location.origin) return;

  var esNavegacion = (req.mode === 'navigate');
  var esImagen = (req.destination === 'image');

  e.respondWith(
    fetch(req).then(function (res) {
      // Las fotos NO se guardan: son 415 y el caché crecía sin límite hasta romper el teléfono.
      if (res && res.ok && !esImagen && /\.(html|json|js|css)$/.test(url.pathname)) {
        var copia = res.clone();
        caches.open(CACHE).then(function (c) {
          c.put(req, copia).catch(function () {});
        }).catch(function () {});
      }
      return res;
    }).catch(function () {
      return caches.match(req, { ignoreSearch: true }).then(function (hit) {
        if (hit) return hit;
        if (esNavegacion) {
          // El start_url lleva ?pwa=1 y el caché guarda ./index.html: por eso no lo encontraba.
          return caches.match('./index.html', { ignoreSearch: true }).then(function (shell) {
            return shell || avisoHtml();
          });
        }
        if (esImagen) return Response.error();
        return Response.error();
      });
    })
  );
});
