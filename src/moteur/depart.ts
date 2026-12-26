/* Le démarrage. Si la puce graphique perd la 3D, la page se relance seule, plus légère. Ce fichier compte les pertes. */

const CLE = 'mindtravel.depart',
  OUBLI = 180000;
/** Pertes de la 3D dans les trois dernières minutes. */
export const pertes = {
  get n() {
    try {
      const s = JSON.parse(sessionStorage.getItem(CLE) ?? 'null') as { n: number; t: number } | null;
      return s && Date.now() - s.t < OUBLI ? s.n : 0;
    } catch {
      return 0;
    }
  },
  set n(n: number) {
    try {
      sessionStorage.setItem(CLE, JSON.stringify({ n, t: Date.now() }));
    } catch {
      /* navigation privée : on repart sans savoir */
    }
  },
};
/** Rend la main au navigateur jusqu'à l'image suivante, ou un peu plus si la page est cachée. */
export const souffle = () =>
  new Promise<void>((r) => {
    const k = setTimeout(r, 200);
    requestAnimationFrame(() => {
      clearTimeout(k);
      r();
    });
  });
