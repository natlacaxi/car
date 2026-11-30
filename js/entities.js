// Voitures, personnages, trafic, police et effets
import * as THREE from '../vendor/three.module.js';
import { box, mat, node, rnd, HALF } from './world.js';

export const MODELS = {
  citadine: { nom: 'Citadine', prix: 0, color: 0x22c55e, max: 30, acc: 14, grip: 9, w: 2, l: 3.8 },
  pickup:   { nom: 'Pickup', prix: 800, color: 0xf59e0b, max: 34, acc: 16, grip: 8, w: 2.3, l: 4.8 },
  sport:    { nom: 'Sportive', prix: 2000, color: 0xe11d48, max: 46, acc: 23, grip: 10, w: 2.1, l: 4.3 },
  bolide:   { nom: 'Bolide', prix: 5000, color: 0x7c3aed, max: 58, acc: 30, grip: 11, w: 2.2, l: 4.5 },
  taxi:     { nom: 'Taxi', color: 0xfacc15, max: 34, acc: 16, grip: 9, w: 2.1, l: 4.3 },
  police:   { nom: 'Police', color: 0xf1f5f9, max: 40, acc: 20, grip: 10, w: 2.1, l: 4.4 },
};

const wheelGeo = new THREE.CylinderGeometry(.45, .45, .36, 16).rotateZ(Math.PI / 2);
const hubGeo = new THREE.BoxGeometry(.39, .5, .12);

export class Car {
  constructor(scene, type, x = 0, z = 0, cap = 0, color) {
    this.type = type; this.spec = MODELS[type];
    this.x = x; this.z = z; this.cap = cap; this.vx = 0; this.vz = 0; this.speed = 0; this.steer = 0;
    this.group = new THREE.Group(); this.body = new THREE.Group(); this.group.add(this.body); scene.add(this.group);
    const { w, l } = this.spec, paint = mat(color ?? this.spec.color, { metalness: .4, roughness: .35 }), dark = mat(0x171a21);
    box(this.body, paint, w, .6, l, 0, .75, 0);
    const cl = type === 'pickup' ? l * .3 : l * .5, cz = type === 'pickup' ? l * .08 : -l * .05;
    box(this.body, mat(0x24344d), w * .86, .62, cl, 0, 1.35, cz);
    box(this.body, paint, w * .84, .1, cl * .75, 0, 1.71, cz);
    if (type === 'pickup') for (const s of [-1, 1]) box(this.body, paint, .15, .45, l * .36, s * (w / 2 - .08), 1.25, -l * .3);
    if (type === 'sport' || type === 'bolide') box(this.body, dark, w, .1, .45, 0, 1.35, -l / 2 + .3);
    box(this.body, dark, w + .06, .25, .3, 0, .55, l / 2); box(this.body, dark, w + .06, .25, .3, 0, .55, -l / 2);
    this.tail = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, emissive: 0xff0000, emissiveIntensity: .3 });
    this.head = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff1c0, emissiveIntensity: .3 });
    for (const s of [-1, 1]) {
      box(this.body, this.head, .4, .18, .06, s * w * .32, .85, l / 2 + .01, false);
      box(this.body, this.tail, .4, .18, .06, s * w * .32, .85, -l / 2 - .01, false);
    }
    if (type === 'taxi') box(this.body, mat(0xffffff, { emissive: 0x887700 }), .8, .25, .35, 0, 1.9, cz);
    if (type === 'police') {
      box(this.body, mat(0x1d3a8a), w + .04, .22, l * .55, 0, .78, 0);
      this.lights = [0xff2020, 0x2050ff].map((c, i) => box(this.body, new THREE.MeshStandardMaterial({ color: c, emissive: c }), .55, .22, .35, i ? .35 : -.35, 1.87, cz, false));
    }
    this.wheels = []; this.fronts = [];
    for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
      const pivot = new THREE.Group(), wheel = new THREE.Group();
      pivot.position.set(sx * w / 2, .45, sz * l * .31); this.group.add(pivot); pivot.add(wheel);
      const t = new THREE.Mesh(wheelGeo, dark); t.castShadow = true; wheel.add(t);
      wheel.add(new THREE.Mesh(hubGeo, mat(0xcbd5e1)));
      this.wheels.push(wheel); if (sz > 0) this.fronts.push(pivot);
    }
    this.sync(0);
  }
  // Conduite par le joueur : accélération, braquage, dérapage, chocs
  drive(dt, ctl, world) {
    const fx = Math.sin(this.cap), fz = Math.cos(this.cap), rx = -fz, rz = fx;
    let av = this.vx * fx + this.vz * fz, lat = this.vx * rx + this.vz * rz;
    const { max, acc, grip } = this.spec, wet = world.rain ? .6 : 1;
    const gas = Math.max(0, ctl.y), brake = Math.max(0, -ctl.y);
    if (gas) av += gas * (av < 0 ? 35 : acc * Math.max(0, 1 - av / max)) * dt;
    if (brake) av -= brake * (av > .5 ? 38 * wet : (av > -10 ? 10 : 0)) * dt;
    if (ctl.boost && gas && this.nitro > 0) { av += acc * dt; this.nitro = Math.max(0, this.nitro - dt * 30); }
    if (!gas && !brake) av -= Math.sign(av) * Math.min(Math.abs(av), 3 * dt);
    if (ctl.brake) av -= av * .9 * dt;
    this.steer += (-ctl.x - this.steer) * Math.min(1, 9 * dt);
    const turn = Math.min(1, Math.abs(av) / 7) / (1 + Math.abs(av) / 48);
    this.cap += this.steer * turn * (ctl.brake ? 3 : 2.3) * Math.sign(av) * dt;
    lat *= Math.exp(-(ctl.brake ? 1.4 : grip * wet) * dt);
    this.vx = fx * av + rx * lat; this.vz = fz * av + rz * lat;
    this.x += this.vx * dt; this.z += this.vz * dt;
    this.drift = Math.abs(lat) > 4 || (ctl.brake && Math.abs(av) > 8);
    this.braking = brake > 0 || ctl.brake;
    this.speed = av;
    let impact = 0;
    // Deux cercles (avant et arrière) approchent la forme de la voiture
    for (const o of [1, -1]) {
      const off = o * this.spec.l * .27, p = { x: this.x + Math.sin(this.cap) * off, z: this.z + Math.cos(this.cap) * off };
      const bx = p.x, bz = p.z, n = world.collide(p, this.spec.w * .55);
      if (!n) continue;
      this.x += p.x - bx; this.z += p.z - bz;
      const v = this.vx * n.x + this.vz * n.z;
      if (v < 0) { impact = Math.max(impact, -v); this.vx -= 1.3 * v * n.x; this.vz -= 1.3 * v * n.z; this.vx *= .85; this.vz *= .85; }
    }
    return impact;
  }
  sync(dt) {
    this.group.position.set(this.x, 0, this.z); this.group.rotation.y = this.cap;
    for (const w of this.wheels) w.rotation.x += this.speed / .45 * dt;
    for (const f of this.fronts) f.rotation.y = this.steer * .45;
    const k = Math.min(1, 6 * dt);
    this.body.rotation.z += (this.steer * Math.min(Math.abs(this.speed) / 35, 1) * .08 - this.body.rotation.z) * k;
    this.body.rotation.x += ((this.braking && this.speed > 1 ? .045 : 0) - this.body.rotation.x) * k;
    this.tail.emissiveIntensity = this.braking ? 2.5 : .3;
    if (this.lights) {
      const on = this.siren && Math.floor(performance.now() / 180) % 2;
      this.lights[0].material.emissiveIntensity = this.siren ? (on ? 3 : .1) : .3;
      this.lights[1].material.emissiveIntensity = this.siren ? (on ? .1 : 3) : .3;
    }
  }
  remove() { this.group.removeFromParent(); this.tail.dispose(); this.head.dispose(); }
}

