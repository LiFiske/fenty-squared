'use strict';
// ============================================================
//  RECORDED SOUNDS (assets/sounds, sources in CREDITS.txt there).
//  To swap a sound: replace the file, or change the lists below. Any file that will not load falls back to the synthesized version.
// ============================================================
const seq = (a, n, ext, from = 1) => Array.from({ length: n - from + 1 }, (_, i) => a + (i + from) + '.' + ext);
// name: [files, loudness, options]. A file can be [file, start, end] in seconds to use part of it
const SAMPLES = {
  pistol: [seq('pistol_', 4, 'wav'), 0.85, { peak: true }],
  rifle: [seq('rifle_', 4, 'wav'), 0.95, { peak: true }],
  shotgun: [['shotgun_1.wav'], 1.2, { peak: true }],
  rack: [[['rack.mp3', 0.6, 1.13]], 0.35],
  reload_pistol: [['reload_pistol.wav'], 0.35], reload_rifle: [['reload_rifle.wav'], 0.4], reload_shotgun: [[['reload_shells.mp3', 0.05, 1.8], ['reload_shells.mp3', 1.1, 2.85]], 0.35],
  dry: [['switch_1.ogg', 'switch_2.ogg'], 0.2],
  z_idle: [['zombie_16.wav', 'zombie_17.wav', 'zombie_18.wav', 'zombie_21.wav', 'zombie_15.wav', 'zombie_20.wav', 'zombie_1.wav', 'zombie_23.wav', 'undead_1.ogg', 'undead_2.ogg', 'undead_3.ogg', 'undead_4.ogg', ['moans.ogg', 0.27, 2.75], ['moans.ogg', 3.67, 6.2], ['moans.ogg', 6.65, 8.85], ['moans.ogg', 11.55, 14.25]], 0.4],
  z_alert: [['zombie_19.wav', 'zombie_9.wav', 'zombie_8.wav', 'zombie_12.wav', 'zombie_10.wav', 'zombie_22.wav', 'zombie_4.wav'], 0.7],
  z_attack: [['zombie_3.wav', 'zombie_5.wav', 'zombie_6.wav', 'zombie_7.wav', 'zombie_11.wav', 'zombie_13.wav', 'zombie_14.wav'], 0.75],
  z_hurt: [['zombie_24.wav', 'zombie_5.wav', 'zombie_13.wav', 'zombie_11.wav'], 0.6],
  z_die: [['zombie_4.wav', 'zombie_14.wav', 'zombie_2.wav', ['moans.ogg', 9.32, 10.2], ['moans.ogg', 10.43, 11.25]], 0.7],
  hit: [[3, 6, 10, 12, 13, 14, 17, 30, 32].map((i) => `hit_${i}.flac`), 0.7],
  hit_heavy: [[7, 8, 26, 27, 28, 29].map((i) => `hit_${i}.flac`), 0.95],
  slice: [[2, 3, 7, 8].map((i) => `splat_${i}.flac`), 0.55],
  splat: [[1, 2, 4, 5, 6].map((i) => `splat_${i}.flac`), 0.45],
  crack: [['wood_cracking_01.ogg', 'wood_cracking_02.ogg', 'wood_cracking_03.ogg', 'wood_cracking_04.ogg'], 0.4],
  swish_light: [seq('swish_', 13, 'wav', 10), 0.22], swish: [seq('swish_', 9, 'wav'), 0.3],
  clang: [seq('metal_hit_0', 5, 'ogg'), 0.4],
  knock: [['knock_1.ogg', 'knock_2.ogg'], 0.7],
  door_open: [seq('door_open_', 8, 'ogg'), 0.4], door_close: [seq('door_close_', 10, 'ogg'), 0.45],
  wood_break: [['wood_breaking_01.ogg', 'wood_breaking_02.ogg', 'wood_breaking_3.ogg', 'wood_breaking_4.ogg'], 0.9],
  bang: [['slam_2.ogg', 'slam_3.ogg', 'wood_slam_03.ogg'], 0.8],
  thud: [['wood_slam_01.ogg', 'wood_slam_04.ogg', 'wood_misc_07.ogg', 'wood_misc_03.ogg', 'wood_falling_03.ogg'], 0.4],
  crash: [['wood_falling_02.ogg', 'wood_falling_05.ogg', 'wood_falling_06.ogg'], 0.8],
  creak: [['wood_squeak_01.ogg', 'wood_squeak_02.ogg'], 0.35],
  glass: [['glass_3.ogg', 'glass_4.ogg', 'glass_5.ogg', 'glass_6.ogg', 'glass_7.wav'], 0.6],
  step_wood: [seq('step_wood_', 4, 'ogg'), 0.12], step_hard: [['step_1.ogg', 'step_2.ogg'], 0.12],
  scream: [[['scream.ogg', 0.6, 1.5]], 0.8],
  flush: [['toilet_1.ogg', 'toilet_2.ogg'], 0.35],
  item: [['item_1.ogg', 'item_2.ogg'], 0.2],
  elev_ding: [['elevator_ding.ogg'], 0.35], elev_door: [['elevator_door.wav'], 0.3],
};
const SMP = { bank: {}, last: {}, ready: 0, failed: [], started: false };

