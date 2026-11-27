const CACHE = 'resize-v4';
const ASSETS = ['./','./index.html','./app.js','./image-math.js','./zip.js','./i18n.js','./manifest.webmanifest','./icons/icon-192.png','./icons/icon-512.png','./icons/maskable-512.png','./icons/apple-touch-icon.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
// Najpierw cache (działanie offline), w tle odświeżenie z sieci. Zapisywane są tylko poprawne odpowiedzi z tej samej domeny.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith(caches.open(CACHE).then(async cache => {
    const hit = await cache.match(e.request, { ignoreSearch: true });
    const network = fetch(e.request).then(r => {
      if (r.ok && r.type === 'basic') cache.put(e.request, r.clone());
      return r;
    });
    if (hit) { e.waitUntil(network.catch(() => {})); return hit; }
    try { return await network; }
    catch { return (await cache.match('./index.html')) || Response.error(); }
  }));
});
