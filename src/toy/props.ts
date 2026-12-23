/* Les accessoires du petit théâtre. */
import { type Object3D, Shape, Vector3 } from 'three';
import { Toy } from './cast.ts';
import { at, bake, ball, blob, box, cut, cyl, group, grow, type Pt, poly, rope } from './forms.ts';
import { C, stone, wood } from './paint.ts';

/** Bloc de pierre vivant. Il dort beaucoup. */
export class Rock extends Toy {
  w: number;
  h: number;
  constructor(w = 2.2, h = 1.9, c: string = C.calcaire, dark: string = C.pierre, d = w * 0.9) {
    super();
    this.w = w;
    this.h = h;
    const g = group(at(box(w, h, d, [dark, c], 0.13), 0, h / 2, 0));
    // quelques éclats, pour que la pierre ait vécu
    for (const [x, y, s] of [
      [-0.38, 0.8, 0.12],
      [0.41, 0.24, 0.1],
      [0.3, 0.87, 0.07],
      [-0.42, 0.16, 0.06],
    ] as const)
      g.add(at(ball(s * w * 0.42, dark, 1, 0.6, 0.12, 10), x * w, y * h, d / 2 + 0.002));
    this.body.add(bake(g, stone));
    const q = Math.min(w, h * 1.15);
    this.addFace(
      { r: q * 0.092, gap: q * 0.18, skin: c, R: 60, mw: q * 0.105, my: -q * 0.21, brow: C.acajou, cheeks: C.rose },
      h * 0.58,
      d / 2 + 0.01,
    );
  }
}
/** Pyramidion : petit, pointu, sûr de lui. */
export class Tip extends Toy {
  constructor(w = 1.7, h = 1.35, c: string = C.soleil, dark: string = C.or) {
    super();
    const g = grow(group(at(cyl(w * 0.7, 0.03, h, [dark, c], 0.03, 4), 0, 0, 0, 0, Math.PI / 4)), 1);
    this.body.add(bake(g));
    this.addFace(
      { r: w * 0.085, gap: w * 0.14, skin: c, R: 60, mw: w * 0.1, my: -w * 0.17, brow: C.acajou, cheeks: C.corail },
      h * 0.42,
      w * 0.33,
    );
    this.face.root.rotation.x = -0.33;
  }
}
const leaf = (l: number, w: number) =>
  blob(
    [
      [0, -w * 0.16],
      [l * 0.3, w * 0.5],
      [l * 0.75, w * 0.36],
      [l, -w * 0.5],
      [l * 0.7, -w * 0.12],
      [l * 0.3, -w * 0.02],
    ],
    5,
  );
