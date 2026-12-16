// Campagne V10 : autoroutes, villes à rues orientées, lacs, fermes, éoliennes, stations-service, aéroport
import * as THREE from '../vendor/three.module.js';
import { Car } from './entities.js';
import { LOW } from './quality.js';
import { applyPBR, applyBark, applyLeaves } from './pbr.js';
import { airlinerParts } from './craft27.js';

export function buildCountry2(w, { mat, rnd }) {
  const out = { landmarks: [] }, S = w.scene, rr = (a, b) => a + rnd() * (b - a), roads = (w.countryRoads ||= []), PI = Math.PI;
  const asphalt = w.roadMat, yellow = mat(0xf2c53d), white = mat(0xdedede), dark = mat(0x2b2e35, { metalness: .5 }), metal = mat(0x9aa0a8, { metalness: .6, roughness: .4 });
  const lampM = new THREE.MeshStandardMaterial({ color: 0xfff1c0, emissive: 0xffc35b, emissiveIntensity: 1.2 });
  const B = (m, sx, sy, sz, x, y, z, ry = 0, sh = false) => w.put(m, new THREE.BoxGeometry(sx, sy, sz), x, y, z, ry, sh);
  const C = (m, rt, rb, h, x, y, z, seg = 8, sh = false) => w.put(m, new THREE.CylinderGeometry(rt, rb, h, seg), x, y, z, 0, sh);
  const so = (x, z, c, h = 6) => w.addSolid(x - c, x + c, z - c, z + c, h);
  const free = (x, z, m = 45) => Math.abs(x) < 2290 && Math.abs(z) < 2290 && !(Math.abs(x) < 440 && (Math.abs(z) < 440 || z > 0)) && Math.abs(z + 700) > m && Math.abs(Math.abs(x) - 780) > m && Math.abs(z + 520) > 16 && Math.abs(x - 680) > 16 && Math.hypot(x, z + 1150) > 480 && !(Math.abs(x) < 290 && Math.abs(Math.abs(z) - 970) < 290) && !(Math.abs(z) < 290 && Math.abs(Math.abs(x) - 970) < 290) && !(Math.abs(z) < 25 && Math.abs(x) < 840) && !(Math.abs(x) < 25 && Math.abs(z) < 840) && !(Math.abs(x - 1100) < 300 && Math.abs(z - 250) < 120);

  // Autoroutes : une est-ouest, deux nord-sud, raccordées à la ville par la route plein est
  const hw = (alongX, c, lo, hi) => {
    const L = hi - lo, m = (lo + hi) / 2, at = (u, v) => alongX ? [u, v] : [v, u], dim = (l, t) => alongX ? [l, t] : [t, l];
    const bar = (mt, t, h, v, y) => { const [sx, sz] = dim(L, t), [px, pz] = at(m, c + v); B(mt, sx, h, sz, px, y, pz); };
    bar(asphalt, 22, .06, 0, .035); bar(yellow, .25, .08, -.35, .07); bar(yellow, .25, .08, .35, .07);
    bar(white, .25, .08, -10.4, .07); bar(white, .25, .08, 10.4, .07); bar(metal, .15, .7, -11.8, .5); bar(metal, .15, .7, 11.8, .5);
    for (let u = lo + 6; u < hi; u += 14) for (const v of [-5.5, 5.5]) { const [sx, sz] = dim(5, .25), [px, pz] = at(u, c + v); B(white, sx, .08, sz, px, .07, pz); }
    for (let u = lo + 60; u < hi; u += 110) for (const v of [-13, 13]) { const [px, pz] = at(u, c + v); C(dark, .13, .18, 8, px, 4, pz); B(lampM, .9, .25, .5, px, 8.1, pz); }
    roads.push(alongX ? [lo, c, hi, c, 22] : [c, lo, c, hi, 22]);
  };
  hw(true, -700, -2330, 2330); hw(false, 780, -2330, 2330); hw(false, -780, -2330, 2330);
  B(asphalt, 80, .05, 14, 740, .04, 0); roads.push([700, 0, 780, 0, 14]);
  out.landmarks.push({ name: 'Autoroute', x: 780, z: -300 });

  // Stations-service
  const gasTex = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#c0392b'; g.fillRect(0, 0, 256, 64); g.fillStyle = '#fff'; g.font = 'bold 36px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('TALCO GAS', 128, 34); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const gasM = new THREE.MeshStandardMaterial({ map: gasTex, emissiveMap: gasTex, emissive: 0xffffff, emissiveIntensity: .6 });
  for (const [x, z] of [[780 + 40, -200], [780 - 40, 400], [-780 - 40, -300], [-780 + 40, 500], [300, -700 - 40], [-300, -700 + 40], [780 + 40, -1700], [-780 - 40, 1700], [1700, -700 - 40], [-1700, -700 + 40], [780 - 40, 1500], [-780 + 40, -1300]]) {
    B(white, 18, .5, 12, x, 6.3, z, 0, true); B(gasM, 18, 1.2, .3, x, 7.2, z + 6.1);
    for (const sx of [-7, 7]) { B(mat(0xc0392b), .6, 6, .6, x + sx, 3, z); so(x + sx, z, .5, 6); B(dark, .9, 1.6, .5, x + sx * .45, .8, z - 2); }
    B(mat(0xe6dccb), 9, 4, 6, x, 2, z - 12, 0, true); so(x, z - 12, 5, 4);
    out.landmarks.push({ name: 'Station', x, z });
  }

  // Lacs (avec rives de sable)
  const water = new THREE.MeshStandardMaterial({ color: 0x1f7aa8, roughness: .05, metalness: .6 }), sand = new THREE.MeshStandardMaterial({ color: 0xdcc794, roughness: 1 });
  (w.lakes ||= []);
  for (const [x, z, r] of [[-1000, 600, 120], [1100, 700, 90], [950, -950, 90], [-1700, -1050, 130], [1650, -300, 140], [1450, 1150, 120], [-1550, 1100, 120], [300, -1950, 110]]) {
    const s = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.12, r * 1.12, .1, 40), sand); s.position.set(x, -.05, z); S.add(s);
    const d = new THREE.Mesh(new THREE.CylinderGeometry(r, r, .1, 40), water); d.position.set(x, -.02, z); S.add(d);
    for (const [hx, hz] of [[.95, .3], [.3, .95], [.7, .7]]) w.addSolid(x - r * hx, x + r * hx, z - r * hz, z + r * hz, 1.5);
    w.lakes.push([x, z, r]); out.landmarks.push({ name: 'Lac', x, z });
  }

  // Villes : réseau de rues tourné d'un angle différent pour chacune, église, mairie, places, lampadaires
  const walls = [mat(0xe8dcc4), mat(0xd9a77f), mat(0xc9d3dd), mat(0xe6c7a1), mat(0xcfe0c3)], roofs = [mat(0xa4452f), mat(0x7a3b2c), mat(0x555b66)], stone = mat(0xd8d2c4), cream = mat(0xe9e1cf);
  roofs.forEach(m => applyPBR(m, 'roof', { repeat: 1.9, normal: 1.1, rough: .94, metal: 0 }).catch(() => {}));
  const carColors = [0x3b82f6, 0xef4444, 0xe5e7eb, 0x14b8a6, 0xf97316];
  const town = (cx, cz, ang, name) => {
    const ca = Math.cos(ang), sa = Math.sin(ang), T = (lx, lz) => [cx + lx * ca + lz * sa, cz - lx * sa + lz * ca], P = 46;
    for (let k = -2; k <= 2; k++) {
      B(asphalt, 5 * P + 9, .05, 9, ...T(0, k * P).slice(0, 1), .04, T(0, k * P)[1], ang);
      B(asphalt, 9, .05, 5 * P + 9, ...T(k * P, 0).slice(0, 1), .04, T(k * P, 0)[1], ang);
      const a = T(-2.5 * P, k * P), b = T(2.5 * P, k * P), c = T(k * P, -2.5 * P), d = T(k * P, 2.5 * P);
      roads.push([a[0], a[1], b[0], b[1], 9], [c[0], c[1], d[0], d[1], 9]);
    }
    const house = (lx, lz) => {
      const sx = rr(7, 11), sz = rr(6, 9), h = rr(4.5, 7), [x, z] = T(lx, lz);
      const wall = walls[Math.floor(rnd() * 5)], roof = roofs[Math.floor(rnd() * 3)], trim = mat(0xf0e9dc), glass = mat(0x456b82, { roughness: .22, metalness: .18 }), door = mat(0x68452f), sill = mat(0xaaa397);
      B(sill, sx + .45, .35, sz + .45, x, .2, z, ang, true);
      B(wall, sx, h, sz, x, h / 2 + .35, z, ang, true);
      // Façade avant : porte, encadrement et fenêtres en relief.
      const front = sz / 2 + .045, doorX = -sx * .18;
      B(door, 1.15, 2.45, .12, ...T(lx + doorX, lz + front), ang);
      B(trim, 1.42, .16, .18, ...T(lx + doorX, lz + front), ang);
      for (const wx of [-sx * .3, sx * .3]) {
        B(trim, 1.35, 1.35, .16, ...T(lx + wx, lz + front), ang);
        B(glass, 1.05, 1.05, .18, ...T(lx + wx, lz + front + .025), ang);
        B(trim, 1.12, .09, .2, ...T(lx + wx, lz + front), ang);
        B(trim, .09, 1.12, .2, ...T(lx + wx, lz + front), ang);
        B(trim, 1.42, .14, .28, ...T(lx + wx, lz + front + .08), ang);
      }
      // Toiture à deux pans, faîtage et cheminée : silhouette moins générique.
      const ridge = Math.max(sx, sz) * .72;
      w.put(roof, new THREE.ConeGeometry(ridge, 3.2, 4), x, h + 1.95, z, ang + PI / 4, true);
      B(mat(0x8b8175), .75, 2.1, .75, ...T(lx + sx * .3, lz - sz * .18), ang, true);
      B(trim, 2.2, .22, 1.5, ...T(lx, lz + sz * .62), ang, true);
      B(sill, 2.8, .25, 1.5, ...T(lx, lz + sz * .72), ang, true);
      so(x, z, Math.max(sx, sz) / 2 + .8, h + 1);
    };
    for (let i = -2; i < 2; i++) for (let j = -2; j < 2; j++) {
      const bx = (i + .5) * P, bz = (j + .5) * P;
      if (i === 0 && j === 0) {                                  // église
        const [x, z] = T(bx, bz);
        B(stone, 12, 10, 20, x, 5, z, ang, true); w.put(roofs[1], new THREE.CylinderGeometry(0, 10, 5, 4).rotateY(PI / 4).scale(1, 1, 1.8), x, 12.5, z, ang, true);
        const [tx, tz] = T(bx, bz + 12); B(stone, 6, 24, 6, tx, 12, tz, ang, true); w.put(roofs[1], new THREE.CylinderGeometry(0, 5, 10, 4), tx, 29, tz, ang + PI / 4, true); so(x, z, 11, 24);
        out.landmarks.push({ name: name + ' · église', x, z });
      } else if (i === -1 && j === -1) {                          // mairie
        const [x, z] = T(bx, bz); B(cream, 22, 9, 14, x, 4.5, z, ang, true); B(roofs[2], 23, 1, 15, x, 9.5, z, ang); B(stone, 6, 2, 1, x, 6, z, ang); so(x, z, 12, 9);
      } else if (i === 0 && j === -1) {                           // place avec fontaine
        const [x, z] = T(bx, bz); C(stone, 5, 5.6, 1, x, .5, z, 20); C(water, 4.4, 4.4, .3, x, 1.05, z, 20); C(stone, .5, .9, 3, x, 2, z, 10); so(x, z, 5.2, 1);
      } else if (i === -1 && j === 0) {                           // marché
        for (let m = 0; m < 4; m++) { const [x, z] = T(bx - 9 + m * 6, bz); B(mat([0xc0392b, 0x1f7a6d, 0xd4a017, 0x2f4b8f][m]), 4.5, .25, 3.5, x, 3, z, ang); for (const e of [-1, 1]) C(dark, .1, .1, 3, ...T(bx - 9 + m * 6 + e * 2, bz - 1.5).slice(0, 1), 1.5, T(bx - 9 + m * 6 + e * 2, bz - 1.5)[1]); }
      } else { house(bx - 10, bz - 10); if (rnd() < .8) house(bx + 10, bz + 10); if (rnd() < .5) house(bx + 10, bz - 10); }
    }
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const [x, z] = T(i * P + 6, j * P + 6); C(dark, .12, .17, 7, x, 3.5, z); B(lampM, .8, .22, .45, x, 7.1, z); }
    if (!LOW) { const [x, z] = T(-70, 4); const car = new Car(S, 'citadine', x, z, Math.atan2(ca, -sa), carColors[Math.floor(rnd() * 5)]); car.sync(0); }
    out.landmarks.push({ name, x: cx, z: cz });
  };
  // v40 : villes de la périphérie
  const OUTER = [[-1900, -1750, .5, 'Tour-Haute'], [-1900, 450, .3, 'Rochefort'], [-1900, 1500, .9, 'Port-Sud'], [1900, -1750, 1.3, 'Cap-Est'], [1900, 600, 1.0, 'Clairval'], [1900, 1600, .4, 'Sablon'], [-600, -1950, .8, 'Mont-Clair'], [1000, 1950, .7, 'Haute-Plaine']];
  const nearTown2 = (x, z, m) => OUTER.some(([tx, tz]) => Math.hypot(x - tx, z - tz) < m);
  const TOWNS = [[-1250, -1150, .3], [-1200, -400, 1], [-1250, 1000, .7], [-960, -1280, 1.2], [560, -1250, .5], [1250, -1150, 1.4], [1300, -250, .2], [1280, 1150, .9], [-1000, 1350, 1.1], [960, 1400, .6], [-1200, 150, 1.3]].map(t => [t[0], t[1]]);
  [[-1250, -1150, .3, 'Port-Vieux'], [-1200, -400, 1.0, 'Val-Clair'], [-1250, 1000, .7, 'Les Pins'], [-960, -1280, 1.2, 'Haut-Talco'], [560, -1250, .5, 'Saint-Roch'], [1250, -1150, 1.4, 'Monterra'], [1300, -250, .2, 'Belmont'], [1280, 1150, .9, 'Rive-Sud'], [-1000, 1350, 1.1, 'Castel'], [960, 1400, .6, 'Fontaine'], [-1200, 150, 1.3, 'Champvert']].concat(OUTER).forEach(([x, z, a, n]) => town(x, z, a, n));

  // Fermes (grange, silo, bottes de foin, champ)
  const red = mat(0xa5372b), hay = mat(0xd9b84a);
  for (let n = 0, f = 0; f < 32 && n < 900; n++) {
    const x = rr(-2250, 2250), z = rr(-2250, 2250); if (!free(x, z, 70) || nearTown2(x, z, 230) || w.lakes.some(([lx, lz, r]) => Math.hypot(lx - x, lz - z) < r + 80)) continue; f++;
    const a = rr(0, PI); B(mat(0xb59a3b), 70, .05, 50, x, .02, z, a);
    const [bx, bz] = [x + 45 * Math.cos(a), z - 45 * Math.sin(a)];
    B(red, 14, 8, 9, bx, 4, bz, a, true); w.put(mat(0x3a2f2a), new THREE.CylinderGeometry(0, 8.5, 4, 4), bx, 10, bz, a + PI / 4, true); so(bx, bz, 8, 9);
    C(mat(0xc9ced4, { metalness: .5 }), 2.3, 2.3, 12, bx + 12, 6, bz, 12, true); C(mat(0x8b929c), 0, 2.5, 2, bx + 12, 13, bz, 12); so(bx + 12, bz, 2.5, 12);
    for (let h = 0; h < 4; h++) C(hay, 1, 1, 1.4, bx - 10 + h * 2.4, .7, bz + 9, 10);
  }

  // Éoliennes (pales animées)
  w.tickers ||= [];
  for (let n = 0, k = 0; k < 26 && n < 900; n++) {
    const x = rr(-2250, 2250), z = rr(-2250, 2250); if (!free(x, z, 60) || nearTown2(x, z, 230)) continue; k++;
    C(mat(0xf2f2f2), .8, 1.6, 40, x, 20, z, 10, true); so(x, z, 1.6, 40);
    const g = new THREE.Group(); g.position.set(x, 41, z + 1.5); g.rotation.y = rr(0, PI);
    const hub = new THREE.Group(); g.add(hub);
    for (let b = 0; b < 3; b++) { const bl = new THREE.Mesh(new THREE.BoxGeometry(.8, 18, .25), mat(0xffffff)); bl.position.y = 9; const p = new THREE.Group(); p.rotation.z = b * PI * 2 / 3; p.add(bl); hub.add(p); }
    S.add(g); w.tickers.push(dt => { hub.rotation.z += dt * .9; });
  }
  out.landmarks.push({ name: 'Éoliennes', x: -1100, z: -1250 });

  // Aéroport : piste, hangars, tour de contrôle, avions garés
  { const ax = 1100, az = 250;
    B(asphalt, 520, .06, 36, ax, .04, az); B(asphalt, 80, .05, 10, 820, .04, az + 50); B(asphalt, 520, .06, 20, ax, .04, az + 45);
    for (let u = -240; u < 250; u += 16) B(white, 8, .08, .8, ax + u, .08, az);
    for (let i = 0; i < 8; i++) { B(white, 1.2, .08, 14, ax - 250, .08, az - 14 + i * 4); B(white, 1.2, .08, 14, ax + 250, .08, az - 14 + i * 4); }
    for (const hx of [-130, 0, 130]) { B(mat(0x8b929c, { metalness: .4 }), 44, 14, 26, ax + hx, 7, az + 85, 0, true); B(dark, 24, 11, .4, ax + hx, 5.6, az + 71.8); so(ax + hx, az + 85, 23, 14); }
    C(mat(0xf2f2f2), 2.5, 3.2, 28, ax + 170, 14, az + 40, 12, true); B(mat(0x7aa7c7, { metalness: .8, roughness: .1 }), 11, 4, 11, ax + 170, 30, az + 40); B(dark, 13, .8, 13, ax + 170, 32.4, az + 40); so(ax + 170, az + 40, 3.5, 30);
    [0x2f4b8f, 0xb91c1c, 0x0f766e].forEach((accent, i) => { const x = ax + [-60, 20, 100][i], z = az + 48;       // v27 : avions de ligne type Airbus A320
      for (const { geo, mat: pm } of airlinerParts({ accent }).parts) w.put(pm, geo, x, 0, z, PI / 2, true);
      so(x, z, 6, 4); });
    out.landmarks.push({ name: 'Aéroport', x: ax, z: az });
  }
  // ---------- Arbres (pins et feuillus) ----------
  const trunkM = mat(0x6b4a2f), pineM = [mat(0x24602a, { flatShading: true }), mat(0x2d7433, { flatShading: true })], oakM = [mat(0x3c7d34, { flatShading: true }), mat(0x5a9a43, { flatShading: true })];
  for (const m of [trunkM]) applyBark(m).catch(() => {});
  for (const m of [...pineM, ...oakM]) applyLeaves(m).catch(() => {});
  const tree = (x, y, z, pine) => {
    const s = rr(.9, 1.8); C(trunkM, .3 * s, .42 * s, 3.5 * s, x, y + 1.7 * s, z, 6);
    if (pine) { w.put(pineM[0], new THREE.ConeGeometry(2.5 * s, 6.5 * s, 7), x, y + 5.5 * s, z, rnd() * 6, true); w.put(pineM[1], new THREE.ConeGeometry(1.8 * s, 5 * s, 7), x, y + 8.8 * s, z, rnd() * 6, true); }
    else w.put(oakM[Math.floor(rnd() * 2)], new THREE.IcosahedronGeometry(2.8 * s, 0), x, y + 5.2 * s, z, rnd() * 6, true);
    w.addSolid(x - .45, x + .45, z - .45, z + .45, 3);
  };
  const lakeNear = (x, z, m = 30) => w.lakes.some(([lx, lz, r]) => Math.hypot(lx - x, lz - z) < r * 1.2 + m);
  for (const [cx, cz, r] of [[-620, -250, 160], [620, -280, 150], [-620, 540, 170], [640, 640, 170], [-1000, -850, 170], [1000, -850, 170], [-900, -150, 120], [-1500, -1650, 200], [1500, -1500, 200], [-1450, 1600, 200], [1450, 1750, 200], [-1700, -250, 180], [1700, 100, 180], [600, -1850, 190], [-1150, 1850, 170]]) {
    for (let n = 0; n < (LOW ? 90 : 230); n++) { const a = rnd() * 6.28, d = Math.sqrt(rnd()) * r, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d; if (free(x, z, 45) && !lakeNear(x, z)) tree(x, 0, z, rnd() < .45); }
    out.landmarks.push({ name: 'Forêt', x: cx, z: cz });
  }

  // ---------- Montagne : terrain praticable, route sinueuse en spirale, sommet avec antenne ----------
  const M = { x: 0, z: -1150, R: 450, H: 135, turns: 2.7 }, sm = u => u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u);
  const prof = u => 1 - sm(u), roadR = t => M.R * .965 - (M.R * .965 - 14) * t + 16 * (1 - .6 * t) * Math.sin(t * 46);
  const roadPos = t => { const r = roadR(t), th = t * M.turns * 2 * PI; return [M.x + r * Math.sin(th), M.z + r * Math.cos(th)]; };
  const roadNear = (x, z) => {
    const dx = x - M.x, dz = z - M.z, r = Math.hypot(dx, dz); let a = Math.atan2(dx, dz); if (a < 0) a += 2 * PI;
    let best = 1e9, rr2 = 0;
    for (let k = 0; k < M.turns + 1; k++) { const t = (a / (2 * PI) + k) / M.turns; if (t > 1) break; const q = roadR(t), d = Math.abs(r - q); if (d < best) { best = d; rr2 = q; } }
    return [best, rr2];
  };
  const noise = (x, z) => (Math.sin(x * .011 + 1.3) * Math.sin(z * .013 + .4) + .5 * Math.sin(x * .031 + z * .027)) * 9;
  const hAt = (x, z) => {
    const r = Math.hypot(x - M.x, z - M.z); if (r >= M.R) return 0;
    const f = prof(r / M.R), h0 = M.H * f + noise(x, z) * f * (1 - f * .3), [d, rq] = roadNear(x, z);
    if (d > 28) return Math.max(0, h0);
    return Math.max(0, h0 + (M.H * prof(rq / M.R) - h0) * (1 - sm((d - 8) / 20)));
  };
  w.heightAt = hAt; w.mountain = M;
  { const N = 150, S2 = (M.R + 30) * 2, g = new THREE.PlaneGeometry(S2, S2, N, N).rotateX(-PI / 2), pos = g.attributes.position, col = new Float32Array(pos.count * 3), c = new THREE.Color();
    const cA = new THREE.Color(0x4a8a38), cB = new THREE.Color(0x2f6b2a), cR = new THREE.Color(0x7d7468), cS = new THREE.Color(0xf1f5f9), cC = new THREE.Color(0x6e675c);
    for (let i = 0; i < pos.count; i++) pos.setY(i, hAt(pos.getX(i) + M.x, pos.getZ(i) + M.z) - .06);
    g.computeVertexNormals(); const nor = g.attributes.normal;
    for (let i = 0; i < pos.count; i++) {
      const h = pos.getY(i) + .06, f = h / M.H;
      if (h < 2) c.set(0x5a9a43); else if (f < .28) c.copy(cA).lerp(cB, f / .28); else if (f < .62) c.copy(cB).lerp(cR, (f - .28) / .34); else c.copy(cR).lerp(cS, Math.min(1, (f - .62) / .3));
      if (nor.getY(i) < .8 && h > 8) c.lerp(cC, Math.min(1, (.8 - nor.getY(i)) * 3));
      c.toArray(col, i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })); mesh.position.set(M.x, 0, M.z); mesh.receiveShadow = true; S.add(mesh); }
  { const n = 1500, ribbon = (half, dy, m) => {
      const P = [], I = [], UV = [];
      for (let i = 0; i <= n; i++) {
        const [x, z] = roadPos(i / n), [x2, z2] = roadPos(Math.min(1, (i + 1) / n)), [x0, z0] = roadPos(Math.max(0, (i - 1) / n));
        let tx = x2 - x0, tz = z2 - z0; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l; const nx = -tz * half, nz = tx * half, y = hAt(x, z) + dy;
        P.push(x + nx, y, z + nz, x - nx, y, z - nz); UV.push(0, i, 1, i); if (i < n) { const a = i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(I); g.computeVertexNormals(); if (m.userData.roadUV) w.roadUV(g);
      const me = new THREE.Mesh(g, m); me.receiveShadow = true; S.add(me); };
    ribbon(6.5, .16, w.roadVariant({ side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }));
    ribbon(.15, .2, new THREE.MeshBasicMaterial({ color: 0xf2c53d, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4 }));
    for (let i = 0; i < n; i += 12) { const a = roadPos(i / n), b = roadPos(Math.min(1, (i + 12) / n)); roads.push([a[0], a[1], b[0], b[1], 11]); } }
  for (let n = 0; n < (LOW ? 220 : 520); n++) {
    const a = rnd() * 6.28, d = 40 + Math.sqrt(rnd()) * (M.R * .93 - 40), x = M.x + Math.sin(a) * d, z = M.z + Math.cos(a) * d, h = hAt(x, z);
    if (h > M.H * .6 || roadNear(x, z)[0] < 15) continue; tree(x, h, z, rnd() < .7);
  }
  { const sh = hAt(M.x, M.z); C(mat(0x5a5f68), 17, 17, .3, M.x, sh + .1, M.z, 24); C(metal, .35, .7, 45, M.x + 6, sh + 22.5, M.z, 8, true); w.put(lampM, new THREE.SphereGeometry(.8, 8, 6), M.x + 6, sh + 45.5, M.z);
    B(cream, 9, 3.5, 6, M.x - 8, sh + 1.9, M.z, 0, true); so(M.x - 8, M.z, 5, 4); so(M.x + 6, M.z, 1, 40); }
  out.landmarks.push({ name: 'Mont Talco', x: M.x, z: M.z });

  // ---------- Voies ferrées, gare et trains aléatoires ----------
  const gravel = mat(0x8a8277), tie = mat(0x4a3a2a), steel = mat(0xb8bec6, { metalness: .7, roughness: .35 }), lines = [{ alongX: true, c: -520 }, { alongX: false, c: 680 }], trains = (w.trains = []);
  w.rails = [];
  const loco = new THREE.BoxGeometry(3.2, 3.6, 14), wagon = new THREE.BoxGeometry(3, 3.3, 11), glassM = new THREE.MeshStandardMaterial({ color: 0x9ed0e6, metalness: .6, roughness: .1 }), headM = new THREE.MeshBasicMaterial({ color: 0xfff6c8 });
  const makeTrain = ln => {
    const g = new THREE.Group(), colors = [0x1d4ed8, 0xb91c1c, 0x15803d, 0xc2410c], col = colors[Math.floor(rnd() * 4)];
    const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
    add(loco, new THREE.MeshStandardMaterial({ color: col, roughness: .5, metalness: .3 }), 0, 2, 31); add(new THREE.BoxGeometry(2.2, 1.2, .3), glassM, 0, 3, 38.1); add(new THREE.BoxGeometry(1.2, .5, .2), headM, 0, 1.2, 38.1);
    [17.5, 5.5, -6.5, -18.5, -30.5].forEach(z => { add(wagon, new THREE.MeshStandardMaterial({ color: 0xd8dde3, roughness: .5, metalness: .3 }), 0, 1.95, z); add(new THREE.BoxGeometry(3.05, .9, 9.5), glassM, 0, 2.5, z); add(new THREE.BoxGeometry(3.1, .5, 11), new THREE.MeshStandardMaterial({ color: col }), 0, .7, z); });
    g.visible = false; S.add(g); return { ln, g, dir: 1, pos: 0, speed: 40, wait: rr(1, 25), on: false };
  };
  for (const ln of lines) {
    const dimv = (l, t) => ln.alongX ? [l, t] : [t, l], at = (u, v) => ln.alongX ? [u, v] : [v, u];
    { const [sx, sz] = dimv(4800, 5.6), [px, pz] = at(0, ln.c); B(gravel, sx, .16, sz, px, .08, pz); }
    for (const v of [-.72, .72]) { const [sx, sz] = dimv(4800, .14), [px, pz] = at(0, ln.c + v); B(steel, sx, .2, sz, px, .26, pz); }
    for (let u = -2400; u < 2400; u += 3) { const [sx, sz] = dimv(.45, 2.7), [px, pz] = at(u, ln.c); B(tie, sx, .12, sz, px, .2, pz); }
    w.rails.push(ln.alongX ? [-2400, ln.c, 2400, ln.c] : [ln.c, -2400, ln.c, 2400]); trains.push(makeTrain(ln), makeTrain(ln));
  }
  w.tickers.push(dt => {
    for (const t of trains) {
      if (t.wait > 0) { t.wait -= dt; t.on = false; t.g.visible = false; if (t.wait <= 0) { t.dir = rnd() < .5 ? 1 : -1; t.pos = -t.dir * 2500; t.speed = rr(32, 46); } continue; }
      t.on = true; t.g.visible = true; t.pos += t.dir * t.speed * dt; if (Math.abs(t.pos) > 2560) { t.wait = rr(10, 45); continue; }
      if (t.ln.alongX) { t.g.position.set(t.pos, .3, t.ln.c); t.g.rotation.y = t.dir > 0 ? PI / 2 : -PI / 2; } else { t.g.position.set(t.ln.c, .3, t.pos); t.g.rotation.y = t.dir > 0 ? 0 : PI; }
    }
  });
  w.trainHit = (x, z, r) => trains.some(t => t.on && (t.ln.alongX ? Math.abs(z - t.ln.c) < 1.8 + r && Math.abs(x - t.pos) < 38 + r : Math.abs(x - t.ln.c) < 1.8 + r && Math.abs(z - t.pos) < 38 + r));
  B(stone, 80, .25, 6, -120, .12, -527); B(roofs[2], 70, .3, 5.4, -120, 4.6, -527, 0, true); for (let i = -3; i <= 3; i++) B(dark, .3, 4.5, .3, -120 + i * 11, 2.3, -525);
  B(cream, 18, 5, 8, -120, 2.5, -538, 0, true); so(-120, -538, 9, 5); out.landmarks.push({ name: 'Gare Talco', x: -120, z: -526 });

  // ---------- Routes partout : liaisons ville ↔ villes ↔ autoroutes ↔ montagne ----------
  // Réseau propre : chaque liaison part tout droit, tourne une seule fois avec un virage arrondi, puis arrive à destination
  const seg = (prev, q, wd) => {
    const len = Math.hypot(q[0] - prev[0], q[1] - prev[1]); if (len < .3) return;
    const a = Math.atan2(q[0] - prev[0], q[1] - prev[1]), mx = (prev[0] + q[0]) / 2, mz = (prev[1] + q[1]) / 2;
    B(asphalt, wd, .05, len + 1.2, mx, .04, mz, a); w.put(asphalt, new THREE.CylinderGeometry(wd / 2, wd / 2, .05, 20), q[0], .04, q[1]);
    const ux = Math.sin(a), uz = Math.cos(a), nx = Math.cos(a), nz = -Math.sin(a);
    for (let d = 3; d < len - 3; d += 9) B(yellow, .22, .03, 4, prev[0] + ux * d, .085, prev[1] + uz * d, a);
    for (const e of [-1, 1]) B(white, .16, .03, Math.max(.1, len - 1), mx + nx * e * (wd / 2 - .55), .085, mz + nz * e * (wd / 2 - .55), a);
    roads.push([prev[0], prev[1], q[0], q[1], wd]);
  };
  const link = (x0, z0, x1, z1, wd = 11) => {
    const horiz = Math.abs(x1 - x0) >= Math.abs(z1 - z0), c = horiz ? [x1, z0] : [x0, z1];
    const d1 = Math.hypot(c[0] - x0, c[1] - z0), d2 = Math.hypot(x1 - c[0], z1 - c[1]), r = Math.min(70, d1 * .45, d2 * .45);
    const pts = [[x0, z0]];
    if (r < 6) pts.push(c); else {
      const u = [(c[0] - x0) / d1, (c[1] - z0) / d1], v = [(x1 - c[0]) / d2, (z1 - c[1]) / d2], A = [c[0] - u[0] * r, c[1] - u[1] * r], Bp = [c[0] + v[0] * r, c[1] + v[1] * r];
      for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push([(1 - t) * (1 - t) * A[0] + 2 * (1 - t) * t * c[0] + t * t * Bp[0], (1 - t) * (1 - t) * A[1] + 2 * (1 - t) * t * c[1] + t * t * Bp[1]]); }
    }
    pts.push([x1, z1]);
    for (let i = 1; i < pts.length; i++) seg(pts[i - 1], pts[i], wd);
  };
  const clampK = v => Math.max(-4, Math.min(4, Math.round(v / 64))) * 64;
  for (const [x, z] of TOWNS) {
    const north = z < -600 && Math.abs(x) < 700, ex = north ? [clampK(x), -334] : [x < 0 ? -334 : 334, clampK(z)];
    link(ex[0], ex[1], x, z);
    const cands = [[Math.abs(x - 780), [780, z]], [Math.abs(x + 780), [-780, z]], [Math.abs(z + 700), [x, -700]]].sort((a, b) => a[0] - b[0])[0][1]; link(x, z, cands[0], cands[1], 9);
  }
  for (const [x, z] of OUTER) { const c = [[Math.abs(x - 780), [780, z]], [Math.abs(x + 780), [-780, z]], [Math.abs(z + 700), [x, -700]]].sort((a, b) => a[0] - b[0])[0][1]; link(x, z, c[0], c[1], 9); }
  link(0, -334, 0, -714); link(334, 0, 740, 0);
  for (const a of [-3, -1, 2, 4]) link(334, a * 64, 334 + 120, a * 64 + 160 * (a % 2 ? 1 : -1), 9);

  // ---------- Hameaux le long des routes principales ----------
  {
    const walls2 = [mat(0xe8dcc4), mat(0xd9a77f), mat(0xc9d3dd), mat(0xe6c7a1)], roofs2 = [mat(0xa4452f), mat(0x7a3b2c), mat(0x555b66)], M = w.mountain;
    const okSpot = (x, z) => !(Math.abs(x) < 450 && Math.abs(z) < 450) && Math.abs(x) < 2290 && Math.abs(z) < 2290 && !(w.lakes || []).some(([lx, lz, r]) => Math.hypot(x - lx, z - lz) < r + 25)
      && !(M && Math.hypot(x - M.x, z - M.z) < M.R * 1.08) && !TOWNS.some(([tx, tz]) => Math.hypot(x - tx, z - tz) < 170) && !nearTown2(x, z, 170) && Math.abs(Math.abs(x) - 780) > 30 && Math.abs(z + 700) > 30;
    let used = 0;
    for (const [x0, z0, x1, z1, wd] of [...roads]) {
      if (wd < 9 || wd > 11 || used > 60) continue; const len = Math.hypot(x1 - x0, z1 - z0); if (len < 40 || rnd() > .16) continue;
      const a = Math.atan2(x1 - x0, z1 - z0), x = (x0 + x1) / 2, z = (z0 + z1) / 2; if (!okSpot(x, z)) continue; used++;
      for (let k = 0; k < 6; k++) {
        const sd = k % 2 ? 1 : -1, t = (k >> 1) * 16 - 16, hx = x + Math.cos(a) * sd * 16 + Math.sin(a) * t, hz = z - Math.sin(a) * sd * 16 + Math.cos(a) * t;
        if (!okSpot(hx, hz)) continue;
        const sx = 7 + rnd() * 5, sz = 6 + rnd() * 4, h = 4 + rnd() * 3;
        w.put(walls2[Math.floor(rnd() * 4)], new THREE.BoxGeometry(sx, h, sz), hx, h / 2, hz, a, true);
        w.put(roofs2[Math.floor(rnd() * 3)], new THREE.ConeGeometry(Math.max(sx, sz) * .78, 2.6, 4), hx, h + 1.3, hz, a + Math.PI / 4, true);
        const c = Math.max(sx, sz) / 2 + .5; w.addSolid(hx - c, hx + c, hz - c, hz + c, h);
      }
    }
  }

  // ---------- Bord de mer : palmiers et parasols ----------
  const leafM = mat(0x2f8f3a, { flatShading: true }), palmT = mat(0x8b6b45); applyLeaves(leafM).catch(() => {}); applyBark(palmT).catch(() => {});
  for (let i = -13; i <= 12; i++) {
    const x = i * 28 + rr(-6, 6), z = rr(358, 372); C(palmT, .22, .38, 7.5, x, 3.75, z, 6, true); so(x, z, .5, 7);
    for (let k = 0; k < 6; k++) { const g = new THREE.BoxGeometry(5.6, .1, 1.3); g.translate(2.8, 0, 0); g.rotateZ(-.4); w.put(leafM, g, x, 7.5, z, k * 1.05 + rnd(), true); }
  }
  for (let i = 0; i < 14; i++) { const x = rr(-380, 380), z = rr(380, 398), c = [0xe11d48, 0xf59e0b, 0x0ea5e9, 0xffffff][i % 4]; C(white, .07, .07, 2.7, x, 1.35, z, 6); w.put(mat(c), new THREE.ConeGeometry(1.9, .75, 10), x, 2.75, z, 0, true); }
  return out;
}
