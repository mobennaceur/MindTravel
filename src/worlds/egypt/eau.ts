/* La terre et l'eau du niveau 3.
   La terre est une grille que le doigt creuse. L'eau est faite de billes qui se repoussent, tombent vers le bas du plan et butent sur ce qui n'est pas creusé.
   L'image fond les billes en nappes : on les dessine en taches floues dans une petite texture, puis on ne garde que ce qui dépasse un seuil. */
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  DataTexture,
  LinearFilter,
  type MeshLambertMaterial,
  OrthographicCamera,
  PlaneGeometry,
  Points,
  RGBAFormat,
  Scene,
  ShaderMaterial,
  type WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import { clamp, smooth } from '../../core/math.ts';
import { mesh, paint } from '../../toy/forms.ts';
import { toy } from '../../toy/paint.ts';

/** Étendue du jardin, en unités, et finesse de la grille. */
export const GW = 10,
  GH = 14;
const N = 10,
  NX = GW * N,
  NY = GH * N,
  D0 = 0.225;

export class Terre {
  /** Par case : terre restante, sable, roche. */ px = new Uint8Array(NX * NY * 4);
  tex: DataTexture;
  constructor() {
    this.tex = new DataTexture(this.px, NX, NY, RGBAFormat);
    this.tex.magFilter = this.tex.minFilter = LinearFilter;
    this.fresh();
  }
  /** Terre pleine partout. */
  fresh() {
    for (let i = 0; i < NX * NY; i++) {
      this.px[i * 4] = 255;
      this.px[i * 4 + 1] = this.px[i * 4 + 2] = 0;
      this.px[i * 4 + 3] = 255;
    }
    this.tex.needsUpdate = true;
  }
  private each(x: number, y: number, r: number, f: (i: number, d: number) => void) {
    const q = r + 0.3,
      x0 = Math.max(0, Math.floor((x - q + GW / 2) * N)),
      x1 = Math.min(NX - 1, Math.ceil((x + q + GW / 2) * N)),
      y0 = Math.max(0, Math.floor((y - q) * N)),
      y1 = Math.min(NY - 1, Math.ceil((y + q) * N));
    for (let j = y0; j <= y1; j++)
      for (let i = x0; i <= x1; i++) f((j * NX + i) * 4, Math.hypot((i + 0.5) / N - GW / 2 - x, (j + 0.5) / N - y));
  }
  /** Creuse un rond. Rend la quantité de terre enlevée. */
  dig(x: number, y: number, r = 0.5, force = false) {
    let n = 0;
    this.each(x, y, r, (i, d) => {
      if (this.px[i + 2]! > 90 && !force) return;
      const v = Math.round(255 * smooth(r - 0.09, r + 0.13, d));
      if (v < this.px[i]!) {
        n += this.px[i]! - v;
        this.px[i] = v;
      }
    });
    if (n) this.tex.needsUpdate = true;
    return n / 255;
  }
  fill(x: number, y: number, r = 0.5) {
    this.each(x, y, r, (i, d) => {
      const v = Math.round(255 * (1 - smooth(r - 0.09, r + 0.13, d)));
      if (v > this.px[i]!) this.px[i] = v;
    });
    this.tex.needsUpdate = true;
  }
  /** Rectangle creusé d'avance : un bassin. */
  basin(x: number, y: number, w: number, h: number) {
    for (let j = 0; j < NY; j++)
      for (let i = 0; i < NX; i++) {
        const dx = Math.abs((i + 0.5) / N - GW / 2 - x) - w / 2 + 0.2,
          dy = Math.abs((j + 0.5) / N - y) - h / 2 + 0.2,
          d = Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - 0.2,
          k = (j * NX + i) * 4;
        this.px[k] = Math.min(this.px[k]!, Math.round(255 * smooth(-0.09, 0.13, d)));
      }
    this.tex.needsUpdate = true;
  }
  sand(x: number, y: number, r: number, k = 1) {
    this.each(
      x,
      y,
      r * k,
      (i, d) => (this.px[i + 1] = Math.max(this.px[i + 1]!, Math.round(255 * (1 - smooth(r - 0.12, r + 0.16, d))))),
    );
    this.tex.needsUpdate = true;
  }
  rock(x: number, y: number, r: number) {
    this.each(x, y, r, (i, d) => {
      if (d < r) this.px[i + 2] = 255;
    });
    this.tex.needsUpdate = true;
  }
  private at(x: number, y: number, c: number) {
    const u = clamp((x + GW / 2) * N - 0.5, 0, NX - 1.001),
      v = clamp(y * N - 0.5, 0, NY - 1.001),
      i = Math.floor(u),
      j = Math.floor(v),
      a = u - i,
      b = v - j,
      p = this.px,
      k = (j * NX + i) * 4 + c;
    return (
      (p[k]! * (1 - a) * (1 - b) +
        p[k + 4]! * a * (1 - b) +
        p[k + NX * 4]! * (1 - a) * b +
        p[k + NX * 4 + 4]! * a * b) /
      255
    );
  }
  solid(x: number, y: number) {
    if (y >= GH) return 0;
    if (y < 0) return this.at(x, 0, 0);
    return Math.abs(x) > GW / 2 - 0.05 ? 1 : this.at(x, y, 0);
  }
  sandy(x: number, y: number) {
    return this.at(x, y, 1);
  }
}

