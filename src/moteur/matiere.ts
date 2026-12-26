/* La matière du monde : des couleurs franches, une ombre douce et colorée, un contre-jour, des émaux et des métaux qui brillent.
   Chaque chose a deux états : terne (l'Oubli) ou vive. Le passage de l'un à l'autre se lit dans la carte « etat ». */
import * as T from 'three';

export const lumiere = {
  temps: { value: 0 },
  soleil: { value: new T.Vector3(-0.45, 0.82, 0.36).normalize() },
  soleilCol: { value: new T.Color(1.0, 0.9, 0.72) },
  ciel: { value: new T.Color(0.55, 0.68, 0.95) },
  sol: { value: new T.Color(0.42, 0.3, 0.34) },
  brume: { value: new T.Color(0.3, 0.7, 0.8) },
  brumePres: { value: 200 },
  brumeLoin: { value: 400 },
  /** Par case : x, moment du dernier retournement ; y, 1 si la case est vive. */
  etat: { value: null as T.DataTexture | null },
  /** Largeur et hauteur de la carte en cases, cases par mètre. */
  carte: { value: new T.Vector3(1, 1, 2) },
};

export const GLSL = {
  commun: /* glsl */ `
uniform float temps;
uniform sampler2D etat;
uniform vec3 carte;
vec2 lisEtat(vec2 xz) {
  ivec2 c = ivec2(clamp(xz * carte.z, vec2(0.), carte.xy - 1.));
  return texelFetch(etat, c, 0).xy;
}
vec3 lin(vec3 c) { return c * (c * (c * .305306011 + .682171111) + .012522878); }
`,
  /** Ombres douces comparées à la main. La comparaison câblée de three.js met toute la scène à l'ombre sur certaines puces : vu deux fois
      sur l'iPhone simulé, en version 3 puis 5. Six lectures suffisent presque partout ; seize au bord d'une ombre, pour un fondu sans grain. */
  ombre: /* glsl */ `
float ombre() {
#ifdef USE_SHADOWMAP
  if (!receiveShadow) return 1.;
  vec3 s = vDirectionalShadowCoord[0].xyz / vDirectionalShadowCoord[0].w;
  s.z += directionalLightShadows[0].shadowBias;
  if (s.x < 0. || s.x > 1. || s.y < 0. || s.y > 1. || s.z > 1.) return 1.;
  vec2 q = s.xy * directionalLightShadows[0].shadowMapSize - .5, f = fract(q);
  ivec2 b = ivec2(floor(q)), m = ivec2(directionalLightShadows[0].shadowMapSize) - 1;
#define JOUR(i, j) step(s.z, texelFetch(directionalShadowMap[0], clamp(b + ivec2(i, j), ivec2(0), m), 0).r)
  float c = JOUR(-1, -1) + JOUR(2, -1) + JOUR(-1, 2) + JOUR(2, 2) + JOUR(0, 0) + JOUR(1, 1);
  if (c < .5) return 0.;
  if (c > 5.5) return 1.;
  vec4 wx = vec4(1. - f.x, 1., 1., f.x), wy = vec4(1. - f.y, 1., 1., f.y);
  float r = 0.;
  for (int j = 0; j < 4; j++) for (int i = 0; i < 4; i++) r += wx[i] * wy[j] * JOUR(i - 1, j - 1);
  return r / 9.;
#else
  return 1.;
#endif
}
`,
  eclaire: /* glsl */ `
uniform vec3 soleil, soleilCol, ciel, sol, brume;
uniform float brumePres, brumeLoin;
vec3 terne(vec3 a) {
  float l = dot(a, vec3(.35, .5, .15));
  return mix(vec3(.105, .10, .15), vec3(.42, .41, .50), smoothstep(0., .75, l));
}
vec3 eclaire(vec3 a, vec3 N, vec3 V, float ao, float gloss, float metal, float lueur, float ombre) {
  float nl = dot(N, soleil), d = smoothstep(-.12, .72, nl) * ombre;
  vec3 amb = mix(sol, ciel, N.y * .5 + .5) * mix(.32, 1., ao);
  vec3 c = a * (amb + soleilCol * d * mix(.75, 1., ao) * 1.35);
  // la lumière qui traverse un peu la matière, au bord de l'ombre
  c += a * a * soleilCol * smoothstep(0., .3, d) * (1. - smoothstep(.3, .9, d)) * .35;
  float f = pow(1. - clamp(dot(N, V), 0., 1.), 3.);
  c += mix(a, vec3(1.), .35) * ciel * f * (.25 + .75 * max(N.y, 0.)) * ao * .9;
  vec3 H = normalize(soleil + V);
  float s = pow(max(dot(N, H), 0.), exp2(2.5 + gloss * 7.)) * gloss;
  c += soleilCol * s * mix(.25, 1., ombre) * 1.1;
  if (metal > .02) {
    vec3 R = reflect(-V, N);
    vec3 e = mix(sol * .55, ciel * 1.15, smoothstep(-.12, .3, R.y));
    e += soleilCol * (pow(max(dot(R, soleil), 0.), 18.) * 2.2 + smoothstep(.55, .95, R.y) * .35);
    c = mix(c, a * e * 1.75 * mix(.35, 1., ao) + a * .12, metal * .9);
  }
  return c + a * lueur * 1.6;
}
vec4 sortie(vec3 c, float loin) {
  c = mix(c, brume, smoothstep(brumePres, brumeLoin, loin));
  c = mix(c, 1. - exp(-c * 1.12), smoothstep(.55, 1.3, max(c.r, max(c.g, c.b))));
  return linearToOutputTexel(vec4(c, 1.));
}
`,
};

