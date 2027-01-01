# Le jeu

## La boucle

Toucher, voir le monde répondre, corriger. Une partie dure de quarante secondes à une minute. Un nouvel essai part en moins de deux secondes.

Trois règles tiennent tout le reste.

- **On joue en touchant ce qu'on voit.** Ce qui se touche porte toujours un signe : une bulle, un bouton rond, ou une main quand personne ne bouge.
- **Personne ne perd.** Une erreur se voit tout de suite et se paie, en jours ou en habits trempés. Elle ne renvoie jamais au début.
- **Gagner une mission ne prouve rien.** Un savoir monte quand on prévoit juste, ou quand on réussit un cas nouveau sans aide.

## L'ouverture

La ville est allumée, la nuit, sous la pluie. Ses quartiers s'éteignent un à un, la rivière monte. La roue de la vanne suit le doigt et se bloque. « D'autres ont vaincu l'eau, il y a 3 800 ans. »

Ensuite c'est l'accueil. Chaque mission réussie rallume un morceau de la ville, sous les yeux du joueur.

## La nuit des marques

Neuf personnes à ramener, trois par voyage. On touche un toit, la barque y va en contournant les maisons ; quand elle est pleine, on touche le quai. On peut aussi la tirer du doigt. Elle attend que tout le monde soit monté : qui touche le quai trop tôt la voit partir dès que le dernier est à bord, et personne n'est oublié sur un toit.

- L'eau ne monte pas avec le temps mais avec les voyages : une marque par voyage. Personne n'est pressé par une horloge pendant qu'il découvre un principe.
- À chaque retour, elle laisse un trait sur la stèle. Les traits restent visibles sous l'eau : l'intervalle se lit d'un coup d'œil.
- Entre deux voyages, on plante un jalon rouge là où l'eau sera au prochain retour : on touche la stèle, ou on l'y fait glisser. La main d'aide montre le geste, jamais la hauteur. Sa ligne apparaît sur toutes les maisons, et la bulle d'un toit placé dessous devient rouge.

Au premier voyage, un seul toit est occupé. Ensuite l'eau entre dans deux autres maisons, et leurs habitants montent sur les toits. Deux appellent à la fois : la ligne rouge dit lequel l'eau atteindra d'abord. Qui se trompe voit trois personnes se mettre à nager. On les repêche, elles rentrent trempées, et le jour se lève quand même.

## Cinquante jours d'eau

On touche une digue, une équipe l'ouvre ; on la retouche, elle la referme. Une brèche laisse passer une marque par jour, et un jour dure une seconde. Le temps ne passe que quand l'eau coule. Un bassin contient huit marques, celui du village un peu plus de six : une ligne rouge le dit sur son mur.

| Champ | Ce qu'il ajoute | Le plus court | Joueur attentif |
| --- | --- | --- | --- |
| Le champ du batelier | un bassin, le geste | 6 jours | 6 jours |
| Deux champs | une seule équipe : faire de la place en bas | 15 jours | 17 jours |
| L'escalier d'eau | deux équipes, trois niveaux | 15 jours | 17 jours |
| Cinquante jours d'eau | trois équipes, six bassins, un village | 20 jours | 31 jours |

Quand un bassin est presque plein, le temps ralentit et le bouton à toucher devient rouge. La toute première fois, l'eau attend même que le joueur referme. Un bassin qui déborde fait céder sa digue : l'eau descend d'un coup, et refaire la digue coûte cinq jours. La partie continue.

Un bassin se sème quand il est sec et que plus rien ne peut lui arriver d'en haut. Le nombre de jours est gardé : on rejoue un champ pour faire mieux.

Ces chiffres viennent de joueurs simulés (`test/jeu.test.ts`). Même celui qui ne fait presque jamais attention finit les quatre champs.

## Les savoirs

| État | Ce qu'il faut |
| --- | --- |
| Découvert | un premier essai |
| Compris | deux essais justes de suite, sur des cas nouveaux, sans aide |
| Appliqué | les six bassins du village vidés sans qu'une digue cède ; pour la marque, une mission encore à construire |
| Maîtrisé | le principe retrouvé trois jours plus tard au moins (la lettre qui le demande n'est pas encore construite) |

Un essai est juste à une paume près pour la marque, et sans digue cédée pour le bassin. Un champ rejoué ne compte plus comme un cas nouveau. Ces seuils sont des valeurs de départ, à régler avec des joueurs.

## Direction artistique

Tout est peint, de jour comme de nuit : un trait d'encre autour des formes, deux tons par matière, l'eau qui reflète la scène. La nuit éteint les couleurs, la lune les teinte, les lampes les rendent. Le plein jour est saturé : terre, feuillage, sable, ciel. Le rouge n'appartient qu'au jalon et à la ligne à ne pas dépasser.

Aucune fenêtre, aucune monnaie, aucune barre d'énergie, aucune publicité. Une phrase à la fois : celui qui parle prend la place du titre.
