# Système de design et critique

## Idée directrice

Au XVIe siècle, les dessinateurs vénitiens travaillaient sur un papier bleu, la *carta azzurra*, à la craie blanche et à l'ocre. L'interface de Mind Travel reprend cette matière : un bleu profond, un trait de craie, une touche d'or pour ce qui vient d'être compris. Le décor en 3D garde ses couleurs de soleil et de sable. Les deux ne se confondent jamais, et le joueur sait toujours s'il regarde le monde ou ce qu'il en sait.

Les expériences scientifiques se déroulent sur ce papier bleu : une force y est un trait de craie que l'on voit grandir.

## Jetons

Tous sont définis en tête de `src/ui/styles.css`. Aucune couleur n'est écrite en dur dans le reste de la feuille de styles ; la palette adaptée aux daltonismes redéfinit les mêmes jetons.

### Couleurs

| Jeton | Valeur | Emploi | Contraste sur `nuit` |
|---|---|---|---|
| `nuit` | #10163A | Fond des pages | |
| `carta` | #3A4B86 | Papier des expériences | |
| `craie` | #F5F2E8 | Texte, boutons pleins | 15,7 |
| `brume` | #B4BFE3 | Texte secondaire | 9,6 |
| `or` | #FFD98A | Savoir acquis, noms, repères | 13,0 |
| `ocre` | #E2704C | Craie rouge des schémas | |

La certitude a ses propres couleurs, toujours doublées d'une forme et d'un mot.

| Niveau | Couleur | Forme | Palette adaptée | Contraste |
|---|---|---|---|---|
| Établi | #55BCCB | disque plein | #6FC8FF | 7,9 |
| Hypothèse | #F2B441 | disque à moitié plein | #FFD23F | 9,5 |
| Débattu | #B996FF | losange divisé | #9C7BFF | 7,4 |
| Inventé | #EE9BBB | cercle pointillé | #F7F7F7 | 8,4 |
| Hors de son temps | #FF6A5C | halo rouge | #FF7A2F | 6,2 |

Dans le décor, le métal et la céramique vernissée reflètent un ciel, un horizon et un sol imaginaires, éclairés comme le lieu. Tout le reste est mat.

Quand l'interface devient un objet, elle prend la matière de cet objet : `photo`, `laiton`, `sable`, `calcaire`, `dorure`, `papyrus`, chacune avec son encre.

### Typographie

**Faculty Glyphic** pour les titres, les noms et les boutons. Ses terminaisons rappellent un ciseau dans la pierre. **Atkinson Hyperlegible Next** pour le texte courant, dessinée pour les lecteurs malvoyants. **Noto Sans Egyptian Hieroglyphs** pour les signes.

Cinq tailles : 14, 17, 20, 27 et 38 px. Toutes suivent le réglage de l'utilisateur, à 1, 1,15 ou 1,32.

### Formes et rythme

Trois rayons et la pastille : 6, 14 et 22 px, 999 px. Écarts de deux en deux jusqu'à 20 px, puis 26, 32, 40 et 60. Trois durées : 0,12 s pour un appui, 0,28 s pour une apparition, 0,6 s pour un changement de lieu. Le réglage « Réduire les mouvements » et la préférence du système les suppriment.

## Composants

| Composant | Variantes | États | Accessibilité |
|---|---|---|---|
| Bouton `.b` | plein (une action par écran), trait, nu | appui, désactivé, focus | 54 px de haut, nom lisible |
| Bouton rond `.rondb` | fermer, retour, carnet | appui, focus | 52 px, nom donné par `aria-label` |
| Objectif `.but` | déplié, replié | s'estompe après 7 secondes | annonce l'objectif, mène au lieu |
| Action `.agir` | parler, examiner, ouvrir, agir | apparaît à portée | suit la personne ou l'objet |
| Joystick `.manche` | libre, au repos | naît sous le pouce | remplacé par le toucher du sol en commandes simplifiées |
| Dialogue `.dial` | réplique, choix | texte qui s'écrit, texte complet | un toucher termine la phrase, le suivant avance |
| Lentille `.lent` | recherche, fiche, preuve | vide, objet trouvé, objet hors de son temps, phrase à réfuter | légende permanente |
| Page `.page` | sommaire, liste, fiche | défilement | rôle `dialog`, retour en haut à gauche |
| Segment `.seg` | langue, taille, qualité | choisi | 44 px, `aria-pressed` |
| Curseur, interrupteur | réglages | valeur, oui et non | étiquettes liées |

**Règles d'emploi.** Un seul bouton plein par écran. Jamais de carte autour d'un texte qui n'en a pas besoin : l'ombre ou le dégradé suffisent. Un pictogramme seul est réservé aux gestes universels. Les verbes nomment l'action exacte : « Verser », « Hisser la voile », « Renvoyer chez lui ».

