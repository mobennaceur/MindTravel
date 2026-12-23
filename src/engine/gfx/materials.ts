/* Matière unique du jeu : couleur de sommet x détail tiré d'un tableau de textures, relief, ouverture au ciel précalculée, brume, et la Lentille (degré de certitude historique).
   Une seule matière pour tout le décor : peu d'appels de dessin, donc des images fluides et une batterie ménagée. */
import {
  Color,
  DataArrayTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  MeshDepthMaterial,
  MeshLambertMaterial,
  NoColorSpace,
  RGBADepthPacking,
  RGBAFormat,
  RepeatWrapping,
  type DataTexture,
  type Texture,
  UnsignedByteType,
  Vector2,
  Vector3,
  Vector4,
  type WebGLProgramParametersWithUniforms,
} from 'three';

export const DETAIL_LAYERS = 16;
/** Réglages partagés par tous les programmes graphiques. */
export const U = {
  uTime: { value: 0 },
  uWind: { value: 1 },
  uDetail: { value: null as DataArrayTexture | null },
  uBump: { value: 1 },
  uSunDir: { value: new Vector3(0.5, 0.6, 0.3).normalize() },
  uFogCool: { value: new Color('#9fb6c8') },
  uFogWarm: { value: new Color('#f3cf9b') },
  uFog: { value: new Vector4(0.004, 0.02, 0, 1) }, // densité, décroissance avec la hauteur, hauteur de référence, force
  uRim: { value: new Color('#ffd9a0') },
  uLens: { value: new Vector4(0, 0, 0, 0) }, // centre x, y et rayon en pixels, force
  uCert: {
    value: [
      new Color('#6f7683'),
      new Color('#4fb7c5'),
      new Color('#f2b441'),
      new Color('#b48cff'),
      new Color('#e98fb0'),
      new Color('#ff5a4d'),
    ],
  },
  uGrade: { value: new Vector3(0.42, 1.28, 1.02) }, // contraste, saturation, clarté
};
export async function loadDetail(url: string) {
  const img = await createImageBitmap(await (await fetch(url)).blob()),
    n = img.width,
    cv = document.createElement('canvas');
  cv.width = n;
  cv.height = img.height;
  const c = cv.getContext('2d', { willReadFrequently: true })!;
  c.drawImage(img, 0, 0);
  const d = c.getImageData(0, 0, n, img.height);
  const t = new DataArrayTexture(new Uint8Array(d.data.buffer), n, n, img.height / n);
  t.format = RGBAFormat;
  t.type = UnsignedByteType;
  t.colorSpace = NoColorSpace;
  t.wrapS = t.wrapT = RepeatWrapping;
  t.minFilter = LinearMipmapLinearFilter;
  t.magFilter = LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  U.uDetail.value = t;
  img.close();
  return t;
}

