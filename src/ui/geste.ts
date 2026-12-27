/* Le doigt sur la carte : toucher, glisser, pincer. Un geste commencé sur le blé, le canal ou le bâtiment à poser leur appartient ;
   ailleurs, il fait glisser la carte. */
import type { Camera } from '../rendu/camera.ts';

export type Ecoute = {
  /** À qui est ce geste ? null : à la carte. */
  debut(x: number, y: number): string | null;
  suit(qui: string, x: number, y: number): void;
  fin(qui: string): void;
  touche(x: number, y: number): void;
  premier?(): void;
};
export class Geste {
  private doigts = new Map<number, { x: number; y: number; x0: number; y0: number; t: number }>();
  private qui: string | null = null;
  private bouge = false;
  private ecart = 0;
  private dernier = 0;
  actif = true;
  constructor(
    private toile: HTMLElement,
    private cam: Camera,
    private e: Ecoute,
  ) {
    toile.addEventListener('pointerdown', (v) => this.pose(v));
    toile.addEventListener('pointermove', (v) => this.va(v));
    for (const t of ['pointerup', 'pointercancel'] as const)
      toile.addEventListener(t, (v) => this.leve(v, t === 'pointercancel'));
    for (const t of ['touchstart', 'touchmove', 'gesturestart', 'contextmenu'] as const)
      toile.addEventListener(t, (v) => v.preventDefault(), { passive: false });
    toile.addEventListener(
      'wheel',
      (v) => {
        v.preventDefault();
        if (!this.actif) return;
        if (v.ctrlKey || Math.abs(v.deltaY) > 40 || !v.deltaX)
          this.cam.zoome(Math.exp(-v.deltaY * 0.0016), v.clientX, v.clientY);
        else this.cam.glisse(-v.deltaX, -v.deltaY);
      },
      { passive: false },
    );
    addEventListener('blur', () => this.lache());
  }
  private pose(v: PointerEvent) {
    this.e.premier?.();
    if (!this.actif || v.button > 0) return;
    // un premier doigt veut dire qu'il n'y en avait plus : ceux que l'on croyait tenir sont partis sans le dire
    if (v.isPrimary) this.doigts.clear();
    try {
      this.toile.setPointerCapture(v.pointerId);
    } catch {
      /* doigt déjà levé */
    }
    this.doigts.set(v.pointerId, { x: v.clientX, y: v.clientY, x0: v.clientX, y0: v.clientY, t: performance.now() });
    if (this.doigts.size === 1) {
      this.bouge = false;
      this.cam.stoppe();
      this.cam.tenue = true;
      this.dernier = performance.now();
      this.qui = this.e.debut(v.clientX, v.clientY);
    } else {
      if (this.qui) this.e.fin(this.qui);
      this.qui = null;
      this.bouge = true;
      this.ecart = this.mesure();
    }
  }
  private mesure() {
    const [a, b] = [...this.doigts.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  }
  private va(v: PointerEvent) {
    const d = this.doigts.get(v.pointerId);
    if (!d) return;
    const dx = v.clientX - d.x,
      dy = v.clientY - d.y;
    if (this.doigts.size > 1) {
      d.x = v.clientX;
      d.y = v.clientY;
      const e = this.mesure(),
        [a, b] = [...this.doigts.values()];
      if (this.ecart > 8 && e > 8) this.cam.zoome(e / this.ecart, (a!.x + b!.x) / 2, (a!.y + b!.y) / 2);
      this.ecart = e;
      this.cam.glisse(dx / 2, dy / 2);
      return;
    }
    if (!this.bouge && Math.hypot(v.clientX - d.x0, v.clientY - d.y0) > 7) this.bouge = true;
    if (this.qui) {
      d.x = v.clientX;
      d.y = v.clientY;
      // un doigt rapide saute des cases : on repasse par toutes les positions qu'il a prises
      const l = v.getCoalescedEvents?.() ?? [];
      for (const q of l.length ? l : [v]) this.e.suit(this.qui, q.clientX, q.clientY);
      return;
    }
    if (!this.bouge) return;
    const t = performance.now();
    d.x = v.clientX;
    d.y = v.clientY;
    this.cam.glisse(dx, dy, Math.max(0.004, (t - this.dernier) / 1000));
    this.dernier = t;
  }
  private leve(v: PointerEvent, repris: boolean) {
    const d = this.doigts.get(v.pointerId);
    if (!d) return;
    this.doigts.delete(v.pointerId);
    if (this.doigts.size) {
      this.ecart = this.mesure();
      return;
    }
    this.cam.tenue = false;
    if (performance.now() - this.dernier > 90) this.cam.stoppe();
    const q = this.qui;
    this.qui = null;
    if (q) this.e.fin(q);
    if (!this.bouge && performance.now() - d.t < 600 && (!repris || performance.now() - d.t < 350))
      this.e.touche(v.clientX, v.clientY);
  }
  private lache() {
    this.doigts.clear();
    this.cam.tenue = false;
    if (this.qui) this.e.fin(this.qui);
    this.qui = null;
  }
}
