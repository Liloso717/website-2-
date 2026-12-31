const SHELL_CACHE = 'wclubbiggs-shell-v10';
const ASSET_CACHE = 'wclubbiggs-assets-v10';
// Keep the phone's storage small: at most this many cached files, newest kept,
// and nothing bigger than MAX_CACHED_BYTES. Bumping the version above also
// deletes the old, unlimited caches on the next visit.
const MAX_CACHED_FILES = 110;
const MAX_CACHED_BYTES = 900 * 1024;

async function trimCache(cache) {
  const keys = await cache.keys();
  const extra = keys.length - MAX_CACHED_FILES;
  for (let i = 0; i < extra; i += 1) {
    await cache.delete(keys[i]);
  }
}
const SHELL_URLS = ['/manifest.webmanifest', '/favicon.ico', '/apple-touch-icon.png'];
const IMMUTABLE_BUNDLE_RE = /^\/assets\/.+-[A-Za-z0-9_-]{6,}\.(?:js|css)$/i;
const STATIC_MEDIA_RE = /\.(?:webp|png|jpe?g|svg|ico|woff2?|glb)$/i;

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
    // Network-first so a fresh publish wins, but cache the shell and fall
    // back to it instead of a browser error page when the network hiccups.
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            event.waitUntil(caches.open(SHELL_CACHE).then((cache) => cache.put('/', copy)).catch(() => {}));
          }
          return response;
        })
        .catch(async () => {
          const cache = await caches.open(SHELL_CACHE);
          return (await cache.match('/')) || Response.error();
        })
    );
    return;
  }

  // Cache static media/fonts and immutable content-hashed Vite JS/CSS bundles
  if (STATIC_MEDIA_RE.test(url.pathname) || IMMUTABLE_BUNDLE_RE.test(url.pathname)) {
    event.respondWith(
      caches.open(ASSET_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        let response;
        try { response = await fetch(request); } catch { return Response.error(); }
        const ct = (response.headers.get('content-type') || '').toLowerCase();
        const size = Number(response.headers.get('content-length') || 0);
        const cap = url.pathname.endsWith('.glb') ? 2 * 1024 * 1024 : MAX_CACHED_BYTES;
        if (response && response.ok && !ct.includes('text/html') && size <= cap) {
          cache
            .put(request, response.clone())
            .then(() => trimCache(cache))
            .catch(() => {});
        }
        return response;
      })
    );
  }
});
