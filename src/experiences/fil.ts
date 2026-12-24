/* Le fil du temps : remettre ses propres découvertes dans l'ordre. Un rappel, sans note ni question. */
import { consigne, Experience, type G, type Pt } from '../core/scene.ts';
import { clamp, damp, rng } from '../core/math.ts';
import { C, ciel, etoiles, fond, grain, halo, texte } from '../art/peinture.ts';
import { objet } from '../art/objets.ts';
import { note, son } from '../sound/audio.ts';
import { dec, type Decouverte } from '../game/contenu.ts';
import { save } from '../game/state.ts';
import { tx } from '../game/i18n.ts';

interface Perle {
  d: Decouverte;
  /** Place sur le fil. */ i: number;
  x: number;
  y: number;
}
export class Fil extends Experience {
  de = 1;
  perles: Perle[] = [];
  prise: Perle | null = null;
  fini = 0;
  manche_() {
    // cinq découvertes au plus, tirées parmi celles que le joueur a faites
    const l = save.value.found.map(dec).filter((d): d is Decouverte => !!d),
      r = rng(Date.now() % 1e6);
    while (l.length > 5) l.splice(Math.floor(r() * l.length), 1);
    const o = l.map((_, i) => i);
    do o.sort(() => r() - 0.5);
    while (l.length > 1 && this.juste(o.map((k) => l[k]!)));
    this.perles = o.map((k, i) => ({ d: l[k]!, i, ...this.place(i, l.length) }));
    this.fini = 0;
    this.prise = null;
    consigne.value = 'fil_1';
  }
  private juste(l: Decouverte[]) {
    return l.every((d, i) => !i || l[i - 1]!.annee <= d.annee);
  }
  place(i: number, n = this.perles.length): Pt {
    const p = Math.min(118, 520 / n),
      y = (i - (n - 1) / 2) * p + 6;
    return { x: this.fx(y), y };
  }
  private fx(y: number) {
    return -78 + Math.sin(y * 0.012) * 22;
  }
  override down(p: Pt) {
    this.prise = this.perles.find((q) => Math.abs(q.y - p.y) < 46 && p.x < 150) ?? null;
    if (this.prise) son('prend');
  }
  override move(p: Pt) {
    const q = this.prise;
    if (!q) return;
    q.y = p.y;
    q.x = clamp(p.x, -140, 60);
    // les voisines s'écartent quand la perle passe
    const n = this.perles.length;
    let k = 0,
      m = 1e9;
    for (let i = 0; i < n; i++) {
      const d = Math.abs(this.place(i).y - p.y);
      if (d < m) {
        m = d;
        k = i;
      }
    }
    if (k !== q.i) {
      for (const z of this.perles) {
        if (z === q) continue;
        if (q.i < k && z.i > q.i && z.i <= k) z.i--;
        else if (q.i > k && z.i < q.i && z.i >= k) z.i++;
      }
      q.i = k;
      son('cran');
    }
  }
  override up() {
    if (!this.prise) return;
    this.prise = null;
    son('pose');
    if (this.juste([...this.perles].sort((a, b) => a.i - b.i).map((p) => p.d))) {
      note([62, 66, 69, 74, 78], 0.5);
      void this.gagne(2.6);
    }
  }
  override update(dt: number) {
    if (this.pause) this.fini = Math.min(1, this.fini + dt);
    for (const p of this.perles) {
      if (p === this.prise) continue;
      const c = this.place(p.i);
      p.x = damp(p.x, c.x, 12, dt);
      p.y = damp(p.y, c.y, 12, dt);
    }
  }
  override montre() {
    const but = [...this.perles].sort((a, b) => a.d.annee - b.d.annee),
      i = but.findIndex((p, k) => p.i !== k);
    if (i < 0) return null;
    const p = but[i]!,
      a = this.place(p.i),
      b = this.place(i);
    return { path: [a, { x: a.x + 40, y: (a.y + b.y) / 2 }, b], s: 1.4 };
  }
  draw(g: G) {
    const { w, h } = this;
    fond(g, 'fil', w, h, (q) => {
      ciel(q, w, h, [0, '#0f2230'], [0.6, '#1f3f4e'], [1, '#132733']);
      grain(q, w, h, 0.09);
    });
    etoiles(g, w, h, 70, 14, this.t);
    this.inBox(g, () => {
      g.strokeStyle = C.or;
      g.lineWidth = 2;
      g.beginPath();
      for (let y = -320; y <= 330; y += 8) g.lineTo(this.fx(y), y);
      g.stroke();
      for (const p of [...this.perles].sort((a, b) => Number(a === this.prise) - Number(b === this.prise))) {
        const on = p === this.prise,
          r = on ? 45 : 39;
        halo(g, p.x, p.y, r * 1.7, on ? '#ffe2a0' : '#7fb0c0', 0.35);
        g.fillStyle = '#17303f';
        g.beginPath();
        g.arc(p.x, p.y, r, 0, 7);
        g.fill();
        g.strokeStyle = on ? '#ffe2a0' : C.or;
        g.lineWidth = 2;
        g.stroke();
        objet(g, p.d.id, p.x, p.y, r * 1.28);
        texte(g, tx(p.d.titre), p.x + 54, p.y - (this.fini ? 9 * this.fini : 0), 19, C.papier, { a: 'left' });
        if (this.fini) {
          g.globalAlpha = this.fini;
          texte(g, tx(p.d.date), p.x + 54, p.y + 14, 15, '#e9c68d', { f: 'c', a: 'left' });
          g.globalAlpha = 1;
        }
      }
    });
  }
}
