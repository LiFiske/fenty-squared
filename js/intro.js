'use strict';
// ============================================================
//  INTRO: the opening scene is in opening.js and news.js. This is Cynthia from 1311 at the door, and everything that depends on what he says to her.
// ============================================================
const CYN = 'Cynthia';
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
  const far = c.createBiquadFilter(), fg = c.createGain(); far.type = 'lowpass'; far.frequency.value = 480; fg.gain.value = 0.85; far.connect(fg); const crowd = c.createGain(); crowd.gain.value = 0.2; fg.connect(crowd); crowd.connect(out); const shots = c.createGain(); shots.connect(crowd); // screams, thirteen floors down
  // helicopter: noise and a low thud, chopped by the blades
  const src = c.createBufferSource(); src.buffer = A.noiseBuf; src.loop = true; src.playbackRate.value = 0.6; const chop = c.createGain(); chop.gain.value = 0.32; const lfo = c.createOscillator(), depth = c.createGain(); lfo.type = 'sawtooth'; lfo.frequency.value = 11.5; depth.gain.value = -0.3; lfo.connect(depth); depth.connect(chop.gain);
  const eng = c.createOscillator(), eg = c.createGain(); eng.type = 'sawtooth'; eng.frequency.value = 74; eg.gain.value = 0.14; eng.connect(eg); eg.connect(chop); src.connect(chop);
  const pass = c.createGain(), t = c.currentTime; pass.gain.value = 0; chop.connect(pass); pass.connect(glass); src.start(); lfo.start(); eng.start();
  _cineA = { out, glass: shots, far, crowd, pass, n: [src, lfo, eng] };
}
function cineAudioStop() { if (!_cineA) return; const a = _cineA; _cineA = null; try { a.out.gain.setTargetAtTime(0.0001, Audio.ctx.currentTime, 0.12); for (const n of a.n) n.stop(Audio.ctx.currentTime + 0.6); } catch (e) {} setTimeout(() => a.out.disconnect(), 900); }
function cineVia(k, fn) { if (!_cineA) return; const was = Audio.out; Audio.out = _cineA[k]; try { fn(); } finally { Audio.out = was; } }
function farScream(k) { cineVia('far', () => { const f = 620 + Math.random() * 380, d = 0.7 + Math.random() * 0.8; Audio.tone(f, d, 'sawtooth', 0.34 * k, Math.random() < 0.6 ? -220 : 160); Audio.tone(f * 1.51, d * 0.8, 'triangle', 0.2 * k, -160); Audio.noise(d, 900, 3, 0.3 * k, d * 0.8, 'bandpass'); }); }
function bigBoom(v = 1) {
  Audio.noise(2.8, 160, 0.7, 1.2 * v, 2.2); Audio.noise(0.5, 1500, 0.6, 0.55 * v, 0.35); if (v < 1) { Audio.tone(48, 1.4, 'sine', 0.5 * v, -24); return; } Audio.tone(52, 1.6, 'sine', 0.65, -28); Audio.tone(88, 0.6, 'triangle', 0.3, -50);
  for (let i = 0; i < 7; i++) Audio.tone(2100 + Math.random() * 2600, 0.12 + Math.random() * 0.2, 'triangle', 0.035, -300, 1, 0.12 + Math.random() * 0.9); // glasses in the cupboard
}
function cineCue(w) {
  if (w === 'scream') farScream(0.8 + Math.random() * 0.5);
  else { const n = w === 'pop' ? 2 : 6 + Math.floor(Math.random() * 5); for (let i = 0; i < n; i++) setTimeout(() => cineVia('glass', () => { Audio.noise(0.2, 1500, 0.8, 0.75, w === 'pop' ? 0.18 : 0.09); Audio.tone(120, 0.08, 'square', 0.16, -60); }), i * (w === 'pop' ? 420 : 95)); }
}

