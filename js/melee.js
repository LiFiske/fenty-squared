'use strict';
// ============================================================
//  MELEE: tap for a fast three-hit combo, hold to wind up a heavy blow.
//  Every style has its own set of moves; poses are [x, y, z, rotX, rotY, rotZ] of the hand (camera space),
//  fists only use the first three. A move goes wind -> hit -> end, then back to rest.
// ============================================================
const TAP = 0.2;                                     // held longer than this and it becomes a heavy attack
const HEAVY = { dmg: 2, stam: 1.5, wear: 2 };        // at full charge; in between it scales
const chargeTime = (it) => clamp(0.35 + it.rate * 0.5, 0.5, 0.85);
const flip = (m) => Object.assign({}, m, { wind: mirrorPose(m.wind), hit: mirrorPose(m.hit), end: mirrorPose(m.end), arc: m.arc && [-m.arc[0], m.arc[1], m.arc[2]], side: -m.side });
function mirrorPose(p) { return p.length === 3 ? [-p[0], p[1], p[2]] : [-p[0] * 0.8, p[1], p[2], p[3], -p[4], -p[5]]; }
// side: +1 = the blow travels right to left. rag: how the body is thrown. kp / kr: camera pitch / roll that goes with it
const FIST = {
  straight: { wind: [0.36, -0.2, -0.16], hit: [0.03, -0.09, -0.9], end: [0.0, -0.13, -0.8], side: 1, rag: 'fist', kp: 0.004, kr: 0.02 },
  hook: { wind: [0.56, -0.17, -0.24], hit: [0.02, -0.1, -0.74], end: [-0.34, -0.2, -0.5], arc: [0.2, 0.05, -0.08], side: 1, rag: 'hook', kp: 0, kr: 0.05 },
  upper: { wind: [0.26, -0.52, -0.28], hit: [0.05, -0.06, -0.7], end: [0.02, 0.2, -0.56], arc: [0.02, -0.06, -0.12], side: 1, rag: 'upper', kp: 0.03, kr: 0.012 },
  haymaker: { wind: [0.235, -0.05, -0.36], hit: [0.0, -0.09, -0.92], end: [-0.36, -0.36, -0.62], arc: [0.3, 0.08, 0.02], side: 1, rag: 'hook', kp: -0.02, kr: 0.075 },
};
const M_BAT = { wind: [0.46, -0.06, -0.18, 1.5, -1.05, -0.55], hit: [0.02, -0.2, -0.54, 0.12, 0.45, 0.4], end: [-0.38, -0.3, -0.3, 0.0, 1.6, 0.85], side: 1, rag: 'bat', kp: 0, kr: 0.045 };
const M_OVER = { wind: [0.22, 0.14, -0.2, 1.75, -0.08, -0.12], hit: [0.07, -0.18, -0.68, 0.14, 0, 0], end: [0.05, -0.46, -0.58, 0.06, 0.02, 0], side: 1, rag: 'chop', kp: -0.035, kr: 0 };
const M_SLASH = { wind: [0.44, 0.0, -0.22, 1.4, -0.95, -0.5], hit: [0.02, -0.17, -0.62, 0.5, 0.3, -0.65], end: [-0.4, -0.38, -0.44, 0.55, 0.42, -0.6], side: 1, rag: 'bat', kp: -0.008, kr: 0.04 };
const M_SWEEP = { wind: [0.36, -0.08, -0.32, -0.2, -1.15, 0.3], hit: [-0.02, -0.14, -0.46, -0.28, 0.35, -0.2], end: [-0.32, -0.18, -0.32, -0.25, 1.35, -0.3], side: 1, rag: 'sweep', kp: 0, kr: 0.04 };
const M_CHOP = { wind: [0.36, 0.1, -0.2, 1.6, -0.45, -0.35], hit: [0.08, -0.2, -0.66, 0.2, 0.1, -0.2], end: [-0.18, -0.44, -0.5, 0.25, 0.3, -0.25], side: 1, rag: 'chop', kp: -0.022, kr: 0.022 };
const M_STAB = { wind: [0.28, -0.16, -0.16, 0.7, 0.4, -0.35], hit: [0.03, -0.12, -0.84, 0.3, 0.12, -0.15], end: [0.05, -0.14, -0.74, 0.32, 0.15, -0.15], side: 1, rag: 'stab', kp: 0.006, kr: 0.018 };
const M_THRUST = { wind: [0.22, -0.2, 0.0, 0.14, 0.06, 0], hit: [0.04, -0.13, -0.96, 0.04, 0, 0], end: [0.05, -0.15, -0.84, 0.05, 0, 0], side: 1, rag: 'thrust', kp: 0.008, kr: 0.012 };
const MOVES = { // light: the combo, in order. heavy: what holding the button winds up
  fist: { light: [FIST.straight, flip(FIST.hook), FIST.upper, flip(FIST.straight), FIST.hook, flip(FIST.upper)], heavy: FIST.haymaker },
  bat: { light: [M_BAT, flip(M_BAT), M_OVER], heavy: { arc: [0.16, 0.08, 0.06], wind: [0.25, -0.15, -0.4, 1.2, -0.35, -0.5], hit: [0.02, -0.17, -0.62, 0.08, 0.5, 0.4], end: [-0.5, -0.2, -0.22, 0.35, 1.95, 0.9], side: 1, rag: 'bat', kp: 0, kr: 0.085 } },
  slash: { light: [M_SLASH, flip(M_SLASH), M_OVER], heavy: { arc: [0.12, 0.12, 0.06], wind: [0.24, -0.12, -0.42, 1.25, -0.3, -0.45], hit: [0.02, -0.16, -0.68, 0.4, 0.15, -0.55], end: [-0.44, -0.5, -0.42, 0.42, 0.4, -0.5], side: 1, rag: 'bat', kp: -0.04, kr: 0.06 } },
  sweep: { light: [M_SWEEP, flip(M_SWEEP)], heavy: { arc: [0.14, 0.04, 0.04], wind: [0.24, -0.1, -0.4, -0.05, -0.95, 0.3], hit: [-0.02, -0.12, -0.52, -0.25, 0.35, -0.2], end: [-0.44, -0.14, -0.28, -0.2, 1.7, -0.3], side: 1, rag: 'sweep', kp: 0, kr: 0.075 } },
  chop: { light: [M_CHOP, flip(M_CHOP), M_OVER], heavy: { arc: [0.03, 0.18, 0.04], wind: [0.17, -0.09, -0.42, 1.25, -0.1, -0.15], hit: [0.05, -0.18, -0.74, 0.08, 0, 0], end: [0.05, -0.55, -0.6, 0.05, 0, 0], side: 1, rag: 'chop', kp: -0.075, kr: 0 } },
  stab: { light: [M_STAB, Object.assign({}, M_SLASH, { end: [-0.26, -0.3, -0.46, 0.4, 0.5, -0.6] }), Object.assign({}, M_STAB, { wind: [0.3, -0.3, -0.12, 0.8, 0.3, -0.2], hit: [0.02, -0.06, -0.86, 0.45, 0.05, -0.1], kp: 0.02 })], heavy: { arc: [0.05, 0.03, 0.12], wind: [0.21, -0.11, -0.36, 1.0, 0.6, -0.35], hit: [0.02, -0.1, -1.0, 0.12, 0.02, -0.1], end: [0.03, -0.12, -0.92, 0.12, 0.05, -0.1], side: 1, rag: 'thrust', kp: 0.02, kr: 0.05 } },
  thrust: { light: [M_THRUST, Object.assign({}, M_THRUST, { hit: [0.02, -0.1, -1.0, 0.08, 0, 0] })], heavy: { wind: [0.26, -0.16, 0.14, 0.12, 0.1, 0], hit: [0.02, -0.11, -1.14, 0.02, 0, 0], end: [0.03, -0.13, -1.05, 0.03, 0, 0], side: 1, rag: 'thrust', kp: 0.02, kr: 0.045 } },
};
// when things happen, as a share of the whole swing
const T_LIGHT = { a: 0.15, h: 0.34, f: 0.54 }, T_HEAVY = { a: 0, h: 0.2, f: 0.44 };
function moveSet() { const id = G.player.weapon ? G.player.weapon.id : 'fists', st = vmStyle(id); return st === 'bat' && ['blade', 'sword', 'hatchet', 'spear'].includes(ITEMS[id].model) ? 'slash' : st; }
function curMove(b) { const S = MOVES[b.set]; return b.heavy ? S.heavy : S.light[b.step % S.light.length]; }
const mix = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
function movePose(b, from, rest, t) { // from: where the hand was when the button went down
  const m = curMove(b), T = b.heavy ? T_HEAVY : T_LIGHT;
  if (t < T.a) { const k = t / T.a; return mix(from, m.wind, 1 - (1 - k) * (1 - k)); }
  if (t < T.h) { const k = (t - T.a) / (T.h - T.a), p = mix(b.heavy ? b.from : m.wind, m.hit, Math.pow(k, 1.7)); if (m.arc) { const s = Math.sin(k * Math.PI); for (let i = 0; i < 3; i++) p[i] += m.arc[i] * s; } return p; }
  if (t < T.f) { const k = (t - T.h) / (T.f - T.h); return mix(m.hit, m.end, 1 - (1 - k) * (1 - k)); }
  return mix(m.end, rest, _ease((t - T.f) / (1 - T.f)));
}
// the hand right now, or null when it is just hanging there. side0: which fist (+1 right, -1 left)
function meleePose(rest) {
  const P = G.player, w = P.wind, b = P.blow;
  if (w) {
    const b0 = { set: w.set, step: w.step }, m = curMove(b0), T = T_LIGHT.a * w.dur; if (w.t < T) return movePose(b0, w.from || rest, rest, w.t / w.dur);
    if (w.t < TAP || !w.can) return m.wind; const H = MOVES[w.set].heavy, k = _ease(clamp((w.t - TAP) / (w.ct * 0.6), 0, 1)), p = mix(w.set === 'fist' && m.side < 0 ? rest : m.wind, H.wind, k);
    const j = w.q >= 1 ? 0.004 : 0.0015 * w.q; p[0] += Math.sin(G.time * 71) * j; p[1] += Math.sin(G.time * 83) * j; return p; // straining
  }
  if (b && P.swingT > 0) return movePose(b, b.from || rest, rest, 1 - P.swingT / P.swingDur);
  return null;
}
function swingArm() { const P = G.player, w = P.wind; if (P.blow && P.blow.done && P.blow.set !== moveSet()) cancelMelee(); /* it just broke */ const b = P.blow; if (w) return w.t >= TAP && w.can ? 1 : curMove({ set: w.set, step: w.step }).side; return b && P.swingT > 0 ? curMove(b).side : 0; }

