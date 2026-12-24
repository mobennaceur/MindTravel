/* Les formes : boîtes chanfreinées, pièces tournées, engrenages, anneaux. Les parties fixes d'une même matière
   sont soudées en un seul maillage, pour que le téléphone n'ait que quelques dizaines d'objets à dessiner. */
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { TAU } from './calcul.ts';

type Geo = T.BufferGeometry;
/** Coordonnées de texture par projection : la matière garde la même échelle sur toutes les faces. `fil` : sens du bois. */
export function projette(g: Geo, k = 0.4, fil: 'x' | 'y' | 'z' = 'x', dx = 0, dy = 0): Geo {
  const n = g.index ? g.toNonIndexed() : g,
    p = n.getAttribute('position'),
    uv = new Float32Array(p.count * 2),
    a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3(),
    q = new T.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i);
    b.fromBufferAttribute(p, i + 1);
    c.fromBufferAttribute(p, i + 2);
    q.copy(b).sub(a).cross(c.sub(a));
    const X = Math.abs(q.x),
      Y = Math.abs(q.y),
      Z = Math.abs(q.z);
    for (let j = 0; j < 3; j++) {
      a.fromBufferAttribute(p, i + j);
      // u suit le fil du bois quand la face le permet
      const [u, v] = X >= Y && X >= Z ? [a.z, a.y] : Y >= Z ? [a.x, a.z] : [a.x, a.y],
        tourne = fil === 'y' ? Y < Math.max(X, Z) : fil === 'z' ? Y >= X && Y >= Z : false;
      uv[(i + j) * 2] = (tourne ? v : u) * k + dx;
      uv[(i + j) * 2 + 1] = (tourne ? u : v) * k + dy;
    }
  }
  n.setAttribute('uv', new T.BufferAttribute(uv, 2));
  return n;
}
/** Multiplie les coordonnées de texture d'une pièce tournée. */
export function repete(g: Geo, u: number, v: number, du = 0, dv = 0): Geo {
  const a = g.getAttribute('uv');
  for (let i = 0; i < a.count; i++) a.setXY(i, a.getX(i) * u + du, a.getY(i) * v + dv);
  return g;
}
export const boite = (l: number, h: number, p: number, r = 0.03, seg = 2): Geo =>
  new RoundedBoxGeometry(l, h, p, seg, Math.min(r, l / 2.01, h / 2.01, p / 2.01));
