// v39 — fusion des objets statiques par matériau et par carré de terrain.
// Rendu identique, mais quelques centaines d'appels de dessin au lieu de plusieurs milliers.
import * as THREE from '../vendor/three.module.js';
import { mergeGeometries } from '../vendor/addons/utils/BufferGeometryUtils.js';

export function createBatcher(scene, cell = 160) {
  const list = [];
  const direct = o => !o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || Array.isArray(o.material) || !o.visible || o.renderOrder || o.frustumCulled === false || o.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender;
  return {
    add(o) { if (direct(o)) scene.add(o); else list.push(o); return o; },
    flush() {
      const batches = new Map();
      for (const o of list) {
        o.updateMatrix();
        const key = `${o.material.uuid}|${+o.castShadow}${+o.receiveShadow}|${Math.floor(o.position.x / cell)}|${Math.floor(o.position.z / cell)}`;
        let b = batches.get(key);
        if (!b) batches.set(key, b = { material: o.material, cast: o.castShadow, receive: o.receiveShadow, geos: [], src: [] });
        b.geos.push(o.geometry.clone().applyMatrix4(o.matrix)); b.src.push(o);
      }
      for (const b of batches.values()) {
        let geos = b.geos;
        if (new Set(geos.map(g => !!g.index)).size > 1) geos = geos.map(g => g.index ? g.toNonIndexed() : g);
        const merged = geos.length > 1 ? mergeGeometries(geos) : geos[0];
        if (!merged) { b.src.forEach(o => scene.add(o)); continue; }   // repli : on garde les objets d'origine
        const m = new THREE.Mesh(merged, b.material);
        m.castShadow = b.cast; m.receiveShadow = b.receive; scene.add(m);
      }
      list.length = 0;
    }
  };
}
