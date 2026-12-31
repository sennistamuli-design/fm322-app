// Service worker minimo: guarda solo la "carcasa" de la app (sin datos).
const CACHE = 'fm322-dashboard-control-v1';
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' }))))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', e => {
  if (new URL(e.request.url).origin !== location.origin) return;
  if (e.request.method !== 'GET') return;
  // Sempre la versione più recente dal server (niente cache HTTP vecchia); la cache serve solo offline.
  e.respondWith(fetch(e.request.url, { cache: 'no-cache' }).catch(() => caches.match(e.request).then(r => r || caches.match('./'))));
});
