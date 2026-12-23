/* Une zone de jeu : le décor fixe, rangé par cases pour ne dessiner que ce que voit la caméra, et ses collisions. */
import { Group, InstancedMesh, Matrix4, Mesh, type MeshLambertMaterial } from 'three';
import { Mesher } from '../geo/mesher.ts';
import { Space } from './collide.ts';
const SIZE = 44;
export class Zone {
  space = new Space();
  chunks = new Map<string, Mesher>();
  private far = new Set<string>();
  chunk(x: number, z: number) {
    return this.named(`${Math.floor(x / SIZE)},${Math.floor(z / SIZE)}`);
  }
  named(k: string, far = false) {
    let m = this.chunks.get(k);
    if (!m) {
      this.chunks.set(k, (m = new Mesher()));
      if (far) this.far.add(k);
    }
    return m;
  }
  y(x: number, z: number) {
    return this.space.ground(x, z);
  }
  /** Pose un objet au sol. */
  put(x: number, z: number, ry: number, fn: (m: Mesher) => void, dy = 0) {
    const m = this.chunk(x, z);
    m.at(x, this.y(x, z) + dy, z, ry, () => fn(m));
    return this;
  }
  /** Objets répétés au loin : un modèle, beaucoup de copies. */
  protos = new Map<string, { m: Mesher; at: Matrix4[] }>();
  copy(kind: string, make: (m: Mesher) => void, x: number, y: number, z: number, ry: number, s = 1) {
    let p = this.protos.get(kind);
    if (!p) {
      p = { m: new Mesher(), at: [] };
      make(p.m);
      this.protos.set(kind, p);
    }
    p.at.push(
      new Matrix4()
        .makeRotationY(ry)
        .scale({ x: s, y: s, z: s } as never)
        .setPosition(x, y, z),
    );
  }
  isFar(k: string) {
    return this.far.has(k);
  }
  /** Convertit en maillages. bake : ouverture au ciel précalculée, sommet par sommet, dans l'ordre des cases. */
  build(mat: MeshLambertMaterial, bake?: Uint8Array | null): Group {
    const g = new Group();
    let o = 0,
      n = 0;
    for (const m of this.chunks.values()) n += m.count;
    const ok = !!bake && bake.length === n;
    if (bake && !ok) console.warn('éclairage précalculé ignoré :', bake.length, 'sommets attendus', n);
    for (const [k, m] of this.chunks) {
      const me = new Mesh(m.build(ok ? bake!.subarray(o, o + m.count) : undefined), mat);
      o += m.count;
      me.name = k;
      me.castShadow = !this.far.has(k);
      me.receiveShadow = true;
      me.matrixAutoUpdate = false;
      g.add(me);
    }
    for (const [k, p] of this.protos) {
      const im = new InstancedMesh(p.m.build(), mat, p.at.length);
      p.at.forEach((q, i) => im.setMatrixAt(i, q));
      im.name = k;
      im.receiveShadow = true;
      im.computeBoundingSphere();
      g.add(im);
    }
    return g;
  }
}
