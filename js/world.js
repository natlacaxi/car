// Génération de la ville, collisions, ciel, cycle jour/nuit et météo
import * as THREE from '../vendor/three.module.js';
import { mergeGeometries } from '../vendor/addons/utils/BufferGeometryUtils.js';
import { LOW, ULTRA } from './quality.js';
import { applyPBR, applyFacadePBR, loadFoliage, applyBark, applyLeaves } from './pbr.js';
import { buildDistricts } from './districts.js';
import { buildBank } from './bank.js';
import { buildCivic, buildGarage, buildHouses } from './civic.js';
import { buildAirportPlus } from './airport.js';
import { buildCountry } from './extras.js';
import { buildCountry2 } from './country.js';
import { buildEnvironment } from './environment.js';
import { buildStreetLife } from './streetlife.js';
import { buildContinents } from './continents.js';

export const CELL = 64, HALF = 4, ROAD = 14, EDGE = HALF * CELL + 12, LIMIT = 410;
export const node = i => i * CELL;

let seed = 1234;
export const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const pick = list => list[Math.floor(rnd() * list.length)];

const matCache = new Map();
export function mat(color, extra) {
  const key = color + JSON.stringify(extra || '');
  if (!matCache.has(key)) matCache.set(key, new THREE.MeshStandardMaterial({ color, roughness: .8, ...extra }));
  return matCache.get(key);
}

export function canvasTexture(size, draw, repeat = 1) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  t.repeat.set(repeat, repeat); t.anisotropy = 8;
  return t;
}
export function grain(g, s, base, amount, n) {
  g.fillStyle = base; g.fillRect(0, 0, s, s);
  for (let i = 0; i < n; i++) {
    g.fillStyle = rnd() < .5 ? `rgba(0,0,0,${rnd() * amount})` : `rgba(255,255,255,${rnd() * amount})`;
    g.fillRect(rnd() * s, rnd() * s, 1 + rnd() * 2, 1 + rnd() * 2);
  }
}

// Une façade : texture de jour, fenêtres allumées pour la nuit, rugosité pour les reflets
function facade(style, color) {
  const lit = Array.from({ length: 64 }, () => rnd() < .38 ? pick(['#ffd58a', '#ffe9bd', '#bfe3ff']) : null);
  const windows = (g, fn) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) fn(x * 64, y * 64, lit[y * 8 + x]); };
  const shape = {
    verre: (g, x, y) => g.fillRect(x + 2, y + 4, 60, 54),
    brique: (g, x, y) => g.fillRect(x + 18, y + 12, 28, 40),
    moderne: (g, x, y) => g.fillRect(x + 4, y + 16, 56, 34),
  }[style];
  const map = canvasTexture(512, (g, s) => {
    grain(g, s, color, .12, 2500);
    if (style === 'brique') { g.fillStyle = '#00000022'; for (let y = 0; y < s; y += 8) g.fillRect(0, y, s, 1); }
    windows(g, (x, y) => {
      if (style === 'brique') { g.fillStyle = '#eee6d8'; g.fillRect(x + 14, y + 8, 36, 48); g.fillRect(x + 12, y + 54, 40, 5); }
      const gr = g.createLinearGradient(x, y, x + 40, y + 60);
      gr.addColorStop(0, '#8fb8d6'); gr.addColorStop(.5, '#34506e'); gr.addColorStop(1, '#1d2d42');
      g.fillStyle = gr; shape(g, x, y);
      g.fillStyle = '#ffffff30'; g.fillRect(x + 31, y + 16, 2, 34);
    });
  });
  const glow = canvasTexture(512, (g, s) => { g.fillStyle = '#000'; g.fillRect(0, 0, s, s); windows(g, (x, y, c) => { if (c) { g.fillStyle = c; shape(g, x, y); } }); });
  const material = new THREE.MeshStandardMaterial({ map, emissiveMap: glow, emissive: 0xffffff, emissiveIntensity: 0,
    roughness: style === 'verre' ? .12 : .75, metalness: style === 'verre' ? .75 : .05, envMapIntensity: style === 'verre' ? 1.3 : .5 });
  applyFacadePBR(material, style).catch(() => {});     // relief, joints de briques, fenêtres en retrait, verre brillant
  return material;
}