// mono, silence cut off both ends, every clip brought to the same loudness
function trimSample(ctx, b, t0, t1, byPeak) {
  const r = b.sampleRate, n = b.length, a = Math.floor((t0 || 0) * r), z = Math.min(n, t1 ? Math.floor(t1 * r) : n), d = new Float32Array(Math.max(1, z - a));
  for (let c = 0; c < b.numberOfChannels; c++) { const x = b.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] += x[a + i] / b.numberOfChannels; }
  let pk = 1e-6; for (const v of d) pk = Math.max(pk, Math.abs(v));
  let s = 0, e = d.length - 1; while (s < e && Math.abs(d[s]) < pk * 0.03) s++; while (e > s && Math.abs(d[e]) < pk * 0.012) e--;
  s = Math.max(0, s - Math.floor(r * 0.002)); const o = d.slice(s, e + 1);
  let loud = 1e-6; const W = Math.min(o.length, Math.floor(r * 0.08)); for (let i = 0; i + W <= o.length; i += W >> 1) { let q = 0; for (let j = 0; j < W; j++) q += o[i + j] * o[i + j]; loud = Math.max(loud, Math.sqrt(q / W)); }
  const g = byPeak ? 0.95 / pk : Math.min(0.28 / loud, 1.6 / pk), fi = Math.min(o.length, Math.floor(r * 0.001)), fo = Math.min(o.length, Math.floor(r * 0.025));
  for (let i = 0; i < o.length; i++) o[i] *= g * Math.min(1, (i + 1) / fi, (o.length - i) / fo);
  const out = ctx.createBuffer(1, o.length, r); out.copyToChannel(o, 0); return out;
}
async function loadSamples() {
  if (SMP.started || !Audio.ctx) return; SMP.started = true; const ctx = Audio.ctx, raw = {};
  const get = (f) => raw[f] || (raw[f] = assetBytes('sounds', f).then((b) => ctx.decodeAudioData(b)));
  await Promise.all(Object.entries(SAMPLES).map(async ([k, [files, , o]]) => {
    const l = []; for (const f of files) { const [n, a, z] = Array.isArray(f) ? f : [f]; try { l.push(trimSample(ctx, await get(n), a, z, o && o.peak)); SMP.ready++; } catch (e) { SMP.failed.push(n); } }
    if (l.length) SMP.bank[k] = l;
  }));
  if (SMP.failed.length) console.warn('Sounds not loaded, using synthesized ones: ' + SMP.failed.join(', '));
}

Object.assign(Audio, {
  // Plays a random take of a recorded sound, never the same one twice in a row. False if there is no recording
  play(name, { gain = 1, rate = 1, vary = 0.05, cut = 0, delay = 0, bus = null } = {}) {
    const c = this.ctx, l = SMP.bank[name]; if (!c || !l) return false;
    let i = Math.floor(Math.random() * l.length); if (l.length > 1 && i === SMP.last[name]) i = (i + 1) % l.length; SMP.last[name] = i;
    const s = c.createBufferSource(), g = c.createGain(); s.buffer = l[i]; s.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * vary); g.gain.value = SAMPLES[name][1] * gain;
    if (cut) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; s.connect(f); f.connect(g); } else s.connect(g);
    g.connect(bus || this.out || this.sfx); s.start(c.currentTime + delay); this._len = Math.max(this._len || 0, delay + l[i].duration / s.playbackRate.value); return true;
  },
});

const GUN_DRIVE = { pistol: 3.4, rifle: 3.8, shotgun: 3.4 }; // how hard each gun is pushed: higher is louder and dirtier

