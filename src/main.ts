/* Le démarrage et la boucle. Une image dure ce qu'elle dure : tout avance au temps réel, et la finesse du dessin suit la puissance du téléphone. */
import { absences, pertes, recharge, souffle } from './moteur/depart.ts';
import { ecoute } from './moteur/doigt.ts';
import { Encre } from './moteur/encre.ts';
import { Finesse, rythme } from './moteur/finesse.ts';
import type { Ecran, NomEcran, Outils } from './ecran.ts';
import { gardePartie, lisPartie } from './memoire.ts';
import { Bassins } from './missions/bassins.ts';
import { Marques } from './missions/marques.ts';
import { Son } from './son/son.ts';
import { Ui } from './ui/ui.ts';
import { Vallee } from './vallee.ts';
import { garde } from './pwa/garde.ts';
import { Ville } from './ville.ts';

declare const __VERSION__: string;
declare const __KIND__: string;
const toile = document.getElementById('jeu') as HTMLCanvasElement;

/* Perdre la 3D n'est pas une panne. La page repart seule, après une attente qui s'allonge ; au bout de plusieurs échecs, elle le dit. */
let allumee = false,
  partante = false,
  sauve: (() => void) | null = null;
const relance = (x: unknown) => {
  if (partante) return;
  const c = allumee ? pertes : absences;
  if (c.n >= (allumee ? 6 : 3)) return panne(x);
  partante = true;
  c.n++;
  sauve?.();
  setTimeout(recharge, Math.min(4000, 400 * c.n ** 2));
};
toile.addEventListener('webglcontextlost', (v) => {
  v.preventDefault();
  relance('3D perdue');
});

async function lance() {
  const e = new Encre(toile),
    ui = new Ui(),
    son = new Son(),
    partie = lisPartie();
  allumee = true;
  let ecran: Ecran | null = null,
    nom: NomEcran = 'ville',
    t = 0,
    chezSoi: (() => void) | null = null;
  // pour les essais seulement : « ?journal » écrit l'état du jeu dans la page, « ?calme » dessine peu sur une machine sans carte graphique
  const Q = new URLSearchParams(location.search),
    calme = Q.has('calme');
  const FINE = calme ? 0.6 : Math.min(devicePixelRatio || 1, [2.5, 1.25][pertes.n] ?? 1);
  let dpr = FINE;
  const taille = () => {
    const w = innerWidth,
      h = innerHeight;
    e.taille(w, h, dpr);
    if (ecran) {
      ecran.cam.w = w;
      ecran.cam.h = h;
      ecran.cam.calcule(t);
      ecran.taille?.();
    }
  };
  sauve = () => gardePartie(partie);
  const ecrans: Record<NomEcran, (o: Outils, k?: number) => Ecran> = {
    ville: (o) => new Ville(o),
    vallee: (o) => new Vallee(o),
    marques: (o) => new Marques(o),
    bassins: (o, k) => new Bassins(o, k),
  };
  const outils: Outils = { e, ui, son, partie, garde: () => gardePartie(partie), va, fluide: () => ({ ips: 0, part: 100 }) };
  function va(n: NomEcran, k?: number) {
    ecran?.ferme?.();
    ui.vide();
    nom = n;
    ecran = ecrans[n](outils, k);
    e.ombresSales = true;
    taille();
    if (n === 'ville') chezSoi?.();
  }
  ecoute(toile, () => ecran?.doigt ?? null);
  addEventListener('resize', taille);
  addEventListener('orientationchange', () => setTimeout(taille, 250));
  addEventListener('pointerdown', () => son.reveille(), true);
  document.addEventListener('visibilitychange', () => {
    son.dort(document.hidden);
    av = 0;
  });
  const avance = (dt: number) => {
    t += dt;
    ecran!.cam.avance(dt, t);
    ecran!.avance(dt, t);
  };
  const dessine = () => e.rend(ecran!.scene, ecran!.cam, t);
  va('ville');
  await document.fonts?.load('800 20px BG').catch(() => {});
  avance(0.016);
  dessine();
  await souffle();
  document.getElementById('attente')?.classList.add('parti');
  (document.querySelector('.noir') as HTMLElement).classList.remove('la');

  let av = 0,
    main = false;
  const fin = new Finesse(FINE, undefined, await rythme());
  outils.fluide = () => ({ ips: Math.round(fin.ips), part: Math.round((100 * dpr) / FINE) });
  const boucle = (x: number) => {
    requestAnimationFrame(boucle);
    if (main || document.hidden || ui.couvert) {
      av = 0;
      return;
    }
    const d = av ? (x - av) / 1000 : 0.016;
    av = x;
    if (fin.image(d)) {
      dpr = fin.dpr;
      taille();
    }
    avance(Math.min(calme ? 0.25 : 0.05, d));
    if (!calme || ++vues % 12 === 0) dessine();
  };
  let vues = 0;
  requestAnimationFrame(boucle);
  // la copie relit tous les fichiers : on la laisse attendre que le jeu soit lancé
  if (__KIND__ === 'pwa' && 'serviceWorker' in navigator && location.protocol.startsWith('http'))
    setTimeout(() => {
      chezSoi = garde(() => nom === 'ville' && partie.vu);
    }, 2500);
  if (Q.has('journal')) {
    const j = document.createElement('div');
    j.setAttribute('role', 'img');
    j.style.cssText = 'position:fixed;left:0;top:0;width:6px;height:6px;opacity:.01';
    document.body.append(j);
    setInterval(
      () =>
        j.setAttribute('aria-label', 'etat|' + JSON.stringify({ nom, ips: Math.round(fin.ips), dpr, puce: e.puce, ...(ecran?.etat?.() as object) })),
      400,
    );
  }
  // l'horloge des essais : elle arrête le temps réel, avance à la demande et ne dessine que pour une photo
  Object.assign(globalThis, {
    MT: {
      version: __VERSION__,
      sorte: __KIND__,
      partie,
      va,
      get ecran() {
        return ecran;
      },
      get fluide() {
        return outils.fluide();
      },
      get nom() {
        return nom;
      },
      get dpr() {
        return dpr;
      },
      tiens() {
        main = true;
      },
      rends() {
        main = false;
        av = 0;
      },
      avance(s: number, pas = 1 / 60) {
        for (let k = Math.max(1, Math.round(s / pas)); k > 0; k--) avance(pas);
      },
      dessine,
      taille,
      finesse(x: number) {
        dpr = x;
        taille();
      },
      etat: () => ({ nom, t, ...(ecran?.etat?.() as object) }),
    },
  });
}
function panne(x: unknown) {
  partante = true;
  const p = document.getElementById('panne')!;
  p.hidden = false;
  p.querySelector('small')!.textContent = String((x as Error)?.message ?? x).slice(0, 300);
  p.querySelector('button')!.onclick = () => location.reload();
  (globalThis as unknown as { PANNE: string }).PANNE = String((x as Error)?.stack ?? x);
  console.error(x);
}
lance()
  .then(() => {
    absences.n = 0;
  })
  .catch((x) => {
    // WebKit ne rend rien quand la 3D s'est perdue en chemin : l'erreur tombe plus loin, et son message parle d'autre chose
    const sans = String(x).includes('webgl2 absent') || toile.getContext('webgl2')?.isContextLost();
    if (sans && 'WebGL2RenderingContext' in globalThis) relance(x);
    else panne(x);
  });
