/* Les niveaux : un plan au mètre, ce qui y vit, la mosaïque qu'il cache.
   Plan : espace, vide ; point, sol ; # sol occupé. Voir LETTRES dans monde.ts pour les décors.
   @ départ ; S stèle ; G géant ; D grille et K treuil qui l'ouvre ; f p m habitants à réveiller ; chiffres, embuscades. */
import * as M from './mosaiques.ts';

export type Ere = 'carthage' | 'pompei';
export type Niveau = {
  ere: Ere;
  nom: [string, string];
  plan: string[];
  /** Ce qui se voit autour, hors du sol : modèle, x, z, tour en degrés. */
  autour: [string, number, number, number][];
  /** t Terne, c cracheur, b bélier, e éteignoir. */
  vagues: Record<string, string>;
  /** Ce que chaque stèle fait sortir : quoi, toutes les combien de secondes, combien au plus. */
  stele: { vie: number; quoi: string; tous: number; max: number };
  force: number;
  geant?: 'elephant' | 'chien';
  dessin: M.Dessin;
  /** Ce qui est vrai derrière la mosaïque. Sources : docs/SOURCES.md. */
  vrai: [string, string];
  /** Part de la mosaïque à repeindre avant la fin, pour la troisième étoile. */
  part?: number;
  /** Héros gagné en finissant ce niveau. */
  gagne?: 'himil' | 'modeste';
};

