'use strict';
// ============================================================
//  CORE: global state, RNG, math helpers, audio, input
// ============================================================
const G = {
  state: 'title',          // title | char | intro | play | paused | dead | win | dialog | inv | loot | choice | peephole
  floor: 13,
  time: 0,
  settings: { sens: 1.0, vol: 0.7, fov: 75 },
  stats: { kills: 0, shots: 0, saved: 0, looted: 0, start: 0, punches: 0, flirts: 0 },
};

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
class RNG {
  constructor(seed) { this.f = mulberry32(seed >>> 0); }
  next() { return this.f(); }
  range(a, b) { return a + (b - a) * this.f(); }
  int(a, b) { return Math.floor(a + (b - a + 1) * this.f()); }
  chance(p) { return this.f() < p; }
  pick(arr) { return arr[Math.floor(this.f() * arr.length)]; }
  weighted(obj) { // {key: weight}
    let tot = 0; for (const k in obj) tot += obj[k];
    let r = this.f() * tot;
    for (const k in obj) { r -= obj[k]; if (r <= 0) return k; }
    return Object.keys(obj)[0];
  }
  shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.f() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
}
const R = new RNG(Date.now() & 0xffffffff); // non-deterministic runtime rng

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const dist2 = (ax, az, bx, bz) => { const dx = ax - bx, dz = az - bz; return Math.sqrt(dx * dx + dz * dz); };
function angDiff(a, b) { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; }
function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

// ---------------- AUDIO (all synthesized) ----------------
// ---------------- FILES ----------------
// Opened by double-click (file://) the browser will not let the game read separate files, so the same files come packed in a script instead (tools/bundle.js)
const BUNDLE = {}, PACKED = location.protocol === 'file:', _packs = {};
function loadPack(dir) { return _packs[dir] || (_packs[dir] = new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'assets/bundle/' + dir + '.js?v=1'; s.onload = ok; s.onerror = () => no(new Error('no bundle: ' + dir)); document.head.appendChild(s); })); }
async function assetBytes(dir, f) { // -> ArrayBuffer
  if (!PACKED) { const r = await fetch('assets/' + dir + '/' + f); if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }
  await loadPack(dir); const k = dir + '/' + f, b = BUNDLE[k]; if (!b) throw new Error('not in bundle: ' + k); const s = atob(b), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a.buffer;
}
function assetUrl(dir, f, use) { if (!PACKED) { use('assets/' + dir + '/' + f); return; } loadPack(dir).then(() => { const b = BUNDLE[dir + '/' + f]; if (b) use('data:image/jpeg;base64,' + b); }).catch((e) => console.warn(e.message)); }

