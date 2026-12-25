/* Premier chapitre : la machine d'Héron. Chaque étape sait se jouer, et sait se poser déjà faite, pour reprendre plus tard. */
import * as T from 'three';
import { clamp, damp, easeInOut, lerp, smooth, TAU, wrapPi } from '../moteur/calcul.ts';
import { Flow } from '../moteur/flux.ts';
import { Appui, Doigt, Glissiere, Objet, Rotor, Visee, type Piece } from '../moteur/doigt.ts';
import { recoit, tache } from '../moteur/lumiere.ts';
import type { Matieres } from '../moteur/matieres.ts';
import type { Cadre, Vue } from '../moteur/vue.ts';
import { prise } from '../moteur/formes.ts';
import { decor, Flamme, Grains } from '../machine/decor.ts';
import { coffre } from '../machine/coffre.ts';
import { chouette } from '../machine/chouette.ts';
import { cadran, fontaine } from '../machine/fontaine.ts';
import { temple } from '../machine/temple.ts';
import * as son from '../son/son.ts';
import { Guide, surArc, surGlissiere, type Aide } from './guide.ts';
import { partie } from './memoire.ts';
import type { Mot } from './textes.ts';

const PI = Math.PI,
  V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
export const VUES = {
  nuit: { c: [0.5, 1.15, 0.8], l: 5.3, h: 5, az: 0.42, el: 0.2, daz: 0.9 },
  tout: { c: [0.15, 1.35, 0.3], l: 5.1, h: 4.6, az: 0.3, el: 0.3 },
  porte: { c: [0, 1.32, 1.35], l: 2.5, h: 2.2, az: 0.04, el: 0.13, daz: 0.75, el1: 0.8 },
  niche: { c: [0.03, 1.2, 1.1], l: 2.05, h: 2.1, az: 0.06, el: 0.16, daz: 0.6, el1: 0.8 },
  gauche: { c: [-1.95, 0.95, 0.58], l: 3.45, h: 4.7, az: -1.4, el: 0.31, daz: 0.7, el1: 1.1 }, // en paysage, le croquis reste dans l'image
  fouille: { c: [-2.6, 0.6, 0.5], l: 3.8, h: 3.6, az: -1.36, el: 0.56, daz: 0.6, el1: 1.1 },
  eau: { c: [-1.5, 1.48, -0.16], l: 2.0, h: 2.0, az: -1.5, el: 0.1, daz: 0.5, el1: 0.6 },
  cote: { c: [0.42, 1.18, 0.85], l: 4.8, h: 4.2, az: 0.78, el: 0.36 },
  cadran: { c: [0, 0.72, 1.95], l: 1.62, h: 1.9, az: 0, el: 0.98, daz: 0.6, el0: 0.6, el1: 1.3 },
  droite: { c: [1.7, 1.3, 0], l: 2.9, h: 2.5, az: 1.5, el: 0.14, daz: 0.7 },
  miroir: { c: [2.3, 1.08, 0.86], l: 3.75, h: 3.1, az: 1.2, el: 0.2, daz: 0.5, el1: 0.6 },
  dessus: { c: [0, 2.35, 0.25], l: 4.3, h: 3.2, az: 0.16, el: 0.74, daz: 0.5, el0: 0.4, el1: 1.2 },
  monte: { c: [0.05, 2.75, 0.2], l: 4.6, h: 5.3, az: 0.26, el: 0.24, daz: 0.8 },
  temple: { c: [0.1, 2.85, 0.2], l: 4.9, h: 5.7, az: 0.3, el: 0.2 },
  feu: { c: [1.05, 2.3, 0.9], l: 5.3, h: 6, az: 0.14, el: 0.24 },
  arriere: { c: [0.04, 2.9, -0.6], l: 1.74, h: 1.5, az: PI, el: 0.09, daz: 0.6, el1: 0.6 },
  portes: { c: [0, 3.55, 0.3], l: 2.9, h: 3.4, az: 0, el: 0.1, daz: 0.6 },
  seuil: { c: [0, 3.68, 0.1], l: 0.36, h: 0.5, az: 0, el: 0.02 },
} satisfies Record<string, Cadre>;
export interface Scene {
  dit(m: Mot | null, d?: number): void;
  voile(k: number): void;
  fin(oui: boolean): void;
}
interface Etape {
  id: string;
  /** Met la machine dans l'état d'après, sans mouvement. */
  pose(): void;
  joue(): Promise<void>;
}
export function chapitre(vue: Vue, m: Matieres, passage: T.Texture[], main: HTMLElement, ui: Scene) {
  const flux = new Flow(),
    D = decor(m),
    C = coffre(m),
    H = chouette(m),
    F = fontaine(m),
    K = cadran(m),
    Q = temple(m, passage[0]!, D.etincelles),
    guide = new Guide(vue, main),
    flammeche = new Flamme(0.5),
    embruns = new Grains(60, 0x9ff0ea, 11),
    scene = vue.scene;
  passage[1]!.colorSpace = T.SRGBColorSpace;
  C.bascule.add(K.g);
  scene.add(D.g, C.g, H.g, F.g, Q.g, Q.lueur, flammeche, embruns);
  flammeche.force = 0;

  let etape = '',
    large: Cadre = VUES.tout,
    touche = 99,
    musique = 0,
    gronde = 0,
    vFrotte = 0,
    vRoue = 0,
    rouage = 0;
  const doigt = new Doigt(vue, {
    contact() {
      son.debloque();
      guide.contact();
      touche = 0;
    },
    recule: () => recule(),
    tape,
  });
  doigt.ecrans.push(...C.ecrans, ...Q.ecrans);
  Q.ecrans.forEach((o) => (o.visible = false));
  const HAUT = 2.515;
  const recule = () => {
    if (vue.cadre !== large) vue.va({ ...large, az: large.az + wrapPi(vue.azimut - large.az) });
  };

  // ————————————————————————————————————————————— les pièces
  const pLampe = new Appui(D.lampe, undefined, prise(new T.SphereGeometry(0.7, 10, 8), 0.4, 0.55, 0));
  D.lampe.add(pLampe.cibles[0]!);
  const heurte = (b: 0 | 1, v: number, fort = 1) =>
    son.joue('clac', clamp(0.25 + v * 0.09, 0.25, 0.9) * fort, b ? 1 : 0.86);
  const crochet = new Rotor(
    C.crochet,
    {
      axe: [0, 0, 1],
      min: 0,
      max: 1.5,
      proche: true,
      bouge: (_x, v) => (vFrotte = Math.max(vFrotte, Math.abs(v) * 0.05)),
      pose: (x) => son.joue(x > 1 ? 'clac' : 'bute', 0.5, 1.3),
    },
    C.crochet.children.at(-1)!,
  );
  let hoquet = 0;
  const glisse = (_x: number, v: number) => (vFrotte = Math.max(vFrotte, Math.abs(v) * 0.09));
  const verrouG = new Glissiere(
      C.verrouG,
      { axe: [1, 0, 0], course: 0.42, bouge: glisse, butee: heurte },
      C.verrouG.children.at(-1)!,
    ),
    verrouD = new Glissiere(
      C.verrouD,
      {
        axe: [-1, 0, 0],
        course: 0.42,
        libre: () => (crochet.x > 0.95 ? 1 : 0.09),
        bouge: glisse,
        butee: (b, v) => {
          heurte(b, v);
          // retenu : le crochet tressaute, c'est lui qu'il faut lever
          if (b && crochet.x < 0.95) hoquet = 1;
        },
      },
      C.verrouD.children.at(-1)!,
    );
  let surCordon: (x: number) => void = () => {};
  const cordon = new Glissiere(
    C.cordon,
    {
      axe: [0, -1, 0],
      course: 0.36,
      apres: 'revient',
      bouge: (x, v) => {
        vRoue = Math.max(vRoue, Math.abs(v) * 0.12);
        surCordon(x);
      },
    },
    C.cordon.children.at(-1)!,
  );
  const TOURS = 1.5 * TAU,
    E = C.engrenages;
  type Roue = (typeof C.roues)[number];
  /** La roue posée sur chaque axe nu, en haut puis en bas. */
  const posees: (Roue | null)[] = [null, null];
  /** Deux roues s'engrènent si leurs dents se croisent ; plus près, elles se cognent. */
  const engrene = (a: number, b: number, d: number) => a + b > d - 0.004 && a + b < d + 0.05,
    cogneRoue = (a: number, b: number, d: number) => a + b >= d + 0.05;
  let monte = 0,
    cranV = 0,
    aVide = 0;
  /** Ce que le tour de manivelle entraîne : pignon, roue du haut, roue du bas, volet. Rend vrai si le volet suit. */
  const transmet = (d: number) => {
    const [h, b] = posees,
      [yh, yb] = E.axes;
    C.pignon.rotation.z += d;
    if (!h || !engrene(E.haut.r, h.r, E.haut.y - yh)) return false;
    d *= -E.haut.r / h.r;
    h.o.rotateZ(d);
    if (!b || !engrene(h.r, b.r, yh - yb)) return false;
    d *= -h.r / b.r;
    b.o.rotateZ(d);
    if (!engrene(b.r, E.bas.r, yb - E.bas.y)) return false;
    C.entraine.rotation.z += (-d * b.r) / E.bas.r;
    return true;
  };
  const volant = new Rotor(
    C.volant,
    {
      axe: [0, 0, 1],
      bouge: (() => {
        let x0 = 0;
        return (x: number, v: number) => {
          const d = x - x0;
          x0 = x;
          const suit = transmet(d);
          if (suit) {
            monte = Math.min(1, monte + Math.min(Math.abs(d), 0.6) / TOURS);
            C.volet(monte);
          } else aVide += Math.abs(d);
          vRoue = Math.max(vRoue, Math.abs(v) * 0.05);
          const n = Math.floor(x / 0.24);
          if (n !== cranV) {
            cranV = n;
            son.joue('cran', suit ? 0.45 : 0.2, suit ? 0.8 + monte * 0.4 : 1.7);
          }
        };
      })(),
    },
    C.volant.children.at(-1)!,
  );
  // la pièce et le plateau
  let pieceEn: 'nulle' | 'cachee' | 'rebord' | 'main' | 'plateau' | 'vol' = 'nulle';
  const ou = () => pieceEn;
  const piece = new Objet(F.piece, F.piece.children.at(-1)!),
    plateau = new Appui(
      F.plateau,
      (bas) => {
        if (bas) son.joue('bute', 0.45, 1.25);
      },
      F.cibleplateau,
    );
  piece.bouge = () => {
    // à plat sur la table, elle se redresse dans les doigts
    F.piece.rotation.x *= 0.8;
    F.piece.rotation.z *= 0.8;
  };
  piece.touchee = () => {
    pieceEn = 'main';
    son.joue('piece', 0.25, 1.1);
  };
  const arc = async (o: T.Object3D, b: T.Vector3, d: number, h: number, tours = 0) => {
    const a = o.position.clone(),
      r = o.rotation.x;
    await flux.tween(
      d,
      (k) => {
        o.position.lerpVectors(a, b, k).y += Math.sin(k * PI) * h;
        o.rotation.x = r + tours * TAU * k;
      },
      (k) => k,
    );
    o.rotation.x = 0;
  };
  const auRebord = async (d = 0.45, h = 0.2) => {
    pieceEn = 'vol';
    piece.actif = false;
    await arc(F.piece, F.rebord, d, h, 1);
    son.joue('piece', 0.6);
    await arc(F.piece, F.rebord, 0.2, 0.09);
    son.joue('piece', 0.3, 1.05);
    pieceEn = 'rebord';
    piece.actif = etape === 'eau';
  };
  const surPlateau = async () => {
    pieceEn = 'plateau';
    F.poids = 0.85;
    son.joue('piece', 0.5, 0.9);
    let t = 0;
    const f = flux.every((dt) => {
      t += dt;
      const p = F.centre();
      F.piece.position.set(p.x - 0.03 - 0.16 * smooth(0.6, 1.25, t), p.y + 0.1, p.z + 0.05);
      F.piece.rotation.z = 0.5 * smooth(0.7, 1.25, t);
    });
    await flux.wait(1.25);
    f();
    F.poids = 0;
    F.piece.rotation.z = 0;
    await auRebord(0.42, 0.05);
  };
  piece.tombe = () => void auRebord();
  piece.buts = [
    {
      p: () => F.monde(F.fente),
      rayon: 74,
      pose: async () => {
        pieceEn = 'vol';
        piece.actif = false;
        await arc(F.piece, F.fente, 0.12, 0);
        son.joue('piece', 0.35, 1.2);
        await arc(F.piece, F.fente.clone().setZ(0.13), 0.16, 0);
        son.joue('bute', 0.4, 1.5);
        F.piece.position.set(F.fente.x, 1.72, 0.06);
        const c = F.centre();
        await arc(F.piece, V(c.x - 0.03, c.y + 0.1, c.z + 0.05), 0.2, 0, 1);
        await surPlateau();
      },
    },
    {
      p: () => F.monde(F.centre().add(V(0, 0.1, 0.05))),
      rayon: 52,
      pose: () => {
        piece.actif = false;
        void surPlateau();
      },
    },
  ];
  // les bagues
  const PAS = PI / 3;
  const bagues = K.bagues.map(
    ({ o, c }, i) =>
      new Rotor(
        o,
        {
          axe: [0, 0, 1],
          cran: PAS,
          bouge: (_x, v) => (vFrotte = Math.max(vFrotte, Math.abs(v) * 0.022)),
          passe: () => son.joue('cran', 0.55, 1.15 - i * 0.12),
          pose: () => son.joue('bute', 0.3, 1.3 - i * 0.14),
        },
        c,
      ),
  );
  const juste = (i: number) => Math.abs(wrapPi(bagues[i]!.x - i * PAS)) < 0.06 && Math.abs(bagues[i]!.v) < 0.4;
  // la flamme qu'on porte
  const flamme = new Objet(flammeche, prise(new T.SphereGeometry(0.62, 10, 8), 0.6, 0.72, 0));
  D.lampe.add(flamme.cibles[0]!);
  flamme.leve = 26;
  flamme.touchee = () => {
    D.flamme.getWorldPosition(flammeche.position);
    flammeche.force = 1;
    son.joue('flamme', 0.35, 1.5);
  };
  flamme.bouge = (p) => {
    if (Math.random() < 0.3) D.etincelles.jette(p, 1, 0.15, 0.4, 0.06);
  };
  flamme.tombe = () => {
    const a = flammeche.position.clone();
    void flux.tween(0.45, (k) => {
      flammeche.position.lerpVectors(a, D.flamme.getWorldPosition(V()), k);
      flammeche.force = 1 - k;
    });
  };
  flamme.buts = [{ p: () => Q.autel, rayon: 88, pose: () => allume() }];
  const allume = () => {
    flamme.actif = false;
    flammeche.force = 0;
    Q.allume = true;
    son.joue('flamme', 0.9, 0.9);
    D.etincelles.jette(Q.autel, 26, 0.7, 1.6, 0.2);
  };
  // le crochet de la chaîne
  const mainCrochet = new T.Object3D();
  scene.add(mainCrochet);
  const lien = new Objet(mainCrochet, Q.crochet.children.at(-1)!);
  lien.leve = 18;
  lien.touchee = () => {
    Q.crochet.getWorldPosition(mainCrochet.position);
    mainCrochet.updateMatrixWorld();
    Q.tenu = mainCrochet.position;
    son.joue('chaine', 0.35, 1.1);
  };
  lien.tombe = () => (Q.tenu = null);
  lien.buts = [
    {
      p: Q.anneau,
      rayon: 66,
      pose: () => {
        Q.lie = true;
        Q.tenu = null;
        lien.actif = false;
        son.joue('clac', 0.8);
        son.joue('anneau', 0.4, 0.8);
      },
    },
  ];
  // le robinet du siphon : un quart de tour
  const robinet = new Rotor(
    Q.robinet,
    {
      axe: [0, 0, 1],
      min: 0,
      max: PI / 2,
      proche: true,
      bouge: (x, v) => {
        vFrotte = Math.max(vFrotte, Math.abs(v) * 0.03);
        Q.ouvert = x > 1.1;
      },
      pose: (x) => son.joue(x > 1 ? 'clac' : 'bute', 0.5, 1.5),
    },
    Q.robinet.children.at(-1)!,
  );
  // les roues de la table
  const axeMonde = (i: number) => C.train.localToWorld(V(0, E.axes[i]!, 0.03));
  const surAxe = (r: Roue, i: number) => {
    r.o.position.copy(C.g.worldToLocal(axeMonde(i)));
    r.o.quaternion.copy(C.train.quaternion);
  };
  const auSol = async (r: Roue, d = 0.45) => {
    const a = r.o.position.clone(),
      q = r.o.quaternion.clone();
    await flux.tween(
      d,
      (k) => {
        r.o.position.lerpVectors(a, r.repos.p, k).y += Math.sin(k * PI) * 0.25;
        r.o.quaternion.slerpQuaternions(q, r.repos.q, k);
      },
      (k) => k * k,
    );
    son.joue('anneau', 0.35, 1.5 - r.r * 2);
  };
  /** Ce qui touche une roue de ce rayon sur cet axe : rien, une voisine qui s'engrène, ou un choc. */
  const voisines = (i: number) => {
    const autre = posees[1 - i],
      e = E.axes[0] - E.axes[1];
    return [
      { r: i ? E.bas.r : E.haut.r, d: i ? E.axes[1] - E.bas.y : E.haut.y - E.axes[0] },
      ...(autre ? [{ r: autre.r, d: e }] : []),
    ];
  };
  const roues = C.roues.map((r) => {
    const o = new Objet(r.o, r.o.children.at(-1)!);
    o.leve = 30;
    o.touchee = () => {
      const i = posees.indexOf(r);
      if (i >= 0) posees[i] = null;
      son.joue('anneau', 0.2, 1.7 - r.r * 2);
    };
    o.bouge = () => r.o.quaternion.slerp(C.train.quaternion, 0.2);
    o.tombe = () => void auSol(r);
    o.buts = [0, 1].map((i) => ({
      p: () => axeMonde(i),
      rayon: 46,
      ok: () => !posees[i],
      pose: async () => {
        surAxe(r, i);
        const l = voisines(i);
        if (l.some((v) => cogneRoue(r.r, v.r, v.d))) {
          // trop grande : elle cogne sa voisine, et repart sur la table
          o.actif = false;
          son.joue('bute', 0.7, 0.8);
          await flux.tween(0.4, (k) => {
            surAxe(r, i);
            r.o.position.y += 0.05 * Math.sin(k * PI * 5) * (1 - k);
          });
          await auSol(r, 0.45);
          o.actif = etape === 'volet';
          return;
        }
        posees[i] = r;
        // elle tient ; s'engrène-t-elle ? le son le dit, la manivelle le montre
        const prise = l.filter((v) => engrene(r.r, v.r, v.d)).length;
        son.joue('clac', 0.4 + 0.2 * prise, prise ? 1 : 1.5);
        if (prise) D.etincelles.jette(axeMonde(i), 6 * prise, 0.4, 0.7, 0.2);
        if (prise === 2) son.phrase.pas();
      },
    }));
    return o;
  });
  // la feuille se pousse où l'on veut, sans quitter la table ni passer sur la roue qui reste
  const feuille0 = D.feuille.position.clone(),
    feuilleA = D.feuille.rotation.y;
  const feuille = new Visee(
    D.feuille,
    {
      p: feuille0,
      u: V(0, 0, 1),
      v: V(-1, 0, 0),
      bornes: [-1.5, 1.7, -1.1, 0.3],
      bouge(p) {
        const o = D.feuille,
          r = Math.hypot(p.x, p.z);
        if (r > 4.3) p.multiplyScalar(4.3 / r);
        p.y = feuille0.y;
        vFrotte = Math.max(vFrotte, o.position.distanceTo(p) * 2.6);
        o.position.copy(p);
        o.rotation.y = feuilleA + (p.z - feuille0.z) * 0.16;
      },
    },
    D.feuille.children.at(-1)!,
  );
  feuille.touchee = () => son.joue('aile', 0.3, 2);
  // le miroir : la lumière suit le doigt sur le côté du coffre
  const miroir = new Visee(
    D.miroir,
    {
      p: V(1.73, 0.72, 0.62),
      u: V(0, 0, -1),
      v: V(0, 1, 0),
      bornes: [-0.45, 1.6, -0.35, 1.5],
      bouge: (p) => D.vise(p),
    },
    D.miroir.children.at(-1)!,
    prise(new T.BoxGeometry(0.1, 2.1, 2.6), 1.76, 1.28, 0),
  );
  scene.add(miroir.cibles[1]!);
  miroir.touchee = () => son.joue('anneau', 0.25, 1.5);
  // le couvercle, en deux moitiés que l'on écarte
  const demis = ([-1, 1] as const).map((s) => {
    const o = s < 0 ? C.couvercleG : C.couvercleD;
    return new Glissiere(
      o,
      {
        axe: [s, 0, 0],
        course: 1.2,
        seuil: 0.32,
        vif: 15,
        bouge: (_x, v) => (vFrotte = Math.max(vFrotte, Math.abs(v) * 0.16)),
        butee: (b, v) => {
          if (!b) return;
          son.joue('lourd', clamp(0.35 + v * 0.1, 0.35, 0.8), 1.1);
          vue.tremble(0.3);
        },
      },
      o.children.at(-1)!,
    );
  });
  // le temple, que l'on tire hors du coffre
  const tirant = new T.Object3D();
  scene.add(tirant);
  let cranT = 0;
  const temple_ = new Glissiere(
    tirant,
    {
      axe: [0, 1, 0],
      course: Q.course,
      cliquet: true,
      apres: 'reste',
      vif: 7,
      bouge: (x) => {
        Q.sort(lerp(Q.affleure, 1, x));
        const n = Math.floor(x * 18);
        if (n === cranT) return;
        cranT = n;
        son.joue('cran', 0.6, 0.55 + 0.35 * x);
        if (n % 3 === 0) son.joue('lourd', 0.3, 1.5);
        vue.tremble(0.16);
        for (const q of [-1, 1]) D.etincelles.jette(V(q * (0.4 + Math.random() * 0.8), HAUT, 0.9), 3, 0.7, 0.9, 0.3);
      },
    },
    Q.poignee,
  );
  const toutes: Piece[] = [
    pLampe,
    crochet,
    verrouG,
    verrouD,
    cordon,
    volant,
    ...roues,
    piece,
    plateau,
    ...bagues,
    flamme,
    lien,
    robinet,
    feuille,
    miroir,
    ...demis,
    temple_,
  ];
  doigt.ajoute(...toutes);
  const actives = (...l: Piece[]) => {
    for (const p of toutes) p.actif = l.includes(p);
  };

  // ————————————————————————————————————————————— les choses qui réagissent
  const curieux = (g: T.BufferGeometry, x: number, y: number, z: number, f: (p: T.Vector3) => void) => {
    const o = prise(g, x, y, z);
    o.userData.f = f;
    scene.add(o);
    doigt.curieux.push(o);
  };
  curieux(new T.SphereGeometry(0.5, 10, 8), 3.75, 0.2, -0.55, () => son.joue('anneau', 0.5, 0.62));
  curieux(new T.BoxGeometry(2, 0.1, 1.5), -2.6, 0, 3.05, () => son.joue('aile', 0.4, 1.7));
  curieux(new T.SphereGeometry(0.62, 10, 8), 2.75, 0.4, 2.35, () => {
    if (D.jour < 0.5) return;
    son.joue('flamme', 0.3, 1.6);
    void flux.tween(0.8, (k) => (D.flamme.force = 1 + 0.6 * Math.sin(k * PI)));
  });
  // les rouages de la niche tournent sous le doigt
  let elan = 0;
  curieux(new T.BoxGeometry(1.6, 1.1, 0.2), -0.1, 1.3, 0.32, () => {
    elan += 1.3;
    for (let i = 0; i < 5; i++) son.joue('cran', 0.35 - i * 0.05, 1.2 - i * 0.06, i * (0.05 + i * 0.02));
  });
  // les colonnes du temple sonnent comme une lyre
  [-0.9, -0.42, 0.42, 0.9].forEach((x, i) => {
    const o = prise(new T.CylinderGeometry(0.13, 0.13, 1.1, 8), x, 1.3, 0.34);
    o.userData.f = (p: T.Vector3) => {
      son.lyre([0, 3, 7, 12][i]!, 0.6);
      D.etincelles.jette(p, 6, 0.3, 0.6, 0.08);
    };
    Q.g.add(o);
    doigt.curieux.push(o);
  });
  doigt.curieux.push(H.cible);
  let parle = false;
  const caresse = async () => {
    if (parle || H.eveil < 1) return;
    parle = true;
    H.cligne();
    son.joue('hou', 0.4);
    if (guide.demande()) await H.saute(flux);
    else await H.toupie(flux, Math.random() < 0.5 ? 1 : -1);
    parle = false;
  };
  function tape(_x: number, _y: number, o: T.Object3D | null, p: T.Vector3 | null) {
    if (o === H.cible) return void caresse();
    const f = o?.userData.f as ((p: T.Vector3) => void) | undefined;
    if (f) return f(p!);
    if (!p || !o) return recule();
    // toquer : le bois répond ; et l'on s'approche de la face touchée
    son.joue('bois', 0.55, 0.9 + Math.random() * 0.25);
    D.etincelles.jette(p, 3, 0.2, 0.3, 0.05);
    const v = face(p);
    if (v && v !== vue.cadre) vue.va(v);
  }
  const rang = (id: string) => etapes.findIndex((e) => e.id === id),
    passe = (id: string) => rang(etape) > rang(id);
  const face = (p: T.Vector3): Cadre | null => {
    if (etape === 'lampe') return null;
    if (p.y > 2.52 && passe('cadran')) return p.z < -0.8 ? VUES.arriere : VUES.portes;
    if (p.z > 1.3 || (Math.abs(p.x) < 0.98 && p.z > 0.1 && p.y < 1.93))
      return passe('eau') && p.y < 1.1 ? VUES.cadran : passe('verrous') ? VUES.niche : VUES.porte;
    if (p.x < -1.65 || (p.x < -0.79 && p.z < 0.71)) return passe('volet') ? VUES.eau : VUES.gauche;
    return p.x > 1.65 ? VUES.droite : null;
  };

  // ————————————————————————————————————————————— outils du récit
  const attends = async (ok: () => boolean, a: Aide) => {
    guide.propose(a);
    await flux.until(ok);
    guide.retire();
  };
  guide.eclat = (p) => {
    D.etincelles.jette(p, 9, 0.35, 0.75, 0.12);
    son.joue('tic', 0.16, 1.2);
  };
  H.bruit = (n) =>
    son.joue(
      { aile: 'aile', pose: 'griffe', tic: 'cran', bec: 'bec' }[n],
      { aile: 0.5, pose: 0.4, tic: 0.3, bec: 0.6 }[n],
    );
  /** On frappe à la porte de l'atelier : quelqu'un vient. */
  let enJeu = false;
  const perche = (p: T.Vector3, cap: number) => {
    if (!enJeu) H.pose(p, cap);
  };
  const cogne = async (n: number, v: number) => {
    for (let i = 0; i < n; i++) {
      son.joue('lourd', v, 1.35);
      son.joue('bois', v * 0.8, 0.55);
      vue.tremble(0.22 + v * 0.35);
      D.flamme.force = 0.55;
      void flux.tween(0.3, (k) => (D.flamme.force = lerp(0.55, 1, k)));
      await flux.wait(i % 3 === 2 ? 0.55 : 0.24);
    }
  };
  /** Les vols se suivent : le jeu n'attend pas la chouette, elle rattrape. */
  let vol: Promise<void> = Promise.resolve();
  const vole = (p: T.Vector3, cap: number, haut?: number) => (vol = vol.then(() => H.va(flux, p, cap, haut)));

  // ————————————————————————————————————————————— les étapes
  const etapes: Etape[] = [
    {
      id: 'lampe',
      pose() {
        D.jour = D.flamme.force = 1;
      },
      async joue() {
        large = VUES.nuit;
        D.jour = 0;
        const braise = flux.every((_, t) => (D.flamme.force = 0.5 + 0.12 * Math.sin(t * 3.1)));
        D.phase = 0.9;
        D.clarte = 1.6;
        vue.pose(VUES.nuit);
        ui.dit('lieu', 4.5);
        let eveillee = false;
        pLampe.touchee = () => (eveillee = true); // retenu même si le doigt repart avant l'image suivante
        actives(pLampe);
        await attends(() => eveillee, {
          tot: 3.2,
          geste: () => ({ p: [D.flamme.getWorldPosition(V()).add(V(0, 0.12, 0))], tient: 0.25 }),
        });
        braise();
        actives();
        son.joue('flamme');
        D.etincelles.jette(D.flamme.getWorldPosition(V()), 30, 0.8, 1.9, 0.15);
        large = VUES.tout;
        D.clarte = 0.42;
        vue.va(VUES.tout, 1.2);
        ui.dit('heron', 3);
        await flux.tween(2.2, (k) => {
          D.jour = k;
          D.flamme.force = lerp(0.5, 1, k) + 0.7 * Math.sin(k * PI) * (1 - k);
          musique = 0.4 * k;
        });
        son.phrase.pas();
        await flux.wait(0.6);
      },
    },
    {
      id: 'verrous',
      pose() {
        crochet.met(1.5);
        verrouG.met(1);
        verrouD.met(1);
        C.ouvre(1);
      },
      async joue() {
        large = VUES.tout;
        musique = 0.4;
        vue.va(VUES.porte, 0.9);
        ui.dit('machine', 3.4);
        actives(crochet, verrouG, verrouD);
        await attends(() => verrouG.x > 0.97 && verrouD.x > 0.97, {
          tot: 6,
          vue: () => VUES.porte,
          geste: () =>
            verrouG.x < 0.97 && !(verrouD.x > 0.97)
              ? surGlissiere(verrouG, [1, 0, 0], 0.42)
              : crochet.x < 0.95
                ? { p: arcCrochet(), d: 0.9 }
                : surGlissiere(verrouD, [-1, 0, 0], 0.42),
        });
        actives();
        await flux.wait(0.25);
        // la porte bascule, retenue par ses chaînes
        son.joue('grince', 0.5, 0.8);
        await flux.wait(0.35);
        son.joue('chaine', 0.7);
        vue.va(VUES.niche, 0.9);
        let a = 0,
          v = 0.25,
          n = 0;
        const fin = flux.every((dt) => {
          v += 5.2 * Math.sin((a * PI) / 2 + 0.06) * dt;
          a += v * dt;
          if (a >= 1) {
            a = 1;
            v *= -0.24;
            n++;
            if (n < 4) son.joue('lourd', [0.95, 0.35, 0.14][n - 1]!, 0.9 + n * 0.1);
            if (n === 1) {
              vue.tremble(0.9);
              for (const x of [-0.8, 0, 0.8]) D.etincelles.jette(V(x, 0.45, 2.55), 7, 0.5, 0.6, 0.3);
            }
          }
          C.ouvre(a);
        });
        await flux.until(() => n > 3);
        fin();
        C.ouvre(1);
        await flux.wait(0.3);
      },
    },
    {
      id: 'chouette',
      pose() {
        H.eveil = 1;
        C.poids.position.y = 1.33;
        perche(V(-1.4, HAUT, 0.85), -0.95);
      },
      async joue() {
        large = VUES.tout;
        H.eveil = 0;
        H.pose(V(0, 0.7, 0.7), 0.05);
        vue.va(VUES.niche, 0.7);
        actives(cordon);
        let n = 0,
          arme = true,
          x0 = 0;
        surCordon = (x) => {
          if (x > x0) rouage += (x - x0) * 1.9;
          x0 = x;
          C.poids.position.y = 0.58 + 0.25 * (n + (arme ? clamp(x) : 0));
          if (arme && x > 0.86) {
            arme = false;
            n++;
            son.joue('clac', 0.6, 0.9 + n * 0.12);
            son.lyre([-5, 0, 3][n - 1] ?? 5, 0.4);
            void flux.tween(0.5, (k) => (H.eveil = lerp((n - 1) * 0.3, n * 0.3, k)));
          } else if (!arme && x < 0.3) arme = true;
        };
        await attends(() => n >= 3, {
          tot: 5,
          vue: () => VUES.niche,
          geste: () => surGlissiere(cordon, [0, -1, 0], 0.36),
        });
        actives();
        surCordon = () => {};
        await flux.wait(0.25);
        await flux.tween(0.5, (k) => (H.eveil = lerp(0.9, 1, k)));
        H.cligne();
        await H.ebroue(flux);
        son.joue('hou', 0.6);
        son.phrase.bien();
        musique = 0.7;
        vue.va(VUES.tout, 0.9);
        void vole(V(0, 0.64, 2.2), 0, 0.3);
        void vole(V(-1.4, HAUT, 0.85), -0.95, 1.1);
        await flux.wait(1.3);
      },
    },
    {
      id: 'volet',
      pose() {
        const [petite, , grande] = C.roues as [Roue, Roue, Roue];
        posees[0] = grande;
        posees[1] = petite;
        surAxe(grande, 0);
        surAxe(petite, 1);
        monte = 1;
        C.volet(1);
      },
      async joue() {
        large = { ...VUES.tout, az: -0.75 };
        vue.va(VUES.gauche, 1);
        const [petite, , grande] = C.roues as [Roue, Roue, Roue],
          bon = () => posees[0] === grande && posees[1] === petite,
          tourne = (a: number) => surArc(C.volant.parent!, 0.3, C.volant.rotation.z + PI / 2, a, 0.1);
        actives(volant, ...roues);
        H.vise = C.volant.getWorldPosition(V());
        void vol.then(() => H.picore(flux, 2));
        // la manivelle tourne dans le vide : il manque des roues
        await attends(() => aVide > 1.2 || !!(posees[0] || posees[1]), {
          tot: 4,
          vue: () => VUES.gauche,
          geste: () => tourne(-PI),
        });
        // la grande en haut, la petite en bas ; une roue mal mise s'enlève d'abord
        await attends(bon, {
          tot: 12,
          vue: () => VUES.gauche,
          geste: () => {
            const i = posees[0] === grande ? 1 : 0,
              r = posees[i] ?? (i ? petite : grande),
              a = r.o.getWorldPosition(V());
            if (roues[C.roues.indexOf(r)]!.tenue) return null;
            H.vise = guide.cible = a;
            return { p: [a.clone(), posees[i] ? C.g.localToWorld(r.repos.p.clone()) : axeMonde(i)], d: 1 };
          },
        });
        actives(volant);
        son.phrase.bien();
        H.vise = C.volant.getWorldPosition(V());
        await attends(() => monte >= 1, {
          tot: 4,
          vue: () => VUES.gauche,
          geste: () => tourne(-PI * 1.6),
        });
        actives();
        H.vise = null;
        son.joue('clac', 0.7, 0.8);
        son.phrase.pas();
        await flux.wait(0.3);
      },
    },
    {
      id: 'eau',
      pose() {
        F.niveau = 1;
        F.fuite = 0;
        F.piece.visible = true;
        F.piece.position.copy(F.rebord);
        F.piece.rotation.set(0, 0, 0);
        pieceEn = 'rebord';
        feuille.met(1.2, -0.12);
        C.retourne(1);
      },
      async joue() {
        large = { ...VUES.tout, az: -0.75 };
        F.niveau = 0;
        F.fuite = 0.16;
        vue.va(VUES.fouille, 0.9);
        // la pièce est sous le croquis : la chouette gratte la feuille
        const cachette = V(-3.92, 0.035, 0.62);
        F.piece.visible = true;
        F.piece.position.copy(F.g.worldToLocal(cachette.clone()));
        F.piece.rotation.set(-PI / 2, 0, 0.4);
        pieceEn = 'cachee';
        actives(feuille);
        H.vise = cachette;
        void vole(V(-3.5, 0.02, -0.62), -0.33, 0.5).then(async () => {
          if (ou() === 'cachee') await H.picore(flux, 3);
        });
        const trouve = flux.every(() => {
          if (pieceEn !== 'cachee' || piece.actif) return;
          const q = D.feuille.worldToLocal(cachette.clone());
          if (Math.max(Math.abs(q.x) / 0.71, Math.abs(q.z) / 0.51) > 1.12) {
            piece.actif = true;
            son.joue('piece', 0.35, 1.3);
            D.etincelles.jette(cachette, 12, 0.3, 0.8, 0.12);
          }
        });
        await attends(() => pieceEn !== 'cachee' && pieceEn !== 'main', {
          tot: 7,
          vue: () => VUES.fouille,
          geste: () =>
            piece.actif
              ? { p: [F.monde(F.piece.position), F.monde(V(0.5, 1.5, 1)), F.monde(F.fente)], d: 1.1 }
              : { p: [feuille.centre(), feuille.centre().add(V(0.12, 0, 1.15))], d: 0.7 },
        });
        trouve();
        feuille.actif = false;
        plateau.actif = true;
        vue.va(VUES.eau, 0.9);
        void vole(V(-1.42, HAUT, 0.12), -1.45, 0.5);
        let essaye = false;
        const surveille = flux.every(() => {
          if (pieceEn === 'plateau') essaye = true;
          if (pieceEn !== 'plateau') F.poids = plateau.tenue ? 1 : 0;
          else if (plateau.tenue) F.poids = 1;
          H.vise = F.monde(essaye || plateau.tenue ? F.centre() : F.piece.position);
        });
        await attends(() => F.niveau > 0.985, {
          tot: 6,
          vue: () => VUES.eau,
          geste: () => {
            if (pieceEn === 'plateau' || pieceEn === 'vol') return null;
            if (!essaye) return { p: [F.monde(F.piece.position), F.monde(V(-0.7, 1.4, 0.4)), F.monde(F.fente)], d: 1 };
            // la pièce ne suffit pas : c'est le doigt qui doit peser
            return { p: [F.monde(F.centre())], tient: 2.2 };
          },
        });
        surveille();
        F.fuite = 0;
        F.niveau = 1;
        actives();
        H.vise = null;
        son.joue('clac', 0.9);
        son.phrase.bien();
        await flux.wait(0.45);
        F.poids = 0;
        if (ou() !== 'rebord') void auRebord(0.3, 0.1);
        // un ressort part vers l'avant : le dos de la porte se retourne
        large = VUES.cote;
        vue.va(VUES.cote, 1);
        void vole(V(1.35, HAUT, 0.95), 0.85, 0.7);
        await flux.wait(0.9);
        son.joue('grince', 0.35, 1.2);
        await flux.tween(1.1, (k) => {
          C.retourne(k);
          vRoue = 0.5;
        });
        son.joue('lourd', 0.5, 1.5);
        vue.tremble(0.4);
      },
    },
    {
      id: 'cadran',
      pose() {
        bagues.forEach((b, i) => b.met(i * PAS));
        C.garde.set(0.55, 0.55, 0.55);
      },
      async joue() {
        large = VUES.cote;
        musique = 0.55;
        bagues.forEach((b, i) => b.met([2, 4, 5][i]! * PAS));
        perche(V(1.35, HAUT, 0.95), 0.85);
        // le miroir renvoie la flamme sur le côté du coffre : des signes n'y paraissent que dans la lumière
        vue.va(VUES.miroir, 1);
        miroir.met(0, 0);
        H.vise = D.miroir.getWorldPosition(V());
        son.joue('flamme', 0.4, 1.3);
        void flux.tween(0.9, (k) => {
          tache.k = k;
          D.flamme.force = 1 + 0.6 * Math.sin(k * PI);
        });
        actives(miroir);
        const vus = [false, false, false],
          tenus = [0, 0, 0];
        const lit = flux.every((dt) => {
          C.signes.forEach((p, i) => {
            if (!vus[i]) {
              tenus[i] = recoit(p) > 0.55 ? tenus[i]! + dt : 0;
              if (tenus[i]! > 0.3) {
                vus[i] = true;
                son.lyre([12, 7, 3][i]!, 0.5);
                son.joue('tic', 0.4, 1.1);
                D.etincelles.jette(p, 10, 0.3, 0.5, 0.16);
              }
            }
            C.garde.setComponent(i, damp(C.garde.getComponent(i), vus[i] ? 0.55 : 0, 4, dt));
          });
          H.vise = tache.vers;
        });
        await attends(() => vus.every(Boolean), {
          tot: 5,
          vue: () => VUES.miroir,
          geste: () => {
            const i = vus.indexOf(false);
            return i < 0 ? null : { p: [miroir.point, C.signes[i]!.clone()], d: 0.9, tient: 0.45 };
          },
        });
        actives();
        son.phrase.pas();
        await flux.wait(0.5);
        vue.va(VUES.cadran, 1);
        // de loin, le cadran appelle : le toucher rapproche ; de près, ses bagues tournent
        const pres = flux.every(() => bagues.forEach((b) => (b.actif = b.tenue || vue.cadre === VUES.cadran)));
        const fini = () => bagues.every((b, i) => !b.tenue && juste(i));
        guide.propose({
          tot: 22,
          vue: () => VUES.cadran,
          geste: () => {
            const i = bagues.findIndex((_, j) => !juste(j));
            if (i < 0) return null;
            const d = wrapPi(i * PAS - bagues[i]!.x);
            return surArc(K.g, K.bagues[i]!.r, PI / 2 - d, d, 0.1);
          },
        });
        // sans progrès, la caméra recule d'elle-même pour remontrer les signes, qui luisent encore
        let t = 0,
          montre = 0;
        const rappel = flux.every((dt) => {
          H.vise = null;
          t = touche < 1 ? 0 : t + dt;
          if (t > 8 && montre < 3 && !guide.montre && vue.cadre === VUES.cadran) {
            montre++;
            t = 0;
            guide.contact();
            vue.va(VUES.cote, 0.8);
            void flux
              .wait(3.4)
              .then(() => !fini() && vue.cadre === VUES.cote && touche > 3 && vue.va(VUES.cadran, 0.8));
          }
        });
        await flux.until(fini);
        pres();
        rappel();
        lit();
        guide.retire();
        actives();
        H.vise = null;
        bagues.forEach((b, i) => b.met(i * PAS + Math.round((b.x - i * PAS) / TAU) * TAU));
        son.joue('gong', 0.9);
        vue.va(VUES.cadran, 0.6);
        const c = m.cadran;
        c.emissive.set(0xff9a30);
        c.emissiveMap = c.map;
        c.needsUpdate = true;
        void flux.tween(1.6, (k) => (tache.k = 1 - k));
        await flux.tween(0.7, (k) => (c.emissiveIntensity = 1.6 * Math.sin((k * PI) / 2)));
        void flux.tween(0.8, (k) => (c.emissiveIntensity = 1.6 - 1.35 * k));
        await flux.wait(0.3);
      },
    },
    {
      id: 'temple',
      pose() {
        demis.forEach((d) => d.met(1));
        temple_.met(1);
        Q.sort(1);
        Q.ecrans.forEach((o) => (o.visible = true));
        perche(Q.faitage, 0);
      },
      async joue() {
        large = VUES.temple;
        vue.va(VUES.dessus, 1);
        void vole(V(2.05, 0.02, 2.75), -0.5, 0.5);
        void flux.wait(4).then(() => cogne(2, 0.2)); // quelqu'un, au loin
        H.vise = V(0, 2.6, 0);
        await flux.wait(0.5);
        // les deux moitiés se décollent, une lueur passe entre elles : au doigt de les écarter
        son.joue('clac', 0.9, 0.7);
        son.joue('lourd', 0.6, 0.8);
        vue.tremble(0.5);
        demis.forEach((d) => d.met(0.05));
        const lueur = flux.every((_, t) => C.lueur(clamp(0.35 + demis[0]!.x + demis[1]!.x) * (1 - 0.8 * temple_.x), t));
        actives(...demis);
        await attends(() => demis.every((d) => d.x > 0.98 && !d.tenue), {
          tot: 4,
          vue: () => VUES.dessus,
          geste: () => {
            const i = demis[0]!.x > 0.98 ? 1 : 0,
              e = i ? 1 : -1,
              x = e * (0.4 + 1.2 * demis[i]!.x);
            return { p: [V(x, HAUT + 0.1, 0.4), V(x + e * 1.3, HAUT + 0.1, 0.4)], d: 0.8 };
          },
        });
        actives();
        // le faîte affleure : l'anneau d'or attend qu'on tire
        vue.va(VUES.monte, 1);
        musique = 1;
        son.joue('grince', 0.5, 0.7);
        await flux.tween(0.9, (k) => Q.sort(lerp(0.36, Q.affleure, k)));
        son.joue('bute', 0.7, 0.8);
        vue.tremble(0.4);
        actives(temple_);
        const bruit = flux.every((dt) => (gronde = damp(gronde, clamp(Math.abs(temple_.v) * 2.4, 0, 1), 9, dt)));
        await attends(() => temple_.x >= 1, {
          tot: 3.5,
          vue: () => VUES.monte,
          geste: () => {
            const a = Q.poignee.getWorldPosition(V()).add(V(0, 0.25, 0.9));
            return { p: [a, a.clone().add(V(0, Q.course * (1 - temple_.x) * 1.15, 0))], d: 0.9 };
          },
        });
        bruit();
        lueur();
        void flux.tween(1.2, (k) => C.lueur(0.2 * (1 - k), flux.time));
        gronde = 0;
        actives();
        Q.ecrans.forEach((o) => (o.visible = true));
        vue.tremble(1);
        son.joue('lourd', 1, 0.75);
        son.joue('gong', 0.6, 0.75);
        son.phrase.grand();
        D.etincelles.jette(V(0, HAUT + 0.1, 1), 40, 1.6, 1.2, 1.4);
        H.vise = null;
        void vole(Q.faitage, 0, 1.2).then(() => son.joue('hou', 0.5));
        await flux.wait(1.2);
      },
    },
    {
      id: 'feu',
      pose() {
        Q.etat({ allume: true });
        perche(V(-1.25, C.noir.position.y + 0.05, -1.24), PI - 0.3);
      },
      async joue() {
        large = VUES.temple;
        musique = 0.7;
        vue.va(VUES.feu, 0.9);
        actives(flamme);
        void flux.wait(2.5).then(() => cogne(3, 0.3));
        H.vise = D.flamme.getWorldPosition(V());
        await attends(() => Q.allume, {
          tot: 6,
          vue: () => VUES.feu,
          geste: () => {
            const a = D.flamme.getWorldPosition(V());
            return {
              p: [
                a,
                a
                  .clone()
                  .lerp(Q.autel, 0.5)
                  .add(V(0.3, 0.4, 0.3)),
                Q.autel.clone(),
              ],
              d: 1.3,
            };
          },
        });
        actives();
        H.vise = null;
        vue.va(VUES.portes, 0.8);
        son.phrase.pas();
        await flux.wait(1.1);
        // les portes frémissent, sans céder ; dehors, on frappe
        for (let i = 0; i < 2; i++) {
          Q.fremit();
          son.joue('bute', 0.9, 0.8);
          vue.tremble(0.35);
          await flux.wait(0.45);
        }
        son.phrase.doute();
        void cogne(3, 0.5);
        void vole(V(-1.25, C.noir.position.y + 0.05, -1.24), PI - 0.3, 0.7).then(() => son.joue('hou', 0.45));
        vue.va(VUES.arriere, 1.3);
        await flux.wait(0.5);
      },
    },
    {
      id: 'chaine',
      pose() {
        Q.etat({ allume: true, ouvert: true, eau: 1, lie: true, porte: 1 });
        robinet.met(PI / 2);
      },
      async joue() {
        large = { ...VUES.temple, az: PI - 0.5 };
        vue.va(VUES.arriere, 1);
        // deux gestes, dans l'ordre qu'on veut : l'eau dans le seau, le seau au bout de la chaîne
        actives(lien, robinet);
        const suit = flux.every(() => {
          if (Q.ouvert) robinet.actif = false;
          H.vise = (Q.ouvert ? Q.crochet : Q.robinet).getWorldPosition(V());
        });
        await attends(() => Q.lie && Q.ouvert && !robinet.tenue, {
          tot: 6,
          vue: () => VUES.arriere,
          geste: () =>
            Q.ouvert
              ? { p: [Q.crochet.getWorldPosition(V()), Q.anneau()], d: 0.9 }
              : surArc(Q.robinet.parent!, 0.12, 0, PI / 2, 0, Q.robinet.position),
        });
        suit();
        actives();
        son.phrase.bien();
        H.vise = null;
        await flux.until(() => Q.porte > 0.02);
        son.joue('chaine', 0.8, 0.8);
        void flux.wait(1.6).then(() => cogne(6, 0.75));
        await flux.wait(0.45);
        large = VUES.temple;
        vue.va(VUES.portes, 1);
        musique = 1;
        son.joue('grince', 0.6, 0.75);
        void vole(V(0.5, HAUT + 0.88, 0.7), -0.35, 1.9);
        await flux.until(() => Q.porte > 0.6);
        son.phrase.grand();
        await flux.until(() => Q.porte > 0.985);
        son.joue('lourd', 0.6, 1.1);
        await flux.wait(0.6);
      },
    },
    {
      id: 'fin',
      pose() {},
      async joue() {
        H.vise = null;
        await flux.wait(0.3);
        son.joue('hou', 0.6);
        await H.saute(flux, 2);
        vue.va({ ...VUES.portes, c: [0, 3.62, 0.3], l: 1.5, h: 1.7 }, 1.2);
        doigt.bloque = true;
        const e = flux.every(() => H.g.scale.setScalar(clamp(0.35 + H.g.position.z * 0.93, 0.35, 1)));
        await vole(V(0, HAUT + 0.86, 0.02), PI, 0.35);
        e();
        H.g.visible = false;
        Q.vue.material.map = passage[1]!; // elle est de l'autre côté
        son.lyre(17, 0.5);
        void cogne(5, 1);
        vue.va(VUES.seuil, 1.5);
        await flux.wait(1.1);
        await flux.tween(1.6, (k) => ui.voile(k));
        partie.efface();
        ui.fin(true);
      },
    },
  ];
  const arcCrochet = () =>
    Array.from({ length: 8 }, (_, i) => {
      const a = 0.08 + (i / 7) * 1.5;
      return C.crochet.parent!.localToWorld(
        V(C.crochet.position.x + Math.cos(a) * 0.34, C.crochet.position.y + Math.sin(a) * 0.34, 0.2),
      );
    });

  // ————————————————————————————————————————————— chaque image
  const regard = V();
  let gx = 0,
    gy = 0;
  const avance = (dt: number) => {
    touche += dt;
    if (doigt.pose) touche = 0;
    vFrotte = damp(vFrotte, 0, 14, dt);
    vRoue = damp(vRoue, 0, 10, dt);
    if (elan > 0.001) {
      rouage += elan * 3 * dt;
      elan = damp(elan, 0, 3, dt);
    }
    C.engrene(rouage);
    doigt.avance(dt);
    if (hoquet > 0) {
      hoquet = Math.max(0, hoquet - dt * 3);
      if (!crochet.tenue) C.crochet.rotation.z = crochet.x + 0.12 * hoquet * Math.sin(hoquet * 22);
    }
    flux.tick(dt);
    D.avance(dt, vue.camera);
    C.phare(D.faisceau);
    F.avance(dt);
    Q.avance(dt);
    flammeche.avance(dt);
    embruns.avance(dt, 3.2, 1.7);
    if (F.coule > 0.5 && Math.random() < dt * 30)
      embruns.jette(F.monde(V(0.015, 0.58 + F.niveau * 0.3, 0.08)), 1, 0.22, 0.5, 0.03);
    // la machine et la chouette regardent le doigt
    const actif = touche < 2.5 && doigt.x >= 0;
    gx = damp(gx, actif ? (doigt.x / vue.w) * 2 - 1 : Math.sin(flux.time * 0.5) * 0.5, 6, dt);
    gy = damp(gy, actif ? 1 - (doigt.y / vue.h) * 2 : 0, 6, dt);
    C.regarde(gx * 1.4, gy * 1.4, 1 - Math.exp(-12 * dt));
    if (touche < 1.2 && doigt.x >= 0) {
      const r = vue.rayon(doigt.x, doigt.y).ray;
      H.doigt = r.at(vue.camera.position.distanceTo(H.g.position) * 0.86, regard);
    } else H.doigt = guide.cible;
    H.avance(dt, vue.camera.position);
    guide.avance(dt, doigt.pose);
    vue.avance(dt);
    // sons qui durent
    son.continu('frotte', clamp(vFrotte, 0, 0.5) * 0.7, 1500 + vFrotte * 1800, 1.6);
    son.continu('roue', clamp(vRoue, 0, 0.8) * 0.4, 700, 2.2);
    son.continu('gronde', gronde * 0.9, 120, 0.7, 'souffle', 'lowpass');
    son.continu('eau', F.coule * 0.5 + (Q.allume && Q.eau < 1 && Q.eau > 0 ? 0.3 : 0), 1500, 0.4, 'eau', 'lowpass');
    son.continu('feu', (Q.feu.force * 0.5 + D.flamme.force * 0.12) * 0.7, 2600, 0.5, 'feu', 'lowpass');
    son.continu('mer', 0.05 + 0.035 * Math.sin(flux.time * 0.55), 420, 0.6, 'souffle', 'lowpass');
    son.musique(dt, musique);
  };
  const depart = async (n: number) => {
    F.piece.visible = false;
    bagues.forEach((b, i) => b.met([2, 4, 5][i]! * PAS));
    H.pose(V(0, 0.7, 0.7), 0.05);
    for (let i = 0; i < n; i++) etapes[i]!.pose();
    if (n) {
      D.flamme.force = 1;
      vue.pose(VUES.tout);
      musique = 0.4;
    }
    for (let i = n; i < etapes.length; i++) {
      const e = etapes[i]!;
      // la première étape jouée pose elle-même la chouette ; ensuite, elle vole d'un endroit à l'autre
      enJeu = i > n;
      etape = e.id;
      if (e.id !== 'fin') partie.ecrit(e.id);
      await e.joue();
      e.pose();
    }
    partie.efface();
  };
  return {
    flux,
    doigt,
    guide,
    vue,
    noms: etapes.map((e) => e.id),
    get etape() {
      return etape;
    },
    get large() {
      return large;
    },
    recule,
    depart,
    avance,
    /** Pour les essais. */
    _: {
      D,
      C,
      H,
      F,
      K,
      Q,
      bagues,
      piece,
      plateau,
      volant,
      cordon,
      verrouG,
      verrouD,
      crochet,
      flamme,
      lien,
      feuille,
      miroir,
      robinet,
      demis,
      temple_,
      posees,
      easeInOut,
    },
  };
}
export type Chapitre = ReturnType<typeof chapitre>;
