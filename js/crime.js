// Le côté « pègre » : pistolet, policiers à pied, passants renversés, conducteurs éjectés, braquages
import * as THREE from 'three';
import { Person } from './entities.js';

const gunMat = new THREE.MeshStandardMaterial({ color: 0x1b1d22, metalness: .7, roughness: .35 });
function attachGun(p) {
  const g = new THREE.Mesh(new THREE.BoxGeometry(.08, .27, .11), gunMat); g.position.set(0, -.58, .02); g.visible = false;
  p.arms[1][1].add(g); p.gun = g;
}
// Bras tendu quand on vise
export function aimPose(p, amount) {
  if (!p.gun) attachGun(p);
  p.gun.visible = amount > 0;
  if (amount <= 0) return;
  const [shoulder, elbow] = p.arms[1];
  shoulder.rotation.x = -1.5 * amount + shoulder.rotation.x * (1 - amount); elbow.rotation.x = -.08 * amount + elbow.rotation.x * (1 - amount); shoulder.rotation.z = 0;
}

export class Cop extends Person {
  constructor(scene, x, z) {
    super(scene, 0x1c3d7a, 0x141c33, { skin: [0xe8b891, 0xc98e62, 0x8a5a3a][Math.floor(Math.random() * 3)], hair: 0x1a1410 });
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(.25, .27, .11, 14), new THREE.MeshStandardMaterial({ color: 0x0f1a33, roughness: .6 }));
    cap.position.set(0, 2.15, 0); this.rig.add(cap);
    const badge = new THREE.Mesh(new THREE.BoxGeometry(.1, .1, .02), new THREE.MeshStandardMaterial({ color: 0xf5c518, metalness: .8, roughness: .3 }));
    badge.position.set(.12, 1.5, .2); this.rig.add(badge);
    Object.assign(this, { x, z, y: .2, hp: 3, cool: 1 + Math.random(), dead: 0, flash: 0 }); attachGun(this);
    this.gun.visible = true;
  }
}

