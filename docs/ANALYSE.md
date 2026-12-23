# Analyse, choix techniques et risques

## Problème compris

Livrer un jeu d'aventure sur l'histoire et les sciences, jouable dès maintenant, qui s'installe sur un iPhone de la même façon que Mizan : une adresse ouverte dans Safari, « Sur l'écran d'accueil », puis une icône. Le cahier des charges a été écrit pour une équipe Unity ; la demande ajoute une contrainte d'installation immédiate, sans compte développeur payant.

**Ce qui est su.** Le contenu du MVP (une bibliothèque, l'Égypte, trois missions nommées, dix systèmes), les dix règles absolues, les deux langues, le dépôt cible, et la façon dont Mizan est distribué.

**Ce qui est supposé.** Un public à partir de 10 ans environ, seul ou accompagné. Un iPhone sous iOS 16.4 ou plus récent. Des parties de 5 à 20 minutes. Ces hypothèses sont à confirmer avec de vrais joueurs.

**Ce qui reste inconnu.** Le modèle exact de l'iPhone visé, l'existence d'un compte Apple Developer, le budget pour des ressources graphiques et une relecture par un spécialiste de l'Égypte ancienne.

## Lecture critique du concept

Le concept tient sur une idée forte : ouvrir une porte en comprenant ce qu'il y a derrière. Elle donne au savoir un rôle dans l'aventure. Trois exigences du cahier des charges sont en tension, et chacune a demandé un arbitrage.

**Mesurer les connaissances sans examen.** Une question à choix multiples vérifie la mémoire. Le jeu vérifie l'usage : un savoir passe à « compris » quand le joueur s'en sert pour résoudre un problème, puis à « réutilisé » quand il s'en sert ailleurs. Le levier appris à Gizeh sert à Toura pour soulever un bloc ; le dosage de l'eau appris sur la piste sert sur le quai ; le signe de la voile, tracé dans le sable, sert à lire un ordre de mission. Aucun score, aucune note.

**Dire le vrai dans une fiction.** Une reconstitution impose de tout montrer, y compris ce que personne ne sait. La Lentille répond à ce besoin : pointée sur le décor, elle colore chaque chose selon son degré de certitude. Le doute devient un objet de jeu.

**Une ambition de studio pour une première version.** Huit mondes et des personnages conversationnels dépassent largement un premier jalon. Le MVP livré comprend la bibliothèque, l'Égypte et trois missions complètes. Les sept autres portes sont visibles et fermées, sans faux bouton. Les personnages suivent des dialogues écrits.

## Options étudiées

| Option | S'installe sans compte payant | Vraie 3D | Essais possibles ici | Reprise par une équipe Unity |
|---|---|---|---|---|
| Unity, application iOS | non, 7 jours au plus avec un compte gratuit | oui | aucun | totale |
| Unity, export web | oui, 15 à 40 Mo à charger | oui, mémoire limitée dans Safari | aucun | totale |
| Swift et RealityKit | non | oui | compilation seulement | faible |
| Jeu 2D illustré, web | oui | non | complets | partielle |
| **Moteur 3D web et projet Xcode** | **oui, 3 Mo** | **oui** | **complets** | **contenus, règles et textes** |

Les poids indiqués pour Unity sont des ordres de grandeur, non mesurés dans ce projet.

Unity reste le bon outil pour une équipe qui dispose de l'éditeur, d'une licence et de graphistes. Deux faits l'écartent aujourd'hui : l'éditeur n'était pas disponible dans l'environnement où ce jeu a été produit, donc rien n'aurait pu être compilé ni essayé, et une application native ne reste installée sur un iPhone qu'avec un compte Apple Developer. Livrer du C# non compilé aurait enfreint deux des règles absolues : tester avant de déclarer terminé, et ne rien présenter comme fonctionnel qui ne l'est pas.

## Solution retenue et solution de repli

**Solution retenue.** Un moteur écrit en TypeScript sur three.js, une interface Preact, et tout le décor construit par le code. Le même jeu est publié de deux façons : une page installable depuis Safari, et un projet Xcode (Capacitor) compilé automatiquement, prêt pour l'App Store le jour où un compte Apple Developer existe.

**Solution de repli.** Un portage sous Unity. Il devient préférable si l'un de ces seuils est franchi : moins de 30 images par seconde sur l'iPhone visé après réglage, des ressources graphiques de studio à intégrer, ou une sortie sur console. Le portage garderait `content/` (textes, savoirs, sources, dialogues, objets), `physics.ts` et `troc.ts` (règles pures, avec leurs tests), les scénarios d'essai et les sons.

## Affirmations testées

| Affirmation | Essai | Résultat |
|---|---|---|
| Les trois missions se jouent de bout en bout | Partie complète jouée par un script, dans Chromium et dans WebKit, le moteur de Safari | validé |
| Le jeu s'ouvre et se joue sans réseau | Site coupé après le premier chargement | validé dans les deux |
| Le jeu tient sur un téléphone de 5 ans | Triangles, appels de dessin et poids mesurés à chaque essai | partiellement validé : mesuré sur ordinateur, jamais sur un appareil |
| L'effort de traction suit l'expérience publiée en 2014 | Tests unitaires sur la courbe de frottement | validé |
| Le troc a une solution et ne bloque jamais | Exploration de tous les échanges possibles | validé |
| Le jeu revient si le téléphone coupe la 3D | Coupure provoquée, rendue puis jamais rendue | validé |
| Un joueur comprend sans qu'on l'interroge | Aucun essai possible ici | à faire avec 8 personnes, protocole dans [ESSAIS.md](ESSAIS.md) |

## Risques

**Trois causes d'échec plausibles à 6 mois.**

1. *Le joueur finit l'Égypte et ne revient pas.* Trois missions représentent environ une heure, estimation à confirmer. Parade : observer 8 joueurs avant d'ouvrir un deuxième monde, et ne lancer la Grèce que si la majorité demande la suite.
2. *Une erreur historique est relevée publiquement.* Les textes ont été écrits d'après des sources citées, sans relecture par un égyptologue. Parade : faire relire [SOURCES.md](SOURCES.md) avant toute diffusion large.
3. *Le téléphone chauffe ou ralentit.* La résolution s'adapte seule, et un réglage « Légère » existe. Parade : essai de 20 minutes sur un appareil ancien, avec mesure de la batterie.

**Risques techniques suivis.**

- *Sauvegarde.* Elle vit sur l'appareil. Supprimer l'icône l'efface. Le jeu tient deux copies et sait exporter la partie dans un fichier ; une synchronisation en ligne reste à construire.
- *Safari.* Une mise à jour d'iOS peut changer le comportement des pages installées. Les essais automatiques sur iPhone simulé servent d'alerte.
- *Dépendance à une personne.* Le code est commenté en français, formaté et testé, mais sa prise en main demande de connaître TypeScript et la 3D temps réel.

**Risques pédagogiques.**

- *Retenir la fiction comme un fait.* D'où la Lentille, les mentions « inventé pour l'histoire » et les biographies qui distinguent les personnes attestées des personnages.
- *Simplifier jusqu'au faux.* Les valeurs de force, d'enfoncement et de courant viennent de calculs. Les distances raccourcies et les prix inventés sont signalés dans le jeu.

## Points ouverts

- Mesurer la fluidité et la chaleur sur l'iPhone réel. Seuil : 30 images par seconde au minimum sur le chantier, après 5 minutes.
- Décider de la relecture historique, et par qui.
- Décider d'une sortie sur l'App Store. Elle demande un compte Apple Developer et quatre secrets dans le dépôt, décrits dans [INSTALLATION.md](INSTALLATION.md).
