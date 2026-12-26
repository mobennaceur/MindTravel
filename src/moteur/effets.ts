/* Ce qui réagit : éclats de couleur, poussière, chocs, chiffres, barres de vie, avertissements au sol. Tout est dessiné par paquets. */
import * as T from 'three';
import { borne, entre, TAU } from './calcul.ts';
import { Lot } from './lot.ts';

/** Dessins ronds et vifs, faits au démarrage. Une case par signe, puis les chiffres. */
const CASES = { halo: 0, etoile: 1, fumee: 2, anneau: 3, brille: 4, plus: 5, alerte: 6, coeur: 7 } as const;
export type Signe = keyof typeof CASES;
const LETTRES = '0123456789+-!%xK';
function planche() {
  const n = 128,
    c = document.createElement('canvas');
  c.width = n * 8;
  c.height = n * 3;
  const g = c.getContext('2d')!,
    dans = (k: number, f: () => void) => {
      g.save();
      g.translate((k % 8) * n + n / 2, Math.floor(k / 8) * n + n / 2);
      g.fillStyle = g.strokeStyle = '#fff';
      f();
      g.restore();
    },
    halo = (r: number, a: number[]) => {
      const d = g.createRadialGradient(0, 0, 0, 0, 0, r);
      a.forEach((x, i) => d.addColorStop(i / (a.length - 1), `rgba(255,255,255,${x})`));
      g.fillStyle = d;
      g.fillRect(-r, -r, r * 2, r * 2);
    };
  dans(0, () => halo(62, [1, 0.62, 0.28, 0.09, 0]));
  dans(1, () => {
    halo(60, [0.7, 0.2, 0]);
    g.fillStyle = '#fff';
    g.beginPath();
    for (let i = 0; i < 16; i++) {
      const r = i % 2 ? 16 : i % 4 ? 38 : 60,
        a = (i * TAU) / 16;
      g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    g.fill();
  });
  dans(2, () => {
    for (const [x, y, r] of [
      [0, 4, 40],
      [-26, 10, 26],
      [26, 12, 26],
      [-10, -18, 28],
      [18, -14, 24],
    ]) {
      g.save();
      g.translate(x, y);
      halo(r, [1, 0.96, 0.9, 0.6, 0]);
      g.restore();
    }
  });
  dans(3, () => {
    g.lineWidth = 9;
    g.beginPath();
    g.arc(0, 0, 50, 0, TAU);
    g.stroke();
  });
  dans(4, () => {
    halo(40, [0.8, 0.1, 0]);
    g.fillStyle = '#fff';
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const r = i % 2 ? 9 : 60,
        a = (i * TAU) / 8;
      g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    g.fill();
  });
  dans(5, () => {
    g.beginPath();
    g.roundRect(-16, -46, 32, 92, 10);
    g.roundRect(-46, -16, 92, 32, 10);
    g.fill();
  });
  dans(6, () => {
    g.beginPath();
    g.moveTo(-15, -52);
    g.lineTo(15, -52);
    g.lineTo(9, 16);
    g.lineTo(-9, 16);
    g.fill();
    g.beginPath();
    g.arc(0, 38, 13, 0, TAU);
    g.fill();
  });
  dans(7, () => {
    g.beginPath();
    g.moveTo(0, 46);
    g.bezierCurveTo(-70, 0, -52, -52, -20, -46);
    g.bezierCurveTo(-6, -44, 0, -32, 0, -26);
    g.bezierCurveTo(0, -32, 6, -44, 20, -46);
    g.bezierCurveTo(52, -52, 70, 0, 0, 46);
    g.fill();
  });
  g.font = '92px Titre, Georgia, serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  for (let i = 0; i < LETTRES.length; i++)
    dans(8 + i, () => {
      g.lineWidth = 20;
      g.strokeStyle = '#000';
      g.strokeText(LETTRES[i], 0, 6);
      g.fillText(LETTRES[i], 0, 6);
    });
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.NoColorSpace;
  t.premultiplyAlpha = true;
  t.generateMipmaps = true;
  t.minFilter = T.LinearMipmapLinearFilter;
  return t;
}

/** Des rectangles instanciés : face à la caméra, ou couchés au sol. */
class Quads {
  readonly o: T.Mesh;
  private a: T.InstancedBufferAttribute;
  private b: T.InstancedBufferAttribute;
  private c: T.InstancedBufferAttribute;
  n = 0;
  constructor(
    private max: number,
    m: T.ShaderMaterial,
    ordre: number,
  ) {
    const g = new T.InstancedBufferGeometry();
    g.setAttribute(
      'position',
      new T.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3),
    );
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const f = (k: string) => {
      const x = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4);
      x.setUsage(T.DynamicDrawUsage);
      g.setAttribute(k, x);
      return x;
    };
    this.a = f('a');
    this.b = f('b');
    this.c = f('c');
    this.o = new T.Mesh(g, m);
    this.o.frustumCulled = false;
    this.o.renderOrder = ordre;
  }
  met(
    x: number,
    y: number,
    z: number,
    r: number,
    l: number,
    h: number,
    k: number,
    add: number,
    R: number,
    V: number,
    B: number,
    A: number,
  ) {
    if (this.n >= this.max) return;
    const i = this.n++;
    this.a.setXYZW(i, x, y, z, r);
    this.b.setXYZW(i, l, h, k, add);
    this.c.setXYZW(i, R, V, B, A);
  }
  fin() {
    (this.o.geometry as T.InstancedBufferGeometry).instanceCount = this.n;
    this.o.visible = this.n > 0;
    if (this.n) this.a.needsUpdate = this.b.needsUpdate = this.c.needsUpdate = true;
    this.n = 0;
  }
}
const fondu = {
  transparent: true,
  depthWrite: false,
  blending: T.CustomBlending,
  blendSrc: T.OneFactor,
  blendDst: T.OneMinusSrcAlphaFactor,
} as const;
const billes = (t: T.Texture, devant: boolean) =>
  new T.ShaderMaterial({
    ...fondu,
    depthTest: !devant,
    uniforms: { planche: { value: t } },
    vertexShader: /* glsl */ `
attribute vec4 a, b, c;
varying vec2 vU; varying vec4 vC; varying float vA;
void main() {
  vec2 p = position.xy * b.xy; float s = sin(a.w), o = cos(a.w);
  vec4 v = viewMatrix * vec4(a.xyz, 1.);
  v.xy += mat2(o, s, -s, o) * p;
  v.z += .6;
  gl_Position = projectionMatrix * v;
  vec2 u = position.xy + .5; u.y = 1. - u.y;
  vU = (vec2(mod(b.z, 8.), floor(b.z / 8.)) + u * .984 + .008) / vec2(8., 3.);
  vU.y = 1. - vU.y;
  vC = c; vA = b.w;
}`,
    fragmentShader: /* glsl */ `
uniform sampler2D planche;
varying vec2 vU; varying vec4 vC; varying float vA;
void main() {
  vec4 t = texture2D(planche, vU);
  float a = t.a * vC.a;
  gl_FragColor = vec4(vC.rgb * t.r * vC.a, a * (1. - vA));
}`,
  });
