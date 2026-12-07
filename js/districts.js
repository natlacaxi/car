// Quartiers autour de la ville : route de ceinture, forêt, plage, fête foraine, stade, port, phare, tour
import * as THREE from '../vendor/three.module.js';
import { applyWater } from './pbr.js';
import { mergeGeometries } from '../vendor/addons/utils/BufferGeometryUtils.js';
import { LOW } from './quality.js';

export function buildDistricts(w, H) {
  const { mat, canvasTexture, grain, rnd, tree, node, LIMIT, awnings } = H;
  const S = w.scene, L = LIMIT + 14, RING = 330, up = [], landmarks = [];
  const pick = a => a[Math.floor(rnd() * a.length)];
  const box = (m, sx, sy, sz, x, y, z, shadow = false) => w.box(m, sx, sy, sz, x, y, z, shadow);
  const solid = (x, z, sx, sz, h) => w.addSolid(x - sx / 2, x + sx / 2, z - sz / 2, z + sz / 2, h);
  const cyl = (m, rt, rb, h, x, y, z, seg = 12, shadow = false) => w.put(m, new THREE.CylinderGeometry(rt, rb, h, seg), x, y, z, 0, shadow);
  const mark = (name, x, z) => landmarks.push({ name, x, z });
  const additive = map => new THREE.MeshBasicMaterial({ map, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0, side: THREE.DoubleSide });
  const radial = canvasTexture(128, (g, s) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, '#ffcc77'); r.addColorStop(1, '#000'); g.fillStyle = r; g.fillRect(0, 0, s, s); });
  const poolM = additive(radial), lampM = new THREE.MeshStandardMaterial({ color: 0xfff1c0, emissive: 0xffc35b, emissiveIntensity: 0 });
  const dark = mat(0x2b2e35, { metalness: .5 }), white = mat(0xe8e8e8), concrete = mat(0x8d8f94);

  /* ---------- Sol, mer et plage ---------- */
  const grass = new THREE.MeshStandardMaterial({ map: canvasTexture(256, (g, s) => grain(g, s, '#4a8c3d', .25, 8000), L / 5), roughness: 1 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(L * 2, L * 2).rotateX(-Math.PI / 2), grass);
  ground.position.y = -.07; ground.receiveShadow = true; S.add(ground);
  const sandMap = canvasTexture(256, (g, s) => grain(g, s, '#e2cc98', .14, 6000), 40);
  const sandM = new THREE.MeshStandardMaterial({ map: sandMap, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const beach = new THREE.Mesh(new THREE.PlaneGeometry(L * 2, L - 345).rotateX(-Math.PI / 2), sandM);
  beach.position.set(0, -.06, (L + 345) / 2); beach.receiveShadow = true; S.add(beach);
  const wet = new THREE.Mesh(new THREE.PlaneGeometry(L * 2, 12).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xb59f6c, roughness: .5, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
  wet.position.set(0, -.05, L - 6); S.add(wet);
  const foam = new THREE.Mesh(new THREE.PlaneGeometry(L * 2, 7).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .4, depthWrite: false }));
  foam.position.y = -.45; S.add(foam);
  // Vagues : une carte de relief qui défile sur la mer
  const nc = document.createElement('canvas'); nc.width = nc.height = 128;
  const ng = nc.getContext('2d'), img = ng.createImageData(128, 128), TAU = Math.PI * 2;
  const hgt = (x, y) => Math.sin(x / 128 * TAU * 3) * .5 + Math.sin(y / 128 * TAU * 4 + x / 128 * TAU) * .5 + Math.sin((x + y) / 128 * TAU * 7) * .25;
  for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
    const nx = -(hgt(x + 1, y) - hgt(x - 1, y)) * .9, ny = -(hgt(x, y + 1) - hgt(x, y - 1)) * .9, l = Math.hypot(nx, ny, 1), i = (y * 128 + x) * 4;
    img.data.set([(nx / l * .5 + .5) * 255, (ny / l * .5 + .5) * 255, (1 / l * .5 + .5) * 255, 255], i);
  }
  ng.putImageData(img, 0, 0);
  let seaTex = new THREE.CanvasTexture(nc); seaTex.wrapS = seaTex.wrapT = THREE.RepeatWrapping; seaTex.repeat.set(170, 170);
  w.sea.material.normalMap = seaTex; w.sea.material.normalScale.set(.5, .5); w.sea.material.needsUpdate = true;
  applyWater(w.sea.material, 170).then(t => { if (t) seaTex = t; }).catch(() => {});   // normales d'eau 1k (fichier)

  /* ---------- Route de ceinture et avenues de liaison ---------- */
  const asphalt = mat(0x393c43, { roughness: .85 }), yellow = mat(0xf2c53d), W = 14;
  for (const s of [-1, 1]) {
    box(asphalt, RING * 2 + W, .06, W, 0, .03, s * RING); box(asphalt, W, .06, RING * 2 + W, s * RING, .03, 0);
  }
  for (let i = -4; i <= 4; i++) for (const s of [-1, 1]) {
    box(asphalt, W, .06, 64, node(i), .03, s * 302); box(asphalt, 64, .06, W, s * 302, .03, node(i));
  }
  for (let t = -RING + 8; t < RING; t += 8) for (const s of [-1, 1]) {
    box(yellow, 3.5, .03, .22, t, .085, s * RING); box(yellow, .22, .03, 3.5, s * RING, .085, t);
  }
  const near = t => Math.abs(t - Math.round(t / 64) * 64) < 9;
  for (let t = -RING + 10; t < RING; t += 44) for (const s of [-1, 1]) for (const [x, z] of [[t, s * 321], [s * 321, t]]) {
    if (near(t)) continue;
    cyl(dark, .12, .17, 6.5, x, 3.25, z, 8); box(lampM, .8, .22, .45, x, 6.4, z);
    w.put(poolM, new THREE.PlaneGeometry(11, 11).rotateX(-Math.PI / 2), x, .1, z);
  }

  /* ---------- Forêt autour de la ville ---------- */
  const reserved = [[-420, -338, -125, -15], [235, 420, 340, 420], [-420, 420, 338, 420], [-14, 14, -395, -365]];
  const free = (x, z) => (Math.abs(x) > 347 || Math.abs(z) > 347) && Math.abs(Math.abs(x) - RING) > 12 && Math.abs(Math.abs(z) - RING) > 12
    && !reserved.some(([a, b, c, d]) => x > a && x < b && z > c && z < d);
  for (let n = 0, placed = 0; placed < (LOW ? 60 : 150) && n < 3000; n++) {
    const x = (rnd() * 2 - 1) * (L - 6), z = (rnd() * 2 - 1) * (L - 6);
    if (free(x, z)) { tree(x, z, false); placed++; }
  }

  /* ---------- Plage, promenade et fête foraine ---------- */
  const planks = canvasTexture(128, (g, s) => {
    for (let y = 0; y < 8; y++) { g.fillStyle = `hsl(28, 45%, ${34 + rnd() * 10}%)`; g.fillRect(0, y * 16, s, 15); g.fillStyle = '#2a190b'; g.fillRect(0, y * 16 + 15, s, 1); }
  });
  planks.repeat.set(80, 1);
  const boardwalk = new THREE.MeshStandardMaterial({ map: planks, roughness: .85 });
  box(boardwalk, 645, .16, 7, -87, .08, 352);
  for (let x = -400; x < 235; x += 48) { cyl(dark, .1, .15, 5.5, x, 2.9, 349); box(lampM, .7, .2, .4, x, 5.7, 349.6); w.put(poolM, new THREE.PlaneGeometry(10, 10).rotateX(-Math.PI / 2), x, .2, 352); }
  const hut = (x, z) => {
    box(mat(0xe8e8e8), 2.6, 2.2, 2.6, x, 3.2, z, true); box(mat(0xd63a3a), 2.8, .4, 2.8, x, 4.5, z);
    w.put(mat(0xd63a3a), new THREE.ConeGeometry(2.4, 1.1, 4).rotateY(Math.PI / 4), x, 5.2, z);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(mat(0x7a5232), .22, 2.2, .22, x + sx * 1.1, 1.1, z + sz * 1.1);
    box(mat(0x7a5232), 2.2, .15, 2.2, x, 2.2, z); solid(x, z, 2.8, 2.8, 5);
  };
  hut(-300, 380); hut(-220, 384); hut(60, 378);
  for (let n = 0; n < (LOW ? 10 : 24); n++) {
    const x = -390 + rnd() * 600, z = 364 + rnd() * 40;
    if (x > -175 && x < -85) continue;
    cyl(white, .05, .05, 2.8, x, 1.4, z, 5); w.put(mat(pick([0xe63946, 0x2a9d8f, 0xf4a261, 0x457b9d, 0xe9c46a, 0xd62f8a])), new THREE.ConeGeometry(2.2, .9, 10), x, 2.9, z);
    box(mat(pick([0xffffff, 0x4cc9f0, 0xff6b9d])), 1.1, .05, 2.2, x + 2.2, .05, z + .5);
  }
  for (let n = 0; n < (LOW ? 14 : 30); n++) {
    const x = -400 + rnd() * 625, z = 360 + rnd() * 20;
    if (!(x > -175 && x < -85)) tree(x, z, true);
  }
  mark('Plage', -230, 392);
  // Bar de plage avec toit de chaume
  const thatch = mat(0xc9a45c, { roughness: 1 });
  box(mat(0x8a5a35), 9, 3, 5.5, 20, 1.5, 380, true); w.put(thatch, new THREE.ConeGeometry(7.4, 2.6, 8), 20, 4.4, 380, 0, true); solid(20, 380, 9, 5.5, 4);
  for (let k = -2; k <= 2; k++) { cyl(mat(0x5a3b22), .35, .35, .9, 12 + k * 2.4, .45, 386, 8); cyl(mat(0xe63946), .3, .3, .1, 12 + k * 2.4, .95, 386, 8); }
  mark('Bar de plage', 20, 380);

  // Fête foraine : grande roue et manège
  const FX = -130, FZ = 388, WR = 15, WH = 17.5;
  box(concrete, 52, .2, 30, FX - 15, .1, FZ);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const leg = new THREE.CylinderGeometry(.45, .7, 19.5, 8); leg.rotateZ(sx * .27);
    w.put(mat(0xcfd4dc, { metalness: .5 }), leg, FX + sx * 2.3, 9.7, FZ + sz * 3.2, 0, true);
  }
  solid(FX - 4.4, FZ, 2.4, 8, 10); solid(FX + 4.4, FZ, 2.4, 8, 10);
  const wheel = new THREE.Group(); wheel.position.set(FX, WH, FZ); S.add(wheel);
  const struct = [];
  for (const z of [-2.4, 2.4]) {
    struct.push(new THREE.TorusGeometry(WR, .35, 6, 40).translate(0, 0, z).toNonIndexed());
    for (let i = 0; i < 6; i++) struct.push(new THREE.BoxGeometry(.28, WR * 2, .28).rotateZ(i * Math.PI / 6).translate(0, 0, z).toNonIndexed());
  }
  const wheelMesh = new THREE.Mesh(mergeGeometries(struct), mat(0xe9edf2, { metalness: .5 })); wheelMesh.castShadow = true; wheel.add(wheelMesh);
  const bulbs = [], gondolas = [], n = LOW ? 12 : 24;
  for (let i = 0; i < n; i++) for (const z of [-2.4, 2.4]) { const a = i / n * TAU; bulbs.push(new THREE.SphereGeometry(.28, 6, 5).translate(Math.sin(a) * WR, Math.cos(a) * WR, z).toNonIndexed()); }
  const wheelLightM = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xff66aa, emissiveIntensity: .5 });
  wheel.add(new THREE.Mesh(mergeGeometries(bulbs), wheelLightM));
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * TAU, g = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.7, 3.6), mat(pick([0xe63946, 0x2a9d8f, 0xf4a261, 0x457b9d, 0xe9c46a, 0xd62f8a])));
    g.position.set(Math.sin(a) * WR, Math.cos(a) * WR - 1.1, 0); g.castShadow = true; wheel.add(g); gondolas.push(g);
  }
  const carousel = new THREE.Group(); carousel.position.set(FX - 32, 0, FZ); S.add(carousel);
  const ride = new THREE.Mesh(new THREE.CylinderGeometry(6, 6, .5, 20), mat(0xf4efe6)); ride.position.y = .45; carousel.add(ride);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(7.4, 3, 20), mat(0xd62f8a)); roof.position.y = 6.2; roof.castShadow = true; carousel.add(roof);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(.9, .9, 5, 10), mat(0xf6c453)); hub.position.y = 3; carousel.add(hub);
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * TAU, p = new THREE.Group(); p.position.set(Math.sin(a) * 4.3, 0, Math.cos(a) * 4.3); carousel.add(p);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.09, .09, 5, 6), mat(0xf6c453, { metalness: .6 })); pole.position.y = 2.9; p.add(pole);
    const horse = new THREE.Mesh(new THREE.BoxGeometry(.7, 1.1, 1.8), mat(pick([0xffffff, 0x8b5a2b, 0x222222, 0xe9c46a]))); horse.position.y = 2.4; horse.userData.i = i; p.add(horse);
  }
  solid(FX - 32, FZ, 12.5, 12.5, 7);
  for (let i = 0; i < 4; i++) { const x = FX + 12 + i * 7; box(mat(pick([0xd63a3a, 0x2a9d8f, 0xf4a261, 0x457b9d])), 4.5, 2.6, 3.4, x, 1.5, FZ + 10, true); box(mat(0xf4efe6), 5, .3, 4, x, 3, FZ + 10); solid(x, FZ + 10, 4.5, 3.4, 3); }
  mark('Fête foraine', FX - 15, FZ);

  /* ---------- Stade (entrée au sud) ---------- */
  const SX = -377, SZ = -70;
  const pc = document.createElement('canvas'); pc.width = 256; pc.height = 512; const pg = pc.getContext('2d');
  pg.fillStyle = '#3f9a45'; pg.fillRect(0, 0, 256, 512);
  for (let y = 0; y < 512; y += 64) { pg.fillStyle = y % 128 ? '#3a9140' : '#44a04b'; pg.fillRect(0, y, 256, 64); }
  pg.strokeStyle = '#ffffffd0'; pg.lineWidth = 5; pg.strokeRect(14, 14, 228, 484);
  pg.beginPath(); pg.moveTo(14, 256); pg.lineTo(242, 256); pg.stroke(); pg.beginPath(); pg.arc(128, 256, 38, 0, 7); pg.stroke();
  pg.strokeRect(64, 14, 128, 70); pg.strokeRect(64, 428, 128, 70);
  const pt = new THREE.CanvasTexture(pc); pt.colorSpace = THREE.SRGBColorSpace;
  const pitch = new THREE.Mesh(new THREE.PlaneGeometry(28, 68).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: pt, roughness: 1 }));
  pitch.position.set(SX, .08, SZ); pitch.receiveShadow = true; S.add(pitch);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(40, 80).rotateX(-Math.PI / 2), additive(radial)); glow.position.set(SX, .2, SZ); S.add(glow);
  const seat = [mat(0x1d4ed8), mat(0xe5e7eb)];
  const stand = (cx, cz, along, dir) => { // dir : 0 = côté ouest, 1 = côté est, 2 = fond nord
    for (let i = 0; i < 4; i++) {
      const th = 2.5, h = 2.2 + i * 2.2, off = 2 + th / 2 + i * th;
      if (dir < 2) box(seat[i % 2], th, h, along, cx + (dir ? 1 : -1) * (14 + off), h / 2, cz, true);
      else box(seat[i % 2], along, h, th, cx, h / 2, cz - 34 - off, true);
    }
    if (dir < 2) solid(cx + (dir ? 1 : -1) * 26, cz, 12, along, 9); else solid(cx, cz - 46, along, 12, 9);
  };
  stand(SX, SZ, 94, 0); stand(SX, SZ, 94, 1); stand(SX, SZ, 40, 2);
  const floodM = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4d6, emissiveIntensity: 0 });
  for (const [x, z] of [[SX - 31, SZ - 47], [SX + 31, SZ - 47], [SX - 31, SZ + 47], [SX + 31, SZ + 47]]) { cyl(dark, .25, .4, 24, x, 12, z, 8, true); box(floodM, 6, 2.2, .8, x, 24.5, z); solid(x, z, .8, .8, 24); }
  mark('Stade', SX, SZ);

  /* ---------- Port : quai, entrepôt, conteneurs, grues, bateaux ---------- */
  box(concrete, 170, .4, 62, 330, .2, 384);
  for (let x = 250; x <= 410; x += 10) cyl(mat(0xe8b923), .3, .3, .7, x, .75, 412, 8);
  box(mat(0xb9bec6), 28, 9, 16, 276, 4.9, 363, true); box(mat(0x3a3d45), 29, .6, 17, 276, 9.6, 363, true); solid(276, 363, 28, 16, 10);
  box(mat(0xaeb3bb), 26, 8, 16, 408, 4.4, 363, true); box(mat(0x3a3d45), 27, .6, 17, 408, 8.7, 363, true); solid(408, 363, 26, 16, 9);
  for (let c = 0; c < 5; c++) for (let r = 0; r < 2; r++) {
    const levels = 1 + Math.floor(rnd() * 3), x = 350 + c * 7.2, z = 376 + r * 3.4;
    for (let l = 0; l < levels; l++) box(pick(awnings), 7, 2.8, 2.9, x, .4 + 1.4 + l * 2.85, z, true);
    solid(x, z, 7, 2.9, levels * 3);
  }
  const craneM = mat(0xe8a317);
  for (const cx of [330, 392]) {
    for (const sx of [-1, 1]) for (const dz of [-4, 4]) { box(craneM, 1.2, 32, 1.2, cx + sx * 8, 16.4, 396 + dz, true); solid(cx + sx * 8, 396 + dz, 1.4, 1.4, 32); }
    box(craneM, 18, 1.6, 12, cx, 32.4, 396, true); box(craneM, 1.6, 1.6, 54, cx, 33, 420, true);
    box(mat(0xdddddd), 3, 3, 3, cx, 30, 405);
  }
  box(white, 3, 2, 3, 300, 1.4, 396); mark('Port', 330, 392);
  const hullMats = [0x1f3a5f, 0xf4f4f4, 0x9b2226, 0x2a6f6a];
  const boats = [];
  const yacht = (x, z, len, color, ry = 0) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; S.add(g);
    const add = (geo, m, y, zz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(0, y, zz); o.castShadow = true; g.add(o); return o; };
    add(new THREE.BoxGeometry(len * .32, 1.7, len), mat(color), .3);
    add(new THREE.ConeGeometry(len * .16, len * .3, 4).rotateX(Math.PI / 2).rotateZ(Math.PI / 4), mat(color), .3, len * .62).scale.set(1, .6, 1);
    add(new THREE.BoxGeometry(len * .24, 1.4, len * .4), white, 1.8, -len * .08);
    add(new THREE.CylinderGeometry(.08, .1, len * .7, 6), mat(0xdddddd), len * .38, len * .1);
    boats.push({ g, base: 0, ph: rnd() * 6 });
  };
  yacht(252, 438, 14, 0xf4f4f4); yacht(282, 446, 18, 0x1f3a5f, .08); yacht(214, 440, 11, 0x9b2226, -.05); yacht(-18, 452, 13, 0xf4f4f4, .1);
  const ship = new THREE.Group(); ship.position.set(385, 0, 462); S.add(ship);
  const sa = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; ship.add(o); return o; };
  sa(new THREE.BoxGeometry(14, 9, 64), mat(0x7a1f26), 0, 3, 0); sa(new THREE.ConeGeometry(7, 14, 4).rotateX(Math.PI / 2).rotateZ(Math.PI / 4), mat(0x7a1f26), 0, 3, -38).scale.set(1, .64, 1);
  sa(new THREE.BoxGeometry(13, 11, 8), white, 0, 13, 24); sa(new THREE.BoxGeometry(11, 3, 5), mat(0x20303f), 0, 17, 22);
  for (let c = 0; c < 6; c++) for (let r = -1; r <= 1; r++) for (let l = 0; l < 2; l++) sa(new THREE.BoxGeometry(3.6, 2.8, 7), pick(awnings), r * 4, 8.4 + l * 2.85, -26 + c * 7.4);
  boats.push({ g: ship, base: 0, ph: 1.3, small: true });
  // Ponton en bois avec lampadaires
  box(boardwalk, 7, .3, 66, -18, .3, L + 28); for (let z = L + 2; z < L + 62; z += 8) for (const s of [-1, 1]) cyl(mat(0x5a3b22), .22, .22, 2.4, -18 + s * 3.3, -.4, z, 6);
  mark('Ponton', -18, 410);

  /* ---------- Phare et tour radio ---------- */
  const LX = -388, LZ = 396;
  w.put(mat(0x6b6f75, { flatShading: true, roughness: 1 }), new THREE.CylinderGeometry(9, 12, 4, 9), LX, 1.4, LZ, 0, true); solid(LX, LZ, 15, 15, 6);
  const bands = canvasTexture(16, (g, s) => { for (let y = 0; y < 4; y++) { g.fillStyle = y % 2 ? '#f4f4f4' : '#c8302d'; g.fillRect(0, y * 4, s, 4); } });
  bands.repeat.set(1, 3);
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.8, 34, 16), new THREE.MeshStandardMaterial({ map: bands })); tower.position.set(LX, 21, LZ); tower.castShadow = true; S.add(tower);
  const gallery = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, .7, 16), dark); gallery.position.set(LX, 38.4, LZ); S.add(gallery);
  const lanternM = new THREE.MeshStandardMaterial({ color: 0xfff1c0, emissive: 0xffd36b, emissiveIntensity: .6, transparent: true, opacity: .9 });
  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 3.2, 12), lanternM); lantern.position.set(LX, 40.4, LZ); S.add(lantern);
  const lroof = new THREE.Mesh(new THREE.ConeGeometry(3, 2.4, 12), mat(0xc8302d)); lroof.position.set(LX, 43.2, LZ); S.add(lroof);
  const beamTex = canvasTexture(128, (g, s) => { const gr = g.createLinearGradient(0, 0, s, 0); gr.addColorStop(0, '#fff'); gr.addColorStop(1, '#000'); g.fillStyle = gr; g.fillRect(0, 0, s, s); });
  const beamM = additive(beamTex);
  const beam = new THREE.Group(); beam.position.set(LX, 40.4, LZ); S.add(beam);
  beam.add(new THREE.Mesh(new THREE.PlaneGeometry(90, 6).rotateX(-Math.PI / 2).translate(45, 0, 0), beamM), new THREE.Mesh(new THREE.PlaneGeometry(90, 6).translate(45, 0, 0), beamM));
  mark('Phare', LX, LZ);

  const TX = 0, TZ = -382;
  w.put(mat(0xb9bcc2), new THREE.CylinderGeometry(1.4, 3.2, 118, 12), TX, 59, TZ, 0, true); solid(TX, TZ, 7, 7, 140);
  w.put(mat(0x8b8f96), new THREE.CylinderGeometry(7, 5, 6, 14), TX, 92, TZ, 0, true); w.put(mat(0x1d2a38, { metalness: .8, roughness: .1 }), new THREE.CylinderGeometry(7.1, 7.1, 2.4, 14), TX, 93, TZ);
  w.put(dark, new THREE.CylinderGeometry(.18, .3, 38, 6), TX, 135, TZ);
  const beaconM = new THREE.MeshStandardMaterial({ color: 0xff3030, emissive: 0xff1010, emissiveIntensity: 1 });
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(.7, 8, 6), beaconM); beacon.position.set(TX, 154, TZ); S.add(beacon);
  mark('Tour Talco', TX, TZ);

  /* ---------- Voitures garées ---------- */
  const glassM = mat(0x1b2a3a, { metalness: .8, roughness: .1 }), tireM = mat(0x0c0d10);
  const colors = [0xc0392b, 0x2c6fbb, 0xe5e7eb, 0x222428, 0x2e9d6a, 0xe7a21c, 0x8e44ad, 0x9aa0a6];
  for (let c = 0; c < (LOW ? 28 : 70); c++) {
    const i = Math.floor(rnd() * 9) - 4, k = Math.floor(rnd() * 8) - 4, along = 20 + rnd() * 26, side = rnd() < .5 ? -1 : 1, vertical = rnd() < .5;
    const x = vertical ? node(i) + side * 5.9 : node(k) + along, z = vertical ? node(k) + along : node(i) + side * 5.9, ry = vertical ? 0 : Math.PI / 2;
    const paint = mat(pick(colors), { metalness: .45, roughness: .35 }), g = (b, y, zz = 0) => b.translate(0, y, zz);
    w.put(paint, g(new THREE.BoxGeometry(2, .75, 4.2), .75), x, 0, z, ry, true);
    w.put(glassM, g(new THREE.BoxGeometry(1.76, .6, 2.1), 1.42, -.2), x, 0, z, ry);
    w.put(paint, g(new THREE.BoxGeometry(1.7, .08, 1.8), 1.76, -.2), x, 0, z, ry);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) w.put(tireM, new THREE.BoxGeometry(.3, .6, .6).translate(sx * 1, .3, sz * 1.3), x, 0, z, ry);
    solid(x, z, vertical ? 2.2 : 4.4, vertical ? 4.4 : 2.2, 1.8);
  }

  /* ---------- Animation ---------- */
  let t = 0;
  const far = [[wheel, FX, FZ], [carousel, FX - 32, FZ], [ship, 385, 462], ...boats.map(b => [b.g, b.g.position.x, b.g.position.z])];
  const horses = carousel.children.filter(p => p.children[1]?.userData.i !== undefined).map(p => p.children[1]);
  return {
    landmarks,
    update(dt, night, focus) {
      t += dt;
      // Les décors animés lointains ne sont pas dessinés : moins d'appels graphiques
      for (const [o, x, z] of far) o.visible = Math.hypot(focus.x - x, focus.z - z) < 240;
      seaTex.offset.x += dt * .004; seaTex.offset.y += dt * .0025;
      foam.position.z = L + 3.5 + Math.sin(t * .8) * 1.2; foam.material.opacity = .3 + Math.sin(t * 1.2) * .15;
      wheel.rotation.z -= dt * .1; for (const g of gondolas) g.rotation.z = -wheel.rotation.z;
      wheelLightM.emissive.setHSL((t * .08) % 1, 1, .55); wheelLightM.emissiveIntensity = .5 + night * 3;
      carousel.rotation.y += dt * .6; horses.forEach((h, i) => { h.position.y = 2.4 + Math.sin(t * 2.4 + i * 1.7) * .45; });
      beam.rotation.y += dt * .9; beamM.opacity = night * .6; lanternM.emissiveIntensity = .6 + night * 3.5;
      beaconM.emissiveIntensity = Math.sin(t * 3) > 0 ? 3 : .15;
      lampM.emissiveIntensity = night * 3.5; poolM.opacity = night * .4; floodM.emissiveIntensity = night * 3; glow.material.opacity = night * .3;
      for (const b of boats) { b.g.position.y = Math.sin(t * 1.1 + b.ph) * (b.small ? .08 : .16); b.g.rotation.z = Math.sin(t * .9 + b.ph) * (b.small ? .004 : .02); }
    },
  };
}
