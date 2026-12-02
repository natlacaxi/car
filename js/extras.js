// Extras V8 : tours visitables (appartements, locataires), hélicoptère, bombes, campagne géante, foules, code de triche
import * as THREE from '../vendor/three.module.js';
import { Walker } from './entities.js';
import { LOW } from './quality.js';
import { createVenues } from './venues.js';

const FLOORS = [0, 7, 14, 21], ROOF = 28, R = 13.5;
const WALLS = [[-9, -1.5, -.3, .3], [2.5, 13.5, -.3, .3], [2.7, 3.3, -13.5, -9], [2.7, 3.3, -4, 0], [2.7, 3.3, 0, 4]];

// Construit la campagne : routes sinueuses dans tous les sens, villages, forêts, champs
export function buildCountry(w, { mat, rnd, node }) {
  const S = w.scene, asphalt = mat(0x393c43, { roughness: .85 }), line = mat(0xdedede);
  const grass = new THREE.MeshStandardMaterial({ color: 0x5a9a43, roughness: 1 }), N = 1650, M = 424;
  for (const [x0, x1, z0, z1] of [[-N, N, -N, -M], [-N, -M, -M, M], [M, N, -M, M], [-N, -M, M, N], [M, N, M, N]]) {
    const g = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2), grass);
    g.position.set((x0 + x1) / 2, -.09, (z0 + z1) / 2); g.receiveShadow = true; S.add(g);
  }
  const free = (x, z) => !(Math.abs(x) < 440 && Math.abs(z) < 440) && !(Math.abs(x) < 440 && z > 0) && Math.abs(x) < N - 20 && Math.abs(z) < N - 20;
  const road = (x, z, a, len) => { w.put(asphalt, new THREE.BoxGeometry(11, .05, len + 1), x, .04, z, a); w.put(line, new THREE.BoxGeometry(.3, .06, len * .5), x, .05, z, a); };
  const spots = [];
  for (let r = 0; r < 44; r++) {                                   // routes qui partent de la ville ou d'ailleurs
    let a = rnd() * 6.28, d = r < 20 ? 330 : 500 + rnd() * 900, x = Math.sin(a) * d, z = Math.cos(a) * d;
    a += (rnd() - .5) * 2;
    for (let s = 0; s < 22; s++) {
      a += (rnd() - .5) * .7; const nx = x + Math.sin(a) * 60, nz = z + Math.cos(a) * 60;
      if (Math.abs(nx) > N - 30 || Math.abs(nz) > N - 30) break;
      if (free((x + nx) / 2, (z + nz) / 2)) { road((x + nx) / 2, (z + nz) / 2, a, 60); if (s % 5 === 2) spots.push([x, z, a]); }
      x = nx; z = nz;
    }
  }
  const walls = [mat(0xe8dcc4), mat(0xd9a77f), mat(0xc9d3dd), mat(0xe6c7a1)], roofs = [mat(0xa4452f), mat(0x7a3b2c), mat(0x555b66)];
  const house = (x, z, a) => {
    const sx = 7 + rnd() * 5, sz = 6 + rnd() * 4, h = 4 + rnd() * 3, m = walls[Math.floor(rnd() * 4)];
    w.put(m, new THREE.BoxGeometry(sx, h, sz), x, h / 2, z, a, true);
    w.put(roofs[Math.floor(rnd() * 3)], new THREE.ConeGeometry(Math.max(sx, sz) * .78, 2.6, 4), x, h + 1.3, z, a + Math.PI / 4, true);
    const c = Math.max(sx, sz) / 2 + .5; w.addSolid(x - c, x + c, z - c, z + c, h);
  };
  spots.forEach(([x, z, a], i) => {                                // villages le long des routes
    if (i % 2 || !free(x, z)) return;
    for (let k = 0; k < 7; k++) { const s = k % 2 ? 1 : -1, t = (k >> 1) * 16 - 24;
      house(x + Math.cos(a) * s * 15 + Math.sin(a) * t, z - Math.sin(a) * s * 15 + Math.cos(a) * t, a); }
  });
  const trunk = mat(0x6b4a2f), leaf = [mat(0x2f6b2a, { flatShading: true }), mat(0x3c7d34, { flatShading: true }), mat(0x4f8a3a, { flatShading: true })];
  for (let i = 0; i < (LOW ? 350 : 800); i++) {                    // forêts
    const x = (rnd() - .5) * 3200, z = (rnd() - .5) * 3200, s = .9 + rnd() * .9;
    if (!free(x, z)) continue;
    w.put(trunk, new THREE.CylinderGeometry(.3 * s, .4 * s, 4 * s, 6), x, 2 * s, z);
    w.put(leaf[i % 3], new THREE.IcosahedronGeometry(2.6 * s, 0), x, 5.4 * s, z, rnd() * 6, true);
    w.addSolid(x - .4, x + .4, z - .4, z + .4, 3);
  }
  const crops = [mat(0xd8b84a), mat(0x8a6a3c), mat(0x7ab24a), mat(0xb59a3b)];
  for (let i = 0; i < 70; i++) { const x = (rnd() - .5) * 3000, z = (rnd() - .5) * 3000; if (free(x, z)) w.put(crops[i % 4], new THREE.BoxGeometry(40 + rnd() * 50, .05, 30 + rnd() * 40), x, .02, z, rnd() * 3); }
}

