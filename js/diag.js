// Outil de diagnostic interne : teste le moteur, le monde, les véhicules, la carte, les missions et la radio
import { VERSION } from './version.js';
import { LEVELS } from './missions.js';

const KNOWN_STEPS = new Set(['catch', 'collect', 'enter', 'escape', 'follow', 'goto', 'hold', 'kill', 'race', 'steal', 'survive']);
export const errLog = [];
addEventListener('error', e => errLog.push(`${e.message} (${(e.filename || '').split('/').pop()}:${e.lineno})`));
addEventListener('unhandledrejection', e => errLog.push('promesse : ' + (e.reason?.message || e.reason)));

const wait = ms => new Promise(r => setTimeout(r, ms));
const probeAudio = url => new Promise(res => {
  const a = new Audio(); let done = false; const end = (ok, why) => { if (!done) { done = true; a.src = ''; res([ok, why]); } };
  a.preload = 'auto'; a.addEventListener('canplay', () => end(true, 'lisible')); a.addEventListener('error', () => end(false, 'introuvable ou illisible')); setTimeout(() => end(false, 'trop lent (>7 s)'), 7000); a.src = url;
});

export async function runDiagnostic(c, onRow) {
  const rows = [], add = (group, name, ok, detail = '') => { const r = { group, name, ok, detail }; rows.push(r); onRow?.(r); };
  const t = async (group, name, fn) => { try { const r = await fn(); if (r === true || r === undefined) add(group, name, true); else if (r === false) add(group, name, false); else if (Array.isArray(r)) add(group, name, r[0], r[1]); else add(group, name, true, String(r)); } catch (e) { add(group, name, false, 'erreur : ' + (e.message || e)); } };
  const { world, renderer, G, v15, walkers, traffic, police, player, scene, save } = c, fin = (...v) => v.every(Number.isFinite);

  await t('Général', 'Version', () => `v${VERSION}`);
  await t('Général', 'Erreurs JavaScript enregistrées', () => [errLog.length === 0, errLog.length ? errLog.slice(-4).join(' | ') : 'aucune']);
  await t('Général', 'Boucle de jeu vivante', async () => { const a = G.clockTick; await wait(400); return [G.clockTick !== a, G.clockTick !== a ? 'oui' : 'figée']; });
  await t('Général', 'Sauvegarde (stockage local)', () => { localStorage.setItem('talco-diag', '1'); const ok = localStorage.getItem('talco-diag') === '1'; localStorage.removeItem('talco-diag'); return [ok, ok ? 'ok' : 'indisponible']; });
  await t('Général', 'Argent / sauvegarde cohérents', () => [Number.isFinite(save.money) && Array.isArray(save.cars), `${save.money} $, ${save.cars.length} voiture(s)`]);

  await t('Graphismes', 'Contexte WebGL', () => { const gl = renderer.getContext(); return [!!gl && !gl.isContextLost(), gl.getParameter(gl.VERSION)]; });
  await t('Graphismes', 'Images par seconde', async () => { let n = 0, t0 = performance.now(); await new Promise(r => { const f = () => { n++; performance.now() - t0 < 1000 ? requestAnimationFrame(f) : r(); }; requestAnimationFrame(f); }); return [n >= 12, `${n} i/s`]; });
  await t('Graphismes', 'Appels de rendu / triangles', () => { const i = renderer.info; return [i.render.calls < 2500, `${i.render.calls} appels, ${(i.render.triangles / 1000).toFixed(0)} k triangles, ${i.memory.geometries} géométries, ${i.memory.textures} textures`]; });
  await t('Graphismes', 'Ombres / environnement', () => [!!scene.environment, `ombres ${renderer.shadowMap.enabled ? 'actives' : 'coupées (mode fluide)'}`]);

  await t('Monde', 'Quartiers de la ville', () => [world.blocks.length > 40, `${world.blocks.length} îlots`]);
  await t('Monde', 'Réseau routier de campagne', () => { const r = world.countryRoads; return [r.length > 100 && r.every(s => fin(...s.slice(0, 4))), `${r.length} tronçons, tous valides`]; });
  await t('Monde', 'Hôpital, commissariat, mairie', () => [(world.civic || []).length === 3, (world.civic || []).map(x => x.name).join(', ')]);
  await t('Monde', 'Parkings à étages (hauteurs rez / 1er / toit)', () => { const g = world.garages?.[0]; if (!g) return [false, 'absent']; const p = g.pos, h = [0, 5.5, 11].map(y => g.heightAt(p.x, p.z - 19, y)); return [h[0] === 0 && h[1] === 5.5 && h[2] === 11, h.join(' / ')]; });
  await t('Monde', 'Maisons visitables', () => [(world.houses || []).length === 20, `${(world.houses || []).length} maisons`]);
  await t('Monde', 'Dépôt de bus et camions', () => [!!world.depot, world.depot ? 'présent' : 'absent']);
  await t('Monde', 'Collisions (aucune valeur invalide)', () => { const p = { x: 3, z: 3, y: 0 }; world.collide(p, 1); return fin(p.x, p.z); });
  await t('Monde', 'Mobilier cassable', () => { const P = world.props; const n = ['trees', 'palms', 'poles'].map(k => P[k].list.length); return [n.every(v => v > 20), `arbres ${n[0]}, palmiers ${n[1]}, lampadaires ${n[2]}`]; });
  await t('Monde', 'Casser puis restaurer un arbre', () => { const p = world.props.trees; const far = world.propsNear(0, 0, 400).find(q => q[0] === 'trees'); if (!far) return [false, 'aucun arbre']; world.breakProp('trees', far[1], 1, 0); const broken = p.broken.has(far[1]); world.debris.forEach(d => d.t = 101); world.updateDebris(0); return [broken && !p.broken.has(far[1]), 'cassé puis remis']; });
  await t('Monde', 'Lacs, montagne, rails', () => [world.lakes.length > 0 && !!world.mountain && world.rails.length > 0, `${world.lakes.length} lacs, ${world.rails.length} voies`]);

  await t('Entités', 'Passants (dont personnel)', () => [walkers.length > 40 && walkers.every(w => fin(w.x, w.z)), `${walkers.length} passants`]);
  await t('Entités', 'Trafic et police', () => [traffic.length > 0 && traffic.every(v => fin(v.x, v.z)), `${traffic.length} voitures, ${police.length} policiers`]);
  await t('Entités', 'Véhicules garés (police, ambulances, parkings)', () => { const t2 = {}; v15.parked.forEach(v => t2[v.type] = (t2[v.type] || 0) + 1); return [v15.parked.length > 20, Object.entries(t2).map(([k, n]) => `${k} ${n}`).join(', ')]; });
  await t('Entités', 'Avions, hélicoptères, bateaux, jet-skis, porte-conteneurs', () => { const n = {}; v15.crafts.forEach(x => n[x.kind] = (n[x.kind] || 0) + 1); return [(n.plane || 0) >= 3 && (n.heli || 0) >= 3 && (n.boat || 0) >= 3 && (n.jetski || 0) >= 4 && (n.ship || 0) >= 1, Object.entries(n).map(([k, v]) => `${k} ${v}`).join(', ')]; });
  await t('Monde', 'Grand aéroport (terminal, 2e piste, héliport)', () => [!!world.airport && world.airHit(1100, 440, 7, 3) !== null && world.airHit(1100, 440, 7, 60) === null, 'collisions aériennes ok']);
  await t('Monde', 'Feux et lampadaires cassables', () => [world.props.signals?.list.length > 20 && world.props.poles.list.length > 20, `${world.props.signals?.list.length} feux, ${world.props.poles.list.length} lampadaires`]);
  await t('Jeu', 'Natation (eau à la plage)', () => [typeof v15.afterWalk === 'function' && world.collide({ x: 0, z: 440, y: 0, canSwim: true }, .5) === null, 'prêt']);
  await t('Hors ligne', 'Service worker actif', async () => { const r = await navigator.serviceWorker?.getRegistration(); return [!!r, r ? (r.active ? 'actif' : 'en cours d’installation') : 'indisponible (ouvre le jeu via https)']; });
  await t('Hors ligne', 'Musiques téléchargées dans le cache', async () => { const hits = await Promise.all(c.PLAYLIST.map(([, u]) => caches.match(u))); const n = hits.filter(Boolean).length; return [n === c.PLAYLIST.length, `${n}/${c.PLAYLIST.length} en cache`]; });
  await t('Entités', 'Modèles de véhicules (bus, camion, moto, ambulance)', () => { const M = c.MODELS; return [['bus', 'camion', 'moto', 'ambulance', 'police', 'taxi'].every(k => M[k]), Object.keys(M).length + ' modèles']; });
  await t('Joueur', 'Position et santé valides', () => [fin(player.x, player.z, player.y) && G.hp > 0, `${player.x.toFixed(0)}, ${player.z.toFixed(0)} · ${Math.round(G.hp)} pv`]);

  await t('Jeu', 'Caméra libre 360°', () => [fin(v15.yaw, v15.pitch, v15.zoom), `lacet ${v15.yaw.toFixed(2)}, zoom ×${v15.zoom.toFixed(2)}`]);
  await t('Jeu', 'Mort / réveil à l’hôpital (fonctions)', () => [typeof v15.knockout === 'function' && typeof v15.lifeTick === 'function' && !!world.civic.find(x => x.kind === 'hopital')?.spawn, 'prêt']);
  await t('Jeu', 'Onde de choc des bombes', () => typeof v15.shockwave === 'function');
  await t('Jeu', 'Conducteurs furieux', () => typeof v15.rage === 'function');
  await t('Jeu', 'Services (police, ambulance, taxi)', () => typeof v15.update === 'function' && typeof v15.reset === 'function');
  await t('Jeu', 'Grande carte : ouvrir, zoomer, fermer', async () => { const was = G.bigMap; c.openBigMap(true); await wait(120); const open = G.bigMap && document.body.classList.contains('mapOpen'); c.openBigMap(false); await wait(60); const ok = open && !G.bigMap; if (was) c.openBigMap(true); return [ok, ok ? 'ok' : 'échec']; });

  const lines = LEVELS.map((L, i) => { const bad = []; if (!L.nom) bad.push('nom'); if (!L.steps?.length) bad.push('étapes'); for (const s of L.steps || []) if (!KNOWN_STEPS.has(s.type)) bad.push('type ' + s.type); return bad.length ? `${i + 1}. ${L.nom}: ${bad.join(', ')}` : null; }).filter(Boolean);
  await t('Missions', `${LEVELS.length} missions valides`, () => [lines.length === 0, lines.length ? lines.join(' | ') : 'toutes cohérentes']);

  for (const [i, [name, url]] of c.PLAYLIST.entries()) await t('Radio', `Titre ${i + 1} : ${name}`, async () => probeAudio(url));
  await t('Radio', 'Lecteur audio du jeu', () => [!!c.carTrack && c.carTrack.src.includes('.m4a'), c.carTrack.src.split('/').pop()]);
  await t('Audio', 'Moteur de sons', () => [!!c.sound, c.sound.ctx ? 'actif' : 'en attente d’un premier geste']);
  return rows;
}

