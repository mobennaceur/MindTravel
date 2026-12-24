/* Premier chapitre : la machine d'Héron. Chaque étape sait se jouer, et sait se poser déjà faite, pour reprendre plus tard. */
import * as T from 'three';
import { clamp, damp, easeInOut, lerp, smooth, TAU, wrapPi } from '../moteur/calcul.ts';
import { Flow } from '../moteur/flux.ts';
import { Appui, Doigt, Glissiere, Objet, Rotor, type Piece } from '../moteur/doigt.ts';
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
  gauche: { c: [-1.95, 1.0, 0.24], l: 3, h: 3.7, az: -1.4, el: 0.27, daz: 0.7, el1: 0.9 },
  eau: { c: [-1.5, 1.48, -0.16], l: 2.0, h: 2.0, az: -1.5, el: 0.1, daz: 0.5, el1: 0.6 },
  cote: { c: [0.42, 1.18, 0.85], l: 4.8, h: 4.2, az: 0.78, el: 0.36 },
  cadran: { c: [0, 0.72, 1.95], l: 1.62, h: 1.9, az: 0, el: 0.98, daz: 0.6, el0: 0.6, el1: 1.3 },
  droite: { c: [1.7, 1.3, 0], l: 2.9, h: 2.5, az: 1.5, el: 0.14, daz: 0.7 },
  temple: { c: [0.1, 2.85, 0.2], l: 4.9, h: 5.7, az: 0.3, el: 0.2 },
  feu: { c: [1.05, 2.3, 0.9], l: 5.3, h: 6, az: 0.14, el: 0.24 },
  arriere: { c: [0.04, 2.93, -0.6], l: 2.0, h: 1.75, az: PI, el: 0.09, daz: 0.6, el1: 0.6 },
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
  const TOURS = 1.5 * TAU;
  let monte = 0,
    cranV = 0,
    montee: (typeof C.roues)[number] | null = null, // roue posée sur l'axe
    aVide = 0;
  const volant = new Rotor(
    C.volant,
    {
      axe: [0, 0, 1],
      bouge: (() => {
        let x0 = 0;
        return (x: number, v: number) => {
          const d = x - x0;
          x0 = x;
          C.pignon.rotation.z = x;
          if (montee) {
            // les dents s'engrènent : chacune tourne à l'envers de sa voisine
            montee.o.rotateZ((-d * 16) / 15);
            C.entraine.rotation.z += (d * 16) / 12;
            monte = Math.min(1, monte + Math.min(Math.abs(d), 0.6) / TOURS);
            C.volet(monte);
          } else aVide += Math.abs(d);
          vRoue = Math.max(vRoue, Math.abs(v) * 0.05);
          const n = Math.floor(x / 0.24);
          if (n !== cranV) {
            cranV = n;
            son.joue('cran', montee ? 0.45 : 0.2, montee ? 0.8 + monte * 0.4 : 1.7);
          }
        };
      })(),
    },
    C.volant.children.at(-1)!,
  );
  // la pièce et le plateau
  let pieceEn: 'nulle' | 'rebord' | 'main' | 'plateau' | 'vol' = 'nulle';
  const piece = new Objet(F.piece, F.piece.children.at(-1)!),
    plateau = new Appui(
      F.plateau,
      (bas) => {
        if (bas) son.joue('bute', 0.45, 1.25);
      },
      F.cibleplateau,
    );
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
  // les roues de la table
  const AXE = V(0, 0.92, 0.03),
    axeMonde = () => C.train.localToWorld(AXE.clone());
  const surAxe = (r: (typeof C.roues)[number]) => {
    r.o.position.copy(C.g.worldToLocal(axeMonde()));
    r.o.quaternion.copy(C.train.quaternion);
  };
  const auSol = async (r: (typeof C.roues)[number], d = 0.45) => {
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
  const roues = C.roues.map((r, i) => {
    const o = new Objet(r.o, r.o.children.at(-1)!);
    o.leve = 30;
    o.touchee = () => son.joue('anneau', 0.2, 1.7 - r.r * 2);
    o.bouge = () => r.o.quaternion.slerp(C.train.quaternion, 0.2);
    o.tombe = () => void auSol(r);
    o.buts = [
      {
        p: axeMonde,
        rayon: 60,
        ok: () => !montee,
        pose: async () => {
          for (const x of roues) x.actif = false;
          surAxe(r);
          if (i === 1) {
            montee = r;
            son.joue('clac', 0.8);
            son.phrase.pas();
            D.etincelles.jette(axeMonde(), 14, 0.4, 0.7, 0.2);
            return;
          }
          // trop petite, elle ne touche rien ; trop grande, elle cogne ses voisines
          son.joue('bute', 0.7, i ? 0.8 : 1.4);
          await flux.tween(0.5, (k) => {
            surAxe(r);
            r.o.position.y += (i ? 0.05 : 0.012) * Math.sin(k * PI * 5) * (1 - k);
          });
          son.phrase.doute();
          await auSol(r, 0.5);
          for (const x of roues) x.actif = etape === 'volet' && !montee;
        },
      },
    ];
    return o;
  });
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
  const HAUT = 2.515;
  const vole = async (p: T.Vector3, cap: number, haut?: number) => H.va(flux, p, cap, haut);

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
        H.pose(V(-1.4, HAUT, 0.85), -0.95);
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
        await flux.wait(0.5);
        await flux.tween(0.9, (k) => (H.eveil = lerp(0.9, 1, k)));
        await flux.wait(0.35);
        H.cligne();
        await flux.wait(0.55);
        await H.toupie(flux);
        H.incline(0.4);
        await flux.wait(0.55);
        H.incline(-0.3);
        await flux.wait(0.5);
        H.incline(0);
        await H.ebroue(flux);
        son.joue('hou', 0.6);
        son.phrase.bien();
        await flux.wait(0.8);
        vue.va(VUES.tout, 0.9);
        musique = 0.7;
        await vole(V(0, 0.64, 2.2), 0, 0.3);
        await flux.wait(0.35);
        await vole(V(0.1, HAUT, 0.9), 0.3, 1.1);
        await H.saute(flux, 2);
        await flux.wait(0.25);
      },
    },
    {
      id: 'volet',
      pose() {
        montee = C.roues[1]!;
        surAxe(montee);
        monte = 1;
        C.volet(1);
      },
      async joue() {
        large = { ...VUES.tout, az: -0.75 };
        const vol = vole(V(-1.4, HAUT, 0.85), -0.95, 0.6);
        vue.va(VUES.gauche, 1);
        await vol;
        actives(volant, ...roues);
        H.vise = C.volant.getWorldPosition(V());
        await H.picore(flux, 3);
        // la manivelle tourne dans le vide : il manque une roue
        await attends(() => !!montee, {
          tot: 6,
          vue: () => VUES.gauche,
          geste: () => {
            if (aVide < 1.2) return surArc(C.volant.parent!, 0.3, C.volant.rotation.z + PI / 2, -PI, 0.1);
            const r = C.roues[1]!;
            H.vise = guide.cible = r.o.getWorldPosition(V());
            return { p: [guide.cible.clone(), axeMonde()], d: 1 };
          },
        });
        actives(volant);
        await flux.wait(0.3);
        await attends(() => monte >= 1, {
          tot: 5,
          vue: () => VUES.gauche,
          geste: () => surArc(C.volant.parent!, 0.3, C.volant.rotation.z + PI / 2, -PI * 1.6, 0.1),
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
        pieceEn = 'rebord';
        C.retourne(1);
      },
      async joue() {
        large = { ...VUES.tout, az: -0.75 };
        F.niveau = 0;
        F.fuite = 0.16;
        vue.va(VUES.eau, 0.8);
        await flux.wait(0.3);
        await vole(V(-1.42, HAUT, 0.12), -1.45, 0.35);
        // elle lâche une pièce
        await H.picore(flux, 1);
        F.piece.visible = true;
        F.piece.position.copy(F.g.worldToLocal(V(-1.8, 2.8, -0.1)));
        actives(piece, plateau);
        await auRebord(0.5, 0.05);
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
        await flux.wait(0.5);
        F.poids = 0;
        if (pieceEn !== 'rebord') void auRebord(0.3, 0.1);
        await flux.wait(0.5);
        // un ressort part vers l'avant : le dos de la porte se retourne
        large = VUES.cote;
        vue.va(VUES.cote, 1);
        void vole(V(1.35, HAUT, 0.95), 0.85, 0.7);
        await flux.wait(1.5);
        son.joue('grince', 0.35, 1.2);
        await flux.tween(1.3, (k) => {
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
      },
      async joue() {
        large = VUES.cote;
        musique = 0.55;
        bagues.forEach((b, i) => b.met([2, 4, 5][i]! * PAS));
        if (H.g.position.x < 1) H.pose(V(1.35, HAUT, 0.95), 0.85);
        vue.va(VUES.cote, 0.8);
        // le faisceau du phare passe : les cercles du côté s'allument
        D.periode = 7;
        D.clarte = 1.25;
        D.phase = 0.9;
        let vus = 0,
          avant = 0;
        const phare = flux.every(() => {
          if (D.faisceau > 0.5 && avant <= 0.5) {
            vus++;
            son.joue('tic', 0.2, 0.75);
            son.lyre(12, 0.12);
          }
          avant = D.faisceau;
          H.vise = D.faisceau > 0.12 ? V(3.2, 1.6, 0.6) : null;
        });
        // de loin, le cadran appelle : le toucher rapproche ; de près, ses bagues tournent
        const pres = flux.every(() => bagues.forEach((b) => (b.actif = b.tenue || vue.cadre === VUES.cadran)));
        const fini = () => bagues.every((b, i) => !b.tenue && juste(i));
        guide.propose({
          tot: 26,
          vue: () => VUES.cadran,
          geste: () => {
            const i = bagues.findIndex((_, j) => !juste(j));
            if (i < 0) return null;
            const d = wrapPi(i * PAS - bagues[i]!.x);
            return surArc(K.g, K.bagues[i]!.r, PI / 2 - d, d, 0.1);
          },
        });
        await flux.until(() => vus > 0 || fini());
        await flux.wait(2.2);
        await flux.until(() => !doigt.pose);
        if (!fini()) vue.va(VUES.cadran, 0.9);
        // sans progrès, la caméra recule d'elle-même pour remontrer le côté au passage de la lumière
        let t = 0,
          montre = 0;
        const rappel = flux.every((dt) => {
          t = touche < 1 ? 0 : t + dt;
          if (t > 9 && montre < 2 && !guide.montre && D.phase > 0.88 && vue.cadre === VUES.cadran) {
            montre++;
            t = 0;
            guide.contact();
            vue.va(VUES.cote, 0.8);
            void flux
              .wait(4.6)
              .then(() => !fini() && vue.cadre === VUES.cote && touche > 3 && vue.va(VUES.cadran, 0.8));
          }
        });
        await flux.until(fini);
        pres();
        rappel();
        phare();
        D.periode = 13;
        D.clarte = 0.42;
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
        await flux.tween(0.9, (k) => (c.emissiveIntensity = 1.6 * Math.sin((k * PI) / 2)));
        await flux.tween(0.8, (k) => (c.emissiveIntensity = 1.6 - 1.35 * k));
      },
    },
    {
      id: 'temple',
      pose() {
        C.couvercle(1);
        Q.sort(1);
        Q.ecrans.forEach((o) => (o.visible = true));
        H.pose(Q.faitage, 0);
      },
      async joue() {
        large = VUES.temple;
        vue.va({ ...VUES.temple, c: [0.15, 2.3, 0.3] }, 1.3);
        await vole(V(2.05, 0.02, 2.75), -0.5, 0.5);
        H.vise = V(0, 3.2, 0);
        gronde = 0.6;
        vue.tremble(0.7);
        son.joue('lourd', 0.8, 0.8);
        await flux.wait(0.5);
        son.joue('grince', 0.5, 0.7);
        const fumee = flux.every((dt) => {
          vue.tremble(0.3);
          if (Math.random() < dt * 26)
            D.etincelles.jette(V((Math.random() - 0.5) * 2.4, HAUT, (Math.random() - 0.5) * 2), 1, 0.6, 1.1, 0.3);
        });
        await flux.tween(1.9, (k) => C.couvercle(k));
        son.joue('bute', 0.9, 0.7);
        gronde = 1;
        musique = 1;
        son.phrase.grand();
        void flux.wait(2).then(() => son.phrase.grand());
        await flux.tween(
          4.4,
          (k) => Q.sort(k),
          (k) => 1 - (1 - k) ** 2.2,
        );
        fumee();
        gronde = 0;
        Q.sort(1);
        Q.ecrans.forEach((o) => (o.visible = true));
        vue.tremble(1);
        son.joue('lourd', 1, 0.75);
        son.joue('gong', 0.6, 0.75);
        D.etincelles.jette(V(0, HAUT + 0.1, 1), 40, 1.6, 1.2, 1.4);
        H.vise = null;
        await flux.wait(0.7);
        await vole(Q.faitage, 0, 1.2);
        await H.saute(flux, 1);
        son.joue('hou', 0.5);
      },
    },
    {
      id: 'feu',
      pose() {
        Q.etat({ allume: true, eau: 1 });
        H.pose(V(-1.25, C.noir.position.y + 0.05, -1.24), PI - 0.3);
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
        vue.va(VUES.portes, 1);
        son.phrase.pas();
        await flux.wait(1.7);
        // les portes frémissent, sans céder
        for (let i = 0; i < 2; i++) {
          Q.fremit();
          son.joue('bute', 0.9, 0.8);
          vue.tremble(0.35);
          await flux.wait(0.55);
        }
        son.phrase.doute();
        H.incline(0.45);
        await cogne(3, 0.5);
        await flux.wait(0.3);
        H.incline(0);
        const vol = vole(V(-1.25, C.noir.position.y + 0.05, -1.24), PI - 0.3, 0.7);
        vue.va(VUES.arriere, 1.5);
        await vol;
        son.joue('hou', 0.45);
      },
    },
    {
      id: 'chaine',
      pose() {
        Q.etat({ allume: true, eau: 1, lie: true, porte: 1 });
      },
      async joue() {
        large = { ...VUES.temple, az: PI - 0.5 };
        vue.va(VUES.arriere, 1);
        actives(lien);
        H.vise = Q.crochet.getWorldPosition(V());
        await attends(() => Q.lie, {
          tot: 6,
          vue: () => VUES.arriere,
          geste: () => ({ p: [Q.crochet.getWorldPosition(V()), Q.anneau()], d: 0.9 }),
        });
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
    _: { D, C, H, F, K, Q, bagues, piece, plateau, volant, cordon, verrouG, verrouD, crochet, flamme, lien, easeInOut },
  };
}
export type Chapitre = ReturnType<typeof chapitre>;
