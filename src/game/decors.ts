/* Les décors derrière les pages : la Terre de l'ouverture, le paysage de chaque monde, la nuit de l'atlas et du musée. */
import { Scene, type G } from '../core/scene.ts';
import { RAD, clamp, smooth } from '../core/math.ts';
import { PAYSAGES, voile } from '../art/paysages.ts';
import { C, ciel, degrade, etoiles, fond, grain, halo, oiseaux, rgba, texte } from '../art/peinture.ts';
import { mappemonde, planisphere, rondeur, type Mappemonde } from '../art/globe.ts';
import { CIVS, civ } from './contenu.ts';
import { an, tx } from './i18n.ts';
import { son } from '../sound/audio.ts';

/** Un paysage qui répond au doigt : l'eau s'ouvre en cercles, le ciel lâche des oiseaux ou une étoile, la terre des lueurs. */
abstract class Paysage extends Scene {
  private effets: { k: 'onde' | 'oiseaux' | 'etoile' | 'lueurs'; x: number; y: number; t: number }[] = [];
  /** Monde affiché en ce moment. */ abstract ici(): string;
  override pointer(kind: 'down' | 'move' | 'up', x: number, y: number) {
    if (kind !== 'down') return;
    const c = this.ici(),
      h = y / this.h,
      eau = c === 'egypte' ? h > 0.63 && h < 0.88 : c === 'grece' && h > 0.62 && !(x > this.w * 0.5 && h < 0.68),
      k = eau ? 'onde' : h < 0.56 ? (c === 'grece' ? 'etoile' : 'oiseaux') : 'lueurs';
    this.lance(k, x, y);
    son(eau ? 'creuse' : 'cran');
  }
  protected lance(k: 'onde' | 'oiseaux' | 'etoile' | 'lueurs', x: number, y: number) {
    if (this.effets.length < 8) this.effets.push({ k, x, y, t: 0 });
  }
  override update(dt: number) {
    for (const e of this.effets) e.t += dt;
    this.effets = this.effets.filter((e) => e.t < (e.k === 'oiseaux' ? 3.4 : 1.8));
  }
  protected reponses(g: G) {
    for (const e of this.effets) {
      const k = e.t / 1.8;
      if (e.k === 'onde')
        for (let i = 0; i < 3; i++) {
          const q = k * 1.35 - i * 0.16;
          if (q <= 0 || q >= 1) continue;
          g.strokeStyle = `rgba(255,240,208,${(1 - q) * 0.75})`;
          g.lineWidth = 1.8;
          g.beginPath();
          g.ellipse(e.x, e.y, 6 + q * 74, 2 + q * 20, 0, 0, 7);
          g.stroke();
        }
      else if (e.k === 'etoile') {
        const q = Math.min(1, k * 1.5),
          x = e.x + q * 150,
          y = e.y + q * 62,
          l = g.createLinearGradient(x - 92, y - 38, x, y);
        l.addColorStop(0, 'rgba(255,248,226,0)');
        l.addColorStop(1, `rgba(255,248,226,${1 - q})`);
        g.strokeStyle = l;
        g.lineWidth = 2.2;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(x - 92 * Math.min(1, q * 4), y - 38 * Math.min(1, q * 4));
        g.lineTo(x, y);
        g.stroke();
      } else if (e.k === 'oiseaux') {
        const q = e.t / 3.4;
        g.save();
        g.globalAlpha = Math.min(1, (1 - q) * 2.4);
        oiseaux(g, e.x - 20 + q * 130, e.y - 8 - q * 100 - Math.sin(q * 5) * 6, 5, this.t * 1.7, 'rgba(38,32,48,.75)');
        g.restore();
      } else
        for (let i = 0; i < 9; i++) {
          const a = i * 2.4;
          g.fillStyle = `rgba(255,226,160,${(1 - k) * 0.9})`;
          g.beginPath();
          g.arc(e.x + Math.cos(a) * (8 + k * 34), e.y + Math.sin(a) * (5 + k * 16) - k * 58, 2.1 - (i % 3) * 0.4, 0, 7);
          g.fill();
        }
    }
  }
}
/** Décor d'un monde, vivant, derrière sa page. À l'arrivée, le regard recule lentement. */
export class Decor extends Paysage {
  c: string;
  constructor(c: string) {
    super();
    this.c = c;
  }
  ici() {
    return this.c;
  }
  draw(g: G) {
    const k = 1 + 0.13 * (1 - clamp(this.t / 2.8)) ** 3;
    g.save();
    g.translate(this.w / 2, this.h * 0.56);
    g.scale(k, k);
    g.translate(-this.w / 2, -this.h * 0.56);
    PAYSAGES[this.c]!(g, this.w, this.h, this.t);
    g.restore();
    this.reponses(g);
    voile(g, this.w, this.h, civ(this.c).teinte, 0.34, 0.6);
  }
}