export class World {
  constructor(scene, renderer) {
    this.scene = scene; this.renderer = renderer;
    this.solids = new Map();      // obstacles rangés par bloc
    this.blocks = []; this.limit = 2350; this.chunks = []; this.tickers = []; this.countryRoads = []; this.lakes = []; this.rails = []; this.heightAt = () => 0; this.trainHit = () => false;             // rectangles de trottoir, pour les passants
    this.time = 10; this.rain = false; this.weather = 'clear'; this.stormClock = 0; this.lightning = 0; this.thunderPulse = false; this.weatherBlend = 0;
    this.batches = new Map();     // géométries fusionnées par matière (beaucoup plus rapide)
    this.build();
    this.buildSignals();
    buildStreetLife(this);
    this.airport = buildAirportPlus(this, { mat, canvasTexture }); this.landmarks.push(...this.airport.landmarks);
    this.flush();
    this.sky();
  }
  key(x, z) { return Math.floor(x / CELL) + ',' + Math.floor(z / CELL); }
  addSolid(minX, maxX, minZ, maxZ, h, y0, y1) {
    const o = { minX, maxX, minZ, maxZ, h, y0, y1, keys: [] };
    for (let i = Math.floor(minX / CELL); i <= Math.floor(maxX / CELL); i++) for (let j = Math.floor(minZ / CELL); j <= Math.floor(maxZ / CELL); j++) {
      const k = i + ',' + j; if (!this.solids.has(k)) this.solids.set(k, []); this.solids.get(k).push(o); o.keys.push(k);
    }
    o.key = o.keys[0]; return o;   // un grand obstacle est rangé dans toutes les cases qu'il touche
  }
  // Obstacle en l'air : bâtiment plus haut que l'altitude donnée, ou relief (montagne) ; sert aux avions et hélicoptères
  airHit(x, z, r, alt) {
    const th = this.heightAt(x, z, 99); if (th > 2 && alt < th + 1.5) return { terrain: true };
    const ci = Math.floor(x / CELL), cj = Math.floor(z / CELL);
    for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) for (const s of this.solids.get(i + ',' + j) || []) {
      if (s.h <= alt || s.y0 !== undefined) continue;
      if (x > s.minX - r && x < s.maxX + r && z > s.minZ - r && z < s.maxZ + r) return s;
    }
    return null;
  }
  // Éléments cassables : liste des éléments proches (sans ceux déjà cassés)
  propsNear(x, z, r = 8) {
    const out = [], x0 = Math.floor((x - r) / 32), x1 = Math.floor((x + r) / 32), z0 = Math.floor((z - r) / 32), z1 = Math.floor((z + r) / 32);
    for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) for (const p of this.propGrid?.get(i + ',' + j) || []) if (!this.props[p[0]].broken.has(p[1]) && Math.hypot(p[2] - x, p[3] - z) <= r) out.push(p);
    return out;
  }
  // Casse un lampadaire / déracine un arbre : retire l'instance et le obstacle, lance l'élément qui tombe
  breakProp(kind, i, dx, dz, power = 1) {
    const P = this.props[kind]; if (!P || P.broken.has(i)) return false; P.broken.add(i);
    const piv = new THREE.Group(), v = P.list[i], m4 = new THREE.Matrix4(), zero = new THREE.Matrix4().makeScale(0, 0, 0), saved = [];
    piv.position.set(v[0], 0, v[1]);
    for (const im of P.meshes) {
      im.getMatrixAt(i, m4); saved.push(m4.clone());
      const me = new THREE.Mesh(im.geometry, im.material); m4.decompose(me.position, me.quaternion, me.scale); me.position.x -= v[0]; me.position.z -= v[1];
      me.castShadow = true; piv.add(me); im.setMatrixAt(i, zero); im.instanceMatrix.needsUpdate = true;
    }
    this.scene.add(piv);
    const s = P.solids[i]; if (s) for (const key of s.keys) { const arr = this.solids.get(key); const k = arr ? arr.indexOf(s) : -1; if (k >= 0) arr.splice(k, 1); }
    const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    this.debris.push({ piv, kind, P, i, saved, t: 0, tilt: 0, w: .6 * power, max: kind === 'poles' || kind === 'signals' ? 1.5 : 1.38, dx, dz, axis: new THREE.Vector3(dz, 0, -dx), lift: kind === 'poles' || kind === 'signals' ? 0 : .9, slide: (kind === 'poles' || kind === 'signals' ? .4 : 1.6) * power });
    return true;
  }
  updateDebris(dt) {
    for (let n = this.debris.length - 1; n >= 0; n--) {
      const d = this.debris[n]; d.t += dt;
      if (d.tilt < d.max) { d.w += dt * (d.kind === 'poles' || d.kind === 'signals' ? 4.5 : 3.2); d.tilt = Math.min(d.max, d.tilt + d.w * dt); }
      const k = d.tilt / d.max; d.piv.quaternion.setFromAxisAngle(d.axis, d.tilt);
      d.piv.position.set(d.P.list[d.i][0] + d.dx * d.slide * k, d.lift * Math.sin(Math.min(1, k * 1.6) * Math.PI) * .8, d.P.list[d.i][1] + d.dz * d.slide * k);
      if (d.t > 100) {            // le mobilier urbain est remplacé au bout d'un moment
        this.scene.remove(d.piv); d.P.meshes.forEach((im, j) => { im.setMatrixAt(d.i, d.saved[j]); im.instanceMatrix.needsUpdate = true; });
        const s = d.P.solids[d.i]; if (s) for (const key of s.keys) { if (!this.solids.has(key)) this.solids.set(key, []); this.solids.get(key).push(s); }
        d.P.broken.delete(d.i); this.debris.splice(n, 1);
      }
    }
  }
  // Repousse un cercle hors des obstacles ; renvoie la normale du choc
  collide(p, r) {
    let hit = null;
    const bx = Math.floor(p.x / CELL), bz = Math.floor(p.z / CELL);
    for (let i = bx - 1; i <= bx + 1; i++) for (let j = bz - 1; j <= bz + 1; j++) {
      for (const s of this.solids.get(i + ',' + j) || []) {
        if (s.y0 !== undefined && ((p.y || 0) < s.y0 || (p.y || 0) > s.y1)) continue;   // obstacles réservés à un étage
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
    if (!p.canSwim && Math.abs(p.x) < 420 && p.z > 410) { p.z = 410; hit = { x: 0, z: -1 }; }
    for (const a of ['x', 'z']) if (Math.abs(p[a]) > this.limit) {
      const s = Math.sign(p[a]); p[a] = s * this.limit; hit = { x: a === 'x' ? -s : 0, z: a === 'z' ? -s : 0 };
    }
    return hit;
  }
  blocked(x, z) {
    return (this.solids.get(this.key(x, z)) || []).some(s => s.h > 4 && x > s.minX && x < s.maxX && z > s.minZ && z < s.maxZ);
  }

  // Ajoute une géométrie au lot de sa matière
  put(material, geo, x, y, z, ry = 0, shadow = false) {
    if (geo.index) geo = geo.toNonIndexed();
    if (ry) geo.rotateY(ry);
    geo.translate(x, y, z);
    if (material.userData.roadUV) this.roadUV(geo);
    const k = material.uuid + shadow;
    if (!this.batches.has(k)) this.batches.set(k, { material, shadow, list: [] });
    this.batches.get(k).list.push(geo);
  }
  // Routes partout : même matière (asphalte PBR de la ville) sur toutes les routes, avec UV en coordonnées du monde
  // pour que le grain se raccorde (une dalle d'asphalte = 16 m, comme dans la ville).
  roadUV(geo) {
    const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv, S = this.roadSize;
    for (let i = 0; i < p.count; i++) {
      const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
      if (ay >= ax && ay >= az) uv.setXY(i, p.getX(i) / S + .5, .5 - p.getZ(i) / S);
      else if (ax >= az) uv.setXY(i, p.getZ(i) / S + .5, p.getY(i) / S);
      else uv.setXY(i, p.getX(i) / S + .5, p.getY(i) / S);
    }
    uv.needsUpdate = true;
  }
  // Variante de la matière route (ex. ruban de montagne en double face) : partage les mêmes textures
  roadVariant(extra = {}) {
    const m = new THREE.MeshStandardMaterial({ roughness: .85, metalness: .05, ...extra });
    m.userData.roadUV = this.roadSize; this.roadVariants.push(m); this.syncRoad(); return m;
  }
  syncRoad() {
    const r = this.roadMat;
    for (const m of this.roadVariants) {
      m.map = r.map; m.normalMap = r.normalMap; m.aoMap = r.aoMap; m.roughnessMap = r.roughnessMap;
      m.normalScale.copy(r.normalScale); m.needsUpdate = true;
    }
  }
  box(material, w, h, d, x, y, z, shadow = false) { this.put(material, new THREE.BoxGeometry(w, h, d), x, y, z, 0, shadow); }
  flush() {
    for (const { material, shadow, list } of this.batches.values()) {
      // Découpage par quartier pour que la carte graphique ignore ce qui est hors champ
      const zones = new Map();
      for (const g of list) {
        g.computeBoundingBox(); const b = g.boundingBox;
        // v40 : ville = 4 quartiers comme avant ; campagne = carrés de 400 m (la carte graphique ignore ce qui est loin ou hors champ)
        const k = b.max.x - b.min.x > 200 ? 'all' : (Math.abs(b.min.x) < 470 && Math.abs(b.min.z) < 470) ? (b.min.x < 0 ? 'o' : 'e') + (b.min.z < 0 ? 'n' : 's') : `c${Math.floor(b.min.x / 400)}_${Math.floor(b.min.z / 400)}`;
        if (!zones.has(k)) zones.set(k, []); zones.get(k).push(g);
      }
      for (const [zk, geos] of zones) {
        const m = new THREE.Mesh(mergeGeometries(geos), material);
        m.castShadow = shadow; m.receiveShadow = true; this.scene.add(m);
        if (zk[0] === 'c') { m.geometry.computeBoundingSphere(); this.chunks.push(m); }
        geos.forEach(g => g.dispose());
      }
    }
    this.batches.clear();
  }

  build() {
    const size = HALF * CELL * 2 + ROAD + 20;
    const asphalt = canvasTexture(256, (g, s) => grain(g, s, '#393c43', .09, 5000), size / 20);
    this.roadMat = new THREE.MeshStandardMaterial({ map: asphalt, roughness: .85, metalness: .05 });
    this.roadSize = size; this.roadVariants = []; this.roadMat.userData.roadUV = size;
    applyPBR(this.roadMat, 'asphalt', { repeat: size / 16, normal: 1.1, rough: 1 }).then(() => this.syncRoad()).catch(() => {});
    const road = new THREE.Mesh(new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2), this.roadMat);
    road.receiveShadow = true; this.scene.add(road);

    // v36 : flaques de pluie procédurales, instanciées pour conserver un seul draw call.
    const puddleCount = LOW ? 36 : ULTRA ? 150 : 90;
    const puddleGeo = new THREE.CircleGeometry(1, ULTRA ? 20 : 12);
    const puddleMat = new THREE.MeshPhysicalMaterial({
      color: 0x8298a8, roughness: .12, metalness: .32, clearcoat: .9,
      clearcoatRoughness: .08, transparent: true, opacity: 0, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -2
    });
    this.puddleMat = puddleMat;
    this.puddles = new THREE.InstancedMesh(puddleGeo, puddleMat, puddleCount);
    this.puddles.frustumCulled = false;
    const puddleDummy = new THREE.Object3D();
    for (let i = 0; i < puddleCount; i++) {
      const x = (rnd() - .5) * size * .92, z = (rnd() - .5) * size * .92;
      const scaleX = 1.4 + rnd() * (ULTRA ? 5.2 : 3.2);
      const scaleZ = .35 + rnd() * 1.25;
      puddleDummy.position.set(x, .035 + i * .00002, z);
      puddleDummy.rotation.set(-Math.PI / 2, 0, rnd() * Math.PI);
      puddleDummy.scale.set(scaleX, scaleZ, 1);
      puddleDummy.updateMatrix(); this.puddles.setMatrixAt(i, puddleDummy.matrix);
    }
    this.puddles.instanceMatrix.needsUpdate = true;
    this.puddles.visible = false; this.scene.add(this.puddles);

    const sandMap = canvasTexture(256, (g, s) => grain(g, s, '#dcc794', .15, 5000), 60);
    const sand = new THREE.Mesh(new THREE.PlaneGeometry(size + 90, size + 90).rotateX(-Math.PI / 2), (this.sandMat = new THREE.MeshStandardMaterial({ map: sandMap })));
    applyPBR(this.sandMat, 'sand', { repeat: 60, normal: .8 }).catch(() => {});
    sand.position.y = -.08;
    this.sea = new THREE.Mesh(new THREE.PlaneGeometry(5600, 5600).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x0f6f9e, roughness: .08, metalness: .65 }));
    this.sea.position.y = -.6; this.scene.add(this.sea);

    // Marquages au sol et plaques d'égout
    const yellow = mat(0xf2c53d), white = mat(0xdedede), iron = mat(0x24262b, { metalness: .6, roughness: .4 });
    for (let i = -HALF; i <= HALF; i++) for (let k = -HALF; k < HALF; k++) {
      for (let t = 13; t < CELL - 10; t += 7) {
        this.box(yellow, .22, .03, 3.5, node(i), .075, node(k) + t); this.box(yellow, 3.5, .03, .22, node(k) + t, .075, node(i));
      }
      for (let u = -5; u <= 5; u += 2) for (const e of [9, CELL - 9]) {
        this.box(white, .9, .03, 2.6, node(i) + u, .075, node(k) + e); this.box(white, 2.6, .03, .9, node(k) + e, .075, node(i) + u);
      }
      for (const side of [-1, 1]) {
        this.box(white, .15, .03, CELL - 22, node(i) + side * 6.3, .075, node(k) + CELL / 2);
        this.box(white, CELL - 22, .03, .15, node(k) + CELL / 2, .075, node(i) + side * 6.3);
      }
      this.put(iron, new THREE.CylinderGeometry(.7, .7, .03, 16), node(i) + 3.5, .075, node(k) + 22 + rnd() * 20);
    }

    const paving = canvasTexture(256, (g, s) => {
      grain(g, s, '#a8a49c', .12, 3000); g.strokeStyle = '#00000038'; g.lineWidth = 2;
      for (let t = 0; t <= s; t += 32) { g.strokeRect(t, -2, 32, s + 4); g.strokeRect(-2, t, s + 4, 32); }
    }, 8);
    const sidewalk = new THREE.MeshStandardMaterial({ map: paving, roughness: .9 });
    const grass = new THREE.MeshStandardMaterial({ map: canvasTexture(256, (g, s) => grain(g, s, '#4c8f3f', .25, 8000), 5), roughness: 1 });
    this.groundMats = { sidewalk, grass };
    applyPBR(sidewalk, 'paving', { normal: 1 }).catch(() => {});
    applyPBR(grass, 'grass', { normal: .9 }).catch(() => {});
    const curb = mat(0xc9c6bf);

    const facades = [
      ...['#2d4f6b', '#3d5a63', '#52506e'].map(c => facade('verre', c)),
      ...['#a4503f', '#b98259', '#7c4a45'].map(c => facade('brique', c)),
      ...['#d8d2c6', '#e5a88f', '#8fb5ad', '#9aa4b5'].map(c => facade('moderne', c)),
    ];
    this.buildingMats = facades;
    // Vitrines : montants, étagères et silhouettes visibles quand la boutique est éclairée
    const shopfront = lit => canvasTexture(256, (g, s) => {
      const gr = g.createLinearGradient(0, 0, 0, s);
      gr.addColorStop(0, lit ? '#ffd9a0' : '#5d7f9c'); gr.addColorStop(1, lit ? '#7a4a22' : '#1c2c3e');
      g.fillStyle = gr; g.fillRect(0, 0, s, s);
      for (let x = 0; x < s; x += 32) {
        g.fillStyle = lit ? '#3a2412' : '#16222f';
        g.fillRect(x + 6, 150 + rnd() * 50, 20, 110);
        for (const y of [80, 125]) if (rnd() < .6) g.fillRect(x + 4, y, 24, 5);
        g.fillStyle = '#14161b'; g.fillRect(x, 0, 3, s);
      }
      g.fillStyle = '#14161b'; g.fillRect(0, 42, s, 6);
    });
    const shopGlass = new THREE.MeshStandardMaterial({ map: shopfront(false), emissiveMap: shopfront(true), emissive: 0xffffff, emissiveIntensity: 0, roughness: .15, metalness: .45 });
    this.shopMat = shopGlass;
    const stone = mat(0x4a4642), roof = mat(0x35373d), metal = mat(0x9aa0a8, { metalness: .7, roughness: .35 });
    applyPBR(roof, 'roof', { repeat: 3.5, normal: 1.15, rough: .92, metal: 0 }).catch(() => {});
    const awnings = [0xc0392b, 0x1f7a6d, 0xd4a017, 0x2f4b8f, 0xb03a77].map(c => mat(c));
    this.signMats = [['PIZZA ROMA', '#ff5d73'], ['CAFÉ LUNA', '#ffd166'], ['HÔTEL AZUR', '#4cc9f0'], ['TALCO SHOP', '#c77dff'], ['SURF CLUB', '#80ffdb'], ['CINÉMA ROXY', '#ff9f1c']].map(([name, color]) => {
      const c = document.createElement('canvas'); c.width = 512; c.height = 96;
      const g = c.getContext('2d'); g.fillStyle = '#120f1f'; g.fillRect(0, 0, 512, 96);
      g.font = 'bold 54px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color; g.shadowColor = color; g.shadowBlur = 16; g.fillText(name, 256, 50);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
      return new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: .5 });
    });

    const trunks = [], crowns = [], palms = [], treeS = [], palmS = [];
    const tree = (x, z, palm = false) => {
      if (palm) palms.push([x, z, .85 + rnd() * .35, rnd() * 6.3]);
      else { trunks.push([x, z]); crowns.push([x, z, .85 + rnd() * .4, rnd() * 6.3]); }
      (palm ? palmS : treeS).push(this.addSolid(x - .35, x + .35, z - .35, z + .35, 3));
    };

    const tower = (x, z, w, d, h) => {
      const m = facades[h > 28 ? Math.floor(rnd() * 3) : 3 + Math.floor(rnd() * 7)];
      const part = (pw, ph, pd, y) => {
        const g = new THREE.BoxGeometry(pw, ph, pd), uv = g.attributes.uv, n = g.attributes.normal;
        for (let v = 0; v < uv.count; v++) {
          const across = Math.abs(n.getX(v)) > .5 ? pd : pw;
          if (Math.abs(n.getY(v)) > .5) uv.setXY(v, .001, .001);
          else uv.setXY(v, uv.getX(v) * Math.max(1, Math.round(across / 3.4)) / 8, uv.getY(v) * Math.round(ph / 3.4) / 8);
        }
        this.put(m, g, x, y + ph / 2, z, 0, true);
        this.box(roof, pw + .5, .5, pd + .5, x, y + ph + .25, z, true);
      };
      // Rez-de-chaussée vitré, auvents et enseignes
      this.box(stone, w + .3, .6, d + .3, x, .5, z);
      this.box(shopGlass, w - .2, 3.4, d - .2, x, 2.4, z);
      for (const sx of [-1, 0, 1]) for (const sz of [-1, 0, 1]) if (sx || sz) this.box(stone, .5, 3.6, .5, x + sx * (w / 2 - .15), 2.4, z + sz * (d / 2 - .15));
      this.box(stone, w + .3, .8, d + .3, x, 4.4, z);
      for (let side = 0; side < 4; side++) {
        const a = side * Math.PI / 2, along = side % 2 ? w : d, across = (side % 2 ? d : w);
        if (rnd() < .45) this.put(pick(awnings), new THREE.BoxGeometry(across * .7, .18, 1.3).rotateX(.25), x + Math.sin(a) * (along / 2 + .55), 3.55, z + Math.cos(a) * (along / 2 + .55), a);
        else if (rnd() < .5) this.put(pick(this.signMats), new THREE.PlaneGeometry(Math.min(9, across * .7), Math.min(9, across * .7) * .1875), x + Math.sin(a) * (along / 2 + .2), 4.4, z + Math.cos(a) * (along / 2 + .2), a);
      }
      let main = h;
      if (h > 26 && rnd() < .65) { main = h * .7; part(w * .68, h - main, d * .68, 4.8 + main); }
      part(w, main, d, 4.8);
      const top = 4.8 + main + .5;
      for (let n = 0; n < 3; n++) this.box(metal, 1 + rnd() * 2, .8 + rnd(), 1 + rnd() * 2, x + (rnd() - .5) * w * .75, top + .5, z + (rnd() - .5) * d * .75);
      if (h > 34) this.put(metal, new THREE.CylinderGeometry(.1, .25, 9, 6), x, 4.8 + h + 4.5, z);
      this.addSolid(x - w / 2, x + w / 2, z - d / 2, z + d / 2, h);
    };

    const poles = [], bulbs = [], arms = [], poleS = [];
    const bench = (x, z, ry) => {
      this.put(mat(0x7a5232), new THREE.BoxGeometry(2.4, .15, .8), x, .75, z, ry);
      this.put(mat(0x2b2e35), new THREE.BoxGeometry(2.2, .55, .12), x, .45, z, ry);
    };
    for (let i = -HALF; i < HALF; i++) for (let k = -HALF; k < HALF; k++) {
      const cx = node(i) + CELL / 2, cz = node(k) + CELL / 2, inner = CELL - ROAD;
      this.blocks.push({ x: cx, z: cz, half: inner / 2 - 1.5 });
      this.box(curb, inner + .3, .16, inner + .3, cx, .08, cz);
      this.box(sidewalk, inner, .2, inner, cx, .1, cz);
      const park = (i === -1 && k === -1) || (i === 2 && k === 1) || (i === -3 && k === 2);
      const parking = (i === 0 && k === 0) || (i === -3 && k === -3) || (i === 2 && k === -3);
      const beach = k >= 2;
      if (park) {
        this.box(grass, inner - 7, .06, inner - 7, cx, .23, cz);
        for (let t = 0; t < 16; t++) {
          const x = cx + (rnd() - .5) * 36, z = cz + (rnd() - .5) * 36;
          if (Math.hypot(x - cx, z - cz) > 9) tree(x, z, beach);
        }
        this.put(mat(0xd6d3cd), new THREE.CylinderGeometry(5, 5.6, 1, 32), cx, .6, cz, 0, true);
        this.put(mat(0x38bdf8, { roughness: .05, metalness: .6 }), new THREE.CylinderGeometry(4.5, 4.5, .3, 32), cx, 1.05, cz);
        this.put(mat(0xd6d3cd), new THREE.CylinderGeometry(.5, .9, 3, 12), cx, 2, cz, 0, true);
        for (let a = 0; a < 4; a++) bench(cx + Math.sin(a * 1.571) * 8, cz + Math.cos(a * 1.571) * 8, a * 1.571);
        this.addSolid(cx - 4, cx + 4, cz - 4, cz + 4, 1);
      } else if (parking) {
        this.box(mat(0x4d5058), inner - 6, .06, inner - 6, cx, .23, cz);
        for (let t = -18; t <= 18; t += 6) for (const e of [-14, 14]) this.box(white, .2, .04, 8, cx + t, .28, cz + e);
      } else if (i === 1 && k === -1) {
        this.bank = buildBank(this, { mat, canvasTexture }, cx, cz);
      } else if ((i === -1 && k === 0) || (i === 1 && k === 0) || (i === -2 && k === -1)) {
        (this.civic ||= []).push(buildCivic(this, { mat, canvasTexture }, i === -1 ? 'hopital' : i === 1 ? 'police' : 'mairie', cx, cz));
      } else if ((i === -3 && k === 0) || (i === -3 && k === 1) || (i === 3 && k === 0) || (i === 3 && k === -1) || (i === -2 && k === 1)) {
        const hs = buildHouses(this, { mat }, cx, cz); (this.houses ||= []).push(...hs.houses); (this.homeStaff ||= []).push(...hs.staff);
      } else if (i === 0 && k === 1) {
        this.depot = { x: cx, z: cz }; this.box(this.roadMat, inner - 4, .06, inner - 4, cx, .23, cz);
        for (let t = -18; t <= 18; t += 9) this.box(white, .2, .04, 14, cx + t, .28, cz - 4);
        this.box(mat(0x1d4ed8), 14, 4, .4, cx, 2.2, cz + 24, true);
      } else if ((i === -2 && k === 0) || (i === -1 && k === -2)) {
        (this.garages ||= []).push(buildGarage(this, { mat, canvasTexture }, cx, cz, i === -2 ? 'A' : 'B'));
      } else {
        const downtown = Math.max(Math.abs(i + .5), Math.abs(k + .5)) < 2;
        const split = rnd() < .7 ? 2 : 1, w = 41 / split;
        for (let a = 0; a < split; a++) for (let b = 0; b < split; b++) {
          const h = downtown ? 22 + rnd() * 44 : beach ? 6 + rnd() * 8 : 9 + rnd() * 17;
          tower(cx - 20.5 + w * (a + .5), cz - 20.5 + w * (b + .5), w - 3.4, w - 3.4, h);
        }
        for (const t of [-13, 13]) { tree(cx + t, cz - 23.4, beach); tree(cx + t, cz + 23.4, beach); }
      }
      // Lampadaires, bornes et bancs au bord du trottoir
      for (const [sx, sz] of [[-1, -1], [1, 1], [-1, 1], [1, -1]]) {
        const x = cx + sx * (inner / 2 - .6), z = cz + sz * (inner / 2 - .6);
        if (sx === sz) {
          poles.push([x, z]); bulbs.push([x + sx * 1.1, z]);
          arms.push([x + sx * .6, z]);
          poleS.push(this.addSolid(x - .2, x + .2, z - .2, z + .2, 3));
        } else this.put(mat(0xc0392b), new THREE.CylinderGeometry(.22, .28, .8, 10), x, .6, z);
      }
    }
    
    this.extra = buildDistricts(this, { mat, canvasTexture, grain, rnd, tree, node, LIMIT, awnings });
    buildCountry(this, { mat, rnd, node });
    const c2 = buildCountry2(this, { mat, rnd });
    this.continents = buildContinents(this, { mat, rnd });
    this.environment = buildEnvironment(this, { mat, rnd });
    { const base = this.heightAt;   // les parkings à étages ajoutent leurs planchers au relief
      this.heightAt = (x, z, y = 0) => { for (const g of this.garages || []) { const h = g.heightAt(x, z, y); if (h !== null) return h; } return base(x, z); }; }
    this.landmarks = this.extra.landmarks; this.landmarks.push({ name: 'Banque', x: this.bank.pos.x, z: this.bank.pos.z }, ...(this.civic || []).map(c => ({ name: c.name, x: c.pos.x, z: c.pos.z })), { name: 'Dépôt bus & camions', x: this.depot.x, z: this.depot.z }, ...(this.garages || []).map(g => ({ name: g.name, x: g.pos.x, z: g.pos.z })), ...c2.landmarks, ...this.continents.landmarks);

    const instance = (geo, material, list, place, shadow = true) => {
      const m = new THREE.InstancedMesh(geo, material, list.length), o = new THREE.Object3D();
      list.forEach((v, i) => { o.scale.setScalar(1); o.rotation.set(0, 0, 0); place(o, v); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
      m.castShadow = shadow; m.receiveShadow = true; this.scene.add(m); return m;
    };
    const trunkMat = mat(0x6b4a2f); applyBark(trunkMat).catch(() => {});
    const mTrunk = instance(new THREE.CylinderGeometry(.22, .36, 4, 8).translate(0, 2, 0), trunkMat, trunks, (o, [x, z]) => o.position.set(x, 0, z));
    const balls = [[0, 0, 0, 1.9], [1.3, -.4, .4, 1.3], [-1.2, -.2, -.5, 1.4], [.2, 1.2, -.3, 1.3], [-.3, -.3, 1.2, 1.2]]
      .map(([x, y, z, r]) => new THREE.IcosahedronGeometry(r, LOW ? 0 : 1).translate(x, y + 5.2, z));
    const crownMat = mat(0x3c7d34, { flatShading: true, roughness: 1 }); applyLeaves(crownMat).catch(() => {});
    const mCrown = instance(mergeGeometries(balls), crownMat, crowns, (o, [x, z, s, r]) => { o.position.set(x, 0, z); o.scale.set(s, s, s); o.rotation.y = r; });
    // Feuillage détaillé : amas de feuilles (cartes à découpe alpha, normales courbées en sphère) + léger balancement au vent
    loadFoliage().then(({ map, normalMap }) => {
      if (!map) return;
      let sd = 77; const r01 = () => (sd = (sd * 1664525 + 1013904223) % 4294967296) / 4294967296;
      const parts = [], per = LOW ? 5 : 13, dummy = new THREE.Object3D();
      for (const [bx, by, bz, br] of [[0, 0, 0, 1.9], [1.3, -.4, .4, 1.3], [-1.2, -.2, -.5, 1.4], [.2, 1.2, -.3, 1.3], [-.3, -.3, 1.2, 1.2]]) {
        const c = new THREE.Vector3(bx, by + 5.2, bz);
        for (let k = 0; k < per; k++) {
          const dir = new THREE.Vector3(r01() * 2 - 1, r01() * 1.6 - .55, r01() * 2 - 1).normalize();
          const g = new THREE.PlaneGeometry(br * 2.3, br * 2.3);
          dummy.position.copy(c).addScaledVector(dir, br * .8); dummy.lookAt(dummy.position.clone().add(dir)); dummy.rotateZ(r01() * 6.28); dummy.updateMatrix();
          g.applyMatrix4(dummy.matrix);
          const pos = g.attributes.position, nrm = g.attributes.normal, v = new THREE.Vector3();
          for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).sub(c).add(new THREE.Vector3(0, -.6, 0)).normalize(); nrm.setXYZ(i, v.x, v.y, v.z); }
          parts.push(g);
        }
      }
      const leafMat = new THREE.MeshStandardMaterial({ map, normalMap, normalScale: new THREE.Vector2(.5, .5), alphaTest: .42, side: THREE.DoubleSide, roughness: .86, color: 0xf2fff0, alphaToCoverage: !LOW });
      const uTime = { value: 0 };
      leafMat.onBeforeCompile = sh => {
        sh.uniforms.uTime = uTime;
        sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
          #ifdef USE_INSTANCING
            vec3 ip = vec3(instanceMatrix[3]);
          #else
            vec3 ip = vec3(0.);
          #endif
          float up = max(position.y - 3., 0.);
          transformed.x += (sin(uTime * 1.5 + ip.x * .37 + ip.z * .23) * .05 + sin(uTime * 4.3 + position.x * 3. + position.z * 2.7) * .018) * up;
          transformed.z += sin(uTime * 1.2 + ip.z * .31 + ip.x * .19) * .035 * up;`);
      };
      const leaves = new THREE.InstancedMesh(mergeGeometries(parts), leafMat, crowns.length), o = new THREE.Object3D();
      crowns.forEach(([x, z, sc, ry], i) => { o.position.set(x, 0, z); o.scale.set(sc, sc, sc); o.rotation.set(0, ry, 0); o.updateMatrix(); leaves.setMatrixAt(i, o.matrix); });
      leaves.castShadow = true; leaves.receiveShadow = true; leaves.frustumCulled = false; this.scene.add(leaves);
      mCrown.material = new THREE.MeshStandardMaterial({ color: 0x2c5a28, roughness: 1 });   // coeur sombre du feuillage
      this.props.trees?.meshes.push(leaves);
      this.tickers.push(dt => { uTime.value += dt; });
    }).catch(() => {});
    const trunk = [], fronds = [];
    for (let i = 0; i < 7; i++) trunk.push(new THREE.CylinderGeometry(.2 + (6 - i) * .025, .24 + (6 - i) * .025, 1.15, 8).translate(Math.pow(i / 7, 2) * .9, i * 1.1 + .55, 0));
    for (let i = 0; i < 9; i++) {
      const g = new THREE.PlaneGeometry(4.2, 1.1, LOW ? 4 : 8, 2), p = g.attributes.position;
      for (let v = 0; v < p.count; v++) {
        const t = (p.getX(v) + 2.1) / 4.2, y = p.getY(v) * Math.sin(Math.PI * Math.min(.95, t + .06));
        p.setXYZ(v, t * 4.2, Math.sin(t * 2.6) * 1.1 - t * t * .9 - Math.abs(y) * .5, y);
      }
      g.computeVertexNormals(); g.rotateY(i * .698); g.translate(.9, 7.8, 0); fronds.push(g);
    }
    const place = (o, [x, z, s, r]) => { o.position.set(x, 0, z); o.scale.set(s, s, s); o.rotation.y = r; };
    const palmTMat = mat(0x8a6a45), palmFMat = mat(0x2f9150, { side: THREE.DoubleSide }); applyBark(palmTMat).catch(() => {}); applyLeaves(palmFMat).catch(() => {});
    const mPalmT = instance(mergeGeometries(trunk), palmTMat, palms, place);
    const mPalmF = instance(mergeGeometries(fronds), palmFMat, palms, place);
    const mPole = instance(new THREE.CylinderGeometry(.11, .18, 6.4, 8).translate(0, 3.2, 0), mat(0x2b2e35, { metalness: .5 }), poles, (o, [x, z]) => o.position.set(x, 0, z), false);
    const mArm = instance(new THREE.BoxGeometry(1.4, .14, .14).translate(0, 6.3, 0), mat(0x2b2e35, { metalness: .5 }), arms, (o, [x, z]) => o.position.set(x, 0, z), false);
    this.lampMat = new THREE.MeshStandardMaterial({ color: 0xfff1c0, emissive: 0xffc35b, emissiveIntensity: 0 });
    const mBulb = instance(new THREE.BoxGeometry(.8, .22, .45), this.lampMat, bulbs, (o, [x, z]) => o.position.set(x, 6.2, z), false);
    // Éléments cassables : arbres (déracinés), palmiers, lampadaires
    this.props = {
      trees: { list: trunks, meshes: [mTrunk, mCrown], solids: treeS, r: .45, broken: new Set(), h: 7 },
      palms: { list: palms, meshes: [mPalmT, mPalmF], solids: palmS, r: .4, broken: new Set(), h: 8 },
      poles: { list: poles, meshes: [mPole, mArm, mBulb], solids: poleS, r: .25, broken: new Set(), h: 6.4 },
    };
    this.propGrid = new Map(); this.debris = [];
    for (const [kind, P] of Object.entries(this.props)) P.list.forEach((v, i) => { const k = Math.floor(v[0] / 32) + ',' + Math.floor(v[1] / 32); if (!this.propGrid.has(k)) this.propGrid.set(k, []); this.propGrid.get(k).push([kind, i, v[0], v[1]]); });
    // Halos de lumière au sol, visibles la nuit
    const halo = canvasTexture(128, (g, s) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, '#ffcc77'); r.addColorStop(1, '#000'); g.fillStyle = r; g.fillRect(0, 0, s, s); });
    this.poolMat = new THREE.MeshBasicMaterial({ map: halo, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 });
    instance(new THREE.PlaneGeometry(11, 11).rotateX(-Math.PI / 2), this.poolMat, bulbs, (o, [x, z]) => o.position.set(x, .24, z), false);
  }

  // Feux tricolores : les deux axes passent au vert à tour de rôle
  buildSignals() {
    const lamp = c => new THREE.MeshStandardMaterial({ color: 0x15161a, emissive: c, emissiveIntensity: 0 });
    this.signalMats = [[lamp(0xff2a1a), lamp(0x25ff70)], [lamp(0xff2a1a), lamp(0x25ff70)]];
    const dark = mat(0x23262d, { metalness: .5 }), sigs = [], solids = [];
    for (let i = -HALF + 1; i < HALF; i++) for (let k = -HALF + 1; k < HALF; k++) for (const s of [-1, 1]) for (const axis of [0, 1]) {
      const x = node(i) + s * 7.7, z = node(k) + (axis ? -s : s) * 7.7;
      sigs.push([x, z, axis]); solids.push(this.addSolid(x - .15, x + .15, z - .15, z + .15, 3));
    }
    // Feux dessinés en instances : on peut les arracher un par un
    const inst = (geo, material, place) => {
      const m = new THREE.InstancedMesh(geo, material, sigs.length), o = new THREE.Object3D();
      sigs.forEach((v, i) => { o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.setScalar(1); place(o, v); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
      m.castShadow = true; m.frustumCulled = false; this.scene.add(m); return m;
    };
    const at = (o, [x, z]) => o.position.set(x, 0, z);
    const meshes = [inst(new THREE.CylinderGeometry(.12, .15, 4.4, 8).translate(0, 2.2, 0), dark, at), inst(new THREE.BoxGeometry(.55, 1.25, .55).translate(0, 4.9, 0), dark, at)];
    for (const axis of [0, 1]) for (const c of [0, 1]) meshes.push(inst(new THREE.BoxGeometry(axis ? .6 : .3, .32, axis ? .3 : .6).translate(0, c ? 4.6 : 5.2, 0), this.signalMats[axis][c], (o, v) => { at(o, v); if (v[2] !== axis) o.scale.setScalar(0); }));
    this.props.signals = { list: sigs, meshes, solids, r: .3, broken: new Set(), h: 5.5 };
    sigs.forEach((v, i) => { const k = Math.floor(v[0] / 32) + ',' + Math.floor(v[1] / 32); if (!this.propGrid.has(k)) this.propGrid.set(k, []); this.propGrid.get(k).push(['signals', i, v[0], v[1]]); });
    this.clock = 0;
  }
  green(axis) { const t = this.clock % 16; return axis === 0 ? t < 7 : t >= 8 && t < 15; }
  signals(dt) {
    this.clock += dt;
    for (const axis of [0, 1]) { const g = this.green(axis); this.signalMats[axis][0].emissiveIntensity = g ? 0 : 3; this.signalMats[axis][1].emissiveIntensity = g ? 3 : 0; }
  }
  sky() {
    const s = this.scene;
    s.fog = new THREE.Fog(0, 140, 520);
    this.skyUniforms = { top: { value: new THREE.Color() }, horizon: { value: new THREE.Color() }, sunColor: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, drift: { value: 0 }, cover: { value: .5 }, cloud: { value: new THREE.Color() } };
    const skyMat = new THREE.ShaderMaterial({
      uniforms: this.skyUniforms, side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: 'varying vec3 v; void main(){ v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `uniform vec3 top, horizon, sunColor, sunDir, cloud; uniform float drift, cover; varying vec3 v;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
          return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
        float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < ${LOW ? 3 : ULTRA ? 7 : 5}; i++) { s += a * noise(p); p *= 2.03; a *= 0.5; } return s; }
        void main(){ vec3 d = normalize(v); float h = max(d.y, 0.0);
          vec3 c = mix(horizon, top, pow(h, 0.55)); float s = max(dot(d, sunDir), 0.0);
          c += sunColor * (pow(s, 800.0) * 4.0 + pow(s, 12.0) * 0.28);
          float n = fbm(d.xz / (h + 0.18) * 1.6 + vec2(drift, drift * 0.4));
          float k = smoothstep(1.0 - cover, 1.28 - cover, n) * smoothstep(0.01, 0.2, d.y);
          c = mix(c, cloud * (0.8 + 0.35 * n) + sunColor * pow(s, 6.0) * 0.35, k * 0.9);
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(600, 32, 16), skyMat); s.add(this.dome);
    this.envScene = new THREE.Scene(); this.envScene.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), skyMat));
    const floor = new THREE.Mesh(new THREE.CircleGeometry(50, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x4a4640 })); floor.position.y = -2; this.envScene.add(floor);
    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    // Montagnes à l'horizon
    const ridge = new THREE.CylinderGeometry(560, 560, 1, ULTRA ? 256 : 160, 1, true), rp0 = ridge.attributes.position;
    for (let i = 0; i < rp0.count; i++) {
      const a = Math.atan2(rp0.getZ(i), rp0.getX(i));
      rp0.setY(i, rp0.getY(i) > 0 ? 38 + Math.sin(a * 7) * 16 + Math.sin(a * 17 + 2) * 9 + Math.sin(a * 41) * 4 : -5);
    }
    this.ridge = new THREE.Mesh(ridge, new THREE.MeshBasicMaterial({ side: THREE.BackSide, fog: false })); s.add(this.ridge);
    this.hemi = new THREE.HemisphereLight(0xdcefff, 0x6b5a45, 1);
    this.sun = new THREE.DirectionalLight(0xffffff, 2.5);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -.0004; this.sun.shadow.normalBias = .04;
    Object.assign(this.sun.shadow.camera, { left: -65, right: 65, top: 65, bottom: -65, near: 1, far: 320 });
    s.add(this.hemi, this.sun, this.sun.target);
    const pos = [];
    for (let i = 0; i < (ULTRA ? 1500 : 700); i++) { const a = rnd() * 6.283, e = .15 + rnd() * 1.3; pos.push(Math.cos(a) * Math.cos(e) * 550, Math.sin(e) * 550, Math.sin(a) * Math.cos(e) * 550); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 1.8, sizeAttenuation: false, fog: false, transparent: true, depthWrite: false }));
    s.add(this.stars);
    const rp = [];
    for (let i = 0; i < (ULTRA ? 2600 : 1200); i++) { const x = (rnd() - .5) * 90, y = rnd() * 40, z = (rnd() - .5) * 90; rp.push(x, y, z, x, y - 1.1, z); }
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3));
    this.rainGeometry = rg; this.drops = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: 0xaecbe8, transparent: true, opacity: ULTRA ? .58 : .45 }));
    this.drops.visible = false; s.add(this.drops);
    // Éclair volumétrique simulé par une lumière ponctuelle et un flash global.
    this.lightningLight = new THREE.PointLight(0xc9dcff, 0, 420, 1.35);
    this.lightningLight.position.set(0, 95, 0); s.add(this.lightningLight);
    this.flash = 0; this.nextLightning = 7 + rnd() * 12;
    this.rainSeed = new Float32Array(rp); this.rainVelocity = new Float32Array(rp.length / 3);
    for (let i = 0; i < this.rainVelocity.length; i++) this.rainVelocity[i] = 24 + rnd() * 22;
    this.rainGeometry.setAttribute('position', new THREE.BufferAttribute(this.rainSeed.slice(), 3));
  }
  setWeather(kind = 'clear') {
    this.weather = ['clear', 'rain', 'storm'].includes(kind) ? kind : 'clear';
    this.rain = this.weather !== 'clear';
    if (this.weather === 'storm') this.nextLightning = 3 + rnd() * 7;
  }
  update(dt, focus) {
    // v40 : les morceaux de campagne entièrement noyés dans le brouillard ne sont pas dessinés (rendu identique)
    if (focus && this.chunks.length && (this._cull = ((this._cull || 0) + 1) % 6) === 0) {
      const far = (this.scene.fog ? this.scene.fog.far : 600) + 140, fx = focus.x, fz = focus.z;
      for (const m of this.chunks) { const s = m.geometry.boundingSphere; m.visible = Math.hypot(fx - s.center.x, fz - s.center.z) - s.radius < far; }
    }
    this.thunderPulse = false;
    this.weatherBlend = THREE.MathUtils.damp(this.weatherBlend, this.rain ? 1 : 0, 1.8, dt);
    this.time = (this.time + dt / 25) % 24;
    const day = Math.max(0, Math.min(1, Math.sin((this.time - 6) / 12 * Math.PI) * 1.8 + .12));
    const dusk = Math.max(0, 1 - Math.min(Math.abs(this.time - 6.5), Math.abs(this.time - 18)) / 1.8);
    const u = this.skyUniforms;
    u.top.value.set(0x050a22).lerp(new THREE.Color(0x2f78d6), day).lerp(new THREE.Color(0x45357a), dusk * .7);
    u.horizon.value.set(0x1b2148).lerp(new THREE.Color(0xb7dbf5), day).lerp(new THREE.Color(0xff8a52), dusk * .85);
    if (this.rain) { u.top.value.lerp(new THREE.Color(0x353e4d), .75); u.horizon.value.lerp(new THREE.Color(0x687487), .75); }
    const angle = (this.time - 6) / 12 * Math.PI;
    u.sunDir.value.set(Math.cos(angle), Math.max(.05, Math.sin(angle)), .45).normalize();
    u.sunColor.value.set(0xfff0cc).lerp(new THREE.Color(0xff7a30), dusk).multiplyScalar(day * (this.rain ? .1 : 1));
    this.scene.fog.color.copy(u.horizon.value);
    this.scene.fog.far = LOW ? (this.rain ? 180 : 300) : (this.rain ? 260 : 520); this.scene.fog.near = this.rain ? 40 : LOW ? 90 : 140;
    this.dome.position.set(focus.x, 0, focus.z);
    u.drift.value = (u.drift.value + dt * .006) % 100; u.cover.value = this.weather === 'storm' ? .97 : this.rain ? .85 : .5;
    u.cloud.value.set(0x20264a).lerp(new THREE.Color(0xffffff), day).lerp(new THREE.Color(0xffa07a), dusk * .7);
    if (this.rain) u.cloud.value.multiplyScalar(this.weather === 'storm' ? .22 : .45);
    this.ridge.position.set(focus.x, 0, focus.z); this.ridge.material.color.copy(u.horizon.value).multiply(new THREE.Color(0x8091b0));
    this.signals(dt); for (const f of this.tickers) f(dt);
    this.hemi.intensity = (.65 + day * .4) * (this.weather === 'storm' ? .48 : 1);
    this.sun.intensity = (.6 + day * 2.15) * (this.weather === 'storm' ? .12 : this.rain ? .35 : 1);
    this.sun.color.set(day < .2 ? 0x8fa8ff : 0xfff4e0).lerp(new THREE.Color(0xff9a50), dusk);
    const el = Math.max(.35, Math.sin(angle));
    this.sun.position.set(focus.x + Math.cos(angle) * 80, el * 120, focus.z + 45); this.sun.target.position.set(focus.x, 0, focus.z);
    const night = 1 - day;
    for (const m of this.buildingMats) m.emissiveIntensity = night * .8;
    this.shopMat.emissiveIntensity = night * .55;
    for (const m of this.signMats) m.emissiveIntensity = .35 + night * 1.3;
    this.lampMat.emissiveIntensity = night * 3.5; this.poolMat.opacity = night * .4;
    this.night = day < .5; this.nightLevel = night;
    this.extra.update(dt, night, focus); this.bank.update(dt);
    this.stars.material.opacity = Math.max(0, 1 - day * 2.2) * (this.rain ? 0 : 1); this.stars.position.set(focus.x, 0, focus.z);
    this.drops.visible = this.rain;
    // Les gouttes tombent réellement autour du joueur, avec une inclinaison due au vent.
    if (this.rain) {
      const pos = this.rainGeometry.attributes.position;
      const wind = this.weather === 'storm' ? 7.5 : 2.2;
      for (let i = 0; i < pos.count; i++) {
        let x = pos.getX(i) - wind * dt, y = pos.getY(i) - this.rainVelocity[i] * dt, z = pos.getZ(i) - wind * .28 * dt;
        if (y < -3) { x = (rnd() - .5) * 90; y = 18 + rnd() * 28; z = (rnd() - .5) * 90; }
        pos.setXYZ(i, x, y, z);
      }
      pos.needsUpdate = true; this.drops.position.set(focus.x, 0, focus.z);
    }
    // Orage : éclairs irréguliers, éclairage bref du décor et signal sonore transmis au moteur.
    if (this.weather === 'storm') {
      this.stormClock += dt; this.nextLightning -= dt;
      if (this.nextLightning <= 0) { this.flash = .16 + rnd() * .2; this.nextLightning = 5 + rnd() * 15; this.thunderPulse = true;
        this.lightningLight.position.set(focus.x + (rnd() - .5) * 260, 70 + rnd() * 70, focus.z + (rnd() - .5) * 260);
      }
    }
    this.flash = Math.max(0, this.flash - dt * 5);
    this.lightningLight.intensity = this.flash > 0 ? 34 * Math.min(1, this.flash * 7) : 0;
    this.lightningLight.distance = this.weather === 'storm' ? 520 : 0;
    if (this.flash > 0) { this.hemi.intensity += this.flash * 22; this.sun.intensity += this.flash * 8; }
    // L'asphalte devient progressivement plus sombre et réfléchissant sous la pluie.
    const wet = this.rain ? 1 : 0;
    this.puddles.visible = wet > 0;
    this.puddleMat.opacity = wet ? (ULTRA ? .58 : .42) : 0;
    for (const m of [this.roadMat, ...this.roadVariants]) {
      m.roughness = THREE.MathUtils.lerp(m.roughness, this.rain ? .28 : .85, Math.min(1, dt * 1.8));
      m.metalness = THREE.MathUtils.lerp(m.metalness, this.rain ? .22 : .05, Math.min(1, dt * 1.8));
    }
    
    for (const m of [this.roadMat, ...this.roadVariants]) { m.roughness = this.rain ? .18 : .85; m.metalness = this.rain ? .45 : .05; }
    this.sea.position.y = -.6 + Math.sin(performance.now() / 900) * .12;
    // Les reflets sont recalculés seulement quand la lumière change nettement
    // (calcul coûteux : toutes les 2 à 4 heures de jeu au lieu d'à chaque demi-heure)
    const key = Math.floor(this.time / (LOW ? 4 : 2)) + (this.rain ? 'r' : '');
    if (key !== this.envKey) {
      this.envKey = key;
      const old = this.env;
      this.env = this.pmrem.fromScene(this.envScene, .02);
      this.scene.environment = this.env.texture; old?.dispose();
    }
  }
}
