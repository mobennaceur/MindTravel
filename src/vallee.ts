/* La vallée : on la fait glisser du doigt, on touche un lieu, on y va. Ce qui est fait est en couleur. Ce qui n'existe pas encore est annoncé comme tel. */
import type { Ecran, Outils } from './ecran.ts';
import { LIEUX, Nil, type Lieu } from './lieux/nil.ts';
import { suite } from './ville.ts';
import { borne, suit } from './moteur/calcul.ts';
import { Camera } from './moteur/camera.ts';
import type { Doigt } from './moteur/doigt.ts';
import { PALETTE, scene, type Scene } from './moteur/encre.ts';
import { pose } from './moteur/maths.ts';
import { mot, type Mot } from './ui/mots.ts';

const NOMS: Record<Lieu['k'], Mot> = { marques: 'nuit', bassins: 'eau3', colosse: 'colosse', frontiere: 'frontiere', finale: 'finale' };
export class Vallee implements Ecran {
  scene: Scene;
  cam: Camera;
  doigt: Doigt;
  private n: Nil;
  private y: number;
  private but: number;
  private v = 0;
  private x0 = 0;
  private y0 = 0;
  private glisse = false;
  private bouge = 0;
  private choix = -1;
  private L: HTMLElement[] = [];
  constructor(private o: Outils) {
    const { e, ui, partie } = o,
      fini = (k: Lieu['k']) => partie.faits.includes(k);
    this.n = new Nil(e, fini);
    this.scene = scene({
      soleil: [-0.6, -0.5, 0.62],
      ombres: { c: [0, 70, 0], r: 130 },
      jour: 0,
      pal: { ...PALETTE, dist: [90, 190], zref: 62, etoiles: 0, horizon: [0.95, 0.1] },
    });
    this.scene.fixes = this.n.fixes;
    this.scene.vifs = this.n.vifs;
    const s = suite(partie),
      i = Math.max(
        0,
        LIEUX.findIndex((l) => l.k === (s ?? 'bassins')),
      );
    this.y = this.but = LIEUX[i]!.y;
    this.cam = new Camera(this.cadre());
    ui.titre(mot('laVallee'), mot('laValleeDit'));
    ui.sortie(() => void ui.noir(() => o.va('ville')));
    this.L = LIEUX.map((l, j) => {
      const ou = this.ouvert(l.k),
        b = document.createElement('button');
      b.className = 'lieu ' + (fini(l.k) ? 'fait' : ou ? 'ici' : 'clos');
      b.innerHTML = `<b class="t">${mot(NOMS[l.k])}</b><span>${mot(fini(l.k) ? 'fini' : ou ? 'aFaire' : this.existe(l.k) ? 'apres' : 'aVenir')}</span>`;
      b.disabled = !ou;
      b.onclick = () => this.choisit(j);
      ui.racine.insertBefore(b, ui.racine.querySelector('.bas'));
      return b;
    });
    this.choisit(i);
    this.doigt = {
      debut: (x, y) => {
        this.glisse = true;
        this.x0 = x;
        this.y0 = y;
        this.bouge = 0;
        this.v = 0;
        o.son.reveille();
      },
      bouge: (_, y) => {
        if (!this.glisse) return;
        const d = (y - this.y0) * 0.075;
        this.y0 = y;
        this.bouge += Math.abs(d);
        this.but = borne(this.but + d, 4, 152);
        this.v = d * 60;
      },
      fin: () => {
        this.glisse = false;
        if (this.bouge > 0.4) return;
        // un toucher sur la scène : le lieu le plus proche sous le doigt
        const p = this.cam.sol(this.x0, this.y0, 1),
          j = LIEUX.findIndex((l, i) => {
            const r = this.L[i]!.getBoundingClientRect();
            return Math.hypot(p[0] - l.x, p[1] - l.y) < 9 || (this.x0 > r.left && this.x0 < r.right && this.y0 > r.top && this.y0 < r.bottom);
          });
        if (j >= 0 && this.ouvert(LIEUX[j]!.k)) this.choisit(j);
      },
    };
  }
  private existe(k: Lieu['k']) {
    return k === 'marques' || k === 'bassins';
  }
  private ouvert(k: Lieu['k']) {
    return k === 'marques' || (k === 'bassins' && this.o.partie.faits.includes('marques'));
  }
  private cadre() {
    return { de: [0, this.y - 33, 45] as [number, number, number], a: [0, this.y + 2, 0] as [number, number, number], f: 24, large: 39 };
  }
  private choisit(j: number, bouge = true) {
    const { ui, son, partie, va } = this.o,
      k = LIEUX[j]!.k;
    if (this.choix === j) return;
    if (this.choix >= 0) son.cran();
    this.choix = j;
    if (bouge) {
      this.but = LIEUX[j]!.y;
      this.v = 0;
    }
    const f = partie.faits.includes(k);
    ui.boutons([
      {
        t: mot(f ? 'rejouer' : 'jouer'),
        c: 'c1',
        f: () => {
          son.pose();
          void ui.noir(() => va(k as 'marques' | 'bassins', f ? 0 : undefined));
        },
      },
    ]);
  }
  ferme() {
    for (const b of this.L) b.remove();
    this.o.ui.sortie(null);
    for (const l of [...this.scene.fixes, ...this.scene.vifs]) l.jette();
  }
  avance(dt: number, t: number) {
    if (!this.glisse) {
      this.but = borne(this.but + this.v * dt, 4, 152);
      this.v = suit(this.v, 0, 3.5, dt);
    }
    this.y = suit(this.y, this.but, 9, dt);
    this.cam.pose(this.cadre());
    // en glissant, le bouton suit le lieu qu'on a sous les yeux
    if (this.glisse || Math.abs(this.v) > 2) {
      let m = -1;
      LIEUX.forEach((l, j) => {
        if (this.ouvert(l.k) && (m < 0 || Math.abs(l.y - this.y) < Math.abs(LIEUX[m]!.y - this.y))) m = j;
      });
      if (m >= 0 && m !== this.choix) this.choisit(m, false);
    }
    this.cam.calcule(t);
    const { partie, son } = this.o;
    this.scene.foyers = LIEUX.flatMap((l, j): [number, number, number, number][] =>
      partie.faits.includes(l.k)
        ? [[l.x, l.y, 1, 11]]
        : this.ouvert(l.k)
          ? [[l.x, l.y, 1, (j === this.choix ? 9.4 : 7) + 0.35 * Math.sin(t * 2.2)]]
          : [],
    );
    const by = this.y - 9 + 5 * Math.sin(t * 0.13),
      bx = Nil.lit(by);
    pose([bx, by, 0.05 + 0.03 * Math.sin(t * 1.4)], Math.PI / 2 - Math.atan(Nil.lit(by + 1) - bx), 1, this.n.bateau.MO);
    LIEUX.forEach((l, j) => {
      const p = this.cam.ecran([l.x, l.y - 7.6, 0.8]),
        b = this.L[j]!;
      b.style.transform = `translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px) translate(-50%,0)`;
      b.style.visibility = p[1] > 120 && p[1] < this.cam.h - 130 ? 'visible' : 'hidden';
    });
    son.eau(0.12);
    son.pluie(0);
  }
  etat() {
    return { choix: this.choix, y: this.y, lieux: LIEUX.map((l) => this.cam.ecran([l.x, l.y, 1]).slice(0, 2)) };
  }
}
