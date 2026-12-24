/* La boucle : une toile, une scène, un doigt. Entre deux scènes, l'image se fond dans la lumière du monde suivant. */
import { signal } from '@preact/signals';
import type { Scene } from './scene.ts';
import { clamp, smooth } from './math.ts';
import { Quality } from './cadence.ts';
import { finesse } from '../art/peinture.ts';

/** On quitte la scène : les textes et les boutons s'effacent avec elle. */
export const depart = signal(false);
export class Moteur {
  c: HTMLCanvasElement;
  g: CanvasRenderingContext2D;
  scene: Scene | null = null;
  dpr = 1;
  w = 0;
  h = 0;
  /** Une fiche est ouverte : la scène attend. */ paused = false;
  occupe = signal(false);
  private voile = 0;
  private sens = 0;
  private teinte = '#0f2230';
  private suite: (() => void) | null = null;
  private last = 0;
  /** Part de la finesse pleine : elle baisse seulement si cela rend le mouvement plus fluide. */ cadence =
    new Quality();
  private stale = true;
  marges = { h: 0, b: 0 };
  constructor(c: HTMLCanvasElement) {
    this.c = c;
    const g = c.getContext('2d', { alpha: false });
    if (!g) throw new Error('canvas 2d');
    this.g = g;
    const size = () => this.fit();
    new ResizeObserver(size).observe(c);
    addEventListener('resize', size);
    let id = -1;
    const at = (e: PointerEvent): [number, number] => {
      const r = c.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top];
    };
    c.addEventListener('pointerdown', (e) => {
      if (id >= 0 || this.sens || this.paused) return;
      id = e.pointerId;
      try {
        c.setPointerCapture(id);
      } catch {
        /* doigt simulé */
      }
      this.scene?.pointer('down', ...at(e));
    });
    c.addEventListener('pointermove', (e) => {
      if (e.pointerId === id) this.scene?.pointer('move', ...at(e));
    });
    const up = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      id = -1;
      this.scene?.pointer('up', ...at(e));
    };
    c.addEventListener('pointerup', up);
    c.addEventListener('pointercancel', up);
    this.fit();
    const loop = (now: number) => {
      requestAnimationFrame(loop);
      const raw = (now - this.last) / 1000,
        dt = clamp(raw, 0, 0.05);
      this.last = now;
      if (document.hidden) return;
      if (this.paused && !this.sens) {
        if (this.stale) this.draw();
        return;
      }
      if (raw < 0.25 && this.cadence.tick(raw)) this.fit(true);
      this.step(dt);
      this.draw();
    };
    requestAnimationFrame(loop);
  }
  fit(force = false) {
    const w = this.c.clientWidth,
      h = this.c.clientHeight,
      plein = Math.min(3, devicePixelRatio || 1),
      d = Math.max(1, plein * this.cadence.k);
    if (!w || !h || (!force && w === this.w && h === this.h && d === this.dpr)) return;
    this.w = w;
    this.h = h;
    this.dpr = d;
    finesse(Math.min(2, plein));
    this.c.width = Math.round(w * d);
    this.c.height = Math.round(h * d);
    const s = getComputedStyle(document.documentElement),
      n = (k: string) => parseFloat(s.getPropertyValue(k)) || 0;
    this.marges = { h: n('--sh'), b: n('--sb') };
    this.scene?.layout(w, h, this.marges.h, this.marges.b);
    this.stale = true;
  }
  step(dt: number) {
    if (this.sens) {
      this.voile = clamp(this.voile + (dt * this.sens) / (this.plonge ? 0.8 : 0.34));
      if (this.voile >= 1 && this.sens > 0) {
        depart.value = false;
        this.suite?.();
        this.suite = null;
        this.sens = -1;
      } else if (this.voile <= 0) {
        this.sens = 0;
        this.occupe.value = false;
      }
    }
    this.scene?.tick(dt);
  }
  draw() {
    const g = this.g;
    this.stale = false;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    if (this.voile > 0) {
      // on avance dans l'image qui s'en va, et la suivante se pose
      const f = this.plonge,
        x = f?.x ?? this.w / 2,
        y = f?.y ?? this.h / 2,
        k = f ? 1 + this.voile ** 2 * f.k : 1 + this.voile * (this.sens > 0 ? 0.16 : 0.07);
      g.translate(x, y);
      g.scale(k, k);
      g.translate(-x, -y);
    }
    this.scene?.draw(g);
    this.scene?.drawGeste(g);
    if (this.voile > 0) {
      g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      g.globalAlpha = this.plonge ? smooth(0.45, 1, this.voile) : this.voile;
      g.fillStyle = this.teinte;
      g.fillRect(0, 0, this.w, this.h);
      g.globalAlpha = 1;
    }
  }
  private get plonge() {
    return this.sens > 0 ? (this.scene?.foyer ?? null) : null;
  }
  pose(s: Scene) {
    this.scene?.leave();
    this.scene = s;
    s.layout(this.w, this.h, this.marges.h, this.marges.b);
  }
  /** Change de scène dans un fondu. */
  va(f: () => Scene, teinte = '#0f2230', apres?: () => void) {
    if (this.sens > 0) return;
    this.teinte = teinte;
    this.occupe.value = true;
    depart.value = true;
    this.sens = 1;
    this.suite = () => {
      this.pose(f());
      apres?.();
    };
  }
}
