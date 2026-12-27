# Essais

## Ce qui est vérifié à chaque envoi

| Travail | Ce qu'il fait                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Site    | mise en forme, types, 18 vérifications sans navigateur (carte, crue, canaux, familles, grenier, histoire jouée en entier par trois joueurs mécaniques, sauvegarde à dix moments, textes dans les deux langues, images, dates), construction, publication                                                                                                                                                                           |
| Essais  | joue la vraie application dans Chromium et dans WebKit, le moteur de Safari                                                                                                                                                                                                                                                                                                                                                        |
| Passage | un téléphone qui a la version 5 : la version 6 doit prendre sa place, page ouverte                                                                                                                                                                                                                                                                                                                                                 |
| iPhone  | compile l'application, la lance sur un iPhone simulé et joue les cinq missions                                                                                                                                                                                                                                                                                                                                                     |
| Safari  | sur la branche `essai`, avant de publier, sur des iPhone simulés : joue la première mission dans Safari avec un vrai doigt, ajoute le jeu à l'écran d'accueil par les vrais menus, pose un champ, touche douze boutons de suite, change la langue, ferme et rouvre. Le jeu tient un journal (`?journal`) de ce que chaque doigt lui a envoyé. Avec `[public]` dans le message : la page déjà publiée, sur un téléphone en français |

## Ce que jouent les essais (`test/e2e/parcours.py`)

| Essai                           | Contenu                                                                                                                                                                                           |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| premiere                        | la première mission entière au doigt : une place refusée, une bonne place, les villageois à rappeler, la terre noire, la moisson en glissant, un canal creusé d'un geste                          |
| entiere                         | les cinq missions dans l'application, chaque feuille fermée au doigt ; puis fermer, rouvrir, tout retrouver                                                                                       |
| epreuves                        | les épreuves : une pente trop raide s'effondre, une trop plate est refusée, la bonne tient ; un halage à sec échoue, puis réussit ; un troc, un nombre, et la croix qui ramène toujours à la cité |
| gestes                          | faire glisser la carte, pincer, toucher un habitant, agrandir, déplacer et retirer une maison, chasser un hippopotame                                                                             |
| garde                           | une heure d'absence : la cité est là, les ateliers ont travaillé. Trois sauvegardes abîmées : le jeu repart sur une cité neuve sans se bloquer                                                    |
| reglages                        | langue, sons, licences, étapes d'installation, effacement                                                                                                                                         |
| horsligne                       | relance et partie sans réseau                                                                                                                                                                     |
| ecrans                          | sept tailles, de 320 × 568 à 1280 × 800 : accueil, cité, étal, fiches, découverte, livre, sept épreuves. Rien ne déborde, rien ne se couvre                                                       |
| textes                          | chaque objectif et chaque découverte, dans les deux langues, sur le plus petit téléphone                                                                                                          |
| retour                          | la 3D retirée en pleine partie : la page se relance seule et la cité est là                                                                                                                       |
| passage (`test/e2e/passage.py`) | l'ancien jeu est ouvert quand le nouveau arrive : seul à l'écran, lent à s'ouvrir, dans deux onglets, ou quitté puis rouvert                                                                      |

Un joueur mécanique (`test/robot.ts`) bâtit la cité avec les mêmes règles qu'un joueur : il place, ramasse, moissonne, échange et attend. Il ne connaît pas les épreuves : elles se jouent seules pendant l'essai entier, et au doigt dans l'essai « epreuves ».

```
npm run build && npm run e2e
python3 test/e2e/parcours.py premiere epreuves     quelques essais seulement
MT_BROWSER=webkit npm run e2e                      avec le moteur de Safari
```

## Durée mesurée

Le joueur mécanique termine les cinq missions en sept à huit minutes de jeu, sans jamais hésiter. Un joueur humain qui lit, explore et se trompe mettra nettement plus longtemps ; cette durée-là n'a pas été mesurée.

## Résultats sur iPhone simulés, le 27 décembre 2026

| Système                        | Vérifié                                                                                                                                                                                                                                  | Non passé                                                                                                          |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| iOS 26.2                       | la première mission au doigt dans Safari ; l'ancien jeu ouvert dans un autre onglet, remplacé par son bouton « Mettre à jour » ; l'icône posée avec la version 5, qui ouvre la version 6 à la première ouverture puis marche sans réseau |                                                                                                                    |
| iOS 26.2, application compilée | démarrage, encoche, champ posé au doigt, sons, sauvegarde                                                                                                                                                                                | la partie entière : l'essai s'arrêtait trop tôt, sa durée est corrigée                                             |
| iOS 26.5                       | l'icône posée avec la version 5, comme ci-dessus                                                                                                                                                                                         | la première mission : l'essai touchait à côté du bouton, il est corrigé, mais GitHub n'avait plus de machine libre |
| iOS 27.2                       | l'ajout à l'écran d'accueil par les vrais menus, douze touchers sur douze, la langue, la cité retrouvée après fermeture ; la première mission au doigt ; la page publiée installée depuis Safari en français, ouverte sur son accueil    | la suite de cette dernière partie, faute de machine libre                                                          |

## Ce qui n'est pas vérifié

- **La fluidité sur un vrai iPhone.** Les iPhone simulés n'ont pas la même puce.
- **Le son à l'oreille.** Les sons sont contrôlés en niveau et en durée ; personne ne les a écoutés avant publication.
- **Le plaisir de jouer** : seul un joueur peut le dire.
- L'envoi à TestFlight, faute de compte Apple Developer.
