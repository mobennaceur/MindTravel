/* Les programmes de la carte graphique, préparés une fois au démarrage et gardés : rien ne se compile en pleine partie. */
import * as T from 'three';
import { Effets } from './effets.ts';
import { Etendue } from './eau.ts';
import { Figure } from './figure.ts';
import { Lot } from './lot.ts';
import { lumiere, matiere } from './matiere.ts';
import { modeles } from './modeles.ts';
import { Tapis } from './tapis.ts';

export function gardien() {
  const g = new T.Group(),
    lot = (nom: string, o = {}) => {
      const l = new Lot(nom, 1, o);
      l.met(0, -40, 0);
      l.fin();
      return l.o;
    },
    tapis = new Tapis(1, 1, () => true, new Uint8Array(27).fill(200)),
    fx = new Effets(),
    f = new Figure('zaya', [], { TACHES: '' }),
    f2 = new Figure('frondeur');
  if (!lumiere.etat.value) tapis.sert();
  f.transparait('#fff').tient('marteline');
  for (const x of [f.objet, f2.objet, tapis.groupe]) x.position.y = -40;
  g.add(
    lot('terne'),
    lot('amphore', { pose: true }),
    lot('palmier', { pose: true, defs: { VENT: '' } }),
    new T.Mesh(modeles.borne.geo, matiere({ defs: { RIVE: '' } })),
    tapis.groupe,
    f.objet,
    f2.objet,
    new Etendue('mer', 1, 1, () => true).o,
    new Etendue('cendre', 1, 1, () => true).o,
    fx.groupe,
  );
  g.traverse((o) => {
    o.frustumCulled = false;
  });
  return g;
}
