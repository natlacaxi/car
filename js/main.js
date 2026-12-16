// Boucle de jeu, règles, caméra et interface
import * as THREE from '../vendor/three.module.js';
import { World, rnd, LIMIT, HALF, CELL, node } from './world.js';
import { createCrime, aimPose } from './crime.js';
import { Car, MODELS, Person, Walker, Route, Particles, SkidMarks, beamMat, turnTo } from './entities.js';
import { EffectComposer } from '../vendor/addons/postprocessing/EffectComposer.js';
import { RenderPass } from '../vendor/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from '../vendor/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from '../vendor/addons/postprocessing/OutputPass.js';
import { ShaderPass } from '../vendor/addons/postprocessing/ShaderPass.js';
import { Sound } from './audio.js';
import { LEVELS, HEROES } from './missions.js';
import { initInput, readInput, release, settings } from './input.js';
import { Stunts } from './stunts.js';
import { LOW, TABLET, ULTRA, choice, setQuality } from './quality.js';
import { setAnisotropy } from './pbr.js';
import { createExtras } from './extras.js';
import { planRoute, routeLength } from './route.js';
import { createV15 } from './v15.js';
import { VERSION } from './version.js';
import { armDiag } from './diag.js';
import { buildVisualUpgrade } from './upgrade.js';

const $ = id => document.getElementById(id);
const WEATHER_MODES = ['clear', 'rain', 'storm'];
const WEATHER_LABELS = { clear: 'Temps dégagé', rain: 'Pluie', storm: 'Orage' };
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/* ---------- Sauvegarde ---------- */
const DEFAULT = { money: 0, unlocked: 1, stars: [], cars: ['citadine'], car: 'citadine', music: .5, fx: .8, assist: true, arrows: true, autoGas: false };
let save = { ...DEFAULT };
try { save = { ...DEFAULT, ...JSON.parse(localStorage.getItem('talco-city') || '{}') }; } catch {}
const persist = () => { try { localStorage.setItem('talco-city', JSON.stringify(save)); } catch {} };

