// V15 : caméra libre à 360°, combat à mains nues, conducteurs furieux, hôpital, jobs police / ambulance / taxi,
// voitures garées (parkings, commissariat, hôpital, dépôt), avion et bateau pilotables, onde de choc des bombes
import * as THREE from 'three';
import { Car, Person, Walker, MODELS } from './entities.js';
import { buildHeli, buildJetski, buildShip } from './craft2.js';

const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pick = a => a[Math.floor(Math.random() * a.length)];

export function createV15(env) {
  const { scene, world, particles, sound, G, save, persist, toast, walkers, traffic, police, crime, ex, getPlayer, getVehicle, setWanted, dist, blowPlayerCar, forceExit } = env;
  const st = { cheat: { police: false, god: false }, yaw: 0, pitch: 0, zoom: 1, idle: 0, parked: [], craft: null, job: null, jobWait: 0, camDist: [14, 5], lastType: null, punchT: 0, arm: 0, drivers: 0 };
  const P = getPlayer;

  /* ---------- Caméra libre : clic droit + glisser (souris) ou un doigt sur la scène ---------- */
  let drag = null;
  addEventListener('pointerdown', e => {
    if (e.target.tagName !== 'CANVAS' || G.mode !== 'play' || e.target.id === 'map') return;
    if (e.pointerType === 'mouse' && e.button !== 2) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; st.idle = 0;
  });
  addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    st.yaw -= (e.clientX - drag.x) * .0085; st.pitch = clamp(st.pitch + (e.clientY - drag.y) * .035, -3, 16);
    drag.x = e.clientX; drag.y = e.clientY; st.idle = 0;
  });
  for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, e => { if (drag && e.pointerId === drag.id) drag = null; });
  addEventListener('wheel', e => { if (G.mode === 'play') st.zoom = clamp(st.zoom * (1 + e.deltaY * .0012), .4, 2.6); }, { passive: true });
  // Pincement à deux doigts (zoom) au tactile
  const touches = new Map();
  addEventListener('touchstart', e => { for (const t of e.changedTouches) touches.set(t.identifier, t); }, { passive: true });
  addEventListener('touchmove', e => {
    if (e.touches.length !== 2 || G.mode !== 'play') return;
    const [a, b] = e.touches, d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    if (st.pinch) st.zoom = clamp(st.zoom * (st.pinch / d), .4, 2.6); st.pinch = d;
  }, { passive: true });
  addEventListener('touchend', e => { st.pinch = 0; for (const t of e.changedTouches) touches.delete(t.identifier); }, { passive: true });

  /* ---------- Personnel des bâtiments publics ---------- */
  const SKIN = { doctor: [0xf5f5f5, 0x2f6f9f], nurse: [0x2dd4bf, 0x2f6f9f], patient: [0x93c5fd, 0x93c5fd], cop: [0x1c3d7a, 0x141c33], prisoner: [0xf97316, 0xf97316], clerk: [0x64748b, 0x1f2937], mayor: [0x111827, 0x111827], visitor: [0xe879f9, 0x374151] };
  function staff(s) {
    const [shirt, pants] = SKIN[s.type] || SKIN.visitor, p = new Person(scene, shirt, pants, { longHair: s.type === 'nurse' });
    const home = { x: s.x, z: s.z }, by = s.y || 0;
    Object.assign(p, { x: s.x, z: s.z, y: by || .26, cap: s.cap, down: 0, dodges: false, jump: 0, corner: 0, hp: 3, staffType: s.type, pace: 1, point: () => home, hit: Walker.prototype.hit, lie: Walker.prototype.lie });
    p.update = function (dt) {
      const pl = P();
      if (this.down > 0) { this.lie(dt); return false; }
      this.y = by || .26;
      const d = dist(this, pl);
      if (d < 14 && s.pose !== 'lie') this.cap = Math.atan2(pl.x - this.x, pl.z - this.z);
      this.animate(dt, 0);
      if (s.pose === 'lie') { this.rig.rotation.x = -1.45; this.rig.position.y = .15; }
      else if (s.pose === 'sit') { this.rig.position.y = -.42; for (const [hip, knee] of this.legs) { hip.rotation.x = -1.45; knee.rotation.x = 1.5; } }
      return false;
    };
    scene.add(p.group); walkers.push(p); return p;
  }
  for (const c of world.civic || []) for (const s of c.staff) staff(s);
