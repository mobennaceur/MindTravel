/* Vecteurs et matrices, le strict nécessaire. Repère du monde : x à droite, y vers le fond, z en haut, en mètres. */
export type V3 = [number, number, number];
export type M4 = Float32Array;
export const plus = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const moins = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const fois = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
export const vers = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const pt = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const vec = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const long = (a: V3) => Math.hypot(a[0], a[1], a[2]);
export const unit = (a: V3): V3 => {
  const l = long(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

export const ident = (): M4 => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
export function mul(a: M4, b: M4, o: M4 = new Float32Array(16)): M4 {
  for (let c = 0; c < 4; c++)
    for (let l = 0; l < 4; l++) {
      let s = 0;
      for (let k = 0; k < 4; k++) s += a[k * 4 + l]! * b[c * 4 + k]!;
      o[c * 4 + l] = s;
    }
  return o;
}
/** Regard : l'axe z de la caméra pointe vers l'arrière, comme en OpenGL. */
export function regarde(o: V3, v: V3, roulis = 0): M4 {
  const f = unit(moins(v, o));
  let d = unit(vec(f, Math.abs(f[2]) > 0.999 ? [0, 1, 0] : [0, 0, 1])),
    h = vec(d, f);
  if (roulis) {
    const c = Math.cos(roulis),
      s = Math.sin(roulis);
    [d, h] = [plus(fois(d, c), h, s), plus(fois(h, c), d, -s)];
  }
  return new Float32Array([d[0], h[0], -f[0], 0, d[1], h[1], -f[1], 0, d[2], h[2], -f[2], 0, -pt(d, o), -pt(h, o), pt(f, o), 1]);
}
export function perspective(fy: number, asp: number, n: number, f: number, dx = 0, dy = 0): M4 {
  const t = 1 / Math.tan(fy / 2);
  return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, dx, dy, (f + n) / (n - f), -1, 0, 0, (2 * f * n) / (n - f), 0]);
}
export const ortho = (x0: number, x1: number, y0: number, y1: number, n: number, f: number): M4 =>
  new Float32Array([
    2 / (x1 - x0),
    0,
    0,
    0,
    0,
    2 / (y1 - y0),
    0,
    0,
    0,
    0,
    -2 / (f - n),
    0,
    -(x1 + x0) / (x1 - x0),
    -(y1 + y0) / (y1 - y0),
    -(f + n) / (f - n),
    1,
  ]);
export function inverse(m: M4): M4 {
  const a = Array.from(m),
    r = Array.from(ident());
  for (let c = 0; c < 4; c++) {
    let p = c;
    for (let l = c + 1; l < 4; l++) if (Math.abs(a[c * 4 + l]!) > Math.abs(a[c * 4 + p]!)) p = l;
    for (let k = 0; k < 4; k++) {
      [a[k * 4 + c], a[k * 4 + p]] = [a[k * 4 + p]!, a[k * 4 + c]!];
      [r[k * 4 + c], r[k * 4 + p]] = [r[k * 4 + p]!, r[k * 4 + c]!];
    }
    const d = a[c * 4 + c]! || 1e-12;
    for (let k = 0; k < 4; k++) {
      a[k * 4 + c]! /= d;
      r[k * 4 + c]! /= d;
    }
    for (let l = 0; l < 4; l++) {
      if (l === c) continue;
      const q = a[c * 4 + l]!;
      if (q)
        for (let k = 0; k < 4; k++) {
          a[k * 4 + l]! -= a[k * 4 + c]! * q;
          r[k * 4 + l]! -= r[k * 4 + c]! * q;
        }
    }
  }
  return new Float32Array(r);
}
/** Place un point ; renvoie x, y, z et w. */
export const place = (m: M4, p: V3): [number, number, number, number] => [
  m[0]! * p[0] + m[4]! * p[1] + m[8]! * p[2] + m[12]!,
  m[1]! * p[0] + m[5]! * p[1] + m[9]! * p[2] + m[13]!,
  m[2]! * p[0] + m[6]! * p[1] + m[10]! * p[2] + m[14]!,
  m[3]! * p[0] + m[7]! * p[1] + m[11]! * p[2] + m[15]!,
];
/** Une pièce posée : origine, rotation autour de z, échelle. */
export function pose(o: V3, az = 0, e: number | V3 = 1, m: M4 = new Float32Array(16)): M4 {
  const c = Math.cos(az),
    s = Math.sin(az),
    [x, y, z] = typeof e === 'number' ? [e, e, e] : e;
  m[0] = c * x;
  m[1] = s * x;
  m[2] = 0;
  m[3] = 0;
  m[4] = -s * y;
  m[5] = c * y;
  m[6] = 0;
  m[7] = 0;
  m[8] = 0;
  m[9] = 0;
  m[10] = z;
  m[11] = 0;
  m[12] = o[0];
  m[13] = o[1];
  m[14] = o[2];
  m[15] = 1;
  return m;
}
/** Une tige de a vers b : son axe local va de (0,0,0) à (0,0,-1) ; l : largeur. `av` : la direction de l'avant. */
export function tige(a: V3, b: V3, l: number, av: V3 = [0, 1, 0], m: M4 = new Float32Array(16)): M4 {
  const d = moins(a, b),
    L = long(d) || 1e-4,
    w = fois(d, 1 / L);
  let u = moins(av, fois(w, pt(av, w)));
  if (long(u) < 0.05) u = moins([1, 0, 0], fois(w, w[0]));
  u = unit(u);
  const r = vec(u, w);
  m[0] = r[0] * l;
  m[1] = r[1] * l;
  m[2] = r[2] * l;
  m[3] = 0;
  m[4] = u[0] * l;
  m[5] = u[1] * l;
  m[6] = u[2] * l;
  m[7] = 0;
  m[8] = w[0] * L;
  m[9] = w[1] * L;
  m[10] = w[2] * L;
  m[11] = 0;
  m[12] = a[0];
  m[13] = a[1];
  m[14] = a[2];
  m[15] = 1;
  return m;
}