/* ---------- Scène ---------- */
const renderer = new THREE.WebGLRenderer({
  antialias: !LOW,
  powerPreference: 'high-performance',
  precision: ULTRA ? 'highp' : 'mediump',
  stencil: false,
  depth: true
});
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, 1, .5, 1800);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = ULTRA ? 1.10 : 1.08;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
setAnisotropy(Math.min(16, renderer.capabilities.getMaxAnisotropy()));
// Reflets réalistes (peinture des voitures, vitres) : environnement ciel + sol généré, très léger
try {
  const pm = new THREE.PMREMGenerator(renderer), envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(new THREE.SphereGeometry(50, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide,
    vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec3 p; void main(){ float h = normalize(p).y; vec3 sky = mix(vec3(.75,.85,.98), vec3(.25,.5,.95), smoothstep(0.,.9,h)); vec3 c = mix(vec3(.45,.42,.38), sky, smoothstep(-.08,.12,h)); gl_FragColor = vec4(c * .42, 1.); }' })));
  scene.environment = pm.fromScene(envScene, .02).texture; pm.dispose();
} catch (e) { console.warn('environnement', e); }
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, {
  type: THREE.HalfFloatType,
  samples: ULTRA && !TABLET ? 4 : 0,
  depthBuffer: true,
  stencilBuffer: false
}));
const bloom = new UnrealBloomPass(new THREE.Vector2(ULTRA ? 512 : 256, ULTRA ? 512 : 256), .35, .5, .85);
composer.addPass(new RenderPass(scene, camera)); // Étalonnage : flou de vitesse, vignette, saturation et teinte jour/nuit
const grade = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, speed: { value: 0 }, night: { value: 0 }, time: { value: 0 }, res: { value: new THREE.Vector2(1280, 720) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float speed, night, time; uniform vec2 res; varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){ vec2 d = vUv - .5; vec3 c = vec3(0.); float ab = .0006 + length(d) * .0016 + speed * .002;
      for (int i = 0; i < 6; i++) { vec2 uv = vUv - d * speed * float(i) * .012;
        c += vec3(texture2D(tDiffuse, uv - d * ab).r, texture2D(tDiffuse, uv).g, texture2D(tDiffuse, uv + d * ab).b); }
      c /= 6.;
      vec2 px = 1. / res; vec3 n = texture2D(tDiffuse, vUv + vec2(px.x, 0.)).rgb + texture2D(tDiffuse, vUv - vec2(px.x, 0.)).rgb + texture2D(tDiffuse, vUv + vec2(0., px.y)).rgb + texture2D(tDiffuse, vUv - vec2(0., px.y)).rgb;
      c += (c - n * .25) * .42 * (1. - min(1., speed));
      c *= mix(.68, 1., smoothstep(.9, .22, length(d)));
      float l = dot(c, vec3(.299, .587, .114)); c = mix(vec3(l), c, 1.16);
      c *= mix(vec3(1.05, 1., .93), vec3(.9, .97, 1.12), night);
      c += (hash(vUv * res + time) - .5) * .012;
      gl_FragColor = vec4(max(c, 0.), 1.); }`,
});
composer.addPass(bloom); composer.addPass(grade); composer.addPass(new OutputPass());
let fancy = !LOW;
const ratioMax = Math.min(devicePixelRatio, LOW ? 1 : ULTRA ? (TABLET ? 1.4 : 1.85) : TABLET ? 1.3 : choice === 'high' ? 2 : 1.5);
const ratioFloor = LOW ? .7 : TABLET ? .78 : .85;
let ratio = ratioMax;
function applyQuality() {
  renderer.setPixelRatio(ratio);
  // Les ombres restent actives même si les effets cinéma sont temporairement réduits.
  renderer.shadowMap.enabled = !LOW;
  scene.traverse(o => { if (o.material) o.material.needsUpdate = true; });
  document.body.classList.toggle('low', !fancy);
  resize();
}
// Ajuste la netteté à la puissance de l'appareil, d'après la durée moyenne des images
let frames = 0, spent = 0, slowWindows = 0, fastWindows = 0;
function adapt(raw) {
  if (raw > .5 || raw <= 0) return; // retour d'arrière-plan / frame invalide
  frames++; spent += raw;
  if (spent < 2.5) return;
  const average = spent / frames; frames = spent = 0;
  if (average > .030) {
    slowWindows++; fastWindows = 0;
    // D'abord baisser le coût du pixel : on conserve les ombres et le rendu cinéma.
    if (ratio > ratioFloor + .015) {
      ratio = Math.max(ratioFloor, ratio - (slowWindows > 2 ? .12 : .08));
      applyQuality();
    } else if (slowWindows >= 3 && fancy) {
      fancy = false; applyQuality();
    }
  } else if (average < .019) {
    fastWindows++; slowWindows = Math.max(0, slowWindows - 1);
    if (ratio < ratioMax - .015) {
      ratio = Math.min(ratioMax, ratio + .04);
      applyQuality();
    } else if (fastWindows >= 3 && !fancy && !LOW) {
      fancy = true; applyQuality();
    }
  } else {
    slowWindows = Math.max(0, slowWindows - 1);
    fastWindows = 0;
  }
}
function resize() {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight);
  if (fancy) { composer.setPixelRatio(ratio); composer.setSize(innerWidth, innerHeight); grade.uniforms.res.value.set(innerWidth * ratio, innerHeight * ratio); }
}
addEventListener('resize', resize);

const world = new World(scene, renderer);
const visualUpgrade = buildVisualUpgrade(world);
if (!LOW) {
  const shadowSize = ULTRA ? (TABLET ? 2048 : 4096) : TABLET ? 1536 : 3072;
  world.sun.shadow.mapSize.set(shadowSize, shadowSize);
  Object.assign(world.sun.shadow.camera, { left: -52, right: 52, top: 52, bottom: -52 });
  world.sun.shadow.radius = ULTRA ? 1.25 : 2.0;
  world.sun.shadow.bias = -0.00012;
  world.sun.shadow.normalBias = 0.025;
}   // ombres plus nettes
const particles = new Particles(scene);
const skids = new SkidMarks(scene);
const stunts = new Stunts(scene);
const sound = new Sound(); sound.vol = { music: save.music, fx: save.fx };
const heroes = HEROES.map(h => new Person(scene, h.shirt, h.pants, h.look));
let hero = 0, player = heroes[0];
heroes[1].group.visible = false;
function setHero(i) {
  for (const h of heroes) h.group.visible = false;
  hero = i; player = heroes[i]; player.group.visible = true;
}
let myCar = null, vehicle = null;
const traffic = [], police = [];
const walkers = Array.from({ length: LOW ? 14 : 32 }, (_, i) => new Walker(scene, world.blocks[(i * 7) % world.blocks.length]));
function spawnTraffic() {
  const types = ['citadine', 'taxi', 'pickup', 'suv', 'citadine', 'van', 'sport', 'muscle', 'taxi', 'compacte', 'berline', 'crossover', 'quatre4', 'coupe', 'cabriolet', 'luxe', 'break', 'monospace', 'sportive2', 'bus', 'camion'], colors = [0x3b82f6, 0xef4444, 0xe5e7eb, 0x111827, 0x14b8a6, 0xf97316];
  while (traffic.length < (LOW ? 12 : 20)) {
    const route = new Route(), type = types[traffic.length % types.length];
    if (dist(route.start, player) < 40) continue;
    const car = new Car(scene, type, route.start.x, route.start.z, route.cap, type === 'taxi' ? undefined : colors[Math.floor(rnd() * colors.length)]);
    car.route = route; car.pace = 9 + rnd() * 5; car.v = car.pace; traffic.push(car);
  }
}

/* Repères visuels des missions */
const beacon = new THREE.Group();
const ring = new THREE.Mesh(new THREE.TorusGeometry(4, .35, 8, 36), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
ring.rotation.x = Math.PI / 2; ring.position.y = .5;
const beam = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 60, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: .22, side: THREE.DoubleSide, depthWrite: false }));
beam.position.y = 30; beacon.add(ring, beam); scene.add(beacon); beacon.visible = false;
const tokenGeo = new THREE.CylinderGeometry(.9, .9, .22, 20).rotateX(Math.PI / 2);
const tokenMat = new THREE.MeshStandardMaterial({ color: 0xffd23f, emissive: 0x9a6a00, metalness: .7, roughness: .25 });
let tokens = [];
const makeToken = p => { const m = new THREE.Mesh(tokenGeo, tokenMat); m.position.set(p.x, 1.4, p.z); scene.add(m); return m; };

/* ---------- État de partie ---------- */
const G = { mode: 'menu', level: null, wanted: 0, hidden: 0, busted: 0, cam: 0, snapCam: true, stepTime: 0, shake: 0, bigMap: false, crashCool: 0, hp: 100, kills: { cop: 0, ped: 0, car: 0 }, copWant: null, loot: null };

function setWanted(n) {
  if (v15.cheat.police) { G.wanted = 0; return; }
  n = Math.max(0, Math.min(5, n));
  if (n > G.wanted) { sound.alert(); toast('🚨 Recherché'); G.hidden = 0; }
  G.wanted = n;
}
let toastTimer;
function toast(text) { const t = $('toast'); t.textContent = text; t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2200); }
// Raccourci météo : T fait défiler ciel clair, pluie et orage.
addEventListener('keydown', e => {
  if (e.repeat || e.key.toLowerCase() !== 't' || e.target?.matches?.('input,textarea,select')) return;
  const i = WEATHER_MODES.indexOf(world.weather);
  world.setWeather(WEATHER_MODES[(i + 1) % WEATHER_MODES.length]);
  toast(`Météo : ${WEATHER_LABELS[world.weather]}`);
});


function clearActors() {
  v15.reset();
  crime.reset(); world.bank.reset(); G.copWant = null;
  for (const c of [...traffic, ...police]) c.remove();
  traffic.length = police.length = 0;
  myCar?.remove(); myCar = vehicle = null;
  clearMissionObjects();
}
function clearMissionObjects() {
  for (const t of tokens) t.removeFromParent();
  tokens = []; beacon.visible = false;
  G.rival?.remove(); G.rival = null; G.target?.remove(); G.target = null; G.loot?.remove(); G.loot = null; G.copWant = null;
}

function start(index) {
  clearActors(); release();
  const L = index === null ? null : LEVELS[index];
  openBigMap(false);
  Object.assign(G, { hp: 100, kills: { cop: 0, ped: 0, car: 0 }, mode: 'play', level: index, L, wanted: 0, hidden: 0, busted: 0, step: 0, left: L?.time ?? 0, elapsed: 0, snapCam: true, bigMap: false });
  setHero(L?.hero ?? 0); skids.clear(); stunts.reset(); G.drift = 0; $('combo').textContent = '';
  const spawn = L?.spawn ?? L?.start ?? { x: 12, z: 24 };
  const other = heroes[1 - hero]; Object.assign(other, { x: -26, z: -32, y: .2, cap: 0, vy: 0 });
  Object.assign(player, { x: spawn.x, z: spawn.z, y: 0, vy: 0, cap: Math.PI }); G.footCam = Math.PI;
  const model = L?.car ?? save.car;
  myCar = new Car(scene, model, L?.start?.x ?? 3.5, L?.start?.z ?? 24, L?.start?.cap ?? 0); myCar.nitro = 100;
  if (L?.inCar) { vehicle = myCar; player.group.visible = false; }
  else player.group.visible = true;
  world.time = L?.heure ?? 9; world.setWeather(L?.weather ?? (L?.rain ? 'rain' : 'clear'));
  spawnTraffic();
  $('switch').hidden = !!L;
  if (L) { beginStep(); talk(L.story); }
  else {
    G.freeTokens = 0;
    for (let i = 0; i < 20; i++) tokens.push(makeToken({ x: node(Math.floor(rnd() * 9) - HALF), z: node(Math.floor(rnd() * 8) - HALF) + 12 + rnd() * 40 }));
    setTimeout(() => toast('Mode libre : explore la ville et ramasse les jetons'), 50);
  }
  if (!L) show(null);
  sound.init();
}
/* Dialogues : le jeu attend pendant que les héros parlent */
let lines = [];
function talk(story) {
  lines = [...(story || [])];
  if (!lines.length) return show(null);
  G.mode = 'talk'; release(); show('dialog'); nextLine();
}
function nextLine() {
  const line = lines.shift();
  if (!line) return resume();
  const [who, words] = line, h = HEROES[who] ?? { nom: who, couleur: '#facc15' };
  $('speaker').textContent = h.nom; $('speaker').style.color = h.couleur; $('line').textContent = words;
}
function switchHero() {
  if (G.mode !== 'play' || G.level !== null) return;
  if (vehicle) return toast('Descends de voiture pour changer de héros');
  if (G.wanted) return toast('Impossible pendant une poursuite');
  setHero(1 - hero); G.snapCam = true; sound.door(); toast(`Tu joues ${HEROES[hero].nom}`);
}

function beginStep() {
  clearMissionObjects();
  const s = G.L.steps[G.step];
  if (G.step === 0) sound.go();
  G.stepTime = 0; G.point = 0; G.hold = 0;
  if (s.type === 'collect') tokens = s.points.map(makeToken);
  if (s.type === 'escape') { setWanted(s.stars); spawnPolice(2); }
  if (s.type === 'race') {
    G.rival = new Car(scene, 'bolide', -3.5, 24, 0); G.rivalPath = [...s.points]; G.countdown = 3.5;
  }
  if (s.type === 'collect' && s.drop && G.dropAt) tokens = [[-3, -3], [3, -3], [-3, 3], [3, 3]].map(([a, b]) => makeToken({ x: G.dropAt.x + a, z: G.dropAt.z + b }));
  if (s.type === 'collect') G.total = tokens.length;
  if (s.type === 'kill') {
    G.base = { ...G.kills };
    if (s.who === 'cop') { G.copWant = s.quota ?? 3; setWanted(Math.max(G.wanted, s.stars ?? 3)); spawnPolice(1); }
  }
  if (s.type === 'survive') { setWanted(s.stars); spawnPolice(2); }
  if (s.type === 'hold' && s.alarm) { world.bank.alarm = true; setWanted(Math.max(G.wanted, s.stars ?? 2)); sound.alert(); }
  if (s.type === 'steal') G.loot = new Car(scene, s.model, s.at.x, s.at.z, s.cap ?? 0, s.color);
  if (s.type === 'follow' || s.type === 'catch') {
    const route = new Route(0, 0, 0); route.start = { x: -3.5, z: 40 };
    G.target = new Car(scene, s.model ?? 'sport', route.start.x, route.start.z, 0, s.color ?? 0x0b0b0f); G.target.route = route; G.lost = 0; G.followed = 0;
  }
  if (s.passenger || s.text.includes('Client')) { const p = s.points[0]; G.client = s.passenger ? new Person(scene, 0xf472b6) : null; if (G.client) Object.assign(G.client, { x: p.x + 5, z: p.z + 5 }); }
  toast(s.text);
}
function nextStep() {
  if (G.target) G.dropAt = { x: G.target.x, z: G.target.z };
  if (G.client) { G.client.group.removeFromParent(); G.client = null; }
  sound.coin();
  if (++G.step >= G.L.steps.length) finish(true);
  else beginStep();
}
function finish(win, reason = '') {
  if (G.client) { G.client.group.removeFromParent(); G.client = null; }
  G.mode = 'end'; release();
  const i = G.level, L = G.L;
  let html = '';
  if (win) {
    const stars = G.elapsed <= L.par ? 3 : G.elapsed <= L.par * 1.35 ? 2 : 1;
    const first = !save.stars[i];
    const gain = first ? L.reward : Math.round(L.reward * .25);
    save.money += gain; save.stars[i] = Math.max(save.stars[i] || 0, stars);
    save.unlocked = Math.max(save.unlocked, Math.min(LEVELS.length, i + 2)); persist(); sound.win();
    html = `<div class="big">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</div><p>Temps : ${Math.round(G.elapsed)} s · Gain : ${gain} $</p>` +
      (i === LEVELS.length - 1 ? '<p><b>Tu as terminé tous les niveaux !</b></p>' : '');
  } else { sound.lose(); html = `<p>${reason}</p>`; }
  $('endTitle').textContent = win ? 'Mission réussie' : 'Mission échouée';
  $('endBody').innerHTML = html;
  $('next').hidden = !(win && i < LEVELS.length - 1);
  show('end');
}

function arrest() {
  if (G.level !== null) return finish(false, 'La police t’a arrêté.');
  const fine = Math.min(save.money, 100); save.money -= fine; persist(); sound.lose();
  for (const c of police) c.remove(); police.length = 0; G.wanted = 0; G.busted = 0; crime.reset();
  toast(`Arrêté ! Amende : ${fine} $`);
  if (vehicle) { vehicle.vx = vehicle.vz = 0; }
}

const crime = createCrime({ scene, world, particles, sound, G, getPlayer: () => player, getVehicle: () => vehicle, police, traffic, walkers, setWanted, toast, save, persist, dist });
const ex = createExtras({ scene, world, particles, sound, G, save, persist, toast, getPlayer: () => player, damage: n => crime.damagePlayer(n), walkers, setWanted, dist, giveCar });
ex.crowds();
function forceExit() { if (vehicle) { vehicle.vx = vehicle.vz = vehicle.speed = 0; vehicle = null; } player.group.visible = true; v15.craft = null; }
const v15 = createV15({ scene, world, particles, sound, G, save, persist, toast, walkers, traffic, police, crime, ex, getPlayer: () => player, getVehicle: () => vehicle, setWanted, dist, Route, blowPlayerCar: () => blowCar(60), forceExit });
ex.onBoom = (x, z) => v15.shockwave(x, z);
function giveCar(id, x, z, cap) { myCar?.remove(); myCar = new Car(scene, id, x, z, cap); myCar.nitro = 100; }
const wreck = new THREE.Mesh(new THREE.BoxGeometry(2.2, .7, 4.4), new THREE.MeshStandardMaterial({ color: 0x14100e, roughness: 1 })); wreck.visible = false; scene.add(wreck);
function blowCar(dmg = 45) {
  const c = vehicle; G.wallHits = 0;
  ex.explode(c.x, 1.2 + c.y, c.z, 2.4); crime.damagePlayer(dmg); setWanted(Math.max(G.wanted, 2));
  if (G.level !== null) return finish(false, 'Ta voiture a explosé.');
  const fee = Math.min(save.money, 50); save.money -= fee; persist();
  c.health = 100; c.vx = c.vz = c.speed = 0; vehicle = null; player.group.visible = true;
  player.x = c.x + Math.cos(c.cap) * 3; player.z = c.z - Math.sin(c.cap) * 3; player.y = ex.groundAt({ x: player.x, z: player.z, y: 0 }); player.vy = 0;
  G.wreck = 3; wreck.position.set(c.x, c.y + .45, c.z); wreck.rotation.y = c.cap; wreck.visible = true;
  toast(`💥 Voiture détruite — dépanneuse (${fee} $)`);
  crime.damagePlayer(999);   // l'explosion est fatale : réveil à l'hôpital
}
function die() {
  if (v15.locked) return;
  if (v15.cheat.god) { G.hp = 100; return; }
  if (G.level !== null) return finish(false, 'Tu es à terre.');
  if (G.level === null) return v15.knockout();
  const fee = Math.min(save.money, 100); save.money -= fee; persist(); sound.lose();
  crime.reset(); G.hp = 100; G.wanted = 0; G.copWant = null; Object.assign(player, { x: 12, z: 24, y: 0 }); G.snapCam = true;
  toast(`KO ! Hôpital : ${fee} $`);
}

/* ---------- Joueur ---------- */
// Radio : trois titres qui défilent automatiquement dans l'ordre ; le bouton radio passe au titre suivant (puis coupe)
const PLAYLIST = [['Flowers', 'https://natlacaxi.github.io/car/music-flowers.m4a'], ['Lunch', 'https://natlacaxi.github.io/car/music-lunch.m4a'], ['Rhyno', 'https://natlacaxi.github.io/car/music-rhyno.m4a']];
const carTrack = new Audio(); carTrack.preload = 'auto';
let trackOff = false, trackI = 0, trackOK = false, trackStarting = false, trackFails = 0;
function setTrack(i, say = true) {
  trackI = (i + PLAYLIST.length) % PLAYLIST.length; trackOK = false; carTrack.src = PLAYLIST[trackI][1]; carTrack.load();
  if (say) toast(`📻 ${trackI + 1}/${PLAYLIST.length} · ${PLAYLIST[trackI][0]}`);
}
function nextRadio() {
  if (trackOff) { trackOff = false; setTrack(0); }
  else if (trackI === PLAYLIST.length - 1) { trackOff = true; toast('📻 Radio coupée'); }
  else setTrack(trackI + 1);
}
carTrack.addEventListener('ended', () => setTrack(trackI + 1));                    // défilement automatique
carTrack.addEventListener('error', () => { if (++trackFails >= PLAYLIST.length * 2) { trackFails = 0; toast('🎵 Musiques introuvables (vérifie ta connexion)'); } else setTimeout(() => setTrack(trackI + 1, false), 800); });
carTrack.addEventListener('canplay', () => { trackOK = true; trackFails = 0; });
setTrack(0, false);
// Déblocage de la lecture (iPhone / Chrome) au premier geste du joueur
const unlockTrack = () => { carTrack.volume = 0; carTrack.play().then(() => { carTrack.pause(); carTrack.currentTime = 0; }).catch(() => {}); removeEventListener('pointerdown', unlockTrack); removeEventListener('keydown', unlockTrack); };
addEventListener('pointerdown', unlockTrack); addEventListener('keydown', unlockTrack);
function syncTrack() {
  const want = !!vehicle && G.mode === 'play' && !trackOff;
  carTrack.volume = Math.min(1, save.music ?? .5);
  const mv = vehicle && !trackOff && trackOK ? 0 : save.music; if (sound.vol.music !== mv) { sound.vol.music = mv; sound.setVolumes?.(); }
  if (want && carTrack.paused && !trackStarting) { trackStarting = true; carTrack.play().catch(() => {}).finally(() => { trackStarting = false; }); }
  else if (!want && !carTrack.paused) carTrack.pause();
}
function toggleVehicle() {
  if (v15.locked || v15.use()) return;
  if (!vehicle && ex.use()) return sound.door();
  if (vehicle) {
    if (Math.abs(vehicle.speed) > 6 || vehicle.y > .1) return toast('Ralentis pour descendre');
    const c = vehicle;
    for (const side of [1, -1]) {
      const p = { x: c.x + Math.cos(c.cap) * side * 2.4, z: c.z - Math.sin(c.cap) * side * 2.4 };
      const free = !world.collide(p, .5);
      if (free || side === -1) { player.x = p.x; player.z = p.z; break; }
    }
    c.vx = c.vz = c.speed = 0; c.braking = false; player.cap = c.cap; G.footCam = c.cap; player.group.visible = true; vehicle = null;
  } else {
    const near = [myCar, G.loot, ...traffic, ...police, ...v15.parked].filter(c => c && dist(c, player) < 4.5).sort((a, b) => dist(a, player) - dist(b, player))[0];
    if (!near) return toast('Approche-toi d’une voiture');
    if (near !== myCar) {
      v15.takeParked(near);
      const civil = traffic.includes(near), cop = police.includes(near);
      for (const list of [traffic, police]) { const i = list.indexOf(near); if (i >= 0) list.splice(i, 1); }
      if (civil) { crime.jack(near); toast('🚗 Voiture volée !'); }
      // L'ancienne voiture reste garée, l'empruntée devient celle du joueur
      myCar.speed = 0; myCar.siren = false; myCar.route = new Route(); myCar.pace = myCar.v = 10;
      Object.assign(myCar, { x: myCar.route.start.x, z: myCar.route.start.z }); traffic.push(myCar);
      near.nitro = 100; near.siren = false; near.vx = near.vz = 0; myCar = near;
      if (civil || cop) setWanted(Math.max(G.wanted, cop ? 3 : 1));
    }
    vehicle = near; player.group.visible = false; sound.ignition();
  }
  sound.door(); G.snapCam = false;
}
function walk(dt, ctl) {
  if (v15.locked) return v15.lifeTick(dt);
  if (v15.craft) return v15.fly(dt, ctl);
  if (ex.flying) return ex.fly(dt, ctl);
  // Déplacement relatif à la caméra : une flèche fait avancer dans son sens, sans avoir à tourner d'abord
  const mag = Math.min(1, Math.hypot(ctl.x, ctl.y)), run = ctl.boost || mag > .95;
  const a = (G.camAngle ?? player.cap) + v15.yaw, fx = Math.sin(a), fz = Math.cos(a);
  const dx = fx * ctl.y - fz * ctl.x, dz = fz * ctl.y + fx * ctl.x;
  const shooting = ctl.fire || (player.aim || 0) > .2;
  let face = shooting ? a : mag > .1 ? Math.atan2(dx, dz) : player.cap;
  const diff = Math.atan2(Math.sin(face - player.cap), Math.cos(face - player.cap));
  player.cap += diff * (1 - Math.exp(-16 * dt));
  if (mag > .1 && ctl.y > -.1) G.footCam = player.cap;
  const v = mag * (run ? 9 : 4.5), n = Math.hypot(dx, dz) || 1;
  const px = player.x, pz = player.z;
  player.x += dx / n * v * dt; player.z += dz / n * v * dt;
  world.collide(player, .5);
  for (const c of [myCar, G.loot, ...traffic, ...police]) {
    if (!c) continue;
    const d = dist(c, player);
    if (d < 1.7 && d > .01) { player.x = c.x + (player.x - c.x) / d * 1.7; player.z = c.z + (player.z - c.z) / d * 1.7; }
  }
  const gy = ex.groundAt(player);
  if (ctl.pressed.has('jump') && player.y <= gy + .01) { player.vy = 7; sound.jump(); }
  player.vy -= 20 * dt; player.y = Math.max(gy, player.y + player.vy * dt);
  const moved = Math.hypot(player.x - px, player.z - pz) / dt, before = player.phase;
  player.animate(dt, moved * 1.4); aimPose(player, Math.min(1, (player.aim || 0) * 5));
  if (player.y === 0 && moved > 1 && Math.floor(before / Math.PI) !== Math.floor(player.phase / Math.PI)) sound.footstep();
}

/* ---------- Trafic et police ---------- */
function updateTraffic(dt) {
  const me = vehicle || player;
  for (const c of traffic) {
    c.group.visible = dist(c, me) < (LOW ? 140 : 230);
    if (c.tumble(dt, world)) { c.sync(dt); continue; }
    if (c.frozen) { c.braking = true; c.v = 0; c.sync(dt); continue; }
    if (c.recover) rejoin(c);
    const fx = Math.sin(c.cap), fz = Math.cos(c.cap);
    let wait = false;
    for (const o of [me, ...traffic]) {
      if (o === c) continue;
      const dx = o.x - c.x, dz = o.z - c.z, ahead = dx * fx + dz * fz;
      if (ahead > 0 && ahead < 8 && Math.abs(dx * fz - dz * fx) < 2.4) { wait = true; break; }
    }
    // Évite les blocages entre voitures arrêtées trop longtemps
    c.stuck = wait ? (c.stuck || 0) + dt : Math.max(0, (c.stuck || 0) - dt * 2);
    if (c.stuck > 5 && dist(c, me) > 10) wait = false;
    // Arrêt au feu rouge, juste avant le carrefour
    const stopLine = c.route.queue.length === 2 && Math.abs(c.route.i) < HALF && Math.abs(c.route.k) < HALF && c.route.queue[0];
    if (stopLine && dist(c, stopLine) < 5 && dist(c, stopLine) > 1 && !world.green(Math.abs(fx) > .7 ? 0 : 1)) { wait = true; c.stuck = 0; }
    c.v += ((wait ? 0 : c.pace) - c.v) * Math.min(1, (wait ? 8 : 1.5) * dt);
    c.braking = wait;
    c.route.follow(c, c.v, dt);
    c.sync(dt); c.head.emissiveIntensity = world.night ? 3 : .35;
  }
}
// Replace une voiture sur la route la plus proche, en douceur
function rejoin(c, goal) {
  c.recover = false; c.stuck = 0; c.v = 0; c.vx = c.vz = c.yaw = 0;
  const clamp = v => Math.max(-HALF, Math.min(HALF, v));
  const i = clamp(Math.round(c.x / CELL)), k = clamp(Math.round(c.z / CELL));
  const vertical = Math.abs(c.x - node(i)) <= Math.abs(c.z - node(k));
  const dir = vertical ? ((goal ? goal.z > c.z : Math.cos(c.cap) >= 0) ? 0 : 2) : ((goal ? goal.x > c.x : Math.sin(c.cap) >= 0) ? 1 : 3);
  // Prochain carrefour dans le sens choisi
  const next = vertical ? { i, k: clamp(dir === 0 ? Math.ceil(c.z / CELL) : Math.floor(c.z / CELL)) } : { i: clamp(dir === 1 ? Math.ceil(c.x / CELL) : Math.floor(c.x / CELL)), k };
  c.route = new Route(next.i, next.k, dir);
  const side = [[-3.5, 0], [0, 3.5], [3.5, 0], [0, -3.5]][dir];
  c.route.i = next.i; c.route.k = next.k; c.route.d = dir;
  const join = vertical ? { x: node(i) + side[0], z: c.z } : { x: c.x, z: node(k) + side[1] };
  c.route.queue = [join, { x: node(next.i) + side[0], z: node(next.k) + side[1] }];
}
function spawnPolice(n) {
  const me = vehicle || player;
  for (let tries = 0; n > 0 && tries < 80; tries++) {
    const route = new Route(), d = dist(route.start, me);
    if (d < 55 || d > 150) continue;
    const c = new Car(scene, 'police', route.start.x, route.start.z, route.cap);
    c.route = route; c.siren = true; police.push(c); n--;
  }
}
function updatePolice(dt) {
  const me = vehicle || player;
  if (!G.wanted) { while (police.length) police.pop().remove(); G.busted = 0; return; }
  if (police.length < G.wanted + 1) { G.spawnCool = (G.spawnCool || 0) - dt; if (G.spawnCool <= 0) { spawnPolice(1); G.spawnCool = 4; } }
  let nearest = Infinity;
  for (const c of police) {
    const d = dist(c, me); nearest = Math.min(nearest, d);
    if (c.tumble(dt, world)) { c.sync(dt); continue; }
    if (c.recover) { c.chasing = false; rejoin(c, me); }
    const speed = 15 + G.wanted * 2.5;
    let direct = d < 30;
    for (let t = .15; direct && t < 1; t += .15) if (world.blocked(c.x + (me.x - c.x) * t, c.z + (me.z - c.z) * t)) direct = false;
    if (direct) {
      c.chasing = true;
      turnTo(c, Math.atan2(me.x - c.x, me.z - c.z), dt * 4);
      const v = d > 4 ? speed : 0;
      c.x += Math.sin(c.cap) * v * dt; c.z += Math.cos(c.cap) * v * dt; c.speed = v;
      world.collide(c, 1.4);
    } else {
      if (c.chasing) { c.chasing = false; rejoin(c, me); }
      c.route.follow(c, speed, dt, me);
    }
    c.sync(dt);
  }
  G.sirenDist = nearest;
  G.hidden = nearest > 65 ? G.hidden + dt : 0;
  if (G.hidden > 7) { G.hidden = 0; G.wanted--; toast(G.wanted ? 'Tu les sèmes…' : '✅ Police semée'); }
  const slow = !vehicle || Math.abs(vehicle.speed) < 3;
  G.busted = nearest < 5.5 && slow ? G.busted + dt : Math.max(0, G.busted - dt);
  if (G.busted > 2.5) arrest();
}

// Chocs entre voitures : chaque carrosserie est approchée par trois cercles
const hull = c => [1, 0, -1].map(o => ({ x: c.x + Math.sin(c.cap) * o * c.spec.l * .33, z: c.z + Math.cos(c.cap) * o * c.spec.l * .33, o }));
function carContacts() {
  if (!vehicle || vehicle.y > 1.4) return;
  for (const c of [...traffic, ...police, ...v15.parked, G.rival, G.target, G.loot]) {
    if (!c || dist(c, vehicle) > 7) continue;
    const reach = (vehicle.spec.w + c.spec.w) * .53;
    let best = null;
    for (const a of hull(vehicle)) for (const b of hull(c)) {
      const d = Math.hypot(a.x - b.x, a.z - b.z);
      if (d < reach && d > .01 && (!best || d < best.d)) best = { d, a, b };
    }
    if (!best) continue;
    const { d, a, b } = best, nx = (a.x - b.x) / d, nz = (a.z - b.z) / d, heavy = c === G.rival || c === G.target;
    const cvx = c.knock ? c.vx : Math.sin(c.cap) * c.speed, cvz = c.knock ? c.vz : Math.cos(c.cap) * c.speed;
    const closing = (vehicle.vx - cvx) * nx + (vehicle.vz - cvz) * nz;
    vehicle.x += nx * (reach - d); vehicle.z += nz * (reach - d);
    if (closing >= 0) continue;
    const m1 = vehicle.spec.w * vehicle.spec.l, m2 = c.spec.w * c.spec.l, share = heavy ? 1 : m2 / (m1 + m2);
    const push = -1.35 * closing;
    vehicle.vx += nx * push * share; vehicle.vz += nz * push * share;
    vehicle.yaw += a.o * (nx * Math.cos(vehicle.cap) - nz * Math.sin(vehicle.cap)) * Math.min(1.2, -closing / 16);
    if (!heavy && -closing > 3) {
      const other = push * (1 - share);
      c.vx = cvx - nx * other; c.vz = cvz - nz * other;
      c.knock = { time: 1.6 + Math.min(1.5, -closing / 20), spin: -b.o * (nx * Math.cos(c.cap) - nz * Math.sin(c.cap)) * Math.min(4, -closing / 5) };
    }
    if (-closing > 8 && G.crashCool <= 0) {
      impactFx(-closing); vehicle.damage(-closing * .8); G.crashCool = 1; G.drift = 0;
      if (v15.impact()) { blowCar(); return; }
      if (traffic.includes(c) && G.level === null) v15.rage(c);
      if (police.includes(c)) { c.health -= -closing * 3; if (c.health <= 0) { c.health = 1; crime.explode(c); } }
      if (G.level === null || police.includes(c)) setWanted(Math.max(G.wanted + (police.includes(c) ? 1 : 0), 1));
    }
  }
}
// Dérapages et sauts rapportent de la nitro (et de l'argent en mode libre)
function reward(label, points) {
  vehicle.nitro = Math.min(100, vehicle.nitro + points / 20);
  const cash = G.level === null ? Math.round(points / 10) : 0;
  if (cash) { save.money += cash; persist(); }
  toast(`${label} +${points} pts` + (cash ? ` · +${cash} $` : ''));
}
function updateStyle(dt) {
  const speed = vehicle ? Math.hypot(vehicle.vx, vehicle.vz) : 0;
  const sliding = vehicle && vehicle.y < .1 && Math.abs(vehicle.slip) > .2 && speed > 10;
  if (sliding) { G.drift = (G.drift || 0) + dt * speed * Math.abs(vehicle.slip) * 14; G.driftEnd = .6; }
  else if (G.drift && (G.driftEnd -= dt) <= 0) {
    if (vehicle && G.drift > 60) { reward('Dérapage', Math.round(G.drift)); sound.coin(); }
    G.drift = 0;
  }
  const html = G.drift > 30 ? `${Math.round(G.drift)}<small>DÉRAPAGE</small>` : '';
  if ($('combo').innerHTML !== html) $('combo').innerHTML = html;
  if (vehicle?.landed) {
    const { air, length, force } = vehicle.landed; vehicle.landed = null;
    sound.crash(force * .7); G.shake = Math.min(.6, force / 22);
    particles.emit(vehicle.x, .4, vehicle.z, 0xd8d8dc, 14, 7, 0);
    if (air > .35) reward(`Saut de ${Math.round(length)} m`, Math.round(air * 200));
  }
}
function impactFx(force) {
  sound.crash(force); G.shake = Math.min(1, force / 25);
  particles.emit(vehicle.x, 1, vehicle.z, 0xffc24a, 14, 10, 1, .35);
  navigator.vibrate?.(Math.min(200, force * 6));
}

/* ---------- Missions ---------- */
function updateMission(dt) {
  const me = vehicle || player;
  tokens = tokens.filter(t => {
    t.rotation.y += dt * 3; t.position.y = 1.4 + Math.sin(performance.now() / 250 + t.position.x) * .25;
    if (Math.hypot(t.position.x - me.x, t.position.z - me.z) > (vehicle ? 3 : 1.8)) return true;
    particles.emit(t.position.x, 1.5, t.position.z, 0xffd23f, 10, 6, .5); sound.coin(); t.removeFromParent();
    if (G.level === null) { save.money += 50; persist(); toast('+50 $'); }
    return false;
  });
  if (G.level === null) { G.goal = tokens.length ? tokens.map(t => t.position).sort((a, b) => dist(a, me) - dist(b, me))[0] : null; return; }
  const s = G.L.steps[G.step];
  G.elapsed += dt; G.left -= dt; G.stepTime += dt; G.goal = null; G.info = '';
  if (G.left <= 0) return finish(false, 'Temps écoulé.');
  if (G.client) G.client.animate(dt, 0);
  if (s.type === 'enter') { G.goal = myCar; if (vehicle) nextStep(); }
  else if (s.type === 'goto' || s.type === 'race') {
    const p = s.points[G.point]; G.goal = p;
    beacon.visible = true; beacon.position.set(p.x, 0, p.z);
    const there = dist(me, p) < 5.5 && (!s.car || vehicle) && (!s.foot || !vehicle);
    const still = !s.stop || (vehicle && Math.abs(vehicle.speed) < 2.5);
    G.info = `${G.point + 1}/${s.points.length}` + (there && !still ? ' · Freine !' : '');
    if (there && still) {
      particles.emit(p.x, 1, p.z, 0xfacc15, 20, 12, .6);
      if (++G.point >= s.points.length) return nextStep();
      sound.coin();
    }
    if (G.rival) {
      const r = G.rival; G.countdown -= dt;
      if (G.countdown > 0) G.info = `Départ dans ${Math.ceil(G.countdown)}`;
      else if (G.rivalPath.length) {
        // Le rival suit les rues, d'un repère au suivant
        const t = G.rivalPath[0], dx = t.x - r.x, dz = t.z - r.z, d = Math.hypot(dx, dz), v = Math.min(s.speed, 9 + d);
        if (d < 2) G.rivalPath.shift();
        else { turnTo(r, Math.atan2(dx, dz), dt * 8); r.x += dx / d * v * dt; r.z += dz / d * v * dt; r.speed = v; }
      } else return finish(false, 'Le rival est arrivé avant toi.');
      r.sync(dt);
    }
  } else if (s.type === 'collect') {
    G.info = `${(G.total || s.points.length) - tokens.length}/${G.total || s.points.length}`;
    if (!tokens.length) return nextStep();
    const t = tokens.map(t => t.position).sort((a, b) => dist(a, me) - dist(b, me))[0]; G.goal = t;
  } else if (s.type === 'catch') {
    const c = G.target, d = dist(c, me);
    c.route.follow(c, G.stepTime < 3 ? 0 : (s.speed ?? 17), dt); c.sync(dt); G.goal = c;
    G.info = `${Math.round(d)} m`;
    if (d < 6 && G.stepTime > 3 && vehicle) return nextStep();
  } else if (s.type === 'follow') {
    const c = G.target, d = dist(c, me);
    c.route.follow(c, G.stepTime < 3 ? 0 : 13, dt); c.sync(dt); G.goal = c;
    const ok = d > 9 && d < 56;
    if (G.stepTime > 5) { if (ok) { G.followed += dt; G.lost = Math.max(0, G.lost - dt); } else G.lost += dt; }
    G.info = `${Math.floor(G.followed)}/${s.duration} s · ${Math.round(d)} m` + (ok ? '' : d <= 9 ? ' · Trop près !' : ' · Trop loin !');
    if (G.lost > 7) return finish(false, d <= 9 ? 'Tu as été repéré.' : 'Tu as perdu la cible.');
    if (G.followed >= s.duration) return nextStep();
  } else if (s.type === 'kill') {
    const n = G.kills[s.who === 'cop' ? 'cop' : 'ped'] - G.base[s.who === 'cop' ? 'cop' : 'ped'];
    G.info = `${n}/${s.n}`;
    if (s.who === 'cop') { setWanted(Math.max(G.wanted, 2)); G.goal = crime.cops.find(c => !c.dead) ?? null; }
    else G.goal = walkers.filter(w => !(w.down > 0)).sort((a, b) => dist(a, me) - dist(b, me))[0] ?? null;
    if (n >= s.n) { G.copWant = null; if (s.calm) setWanted(Math.min(G.wanted, s.calm)); return nextStep(); }
  } else if (s.type === 'steal') {
    const l = G.loot; G.goal = l; beacon.visible = !vehicle; if (l) { beacon.position.set(l.x, 0, l.z); l.sync(dt); }
    if (vehicle === l) { G.loot = null; if (s.stars) setWanted(Math.max(G.wanted, s.stars)); return nextStep(); }
  } else if (s.type === 'hold') {
    const p = s.points[0], near = dist(me, p) < s.radius && !vehicle;
    G.goal = p; beacon.visible = true; beacon.position.set(p.x, 0, p.z);
    if (near) G.hold = (G.hold || 0) + dt;
    G.info = near ? `Perçage ${Math.min(100, Math.round(G.hold / s.duration * 100))} %` : 'Reste près du coffre, à pied';
    if (G.hold >= s.duration) { G.hold = 0; world.bank.open(); sound.coin(); return nextStep(); }
  } else if (s.type === 'survive') {
    setWanted(Math.max(G.wanted, s.stars)); G.hidden = 0;
    G.info = `${Math.max(0, Math.ceil(s.duration - G.stepTime))} s · ${'★'.repeat(G.wanted)}`;
    if (G.stepTime >= s.duration) return nextStep();
  } else if (s.type === 'escape') {
    G.info = G.wanted ? '★'.repeat(G.wanted) : '';
    if (!G.wanted) return nextStep();
  }
}

/* ---------- Caméra et affichage ---------- */
const want = new THREE.Vector3(), look = new THREE.Vector3();
function updateCamera(dt) {
  if (G.mode === 'menu') {
    const t = performance.now() / 14000;
    camera.position.set(Math.cos(t) * 190, 85, Math.sin(t) * 190); camera.lookAt(0, 5, 0); return;
  }
  if (G.debugCam) { camera.position.set(...G.debugCam.pos); camera.lookAt(...G.debugCam.look); camera.fov = 55; camera.updateProjectionMatrix(); return; }
  const me = vehicle || player;
  const speed = vehicle ? Math.hypot(vehicle.vx, vehicle.vz) : 0;
  // En voiture, la caméra suit en partie la trajectoire : les dérapages se voient
  let target = vehicle ? me.cap : (G.footCam ?? me.cap);
  if (vehicle && speed > 6 && vehicle.speed > 0) { const d = Math.atan2(vehicle.vx, vehicle.vz) - me.cap; target += Math.atan2(Math.sin(d), Math.cos(d)) * .55; }
  if (G.snapCam) G.camAngle = target;
  const diff = Math.atan2(Math.sin(target - G.camAngle), Math.cos(target - G.camAngle));
  G.camAngle += diff * (1 - Math.exp(-(vehicle ? 5.5 : 1.8) * dt));
  const ca = G.camAngle + v15.yaw, fx = Math.sin(ca), fz = Math.cos(ca);
  const portrait = camera.aspect < 1 ? 1.25 : 1;
  const hood = vehicle && G.cam === 3;
  let [back, up] = v15.craft ? v15.camDist : (vehicle ? [[8.2 + speed * .035 + Math.max(0, vehicle.spec.l - 5.5) * .8, 3.2 + Math.max(0, vehicle.spec.l - 5.5) * .25], [14, 6.5], [.1, 55], [0, 0]] : [[5.8, 3.2], [11, 6], [.1, 38], [3.5, 2.5]])[G.cam];
  if (G.cam !== 2 && !hood) { back *= v15.zoom; up = Math.max(1.2, up * v15.zoom + v15.pitch); }
  if (hood) {
    const cx = Math.sin(me.cap), cz = Math.cos(me.cap), h = vehicle.spec.cab[4] + .12 + vehicle.y;
    camera.position.set(me.x + cx * .55, h, me.z + cz * .55); look.set(me.x + cx * 20, h - 1.2, me.z + cz * 20); G.snapCam = false;
  } else {
    want.set(me.x - fx * back * portrait, up * portrait, me.z - fz * back * portrait);
    // La caméra se rapproche si un immeuble cache le joueur
    if (G.cam !== 2) for (let t = .2; t <= 1; t += .1) {
      if (world.blocked(me.x + (want.x - me.x) * t, me.z + (want.z - me.z) * t)) {
        const k = Math.max(.15, t - .15); want.x = me.x + (want.x - me.x) * k; want.z = me.z + (want.z - me.z) * k; want.y += (1 - k) * 3; break;
      }
    }
    const lift = me.y || 0; want.y += lift * .8;
    look.set(me.x + fx * 4, (vehicle ? 1.35 : 1.7) + lift, me.z + fz * 4);
    if (G.snapCam) { camera.position.copy(want); G.snapCam = false; }
    else {
      // Suivi serré à l'horizontale, plus souple en hauteur
      const k = 1 - Math.exp(-(vehicle ? 14 : 8) * dt);
      camera.position.x += (want.x - camera.position.x) * k; camera.position.z += (want.z - camera.position.z) * k;
      camera.position.y += (want.y - camera.position.y) * (1 - Math.exp(-4 * dt));
    }
  }
  camera.position.y = Math.max(camera.position.y, world.heightAt(camera.position.x, camera.position.z, (me.y || 0) + 1) + 1.3);   // jamais sous le relief (montagne)
  if (G.shake > 0) { G.shake = Math.max(0, G.shake - dt * 2.5); camera.position.x += (Math.random() - .5) * G.shake; camera.position.y += (Math.random() - .5) * G.shake; }
  camera.lookAt(look);
  if (vehicle && G.cam !== 2) camera.rotateZ(-(vehicle.yaw || 0) * Math.min(1, speed / 30) * .018);
  const fov = 62 + Math.min(speed, 65) * .32 + (vehicle?.boosting ? 9 : 0);
  camera.fov += (fov - camera.fov) * Math.min(1, 5 * dt); camera.updateProjectionMatrix();
  $('rush').style.opacity = vehicle && G.mode === 'play' ? Math.max(0, Math.min(.85, (speed - 30) / 30 + (vehicle.boosting ? .4 : 0))) : 0;
}
const COUNT_CAMS = 4;
const ctx = $('map').getContext('2d');
// Grande carte : molette / pincement pour zoomer, glisser pour se déplacer, toucher bref pour choisir une destination
const MAP = { zoom: 1, cx: 0, cz: 0, follow: false }, mapPtr = new Map();
const mapScale = () => (($('map').width) / (world.limit * 2 + 20)) * MAP.zoom;
const mapPoint = (e) => { const r = $('map').getBoundingClientRect(), sc = mapScale(), S = $('map').width; return { x: MAP.cx + ((e.clientX - r.left) / r.width - .5) * S / sc, z: MAP.cz + ((e.clientY - r.top) / r.height - .5) * S / sc }; };
function openBigMap(on) {
  G.bigMap = on; document.body.classList.toggle('mapOpen', on); $('map').classList.toggle('big', on); $('map').width = $('map').height = on ? 720 : 300;
  if (on) { const me = vehicle || player; MAP.zoom = 6; MAP.cx = me.x; MAP.cz = me.z; MAP.follow = true; buildMapChips(); }
}
// Destinations rapides : bâtiments et lieux, triés par distance
function buildMapChips() {
  const me = vehicle || player, seen = new Set(), box = $('mapGo'); box.replaceChildren();
  const icon = n => /pital/i.test(n) ? '🏥' : /Commissariat/i.test(n) ? '🚓' : /Mairie/i.test(n) ? '🏛️' : /Parking/i.test(n) ? '🅿️' : /Banque/i.test(n) ? '🏦' : /a[ée]ro|piste|avion/i.test(n) ? '✈️' : /port/i.test(n) ? '⚓' : /Dép[oô]t/i.test(n) ? '🚌' : '📍';
  for (const l of [...world.landmarks].sort((a, b) => dist(a, me) - dist(b, me))) {
    if (seen.has(l.name)) continue; seen.add(l.name); if (seen.size > 40) break;
    const b = document.createElement('button'); b.textContent = `${icon(l.name)} ${l.name}`;
    b.onclick = () => { G.waypoint = { x: l.x, z: l.z }; G.routeAt = 0; MAP.cx = l.x; MAP.cz = l.z; MAP.follow = false; MAP.zoom = Math.max(MAP.zoom, 5); toast(`📍 Itinéraire vers : ${l.name}`); };
    box.appendChild(b);
  }
}
$('map').addEventListener('pointerdown', e => {
  if (!G.bigMap) return; e.preventDefault(); $('map').setPointerCapture(e.pointerId);
  mapPtr.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: 0 });
}, true);
$('map').addEventListener('pointermove', e => {
  const p = mapPtr.get(e.pointerId); if (!p) return;
  const r = $('map').getBoundingClientRect(), k = $('map').width / r.width / mapScale();
  if (mapPtr.size === 2) {
    const o = [...mapPtr.entries()].find(([id]) => id !== e.pointerId)[1], d0 = Math.hypot(p.x - o.x, p.y - o.y), d1 = Math.hypot(e.clientX - o.x, e.clientY - o.y);
    if (d0 > 5) MAP.zoom = Math.max(.6, Math.min(40, MAP.zoom * d1 / d0)); p.moved = 99;
  } else { MAP.cx -= (e.clientX - p.x) * k; MAP.cz -= (e.clientY - p.y) * k; MAP.follow = false; }
  p.moved += Math.abs(e.clientX - p.x) + Math.abs(e.clientY - p.y); p.x = e.clientX; p.y = e.clientY;
});
const mapEnd = e => {
  const p = mapPtr.get(e.pointerId); mapPtr.delete(e.pointerId);
  if (p && p.moved < 8 && e.type === 'pointerup') { G.waypoint = mapPoint(e); G.routeAt = 0; toast('📍 Destination définie : itinéraire sur la carte'); }
};
$('map').addEventListener('pointerup', mapEnd); $('map').addEventListener('pointercancel', mapEnd);
$('map').addEventListener('wheel', e => { if (!G.bigMap) return; e.preventDefault(); const before = mapPoint(e); MAP.zoom = Math.max(.6, Math.min(40, MAP.zoom * (e.deltaY < 0 ? 1.18 : 1 / 1.18))); const after = mapPoint(e); MAP.cx += before.x - after.x; MAP.cz += before.z - after.z; }, { passive: false });
const mapMe = () => { MAP.follow = !MAP.follow; const me = vehicle || player; MAP.cx = me.x; MAP.cz = me.z; toast(MAP.follow ? '◎ La carte te suit' : '◎ Carte libre'); };
$('mapClose').onclick = () => openBigMap(false); $('mapIn').onclick = () => MAP.zoom = Math.min(40, MAP.zoom * 1.5); $('mapOut').onclick = () => MAP.zoom = Math.max(.6, MAP.zoom / 1.5); $('mapMe').onclick = mapMe;
$('mapClear').onclick = () => { G.waypoint = null; toast('Destination effacée'); };
addEventListener('keydown', e => { if (G.bigMap && e.key === 'Escape') return openBigMap(false); if (!G.bigMap) return; if (e.key === '+' || e.key === '=') MAP.zoom = Math.min(40, MAP.zoom * 1.3); if (e.key === '-') MAP.zoom = Math.max(.6, MAP.zoom / 1.3); if (e.key === '0') { const me = vehicle || player; MAP.cx = me.x; MAP.cz = me.z; } });
function drawMap() {
  const me = vehicle || player, big = G.bigMap, S = $('map').width; if (big && MAP.follow) { MAP.cx = me.x; MAP.cz = me.z; } const scale = big ? mapScale() : 1.5;
  ctx.fillStyle = '#14587d'; ctx.fillRect(0, 0, S, S);
  ctx.save(); ctx.translate(S / 2, S / 2); ctx.scale(scale, scale);
  if (!big) { ctx.rotate(me.cap - Math.PI); ctx.translate(-me.x, -me.z); } else ctx.translate(-MAP.cx, -MAP.cz);
  const land = world.limit;
  ctx.fillStyle = '#3d7a39'; ctx.fillRect(-land, -land, land * 2, land * 2);
  ctx.fillStyle = '#14587d'; ctx.fillRect(-424, 424, 848, land - 424);
  ctx.fillStyle = '#d9c48f'; ctx.fillRect(-424, 345, 848, 79);
  ctx.fillStyle = '#1f7aa8'; for (const [x, z, r] of world.lakes) { ctx.beginPath(); ctx.arc(x, z, r, 0, 7); ctx.fill(); }
  if (world.mountain) { const m = world.mountain; for (const [k, c] of [[1, '#6f8a52'], [.7, '#7d7468'], [.4, '#a39b8e'], [.18, '#e8eef3']]) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(m.x, m.z, m.R * k, 0, 7); ctx.fill(); } }
  ctx.strokeStyle = '#475569'; ctx.lineCap = 'round';
  for (const [x0, z0, x1, z1, wd] of world.countryRoads) {
    if (!big && Math.abs((x0 + x1) / 2 - me.x) > 450 && Math.abs((z0 + z1) / 2 - me.z) > 450 && wd < 20) continue;
    ctx.lineWidth = wd * (big ? Math.max(1, 2.2 - MAP.zoom * .25) : 1); ctx.beginPath(); ctx.moveTo(x0, z0); ctx.lineTo(x1, z1); ctx.stroke();
  }
  ctx.lineCap = 'butt'; ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = big ? 6 : 3; ctx.setLineDash([12, 10]);
  for (const [x0, z0, x1, z1] of world.rails) { ctx.beginPath(); ctx.moveTo(x0, z0); ctx.lineTo(x1, z1); ctx.stroke(); }
  ctx.setLineDash([]);
  ctx.strokeStyle = '#334155'; ctx.lineWidth = 14; ctx.strokeRect(-330, -330, 660, 660);
  for (let i = -HALF; i <= HALF; i++) { ctx.beginPath(); ctx.moveTo(node(i), -330); ctx.lineTo(node(i), 330); ctx.moveTo(-330, node(i)); ctx.lineTo(330, node(i)); ctx.stroke(); }
  const R = HALF * CELL;
  ctx.fillStyle = '#334155'; ctx.fillRect(-R - 7, -R - 7, R * 2 + 14, R * 2 + 14);
  ctx.fillStyle = '#64748b';
  for (const b of world.blocks) ctx.fillRect(b.x - 25, b.z - 25, 50, 50);
  if (big && MAP.zoom > 2.5) {   // détails à fort zoom : bâtiments publics, parkings, maisons
    for (const c of world.civic || []) { ctx.fillStyle = c.kind === 'hopital' ? '#fecaca' : c.kind === 'police' ? '#bfdbfe' : '#fde68a'; ctx.fillRect(c.pos.x - 19, c.pos.z + (c.kind === 'police' ? -22 : -21), 38, c.kind === 'hopital' ? 26 : c.kind === 'police' ? 20 : 24); }
    ctx.fillStyle = '#94a3b8'; for (const g of world.garages || []) ctx.fillRect(g.pos.x - 21, g.pos.z - 21, 42, 42);
    ctx.fillStyle = '#fdba74'; for (const h of world.houses || []) ctx.fillRect(h.x - h.w / 2, h.z - h.d / 2, h.w, h.d);
  }
  if (big) {   // carte détaillée : voies, arbres, lampadaires, avenues
    if (MAP.zoom > 4) {
      ctx.strokeStyle = '#facc15'; ctx.lineWidth = .5; ctx.setLineDash([4, 5]);
      for (let i = -HALF; i <= HALF; i++) { ctx.beginPath(); ctx.moveTo(node(i), -R); ctx.lineTo(node(i), R); ctx.moveTo(-R, node(i)); ctx.lineTo(R, node(i)); ctx.stroke(); }
      ctx.setLineDash([]);
      ctx.fillStyle = '#2f6b2a'; for (const k of ['trees', 'palms']) for (const [x, z] of world.props[k].list) { if (Math.abs(x - MAP.cx) > 560 / MAP.zoom * 1.6 || Math.abs(z - MAP.cz) > 560 / MAP.zoom * 1.6) continue; ctx.beginPath(); ctx.arc(x, z, 2.2, 0, 7); ctx.fill(); }
    }
    if (MAP.zoom > 9) { ctx.fillStyle = '#fde68a'; for (const [x, z] of world.props.poles.list) { if (Math.abs(x - MAP.cx) > 260 / MAP.zoom * 1.6 || Math.abs(z - MAP.cz) > 260 / MAP.zoom * 1.6) continue; ctx.fillRect(x - .5, z - .5, 1, 1); } }
  }
  if (G.route && G.route.length > 1) {
    ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.beginPath(); G.route.forEach((q, i) => i ? ctx.lineTo(q.x, q.z) : ctx.moveTo(q.x, q.z));
    ctx.strokeStyle = '#0b3d5c'; ctx.lineWidth = 11 / scale; ctx.stroke(); ctx.strokeStyle = '#22d3ee'; ctx.lineWidth = 7 / scale; ctx.stroke();
    ctx.strokeStyle = '#ffffffcc'; ctx.lineWidth = 2.5 / scale; ctx.setLineDash([10 / scale, 12 / scale]); ctx.lineDashOffset = -performance.now() / 45 / scale; ctx.stroke(); ctx.setLineDash([]); ctx.lineCap = 'butt';
  }
  for (const l of world.landmarks) {
    if (big) {
      const ic = /pital/i.test(l.name) ? '🏥' : /Commissariat/i.test(l.name) ? '🚓' : /Mairie/i.test(l.name) ? '🏛️' : /Parking/i.test(l.name) ? '🅿️' : /Banque/i.test(l.name) ? '🏦' : /a[ée]ro|piste|avion/i.test(l.name) ? '✈️' : /port/i.test(l.name) ? '⚓' : /Dép[oô]t/i.test(l.name) ? '🚌' : null;
      if (ic) { ctx.font = `${17 / scale}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(ic, l.x, l.z); ctx.textBaseline = 'alphabetic'; }
      else { ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(l.x, l.z, 4 / scale, 0, 7); ctx.fill(); }
      if (MAP.zoom > 1.6 || ic) { ctx.font = `bold ${11 / scale}px system-ui`; ctx.textAlign = 'center'; ctx.lineWidth = 3 / scale; ctx.strokeStyle = '#0008'; ctx.strokeText(l.name, l.x, l.z - 14 / scale); ctx.fillStyle = '#fff'; ctx.fillText(l.name, l.x, l.z - 14 / scale); }
    } else { ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(l.x, l.z, 5 / scale, 0, 7); ctx.fill(); }
  }
  const dot = (p, color, r) => { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(p.x, p.z, r / scale, 0, 7); ctx.fill(); };
  for (const t of tokens) dot(t.position, '#fde047', 4);
  for (const c of police) dot(c, Math.floor(performance.now() / 200) % 2 ? '#ef4444' : '#3b82f6', 6);
  for (const c of crime.cops) if (!c.dead) dot(c, '#60a5fa', 3.5);
  if (myCar && !vehicle) dot(myCar, '#22c55e', 6);
  if (G.rival) dot(G.rival, '#a855f7', 7);
  if (G.waypoint) dot(G.waypoint, '#22d3ee', 9);
  if (G.goal) {
    let p = G.goal;
    if (!big) { const d = dist(p, me), max = 85; if (d > max) p = { x: me.x + (p.x - me.x) / d * max, z: me.z + (p.z - me.z) / d * max }; }
    dot(p, '#facc15', 9);
  }
  ctx.translate(me.x, me.z); ctx.rotate(-me.cap); ctx.scale(1 / scale, 1 / scale);
  ctx.fillStyle = '#fff'; ctx.strokeStyle = '#000'; ctx.beginPath(); ctx.moveTo(0, 12); ctx.lineTo(-8, -9); ctx.lineTo(8, -9); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  if (big) {   // boussole, échelle, coordonnées (en pixels de la carte)
    ctx.save(); ctx.font = 'bold 20px system-ui'; ctx.textAlign = 'center'; ctx.fillStyle = '#0b1020cc'; ctx.beginPath(); ctx.arc(46, 46, 30, 0, 7); ctx.fill();
    ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.moveTo(46, 22); ctx.lineTo(38, 48); ctx.lineTo(54, 48); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillText('N', 46, 70);
    const nice = [10, 20, 50, 100, 200, 500, 1000, 2000].find(m => m * scale >= 90) || 2000, w = nice * scale;
    ctx.fillStyle = '#0b1020cc'; ctx.fillRect(14, S - 52, w + 24, 38); ctx.fillStyle = '#fff'; ctx.fillRect(26, S - 28, w, 4); ctx.fillRect(26, S - 34, 3, 16); ctx.fillRect(26 + w - 3, S - 34, 3, 16);
    ctx.font = '15px system-ui'; ctx.textAlign = 'left'; ctx.fillText(nice >= 1000 ? `${nice / 1000} km` : `${nice} m`, 30, S - 38);
    ctx.textAlign = 'right'; ctx.fillStyle = '#0b1020cc'; ctx.fillRect(S - 190, S - 40, 176, 26); ctx.fillStyle = '#cbd5e1'; ctx.font = '14px system-ui'; ctx.fillText(`×${MAP.zoom.toFixed(1)} · ${Math.round(me.x)}, ${Math.round(me.z)}${MAP.follow ? ' · suivi' : ''}`, S - 22, S - 21);
    ctx.restore();
  }
}
const text = (id, v) => { const el = $(id); if (el.textContent !== v) el.textContent = v; };
const RUES_X = ['Rue des Pêcheurs', 'Rue du Marché', 'Rue de la Paix', 'Rue des Lilas', 'Avenue de la République', 'Rue Victor-Hugo', 'Rue des Écoles', 'Rue du Port', 'Rue Talco'];
const RUES_Z = ['Boulevard Maritime', 'Rue de la Gare', 'Rue des Arts', 'Rue Pasteur', 'Boulevard Talco', 'Rue Gambetta', 'Rue du Phare', 'Rue des Palmiers', 'Quai du Port'];
function placeName(p) {
  let zone;
  if (p.z > 345) zone = p.x > 240 ? 'Port' : p.x > -175 && p.x < -85 ? 'Fête foraine' : 'Plage';
  else if (p.x < -338 && Math.abs(p.z + 70) < 60) zone = 'Stade';
  else if (Math.abs(p.x) > 340 || Math.abs(p.z) > 340) zone = 'Périphérie';
  else if (Math.abs(p.x) < 280 && Math.abs(p.z) < 280) zone = Math.hypot(p.x, p.z) < 130 ? 'Centre-ville' : 'Quartiers';
  else zone = 'Route de ceinture';
  let rue = zone === 'Route de ceinture' ? 'Route de ceinture' : '';
  if (Math.abs(p.x) < 285 && Math.abs(p.z) < 285) {
    const i = Math.round(p.x / CELL), k = Math.round(p.z / CELL);
    if (Math.abs(p.x - node(i)) < 8) rue = RUES_X[i + HALF]; else if (Math.abs(p.z - node(k)) < 8) rue = RUES_Z[k + HALF];
  }
  return rue && rue !== zone ? `${zone} · ${rue}` : zone;
}
function promptText() {
  if (G.mode !== 'play') return '';
  const hp = v15.prompt() || ex.prompt(); if (hp) return hp;
  if (vehicle) return Math.abs(vehicle.speed) < 3 && vehicle.y < .1 ? 'E · Descendre' : '';
  const c = [myCar, G.loot, ...traffic, ...police, ...v15.parked].find(c => c && dist(c, player) < 4.5);
  return c ? (c === myCar ? 'E · Monter dans la voiture' : 'E · Voler la voiture') : '';
}
function updateHud() {
  text('place', placeName(vehicle || player)); text('prompt', promptText());
  text('keys', vehicle ? 'ZQSD / flèches : conduire · Espace : frein à main · Maj : nitro · X : tirer · B : bombe · E : descendre · C : caméra · H : klaxon · N : radio · M : carte · R : replacer'
    : 'ZQSD / flèches : marcher · Espace : sauter · Maj : courir · X ou clic : tirer · E : monter / voler une voiture · T : héros · C : caméra · M : carte');
  const me = vehicle || player;
  text('money', `${save.money} $`);
  $('stars').classList.toggle('hot', G.wanted > 0 && G.hidden < 1);
  text('stars', G.wanted ? '★'.repeat(G.wanted) + '☆'.repeat(5 - G.wanted) : '');
  if (G.level !== null) {
    const s = G.L.steps[Math.min(G.step, G.L.steps.length - 1)];
    text('objective', s.text); text('info', G.info || '');
    text('timer', `⏱ ${Math.floor(G.left / 60)}:${String(Math.floor(G.left % 60)).padStart(2, '0')}`);
  } else if (v15.job) { text('objective', v15.job.title); text('info', v15.job.info || ''); text('timer', `🕒 ${String(Math.floor(world.time)).padStart(2, '0')}h`);
  } else { text('objective', 'Mode libre'); text('info', `${tokens.length} jetons restants`); text('timer', `🕒 ${String(Math.floor(world.time)).padStart(2, '0')}h`); }
  document.body.classList.toggle('driving', !!vehicle);
  document.body.classList.toggle('arrows', save.arrows);
  if (vehicle) {
    text('speed', String(Math.round(Math.abs(vehicle.speed) * 3.6)));
    text('gear', vehicle.speed < -.5 ? 'R' : Math.abs(vehicle.speed) < .5 ? 'N' : String(vehicle.gear));
    $('nitro').style.width = vehicle.nitro + '%'; $('health').style.width = vehicle.health + '%';
    $('rpm').style.width = Math.min(100, vehicle.rpm * 100) + '%';
  }
  $('hp').style.width = G.hp + '%'; $('hurt').style.opacity = Math.min(1, crime.hurt * 1.6 + (G.hp < 35 ? .25 : 0));
  $('bust').style.width = Math.min(100, G.busted / 2.5 * 100) + '%';
  // Itinéraire affiché sur la carte (remplace l'ancienne flèche jaune)
  const tgt = G.level === null ? (G.waypoint || G.goal) : (G.goal || G.waypoint);
  if (G.waypoint && dist(G.waypoint, me) < 18) { G.waypoint = null; toast('📍 Arrivé à destination'); }
  const now = performance.now();
  if (now - (G.routeAt || 0) > 500) { G.routeAt = now; G.route = tgt && G.mode === 'play' && dist(tgt, me) > 8 ? planRoute(me, tgt) : null; G.routeLen = G.route ? routeLength(G.route) : 0; }
}

