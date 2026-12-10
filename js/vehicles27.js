// v27 : carrosseries dédiées pour le bus (type Heuliez GX), le camion (type Iveco S-Way) et l'ambulance (type Iveco Daily).
// Même contrat que carShape() de entities.js (paint, roof, glass, dark, chrome, heads, tails, mid, top, wz) + extras, decals, wheels.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/addons/utils/BufferGeometryUtils.js';
import { LOW } from './quality.js';

const nb = g => g.index ? g.toNonIndexed() : g;
export const bx = (w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) => {
  const g = new THREE.BoxGeometry(w, h, d); if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); if (rz) g.rotateZ(rz);
  return g.translate(x, y, z).toNonIndexed();
};
export const cyl = (r0, r1, len, x, y, z, axis = 'y', seg = 12) => {
  const g = new THREE.CylinderGeometry(r0, r1, len, LOW ? Math.min(seg, 8) : seg);
  if (axis === 'x') g.rotateZ(Math.PI / 2); else if (axis === 'z') g.rotateX(Math.PI / 2);
  return g.translate(x, y, z).toNonIndexed();
};
export const mg = list => list.length ? mergeGeometries(list.map(nb)) : new THREE.BufferGeometry();
/** Profil dessiné de côté (x = avant/arrière, y = hauteur) puis extrudé sur la largeur. */
export function extrude(shape, width, bevel = .09) {
  return new THREE.ExtrudeGeometry(shape, { depth: width - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: LOW ? 1 : 3, curveSegments: LOW ? 5 : 10 })
    .rotateY(-Math.PI / 2).translate((width - bevel * 2) / 2, 0, 0);
}

