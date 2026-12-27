/* La cité : tout ce qui est vrai dans le jeu, sans rien de dessiné. L'écran lit cet état et la liste des faits du dernier pas. */
import { altitude, FLEUVE, HORS, N, PLAINE, PLATEAU, rive, VILLAGE, zone, hasard } from './carte.ts';
import { DEFS, RES, type Prix, type Res, type Type } from './batiments.ts';

/** Un carreau de champ : sec, noir, semé, vert, mûr, moissonné. */
export const SEC = 0,
  NOIR = 1,
  SEME = 2,
  VERT = 3,
  MUR = 4,
  CHAUME = 5;
export type Bat = {
  id: number;
  t: Type;
  x: number;
  y: number;
  /** Niveau, à partir de 1. */
  n: number;
  /** Secondes de chantier qui restent. */
  c: number;
  stock: number;
  prog: number;
  /** Trempé par la crue : ne sert plus tant qu'il n'est pas réparé. */
  eau: boolean;
  /** Carreaux du champ, et leur pousse. */
  k?: number[];
  g?: number[];
  /** Étage de la pyramide, de 0 (rien) à 8 (finie). */
  e?: number;
};
export type Arbre = { x: number; y: number; k: number; s: number };
/** Les visiteurs du fleuve : l'hippopotame mange le blé, le crocodile fait fuir les paysans du canal. */
export type Bete = {
  id: number;
  k: 'hippo' | 'croco';
  x: number;
  y: number;
  vie: number;
  e: 'vient' | 'reste' | 'fuit';
  t: number;
  but: [number, number][];
  repas: number;
  coup: number;
};
export type Fait =
  | { f: 'pose' | 'fini' | 'trempe' | 'repare' | 'pret' | 'etage' | 'monte'; b: Bat }
  | { f: 'gagne'; r: Res; n: number; x: number; y: number }
  | { f: 'coupe'; b: Bat; i: number; main: boolean }
  | { f: 'saison'; s: number }
  | { f: 'famille'; b: Bat; n: number }
  | { f: 'perdu'; b: Bat; i: number }
  | { f: 'repas'; n: number; manque: number }
  | { f: 'canal'; x: number; y: number }
  | { f: 'irrigue' | 'noir'; b: Bat }
  | { f: 'semis'; b: Bat; i: number }
  | { f: 'plein' }
  | { f: 'savoir'; s: string }
  | { f: 'navire'; e: string }
  | { f: 'arbre'; a: Arbre }
  | { f: 'bete' | 'chasse' | 'broute' | 'partie'; q: Bete };

export const DUREES = [18, 26, 30];
export const BAS = -0.06;
/** Ce que mange un habitant en un an. */
export const REPAS = 2;
export const GRAIN = 2;
export const CRUES = { faible: 0.44, bonne: 0.86, forte: 1.12 };
const doux = (k: number) => {
  k = Math.min(1, Math.max(0, k));
  return k * k * (3 - 2 * k);
};
export const cle = (x: number, y: number) => y * N + x;
export const PYR = { x: 15, y: 15 };

export const ALT = new Float32Array(N * N);
const Z_PLAINE = new Uint8Array(N * N);
for (let y = 0; y < N; y++)
  for (let x = 0; x < N; x++) {
    ALT[y * N + x] = altitude(x + 0.5, y + 0.5);
    const z = zone(x, y);
    Z_PLAINE[y * N + x] = z === PLAINE || z === VILLAGE ? 1 : 0;
  }

export class Cite {
  res: Record<Res, number> = { ble: 14, brique: 0, pot: 0, pain: 0, cedre: 0, pierre: 0 };
  bats: Bat[] = [];
  arbres: Arbre[] = [];
  canaux = new Set<number>();
  /** Cases de canal où l'eau arrive, avec leur distance au fleuve. */
  mouille = new Map<number, number>();
  hab = 4;
  /** 0 crue, 1 pousse, 2 moisson. */
  saison = 2;
  t = 6;
  an = 1;
  /** Hauteur de la crue de l'année, et de la suivante. */
  crue = CRUES.bonne;
  suivante = CRUES.bonne;
  savoirs: string[] = [];
  /** Récoltes et gains depuis le début, pour les objectifs. */
  total: Record<Res, number> = { ble: 0, brique: 0, pot: 0, pain: 0, cedre: 0, pierre: 0 };
  /** L'horloge : 1 normale, 0 arrêtée. */
  allure = 1;
  /** Le joueur presse le temps, ou le retient pendant qu'il pose un bâtiment. */
  hate = 1;
  navire: { e: 'quai' | 'part' | 'byblos' | 'revient'; t: number; cedre: number } = { e: 'quai', t: 0, cedre: 0 };
  voyages = 0;
  faits: Fait[] = [];
  private nid = 1;
  private occ = new Int32Array(N * N);
  private r = hasard(5);
  /** Terre verte ou sèche, de 0 à 1, case par case. */
  verdure = new Float32Array(N * N);
  humide = new Float32Array(N * N);
  private arrivees: { b: number; t: number; n: number }[] = [];
  betes: Bete[] = [];
  /** Le fleuve envoie ses bêtes : l'histoire décide à partir de quand. */
  sauvage = false;
  private prochaine = 14;
  /** Une crue imposée par l'histoire remplace le hasard. */
  imposee: number[] = [];
  /** Dernière année sans personne qui ait eu faim. */
  faim = 0;
  private repasPris = false;

