/* La matière du jeu : du bois tourné, peint à la main. Couleurs franches, ombres violettes, un léger brillant de vernis. */
import { Color, DoubleSide, MeshBasicMaterial, MeshLambertMaterial } from 'three';

/** Palette de l'Égypte : pigments de l'époque (turquoise, lapis, ocres, malachite, plâtre), poussés vers le jouet. Le noir n'existe pas : c'est une prune. */
export const C = {
  prune: '#33204f',
  nuit: '#241640',
  violet: '#5b3a94',
  lilas: '#a583d8',
  lapis: '#2f56cf',
  azur: '#4aa8ec',
  turquoise: '#1fb9ae',
  lagon: '#7fded0',
  malachite: '#2f9e62',
  pousse: '#7ccb52',
  menthe: '#b9ecc4',
  soleil: '#ffc830',
  or: '#f7a81f',
  sable: '#f6cd7e',
  dune: '#eeb35c',
  ocre: '#dc7a2c',
  corail: '#f4553f',
  brique: '#bd3f31',
  rose: '#ff9a94',
  pivoine: '#ec5f86',
  platre: '#fff4de',
  calcaire: '#f7e3b6',
  pierre: '#dcbd86',
  granite: '#d98472',
  bois: '#d29553',
  acajou: '#93573a',
  limon: '#5d3b45',
  cuir: '#b86f3c',
  peau: '#c9683a',
  peau2: '#a24f2e',
  peau3: '#e09a55',
  blanc: '#ffffff',
} as const;

const LAMBERT = /* glsl */ `
varying vec3 vViewPosition; varying vec3 vLp; uniform float uGloss, uGrain; uniform vec3 uRim;
struct LambertMaterial { vec3 diffuseColor; float specularStrength; };
void RE_Direct_Lambert(const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight) {
  float d = dot(geometryNormal, directLight.direction);
  float w = mix(smoothstep(-.1, .85, d), clamp(d, 0., 1.), .3);
  float s = pow(max(dot(geometryNormal, normalize(directLight.direction + geometryViewDir)), 0.), 60.) * uGloss * step(0., d);
  reflectedLight.directDiffuse += directLight.color * (w * BRDF_Lambert(material.diffuseColor) + s * .1);
}
void RE_IndirectDiffuse_Lambert(const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight) {
  reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert(material.diffuseColor);
}
#define RE_Direct RE_Direct_Lambert
#define RE_IndirectDiffuse RE_IndirectDiffuse_Lambert
`;
/** Lumière de contour, commune à toutes les matières d'une scène. */
export const RIM = { value: new Color('#ffd9c0') };

export function toy(o: { gloss?: number; grain?: number } = {}) {
  const m = new MeshLambertMaterial({ vertexColors: true });
  const u = { uGloss: { value: o.gloss ?? 1 }, uGrain: { value: o.grain ?? 1 }, uRim: RIM };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLp = position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <lights_lambert_pars_fragment>', LAMBERT)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
{ float g = sin(vLp.y * 31. + sin(vLp.x * 2.7 + vLp.z * 3.3) * 2.6 + sin(vLp.y * 6.1 + vLp.x) * 1.7); diffuseColor.rgb *= 1. + (g * .022 + sin(vLp.x * 4.3 + vLp.z * 2. + vLp.y * 1.7) * .018) * uGrain; }`,
      )
      .replace(
        '#include <opaque_fragment>',
        `{ float f = pow(1. - max(dot(normalize(vViewPosition), normal), 0.), 3.2); outgoingLight += uRim * f * .32 * smoothstep(-.5, .7, normal.y) * (diffuseColor.rgb * .7 + .3); }
#include <opaque_fragment>`,
      );
  };
  m.customProgramCacheKey = () => 'jouet';
  return m;
}
/** Bois peint : la matière de presque tout. */
export const wood = toy();
/** Pierre et terre : sans vernis. */
export const stone = toy({ gloss: 0.12, grain: 0.7 });
/** Ce qui brille de soi-même : flamme, soleil, étoile. */
export const glow = new MeshBasicMaterial({ vertexColors: true });
export const flat = new MeshBasicMaterial({ vertexColors: true, side: DoubleSide });
