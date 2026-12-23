/* Poussière, copeaux, gouttes, étoiles : tout ce qui répond à un geste. Une seule réserve par forme, jamais de création en cours de jeu. */
import { Color, Group, InstancedMesh, type Material, Matrix4, Quaternion, Vector3 } from 'three';
import { ball, box, cut, type Pt } from './forms.ts';
import { C, glow, stone, wood } from './paint.ts';

const starPts = (): Pt[] =>
  Array.from({ length: 10 }, (_, i) => {
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2,
      r = i % 2 ? 0.45 : 1;
    return [Math.cos(a) * r, Math.sin(a) * r] as const;
  });
const KINDS = {
  /** Bouffée de poussière : grossit puis fond. */ puff: {
    n: 70,
    g: -0.4,
    drag: 3.2,
    grow: true,
    make: () => ball(1, C.blanc, 1, 1, 1, 8),
    m: stone,
  },
  /** Copeaux peints : la fête. */ chip: {
    n: 150,
    g: 9,
    drag: 1.5,
    grow: false,
    make: () => box(1, 0.62, 0.2, C.blanc, 0),
    m: wood,
  },
  drop: { n: 90, g: 15, drag: 0.2, grow: false, make: () => ball(1, C.blanc, 1, 1, 1, 8), m: wood },
  star: { n: 50, g: 3, drag: 2, grow: false, make: () => cut(starPts(), 0.4, C.blanc, C.blanc, 0.06), m: glow },
  crumb: { n: 60, g: 14, drag: 0.6, grow: false, make: () => box(1, 0.8, 0.9, C.blanc, 0.1), m: stone },
} as const;
export type Puff = keyof typeof KINDS;
interface Bit {
  p: Vector3;
  v: Vector3;
  q: Quaternion;
  w: Vector3;
  t: number;
  life: number;
  s: number;
}
export interface Burst {
  /** Vitesse, part vers le haut, ouverture. */ v?: number;
  up?: number;
  z?: number;
  s?: number;
  life?: number;
  c?: readonly string[];
  /** Étendue de départ. */ r?: number;
  g?: number;
}
export const PARTY = [C.corail, C.soleil, C.turquoise, C.pivoine, C.lapis, C.platre, C.pousse];
const m4 = new Matrix4(),
  sc = new Vector3(),
  dq = new Quaternion(),
  ax = new Vector3(),
  k = new Color();
export class Fx {
  root = new Group();
  private sets = new Map<Puff, { im: InstancedMesh; bits: (Bit | null)[]; next: number; used: number }>();
  /** Mouvements réduits demandés par l'appareil : moins de copeaux. */ calm =
    typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  private set(p: Puff) {
    let s = this.sets.get(p);
    if (!s) {
      const K = KINDS[p],
        o = K.make(),
        im = new InstancedMesh(o.geometry, K.m as Material, K.n);
      im.frustumCulled = false;
      im.castShadow = p === 'chip' || p === 'crumb';
      im.count = 0;
      for (let i = 0; i < K.n; i++) im.setColorAt(i, k.set('#fff'));
      this.root.add(im);
      s = { im, bits: Array.from({ length: K.n }, () => null), next: 0, used: 0 };
      this.sets.set(p, s);
    }
    return s;
  }
  burst(p: Puff, n: number, x: number, y: number, z: number, o: Burst = {}) {
    const S = this.set(p),
      v = o.v ?? 3,
      c = o.c ?? [C.platre];
    if (this.calm) n = Math.ceil(n / 3);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2,
        e = Math.random(),
        j = S.next;
      S.next = (S.next + 1) % S.bits.length;
      S.used = Math.max(S.used, j + 1);
      S.bits[j] = {
        p: new Vector3(
          x + (Math.random() - 0.5) * (o.r ?? 0.2) * 2,
          y + (Math.random() - 0.5) * (o.r ?? 0.2),
          z + (Math.random() - 0.5) * 0.3,
        ),
        v: new Vector3(
          Math.cos(a) * v * (0.35 + e * 0.65),
          Math.sin(a) * v * (0.35 + e * 0.65) * 0.7 + (o.up ?? 0),
          (Math.random() - 0.3) * (o.z ?? v * 0.5),
        ),
        q: new Quaternion().setFromAxisAngle(
          ax.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(),
          Math.random() * 6,
        ),
        w: new Vector3((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14),
        t: 0,
        life: (o.life ?? 0.9) * (0.65 + Math.random() * 0.5),
        s: (o.s ?? 0.14) * (0.6 + Math.random() * 0.7),
      };
      S.im.setColorAt(j, k.set(c[Math.floor(Math.random() * c.length)]!));
    }
    S.im.instanceColor!.needsUpdate = true;
  }
  dust(x: number, y: number, z = 0.6, n = 8, s = 0.26, c: readonly string[] = [C.platre, C.sable]) {
    this.burst('puff', n, x, y, z, { v: 2.6, up: 0.7, s, c, life: 0.7, r: 0.4 });
  }
  party(x: number, y: number, z = 1, n = 46) {
    this.burst('chip', n, x, y, z, { v: 6.5, up: 6, s: 0.17, c: PARTY, life: 2.1, z: 4, r: 0.4 });
  }
  shine(x: number, y: number, z = 1, n = 9, s = 0.17) {
    this.burst('star', n, x, y, z, { v: 4.4, up: 1, s, c: [C.soleil, C.platre, C.sable], life: 0.8, z: 1, r: 0.2 });
  }
  tick(dt: number) {
    for (const [p, S] of this.sets) {
      const K = KINDS[p];
      let top = 0;
      for (let i = 0; i < S.used; i++) {
        const b = S.bits[i];
        if (b) {
          b.t += dt;
          if (b.t >= b.life) S.bits[i] = null;
          else {
            b.v.y -= K.g * dt;
            b.v.multiplyScalar(Math.exp(-K.drag * dt));
            b.p.addScaledVector(b.v, dt);
            const w = b.w.length();
            if (!K.grow) b.q.premultiply(dq.setFromAxisAngle(ax.copy(b.w).divideScalar(w || 1), w * dt * 0.7));
            top = i + 1;
          }
        }
        const u = b ? b.t / b.life : 1,
          s =
            !b || u >= 1 ? 0 : K.grow ? b.s * (0.4 + u * 1.3) * (1 - u) ** 0.6 * 1.6 : b.s * Math.min(1, (1 - u) * 3.5);
        S.im.setMatrixAt(i, m4.compose(b?.p ?? ax.set(0, -99, 0), b?.q ?? dq.identity(), sc.setScalar(s)));
      }
      S.im.count = S.used;
      S.used = top;
      S.im.instanceMatrix.needsUpdate = true;
    }
  }
  dispose() {
    for (const S of this.sets.values()) {
      S.im.geometry.dispose();
      S.im.dispose();
    }
  }
}
