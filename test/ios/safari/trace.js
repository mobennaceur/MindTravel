/* Ajouté devant sw.js dans un essai seulement : raconte au serveur ce que fait la nouvelle version. */
{
  const dit = (m) => fetch('/trace?' + encodeURIComponent(m)).catch(() => {}),
    court = (r) =>
      Array.isArray(r)
        ? r
            .map((c) => (c.id ? `${c.id.slice(0, 8)} ${c.url} ${c.visibilityState} ${c.focused}` : String(c)))
            .join(' ; ')
        : r && r.url
          ? 'client ' + r.url
          : String(r),
    suis = (o, n) => {
      const a = o?.[n];
      if (!a) return dit(n + ' : absent');
      o[n] = function (...x) {
        let p;
        try {
          p = a.apply(this, x);
        } catch (e) {
          dit(`${n} lève ${e}`);
          throw e;
        }
        dit(n + ' demandé ' + (this?.id ? this.id.slice(0, 8) : ''));
        Promise.resolve(p).then(
          (r) => dit(`${n} répond ${court(r)}`),
          (e) => dit(`${n} refuse ${e}`),
        );
        return p;
      };
    };
  dit('script lu');
  suis(Cache.prototype, 'addAll');
  suis(self, 'skipWaiting');
  suis(Clients.prototype, 'claim');
  suis(Clients.prototype, 'matchAll');
  suis(WindowClient.prototype, 'navigate');
  for (const n of ['install', 'activate']) addEventListener(n, () => dit('évènement ' + n));
}
