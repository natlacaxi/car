// Boucle de jeu, règles, caméra et interface
import * as THREE from '../vendor/three.module.js';
import { World, rnd, LIMIT, HALF, CELL, node } from './world.js';
import { Car, MODELS, Person, Walker, Route, Particles, turnTo } from './entities.js';
import { Sound } from './audio.js';
import { LEVELS } from './missions.js';
import { initInput, readInput, release } from './input.js';

const $ = id => document.getElementById(id);
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/* ---------- Sauvegarde ---------- */
const DEFAULT = { money: 0, unlocked: 1, stars: [], cars: ['citadine'], car: 'citadine', music: .5, fx: .8, hq: true };
let save = { ...DEFAULT };
try { save = { ...DEFAULT, ...JSON.parse(localStorage.getItem('talco-city') || '{}') }; } catch {}
const persist = () => { try { localStorage.setItem('talco-city', JSON.stringify(save)); } catch {} };

/* ---------- Scène ---------- */
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(65, 1, .3, 900);
function applyQuality() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, save.hq ? 1.75 : 1));
  renderer.shadowMap.enabled = save.hq;
  scene.traverse(o => { if (o.material) o.material.needsUpdate = true; });
  resize();
}
function resize() { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); }
addEventListener('resize', resize);

const world = new World(scene);
const particles = new Particles(scene);
const sound = new Sound(); sound.vol = { music: save.music, fx: save.fx };
const player = new Person(scene, 0x0ea5e9);
let myCar = null, vehicle = null;
const traffic = [], police = [];
const walkers = Array.from({ length: 55 }, (_, i) => new Walker(scene, world.blocks[(i * 7) % world.blocks.length]));
function spawnTraffic() {
  const types = ['citadine', 'taxi', 'pickup', 'sport', 'citadine'], colors = [0x3b82f6, 0xef4444, 0xe5e7eb, 0x111827, 0x14b8a6, 0xf97316];
  while (traffic.length < 26) {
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
const arrow = new THREE.Mesh(new THREE.ConeGeometry(.45, 1.4, 4).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xfacc15, depthTest: false }));
arrow.renderOrder = 10; scene.add(arrow);
const tokenGeo = new THREE.CylinderGeometry(.9, .9, .22, 20).rotateX(Math.PI / 2);
const tokenMat = new THREE.MeshStandardMaterial({ color: 0xffd23f, emissive: 0x9a6a00, metalness: .7, roughness: .25 });
let tokens = [];
const makeToken = p => { const m = new THREE.Mesh(tokenGeo, tokenMat); m.position.set(p.x, 1.4, p.z); scene.add(m); return m; };

/* ---------- État de partie ---------- */
const G = { mode: 'menu', level: null, wanted: 0, hidden: 0, busted: 0, cam: 0, snapCam: true, stepTime: 0, shake: 0, bigMap: false, crashCool: 0 };

function setWanted(n) {
  n = Math.max(0, Math.min(5, n));
  if (n > G.wanted) { sound.alert(); toast('🚨 Recherché'); G.hidden = 0; }
  G.wanted = n;
}
let toastTimer;
function toast(text) { const t = $('toast'); t.textContent = text; t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2200); }

function clearActors() {
  for (const c of [...traffic, ...police]) c.remove();
  traffic.length = police.length = 0;
  myCar?.remove(); myCar = vehicle = null;
  clearMissionObjects();
}
function clearMissionObjects() {
  for (const t of tokens) t.removeFromParent();
  tokens = []; beacon.visible = false;
  G.rival?.remove(); G.rival = null; G.target?.remove(); G.target = null;
}

