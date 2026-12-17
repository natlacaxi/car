// Extras V8 : tours visitables (appartements, locataires), hélicoptère, bombes, campagne géante, foules
import * as THREE from '../vendor/three.module.js';
import { Walker } from './entities.js';
import { mergeGeometries } from '../vendor/addons/utils/BufferGeometryUtils.js';
import { LOW } from './quality.js';
import { createVenues } from './venues.js';
import { applyPBR, applyBark, applyLeaves } from './pbr.js';

const FLOORS = [.3, 7, 14, 21], ROOF = 28, R = 13.5;

// Construit la campagne : routes sinueuses dans tous les sens, villages, forêts, champs
export function buildCountry(w, { mat, rnd, node }) {
  const S = w.scene, asphalt = w.roadMat, line = mat(0xdedede);
  const grass = new THREE.MeshStandardMaterial({ color: 0x5a9a43, roughness: 1 }), N = 2450, M = 424;
  for (const [x0, x1, z0, z1] of [[-N, N, -N, -M], [-N, -M, -M, M], [M, N, -M, M], [-N, -M, M, N], [M, N, M, N]]) {
    const g = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2), grass);
    g.position.set((x0 + x1) / 2, -.09, (z0 + z1) / 2); g.receiveShadow = true; S.add(g);
  }
  const free = (x, z) => !(Math.abs(x) < 440 && Math.abs(z) < 440) && !(Math.abs(x) < 440 && z > 0) && Math.abs(x) < N - 20 && Math.abs(z) < N - 20;
  const road = (x, z, a, len) => { (w.countryRoads ||= []).push([x - Math.sin(a) * len / 2, z - Math.cos(a) * len / 2, x + Math.sin(a) * len / 2, z + Math.cos(a) * len / 2, 11]); w.put(asphalt, new THREE.BoxGeometry(11, .05, len + 1), x, .04, z, a); w.put(line, new THREE.BoxGeometry(.3, .06, len * .5), x, .05, z, a); };
  const spots = [];   // (les routes aléatoires ont été supprimées : le réseau routier est tracé proprement dans country.js)
  const walls = [mat(0xe8dcc4), mat(0xd9a77f), mat(0xc9d3dd), mat(0xe6c7a1)], roofs = [mat(0xa4452f), mat(0x7a3b2c), mat(0x555b66)];
  roofs.forEach(m => applyPBR(m, 'roof', { repeat: 1.8, normal: 1.1, rough: .94, metal: 0 }).catch(() => {}));
  const house = (x, z, a) => {
    const sx = 7 + rnd() * 5, sz = 6 + rnd() * 4, h = 4 + rnd() * 3, m = walls[Math.floor(rnd() * 4)];
    const roof = roofs[Math.floor(rnd() * 3)], trim = mat(0xf0e8d8), glass = mat(0x426b83, { roughness: .2, metalness: .15 }), door = mat(0x65432e), stone = mat(0xb9ad98);
    const B = (mt, dx, dy, dz, px, py, pz, ry = a) => w.put(mt, new THREE.BoxGeometry(dx, dy, dz), px, py, pz, ry, true);
    B(stone, sx + .5, .35, sz + .5, x, .18, z);
    B(m, sx, h, sz, x, h / 2 + .35, z);
    // Porte d'entrée, encadrements, appuis et fenêtres vitrées.
    const front = z + Math.cos(a) * (sz / 2 + .08), sideX = x + Math.sin(a) * (sz / 2 + .08);
    const place = (lx, lz) => [x + lx * Math.cos(a) + lz * Math.sin(a), z - lx * Math.sin(a) + lz * Math.cos(a)];
    const [dx, dz] = place(-sx * .18, sz / 2 + .12);
    B(door, 1.15, 2.35, .12, dx, 1.52, dz);
    for (const wx of [-sx * .3, sx * .3]) {
      const [qx, qz] = place(wx, sz / 2 + .12);
      B(trim, 1.45, 1.4, .18, qx, 2.65, qz); B(glass, 1.12, 1.08, .2, qx, 2.65, qz + .025);
      B(trim, 1.55, .14, .28, qx, 3.4, qz); B(trim, 1.55, .14, .28, qx, 1.9, qz);
    }
    w.put(roof, new THREE.ConeGeometry(Math.max(sx, sz) * .76, 2.8, 4), x, h + 1.75, z, a + Math.PI / 4, true);
    const [cx, cz] = place(sx * .3, -sz * .18); B(mat(0x81776d), .7, 1.9, .7, cx, h + .85, cz);
    B(trim, 2.5, .22, 1.6, ...place(0, sz * .68));
    const c = Math.max(sx, sz) / 2 + .8; w.addSolid(x - c, x + c, z - c, z + c, h + 1);
  };
  const trunk = mat(0x6b4a2f), leaf = [mat(0x2f6b2a, { flatShading: true }), mat(0x3c7d34, { flatShading: true }), mat(0x4f8a3a, { flatShading: true })];
  applyBark(trunk).catch(() => {}); leaf.forEach(m => applyLeaves(m).catch(() => {}));
  for (let i = 0; i < (LOW ? 200 : 450); i++) {                    // forêts
    const x = (rnd() - .5) * 3200, z = (rnd() - .5) * 3200, s = .9 + rnd() * .9;
    if (!free(x, z)) continue;
    w.put(trunk, new THREE.CylinderGeometry(.3 * s, .4 * s, 4 * s, 6), x, 2 * s, z);
    w.put(leaf[i % 3], new THREE.IcosahedronGeometry(2.6 * s, 0), x, 5.4 * s, z, rnd() * 6, true);
    w.addSolid(x - .4, x + .4, z - .4, z + .4, 3);
  }
  const crops = [mat(0xd8b84a), mat(0x8a6a3c), mat(0x7ab24a), mat(0xb59a3b)];
  for (let i = 0; i < 150; i++) { const x = (rnd() - .5) * 4500, z = (rnd() - .5) * 4500; if (free(x, z)) w.put(crops[i % 4], new THREE.BoxGeometry(40 + rnd() * 50, .05, 30 + rnd() * 40), x, .02, z, rnd() * 3); }
}