const Audio = {
  ctx: null, master: null, noiseBuf: null,
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.master = this.ctx.createGain(); this.master.gain.value = G.settings.vol;
      const lim = this.ctx.createDynamicsCompressor(); lim.threshold.value = -14; lim.ratio.value = 5; lim.release.value = 0.18; this.ducker = this.ctx.createGain(); this.master.connect(this.ducker); this.ducker.connect(lim); lim.connect(this.ctx.destination); // many zombies at once must not clip
      const len = this.ctx.sampleRate * 2; this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.setup();
    } catch (e) { this.ctx = null; }
  },
  setVol(v) { if (this.master) this.master.gain.value = v; if (this.gun) this.gun.vol.gain.value = v * 1.25; },
  _env(node, t, a, peak, dec) { const g = this.ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec); node.connect(g); return g; },
  noise(dur, freq, q, peak, dec, type = 'lowpass', vol = 1) {
    if (!this.ctx) return; const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource(); src.buffer = this.noiseBuf; src.playbackRate.value = 0.5 + Math.random();
    const f = this.ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; src.connect(f);
    const g = this._env(f, t, 0.003, peak * vol, dec); g.connect(this.out || this.sfx); src.start(t, Math.random()); src.stop(t + dur);
  },
  tone(freq, dur, type = 'sine', peak = 0.2, slide = 0, vol = 1, delay = 0) {
    if (!this.ctx) return; const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t + dur);
    const g = this._env(o, t, 0.01, peak * vol, dur); g.connect(this.out || this.sfx); o.start(t); o.stop(t + dur + 0.05);
  },
  shot(kind) {
    if (kind === 'shotgun') { this.noise(0.6, 1400, 0.7, 1.0, 0.5); this.tone(70, 0.3, 'sine', 0.6, -40); }
    else if (kind === 'rifle') { this.noise(0.35, 2600, 0.8, 0.8, 0.22); this.tone(110, 0.15, 'square', 0.15, -60); }
    else { this.noise(0.35, 2000, 0.8, 0.8, 0.25); this.tone(140, 0.12, 'square', 0.2, -90); }
  },
  empty() { this.tone(1800, 0.04, 'square', 0.1); },
  reload() { this.noise(0.08, 3000, 3, 0.3, 0.06, 'bandpass'); setTimeout(() => this.noise(0.1, 2200, 3, 0.4, 0.08, 'bandpass'), 260); },
  swing() { this.noise(0.2, 900, 1, 0.25, 0.15, 'bandpass'); },
  punch() { this.noise(0.15, 400, 1, 0.8, 0.12); this.tone(90, 0.1, 'sine', 0.4, -40); },
  clang() { this.tone(820, 0.5, 'triangle', 0.3, -100); this.tone(1240, 0.4, 'sine', 0.15); this.noise(0.1, 3000, 2, 0.4, 0.08, 'bandpass'); },
  squish() { this.noise(0.25, 600, 3, 0.6, 0.2, 'bandpass'); },
  knock() { this.noise(0.12, 220, 2, 1.2, 0.12); this.tone(60, 0.12, 'sine', 0.6, -10); },
  door() { this.tone(180, 0.3, 'sawtooth', 0.05, 60); this.noise(0.2, 500, 1, 0.3, 0.2); },
  doorBreak() { this.noise(0.6, 700, 0.6, 1.0, 0.5); this.tone(80, 0.4, 'square', 0.3, -40); },
  step(v = 1) { this.noise(0.06, 300, 1, 0.12 * v, 0.05); },
  hurt() { this.tone(180, 0.25, 'sawtooth', 0.25, -80); this.noise(0.15, 500, 1, 0.4, 0.12); },
  pickup() { this.tone(660, 0.07, 'square', 0.08); this.tone(990, 0.09, 'square', 0.08, 0, 1, 0.06); },
  click() { this.noise(0.03, 2600, 1.5, 0.16, 0.02, 'bandpass'); },
  glass() { for (let i = 0; i < 5; i++) this.tone(2000 + Math.random() * 3000, 0.2, 'sine', 0.08, 0, 1, i * 0.03); this.noise(0.3, 5000, 1, 0.5, 0.25, 'highpass'); },
  thud() { this.noise(0.2, 200, 1, 0.9, 0.18); },
  groan(vol = 1) {
    if (!this.ctx || vol < 0.03) return; const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator(); o.type = 'sawtooth'; const base = 70 + Math.random() * 60;
    o.frequency.setValueAtTime(base, t); o.frequency.linearRampToValueAtTime(base * (0.7 + Math.random() * 0.5), t + 1.0);
    const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 500 + Math.random() * 400; f.Q.value = 4; o.connect(f);
    const lfo = this.ctx.createOscillator(); lfo.frequency.value = 5 + Math.random() * 6; const lg = this.ctx.createGain(); lg.gain.value = 20; lfo.connect(lg); lg.connect(o.frequency);
    const g = this._env(f, t, 0.15, 0.35 * vol, 1.0); g.connect(this.out || this.sfx); o.start(t); lfo.start(t); o.stop(t + 1.3); lfo.stop(t + 1.3);
  },
  scream() { this.tone(900, 0.8, 'sawtooth', 0.15, 500); this.tone(950, 0.8, 'sine', 0.1, 400); },
  alarm() { for (let i = 0; i < 6; i++) { this.tone(880, 0.25, 'square', 0.12, 0, 1, i * 0.5); this.tone(660, 0.25, 'square', 0.12, 0, 1, i * 0.5 + 0.25); } },
  ding() { this.tone(1320, 0.8, 'sine', 0.2); this.tone(1050, 1.0, 'sine', 0.2, 0, 1, 0.3); },
  flush() { this.noise(2.0, 800, 0.5, 0.4, 1.8); },
  pa() { this.tone(523, 0.3, 'sine', 0.15); this.tone(659, 0.3, 'sine', 0.15, 0, 1, 0.3); this.tone(784, 0.5, 'sine', 0.15, 0, 1, 0.6); },
  speak(pitch = 1, n = 4) { // bloop-speech
    for (let i = 0; i < n; i++) this.tone((180 + Math.random() * 120) * pitch, 0.07, 'triangle', 0.06, 0, 1, i * 0.08);
  },
  ambienceStart() {
    if (!this.ctx || this.amb) return;
    const src = this.ctx.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
    const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 160;
    const g = this.ctx.createGain(); g.gain.value = 0.12; src.connect(f); f.connect(g); g.connect(this.out || this.sfx); src.start();
    const o = this.ctx.createOscillator(); o.frequency.value = 55; const og = this.ctx.createGain(); og.gain.value = 0.015; o.connect(og); og.connect(this.out || this.sfx); o.start();
    this.amb = { src, o };
  },
};

// ---------------- INPUT ----------------
const Input = {
  keys: {}, pressed: {}, mouseDX: 0, mouseDY: 0, mouseDown: false, mouseClicked: false, rightDown: false, wheel: 0, locked: false,
  init(canvas) {
    window.addEventListener('keydown', (e) => {
      if (e.repeat) { if (['Space', 'Tab'].includes(e.code)) e.preventDefault(); return; }
      this.keys[e.code] = true; this.pressed[e.code] = true;
      if (['Space', 'Tab', 'KeyF', 'KeyQ'].includes(e.code) && G.state !== 'title') e.preventDefault();
      if (typeof onKey === 'function') onKey(e.code);
    });
    window.addEventListener('keyup', (e) => { this.keys[e.code] = false; });
    window.addEventListener('blur', () => { this.keys = {}; this.mouseDown = false; });
    window.addEventListener('mousemove', (e) => {
      // pointer-locked look, or fallback drag-to-look (hold a mouse button) if the browser refused the lock
      if (this.locked || this.dragLook || (e.buttons && G.state === 'play')) { this.mouseDX += e.movementX || 0; this.mouseDY += e.movementY || 0; }
    });
    canvas.addEventListener('mousedown', (e) => {
      if (e.button === 0) { this.mouseDown = true; this.mouseClicked = true; }
      if (e.button === 2) this.rightDown = true;
    });
    window.addEventListener('mouseup', (e) => { if (e.button === 0) this.mouseDown = false; if (e.button === 2) this.rightDown = false; });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('wheel', (e) => { this.wheel += Math.sign(e.deltaY); }, { passive: true });
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === canvas;
      if (typeof onPointerLockChange === 'function') onPointerLockChange(this.locked);
    });
  },
  lock(canvas) { try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) {} },
  unlock() { if (document.pointerLockElement) document.exitPointerLock(); },
  consume() { this.pressed = {}; this.mouseDX = 0; this.mouseDY = 0; this.mouseClicked = false; this.wheel = 0; },
};
