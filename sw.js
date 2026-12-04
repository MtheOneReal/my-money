// Service worker: lets the app open offline and be installed.
// Network first (so updates show right away), cached copy when offline.
const CACHE = 'expenses-v44';
const CORE = ['./', 'index.html', 'css/app.css', 'js/app.js', 'js/cats.js', 'js/io.js', 'js/i18n.js', 'js/logo.js', 'js/config.js',
  'vendor/firebase-13.4.0.js', 'fonts/kantumruy-pro-khmer-400-normal.woff2', 'fonts/kantumruy-pro-khmer-600-normal.woff2', 'manifest.webmanifest', 'icons/icon-192.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // Firebase etc. go straight to the network
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' }).then((res) => { // always ask the server for the newest version (Safari keeps old copies otherwise)
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
      return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match('index.html')))
  );
});
