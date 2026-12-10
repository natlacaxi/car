// v27 : avion de ligne (type Airbus A320), hélicoptère (type Airbus H145, rotor de queue carénage « fenestron ») et yacht à moteur.
// Repère : nez vers +z, haut +y, sol à y = 0 (même contrat que les anciens modèles).
import * as THREE from 'three';
import { bx, cyl, mg, mm, decalMat, extrude } from './vehicles27.js';
import { LOW } from './quality.js';

const seg = n => LOW ? Math.max(8, n >> 1) : n;
const V2 = pts => pts.map(([a, b]) => new THREE.Vector2(a, b));
/** Aile / empennage horizontal : plan vu de dessus (x = envergure, y = z monde), épaisseur t vers le bas depuis y = 0. */
function wingGeo(rootLE, span, rootChord, tipChord, sweep, t) {
  const s = new THREE.Shape(); s.moveTo(0, rootLE); s.lineTo(span, rootLE - sweep); s.lineTo(span, rootLE - sweep - tipChord); s.lineTo(0, rootLE - rootChord); s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false }).rotateX(Math.PI / 2);
}
/** Plan vertical (dérive) : x = z monde, y = hauteur ; épaisseur t centrée sur x = 0. */
function finGeo(pts, t) {
  const s = new THREE.Shape(); pts.forEach(([z, y], i) => i ? s.lineTo(z, y) : s.moveTo(z, y)); s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(t / 2, 0, 0);
}
const mirrorX = g => { const c = g.clone(); c.scale(-1, 1, 1); return c; };

