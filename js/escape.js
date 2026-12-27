'use strict';
// ============================================================
//  ESCAPE: the three ways out.
//   1. Flare gun, fired from the roof deck (floor 15), then hold out until a helicopter comes.
//   2. The same from the amenity deck on floor 4.
//   3. The front doors on floor 1: break the chain with a crowbar, then run to the National Guard on 4th Ave.
// ============================================================
const RESCUE = {
  wait: [180, 420],  // seconds from the flare to the helicopter. Rolled when you fire and never shown
  hear: 60, see: 40, // seconds before it arrives
  horde: 110,        // seconds before it arrives that zombies from other floors start coming up (or down) the stairs
  alive: 20,         // at most this many of them on the deck floor at once
  stay: 150,         // how long it waits for you once it is here
};
// where it hovers: beside the deck edge, its open door level with the deck. from: the direction it comes from
const PADS = { [TOP_FLOOR]: { x: 53, z: 58.35, bx: 53, bz: 55.05, face: Math.PI, from: [0.5, 0.86], name: 'the roof' }, 4: { x: 49.5, z: -2.85, bx: 49.5, bz: 0.45, face: 0, from: [0.62, -0.78], name: 'the floor 4 deck' } };

// ---------------- small shaded shapes that need no lights (helicopter, trucks, sandbags) ----------------
let _shadeMat = null;
function shadedMesh(geo, col, x, y, z, parent, rx = 0, ry = 0, rz = 0) {
  if (!_shadeMat) _shadeMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
  const g = geo.clone(), e = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)); g.applyMatrix4(e); const n = g.attributes.normal, C = new Float32Array(n.count * 3), c = new THREE.Color(col);
  for (let i = 0; i < n.count; i++) { const k = 0.62 + 0.36 * n.getY(i) + 0.1 * n.getX(i) - 0.05 * n.getZ(i); C[i * 3] = c.r * k; C[i * 3 + 1] = c.g * k; C[i * 3 + 2] = c.b * k; }
  g.setAttribute('color', new THREE.BufferAttribute(C, 3)); const m = new THREE.Mesh(g, _shadeMat); m.position.set(x, y, z); parent.add(m); return m;
}
const _bg = (w, h, d) => new THREE.BoxGeometry(w, h, d);
function guardSign(w, h, x, y, z, ry, parent) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ fog: false, transparent: true, map: canvasTex(512, 64, (g, W, H) => { g.clearRect(0, 0, W, H); g.fillStyle = '#d8d8c4'; g.font = 'bold 46px Arial'; g.textAlign = 'center'; g.fillText('NATIONAL GUARD', W / 2, 48); }, false) }));
  m.position.set(x, y, z); m.rotation.y = ry; parent.add(m);
}
function freeGroup(g) { if (!g) return; if (g.parent) g.parent.remove(g); g.traverse((o) => { if (o.isMesh && o.material === _shadeMat) o.geometry.dispose(); }); }

