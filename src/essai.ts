/* Banc de montage : regarder la machine sous tous les angles, sans jouer. Jamais livré. */
import { charge } from './moteur/matieres.ts';
import { Vue, type Cadre } from './moteur/vue.ts';
import { decor, reflets } from './machine/decor.ts';
import { coffre } from './machine/coffre.ts';
import { chouette } from './machine/chouette.ts';
import { fontaine, cadran } from './machine/fontaine.ts';
import { temple } from './machine/temple.ts';
import * as T from 'three';

const vue = new Vue(document.getElementById('jeu') as HTMLCanvasElement);
const m = await charge(),
  d = decor(m),
  c = coffre(m),
  o = chouette(m),
  f = fontaine(m),
  k = cadran(m),
  q = temple(m, await new T.TextureLoader().loadAsync('matieres/passage-vide.webp'), d.etincelles);
vue.rendu.localClippingEnabled = true;
k.g.position.z = 0.0;
c.bascule.add(k.g);
f.piece.visible = true;
f.piece.position.copy(f.rebord);
o.g.position.set(0, 0.7, 0.72);
vue.scene.environment = reflets(vue.rendu);
vue.scene.environmentIntensity = 0.9;
vue.scene.add(d.g, c.g, o.g, f.g, q.g);
d.jour = 1;
d.balaye = false;
Object.assign(globalThis, {
  B: {
    vue,
    T,
    o,
    f,
    k,
    q,
    m,
    d,
    c,
    photo(k: Cadre, n = 60) {
      vue.taille();
      vue.pose(k);
      vue.avance(0.016);
      d.avance(0.016, vue.camera);
      for (let i = 0; i < n; i++) {
        o.avance(0.03, vue.camera.position);
        f.avance(0.03);
        q.avance(0.03);
      }
      vue.scene.updateMatrixWorld(true);
      vue.dessine();
      return vue.rendu.info.render;
    },
  },
});
