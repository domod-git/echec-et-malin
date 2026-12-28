/* Échec et Malin © 2026 Dominique Berthold (dom.berthold@gmail.com). Licence Creative Commons BY-NC-ND 4.0 : https://creativecommons.org/licenses/by-nc-nd/4.0/ . Réalisée avec l'aide de Claude (Anthropic). */
// Fonctionnement hors ligne : la page vient du réseau quand il est là (mises à jour immédiates), sinon de la copie gardée.
const CACHE = 'echec-et-malin-202612280042';
const CORE = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/maskable-512.png', './icons/apple-touch-icon.png'].concat(["./fonts/fredoka-latin-500-normal.woff2","./fonts/fredoka-latin-600-normal.woff2","./fonts/fredoka-latin-700-normal.woff2","./fonts/atkinson-hyperlegible-latin-400-normal.woff2","./fonts/atkinson-hyperlegible-latin-700-normal.woff2"]);
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('echec-et-malin-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(res => { const copy = res.clone(); caches.open(CACHE).then(c => c.put('./index.html', copy)); return res; })
      .catch(() => caches.match('./index.html')));
    return;
  }
  if (url.origin === location.origin) {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
      if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    })));
  }
});
