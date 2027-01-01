# Essais

Un essai joue le vrai jeu avec de vrais touchers. Il dit que le jeu marche, pas qu'il est bon : le plaisir et la compréhension demandent des joueurs.

## À chaque envoi

- **Site** (`main`) : mise en forme, types, onze vérifications des règles, construction, publication.
- **Essais** (`main` et `essai`) : la partie entière dans Chromium et dans WebKit, le moteur de Safari.
- **Passage** (`main` et `essai`) : un téléphone qui a la version 6 reçoit la version 7. Seul à l'écran, lent, dans deux onglets, ou quitté puis rouvert : le nouveau jeu prend sa place, sans rien demander et jamais au milieu d'une mission.
- **iPhone** (`main`) : compile l'application, la lance sur un iPhone simulé et joue l'ouverture, la nuit et le premier champ.
- **Safari** (`essai`) : sur des iPhone simulés, avec un doigt simulé par Xcode. Jouer dans Safari ; poser le jeu par les vrais menus, l'ouvrir par son icône, le jouer, le rouvrir sans réseau ; retrouver la version 7 derrière l'icône de la version 6.

Dans le message d'un envoi sur `essai`, `[sans mac]` saute Safari, `[vite]` n'en garde qu'un essai sur une machine, et `[app]` ajoute l'application compilée.

## Les parties jouées (`test/e2e/parcours.py`)

| Essai | Ce qui est joué |
| --- | --- |
| entier | du premier lancement au retour chez soi : la roue, la nuit, les quatre champs, les savoirs, la vallée |
| nuit_perdue | partir au mauvais toit, être repêché, reprendre le même voyage |
| eau_perdue | la digue qui déborde, la saison finie, revenir en touchant un soleil |
| retour | quitter au milieu, revenir, retrouver sa place ; les réglages |
| anglais | le même début en anglais |
| ecrans | sept tailles, de 320 × 568 à une tablette couchée : rien ne sort de l'écran, tout se touche |
| sans_reseau | fermer, couper le réseau, rouvrir, jouer |
| sans_3d | la puce graphique manque à l'ouverture, ou se perd en jouant : la page repart seule, et la partie est là ; si elle manque toujours, la page le dit |

```
npm test                                       les règles, sans navigateur
npm run build && npm run e2e                   toutes les parties
python3 test/e2e/parcours.py entier ecrans     quelques-unes
MT_BROWSER=webkit npm run e2e                  avec le moteur de Safari
```

## Ce que disent les mesures

- Premier geste utile : 5,9 secondes après l'ouverture. La cible était de dix.
- Mots à l'écran : quatorze au plus, devant la stèle du premier voyage, bouton compris. La cible était de douze.
- Jouer au hasard : une partie gagnée sur 27 au deuxième champ, moins d'une sur cent au troisième, moins d'une sur mille au quatrième.
- Dessin : de 19 000 à 74 000 triangles par image, et moins de 0,4 milliseconde de calcul sur la machine d'essai.
- Sons : aucun ne sature.

## Sur des iPhone simulés, le 1er janvier 2027

| Système | Joué avec un doigt simulé | Resté en route |
| --- | --- | --- |
| iOS 26.5 | dans Safari : la roue, le premier voyage, le jalon, le deuxième voyage ; le jeu posé par les vrais menus, ouvert par son icône, joué, fermé, rouvert sans réseau ; la version 7 derrière l'icône de la version 6 | l'installation, une fois sur deux : l'essai n'a pas trouvé le bouton Partager de Safari |
| iOS 26.2 | dans Safari : la même partie | l'installation : la feuille « Ajouter » de Safari n'est pas venue sur cette machine lente |
| iOS 26.2, application compilée | la roue, les neuf sauvés, l'aube, le premier lâcher ; l'encoche respectée, la partie gardée | |

Ces essais ont trouvé un défaut que les navigateurs d'ordinateur ne montraient pas : toutes les faces éclairées sortaient dans l'ombre. La puce simulée oriente les faces, ou compare les profondeurs, autrement que les autres. Le jeu ne dépend plus de l'un ni de l'autre : il oriente ses faces lui-même, et il vérifie au démarrage que la comparaison de profondeur donne le bon résultat, sinon il la fait à la main. Les images prises ensuite sont justes.

L'application compilée en a trouvé un autre, corrigé dans la version 7.0.1 : quand la puce graphique n'était pas prête à l'ouverture, le jeu disait ne pas pouvoir démarrer. Il réessaie maintenant seul.

## Ce qui n'est pas vérifié

- **La fluidité sur un vrai iPhone.** La simulation n'a pas la même puce. Le jeu mesure sa cadence. Sous 49 images par seconde, il cherche la plus grande finesse de dessin qui en tienne soixante. Si dessiner moins n'y change rien, c'est que le téléphone se bride (économie d'énergie) : il garde alors toute sa finesse. Cette règle est vérifiée sur des puces imaginaires, pas sur de vraies. La page Réglages affiche la cadence et la finesse relevées.
- **Les sons à l'oreille.** Leur niveau est mesuré, personne ne les a écoutés.
- **Le plaisir, et ce que les joueurs retiennent.** Il faut huit personnes et trois questions, avec les seuils du dossier de conception.
- **L'histoire.** Les sources sont dans [SOURCES.md](SOURCES.md) ; aucun égyptologue ne les a relues.
- **TestFlight**, faute de compte Apple Developer.
