/* L'atelier des niveaux : une partie dont on tient l'horloge, pour la regarder image par image. */
import * as T from 'three';
import { chargeModeles } from '../../src/moteur/modeles.ts';
import { Vue } from '../../src/moteur/vue.ts';
import { Partie } from '../../src/jeu/partie.ts';
import { Vitrine } from '../../src/jeu/vitrine.ts';
import type { Hero } from '../../src/jeu/heros.ts';

const toile = document.getElementById('c') as HTMLCanvasElement;
await chargeModeles('/modeles.bin');
const vue = new Vue(toile),
  scene = new T.Scene();
scene.add(vue.soleil, vue.soleil.target);
let p: Partie;
const G = globalThis as unknown as Record<string, unknown>;
G.ouvre = (i: number, h: Hero, rang: number) => {
  p?.libere_();
  const dit: string[] = [];
  p = new Partie(vue, scene, i, h, rang, { don: (l) => (G.offre ? (G.offre as (l: unknown) => void)(l) : p.choisit(l[0])), fin: (b) => dit.push(JSON.stringify(b)), avis: (q) => dit.push(q), son: () => {} });
  G.p = p;
  G.dit = dit;
};
G.pas = (n: number, x = 0, z = 0, dt = 1 / 60) => {
  for (let i = 0; i < n; i++) p.avance(dt, x, z);
};
G.vitrine = (k: Hero, vivant = true, cadre: 'accueil' | 'heros' = 'accueil') => {
  const v = new Vitrine(vue, scene, true);
  v.cadre = cadre;
  v.montre();
  v.ecran();
  v.heros(k, vivant, false);
  G.v = v;
};
G.vue = vue;
G.image = () => {
  vue.rendu.render(scene, vue.camera);
  return [vue.rendu.info.render.triangles, vue.rendu.info.render.calls];
};
document.title = 'prêt';
