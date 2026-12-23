/* Boucle du jeu : une scène à la fois, résolution qui s'adapte à l'appareil, reprise propre après une perte du contexte graphique. */
import { AgXToneMapping, PCFShadowMap, PerspectiveCamera, type Scene, WebGLRenderer } from 'three';
import { Quality } from './quality.ts';
import { settings } from '../game/state.ts';
import { U } from '../gfx/materials.ts';

export interface Stage {
  scene: Scene;
  camera: PerspectiveCamera;
  update(dt: number): void;
  enter?(): void | Promise<void>;
  exit?(): void;
  /** Retour après une scène ouverte par-dessus. */ back?(): void;
  resize?(w: number, h: number): void;
  tap?(x: number, y: number): void;
  drag?(x: number, y: number, dx: number, dy: number, id: number): void;
  down?(x: number, y: number, id: number): boolean | void;
  up?(x: number, y: number, id: number): void;
  pinch?(k: number): void;
  /** Le joystick et la caméra de marche sont-ils actifs ? */ walk?: boolean;
  expo?: number;
}
export class Engine {
  r!: WebGLRenderer;
  canvas: HTMLCanvasElement;
  w = 1;
  h = 1;
  stage: Stage | null = null;
  private last = 0;
  private quality = new Quality();
  paused = false;
  frozen = false;
  lost = false;
  time = 0;
  onFrame: ((dt: number) => void)[] = [];
  /** Version allégée, sans anticrénelage ni pleine densité : pour un appareil qui vient de perdre la 3D. */
  readonly light: boolean;
  /** Appelé quand la 3D perdue ne revient pas. */
  stuck: (() => void) | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  constructor(canvas: HTMLCanvasElement, light = false) {
    this.canvas = canvas;
    this.light = light;
    this.make();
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
  private make() {
    this.r = new WebGLRenderer({
      canvas: this.canvas,
      antialias: !this.light,
      powerPreference: 'high-performance',
      stencil: false,
    });
    const r = this.r;
    r.shadowMap.enabled = true;
    r.shadowMap.type = PCFShadowMap;
    r.toneMapping = AgXToneMapping;
    r.toneMappingExposure = 1.25;
    r.info.autoReset = true;
    this.fit();
  }
  /** Densité de rendu : jamais plus de 2 pixels par point, moins si l'appareil peine. */
  get dpr() {
    const q = settings.value.quality,
      d = Math.min(devicePixelRatio || 1, q === 'basse' || this.light ? 1.25 : 2);
    return Math.max(0.75, d * (q === 'auto' ? this.quality.k : 1));
  }
  /** On mesure la toile elle-même : une application installée ne reçoit pas toujours tout de suite la vraie hauteur de l'écran. */
  fit() {
    const w = this.canvas.clientWidth || innerWidth,
      h = this.canvas.clientHeight || innerHeight;
    this.w = w;
    this.h = h;
    this.r.setPixelRatio(this.dpr);
    this.r.setSize(w, h, false);
    if (this.stage) {
      this.aspect(this.stage.camera);
      this.stage.resize?.(w, h);
    }
  }
  aspect(c: PerspectiveCamera) {
    c.aspect = this.w / this.h;
    c.updateProjectionMatrix();
  }
  /** Ouvre une scène par-dessus la courante, puis y revient sans la quitter. */
  private under: Stage[] = [];
  async sub(s: Stage) {
    if (this.stage) this.under.push(this.stage);
    this.stage = s;
    this.aspect(s.camera);
    s.resize?.(this.w, this.h);
    await s.enter?.();
    s.update(0.0001);
  }
  unsub() {
    const u = this.under.pop();
    this.stage?.exit?.();
    if (u) {
      this.stage = u;
      this.aspect(u.camera);
      u.resize?.(this.w, this.h);
      u.back?.();
    }
  }
  async show(s: Stage) {
    while (this.under.length) this.under.pop()!.exit?.();
    this.stage?.exit?.();
    this.stage = s;
    this.aspect(s.camera);
    s.resize?.(this.w, this.h);
    await s.enter?.();
    s.update(0.0001);
  }
  start() {
    this.last = performance.now();
    const f = (now: number) => {
      requestAnimationFrame(f);
      if (this.frozen) return;
      const dt = Math.min(0.066, (now - this.last) / 1000);
      this.last = now;
      if (this.paused || this.lost || document.hidden) return;
      this.step(dt);
      this.draw();
      this.tune(dt);
    };
    requestAnimationFrame(f);
  }
  step(dt: number) {
    this.time += dt;
    U.uTime.value = this.time % 3600;
    for (const f of this.onFrame) f(dt);
    this.stage?.update(dt);
  }
  draw() {
    const s = this.stage,
      gl = this.r.getContext();
    if (!s || gl.isContextLost()) return;
    this.r.toneMappingExposure = s.expo ?? 1.25;
    try {
      this.r.render(s.scene, s.camera);
    } catch (e) {
      // le téléphone peut reprendre la mémoire graphique au milieu d'une image : elle sera refaite au retour
      if (!gl.isContextLost()) throw e;
    }
  }
  /** Ajuste la résolution pour tenir la cadence. */
  private tune(dt: number) {
    if (this.quality.tick(dt) && settings.value.quality === 'auto') this.fit();
  }
}
