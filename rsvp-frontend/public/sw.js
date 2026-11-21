/*
 * RSVP Event service worker.
 *
 * The app is an SPA, so its routes need an offline shell. Two rules keep that
 * safe:
 *  - API, Sanctum and media requests are never cached or intercepted. They keep
 *    the browser's normal cookie/CSRF behaviour and cannot leak one user's
 *    response into another session.
 *  - Navigations are network-first. An online visit always gets the current
 *    HTML, while a failed visit falls back to the last cached shell.
 *
 * Hashed Vite assets are cache-first because their filenames change on every
 * build. A new worker waits instead of taking over open tabs, so an organizer
 * never has chunks swapped underneath an unsaved design.
 */
const VERSION = 'v1';
// The build script replaces this with a hash of every hashed asset filename.
const CACHE = `rsvp-shell-${VERSION}-__BUILD_ID__`;

// Replaced at build time by scripts/pwa-precache.mjs.
const BUILD_ASSETS = [];

const CORE = [
  '/index.html',
  '/manifest.webmanifest',
  '/favicon.svg',
  '/favicon.ico',
  '/pwa-64x64.png',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/maskable-icon-512x512.png',
  '/apple-touch-icon-180x180.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      // CORE is the stable shell; BUILD_ASSETS is every hashed chunk, including
      // lazy routes, so a whole workflow keeps working after going offline.
      await cache.addAll([...CORE, ...BUILD_ASSETS]);
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith('rsvp-shell-') && key !== CACHE)
          .map((key) => caches.delete(key)),
      );

      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Auth, API and private media stay online-only.
  if (
    url.pathname === '/api' ||
    url.pathname.startsWith('/api/') ||
    url.pathname === '/sanctum' ||
    url.pathname.startsWith('/sanctum/') ||
    url.pathname.startsWith('/storage/') ||
    url.pathname.startsWith('/media/')
  ) {
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(networkFirstShell(request));
    return;
  }

  if (isStaticAsset(url.pathname, request.destination)) {
    event.respondWith(cacheFirst(request));
  }
});

/**
 * Network-first navigation with an offline app-shell fallback. The response is
 * cached as `/index.html` so every SPA route shares one shell.
 */
async function networkFirstShell(request) {
  try {
    const response = await fetch(request);
    const contentType = response.headers.get('content-type') || '';

    if (response.ok && contentType.includes('text/html')) {
      const cache = await caches.open(CACHE);
      await cache.put('/index.html', response.clone());
    }

    return response;
  } catch {
    const cached = await caches.match('/index.html');
    if (cached) return cached;

    return new Response('Offline. Reconnect to load RSVP Event.', {
      status: 503,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }
}

/** Immutable hashed build files, icons and the manifest. */
async function cacheFirst(request) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;

  const response = await fetch(request);
  if (response.ok) {
    try {
      await cache.put(request, response.clone());
    } catch {
      // A storage quota failure must never block the asset itself.
    }
  }

  return response;
}

function isStaticAsset(pathname, destination) {
  return (
    pathname.startsWith('/assets/') ||
    pathname === '/manifest.webmanifest' ||
    pathname === '/favicon.ico' ||
    pathname === '/favicon.svg' ||
    pathname.startsWith('/pwa-') ||
    pathname === '/apple-touch-icon-180x180.png' ||
    destination === 'script' ||
    destination === 'style' ||
    destination === 'font' ||
    destination === 'image'
  );
}
