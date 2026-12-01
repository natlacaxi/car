// Tremplins et objets que l'on peut renverser
import * as THREE from '../vendor/three.module.js';
import { mat } from './world.js';

function box(parent, material, w, h, d, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m;
}

// x, z : centre · cap : sens de montée · len, w, h : dimensions
export const RAMPS = [
  { x: 42, z: 34, cap: 0 }, { x: -144, z: -160, cap: Math.PI }, { x: 178, z: -150, cap: -Math.PI / 2 },
  { x: 22, z: 44, cap: Math.PI / 2 }, { x: -174, z: -150, cap: 0 }, { x: 142, z: -172, cap: Math.PI / 2 },
].map(r => ({ len: 9, w: 5, h: 2, ...r }));

// Hauteur du tremplin sous un point (0 hors tremplin)
export function rampAt(x, z) {
  for (const r of RAMPS) {
    const dx = x - r.x, dz = z - r.z, fx = Math.sin(r.cap), fz = Math.cos(r.cap);
    const along = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx);
    if (side < r.w / 2 && Math.abs(along) < r.len / 2) return { h: (along / r.len + .5) * r.h, r };
  }
  return { h: 0 };
}

export class Stunts {
  constructor(scene) {
    const stripes = document.createElement('canvas'); stripes.width = stripes.height = 128;
    const g = stripes.getContext('2d'); g.fillStyle = '#f5b700'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#1c1c22';
    for (let y = -128; y < 128; y += 42) { g.beginPath(); g.moveTo(0, y + 64); g.lineTo(64, y); g.lineTo(128, y + 64); g.lineTo(128, y + 84); g.lineTo(64, y + 20); g.lineTo(0, y + 84); g.fill(); }
    const map = new THREE.CanvasTexture(stripes); map.colorSpace = THREE.SRGBColorSpace;
    const face = new THREE.MeshStandardMaterial({ map, roughness: .6 });
    for (const r of RAMPS) {
      const ramp = new THREE.Group(); ramp.position.set(r.x, 0, r.z); ramp.rotation.y = r.cap; scene.add(ramp);
      const slope = Math.atan2(r.h, r.len);
      box(ramp, face, r.w, .18, Math.hypot(r.len, r.h), 0, r.h / 2 - .06, 0).rotation.x = -slope;
      for (const s of [-1, 1]) for (let i = 1; i < 4; i++) box(ramp, mat(0x34373f), .2, r.h * i / 3, .25, s * (r.w / 2 - .2), r.h * i / 6, -r.len / 2 + r.len * i / 3 - .15);
    }
    const cone = new THREE.ConeGeometry(.42, 1.1, 12), bin = new THREE.CylinderGeometry(.45, .38, 1.1, 14), crate = new THREE.BoxGeometry(1, 1, 1);
    const kinds = [[cone, mat(0xf2641c)], [bin, mat(0x2f7d5b, { metalness: .4 })], [crate, mat(0xa8743f)]];
    this.props = [];
    const add = (k, x, z) => {
      const m = new THREE.Mesh(...kinds[k]); m.castShadow = true; scene.add(m);
      this.props.push({ m, home: { x, z }, y: k === 2 ? .5 : .55 });
    };
    // Parkings : lignes de cônes et piles de caisses
    for (const [x, z] of [[32, 32], [-160, -160], [160, -160]]) {
      for (let i = 0; i < 6; i++) add(0, x - 14 + i * 3, z - 19);
      for (let i = 0; i < 5; i++) add(2, x - 18 + (i % 3) * 1.1, z + 17 + Math.floor(i / 3) * 1.1);
    }
    // Poubelles et cônes au bord des rues
    for (let i = -3; i <= 3; i++) for (let k = -3; k <= 3; k++) if ((i * 3 + k * 5) % 4 === 0) {
      add(1, i * 64 + 6.2, k * 64 + 20); add(0, i * 64 - 6.2, k * 64 + 44);
    }
    this.reset();
  }
  reset() {
    for (const p of this.props) { p.m.position.set(p.home.x, p.y, p.home.z); p.m.rotation.set(0, 0, 0); p.v = null; p.away = 0; }
  }
  // Renvoie le nombre d'objets percutés
  update(dt, car, focus) {
    let hits = 0;
    for (const p of this.props) {
      const pos = p.m.position;
      p.m.visible = Math.hypot(pos.x - focus.x, pos.z - focus.z) < 150;
      if (car && car.y < 1 && Math.abs(car.speed) > 2) {
        const dx = pos.x - car.x, dz = pos.z - car.z, fx = Math.sin(car.cap), fz = Math.cos(car.cap);
        if (Math.abs(dx * fx + dz * fz) < car.spec.l / 2 + .4 && Math.abs(dx * fz - dz * fx) < car.spec.w / 2 + .35 && pos.y < 1.5) {
          p.v = { x: car.vx * 1.15 + dx * 3, y: 4 + Math.abs(car.speed) * .18, z: car.vz * 1.15 + dz * 3, rx: Math.random() * 12 - 6, rz: Math.random() * 12 - 6 };
          pos.y += .2; car.vx *= .985; car.vz *= .985; hits++;
        }
      }
      if (p.v) {
        p.v.y -= 22 * dt;
        pos.x += p.v.x * dt; pos.y += p.v.y * dt; pos.z += p.v.z * dt;
        p.m.rotation.x += p.v.rx * dt; p.m.rotation.z += p.v.rz * dt;
        if (pos.y < .45) {
          pos.y = .45; p.v.y = Math.abs(p.v.y) * .35; p.v.x *= .7; p.v.z *= .7; p.v.rx *= .6; p.v.rz *= .6;
          if (Math.hypot(p.v.x, p.v.y, p.v.z) < 1) { p.v = null; p.m.rotation.set(Math.PI / 2, p.m.rotation.y, p.m.rotation.z); }
        }
      } else if (pos.x !== p.home.x && Math.hypot(pos.x - focus.x, pos.z - focus.z) > 140) {
        pos.set(p.home.x, p.y, p.home.z); p.m.rotation.set(0, 0, 0); // remis en place hors de vue
      }
    }
    return hits;
  }
}
