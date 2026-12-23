/* Troc : ce que chacun accepte, ce que chacun propose. Valeurs en chât. Seul le prix du lin (3) vient d'un document ; les autres sont inventés et présentés comme tels. */
import type { Txt } from '../../../engine/game/i18n.ts';
export type Good = 'pain' | 'biere' | 'poisson' | 'lentille' | 'aiguille' | 'lin';
export type Merchant = 'nofret' | 'mehi' | 'iti' | 'sabou' | 'khenout';
export const GOODS: Record<Good, { v: number; art: [string, string][] }> = {
  pain: {
    v: 0.5,
    art: [
      ['M12 38C10 24 16 8 24 8s14 16 12 30c0 3-24 3-24 0Z', '#c58a48'],
      ['M18 30c1-8 3-14 6-16', '#e3b677'],
      ['M17 26c3-1 9-1 14 0l-1 3H18Z', '#a86f33'],
    ],
  },
  biere: {
    v: 1,
    art: [
      ['M19 6h10v5c6 4 8 10 7 18-1 8-5 13-12 13S13 37 12 29c-1-8 1-14 7-18Z', '#b5653c'],
      ['M18 4h12v5H18Z', '#d8c39a'],
      ['M12.500 24h23l.5 4h-24Z', '#8b452a'],
    ],
  },
  poisson: {
    v: 1,
    art: [
      ['M6 26C12 15 26 14 34 23l9-7v18l-9-7C26 36 12 36 6 26Z', '#8f9aa0'],
      ['M14 23a1.800 1.800 0 1 0 0 3.600 1.800 1.800 0 0 0 0-3.600Z', '#1f1a17'],
      ['M22 19c3 4 3 9 0 13l-2-1c2-3 2-8 0-11Z', '#6f7a80'],
    ],
  },
  lentille: {
    v: 1,
    art: [
      ['M7 24h34c0 10-6 16-17 16S7 34 7 24Z', '#b99a5b'],
      ['M8 24c2-8 9-11 16-11s14 3 16 11Z', '#8fa05a'],
      ['M9 29h30l-1 3H10Z', '#93763c'],
    ],
  },
  aiguille: {
    v: 2,
    art: [
      ['M12 40 34 8l3 2L15 42Z', '#b8683c'],
      ['M20 42 40 16l2 2L23 43Z', '#d98a56'],
      ['M8 34 24 8l2 2L11 36Z', '#9a5430'],
    ],
  },
  lin: {
    v: 3,
    art: [
      ['M8 30h32v9H8Z', '#e3d3b0'],
      ['M8 21h32v8H8Z', '#f4eddc'],
      ['M8 12h32v8H8Z', '#efe5cf'],
      ['M21 11h5v29h-5Z', '#b9573a'],
    ],
  },
};
export const MERCHANTS: Record<Merchant, { n: Txt; takes: Good[]; has: Good[] }> = {
  nofret: { n: { fr: 'Nofret', en: 'Nofret' }, takes: ['biere', 'lentille', 'aiguille'], has: ['lin'] },
  mehi: { n: { fr: 'Méhi', en: 'Mehi' }, takes: ['pain', 'biere'], has: ['poisson'] },
  iti: { n: { fr: 'Iti', en: 'Iti' }, takes: ['pain', 'poisson'], has: ['lentille'] },
  sabou: { n: { fr: 'Sabou', en: 'Sabu' }, takes: ['poisson', 'biere', 'pain'], has: ['aiguille'] },
  khenout: { n: { fr: 'Khénout', en: 'Khenut' }, takes: ['poisson', 'lentille'], has: ['pain'] },
};
export const start = (): Partial<Record<Good, number>> => ({ pain: 6, biere: 2, poisson: 1 });
export const worth = (o: Partial<Record<Good, number>>) =>
  (Object.keys(o) as Good[]).reduce((s, g) => s + GOODS[g].v * (o[g] ?? 0), 0);
