/* À chaque découverte jouable, sa scène. Une découverte absente d'ici ne peut pas être proposée au joueur. */
import type { Experience } from '../core/scene.ts';
import { Traineau } from './egypte/traineau.ts';
import { Cartouche } from './egypte/cartouche.ts';
import { Canaux } from './egypte/canaux.ts';
import { Eratosthene } from './grece/eratosthene.ts';
import { Caverne } from './grece/caverne.ts';
import { Anticythere } from './grece/anticythere.ts';
import { Aqueduc } from './rome/aqueduc.ts';
import { Voute } from './rome/voute.ts';
import { Fontaines } from './rome/fontaines.ts';
import { Fil } from './fil.ts';
export const EXPERIENCES: Record<string, new (id: string) => Experience> = {
  traineau: Traineau,
  cartouche: Cartouche,
  canaux: Canaux,
  eratosthene: Eratosthene,
  caverne: Caverne,
  anticythere: Anticythere,
  aqueduc: Aqueduc,
  voute: Voute,
  fontaines: Fontaines,
  fil: Fil,
};