/** Au sol. Genres : 0 cercle qui se remplit, 1 couloir, 2 onde de choc, 3 cercle à rejoindre, 4 cône, 5 flèche, 6 ombre, 7 arc de frappe. */
const solM = () =>
  new T.ShaderMaterial({
    ...fondu,
    side: T.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -6,
    polygonOffsetUnits: -6,
    vertexShader: /* glsl */ `
attribute vec4 a, b, c;
varying vec2 vU; varying vec4 vC; varying float vK, vP; varying vec2 vS;
void main() {
  vec2 p = position.xy * b.xy; float s = sin(a.w), o = cos(a.w);
  vec3 w = a.xyz + vec3(p.x * o + p.y * s, 0., -p.x * s + p.y * o);
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
  vU = position.xy * 2.; vC = c; vK = b.z; vP = b.w; vS = b.xy;
}`,
    fragmentShader: /* glsl */ `
varying vec2 vU; varying vec4 vC; varying float vK, vP; varying vec2 vS;
void main() {
  float r = length(vU), a = 0., add = 0.; vec3 c = vC.rgb;
  float px = 2. / max(vS.x, .01);
  if (vK < .5) {
    float bord = smoothstep(1., 1. - .02 * px, r) * smoothstep(1. - .10 * px, 1. - .07 * px, r);
    a = max(bord, smoothstep(vP, vP - .03 * px, r) * .52 + step(r, 1.) * .20) * step(r, 1.);
  } else if (vK < 1.5) {
    vec2 q = vec2(abs(vU.x), vU.y * .5 + .5);
    float bord = smoothstep(1., 1. - .02 * px, q.x) * smoothstep(1. - .10 * px, 1. - .07 * px, q.x);
    float fl = smoothstep(.35, .5, abs(fract(q.y * vS.y * .55 - q.x * .35) - .5)) * .22;
    a = max(bord, step(q.y, vP) * .46 + .16 + fl);
  } else if (vK < 2.5) {
    float e = 1. - vP;
    a = smoothstep(1., .96, r) * smoothstep(1. - .38 * e - .05, 1., r) * e; add = .5;
  } else if (vK < 3.5) {
    float an = atan(vU.y, vU.x) + vP;
    float t = smoothstep(.0, .12, abs(fract(an / 6.28318 * 10.) - .5) - .12);
    a = max(smoothstep(1., .985, r) * smoothstep(.84, .86, r) * t, smoothstep(.80, .0, r) * .22);
  } else if (vK < 4.5) {
    float an = abs(atan(vU.x, vU.y));
    float dans = step(an, .62) * step(r, 1.);
    a = dans * (step(r, vP) * .48 + .18 + smoothstep(.55, .60, an) * .5 + smoothstep(.95, .98, r) * .5);
  } else if (vK < 5.5) {
    vec2 q = vec2(abs(vU.x), vU.y);
    float d = max(q.x * .92 + q.y * .52 - .46, -q.y - .35 + q.x * .0), e = max(d, -(q.x * .92 + q.y * .52 + .05));
    a = smoothstep(.03, -.02, e);
  } else if (vK < 6.5) {
    a = smoothstep(1., .2, r);
  } else {
    float an = atan(vU.x, vU.y), t = clamp(vP * 1.35, 0., 1.), k = (an / 1.75) * .5 + .5;
    float tete = smoothstep(t, t - .02, k) * smoothstep(t - .75, t, k);
    a = tete * smoothstep(1., .93, r) * smoothstep(.30, .92, r) * (1. - smoothstep(.72, 1., vP)); add = .55;
  }
  a *= vC.a;
  if (a < .004) discard;
  gl_FragColor = vec4(c * a, a * (1. - add));
}`,
  });
