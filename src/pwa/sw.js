/* Garde tout le jeu sur l'appareil : il s'ouvre et se joue sans connexion. La progression n'est pas ici, elle est dans le stockage du navigateur. */
const KEY = '__KEY__',
  FILES = __FILES__,
  // les versions 1 à 3 étaient d'autres jeux, les 4.0 corrigent des pannes : on les remplace sans attendre
  ANCIEN = /^mind-travel-([123]|4\.0)\./;
const anciens = () => caches.keys().then((k) => k.some((x) => x !== KEY && ANCIEN.test(x)));
self.addEventListener('install', (e) =>
  e.waitUntil(
    caches
      .open(KEY)
      .then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))
      .then(anciens)
      .then((oui) => oui && self.skipWaiting()),
  ),
);
/* L'ancien jeu est encore à l'écran, et sa page ne sait rien du nouveau : on la recharge, en insistant.
   Un téléphone chargé laisse parfois la première demande sans suite. */
const remplace = async () => {
  const vieilles = (await self.clients.matchAll({ type: 'window' })).map((c) => c.id);
  for (const ms of [0, 1500, 3500, 7000]) {
    await new Promise((r) => setTimeout(r, ms));
    for (const c of await self.clients.matchAll({ type: 'window' }))
      if (vieilles.includes(c.id)) c.navigate(c.url).catch(() => {});
  }
};
self.addEventListener('activate', (e) =>
  e.waitUntil(
    anciens().then((oui) =>
      caches
        .keys()
        .then((k) =>
          Promise.all(k.filter((x) => x.startsWith('mind-travel-') && x !== KEY).map((x) => caches.delete(x))),
        )
        .then(() => self.clients.claim())
        .then(() => {
          // sans attendre : la page rechargée a besoin que cette étape soit finie pour recevoir ses fichiers
          if (oui) void remplace();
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
