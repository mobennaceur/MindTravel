/* Foules : le mouvement d'un personnage simplifié est enregistré dans une texture, puis rejoué par la carte graphique pour des dizaines de figurants en un seul appel de dessin. */
import {
  BufferAttribute,
  Color,
  DataTexture,
  FloatType,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  MeshDepthMaterial,
  NearestFilter,
  Quaternion,
  RGBADepthPacking,
  RGBAFormat,
  SkinnedMesh,
  Vector3,
  type BufferGeometry,
} from 'three';
import { U, worldMat } from '../gfx/materials.ts';
import { buildBody, type Look } from './body.ts';
import { makeSkeleton, Pose } from './rig.ts';
import { MeshBasicMaterial } from 'three';

const TW = 256;
const cache = new Map<string, { geo: BufferGeometry; tex: DataTexture; frames: number; rows: number }>();
/** Enregistre un cycle. Les couleurs pures rouge, vert et bleu servent de repères : peau, tissu, cheveux. */
export function record(key: string, look: Partial<Look>, frames: number, pose: (p: Pose, ph: number) => void) {
  const k = cache.get(key);
  if (k) return k;
  const geo = buildBody({
      sex: 'm',
      hair: 'court',
      top: 'nu',
      bottom: 'pagne',
      shoes: 'nus',
      ...look,
      skin: '#ff0000',
      bottomColor: '#00ff00',
      topColor: '#00ff00',
      accent: '#00ff00',
      hairColor: '#0000ff',
      q: look.q ?? 0.5,
    }),
    mesh = new SkinnedMesh(geo, new MeshBasicMaterial()),
    sk = makeSkeleton();
  mesh.add(sk.bones[0]!);
  mesh.bind(sk);
  const n = geo.getAttribute('position').count,
    rows = Math.ceil(n / TW),
    data = new Float32Array(TW * rows * 2 * frames * 4),
    p = new Pose(),
    v = new Vector3(),
    w = new Vector3(),
    pos = geo.getAttribute('position'),
    nor = geo.getAttribute('normal');
  for (let f = 0; f < frames; f++) {
    p.clear();
    pose(p, f / frames);
    p.apply(sk.bones);
    mesh.updateMatrixWorld(true);
    sk.update();
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(pos, i);
      w.fromBufferAttribute(nor, i).multiplyScalar(0.01).add(v);
      mesh.applyBoneTransform(i, v);
      mesh.applyBoneTransform(i, w);
      w.sub(v).normalize();
      const r = Math.floor(i / TW),
        x = i % TW,
        a = ((f * rows * 2 + r) * TW + x) * 4,
        b = ((f * rows * 2 + rows + r) * TW + x) * 4;
      data[a] = v.x;
      data[a + 1] = v.y;
      data[a + 2] = v.z;
      data[b] = w.x;
      data[b + 1] = w.y;
      data[b + 2] = w.z;
    }
  }
  const tex = new DataTexture(data, TW, rows * 2 * frames, RGBAFormat, FloatType);
  tex.minFilter = tex.magFilter = NearestFilter;
  tex.needsUpdate = true;
  const id = new Float32Array(n);
  for (let i = 0; i < n; i++) id[i] = i;
  geo.setAttribute('vid', new BufferAttribute(id, 1));
  geo.deleteAttribute('skinIndex');
  geo.deleteAttribute('skinWeight');
  const o = { geo, tex, frames, rows };
  cache.set(key, o);
  return o;
}
export interface Extra {
  x: number;
  y: number;
  z: number;
  ry: number;
  ph?: number;
  speed?: number;
  skin?: string;
  cloth?: string;
  hair?: string;
  s?: number;
}
const SK = ['#7a4b30', '#6a3f28', '#8a5a3c', '#5d3824', '#94654a'],
  CL = ['#eee3cb', '#e4d5b4', '#f3ecdc', '#d9c69c'],
  HA = ['#17110e', '#201713'];
export class Crowd {
  mesh: InstancedMesh;
  anim: InstancedBufferAttribute;
  private m = new Matrix4();
  private q = new Quaternion();
  private up = new Vector3(0, 1, 0);
  private v = new Vector3();
  private s = new Vector3();
  n: number;
  constructor(rec: ReturnType<typeof record>, list: Extra[]) {
    const n = (this.n = list.length),
      geo = rec.geo.clone(),
      vat = { tex: rec.tex, w: TW, frames: rec.frames },
      mat = worldMat({ vat });
    mat.defines = { ...(mat.defines ?? {}), ROWS: String(rec.rows) };
    this.mesh = new InstancedMesh(geo, mat, n);
    this.anim = new InstancedBufferAttribute(new Float32Array(n * 4), 4);
    const a = new Float32Array(n * 3),
      b = new Float32Array(n * 3),
      c = new Float32Array(n * 3),
      k = new Color(),
      rgb = { r: 0, g: 0, b: 0 };
    list.forEach((e, i) => {
      this.place(i, e);
      this.anim.setXYZW(i, e.ph ?? Math.random(), e.speed ?? 0.8, 0, 0);
      for (const [arr, l, own] of [
        [a, SK, e.skin],
        [b, CL, e.cloth],
        [c, HA, e.hair],
      ] as const) {
        k.set(own ?? l[(i * 7 + 3) % l.length]!).getRGB(rgb, 'srgb');
        arr.set([rgb.r, rgb.g, rgb.b], i * 3);
      }
    });
    geo.setAttribute('iAnim', this.anim);
    geo.setAttribute('iSkin', new InstancedBufferAttribute(a, 3));
    geo.setAttribute('iCloth', new InstancedBufferAttribute(b, 3));
    geo.setAttribute('iHair', new InstancedBufferAttribute(c, 3));
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    const dm = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
    dm.defines = { ROWS: String(rec.rows) };
    dm.onBeforeCompile = (s) => {
      s.uniforms.uVat = { value: rec.tex };
      s.uniforms.uTime = U.uTime;
      s.vertexShader = s.vertexShader
        .replace(
          '#include <common>',
          `#include <common>\nuniform highp sampler2D uVat; uniform float uTime; attribute float vid; attribute vec4 iAnim;`,
        )
        .replace(
          '#include <begin_vertex>',
          `float fr = fract(iAnim.x + uTime * iAnim.y) * ${rec.frames.toFixed(1)}; int f = int(fr); vec3 transformed = texelFetch(uVat, ivec2(int(mod(vid, ${TW}.)), f * ROWS * 2 + int(vid / ${TW}.)), 0).xyz;`,
        );
    };
    dm.customProgramCacheKey = () => 'vatd' + rec.frames + '_' + rec.rows;
    this.mesh.customDepthMaterial = dm;
  }
  place(i: number, e: Extra) {
    this.mesh.setMatrixAt(
      i,
      this.m.compose(this.v.set(e.x, e.y, e.z), this.q.setFromAxisAngle(this.up, e.ry), this.s.setScalar(e.s ?? 1)),
    );
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  /** Cadence d'un figurant : 0 fige son mouvement. */
  pace(i: number, phase: number, speed: number) {
    this.anim.setXYZW(i, phase, speed, 0, 0);
    this.anim.needsUpdate = true;
  }
}
