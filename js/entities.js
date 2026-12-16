// Voitures (modèles et physique), personnages, trafic et effets
import * as THREE from '../vendor/three.module.js';
import { mergeGeometries } from '../vendor/addons/utils/BufferGeometryUtils.js';
import { mat, node, rnd, HALF } from './world.js';
import { rampAt } from './stunts.js';
import { LOW } from './quality.js';
import { applyCarPaint, applyTire, applyCloth } from './pbr.js';
import { CUSTOM, makeExtras } from './vehicles27.js';

// max : m/s · acc : m/s² · grip : accélération latérale maximale · drift : tendance à glisser
export const MODELS = {
  citadine: { nom: 'Citadine', prix: 0, color: 0x16a34a, max: 38, acc: 8, grip: 24, drift: .1, w: 2, l: 4,
    cab: [1, -1.65, .35, -1.35, 1.78] },
  pickup:   { nom: 'Pickup', prix: 800, color: 0xe08a0b, max: 42, acc: 9.5, grip: 22, drift: .2, w: 2.3, l: 5,
    cab: [1.25, -.55, .65, -.45, 1.98] },
  sport:    { nom: 'Sportive', prix: 2000, color: 0xd1102f, max: 55, acc: 13, grip: 30, drift: .45, w: 2.15, l: 4.5,
    cab: [.7, -1.55, -.1, -.85, 1.6] },
  bolide:   { nom: 'Bolide', prix: 5000, color: 0x6d28d9, max: 68, acc: 16, grip: 36, drift: .4, w: 2.25, l: 4.7,
    cab: [.85, -1.4, -.05, -.65, 1.5] },
  suv:      { nom: 'SUV', prix: 1500, color: 0x1e3a8a, max: 46, acc: 10.5, grip: 24, drift: .1, w: 2.25, l: 4.8, cab: [1.05, -2, .55, -1.7, 2.1] },
  muscle:   { nom: 'Muscle car', prix: 3500, color: 0xf97316, max: 60, acc: 14, grip: 28, drift: .55, w: 2.2, l: 4.9, cab: [.45, -1.45, -.05, -.95, 1.55] },
  gt:       { nom: 'Supercar GT', prix: 8000, color: 0xfacc15, max: 74, acc: 17, grip: 38, drift: .4, w: 2.25, l: 4.6, cab: [.3, -1.55, -.4, -1, 1.38] },
  van:      { nom: 'Fourgon', color: 0xe5e7eb, max: 38, acc: 8, grip: 21, drift: .1, w: 2.15, l: 5.3, cab: [1.95, -2.2, 1.3, -2.1, 2.25] },
  taxi:     { nom: 'Taxi', color: 0xf5b700, max: 42, acc: 9.5, grip: 25, drift: .15, w: 2.1, l: 4.5, cab: [.85, -1.4, .3, -.95, 1.78] },
  ambulance:{ nom: 'Ambulance', color: 0xf8fafc, max: 44, acc: 9, grip: 22, drift: .1, w: 2.2, l: 5.4, cab: [1.95, -2.4, 1.3, -2.3, 2.3] },
  bus:      { nom: 'Bus', color: 0xf2b705, max: 30, acc: 5.5, grip: 17, drift: .05, w: 2.6, l: 11, cab: [5, -5.2, 4.6, -5, 3.1] },
  camion:   { nom: 'Camion', color: 0x2563eb, max: 32, acc: 6, grip: 17, drift: .05, w: 2.5, l: 8.4, cab: [4.1, -1.8, 3.5, -1.6, 2.9] },
  moto:     { nom: 'Moto', color: 0xdc2626, max: 60, acc: 15, grip: 34, drift: .3, w: .9, l: 2.3, cab: [.5, -.9, .2, -.5, 1.3] },
  police:   { nom: 'Police', color: 0xf1f5f9, max: 50, acc: 12, grip: 28, drift: .2, w: 2.15, l: 4.6, cab: [.85, -1.4, .3, -.95, 1.76] },
  compacte: { nom: 'Compacte', prix: 950, color: 0x0d9488, max: 40, acc: 8.5, grip: 25, drift: .08, w: 1.9, l: 3.75, cab: [.95, -1.35, .25, -1.1, 1.65] },
  berline: { nom: 'Berline', prix: 1800, color: 0x334155, max: 48, acc: 10, grip: 27, drift: .12, w: 2.05, l: 4.8, cab: [1.05, -1.85, .3, -1.45, 1.82] },
  crossover: { nom: 'Crossover', prix: 2400, color: 0x64748b, max: 45, acc: 10, grip: 25, drift: .1, w: 2.15, l: 4.55, cab: [1.1, -1.8, .45, -1.5, 2.0] },
  quatre4: { nom: '4x4', prix: 3200, color: 0x365314, max: 43, acc: 10, grip: 23, drift: .12, w: 2.3, l: 4.9, cab: [1.25, -1.9, .65, -1.55, 2.15] },
  coupe: { nom: 'Coupé', prix: 3900, color: 0x7c2d12, max: 58, acc: 14, grip: 31, drift: .32, w: 2.05, l: 4.35, cab: [.55, -1.5, -.05, -1.05, 1.62] },
  cabriolet: { nom: 'Cabriolet', prix: 4600, color: 0x0f766e, max: 54, acc: 12, grip: 29, drift: .22, w: 2.1, l: 4.4, cab: [.65, -1.45, .05, -1.0, 1.58] },
  luxe: { nom: 'Berline de luxe', prix: 6200, color: 0x111827, max: 56, acc: 12, grip: 30, drift: .12, w: 2.2, l: 5.15, cab: [1.15, -2.0, .35, -1.65, 1.95] },
  break: { nom: 'Break', prix: 2100, color: 0x475569, max: 46, acc: 10, grip: 26, drift: .1, w: 2.05, l: 4.95, cab: [1.1, -2.0, .4, -1.8, 1.9] },
  monospace: { nom: 'Monospace', prix: 2600, color: 0x9333ea, max: 42, acc: 9, grip: 24, drift: .08, w: 2.15, l: 4.8, cab: [1.55, -2.05, .95, -1.85, 2.15] },
  sportive2: { nom: 'Sportive GT-R', prix: 7200, color: 0xdc2626, max: 70, acc: 16, grip: 36, drift: .38, w: 2.2, l: 4.65, cab: [.35, -1.55, -.25, -.95, 1.48] },
};

