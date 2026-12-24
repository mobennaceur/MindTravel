/* Garde tout le jeu sur l'appareil : il s'ouvre et se joue sans connexion. La progression n'est pas ici, elle est dans le stockage du navigateur. */
const KEY = '__KEY__',
  FILES = __FILES__,
  // les versions 1 à 3 étaient d'autres jeux, les premières de la 4 pouvaient refuser de s'ouvrir : on les remplace sans attendre
  ANCIEN = /^mind-travel-([123]\.|4\.0\.[0-4]-)/;
const anciens = () => caches.keys().then((k) => k.some((x) => ANCIEN.test(x)));
self.addEventListener('install', (e) =>
  e.waitUntil(
    caches
      .open(KEY)
      .then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))
      .then(anciens)
      .then((oui) => oui && self.skipWaiting()),
  ),
);
self.addEventListener('activate', (e) =>
  e.waitUntil(
    anciens().then((oui) =>
      caches
        .keys()
        .then((k) =>
          Promise.all(k.filter((x) => x.startsWith('mind-travel-') && x !== KEY).map((x) => caches.delete(x))),
        )
        .then(() => self.clients.claim())
        .then(() => (oui ? self.clients.matchAll({ type: 'window' }) : []))
        .then((l) => {
          // sans attendre : la page rechargée a besoin que cette étape soit finie pour recevoir ses fichiers
          for (const c of l) c.navigate(c.url).catch(() => {});
        }),
    ),
  ),
);
/* Une nouvelle version attend que le joueur la demande : elle ne coupe jamais une partie en cours. */
self.addEventListener('message', (e) => {
  if (e.data === 'go') self.skipWaiting();
});
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (e.request.mode === 'navigate') {
    e.respondWith(caches.match('./', { ignoreSearch: true }).then((h) => h || fetch(e.request)));
    return;
  }
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((h) => h || fetch(e.request)));
});
