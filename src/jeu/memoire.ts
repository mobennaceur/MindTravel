/* Ce que l'appareil retient : la progression et les réglages. Rien ne sort du téléphone. */
import type { Hero } from './heros.ts';
import { RANG_MAX } from './heros.ts';

export type Fini = { e: [boolean, boolean, boolean]; part: number; t: number };
export type Sauve = {
  tesselles: number;
  rangs: Record<Hero, number>;
  choisi: Hero;
  niveaux: (Fini | null)[];
  vus: string[];
};
export type Reglages = { son: boolean; musique: boolean; langue: 'fr' | 'en' };
export const NB = 7;
const CLE = 'mindtravel.5.partie',
  CLE_R = 'mindtravel.5.reglages';

export const neuve = (): Sauve => ({
  tesselles: 0,
  rangs: { zaya: 1, himil: 0, modeste: 0 },
  choisi: 'zaya',
  niveaux: Array(NB).fill(null),
  vus: [],
});
const entier = (x: unknown, a: number, b: number, d: number) =>
  typeof x === 'number' && isFinite(x) ? Math.min(b, Math.max(a, Math.round(x))) : d;
/** Relit sans jamais faire confiance : une sauvegarde abîmée ne doit pas empêcher de jouer. */
export function relit(t: string | null): Sauve {
  const s = neuve();
  try {
    const o = JSON.parse(t ?? 'null') as Partial<Sauve> | null;
    if (!o || typeof o !== 'object') return s;
    s.tesselles = entier(o.tesselles, 0, 999999, 0);
    for (const k of ['zaya', 'himil', 'modeste'] as const)
      s.rangs[k] = entier(o.rangs?.[k], k === 'zaya' ? 1 : 0, RANG_MAX, s.rangs[k]);
    if (o.choisi && s.rangs[o.choisi]) s.choisi = o.choisi;
    if (Array.isArray(o.niveaux))
      for (let i = 0; i < NB; i++) {
        const n = o.niveaux[i];
        if (n && Array.isArray(n.e))
          s.niveaux[i] = {
            e: [true, !!n.e[1], !!n.e[2]],
            part: Math.min(1, Math.max(0, Number(n.part) || 0)),
            t: Number(n.t) || 0,
          };
      }
    if (Array.isArray(o.vus)) s.vus = o.vus.filter((x) => typeof x === 'string').slice(0, 60);
  } catch {
    /* illisible : on repart de zéro */
  }
  return s;
}
const lit = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const ecrit = (k: string, v: unknown) => {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {
    /* navigation privée : la partie vit le temps de la page */
  }
};
export const partie: Sauve = relit(lit(CLE));
export const garde = () => ecrit(CLE, partie);
export function efface() {
  Object.assign(partie, neuve());
  garde();
}
export const vu = (k: string) => partie.vus.includes(k);
export function voit(k: string) {
  if (vu(k)) return false;
  partie.vus.push(k);
  garde();
  return true;
}
const CLE_C = 'mindtravel.5.encours';
/** Le téléphone reprend parfois la 3D à une page cachée. La page se relance ; ceci lui dit où elle en était. */
export function noteReprise(i: number, tesselles: number) {
  try {
    sessionStorage.setItem(CLE_C, JSON.stringify({ i, tesselles, t: Date.now() }));
  } catch {
    /* tant pis : on repartira de l'accueil */
  }
}
export function reprise() {
  try {
    const c = JSON.parse(sessionStorage.getItem(CLE_C) ?? 'null') as { i: number; tesselles: number; t: number } | null;
    sessionStorage.removeItem(CLE_C);
    if (c && Date.now() - c.t < 1800000 && ouvert(entier(c.i, 0, NB - 1, 0)))
      return { i: entier(c.i, 0, NB - 1, 0), tesselles: entier(c.tesselles, 0, 999, 0) };
  } catch {
    /* illisible */
  }
  return null;
}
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
export const gardeReglages = () => ecrit(CLE_R, reglages);

/** Le premier niveau pas encore fini, ou le dernier. */
export const suivant = (s: Sauve = partie) => {
  const i = s.niveaux.findIndex((n) => !n);
  return i < 0 ? NB - 1 : i;
};
export const ouvert = (i: number, s: Sauve = partie) => i === 0 || !!s.niveaux[i - 1];
export const etoiles = (s: Sauve = partie) => s.niveaux.reduce((n, x) => n + (x ? x.e.filter(Boolean).length : 0), 0);
/** Range un niveau fini. Rend ce qui est gagné pour la première fois. */
export function range(
  s: Sauve,
  i: number,
  e: [boolean, boolean, boolean],
  part: number,
  t: number,
  tesselles: number,
  gagne?: Hero,
) {
  const a = s.niveaux[i],
    neuves = e.map((x, k) => x && !a?.e[k]).filter(Boolean).length,
    prime = neuves * (25 + i * 8);
  s.niveaux[i] = {
    e: e.map((x, k) => x || !!a?.e[k]) as Fini['e'],
    part: Math.max(part, a?.part ?? 0),
    t: a?.t ? Math.min(a.t, t) : t,
  };
  s.tesselles += tesselles + prime;
  let heros: Hero | null = null;
  if (gagne && !s.rangs[gagne]) {
    s.rangs[gagne] = Math.max(1, Math.min(4, s.rangs[s.choisi] - 1));
    heros = gagne;
  }
  return { neuves, prime, heros, premiere: !a };
}
