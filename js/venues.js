// Quartier des loisirs (à l'est, route plein est) : concession, armurerie, club de pole dance, Tasty-Crousty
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


  // ---- Tasty-Crousty : restaurant (commande au comptoir) ----
  const TASTY_MENU = [
    { id: 'burger', emoji: '🍔', nom: 'Tasty Burger', prix: 12, hp: 35, desc: 'Double cheddar, sauce maison' },
    { id: 'crousty', emoji: '🍗', nom: 'Crousty Chicken', prix: 15, hp: 45, desc: 'Poulet extra-croustillant' },
    { id: 'wrap', emoji: '🌯', nom: 'Wrap Crousty', prix: 11, hp: 30, desc: 'Poulet, salade, sauce douce' },
    { id: 'frites', emoji: '🍟', nom: 'Frites dorées', prix: 6, hp: 15, desc: 'Grande portion' },
    { id: 'soda', emoji: '🥤', nom: 'Soda Talco', prix: 4, hp: 8, desc: 'Bien frais' },
    { id: 'glace', emoji: '🍦', nom: 'Glace Tasty', prix: 5, hp: 10, desc: 'Vanille, coulis fraise' },
    { id: 'xl', emoji: '🍱', nom: 'Menu XL Tasty-Crousty', prix: 24, hp: 100, desc: 'Burger + poulet + frites + soda : santé complète' }];
  function openTasty() {
    if (document.getElementById('tasty')) return;
    const cart = {}, el = document.createElement('div'); el.id = 'tasty';
    el.style.cssText = 'position:fixed;inset:0;z-index:70;background:rgba(10,6,24,.75);display:flex;align-items:center;justify-content:center;font-family:system-ui,sans-serif;color:#fff;-webkit-user-select:none;user-select:none';
    const nth = () => (save.tasty || 0) + 1, promo = () => nth() % 5 === 0;
    const total = () => Math.round(TASTY_MENU.reduce((s, m) => s + (cart[m.id] || 0) * m.prix, 0) * (promo() ? .5 : 1));
    const draw = () => {
      el.innerHTML = `<div style="width:min(94vw,460px);max-height:92vh;overflow:auto;background:linear-gradient(#c81e1e,#7f1313);border:3px solid #ffd23f;border-radius:22px;padding:14px;box-shadow:0 10px 40px #000a">
        <div style="text-align:center;font-weight:900;font-size:24px;letter-spacing:.5px;color:#ffd23f;text-shadow:0 2px 0 #7a1010">🍔 TASTY-CROUSTY 🍗</div>
        <div style="text-align:center;font-size:13px;opacity:.9;margin:2px 0 8px">${promo() ? '🎉 Ta ' + nth() + 'e commande : −50 % !' : 'Commande n°' + nth() + ' · −50 % toutes les 5 commandes'} · Solde : ${save.money} $</div>
        ${TASTY_MENU.map(m => `<div style="display:flex;align-items:center;gap:8px;background:#0003;border-radius:14px;padding:8px 10px;margin:6px 0">
          <div style="font-size:30px;width:40px;text-align:center">${m.emoji}</div>
          <div style="flex:1;line-height:1.15"><b>${m.nom}</b><br><span style="font-size:12px;opacity:.85">${m.desc} · +${m.hp} ❤</span></div>
          <div style="font-weight:800;min-width:44px;text-align:right">${m.prix} $</div>
          <button data-a="-" data-i="${m.id}" style="width:38px;height:38px;border-radius:50%;border:0;font-size:22px;font-weight:900;background:#fff;color:#7f1313">−</button>
          <b style="min-width:16px;text-align:center">${cart[m.id] || 0}</b>
          <button data-a="+" data-i="${m.id}" style="width:38px;height:38px;border-radius:50%;border:0;font-size:22px;font-weight:900;background:#ffd23f;color:#7f1313">＋</button></div>`).join('')}
        <div style="display:flex;gap:10px;margin-top:10px">
          <button data-a="close" style="flex:1;height:50px;border-radius:14px;border:0;font-size:16px;font-weight:800;background:#fff3;color:#fff">Fermer</button>
          <button data-a="buy" style="flex:2;height:50px;border-radius:14px;border:0;font-size:17px;font-weight:900;background:#22c55e;color:#06220f">Commander · ${total()} $</button></div></div>`;
    };
    const close = () => { el.remove(); removeEventListener('keydown', onKey, true); };
    const onKey = e => { if (e.key === 'Escape') { e.preventDefault(); close(); } };
    el.addEventListener('pointerdown', e => {
      const b = e.target.closest('button'); if (!b) { if (e.target === el) close(); return; }
      const a = b.dataset.a, i = b.dataset.i;
      if (a === '+') cart[i] = Math.min(9, (cart[i] || 0) + 1);
      else if (a === '-') cart[i] = Math.max(0, (cart[i] || 0) - 1);
      else if (a === 'close') return close();
      else if (a === 'buy') {
        const n = Object.values(cart).reduce((s, v) => s + v, 0), cost = total();
        if (!n) return toast('Ajoute un article à ta commande');
        if (save.money < cost) return toast(`Il te manque ${cost - save.money} $`);
        const gain = TASTY_MENU.reduce((s, m) => s + (cart[m.id] || 0) * m.hp, 0), no = nth();
        save.money -= cost; save.tasty = no; G.hp = Math.min(100, G.hp + gain); persist(); sound.coin();
        toast(`🍔 Commande n°${no} prête ! −${cost} $ · +${Math.min(100, gain)} ❤`); return close();
      }
      draw(); e.preventDefault();
    });
    addEventListener('keydown', onKey, true); draw(); document.body.appendChild(el);
  }
  { const cx = 625, cz = 34, wall = M(0xb91c1c, { roughness: .6 }), cream = M(0xf6e7c1, { roughness: .8 }), gold = M(0xffd23f, { roughness: .4 });
    shell(cx, cz, 48, 26, 8, wall, -1, 12);
    box(cream, 47, .1, 25, cx, .06, cz); box(gold, 49, .6, .6, cx, 8.3, cz - 13.1);
    sign('TASTY-CROUSTY', '#ffd23f', cx, 10.2, cz - 13.7, 0, 22);
    world.landmarks?.push({ name: 'Tasty-Crousty', x: cx, z: cz });
    // façade vitrée, auvent rayé, terrasse
    for (let i = -2; i <= 2; i++) if (i) box(glass, 7, 3.4, .2, cx + i * 9 + (i > 0 ? 2 : -2), 3, cz - 13.2);
    for (let i = 0; i < 12; i++) box(i % 2 ? cream : wall, 4, .3, 3.2, cx - 22 + i * 4, 5.2, cz - 15.2);
    // comptoir, caisse, cuisine
    box(M(0x6b3f1d), 30, 1.2, 1.8, cx, .6, cz + 1.5); solid(cx - 15, cx + 15, cz + .6, cz + 2.4, 1.3);
    box(M(0x222831, { metalness: .5 }), 28, 1, 2.2, cx, .5, cz + 9); box(M(0x9aa3ad, { metalness: .9, roughness: .25 }), 8, 2.2, 1.6, cx - 8, 1.1, cz + 11.5); box(M(0x9aa3ad, { metalness: .9, roughness: .25 }), 6, 1.6, 1.6, cx + 8, .8, cz + 11.5);
    const menuTex = tex(768, 288, (g, W, H) => { g.fillStyle = '#7f1313'; g.fillRect(0, 0, W, H); g.fillStyle = '#ffd23f'; g.font = 'bold 40px system-ui,sans-serif'; g.textAlign = 'center'; g.fillText('MENU TASTY-CROUSTY', W / 2, 46);
      g.font = '26px system-ui,sans-serif'; g.fillStyle = '#fff'; g.textAlign = 'left'; TASTY_MENU.forEach((m, k) => { const x = k < 4 ? 24 : 404, y = 92 + (k % 4) * 46; g.fillText(`${m.emoji} ${m.nom.replace('Menu XL Tasty-Crousty', 'Menu XL')}`, x, y); g.textAlign = 'right'; g.fillText(`${m.prix} $`, x + 340, y); g.textAlign = 'left'; }); });
    const board = new THREE.Mesh(new THREE.PlaneGeometry(20, 7.5), new THREE.MeshStandardMaterial({ map: menuTex, emissiveMap: menuTex, emissive: 0xffffff, emissiveIntensity: .8 })); board.position.set(cx, 5, cz + 12.4); board.rotation.y = Math.PI; scene.add(board);
    // salle : tables rondes et tabourets
    const table = (x, z) => { const top = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, .12, 20), cream), leg = new THREE.Mesh(new THREE.CylinderGeometry(.14, .2, .9, 10), M(0x2b2e35));
      top.position.set(x, 1, z); leg.position.set(x, .5, z); top.castShadow = true; scene.add(top, leg); solid(x - 1.2, x + 1.2, z - 1.2, z + 1.2, 1.1);
      for (const [dx, dz] of [[-1.7, 0], [1.7, 0]]) { const st = new THREE.Mesh(new THREE.CylinderGeometry(.4, .4, .55, 12), wall); st.position.set(x + dx, .3, z + dz); scene.add(st); } };
    [[-17, -6], [-9, -6], [9, -6], [17, -6]].forEach(([dx, dz]) => table(cx + dx, cz + dz));
    // gros burger tournant sur un totem (côté route)
    const bun = M(0xd9923a, { roughness: .55 }), burger = new THREE.Group();
    const top = new THREE.Mesh(new THREE.SphereGeometry(1.7, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), bun); top.scale.y = .85; top.position.y = 1.3;
    const lett = new THREE.Mesh(new THREE.TorusGeometry(1.65, .22, 10, 30), M(0x4ade80)); lett.rotation.x = Math.PI / 2; lett.position.y = 1.2;
    const cheese = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, .1, 4), M(0xffc93c)); cheese.rotation.y = Math.PI / 4; cheese.position.y = .95;
    const patty = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, .5, 28), M(0x4a2a1a)); patty.position.y = .62;
    const bottom = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.5, .5, 28), bun); bottom.position.y = .15;
    burger.add(top, lett, cheese, patty, bottom); burger.position.set(cx - 29, 13.5, cz - 20); burger.scale.setScalar(2.1);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.5, .7, 12, 12), M(0xf4f4f4)); pole.position.set(cx - 29, 6, cz - 20); scene.add(pole, burger); solid(cx - 29.8, cx - 28.2, cz - 20.8, cz - 19.2, 14);
    live.push(dt => { burger.rotation.y += dt * .9; });
    const cashier = person(0xfacc15, cx, cz + 4.5, Math.PI); live.push(dt => { const p = getPlayer(); cashier.cap = Math.atan2(p.x - cashier.x, p.z - cashier.z); cashier.animate(dt, 0); });
    person(0xb91c1c, cx - 8, cz + 8, Math.PI); person(0x3b82f6, cx - 17, cz - 4, 1.2); person(0x22c55e, cx + 9, cz - 4, -1.2);
    spots.push({ x: cx, z: cz - 1.2, r: 4.2, text: () => 'Commander au Tasty-Crousty 🍔', act: openTasty });
  }

  const near = () => { const p = getPlayer(); if (p.y > 1 || G.mode !== 'play') return null; return spots.filter(s => Math.hypot(s.x - p.x, s.z - p.z) < s.r).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; };
  return { prompt: () => { const s = near(); return s ? 'E · ' + s.text() : ''; }, use: () => { const s = near(); if (!s) return false; s.act(); return true; }, update: dt => live.forEach(f => f(dt)) };
}
