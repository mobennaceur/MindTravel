/* Fabrique de géométrie : tout le décor est construit par le code, sans modèle externe.
   Chaque sommet porte : position, normale, couleur (sRGB), uv en mètres, et un quadruplet « ax » :
   [ouverture au ciel, couche de matière, degré de certitude pour la Lentille, balancement au vent]. */
import { BufferAttribute, BufferGeometry, Color, Matrix4, Vector3 } from 'three';

export const LAYER = {
  stone: 0,
  brick: 1,
  plaster: 2,
  wood: 3,
  cloth: 4,
  sand: 5,
  pot: 6,
  reed: 7,
  rope: 8,
  palm: 9,
  soil: 10,
  flat: 11,
  chips: 12,
  polish: 13,
  metal: 14,
  marble: 15,
} as const;
export type Layer = keyof typeof LAYER;
/** Taille en mètres couverte par une tuile de matière. */
export const TILE: Record<Layer, number> = {
  stone: 1.6,
  brick: 1.3,
  plaster: 2.4,
  wood: 0.8,
  cloth: 0.2,
  sand: 2.6,
  pot: 0.5,
  reed: 0.9,
  rope: 0.12,
  palm: 0.9,
  soil: 3.2,
  flat: 1,
  chips: 2.4,
  polish: 1.1,
  metal: 0.4,
  marble: 2.6,
};
/** Degré de certitude historique montré par la Lentille. 0 : rien à dire. */
export const CERT = { none: 0, etabli: 1, hypothese: 2, debattu: 3, fiction: 4, anachronisme: 5 } as const;
export type Cert = keyof typeof CERT;

class Grow {
  a: Float32Array;
  n = 0;
  constructor(c = 3072) {
    this.a = new Float32Array(c);
  }
  room(k: number) {
    if (this.n + k > this.a.length) {
      const b = new Float32Array(Math.max(this.a.length * 2, this.n + k));
      b.set(this.a);
      this.a = b;
    }
  }
}
const _v = new Vector3(),
  _c = new Color(),
  _a = new Vector3(),
  _b = new Vector3(),
  _n = new Vector3();
export type V3 = readonly [number, number, number];

export class Mesher {
  private p = new Grow();
  private no = new Grow();
  private co = new Grow();
  private u = new Grow();
  private x = new Grow();
  private ix: number[] = [];
  count = 0;
  private stack: Matrix4[] = [];
  m = new Matrix4();
  private flip = false;
  private cr = 1;
  private cg = 1;
  private cb = 1;
  private lay = LAYER.flat as number;
  private tile = 1;
  private ce = 0;
  private sw = 0;
  private aoV = 1;
  private jit = 0;
  private js = 1;

  /* ---- état courant ---- */
  color(hex: string | number, jitter = 0) {
    const o = { r: 0, g: 0, b: 0 };
    _c.set(hex as string).getRGB(o, 'srgb');
    this.cr = o.r;
    this.cg = o.g;
    this.cb = o.b;
    this.jit = jitter;
    return this;
  }
  mat(l: Layer, scale = 1) {
    this.lay = LAYER[l];
    this.tile = 1 / (TILE[l] * scale);
    return this;
  }
  cert(c: Cert) {
    this.ce = CERT[c];
    return this;
  }
  sway(s: number) {
    this.sw = s;
    return this;
  }
  ao(v: number) {
    this.aoV = v;
    return this;
  }
  push() {
    this.stack.push(this.m.clone());
    return this;
  }
  pop() {
    this.m.copy(this.stack.pop()!);
    this.flip = this.m.determinant() < 0;
    return this;
  }
  move(x: number, y: number, z: number) {
    this.m.multiply(_t.makeTranslation(x, y, z));
    return this;
  }
  rotY(a: number) {
    this.m.multiply(_t.makeRotationY(a));
    return this;
  }
  rotX(a: number) {
    this.m.multiply(_t.makeRotationX(a));
    return this;
  }
  rotZ(a: number) {
    this.m.multiply(_t.makeRotationZ(a));
    return this;
  }
  scale(x: number, y = x, z = x) {
    this.m.multiply(_t.makeScale(x, y, z));
    this.flip = this.m.determinant() < 0;
    return this;
  }
  call(fn: () => void) {
    fn();
    return this;
  }
  at(x: number, y: number, z: number, ry: number, fn: () => void) {
    this.push().move(x, y, z).rotY(ry);
    fn();
    this.pop();
    return this;
  }

