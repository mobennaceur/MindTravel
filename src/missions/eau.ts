/* L'eau des bassins. La règle tient en une phrase : une brèche laisse passer une marque par jour, tant que les deux niveaux ne se touchent pas.
   Les hauteurs sont en marques, le temps en jours. Aucun dessin ici : ce calcul est le même en jeu et dans les essais. */
export const TIENT = 8,
  MARCHE = 7,
  /** Ce que le fleuve perd chaque jour. */
  BAISSE = 0.08,
  /** Ce que coûte une digue à refaire, en jours. */
  REFAIRE = 5;
export type Champ = {
  cols: 1 | 2;
  rangs: number;
  /** Eau au départ, du bas vers le haut, de gauche à droite. */
  eau: number[];
  equipes: number;
  /** Bassin où se trouve le village, et la hauteur d'eau qu'il supporte. */
  village?: number;
  supporte?: number;
  /** Semer avant ce jour-là : la récolte sera belle. */
  jours: number;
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
  fleuve = -0.6;
  /** Débit de chaque passage, en marques par jour ; positif de a vers b. */
  q: number[];
  /** Les digues qui ont cédé : l'eau y passe en torrent jusqu'à ce que le bassin se soit vidé. */
  casse: boolean[];
  /** Les bassins qui ont débordé, dans l'ordre. */
  ruptures: number[] = [];
  constructor(public c: Champ) {
    this.P = passages(c);
    this.fond = [...Array(c.cols * c.rangs)].map((_, k) => Math.floor(k / c.cols) * MARCHE);
    this.d = c.eau.slice();
    this.q = this.P.map(() => 0);
    this.casse = this.P.map(() => false);
  }
  copie() {
    const e = new Eau(this.c);
    e.d = this.d.slice();
    e.fleuve = this.fleuve;
    e.casse = this.casse.slice();
    e.ruptures = this.ruptures.slice();
    return e;
  }
  limite(i: number) {
    return i === this.c.village ? (this.c.supporte ?? TIENT) : TIENT;
  }
  /** La digue d'en bas, celle qui cède quand le bassin est trop plein. */
  aval(i: number) {
    return this.P.findIndex((p) => p.a === i && (p.b < 0 || p.b === i - this.c.cols));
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
    const n = Math.max(1, Math.ceil(dt / 0.04)),
      h = dt / n;
    for (let s = 0; s < n; s++) {
      const v = this.d.map(() => 0);
      for (let k = 0; k < this.P.length; k++) {
        const { a, b } = this.P[k]!;
        let q = this.casse[k] ? 4 : ouvert[k] ? this.pousse(k) : 0;
        if (q > 0) q = Math.min(q, (this.d[a]! / h) * 0.5);
        else if (q < 0 && b >= 0) q = -Math.min(-q, (this.d[b]! / h) * 0.5);
        this.q[k] = q;
        v[a]! -= q;
        if (b >= 0) v[b]! += q;
        if (this.casse[k] && this.d[a]! < 2.5) this.casse[k] = false;
      }
      for (let i = 0; i < v.length; i++) {
        this.d[i] = Math.max(0, this.d[i]! + v[i]! * h);
        // une flaque, et plus rien n'arrive : le soleil fait le reste
        if (this.d[i]! < 0.3 && v[i]! <= 0) this.d[i] = Math.max(0, this.d[i]! - 0.5 * h);
        if (this.d[i]! >= this.limite(i)) {
          const k = this.aval(i);
          if (!this.casse[k]) {
            this.casse[k] = true;
            this.ruptures.push(i);
          }
        }
      }
      this.fleuve -= BAISSE * h;
    }
  }
  sec(i: number) {
    return this.d[i]! < 0.02;
  }
  /** Un bassin se sème quand il est sec et que plus rien ne peut lui arriver d'en haut. */
  seme(i: number) {
    const rang = Math.floor(i / this.c.cols);
    return this.sec(i) && this.d.every((_, j) => Math.floor(j / this.c.cols) <= rang || this.sec(j));
  }
  get fini() {
    return this.d.every((_, i) => this.sec(i));
  }
}
export const CHAMPS: Champ[] = [
  { cols: 1, rangs: 1, eau: [5], equipes: 1, jours: 8, graine: 12 },
  { cols: 1, rangs: 2, eau: [5, 5], equipes: 1, jours: 18, graine: 7 },
  { cols: 1, rangs: 3, eau: [5, 5, 5], equipes: 2, jours: 19, graine: 21 },
  { cols: 2, rangs: 3, eau: [5, 5, 5, 5, 5, 5], equipes: 3, village: 1, supporte: 6.3, jours: 32, graine: 4 },
];