function start(index) {
  clearActors(); release();
  const L = index === null ? null : LEVELS[index];
  Object.assign(G, { mode: 'play', level: index, L, wanted: 0, hidden: 0, busted: 0, step: 0, left: L?.time ?? 0, elapsed: 0, snapCam: true, bigMap: false });
  const spawn = L?.spawn ?? { x: 12, z: 24 };
  Object.assign(player, { x: spawn.x, z: spawn.z, y: 0, vy: 0, cap: Math.PI });
  const model = L?.car ?? save.car;
  myCar = new Car(scene, model, 3.5, 24, 0); myCar.nitro = 100;
  if (L?.inCar) { vehicle = myCar; player.group.visible = false; }
  else player.group.visible = true;
  world.time = L?.heure ?? 9; world.rain = !!L?.rain;
  spawnTraffic();
  if (L) beginStep();
  else {
    G.freeTokens = 0;
    for (let i = 0; i < 20; i++) tokens.push(makeToken({ x: node(Math.floor(rnd() * 9) - HALF), z: node(Math.floor(rnd() * 8) - HALF) + 12 + rnd() * 40 }));
    toast('Mode libre : explore la ville et ramasse les jetons');
  }
  show(null); sound.init();
}

function beginStep() {
  clearMissionObjects();
  const s = G.L.steps[G.step];
  G.stepTime = 0; G.point = 0;
  if (s.type === 'collect') tokens = s.points.map(makeToken);
  if (s.type === 'escape') { setWanted(s.stars); spawnPolice(2); }
  if (s.type === 'race') {
    G.rival = new Car(scene, 'bolide', -3.5, 24, 0); G.rivalPath = [...s.points]; G.countdown = 3.5;
  }
  if (s.type === 'follow') {
    const route = new Route(0, 0, 0); route.start = { x: -3.5, z: 40 };
    G.target = new Car(scene, 'sport', route.start.x, route.start.z, 0, 0x0b0b0f); G.target.route = route; G.lost = 0; G.followed = 0;
  }
  if (s.passenger || s.text.includes('Client')) { const p = s.points[0]; G.client = s.passenger ? new Person(scene, 0xf472b6) : null; if (G.client) Object.assign(G.client, { x: p.x + 5, z: p.z + 5 }); }
  toast(s.text);
}
function nextStep() {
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
  for (const c of police) c.remove(); police.length = 0; G.wanted = 0; G.busted = 0;
  toast(`Arrêté ! Amende : ${fine} $`);
  if (vehicle) { vehicle.vx = vehicle.vz = 0; }
}

/* ---------- Joueur ---------- */
function toggleVehicle() {
  if (vehicle) {
    if (Math.abs(vehicle.speed) > 6) return toast('Ralentis pour descendre');
    const c = vehicle;
    for (const side of [1, -1]) {
      const p = { x: c.x + Math.cos(c.cap) * side * 2.4, z: c.z - Math.sin(c.cap) * side * 2.4 };
      const free = !world.collide(p, .5);
      if (free || side === -1) { player.x = p.x; player.z = p.z; break; }
    }
    c.vx = c.vz = c.speed = 0; c.braking = false; player.cap = c.cap; player.group.visible = true; vehicle = null;
  } else {
    const near = [myCar, ...traffic, ...police].filter(c => c && dist(c, player) < 4.5).sort((a, b) => dist(a, player) - dist(b, player))[0];
    if (!near) return toast('Approche-toi d’une voiture');
    if (near !== myCar) {
      for (const list of [traffic, police]) { const i = list.indexOf(near); if (i >= 0) list.splice(i, 1); }
      // L'ancienne voiture reste garée, l'empruntée devient celle du joueur
      myCar.speed = 0; myCar.siren = false; myCar.route = new Route(); myCar.pace = myCar.v = 10;
      Object.assign(myCar, { x: myCar.route.start.x, z: myCar.route.start.z }); traffic.push(myCar);
      near.nitro = 100; near.siren = false; near.vx = near.vz = 0; myCar = near;
      setWanted(Math.max(G.wanted, near.type === 'police' ? 3 : 1));
    }
    vehicle = near; player.group.visible = false;
  }
  sound.door(); G.snapCam = false;
}
function walk(dt, ctl) {
  const run = ctl.boost || Math.hypot(ctl.x, ctl.y) > .95;
  player.cap -= ctl.x * 3 * dt;
  const v = ctl.y * (run ? 9 : 4.5);
  const px = player.x, pz = player.z;
  player.x += Math.sin(player.cap) * v * dt; player.z += Math.cos(player.cap) * v * dt;
  world.collide(player, .5);
  for (const c of [myCar, ...traffic, ...police]) {
    const d = dist(c, player);
    if (d < 1.7 && d > .01) { player.x = c.x + (player.x - c.x) / d * 1.7; player.z = c.z + (player.z - c.z) / d * 1.7; }
  }
  if (ctl.pressed.has('jump') && player.y <= 0) { player.vy = 7; sound.jump(); }
  player.vy -= 20 * dt; player.y = Math.max(0, player.y + player.vy * dt);
  const moved = Math.hypot(player.x - px, player.z - pz) / dt, before = player.phase;
  player.animate(dt, moved * 1.4);
  if (player.y === 0 && moved > 1 && Math.floor(before / Math.PI) !== Math.floor(player.phase / Math.PI)) sound.footstep();
}