export function createCrime(ctx) {
  const { scene, world, particles, sound, G, getPlayer, getVehicle, police, traffic, walkers, setWanted, toast, save, persist, dist, spawnPoint } = ctx;
  const cops = [], tracers = [], jackers = [];
  const tracerGeo = new THREE.BoxGeometry(.045, .045, 1), tracerMat = new THREE.MeshBasicMaterial({ color: 0xfff0a0 });
  for (let i = 0; i < 8; i++) { const m = new THREE.Mesh(tracerGeo, tracerMat); m.visible = false; scene.add(m); tracers.push({ m, life: 0 }); }
  let cool = 0, spawnCool = 0, streakT = 0, streak = 0, hurtT = 0, jackPool = null;
  const state = { cops, hurt: 0 };

  const tracer = (ax, az, bx, bz, y0 = 1.35, y1 = 1.2) => {
    const t = tracers.find(t => t.life <= 0); if (!t) return;
    const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz) || 1;
    t.m.position.set((ax + bx) / 2, (y0 + y1) / 2, (az + bz) / 2); t.m.scale.z = len; t.m.rotation.y = Math.atan2(dx, dz); t.m.visible = true; t.life = .07;
  };
  const losClear = (a, b) => {
    const d = dist(a, b);
    for (let t = 2; t < d; t += 2.5) if (world.blocked(a.x + (b.x - a.x) * t / d, a.z + (b.z - a.z) * t / d)) return false;
    return true;
  };
  const crimeStar = (n = 1) => {
    if (streakT > 0) streak++; else streak = 1;
    streakT = 25;
    setWanted(Math.max(G.wanted, Math.min(streak >= 3 ? 3 : streak >= 2 ? 2 : 1, 5), n));
  };
  const reward = (cash, label) => { save.money += cash; persist(); toast(`${label} +${cash} $`); };

  function killCop(c) {
    c.dead = 5; c.rig.rotation.x = 0; G.kills.cop++;
    setWanted(Math.min(5, G.wanted + 1)); reward(40, '👮 Policier à terre');
    particles.emit(c.x, 1.2, c.z, 0xffe28a, 8, 5, .4);
  }
  function explode(car) {
    particles.emit(car.x, 1, car.z, 0xff9b2f, 16, 12, -.4, 1.6); particles.emit(car.x, 1.6, car.z, 0x222222, 12, 6, -.6, 1.8);
    sound.crash(30); G.shake = Math.max(G.shake, .7); G.kills.car++;
    const i = police.indexOf(car); if (i >= 0) police.splice(i, 1);
    car.remove(); setWanted(Math.min(5, G.wanted + 1));
  }

  // Tir : touche le plus proche dans l'axe du joueur (avec une aide à la visée)
  function fire() {
    const v = getVehicle(), pl = getPlayer();
    if (cool > 0 || G.mode !== 'play') return false;
    const p = v ? { x: v.x + Math.sin(v.cap) * 2.2, z: v.z + Math.cos(v.cap) * 2.2, y: 0, cap: v.cap } : pl;
    cool = save.gun2 ? .12 : .24; sound.shot(); pl.aim = 1.1;
    let dx = Math.sin(p.cap), dz = Math.cos(p.cap);
    if (v) {   // aide à la visée : on vise la cible la plus proche dans un cône devant la voiture
      let bt = null, bs = 1e9;
      const consider = o => { const rx = o.x - p.x, rz = o.z - p.z, d = Math.hypot(rx, rz); if (d < 4 || d > 55) return; const ang = Math.abs(Math.atan2(rx * dz - rz * dx, rx * dx + rz * dz)); if (ang < .7 && d * ang < bs) { bs = d * ang; bt = o; } };
      for (const w of walkers) if (!(w.down > 0) && w.group.visible) consider(w);
      for (const c of cops) if (!c.dead) consider(c);
      for (const c of police) if (c !== v) consider(c);
      if (bt) { const d = Math.hypot(bt.x - p.x, bt.z - p.z); dx = (bt.x - p.x) / d; dz = (bt.z - p.z) / d; }
    }
    let best = null, bestT = 60;
    const test = (o, r, kind) => {
      const rx = o.x - p.x, rz = o.z - p.z, t = rx * dx + rz * dz;
      if (t < 1 || t > bestT) return;
      if (Math.abs(rx * dz - rz * dx) > r + t * .075) return;
      if (!losClear(p, o)) return;
      best = { o, kind }; bestT = t;
    };
    for (const w of walkers) if (!(w.down > 0) && w.group.visible && Math.abs((w.y || 0) - p.y) < 4) test(w, .6, 'ped');
    for (const c of cops) if (!c.dead) test(c, .6, 'cop');
    for (const c of police) test(c, 1.7, 'car');
    for (const c of traffic) if (c.group.visible) test(c, 1.7, 'civil');
    let end = bestT;
    if (!best) for (let t = 2; t < 60; t += 2) { end = t; if (world.blocked(p.x + dx * t, p.z + dz * t)) break; end = 60; }
    tracer(p.x + dx * .7, p.z + dz * .7, p.x + dx * end, p.z + dz * end);
    particles.emit(p.x + dx * .9, 1.4, p.z + dz * .9, 0xffd27a, 2, 2, 0, .5);
    if (!best) return true;
    const { o, kind } = best;
    particles.emit(o.x, 1.2, o.z, 0xffe9a8, 5, 4, .2, .7);
    if (kind === 'ped') { o.hit(dx * 3, dz * 3, true); G.kills.ped++; crimeStar(); reward(25, '💥'); }
    else if (kind === 'cop') { o.hp--; o.flash = .2; if (o.hp <= 0) killCop(o); else setWanted(Math.max(G.wanted, 2)); }
    else if (kind === 'car') { o.health -= 14; setWanted(Math.max(G.wanted, 2)); if (o.health <= 0) explode(o); }
    else if (kind === 'civil') crimeStar();
    if (G.wanted < 1) for (const w of walkers) if (!(w.down > 0) && dist(w, p) < 30) { setWanted(1); break; }
    return true;
  }

  // Voiture contre piéton
  function hitWalkers(v) {
    const speed = Math.hypot(v.vx, v.vz);
    if (speed < 5 || v.y > .8) return;
    const r = v.spec.w * .5 + .4, hull = [1, 0, -1].map(o => ({ x: v.x + Math.sin(v.cap) * o * v.spec.l * .36, z: v.z + Math.cos(v.cap) * o * v.spec.l * .36 }));
    for (const w of walkers) {
      if (w.down > 0 || Math.abs(w.x - v.x) > 6 || Math.abs(w.z - v.z) > 6) continue;
      if (!hull.some(h => Math.hypot(w.x - h.x, w.z - h.z) < r)) continue;
      w.hit(v.vx * 1.05, v.vz * 1.05); G.kills.ped++; crimeStar();
      v.vx *= .985; v.vz *= .985; sound.thud(); sound.yelp(); G.shake = Math.max(G.shake, .2);
      particles.emit(w.x, 1, w.z, 0xffffff, 6, 5, .3, .8); reward(20, '🚗 Renversé');
    }
  }
  // Les policiers à pied touchent aussi les voitures qui leur foncent dessus
  function hitCops(v) {
    const speed = Math.hypot(v.vx, v.vz);
    if (speed < 5) return;
    for (const c of cops) if (!c.dead && Math.hypot(c.x - v.x, c.z - v.z) < v.spec.w * .5 + 1.1) { c.hp = 0; c.flash = .2; killCop(c); sound.thud(); }
  }

  // Vol de voiture : le conducteur est éjecté et s'enfuit
  function jack(car) {
    if (!jackPool) jackPool = Array.from({ length: 3 }, () => { const p = new Person(scene, 0x888899 + Math.floor(Math.random() * 0x777777), 0x2a2e3a); p.group.visible = false; p.t = 0; return p; });
    const p = jackPool.find(p => p.t <= 0); if (!p) return;
    const me = getPlayer();
    p.t = 5; p.x = car.x + Math.cos(car.cap) * 2.2; p.z = car.z - Math.sin(car.cap) * 2.2; p.y = .2;
    p.cap = Math.atan2(p.x - me.x, p.z - me.z); p.group.visible = true;
  }

  function damagePlayer(n) {
    G.hp = Math.max(0, G.hp - n * (save.vest ? .5 : 1)); hurtT = 3.5; state.hurt = .45; navigator.vibrate?.(60);
  }

  function spawnCop(me) {
    let pos = null;
    const cars = police.filter(c => dist(c, me) > 18 && dist(c, me) < 90);
    if (cars.length && Math.random() < .5) { const c = cars[Math.floor(Math.random() * cars.length)]; pos = { x: c.x + 2, z: c.z + 2 }; }
    else for (let t = 0; t < 30 && !pos; t++) {
      const a = Math.random() * 6.28, d = 30 + Math.random() * 25, x = me.x + Math.sin(a) * d, z = me.z + Math.cos(a) * d;
      if (Math.abs(x) < 400 && Math.abs(z) < 400 && !world.blocked(x, z) && !world.collide({ x, z }, .6) && (t > 20 || losClear({ x, z }, me))) pos = { x, z };
    }
    if (pos) cops.push(new Cop(scene, pos.x, pos.z));
  }

  function update(dt) {
    const p = getPlayer(), v = getVehicle(), me = v || p;
    cool -= dt; streakT -= dt; hurtT -= dt; state.hurt = Math.max(0, state.hurt - dt);
    if (G.hp < 100 && hurtT <= 0 && G.mode === 'play') G.hp = Math.min(100, G.hp + dt * 5);
    for (const t of tracers) if (t.life > 0 && (t.life -= dt) <= 0) t.m.visible = false;
    // Visée du joueur
    p.aim = Math.max(0, (p.aim || 0) - dt);
    for (const j of jackPool || []) if (j.t > 0) {
      j.t -= dt; const a = j.cap; j.x += Math.sin(a) * 6.5 * dt; j.z += Math.cos(a) * 6.5 * dt; j.animate(dt, 9);
      if (j.t <= 0) j.group.visible = false;
    }
    // Quota de policiers à pied
    const quota = G.copWant ?? (G.wanted >= 2 ? Math.min(2 * G.wanted - 2, 8) : 0);
    const alive = cops.filter(c => !c.dead).length;
    if (quota > alive && G.mode === 'play' && ((spawnCool -= dt) <= 0)) { spawnCop(me); spawnCool = G.copWant ? 1.5 : 4; }
    for (let i = cops.length - 1; i >= 0; i--) {
      const c = cops[i];
      c.flash = Math.max(0, c.flash - dt);
      if (c.dead) {
        c.dead -= dt; c.y = .2; c.animate(dt, 0);
        c.rig.rotation.x = -1.45 * Math.min(1, (5 - c.dead) * 5); c.rig.position.y = .2;
        if (c.dead <= 0) { c.group.removeFromParent(); cops.splice(i, 1); }
        continue;
      }
      const d = dist(c, me);
      if (!quota || d > 150) { c.group.removeFromParent(); cops.splice(i, 1); continue; }
      c.cap = Math.atan2(me.x - c.x, me.z - c.z);
      const run = G.wanted >= 4 ? 7.5 : 6.2, px = c.x, pz = c.z;
      if (d > 15) { c.x += Math.sin(c.cap) * run * dt; c.z += Math.cos(c.cap) * run * dt; world.collide(c, .5); }
      c.animate(dt, d > 15 ? Math.hypot(c.x - px, c.z - pz) / dt * 1.4 : 0);
      if (d < 40) aimPose(c, 1);
      c.group.position.y = .2;
      if (d < 36 && (c.cool -= dt) <= 0 && G.mode === 'play') {
        c.cool = 1 + Math.random() * .7;
        if (losClear(c, me)) {
          tracer(c.x + Math.sin(c.cap) * .7, c.z + Math.cos(c.cap) * .7, me.x + (Math.random() - .5) * 1.4, me.z + (Math.random() - .5) * 1.4);
          sound.shot();
          if (v) { if (G.wanted >= 3 && Math.random() < .3) { v.health = Math.max(0, v.health - 1.6); } }
          else if (Math.random() < .42) damagePlayer(7);
        }
      }
    }
    G.copsAlive = cops.filter(c => !c.dead).length;
  }
  function reset() {
    for (const c of cops) c.group.removeFromParent();
    cops.length = 0; for (const t of tracers) { t.life = 0; t.m.visible = false; }
    for (const j of jackPool || []) { j.t = 0; j.group.visible = false; }
    cool = spawnCool = streakT = streak = hurtT = 0; state.hurt = 0;
  }
  return Object.assign(state, { fire, hitWalkers, hitCops, jack, update, reset, damagePlayer, explode, killCop });
}
