# Contrôle face au cahier des charges

Version 1.0, relevé du 23 décembre 2026. Le document de référence est le cahier des charges « Mind Travel, master development prompt ».

## Diagnostic

Les dix points du MVP sont livrés, et chacun est parcouru par un essai automatique. Sur 40 exigences relues une à une, 25 sont conformes, 12 sont livrées dans une version réduite, 2 ne sont pas livrées et une a été écartée avec ses raisons. Trois vérifications manquent encore, et aucune ne peut se faire par le code : un iPhone réel, de vrais joueurs, un spécialiste de l'Égypte ancienne.

## Exigences

| Chapitre | Exigence | État | Précision |
|---|---|---|---|
| 3 | Ouverture avec la voix et le texte imposés | conforme | Texte identique au mot près ; la voix est une synthèse |
| 3 | Explorateur à créer | réduit | Prénom, silhouette, coiffure, tenue et sac. L'équipement change l'apparence, sans effet sur les règles |
| 3 | Bibliothèque avec carte, chronologie, portes, musée, laboratoire, découvertes et journal | conforme | Un meuble ou un lieu pour chacun |
| 3 | Bibliothèque qui s'enrichit | conforme | Étoiles, socles et rayonnages se remplissent |
| 4 | Environnement égyptien vivant | conforme | 26 habitants au travail, un port, un marché, une boulangerie, un chantier |
| 4 | Ville à parcourir | réduit | Les maisons ne se visitent pas |
| 4 | Mission « Le mystère des bâtisseurs » en 5 étapes | conforme | Un chef de chantier inventé remplace l'architecte |
| 4 | Faits, hypothèses, débats et fiction distingués | conforme | La Lentille les colore dans le décor, les fiches les nomment |
| 4 | Cinq autres missions égyptiennes | réduit | Hiéroglyphes et commerce sont jouables. Mathématiques, médecine et rites existent sur le papier |
| 4 | Une façon de jouer propre à chaque mission | conforme | Doser et tirer, tracer et orienter, échanger et naviguer |
| 5 | Exploration libre et endroits secrets | réduit | Cinq objets cachés ; aucun lieu fermé à découvrir |
| 5 | Énigmes de logique, d'observation, de mémoire, de géométrie, de science et de déduction | conforme | Répartition dans JEU.md |
| 5 | Expériences manipulables | conforme | Sable, levier et chargement suivent un calcul physique testé |
| 5 | Personnages historiques documentés, personnages fictifs signalés | conforme | Cinq personnes attestées ont une biographie sourcée |
| 5 | Collection avec fiche interactive | réduit | 15 objets et cinq biographies ; aucune carte à collectionner |
| 5 | Défis d'observation | conforme | Cinq détails du marché, cinq phrases à réfuter |
| 6 | Architecture pour huit mondes | réduit | Portes et données sont prêtes. La mise en scène devra être généralisée au deuxième monde |
| 7 | Journal, fiches, rappels, réactivation, progression par domaine | conforme | Trois états par savoir, une application au moins pour chacun des 19 |
| 7 | Ni notification agressive, ni punition de l'absence | conforme | Aucune notification n'existe |
| 8 | Dialogues écrits et base de faits sourcée | conforme | 40 dialogues, 29 références |
| 8 | Architecture pour des personnages conversationnels | réduit | Principe et garde-fous décrits, aucun code |
| 9 | Identité visuelle, musique et bruits originaux | réduit | Tout est produit par le code. Visages et mains restent simples de près |
| 10 | Douze écrans | conforme | Chacun est vérifié en cinq tailles |
| 10 | Joystick, bouton d'action, caméra au doigt, gestes des énigmes | conforme | Clavier en plus sur ordinateur |
| 10 | Formats Android et iOS | réduit | Les tailles sont vérifiées, aucun appareil Android n'a servi |
| 11 | Unity avec C# | écarté | Motifs et seuils de retour dans ANALYSE.md |
| 11 | Architecture modulaire, données séparées du code | conforme | `content/` ne contient aucun code |
| 11 | Sauvegarde, profils et progression persistante | conforme | Double copie, export, plusieurs voyageurs |
| 11 | Versions des contenus | conforme | Une mission modifiée reprend à son début, l'acquis reste |
| 11 | Téléchargement progressif des mondes | réduit | Gizeh se charge au passage de la porte ; un paquet par monde reste à faire |
| 11 | Jeu hors ligne, besoins de connexion identifiés | conforme | Trois besoins seulement, listés dans ARCHITECTURE.md |
| 11 | Synchronisation en ligne | non livré | Export et reprise d'un fichier en attendant |
| 11 | Français, anglais, autres langues possibles | conforme | Aucune phrase manquante dans les deux langues |
| 12 | Modèle payant éthique | non livré | Un palier est prévu par monde, aucun achat n'est branché |
| 13 | Sous-titres, taille du texte, commandes simplifiées, palette adaptée, volumes, explications à rejouer | conforme | Dans les Réglages, et au laboratoire pour les explications |
| 13 | Fluidité sur mobile | réduit | Mesurée sur ordinateur et sur iPhone simulé |
| 14 | MVP en dix points | conforme | Détail dans PLAN.md |
| 15 | Conception, parcours, boucles, architecture, choix, risques | conforme | ANALYSE.md, JEU.md, ARCHITECTURE.md |
| 15 | Validation | réduit | Aucun essai avec des joueurs |
| 15 | Instructions de compilation et de déploiement | conforme | Le chemin vers TestFlight est écrit, jamais essayé |

