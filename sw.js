// Stack Four Offline-Capable Service Worker
const CACHE_NAME = 'stackfour-pwa-v14';
const FONT_CACHE_NAME = 'stackfour-fonts-v1';

const PRECACHE_ASSETS = [
  './',
  './index.html',
  './style.css',
  './platform.js',
  './game.js',
  './manifest.json',
  './how-to-play.html',
  './about.html',
  './privacy.html',
  './offline.html',
  './404.html',
  './icon-192.png?v=2',
  './icon-512.png?v=2',
  './maskable-512.png?v=2',
  './apple-touch-icon.png?v=2',
  './favicon.png?v=2',
  './logo.png',
  './og-image.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then(async (cache) => {
        await Promise.all(
          PRECACHE_ASSETS.map(async (assetUrl) => {
            try {
              const req = new Request(assetUrl, { cache: 'reload' });
              const res = await fetch(req);
              if (res && res.ok) {
                await cache.put(assetUrl, res);
              }
            } catch {
              // Skip individual optional asset failures during dev
            }
          })
        );
      })
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter(
              (key) =>
                key.startsWith('stackfour-pwa-') &&
                key !== CACHE_NAME
            )
            .map((oldKey) => caches.delete(oldKey))
        )
      )
      .then(() => self.clients.claim())
  );
});

function isGoogleFontAsset(url) {
  return (
    url.protocol === 'https:' &&
    (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com')
  );
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  // Cache Google Fonts stylesheets & font files for crisp offline typography
  if (isGoogleFontAsset(url)) {
    event.respondWith(
      caches.open(FONT_CACHE_NAME).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        try {
          const response = await fetch(request);
          if (response && (response.ok || response.type === 'opaque')) {
            cache.put(request, response.clone());
          }
          return response;
        } catch {
          return cached || Response.error();
        }
      })
    );
    return;
  }

  // Only intercept same-origin requests (leave PeerJS/external traffic untouched)
  if (url.origin !== self.location.origin) return;

  // HTML navigations: Network-first, fall back to cached page (so local games work offline)
  // or offline.html if an uncached navigation fails while offline.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok && response.type === 'basic') {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(async () => {
          const exactCached = await caches.match(request, { ignoreSearch: true });
          if (exactCached) return exactCached;
          const path = url.pathname;
          if (path === '/' || path.endsWith('/') || path.endsWith('/index.html')) {
            const appShell = (await caches.match('./index.html')) || (await caches.match('./'));
            if (appShell) return appShell;
          }
          const offlinePage = await caches.match('./offline.html');
          return (
            offlinePage ||
            new Response('You are offline. Local games still work once cached.', {
              status: 503,
              headers: { 'Content-Type': 'text/plain; charset=utf-8' }
            })
          );
        })
    );
    return;
  }

  // Same-origin static assets: Cache-first + background network refresh
  event.respondWith(
    caches.match(request).then((cached) => {
      const networkFetch = fetch(request)
        .then((response) => {
          if (response && response.ok && response.type === 'basic') {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached);

      return cached || networkFetch;
    })
  );
});
