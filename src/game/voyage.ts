/* Le fil du jeu : où l'on est, où l'on peut aller, ce qui est acquis. */
import { computed, signal } from '@preact/signals';
import { Experience, Scene, consigne, finie, manches, type G } from '../core/scene.ts';
import type { Moteur } from '../core/moteur.ts';
import { clamp } from '../core/math.ts';
import { PAYSAGES, voile } from '../art/paysages.ts';
import { C, ciel, etoiles, fond, grain, oiseaux } from '../art/peinture.ts';
import { EXPERIENCES } from '../experiences/registre.ts';
import { DECOUVERTES, civ, dec } from './contenu.ts';
import { edit, save } from './state.ts';
import { musique, silence, son } from '../sound/audio.ts';

export type Lieu = 'titre' | 'atlas' | 'monde' | 'jeu' | 'musee';
export const lieu = signal<Lieu>('titre');
export const monde = signal('egypte');
export const jeu = signal<string | null>(null);
export type Feuille = null | { k: 'fiche' | 'avenir'; id: string } | { k: 'reglages' | 'installer' | 'credits' };
export const feuille = signal<Feuille>(null);
export const install = signal<{ ios: boolean; standalone: boolean; prompt: (() => void) | null }>({
  ios: false,
  standalone: false,
  prompt: null,
});
export const offline = signal<'non' | 'encours' | 'oui'>('non');
export const update = signal<(() => void) | null>(null);

export const acquis = (id: string) => save.value.found.includes(id);
/** Première découverte pas encore faite, dans l'ordre du voyage. */
export const suivante = computed(() => DECOUVERTES.find((d) => !save.value.found.includes(d.id)) ?? null);

/** Fil suivi en ce moment : un savoir, d'une civilisation à l'autre. */
export const fil = signal<string | null>(null);
/** Découvertes jouables d'un fil, de la plus ancienne à la plus récente. */
export const surLeFil = (k: string) =>
  DECOUVERTES.filter((d) => d.domaine === k || d.fils.includes(k)).sort((a, b) => a.annee - b.annee);
export function suivre(k: string) {
  const l = surLeFil(k),
    d = l.find((x) => !acquis(x.id)) ?? l[0];
  if (!d) return;
  joue(d.id);
  fil.value = k;
}

let m!: Moteur;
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
    if (this.effets.length < 8) this.effets.push({ k, x, y, t: 0 });
    son(eau ? 'creuse' : 'cran');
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
class Decor extends Paysage {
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
/** Ouverture : les trois mondes se succèdent lentement. */
class Ouverture extends Paysage {
  private l = ['egypte', 'grece', 'rome'];
  ici() {
    return this.l[Math.floor(this.t / 7) % 3]!;
  }
  draw(g: G) {
    const k = clamp((this.t % 7) - 5.4, 0, 1.6) / 1.6;
    PAYSAGES[this.ici()]!(g, this.w, this.h, this.t);
    if (k > 0) {
      g.save();
      g.globalAlpha = k * k * (3 - 2 * k);
      PAYSAGES[this.l[(Math.floor(this.t / 7) + 1) % 3]!]!(g, this.w, this.h, this.t);
      g.restore();
    }
    this.reponses(g);
    voile(g, this.w, this.h, C.encre, 0.55, 0.5);
  }
}
class Nuit extends Scene {
  draw(g: G) {
    fond(g, 'nuit', this.w, this.h, (q) => {
      ciel(q, this.w, this.h, [0, '#0f2230'], [0.55, '#1a3a4a'], [1, '#10242f']);
      grain(q, this.w, this.h, 0.08);
    });
    etoiles(g, this.w, this.h, 60, 5, this.t);
  }
}
const quitte = () => {
  silence();
  consigne.value = null;
  manches.value = null;
  finie.value = null;
  jeu.value = null;
  feuille.value = null;
};
export function brancher(x: Moteur) {
  m = x;
  m.pose(new Ouverture());
  musique('atlas');
}
export function titre() {
  fil.value = null;
  m.va(
    () => new Ouverture(),
    C.encre,
    () => {
      quitte();
      lieu.value = 'titre';
    },
  );
}
export function atlas() {
  fil.value = null;
  son('page');
  m.va(
    () => new Nuit(),
    C.encre,
    () => {
      quitte();
      lieu.value = 'atlas';
      musique('atlas');
    },
  );
}
export function musee() {
  fil.value = null;
  son('page');
  m.va(
    () => new Nuit(),
    C.encre,
    () => {
      quitte();
      lieu.value = 'musee';
      musique('atlas');
    },
  );
}
export function versMonde(c: string) {
  fil.value = null;
  son('page');
  m.va(
    () => new Decor(c),
    civ(c).teinte,
    () => {
      quitte();
      monde.value = c;
      lieu.value = 'monde';
      musique(c);
    },
  );
}
/** Ouvre une expérience, là où elle avait été laissée. */
export function joue(id: string, manche?: number) {
  const E = EXPERIENCES[id];
  if (!E) return;
  const d = dec(id),
    c = d ? d.civ : 'atlas';
  m.va(
    () => {
      const e = new E(id),
        fait = save.value.done[id] ?? 0;
      e.onWin = (n) =>
        d &&
        edit((s) => {
          s.done[id] = Math.max(s.done[id] ?? 0, n);
          if (n >= e.de) {
            s.done[id] = e.de;
            if (!s.found.includes(id)) s.found.push(id);
          }
        });
      quitte();
      e.start(manche ?? (fait < e.de ? fait : 0));
      return e;
    },
    d ? civ(c).teinte : C.encre,
    () => {
      jeu.value = id;
      if (d) monde.value = c;
      lieu.value = 'jeu';
      musique(c);
    },
  );
}
export const experience = () => (m.scene instanceof Experience ? m.scene : null);
export const aide = () => m.scene?.show();
export const recommence = () => experience()?.recommence();
/** Après une découverte : la suivante, en passant par la page du monde quand on en change. */
export function poursuit() {
  if (jeu.value === 'fil') return musee();
  if (fil.value) {
    const l = surLeFil(fil.value),
      n = l[l.findIndex((d) => d.id === jeu.value) + 1];
    return n ? joue(n.id) : atlas();
  }
  const s = suivante.value;
  if (!s) return musee();
  if (s.civ === monde.value) joue(s.id);
  else versMonde(s.civ);
}
export function retour() {
  if (jeu.value === 'fil') musee();
  else if (lieu.value === 'jeu') versMonde(monde.value);
  else atlas();
}