## Défauts trouvés par ce contrôle, puis corrigés

- Deux biographies du musée ne pouvaient jamais s'afficher.
- Huit savoirs étaient découverts sans jamais servir. Une enquête finale et 3 applications dans les missions y répondent.
- La chronologie manquait dans la bibliothèque elle-même. Un cadran solaire l'ouvre désormais.
- Une annonce pouvait couvrir l'objectif, la consigne d'un jeu ou le titre d'une page.
- Des noms de la carte étaient coupés au bord de l'écran ou se couvraient.
- L'iPhone simulé a perdu la 3D sans la retrouver, et l'image restait vide. Le jeu se relance maintenant seul.
- La documentation se contredisait sur le nombre de joueurs à observer, sur une ouverture prétendument rejouable et sur la version de Node.

## Décisions attendues

| Sujet | Options | Recommandation | Effet |
|---|---|---|---|
| Suite du développement | Observer des joueurs, écrire une mission, refaire les visages | Observer huit joueurs | Le reste dépend de ce qu'ils comprennent |
| Relecture historique | Égyptologue, enseignant, aucune | Un égyptologue, à partir de SOURCES.md | Nécessaire avant une diffusion large |
| Distribution | Page installable seule, ou App Store en plus | Garder la page pour les essais | L'App Store demande un compte Apple Developer payant |

## À confirmer sur l'iPhone

| Point | Pourquoi |
|---|---|
| Fluidité au marché et pendant le halage | Seuil fixé à 30 images par seconde |
| Chaleur et batterie après 20 minutes | Aucun simulateur ne les mesure |
| Son des haut-parleurs et de la voix | Les niveaux sont calculés, personne ne les a écoutés |
| Tracé des signes au doigt | Tolérance réglée sans doigt d'enfant |

## Vérifications exécutées

| Vérification | Résultat |
|---|---|
| Types, mise en forme, 29 essais unitaires | sans erreur |
| Contenus : deux langues, sources, occasion de servir pour chaque savoir | 19 savoirs, 40 dialogues, 308 textes, rien ne manque |
| 18 parcours complets dans Chromium et dans WebKit | tous réussis |
| Parcours sur un iPhone 17 Pro simulé, iOS 26.2 | réussi |
| Compilation pour iPhone, sans signature | réussie |
| Liens entre documents | tous valides |
| Installation depuis Safari sur un iPhone simulé | en attente de la mise en ligne du site |
| iPhone réel, joueurs, spécialiste, lecteur d'écran, TestFlight | non exécuté |
