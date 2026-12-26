/* Un lot : beaucoup d'exemplaires du même modèle, dessinés d'un coup. */
import * as T from 'three';
import { modeles } from './modeles.ts';
import { matiere, type Options } from './matiere.ts';

const M = new T.Matrix4(),
  P = new T.Vector3(),
  Q = new T.Quaternion(),
  E = new T.Vector3(),
  X = new T.Euler(0, 0, 0, 'YXZ');
export class Lot {
  readonly o: T.InstancedMesh;
  private propre: T.InstancedBufferAttribute;
  n = 0;
  constructor(
    readonly nom: string,
    readonly max: number,
    opts: Options = {},
    ombre = true,
  ) {
    const g = modeles[nom].geo.clone();
    this.propre = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4);
    this.propre.setUsage(T.DynamicDrawUsage);
    g.setAttribute('propre', this.propre);
    this.o = new T.InstancedMesh(g, matiere(opts), max);
    this.o.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.o.castShadow = ombre;
    this.o.receiveShadow = true;
    this.o.frustumCulled = false;
    this.o.count = 0;
  }
  debut() {
    this.n = 0;
  }
  /** Ajoute un exemplaire. `vie` -1 : suit la case où il est posé. */
  met(
    x: number,
    y: number,
    z: number,
    ry = 0,
    e = 1,
    ey = e,
    clair = 1,
    delai = 0,
    vie = 1,
    eclat = 0,
    rx = 0,
    rz = 0,
  ) {
    if (this.n >= this.max) return;
    M.compose(P.set(x, y, z), Q.setFromEuler(X.set(rx, ry, rz)), E.set(e, ey, e));
    this.metM(M, clair, delai, vie, eclat);
  }
  metM(m: T.Matrix4, clair = 1, delai = 0, vie = 1, eclat = 0) {
    if (this.n >= this.max) return;
    this.o.setMatrixAt(this.n, m);
    this.propre.setXYZW(this.n++, clair, delai, vie, eclat);
  }
  fin() {
    this.o.count = this.n;
    this.o.visible = this.n > 0;
    if (!this.n) return;
    this.o.instanceMatrix.needsUpdate = true;
    this.propre.needsUpdate = true;
  }
  /** Pour ce qui ne bouge pas : la carte graphique garde tout, et ne dessine que si on le voit. */
  fixe() {
    this.fin();
    this.o.instanceMatrix.setUsage(T.StaticDrawUsage);
    this.o.computeBoundingSphere();
    this.o.frustumCulled = true;
    return this;
  }
  libere() {
    this.o.geometry.dispose();
    (this.o.material as T.Material).dispose();
    this.o.dispose();
  }
}
