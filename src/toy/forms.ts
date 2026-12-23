/* L'atelier : les formes de base, peintes à la couleur de sommet, et l'assemblage. Une scène fixe finit en un seul objet, donc en un seul dessin. */
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CapsuleGeometry,
  CatmullRomCurve3,
  Color,
  ExtrudeGeometry,
  Group,
  LatheGeometry,
  type Material,
  Matrix3,
  Matrix4,
  Mesh,
  Object3D,
  Shape,
  SphereGeometry,
  SplineCurve,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { wood } from './paint.ts';

export type Tint = string | readonly [string, string];
const col = new Color(),
  col2 = new Color();
/** Peint une forme : une couleur, ou deux du bas vers le haut. */
export function paint(g: BufferGeometry, c: Tint, side?: string) {
  const p = g.getAttribute('position'),
    n = g.getAttribute('normal'),
    a = new Float32Array(p.count * 3);
  g.computeBoundingBox();
  const b = g.boundingBox!,
    h = b.max.y - b.min.y || 1;
  for (let i = 0; i < p.count; i++) {
    if (typeof c === 'string') col.set(c);
    else col.set(c[0]).lerp(col2.set(c[1]), (p.getY(i) - b.min.y) / h);
    if (side && Math.abs(n.getZ(i)) < 0.6) col.set(side);
    a[i * 3] = col.r;
    a[i * 3 + 1] = col.g;
    a[i * 3 + 2] = col.b;
  }
  g.setAttribute('color', new BufferAttribute(a, 3));
  g.deleteAttribute('uv');
  return g;
}
export function mesh(g: BufferGeometry, m: Material = wood) {
  const o = new Mesh(g, m);
  o.castShadow = o.receiveShadow = true;
  return o;
}
/** Place une pièce. */
export function at<T extends Object3D>(o: T, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0): T {
  o.position.set(x, y, z);
  o.rotation.set(rx, ry, rz);
  return o;
}
export const grow = <T extends Object3D>(o: T, x: number, y = x, z = x): T => {
  o.scale.set(x, y, z);
  return o;
};
export function group(...l: Object3D[]) {
  const g = new Group();
  if (l.length) g.add(...l);
  return g;
}

/* ---------- formes ---------- */
export const box = (w: number, h: number, d: number, c: Tint, r = 0.08) =>
  mesh(
    paint(
      r > 0
        ? new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001))
        : new BoxGeometry(w, h, d),
      c,
    ),
  );
export const ball = (r: number, c: Tint, sx = 1, sy = 1, sz = 1, seg = 18) => {
  const g = new SphereGeometry(r, seg, Math.round(seg * 0.7));
  g.scale(sx, sy, sz);
  return mesh(paint(g, c));
};
export const pill = (r: number, len: number, c: Tint, seg = 14) => mesh(paint(new CapsuleGeometry(r, len, 6, seg), c));
/** Pièce tournée : profil [rayon, hauteur] de bas en haut. bands : couleurs à arêtes nettes, [hauteur de début, couleur]. */
export function turn(
  profile: readonly (readonly [number, number])[],
  bands: Tint | readonly (readonly [number, string])[],
  seg = 30,
  smooth = true,
) {
  let P = profile.map(([x, y]) => new Vector2(x, y));
  if (smooth && P.length > 2) P = new SplineCurve(P).getPoints(P.length * 3);
  for (const p of P) p.x = Math.max(0, p.x);
  if (typeof bands === 'string' || typeof bands[0] === 'string')
    return mesh(paint(new LatheGeometry(P, seg), bands as Tint));
  const B = bands as readonly (readonly [number, string])[],
    out: BufferGeometry[] = [];
  B.forEach(([from, c], i) => {
    const to = B[i + 1]?.[0] ?? Infinity,
      Q: Vector2[] = [];
    for (let k = 0; k < P.length; k++) {
      const a = P[k]!,
        n = P[k + 1];
      if (a.y >= from - 1e-6 && a.y <= to + 1e-6) Q.push(a);
      if (!n) continue;
      for (const y of a.y < n.y ? [from, to] : [to, from])
        if ((a.y - y) * (n.y - y) < 0) Q.push(new Vector2().lerpVectors(a, n, (y - a.y) / (n.y - a.y)));
    }
    if (Q.length > 1) out.push(paint(new LatheGeometry(Q, seg), c));
  });
  return mesh(join(out.map((g) => [g, new Matrix4()])));
}
export const cyl = (r0: number, r1: number, h: number, c: Tint, b = 0.05, seg = 24) =>
  turn(
    [
      [0, 0],
      [r0 - b, 0],
      [r0, b],
      [r1, h - b],
      [Math.max(0, r1 - b), h],
      [0, h],
    ],
    c,
    seg,
    false,
  );
