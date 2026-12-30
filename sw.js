// GAGGLE offline cache — build ui31-20261231
// Bump BUILD every publish so old caches are dropped on activate.
// index.html: network-first (never stuck on old version; cache only as offline fallback)
// hashed assets/catalogs/images/PDFs: cache-first + runtime fill (visited content works offline)
const BUILD = 'ui31-20261231';
const CACHE = 'gaggle-' + BUILD;

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await fetch('index.html', { cache: 'no-store' });
      const html = await res.clone().text();
      await cache.put('index.html', res);
      const urls = new Set();
      for (const m of html.matchAll(/(?:src|href)="(assets\/[^"]+|manifest\.webmanifest)"/g)) urls.add(m[1]);
      await Promise.all([...urls].map(async (u) => {
        try { const r = await fetch(u); if (r.ok) await cache.put(u, r); } catch (_) {}
      }));
    } catch (_) {}
    self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith('gaggle-') && k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const isIndex = req.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('/index.html');
  if (url.searchParams.has('__v')) { e.respondWith(fetch(req.url, { cache: 'no-store' })); return; }
  if (isIndex) {
    e.respondWith((async () => {
      try {
        const fresh = await fetch(req.url, { cache: 'no-store' });
        const cache = await caches.open(CACHE);
        cache.put('index.html', fresh.clone());
        return fresh;
      } catch (_) {
        const cache = await caches.open(CACHE);
        return (await cache.match('index.html')) || Response.error();
      }
    })());
    return;
  }
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(req, { ignoreSearch: false });
    if (hit) return hit;
    const res = await fetch(req);
    if (res && (res.ok || res.type === 'opaque')) {
      try { await cache.put(req, res.clone()); } catch (_) {}
    }
    return res;
  })());
});
