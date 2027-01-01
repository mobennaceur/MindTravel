/* La copie gardée sur l'appareil, et le passage d'une version à la suivante. Une partie en cours n'est jamais coupée :
   la nouvelle version se met en place quand on est chez soi, ou dès qu'on quitte le jeu des yeux. L'iPhone oublie une version qui attend quand on ferme l'application. */
export function garde(libre: () => boolean) {
  const sw = navigator.serviceWorker;
  let recharge = false,
    suite: (() => void) | null = null;
  // une page cachée n'a plus la puce graphique : elle attend d'être revue pour se recharger
  const relance = () => {
    if (!document.hidden) location.reload();
    else document.addEventListener('visibilitychange', () => location.reload(), { once: true });
  };
  void sw
    .register('sw.js')
    .then((r) => {
      const guette = (w: ServiceWorker | null) => {
        if (!w) return;
        // la toute première copie ne remplace rien
        const remplace = !!r.active,
          vu = () => {
            if (w.state !== 'installed' || !remplace) return;
            suite = () => {
              suite = null;
              recharge = true;
              if (r.waiting) r.waiting.postMessage('go');
              else relance();
            };
            if (libre()) suite();
          };
        w.addEventListener('statechange', vu);
        vu();
      };
      guette(r.installing ?? r.waiting);
      r.addEventListener('updatefound', () => guette(r.installing));
      // une application posée sur l'écran d'accueil reste ouverte des jours : on demande la nouvelle version à l'ouverture, puis à chaque retour
      let la = 0;
      const demande = () => {
        if (document.hidden || !r.active || Date.now() - la < 600000) return;
        la = Date.now();
        r.update().catch(() => {});
      };
      demande();
      document.addEventListener('visibilitychange', () => {
        demande();
        if (document.hidden) suite?.();
      });
    })
    .catch(() => {});
  sw.addEventListener('controllerchange', () => {
    if (recharge) relance();
  });
  /** À appeler quand on rentre chez soi : rien n'est en cours. */
  return () => suite?.();
}
