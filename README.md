# Talco City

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

Moteur 3D : Three.js (licence MIT, voir vendor/THREE-LICENSE.txt).
