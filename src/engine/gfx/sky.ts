/* Ciel : dégradé, soleil, brume d'horizon, nuages fins. Même brume que le décor, pour que l'horizon se fonde sans couture. */
import { BackSide, Color, Mesh, ShaderMaterial, SphereGeometry } from 'three';
import { FOG_GLSL, GRADE_GLSL, U } from './materials.ts';

export function makeSky(o: {
  zenith: string;
  mid: string;
  horizon: string;
  sun?: string;
  cloud?: number;
  cloudColor?: string;
}) {
  const m = new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      ...U,
      uA: { value: new Color(o.zenith) },
      uB: { value: new Color(o.mid) },
      uC: { value: new Color(o.horizon) },
      uS: { value: new Color(o.sun ?? '#fff1d0') },
      uCl: { value: o.cloud ?? 0.5 },
      uCc: { value: new Color(o.cloudColor ?? '#ffffff') },
    },
    vertexShader:
      'varying vec3 vD; void main() { vD = normalize(position); vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }',
    fragmentShader: /* glsl */ `varying vec3 vD; uniform vec3 uA, uB, uC, uS, uCc; uniform float uCl, uTime; ${FOG_GLSL}${GRADE_GLSL}
float h2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
float fb(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * n2(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= .5; } return s; }
void main() { vec3 d = normalize(vD); float y = max(d.y, 0.), s = max(dot(d, uSunDir), 0.); vec3 c = mix(uC, uB, smoothstep(0., .22, y)); c = mix(c, uA, smoothstep(.14, .85, y));
  c = mix(c, uFogWarm * 1.05, .75 * pow(s, 5.) * smoothstep(.5, 0., y)); c += uS * (pow(s, 900.) * 5. + pow(s, 60.) * .32 + pow(s, 9.) * .10);
  if (uCl > 0. && d.y > .015) { vec2 q = d.xz / (d.y + .16); float k = fb(q * vec2(.9, 2.3) + vec2(uTime * .004, 3.)), w = fb(q * vec2(2.6, 6.) + 9.); float a = smoothstep(.5, .86, k * .78 + w * .3) * smoothstep(.015, .2, d.y) * uCl; c = mix(c, uCc * (1. + .5 * pow(s, 6.)), a * .72); }
  float hz = exp(-y * 9.); c = mix(c, mix(uFogCool, uFogWarm, .12 + .88 * pow(s, 5.)), hz * uFog.w * .9); if (d.y < 0.) c = mix(uFogCool, uFogWarm, .12 + .88 * pow(s, 5.));
  gl_FragColor = vec4(c, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.rgb = mtGrade(gl_FragColor.rgb); gl_FragColor.rgb += (h2(gl_FragCoord.xy * .7) - .5) / 220.; }`,
  });
  const k = new Mesh(new SphereGeometry(10, 32, 20), m);
  k.frustumCulled = false;
  k.renderOrder = -10;
  return k;
}