/* ---------- Carrosseries : un profil dessiné de côté puis extrudé en largeur ---------- */
function extrude(shape, width, bevel = .09) {
  return new THREE.ExtrudeGeometry(shape, { depth: width - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: LOW ? 1 : 3, curveSegments: LOW ? 5 : 10 })
    .rotateY(-Math.PI / 2).translate((width - bevel * 2) / 2, 0, 0);
}
function boxAt(w, h, d, x, y, z) { return new THREE.BoxGeometry(w, h, d).translate(x, y, z).toNonIndexed(); }
const shapes = new Map();
const LOWBODY = new Set(['sport', 'bolide', 'gt', 'muscle']), BLACKROOF = new Set(['sport', 'gt', 'muscle', 'suv']);
function carShape(type) {
  if (shapes.has(type)) return shapes.get(type);
  if (CUSTOM[type]) { const o = CUSTOM[type](MODELS[type]); shapes.set(type, o); return o; }     // v27 : bus, camion et ambulance ont leur propre carrosserie
  const { w, l, cab: [f, r, rf, rr, top] } = MODELS[type], h = l / 2, wz = l * .31;
  const low = LOWBODY.has(type), belt = low ? 1 : 1.12;
  const s = new THREE.Shape();
  s.moveTo(-h, .5); s.lineTo(-wz - .57, .38); s.absarc(-wz, .46, .57, Math.PI, 0, true);
  s.lineTo(wz - .57, .38); s.absarc(wz, .46, .57, Math.PI, 0, true);
  s.lineTo(h - .08, .38); s.quadraticCurveTo(h + .05, .5, h, low ? .68 : .82);
  s.quadraticCurveTo(h - .15, low ? .82 : 1, f, belt); s.lineTo(r, belt + .03);
  s.quadraticCurveTo(-h + .1, belt + .04, -h, belt - .2); s.closePath();
  const glass = new THREE.Shape();
  glass.moveTo(f, belt - .04); glass.quadraticCurveTo((f + rf) / 2 + .12, (top + belt) / 2 + .08, rf, top);
  glass.quadraticCurveTo((rf + rr) / 2, top + .08, rr, top); glass.lineTo(r, belt - .02); glass.closePath();
  const roof = new THREE.Shape();
  roof.moveTo(rf + .1, top - .02); roof.quadraticCurveTo((rf + rr) / 2, top + .12, rr - .05, top - .02);
  roof.lineTo(rr, top - .08); roof.lineTo(rf + .04, top - .08); roof.closePath();

  const paint = [extrude(s, w)], roofG = [extrude(roof, w * .83, .05)];
  const mid = (rf + rr) / 2;
  for (const side of [-1, 1]) {
    paint.push(boxAt(.07, top - belt, .12, side * w * .415, (top + belt) / 2 - .03, mid));
    paint.push(boxAt(.28, .17, .2, side * (w / 2 + .1), belt + .1, f - .1));
    if (type === 'pickup') paint.push(boxAt(.18, .35, l * .33, side * (w / 2 - .12), belt + .15, -l * .31));
  }
  const dark = [boxAt(w * .92, .22, .22, 0, .48, h), boxAt(w * .92, .22, .22, 0, .5, -h),
    boxAt(w * .55, .2, .06, 0, low ? .58 : .7, h + .1), boxAt(w + .04, .12, wz * 2 - 1.2, 0, .42, 0), boxAt(w * .7, .35, l * .75, 0, .52, 0)];
  if (type === 'pickup') dark.push(boxAt(w - .4, .06, l * .31, 0, belt + .1, -l * .31));
  if (low) dark.push(boxAt(w * .95, .08, .42, 0, belt + (type === 'bolide' || type === 'gt' ? .38 : .2), -h + .25), boxAt(.1, .35, .2, -w * .3, belt + .1, -h + .25), boxAt(.1, .35, .2, w * .3, belt + .1, -h + .25));
  // Calandre et joints de portes
  dark.push(boxAt(w * .66, .26, .05, 0, low ? .56 : .66, h + .07));
  for (const side of [-1, 1]) for (const zz of [f - .12, (f + r) / 2 + .1, r + .3]) dark.push(boxAt(.03, belt - .5, .03, side * (w / 2 + .01), (belt + .5) / 2, zz));
  const chrome = [boxAt(.55, .16, .04, 0, .72, -h - .13)];
  for (const side of [-1, 1]) {
    chrome.push(boxAt(.04, .05, .26, side * (w / 2 + .01), belt - .12, mid - .15));
    chrome.push(new THREE.CylinderGeometry(.09, .09, .25, 10).rotateX(Math.PI / 2).translate(side * w * .28, .43, -h - .05).toNonIndexed());
  }
  const heads = [], tails = [];
  for (const side of [-1, 1]) {
    heads.push(boxAt(.46, .13, .1, side * w * .31, low ? .7 : .84, h + .06));
    tails.push(boxAt(.55, .12, .08, side * w * .28, belt - .22, -h - .09));
  }
  tails.push(boxAt(w * .5, .035, .05, 0, belt - .22, -h - .11));
  // Sculpte la carrosserie : nez et poupe affinés, vitrage incliné vers le centre
  const smooth = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
  const sculpt = geo => {
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i), z = p.getZ(i);
      p.setX(i, p.getX(i) * (1 - .13 * smooth((Math.abs(z) / h - .55) / .5) - .2 * smooth((y - belt + .08) / (top - belt)) - .06 * smooth((.75 - y) / .35)));
    }
    return geo;
  };
  const merge = list => sculpt(mergeGeometries(list.map(g => g.index ? g.toNonIndexed() : g)));
  const out = { paint: merge(paint), roof: merge(roofG), glass: merge([extrude(glass, w * .82, .05)]), dark: merge(dark), chrome: merge(chrome), heads: merge(heads), tails: merge(tails), mid, top, wz };
  shapes.set(type, out); return out;
}
const tireGeo = new THREE.LatheGeometry([[.28, -.19], [.4, -.2], [.46, -.14], [.47, 0], [.46, .14], [.4, .2], [.28, .19]].map(([x, y]) => new THREE.Vector2(x, y)), LOW ? 12 : 24).rotateZ(Math.PI / 2);
const rimGeo = mergeGeometries([
  new THREE.TorusGeometry(.28, .035, LOW ? 4 : 8, LOW ? 12 : 24).rotateY(Math.PI / 2).translate(.18, 0, 0),
  new THREE.TorusGeometry(.28, .035, LOW ? 4 : 8, LOW ? 12 : 24).rotateY(Math.PI / 2).translate(-.18, 0, 0),
  new THREE.CylinderGeometry(.08, .08, .42, LOW ? 6 : 10).rotateZ(Math.PI / 2),
  ...[0, 1, 2, 3, 4].map(k => new THREE.BoxGeometry(.4, .28, .07).translate(0, .14, 0).rotateX(k * Math.PI * .4)),
].map(g => g.toNonIndexed()));
const shadowTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  g.filter = 'blur(7px)'; g.fillStyle = '#000'; g.fillRect(12, 8, 40, 48);
  return new THREE.CanvasTexture(c);
})();
const blobMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: .55, depthWrite: false });
const beamTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const r = g.createLinearGradient(0, 128, 0, 0); r.addColorStop(0, '#998866'); r.addColorStop(1, '#000');
  g.filter = 'blur(8px)'; g.fillStyle = r; g.beginPath(); g.moveTo(44, 118); g.lineTo(84, 118); g.lineTo(118, 10); g.lineTo(10, 10); g.fill();
  return new THREE.CanvasTexture(c);
})();
export const beamMat = new THREE.MeshBasicMaterial({ map: beamTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 });
const beamGeo = new THREE.PlaneGeometry(8, 16).rotateX(-Math.PI / 2).rotateY(Math.PI);
const blobGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const paints = new Map();
function paintMat(color) {
  if (!paints.has(color)) paints.set(color, LOW ? new THREE.MeshStandardMaterial({ color, metalness: .45, roughness: .3 })
    : new THREE.MeshPhysicalMaterial({ color, metalness: .55, roughness: .32, clearcoat: 1, clearcoatRoughness: .08, envMapIntensity: 1.1 }));
  const m = paints.get(color); applyCarPaint(m).catch(() => {});     // paillettes métallisées + légère variation de brillance
  return m;
}
// Pneus : sculptures de la bande de roulement (une seule matière pour toutes les roues du jeu)
let tireMat = null;
function getTireMat() {
  if (!tireMat) { tireMat = new THREE.MeshStandardMaterial({ color: 0x1b1c21, roughness: .95 }); applyTire(tireMat).catch(() => {}); }
  return tireMat;
}

