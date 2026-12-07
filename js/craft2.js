// Engins supplémentaires : hélicoptère, jet-ski, porte-conteneurs
import * as THREE from 'three';

const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .4, metalness: .35, ...o });
const add = (par, geo, m, x = 0, y = 0, z = 0) => { const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); me.castShadow = true; par.add(me); return me; };

export function buildHeli(scene, x, z, ry = 0, color = 0xd62839, trim = 0xf4f5f7) {
  const g = new THREE.Group(), body = std(color), tr = std(trim), dk = std(0x1c2330, { metalness: .2 }), glass = std(0x2a4a66, { metalness: .9, roughness: .05, transparent: true, opacity: .75 });
  add(g, new THREE.SphereGeometry(1.45, 20, 14), body, 0, 1.9, .3).scale.set(.95, .9, 1.55);
  add(g, new THREE.SphereGeometry(1.25, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), glass, 0, 2.05, 1.5).scale.set(.95, .85, 1.05);
  add(g, new THREE.CylinderGeometry(.55, .22, 5.6, 12).rotateX(Math.PI / 2), body, 0, 2.2, -3.6);
  add(g, new THREE.BoxGeometry(.14, 1.7, 1.3), tr, 0, 2.95, -6.2).rotation.x = .25; add(g, new THREE.BoxGeometry(2.4, .12, .9), tr, 0, 2.3, -5.9);
  add(g, new THREE.CylinderGeometry(.3, .45, .9, 10), dk, 0, 3.55, -.2);
  for (const s of [-1, 1]) { add(g, new THREE.CylinderGeometry(.06, .06, 4.2, 8).rotateX(Math.PI / 2), dk, s * 1.15, .35, .4); for (const zz of [-.7, 1.4]) add(g, new THREE.BoxGeometry(.08, 1.15, .08), dk, s * 1.0, .9, zz).rotation.z = s * .22; add(g, new THREE.BoxGeometry(.1, .5, 1.6), tr, s * 1.45, 1.9, .6); }
  const rotor = new THREE.Group(); rotor.position.set(0, 4.05, -.2); g.add(rotor);
  for (let k = 0; k < 4; k++) { const bl = add(rotor, new THREE.BoxGeometry(.32, .06, 4.8), dk, 0, 0, 2.4); bl.position.set(Math.sin(k * Math.PI / 2) * 2.4, 0, Math.cos(k * Math.PI / 2) * 2.4); bl.rotation.y = k * Math.PI / 2; }
  const trotor = new THREE.Group(); trotor.position.set(.35, 2.95, -6.3); g.add(trotor);
  for (let k = 0; k < 2; k++) { const bl = add(trotor, new THREE.BoxGeometry(.06, 1.7, .22), dk); bl.rotation.x = k * Math.PI / 2; }
  g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
  return { kind: 'heli', g, rotors: [rotor, trotor], x, z, hd: ry, speed: 0, alt: 0, vy: 0, home: { x, z, hd: ry }, r: 9, spin: 0 };
}

export function buildJetski(scene, x, z, ry = 0, color = 0xff6b00) {
  const g = new THREE.Group(), body = std(color), wh = std(0xf4f5f7), dk = std(0x1c2330), glass = std(0x2a4a66, { transparent: true, opacity: .7, metalness: .9, roughness: .05 });
  add(g, new THREE.BoxGeometry(1.15, .55, 3.0), body, 0, .15, 0); add(g, new THREE.ConeGeometry(.58, 1.7, 4).rotateX(Math.PI / 2).rotateZ(Math.PI / 4), body, 0, .15, 2.3).scale.set(1, .5, 1);
  add(g, new THREE.BoxGeometry(1.2, .3, 1.6), wh, 0, .5, -.5); add(g, new THREE.BoxGeometry(.5, .25, 1.2), dk, 0, .75, -.7);
  add(g, new THREE.BoxGeometry(.8, .42, .9), wh, 0, .62, .9); add(g, new THREE.BoxGeometry(.7, .4, .06), glass, 0, 1.0, 1.15).rotation.x = -.5;
  add(g, new THREE.CylinderGeometry(.04, .04, .9, 8).rotateZ(Math.PI / 2), dk, 0, 1.0, .7); add(g, new THREE.BoxGeometry(.5, .2, .5), dk, 0, .3, -1.7);
  g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
  return { kind: 'jetski', g, x, z, hd: ry, speed: 0, alt: 0, vy: 0, home: { x, z, hd: ry }, r: 14 };
}

