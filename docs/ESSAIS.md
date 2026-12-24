# Essais

## Ce qui est vérifié à chaque envoi

`npm run e2e` joue la vraie application dans un navigateur, avec un doigt qui ne connaît que l'image : il pose, glisse, relâche. Le temps du jeu est accéléré, la partie entière prend une minute.

| Essai | Ce qu'il exige |
|---|---|
| premier lancement | aucun texte à lire, une main visible en moins de 2 s, on joue 7 s après le premier geste |
| niveaux | les cinq niveaux à la suite : chaque tableau est raté, repris, puis réussi, jusqu'à la surprise finale |
| imitateur | un joueur qui ne sait ni lire ni deviner attend la main, copie son geste au pixel près et touche le plus gros bouton : il doit finir tout le jeu |
| singe | environ 800 gestes au hasard, bacs et découvertes compris : rien ne casse, et après chaque gâchis, copier la main suffit pour finir le tableau |
| consignes courtes | cinq mots au plus par consigne, vingt par découverte |
| reprise | quitter au milieu, fermer la page, revenir au même tableau, tout effacer |
| bacs à sable | chaque matière répond, les records se gardent |
| découvertes | chaque scène réagit au doigt ; « En savoir plus » affiche les bons degrés et les bonnes sources |
| langues | le français et l'anglais, avec changement en route |
| écrans | sept écrans, de 320 × 568 à la tablette, debout et couché, avec et sans encoche : rien ne sort, rien ne se chevauche, tout reste à portée du doigt |
| ombres | le soleil éclaire le décor même sur un appareil qui compare mal les profondeurs |
| aides | la main revient quand on hésite, mouvements réduits, clavier, noms lus par VoiceOver |
| sons, hors ligne, mise à jour, pannes, budgets | le son démarre et se coupe, le jeu tient sans réseau, propose la nouvelle version, survit à une perte de la 3D, reste autour de 2 Mo |

S'y ajoutent 24 essais de règles (`npm test`) : l'eau ne traverse pas la terre, un ressort s'arrête, une sauvegarde abîmée n'empêche pas de jouer, les chiffres affirmés par le jeu se recalculent.

Les mêmes parties sont jouées dans Chromium et dans WebKit, le moteur de Safari. Le projet iOS est compilé, puis essayé sur un iPhone simulé. La page publiée est ouverte dans Safari, ajoutée à l'écran d'accueil et rouverte sans réseau.

## Ce qui ne l'est pas

- **Le plaisir.** Une machine vérifie qu'un niveau se comprend et se termine. Elle ne dit pas s'il fait rire. Le protocole ci-dessous est la seule vraie mesure.
- **Un iPhone réel.** La cadence, la chaleur et l'autonomie n'ont pas pu être mesurées : les machines d'essai n'ont pas de carte graphique.
- **Les voix et les bruits à l'oreille.** Leur présence, leur durée et leur prononciation phonétique sont contrôlées. Personne ne les a écoutés avant la livraison.
- **TestFlight et App Store.** Le chemin est écrit, il attend un compte développeur Apple.

## Essayer avec des joueurs

Cinq personnes suffisent pour voir l'essentiel : deux enfants de 8 à 11 ans, un adolescent, deux adultes. On donne le téléphone ouvert sur la boîte et on se tait.

À noter, niveau par niveau : le temps avant le premier geste utile, les rires, les moments où la personne cherche, les tableaux recommencés pour le plaisir. À la fin, une seule question : « Raconte-moi ce que tu as fait. » Un niveau est à revoir si deux joueurs sur cinq restent bloqués plus de trente secondes, ou si personne ne parle de sa découverte.