  constructor(vide = false) {
    if (vide) return;
    this.met('maison', 28, 31, true);
    this.sauvages();
  }
  /** Les arbres et les roseaux d'avant les hommes. */
  sauvages() {
    const r = hasard(41);
    for (let i = 0; i < 1400 && this.arbres.length < 92; i++) {
      const u = (r() - 0.5) * 33,
        v = 50 + r() * 32,
        x = Math.floor((u + v) / 2),
        y = Math.floor((v - u) / 2),
        z = zone(x, y),
        a = altitude(x + 0.5, y + 0.5);
      if (this.occ[cle(x, y)] || (z !== VILLAGE && z !== PLAINE && z !== FLEUVE)) continue;
      if (Math.abs(u) < 6.5 && v > 55 && v < 78.6) continue; // la place du village et les premiers champs
      if (this.arbres.some((q) => Math.abs(q.x - x) + Math.abs(q.y - y) < 2)) continue;
      const eau = a < 0.05 && a > -0.09;
      if (z === FLEUVE && !eau) continue;
      const k = eau
        ? r() < 0.6
          ? 6
          : 7
        : a > 1.05
          ? [0, 1, 3, 4, 8, 9][(r() * 6) | 0]!
          : [0, 1, 2, 2, 3, 5][(r() * 6) | 0]!;
      if (!eau && r() > (a > 1.05 ? 0.35 : 0.5)) continue;
      this.arbres.push({ x: x + 0.5, y: y + 0.5, k, s: (k < 2 ? 0.7 : 0.85) + r() * 0.28 });
    }
    this.verdit();
  }
  /** Le bord du fleuve reste vert toute l'année : la terre y est toujours humide. */
  private verdit() {
    for (let i = 0; i < N * N; i++)
      if (Z_PLAINE[i]) this.verdure[i] = Math.max(this.verdure[i]!, 1 - doux((ALT[i]! - 0.16) / 0.26));
  }