/* ---------- Trafic et police ---------- */
function updateTraffic(dt) {
  const me = vehicle || player;
  for (const c of traffic) {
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
    c.v += ((wait ? 0 : c.pace) - c.v) * Math.min(1, (wait ? 8 : 1.5) * dt);
    c.braking = wait;
    c.route.follow(c, c.v, dt);
    c.sync(dt); c.head.emissiveIntensity = world.night ? 2.5 : .3;
  }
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
      if (c.chasing) { // retour sur la grille au carrefour le plus proche
        c.chasing = false;
        const i = Math.max(-HALF, Math.min(HALF, Math.round(c.x / CELL))), k = Math.max(-HALF, Math.min(HALF, Math.round(c.z / CELL)));
        const onV = Math.abs(c.x - node(i)) < 8, dir = onV ? (me.z > c.z ? 0 : 2) : (me.x > c.x ? 1 : 3);
        const back = [i - (dir === 1 ? 1 : dir === 3 ? -1 : 0), k - (dir === 0 ? 1 : dir === 2 ? -1 : 0)].map(v => Math.max(-HALF, Math.min(HALF, v)));
        c.route = new Route(back[0], back[1], dir);
        const toNode = { x: node(i), z: node(k) };
        if (!onV && Math.abs(c.z - node(k)) >= 8) { c.x = toNode.x; c.z = toNode.z; }
        c.route.queue = [toNode]; c.route.i = i; c.route.k = k; c.route.d = dir;
      }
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

function carContacts() {
  if (!vehicle) return;
  for (const c of [...traffic, ...police, G.rival, G.target]) {
    if (!c) continue;
    const dx = vehicle.x - c.x, dz = vehicle.z - c.z, d = Math.hypot(dx, dz);
    if (d >= 3 || d < .01) continue;
    const nx = dx / d, nz = dz / d, v = vehicle.vx * nx + vehicle.vz * nz;
    vehicle.x = c.x + nx * 3; vehicle.z = c.z + nz * 3;
    if (v < 0) { vehicle.vx -= 1.4 * v * nx; vehicle.vz -= 1.4 * v * nz; }
    if (-v > 8 && G.crashCool <= 0) {
      impactFx(-v); G.crashCool = 1.2;
      if (G.level === null || police.includes(c)) setWanted(Math.max(G.wanted + (police.includes(c) ? 1 : 0), 1));
    }
  }
}
function impactFx(force) {
  sound.crash(force); G.shake = Math.min(1, force / 25);
  particles.emit(vehicle.x, 1, vehicle.z, 0xffc24a, 14, 10, 1);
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
    const there = dist(me, p) < 5.5 && (!s.car || vehicle);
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
    G.info = `${s.points.length - tokens.length}/${s.points.length}`;
    if (!tokens.length) return nextStep();
    const t = tokens.map(t => t.position).sort((a, b) => dist(a, me) - dist(b, me))[0]; G.goal = t;
  } else if (s.type === 'follow') {
    const c = G.target, d = dist(c, me);
    c.route.follow(c, G.stepTime < 3 ? 0 : 13, dt); c.sync(dt); G.goal = c;
    const ok = d > 9 && d < 56;
    if (G.stepTime > 5) { if (ok) { G.followed += dt; G.lost = Math.max(0, G.lost - dt); } else G.lost += dt; }
    G.info = `${Math.floor(G.followed)}/${s.duration} s · ${Math.round(d)} m` + (ok ? '' : d <= 9 ? ' · Trop près !' : ' · Trop loin !');
    if (G.lost > 7) return finish(false, d <= 9 ? 'Tu as été repéré.' : 'Tu as perdu la cible.');
    if (G.followed >= s.duration) return nextStep();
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
  const me = vehicle || player, fx = Math.sin(me.cap), fz = Math.cos(me.cap);
  const portrait = camera.aspect < 1 ? 1.25 : 1;
  const [back, up] = (vehicle ? [[10, 4.6], [17, 10], [.1, 55]] : [[7, 4], [12, 8], [.1, 38]])[G.cam];
  want.set(me.x - fx * back * portrait, up * portrait, me.z - fz * back * portrait);
  // La caméra se rapproche si un immeuble cache le joueur
  if (G.cam < 2) for (let t = .2; t <= 1; t += .1) {
    if (world.blocked(me.x + (want.x - me.x) * t, me.z + (want.z - me.z) * t)) {
      const k = Math.max(.15, t - .15); want.x = me.x + (want.x - me.x) * k; want.z = me.z + (want.z - me.z) * k; want.y += (1 - k) * 4; break;
    }
  }
  look.set(me.x + fx * 4, 1.4, me.z + fz * 4);
  if (G.snapCam) { camera.position.copy(want); G.snapCam = false; }
  else camera.position.lerp(want, 1 - Math.exp(-6 * dt));
  if (G.shake > 0) { G.shake = Math.max(0, G.shake - dt * 2.5); camera.position.x += (Math.random() - .5) * G.shake; camera.position.y += (Math.random() - .5) * G.shake; }
  camera.lookAt(look);
  const fov = 65 + (vehicle ? Math.min(Math.abs(vehicle.speed), 60) * .3 : 0);
  if (Math.abs(camera.fov - fov) > .1) { camera.fov = fov; camera.updateProjectionMatrix(); }
}
const ctx = $('map').getContext('2d');
function drawMap() {
  const me = vehicle || player, big = G.bigMap, S = 300, scale = big ? S / (LIMIT * 2 + 20) : 1.5;
  ctx.fillStyle = '#14532d'; ctx.fillRect(0, 0, S, S);
  ctx.save(); ctx.translate(S / 2, S / 2); ctx.scale(scale, scale);
  if (!big) { ctx.rotate(me.cap - Math.PI); ctx.translate(-me.x, -me.z); }
  const R = HALF * CELL;
  ctx.fillStyle = '#334155'; ctx.fillRect(-R - 7, -R - 7, R * 2 + 14, R * 2 + 14);
  ctx.fillStyle = '#64748b';
  for (const b of world.blocks) ctx.fillRect(b.x - 25, b.z - 25, 50, 50);
  const dot = (p, color, r) => { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(p.x, p.z, r / scale, 0, 7); ctx.fill(); };
  for (const t of tokens) dot(t.position, '#fde047', 4);
  for (const c of police) dot(c, Math.floor(performance.now() / 200) % 2 ? '#ef4444' : '#3b82f6', 6);
  if (myCar && !vehicle) dot(myCar, '#22c55e', 6);
  if (G.rival) dot(G.rival, '#a855f7', 7);
  if (G.goal) {
    let p = G.goal;
    if (!big) { const d = dist(p, me), max = 85; if (d > max) p = { x: me.x + (p.x - me.x) / d * max, z: me.z + (p.z - me.z) / d * max }; }
    dot(p, '#facc15', 9);
  }
  ctx.translate(me.x, me.z); ctx.rotate(-me.cap); ctx.scale(1 / scale, 1 / scale);
  ctx.fillStyle = '#fff'; ctx.strokeStyle = '#000'; ctx.beginPath(); ctx.moveTo(0, 12); ctx.lineTo(-8, -9); ctx.lineTo(8, -9); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
}
const text = (id, v) => { const el = $(id); if (el.textContent !== v) el.textContent = v; };
function updateHud() {
  const me = vehicle || player;
  text('money', `${save.money} $`);
  text('stars', G.wanted ? '★'.repeat(G.wanted) + '☆'.repeat(5 - G.wanted) : '');
  if (G.level !== null) {
    const s = G.L.steps[Math.min(G.step, G.L.steps.length - 1)];
    text('objective', s.text); text('info', G.info || '');
    text('timer', `⏱ ${Math.floor(G.left / 60)}:${String(Math.floor(G.left % 60)).padStart(2, '0')}`);
  } else { text('objective', 'Mode libre'); text('info', `${tokens.length} jetons restants`); text('timer', `🕒 ${String(Math.floor(world.time)).padStart(2, '0')}h`); }
  document.body.classList.toggle('driving', !!vehicle);
  if (vehicle) { text('speed', String(Math.round(Math.abs(vehicle.speed) * 3.6))); $('nitro').style.width = (vehicle.nitro ?? 0) + '%'; }
  $('bust').style.width = Math.min(100, G.busted / 2.5 * 100) + '%';
  arrow.visible = !!G.goal && dist(G.goal, me) > 8 && G.mode === 'play';
  if (arrow.visible) {
    arrow.position.set(me.x, vehicle ? 3.6 : 3.3, me.z);
    arrow.rotation.y = Math.atan2(G.goal.x - me.x, G.goal.z - me.z);
  }
}

/* ---------- Boucle ---------- */
function step(dt) {
  const ctl = readInput(!!vehicle), p = ctl.pressed;
  if (p.has('pause')) return pause();
  if (p.has('use')) toggleVehicle();
  if (p.has('cam')) G.cam = (G.cam + 1) % 3;
  if (p.has('map')) { G.bigMap = !G.bigMap; $('map').classList.toggle('big', G.bigMap); }
  if (p.has('radio')) toast('📻 ' + sound.changeRadio());
  if (p.has('horn')) { sound.horn(); for (const w of walkers) if (dist(w, vehicle || player) < 9) w.update(0, { x: (vehicle || player).x, z: (vehicle || player).z, speed: 10 }); }
  if (p.has('reset') && vehicle) {
    const i = Math.max(-HALF, Math.min(HALF, Math.round(vehicle.x / CELL)));
    Object.assign(vehicle, { x: node(i) + 3.5, vx: 0, vz: 0, cap: Math.cos(vehicle.cap) >= 0 ? 0 : Math.PI });
  }
  G.crashCool -= dt;
  if (vehicle) {
    const countdown = G.rival && G.countdown > 0;
    if (!countdown) {
      let hit = 0;
      for (let i = 0; i < 3; i++) hit = Math.max(hit, vehicle.drive(dt / 3, ctl, world));
      if (hit > 6 && G.crashCool <= 0) { impactFx(hit); G.crashCool = .6; }
    }
    carContacts();
    vehicle.nitro = Math.min(100, vehicle.nitro + dt * 5);
    const fx = Math.sin(vehicle.cap), fz = Math.cos(vehicle.cap);
    if (vehicle.drift) for (const s of [-1, 1]) particles.emit(vehicle.x - fx * 1.5 - fz * s, .35, vehicle.z - fz * 1.5 + fx * s, 0xd4d4d8);
    if (ctl.boost && ctl.y > 0 && vehicle.nitro > 1) particles.emit(vehicle.x - fx * 2.5, .6, vehicle.z - fz * 2.5, 0x38bdf8, 2, 1, 0);
    vehicle.sync(dt); vehicle.head.emissiveIntensity = world.night ? 2.5 : .3;
  } else { walk(dt, ctl); myCar.sync(dt); }
  updateTraffic(dt); updatePolice(dt);
  if (G.mode !== 'play') return;
  for (const w of walkers) if (w.update(dt, vehicle)) {
    sound.yelp();
    if (G.level === null && Math.abs(vehicle.speed) > 15) setWanted(Math.max(G.wanted, 1));
  }
  updateMission(dt);
}
const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), .05), playing = G.mode === 'play';
  if (playing) step(dt);
  else if (G.mode === 'menu') for (const w of walkers) w.update(dt);
  else if (G.mode === 'pause' && readInput(false).pressed.has('pause')) resume();
  const focus = G.mode === 'menu' ? { x: 0, z: 0 } : (vehicle || player);
  if (G.mode !== 'pause') { world.update(dt, focus); particles.update(dt); beacon.rotation.y += dt; ring.scale.setScalar(1 + Math.sin(performance.now() / 200) * .08); }
  updateCamera(dt);
  if (G.mode !== 'menu') { updateHud(); drawMap(); }
  const speed = Math.abs(vehicle?.speed || 0), gear = speed % 13;
  sound.update({ rpm: speed < 1 ? .1 : .2 + gear / 13 * .6 + speed / 200, driving: !!vehicle, skid: vehicle?.drift && speed > 5, sirenDist: G.wanted ? (G.sirenDist ?? 999) : 999, rain: world.rain, paused: G.mode !== 'play' });
  renderer.render(scene, camera);
});