// ---------------- the button ----------------
function cancelMelee() { const P = G.player; if (!P) return; P.wind = null; P.blow = null; P.dash = null; P.vmLast = null; }
function updateMelee(F, dt, on, it) {
  const P = G.player;
  if (P.dash) { const D = P.dash, q = Math.min(dt, D.t); moveCircle(F, P, D.x * q, D.z * q, PRAD, P.y, P.grounded ? STEP_H : 0); D.t -= dt; if (D.t <= 0) P.dash = null; }
  const b = P.blow;
  if (b) { const T = b.heavy ? T_HEAVY : T_LIGHT, t = P.swingT > 0 ? 1 - P.swingT / P.swingDur : 1; if (!b.done && t >= T.h) { b.done = true; meleeHit(F, ITEMS[b.id], b); } if (P.swingT <= 0) P.blow = null; }
  if (!on || it.cat !== 'melee') { P.wind = null; return; }
  if (Input.mouseClicked) P.clickT = G.time;
  let w = P.wind;
  if (!w) {
    if (P.atkCd > 0 || P.kickT > 0 || P.shoveT > 0 || !(G.time - P.clickT < 0.28)) return; // a click just before you are ready still counts
    P.clickT = -9;
    if (P.stam < it.stam * 0.5) { logMsg('Too tired to swing.', 'bad'); P.atkCd = 0.4; return; }
    const set = moveSet(); if (P.comboSet !== set || G.time - (P.comboT || -9) > 1.1) P.combo = 0; P.comboSet = set;
    w = P.wind = { t: 0, q: 0, set, step: P.combo || 0, dur: clamp(it.rate * 1.15, 0.42, 0.78), ct: chargeTime(it), can: P.stam >= it.stam * HEAVY.stam, from: P.swingT > 0 && P.vmLast && P.vmArm === curMove({ set, step: P.combo || 0 }).side ? P.vmLast : null };
  } else w.t += dt;
  if (w.t >= TAP) {
    if (!w.can) { if (!w.told) { w.told = true; logMsg('Too tired to wind up a big one.', 'bad'); } }
    else {
      const q = clamp((w.t - TAP) / w.ct, 0, 1);
      if (!w.q && q > 0) Audio.charge(w.ct); if (q >= 1 && w.q < 1) { Audio.charged(); P.shake = Math.max(P.shake, 0.18); } w.q = q; P.shake = Math.max(P.shake, 0.05 * q);
    }
  }
  if (!Input.mouseDown) strike(F, it, w);
}
function strike(F, it, w) {
  const P = G.player, heavy = w.q > 0, q = w.q, b = P.blow = { set: w.set, step: w.step, heavy, q, id: P.weapon ? P.weapon.id : 'fists', from: heavy ? P.vmLast : w.from };
  P.wind = null; const m = curMove(b);
  P.stam = Math.max(0, P.stam - it.stam * lerp(1, HEAVY.stam, q)); P.stamHold = STAM.hold;
  if (heavy) { P.swingT = P.swingDur = clamp(it.rate * 1.2, 0.5, 0.85); P.atkCd = P.swingDur * 0.8; P.combo = 0; }
  else { P.swingDur = w.dur; P.swingT = w.dur - Math.min(w.t, T_LIGHT.a * w.dur); P.atkCd = it.rate - Math.min(w.t, T_LIGHT.a * w.dur); P.combo = (w.step + 1) % MOVES[w.set].light.length; }
  P.comboT = G.time; const wt = clamp((it.model === 'fist' ? 0.5 : it.rate * 1.3) + q * 0.6, 0.4, 1.6); Audio.whoosh(wt);
  addKick(m.kp * (heavy ? 1 : 0.6), m.kr * (heavy ? 1 : 0.6)); FOVK.v += heavy ? 60 + 70 * q : 22;
  if (it.model === 'fist') G.stats.punches++;
  // step into it, if there is somebody to step towards
  const t = meleeTarget(F, it.range + (heavy ? 1.0 : 0.5)), d = t ? dist2(t.x, t.z, P.x, P.z) : 0;
  if (heavy ? !t || d > 0.95 : t && d > 1.0) { const go = heavy ? (t ? Math.min(0.25 + 0.45 * q, d - 0.8) : 0.25) : Math.min(0.2, d - 0.9), T = 0.12; P.dash = { x: -Math.sin(P.yaw) * go / T, z: -Math.cos(P.yaw) * go / T, t: T }; }
}
function meleeTarget(F, range) {
  const P = G.player, d = viewDir(), fa = Math.atan2(-d[0], -d[2]); let best = null, bd = 1e9;
  for (const e of ENT.list) {
    if (e.dead || isAlly(e)) continue;
    const dx = e.x - P.x, dz = e.z - P.z, dist = Math.hypot(dx, dz); if (dist > range + 0.3) continue;
    if (Math.abs(angDiff(fa, Math.atan2(-dx, -dz))) > 0.7 && dist > 0.8) continue;
    if (!sameLevel(P, e) || !losClear(F, P.x, P.z, e.x, e.z, true)) continue;
    if (dist < bd) { bd = dist; best = e; }
  }
  return best;
}
function aimAt(e, y) { const c = G.camera.position, x = e.x - c.x, Y = (e.y || 0) + y - c.y, z = e.z - c.z, l = Math.hypot(x, Y, z) || 1; return [x / l, Y / l, z / l]; }
function meleeHit(F, it, b) {
  const P = G.player, d = viewDir(), m = curMove(b), q = b.q || 0, heavy = b.heavy, best = meleeTarget(F, it.range + 0.2 * q), last = !heavy && b.step % 3 === 2; // the third blow of a combo lands harder
  const wear = heavy && q >= 0.5 ? HEAVY.wear : 1;
  if (best) {
    const crit = Math.random() < 0.15, kn = (it.knock || 1) * (1 + 0.6 * q) + (last ? 0.7 : 0) + 1.8 * q;
    damageEnt(F, best, it.dmg * lerp(1, HEAVY.dmg, q) * (crit ? 1.6 : 1), P.x, P.z, kn, crit, P, { style: m.rag, side: m.side, heavy: q, wep: it, at: bodyHit(best, G.camera.position.x, G.camera.position.y, G.camera.position.z, ...aimAt(best, m.rag === 'sweep' ? 0.5 : crit ? 1.68 : 1.25 + Math.random() * 0.25)), power: clamp(0.85 + (it.knock || 1) * 0.15 + (last ? 0.15 : 0) + q * 0.6, 0.85, 1.9) });
    if (heavy && !best.dead) { best.stagger = Math.max(best.stagger, (best.boss ? 0.35 : 0.9) * q); best.atkT = 0; }
    const pw = clamp(0.55 + it.dmg / 45 + (crit ? 0.3 : 0) + (last ? 0.2 : 0) + q * 0.7, 0.6, 2.2);
    Audio.on(best, () => { if (it.sound === 'clang') Audio.clang(); Audio.impact(Math.min(pw, 1.7), { blade: ['blade', 'sword', 'spear', 'hatchet'].includes(it.model) && it.dmg > 5, kill: best.dead, head: crit }); if (heavy || last) Audio.slam(heavy ? 0.6 + 0.6 * q : 0.45); }, { gain: 1.3 });
    hitMarker(crit, best.dead); P.shake = 0.18 + pw * 0.2; addKick(-0.014 * pw + m.kp * 0.5, 0.026 * pw * m.side);
    hitStop((best.dead ? 0.1 : crit ? 0.085 : (it.knock || 1) >= 2 ? 0.07 : 0.05) + (last ? 0.02 : 0) + q * 0.06);
    const l = dist2(best.x, best.z, P.x, P.z) || 1, rad = Math.min(0.28, l * 0.4), y = (best.y || 0) + (m.rag === 'sweep' ? 0.6 : 1.42);
    burst(best.x - (best.x - P.x) / l * rad, y, best.z - (best.z - P.z) / l * rad, 0.42 + 0.12 * pw + 0.14 * q, heavy);
    if (heavy) bloodBurst(best.x, y, best.z, 8 + Math.round(10 * q), (best.x - P.x) / l, (best.z - P.z) / l);
    makeNoise(P.x, P.z, heavy ? 7 : 5, 'melee');
    if (P.weapon && it.dur && it.dur < 900) { P.weapon.dur = (P.weapon.dur === undefined ? it.dur : P.weapon.dur) - wear; if (P.weapon.dur <= 0) { logMsg('Your ' + it.name + ' broke!', 'bad'); removeStack(P.weapon); Audio.thud(); } }
  } else if (meleeDoor(F, it, wear)) { if (heavy) { P.shake = 0.4; addKick(-0.02, 0.03 * m.side); hitStop(0.05); } }
  else { // hit a wall?
    const c = G.camera.position, r = rayWorld(F, c.x, c.y, c.z, d[0], d[1], d[2], it.range);
    if (!r.none && r.t < it.range) { Audio.thud(); if (heavy) Audio.slam(0.5); P.shake = heavy ? 0.4 : 0.2; addKick(0.01, -0.02 * m.side); }
  }
}