export class Eau {
  n = 0;
  max: number;
  x: Float32Array;
  y: Float32Array;
  private ox: Float32Array;
  private oy: Float32Array;
  vx: Float32Array;
  vy: Float32Array;
  terre: Terre;
  /** Obstacles mobiles : segments qui dévient l'eau. */ bars: {
    x0: number;
    y0: number;
    x1: number;
    y1: number;
    r: number;
  }[] = [];
  private head: Int32Array;
  private next: Int32Array;
  private gx = Math.ceil(GW / D0) + 2;
  private gy = Math.ceil((GH + 2) / D0) + 2;
  rt = new WebGLRenderTarget(GW * 22, GH * 22, {
    depthBuffer: false,
    magFilter: LinearFilter,
    minFilter: LinearFilter,
  });
  private sc = new Scene();
  private cam = new OrthographicCamera(-GW / 2, GW / 2, GH, 0, -1, 1);
  private pts: Points;
  private buf: Float32Array;
  constructor(t: Terre, max = 820) {
    this.terre = t;
    this.max = max;
    const f = () => new Float32Array(max);
    this.x = f();
    this.y = f();
    this.ox = f();
    this.oy = f();
    this.vx = f();
    this.vy = f();
    this.next = new Int32Array(max);
    this.head = new Int32Array(this.gx * this.gy);
    this.buf = new Float32Array(max * 3);
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(this.buf, 3));
    this.pts = new Points(
      g,
      new ShaderMaterial({
        blending: AdditiveBlending,
        depthTest: false,
        depthWrite: false,
        transparent: true,
        vertexShader: `varying float vS; void main() { vS = position.z; gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy, 0., 1.); gl_PointSize = ${(0.66 * 22).toFixed(1)}; }`,
        fragmentShader: `varying float vS; void main() { float d = length(gl_PointCoord - .5) * 2., a = 1. - smoothstep(0., 1., d); a *= a * .62; gl_FragColor = vec4(a, a * vS, 0., 1.); }`,
      }),
    );
    this.pts.frustumCulled = false;
    this.sc.add(this.pts);
  }
  add(x: number, y: number, vx = 0, vy = 0) {
    if (this.n >= this.max) return;
    const i = this.n++;
    this.x[i] = x;
    this.y[i] = y;
    this.vx[i] = vx;
    this.vy[i] = vy;
  }
  kill(i: number) {
    const j = --this.n;
    for (const a of [this.x, this.y, this.vx, this.vy, this.ox, this.oy]) a[i] = a[j]!;
  }
  /** Avance d'un pas. g : pente du terrain. */
  step(dt: number, g = 6.5) {
    const { x, y, ox, oy, vx, vy, head, next, gx, gy, n } = this,
      drag = Math.exp(-1.55 * dt);
    for (let i = 0; i < n; i++) {
      vy[i] = (vy[i]! - g * dt) * drag;
      vx[i] = vx[i]! * drag;
      ox[i] = x[i]!;
      oy[i] = y[i]!;
      x[i] = x[i]! + vx[i]! * dt;
      y[i] = y[i]! + vy[i]! * dt;
    }
    for (let it = 0; it < 2; it++) {
      head.fill(-1);
      for (let i = 0; i < n; i++) {
        const c =
          clamp(Math.floor((x[i]! + GW / 2) / D0) + 1, 0, gx - 1) +
          clamp(Math.floor((y[i]! + 1) / D0) + 1, 0, gy - 1) * gx;
        next[i] = head[c]!;
        head[c] = i;
      }
      for (let i = 0; i < n; i++) {
        const cx = clamp(Math.floor((x[i]! + GW / 2) / D0) + 1, 0, gx - 1),
          cy = clamp(Math.floor((y[i]! + 1) / D0) + 1, 0, gy - 1);
        for (let a = Math.max(0, cy - 1); a <= Math.min(gy - 1, cy + 1); a++)
          for (let b = Math.max(0, cx - 1); b <= Math.min(gx - 1, cx + 1); b++)
            for (let j = head[a * gx + b]!; j >= 0; j = next[j]!) {
              if (j <= i) continue;
              const dx = x[j]! - x[i]!,
                dy = y[j]! - y[i]!,
                d2 = dx * dx + dy * dy;
              if (d2 >= D0 * D0) continue;
              const d = Math.sqrt(d2) || 1e-4,
                k = ((D0 - d) / d) * 0.36,
                qx = dx * k + (d2 ? 0 : 1e-3),
                qy = dy * k;
              x[i] = x[i]! - qx;
              y[i] = y[i]! - qy;
              x[j] = x[j]! + qx;
              y[j] = y[j]! + qy;
            }
      }
      for (let i = 0; i < n; i++) this.wall(i);
    }
    const q = 1 / dt;
    for (let i = 0; i < n; i++) {
      vx[i] = clamp((x[i]! - ox[i]!) * q, -7, 7);
      vy[i] = clamp((y[i]! - oy[i]!) * q, -7, 7);
    }
  }
  private wall(i: number) {
    const { x, y, terre } = this,
      e = 0.09;
    const s = terre.solid(x[i]!, y[i]!);
    if (s > 0.32) {
      let nx = terre.solid(x[i]! - e, y[i]!) - terre.solid(x[i]! + e, y[i]!),
        ny = terre.solid(x[i]!, y[i]! - e) - terre.solid(x[i]!, y[i]! + e);
      const l = Math.hypot(nx, ny);
      if (l < 1e-3) {
        nx = 0;
        ny = 1;
      } else {
        nx /= l;
        ny /= l;
      }
      const p = Math.min(0.09, (s - 0.32) * 0.17);
      x[i] = x[i]! + nx * p;
      y[i] = y[i]! + ny * p;
    }
    for (const b of this.bars) {
      const ax = b.x1 - b.x0,
        ay = b.y1 - b.y0,
        t = clamp(((x[i]! - b.x0) * ax + (y[i]! - b.y0) * ay) / (ax * ax + ay * ay)),
        dx = x[i]! - b.x0 - ax * t,
        dy = y[i]! - b.y0 - ay * t,
        d = Math.hypot(dx, dy) || 1e-4;
      if (d < b.r) {
        x[i] = x[i]! + (dx / d) * (b.r - d);
        y[i] = y[i]! + (dy / d) * (b.r - d);
      }
    }
  }
  draw(r: WebGLRenderer) {
    for (let i = 0; i < this.n; i++) {
      this.buf[i * 3] = this.x[i]!;
      this.buf[i * 3 + 1] = this.y[i]!;
      this.buf[i * 3 + 2] = clamp(Math.hypot(this.vx[i]!, this.vy[i]!) / 4.5);
    }
    const g = this.pts.geometry;
    g.setDrawRange(0, this.n);
    g.getAttribute('position').needsUpdate = true;
    const t = r.getRenderTarget(),
      a = r.getClearAlpha();
    r.setRenderTarget(this.rt);
    r.setClearColor(0, 0);
    r.clear();
    r.render(this.sc, this.cam);
    r.setRenderTarget(t);
    r.setClearColor(0, a);
  }
  dispose() {
    this.rt.dispose();
    this.pts.geometry.dispose();
    (this.pts.material as ShaderMaterial).dispose();
  }
}