// ---------------- the flare ----------------
function onRescueDeck(F) { const P = G.player, r = F.rooms[F.roomAt(P.x, P.z)]; return !!(PADS[F.num] && r && r.key === 'deck'); }
function fireFlare(F) {
  const P = G.player; P.atkCd = 0.5;
  if (G.rescue || G.ending) return;
  if (!onRescueDeck(F)) { logMsg('Nobody would see it from here. Fire it from the roof (floor 15) or the deck on floor 4.', 'info'); return; }
  const d = viewDir(); Audio.play('shotgun', { gain: 0.5, rate: 0.75 }); Audio.noise(1.6, 2600, 0.7, 0.5, 1.4, 'bandpass'); P.recoil = 1.2; P.shake = 0.3; makeNoise(P.x, P.z, 45, 'gun'); G.stats.shots++;
  invRemove('flare_gun', 1); P.weapon = null; refreshViewModel();
  G.rescue = { floor: F.num, t: 0, dur: lerp(RESCUE.wait[0], RESCUE.wait[1], Math.random()), wave: 0, gun: 2, hold: 0, heard: false, here: false };
  launchFlare(P.x + d[0] * 0.8, P.y + 1.7, P.z + d[2] * 0.8, d); logMsg('You fire the flare. That was the only one.', 'info'); rescueObjective(); updateHud(true);
}
let FLARE = null, HELO = null;
function launchFlare(x, y, z, d) {
  const g = new THREE.Group(), add = THREE.AdditiveBlending; g.add(new THREE.Mesh(new THREE.SphereGeometry(0.35, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffd0b0, fog: false })));
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0xff3a20, blending: add, fog: false, transparent: true, depthWrite: false, map: canvasTex(64, 64, (c) => { const q = c.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.25, 'rgba(255,255,255,0.5)'); q.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = q; c.fillRect(0, 0, 64, 64); }, false) })); glow.scale.setScalar(9); g.add(glow);
  g.position.set(x, y, z); scene.add(g); const l = Math.hypot(d[0], d[2]) || 1; FLARE = { g, glow, t: 0, floor: G.floor, vx: d[0] / l * 9, vz: d[2] / l * 9, vy: 46, puffs: [], pt: 0 };
}
function updateFlare(dt) {
  const f = FLARE; if (!f) return; f.t += dt; const p = f.g.position, up = f.vy > 0; f.vy = up ? f.vy - 19 * dt : -1.6; const k = up ? 1 : 0.12; p.x += f.vx * k * dt; p.z += f.vz * k * dt; p.y += f.vy * dt;
  const fade = clamp((46 - f.t) / 6, 0, 1); f.glow.scale.setScalar((9 + Math.random() * 2.5) * (0.2 + 0.8 * fade)); f.glow.material.opacity = fade; f.g.visible = G.floor === f.floor;
  f.pt -= dt; if (f.pt <= 0 && f.t < 40) { f.pt = up ? 0.05 : 0.4; const m = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ color: 0xd8b8b0, transparent: true, opacity: 0.4, fog: false, depthWrite: false })); m.position.copy(p); m.scale.setScalar(0.3); scene.add(m); f.puffs.push({ m, t: 0 }); }
  for (const q of f.puffs) { q.t += dt; q.m.visible = f.g.visible; q.m.scale.setScalar(0.3 + q.t * 0.5); q.m.material.opacity = 0.4 * Math.max(0, 1 - q.t / 7); q.m.position.x += dt * 0.6; if (q.t > 7) scene.remove(q.m); } f.puffs = f.puffs.filter((q) => q.t <= 7);
  if (f.t > 48) dropFlare();
}
function dropFlare() { if (!FLARE) return; scene.remove(FLARE.g); for (const q of FLARE.puffs) scene.remove(q.m); FLARE = null; }

