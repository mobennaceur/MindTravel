/* La règle de la nuit : chaque voyage dure autant, donc l'eau gagne autant. Une marque par voyage. Aucun dessin ici. */
export type Toit = [x: number, y: number, hauteur: number, habitants: number];
/** Hauteurs en marques. Le premier toit est seul à appeler au premier voyage. Ensuite deux appellent à la fois, et le plus éclairé des deux n'est pas le plus pressé. */
export const TOITS: Toit[] = [
  [-4.9, 7.4, 4.2, 3],
  [5.5, 11.2, 1.55, 3],
  [-0.4, 21.0, 3.3, 3],
];
/** Qui appelle, voyage après voyage. */
export const APPELS = [[0], [1, 2], [1, 2]];
export const PLACES = 3,
  GAGNE = 1;
/** L'eau passe le toit : ceux qui restent nagent. On les repêche encore, mais trempés. */
export const noye = (eau: number, hauteur: number) => eau > hauteur + 0.3;