// ---------------- the scene ----------------
function startIntro(again) { // again: you already sat through the opening
  const F = G.F, P = G.player, B = aptBed(F);
  $('hud').classList.remove('hidden'); G.state = 'play'; P.frozen = true;
  for (const k of ['introResolved', 'kickedOut', '_sc1', '_sc2', '_sc3', 'peteOut', 'race', 'onDialogEnd', 'onDialogFx', 'raceSaid']) G[k] = null;
  G.introDone = false; G.introT = 0; G.waitT = 0; G.knockT = 0; G.knockA = 0; G.knockN = 0; if (!again) G.cynSeed = 1 + Math.floor(Math.random() * 1e8);
  P.y = 0; P.pitch = 0; P.vy = 0; G.introDoor = aptDoor(); const dd = G.introDoor; Object.assign(dd, { open: false, locked: false, broken: false });
  const spot = windowSpot(F, B); P.x = spot.x; P.z = spot.z; P.yaw = Math.PI; // at his window
  if (!again) { snapshotFloor(); G.floorSnap.intro = true; }
  const girl = G.introGirl = spawnEnt(F, { kind: 'npc', type: 'egirl', male: false, name: CYN, x: dd.cx, z: dd.cz - 1.3, unit: '1311', seed: G.cynSeed }); girl.rot = 0; girl.frozen = true; girl.hiding = true;
  const z = G.introZombie = spawnEnt(F, { kind: 'zombie', type: 'normie', look: 'dj', male: true, name: 'Pete', x: 52, z: 46.5, seed: 777 }); z.state = 'idle'; z.held = true;
  $('fade').style.transition = 'none'; 
  if (again) { $('fade').style.opacity = 0; if (!_wreck) startWreck(true); wakeUp(); return; }
  startCine(spot);
}
function windowSpot(F, B) { // standing room in front of the glass
  const w = B.room, h = windowHoles(F, true, w[3], w[0] + 1.2, F.roomAt(w[0] + 1.2, w[3] - 0.3), F.roomAt(w[0] + 1.2, w[3] + 0.3))[0], x = h ? h[0] + 0.62 : (w[0] + w[2]) / 2, z = w[3] - 0.5; return reachSpot(F, w, (X, Z) => dist2(X, Z, x, z)) || { x, z };
}
function wrapAng(a) { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; }
function wakeUp() {
  const P = G.player; P.frozen = false; P.eyeY = EYE; P.pitch = 0; G.knockT = 3.4; if (!(G.knockA > 0)) G.knockA = 3.4; setObjective('Answer the door. Your handgun is in the nightstand.');
  if (!Input.locked && !G.noLock) $('click-to-play').classList.remove('hidden');
}
function updateIntro(dt) {
  if (G.introDone) return; const P = G.player, girl = G.introGirl, z = G.introZombie;
  if (girl && !girl.dead && girl.frozen) { girl.rot = G._sc1 ? Math.PI / 2 : 0; girl.moving = false; girl.hiding = true; }
  if (z && z.held) { z.state = 'idle'; z.wx = 0; z.wz = 0; }
  if (G.cine) { updateCine(dt); return; }
  if (G.race) { updateRace(); return; }
  if (G.introResolved) return;
  G.waitT += dt; G.knockT -= dt; G.knockA -= dt;
  if (G.knockA <= 0) { G.knockA = 7.2 + Math.random() * 4; knockBurst(); } // the pounding is half as frequent as what she says
  if (G.knockT <= 0) { G.knockT = 3.6 + Math.random() * 2; subtitle(CYN, KNOCK_LINES[G.knockN++ % KNOCK_LINES.length], 3); }
  if (G.waitT > 75) { G.introResolved = true; G.introDoor = null; Audio.on(girl, () => Audio.scream(), { gain: 2, max: 40 }); subtitle('', '<i>The pounding stops. You hear her scream, then groaning.</i>', 5); turnGirl(true); }
}
function knockBurst() { let n = 0; const go = () => { if (G.introDone || G.introResolved || !G.introDoor || n++ >= 4) return; if (G.state === 'play') { Audio.door_(G.introDoor, () => Audio.knock(), { gain: G.cine ? 9 : 4, max: 40 }); G.introDoor.shake = 0.15; if (!G.cine && G.player && G.F && dist2(G.player.x, G.player.z, G.introDoor.cx, G.introDoor.cz) < 6) G.player.shake = 0.12; } setTimeout(go, 300 + Math.random() * 160); }; go(); }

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

