// Grand aéroport : terminal vitré, deuxième piste, tarmac, avions de ligne garés, balisage lumineux, héliport, citernes
import * as THREE from 'three';

export function buildAirportPlus(w, { mat, canvasTexture }) {
  const AX = 1100, AZ = 250;
  const M = (c, o = {}) => mat(c, { roughness: .8, ...o });
  const asphalt = M(0x3b3e45), dark = M(0x23262d), white = M(0xeeeeee), yellow = M(0xf2c53d), steel = M(0x9aa3ad, { metalness: .6, roughness: .35 });
  const B = (m, bw, bh, bd, x, y, z, sh = true) => w.box(m, bw, bh, bd, x, y, z, sh);
  const S = (x0, x1, z0, z1, h) => w.addSolid(x0, x1, z0, z1, h);
  const glass = new THREE.MeshStandardMaterial({ color: 0x7fb4d6, roughness: .08, metalness: .8, envMapIntensity: 1.4 });
  const lamp = new THREE.MeshBasicMaterial({ color: 0xfff2c0 }), lampRed = new THREE.MeshBasicMaterial({ color: 0xff3b30 }), lampGreen = new THREE.MeshBasicMaterial({ color: 0x35e07a });
  const out = { landmarks: [], terminal: { x: AX, z: AZ + 180 }, helipad: { x: AX - 215, z: AZ + 135 } };

  // Deuxième piste (parallèle, au nord) et liaisons de roulage
  const R2 = AZ - 140;
  B(asphalt, 460, .06, 30, AX - 20, .04, R2);
  for (let u = -210; u < 210; u += 16) B(white, 8, .08, .7, AX - 20 + u, .09, R2);
  for (let i = 0; i < 6; i++) { B(white, 1.1, .08, 12, AX - 20 - 224, .09, R2 - 11 + i * 4.4); B(white, 1.1, .08, 12, AX - 20 + 224, .09, R2 - 11 + i * 4.4); }
  B(asphalt, 24, .05, 140, AX - 150, .04, (AZ + R2) / 2); B(asphalt, 24, .05, 140, AX + 130, .04, (AZ + R2) / 2);
  B(yellow, .5, .08, 140, AX - 150, .09, (AZ + R2) / 2, false); B(yellow, .5, .08, 140, AX + 130, .09, (AZ + R2) / 2, false);
  // Balisage lumineux le long des deux pistes
  for (const [cz, len, cx] of [[AZ, 520, AX], [R2, 460, AX - 20]]) for (let u = -len / 2; u <= len / 2; u += 24) for (const s of [-1, 1]) B(u < -len / 2 + 30 ? lampGreen : u > len / 2 - 30 ? lampRed : lamp, .5, .25, .5, cx + u, .2, cz + s * 17, false);

  // Tarmac et plan de parking des avions
  B(asphalt, 230, .05, 78, AX, .04, AZ + 138); B(asphalt, 30, .05, 40, AX - 150, .04, AZ + 90);
  for (let i = -2; i <= 2; i++) B(yellow, .4, .08, 40, AX + i * 46, .09, AZ + 138, false);
  B(yellow, 230, .08, .4, AX, .09, AZ + 130, false);

  // Terminal : grand volume vitré, auvent, enseigne, passerelles
  const tz = AZ + 190, tw = 170, td = 40, th = 16;
  B(M(0xe9eef2), tw, th, td, AX, th / 2, tz); B(glass, tw - 4, th - 4, .6, AX, th / 2 + .5, tz - td / 2 - .15); B(glass, tw - 4, 8, .6, AX, 5, tz + td / 2 + .2);
  B(M(0x2f3a4a, { metalness: .5 }), tw + 8, 1.2, td + 8, AX, th + .6, tz); B(M(0xd2d8de), tw - 10, 3, td - 10, AX, th + 2.4, tz);
  for (let x = -tw / 2 + 6; x < tw / 2; x += 8) B(steel, .6, th + 1, .6, AX + x, (th + 1) / 2, tz - td / 2 - 1.4);
  B(M(0x2f3a4a, { metalness: .5 }), tw - 20, .6, 7, AX, 9, tz + td / 2 + 4); for (const x of [-60, -20, 20, 60]) B(steel, .5, 9, .5, AX + x, 4.5, tz + td / 2 + 7);
  S(AX - tw / 2, AX + tw / 2, tz - td / 2, tz + td / 2, th);
  const sign = new THREE.MeshStandardMaterial({ map: canvasTexture(1024, (g, s) => { g.fillStyle = '#0b3a6b'; g.fillRect(0, 0, s, s / 4); g.fillStyle = '#fff'; g.font = `bold ${s / 11}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('AÉROPORT INTERNATIONAL DE TALCO', s / 2, s / 8); }), emissive: 0x223344, roughness: .5 });
  w.put(sign, new THREE.PlaneGeometry(90, 90 / 4 * 1), AX, th + 5, tz + td / 2 + .8, 0);
  for (const x of [-52, -17, 17, 52]) { B(M(0xb8bfc7), 5, 4.2, 28, AX + x, 4.8, tz - td / 2 - 15, true); B(glass, 5.2, 2, 4, AX + x, 5.2, tz - td / 2 - 29.5, false); }

  // Avions de ligne garés au tarmac (carlingue lisse, ailes en flèche, réacteurs, dérive colorée)
  const pal = [0x1d4ed8, 0xdc2626, 0x0f766e, 0x7c3aed];
  const airliner = (x, z, ry, accent) => {
    const body = M(0xf6f7f9, { roughness: .35, metalness: .3 }), acc = M(accent, { roughness: .4 }), dk = M(0x1c2330), engM = M(0xc9ced6, { metalness: .6, roughness: .3 });
    const prof = [[.05, -19], [.6, -17.8], [1.5, -14], [2.3, -8], [2.7, 0], [2.7, 10], [2.3, 15], [1.5, 18.2], [.05, 19.6]].map(([r, y]) => new THREE.Vector2(r, y));
    const parts = [[body, new THREE.LatheGeometry(prof, 20).rotateX(Math.PI / 2).translate(0, 3.2, 0)], [acc, new THREE.CylinderGeometry(2.72, 2.72, 3, 20, 1, true).rotateX(Math.PI / 2).translate(0, 3.2, 3)]];
    const wing = new THREE.Shape(); wing.moveTo(0, 2.4); wing.lineTo(17, -4.5); wing.lineTo(17, -6.2); wing.lineTo(0, -3.8); wing.closePath();
    for (const s of [-1, 1]) {
      const wg = new THREE.ExtrudeGeometry(wing, { depth: .35, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, 2.4, 1); if (s < 0) wg.scale(-1, 1, 1);
      parts.push([body, wg]);
      parts.push([engM, new THREE.CylinderGeometry(1.15, 1.0, 4.2, 14).rotateX(Math.PI / 2).translate(s * 7.2, 1.7, 1.8)]); parts.push([dk, new THREE.CylinderGeometry(.95, .95, .3, 14).rotateX(Math.PI / 2).translate(s * 7.2, 1.7, 3.95)]);
      parts.push([acc, new THREE.BoxGeometry(.25, 2.2, 2).translate(s * 17, 3.2, -5.4)]);
      const st = new THREE.Shape(); st.moveTo(0, 1.6); st.lineTo(6.5, -1.4); st.lineTo(6.5, -2.6); st.lineTo(0, -1.8); st.closePath();
      const sg = new THREE.ExtrudeGeometry(st, { depth: .22, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, 3.6, -16); if (s < 0) sg.scale(-1, 1, 1); parts.push([body, sg]);
      for (let k = 0; k < 14; k++) parts.push([dk, new THREE.BoxGeometry(.06, .45, .6).translate(s * 2.72, 4.1, -9 + k * 1.2)]);
      parts.push([dk, new THREE.CylinderGeometry(.5, .5, .5, 10).rotateZ(Math.PI / 2).translate(s * 2.2, .5, 2)]);
    }
    const fin = new THREE.Shape(); fin.moveTo(0, 0); fin.lineTo(0, 6.5); fin.lineTo(-3.4, 6.5); fin.lineTo(-6, 0); fin.closePath();
    parts.push([acc, new THREE.ExtrudeGeometry(fin, { depth: .3, bevelEnabled: false }).translate(0, 0, -.15).rotateY(-Math.PI / 2).translate(0, 5.3, -12.4)]);
    parts.push([dk, new THREE.BoxGeometry(2, .7, 2.2).translate(0, 4.3, 17)]); parts.push([dk, new THREE.CylinderGeometry(.35, .35, .5, 10).rotateZ(Math.PI / 2).translate(0, .4, 14)]);
    for (const [m, g] of parts) w.put(m, g, x, 0, z, ry, true);
    S(x - 20, x + 20, z - 20, z + 20, 12);
  };
  [-69, -23, 23, 69].forEach((dx, i) => airliner(AX + dx, AZ + 150, Math.PI, pal[i]));

  // Héliport : plateforme, H peint, cercle jaune, manche à air
  const hp = out.helipad;
  B(M(0x4a4d55), 30, .1, 30, hp.x, .06, hp.z); B(yellow, 24, .12, .6, hp.x, .13, hp.z - 12, false); B(yellow, 24, .12, .6, hp.x, .13, hp.z + 12, false); B(yellow, .6, .12, 24, hp.x - 12, .13, hp.z, false); B(yellow, .6, .12, 24, hp.x + 12, .13, hp.z, false);
  B(white, 1.2, .14, 9, hp.x - 3.2, .15, hp.z, false); B(white, 1.2, .14, 9, hp.x + 3.2, .15, hp.z, false); B(white, 6.4, .14, 1.2, hp.x, .15, hp.z, false);
  for (const [dx, dz] of [[-15, -15], [15, -15], [-15, 15], [15, 15]]) B(lampGreen, .5, .3, .5, hp.x + dx, .25, hp.z + dz, false);
  w.put(M(0xd2d6dc), new THREE.CylinderGeometry(.12, .12, 9, 8), hp.x + 20, 4.5, hp.z - 18, 0, true); w.put(M(0xff7a1a), new THREE.ConeGeometry(.9, 3.6, 10, 1, true).rotateZ(-Math.PI / 2), hp.x + 21.8, 8.6, hp.z - 18, 0.4, false);

  // Citernes, parking du terminal et véhicules de piste
  for (const dx of [0, 10, 20]) { w.put(M(0xdfe3e8, { metalness: .4 }), new THREE.CylinderGeometry(4.2, 4.2, 12, 16).rotateZ(Math.PI / 2), AX + 250 + dx * 0, 4.4, AZ + 120 + dx * 1.6, 0, true); S(AX + 245, AX + 255, AZ + 115 + dx * 1.6, AZ + 125 + dx * 1.6, 8); }
  B(asphalt, 140, .05, 46, AX, .04, tz + 48); for (let x = -64; x <= 64; x += 4.2) B(white, .12, .07, 5.2, AX + x, .09, tz + 40, false);
  out.landmarks.push({ name: 'Terminal de l’aéroport', x: AX, z: tz + td / 2 + 6 }, { name: 'Héliport', x: hp.x, z: hp.z }, { name: 'Piste nord', x: AX - 20, z: R2 });
  return out;
}
