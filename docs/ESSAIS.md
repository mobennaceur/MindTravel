# Essais

Un essai joue le vrai jeu avec de vrais touchers. Il dit que le jeu marche, pas qu'il est bon : le plaisir et la compréhension demandent des joueurs.

## À chaque envoi

- **Site** (`main`) : mise en forme, types, treize vérifications des règles, construction, publication.
- **Essais** (`main` et `essai`) : la partie entière dans Chromium et dans WebKit, le moteur de Safari.
- **Passage** (`main` et `essai`) : un téléphone qui a la version 6 reçoit la version 7. Seul à l'écran, lent, dans deux onglets, ou quitté puis rouvert : le nouveau jeu prend sa place, sans rien demander et jamais au milieu d'une mission.
- **iPhone** (`main`) : compile l'application, la lance sur un iPhone simulé et joue l'ouverture, la nuit entière et le premier champ.
- **Safari** (`essai`) : sur des iPhone simulés, avec un doigt simulé par Xcode. Jouer dans Safari ; poser le jeu par les vrais menus, l'ouvrir par son icône, le jouer, le rouvrir sans réseau ; retrouver la version 7 derrière l'icône de la version 6.

Dans le message d'un envoi sur `essai`, `[sans mac]` saute Safari, `[vite]` n'en garde qu'un essai sur une machine, et `[app]` ajoute l'application compilée.

## Les parties jouées (`test/e2e/parcours.py`)

| Essai | Ce qui est joué |
| --- | --- |
| entier | du premier lancement au retour chez soi : la roue, la nuit, les quatre champs, les savoirs, la vallée |
| presse | le quai touché à l'instant où le dernier monte, ou avant : la barque part dès que tout le monde est là ; un toit vide, le quai sans personne à bord, un simple toucher sur la stèle |
| impatients | trente-deux parties où l'on touche n'importe quoi, à soixante et à trente images par seconde : la nuit et les quatre champs se finissent toujours |
| nuit_mouillee | le mauvais toit d'abord : trois personnes nagent, on les repêche, la nuit se finit |
| eau_perdue | le temps qui attend qu'on referme ; plus tard une digue qui cède, cinq jours de perdus, le champ fini quand même et rejoué |
| retour | quitter au milieu, revenir, retrouver sa place ; les réglages |
| anglais | le même début en anglais |
| ecrans | sept tailles, de 320 × 568 à une tablette couchée : rien ne sort de l'écran, rien ne se chevauche, chaque digue s'ouvre et se referme |
| sans_reseau | fermer, couper le réseau, rouvrir, jouer |
| sans_3d | la puce graphique manque à l'ouverture, ou se perd en jouant : la page repart seule, et la partie est là ; si elle manque toujours, la page le dit |

```
npm test                                       les règles, sans navigateur
npm run build && npm run e2e                   toutes les parties
python3 test/e2e/parcours.py entier ecrans     quelques-unes
MT_BROWSER=webkit npm run e2e                  avec le moteur de Safari
```

## Ce que disent les mesures

- Premier geste utile : 6 secondes après l'ouverture. La cible était de dix.
- Mots à l'écran pendant qu'on joue : quatorze au plus. La cible était de douze.
- Joueurs simulés : tous finissent les quatre champs, même distraits ; qui fait de la place en bas n'y fait céder aucune digue.
- Dessin : de 17 000 à 77 000 triangles par image, et 1,5 milliseconde de calcul au plus sur la machine d'essai.

## Sur iPhone simulé

Version 7.1.0, le 1er janvier 2027, sur des iPhone 17 Pro. Ces machines n'ont pas de carte graphique : le jeu y dessine peu, et la cadence relevée ne vaut pas pour un vrai téléphone.

| Où | Ce qui a été joué | Résultat |
| --- | --- | --- |
| application compilée, iOS 26.2 | l'ouverture, la nuit entière, le premier champ, le début du deuxième | neuf personnes rentrées au sec, champ semé en six jours |
| Safari, iOS 26.2 et 26.5, avec un doigt simulé par Xcode | l'ouverture, la nuit entière, le premier champ ; fermer et rouvrir | même résultat ; sur la machine la plus lente, Safari lui-même n'a pas voulu se relancer après la partie |
| icône posée par le menu Partager, iOS 26.2 et 26.5 | ouvrir, jouer la même partie, fermer, couper le réseau, rouvrir, changer de langue | tout passe |
| icône posée avec la version 6, iOS 26.2 et 26.5 | l'ouvrir | elle ouvre la version 7 |

Le robot de l'application compilée a d'abord échoué, et il avait raison : le quai touché à l'instant où le dernier passager montait était oublié, et la barque restait là. En cherchant plus loin, un joueur pressé bloquait la nuit dix fois sur seize : touché trop tôt, le quai faisait partir la barque à moitié pleine, et plus personne ne pouvait venir chercher les autres. La barque attend maintenant tout le monde et se souvient de ce qu'on lui a demandé. Cent soixante nuits jouées au hasard se finissent toutes.

## Ce qui n'est pas vérifié

- **La fluidité sur un vrai iPhone.** La simulation n'a pas la même puce. Le jeu mesure sa cadence. Sous 49 images par seconde, il cherche la plus grande finesse de dessin qui en tienne soixante. Un téléphone en économie d'énergie est reconnu au départ et garde toute sa finesse. Cette règle est vérifiée sur des puces imaginaires, pas sur de vraies. La page Réglages affiche la cadence et la finesse relevées.
- **Les sons à l'oreille.** Leur niveau est mesuré, personne ne les a écoutés.
- **Le plaisir, et ce que les joueurs retiennent.** Il faut huit personnes et trois questions, avec les seuils du dossier de conception.
- **L'histoire.** Les sources sont dans [SOURCES.md](SOURCES.md) ; aucun égyptologue ne les a relues.
- **TestFlight**, faute de compte Apple Developer.
