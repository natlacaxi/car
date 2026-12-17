## GTA Talco V41 — hors ligne garanti, Tasty-Crousty, carte agrandie, fluidité
Ouvre GTA-Talco-HorsLigne.html (un seul fichier, sans réseau) ou index.html. Voir CHANGELOG-V41.txt, CHANGELOG-V40.txt et CHANGELOG-V39.txt. Les 3 archives forment un seul jeu : extraire dans le même dossier.

## GTA Talco V32 — environnement et campagne

V32 ajoute un module d’environnement rural : parcelles cultivées, rangées de cultures, clôtures, haies, rochers et lignes électriques. Les systèmes de personnages, véhicules et bâtiments sont conservés et soumis à un contrôle syntaxique.

# Grand Talco Auto VI

## Version 25 — matériaux de toiture PBR
- **Nouvelles textures de tuiles** : cartes albédo, normales et ORM (occlusion / rugosité / métal) en 512 px, 1k et 2k.
- **Toitures des immeubles du centre-ville** : relief et variations de surface appliqués aux couvertures.
- **Maisons visitables et villages** : les toits résidentiels et les maisons de campagne utilisent le même matériau PBR, avec une répétition adaptée à leur taille.
- **Compatibilité appareil** : 512 px sur téléphone, 1k sur tablette, 2k sur ordinateur via le chargeur PBR existant.
- **Cache hors ligne** : les variantes 512 px et 1k sont ajoutées au préchargement ; la variante 2k est chargée à la demande.
- **Carte et gameplay** : aucune modification des coordonnées, de la géométrie de la map, des collisions, des missions ou des règles de conduite dans cette version.

## Version 20 — fondations monde ouvert
- **Carte et géométrie conservées** : cette mise à jour ne modifie ni le tracé de la ville, ni les bâtiments, ni les positions des objets.
- **Cache hors ligne renforcé** : préchargement des fichiers essentiels et des textures 512 px / 1k ; les textures 2k sont mises en cache à leur premier chargement pour éviter un téléchargement massif sur tablette.
- **Installation plus fiable** : les textures et musiques ne font plus échouer l'installation du service worker si une ressource secondaire est momentanément indisponible.
- **Version affichée** : passage à la version 20.

## Version 19 — rendu HD (PBR)
- **Textures en fichiers** (`assets/textures`) : albédo + normales + ORM (occlusion / rugosité / métal) pour l'asphalte, les trottoirs, l'herbe, le sable, les 3 styles de façades (briques en relief, fenêtres en retrait, verre brillant) et l'eau animée. 2k sur ordinateur, 1k sur tablette, 512 sur téléphone (choix automatique, `js/pbr.js`).
- Le jeu démarre tout de suite avec les anciennes textures, puis chaque matière s'améliore dès que ses images sont chargées : aucun écran bloqué, aucun chemin cassé.
- **Feuillage** : amas de feuilles à découpe alpha (ombres incluses) avec léger balancement au vent, à la place des boules lisses.
- **Tablettes** : nouveau mode « équilibré » (`TABLET` dans `js/quality.js`) avec ombres, anti-crénelage et post-traitement ; il redescend tout seul si l'appareil est lent.
- **Ordinateur** : ombres du soleil en 4096, anisotropie jusqu'à 16x.
- Les textures sont régénérables : `python3 tools/bake_textures.py` (numpy, scipy, pillow, opencv-python).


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
- Campagne géante (js/extras.js).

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

