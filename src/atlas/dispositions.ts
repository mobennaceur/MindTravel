/* L'atlas range les mêmes points de six façons. Ces fonctions ne font que calculer des places : elles s'essaient sans écran. */
import { CIVS, POINTS, THEMES, GENS, DECOUVERTES, type Point } from '../game/contenu.ts';
import type { Txt } from '../game/i18n.ts';

export type Vue = 'lieux' | 'epoques' | 'savoirs' | 'inventions' | 'gens' | 'fils';
export const VUES: Vue[] = ['lieux', 'epoques', 'savoirs', 'inventions', 'gens', 'fils'];
export interface Place {
  x: number;
  y: number;
}
export interface Groupe {
  /** Savoir suivi, pour les fils. */ k?: string;
  nom: Txt;
  y: number;
  ids: string[];
}
export interface Dispo {
  l: number;
  h: number;
  places: Record<string, Place>;
  groupes: Groupe[];
  /** Fils tendus entre des points. */ fils: [string, string][];
}
const jouable = new Set(DECOUVERTES.map((d) => d.id));
export function groupes(v: Exclude<Vue, 'lieux'>): { nom: Txt; pts: Point[]; k?: string }[] {
  const par = (l: Point[]) => [...l].sort((a, b) => a.annee - b.annee);
  if (v === 'epoques')
    return THEMES.epoques.map((e, i) => ({
      nom: e.nom,
      pts: par(POINTS.filter((p) => p.annee < e.avant && (!i || p.annee >= THEMES.epoques[i - 1]!.avant))),
    }));
  if (v === 'inventions')
    return Object.entries(THEMES.usages).map(([k, nom]) => ({ nom, pts: par(POINTS.filter((p) => p.usage === k)) }));
  if (v === 'gens') {
    const g = Object.entries(GENS).map(([k, nom]) => ({ nom, pts: par(POINTS.filter((p) => p.gens.includes(k))) }));
    return g.sort((a, b) => a.pts[0]!.annee - b.pts[0]!.annee);
  }
  // savoirs : par domaine ; fils : les mêmes histoires, tendues d'un bout à l'autre du temps
  return Object.entries(THEMES.domaines).map(([k, nom]) => ({
    nom,
    ...(v === 'fils' ? { k } : {}),
    pts: par(
      POINTS.filter((p) => p.domaine === k || (v === 'fils' && ((p as { fils?: string[] }).fils ?? []).includes(k))),
    ),
  }));
}
/** Hauteur d'une ligne, selon le nombre de lignes de texte de la plus longue des deux langues. */
function haut(p: Point, col: number) {
  const L = Math.min(col, 500) - 134,
    n = (s: string, k: number) => Math.ceil((s.length * k) / L),
    c = CIVS.find((x) => x.id === p.civ)!,
    j = jouable.has(p.id);
  return Math.max(
    j ? 64 : 48,
    ...(['fr', 'en'] as const).map(
      (l) => n(p.titre[l], j ? 9.6 : 8.4) * (j ? 23 : 21) + n(`${c.court[l]}, ${p.date[l]}`, 7.5) * 19 + 4,
    ),
  );
}
/** Listes groupées : une ligne par point, qui serpente doucement. */
export function dispose(v: Exclude<Vue, 'lieux'>, l: number): Dispo {
  const places: Record<string, Place> = {},
    gs: Groupe[] = [],
    fils: [string, string][] = [],
    col = Math.min(l, 560),
    x0 = (l - col) / 2;
  let y = 24;
  for (const [n, g] of groupes(v).entries()) {
    if (!g.pts.length) continue;
    gs.push({ nom: g.nom, y, ids: g.pts.map((p) => p.id), ...(g.k ? { k: g.k } : {}) });
    y += 58;
    g.pts.forEach((p, i) => {
      const H = haut(p, col);
      // un même point peut servir dans deux fils : chaque passage a sa place
      const k = places[p.id] ? `${p.id}~${n}` : p.id;
      places[k] = { x: x0 + 52 + Math.sin(i * 1.25 + n) * 15, y: y + H / 2 };
      if (i) {
        const a = g.pts[i - 1]!.id;
        fils.push([places[`${a}~${n}`] ? `${a}~${n}` : a, k]);
      }
      y += H + 10;
    });
    y += 26;
  }
  return { l, h: y + 40, places, groupes: gs, fils };
}
/** Carte : longitude et latitude vers des points, à raison de k unités par degré. */
export const CARTE = { ouest: -118, est: 152, nord: 72, sud: -36 };
export const surCarte = (lat: number, lon: number, k: number): Place => ({
  x: (lon - CARTE.ouest) * k,
  y: (CARTE.nord - lat) * k * 1.12,
});
/** Chaque point reste à sa vraie place ; c'est son nom qui change de côté. */
export function carte(k: number): Dispo {
  return {
    l: (CARTE.est - CARTE.ouest) * k,
    h: (CARTE.nord - CARTE.sud) * k * 1.12,
    places: Object.fromEntries(CIVS.map((c) => [c.id, surCarte(c.lat, c.lon, k)])),
    groupes: [],
    fils: [],
  };
}
