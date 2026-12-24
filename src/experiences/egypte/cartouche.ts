/* Égypte, écriture : le raisonnement de Champollion. Un nom connu donne des sons ; ces sons ouvrent le nom suivant.
   Les graphies sont celles que donnent les études du déchiffrement, disposées ici un signe sous l'autre. */
import { consigne, Experience, type G, type Geste, type Pt } from '../../core/scene.ts';
import { clamp, damp, rng } from '../../core/math.ts';
import { boite, C, ciel, fond, ligne, grain, halo, mix, rgba, texte } from '../../art/peinture.ts';
import { tx, type Txt } from '../../game/i18n.ts';
import { note, son } from '../../sound/audio.ts';

interface Nom {
  signes: string[];
  /** Son de chaque signe ; un point : signe muet, qui marque un nom de femme. */ sons: string[];
  plateau: string[];
}
export const NOMS: Nom[] = [
  {
    signes: ['𓊪', '𓏏', '𓍯', '𓃭', '𓐝', '𓇌', '𓋴'],
    sons: ['P', 'T', 'O', 'L', 'M', 'Y', 'S'],
    plateau: ['M', 'O', 'S', 'P', 'Y', 'L', 'T'],
  },
  {
    signes: ['𓈎', '𓃭', '𓇋', '𓍯', '𓊪', '𓄿', '𓂧', '𓂋', '𓄿', '𓏏', '𓆇'],
    sons: ['K', 'L', 'E', 'O', 'P', 'A', 'T', 'R', 'A', '·', '·'],
    plateau: ['R', 'A', 'K', 'T', 'E'],
  },
  {
    signes: ['𓄿', '𓃭', '𓎡', '𓋴', '𓇋', '𓈖', '𓂧', '𓂋', '𓋴'],
    sons: ['A', 'L', 'K', 'S', 'E', 'N', 'T', 'R', 'S'],
    plateau: ['B', 'N', 'M', 'K'],
  },
];
const OR = '#ffd58c',
  NOMS_LUS: Txt[] = [
    { fr: 'Ptolémée', en: 'Ptolemy' },
    { fr: 'Cléopâtre', en: 'Cleopatra' },
    { fr: 'Alexandre', en: 'Alexander' },
  ];
