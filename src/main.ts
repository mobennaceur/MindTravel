/* Démarrage : les matières, la machine, la boucle d'images, puis la copie hors ligne. */
import * as T from 'three';
import { Vue } from './moteur/vue.ts';
import { charge } from './moteur/matieres.ts';
import { chapitre, type Chapitre } from './jeu/chapitre.ts';
import { interface_, type Etat, type Interface } from './ui/interface.ts';
import { partie, reglages } from './jeu/memoire.ts';
import { mot } from './jeu/textes.ts';
import { pertes, prepare, prepareEnJeu } from './moteur/depart.ts';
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
  images: () => jeu?.vue.cadence.images ?? 0,
  finesse: () => jeu?.vue.cadence.finesse ?? 1,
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
  const why = String((e as Error)?.message ?? e);
  note('panne : ' + why.slice(0, 120));
  const b = document.getElementById('panne')!;
  console.error('MT::panne::' + JSON.stringify(why.slice(0, 300)));
  b.querySelector('p')!.textContent = mot(/webgl/i.test(why) ? 'sans3d' : 'panne');
  b.querySelector('small')!.textContent = why.slice(0, 200);
  b.querySelector('button')!.textContent = mot('relancer');
  b.hidden = false;
};
/* Le journal du démarrage : ce que chaque étape a pris. Il s'affiche avec ?journal, pour les essais sur un vrai Safari. */
const journal: string[] = [];
const voir = /[?&]journal\b/.test(location.search);
let bande: HTMLElement | undefined;
const note = (quoi: string) => {
  journal.push((performance.now() / 1000).toFixed(1) + ' ' + quoi);
  if (!voir) return;
  if (!bande) {
    bande = document.createElement('div');
    bande.id = 'journal';
    bande.setAttribute('role', 'img');
    document.body.append(bande);
  }
  bande.textContent = journal.slice(-14).join('\n');
  bande.setAttribute('aria-label', 'journal | ' + journal.join(' | '));
};
/** La 3D est perdue, ou n'a pas pu s'ouvrir : la page se relance seule, plus légère. Au quatrième échec, elle le dit. */
let relancee = false;
function relance(raison: string, compte = true) {
  if (relancee) return;
  relancee = arret = true;
  const n = pertes.n + (compte ? 1 : 0);
  note(`relance ${n} : ${raison}`);
  if (n > 3) {
    pertes.n = 2; // « Relancer » repart en version légère
    panne(Error(raison));
    return;
  }
  pertes.n = n;
  document.body.append(attente);
  attente.style.opacity = '1';
  const va = () => {
    if (document.hidden) document.addEventListener('visibilitychange', va, { once: true });
    else setTimeout(() => location.reload(), compte ? 500 * n : 0);
  };
  va();
}
const attente = document.getElementById('attente')!;
async function demarre() {
  const toile = document.getElementById('jeu') as HTMLCanvasElement,
    leger = Math.min(2, pertes.n);
  ui = interface_(etat);
  son.regle(!reglages.son);
  toile.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    // iPhone reprend la puce graphique à une page en arrière-plan : ce n'est pas un échec, on repart de l'étape gardée
    relance('webgl : 3D perdue', !document.hidden);
  });
  let vue: Vue;
  try {
    vue = new Vue(toile, leger);
    vue.vide();
  } catch (e) {
    relance(String((e as Error)?.message ?? e));
    return;
  }
  note('contexte' + (leger ? ', léger ' + leger : ''));
  // pendant le chargement il n'y a rien à dessiner : l'écart entre deux images dit si le téléphone se bride lui-même
  const ecarts: number[] = [];
  let charge_ = true,
    dernier = 0;
  const attend = (t: number) => {
    if (!charge_) return;
    if (dernier) ecarts.push(t - dernier);
    dernier = t;
    requestAnimationFrame(attend);
  };
  requestAnimationFrame(attend);
  const [m, passage] = await Promise.all([
    charge(),
    Promise.all(['passage-vide', 'passage'].map((n) => new T.TextureLoader().loadAsync(`matieres/${n}.webp`))),
    Promise.all([document.fonts.load('30px Marcellus'), document.fonts.load('30px Grec', 'ΗΡΩΝ')]).catch(() => null),
  ]);
  charge_ = false;
  vue.cadence.repos(ecarts);
  note('images');
  vue.scene.environment = m.reflets;
  vue.scene.environmentIntensity = 0.9;
  vue.rendu.shadowMap.autoUpdate = false;
  jeu = chapitre(vue, m, passage, ui.main, ui.scene);
  const g = jeu,
    n = partie.lit(g.noms),
    temple = g._.Q.g,
    plusTard = n < g.noms.indexOf('cadran'),
    file: (() => void)[] = [];
  note('machine');
  // Tout se prépare avant la première image : aucun arrêt quand une pièce apparaît. Le temple n'arrive qu'au bout de quelques
  // minutes : il se prépare pendant la partie, pour ouvrir le jeu plus vite.
  if (plusTard) vue.scene.remove(temple);
  try {
    await prepare(vue, vue.scene, (p) => attente.style.setProperty('--part', p.toFixed(3)), note);
    vue.rendu.shadowMap.needsUpdate = true;
    note(`image entière en ${Math.round(vue.etalonne())} ms`);
  } catch (e) {
    if (!/webgl/i.test(String((e as Error)?.message)) && !vue.rendu.getContext().isContextLost()) throw e;
    relance(String((e as Error)?.message ?? e));
    return;
  }
  attente.style.setProperty('--part', '1');
  // pendant qu'il se prépare, la durée des images ne dit rien du dessin : la finesse ne bouge pas, huit secondes au plus
  let prepare_ = false,
    limite = 0;
  if (plusTard) {
    vue.scene.add(temple);
    setTimeout(() => {
      prepare_ = true;
      limite = performance.now() + 8000;
      void prepareEnJeu(vue, temple, file)
        .catch(() => {})
        .then(() => (prepare_ = false));
    }, 4000);
  }
  let tw = vue.w,
    th = vue.h;
  new ResizeObserver(() => {
    if (toile.clientWidth === tw && toile.clientHeight === th) return;
    tw = toile.clientWidth;
    th = toile.clientHeight;
    vue.taille();
    vue.dessine();
  }).observe(toile);
  void g.depart(n).catch(panne);
  let avant = performance.now(),
    vu = 0,
    i = 0;
  const image = (t: number) => {
    requestAnimationFrame(image);
    const ms = t - avant;
    avant = t;
    if (arret || relancee || document.hidden) return;
    // une image en retard ralentit la machine au lieu de la faire sauter
    g.avance(Math.min(Math.max(ms, 1) / 1000, 1 / 20));
    ui!.pres(g.vue.cadre !== g.large && g.vue.cadre.l < 3.2 && !g.doigt.bloque);
    // l'ombre se recalcule une image sur deux, moins souvent si le téléphone peine
    vue.rendu.shadowMap.needsUpdate = i++ % (vue.cadence.finesse < 0.7 ? 5 : 2) === 0;
    if (!(prepare_ || file.length) || t > limite) vue.mesure(ms);
    if (file.length && i % 6 === 0) file.shift()!();
    MT.dessine();
    if (voir && t - vu > 3000) {
      vu = t;
      const c = vue.cadence;
      note(`${c.images} images/s, finesse ${c.finesse.toFixed(2)}, ${vue.rendu.info.programs!.length} programmes`);
    }
  };
  const MT = {
    journal,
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
  if (voir) {
    // ce qu'un doigt devrait faire maintenant, lisible par un essai qui joue dans un vrai Safari
    const b = document.createElement('div');
    b.setAttribute('role', 'img');
    b.style.cssText = 'position:fixed;left:0;top:0;width:3px;height:3px;pointer-events:none';
    document.body.append(b);
    setInterval(() => {
      const q = MT.geste(),
        r = document.getElementById('ouvre')?.getBoundingClientRect();
      b.setAttribute(
        'aria-label',
        ['geste ', g.etape, q?.tient ?? 0, q?.pres ? 1 : 0]
          .concat(q ? q.p.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ') : '')
          .concat(r ? (r.y + r.height / 2).toFixed(1) : '')
          .join('|'),
      );
    }, 250);
  }
  attente.style.opacity = '0';
  setTimeout(() => relancee || attente.remove(), 1000);
}
const lance = demarre().catch(panne);

/* Copie hors ligne : le navigateur garde tout le jeu, puis signale les nouvelles versions. */
if (__KIND__ === 'pwa' && 'serviceWorker' in navigator && location.protocol !== 'file:') {
  etat.horsLigne = !!navigator.serviceWorker.controller;
  let reload = false,
    suite: (() => void) | null = null;
  // une page cachée n'a plus la puce graphique : elle attend d'être revue pour se recharger
  const recharge = () => {
    if (!document.hidden) location.reload();
    else document.addEventListener('visibilitychange', () => location.reload(), { once: true });
  };
  // elle relit tous les fichiers : on la laisse attendre que le jeu soit lancé, pour ne pas le ralentir
  lance
    .then(() => new Promise((r) => setTimeout(r, 2500)))
    .then(() => navigator.serviceWorker.register('sw.js'))
    .then((r) => {
      const watch = (w: ServiceWorker | null) => {
        if (!w) return;
        // la toute première copie ne remplace rien. On le sait maintenant : plus tard, Safari l'annonce parfois « installée » alors
        // qu'elle garde déjà la page, et le jeu proposait une mise à jour qui n'existait pas
        const remplace = !!r.active;
        const ok = () => {
          if (w.state === 'installed' && remplace) {
            const charge = () => {
              reload = true;
              // déjà en place, elle n'attend plus rien : il suffit de recharger
              if (r.waiting) r.waiting.postMessage('go');
              else recharge();
            };
            suite = charge;
            // une partie en cours n'est jamais coupée : un bouton la propose, sinon elle se met en place dès que le joueur
            // quitte le jeu des yeux. iPhone oublie une version qui attend quand on ferme l'application ; un jeu qui ne s'ouvre pas prend la nouvelle version tout de suite
            if (document.getElementById('panne')!.hidden && ui) ui.neuve(charge);
            else charge();
          }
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
      document.addEventListener('visibilitychange', () => {
        ask();
        if (document.hidden) suite?.();
      });
    })
    .catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reload) recharge();
  });
}