/* ============================================================ AVION DE LIGNE — type Airbus A320 ============================================================ */
export function airlinerParts({ body = 0xf6f7f9, accent = 0x1d4ed8, brand = 'AIRBUS' } = {}) {
  const parts = [], y0 = 3.0, R = 1.5, P = (geo, d) => parts.push({ geo, mat: mm(d) });
  const white = { c: body, r: .3, m: .25 }, acc = { c: accent, r: .38, m: .2 }, dark = { c: 0x1a2029, r: .5, m: .2 }, glass = { c: 0x1b2f45, r: .05, m: .95 },
    metal = { c: 0xcfd4db, r: .28, m: .8 }, grey = { c: 0xa4acb6, r: .5, m: .2 }, tyre = { c: 0x16181c, r: .9, m: 0 };
  // Fuselage lisse, ventre gris, queue colorée, bande de livrée
  const fp = [[.03, -13.2], [.3, -12.9], [.62, -12.0], [.96, -10.5], [1.26, -8.5], [1.43, -6.5], [1.5, -4], [1.5, 7.6], [1.46, 9.2], [1.34, 10.6], [1.12, 11.8], [.82, 12.6], [.45, 13.05], [.04, 13.3]];
  P(new THREE.LatheGeometry(V2(fp), seg(32)).rotateX(Math.PI / 2).translate(0, y0, 0), white);
  P(new THREE.LatheGeometry(V2(fp.slice(0, 5).map(([r, z]) => [r + .014, z])), seg(32)).rotateX(Math.PI / 2).translate(0, y0, 0), acc);
  const arc = (z0, z1, t0, tl, rr, d) => { const g = new THREE.CylinderGeometry(rr, rr, z1 - z0, seg(32), 1, true, t0, tl).rotateX(Math.PI / 2).translate(0, y0, (z0 + z1) / 2); P(g, d); };
  arc(-4, 7.6, -.95, 1.9, R + .012, grey);
  arc(-4, 7.4, 1.83, .16, R + .014, acc); arc(-4, 7.4, -1.99, .16, R + .014, acc);
  // Hublots, portes, cockpit
  const win = []; for (let z = -7.4; z <= 9.1; z += .86) for (const sd of [-1, 1]) win.push(bx(.05, .3, .42, sd * 1.428, y0 + .5, z));
  win.push(bx(.55, .34, .05, .42, y0 + .62, 11.55, -.5, .5), bx(.55, .34, .05, -.42, y0 + .62, 11.55, -.5, -.5));
  for (const sd of [-1, 1]) win.push(bx(.04, .3, .55, sd * 1.22, y0 + .62, 10.7));
  P(mg(win), glass);
  const seam = []; for (const z of [9.6, 5.4, -4.6, -8.6]) for (const sd of [-1, 1]) seam.push(bx(.03, 1.5, .05, sd * 1.505, y0 - .1, z), bx(.03, .05, .9, sd * 1.505, y0 + .65, z + .45), bx(.03, .05, .9, sd * 1.505, y0 - .85, z + .45));
  P(mg(seam), { c: 0xb9c0c9, r: .6 });
  P(mg([bx(.1, .5, .1, 0, y0 + 1.47, -1.0, 0, 0, 0), bx(.5, .1, .5, 0, y0 - 1.5, 3.0)]), dark);                     // antenne, feu anticollision ventral
  // Ailes en flèche avec dièdre, volets, saumons (winglets)
  const wing = wingGeo(3.4, 12.0, 5.0, 1.5, 5.6, .28).rotateZ(.05).translate(0, y0 - .95, 0);
  P(wing, white); P(mirrorX(wing), white);
  for (const sd of [-1, 1]) {
    const tip = y0 - .95 + Math.sin(.05) * 12 + .15;
    const wl = bx(.08, 1.5, 1.2, sd * 12.05, tip + .75, -3.4, 0, 0, sd * -.15); P(wl, acc);
    P(bx(.06, .16, 3.4, sd * 6.5, y0 - .78, -1.35), grey);
    // Réacteurs sous voilure : nacelle, entrée d'air, fan, tuyère, pylône
    const ex = sd * 4.7, ey = 1.3;
    P(new THREE.LatheGeometry(V2([[.45, -1.9], [.62, -1.7], [.82, -1.1], [.9, 0], [.88, 1.0], [.84, 1.5], [.78, 1.7]]), seg(24)).rotateX(Math.PI / 2).translate(ex, ey, 1.3), metal);
    P(new THREE.CylinderGeometry(.74, .74, .12, seg(24)).rotateX(Math.PI / 2).translate(ex, ey, 3.0), dark);
    P(new THREE.ConeGeometry(.2, .55, seg(12)).rotateX(Math.PI / 2).translate(ex, ey, 3.15), metal);
    P(new THREE.CylinderGeometry(.5, .35, 1.0, seg(14)).rotateX(Math.PI / 2).translate(ex, ey, -.9), dark);
    P(new THREE.TorusGeometry(.8, .04, 6, seg(24)).translate(ex, ey, 2.95), acc);
    P(bx(.32, .7, 2.8, ex, ey + .85, .7), white);
  }
  // Empennage : dérive colorée, gouverne, plans horizontaux
  P(finGeo([[-8.2, y0 + .9], [-11.4, y0 + 5.6], [-13.0, y0 + 5.6], [-12.9, y0 + .8]], .22), acc);
  P(bx(.05, 3.6, .08, 0, y0 + 3.3, -12.55), dark);
  const hs = wingGeo(-10.3, 4.8, 2.6, 1.0, 2.4, .16).translate(0, y0 + .55, 0); P(hs, white); P(mirrorX(hs), white);
  // Train d'atterrissage : jambes, roues jumelées, trappes
  for (const sd of [-1, 1]) {
    P(cyl(.09, .11, 1.5, sd * 3.0, y0 - .85, -.6, 'y', 8), grey);
    for (const o of [-.28, .28]) P(cyl(.56, .56, .3, sd * 3.0 + o * 1.0, .56, -.6, 'x', seg(16)), tyre);
    P(cyl(.12, .12, .6, sd * 3.0, .56, -.6, 'x', 8), metal);
  }
  P(cyl(.08, .09, 1.5, 0, y0 - .75, 9.4, 'y', 8), grey);
  for (const o of [-.2, .2]) P(cyl(.36, .36, .22, o, .36, 9.4, 'x', seg(14)), tyre);
  // Carénage ventral et marques
  P(new THREE.SphereGeometry(1, seg(16), seg(10)).scale(1.35, .55, 5.2).translate(0, y0 - 1.32, .5), grey);
  const dc = (o, x, y, z, ry) => { const g = new THREE.PlaneGeometry(o.w, o.h).rotateY(ry).translate(x, y, z); parts.push({ geo: g, mat: decalMat(o) }); };
  for (const sd of [-1, 1]) dc({ text: brand, w: 5.4, h: .62, fg: '#' + new THREE.Color(accent).getHexString() }, sd * (R + .03), y0 - .12, 5.6, sd * Math.PI / 2);
  for (const sd of [-1, 1]) dc({ text: 'A320', w: 1.1, h: .3, fg: '#' + new THREE.Color(accent).getHexString() }, sd * (R + .03), y0 - .12, -2.2, sd * Math.PI / 2);
  for (const sd of [-1, 1]) dc({ text: brand, w: 2.8, h: .4, fg: '#ffffff' }, sd * .13, y0 + 3.5, -11.1, sd * Math.PI / 2);
  return { parts, y0 };
}
export function buildAirliner(opts) {
  const g = new THREE.Group();
  for (const { geo, mat } of airlinerParts(opts).parts) { const m = new THREE.Mesh(geo, mat); m.castShadow = true; g.add(m); }
  return g;
}

