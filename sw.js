// Service worker: guarda la app en el celular para que funcione sin internet.
// La versión va aquí también: el celular solo detecta cambios en este archivo.
// No la cambies a mano: usa  node tools/bump.js <versión>
const SW_BUILD = '1.1.2';
importScripts('js/config.js');

const PREFIX = 'asistencia-qr-';
const CACHE = PREFIX + self.APP_VERSION;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(self.APP_ASSETS.map((u) => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.open(CACHE).then((cache) =>
      cache.match(req, { ignoreSearch: true }).then((hit) => {
        if (hit) return hit;
        return fetch(req).catch(() => {
          if (req.mode === 'navigate') return cache.match('./');
          return Response.error();
        });
      })
    )
  );
});
