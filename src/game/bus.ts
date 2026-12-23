/* L'application autour du jeu : installation, copie hors ligne, nouvelle version. */
import { signal } from '@preact/signals';
export const install = signal<{ ios: boolean; standalone: boolean; prompt: (() => void) | null }>({
  ios: false,
  standalone: false,
  prompt: null,
});
export const offline = signal<'non' | 'encours' | 'oui'>('non');
export const update = signal<(() => void) | null>(null);
