/* Le monde d'un niveau : le sol, les murs, les décors, ce qui bloque et ce qui se casse. Rien ici ne décide du jeu. */
import * as T from 'three';
import { hasard } from '../moteur/calcul.ts';
import { Etendue } from '../moteur/eau.ts';
import { Lot } from '../moteur/lot.ts';
import { lumiere, matiere } from '../moteur/matiere.ts';
import { PAR_METRE, Tapis } from '../moteur/tapis.ts';
import { pave } from './mosaiques.ts';
import type { Ere, Niveau } from './niveaux.ts';

type Pose = {
  n: string | Record<Ere, string>;
  r?: number;
  carre?: number;
  casse?: boolean;
  vent?: boolean;
  e?: number;
};
/** Les lettres du plan. r : rayon qui bloque ; carre : demi-côté qui bloque. */
const LETTRES: Record<string, Pose> = {
  P: { n: 'palmier', r: 0.32, vent: true, e: 1.05 },
  Y: { n: 'cypres', r: 0.42, vent: true },
  b: { n: 'buisson', r: 0.62, vent: true },
  C: { n: { carthage: 'colonne', pompei: 'colonne-rouge' }, r: 0.4 },
  a: { n: 'amphore', r: 0.32, casse: true },
  x: { n: 'caisse', r: 0.46, casse: true },
  E: { n: 'etal', r: 0.95 },
  M: { n: 'maison', carre: 1.5 },
  L: { n: 'loge', carre: 1.5 },
  I: { n: 'insula', carre: 1.5 },
  F: { n: 'fontaine', r: 0.9 },
  R: { n: 'four', r: 1.05 },
  B: { n: 'brasero', r: 0.34 },
  c: { n: 'cuve', r: 0.74 },
  u: { n: 'meule', r: 0.68 },
  o: { n: 'borne', r: 0.25 },
  A: { n: 'arche' },
};
export type Obstacle = { x: number; z: number; r: number };
export type Fragile = Obstacle & { nom: string; ry: number; intact: boolean };
type Suiveur = { cases: number[]; zone: number[]; vif: boolean };

export const AMBIANCES: Record<
  Ere,
  { soleil: number[]; ciel: number[]; sol: number[]; dir: [number, number, number]; brume: string; fond: string }
> = {
  carthage: {
    soleil: [1.08, 0.94, 0.74],
    ciel: [0.56, 0.66, 0.86],
    sol: [0.44, 0.33, 0.34],
    dir: [-0.5, 0.8, 0.34],
    brume: '#1c8fa8',
    fond: '#0f6f8c',
  },
  pompei: {
    soleil: [1.16, 0.84, 0.6],
    ciel: [0.6, 0.58, 0.8],
    sol: [0.46, 0.3, 0.3],
    dir: [0.52, 0.74, 0.4],
    brume: '#4d3a4a',
    fond: '#2c2230',
  },
};

/** Le sol d'un plan, tesselle par tesselle. Les coins sont adoucis. */
export function solDe(p: string[]) {
  const P = PAR_METRE,
    plein = (x: number, z: number) => (p[z]?.[x] ?? ' ') !== ' ';
  return (a: number, b: number) => {
    const x = Math.floor(a / P),
      z = Math.floor(b / P),
      dx = a % P === 0 ? -1 : a % P === P - 1 ? 1 : 0,
      dz = b % P === 0 ? -1 : b % P === P - 1 ? 1 : 0;
    if (!dx || !dz) return plein(x, z);
    return plein(x, z) ? plein(x + dx, z) || plein(x, z + dz) : plein(x + dx, z) && plein(x, z + dz);
  };
}

