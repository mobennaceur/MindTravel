/* Chaînes et cordes : des maillons tendus entre deux points, ou qui pendent et se balancent. */
import * as T from 'three';
import { repetee } from '../moteur/lumiere.ts';

const M = new T.Matrix4(),
  Q = new T.Quaternion(),
  H = new T.Vector3(0, 1, 0),
  TOUR = new T.Quaternion().setFromAxisAngle(H, Math.PI / 2);
export class Chaine extends T.InstancedMesh {
  readonly n: number;
  readonly L: number;
  /** Position de chaque nœud, dans le repère du parent. */
  readonly p: T.Vector3[];
  private q: T.Vector3[];
  constructor(n: number, L: number, m: T.MeshStandardMaterial, e = 0.034) {
    const g = new T.TorusGeometry(e, e * 0.3, 5, 9).scale(1, (L / n / (e * 2)) * 1.32, 1);
    super(g, repetee(m), n);
    this.n = n;
    this.L = L;
    this.p = Array.from({ length: n + 1 }, () => new T.Vector3());
    this.q = this.p.map((v) => v.clone());
    this.castShadow = true;
    this.frustumCulled = false;
  }
  private pose(n = this.n) {
    this.count = n;
    const d = new T.Vector3(),
      c = new T.Vector3(),
      u = new T.Vector3(1, 1, 1);
    for (let i = 0; i < n; i++) {
      d.copy(this.p[i + 1]!).sub(this.p[i]!);
      c.copy(this.p[i]!).addScaledVector(d, 0.5);
      Q.setFromUnitVectors(H, d.normalize());
      if (i & 1) Q.multiply(TOUR);
      this.setMatrixAt(i, M.compose(c, Q, u));
    }
    this.instanceMatrix.needsUpdate = true;
  }
  /** Tendue entre deux points : le mou pend en arc. */
  entre(a: T.Vector3, b: T.Vector3) {
    const d = a.distanceTo(b),
      mou = Math.sqrt(Math.max(0, this.L * this.L - d * d)) * 0.42;
    for (let i = 0; i <= this.n; i++) {
      const t = i / this.n;
      this.p[i]!.lerpVectors(a, b, t).y -= mou * 4 * t * (1 - t);
    }
    this.pose();
  }
  /** Tendue sans mou : le reste de la chaîne est enroulé ailleurs, on ne montre que les maillons utiles. */
  tire(a: T.Vector3, b: T.Vector3) {
    const k = Math.min(this.n, Math.max(1, Math.round((a.distanceTo(b) / this.L) * this.n)));
    for (let i = 0; i <= k; i++) this.p[i]!.lerpVectors(a, b, i / k);
    this.pose(k);
  }
  /** Départ d'une chaîne libre. */
  pend(a: T.Vector3) {
    this.p.forEach((v, i) => {
      v.copy(a).y -= (i / this.n) * this.L;
      this.q[i]!.copy(v);
    });
    this.pose();
  }
  /** Chaîne qui se balance, tenue en haut, et parfois en bas. */
  balance(dt: number, a: T.Vector3, b: T.Vector3 | null, sol = -1e9) {
    const h = Math.min(dt, 1 / 30),
      l = this.L / this.n;
    this.p.forEach((v, i) => {
      if (!i) return;
      const q = this.q[i]!,
        x = v.clone();
      v.addScaledVector(q.sub(v), -0.985).y -= 18 * h * h;
      q.copy(x);
    });
    for (let k = 0; k < 14; k++) {
      this.p[0]!.copy(a);
      if (b) this.p[this.n]!.copy(b);
      for (let i = 0; i < this.n; i++) {
        const u = this.p[i]!,
          v = this.p[i + 1]!,
          d = v.clone().sub(u),
          e = d.length() || 1e-6,
          f = (e - l) / e,
          fixe = !i,
          tenu = !!b && i === this.n - 1;
        if (!fixe) u.addScaledVector(d, tenu ? f : f * 0.5);
        if (!tenu) v.addScaledVector(d, fixe ? -f : -f * 0.5);
      }
      for (const v of this.p) if (v.y < sol) v.y = sol;
    }
    this.pose();
  }
}
