/* Ce que l'appareil retient : les réglages et la cité. Rien ne sort du téléphone. */
export type Reglages = { son: boolean; musique: boolean; langue: 'fr' | 'en' };
const CLE = 'mindtravel.6.egypte',
  CLE_R = 'mindtravel.5.reglages';
const lit = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const ecrit = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v);
    return true;
  } catch {
    return false; // navigation privée : la partie vit le temps de la page
  }
};
const langue0 = (): 'fr' | 'en' => (/^fr/i.test(globalThis.navigator?.language ?? 'fr') ? 'fr' : 'en');
export const reglages: Reglages = { son: true, musique: true, langue: langue0() };
try {
  const r = JSON.parse(lit(CLE_R) ?? 'null') as Partial<Reglages> | null;
  if (r) {
    if (typeof r.son === 'boolean') reglages.son = r.son;
    if (typeof r.musique === 'boolean') reglages.musique = r.musique;
    if (r.langue === 'fr' || r.langue === 'en') reglages.langue = r.langue;
  }
} catch {
  /* réglages par défaut */
}
export const gardeReglages = () => ecrit(CLE_R, JSON.stringify(reglages));

export type Partie = { v: 1; t: number; cite: string; histoire: unknown; cam?: number[] };
export function lisPartie(): Partie | null {
  try {
    const o = JSON.parse(lit(CLE) ?? 'null') as Partie | null;
    return o && o.v === 1 && typeof o.cite === 'string' ? o : null;
  } catch {
    return null;
  }
}
export const gardePartie = (p: Partie) => ecrit(CLE, JSON.stringify(p));
export function effacePartie() {
  try {
    localStorage.removeItem(CLE);
    // la version précédente gardait la sienne à part : elle ne sert plus
    localStorage.removeItem('mindtravel.5.partie');
  } catch {
    /* rien à effacer */
  }
}
