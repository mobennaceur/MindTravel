/* Le sol : une mosaïque de milliers de tesselles. Chacune se retourne quand la couleur passe, et retombe grise quand l'Oubli la touche. */
import * as T from 'three';
import { GLSL, lumiere } from './matiere.ts';

export const PAR_METRE = 3;
const DUREE = 0.46;

/** Une tesselle : dessus, bord taillé, tranche. Le dessous est pareil, pour le retournement. */
function forme() {
  const c = 0.5 / PAR_METRE - 0.009,
    i = c - 0.026,
    h = 0.045,
    b = 0.018,
    P: number[] = [],
    N: number[] = [],
    I: number[] = [],
    quad = (a: number[][], n: number[]) => {
      const k = P.length / 3;
      for (const v of a) (P.push(...v), N.push(...n));
      I.push(k, k + 1, k + 2, k, k + 2, k + 3);
    };
  for (const s of [1, -1]) {
    const o = (l: number[][]) => (s > 0 ? l : l.slice().reverse());
    quad(
      o([
        [-i, h * s, i],
        [i, h * s, i],
        [i, h * s, -i],
        [-i, h * s, -i],
      ]),
      [0, s, 0],
    );
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2,
        C = Math.round(Math.cos(a)),
        S = Math.round(Math.sin(a)),
        r = (x: number, y: number, z: number) => [x * C + z * S, y, -x * S + z * C],
        n = Math.SQRT1_2;
      quad(o([r(-c, (h - b) * s, c), r(c, (h - b) * s, c), r(i, h * s, i), r(-i, h * s, i)]), r(0, n * s, n));
      if (s > 0) quad([r(-c, b - h, c), r(c, b - h, c), r(c, h - b, c), r(-c, h - b, c)], r(0, 0, 1));
    }
  }
  const g = new T.InstancedBufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
  g.setIndex(I);
  return g;
}

export class Tapis {
  readonly groupe = new T.Group();
  readonly W: number;
  readonly H: number;
  /** Par case : moment du retournement, vive ou non, direction du passage, présence. */
  readonly etat: Float32Array;
  readonly carte: T.DataTexture;
  total = 0;
  vives = 0;
  private sale = false;

  /** `l`, `h` en mètres ; `sol(x, z)` dit si la case (en tesselles) existe ; `teintes` : trois octets par case. */
  constructor(l: number, h: number, sol: (x: number, z: number) => boolean, teintes: Uint8Array, vivant = false) {
    const W = (this.W = l * PAR_METRE),
      H = (this.H = h * PAR_METRE);
    this.etat = new Float32Array(W * H * 4);
    const pas = 8 * PAR_METRE,
      f = forme(),
      m = matiereTapis();
    for (let bz = 0; bz < H; bz += pas)
      for (let bx = 0; bx < W; bx += pas) {
        const ou: number[] = [],
          co: number[] = [];
        for (let z = bz; z < Math.min(H, bz + pas); z++)
          for (let x = bx; x < Math.min(W, bx + pas); x++) {
            const i = (z * W + x) * 4;
            this.etat[i] = -9;
            this.etat[i + 1] = vivant ? 1 : 0;
            if (!sol(x, z)) continue;
            this.etat[i + 3] = 1;
            this.total++;
            ou.push((x + 0.5) / PAR_METRE, (z + 0.5) / PAR_METRE);
            const k = (z * W + x) * 3;
            co.push(teintes[k], teintes[k + 1], teintes[k + 2], Math.floor(Math.random() * 256));
          }
        if (!ou.length) continue;
        const g = new T.InstancedBufferGeometry();
        g.index = f.index;
        g.attributes = { ...f.attributes };
        g.setAttribute('ou', new T.InstancedBufferAttribute(new Float32Array(ou), 2));
        g.setAttribute('teinte', new T.InstancedBufferAttribute(new Uint8Array(co), 4, true));
        g.instanceCount = ou.length / 2;
        const cx = (bx + pas / 2) / PAR_METRE,
          cz = (bz + pas / 2) / PAR_METRE;
        g.boundingSphere = new T.Sphere(new T.Vector3(cx, 0, cz), 6.2);
        const o = new T.Mesh(g, m);
        o.receiveShadow = true;
        this.groupe.add(o);
      }
    if (vivant) this.vives = this.total;
    this.carte = new T.DataTexture(this.etat, W, H, T.RGBAFormat, T.FloatType);
    this.carte.needsUpdate = true;
  }
  /** Fait de cette mosaïque celle que toutes les matières lisent. */
  sert() {
    lumiere.etat.value = this.carte;
    lumiere.carte.value.set(this.W, this.H, PAR_METRE);
  }
  i(x: number, z: number) {
    const a = Math.floor(x * PAR_METRE),
      b = Math.floor(z * PAR_METRE);
    return a < 0 || b < 0 || a >= this.W || b >= this.H ? -1 : (b * this.W + a) * 4;
  }
  vif(x: number, z: number) {
    const i = this.i(x, z);
    return i >= 0 && this.etat[i + 3] > 0 && this.etat[i + 1] > 0.5;
  }
  /** Retourne les cases autour d'un point. Rend combien ont changé. `onde` : secondes de retard par mètre. */
  retourne(x: number, z: number, r: number, vif: boolean, onde = 0.05, r0 = 0) {
    const P = PAR_METRE,
      x0 = Math.max(0, Math.floor((x - r) * P)),
      x1 = Math.min(this.W - 1, Math.floor((x + r) * P)),
      z0 = Math.max(0, Math.floor((z - r) * P)),
      z1 = Math.min(this.H - 1, Math.floor((z + r) * P)),
      v = vif ? 1 : 0,
      t = lumiere.temps.value;
    let n = 0;
    for (let b = z0; b <= z1; b++)
      for (let a = x0; a <= x1; a++) {
        const i = (b * this.W + a) * 4;
        if (!this.etat[i + 3] || this.etat[i + 1] === v) continue;
        const dx = (a + 0.5) / P - x,
          dz = (b + 0.5) / P - z,
          d = Math.hypot(dx, dz);
        if (d > r || d < r0) continue;
        this.etat[i] = t + d * onde + Math.random() * 0.05;
        this.etat[i + 1] = v;
        this.etat[i + 2] = Math.atan2(dz, dx);
        n++;
      }
    if (n) {
      this.vives += vif ? n : -n;
      this.sale = true;
    }
    return n;
  }
  envoie() {
    if (this.sale) this.carte.needsUpdate = true;
    this.sale = false;
  }
  libere() {
    this.carte.dispose();
    this.groupe.traverse((o) => (o as T.Mesh).geometry?.dispose());
  }
}