## Critique du jeu

Elle porte sur une partie complète, en portrait et en paysage, sur cinq tailles d'écran et dans les deux langues. L'état de chaque point est celui de la version 1.0.

### Impression générale

L'œil va au décor, puis au personnage, puis à l'action possible : c'est l'ordre voulu. L'identité bleue et or se reconnaît d'un écran à l'autre. La plus grande marge de progrès se trouve dans les visages et les mains, simples de près.

### Utilisabilité

| Constat | Gravité | Correction | État |
|---|---|---|---|
| Un toucher sur l'écran déplaçait le joueur à l'autre bout du chantier | critique | Deux fonctions portaient le même nom | corrigé, essai ajouté |
| Aucune sortie pendant le halage et la navigation | critique | Bouton de fermeture, l'étape reprend au départ | corrigé |
| La Lentille et l'objectif n'étaient expliqués qu'une fois, dans la bibliothèque | modérée | Deux conseils à l'arrivée à Gizeh | corrigé |
| En commandes simplifiées, le personnage butait sur les étals | modérée | Recherche de chemin | corrigé |
| Consigne et étiquette superposées au troc sur un très petit écran | mineure | Tailles et marges revues | corrigé |
| Sur la carte, des noms étaient coupés au bord et d'autres se couvraient | modérée | Échelle calculée pour que sept mondes tiennent sur un téléphone, noms courts, une place pour chacun ; la carte glisse depuis le Japon | corrigé, essai ajouté |
| Le texte de l'ouverture couvrait l'image d'un seul bloc | modérée | Une phrase à la fois, au rythme de la voix | corrigé |
| « Passer » se lisait mal sur le marbre clair | mineure | Fond sombre sous le mot | corrigé |
| Huit savoirs sur 19 étaient découverts sans jamais servir | modérée | Enquête finale à la Lentille, applications ajoutées dans les missions | corrigé |
| Une annonce couvrait l'objectif, la consigne d'un jeu ou le titre d'une page | modérée | L'annonce se pose sous ce qui occupe le haut de l'écran, ou en bas d'une page | corrigé, essai ajouté |
| Deux biographies du musée ne pouvaient jamais s'afficher | modérée | Elles arrivent après la première et la troisième mission | corrigé, essai ajouté |
| La Lentille ne répondait pas pendant que la caméra revenait d'un dialogue | mineure | La demande attend, puis s'ouvre | corrigé |
| Des jours apparaissaient dans le sol de la bibliothèque | mineure | Toutes les couronnes partagent le même découpage | corrigé |
| Le premier traçage de signes demande un doigt précis | mineure | Tolérance élargie ; à observer avec des enfants | à suivre |

### Hiérarchie visuelle

- **Premier regard.** Sur l'écran titre, la porte éclairée, puis le bouton. À Gizeh, le traîneau dans l'axe de la caméra.
- **Lecture.** Objectif en haut à gauche, action au centre, outils en bas à droite, sous le pouce.
- **Insistance.** L'or est réservé à ce que le joueur a compris. Il perdrait son sens s'il servait à décorer.

### Cohérence

Avant la passe d'harmonisation, la feuille de styles comptait 22 rayons, 16 durées et 37 couleurs écrites en dur. Elle emploie désormais les jetons décrits plus haut. Deux formes restent libres, volontairement : la queue des bulles et le bord irrégulier du papyrus. Six durées propres à une scène (portes, annonce, onde de la Lentille) restent définies sur place.

### Accessibilité

- **Contraste.** Tous les textes dépassent 4,5 sur leur fond de page. Sur le décor, un voile sombre garantit la lecture en plein ciel.
- **Cibles.** 44 px visés, 42 px au minimum, vérifiés automatiquement sur cinq tailles d'écran.
- **Lecture.** 14 px au minimum, 13,5 px pour les étiquettes du troc. Sous-titres pour toutes les voix.
- **Limite.** La marche en 3D n'est pas utilisable avec un lecteur d'écran. Les textes, les menus et le carnet le sont.

### Ce qui fonctionne

- La Lentille rend visible une question que la plupart des jeux historiques taisent.
- Les expériences donnent un résultat à chaque geste, y compris faux.
- La bibliothèque change après chaque mission.

### Priorités

1. **Visages et mains.** Des modèles sculptés changeraient la qualité des dialogues. Voir [RESSOURCES.md](RESSOURCES.md).
2. **Observer huit joueurs.** La critique faite par l'auteur ne remplace pas un regard neuf.
3. **Musique.** Trois thèmes de plus éviteraient la répétition après une heure.