export function showDiag(c) {
  document.getElementById('diag')?.remove();
  const box = document.createElement('div'); box.id = 'diag';
  box.innerHTML = `<div class="dg"><div class="dh"><b>🩺 Diagnostic · v${VERSION}</b><span id="dsum">Test en cours…</span><button id="dcopy">Copier</button><button id="dclose">✕</button></div><div id="drows"></div></div>`;
  document.body.appendChild(box);
  const rows = box.querySelector('#drows'); let last = '';
  const close = () => { box.remove(); removeEventListener('keydown', esc, true); }; const esc = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  addEventListener('keydown', esc, true); box.querySelector('#dclose').onclick = close;
  const all = [];
  runDiagnostic(c, r => {
    all.push(r);
    if (r.group !== last) { rows.insertAdjacentHTML('beforeend', `<h4>${r.group}</h4>`); last = r.group; }
    rows.insertAdjacentHTML('beforeend', `<div class="dr ${r.ok ? 'ok' : 'ko'}"><i>${r.ok ? '✅' : '❌'}</i><span>${r.name}</span><em>${r.detail || ''}</em></div>`);
    const bad = all.filter(x => !x.ok).length; box.querySelector('#dsum').textContent = `${all.length - bad} ✅  ${bad} ❌`;
  }).then(() => { box.querySelector('#dsum').textContent += ' · terminé'; });
  box.querySelector('#dcopy').onclick = () => { const txt = `Diagnostic v${VERSION}\n` + all.map(r => `${r.ok ? 'OK ' : 'KO '} [${r.group}] ${r.name} — ${r.detail || ''}`).join('\n'); navigator.clipboard?.writeText(txt).then(() => box.querySelector('#dcopy').textContent = 'Copié ✓'); };
  window.__diag = all;
}

// Codes secrets (non documentés). Les touches du code ne déclenchent pas les actions du jeu.
export function armDiag(c) {
  const CODES = { 'Enter,d,g,Enter': () => showDiag(c), 'Enter,p,l,Enter': () => c.toggleCheat('police'), 'Enter,m,t,Enter': () => c.toggleCheat('god') };
  let seq = [], t0 = 0;
  addEventListener('keydown', e => {
    if (e.repeat) return; const now = performance.now(); if (now - t0 > 4000) seq = []; t0 = now;
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key, next = [...seq, key].join(',');
    if (CODES[next]) { seq = []; e.stopImmediatePropagation(); e.preventDefault(); CODES[next](); return; }
    if (seq.length && Object.keys(CODES).some(k => k.startsWith(next))) { seq.push(key); e.stopImmediatePropagation(); e.preventDefault(); return; }
    seq = key === 'Enter' ? ['Enter'] : [];
  }, true);
}