for (const s of world.homeStaff || []) staff(s);

  /* ---------- Voitures garées ---------- */
  function park(type, x, z, cap, y = 0, color, official = false) {
    const c = new Car(scene, type, x, z, cap, color); c.y = y; c.official = official; c.parkedAt = { x, z, y }; c.sync(0); st.parked.push(c); return c;
  }
  const civilTypes = ['citadine', 'taxi', 'pickup', 'suv', 'van', 'sport', 'muscle', 'citadine', 'moto', 'moto', 'suv', 'bolide'];
  const colors = [0x3b82f6, 0xef4444, 0xe5e7eb, 0x111827, 0x14b8a6, 0xf97316, 0x7c3aed, 0x16a34a];
  for (const c of world.civic || []) for (const b of c.bays) park(b.type, b.x, b.z, b.cap, 0, undefined, true);
  for (const g of world.garages || []) {
    const spots = g.bays.filter(() => Math.random() < .42);
    for (const b of spots) { const t = pick(civilTypes); park(t, b.x, b.z, b.cap + (t === 'moto' ? 0 : 0), b.y, t === 'taxi' ? undefined : pick(colors)); }
  }
  if (world.depot) {
    const d = world.depot;
    [['bus', -14, -12], ['bus', -14, 4], ['camion', 4, -12], ['camion', 4, 4], ['moto', 15, -10], ['moto', 15, -6], ['moto', 15, -2], ['moto', 15, 2], ['moto', 15, 6], ['camion', -14, 18]].forEach(([t, x, z]) => park(t, d.x + x, d.z + z, t === 'moto' ? 0 : Math.PI / 2, 0, t === 'moto' ? pick(colors) : undefined));
  }
  st.takeParked = c => { const i = st.parked.indexOf(c); if (i >= 0) st.parked.splice(i, 1); };

  /* ---------- Combat à mains nues ---------- */
  let punchCool = 0;
  const witness = () => { const me = P(); if (crime.cops.some(c => !c.dead && dist(c, me) < 50) || police.some(c => dist(c, me) < 80)) setWanted(Math.max(G.wanted, 1)); };
  function strike(t, nx, nz) {
    particles.emit(t.x, 1.3, t.z, 0xffe9a8, 5, 4, .2, .7); sound.thud(); G.shake = Math.max(G.shake, .18);
    if (t.flash !== undefined) { t.hp--; t.flash = .25; if (t.hp <= 0) crime.killCop(t); else setWanted(Math.max(G.wanted, 2)); return; }
    t.hp = (t.hp ?? 3) - 1;
    if (t.staffType === 'cop') setWanted(Math.max(G.wanted, 3));
    if (t.hp <= 0) {
      t.hit(nx * 5, nz * 5, true); t.brain = null; G.kills.ped++; save.money += 15; persist(); toast('👊 K.-O. +15 $'); witness();
    } else {
      t.x += nx * .45; t.z += nz * .45; world.collide(t, .5); witness();
      if (!t.brain && !t.staffType) { t.brainT = 0; t.brain = Math.random() < .5 ? flee : fight; }
    }
  }
  function punch() {
    if (getVehicle() || st.craft || ex.flying || punchCool > 0 || G.mode !== 'play') return;
    const pl = P(); punchCool = .4; st.punchT = .26; st.arm ^= 1;
    const fx = Math.sin(pl.cap), fz = Math.cos(pl.cap);
    let best = null, bd = 9;
    for (const t of [...walkers, ...crime.cops]) {
      if (t.down > 0 || t.dead || !t.group.visible || Math.abs((t.y || 0) - (pl.y || 0)) > 2.4) continue;
      const dx = t.x - pl.x, dz = t.z - pl.z, d = Math.hypot(dx, dz);
      if (d > 2.7 || (d > .9 && (dx * fx + dz * fz) / d < .3)) continue;
      if (d < bd) { bd = d; best = [t, dx / (d || 1), dz / (d || 1)]; }
    }
    if (best) strike(...best); else particles.emit(pl.x + fx, 1.4, pl.z + fz, 0xffffff, 1, 1, 0, .3);
  }
  // Comportements : fuir ou répliquer ; Walker.update les appelle à la place de la promenade
  function flee(w, dt) {
    const pl = P(); w.brainT += dt;
    const a = Math.atan2(w.x - pl.x, w.z - pl.z); w.cap = a;
    w.x += Math.sin(a) * 7.4 * dt; w.z += Math.cos(a) * 7.4 * dt; world.collide(w, .5); w.y = .2; w.animate(dt, 11);
    if (w.brainT > 4.5 || dist(w, pl) > 40) w.brain = null;
    return false;
  }
  function fight(w, dt) {
    const pl = P(), v = getVehicle(), me = v || pl; w.brainT += dt;
    const d = dist(w, me); w.cap = Math.atan2(me.x - w.x, me.z - w.z);
    if (d > 1.5) { w.x += Math.sin(w.cap) * 5.6 * dt; w.z += Math.cos(w.cap) * 5.6 * dt; world.collide(w, .5); }
    w.y = .2; w.animate(dt, d > 1.5 ? 9 : 0); hitPose(w, dt, d <= 1.9);
    if (d <= 1.9 && (w.cool = (w.cool ?? .6) - dt) <= 0) { w.cool = 1.1; hurt(v, 6); }
    if (w.brainT > 14 || d > 45) w.brain = null;
    return false;
  }
  function hurt(v, n) { sound.thud(); G.shake = Math.max(G.shake, .25); if (v) v.health = Math.max(2, v.health - n * .6); else crime.damagePlayer(n); }
  function hitPose(w, dt, close) {
    w.fist = ((w.fist || 0) + dt * (close ? 7 : 3)); const k = Math.max(0, Math.sin(w.fist));
    w.arms[1][0].rotation.x = close ? -1.7 * k : -2.5 + Math.sin(w.fist * 2) * .3; w.arms[0][0].rotation.x = close ? -.4 : -2.5 + Math.cos(w.fist * 2) * .3;
  }

  /* ---------- Conducteurs furieux ---------- */
  st.rage = car => {
    if (car.frozen || st.drivers >= 2 || car.official || G.mode !== 'play') return;
    car.frozen = true; car.v = 0; st.drivers++;
    const d = new Walker(scene, world.blocks[0]);
    Object.assign(d, { x: car.x + Math.cos(car.cap) * 2.4, z: car.z - Math.sin(car.cap) * 2.4, y: .2, dodges: false, isDriver: true, car, brainT: 0 });
    d.brain = (w, dt) => {
      const pl = P(), v = getVehicle(), me = v || pl, dd = dist(w, me); w.brainT += dt;
      if (w.brainT > 22 || dd > 45) { w.brain = back; return back(w, dt); }
      w.cap = Math.atan2(me.x - w.x, me.z - w.z);
      if (dd > 1.6) { w.x += Math.sin(w.cap) * (dd > 12 ? 7 : 5.4) * dt; w.z += Math.cos(w.cap) * (dd > 12 ? 7 : 5.4) * dt; world.collide(w, .5); }
      w.animate(dt, dd > 1.6 ? 10 : 0); hitPose(w, dt, dd <= 1.9);
      if (dd <= 1.9 && (!v || Math.abs(v.speed) < 4) && (w.cool = (w.cool ?? .5) - dt) <= 0) { w.cool = 1; hurt(v, 7); }
      return false;
    };
    const back = (w, dt) => {
      const c = w.car, dx = c.x - w.x, dz = c.z - w.z, dd = Math.hypot(dx, dz);
      w.cap = Math.atan2(dx, dz); w.x += dx / (dd || 1) * 5 * dt; w.z += dz / (dd || 1) * 5 * dt; w.animate(dt, 8);
      if (dd < 2.2) { release(w); } return false;
    };
    const release = w => { w.car.frozen = false; st.drivers--; w.group.removeFromParent(); const i = walkers.indexOf(w); if (i >= 0) walkers.splice(i, 1); };
    d.release = release; walkers.push(d);
    toast('😡 Le conducteur sort de sa voiture ! Fuis, ou frappe-le (V)');
  };

  /* ---------- Mort et réveil à l'hôpital ---------- */
  // Mort : chute au ralenti, vision qui rougit puis noir ; réveil allongé dans un lit de l'hôpital, puis le joueur se lève
  const hosp = () => (world.civic || []).find(c => c.kind === 'hopital');
  const fadeEl = () => $('fade');
  const setFade = (bg, op, text = '', dur = 1) => { const f = fadeEl(); if (!f) return; f.style.transition = `opacity ${dur}s, background ${dur}s`; f.style.background = bg; f.style.opacity = op; f.textContent = text; };
  st.knockout = () => {
    if (st.dying || st.waking || st.cheat.god) return;
    const pl = P(); forceExit(); st.craft = null; pl.group.visible = true;
    st.dying = { t: 0, ph: 0, x: pl.x, z: pl.z }; sound.lose?.(); G.shake = Math.max(G.shake, .6);
    toast('💀 Tu es mort…');
  };
  st.lifeTick = dt => {
    const pl = P();
    if (st.dying) {
      const d = st.dying; d.t += dt; const k = Math.min(1, d.t / .6), e = 1 - (1 - k) * (1 - k);
      pl.rig.rotation.x = -1.5 * e; pl.rig.position.y = .25 * e; pl.x = d.x - Math.sin(pl.cap) * .9 * e; pl.z = d.z - Math.cos(pl.cap) * .9 * e;
      for (const [sh] of pl.arms) { sh.rotation.x = -.4 * e; sh.rotation.z = 0; }
      st.zoom += (1.7 - st.zoom) * Math.min(1, dt * 1.4); st.pitch += (7 - st.pitch) * Math.min(1, dt * 1.4);
      if (d.ph === 0 && d.t > .5) { d.ph = 1; setFade('rgba(150,0,0,.6)', 1, '', 1.2); }
      if (d.ph === 1 && d.t > 1.9) { d.ph = 2; setFade('#000', 1, '💀 Tu es mort…', .9); }
      if (d.ph === 2 && d.t > 3.4) {
        st.dying = null;
        const h = hosp(), fee = Math.min(save.money, 100); save.money -= fee; persist();
        crime.reset(); G.hp = 100; G.wanted = 0; G.copWant = null; G.hidden = 0; G.busted = 0; G.shake = 0;
        const bed = h ? { x: h.pos.x + 12, z: h.pos.z - 8 } : { x: 12, z: 24 };
        Object.assign(pl, { x: bed.x, z: bed.z, y: 0, vy: 0, cap: Math.PI }); pl.rig.rotation.x = -1.5; pl.rig.position.y = 1.15;
        G.footCam = Math.PI; G.snapCam = true; st.yaw = 0; st.pitch = 4; st.zoom = 1;
        st.waking = { t: 0, ph: 0, fee, to: h?.spawn ?? { x: 12, z: 24 } };
        setFade('#000', 1, '🏥 Hôpital de Talco…', .01); setTimeout(() => setFade('#000', 0, '', 1.8), 700);
      }
      return;
    }
    const w = st.waking; w.t += dt;
    if (w.t < 2.6) { pl.rig.rotation.x = -1.5; pl.rig.position.y = 1.15 + Math.sin(w.t * 2) * .02; return; }      // allongé dans le lit
    const k = Math.min(1, (w.t - 2.6) / 1.4), e = k * k * (3 - 2 * k);
    pl.rig.rotation.x = -1.5 * (1 - e); pl.rig.position.y = 1.15 * (1 - e); pl.x += (w.to.x - pl.x) * Math.min(1, dt * 3); pl.z += (w.to.z - pl.z) * Math.min(1, dt * 3);
    if (k >= 1) { pl.rig.rotation.x = 0; pl.rig.position.y = 0; pl.y = 0; st.waking = null; st.pitch = 0; toast(`🏥 Tu te réveilles à l’hôpital : ${w.fee} $ de frais de soins`); }
  };
  Object.defineProperty(st, 'locked', { get: () => !!(st.dying || st.waking) });

  /* ---------- Onde de choc des bombes ---------- */
  st.shockwave = (x, z) => {
    const near = [...traffic, ...police, ...st.parked];
    const inBuilding = (world.garages || []).some(g => Math.abs(g.pos.x - x) < 22 && Math.abs(g.pos.z - z) < 22) || (world.civic || []).some(c => Math.abs(c.pos.x - x) < 20 && Math.abs(c.pos.z - z) < 24);
    for (const [kind, i] of world.propsNear(x, z, inBuilding ? 40 : 28)) world.breakProp(kind, i, world.props[kind].list[i][0] - x, world.props[kind].list[i][1] - z, 2);
    const R = inBuilding ? 52 : 34; G.shake = Math.max(G.shake, inBuilding ? 2 : 1.3);
    ex.explode(x, 6, z, inBuilding ? 7 : 5, .08); ex.explode(x + 5, 3, z - 4, 4.5, .18); ex.explode(x - 5, 3, z + 4, 4.5, .26);
    if (inBuilding) { ex.explode(x, 12, z, 6, .35); ex.explode(x + 9, 5, z + 3, 5, .45); ex.explode(x - 9, 5, z - 3, 5, .5); }
    for (const c of near) {
      const d = dist(c, { x, z }); if (d > R) continue;
      const nx = (c.x - x) / (d || 1), nz = (c.z - z) / (d || 1);
      if (d < R * .5) {
        ex.explode(c.x, 1.2 + c.y, c.z, 2.2, Math.random() * .4);
        for (const list of [traffic, police, st.parked]) { const i = list.indexOf(c); if (i >= 0) list.splice(i, 1); }
        if (c.group.visible) c.remove(); else c.group.removeFromParent();
      } else { const sp = 34 * (1 - d / R); c.vx = nx * sp; c.vz = nz * sp; c.knock = { time: 2.4, spin: (Math.random() - .5) * 8 }; }
    }
    const v = getVehicle(), pl = P(), me = v || pl, dm = dist(me, { x, z });
    if (v && dm < R * .55) blowPlayerCar(); else if (dm < R && !st.craft) { crime.damagePlayer(Math.round(190 * (1 - dm / R) ** 1.1)); }
    for (const w of walkers) if (w.down <= 0 && dist(w, { x, z }) < R && !w.isDriver) { w.hit((w.x - x) * .9, (w.z - z) * .9, true); }
  };

  /* ---------- Avion et bateau pilotables ---------- */
  const mk = (geo, color, x, y, z, parent, o = {}) => { const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: .45, metalness: .3, ...o })); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m; };
  function buildPlane(x, z, ry, color = 0xf4f5f7, accent = 0x1d4ed8) {
    const g = new THREE.Group(), props = [], ACC = accent;
    const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .35, metalness: .45, ...o });
    const add = (geo, m, x0 = 0, y0 = 0, z0 = 0, par = g) => { const me = new THREE.Mesh(geo, m); me.position.set(x0, y0, z0); me.castShadow = true; par.add(me); return me; };
    const body = std(color), accM = std(ACC), dark = std(0x1c2330, { metalness: .2 }), glassM = std(0x2a4a66, { metalness: .9, roughness: .05 });
    // Fuselage lisse (révolution), pare-brise, rangée de hublots, bandes de livrée
    const prof = [[.02, -8.6], [.28, -8.2], [.62, -7], [.98, -5], [1.22, -2.5], [1.32, 0], [1.3, 3], [1.18, 5], [.9, 6.4], [.5, 7.2], [.03, 7.6]].map(([r, y]) => new THREE.Vector2(r, y));
    add(new THREE.LatheGeometry(prof, 22).rotateX(Math.PI / 2), body, 0, 2.3, 0);
    add(new THREE.CylinderGeometry(1.335, 1.335, .5, 22).rotateX(Math.PI / 2), accM, 0, 2.3, 4.2); add(new THREE.CylinderGeometry(1.335, 1.335, 6.5, 22, 1, true).rotateX(Math.PI / 2), accM, 0, 2.3, -.5).scale.set(1.003, .26, 1);
    for (const sd of [-1, 1]) for (let i = 0; i < 7; i++) add(new THREE.BoxGeometry(.06, .36, .55), glassM, sd * 1.3, 2.75, -2.6 + i * 1.0);
    add(new THREE.BoxGeometry(1.7, .75, 1.5), glassM, 0, 3.35, 4.9).rotation.x = -.45;
    // Ailes effilées avec léger dièdre, volets colorés au bout
    const wingShape = (c0, c1, span, sweep) => { const sh = new THREE.Shape(); sh.moveTo(0, c0 / 2); sh.lineTo(span, c1 / 2 - sweep); sh.lineTo(span, -c1 / 2 - sweep); sh.lineTo(0, -c0 / 2); sh.closePath(); return new THREE.ExtrudeGeometry(sh, { depth: .2, bevelEnabled: false }).rotateX(Math.PI / 2); };
    for (const sd of [-1, 1]) {
      const wing = add(wingShape(3.6, 1.5, 9.5, .9), body, 0, 2.05, .2); wing.scale.x = sd; wing.rotation.z = sd * .05;
      const tip = add(new THREE.BoxGeometry(.3, .3, 1.5), accM, sd * 9.5, 2.55, -.5); tip.rotation.z = sd * .05;
      add(new THREE.BoxGeometry(.18, 1.1, 1.0), accM, sd * 9.55, 2.9, -.45);
      // Moteur à hélice : nacelle, entrée d'air, hélice à trois pales
      const ex = sd * 3.7, eg = new THREE.Group(); eg.position.set(ex, 1.95, 1.2); g.add(eg);
      add(new THREE.CylinderGeometry(.55, .5, 3.2, 14).rotateX(Math.PI / 2), std(0xd5d9df), 0, 0, 0, eg); add(new THREE.SphereGeometry(.55, 14, 10), accM, 0, 0, 1.6, eg).scale.z = .8;
      const pr = new THREE.Group(); pr.position.set(0, 0, 2.15); eg.add(pr); props.push(pr);
      add(new THREE.ConeGeometry(.2, .55, 10).rotateX(Math.PI / 2), accM, 0, 0, -.05, pr);
      for (let k = 0; k < 3; k++) { const bl = add(new THREE.BoxGeometry(.22, 2.3, .06), dark, 0, 0, 0, pr); bl.rotation.z = k * Math.PI * 2 / 3; bl.position.set(Math.sin(k * 2.09) * 1.0 * -1, Math.cos(k * 2.09) * 1.0, 0); }
      // Train principal sous la nacelle
      add(new THREE.CylinderGeometry(.07, .07, 1.2, 8), std(0x888e98), ex, 1.15, 1.2); add(new THREE.CylinderGeometry(.42, .42, .3, 14).rotateZ(Math.PI / 2), dark, ex, .42, 1.2);
    }
    // Empennage : dérive colorée, stabilisateurs
    const fin = new THREE.Shape(); fin.moveTo(0, 0); fin.lineTo(0, 2.8); fin.lineTo(-1.8, 2.8); fin.lineTo(-2.6, 0); fin.closePath();
    add(new THREE.ExtrudeGeometry(fin, { depth: .2, bevelEnabled: false }).translate(0, 0, -.1).rotateY(-Math.PI / 2), accM, 0, 2.7, -5.2);
    for (const sd of [-1, 1]) { const st2 = add(wingShape(2.1, .9, 3.8, .5), body, 0, 3.0, -7.4); st2.scale.x = sd; add(new THREE.BoxGeometry(.2, .5, .9), accM, sd * 3.8, 3.15, -7.6); }
    // Train avant
    add(new THREE.CylinderGeometry(.06, .06, 1.4, 8), std(0x888e98), 0, 1.45, 5.2); add(new THREE.CylinderGeometry(.3, .3, .22, 14).rotateZ(Math.PI / 2), dark, 0, .32, 5.2);
    add(new THREE.BoxGeometry(.5, .08, .5), accM, 0, 2.25, 7.1);
    g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
    return { kind: 'plane', g, props, x, z, hd: ry, speed: 0, alt: 0, vy: 0, home: { x, z, hd: ry }, r: 12 };
  }
  function buildBoat(x, z, ry, color = 0xf4f4f4) {
    const g = new THREE.Group();
    mk(new THREE.BoxGeometry(2.8, 1.1, 8), color, 0, .1, 0, g); mk(new THREE.ConeGeometry(1.45, 3.6, 4).rotateX(Math.PI / 2).rotateZ(Math.PI / 4), color, 0, .1, 5.7, g).scale.set(1, .4, 1);
    mk(new THREE.BoxGeometry(2.2, .12, 3), 0x7a5232, 0, .7, -1.2, g); mk(new THREE.BoxGeometry(2, 1.4, 2.2), 0xffffff, 0, 1.4, 1, g); mk(new THREE.BoxGeometry(1.8, .7, .1), 0x2a4566, 0, 1.7, 2.12, g);
    mk(new THREE.BoxGeometry(.5, .6, .6), 0x222222, 0, .7, -3.7, g);
    g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
    return { kind: 'boat', g, x, z, hd: ry, speed: 0, alt: 0, vy: 0, home: { x, z, hd: ry }, r: 26 };
  }
  const hp = world.airport?.helipad ?? { x: 885, z: 385 };
  const crafts = [buildPlane(880, 250, Math.PI / 2), buildPlane(1060, 298, Math.PI / 2, 0xfff1c2, 0xb91c1c), buildPlane(1070, 110, Math.PI / 2, 0xe8f0ff, 0x0f766e),
    buildHeli(scene, hp.x - 7, hp.z, Math.PI / 2), buildHeli(scene, hp.x + 7, hp.z, Math.PI / 2, 0x1d4ed8), buildHeli(scene, hp.x, hp.z - 70, 0, 0x16a34a, 0xfff1c2),
    buildBoat(262, 431, 0), buildBoat(300, 436, .2, 0xe0e7ff), buildBoat(-18, 470, Math.PI, 0xfde68a),
    buildJetski(scene, -60, 436, 0, 0xff6b00), buildJetski(scene, -30, 438, 0, 0x06b6d4), buildJetski(scene, 40, 436, 0, 0xa3e635), buildJetski(scene, 70, 440, 0, 0xf43f5e), buildJetski(scene, 335, 432, 0, 0xfacc15),
    buildShip(scene, 330, 462, Math.PI / 2)];
  st.crafts = crafts;
  world.landmarks?.push({ name: 'Piste d’avion', x: 880, z: 250 }, { name: 'Porte-conteneurs', x: 330, z: 462 }, { name: 'Plage (jet-skis)', x: 0, z: 410 });
  const isWater = (x, z) => z > 424 || (world.lakes || []).some(([lx, lz, r]) => Math.hypot(x - lx, z - lz) < r - 4);
  const waterCraft = c => c.kind === 'boat' || c.kind === 'jetski' || c.kind === 'ship';
  const nearCraft = () => { const p = P(); if (st.craft || getVehicle() || ex.flying) return null; let best = null, bd = 1e9; for (const c of crafts) { const d = dist(c, p); if (d < c.r && d < bd && p.y < 1.8 && p.y > -2.2) { best = c; bd = d; } } return best; };
  const NAMES = { plane: 'l’avion', heli: 'l’hélicoptère', boat: 'le bateau', jetski: 'le jet-ski', ship: 'le porte-conteneurs' };
  const CAM = { plane: [22, 7], heli: [20, 7], boat: [13, 4.6], jetski: [9, 3.4], ship: [58, 22] };
  st.use = () => {
    if (st.craft) {
      const c = st.craft;
      if ((c.kind === 'plane' && (c.alt > 1.2 || c.speed > 14)) || (c.kind === 'heli' && (c.alt > 1.2 || c.speed > 6))) { toast('Pose l’appareil et ralentis pour descendre'); return true; }
      if (waterCraft(c) && c.speed > (c.kind === 'ship' ? 4 : 8)) { toast('Ralentis pour descendre'); return true; }
      st.craft = null; const p = P(); p.group.visible = true; p.y = 0; p.vy = 0;
      const a = c.hd + Math.PI / 2, off = c.kind === 'ship' ? 12 : 4; p.x = c.x + Math.sin(a) * off; p.z = c.z + Math.cos(a) * off;
      if (waterCraft(c) && isWater(p.x, p.z)) { p.y = -1.1; }
      sound.door(); G.snapCam = true; return true;
    }
    const c = nearCraft(); if (!c) return false;
    st.craft = c; P().group.visible = false; c.speed = 0; st.camDist = CAM[c.kind]; G.snapCam = true; sound.door();
    setWanted(5); toast({ plane: '✈️ Avion volé ! 5 étoiles · ↑ gaz · Espace : cabrer · Maj : piquer', heli: '🚁 Hélicoptère volé ! 5 étoiles · ↑ avancer · Espace : monter · Maj : descendre', boat: '🚤 Bateau volé ! 5 étoiles · ↑ gaz · ◀ ▶ barre', jetski: '🌊 Jet-ski volé ! 5 étoiles · ↑ gaz · ◀ ▶ barre', ship: '🚢 Porte-conteneurs volé ! 5 étoiles · ↑ gaz · ◀ ▶ barre (virages lents)' }[c.kind]);
    return true;
  };
  st.prompt = () => { if (st.craft) { const c = st.craft; return ((c.kind === 'plane' || c.kind === 'heli') && c.alt < 1.2 && c.speed < (c.kind === 'heli' ? 6 : 14)) || (waterCraft(c) && c.speed < (c.kind === 'ship' ? 4 : 8)) ? 'E · Descendre' : ''; } const c = nearCraft(); return c ? `E · Voler ${NAMES[c.kind]}` : ''; };
  const crashCraft = (c, p) => { ex.explode(c.x, c.alt + 1.5, c.z, c.kind === 'ship' ? 4 : 3.4); if (c.kind === 'plane') ex.explode(c.x + 3, c.alt + 2, c.z - 2, 3, .15); st.craft = null; p.group.visible = true; c.g.visible = false; c.speed = 0; c.alt = 0; c.vy = 0; Object.assign(c, { x: c.home.x, z: c.home.z, hd: c.home.hd }); c.g.position.set(c.x, 0, c.z); c.g.rotation.set(0, c.hd, 0); setTimeout(() => { c.g.visible = true; }, 8000); p.y = 0; crime.damagePlayer(999); };
  st.fly = (dt, ctl) => {
    const c = st.craft, p = P(); let crash = false; const air = c.kind === 'plane' || c.kind === 'heli', t = performance.now();
    if (c.kind === 'plane') {
      c.hd -= ctl.x * 1.1 * dt * clamp(c.speed / 6, .2, 1);
      const target = ctl.y > .1 ? 82 * ctl.y : ctl.y < -.1 ? 0 : c.speed > 2 ? c.speed * .995 : 0;
      c.speed += (target - c.speed) * Math.min(1, dt * (ctl.y < -.1 ? 1.4 : .6)); c.speed = Math.max(0, c.speed);
      const fly = c.speed > 30;
      if (fly && ctl.brake) c.vy += (14 - c.vy) * Math.min(1, dt * 1.6); else if (ctl.boost && c.alt > 0) c.vy += (-16 - c.vy) * Math.min(1, dt * 1.8); else if (c.alt > .05) c.vy += (fly ? -1.5 : -12 - (30 - c.speed)) * dt * 2;
      if (c.alt <= 0 && c.vy < 0) { if (c.vy < -14 || (c.speed > 72 && c.vy < -6)) crash = true; c.vy = 0; }
      c.alt = Math.max(0, c.alt + c.vy * dt); if (c.alt <= 0) c.vy = Math.max(0, c.vy); if (c.alt > 500) c.vy = Math.min(c.vy, 0);
      c.g.rotation.set(-clamp(c.vy * .03, -.4, .4), c.hd, clamp(ctl.x * .5 * (c.alt > 1), -.6, .6), 'YXZ'); for (const pr of c.props) pr.rotation.z += dt * (30 + c.speed);
    } else if (c.kind === 'heli') {
      c.hd -= ctl.x * 1.5 * dt * (c.alt > .5 ? 1 : .15);
      c.spin = Math.min(1, (c.spin || 0) + dt * .6); const up = c.spin > .55;
      c.speed += ((c.alt > .5 ? ctl.y * 48 : 0) - c.speed) * Math.min(1, dt * .9);
      const want = ctl.brake && up ? 11 : ctl.boost ? -11 : 0; c.vy += (want - c.vy) * Math.min(1, dt * 2);
      c.alt = Math.max(0, c.alt + c.vy * dt); if (c.alt <= 0) { c.vy = Math.max(0, c.vy); if (c.speed > 8) c.speed *= .9; } if (c.alt > 320) c.vy = Math.min(0, c.vy);
      c.g.rotation.set(clamp(ctl.y * .2, -.3, .3) * (c.alt > .5), c.hd, clamp(ctl.x * .28, -.4, .4) * (c.alt > .5), 'YXZ');
      for (const r of c.rotors) r.rotation.y += dt * 40 * c.spin; c.rotors[1].rotation.y -= dt * 40 * c.spin; c.rotors[1].rotation.z += dt * 50 * c.spin;
      if (c.alt > .5 && c.alt < 3 && Math.random() < dt * 30) particles.emit(c.x, .4, c.z, 0xd8c9a0, 1, 5, 0, .8);
    } else {
      const big = c.kind === 'ship', jet = c.kind === 'jetski';
      c.hd -= ctl.x * (big ? .22 : jet ? 1.9 : 1.5) * dt * clamp(Math.abs(c.speed) / (big ? 3 : 6), .15, 1);
      c.speed += (ctl.y * (big ? 15 : jet ? 42 : 30) - c.speed) * Math.min(1, dt * (big ? .25 : .8));
      c.alt = Math.sin(t / (big ? 1400 : 380)) * (big ? .2 : .12);
      c.g.rotation.set(Math.sin(t / 500) * .03 - c.speed * (jet ? .006 : .004), c.hd, -ctl.x * (jet ? .35 : .12) * clamp(c.speed / 20, 0, 1) + Math.sin(t / 700) * (big ? .015 : .0), 'YXZ');
      if (Math.abs(c.speed) > 6 && Math.random() < dt * 40) { const back = (big ? 36 : 4) * Math.sign(c.speed); particles.emit(c.x - Math.sin(c.hd) * back, .3, c.z - Math.cos(c.hd) * back, 0xe8f6ff, 1, 2.5, -.1, 1.2); }
    }
    // Déplacement avec collisions : bâtiments et relief pour les appareils volants, rivage pour les bateaux
    const mx = Math.sin(c.hd) * c.speed * dt, mz = Math.cos(c.hd) * c.speed * dt, nx = clamp(c.x + mx, -1590, 1590), nz = clamp(c.z + mz, -1590, 1590);
    if (air) {
      const hit = c.alt > 0 || Math.abs(c.speed) > 1 ? world.airHit(nx, nz, c.kind === 'plane' ? 7 : 3, c.alt + (c.kind === 'plane' ? 1.5 : .5)) : null;
      if (hit && !(hit.terrain && c.alt <= .2)) { if (Math.abs(c.speed) > (c.kind === 'plane' ? 14 : 18)) crash = true; else { c.speed *= -.25; G.shake = Math.max(G.shake, .5); sound.thud(); } } else { c.x = nx; c.z = nz; }
    } else {
      const pts = c.kind === 'ship' ? [[0, c.len / 2 - 6], [0, -c.len / 2 + 6], [5, 0], [-5, 0]] : [[0, 2]];
      const ok = pts.every(([lx, lz]) => isWater(nx + Math.cos(c.hd) * lx + Math.sin(c.hd) * lz, nz - Math.sin(c.hd) * lx + Math.cos(c.hd) * lz));
      if (ok) { c.x = nx; c.z = nz; } else { c.speed *= -.2; G.shake = Math.max(G.shake, .4); sound.thud(); }
    }
    c.g.position.set(c.x, waterCraft(c) ? c.alt : c.alt, c.z);
    G.footCam = c.hd; Object.assign(p, { x: c.x, z: c.z, y: c.alt + 2, cap: c.hd, vy: 0 });
    if (crash) crashCraft(c, p);
  };

  /* ---------- Natation : on peut entrer dans la mer à la plage et nager ---------- */
  let swimPrev = null, swimT = 0, wasSwim = false;
  const swimming = () => { const p = P(); return !getVehicle() && !st.craft && !ex.flying && !st.dying && !st.waking && isWater(p.x, p.z); };
  const afterWalk = dt => {
    const p = P(); p.canSwim = true;
    if (swimming()) {
      swimT += dt; if (swimPrev && Math.hypot(p.x - swimPrev.x, p.z - swimPrev.z) < 3) { p.x = swimPrev.x + (p.x - swimPrev.x) * .42; p.z = swimPrev.z + (p.z - swimPrev.z) * .42; }
      const moving = swimPrev && Math.hypot(p.x - swimPrev.x, p.z - swimPrev.z) > .002;
      p.y = -.85 + Math.sin(swimT * 2.4) * .06; p.vy = 0; p.rig.rotation.x = -1.3; p.rig.position.y = .1;
      const k = moving ? 5.2 : 1.8; for (const [i, [sh, el]] of p.arms.entries()) { sh.rotation.x = -2.5 + Math.sin(swimT * k + i * Math.PI) * 1.5; sh.rotation.z = 0; el.rotation.x = -.3; }
      for (const [i, [hip, kn]] of p.legs.entries()) { hip.rotation.x = Math.sin(swimT * k * 1.6 + i * Math.PI) * .5; kn.rotation.x = .1; }
      if (!wasSwim) { particles.emit(p.x, 0, p.z, 0xe8f6ff, 18, 6, .6, 1); sound.thud(); toast('🏊 Tu nages !'); }
      if (moving && Math.random() < dt * 18) particles.emit(p.x, 0, p.z, 0xe8f6ff, 2, 2, -.2, 1);
      wasSwim = true;
    } else if (wasSwim) { wasSwim = false; p.rig.rotation.x = 0; p.rig.position.y = 0; p.y = 0; }
    swimPrev = { x: p.x, z: p.z };
  };
  st.afterWalk = afterWalk;

  /* ---------- Jobs : police, ambulance, taxi ---------- */
  const mark = new THREE.Group(); mark.visible = false; scene.add(mark);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 50, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: .2, side: THREE.DoubleSide, depthWrite: false })); beam.position.y = 25;
