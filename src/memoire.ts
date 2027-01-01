/* Ce que l'appareil retient : les réglages, l'avancée, et chaque prévision du joueur. Rien ne sort du téléphone. */
export type Reglages = { son: boolean; langue: 'fr' | 'en'; gauche: boolean };
const CLE = 'mindtravel.7.partie',
  CLE_R = 'mindtravel.7.reglages';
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
    return false;
  } // navigation privée : la partie vit le temps de la page
};
const langue0 = (): 'fr' | 'en' => (/^fr/i.test(globalThis.navigator?.language ?? 'fr') ? 'fr' : 'en');
export const reglages: Reglages = { son: true, langue: langue0(), gauche: false };
try {
  const r = JSON.parse(lit(CLE_R) ?? lit('mindtravel.5.reglages') ?? 'null') as Partial<Reglages> | null;
  if (r) {
    if (typeof r.son === 'boolean') reglages.son = r.son;
    if (typeof r.gauche === 'boolean') reglages.gauche = r.gauche;
    if (r.langue === 'fr' || r.langue === 'en') reglages.langue = r.langue;
  }
} catch {
  /* réglages par défaut */
}
export const gardeReglages = () => ecrit(CLE_R, JSON.stringify(reglages));

export type NomSavoir = 'marque' | 'bassin' | 'sol';
/** Une prévision : l'écart, en unités de la mission ; neuf : un cas jamais vu ; aide : quelqu'un a soufflé. */
export type Preuve = { s: NomSavoir; m: string; e: number; neuf: boolean; aide: boolean; t: number };
export type Partie = {
  v: 7;
  vu: boolean;
  faits: string[];
  champ: number;
  preuves: Preuve[];
  applique: NomSavoir[];
  /** Le plus petit nombre de jours, champ par champ. */ mieux: Record<string, number>;
  /** Ce que la ville a déjà rallumé. */ lumieres: number;
};
const neuve = (): Partie => ({ v: 7, vu: false, faits: [], champ: 0, preuves: [], applique: [], mieux: {}, lumieres: 0 });
export function lisPartie(): Partie {
  try {
    const o = JSON.parse(lit(CLE) ?? 'null') as Partie | null;
    if (o && o.v === 7 && Array.isArray(o.faits) && Array.isArray(o.preuves)) return { ...neuve(), ...o };
  } catch {
    /* sauvegarde illisible : on repart du début */
  }
  return neuve();
}
export const gardePartie = (p: Partie) => ecrit(CLE, JSON.stringify({ ...p, preuves: p.preuves.slice(-200) }));
export const effacePartie = () => {
  try {
    localStorage.removeItem(CLE);
  } catch {
    /* rien à effacer */
  }
};
