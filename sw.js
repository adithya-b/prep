/* ===== SERVICE WORKER — Robust Offline-First for iOS PWA ===== */

const CACHE_VERSION = 'prep-v3';
const DATA_CACHE = 'prep-data-v3';

// All assets that make up the app shell
const APP_SHELL = [
  './',
  './index.html',
  './manifest.json',
  './css/style.css',
  './js/logger.js',
  './js/modes.js',
  './js/author.js',
  './js/app.js',
  './content/topics.json',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

// ===== INSTALL: Pre-cache the entire app shell =====
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_VERSION)
      .then(cache => {
        console.log('[SW] Caching app shell');
        return cache.addAll(APP_SHELL);
      })
      .then(() => self.skipWaiting())
  );
});

// ===== ACTIVATE: Clean old caches, take control immediately =====
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys
          .filter(key => key !== CACHE_VERSION && key !== DATA_CACHE)
          .map(key => {
            console.log('[SW] Removing old cache:', key);
            return caches.delete(key);
          })
      ))
      .then(() => self.clients.claim())
  );
});

// ===== FETCH: Cache-first for app shell, stale-while-revalidate for data =====
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);

  // Skip non-GET requests and cross-origin API calls
  if (event.request.method !== 'GET') return;
  if (url.hostname === 'api.anthropic.com') return;

  // For navigation requests (HTML pages), always serve index.html from cache
  if (event.request.mode === 'navigate') {
    event.respondWith(
      caches.match('./index.html')
        .then(cached => {
          if (cached) return cached;
          return fetch(event.request)
            .then(response => {
              if (response.ok) {
                const clone = response.clone();
                caches.open(CACHE_VERSION).then(c => c.put('./index.html', clone));
              }
              return response;
            });
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  // For topics.json — stale-while-revalidate (serve cached, update in background)
  if (url.pathname.endsWith('topics.json')) {
    event.respondWith(
      caches.open(DATA_CACHE).then(cache =>
        cache.match(event.request).then(cached => {
          const fetchPromise = fetch(event.request)
            .then(networkResponse => {
              if (networkResponse.ok) {
                cache.put(event.request, networkResponse.clone());
              }
              return networkResponse;
            })
            .catch(() => cached);

          return cached || fetchPromise;
        })
      )
    );
    return;
  }

  // For everything else (CSS, JS, icons) — cache-first
  event.respondWith(
    caches.match(event.request)
      .then(cached => {
        if (cached) {
          // Update cache in background for next time
          fetch(event.request)
            .then(response => {
              if (response.ok) {
                caches.open(CACHE_VERSION).then(c => c.put(event.request, response));
              }
            })
            .catch(() => {});
          return cached;
        }

        // Not cached yet — fetch and cache
        return fetch(event.request)
          .then(response => {
            if (response.ok) {
              const clone = response.clone();
              caches.open(CACHE_VERSION).then(c => c.put(event.request, clone));
            }
            return response;
          })
          .catch(() => {
            // Offline and not cached — return a basic offline response
            return new Response('Offline', { status: 503, statusText: 'Offline' });
          });
      })
  );
});

// ===== MESSAGE: Handle cache refresh requests from the app =====
self.addEventListener('message', event => {
  if (event.data && event.data.action === 'skipWaiting') {
    self.skipWaiting();
  }
  if (event.data && event.data.action === 'clearCache') {
    caches.keys().then(keys =>
      Promise.all(keys.map(key => caches.delete(key)))
    ).then(() => {
      // Re-cache app shell
      caches.open(CACHE_VERSION).then(cache => cache.addAll(APP_SHELL));
    });
  }
});
