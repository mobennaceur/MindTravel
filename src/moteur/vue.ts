/* L'image : rendu WebGL, caméra qui se pose toute seule au bon endroit, et réglage automatique de la finesse. */
import * as T from 'three';
import { clamp, damp, wrapPi } from './calcul.ts';
import { Cadence } from './cadence.ts';
import { suisCamera } from './lumiere.ts';

/** Un point de vue : ce qu'on regarde, la taille à faire tenir dans l'écran, et d'où. Angles en radians. */
export interface Cadre {
  c: [number, number, number];
  /** Largeur et hauteur qui doivent tenir dans l'écran. */
  l: number;
  h: number;
  /** Azimut (0 : devant, positif : vers la droite de la machine) et élévation. */
  az: number;
  el: number;
  /** Liberté autour de cette position. Sans limite d'azimut, on tourne tout autour. */
  daz?: number;
  el0?: number;
  el1?: number;
}
const FOV = 30;
/** Ressort amorti : la vitesse reste continue, même si la cible change en route. */
class Ressort {
  v = 0;
  x: number;
  constructor(x: number) {
    this.x = x;
  }
  vers(but: number, tau: number, dt: number) {
    const w = 2 / Math.max(tau, 1e-4),
      k = w * dt,
      e = 1 / (1 + k + 0.48 * k * k + 0.235 * k * k * k),
      d = this.x - but,
      t = (this.v + w * d) * dt;
    this.v = (this.v - w * t) * e;
    this.x = but + (d + t) * e;
  }
}
export class Vue {
  readonly rendu: T.WebGLRenderer;
  readonly scene = new T.Scene();
  readonly camera = new T.PerspectiveCamera(FOV, 1, 0.1, 120);
  private e = {
    x: new Ressort(0),
    y: new Ressort(1.2),
    z: new Ressort(0),
    a: new Ressort(0),
    b: new Ressort(0.3),
    d: new Ressort(20),
  };
  cadre: Cadre = { c: [0, 1.2, 0], l: 6, h: 6, az: 0, el: 0.3 };
  /** Où l'on veut être : la caméra y glisse. */
  private az = 0;
  private el = 0.3;
  private zoom = 1;
  private tau = 0.5;
  private inertie = 0;
  private secousse = 0;
  private tenue = false;
  t = 0;
  w = 1;
  h = 1;
  readonly cadence: Cadence;
  private canvas: HTMLCanvasElement;
  /** `leger` : 0 d'ordinaire ; 1 puis 2 quand la 3D vient d'être perdue, sans lissage et avec moins de pixels. */
  constructor(canvas: HTMLCanvasElement, leger = 0) {
    this.canvas = canvas;
    this.cadence = new Cadence([1, 0.7, 0.45][leger]);
    this.rendu = new T.WebGLRenderer({
      canvas,
      antialias: !leger,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.rendu.toneMapping = T.ACESFilmicToneMapping;
    this.rendu.toneMappingExposure = 1.15;
    this.rendu.shadowMap.enabled = true;
    this.rendu.shadowMap.type = T.BasicShadowMap; // adoucies dans lumiere.ts
    this.rendu.setClearColor(0x0a0605);
    this.taille();
  }
  taille() {
    // la taille réelle de la toile : au lancement depuis l'icône, iPhone annonce parfois une fenêtre plus courte
    this.w = this.canvas.clientWidth || innerWidth;
    this.h = this.canvas.clientHeight || innerHeight;
    this.rendu.setPixelRatio(Math.min(devicePixelRatio || 1, 2) * this.cadence.finesse);
    this.rendu.setSize(this.w, this.h, false);
    this.camera.aspect = this.w / this.h;
    this.camera.updateProjectionMatrix();
  }
  /** Distance à laquelle le cadre tient dans l'écran, en hauteur comme en largeur. */
  private distance(c: Cadre) {
    const t = Math.tan((FOV * Math.PI) / 360);
    return Math.max(c.h / 2 / t, c.l / 2 / (t * this.camera.aspect));
  }
  va(c: Cadre, tau = 0.55) {
    this.cadre = c;
    this.tau = tau;
    this.zoom = 1;
    this.inertie = 0;
    // par le plus court chemin
    this.az = this.e.a.x + wrapPi(c.az - this.e.a.x);
    this.el = c.el;
  }
  /** Pose la caméra sans mouvement. */
  pose(c: Cadre) {
    this.va(c);
    const [x, y, z] = c.c;
    for (const [r, v] of [
      [this.e.x, x],
      [this.e.y, y],
      [this.e.z, z],
      [this.e.a, this.az],
      [this.e.b, this.el],
      [this.e.d, this.distance(c)],
    ] as const) {
      r.x = v;
      r.v = 0;
    }
  }
  /** Le doigt fait tourner la vue. dx, dy en pixels. */
  tourne(dx: number, dy: number, dt: number) {
    this.tenue = true;
    this.tau = Math.min(this.tau, 0.3);
    const k = 4.2 / Math.min(this.w, this.h);
    this.az -= dx * k;
    this.el += dy * k * 0.7;
    this.inertie = damp(this.inertie, (-dx * k) / Math.max(dt, 0.004), 20, Math.max(dt, 0.004));
    this.borne(true);
  }
  lache() {
    this.tenue = false;
  }
  pince(r: number) {
    this.zoom = clamp(this.zoom / r, 0.72, 1.35);
  }
  get azimut() {
    return this.e.a.x;
  }
  get arrive() {
    return Math.abs(this.e.a.x - this.az) < 0.03 && Math.abs(this.e.d.x - this.distance(this.cadre) * this.zoom) < 0.25;
  }
  private borne(souple = false) {
    const c = this.cadre,
      m = souple ? 0.08 : 0;
    if (c.daz !== undefined) {
      const a = c.az + Math.round((this.az - c.az) / (2 * Math.PI)) * 2 * Math.PI;
      this.az = clamp(this.az, a - c.daz - m, a + c.daz + m);
    }
    this.el = clamp(this.el, (c.el0 ?? 0.08) - m, (c.el1 ?? 1.1) + m);
  }
  /** Réglage du téléphone « Réduire les animations » : l'image ne tremble plus. */
  private calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
  tremble(f: number) {
    if (this.calme) return;
    this.secousse = Math.max(this.secousse, f);
  }
  avance(dt: number) {
    this.t += dt;
    if (!this.tenue) {
      this.az += this.inertie * dt;
      this.inertie = damp(this.inertie, 0, 3.4, dt);
      this.borne();
    }
    // une prise en main rend la caméra vive ; un déplacement automatique reste ample
    const suit = this.tenue || Math.abs(this.inertie) > 0.05 ? 0.09 : this.tau,
      [x, y, z] = this.cadre.c,
      e = this.e;
    e.x.vers(x, this.tau, dt);
    e.y.vers(y, this.tau, dt);
    e.z.vers(z, this.tau, dt);
    e.a.vers(this.az, suit, dt);
    e.b.vers(this.el, suit, dt);
    e.d.vers(this.distance(this.cadre) * this.zoom, this.tau, dt);
    this.secousse = damp(this.secousse, 0, 6, dt);
    const s = this.secousse * this.secousse,
      a = e.a.x + s * 0.012 * Math.sin(this.t * 61),
      b = e.b.x + s * 0.01 * Math.sin(this.t * 53 + 1),
      d = e.d.x,
      cb = Math.cos(b);
    this.camera.position.set(e.x.x + Math.sin(a) * cb * d, e.y.x + Math.sin(b) * d, e.z.x + Math.cos(a) * cb * d);
    this.camera.lookAt(e.x.x, e.y.x, e.z.x);
    this.camera.updateMatrixWorld();
  }
  dessine() {
    suisCamera(this.camera);
    this.rendu.render(this.scene, this.camera);
  }
  private pixel = new Uint8Array(4);
  /** Attend que la puce ait fini tout ce qu'on lui a donné. */
  vide() {
    const gl = this.rendu.getContext();
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, this.pixel);
    if (gl.isContextLost()) throw Error('webgl : contexte perdu');
  }
  /** Mesure une image entière et choisit la finesse de départ : mieux vaut commencer fluide et s'affiner ensuite. */
  etalonne() {
    let d = 0;
    for (let i = 0; i < 2; i++) {
      const t = performance.now();
      this.dessine();
      this.vide();
      d = performance.now() - t;
    }
    this.cadence.commence(d);
    this.taille();
    return d;
  }
  /** Une image de plus : la finesse suit ce que le téléphone peut faire. À appeler avant de dessiner. */
  mesure(ms: number) {
    if (this.cadence.note(ms)) this.taille();
  }
  /** Point du monde → pixels de l'écran. */
  ecran(p: T.Vector3) {
    const q = p.clone().project(this.camera);
    return { x: ((q.x + 1) / 2) * this.w, y: ((1 - q.y) / 2) * this.h, z: q.z };
  }
  rayon(x: number, y: number, r = new T.Raycaster()) {
    r.setFromCamera(new T.Vector2((x / this.w) * 2 - 1, 1 - (y / this.h) * 2), this.camera);
    return r;
  }
  get toile() {
    return this.canvas;
  }
}
