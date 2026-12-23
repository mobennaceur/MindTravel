/* La bibliothèque jouable : portes, table du monde, journal, laboratoire, musée. Elle s'éclaire et se remplit à mesure que l'on comprend. */
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  Group,
  Mesh,
  PlaneGeometry,
  PointLight,
  Points,
  ShaderMaterial,
  SRGBColorSpace,
  TextureLoader,
  Vector3,
} from 'three';
import facts from '../../../content/facts.json';
import mondes from '../../../content/mondes.json';
import terre from '../../../content/terre.json';
import type { Engine } from '../../engine/core/engine.ts';
import type { Input } from '../../engine/core/input.ts';
import { damp, easeInOut, lerp, rng } from '../../engine/core/math.ts';
import { WalkStage } from '../../engine/world/walk.ts';
import { U, worldMat } from '../../engine/gfx/materials.ts';
import { Mesher } from '../../engine/geo/mesher.ts';
import { ambience, music, sfx } from '../../engine/audio/audio.ts';
import { closeAll, knows, open, setGoal } from '../../engine/game/play.ts';
import { save } from '../../engine/game/state.ts';
import type { Txt } from '../../engine/game/i18n.ts';
import * as A from '../../engine/char/anim.ts';
import { Person } from '../../engine/char/person.ts';
import type { Look } from '../../engine/char/body.ts';
import { cmd } from '../../app/bus.ts';
import { model } from '../../app/viewer.ts';
import { buildLibrary, doorAngle, DOORS, polar, RAD_IN } from './build.ts';

const FID = Object.keys(facts),
  W = mondes as unknown as Record<string, { open: boolean; n: Txt }>;