export class Monde {
  readonly groupe = new T.Group();
  readonly L: number;
  readonly H: number;
  readonly tapis: Tapis;
  readonly etendue: Etendue;
  /** Par tesselle : 1 si l'on peut y marcher. */
  readonly libre: Uint8Array;
  readonly obstacles: Obstacle[] = [];
  readonly fragiles: Fragile[] = [];
  readonly points: { c: string; x: number; z: number }[] = [];
  readonly teintes: Uint8Array;
  private grille: Obstacle[][];
  private suiveurs: Suiveur[] = [];
  private lots: Lot[] = [];
  private lotF: Record<string, Lot> = {};
  private quand = 0;
  herse: { x: number; z: number; o: T.Object3D; ouverte: number } | null = null;
  treuil: { x: number; z: number; o: T.Object3D } | null = null;

  constructor(
    readonly n: Niveau,
    vivant = false,
  ) {
    const p = n.plan,
      H = (this.H = p.length),
      L = (this.L = p[0].length),
      P = PAR_METRE,
      w = L * P,
      h = H * P,
      en = (x: number, z: number) => (x < 0 || z < 0 || x >= L || z >= H ? ' ' : p[z][x]),
      sol = solDe(p),
      solOk = (a: number, b: number) => a >= 0 && b >= 0 && a < w && b < h && sol(a, b);
    this.teintes = pave(n.dessin, L, H, solOk);
    this.tapis = new Tapis(L, H, sol, this.teintes, vivant);
    this.groupe.add(this.tapis.groupe);
    this.libre = new Uint8Array(w * h);
    for (let b = 0; b < h; b++)
      for (let a = 0; a < w; a++)
        this.libre[b * w + a] = sol(a, b) && en(Math.floor(a / P), Math.floor(b / P)) !== '#' ? 1 : 0;
    this.grille = Array.from({ length: L * H }, () => []);
    const h1 = hasard(L * 31 + H),
      listes: Record<string, { x: number; z: number; ry: number; e: number; d: number }[]> = {},
      pose = (nom: string, x: number, z: number, ry: number, e: number, d = 0) =>
        (listes[nom] ??= []).push({ x, z, ry, e, d });
    for (let z = 0; z < H; z++)
      for (let x = 0; x < L; x++) {
        const c = p[z][x],
          l = LETTRES[c],
          cx = x + 0.5,
          cz = z + 0.5;
        if (c === ' ' || c === '.' || c === '#') continue;
        if (!l) {
          this.points.push({ c, x: cx, z: cz });
          continue;
        }
        const nom = typeof l.n === 'string' ? l.n : l.n[n.ere],
          tour = l.carre || c === 'A' || c === 'E' || c === 'F' || c === 'R' ? 0 : h1() * 6.28;
        if (l.casse) {
          const f = { x: cx + (h1() - 0.5) * 0.3, z: cz + (h1() - 0.5) * 0.3, r: l.r!, nom, ry: tour, intact: true };
          this.fragiles.push(f);
          this.bloque(f);
          continue;
        }
        pose(nom, cx, cz, tour, (l.e ?? 1) * (l.carre ? 1 : 0.94 + h1() * 0.14));
        if (l.r) this.bloque({ x: cx, z: cz, r: l.r });
        if (c === 'A') for (const s of [-1.95, 1.95]) this.bloque({ x: cx + s, z: cz, r: 0.62 });
        if (l.carre) {
          const A = Math.round((cx - l.carre) * P),
            B = Math.round((cz - l.carre) * P),
            k = Math.round(l.carre * 2 * P);
          for (let b = B; b < B + k; b++)
            for (let a = A; a < A + k; a++) if (a >= 0 && b >= 0 && a < w && b < h) this.libre[b * w + a] = 0;
          this.suis_(cx, cz, 1.5, 1.5, 1.7);
        }
      }
    for (const [nom, x, z, a] of n.autour) {
      pose(nom, x, z, (a * Math.PI) / 180, 1, -1);
      this.suis_(x, z, 0.3, 0.3, 6.5);
    }
    for (const [nom, l] of Object.entries(listes)) {
      const flotte = nom === 'navire',
        k = new Lot(nom, l.length, {
          pose: true,
          defs: ['palmier', 'cypres', 'buisson', 'brasero', 'tour', 'navire'].includes(nom) ? { VENT: '' } : {},
        });
      for (const q of l)
        k.met(
          q.x,
          flotte ? -0.72 : q.d < 0 ? (n.ere === 'pompei' ? -0.3 : -0.5) : 0,
          q.z,
          q.ry,
          q.e,
          q.e,
          0.94 + h1() * 0.1,
          h1() * 0.12,
          -1,
        );
      this.lots.push(k.fixe());
      this.groupe.add(k.o);
    }
    for (const nom of new Set(this.fragiles.map((f) => f.nom))) {
      const k = (this.lotF[nom] = new Lot(nom, this.fragiles.length, { pose: true }));
      this.groupe.add(k.o);
    }
    this.poseFragiles();
    this.bords(sol, solOk, w, h);
    this.etendue = new Etendue(n.ere === 'carthage' ? 'mer' : 'cendre', L, H, (x, z) =>
      solOk(Math.floor(x * P), Math.floor(z * P)),
    );
    this.groupe.add(this.etendue.o);
    const D = this.points.find((q) => q.c === 'D');
    if (D) {
      const g = new Lot('herse', 1, { pose: true });
      g.met(0, 0, 0, 0, 1, 1, 1, 0, -1);
      g.fin();
      g.o.position.set(D.x, 0, D.z);
      const m = new Lot('pilier', 2, { pose: true });
      for (const s of [-2, 2]) {
        m.met(D.x + s, 0, D.z, 0, 1, 1, 1, 0, -1);
        this.bloque({ x: D.x + s, z: D.z, r: 0.52 });
      }
      this.lots.push(g, m.fixe());
      this.groupe.add(g.o, m.o);
      this.herse = { x: D.x, z: D.z, o: g.o, ouverte: 0 };
      this.barre(true);
    }
    const K = this.points.find((q) => q.c === 'K');
    if (K) {
      const g = new Lot('cabestan', 1, { pose: true });
      g.met(0, 0, 0, 0, 1, 1, 1, 0, -1);
      g.fin();
      g.o.position.set(K.x, 0, K.z);
      this.lots.push(g);
      this.groupe.add(g.o);
      this.treuil = { x: K.x, z: K.z, o: g.o };
      this.bloque({ x: K.x, z: K.z, r: 0.62 });
    }
  }
  /** Règle la lumière sur cette époque. */
  sert(scene: T.Scene) {
    const a = AMBIANCES[this.n.ere];
    this.tapis.sert();
    lumiere.soleil.value.set(...a.dir).normalize();
    lumiere.soleilCol.value.setRGB(...(a.soleil as [number, number, number]));
    lumiere.ciel.value.setRGB(...(a.ciel as [number, number, number]));
    lumiere.sol.value.setRGB(...(a.sol as [number, number, number]));
    lumiere.brume.value.set(a.brume);
    scene.background = new T.Color(a.fond);
  }
  /** Par mètre : 1 si l'on peut passer. Sert au chemin des Ternes et à la flèche. */
  private passages = new Uint8Array(0);
  refais() {
    const { L, H } = this,
      P = PAR_METRE;
    this.passages = new Uint8Array(L * H);
    for (let z = 0; z < H; z++)
      for (let x = 0; x < L; x++) {
        let ok = true;
        for (let b = 0; b < P && ok; b++)
          for (let a = 0; a < P; a++) if (!this.libre[(z * P + b) * L * P + x * P + a]) ok = false;
        if (ok)
          for (const o of this.grille[z * L + x])
            if (o.r > 0.28 && Math.hypot(o.x - x - 0.5, o.z - z - 0.5) < o.r + 0.22) ok = false;
        this.passages[z * L + x] = ok ? 1 : 0;
      }
  }
  passe(x: number, z: number) {
    return this.passages[z * this.L + x] > 0;
  }
  /** Un mur arrête les tirs et la vue ; le vide et la mer, non. */
  mur(x: number, z: number) {
    const i = this.tapis.i(x, z);
    return i >= 0 && this.tapis.etat[i + 3] > 0 && !this.libre[i / 4];
  }
  bloque(o: Obstacle) {
    this.obstacles.push(o);
    for (let z = Math.floor(o.z - o.r - 1); z <= o.z + o.r + 1; z++)
      for (let x = Math.floor(o.x - o.r - 1); x <= o.x + o.r + 1; x++)
        if (x >= 0 && z >= 0 && x < this.L && z < this.H) this.grille[z * this.L + x].push(o);
  }
  debloque(o: Obstacle) {
    for (const g of this.grille) {
      const i = g.indexOf(o);
      if (i >= 0) g.splice(i, 1);
    }
    this.obstacles.splice(this.obstacles.indexOf(o), 1);
  }
  /** Ferme ou ouvre le passage de la grille. */
  barre(ferme: boolean) {
    const { x, z } = this.herse!,
      P = PAR_METRE,
      w = this.L * P;
    for (let b = Math.round((z - 0.5) * P); b < Math.round((z + 0.5) * P); b++)
      for (let a = Math.round((x - 1.5) * P); a < Math.round((x + 1.5) * P); a++) this.libre[b * w + a] = ferme ? 0 : 1;
  }
  poseFragiles() {
    for (const k of Object.values(this.lotF)) k.debut();
    for (const f of this.fragiles) if (f.intact) this.lotF[f.nom].met(f.x, 0, f.z, f.ry, 1, 1, 1, 0, -1);
    for (const k of Object.values(this.lotF)) k.fin();
  }
  /** Ce qui est trop grand ou hors d'atteinte reprend vie quand les alentours sont en couleur. */
  private suis_(x: number, z: number, rx: number, rz: number, loin: number) {
    const P = PAR_METRE,
      w = this.L * P,
      h = this.H * P,
      cases: number[] = [],
      zone: number[] = [],
      b = (v: number, m: number) => Math.min(m - 1, Math.max(0, v));
    for (let c = b(Math.floor((z - rz) * P), h); c <= b(Math.floor((z + rz) * P - 0.01), h); c++)
      for (let a = b(Math.floor((x - rx) * P), w); a <= b(Math.floor((x + rx) * P - 0.01), w); a++)
        cases.push(c * w + a);
    const R = Math.max(rx, rz) + loin;
    for (let c = Math.max(0, Math.floor((z - R) * P)); c < Math.min(h, (z + R) * P); c++)
      for (let a = Math.max(0, Math.floor((x - R) * P)); a < Math.min(w, (x + R) * P); a++) zone.push(c * w + a);
    this.suiveurs.push({ cases, zone, vif: false });
  }
  suis(t: number) {
    if (t < this.quand) return;
    this.quand = t + 0.25;
    const e = this.tapis.etat,
      w = this.L * PAR_METRE;
    for (const s of this.suiveurs) {
      let n = 0,
        v = 0;
      for (const i of s.zone) if (this.libre[i] && e[i * 4 + 3]) (n++, (v += e[i * 4 + 1]));
      // loin de toute terre, on suit l'ensemble
      const k = n ? v / n : this.tapis.vives / this.tapis.total,
        vif = s.vif ? k > 0.12 : k > 0.42;
      if (vif === s.vif) continue;
      s.vif = vif;
      for (const i of s.cases) {
        const x = i % w,
          z = (i / w) | 0;
        if (e[i * 4 + 3]) this.tapis.retourne((x + 0.5) / PAR_METRE, (z + 0.5) / PAR_METRE, 0.2, vif, 0);
        else {
          e[i * 4] = t;
          e[i * 4 + 1] = vif ? 1 : 0;
          this.tapis.carte.needsUpdate = true;
        }
      }
    }
  }
  surSol(x: number, z: number) {
    const i = this.tapis.i(x, z);
    return i >= 0 && this.tapis.etat[i + 3] > 0;
  }
  ouvert(x: number, z: number) {
    const a = Math.floor(x * PAR_METRE),
      b = Math.floor(z * PAR_METRE);
    return (
      a >= 0 && b >= 0 && a < this.L * PAR_METRE && b < this.H * PAR_METRE && this.libre[b * this.L * PAR_METRE + a] > 0
    );
  }
  /** Avance d'un pas sans jamais traverser un mur ni quitter le sol, même très vite. Rend vrai s'il a buté. */
  deplace(p: { x: number; z: number }, dx: number, dz: number, r: number, obstacles = true) {
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.14));
    let bute = false;
    for (let i = 0; i < n; i++) {
      const x = p.x,
        z = p.z;
      p.x += dx / n;
      p.z += dz / n;
      bute = this.pousse(p, r, obstacles) || bute;
      if (this.ouvert(p.x, p.z)) continue;
      // poussé hors du sol : on revient, en glissant sur un axe si possible
      bute = true;
      p.x = x + dx / n;
      p.z = z;
      if (!this.ouvert(p.x, p.z)) {
        p.x = x;
        p.z = z + dz / n;
        if (!this.ouvert(p.x, p.z)) p.z = z;
      }
    }
    return bute;
  }
  /** Repousse un rond hors des murs, du vide et des obstacles. */
  /** Un corps de rayon r tient-il là tout entier, sur le sol ? */
  tient(x: number, z: number, r: number) {
    if (!this.ouvert(x, z)) return false;
    for (let a = 0; a < 8; a++)
      if (!this.ouvert(x + Math.cos(a * 0.7854) * r, z + Math.sin(a * 0.7854) * r)) return false;
    return true;
  }
  /** L'endroit où retomber au plus près de (x, z), en revenant s'il le faut vers une place sûre. */
  retombe(x: number, z: number, r: number, sur: { x: number; z: number }) {
    for (let u = 0; u < 1; u += 0.08) {
      const q = { x: x + (sur.x - x) * u, z: z + (sur.z - z) * u };
      this.pousse(q, r);
      if (this.tient(q.x, q.z, r * 0.85)) return q;
    }
    return { x: sur.x, z: sur.z };
  }
  pousse(p: { x: number; z: number }, r: number, obstacles = true) {
    const P = PAR_METRE;
    let touche = false;
    for (let tour = 0; tour < 2; tour++) {
      const x0 = Math.floor((p.x - r) * P),
        x1 = Math.floor((p.x + r) * P),
        z0 = Math.floor((p.z - r) * P),
        z1 = Math.floor((p.z + r) * P);
      for (let b = z0; b <= z1; b++)
        for (let a = x0; a <= x1; a++) {
          if (this.ouvert((a + 0.5) / P, (b + 0.5) / P)) continue;
          const nx = Math.min(Math.max(p.x, a / P), (a + 1) / P),
            nz = Math.min(Math.max(p.z, b / P), (b + 1) / P);
          let dx = p.x - nx,
            dz = p.z - nz;
          const d = Math.hypot(dx, dz);
          if (d >= r) continue;
          touche = true;
          if (d < 1e-4) {
            dx = p.x - (a + 0.5) / P;
            dz = p.z - (b + 0.5) / P;
            const n = Math.hypot(dx, dz) || 1;
            p.x += (dx / n) * r * 0.5;
            p.z += (dz / n) * r * 0.5;
          } else {
            p.x += (dx / d) * (r - d);
            p.z += (dz / d) * (r - d);
          }
        }
      if (!obstacles) continue;
      const g = this.grille[Math.floor(p.z) * this.L + Math.floor(p.x)];
      if (g)
        for (const o of g) {
          const dx = p.x - o.x,
            dz = p.z - o.z,
            d = Math.hypot(dx, dz) || 1e-3,
            m = r + o.r;
          if (d >= m) continue;
          touche = true;
          p.x += (dx / d) * (m - d);
          p.z += (dz / d) * (m - d);
        }
    }
    return touche;
  }
  /** Bordure de pierre et mur du quai. */
  private bords(sol: (a: number, b: number) => boolean, ok: (a: number, b: number) => boolean, w: number, h: number) {
    const P = PAR_METRE,
      l: [number, number, number, number][] = [],
      pos: number[] = [],
      nor: number[] = [],
      col: number[] = [],
      idx: number[] = [],
      bas = this.n.ere === 'carthage' ? -1.25 : -0.7,
      tons = this.n.ere === 'carthage' ? ['#e8bd84', '#d9a86e', '#f0cb96'] : ['#8f88a3', '#7c7593', '#9a93ae'],
      c = new T.Color();
    const r = hasard(5),
      pierre = (x: number, z: number, L: number, tour: number) => l.push([x, z, L, tour]);
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const N = dx ? w : h,
        M = dx ? h : w,
        au = (i: number, j: number) => (dx ? sol(i, j) && !ok(i + dx, j) : sol(j, i) && !ok(j, i + dz));
      for (let i = 0; i < N; i++)
        for (let j = 0; j < M; j++) {
          if (!au(i, j)) continue;
          let f = j;
          while (f < M && au(i, f)) f++;
          // une rangée droite : on la coupe en pierres inégales
          while (j < f) {
            let n = Math.min(f - j, 2 + ((r() * 2) | 0));
            if (f - j - n === 1) n = f - j > 3 ? n - 1 : f - j;
            const fixe = (i + 0.5) / P + ((dx + dz) * 0.5) / P + (dx + dz) * 0.07,
              long = (j + n / 2) / P;
            pierre(dx ? fixe : long, dx ? long : fixe, n / P, dx ? Math.PI / 2 : 0);
            j += n;
          }
          j = f;
        }
    }
    for (let b = 0; b < h; b++)
      for (let a = 0; a < w; a++) {
        if (!sol(a, b)) continue;
        for (const [dx, dz] of [
          [1, 0],
          [-1, 0],
          [0, 1],
        ]) {
          if (ok(a + dx, b + dz)) continue;
          const x = (a + 0.5) / P + (dx * 0.5) / P,
            z = (b + 0.5) / P + (dz * 0.5) / P;
          for (let k = 0; k < 2; k++) {
            const y1 = -0.05 + (bas * k) / 2,
              y0 = -0.05 + (bas * (k + 1)) / 2,
              i = pos.length / 3,
              e = 0.5 / P,
              q = k * 0.05;
            c.set(tons[(((a + k) >> 1) * 7 + ((b + k) >> 1) * 3 + k * 5) % 3]);
            for (const [u, y] of [
              [-e, y0],
              [e, y0],
              [e, y1],
              [-e, y1],
            ]) {
              pos.push(x + dz * u + dx * (0.12 + q), y, z - dx * u + dz * (0.12 + q));
              nor.push(dx, 0, dz);
              const m = k ? 0.55 : y === y1 ? 0.95 : 0.75,
                t = c.getHex(T.SRGBColorSpace);
              col.push(t >> 16, (t >> 8) & 255, t & 255, m * 255);
            }
            idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
          }
        }
      }
    const k = new Lot(this.n.ere === 'carthage' ? 'bord' : 'bord-lave', l.length, { pose: true }),
      m4 = new T.Matrix4();
    for (const [x, z, L, a] of l) {
      m4.makeRotationY(a + (r() - 0.5) * 0.05)
        .scale(new T.Vector3(L / 0.5, 0.9 + r() * 0.28, 1))
        .setPosition(x, 0, z);
      k.metM(m4, 0.9 + r() * 0.16, r() * 0.1, -1);
    }
    this.lots.push(k.fixe());
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    g.setAttribute('teinte', new T.BufferAttribute(new Uint8Array(col), 4, true));
    g.setAttribute('aux', new T.BufferAttribute(new Uint8Array((pos.length / 3) * 4).fill(20), 4, true));
    g.setIndex(idx);
    const mu = new T.Mesh(g, matiere({ defs: { RIVE: '' } }));
    mu.receiveShadow = true;
    this.groupe.add(k.o, mu);
  }
  libere() {
    for (const l of [...this.lots, ...Object.values(this.lotF)]) l.libere();
    this.tapis.libere();
    this.etendue.libere();
    this.groupe.removeFromParent();
  }
}
