// Les niveaux. Pour en créer un nouveau, ajoute un objet à la liste LEVELS.
// Coordonnées : les rues sont tous les 64 m, de -256 à 256.
const P = (i, k, dx = 0, dz = 0) => ({ x: i * 64 + dx, z: k * 64 + dz });

export const HEROES = [
  { nom: 'Lucia', couleur: '#f472b6', shirt: 0xe0457b, pants: 0x1f2a44, look: { skin: 0xc98e62, hair: 0x24140c, longHair: true } },
  { nom: 'Jason', couleur: '#38bdf8', shirt: 0x0e8fc7, pants: 0x2b2b30, look: { skin: 0xe8b891, hair: 0x6b4423 } },
];

// hero : 0 = Lucia, 1 = Jason. story : liste de [qui parle (0, 1 ou un nom), réplique].
const STORY = [
  [0, [[1, 'Lucia ! Tu es enfin arrivée. Talco t’a manqué ?'], [0, 'Pas autant que l’argent. Il est où, ce travail ?'], [1, 'Prends la voiture verte. Je te montre la ville en route.']]],
  [0, [['Marco', 'Cinq colis, avant que mes clients s’énervent.'], [0, 'Qu’est-ce qu’il y a dedans ?'], ['Marco', 'Des pièces de moteur. Roule, et arrête-toi bien à chaque adresse.']]],
  [1, [[1, 'J’ai fait tomber la recette dans le parc.'], [0, 'Toute la recette ?'], [1, 'Dix jetons de casino. Je les récupère avant les curieux.']]],
  [1, [[0, 'Tu fais le taxi, maintenant ?'], [1, 'La nuit, les clients parlent. L’un d’eux connaît le patron du port.']]],
  [0, [['Vega', 'Tu veux entrer dans le milieu ? Bats-moi.'], [0, 'La violette est à toi ? Profite de la voir de devant, ça ne durera pas.']]],
  [1, [[0, 'Vega nous a menti. Suis sa berline noire.'], [1, 'Sous cette pluie, je reste à distance. Elle ne me verra pas.']]],
  [0, [[1, 'C’était un piège ! La police arrive de partout !'], [0, 'Accroche-toi. On les sème et on file à la planque.']]],
  [0, [[1, 'La mallette est au parking nord. Avec ça, Vega est finie.'], [0, 'Et après ?'], [1, 'Un bateau nous attend au port. Ne le fais pas attendre.']]],
];

