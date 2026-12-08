// V15 : bâtiments publics visitables (hôpital, commissariat avec parking, mairie) et parkings à étages
import * as THREE from 'three';
import { applyPBR } from './pbr.js';

const KINDS = {
  hopital: { name: 'Hôpital de Talco', title: 'HÔPITAL', sub: 'URGENCES · 24h/24', wall: 0xf1f3f5, accent: 0xd62839, bg: '#0e7490', zf: 5, zb: -21, floor: ['#e9f1f4', '#cfe0e7'] },
  police: { name: 'Commissariat', title: 'COMMISSARIAT', sub: 'POLICE DE TALCO', wall: 0xcdd5e2, accent: 0x1e40af, bg: '#14275a', zf: -2, zb: -22, floor: ['#d9dde5', '#b9c0cc'] },
  mairie: { name: 'Mairie de Talco', title: 'MAIRIE', sub: 'HÔTEL DE VILLE', wall: 0xe6d9bb, accent: 0x9a3412, bg: '#5b2a14', zf: 3, zb: -21, floor: ['#e7dcc3', '#c9b995'] },
};

export function buildCivic(w, { mat, canvasTexture }, kind, cx, cz) {
  const K = KINDS[kind], { zf, zb } = K, H = 9, X0 = -19, X1 = 19;
  const M = (c, o = {}) => mat(c, { roughness: .8, ...o });
  const wallM = M(K.wall), inner = M(0xf2efe8), trim = M(0x8d96a3, { metalness: .5, roughness: .4 }), dark = M(0x2b2e35), wood = M(0x6a4a2c), white = M(0xf4f4f4);
  const accent = M(K.accent), steel = M(0xaab2bd, { metalness: .8, roughness: .3 }), screen = new THREE.MeshBasicMaterial({ color: 0x3a6fd8 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x9ed0e6, transparent: true, opacity: .32, roughness: .1, metalness: .3, depthWrite: false });
  const lamp = new THREE.MeshBasicMaterial({ color: 0xfff3d6 });
  const tile = canvasTexture(128, (g, s) => { for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = K.floor[(x + y) % 2]; g.fillRect(x * s / 4, y * s / 4, s / 4, s / 4); } });
  tile.repeat.set(10, 7);
  const floorM = new THREE.MeshStandardMaterial({ map: tile, roughness: .35, metalness: .1, emissive: 0x1a1a1a });
  const sign = new THREE.MeshStandardMaterial({
    map: canvasTexture(512, (g, s) => {
      g.fillStyle = K.bg; g.fillRect(0, 0, s, s); g.strokeStyle = '#fff'; g.lineWidth = 8; g.strokeRect(10, 10, s - 20, s - 20);
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `bold ${K.title.length > 9 ? 72 : 100}px system-ui, sans-serif`; g.fillText(K.title, s / 2, s / 2 - 36);
      g.font = 'bold 44px system-ui, sans-serif'; g.fillText(K.sub, s / 2, s / 2 + 70);
    }), roughness: .5, emissive: 0x333333,
  });
  const B = (m, bw, bh, bd, x, y, z, sh = true) => w.box(m, bw, bh, bd, cx + x, y, cz + z, sh);
  const S = (x0, x1, z0, z1, h = 9) => w.addSolid(cx + x0, cx + x1, cz + z0, cz + z1, h);
  const solidBox = (m, bw, bh, bd, x, y, z) => { B(m, bw, bh, bd, x, y, z); S(x - bw / 2, x + bw / 2, z - bd / 2, z + bd / 2, y + bh / 2); };
  // Mur avec ouvertures : axis 'x' (le long de x, à z fixe) ou 'z' ; gaps = [centre, largeur]
  function wall(axis, fixed, lo, hi, gaps = [], m = inner, h = H, t = .6) {
    let cur = lo;
    const seg = (a, b) => { const l = b - a; if (l < .05) return; const c = (a + b) / 2;
      if (axis === 'x') { B(m, l, h, t, c, h / 2, fixed); S(a, b, fixed - t / 2, fixed + t / 2, h); } else { B(m, t, h, l, fixed, h / 2, c); S(fixed - t / 2, fixed + t / 2, a, b, h); } };
    for (const [c, gw] of [...gaps].sort((p, q) => p[0] - q[0])) {
      seg(cur, c - gw / 2); cur = c + gw / 2;
      if (axis === 'x') B(m, gw, h - 3.6, t, c, 3.6 + (h - 3.6) / 2, fixed); else B(m, t, h - 3.6, gw, fixed, 3.6 + (h - 3.6) / 2, c);
    }
    seg(cur, hi);
  }
  const chair = (x, z, ry = 0) => { B(dark, .9, .12, .9, x, .5, z, false); B(dark, .9, .8, .12, x, .95, z + (ry ? .4 : -.4), false); B(steel, .1, .5, .1, x, .25, z, false); };
  const desk = (x, z, dw = 2.4, dd = 1.2, mon = true) => { solidBox(wood, dw, .8, dd, x, .45, z); if (mon) { B(dark, .7, .45, .08, x, 1.05, z - dd * .2, false); B(screen, .62, .38, .02, x, 1.05, z - dd * .2 + .05, false); } };
  const bed = (x, z) => { solidBox(steel, 2.1, .5, 3.8, x, .55, z); B(white, 1.9, .3, 3.6, x, .95, z, false); B(white, .9, .2, .7, x, 1.2, z - 1.4, false); B(accent, 1.9, .06, 1.6, x, 1.12, z + .5, false); B(steel, 2.1, 1, .12, x, 1.1, z - 1.9, false); };
  const plant = (x, z) => { B(M(0x7a5232), .7, .6, .7, x, .35, z, false); B(M(0x2f7d3a), .9, 1.1, .9, x, 1.2, z, false); S(x - .4, x + .4, z - .4, z + .4, 2); };
  const light = (x, z) => B(lamp, 2.4, .1, .5, x, H - .1, z, false);
  const floorLine = (m, x, z, lw, ld) => B(m, lw, .02, ld, x, .265, z, false);

  // Coque : murs, façade vitrée, toit, corniche, enseigne
  wall('x', zb, X0, X1, [], wallM, H, .8); wall('z', X0, zb, zf, [], wallM, H, .8); wall('z', X1, zb, zf, [], wallM, H, .8);
  wall('x', zf, X0, X1, [[0, 7.4]], wallM, H, .8);
  for (let x = -15.5; x <= 15.5; x += 5.2) if (Math.abs(x) > 5) { B(glass, 3.4, 2.6, .2, x, 4.2, zf + .5, false); B(trim, 3.7, .18, .26, x, 5.6, zf + .5, false); B(trim, 3.7, .18, .26, x, 2.9, zf + .5, false); }
  for (const s of [-1, 1]) for (let z = zb + 4; z < zf - 3; z += 5.5) B(glass, .2, 2.4, 3, s * (X1 + .5), 4.2, z, false);
  B(wallM, 40.4, 1, 41, 0, H + .5, (zb + zf) / 2 - .5); B(trim, 41.4, .5, 42, 0, H + 1.2, (zb + zf) / 2 - .5);
  B(accent, 41, .5, .6, 0, H - .4, zf + .55, false);
  w.put(sign, new THREE.PlaneGeometry(10, 10 * .5).translate(0, 0, 0), cx, 7.2, cz + zf + .45);
  // Perron et auvent
  B(M(0xb9b4a8), 10, .22, 2.4, 0, .11, zf + 1.4); B(M(0xb9b4a8), 8.4, .14, 1.6, 0, .07, zf + 3.1);
  B(trim, 12, .35, 4.2, 0, 6.2, zf + 2.3); for (const s of [-1, 1]) { B(trim, .45, 6, .45, s * 5.6, 3, zf + 4); S(s * 5.6 - .25, s * 5.6 + .25, zf + 3.75, zf + 4.25, 6); }
  B(lamp, 8, .1, .4, 0, 5.95, zf + 2.3, false);
  // Sol, plafonniers
  B(floorM, 37.6, .06, zf - zb - 1, 0, .23, (zb + zf) / 2, false);
  for (let x = -14; x <= 14; x += 7) for (let z = zb + 5; z < zf - 2; z += 7) light(x, z);

  const out = { name: K.name, kind, pos: { x: cx, z: cz }, door: { x: cx, z: cz + zf + 2 }, staff: [], bays: [], spawn: null };
  const npc = (type, x, z, cap = 0, pose = 'stand', y = 0) => out.staff.push({ type, x: cx + x, z: cz + z, cap, pose, y });

  if (kind === 'hopital') {
    // Croix rouge lumineuse sur le toit
    B(M(0xd62839, { emissive: 0xaa1020 }), 5, 1.6, .6, 0, H + 3.2, zf - .5, false); B(M(0xd62839, { emissive: 0xaa1020 }), 1.6, 5, .6, 0, H + 3.2, zf - .5, false);
    // Accueil, salle d'attente, plantes
    solidBox(white, 9, 1.1, 1.5, 0, .6, -.6); B(accent, 9.2, .12, 1.7, 0, 1.2, -.6, false); B(dark, .8, .5, .08, -2, 1.55, -.9, false); B(screen, .7, .4, .02, -2, 1.55, -.85, false);
    for (const [x, z] of [[-14, 1.6], [-14, 3.4], [-11.4, 1.6], [-11.4, 3.4], [11.4, 1.6], [11.4, 3.4], [14, 1.6], [14, 3.4]]) chair(x, z, 1);
    plant(-17, 4); plant(17, 4); plant(-3.5, 3.8); plant(3.5, 3.8); solidBox(M(0x5b7fa6, { metalness: .4 }), 1.4, 2.1, .9, 17, 1.1, -2.6);
    floorLine(M(0xd62839), 0, -8, .5, 8); floorLine(M(0x16a34a), -12, -8, .5, 8); floorLine(M(0x2563eb), 12, -8, .5, 8);
    // Couloir z = -4 : trois accès ; cloisons x = -6 et x = 6 ; chambre de réveil à droite
    wall('x', -4, X0, X1, [[-12, 3.6], [0, 3.6], [12, 3.6]]);
    wall('z', -6, zb, -4, []); wall('z', 6, zb, -4, []);
    wall('x', -12.5, -6, X0 + .4, []);                   // sépare deux salles à gauche (porte à gauche du mur)
    for (const [x, z] of [[-15, -8], [-9, -8], [-15, -17], [-9, -17]]) { bed(x, z); }
    for (const [x, z, p] of [[-15, -8, 'patient'], [-9, -17, 'patient']]) npc(p, x, z, 0, 'lie', 1.15);
    solidBox(steel, 1.4, .9, 3, 0, .5, -13); B(M(0xd9e0e6, { emissive: 0x555555 }), 2.2, .12, 2.2, 0, 7.4, -13, false); B(steel, .1, 1.8, .1, 0, 8.4, -13, false);
    solidBox(steel, 1.8, 1, .7, -3.4, .55, -19.4); solidBox(steel, 1.8, 1, .7, 3.4, .55, -19.4);
    npc('doctor', 1.4, -11.4, Math.PI * .5); npc('nurse', -1.8, -14.5, 0);
    bed(12, -8); bed(15.6, -14); out.spawn = { x: cx + 12, z: cz - 5.2 }; npc('patient', 15.6, -14, 0, 'lie', 1.15);
    wall('x', -10.5, 7.6, X1 - .2, [[10, 3.2]]); desk(15, -6.4); 
    npc('nurse', -5, -2, Math.PI); npc('nurse', 4, -2, Math.PI); npc('doctor', 11, -2.4, Math.PI * .5); npc('visitor', -13, 2.6, 0, 'sit'); npc('visitor', 14, 2.6, 0, 'sit');
    for (const x of [-14, -7, 7, 14]) out.bays.push({ x: cx + x, z: cz + zf + 11, cap: Math.PI, type: 'ambulance' });
    B(accent, 8.4, .5, .4, 0, 6.6, zf + 4.2, false);
  } else if (kind === 'police') {
    // Gyrophares et antenne
    for (const s of [-1, 1]) B(M(s < 0 ? 0xff2030 : 0x2050ff, { emissive: s < 0 ? 0xaa0010 : 0x1030aa }), 1.4, .6, .8, s * 1.8, H + 2, zf - .6, false);
    B(steel, .25, 6, .25, 14, H + 4, zb + 5, false);
    // Accueil et banque d'accueil, bancs
    solidBox(M(0x23396b), 10, 1.1, 1.4, 0, .6, -5.4); B(white, 10.2, .1, 1.6, 0, 1.2, -5.4, false);
    chair(-14, -3.4, 1); chair(-12.4, -3.4, 1); chair(12.4, -3.4, 1); chair(14, -3.4, 1);
    plant(-17, -3.2); plant(17, -3.2); B(M(0x1e3a8a), 1.4, 1.1, .1, -9.5, 4.5, -2.3, false); // panneau d'affichage
    // Cloison de fond, bureaux à gauche, salle de briefing au centre, cellules à droite
    wall('x', -10, X0, X1, [[-12, 3.6], [0, 3.6], [12, 3.6]]); wall('z', -6, zb, -10, []); wall('z', 6, zb, -10, []);
    for (const [x, z] of [[-15, -14], [-9.6, -14], [-15, -19.4], [-9.6, -19.4]]) { desk(x, z); chair(x, z + 1.3, 1); }
    solidBox(wood, 8, .8, 2.2, 0, .45, -16); for (const x of [-3, -1, 1, 3]) { chair(x, -14.2, 1); chair(x, -17.8, 0); }
    B(M(0xf5f5f0), 7, 2.4, .1, 0, 4.5, zb + .5, false); B(accent, 6.6, .3, .12, 0, 5.4, zb + .56, false);
    for (const z of [-16, -19.4]) wall('x', z + 0, 6.2, X1 - .2, [[12, 3]], M(0x3b3f48), 4, .15);
    for (let z = -22; z < -10; z += .5) if (Math.abs(((z + 22) % 6) - 0) > .8) B(dark, .07, 3.4, .07, 6.4, 1.8, z, false);
    for (const z of [-13.4, -17.4, -21]) { bed(11.6, z - 0.2); }
    npc('prisoner', 11.6, -13.6, 0, 'lie', 1.15); npc('prisoner', 11.6, -21, 0, 'lie', 1.15);
    npc('cop', 0, -6.8, 0); npc('cop', -15, -12.6, Math.PI); npc('cop', 3, -15, Math.PI * 1.5, 'stand'); npc('cop', 12, -9, Math.PI);
    npc('visitor', -13.7, -3.9, 0, 'sit');
    solidBox(M(0x3b3f48, { metalness: .6 }), 3, 2.4, .6, -17, 1.3, -21.2); B(M(0x111111), 2.6, .5, .1, -17, 2.1, -20.85, false);
    // Parking de la police (devant le commissariat)
    const asphalt = M(0x3f424a), paint = M(0xe9e9e9);
    B(asphalt, 44, .06, 25, 0, .26, zf + 12.8, false);
    for (const row of [zf + 7, zf + 17]) for (const bx of [-18, -14, -10, 10, 14, 18]) {
      B(paint, .15, .02, 5.2, bx - 2, .3, row, false); B(paint, .15, .02, 5.2, bx + 2, .3, row, false);
      out.bays.push({ x: cx + bx, z: cz + row, cap: Math.PI, type: 'police' });
    }
    B(M(0xfacc15), .25, 1.2, .25, -5, .8, zf + 24, false); B(M(0xfacc15), .25, 1.2, .25, 5, .8, zf + 24, false);
    B(white, 8, .4, .16, -9, 1.1, zf + 24, false); B(white, 8, .4, .16, 9, 1.1, zf + 24, false);
    B(M(0x15803d), 6, .5, .3, 0, 3, zf + 22, false);
    w.put(M(0xd2d6dc), new THREE.CylinderGeometry(.12, .12, 11, 8), cx - 20, 5.5, cz + zf + 2); B(accent, 2.6, 1.6, .06, -18.7, 9.6, zf + 2, false);
  } else {
    // Mairie : colonnade, comptoirs, bureau du maire, tour de l'horloge
    const clock = new THREE.MeshStandardMaterial({ map: canvasTexture(256, (g, s) => {
      g.fillStyle = '#f8f5ea'; g.fillRect(0, 0, s, s); g.strokeStyle = '#222'; g.lineWidth = 10; g.beginPath(); g.arc(s / 2, s / 2, s / 2 - 14, 0, 7); g.stroke();
      for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; g.beginPath(); g.moveTo(s / 2 + Math.sin(a) * 96, s / 2 - Math.cos(a) * 96); g.lineTo(s / 2 + Math.sin(a) * 114, s / 2 - Math.cos(a) * 114); g.stroke(); }
      g.lineWidth = 9; g.beginPath(); g.moveTo(s / 2, s / 2); g.lineTo(s / 2 + 50, s / 2 - 30); g.stroke(); g.lineWidth = 6; g.beginPath(); g.moveTo(s / 2, s / 2); g.lineTo(s / 2 - 8, s / 2 - 84); g.stroke();
    }), roughness: .5 });
    B(wallM, 9, 11, 9, 0, H + 6.5, zb + 11); B(trim, 10, .8, 10, 0, H + 12.4, zb + 11); w.put(M(0x4a5c6a), new THREE.ConeGeometry(6.4, 5, 4), cx, H + 15, cz + zb + 11, Math.PI / 4, true);
    for (const [dx, dz, ry] of [[0, 4.6, 0], [0, -4.6, Math.PI], [4.6, 0, Math.PI / 2], [-4.6, 0, -Math.PI / 2]]) w.put(clock, new THREE.PlaneGeometry(5, 5), cx + dx, H + 7.5, cz + zb + 11 + dz, ry);
    for (let x = -16; x <= 16; x += 6.4) { w.put(M(0xf0ebdc), new THREE.CylinderGeometry(.55, .65, 8.4, 14), cx + x, 4.4, cz + zf + 5.2, 0, true); S(x - .6, x + .6, zf + 4.6, zf + 5.8, 8); }
    B(M(0xf0ebdc), 40, .8, 4.2, 0, 8.8, zf + 3.4);
    for (let x = -12; x <= 12; x += 6) if (Math.abs(x) > 3) { w.put(M(0xf0ebdc), new THREE.CylinderGeometry(.5, .6, 8.2, 14), cx + x, 4.3, cz - 1, 0, true); S(x - .55, x + .55, -1.55, -.45, 8); }
    solidBox(wood, 7, 1.1, 1.3, -9, .6, 0.4); solidBox(wood, 7, 1.1, 1.3, 9, .6, 0.4);
    B(M(0x9a3412), 6, .02, 14, 0, .1, -10, false);
    wall('x', -14, X0, X1, [[0, 5]], inner); wall('z', -7, zb, -14, []); wall('z', 7, zb, -14, []);
    desk(0, -19, 4, 1.6); chair(0, -17.4, 0); B(M(0x1d4ed8), .12, 5, .12, -4.5, 2.5, zb + 1.2, false); B(M(0x1d4ed8), 2.2, 1.4, .06, -3.4, 4.2, zb + 1.2, false); B(M(0xdc2626), 1.1, 1.4, .06, -4.2, 4.2, zb + 1.2, false);
    for (const x of [-13, 13]) { desk(x, -17); chair(x, -15.6, 0); desk(x, -20.5); }
    plant(-17, 2); plant(17, 2); plant(-3, -12.6); plant(3, -12.6);
    npc('clerk', -9, -0.6, 0); npc('clerk', 9, -0.6, 0); npc('mayor', 0, -20.2, 0); npc('clerk', -13, -18.4, 0); npc('visitor', -4, 0, 0); npc('visitor', 5, -6, Math.PI * .5);
    // Fontaine devant
    w.put(M(0xd6d3cd), new THREE.CylinderGeometry(3.4, 3.8, .8, 28), cx, .5, cz + zf + 14, 0, true); w.put(M(0x38bdf8, { roughness: .05, metalness: .6 }), new THREE.CylinderGeometry(3, 3, .2, 28), cx, .92, cz + zf + 14);
    w.put(M(0xd6d3cd), new THREE.CylinderGeometry(.35, .6, 2.6, 10), cx, 1.8, cz + zf + 14, 0, true); S(-3.6, 3.6, zf + 10.4, zf + 17.6, 1);
    for (const s of [-1, 1]) { w.put(M(0xd2d6dc), new THREE.CylinderGeometry(.1, .1, 11, 8), cx + s * 14, 5.5, cz + zf + 10); B(M(s < 0 ? 0x1d4ed8 : 0xdc2626), 2.4, 1.5, .05, s * 14 + 1.3, 10, zf + 10, false); }
  }
  return out;
}