  // ------------------------------------------------------------ place
  dans(b: Bat, x: number, y: number) {
    const n = DEFS[b.t].n;
    return x >= b.x && y >= b.y && x < b.x + n && y < b.y + n;
  }
  en(x: number, y: number) {
    const i = x < 0 || y < 0 || x >= N || y >= N ? 0 : this.occ[cle(x | 0, y | 0)]!;
    return i ? this.bats.find((b) => b.id === i) : undefined;
  }
  libre(x: number, y: number, sauf = 0) {
    const i = this.occ[cle(x, y)]!;
    return (!i || i === sauf) && !this.canaux.has(cle(x, y));
  }
  private occupe(b: Bat, v: number) {
    const n = DEFS[b.t].n;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) this.occ[cle(b.x + i, b.y + j)] = v;
  }
  /** Peut-on poser ici ? Rend la raison du refus, ou un avertissement. */
  juge(
    t: Type,
    x: number,
    y: number,
    sauf = 0,
  ): { ok: boolean; mot?: 'place' | 'plaine' | 'rive' | 'plateau' | 'bas' } {
    const d = DEFS[t],
      c = d.n / 2,
      a = altitude(x + c, y + c);
    let mal = false,
      ailleurs = false;
    for (let j = 0; j < d.n; j++)
      for (let i = 0; i < d.n; i++) {
        const z = zone(x + i, y + j);
        if (z === HORS || z === 1 || z === 6 || (t !== 'pyramide' && this.garde(x + i, y + j))) mal = true;
        else if (!this.libre(x + i, y + j, sauf)) mal = true;
        if (d.ou === 'plateau' ? z !== PLATEAU : z === PLATEAU && d.ou !== 'partout') ailleurs = true;
        if (d.ou !== 'rive' && z === FLEUVE) ailleurs = true;
        if (d.ou === 'plaine' && altitude(x + i + 0.5, y + j + 0.5) > 1.32) ailleurs = true;
      }
    if (d.ou === 'rive' && (a < -0.13 || a > 0.05)) ailleurs = true;
    if (ailleurs)
      return {
        ok: false,
        mot: d.ou === 'plaine' ? 'plaine' : d.ou === 'rive' ? 'rive' : d.ou === 'plateau' ? 'plateau' : 'place',
      };
    if (mal) return { ok: false, mot: 'place' };
    if (d.ou === 'terre' && !d.decor && a < CRUES.bonne - 0.02) return { ok: true, mot: 'bas' };
    return { ok: true };
  }
  /** La place gardée sur le plateau pour la Grande Pyramide. */
  garde(x: number, y: number) {
    return x >= PYR.x && y >= PYR.y && x < PYR.x + 8 && y < PYR.y + 8;
  }
  /** La place valable la plus proche d'un point. */
  cherche(t: Type, x: number, y: number, bonne?: (x: number, y: number) => boolean): [number, number] | null {
    const n = DEFS[t].n;
    x = Math.round(x - n / 2);
    y = Math.round(y - n / 2);
    let m: [number, number] | null = null,
      md = 1e9;
    for (let j = -22; j <= 22; j++)
      for (let i = -22; i <= 22; i++) {
        const d = i * i + j * j;
        if (d >= md) continue;
        const v = this.juge(t, x + i, y + j);
        if (!v.ok || v.mot || (bonne && !bonne(x + i, y + j))) continue;
        md = d;
        m = [x + i, y + j];
      }
    return m;
  }
  // ------------------------------------------------------------ bâtir
  prix(t: Type, n = 1): Prix {
    return DEFS[t].prix[n - 1] ?? {};
  }
  peut(p: Prix) {
    return RES.every((r) => this.res[r] >= (p[r] ?? 0));
  }
  manque(p: Prix) {
    return RES.filter((r) => this.res[r] < (p[r] ?? 0));
  }
  paie(p: Prix) {
    for (const r of RES) this.res[r] -= p[r] ?? 0;
  }
  met(t: Type, x: number, y: number, fini = false) {
    const d = DEFS[t],
      b: Bat = { id: this.nid++, t, x, y, n: 1, c: fini ? 0 : d.s, stock: 0, prog: 0, eau: false };
    if (t === 'champ') {
      b.k = Array(9).fill(SEC);
      b.g = Array(9).fill(0);
    }
    if (t === 'pyramide') b.e = 0;
    this.bats.push(b);
    this.occupe(b, b.id);
    const q = this.arbres.filter((a) => a.x > x - 0.3 && a.y > y - 0.3 && a.x < x + d.n + 0.3 && a.y < y + d.n + 0.3);
    for (const a of q) {
      this.arbres.splice(this.arbres.indexOf(a), 1);
      this.faits.push({ f: 'arbre', a });
    }
    if (!fini) this.faits.push({ f: 'pose', b });
    this.reveille(b);
    return b;
  }
  pose(t: Type, x: number, y: number) {
    if (!this.juge(t, x, y).ok || !this.peut(this.prix(t))) return null;
    this.paie(this.prix(t));
    return this.met(t, x, y);
  }
  deplace(b: Bat, x: number, y: number) {
    if (!this.juge(b.t, x, y, b.id).ok) return false;
    this.occupe(b, 0);
    b.x = x;
    b.y = y;
    this.occupe(b, b.id);
    const n = DEFS[b.t].n;
    this.arbres = this.arbres.filter((a) => !(a.x > x && a.y > y && a.x < x + n && a.y < y + n));
    if (b.k) {
      b.k.fill(SEC);
      b.g!.fill(0);
    }
    this.reveille(b);
    this.faits.push({ f: 'pose', b });
    return true;
  }
  /** Retire et rend la moitié du prix. */
  retire(b: Bat) {
    this.occupe(b, 0);
    this.bats.splice(this.bats.indexOf(b), 1);
    const p = this.prix(b.t, 1);
    for (const r of RES) if (p[r]) this.gagne(r, Math.floor(p[r]! / 2), b.x + 1, b.y + 1, false);
    if (this.hab > this.places) this.hab = this.places;
  }
  /** Peut grandir sans vider les réserves : un signe le montre sur la carte. */
  montable(b: Bat) {
    const p = DEFS[b.t].prix[b.n];
    return !!p && b.c <= 0 && !b.eau && RES.every((r) => !p[r] || this.res[r] >= p[r]! + (r === 'brique' ? 10 : 2));
  }
  monte(b: Bat) {
    const p = DEFS[b.t].prix[b.n];
    if (!p || b.c > 0 || !this.peut(p)) return false;
    this.paie(p);
    b.n++;
    b.c = DEFS[b.t].s + 1;
    this.faits.push({ f: 'monte', b });
    return true;
  }
  repare(b: Bat) {
    const n = 4;
    if (!b.eau || this.res.brique < n) return false;
    this.res.brique -= n;
    b.eau = false;
    this.faits.push({ f: 'repare', b });
    return true;
  }
  get places() {
    return this.bats.reduce(
      (s, b) => s + (b.c > 0 && b.n === 1 ? 0 : (DEFS[b.t].places?.[b.n - 1 - (b.c > 0 ? 1 : 0)] ?? 0)),
      0,
    );
  }
  get coffre() {
    return 40 + this.bats.reduce((s, b) => s + (b.c > 0 ? 0 : (DEFS[b.t].coffre?.[b.n - 1] ?? 0)), 0);
  }
  brasDe(b: Bat) {
    return b.c > 0 ? 0 : (DEFS[b.t].bras?.[b.n - 1] ?? 0);
  }
  /** Les bras vont aux bâtiments dans l'ordre où ils ont été posés. */
  private servis = new Set<number>();
  libres = 0;
  private repartit() {
    let h = this.hab;
    this.servis.clear();
    for (const b of this.bats) {
      const n = this.brasDe(b);
      if (n && h >= n) {
        h -= n;
        this.servis.add(b.id);
      }
    }
    this.libres = h;
  }
  /** Il manque des bras à ce bâtiment. */
  vide(b: Bat) {
    return this.brasDe(b) > 0 && !this.servis.has(b.id);
  }
  marche(b: Bat) {
    return b.c <= 0 && !b.eau && !this.vide(b) && !(b.k && this.peur(b));
  }
  /** Une bête rôde près de ce champ : personne n'y travaille. */
  peur(b: Bat) {
    return this.betes.some((q) => q.e !== 'fuit' && Math.hypot(q.x - b.x - 1.5, q.y - b.y - 1.5) < 3.4);
  }
  gagne(r: Res, n: number, x: number, y: number, compte = true) {
    if (compte) this.total[r] += n;
    let q = n;
    if (r === 'ble') {
      q = Math.max(0, Math.min(n, this.coffre - this.res.ble));
      if (q < n) this.faits.push({ f: 'plein' });
    }
    this.res[r] += q;
    if (n) this.faits.push({ f: 'gagne', r, n: q, x, y });
  }
  /** Ramasse ce qu'un bâtiment a préparé. */
  ramasse(b: Bat) {
    const d = DEFS[b.t],
      n = Math.floor(b.stock);
    if (!d.fait || n < 1) return 0;
    b.stock -= n;
    this.gagne(d.fait.r, n, b.x + d.n / 2, b.y + d.n / 2);
    return n;
  }

  // ------------------------------------------------------------ eau
  creusable(x: number, y: number) {
    const z = zone(x, y);
    if (this.canaux.has(cle(x, y))) return false;
    if (z !== PLAINE && z !== VILLAGE) return false;
    if (!this.libre(x, y) || altitude(x + 0.5, y + 0.5) > 1.42) return false;
    return this.source(x, y);
  }
  /** Une case voisine donne-t-elle de l'eau : le fleuve, ou un canal déjà creusé ? */
  source(x: number, y: number) {
    for (const [i, j] of VOISINS) if (zone(x + i, y + j) === FLEUVE || this.canaux.has(cle(x + i, y + j))) return true;
    return false;
  }
  creuse(x: number, y: number) {
    if (!this.creusable(x, y)) return false;
    this.canaux.add(cle(x, y));
    this.arbres = this.arbres.filter((a) => Math.floor(a.x) !== x || Math.floor(a.y) !== y);
    this.faits.push({ f: 'canal', x, y });
    this.coule();
    return true;
  }
  rebouche(x: number, y: number) {
    if (!this.canaux.delete(cle(x, y))) return false;
    this.coule();
    return true;
  }
  /** L'eau suit les canaux depuis le fleuve. */
  coule() {
    const m = new Map<number, number>();
    let f: [number, number, number][] = [];
    for (const c of this.canaux) {
      const x = c % N,
        y = (c - x) / N;
      if (VOISINS.some(([i, j]) => zone(x + i, y + j) === FLEUVE)) f.push([x, y, 1]);
    }
    while (f.length) {
      const g: typeof f = [];
      for (const [x, y, d] of f) {
        const c = cle(x, y);
        if (m.has(c)) continue;
        m.set(c, d);
        for (const [i, j] of VOISINS)
          if (this.canaux.has(cle(x + i, y + j)) && !m.has(cle(x + i, y + j))) g.push([x + i, y + j, d + 1]);
      }
      f = g;
    }
    const avant = this.bats.filter((b) => b.t === 'champ' && this.irrigue(b));
    this.mouille = m;
    for (const b of this.bats)
      if (b.t === 'champ' && !avant.includes(b) && this.irrigue(b)) {
        this.reveille(b);
        this.faits.push({ f: 'irrigue', b });
      }
  }
  /** Un canal en eau touche-t-il ce champ ? */
  irrigue(b: Bat) {
    const n = DEFS[b.t].n;
    for (let i = 0; i < n; i++)
      for (const [x, y] of [
        [b.x + i, b.y - 1],
        [b.x + i, b.y + n],
        [b.x - 1, b.y + i],
        [b.x + n, b.y + i],
      ] as const)
        if (this.mouille.has(cle(x, y))) return true;
    return false;
  }
  private reveille(b: Bat) {
    if (b.k && this.irrigue(b)) {
      let neuf = false;
      b.k.forEach((k, i) => {
        if (k === SEC) {
          b.k![i] = NOIR;
          neuf = true;
        }
      });
      if (neuf) this.faits.push({ f: 'noir', b });
    }
  }
  /** Niveau du fleuve en ce moment. */
  get eau() {
    const h = this.crue;
    if (this.saison === 0) return BAS + (h - BAS) * doux(this.t / (DUREES[0]! * 0.55));
    if (this.saison === 1) return h + (BAS - h) * doux(this.t / (DUREES[1]! * 0.3));
    return BAS;
  }

  // ------------------------------------------------------------ temps
  avance(dt: number) {
    this.repartit();
    this.chantiers(dt);
    this.arrive(dt);
    this.fabrique(dt);
    this.voyage(dt);
    const d = dt * this.allure * this.hate;
    if (d > 0) this.annee(d);
    this.cultive(d);
    this.faune(dt, d > 0);
  }
  private chantiers(dt: number) {
    for (const b of this.bats)
      if (b.c > 0) {
        b.c -= dt;
        if (b.c <= 0) {
          b.c = 0;
          this.faits.push({ f: 'fini', b });
          const p = DEFS[b.t].places;
          if (p) {
            const n = p[b.n - 1]! - (b.n > 1 ? p[b.n - 2]! : 0);
            this.arrivees.push({ b: b.id, t: 5, n });
            this.faits.push({ f: 'famille', b, n });
          }
        }
      }
  }
  private arrive(dt: number) {
    for (const a of [...this.arrivees]) {
      a.t -= dt;
      if (a.t > 0) continue;
      this.arrivees.splice(this.arrivees.indexOf(a), 1);
      this.hab = Math.min(this.places, this.hab + a.n);
    }
  }
  /** Des habitants sont encore en route. */
  get enRoute() {
    return this.arrivees.reduce((s, a) => s + a.n, 0);
  }
  private fabrique(dt: number) {
    for (const b of this.bats) {
      const f = DEFS[b.t].fait;
      if (!f || !this.marche(b)) continue;
      const max = f.max[b.n - 1]!;
      if (b.stock >= max) continue;
      // le boulanger laisse toujours de quoi nourrir la cité
      if (f.de?.ble && this.res.ble < this.hab * REPAS + 6) continue;
      b.prog += dt / f.s[b.n - 1]!;
      while (b.prog >= 1 && b.stock < max) {
        b.prog--;
        if (f.de) this.paie(f.de);
        b.stock++;
        if (b.stock === Math.ceil(max / 3) || b.stock === max) this.faits.push({ f: 'pret', b });
      }
      if (b.stock >= max) b.prog = 0;
    }
  }
  /** Ce que les ateliers ont préparé pendant l'absence du joueur. */
  absence(s: number) {
    const p: { r: Res; n: number }[] = [];
    this.repartit();
    for (const b of this.bats) {
      const f = DEFS[b.t].fait;
      if (!f || f.de || !this.marche(b)) continue;
      const n = Math.min(f.max[b.n - 1]! - b.stock, Math.floor(s / f.s[b.n - 1]!));
      if (n > 0) {
        b.stock += n;
        p.push({ r: f.r, n });
      }
    }
    return p;
  }
  private annee(d: number) {
    this.t += d;
    if (this.saison < 2) this.inonde();
    // la terre verdit après la crue, puis sèche jusqu'à la suivante
    if (this.saison === 2)
      for (let i = 0; i < N * N; i++) if (this.verdure[i]! > 0.42 && ALT[i]! > 0.3) this.verdure[i]! -= d * 0.009;
    if (this.saison > 0)
      for (let i = 0; i < N * N; i++)
        if (this.humide[i]! > 0) this.humide[i]! = Math.max(0, this.humide[i]! - d * 0.075);
    if (this.saison === 2 && !this.repasPris && this.t > DUREES[2]! - 1.5) this.repas();
    if (this.t < DUREES[this.saison]!) return;
    this.t = 0;
    this.saison = (this.saison + 1) % 3;
    if (this.saison === 0) {
      this.an++;
      this.repasPris = false;
      this.crue = this.suivante;
      this.suivante = this.imposee.shift() ?? this.tire();
    }
    this.faits.push({ f: 'saison', s: this.saison });
  }
  private tire() {
    const r = this.r();
    return r < 0.2 ? CRUES.faible + this.r() * 0.08 : r > 0.84 ? CRUES.forte : 0.74 + this.r() * 0.2;
  }
  /** On mange avant la crue. S'il manque du grain, des familles partent. */
  repas() {
    this.repasPris = true;
    const n = this.hab * REPAS,
      m = Math.max(0, n - this.res.ble);
    this.res.ble -= n - m;
    if (m) {
      const p = Math.min(Math.ceil(m / REPAS), Math.max(0, this.hab - 4));
      this.hab -= p;
      this.faim = this.an;
      if (p) this.retours.push({ n: p, an: this.an + 1 });
    }
    this.faits.push({ f: 'repas', n, manque: m });
    // ceux qui étaient partis reviennent quand il y a de quoi manger
    if (!m)
      for (const r of [...this.retours])
        if (r.an <= this.an) {
          this.retours.splice(this.retours.indexOf(r), 1);
          this.hab = Math.min(this.places, this.hab + r.n);
        }
  }
  retours: { n: number; an: number }[] = [];
  private inonde() {
    const e = this.eau;
    if (this.saison === 0)
      for (let y = 0; y < N; y++)
        for (let x = 0; x < N; x++) {
          const i = y * N + x;
          if (this.verdure[i] === 1 && this.humide[i] === 1) continue;
          if (Z_PLAINE[i] && ALT[i]! < e) {
            this.verdure[i] = 1;
            this.humide[i] = 1;
          }
        }
    for (const b of this.bats) {
      if (b.c > 0) continue;
      if (b.k) {
        if (this.saison) continue;
        let neuf = false;
        for (let i = 0; i < 9; i++) {
          if (altitude(b.x + (i % 3) + 0.5, b.y + ((i / 3) | 0) + 0.5) > e) continue;
          if (b.k[i]! === MUR || b.k[i] === VERT || b.k[i] === SEME) this.faits.push({ f: 'perdu', b, i });
          if (b.k[i] !== NOIR) neuf = true;
          b.k[i] = NOIR;
          b.g![i] = 0;
        }
        if (neuf && b.k.every((k) => k === NOIR)) this.faits.push({ f: 'noir', b });
      } else if (!b.eau && !DEFS[b.t].decor && b.t !== 'port' && this.saison === 0) {
        const n = DEFS[b.t].n / 2;
        if (altitude(b.x + n, b.y + n) < e - 0.03) {
          b.eau = true;
          b.stock = 0;
          this.faits.push({ f: 'trempe', b });
        }
      }
    }
    // à la fin des eaux hautes, ce qui n'a rien reçu redevient sec ; un champ irrigué se remet en labour
    if (this.saison === 0 && this.t > DUREES[0]! * 0.9)
      for (const b of this.bats)
        if (b.k) {
          const o = this.irrigue(b);
          for (let i = 0; i < 9; i++) if (b.k[i] === CHAUME) b.k[i] = o ? NOIR : SEC;
        }
  }
  private cultive(d: number) {
    for (const b of this.bats) {
      if (!b.k || b.c > 0) continue;
      const g = b.g!,
        bras = this.marche(b);
      // un champ au bord d'un canal se sème aussi pendant la moisson, s'il reste assez de temps
      const semable =
        bras &&
        ((this.saison === 1 && this.eau < altitude(b.x + 1.5, b.y + 1.5) - 0.05) ||
          (this.saison === 2 && this.t < 9 && this.irrigue(b)));
      if (semable && d > 0) {
        b.prog += d / 0.42;
        while (b.prog >= 1) {
          b.prog--;
          const i = ORDRE.find((i) => b.k![i] === NOIR);
          if (i === undefined) {
            b.prog = 0;
            break;
          }
          b.k[i] = SEME;
          g[i] = 0;
          this.faits.push({ f: 'semis', b, i });
        }
      }
      for (let i = 0; i < 9; i++)
        if (b.k[i] === SEME || b.k[i] === VERT) {
          g[i]! += d / (DUREES[1]! * 0.52);
          if (g[i]! >= 1) b.k[i] = MUR;
          else if (g[i]! > 0.42) b.k[i] = VERT;
        }
      // le paysan moissonne aussi, à son rythme
      if (this.saison === 2 && bras && d > 0 && b.k.includes(MUR)) {
        b.stock += d / 4.5;
        if (b.stock >= 1) {
          b.stock = 0;
          const i = ORDRE.find((i) => b.k![i] === MUR);
          if (i !== undefined) this.coupe(b, i, false);
        }
      }
    }
  }
  coupe(b: Bat, i: number, main = true) {
    if (b.k?.[i] !== MUR) return false;
    b.k[i] = CHAUME;
    b.g![i] = 0;
    this.faits.push({ f: 'coupe', b, i, main });
    this.gagne('ble', GRAIN, b.x + (i % 3) + 0.5, b.y + ((i / 3) | 0) + 0.5);
    return true;
  }
  // ------------------------------------------------------------ les bêtes du fleuve
  private faune(dt: number, court: boolean) {
    if (this.sauvage && court && !this.betes.length && (this.prochaine -= dt) < 0) {
      this.prochaine = 45 + this.r() * 50;
      this.attire(this.canaux.size > 4 && this.r() < 0.4 ? 'croco' : 'hippo');
    }
    for (const q of [...this.betes]) {
      q.t += dt;
      q.coup = Math.max(0, q.coup - dt * 3);
      const p = q.but[0];
      if (p) {
        const dx = p[0] - q.x,
          dy = p[1] - q.y,
          n = Math.hypot(dx, dy),
          v = dt * (q.e === 'fuit' ? 3 : 1.05);
        if (n > v) {
          q.x += (dx / n) * v;
          q.y += (dy / n) * v;
        } else {
          q.but.shift();
          if (!q.but.length) {
            q.t = 0;
            if (q.e === 'fuit') {
              this.betes.splice(this.betes.indexOf(q), 1);
              this.faits.push({ f: 'partie', q });
            } else q.e = 'reste';
          }
        }
        continue;
      }
      if (q.k === 'croco') {
        if (q.t > 22) this.fuit(q);
        continue;
      }
      if (q.t < 2.4) continue;
      q.t = 0;
      const b = this.en(q.x, q.y),
        i = b?.k ? b.k.findIndex((k) => k >= SEME && k <= MUR) : -1;
      if (i < 0 || q.repas >= 6) this.fuit(q);
      else {
        q.repas++;
        b!.k![i] = NOIR;
        b!.g![i] = 0;
        this.faits.push({ f: 'broute', q });
      }
    }
  }
  /** Fait venir une bête, s'il y a de quoi l'attirer. */
  attire(k: Bete['k']) {
    let but: [number, number][] = [];
    if (k === 'hippo') {
      const l = this.bats
        .filter(
          (b) =>
            b.k &&
            b.c <= 0 &&
            b.k.filter((x) => x >= SEME && x <= MUR).length > 4 &&
            altitude(b.x + 1.5, b.y + 1.5) > this.eau + 0.05,
        )
        .sort((a, b) => b.x + b.y - a.x - a.y);
      if (l[0]) but = [[l[0].x + 1.7, l[0].y + 1.7]];
    } else {
      const l = [...this.mouille].filter((q) => q[1] <= 5).sort((a, b) => a[1] - b[1]),
        d = l.at(-1);
      if (d)
        but = l
          .filter((q, i) => l.findIndex((o) => o[1] === q[1]) === i)
          .map((q) => [(q[0] % N) + 0.5, Math.floor(q[0] / N) + 0.5]);
    }
    if (!but.length) return null;
    const u = but[0]![0] - but[0]![1],
      v = rive(u) + 3.4,
      q: Bete = {
        id: this.nid++,
        k,
        x: (u + v) / 2,
        y: (v - u) / 2,
        vie: k === 'hippo' ? 4 : 3,
        e: 'vient',
        t: 0,
        but,
        repas: 0,
        coup: 0,
      };
    this.betes.push(q);
    this.faits.push({ f: 'bete', q });
    return q;
  }
  private fuit(q: Bete) {
    const u = q.x - q.y,
      v = rive(u) + 4;
    q.e = 'fuit';
    q.but = [[(u + v) / 2, (v - u) / 2]];
  }
  /** On lui crie dessus : au bout de quelques fois, elle retourne au fleuve. */
  chasse(q: Bete) {
    if (q.e === 'fuit') return false;
    q.vie--;
    q.coup = 1;
    this.faits.push({ f: 'chasse', q });
    if (q.vie <= 0) this.fuit(q);
    return true;
  }
  // ------------------------------------------------------------ commerce
  part(offre: Prix, cedre: number) {
    if (this.navire.e !== 'quai' || !this.peut(offre)) return false;
    this.paie(offre);
    this.navire = { e: 'part', t: 0, cedre };
    this.faits.push({ f: 'navire', e: 'part' });
    return true;
  }
  private voyage(dt: number) {
    const v = this.navire;
    if (v.e === 'quai') return;
    v.t += dt;
    const e =
      v.e === 'part' && v.t > 6
        ? 'byblos'
        : v.e === 'byblos' && v.t > 4
          ? 'revient'
          : v.e === 'revient' && v.t > 6
            ? 'quai'
            : v.e;
    if (e === v.e) return;
    v.e = e;
    v.t = 0;
    this.faits.push({ f: 'navire', e });
    if (e === 'quai') {
      const p = this.bats.find((b) => b.t === 'port');
      this.voyages++;
      this.gagne('cedre', v.cedre, (p?.x ?? 30) + 1.5, (p?.y ?? 40) + 1.5);
      v.cedre = 0;
    }
  }
  // ------------------------------------------------------------ savoirs
  sait(s: string) {
    return this.savoirs.includes(s);
  }
  decouvre(s: string) {
    if (this.sait(s)) return false;
    this.savoirs.push(s);
    this.faits.push({ f: 'savoir', s });
    return true;
  }
  compte(t: Type) {
    return this.bats.filter((b) => b.t === t && b.c <= 0).length;
  }
  le(t: Type) {
    return this.bats.find((b) => b.t === t);
  }

  // ------------------------------------------------------------ garder
  enTexte() {
    const {
      res,
      hab,
      saison,
      t,
      an,
      crue,
      suivante,
      savoirs,
      total,
      navire,
      voyages,
      imposee,
      faim,
      retours,
      sauvage,
    } = this;
    return JSON.stringify({
      res,
      hab: hab + this.enRoute,
      saison,
      t,
      an,
      crue,
      suivante,
      savoirs,
      total,
      navire,
      voyages,
      imposee,
      faim,
      retours,
      sauvage,
      repas: this.repasPris,
      bats: this.bats,
      canaux: [...this.canaux],
      arbres: this.arbres.map((a) => [a.x, a.y, a.k, +a.s.toFixed(2)]),
      vert: Array.from(this.verdure, (v) => Math.round(v * 9)).join(''),
    });
  }
  /** Relit sans faire confiance : une sauvegarde abîmée rend une cité neuve. */
  static relit(o: unknown): Cite | null {
    if (!o || typeof o !== 'object') return null;
    const s = o as Record<string, any>,
      c = new Cite(true),
      nb = (v: unknown, a: number, b: number, d: number) =>
        typeof v === 'number' && isFinite(v) ? Math.min(b, Math.max(a, v)) : d;
    if (!Array.isArray(s.bats)) return null;
    for (const r of RES) {
      c.res[r] = Math.floor(nb(s.res?.[r], 0, 99999, 0));
      c.total[r] = Math.floor(nb(s.total?.[r], 0, 9999999, 0));
    }
    for (const q of s.bats) {
      if (!q || !(q.t in DEFS)) continue;
      const d = DEFS[q.t as Type],
        x = Math.round(nb(q.x, 0, N - d.n, 0)),
        y = Math.round(nb(q.y, 0, N - d.n, 0));
      let ok = true;
      for (let j = 0; j < d.n; j++) for (let i = 0; i < d.n; i++) if (c.occ[cle(x + i, y + j)]) ok = false;
      if (!ok) continue;
      const b = c.met(q.t, x, y, true);
      b.n = Math.round(nb(q.n, 1, d.prix.length, 1));
      b.c = nb(q.c, 0, 20, 0);
      b.stock = nb(q.stock, 0, 99, 0);
      b.eau = q.eau === true;
      if (b.k) {
        b.k = b.k.map((_, i) => Math.round(nb(q.k?.[i], 0, 5, 0)));
        b.g = b.g!.map((_, i) => nb(q.g?.[i], 0, 1, 0));
      }
      if (b.e !== undefined) b.e = Math.round(nb(q.e, 0, 8, 0));
    }
    if (!c.bats.length) return null;
    if (Array.isArray(s.canaux))
      for (const k of s.canaux) if (Number.isInteger(k) && k > 0 && k < N * N && !c.occ[k]) c.canaux.add(k);
    if (Array.isArray(s.arbres))
      c.arbres = s.arbres
        .filter((a: unknown) => Array.isArray(a) && a.length === 4)
        .map((a: number[]) => ({ x: +a[0]!, y: +a[1]!, k: a[2]! | 0, s: +a[3]! || 1 }));
    if (typeof s.vert === 'string' && s.vert.length === N * N)
      for (let i = 0; i < N * N; i++) c.verdure[i] = (+s.vert[i]! || 0) / 9;
    c.hab = Math.round(nb(s.hab, 4, 999, 4));
    c.saison = Math.round(nb(s.saison, 0, 2, 2));
    c.t = nb(s.t, 0, 30, 0);
    c.an = Math.round(nb(s.an, 1, 99999, 1));
    c.crue = nb(s.crue, 0.2, 1.3, CRUES.bonne);
    c.suivante = nb(s.suivante, 0.2, 1.3, CRUES.bonne);
    c.faim = Math.round(nb(s.faim, 0, 99999, 0));
    c.repasPris = s.repas === true;
    c.sauvage = s.sauvage === true;
    c.voyages = Math.round(nb(s.voyages, 0, 99999, 0));
    if (Array.isArray(s.imposee)) c.imposee = s.imposee.filter((v: unknown) => typeof v === 'number').slice(0, 5);
    if (Array.isArray(s.retours)) c.retours = s.retours.filter((r: any) => r && r.n > 0 && r.an > 0).slice(0, 20);
    if (Array.isArray(s.savoirs)) c.savoirs = s.savoirs.filter((v: unknown) => typeof v === 'string').slice(0, 60);
    if (s.navire && ['part', 'byblos', 'revient'].includes(s.navire.e))
      c.navire = { e: s.navire.e, t: nb(s.navire.t, 0, 9, 0), cedre: nb(s.navire.cedre, 0, 99, 0) };
    c.hab = Math.min(c.hab, Math.max(4, c.places));
    c.coule();
    c.repartit();
    c.faits = [];
    return c;
  }
}
export const VOISINS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;
/** Le paysan va et vient, un rang après l'autre. */
export const ORDRE = [0, 1, 2, 5, 4, 3, 6, 7, 8];