export function buildShip(scene, x, z, ry = 0) {
  const g = new THREE.Group(), L = 78, hull = std(0x7a1f1f, { roughness: .6 }), under = std(0x1f2937, { roughness: .8 }), deck = std(0x9ca3af, { roughness: .7 }), wh = std(0xf1f5f9);
  add(g, new THREE.BoxGeometry(14, 6.5, L), hull, 0, 1.5, 0); add(g, new THREE.BoxGeometry(14.2, 1.2, L - 1), under, 0, -2, 0);
  add(g, new THREE.CylinderGeometry(0, 9.9, 20, 4).rotateX(Math.PI / 2).rotateZ(Math.PI / 4), hull, 0, 1.5, L / 2 + 8.5).scale.set(.7, .32, 1);
  add(g, new THREE.BoxGeometry(13.6, .4, L - 1), deck, 0, 4.9, 0);
  // Conteneurs : 3 hauteurs, 4 rangées, 18 travées
  const cols = [0xc2410c, 0x1d4ed8, 0x15803d, 0xfacc15, 0xb91c1c, 0x0e7490, 0x7c3aed, 0xe5e7eb], geos = new Map();
  for (let ix = 0; ix < 4; ix++) for (let iz = 0; iz < 14; iz++) for (let ih = 0; ih < 3; ih++) {
    if (Math.sin(ix * 7.1 + iz * 3.3 + ih * 5.7) > .78 && ih > 0) continue;
    const c = cols[Math.abs(Math.floor(Math.sin(ix * 12.9 + iz * 78.2 + ih * 3.1) * 43758)) % cols.length], gm = geos.get(c) || []; geos.set(c, gm);
    gm.push(new THREE.BoxGeometry(2.8, 2.5, 5.4).translate(-5.3 + ix * 3.55, 6.4 + ih * 2.6, 24 - iz * 5.7));
  }
  for (const [c, list] of geos) { const m = new THREE.Mesh(mergeBoxes(list), std(c, { roughness: .6, metalness: .2 })); m.castShadow = true; g.add(m); }
  // Château arrière : passerelle vitrée, cheminée, mât
  add(g, new THREE.BoxGeometry(12.5, 11, 9), wh, 0, 10.5, -L / 2 + 6); add(g, new THREE.BoxGeometry(13, 2.6, 9.6), wh, 0, 17.5, -L / 2 + 6); add(g, new THREE.BoxGeometry(13.2, 1.3, .2), std(0x2a4a66, { metalness: .9, roughness: .05 }), 0, 17.6, -L / 2 + 10.9);
  add(g, new THREE.CylinderGeometry(1.7, 2.1, 6, 14), std(0xc2410c), 0, 21.5, -L / 2 + 3); add(g, new THREE.CylinderGeometry(.08, .08, 8, 6), wh, 0, 23, -L / 2 + 6);
  g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
  return { kind: 'ship', g, x, z, hd: ry, speed: 0, alt: 0, vy: 0, home: { x, z, hd: ry }, r: 64, len: L + 18 };
}

function mergeBoxes(list) {
  let nv = 0, ni = 0; for (const g of list) { nv += g.attributes.position.count; ni += g.index.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), idx = new Uint32Array(ni); let vo = 0, io = 0;
  for (const g of list) { pos.set(g.attributes.position.array, vo * 3); nor.set(g.attributes.normal.array, vo * 3); for (let i = 0; i < g.index.count; i++) idx[io + i] = g.index.array[i] + vo; vo += g.attributes.position.count; io += g.index.count; }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.setIndex(new THREE.BufferAttribute(idx, 1)); return out;
}
