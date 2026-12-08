// Mobilier urbain V26 : abribus, corbeilles et bornes de protection.
// Les éléments sont ajoutés sur les trottoirs existants : aucune route ni parcelle n'est déplacée.
import * as THREE from '../vendor/three.module.js';

export function buildStreetLife(world) {
  const scene = world.scene;
  const metal = new THREE.MeshStandardMaterial({ color: 0x303943, metalness: .72, roughness: .34 });
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0x9bc7d8, metalness: .12, roughness: .16, transparent: true,
    opacity: .34, transmission: .12, thickness: .08
  });
  const roof = new THREE.MeshStandardMaterial({ color: 0x263c50, metalness: .48, roughness: .38 });
  const seat = new THREE.MeshStandardMaterial({ color: 0x247b78, roughness: .72 });
  const binBody = new THREE.MeshStandardMaterial({ color: 0x276b60, metalness: .28, roughness: .62 });
  const accent = new THREE.MeshStandardMaterial({ color: 0xf0b83c, metalness: .2, roughness: .5 });
  const white = new THREE.MeshStandardMaterial({ color: 0xe9edf0, roughness: .75 });

  const add = (geo, mat, x, y, z, parent = scene) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };

  // Abribus compacts, installés sur les trottoirs de quatre axes déjà existants.
  const shelters = [
    { x: -96, z: -30, rz: 0 },
    { x: 96, z: 94, rz: Math.PI / 2 },
    { x: 160, z: -94, rz: Math.PI / 2 },
    { x: -224, z: 158, rz: 0 }
  ];
  for (const p of shelters) {
    const group = new THREE.Group();
    group.position.set(p.x, .2, p.z);
    group.rotation.y = p.rz;
    scene.add(group);

    // Dalle, poteaux, toiture et panneaux vitrés.
    add(new THREE.BoxGeometry(5.8, .14, 2.25), white, 0, .07, 0, group);
    for (const x of [-2.65, 2.65]) {
      add(new THREE.BoxGeometry(.12, 2.35, .12), metal, x, 1.24, -.88, group);
      add(new THREE.BoxGeometry(.12, 2.35, .12), metal, x, 1.24, .88, group);
    }
    add(new THREE.BoxGeometry(5.5, .12, .12), metal, 0, 2.35, -.88, group);
    add(new THREE.BoxGeometry(5.5, .12, .12), metal, 0, 2.35, .88, group);
    add(new THREE.BoxGeometry(5.9, .18, 2.5), roof, 0, 2.52, 0, group);
    add(new THREE.BoxGeometry(5.15, 1.75, .045), glass, 0, 1.28, -.86, group);
    add(new THREE.BoxGeometry(.045, 1.75, 1.65), glass, -2.58, 1.28, 0, group);
    add(new THREE.BoxGeometry(.045, 1.75, 1.65), glass, 2.58, 1.28, 0, group);
    add(new THREE.BoxGeometry(3.2, .12, .48), seat, 0, .62, .35, group);
    add(new THREE.BoxGeometry(3.2, .62, .12), seat, 0, .92, .58, group);
    // Panneau d'information stylisé, sans texte dépendant d'une police externe.
    add(new THREE.BoxGeometry(.82, 1.12, .08), metal, -1.95, 1.55, .82, group);
    add(new THREE.BoxGeometry(.62, .72, .025), accent, -1.95, 1.58, .875, group);
    add(new THREE.BoxGeometry(5.2, .035, .035), accent, 0, 2.42, -.91, group);
  }

  // Corbeilles et bornes, placées en bordure des cheminements existants.
  const bins = [
    [-154, -31], [-31, -154], [93, -31], [217, 93],
    [-278, 93], [-93, 217], [31, 31], [279, -31]
  ];
  for (const [x, z] of bins) {
    add(new THREE.CylinderGeometry(.28, .34, .9, 12), binBody, x, .48, z);
    add(new THREE.CylinderGeometry(.36, .36, .09, 12), metal, x, .96, z);
    add(new THREE.BoxGeometry(.22, .08, .025), accent, x, .72, z + .3);
    world.addSolid(x - .32, x + .32, z - .32, z + .32, 1);
  }

  const bollards = [
    [-101, -26], [-101, -21], [-101, -16], [101, 90], [101, 95], [101, 100],
    [155, -99], [160, -99], [165, -99], [-229, 153], [-224, 153], [-219, 153]
  ];
  for (const [x, z] of bollards) {
    add(new THREE.CylinderGeometry(.13, .17, .72, 10), metal, x, .38, z);
    add(new THREE.CylinderGeometry(.14, .14, .08, 10), accent, x, .7, z);
    world.addSolid(x - .18, x + .18, z - .18, z + .18, .8);
  }
}
