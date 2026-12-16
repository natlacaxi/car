// GTA TALCO v38 — quatre grandes zones urbaines reliées à la ville principale.
import * as THREE from '../vendor/three.module.js';
import { createBatcher } from './batch.js';

export function buildContinents(w, H) {
  const { mat, rnd } = H;
  const landmarks = [];
  // v39 : éléments statiques fusionnés par matériau et par carré de 160 m (voir batch.js)
  const S = createBatcher(w.scene);
  const asphalt = w.roadMat;
  const concrete = mat(0x777b80, { roughness: .94 });
  const sidewalk = mat(0xb8b6ae, { roughness: .96 });
  const grass = mat(0x477b3d, { roughness: 1 });
  const parkGrass = mat(0x60934b, { roughness: 1 });
  const glass = mat(0x31516a, { metalness: .58, roughness: .2 });
  const brick = [0x9b6551, 0xb47d5d, 0x777f8b, 0x9a9b91, 0x536d78].map(c => mat(c, { roughness: .82 }));
  const roof = mat(0x34383d, { roughness: .88 });
  const metal = mat(0x737e88, { metalness: .72, roughness: .36 });
  const colors = [0x315c76, 0x5c6e7c, 0x8c5747, 0x9a8b72, 0x4c756b, 0x6b5b83].map(c => mat(c, { roughness: .82 }));
  const box = (m, x, y, z, sx, sy, sz, shadow = false) => {
    const g = new THREE.BoxGeometry(sx, sy, sz); const o = new THREE.Mesh(g, m);
    o.position.set(x, y, z); o.castShadow = shadow; o.receiveShadow = true; S.add(o); return o;
  };
  const plane = (m, x, z, sx, sz, y = -.035) => {
    const o = new THREE.Mesh(new THREE.PlaneGeometry(sx, sz).rotateX(-Math.PI / 2), m);
    o.position.set(x, y, z); o.receiveShadow = true; S.add(o); return o;
  };
  const addBuilding = (x, z, sx, sz, h, style) => {
    const m = style === 'glass' ? glass : brick[Math.floor(rnd() * brick.length)];
    box(m, x, h / 2 + .2, z, sx, h, sz, true);
    box(roof, x, h + .42, z, sx + .8, .65, sz + .8, true);
    // Couronnes de fenêtres, visibles à distance sans multiplier les appels de rendu.
    const floors = Math.max(2, Math.floor(h / 4.2));
    for (let f = 0; f < floors; f++) {
      const yy = 2.2 + f * 4.1;
      if (yy > h - 1) break;
      for (let side = -1; side <= 1; side++) {
        const wx = Math.max(1.1, sx / 5.5), wz = Math.max(.12, sz / 32);
        box(glass, x + side * sx * .27, yy, z + sz / 2 + .035, wx, 1.65, wz);
        box(glass, x + sx / 2 + .035, yy, z + side * sz * .27, wz, 1.65, Math.max(1.1, sz / 5.5));
      }
    }
    // Toit technique, unités de climatisation et cages d'ascenseur.
    if (h > 18) {
      box(metal, x - sx * .22, h + 1.25, z, sx * .22, 1.2, sz * .24);
      box(metal, x + sx * .2, h + 1.05, z + sz * .18, 2.2, .8, 2.2);
    }
    w.addSolid(x - sx / 2, x + sx / 2, z - sz / 2, z + sz / 2, h + 2);
  };
  const tree = (x, z, scale = 1) => {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.28 * scale, .42 * scale, 3.2 * scale, 7), mat(0x68462e));
    trunk.position.set(x, 1.6 * scale, z); trunk.castShadow = true; S.add(trunk);
    const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(2.15 * scale, 1), mat(0x39733b, { roughness: 1 }));
    crown.position.set(x, 4.15 * scale, z); crown.castShadow = true; S.add(crown);
    w.addSolid(x - .35 * scale, x + .35 * scale, z - .35 * scale, z + .35 * scale, 3.5 * scale);
  };

  const zones = [
    { name: 'District industriel', x: 0, z: -970, kind: 'industry', title: 'Port industriel & usines' },
    { name: 'District universitaire', x: -970, z: 0, kind: 'campus', title: 'Campus & centre culturel' },
    { name: 'District résidentiel', x: 0, z: 970, kind: 'suburb', title: 'Résidences & parcs' },
    { name: 'District aéroportuaire', x: 970, z: 0, kind: 'airport', title: 'Aéroport & zone logistique' },
  ];

  // Routes surélevées traversant l'eau : elles relient chaque continent au centre historique.
  for (const z of zones) {
    const horizontal = z.x !== 0;
    const sign = horizontal ? Math.sign(z.x) : Math.sign(z.z);
    const length = 710;
    const cx = horizontal ? sign * 475 : 0;
    const cz = horizontal ? 0 : sign * 475;
    plane(asphalt, cx, cz, horizontal ? length : 15, horizontal ? 15 : length, .14);
    for (const side of [-1, 1]) {
      for (let p = 300; p < 700; p += 55) {
        const px = horizontal ? sign * p : side * 8.3;
        const pz = horizontal ? side * 8.3 : sign * p;
        box(metal, px, 2.4, pz, horizontal ? 1 : .45, 4.8, horizontal ? .45 : 1);
      }
      for (let p = 340; p < 690; p += 70) {
        const px = horizontal ? sign * p : side * 8.3;
        const pz = horizontal ? side * 8.3 : sign * p;
        box(metal, px, 1.1, pz, horizontal ? 1.2 : .22, 1.1, horizontal ? .22 : 1.2);
      }
    }
    // Piles de pont et balisage lumineux.
    for (let p = 330; p < 700; p += 90) {
      const px = horizontal ? sign * p : 0, pz = horizontal ? 0 : sign * p;
      const pile = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 2.2, 8, 8), concrete);
      pile.position.set(px, -4, pz); S.add(pile);
    }
  }

  for (const zone of zones) {
    const { x: ox, z: oz, kind } = zone;
    const size = 520;
    plane(concrete, ox, oz, size, size, -.12);
    // Quadrillage routier local : avenues périphériques + rues secondaires.
    for (let i = -3; i <= 3; i++) {
      const p = i * 72;
      plane(asphalt, ox + p, oz, 13, size, .025);
      plane(asphalt, ox, oz + p, size, 13, .025);
      for (const s of [-1, 1]) {
        box(sidewalk, ox + p + s * 8.1, .12, oz, 2.8, .24, size);
        box(sidewalk, ox, .12, oz + p + s * 8.1, size, .24, 2.8);
      }
    }
    // 6 x 6 îlots, avec variations architecturales selon le district.
    for (let ix = -3; ix < 3; ix++) for (let iz = -3; iz < 3; iz++) {
      const cx = ox + ix * 72 + 36, cz = oz + iz * 72 + 36;
      // v39 : aucun îlot sur les autoroutes existantes, sur la pente du Mont Talco ni sur les pistes de l'aéroport existant
      const onHighway = Math.min(Math.abs(cx - 780), Math.abs(cx + 780), Math.abs(cz + 700)) < 26;
      const onSlope = (w.heightAt ? w.heightAt(cx, cz) : 0) > 4;
      const onAirfield = cx > 806 && cx < 1394 && cz > 68 && cz < 297;
      if (onHighway || onSlope || onAirfield) continue;
      const parkBlock = kind === 'suburb' && (ix === 0 || iz === 0) && (ix + iz) % 2 === 0;
      if (parkBlock) {
        plane(parkGrass, cx, cz, 49, 49, .035);
        for (let t = 0; t < 9; t++) tree(cx + (rnd() - .5) * 40, cz + (rnd() - .5) * 40, .75 + rnd() * .45);
        box(concrete, cx, .16, cz, 9, .3, 9);
        continue;
      }
      if (kind === 'industry') {
        const sx = 34 + rnd() * 12, sz = 30 + rnd() * 14, h = 9 + rnd() * 10;
        addBuilding(cx, cz, sx, sz, h, 'industrial');
        for (let q = 0; q < 3; q++) {
          box(metal, cx + (q - 1) * 9, h + 2.2, cz - sz * .2, 1.5, 4.4, 1.5, true);
          box(metal, cx + (q - 1) * 9, h + 4.5, cz - sz * .2, 2.5, .45, 2.5);
        }
        for (let c = 0; c < 4; c++) box(colors[c], cx - 16 + c * 10, 1.5, cz + 24, 8, 3, 6, true);
      } else if (kind === 'campus') {
        addBuilding(cx, cz, 28 + rnd() * 12, 24 + rnd() * 12, 12 + rnd() * 20, 'glass');
        box(colors[2], cx, 1.2, cz + 25, 16, 2.4, 3, true);
        for (let t = 0; t < 4; t++) tree(cx - 19 + t * 12, cz - 24, .8);
      } else if (kind === 'airport') {
        addBuilding(cx, cz, 38 + rnd() * 10, 26 + rnd() * 10, 8 + rnd() * 12, 'glass');
        if ((ix + iz) % 2 === 0) {
          box(metal, cx, 7, cz, 2, 14, 2, true);
          box(metal, cx, 14.2, cz, 12, .5, 12);
        }
      } else {
        const split = rnd() < .55 ? 2 : 1;
        for (let a = 0; a < split; a++) for (let b = 0; b < split; b++) {
          const bw = 43 / split - 3;
          addBuilding(cx - 21.5 + (a + .5) * 43 / split, cz - 21.5 + (b + .5) * 43 / split,
            bw, bw, 7 + rnd() * 13, 'residential');
        }
        for (const side of [-1, 1]) tree(cx + side * 24, cz + 24, .75);
      }
    }
    // Signalétique monumentale du district.
    const signMat = mat(kind === 'industry' ? 0xe59a38 : kind === 'campus' ? 0x54a7d8 : kind === 'airport' ? 0x57b8a5 : 0x78a85d, { emissive: kind === 'airport' ? 0x123322 : 0x101010, roughness: .45 });
    // v39 : arguments dans le bon ordre (position puis taille) ; sinon le panneau devenait une dalle géante
    const signZ = oz + (kind === 'industry' ? 244 : -244);   // côté ville pour l'industriel (le nord est dans la montagne)
    box(signMat, ox, 13, signZ, 38, 2.4, 1.2, true);
    for (const s of [-17, 17]) box(metal, ox + s, 6, signZ, .8, 12, .8);
    landmarks.push({ name: zone.title, x: ox, z: oz });
  }
  S.flush();
  return { landmarks, zones };
}
