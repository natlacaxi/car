// Génération de la ville, collisions, cycle jour/nuit et météo
import * as THREE from '../vendor/three.module.js';

export const CELL = 64, HALF = 4, ROAD = 14, LIMIT = HALF * CELL + 12;
export const node = i => i * CELL;

let seed = 1234;
export const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

const matCache = new Map();
export function mat(color, extra) {
  if (extra) return new THREE.MeshStandardMaterial({ color, roughness: .75, ...extra });
  if (!matCache.has(color)) matCache.set(color, new THREE.MeshStandardMaterial({ color, roughness: .8 }));
  return matCache.get(color);
}
const boxGeo = new THREE.BoxGeometry(1, 1, 1);
export function box(parent, material, w, h, d, x, y, z, shadow = true) {
  const m = new THREE.Mesh(boxGeo, material);
  m.scale.set(w, h, d); m.position.set(x, y, z);
  m.castShadow = shadow; m.receiveShadow = true;
  parent.add(m); return m;
}

function windowTextures(base) {
  const make = lit => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = lit ? '#000' : base; g.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      const on = ((x * 7 + y * 13 + base.length + x * y) % 5) < 2;
      g.fillStyle = lit ? (on ? '#ffd98a' : '#000') : (on ? '#9fd3ee' : '#33475f');
      g.fillRect(x * 32 + 7, y * 32 + 6, 18, 21);
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  return [make(false), make(true)];
}

export class World {
  constructor(scene) {
    this.scene = scene;
    this.solids = new Map();      // obstacles rangés par bloc
    this.blocks = [];             // rectangles de trottoir, pour les passants
    this.time = 10; this.rain = false;
    this.buildingMats = [];
    this.build();
    this.sky();
  }
  key(x, z) { return Math.floor(x / CELL) + ',' + Math.floor(z / CELL); }
  addSolid(minX, maxX, minZ, maxZ, h) {
    const k = this.key((minX + maxX) / 2, (minZ + maxZ) / 2);
    if (!this.solids.has(k)) this.solids.set(k, []);
    this.solids.get(k).push({ minX, maxX, minZ, maxZ, h });
  }
  // Repousse un cercle hors des obstacles ; renvoie la normale du choc
  collide(p, r) {
    let hit = null;
    const bx = Math.floor(p.x / CELL), bz = Math.floor(p.z / CELL);
    for (let i = bx - 1; i <= bx + 1; i++) for (let j = bz - 1; j <= bz + 1; j++) {
      for (const s of this.solids.get(i + ',' + j) || []) {
        const cx = Math.max(s.minX, Math.min(p.x, s.maxX)), cz = Math.max(s.minZ, Math.min(p.z, s.maxZ));
        let dx = p.x - cx, dz = p.z - cz; const d2 = dx * dx + dz * dz;
        if (d2 >= r * r) continue;
        if (d2 > 1e-6) {
          const d = Math.sqrt(d2); dx /= d; dz /= d;
          p.x = cx + dx * r; p.z = cz + dz * r;
        } else {
          const o = [[p.x - s.minX, -1, 0], [s.maxX - p.x, 1, 0], [p.z - s.minZ, 0, -1], [s.maxZ - p.z, 0, 1]].sort((a, b) => a[0] - b[0])[0];
          dx = o[1]; dz = o[2]; p.x += dx * (o[0] + r); p.z += dz * (o[0] + r);
        }
        hit = { x: dx, z: dz };
      }
    }
    for (const a of ['x', 'z']) if (Math.abs(p[a]) > LIMIT) {
      const s = Math.sign(p[a]); p[a] = s * LIMIT; hit = { x: a === 'x' ? -s : 0, z: a === 'z' ? -s : 0 };
    }
    return hit;
  }
  blocked(x, z) {
    return (this.solids.get(this.key(x, z)) || []).some(s => s.h > 4 && x > s.minX && x < s.maxX && z > s.minZ && z < s.maxZ);
  }