const flameGeo = new THREE.ConeGeometry(.13, 1.3, 10, 1, true).rotateX(-Math.PI / 2).translate(0, 0, -.65);
const flameMat = new THREE.MeshBasicMaterial({ color: 0x58b8ff, transparent: true, opacity: .85, blending: THREE.AdditiveBlending, depthWrite: false });
const GEARS = [0, .17, .31, .47, .64, .82, 1.02];
// v39 : détails de roue partagés entre tous les véhicules (même rendu, moins de mémoire et d'appels de dessin)
const wheelGeo = (() => {
  const c = {};
  return {
    disc: () => c.disc ||= new THREE.CylinderGeometry(.255, .255, .035, LOW ? 16 : 28),
    caliper: () => c.caliper ||= new THREE.BoxGeometry(.09, .22, .14),
    sidewall: () => c.sidewall ||= new THREE.TorusGeometry(.355, .012, 5, 24),
    bolts: () => c.bolts ||= mergeGeometries([0, 1, 2, 3, 4].map(i => { const a = i * Math.PI * 2 / 5; return new THREE.SphereGeometry(.025, 7, 6).translate(.235, Math.sin(a) * .19, Math.cos(a) * .19); })),
  };
})();
// Les petites pièces fixes de la carrosserie (rétros, joints, plaques…) sont fusionnées par matériau.
function mergeBodyDetails(body) {
  const buckets = new Map();
  for (const m of body.children) {
    if (!m.isMesh || m.isInstancedMesh || Array.isArray(m.material) || !m.visible || m.renderOrder || m.geometry.attributes.position.count > 300) continue;
    const key = `${m.material.uuid}|${+m.castShadow}${+m.receiveShadow}`;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(m);
  }
  for (const list of buckets.values()) {
    if (list.length < 2) continue;
    let geos = list.map(m => { m.updateMatrix(); return m.geometry.clone().applyMatrix4(m.matrix); });
    if (new Set(geos.map(g => !!g.index)).size > 1) geos = geos.map(g => g.index ? g.toNonIndexed() : g);
    const merged = mergeGeometries(geos);
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, list[0].material); mesh.castShadow = list[0].castShadow; mesh.receiveShadow = list[0].receiveShadow;
    for (const m of list) body.remove(m);
    body.add(mesh);
  }
}
export class Car {
  static lodX = 0; static lodZ = 0;
  constructor(scene, type, x = 0, z = 0, cap = 0, color) {
    this.type = type; this.spec = MODELS[type];
    Object.assign(this, { x, z, cap, vx: 0, vz: 0, speed: 0, steer: 0, yaw: 0, gas: 0, gear: 1, rpm: .15, shift: 0, health: 100, nitro: 100, slip: 0, y: 0, vy: 0, tilt: 0, air: 0, knock: null });
    this.group = new THREE.Group(); this.body = new THREE.Group(); this.group.add(this.body); scene.add(this.group);
    const { w, l } = this.spec, g = carShape(type);
    this.tail = new THREE.MeshStandardMaterial({ color: 0x8a0f12, emissive: 0xff1010, emissiveIntensity: .35, roughness: .3 });
    this.head = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff1c8, emissiveIntensity: .35, roughness: .15 });
    const add = (geo, material, cast = false) => { const m = new THREE.Mesh(geo, material); m.castShadow = cast; m.receiveShadow = true; this.body.add(m); return m; };
    add(g.paint, paintMat(color ?? this.spec.color), true);
    const roofMat = BLACKROOF.has(type) ? mat(0x14161b, { metalness: .6, roughness: .25 }) : paintMat(color ?? this.spec.color);
    if (BLACKROOF.has(type)) applyCarPaint(roofMat).catch(() => {});
    if (g.roof.attributes.position) add(g.roof, roofMat, true);       // bus, camion et ambulance n'ont pas de pavillon séparé
    add(g.glass, mat(0x2a4566, { metalness: .95, roughness: .03, envMapIntensity: 1.8 }), true);
    add(g.dark, mat(0x101217, { roughness: .6 }));
    add(g.chrome, mat(0xdfe4ea, { metalness: 1, roughness: .18 }));
    add(g.heads, this.head); add(g.tails, this.tail);
    if (g.extras || g.decals) for (const m of makeExtras(g)) { m.receiveShadow = true; this.body.add(m); }
    if (g.custom) { const plate = mat(0xf4f1e6, { roughness: .5 }); add(boxAt(.52, .13, .03, 0, .6, l / 2 + .03), plate); add(boxAt(.52, .13, .03, 0, .66, -l / 2 - .03), plate); }
    if (type === 'taxi') add(boxAt(.9, .26, .36, 0, g.top + .2, g.mid), mat(0xffffff, { emissive: 0xffcc33, emissiveIntensity: .8 }));
    // Détails communs : rétroviseurs, poignées et joints de portes, plaques, échappements, antenne
    if (type !== 'moto' && !g.custom) {
      const plate = mat(0xf4f1e6, { roughness: .5 }), seam = mat(0x0c0d10, { roughness: .8 });
      for (const sd of [-1, 1]) {
        add(boxAt(.2, .13, .1, sd * (w / 2 + .1), g.top * .72, g.mid + l * .1), mat(0x15171c, { roughness: .4 })); add(boxAt(.04, .06, .22, sd * (w / 2 + .03), g.top * .55, g.mid - l * .02), mat(0xdfe4ea, { metalness: 1, roughness: .2 }));
        add(boxAt(.025, g.top * .5, .02, sd * (w / 2 + .012), g.top * .55, g.mid + l * .06), seam); add(boxAt(.025, g.top * .5, .02, sd * (w / 2 + .012), g.top * .55, g.mid - l * .14), seam);
      }
      add(boxAt(.52, .13, .03, 0, .52, l / 2 + .02), plate); add(boxAt(.52, .13, .03, 0, .6, -l / 2 - .02), plate);
      if (!['bus', 'camion', 'ambulance'].includes(type)) for (const sd of [-1, 1]) add(boxAt(.13, .09, .2, sd * (w / 2 - .45), .34, -l / 2 - .06), mat(0x9aa3ad, { metalness: 1, roughness: .2 }));
      if (['sport', 'muscle', 'bolide'].includes(type)) { add(boxAt(w - .35, .07, .4, 0, g.top * .9, -l / 2 + .28), paintMat(color ?? this.spec.color)); for (const sd of [-1, 1]) add(boxAt(.07, .22, .1, sd * (w / 2 - .5), g.top * .8, -l / 2 + .3), seam); }
      if (['suv', 'pickup', 'van'].includes(type)) for (const sd of [-1, 1]) add(boxAt(.05, .05, l * .36, sd * (w / 2 - .22), g.top + .06, g.mid), mat(0xc7ced8, { metalness: 1, roughness: .25 }));
      if (type === 'bus') { add(boxAt(w - .6, .5, .05, 0, 3.0, l / 2 - .03), mat(0xffb020, { emissive: 0xff9a00, emissiveIntensity: .9 })); for (const sd of [-1, 1]) add(boxAt(.05, 1.7, .9, sd * (w / 2 + .01), 1.1, l / 2 - 2.4), mat(0x15171c)); }
    } else if (type === 'moto') add(new THREE.SphereGeometry(.23, 12, 10), mat(0xf4f5f7, { metalness: .4, roughness: .3 })).position.set(0, 1.72, -.25);
    if (type === 'ambulance') {
      if (!g.custom) for (const s of [-1, 1]) { add(boxAt(.05, .9, .9, s * (w / 2 + .005), 1.3, -.2), mat(0xd62839)); add(boxAt(.05, .25, .9, s * (w / 2 + .01), 1.3, -.2), mat(0xffffff)); }
      this.lights = [0xff2020, 0x2050ff].map((c, i) => add(boxAt(.55, .18, .34, i ? .34 : -.34, g.top + .16, g.mid), new THREE.MeshStandardMaterial({ color: c, emissive: c })));
    }
    if (type === 'bus' && !g.custom) for (let k = 0; k < 6; k++) for (const s of [-1, 1]) add(boxAt(.05, .8, 1.2, s * (w / 2 + .01), 1.9, -4.2 + k * 1.6), mat(0x2a4566, { metalness: .9, roughness: .05 }));
    if (type === 'camion' && !g.custom) add(boxAt(w - .1, 2.4, 5.2, 0, 2.2, -2.2), mat(0xe5e7eb, { roughness: .6 }), true);
    if (type === 'moto') { add(boxAt(.9, .08, .08, 0, 1.2, .55), mat(0x111111)); add(boxAt(.4, .7, .3, 0, 1.15, -.3), mat(0x1c3d7a)); }
    if (type === 'police') {
      for (const s of [-1, 1]) add(boxAt(.05, .3, l * .3, s * (w / 2 + .005), .82, -.1), mat(0x16327a));
      this.lights = [0xff2020, 0x2050ff].map((c, i) => add(boxAt(.55, .18, .34, i ? .34 : -.34, g.top + .16, g.mid), new THREE.MeshStandardMaterial({ color: c, emissive: c })));
    }
    this.wheels = []; this.fronts = [];
    const layout = g.wheels || (type === 'moto' ? [[0, 1], [0, -1]] : [[-1, 1], [1, 1], [-1, -1], [1, -1]]).map(([sx, sz]) => ({ x: sx * (w / 2 - .12), z: sz * g.wz, s: 1, y: .47 }));
    for (const { x: wx, z: wz, s: ws, y: wyy } of layout) {
      const pivot = new THREE.Group(), wheel = new THREE.Group(); wheel.userData.r = .47 * ws;
      const fine = new THREE.Group(); wheel.userData.fine = fine; wheel.add(fine);   // v39 : petits détails (disque, étrier, boulons), dessinés seulement de près
      pivot.position.set(wx, wyy, wz); if (ws !== 1) pivot.scale.setScalar(ws); this.group.add(pivot); pivot.add(wheel);
      const t = new THREE.Mesh(tireGeo, getTireMat()); t.castShadow = true; wheel.add(t);
      wheel.add(new THREE.Mesh(rimGeo, mat(type === 'bolide' ? 0xd6b25e : 0xc7ced8, { metalness: .95, roughness: .25 })));
      // Frein à disque et boulons de jante : petits éléments réels, partagés entre les véhicules.
      const disc = new THREE.Mesh(wheelGeo.disc(), mat(0x737b84, { metalness: .92, roughness: .34 }));
      disc.rotation.z = Math.PI / 2; disc.position.x = .205; fine.add(disc);
      // v34 : étrier de frein coloré et liseré de flanc sur chaque roue.
      const caliperMat = mat(type === 'sport' || type === 'bolide' ? 0xc52c35 : 0x343b43, { metalness: .52, roughness: .38 });
      const caliper = new THREE.Mesh(wheelGeo.caliper(),caliperMat);
      caliper.position.set(.235,.08,.19); fine.add(caliper);
      const sidewall = new THREE.Mesh(wheelGeo.sidewall(),mat(0x303238,{roughness:.92}));
      sidewall.rotation.y=Math.PI/2; sidewall.position.x=.245; fine.add(sidewall);
      fine.add(new THREE.Mesh(wheelGeo.bolts(), mat(0xd9dee5, { metalness: .95, roughness: .22 })));   // 5 boulons en une seule pièce
      this.wheels.push(wheel); if (wz > 0 && !(g.wheels && wz < g.wz - .5)) this.fronts.push(pivot);
    }
    this.flames = new THREE.Group(); this.flames.visible = false; this.body.add(this.flames);
    for (const s of [-1, 1]) {
      const f = new THREE.Mesh(flameGeo, flameMat); f.position.set(s * w * .26, .43, -l / 2 - .15); this.flames.add(f);
    }
    const blob = new THREE.Mesh(blobGeo, blobMat); this.blob = blob; blob.scale.set(w * 1.45, 1, l * 1.3); blob.position.y = .04; this.group.add(blob);
    const beam = new THREE.Mesh(beamGeo, beamMat); beam.position.set(0, .07, l / 2 + 7.5); this.group.add(beam);
    mergeBodyDetails(this.body);
    this.sync(0);
  }
  /* Conduite : boîte automatique, braquage selon la vitesse, adhérence limitée, dérapage */
  drive(dt, ctl, world) {
    // Le sol peut être une montagne ou l'étage d'un parking : on ne passe en vol que si on est vraiment au-dessus du relief
    if (this.air > 0 || (this.y > .06 && this.y > Math.max(rampAt(this.x, this.z).h, world.heightAt(this.x, this.z, this.y)) + .06)) return this.fly(dt, ctl, world);
    const fx = Math.sin(this.cap), fz = Math.cos(this.cap), rx = -fz, rz = fx;
    let av = this.vx * fx + this.vz * fz, lat = this.vx * rx + this.vz * rz;
    const spec = this.spec, wet = world.rain ? .7 : 1;
    const wear = this.health < 35 ? .7 : 1, boosting = ctl.boost && ctl.y > 0 && this.nitro > 1 && av > 2;
    const max = spec.max * wear * (boosting ? 1.22 : 1), abs = Math.abs(av);
    const throttle = Math.max(0, ctl.y), brake = Math.max(0, -ctl.y);
    this.gas += (throttle - this.gas) * Math.min(1, (throttle > this.gas ? 7 : 14) * dt);

    // Boîte de vitesses
    const ratio = Math.max(0, av) / spec.max;
    this.shift = Math.max(0, this.shift - dt);
    if (this.shift === 0) {
      if (this.gear < 6 && ratio > GEARS[this.gear] * .97) { this.gear++; this.shift = .22; this.shifted = true; }
      else if (this.gear > 1 && ratio < GEARS[this.gear - 1] * .78) { this.gear--; this.shift = .12; }
    }
    const lo = GEARS[this.gear - 1] * .75, span = GEARS[this.gear] - lo;
    const target = av < -.5 ? .25 + abs / 18 : Math.max(.12 + this.gas * (abs < 3 ? .45 : 0), Math.min(1, .25 + (ratio - lo) / span * .75));
    this.rpm += (target - this.rpm) * Math.min(1, 12 * dt);

    if (this.gas > .01) {
      const pull = av < -.5 ? 30 : spec.acc * (1.32 - this.gear * .105) * Math.max(0, 1 - Math.pow(Math.max(0, av) / max, 2.4)) * (this.shift > .08 ? .55 : 1);
      av += this.gas * pull * dt;
    }
    if (brake) av -= brake * (av > .5 ? 34 * wet : (av > -12 ? 11 : 0)) * dt;
    if (boosting) { av += spec.acc * .8 * Math.max(0, 1 - av / max) * dt; this.nitro = Math.max(0, this.nitro - dt * 28); }
    this.boosting = boosting;
    av -= av * (.012 + (ctl.brake ? .45 : 0)) * dt;                     // air et frein à main
    if (!throttle && !brake) av -= Math.sign(av) * Math.min(abs, 2.2 * dt); // frein moteur

    // Direction : progressive, plus fine à haute vitesse
    let want = -Math.sign(ctl.x) * Math.pow(Math.abs(ctl.x), 1.35);
    if (ctl.assist && !ctl.brake && abs > 6) {
      // Contre-braquage automatique pendant une glisse
      if (Math.abs(this.slip) > .12) want = Math.max(-1, Math.min(1, want - this.slip * .9));
      // Volant lâché : la voiture se réaligne doucement avec la rue
      else if (Math.abs(ctl.x) < .05 && av > 0) {
        const street = Math.round(this.cap / (Math.PI / 2)) * (Math.PI / 2), off = street - this.cap;
        if (Math.abs(off) < .2) want = Math.max(-.35, Math.min(.35, off * 2.2));
      }
    }
    const back = Math.abs(want) < Math.abs(this.steer) || want * this.steer < 0;
    this.steer += (want - this.steer) * Math.min(1, (back ? 11 : 6.5) * dt);
    const drifting = Math.abs(this.slip) > .18;
    const lock = .6 / (1 + Math.pow(abs / 24, 1.5)) + .07;
    let yaw = av * Math.tan(this.steer * lock) / (spec.l * .62);
    const limit = (spec.grip * wet * (ctl.brake ? 1.5 : drifting ? 1.35 : 1)) / Math.max(7, abs);
    yaw = Math.max(-limit, Math.min(limit, yaw));
    if (ctl.brake && abs > 6) yaw += this.steer * .6 * Math.sign(av);
    this.yaw += (yaw - this.yaw) * Math.min(1, (ctl.brake ? 5 : 9) * dt);
    // Au-delà d'un certain angle, la rotation est freinée pour éviter le tête-à-queue
    if (this.yaw * this.slip > 0 && Math.abs(this.slip) > .65) this.yaw *= Math.exp(-12 * dt);
    this.cap += this.yaw * dt;

    // Adhérence latérale : l'ancienne vitesse est exprimée dans le repère après rotation
    let nvx = fx * av + rx * lat, nvz = fz * av + rz * lat;
    const nx2 = Math.sin(this.cap), nz2 = Math.cos(this.cap);
    let forward = nvx * nx2 + nvz * nz2, side = nvx * -nz2 + nvz * nx2;
    const power = throttle * spec.drift * Math.abs(this.steer) * (abs > 14 ? 1 : 0);
    const hold = (ctl.brake ? 1.1 : drifting && throttle ? 2.4 - spec.drift : 10 - power * 12) * wet;
    const kept = side * Math.exp(-Math.max(1, hold) * dt);
    // Une partie de la glisse corrigée est rendue en vitesse vers l'avant
    forward += Math.sign(forward) * (Math.abs(side) - Math.abs(kept)) * (ctl.brake ? .15 : .45);
    side = kept;
    this.vx = nx2 * forward - nz2 * side; this.vz = nz2 * forward + nx2 * side;
    if (Math.abs(forward) < .15 && !throttle && !brake) { this.vx *= .8; this.vz *= .8; }
    this.x += this.vx * dt; this.z += this.vz * dt;
    this.slip = Math.hypot(this.vx, this.vz) > 6 ? Math.atan2(side, Math.abs(forward)) : 0;
    this.drift = Math.abs(this.slip) > .13 || (ctl.brake && abs > 8) || (brake > .8 && av > 20);
    if (Math.abs(this.slip) > .2 && !ctl.brake) this.nitro = Math.min(100, this.nitro + dt * 14);
    this.braking = brake > 0 || ctl.brake;
    this.accel = (forward - this.speed) / Math.max(dt, .001);
    this.speed = forward;

    // Tremplins : on monte par le bas, les côtés hauts se comportent comme un mur
    const ramp = rampAt(this.x, this.z), th = world.heightAt(this.x, this.z, this.y);
    let wall = 0;
    if (ramp.h - this.y > .75) {
      wall = Math.hypot(this.vx, this.vz) * .5;
      this.x -= this.vx * dt; this.z -= this.vz * dt; this.vx *= -.3; this.vz *= -.3;
    } else if (ramp.h > 0) {
      this.vy = (ramp.h - this.y) / dt; this.y = ramp.h;
      const align = Math.sin(this.cap) * Math.sin(ramp.r.cap) + Math.cos(this.cap) * Math.cos(ramp.r.cap);
      this.tilt = -Math.atan2(ramp.r.h, ramp.r.len) * align;
    } else if (this.y > th + .06) {
      this.vy = Math.max(0, Math.min(this.vy, 16)); this.takeoff = { x: this.x, z: this.z };
    } else { this.y = th; this.vy = 0; const sx = Math.sin(this.cap) * 2, sz = Math.cos(this.cap) * 2; this.tilt = th > .05 ? -Math.atan2(world.heightAt(this.x + sx, this.z + sz, this.y) - world.heightAt(this.x - sx, this.z - sz, this.y), 4) : 0; }

    let impact = wall;
    // Trois cercles suivent la longueur de la voiture
    for (const o of [1, 0, -1]) {
      const off = o * spec.l * .33, p = { x: this.x + Math.sin(this.cap) * off, z: this.z + Math.cos(this.cap) * off };
      const bx = p.x, bz = p.z, n = world.collide(p, spec.w * .53);
      if (!n) continue;
      this.x += p.x - bx; this.z += p.z - bz;
      const v = this.vx * n.x + this.vz * n.z;
      if (v < 0) {
        impact = Math.max(impact, -v);
        this.vx -= 1.2 * v * n.x; this.vz -= 1.2 * v * n.z;
        const friction = 1 - Math.min(.3, -v / 60); this.vx *= friction; this.vz *= friction;
        // Un choc à l'avant ou à l'arrière fait pivoter la voiture
        this.yaw += o * (n.x * -Math.cos(this.cap) + n.z * Math.sin(this.cap)) * Math.min(1.5, -v / 14);
      }
    }
    return impact;
  }
  // En l'air : plus d'adhérence, seulement un léger contrôle de la rotation
  fly(dt, ctl, world) {
    this.air += dt; this.vy -= 20 * dt; this.y += this.vy * dt;
    this.yaw += (-ctl.x * 1.2 - this.yaw) * Math.min(1, 2 * dt); this.cap += this.yaw * dt * .6;
    this.x += this.vx * dt; this.z += this.vz * dt;
    this.tilt += (-Math.atan2(this.vy, Math.max(8, Math.abs(this.speed))) * .7 - this.tilt) * Math.min(1, 3 * dt);
    this.drift = false; this.boosting = false; this.braking = false;
    const p = { x: this.x, z: this.z };
    if (this.y < 3 && world.collide(p, 1.2)) { this.x = p.x; this.z = p.z; this.vx *= .4; this.vz *= .4; }
    const ground = Math.max(rampAt(this.x, this.z).h, world.heightAt(this.x, this.z, this.y));
    if (this.y <= ground) {
      this.landed = { air: this.air, length: this.takeoff ? Math.hypot(this.x - this.takeoff.x, this.z - this.takeoff.z) : 0, force: -this.vy };
      this.y = ground; this.vy = 0; this.air = 0; this.tilt = 0; this.body.position.y = -.22;
    }
    return 0;
  }
  // Renvoie vrai tant que la voiture, percutée, glisse librement
  tumble(dt, world) {
    const k = this.knock; if (!k) return false;
    k.time -= dt; this.x += this.vx * dt; this.z += this.vz * dt; this.cap += k.spin * dt;
    const drag = Math.exp(-1.8 * dt); this.vx *= drag; this.vz *= drag; k.spin *= Math.exp(-2.2 * dt);
    const n = world.collide(this, 1.5);
    if (n) { const v = this.vx * n.x + this.vz * n.z; if (v < 0) { this.vx -= 1.4 * v * n.x; this.vz -= 1.4 * v * n.z; } }
    this.speed = this.vx * Math.sin(this.cap) + this.vz * Math.cos(this.cap); this.yaw = k.spin; this.braking = true;
    if (k.time <= 0) { this.knock = null; this.recover = true; }
    return true;
  }
  damage(force) { this.health = Math.max(0, this.health - Math.max(0, force - 7) * .9); }
  sync(dt) {
    // Détails de roue : visibles à moins de 50 m de la caméra (invisibles au-delà, à cette distance ils font moins d'un pixel)
    const ddx = this.x - Car.lodX, ddz = this.z - Car.lodZ, near = ddx * ddx + ddz * ddz < 2500;
    if (near !== this.fineOn) { this.fineOn = near; for (const wl of this.wheels) wl.userData.fine.visible = near; }
    this.group.position.set(this.x, this.y, this.z); this.group.rotation.order = 'YXZ';
    this.group.rotation.y = this.cap; this.group.rotation.x = this.tilt;
    this.body.position.y += (0 - this.body.position.y) * Math.min(1, 9 * dt);
    this.blob.visible = this.y < .3;
    this.flames.visible = !!this.boosting;
    if (this.boosting) for (const f of this.flames.children) f.scale.set(1, 1, .7 + Math.random() * .7);
    for (const w of this.wheels) w.rotation.x += this.speed / (w.userData.r || .47) * dt;
    for (const f of this.fronts) f.rotation.y = this.steer * .45;
    const k = Math.min(1, 7 * dt);
    const roll = Math.max(-.075, Math.min(.075, (this.yaw || this.steer * .6) * this.speed * .0024));
    const pitch = Math.max(-.05, Math.min(.055, -(this.accel || 0) * .0022));
    this.body.rotation.z += (roll - this.body.rotation.z) * k;
    this.body.rotation.x += (pitch - this.body.rotation.x) * k;
    this.tail.emissiveIntensity = this.braking ? 3.5 : .35;
    if (this.lights) {
      const on = this.siren && Math.floor(performance.now() / 180) % 2;
      this.lights[0].material.emissiveIntensity = this.siren ? (on ? 5 : .1) : .3;
      this.lights[1].material.emissiveIntensity = this.siren ? (on ? .1 : 5) : .3;
    }
  }
  remove() { this.group.removeFromParent(); this.tail.dispose(); this.head.dispose(); this.lights?.forEach(l => l.material.dispose()); }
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
    car.speed = speed; car.yaw = 0; car.accel = 0;
  }
}
export function turnTo(o, target, k) {
  const diff = Math.atan2(Math.sin(target - o.cap), Math.cos(target - o.cap));
  o.cap += diff * Math.min(1, k); o.steer = Math.max(-1, Math.min(1, diff * 2));
}

