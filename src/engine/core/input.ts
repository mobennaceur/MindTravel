/* Entrées : joystick flottant sous le pouce, caméra au doigt, toucher, pincement, clavier pour l'ordinateur. */
import { signal } from '@preact/signals';
import { settings } from '../game/state.ts';
import type { Engine } from './engine.ts';
import { clamp } from './math.ts';

export const stick = signal<{ x: number; y: number; dx: number; dy: number } | null>(null);
interface P {
  id: number;
  x: number;
  y: number;
  x0: number;
  y0: number;
  t: number;
  role: 'stick' | 'look' | 'own';
  moved: number;
}
export class Input {
  private g: Engine;
  mx = 0;
  my = 0;
  lookX = 0;
  lookY = 0;
  zoom = 1;
  keys = new Set<string>();
  private ps = new Map<number, P>();
  private pinch = 0;
  /** Coupe la marche et la caméra (dialogue, écran ouvert). */ locked = false;
  act: () => void = () => {};
  used = 0;
  constructor(g: Engine) {
    this.g = g;
    const c = g.canvas,
      o = { passive: false } as const;
    c.addEventListener('pointerdown', (e) => this.down(e), o);
    c.addEventListener('pointermove', (e) => this.move(e), o);
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
      c.addEventListener(n, (e) => this.up(e), o);
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    for (const n of ['touchstart', 'touchmove', 'gesturestart', 'dblclick'] as const)
      c.addEventListener(n, (e) => e.preventDefault(), o);
    c.addEventListener(
      'wheel',
      (e) => {
        this.zoom *= 1 + Math.sign(e.deltaY) * 0.08;
      },
      { passive: true },
    );
    addEventListener('keydown', (e) => {
      if (/INPUT|TEXTAREA/.test((e.target as HTMLElement)?.tagName ?? '')) return;
      if (!e.repeat && (e.code === 'KeyE' || e.code === 'Enter' || e.code === 'Space')) this.act();
      this.keys.add(e.code);
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.reset());
  }
  reset() {
    this.keys.clear();
    this.ps.clear();
    this.mx = this.my = 0;
    stick.value = null;
  }
  private down(e: PointerEvent) {
    e.preventDefault();
    const s = this.g.stage;
    if (!s) return;
    try {
      this.g.canvas.setPointerCapture(e.pointerId);
    } catch {
      /* pointeur déjà relâché */
    }
    const x = e.clientX,
      y = e.clientY,
      L = settings.value.lefty,
      left = L ? x > this.g.w * 0.45 : x < this.g.w * 0.55;
    let role: P['role'] = 'look';
    if (s.down?.(x, y, e.pointerId)) role = 'own';
    else if (
      !this.locked &&
      s.walk &&
      !settings.value.simple &&
      left &&
      y > this.g.h * 0.42 &&
      ![...this.ps.values()].some((p) => p.role === 'stick')
    )
      role = 'stick';
    this.ps.set(e.pointerId, { id: e.pointerId, x, y, x0: x, y0: y, t: performance.now(), role, moved: 0 });
    if (role === 'stick') stick.value = { x, y, dx: 0, dy: 0 };
    this.pinch = 0;
  }
  private move(e: PointerEvent) {
    const p = this.ps.get(e.pointerId);
    if (!p) return;
    e.preventDefault();
    const dx = e.clientX - p.x,
      dy = e.clientY - p.y;
    p.x = e.clientX;
    p.y = e.clientY;
    p.moved += Math.abs(dx) + Math.abs(dy);
    const s = this.g.stage;
    if (!s) return;
    if (p.role === 'stick') {
      const R = 58;
      let ax = p.x - p.x0,
        ay = p.y - p.y0;
      const l = Math.hypot(ax, ay);
      if (l > R * 1.7) {
        const k = (l - R * 1.7) / l;
        p.x0 += ax * k;
        p.y0 += ay * k;
        ax = p.x - p.x0;
        ay = p.y - p.y0;
      }
      const m = Math.hypot(ax, ay),
        q = m < 7 ? 0 : clamp((m - 7) / (R - 7)) / m;
      this.mx = ax * q;
      this.my = ay * q;
      const v = Math.min(1, R / Math.max(m, 1));
      stick.value = { x: p.x0, y: p.y0, dx: ax * v, dy: ay * v };
    } else if (p.role === 'own') s.drag?.(p.x, p.y, dx, dy, p.id);
    else {
      const L = [...this.ps.values()].filter((q) => q.role === 'look');
      if (L.length === 2) {
        const d = Math.hypot(L[0]!.x - L[1]!.x, L[0]!.y - L[1]!.y);
        if (this.pinch) {
          const k = this.pinch / d;
          this.zoom *= k;
          s.pinch?.(k);
        }
        this.pinch = d;
      } else if (!this.locked) {
        this.lookX += dx;
        this.lookY += dy;
      }
      if (this.locked || !s.walk) s.drag?.(p.x, p.y, dx, dy, p.id);
    }
  }
  private up(e: PointerEvent) {
    const p = this.ps.get(e.pointerId);
    if (!p) return;
    this.ps.delete(e.pointerId);
    this.pinch = 0;
    const s = this.g.stage;
    if (p.role === 'stick') {
      this.mx = this.my = 0;
      stick.value = null;
    }
    if (p.role === 'own') s?.up?.(p.x, p.y, p.id);
    if (e.type === 'pointerup' && p.role !== 'own' && p.moved < 12 && performance.now() - p.t < 350) s?.tap?.(p.x, p.y);
  }
  /** Direction de marche demandée, clavier compris (touches physiques : ZQSD et WASD). */
  dir() {
    let x = this.mx,
      y = this.my;
    const k = this.keys;
    if (k.size) {
      x += (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
      y += (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0) - (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0);
      if (k.has('ShiftLeft')) {
        x *= 0.45;
        y *= 0.45;
      }
    }
    const l = Math.hypot(x, y);
    return l > 1 ? { x: x / l, y: y / l } : { x, y };
  }
}
