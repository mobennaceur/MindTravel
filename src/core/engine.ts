/* Boucle du jeu : une scène à la fois, un doigt à la fois, une résolution qui s'adapte à l'appareil, une reprise propre après une perte du contexte graphique. */
import { NoToneMapping, type PerspectiveCamera, type Scene, WebGLRenderer } from 'three';
import { regler } from './ombres.ts';
import { Quality } from './quality.ts';

/** Une scène : tout ce qui se montre et se touche à un instant donné. Les positions du doigt sont en pixels de page. */
export interface Stage {
  scene: Scene;
  camera: PerspectiveCamera;
  update(dt: number): void;
  resize(w: number, h: number): void;
  down?(x: number, y: number): void;
  move?(x: number, y: number): void;
  up?(x: number, y: number): void;
  /** Dessins préparatoires, avant l'image. */ before?(r: WebGLRenderer): void;
  dispose(): void;
}
export class Engine {
  r: WebGLRenderer;
  canvas: HTMLCanvasElement;
  w = 1;
  h = 1;
  stage: Stage | null = null;
  time = 0;
  lost = false;
  /** Une fiche est ouverte par-dessus : le jeu attend, l'image reste. */ paused = false;
  private stale = false;
  onFrame: ((dt: number) => void)[] = [];
  /** Version allégée, sans anticrénelage ni pleine densité : pour un appareil qui vient de perdre la 3D. */
  readonly light: boolean;
  /** Appelé quand la 3D perdue ne revient pas. */
  stuck: (() => void) | null = null;
  private last = 0;
  private quality = new Quality();
  private timer: ReturnType<typeof setTimeout> | undefined;
  private finger: number | null = null;
  constructor(canvas: HTMLCanvasElement, light = false) {
    this.canvas = canvas;
    this.light = light;
    this.r = new WebGLRenderer({ canvas, antialias: !light, powerPreference: 'high-performance', stencil: false });
    regler(this.r);
    this.r.toneMapping = NoToneMapping;
    this.fit();
    addEventListener('resize', () => this.fit());
    if (typeof ResizeObserver !== 'undefined')
      new ResizeObserver(() => {
        if (canvas.clientWidth !== this.w || canvas.clientHeight !== this.h) this.fit();
      }).observe(canvas);
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.lost = true;
      this.watch();
    });
    canvas.addEventListener('webglcontextrestored', () => {
      clearTimeout(this.timer);
      this.lost = false;
      this.fit();
    });
    this.touch();
  }
  /** Un seul doigt compte : les autres sont ignorés, un enfant pose souvent toute la main. */
  private touch() {
    const c = this.canvas,
      end = (e: PointerEvent) => {
        if (e.pointerId !== this.finger) return;
        this.finger = null;
        this.stage?.up?.(e.clientX, e.clientY);
      };
    c.addEventListener('pointerdown', (e) => {
      if (this.finger !== null) return;
      this.finger = e.pointerId;
      try {
        c.setPointerCapture(e.pointerId);
      } catch {
        /* pointeur déjà relâché */
      }
      this.stage?.down?.(e.clientX, e.clientY);
    });
    c.addEventListener('pointermove', (e) => {
      if (e.pointerId === this.finger) this.stage?.move?.(e.clientX, e.clientY);
    });
    c.addEventListener('pointerup', end);
    c.addEventListener('pointercancel', end);
    c.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  /** Quatre secondes sans retour, écran allumé : elle ne reviendra pas d'elle-même. */
  private watch() {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      if (!this.lost) return;
      if (document.hidden) document.addEventListener('visibilitychange', () => this.watch(), { once: true });
      else this.stuck?.();
    }, 4000);
  }
  /** Densité de rendu : jamais plus de 2 pixels par point, moins si l'appareil peine. */
  get dpr() {
    return Math.max(0.75, Math.min(devicePixelRatio || 1, this.light ? 1.25 : 2) * this.quality.k);
  }
  /** On mesure la toile elle-même : une application installée ne reçoit pas toujours tout de suite la vraie hauteur de l'écran. */
  fit() {
    this.w = this.canvas.clientWidth || innerWidth;
    this.h = this.canvas.clientHeight || innerHeight;
    this.r.setPixelRatio(this.dpr);
    this.r.setSize(this.w, this.h, false);
    this.stage?.resize(this.w, this.h);
    this.stale = true;
  }
  show(s: Stage) {
    const old = this.stage;
    this.finger = null;
    this.stage = s;
    s.resize(this.w, this.h);
    s.update(1 / 60);
    old?.dispose();
  }
  start() {
    this.last = performance.now();
    const f = (now: number) => {
      requestAnimationFrame(f);
      const dt = Math.min(0.066, (now - this.last) / 1000);
      this.last = now;
      if (this.lost || document.hidden) return;
      if (this.paused) {
        if (this.stale) this.draw(); // changer de taille efface l'image
        this.stale = false;
        return;
      }
      this.step(dt);
      this.draw();
      if (this.quality.tick(dt)) this.fit();
    };
    requestAnimationFrame(f);
  }
  step(dt: number) {
    this.time += dt;
    for (const f of this.onFrame) f(dt);
    this.stage?.update(dt);
  }
  draw() {
    const s = this.stage,
      gl = this.r.getContext();
    if (!s || gl.isContextLost()) return;
    try {
      s.before?.(this.r);
      this.r.render(s.scene, s.camera);
    } catch (e) {
      // le téléphone peut reprendre la mémoire graphique au milieu d'une image : elle sera refaite au retour
      if (!gl.isContextLost()) throw e;
    }
  }
}