/* ---------- Parking à étages : 3 niveaux, deux rampes, pilastres, voitures garées ---------- */
export function buildGarage(w, { mat, canvasTexture }, cx, cz, label = 'P') {
  const M = (c, o = {}) => mat(c, { roughness: .85, ...o });
  const conc = M(0xb4b2ab), conc2 = M(0x8d8b85), asphalt = M(0x3d4046), paint = M(0xe9e9e9), dark = M(0x2b2e35), lampM = new THREE.MeshBasicMaterial({ color: 0xfff3d6 });
  const B = (m, bw, bh, bd, x, y, z, sh = true) => w.box(m, bw, bh, bd, cx + x, y, cz + z, sh);
  const S = (x0, x1, z0, z1, h = 14, y0, y1) => w.addSolid(cx + x0, cx + x1, cz + z0, cz + z1, h, y0, y1);
  const L1 = 5.5, L2 = 11, N = 21, bays = [], WH = L2 + 1.1;
  const signTex = lvl => new THREE.MeshStandardMaterial({ map: canvasTexture(128, (g, s) => { g.fillStyle = '#1d4ed8'; g.fillRect(0, 0, s, s); g.fillStyle = '#fff'; g.font = 'bold 70px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label + lvl, s / 2, s / 2); }), emissive: 0x223355 });
  // Dalles : rez, niveau 1 (sans la rampe A), toit (sans la rampe B)
  B(asphalt, 42, .06, 42, 0, .23, 0, false);
  B(conc, 34, .5, 42, -4, L1 - .25, 0); B(conc, 8, .5, 4, 17, L1 - .25, -19); B(asphalt, 34, .04, 42, -4, L1 + .02, 0, false);
  B(conc, 26, .5, 42, 0, L2 - .25, 0); B(conc, 8, .5, 4, -17, L2 - .25, -19); B(asphalt, 26, .04, 42, 0, L2 + .02, 0, false);
  // Rampes : A à l'est (rez → niveau 1), B à l'ouest (niveau 1 → toit)
  const ramp = (x, h0) => { const r = new THREE.Mesh(new THREE.BoxGeometry(8, .5, Math.hypot(38, L1)), conc2); r.position.set(cx + x, h0 + L1 / 2 - .25, cz + 2); r.rotation.x = Math.atan2(L1, 38); r.castShadow = r.receiveShadow = true; w.scene.add(r); };
  ramp(17, 0); ramp(-17, L1);
  // Pilastres (collision) et murs : nord, est, ouest pleins ; sud ouvert (rez : voitures, rampe A)
  for (const x of [-12, -4, 4, 12]) for (const z of [-15, -5, 5, 15]) { B(conc2, 1.1, L2 + .2, 1.1, x, (L2 + .2) / 2, z); S(x - .55, x + .55, z - .55, z + .55, L2); }
  B(conc, 42, WH, .8, 0, WH / 2, -21); S(-21, 21, -21.4, -20.6, WH);
  for (const s of [-1, 1]) { B(conc, .8, WH, 42, s * 21, WH / 2, 0); S(s * 21 - .4, s * 21 + .4, -21, 21, WH); }
  B(conc, 12.4, WH, .8, -14.8, WH / 2, 21); S(-21, -8.6, 20.6, 21.4, WH);
  B(conc, 4, WH, .8, 10.6, WH / 2, 21); S(8.6, 12.6, 20.6, 21.4, WH);
  B(conc, 17.2, WH - 4.2, .8, 0, 4.2 + (WH - 4.2) / 2, 21); B(conc, 8.4, WH - 4.8, .8, 16.8, 4.8 + (WH - 4.8) / 2, 21);
  S(-8.6, 8.6, 20.6, 21.4, WH, L1 - 1, L2 + 4);
  // Séparations : rampe A | niveaux (x = 13), rampe B | niveau 1 (x = -13), garde-corps du toit
  B(conc, .5, 1.3, 33, 12.7, .65, 4.5); B(conc, .5, 1.3, 33, 12.7, L1 + .65, 4.5); S(12.45, 12.95, -12, 21, 1.3);
  B(conc, .5, 1.3, 29, -12.7, L1 + .65, -2.5); S(-12.95, -12.45, -17, 12, 1.3);
  B(conc, .5, 1.3, 9, 12.7, L2 + .65, -16.5); S(12.45, 12.95, -21, -12, 1.3, L2 - 1, L2 + 4);
  B(conc, .5, 1.3, 9, -12.7, L2 + .65, 16.5); S(-12.95, -12.45, 12, 21, 1.3, L2 - 1, L2 + 4);
  B(conc, .5, 1.3, 38, 12.7, L2 + .65, 2); B(conc, .5, 1.3, 38, -12.7, L2 + .65, 2);
  // Marquage des places, numéros de niveau, plafonniers
  for (const [lv, c] of [[.3, 0], [L1 + .1, 1], [L2 + .1, 2]]) {
    for (let z = -17; z <= 17; z += 4.4) for (const x of [-9, 9]) B(paint, 7, .02, .14, x, lv + .02, z, false);
    B(signTex(c), 3, 3, .1, -4, lv + 3, -20.4, false);
    if (lv < L2) for (let x = -16; x <= 16; x += 8) for (let z = -16; z <= 16; z += 8) B(lampM, 2.2, .08, .4, x, lv + L1 - .5, z, false);
  }
  for (const x of [-9, 9]) for (const z of [-17, -12.6, -8.2, -3.8, .6, 5, 9.4, 13.8, 17.5]) for (const y of [.3, L1 + .1, L2 + .1]) {
    if (y === L1 + .1 && x < 0 && z > 12) continue;
    bays.push({ x: cx + x, z: cz + z, y, cap: x < 0 ? Math.PI / 2 : -Math.PI / 2 });
  }
  // Hauteur du sol sous (x, z) pour un objet à la hauteur y : la plus haute surface atteignable
  const heightAt = (x, z, y = 0) => {
    const lx = x - cx, lz = z - cz;
    if (Math.abs(lx) > N || Math.abs(lz) > N) return null;
    let best = 0;
    const cand = h => { if (h <= y + 1.2 && h > best) best = h; };
    if (lx >= 13 && lz >= -17) cand(L1 * (21 - lz) / 38); else cand(L1);
    if (lx <= -13 && lz >= -17) cand(L1 + L1 * (21 - lz) / 38);
    if ((lx >= -13 && lx <= 13) || (lz < -17 && lx <= 13)) cand(L2);
    return best;
  };
  return { pos: { x: cx, z: cz }, heightAt, bays, name: 'Parking ' + label };
}

/* ---------- Quartier résidentiel : quatre maisons visitables par îlot (salon-cuisine, chambre, salle de bain) ---------- */
export function buildHouses(w, { mat }, cx, cz) {
  const M = (c, o = {}) => mat(c, { roughness: .85, ...o });
  const walls = [M(0xe8dcc4), M(0xd9a77f), M(0xc9d3dd), M(0xe6c7a1)], roofs = [M(0xa4452f), M(0x7a3b2c), M(0x555b66)];
  roofs.forEach(m => applyPBR(m, 'roof', { repeat: 2.2, normal: 1.1, rough: .94, metal: 0 }).catch(() => {}));
  const inner = M(0xf4f1ea), wood = M(0x6a4a2c), dark = M(0x2b2e35), grass = M(0x4f9a43), white = M(0xf4f4f4), sofaM = M(0x7a3f3f), bedM = M(0x3f5f7a), rug = M(0xa4503f), tileM = M(0xb59a7a), bathM = M(0x9fc3d6);
  const glass = new THREE.MeshStandardMaterial({ color: 0x9ed0e6, transparent: true, opacity: .35, roughness: .1, metalness: .3, depthWrite: false });
  const lampM = new THREE.MeshBasicMaterial({ color: 0xfff3d6 }), screen = new THREE.MeshBasicMaterial({ color: 0x3a6fd8 }), green = M(0x3c7d34);
  const out = { houses: [], staff: [] };
  [[-12.5, -12.5], [12.5, -12.5], [-12.5, 12.5], [12.5, 12.5]].forEach(([sx, sz], n) => {
    const f = sz > 0 ? 1 : -1, W = 19, D = 17, hx = cx + sx, hz = cz + sz, H = 4.6;
    const B = (m, bw, bh, bd, x, y, z, sh = true) => w.box(m, bw, bh, bd, hx + x, y, hz + z * f, sh);
    const S = (x0, x1, z0, z1, h = 5) => { const a = z0 * f, b = z1 * f; w.addSolid(hx + x0, hx + x1, hz + Math.min(a, b), hz + Math.max(a, b), h); };
    const SB = (m, bw, bh, bd, x, y, z) => { B(m, bw, bh, bd, x, y, z); S(x - bw / 2, x + bw / 2, z - bd / 2, z + bd / 2, y + bh / 2); };
    const wall = (axis, fixed, lo, hi, gaps, m = inner, t = .5) => {
      let cur = lo;
      const seg = (a, b) => { const l = b - a; if (l < .05) return; const c = (a + b) / 2;
        if (axis === 'x') { B(m, l, H, t, c, H / 2, fixed); S(a, b, fixed - t / 2, fixed + t / 2, H); } else { B(m, t, H, l, fixed, H / 2, c); S(fixed - t / 2, fixed + t / 2, a, b, H); } };
      for (const [c, gw] of gaps) { seg(cur, c - gw / 2); cur = c + gw / 2; if (axis === 'x') B(m, gw, H - 2.6, t, c, 2.6 + (H - 2.6) / 2, fixed); else B(m, t, H - 2.6, gw, fixed, 2.6 + (H - 2.6) / 2, c); }
      seg(cur, hi);
    };
    const wm = walls[n % 4];
    wall('x', -D / 2, -W / 2, W / 2, [], wm, .6); wall('z', -W / 2, -D / 2, D / 2, [], wm, .6); wall('z', W / 2, -D / 2, D / 2, [], wm, .6);
    wall('x', D / 2, -W / 2, W / 2, [[-4, 2.6]], wm, .6);
    for (const x of [-7, 3, 7]) B(glass, 2.4, 1.5, .2, x, 2.3, D / 2 + .35, false);
    for (const z of [-4, 4]) { B(glass, .2, 1.5, 2.4, -W / 2 - .35, 2.3, z, false); B(glass, .2, 1.5, 2.4, W / 2 + .35, 2.3, z, false); }
    B(roofs[n % 3], W + 1.4, .4, D + 1.4, 0, H + .2, 0); B(wm, W + .4, .5, D + .4, 0, H + .65, 0); B(M(0x555b66), 1.6, 2.2, 1.6, 6, H + 1.6, -4);
    B(M(0xb9b4a8), 4.4, .22, 2.2, -4, .3, D / 2 + 1.3); B(M(0x6b4a2f), 2.2, 2.6, .15, -4, 1.5, D / 2 + .1, false);
    B(tileM, W - 1, .06, D - 1, 0, .23, 0, false); B(grass, W + 3, .06, 4.2, 0, .23, D / 2 + 3.4, false);
    for (const x of [-4, 4]) B(lampM, 2, .08, .5, x, H - .1, 3, false);
    // Cloisons : chambre | salle de bain au fond, séjour devant
    wall('x', -1, -W / 2 + .4, W / 2 - .4, [[-4.5, 2.4], [5.5, 2.4]]); wall('z', 1, -D / 2 + .4, -1, []);
    // Chambre
    SB(bedM, 2.2, .6, 3.4, -5.5, .55, -5.3); B(white, 2, .2, .8, -5.5, 1, -6.6, false); SB(wood, 2.6, 2.6, .8, -8, 1.5, -7.9); SB(wood, .6, .55, .6, -3.4, .5, -7.6); B(lampM, .3, .3, .3, -3.4, 1, -7.6, false);
    // Salle de bain
    SB(white, 2.4, .7, 1.1, 6.5, .6, -7.6); SB(white, .8, .8, .6, 8.4, .6, -4); SB(white, .7, .9, .5, 3.4, .6, -7.8); B(glass, 1.6, .9, .05, 3.4, 2.3, -8.1, false);
    // Séjour : canapé, télé, tapis, table, cuisine
    B(rug, 5, .02, 3.4, -3, .27, 3.6, false); SB(sofaM, 3.6, .9, 1.1, -3, .7, 1.7); SB(dark, 2.4, 1.1, .4, -3, .8, 7.7); B(screen, 2.1, .9, .06, -3, 1.2, 7.45, false); SB(wood, 1.8, .45, 1, -3, .45, 4.4);
    SB(white, .9, .95, 6, 8.6, .75, 4.5); SB(white, 1.1, 2.1, 1, 8.6, 1.3, 7.8); SB(wood, 1.8, .8, 1.8, 3.2, .65, 3.6); for (const [dx, dz] of [[-1.5, 0], [1.5, 0], [0, -1.5], [0, 1.5]]) B(wood, .5, .5, .5, 3.2 + dx, .5, 3.6 + dz, false);
    SB(green, .7, 1.5, .7, -8.4, .9, 1.8);
    out.houses.push({ x: hx, z: hz, w: W, d: D, door: { x: hx - 4, z: hz + (D / 2 + 2.4) * f } });
    out.staff.push({ type: 'visitor', x: hx + 1, z: hz + 4.4 * f, cap: 0, pose: 'stand', y: .26 });
    if (n % 2) out.staff.push({ type: 'nurse', x: hx - 5.5, z: hz - 5.3 * f, cap: 0, pose: 'lie', y: 1.15 });
  });
  return out;
}
