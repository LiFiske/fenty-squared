'use strict';
// ============================================================
//  SOUND: where sounds come from, how walls muffle them, rooms that echo,
//  and ambience per place. There is no music.
//  Everything is synthesized. core.js has the basic noises; this file extends Audio.
// ============================================================
const SND = { voices: 0, max: 30, list: [], loops: {}, amb: {}, evT: 12, path: 0 };

Object.assign(Audio, {
  // called by Audio.init once the context exists
  setup() {
    const c = this.ctx;
    this.sfx = c.createGain(); this.sfx.connect(this.master);
    this.dry = c.createGain(); this.dry.connect(this.master);   // menus: no echo
    // echo: a decaying burst of noise, mixed in more for stairwells than for bedrooms
    const len = Math.floor(c.sampleRate * 1.6), ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < len; i++) { const t = i / len; lp += ((Math.random() * 2 - 1) - lp) * (0.55 - t * 0.4); d[i] = lp * Math.pow(1 - t, 3.2); } }
    const conv = c.createConvolver(); conv.buffer = ir;
    this.echo = c.createGain(); this.echo.gain.value = 0.1; this.sfx.connect(this.echo); this.echo.connect(conv); conv.connect(this.master);
    // gunfire goes round the limiter that evens out everything else, or it would come out no louder than a door
    { const drive = c.createGain(), sat = c.createWaveShaper(), vol = c.createGain(), far = c.createGain(), cv = new Float32Array(2049); for (let i = 0; i < cv.length; i++) cv[i] = Math.tanh((i / 1024 - 1) * 4); sat.curve = cv; const pre = c.createGain(); pre.gain.value = 0.25; drive.connect(pre); pre.connect(sat); // the curve covers -4..4
      sat.connect(vol); far.gain.value = 1.8; far.connect(vol); vol.connect(c.destination); sat.connect(this.echo); this.gun = { drive, vol, far }; this.setVol(G.settings.vol); }
    this.startBeds();
    document.addEventListener('visibilitychange', () => { if (document.hidden) c.suspend(); else c.resume(); });
  },

  // Play fn's sounds from a place in the world.
  // o: y height, gain, life (seconds until the nodes are freed), max (inaudible past this), low (skip first when busy), ent (caches the path)
  at(x, z, fn, o = {}) { if (cineHush()) return;
    const P = G.player, F = G.F;
    if (!this.ctx) return;
    if (!F || !P) { fn(); return; }
    const max = o.max || 26, d = dist2(x, z, P.x, P.z);
    if (d > max || SND.voices >= (o.low ? SND.max * 0.6 : SND.max)) return;
    let r; const e = o.ent;
    if (e && e.snd && G.time - e.snd.t < 0.4 && G.time >= e.snd.t) r = e.snd.r; else { r = soundPath(F, x, z); if (e) e.snd = { t: G.time, r }; }
    const c = this.ctx, f = c.createBiquadFilter(), g = c.createGain(), p = makePanner(c);
    f.type = 'lowpass'; f.frequency.value = r.cut; f.Q.value = 0.3; g.gain.value = r.gain * (o.gain || 1);
    setPan(p, r.x, o.y === undefined ? 1.2 : o.y, r.z);
    f.connect(g); g.connect(p); p.connect(o.gun && this.gun ? this.gun.far : this.sfx);
    SND.voices++; const was = this.out, len = this._len; this._len = 0; this.out = f; try { fn(); } finally { this.out = was; }
    setTimeout(() => { SND.voices--; f.disconnect(); g.disconnect(); p.disconnect(); }, Math.max(o.life || 2.5, this._len + 0.2) * 1000); this._len = len; // long recordings play to the end
  },
  duck() { const g = this.ducker && this.ducker.gain, t = this.ctx.currentTime; if (!g) return; g.cancelScheduledValues(t); g.setValueAtTime(0.4, t); g.linearRampToValueAtTime(1, t + 0.45); }, // your ears after a shot
  on(e, fn, o) { this.at(e.x, e.z, fn, Object.assign({ ent: e, y: 1.5 }, o, e.y ? { y: (o && o.y !== undefined ? o.y : 1.5) + e.y } : null)); },
  door_(d, fn, o) { this.at(d.cx, d.cz, fn, o); },

  // ---------------- voices ----------------
  // kind: idle | alert | attack | hurt | die. v: this zombie's own pitch, so you can tell two of them apart
  zombie(kind, v = 1, vol = 1) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime, K = { idle: [1.3, 78, 0.75, 0.4, 0.2], alert: [0.9, 95, 1.7, 0.75, 0.06], attack: [0.5, 125, 1.5, 0.85, 0.05], hurt: [0.3, 150, 0.7, 0.6, 0.02], die: [1.1, 120, 0.45, 0.65, 0.03] }[kind];
    const dur = K[0] * (0.85 + Math.random() * 0.3), base = K[1] * v * (0.92 + Math.random() * 0.16), peak = K[3] * vol;
    const mix = c.createGain(); mix.gain.value = 1;
    const o1 = c.createOscillator(), o2 = c.createOscillator(); o1.type = 'sawtooth'; o2.type = 'square';
    for (const [o, m] of [[o1, 1], [o2, 0.503]]) { o.frequency.setValueAtTime(base * m, t); o.frequency.linearRampToValueAtTime(base * m * K[2], t + dur * (kind === 'alert' ? 0.4 : 0.8)); o.frequency.linearRampToValueAtTime(base * m * K[2] * 0.75, t + dur); }
    const g2 = c.createGain(); g2.gain.value = 0.5; o1.connect(mix); o2.connect(g2); g2.connect(mix);
    const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = kind === 'idle' ? 7 + Math.random() * 5 : 22 + Math.random() * 14; lg.gain.value = base * 0.22; lfo.connect(lg); lg.connect(o1.frequency); // gravel
    const n = c.createBufferSource(); n.buffer = this.noiseBuf; n.playbackRate.value = 0.6; const ng = c.createGain(); ng.gain.value = kind === 'attack' ? 0.6 : 0.3; n.connect(ng); ng.connect(mix); // breath
    for (const [fr, q, a] of [[420 + Math.random() * 180, 4, 1.3], [1050 * (0.9 + v * 0.2), 6, 0.9], [2300, 3, 0.25]]) {
      const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(fr, t); f.frequency.linearRampToValueAtTime(fr * (kind === 'alert' || kind === 'attack' ? 1.4 : 0.8), t + dur * 0.6); f.Q.value = q;
      mix.connect(f); this._env(f, t, K[4], peak * a, dur).connect(this.out || this.sfx);
    }
    for (const s of [o1, o2, lfo, n]) { s.start(t); s.stop(t + dur + 0.3); }
  },
  groan(vol = 1) { this.zombie('idle', 1, vol); },
  shuffle(v = 1) { this.noise(0.16, 700, 0.8, 0.16 * v, 0.13, 'bandpass'); this.noise(0.07, 170, 1, 0.4 * v, 0.06); }, // a foot dragged, then set down

  // ---------------- impacts ----------------
  impact(pw = 1, o = {}) { // pw: 0.5 a slap .. 2 a home run
    this.noise(0.12, 260 + 120 * pw, 1, 0.8 * pw, 0.09); this.tone(105 - 20 * pw, 0.13, 'sine', 0.55 * pw, -50);
    this.noise(0.05, 2400, 0.8, 0.3 * pw, 0.03, 'highpass');
    if (o.blade) { this.noise(0.18, 3800, 4, 0.35, 0.1, 'bandpass'); this.squish(); }
    if (o.kill) this.crunch();
    if (o.head) { this.noise(0.09, 1300, 1.5, 0.9, 0.06, 'bandpass'); this.noise(0.3, 700, 2.5, 0.6, 0.24, 'bandpass'); }
  },
  crunch() { for (let i = 0; i < 4; i++) { const w = i * 0.028; this._later(w, 1700 - i * 260, 0.5); } },
  _later(delay, freq, peak) {
    if (!this.ctx) return; const t = this.ctx.currentTime + delay, s = this.ctx.createBufferSource(); s.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 2.5; s.connect(f);
    this._env(f, t, 0.002, peak, 0.04).connect(this.out || this.sfx); s.start(t, Math.random()); s.stop(t + 0.1);
  },

  // ---------------- things that never stop ----------------
  _loop(type, freq, q, bus) { // looping filtered noise -> gain
    const c = this.ctx, s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; const g = c.createGain(); g.gain.value = 0;
    s.connect(f); f.connect(g); g.connect(bus || this.master); s.start(0, Math.random()); return { f, g };
  },
  startBeds() {
    const c = this.ctx, A = SND.amb;
    A.vent = this._loop('lowpass', 170, 0.5); A.wind = this._loop('bandpass', 420, 0.7); A.smoke = this._loop('lowpass', 420, 0.8);
    const lf = c.createOscillator(), lg = c.createGain(); lf.frequency.value = 0.17; lg.gain.value = 190; lf.connect(lg); lg.connect(A.wind.f.frequency); lf.start(); // gusts
    // a loop that sits somewhere in the room: buzzing tube light, hot tub
    const placed = (src) => { const f = c.createBiquadFilter(), g = c.createGain(), p = makePanner(c); f.type = 'lowpass'; g.gain.value = 0; src.connect(f); f.connect(g); g.connect(p); p.connect(this.sfx); return { f, g, p }; };
    const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 120; const hp = c.createBiquadFilter(); hp.type = 'bandpass'; hp.frequency.value = 1900; hp.Q.value = 0.8; o.connect(hp); o.start(); SND.loops.buzz = placed(hp);
    const s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true; s.playbackRate.value = 0.35; const bf = c.createBiquadFilter(); bf.type = 'bandpass'; bf.frequency.value = 520; bf.Q.value = 1.2; s.connect(bf); s.start(); SND.loops.tub = placed(bf);
  },
  ambienceStart() {}, // the beds above fade themselves in and out (updateSound)
});
// menu blips stay out of the echo
for (const k of ['click', 'pickup', 'pa']) { const f = Audio[k]; Audio[k] = function (...a) { const was = this.out; this.out = this.dry; try { f.apply(this, a); } finally { this.out = was; } }; }

