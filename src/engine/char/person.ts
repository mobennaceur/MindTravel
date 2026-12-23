/* Un personnage : corps, visage, squelette, mouvements mêlés, clignements, regard. */
import { Group, type Object3D, Sphere, SkinnedMesh, Vector3 } from 'three';
import { worldMat } from '../gfx/materials.ts';
import { clamp, damp, wrapPi } from '../core/math.ts';
import { buildBody, type Look } from './body.ts';
import { paintFace } from './face.ts';
import { J, lookWith, makeSkeleton, Pose } from './rig.ts';

export type Move = (p: Pose, t: number, me: Person) => void;
const tmp = new Vector3();
let serial = 0;
export class Person extends Group {
  look: Look;
  mesh: SkinnedMesh;
  /** Version allégée, montrée de loin. */ private far: SkinnedMesh | null = null;
  pose = new Pose();
  private from = new Pose();
  private next = new Pose();
  private move: Move = () => {};
  private blend = 1;
  private blendT = 0.3;
  t = 0;
  seed = ++serial * 1.37;
  talking = 0;
  private mouth = 0;
  private blinkAt = 1 + Math.random() * 3;
  private yaw = 0;
  private pitch = 0;
  private lookW = 0;
  target: Vector3 | null = null;
  h: number;
  slow = 0;
  constructor(look: Look, face = 256, lod = false) {
    super();
    this.look = look;
    this.h = (look.age === 'enfant' ? 0.7 : 1) * (look.height ?? 1);
    const g = buildBody(look),
      mat = worldMat({ person: true, face: paintFace(look, face) });
    this.mesh = new SkinnedMesh(g, mat);
    const sk = makeSkeleton();
    this.mesh.add(sk.bones[0]!);
    this.mesh.bind(sk);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = true;
    this.mesh.boundingSphere = new Sphere(new Vector3(0, 0.9, 0), 1.5);
    this.mesh.scale.setScalar(this.h);
    this.add(this.mesh);
    if (lod) {
      const f = (this.far = new SkinnedMesh(buildBody({ ...look, q: 0.4 }), mat));
      f.bind(sk, this.mesh.bindMatrix);
      f.castShadow = f.receiveShadow = true;
      f.boundingSphere = this.mesh.boundingSphere;
      f.scale.copy(this.mesh.scale);
      f.visible = false;
      this.add(f);
    }
    this.t = this.seed * 3;
  }
  /** De loin, le corps allégé suffit ; au-delà, il ne porte plus d'ombre. */
  detail(d: number) {
    if (!this.far) return;
    const near = d < 11;
    if (this.far.visible === near) {
      this.far.visible = !near;
      this.mesh.visible = near;
    }
    this.far.castShadow = d < 30;
  }
  bone(j: keyof typeof J): Object3D {
    return this.mesh.skeleton.bones[J[j]]!;
  }
  /** Change de mouvement en fondu. */
  play(m: Move, fade = 0.28) {
    if (m === this.move) return;
    this.from.copy(this.pose);
    this.move = m;
    this.blend = fade > 0 ? 0 : 1;
    this.blendT = fade;
  }
  get playing() {
    return this.move;
  }
  /** Lumière d'appoint pour les gros plans à contre-jour. */
  get lit() {
    return (this.mesh.material as unknown as { userData: { u: { uGlow: { value: number } } } }).userData.u.uGlow;
  }
  update(dt: number) {
    this.t += dt;
    const n = this.next.clear();
    this.move(n, this.t, this);
    if (this.blend < 1) {
      this.blend = Math.min(1, this.blend + dt / this.blendT);
      const k = this.blend * this.blend * (3 - 2 * this.blend);
      this.pose.copy(this.from).mix(n, k);
    } else this.pose.copy(n);
    let ty = 0,
      tp = 0,
      w = 0;
    if (this.target) {
      this.bone('head').getWorldPosition(tmp);
      const dx = this.target.x - tmp.x,
        dy = this.target.y - tmp.y,
        dz = this.target.z - tmp.z,
        d = Math.hypot(dx, dz);
      ty = wrapPi(Math.atan2(dx, dz) - this.rotation.y);
      tp = -Math.atan2(dy, d);
      w = Math.abs(ty) < 1.9 ? 1 : 0;
    }
    this.lookW = damp(this.lookW, w, 4, dt);
    this.yaw = damp(this.yaw, w ? clamp(ty, -1.2, 1.2) : 0, 6, dt);
    this.pitch = damp(this.pitch, w ? tp : 0, 6, dt);
    if (this.lookW > 0.01) lookWith(this.pose, this.yaw, this.pitch, this.lookW);
    this.pose.apply(this.mesh.skeleton.bones);
    this.blinkAt -= dt;
    if (this.blinkAt < -0.13) this.blinkAt = 1.6 + Math.random() * 3.6;
    this.mouth = this.talking > 0 && Math.sin(this.t * 17) + Math.sin(this.t * 11.3) > 0.1 ? 1 : 0;
    const u = this.mesh.material as unknown as {
      userData: { u: { uFaceAt: { value: { set(x: number, y: number): void } } } };
    };
    u.userData.u.uFaceAt.value.set(this.blinkAt < 0 || this.slow ? 0.5 : 0, this.mouth ? 0.5 : 0);
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.far?.geometry.dispose();
    const m = this.mesh.material as unknown as {
      dispose(): void;
      userData: { u: { uFace: { value: { dispose(): void } | null } } };
    };
    m.userData.u.uFace.value?.dispose();
    m.dispose();
    this.mesh.skeleton.dispose();
  }
}
