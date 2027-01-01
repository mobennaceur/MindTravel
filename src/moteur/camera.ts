/* La caméra : des cadrages composés, des trajets doux, une secousse. Elle ne tourne jamais toute seule. */
import { borne, suit } from './calcul.ts';
import { inverse, mul, perspective, place, regarde, vers, type M4, type V3 } from './maths.ts';

/** Un cadrage : d'où, vers où, avec quelle focale (24 mm de haut, comme un appareil photo). `large` : mètres à garder visibles au point regardé. */
export type Cadrage = { de: V3; a: V3; f: number; large?: number; haut?: number };
const doux = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
export class Camera {
  c: Cadrage;
  w = 1;
  h = 1;
  n = 1.5;
  fin = 1500;
  V!: M4;
  P!: M4;
  VP!: M4;
  IV!: M4;
  /** Longueur focale en pixels du dessin, pour une image haute de h. */
  foc = 1;
  secousse = 0;
  private de: Cadrage | null = null;
  private vers: Cadrage | null = null;
  private t = 0;
  private d = 1;
  private cb: (() => void) | null = null;
  constructor(c: Cadrage) {
    this.c = c;
    this.calcule(0);
  }
  pose(c: Cadrage) {
    this.c = c;
    this.de = this.vers = null;
  }
  va(c: Cadrage, d = 1.2, cb?: () => void) {
    this.de = this.c;
    this.vers = c;
    this.t = 0;
    this.d = d;
    this.cb = cb ?? null;
  }
  get enRoute() {
    return !!this.vers;
  }
  avance(dt: number, temps: number) {
    if (this.vers && this.de) {
      this.t = Math.min(1, this.t + dt / this.d);
      const k = doux(this.t),
        a = this.de,
        b = this.vers,
        m = (x = 0, y = 0) => x + (y - x) * k;
      this.c = { de: vers(a.de, b.de, k), a: vers(a.a, b.a, k), f: m(a.f, b.f), large: m(a.large, b.large), haut: m(a.haut, b.haut) };
      if (this.t >= 1) {
        this.c = b;
        this.de = this.vers = null;
        const f = this.cb;
        this.cb = null;
        f?.();
      }
    }
    this.secousse = suit(this.secousse, 0, 4, dt);
    this.calcule(temps);
  }
  calcule(temps: number) {
    const { c, w, h } = this,
      asp = w / h,
      s = this.secousse,
      o: V3 = s > 0.002 ? [c.de[0] + Math.sin(temps * 47) * s, c.de[1], c.de[2] + Math.cos(temps * 53) * s * 0.7] : c.de;
    let fy = 2 * Math.atan(12 / c.f);
    if (c.large) {
      // un écran étroit recule l'angle plutôt que de couper la scène ; un écran large garde la hauteur composée
      const dist = Math.hypot(c.a[0] - o[0], c.a[1] - o[1], c.a[2] - o[2]),
        besoin = 2 * Math.atan(c.large / 2 / dist / asp);
      fy = borne(Math.max(fy, besoin), 0.1, 2.2);
    }
    this.V = regarde(o, c.a);
    this.P = perspective(fy, asp, this.n, this.fin, 0, c.haut ?? 0);
    this.VP = mul(this.P, this.V);
    this.IV = inverse(this.VP);
    this.foc = h / 2 / Math.tan(fy / 2);
  }
  /** Du monde à l'écran, en pixels de page. */
  ecran(p: V3): [number, number, number] {
    const [x, y, , q] = place(this.VP, p);
    return [(x / q + 1) * 0.5 * this.w, (1 - y / q) * 0.5 * this.h, q];
  }
  /** Le point du monde sous le doigt, à la hauteur z. */
  sol(sx: number, sy: number, z = 0): V3 {
    const X = (sx / this.w) * 2 - 1,
      Y = 1 - (sy / this.h) * 2,
      a = place(this.IV, [X, Y, -1]),
      b = place(this.IV, [X, Y, 1]),
      p: V3 = [a[0] / a[3], a[1] / a[3], a[2] / a[3]],
      q: V3 = [b[0] / b[3], b[1] / b[3], b[2] / b[3]],
      k = (z - p[2]) / (q[2] - p[2] || 1e-9);
    return vers(p, q, k);
  }
}
