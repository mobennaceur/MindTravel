/* Le petit théâtre : un ciel, une lumière, un cadre qui s'adapte à tous les écrans, un doigt qui attrape, et une main qui montre quand le joueur hésite. */
import {
  CanvasTexture,
  DirectionalLight,
  HemisphereLight,
  Object3D,
  PerspectiveCamera,
  Raycaster,
  Scene,
  SRGBColorSpace,
  Vector2,
  Vector3,
  type WebGLRenderer,
} from 'three';
import type { Stage } from '../core/engine.ts';
import { Flow, Spring } from '../core/flow.ts';
import { clamp, easeInOut, lerp } from '../core/math.ts';
import { signal } from '@preact/signals';
import { ombres } from '../core/ombres.ts';
import { sfx } from '../sound/audio.ts';
import type { Toy } from '../toy/cast.ts';
import { dispose } from '../toy/forms.ts';
import { Fx } from '../toy/fx.ts';
import { type Bubble, bubbles, hand, tip } from './play.ts';

export interface View {
  /** Centre et étendue de ce qui doit rester visible, dans le plan du jeu. */ x: number;
  y: number;
  w: number;
  h: number;
  /** Plongée de la caméra, en radians. */ pitch?: number;
  /** Part de l'espace en trop, en hauteur, laissée sous le cadre : 0,5 centre, 0 pose le cadre en bas. */ low?: number;
}
export interface Grab {
  at: () => Vector3;
  /** Rayon de prise. Jamais moins de 34 pixels à l'écran. */ r: number;
  on?: () => boolean;
  down?: (p: Vector3) => void;
  move?: (p: Vector3) => void;
  up?: (p: Vector3) => void;
}
const FOV = 22,
  T = Math.tan((FOV * Math.PI) / 360),
  ray = new Raycaster(),
  nd = new Vector2(),
  v = new Vector3();
let ids = 0;
/** Marges de l'écran réservées à l'interface, en pixels. */
export const inset = { top: 92, bottom: 22 };

export abstract class Theatre implements Stage {
  scene = new Scene();
  camera = new PerspectiveCamera(FOV, 1, 0.5, 200);
  flow = new Flow();
  fx = new Fx();
  sun: DirectionalLight;
  hemi: HemisphereLight;
  toys = new Set<Toy>();
  grabs: Grab[] = [];
  held: Grab | null = null;
  /** Geste hors de toute prise. */ free: Omit<Grab, 'at' | 'r'> | null = null;
  /** Démonstration du geste attendu : rejouée tant que le joueur hésite. */ demo: (() => Promise<void>) | null = null;
  /** Secondes d'hésitation avant la démonstration. */ patience = 3.2;
  /** La toute première arrive plus vite : le joueur n'a encore rien touché. */ quick = 1.5;
  private virgin = true;
  private idle = 0;
  private showing = 0;
  view: View;
  /** Plan du jeu : debout face au joueur, ou au sol. */ ground = false;
  w = 1;
  h = 1;
  /** Pixels par unité, au centre du plan. */ k = 1;
  private jolt = new Spring(0, 420, 9);
  /** Marges prises par une fiche : en bas, ou à droite quand l'écran est couché. */ low = 0;
  side = 0;
  constructor(sky: readonly string[], view: View) {
    this.view = view;
    this.sky(sky);
    const s = (this.sun = new DirectionalLight('#fff0d6', 2.75));
    s.position.set(-7, 13, 10);
    s.castShadow = ombres.mode !== 'aucune';
    s.shadow.mapSize.set(2048, 2048);
    s.shadow.normalBias = 0.035;
    s.shadow.bias = -0.0006;
    s.shadow.radius = 3;
    this.hemi = new HemisphereLight('#d9ecff', '#ff9f86', 1.75);
    this.scene.add(s, s.target, this.hemi, this.fx.root);
  }
  sky(c: readonly string[]) {
    const g = document.createElement('canvas');
    g.width = 4;
    g.height = 512;
    const x = g.getContext('2d')!,
      l = x.createLinearGradient(0, 0, 0, 512);
    c.forEach((q, i) => l.addColorStop(i / Math.max(1, c.length - 1), q));
    x.fillStyle = l;
    x.fillRect(0, 0, 4, 512);
    (this.scene.background as CanvasTexture | null)?.dispose();
    const t = new CanvasTexture(g);
    t.colorSpace = SRGBColorSpace;
    this.scene.background = t;
  }
  /** Ajoute des décors ou des jouets ; les jouets vivent tout seuls ensuite. */
  add<X extends Object3D | Toy>(o: X, to: Object3D = this.scene): X {
    if (o instanceof Object3D) to.add(o);
    else {
      to.add(o.root);
      this.toys.add(o);
    }
    return o;
  }
  drop(o: Object3D | Toy) {
    const r = o instanceof Object3D ? o : o.root;
    if (!(o instanceof Object3D)) this.toys.delete(o);
    r.removeFromParent();
    dispose(r);
  }