/** Pièce tournée : profil [rayon, hauteur], dans un sens ou dans l'autre ; la matière est toujours tournée vers l'extérieur. */
export const tour = (profil: [number, number][], seg = 32, a0 = 0, a = TAU): Geo => {
  let s = 0;
  for (let i = 1; i < profil.length; i++)
    s += (profil[i]![0] + profil[i - 1]![0]) * (profil[i]![1] - profil[i - 1]![1]);
  const l = profil.map(([r, y]) => new T.Vector2(r, y));
  return new T.LatheGeometry(s < 0 ? l.reverse() : l, seg, a0, a);
};
export const cylindre = (r: number, h: number, seg = 24, r2 = r): Geo => new T.CylinderGeometry(r2, r, h, seg);
const contour = (l: number, h: number, x = 0, y = 0, r = 0) => {
  const s = new T.Shape(),
    a = x - l / 2,
    b = x + l / 2,
    c = y - h / 2,
    d = y + h / 2;
  if (!r) return s.moveTo(a, c).lineTo(b, c).lineTo(b, d).lineTo(a, d).closePath();
  s.moveTo(a + r, c)
    .lineTo(b - r, c)
    .quadraticCurveTo(b, c, b, c + r)
    .lineTo(b, d - r)
    .quadraticCurveTo(b, d, b - r, d);
  return s
    .lineTo(a + r, d)
    .quadraticCurveTo(a, d, a, d - r)
    .lineTo(a, c + r)
    .quadraticCurveTo(a, c, a + r, c);
};
export const extrude = (s: T.Shape, p: number, biseau = 0.015, courbe = 8): Geo => {
  const g = new T.ExtrudeGeometry(s, {
    depth: Math.max(0.001, p - biseau * 2),
    bevelEnabled: biseau > 0,
    bevelThickness: biseau,
    bevelSize: biseau,
    bevelOffset: -biseau,
    bevelSegments: 1,
    curveSegments: courbe,
  });
  g.translate(0, 0, -p / 2 + biseau);
  return g;
};
/** Panneau percé d'une fenêtre. */
export function cadre(l: number, h: number, p: number, tl: number, th: number, tx = 0, ty = 0, biseau = 0.02): Geo {
  const s = contour(l, h);
  s.holes.push(contour(tl, th, tx, ty) as unknown as T.Path);
  return extrude(s, p, biseau, 1);
}
/** Panneau percé d'un rond. */
export function hublot(l: number, h: number, p: number, r: number, x = 0, y = 0): Geo {
  const s = contour(l, h),
    t = new T.Path();
  t.absarc(x, y, r, 0, TAU, true);
  s.holes.push(t);
  return extrude(s, p, 0.012, 40);
}
/** Anneau plat, posé face vers +z ; ses coordonnées de texture suivent le disque entier de rayon R. */
export function anneau(r0: number, r1: number, p: number, R: number, biseau = 0.01): Geo {
  const s = new T.Shape();
  s.absarc(0, 0, r1, 0, TAU, false);
  if (r0 > 0) {
    const t = new T.Path();
    t.absarc(0, 0, r0, 0, TAU, true);
    s.holes.push(t);
  }
  const g = extrude(s, p, biseau, 36),
    q = g.getAttribute('position'),
    uv = g.getAttribute('uv');
  for (let i = 0; i < q.count; i++) uv.setXY(i, q.getX(i) / R / 2 + 0.5, q.getY(i) / R / 2 + 0.5);
  return g;
}
/** Roue dentée à rayons. */
export function engrenage(r: number, dents: number, p: number, moyeu = 0.25, rayons = 5): Geo {
  const s = new T.Shape(),
    h = r * Math.min(0.17, 2.4 / dents),
    n = dents;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU,
      d = TAU / n;
    for (const [k, q] of [
      [0, r - h],
      [0.22, r - h],
      [0.36, r],
      [0.64, r],
      [0.78, r - h],
    ] as const) {
      const x = Math.cos(a + k * d) * q,
        y = Math.sin(a + k * d) * q;
      if (i || k) s.lineTo(x, y);
      else s.moveTo(x, y);
    }
  }
  s.closePath();
  const re = r - h - r * 0.14,
    ri = r * (moyeu + 0.14);
  for (let i = 0; i < rayons && re > ri; i++) {
    const a = (i / rayons) * TAU,
      b = ((i + 1) / rayons) * TAU,
      e = (r * 0.07) / re,
      f = (r * 0.07) / ri,
      t = new T.Path();
    t.absarc(0, 0, re, a + e, b - e, false);
    t.absarc(0, 0, ri, b - f, a + f, true);
    t.closePath();
    s.holes.push(t);
  }
  return extrude(s, p, Math.min(0.012, p * 0.2), 5);
}
export const place = (g: Geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, e = 1): Geo =>
  g.applyMatrix4(
    new T.Matrix4().compose(
      new T.Vector3(x, y, z),
      new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)),
      new T.Vector3(e, e, e),
    ),
  );

/** Assemble des pièces fixes, matière par matière. */
export class Bati {
  private lots = new Map<T.Material, Geo[]>();
  mets(m: T.Material, ...l: Geo[]) {
    const a = this.lots.get(m) ?? [];
    for (const g of l) a.push(g.index ? g.toNonIndexed() : g);
    this.lots.set(m, a);
    return this;
  }
  /** Rend un groupe : un maillage par matière. */
  groupe(ombre = true): T.Group {
    const o = new T.Group();
    for (const [m, l] of this.lots) {
      for (const g of l)
        for (const n of Object.keys(g.attributes)) if (!/^(position|normal|uv)$/.test(n)) g.deleteAttribute(n);
      const f = l.length > 1 ? mergeGeometries(l) : l[0]!;
      if (!f) throw Error('soudure impossible');
      const x = new T.Mesh(f, m);
      x.castShadow = ombre;
      x.receiveShadow = true;
      o.add(x);
    }
    return o;
  }
}
/** Volume invisible, plus large que la pièce : c'est lui que le doigt touche. */
export function prise(g: Geo, x = 0, y = 0, z = 0): T.Mesh {
  const m = new T.Mesh(g, INVISIBLE);
  m.position.set(x, y, z);
  m.layers.set(1);
  return m;
}
const INVISIBLE = new T.MeshBasicMaterial({ visible: false });