/* ============================================================ HÉLICOPTÈRE — type Airbus H145 ============================================================ */
export function buildHeliModel(color = 0xd62839, trim = 0xf4f5f7) {
  const g = new THREE.Group(), std = (d) => mm(d);
  const body = std({ c: color, r: .32, m: .3 }), tr = std({ c: trim, r: .35, m: .25 }), dk = std({ c: 0x1c2330, r: .5, m: .3 }), gl = std({ c: 0x1b3550, r: .04, m: .95 }), metal = std({ c: 0xcfd4db, r: .3, m: .8 });
  const add = (geo, m, x = 0, y = 0, z = 0, par = g) => { const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); me.castShadow = true; par.add(me); return me; };
  // Cabine : profil latéral extrudé (flancs plats, arêtes arrondies), nez vitré incliné, portes coulissantes
  const cb = new THREE.Shape();
  cb.moveTo(-1.48, 1.07); cb.lineTo(2.0, 1.07); cb.lineTo(2.53, 1.35); cb.lineTo(2.53, 1.9); cb.lineTo(1.45, 2.78); cb.lineTo(-1.0, 2.78); cb.lineTo(-1.48, 2.5); cb.closePath();
  add(extrude(cb, 2.2, .22), body);
  add(extrude(new THREE.Shape().moveTo(-1.4, .9).lineTo(1.9, .9).lineTo(2.3, 1.12).lineTo(-1.4, 1.12).closePath(), 1.9, .06), tr);        // bandeau blanc de soubassement
  add(mg([bx(1.85, 1.2, .05, 0, 2.53, 2.15, -.886).translate(0, 0, 0), bx(.05, .7, 1.1, 1.115, 2.32, 1.45), bx(.05, .7, 1.1, -1.115, 2.32, 1.45), bx(.05, .62, .95, 1.115, 2.3, -.35), bx(.05, .62, .95, -1.115, 2.3, -.35)]), gl);
  add(mg([bx(.03, 1.25, .04, 1.12, 1.82, .55), bx(.03, 1.25, .04, -1.12, 1.82, .55), bx(.03, 1.25, .04, 1.12, 1.82, -.95), bx(.03, 1.25, .04, -1.12, 1.82, -.95), bx(.03, .04, 1.5, 1.12, 1.2, -.2), bx(.03, .04, 1.5, -1.12, 1.2, -.2), bx(.9, .03, .04, 0, 2.25, -1.52), bx(.05, 1.15, .04, 0, 1.75, -1.52)]), dk);
  // Capot moteurs, mât, boîte de transmission
  add(mg([cyl(.3, .3, 2.5, .4, 3.0, -.5, 'z', 14), cyl(.3, .3, 2.5, -.4, 3.0, -.5, 'z', 14), bx(.7, .36, 2.3, 0, 3.0, -.5)]), body);
  add(mg([bx(.3, .16, 1.0, .4, 3.2, 1.0).translate(0, -.05, 0), bx(.3, .16, 1.0, -.4, 3.2, 1.0).translate(0, -.05, 0)]), dk);
  add(new THREE.CylinderGeometry(.3, .46, .55, seg(14)), dk, 0, 3.62, -.2);
  add(new THREE.CylinderGeometry(.09, .09, .4, 8), metal, 0, 4.0, -.2);
  // Poutre de queue effilée, plan horizontal à dérives, fenestron
  add(new THREE.CylinderGeometry(.2, .55, 4.8, seg(16)).rotateX(Math.PI / 2), body, 0, 2.5, -3.95);
  add(bx(2.2, .08, .75, 0, 2.55, -5.7), tr); add(bx(.07, .62, .75, 1.1, 2.55, -5.7), tr); add(bx(.07, .62, .75, -1.1, 2.55, -5.7), tr);
  add(bx(.14, 1.0, .95, 0, 3.4, -6.3, .3), body); add(bx(.14, .8, .8, 0, 2.05, -6.25, -.2), body);
  add(new THREE.CylinderGeometry(.62, .62, .4, seg(24), 1, true).rotateZ(Math.PI / 2), tr, 0, 2.75, -6.45);
  add(new THREE.TorusGeometry(.62, .05, 6, seg(24)).rotateY(Math.PI / 2), tr, 0, 2.75, -6.45);
  add(new THREE.SphereGeometry(.1, 8, 6), std({ c: 0xff2020, e: 0xff2020, ei: 2.5 }), 0, 2.2, -4.4);                    // feu anticollision
  // Patins avec traverses, phare de nez
  for (const s of [-1, 1]) {
    add(new THREE.CylinderGeometry(.06, .06, 4.3, 8).rotateX(Math.PI / 2), dk, s * 1.12, .35, .5);
    add(new THREE.CylinderGeometry(.06, .06, .5, 8).rotateX(Math.PI / 2 - .6), dk, s * 1.12, .55, 2.75);
    for (const zz of [-.5, 1.6]) add(bx(.08, 1.15, .08, 0, 0, 0), dk, s * 1.05, .92, zz).rotation.z = s * .2;
  }
  add(new THREE.SphereGeometry(.14, 10, 8), std({ c: 0xfff6d0, e: 0xfff1b0, ei: 1.6 }), 0, 1.35, 2.7);
  // Rotor principal à quatre pales, rotor de queue en fenestron (9 pales)
  const rotor = new THREE.Group(); rotor.position.set(0, 4.05, -.2); g.add(rotor);
  add(new THREE.CylinderGeometry(.3, .38, .22, 12), dk, 0, 0, 0, rotor);
  for (let k = 0; k < 4; k++) { const bl = add(new THREE.BoxGeometry(.34, .05, 4.9), dk, 0, 0, 0, rotor); bl.position.set(Math.sin(k * Math.PI / 2) * 2.45, 0, Math.cos(k * Math.PI / 2) * 2.45); bl.rotation.y = k * Math.PI / 2; add(new THREE.BoxGeometry(.36, .052, .5), tr, 0, 0, 0, rotor).position.copy(bl.position).addScaledVector(new THREE.Vector3(Math.sin(k * Math.PI / 2), 0, Math.cos(k * Math.PI / 2)), 2.0); }
  const trotor = new THREE.Group(); trotor.position.set(0, 2.75, -6.45); trotor.rotation.order = 'YXZ'; trotor.rotation.y = Math.PI / 2; g.add(trotor);   // tourne autour de l'axe latéral (x)
  add(new THREE.CylinderGeometry(.09, .09, .12, 8).rotateX(Math.PI / 2), dk, 0, 0, 0, trotor);
  for (let k = 0; k < 9; k++) { const a = k * Math.PI * 2 / 9, bl = add(new THREE.BoxGeometry(.5, .08, .025), dk, Math.cos(a) * .32, Math.sin(a) * .32, 0, trotor); bl.rotation.z = a; }
  // Livrée
  const dcs = (o, x, y, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(o.w, o.h), decalMat(o)); m.position.set(x, y, z); m.rotation.y = ry; g.add(m); };
  for (const s of [-1, 1]) {
    dcs({ text: 'AIRBUS', w: 1.7, h: .3, fg: '#ffffff' }, s * 1.225, 1.6, -.25, s * Math.PI / 2);
    dcs({ text: 'H145', w: .9, h: .22, fg: '#ffffff' }, s * .47, 2.45, -3.7, s * Math.PI / 2);
  }
  return { g, rotors: [rotor, trotor] };
}