  /* ---- sommets ---- */
  private rnd() {
    this.js = (Math.imul(this.js, 1103515245) + 12345) >>> 0;
    return this.js / 4294967296;
  }
  vert(
    x: number,
    y: number,
    z: number,
    nx: number,
    ny: number,
    nz: number,
    u: number,
    v: number,
    tint = 1,
    ao = this.aoV,
  ) {
    this.p.room(3);
    this.no.room(3);
    this.co.room(3);
    this.u.room(2);
    this.x.room(4);
    _v.set(x, y, z).applyMatrix4(this.m);
    const p = this.p;
    p.a[p.n++] = _v.x;
    p.a[p.n++] = _v.y;
    p.a[p.n++] = _v.z;
    _v.set(nx, ny, nz).transformDirection(this.m);
    const n = this.no;
    n.a[n.n++] = _v.x;
    n.a[n.n++] = _v.y;
    n.a[n.n++] = _v.z;
    const c = this.co;
    c.a[c.n++] = this.cr * tint;
    c.a[c.n++] = this.cg * tint;
    c.a[c.n++] = this.cb * tint;
    const t = this.u;
    t.a[t.n++] = u * this.tile;
    t.a[t.n++] = v * this.tile;
    const q = this.x;
    q.a[q.n++] = ao;
    q.a[q.n++] = this.lay;
    q.a[q.n++] = this.ce;
    q.a[q.n++] = this.sw;
    return this.count++;
  }
  tri(a: number, b: number, c: number) {
    if (this.flip) this.ix.push(a, c, b);
    else this.ix.push(a, b, c);
  }
  private tint() {
    return this.jit ? 1 + (this.rnd() - 0.5) * this.jit : 1;
  }

