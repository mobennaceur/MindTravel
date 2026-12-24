/* Grèce, astronomie : remonter des engrenages qui prédisent le ciel. Deux roues n'engrènent que si leurs rayons se touchent, et le rapport des dents fait la vitesse.
   Trains simplifiés pour le jeu ; la machine retrouvée à Anticythère en comptait au moins trente. */
import { consigne, Experience, type G, type Geste, type Pt } from '../../core/scene.ts';
import { TAU, damp, rng, wrapPi } from '../../core/math.ts';
import { C, ciel, fond, grain, halo, ligne, mix, rgba, texte } from '../../art/peinture.ts';
import { note, son } from '../../sound/audio.ts';

/** Rayon par dent. */ const M = 1.3;
/** Taille des roues au repos sur le plateau. */ const REPOS = 0.68;
/** Finesse des roues gravées, en points par unité. */ const NET = 3;
interface Axe {
  x: number;
  y: number;
  /** Roues fixes ou places vides, par étage. */ roues: {
    dents: number;
    fixe: boolean;
    besoin: number;
    etage: number;
  }[];
  cadran?: 'soleil' | 'jeux' | 'lune';
}
interface Roue {
  dents: number;
  x: number;
  y: number;
  hx: number;
  hy: number;
  sur: { a: number; r: number } | null;
}
interface Plan {
  axes: Axe[];
  plateau: number[];
  /** Tours de l'année à faire, et tours que l'aiguille finale doit avoir faits. */ ans: number;
  tours: number;
  fin: number;
}
const vers = (p: Pt, d: number, deg: number) => ({
  x: p.x + Math.cos((deg * Math.PI) / 180) * d,
  y: p.y + Math.sin((deg * Math.PI) / 180) * d,
});
const f = (dents: number, etage = 0) => ({ dents, fixe: true, besoin: dents, etage }),
  v = (besoin: number, etage = 0) => ({ dents: 0, fixe: false, besoin, etage });