function makePanner(c) { const p = c.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 1.6; p.rolloffFactor = 0.75; return p; }
function setPan(p, x, y, z) { if (p.positionX) { p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z; } else p.setPosition(x, y, z); }
function glide(param, v, tc) { param.setTargetAtTime(v, Audio.ctx.currentTime, tc || 0.2); }

// ---------------- how a sound reaches you ----------------
// Straight line if nothing is in the way. If there is an open way round, it comes from the corner you would see it at.
// Otherwise it comes straight through the walls and closed doors, muffled by each one.
const _sSeen = new Set();
function soundBlockers(F, x1, z1, x2, z2) { // {walls, doors} between listener (1) and source (2)
  const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz) || 1e-6, ts = []; _sSeen.clear();
  const slab = (c) => {
    let t0 = 0, t1 = 1;
    for (const [o, d, lo, hi] of [[x1, dx, c.x1, c.x2], [z1, dz, c.z1, c.z2]]) {
      if (Math.abs(d) < 1e-9) { if (o < lo || o > hi) return -1; continue; }
      const a = (lo - o) / d, b = (hi - o) / d; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b));
    }
    return t0 <= t1 ? (t0 + t1) / 2 * len : -1;
  };
  const n = Math.ceil(len / 0.5);
  for (let s = 0; s <= n; s++) {
    const i = Math.floor((x1 + dx * s / n) / HASH), j = Math.floor((z1 + dz * s / n) / HASH);
    if (i < 0 || j < 0 || i >= F.hcols || j >= F.hrows) continue;
    for (const c of F.hash[j * F.hcols + i]) { if (c.tag !== 'wall' || _sSeen.has(c)) continue; _sSeen.add(c); const t = slab(c); if (t >= 0 && t < len - 0.3) ts.push(t); }
  }
  ts.sort((a, b) => a - b); let walls = 0, last = -9; for (const t of ts) if (t - last > 0.35) { walls++; last = t; }
  let doors = 0; for (const d of F.doors) if (!d.open) { const t = slab(d.col); if (t >= 0 && t < len - 0.3) doors++; }
  return { walls, doors };
}
function soundPath(F, x, z) {
  const P = G.player, b = soundBlockers(F, P.x, P.z, x, z);
  if (!b.walls && !b.doors) return { x, z, cut: 18000, gain: 1, how: 'clear' };
  // follow the way back to the player; it must not pass a closed door
  const k = Math.floor(z / CELL) * F.cols + Math.floor(x / CELL), steps = F.flow && F.flow[k] >= 0 ? F.flow[k] : 999;
  if (steps < 96) {
    let X = x, Z = z, len = 0, ok = false;
    for (let s = 0; s < 100; s++) {
      const fd = flowDir(F, X, Z); if (!fd) break;
      X += fd[0] * CELL; Z += fd[1] * CELL; len += CELL;
      if (F.doors.some((d) => !d.open && X > d.col.x1 - 0.1 && X < d.col.x2 + 0.1 && Z > d.col.z1 - 0.1 && Z < d.col.z2 + 0.1)) break;
      if (s % 3 === 2 && losClear(F, P.x, P.z, X, Z, true)) { ok = true; break; }
    }
    if (ok) {
      const d = dist2(X, Z, P.x, P.z) || 0.01, far = (d + len) / d;
      return { x: P.x + (X - P.x) * far, z: P.z + (Z - P.z) * far, cut: Math.max(1400, 5200 - len * 350), gain: 0.85, how: 'round' };
    }
  }
  const n = b.walls + b.doors * 0.6;
  return { x, z, cut: clamp(1250 / n, 260, 1500), gain: clamp(0.75 / Math.sqrt(n), 0.22, 0.75), how: 'through' };
}

