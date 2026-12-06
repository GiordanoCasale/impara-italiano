// Service worker: fa funzionare l'app anche senza internet.
// Strategia:
//  - la pagina (index.html) viene presa da internet se c'è, altrimenti dalla copia salvata;
//  - gli altri file (css, js, icone, font) vengono mostrati subito dalla copia salvata
//    e aggiornati in sottofondo.
// Quando pubblichi una nuova versione basta cambiare ?v= in index.html (come già fai):
// i file nuovi hanno un indirizzo diverso e vengono scaricati da soli.
// Cambia CACHE solo se vuoi buttare via tutte le copie salvate.
const CACHE = 'impara-italiano-v1';

const CORE = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/style.css?v=4',
  'js/config.js?v=4',
  'js/data.js?v=4',
  'js/i18n.js?v=4',
  'js/app.js?v=4',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/apple-touch-icon.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(CORE))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;
  const isFont = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (!sameOrigin && !isFont) return;

  // Pagina: prima internet (così vedi sempre l'ultima versione), poi la copia salvata.
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then(res => {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put('index.html', copy));
          return res;
        })
        .catch(() => caches.match('index.html').then(r => r || caches.match('./')))
    );
    return;
  }

  // Tutto il resto: subito dalla copia salvata, e intanto si aggiorna da internet.
  event.respondWith(
    caches.open(CACHE).then(cache =>
      cache.match(req).then(cached => {
        const fresh = fetch(req)
          .then(res => {
            if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone());
            return res;
          })
          .catch(() => cached);
        if (cached) {
          event.waitUntil(fresh);
          return cached;
        }
        return fresh;
      })
    )
  );
});