export const NIVEAUX: Niveau[] = [
  {
    ere: 'carthage',
    nom: ['Le quai des dauphins', 'Dolphin Quay'],
    plan: [
      '                ',
      '  ############  ',
      '  #M##L##L##M#  ',
      '  ############  ',
      '  ............  ',
      '  .P........P.  ',
      '  .....S......  ',
      '  ............  ',
      '  ......2.....  ',
      '  a...........  ',
      '  aa.........   ',
      '   ..C...C..    ',
      '     .....      ',
      '     .....      ',
      '    .......     ',
      '  ..........b   ',
      '  ...........   ',
      '  ..f........a  ',
      '  ...........a  ',
      '  .....1......  ',
      '  x..........   ',
      '  xx.........   ',
      '   o......o     ',
      '    ......      ',
      '   ........     ',
      '  ..........    ',
      '  P........b    ',
      '  ..........    ',
      '  ..........    ',
      '  ....@.....    ',
      '  ..........    ',
      '   o......o     ',
      '                ',
    ],
    autour: [
      ['navire', 15.4, 25.5, -168],
      ['navire', -1.6, 13.2, 14],
    ],
    vagues: { 1: 'ttt', 2: 'tttt' },
    stele: { vie: 170, quoi: 'tt', tous: 4.6, max: 4 },
    force: 1,
    dessin: {
      fond: 'creme',
      filets: ['blanc', 'bleu', 'blanc', 'bleu', 'creme', 'turq'],
      peint(c, W, H) {
        M.vagues(c, W, H, 'azur');
        M.dauphin(c, 7.6, 8.3, 0.82, -0.12);
        M.dauphin(c, 6.6, 18.2, 0.8, 0.1, true, 'turq');
        M.etoile(c, 6.9, 27.4, 2.5, 8, 'cuite', 'or');
      },
    },
    vrai: [
      'À Kerkouane, ville punique de Tunisie abandonnée vers 250 avant notre ère, les sols mêlaient éclats de poterie et pierres blanches.',
      'At Kerkouane, a Punic town in Tunisia abandoned around 250 BCE, floors mixed pottery chips with small white stones.',
    ],
  },
  {
    ere: 'carthage',
    nom: ['Le marché de pourpre', 'Purple Market'],
    plan: [
      '                    ',
      '  ################  ',
      '  #M##L##L##L##M##  ',
      '  ################  ',
      '  ................  ',
      '  .P............P.  ',
      '  ................  ',
      '  .....C..S..C....  ',
      '  ................  ',
      '  ..p.............  ',
      '  .........3......  ',
      '  a..............a  ',
      '   .............aa  ',
      '     ...........    ',
      '        ..D..       ',
      '     ...........    ',
      '   .............    ',
      '  ...............   ',
      '  ..E............b  ',
      '  ...............   ',
      '  .......2.....K..  ',
      '  .f.............   ',
      '  ...............   ',
      '  ..........S....P  ',
      '  ...............   ',
      '  .E.............   ',
      '  ...........E...   ',
      '   .............    ',
      '    c.......c       ',
      '    .........       ',
      '  .............a    ',
      '  P....1......xx    ',
      '  .............x    ',
      '  ............      ',
      '  b..........       ',
      '   .........        ',
      '   ....@....        ',
      '   .........        ',
      '   o.......o        ',
      '                    ',
    ],
    autour: [
      ['navire', 17.4, 34.6, -160],
      ['navire', -1.5, 27.5, 10],
      ['navire', 21.4, 15.5, 178],
    ],
    vagues: { 1: 'tttt', 2: 'tttcc', 3: 'ttttcc', K: 'ttttt' },
    stele: { vie: 210, quoi: 'tt', tous: 4.4, max: 5 },
    force: 1.12,
    gagne: 'himil',
    dessin: {
      fond: 'sable',
      filets: ['blanc', 'pourpre', 'creme', 'pourpre', 'or'],
      peint(c, W, H) {
        M.semis(c, W, H, 3.2, (x, y, i) => M.etoile(c, x, y, 0.7, 4, i % 2 ? 'pourpre' : 'cuite', 'or', 0, 0.4));
        M.navire(c, 10, 9.6, 0.98);
        M.rosace(c, 9.2, 21.4, 4.6, 10, ['pourpre', 'blanc', 'turq', 'or']);
        M.poisson(c, 6.6, 31.6, 0.95, 0.2, false, 'turq', 'blanc');
        M.poisson(c, 8.4, 35.2, 0.8, -0.2, true, 'cuite', 'or');
      },
    },
    vrai: [
      'La pourpre se tirait d’un coquillage, le murex. Il en fallait des milliers pour teindre un seul vêtement.',
      'Purple dye came from a sea snail, the murex. One garment took thousands of them.',
    ],
  },
  {
    ere: 'carthage',
    nom: ['Le port rond', 'The Round Harbour'],
    plan: [
      '                            ',
      '                            ',
      '                            ',
      '           ......           ',
      '        f.........aa        ',
      '       ......5.......       ',
      '    S..................     ',
      '    .........  ........S    ',
      '    ......        ......    ',
      '  a.....            .....   ',
      '  x....              .....  ',
      '  .....   C......C   .....  ',
      '  .2..    ........    ..3.  ',
      ' .....   ......4...   ..... ',
      ' .....   ....S.....   ..... ',
      ' ....    ..........    .... ',
      ' ....    .......m..    .... ',
      ' .P...   ..........   ...P. ',
      ' .....   .C......C.   ..... ',
      '  ....    ........    ....  ',
      '  .....    .....     .....  ',
      '  .....    .....     .p...  ',
      '   .b...   ..D..    ...b.   ',
      '    ...... .....  ......    ',
      '    ................K...    ',
      '     ...a..............     ',
      '       ..............       ',
      '        ........ax..        ',
      '          .......x          ',
      '          ...1....          ',
      '          ........          ',
      '          a.......          ',
      '          a.......          ',
      '          .......P          ',
      '          ........          ',
      '          ........          ',
      '          o..@...o          ',
      '          ........          ',
      '          ........          ',
      '                            ',
    ],
    autour: [
      ['loge', 6.4, 1.2, 0],
      ['loge', 9.8, 0.4, 0],
      ['loge', 13.4, 0.1, 0],
      ['loge', 17, 0.4, 0],
      ['loge', 20.4, 1.2, 0],
      ['navire', 6.9, 15.2, 6],
      ['navire', 20.4, 15.4, 172],
      ['navire', 7.2, 32.5, 12],
    ],
    vagues: { 1: 'ttttt', 2: 'tttcc', 3: 'tttbb', 4: 'tttccc', 5: 'tttbb', K: 'tttttt' },
    stele: { vie: 250, quoi: 'ttc', tous: 5, max: 6 },
    force: 1.28,
    dessin: {
      fond: 'mer',
      filets: ['blanc', 'nuit', 'creme', 'nuit', 'turq'],
      peint(c, W, H) {
        M.vagues(c, W, H, 'turq', 2.4);
        M.pieuvre(c, 13.5, 15.4, 0.72);
        for (let i = 0; i < 9; i++) {
          const a = -2.5 + i * 0.62;
          M.poisson(
            c,
            13.5 + Math.cos(a) * 10.7,
            15.5 + Math.sin(a) * 10.7,
            0.52,
            a + Math.PI / 2,
            false,
            i % 2 ? 'cuite' : 'or',
            i % 2 ? 'or' : 'rouge',
          );
        }
        M.etoile(c, 13.6, 33.4, 2.6, 8, 'rose', 'blanc');
      },
    },
    vrai: [
      'Carthage avait un port de guerre circulaire. Ses deux bassins se voient encore aujourd’hui près de Tunis.',
      'Carthage had a circular war harbour. Its two basins can still be seen near Tunis today.',
    ],
  },
  {
    ere: 'carthage',
    nom: ['Le colosse gris', 'The Grey Colossus'],
    plan: [
      '                       ',
      '        .......        ',
      '      ...........      ',
      '     .............     ',
      '    ...............    ',
      '   .C.............C.   ',
      '  ...................  ',
      '  .........G.........  ',
      ' ..................a.. ',
      ' ..................... ',
      ' ..................... ',
      ' .C.................C. ',
      ' ..................... ',
      ' ..................... ',
      ' .a.................x. ',
      '  ...................  ',
      '  ...................  ',
      '   .C.............C.   ',
      '    ...............    ',
      '     .............     ',
      '      ...........      ',
      '        .......        ',
      '        .......        ',
      '        a.....a        ',
      '        .......        ',
      '        .f...m.        ',
      '        .......        ',
      '        .......        ',
      '        P.....P        ',
      '        .......        ',
      '        .......        ',
      '        ...@...        ',
      '        .......        ',
      '                       ',
    ],
    autour: [
      ['tour', 2.2, 2.6, 0],
      ['tour', 20.8, 2.6, 0],
      ['navire', 2.6, 27, 8],
      ['navire', 20.4, 26, 172],
    ],
    vagues: {},
    stele: { vie: 1, quoi: 't', tous: 9, max: 4 },
    force: 1.42,
    geant: 'elephant',
    part: 0.5,
    dessin: {
      fond: 'creme',
      filets: ['blanc', 'pourpre', 'creme', 'or', 'pourpre'],
      peint(c, W, H) {
        M.semis(c, W, H, 3, (x, y, i) => M.etoile(c, x, y, 0.62, 4, i % 2 ? 'turq' : 'cuite', 'or', 0, 0.4));
        M.elephant(c, 10.4, 10.8, 0.98);
        M.rosace(c, 11.5, 27, 2.7, 8, ['pourpre', 'blanc', 'turq', 'or']);
      },
    },
    vrai: [
      'Hannibal a franchi les Alpes avec des éléphants en 218 avant notre ère. Le trajet exact reste discuté.',
      'Hannibal crossed the Alps with elephants in 218 BCE. The exact route is still debated.',
    ],
  },
  {
    ere: 'pompei',
    nom: ['La rue des boulangers', 'Bakers’ Street'],
    plan: [
      '                      ',
      '  ##################  ',
      '  #I##I##I##I##I##I#  ',
      '  ##################  ',
      '   ................   ',
      '   .Y............Y.   ',
      '   .......S........   ',
      '   ................   ',
      '   ..B.........B...   ',
      '   .......4........   ',
      '    ..............    ',
      ' ###  .........       ',
      ' #I#  .........  ###  ',
      ' ###  ...A.....  #I#  ',
      '      .........  ###  ',
      '   .............      ',
      '   .p...........u     ',
      '   .............a     ',
      '   .....3.......a     ',
      '   ...........R..     ',
      '   .............      ',
      '   ..F..........      ',
      '   .............      ',
      '   ...........S.      ',
      '      ..........      ',
      '  ### .......         ',
      '  #I# .......  ###    ',
      '  ### ..2....  #I#    ',
      '      .......  ###    ',
      '   ..........         ',
      '   ...........        ',
      '   .S..........x      ',
      '   ...........xx      ',
      '   ......R.....       ',
      '   ..........f.       ',
      '   .a..........       ',
      '   .aa.........       ',
      '    ..........        ',
      '     ..1......        ',
      '  ### .......         ',
      '  #I# .......   ###   ',
      '  ### .......   #I#   ',
      '      ...@...   ###   ',
      '      .......         ',
      '      .......         ',
      '                      ',
    ],
    autour: [
      ['cypres', 1.5, 7, 0],
      ['cypres', 20.6, 7.4, 0],
      ['cypres', 1.4, 20, 0],
      ['cypres', 19, 21, 0],
      ['cypres', 17.6, 33, 0],
      ['cypres', 1.3, 33, 0],
    ],
    vagues: { 1: 'tttttt', 2: 'tttccc', 3: 'etttt', 4: 'ettcbb' },
    stele: { vie: 300, quoi: 'ttc', tous: 5.4, max: 6 },
    force: 1.62,
    gagne: 'modeste',
    dessin: {
      fond: 'blanc',
      filets: ['creme', 'nuit', 'blanc', 'nuit', 'rouge'],
      peint(c, W, H) {
        M.semis(c, W, H, 2.8, (x, y, i) => M.etoile(c, x, y, 0.6, 4, i % 2 ? 'rouge' : 'nuit', 'ocre', 0, 0.35));
        M.colombe(c, 7.6, 7.4, 0.92);
        M.colombe(c, 14.6, 7.4, 0.92, true);
        M.masque(c, 9.4, 19.2, 0.98, true);
        M.masque(c, 7.4, 32.8, 0.86, false);
        M.rosace(c, 9.5, 41.6, 2.5, 8, ['rouge', 'creme', 'nuit', 'or']);
      },
    },
    vrai: [
      'Dans un four de Pompéi, on a retrouvé 81 pains ronds carbonisés, marqués en parts avant la cuisson.',
      'In one oven in Pompeii, 81 round loaves were found carbonised, scored into wedges before baking.',
    ],
  },
  {
    ere: 'pompei',
    nom: ['Le forum de cendre', 'Forum of Ash'],
    plan: [
      '                          ',
      '   #####################  ',
      '   #I##I##I##I##I##I##I#  ',
      '   #####################  ',
      '   .....................  ',
      '   .C..C..C.....C..C..C.  ',
      '   .....................  ',
      '   ..........S..........  ',
      '   .Y.................Y.  ',
      '   ..........6..........  ',
      '   .C.................C.  ',
      '   .....B.......B.......  ',
      '   .m...................  ',
      '   .C.................C.  ',
      '   .....................  ',
      '         .....            ',
      '         ..D..            ',
      '         .....            ',
      '   .................      ',
      '   ......5..........      ',
      '   .S...............a     ',
      '   ................aa     ',
      '   .......F.......K.      ',
      '   .................      ',
      '   .p............S..      ',
      '   .................      ',
      '   .....4...........      ',
      '    ...............       ',
      '        .......           ',
      '        C.....C           ',
      '        .......           ',
      '        C.....C           ',
      '    ...............       ',
      '    .x...........f.       ',
      '    xx.....1.......       ',
      '    ...............       ',
      '     .............        ',
      '       ....@....          ',
      '       .........          ',
      '                          ',
    ],
    autour: [
      ['cypres', 2, 17, 0],
      ['cypres', 21.6, 17.4, 0],
      ['cypres', 23, 20, 0],
      ['cypres', 4, 30, 0],
      ['cypres', 19, 30, 0],
      ['insula', 22.6, 25.5, 0],
    ],
    vagues: { 1: 'ttttttt', 4: 'tttccbb', 5: 'eebttt', 6: 'eebbccctt', K: 'tttttccb' },
    stele: { vie: 350, quoi: 'ttb', tous: 6, max: 6 },
    force: 1.85,
    dessin: {
      fond: 'nuit',
      filets: ['creme', 'rouge', 'or', 'rouge', 'azur'],
      peint(c, W, H) {
        M.semis(c, W, H, 2.6, (x, y, i) => M.etoile(c, x, y, 0.55, 4, i % 3 ? 'azur' : 'or', 'blanc', 0, 0.35));
        M.soleil(c, 13.5, 9.6, 5);
        M.rosace(c, 10.6, 22.6, 4.2, 12, ['rouge', 'creme', 'azur', 'or']);
        M.etoile(c, 11.5, 34.2, 3, 8, 'or', 'rouge');
      },
    },
    vrai: [
      'En 79, le Vésuve a enseveli Pompéi sous plusieurs mètres de ponce et de cendre. Les couleurs des murs y ont survécu.',
      'In 79 CE Vesuvius buried Pompeii under metres of pumice and ash. The colours of its walls survived.',
    ],
  },
  {
    ere: 'pompei',
    nom: ['Attention au chien', 'Beware of the Dog'],
    plan: [
      '                       ',
      '        .......        ',
      '      ...........      ',
      '     .............     ',
      '    ...............    ',
      '   .C.............C.   ',
      '  ...................  ',
      '  .........G.........  ',
      ' ..................a.. ',
      ' ..................... ',
      ' ..................... ',
      ' .C.................C. ',
      ' ..................... ',
      ' ..................... ',
      ' .x.................a. ',
      '  ...................  ',
      '  ...................  ',
      '   .C.............C.   ',
      '    ...............    ',
      '     .............     ',
      '      ...........      ',
      '        .......        ',
      '        .......        ',
      '        B.....B        ',
      '        .......        ',
      '        .p...f.        ',
      '        .......        ',
      '        .......        ',
      '        Y.....Y        ',
      '        .......        ',
      '        .......        ',
      '        ...@...        ',
      '        .......        ',
      '                       ',
    ],
    autour: [
      ['arche', 11.5, 0.2, 0],
      ['insula', 4.2, 1.2, 0],
      ['insula', 18.8, 1.2, 0],
      ['cypres', 1.2, 4.4, 0],
      ['cypres', 21.8, 4.4, 0],
      ['insula', 3.6, 25, 0],
      ['insula', 19.4, 25, 0],
      ['cypres', 4.2, 29.6, 0],
      ['cypres', 18.8, 29.6, 0],
    ],
    vagues: {},
    stele: { vie: 1, quoi: 'tt', tous: 8, max: 5 },
    force: 2.1,
    geant: 'chien',
    part: 0.5,
    dessin: {
      fond: 'blanc',
      filets: ['creme', 'nuit', 'blanc', 'rouge', 'nuit'],
      peint(c) {
        M.chien(c, 11.2, 8.4, 0.8);
        M.mots(c, 11.5, 14.9, 2.3, 'CAVE', 'nuit', 1.7);
        M.mots(c, 11.5, 17.9, 1.9, 'CANEM', 'nuit', 1.4, 1.22);
        M.rosace(c, 11.5, 27, 2.7, 8, ['rouge', 'creme', 'nuit', 'or']);
      },
    },
    vrai: [
      '« Cave canem », attention au chien : cette mosaïque accueillait les visiteurs d’une maison de Pompéi.',
      '“Cave canem”, beware of the dog: this mosaic greeted visitors to a house in Pompeii.',
    ],
  },
];
