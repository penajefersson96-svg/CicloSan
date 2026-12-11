const CACHE = 'ciclosan-v0.3.10';
const ASSETS = [
  '/',
  '/index.html',
  '/app.html',
  '/pagos.html',
  '/perfil.html',
  '/terminos.html',
  '/reset.html',
  '/privacidad.html',
  '/css/styles.css',
  '/css/legal.css',
  '/js/main.js',
  '/js/auth.js',
  '/js/util.js',
  '/js/app.js',
  '/js/pagos.js',
  '/js/perfil.js',
  '/js/pwa.js',
  '/js/loader.js',
  '/js/reset.js',
  '/js/navigation.js',
  '/js/config.js',
  '/js/supabase-client.js',
  '/manifest.json',
  '/icons/icon-192.png',
  '/icons/icon-512.png'
];

// La versión nueva espera hasta que el usuario toque "Actualizar" (ver js/pwa.js).
// Los archivos se piden primero a la red, así siempre ves lo último cuando hay internet.
self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(ASSETS))
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  
  const url = new URL(req.url);
  // NUNCA cachear otros orígenes (Supabase API/Auth, CDN): contienen sesiones y datos privados.
  if (url.origin !== self.location.origin) return;
  // Paneles admin/promotor: sin caché offline.
  if (url.pathname.startsWith('/admin/') || url.pathname.startsWith('/promotor/')) return;
  
  e.respondWith(
    fetch(req)
    .then((res) => {
      if (res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
      }
      return res;
    })
    .catch(() => caches.match(req).then((r) => r || caches.match('/index.html')))
  );
});

self.addEventListener('message', (e) => {
  if (e.data === 'SKIP_WAITING') self.skipWaiting();
});