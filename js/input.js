// Clavier, tactile (joystick + boutons) et manette
const keys = {}, held = {}, pressed = new Set(), stick = { x: 0, y: 0 };
const ACTIONS = { KeyE: 'use', KeyF: 'use', Tab: 'switch', KeyT: 'switch', KeyC: 'cam', KeyH: 'horn', KeyN: 'radio', KeyR: 'reset', KeyM: 'map', Escape: 'pause', KeyP: 'pause', Space: 'jump' };

export const settings = { autoGas: false, touch: false };
export function initInput() {
  addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT') return;
    keys[e.code] = true;
    if (ACTIONS[e.code] && !e.repeat) pressed.add(ACTIONS[e.code]);
    if (e.code === 'Space' || e.code.startsWith('Arrow') || (e.code === 'Tab' && document.body.classList.contains('playing'))) e.preventDefault();
  });
  addEventListener('keyup', e => keys[e.code] = false);
  addEventListener('blur', release);
  for (const b of document.querySelectorAll('[data-hold],[data-tap]')) {
    const end = () => { if (b.dataset.hold) held[b.dataset.hold] = false; b.classList.remove('on'); };
    b.addEventListener('pointerdown', e => {
      e.preventDefault(); b.setPointerCapture(e.pointerId); b.classList.add('on');
      if (b.dataset.hold) held[b.dataset.hold] = true;
      if (b.dataset.tap) pressed.add(b.dataset.tap);
    });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, end);
  }
  const zone = document.getElementById('stick'), knob = zone.firstElementChild;
  let id = null;
  const move = e => {
    if (e.pointerId !== id) return;
    const r = zone.getBoundingClientRect();
    let x = (e.clientX - r.left - r.width / 2) / (r.width * .35), y = (e.clientY - r.top - r.height / 2) / (r.height * .35);
    const d = Math.hypot(x, y); if (d > 1) { x /= d; y /= d; }
    stick.x = x; stick.y = -y;
    knob.style.transform = `translate(${x * 38}px,${y * 38}px)`;
  };
  zone.addEventListener('pointerdown', e => { e.preventDefault(); id = e.pointerId; zone.setPointerCapture(id); move(e); });
  zone.addEventListener('pointermove', move);
  const stop = e => { if (e.pointerId === id) { id = null; stick.x = stick.y = 0; knob.style.transform = ''; } };
  zone.addEventListener('pointerup', stop); zone.addEventListener('pointercancel', stop);
  addEventListener('contextmenu', e => e.preventDefault());
}
export function release() {
  for (const k in keys) keys[k] = false;
  for (const k in held) held[k] = false;
  stick.x = stick.y = 0; pressed.clear();
}
let padPrev = [];
export function readInput(driving) {
  const k = c => keys[c] ? 1 : 0;
  let x = (k('ArrowRight') || k('KeyD')) - (k('ArrowLeft') || k('KeyA')) + stick.x + (held.right ? 1 : 0) - (held.left ? 1 : 0);
  let y = (k('ArrowUp') || k('KeyW')) - (k('ArrowDown') || k('KeyS'));
  // En voiture, au tactile : joystick pour tourner, pédales pour accélérer et freiner
  y += driving ? (held.gas ? 1 : 0) - (held.rev ? 1 : 0) : stick.y;
  let brake = !!(keys.Space || held.brake), boost = !!(keys.ShiftLeft || keys.ShiftRight || held.boost);
  if (driving && settings.touch && settings.autoGas && !held.rev && !held.brake) y = 1;
  const pad = navigator.getGamepads?.()[0];
  if (pad) {
    const b = i => pad.buttons[i]?.pressed, dz = v => Math.abs(v) > .15 ? v : 0;
    x += dz(pad.axes[0]);
    y += driving ? (pad.buttons[7]?.value || 0) - (pad.buttons[6]?.value || 0) : -dz(pad.axes[1]);
    brake ||= b(1); boost ||= b(0) && driving;
    const map = { 2: 'use', 3: 'cam', 0: 'jump', 9: 'pause', 4: 'radio', 5: 'horn' };
    for (const i in map) { if (b(i) && !padPrev[i]) pressed.add(map[i]); padPrev[i] = b(i); }
  }
  const clamp = v => Math.max(-1, Math.min(1, v));
  const out = { x: clamp(x), y: clamp(y), brake, boost, pressed: new Set(pressed) };
  pressed.clear(); return out;
}