export function createExtras({ scene, world, particles, sound, G, save, persist, toast, getPlayer, damage, walkers, setWanted, dist, giveCar }) {
  const P = getPlayer, towers = [], bombs = [], state = { flying: false, cheat: [] };
  const wall = new THREE.MeshStandardMaterial({ color: 0xc9b79b, roughness: .8 }), glass = new THREE.MeshStandardMaterial({ color: 0x1d3a55, emissive: 0x1a2b3d, roughness: .2, metalness: .5 });
  const slab = new THREE.MeshStandardMaterial({ color: 0x8c8378, roughness: .9 }), inner = new THREE.MeshStandardMaterial({ color: 0xe4ddd0, roughness: .9 });
  const furn = [0x7a3f3f, 0x3f5f7a, 0x4f7a4a].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: .8 }));
  const metal = new THREE.MeshStandardMaterial({ color: 0x9aa0a8, metalness: .6, roughness: .4 });
  const Mt = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .8, ...o });
  const doorM = Mt(0x6b4a2f), glassDoor = Mt(0x9ed0e6, { transparent: true, opacity: .4, roughness: .1, metalness: .4 }), stoneM = Mt(0xb9b4a8), dark = Mt(0x2b2e35), white = Mt(0xf2f2f2), wood = Mt(0x7a5232);
  const bedM = Mt(0x3f5f7a), sofa = Mt(0x7a3f3f), rug = Mt(0xa4503f), green = Mt(0x3c7d34), screen = new THREE.MeshBasicMaterial({ color: 0x3a6fd8 }), lightM = new THREE.MeshBasicMaterial({ color: 0xfff3d6 });
  const frameM = Mt(0x3b2a1a), artM = [Mt(0xd9534f), Mt(0x4a90d9), Mt(0xe6b800)];
  // Sols texturés : parquet (chambres, salon, bureau) et carrelage (cuisine, salle de bain) ; mur d'accent coloré par pièce
  const cTex = (rx, ry, draw) => { const c = document.createElement('canvas'); c.width = c.height = 256; draw(c.getContext('2d'), 256); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const parquet = (base, rx, ry) => cTex(rx, ry, (g, S) => { for (let r = 0; r < 8; r++) for (let k = 0; k < 4; k++) { const sh = (Math.sin(r * 12.9 + k * 7.1) * .5 + .5) * 26 - 13; g.fillStyle = `rgb(${base[0] + sh},${base[1] + sh * .8},${base[2] + sh * .6})`; g.fillRect(((k + (r % 2) * .5) * S / 4) % S, r * S / 8, S / 4 - 1.5, S / 8 - 1.5); g.fillRect(((k + (r % 2) * .5) * S / 4) % S - S, r * S / 8, S / 4 - 1.5, S / 8 - 1.5); } });
  const carrel = (a, b, rx, ry) => cTex(rx, ry, (g, S) => { for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = (x + y) % 2 ? a : b; g.fillRect(x * S / 4 + 1, y * S / 4 + 1, S / 4 - 2, S / 4 - 2); } });
  const fl = (map, o = {}) => new THREE.MeshStandardMaterial({ map, roughness: .55, ...o });
  const floors = { chambre: fl(parquet([190, 150, 105], 5, 4)), salon: fl(parquet([140, 100, 62], 6, 4.5)), cuisine: fl(carrel('#e7e2d6', '#c9c2b2', 5, 4.5), { roughness: .3 }), bain: fl(carrel('#bcd7e6', '#8fb7cf', 4, 4.5), { roughness: .25 }), bureau: fl(parquet([105, 112, 124], 5, 4.5)) };
  const accentWall = { chambre: Mt(0x7b9bbf), salon: Mt(0xc7765a), cuisine: Mt(0xe3c76d), bain: Mt(0x7fb6a8), bureau: Mt(0x6c7f6a) };
  const add = (g, m, sx, sy, sz, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  const solid = (t, x0, x1, z0, z1, h = 30) => { world.addSolid(t.x + x0, t.x + x1, t.z + z0, t.z + z1, h); t.solids.push(world.solids.get(world.key(t.x + (x0 + x1) / 2, t.z + (z0 + z1) / 2)).at(-1)); };

  function tower(x, z, heli) {
    const t = { x, z, g: new THREE.Group(), solids: [], tenants: [], cols: [], dead: false }, bag = new Map(); scene.add(t.g);
    const bx = (m, sx, sy, sz, px, py, pz) => { const g = new THREE.BoxGeometry(sx, sy, sz).translate(x + px, py, z + pz); if (!bag.has(m)) bag.set(m, []); bag.get(m).push(g); };
    const so = (x0, x1, z0, z1, h = 30) => { world.addSolid(x + x0, x + x1, z + z0, z + z1, h); const s = world.solids.get(world.key(x + (x0 + x1) / 2, z + (z0 + z1) / 2)).at(-1); t.solids.push(s); return s; };
    const mesh = (m, sx, sy, sz, px, py, pz) => add(t.g, m, sx, sy, sz, x + px, py, z + pz);
    const DW = 3.4, F0 = FLOORS[0];
    // Portes coulissantes : une colonne par porte (un battant par étage), la collision s'ouvre quand on s'approche
    const leaf = (a, fixed, c, f, w, m, off) => {
      const key = a + fixed + ',' + c; let col = t.cols.find(k => k.key === key);
      if (!col) { const s = a === 'z' ? so(fixed - .3, fixed + .3, c - w / 2, c + w / 2, 5) : so(c - w / 2, c + w / 2, fixed - .3, fixed + .3, 5); col = { key, a, fixed, c, w, s, b: { minX: s.minX, maxX: s.maxX }, leaves: [] }; t.cols.push(col); }
      const l = a === 'z' ? mesh(m, .16, 4.6, w - .1, fixed + off, f + 2.3, c) : mesh(m, w - .1, 4.6, .16, c, f + 2.3, fixed + off);
      col.leaves.push({ l, f, open: 0, base: a === 'z' ? l.position.z : l.position.x });
    };
    const wallLine = (a, fixed, lo, hi, gaps, f) => {
      let cur = lo;
      const seg = (u0, u1) => { const l = u1 - u0; if (l < .1) return; const c = (u0 + u1) / 2;
        if (a === 'z') { bx(inner, .5, 6, l, fixed, f + 3, c); if (f === F0) so(fixed - .25, fixed + .25, u0, u1, 6); }
        else { bx(inner, l, 6, .5, c, f + 3, fixed); if (f === F0) so(u0, u1, fixed - .25, fixed + .25, 6); } };
      for (const c of gaps) { seg(cur, c - DW / 2); cur = c + DW / 2;
        if (a === 'z') bx(inner, .5, 1.4, DW, fixed, f + 5.3, c); else bx(inner, DW, 1.4, .5, c, f + 5.3, fixed);
        leaf(a, fixed, c, f, DW, doorM, .32); }
      seg(cur, hi);
    };
    const furnish = (type, cx, cz, hw, hd, f) => {
      const b = (m, sx, sy, sz, dx, dy, dz) => bx(m, sx, sy, sz, cx + dx, f + dy, cz + dz);
      b(floors[type], hw * 2 - .3, .06, hd * 2 - .3, 0, 0, 0); b(lightM, 2, .08, 2, 0, 5.9, 0);
      // Détails communs : plinthes, tableau, plafonnier encadré
      for (const sg of [-1, 1]) { b(wood, hw * 2 - .5, .22, .08, 0, .12, sg * (hd - .2)); b(wood, .08, .22, hd * 2 - .5, sg * (hw - .2), .12, 0); }
      b(accentWall[type], hw * 2 - .4, 4.6, .05, 0, 2.3, -hd + .27);   // mur d'accent
      for (const sg of [-1, 1]) b(Mt(0xf6f1e6), .4, 5.6, .5, sg * (hw - .3), 2.8, -hd + .3);   // piliers clairs
      b(frameM, 1.5, 1, .06, 0, 3.4, -hd + .32); b(artM[(Math.abs(Math.round(cx + cz)) % 3)], 1.3, .8, .07, 0, 3.4, -hd + .33); b(frameM, 2.6, .12, 2.6, 0, 5.95, 0);
      if (type === 'salon') { b(wood, .5, 2.4, 2.6, hw - .5, 1.2, 0); for (let k = 0; k < 6; k++) b(artM[k % 3], .12, .5, .4, hw - .8, .9 + (k % 3) * .7, -.9 + Math.floor(k / 3) * 1.8); b(dark, .1, 1.7, .1, -hw + .8, .85, hd - .8); b(lightM, .55, .4, .55, -hw + .8, 1.8, hd - .8); }
      if (type === 'cuisine') { b(wood, 1.7, .8, 1.7, -hw + 2.2, .4, hd - 2); for (const [ex2, ez] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) b(wood, .5, .5, .5, -hw + 2.2 + ex2 * 1.3, .25, hd - 2 + ez * 1.3); b(metal, 1.4, .6, .8, 0, 3.2, -hd + .7); b(white, hw * 2 - 1.8, 1, .6, 0, 2.8, -hd + .5); }
      if (type === 'chambre') { for (const sg of [-1, 1]) { b(wood, .6, .55, .6, -hw + 2.4 + sg * 1.6, .3, -hd + .6); b(lightM, .35, .35, .35, -hw + 2.4 + sg * 1.6, .85, -hd + .6); } b(artM[1], 1.2, 1.3, .12, hw - 1.4, 2.4, hd - .35); }
      if (type === 'bain') { b(glassDoor, 1.5, .9, .05, 0, 2.3, -hd + .3); b(glassDoor, 1.7, 2.3, .06, hw - 1.3, 1.15, -hd + 2.1); b(white, .55, .7, .55, hw - 1, .4, hd - 1); }
      if (type === 'bureau') { b(wood, .5, 2.2, 2.6, -hw + .5, 1.1, 0); for (let k = 0; k < 5; k++) b(artM[k % 3], .12, .5, .4, -hw + .85, .8 + (k % 3) * .7, -.8 + Math.floor(k / 3) * 1.6); b(dark, .8, .1, .8, 0, .6, -hd + 2.3); }
      if (type === 'chambre') { b(bedM, 2.2, .55, 3.4, -hw + 2.4, .3, -hd + 2.3); b(white, 2, .22, 1, -hw + 2.4, .7, -hd + .9); b(wood, 1, .6, .8, -hw + 4, .3, -hd + 1); b(wood, 2.6, 3, .8, hw - 2, 1.5, -hd + .8); b(rug, 4, .02, 3, 0, .05, 1); }
      else if (type === 'salon') { b(sofa, 3.6, .9, 1.2, 0, .45, hd - 1.2); b(wood, 2.2, .45, 1.1, 0, .22, .2); b(rug, 5, .02, 3.4, 0, .05, .2); b(dark, 2.4, 1.2, .3, 0, 1.1, -hd + .5); b(screen, 2.1, 1, .1, 0, 1.1, -hd + .72); b(green, .7, 1.6, .7, hw - 1, .8, hd - 1); b(sofa, 1.2, .9, 2.6, -hw + 1.2, .45, 0); }
      else if (type === 'cuisine') { b(white, hw * 2 - 1.6, .95, .9, 0, .48, -hd + .6); b(white, 1.2, 2.2, 1, hw - 1.1, 1.1, hd - 1.1); b(wood, 2.4, .8, 1.4, 0, .4, .9); for (const e of [-1, 1]) b(dark, .6, .5, .6, e * 1.7, .25, .9); }
      else if (type === 'bain') { b(white, 2.4, .7, 1.1, -hw + 1.6, .35, -hd + .8); b(white, .9, .9, .6, hw - 1, .45, -hd + .6); b(white, .7, .8, .9, 0, .4, hd - 1); b(rug, 2, .02, 1.6, 0, .05, 0); }
      else { b(wood, 2.6, .8, 1.2, 0, .4, -hd + 1); b(dark, .9, .5, .9, 0, .25, -hd + 2.3); b(screen, .8, .5, .1, 0, 1.1, -hd + .7); b(wood, 1.2, 2.6, .5, hw - 1, 1.3, -hd + .5); b(rug, 3, .02, 3, 0, .05, 1); }
    };
    // Coque, fenêtres et perron d'entrée
    bx(wall, 1, ROOF, 28, -14, ROOF / 2, 0); bx(wall, 1, ROOF, 28, 14, ROOF / 2, 0); bx(wall, 29, ROOF, 1, 0, ROOF / 2, -14);
    bx(wall, 1, ROOF, 1, -13.5, ROOF / 2, 14); bx(wall, 23, ROOF, 1, 2.5, ROOF / 2, 14); bx(wall, 4, ROOF - 5, 1, -11, 5 + (ROOF - 5) / 2, 14);
    so(-14.5, -13.5, -14.5, 14.5); so(13.5, 14.5, -14.5, 14.5); so(-14, 14, -14.5, -13.5); so(-14, -13, 13.5, 14.5); so(-9, 14, 13.5, 14.5);
    bx(stoneM, 6.4, .3, 3.6, -11, .15, 15.8); bx(stoneM, 6.4, .15, 1.3, -11, .075, 18.25); bx(dark, 7.6, .35, 4.6, -11, 5.2, 16.2);
    for (const e of [-1, 1]) { bx(wall, .5, 5, .5, -11 + e * 3, 2.5, 17.3); so(-11 + e * 3 - .25, -11 + e * 3 + .25, 17.05, 17.55, 5); }
    bx(lightM, 1.2, .2, .5, -11, 4.85, 13.6);
    leaf('x', 14, -11, F0, 4, glassDoor, -.35);
    const R6 = [['chambre', -3, -9, 6, 4.5], ['bain', 8.25, -9, 5.25, 4.5], ['salon', -3, 0, 6, 4.5], ['cuisine', 8.25, 0, 5.25, 4.5], ['bureau', -3, 9, 6, 4.5], ['chambre', 8.25, 9, 5.25, 4.5]];
    FLOORS.forEach(f => {
      for (const [sx, sz, rx, rz] of [[28.2, 0, 0, 14.1], [28.2, 0, 0, -14.1], [0, 28.2, 14.1, 0], [0, 28.2, -14.1, 0]]) if (!(f === F0 && rz === 14.1)) bx(glass, sx || .3, 2.4, sz || .3, rx, f + 3.6, rz);
      if (f > 1) bx(slab, 22.6, .5, 28, 2.45, f - .25, 0);
      for (const r of R6) furnish(r[0], r[1], r[2], r[3], r[4], f);
      wallLine('z', -9, -13.5, 13.5, [-6.5, 0, 6.8, 11.5], f); wallLine('z', 3, -13.5, 13.5, [-9, 0, 9], f);
      wallLine('x', -4.5, -9, 13.5, [-5, 8], f); wallLine('x', 4.5, -9, 13.5, [-5, 8], f);
      for (const [fx, fz] of [[-3, 0], [8.25, 9], [-3, -9]]) {       // un locataire dans trois pièces par étage
        const p = new Walker(scene, { x: x + fx, z: z + fz, half: 0 });
        Object.assign(p, { x: x + fx + 1.5, z: z + fz + 1.2, fy: f, tenant: t });
        p.update = function (dt) {
          const pl = P(); this.y = this.fy;
          if (this.down > 0) { this.down -= dt; this.animate(dt, 0); this.rig.rotation.x = -1.45; this.rig.position.y = .2; if (this.down <= 0) { this.x = this.z = 1e5; this.group.visible = false; } return false; }
          this.cap = Math.atan2(pl.x - this.x, pl.z - this.z); this.animate(dt, 0);
          if ((pl.aim || 0) > .1 && Math.abs(pl.y - this.fy) < 3 && Math.hypot(pl.x - this.x, pl.z - this.z) < 9) { this.arms[0][0].rotation.x = this.arms[1][0].rotation.x = -2.9; this.arms[0][1].rotation.x = this.arms[1][1].rotation.x = -.3; }
          return false;
        };
        walkers.push(p); t.tenants.push(p);
      }
    });
    bx(wall, 28, 1, 28, 0, ROOF - .5, 0);
    // Escalier : vraies marches (nez de marche métallique), limons latéraux, mains courantes, paliers colorés à chaque étage
    { const N = 56, run = 26 / N, rise = 28 / 26, tread = Mt(0x9a948a, { roughness: .9 }), nose = Mt(0xd8a21a), limon = Mt(0x3a3d45);
      for (let i = 0; i < N; i++) {
        const dz = 13 - (i + .5) * run, top = (13 - dz) * rise;
        bx(tread, 3.4, .5, run + .02, -11, top - .25, dz); bx(nose, 3.4, .07, .1, -11, top + .01, dz + run / 2 - .05);
        if (i % 4 === 0) for (const e of [-1, 1]) bx(metal, .07, 1.05, .07, -11 + e * 1.66, top + .5, dz);
      }
      for (const e of [-1, 1]) {
        const lim = mesh(limon, .18, .6, Math.hypot(26, 28), -11 + e * 1.8, 14, 0); lim.rotation.x = Math.atan2(28, 26);
        const rail = mesh(metal, .09, .09, Math.hypot(26, 28), -11 + e * 1.66, 14 + 1.05, 0); rail.rotation.x = Math.atan2(28, 26);
      }
      FLOORS.slice(1).forEach(f => { bx(nose, 3.4, .04, 1.1, -11, f + .02, 13 - f * 26 / 28 + .6); }); }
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
    for (const [m, geos] of bag) { const mm = new THREE.Mesh(mergeGeometries(geos), m); mm.castShadow = mm.receiveShadow = true; t.g.add(mm); geos.forEach(g => g.dispose()); }
    towers.push(t); return t;
  }
  const V = createVenues({ scene, world, save, persist, toast, sound, G, getPlayer, giveCar });
  [[32, 32, true], [-160, -160], [160, -160]].forEach(([x, z, h]) => tower(x, z, h));
  world.landmarks?.push({ name: 'Résidence Talco', x: 32, z: 32 });

  const inTower = (x, z) => towers.find(t => !t.dead && Math.abs(x - t.x) < R && Math.abs(z - t.z) < R);
  // Hauteur du sol : escalier, étages ou sol
  state.groundAt = p => {
    for (const t of towers) if (!t.dead && Math.abs(p.x - (t.x - 11)) < 3.2 && p.z > t.z + 13.5 && p.z < t.z + 18.9 && p.y < 1.5) return p.z < t.z + 17.5 ? .3 : .15;
    const t = inTower(p.x, p.z); if (!t) return world.heightAt(p.x, p.z, p.y || 0);
    const dx = p.x - (t.x - 11), dz = p.z - t.z;
    if (Math.abs(dx) < 1.8 && Math.abs(dz) < 13) return Math.max(.3, Math.min(ROOF, (13 - dz) * 28 / 26));
    return [...FLOORS, ROOF].filter(f => f <= p.y + 1.5).at(-1);
  };
  // ---- Explosions animées : éclair, boule de feu, onde de choc, fumée, débris ----
  const anims = [], sph = new THREE.SphereGeometry(1, 14, 10), ringG = new THREE.RingGeometry(.82, 1, 48).rotateX(-Math.PI / 2), boxG = new THREE.BoxGeometry(1, 1, 1);
  const bm = (c, o = 1, ad = false) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, blending: ad ? THREE.AdditiveBlending : THREE.NormalBlending });
  const fxMesh = (geo, m, x, y, z, fn) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); scene.add(o); let t = 0; anims.push(dt => { t += dt; const done = fn(o, t, dt); if (done) { scene.remove(o); m.dispose(); } return done; }); return o; };
  function debris(x, y, z, n, s, colors, size = .5, speed = 1) {
    for (let i = 0; i < n; i++) {
      const sz = size * (.4 + Math.random() * 1.2) * Math.sqrt(s), a = Math.random() * 6.28, v = (6 + Math.random() * 12) * Math.sqrt(s) * speed, vx = Math.cos(a) * v, vz = Math.sin(a) * v;
      let vy = 7 + Math.random() * 14 * Math.sqrt(s);
      const m = fxMesh(boxG, new THREE.MeshBasicMaterial({ color: colors[i % colors.length], transparent: true }), x, y, z, (o, t, dt) => {
        vy -= 24 * dt; o.position.x += vx * dt; o.position.y += vy * dt; o.position.z += vz * dt; o.rotation.x += dt * 6; o.rotation.z += dt * 5;
        if (o.position.y < sz / 2) { o.position.y = sz / 2; vy *= -.35; }
        if (t > 3) o.material.opacity = Math.max(0, 1 - (t - 3) / 1.2); return t >= 4.2;
      });
      m.scale.set(sz, sz * (.5 + Math.random()), sz * (.6 + Math.random()));
    }
  }
  function explode(x, y, z, s = 1, delay = 0) {
    if (delay > 0) { let t = 0; anims.push(dt => { t += dt; if (t < delay) return false; explode(x, y, z, s); return true; }); return; }
    sound.explosion(s); G.shake = Math.max(G.shake, Math.min(2.4, .45 + s * .4));
    [[0xfff4c2, .95, 2.3, .4], [0xff9a2a, .85, 3.5, .65], [0xc2410c, .7, 4.6, .95]].forEach(([c, o, R, T], n) =>
      fxMesh(sph, bm(c, o), x, y + n * .35 * s, z, (m, t, dt) => { const k = Math.min(1, t / T); m.scale.setScalar(.3 + R * s * Math.sqrt(k)); m.material.opacity = o * (1 - k) ** 1.4; m.position.y += dt * 1.6 * s; return t >= T; }));
    fxMesh(sph, bm(0xffffff, .9, true), x, y + .5, z, (m, t) => { const k = Math.min(1, t / .18); m.scale.setScalar(2 + 7 * s * k); m.material.opacity = .9 * (1 - k); return t >= .18; });
    fxMesh(ringG, bm(0xffe2b0, .8, true), x, .3, z, (m, t) => { const k = Math.min(1, t / .8); m.scale.setScalar(1 + 15 * s * k); m.material.opacity = .8 * (1 - k); return t >= .8; });
    for (let i = 0; i < Math.min(14, 4 + 3 * s); i++) {
      const T = 2.2 + Math.random() * 1.6, vy = 2 + Math.random() * 3, R = (1.4 + Math.random() * 1.6) * s, ox = (Math.random() - .5) * 2.4 * s, oz = (Math.random() - .5) * 2.4 * s;
      fxMesh(sph, bm(0x25252a, .6), x + ox, y + .5, z + oz, (m, t, dt) => { const k = Math.min(1, t / T); m.scale.setScalar(.6 + R * k); m.position.y += vy * dt * (1 - k * .6); m.material.opacity = .6 * (1 - k); return t >= T; });
    }
    debris(x, y, z, Math.min(70, Math.round(10 * s)), s, [0x1b1b1f, 0x3a2a22, 0xb4531a]);
    particles.emit(x, y + .5, z, 0xffb347, 18, 12 * Math.sqrt(s), -.2, 2);
  }
  state.explode = explode;
  const sink = t => {
    if (t.dead) return; t.dead = true; setWanted(5);
    for (const s of t.solids) { s.minX = s.maxX = 1e9; s.h = 0; }
    const pl = P(), d = Math.hypot(pl.x - t.x, pl.z - t.z);
    if (Math.abs(pl.x - t.x) < R + 2 && Math.abs(pl.z - t.z) < R + 2) { damage(70); pl.y = 0; pl.vy = 0; if (state.flying) land(true); } else if (d < 60) damage(Math.round(60 - d));
    for (const p of t.tenants) if (p.down <= 0) p.hit((p.x - t.x) * .5, (p.z - t.z) * .5, true);
    for (const w of walkers) if (w.down <= 0 && Math.hypot(w.x - t.x, w.z - t.z) < 55) w.hit((w.x - t.x) * .6, (w.z - t.z) * .6, true);
    if (t.heli) { state.heli.visible = false; if (state.flying) land(true); }
    // la tour saute, puis s'effondre dans une série d'explosions avec une pluie de gravats
    explode(t.x, 2, t.z, 4.5); [8, 15, 22].forEach((h, i) => explode(t.x + (i - 1) * 4, h, t.z + (1 - i) * 3, 3.6, .15 + i * .18));
    debris(t.x, 12, t.z, 60, 6, [0xc9b79b, 0xe4ddd0, 0x8c8378, 0x1d3a55], 1.4, 1.5);
    anims.push((() => { let tm = 0, vy = 11, big = false; return dt => {
      tm += dt; vy -= 26 * dt; G.shake = Math.max(G.shake, 1.2);
      t.g.position.set((Math.random() - .5) * .7, Math.max(-36, t.g.position.y + vy * dt), (Math.random() - .5) * .7);
      if (!big && tm > .9) { big = true; explode(t.x, 1, t.z, 6); debris(t.x, 3, t.z, 40, 5, [0xc9b79b, 0x8c8378, 0x3a2a22], 1.2, 1.2);
        for (let i = 0; i < 7; i++) { const R2 = 16 + Math.random() * 8, T = 3 + Math.random() * 1.5, ox = (Math.random() - .5) * 18, oz = (Math.random() - .5) * 18;
          fxMesh(sph, bm(0x9a948a, .55), t.x + ox, 3, t.z + oz, (m, q) => { const k = Math.min(1, q / T); m.scale.setScalar(2 + R2 * k); m.position.y += .05; m.material.opacity = .55 * (1 - k); return q >= T; }); } }
      if (t.g.position.y <= -36) {
        t.g.visible = false; t.g.position.set(0, 0, 0);
        const mat = new THREE.MeshStandardMaterial({ color: 0x4a4540, roughness: 1 });
        for (let i = 0; i < 14; i++) { const b = new THREE.Mesh(boxG, mat); const sx = 3 + Math.random() * 6, sy = .6 + Math.random() * 2.2; b.scale.set(sx, sy, 3 + Math.random() * 6); b.position.set(t.x + (Math.random() - .5) * 22, sy / 2, t.z + (Math.random() - .5) * 22); b.rotation.y = Math.random() * 3; scene.add(b); }
        return true;
      }
      return false; }; })());
    particles.emit(t.x, 8, t.z, 0xff9b2f, 24, 16, -.3, 3);
  };
  function boom(x, z) {
    explode(x, 1, z, 3.2); setWanted(Math.max(G.wanted, 3)); state.onBoom?.(x, z);
    const pl = P(); if (!state.flying) { const d = Math.hypot(pl.x - x, pl.z - z); if (d < 8) damage(60); }
    for (const w of walkers) if (w.down <= 0 && Math.hypot(w.x - x, w.z - z) < 24) { w.hit((w.x - x) * .9, (w.z - z) * .9, true); save.money += 30; }
    for (const t of towers) if (Math.hypot(t.x - x, t.z - z) < 26) sink(t);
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
    if (near()) { setWanted(5); state.flying = true; P().group.visible = false; state.alt = ROOF; state.sp = 0; state.hd = 0; toast('🚁 Maj = descendre · Espace = monter · ZQSD = piloter'); return true; }
    return false;
  };
  state.prompt = () => state.flying ? 'E · Atterrir' : V.prompt() || (near() ? 'E · Piloter l’hélicoptère' : '');   // v41 : l'invite des commerces ne devient plus « Piloter l'hélicoptère »
  state.fly = (dt, ctl) => {
    const h = state.heli; state.hd -= ctl.x * 1.6 * dt; state.sp += (ctl.y * 45 - state.sp) * Math.min(1, dt * 1.2);
    state.alt = Math.max(state.groundAt(h.position) + .2, state.alt + ((ctl.brake ? 14 : 0) - (ctl.boost ? 14 : 0)) * dt);
    h.position.x += Math.sin(state.hd) * state.sp * dt; h.position.z += Math.cos(state.hd) * state.sp * dt; h.position.y = state.alt;
    h.position.x = Math.max(-2350, Math.min(2350, h.position.x)); h.position.z = Math.max(-2350, Math.min(2350, h.position.z));
    h.rotation.set(-state.sp * .004, state.hd, 0, 'YXZ'); G.footCam = state.hd; Object.assign(P(), { x: h.position.x, z: h.position.z, y: state.alt + 2, cap: state.hd, vy: 0 });
  };
  state.update = dt => {
    V.update(dt);
    for (let i = anims.length - 1; i >= 0; i--) if (anims[i](dt)) anims.splice(i, 1);
    const pl = P();
    for (const t of towers) {
      if (t.dead || Math.abs(pl.x - t.x) > 32 || Math.abs(pl.z - t.z) > 32) continue;
      for (const c of t.cols) {
        let any = false; const wx = t.x + (c.a === 'z' ? c.fixed : c.c), wz = t.z + (c.a === 'z' ? c.c : c.fixed);
        for (const lf of c.leaves) {
          const near = Math.abs(pl.y - lf.f) < 3 && Math.hypot(pl.x - wx, pl.z - wz) < 3.6;
          lf.open += ((near ? 1 : 0) - lf.open) * Math.min(1, dt * 6);
          const d = lf.open * (c.w - .2); if (c.a === 'z') lf.l.position.z = lf.base + d; else lf.l.position.x = lf.base + d;
          if (lf.open > .6) any = true;
        }
        if (any) c.s.minX = c.s.maxX = 1e9; else { c.s.minX = c.b.minX; c.s.maxX = c.b.maxX; }
      }
    }
    if (state.rotor) state.rotor.rotation.y += dt * (state.flying ? 40 : 3);
    for (let i = bombs.length - 1; i >= 0; i--) {
      const b = bombs[i]; b.t -= dt; const lit = Math.floor(b.t * 6) % 2 ? 3 : 0; if (lit && !b.lit) sound.beep(); b.lit = !!lit; b.m.material.emissiveIntensity = lit;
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
  // Raccourci caché
  addEventListener('keydown', e => {
    const k = e.key.toLowerCase(); state.cheat.push(k); state.cheat = state.cheat.slice(-4);
    if (state.cheat.join() === 'enter,c,h,enter') { save.money = 999999999; persist(); toast('💰 Argent illimité !'); sound.init?.(); }
  });
  state.reset = () => { if (state.flying) land(true); };
  return state;
}
