/* L'Égypte de Khéops : cinq petits niveaux, une idée chacun. */
import textes from '../../../content/egypte.json';
import type { World } from '../index.ts';
import { Levier } from './levier.ts';
import { Marche } from './marche.ts';
import { Nil } from './nil.ts';
import { Pyramide } from './pyramide.ts';
import { Signes } from './signes.ts';

export const egypte: World = {
  id: 'egypte',
  levels: [
    { id: 'levier', of: 3, make: (o) => new Levier(o) },
    { id: 'signes', of: 3, make: (o) => new Signes(o) },
    { id: 'nil', of: 3, make: (o) => new Nil(o) },
    { id: 'marche', of: 3, make: (o) => new Marche(o) },
    { id: 'pyramide', of: 3, make: (o) => new Pyramide(o) },
  ],
  bonus: 'boite',
  finds: textes as unknown as World['finds'],
};
