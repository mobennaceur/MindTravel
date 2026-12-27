# Installation, publication et compilation

## Sur un iPhone ou un iPad

1. Ouvrir <https://mobennaceur.github.io/MindTravel/> dans **Safari**.
2. Toucher **Partager**. Sur iOS 27, il est dans le menu de la page, à gauche de l'adresse. Sur iOS 26, il est derrière les trois points, à droite. Avec des onglets en bas ou en haut, ou sur un iOS plus ancien, le bouton est déjà visible.
3. Faire défiler la liste et choisir **Sur l'écran d'accueil**, puis **Ajouter**.
4. Ouvrir le jeu depuis son icône.

iOS 16.4 ou plus récent est nécessaire. La première ouverture demande une connexion et charge environ 4,5 Mo. Ensuite, le jeu s'ouvre en avion comme dans le métro.

**La partie est enregistrée sur l'appareil.** La version installée et la page dans Safari ont chacune leur sauvegarde : mieux vaut installer avant de commencer. Supprimer l'icône efface la partie.

**Mise à jour.** Le jeu cherche une nouvelle version à chaque ouverture avec une connexion. Un bandeau la propose, jamais pendant un combat. Sans y toucher, il suffit de quitter le jeu un instant : elle s'installe pendant ce temps.

**Venir d'une ancienne version.** L'ancien jeu s'ouvre parfois une dernière fois, puis le nouveau prend sa place. Le dessin de l'icône, lui, ne change pas : l'iPhone le copie au moment de l'installation et ne le relit plus ([bogue WebKit 216197](https://bugs.webkit.org/show_bug.cgi?id=216197)). Pour voir la nouvelle, supprimer l'icône et refaire les étapes 1 à 3. La partie des versions 1 à 4 n'est pas reprise, le jeu n'est plus le même.

## Sur Android ou un ordinateur

Ouvrir la même adresse dans Chrome ou Edge. L'installation est proposée dans les réglages quand le navigateur le permet. La souris remplace le doigt.

## Publier le site

Une seule fois, dans le dépôt : **Settings, Pages, Build and deployment, Source : GitHub Actions**.

Ensuite, chaque envoi sur la branche `main` lance le travail « Site », qui vérifie la mise en forme, les types et les règles, construit la page et la publie. Une erreur arrête la publication, et la version en ligne reste en place.

## Compiler l'application iOS

Il faut un Mac avec Xcode 26 et Node 22.18 ou plus récent.

```
npm ci
npm run ios
npx cap open ios
```

Dans Xcode, choisir son équipe sous *Signing & Capabilities*, brancher l'iPhone et lancer. Avec un identifiant Apple gratuit, l'application s'ouvre pendant 7 jours, puis doit être réinstallée.

Sans Mac : le travail « iPhone » compile l'application à chaque envoi. Il l'essaie sur un iPhone simulé et dépose un fichier `MindTravel-non-signe.ipa`, à signer avec son propre compte.

## Envoyer à TestFlight

Il faut un compte Apple Developer (abonnement annuel payant), une application créée dans App Store Connect sous l'identifiant `fr.mindtravel.app`, et quatre secrets dans le dépôt, sous *Settings, Secrets and variables, Actions* :

| Secret | Où le trouver |
|---|---|
| `APPLE_TEAM_ID` | Compte développeur, Membership details |
| `ASC_KEY_ID` | App Store Connect, Utilisateurs et accès, Intégrations |
| `ASC_ISSUER_ID` | Même page, en haut de la liste |
| `ASC_KEY_P8` | Contenu du fichier `.p8`, téléchargeable une seule fois |

Puis : *Actions, iPhone, Run workflow*, case « Envoyer à TestFlight ». Ce chemin est écrit et n'a pas pu être essayé, faute de compte.

## Travailler en local

```
npm ci
npm run build && npm run serve        http://localhost:4173
npm run typecheck && npm test         vérifications rapides
pip install playwright && python3 -m playwright install chromium
npm run e2e                           parcours complets, environ 10 minutes
```

## Dépannage

**« Le jeu n'a pas pu démarrer ».** La raison exacte s'affiche en petit sous le message. Le jeu a déjà essayé plusieurs fois seul, en version plus légère. Toucher « Relancer ». Si cela recommence, mettre l'appareil à jour : iOS 16.4 au moins.

**Aucun son.** Vérifier le bouton silence de l'iPhone, puis les réglages, sous la roue dentée de l'accueil. Après un appel, toucher l'écran relance le son.

**Le jeu ralentit, ou l'image devient floue.** Le jeu baisse sa finesse quand le téléphone ne suit pas. La cadence et la netteté s'affichent en bas des réglages : ce sont les deux chiffres à relever. En mode économie d'énergie (batterie jaune), l'iPhone limite toute page à 30 images par seconde : le couper double la fluidité.

**L'icône ouvre une ancienne version.** L'ouvrir avec une connexion, attendre une vingtaine de secondes, la fermer complètement (glisser vers le haut, puis faire partir la carte) et la rouvrir.