/* ============================================================ YACHT À MOTEUR ============================================================ */
export function buildYachtModel({ hull = 0xf4f4f4, accent = 0x1f3a5f, name = 'ATLANTIC' } = {}) {
  const g = new THREE.Group(), std = d => mm(d);
  const add = (geo, m, x = 0, y = 0, z = 0) => { const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); me.castShadow = true; g.add(me); return me; };
  const white = std({ c: 0xf6f7f9, r: .35, m: .2 }), hm = std({ c: hull, r: .3, m: .25 }), am = std({ c: accent, r: .4, m: .2 }), teak = std({ c: 0x9a6b3f, r: .7, m: 0 }), dk = std({ c: 0x1c2330, r: .5, m: .3 }),
    gl = std({ c: 0x1b3550, r: .04, m: .95 }), chrome = std({ c: 0xdfe4ea, r: .18, m: 1 }), cushion = std({ c: 0xf1ece0, r: .8, m: 0 });
  const plan = new THREE.Shape(); plan.moveTo(-1.6, -6); plan.lineTo(1.6, -6); plan.lineTo(1.85, -1.5); plan.quadraticCurveTo(1.85, 2.8, .0, 7.2); plan.quadraticCurveTo(-1.85, 2.8, -1.85, -1.5); plan.closePath();
  const hullG = d => new THREE.ExtrudeGeometry(plan, { depth: d, bevelEnabled: true, bevelThickness: .08, bevelSize: .08, bevelSegments: 2, curveSegments: seg(14) }).rotateX(Math.PI / 2);
  add(hullG(.9), hm, 0, .72, 0);                                          // coque : y de −0,18 à 0,72
  add(hullG(.32), std({ c: 0x7a1f1f, r: .6, m: .2 }), 0, -.18, 0).scale.set(.985, 1, .985);   // carène antifouling
  const stripe = add(new THREE.ExtrudeGeometry(plan, { depth: .1, bevelEnabled: false, curveSegments: seg(14) }).rotateX(Math.PI / 2), am, 0, .5, 0); stripe.scale.set(1.045, 1, 1.012);
  add(new THREE.ExtrudeGeometry(plan, { depth: .05, bevelEnabled: false, curveSegments: seg(14) }).rotateX(Math.PI / 2), teak, 0, .8, 0).scale.set(.9, 1, .93);   // pont en teck
  // Cabine : profil latéral extrudé, baies vitrées, pare-brise, fly
  const cab = new THREE.Shape(); cab.moveTo(-3.6, .9); cab.lineTo(-3.6, 1.8); cab.quadraticCurveTo(-3.6, 2.1, -3.3, 2.1); cab.lineTo(.8, 2.1); cab.lineTo(1.9, 1.35); cab.lineTo(2.2, .9); cab.closePath();
  add(extrude(cab, 2.5, .08), white);
  add(mg([bx(.05, .5, 3.4, 1.27, 1.55, -1.5), bx(.05, .5, 3.4, -1.27, 1.55, -1.5), bx(2.1, .7, .05, 0, 1.76, 1.545, -.95), bx(1.9, .45, .05, 0, 1.55, -3.66)]), gl);
  add(mg([bx(2.2, .14, 2.8, 0, 2.18, -2.0), bx(1.7, .55, 1.4, 0, 2.5, -2.3)]), white);                    // toit et poste de pilotage supérieur
  add(mg([bx(1.6, .42, .05, 0, 2.62, -1.58, -.4), bx(.05, .36, 1.1, .86, 2.6, -2.3), bx(.05, .36, 1.1, -.86, 2.6, -2.3)]), gl);
  // Mât radar, antennes, balcon d'étrave, plage arrière, moteurs hors-bord, coussins
  add(mg([cyl(.05, .05, 1.6, .85, 3.05, -3.1, 'y', 6), cyl(.05, .05, 1.6, -.85, 3.05, -3.1, 'y', 6), bx(1.8, .06, .06, 0, 3.8, -3.1)]), dk);
  add(new THREE.SphereGeometry(.22, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), white, 0, 3.85, -3.1);
  add(cyl(.015, .015, 1.0, .3, 3.0, -2.2, 'y', 5), dk); add(cyl(.015, .015, 1.4, -.35, 3.1, -2.4, 'y', 5), dk);
  const rail = []; for (let i = 0; i < 6; i++) { const t = i / 5, zz = 2.4 + t * 3.6, xx = (1 - t * t) * 1.62 * (1 - t * .15); for (const sd of [-1, 1]) rail.push(cyl(.025, .025, .5, sd * xx, 1.05, zz, 'y', 6)); }
  add(mg(rail), chrome); add(mg([bx(.04, .04, 3.4, 1.7, 1.28, 3.8, 0, -.18), bx(.04, .04, 3.4, -1.7, 1.28, 3.8, 0, .18)]), chrome);
  add(bx(2.9, .1, 1.0, 0, .55, -6.55), teak); add(mg([bx(.42, .9, .5, .85, .3, -6.55), bx(.42, .9, .5, -.85, .3, -6.55)]), dk);
  add(mg([bx(2.2, .3, .9, 0, .98, -4.8), bx(2.2, .3, .35, 0, 1.3, -5.2)]), cushion);
  add(bx(.3, .12, .3, 0, .88, 6.2), chrome);
  // Livrée : nom sur la coque, feux de navigation
  for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(3.2, .36), decalMat({ text: name, w: 3.2, h: .36, fg: new THREE.Color(hull).r > .8 ? '#1f3a5f' : '#ffffff' })); m.position.set(s * 1.97, .28, 1.2); m.rotation.y = s * Math.PI / 2; g.add(m); }
  add(new THREE.SphereGeometry(.07, 8, 6), std({ c: 0x00d060, e: 0x00d060, ei: 2 }), 1.0, 1.0, 4.6); add(new THREE.SphereGeometry(.07, 8, 6), std({ c: 0xff2020, e: 0xff2020, ei: 2 }), -1.0, 1.0, 4.6);
  return g;
}

/* Prévisualisation (outil de contrôle visuel) */
export function preview(kind, scene) {
  if (kind === 'plane') { const g = buildAirliner(); scene.add(g); return { g, size: 25, cy: 3 }; }
  if (kind === 'heli') { const o = buildHeliModel(); scene.add(o.g); return { g: o.g, size: 9, cy: 2.4 }; }
  const g = buildYachtModel(); g.position.y = .3; scene.add(g); return { g, size: 13, cy: 1.2 };
}