## Version 15 : la ville des services
- **Caméra à 360°** : clic droit + glisser (souris), un doigt sur la scène (tactile), molette ou pincement pour zoomer. En voiture, la caméra revient derrière toi toute seule.
- **Poings** : touche V (ou bouton 👊). Les passants fuient ou ripostent ; après trois coups ils tombent K.-O.
- **Accrochages** : percuter une voiture fait sortir le conducteur furieux. Fuis, sinon il te frappe ; tu peux le frapper (V) ou le tirer (X).
- **Hôpital, commissariat (avec parking de voitures de police), mairie** : tous visitables, avec personnel et patients. Si ta voiture explose (ou une bombe tout près), tu meurs et tu te réveilles à l'hôpital.
- **Services** : au volant d'une voiture de police, d'une ambulance ou d'un taxi (en mode libre), des appels radio apparaissent (poursuite, tapage, blessé, client…).
- **Parkings à étages** (A et B) : 3 niveaux, deux rampes, voitures garées. **Dépôt** de bus, camions et motos.
- **Avion et bateau** pilotables (aéroport à l'est, port au sud-est) ; voler avion, hélicoptère ou bateau = 5 étoiles.
- Bombes : déflagration énorme, encore plus dans un parking ou un bâtiment ; les voitures voisines sautent.
- Escaliers des tours refaits (vraies marches, rampes), appartements plus détaillés, marquages routiers sans scintillement.
- 5 nouvelles missions : Garde aux urgences, Patrouille de police, Ligne de bus 7, Poids lourd, Bagarre de rue.

### Compléments V15
- **Carte** : touche M (ou bouton) pour ouvrir la grande carte ; molette ou pincement = zoom, glisser = déplacer, toucher bref = choisir une destination, `+` / `-` / `0` au clavier. À fort zoom : maisons, hôpital, commissariat, mairie et parkings apparaissent.
- **Maisons visitables** : 20 maisons dans cinq îlots résidentiels (salon-cuisine, chambre, salle de bain, habitants).

- **Carte** (corrigée) : boutons ✕ (fermer), ＋ / － (zoom), ◎ (me recentrer), 🚫 (effacer la destination) ; Échap ferme aussi. Un toucher bref choisit une destination sans fermer la carte.
- **Routes de campagne retracées** : jonctions arrondies, axe jaune en tirets, bords blancs.
- **Stabilité** : une erreur isolée ne gèle plus le jeu (la boucle continue et se met en pause après des erreurs répétées).

### Compléments (suite)
- **Radio** : trois titres (`music-flowers`, `music-lunch`, `music-rhyno`, hébergés sur natlacaxi.github.io/car/) qui défilent automatiquement dans cet ordre. Le bouton radio (ou N) passe au titre suivant, puis coupe la radio.
- **Mobilier urbain** : lampadaires et poteaux s'arrachent, arbres et palmiers se déracinent quand on roule dedans (ils sont remplacés après un moment). Au-delà d'environ 80 km/h, un arbre est mortel.
- **Mort** : chute au ralenti, écran qui rougit puis noir ; réveil allongé dans un lit de l'hôpital, puis le personnage se lève.
- **Routes** : réseau de campagne refait (routes droites avec virages arrondis au lieu d'un fouillis de routes aléatoires). Hameaux placés le long des routes.
- **Avion** repensé (fuselage lisse, ailes, moteurs à hélices, train d'atterrissage). **Appartements** : parquet, carrelage, murs d'accent colorés.

## Version 17
- **Version affichée** en petit sur l'écran d'accueil (fichier `js/version.js` : à augmenter de 1 à chaque livraison).
- **Carte** : icônes (🏥 🚓 🏛️ 🅿️ 🏦 ✈️ ⚓ 🚌), noms de lieux, avenues, arbres et lampadaires à fort zoom, boussole, échelle, coordonnées, mode « suivi » (◎) et liste de destinations rapides en bas.
- **Graphismes** : netteté accrue, aberration chromatique légère, grain de film, ombres plus fines (appareils puissants) ; l'option « Beau » monte aussi la résolution.
- **Musique** : le troisième titre est `music-rhyno.m4a`.

## Version 18
- **Version** affichée en bas de l'écran d'accueil (« Version 18 »), pour vérifier que la mise à jour est bien passée.
- **Hors ligne** : le jeu et les trois musiques sont téléchargés à l'installation (cache du service worker) ; la radio fonctionne sans connexion après la première ouverture en ligne.
- **Radio** : les trois titres s'enchaînent automatiquement.
- **Chocs** : on ne meurt en voiture qu'après plus de 5 impacts en 5 secondes. Poteaux, feux et arbres tombent à partir de 40 km/h ; à plus de 100 km/h ils sont projetés ; au-delà de 200 km/h le choc est mortel.
- **Montagne Talco et étages de parking** : la voiture ne se croit plus en l'air (les commandes répondent), la caméra ne passe plus sous le relief.
- **Avions et hélicoptères** ne traversent plus les bâtiments ni la montagne (rebond à basse vitesse, crash à grande vitesse).
- **Mer** : on peut entrer dans l'eau à la plage et nager. Jet-skis (plage et port), bateaux, **porte-conteneurs** pilotable au port.
- **Grand aéroport** : terminal vitré, deuxième piste, tarmac avec avions de ligne, balisage lumineux, héliport avec trois hélicoptères pilotables.
- **Véhicules** : rétroviseurs, poignées, plaques, échappements, spoilers, galeries de toit, girouette du bus, casque de moto.
- **Missions** : 6 nouvelles (Taxi de nuit, Moto express, Convoi au port, Course des quais, Plongeon à la plage, Ronde de nuit), soit 34 au total.


## Version 26 — Mobilier urbain

- Ajout de quatre abribus 3D avec structure métallique, panneaux vitrés, banc et panneau d'information.
- Ajout de corbeilles et de bornes de protection sur les trottoirs.
- Les nouveaux éléments sont ajoutés sans modifier le tracé des routes, les parcelles ou les bâtiments.
- Nouveau module `js/streetlife.js`, chargé par `world.js`.
- Cache hors ligne mis à jour en `talco-city-v26`.


## Version 27 — Textures de route, d'arbres et de voitures

- **Routes partout** : toutes les routes (ceinture, avenues, autoroutes, liaisons, route plein est, ruban de la montagne, pistes et tarmac de l'aéroport, héliport, dépôt, parkings) utilisent maintenant l'asphalte PBR de la ville (mêmes textures en mémoire, grain raccordé en coordonnées monde, mouillé sous la pluie). Les marquages restent par-dessus.
- **Arbres** : écorce (troncs et palmiers) et feuillage en relief sur tous les arbres : ville, forêts, pins, chênes, village, palmiers.
- **Voitures** : peinture métallisée à paillettes sur toutes les carrosseries (toits noirs compris) et pneus à sculptures.
- Nouvelles textures `bark`, `leaves`, `carpaint`, `tire` (1k et 512) générées par `tools/bake_extra_textures.py`.
- Le moteur, les missions et le tracé de la ville ne sont pas modifiés.
- Cache hors ligne mis à jour en `talco-city-v27`.


## Version 28 — Véhicules retravaillés

- **Bus** type Heuliez GX : carrosserie dédiée, baies vitrées, deux portes doubles côté droit, bandeau de destination lumineux, climatisation de toit, rétroviseurs en bras, logos HEULIEZ, deux essieux.
- **Camion** type Iveco S-Way : cabine haute avec calandre IVECO, pare-brise, becquet, feux de gabarit, caisse blanche nervurée, réservoirs, échappement vertical, trois essieux.
- **Ambulance** type Iveco Daily : cabine et caisse haute, pare-brise incliné, damier rétro-réfléchissant, bandes rouges, étoile de vie, « SAMU / AMBULANCE » (inscription en miroir à l'avant), rampe lumineuse qui clignote toujours.
- **Avion de ligne** type Airbus A320 (pilotable, piste de l'aéroport, aéroport régional et tarmac principal) : fuselage lisse, ailes en flèche avec saumons, réacteurs, dérive colorée, train d'atterrissage, livrée AIRBUS.
- **Hélicoptère** type Airbus H145 : cabine vitrée, rotor de queue carénage « fenestron », rotor principal, patins.
- **Bateaux** : yacht à moteur (cabine, fly, radar, pont en teck, balcon d'étrave) pour le bateau pilotable et les yachts du port.
- Les dimensions de collision et la conduite ne changent pas ; seuls les modèles sont nouveaux.
- Nouveaux fichiers : `js/vehicles27.js`, `js/craft27.js`. Peinture métallisée plus fine (moins de relief sur les grands panneaux).
- Cache hors ligne : `talco-city-v28`.


---

## v33 — ULTRA GRAPHICS
- New ULTRA graphics profile (automatically selected on large touch screens when quality is set to Auto).
- 2K world material textures where available, higher anisotropic filtering, high precision rendering.
- Sharper 4K sun shadows on supported devices, improved shadow bias, stronger cinematic bloom and color grading.
- Adaptive resolution now lowers render scale before disabling post-processing in ULTRA mode.
- Select **Options → Graphismes → ULTRA – détails maximum**, then reload the game.
- On a phone, use Auto or Élevé if ULTRA is too demanding.
