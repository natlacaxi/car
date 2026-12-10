// Tous les sons et la musique sont synthétisés : aucun fichier audio à télécharger
const NOTE = n => 440 * Math.pow(2, (n - 69) / 12);
const RADIOS = [
  { nom: 'Néon FM', bpm: 104, bass: [33, 33, 29, 31], chord: [[57, 60, 64], [57, 60, 64], [53, 57, 60], [55, 59, 62]], wave: 'sawtooth' },
  { nom: 'Plage 98', bpm: 88, bass: [36, 41, 38, 43], chord: [[60, 64, 67], [60, 65, 69], [62, 65, 69], [59, 62, 67]], wave: 'triangle' },
  { nom: 'Turbo Beat', bpm: 132, bass: [28, 28, 31, 26], chord: [[52, 55, 59], [52, 55, 59], [55, 59, 62], [50, 54, 57]], wave: 'square' },
];

export class Sound {
  constructor() { this.ctx = null; this.radio = 0; this.step = 0; this.vol = { music: .5, fx: .8 }; this.driving = false; }
  init() {
    if (this.ctx) { this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const c = this.ctx = new AC();
    this.fx = c.createGain(); this.music = c.createGain();
    this.fx.connect(c.destination); this.music.connect(c.destination); this.setVolumes();
    const osc = (type, dest) => { const o = c.createOscillator(); o.type = type; const g = c.createGain(); g.gain.value = 0; o.connect(g).connect(dest); o.start(); return [o, g]; };
    const filter = c.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 600; filter.connect(this.fx);
    [this.engine, this.engineGain] = osc('sawtooth', filter);
    [this.engine2, this.engine2Gain] = osc('square', filter);
    [this.siren, this.sirenGain] = osc('triangle', this.fx);
    this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const loop = (freq) => {
      const s = c.createBufferSource(); s.buffer = this.noise; s.loop = true;
      const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq;
      const g = c.createGain(); g.gain.value = 0; s.connect(f).connect(g).connect(this.fx); s.start(); return g;
    };
    this.skid = loop(1800); this.rainGain = loop(5000);
    this.rumble = loop(110);   // grondement des trains
    // Moteurs d'engins (hélicoptère, avion, bateaux) : une voix commune dont le timbre change selon l'engin
    this.craftMaster = c.createGain(); this.craftMaster.gain.value = 0; this.craftMaster.connect(this.fx);
    const cf = c.createBiquadFilter(); cf.type = 'lowpass'; cf.frequency.value = 900; cf.connect(this.craftMaster);
    [this.craftOsc, this.craftOscGain] = osc('sawtooth', cf);
    const cs = c.createBufferSource(); cs.buffer = this.noise; cs.loop = true;
    this.craftBand = c.createBiquadFilter(); this.craftBand.type = 'bandpass'; this.craftBand.frequency.value = 300;
    this.craftNoise = c.createGain(); this.craftNoise.gain.value = 0;
    cs.connect(this.craftBand).connect(this.craftNoise).connect(this.craftMaster); cs.start();
    this.craftLfo = c.createOscillator(); this.craftLfo.frequency.value = 12; this.craftLfoGain = c.createGain(); this.craftLfoGain.gain.value = 0;
    this.craftLfo.connect(this.craftLfoGain).connect(this.craftNoise.gain); this.craftLfo.start();
    this.next = c.currentTime;
    this.timer = setInterval(() => this.sequence(), 60);
  }
  setVolumes() {
    if (!this.ctx) return;
    this.fx.gain.value = this.vol.fx; this.music.gain.value = this.vol.music * .5;
  }
  changeRadio() { this.radio = (this.radio + 1) % (RADIOS.length + 1); return RADIOS[this.radio]?.nom ?? 'Radio coupée'; }
  tone(freq, dur, type = 'square', gain = .15, delay = 0, dest = this.fx, end) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (end) o.frequency.exponentialRampToValueAtTime(end, t + dur);
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    o.connect(g).connect(dest); o.start(t); o.stop(t + dur + .02);
  }
  burst(dur, freq, gain, delay = 0, dest = this.fx) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay, s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    s.buffer = this.noise; f.type = 'lowpass'; f.frequency.value = freq;
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    s.connect(f).connect(g).connect(dest); s.start(t, Math.random() * .5, dur);
  }
  sequence() {
    const c = this.ctx, r = RADIOS[this.radio];
    if (c.state !== 'running') return;
    if (this.next < c.currentTime) this.next = c.currentTime;
    while (this.next < c.currentTime + .2) {
      if (r) {
        const s = this.step % 16, bar = Math.floor(this.step / 16) % 4, d = this.next - c.currentTime, m = this.music;
        if (s % 4 === 0) this.tone(150, .18, 'sine', .5, d, m, 40);
        if (s % 8 === 4) this.burst(.16, 3500, .3, d, m);
        if (s % 2 === 1) this.burst(.04, 9000, .12, d, m);
        if (s % 2 === 0) this.tone(NOTE(r.bass[bar] + (s % 4 === 2 ? 12 : 0)), .2, 'sawtooth', .16, d, m);
        if (s === 0) for (const n of r.chord[bar]) this.tone(NOTE(n), 1.6, 'triangle', .07, d, m);
        if ([2, 5, 8, 11, 14].includes(s)) this.tone(NOTE(r.chord[bar][(s + bar) % 3] + 12), .15, r.wave, .045, d, m);
      }
      this.step++; this.next += 60 / (r?.bpm ?? 100) / 4;
    }
  }
  update({ rpm, driving, skid, sirenDist, rain, storm = false, paused, craft = null, craftSpeed = 0, trainDist = 999 }) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, set = (p, v) => p.setTargetAtTime(v, t, .06);
    const on = driving && !paused;
    set(this.engine.frequency, 38 + rpm * 150); set(this.engine2.frequency, 19.3 + rpm * 76);
    set(this.engineGain.gain, on ? .05 + rpm * .05 : 0); set(this.engine2Gain.gain, on ? .03 : 0);
    set(this.skid.gain, skid && !paused ? .16 : 0);
    set(this.rainGain.gain, rain && !paused ? (storm ? .085 : .05) : 0);
    const s = !paused && sirenDist < 120 ? .09 * (1 - sirenDist / 120) : 0;
    set(this.sirenGain.gain, s); set(this.siren.frequency, Math.floor(performance.now() / 420) % 2 ? 960 : 720);
    set(this.rumble.gain, !paused && trainDist < 220 ? .28 * (1 - trainDist / 220) : 0);
    const kind = paused ? null : craft, sp = Math.max(0, Math.min(1, craftSpeed));
    set(this.craftMaster.gain, kind ? .6 : 0);
    if (kind) {
      const heli = kind === 'heli', plane = kind === 'plane', jet = kind === 'jetski';
      set(this.craftOsc.frequency, heli ? 58 + sp * 18 : plane ? 85 + sp * 300 : jet ? 70 + sp * 120 : 44 + sp * 60);
      set(this.craftOscGain.gain, heli ? .05 : plane ? .1 : .07);
      set(this.craftBand.frequency, heli ? 240 + sp * 90 : plane ? 700 + sp * 1300 : 450 + sp * 500);
      set(this.craftNoise.gain, heli ? .32 : plane ? .22 + sp * .2 : .16 + sp * .2);
      set(this.craftLfo.frequency, 11 + sp * 5); set(this.craftLfoGain.gain, heli ? .3 : 0);
    }
  }
  thunder() {
    // Roulement grave et bruit filtré, synthétisés sans fichier audio externe.
    this.burst(2.8, 260, .72); this.burst(1.9, 520, .32, .12);
    this.tone(48, 2.4, 'sawtooth', .22, .04, this.fx, 24);
  }
  crash(force) { this.burst(.35, 900, Math.min(.8, force / 30)); this.tone(110, .25, 'square', .12, 0, this.fx, 40); }
  shift() { this.burst(.07, 1600, .22); }
  thud() { this.burst(.12, 600, .35); this.tone(160, .1, 'triangle', .12, 0, this.fx, 70); }
  horn() { this.tone(370, .4, 'square', .12); this.tone(466, .4, 'square', .12); }
  coin() { this.tone(988, .1, 'square', .12); this.tone(1319, .22, 'square', .12, .08); }
  door() { this.burst(.12, 500, .5); }
  footstep() { this.burst(.05, 700, .12); }
  jump() { this.tone(240, .2, 'sine', .15, 0, this.fx, 520); }
  shot() { this.burst(.09, 2200, .5); this.tone(180, .09, 'square', .1, 0, this.fx, 60); }
  yelp() { this.tone(700, .18, 'sawtooth', .06, 0, this.fx, 1100); }
  alert() { this.tone(520, .15, 'sawtooth', .12); this.tone(390, .25, 'sawtooth', .12, .15); }
  win() { [60, 64, 67, 72, 76].forEach((n, i) => this.tone(NOTE(n), .35, 'square', .12, i * .11)); }
  lose() { [67, 63, 60, 55].forEach((n, i) => this.tone(NOTE(n), .4, 'sawtooth', .12, i * .18)); }
  // ---- v39 : nouveaux effets synthétisés ----
  explosion(size = 1) {
    const s = Math.max(.6, Math.min(3.5, size));
    this.burst(.45 + .2 * s, 1800, Math.min(.9, .5 + .12 * s));
    this.burst(1.4 + .5 * s, 280, Math.min(.95, .55 + .12 * s), .03);
    this.tone(78, .9 + .3 * s, 'sawtooth', .26, 0, this.fx, 24);
    this.tone(46, 1.3 + .4 * s, 'sine', .32, .04, this.fx, 19);
    this.burst(.8, 4200, .2, .18);
  }
  whoosh() { this.burst(.14, 2400, .09); }
  punch() { this.burst(.07, 1000, .4); this.tone(135, .1, 'triangle', .22, 0, this.fx, 55); }
  nitro() { this.burst(.55, 4200, .2); this.tone(200, .55, 'sawtooth', .07, 0, this.fx, 820); }
  splash() { this.burst(.4, 1900, .3); this.burst(.6, 650, .2, .05); this.tone(320, .22, 'sine', .07, 0, this.fx, 90); }
  ignition() { this.tone(55, .45, 'sawtooth', .14, 0, this.fx, 130); this.burst(.3, 520, .16); }
  go() { [64, 67, 72].forEach((n, i) => this.tone(NOTE(n), .18, 'square', .09, i * .09)); }
  beep() { this.tone(1500, .05, 'square', .07); }
  trainHorn(d = 0) {
    const g = Math.max(.05, .2 * (1 - d / 260));
    this.tone(196, 1.2, 'sawtooth', g); this.tone(247, 1.2, 'sawtooth', g * .85); this.tone(294, 1.2, 'sawtooth', g * .6, .02);
  }
}
