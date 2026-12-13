const SHELL_CACHE = 'wclubbiggs-shell-v4';
const ASSET_CACHE = 'wclubbiggs-assets-v4';
const SHELL_URLS = ['/manifest.webmanifest', '/favicon.ico', '/apple-touch-icon.png'];
const IMMUTABLE_BUNDLE_RE = /^\/assets\/.+-[A-Za-z0-9_-]{6,}\.(?:js|css)$/i;
const STATIC_MEDIA_RE = /\.(?:webp|png|jpe?g|svg|ico|woff2?)$/i;

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) => cache.addAll(SHELL_URLS)).catch(() => {})
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k !== SHELL_CACHE && k !== ASSET_CACHE)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (
    url.origin !== self.location.origin ||
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/src/') ||
    url.pathname.startsWith('/node_modules/') ||
    url.pathname.startsWith('/@')
  ) {
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(fetch(request));
    return;
  }

  // Cache static media/fonts and immutable content-hashed Vite JS/CSS bundles
  if (STATIC_MEDIA_RE.test(url.pathname) || IMMUTABLE_BUNDLE_RE.test(url.pathname)) {
    event.respondWith(
      caches.open(ASSET_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        const response = await fetch(request);
        const ct = (response.headers.get('content-type') || '').toLowerCase();
        if (response && response.ok && !ct.includes('text/html')) {
          cache.put(request, response.clone()).catch(() => {});
        }
        return response;
      })
    );
  }
});
