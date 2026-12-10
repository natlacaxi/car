// Quartier des loisirs (à l'est, route plein est) : concession, armurerie, club de pole dance
import * as THREE from '../vendor/three.module.js';
import { Car, MODELS, Person } from './entities.js';

export function createVenues({ scene, world, save, persist, toast, sound, G, getPlayer, giveCar }) {
  const spots = [], live = [], M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .7, ...o });
  const glass = M(0x9ed0e6, { transparent: true, opacity: .3, roughness: .1, metalness: .3, depthWrite: false }), light = new THREE.MeshBasicMaterial({ color: 0xfff3d6 });
  const box = (m, sx, sy, sz, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; scene.add(o); return o; };
  const solid = (x0, x1, z0, z1, h = 8) => world.addSolid(x0, x1, z0, z1, h);
  const tex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const sign = (text, color, x, y, z, ry, w = 14) => {
    const t = tex(512, 128, (g, W, H) => { g.fillStyle = '#120f1f'; g.fillRect(0, 0, W, H); g.font = 'bold 62px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color; g.shadowColor = color; g.shadowBlur = 20; g.fillText(text, W / 2, H / 2); });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 4), new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 1.2 })); m.position.set(x, y, z); m.rotation.y = ry; scene.add(m);
  };
  const label = (text, x, y, z) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex(256, 64, (g, W, H) => { g.fillStyle = '#000b'; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; g.font = 'bold 26px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, W / 2, H / 2); }), depthTest: false }));
    s.scale.set(5, 1.25, 1); s.position.set(x, y, z); scene.add(s); return s;
  };
  // Coque : s = +1 porte au sud, -1 porte au nord (côté route)
  function shell(cx, cz, w, d, h, wallMat, s, door = 12) {
    const hw = w / 2, hd = d / 2;
    box(wallMat, w, h, 1, cx, h / 2, cz - s * hd); solid(cx - hw, cx + hw, cz - s * hd - .5, cz - s * hd + .5);
    for (const e of [-1, 1]) { box(wallMat, 1, h, d, cx + e * hw, h / 2, cz); solid(cx + e * hw - .5, cx + e * hw + .5, cz - hd, cz + hd); const sw = (w - door) / 2; box(wallMat, sw, h, 1, cx + e * (door / 2 + sw / 2), h / 2, cz + s * hd); solid(cx + e * (door / 2) + (e > 0 ? 0 : -sw), cx + e * (door / 2) + (e > 0 ? sw : 0), cz + s * hd - .5, cz + s * hd + .5); }
    box(wallMat, door, h - 5, 1, cx, 5 + (h - 5) / 2, cz + s * hd);
    box(M(0x2b2e35), w + 2, 1, d + 2, cx, h + .5, cz); box(light, w - 2, .1, d - 2, cx, h - .1, cz);
  }
  const person = (shirt, x, z, cap = 0) => { const p = new Person(scene, shirt); Object.assign(p, { x, z, cap, y: 0 }); p.animate(0, 0); return p; };
  const roadGeo = new THREE.BoxGeometry(366, .05, 14).translate(517, .04, 0); world.roadUV(roadGeo);
  const road = new THREE.Mesh(roadGeo, world.roadMat); road.receiveShadow = true; scene.add(road);
  for (let t = 345; t < 700; t += 8) box(M(0xf2c53d), 3.5, .06, .22, t, .06, 0);

  // ---- Concession ----
  { const cx = 520, cz = -34; shell(cx, cz, 50, 26, 8, glass, 1, 12);
    box(M(0xe9e4d8), 48, .1, 24, cx, .06, cz); sign('TALCO MOTORS', '#38bdf8', cx, 9.4, cz + 13.7, 0, 18);
    world.landmarks?.push({ name: 'Concession', x: cx, z: cz });
    const list = ['pickup', 'suv', 'sport', 'muscle', 'bolide', 'gt'].filter(id => MODELS[id]);
    const pos = [[-18, -6], [-6, -6], [6, -6], [18, -6], [-17, 4], [17, 4]];
    list.forEach((id, i) => {
      const [dx, dz] = pos[i], x = cx + dx, z = cz + dz, m = MODELS[id];
      box(M(0xd9d4c7), 6, .4, 8, x, .2, z); const car = new Car(scene, id, x, z, 0); car.y = .4; car.sync(0); solid(x - 1.6, x + 1.6, z - 3, z + 3, 2.5);
      const tag = label(`${m.nom} · ${m.prix} $`, x, 4, z);
      spots.push({ x, z, r: 4.6, text: () => save.cars.includes(id) ? `Reprendre : ${m.nom}` : `Acheter ${m.nom} (${m.prix} $)`,
        act: () => {
          if (!save.cars.includes(id)) { if (save.money < m.prix) return toast('Pas assez d’argent'); save.money -= m.prix; save.cars.push(id); sound.coin(); toast(`🚗 ${m.nom} achetée !`); }
          save.car = id; persist(); giveCar(id, cx + 12, cz + 27, Math.PI / 2); toast('Ta voiture t’attend devant la concession');
        } });
    }); }

  // ---- Armurerie ----
  { const cx = 520, cz = 34; shell(cx, cz, 36, 22, 7, M(0x4a4f57), -1, 8);
    box(M(0x2b2e35), 35, .1, 21, cx, .06, cz); sign('ARMURERIE', '#ff5d5d', cx, 8.4, cz - 11.7, 0, 14);
    world.landmarks?.push({ name: 'Armurerie', x: cx, z: cz });
    box(M(0x5a3a22), 30, 1.2, 1.4, cx, .6, cz + 5); solid(cx - 15, cx + 15, cz + 4.3, cz + 5.7, 1.3);
    for (let i = 0; i < 6; i++) box(M(0x1b1d22, { metalness: .6 }), 2.4, .2, .3, cx - 12 + i * 4.8, 3 + (i % 2) * .6, cz + 10.2);
    const keeper = person(0x7a2222, cx, cz + 7, 0); live.push(dt => { const p = getPlayer(); keeper.cap = Math.atan2(p.x - keeper.x, p.z - keeper.z); keeper.animate(dt, 0); });
    const items = [
      [-9, '💣 Bombes · 100 $ / unité', 100, () => {
        const raw = window.prompt(`Combien de bombes veux-tu acheter ?\nStock actuel : ${save.bombs ?? 3}\nPrix unitaire : 100 $`, '3');
        if (raw === null) return false;
        const qty = Number(raw.trim());
        if (!Number.isSafeInteger(qty) || qty < 1 || qty > 999) { toast('Quantité invalide (1 à 999).'); return false; }
        const total = qty * 100;
        if (!Number.isSafeInteger(total)) { toast('Montant invalide.'); return false; }
        if (save.money < total) { toast(`Fonds insuffisants : ${total} $ nécessaires.`); return false; }
        if (!window.confirm(`Confirmer l’achat ?\n\n${qty} bombe(s) × 100 $ = ${total} $\nStock après achat : ${(save.bombs ?? 3) + qty}\nSolde après achat : ${save.money - total} $`)) return false;
        save.bombs = (save.bombs ?? 3) + qty;
        save.money -= total;
        return true;
      }, null],
      [0, '🦺 Gilet pare-balles (500 $)', 500, () => { save.vest = true; }, () => save.vest],
      [9, '🔫 Pistolet tuné (700 $)', 700, () => { save.gun2 = true; }, () => save.gun2]];
    for (const [dx, text, price, give, owned] of items) {
      box(M(0x8b929c, { metalness: .6 }), 2.4, 1.1, 1.6, cx + dx, .55, cz - 1.5); solid(cx + dx - 1.2, cx + dx + 1.2, cz - 2.3, cz - .7, 1.2);
      label(text.replace(/ \(.*/, ''), cx + dx, 3, cz - 1.5);
      spots.push({ x: cx + dx, z: cz - 1.5, r: 3.2, text: () => owned?.() ? 'Déjà acheté' : `Acheter ${text}`,
        act: () => {
          if (owned?.()) return toast('Tu l’as déjà');
          // Les bombes gèrent leur quantité et leur total dans leur propre transaction.
          // Ne pas appliquer ensuite le prix forfaitaire de 100 $ une seconde fois.
          if (dx === -9) { if (give() === false) return; persist(); sound.coin(); toast(`💣 Achat enregistré · Stock : ${save.bombs ?? 3}`); return; }
          if (save.money < price) return toast('Pas assez d’argent');
          save.money -= price; give(); persist(); sound.coin(); toast('✅ Acheté !');
        } });
    } }

  // ---- Club de pole dance ----
  { const cx = 620, cz = -34; shell(cx, cz, 46, 28, 8, M(0x241335), 1, 10);
    box(M(0x14101c), 45, .1, 27, cx, .06, cz); sign('VELVET CLUB · POLE DANCE', '#ff4fd8', cx, 9.8, cz + 14.7, 0, 20);
    world.landmarks?.push({ name: 'Club Pole Dance', x: cx, z: cz });
    const tiles = []; for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { const t = box(M(0x222222, { emissive: 0x000000 }), 5, .08, 5, cx - 12 + i * 5.2, .12, cz + 3 + j * 5.2 - 6); tiles.push(t); }
    box(M(0x2a1a3a), 18, .6, 8, cx, .3, cz - 8); const chrome = M(0xdfe4ea, { metalness: 1, roughness: .15 }), dancers = [];
    [-5, 0, 5].forEach((dx, i) => { const px = cx + dx, pz = cz - 8; box(chrome, .14, 5, .14, px, 2.9, pz); const d = person([0xff4fd8, 0x22d3ee, 0xfacc15][i], px, pz + 1, 0); d.y = .6; dancers.push({ d, px, pz, i }); });
    box(M(0x3a2415), 14, 1.2, 1.6, cx - 15, .6, cz + 4); solid(cx - 22, cx - 8, cz + 3.2, cz + 4.8, 1.3);
    const bar = person(0x222244, cx - 15, cz + 1.5, Math.PI);
    spots.push({ x: cx - 15, z: cz + 6, r: 3.5, text: () => 'Boire un verre (20 $) · soigne', act: () => { if (save.money < 20) return toast('Pas assez d’argent'); save.money -= 20; G.hp = 100; persist(); sound.coin(); toast('🍹 Santé rechargée'); } });
    person(0x111111, cx + 8, cz + 12, 0);
    let t = 0; live.push(dt => { t += dt;
      tiles.forEach((m, k) => { m.material.emissive.setHSL(((t * .15 + k * .07) % 1), 1, .4); m.material.emissiveIntensity = Math.sin(t * 4 + k) > 0 ? 1.4 : .2; });
      dancers.forEach(({ d, px, pz, i }) => { const a = t * 1.6 + i * 2; d.x = px + Math.cos(a) * .9; d.z = pz + Math.sin(a) * .9; d.cap = a + Math.PI / 2; d.animate(dt, 2.2); });
      bar.animate(dt, 0); }); }

  const near = () => { const p = getPlayer(); if (p.y > 1 || G.mode !== 'play') return null; return spots.filter(s => Math.hypot(s.x - p.x, s.z - p.z) < s.r).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; };
  return { prompt: () => { const s = near(); return s ? 'E · ' + s.text() : ''; }, use: () => { const s = near(); if (!s) return false; s.act(); return true; }, update: dt => live.forEach(f => f(dt)) };
}
