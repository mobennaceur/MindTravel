/* Squelette commun : 17 articulations. Repère : le personnage regarde +z, sa gauche est +x. Toutes les rotations nulles = debout, bras le long du corps. */
import { Bone, Skeleton, Vector3 } from 'three';
import { RAD, clamp } from '../core/math.ts';

export const J = {
  hips: 0,
  spine: 1,
  chest: 2,
  neck: 3,
  head: 4,
  armL: 5,
  foreL: 6,
  handL: 7,
  armR: 8,
  foreR: 9,
  handR: 10,
  legL: 11,
  shinL: 12,
  footL: 13,
  legR: 14,
  shinR: 15,
  footR: 16,
} as const;
export const JN = 17;
const PARENT = [-1, 0, 1, 2, 3, 2, 5, 6, 2, 8, 9, 0, 11, 12, 0, 14, 15];
/** Positions des articulations au repos, pour une taille de 1,72 m. */
export const REST: readonly (readonly [number, number, number])[] = [
  [0, 0.95, 0],
  [0, 1.06, 0],
  [0, 1.24, 0],
  [0, 1.485, -0.008],
  [0, 1.555, 0.004],
  [0.178, 1.42, -0.004],
  [0.214, 1.145, -0.012],
  [0.238, 0.9, 0.012],
  [-0.178, 1.42, -0.004],
  [-0.214, 1.145, -0.012],
  [-0.238, 0.9, 0.012],
  [0.092, 0.925, 0],
  [0.096, 0.5, 0.006],
  [0.098, 0.085, -0.012],
  [-0.092, 0.925, 0],
  [-0.096, 0.5, 0.006],
  [-0.098, 0.085, -0.012],
];
export const THIGH = 0.425,
  SHIN = 0.415;

export function makeSkeleton() {
  const bones = REST.map(() => new Bone());
  REST.forEach((p, i) => {
    const q = PARENT[i]!;
    bones[i]!.position.set(p[0], p[1], p[2]);
    if (q >= 0) {
      const r = REST[q]!;
      bones[i]!.position.sub(new Vector3(r[0], r[1], r[2]));
      bones[q]!.add(bones[i]!);
    }
  });
  bones[0]!.updateMatrixWorld(true);
  return new Skeleton(bones);
}

/** Pose : trois angles par articulation, plus un décalage du bassin. */
export class Pose {
  r = new Float32Array(JN * 3);
  x = 0;
  y = 0;
  z = 0;
  /** 0 : le bassin suit les pieds ; 1 : hauteur imposée. */ free = 0;
  clear() {
    this.r.fill(0);
    this.x = this.y = this.z = this.free = 0;
    return this;
  }
  copy(o: Pose) {
    this.r.set(o.r);
    this.x = o.x;
    this.y = o.y;
    this.z = o.z;
    this.free = o.free;
    return this;
  }
  mix(o: Pose, w: number, from = 0, to = JN) {
    for (let i = from * 3; i < to * 3; i++) this.r[i]! += (o.r[i]! - this.r[i]!) * w;
    if (from === 0) {
      this.x += (o.x - this.x) * w;
      this.y += (o.y - this.y) * w;
      this.z += (o.z - this.z) * w;
      this.free += (o.free - this.free) * w;
    }
    return this;
  }
  /** Angles en degrés, dans le vocabulaire du mouvement. */
  private s(j: number, x: number, y: number, z: number) {
    const r = this.r;
    r[j * 3] = x * RAD;
    r[j * 3 + 1] = y * RAD;
    r[j * 3 + 2] = z * RAD;
  }
  hips(lean = 0, turn = 0, tilt = 0) {
    this.s(0, lean, turn, tilt);
    return this;
  }
  spine(lean = 0, turn = 0, tilt = 0) {
    this.s(1, lean * 0.45, turn * 0.4, tilt * 0.5);
    this.s(2, lean * 0.55, turn * 0.6, tilt * 0.5);
    return this;
  }
  head(nod = 0, turn = 0, tilt = 0) {
    this.s(3, nod * 0.4, turn * 0.4, tilt * 0.4);
    this.s(4, nod * 0.6, turn * 0.6, tilt * 0.6);
    return this;
  }
  /** flex : vers l'avant ; abd : écart du corps ; twist : rotation interne ; elbow : pliure ; side : 1 gauche, -1 droite. */
  arm(side: 1 | -1, flex: number, abd = 4, elbow = 12, twist = 0, wrist = 0) {
    const a = side > 0 ? 5 : 8;
    this.s(a, -flex, -twist * side, abd * side);
    this.s(a + 1, -elbow, 0, 0);
    this.s(a + 2, wrist, 0, 0);
    return this;
  }
  leg(side: 1 | -1, flex: number, knee = 0, ankle = 0, abd = 0, twist = 0) {
    const a = side > 0 ? 11 : 14;
    this.s(a, -flex, twist * side, abd * side);
    this.s(a + 1, knee, 0, 0);
    this.s(a + 2, -ankle, 0, 0);
    return this;
  }

  /** Applique la pose aux os, bassin ajusté pour que le pied le plus bas touche le sol. */
  apply(b: Bone[]) {
    const r = this.r;
    for (let i = 0; i < JN; i++) b[i]!.rotation.set(r[i * 3]!, r[i * 3 + 1]!, r[i * 3 + 2]!);
    let need = -1e9;
    for (const a of [11, 14]) {
      const h = -r[a * 3]! - r[0]!,
        k = r[a * 3 + 3]!,
        f = r[a * 3 + 6]!,
        s = h - k,
        e = -f + s,
        c = Math.cos(r[a * 3 + 2]!);
      const an = (THIGH * Math.cos(h) + SHIN * Math.cos(s)) * c,
        heel = 0.085 * Math.cos(e) + 0.055 * Math.sin(e),
        toe = 0.085 * Math.cos(e) - 0.16 * Math.sin(e);
      need = Math.max(need, an + Math.max(heel, toe));
    }
    const y = need - (REST[11]![1] - 0);
    b[0]!.position.set(this.x, REST[0]![1] + (1 - this.free) * y + this.y, this.z);
  }
}
/** Tourne la tête vers une cible (angles en radians, relatifs au corps), sans dépasser ce qu'un cou permet. */
export function lookWith(p: Pose, yaw: number, pitch: number, w: number) {
  const y = clamp(yaw, -1.15, 1.15) * w,
    t = clamp(pitch, -0.6, 0.5) * w;
  p.r[J.neck * 3 + 1]! += y * 0.45;
  p.r[J.head * 3 + 1]! += y * 0.55;
  p.r[J.neck * 3]! += t * 0.4;
  p.r[J.head * 3]! += t * 0.6;
}