  /** Quadrilatère a b c d (sens direct vu de face), découpé en su x sv, uv en mètres. */
  quad(a: V3, b: V3, c: V3, d: V3, su = 1, sv = 1, tint = this.tint()) {
    _a.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    _b.set(d[0] - a[0], d[1] - a[1], d[2] - a[2]);
    const lu = _a.length(),
      lv = _b.length();
    _n.crossVectors(_a, _b).normalize();
    const nx = _n.x,
      ny = _n.y,
      nz = _n.z,
      base = this.count,
      ou = this.jit ? this.rnd() * 3 : 0,
      ov = this.jit ? this.rnd() * 3 : 0;
    for (let j = 0; j <= sv; j++)
      for (let i = 0; i <= su; i++) {
        const s = i / su,
          t = j / sv,
          k = (1 - s) * (1 - t),
          l = s * (1 - t),
          m = s * t,
          n = (1 - s) * t;
        this.vert(
          a[0] * k + b[0] * l + c[0] * m + d[0] * n,
          a[1] * k + b[1] * l + c[1] * m + d[1] * n,
          a[2] * k + b[2] * l + c[2] * m + d[2] * n,
          nx,
          ny,
          nz,
          s * lu + ou,
          t * lv + ov,
          tint,
        );
      }
    for (let j = 0; j < sv; j++)
      for (let i = 0; i < su; i++) {
        const o = base + j * (su + 1) + i;
        this.tri(o, o + 1, o + su + 2);
        this.tri(o, o + su + 2, o + su + 1);
      }
    return this;
  }
  /** Pavé posé sur y = 0, centré en x et z. bevel : arête abattue ; taper : rétrécissement du haut ; sub : pas maximal du maillage. */
  box(
    w: number,
    h: number,
    d: number,
    o: { bevel?: number; taper?: number; sub?: number; bottom?: boolean; top?: boolean } = {},
  ) {
    const b = Math.min(o.bevel ?? 0, w / 3, h / 3, d / 3),
      tp = o.taper ?? 0,
      sub = o.sub ?? 1e9,
      W = w / 2,
      D = d / 2,
      t = this.tint(),
      n = (l: number) => Math.max(1, Math.min(24, Math.round(l / sub)));
    const X = (s: number, y: number) => s * (W - tp * (y / h)),
      Z = (s: number, y: number) => s * (D - tp * (y / h)),
      y0 = 0,
      y1 = h,
      q = (a: V3, bb: V3, c: V3, dd: V3, su: number, sv: number) => this.quad(a, bb, c, dd, su, sv, t);
    const bx = b,
      nw = n(w),
      nh = n(h),
      nd = n(d),
      lo = b,
      hi = h - b;
    q(
      [X(-1, lo) + bx, lo, Z(1, lo)],
      [X(1, lo) - bx, lo, Z(1, lo)],
      [X(1, hi) - bx, hi, Z(1, hi)],
      [X(-1, hi) + bx, hi, Z(1, hi)],
      nw,
      nh,
    );
    q(
      [X(1, lo) - bx, lo, Z(-1, lo)],
      [X(-1, lo) + bx, lo, Z(-1, lo)],
      [X(-1, hi) + bx, hi, Z(-1, hi)],
      [X(1, hi) - bx, hi, Z(-1, hi)],
      nw,
      nh,
    );
    q(
      [X(1, lo), lo, Z(1, lo) - bx],
      [X(1, lo), lo, Z(-1, lo) + bx],
      [X(1, hi), hi, Z(-1, hi) + bx],
      [X(1, hi), hi, Z(1, hi) - bx],
      nd,
      nh,
    );
    q(
      [X(-1, lo), lo, Z(-1, lo) + bx],
      [X(-1, lo), lo, Z(1, lo) - bx],
      [X(-1, hi), hi, Z(1, hi) - bx],
      [X(-1, hi), hi, Z(-1, hi) + bx],
      nd,
      nh,
    );
    if (o.top !== false)
      q(
        [X(-1, y1) + bx, y1, Z(1, y1) - bx],
        [X(1, y1) - bx, y1, Z(1, y1) - bx],
        [X(1, y1) - bx, y1, Z(-1, y1) + bx],
        [X(-1, y1) + bx, y1, Z(-1, y1) + bx],
        nw,
        nd,
      );
    if (o.bottom)
      q(
        [X(-1, y0) + bx, y0, Z(-1, y0) + bx],
        [X(1, y0) - bx, y0, Z(-1, y0) + bx],
        [X(1, y0) - bx, y0, Z(1, y0) - bx],
        [X(-1, y0) + bx, y0, Z(1, y0) - bx],
        nw,
        nd,
      );
    if (b > 0) {
      const S = [
        [1, 1],
        [1, -1],
        [-1, -1],
        [-1, 1],
      ] as const;
      for (let i = 0; i < 4; i++) {
        const [sx, sz] = S[i]!,
          [tx, tz] = S[(i + 1) % 4]!; // arêtes verticales puis chanfreins haut et bas
        const e = (s: number, u: number, y: number, side: 'x' | 'z'): V3 =>
          side === 'x' ? [X(s, y), y, Z(u, y) - u * bx] : [X(s, y) - s * bx, y, Z(u, y)];
        const first = i % 2 === 0;
        const A = first ? e(sx, sz, lo, 'z') : e(sx, sz, lo, 'x'),
          B = first ? e(sx, sz, lo, 'x') : e(sx, sz, lo, 'z'),
          C = first ? e(sx, sz, hi, 'x') : e(sx, sz, hi, 'z'),
          DD = first ? e(sx, sz, hi, 'z') : e(sx, sz, hi, 'x');
        q(A, B, C, DD, 1, nh);
        const along = first ? 'x' : 'z',
          P = e(sx, sz, hi, along),
          Q = e(tx, tz, hi, along),
          top = (s: number, u: number): V3 => [X(s, y1) - s * bx, y1, Z(u, y1) - u * bx],
          len = first ? nd : nw;
        q(P, Q, top(tx, tz), top(sx, sz), len, 1);
        const T = top(sx, sz);
        const cA = e(sx, sz, hi, first ? 'z' : 'x'),
          cB = P;
        this.flat3(cA, cB, T, t);
        if (o.bottom) {
          const P0 = e(sx, sz, lo, along),
            Q0 = e(tx, tz, lo, along),
            bt = (s: number, u: number): V3 => [X(s, 0) - s * bx, 0, Z(u, 0) - u * bx];
          q(Q0, P0, bt(sx, sz), bt(tx, tz), len, 1);
          this.flat3(e(sx, sz, lo, along), e(sx, sz, lo, first ? 'z' : 'x'), bt(sx, sz), t);
        }
      }
    }
    return this;
  }
  flat3(a: V3, b: V3, c: V3, tint = this.tint()) {
    _a.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    _b.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
    _n.crossVectors(_a, _b).normalize();
    const { x, y, z } = _n;
    const i = this.vert(...a, x, y, z, a[0] + a[2], a[1], tint),
      j = this.vert(...b, x, y, z, b[0] + b[2], b[1], tint),
      k = this.vert(...c, x, y, z, c[0] + c[2], c[1], tint);
    this.tri(i, j, k);
    return this;
  }

