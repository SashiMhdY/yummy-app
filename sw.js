// Service worker : l'app s'ouvre tout de suite et reste utilisable sans réseau (au magasin, par exemple).
// Stratégie « cache d'abord » : les fichiers de la version installée sont servis depuis le cache, sans
// attendre le réseau, même quand il est lent. Une nouvelle version arrive par la mise à jour de ce fichier :
// le navigateur le revérifie à chaque ouverture, installe la nouvelle liste de fichiers, puis l'app
// affiche « Nouvelle version disponible ».
// Les appels à l'API GitHub ne passent pas par ce cache.

// À changer à chaque nouvelle version de l'app (même numéro que VERSION dans js/views/reglages.js) :
// sans ce changement, les téléphones garderaient l'ancienne version. Les tests le vérifient (npm test).
const CACHE = 'yummy-app-1.10.0';
const FICHIERS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/app.css',
  './js/app.js',
  './js/store.js',
  './js/github.js',
  './js/ui.js',
  './js/util.js',
  './js/md.js',
  './js/nutrition.js',
  './js/photos.js',
  './js/vendor/htm-preact.js',
  './js/views/semaine.js',
  './js/views/courses.js',
  './js/views/recettes.js',
  './js/views/edition.js',
  './js/views/reglages.js',
  './js/views/profils.js',
  './data/aliments.json',
  './fonts/fraunces-latin-400-normal.woff2',
  './fonts/fraunces-latin-500-normal.woff2',
  './fonts/fraunces-latin-600-normal.woff2',
  './fonts/sofia-sans-latin-400-normal.woff2',
  './fonts/sofia-sans-latin-600-normal.woff2',
  './fonts/sofia-sans-latin-700-normal.woff2',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './icons/favicon.svg',
  './icons/favicon-32.png',
  './favicon.ico',
];

self.addEventListener('install', (e) => {
  // cache: 'reload' : ignore le cache du navigateur pour partir des fichiers tout juste publiés
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FICHIERS.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  // retire les anciennes versions de l'app, mais pas le cache des photos (yummy-photos-…)
  e.waitUntil(
    caches
      .keys()
      .then((cles) => Promise.all(cles.filter((k) => k.startsWith('yummy-app-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  e.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const c = await cache.match(e.request, { ignoreSearch: true });
      if (c) return c;
      // fichier hors de la liste (data/nutriments.json, par exemple) : lu sur le réseau puis gardé
      try {
        const r = await fetch(e.request);
        if (r.ok) cache.put(e.request, r.clone());
        return r;
      } catch {
        return new Response('Hors ligne', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
      }
    })(),
  );
});
