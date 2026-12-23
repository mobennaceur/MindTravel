/* Le visage, commun à tous les jouets : deux yeux qui regardent, des paupières, des sourcils, une bouche. Une humeur est un jeu de nombres, le reste est affaire de ressorts. */
import { BufferAttribute, BufferGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, SphereGeometry } from 'three';
import { Spring } from '../core/flow.ts';
import { clamp } from '../core/math.ts';
import { at, bake, ball, grow, group, mesh, paint, pill, rope } from './forms.ts';
import { C } from './paint.ts';

export interface FaceSpec {
  /** Rayon de l'œil. */ r: number;
  /** Écart de chaque œil au milieu. */ gap: number;
  /** Peau, pour les paupières. */ skin: string;
  /** Rayon de la tête, pour épouser sa courbe. */ R: number;
  /** Bouche : hauteur sous les yeux et demi-largeur. */ my?: number;
  mw?: number;
  /** Avancée de la bouche, pour un museau. */ mz?: number;
  /** Avancée des joues. */
  cz?: number;
  brow?: string | null;
  /** Yeux peints à l'égyptienne, en amande, soulignés de noir. */ kohl?: boolean;
  cheeks?: string | null;
}
/* paupière 0 ouverte à 1 fermée, arc de l'œil clos (-1 rieur, 1 endormi), pupille, sourcil : hauteur et pente, bouche : largeur, sourire, ouverture */
const M = {
  calme: [0, 1, 1, 0, 0, 1, 0.45, 0],
  joie: [0, 1, 1.12, 0.35, -0.1, 1.25, 1, 0.55],
  rire: [1, -1, 1, 0.5, -0.15, 1.35, 1, 1],
  dodo: [1, 1, 1, -0.1, 0.1, 0.55, 0.15, 0.12],
  oh: [0, 1, 0.72, 0.8, -0.1, 0.5, 0, 1.25],
  triste: [0.28, 1, 1, 0.25, -0.5, 0.8, -0.8, 0],
  fache: [0.34, 1, 0.9, -0.35, 0.55, 0.8, -0.7, 0],
  effort: [0.86, 1, 1, -0.4, 0.5, 0.9, -0.35, 0.22],
  beurk: [0.45, 1, 0.9, -0.1, 0.2, 0.95, -0.9, 0.35],
  peur: [0, 1, 0.55, 0.7, -0.45, 1.05, -0.45, 0.5],
  malin: [0.42, 1, 1, 0.1, 0.25, 0.9, 0.8, 0],
} as const;
export type Mood = keyof typeof M;

const N = 15,
  ink = new MeshBasicMaterial({ color: '#5b1f3c', side: DoubleSide });