const FOG = /* glsl */ `
uniform vec3 uSunDir, uFogCool, uFogWarm; uniform vec4 uFog;
vec3 mtFog(vec3 col, vec3 wp, vec3 cam) { vec3 v = wp - cam; float d = length(v); vec3 r = v / max(d, 1e-3); float k = uFog.y, a = k * r.y * d, h = exp(-k * max(cam.y - uFog.z, 0.)) * (abs(a) > 1e-3 ? (1. - exp(-a)) / a : 1.); float f = (1. - exp(-d * uFog.x * h)) * uFog.w; float s = pow(max(dot(r, uSunDir), 0.), 5.); return mix(col, mix(uFogCool, uFogWarm, .12 + .88 * s), clamp(f, 0., 1.)); }
`;
export const FOG_GLSL = FOG;
/** Étalonnage : AgX garde des hautes lumières douces ; on lui rend du contraste et de la couleur. */
export const GRADE_GLSL = /* glsl */ `
uniform vec3 uGrade; vec3 mtGrade(vec3 c) { float l = dot(c, vec3(.2126, .7152, .0722)); c = mix(vec3(l), c, uGrade.y); c = mix(c, c * c * (3. - 2. * c), uGrade.x); return clamp(c * uGrade.z, 0., 1.); }
`;
const LENS = /* glsl */ `
uniform vec4 uLens; uniform vec3 uCert[6]; uniform float uTime;
vec3 mtLens(vec3 c, vec2 fc, float cert) { if (uLens.w < .004) return c; float d = distance(fc, uLens.xy), m = smoothstep(uLens.z, uLens.z - 2., d) * uLens.w; if (m <= 0.) return c; float l = dot(c, vec3(.299, .587, .114)); int k = int(cert + .5); vec3 g = vec3(l) * .62 + vec3(.05, .06, .09);
  if (k > 0) { vec3 t = pow(uCert[k], vec3(1. / 2.2)); float p = 1.; vec2 q = fc * .5; if (k == 2) p = .74 + .26 * step(.5, fract((q.x + q.y) * .11)); else if (k == 3) p = .72 + .28 * step(.5, fract((q.x + q.y) * .11)) * step(.5, fract((q.x - q.y) * .11)) + .1; else if (k == 4) p = .78 + .22 * step(length(fract(q * .12) - .5), .3); else if (k == 5) p = .8 + .35 * sin(uTime * 7. - d * .05); g = t * (l * .95 + .2) * p; } return mix(c, g, m); }
`;
/** Injecte le système commun dans une matière de three.js. */
export interface MatOpts {
  person?: boolean;
  face?: Texture | null;
  vat?: { tex: DataTexture; w: number; frames: number } | null;
  rim?: number;
  emissive?: boolean;
  flatLight?: boolean;
}
export function patch(mat: MeshLambertMaterial, o: MatOpts = {}) {
  const own = {
    uFace: { value: o.face ?? null },
    uFaceAt: { value: new Vector2(0, 0) },
    uRimK: { value: o.rim ?? (o.person ? 0.55 : 0.0) },
    uVat: { value: o.vat?.tex ?? null },
    uGlow: { value: 0 },
    uTintA: { value: new Color('#ffffff') },
  };
  mat.userData.u = own;
  mat.onBeforeCompile = (s: WebGLProgramParametersWithUniforms) => {
    Object.assign(s.uniforms, U, own);
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute vec4 tone; attribute vec4 ax; varying vec3 vTone; varying vec2 vDuv; varying float vAo; flat varying float vLay; flat varying float vCert; varying float vFace; varying vec3 vWp; uniform float uTime, uWind;
${o.vat ? VAT_PARS(o.vat.w, o.vat.frames) : ''}`,
      )
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
${o.vat ? 'vec3 vatN; vec3 vatP = mtVat(vatN); objectNormal = vatN;' : ''}`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vTone = tone.rgb; vDuv = uv; vAo = ax.x / 255.; vLay = ax.y; vCert = ax.z; vFace = 0.;
${
  o.vat
    ? 'transformed = vatP; vTone = mtVatTone(tone.rgb); vCert = 0.; vAo = 1.;'
    : o.person
      ? 'vFace = ax.w / 255.; vAo = 1.;'
      : `if (ax.w > 0.) { float sw = ax.w / 255. * uWind; vec3 o3 = transformed; 
#ifdef USE_INSTANCING
 o3 += instanceMatrix[3].xyz;
#endif
 transformed.x += sw * (sin(uTime * 1.25 + o3.x * .35 + o3.z * .2) * .16 + sin(uTime * 3.1 + o3.x * 1.7 + o3.y) * .045); transformed.z += sw * (cos(uTime * 1.05 + o3.z * .4) * .12 + sin(uTime * 2.7 + o3.z * 1.9) * .04); }`
}`,
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
vec4 mtW = vec4(transformed, 1.);
#ifdef USE_INSTANCING
 mtW = instanceMatrix * mtW;
#endif
#if defined(USE_INSTANCING_COLOR)
 vTone *= instanceColor;
#endif
vWp = (modelMatrix * mtW).xyz;`,
      )
      .replace('#include <color_vertex>', '');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
precision highp sampler2DArray; uniform sampler2DArray uDetail; uniform sampler2D uFace; uniform vec2 uFaceAt; uniform float uBump, uRimK, uGlow; uniform vec3 uRim, uTintA; varying vec3 vTone; varying vec2 vDuv; varying float vAo; flat varying float vLay; flat varying float vCert; varying float vFace; varying vec3 vWp;
vec3 mtLin(vec3 c) { return c * (c * (c * .305306011 + .682171111) + .012522878); }
${FOG}${GRADE_GLSL}${LENS}`,
      )
      .replace(
        '#include <color_fragment>',
        `vec3 mtD = vec3(.5); vec3 mtBase = mtLin(vTone) * uTintA;
${o.person ? 'if (vFace > .5) { vec4 fx = texture2D(uFace, clamp(vec2(vDuv.x, 1. - vDuv.y), .004, .996) * .5 + uFaceAt); mtBase = mix(mtBase, fx.rgb, fx.a); } else mtD = texture(uDetail, vec3(vDuv, vLay)).rgb;' : 'mtD = texture(uDetail, vec3(vDuv, vLay)).rgb;'}
if (vLay == 5. || vLay == 10. || vLay == 12. || vLay == 0. || vLay == 2.) { vec3 d2 = texture(uDetail, vec3(vDuv * 5.7 + .37, vLay)).rgb; float nk = 1. - smoothstep(4., 16., length(vViewPosition)); mtD += (d2 - vec3(.5)) * .7 * nk; }
diffuseColor.rgb *= mtBase * (mtD.r * mtD.r * 4. * .55 + mtD.r * 2. * .45);`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `{ vec2 dn = (mtD.gb - .50196) * 2. * uBump; vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 s0 = dFdx(vDuv), s1 = dFdy(vDuv); vec3 q1p = cross(q1, normal), q0p = cross(normal, q0); vec3 T = q1p * s0.x + q0p * s1.x, B = q1p * s0.y + q0p * s1.y; float dm = max(dot(T, T), dot(B, B)); float sc = dm == 0. ? 0. : inversesqrt(dm); normal = normalize(T * (dn.x * sc) + B * (dn.y * sc) + normal * (1. - .5 * dot(dn, dn))); }`,
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
reflectedLight.indirectDiffuse *= mix(.16, 1., vAo); reflectedLight.directDiffuse *= mix(.62, 1., smoothstep(0., .55, vAo));`,
      )
      .replace(
        '#include <opaque_fragment>',
        /* Métal et céramique vernissée : un ciel, un horizon et un sol imaginaires s'y reflètent, éclairés comme le lieu. */
        `if (vLay == 14.) { vec3 mtR = transformDirectionByInverseViewMatrix(reflect(-normalize(vViewPosition), normalize(nonPerturbedNormal + normal)), viewMatrix); vec3 dI = max(diffuseColor.rgb, vec3(1e-3)), mtA = reflectedLight.indirectDiffuse / dI, mtS = reflectedLight.directDiffuse / dI; float env = mix(.16, 1.5, smoothstep(-.22, .1, mtR.y)) * mix(1., .42, smoothstep(.1, .8, mtR.y)); outgoingLight = outgoingLight * .5 + diffuseColor.rgb * ((mtA + mtS * .35) * env * 1.5 + mtS * pow(max(dot(mtR, uSunDir), 0.), 26.) * 3.2); }
{ float fr = pow(1. - max(dot(normalize(vViewPosition), normal), 0.), 3.); outgoingLight += uRim * fr * uRimK * (.35 + .65 * max(dot(normalize(vWp - cameraPosition), uSunDir), 0.)) * (diffuseColor.rgb + .06); outgoingLight += diffuseColor.rgb * uGlow; }
#include <opaque_fragment>
gl_FragColor.rgb = mtFog(gl_FragColor.rgb, vWp, cameraPosition);`,
      )
      .replace(
        '#include <colorspace_fragment>',
        `#include <colorspace_fragment>
gl_FragColor.rgb = mtGrade(gl_FragColor.rgb);
gl_FragColor.rgb = mtLens(gl_FragColor.rgb, gl_FragCoord.xy, vCert);`,
      )
      .replace('#include <fog_fragment>', '');
  };
  mat.customProgramCacheKey = () => `mt${o.person ? 'p' : 'w'}${o.vat ? 'v' + o.vat.w + '_' + o.vat.frames : ''}`;
  return mat;
}
/* Foule : mouvement précalculé dans une texture, un seul appel de dessin pour tous. */
const VAT_PARS = (w: number, f: number) => /* glsl */ `
uniform highp sampler2D uVat; attribute float vid; attribute vec4 iAnim; attribute vec3 iSkin; attribute vec3 iCloth; attribute vec3 iHair;
vec3 mtVat(out vec3 n) { float fr = fract(iAnim.x + uTime * iAnim.y) * ${f.toFixed(1)}; float a = floor(fr), b = mod(a + 1., ${f.toFixed(1)}), t = fr - a; int x = int(mod(vid, ${w.toFixed(1)})), r = int(vid / ${w.toFixed(1)}); int R = ROWS; ivec2 pa = ivec2(x, int(a) * R * 2 + r), pb = ivec2(x, int(b) * R * 2 + r); vec3 p = mix(texelFetch(uVat, pa, 0).xyz, texelFetch(uVat, pb, 0).xyz, t); n = normalize(mix(texelFetch(uVat, pa + ivec2(0, R), 0).xyz, texelFetch(uVat, pb + ivec2(0, R), 0).xyz, t)); return p; }
vec3 mtVatTone(vec3 c) { return c.r > .5 && c.g < .12 && c.b < .12 ? iSkin * c.r : c.g > .5 && c.r < .12 && c.b < .12 ? iCloth * c.g : c.b > .5 && c.r < .12 && c.g < .12 ? iHair * c.b : c; }`;
export const worldMat = (o: MatOpts = {}) => patch(new MeshLambertMaterial({ color: '#ffffff' }), o);
export function depthMat(o: MatOpts = {}) {
  const m = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
  void o;
  return m;
}
