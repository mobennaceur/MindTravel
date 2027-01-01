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
  paume: ['paume d’écart', 'palm off'],
  paumes: ['paumes d’écart', 'palms off'],
  partir: ['Partir', 'Go'],
  // la nuit des marques
  nuit: ['La nuit des marques', 'The night of the marks'],
  nuitBut: ['Ramène les neuf au quai. Trois par voyage.', 'Bring all nine to the quay. Three per trip.'],
  nuit1: ['Tire la barque ! Ils sont neuf sur les toits.', 'Pull the boat! There are nine of them on the roofs.'],
  nuit2: ['Voilà ce que l’eau gagne en un voyage. Et au prochain ?', 'That is what the water gains in one trip. And the next one?'],
  unVoyage: ['1 voyage', '1 trip'],
  nuit3: ['Ta ligne rouge est sur toutes les maisons. Qui passe en premier ?', 'Your red line is on every house. Who goes first?'],
  nuit4: ['On les repêche. Ta ligne rouge passait au-dessus de ce toit.', 'We are fishing them out. Your red line was above that roof.'],
  nuit4b: ['On les repêche. Ta ligne rouge était trop basse.', 'We are fishing them out. Your red line was too low.'],
  nuit5: ['Ces traits, sur le temple… L’eau est déjà montée jusque-là.', 'Those lines on the temple… The water has been up there before.'],
  nuit6: ['Elle reviendra l’an prochain. Et elle viendra de plus haut.', 'It will be back next year. And it will come from higher up.'],
  ouEau: ['Où sera l’eau ?', 'Where will the water be?'],
  ouEauBut: ['Fais glisser le jalon, puis pars.', 'Slide the stake, then go.'],
  aLeau: ['À l’eau !', 'Overboard!'],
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
  debordeDit: ['{a} marques arrivaient. Il restait de la place pour {b}.', '{a} notches were coming. There was room for {b}.'],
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
  // l'espace avant ! ? : ; ne se coupe pas en français
  if (reglages.langue !== 'en') s = s.replace(/ ([!?:;])/g, '\u00a0$1');
  if (v) for (const [a, b] of Object.entries(v)) s = s.replace(`{${a}}`, String(b));
  return s;
};