mark.add(new THREE.Mesh(new THREE.TorusGeometry(3.4, .3, 8, 30).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x22d3ee })), beam);
  const sidewalkSpot = (min, max) => {
    for (let t = 0; t < 40; t++) {
      const b = pick(world.blocks), side = Math.floor(Math.random() * 4), o = (Math.random() - .5) * b.half * 2;
      const x = b.x + (side < 2 ? (side ? 1 : -1) * b.half : o), z = b.z + (side < 2 ? o : (side === 2 ? 1 : -1) * b.half), d = dist({ x, z }, P());
      if (d > min && d < max && Math.abs(x) < 280 && Math.abs(z) < 280) return { x, z };
    }
    return { x: 40, z: -40 };
  };
  const hospitalDoor = () => (world.civic || []).find(c => c.kind === 'hopital')?.door ?? { x: -32, z: 70 };
  const endJob = (msg, gain = 0) => {
    if (st.job?.npc) { st.job.npc.group.removeFromParent(); const i = walkers.indexOf(st.job.npc); if (i >= 0) walkers.splice(i, 1); }
    if (st.job?.suspect) { st.job.suspect.remove(); }
    if (gain) { save.money += gain; persist(); sound.coin?.(); }
    if (msg) toast(msg + (gain ? ` +${gain} $` : ''));
    st.job = null; mark.visible = false; if (G.level === null) G.waypoint = null; st.jobWait = gain ? 6 : 10;
  };
  function newJob(type) {
    const v = getVehicle(), me = P();
    if (type === 'police') {
      if (Math.random() < .55) {
        const route = new (env.Route)(), s = new Car(scene, pick(['sport', 'muscle', 'suv', 'citadine']), route.start.x, route.start.z, route.cap, 0x111827);
        s.route = route; s.pace = 15; st.job = { type, kind: 'chase', title: '🚓 Poursuite : arrête le suspect', info: '', suspect: s, t: 0 };
        toast('📻 Dispatch : suspect en fuite, voiture sombre — fonce ! (éperonne-le ou bloque-le)');
      } else {
        const p = sidewalkSpot(80, 200); st.job = { type, kind: 'patrol', title: '🚓 Appel : tapage sur place', info: '', at: p, t: 0, limit: 130 }; G.waypoint = p; mark.position.set(p.x, 0, p.z); mark.visible = true;
        toast('📻 Dispatch : tapage nocturne, rends-toi sur place (repère bleu sur la carte)');
      }
    } else if (type === 'ambulance') {
      const p = sidewalkSpot(90, 220), n = new Walker(scene, { x: p.x, z: p.z, half: 0 }); Object.assign(n, { x: p.x, z: p.z, y: .2 }); n.update = function (dt) { this.animate(dt, 0); this.rig.rotation.x = -1.45; this.rig.position.y = .15; return false; };
      walkers.push(n); st.job = { type, kind: 'rescue', stage: 0, title: '🚑 Urgence : blessé à secourir', info: '', at: p, npc: n, t: 0, limit: 160 }; G.waypoint = p; mark.position.set(p.x, 0, p.z); mark.visible = true; v.siren = true;
      toast('📻 Régulation : un blessé sur la voie publique. Rejoins le repère, arrête-toi près de lui.');
    } else {
      const p = sidewalkSpot(70, 180), n = new Walker(scene, { x: p.x, z: p.z, half: 0 }); Object.assign(n, { x: p.x, z: p.z, y: .2, dodges: false }); n.update = function (dt) { this.animate(dt, 0); return false; };
      walkers.push(n); st.job = { type, kind: 'fare', stage: 0, title: '🚕 Client à prendre', info: '', at: p, npc: n, t: 0, limit: 150 }; G.waypoint = p; mark.position.set(p.x, 0, p.z); mark.visible = true;
      toast('📞 Course : un client t’attend (repère bleu). Arrête-toi près de lui.');
    }
  }
  function updateJob(dt) {
    const v = getVehicle(), t = v?.type;
    if (t !== st.lastType) { st.lastType = t; if (st.job) endJob('Service interrompu'); st.jobWait = (['police', 'ambulance', 'taxi'].includes(t) && v.official !== false && G.level === null) ? 2.5 : 0; if (t === 'police' && v.official) toast('🚓 Tu es au volant d’une voiture de police : attends un appel radio'); if (t === 'ambulance') toast('🚑 Tu es au volant d’une ambulance : attends un appel'); if (t === 'taxi') toast('🚕 Tu es au volant d’un taxi : attends un client'); }
    if (!v || G.level !== null || !['police', 'ambulance', 'taxi'].includes(t)) { if (st.job) endJob(''); return; }
    if (!st.job) { if (t === 'police' && G.wanted) return; if ((st.jobWait -= dt) <= 0) newJob(t); return; }
    const j = st.job; j.t += dt; const slow = Math.abs(v.speed) < 3.5;
    if (j.limit && j.t > j.limit) return endJob('⏱ Trop tard…');
    if (j.kind === 'chase') {
      const s = j.suspect, d = dist(s, v);
      s.route.follow(s, j.t < 3 ? 0 : 15 + Math.min(6, j.t / 25), dt); s.sync(dt); G.waypoint = { x: s.x, z: s.z };
      j.info = `${Math.round(d)} m`; v.siren = true;
      if (d < 7 && Math.abs(v.speed) > 6 || (d < 6 && j.t > 40)) return endJob('✅ Suspect interpellé', 350 + Math.round(j.t));
      if (d > 190) return endJob('Le suspect t’a échappé');
    } else {
      const d = dist(v, j.at); j.info = `${Math.round(d)} m`;
      const doorD = j.kind === 'patrol' ? 0 : 0; void doorD;
      if (j.kind === 'patrol' && d < 14 && slow) return endJob('✅ Intervention terminée', 220);
      if (j.kind === 'rescue') {
        if (j.stage === 0 && d < 9 && slow) { j.stage = 1; j.npc.group.visible = false; j.at = hospitalDoor(); G.waypoint = j.at; mark.position.set(j.at.x, 0, j.at.z); j.title = '🚑 Conduis le blessé à l’hôpital'; j.limit = j.t + 150; toast('🚑 Blessé embarqué ! Direction l’hôpital.'); }
        else if (j.stage === 1 && d < 14 && slow) return endJob('🏥 Blessé pris en charge', 450);
        v.siren = true;
      }
      if (j.kind === 'fare') {
        if (j.stage === 0 && d < 8 && slow) { j.stage = 1; j.npc.group.visible = false; const p = sidewalkSpot(150, 280); j.at = p; j.fare = Math.round(80 + dist(p, v) * .9); G.waypoint = p; mark.position.set(p.x, 0, p.z); j.title = '🚕 Dépose le client'; j.limit = j.t + 150; toast('🚕 Client à bord ! Conduis-le au repère.'); }
        else if (j.stage === 1 && d < 10 && slow) return endJob('🚕 Course terminée', j.fare + Math.max(0, Math.round((j.limit - j.t) * .5)));
      }
    }
  }

  /* ---------- Lampadaires, arbres : on les casse en roulant dedans ---------- */
  // Règle : on ne meurt que si on percute plus de 5 fois quelque chose en 5 secondes
  const hitTimes = [];
  st.impact = () => { if (st.cheat.god) return false; const now = performance.now(); hitTimes.push(now); while (hitTimes.length && now - hitTimes[0] > 5000) hitTimes.shift(); const v = getVehicle(); if (v) v.health = Math.max(v.health, 9); if (hitTimes.length > 5) { hitTimes.length = 0; return true; } return false; };
  let lastSp = 0;
  function propHits(dt) {
    const v = getVehicle(); if (!v || G.mode !== 'play') { lastSp = 0; return; }
    lastSp = Math.max(Math.abs(v.speed), lastSp - 9 * dt); const sp = lastSp, kmh = sp * 3.6;   // vitesse « de crête » juste avant le choc
    if (kmh < 40) return;                      // en dessous de 40 km/h, ça rebondit sans rien casser
    const sn = Math.sin(v.cap), cs = Math.cos(v.cap), hw = v.spec.w / 2 + .35, hl = v.spec.l / 2 + .35;
    for (const [kind, i, x, z] of world.propsNear(v.x, v.z, v.spec.l / 2 + 2)) {
      const dx = x - v.x, dz = z - v.z, lx = dx * cs - dz * sn, lz = dx * sn + dz * cs, P = world.props[kind];
      if (Math.abs(lx) > hw + P.r || Math.abs(lz) > hl + P.r) continue;
      const dir = Math.hypot(v.vx || 0, v.vz || 0) > 1 ? [v.vx, v.vz] : [sn * Math.sign(v.speed || 1), cs * Math.sign(v.speed || 1)];
      const tree = kind === 'trees' || kind === 'palms', fast = kmh >= 100;
      world.breakProp(kind, i, dir[0], dir[1], fast ? 2.2 : 1);
      particles.emit(x, tree ? 2.5 : 3, z, tree ? 0x3c7d34 : 0xffd166, tree ? 14 : 10, fast ? 11 : 7, .4, 1.2); sound.thud(); G.shake = Math.max(G.shake, fast ? .9 : .5);
      const k = (tree ? .5 : .78) + (fast ? .12 : 0); v.speed *= k; if (v.vx !== undefined) { v.vx *= k; v.vz *= k; }
      v.damage(sp * (tree ? .6 : .35));
      if (kmh > 200) { toast('💥 Choc mortel à plus de 200 km/h !'); v.speed = 0; if (v.vx !== undefined) v.vx = v.vz = 0; G.shake = 1.4; crime.damagePlayer(999); }
      else { toast(kind === 'signals' ? '🚦 Feu arraché !' : tree ? '🌳 Arbre déraciné !' : '💡 Lampadaire arraché !'); if (st.impact()) blowPlayerCar(); }
      break;
    }
  }

  /* ---------- Mise à jour générale ---------- */
  st.update = (dt, ctl) => {
    punchCool -= dt; st.idle += dt; P().canSwim = true;
    if (st.cheat.police && G.wanted) G.wanted = 0;
    if (st.cheat.god) { if (G.hp < 100) G.hp = 100; const v0 = getVehicle(); if (v0 && v0.health < 60) v0.health = 60; }
    if (ctl.pressed.has('punch') && !st.dying && !st.waking) punch();
    if (!drag && (getVehicle() || st.craft) && st.idle > 2.2) { const k = Math.min(1, dt * 2); st.yaw -= st.yaw * k; st.pitch -= st.pitch * k; }
    mark.visible && (mark.rotation.y += dt, mark.visible = !!st.job);
    for (const c of st.parked) { if (c.knock || c.vx || c.vz) { if (c.tumble(dt, world)) { c.sync(dt); continue; } c.vx = c.vz = 0; } c.group.visible = dist(c, getVehicle() || P()) < 180; }
    updateJob(dt); propHits(dt); world.updateDebris(dt);
  };
  // Pose des bras du joueur pendant un coup de poing (après l'animation de marche)
  st.post = dt => {
    afterWalk(dt);
    if (st.punchT <= 0 || wasSwim) return;
    st.punchT -= dt; const k = Math.sin((1 - Math.max(0, st.punchT) / .26) * Math.PI), pl = P(), [sh, el] = pl.arms[st.arm];
    sh.rotation.x = -1.65 * k; sh.rotation.z = 0; el.rotation.x = -.2 * k;
  };
  st.reset = () => {
    if (st.job) endJob(''); st.craft = null; st.yaw = st.pitch = 0; st.zoom = 1; st.dying = st.waking = null; { const r = P().rig; r.rotation.x = 0; r.position.y = 0; }
    for (const c of crafts) { c.g.position.set(c.home.x, 0, c.home.z); c.g.rotation.set(0, c.home.hd, 0); Object.assign(c, { x: c.home.x, z: c.home.z, hd: c.home.hd, speed: 0, alt: 0, vy: 0, spin: 0 }); c.g.visible = true; }
    wasSwim = false; swimPrev = null;
    for (const d of world.debris) d.t = 101; world.updateDebris(0);
    for (const w of [...walkers]) if (w.isDriver) w.release(w);
    for (const c of traffic) c.frozen = false; st.drivers = 0; setFade('#000', 0, '', .01);
  };
  return st;
}