/* ---------- Menus ---------- */
function show(id) {
  for (const s of document.querySelectorAll('.screen')) s.hidden = s.id !== id;
  document.body.classList.toggle('playing', id === null);
}
function menu() { clearActors(); if (G.client) { G.client.group.removeFromParent(); G.client = null; } G.mode = 'menu'; G.wanted = 0; player.group.visible = false; arrow.visible = false; world.rain = false; world.time = 18.4; show('menu'); $('wallet').textContent = save.money; }
function pause() { if (G.mode !== 'play') return; G.mode = 'pause'; release(); show('pause'); }
function resume() { G.mode = 'play'; release(); show(null); sound.init(); }
function levels() {
  $('levelList').replaceChildren(...LEVELS.map((L, i) => {
    const b = document.createElement('button'); b.className = 'card'; b.disabled = i >= save.unlocked;
    const n = save.stars[i] || 0;
    b.innerHTML = `<b>${i + 1}. ${L.nom}</b><span>${b.disabled ? '🔒 Termine le niveau précédent' : L.desc}</span><em>${'★'.repeat(n)}${'☆'.repeat(3 - n)} · ${L.reward} $</em>`;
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
$('btnFree').onclick = () => start(null);
$('btnGarage').onclick = garage;
$('btnOptions').onclick = () => show('options');
for (const b of document.querySelectorAll('[data-back]')) b.onclick = menu;
$('resume').onclick = resume; $('restart').onclick = $('retry').onclick = () => start(G.level);
$('next').onclick = () => start(G.level + 1);
for (const id of ['music', 'fx']) { $(id).value = save[id]; $(id).oninput = e => { sound.init(); save[id] = sound.vol[id] = +e.target.value; sound.setVolumes(); persist(); }; }
$('hq').checked = save.hq; $('hq').onchange = e => { save.hq = e.target.checked; persist(); applyQuality(); };
$('erase').onclick = () => { if (confirm('Effacer toute la progression ?')) { save = { ...DEFAULT }; persist(); location.reload(); } };
$('full').onclick = () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => {}); };
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); sound.ctx?.suspend(); } else sound.ctx?.resume(); });
let installEvent;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvent = e; $('install').hidden = false; });
$('install').onclick = async () => { await installEvent?.prompt(); $('install').hidden = true; };
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});

initInput(); applyQuality(); menu();
$('loading').remove();
// Accès pour les tests automatiques
window.__game = { G, start, player, police, get vehicle() { return vehicle; }, get car() { return myCar; }, toggleVehicle, LEVELS };
