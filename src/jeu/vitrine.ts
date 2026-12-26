/* L'accueil et la page des héros : une terrasse au bord de la mer, un socle, le héros choisi. Au lancement, la couleur part de ses pieds. */
import * as T from 'three';
import { entre } from '../moteur/calcul.ts';
import { couleur, Effets } from '../moteur/effets.ts';
import { Lot } from '../moteur/lot.ts';
import { lumiere } from '../moteur/matiere.ts';
import type { Vue } from '../moteur/vue.ts';
import { Figure } from '../moteur/figure.ts';
import { HEROS, type Hero } from './heros.ts';
import { Monde } from './monde.ts';
import * as M from './mosaiques.ts';
import type { Niveau } from './niveaux.ts';

const TERRASSE: Niveau = {
  ere: 'carthage',
  nom: ['', ''],
  plan: [
    '                     ',
    '                     ',
    '                     ',
    '    .............    ',
    '   ...............   ',
    '   ....P.....P....   ',
    '   ...............   ',
    '  .................  ',
    '  .................  ',
    '  .................  ',
    '  a.......@.......b  ',
    '  .................  ',
    '  .................  ',
    '   ...............   ',
    '   o.............o   ',
    '    .............    ',
    '      .........      ',
    '                     ',
  ],
  autour: [
    ['navire', 6.4, -7, 62],
    ['navire', 15.6, -19, -70],
    ['tour', 3.2, -30, 0],
    ['maison', 6.4, -31, 8],
    ['loge', -0.4, -30, 0],
    ['maison', -3.8, -31, -8],
  ],
  vagues: {},
  stele: { vie: 1, quoi: 't', tous: 9, max: 0 },
  force: 1,
  dessin: {
    fond: 'creme',
    filets: ['blanc', 'bleu', 'blanc', 'bleu', 'or'],
    peint(c, W, H) {
      M.vagues(c, W, H, 'azur', 2.8);
      M.rosace(c, 10.5, 10.5, 5, 16, ['cuite', 'creme', 'turq', 'or']);
      M.dauphin(c, 5.4, 13.2, 0.5, 0.3);
      M.dauphin(c, 15.6, 13.2, 0.5, -0.3, true);
    },
  },
  vrai: ['', ''],
};
const H0 = 0.62;
export class Vitrine {
  readonly monde: Monde;
  readonly scene = new T.Group();
  private fx = new Effets();
  private f: Figure | null = null;
  private k: Hero | null = null;
  private t = 0;
  private saut = 0;
  private quand = 4;
  private part = 0;
  private fond: T.CanvasTexture;
  private vivant = true;
  /** Cadre : 'accueil' de loin, 'heros' plus près. */
  cadre: 'accueil' | 'heros' = 'accueil';
  constructor(
    private vue: Vue,
    private fondDe: T.Scene,
    eveille: boolean,
  ) {
    lumiere.temps.value = 0;
    this.monde = new Monde(TERRASSE, eveille);
    const s = new Lot('podium', 1, { pose: true });
    s.met(10.5, H0, 10.5, 0, 0.86);
    this.scene.add(this.monde.groupe, s.fixe().o, this.fx.groupe);
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 1024;
    const g = c.getContext('2d')!,
      d = g.createLinearGradient(0, 0, 0, 1024);
    d.addColorStop(0, '#1c7ad8');
    d.addColorStop(0.14, '#4fb0ee');
    d.addColorStop(0.255, '#c4ebf2');
    d.addColorStop(1, '#c4ebf2');
    g.fillStyle = d;
    g.fillRect(0, 0, 512, 1024);
    // des nuages ronds, posés sur l'horizon
    for (const [x, y, e] of [
      [60, 262, 1.25],
      [250, 266, 0.7],
      [455, 258, 1.4],
      [350, 150, 0.55],
      [120, 92, 0.6],
    ]) {
      const l = [
        [-60, 0, 34],
        [-24, -20, 40],
        [22, -30, 46],
        [62, -6, 34],
        [0, 0, 44],
        [92, 4, 20],
        [-92, 6, 18],
      ];
      for (const [k, dy] of [
        ['#a9d8ec', 7],
        ['#ffffff', 0],
      ] as const) {
        g.save();
        g.beginPath();
        g.rect(0, 0, 512, y);
        g.clip();
        g.fillStyle = k;
        g.beginPath();
        for (const [a, b, r] of l)
          (g.moveTo(x + a * e + r * e, y + (b + dy) * e),
            g.arc(x + a * e, y + (b + dy) * e - (k === '#ffffff' ? 8 * e : 0), r * e, 0, 7));
        g.fill();
        g.restore();
      }
    }
    this.fond = new T.CanvasTexture(c);
    this.fond.colorSpace = T.SRGBColorSpace;
    if (eveille) this.part = 1;
    else this.quand = 1.1;
  }
  montre() {
    this.monde.sert(this.fondDe);
    this.fondDe.background = this.fond;
    lumiere.brume.value.set('#bfe6ee');
    lumiere.brumePres.value = 34;
    lumiere.brumeLoin.value = 66;
    lumiere.soleil.value.set(-0.5, 0.7, 0.62).normalize();
    this.fondDe.add(this.scene);
    this.place();
    this.vue.saute();
  }
  cache() {
    this.scene.removeFromParent();
    lumiere.brumePres.value = 200;
    lumiere.brumeLoin.value = 400;
  }
  /** Place la caméra : le héros se tient dans la partie libre de l'écran. */
  place() {
    const v = this.vue,
      large = v.camera.aspect > 0.8,
      p = this.cadre === 'heros';
    v.but.set(10.5 + (large && p ? 1.2 : 0), large ? 1.7 : p ? 0.42 : 1.5, 10.5);
    v.largeur = large ? (p ? 3.3 : 3.8) : p ? 3.7 : 3.75;
    v.incline = 0.2;
    v.tour = 0;
  }
  heros(k: Hero, vivant: boolean, anime = true) {
    if (this.k === k && this.vivant === vivant) return;
    this.f?.libere();
    this.k = k;
    this.vivant = vivant;
    const h = HEROS[k],
      f = (this.f = new Figure(k, h.flotte, { TACHES: '' }));
    f.tient(h.arme);
    f.joue('repos');
    f.objet.position.set(10.5, H0, 10.5);
    f.objet.scale.setScalar(h.taille);
    f.vie = vivant ? 1 : 0;
    this.scene.add(f.objet);
    for (let i = 0; i < 10; i++) f.avance(0.03);
    if (!anime) return;
    this.saut = 0.42;
    this.fx.marque(2, 10.5, 10.5, 7, 7, 0.45, couleur('#fff2c4'), { y: H0 + 0.05 });
    this.fx.eclate(10.5, 1, 10.5, 12, 4);
  }
  /** On touche le héros : il répond. */
  salue() {
    if (!this.f || !this.vivant || this.f.occupe) return false;
    this.f.geste(['bravo', 'abat', 'tourne'][(Math.random() * 3) | 0], { vitesse: 1.3, partiel: false });
    this.f.humeur = 'joie';
    this.f.tape(7);
    this.quand = this.t + 5;
    return true;
  }
  /** Un rang de plus : tout éclate autour de lui. */
  celebre() {
    this.fx.marque(2, 10.5, 10.5, 9, 9, 0.6, couleur('#ffe45c'), { y: H0 + 0.05 });
    this.fx.marque(2, 10.5, 10.5, 5, 5, 0.4, couleur('#8ff08a'), { y: H0 + 0.05 });
    this.fx.eclate(10.5, 1.4, 10.5, 34, 7);
    this.fx.bille('etoile', 10.5, 1.6, 10.5, { d: 0.3, s0: 2, s1: 5 });
    this.f?.cesse();
    this.salue();
  }
  /** Le héros se réveille : la couleur le reprend. */
  reveille() {
    this.vivant = true;
    this.eveil = 0.01;
  }
  private eveil = 0;
  avance(dt: number) {
    this.t += dt;
    lumiere.temps.value = this.t;
    const fini = this.fx.avance(dt, () => true),
      f = this.f;
    if (this.part < 1 && this.t > this.quand && this.part === 0) {
      this.part = 1;
      this.monde.tapis.retourne(10.5, 10.5, 40, true, 0.09);
      this.quand = this.t + 4;
      this.fx.marque(2, 10.5, 10.5, 24, 24, 0.9, couleur('#fff2c4'));
    }
    if (f) {
      this.saut = Math.max(0, this.saut - dt);
      const u = 1 - this.saut / 0.42;
      f.objet.position.y = H0 + Math.sin(Math.min(1, u) * Math.PI) * 0.7 * (this.saut > 0 ? 1 : 0);
      if (this.saut > 0 && this.saut - dt <= 0) f.tape(-8);
      if (this.eveil) {
        this.eveil = Math.min(1, this.eveil + dt * 0.9);
        f.vie = this.eveil;
        if (this.eveil >= 1) {
          this.eveil = 0;
          f.vie = 1;
          this.salue();
          this.fx.eclate(10.5, 1.4, 10.5, 30, 6);
        }
      }
      if (this.vivant && !this.eveil) {
        if (this.t > this.quand && !f.occupe) {
          this.quand = this.t + entre(5, 9);
          f.geste(['bravo', 'montre', 'agit'][(Math.random() * 3) | 0], { partiel: false });
        }
        f.humeur = f.occupe ? 'joie' : 'calme';
        f.avance(dt);
      } else if (this.vivant || this.t < 0.2) f.avance(dt);
      f.objet.rotation.y = Math.sin(this.t * 0.5) * 0.1 - 0.12;
    }
    this.monde.suis(this.t);
    this.monde.tapis.envoie();
    this.monde.etendue.vie(this.part);
    fini();
    this.vue.suis(dt, 6);
  }
  ecran() {
    this.fx.ecran(this.vue.w, this.vue.h);
  }
}
