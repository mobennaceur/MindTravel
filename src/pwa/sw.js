/* Garde tout le jeu sur l'appareil : il s'ouvre et se joue sans connexion. La progression n'est pas ici, elle est dans le stockage du navigateur. */
const KEY = '__KEY__',
  FILES = __FILES__,
  // les versions 1 à 3 étaient d'autres jeux : la leur s'efface sans rien demander
  ANCIEN = /^mind-travel-[123]\./;
const attend = (ms) => new Promise((r) => setTimeout(r, ms)),
  anciens = () => caches.keys().then((k) => k.some((x) => ANCIEN.test(x))),
  pages = (includeUncontrolled) => self.clients.matchAll({ type: 'window', includeUncontrolled });
/** Vrai quand cette version a pris la place d'elle-même : la page à l'écran n'en sait rien, il faut la recharger. */
let seule = false;
/* Une nouvelle version attend que le joueur la demande : elle ne coupe jamais une partie en cours. S'il quitte le jeu sans l'avoir
   demandée, elle prend la place à ce moment-là : fermer l'application pendant qu'elle attend la ferait oublier par l'iPhone. */
const guette = async () => {
  do await attend(1000);
  while ((await pages(true)).some((c) => c.visibilityState === 'visible'));
  await self.skipWaiting();
};
self.addEventListener('install', (e) =>
  e.waitUntil(
    caches
      .open(KEY)
      .then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))
      .then(async () => {
        // plusieurs onglets : Safari endort celui qui héberge ce programme quand on les recharge ensemble, et l'écran reste figé.
        // L'ancien jeu garde alors la main, avec son bouton « Mettre à jour ».
        seule = (await anciens()) && (await pages(true)).length === 1;
        if (seule) await self.skipWaiting();
        else void guette();
      }),
  ),
);
/* La page rechargée a besoin que ce programme soit en place : on demande une première fois tout de suite, puis on insiste. */
const recharge = async () => {
  const vieilles = (await pages()).map((c) => c.id);
  for (const ms of [0, 1500, 3500, 7000]) {
    await attend(ms);
    for (const c of await pages()) if (vieilles.includes(c.id)) c.navigate(c.url).catch(() => {});
  }
};
self.addEventListener('activate', (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((k) => Promise.all(k.filter((x) => x.startsWith('mind-travel-') && x !== KEY).map((x) => caches.delete(x))))
      .then(() => self.clients.claim())
      .then(() => {
        if (seule) void recharge();
      }),
  ),
);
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