export function createExtras({ scene, world, particles, sound, G, save, persist, toast, getPlayer, damage, walkers, setWanted, dist, giveCar }) {
  const P = getPlayer, towers = [], bombs = [], state = { flying: false, cheat: [] };
  const wall = new THREE.MeshStandardMaterial({ color: 0xc9b79b, roughness: .8 }), glass = new THREE.MeshStandardMaterial({ color: 0x1d3a55, emissive: 0x1a2b3d, roughness: .2, metalness: .5 });
  const slab = new THREE.MeshStandardMaterial({ color: 0x8c8378, roughness: .9 }), inner = new THREE.MeshStandardMaterial({ color: 0xe4ddd0, roughness: .9 });
  const furn = [0x7a3f3f, 0x3f5f7a, 0x4f7a4a].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: .8 }));
  const metal = new THREE.MeshStandardMaterial({ color: 0x9aa0a8, metalness: .6, roughness: .4 });
  const add = (g, m, sx, sy, sz, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  const solid = (t, x0, x1, z0, z1, h = 30) => { world.addSolid(t.x + x0, t.x + x1, t.z + z0, t.z + z1, h); t.solids.push(world.solids.get(world.key(t.x + (x0 + x1) / 2, t.z + (z0 + z1) / 2)).at(-1)); };

  function tower(x, z, heli) {
    const t = { x, z, g: new THREE.Group(), solids: [], tenants: [], dead: false }; scene.add(t.g);
    add(t.g, wall, 1, ROOF, 28, x - 14, ROOF / 2, z); add(t.g, wall, 1, ROOF, 28, x + 14, ROOF / 2, z);
    add(t.g, wall, 29, ROOF, 1, x, ROOF / 2, z - 14);
    add(t.g, wall, 10.5, ROOF, 1, x - 9.25, ROOF / 2, z + 14); add(t.g, wall, 10.5, ROOF, 1, x + 9.25, ROOF / 2, z + 14); add(t.g, wall, 8, ROOF - 5, 1, x, 5 + (ROOF - 5) / 2, z + 14);
    solid(t, -14.5, -13.5, -14.5, 14.5); solid(t, 13.5, 14.5, -14.5, 14.5); solid(t, -14, 14, -14.5, -13.5); solid(t, -14, -4, 13.5, 14.5); solid(t, 4, 14, 13.5, 14.5);
    for (const f of FLOORS) {
      for (const [sx, sz, rx, rz] of [[28.2, 0, 0, 14.1], [28.2, 0, 0, -14.1], [0, 28.2, 14.1, 0], [0, 28.2, -14.1, 0]]) add(t.g, glass, sx || .3, 2.4, sz || .3, x + rx, f + 3.6, z + rz);
      for (const [x0, x1, z0, z1] of WALLS) { add(t.g, inner, x1 - x0, 6, z1 - z0, x + (x0 + x1) / 2, f + 3, z + (z0 + z1) / 2); solid(t, x0, x1, z0, z1, 6); }
      if (f) add(t.g, slab, 22.5, .5, 27, x + 2.25, f - .24, z);
      for (const [fx, fz, i] of [[-3, -7, 0], [8, -7, 1], [-3, 7, 2], [8, 7, 0]]) {
        add(t.g, furn[i], 2.2, .7, 1.1, x + fx + 1.5, f + .35, z + fz + 2); add(t.g, furn[(i + 1) % 3], 1.6, 1.8, .6, x + fx - 2.5, f + .9, z + fz - 2.5);
      }
      for (const [fx, fz] of [[8, -7], [-3, 7]]) {                    // un locataire dans deux pièces par étage
        const p = new Walker(scene, { x: x + fx, z: z + fz, half: 0 });
        Object.assign(p, { x: x + fx, z: z + fz, fy: f, tenant: t });
        p.update = function (dt) {
          this.y = this.fy + .2;
          if (this.down > 0) { this.down -= dt; this.rig.rotation.x = -1.45; this.rig.position.y = .2; this.animate(dt, 0); if (this.down <= 0) { this.x = this.z = 1e5; this.group.visible = false; } return false; }
          this.cap = Math.atan2(P().x - this.x, P().z - this.z); this.animate(dt, 0); return false;
        };
        walkers.push(p); t.tenants.push(p);
      }
    }
    add(t.g, wall, 28, 1, 28, x, ROOF - .5, z);                          // toit
    const ramp = add(t.g, slab, 3.6, .4, Math.hypot(26, 28), x - 11, 14, z); ramp.rotation.x = Math.atan2(28, 26); ramp.rotation.order = 'YXZ';
    if (heli) {                                                           // hélicoptère sur le toit
      const h = new THREE.Group(); t.heli = h; h.position.set(x + 2, ROOF, z - 3);
      add(h, new THREE.MeshStandardMaterial({ color: 0xc0392b, roughness: .4, metalness: .3 }), 2.4, 2.2, 5, 0, 1.6, 0);
      add(h, metal, .5, .5, 4.5, 0, 1.9, -4.5); add(h, metal, 5, .15, .15, 0, 3.0, -6.6).rotation.x = 0;
      add(h, new THREE.MeshStandardMaterial({ color: 0x9ed0e6, transparent: true, opacity: .5 }), 2.2, 1.2, 1.6, 0, 2.1, 1.7);
      t.rotor = add(h, metal, 11, .1, .4, 0, 3.3, 0); add(t.rotor, metal, .4, .1, 11, 0, 0, 0);
      add(h, metal, .15, .15, 4, -1.1, .3, 0); add(h, metal, .15, .15, 4, 1.1, .3, 0);
      scene.add(h); state.heli = h; state.rotor = t.rotor;
      add(t.g, new THREE.MeshStandardMaterial({ color: 0xf2c53d }), 9, .06, 9, x + 2, ROOF + .04, z - 3);
    }
    towers.push(t); return t;
  }
  const V = createVenues({ scene, world, save, persist, toast, sound, G, getPlayer, giveCar });
  [[32, 32, true], [-160, -160], [160, -160]].forEach(([x, z, h]) => tower(x, z, h));
  world.landmarks?.push({ name: 'Résidence Talco', x: 32, z: 32 });

  const inTower = (x, z) => towers.find(t => !t.dead && Math.abs(x - t.x) < R && Math.abs(z - t.z) < R);
  // Hauteur du sol : escalier, étages ou sol
  state.groundAt = p => {
    const t = inTower(p.x, p.z); if (!t) return 0;
    const dx = p.x - (t.x - 11), dz = p.z - t.z;
    if (Math.abs(dx) < 1.8 && Math.abs(dz) < 13) return Math.max(0, Math.min(ROOF, (13 - dz) * 28 / 26));
    return [...FLOORS, ROOF].filter(f => f <= p.y + 1.5).at(-1);
  };
  const sink = t => {
    if (t.dead) return; t.dead = true; setWanted(5); t.g.visible = false;
    for (const s of t.solids) { s.minX = s.maxX = 1e9; s.h = 0; }
    for (const p of t.tenants) if (p.down <= 0) p.hit(0, 0, true);
    const r = new THREE.Mesh(new THREE.BoxGeometry(24, 1.4, 24), new THREE.MeshStandardMaterial({ color: 0x4a4540, roughness: 1 })); r.position.set(t.x, .6, t.z); scene.add(r);
    if (Math.abs(P().x - t.x) < R + 2 && Math.abs(P().z - t.z) < R + 2) { damage(60); P().y = 0; P().vy = 0; }
    if (t.heli) { state.heli.visible = false; if (state.flying) land(true); }
    particles.emit(t.x, 8, t.z, 0xff9b2f, 24, 16, -.3, 3); particles.emit(t.x, 14, t.z, 0x222222, 20, 10, -.5, 3.5);
  };
  function boom(x, z) {
    particles.emit(x, 1.2, z, 0xff9b2f, 16, 10, -.3, 2); particles.emit(x, 2, z, 0x222222, 12, 6, -.5, 2.2);
    sound.crash(40); G.shake = Math.max(G.shake, .9); setWanted(Math.max(G.wanted, 3));
    if (dist({ x, z }, P()) < 14 && !state.flying) damage(45);
    for (const w of walkers) if (w.down <= 0 && Math.hypot(w.x - x, w.z - z) < 16) { w.hit((w.x - x) * .8, (w.z - z) * .8, true); save.money += 30; }
    for (const t of towers) if (Math.hypot(t.x - x, t.z - z) < 24) sink(t);
    persist();
  }
  state.bomb = pos => {
    if ((save.bombs ?? 3) <= 0) return toast('Plus de bombes : va à l’armurerie');
    save.bombs = (save.bombs ?? 3) - 1; persist();
    const m = new THREE.Mesh(new THREE.SphereGeometry(.45, 12, 8), new THREE.MeshStandardMaterial({ color: 0x1b1d22, emissive: 0xff0000, emissiveIntensity: 0 }));
    m.position.set(pos.x, (pos.y || 0) + .5, pos.z); scene.add(m); bombs.push({ m, t: 3.5, x: pos.x, z: pos.z }); toast(`💣 Bombe posée (${save.bombs} restantes)`);
  };
  // Hélicoptère
  const near = () => state.heli?.visible && !state.flying && Math.hypot(P().x - state.heli.position.x, P().z - state.heli.position.z) < 5 && P().y > ROOF - 2;
  function land(force) { state.flying = false; P().group.visible = true; P().y = force ? 0 : state.groundAt(P()); P().vy = 0; if (!force) { P().x += 3; } }
  state.use = () => {
    if (!state.flying && V.use()) return true;
    if (state.flying) { if (state.heli.position.y - state.groundAt(state.heli.position) < 3) { land(); return true; } toast('Pose-toi pour descendre'); return true; }
    if (near()) { state.flying = true; P().group.visible = false; state.alt = ROOF; state.sp = 0; state.hd = 0; toast('🚁 Maj = descendre · Espace = monter · ZQSD = piloter'); return true; }
    return false;
  };
  state.prompt = () => state.flying ? 'E · Atterrir' : V.prompt() || near() ? 'E · Piloter l’hélicoptère' : '';
  state.fly = (dt, ctl) => {
    const h = state.heli; state.hd -= ctl.x * 1.6 * dt; state.sp += (ctl.y * 45 - state.sp) * Math.min(1, dt * 1.2);
    state.alt = Math.max(state.groundAt(h.position) + .2, state.alt + ((ctl.brake ? 14 : 0) - (ctl.boost ? 14 : 0)) * dt);
    h.position.x += Math.sin(state.hd) * state.sp * dt; h.position.z += Math.cos(state.hd) * state.sp * dt; h.position.y = state.alt;
    h.position.x = Math.max(-1600, Math.min(1600, h.position.x)); h.position.z = Math.max(-1600, Math.min(1600, h.position.z));
    h.rotation.set(-state.sp * .004, state.hd, 0, 'YXZ'); G.footCam = state.hd; Object.assign(P(), { x: h.position.x, z: h.position.z, y: state.alt + 2, cap: state.hd, vy: 0 });
  };
  state.update = dt => {
    V.update(dt);
    if (state.rotor) state.rotor.rotation.y += dt * (state.flying ? 40 : 3);
    for (let i = bombs.length - 1; i >= 0; i--) {
      const b = bombs[i]; b.t -= dt; b.m.material.emissiveIntensity = Math.floor(b.t * 6) % 2 ? 3 : 0;
      if (b.t <= 0) { scene.remove(b.m); bombs.splice(i, 1); boom(b.x, b.z); }
    }
  };
  // Foules : attroupements aléatoires sur les trottoirs
  state.crowds = () => {
    for (let c = 0; c < 4; c++) {
      const b = world.blocks[Math.floor(Math.random() * world.blocks.length)], s = Math.random() < .5 ? 1 : -1;
      const spot = { x: b.x + b.half * s, z: b.z + (Math.random() - .5) * b.half, half: 2.5 };
      for (let n = 0; n < (LOW ? 6 : 10); n++) { const w = new Walker(scene, spot); w.pace = .6 + Math.random() * .6; walkers.push(w); }
    }
  };
  // Code de triche : Entrée, C, H, Entrée
  addEventListener('keydown', e => {
    const k = e.key.toLowerCase(); state.cheat.push(k); state.cheat = state.cheat.slice(-4);
    if (state.cheat.join() === 'enter,c,h,enter') { save.money = 999999999; persist(); toast('💰 Argent illimité !'); sound.init?.(); }
  });
  state.reset = () => { if (state.flying) land(true); };
  return state;
}
