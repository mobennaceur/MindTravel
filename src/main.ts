/* Démarrage : les matières, la machine, la boucle d'images, puis la copie hors ligne. */
import * as T from 'three';
import { Vue } from './moteur/vue.ts';
import { charge } from './moteur/matieres.ts';
import { reflets } from './machine/decor.ts';
import { chapitre, type Chapitre } from './jeu/chapitre.ts';
import { interface_, type Etat, type Interface } from './ui/interface.ts';
import { partie, reglages } from './jeu/memoire.ts';
import { mot } from './jeu/textes.ts';
import * as son from './son/son.ts';

declare const __KIND__: string;
const pose =
  matchMedia('(display-mode: standalone)').matches ||
  matchMedia('(display-mode: fullscreen)').matches ||
  (navigator as { standalone?: boolean }).standalone === true ||
  __KIND__ === 'ios';
let jeu: Chapitre | undefined,
  ui: Interface | undefined,
  arret = false;
const etat: Etat = {
  pose,
  invite: null,
  horsLigne: false,
  images: () => jeu?.vue.images ?? 0,
  recule: () => jeu?.recule(),
  pause: (oui, fin) => {
    arret = oui;
    if (fin) son.apaise();
    else son.pause(oui);
  },
};
addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  etat.invite = () => {
    void (e as Event & { prompt(): Promise<void> }).prompt();
    etat.invite = null;
  };
});
const panne = (e: unknown) => {
  const why = String((e as Error)?.message ?? e),
    b = document.getElementById('panne')!;
  console.error('MT::panne::' + JSON.stringify(why.slice(0, 300)));
  b.querySelector('p')!.textContent = mot(/webgl/i.test(why) ? 'sans3d' : 'panne');
  b.querySelector('small')!.textContent = why.slice(0, 200);
  b.querySelector('button')!.textContent = mot('relancer');
  b.hidden = false;
};
async function demarre() {
  const toile = document.getElementById('jeu') as HTMLCanvasElement,
    vue = new Vue(toile);
  // iPhone peut reprendre la puce graphique à une page en arrière-plan : on repart alors de l'étape gardée
  toile.addEventListener('webglcontextlost', (e) => e.preventDefault());
  toile.addEventListener('webglcontextrestored', () => location.reload());
  ui = interface_(etat);
  son.regle(!reglages.son);
  const [m, passage] = await Promise.all([
    charge(),
    Promise.all(['passage-vide', 'passage'].map((n) => new T.TextureLoader().loadAsync(`matieres/${n}.webp`))),
    Promise.all([document.fonts.load('30px Marcellus'), document.fonts.load('30px Grec', 'ΗΡΩΝ')]).catch(() => null),
  ]);
  vue.scene.environment = reflets(vue.rendu);
  vue.scene.environmentIntensity = 0.9;
  jeu = chapitre(vue, m, passage, ui.main, ui.scene);
  let tw = vue.w,
    th = vue.h;
  new ResizeObserver(() => {
    if (toile.clientWidth === tw && toile.clientHeight === th) return;
    tw = toile.clientWidth;
    th = toile.clientHeight;
    vue.taille();
    vue.dessine();
  }).observe(toile);
  const g = jeu,
    n = partie.lit(g.noms),
    temple = g._.Q.g,
    plusTard = n < g.noms.indexOf('cadran');
  // les programmes de la puce graphique se préparent avant la première image : aucun arrêt quand une pièce apparaît.
  // Le temple n'arrive qu'au bout de quelques minutes : il se prépare pendant la partie, pour ouvrir le jeu plus vite.
  if (plusTard) vue.scene.remove(temple);
  await vue.rendu.compileAsync(vue.scene, vue.camera).catch(() => {});
  if (plusTard) {
    vue.scene.add(temple);
    setTimeout(() => void vue.rendu.compileAsync(temple, vue.camera, vue.scene).catch(() => {}), 1500);
  }
  void g.depart(n).catch(panne);
  let avant = performance.now(),
    i = 0;
  const image = (t: number) => {
    requestAnimationFrame(image);
    const ms = t - avant;
    avant = t;
    if (arret || document.hidden) return;
    // une image en retard ralentit la machine au lieu de la faire sauter
    g.avance(Math.min(Math.max(ms, 1) / 1000, 1 / 20));
    ui!.pres(g.vue.cadre !== g.large && g.vue.cadre.l < 3.2 && !g.doigt.bloque);
    // l'ombre se recalcule une image sur deux, moins souvent si le téléphone peine
    vue.rendu.shadowMap.autoUpdate = false;
    vue.rendu.shadowMap.needsUpdate = i++ % (vue.finesse < 0.7 ? 5 : 2) === 0;
    vue.mesure(ms);
    MT.dessine();
  };
  const MT = {
    jeu: g,
    vue,
    ui,
    son,
    etat,
    dessine: () => vue.dessine(),
    /** Pour les essais : le geste que l'aide montrerait maintenant, en pixels. */
    geste() {
      const a = g.guide.aide?.geste();
      if (!a) return null;
      return {
        p: a.p.map((p) => vue.ecran(p)),
        tient: a.tient ?? 0.1,
        d: a.d ?? 0.8,
        pres: g.guide.place && vue.arrive,
      };
    },
  };
  Object.assign(globalThis, { MT });
  requestAnimationFrame(image);
  const attente = document.getElementById('attente');
  if (attente) {
    attente.style.opacity = '0';
    setTimeout(() => attente.remove(), 1000);
  }
}
demarre().catch(panne);

/* Copie hors ligne : le navigateur garde tout le jeu, puis signale les nouvelles versions. */
if (__KIND__ === 'pwa' && 'serviceWorker' in navigator && location.protocol !== 'file:') {
  etat.horsLigne = !!navigator.serviceWorker.controller;
  let reload = false;
  navigator.serviceWorker
    .register('sw.js')
    .then((r) => {
      const watch = (w: ServiceWorker | null) => {
        if (!w) return;
        const ok = () => {
          if (w.state === 'installed' && navigator.serviceWorker.controller && r.waiting)
            ui?.neuve(() => {
              reload = true;
              r.waiting?.postMessage('go');
            });
          if (w.state === 'activated') etat.horsLigne = true;
        };
        w.addEventListener('statechange', ok);
        ok();
      };
      watch(r.installing ?? r.waiting);
      r.addEventListener('updatefound', () => watch(r.installing));
      if (r.active) etat.horsLigne = true;
      // une application posée sur l'écran d'accueil reste ouverte des jours : on demande la nouvelle version à l'ouverture, puis à chaque retour
      let last = 0;
      const ask = () => {
        if (document.hidden || !r.active || Date.now() - last < 600000) return;
        last = Date.now();
        r.update().catch(() => {});
      };
      ask();
      document.addEventListener('visibilitychange', ask);
    })
    .catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reload) location.reload();
  });
}