/* ---------- Sons d'ambiance : trains et engins (v39) ---------- */
const trainAt = (t, f) => t.ln.alongX ? Math.hypot(f.x - t.pos, f.z - t.ln.c) : Math.hypot(f.x - t.ln.c, f.z - t.pos);
function trainDistance() { const f = vehicle || player; let best = 999; for (const t of world.trains || []) if (t.on) best = Math.min(best, trainAt(t, f)); return best; }
function updateTrainSound(dt) {
  const f = vehicle || player;
  for (const t of world.trains || []) { t.horn = (t.horn || 0) - dt; if (t.on && t.horn <= 0) { const d = trainAt(t, f); if (d < 240) { sound.trainHorn(d); t.horn = 11; } } }
}
const craftKind = () => ex.flying ? 'heli' : (v15.craft?.kind ?? null);
function craftSpeed() { const c = v15.craft; if (!c) return .45; return Math.min(1, Math.abs(c.speed || 0) / (c.kind === 'plane' ? 82 : c.kind === 'heli' ? 40 : 30)); }

/* ---------- Boucle ---------- */
function step(dt) {
  const ctl = readInput(!!vehicle), p = ctl.pressed;
  if (p.has('pause')) return pause();
  if (p.has('use')) { toggleVehicle(); skids.lift(); }
  if (p.has('switch')) switchHero();
  if (p.has('bomb')) ex.bomb(vehicle || player);
  if (p.has('cam')) G.cam = (G.cam + 1) % COUNT_CAMS;
  if (p.has('map')) openBigMap(!G.bigMap);
  if (p.has('radio')) nextRadio();
  if (p.has('horn')) { sound.horn(); for (const w of walkers) if (dist(w, vehicle || player) < 9) w.update(0, { x: (vehicle || player).x, z: (vehicle || player).z, speed: 10 }); }
  if (p.has('reset') && vehicle) {
    const i = Math.max(-HALF, Math.min(HALF, Math.round(vehicle.x / CELL)));
    Object.assign(vehicle, { x: node(i) + 3.5, vx: 0, vz: 0, cap: Math.cos(vehicle.cap) >= 0 ? 0 : Math.PI });
  }
  G.crashCool -= dt; G.wallHits = Math.max(0, (G.wallHits || 0) - dt * .5); ex.update(dt); v15.update(dt, ctl);
  if (G.wreck > 0) { G.wreck -= dt; particles.emit(wreck.position.x, .9, wreck.position.z, Math.random() < .5 ? 0xff7a1a : 0x222222, 1, 1.5, .4, .8); if (G.wreck <= 0) wreck.visible = false; }
  if (vehicle) {
    const countdown = G.rival && G.countdown > 0;
    if (!countdown) {
      let hit = 0;
      ctl.assist = save.assist;
      for (let i = 0; i < 3; i++) hit = Math.max(hit, vehicle.drive(dt / 3, ctl, world));
      if (hit > 6 && G.crashCool <= 0) { impactFx(hit); vehicle.damage(hit); G.crashCool = .6; if (v15.impact()) { blowCar(); return; } }
    }
    carContacts();
    vehicle.nitro = Math.min(100, vehicle.nitro + dt * 4);
    if (vehicle.shifted) { vehicle.shifted = false; if (ctl.y > .5) sound.shift(); }
    const fx = Math.sin(vehicle.cap), fz = Math.cos(vehicle.cap);
    const back = vehicle.spec.l * .31, half = vehicle.spec.w / 2 - .15;
    if (vehicle.drift) [-1, 1].forEach((s, i) => {
      const wx = vehicle.x - fx * back - fz * s * half, wz = vehicle.z - fz * back + fx * s * half;
      skids.add(i, wx, wz);
      if (Math.random() < dt * 30) particles.emit(wx, .35, wz, world.rain ? 0x9fb4c8 : 0xd8d8dc);
    }); else skids.lift();
    if (vehicle.boosting) { if (!G.boostOn) sound.nitro(); G.boostOn = true; particles.emit(vehicle.x - fx * 2.5, .55, vehicle.z - fz * 2.5, 0x38bdf8, 2, .5, 0, .4); } else G.boostOn = false;
    if (vehicle.health < 40 && Math.random() < dt * (45 - vehicle.health)) particles.emit(vehicle.x + fx * 1.6, 1.2, vehicle.z + fz * 1.6, vehicle.health < 15 ? 0x151515 : 0x77777c, 1, .5, -.6);
    if (vehicle.health <= 0) { blowCar(30); return; }
    vehicle.sync(dt); vehicle.head.emissiveIntensity = world.night ? 3 : .35; vehicle.group.visible = true;
  } else { G.boostOn = false; skids.lift(); walk(dt, ctl); v15.post(dt); myCar.sync(dt); myCar.group.visible = !(G.wreck > 0); }
  if (G.level === null) { const o = heroes[1 - hero]; o.group.visible = true; o.animate(dt, 0); }
  updateTraffic(dt); updatePolice(dt); updateStyle(dt); updateTrainSound(dt);
  if (vehicle) { crime.hitWalkers(vehicle); crime.hitCops(vehicle); }
  if (ctl.fire) crime.fire();
  if (world.trainHit((vehicle || player).x, (vehicle || player).z, vehicle ? 2.2 : .6)) { if (vehicle) { blowCar(60); return; } crime.damagePlayer(100); }
  crime.update(dt); if (G.hp <= 0) return die();
  if (stunts.update(dt, vehicle, vehicle || player)) { sound.thud(); G.shake = Math.max(G.shake, .12); }
  if (G.mode !== 'play') return;
  for (const w of walkers) {
    w.group.visible = dist(w, vehicle || player) < (LOW ? 60 : 110);
    if (!w.update(dt, vehicle)) continue;
    sound.yelp();
  }
  updateMission(dt);
}
const clock = new THREE.Clock();
let mapTimer = 0;
renderer.setAnimationLoop(() => {
  try { frame(); } catch (err) { console.error('frame', err); G.errs = (G.errs || 0) + 1; if (G.errs > 30) { G.errs = 0; try { forceExit(); G.mode === 'play' && pause(); } catch {} } }
  try { if (fancy) composer.render(); else renderer.render(scene, camera); } catch (err) { console.error('render', err); }
});
function frame() {
  G.clockTick = (G.clockTick || 0) + 1;
  const raw = clock.getDelta(), dt = Math.min(raw, .066), playing = G.mode === 'play';
  if (playing) adapt(raw);
  if (playing) step(dt);
  else if (G.mode === 'menu') for (const w of walkers) w.update(dt);
  else if (G.mode === 'pause' && readInput(false).pressed.has('pause')) resume();
  const focus = G.mode === 'menu' ? { x: 0, z: 0 } : (vehicle || player);
  if (G.mode !== 'pause') { world.update(dt, focus); if (world.thunderPulse) sound.thunder(); visualUpgrade.update(dt); particles.update(dt); beacon.rotation.y += dt; ring.scale.setScalar(1 + Math.sin(performance.now() / 200) * .08); }
  updateCamera(dt);
  Car.lodX = camera.position.x; Car.lodZ = camera.position.z;
  if (G.mode !== 'menu') { updateHud(); if ((mapTimer -= dt) <= 0) { drawMap(); mapTimer = LOW ? .12 : .05; } }
  const speed = Math.abs(vehicle?.speed || 0);
  sound.update({ rpm: vehicle?.rpm ?? 0, driving: !!vehicle, skid: vehicle?.drift && speed > 5, sirenDist: G.wanted ? (G.sirenDist ?? 999) : 999, rain: world.rain, storm: world.weather === 'storm', paused: G.mode !== 'play', craft: craftKind(), craftSpeed: craftSpeed(), trainDist: trainDistance() });
  syncTrack(); beamMat.opacity = (world.nightLevel || 0) * .5;
  grade.uniforms.speed.value = Math.min(1.5, Math.max(0, (Math.abs(vehicle?.speed || 0) - 25) / 40)) * (vehicle?.boosting ? 1.4 : 1);
  grade.uniforms.night.value = world.nightLevel || 0; grade.uniforms.time.value = (performance.now() % 100000) / 1000;
  bloom.strength = (ULTRA ? .19 : .11) + (world.nightLevel || 0) * (ULTRA ? .42 : .3);
  bloom.radius = ULTRA ? .62 : .5;
  bloom.threshold = (ULTRA ? .82 : .9) - (world.nightLevel || 0) * .1;
}

