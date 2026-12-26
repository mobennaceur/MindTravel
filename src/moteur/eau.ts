/* Ce qui entoure le niveau : la mer de Carthage, ou les cendres de Pompéi. Tout reprend sa couleur à mesure que la mosaïque revient. */
import * as T from 'three';
import { GLSL, lumiere } from './matiere.ts';

export type Autour = 'mer' | 'cendre';
export class Etendue {
  readonly o: T.Mesh;
  readonly m: T.ShaderMaterial;
  constructor(genre: Autour, l: number, h: number, terre: (x: number, z: number) => boolean) {
    // distance à la terre, en quarts de mètre, sur une bande de 12 m autour
    const B = 12,
      P = 2,
      W = (l + B * 2) * P,
      H = (h + B * 2) * P,
      d = new Float32Array(W * H).fill(99);
    for (let z = 0; z < H; z++)
      for (let x = 0; x < W; x++) if (terre((x + 0.5) / P - B, (z + 0.5) / P - B)) d[z * W + x] = 0;
    const pas = [
      [-1, 0, 1],
      [0, -1, 1],
      [-1, -1, Math.SQRT2],
      [1, -1, Math.SQRT2],
    ];
    for (const s of [1, -1])
      for (let k = 0; k < W * H; k++) {
        const i = s > 0 ? k : W * H - 1 - k,
          x = i % W,
          z = (i / W) | 0;
        for (const [a, b, c] of pas) {
          const X = x + a * s,
            Z = z + b * s;
          if (X >= 0 && Z >= 0 && X < W && Z < H) d[i] = Math.min(d[i], d[Z * W + X] + c / P);
        }
      }
    const t = new T.DataTexture(
      Uint8Array.from(d, (x) => Math.min(255, x * 32)),
      W,
      H,
      T.RedFormat,
    );
    t.magFilter = t.minFilter = T.LinearFilter;
    t.needsUpdate = true;
    this.m = new T.ShaderMaterial({
      lights: true,
      defines: genre === 'cendre' ? { CENDRE: '' } : {},
      uniforms: {
        ...T.UniformsUtils.clone(T.UniformsLib.lights),
        ...lumiere,
        rive: { value: t },
        zone: { value: new T.Vector4(-B, -B, l + B * 2, h + B * 2) },
        vie: { value: 0 },
      },
      vertexShader: /* glsl */ `
#include <common>
#include <shadowmap_pars_vertex>
varying vec3 vW;
void main() {
  vec3 objectNormal = vec3(0., 1., 0.), transformedNormal = normalMatrix * objectNormal;
  vec4 worldPosition = modelMatrix * vec4(position, 1.);
  vW = worldPosition.xyz;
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
uniform sampler2D rive;
uniform vec4 zone;
uniform float vie, temps;
varying vec3 vW;
float hz(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float br(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hz(i), hz(i + vec2(1, 0)), f.x), mix(hz(i + vec2(0, 1)), hz(i + 1.), f.x), f.y); }
void main() {
  vec2 p = vW.xz;
  vec2 uv = (p - zone.xy) / zone.zw;
  float d = (uv.x < 0. || uv.y < 0. || uv.x > 1. || uv.y > 1.) ? 8. : texture2D(rive, uv).r * 8.;
  float o = getShadowMask();
#ifdef CENDRE
  float n = br(p * .55) * .6 + br(p * 1.7) * .3 + br(p * 5.) * .1, g = br(p * .23 + 4.);
  vec3 gris = mix(vec3(.10, .095, .13), vec3(.25, .235, .30), n);
  // la campagne du Vésuve : prés, terre rousse, chemins clairs
  vec3 pre = mix(vec3(.13, .29, .09), vec3(.36, .47, .13), n), terre = mix(vec3(.42, .22, .10), vec3(.62, .38, .18), n);
  vec3 vert = mix(pre, terre, smoothstep(.60, .74, g + n * .12));
  vert = mix(vert, vec3(.72, .56, .34), smoothstep(.95, .25, d + br(p * 1.3) * .5));
  float fl = hz(floor(p * 3.2)), pf = length(fract(p * 3.2) - .5 - .28 * (vec2(hz(floor(p * 3.2) + 3.), hz(floor(p * 3.2) + 9.)) - .5));
  vert = mix(vert, fl > .955 ? vec3(.95, .82, .28) : vec3(.92, .28, .20), step(.925, fl) * smoothstep(.17, .13, pf) * step(g, .6) * step(1.2, d));
  float k = smoothstep(.0, .3, vie * 1.3 - br(p * .45 + 3.) * .8 - br(p * 2.1) * .2);
  vec3 a = mix(gris, vert, k);
  float f = abs(br(p * .9 + 21.) - .5) + abs(br(p * 2.3) - .5) * .25;
  a += vec3(1., .20, .03) * smoothstep(.045, .0, f) * (1. - k) * (1.1 + .5 * sin(temps * 2. + p.x));
  vec3 c = a * (mix(sol, ciel, 1.) + soleilCol * o * .95);
  c *= mix(.62, 1., smoothstep(0., .9, d));
#else
  vec3 clair = mix(vec3(.20, .195, .25), vec3(.10, .62, .60), vie), fond = mix(vec3(.10, .095, .14), vec3(.012, .24, .42), vie);
  vec3 c = mix(clair, fond, smoothstep(.2, 5.5, d + br(p * .35) * 1.4));
  float w = sin(p.x * 1.3 + sin(p.y * .9 + temps * .6) * 1.5 + temps * .7) * sin(p.y * 1.5 - temps * .5 + sin(p.x * .8 + temps * .3) * 1.3);
  c += mix(vec3(.03), vec3(.05, .16, .16), vie) * smoothstep(.45, .95, w);
  float b = d + .15 * sin(p.x * 2.6 + temps * 1.1) * sin(p.y * 2.2 - temps * .8) + .10 * br(p * 3. + temps * .3);
  float e = smoothstep(.42, .30, b), v = fract(b * .62 - temps * .17);
  e = max(e, smoothstep(0., .05, v) * smoothstep(.17, .09, v) * smoothstep(3.0, .5, b) * .75);
  c = mix(c, mix(vec3(.42), vec3(.92, .98, .95), vie), e);
  c *= mix(vec3(.55, .58, .75), vec3(1.), o) * 1.02;
  vec3 V = normalize(cameraPosition - vW), N = normalize(vec3(cos(p.x * 2.1 + temps * 1.2) * .10, 1., cos(p.y * 2.7 - temps) * .10));
  c += soleilCol * pow(max(dot(N, normalize(soleil + V)), 0.), 220.) * .9 * vie * o * smoothstep(.52, .8, br(p * 1.1 + vec2(temps * .25, 3.)));
#endif
  gl_FragColor = sortie(c, distance(cameraPosition, vW));
}`,
    });
    for (const [k, v] of Object.entries(lumiere)) this.m.uniforms[k] = v;
    const g = new T.PlaneGeometry(l + 120, h + 120).rotateX(-Math.PI / 2);
    g.translate(l / 2, 0, h / 2);
    this.o = new T.Mesh(g, this.m);
    this.o.position.y = genre === 'mer' ? -0.62 : -0.34;
    this.o.receiveShadow = true;
    this.o.renderOrder = -1;
  }
  vie(v: number) {
    this.m.uniforms.vie.value = v;
  }
  libere() {
    (this.m.uniforms.rive.value as T.Texture).dispose();
    this.o.geometry.dispose();
    this.m.dispose();
  }
}
