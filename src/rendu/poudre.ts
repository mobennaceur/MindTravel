/* Poussière, paille, gouttes, étincelles, chiffres qui montent : tout ce qui vit une seconde. */
import type { Peintre } from './peintre.ts';

type Grain = {
  nom: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  g: number;
  s0: number;
  s1: number;
  r: number;
  vr: number;
  c: readonly [number, number, number];
  a: number;
  t: number;
  d: number;
  frein: number;
  mot?: string;
};
export type Teinte = readonly [number, number, number];
const c = (h: string): Teinte => [
  parseInt(h.slice(1, 3), 16) / 255,
  parseInt(h.slice(3, 5), 16) / 255,
  parseInt(h.slice(5, 7), 16) / 255,
];
export const OCRE = c('#e8c691'),
  BLANC = c('#ffffff'),
  OR = c('#ffd23f'),
  EAU = c('#a6ecff'),
  BOUE = c('#7a5138'),
  PAILLE = c('#ffd96b'),
  BRIQUE = c('#c97a45'),
  FETE = ['#ff5a4e', '#ffd23f', '#17c3b2', '#2f6fe8', '#ffffff'].map(c);
export class Poudre {
  l: Grain[] = [];
  constructor(private r = Math.random) {}
  met(g: Partial<Grain> & { nom: string; x: number; y: number }) {
    if (this.l.length > 420) this.l.shift();
    this.l.push({
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      g: 0,
      s0: 1,
      s1: 1,
      r: 0,
      vr: 0,
      c: BLANC,
      a: 1,
      t: 0,
      d: 0.7,
      frein: 0,
      ...g,
    });
  }
  private h(a: number, b: number) {
    return a + (b - a) * this.r();
  }
  /** Un nuage de poussière qui s'écarte du sol. X et Y en pixels de l'image du sol. */
  poussiere(X: number, Y: number, larg = 60, n = 10, col: Teinte = OCRE, s = 0.7) {
    for (let i = 0; i < n; i++) {
      const a = this.h(0, 6.28),
        k = this.h(0.3, 1);
      this.met({
        nom: 'fumee',
        x: X + Math.cos(a) * larg * k,
        y: Y + Math.sin(a) * larg * k * 0.66,
        z: this.h(0, 14),
        vx: Math.cos(a) * larg * this.h(0.5, 1.4),
        vy: Math.sin(a) * larg * this.h(0.3, 0.9),
        vz: this.h(12, 70),
        frein: 3,
        s0: s * this.h(0.35, 0.7),
        s1: s * this.h(0.8, 1.35),
        r: this.h(0, 6),
        vr: this.h(-1, 1),
        c: col,
        a: 0.85,
        d: this.h(0.45, 0.95),
      });
    }
  }
  gerbe(
    nom: string,
    X: number,
    Y: number,
    n: number,
    cs: readonly Teinte[],
    o: { v?: number; h?: number; z?: number; s?: number; g?: number; d?: number } = {},
  ) {
    for (let i = 0; i < n; i++) {
      const a = this.h(0, 6.28),
        v = (o.v ?? 120) * this.h(0.3, 1);
      this.met({
        nom,
        x: X,
        y: Y,
        z: o.z ?? 20,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v * 0.6,
        vz: (o.h ?? 260) * this.h(0.6, 1.1),
        g: o.g ?? 700,
        s0: (o.s ?? 0.5) * this.h(0.7, 1.2),
        s1: (o.s ?? 0.5) * 0.6,
        r: this.h(0, 6),
        vr: this.h(-9, 9),
        c: cs[(this.r() * cs.length) | 0]!,
        d: (o.d ?? 0.8) * this.h(0.7, 1.2),
      });
    }
  }
  etincelles(X: number, Y: number, larg: number, haut: number, n = 8, col: Teinte = OR) {
    for (let i = 0; i < n; i++)
      this.met({
        nom: 'eclat',
        x: X + this.h(-larg, larg),
        y: Y,
        z: this.h(haut * 0.1, haut),
        vz: 26,
        s0: this.h(0.35, 0.9),
        s1: 0,
        r: this.h(-0.3, 0.3),
        vr: this.h(-2, 2),
        c: col,
        t: -this.h(0, 0.35),
        d: this.h(0.4, 0.8),
      });
  }
  anneau(X: number, Y: number, s: number, col: Teinte = BLANC, d = 0.5) {
    this.met({ nom: 'anneau', x: X, y: Y, s0: s * 0.3, s1: s, c: col, a: 0.9, d });
  }
  mot(t: string, X: number, Y: number, col: Teinte = BLANC, s = 0.62) {
    this.met({ nom: 'c0', mot: t, x: X, y: Y, z: 40, vz: 92, frein: 1.6, s0: s, s1: s, c: col, d: 1.05 });
  }
  avance(dt: number) {
    for (let i = this.l.length - 1; i >= 0; i--) {
      const g = this.l[i]!;
      g.t += dt;
      if (g.t < 0) continue;
      if (g.t >= g.d) {
        this.l.splice(i, 1);
        continue;
      }
      const f = Math.exp(-g.frein * dt);
      g.vx *= f;
      g.vy *= f;
      g.vz = g.vz * f - g.g * dt;
      g.x += g.vx * dt;
      g.y += g.vy * dt;
      g.z += g.vz * dt;
      if (g.z < 0 && g.g) {
        g.z = 0;
        g.vz *= -0.3;
        g.vx *= 0.5;
        g.vy *= 0.5;
      }
      g.r += g.vr * dt;
    }
  }
  dessine(p: Peintre) {
    for (const g of this.l) {
      if (g.t < 0) continue;
      const k = g.t / g.d,
        s = g.s0 + (g.s1 - g.s0) * (1 - (1 - k) ** 2),
        a = g.a * (k < 0.12 && !g.mot ? k / 0.12 : k > 0.6 ? (1 - k) / 0.4 : 1);
      if (g.mot) {
        const e = s * (k < 0.18 ? 0.6 + (k / 0.18) * 0.6 : k < 0.3 ? 1.2 - ((k - 0.18) / 0.12) * 0.2 : 1);
        [...g.mot].forEach((c2, i) =>
          p.dessus.met(p.img['c' + c2], g.x + (i - (g.mot!.length - 1) / 2) * 42 * e, g.y - g.z, 0, {
            sx: e,
            sy: e,
            r: g.c[0],
            v: g.c[1],
            b: g.c[2],
            a,
          }),
        );
      } else
        p.dessus.met(p.img[g.nom], g.x, g.y - g.z, 0, {
          sx: s,
          sy: s,
          tourne: g.nom === 'anneau' ? 0 : g.r,
          r: g.c[0],
          v: g.c[1],
          b: g.c[2],
          a,
        });
    }
  }
}
