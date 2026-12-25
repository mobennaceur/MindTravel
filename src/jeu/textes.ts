/* Tous les mots du jeu. Le jeu se joue sans les lire. */
import { reglages } from './memoire.ts';

const M = {
  lieu: ['Alexandrie, il y a deux mille ans', 'Alexandria, two thousand years ago'],
  heron: ['Héron, l’inventeur, a disparu.', 'Heron, the inventor, has vanished.'],
  machine: ['Sa dernière machine est restée.', 'His last machine is still here.'],
  fin: ['Fin du premier chapitre', 'End of chapter one'],
  suite: ['À suivre : Bagdad, huit siècles plus tard', 'To be continued: Baghdad, eight centuries later'],
  rejouer: ['Rejouer', 'Play again'],
  vrai: ['Vrai ou inventé ?', 'True or invented?'],
  vrai1: [
    'Vrai : la fontaine à pièce, les portes ouvertes par le feu de l’autel, la chouette et les oiseaux mécaniques. Héron d’Alexandrie les décrit dans ses Pneumatiques, sans doute au premier siècle.',
    'True: the coin fountain, the doors opened by the altar fire, the mechanical owl and birds. Heron of Alexandria describes them in his Pneumatica, probably in the first century.',
  ],
  vrai2: [
    'Inventé : sa disparition, et ce coffre avec ses verrous, ses roues, son miroir et son cadran.',
    'Invented: his disappearance, and this chest with its bolts, gears, mirror and dial.',
  ],
  vrai3: [
    'Bagdad, vers 850 : trois frères, les Banū Mūsā, publient le Livre des mécanismes ingénieux. Ils partent des auteurs grecs, dont Héron, et vont plus loin.',
    'Baghdad, around 850: three brothers, the Banū Mūsā, publish the Book of Ingenious Devices. They start from Greek authors, Heron among them, and go further.',
  ],
  lire: ['Le texte de Héron, en anglais', 'Heron’s text, in English'],
  menu: ['Réglages', 'Settings'],
  son: ['Son', 'Sound'],
  langue: ['Langue', 'Language'],
  recommencer: ['Recommencer le chapitre', 'Restart the chapter'],
  sur: ['Tout reprendre du début ?', 'Start again from the beginning?'],
  oui: ['Recommencer', 'Restart'],
  installer: ['Installer sur l’iPhone', 'Install on iPhone'],
  i0: ['Dans Safari, ouvre le menu ••• si Partager est caché.', 'In Safari, open the ••• menu if Share is hidden.'],
  i1: ['Touche le bouton Partager.', 'Tap the Share button.'],
  i2: ['Choisis « Sur l’écran d’accueil », puis « Ajouter ».', 'Choose “Add to Home Screen”, then “Add”.'],
  i3: [
    'Ensuite, le jeu s’ouvre depuis son icône, même sans Internet.',
    'Then the game opens from its icon, even offline.',
  ],
  credits: ['Crédits et licences', 'Credits and licences'],
  merci: [
    'Images, machine et sons calculés pour ce jeu, sans photo ni enregistrement.',
    'Pictures, machine and sounds computed for this game, with no photo or recording.',
  ],
  fermer: ['Fermer', 'Close'],
  retour: ['Reculer', 'Step back'],
  pret: ['jouable sans Internet', 'playable offline'],
  ips: ['images par seconde', 'frames per second'],
  nettete: ['netteté', 'sharpness'],
  neuve: ['Une nouvelle version est prête.', 'A new version is ready.'],
  charger: ['La charger', 'Load it'],
  sans3d: [
    'Ce navigateur n’affiche pas la 3D. Sur iPhone, le mode Isolement la coupe : exclus ce site ou désactive-le.',
    'This browser does not show 3D. On iPhone, Lockdown Mode turns it off: exclude this site or disable it.',
  ],
  panne: ['Le jeu n’a pas pu démarrer.', 'The game could not start.'],
  relancer: ['Relancer', 'Restart'],
} as const;
export type Mot = keyof typeof M;
export const mot = (k: Mot) => M[k][reglages.langue === 'en' ? 1 : 0];
export const _tous = M;
