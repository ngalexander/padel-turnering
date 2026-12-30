// Gjør at siden åpner uten nett. Data fra Supabase går alltid rett til nettet.
const LAGER = 'padel-__VERSJON__';
const FILER = __FILER__;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(LAGER).then((c) => c.addAll(FILER)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((n) => Promise.all(n.filter((x) => x.startsWith('padel-') && x !== LAGER).map((x) => caches.delete(x))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (e.request.mode === 'navigate') {
    // Nyeste versjon når nettet svarer raskt, ellers den lagrede.
    const lagret = () => caches.match('./', { cacheName: LAGER });
    const nett = fetch(e.request);
    const tidsfrist = new Promise((ok) => setTimeout(ok, 3000)).then(lagret).then((r) => r ?? nett);
    e.respondWith(Promise.race([nett, tidsfrist]).catch(lagret).then((r) => r ?? Response.error()));
    return;
  }
  e.respondWith(caches.match(e.request, { cacheName: LAGER }).then((r) => r ?? fetch(e.request)));
});
