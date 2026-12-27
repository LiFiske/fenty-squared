'use strict';
// ============================================================
//  INTRO: black screen, a helicopter, gunfire, screaming thirteen floors down. An explosion. Chuck, in bed.
//  Then Cynthia from 1311 at the door, and everything that depends on what he says to her.
// ============================================================
const CYN = 'Cynthia', CINE_BLACK = 8, CINE_END = 8.2; // seconds of black, then seconds of camera work
const KNOCK_LINES = ['"Let me in! Please! Something is wrong! Help!!"', '"Hey! Chuck! Let me in!"', '"Let me in! Please! Something is wrong! Help!!"'];
function hasPistol() { return G.player.inv.some((s) => ITEMS[s.id].cat === 'gun'); }
function aptDoor() { return G.F.doors.find((d) => d.key === 'apt1313'); }
function nightstand(F) { // the one beside the bed Chuck sleeps in
  const b = aptBed(F); let best = null, bd = 1e9; for (const i of F.interact) if (i.type === 'container' && i.name === 'Nightstand' && i.unit === '1313') { const d = dist2(i.x, i.z, b.x, b.z); if (d < bd) { bd = d; best = i; } } return best;
}
function aptBed(F) { // hips spot, foot direction, and the room around it
  const A = F.playerApt, r = A.bed.r, e = A.bed.e, W = (u, v) => A.m.f(u, v), cu = (r[0] + r[2]) / 2, cv = (r[1] + r[3]) / 2;
  const hd = e === 'u0' ? [r[0], cv] : e === 'u1' ? [r[2], cv] : e === 'v0' ? [cu, r[1]] : [cu, r[3]], ft = e === 'u0' ? [r[2], cv] : e === 'u1' ? [r[0], cv] : e === 'v0' ? [cu, r[3]] : [cu, r[1]];
  const h = W(hd[0], hd[1]), f = W(ft[0], ft[1]), L = Math.hypot(f[0] - h[0], f[1] - h[1]), d = [(f[0] - h[0]) / L, (f[1] - h[1]) / L], w = A.toW(r);
  const z = A.zones.find((q) => q.kind !== 'bath' && cu > q.r[0] && cu < q.r[2] && cv > q.r[1] && cv < q.r[3]);
  return { x: h[0] + d[0] * 1.06, z: h[1] + d[1] * 1.06, d, rect: w, room: z ? A.toW(z.r) : F.unitSpots['1313'].rect };
}
function bedroomDoor(F, room) { return F.doors.filter((d) => d.unit === '1313' && d.kind === 'inner' && /bed/.test(d.key)).sort((a, b) => dist2(a.cx, a.cz, (room[0] + room[2]) / 2, (room[1] + room[3]) / 2) - dist2(b.cx, b.cz, (room[0] + room[2]) / 2, (room[1] + room[3]) / 2))[0]; }

// best standing room inside a rectangle that can actually be walked to from the front door, without leaving the apartment
function reachSpot(F, rect, score) {
  const was = F.flow, d = F.unitSpots['1313'].door, fl = F.flow = new was.constructor(was.length); computeFlow(F, d[0], d[1]); F.flow = was; let best = null, bs = 1e9;
  for (let j = Math.floor(rect[1] / CELL); j <= rect[3] / CELL; j++) for (let i = Math.floor(rect[0] / CELL); i <= rect[2] / CELL; i++) {
    const k = j * F.cols + i, x = (i + 0.5) * CELL, z = (j + 0.5) * CELL; if (!F.nav[k] || fl[k] < 0 || x < rect[0] + 0.3 || x > rect[2] - 0.3 || z < rect[1] + 0.3 || z > rect[3] - 0.3) continue;
    const s = score(x, z); if (s >= bs || inWall(F, x, z, 0.26) || (F.pieces || []).some((p) => circleHits(curRect(p), x, z, 0.28))) continue; bs = s; best = { x, z };
  }
  return best;
}