/** Le héros reste visible derrière un toit, un palmier ou un géant : sa silhouette en carreaux passe au travers.
    Elle est avancée vers l'œil d'un peu plus que l'épaisseur du corps, sinon il se cacherait lui-même. */
export function silhouette(teinte: string) {
  return new T.ShaderMaterial({
    uniforms: { teinte: { value: new T.Color().setStyle(teinte, T.LinearSRGBColorSpace) }, pas: { value: 6 } },
    depthFunc: T.GreaterDepth,
    depthWrite: false,
    transparent: true,
    vertexShader: /* glsl */ `
#include <common>
#include <skinning_pars_vertex>
void main() {
  vec3 transformed = position;
  #include <skinbase_vertex>
  #include <skinning_vertex>
  vec4 v = modelViewMatrix * vec4(transformed, 1.), p = projectionMatrix * v, q = projectionMatrix * (v + vec4(0., 0., 1.2, 0.));
  gl_Position = vec4(p.xy, q.z / q.w * p.w, p.w);
}`,
    fragmentShader: /* glsl */ `
uniform vec3 teinte;
uniform float pas;
void main() {
  vec2 f = fract(gl_FragCoord.xy / pas);
  if (min(f.x, f.y) < .24) discard;
  gl_FragColor = vec4(teinte, 1.);
}`,
  });
}

export type Options = {
  /** Personnage à squelette, dont la vie et l'éclat se règlent un par un. */
  peau?: boolean;
  /** Le décor suit la case sur laquelle il est posé, et saute quand elle se retourne. */
  pose?: boolean;
  /** Ajouts dans le programme des sommets, après la mise en place. */
  bouge?: string;
  defs?: Record<string, string | number>;
};

