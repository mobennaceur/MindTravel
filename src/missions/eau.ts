/* L'eau des bassins. La règle tient en une phrase : une brèche laisse passer une marque par jour, tant que les deux niveaux ne se touchent pas.
   Les hauteurs sont en marques, le temps en jours. Aucun dessin ici : ce calcul est le même en jeu et dans les essais. */
export const TIENT = 8,
  MARCHE = 7,
  LACHER = 5,
  BAISSE = 0.3;
export type Champ = {
  cols: 1 | 2;
  rangs: number;
  /** Eau au départ, du bas vers le haut, de gauche à droite. */
  eau: number[];
  /** Niveau du fleuve au départ, au-dessus du fond le plus bas. */
  fleuve: number;
  equipes: number;
  lachers: number;
  /** Bassin où se trouve le village, et la hauteur d'eau qu'il supporte. */
  village?: number;
  supporte?: number;
  /** Nombre de bassins à semer pour réussir. */
  but: number;
  graine: number;
};
export type Passage = { a: number; b: number }; // b = -1 : le fleuve
export function passages(c: Pick<Champ, 'cols' | 'rangs'>): Passage[] {
  const P: Passage[] = [],
    n = (i: number, j: number) => j * c.cols + i;
  for (let i = 0; i < c.cols; i++) P.push({ a: n(i, 0), b: -1 });
  for (let j = 1; j < c.rangs; j++) for (let i = 0; i < c.cols; i++) P.push({ a: n(i, j), b: n(i, j - 1) });
  if (c.cols === 2) for (let j = 0; j < c.rangs; j++) P.push({ a: n(0, j), b: n(1, j) });
  return P;
}
export class Eau {
  P: Passage[];
  fond: number[];
  /** Hauteur d'eau dans chaque bassin. */
  d: number[];
  fleuve: number;
  /** Débit de chaque passage, en marques par jour ; positif de a vers b. */
  q: number[];
  /** Le premier bassin qui a débordé, ou -1. */
  deborde = -1;
  constructor(public c: Champ) {
    this.P = passages(c);
    this.fond = [...Array(c.cols * c.rangs)].map((_, k) => Math.floor(k / c.cols) * MARCHE);
    this.d = c.eau.slice();
    this.fleuve = c.fleuve;
    this.q = this.P.map(() => 0);
  }
  copie() {
    const e = new Eau(this.c);
    e.d = this.d.slice();
    e.fleuve = this.fleuve;
    e.deborde = this.deborde;
    return e;
  }
  limite(i: number) {
    return i === this.c.village ? (this.c.supporte ?? TIENT) : TIENT;
  }
  /** Ce qui passerait maintenant par ce passage s'il était ouvert. */
  pousse(k: number) {
    const { a, b } = this.P[k]!,
      ha = this.fond[a]! + this.d[a]!,
      seuil = b < 0 ? this.fond[a]! : Math.max(this.fond[a]!, this.fond[b]!),
      hb = b < 0 ? this.fleuve : this.fond[b]! + this.d[b]!;
    return Math.max(-1, Math.min(1, (Math.max(ha, seuil) - Math.max(hb, seuil)) / 0.6));
  }
  /** Fait passer dt jours ; ouvert : les brèches ouvertes. */
  avance(dt: number, ouvert: readonly boolean[]) {
    const n = Math.max(1, Math.ceil(dt / 0.05)),
      h = dt / n;
    for (let s = 0; s < n; s++) {
      const v = this.d.map(() => 0);
      for (let k = 0; k < this.P.length; k++) {
        const { a, b } = this.P[k]!;
        let q = ouvert[k] ? this.pousse(k) : 0;
        if (q > 0) q = Math.min(q, (this.d[a]! / h) * 0.5);
        else if (q < 0 && b >= 0) q = -Math.min(-q, (this.d[b]! / h) * 0.5);
        this.q[k] = q;
        v[a]! -= q;
        if (b >= 0) v[b]! += q;
      }
      for (let i = 0; i < v.length; i++) {
        this.d[i] = Math.max(0, this.d[i]! + v[i]! * h);
        if (this.deborde < 0 && this.d[i]! > this.limite(i)) this.deborde = i;
      }
      this.fleuve -= BAISSE * h;
      if (this.deborde >= 0) return;
    }
  }
  /** Un bassin est sec quand il ne reste qu'une flaque : le soleil fait le reste. */
  sec(i: number) {
    return this.d[i]! < 0.3;
  }
  /** Un lâcher complet, d'un coup. */
  lache(ouvert: readonly boolean[]) {
    this.avance(LACHER, ouvert);
    for (let i = 0; i < this.d.length; i++) if (this.sec(i)) this.d[i] = 0;
    return this;
  }
  get secs() {
    return this.d.filter((_, i) => this.sec(i)).length;
  }
}
export const CHAMPS: Champ[] = [
  { cols: 1, rangs: 1, eau: [5], fleuve: 3, equipes: 1, lachers: 3, but: 1, graine: 12 },
  { cols: 1, rangs: 2, eau: [5, 5], fleuve: 1.5, equipes: 1, lachers: 3, but: 2, graine: 7 },
  { cols: 1, rangs: 3, eau: [5, 5, 5], fleuve: 4.5, equipes: 2, lachers: 5, but: 3, graine: 21 },
  { cols: 2, rangs: 3, eau: [5, 5, 5, 5, 5, 5], fleuve: 6, equipes: 3, lachers: 6, village: 1, supporte: 6.3, but: 5, graine: 4 },
];
