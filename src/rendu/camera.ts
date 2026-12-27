/* La caméra : elle glisse, zoome, et ne montre jamais le bord du monde. */
import { px, py, U1, V0, V1 } from '../monde/carte.ts';

const X1 = U1 * 72,
  Y0 = V0 * 48,
  Y1 = V1 * 48,
  borne = (v: number, a: number, b: number) => (a > b ? (a + b) / 2 : Math.min(b, Math.max(a, v)));
export class Camera {
  /** Centre, en pixels de l'image du sol. */
  x = px(33, 33);
  y = py(33, 33, 0);
  /** Pixels d'écran par pixel d'image. */
  z = 0.39;
  w = 1;
  h = 1;
  private vx = 0;
  private vy = 0;
  private but: { x: number; y: number; z: number; x0: number; y0: number; z0: number; t: number; d: number } | null =
    null;
  tenue = false;
  secousse = 0;
  dx = 0;
  dy = 0;
  taille(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.serre();
  }
  get zmin() {
    return Math.max(this.w / (X1 * 2 - 8), this.h / (Y1 - Y0 - 8), 0.25);
  }
  get zmax() {
    return Math.max(0.78, this.zmin * 1.6);
  }
  private serre() {
    this.z = borne(this.z, this.zmin, this.zmax);
    const a = this.w / 2 / this.z,
      b = this.h / 2 / this.z;
    this.x = borne(this.x, -X1 + a, X1 - a);
    this.y = borne(this.y, Y0 + b, Y1 - b);
  }
  glisse(dx: number, dy: number, dt = 0) {
    this.but = null;
    this.x -= dx / this.z;
    this.y -= dy / this.z;
    if (dt > 0) {
      const k = 0.5;
      this.vx = this.vx * k + (-dx / this.z / dt) * (1 - k);
      this.vy = this.vy * k + (-dy / this.z / dt) * (1 - k);
    }
    this.serre();
  }
  stoppe() {
    this.vx = this.vy = 0;
    this.but = null;
  }
  /** Zoome autour d'un point de l'écran. */
  zoome(f: number, sx: number, sy: number) {
    this.but = null;
    const [a, b] = this.monde(sx, sy);
    this.z = borne(this.z * f, this.zmin, this.zmax);
    this.x = a - (sx - this.w / 2) / this.z;
    this.y = b - (sy - this.h / 2) / this.z;
    this.serre();
  }
  /** De l'écran à l'image du sol. */
  monde(sx: number, sy: number): [number, number] {
    return [this.x + (sx - this.w / 2) / this.z, this.y + (sy - this.h / 2) / this.z];
  }
  ecran(X: number, Y: number): [number, number] {
    return [(X - this.x) * this.z + this.w / 2, (Y - this.y) * this.z + this.h / 2];
  }
  /** Va regarder une case. `bas` décale le sujet vers le haut de l'écran, pour laisser la place à une feuille. */
  va(x: number, y: number, z = this.z, d = 0.7, bas = 0) {
    z = borne(z, this.zmin, this.zmax);
    this.vx = this.vy = 0;
    this.but = { x: px(x, y), y: py(x, y) + bas / z, z, x0: this.x, y0: this.y, z0: this.z, t: 0, d };
  }
  get enRoute() {
    return !!this.but;
  }
  avance(dt: number) {
    const b = this.but;
    if (b) {
      b.t = Math.min(1, b.t + dt / b.d);
      const k = b.t < 0.5 ? 4 * b.t ** 3 : 1 - (-2 * b.t + 2) ** 3 / 2;
      this.x = b.x0 + (b.x - b.x0) * k;
      this.y = b.y0 + (b.y - b.y0) * k;
      this.z = b.z0 + (b.z - b.z0) * k;
      if (b.t >= 1) this.but = null;
      this.serre();
    } else if (!this.tenue && (this.vx || this.vy)) {
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      const f = Math.exp(-dt * 5);
      this.vx *= f;
      this.vy *= f;
      if (Math.hypot(this.vx, this.vy) < 6) this.vx = this.vy = 0;
      this.serre();
    }
    this.secousse = Math.max(0, this.secousse - dt * 2.2);
    const s = this.secousse ** 2 * 9;
    this.dx = s ? Math.sin(performance.now() * 0.071) * s : 0;
    this.dy = s ? Math.cos(performance.now() * 0.093) * s : 0;
  }
}