export function matiere(o: Options = {}) {
  const m = new T.ShaderMaterial({
    lights: true,
    defines: { ...(o.peau ? { PEAU: '' } : {}), ...(o.pose ? { POSE: '' } : {}), ...o.defs },
    uniforms: {
      ...T.UniformsUtils.clone(T.UniformsLib.lights),
      ...lumiere,
      vie: { value: 1 },
      eclat: { value: new T.Vector4(1, 1, 1, 0) },
      ambiance: { value: 1 },
      colere: { value: 0 },
    },
    vertexShader: /* glsl */ `
#include <common>
#include <batching_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
${GLSL.commun}
attribute vec4 teinte, aux;
#ifdef USE_INSTANCING
attribute vec4 propre; // teinte claire ou foncée, décalage, vie forcée (-1 : suit la case), éclat
#endif
uniform float vie;
varying vec3 vC, vN, vW;
varying vec4 vA;
varying float vAo, vVie, vE;
#ifdef TACHES
varying vec3 vP;
#endif
void main() {
#ifdef TACHES
  vP = position;
#endif
  vec3 transformed = position, objectNormal = normal;
  vC = lin(teinte.rgb); vAo = teinte.a; vA = aux; vVie = vie; vE = 0.;
#ifdef PEAU
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <skinning_vertex>
#endif
  mat4 M = modelMatrix;
#ifdef RIVE
  { vec2 e = lisEtat(position.xz - normal.xz * .3); float t = temps - e.x; vVie = t < 0. ? 1. - e.y : mix(1. - e.y, e.y, smoothstep(0., .3, t)); }
#endif
#ifdef USE_INSTANCING
  M = modelMatrix * instanceMatrix;
  #ifdef USE_INSTANCING_COLOR
  vC *= instanceColor.rgb;
  #endif
  vC *= propre.x;
  vE = propre.w;
  #ifdef POSE
  {
    vec4 pied = M * vec4(0., 0., 0., 1.);
    vec2 e = lisEtat(pied.xz);
    float t = temps - e.x - propre.y;
    vVie = propre.z >= 0. ? propre.z : (t < 0. ? 1. - e.y : mix(1. - e.y, e.y, smoothstep(0., .18, t)));
    if (t > 0. && t < .9) {
      float k = exp(-5.5 * t) * sin(t * 19.);
      transformed.y *= 1. + .34 * k;
      transformed.xz *= 1. - .17 * k;
    }
  }
  #else
  vVie = propre.z >= 0. ? propre.z : vie;
  #endif
#endif
  ${o.bouge ?? ''}
  vec4 worldPosition = M * vec4(transformed, 1.);
#ifdef VENT
  worldPosition.x += sin(temps * 1.7 + worldPosition.z * .6 + worldPosition.x * .4) * aux.a * .16 * (.3 + .7 * vVie);
  worldPosition.z += sin(temps * 2.3 + worldPosition.x * .7) * aux.a * .09 * (.3 + .7 * vVie);
#endif
  vec3 transformedNormal = normalMatrix * mat3(
#ifdef USE_INSTANCING
    instanceMatrix
#else
    mat4(1.)
#endif
  ) * objectNormal;
  vN = normalize(mat3(M) * objectNormal);
  vW = worldPosition.xyz;
  gl_Position = projectionMatrix * viewMatrix * worldPosition;
  #include <shadowmap_vertex>
}`,
    fragmentShader: /* glsl */ `
#include <common>
#include <packing>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
${GLSL.ombre}
${GLSL.eclaire}
uniform vec4 eclat;
uniform float ambiance, colere;
varying vec3 vC, vN, vW;
varying vec4 vA;
varying float vAo, vVie, vE;
#ifdef TACHES
varying vec3 vP;
float hasard3(vec3 p) { return fract(sin(dot(p, vec3(12.99, 78.23, 37.72))) * 43758.55); }
#endif
void main() {
  vec3 N = normalize(vN), V = normalize(cameraPosition - vW);
  float o = ombre(), vie = vVie;
#ifdef TACHES
  // l'Oubli tombe par carreaux
  { vec3 q = vP * 3.6, i = floor(q), f = abs(fract(q) - .5);
    float n = hasard3(i), s = vie * 1.12 - n;
    vie = smoothstep(0., .02, s);
    N = normalize(N + (1. - vie) * .55 * (step(.43, f.x) * vec3(sign(fract(q.x) - .5), 0., 0.) + step(.43, f.y) * vec3(0., sign(fract(q.y) - .5), 0.) + step(.43, f.z) * vec3(0., 0., sign(fract(q.z) - .5)))); }
#endif
  vec3 a = mix(terne(vC), vC, vie);
  float g = vA.x * mix(.35, 1., vie), m = vA.y * vie;
  vec3 c = eclaire(a, N, V, vAo, g, m, vA.z * vie, o) * ambiance;
  c += vec3(1., .09, .22) * vA.z * (1. - vie) * colere * 3.;
  c = mix(c, eclat.rgb * 1.25, max(eclat.a, vE) * (.55 + .45 * (1. - abs(dot(N, V)))));
  gl_FragColor = sortie(c, distance(cameraPosition, vW));
}`,
  });
  // les valeurs communes sont partagées : une seule lumière pour tout le monde
  for (const [k, v] of Object.entries(lumiere)) m.uniforms[k] = v;
  return m;
}
