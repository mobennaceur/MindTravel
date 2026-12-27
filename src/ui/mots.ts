/* Tous les textes de l'interface. Peu, courts, dans les deux langues. */
import { reglages } from '../memoire.ts';

const M = {
  jouer: ['Jouer', 'Play'],
  continuer: ['Continuer', 'Continue'],
  bientot: ['Pas encore jouable', 'Not playable yet'],
  batir: ['Bâtir', 'Build'],
  livre: ['Découvertes', 'Discoveries'],
  reglages: ['Réglages', 'Settings'],
  civs: ['Civilisations', 'Civilisations'],
  retour: ['Retour', 'Back'],
  avant: ['Civilisation précédente', 'Previous civilisation'],
  apres: ['Civilisation suivante', 'Next civilisation'],
  // saisons
  s0: ['Crue', 'Flood'],
  s1: ['Pousse', 'Growth'],
  s2: ['Moisson', 'Harvest'],
  vite: ['Avancer jusqu’à la saison suivante', 'Skip to the next season'],
  annee: ['An {0}', 'Year {0}'],
  crueBasse: ['Prochaine crue : basse', 'Next flood: low'],
  crueBonne: ['Prochaine crue : bonne', 'Next flood: good'],
  crueForte: ['Prochaine crue : très haute', 'Next flood: very high'],
  // ressources
  hab: ['Habitants', 'Villagers'],
  ble: ['Blé', 'Wheat'],
  brique: ['Briques', 'Bricks'],
  pot: ['Jarres', 'Jars'],
  pain: ['Pains', 'Loaves'],
  cedre: ['Cèdre', 'Cedar'],
  pierre: ['Calcaire', 'Limestone'],
  // bâtir
  canal: ['Canal', 'Canal'],
  canalDit: ['Porte l’eau jusqu’aux champs', 'Carries water to the fields'],
  ferme: ['Mission {0}', 'Mission {0}'],
  deja: ['Déjà bâti', 'Already built'],
  place: ['Ici, la place est prise', 'This spot is taken'],
  plaine: ['Un champ va dans la plaine, près du fleuve', 'Fields go on the plain, near the river'],
  rive: ['Un port touche l’eau', 'A harbour must touch the water'],
  plateau: ['Il faut le plateau de pierre, en haut', 'It needs the stone plateau, up there'],
  bas: ['Trop bas : la crue passera ici', 'Too low: the flood will come here'],
  bonne: ['Bonne place', 'Good spot'],
  poser: ['Poser', 'Place'],
  annuler: ['Annuler', 'Cancel'],
  creuse: ['Glisse depuis l’eau pour creuser', 'Slide from the water to dig'],
  fini: ['Terminé', 'Done'],
  // fiches
  niveau: ['Niveau {0}', 'Level {0}'],
  ameliorer: ['Agrandir', 'Upgrade'],
  deplacer: ['Déplacer', 'Move'],
  retirer: ['Retirer', 'Remove'],
  retirerSur: ['Retirer ce bâtiment ?', 'Remove this building?'],
  retirerDit: ['Tu récupères la moitié de son prix.', 'You get half its price back.'],
  reparer: ['Réparer', 'Repair'],
  trempe: [
    'La crue l’a trempé. Répare-le, et bâtis plus haut la prochaine fois.',
    'The flood soaked it. Repair it, and build higher next time.',
  ],
  vide: [
    'Il manque {0} habitants pour le faire marcher. Bâtis une maison.',
    'It needs {0} more villagers to work. Build a house.',
  ],
  loge: ['Loge {0} habitants', 'Houses {0} villagers'],
  garde: ['Garde {0} blés de plus', 'Stores {0} more wheat'],
  sec: ['Trop haut pour la crue. Amène l’eau avec un canal.', 'Too high for the flood. Bring water with a canal.'],
  noir: ['Terre noire, prête à semer', 'Black soil, ready to sow'],
  attendCrue: ['Sec. La prochaine crue le mouillera.', 'Dry. The next flood will water it.'],
  pousse: ['Le blé pousse', 'The wheat is growing'],
  mur: ['Mûr : glisse ton doigt dessus', 'Ripe: swipe across it'],
  chaume: ['Moissonné, en attendant la crue', 'Harvested, waiting for the flood'],
  navire: ['Envoyer un navire', 'Send a ship'],
  enMer: ['Le navire est en route', 'The ship is on its way'],
  aByblos: ['Le navire est à Byblos', 'The ship is in Byblos'],
  rebouche: ['Reboucher', 'Fill in'],
  // messages
  manque: ['Il manque : {0}', 'Missing: {0}'],
  plein: ['Le grenier déborde. Bâtis-en un autre.', 'The granary is full. Build another.'],
  pleinSans: ['Plus de place pour le blé. Il faut un grenier.', 'No more room for wheat. You need a granary.'],
  repas: ['La cité mange : {0} blés', 'The city eats: {0} wheat'],
  faim: ['Il manque {0} blés. Des familles sont parties.', '{0} wheat short. Families have left.'],
  faimRate: [
    'Il a manqué du blé. Creuse des canaux et réessaie : la prochaine crue sera basse aussi.',
    'There was not enough wheat. Dig canals and try again: the next flood will be low too.',
  ],
  absence: ['Pendant ton absence', 'While you were away'],
  hippo: ['Un hippopotame vient manger le blé ! Touche-le', 'A hippo is coming to eat the wheat! Tap it'],
  croco: ['Un crocodile dans le canal ! Touche-le', 'A crocodile in the canal! Tap it'],
  h_ble: ['Il manque du blé : moissonne, ou place un champ', 'Not enough wheat: harvest, or place a field'],
  h_brique: [
    'Il manque des briques : touche la bulle de la briqueterie',
    'Not enough bricks: tap the brickyard’s bubble',
  ],
  h_pot: ['Il manque des jarres : touche la bulle du potier', 'Not enough jars: tap the potter’s bubble'],
  h_pain: ['Il manque du pain : la boulangerie en prépare', 'Not enough bread: the bakery is making some'],
  h_cedre: ['Il manque du cèdre : touche le port, envoie un navire', 'Not enough cedar: tap the harbour, send a ship'],
  h_pierre: ['Il manque du calcaire : la carrière en taille', 'Not enough limestone: the quarry is cutting some'],
  // missions
  mission: ['Mission {0}', 'Mission {0}'],
  accomplie: ['Mission accomplie', 'Mission complete'],
  gagne: ['Tu peux maintenant bâtir', 'You can now build'],
  fin: ['Ta cité est debout', 'Your city stands'],
  finDit: [
    'Les cinq missions sont faites. Continue à bâtir autant que tu veux : le fleuve, lui, ne s’arrête pas.',
    'All five missions are done. Keep building as long as you like: the river never stops.',
  ],
  decouverte: ['Découverte', 'Discovery'],
  plus: ['En savoir plus', 'Learn more'],
  moins: ['Refermer', 'Close'],
  doute: ['Les historiens en discutent encore', 'Historians still debate this'],
  livreVide: [
    'Bâtis et explore : tes découvertes viendront ici.',
    'Build and explore: your discoveries will appear here.',
  ],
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
  zero: ['Recommencer', 'Start over'],
  zeroSur: ['Effacer ta cité et recommencer ?', 'Erase your city and start over?'],
  oui: ['Effacer', 'Erase'],
  non: ['Garder', 'Keep'],
  credits: ['Crédits', 'Credits'],
  creditsDit: [
    'Conception, code, modèles et images : Mind Travel, rendus avec Blender. Polices : Caprasimo et Rubik (OFL). Zaya, les villageois et leurs paroles sont inventés. Hémiounou, Merer, Snéfrou et Khéops ont existé.',
    'Design, code, models and images: Mind Travel, rendered with Blender. Fonts: Caprasimo and Rubik (OFL). Zaya, the villagers and their words are invented. Hemiunu, Merer, Sneferu and Khufu were real.',
  ],
  licences: ['Licences', 'Licences'],
  maj: ['Nouvelle version prête', 'New version ready'],
  majOui: ['Mettre à jour', 'Update'],
  panne: [
    'Le jeu n’a pas pu démarrer. Relance-le. Si cela recommence, mets ton appareil à jour.',
    'The game could not start. Try again. If it keeps happening, update your device.',
  ],
  sans3d: [
    'Ton navigateur n’affiche pas le jeu. Mets ton appareil à jour, ou ouvre-le dans Safari.',
    'Your browser cannot show the game. Update your device, or open it in Safari.',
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
export const dit = (p: readonly [string, string] | readonly string[]) => colle(p[k()]!);
export const tousLesMots = M;