/* Circulation sur la grille : la voiture suit une file de points, à droite de la chaussée */
const DIRS = [[0, 1], [1, 0], [0, -1], [-1, 0]];
const lane = (i, k, d, along) => {
  const [dx, dz] = DIRS[d];
  return { x: node(i) + dx * along - dz * 3.5, z: node(k) + dz * along + dx * 3.5 };
};
export class Route {
  constructor(i = Math.floor(rnd() * 7) - 3, k = Math.floor(rnd() * 7) - 3, d = Math.floor(rnd() * 4)) {
    this.i = i; this.k = k; this.d = d;
    this.start = lane(i, k, d, 20 + rnd() * 20);
    this.cap = Math.atan2(...DIRS[d]);
    this.queue = []; this.advance();
  }
  advance(goal) {
    const ni = this.i + DIRS[this.d][0], nk = this.k + DIRS[this.d][1];
    const options = [0, 1, 3].map(t => (this.d + t) % 4).filter(d => Math.abs(ni + DIRS[d][0]) <= HALF && Math.abs(nk + DIRS[d][1]) <= HALF);
    if (!options.length) options.push((this.d + 2) % 4);
    let next;
    if (goal) next = options.map(d => [d, Math.hypot(node(ni + DIRS[d][0]) - goal.x, node(nk + DIRS[d][1]) - goal.z)]).sort((a, b) => a[1] - b[1])[0][0];
    else next = options.includes(this.d) && rnd() < .55 ? this.d : options[Math.floor(rnd() * options.length)];
    this.queue.push(lane(ni, nk, this.d, -8), lane(ni, nk, next, 8));
    this.i = ni; this.k = nk; this.d = next;
  }
  // Déplace une voiture le long de la route à la vitesse voulue
  follow(car, speed, dt, goal) {
    let left = speed * dt;
    while (left > 0) {
      if (!this.queue.length) this.advance(goal);
      const p = this.queue[0], dx = p.x - car.x, dz = p.z - car.z, d = Math.hypot(dx, dz);
      if (d <= left) { car.x = p.x; car.z = p.z; left -= d; this.queue.shift(); }
      else { car.x += dx / d * left; car.z += dz / d * left; turnTo(car, Math.atan2(dx, dz), dt * 7); left = 0; }
    }
    car.speed = speed;
  }
}
export function turnTo(o, target, k) {
  const diff = Math.atan2(Math.sin(target - o.cap), Math.cos(target - o.cap));
  o.cap += diff * Math.min(1, k); o.steer = Math.max(-1, Math.min(1, diff * 2));
}