// ---------------- sounds ----------------
Object.assign(Audio, {
  whoosh(w = 1) { // a filtered rush of air that rises and falls; heavier is lower and longer
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime, T = 0.13 + 0.12 * w, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noiseBuf; f.type = 'bandpass'; f.Q.value = 1.6;
    const lo = 700 - 260 * w, hi = 2300 - 850 * w; f.frequency.setValueAtTime(Math.max(180, lo), t); f.frequency.exponentialRampToValueAtTime(Math.max(300, hi), t + T * 0.5); f.frequency.exponentialRampToValueAtTime(Math.max(160, lo * 0.8), t + T);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.3 + 0.3 * w, t + T * 0.45); g.gain.exponentialRampToValueAtTime(0.0008, t + T); s.connect(f); f.connect(g); g.connect(this.out || this.sfx); s.start(t, Math.random()); s.stop(t + T + 0.02);
  },
  breath(out, v) { // air only: in is higher and thinner, out is lower and longer
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime, T = out ? 0.5 : 0.36, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noiseBuf; f.type = 'bandpass'; f.Q.value = 1.1;
    f.frequency.setValueAtTime(out ? 1150 : 1100, t); f.frequency.linearRampToValueAtTime(out ? 560 : 1900, t + T); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v * (out ? 1 : 0.7), t + T * (out ? 0.22 : 0.6)); g.gain.linearRampToValueAtTime(0.0001, t + T);
    s.connect(f); f.connect(g); g.connect(this.sfx); s.start(t, Math.random()); s.stop(t + T + 0.02);
  },
  charge() { this.noise(0.12, 520, 2, 0.22, 0.1, 'bandpass'); }, // sleeve, breath
  charged() { this.noise(0.05, 2600, 2, 0.16, 0.04, 'bandpass'); },
  slam(v = 1) { this.tone(78, 0.28, 'sine', 0.75 * v, -48); this.noise(0.2, 190, 0.8, 0.9 * v, 0.16); this.noise(0.06, 1500, 1, 0.4 * v, 0.045, 'bandpass'); },
});