// ---------------- the noise outside ----------------
let _cineA = null;
function cineAudio() {
  cineAudioStop(); const A = Audio, c = A.ctx; if (!c) return;
  const out = c.createGain(), glass = c.createBiquadFilter(); glass.type = 'lowpass'; glass.frequency.value = 620; glass.connect(out); out.connect(A.sfx); out.gain.value = 1;
  const far = c.createBiquadFilter(), fg = c.createGain(); far.type = 'lowpass'; far.frequency.value = 480; fg.gain.value = 0.85; far.connect(fg); fg.connect(out); // screams, thirteen floors down
  // helicopter: noise and a low thud, chopped by the blades
  const src = c.createBufferSource(); src.buffer = A.noiseBuf; src.loop = true; src.playbackRate.value = 0.6; const chop = c.createGain(); chop.gain.value = 0.32; const lfo = c.createOscillator(), depth = c.createGain(); lfo.type = 'sawtooth'; lfo.frequency.value = 11.5; depth.gain.value = -0.3; lfo.connect(depth); depth.connect(chop.gain);
  const eng = c.createOscillator(), eg = c.createGain(); eng.type = 'sawtooth'; eng.frequency.value = 74; eg.gain.value = 0.14; eng.connect(eg); eg.connect(chop); src.connect(chop);
  const pass = c.createGain(), pan = c.createStereoPanner ? c.createStereoPanner() : null, t = c.currentTime; pass.gain.setValueAtTime(0.05, t); pass.gain.linearRampToValueAtTime(1.5, t + 4.2); pass.gain.linearRampToValueAtTime(0.6, t + CINE_BLACK); pass.gain.linearRampToValueAtTime(0.0001, t + CINE_BLACK + 7);
  chop.connect(pass); if (pan) { pan.pan.setValueAtTime(-0.9, t); pan.pan.linearRampToValueAtTime(0.8, t + CINE_BLACK); pass.connect(pan); pan.connect(glass); } else pass.connect(glass);
  src.start(); lfo.start(); eng.start(); lfo.stop(t + 16); eng.stop(t + 16); src.stop(t + 16);
  _cineA = { out, glass, far, n: [src, lfo, eng] };
}
function cineAudioStop() { if (!_cineA) return; const a = _cineA; _cineA = null; try { a.out.gain.setTargetAtTime(0.0001, Audio.ctx.currentTime, 0.12); for (const n of a.n) n.stop(Audio.ctx.currentTime + 0.6); } catch (e) {} setTimeout(() => a.out.disconnect(), 900); }
function cineVia(k, fn) { if (!_cineA) return; const was = Audio.out; Audio.out = _cineA[k]; try { fn(); } finally { Audio.out = was; } }
function farScream(k) { cineVia('far', () => { const f = 620 + Math.random() * 380, d = 0.7 + Math.random() * 0.8; Audio.tone(f, d, 'sawtooth', 0.34 * k, Math.random() < 0.6 ? -220 : 160); Audio.tone(f * 1.51, d * 0.8, 'triangle', 0.2 * k, -160); Audio.noise(d, 900, 3, 0.3 * k, d * 0.8, 'bandpass'); }); }
function bigBoom() {
  Audio.noise(2.8, 160, 0.7, 1.2, 2.2); Audio.noise(0.5, 1500, 0.6, 0.55, 0.35); Audio.tone(52, 1.6, 'sine', 0.65, -28); Audio.tone(88, 0.6, 'triangle', 0.3, -50);
  for (let i = 0; i < 7; i++) Audio.tone(2100 + Math.random() * 2600, 0.12 + Math.random() * 0.2, 'triangle', 0.035, -300, 1, 0.12 + Math.random() * 0.9); // glasses in the cupboard
}
// [time, what]: everything heard while the screen is black
const CINE_CUES = [[1.6, 'pop'], [2.3, 'scream'], [2.6, 'burst'], [3.7, 'scream'], [4.1, 'pop'], [4.4, 'burst'], [5.0, 'scream'], [5.5, 'scream'], [5.9, 'burst'], [6.6, 'scream'], [6.9, 'pop'], [7.2, 'scream']];
function cineCue(w) {
  if (w === 'scream') farScream(0.8 + Math.random() * 0.5);
  else { const n = w === 'pop' ? 2 : 6 + Math.floor(Math.random() * 5); for (let i = 0; i < n; i++) setTimeout(() => cineVia('glass', () => { Audio.noise(0.2, 1500, 0.8, 0.75, w === 'pop' ? 0.18 : 0.09); Audio.tone(120, 0.08, 'square', 0.16, -60); }), i * (w === 'pop' ? 420 : 95)); }
}

