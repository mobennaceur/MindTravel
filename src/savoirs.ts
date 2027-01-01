/* Ce que le jeu sait du joueur. Gagner une mission ne change aucun état à elle seule : ce sont les prévisions qui comptent. */
import type { NomSavoir, Partie } from './memoire.ts';
export type Etat = 0 | 1 | 2 | 3 | 4; // rien, découvert, compris, appliqué, maîtrisé
/** En dessous de cet écart, une prévision est juste. */
export const JUSTE: Record<NomSavoir, number> = { marque: 1, bassin: 0.6, sol: 0.1 };
const TROIS_JOURS = 3 * 86400e3;
export function etat(p: Partie, s: NomSavoir): Etat {
  const L = p.preuves.filter((x) => x.s === s);
  if (!L.length) return 0;
  let suite = 0,
    compris = -1;
  for (const x of L) {
    suite = x.e <= JUSTE[s] && x.neuf && !x.aide ? suite + 1 : x.neuf ? 0 : suite;
    if (suite >= 2 && compris < 0) compris = x.t;
  }
  if (compris < 0) return 1;
  if (!p.applique.includes(s)) return 2;
  return L.some((x) => x.m === 'lettre' && x.e <= JUSTE[s] && x.t - compris >= TROIS_JOURS) ? 4 : 3;
}