export class Person {
  constructor(scene, shirt, pants = 0x1f2937) {
    this.x = 0; this.z = 0; this.y = 0; this.cap = 0; this.phase = rnd() * 6;
    this.group = new THREE.Group(); scene.add(this.group);
    const skin = mat([0xf1c7a3, 0xd9a173, 0xa96f47, 0x6f4630][Math.floor(rnd() * 4)]);
    box(this.group, mat(shirt), .7, .75, .4, 0, 1.3, 0);
    box(this.group, skin, .45, .45, .42, 0, 1.92, 0);
    box(this.group, mat(0x2b1d14), .49, .16, .46, 0, 2.18, -.02);
    const limb = (x, y, material, w, h) => {
      const p = new THREE.Group(); p.position.set(x, y, 0); this.group.add(p);
      box(p, material, w, h, w, 0, -h / 2, 0); return p;
    };
    this.arms = [limb(-.48, 1.65, skin, .2, .75), limb(.48, 1.65, skin, .2, .75)];
    this.legs = [limb(-.19, .93, mat(pants), .28, .93), limb(.19, .93, mat(pants), .28, .93)];
  }
  animate(dt, speed) {
    this.phase += dt * speed * 1.7;
    const a = Math.sin(this.phase) * Math.min(1, speed / 5) * .9;
    this.legs[0].rotation.x = a; this.legs[1].rotation.x = -a;
    this.arms[0].rotation.x = -a; this.arms[1].rotation.x = a;
    this.group.position.set(this.x, this.y + Math.abs(a) * .08, this.z);
    this.group.rotation.y = this.cap;
  }
}

/* Passant : fait le tour de son pâté de maisons et esquive les voitures */
export class Walker extends Person {
  constructor(scene, block) {
    super(scene, [0xef4444, 0x3b82f6, 0xf59e0b, 0x10b981, 0xec4899, 0xffffff][Math.floor(rnd() * 6)]);
    this.block = block; this.dir = rnd() < .5 ? 1 : -1; this.corner = Math.floor(rnd() * 4); this.jump = 0;
    const p = this.point((this.corner + 3) % 4), q = this.point(this.corner), t = rnd();
    this.x = p.x + (q.x - p.x) * t; this.z = p.z + (q.z - p.z) * t;
    this.pace = 1.6 + rnd();
  }
  point(c) {
    const [sx, sz] = [[-1, -1], [1, -1], [1, 1], [-1, 1]][c];
    return { x: this.block.x + sx * this.block.half, z: this.block.z + sz * this.block.half };
  }
  update(dt, car) {
    let scared = false;
    if (car && Math.abs(car.speed) > 7 && Math.hypot(car.x - this.x, car.z - this.z) < 4 && this.jump <= 0) {
      const a = Math.atan2(this.x - car.x, this.z - car.z);
      this.jump = .7; this.ax = Math.sin(a); this.az = Math.cos(a); scared = true;
    }
    if (this.jump > 0) {
      this.jump -= dt; this.x += this.ax * 8 * dt; this.z += this.az * 8 * dt;
      this.y = Math.sin(Math.max(0, this.jump) / .7 * Math.PI) * 1.4; this.animate(dt, 9);
    } else {
      const t = this.point(this.corner), dx = t.x - this.x, dz = t.z - this.z, d = Math.hypot(dx, dz);
      if (d < .5) this.corner = (this.corner + this.dir + 4) % 4;
      else { this.x += dx / d * this.pace * dt; this.z += dz / d * this.pace * dt; this.cap = Math.atan2(dx, dz); }
      this.y = .2; this.animate(dt, this.pace * 2);
    }
    return scared;
  }
}

export class Particles {
  constructor(scene) {
    const geo = new THREE.IcosahedronGeometry(.3, 0);
    this.list = Array.from({ length: 120 }, () => {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }));
      m.visible = false; scene.add(m); return { m, life: 0 };
    });
    this.n = 0;
  }
  emit(x, y, z, color, count = 1, spread = 0, gravity = -1) {
    for (let i = 0; i < count; i++) {
      const p = this.list[this.n++ % this.list.length];
      p.life = 1; p.m.visible = true; p.m.material.color.set(color); p.m.position.set(x, y, z); p.g = gravity;
      p.vx = (Math.random() - .5) * spread; p.vz = (Math.random() - .5) * spread; p.vy = Math.random() * spread * .6;
    }
  }
  update(dt) {
    for (const p of this.list) {
      if (p.life <= 0) continue;
      p.life -= dt * 1.4; p.vy -= p.g * 9 * dt;
      p.m.position.x += p.vx * dt; p.m.position.y = Math.max(.1, p.m.position.y + p.vy * dt); p.m.position.z += p.vz * dt;
      p.m.scale.setScalar(.6 + (1 - p.life) * 1.8); p.m.material.opacity = Math.max(0, p.life * .7);
      p.m.visible = p.life > 0;
    }
  }
}