export class Face {
  root = group();
  mood: Mood = 'calme';
  private s: Spring[];
  private lids: Mesh[] = [];
  private arcs: Mesh[] = [];
  private pupils: Group[] = [];
  private brows: Mesh[] = [];
  private mouth: Mesh;
  private lx = new Spring(0, 160, 18);
  private ly = new Spring(0, 160, 18);
  private blink = 1 + Math.random() * 3;
  private f: FaceSpec;
  /** Paupières tenues mi-closes, par exemple par la chaleur. */ heavy = 0;
  constructor(f: FaceSpec) {
    this.f = f;
    const { r } = f,
      kx = f.kohl ? 1.22 : 1,
      ky = f.kohl ? 0.9 : 1.12;
    this.s = M.calme.map((x) => new Spring(x, 260, 20));
    for (const side of [-1, 1]) {
      const a = Math.asin(clamp((f.gap * side) / f.R, -0.9, 0.9)),
        eye = at(group(), f.gap * side, 0, f.R * Math.cos(a) - f.R, 0, a, 0),
        whites = group(grow(ball(r, C.blanc), kx, ky, 0.5));
      if (f.kohl) {
        whites.add(at(grow(ball(r, C.prune), kx * 1.1, ky * 1.12, 0.4), 0, r * 0.1, -r * 0.06));
        whites.add(
          at(
            pill(r * 0.12, r * 0.6, C.prune, 8),
            side * r * 1.45,
            -r * 0.02,
            -r * 0.04,
            0,
            0,
            Math.PI / 2 - side * 0.3,
          ),
        );
      }
      const pupil = group(
          grow(ball(r * 0.56, C.prune), 1, 1.12, 0.5),
          at(ball(r * 0.17, C.blanc), r * 0.18, r * 0.24, r * 0.24),
        ),
        P = group(bake(pupil));
      const lid = mesh(paint(new SphereGeometry(r * 1.07, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), f.skin));
      lid.scale.set(kx, ky, 1);
      const L = grow(group(lid), 1, 1, 0.56);
      const arc = rope(
        [
          [-r * 0.85, 0.12 * r, 0],
          [-r * 0.45, -0.26 * r, r * 0.05],
          [0, -0.38 * r, r * 0.08],
          [r * 0.45, -0.26 * r, r * 0.05],
          [r * 0.85, 0.12 * r, 0],
        ],
        r * 0.13,
        C.prune,
        6,
      );
      arc.position.z = r * 0.6;
      eye.add(bake(whites), at(P, 0, 0, r * 0.38), L, arc);
      this.pupils.push(P);
      this.lids.push(lid);
      this.arcs.push(arc);
      if (f.brow !== null) {
        const b = pill(r * 0.17, r * 1.05, f.brow ?? C.prune, 8);
        b.rotation.z = Math.PI / 2;
        eye.add(b);
        this.brows.push(b);
      }
      if (f.cheeks !== null) {
        const c = Math.asin(clamp((f.gap * 1.95 * side) / f.R, -0.95, 0.95));
        this.root.add(
          at(
            grow(ball(r * 0.62, f.cheeks ?? C.rose), 1, 0.72, 0.2),
            f.gap * 1.95 * side,
            -r * 1.35,
            f.R * Math.cos(c) - f.R + r * 0.03 + (f.cz ?? 0),
            0,
            c,
            0,
          ),
        );
      }
      this.root.add(eye);
    }
    const g = new BufferGeometry(),
      I: number[] = [];
    g.setAttribute('position', new BufferAttribute(new Float32Array(N * 6), 3));
    for (let i = 0; i < N - 1; i++) I.push(i, i + N, i + 1, i + 1, i + N, i + N + 1);
    g.setIndex(I);
    this.mouth = new Mesh(g, ink);
    this.mouth.frustumCulled = false;
    this.root.add(this.mouth);
    this.tick(0);
  }
  feel(m: Mood, now = false) {
    this.mood = m;
    M[m].forEach((x, i) => (now ? this.s[i]!.set(x) : (this.s[i]!.to = x)));
    return this;
  }
  /** Direction du regard, de -1 à 1. */
  look(x: number, y: number) {
    this.lx.to = clamp(x, -1, 1);
    this.ly.to = clamp(y, -1, 1);
  }
  tick(dt: number) {
    const f = this.f,
      r = f.r,
      [lid0, arc, pup, bh, ba, mw, sm, op] = this.s.map((s) => s.tick(dt)) as [
        number,
        number,
        number,
        number,
        number,
        number,
        number,
        number,
      ];
    this.blink -= dt;
    if (this.blink < -0.16) this.blink = 1.6 + Math.random() * 3.6;
    const lid = clamp(Math.max(lid0, this.heavy, this.blink < 0 ? Math.sin((-this.blink / 0.16) * Math.PI) * 1.3 : 0)),
      x = this.lx.tick(dt),
      y = this.ly.tick(dt),
      shut = lid0 > 0.8;
    for (let i = 0; i < 2; i++) {
      this.lids[i]!.rotation.x = -1.25 + (1.25 + Math.PI / 2) * lid;
      const P = this.pupils[i]!;
      P.position.x = x * r * 0.36;
      P.position.y = y * r * 0.34;
      P.scale.setScalar(Math.max(0.2, pup));
      P.visible = lid < 0.97;
      this.arcs[i]!.visible = shut;
      this.arcs[i]!.scale.y = arc < 0 ? -1.25 : 1;
      const b = this.brows[i];
      if (b) {
        b.position.set(0, r * (1.62 + bh * 0.55), r * 0.35);
        b.rotation.z = Math.PI / 2 + (i ? 1 : -1) * ba;
      }
    }
    const w = (f.mw ?? r * 1.1) * mw,
      my = f.my ?? -r * 2,
      p = this.mouth.geometry.getAttribute('position') as BufferAttribute,
      t = r * 0.15;
    for (let i = 0; i < N; i++) {
      const u = (i / (N - 1)) * 2 - 1,
        X = u * w,
        q = 1 - u * u,
        e = Math.sqrt(q),
        line = my + sm * w * 0.55 * (u * u - 0.35),
        z = Math.sqrt(Math.max(0, f.R * f.R - X * X)) - f.R + (f.mz ?? 0) + r * 0.09;
      p.setXYZ(i, X, line + t * e + op * w * 0.22 * q * (1 - Math.max(0, sm) * 0.9), z);
      p.setXYZ(i + N, X, line - t * e - op * w * 0.95 * e, z);
    }
    p.needsUpdate = true;
  }
}
