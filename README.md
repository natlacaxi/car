# Grand Talco Auto VI

Jeu 3D en ville ouverte, installable (PWA), jouable hors ligne.

## Mise en ligne sur GitHub Pages
1. Dézippe, puis envoie **le contenu** du dossier à la racine du dépôt (index.html doit être à la racine).
2. Settings → Pages → Deploy from a branch → `main` / `(root)`.
3. Ouvre l'adresse fournie, puis « Installer » (Android / ordinateur) ou Partager → Sur l'écran d'accueil (iPhone).

## Tester en local
`python3 -m http.server` puis http://localhost:8000

## Modifier
| Fichier | Contenu |
|---|---|
| js/missions.js | niveaux (temps, récompenses, objectifs) |
| js/entities.js | voitures, personnages, trafic |
| js/world.js | ville, météo, jour/nuit |
| js/audio.js | sons et radios (synthétisés) |
| js/main.js | règles, police, caméra, menus |

Après une mise à jour, change `VERSION` dans `sw.js`.

## Version 6
Touches ZQSD/WASD/flèches (tous claviers), invites d’action, noms de rues et de quartiers, 4 nouvelles voitures, 16 missions.

## Version 5
Carte agrandie (route de ceinture, plage, fête foraine, stade, port, phare, tour radio), vagues, effet de vitesse, voitures garées (`js/districts.js`).

## Version 4
Mode « fluide » automatique sur mobile (`js/quality.js`) et mises à jour fiables de l’application installée.

## Version 3
Tremplins et objets renversables (`js/stunts.js`), chocs avec poids, feux tricolores, aide à la conduite, volant tactile, score de dérapage.

## Version 2
Nouveaux graphismes, nouvelle conduite (boîte automatique, dérapage, dégâts), deux héros et des dialogues (`js/missions.js`).

Moteur 3D : Three.js (licence MIT, voir vendor/THREE-LICENSE.txt).

## V7 — Pègre
- Pistolet (X, J ou clic gauche ; bouton 🔫 au tactile), policiers à pied qui tirent, barre de vie, KO.
- Passants renversés ou abattus, voitures volées (conducteur éjecté), voitures de police destructibles, étoiles de recherche selon les crimes.
- Banque de Talco visitable (hall, guichets, coffre à ouvrir) et 7 missions « crime » toujours accessibles (niveaux 17 à 23).

## V8 — Grand Talco Auto
- 3 tours visitables (parkings) : appartements, escalier, locataires, toit ; hélicoptère sur la tour du centre (E pour piloter, Espace monter, Maj descendre).
- Bombes (B / 💣) : les tours s'effondrent. Voiture qui explose après trop de chocs. Foules sur les trottoirs.
- Code Entrée, C, H, Entrée = argent illimité. Campagne géante (js/extras.js).

## V9 — Quartier des loisirs (route plein est depuis la ceinture)
- Concession TALCO MOTORS : 6 voitures exposées, E pour acheter (la voiture t'attend devant).
- Armurerie : bombes (stock limité, 3 offertes), gilet pare-balles, pistolet tuné.
- Club VELVET (pole dance) : scène, danseuses, bar (E : boire un verre, soigne).
- Étoiles de recherche plus visibles (clignotent quand la police te voit) ; tour détruite = 5 étoiles.
- Musique de la voiture : place le fichier `YTDown.com_..._256k.m4a` à la RACINE du dépôt (N = couper/relancer).

## V10
- Explosions animées (voiture, bombe, tour qui saute puis s'effondre). Épave en feu 3 s.
- Itinéraire tracé sur la carte (plus de flèche jaune) ; touche la grande carte pour choisir une destination.
- Montagne praticable (Mont Talco) avec route en spirale, forêts, 11 villes, 3 autoroutes, lacs, aéroport, voies ferrées + trains aléatoires (ils écrasent !).
- Tir depuis la voiture (X / bouton 🔫) avec aide à la visée. Logo et icônes arrondies à la racine : logo.png, favicon*.png, apple-touch-icon.png.