// ---------------- waiting ----------------
const saveRescue = () => (G.rescue ? Object.assign({}, G.rescue) : null);
function rescueObjective() {
  const R = G.rescue; if (!R) return; const n = PADS[R.floor].name;
  setObjective(R.here ? (G.floor === R.floor ? 'The helicopter is at the edge of the deck. Get aboard.' : 'The helicopter is waiting at ' + n + '.') : 'You fired the flare. Hold out until the helicopter gets to ' + n + '.');
}
function endRescue() {
  G.rescue = null; dropFlare(); if (HELO) { freeGroup(HELO.g); HELO = null; if (G.camera) { G.camera.far = 120; G.camera.updateProjectionMatrix(); } }
  if (Audio.heloG) glide(Audio.heloG.gain, 0, 0.3); if (G.F) G.F.interact = G.F.interact.filter((f) => f.type !== 'board');
}
function updateRescue(F, dt) {
  updateFlare(dt); const R = G.rescue; if (!R || G.ending) return; const P = G.player, on = F.num === R.floor; R.t += dt; const left = R.dur - R.t;
  if (left < RESCUE.hear && !R.heard) { R.heard = true; subtitle('', 'You hear a helicopter.', 5); }
  if (left < RESCUE.see) { if (!HELO) HELO = buildHelo(); placeHelo(R, left, dt); HELO.g.visible = on; }
  heloSound(F, R, left, on);
  if (left <= 0 && !R.here) { R.here = true; rescueObjective(); if (on) subtitle('', 'The helicopter is at the edge of the deck.', 6); }
  if (R.here) {
    if (on && !F.interact.some((f) => f.type === 'board')) { const p = PADS[R.floor]; F.interact.push({ type: 'board', name: 'Helicopter', x: p.bx, z: p.bz - Math.cos(p.face) * 0.3, y: 1.2, r: 1.2 }); }
    R.hold += dt; if (R.hold > RESCUE.stay) { endRescue(); subtitle('', 'The helicopter leaves without you.', 6); floorArrival(F.num, true); return; }
  }
  if (!on) return;
  if (left < RESCUE.horde) {
    R.wave -= dt; if (R.wave <= 0) { R.wave = R.here ? 7 : lerp(4, 9, clamp(left / RESCUE.horde, 0, 1)); climbHorde(F, 1 + (Math.random() < 0.5 ? 1 : 0)); }
    for (const e of ENT.list) if (e.rescue && !e.dead && e.alertT < 4 && e.kind === 'zombie') { e.state = 'chase'; e.target = P; e.alertT = 12; } // the noise keeps them coming
  }
  if (left < 45) { R.din = (R.din || 0) - dt; if (R.din <= 0) { R.din = 2.5; makeNoise(PADS[R.floor].bx, PADS[R.floor].bz, 60, 'helo'); } } // everyone already on this floor hears it too
  if (left < 3) gunner(F, R, dt);
}
// The ways in: up from the floor below, and (on floor 4) down from the floor above. A barricaded flight lets nobody through.
function hordeRoutes(F) {
  const o = []; for (const k in F.stairs) {
    const s = F.stairs[k], i = FLOORS.indexOf(F.num); if (s.lo < 0 && wayDown(F.num, k)) o.push({ s, dir: 1 }); if (s.hi > 0 && FLOORS[i + 1] && wayDown(FLOORS[i + 1], k)) o.push({ s, dir: -1 });
  } return o;
}
function climbHorde(F, n) {
  const l = hordeRoutes(F); if (!l.length) return; let alive = 0; for (const e of ENT.list) if (e.rescue && !e.dead) alive++;
  const max = Math.round(RESCUE.alive * (G.settings.horde || 1));
  for (; n > 0 && alive < max; n--, alive++) {
    const { s, dir } = R.pick(l), at = s.map.f(s.du + (Math.random() - 0.5) * 0.5, 0.6 + Math.random() * 0.3);
    const e = spawnEnt(F, { kind: 'zombie', type: R.weighted(TENANT_WEIGHTS), male: Math.random() < 0.5, x: at[0], z: at[1], seed: (Math.random() * 1e9) | 0, rescue: true });
    e.y = -dir * SH; e._sh = s; e.mesh.position.y = e.y; e.state = 'chase'; e.target = G.player; e.alertT = 20; growl(e, 'alert', 1);
  }
}
function gunner(F, R, dt) { // the soldier in the door keeps the edge of the deck clear
  R.gun -= dt; if (R.gun > 0 || !HELO) return; R.gun = 1.1 + Math.random() * 0.7; const P = G.player, h = HELO.g.position; let b = null, bd = 16;
  for (const e of ENT.list) { if (e.kind !== 'zombie' || e.dead) continue; const r = F.rooms[F.roomAt(e.x, e.z)]; if (!r || r.key !== 'deck') continue; const d = Math.min(dist2(e.x, e.z, P.x, P.z), dist2(e.x, e.z, PADS[R.floor].bx, PADS[R.floor].bz) + 2); if (d < bd) { bd = d; b = e; } }
  if (!b) return; Audio.at(h.x, h.z, () => Audio.shot('rifle'), { gain: 1.1, max: 60 }); tracer(h.x, h.y + 1.1, h.z, b.x, 1.2, b.z);
  damageEnt(F, b, 55 + Math.random() * 25, h.x, h.z, 1, false, null, { style: 'pistol', y: 1.2, power: 1.2 });
}