  /** Nappe lissée : rangées de points de même longueur ; les normales viennent de la surface. closeU raccorde la fin et le début de chaque rangée. */
  loft(
    rows: V3[][],
    o: {
      closeU?: boolean;
      capStart?: boolean;
      capEnd?: boolean;
      uv?: (i: number, j: number) => readonly [number, number];
      tint?: (i: number, j: number) => number;
      twoSided?: boolean;
    } = {},
  ) {
    const R = rows.length,
      C = rows[0]!.length,
      cu = !!o.closeU,
      W = cu ? C + 1 : C,
      base = this.count,
      t = this.tint(),
      nr = new Vector3(),
      A = new Vector3(),
      B = new Vector3();
    let vAcc = 0;
    const P = (r: number, c: number) => rows[r]![cu ? ((c % C) + C) % C : Math.min(Math.max(c, 0), C - 1)]!;
    for (let r = 0; r < R; r++) {
      if (r) {
        let s = 0;
        for (let c = 0; c < C; c++) {
          const a = P(r, c),
            b = P(r - 1, c);
          s += Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
        }
        vAcc += s / C;
      }
      let uAcc = 0;
      for (let c = 0; c < W; c++) {
        if (c) {
          const a = P(r, c),
            b = P(r, c - 1);
          uAcc += Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
        }
        const p = P(r, c),
          l = P(r, c - 1),
          rr = P(r, c + 1),
          d = P(Math.max(r - 1, 0), c),
          u = P(Math.min(r + 1, R - 1), c);
        A.set(rr[0] - l[0], rr[1] - l[1], rr[2] - l[2]);
        B.set(u[0] - d[0], u[1] - d[1], u[2] - d[2]);
        nr.crossVectors(A, B);
        if (nr.lengthSq() < 1e-14) nr.set(0, r === 0 ? -1 : 1, 0);
        nr.normalize();
        const [uu, vv] = o.uv ? o.uv(r, c) : [uAcc, vAcc];
        this.vert(p[0], p[1], p[2], nr.x, nr.y, nr.z, uu, vv, t * (o.tint?.(r, c) ?? 1));
      }
    }
    for (let r = 0; r < R - 1; r++)
      for (let c = 0; c < W - 1; c++) {
        const a = base + r * W + c;
        this.tri(a, a + 1, a + W + 1);
        this.tri(a, a + W + 1, a + W);
        if (o.twoSided) {
          this.tri(a, a + W + 1, a + 1);
          this.tri(a, a + W, a + W + 1);
        }
      }
    for (const [on, r, s] of [
      [o.capStart, 0, -1],
      [o.capEnd, R - 1, 1],
    ] as const)
      if (on) {
        const c0 = [0, 0, 0];
        for (let c = 0; c < C; c++) for (let k = 0; k < 3; k++) c0[k]! += P(r, c)[k as 0]! / C;
        const a = P(r, 0),
          b = P(r, Math.floor(C / 3));
        A.set(a[0] - c0[0]!, a[1] - c0[1]!, a[2] - c0[2]!);
        B.set(b[0] - c0[0]!, b[1] - c0[1]!, b[2] - c0[2]!);
        nr.crossVectors(A, B).normalize().multiplyScalar(s);
        const n = nr.clone();
        const ce = this.vert(c0[0]!, c0[1]!, c0[2]!, n.x, n.y, n.z, 0, 0, t),
          st = this.count;
        for (let c = 0; c < C; c++) {
          const p = P(r, c);
          this.vert(p[0], p[1], p[2], n.x, n.y, n.z, p[0] - c0[0]!, p[2] - c0[2]! + p[1] - c0[1]!, t);
        }
        for (let c = 0; c < C; c++) {
          const i = st + c,
            j = st + ((c + 1) % C);
          if (s > 0) this.tri(ce, i, j);
          else this.tri(ce, j, i);
        }
      }
    return this;
  }
  /** Solide de révolution : profil [rayon, hauteur] de bas en haut. */
  lathe(
    prof: readonly (readonly [number, number])[],
    seg = 14,
    o: { capTop?: boolean; capBottom?: boolean; wob?: number } = {},
  ) {
    const rows = prof.map(([r, y], k) =>
      Array.from({ length: seg }, (_, i) => {
        const a = -(i / seg) * Math.PI * 2,
          w = 1 + (o.wob ?? 0) * Math.sin(a * 3 + k);
        return [Math.cos(a) * r * w, y, Math.sin(a) * r * w] as V3;
      }),
    );
    const rm = Math.max(...prof.map((q) => q[0])),
      len = [0];
    for (let k = 1; k < prof.length; k++)
      len.push(len[k - 1]! + Math.hypot(prof[k]![0] - prof[k - 1]![0], prof[k]![1] - prof[k - 1]![1]));
    return this.loft(rows, {
      closeU: true,
      capEnd: o.capTop,
      capStart: o.capBottom,
      uv: (i, j) => [(j / seg) * Math.PI * 2 * rm, len[i]!],
    });
  }
  cyl(r0: number, r1: number, h: number, seg = 12, o: { top?: boolean; bottom?: boolean } = {}) {
    return this.lathe(
      [
        [r0, 0],
        [r1, h],
      ],
      seg,
      { capTop: o.top !== false, capBottom: o.bottom },
    );
  }
  /** Tube le long d'une ligne brisée ; rayon constant ou par point. */
  tube(pts: readonly V3[], r: number | readonly number[], seg = 7, caps = true) {
    const T = new Vector3(),
      N = new Vector3(0, 1, 0),
      B = new Vector3(),
      prev = new Vector3();
    let first = true;
    const rows = pts.map((p, i) => {
      const a = pts[Math.max(i - 1, 0)]!,
        b = pts[Math.min(i + 1, pts.length - 1)]!;
      T.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
      if (first) {
        N.set(0, 1, 0);
        if (Math.abs(T.y) > 0.9) N.set(1, 0, 0);
        first = false;
      } else N.copy(prev);
      N.addScaledVector(T, -N.dot(T)).normalize();
      prev.copy(N);
      B.crossVectors(T, N);
      const rr = typeof r === 'number' ? r : r[i]!;
      return Array.from({ length: seg }, (_, k) => {
        const t = -(k / seg) * Math.PI * 2,
          c = Math.cos(t) * rr,
          s = Math.sin(t) * rr;
        return [p[0] + N.x * c + B.x * s, p[1] + N.y * c + B.y * s, p[2] + N.z * c + B.z * s] as V3;
      });
    });
    return this.loft(rows, { closeU: true, capStart: caps, capEnd: caps });
  }
  ball(rx: number, ry = rx, rz = rx, seg = 12, rings = 8) {
    return this.loft(
      Array.from({ length: rings + 1 }, (_, j) => {
        const p = -Math.PI / 2 + (j / rings) * Math.PI,
          c = Math.max(Math.cos(p), 1e-4),
          s = Math.sin(p);
        return Array.from({ length: seg }, (_, i) => {
          const a = -(i / seg) * Math.PI * 2;
          return [Math.cos(a) * c * rx, s * ry, Math.sin(a) * c * rz] as V3;
        });
      }),
      { closeU: true },
    );
  }
  /** Terrain : grille de nx x nz points, hauteur et teinte par fonction. */
  grid(
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    nx: number,
    nz: number,
    h: (x: number, z: number) => number,
    style?: (x: number, z: number, y: number, slope: number) => { c: string; l: Layer; k?: Cert; t?: number },
    keep?: (x: number, z: number) => boolean,
  ) {
    const base = this.count,
      e = 0.25,
      dx = (x1 - x0) / nx,
      dz = (z1 - z0) / nz;
    for (let j = 0; j <= nz; j++)
      for (let i = 0; i <= nx; i++) {
        const x = x0 + i * dx,
          z = z0 + j * dz,
          y = h(x, z),
          sx = (h(x + e, z) - h(x - e, z)) / (2 * e),
          sz = (h(x, z + e) - h(x, z - e)) / (2 * e),
          l = Math.hypot(sx, 1, sz);
        let t = 1;
        if (style) {
          const s = style(x, z, y, Math.hypot(sx, sz));
          this.color(s.c)
            .mat(s.l)
            .cert(s.k ?? 'none');
          t = s.t ?? 1;
        }
        this.vert(x, y, z, -sx / l, 1 / l, -sz / l, x, z, t);
      }
    for (let j = 0; j < nz; j++)
      for (let i = 0; i < nx; i++) {
        if (keep && !keep(x0 + (i + 0.5) * dx, z0 + (j + 0.5) * dz)) continue;
        const a = base + j * (nx + 1) + i;
        this.tri(a, a + nx + 1, a + nx + 2);
        this.tri(a, a + nx + 2, a + 1);
      }
    return this;
  }