const barresM = () =>
  new T.ShaderMaterial({
    ...fondu,
    depthTest: false,
    uniforms: { ecran: { value: new T.Vector2(1, 1) } },
    vertexShader: /* glsl */ `
attribute vec4 a, b, c;
uniform vec2 ecran;
varying vec2 vU; varying vec4 vC; varying vec4 vB;
void main() {
  vec4 p = projectionMatrix * viewMatrix * vec4(a.xyz, 1.);
  p.xy += position.xy * b.xy * 2. / ecran * p.w;
  gl_Position = p; vU = position.xy; vC = c; vB = vec4(b.xyz, a.w);
}`,
    fragmentShader: /* glsl */ `
varying vec2 vU; varying vec4 vC; varying vec4 vB;
float bo(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
void main() {
  vec2 p = vU * vB.xy; float h = vB.y * .5;
  float d = bo(p, vB.xy * .5, h), e = bo(p, vB.xy * .5 - 1.6, h - 1.6);
  float x = vU.x + .5;
  vec3 f = x < vB.z ? vC.rgb * (p.y > 0. ? 1.14 : .9) : (x < vB.w ? vec3(1., .96, .85) : vec3(.16, .11, .20));
  vec3 c = mix(vec3(.09, .05, .12), f, smoothstep(.6, -.6, e));
  float a = smoothstep(.6, -.6, d) * vC.a;
  gl_FragColor = vec4(c * a, a);
}`,
  });

