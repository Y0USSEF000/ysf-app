// Network first, and always checked with the server, so updates show at once; the saved copy is used offline.
const CACHE = 'ysf-app-v33';
const FILES = ['./', 'agent.css', 'images.js', 'agent.js', 'hub.css', 'hub.js', 'home.css', 'home.js', 'spotify.css', 'spotify.js', 'fiverr.css', 'fiverr-data.js', 'fiverr.js', 'coach.css', 'coach.js', 'chess/set.js', 'opening.js', 'manifest.webmanifest', 'icons/yssf-180.png', 'icons/yssf-192.png',
  'fonts/plus-jakarta-sans-latin.woff2', 'fonts/reem-kufi-latin-500-normal.woff2', 'fonts/reem-kufi-latin-700-normal.woff2'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('ysf-app-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => {
    if (r.ok && !new URL(e.request.url).search) {   // never saves a link that carries a login code
      const copy = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copy))); }
    return r;
  }).catch(async () => (await caches.match(e.request, { ignoreSearch: true })) || Response.error()));
});