  build() {
    const s = this.scene, size = HALF * CELL * 2 + ROAD + 20;
    const flat = (color, w, d, x, y, z) => box(s, mat(color), w, .1, d, x, y - .05, z, false);
    this.roadMat = mat(0x34373f, { roughness: .9 });
    box(s, this.roadMat, size, .1, size, 0, -.05, 0, false);
    flat(0xd8c48f, size + 80, size + 80, 0, -.12, 0);
    const sea = box(s, mat(0x1b7fb5, { roughness: .25, metalness: .3 }), 2600, .1, 2600, 0, -.6, 0, false);
    this.sea = sea;

    // Marquages
    const dashes = [], zebra = [];
    for (let i = -HALF; i <= HALF; i++) for (let k = -HALF; k < HALF; k++) {
      for (let t = 13; t < CELL - 10; t += 7) {
        dashes.push([node(i), node(k) + t, .25, 3], [node(k) + t, node(i), 3, .25]);
      }
      for (let u = -5; u <= 5; u += 2) {
        for (const e of [9, CELL - 9]) zebra.push([node(i) + u, node(k) + e, .9, 2.6], [node(k) + e, node(i) + u, 2.6, .9]);
      }
    }
    this.instances(boxGeo, mat(0xf2d34f), dashes.map(([x, z, w, d]) => [x, .02, z, w, .02, d]));
    this.instances(boxGeo, mat(0xe8e8e8), zebra.map(([x, z, w, d]) => [x, .02, z, w, .02, d]));

    const palettes = ['#c9695a', '#d9b48a', '#7f93a8', '#e6e0d4', '#8a6fa8', '#4d8f8b', '#b5546e', '#5b6c7d'];
    this.buildingMats = palettes.map(c => {
      const [map, glow] = windowTextures(c);
      return new THREE.MeshStandardMaterial({ map, emissiveMap: glow, emissive: 0xffffff, emissiveIntensity: 0, roughness: .6 });
    });
    const roof = mat(0x3a3d45), trunks = [], leaves = [], poles = [], bulbs = [];
    const tree = (x, z) => {
      trunks.push([x, 2, z, 1, 1, 1]); leaves.push([x, 5, z, 1 + rnd() * .4, 1, 1 + rnd() * .4]);
      this.addSolid(x - .4, x + .4, z - .4, z + .4, 3);
    };
    const building = (x, z, w, d, h) => {
      const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, n = g.attributes.normal;
      for (let v = 0; v < uv.count; v++) {
        const across = Math.abs(n.getX(v)) > .5 ? d : w;
        if (Math.abs(n.getY(v)) > .5) uv.setXY(v, .01, .01);
        else uv.setXY(v, uv.getX(v) * across / 14, uv.getY(v) * h / 14);
      }
      const m = new THREE.Mesh(g, this.buildingMats[Math.floor(rnd() * this.buildingMats.length)]);
      m.position.set(x, h / 2 + .2, z); m.castShadow = m.receiveShadow = true; s.add(m);
      box(s, roof, w + .6, .6, d + .6, x, h + .4, z);
      if (rnd() < .5) box(s, roof, w * .3, 2, d * .3, x + w * .15, h + 1.5, z);
      this.addSolid(x - w / 2, x + w / 2, z - d / 2, z + d / 2, h);
    };

    for (let i = -HALF; i < HALF; i++) for (let k = -HALF; k < HALF; k++) {
      const cx = node(i) + CELL / 2, cz = node(k) + CELL / 2, inner = CELL - ROAD;
      this.blocks.push({ x: cx, z: cz, half: inner / 2 - 1.5 });
      box(s, mat(0x9a9ca3), inner, .2, inner, cx, .1, cz, false);
      const park = (i === -1 && k === -1) || (i === 2 && k === 1) || (i === -3 && k === 2);
      const parking = (i === 0 && k === 0) || (i === -3 && k === -3) || (i === 2 && k === -3);
      if (park) {
        box(s, mat(0x4f9d4a), inner - 7, .06, inner - 7, cx, .23, cz, false);
        for (let t = 0; t < 14; t++) {
          const x = cx + (rnd() - .5) * 36, z = cz + (rnd() - .5) * 36;
          if (Math.hypot(x - cx, z - cz) > 9) tree(x, z);
        }
        const basin = new THREE.Mesh(new THREE.CylinderGeometry(5, 5.6, 1, 24), mat(0xd6d3cd));
        basin.position.set(cx, .6, cz); s.add(basin);
        const water = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 4.5, .3, 24), mat(0x38bdf8));
        water.position.set(cx, 1.05, cz); s.add(water);
        this.addSolid(cx - 4, cx + 4, cz - 4, cz + 4, 1);
      } else if (parking) {
        box(s, mat(0x50535c), inner - 6, .06, inner - 6, cx, .23, cz, false);
        for (let t = -18; t <= 18; t += 6) box(s, mat(0xe8e8e8), .25, .04, 8, cx + t, .28, cz - 12, false);
      } else {
        const downtown = Math.max(Math.abs(i + .5), Math.abs(k + .5)) < 2;
        const split = rnd() < .65 ? 2 : 1, w = 42 / split;
        for (let a = 0; a < split; a++) for (let b = 0; b < split; b++) {
          const h = downtown ? 18 + rnd() * 38 : 7 + rnd() * 15;
          building(cx - 21 + w * (a + .5), cz - 21 + w * (b + .5), w - 3, w - 3, h);
        }
      }
      for (const [sx, sz] of [[-1, -1], [1, 1]]) {
        const x = cx + sx * (inner / 2 - .8), z = cz + sz * (inner / 2 - .8);
        poles.push([x, 3, z, .25, 6, .25]); bulbs.push([x, 6.1, z, .9, .35, .9]);
        this.addSolid(x - .2, x + .2, z - .2, z + .2, 3);
      }
    }
    for (let t = -LIMIT; t <= LIMIT; t += 17) for (const e of [-1, 1]) {
      tree(t, e * (LIMIT + 8)); tree(e * (LIMIT + 8), t);
    }
    this.instances(new THREE.CylinderGeometry(.25, .4, 4, 7), mat(0x7a5232), trunks, true);
    this.instances(new THREE.IcosahedronGeometry(2.2, 0), mat(0x2f8a45), leaves, true);
    this.instances(boxGeo, mat(0x2b2e35), poles);
    this.lampMat = new THREE.MeshStandardMaterial({ color: 0xfff1c0, emissive: 0xffd36b, emissiveIntensity: 0 });
    this.instances(boxGeo, this.lampMat, bulbs);
  }
  instances(geo, material, list, shadow = false) {
    const m = new THREE.InstancedMesh(geo, material, list.length), o = new THREE.Object3D();
    list.forEach(([x, y, z, w, h, d], i) => { o.position.set(x, y, z); o.scale.set(w, h, d); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
    m.castShadow = shadow; m.receiveShadow = true; this.scene.add(m);
  }

  sky() {
    const s = this.scene;
    s.background = new THREE.Color(); s.fog = new THREE.Fog(0, 120, 420);
    this.hemi = new THREE.HemisphereLight(0xdcefff, 0x59503f, 1.2);
    this.sun = new THREE.DirectionalLight(0xffffff, 2);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(1024, 1024);
    Object.assign(this.sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 1, far: 300 });
    s.add(this.hemi, this.sun, this.sun.target);
    const pos = [];
    for (let i = 0; i < 500; i++) { const a = rnd() * 6.283, e = .15 + rnd() * 1.3; pos.push(Math.cos(a) * Math.cos(e) * 450, Math.sin(e) * 450, Math.sin(a) * Math.cos(e) * 450); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, fog: false, transparent: true }));
    s.add(this.stars);
    const rp = [];
    for (let i = 0; i < 900; i++) { const x = (rnd() - .5) * 90, y = rnd() * 40, z = (rnd() - .5) * 90; rp.push(x, y, z, x, y - 1.2, z); }
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3));
    this.drops = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: 0xaecbe8, transparent: true, opacity: .55 }));
    this.drops.visible = false; s.add(this.drops);
  }
  update(dt, focus) {
    this.time = (this.time + dt / 25) % 24;
    const day = Math.max(0, Math.min(1, Math.sin((this.time - 6) / 12 * Math.PI) * 1.8 + .15));
    const dusk = Math.max(0, 1 - Math.min(Math.abs(this.time - 6.4), Math.abs(this.time - 18)) / 1.8);
    const c = new THREE.Color(0x0b1030).lerp(new THREE.Color(0x87c8ff), day).lerp(new THREE.Color(0xff8a5c), dusk * .75);
    if (this.rain) c.lerp(new THREE.Color(0x4b5668), .7);
    this.scene.background.copy(c); this.scene.fog.color.copy(c);
    this.scene.fog.far = this.rain ? 240 : 420; this.scene.fog.near = this.rain ? 50 : 120;
    this.hemi.intensity = .45 + day * .9;
    this.sun.intensity = (.15 + day * 1.9) * (this.rain ? .45 : 1);
    this.sun.color.set(0xffffff).lerp(new THREE.Color(0xffa766), dusk);
    this.sun.position.set(focus.x + 60, 100, focus.z + 40); this.sun.target.position.set(focus.x, 0, focus.z);
    for (const m of this.buildingMats) m.emissiveIntensity = (1 - day) * .95;
    this.lampMat.emissiveIntensity = (1 - day) * 2;
    this.night = day < .5;
    this.stars.material.opacity = Math.max(0, 1 - day * 2); this.stars.position.set(focus.x, 0, focus.z);
    this.drops.visible = this.rain;
    if (this.rain) this.drops.position.set(focus.x, -((performance.now() / 25) % 20), focus.z);
    this.roadMat.roughness = this.rain ? .35 : .9;
    this.sea.position.y = -.6 + Math.sin(performance.now() / 900) * .12;
  }
}
