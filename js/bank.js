// La Banque de Talco : bâtiment visitable (hall, guichets, salle du coffre) pour les braquages
import * as THREE from 'three';

export function buildBank(w, { mat, canvasTexture }, cx, cz) {
  const stone = mat(0xd9d4c7, { roughness: .8 }), stone2 = mat(0xbdb6a6, { roughness: .85 }), steel = mat(0x8b929c, { metalness: .8, roughness: .35 });
  const wood = mat(0x5a3a22, { roughness: .7 }), cash = mat(0x3e8e41, { roughness: .8 }), gold = mat(0xe0b020, { metalness: .9, roughness: .25 });
  const checker = canvasTexture(128, (g, s) => {
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = (x + y) % 2 ? '#e9e4d8' : '#3b3a40'; g.fillRect(x * s / 4, y * s / 4, s / 4, s / 4); }
  });
  checker.repeat.set(8, 8);
  const floor = new THREE.MeshStandardMaterial({ map: checker, roughness: .35, metalness: .1, emissive: 0x1d1a14 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x9ed0e6, transparent: true, opacity: .28, roughness: .1, metalness: .3, depthWrite: false });
  const lamp = new THREE.MeshBasicMaterial({ color: 0xfff1cc });
  const sign = new THREE.MeshStandardMaterial({
    map: canvasTexture(256, (g, s) => {
      g.fillStyle = '#14352b'; g.fillRect(0, 0, s, s); g.strokeStyle = '#e0b020'; g.lineWidth = 6; g.strokeRect(6, 6, s - 12, s - 12);
      g.fillStyle = '#f5d142'; g.font = 'bold 54px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('BANQUE', s / 2, s / 2 - 22);
      g.font = '28px Georgia, serif'; g.fillText('DE TALCO', s / 2, s / 2 + 34);
    }), roughness: .6, emissive: 0x222211,
  });
  const solid = (x0, x1, z0, z1, h = 10) => w.addSolid(cx + x0, cx + x1, cz + z0, cz + z1, h);
  const B = (m, bw, bh, bd, x, y, z, sh = true) => w.box(m, bw, bh, bd, cx + x, y, cz + z, sh);

  // Coque : murs, toit, corniche (la façade sud reste ouverte par une grande porte)
  B(stone, 33, 10, 1, 0, 5, -15.5); solid(-16.5, 16.5, -16, -15);
  for (const s of [-1, 1]) { B(stone, 1, 10, 31, s * 16.5, 5, 0); solid(s * 16.5 - .5, s * 16.5 + .5, -16, 16); B(stone, 12, 10, 1, s * 10.5, 5, 15.5); solid(s * 10.5 - 6, s * 10.5 + 6, 15, 16); }
  B(stone, 9, 2.8, 1, 0, 8.6, 15.5);
  B(stone2, 35, 1, 33, 0, 10.5, 0); B(stone, 36.6, .7, 34.6, 0, 11.35, 0);
  w.put(sign, new THREE.PlaneGeometry(11, 2.4), cx, 8.9, cz + 16.06);
  // Portique : colonnes et marches
  B(stone, 31, .8, 6.6, 0, 7.6, 19.2);
  for (let i = 0; i < 6; i++) {
    const x = -12.5 + i * 5;
    w.put(stone, new THREE.CylinderGeometry(.8, .95, 7.2, 14), cx + x, 3.7, cz + 21, 0, true); solid(x - .8, x + .8, 20.2, 21.8, 7);
  }
  B(stone2, 31, .3, 2.2, 0, .3, 23); B(stone2, 29, .2, 1.8, 0, .22, 24.4);
  // Sol en damier, plafonniers
  B(floor, 32, .12, 30, 0, .26, 0, false);
  for (const x of [-10, 0, 10]) for (const z of [-8, 0, 8]) w.box(lamp, 2.6, .12, .5, cx + x, 9.9, cz + z);
  // Guichets avec vitres et banque d'accueil
  for (const s of [-1, 1]) {
    B(wood, 12, 1.1, 1.4, s * 8, .8, 3); solid(s * 8 - 6, s * 8 + 6, 2.3, 3.7, 1.2);
    B(glass, 12, 1.2, .1, s * 8, 1.95, 3, false);
    B(wood, 2, 1, 2.6, s * 13.5, .8, 8); solid(s * 13.5 - 1, s * 13.5 + 1, 6.7, 9.3, 1.2);
  }
  // Salle du coffre : parois d'acier, porte à ouvrir, liasses et lingots
  for (const s of [-1, 1]) { B(steel, .8, 7, 6.2, s * 7, 3.5, -12); solid(s * 7 - .4, s * 7 + .4, -15, -9, 7); B(steel, 4.8, 7, .8, s * 4.65, 3.5, -9); solid(s * 4.65 - 2.4, s * 4.65 + 2.4, -9.4, -8.6, 7); }
  B(steel, 4.6, 1.8, .8, 0, 6.1, -9);
  B(steel, 14.8, .8, 6.2, 0, 7.2, -12);
  for (const x of [-5, -2.4, 2.4, 5]) { B(cash, 1.5, .8, 1.1, x, .7, -14.2, false); B(cash, 1.5, .8, 1.1, x, 1.5, -14.2, false); }
  B(gold, 1.6, .5, .9, -3.2, 2.2, -14.2, false); B(gold, 1.6, .5, .9, 3.2, 2.2, -14.2, false);
  const vault = new THREE.Group();
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(2.55, 2.55, .7, 28).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x9aa3ad, metalness: .9, roughness: .3 }));
  const rim = new THREE.Mesh(new THREE.TorusGeometry(2.4, .14, 8, 28), new THREE.MeshStandardMaterial({ color: 0x555b63, metalness: .8, roughness: .4 }));
  rim.position.z = .38; vault.add(disc, rim);
  for (let a = 0; a < 3; a++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(2.8, .22, .22), new THREE.MeshStandardMaterial({ color: 0xd8c03a, metalness: .9, roughness: .3 })); sp.position.z = .6; sp.rotation.z = a * Math.PI / 3; vault.add(sp); }
  vault.position.set(cx, 2.55, cz - 8.55); w.scene.add(vault);
  solid(-2.5, 2.5, -9.4, -8.2, 7);
  const doorSolid = w.solids.get(w.key(cx, cz - 8.8)).at(-1);

  // Gyrophares d'alarme sur le toit
  const red = new THREE.MeshStandardMaterial({ color: 0xff2020, emissive: 0xff0000, emissiveIntensity: 0 });
  for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(.45, .55, 1, 10), red); m.position.set(cx + s * 15.5, 12.4, cz + 15); w.scene.add(m); }
  const wallRed = red;
  let alarm = false, opened = 0, openT = 0;
  return {
    pos: { x: cx, z: cz }, door: { x: cx, z: cz + 12 }, hold: { x: cx, z: cz - 5.5 },
    bags: [[-4.2, -12], [0, -13.2], [4.2, -12], [0, -11]].map(([x, z]) => ({ x: cx + x, z: cz + z })),
    set alarm(v) { alarm = v; },
    get alarm() { return alarm; },
    open() { opened = 1; doorSolid.minX = doorSolid.maxX = 1e9; doorSolid.h = 0; },
    reset() { opened = 0; openT = 0; alarm = false; vault.position.x = cx; vault.rotation.z = 0; Object.assign(doorSolid, { minX: cx - 2.5, maxX: cx + 2.5, h: 7 }); wallRed.emissiveIntensity = 0; },
    update(dt) {
      openT += (opened - openT) * Math.min(1, dt * 1.5);
      vault.position.x = cx + openT * 5.4; vault.rotation.z = -openT * 4;
      wallRed.emissiveIntensity = alarm ? (Math.floor(performance.now() / 250) % 2 ? 2.6 : .2) : 0;
    },
  };
}
