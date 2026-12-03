// Itinéraire : suit les avenues de la ville, puis ligne droite hors de la ville
import { node, HALF, CELL } from './world.js';

const R = node(HALF), CITY = R + 74;
const inCity = p => Math.abs(p.x) <= CITY && Math.abs(p.z) <= CITY;
const clampI = v => Math.max(-HALF, Math.min(HALF, Math.round(v / CELL)));

// Renvoie le chemin du point p jusqu'au nœud de la grille le plus proche (et ce nœud)
function toGrid(p) {
  if (inCity(p)) {
    const i = clampI(p.x), k = clampI(p.z), nx = node(i), nz = node(k), q = Math.abs(p.x - nx) < Math.abs(p.z - nz) ? { x: nx, z: p.z } : { x: p.x, z: nz };
    return { pts: [q], i, k };
  }
  const e = { x: Math.max(-CITY + 8, Math.min(CITY - 8, p.x)), z: Math.max(-CITY + 8, Math.min(CITY - 8, p.z)) }, i = clampI(e.x), k = clampI(e.z);
  return { pts: [e, { x: node(i), z: node(k) }], i, k };
}

export function planRoute(a, b) {
  const A = toGrid(a), B = toGrid(b), pts = [{ x: a.x, z: a.z }, ...A.pts, { x: node(A.i), z: node(A.k) }, { x: node(B.i), z: node(A.k) }, { x: node(B.i), z: node(B.k) }, ...[...B.pts].reverse(), { x: b.x, z: b.z }];
  const out = [];
  for (const p of pts) { const l = out[out.length - 1]; if (!l || Math.hypot(l.x - p.x, l.z - p.z) > 1) out.push(p); }
  return out;
}

export function routeLength(r) { let s = 0; for (let i = 1; i < r.length; i++) s += Math.hypot(r[i].x - r[i - 1].x, r[i].z - r[i - 1].z); return s; }
