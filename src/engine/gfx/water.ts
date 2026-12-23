/* Eau : rides en deux couches, reflet du ciel selon l'angle, éclats de soleil, fond visible près des bords, écume légère.
   L'attribut « ax.x » porte la profondeur (0 au bord, 255 au large). */
import { Color, Mesh, ShaderMaterial, type BufferGeometry, UniformsLib, UniformsUtils } from 'three';
import { FOG_GLSL, GRADE_GLSL, U } from './materials.ts';
export function makeWater(
  geo: BufferGeometry,
  o: { deep: string; shallow: string; sky: string; horizon: string; flow?: readonly [number, number]; calm?: number },
) {
  const m = new ShaderMaterial({
    lights: true,
    transparent: true,
    depthWrite: true,
    uniforms: {
      ...UniformsUtils.clone(UniformsLib.lights),
      ...U,
      uDeep: { value: new Color(o.deep) },
      uShal: { value: new Color(o.shallow) },
      uSkyC: { value: new Color(o.sky) },
      uHor: { value: new Color(o.horizon) },
      uFlow: { value: o.flow ?? [0, 0.05] },
      uCalm: { value: o.calm ?? 1 },
      uSunC: { value: new Color('#ffe9c0') },
    },
    vertexShader: /* glsl */ `attribute vec4 ax; varying vec3 vWp; varying float vDep; void main() { vDep = ax.x / 255.; vec4 w = modelMatrix * vec4(position, 1.); vWp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `varying vec3 vWp; varying float vDep; uniform vec3 uDeep, uShal, uSkyC, uHor, uSunC; uniform vec2 uFlow; uniform float uTime, uCalm; ${FOG_GLSL}${GRADE_GLSL}
uniform vec4 uLens; 
float h2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
float wav(vec2 p) { vec2 f = uFlow * uTime; return n2(p * .55 - f * .6) * .55 + n2(mat2(.8, .6, -.6, .8) * p * 1.35 - f * 1.4 + uTime * .16) * .3 + n2(p * 3.4 - f * 3. - uTime * .3) * .15; }
void main() { vec3 V = cameraPosition - vWp; float dist = length(V); V /= dist; vec2 p = vWp.xz; float e = .06 + dist * .004, fade = 1. / (1. + dist * .035); float a = wav(p), bx = wav(p + vec2(e, 0.)), bz = wav(p + vec2(0., e)); vec3 N = normalize(vec3(-(bx - a) / e * .34 * uCalm * fade, 1., -(bz - a) / e * .34 * uCalm * fade));
  float nv = max(dot(N, V), 0.), F = .03 + .97 * pow(1. - nv, 5.); F = mix(F, min(1., F * 1.15), .5); vec3 R = reflect(-V, N); R.y = abs(R.y); float s = max(dot(R, uSunDir), 0.);
  vec3 sky = mix(uHor, uSkyC, smoothstep(0., .5, R.y)); sky = mix(sky, uFogWarm, .6 * pow(s, 6.) * smoothstep(.6, 0., R.y)); float dp = smoothstep(0., .75, vDep); vec3 body = mix(uShal, uDeep, dp) * (.72 + .5 * a);
  vec3 c = mix(body, sky, F); float gl = pow(s, 420.) * 9. + pow(s, 70.) * .5; c += uSunC * gl * (.35 + fade);
  float fo = smoothstep(.13, .02, vDep + (a - .5) * .1) * smoothstep(.42, .62, n2(p * 2.6 + uTime * .25)); c = mix(c, vec3(.86, .84, .76), fo * .5);
  float al = mix(.62, .97, smoothstep(0., .3, vDep)); al = max(al, F); c = mtFog(c, vWp, cameraPosition); gl_FragColor = vec4(c, al);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.rgb = mtGrade(gl_FragColor.rgb);
  if (uLens.w > .004) { float m = smoothstep(uLens.z, uLens.z - 2., distance(gl_FragCoord.xy, uLens.xy)) * uLens.w; float l = dot(gl_FragColor.rgb, vec3(.3, .59, .11)); gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(l) * .62 + vec3(.05, .06, .09), m); } }`,
  });
  const k = new Mesh(geo, m);
  k.renderOrder = 2;
  return k;
}
