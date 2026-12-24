/* Ce que la scène dit à l'interface. Presque rien : une consigne, une main qui montre, des bulles, une découverte. */
import { signal, type Signal } from '@preact/signals';

/** Où l'on est. */
export const where = signal<'boite' | 'niveau' | 'libre' | 'vitrine' | ''>('');
export const level = signal<string | null>(null);
/** Avancement du niveau : tableaux finis, tableaux en tout. */
export const steps = signal<{ n: number; of: number } | null>(null);
/** La consigne, une seule à la fois. Clé de texte. */
export const tip = signal<string | null>(null);
/** Score d'un bac à sable. */
export const score = signal<{ v: string; best: string; hot: boolean } | null>(null);

/** La main qui montre le geste. */
export const hand = { x: signal(0), y: signal(0), a: signal(0), press: signal(0) };

export interface Bubble {
  id: number;
  text: string;
  kind: 'mot' | 'son' | 'gros';
  x: Signal<number>;
  y: Signal<number>;
  /** Échelle : une étiquette rétrécit avec la scène. */ z: Signal<number>;
  gone: Signal<boolean>;
}
export const bubbles = signal<Bubble[]>([]);

/** Volet rond des vieux dessins animés, centré sur ce qui compte. Rayon en pixels : 0 fermé. */
export const iris = { x: signal(0), y: signal(0), r: signal(0) };

/** La découverte affichée sous la vitrine. */
export const found = signal<{ id: string; fresh: boolean } | null>(null);
/** Place prise par la fiche de découverte, en pixels : en bas, ou à droite. */
export const card = { low: 240, side: 0 };
/** Feuille ouverte par-dessus : savoir plus, réglages, installation, crédits. */
export const sheet = signal<'plus' | 'reglages' | 'installer' | 'credits' | null>(null);

/** Commandes de l'interface vers le jeu ; remplies par le directeur. */
export const cmd = {
  home() {},
  play(_id: string) {},
  free(_id: string) {},
  show(_id: string) {},
  next() {},
  again() {},
  help() {},
  tool(_k: string) {},
  sign(_s: string) {},
};
/** Boutons propres à un bac à sable, en images. */
export const tools = signal<{ k: string; icon: string; on?: boolean }[]>([]);

/** Le prénom que l'on écrit en signes, dans le bac à sable du niveau 2. Rien d'autre que l'écran ne le garde. */
export const nom = signal<string | null>(null);