/* ---------- Personnages articulés : hanches, genoux, épaules, coudes ---------- */
const capsules = new Map();
function capsule(r, len) {
  const k = r + ':' + len;
  if (!capsules.has(k)) capsules.set(k, new THREE.CapsuleGeometry(r, len, LOW ? 2 : 4, LOW ? 6 : 10));
  return capsules.get(k);
}
const headGeo = new THREE.SphereGeometry(.22, LOW ? 9 : 16, LOW ? 7 : 12), hairGeo = new THREE.SphereGeometry(.235, LOW ? 9 : 16, LOW ? 5 : 8, 0, Math.PI * 2, 0, Math.PI * .55);
// Les pièces d'un même membre sont soudées en un seul objet coloré : bien moins d'appels graphiques
const skinned = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .75 });
function weld(parent, parts) {
  const geos = parts.map(m => {
    m.updateMatrix();
    const g = m.geometry.clone().applyMatrix4(m.matrix), c = m.material.color, n = g.attributes.position.count, colors = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) colors.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return g.index ? g.toNonIndexed() : g;
  });
  const mesh = new THREE.Mesh(mergeGeometries(geos), skinned); mesh.castShadow = true; parent.add(mesh);
}
export class Person {
  constructor(scene, shirt, pants = 0x25324a, look = {}) {
    this.x = 0; this.z = 0; this.y = 0; this.cap = 0; this.phase = rnd() * 6;
    this.group = new THREE.Group(); scene.add(this.group);
    this.rig = new THREE.Group(); this.group.add(this.rig);
    const skin = mat(look.skin ?? [0xf1c7a3, 0xd9a173, 0xa96f47, 0x6f4630][Math.floor(rnd() * 4)], { roughness: .7 });
    const hair = mat(look.hair ?? [0x1c120c, 0x4a2f1b, 0xb98a4a, 0x111111][Math.floor(rnd() * 4)]);
    const top = mat(shirt), legs = mat(pants), shoe = mat(0x15161a);
    // v35 : trame textile PBR partagée, chargée en arrière-plan sans bloquer la scène.
    applyCloth(top); applyCloth(legs);
    const groups = new Map();
    const part = (parent, geo, material, x, y, z) => {
      const m = new THREE.Mesh(geo, material); m.position.set(x, y, z);
      if (!groups.has(parent)) groups.set(parent, []); groups.get(parent).push(m); return m;
    };
    part(this.rig, capsule(.27, .38), top, 0, 1.34, 0).scale.set(1.12, 1, .72);
    part(this.rig, capsule(.22, .08), legs, 0, .98, 0).scale.set(1.05, 1, .75);
    part(this.rig, capsule(.08, .08), skin, 0, 1.75, 0);
    part(this.rig, headGeo, skin, 0, 1.98, 0);
    // Visage plus lisible : oreilles, nez, yeux et sourcils en géométrie 3D (pas de texture plaquée).
    const eyeWhite = mat(0xf4eee7, { roughness: .32 }), iris = mat(look.eyes ?? 0x4b6b70, { roughness: .28 }), brow = mat(look.hair ?? 0x24170f);
    for (const side of [-1, 1]) {
      part(this.rig, new THREE.SphereGeometry(.052, 10, 8), skin, side * .205, 1.98, 0);
      part(this.rig, new THREE.SphereGeometry(.043, 12, 10), eyeWhite, side * .092, 2.015, .174);
      part(this.rig, new THREE.SphereGeometry(.022, 10, 8), iris, side * .09, 2.014, .211);
      part(this.rig, new THREE.SphereGeometry(.012, 8, 6), mat(0x171719), side * .09, 2.014, .229);
      const browMesh = part(this.rig, new THREE.BoxGeometry(.105, .022, .035), brow, side * .095, 2.09, .17); browMesh.rotation.z = side * -.08;
    }
    part(this.rig, new THREE.SphereGeometry(.045, 10, 8), skin, 0, 1.965, .205);
    part(this.rig, hairGeo, hair, 0, 2.0, -.015).rotation.x = -.3;
    // Mèches latérales et arrière pour donner du volume à la coiffure.
    if (look.longHair) {
      part(this.rig, capsule(.14, .3), hair, 0, 1.82, -.15).scale.set(1.4, 1, .6);
      for (const side of [-1, 1]) part(this.rig, capsule(.065, .27), hair, side * .19, 1.79, -.025).rotation.z = side * -.08;
    } else {
      for (let i = -1; i <= 1; i++) part(this.rig, new THREE.SphereGeometry(.075, 9, 7), hair, i * .105, 2.105, .015);
    }
    // Détails de tenue v33 : poche poitrine, coutures, boutons et boucle de ceinture.
    const seam = mat(0x252a31, { roughness: .88 });
    const buckle = mat(0xb9a16a, { metalness: .72, roughness: .28 });
    part(this.rig, new THREE.BoxGeometry(.115,.13,.025), seam, .145, 1.43, .185);
    part(this.rig, new THREE.BoxGeometry(.13,.018,.03), seam, .145, 1.505, .19);
    for (let k=0;k<3;k++) part(this.rig, new THREE.SphereGeometry(.012,7,6), buckle, 0, 1.52-k*.075, .205);
    part(this.rig, new THREE.BoxGeometry(.09,.065,.035), buckle, 0, 1.08, .19);
    // Col en V et bandes de manche pour casser l'aspect géométrique trop uniforme.
    const trim = mat(look.trim ?? 0xd8d4c8, { roughness: .72 });
    const collarA = part(this.rig,new THREE.BoxGeometry(.075,.16,.035),trim,-.055,1.64,.145); collarA.rotation.z=-.28;
    const collarB = part(this.rig,new THREE.BoxGeometry(.075,.16,.035),trim,.055,1.64,.145); collarB.rotation.z=.28;
    for(const side of [-1,1]){
      const stripe=part(this.rig,new THREE.TorusGeometry(.091,.012,5,12),trim,side*.38,1.43,0);
      stripe.rotation.y=Math.PI/2;
    }
    for (const side of [-1,1]) {
      const cuff=part(this.rig, new THREE.TorusGeometry(.082,.012,5,12), seam, side*.39, 1.38, 0);
      cuff.rotation.y=Math.PI/2;
    }
    // Col, poignets et ceinture : détails séparés pour éviter l'effet de mannequin monobloc.
    part(this.rig, new THREE.CylinderGeometry(.105, .12, .09, 12), top, 0, 1.69, 0);
    part(this.rig, new THREE.BoxGeometry(.43, .055, .19), legs, 0, 1.08, 0);
    for (const s of [-1, 1]) part(this.rig, new THREE.SphereGeometry(.045, 8, 6), shoe, s * .075, 2, .205);
    const limb = (x, y, upper, lower, r, len, foot) => {
      const a = new THREE.Group(); a.position.set(x, y, 0); this.rig.add(a);
      part(a, capsule(r, len), upper, 0, -len / 2 - .04, 0);
      const b = new THREE.Group(); b.position.y = -len - .08; a.add(b);
      part(b, capsule(r * .85, len), lower, 0, -len / 2 - .03, 0);
      if (foot) part(b, capsule(.09, .16), shoe, 0, -len - .1, .07).rotation.x = Math.PI / 2;
      else part(b, capsule(.07, .03), skin, 0, -len - .13, 0);
      return [a, b];
    };
    this.arms = [-1, 1].map(s => limb(s * .38, 1.6, top, skin, .095, .28, false));
    this.legs = [-1, 1].map(s => limb(s * .15, .96, legs, legs, .125, .34, true));
    for (const [parent, parts] of groups) weld(parent, parts);
  }
  animate(dt, speed) {
    this.phase += dt * Math.min(speed * 1.45, 15);
    const k = Math.min(1, speed / 4), run = Math.max(0, Math.min(1, (speed - 5) / 5)), air = this.y > .35;
    for (let i = 0; i < 2; i++) {
      const p = this.phase + i * Math.PI, [hip, knee] = this.legs[i], [shoulder, elbow] = this.arms[i];
      hip.rotation.x = air ? -.7 + i * .9 : Math.sin(p) * k * (.65 + run * .35);
      knee.rotation.x = air ? 1.1 : Math.max(0, -Math.cos(p)) * k * (1 + run * .7);
      shoulder.rotation.x = air ? -1.4 : -Math.sin(p) * k * (.55 + run * .5);
      shoulder.rotation.z = (i ? 1 : -1) * .07;
      elbow.rotation.x = -(.15 + run * 1.2 + Math.max(0, Math.sin(p)) * k * .3);
    }
    this.rig.rotation.x = run * .2;
    this.rig.position.y = speed < .1 ? Math.sin(performance.now() / 600 + this.phase) * .012 : Math.abs(Math.cos(this.phase)) * k * .07;
    this.group.position.set(this.x, this.y, this.z);
    this.group.rotation.y = this.cap;
  }
}

