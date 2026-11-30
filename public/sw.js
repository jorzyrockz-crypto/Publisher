// v4: asset URLs became relative (./brand/…, ./home/…) so the app works from a project sub-path on GitHub
// Pages. The name changes so every existing client drops its v3 cache — including the v3 copies of
// index.html, which pointed at absolute paths that 404 on Pages
// and would otherwise stay pinned by stale-while-revalidate.
const CACHE_NAME = 'studiopress-pwa-v4';
const APP_SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './brand/studiopress-icon-192.png',
  './brand/studiopress-icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  // Only handle same-origin requests; never cache live /api/* endpoints
  if (url.origin !== self.location.origin) return;
  if (url.pathname.includes('/api/')) return;

  // Navigation requests: network-first with offline index.html fallback
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          return res;
        })
        .catch(() => caches.match('./index.html') || caches.match('./'))
    );
    return;
  }

  // Code, never stale. A stale-while-revalidate hashed chunk is fine; a stale index.html is not, because it
  // names the chunks of a build that may no longer be deployed. That is how a fixed asset bug can survive a
  // deploy: the old document keeps asking for the old file names.
  if (request.mode !== 'navigate' && /\.(html|js|css|json|webmanifest)$|\/sw\.js$/.test(url.pathname)) {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res && res.status === 200 && res.type === 'basic') {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return res;
        })
        .catch(() => caches.match(request))
    );
    return;
  }

  // Static assets: stale-while-revalidate for instant offline-ready loads
  event.respondWith(
    caches.match(request).then((cached) => {
      const networkFetch = fetch(request)
        .then((res) => {
          if (res && res.status === 200 && res.type === 'basic') {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return res;
        })
        .catch(() => cached);
      return cached || networkFetch;
    })
  );
});
