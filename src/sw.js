// The phone app's service worker. vite.config.js fills in the two values below
// and writes it to dist/sw.js.
// Pages: always the live site first (asking past the browser's own saved copy,
// which can be 10 minutes old), the copy saved here only when offline.
// Built files (their names change with their contents): saved copy first.
// Everything else, version.json and the database included, is left alone.
const CACHE = `boardroom-${'__BUILD__'}`;
const FILES = ['__FILES__'];
const PAGES = ['./', './cozy/'];
const at = (p) => new URL(p, self.registration.scope).href;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll([...PAGES, ...FILES].map((p) => new Request(at(p), PAGES.includes(p) ? { cache: 'reload' } : {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('boardroom-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  if (request.mode === 'navigate') {
    const page = request.url.startsWith(at('./cozy/')) ? './cozy/' : './';
    e.respondWith(fetch(request.url, { cache: 'no-cache' }).then((r) => (r.redirected ? Response.redirect(r.url) : r)).catch(async () => (await caches.match(at(page))) || Response.error()));
  } else if (request.url.startsWith(at('./assets/'))) {
    e.respondWith(caches.match(request).then((hit) => hit || fetch(request)));
  }
});