/* Passant : fait le tour de son pâté de maisons et esquive les voitures */
export class Walker extends Person {
  constructor(scene, block) {
    const colors = [0xdc3b3b, 0x2f74e0, 0xe9980c, 0x0f9d74, 0xd8418c, 0xeeeeee, 0x6b4fbb];
    super(scene, colors[Math.floor(rnd() * colors.length)], [0x25324a, 0x1c1c22, 0x8a7a60, 0x4b5563][Math.floor(rnd() * 4)], { longHair: rnd() < .45 });
    this.down = 0; this.dodges = true; this.block = block; this.dir = rnd() < .5 ? 1 : -1; this.corner = Math.floor(rnd() * 4); this.jump = 0;
    const p = this.point((this.corner + 3) % 4), q = this.point(this.corner), t = rnd();
    this.x = p.x + (q.x - p.x) * t; this.z = p.z + (q.z - p.z) * t;
    this.pace = 1.5 + rnd();
  }
  point(c) {
    const [sx, sz] = [[-1, -1], [1, -1], [1, 1], [-1, 1]][c];
    return { x: this.block.x + sx * this.block.half, z: this.block.z + sz * this.block.half };
  }
  // Renversé ou touché : le passant est projeté puis reste au sol, avant de se relever plus loin
  hit(vx, vz, dead = false) {
    if (this.down > 0) return;
    this.down = dead ? 7 : 6; this.fall = { vx: vx * .8, vz: vz * .8, vy: 4 + Math.min(6, Math.hypot(vx, vz) * .25), spin: (rnd() - .5) * 6 }; this.jump = 0;
  }
  lie(dt) {
    const f = this.fall; this.down -= dt;
    if (this.y > .21 || f.vy > 0) {
      f.vy -= 22 * dt; this.y = Math.max(.2, this.y + f.vy * dt); this.x += f.vx * dt; this.z += f.vz * dt; f.vx *= .985; f.vz *= .985; this.cap += f.spin * dt;
    }
    this.animate(dt, 0);
    const k = Math.min(1, (this.y > .3 ? .5 : 1) * (7 - this.down) * 4);
    this.rig.rotation.x = -1.45 * k; this.rig.position.y = .2 * k;
    if (this.down <= 0) {
      const p = this.point(this.corner); this.x = p.x; this.z = p.z; this.y = .2; this.fall = null; this.rig.rotation.x = 0; this.down = 0;
    }
  }
  update(dt, car) {
    let scared = false;
    if (this.down > 0) { this.lie(dt); return false; }
    if (this.brain) { const r = this.brain(this, dt, car); if (r !== undefined) return r; }
    if (car && Math.abs(car.speed) < 6) this.dodges = Math.random() < .55;
    if (this.dodges !== false && car && Math.abs(car.speed) > 7 && Math.hypot(car.x - this.x, car.z - this.z) < 4.2 && this.jump <= 0) {
      const a = Math.atan2(this.x - car.x, this.z - car.z);
      this.jump = .7; this.ax = Math.sin(a); this.az = Math.cos(a); scared = true;
    }
    if (this.jump > 0) {
      this.jump -= dt; this.x += this.ax * 8 * dt; this.z += this.az * 8 * dt;
      this.y = .2 + Math.sin(Math.max(0, this.jump) / .7 * Math.PI) * 1.4; this.animate(dt, 9);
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
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#ffff'); r.addColorStop(.5, '#fff8'); r.addColorStop(1, '#fff0');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    const map = new THREE.CanvasTexture(c);
    this.list = Array.from({ length: 180 }, () => {
      const m = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false }));
      m.visible = false; scene.add(m); return { m, life: 0 };
    });
    this.n = 0;
  }
  emit(x, y, z, color, count = 1, spread = 0, gravity = -.25, size = 1) {
    for (let i = 0; i < count; i++) {
      const p = this.list[this.n++ % this.list.length];
      p.life = 1; p.m.visible = true; p.m.material.color.set(color); p.m.position.set(x, y, z); p.g = gravity; p.size = size;
      p.vx = (Math.random() - .5) * (spread + .8); p.vz = (Math.random() - .5) * (spread + .8); p.vy = Math.random() * spread * .6;
    }
  }
  update(dt) {
    for (const p of this.list) {
      if (p.life <= 0) continue;
      p.life -= dt * 1.3; p.vy -= p.g * 9 * dt;
      p.m.position.x += p.vx * dt; p.m.position.y = Math.max(.15, p.m.position.y + p.vy * dt); p.m.position.z += p.vz * dt;
      p.m.scale.setScalar(p.size * (.7 + (1 - p.life) * 2.6)); p.m.material.opacity = Math.max(0, p.life * .55);
      p.m.visible = p.life > 0;
    }
  }
}

/* Traces de pneus : un anneau de petits rectangles réutilisés */
export class SkidMarks {
  constructor(scene, count = 700) {
    this.count = count; this.n = 0; this.last = [null, null];
    this.pos = new Float32Array(count * 18);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x050505, transparent: true, opacity: .45, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }));
    this.mesh.frustumCulled = false; scene.add(this.mesh);
  }
  add(side, x, z) {
    const a = this.last[side], b = { x, z }; this.last[side] = b;
    if (!a) return;
    const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz);
    if (d < .05 || d > 4) return;
    const ox = -dz / d * .17, oz = dx / d * .17;
    const q = [[a.x + ox, a.z + oz], [a.x - ox, a.z - oz], [b.x + ox, b.z + oz], [a.x - ox, a.z - oz], [b.x - ox, b.z - oz], [b.x + ox, b.z + oz]];
    q.forEach(([px, pz], i) => this.pos.set([px, .11, pz], this.n * 18 + i * 3));
    this.n = (this.n + 1) % this.count; this.mesh.geometry.attributes.position.needsUpdate = true;
  }
  lift() { this.last = [null, null]; }
  clear() { this.pos.fill(0); this.lift(); this.mesh.geometry.attributes.position.needsUpdate = true; }
}
