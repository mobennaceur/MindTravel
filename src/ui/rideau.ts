/* Le passage d'un écran à l'autre : des tesselles recouvrent tout depuis le doigt, puis s'envolent. */
const C = ['#17c3b2', '#ff8a1c', '#ffd23f', '#e8423a', '#2f6fe8', '#fff1d0', '#472a86'];
export class Rideau {
  readonly c = document.createElement('canvas');
  private x = 0.5;
  private y = 0.6;
  private anim = 0;
  /** Nombre de passages : les essais attendent le leur. */
  fois = 0;
  constructor() {
    this.c.className = 'rideau';
    this.c.hidden = true;
    addEventListener(
      'pointerdown',
      (e) => {
        this.x = e.clientX / innerWidth;
        this.y = e.clientY / innerHeight;
      },
      { capture: true, passive: true },
    );
  }
  /** `sens` 1 : recouvre ; -1 : découvre. */
  private joue(sens: 1 | -1, d: number) {
    cancelAnimationFrame(this.anim);
    const c = this.c,
      k = Math.min(2, devicePixelRatio || 1),
      w = innerWidth,
      h = innerHeight,
      t = Math.max(w, h) / 15,
      nx = Math.ceil(w / t) + 1,
      ny = Math.ceil(h / t) + 1;
    c.width = w * k;
    c.height = h * k;
    c.hidden = false;
    const g = c.getContext('2d')!,
      m = Math.hypot(Math.max(this.x, 1 - this.x) * w, Math.max(this.y, 1 - this.y) * h),
      t0 = performance.now();
    return new Promise<void>((fin) => {
      const secours = setTimeout(() => {
        c.hidden = sens < 0;
        fin();
      }, d + 500);
      const im = () => {
        const u = (performance.now() - t0) / d;
        g.setTransform(k, 0, 0, k, 0, 0);
        g.clearRect(0, 0, w, h);
        for (let j = 0; j < ny; j++)
          for (let i = 0; i < nx; i++) {
            const X = (i + 0.5) * t,
              Y = (j + 0.5) * t,
              r = Math.hypot(X - this.x * w, Y - this.y * h) / m,
              v = Math.min(1, Math.max(0, (u - r * 0.62) / 0.38)),
              e = sens > 0 ? 1 - (1 - v) ** 3 : 1 - v * v;
            if (e <= 0.01) continue;
            g.save();
            g.translate(X, Y);
            g.rotate((1 - e) * 1.6 * sens);
            g.scale(e, e);
            const q = (i * 7 + j * 13 + ((i * j) % 5)) % C.length;
            g.fillStyle = '#24103d';
            g.fillRect(-t / 2 - 0.7, -t / 2 - 0.7, t + 1.4, t + 1.4);
            g.fillStyle = C[q];
            g.fillRect(-t / 2 + 1.6, -t / 2 + 1.6, t - 3.2, t - 3.2);
            g.fillStyle = 'rgba(255,255,255,.28)';
            g.fillRect(-t / 2 + 1.6, -t / 2 + 1.6, t - 3.2, 2.6);
            g.fillStyle = 'rgba(30,8,50,.2)';
            g.fillRect(-t / 2 + 1.6, t / 2 - 5, t - 3.2, 3.4);
            g.restore();
          }
        if (u < 1) this.anim = requestAnimationFrame(im);
        else {
          clearTimeout(secours);
          c.hidden = sens < 0;
          fin();
        }
      };
      im();
    });
  }
  ferme() {
    this.fois++;
    return this.joue(1, 420);
  }
  ouvre() {
    return this.joue(-1, 460);
  }
}