type Bille = {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  t: number;
  d: number;
  s0: number;
  s1: number;
  r: number;
  vr: number;
  k: number;
  add: number;
  c: T.Color;
  a: number;
  g: number;
};
type Eclat = {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  w: number;
  s: number;
  t: number;
  d: number;
  c: T.Color;
};
type Marque = {
  x: number;
  z: number;
  r: number;
  l: number;
  h: number;
  k: number;
  t: number;
  d: number;
  c: T.Color;
  a: number;
  y: number;
  suit?: () => { x: number; z: number; r?: number } | null;
};
type Chiffre = { x: number; y: number; z: number; t: number; s: string; e: number; c: T.Color; vx: number };

const blanc = new T.Color(1, 1, 1);
export const couleur = (h: string) => new T.Color().setStyle(h, T.LinearSRGBColorSpace);
/** Couleurs de l'émail : les éclats en prennent une au hasard. */
export const EMAUX = ['#17c3b2', '#ff8a1c', '#ffd23f', '#e8423a', '#3f7bff', '#c04be0', '#fff1d0'].map(
  (h) => new T.Color(h),
);

export class Effets {
  readonly groupe = new T.Group();
  private texture = planche();
  private air = new Quads(260, billes(this.texture, false), 8);
  private devant = new Quads(220, billes(this.texture, true), 12);
  private sol = new Quads(90, solM(), 3);
  private barres = new Quads(60, barresM(), 11);
  private cubes = new Lot('tesselle', 260);
  private billes: Bille[] = [];
  private eclats: Eclat[] = [];
  private marques: Marque[] = [];
  private chiffres: Chiffre[] = [];
  constructor() {
    this.cubes.o.instanceColor = new T.InstancedBufferAttribute(new Float32Array(260 * 3), 3);
    this.cubes.o.receiveShadow = false;
    this.groupe.add(this.air.o, this.devant.o, this.sol.o, this.barres.o, this.cubes.o);
  }
  ecran(w: number, h: number) {
    (this.barres.o.material as T.ShaderMaterial).uniforms.ecran.value.set(w, h);
  }
  vide() {
    this.billes = [];
    this.eclats = [];
    this.marques = [];
    this.chiffres = [];
  }
  bille(
    k: Signe,
    x: number,
    y: number,
    z: number,
    o: Partial<{
      vx: number;
      vy: number;
      vz: number;
      d: number;
      s0: number;
      s1: number;
      r: number;
      vr: number;
      add: number;
      c: T.Color;
      a: number;
      g: number;
    }> = {},
  ) {
    if (this.billes.length > 240) this.billes.shift();
    this.billes.push({
      x,
      y,
      z,
      vx: 0,
      vy: 0,
      vz: 0,
      t: 0,
      d: 0.4,
      s0: 0.4,
      s1: 1,
      r: 0,
      vr: 0,
      add: 1,
      c: blanc,
      a: 1,
      g: 0,
      ...o,
      k: CASES[k],
    });
  }
  /** Des morceaux d'émail qui sautent, rebondissent et disparaissent. */
  eclate(x: number, y: number, z: number, n: number, force = 5, couleurs = EMAUX, taille = 1) {
    for (let i = 0; i < n; i++) {
      if (this.eclats.length > 200) this.eclats.shift();
      const a = Math.random() * TAU,
        v = force * entre(0.35, 1);
      this.eclats.push({
        x,
        y,
        z,
        vx: Math.cos(a) * v,
        vy: entre(0.6, 1.5) * force,
        vz: Math.sin(a) * v,
        rx: a,
        ry: a * 2,
        rz: 0,
        w: entre(5, 15),
        s: entre(0.55, 1.15) * taille,
        t: 0,
        d: entre(0.6, 1.15),
        c: couleurs[(Math.random() * couleurs.length) | 0],
      });
    }
  }
  poussiere(x: number, z: number, n = 3, s = 0.5, c = couleur('#d8cfe0'), a = 0.5) {
    for (let i = 0; i < n; i++) {
      const b = Math.random() * TAU;
      this.bille('fumee', x + Math.cos(b) * 0.2, 0.15, z + Math.sin(b) * 0.2, {
        vx: Math.cos(b) * 1.1,
        vz: Math.sin(b) * 1.1,
        vy: 0.7,
        d: entre(0.35, 0.6),
        s0: s * 0.5,
        s1: s * 1.5,
        add: 0,
        c,
        a,
        r: b,
        vr: 1,
      });
    }
  }
  impact(x: number, y: number, z: number, c = couleur('#ffe9a0'), s = 1) {
    this.bille('etoile', x, y, z, { d: 0.16, s0: 0.9 * s, s1: 1.7 * s, c, r: Math.random() * 3 });
    this.bille('halo', x, y, z, { d: 0.22, s0: 1.7 * s, s1: 0.6 * s, c, a: 0.8 });
    for (let i = 0; i < 4; i++) {
      const a = Math.random() * TAU;
      this.bille('brille', x, y, z, {
        vx: Math.cos(a) * 4 * s,
        vy: Math.sin(a) * 4 * s + 1,
        d: 0.3,
        s0: 0.42 * s,
        s1: 0.05,
        c,
      });
    }
  }
  marque(k: number, x: number, z: number, l: number, h: number, d: number, c: T.Color, o: Partial<Marque> = {}) {
    const m: Marque = { x, z, r: 0, l, h, k, t: 0, d, c, a: 1, y: 0.035, ...o };
    this.marques.push(m);
    return m;
  }
  oteMarque(m: Marque) {
    const i = this.marques.indexOf(m);
    if (i >= 0) this.marques.splice(i, 1);
  }
  chiffre(x: number, y: number, z: number, s: string, c = blanc, e = 1) {
    if (this.chiffres.length > 26) this.chiffres.shift();
    // des coups portés ensemble au même endroit s'empilent au lieu de se couvrir
    for (const q of this.chiffres)
      if (q.t < 0.22 && Math.abs(q.x - x) < 0.8 && Math.abs(q.z - z) < 0.8 && Math.abs(q.y - y) < 0.42) y = q.y + 0.44;
    this.chiffres.push({ x: x + entre(-0.25, 0.25), y, z, t: 0, s, e, c, vx: entre(-0.5, 0.5) });
  }
  /** Barre au-dessus d'une tête. `v` et `r` : vie, et vie d'il y a un instant (0 à 1). */
  barre(x: number, y: number, z: number, l: number, h: number, v: number, r: number, c: T.Color, a = 1) {
    this.barres.met(x, y, z, r, l, h, v, 0, c.r, c.g, c.b, a);
  }
  /** Un signe posé pour cette image seulement. */
  signe(k: Signe, x: number, y: number, z: number, s: number, c: T.Color, a = 1, add = 0, r = 0) {
    this.devant.met(x, y, z, r, s, s, CASES[k], add, c.r, c.g, c.b, a);
  }
  lueur(x: number, y: number, z: number, s: number, c: T.Color, a = 1) {
    this.air.met(x, y, z, 0, s, s, 0, 1, c.r, c.g, c.b, a);
  }
  trace(k: number, x: number, z: number, r: number, l: number, h: number, p: number, c: T.Color, a = 1) {
    this.sol.met(x, 0.035, z, r, l, h, k, p, c.r, c.g, c.b, a);
  }
  /** Un cube d'émail posé pour cette image (projectile, tesselle à ramasser). */
  cube(x: number, y: number, z: number, s: number, rx: number, ry: number, c: T.Color, eclat = 0) {
    this.cubes.o.setColorAt(Math.min(this.cubes.n, 259), c);
    this.cubes.met(x, y, z, ry, s, s, 1, 0, 1, eclat, rx);
  }
  libere() {
    for (const q of [this.air, this.devant, this.sol, this.barres]) {
      q.o.geometry.dispose();
      (q.o.material as T.Material).dispose();
    }
    this.cubes.libere();
    this.texture.dispose();
    this.groupe.removeFromParent();
  }
  avance(dt: number, solOk: (x: number, z: number) => boolean) {
    this.cubes.debut();
    return () => {
      for (let i = this.eclats.length; i--;) {
        const e = this.eclats[i];
        e.t += dt;
        if (e.t > e.d || e.y < -1.5) {
          this.eclats.splice(i, 1);
          continue;
        }
        e.vy -= 22 * dt;
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        e.z += e.vz * dt;
        if (e.y < 0.09 && e.vy < 0 && solOk(e.x, e.z)) {
          e.y = 0.09;
          e.vy *= -0.42;
          e.vx *= 0.6;
          e.vz *= 0.6;
          e.w *= 0.6;
        }
        e.rx += e.w * dt;
        e.ry += e.w * 0.7 * dt;
        this.cube(e.x, e.y, e.z, e.s * borne((e.d - e.t) * 5, 0, 1), e.rx, e.ry, e.c);
      }
      this.cubes.fin();
      if (this.cubes.n) this.cubes.o.instanceColor!.needsUpdate = true;
      for (let i = this.billes.length; i--;) {
        const b = this.billes[i];
        b.t += dt;
        if (b.t > b.d) {
          this.billes.splice(i, 1);
          continue;
        }
        const u = b.t / b.d,
          f = Math.exp(-3 * dt);
        b.vy -= b.g * dt;
        b.vx *= f;
        b.vz *= f;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.z += b.vz * dt;
        const s = b.s0 + (b.s1 - b.s0) * (1 - (1 - u) * (1 - u));
        this.air.met(b.x, b.y, b.z, b.r + b.vr * b.t, s, s, b.k, b.add, b.c.r, b.c.g, b.c.b, b.a * (1 - u * u));
      }
      this.air.fin();
      for (let i = this.marques.length; i--;) {
        const m = this.marques[i];
        m.t += dt;
        const q = m.suit?.();
        if (m.t > m.d || q === null) {
          this.marques.splice(i, 1);
          continue;
        }
        if (q) Object.assign(m, q);
        this.sol.met(m.x, m.y, m.z, m.r, m.l, m.h, m.k, m.t / m.d, m.c.r, m.c.g, m.c.b, m.a);
      }
      this.sol.fin();
      for (let i = this.chiffres.length; i--;) {
        const c = this.chiffres[i];
        c.t += dt;
        if (c.t > 0.75) {
          this.chiffres.splice(i, 1);
          continue;
        }
        const u = c.t / 0.75,
          s = c.e * 0.62 * (u < 0.14 ? 0.4 + u * 6.4 : 1.3 - Math.min(0.3, (u - 0.14) * 2)),
          y = c.y + 1.5 * (1 - (1 - u) ** 2),
          n = c.s.length;
        for (let k = 0; k < n; k++) {
          const x = c.x + c.vx * c.t + (k - (n - 1) / 2) * s * 0.54;
          this.devant.met(
            x,
            y,
            c.z,
            0,
            s,
            s,
            8 + LETTRES.indexOf(c.s[k]),
            0,
            c.c.r,
            c.c.g,
            c.c.b,
            u > 0.7 ? (1 - u) / 0.3 : 1,
          );
        }
      }
      this.devant.fin();
      this.barres.fin();
    };
  }
}