// ---------------- every frame ----------------
function updateSound(dt) {
  const A = Audio, c = A.ctx; if (!c || !A.sfx) return;
  const F = G.F, P = G.player, playing = G.state === 'play' || G.state === 'peephole';
  if (!F || !P) { for (const k in SND.amb) glide(SND.amb[k].g.gain, 0); for (const k in SND.loops) glide(SND.loops[k].g.gain, 0); return; }
  // ears
  const L = c.listener, cp = Math.cos(P.pitch), y = P.y + (P.eyeY || EYE), fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw);
  if (L.positionX) { L.positionX.value = P.x; L.positionY.value = y; L.positionZ.value = P.z; L.forwardX.value = fx * cp; L.forwardY.value = Math.sin(P.pitch); L.forwardZ.value = fz * cp; L.upX.value = -fx * Math.sin(P.pitch); L.upY.value = cp; L.upZ.value = -fz * Math.sin(P.pitch); }
  else { L.setPosition(P.x, y, P.z); L.setOrientation(fx, 0, fz, 0, 1, 0); }
  SND.slow = (SND.slow || 0) - dt;
  if (SND.slow <= 0) { SND.slow = 0.25; soundRoom(F, P); }
  if (!playing) return;
  // heartbeat when you are nearly done
  if (P.hp > 0 && P.hp < 30) { SND.hb = (SND.hb || 0) - dt; if (SND.hb <= 0) { SND.hb = lerp(0.55, 0.95, P.hp / 30); A.tone(52, 0.12, 'sine', 0.55, -14); A.tone(46, 0.14, 'sine', 0.4, -12, 1, 0.17); } }
  // the building
  SND.evT -= dt; if (SND.evT <= 0) { SND.evT = 9 + Math.random() * 14; if (G.introDone) buildingNoise(F, P); }
}
// what kind of place you are standing in: echo, air, buzzing lights, hot tubs
function soundRoom(F, P) {
  const A = Audio, rm = F.rooms[F.roomAt(P.x, P.z)] || {}, out = P.fall || P.vault || rm.outdoor, pow = moodPower(F), q = G.state === 'paused' || G.state === 'dead' || G.state === 'win' ? 0.35 : 1;
  glide(A.sfx.gain, q, 0.1);
  glide(A.echo.gain, out ? 0.02 : rm.stair ? 0.75 : rm.hall ? 0.32 : F.num < 2 && !rm.pre ? 0.25 : rm.elev !== undefined ? 0.2 : 0.09, 0.15);
  glide(SND.amb.vent.g.gain, (out ? 0.01 : 0.13 * pow + 0.012) * q, 0.5);
  glide(SND.amb.wind.g.gain, (out ? 0.16 : 0.004) * q, 0.4);
  glide(SND.amb.smoke.g.gain, (F.mood === 'smoke' && !out ? 0.1 : 0) * q, 0.6);
  // the nearest bad light
  let b = null, bd = 7; if (pow > 0.2) for (const l of F.lights) if (l.flicker && !l.em && !l.sun && !l.gen) { const d = dist2(l.x, l.z, P.x, P.z); if (d < bd) { bd = d; b = l; } }
  let t = null, td = 16; for (const l of F.lights) if (l.color === 0x60d0ff) { const d = dist2(l.x, l.z, P.x, P.z); if (d < td) { td = d; t = l; } }
  for (const [k, l, v] of [['buzz', b, 0.05], ['tub', t, 1.1]]) {
    const lp = SND.loops[k]; if (!l) { glide(lp.g.gain, 0, 0.15); continue; }
    const r = soundPath(F, l.x, l.z); setPan(lp.p, r.x, l.y, r.z); glide(lp.f.frequency, Math.min(r.cut, 9000), 0.1); glide(lp.g.gain, v * r.gain * q, 0.15);
  }
}
// somebody upstairs, something falling over far away
function buildingNoise(F, P) {
  const A = Audio, a = Math.random() * 6.28, d = 5 + Math.random() * 9, x = P.x + Math.sin(a) * d, z = P.z + Math.cos(a) * d;
  const far = (fn, y, gain, cut, life) => { // comes through the structure, so skip the wall tracing
    const c = A.ctx, f = c.createBiquadFilter(), g = c.createGain(), p = makePanner(c); f.type = 'lowpass'; f.frequency.value = cut; g.gain.value = gain; f.connect(g); g.connect(p); p.connect(A.sfx);
    const move = (X, Y, Z) => setPan(p, X, Y, Z); move(x, y, z); SND.voices++; setTimeout(() => { SND.voices--; f.disconnect(); g.disconnect(); p.disconnect(); }, life * 1000);
    fn((g2) => { const was = A.out; A.out = f; try { g2(); } finally { A.out = was; } }, move);
  };
  const up = F.num < TOP_FLOOR, kinds = up ? ['steps', 'steps', 'steps', 'creak', 'crash', 'moan'] : ['creak', 'crash', 'moan'];
  const k = SND.lastEvent = R.pick(kinds);
  if (k === 'steps') far((play, move) => { // someone drags themselves across the floor above you
    const n = 5 + Math.floor(Math.random() * 5), b = Math.random() * 6.28, gap = 480 + Math.random() * 260;
    for (let i = 0; i < n; i++) setTimeout(() => { move(x + Math.sin(b) * i * 0.6, 4.2, z + Math.cos(b) * i * 0.6); play(() => { A.noise(0.16, 130, 1, 1.1, 0.13); A.tone(58, 0.12, 'sine', 0.7, -15); }); }, i * gap * (i % 2 ? 0.93 : 1));
  }, 4.2, 1.1, 420, 9);
  else if (k === 'creak') far((play) => play(() => A.play('creak', { gain: 1.6, rate: 0.7 })), 2.8, 0.9, 900, 3);
  else if (k === 'crash') far((play) => play(() => { if (A.play('crash', { gain: 1.8, rate: 0.85 })) return; A.noise(0.7, 500, 0.7, 1.2, 0.6); A.tone(60, 0.4, 'sine', 0.8, -25); }), Math.random() < 0.5 ? 5 : -4, 0.8, 300, 3);
  else far((play) => play(() => A.zombie('idle', 0.8 + Math.random() * 0.5, 1)), Math.random() < 0.5 && up ? 4.5 : -3, 0.8, 380, 3.5);
}