/* ---------- Matières et décalcomanies (textes, logos) ---------- */
const mats = new Map();
export function mm(d) {                                 // descripteur de matière → matière partagée
  const k = JSON.stringify(d);
  if (!mats.has(k)) {
    const m = new THREE.MeshStandardMaterial({ color: d.c, roughness: d.r ?? .55, metalness: d.m ?? .1 });
    if (d.e !== undefined) { m.emissive = new THREE.Color(d.e); m.emissiveIntensity = d.ei ?? 1; }
    mats.set(k, m);
  }
  return mats.get(k);
}
const tex = new Map();
export function decalMat(o) {
  const k = JSON.stringify(o);
  if (tex.has(k)) return tex.get(k);
  const W = 512, H = Math.max(32, Math.round(512 * (o.h / o.w))), c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  if (o.bg) { g.fillStyle = o.bg; g.fillRect(0, 0, W, H); }
  g.translate(W / 2, H / 2); if (o.mirror) g.scale(-1, 1);
  if (o.star) {                                         // étoile de vie
    g.fillStyle = o.bgStar || '#1d4ed8'; g.fillRect(-H / 2, -H / 2, H, H); g.fillStyle = '#fff'; g.beginPath();
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, r = i % 2 ? H * .13 : H * .36; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill();
    g.fillStyle = o.bgStar || '#1d4ed8'; g.fillRect(-H * .05, -H * .3, H * .1, H * .6);
  } else {
    let fs = H * .8; g.font = `${o.font || '800'} ${fs}px Arial, Helvetica, sans-serif`; const tw = g.measureText(o.text).width;
    if (tw > W * .92) { fs *= W * .92 / tw; g.font = `${o.font || '800'} ${fs}px Arial, Helvetica, sans-serif`; }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = o.fg || '#fff'; g.fillText(o.text, 0, H * .04);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = new THREE.MeshStandardMaterial({ map: t, roughness: .55, metalness: .05, transparent: !o.bg, depthWrite: !!o.bg, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  if (o.glow) { m.emissive = new THREE.Color(0xffffff); m.emissiveMap = t; m.emissiveIntensity = o.glow; }
  tex.set(k, m); return m;
}
const planeGeo = (w, h) => new THREE.PlaneGeometry(w, h);
/** Construit les meshes d'un modèle (extras = matières unies, decals = textes/logos). */
export function makeExtras(g) {
  const out = [];
  for (const e of g.extras || []) { const m = new THREE.Mesh(e.geo, mm(e.m)); m.castShadow = !!e.cast; out.push(m); }
  for (const d of g.decals || []) {
    const m = new THREE.Mesh(planeGeo(d.w, d.h), decalMat(d)); m.position.set(d.x, d.y, d.z); m.rotation.y = d.ry || 0; out.push(m);
  }
  return out;
}
const decal = (text, w, h, x, y, z, ry, o = {}) => ({ text, w, h, x, y, z, ry, ...o });
const SIDE = { L: Math.PI / 2, R: -Math.PI / 2 };       // +x = gauche du véhicule, −x = droite (portes côté droit)

/* ============================================================ BUS — type Heuliez GX 337 ============================================================ */
function bus(spec) {
  const { w, l } = spec, h = l / 2, T = 3.1, B = .34, ex = [], dc = [];
  const s = new THREE.Shape();
  const bv = .1, hh = h - bv, TT = T - bv, BB = B + bv;      // le chanfrein de l'extrusion agrandit le profil : on le dessine « à l'intérieur » pour que les cotes extérieures soient exactes
  s.moveTo(-hh + .2, BB); s.lineTo(hh - .2, BB); s.quadraticCurveTo(hh, BB, hh, BB + .22); s.lineTo(hh, TT - .3); s.quadraticCurveTo(hh, TT, hh - .35, TT);
  s.lineTo(-hh + .45, TT); s.quadraticCurveTo(-hh, TT, -hh, TT - .4); s.lineTo(-hh, BB + .22); s.quadraticCurveTo(-hh, BB, -hh + .2, BB);
  const roof = new THREE.Shape(); roof.moveTo(-h + .9, T - .01); roof.lineTo(h - .7, T - .01); roof.lineTo(h - .7, T); roof.lineTo(-h + .9, T); roof.closePath();
  const gl = [], dk = [], ch = [], hd = [], tl = [];
  // Baies vitrées côté gauche (8) et côté droit avec deux portes doubles
  const Lz = Array.from({ length: 8 }, (_, k) => [-4.45 + k * 1.2, 1.05]);
  Lz.push([4.95, .62]);                                  // vitre conducteur
  const Rz = [[-4.45, 1.05], [-3.25, 1.05], [-2.05, 1.05], [.45, 1.0], [1.6, 1.0], [2.55, .8]];
  for (const [z, pw] of Lz) gl.push(bx(.05, 1.42, pw, w / 2 + .012, 1.84, z));
  for (const [z, pw] of Rz) gl.push(bx(.05, 1.42, pw, -w / 2 - .012, 1.84, z));
  for (const dz of [-.85, 3.8]) {                        // portes à deux vantaux
    dk.push(bx(.07, 2.12, 1.4, -w / 2 - .018, 1.4, dz));
    gl.push(bx(.05, 1.7, .6, -w / 2 - .035, 1.66, dz - .33), bx(.05, 1.7, .6, -w / 2 - .035, 1.66, dz + .33));
    ch.push(bx(.04, 1.6, .035, -w / 2 - .04, 1.45, dz), bx(.05, .06, 1.2, -w / 2 - .04, .5, dz));
  }
  // Face avant : pare-brise en deux panneaux, bandeau de destination, pare-chocs, projecteurs
  gl.push(bx(w * .44, 1.58, .05, w * .235, 1.84, h + .015), bx(w * .44, 1.58, .05, -w * .235, 1.84, h + .015));
  dk.push(bx(.1, 1.6, .06, 0, 1.84, h + .03), bx(w + .04, .42, .36, 0, .52, h - .02), bx(w * .55, .3, .05, 0, .98, h + .02), bx(w * .96, .1, .06, 0, 2.7, h + .03));
  hd.push(bx(.46, .2, .08, w / 2 - .32, .86, h + .03), bx(.46, .2, .08, -w / 2 + .32, .86, h + .03));
  ch.push(bx(w * .5, .05, .04, 0, .98, h + .05));
  // Arrière : vitre, groupe moteur, pare-chocs, feux verticaux
  gl.push(bx(w * .72, .8, .05, 0, 2.4, -h - .015));
  dk.push(bx(w + .04, .34, .32, 0, .5, -h + .02), bx(w * .74, .55, .05, 0, 1.15, -h - .018), bx(w * .6, .08, .05, 0, 1.55, -h - .018));
  tl.push(bx(.14, .95, .07, w / 2 - .12, 1.15, -h - .035), bx(.14, .95, .07, -w / 2 + .12, 1.15, -h - .035));
  // Jupes, rétroviseurs en bras, essuie-glaces
  dk.push(bx(.05, .3, l - 1.4, w / 2 + .01, .56, 0), bx(.05, .3, l - 1.4, -w / 2 - .01, .56, 0));
  for (const sd of [-1, 1]) {
    dk.push(bx(.06, .06, .5, sd * (w / 2 + .22), 2.25, h - .3), bx(.12, .5, .1, sd * (w / 2 + .4), 2.0, h - .1), bx(.5, .03, .03, sd * .5, 1.18, h + .05, 0, 0, sd * .3));
  }
  // Roues : arches sombres, 2 essieux (le premier directeur)
  const wy = .53, wheels = [], arch = [];
  for (const z of [3.65, -3.15]) for (const sd of [-1, 1]) { wheels.push({ x: sd * (w / 2 - .13), z, s: 1.12, y: wy }); arch.push(cyl(.68, .68, .06, sd * (w / 2 + .012), wy, z, 'x', 18)); }
  dk.push(...arch);
  // Habillage : bandeau blanc, toit climatisation, logos
  const white = { c: 0xf4f6f8, r: .45 }, grey = { c: 0xc9ced6, r: .6 }, blue = { c: 0x1e3a8a, r: .5 };
  for (const sd of [-1, 1]) { ex.push({ geo: bx(.012, .26, l - 1.0, sd * (w / 2 + .006), .84, 0), m: white }, { geo: bx(.012, .09, l - 1.0, sd * (w / 2 + .006), .66, 0), m: blue }); }
  ex.push({ geo: mg([bx(1.5, .3, 2.7, 0, T + .2, -1.4), bx(1.3, .06, 1.0, 0, T + .08, 2.4), bx(.5, .12, .5, .4, T + .1, 3.9), cyl(.015, .015, .5, -.9, T + .3, -5, 'y', 6)]), m: grey, cast: true });
  ex.push({ geo: mg([bx(w * .9, .02, .5, 0, 1.02, h + .012), bx(.55, .3, .04, w / 2 - .5, 1.23, h + .03)]), m: { c: 0x20242b, r: .4 } });
  dc.push(decal('7   CENTRE-VILLE', 1.95, .3, 0, 2.87, h + .045, 0, { bg: '#0b0b0d', fg: '#ffb020', glow: 1.3, font: '700' }));
  dc.push(decal('7', .8, .3, 0, 2.85, -h - .045, Math.PI, { bg: '#0b0b0d', fg: '#ffb020', glow: 1.3 }));
  for (const sd of ['L', 'R']) dc.push(decal('7  CENTRE-VILLE', 1.3, .22, sd === 'L' ? w / 2 + .03 : -w / 2 - .04, 2.82, sd === 'L' ? 3.9 : 3.8, SIDE[sd], { bg: '#0b0b0d', fg: '#ffb020', glow: 1.2, font: '700' }));
  for (const sd of ['L', 'R']) dc.push(decal('HEULIEZ BUS', 2.1, .26, sd === 'L' ? w / 2 + .02 : -w / 2 - .02, .74, -3.9, SIDE[sd], { fg: '#1e3a8a' }));
  dc.push(decal('HEULIEZ', 1.1, .2, 0, 1.7, -h - .05, Math.PI, { fg: '#ffffff' }), decal('HEULIEZ', .9, .15, 0, .9, h + .06, 0, { fg: '#f4f6f8' }));
  return { paint: extrude(s, w, .1), roof: extrude(roof, w * .82, .05), glass: mg(gl), dark: mg(dk), chrome: mg(ch), heads: mg(hd), tails: mg(tl),
    mid: 0, top: T, wz: 3.4, extras: ex, decals: dc, wheels, custom: true };
}

/* ============================================================ CAMION — type Iveco S-Way (porteur 6x2) ============================================================ */
function truck(spec) {
  const { w, l } = spec, h = l / 2, T = 3.4, ex = [], dc = [], cw = w - .1;
  const cab = new THREE.Shape();                          // profil de la cabine : plancher à 0,95 m, toit à 3,4 m
  cab.moveTo(2.0, 1.05); cab.lineTo(3.95, 1.05); cab.quadraticCurveTo(4.08, 1.05, 4.08, 1.2); cab.lineTo(4.08, 2.85);
  cab.quadraticCurveTo(4.08, 3.24, 3.65, 3.3); cab.lineTo(2.3, 3.3); cab.quadraticCurveTo(2.0, 3.3, 2.0, 3.0); cab.closePath();
  const gl = [], dk = [], ch = [], hd = [], tl = [];
  gl.push(bx(cw * .92, 1.28, .05, 0, 2.28, 4.205));   // pare-brise
  for (const sd of [-1, 1]) gl.push(bx(.05, .92, 1.25, sd * (cw / 2 + .01), 2.3, 3.28), bx(.05, .5, .55, sd * (cw / 2 + .01), 1.6, 2.35));
  // Calandre, projecteurs, pare-chocs et marchepieds
  dk.push(bx(cw * .74, .72, .08, 0, 1.56, 4.2), bx(cw + .04, .46, .32, 0, .74, 4.1), bx(cw * .8, .2, .06, 0, 1.0, 4.22));
  ch.push(bx(cw * .74, .05, .1, 0, 1.94, 4.22), bx(cw * .74, .04, .1, 0, 1.18, 4.22), bx(.05, .7, .1, 0, 1.56, 4.23));
  hd.push(bx(.44, .3, .1, cw / 2 - .26, 1.5, 4.2), bx(.44, .3, .1, -cw / 2 + .26, 1.5, 4.2));
  dk.push(bx(.4, .06, .55, cw / 2 + .12, .82, 3.35), bx(.4, .06, .55, -cw / 2 - .12, .82, 3.35), bx(.4, .06, .5, cw / 2 + .12, 1.38, 3.3), bx(.4, .06, .5, -cw / 2 - .12, 1.38, 3.3));
  // Becquet de toit, rétroviseurs grand angle, échappement vertical
  ex.push({ geo: bx(cw * .92, .38, 1.15, 0, 3.55, 2.4, .12), m: { c: 0xe9edf2, r: .5 } });
  dk.push(bx(.06, .06, .65, cw / 2 + .32, 2.6, 4.0), bx(.06, .06, .65, -cw / 2 - .32, 2.6, 4.0),
    bx(.13, .55, .3, cw / 2 + .6, 2.55, 4.05), bx(.13, .55, .3, -cw / 2 - .6, 2.55, 4.05));
  ch.push(cyl(.09, .09, 2.5, -cw / 2 + .12, 2.2, 1.78, 'y', 10), cyl(.07, .12, .16, -cw / 2 + .12, 3.5, 1.78, 'y', 10));
  // Châssis, longerons, réservoirs, garde-boue, bavettes
  dk.push(bx(.2, .26, l - .9, .62, .7, -.15), bx(.2, .26, l - .9, -.62, .7, -.15), bx(w - .6, .22, l - 1.4, 0, .62, -.4));
  const wy = .56, wheels = [], arch = [];
  for (const z of [3.1, -1.85, -3.2]) for (const sd of [-1, 1]) { wheels.push({ x: sd * (w / 2 - .13), z, s: 1.18, y: wy }); arch.push(cyl(.74, .74, .06, sd * (w / 2 + .012), wy, z, 'x', 18)); }
  dk.push(...arch);
  ch.push(cyl(.3, .3, 1.3, w / 2 - .3, .82, .4, 'z', 12), cyl(.3, .3, 1.3, -w / 2 + .3, .82, .4, 'z', 12));
  dk.push(bx(.04, .5, .55, w / 2 - .12, .5, -3.65), bx(.04, .5, .55, -w / 2 + .12, .5, -3.65), bx(w - .3, .22, .2, 0, .5, -h - .02));
  tl.push(bx(.3, .3, .08, w / 2 - .25, 1.0, -h - .045), bx(.3, .3, .08, -w / 2 + .25, 1.0, -h - .045));
  // Caisse (blanc) : côtés nervurés, rail bas, portes arrière
  const cargo = { c: 0xf1f3f6, r: .55 }, rib = { c: 0xc3c9d2, r: .6 }, blue = { c: 0x1d4ed8, r: .45 };
  ex.push({ geo: bx(w, 2.62, 5.7, 0, 2.26, -1.32), m: cargo, cast: true });
  const ribs = []; for (let i = 0; i < 7; i++) for (const sd of [-1, 1]) ribs.push(bx(.04, 2.45, .07, sd * (w / 2 + .01), 2.27, -3.95 + i * .93));
  ribs.push(bx(w + .04, .1, 5.72, 0, 1.0, -1.32), bx(w + .04, .08, 5.72, 0, 3.56, -1.32), bx(.05, 2.4, .05, 0, 2.27, -4.19));
  ex.push({ geo: mg(ribs), m: rib });
  ex.push({ geo: mg([bx(.9, .05, .05, -.5, 2.3, -4.19), bx(.05, 2.4, .05, .02, 2.27, -4.19)]), m: { c: 0x8a919c, r: .5, m: .6 } });
  ex.push({ geo: mg([bx(w - .1, .26, .05, 0, 1.24, -4.18)]), m: { c: 0xf59e0b, r: .5 } });                // bande de signalisation arrière
  ex.push({ geo: mg([bx(.012, .32, 5.5, w / 2 + .008, 1.45, -1.32), bx(.012, .32, 5.5, -w / 2 - .008, 1.45, -1.32)]), m: blue });
  ex.push({ geo: mg([0, 1, 2, 3, 4].map(i => bx(.12, .1, .06, -.6 + i * .3, T + .27, 4.05))), m: { c: 0xffb020, e: 0xff9a00, ei: .9 } });   // feux de gabarit
  dc.push(decal('IVECO', 1.0, .2, 0, 1.58, 4.255, 0, { fg: '#ffffff' }));
  for (const sd of ['L', 'R']) {
    dc.push(decal('IVECO', 2.2, .5, sd === 'L' ? w / 2 + .03 : -w / 2 - .03, 2.5, -1.32, SIDE[sd], { fg: '#1d4ed8' }));
    dc.push(decal('S-WAY', .7, .13, sd === 'L' ? cw / 2 + .02 : -cw / 2 - .02, 1.45, 3.0, SIDE[sd], { fg: '#e5e7eb' }));
  }
  dc.push(decal('IVECO', 1.6, .34, 0, 2.5, -4.2, Math.PI, { fg: '#1d4ed8' }));
  return { paint: extrude(cab, cw, .1), roof: new THREE.BufferGeometry(), glass: mg(gl), dark: mg(dk), chrome: mg(ch), heads: mg(hd), tails: mg(tl),
    mid: 3.0, top: T, wz: 3.0, extras: ex, decals: dc, wheels, custom: true };
}

/* ============================================================ AMBULANCE — type Iveco Daily haut ============================================================ */
function ambulance(spec) {
  const { w, l } = spec, h = l / 2, T = 2.5, ex = [], dc = [];
  const s = new THREE.Shape();
  const hh = h - .09;                                        // profil dessiné « à l'intérieur » (voir bus)
  s.moveTo(-hh + .12, .47); s.lineTo(hh - .1, .47); s.quadraticCurveTo(hh, .49, hh, .66); s.lineTo(hh, .96); s.quadraticCurveTo(hh - .02, 1.06, hh - .25, 1.08);
  s.lineTo(1.67, 1.16); s.lineTo(.98, 2.41); s.lineTo(-hh + .15, 2.41); s.quadraticCurveTo(-hh, 2.41, -hh, 2.26); s.lineTo(-hh, .6); s.quadraticCurveTo(-hh, .47, -hh + .12, .47);
  const gl = [], dk = [], ch = [], hd = [], tl = [];
  gl.push(bx(w * .86, 1.34, .045, 0, 1.815, 1.445, -.51));                        // pare-brise incliné
  for (const sd of [-1, 1]) gl.push(bx(.05, .74, .8, sd * (w / 2 + .012), 1.86, 1.12), bx(.05, .42, .55, sd * (w / 2 + .012), 2.0, -.45), bx(.05, .42, .55, sd * (w / 2 + .012), 2.0, -1.4));
  gl.push(bx(.5, .5, .04, -.54, 1.75, -h - .014), bx(.5, .5, .04, .54, 1.75, -h - .014));
  dk.push(bx(w * .6, .3, .06, 0, .78, h + .02), bx(w + .04, .26, .28, 0, .52, h - .02), bx(w * .45, .1, .06, 0, 1.02, h + .02));
  hd.push(bx(.4, .2, .08, w / 2 - .28, .86, h + .02), bx(.4, .2, .08, -w / 2 + .28, .86, h + .02));
  ch.push(bx(w * .5, .04, .05, 0, .98, h + .04), bx(.04, .3, .05, 0, .78, h + .04));
  dk.push(bx(w - .1, .2, .3, 0, .5, -h - .08), bx(.03, 1.6, .03, 0, 1.45, -h - .014), bx(.2, .06, .04, .12, 1.55, -h - .03));
  tl.push(bx(.14, .75, .07, w / 2 - .1, 1.28, -h - .03), bx(.14, .75, .07, -w / 2 + .1, 1.28, -h - .03));
  for (const sd of [-1, 1]) {                                                    // rétroviseurs, porte coulissante (joints + poignée), marchepied
    dk.push(bx(.07, .07, .3, sd * (w / 2 + .15), 1.78, 1.85), bx(.1, .38, .17, sd * (w / 2 + .3), 1.74, 1.85));
    dk.push(bx(.03, 1.4, .03, sd * (w / 2 + .012), 1.5, -.1), bx(.03, 1.4, .03, sd * (w / 2 + .012), 1.5, -1.9), bx(.03, .03, 1.8, sd * (w / 2 + .012), 2.22, -1.0), bx(.03, .03, 1.8, sd * (w / 2 + .012), .84, -1.0));
    ch.push(bx(.04, .05, .3, sd * (w / 2 + .02), 1.45, -.2));
  }
  dk.push(bx(w - .3, .07, 1.1, 0, T + .035, .1), bx(.7, .07, .6, 0, T + .035, -1.9));
  // Habillage : bandes rouges, damier rétro-réfléchissant, étoile de vie, croix
  const red = { c: 0xd62839, r: .5 }, ylw = { c: 0xe9d200, r: .35, e: 0x403800, ei: .5 }, white = { c: 0xf6f7f9, r: .4 };
  for (const sd of [-1, 1]) ex.push({ geo: bx(.012, .22, 3.6, sd * (w / 2 + .006), 1.2, -.9), m: red });
  const chk = { r: [], y: [] };
  for (let i = 0; i < 16; i++) for (const sd of [-1, 1]) (i % 2 ? chk.r : chk.y).push(bx(.012, .22, .225, sd * (w / 2 + .007), .96, -h + .5 + i * .225));
  for (let i = 0; i < 10; i++) (i % 2 ? chk.r : chk.y).push(bx(.22, .24, .012, -w / 2 + .11 + i * .22, .98, -h - .007));
  ex.push({ geo: mg(chk.r), m: red }, { geo: mg(chk.y), m: ylw });
  ex.push({ geo: mg([bx(w - .35, .06, .42, 0, T + .08, -.4)]), m: { c: 0x20242b, r: .4 } });
  for (const sd of ['L', 'R']) {
    const x = sd === 'L' ? w / 2 + .02 : -w / 2 - .02;
    dc.push(decal('', .72, .72, x, 1.68, -1.55, SIDE[sd], { star: true, w: .72, h: .72 }));
    dc.push(decal('SAMU', 1.1, .32, x, 1.65, -.55, SIDE[sd], { fg: '#d62839' }));
    dc.push(decal('AMBULANCE', 1.7, .24, x, 1.22, -.9, SIDE[sd], { fg: '#ffffff', font: '700' }));
  }
  dc.push(decal('', .7, .7, 0, 2.05, -h - .03, Math.PI, { star: true, w: .7, h: .7 }), decal('AMBULANCE', 1.3, .22, 0, 1.12, -h - .03, Math.PI, { fg: '#d62839' }));
  dc.push(decal('AMBULANCE', 1.1, .2, 0, .85, h + .05, 0, { fg: '#d62839', mirror: true }));
  dc.push(decal('IVECO', .55, .12, 0, .78, h + .052, 0, { fg: '#ffffff' }));
  const wy = .47, wheels = [], arch = [];
  for (const z of [l * .31, -l * .31]) for (const sd of [-1, 1]) { wheels.push({ x: sd * (w / 2 - .12), z, s: 1, y: wy }); arch.push(cyl(.6, .6, .06, sd * (w / 2 + .01), wy, z, 'x', 16)); }
  dk.push(...arch);
  return { paint: extrude(s, w, .09), roof: new THREE.BufferGeometry(), glass: mg(gl), dark: mg(dk), chrome: mg(ch), heads: mg(hd), tails: mg(tl),
    mid: -.6, top: T, wz: l * .31, extras: ex, decals: dc, wheels, custom: true };
}

export const CUSTOM = { bus, camion: truck, ambulance };
