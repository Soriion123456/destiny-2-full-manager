/* Service worker de l'appli installable. Il ne garde AUCUNE page ni donnée du site, de Bungie ou du serveur de connexion :
   seulement l'écran « hors ligne ». Il redemande aussi chaque page à GitHub, sans attendre les 10 minutes de cache.
   Doit rester à la racine du site. Si appli/hors-ligne.html change, augmenter le numéro de CACHE. */
const CACHE = 'd2fm-hors-ligne-1', PAGE = 'appli/hors-ligne.html';
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.add(new Request(PAGE, {cache: 'reload'})))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k.startsWith('d2fm-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request; if (r.mode !== 'navigate' || r.method !== 'GET') return; // tout le reste passe comme sans service worker
  const u = new URL(r.url); if (u.searchParams.has('code') || u.searchParams.has('error')) return; // retour de connexion Bungie : ne pas y toucher
  e.respondWith(fetch(r, {cache: 'no-cache'}).catch(async () => (await caches.match(PAGE)) || Response.error()));
});