  build(baked?: Uint8Array): BufferGeometry {
    const g = new BufferGeometry(),
      n = this.count,
      N = new Int8Array(n * 4),
      C = new Uint8Array(n * 4),
      X = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 3; k++) {
        N[i * 4 + k] = Math.round(this.no.a[i * 3 + k]! * 127);
        C[i * 4 + k] = Math.min(255, Math.max(0, Math.round(this.co.a[i * 3 + k]! * 255)));
      }
      C[i * 4 + 3] = 255;
      X[i * 4] = baked ? baked[i]! : Math.round(this.x.a[i * 4]! * 255);
      X[i * 4 + 1] = this.x.a[i * 4 + 1]!;
      X[i * 4 + 2] = this.x.a[i * 4 + 2]!;
      X[i * 4 + 3] = Math.round(Math.min(1, this.x.a[i * 4 + 3]!) * 255);
    }
    g.setAttribute('position', new BufferAttribute(this.p.a.slice(0, n * 3), 3));
    g.setAttribute('normal', new BufferAttribute(N, 4, true));
    g.setAttribute('tone', new BufferAttribute(C, 4, true));
    g.setAttribute('uv', new BufferAttribute(this.u.a.slice(0, n * 2), 2));
    g.setAttribute('ax', new BufferAttribute(X, 4, false));
    g.setIndex(
      n > 65535 ? new BufferAttribute(new Uint32Array(this.ix), 1) : new BufferAttribute(new Uint16Array(this.ix), 1),
    );
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
  get positions() {
    return this.p.a.subarray(0, this.count * 3);
  }
  get normals() {
    return this.no.a.subarray(0, this.count * 3);
  }
  get indices() {
    return this.ix;
  }
}
const _t = new Matrix4();