  /* ---------- cadre ---------- */
  resize(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.aim();
  }
  aim() {
    const V = this.view,
      p = V.pitch ?? 0.17,
      f = this.ground ? Math.sin(p) : Math.cos(p),
      top = inset.top,
      bottom = inset.bottom + this.low;
    this.k = Math.min((this.w - this.side) / V.w, (this.h - top - bottom) / (V.h * f));
    const d = this.h / (this.k * 2 * T),
      extra = Math.max(0, (this.h - top - bottom) / (this.k * f) - V.h),
      dy = (top - bottom) / 2 / this.k + extra * (0.5 - (V.low ?? 0.14)),
      c = this.camera,
      j = this.jolt.x;
    // la hauteur d'écran correspond au haut de la caméra : (0, cos p, -sin p)
    v.set(V.x, 0, 0);
    if (this.ground) v.z = -V.y;
    else v.y = V.y;
    v.x += this.side / 2 / this.k;
    v.y += dy * Math.cos(p) + j * 0.12;
    v.z -= dy * Math.sin(p);
    c.aspect = this.w / this.h;
    c.near = Math.max(0.5, d - 40);
    c.far = d + 90;
    c.position.set(v.x, v.y + Math.sin(p) * d, v.z + Math.cos(p) * d);
    c.lookAt(v);
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
    const s = this.sun,
      q = s.shadow.camera,
      R = Math.max(V.w, Math.min(V.h, V.w * 2.2)) * 0.72;
    s.target.position.set(V.x, this.ground ? 0 : V.y, this.ground ? -V.y : 0);
    s.position.copy(s.target.position).add(v.set(-7, 13, 10));
    s.target.updateMatrixWorld();
    q.left = q.bottom = -R;
    q.right = q.top = R;
    q.near = 1;
    q.far = 60;
    q.updateProjectionMatrix();
  }
  /** Déplace le cadre en douceur. */
  frame(to: Partial<View>, s = 1.1, ease = easeInOut) {
    const a = { pitch: 0.17, low: 0.14, ...this.view },
      b = { ...a, ...to };
    return this.flow.tween(
      s,
      (k) => {
        for (const n of ['x', 'y', 'w', 'h', 'pitch', 'low'] as const) this.view[n] = lerp(a[n]!, b[n]!, k);
        this.aim();
      },
      ease,
    );
  }
  shake(v = 6) {
    if (!this.fx.calm) this.jolt.v += v;
  }
  /** Point du plan de jeu sous le doigt. */
  world(x: number, y: number, z = 0) {
    nd.set((x / this.w) * 2 - 1, 1 - (y / this.h) * 2);
    ray.setFromCamera(nd, this.camera);
    const o = ray.ray.origin,
      d = ray.ray.direction,
      t = this.ground ? (z - o.y) / d.y : (z - o.z) / d.z;
    return new Vector3().copy(o).addScaledVector(d, t);
  }
  /** Position à l'écran d'un point de la scène, en pixels. */
  px(p: Vector3) {
    v.copy(p).project(this.camera);
    return { x: ((v.x + 1) / 2) * this.w, y: ((1 - v.y) / 2) * this.h };
  }

