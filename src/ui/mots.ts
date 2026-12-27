/* Tous les textes de l'interface. Peu, courts, dans les deux langues. */
import { reglages } from '../jeu/memoire.ts';

const M = {
  jouer: ['Jouer', 'Play'],
  heros: ['Héros', 'Heroes'],
  voyage: ['Voyage', 'Journey'],
  reglages: ['Réglages', 'Settings'],
  retour: ['Retour', 'Back'],
  niveau: ['Niveau', 'Level'],
  choisir: ['Choisir', 'Choose'],
  choisi: ['Avec toi', 'With you'],
  ameliorer: ['Améliorer', 'Upgrade'],
  max: ['Au plus haut', 'Maxed out'],
  manque: [
    'Il manque {0} tesselles. Rejoue un niveau pour en gagner.',
    'You need {0} more tiles. Replay a level to earn them.',
  ],
  pierre: ['Figé dans la pierre', 'Turned to stone'],
  reveil: ['Termine « {0} » pour le réveiller.', 'Finish “{0}” to wake him.'],
  vie: ['Vie', 'Health'],
  force: ['Dégâts', 'Damage'],
  portee: ['Portée', 'Range'],
  vitesse: ['Vitesse', 'Speed'],
  coup: ['Grand coup', 'Big move'],
  // en jeu
  butStele: ['Brise les stèles', 'Smash the stones'],
  butElephant: ['Libère le colosse', 'Free the colossus'],
  butChien: ['Libère le gardien', 'Free the guardian'],
  butTreuil: ['Ouvre la grille', 'Open the gate'],
  glisse: ['Glisse ton pouce', 'Slide your thumb'],
  frappe: ['{0} frappe toute seule', '{0} attacks on her own'],
  reste: ['Reste dans le cercle', 'Stay in the circle'],
  appuie: ['Appuie !', 'Tap!'],
  brise: ['Brise la stèle', 'Smash the stone'],
  encore: ['Encore {0} !', '{0} to go!'],
  ouverte: ['Grille ouverte', 'Gate open'],
  s4: ['Bien joué !', 'Nice!'],
  s8: ['Éclatant !', 'Brilliant!'],
  s13: ['Déferlante !', 'Unstoppable!'],
  embuscade: ['Les Ternes !', 'The Dulls!'],
  sonne: ['Il est sonné : frappe !', 'He’s dazed: hit him!'],
  // dons
  don: ['Choisis un don', 'Pick a gift'],
  // pause et fin
  pause: ['Pause', 'Pause'],
  reprendre: ['Reprendre', 'Resume'],
  recommencer: ['Recommencer', 'Restart'],
  quitter: ['Quitter', 'Leave'],
  perdu: ['{0} s’est figé', '{0} turned to stone'],
  perdue: ['{0} s’est figée', '{0} turned to stone'],
  perduDit: ['Tu gardes tes tesselles.', 'You keep your tiles.'],
  reessayer: ['Réessayer', 'Try again'],
  gagne: ['Couleurs rendues !', 'Colours restored!'],
  e1: ['Terminé', 'Done'],
  e2: ['Habitants', 'Villagers'],
  e3: ['Mosaïque', 'Mosaic'],
  continuer: ['Continuer', 'Continue'],
  rejouer: ['Rejouer', 'Replay'],
  nouveau: ['{0} te rejoint !', '{0} joins you!'],
  super: ['Super !', 'Great!'],
  toutfini: ['Les sept mosaïques ont retrouvé leurs couleurs.', 'All seven mosaics have their colours back.'],
  bat: ['Record : {0}', 'Best: {0}'],
  ferme: ['Termine le niveau précédent.', 'Finish the previous level first.'],
  // réglages
  son: ['Sons', 'Sounds'],
  musique: ['Musique', 'Music'],
  langue: ['Français', 'English'],
  touche: ['Touche pour jouer', 'Tap to play'],
  installer: ['Installer', 'Install'],
  installeDit: [
    'Dans Safari. Fais défiler la liste pour trouver la dernière étape.',
    'In Safari. Scroll the list to find the last step.',
  ],
  e_menu: ['À gauche de l’adresse', 'Left of the address'],
  e_points: ['À droite de l’adresse', 'Right of the address'],
  e_partage: ['Partager', 'Share'],
  e_plus: ['Sur l’écran d’accueil', 'Add to Home Screen'],
  horsligne: ['Prêt à jouer sans réseau', 'Ready to play offline'],
  zero: ['Tout effacer', 'Erase everything'],
  zeroSur: ['Effacer ta progression ?', 'Erase your progress?'],
  oui: ['Effacer', 'Erase'],
  non: ['Garder', 'Keep'],
  credits: ['Crédits', 'Credits'],
  creditsDit: [
    'Conception, code et modèles : Mind Travel. Squelette et animations de base : KayKit Adventurers, Kay Lousberg (CC0). Polices : Caprasimo et Rubik (OFL). 3D : three.js (MIT).',
    'Design, code and models: Mind Travel. Base skeleton and animations: KayKit Adventurers, Kay Lousberg (CC0). Fonts: Caprasimo and Rubik (OFL). 3D: three.js (MIT).',
  ],
  licences: ['Licences', 'Licences'],
  maj: ['Nouvelle version prête', 'New version ready'],
  majOui: ['Mettre à jour', 'Update'],
  panne: [
    'Le jeu n’a pas pu démarrer. Relance-le. Si cela recommence, mets ton appareil à jour.',
    'The game could not start. Try again. If it keeps happening, update your device.',
  ],
  sans3d: [
    'Ton navigateur n’affiche pas la 3D. Mets ton appareil à jour, ou ouvre le jeu dans Safari.',
    'Your browser cannot show 3D. Update your device, or open the game in Safari.',
  ],
  relancer: ['Relancer', 'Restart'],
} as const satisfies Record<string, readonly [string, string]>;
export type Mot = keyof typeof M;
export const k = () => (reglages.langue === 'fr' ? 0 : 1);
/** En français, un signe double ne quitte jamais son mot en fin de ligne. */
const colle = (t: string) => t.replace(/ (?=[:;!?»%])/g, '\u00a0').replace(/« /g, '«\u00a0');
export const mot = (m: Mot, ...a: (string | number)[]) =>
  colle(M[m][k()].replace(/\{(\d)\}/g, (_, i) => String(a[+i])));
/** Choisit la langue dans une paire. */
export const dit = (p: readonly [string, string] | readonly string[]) => colle(p[k()]);
export const tousLesMots = M;