// ---------------- camera: a punch of field of view ----------------
const FOVK = { x: 0, v: 0, lean: 0, on: false };
function updateMeleeCam(dt) {
  const P = G.player, cam = G.camera, w = P.wind;
  if (G.state !== 'play' && !['dead'].includes(G.state)) { if (P.wind) P.wind = null; P.clickT = -9; }
  const want = w ? -5 * w.q : 0; for (let n = 0; n < 2; n++) { const h = dt / 2; FOVK.v += ((want - FOVK.x) * 190 - FOVK.v * 20) * h; FOVK.x += FOVK.v * h; }
  FOVK.lean = lerp(FOVK.lean, w && w.q ? -0.035 * w.q : 0, Math.min(1, dt * 14));
  if (G.state === 'play' && !_talk) { const live = Math.abs(FOVK.x) > 0.02; if (live || FOVK.on) { cam.fov = G.settings.fov + (live ? clamp(FOVK.x, -8, 10) : 0); cam.updateProjectionMatrix(); FOVK.on = live; } }
  const el = $('charge'); if (el) { const q = w ? w.q : 0; if (q !== FOVK.q) { FOVK.q = q; el.style.opacity = q > 0 ? 1 : 0; el.style.setProperty('--q', q * 360 + 'deg'); el.classList.toggle('full', q >= 1); } }
  for (let i = BURSTS.length - 1; i >= 0; i--) { const s = BURSTS[i], u = (s.userData.t += dt) / s.userData.dur; if (u >= 1) { s.removeFromParent(); s.material.dispose(); BURSTS.splice(i, 1); continue; } const k = 0.55 + 0.6 * (1 - (1 - u) * (1 - u)); s.scale.setScalar(s.userData.s * k); s.material.opacity = 1 - u * u; }
}

