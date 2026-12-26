/* Le doigt : un manche qui naît sous le pouce, n'importe où. Le clavier marche aussi, pour essayer sur un ordinateur. */
import { borne } from './calcul.ts';

const COURSE = 52;
export class Doigt {
  /** Direction voulue, de longueur 0 à 1. */
  x = 0;
  z = 0;
  /** Un doigt est posé. */
  tenu = false;
  actif = false;
  private id = -1;
  private ox = 0;
  private oy = 0;
  private touches = new Set<string>();
  private el: HTMLElement;
  private bout: HTMLElement;
  /** Appelé au premier contact : le son en a besoin. */
  premier?: () => void;
  coup?: () => void;
  constructor(
    private toile: HTMLElement,
    boite: HTMLElement,
  ) {
    this.el = document.createElement('div');
    this.el.className = 'manche';
    this.bout = document.createElement('i');
    this.el.append(this.bout);
    this.el.hidden = true;
    boite.append(this.el);
    toile.addEventListener('pointerdown', (e) => {
      this.pose(e);
      this.premier?.();
    });
    toile.addEventListener('pointermove', (e) => e.pointerId === this.id && this.bouge(e.clientX, e.clientY));
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
      toile.addEventListener(t, (e) => e.pointerId === this.id && this.leve());
    for (const t of ['touchstart', 'touchmove', 'gesturestart', 'contextmenu'] as const)
      toile.addEventListener(t, (e) => e.preventDefault(), { passive: false });
    addEventListener('keydown', (e) => {
      if (e.repeat) return;
      if (e.code === 'Space') this.coup?.();
      this.touches.add(e.code);
      this.clavier();
    });
    addEventListener('keyup', (e) => {
      this.touches.delete(e.code);
      this.clavier();
    });
    addEventListener('blur', () => {
      this.touches.clear();
      this.leve();
    });
  }
  private pose(e: PointerEvent) {
    // un premier doigt veut dire qu'il n'y en avait plus : celui que l'on croyait tenir est parti sans le dire
    if (!this.actif || (this.id >= 0 && !e.isPrimary)) return;
    this.id = e.pointerId;
    try {
      this.toile.setPointerCapture(e.pointerId);
    } catch {
      /* doigt déjà levé */
    }
    this.ox = e.clientX;
    this.oy = e.clientY;
    this.tenu = true;
    this.bouge(e.clientX, e.clientY);
    this.el.hidden = false;
  }
  private clavier() {
    if (!this.actif || this.id >= 0) return;
    const t = (...c: string[]) => (c.some((k) => this.touches.has(k)) ? 1 : 0),
      x = t('ArrowRight', 'KeyD') - t('ArrowLeft', 'KeyA', 'KeyQ'),
      z = t('ArrowDown', 'KeyS') - t('ArrowUp', 'KeyW', 'KeyZ'),
      n = Math.hypot(x, z) || 1;
    this.x = x / n;
    this.z = z / n;
    this.tenu = !!(x || z);
  }
  private bouge(x: number, y: number) {
    let dx = x - this.ox,
      dy = y - this.oy;
    const n = Math.hypot(dx, dy);
    if (n > COURSE) {
      // le manche suit le pouce : on ne sort jamais du cercle
      const k = (n - COURSE) / n;
      this.ox += dx * k;
      this.oy += dy * k;
      dx -= dx * k;
      dy -= dy * k;
    }
    const m = Math.min(n, COURSE),
      v = m < 6 ? 0 : borne((m - 6) / 22, 0, 1);
    this.x = n ? (dx / m) * v : 0;
    this.z = n ? (dy / m) * v : 0;
    this.el.style.transform = `translate(${this.ox}px, ${this.oy}px)`;
    this.bout.style.transform = `translate(${dx}px, ${dy}px)`;
  }
  leve() {
    this.id = -1;
    this.x = this.z = 0;
    this.tenu = false;
    this.el.hidden = true;
  }
  arrete() {
    this.actif = false;
    this.leve();
  }
}