// ---------------- the scene ----------------
function startIntro(again) { // again: you already sat through the opening
  const F = G.F, P = G.player, B = aptBed(F);
  $('hud').classList.remove('hidden'); G.state = 'play'; P.frozen = true;
  for (const k of ['introResolved', 'kickedOut', '_sc1', '_sc2', '_sc3', 'peteOut', 'race', 'onDialogEnd', 'onDialogFx', 'raceSaid']) G[k] = null;
  G.introDone = false; G.introT = 0; G.waitT = 0; G.knockT = 0; G.knockN = 0; if (!again) G.cynSeed = 1 + Math.floor(Math.random() * 1e8);
  P.y = 0; P.pitch = 0; P.vy = 0; G.introDoor = aptDoor(); const dd = G.introDoor; Object.assign(dd, { open: false, locked: false, broken: false });
  // where he ends up standing: beside the bed, on whichever side has floor
  const s = [-B.d[1], B.d[0]]; let spot = null; for (const g of [1, -1]) { const w = 1.2, x = B.x + s[0] * g * w, z = B.z + s[1] * g * w, n = reachSpot(F, B.room, (X, Z) => dist2(X, Z, x, z)) || { x, z }, q = dist2(n.x, n.z, x, z); if (!spot || q < spot.q - 0.05) spot = { x: n.x, z: n.z, q, g }; }
  const bd = bedroomDoor(F, B.room) || dd; P.x = spot.x; P.z = spot.z; P.yaw = Math.atan2(-(bd.cx - P.x), -(bd.cz - P.z));
  if (!again) { snapshotFloor(); G.floorSnap.intro = true; }
  const girl = G.introGirl = spawnEnt(F, { kind: 'npc', type: 'egirl', male: false, name: CYN, x: dd.cx, z: dd.cz - 1.3, unit: '1311', seed: G.cynSeed }); girl.rot = 0; girl.frozen = true; girl.hiding = true;
  const z = G.introZombie = spawnEnt(F, { kind: 'zombie', type: 'normie', look: 'dj', male: true, name: 'Pete', x: 52, z: 46.5, seed: 777 }); z.state = 'idle'; z.held = true;
  $('fade').style.transition = 'none'; setObjective('Wake up.');
  if (again) { $('fade').style.opacity = 0; wakeUp(); return; }
  // Chuck, asleep on top of the covers
  const h = makeHumanoid(looksFor('chuck', true, new RNG(11), false)); F.dyn.add(h.group);
  G.cine = { t: 0, h, B, spot, s: [s[0] * spot.g, s[1] * spot.g], cue: 0, stage: 0, path: cinePath(F, B, spot, P.yaw) };
  $('fade').style.opacity = 1; document.body.classList.add('cine'); $('click-to-play').classList.add('hidden'); cineAudio(); poseChuck(G.cine, 0);
}
function cinePath(F, B, spot, yaw) { // high corner -> down and around -> behind his head, kept inside the room and out of tall furniture
  const R0 = [B.room[0] + 0.3, B.room[1] + 0.3, B.room[2] - 0.3, B.room[3] - 0.3]; let c = null;
  for (const x of [R0[0], R0[2]]) for (const z of [R0[1], R0[3]]) { const d = dist2(x, z, B.x, B.z) + (losClear(F, x, z, B.x, B.z) ? 3 : 0); if (!c || d > c.d) c = { x, z, d }; }
  const f = [-Math.sin(yaw), -Math.cos(yaw)], end = [spot.x - f[0] * 0.85, spot.z - f[1] * 0.85], cols = [];
  const a0 = Math.atan2(c.z - B.z, c.x - B.x), r0 = Math.hypot(c.x - B.x, c.z - B.z), a1 = Math.atan2(end[1] - spot.z, end[0] - spot.x); let best = null;
  for (const w of [0, 1]) {
    let da = wrapAng(a1 - a0); if (w) da -= Math.sign(da || 1) * Math.PI * 2; const pts = []; let bad = 0;
    for (let i = 0; i <= 60; i++) {
      const k = i / 60, a = a0 + da * k, r = lerp(r0, 0.85, k * (2 - k)), fx = lerp(B.x, spot.x, k), fz = lerp(B.z, spot.z, k), y = lerp(2.5, 1.72, k * k * (3 - 2 * k)); let x = clamp(fx + Math.cos(a) * r, R0[0] - 0.05, R0[2] + 0.05), z = clamp(fz + Math.sin(a) * r, R0[1] - 0.05, R0[3] + 0.05);
      queryColliders(F, x - 0.25, z - 0.25, x + 0.25, z + 0.25, cols); for (let n = 0; n < 12 && cols.some((q) => q.h > y - 0.15 && x > q.x1 - 0.2 && x < q.x2 + 0.2 && z > q.z1 - 0.2 && z < q.z2 + 0.2); n++) { x = lerp(x, fx, 0.12); z = lerp(z, fz, 0.12); bad++; }
      pts.push([x, y, z]);
    }
    const score = bad + Math.max(0, 1.9 - Math.abs(da)) * 25 + Math.max(0, Math.abs(da) - 4.2) * 15; if (!best || score < best.score) best = { score, pts };
  }
  let P = best.pts; for (let n = 0; n < 4; n++) P = P.map((p, i) => i && i < 60 ? p.map((v, j) => (P[i - 1][j] + v * 2 + P[i + 1][j]) / 4) : p); return P;
}
function wrapAng(a) { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; }
// t: seconds after the explosion
const CHUCK = {
  lie: { by: -0.8, T: -1.5, th: -1.54, sh: 0.05, ar: -0.12, el: -0.25, hd: 0.1, y: 0.555 }, jolt: { by: -0.8, T: -1.25, th: -1.6, sh: 0.2, ar: -0.4, el: -0.6, hd: 0.5, y: 0.555 },
  sit: { by: -0.8, T: 0.12, th: -1.54, sh: 0.1, ar: 0.35, el: -0.2, hd: 0.05, y: 0.555 }, edge: { by: -0.27, T: 0.22, th: -1.5, sh: 1.4, ar: -0.25, el: -0.5, hd: -0.1, y: 0 }, up: { by: 0, T: 0, th: 0, sh: 0.04, ar: 0, el: -0.2, hd: 0, y: 0 },
};
function poseChuck(C, t) {
  const E = (a, b) => { const k = clamp((t - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); }, K = CHUCK, B = C.B, P = G.player;
  let a = K.lie, b = K.jolt, k = E(0.1, 0.35) * (1 - E(0.7, 1.4)); if (t >= 2.7) { a = K.lie; b = K.sit; k = E(2.7, 3.6); } if (t >= 3.9) { a = K.sit; b = K.edge; k = E(3.9, 4.8); } if (t >= 5.0) { a = K.edge; b = K.up; k = E(5.0, 5.9); }
  const L = (f) => lerp(a[f], b[f], k), p = C.h.parts, g = C.h.group, foot = Math.atan2(B.d[0], B.d[1]), side = Math.atan2(C.s[0], C.s[1]), ex = B.x + C.s[0] * 0.5, ez = B.z + C.s[1] * 0.5, m = E(3.9, 4.8), u = E(5.0, 5.9);
  g.position.set(lerp(lerp(B.x, ex, m), C.spot.x, u), L('y'), lerp(lerp(B.z, ez, m), C.spot.z, u)); g.rotation.y = lerpAngle(lerpAngle(foot, side, m), P.yaw + Math.PI, E(5.2, 6.2));
  C.h.body.position.y = L('by'); p.torso.rotation.x = L('T') + (t < 2.7 ? Math.sin(t * 1.9) * 0.008 : 0); p.legL.rotation.x = L('th'); p.legR.rotation.x = L('th') * 0.97; p.kneeL.rotation.x = L('sh'); p.kneeR.rotation.x = L('sh') + 0.05;
  p.armL.rotation.x = L('ar'); p.armR.rotation.x = L('ar') * 1.1; p.elbowL.rotation.x = L('el'); p.elbowR.rotation.x = L('el'); p.armL.rotation.z = lerp(-0.12, 0, u); p.armR.rotation.z = lerp(0.12, 0, u); p.head.rotation.x = L('hd'); p.head.rotation.y = Math.sin(clamp((t - 1.9) / 1.6, 0, 1) * Math.PI) * 0.5;
}
let _cq = null;
function cineCam() { // runs instead of the first-person camera
  const C = G.cine, P = G.player, cam = G.camera, t = Math.max(0, C.t - CINE_BLACK); _cq = _cq || [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  poseChuck(C, t); const E = (a, b) => { const k = clamp((t - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); }, k = E(2.4, 6.7), q = k * 60, i = Math.min(59, Math.floor(q)), a = C.path[i], b = C.path[i + 1], f = q - i, fw = [-Math.sin(P.yaw), -Math.cos(P.yaw)], z = E(6.7, CINE_END);
  const pos = _cq[0].set(lerp(a[0], b[0], f), lerp(a[1], b[1], f), lerp(a[2], b[2], f)), eye = _cq[1].set(P.x, EYE, P.z); pos.lerp(eye, z);
  const look = _cq[2]; C.h.group.updateMatrixWorld(true); C.h.parts.head.localToWorld(look.set(0, 0.05, 0)); if (t < 2.7) { look.x = lerp(look.x, C.B.x, 0.7); look.z = lerp(look.z, C.B.z, 0.7); }
  const w = E(5.4, 7.2); look.x = lerp(look.x, P.x + fw[0] * 3, w); look.z = lerp(look.z, P.z + fw[1] * 3, w); look.y = lerp(look.y, EYE, w);
  const sh = t < 2.4 && C.t > CINE_BLACK ? Math.pow(1 - t / 2.4, 2) * 0.09 : 0; cam.position.set(pos.x + (Math.random() - 0.5) * sh, pos.y + (Math.random() - 0.5) * sh, pos.z + (Math.random() - 0.5) * sh);
  const dx = look.x - pos.x, dy = look.y - pos.y, dz = look.z - pos.z; cam.rotation.set(Math.atan2(dy, Math.hypot(dx, dz)), Math.atan2(-dx, -dz), sh * (Math.random() - 0.5) * 0.6, 'YXZ');
  C.h.group.visible = !(z > 0 && pos.distanceTo(eye) < 0.42); const fov = lerp(62, G.settings.fov, z); if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); }
}
function updateCine(dt) {
  const C = G.cine, t0 = C.t, now = performance.now(); C.t += Math.max(dt, Math.min(0.3, (now - (C.now || now)) / 1000)); C.now = now; const t = C.t - CINE_BLACK;
  while (C.cue < CINE_CUES.length && C.t >= CINE_CUES[C.cue][0]) cineCue(CINE_CUES[C.cue++][1]);
  if (t0 < CINE_BLACK && t >= 0) { bigBoom(); $('fade').style.opacity = 0; const l = G.firePool && G.firePool[0]; if (l) { const w = G.F.unitSpots['1313'].rect; C.fl = l; l.userData.busy = true; l.position.set(C.B.x, 1.9, w[3] - 0.25); } }
  if (C.fl) { C.fl.intensity = Math.max(0, 26 * (1 - t / 1.7)) * (0.75 + Math.random() * 0.25); C.fl.distance = 11; if (t > 1.7) { cineFlashOff(C); } }
  const at = (x, n, fn) => { if (C.stage === n && t >= x) { C.stage++; fn(); } };
  at(0.5, 0, () => subtitle('', 'SATURDAY. 7:42 AM. UNIT 1313.', 1.6)); at(2.1, 1, () => { knockBurst(); subtitle(CYN, '"Hey! Chuck! Let me in!"', 3); }); at(4.3, 2, () => knockBurst()); at(6.3, 3, () => { knockBurst(); subtitle(CYN, KNOCK_LINES[0], 4); });
  if (Input.pressed.Space || Input.pressed.Enter) { if (C.stage < 4) { if (t < 0) bigBoom(); subtitle(CYN, C.stage < 2 ? '"Hey! Chuck! Let me in!"' : KNOCK_LINES[0], 4); knockBurst(); G.knockN = C.stage < 2 ? 0 : 1; } else G.knockN = 1; endCine(); return; }
  if (t >= CINE_END) { G.knockN = 1; endCine(); }
}
function cineFlashOff(C) { if (C.fl) { C.fl.intensity = 0; C.fl.distance = 8; C.fl.userData.busy = false; C.fl = null; } }
function endCine(quiet) { // also when quitting halfway
  const C = G.cine; if (!C) return; G.cine = null; cineFlashOff(C); if (C.h.group.parent) C.h.group.parent.remove(C.h.group); document.body.classList.remove('cine'); cineAudioStop();
  $('fade').style.opacity = 0; G.camera.fov = G.settings.fov; G.camera.updateProjectionMatrix(); if (!quiet) { G.player.shake = 0; wakeUp(); }
}
function wakeUp() {
  const P = G.player; P.frozen = false; P.eyeY = EYE; P.pitch = 0; G.knockT = 3.4; setObjective('Answer the door. Your handgun is in the nightstand.');
  if (!Input.locked && !G.noLock) $('click-to-play').classList.remove('hidden');
}
function updateIntro(dt) {
  if (G.introDone) return; const P = G.player, girl = G.introGirl, z = G.introZombie;
  if (girl && !girl.dead && girl.frozen) { girl.rot = G._sc1 ? Math.PI / 2 : 0; girl.moving = false; girl.hiding = true; }
  if (z && z.held) { z.state = 'idle'; z.wx = 0; z.wz = 0; }
  if (G.cine) { updateCine(dt); return; }
  if (G.race) { updateRace(); return; }
  if (G.introResolved) return;
  G.waitT += dt; G.knockT -= dt;
  if (G.knockT <= 0) { G.knockT = 3.6 + Math.random() * 2; knockBurst(); subtitle(CYN, KNOCK_LINES[G.knockN++ % KNOCK_LINES.length], 3); }
  if (G.waitT > 75) { G.introResolved = true; G.introDoor = null; Audio.on(girl, () => Audio.scream(), { gain: 2, max: 40 }); subtitle('', '<i>The pounding stops. You hear her scream, then groaning.</i>', 5); turnGirl(true); }
}
function knockBurst() { let n = 0; const go = () => { if (G.introDone || G.introResolved || !G.introDoor || n++ >= 4) return; if (G.state === 'play') { Audio.door_(G.introDoor, () => Audio.knock(), { gain: G.cine ? 9 : 4, max: 40 }); G.introDoor.shake = 0.15; if (!G.cine && G.player && G.F && dist2(G.player.x, G.player.z, G.introDoor.cx, G.introDoor.cz) < 6) G.player.shake = 0.12; } setTimeout(go, 150 + Math.random() * 80); }; go(); }

// ---------------- answering the door ----------------
function introDoorChoice() {
  if (G.introResolved) return;
  if (G.introDoor.barr) { logMsg('You would have to move the ' + G.introDoor.barr.label + ' first. (G)', 'info'); return; }
  showChoice('<b>Your neighbor Cynthia is pounding on your door.</b><br><span style="color:#c8b490">She sounds terrified. Something else is groaning down the hall.</span>', [
    { t: 'Let her in.', fn: () => { requestLock(); letHerIn(); } },
    { t: 'Look through the peephole.', fn: () => peephole() },
  ]);
}
function letHerIn() {
  G.introResolved = true; const F = G.F, d = G.introDoor, girl = G.introGirl, P = G.player;
  d.open = true; Audio.door_(d, () => Audio.door(), { gain: 1.6 }); G.introDoor = null; girl.frozen = false; girl.hiding = false;
  const inside = F.unitSpots['1313'].door, tx = inside[0], tz = inside[1] + 0.7; let k = 0;
  const step = () => { // she darts inside, past you if she has to
    if (G.F !== F || girl.dead) return; if (G.state === 'paused') { setTimeout(step, 100); return; }
    const dx = tx - girl.x, dz = tz - girl.z, l = Math.hypot(dx, dz), px = P.x - girl.x, pz = P.z - girl.z, pd = Math.hypot(px, pz) || 0.01; if (pd < 1.15) moveCircle(F, P, px / pd * 0.09, (pz / pd + 0.4) * 0.09, 0.28, P.y);
    if (l > 0.15 && k++ < 60) { girl.x += dx / l * Math.min(l, 0.12); girl.z += dz / l * Math.min(l, 0.12); girl.rot = Math.atan2(dx, dz); girl.moving = true; girl.spd = 4; setTimeout(step, 30); return; }
    girl.moving = false; d.open = false; Audio.door_(d, () => Audio.door(false), { gain: 1.6 }); saveDoor(F, d);
    G.onDialogFx = cynthiaFx; startDialog(girl, 'intro_cynthia');
  }; step();
}
function cynthiaFx(fx, npc) {
  const F = G.F;
  if (fx === 'hide') { npc.recruited = true; npc.stay = true; npc.follow = false; G.stats.saved++; const B = aptBed(F), bd = bedroomDoor(F, B.room), n = reachSpot(F, B.room, (x, z) => -dist2(x, z, bd.cx, bd.cz)) || { x: npc.x, z: npc.z }; npc.script = { k: 'hide', x: n.x, z: n.z, door: bedroomDoor(F, B.room), t: 0 }; peteComes(); }
  else if (fx === 'race') { const s = nightstand(F), n = reachSpot(F, aptBed(F).room, (x, z) => dist2(x, z, s.x, s.z)) || s; npc.hiding = false; npc.script = { k: 'gun', x: n.x, z: n.z, ns: s, t: 0, look: 0.9, dig: 0 }; G.race = true; setObjective('She is going for YOUR gun. Get to the nightstand first, or get in her way.'); }
  else if (fx === 'leave') { npc.follow = false; npc.recruited = false; npc.hostile = false; npc.hiding = true; const d = aptDoor(); npc.script = { k: 'out', x: d.cx, z: d.cz - 1.25, d, t: 0 }; G.race = null; G.kickedOut = true; setObjective('Let her go.'); }
}
function peteComes(quiet) { // he followed her
  if (G.peteOut) return; G.peteOut = true; const F = G.F, z = G.introZombie, d = aptDoor();
  setTimeout(() => {
    if (G.F !== F) return; z.held = false; if (!z.dead) { z.x = d.cx + 1.5; z.z = d.cz - 1.2; z.state = 'chase'; z.target = G.player; z.alertT = 30; setTimeout(() => growl(z, 'alert', 1.2), 600); }
    d.hp = Math.min(d.hp, 28);
    G.introDone = true;
    setObjective('Deal with Pete. (Left click to punch, hold it for a big one, F to kick' + (hasPistol() ? '.)' : ', or grab the handgun from your nightstand.)')); snapshotFloor();
  }, 1400);
}

// ---------------- Cynthia moves around on her own ----------------
function npcGoto(F, e, S, dt, spd) { // her own path, not the one zombies follow to you. True once she is there
  const d = dist2(e.x, e.z, S.x, S.z); if (d < 0.28) { e.moving = false; return true; }
  S.pt = (S.pt || 0) - dt; if (!S.flow || S.pt <= 0) { S.pt = 1.2; const was = F.flow; F.flow = S.flow || new was.constructor(was.length); computeFlow(F, S.x, S.z); S.flow = F.flow; F.flow = was; }
  let dir = null; if (d > 0.7) { const was = F.flow; F.flow = S.flow; dir = flowDir(F, e.x, e.z); F.flow = was; } if (!dir) dir = [(S.x - e.x) / d, (S.z - e.z) / d];
  e.rot = lerpAngle(e.rot, Math.atan2(dir[0], dir[1]), dt * 10); const r = entMove(F, e, dir[0], dir[1], spd, dt); e.moving = true; e.spd = spd;
  if (r.door) { const q = F.doors.find((x) => x.col === r.door); if (q && !q.open && !q.locked && !q.barr) toggleDoor(F, q, true, true); } return false;
}
function npcScript(F, e, dt) {
  const S = e.script, P = G.player, pd = dist2(e.x, e.z, P.x, P.z); S.t += dt;
  if (S.k === 'runner') { runnerScript(F, e, dt); return; }
  if (S.k === 'hide') {
    if (!npcGoto(F, e, S, dt, 2.6) && S.t < 14) return; e.script = null; e.stay = true;
    const d = S.door; if (d && d.open && !d.broken && dist2(P.x, P.z, d.cx, d.cz) > 1) toggleDoor(F, d, false); return;
  }
  if (S.k === 'out') {
    if (!npcGoto(F, e, S, dt, 2.2) && S.t < 12) return; e.script = null; e.moving = false; e.x = S.x; e.z = S.z; if (!S.d.barr) toggleDoor(F, S.d, false); e.frozen = true; e.rot = Math.PI / 2;
    setTimeout(() => { if (G.F !== F || e.dead) return; Audio.on(e, () => Audio.scream(), { gain: 2, max: 40 }); subtitle('', '<i>You hear her scream, then groaning.</i>', 4); turnGirl(true); }, 2200); return;
  }
  if (S.k === 'caught') { // you got there first
    e.moving = false; if (pd > 2 || !losClear(F, e.x, e.z, P.x, P.z)) { S.x = P.x; S.z = P.z; if (S.t < 6) { npcGoto(F, e, S, dt, 2.2); return; } } if (G.state !== 'play') return; e.script = null; e.hostile = false; e.hiding = false; G.onDialogFx = cynthiaFx; startDialog(e, 'cynthia_leave'); return;
  }
  // going for the gun
  if (S.look > 0) { S.look -= dt; e.moving = false; e.rot += Math.sin(S.t * 7) * dt * 5; return; }
  const inWay = pd < 1.15 && P.hp > 0 && losClear(F, e.x, e.z, P.x, P.z, true);
  if ((inWay || e.hostile && pd < 1.4) && e.atkCd <= 0) { // hands off
    e.atkCd = 1.05; e.swing = 0.3; e.rot = Math.atan2(P.x - e.x, P.z - e.z); Audio.on(e, () => Audio.punch()); damagePlayer(6 + Math.random() * 4, e); P.shake = Math.max(P.shake, 0.35);
  }
  if (e.atkCd > 0.75) { e.moving = false; return; }
  if (!npcGoto(F, e, S, dt, 3.3)) return;
  e.rot = lerpAngle(e.rot, Math.atan2(S.ns.x - e.x, S.ns.z - e.z), dt * 10); if (inWay) return; // can't rummage and fight at the same time
  if (S.dig === 0) subtitle('', '<i>She is tearing through your nightstand.</i>', 2); S.dig += dt; S.rt = (S.rt || 0) - dt; if (S.rt <= 0) { S.rt = 0.45; Audio.on(e, () => Audio.noise(0.3, 1200, 2, 0.35, 0.25, 'bandpass'), { gain: 1.4 }); } if (Math.random() < dt * 5) e.swing = 0.25;
  if (S.dig < 2.4) return;
  const st = F.state.containers[S.ns.id]; if (st) { let am = 0; st.items = st.items.filter((i) => { if (i.id === 'mag_9mm') am += i.qty * roundsIn(i); return i.id !== 'handgun' && i.id !== 'mag_9mm'; }); S.am = am; }
  setNpcWeapon(e, 'handgun'); e.ammo = S.am || 0; e.script = null; e.hostile = true; e.atkCd = 1.1; Audio.on(e, () => Audio.empty(), { gain: 2 }); setObjective('Cynthia has your gun. Break her line of sight, or take it back.');
}
function updateRace() {
  const e = G.introGirl, P = G.player, F = G.F; if (G.state !== 'play') return;
  if (e.dead) { G.race = null; peteComes(true); return; }
  if (e.script && e.script.k === 'gun' && hasPistol()) { e.hostile = false; e.script = { k: 'caught', t: 0, x: P.x, z: P.z }; e.atkCd = 0; return; }
  const r = F.unitSpots['1313'].rect; if (e.hostile && !e.script && (P.x < r[0] || P.x > r[2] || P.z < r[1] - 0.4 || P.z > r[3] + 2)) { G.race = null; G.introZombie.held = false; G.introDone = true; setObjective('Get to the ground floor. ' + openStairText(13)); }
}

function peephole() {
  G.introResolved = true; G.state = 'peephole'; Input.unlock();
  const F = G.F, d = G.introDoor, P = G.player; G.introDoor = null;
  G.savedView = { x: P.x, z: P.z, y: P.y, yaw: P.yaw, pitch: P.pitch };
  P.x = d.cx; P.z = d.cz - 0.1; P.y = 0; P.yaw = 0; P.pitch = -0.05;
  $('peephole').classList.remove('hidden'); $('crosshair').style.display = 'none'; G.camera.fov = 115; G.camera.updateProjectionMatrix(); G.vmRoot.visible = false;
  subtitle(CYN, KNOCK_LINES[0], 4);
  const z = G.introZombie; const girl = G.introGirl;
  z.held = true; z.x = d.cx + 6; z.z = d.cz - 1.1; z.state = 'idle';
  let t = 0; const iv = setInterval(() => {
    t += 0.05;
    if (t < 3.5) { // Pete shambles in
      const dx = girl.x + 0.55 - z.x, dz = girl.z - z.z; const l = Math.hypot(dx, dz);
      if (l > 0.6) { z.x += dx / l * 0.05; z.z += dz / l * 0.05; z.rot = Math.atan2(dx, dz); z.moving = true; z.spd = 1.3; }
      if (t > 2.2 && !G._sc1) { G._sc1 = true; girl.rot = Math.PI / 2; Audio.on(girl, () => Audio.scream(), { gain: 1.6 }); }
    } else if (t < 5.0) {
      z.atkT = 0.3; girl.parts.armL.rotation.x = -2.5; girl.parts.armR.rotation.x = -2.5;
      if (!G._sc2) { G._sc2 = true; Audio.on(girl, () => { Audio.squish(); Audio.crunch(); }, { gain: 1.6 }); bloodBurst(girl.x, 1.4, girl.z, 30); P.shake = 0.3; }
      if (Math.random() < 0.3) { bloodBurst(girl.x, 1.2, girl.z, 6); Audio.on(girl, () => Audio.squish(), { gain: 1.4 }); }
    } else if (t < 5.3) {
      if (!G._sc3) { G._sc3 = true; killEnt(F, girl, -1, 0, z); floorBlood(girl.x, girl.z, 1.3); }
    } else if (t > 8.5) {
      clearInterval(iv);
      turnGirl(false);
      $('peephole').classList.add('hidden'); $('crosshair').style.display = ''; G.camera.fov = G.settings.fov; G.camera.updateProjectionMatrix(); G.vmRoot.visible = true;
      Object.assign(P, G.savedView); P.x = d.cx; P.z = d.cz + 1.0; P.yaw = Math.PI; P.y = 0;
      G.state = 'play'; requestLock();
      G.introDone = true; G.introZombie.state = 'idle'; G.introZombie.held = false;
      setObjective('Get to the ground floor. ' + openStairText(13));
      snapshotFloor();
    }
  }, 50);
}
function turnGirl(fromKick) {
  const F = G.F; const girl = G.introGirl;
  if (!girl.dead) killEnt(F, girl, -1, 0, G.introZombie);
  setTimeout(() => {
    if (G.F !== F) return;
    removeCorpse(F, girl); F.dyn.remove(girl.mesh); ENT.list.splice(ENT.list.indexOf(girl), 1);
    const zg = spawnEnt(F, { kind: 'zombie', type: 'egirl', male: false, name: CYN, x: girl.x, z: girl.z, seed: G.cynSeed });
    zg.state = 'idle'; zg.rot = Math.PI;
    G.introDone = true;
    if (fromKick) { setObjective('Get to the ground floor. ' + openStairText(13)); G.introZombie.state = 'idle'; G.introZombie.held = false; snapshotFloor(); }
  }, fromKick ? 200 : 1500);
}