/* ---------- Menus ---------- */
function show(id) {
  for (const s of document.querySelectorAll('.screen')) s.hidden = s.id !== id;
  document.body.classList.toggle('playing', id === null);
}
function menu() { ex.reset(); clearActors(); skids.clear(); heroes.forEach(h => h.group.visible = false); if (G.client) { G.client.group.removeFromParent(); G.client = null; } G.mode = 'menu'; G.wanted = 0; world.setWeather('clear'); world.time = 18.4; show('menu'); $('wallet').textContent = save.money; }
function pause() { if (G.mode !== 'play') return; G.mode = 'pause'; release(); show('pause'); }
function resume() { G.mode = 'play'; release(); show(null); sound.init(); }
function levels() {
  $('levelList').replaceChildren(...LEVELS.map((L, i) => {
    const b = document.createElement('button'); b.className = 'card'; b.disabled = i >= save.unlocked && !L.open;
    const n = save.stars[i] || 0;
    b.innerHTML = `<b>${i + 1}. ${L.nom}</b><small>${L.open ? '🔫 Crime · ' : ''}${HEROES[L.hero].nom}</small><span>${b.disabled ? '🔒 Termine le niveau précédent' : L.desc}</span><em>${'★'.repeat(n)}${'☆'.repeat(3 - n)} · ${L.reward} $</em>`;
    b.onclick = () => start(i); return b;
  }));
  show('levels');
}
function garage() {
  $('wallet2').textContent = save.money;
  $('carList').replaceChildren(...Object.entries(MODELS).filter(([, m]) => m.prix !== undefined).map(([id, m]) => {
    const b = document.createElement('button'); b.className = 'card';
    const owned = save.cars.includes(id);
    b.disabled = !owned && save.money < m.prix; b.classList.toggle('sel', save.car === id);
    b.innerHTML = `<b style="color:#${m.color.toString(16).padStart(6, '0')}">● ${m.nom}</b><span>Vitesse ${Math.round(m.max * 3.6)} km/h · Accélération ${m.acc}</span><em>${save.car === id ? '✔ Sélectionnée' : owned ? 'Choisir' : m.prix + ' $'}</em>`;
    b.onclick = () => { if (!owned) { save.money -= m.prix; save.cars.push(id); sound.init(); sound.coin(); } save.car = id; persist(); garage(); };
    return b;
  }));
  show('garage');
}
$('btnPlay').onclick = levels;
$('dialog').onclick = nextLine;
addEventListener('keydown', e => { if (G.mode === 'talk' && !e.repeat && ['Enter', 'Space', 'KeyE'].includes(e.code)) { e.preventDefault(); nextLine(); } });
$('btnFree').onclick = () => start(null);
$('btnGarage').onclick = garage;
$('btnOptions').onclick = () => show('options');
for (const b of document.querySelectorAll('[data-back]')) b.onclick = menu;
$('resume').onclick = resume; $('restart').onclick = $('retry').onclick = () => start(G.level);
$('next').onclick = () => start(G.level + 1);
for (const id of ['music', 'fx']) { $(id).value = save[id]; $(id).oninput = e => { sound.init(); save[id] = sound.vol[id] = +e.target.value; sound.setVolumes(); persist(); }; }
$('quality').value = choice; $('quality').onchange = e => setQuality(e.target.value);
$('erase').onclick = () => { if (confirm('Effacer toute la progression ?')) { save = { ...DEFAULT }; persist(); location.reload(); } };
$('full').onclick = () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => {}); };
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); sound.ctx?.suspend(); } else sound.ctx?.resume(); });
let installEvent;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvent = e; $('install').hidden = false; });
$('install').onclick = async () => { await installEvent?.prompt(); $('install').hidden = true; };
if ('serviceWorker' in navigator) {
  // Quand une nouvelle version prend la main, la page se recharge (jamais en pleine partie)
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && G.mode === 'menu') location.reload(); });
  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then(r => r.update()).catch(() => {});
}