interface Lettre {
  s: string;
  x: number;
  y: number;
  hx: number;
  hy: number;
  used: boolean;
  rouge: number;
}
export class Cartouche extends Experience {
  de = 3;
  nom = NOMS[0]!;
  /** Sons trouvés, par signe. */ su = new Map<string, string>();
  allume: number[] = [];
  lettres: Lettre[] = [];
  prise: Lettre | null = null;
  lampe: Pt = { x: 40, y: -60 };
  vue: Pt = { x: 40, y: -60 };
  lu = 0;
  fautes = 0;
  manche_(n: number) {
    this.nom = NOMS[n]!;
    this.su = new Map();
    for (const q of NOMS.slice(0, n)) q.signes.forEach((s, i) => q.sons[i] !== '·' && this.su.set(s, q.sons[i]!));
    this.allume = this.nom.signes.map(() => 0);
    this.lu = 0;
    this.fautes = 0;
    const N = this.nom.plateau.length;
    this.lettres = this.nom.plateau.map((s, i) => {
      const hx = (i - (N - 1) / 2) * Math.min(56, 366 / N);
      return { s, x: hx, y: 420, hx, hy: 258, used: false, rouge: 0 };
    });
    this.prise = null;
    consigne.value = `cartouche_${n + 1}`;
    if (n)
      void this.flow.wait(1.1).then(async () => {
        // les signes déjà connus parlent d'eux-mêmes
        for (let i = 0; i < this.nom.signes.length; i++)
          if (this.su.has(this.nom.signes[i]!) || this.nom.sons[i] === '·') {
            this.allume[i] = Math.max(this.allume[i]!, 0.01);
            note([62 + i * 2], 0.22);
            await this.flow.wait(0.24);
          }
      });
  }
  /** Place du signe i dans le cartouche. */
  case(i: number): Pt {
    const n = this.nom.signes.length,
      p = Math.min(56, 452 / n);
    return { x: 30, y: -62 + (i - (n - 1) / 2) * p };
  }
  override update(dt: number) {
    for (const l of this.lettres) {
      if (l !== this.prise) {
        l.x = damp(l.x, l.hx, 11, dt);
        l.y = damp(l.y, l.used || this.lu > 0 ? 460 : l.hy, 11, dt);
      }
      l.rouge = Math.max(0, l.rouge - dt * 1.6);
    }
    this.allume = this.allume.map((a) => (a > 0 ? Math.min(1, a + dt * 1.8) : 0));
    const b = this.prise ?? this.lampe;
    this.vue.x = damp(this.vue.x, b.x, 5, dt);
    this.vue.y = damp(this.vue.y, Math.min(b.y, 210), 5, dt);
  }
  override down(p: Pt) {
    this.prise = this.lettres.find((l) => !l.used && Math.hypot(l.x - p.x, l.y - p.y) < 32) ?? null;
    this.lampe = p;
    if (this.prise) son('prend');
  }
  override move(p: Pt) {
    this.lampe = p;
    if (this.prise) {
      this.prise.x = p.x;
      this.prise.y = p.y - 34;
    }
  }
  override up() {
    const l = this.prise;
    this.prise = null;
    if (!l) return;
    let k = -1,
      m = 44;
    this.nom.signes.forEach((s, i) => {
      const c = this.case(i),
        d = Math.hypot((c.x - l.x) * 0.55, c.y - l.y);
      if (d < m && !this.su.has(s) && this.nom.sons[i] !== '·') {
        m = d;
        k = i;
      }
    });
    if (k < 0) return;
    if (this.nom.sons[k] !== l.s) {
      l.rouge = 1;
      this.fautes++;
      son('non');
      return;
    }
    l.used = true;
    const s = this.nom.signes[k]!;
    this.su.set(s, l.s);
    // le même signe garde le même son partout
    this.nom.signes.forEach((q, i) => q === s && (this.allume[i] = 0.01));
    note([62 + this.su.size, 69 + this.su.size], 0.45);
    if (this.nom.signes.every((q, i) => this.su.has(q) || this.nom.sons[i] === '·')) void this.lit();
  }
  private async lit() {
    if (this.pause) return;
    this.pause = true;
    consigne.value = null;
    await this.flow.wait(0.7);
    await this.flow.tween(1.6, (k) => (this.lu = k));
    note([62, 66, 69, 74], 0.5);
    this.pause = false;
    await this.gagne(1.5);
  }
  override montre(): Geste | null {
    const l = this.lettres.find((q) => !q.used && this.nom.sons.includes(q.s));
    if (!l) return null;
    const i = this.nom.sons.findIndex((s, j) => s === l.s && !this.su.has(this.nom.signes[j]!));
    if (i < 0) return null;
    const c = this.case(i);
    return {
      path: [
        { x: l.hx, y: l.hy },
        { x: c.x, y: c.y + 34 },
      ],
      s: 1.5,
      tient: { leve: 34, dessine: (g) => this.jeton(g, 0, 0, l.s, '#fff0cd', 25) },
    };
  }
  private jeton(g: G, x: number, y: number, s: string, c: string, r: number) {
    g.fillStyle = c;
    g.beginPath();
    g.arc(x, y, r, 0, 7);
    g.fill();
    texte(g, s, x, y + 1, 25, C.encre);
  }
  /** Un éclat de la pierre de Rosette : le grec, lui, se lisait, et donne le nom du roi. */
  private rosette(g: G) {
    const x = -112,
      y = -70;
    g.fillStyle = 'rgba(0,0,0,.35)';
    const f = [
      [-62, -58],
      [28, -66],
      [64, -30],
      [58, 34],
      [24, 60],
      [-40, 54],
      [-66, 18],
    ] as const;
    ligne(
      g,
      f.map(([a, b]) => [x + a + 4, y + b + 7] as const),
      true,
    );
    g.fill();
    g.fillStyle = '#59606b';
    ligne(
      g,
      f.map(([a, b]) => [x + a, y + b] as const),
      true,
    );
    g.fill();
    g.strokeStyle = 'rgba(255,236,204,.28)';
    g.lineWidth = 1.5;
    g.stroke();
    texte(g, 'ΠΤΟΛΕ', x - 2, y - 24, 26, '#f0e2c4', { f: 'g' });
    texte(g, 'ΜΑΙΟΣ', x - 2, y + 4, 26, '#f0e2c4', { f: 'g' });
    texte(g, 'Ptolmys', x - 2, y + 34, 21, OR);
  }
  private cartouche(g: G, x: number, y0: number, y1: number, l: number, a: number) {
    g.strokeStyle = rgba(OR, a);
    g.lineWidth = l * 0.075;
    boite(g, x - l / 2, y0, l, y1 - y0, l / 2);
    g.stroke();
    g.strokeStyle = rgba(OR, a * 0.4);
    g.lineWidth = 1.2;
    boite(g, x - l / 2 + l * 0.1, y0 + l * 0.1, l * 0.8, y1 - y0 - l * 0.2, l / 2);
    g.stroke();
    g.strokeStyle = rgba(OR, a);
    g.lineWidth = l * 0.075;
    g.beginPath();
    g.moveTo(x - l * 0.42, y1 + l * 0.09);
    g.lineTo(x + l * 0.42, y1 + l * 0.09);
    g.stroke();
  }
  draw(g: G) {
    const { w, h } = this,
      p = this.px(this.vue);
    fond(g, 'cartouche', w, h, (q) => {
      ciel(q, w, h, [0, '#1a1f33'], [0.5, '#262a40'], [1, '#121526']);
      // mur de temple : assises de grès et reliefs effacés
      const r = rng(21);
      for (let y = 0, i = 0; y < h; y += 74, i++)
        for (let x = -((i % 2) * 70) - 10; x < w; x += 142) {
          q.fillStyle = `rgba(255,220,180,${0.015 + r() * 0.03})`;
          q.fillRect(x + 1, y + 1, 140, 72);
        }
      q.font = '30px Hiero';
      q.textAlign = 'center';
      const s = [...'𓅓𓆣𓋹𓂀𓇳𓅃𓊹𓆓𓃀𓅱𓈖𓇋𓂋'];
      for (let x = 24; x < w; x += 46)
        for (let y = 30; y < h; y += 44) {
          q.fillStyle = `rgba(255,214,160,${0.02 + r() * 0.045})`;
          q.fillText(s[Math.floor(r() * s.length)]!, x, y);
        }
      grain(q, w, h, 0.14);
    });
    const f = 1 + Math.sin(this.t * 9) * 0.012 + Math.sin(this.t * 23) * 0.01;
    halo(g, p.x, p.y, 330 * this.s * f, '#e08a3c', 0.5);
    halo(g, p.x, p.y, 130 * this.s * f, '#ffd391', 0.35);
    this.inBox(g, () => {
      const n = this.nom.signes.length,
        a = this.case(0),
        z = this.case(n - 1),
        pas = Math.min(56, 452 / n),
        T = Math.min(42, pas * 0.86);
      g.fillStyle = 'rgba(12,14,28,.42)';
      boite(g, a.x - 48, a.y - pas * 0.75, 96, z.y - a.y + pas * 1.5, 48);
      g.fill();
      this.cartouche(g, a.x, a.y - pas * 0.75, z.y + pas * 0.75, 96, 0.85);
      this.nom.signes.forEach((s, i) => {
        const c = this.case(i),
          k = this.allume[i]!,
          muet = this.nom.sons[i] === '·',
          d = Math.hypot(this.vue.x - c.x, this.vue.y - c.y),
          j = clamp(1.25 - d / 330, 0.35, 1);
        if (k > 0 && !muet) halo(g, c.x, c.y, T * 0.95, '#ffb14e', k * 0.42);
        texte(g, s, c.x, c.y + 2, T, mix('#8d7f73', muet ? '#a89684' : '#ffe3ab', Math.max(k, j * 0.45)), { f: 'h' });
        const vise =
          this.prise &&
          Math.hypot((c.x - this.prise.x) * 0.55, c.y - this.prise.y) < pas * 0.5 &&
          !this.su.has(s) &&
          !muet;
        g.strokeStyle = rgba(OR, k > 0 ? 0 : vise ? 1 : 0.3);
        g.lineWidth = vise ? 2.5 : 1.4;
        if (!muet && k === 0) {
          boite(g, c.x + 62, c.y - 15, 30, 30, 8);
          g.stroke();
        }
        if (k > 0) {
          const L = this.lu,
            tx = c.x + 77 - (1 - Math.min(1, k)) * 20;
          texte(
            g,
            this.nom.sons[i]!,
            tx,
            c.y + 1,
            25 + 5 * Math.sin(Math.PI * clamp(L * n - i, 0, 1)),
            rgba(muet ? '#a89684' : '#ffe9c0', k),
          );
        }
      });
      if (!this.manche) this.rosette(g);
      // les noms déjà lus restent sous les yeux : ce sont eux, le dictionnaire
      NOMS.slice(0, this.manche).forEach((q, m) => {
        const x = -150 + m * 62,
          H = 26,
          y0 = -62 - ((q.signes.length - 1) * H) / 2;
        this.cartouche(g, x, y0 - 20, y0 + (q.signes.length - 1) * H + 20, 36, 0.4);
        q.signes.forEach((s, i) => {
          texte(g, s, x, y0 + i * H + 1, 20, '#cbb08a', { f: 'h' });
          texte(g, q.sons[i]!, x + 27, y0 + i * H + 1, 14, '#ffe9c0');
        });
      });
      if (this.lu > 0) texte(g, tx(NOMS_LUS[this.manche]!), 0, 266, 36, rgba('#ffe9c0', clamp(this.lu * 1.6 - 0.6)));
      for (const l of this.lettres) {
        if (l.y > 400) continue;
        const pr = l === this.prise;
        if (pr) halo(g, l.x, l.y, 52, '#ffb14e', 0.8);
        const c = l.rouge > 0 ? mix('#e9d3ab', '#c4553c', l.rouge) : pr ? '#fff0cd' : '#e9d3ab';
        this.jeton(g, l.x + Math.sin(l.rouge * 30) * l.rouge * 5, l.y, l.s, c, pr ? 25 : 22);
      }
    });
  }
}
