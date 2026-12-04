// Service worker — makes the app work without internet.
//
// Strategy: network first, cache fallback. Online you always get the latest version;
// offline the last cached copy is served. Bump CACHE when the file list changes.

const CACHE = 'hawkeri-khata-v13';

const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/app.css',
  './js/app.js',
  './js/calc.js',
  './js/db.js',
  './js/demo.js',
  './js/html.js',
  './js/i18n.js',
  './js/icons.js',
  './js/lock.js',
  './js/prefs.js',
  './js/pwa.js',
  './js/router.js',
  './js/sync.js',
  './js/ui.js',
  './js/views/common.js',
  './js/views/forms.js',
  './js/views/hawkers.js',
  './js/views/home.js',
  './js/views/issue.js',
  './js/views/receipt.js',
  './js/views/reports.js',
  './js/views/settings.js',
  './js/views/settle.js',
  './js/views/stock.js',
  './fonts/hind-siliguri-bengali-400-normal.woff2',
  './fonts/hind-siliguri-bengali-500-normal.woff2',
  './fonts/hind-siliguri-bengali-600-normal.woff2',
  './fonts/hind-siliguri-bengali-700-normal.woff2',
  './fonts/hind-siliguri-latin-400-normal.woff2',
  './fonts/hind-siliguri-latin-500-normal.woff2',
  './fonts/hind-siliguri-latin-600-normal.woff2',
  './fonts/hind-siliguri-latin-700-normal.woff2',
  './icons/favicon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await fetch(req);
      if (res.ok) cache.put(req, res.clone());
      return res;
    } catch (err) {
      const hit = (await cache.match(req, { ignoreSearch: true }))
        || (req.mode === 'navigate' ? await cache.match('./index.html') : null);
      if (hit) return hit;
      throw err;
    }
  })());
});