export function palm(h = 3.4, n = 8, lean = 0.12) {
  const g = group(),
    k = Math.round(h / 0.34);
  for (let i = 0; i < k; i++)
    g.add(
      at(
        cyl(0.17 - i * 0.004, 0.23 - i * 0.004, 0.36, i % 2 ? C.cuir : C.acajou, 0.04, 14),
        Math.sin((i / k) * 1.4) * lean * h * 0.6,
        i * 0.34,
        0,
      ),
    );
  const x = Math.sin(1.4) * lean * h * 0.6;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.3,
      f = cut(leaf(1.9, 1.05), 0.1, i % 2 ? C.malachite : C.pousse, C.menthe, 0.02);
    g.add(at(group(at(f, 0.05, 0, 0, 0, 0, 0.42)), x, k * 0.34 + 0.02, 0, 0, a, 0));
  }
  for (let i = 0; i < 4; i++)
    g.add(
      at(
        ball(0.13, C.corail, 1, 1.15, 1, 12),
        x + Math.cos(i * 1.6 + 0.6) * 0.2,
        k * 0.34 - 0.16,
        Math.sin(i * 1.6 + 0.6) * 0.2,
      ),
    );
  return bake(g);
}
/** Nuage de contreplaqué, pendu à une ficelle. */
export function cloud(w = 2.4, c: string = C.platre, string = 7) {
  const p: Pt[] = [
    [-1, -0.3],
    [-0.94, 0.02],
    [-0.62, 0.16],
    [-0.46, 0.44],
    [-0.06, 0.54],
    [0.26, 0.34],
    [0.6, 0.36],
    [0.86, 0.1],
    [1, -0.14],
    [0.86, -0.34],
    [0, -0.38],
  ];
  const g = group(
    cut(
      blob(
        p.map(([x, y]) => [(x * w) / 2, (y * w) / 2] as const),
        5,
      ),
      0.16,
      c,
      C.bois,
      0.03,
    ),
  );
  if (string) g.add(at(cyl(0.016, 0.016, string, C.acajou, 0.002, 6), 0, 0.1, 0));
  return bake(g);
}
/** Pyramide de contreplaqué, avec ses assises peintes. */
export function pyramid(w: number, h: number, c: string, line: string, d = 0.22) {
  const g = group(
      cut(
        [
          [-w / 2, 0],
          [0, h],
          [w / 2, 0],
        ],
        d,
        c,
        C.bois,
        0.04,
      ),
    ),
    n = Math.max(3, Math.round(h / 0.75));
  for (let i = 1; i < n; i++) {
    const y = (i / n) * h,
      l = w * (1 - i / n) - 0.24;
    if (l > 0.2) g.add(at(box(l, 0.05, 0.03, line, 0), 0, y, d / 2 + 0.01));
  }
  return bake(g);
}
export const hill = (p: readonly Pt[], c: string, d = 0.3) => cut(blob(p, 6), d, c, C.bois, 0.05);
export function star(r = 0.6, c: string = C.soleil, d = 0.2, n = 5) {
  const s = new Shape();
  for (let i = 0; i < n * 2; i++) {
    const a = (i / (n * 2)) * Math.PI * 2 + Math.PI / 2,
      q = i % 2 ? r * 0.5 : r;
    if (i) s.lineTo(Math.cos(a) * q, Math.sin(a) * q);
    else s.moveTo(Math.cos(a) * q, Math.sin(a) * q);
  }
  return cut(s, d, c, C.or, 0.05);
}
/** Le meuble sur lequel tout se joue : un plateau, une frise peinte, une façade de bois. */
export function stand(
  o: { top?: string; front?: string; frieze?: readonly [string, string, string]; w?: number; depth?: number } = {},
) {
  const w = o.w ?? 48,
    d = o.depth ?? 8.5,
    [a, b, c] = o.frieze ?? [C.turquoise, C.corail, C.soleil],
    g = group(
      at(box(w, 0.5, d, o.top ?? C.sable, 0.12), 0, -0.25, -d / 2 + 2.6),
      at(box(w, 14, 0.5, o.front ?? C.lapis, 0.02), 0, -7.4, 2.2),
      at(box(w, 0.16, 0.66, c, 0.04), 0, -0.58, 2.2),
      at(box(w, 0.16, 0.66, c, 0.04), 0, -1.68, 2.2),
    );
  const n = Math.round(w / 0.85);
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * 0.85,
      odd = i % 2 === 0;
    g.add(
      at(
        cut(
          poly([
            [-0.36, 0],
            [0, 0.78],
            [0.36, 0],
          ]),
          0.1,
          odd ? a : b,
          odd ? a : b,
          0.02,
        ),
        x,
        -1.54,
        2.49,
      ),
    );
    g.add(at(ball(0.075, c, 1, 1, 0.5, 10), x + 0.425, -0.86, 2.49));
  }
  return bake(g, wood);
}
/** Trace lumineuse au sol : l'endroit où quelque chose doit aller. */
export function ghost(w: number, h: number, c: string = C.platre): Object3D {
  const g = group(),
    r = 0.045,
    n = 5;
  const side = (x0: number, y0: number, x1: number, y1: number) => {
    for (let i = 0; i < n; i++) {
      const a = (i + 0.2) / n,
        b = (i + 0.8) / n;
      g.add(
        rope(
          [
            [x0 + (x1 - x0) * a, y0 + (y1 - y0) * a, 0],
            [x0 + (x1 - x0) * b, y0 + (y1 - y0) * b, 0],
          ],
          r,
          c,
          6,
        ),
      );
    }
  };
  side(0, 0, w, 0);
  side(w, 0, w, h);
  side(w, h, 0, h);
  side(0, h, 0, 0);
  g.children.forEach((x) => {
    x.position.x -= w / 2;
    x.castShadow = false;
  });
  return g;
}
/** Pierre d'appui, avec une grosse prise corail : on a envie de la saisir. */
export const wedge = (h = 0.85) =>
  bake(
    group(
      cut(
        [
          [-0.72, 0],
          [-0.24, h],
          [0.24, h],
          [0.72, 0],
        ],
        1.3,
        '#8a7fb0',
        '#73689c',
        0.09,
      ),
      at(cyl(0.2, 0.2, 0.14, C.corail, 0.04, 20), 0, h * 0.42, 0.62, Math.PI / 2),
      at(ball(0.07, C.platre, 1, 1, 0.5, 10), 0, h * 0.42, 0.77),
    ),
    stone,
  );
export const V = (x: number, y = 0, z = 0) => new Vector3(x, y, z);
