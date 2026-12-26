/* L'image : rendu WebGL, soleil et ombres qui suivent l'action, caméra qui accompagne sans secouer, finesse réglée toute seule. */
import * as T from 'three';
import { Cadence } from './cadence.ts';
import { borne, suit } from './calcul.ts';
import { lumiere } from './matiere.ts';

const FOV = 32;
export class Vue {
  readonly rendu: T.WebGLRenderer;
  readonly camera = new T.PerspectiveCamera(FOV, 0.46, 2, 160);
  readonly soleil = new T.DirectionalLight(0xffffff, 1);
  readonly cadence: Cadence;
  w = 1;
  h = 1;
  /** Ce que la caméra regarde, la largeur visible en mètres, son inclinaison et son tour (radians). */
  readonly but = new T.Vector3();
  largeur = 9;
  incline = 0.95;
  tour = 0;
  private c = { x: 0, y: 0, z: 0, l: 9, i: 0.95, a: 0 };
  private choc = 0;
  private t = 0;
  private ombre: number;
  /** `leger` : 0 d'ordinaire ; 1 puis 2 quand la 3D vient d'être perdue. */
  constructor(
    private canvas: HTMLCanvasElement,
    leger = 0,
  ) {
    this.cadence = new Cadence([1, 0.7, 0.5][leger]);
    this.rendu = new T.WebGLRenderer({
      canvas,
      antialias: !leger,
      powerPreference: 'high-performance',
      alpha: false,
      stencil: false,
    });
    this.rendu.shadowMap.enabled = true;
    this.rendu.shadowMap.type = T.BasicShadowMap; // adoucies dans matiere.ts
    this.ombre = leger ? 1024 : 2048;
    const s = this.soleil;
    s.castShadow = true;
    s.shadow.mapSize.set(this.ombre, this.ombre);
    s.shadow.bias = -0.0004;
    s.shadow.normalBias = 0.045;
    Object.assign(s.shadow.camera, { near: 1, far: 70 });
    this.taille();
  }
  taille() {
    this.w = Math.max(1, this.canvas.clientWidth || innerWidth);
    this.h = Math.max(1, this.canvas.clientHeight || innerHeight);
    const dpr = Math.min(devicePixelRatio || 1, 3),
      // au-delà de cinq millions de points par image, l'œil ne voit plus la différence et le téléphone chauffe
      plein = Math.min(dpr, Math.sqrt(4.6e6 / (this.w * this.h)));
    this.rendu.setPixelRatio(plein * this.cadence.finesse);
    this.rendu.setSize(this.w, this.h, false);
    this.camera.aspect = this.w / this.h;
    this.camera.updateProjectionMatrix();
  }
  mesure(ms: number) {
    if (this.cadence.note(ms)) this.taille();
  }
  secoue(force: number) {
    this.choc = Math.min(1, this.choc + force);
  }
  /** Se place tout de suite, sans glisser. */
  saute() {
    Object.assign(this.c, {
      x: this.but.x,
      y: this.but.y,
      z: this.but.z,
      l: this.largeur,
      i: this.incline,
      a: this.tour,
    });
  }
  suis(dt: number, vite = 5) {
    const c = this.c,
      b = this.but;
    this.t += dt;
    c.x = suit(c.x, b.x, vite, dt);
    c.y = suit(c.y, b.y, vite, dt);
    c.z = suit(c.z, b.z, vite, dt);
    c.l = suit(c.l, this.largeur, vite * 0.55, dt);
    c.i = suit(c.i, this.incline, vite * 0.55, dt);
    c.a = suit(c.a, this.tour, vite * 0.55, dt);
    this.choc = Math.max(0, this.choc - dt * 2.2);
    const k = this.choc * this.choc * 0.5,
      sx = Math.sin(this.t * 71) * k,
      sy = Math.sin(this.t * 83 + 1) * k,
      // en hauteur on garde la largeur ; couché, on garde assez de profondeur
      l = c.l / Math.min(Math.max(this.camera.aspect, 0.44), 0.8),
      d = l / 2 / Math.tan((FOV * Math.PI) / 360);
    this.camera.position.set(
      c.x + Math.sin(c.a) * Math.cos(c.i) * d + sx,
      c.y + Math.sin(c.i) * d + sy,
      c.z + Math.cos(c.a) * Math.cos(c.i) * d,
    );
    this.camera.lookAt(c.x + sx * 0.6, c.y + sy * 0.6, c.z);
    this.camera.near = Math.max(1, d - 26);
    this.camera.far = d + 70;
    this.camera.updateProjectionMatrix();
    this.eclaire(l * 0.62 + 3);
  }
  /** La largeur à demander pour voir `h` mètres de haut. */
  pourHauteur(h: number) {
    return h * Math.min(Math.max(this.camera.aspect, 0.44), 0.8);
  }
  /** L'ombre couvre ce qui se voit ; elle avance par pas d'un point pour ne pas scintiller. */
  private eclaire(r: number) {
    const s = this.soleil,
      o = s.shadow.camera,
      R = borne(r, 7, 30);
    if (Math.abs(o.right - R) > R * 0.06) {
      Object.assign(o, { left: -R, right: R, top: R, bottom: -R });
      o.updateProjectionMatrix();
    }
    const p = (o.right * 2) / this.ombre,
      q = new T.Vector3(this.c.x, 0, this.c.z - 1).applyQuaternion(new T.Quaternion().copy(s.quaternion).invert());
    q.set(Math.round(q.x / p) * p, Math.round(q.y / p) * p, q.z).applyQuaternion(s.quaternion);
    s.target.position.copy(q);
    s.position.copy(lumiere.soleil.value).multiplyScalar(34).add(q);
    s.target.updateMatrixWorld();
    s.updateMatrixWorld();
  }
  /** Où un point du monde se voit, en points d'écran. */
  ecran(p: T.Vector3) {
    const v = p.clone().project(this.camera);
    return { x: (v.x * 0.5 + 0.5) * this.w, y: (0.5 - v.y * 0.5) * this.h, devant: v.z < 1 };
  }
}
