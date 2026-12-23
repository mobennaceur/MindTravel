/* Les mondes. Ajouter une civilisation : un dossier avec ses niveaux et ses découvertes, puis une ligne ici. */
import type { LevelInfo } from '../game/level.ts';
import type { Txt } from '../game/i18n.ts';
import { egypte } from './egypt/index.ts';

export type Sure = 'vrai' | 'probable' | 'debat' | 'invente';
export interface Find {
  id: string;
  /** Nom du niveau. */ nom: Txt;
  /** La découverte, en une ou deux phrases courtes. */ dit: Txt;
  plus: { c: Sure; t: Txt; s: string[] }[];
}
export interface World {
  id: string;
  levels: LevelInfo[];
  /** Découverte offerte quand tout est fini. */ bonus: string;
  finds: Record<string, Find>;
}
export const worlds: World[] = [egypte];
export const world = worlds[0]!;
export const info = (id: string) => world.levels.find((l) => l.id === id);
export const find = (id: string) => world.finds[id];