const UIT: Record<string, Txt> = {
  ouvrir: { fr: 'Entrer', en: 'Enter' },
  voir: { fr: 'Regarder', en: 'Look' },
  carte: { fr: 'Carte du monde', en: 'World map' },
  frise: { fr: 'Frise du temps', en: 'Timeline' },
  journal: { fr: 'Journal', en: 'Journal' },
  labo: { fr: 'Laboratoire', en: 'Laboratory' },
  musee: { fr: 'Musée', en: 'Museum' },
  ciel: { fr: 'Lever les yeux', en: 'Look up' },
};
export type Mode = 'titre' | 'intro' | 'creer' | 'libre';
export class LibraryStage extends WalkStage {
  B: ReturnType<typeof buildLibrary>;
  mode: Mode = 'titre';
  private t = 0;
  private portal!: Mesh;
  private stars!: Points;
  private lamps: { p: Vector3; f: string; on: number }[] = [];
  private shown = 0;
  private doll: Person | null = null;
  private exhibits = new Group();
  private have = '';
  private tab = 0;
  private table!: Mesh;
  private lampPts!: Points;
  introT = 0;
  private camK = 0;
  private key = new PointLight('#ffe9cf', 0, 7, 1.2);
  constructor(g: Engine, input: Input) {
    super(g, input);
    this.expo = 1.35;
    this.speedK = 0.82;
    this.shadowR = 15;
    this.solid = true;
    this.B = buildLibrary();
    this.space = this.B.space;
    this.scene.add(this.B.group, this.exhibits);
    this.scene.background = new Color('#090d2b');
    this.sun.intensity = 1.25;
    this.sun.color.set('#c5d0ff');
    this.sky.intensity = 0.72;
    this.sky.color.set('#9fb0f0');
    this.sky.groundColor.set('#6d6078');
    const L = (x: number, y: number, z: number, c: string, i: number, d: number) => {
      const p = new PointLight(c, i, d, 1.4);
      p.position.set(x, y, z);
      this.scene.add(p);
      return p;
    };
    L(0, 2.2, -9.4, '#ffcf7a', 44, 18);
    L(0, 3.4, 0, '#ffdca8', 20, 14);
    L(-7.6, 3, 2.6, '#ffc98a', 15, 11);
    L(7.6, 3, 2.6, '#ffc98a', 15, 11);
    /* porte de lumière : on devine Gizeh derrière */
    const tx = new TextureLoader().load('img/porte-egypte.webp');
    tx.colorSpace = SRGBColorSpace;
    const pg = new PlaneGeometry(1.92, 3.22),
      pm = new ShaderMaterial({
        uniforms: { uT: { value: tx }, uTime: U.uTime },
        vertexShader:
          'varying vec2 vU; varying vec3 vV; void main() { vU = uv; vec4 w = modelMatrix * vec4(position, 1.); vV = w.xyz - cameraPosition; gl_Position = projectionMatrix * viewMatrix * w; }',
        fragmentShader:
          'uniform sampler2D uT; uniform float uTime; varying vec2 vU; varying vec3 vV; void main() { vec3 v = normalize(vV); vec2 p = vec2(v.x, v.y) / max(.25, abs(v.z)); vec2 q = (vU - .5) * vec2(.62, .62) + .5 + p * vec2(.2, .16); q += .004 * vec2(sin(uTime * 1.3 + vU.y * 16.), cos(uTime * 1.1 + vU.x * 13.)); vec3 c = texture2D(uT, clamp(q, .003, .997)).rgb; vec2 e = min(vU, 1. - vU) * vec2(1.92, 3.22); float g = exp(-min(e.x, e.y) * 5.); float w = .5 + .5 * sin(uTime * .9 + vU.y * 5. + sin(vU.x * 7.)); c = c * 1.25 + vec3(1., .82, .5) * (g * 1.1 + .05 * w); gl_FragColor = vec4(c, 1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n }',
      });
    const pp = polar(0, RAD_IN + 0.25);
    this.portal = new Mesh(pg, pm);
    this.portal.position.set(pp.x, 1.6, pp.z - 0.05);
    this.scene.add(this.portal);
    this.glowSheet(pp.x, 1.7, pp.z + 0.5, 5.2, 5.4, '#ffcf7a', 0.5);
    this.key.position.set(1.3, 2.3, 7.2);
    this.scene.add(this.key);
    this.table = this.map();
    this.scene.add(this.table);
    this.sky2();
    this.lamps2();
    this.refresh();
    const door = (i: number) => {
      const id = DOORS[i]!,
        p = polar(doorAngle(i), RAD_IN - 0.9),
        op = W[id]!.open;
      this.spot({
        id: (op ? 'v_ouvrir:' : 'v_ferme:') + id,
        at: new Vector3(p.x, 1.7, p.z),
        r: 2.1,
        verb: op ? UIT.ouvrir! : W[id]!.n,
        on: () => {
          if (op) cmd.travel(id);
          else open('carte');
        },
        prio: op ? 0.5 : 0,
      });
    };
    for (let i = 0; i < 8; i++) door(i);
    this.spot({ id: 'carte:0', at: new Vector3(0, 1.15, 0), r: 2.5, verb: UIT.carte!, on: () => open('carte') });
    const j = polar(-1.95, 8.6),
      l = polar(1.95, 8.5),
      d = polar(Math.PI / 2, 8.6);
    this.spot({
      id: 'v_voir:frise',
      at: new Vector3(d.x, 1.3, d.z),
      r: 2,
      verb: UIT.frise!,
      on: () => open('frise'),
    });
    this.spot({
      id: 'v_voir:journal',
      at: new Vector3(j.x, 1.35, j.z),
      r: 2.1,
      verb: UIT.journal!,
      on: () => open('savoirs'),
    });
    this.spot({
      id: 'v_voir:labo',
      at: new Vector3(l.x, 1.35, l.z),
      r: 2.2,
      verb: UIT.labo!,
      on: () => open('labo'),
      when: () => knows('sable', 2),
    });
    this.spot({
      id: 'v_voir:ciel',
      at: new Vector3(0, 1.5, 4.9),
      r: 1.5,
      verb: UIT.ciel!,
      on: () => void this.lookUp(),
      when: () => FID.some((f) => knows(f)),
    });
    for (const p of this.B.plinths)
      this.spot({
        id: `v_voir:m${p.x.toFixed(1)}${p.z.toFixed(1)}`,
        at: new Vector3(p.x, 1.4, p.z),
        r: 1.9,
        verb: UIT.musee!,
        on: () => open('musee'),
        when: () => (save.value?.museum.length ?? 0) > this.B.plinths.indexOf(p),
      });
  }
  private glowSheet(x: number, y: number, z: number, w: number, h: number, c: string, a: number) {
    const m = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      uniforms: { uC: { value: new Color(c) }, uA: { value: a } },
      vertexShader:
        'varying vec2 vU; void main() { vU = uv - .5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader:
        'varying vec2 vU; uniform vec3 uC; uniform float uA; void main() { float d = length(vU * 2.); gl_FragColor = vec4(uC, uA * pow(max(0., 1. - d), 2.2)); }',
    });
    const k = new Mesh(new PlaneGeometry(w, h), m);
    k.position.set(x, y, z);
    k.renderOrder = 4;
    this.scene.add(k);
  }
  /** Carte peinte sur la table ronde. */
  private map() {
    const c = document.createElement('canvas');
    c.width = c.height = 768;
    const g = c.getContext('2d')!,
      T = terre as { w: number; h: number; d: string; x0: number; y1: number; k: number; cx: number };
    g.fillStyle = '#23406b';
    g.fillRect(0, 0, 768, 768);
    for (let i = 1; i < 9; i++) {
      g.strokeStyle = 'rgba(180,200,240,.12)';
      g.beginPath();
      g.moveTo(i * 85, 0);
      g.lineTo(i * 85, 768);
      g.moveTo(0, i * 85);
      g.lineTo(768, i * 85);
      g.stroke();
    }
    const k = 700 / T.w;
    g.setTransform(k, 0, 0, k, 34, 160);
    g.fillStyle = '#d9b877';
    g.strokeStyle = '#7d5a2c';
    g.lineWidth = 2;
    const p = new Path2D(T.d);
    g.fill(p);
    g.stroke(p);
    for (const id of Object.keys(W)) {
      const [lo, la] = (mondes as unknown as Record<string, { at: [number, number] }>)[id]!.at,
        x = (lo - T.x0) * T.k * T.cx,
        y = (T.y1 - la) * T.k * (1 + 0.0022 * Math.max(0, la - 20));
      g.fillStyle = W[id]!.open ? '#fff2c4' : '#3a4b86';
      g.beginPath();
      g.arc(x, y, W[id]!.open ? 15 : 10, 0, 7);
      g.fill();
      g.stroke();
    }
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = 4;
    const m = new Mesher();
    m.color('#ffffff').mat('flat');
    const n = 48,
      o = m.vert(0, 0, 0, 0, 1, 0, 0.5, 0.5);
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2;
      m.vert(Math.cos(a) * 1.27, 0, Math.sin(a) * 1.27, 0, 1, 0, 0.5 + Math.cos(a) * 0.5, 0.5 - Math.sin(a) * 0.5);
    }
    for (let i = 1; i <= n; i++) m.tri(o, i + 1, i);
    const mt = worldMat();
    mt.map = t;
    const k2 = new Mesh(m.build(), mt);
    k2.position.y = 0.905;
    k2.receiveShadow = true;
    return k2;
  }
  /** Étoiles : un semis fixe, plus une étoile dorée par savoir acquis. */
  private sky2() {
    const R = rng(5),
      n = 1500,
      p = new Float32Array((n + FID.length) * 3),
      a = new Float32Array((n + FID.length) * 2);
    for (let i = 0; i < n; i++) {
      const u = R.range(-0.25, 1),
        t = R.range(0, 6.283),
        q = Math.sqrt(1 - u * u);
      p.set([Math.cos(t) * q * 90, u * 90, Math.sin(t) * q * 90], i * 3);
      a.set([R.range(0.6, 2.3), 0], i * 2);
    }
    FID.forEach((_, i) => {
      const t = (i / FID.length) * 6.283 + 0.4,
        r = 14 + (i % 3) * 7;
      p.set([Math.cos(t) * r, 62 + (i % 4) * 2, Math.sin(t) * r], (n + i) * 3);
      a.set([7, 1], (n + i) * 2);
    });
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(p, 3));
    g.setAttribute('aS', new BufferAttribute(a, 2));
    this.stars = new Points(
      g,
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        uniforms: { uTime: U.uTime, uD: { value: 1 } },
        vertexShader:
          'attribute vec2 aS; varying float vG, vA; uniform float uTime, uD; void main() { vG = aS.y; vA = .55 + .45 * sin(uTime * (1. + fract(position.x) * 2.) + position.z); if (aS.y > .5 && aS.x < 1.) vA = 0.; vec4 v = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * v; gl_PointSize = aS.x * uD * (aS.y > .5 ? 3.2 : 1.); }',
        fragmentShader:
          'varying float vG, vA; void main() { vec2 q = gl_PointCoord - .5; float d = length(q) * 2.; float s = vG > .5 ? exp(-d * d * 6.) + .8 * max(0., 1. - abs(q.x) * 26.) * max(0., 1. - d) + .8 * max(0., 1. - abs(q.y) * 26.) * max(0., 1. - d) : smoothstep(1., .2, d); gl_FragColor = vec4(vG > .5 ? vec3(1., .86, .55) : vec3(.72, .8, 1.), s * vA); }',
      }),
    );
    this.stars.frustumCulled = false;
    this.scene.add(this.stars);
  }
  /** Une lampe par savoir, le long de la galerie : elle s'allume quand il est acquis. */
  private lamps2() {
    const p = new Float32Array(FID.length * 3),
      a = new Float32Array(FID.length);
    FID.forEach((f, i) => {
      const t = ((i + 0.5) / FID.length) * 6.283,
        q = polar(t, 11.0),
        v = new Vector3(q.x, 4.35 - 0.12 * Math.sin(i * 2.1), q.z);
      this.lamps.push({ p: v, f, on: 0 });
      p.set([v.x, v.y, v.z], i * 3);
    });
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(p, 3));
    g.setAttribute('aO', new BufferAttribute(a, 1));
    this.lampPts = new Points(
      g,
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        uniforms: { uD: { value: 1 }, uTime: U.uTime },
        vertexShader:
          'attribute float aO; varying float vO; uniform float uD, uTime; void main() { vO = aO * (.9 + .1 * sin(uTime * 7. + position.x * 3.)); vec4 v = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * v; gl_PointSize = uD * 560. / -v.z; }',
        fragmentShader:
          'varying float vO; void main() { float d = length(gl_PointCoord - .5) * 2.; float c = exp(-d * d * 60.) * 1.6 + exp(-d * d * 7.) * .42; gl_FragColor = vec4(mix(vec3(.35, .45, .9), vec3(1., .78, .42), vO), c * (.10 + .9 * vO) * (1. - d)); }',
      }),
    );
    this.scene.add(this.lampPts);
  }
  /** Met la salle à l'image de la progression. */
  refresh() {
    const s = save.value,
      n = FID.filter((f) => s?.know[f]).length,
      k = n / FID.length;
    this.shown = lerp(0.42, 1, k);
    this.B.books.count = Math.round(this.B.total * this.shown);
    const a = this.stars.geometry.getAttribute('aS') as BufferAttribute;
    FID.forEach((f, i) => a.setX(a.count - FID.length + i, s?.know[f] ? 5 + s.know[f]!.s * 2 : 0.5));
    a.needsUpdate = true;
    const h = (s?.museum ?? []).join();
    if (h !== this.have) {
      this.have = h;
      this.exhibits.clear();
      (s?.museum ?? []).slice(0, this.B.plinths.length).forEach((id, i) => {
        const p = this.B.plinths[i]!,
          o = model(id);
        o.updateMatrixWorld(true);
        const lo = new Vector3(1e9, 1e9, 1e9),
          hi = lo.clone().negate(),
          v = new Vector3();
        o.traverse((c) => {
          const m = c as Mesh;
          if (!m.isMesh) return;
          m.geometry.computeBoundingBox();
          for (const q of [m.geometry.boundingBox!.min, m.geometry.boundingBox!.max]) {
            v.copy(q).applyMatrix4(m.matrixWorld);
            lo.min(v);
            hi.max(v);
          }
        });
        const f = 0.62 / Math.max(hi.x - lo.x, hi.y - lo.y, hi.z - lo.z),
          g = new Group();
        o.scale.setScalar(f);
        o.position.set((-(lo.x + hi.x) / 2) * f, -lo.y * f, (-(lo.z + hi.z) / 2) * f);
        g.add(o);
        g.position.set(p.x, p.y, p.z);
        g.rotation.y = p.ry;
        this.exhibits.add(g);
      });
    }
  }
  setMode(m: Mode) {
    this.mode = m;
    this.key.intensity = m === 'creer' ? 5 : 0;
    this.t = 0;
    this.walk = m === 'libre';
    if (this.me) this.me.visible = m === 'libre';
    if (m !== 'creer' && this.doll) {
      this.scene.remove(this.doll);
      this.doll.dispose();
      this.doll = null;
    }
  }
  /** Aperçu de l'explorateur pendant la création. */
  dress(look: Look, tab: number) {
    const y = this.doll?.rotation.y ?? 0;
    if (this.doll) {
      this.scene.remove(this.doll);
      this.doll.dispose();
    }
    this.doll = new Person(look, 256);
    this.doll.position.set(0, 0, 4.4);
    this.doll.rotation.y = y;
    this.doll.play((p, t) => A.idle(p, t), 0);
    this.scene.add(this.doll);
    this.tab = tab;
  }
  start(first: boolean) {
    const s = save.value!;
    this.hero(s.look, 0, 7.6, Math.PI);
    this.setMode('libre');
    this.pitch = 0.14;
    this.dist = 4.6;
    this.refresh();
    if (!first) setGoal(null);
  }
  async lookUp() {
    this.input.locked = true;
    const p = this.me.position;
    sfx('lentille', { v: 0.3 });
    await this.cut([p.x, p.y + 1.7, p.z + 1.2], [p.x, 40, p.z - 9], 1.8);
    open('ciel');
    this.release(0.6);
    this.input.locked = false;
  }
  enter() {
    const u = U;
    u.uFog.value.set(0.004, 0, 0, 1);
    u.uFogCool.value.set('#121a44');
    u.uFogWarm.value.set('#2b3468');
    u.uSunDir.value.set(0.22, 0.92, 0.32).normalize();
    u.uGrade.value.set(0.38, 0.98, 1.03);
    u.uRim.value.set('#ffdba0');
    u.uWind.value = 0;
    this.dead = false;
    music('biblio');
    ambience({ nuit: 0.5 });
  }
  back() {
    this.enter();
  }
  override exit() {
    super.exit();
    closeAll();
  }
  override update(dt: number) {
    this.t += dt;
    const d = this.g.r.getPixelRatio();
    (this.stars.material as ShaderMaterial).uniforms.uD!.value = d;
    (this.lampPts.material as ShaderMaterial).uniforms.uD!.value = d;
    const o = this.lampPts.geometry.getAttribute('aO') as BufferAttribute;
    this.lamps.forEach((l, i) => {
      l.on = damp(l.on, save.value?.know[l.f] ? 1 : 0, 0.8, dt);
      o.setX(i, l.on);
    });
    o.needsUpdate = true;
    if (Math.random() < dt * 5) {
      const a = Math.random() * 6.28,
        r = Math.random() * 10;
      this.glow.add({
        x: Math.cos(a) * r,
        y: Math.random() * 6,
        z: Math.sin(a) * r,
        vy: 0.06,
        vx: 0.05 * Math.sin(this.t),
        size: 0.02 + Math.random() * 0.025,
        life: 7,
        color: '#ffe2ae',
        alpha: 0.5,
      });
    }
    if (this.mode === 'libre') {
      super.update(dt);
      return;
    }
    const c = this.camera,
      tall = this.g.h > this.g.w;
    this.glow.update(dt);
    if (this.mode === 'titre') {
      const a = Math.sin(this.t * 0.07) * 0.55;
      c.position.set(Math.sin(a) * 9.6, 2.5 + Math.sin(this.t * 0.11) * 0.4, Math.cos(a) * 9.6);
      c.lookAt(0, tall ? 3.1 : 2.7, -4);
    } else if (this.mode === 'intro') {
      const k = Math.min(1, this.t / 13),
        e = easeInOut(k),
        a = lerp(2.6, 0, e),
        r = lerp(3.2, 8.4, e),
        y = lerp(11.5, 1.9, e);
      c.position.set(Math.sin(a) * r, y, Math.cos(a) * r);
      c.lookAt(Math.sin(a + 2.7) * lerp(9, 0, e), lerp(8.6, 1.9, e), Math.cos(a + 2.7) * lerp(9, 11, e));
      this.introT = k;
    } else {
      this.camK = damp(this.camK, this.tab === 1 || this.tab === 0 ? 1 : 0, 3.5, dt);
      const k = this.camK,
        z = lerp(tall ? 4.6 : 4.1, tall ? 1.62 : 1.7, k),
        side = tall ? 0 : -0.55 * (1 - 0.4 * k);
      c.position.set(side * 0.3, lerp(1.25, 1.55, k), 4.4 + z);
      c.lookAt(side * -1, lerp(tall ? 0.62 : 0.92, tall ? 1.38 : 1.5, k), 4.4);
      if (this.doll) this.doll.update(dt);
    }
    c.updateMatrixWorld();
    this.light2();
  }
  private light2() {
    const s = this.sun.shadow.camera;
    if (s.right !== 15) {
      s.left = s.bottom = -15;
      s.right = s.top = 15;
      s.near = 1;
      s.far = 70;
      s.updateProjectionMatrix();
    }
    this.sun.target.position.set(0, 0, 0);
    this.sun.position.copy(U.uSunDir.value).multiplyScalar(30);
  }
  drag(_x: number, _y: number, dx: number) {
    if (this.mode === 'creer' && this.doll) this.doll.rotation.y += dx * 0.012;
  }
}
