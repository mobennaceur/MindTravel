/* Le démarrage. La puce graphique redémarre parfois sous le jeu, même pendant qu'il s'ouvre : la 3D se perd, et la page se relance seule. Ce fichier compte ces pertes. */

const OUBLI = 180000;
/** Un compte qui survit au rechargement et s'oublie en trois minutes. */
const compte = (cle: string) => ({
  get n() {
    try {
      const s = JSON.parse(sessionStorage.getItem(cle) ?? 'null') as { n: number; t: number } | null;
      return s && Date.now() - s.t < OUBLI ? s.n : 0;
    } catch {
      return 0;
    }
  },
  set n(n: number) {
    try {
      sessionStorage.setItem(cle, JSON.stringify({ n, t: Date.now() }));
    } catch {
      /* navigation privée : on repart sans savoir */
    }
  },
});
/** La 3D perdue après avoir marché : on redémarre plus léger. */
export const pertes = compte('mindtravel.depart');
/** La 3D absente dès l'ouverture : la puce n'est pas prête, on réessaie sans rien changer. */
export const absences = compte('mindtravel.ouverture');
/** Recharge la page dès qu'on la voit : cachée, elle n'a pas la puce graphique. */
export const recharge = () => {
  if (!document.hidden) location.reload();
  else document.addEventListener('visibilitychange', () => location.reload(), { once: true });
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
