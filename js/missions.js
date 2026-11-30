// Les niveaux. Pour en créer un nouveau, ajoute un objet à la liste LEVELS.
// Coordonnées : les rues sont tous les 64 m, de -256 à 256.
const P = (i, k, dx = 0, dz = 0) => ({ x: i * 64 + dx, z: k * 64 + dz });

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
            { type: 'goto', points: [P(4, 4)], car: true, text: 'File jusqu’au port, au sud-est' }] },
];
