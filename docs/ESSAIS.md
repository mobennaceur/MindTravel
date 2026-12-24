# Essais

## Ce qui est vérifié à chaque envoi

`npm run e2e` joue la vraie application dans un navigateur, au doigt. Le temps du jeu est accéléré.

| Essai | Ce qu'il exige |
|---|---|
| premier lancement | un titre, un bouton, et la première expérience commence ; le geste se montre en moins de deux secondes |
| ouverture | la Terre tourne sous le doigt et revient d'elle-même ; une lumière ouvre son monde, une petite dit « En préparation » ; la traversée se presse d'un doigt et disparaît si l'on demande moins d'animations |
| parcours complet | un joueur qui ne fait que recopier les gestes montrés va de « Commencer » au musée plein, par les seuls boutons du jeu |
| échecs | dix fautes volontaires : nuit tombée, sable noyé, mauvaise lettre, canal perdu, roue trop grande, eau qui déborde, arc effondré, maisons à sec ; la partie se finit toujours ensuite |
| atlas | les six rangements, les points jouables, les fiches « En préparation », un fil suivi de l'Égypte à Rome |
| musée | objets, neuf fiches complètes avec leurs sources, liens, fil du temps, partie rejouée |
| reprise | fermer au milieu, retrouver la même manche, survivre à un stockage effacé, tout effacer après confirmation ; suivre la langue du téléphone tant que le joueur n'en a pas choisi une |
| langues | aucun mot français en anglais ni l'inverse, y compris dans ce que dessine la toile |
| écrans | huit écrans, de 320 × 568 à 1440 × 900, debout et couché, avec encoche : rien ne sort, rien ne se couvre, aucun texte coupé, chaque geste à portée du doigt |
| aides | la solution ne se montre pas sans être demandée après la première manche ; le bouton d'aide montre toujours un geste utile ; clavier et noms lus par VoiceOver |
| sons, hors ligne, mise à jour, pannes, budgets | le son démarre et se coupe, le jeu tient sans réseau, propose la nouvelle version, survit à un stockage fermé, reste autour de 1 Mo |
| singe | des centaines de gestes au hasard dans chaque expérience : rien ne casse, et la partie se finit ensuite |

S'y ajoutent 33 essais de calcul (`npm test`) : un arc de pierres en coin tient et un bloc droit le fait tomber, chaque pilier mince réclame son contrefort, chaque train d'engrenages n'a qu'une bonne réponse, aucune ville ne se contente de moins de fontaines, chaque aqueduc a une pente possible, un signe garde le même son d'un nom à l'autre.

Les mêmes parties sont jouées dans Chromium et dans WebKit, le moteur de Safari. Le projet iOS est compilé, puis essayé sur un iPhone simulé. La page publiée est ouverte dans Safari, ajoutée à l'écran d'accueil et rouverte sans réseau.

## Ce qui ne l'est pas

- **Le plaisir.** Une machine vérifie qu'une expérience se comprend et se termine. Elle ne dit pas si l'on en sourit, ni si l'on a envie de la suivante.
- **Un iPhone réel.** La cadence, la chaleur et l'autonomie n'ont pas pu être mesurées : les machines d'essai n'ont pas de carte graphique.
- **Les sons à l'oreille.** Leur niveau est mesuré, leur déclenchement vérifié. Personne ne les a écoutés avant la livraison.
- **L'histoire.** Les textes viennent des sources citées ; aucun historien ne les a relus.
- **TestFlight et App Store.** Le chemin est écrit, il attend un compte développeur Apple.

## Essayer avec des joueurs

Six personnes suffisent pour voir l'essentiel : deux adolescents, deux adultes curieux d'histoire, deux qui ne le sont pas. On donne le téléphone ouvert sur l'accueil et on se tait.

| Question | Ce que l'on observe | À revoir si |
|---|---|---|
| Accessibilité | temps avant le premier geste utile | plus de 10 secondes, deux joueurs sur six |
| Plaisir | sourires, manches recommencées pour voir | personne ne recommence rien |
| Public | un adolescent et un adulte décrivent le jeu | l'un des deux dit « c'est pour les enfants » |
| Diversité | expérience préférée de chacun | tous citent la même, ou aucune |
| Culture | « raconte-moi ce que tu as fait » | la découverte n'apparaît pas dans le récit |
| Simplicité | recours au bouton d'aide | plus de trois fois par expérience |
| Rejouabilité | ce que fait le joueur quand on ne dit rien à la fin | il pose le téléphone sans ouvrir un autre monde |
