/* Une scène : un décor dessiné, un doigt, un temps. Tout ce qui se joue dérive d'ici.
   Les scènes raisonnent dans une boîte de 390 × 620 unités, centrée, que l'écran agrandit ; le décor, lui, couvre tout l'écran. */
import { signal } from '@preact/signals';
import { clamp } from './math.ts';
import { Flow } from './flow.ts';

export interface Pt {
  x: number;
  y: number;
}
export type G = CanvasRenderingContext2D;
/** Geste montré au joueur : le chemin du doigt, et sa durée. */
export interface Geste {
  path: Pt[];
  s?: number;
  /** Ce que le doigt emporte, et de combien il le soulève : l'objet reste visible au-dessus du doigt. */
  tient?: { leve: number; dessine: (g: G) => void };
}

/** Ce que l'interface affiche par-dessus la scène. */
export const consigne = signal<string | null>(null);
/** Expérience qui s'ouvre : son lieu et son époque passent avant la première consigne. */
export const carton = signal<string | null>(null);
export const manches = signal<{ n: number; de: number } | null>(null);
/** Le joueur réfléchit depuis un moment : le bouton d'aide se signale, sans rien dévoiler. */
export const appel = signal(false);
/** Expérience finie : sa découverte attend d'être lue. */
export const finie = signal<string | null>(null);

export abstract class Scene {
  w = 390;
  h = 844;
  /** Pixels par unité, et origine de la boîte. */ s = 1;
  ox = 195;
  oy = 422;
  t = 0;
  flow = new Flow();
  /** Temps sans toucher, avant que le geste ne soit montré. */ idle = 0;
  private shown = 0;
  private geste: Geste | null = null;
  private k = 0;
  private dur = 1;
  touching = false;
  /** Point de l'écran vers lequel on plonge en quittant la scène, et combien on s'en approche. */
  foyer: { x: number; y: number; k: number } | null = null;
  haut = 96;
  bas = 40;
  layout(w: number, h: number, sh = 0, sb = 0) {
    this.w = w;
    this.h = h;
    const top = this.haut + sh,
      low = this.bas + sb;
    this.s = Math.min(w / 390, (h - top - low) / 620);
    this.ox = w / 2;
    this.oy = top + (h - top - low) / 2;
    this.resized();
  }
  resized() {}
  /** Écran vers boîte, et retour. */
  pt(x: number, y: number): Pt {
    return { x: (x - this.ox) / this.s, y: (y - this.oy) / this.s };
  }
  px(p: Pt): Pt {
    return { x: this.ox + p.x * this.s, y: this.oy + p.y * this.s };
  }
  /** Dessine dans la boîte. */
  inBox(g: G, f: () => void) {
    g.save();
    g.translate(this.ox, this.oy);
    g.scale(this.s, this.s);
    f();
    g.restore();
  }
  tick(dt: number) {
    this.t += dt;
    this.flow.tick(dt);
    this.update(dt);
    if (this.geste) {
      this.k += dt / this.dur;
      if (this.k >= 1.25) this.geste = null;
    } else if (!this.touching) {
      this.idle += dt;
      if (this.auto()) {
        if (this.idle > (this.shown ? 6.5 : 1.4)) this.show();
      } else if (this.idle > 11 && !appel.value) appel.value = true;
    }
  }
  /** Le geste se montre-t-il de lui-même ? */
  auto() {
    return true;
  }
  /** Montre le geste utile à cet instant. */
  show() {
    this.idle = 0;
    appel.value = false;
    const m = this.montre();
    if (!m || !m.path.length) return false;
    this.shown++;
    this.geste = m;
    this.k = -0.25;
    this.dur = m.s ?? 1.4;
    return true;
  }
  /** Où est le doigt montré, pour les essais et le dessin. */
  doigt(): (Pt & { a: number; on: boolean }) | null {
    const l = this.geste?.path;
    if (!l) return null;
    const k = clamp(this.k),
      e = k * k * (3 - 2 * k),
      q = e * (l.length - 1),
      i = Math.min(l.length - 2, Math.floor(q)),
      a = l[Math.max(0, i)]!,
      b = l[Math.max(0, i) + 1] ?? a,
      f = q - Math.max(0, i);
    return {
      x: a.x + (b.x - a.x) * f,
      y: a.y + (b.y - a.y) * f,
      a: clamp((this.k + 0.25) * 6) * clamp((1.25 - this.k) * 6),
      on: this.k >= 0 && this.k <= 1.04,
    };
  }
  drawGeste(g: G) {
    const d = this.doigt();
    if (!d) return;
    const p = this.px(d),
      r = 25 - (d.on ? 6 : 0);
    g.save();
    g.globalAlpha = d.a;
    const { path, tient } = this.geste!;
    if (d.on && path.length > 1) {
      g.strokeStyle = 'rgba(255,248,232,.5)';
      g.lineWidth = 3;
      g.lineCap = 'round';
      g.setLineDash([1, 9]);
      g.beginPath();
      path.forEach((q, i) => {
        const z = this.px({ x: q.x, y: q.y - (i && tient ? tient.leve : 0) });
        if (i) g.lineTo(z.x, z.y);
        else g.moveTo(z.x, z.y);
      });
      g.stroke();
      g.setLineDash([]);
    }
    if (tient && d.on)
      this.inBox(g, () => {
        g.translate(d.x, d.y - tient.leve * clamp(this.k * 6));
        g.globalAlpha = d.a * 0.85;
        tient.dessine(g);
      });
    const l = g.createRadialGradient(p.x, p.y, 2, p.x, p.y, r * 1.9);
    l.addColorStop(0, d.on ? 'rgba(255,244,214,.95)' : 'rgba(255,244,214,.55)');
    l.addColorStop(0.3, 'rgba(255,236,190,.4)');
    l.addColorStop(1, 'rgba(255,230,170,0)');
    g.fillStyle = l;
    g.beginPath();
    g.arc(p.x, p.y, r * 1.9, 0, 7);
    g.fill();
    g.strokeStyle = 'rgba(255,250,238,.95)';
    g.lineWidth = 2.5;
    g.beginPath();
    g.arc(p.x, p.y, r, 0, 7);
    g.stroke();
    g.restore();
  }
  pointer(kind: 'down' | 'move' | 'up', x: number, y: number) {
    const p = this.pt(x, y);
    if (kind === 'down') {
      carton.value = null;
      this.touching = true;
      this.geste = null;
      this.down(p);
    } else if (kind === 'move') {
      if (this.touching) this.move(p);
    } else if (this.touching) {
      this.touching = false;
      this.up(p);
    }
    this.idle = 0;
    if (appel.value) appel.value = false;
  }
  update(_dt: number) {}
  abstract draw(g: G): void;
  down(_p: Pt) {}
  move(_p: Pt) {}
  up(_p: Pt) {}
  montre(): Geste | null {
    return null;
  }
  leave() {
    appel.value = false;
    this.flow.clear();
  }
}