// ---------------- recordings in place of the synthesized sounds ----------------
{
  const A = Audio, old = {}; for (const k of ['init', 'shot', 'empty', 'reload', 'swing', 'punch', 'clang', 'squish', 'knock', 'door', 'doorBreak', 'step', 'hurt', 'pickup', 'glass', 'thud', 'scream', 'ding', 'flush', 'zombie', 'shuffle', 'impact', 'crunch', 'whoosh']) old[k] = A[k];
  const floorKind = () => { const F = G.F, P = G.player, r = F && P && F.rooms[F.roomAt(P.x, P.z)]; return !r ? 'concrete' : r.hall ? 'carpet' : r.stair ? 'concrete' : r.kind || 'wood'; };
  Object.assign(A, {
    init() { old.init.call(A); loadSamples(); },
    shot(kind) {
      if (A.out || !A.gun) return A.shotAt(kind);
      A.gun.drive.gain.value = GUN_DRIVE[kind] || 3; A.duck(); A.out = A.gun.drive; try { A.shotAt(kind); } finally { A.out = null; } // yours, right in front of you
      if (kind === 'shotgun') A.play('rack', { delay: 0.32 });
    },
    shotAt(kind) {
      if (!A.play(kind, { vary: 0.03 })) return old.shot.call(A, kind);
      const k = kind === 'shotgun' ? 1.3 : kind === 'rifle' ? 1 : 0.8; A.tone(95, 0.16, 'sine', 0.75 * k, -60); A.noise(0.05, 3200, 0.7, 0.5 * k, 0.035, 'highpass'); // the thump and the crack a small microphone misses
    },
    empty() { A.play('dry') || old.empty.call(A); },
    reload(kind = 'pistol', dur = 9) {
      const n = 'reload_' + kind, r = SMP.bank[n] ? clamp(SMP.bank[n][0].duration / dur, 1, 1.3) : 1; if (!A.play(n, { rate: r, vary: 0.02 })) return old.reload.call(A);
      if (kind === 'shotgun') A.play('rack', { delay: Math.max(0.4, dur - 0.55) });
    },
    swing() { A.play('swish') || old.swing.call(A); },
    whoosh(w = 1) { if (!A.play(w < 0.6 ? 'swish_light' : 'swish', { rate: clamp(1.25 - w * 0.4, 0.6, 1.1), gain: 0.7 + w * 0.4 })) return old.whoosh.call(A, w); A.out2 = A.out; const g = A.ctx.createGain(); g.gain.value = 0.35; g.connect(A.out || A.sfx); A.out = g; try { old.whoosh.call(A, w); } finally { A.out = A.out2; } },
    punch() { A.play('hit') || old.punch.call(A); },
    impact(pw = 1, o = {}) {
      if (!A.play(pw >= 1.15 ? 'hit_heavy' : 'hit', { gain: 0.6 + 0.4 * pw, rate: 1.08 - 0.08 * pw })) return old.impact.call(A, pw, o);
      A.tone(105 - 20 * pw, 0.13, 'sine', 0.35 * pw, -50); if (o.blade) A.play('slice'); if (o.head) A.play('splat', { gain: 0.9 }); if (o.kill || o.head) A.play('crack', { rate: 0.85 });
    },
    squish() { A.play('splat') || old.squish.call(A); },
    crunch() { A.play('crack', { rate: 0.85 }) || old.crunch.call(A); },
    clang() { A.play('clang') || old.clang.call(A); },
    knock() { A.play('knock') || old.knock.call(A); },
    door(open = true) { A.play(open ? 'door_open' : 'door_close') || old.door.call(A); },
    doorBreak() { if (!A.play('wood_break')) return old.doorBreak.call(A); A.play('bang'); A.tone(80, 0.3, 'sine', 0.4, -40); },
    thud() { A.play('thud') || old.thud.call(A); },
    glass() { A.play('glass') || old.glass.call(A); },
    step(v = 1) {
      const k = floorKind(), soft = k === 'carpet' || k === 'hallcarpet', wood = soft || k === 'wood';
      A.play(wood ? 'step_wood' : 'step_hard', { gain: v, vary: 0.1, cut: soft ? 650 : wood ? 2600 : 0 }) || old.step.call(A, v);
    },
    shuffle(v = 1) { A.noise(0.16, 700, 0.8, 0.11 * v, 0.13, 'bandpass'); A.play('step_wood', { gain: v, rate: 0.8, vary: 0.12, cut: 900 }) || A.noise(0.07, 170, 1, 0.4 * v, 0.06); },
    zombie(kind, v = 1, vol = 1) { A.play('z_' + kind, { gain: vol, rate: Math.pow(v, 0.6), vary: 0.06 }) || old.zombie.call(A, kind, v, vol); }, // smaller pitch range than the synth: recordings turn silly when shifted far
    hurt() { if (!A.play('hit_heavy', { gain: 0.8, cut: 1800 })) return old.hurt.call(A); A.tone(62, 0.2, 'sine', 0.4, -20); },
    scream() { A.play('scream', { vary: 0.03 }) || old.scream.call(A); },
    pickup() { A.play('item', { bus: A.dry }) || old.pickup.call(A); },
    ding() { if (!A.play('elev_ding', { vary: 0 })) return old.ding.call(A); A.play('elev_door', { delay: 0.45, vary: 0 }); },
    flush() { A.play('flush', { vary: 0.03 }) || old.flush.call(A); },
  });
}