// ---------------- the helicopter: nose +x, cabin floor at y = 0, a door on each side ----------------
function buildHelo() {
  const g = new THREE.Group(), C = 0x4b5239, D = 0x33382a, K = 0x1b1d1c, B = (w, h, d, c, x, y, z, rx, ry, rz) => shadedMesh(_bg(w, h, d), c, x, y, z, g, rx, ry, rz);
  B(3.6, 0.16, 2.3, D, 0, -0.08, 0); B(3.9, 0.3, 2.2, C, 0, 1.9, 0); B(3.6, 0.32, 2.3, C, 0, -0.3, 0); // floor, roof, belly
  for (const z of [-1.1, 1.1]) { B(0.55, 1.8, 0.1, C, -1.55, 0.9, z); B(0.3, 1.8, 0.1, C, 1.68, 0.9, z); B(3.6, 0.06, 0.05, K, 0, 1.72, z * 1.03); }
  B(0.1, 1.9, 2.2, D, -1.78, 0.9, 0); B(0.08, 1.0, 2.0, D, 1.75, 0.45, 0); // bulkheads
  for (const z of [-0.55, 0.55]) { B(0.5, 0.1, 0.8, K, -1.35, 0.45, z); B(0.1, 0.7, 0.8, K, -1.68, 0.8, z); } // the bench at the back
  { const s = shadedMesh(new THREE.SphereGeometry(1, 20, 14), C, 1.9, 0.5, 0, g); s.scale.set(2.3, 0.82, 1.08); const w = shadedMesh(new THREE.SphereGeometry(1, 20, 14), 0x1c2a33, 1.95, 1.12, 0, g); w.scale.set(1.75, 0.78, 1.0); B(1.7, 0.06, 0.07, C, 2.7, 1.62, 0, 0, 0, -0.55); } // nose, windshield, post
  B(2.4, 0.62, 1.3, C, -0.4, 2.3, 0); B(0.5, 0.4, 1.0, K, 0.9, 2.26, 0); for (const z of [-0.5, 0.5]) shadedMesh(new THREE.CylinderGeometry(0.17, 0.17, 0.9, 12), K, -1.75, 2.35, z, g, 0, 0, Math.PI / 2); // engines
  shadedMesh(new THREE.CylinderGeometry(0.2, 0.62, 6.4, 14), C, -4.9, 1.45, 0, g, 0, 0, Math.PI / 2); B(0.9, 1.9, 0.12, C, -8.0, 2.2, 0, 0, 0, 0.35); B(0.7, 0.08, 2.4, C, -7.4, 1.55, 0); // tail
  for (const z of [-1.25, 1.25]) { shadedMesh(new THREE.CylinderGeometry(0.05, 0.05, 4.4, 8), K, 0.1, -0.95, z, g, 0, 0, Math.PI / 2); for (const x of [-1.1, 1.2]) B(0.07, 0.62, 0.07, K, x, -0.68, z * 0.92, z > 0 ? -0.25 : 0.25, 0, 0); } // skids
  shadedMesh(new THREE.CylinderGeometry(0.1, 0.14, 0.7, 10), K, 0, 2.9, 0, g);
  const rotor = new THREE.Group(); rotor.position.y = 3.25; g.add(rotor); for (let i = 0; i < 4; i++) { const b = shadedMesh(_bg(6.2, 0.05, 0.3), K, 0, 0, 0, rotor); b.geometry.translate(3.2, 0, 0); b.rotation.y = i * Math.PI / 2; }
  const blur = (r) => new THREE.Mesh(new THREE.CircleGeometry(r, 40), new THREE.MeshBasicMaterial({ color: 0x20221f, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false, fog: false })), d1 = blur(6.4); d1.rotation.x = Math.PI / 2; d1.position.y = 3.25; g.add(d1);
  const tail = new THREE.Group(); tail.position.set(-8.25, 2.6, 0.16); g.add(tail); for (let i = 0; i < 2; i++) shadedMesh(_bg(1.7, 0.14, 0.03), K, 0, 0, 0, tail, 0, 0, i * Math.PI / 2); const d2 = blur(0.9); d2.position.copy(tail.position); g.add(d2);
  for (const s of [-1, 1]) guardSign(2.9, 0.36, -4.4, 1.5, s * 0.52, s > 0 ? 0 : Math.PI, g);
  // the crew: one in each door
  const crew = [-1, 1].map((s) => { const e = streetPerson('guard', true, 40 + s); e.mesh.position.set(1.05, 0.02, s * 0.72); e.rot = s > 0 ? 0 : Math.PI; aimPose(e, 0); e.mesh.rotation.y = e.rot; const q = e.parts; q.legL.rotation.x = q.legR.rotation.x = -1.5; q.kneeL.rotation.x = q.kneeR.rotation.x = 1.5; e.body.position.y = -0.46; g.add(e.mesh); return e; });
  scene.add(g); G.camera.far = 900; G.camera.updateProjectionMatrix(); return { g, rotor, tail, crew, spin: 0 };
}
function placeHelo(R, left, dt) {
  const p = PADS[R.floor], k = clamp(left / RESCUE.see, 0, 1), d = 560 * Math.pow(k, 1.5), t = G.time, h = HELO, near = 1 - clamp(left / 7, 0, 1), s = near * near * (3 - 2 * near);
  h.g.position.set(p.x + p.from[0] * d + Math.sin(t * 0.9) * 0.06, 0.08 + 75 * Math.pow(k, 1.15) + Math.sin(t * 1.3) * 0.07, p.z + p.from[1] * d);
  const go = Math.atan2(p.from[1], -p.from[0]); h.g.rotation.set(Math.sin(t * 0.7) * 0.012, lerpAngle(go, p.face, s), lerp(-0.12, 0, s) + Math.sin(t * 1.1) * 0.008, 'YXZ'); spinHelo(dt);
}
function spinHelo(dt) { HELO.rotor.rotation.y += dt * 23; HELO.tail.rotation.z += dt * 40; }
// rotor: filtered noise chopped eleven times a second. No tones
function heloSound(F, R, left, on) {
  const A = Audio, c = A.ctx; if (!c || !A.sfx) return;
  if (!A.heloG) {
    const s = c.createBufferSource(); s.buffer = A.noiseBuf; s.loop = true; s.playbackRate.value = 0.7; const f = A.heloF = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 300; const chop = c.createGain(); chop.gain.value = 0.45;
    const o = c.createOscillator(), og = c.createGain(); o.type = 'sawtooth'; o.frequency.value = 11; og.gain.value = 0.55; o.connect(og); og.connect(chop.gain); const g = A.heloG = c.createGain(); g.gain.value = 0; const p = A.heloP = makePanner(c); p.rolloffFactor = 0;
    s.connect(f); f.connect(chop); chop.connect(g); g.connect(p); p.connect(A.sfx); s.start(); o.start();
  }
  const P = G.player, r = F.rooms[F.roomAt(P.x, P.z)], out = r && r.outdoor || G.ending, k = clamp(left / RESCUE.hear, 0, 1), v = left > RESCUE.hear ? 0 : Math.pow(1 - k, 1.8) * 0.75 + 0.04;
  glide(A.heloG.gain, v * (on ? (out ? 1 : 0.45) : 0.18), 0.3); glide(A.heloF.frequency, on && out ? lerp(900, 260, k) : 170, 0.3); const p = PADS[R.floor], q = HELO ? HELO.g.position : { x: p.x + p.from[0] * 300, y: 60, z: p.z + p.from[1] * 300 }; setPan(A.heloP, q.x, q.y + 2, q.z);
}
function boardHelo(F) {
  const P = G.player, R = G.rescue; if (!R || !R.here || G.ending || P.hp <= 0) return; if (G.drag) dropPiece(F);
  G.ending = { t: 0, helo: true, x: P.x, z: P.z, yaw: P.yaw, pitch: P.pitch, god: G.godMode, pad: PADS[R.floor], R }; G.godMode = true; P.frozen = true; P.focus = null; P.outlined && setOutline(P.outlined, false); P.outlined = null; G.vmRoot.visible = false; $('hud').classList.add('hidden'); if (F.num === TOP_FLOOR) roofCover(F);
}
// from the air you can see the top of the building, which is never drawn from inside
function roofCover(F) {
  const L = F.L, l = L.halls.concat(L.units.map((u) => u[1]), L.rooms.map((r) => r.rect), Object.values(L.stairs).map((s) => s.rect), [[10.5, 12.25, 18.5, 17]]);
  for (const r of l) shadedMesh(_bg(r[2] - r[0], 0.06, r[3] - r[1]), 0x8f8f8a, (r[0] + r[2]) / 2, WALL_H + 0.12, (r[1] + r[3]) / 2, F.dyn);
}
function heloEnding(F, dt) { // over the rail, into the cabin, and away
  const E = G.ending, P = G.player, p = E.pad, h = HELO, S = (a, b) => { const k = clamp((E.t - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  P.wasOut = false; P.vy = 0; P.grounded = true; const a = S(0, 0.7), b = S(0.7, 2.0), up = E.t > 3 ? E.t - 3 : 0, away = up * up;
  if (up) { h.g.position.y += dt * (F.num === TOP_FLOOR ? Math.min(9, up * 2.2) : up < 4 ? 0.7 : 4); /* off floor 4 it stays low: there are eleven floors above */ h.g.position.x += p.from[0] * dt * Math.min(24, up * up * 1.1); h.g.position.z += p.from[1] * dt * Math.min(24, up * up * 1.1); spinHelo(dt); h.g.rotation.z = Math.sin(E.t) * 0.01; } else placeHelo(E.R, 0, dt);
  const seat = h.g.localToWorld(new THREE.Vector3(-0.35, 0, 0)); // inside the open door, looking back at the deck
  P.x = lerp(lerp(E.x, p.bx, a), seat.x, b); P.z = lerp(lerp(E.z, p.bz, a), seat.z, b); P.y = (seat.y - 0.5) * b + Math.sin(b * Math.PI) * 0.15;
  const out = Math.atan2(-(p.x - p.bx), -(p.z - p.bz)), back = Math.atan2(-(p.bx - p.x), -(p.bz - p.z)), y1 = lerpAngle(E.yaw, out, a), y2 = b > 0.4 ? lerpAngle(out, out + Math.PI * 0.999, S(1.5, 2.8)) : out; P.yaw = b > 0 ? y2 : y1; P.pitch = lerp(E.pitch, 0, a) - S(3.4, 7) * (F.num === TOP_FLOOR ? 0.42 : 0.1); if (E.t > 2.8) P.yaw = back; P.moving = false;
  gunner(F, E.R, dt); heloSound(F, E.R, 0, true); if (away > 60 && !E.hush) E.hush = true;
  if (E.t > 11) { E.done = true; G.godMode = E.god; if (Audio.heloG) glide(Audio.heloG.gain, 0.1, 1); winGame('helo'); }
}

// ============================================================
//  THE FRONT DOORS
// ============================================================
function forceDoors(F, f) {
  const P = G.player; if (P.search || G.ending) return;
  if (!invCount('crowbar')) { Audio.at(0.3, 5, () => Audio.clang(), { gain: 0.7 }); makeNoise(1, 5, 12, 'door'); logMsg('The front doors are chained shut. You need a crowbar to break the chain.', 'info'); setObjective('The front doors are chained. Find a crowbar.'); return; }
  const pry = (v) => { makeNoise(1, 5, 60, 'door'); Audio.at(0.3, 5, () => { Audio.clang(); Audio.thud(); }, { gain: v }); };
  pry(1.5); logMsg('You work the crowbar into the chain. It is loud.', 'info'); buildStreet();
  for (let i = 1; i < 5; i++) setTimeout(() => { if (G.F === F && P.search && P.search.exit) { pry(1.3); P.shake = 0.2; } }, i * 1000);
  P.search = { t: 0, dur: 5, exit: true, label: 'Breaking the chain...', done: () => startEnding(F) };
}
function startEnding(F) {
  const P = G.player; buildStreet(); finishStreet(); G.ending = { t: 0, x: P.x, z: P.z, yaw: P.yaw, pitch: P.pitch, god: G.godMode }; G.godMode = true; P.frozen = true; P.focus = null; if (G.drag) dropPiece(F);
  if (F.chain) F.chain.visible = false; Audio.clang(); Audio.play('bang'); setObjective('The doors are open. Get to the soldiers.'); G.vmRoot.visible = false; $('hud').classList.add('hidden');
}
function updateEnding(F, dt) {
  const E = G.ending; if (!E || E.done) return; E.t += dt; if (E.helo) heloEnding(F, dt); else streetEnding(F, dt);
}
// Shove the doors open, out onto the sidewalk, up 4th Ave to the soldiers, and in behind their line
function streetEnding(F, dt) {
  const E = G.ending, P = G.player, S = (a, b) => { const k = clamp((E.t - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); }, turn = (a) => E.yaw + wrapAng(a - E.yaw);
  const west = turn(Math.PI / 2), a = S(0, 0.9), o = S(0.5, 1.5), b = S(1.0, 2.8), run = clamp((E.t - 4.4) / 5.6, 0, 1), rn = run * run * (3 - 2 * run) * 0.4 + run * 0.6, c = S(2.0, 3.4), back = S(10.0, 11.4);
  const x1 = lerp(lerp(E.x, 0.9, a), -2.5, b), z1 = lerp(E.z, 5, a); P.x = lerp(x1, STREET_GAP, rn); P.z = lerp(z1, STREET_Z - 5.2, rn); P.y = 0; P.vy = 0;
  const north = west - Math.PI / 2 + 0.3 * (1 - S(5, 8)); P.yaw = lerp(lerp(E.yaw, west, a), north, c) + back * (Math.PI - 0.55); P.pitch = lerp(E.pitch, 0.0, a); P.moving = E.t > 1 && E.t < 10; P.bob += P.moving ? dt * (E.t > 4.4 ? 12 : E.t < 2.8 ? 6 : 0) : 0;
  for (const e of ENT.list) { const dx = e.x - P.x, dz = e.z - P.z, d = Math.hypot(dx, dz) || 1; if (!e.dead && d < 1.5) { e.x += dx / d * dt * 5; e.z += dz / d * dt * 5; } } // elbows out
  if (F.front) for (const { g, s } of F.front) g.rotation.y = -s * o * 1.45;
  E.step = (E.step || 0) - dt; if (P.moving && !(E.t > 2.8 && E.t < 4.4) && E.step <= 0) { E.step = E.t > 4.4 ? 0.3 : 0.5; Audio.step(E.t > 4.4 ? 1.3 : 0.8); }
  updateStreet(dt); if (E.t > 14.5) { E.done = true; G.godMode = E.god; winGame(); }
}

// ---------------- 4th Ave: a National Guard line across the road, zombies coming at it ----------------
// Lives in the city scene (world.js) with the street itself. People there are only for show: they are not in ENT.list.
const STREET_Z = -19.5, STREET_GAP = -2.9; let STREET = null;
function streetPerson(type, male, seed) {
  const z = type !== 'guard', h = makeHumanoid(looksFor(type, male, new RNG(seed), z)), e = { kind: z ? 'zombie' : 'npc', type, male, mesh: h.group, parts: h.parts, body: h.body, anim: seed % 10, moving: false, spd: 1, atkT: 0, swing: 0, reach: 1, rot: 0, x: 0, z: 0 };
  if (!z) { setNpcWeapon(e, 'rifle'); e.threat = true; } return e;
}
function aimPose(e, kick) { animateHuman(e, 0); const p = e.parts; p.armR.rotation.x = -1.42 - kick * 0.12; p.elbowR.rotation.x = -0.1; p.armL.rotation.x = -1.4 - kick * 0.1; p.armL.rotation.z = 0.5; p.elbowL.rotation.x = -0.3; p.head.rotation.x = 0.08; p.torso.rotation.x = 0.06 - kick * 0.05; }
function buildHumvee(g, x, z, ry) {
  const h = new THREE.Group(); h.position.set(x, 0.1, z); h.rotation.y = ry; g.add(h); const C = 0x5a6146, D = 0x3c412f, K = 0x16181a, B = (w, y1, y2, d, c, X, Z = 0, rz = 0) => shadedMesh(_bg(w, y2 - y1, d), c, X, (y1 + y2) / 2, Z, h, 0, 0, rz);
  B(4.7, 0.5, 0.95, 2.0, C, 0); B(1.5, 0.95, 1.2, 1.9, C, 1.5, 0, -0.04); B(2.1, 0.95, 1.75, 1.95, C, -0.25); B(1.2, 0.95, 1.25, 1.95, D, -1.75); B(2.0, 1.75, 1.84, 1.85, D, -0.3); // hull, hood, cabin, bed, roof
  for (const s of [-1, 1]) { for (const X of [-0.72, 0.22]) shadedMesh(_bg(0.72, 0.42, 0.03), 0x1e2a30, X, 1.46, s * 0.985, h); for (const X of [-1.5, 1.5]) { shadedMesh(new THREE.CylinderGeometry(0.47, 0.47, 0.32, 18), K, X, 0.47, s * 0.92, h, Math.PI / 2); shadedMesh(new THREE.CylinderGeometry(0.2, 0.2, 0.34, 12), D, X, 0.47, s * 0.92, h, Math.PI / 2); } guardSign(1.5, 0.19, -0.25, 1.08, s * 0.99, s > 0 ? 0 : Math.PI, h); shadedMesh(_bg(0.05, 0.16, 0.2), 0xfff2c8, 2.36, 0.78, s * 0.72, h); }
  shadedMesh(_bg(0.03, 0.5, 1.7), 0x1e2a30, 0.82, 1.46, 0, h); shadedMesh(new THREE.CylinderGeometry(0.42, 0.42, 0.14, 16), D, -0.3, 1.9, 0, h); shadedMesh(new THREE.CylinderGeometry(0.035, 0.035, 1.2, 8), K, 0.4, 2.12, 0, h, 0, 0, Math.PI / 2); B(0.4, 2.02, 2.24, 0.16, K, -0.25);
}
function buildStreet() { // the people are made one per frame while you work on the chain
  if (STREET) return; const g = new THREE.Group(), T = STREET = { g, guards: [], z: [], todo: [], lines: [], t: 0, next: 4 };
  g.add(new THREE.HemisphereLight(0xeef3f8, 0x5a5a54, 2.0)); const sun = new THREE.DirectionalLight(0xfff2dc, 1.5); sun.position.set(6, 10, 7); g.add(sun, sun.target); CITY.scene.add(g);
  buildHumvee(g, -14.6, STREET_Z - 2.6, 0.12); buildHumvee(g, -8.4, STREET_Z - 2.3, Math.PI - 0.1);
  const bag = new RNG(77); for (let r = 0; r < 3; r++) for (let i = 0; i < 26 - r; i++) { const x = -17.2 + (i + r * 0.5) * 0.5; if (x > -4.6) break; const m = shadedMesh(new THREE.SphereGeometry(0.29, 9, 7), bag.pick([0xa89870, 0x9c8c66, 0xb4a47c]), x, 0.22 + r * 0.24, STREET_Z + 1.0 + bag.range(-0.04, 0.04), g); m.scale.set(1.05, 0.5, 0.72); m.rotation.y = bag.range(-0.2, 0.2); }
  [[-16.4, 0], [-14.5, 0.1], [-12.6, -0.1], [-10.8, 0.1], [-9.0, 0], [-7.2, -0.1], [-5.6, 0.1], [-4.0, -0.7], [-1.5, -0.7]].forEach(([x, dz], i) => T.todo.push(() => { const e = streetPerson('guard', i % 4 !== 2, 900 + i * 17); e.x = x; e.z = STREET_Z + dz; e.shoot = 0.2 + i * 0.13; e.kick = 0; T.guards.push(e); placeStreet(e); }));
  const q = new RNG((Math.random() * 1e9) | 0); for (let i = 0; i < 26; i++) T.todo.push(() => { const e = streetPerson(q.weighted(TENANT_WEIGHTS), q.chance(0.5), q.int(1, 1e9)); const far = i > 14; e.x = q.range(-16.5, -4.6); e.z = far ? q.range(6, 24) : q.range(-14, 0); e.moving = true; e.v = far ? q.range(1.2, 2.0) : q.range(0.45, 0.9); e.gait = q.range(0.8, 1.1); T.z.push(e); placeStreet(e); });
}
function placeStreet(e) { e.mesh.position.set(e.x, 0.12, e.z); e.mesh.rotation.y = e.rot; STREET.g.add(e.mesh); }
function finishStreet() { while (STREET && STREET.todo.length) STREET.todo.shift()(); }
function clearStreet() { if (!STREET) return; CITY.scene.remove(STREET.g); freeGroup(STREET.g); STREET = null; }
function updateStreet(dt) {
  const T = STREET, P = G.player; if (!T) return; T.t += dt;
  for (const e of T.z) {
    if (e.dead) { e.fall = Math.min(1, e.fall + dt * 1.9); const k = e.fall * e.fall; e.mesh.rotation.x = -Math.PI / 2 * k * e.way; e.mesh.position.y = 0.12 + 0.12 * k; e.parts.armL.rotation.x = lerp(-1.3, -0.2, k); e.parts.armR.rotation.x = lerp(-1.4, -0.4, k); continue; }
    const near = dist2(e.x, e.z, P.x, P.z) < 9 && P.x < -0.2, tx = near ? P.x : e.x * 0.98, tz = near ? P.z : STREET_Z, d = Math.hypot(tx - e.x, tz - e.z) || 1; e.rot = Math.atan2(tx - e.x, tz - e.z);
    if (d > 1.7) { e.x += (tx - e.x) / d * e.v * dt; e.z += (tz - e.z) / d * e.v * dt; } animateHuman(e, dt); e.mesh.position.set(e.x, 0.12, e.z); e.mesh.rotation.y = e.rot;
  }
  for (const s of T.guards) {
    let b = null, bd = 99; for (const e of T.z) { if (e.dead) continue; const p = dist2(e.x, e.z, P.x, P.z), d = (p < 5 ? p - 20 : dist2(e.x, e.z, s.x, s.z)) + Math.abs(e.x - s.x) * 0.5; if (d < bd) { bd = d; b = e; } }
    s.kick = Math.max(0, s.kick - dt * 7); s.rot = lerpAngle(s.rot, b ? Math.atan2(b.x - s.x, b.z - s.z) : 0, Math.min(1, dt * 6)); aimPose(s, s.kick); s.mesh.rotation.y = s.rot; s.shoot -= dt;
    if (!b || s.shoot > 0 || dist2(b.x, b.z, s.x, s.z) > 34) continue; s.shoot = 0.28 + Math.random() * 0.75; s.kick = 1; const sx = s.x + Math.sin(s.rot) * 0.95, sz = s.z + Math.cos(s.rot) * 0.95;
    Audio.at(s.x, s.z, () => Audio.shot('rifle'), { gain: 0.6, max: 80, low: true, life: 1 }); streetShot(sx, 1.52, sz, b.x + (Math.random() - 0.5) * 0.4, 1.25, b.z);
    const close = dist2(b.x, b.z, P.x, P.z) < 5; if (Math.random() < (close ? 0.55 : 0.1)) { b.dead = true; b.fall = 0; b.way = Math.random() < 0.75 ? 1 : -0.98; b.mesh.rotation.order = 'YXZ'; Audio.at(b.x, b.z, () => Audio.zombie('die', 1, 0.8), { max: 50, low: true }); }
  }
  for (const l of T.lines) { l.t -= dt; if (l.t <= 0) T.g.remove(l.m, l.f); } T.lines = T.lines.filter((l) => l.t > 0);
}
let _stLine = null, _stFlash = null, _stFlashG = null;
function streetShot(x1, y1, z1, x2, y2, z2) {
  _stLine = _stLine || new THREE.LineBasicMaterial({ color: 0xffe0a0, transparent: true, opacity: 0.7 }); _stFlash = _stFlash || new THREE.MeshBasicMaterial({ color: 0xffd890 }); _stFlashG = _stFlashG || new THREE.OctahedronGeometry(0.13);
  const m = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(x1, y1, z1), new THREE.Vector3(x2, y2, z2)]), _stLine), f = new THREE.Mesh(_stFlashG, _stFlash); f.position.set(x1, y1, z1); f.rotation.set(Math.random() * 3, Math.random() * 3, 0); STREET.g.add(m, f); STREET.lines.push({ m, f, t: 0.05 });
}
const frontDoorGoal = () => 'Get to the front doors in the lobby. They are chained. ' + (invCount('crowbar') ? 'Your crowbar can break the chain.' : 'You need a crowbar.');