/** Une découverte jouable, en quelques manches. */
export abstract class Experience extends Scene {
  id: string;
  manche = 0;
  /** Nombre de manches. */ abstract de: number;
  /** Vrai entre deux manches : le doigt ne fait plus rien. */ pause = false;
  /** Temps depuis la dernière réussite. */ private gloire = 9;
  onWin: (n: number) => void = () => {};
  constructor(id: string) {
    super();
    this.id = id;
  }
  /** Met en place la manche n. */
  abstract manche_(n: number): void;
  start(n = 0) {
    this.manche = n;
    this.pause = false;
    manches.value = { n, de: this.de };
    this.manche_(n);
  }
  recommence() {
    if (this.pause) return;
    carton.value = null;
    this.flow.clear();
    this.flow = new Flow();
    this.start(this.manche);
  }
  /** La manche est réussie. La suite s'enchaîne après un temps pour regarder. */
  async gagne(attente = 1.6) {
    if (this.pause) return;
    this.pause = true;
    this.gloire = 0;
    appel.value = false;
    consigne.value = null;
    this.onWin(this.manche + 1);
    manches.value = { n: this.manche + 1, de: this.de };
    await this.flow.wait(attente);
    if (this.manche + 1 < this.de) this.start(this.manche + 1);
    else {
      await this.finale();
      finie.value = this.id;
    }
  }
  override tick(dt: number) {
    this.gloire += dt;
    super.tick(dt);
  }
  override drawGeste(g: G) {
    const k = this.gloire / 1.5;
    if (k < 1) {
      const x = this.w / 2,
        y = this.oy,
        r = Math.hypot(this.w, this.h) * 0.62 * (1 - (1 - k) ** 3),
        l = g.createRadialGradient(x, y, r * 0.55, x, y, r + 1);
      l.addColorStop(0, 'rgba(255,226,160,0)');
      l.addColorStop(0.8, `rgba(255,232,178,${0.3 * (1 - k)})`);
      l.addColorStop(1, 'rgba(255,226,160,0)');
      g.fillStyle = l;
      g.fillRect(0, 0, this.w, this.h);
      for (let i = 0; i < 26; i++) {
        const a = i * 2.399,
          d = (0.25 + ((i * 7) % 13) / 17) * r;
        g.fillStyle = `rgba(255,236,186,${(1 - k) * (0.4 + (i % 3) * 0.2)})`;
        g.beginPath();
        g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d - k * 46, 1 + (i % 4) * 0.7, 0, 7);
        g.fill();
      }
    }
    super.drawGeste(g);
  }
  /** Ce que la scène montre une fois tout réussi, sous la découverte. */
  async finale() {}
  override pointer(kind: 'down' | 'move' | 'up', x: number, y: number) {
    if (this.pause && kind === 'down') return;
    super.pointer(kind, x, y);
  }
  /** À la première manche, on apprend le geste ; ensuite, chercher fait partie du jeu. */
  override auto() {
    return this.pause || this.manche === 0;
  }
  override show() {
    return this.pause ? false : super.show();
  }
}