/** Le sol : terre noire, sable, tranchées, eau. Il reçoit l'ombre des plantes et des gens comme tout le reste. */
export function sol(t: Terre, e: Eau, time: { value: number }) {
  const m = toy({ gloss: 0, grain: 0 }) as MeshLambertMaterial,
    base = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    base.call(m, s, r);
    Object.assign(s.uniforms, { uTerre: { value: t.tex }, uEau: { value: e.rt.texture }, uT: time });
    s.vertexShader = s.vertexShader
      .replace('varying vec3 vLp;', 'varying vec3 vLp; varying vec2 vG;')
      .replace('vLp = position;', 'vLp = position; vG = vec2(position.x, -position.z);');
    s.fragmentShader = s.fragmentShader
      .replace(
        'varying vec3 vLp;',
        `varying vec3 vLp; varying vec2 vG; uniform sampler2D uTerre, uEau; uniform float uT; float gW, gS; vec3 gEau;
float h2(vec2 p) { p = fract(p * vec2(127.13, 311.71)); p += dot(p, p + 34.23); return fract(p.x * p.y); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + vec2(1., 1.)), f.x), f.y); }
vec4 tr(vec2 g) { vec4 q = texture2D(uTerre, clamp(vec2(g.x / ${GW}. + .5, g.y / ${GH}.), .001, .999)); if (g.y > ${GH}. - .02) q.r = 0.; return q; }`,
      )
      .replace(
        '#include <color_fragment>',
        `vec4 q = tr(vG); float inn = 1. - smoothstep(${GW / 2}. - .02, ${GW / 2}. + .02, abs(vG.x));
gS = smoothstep(.4, .6, q.r); float sd = max(smoothstep(.4, .6, q.g + (n2(vG * 3.) - .5) * .25), 1. - inn);
float a = n2(vG * 1.3) * .6 + n2(vG * 5.) * .4;
vec3 limon = mix(vec3(.142, .052, .042), vec3(.215, .088, .062), a) * (1. + .13 * sin(vG.y * 8.5 + sin(vG.x * 1.1) * 1.3 + n2(vG * .7) * 2.5));
{ vec2 c = floor(vG * 2.6); float k = h2(c); vec2 o = vec2(h2(c + 7.), h2(c + 19.)) * .7 + .15; float d = length((fract(vG * 2.6) - o) * vec2(1., 1.35)); if (k > .62) limon = mix(limon, vec3(.42, .25, .17), 1. - smoothstep(.05 + k * .06, .07 + k * .06, d)); }
vec3 sable = mix(vec3(.80, .44, .13), vec3(.93, .60, .23), a) * (1. + .07 * sin(vG.y * 13. + sin(vG.x * 2.2) * 2.4 + n2(vG) * 5.));
vec3 top = mix(limon, sable, sd), fond = mix(vec3(.066, .02, .032), vec3(.46, .22, .07), sd);
float om = smoothstep(.35, .65, tr(vG + vec2(-.13, .3)).r) * (1. - gS);
fond *= 1. - .55 * om; fond *= 1. + .25 * n2(vG * 7.);
diffuseColor.rgb = mix(fond, top, gS);
{ float w = texture2D(uEau, vec2(vG.x / ${GW}. + .5, vG.y / ${GH}.)).r, sp = texture2D(uEau, vec2(vG.x / ${GW}. + .5, vG.y / ${GH}.)).g / max(w, .01); w *= step(vG.y, ${GH}.) * inn;
  gW = smoothstep(.2, .27, w) * (1. - gS * .85);
  float r1 = sin(vG.y * 9. + uT * (3. + 5. * sp) + sin(vG.x * 5. + uT) * 1.6 + n2(vG * 2.) * 5.);
  gEau = mix(vec3(.02, .27, .44), vec3(.03, .47, .55), smoothstep(.25, .8, w)); gEau = mix(gEau, vec3(.18, .75, .74), smoothstep(.72, .95, r1) * .55);
  gEau = mix(vec3(.72, .97, .93), gEau, smoothstep(.27, .4, w)); gEau *= 1. - .3 * om; }`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `{ float e = .07; vec2 g = vec2(tr(vG + vec2(e, 0.)).r - tr(vG - vec2(e, 0.)).r, tr(vG + vec2(0., e)).r - tr(vG - vec2(0., e)).r) * inn; vec3 nn = normalize(vec3(-g.x * 1.5, 1., g.y * 1.5)); normal = normalize((viewMatrix * vec4(nn, 0.)).xyz); }`,
      )
      .replace(
        '#include <opaque_fragment>',
        'outgoingLight = mix(outgoingLight, gEau * (.62 + .38 * min(1., dot(outgoingLight, vec3(1.)) / max(.02, dot(diffuseColor.rgb, vec3(1.))))), gW);\n#include <opaque_fragment>',
      );
  };
  m.customProgramCacheKey = () => 'sol';
  const g = new PlaneGeometry(46, 40);
  g.rotateX(-Math.PI / 2);
  g.translate(0, 0, 4 - GH + 0.6);
  const o = mesh(paint(g, '#ffffff'), m);
  o.castShadow = false;
  return o;
}