function matiereTapis() {
  const m = new T.ShaderMaterial({
    lights: true,
    uniforms: { ...T.UniformsUtils.clone(T.UniformsLib.lights), ...lumiere },
    vertexShader: /* glsl */ `
#include <common>
#include <shadowmap_pars_vertex>
${GLSL.commun}
attribute vec2 ou;
attribute vec4 teinte;
varying vec3 vC, vN, vW;
varying float vVie;
void main() {
  vec4 e = texelFetch(etat, ivec2(ou * carte.z), 0);
  float t = temps - e.x, u = clamp(t / ${DUREE}, 0., 1.), va = t < 0. ? 0. : u;
  float av = 1. - e.y, vie = t < 0. ? av : (u < .5 ? av : e.y);
  float a = va >= 1. ? 0. : PI * (1. - pow(1. - va, 2.2));
  vec2 d = vec2(cos(e.z), sin(e.z));
  float h = teinte.a, h2 = fract(h * 37.7), h3 = fract(h * 91.3);
  // terne : enfoncée et de travers ; vive : posée, à peine penchée pour scintiller
  float tr = mix(.17, .035, vie);
  vec3 p = position, n = normal;
  float rx = (h2 - .5) * tr, rz = (h3 - .5) * tr;
  p.y += p.x * rz + p.z * rx;
  n = normalize(vec3(n.x - rz * n.y, n.y, n.z - rx * n.y));
  // retournement autour d'un axe couché, dans le sens du passage
  vec3 k = vec3(-d.y, 0., d.x);
  float c = cos(a), s = sin(a);
  p = p * c + cross(k, p) * s + k * dot(k, p) * (1. - c);
  n = n * c + cross(k, n) * s + k * dot(k, n) * (1. - c);
  p.y += mix(-.075 - h * .03, -.05, vie) + sin(PI * va) * .46;
  vec4 worldPosition = vec4(p + vec3(ou.x, 0., ou.y), 1.);
  vec3 col = lin(teinte.rgb) * (.90 + .20 * h2);
  float g = .30 + .13 * h + .06 * h3;
  vC = mix(vec3(g * .93, g * .90, g * 1.08) * g * 1.5, col, vie);
  vN = n; vW = worldPosition.xyz; vVie = vie;
  vec3 transformedNormal = normalMatrix * n;
  gl_Position = projectionMatrix * viewMatrix * worldPosition;
  #include <shadowmap_vertex>
}`,
    fragmentShader: /* glsl */ `
#include <common>
#include <packing>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
${GLSL.eclaire}
varying vec3 vC, vN, vW;
varying float vVie;
void main() {
  vec3 N = normalize(vN), V = normalize(cameraPosition - vW);
  float ao = smoothstep(-.12, -.01, vW.y) * .45 + .55;
  vec3 c = eclaire(vC, N, V, ao, mix(.05, .5, vVie), 0., 0., getShadowMask());
  gl_FragColor = sortie(c, distance(cameraPosition, vW));
}`,
  });
  for (const [k, v] of Object.entries(lumiere)) m.uniforms[k] = v;
  return m;
}
