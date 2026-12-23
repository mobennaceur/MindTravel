/* Particules douces : poussière, gouttes, fumée, étincelles. Un seul appel de dessin. */
import {
  AdditiveBlending,
  BufferAttribute,
  Color,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  NormalBlending,
  ShaderMaterial,
  Sphere,
  Vector3,
} from 'three';
import { FOG_GLSL, GRADE_GLSL, U } from './materials.ts';
export interface Puff {
  x: number;
  y: number;
  z: number;
  vx?: number;
  vy?: number;
  vz?: number;
  size?: number;
  grow?: number;
  life?: number;
  color?: string;
  alpha?: number;
  g?: number;
  drag?: number;
}
const col = new Color();
export class Particles {
  mesh: Mesh;
  private n: number;
  private i = 0;
  private p: Float32Array;
  private v: Float32Array;
  private a: InstancedBufferAttribute;
  private c: InstancedBufferAttribute;
  private live = 0;
  constructor(n = 220, glow = false) {
    this.n = n;
    this.p = new Float32Array(n * 4);
    this.v = new Float32Array(n * 8);
    const g = new InstancedBufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.instanceCount = n;
    this.a = new InstancedBufferAttribute(this.p, 4);
    this.c = new InstancedBufferAttribute(new Float32Array(n * 4), 4);
    g.setAttribute('iP', this.a);
    g.setAttribute('iC', this.c);
    g.boundingSphere = new Sphere(new Vector3(), 1e6);
    const m = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: glow ? AdditiveBlending : NormalBlending,
      uniforms: { ...U },
      vertexShader:
        'attribute vec4 iP, iC; varying vec2 vU; varying vec4 vC; varying vec3 vWp; void main() { vU = position.xy; vC = iC; vWp = iP.xyz; vec4 v = viewMatrix * vec4(iP.xyz, 1.); v.xy += position.xy * iP.w; gl_Position = iC.a <= 0. ? vec4(2., 2., 2., 1.) : projectionMatrix * v; }',
      fragmentShader: `varying vec2 vU; varying vec4 vC; varying vec3 vWp; ${FOG_GLSL}${GRADE_GLSL} void main() { float d = length(vU), a = ${glow ? 'exp(-d * d * 5.) - .006' : 'smoothstep(1., .15, d)'} * vC.a; if (a < .004) discard; vec3 c = ${glow ? 'vC.rgb' : 'mtFog(vC.rgb, vWp, cameraPosition)'}; gl_FragColor = vec4(c, a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n gl_FragColor.rgb = mtGrade(gl_FragColor.rgb); }`,
    });
    this.mesh = new Mesh(g, m);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
  }
  add(o: Puff) {
    const i = this.i;
    this.i = (i + 1) % this.n;
    const p = this.p,
      v = this.v,
      c = this.c.array as Float32Array;
    p.set([o.x, o.y, o.z, o.size ?? 0.2], i * 4);
    v.set([o.vx ?? 0, o.vy ?? 0, o.vz ?? 0, o.grow ?? 0, o.life ?? 1, o.life ?? 1, o.g ?? 0, o.drag ?? 0], i * 8);
    col.set(o.color ?? '#d8c3a0');
    c.set([col.r, col.g, col.b, o.alpha ?? 0.4], i * 4);
    this.al[i] = o.alpha ?? 0.4;
    this.live = Math.max(this.live, o.life ?? 1);
  }
  private al: number[] = [];
  update(dt: number) {
    if (this.live <= 0) return;
    this.live -= dt;
    const p = this.p,
      v = this.v,
      c = this.c.array as Float32Array;
    for (let i = 0; i < this.n; i++) {
      const o = i * 8,
        q = i * 4;
      if (v[o + 4]! <= 0) {
        c[q + 3] = 0;
        continue;
      }
      v[o + 4]! -= dt;
      const k = Math.max(0, v[o + 4]! / v[o + 5]!),
        d = Math.exp(-v[o + 7]! * dt);
      v[o]! *= d;
      v[o + 1] = v[o + 1]! * d - v[o + 6]! * dt;
      v[o + 2]! *= d;
      p[q]! += v[o]! * dt;
      p[q + 1]! += v[o + 1]! * dt;
      p[q + 2]! += v[o + 2]! * dt;
      p[q + 3]! += v[o + 3]! * dt;
      c[q + 3] = this.al[i]! * Math.min(1, k * 1.6) * Math.min(1, (1 - k) * 9 + 0.15);
    }
    this.a.needsUpdate = this.c.needsUpdate = true;
  }
}
