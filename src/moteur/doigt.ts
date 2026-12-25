/* Le doigt : ce qu'il touche, et comment chaque sorte de pièce lui répond.
   Une pièce suit le doigt au plus près, sans délai ; relâchée, elle finit son mouvement toute seule. */
import * as T from 'three';
import { clamp, damp, smooth, TAU, wrapPi } from './calcul.ts';
import type { Vue } from './vue.ts';

const V = () => new T.Vector3();
export interface Touche {
  x: number;
  y: number;
  r: T.Ray;
  vue: Vue;
}
export abstract class Piece {
  actif = false;
  tenue = false;
  readonly cibles: T.Object3D[] = [];
  readonly o: T.Object3D;
  /** Appelé à la première prise : le jeu sait que le joueur a trouvé. */
  touchee: (() => void) | null = null;
  constructor(o: T.Object3D, ...cibles: T.Object3D[]) {
    this.o = o;
    this.cibles.push(...cibles);
  }
  centre(v = V()) {
    return (this.cibles[0] ?? this.o).getWorldPosition(v);
  }
  prend(_t: Touche) {}
  suit(_t: Touche) {}
  lache(_t: Touche) {}
  avance(_dt: number) {}
}
/** Abscisse, sur la droite p + s·a, du point le plus proche du rayon. */
function surAxe(r: T.Ray, p: T.Vector3, a: T.Vector3) {
  const w = p.clone().sub(r.origin),
    b = a.dot(r.direction),
    q = 1 - b * b;
  return q < 1e-4 ? 0 : (b * r.direction.dot(w) - a.dot(w)) / q;
}
export interface OptionsGlissiere {
  axe: [number, number, number];
  course: number;
  /** Relâchée : `reste` où elle est, va au bout le plus `proche`, ou `revient` au départ. */
  apres?: 'reste' | 'proche' | 'revient';
  /** Part de la course à partir de laquelle elle finit seule vers la fin. */
  seuil?: number;
  /** Course permise en ce moment, de 0 à 1 : une butée l'arrête. */
  libre?: () => number;
  /** Cliquet : ce qui est gagné reste gagné. */
  cliquet?: boolean;
  /** Vivacité avec laquelle elle suit le doigt : 45 pour un verrou, une dizaine pour une lourde pierre. */
  vif?: number;
  bouge?: (x: number, v: number) => void;
  butee?: (bout: 0 | 1, v: number) => void;
}
/** Tirette, verrou, cordon : une pièce qui coulisse sur un axe. x va de 0 à 1. */
export class Glissiere extends Piece {
  x = 0;
  v = 0;
  private x0 = 0;
  private s0 = 0;
  private veut = 0;
  private base: T.Vector3;
  private k: OptionsGlissiere;
  private bout: 0 | 1 | -1 = 0;
  constructor(o: T.Object3D, k: OptionsGlissiere, ...cibles: T.Object3D[]) {
    super(o, ...cibles);
    this.k = k;
    this.base = o.position.clone();
  }
  private ligne() {
    const p = this.o.parent!,
      a = p.localToWorld(this.base.clone()),
      b = p.localToWorld(this.base.clone().add(new T.Vector3(...this.k.axe)));
    return { a, d: b.sub(a).normalize() };
  }
  override prend(t: Touche) {
    const l = this.ligne();
    this.s0 = surAxe(t.r, l.a, l.d);
    this.x0 = this.x;
    this.veut = this.x;
  }
  override suit(t: Touche) {
    const l = this.ligne();
    this.veut = this.x0 + (surAxe(t.r, l.a, l.d) - this.s0) / this.k.course;
  }
  /** Un geste très vif peut finir entre deux images : la pièce rattrape le doigt avant de décider où aller. */
  override lache() {
    this.veut = clamp(this.veut, 0, 1);
    if (this.k.cliquet) return;
    const x = clamp(this.x + (this.veut - this.x) * 0.85, 0, this.k.libre?.() ?? 1);
    if (x === this.x) return;
    this.x = x;
    this.pose();
    this.k.bouge?.(x, this.v);
  }
  met(x: number) {
    this.x = this.veut = x;
    this.v = 0;
    this.bout = x <= 0 ? 0 : x >= 1 ? 1 : -1;
    this.pose();
  }
  private pose() {
    const a = this.k.axe,
      s = this.x * this.k.course;
    this.o.position.set(this.base.x + a[0] * s, this.base.y + a[1] * s, this.base.z + a[2] * s);
  }
  override avance(dt: number) {
    const max = this.k.libre?.() ?? 1,
      x0 = this.x;
    if (this.tenue || (this.k.cliquet && this.veut > this.x + 1e-3)) {
      // une pièce lourde continue sur sa lancée jusqu'où le doigt l'a menée
      const but = clamp(this.k.cliquet ? Math.max(this.veut, this.x) : this.veut, 0, max);
      this.x = damp(this.x, but, this.k.vif ?? 45, dt);
      if (max - this.x < 0.002) this.x = max;
    } else {
      const q = this.k.apres ?? 'proche',
        but = q === 'reste' ? this.x : q === 'revient' ? 0 : this.x > (this.k.seuil ?? 0.55) ? max : 0;
      this.v += ((but - this.x) * 160 - this.v * 16) * dt;
      this.x = clamp(this.x + this.v * dt, 0, max);
    }
    if (this.tenue) this.v = clamp((this.x - x0) / Math.max(dt, 1e-3), -14, 14);
    const b = this.x < 0.004 ? 0 : this.x > max - 0.004 ? 1 : -1;
    if (b !== this.bout) {
      if (b >= 0) {
        this.k.butee?.(b as 0 | 1, Math.abs(this.v));
        if (!this.tenue) this.v *= -0.25;
      }
      this.bout = b;
    }
    if (this.x !== x0) {
      this.pose();
      this.k.bouge?.(this.x, this.v);
    }
  }
}
export interface OptionsRotor {
  axe: [number, number, number];
  min?: number;
  max?: number;
  /** Angle entre deux crans. */
  cran?: number;
  /** Cliquet : ne tourne que dans un sens. */
  cliquet?: 1 | -1;
  /** Relâchée : va au bout le plus proche. */
  proche?: boolean;
  bouge?: (x: number, v: number) => void;
  passe?: (n: number) => void;
  pose?: (x: number) => void;
}
/** Roue, bague, crochet : une pièce qui tourne autour d'un axe. x en radians. */
export class Rotor extends Piece {
  x = 0;
  v = 0;
  private veut = 0;
  private a0 = 0;
  private n = 0;
  private repos: T.Quaternion;
  private k: OptionsRotor;
  private calme = true;
  constructor(o: T.Object3D, k: OptionsRotor, ...cibles: T.Object3D[]) {
    super(o, ...cibles);
    this.k = k;
    this.repos = o.quaternion.clone();
  }
  /** Angle du doigt autour de l'axe, lu dans le plan de la pièce. */
  private angle(t: Touche) {
    const p = this.o.parent!,
      c = this.o.getWorldPosition(V()),
      a = new T.Vector3(...this.k.axe).transformDirection(p.matrixWorld),
      u = V()
        .crossVectors(a, Math.abs(a.y) < 0.9 ? new T.Vector3(0, 1, 0) : new T.Vector3(1, 0, 0))
        .normalize(),
      w = V().crossVectors(a, u),
      q = t.r.intersectPlane(new T.Plane().setFromNormalAndCoplanarPoint(a, c), V());
    if (!q || Math.abs(a.dot(t.r.direction)) < 0.12) return null;
    q.sub(c);
    return q.lengthSq() < 1e-4 ? null : Math.atan2(q.dot(w), q.dot(u));
  }
  override prend(t: Touche) {
    this.a0 = this.angle(t) ?? 0;
    this.veut = this.x;
    this.calme = false;
  }
  override suit(t: Touche) {
    const a = this.angle(t);
    if (a === null) return;
    this.veut += wrapPi(a - this.a0);
    this.a0 = a;
    if (this.k.cliquet) this.veut = this.k.cliquet > 0 ? Math.max(this.veut, this.x) : Math.min(this.veut, this.x);
    this.veut = clamp(this.veut, this.k.min ?? -1e9, this.k.max ?? 1e9);
  }
  met(x: number) {
    this.x = this.veut = x;
    this.v = 0;
    this.calme = true;
    this.n = this.k.cran ? Math.round(x / this.k.cran) : 0;
    this.pose();
  }
  private pose() {
    this.o.quaternion.setFromAxisAngle(new T.Vector3(...this.k.axe), this.x).premultiply(this.repos);
  }
  override avance(dt: number) {
    const x0 = this.x,
      { cran, min = -1e9, max = 1e9 } = this.k;
    if (this.tenue) {
      let but = this.veut;
      if (cran && !this.k.cliquet) {
        // le cran attire un peu la bague : on le sent avant de lâcher
        const r = Math.round(but / cran) * cran,
          e = (but - r) / cran;
        but = r + cran * e * (0.45 + 0.55 * smooth(0, 0.42, Math.abs(e)));
      }
      this.x = damp(this.x, but, 40, dt);
      this.v = (this.x - x0) / Math.max(dt, 1e-3);
    } else if (this.k.cliquet) this.v = 0;
    else if (cran || this.k.proche) {
      const but = cran ? Math.round(this.veut / cran) * cran : this.veut > (min + max) / 2 ? max : min;
      this.v += ((but - this.x) * 240 - this.v * 20) * dt;
      this.x = clamp(this.x + this.v * dt, min - 0.03, max + 0.03);
      if (!this.calme && Math.abs(but - this.x) < 0.012 && Math.abs(this.v) < 0.25) {
        this.x = this.veut = but;
        this.v = 0;
        this.calme = true;
        this.pose();
        this.k.pose?.(this.x);
      }
    } else {
      // roue libre : elle finit le chemin que le doigt a tracé
      this.x = damp(this.x, this.veut, 30, dt);
      if (Math.abs(this.veut - this.x) < 1e-3) this.x = this.veut;
      this.v = (this.x - x0) / Math.max(dt, 1e-3);
    }
    if (cran) {
      const n = Math.round(this.x / cran);
      if (n !== this.n) {
        this.n = n;
        this.k.passe?.(n);
      }
    }
    if (this.x !== x0) {
      this.pose();
      this.k.bouge?.(this.x, this.v);
    }
  }
}
export interface OptionsVisee {
  /** Le point visé, dans le monde, et les deux directions où il peut aller. */
  p: T.Vector3;
  u: T.Vector3;
  v: T.Vector3;
  /** Bornes de part et d'autre du point de départ, le long de u puis de v. */
  bornes: [number, number, number, number];
  bouge?: (p: T.Vector3) => void;
}
/** Un miroir qu'on oriente : le point visé suit le doigt, d'autant qu'il se déplace à l'écran. */
export class Visee extends Piece {
  /** Écart au point de départ, le long de u et de v. */
  a = 0;
  b = 0;
  private va = 0;
  private vb = 0;
  private s = { x: 0, y: 0, a: 0, b: 0 };
  private k: OptionsVisee;
  constructor(o: T.Object3D, k: OptionsVisee, ...cibles: T.Object3D[]) {
    super(o, ...cibles);
    this.k = k;
  }
  get point() {
    return this.k.p.clone().addScaledVector(this.k.u, this.a).addScaledVector(this.k.v, this.b);
  }
  override prend(t: Touche) {
    this.s = { x: t.x, y: t.y, a: this.va, b: this.vb };
  }
  override suit(t: Touche) {
    // ce que valent, à l'écran, un pas le long de u et un pas le long de v
    const o = t.vue.ecran(this.point),
      e = t.vue.ecran(this.point.addScaledVector(this.k.u, 0.1)),
      f = t.vue.ecran(this.point.addScaledVector(this.k.v, 0.1)),
      [ux, uy, vx, vy] = [e.x - o.x, e.y - o.y, f.x - o.x, f.y - o.y],
      d = ux * vy - uy * vx;
    if (Math.abs(d) < 1) return;
    const dx = t.x - this.s.x,
      dy = t.y - this.s.y,
      [a0, a1, b0, b1] = this.k.bornes;
    this.va = clamp(this.s.a + ((dx * vy - dy * vx) / d) * 0.1, a0, a1);
    this.vb = clamp(this.s.b + ((dy * ux - dx * uy) / d) * 0.1, b0, b1);
  }
  met(a: number, b: number) {
    this.a = this.va = a;
    this.b = this.vb = b;
    this.k.bouge?.(this.point);
  }
  override avance(dt: number) {
    const a = this.a,
      b = this.b;
    this.a = damp(a, this.va, 30, dt);
    this.b = damp(b, this.vb, 30, dt);
    if (Math.abs(this.a - a) + Math.abs(this.b - b) > 1e-5) this.k.bouge?.(this.point);
  }
}
/** Une pièce sur laquelle on appuie. */
export class Appui extends Piece {
  x = 0;
  private quand: ((bas: boolean) => void) | undefined;
  constructor(o: T.Object3D, quand?: (bas: boolean) => void, ...cibles: T.Object3D[]) {
    super(o, ...cibles);
    this.quand = quand;
  }
  override prend() {
    this.quand?.(true);
  }
  override lache() {
    this.quand?.(false);
  }
  override avance(dt: number) {
    this.x = damp(this.x, this.tenue ? 1 : 0, 18, dt);
  }
}
export interface But {
  p: () => T.Vector3;
  /** Distance à l'écran, en pixels, où le but attire l'objet. */
  rayon?: number;
  ok?: () => boolean;
  pose: () => void;
}
/** Un objet qu'on prend et qu'on porte. */
export class Objet extends Piece {
  buts: But[] = [];
  /** Lâché dans le vide : ce qu'il devient. */
  tombe: (() => void) | null = null;
  bouge: ((p: T.Vector3) => void) | null = null;
  /** Remonte l'objet au-dessus du doigt, pour qu'on le voie. */
  leve = 34;
  private plan = new T.Plane();
  private but = V();
  private vise: But | null = null;
  private ray = new T.Raycaster();
  override prend(t: Touche) {
    const p = this.o.getWorldPosition(V()),
      n = t.vue.camera.getWorldDirection(V());
    // l'objet vient un peu vers le joueur
    this.plan.setFromNormalAndCoplanarPoint(n, p.addScaledVector(n, -0.25));
    this.suit(t);
  }
  override suit(t: Touche) {
    const r = t.vue.rayon(t.x, t.y - this.leve, this.ray).ray;
    r.intersectPlane(this.plan, this.but);
    this.vise = null;
    let d0 = 1e9;
    for (const b of this.buts) {
      if (b.ok && !b.ok()) continue;
      const w = b.p(),
        e = t.vue.ecran(w),
        d = Math.min(Math.hypot(e.x - t.x, e.y - t.y), Math.hypot(e.x - t.x, e.y - t.y + this.leve)),
        R = b.rayon ?? 64;
      if (d < R * 1.7 && d < d0) {
        d0 = d;
        this.vise = d < R ? b : null;
        this.but.lerp(w, 1 - smooth(R * 0.45, R * 1.7, d));
      }
    }
  }
  override lache() {
    const b = this.vise;
    this.vise = null;
    if (b) b.pose();
    else this.tombe?.();
  }
  override avance(dt: number) {
    if (!this.tenue) return;
    const p = this.o.getWorldPosition(V());
    p.lerp(this.but, 1 - Math.exp(-26 * dt));
    this.o.position.copy(this.o.parent!.worldToLocal(p.clone()));
    this.bouge?.(p);
  }
}
export interface Oreilles {
  /** Toucher bref qui ne prend rien : le point touché, et l'objet du décor. */
  tape(x: number, y: number, o: T.Object3D | null, p: T.Vector3 | null): void;
  /** Deux doigts qui se rapprochent. */
  recule(): void;
  /** N'importe quel contact : sert à débloquer le son et à remettre l'aide à plus tard. */
  contact(): void;
}
export class Doigt {
  readonly pieces = new Set<Piece>();
  /** Ce qui cache : on ne touche pas une pièce à travers la machine. */
  readonly ecrans: T.Object3D[] = [];
  /** Décor qui réagit au toucher. */
  readonly curieux: T.Object3D[] = [];
  tient: Piece | null = null;
  x = -1;
  y = -1;
  pose = false;
  bloque = false;
  private vue: Vue;
  private oreilles: Oreilles;
  private rc = new T.Raycaster();
  private ids = new Map<number, { x: number; y: number }>();
  private debut = { x: 0, y: 0, t: 0, loin: false };
  private ecart = 0;
  private tm = 0;
  constructor(vue: Vue, oreilles: Oreilles) {
    this.vue = vue;
    this.oreilles = oreilles;
    this.rc.layers.enableAll();
    const c = vue.toile;
    c.addEventListener('pointerdown', (e) => this.bas(e));
    c.addEventListener('pointermove', (e) => this.bouge(e));
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
      c.addEventListener(n, (e) => this.haut(e));
    // iOS : ni zoom, ni défilement, ni loupe
    for (const n of ['touchstart', 'touchmove', 'gesturestart', 'contextmenu', 'dblclick'])
      c.addEventListener(n, (e) => e.preventDefault(), { passive: false });
  }
  ajoute(...l: Piece[]) {
    for (const p of l) this.pieces.add(p);
  }
  private touche(x: number, y: number): Touche {
    return { x, y, r: this.vue.rayon(x, y, this.rc).ray, vue: this.vue };
  }
  /** La pièce sous le doigt ; à défaut, la plus proche à portée de pouce, si rien ne la cache. */
  trouve(x: number, y: number): Piece | null {
    const de = new Map<T.Object3D, Piece>();
    for (const p of this.pieces) if (p.actif) for (const c of p.cibles) de.set(c, p);
    this.vue.rayon(x, y, this.rc);
    const h = this.rc.intersectObjects([...de.keys(), ...this.ecrans.filter((o) => o.visible)], false)[0];
    if (h && de.has(h.object)) return de.get(h.object)!;
    let m: Piece | null = null,
      d0 = 44;
    for (const p of this.pieces) {
      if (!p.actif) continue;
      const w = p.centre(),
        e = this.vue.ecran(w),
        d = Math.hypot(e.x - x, e.y - y);
      if (e.z > 1 || d >= d0) continue;
      this.vue.rayon(e.x, e.y, this.rc);
      const k = this.rc.intersectObjects(
        this.ecrans.filter((o) => o.visible),
        false,
      )[0];
      if (k && k.distance < w.distanceTo(this.vue.camera.position) - 0.35) continue;
      d0 = d;
      m = p;
    }
    return m;
  }
  private bas(e: PointerEvent) {
    e.preventDefault();
    this.oreilles.contact();
    this.ids.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try {
      this.vue.toile.setPointerCapture(e.pointerId);
    } catch {
      /* pointeur simulé */
    }
    this.x = e.clientX;
    this.y = e.clientY;
    if (this.ids.size === 2) {
      this.rend();
      const [a, b] = [...this.ids.values()] as [{ x: number; y: number }, { x: number; y: number }];
      this.ecart = Math.hypot(a.x - b.x, a.y - b.y);
      this.debut.loin = true;
      return;
    }
    if (this.ids.size > 1) return;
    this.pose = true;
    this.debut = { x: this.x, y: this.y, t: e.timeStamp, loin: false };
    this.tm = e.timeStamp;
    if (this.bloque) return;
    const p = this.trouve(this.x, this.y);
    if (p) {
      this.tient = p;
      p.tenue = true;
      p.touchee?.();
      p.prend(this.touche(this.x, this.y));
    }
  }
  private bouge(e: PointerEvent) {
    const q = this.ids.get(e.pointerId);
    if (!q) {
      // une souris qui passe : le regard de la machine la suit quand même
      this.x = e.clientX;
      this.y = e.clientY;
      return;
    }
    const dx = e.clientX - q.x,
      dy = e.clientY - q.y;
    q.x = e.clientX;
    q.y = e.clientY;
    if (this.ids.size === 2) {
      const [a, b] = [...this.ids.values()] as [{ x: number; y: number }, { x: number; y: number }],
        d = Math.hypot(a.x - b.x, a.y - b.y);
      if (this.ecart > 0 && d > 0) this.vue.pince(d / this.ecart);
      if (d < this.ecart * 0.7) {
        this.ecart = 0;
        this.oreilles.recule();
      } else if (this.ecart) this.ecart = d;
      return;
    }
    this.x = q.x;
    this.y = q.y;
    if (Math.hypot(this.x - this.debut.x, this.y - this.debut.y) > 9) this.debut.loin = true;
    if (this.tient) this.tient.suit(this.touche(this.x, this.y));
    else if (!this.bloque) this.vue.tourne(dx, dy, (e.timeStamp - this.tm) / 1000);
    this.tm = e.timeStamp;
  }
  /** Repose la pièce tenue. */
  rend() {
    const p = this.tient;
    if (p) {
      this.tient = null;
      p.tenue = false;
      p.lache(this.touche(this.x, this.y));
    }
    this.vue.lache();
  }
  private haut(e: PointerEvent) {
    if (!this.ids.delete(e.pointerId)) return;
    const avait = this.tient;
    if (this.ids.size) return;
    this.pose = false;
    this.rend();
    if (e.type === 'pointerup' && !avait && !this.debut.loin && e.timeStamp - this.debut.t < 450 && !this.bloque) {
      this.vue.rayon(this.x, this.y, this.rc);
      const h = this.rc.intersectObjects([...this.curieux, ...this.ecrans.filter((o) => o.visible)], true)[0];
      this.oreilles.tape(this.x, this.y, h?.object ?? null, h?.point ?? null);
    }
  }
  avance(dt: number) {
    for (const p of this.pieces) p.avance(dt);
  }
}
export { TAU };
