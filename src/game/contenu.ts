/* Le contenu, séparé du code des expériences. Ajouter une civilisation : une entrée dans content/civilisations.json,
   ses découvertes dans content/decouvertes.json, et une scène par découverte dans src/experiences/registre.ts. */
import civs from '../../content/civilisations.json' with { type: 'json' };
import decs from '../../content/decouvertes.json' with { type: 'json' };
import aven from '../../content/avenir.json' with { type: 'json' };
import srcs from '../../content/sources.json' with { type: 'json' };
import gens from '../../content/gens.json' with { type: 'json' };
import themes from '../../content/themes.json' with { type: 'json' };
import type { Txt } from './i18n.ts';

export type Certitude = 'etabli' | 'probable' | 'debat' | 'jeu';
export interface Civ {
  id: string;
  nom: Txt;
  /** Nom bref, pour la carte et les listes. */ court: Txt;
  lat: number;
  lon: number;
  /** Côté du point où s'écrit son nom sur la carte. */ etiquette: 'bas' | 'haut' | 'gauche' | 'droite';
  dates: Txt;
  pret: boolean;
  teinte: string;
}
export interface Point {
  id: string;
  civ: string;
  domaine: string;
  annee: number;
  date: Txt;
  titre: Txt;
  gens: string[];
  usage: string | null;
}
export interface Decouverte extends Point {
  lieu: Txt;
  phrase: Txt;
  contexte: Txt;
  principe: Txt;
  importance: Txt;
  points: { c: Certitude; t: Txt; s: string[] }[];
  fils: string[];
}
export const CIVS = civs as Civ[];
export const DECOUVERTES = decs as Decouverte[];
export const AVENIR = aven as Point[];
export const POINTS: Point[] = [...DECOUVERTES, ...AVENIR];
export const SOURCES = srcs as Record<string, { ref: Txt; url: string }>;
/** Une personne : son nom et, si l'on peut jouer une découverte qui la cite, son portrait en deux phrases et ses sources. */
export const GENS = gens as Record<string, Txt & { qui?: Txt; s?: string[] }>;
export const THEMES = themes as {
  domaines: Record<string, Txt>;
  usages: Record<string, Txt>;
  epoques: { avant: number; nom: Txt }[];
  liens: { a: string; b: string; t: Txt }[];
};
export const dec = (id: string) => DECOUVERTES.find((d) => d.id === id);
export const civ = (id: string) => CIVS.find((c) => c.id === id)!;
export const deCiv = (id: string) => DECOUVERTES.filter((d) => d.civ === id);