for (const id of ['assist', 'arrows', 'autoGas']) {
  $(id).checked = save[id];
  $(id).onchange = e => { save[id] = e.target.checked; settings.autoGas = save.autoGas; persist(); };
}
settings.autoGas = save.autoGas; settings.touch = matchMedia('(pointer: coarse)').matches;
initInput(); applyQuality(); menu();
$('loading').remove();
// Accès pour les tests automatiques
$('ver').textContent = 'Version ' + VERSION;
function toggleCheat(name) {
  const on = v15.cheat[name] = !v15.cheat[name]; toast(on ? '✔' : '✖');
  if (name === 'police' && on) { G.wanted = 0; G.busted = 0; while (police.length) police.pop().remove(); crime.reset(); }
  if (name === 'god' && on) { G.hp = 100; if (vehicle) vehicle.health = 100; }
}
armDiag({ toggleCheat, get world() { return world; }, renderer, G, v15, walkers, traffic, police, scene, save, MODELS, openBigMap, PLAYLIST, carTrack, sound, get player() { return player; } });
window.__game = { v15, walkers, crime, world, scene, camera, renderer, G, start, nextLine, traffic, get player() { return player; }, police, get vehicle() { return vehicle; }, get car() { return myCar; }, toggleVehicle, LEVELS };