  /* ---------- doigt ---------- */
  down(x: number, y: number) {
    this.touched();
    let best: Grab | null = null,
      bd = Infinity;
    for (const g of this.grabs) {
      if (g.on && !g.on()) continue;
      const q = this.px(g.at()),
        d = Math.hypot(q.x - x, q.y - y) / Math.max(34, g.r * this.k);
      if (d < 1 && d < bd) {
        bd = d;
        best = g;
      }
    }
    this.held = best ?? (this.free && (!this.free.on || this.free.on()) ? { at: () => v, r: 0, ...this.free } : null);
    this.held?.down?.(this.world(x, y));
  }
  move(x: number, y: number) {
    this.idle = 0;
    this.held?.move?.(this.world(x, y));
  }
  up(x: number, y: number) {
    this.idle = 0;
    const h = this.held;
    this.held = null;
    h?.up?.(this.world(x, y));
  }
  release() {
    this.held = null;
  }
  touched() {
    this.idle = 0;
    this.virgin = false;
    this.showing++;
    hand.a.value = 0;
  }
  /** Montre tout de suite le geste attendu. */
  help() {
    if (!this.demo) return;
    this.idle = 0;
    void this.show();
  }
  private async show() {
    const n = ++this.showing;
    await this.demo?.();
    if (n === this.showing) {
      hand.a.value = 0;
      this.idle = -1.6;
    }
  }
  /** La main se pose, glisse le long des points, se relève. Un seul point : elle touche. */
  async gesture(l: readonly (Vector3 | (() => Vector3))[], s = 1.1) {
    const n = this.showing,
      ok = () => n === this.showing && !this.flow.over,
      get = (i: number) => {
        const p = l[clamp(i, 0, l.length - 1)]!;
        return p instanceof Vector3 ? p : p();
      },
      put = (p: Vector3) => {
        const q = this.px(p);
        hand.x.value = q.x;
        hand.y.value = q.y;
      };
    if (!ok()) return;
    hand.press.value = 0;
    await this.flow.tween(0.28, (k) => {
      if (!ok()) return;
      put(get(0));
      hand.a.value = k;
    });
    await this.flow.tween(0.22, (k) => ok() && (hand.press.value = k));
    if (l.length > 1)
      await this.flow.tween(s, (k) => {
        if (!ok()) return;
        const u = k * (l.length - 1),
          i = Math.min(l.length - 2, Math.floor(u));
        put(v.clone().lerpVectors(get(i), get(i + 1), u - i));
      });
    else await this.flow.wait(0.12);
    await this.flow.tween(0.2, (k) => ok() && (hand.press.value = 1 - k));
    await this.flow.tween(0.25, (k) => ok() && (hand.a.value = 1 - k));
  }

  /* ---------- bulles ---------- */
  private notes: { b: Bubble; at: () => Vector3 }[] = [];
  /** Une bulle au-dessus de quelqu'un : un son, un ronflement. Rend de quoi la retirer. */
  bubble(text: string, at: () => Vector3, s = 1.2, kind: Bubble['kind'] = 'mot') {
    const b: Bubble = { id: ++ids, text, kind, x: signal(-99), y: signal(-99), z: signal(1), gone: signal(false) },
      n = { b, at },
      end = () => {
        if (b.gone.value) return;
        b.gone.value = true;
        void this.flow.wait(0.25).then(() => {
          this.notes = this.notes.filter((q) => q !== n);
          bubbles.value = bubbles.value.filter((q) => q !== b);
        });
      };
    this.notes.push(n);
    this.place(n);
    bubbles.value = [...bubbles.value, b];
    if (s > 0) void this.flow.wait(s).then(end);
    return end;
  }
  private place(n: { b: Bubble; at: () => Vector3 }) {
    const q = this.px(n.at());
    n.b.x.value = clamp(q.x, 34, this.w - 34);
    n.b.y.value = Math.max(q.y, 60);
    if (n.b.kind === 'son') n.b.z.value = clamp(this.k / 40, 0.55, 1);
  }
  say(k: string | null) {
    if (tip.value !== k) {
      tip.value = k;
      if (k) sfx('consigne', { v: 0.35 });
    }
  }

  update(dt: number) {
    this.flow.tick(dt);
    for (const t of [...this.toys]) t.tick(dt);
    this.tick(dt);
    this.fx.tick(dt);
    if (Math.abs(this.jolt.v) + Math.abs(this.jolt.x) > 0.002) {
      this.jolt.tick(dt);
      this.aim();
    }
    for (const n of this.notes) this.place(n);
    if (this.demo && !this.held) {
      this.idle += dt;
      if (this.idle > (this.virgin ? Math.min(this.quick, this.patience) : this.patience)) {
        this.idle = -60;
        void this.show();
      }
    }
  }
  /** Dessins préparatoires, avant l'image. */
  before(_r: WebGLRenderer) {}
  /** Propre à chaque scène. */
  protected tick(_dt: number) {}
  dispose() {
    this.flow.clear();
    this.showing++;
    hand.a.value = 0;
    bubbles.value = [];
    this.fx.dispose();
    dispose(this.scene);
    (this.scene.background as CanvasTexture | null)?.dispose();
    this.sun.dispose();
  }
}