/** Longitude où la Terre s'arrête, au milieu des mondes ouverts, et latitude d'où on la regarde. */
const CENTRE = 21,
  VUE = 10;
/** Ouverture : la Terre tourne et s'arrête sur les mondes ouverts. Le doigt la fait tourner ; une lumière touchée ouvre son monde. */
export class Ouverture extends Paysage {
  lon = -84;
  protected cle = 'ouverture';
  protected terre: Mappemonde | null = null;
  /** Vitesse laissée par le doigt, en degrés par seconde. */ private v = 0;
  /** Répit avant que la Terre ne revienne d'elle-même. */ private libre = 0;
  protected paru = 0;
  private tient: { x: number; x0: number; y0: number; t: number; bouge: boolean } | null = null;
  private ouvre: (c: string) => unknown;
  /** Moins d'animations demandées par l'appareil : la Terre ne bouge que sous le doigt. */
  private calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
  constructor(ouvre: (c: string) => unknown) {
    super();
    this.ouvre = ouvre;
    if (this.calme) this.lon = CENTRE;
  }
  ici() {
    return 'grece';
  }
  /** Sur un téléphone, le globe déborde de l'écran sous le titre ; couché ou sur grand écran, il se range à droite. */
  disque() {
    const { w, h } = this;
    if (w > h) {
      const r = Math.min(h * 0.62, w * 0.36);
      return { r, x: w * 0.71, y: h * 0.1 + r };
    }
    const r = Math.min(w * 0.74, h * 0.4);
    return { r, x: w / 2, y: h * 0.335 + r };
  }
  protected sphere() {
    return mappemonde(VUE, clamp(Math.round(this.disque().r * 0.16) * 10, 360, 560));
  }
  protected lumiere(id: string) {
    const c = civ(id),
      d = this.disque(),
      p = (this.terre ??= this.sphere()).lieu(c.lat, c.lon, this.lon, d.r);
    return { x: d.x + p.x, y: d.y + p.y, z: p.z };
  }
  /** Le prochain changement de scène plongera vers cette lumière. */
  vise(id: string) {
    if (!this.terre) return;
    const p = this.lumiere(id);
    this.foyer = p.z > 0.1 ? { x: p.x, y: p.y, k: 2.6 } : null;
  }
  /** Le monde sous le doigt ; un monde ouvert passe avant ses voisins en préparation. */
  private sous(x: number, y: number) {
    if (!this.terre) return null;
    const l = CIVS.map((c) => ({ c, ...this.lumiere(c.id) }))
      .filter((p) => p.z > 0.1)
      .map((p) => ({ c: p.c, d: Math.hypot(p.x - x, p.y - y) - (p.c.pret ? 20 : 0) }))
      .sort((a, b) => a.d - b.d)[0];
    return l && l.d < 24 ? l.c.id : null;
  }
  override pointer(kind: 'down' | 'move' | 'up', x: number, y: number) {
    const { r } = this.disque(),
      q = this.tient;
    if (kind === 'down') {
      this.tient = { x, x0: x, y0: y, t: this.t, bouge: false };
      this.v = 0;
    } else if (kind === 'move' && q) {
      if (Math.hypot(x - q.x0, y - q.y0) > 8) q.bouge = true;
      if (!q.bouge) return;
      const d = -((x - q.x) / r / RAD);
      this.lon += d;
      this.v = this.v * 0.7 + clamp(d * 60, -260, 260) * 0.3;
      this.libre = 3.5;
      q.x = x;
    } else if (kind === 'up' && q) {
      this.tient = null;
      if (q.bouge) return;
      const c = this.sous(x, y);
      if (c) return this.ouvre(c);
      this.lance('etoile', x, y);
      son('cran');
    }
  }
  override update(dt: number) {
    super.update(dt);
    if (!planisphere(24)) return;
    this.paru = clamp(this.paru + dt / 1.1);
    if (this.tient) {
      this.v *= Math.exp(-6 * dt);
      return;
    }
    if (Math.abs(this.v) > 1) {
      this.lon += this.v * dt;
      this.v *= Math.exp(-1.5 * dt);
      return;
    }
    if (this.libre > 0) {
      this.libre -= dt;
      return;
    }
    // revenir vers les mondes ouverts, puis respirer à peine
    const but = CENTRE + (this.calme ? 0 : 4 * Math.sin(this.t * 0.24));
    this.lon += (((((but - this.lon) % 360) + 540) % 360) - 180) * (1 - Math.exp(-1.15 * dt));
  }
  draw(g: G) {
    const { w, h } = this,
      { x, y, r } = this.disque();
    fond(g, this.cle, w, h, (q) => {
      ciel(q, w, h, [0, '#0a1626'], [0.45, '#143147'], [1, '#0c1d2c']);
      // la lueur du Soleil, puis l'air, plus épais du côté du jour
      q.globalCompositeOperation = 'screen';
      halo(q, x + r * 0.74, y - r * 0.72, r * 0.95, '#ffcf86', 0.5);
      q.globalCompositeOperation = 'source-over';
      const air = q.createRadialGradient(x, y, r * 0.97, x + r * 0.022, y - r * 0.022, r * 1.1);
      air.addColorStop(0, 'rgba(168,214,232,.62)');
      air.addColorStop(0.35, 'rgba(140,196,222,.2)');
      air.addColorStop(1, 'rgba(120,180,212,0)');
      q.fillStyle = air;
      q.beginPath();
      q.arc(x, y, r * 1.13, 0, 7);
      q.fill();
      q.fillStyle = '#10283b';
      q.beginPath();
      q.arc(x, y, r, 0, 7);
      q.fill();
      grain(q, w, h, 0.08);
    });
    etoiles(g, w, h, 110, 17, this.t, (a, b) => Math.hypot(a - x, b - y) > r + 6);
    if (this.paru > 0) {
      this.terre ??= this.sphere();
      g.save();
      g.globalAlpha = smooth(0, 1, this.paru);
      g.translate(x, y);
      this.terre.dessine(g, r, this.lon);
      this.quadrillage(g, r);
      g.restore();
    }
    // la rondeur et la nuit ne bougent pas : elles sont peintes une fois
    fond(g, this.cle + '-nuit', w, h, (q) => {
      q.save();
      q.translate(x, y);
      rondeur(q, r);
      const nuit = q.createLinearGradient(-r * 0.55, r * 0.35, r * 0.55, -r * 0.6);
      nuit.addColorStop(0, 'rgba(6,14,34,.9)');
      nuit.addColorStop(0.55, 'rgba(6,14,34,.46)');
      nuit.addColorStop(1, 'rgba(6,14,34,0)');
      q.fillStyle = nuit;
      q.beginPath();
      q.arc(0, 0, r + 0.6, 0, 7);
      q.fill();
      const jour = q.createLinearGradient(-r * 0.5, r * 0.2, r * 0.75, -r * 0.7);
      jour.addColorStop(0, 'rgba(150,200,224,0)');
      jour.addColorStop(1, 'rgba(214,236,238,1)');
      q.strokeStyle = jour;
      q.lineWidth = 1.6;
      q.beginPath();
      q.arc(0, 0, r, 0, 7);
      q.stroke();
      q.restore();
      q.fillStyle = degrade(q, h * 0.62, h, [0, rgba(C.encre, 0)], [1, rgba(C.encre, 0.72)]);
      q.fillRect(0, h * 0.62, w, h * 0.38);
    });
    if (this.terre) {
      g.save();
      g.globalAlpha = smooth(0.2, 1, this.paru);
      g.translate(x, y);
      this.lumieres(g, r);
      g.restore();
    }
    this.reponses(g);
  }
  /** Méridiens et parallèles, à peine visibles : ils disent que la sphère tourne. */
  private quadrillage(g: G, r: number) {
    g.strokeStyle = 'rgba(255,246,224,.1)';
    g.lineWidth = 1;
    const trace = (n: number, f: (k: number) => [number, number]) => {
      g.beginPath();
      let leve = true;
      for (let k = 0; k <= n; k++) {
        const p = this.terre!.lieu(...f(k), this.lon, r);
        if (p.z < 0) leve = true;
        else if (leve) {
          g.moveTo(p.x, p.y);
          leve = false;
        } else g.lineTo(p.x, p.y);
      }
      g.stroke();
    };
    for (let l = 0; l < 360; l += 30) trace(30, (k) => [-90 + k * 6, l]);
    for (let p = -60; p <= 60; p += 30) trace(72, (k) => [p, k * 5]);
  }
  private lumieres(g: G, r: number) {
    const T = this.terre!,
      l = CIVS.map((c) => ({ c, ...T.lieu(c.lat, c.lon, this.lon, r) })).filter((p) => p.z > 0.05),
      o = l.filter((p) => p.c.pret);
    for (const p of l) {
      if (p.c.pret) continue;
      g.fillStyle = `rgba(208,228,234,${0.75 * smooth(0.05, 0.4, p.z)})`;
      g.beginPath();
      g.arc(p.x, p.y, 2.3, 0, 7);
      g.fill();
    }
    // la route, d'un monde ouvert au suivant
    if (o.length === 3) {
      g.strokeStyle = 'rgba(255,222,156,.8)';
      g.lineWidth = 1.8;
      g.lineCap = 'round';
      g.setLineDash([0.5, 6]);
      g.beginPath();
      o.forEach((p, i) => {
        const q = o[i - 1];
        if (!q) return g.moveTo(p.x, p.y);
        g.quadraticCurveTo((p.x + q.x) / 2 + r * 0.03, (p.y + q.y) / 2 - r * 0.045, p.x, p.y);
      });
      g.stroke();
      g.setLineDash([]);
    }
    for (const [i, p] of o.entries()) {
      const a = smooth(0.05, 0.4, p.z),
        k = 0.5 + 0.5 * Math.sin(this.t * 1.7 - i * 1.1);
      g.save();
      g.globalAlpha *= a;
      halo(g, p.x, p.y, 27 + k * 5, '#ffd98c', 0.85);
      g.fillStyle = '#fff4d6';
      g.beginPath();
      g.arc(p.x, p.y, 4.6, 0, 7);
      g.fill();
      const gauche = p.c.etiquette === 'gauche';
      texte(g, tx(p.c.court), p.x + (gauche ? -14 : 14), p.y, 17, C.papier, { a: gauche ? 'right' : 'left' });
      g.restore();
    }
  }
}
/** D'un monde au suivant : une lumière file sur la route, le regard la suit et les siècles défilent. */
export class Traversee extends Ouverture {
  override cle = 'traversee';
  private de: string;
  private vers: string;
  private annees: [number, number];
  private suite: () => void;
  private q = 0;
  private presse = 1;
  constructor(de: string, vers: string, annees: [number, number], suite: () => void) {
    super(() => {});
    this.de = de;
    this.vers = vers;
    this.annees = annees;
    this.suite = suite;
    this.lon = CENTRE;
    this.paru = 1;
  }
  /** Plus près de la Terre qu'à l'ouverture, les mondes ouverts au milieu de l'écran. */
  override disque() {
    const { w, h } = this,
      r = w > h ? Math.max(h * 0.85, w * 0.4) : w * 0.95;
    return { r, x: w * 0.49, y: h * 0.48 + r * 0.42 };
  }
  /** Toucher l'écran presse le pas. */
  override pointer() {
    this.presse = 3.5;
  }
  override update(dt: number) {
    super.update(dt);
    if (!planisphere(0) || this.q >= 1) return;
    this.q = clamp(this.q + (dt * this.presse) / 2.3);
    if (this.q === 1) this.suite();
  }
  /** Où est la lumière sur la route, et le cadrage qui la suit sans jamais sortir de l'image. */
  private vue() {
    const a = this.lumiere(this.de),
      b = this.lumiere(this.vers),
      { r } = this.disque(),
      c = { x: (a.x + b.x) / 2 + r * 0.03, y: (a.y + b.y) / 2 - r * 0.045 },
      e = smooth(0.12, 0.88, this.q),
      sur = (k: number) => ({
        x: a.x * (1 - k) ** 2 + c.x * 2 * k * (1 - k) + b.x * k * k,
        y: a.y * (1 - k) ** 2 + c.y * 2 * k * (1 - k) + b.y * k * k,
      }),
      p = sur(e),
      z = 1.9 - 0.62 * Math.sin(Math.PI * e),
      { w, h } = this;
    return {
      e,
      sur,
      p,
      z,
      x: clamp(p.x, w / 2 / z, w - w / 2 / z),
      y: clamp(p.y, h / 2 / z, h - h / 2 / z),
    };
  }
  override vise() {
    const v = this.vue(),
      b = this.lumiere(this.vers);
    this.foyer = { x: this.w / 2 + (b.x - v.x) * v.z, y: this.h / 2 + (b.y - v.y) * v.z, k: 1.7 };
  }
  override draw(g: G) {
    if (!planisphere(0)) return super.draw(g);
    this.terre ??= this.sphere();
    const v = this.vue();
    g.save();
    g.translate(this.w / 2, this.h / 2);
    g.scale(v.z, v.z);
    g.translate(-v.x, -v.y);
    super.draw(g);
    // la lumière et sa traîne
    g.lineCap = 'round';
    for (let i = 0; i < 14; i++) {
      const k = v.e - (i + 1) * 0.022,
        a = v.sur(Math.max(0, k)),
        b = v.sur(Math.max(0, k + 0.022));
      g.strokeStyle = `rgba(255,236,190,${0.75 * (1 - i / 14)})`;
      g.lineWidth = 3.4 * (1 - i / 15);
      g.beginPath();
      g.moveTo(a.x, a.y);
      g.lineTo(b.x, b.y);
      g.stroke();
    }
    halo(g, v.p.x, v.p.y, 24, '#fff0c4', 0.95);
    g.restore();
    const [a, b] = this.annees,
      n = a + (b - a) * v.e,
      pas = v.e < 1 ? 10 : 1,
      large = this.w > this.h;
    texte(g, an(Math.round(n / pas) * pas || 1), this.w * (large ? 0.17 : 0.5), this.h * 0.8, 34, C.papier);
  }
}
export class Nuit extends Scene {
  draw(g: G) {
    fond(g, 'nuit', this.w, this.h, (q) => {
      ciel(q, this.w, this.h, [0, '#0f2230'], [0.55, '#1a3a4a'], [1, '#10242f']);
      grain(q, this.w, this.h, 0.08);
    });
    etoiles(g, this.w, this.h, 60, 5, this.t);
  }
}
