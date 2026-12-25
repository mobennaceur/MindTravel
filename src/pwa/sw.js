/* Garde tout le jeu sur l'appareil : il s'ouvre et se joue sans connexion. La progression n'est pas ici, elle est dans le stockage du navigateur. */
const KEY = '__KEY__',
  FILES = __FILES__,
  // les versions 1 à 3 étaient d'autres jeux : la leur s'efface sans rien demander
  ANCIEN = /^mind-travel-[123]\./;
const attend = (ms) => new Promise((r) => setTimeout(r, ms)),
  anciens = () => caches.keys().then((k) => k.some((x) => ANCIEN.test(x))),
  // toutes les pages ouvertes à cette adresse, celles des autres jeux du site comprises
  pages = () => self.clients.matchAll({ type: 'window', includeUncontrolled: true }),
  vue = (c) => c.visibilityState === 'visible' && c.url.startsWith(self.registration.scope);
/** Comment cette version a pris la place : « seule », « quittée » ou « demandée ». La page qui la demande se recharge toute seule. */
let pris = '';
/* Une nouvelle version attend que le joueur la demande : elle ne coupe jamais une partie en cours. S'il quitte le jeu sans l'avoir
   demandée, elle prend la place à ce moment-là : fermer l'application pendant qu'elle attend la ferait oublier par l'iPhone. */
const guette = async () => {
  do {
    await attend(1000);
    if (pris) return;
  } while ((await pages()).some(vue));
  pris = 'quittée';
  await self.skipWaiting();
};
self.addEventListener('install', (e) =>
  e.waitUntil(
    caches
      .open(KEY)
      .then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))
      .then(async () => {
        // Plusieurs onglets : Safari relance la page demandée avec l'ancien programme, resté en mémoire (vu sur iOS 26.2).
        // L'ancien jeu garde alors la main, et son bouton « Mettre à jour » fait le travail.
        if ((await anciens()) && (await pages()).length === 1) {
          pris = 'seule';
          await self.skipWaiting();
        } else void guette();
      }),
  ),
);
/* La page à l'écran est d'une version d'avant et n'en sait rien : on la recharge, en insistant, car un téléphone chargé laisse
   parfois la première demande sans suite. Si le joueur est parti, on attend qu'il revienne. */
const recharge = async () => {
  const [vieille, autre] = await pages(),
    la = async () => (await pages()).find((c) => c.id === vieille.id);
  if (!vieille || autre) return;
  for (let c = await la(); c && !vue(c); c = await la()) await attend(500);
  for (const ms of [0, 1500, 3500, 7000]) {
    await attend(ms);
    (await la())?.navigate(vieille.url).catch(() => {});
  }
};
self.addEventListener('activate', (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((k) => Promise.all(k.filter((x) => x.startsWith('mind-travel-') && x !== KEY).map((x) => caches.delete(x))))
      .then(() => self.clients.claim())
      .then(() => {
        if (pris === 'seule' || pris === 'quittée') void recharge();
        pris ||= 'première';
      }),
  ),
);
self.addEventListener('message', (e) => {
  if (e.data !== 'go') return;
  pris = 'demandée';
  self.skipWaiting();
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
