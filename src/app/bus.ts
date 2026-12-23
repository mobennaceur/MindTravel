/* Commandes de l'interface vers le jeu. L'interface ne connaît que ces verbes ; la mise en scène les réalise. */
import { signal } from '@preact/signals';

export interface Commands {
  begin(): void;
  resume(): void;
  create(name: string, look: unknown, outfit: number, gear: string): void;
  preview(look: unknown): void;
  travel(world: string): void;
  home(): void;
  title(): void;
  act(): void;
  guide(): void;
  lens(): void;
  lensMove(x: number, y: number): void;
  lensTake(): void;
  lensProof(): void;
  lensClose(): void;
  lab(id: string): void;
  view(id: string | null): void;
  link(a: string, b: string): string | null;
  replay(id: string): void;
  /** Croquis d'un indice, vu de près. Rend une image, ou rien si la scène n'est pas là. */ sketch(
    clue: string,
  ): string;
}
const no = () => {};
export const cmd: Commands = {
  begin: no,
  resume: no,
  create: no,
  preview: no,
  travel: no,
  home: no,
  title: no,
  act: no,
  guide: no,
  lens: no,
  lensMove: no,
  lensTake: no,
  lensProof: no,
  lensClose: no,
  lab: no,
  view: no,
  link: () => null,
  replay: no,
  sketch: () => '',
};

/** Où se trouve le joueur : change ce que l'interface propose. */
export const where = signal<'titre' | 'creer' | 'biblio' | 'gizeh' | 'vide'>('vide');
/** Séquence qu'on peut passer (ouverture). */
export const skip = signal<(() => void) | null>(null);
export const install = signal<{ ios: boolean; standalone: boolean; prompt: (() => void) | null }>({
  ios: false,
  standalone: false,
  prompt: null,
});
export const offline = signal<'non' | 'encours' | 'oui'>('non');
export const update = signal<(() => void) | null>(null);
