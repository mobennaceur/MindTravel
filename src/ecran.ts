/* Ce que chaque lieu du jeu sait faire : avancer, répondre au doigt, se refermer. */
import type { Camera } from './moteur/camera.ts';
import type { Doigt } from './moteur/doigt.ts';
import type { Encre, Scene } from './moteur/encre.ts';
import type { Son } from './son/son.ts';
import type { Ui } from './ui/ui.ts';
import type { Partie } from './memoire.ts';
export interface Ecran {
  scene: Scene;
  cam: Camera;
  avance(dt: number, t: number): void;
  doigt: Doigt;
  /** Après un changement de taille de l'écran. */
  taille?(): void;
  ferme?(): void;
  /** Pour les essais : où en est la scène. */
  etat?(): unknown;
}
export type Outils = {
  e: Encre;
  ui: Ui;
  son: Son;
  partie: Partie;
  garde: () => void;
  va: (n: NomEcran, k?: number) => void;
  /** Images par seconde mesurées sur cet appareil, et part de la pleine finesse, sur cent. */ fluide: () => { ips: number; part: number };
};
export type NomEcran = 'ville' | 'vallee' | 'marques' | 'bassins';
