// Bellfog : garde une copie du jeu pour qu'il s'installe et redémarre même avec un réseau faible
const CACHE = 'bellfog-1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url); if (q.method !== 'GET' || q.headers.has('range') || !(u.origin === location.origin || /cdn\.jsdelivr\.net$|fonts\.(googleapis|gstatic)\.com$/.test(u.hostname))) return;
  e.respondWith((async () => { const cle = q.mode === 'navigate' ? './' : q, c = await caches.open(CACHE); try { const r = await fetch(q); if (r.ok) c.put(cle, r.clone()).catch(() => {}); return r; } catch (x) { const r = await c.match(cle); if (r) return r; throw x; } })());
});
