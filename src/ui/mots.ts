/* Tous les textes du jeu, en français et en anglais. Une phrase courte à la fois. */
import { reglages } from '../memoire.ts';
const M = {
  lacher: ['Lâcher', 'Let go'],
  reprendre: ['Reprendre', 'Try again'],
  continuer: ['Continuer', 'Continue'],
  arreter: ['S’arrêter ici', 'Stop here'],
  retour: ['Retour', 'Back'],
  rembobiner: ['Revenir à ce jour', 'Go back to this day'],
  // l'écart
  doigt: ['Au doigt près !', 'To the finger!'],
  presque: ['Presque.', 'Almost.'],
  marque: ['marque d’écart', 'notch off'],
  marques: ['marques d’écart', 'notches off'],
  demi: ['½', '½'],
  sansJalon: ['', ''],
  // cinquante jours d'eau
  eau0: ['Le champ du batelier', 'The boatman’s field'],
  eau1: ['Deux champs, une équipe', 'Two fields, one crew'],
  eau2: ['L’escalier d’eau', 'The water stairs'],
  eau3: ['Cinquante jours d’eau', 'Fifty days of water'],
  but0: ['Vide le bassin pour qu’on puisse semer.', 'Empty the basin so we can sow.'],
  but1: ['Vide les deux bassins en trois lâchers.', 'Empty both basins in three releases.'],
  but2: ['Vide les trois bassins. Aucun ne doit déborder.', 'Empty all three basins. None may overflow.'],
  but3: ['Vide cinq bassins sur six sans noyer le village.', 'Empty five of six basins without drowning the village.'],
  meryt: ['Méryt', 'Meryt'],
  khety: ['Khéty', 'Khety'],
  poseEquipe: ['Prends l’équipe. Pose-la sur la digue.', 'Pick up the crew. Drop it on the dyke.'],
  poseJalon: ['Où sera l’eau dans cinq jours ? Plante ton jalon.', 'Where will the water be in five days? Plant your stake.'],
  hautBas: ['Monte ou descends, puis lâche le jalon.', 'Move up or down, then let go of the stake.'],
  vasy: ['Ouvre les digues. On va voir si tu as raison.', 'Open the dykes. Let’s see if you are right.'],
  regle: ['Une brèche laisse passer une marque par jour. Compte !', 'A breach lets one notch through each day. Count!'],
  deborde: ['Ça déborde !', 'It’s overflowing!'],
  debordeDit: ['Il en arrivait {a}, il restait de la place pour {b}.', '{a} were coming, there was room for {b}.'],
  villageDit: ['L’eau est dans les maisons ! Vide d’abord en bas.', 'Water is in the houses! Empty the bottom first.'],
  plusDeJours: ['La saison est finie.', 'The season is over.'],
  plusDeJoursDit: ['Touche un soleil : on remonte à ce jour-là.', 'Tap a sun: we go back to that day.'],
  sec1: ['La terre respire. On sème !', 'The earth breathes. Let’s sow!'],
  sec2: ['En bas d’abord. Tu as compris avant moi.', 'Bottom first. You got it before me.'],
  sec3: ['Ce qui entre doit pouvoir sortir. Voilà tout.', 'What comes in must get out. That’s all.'],
  sec4: ['Six familles mangeront cette année.', 'Six families will eat this year.'],
  sec5: ['Cinq familles mangeront. On partagera.', 'Five families will eat. We will share.'],
  fleuveEntre: ['Regarde : le fleuve est plus haut. Il entre !', 'Look: the river is higher. It’s coming in!'],
} satisfies Record<string, [string, string]>;
export type Mot = keyof typeof M;
export const mot = (k: Mot, v?: Record<string, string | number>) => {
  let s: string = M[k][reglages.langue === 'en' ? 1 : 0];
  if (v) for (const [a, b] of Object.entries(v)) s = s.replace(`{${a}}`, String(b));
  return s;
};