export const LEVELS = [
  { nom: 'Bienvenue à Talco', desc: 'Monte dans ta voiture puis rejoins les trois repères.', heure: 10, reward: 200, time: 150, par: 60,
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
const O = (x, z) => ({ x, z });
const pitch = [-8, 0, 8].flatMap(a => [-30, -10, 10, 30].map(b => O(-377 + a, -70 + b)));
STORY.push(
  [1, [[1, 'Cinq tremplins dans la ville. Si tu retombes sur les roues, tu gagnes.'], [0, 'Et si je retombe sur le toit ?'], [1, 'Alors je prends le volant.']]],
  [0, [['Roma', 'Six pizzas, Lucia. Chaudes. Et sans une bosse sur le pick-up.'], [0, 'Je livre aussi à la plage ?'], ['Roma', 'Surtout à la plage.']]],
  [0, [['Vega', 'Un tour de la route de ceinture. Ta GT contre ma violette.'], [0, 'Prépare-toi à manger de la poussière.']]],
  [1, [[0, 'Il a pris la berline noire, direction le centre.'], [1, 'Sous cette pluie ? Il ne m’échappera pas.']]],
  [0, [[1, 'Le stade est vide ce soir. Les jetons sont sur la pelouse.'], [0, 'On les prend avant le gardien.']]],
  [1, [[0, 'La police nous attend au port. Prends le muscle car.'], [1, 'Direction le phare. On roule vite, mais pas trop fort.']]],
  [0, [[1, 'Le sac est au pied de la tour radio. Cinq étoiles garanties.'], [0, 'Garanties ? Tu me connais, j’adore.']]],
  [0, [['Vega', 'Le Grand Prix de Talco : mon dernier tour.'], [0, 'Et mon premier titre.']]],
);
LEVELS.push(
  { nom: 'Cascadeurs', desc: 'Franchis cinq tremplins jaunes dans la ville.', heure: 12, reward: 1500, time: 170, par: 100, inCar: true, car: 'sport',
    steps: [{ type: 'goto', points: [O(42, 34), O(142, -172), O(178, -150), O(-144, -160), O(-174, -150)], car: true, text: 'Passe sur les tremplins jaunes' }] },
  { nom: 'Pizzas à domicile', desc: 'Six livraisons, de la plage au centre-ville.', heure: 19, reward: 1800, time: 170, par: 110, inCar: true, car: 'pickup',
    steps: [{ type: 'goto', points: [P(2, 2), P(-3, 2), O(20, 372), O(-300, 372), P(-2, -2), P(3, -3)], car: true, stop: true, text: 'Livre la pizza : arrête-toi au repère' }] },
  { nom: 'Rallye de la côte', desc: 'Un tour de la route de ceinture contre Vega.', heure: 17, reward: 2200, time: 150, par: 100, inCar: true, car: 'gt',
    steps: [{ type: 'race', speed: 34, car: true, text: 'Termine le tour avant la voiture violette', points: [O(0, 330), O(-330, 330), O(-330, -330), O(330, -330), O(330, 330), O(0, 330)] }] },
  { nom: 'Chasse au fuyard', desc: 'Rattrape la berline noire avant qu’elle disparaisse.', heure: 21, rain: true, reward: 2500, time: 100, par: 60, inCar: true, car: 'muscle',
    steps: [{ type: 'catch', text: 'Fonce sur la berline noire !' }] },
  { nom: 'Match au stade', desc: 'À pied dans le stade : ramasse les 12 jetons.', heure: 20, reward: 2000, time: 110, par: 70, spawn: O(-377, -8),
    steps: [{ type: 'collect', text: 'Ramasse les jetons sur la pelouse (Maj pour courir)', points: pitch }] },
  { nom: 'Nuit au port', desc: 'Pars du port, sème la police et rejoins le phare.', heure: 23.5, reward: 2800, time: 200, par: 120, inCar: true, car: 'muscle', start: { x: 300, z: 372, cap: Math.PI },
    steps: [{ type: 'escape', stars: 3, text: 'Sème la police' }, { type: 'goto', points: [O(-360, 380)], car: true, stop: true, text: 'Arrête-toi au pied du phare' }] },
  { nom: 'Le grand braquage', desc: 'Tour radio, sac, cinq étoiles, puis le port.', heure: 1, reward: 5000, time: 300, par: 190, car: 'sport',
    steps: [{ type: 'enter', text: 'Monte dans la voiture' }, { type: 'goto', points: [O(0, -342)], car: true, text: 'Va à la tour radio' },
      { type: 'collect', points: [O(6, -342)], text: 'Descends et prends le sac' }, { type: 'escape', stars: 5, text: 'Sème la police (5 étoiles)' },
      { type: 'goto', points: [O(300, 395)], car: true, stop: true, text: 'Livre le sac au port' }] },
  { nom: 'Grand Prix de Talco', desc: 'La finale : le tour complet de la ville sous la pluie.', heure: 22, rain: true, reward: 6000, time: 220, par: 120, inCar: true, car: 'bolide',
    steps: [{ type: 'race', speed: 38, car: true, text: 'Remporte le Grand Prix', points: [O(0, -330), O(330, -330), O(330, 330), O(-330, 330), O(-330, -330), O(0, -330)] }] },
);

// V7 : missions « crime » (toujours accessibles). Banque de Talco : centre (96, -32), porte au sud, coffre au fond.
STORY.push(
  [0, [[1, 'Une GT est garée rue des Lilas. Le propriétaire est au café.'], [0, 'Je l’emprunte, c’est tout.'], [1, 'Emprunter, bien sûr. Ramène-la au garage sans la police.']]],
  [0, [['Vega', 'Huit passants sur ton chemin, Lucia. Fais de la place.'], [0, 'Tu me demandes de rouler vite ?'], ['Vega', 'Je te demande de ne pas freiner.']]],
  [1, [[0, 'Les agents du port nous cherchent. On les arrête ?'], [1, 'On les dissuade. Tiens-toi à couvert et tire : X ou clic.']]],
  [0, [[1, 'La banque ferme à dix-huit heures. Le coffre met neuf secondes à céder.'], [0, 'Et l’alarme ?'], [1, 'Elle sonne dès qu’on entre. Prends les sacs et pars vite.']]],
  [1, [[0, 'Un fourgon blindé passe en ville ce soir.'], [1, 'Je le coupe, tu ramasses les sacs.']]],
  [0, [['Vega', 'Cinq étoiles. On verra si ta légende est vraie.'], [0, 'Soixante secondes. Pas une de plus.']]],
  [0, [[1, 'Dernier coup : un fourgon, la banque, le port.'], [0, 'Et après ?'], [1, 'Après, on disparaît.']]],
);
const BANK = { door: O(96, -23), vault: O(96, -37.5), front: O(96, -4), bags: [O(91.8, -44), O(96, -45.2), O(100.2, -44), O(96, -43)] };
LEVELS.push(
  { open: true, nom: 'Vol de la GT', desc: 'Vole la supercar garée rue des Lilas, sème la police, rends-la au garage.', heure: 15, reward: 2400, time: 170, par: 110, spawn: O(-50, 80),
    steps: [{ type: 'steal', model: 'gt', at: O(-71, 100), cap: 0, text: 'Vole la supercar garée (touche E près d’elle)' },
            { type: 'escape', stars: 2, text: 'Sème la police' },
            { type: 'goto', points: [O(32, 32)], car: true, stop: true, text: 'Rends-la au garage (parking du centre)' }] },
  { open: true, nom: 'Folie en ville', desc: 'Renverse huit passants au volant, puis échappe-toi.', heure: 13, reward: 2600, time: 150, par: 90, inCar: true, car: 'muscle', start: { x: 3.5, z: 20, cap: 0 },
    steps: [{ type: 'kill', who: 'ped', n: 8, text: 'Renverse 8 passants (suis l’itinéraire sur la carte)' },
            { type: 'escape', stars: 2, text: 'Sème la police' }] },
  { open: true, nom: 'Chasse aux agents', desc: 'À pied, avec ton pistolet (X ou clic) : neutralise six policiers.', heure: 21, reward: 3000, time: 200, par: 120, spawn: O(32, 32),
    steps: [{ type: 'kill', who: 'cop', n: 6, quota: 3, stars: 3, calm: 2, text: 'Abats 6 policiers (X ou clic pour tirer)' },
            { type: 'escape', stars: 2, text: 'Sème la police' }] },
  { open: true, nom: 'Braquage de la banque', desc: 'Entre, perce le coffre, prends les sacs, sème la police : la totale.', heure: 17, reward: 6500, time: 360, par: 230, inCar: true, car: 'suv', start: { x: 67.5, z: 22, cap: Math.PI },
    steps: [{ type: 'goto', points: [BANK.front], car: true, stop: true, text: 'Gare-toi devant la banque' },
            { type: 'goto', points: [BANK.door], foot: true, text: 'Descends (E) et entre dans la banque' },
            { type: 'hold', points: [BANK.vault], radius: 6, duration: 9, alarm: true, stars: 2, text: 'Fais sauter le coffre : reste devant la porte' },
            { type: 'collect', points: BANK.bags, text: 'Prends les sacs dans le coffre' },
            { type: 'escape', stars: 4, text: 'Sème la police (X ou clic pour tirer)' },
            { type: 'goto', points: [O(-160, -190)], car: true, stop: true, text: 'Rejoins la planque en voiture' }] },
  { open: true, nom: 'Fourgon blindé', desc: 'Éperonne le fourgon blindé, ramasse les sacs, échappe-toi.', heure: 22, reward: 4200, time: 190, par: 110, inCar: true, car: 'muscle', rain: true,
    steps: [{ type: 'catch', model: 'van', color: 0xdedede, speed: 16, text: 'Rattrape et éperonne le fourgon blindé' },
            { type: 'collect', drop: true, points: [], text: 'Ramasse les sacs tombés du fourgon' },
            { type: 'escape', stars: 3, text: 'Sème la police' }] },
  { open: true, nom: 'Cinq étoiles', desc: 'Tiens soixante secondes avec toute la police aux trousses.', heure: 23, reward: 5000, time: 190, par: 110, inCar: true, car: 'sport',
    steps: [{ type: 'survive', stars: 5, duration: 60, text: 'Survis 60 s à 5 étoiles' },
            { type: 'escape', stars: 5, text: 'Sème la police' }] },
  { open: true, nom: 'Le coup du siècle', desc: 'Vole un fourgon, braque la banque, abats les agents, file au port.', heure: 1.5, reward: 9000, time: 520, par: 330, spawn: O(-60, -20),
    steps: [{ type: 'steal', model: 'van', color: 0x2b3a67, at: O(-71, -30), cap: 0, text: 'Vole le fourgon bleu garé (E)' },
            { type: 'goto', points: [BANK.front], car: true, stop: true, text: 'Gare-le devant la banque' },
            { type: 'goto', points: [BANK.door], foot: true, text: 'Descends (E) et entre dans la banque' },
            { type: 'hold', points: [BANK.vault], radius: 6, duration: 12, alarm: true, stars: 3, text: 'Perce le coffre : reste devant la porte' },
            { type: 'collect', points: BANK.bags, text: 'Prends les sacs' },
            { type: 'kill', who: 'cop', n: 4, quota: 3, stars: 4, calm: 3, text: 'Abats 4 policiers pour te frayer un chemin' },
            { type: 'escape', stars: 3, text: 'Sème la police' },
            { type: 'goto', points: [O(300, 395)], car: true, stop: true, text: 'Livre le butin au port' }] },
);

// ---- V15 : métiers de la ville (ambulance, police, bus, camion) et bagarre de rue ----
const HOSP = O(-32, 40), COMM = O(96, 32);
const pickUp = (n, spots, dest, label) => spots.flatMap((p, i) => [
  { type: 'goto', points: [p], car: true, stop: true, passenger: true, text: `${label} ${i + 1}/${spots.length} : va le chercher` },
  { type: 'goto', points: [dest], car: true, stop: true, text: `${label} ${i + 1}/${spots.length} : dépose-le` }]);
STORY.push(
  [0, [['Régulation', 'Trois appels d’urgence cette nuit, Lucia. L’ambulance est devant l’hôpital.'], [0, 'Gyrophares et sirène : je suis prête.']]],
  [1, [['Commissaire', 'Jason, un suspect vient de forcer un barrage. Voiture sportive noire.'], [1, 'Je le ramène au commissariat.']]],
  [0, [['Dépôt', 'La ligne 7 attend son conducteur : six arrêts, sans écraser personne.'], [0, 'Un bus de onze mètres en ville… ça va être drôle.']]],
  [1, [['Logistique', 'Cinq livraisons en camion. Les rues sont étroites, ne touche rien.'], [1, 'Aucun souci. Je prends mon temps. Enfin, presque.']]],
  [1, [['Vega', 'Six types m’ont insulté sur la place. Tu règles ça, à mains nues ?'], [1, 'Pas d’armes. Juste mes poings (touche V).']]],
);
LEVELS.push(
  { open: true, nom: 'Garde aux urgences', desc: 'Ambulance : ramasse trois blessés et ramène-les à l’hôpital.', heure: 3, reward: 2400, time: 300, par: 190, inCar: true, car: 'ambulance', start: { x: -32, z: 44, cap: 0 },
    steps: pickUp(3, [P(2, 1), P(-3, 1), P(1, -3)], HOSP, 'Blessé') },
  { open: true, nom: 'Patrouille de police', desc: 'Voiture de police : réponds aux appels, rattrape le suspect, rentre au commissariat.', heure: 22.5, reward: 2800, time: 280, par: 180, inCar: true, car: 'police', start: { x: 96, z: 42, cap: 0 },
    steps: [{ type: 'goto', points: [P(2, 2)], car: true, stop: true, text: 'Appel radio : rends-toi sur les lieux d’un tapage' },
            { type: 'catch', model: 'sport', color: 0x0b0b0f, speed: 17, text: 'Rattrape et éperonne le suspect' },
            { type: 'goto', points: [COMM], car: true, stop: true, text: 'Retourne au commissariat' }] },
  { open: true, nom: 'Ligne de bus 7', desc: 'Conduis le bus sur six arrêts, en douceur.', heure: 8, reward: 2000, time: 330, par: 220, inCar: true, car: 'bus', start: { x: 3.5, z: 80, cap: 0 },
    steps: [P(0, 2), P(2, 2), P(2, 0), P(0, -2), P(-2, -2), P(-2, 1)].map((p, i) => ({ type: 'goto', points: [p], car: true, stop: true, passenger: i % 2 === 0, text: `Arrêt ${i + 1}/6 : arrête-toi pour les voyageurs` })) },
  { open: true, nom: 'Poids lourd', desc: 'Livre cinq chargements en camion à travers la ville.', heure: 6, reward: 2600, time: 330, par: 230, inCar: true, car: 'camion', start: { x: 3.5, z: 80, cap: 0 },
    steps: [P(2, 1), P(-3, 0), P(-1, -3), P(3, -2), P(0, 3)].map((p, i) => ({ type: 'goto', points: [p], car: true, stop: true, text: `Livraison ${i + 1}/5 : gare-toi sur le repère` })) },
  { open: true, nom: 'Bagarre de rue', desc: 'À pied, sans arme : assomme six passants à coups de poing (V).', heure: 20, reward: 1800, time: 200, par: 110, spawn: O(40, 70),
    steps: [{ type: 'kill', who: 'ped', n: 6, text: 'Frappe six passants (touche V ou bouton 👊)' }] },
);


// ---- V18 : nuit en taxi, moto, convoi au port, course des quais, nage à la plage, rondes ----
STORY.push(
  [0, [['Central taxi', 'Cinq clients t’attendent cette nuit, Lucia. Charge-les et dépose-les vite.'], [0, 'Compteur lancé, c’est parti.']]],
  [1, [['Coursier', 'Pli urgent, six adresses, une moto. Les feux, tu connais… ou pas.'], [1, 'Je suis déjà en selle.']]],
  [1, [['Port de Talco', 'Un camion de marchandises à livrer au quai, passage par la rocade nord.'], [1, 'Je file au port, camion chargé.']]],
  [0, [['Organisateur', 'Course sur les quais : fais le tour de la ville avant la voiture violette.'], [0, 'Pied au plancher.']]],
  [0, [['Vega', 'Il fait une chaleur de dingue. Un petit plongeon à la plage, ça te dit ?'], [0, 'Je prends mon maillot… enfin presque.']]],
  [1, [['Commissariat', 'Ronde de nuit : deux contrôles puis un suspect à poursuivre.'], [1, 'Gyrophares allumés.']]],
);
LEVELS.push(
  { open: true, nom: 'Taxi de nuit', desc: 'Taxi : prends cinq clients et dépose-les.', heure: 1, reward: 2300, time: 300, par: 200, inCar: true, car: 'taxi', start: { x: 3.5, z: -20, cap: 0 },
    steps: [P(1, -1), P(-2, 1), P(2, 2), P(-3, -2), P(0, 3)].flatMap((p, i) => [{ type: 'goto', points: [p], car: true, stop: true, passenger: true, text: `Client ${i + 1}/5 : rejoins-le` }, { type: 'goto', points: [P(-i % 3, (i * 2) % 4 - 1, 8, 8)], car: true, stop: true, text: `Client ${i + 1}/5 : dépose-le` }]) },
  { open: true, nom: 'Moto express', desc: 'Moto : livre six plis aux quatre coins de la ville.', heure: 14, reward: 2100, time: 150, par: 100, inCar: true, car: 'moto', start: { x: 3.5, z: 20, cap: 0 },
    steps: [P(2, 0), P(3, 3), P(-1, 3), P(-3, 0), P(-2, -3), P(1, -3)].map((p, i) => ({ type: 'goto', points: [p], car: true, stop: false, text: `Pli ${i + 1}/6 : fonce` })) },
  { open: true, nom: 'Convoi au port', desc: 'Camion : livre le chargement au quai du port.', heure: 5, reward: 2700, time: 240, par: 160, inCar: true, car: 'camion', start: { x: 3.5, z: 80, cap: 0 },
    steps: [{ type: 'goto', points: [O(300, 330)], car: true, stop: false, text: 'Rejoins la rocade sud-est' }, { type: 'goto', points: [O(330, 395)], car: true, stop: true, text: 'Gare-toi au quai du port' }] },
  { open: true, nom: 'Course des quais', desc: 'Fais le tour de la ville avant la voiture violette.', heure: 18, reward: 2400, time: 170, par: 110, inCar: true, car: 'sport', start: { x: 3.5, z: 330, cap: Math.PI / 2 },
    steps: [{ type: 'race', speed: 36, car: true, text: 'Termine le tour avant le rival', points: [O(330, 330), O(330, -330), O(-330, -330), O(-330, 330), O(0, 330)] }] },
  { open: true, nom: 'Plongeon à la plage', desc: 'À pied : va jusqu’à la plage et nage en pleine mer.', heure: 15, reward: 1200, time: 150, par: 80, spawn: O(0, 360),
    steps: [{ type: 'goto', points: [O(0, 470)], foot: true, text: 'Entre dans l’eau et nage jusqu’à la bouée' }] },
  { open: true, nom: 'Ronde de nuit', desc: 'Voiture de police : deux contrôles, puis un suspect à poursuivre.', heure: 23, reward: 2900, time: 270, par: 180, inCar: true, car: 'police', start: { x: 96, z: 42, cap: 0 },
    steps: [{ type: 'goto', points: [P(2, 2)], car: true, stop: true, text: 'Contrôle 1 : arrête-toi sur place' }, { type: 'goto', points: [P(-2, 2)], car: true, stop: true, text: 'Contrôle 2 : arrête-toi sur place' }, { type: 'catch', model: 'muscle', color: 0x111111, speed: 19, text: 'Poursuis et éperonne le suspect' }, { type: 'goto', points: [COMM], car: true, stop: true, text: 'Retourne au commissariat' }] },
);

// v41 : missions Tasty-Crousty et tournée des villes (ajoutées à la fin : la progression enregistrée reste valide)
LEVELS.push({ nom: 'Livraison Tasty-Crousty', desc: 'Livre cinq commandes chaudes avant qu’elles refroidissent.', heure: 12, reward: 650, time: 140, par: 85, inCar: true, car: 'van',
    steps: [{ type: 'goto', points: [P(1, 1), P(-1, 2), P(-3, 0), P(-2, -2), P(2, -3)], car: true, stop: true, text: 'Livre la commande à l’adresse indiquée' }] },
  { nom: 'Tournée des villes', desc: 'Dépose des colis dans cinq villes éloignées : prends les autoroutes, la route est longue.', heure: 9, reward: 3200, time: 900, par: 600, inCar: true, car: 'pickup',
    steps: [{ type: 'goto', points: [{ x: -690, z: -1950 }, { x: 900, z: 1950 }, { x: 1800, z: 1600 }, { x: 1800, z: 600 }, { x: 1900, z: -1650 }], car: true, stop: true, text: 'Prochaine ville : suis la balise' }] }
);
LEVELS.forEach((level, i) => { [level.hero, level.story] = STORY[i] ?? [0, []]; });
