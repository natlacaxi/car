// Les niveaux. Pour en créer un nouveau, ajoute un objet à la liste LEVELS.
// Coordonnées : les rues sont tous les 64 m, de -256 à 256.
const P = (i, k, dx = 0, dz = 0) => ({ x: i * 64 + dx, z: k * 64 + dz });

export const HEROES = [
  { nom: 'Nina', couleur: '#f472b6', shirt: 0xe0457b, pants: 0x1f2a44, look: { skin: 0xc98e62, hair: 0x24140c, longHair: true } },
  { nom: 'Sacha', couleur: '#38bdf8', shirt: 0x0e8fc7, pants: 0x2b2b30, look: { skin: 0xe8b891, hair: 0x6b4423 } },
];

// hero : 0 = Nina, 1 = Sacha. story : liste de [qui parle (0, 1 ou un nom), réplique].
const STORY = [
  [0, [[1, 'Nina ! Tu es enfin arrivée. Talco City t’a manqué ?'], [0, 'Pas autant que l’argent. Il est où, ce travail ?'], [1, 'Prends la voiture verte. Je te montre la ville en route.']]],
  [0, [['Marco', 'Cinq colis, avant que mes clients s’énervent.'], [0, 'Qu’est-ce qu’il y a dedans ?'], ['Marco', 'Des pièces de moteur. Roule, et arrête-toi bien à chaque adresse.']]],
  [1, [[1, 'J’ai fait tomber la recette dans le parc.'], [0, 'Toute la recette ?'], [1, 'Dix jetons de casino. Je les récupère avant les curieux.']]],
  [1, [[0, 'Tu fais le taxi, maintenant ?'], [1, 'La nuit, les clients parlent. L’un d’eux connaît le patron du port.']]],
  [0, [['Vega', 'Tu veux entrer dans le milieu ? Bats-moi.'], [0, 'La violette est à toi ? Profite de la voir de devant, ça ne durera pas.']]],
  [1, [[0, 'Vega nous a menti. Suis sa berline noire.'], [1, 'Sous cette pluie, je reste à distance. Elle ne me verra pas.']]],
  [0, [[1, 'C’était un piège ! La police arrive de partout !'], [0, 'Accroche-toi. On les sème et on file à la planque.']]],
  [0, [[1, 'La mallette est au parking nord. Avec ça, Vega est finie.'], [0, 'Et après ?'], [1, 'Un bateau nous attend au port. Ne le fais pas attendre.']]],
];

export const LEVELS = [
  { nom: 'Bienvenue à Talco City', desc: 'Monte dans ta voiture puis rejoins les trois repères.', heure: 10, reward: 200, time: 150, par: 60,
    steps: [{ type: 'enter', text: 'Monte dans la voiture (bouton 🚗 ou touche E)' },
            { type: 'goto', points: [P(0, 2), P(2, 2), P(2, 0)], car: true, text: 'Roule jusqu’au repère' }] },
  { nom: 'Livraison express', desc: 'Cinq colis à livrer avant la fin du temps.', heure: 14, reward: 400, time: 120, par: 70, inCar: true,
    steps: [{ type: 'goto', points: [P(-1, 1), P(-3, -1), P(0, -2), P(2, -1), P(1, 2)], car: true, stop: true, text: 'Arrête-toi sur le point de livraison' }] },
  { nom: 'Chasse aux jetons', desc: 'À pied dans le parc et ses environs : ramasse les 10 jetons.', heure: 17.5, reward: 500, time: 110, par: 60, spawn: P(-1, -1, 8, 32),
    steps: [{ type: 'collect', text: 'Ramasse les jetons (Maj pour courir)', points: [
      P(-1,-1,10,14), P(-1,-1,32,10), P(-1,-1,52,18), P(-1,-1,50,48), P(-1,-1,14,50), P(-1,-1,32,54), P(-1,-1,10,32), P(-1,0,32,0), P(0,-1,0,32), P(-1,-1,54,32)] }] },
  { nom: 'Taxi de nuit', desc: 'Prends trois clients et dépose-les en douceur.', heure: 22, reward: 700, time: 170, par: 110, inCar: true, car: 'taxi',
    steps: [[P(1, -1), P(-2, -2)], [P(-2, 1), P(3, 0)], [P(1, 3), P(-1, -3)]].flatMap(([a, b], n) => [
      { type: 'goto', points: [a], car: true, stop: true, passenger: true, text: `Client ${n + 1}/3 : va le chercher` },
      { type: 'goto', points: [b], car: true, stop: true, text: `Client ${n + 1}/3 : dépose-le à destination` }]) },
  { nom: 'Course de rue', desc: 'Passe les repères avant ton rival.', heure: 19, reward: 1000, time: 120, par: 55, inCar: true, car: 'sport',
    steps: [{ type: 'race', speed: 21, text: 'Arrive avant le rival violet', car: true,
      points: [P(0, 3), P(3, 3), P(3, -1), P(1, -1), P(1, -3), P(-3, -3), P(-3, 0), P(0, 0)] }] },
  { nom: 'Filature sous la pluie', desc: 'Suis la voiture noire sans la perdre ni la coller.', heure: 16, rain: true, reward: 1200, time: 90, par: 90, inCar: true,
    steps: [{ type: 'follow', duration: 50, text: 'Reste entre 10 et 55 m de la cible' }] },
  { nom: 'La grande évasion', desc: 'La police te cherche. Sème-la puis rentre à la planque.', heure: 23, reward: 1800, time: 180, par: 90, inCar: true, car: 'sport',
    steps: [{ type: 'escape', stars: 3, text: 'Sème la police (éloigne-toi des gyrophares)' },
            { type: 'goto', points: [P(-3, -3, 32, 32)], car: true, stop: true, text: 'Rejoins la planque' }] },
  { nom: 'Le grand final', desc: 'Récupère la mallette, échappe-toi et gagne le port.', heure: 20.5, rain: true, reward: 4000, time: 240, par: 150,
    steps: [{ type: 'enter', text: 'Monte dans la voiture' },
            { type: 'goto', points: [P(2, -3, 32, 8)], car: true, text: 'Va au parking nord' },
            { type: 'collect', points: [P(2, -3, 32, 40)], text: 'Descends et récupère la mallette' },
            { type: 'escape', stars: 4, text: 'Sème la police' },
            { type: 'goto', points: [{ x: 300, z: 395 }], car: true, text: 'File jusqu’au port, au sud-est' }] },
];
LEVELS.forEach((level, i) => { [level.hero, level.story] = STORY[i] ?? [0, []]; });
