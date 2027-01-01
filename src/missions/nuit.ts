/* La règle de la nuit : chaque voyage dure autant, donc l'eau gagne autant. Une marque par voyage. Aucun dessin ici. */
export type Toit = [x: number, y: number, hauteur: number, habitants: number];
/** Hauteurs en marques. Le toit le plus proche n'est pas le plus pressé ; le plus rentable non plus. */
export const TOITS: Toit[] = [
  [-6.0, 7.6, 3.6, 3],
  [6.2, 9.4, 1.55, 2],
  [-8.2, 22.5, 1.3, 1],
  [8.2, 27.0, 2.5, 3],
];
export const PLACES = 3,
  GAGNE = 1;
/** L'eau aux genoux, il faut nager. */
export const noye = (eau: number, hauteur: number) => eau > hauteur + 0.32;
