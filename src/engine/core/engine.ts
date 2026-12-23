/* Boucle du jeu : une scène à la fois, résolution qui s'adapte à l'appareil, reprise propre après une perte du contexte graphique. */
import { AgXToneMapping, PCFShadowMap, PerspectiveCamera, type Scene, WebGLRenderer } from 'three';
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
  private acc = 0;
  private n = 0;
  private scaleK = 1;
  private slow = 0;
  private fast = 0;
  paused = false;
  frozen = false;
  lost = false;
  fps = 60;
  time = 0;
  onFrame: ((dt: number) => void)[] = [];
  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.make();
    addEventListener('resize', () => this.fit());
    if (typeof ResizeObserver !== 'undefined')
      new ResizeObserver(() => {
        if (canvas.clientWidth !== this.w || canvas.clientHeight !== this.h) this.fit();
      }).observe(canvas);
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.lost = true;
    });
    canvas.addEventListener('webglcontextrestored', () => {
      this.lost = false;
      this.fit();
    });
  }
  private make() {
    this.r = new WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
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
      d = Math.min(devicePixelRatio || 1, q === 'basse' ? 1.25 : 2);
    return Math.max(0.75, d * (q === 'auto' ? this.scaleK : 1));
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
    const s = this.stage;
    if (!s) return;
    this.r.toneMappingExposure = s.expo ?? 1.25;
    this.r.render(s.scene, s.camera);
  }
  /** Ajuste la résolution pour tenir la cadence. */
  private tune(dt: number) {
    this.acc += dt;
    this.n++;
    if (this.acc < 1) return;
    this.fps = this.n / this.acc;
    this.acc = this.n = 0;
    if (settings.value.quality !== 'auto') return;
    if (this.fps < 46) {
      this.slow++;
      this.fast = 0;
    } else if (this.fps > 57) {
      this.fast++;
      this.slow = 0;
    } else this.slow = this.fast = 0;
    if (this.slow >= 2 && this.scaleK > 0.5) {
      this.scaleK = Math.max(0.5, this.scaleK - 0.12);
      this.slow = 0;
      this.fit();
    } else if (this.fast >= 14 && this.scaleK < 1) {
      this.scaleK = Math.min(1, this.scaleK + 0.06);
      this.fast = 0;
      this.fit();
    }
  }
}
