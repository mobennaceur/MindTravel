# Essais

## Ce qui est vérifié à chaque envoi

**Règles et données** (`npm run typecheck`, `npm run content`, `npm test`). Types, présence de chaque texte en deux langues, sources de chaque savoir. Puis 29 essais unitaires :

- physique : courbe de frottement, nombre de haleurs, levier, enfoncement et équilibre de la barge, vitesse sur le Nil ;
- troc : une solution existe, elle demande au moins deux échanges, aucun chemin ne bloque le joueur ;
- sauvegarde : création, reprise d'une ancienne version, changement de contenu, fichier abîmé ou étranger refusé ;
- chemins : mur contourné, but enfermé, limites du lieu ;
- géométrie : chaque volume présente ses faces vers l'extérieur ;
- cadence : la résolution baisse quand cela sert, et l'image reste nette en économie d'énergie.

**Parties complètes** (`npm run e2e`). Un script joue la vraie application dans Chromium et dans WebKit, le moteur de Safari. L'horloge du jeu est pilotée, ce qui permet de jouer une mission en quelques secondes. Une erreur dans la console, un fichier manquant ou un texte absent font échouer l'essai.

| Essai | Ce qu'il fait |
|---|---|
| Ouverture | Texte de la voix, prénom obligatoire, joystick et caméra au doigt, passage de la porte |
| Bibliothèque | Carte, journal, frise, laboratoire, musée et voûte, ouverts chacun depuis son meuble |
| Mission 1 | Cinq indices, un lien faux puis trois justes, sable trop sec, bien dosé, trop mouillé, appui trop loin, trop près, juste, halage quitté puis repris |
| Mission 2 | Quatre tracés, un mauvais bloc, le bon, un nom gravé à l'envers, un signe en trop, le nom juste |
| Mission 3 | Cinq observations, un troc refusé puis deux acceptés, mauvaise voile dans les deux sens, navigation, barge qui penche puis équilibrée, trois réponses sur le quai |
| Objets hors de leur temps | Les cinq trouvés, renvoyés, rangés |
| Cinq phrases fausses | Une mauvaise preuve, cinq bonnes, partie fermée au milieu puis reprise |
| Reprise | Les 26 étapes : objectif présent, chemin qui mène au but |
| Sauvegarde | Rechargement, export, reprise, mauvais fichier, stockage effacé, deux voyageurs |
| Installation | Bouton et étapes vus depuis Safari, depuis Chrome, et depuis la version installée |
| Hors ligne | Site coupé après le premier chargement : ouverture, création, voyage |
| Langues | Toutes les pages en anglais, aucun mot français oublié |
| Clavier, commandes simplifiées | Jouer sans écran tactile, jouer sans joystick |
| Écrans | 15 pages et 9 panneaux de jeu en cinq tailles : rien ne dépasse, 42 px au moins par cible, 13 px au moins par texte, aucune annonce sur un objectif, aucun nom coupé ou couvert sur la carte |
| Mémoire graphique | Reprise par le système puis rendue : l'image est la même. Jamais rendue : le jeu se relance seul, au même endroit |
| Sons | Chaque bruit et chaque musique : ni silence, ni saturation, niveaux proches |
| Budgets | Poids, triangles, appels de dessin |

**iPhone simulé** (travail « iPhone »). L'application est compilée puis lancée sur un iPhone simulé, avec des captures d'écran à chaque étape.

**Installation** (travail « Installation »). Après chaque publication, la page est ouverte dans Safari sur un iPhone simulé, ajoutée à l'écran d'accueil en suivant les mots affichés par le jeu, ouverte depuis son icône, fermée, rouverte, puis privée de réseau. Les mots français sont comparés à ceux des menus.

## Résultats de la version 1.0

Relevés le 23 décembre 2026.

- **Règles et données** : 29 essais unitaires sur 29.
- **Parties complètes** : 18 essais sur 18 dans Chromium et dans WebKit, sans erreur dans la console.
- **Poids** : 3,0 Mo, dont 1,0 Mo de code.
- **Affichage à Gizeh** : 814 000 triangles et 75 appels de dessin près du traîneau, 912 000 et 88 au marché. À la bibliothèque : 106 000 et 11.
- **Musiques** : de -26 à -21 dB en moyenne, crêtes à 0,62 au plus.
- **iPhone 17 Pro simulé, iOS 26.2** : le parcours complet passe, de l'écran titre au carnet, et la 3D est visible à chaque étape. Cadence de 22 images par seconde à l'écran titre, 34 dans la bibliothèque et 21 à Gizeh, sur une machine sans carte graphique : ces chiffres ne valent pas pour un vrai téléphone.
- **Compilation pour un iPhone réel** : réussie, sans signature.

Quatre défauts sérieux ont été trouvés par ces essais et corrigés : un toucher qui déplaçait le joueur à l'autre bout du chantier, une erreur de la musique au premier démarrage du son, une image interrompue quand le téléphone reprend la mémoire graphique, et une image vide quand il ne la rend pas.

## Ce qui n'a pas été essayé

- **Un iPhone réel.** La fluidité, la chaleur, la batterie, le son des haut-parleurs et la précision du doigt restent à vérifier.
- **Des joueurs.** Seules des parties automatiques ont été jouées.
- **La justesse historique**, par un spécialiste.
- **L'envoi à TestFlight**, faute de compte Apple Developer.
- **Un lecteur d'écran**, au-delà des noms donnés aux boutons.

## Protocole avec des joueurs

Huit personnes, dont trois enfants de 10 à 14 ans. 30 minutes chacune, seule avec le téléphone. L'observateur se tait et note.

**Pendant.** Le moment et le lieu de chaque hésitation de plus de 20 secondes. Les textes passés sans être lus. Les sourires et les soupirs.

**Juste après, trois questions ouvertes.** Que s'est-il passé avec le traîneau ? Comment sait-on ce que le jeu raconte ? Qu'est-ce qui était inventé ?

**Une semaine plus tard, une seule.** Comment déplacerais-tu une charge lourde sur une plage ?

**Seuils.** Six joueurs sur huit finissent la première mission sans aide. Cinq citent l'eau et la bonne dose. Cinq savent dire qu'une partie est inventée. En dessous, la mission est à revoir avant d'en écrire une autre.