export const PLANS: Plan[] = (() => {
  const m = { x: -26, y: 92 };
  const p1 = vers(m, (44 + 52) * M, -38),
    p2 = vers(p1, (52 + 44) * M, -128);
  const j0 = { x: -18, y: 98 },
    j1 = vers(j0, (44 + 44) * M, -100),
    j2 = vers(j1, (14 + 56) * M, -72);
  const l0 = { x: -42, y: 98 },
    l1 = vers(l0, (44 + 44) * M, -84),
    l2 = vers(l1, (48 + 12) * M, -20),
    l3 = vers(l2, (36 + 12) * M, -78);
  return [
    {
      axes: [
        { ...m, roues: [f(44)] },
        { ...p1, roues: [v(52)] },
        { ...p2, roues: [f(44)], cadran: 'soleil' },
      ],
      plateau: [36, 52, 66],
      ans: 1,
      tours: 1,
      fin: 2,
    },
    {
      axes: [
        { ...j0, roues: [f(44)] },
        { ...j1, roues: [f(44), v(14, 1)], cadran: 'soleil' },
        { ...j2, roues: [v(56, 1)], cadran: 'jeux' },
      ],
      plateau: [40, 14, 56, 30],
      ans: 4,
      tours: 1,
      fin: 2,
    },
    {
      axes: [
        { ...l0, roues: [f(44)] },
        { ...l1, roues: [f(44), v(48, 1)], cadran: 'soleil' },
        { ...l2, roues: [v(12, 1), v(36, 2)] },
        { ...l3, roues: [f(12, 2)], cadran: 'lune' },
      ],
      plateau: [12, 36, 48, 24],
      ans: 1,
      tours: 12,
      fin: 3,
    },
  ];
})();
export class Anticythere extends Experience {
  de = 3;
  plan = PLANS[0]!;
  axes: Axe[] = [];
  plateau: Roue[] = [];
  /** Tours de manivelle, avec leur signe. */ tour = 0;
  prise: Roue | null = null;
  private mene: Pt | null = null;
  private vit = 0;
  private cran = 0;
  /** Angles de chaque axe ; null si rien ne l'entraîne. */ ang: number[] = [];
  /** Tours faits par l'aiguille finale depuis qu'elle est entraînée. */ fait = 0;
  ans = 0;
  private mal = 0;
  manche_(n: number) {
    this.plan = PLANS[n]!;
    this.axes = structuredClone(this.plan.axes);
    const N = this.plan.plateau.length;
    let x = 0;
    const l = this.plan.plateau.map((d) => Math.max(27, d * M * REPOS)),
      tot = l.reduce((a, b) => a + b * 2, 0),
      gap = Math.max(-26, (372 - tot) / Math.max(1, N - 1));
    this.plateau = this.plan.plateau.map((dents, i) => {
      const hx = -186 + x + l[i]!;
      x += l[i]! * 2 + Math.min(gap, 24);
      return { dents, x: hx, y: 420, hx, hy: 250 + (gap < 0 && i % 2 ? -8 : 8), sur: null };
    });
    const w = this.plateau.at(-1)!.hx + l.at(-1)!,
      dx = (186 - w) / 2;
    for (const r of this.plateau) r.hx += dx;
    this.tour = this.fait = this.ans = this.vit = this.mal = 0;
    this.ang = this.axes.map(() => 0);
    this.prise = this.mene = null;
    consigne.value = `machine_${n + 1}`;
  }
  get complet() {
    return this.liens().length === this.axes.length - 1;
  }
  /** Rapports de proche en proche, tant que les roues se touchent. */
  liens() {
    const o: number[] = [];
    for (let i = 0; i < this.axes.length - 1; i++) {
      const a = this.axes[i]!,
        b = this.axes[i + 1]!,
        d = Math.hypot(a.x - b.x, a.y - b.y);
      const lien = a.roues
        .flatMap((r) => b.roues.map((s) => ({ r, s })))
        .find(
          ({ r, s }) => r.etage === s.etage && r.dents > 0 && s.dents > 0 && Math.abs((r.dents + s.dents) * M - d) < 2,
        );
      if (!lien) break;
      o.push(lien.r.dents / lien.s.dents);
    }
    return o;
  }
  /** Rapport de l'aiguille finale : tours par an. */
  rapport() {
    const l = this.liens();
    return l.length === this.axes.length - 1 ? l.reduce((a, b) => a * b, 1) : 0;
  }
  /** Une roue trop grande heurte sa voisine. */
  private cogne(a: number, k: number, dents: number) {
    const A = this.axes[a]!,
      et = A.roues[k]!.etage;
    return this.axes.some(
      (b, j) =>
        Math.abs(j - a) === 1 &&
        b.roues.some(
          (r) => r.etage === et && r.dents > 0 && (r.dents + dents) * M > Math.hypot(A.x - b.x, A.y - b.y) + 2,
        ),
    );
  }
  poignee(): Pt {
    const a = this.axes[0]!;
    return vers(a, 82, ((this.tour * 360) % 360) + 60);
  }
  override down(p: Pt) {
    // une roue du plateau, ou déjà posée
    let m = 1e9;
    this.prise = null;
    for (const r of this.plateau) {
      const d = Math.hypot(r.x - p.x, r.y - p.y) - Math.max(24, r.dents * M * (r.sur ? 0.55 : REPOS));
      if (d < 6 && d < m) {
        m = d;
        this.prise = r;
      }
    }
    if (this.prise) {
      const s = this.prise.sur;
      if (s) this.axes[s.a]!.roues[s.r]!.dents = 0;
      this.prise.sur = null;
      this.fait = this.ans = 0;
      son('prend');
      return;
    }
    const a = this.axes[0]!;
    if (Math.hypot(p.x - a.x, p.y - a.y) < 125 && p.y < 214) this.mene = p;
  }
  override move(p: Pt) {
    if (this.prise) {
      this.prise.x = p.x;
      this.prise.y = p.y - 26;
      return;
    }
    if (!this.mene) return;
    const a = this.axes[0]!,
      d = wrapPi(Math.atan2(p.y - a.y, p.x - a.x) - Math.atan2(this.mene.y - a.y, this.mene.x - a.x));
    this.mene = p;
    if (Math.hypot(p.x - a.x, p.y - a.y) < 14) return;
    this.vit = d;
    this.tourne(d / TAU);
  }
  /** Fait tourner la manivelle de k tours. */
  private tourne(k: number) {
    this.tour += k;
    const q = Math.floor(this.tour * 24);
    if (q !== this.cran) son('cran');
    this.cran = q;
    let s = 1,
      w = 1;
    this.ang[0] = this.tour * TAU;
    for (const [i, r] of this.liens().entries()) {
      w *= r;
      s = -s;
      this.ang[i + 1]! += k * TAU * w * s;
    }
    if (this.pause) return;
    const r = this.rapport();
    if (!r) return;
    this.ans += Math.abs(k);
    this.fait += Math.abs(k) * r;
    const P = this.plan;
    if (this.fait >= P.tours && this.ans > 0.05) {
      if (Math.abs(this.ans - P.ans * (this.fait / P.tours)) < 0.12 * P.ans) {
        this.mene = null;
        note([64, 69, 71, 76], 0.5);
        void this.gagne(2.2);
      } else this.rate();
    } else if (this.ans > P.ans * 1.15) this.rate();
  }
  /** Tout tourne, mais pas au bon rythme. */
  private rate() {
    this.ans = this.fait = 0;
    this.mal = 1;
    consigne.value = 'machine_rythme';
    son('non');
  }
  override up() {
    const r = this.prise;
    this.prise = this.mene = null;
    if (!r) return;
    let b: { a: number; r: number } | null = null,
      m = 42;
    this.axes.forEach((A, a) =>
      A.roues.forEach((q, k) => {
        const d = Math.hypot(A.x - r.x, A.y - r.y);
        if (
          !q.fixe &&
          !q.dents &&
          (d < m - 0.01 ||
            (d < m + 0.5 &&
              Math.abs(q.besoin - r.dents) < Math.abs((b ? this.axes[b.a]!.roues[b.r]!.besoin : 999) - r.dents)))
        ) {
          m = d;
          b = { a, r: k };
        }
      }),
    );
    if (!b) return;
    const { a, r: k } = b as { a: number; r: number };
    if (this.cogne(a, k, r.dents)) {
      son('non');
      this.mal = 1;
      return;
    }
    this.axes[a]!.roues[k]!.dents = r.dents;
    r.sur = b;
    son('pose');
    if (this.complet) consigne.value = 'machine_tourne';
  }
  override update(dt: number) {
    this.mal = Math.max(0, this.mal - dt * 1.8);
    for (const r of this.plateau) {
      if (r === this.prise) continue;
      const A = r.sur && this.axes[r.sur.a]!;
      r.x = damp(r.x, A ? A.x : r.hx, 13, dt);
      r.y = damp(r.y, A ? A.y : r.hy, 13, dt);
    }
    // la manivelle garde un peu d'élan ; une fois réussie, elle tourne seule
    if (this.pause) this.tourne(dt * 0.16);
    else if (!this.mene && Math.abs(this.vit) > 0.001) {
      this.vit *= Math.exp(-5 * dt);
      this.tourne((this.vit / TAU) * 0.4);
    }
  }
  override montre(): Geste | null {
    for (const [a, A] of this.axes.entries())
      for (const [k, q] of A.roues.entries()) {
        if (q.fixe || q.dents === q.besoin) continue;
        const r = this.plateau.find(
          (z) => z.dents === q.besoin && !(z.sur && this.axes[z.sur.a]!.roues[z.sur.r]!.besoin === z.dents),
        );
        // place occupée par une autre roue : montrer d'abord de l'ôter
        if (q.dents) {
          const z = this.plateau.find((y) => y.sur?.a === a && y.sur.r === k)!;
          return {
            path: [
              { x: z.x, y: z.y },
              { x: z.hx, y: z.hy + 26 },
            ],
            s: 1.2,
            tient: { leve: 26, dessine: (g) => this.roue(g, 0, 0, z.dents, 0.2, '#ecc070') },
          };
        }
        if (r)
          return {
            path: [
              { x: r.x, y: r.y },
              { x: A.x, y: A.y + 26 },
            ],
            s: 1.4,
            tient: { leve: 26, dessine: (g) => this.roue(g, 0, 0, r.dents, 0.2, '#ecc070') },
          };
      }
    const c = this.axes[0]!,
      p: Pt[] = [],
      a0 = ((this.tour * 360) % 360) + 60;
    for (let i = 0; i <= 30; i++) p.push(vers(c, 82, a0 + i * 12));
    return { path: p, s: 1.8 };
  }
  private roue(g: G, x: number, y: number, dents: number, a: number, c: string, o = 1) {
    const r = dents * M,
      R = r + 4,
      k = `${dents}${c}`;
    let im = this.graves.get(k);
    if (!im) {
      im = document.createElement('canvas');
      im.width = im.height = Math.ceil(R * 2 * NET);
      const q = im.getContext('2d')!;
      q.scale(NET, NET);
      q.translate(R, R);
      this.grave(q, dents, c);
      this.graves.set(k, im);
    }
    g.save();
    g.globalAlpha *= o;
    g.fillStyle = 'rgba(0,0,0,.26)';
    g.beginPath();
    g.arc(x + 2, y + 4, r, 0, 7);
    g.arc(x + 2, y + 4, r > 30 ? r - 9 : 0, 7, 0, true);
    g.fill();
    g.translate(x, y);
    g.rotate(a);
    g.drawImage(im, -R, -R, R * 2, R * 2);
    g.restore();
  }
  private graves = new Map<string, HTMLCanvasElement>();
  private grave(g: G, n: number, c: string) {
    const r = n * M;
    g.beginPath();
    for (let i = 0; i < n; i++) {
      const p = (i / n) * TAU,
        q = TAU / n;
      g.lineTo(Math.cos(p) * (r - 2.6), Math.sin(p) * (r - 2.6));
      g.lineTo(Math.cos(p + q * 0.34) * (r + 2.4), Math.sin(p + q * 0.34) * (r + 2.4));
      g.lineTo(Math.cos(p + q * 0.62) * (r + 2.4), Math.sin(p + q * 0.62) * (r + 2.4));
    }
    g.closePath();
    // jour entre les rayons
    if (r > 30)
      for (let i = 0; i < 4; i++) {
        const p = (i / 4) * TAU + 0.18,
          q = ((i + 1) / 4) * TAU - 0.18;
        g.moveTo(Math.cos(p) * (r - 11), Math.sin(p) * (r - 11));
        g.arc(0, 0, r - 11, p, q);
        g.arc(0, 0, r * 0.26, q - 0.12, p + 0.12, true);
        g.closePath();
      }
    const l = g.createLinearGradient(-r, -r, r, r);
    l.addColorStop(0, mix(c, '#fff3c9', 0.55));
    l.addColorStop(0.5, c);
    l.addColorStop(1, mix(c, '#2a1a12', 0.5));
    g.fillStyle = l;
    g.fill('evenodd');
    g.strokeStyle = 'rgba(60,32,14,.55)';
    g.lineWidth = 0.8;
    g.stroke();
    // un cercle gravé, l'axe, et un point d'émail qui aide à voir tourner
    if (r > 30) {
      g.strokeStyle = 'rgba(70,40,18,.4)';
      g.beginPath();
      g.arc(0, 0, r - 7.5, 0, 7);
      g.stroke();
    }
    g.fillStyle = '#3a2618';
    g.beginPath();
    g.arc(0, 0, Math.min(4.5, r * 0.32), 0, 7);
    g.fill();
    g.fillStyle = 'rgba(244,236,221,.92)';
    g.beginPath();
    g.arc(r - 6, 0, 2.1, 0, 7);
    g.fill();
  }
  private cadran(g: G, A: Axe, i: number) {
    const seul = i === this.axes.length - 1,
      r = A.cadran === 'soleil' ? 72 : A.cadran === 'jeux' ? 88 : 46,
      a = this.ang[i]!;
    g.save();
    g.translate(A.x, A.y);
    g.strokeStyle = 'rgba(240,222,180,.8)';
    g.lineWidth = 1.4;
    // un seul cadran gravé : celui que le joueur doit faire tourner
    for (const q of seul ? [r, r + 13] : []) {
      g.beginPath();
      g.arc(0, 0, q, 0, 7);
      g.stroke();
    }
    const n = A.cadran === 'jeux' ? 4 : 12;
    for (let k = 0; seul && k < n; k++) {
      const p = (k / n) * TAU - Math.PI / 2;
      ligne(g, [
        [Math.cos(p) * r, Math.sin(p) * r],
        [Math.cos(p) * (r + 13), Math.sin(p) * (r + 13)],
      ]);
      g.stroke();
    }
    if (A.cadran === 'jeux') {
      // quatre ans d'un concours à l'autre
      for (let k = 0; k < 4; k++) {
        const p = ((k + 0.5) / 4) * TAU - Math.PI / 2;
        texte(g, ['Α', 'Β', 'Γ', 'Δ'][k]!, Math.cos(p) * (r + 6.5), Math.sin(p) * (r + 6.5), 13, C.papier, { f: 'g' });
      }
    }
    if (A.cadran === 'lune') {
      // la phase suit le tour de l'aiguille
      const p = Math.abs(a) % TAU,
        R = 17;
      halo(g, 0, 0, 44, '#dfe8f2', 0.35);
      g.fillStyle = '#26303f';
      g.beginPath();
      g.arc(0, 0, R, 0, 7);
      g.fill();
      g.fillStyle = '#f1ece0';
      g.beginPath();
      const k = Math.cos(p),
        d = p < Math.PI;
      g.arc(0, 0, R, -Math.PI / 2, Math.PI / 2, !d);
      g.ellipse(0, 0, Math.abs(k) * R, R, 0, Math.PI / 2, -Math.PI / 2, d === k > 0);
      g.fill();
    } else {
      g.rotate(a - Math.PI / 2);
      g.strokeStyle = '#fff3d6';
      g.lineWidth = 3;
      g.lineCap = 'round';
      ligne(g, [
        [-12, 0],
        [r - 4, 0],
      ]);
      g.stroke();
      if (A.cadran === 'soleil') {
        halo(g, r - (seul ? 6 : 20), 0, 22, '#ffd47a', 0.9);
        g.fillStyle = '#ffd98a';
        g.beginPath();
        g.arc(r - (seul ? 6 : 20), 0, 7, 0, 7);
        g.fill();
      }
    }
    g.restore();
  }
  draw(g: G) {
    const { w, h } = this;
    fond(g, 'machine', w, h, (q) => {
      ciel(q, w, h, [0, '#10231f'], [0.5, '#1c3a37'], [1, '#0d1b1c']);
      halo(q, w / 2, h * 0.42, h * 0.5, '#4a7a68', 0.35);
      // plaque de bronze oxydé par la mer
      const r = rng(7);
      for (let i = 0; i < 150; i++) {
        q.fillStyle = r() < 0.5 ? `rgba(110,170,150,${r() * 0.08})` : `rgba(190,120,60,${r() * 0.07})`;
        q.beginPath();
        q.ellipse(r() * w, r() * h, 6 + r() * 40, 4 + r() * 24, r() * 3, 0, 7);
        q.fill();
      }
      grain(q, w, h, 0.18);
    });
    this.inBox(g, () => {
      g.save();
      g.translate(Math.sin(this.mal * 34) * this.mal * 5, 0);
      const lia = this.liens().length;
      // axes vides : l'emplacement appelle sa roue
      this.axes.forEach((A) => {
        const vide = A.roues.find((r) => !r.dents);
        if (!vide) return;
        const p = 0.5 + 0.5 * Math.sin(this.t * 3);
        g.strokeStyle = `rgba(255,226,160,${0.45 + p * 0.4})`;
        g.setLineDash([4, 6]);
        g.lineWidth = 1.8;
        g.beginPath();
        g.arc(A.x, A.y, 21 + p * 2, 0, 7);
        g.stroke();
        g.setLineDash([]);
        g.fillStyle = '#ffe2a0';
        g.beginPath();
        g.arc(A.x, A.y, 4.5, 0, 7);
        g.fill();
      });
      const T = ['#a97838', '#cf9a4c', '#e4b868'];
      for (const et of [0, 1, 2])
        this.axes.forEach((A, i) => {
          for (const r of A.roues) {
            if (r.etage !== et || !r.dents) continue;
            const z = this.plateau.find((q) => q.sur && this.axes[q.sur.a] === A && A.roues[q.sur.r] === r);
            // engrener : décaler d'une demi-dent un axe sur deux
            this.roue(
              g,
              z ? z.x : A.x,
              z ? z.y : A.y,
              r.dents,
              this.ang[i]! + (i % 2 ? Math.PI / r.dents : 0),
              T[et]!,
              i && i > lia ? 0.75 : 1,
            );
          }
        });
      this.axes.forEach((A, i) => A.cadran && this.cadran(g, A, i));
      // manivelle
      const c = this.axes[0]!,
        p = this.poignee();
      g.strokeStyle = 'rgba(255,240,205,.2)';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(c.x, c.y, 82, 0, 7);
      g.stroke();
      g.strokeStyle = '#6d4526';
      g.lineWidth = 9;
      g.lineCap = 'round';
      ligne(g, [
        [c.x, c.y],
        [p.x, p.y],
      ]);
      g.stroke();
      g.strokeStyle = '#b98146';
      g.lineWidth = 4;
      g.stroke();
      g.fillStyle = '#f4ecdd';
      g.beginPath();
      g.arc(p.x, p.y, 13, 0, 7);
      g.fill();
      g.fillStyle = C.cuivre;
      g.beginPath();
      g.arc(p.x, p.y, 8, 0, 7);
      g.fill();
      g.restore();
      for (const r of this.plateau) {
        if (r.sur || r === this.prise) continue;
        g.save();
        g.translate(r.x, r.y);
        g.scale(REPOS, REPOS);
        this.roue(g, 0, 0, r.dents, 0.2, '#d8a557');
        g.restore();
      }
      if (this.prise) {
        halo(g, this.prise.x, this.prise.y, this.prise.dents * M + 26, '#ffe2a0', 0.4);
        this.roue(g, this.prise.x, this.prise.y, this.prise.dents, 0.2, '#ecc070');
      }
      // tours comptés, là où le rythme est la question
      if (this.manche && this.complet && !this.pause) {
        const P = this.plan,
          n = P.tours > 1 ? P.tours : P.ans,
          k = P.tours > 1 ? this.fait : this.ans;
        for (let i = 0; i < n; i++) {
          const x = (i - (n - 1) / 2) * 17;
          g.fillStyle = rgba('#ffe2a0', i < Math.floor(k + 0.02) ? 1 : 0.24);
          g.beginPath();
          g.arc(x, 196, 5, 0, 7);
          g.fill();
        }
      }
    });
  }
}