export type Pt = readonly [number, number];
/** Contour doux qui passe par des points. */
export function blob(p: readonly Pt[], n = 8) {
  const c = new CatmullRomCurve3(
    p.map(([x, y]) => new Vector3(x, y, 0)),
    true,
    'catmullrom',
    0.5,
  );
  return new Shape(c.getPoints(p.length * n).map((v) => new Vector2(v.x, v.y)));
}
export const poly = (p: readonly Pt[]) => new Shape(p.map(([x, y]) => new Vector2(x, y)));
/** Planche découpée à la scie : face peinte, tranche de bois clair. */
export function cut(s: Shape | Shape[] | readonly Pt[], depth: number, c: Tint, edge?: string, b = 0.03, curve = 6) {
  const g = new ExtrudeGeometry(
    Array.isArray(s) && Array.isArray(s[0]) ? poly(s as unknown as readonly Pt[]) : (s as Shape),
    {
      depth: Math.max(0.001, depth - 2 * b),
      bevelEnabled: b > 0,
      bevelThickness: b,
      bevelSize: b,
      bevelOffset: -b,
      bevelSegments: 2,
      curveSegments: curve,
    },
  );
  g.translate(0, 0, -depth / 2 + b);
  return mesh(paint(g, c, edge));
}
export function rope(p: readonly (readonly [number, number, number])[], r: number, c: Tint, seg = 8, closed = false) {
  const k = new CatmullRomCurve3(
    p.map(([x, y, z]) => new Vector3(x, y, z)),
    closed,
  );
  return mesh(paint(new TubeGeometry(k, Math.max(8, p.length * 7), r, seg, closed), c));
}

/* ---------- assemblage ---------- */
const v = new Vector3(),
  nm = new Matrix3();
function join(l: readonly (readonly [BufferGeometry, Matrix4])[]) {
  let n = 0,
    m = 0;
  for (const [g] of l) {
    n += g.getAttribute('position').count;
    m += g.index?.count ?? g.getAttribute('position').count;
  }
  const P = new Float32Array(n * 3),
    N = new Float32Array(n * 3),
    K = new Float32Array(n * 3),
    I = new Uint32Array(m);
  let o = 0,
    q = 0;
  for (const [g, M] of l) {
    const p = g.getAttribute('position'),
      a = g.getAttribute('normal'),
      c = g.getAttribute('color'),
      flip = M.determinant() < 0;
    nm.getNormalMatrix(M);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i)
        .applyMatrix4(M)
        .toArray(P, (o + i) * 3);
      v.fromBufferAttribute(a, i)
        .applyMatrix3(nm)
        .normalize()
        .toArray(N, (o + i) * 3);
      v.fromBufferAttribute(c, i).toArray(K, (o + i) * 3);
    }
    const k = g.index?.count ?? p.count;
    for (let i = 0; i < k; i++) {
      const j = flip ? i - (i % 3) + (2 - (i % 3)) : i;
      I[q + i] = o + (g.index ? g.index.getX(j) : j);
    }
    o += p.count;
    q += k;
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(P, 3));
  g.setAttribute('normal', new BufferAttribute(N, 3));
  g.setAttribute('color', new BufferAttribute(K, 3));
  g.setIndex(new BufferAttribute(I, 1));
  return g;
}
/** Colle toutes les pièces d'un assemblage en un seul objet, à la même place. Les échelles négatives sont permises. */
export function bake(o: Object3D, m: Material = wood) {
  o.updateMatrixWorld(true);
  const inv = o.matrixWorld.clone().invert(),
    l: [BufferGeometry, Matrix4][] = [];
  o.traverse((x) => {
    if (x instanceof Mesh && x.visible) l.push([x.geometry as BufferGeometry, inv.clone().multiply(x.matrixWorld)]);
  });
  const b = mesh(join(l), m);
  for (const [g] of l) g.dispose();
  b.position.copy(o.position);
  b.quaternion.copy(o.quaternion);
  b.scale.copy(o.scale);
  return b;
}
export function dispose(o: Object3D) {
  o.traverse((x) => {
    if (x instanceof Mesh) (x.geometry as BufferGeometry).dispose();
  });
}
