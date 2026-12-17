// Textures PBR en fichiers (assets/textures) : albédo + normales + ORM (AO / rugosité / métal).
// Le jeu démarre avec les textures de secours déjà dessinées, puis chaque matière s'améliore dès que ses images sont chargées :
// jamais d'écran bloqué, jamais de chemin cassé (si une image manque, la matière garde son aspect d'origine).
import * as THREE from '../vendor/three.module.js';
import { LOW, TABLET, ULTRA } from './quality.js';

// 2k sur ordinateur, 1k sur tablette, 512 sur téléphone
// Version « hors ligne / fichier local » : les textures 512 sont embarquées dans dist/textures512.js (window.TALCO_TEX)
const EMBED = typeof window !== 'undefined' && window.TALCO_TEX;
export const TIER = EMBED ? '512' : LOW ? '512' : (ULTRA || !TABLET) ? '2k' : '1k';
const ORM_TIER = TIER === '2k' ? '1k' : TIER;      // AO / rugosité : une taille de moins (basses fréquences)
const loader = new THREE.TextureLoader();
let aniso = 16;
export const setAnisotropy = v => { aniso = v; };

function load(file, srgb, like) {
  return new Promise(resolve => {
    loader.load((EMBED && EMBED[file]) || `assets/textures/${file}`, t => {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.anisotropy = aniso; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
      if (like) { t.repeat.copy(like.repeat); t.offset.copy(like.offset); }
      resolve(t);
    }, undefined, () => resolve(null));
  });
}

/** Applique une matière PBR (set = « asphalt », « paving »…) à un MeshStandardMaterial existant. */
export async function applyPBR(material, set, { repeat, albedo = true, normal = 1, detail = false, rough = 1, metal = null, orm = true } = {}) {
  if (!material) return;
  const like = { repeat: new THREE.Vector2(...(repeat ? [repeat, repeat] : [material.map?.repeat.x ?? 1, material.map?.repeat.y ?? 1])), offset: new THREE.Vector2() };
  const [a, n, o] = await Promise.all([
    albedo ? load(`${set}_albedo_${TIER}.jpg`, true, like) : null,
    normal ? load(`${set}_normal_${TIER}.jpg`, false, like) : null,
    orm ? load(`${set}_orm_${ORM_TIER}.jpg`, false, like) : null,
  ]);
  if (a) { material.map = a; }
  if (n) { material.normalMap = n; material.normalScale.set(normal, normal); }
  if (o) {
    material.aoMap = o; material.aoMapIntensity = 1;
    material.roughnessMap = o; material.roughness = rough;
    if (metal !== null) { material.metalnessMap = o; material.metalness = metal; }
  }
  material.needsUpdate = true;
}

/** Façades : relief (briques, fenêtres en retrait, joints), verre brillant et salissures ; la couleur de teinte est conservée. */
export async function applyFacadePBR(material, style) {
  const like = { repeat: material.map.repeat.clone(), offset: material.map.offset.clone() };
  const name = `facade_${style}`;
  const ft = TIER === '2k' ? '1k' : TIER;       // les façades sont cuites en 1k (cellules de fenêtres de 128 px)
  const [n, o] = await Promise.all([load(`${name}_normal_${ft}.jpg`, false, like), load(`${name}_orm_${ft}.jpg`, false, like)]);
  if (n) { material.normalMap = n; material.normalScale.set(1, 1); }
  if (o) {
    material.aoMap = o; material.roughnessMap = o; material.metalnessMap = o;
    material.roughness = 1; material.metalness = style === 'verre' ? .85 : .12;
  }
  material.needsUpdate = true;
}

/** Mer : normales d'eau animées (deux couches qui glissent en sens contraires). */
export async function applyWater(material, tile = 60) {
  const t = await load(`water_normal_${LOW ? '512' : '1k'}.jpg`, false, { repeat: new THREE.Vector2(tile, tile), offset: new THREE.Vector2() });
  if (!t) return null;
  material.normalMap = t; material.normalScale.set(.55, .55); material.needsUpdate = true;
  return t;
}

export async function loadFoliage() {
  const [a, n] = await Promise.all([load('foliage_rgba_512.png', true), load('foliage_normal_512.jpg', false)]);
  if (a) a.wrapS = a.wrapT = THREE.ClampToEdgeWrapping;
  if (n) n.wrapS = n.wrapT = THREE.ClampToEdgeWrapping;
  return { map: a, normalMap: n };
}

/* ---------- v27 : arbres et voitures (textures partagées : une seule copie en mémoire graphique pour tout le jeu) ---------- */
const SMALL = LOW ? '512' : ULTRA ? '2k' : '1k'; // v35 : vrais jeux 2K dédiés aux véhicules et à la végétation                  // écorce, feuillage, peinture, pneus : 1k maximum
const shared = new Map();
function loadShared(file, srgb, rx, ry) {
  const k = `${file}@${rx}x${ry}`;
  if (!shared.has(k)) shared.set(k, load(file, srgb, { repeat: new THREE.Vector2(rx, ry), offset: new THREE.Vector2() }));
  return shared.get(k);
}

/** Ajoute des textures à une matière existante (une seule fois par matière). La couleur d'origine reste la teinte de base. */
async function applyShared(material, set, { repeat = [1, 1], normal = 1, ao = 0, rough = null, metal = null } = {}) {
  if (!material || material.userData.tex27) return;
  material.userData.tex27 = set;
  const [a, n, o] = await Promise.all([
    loadShared(`${set}_albedo_${SMALL}.jpg`, true, repeat[0], repeat[1]),
    normal ? loadShared(`${set}_normal_${SMALL}.jpg`, false, repeat[0], repeat[1]) : null,
    ao || rough !== null || metal !== null ? loadShared(`${set}_orm_${SMALL}.jpg`, false, repeat[0], repeat[1]) : null,
  ]);
  if (a) material.map = a;
  if (n && material.normalScale) { material.normalMap = n; material.normalScale.set(normal, normal); }
  if (o) {
    if (ao) { material.aoMap = o; material.aoMapIntensity = ao; }
    if (rough !== null) { material.roughnessMap = o; material.roughness = Math.min(1, material.roughness * rough); }
    if (metal !== null) { material.metalnessMap = o; material.metalness = Math.min(1, material.metalness * metal); }
  }
  if (set === 'carpaint') {
    // Reflets plus francs sur les carrosseries, sans transformer la peinture en miroir.
    material.metalness = Math.max(material.metalness || 0, .58);
    material.roughness = Math.min(material.roughness ?? .5, ULTRA ? .24 : .32);
    material.envMapIntensity = ULTRA ? 1.45 : 1.15;
  }
  material.needsUpdate = true;
}

export const applyBark = m => applyShared(m, 'bark', { repeat: [2, 3], normal: 1.1, ao: .8 });                 // troncs
export const applyLeaves = m => applyShared(m, 'leaves', { repeat: [3, 3], normal: .8 });                       // couronnes, aiguilles, palmes
export const applyCarPaint = m => applyShared(m, 'carpaint', { repeat: [3, 3], normal: .22, rough: 1.7 });      // carrosserie métallisée
export const applyTire = m => applyShared(m, 'tire', { repeat: [4, 1], normal: 1, ao: .7 });
export const applyCloth = m => SMALL === '2k' ? applyShared(m, 'fabric', { repeat: [2, 2], normal: .42, ao: .45, rough: 1.05 }) : undefined;   // textures « fabric » : 2k uniquement                     // pneus (sculptures)
