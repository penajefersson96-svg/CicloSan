// ========================================
// CicloSan - Service Worker
// ========================================

const CACHE_NAME = 'ciclosan-v1';
const ASSETS_TO_CACHE = [
  '/',
  '/index.html',
  '/css/styles.css',
  '/js/config.js',
  '/js/supabase-client.js',
  '/js/auth.js',
  '/js/main.js',
  '/manifest.json'
];

// Instalación
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
    .then((cache) => {
      console.log('[SW] Cacheando archivos esenciales');
      return cache.addAll(ASSETS_TO_CACHE);
    })
    .then(() => self.skipWaiting())
  );
});

// Activación
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cache) => {
          if (cache !== CACHE_NAME) {
            console.log('[SW] Eliminando cache antigua:', cache);
            return caches.delete(cache);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// Estrategia: Network First, fallback a Cache
self.addEventListener('fetch', (event) => {
  // Solo cacheamos peticiones GET
  if (event.request.method !== 'GET') return;
  
  event.respondWith(
    fetch(event.request)
    .then((networkResponse) => {
      // Si la respuesta es válida, la guardamos en cache
      if (networkResponse && networkResponse.status === 200) {
        const responseClone = networkResponse.clone();
        caches.open(CACHE_NAME).then((cache) => {
          cache.put(event.request, responseClone);
        });
      }
      return networkResponse;
    })
    .catch(() => {
      // Si falla la red, intentamos servir desde cache
      return caches.match(event.request)
        .then((cachedResponse) => {
          if (cachedResponse) {
            return cachedResponse;
          }
          // Fallback básico
          if (event.request.destination === 'document') {
            return caches.match('/index.html');
          }
        });
    })
  );
});