// ---------------- the star where it lands ----------------
const BURSTS = []; let _burstTex = null;
function burst(x, y, z, size, heavy) {
  if (!_burstTex) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.translate(64, 64);
    for (const [R1, R0, col] of [[62, 17, 'rgba(255,150,50,.55)'], [50, 12, 'rgba(255,214,120,.9)'], [30, 9, '#fff']]) { g.fillStyle = col; g.beginPath(); for (let i = 0; i < 22; i++) { const a = i / 22 * 6.2832, r = i % 2 ? R0 : R1 * (0.62 + 0.38 * Math.abs(Math.sin(i * 2.7 + 0.6))); g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); }
    _burstTex = new THREE.CanvasTexture(c);
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: _burstTex, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, fog: false, rotation: Math.random() * 6.28, color: heavy ? 0xffffff : 0xc8b8a0 }));
  s.position.set(x, y, z); s.scale.setScalar(size * 0.55); s.userData = { t: 0, dur: heavy ? 0.16 : 0.12, s: size }; s.renderOrder = 20; scene.add(s); BURSTS.push(s);
}

// ---------------- the smear behind a swing ----------------
const TRAIL_N = 14; let _tr = null;
function weaponTip(U) { // how far the business end is from the hand
  if (U.tip !== undefined) return U.tip; const inv = new THREE.Matrix4(), v = new THREE.Vector3(); U.rig.updateWorldMatrix(true, true); inv.copy(U.rig.matrixWorld).invert(); let z = -0.1;
  U.weapon.traverse((m) => { if (!m.isMesh) return; m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox; for (let i = 0; i < 8; i++) { v.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).applyMatrix4(m.matrixWorld).applyMatrix4(inv); z = Math.min(z, v.z); } });
  return (U.tip = z);
}
function updateTrail(g, U, rest) {
  const P = G.player, b = P.blow;
  if (!_tr) {
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAIL_N * 6), 3)); geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(TRAIL_N * 6), 3));
    const ix = []; for (let i = 0; i < TRAIL_N - 1; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } geo.setIndex(ix);
    _tr = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); _tr.frustumCulled = false; _tr.renderOrder = 12; _tr.a = new THREE.Vector3(); _tr.b = new THREE.Vector3(); _tr.e = new THREE.Euler(0, 0, 0, 'YXZ');
  }
  if (_tr.parent !== g) g.add(_tr);
  const T = b && (b.heavy ? T_HEAVY : T_LIGHT), t = b && P.swingT > 0 ? 1 - P.swingT / P.swingDur : -1; _tr.visible = !!b && t > T.a && t < T.f + 0.12; if (!_tr.visible) return;
  const span = (b.heavy ? 0.11 : 0.075) / P.swingDur, pos = _tr.geometry.attributes.position, col = _tr.geometry.attributes.color, fist = b.set === 'fist', tip = fist ? 0 : weaponTip(U), thrust = !fist && ['stab', 'thrust'].includes(b.set) && curMove(b).rag !== 'bat';
  const amp = (fist ? 0.55 : 1) * (b.heavy ? 0.15 + 0.13 * b.q : 0.15) * (t > T.f ? 1 - (t - T.f) / 0.12 : 1) * (0.45 + 0.55 * clamp((AIR.amb || 0.5) / 0.6, 0, 1)), C = b.heavy ? [1, 0.72, 0.42] : [0.85, 0.9, 1];
  for (let i = 0; i < TRAIL_N; i++) {
    const u = Math.max(T.a, t - span * i / (TRAIL_N - 1)), p = movePose(b, b.from || rest, rest, u), k = amp * Math.pow(1 - i / (TRAIL_N - 1), 2.4);
    if (fist) { const r = 0.036 * (1 - i / TRAIL_N); _tr.a.set(p[0], p[1] + r, p[2]); _tr.b.set(p[0], p[1] - r, p[2]); }
    else { _tr.e.set(p[3], p[4], p[5]); _tr.a.set(0, thrust ? 0.02 : 0, tip).applyEuler(_tr.e); _tr.b.set(0, thrust ? -0.02 : 0, thrust ? tip : tip * 0.45).applyEuler(_tr.e); for (const v of [_tr.a, _tr.b]) { v.x += p[0]; v.y += p[1]; v.z += p[2]; } }
    pos.setXYZ(i * 2, _tr.a.x, _tr.a.y, _tr.a.z); pos.setXYZ(i * 2 + 1, _tr.b.x, _tr.b.y, _tr.b.z); col.setXYZ(i * 2, C[0] * k, C[1] * k, C[2] * k); col.setXYZ(i * 2 + 1, C[0] * k * 0.35, C[1] * k * 0.35, C[2] * k * 0.35);
  }
  pos.needsUpdate = col.needsUpdate = true;
}
