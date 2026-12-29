'use strict';
// ============================================================
//  GRAPPLE: a zombie you did not see coming grabs you.
//  The camera cuts to third person and you mash SPACE to get loose. Win and Chuck finishes it (finisher.js). How long you have (3 to 7 seconds) is rolled when
//  it grabs you and is never shown: nothing on screen may move in step with g.time.
// ============================================================
const GRAPPLE = { min: 3, max: 7, rate: 3.6, chance: 0.75, rest: 18, bite: [30, 40], unseen: 0.35 }; // rate: presses needed per second of the hidden limit; rest: seconds before it can happen again

// ---- did you see it coming? Each zombie remembers how long it has been in your view (it fades in about three seconds) ----
let _seenT = 0;
function watchZombies(F, dt) {
  _seenT -= dt; if (_seenT > 0) return; const q = 0.12 - _seenT; _seenT = 0.12; const P = G.player;
  for (const e of ENT.list) {
    if (e.kind !== 'zombie' || e.dead) continue; const dx = e.x - P.x, dz = e.z - P.z, d = Math.hypot(dx, dz); let seen = false;
    if (d < 14) seen = Math.abs(angDiff(P.yaw, Math.atan2(-dx, -dz))) < 0.8 && losClear(F, P.x, P.z, e.x, e.z, true);
    e.seen = seen ? Math.min(1.5, (e.seen || 0) + q) : Math.max(0, (e.seen || 0) - q * 0.4);
  }
}
function tryGrapple(F, e) { // called when a zombie is about to swing at you
  if (G.ending) return false;
  const P = G.player; if (G.grapple || G.state !== 'play' || G.time < (G.grapNext || 0) || P.hp <= 0 || G.godMode) return false;
  if (e.boss || headless(e) || armGone(e, 'L') || armGone(e, 'R') || (e.seen || 0) > GRAPPLE.unseen || Math.abs(P.y) > 0.1 || Math.abs(e.y || 0) > 0.1 || P.fall || P.vault || P.frozen || G.race || shaftAt(F, P.x, P.z)) return false;
  for (let i = 0; i < 4; i++) if (playerInCar(i)) return false; // no room to swing a camera
  if (Math.random() > GRAPPLE.chance) return false; startGrapple(F, e); return true;
}
function startGrapple(F, e) {
  const P = G.player, d = dist2(e.x, e.z, P.x, P.z) || 0.01, a = Math.atan2(e.x - P.x, e.z - P.z), time = GRAPPLE.min + Math.random() * (GRAPPLE.max - GRAPPLE.min);
  if (G.drag) dropPiece(F); cancelMelee(); P.search = null; showProgress(null); P.focus = null; if (P.outlined) { setOutline(P.outlined, false); P.outlined = null; }
  P.reloadT = 0; P.sprinting = false; P.crouch = false; P.yaw = a + Math.PI; P.pitch = 0;
  const h = makeHumanoid(looksFor('chuck', true, new RNG(11), false)); F.dyn.add(h.group);
  const g = G.grapple = { F, e, h, a, t: 0, time, need: Math.round(time * GRAPPLE.rate), hits: 0, push: 0, jolt: 0, scr: 0.3, d0: Math.min(d, 1.1), dead: 0 };
  e.atkT = 0; e.stagger = 0; e.climb = null; e.moving = false; e.state = 'chase'; e.target = P; e.seen = 1.5;
  // the camera: the side with the most room, a little behind him, low
  const cx = P.x + Math.sin(a) * 0.3, cz = P.z + Math.cos(a) * 0.3; let best = null;
  for (const s of [1, -1]) for (const o of [1.75, 2.1, 1.4, 2.5, 1.0]) { const c = a + s * o, room = roomAhead(F, cx, cz, Math.sin(c), Math.cos(c), 2.6), k = Math.min(room, 2.2) - Math.abs(o - 1.9) * 0.25 + Math.random() * 0.1; if (!best || k > best.k) best = { k, c, s, r: clamp(room - 0.28, 0.75, 2.0) }; }
  g.cam = best; g.cx = cx; g.cz = cz; G.vmRoot.visible = false; document.body.classList.add('grapple');
  growl(e, 'attack', 1.3); Audio.on(e, () => { Audio.impact(1); }, { gain: 1.3 }); Audio.hurt(); makeNoise(P.x, P.z, 8); poseGrapple(0);
}
function updateGrapple(F, dt) { // runs instead of the normal player update
  const g = G.grapple, e = g.e, P = G.player; g.t += dt; P.shake = Math.max(0, P.shake - dt * 3); P.stam = Math.min(100, P.stam + 3.3 * dt);
  if (g.fin && g.fin.n === 3) { updateFinisher(F, dt); return; }
  if (e.dead || e.tumble || e.down || !ENT.list.includes(e)) { endGrapple(); return; } // somebody helped
  if (g.fin) { updateFinisher(F, dt); return; }
  if (Input.pressed.Space) { g.hits++; g.jolt = 1; P.shake = Math.max(P.shake, 0.25); Audio.at(P.x, P.z, () => Audio.noise(0.12, 500 + Math.random() * 300, 1.2, 0.5, 0.1, 'bandpass'), { y: 1.2 }); }
  g.push = lerp(g.push, Math.min(1, g.hits / g.need), Math.min(1, dt * 8)); g.jolt = Math.max(0, g.jolt - dt * 6);
  g.scr -= dt; if (g.scr <= 0) { g.scr = 0.7 + Math.random() * 0.6; growl(e, Math.random() < 0.5 ? 'attack' : 'alert', 1); makeNoise(P.x, P.z, 7); }
  if (g.hits >= g.need) { // loose
    startFinisher(F); return;
  }
  if (g.t >= g.time) { // bitten
    bloodBurst(P.x + Math.sin(g.a) * 0.25, 1.45, P.z + Math.cos(g.a) * 0.25, 22); Audio.on(e, () => { Audio.squish(); Audio.crunch(); }, { gain: 1.6 }); g.bit = true;
    damagePlayer(GRAPPLE.bite[0] + Math.random() * (GRAPPLE.bite[1] - GRAPPLE.bite[0]), e); if (P.hp <= 0) return; // the camera stays out there
    endGrapple(); if (!e.dead && !e.tumble) { e.stagger = 0.9; e.kx = Math.sin(g.a) * 3; e.kz = Math.cos(g.a) * 3; e.atkCd = 1.6; }
  }
}
function endGrapple(quiet) {
  const g = G.grapple; if (!g) return; G.grapple = null; if (g.h.group.parent) g.h.group.parent.remove(g.h.group);
  document.body.classList.remove('grapple', 'grapple-fin'); G.vmRoot.visible = true; G.camera.fov = G.settings.fov; G.camera.updateProjectionMatrix(); if (quiet) return;
  G.grapNext = G.time + GRAPPLE.rest; G.grapEnd = G.time + 1; // still mashing: that must not jump, or climb a railing
  for (const o of ENT.list) if (o.kind === 'zombie' && !o.dead && dist2(o.x, o.z, G.player.x, G.player.z) < 2) { o.atkT = 0; o.atkCd = Math.max(o.atkCd, 0.9); } // a moment to see where you are
}
// both of them, locked together. Called after the entities have moved
function poseGrapple(dt) {
  const g = G.grapple, e = g.e, P = G.player, p = g.h.parts, z = e.parts, t = g.t, s = Math.sin(t * 5.2) * 0.5 + Math.sin(t * 8.7) * 0.3, w = Math.sin(t * 3.1), k = g.push, j = g.jolt;
  const gap = lerp(Math.min(g.d0, 0.75), lerp(0.5, 0.66, k), Math.min(1, t * 6)) + j * 0.05, yaw = g.a + w * 0.09;
  if (g.dead > 0) { // he did not make it
    const q = Math.min(1, g.dead / 0.7), f = q * q; g.h.group.position.set(P.x, 0.12 * f, P.z); g.h.group.rotation.set(0, g.a, 0); g.h.body.rotation.x = -1.5 * f; p.armL.rotation.x = p.armR.rotation.x = -1.2 * (1 - f); p.kneeL.rotation.x = 0.5 * Math.sin(q * Math.PI); return;
  }
  if (g.fin) { poseFinisher(dt); return; }
  e.x = P.x + Math.sin(yaw) * gap; e.z = P.z + Math.cos(yaw) * gap; e.rot = yaw + Math.PI; e.mesh.position.set(e.x, e.y || 0, e.z); e.mesh.rotation.y = e.rot;
  g.h.group.position.set(P.x, P.y, P.z); g.h.group.rotation.y = yaw;
  // Chuck: weight back, forearms against its chest, head out of the way
  p.torso.rotation.x = lerp(-0.24, 0.08, k) + s * 0.05 + j * 0.1; p.torso.rotation.z = w * 0.08; p.head.rotation.x = lerp(-0.25, 0.05, k); p.head.rotation.y = 0.35 * (1 - k) + s * 0.12;
  p.armL.rotation.x = -1.35 - s * 0.08 - j * 0.12; p.armR.rotation.x = -1.45 + s * 0.08 - j * 0.12; p.elbowL.rotation.x = lerp(-1.25, -0.35, k) + j * 0.3; p.elbowR.rotation.x = lerp(-1.1, -0.3, k) + j * 0.3; p.armL.rotation.z = p.armR.rotation.z = 0;
  p.legL.rotation.x = -0.42 + s * 0.04; p.kneeL.rotation.x = 0.45; p.legR.rotation.x = 0.38 - s * 0.04; p.kneeR.rotation.x = 0.25;
  // the zombie: hands on his shoulders, going for the neck
  z.torso.rotation.x = lerp(0.34, -0.12, k) + s * 0.07 - j * 0.14; z.torso.rotation.z = -w * 0.1; z.head.rotation.x = lerp(-0.1, -0.45, k) + Math.max(0, Math.sin(t * 6.5)) * 0.28; z.head.rotation.z = 0.25 * w; z.head.rotation.y = -0.2;
  z.armL.rotation.x = -1.5 + s * 0.06; z.armR.rotation.x = -1.55 - s * 0.06; z.elbowL.rotation.x = -0.45; z.elbowR.rotation.x = -0.4; z.armL.rotation.z = z.armR.rotation.z = 0;
  z.legL.rotation.x = 0.35 + s * 0.05; z.kneeL.rotation.x = 0.3; z.legR.rotation.x = -0.35; z.kneeR.rotation.x = 0.4;
}
function grappleCam(dt) {
  const g = G.grapple, P = G.player, cam = G.camera; if (G.state === 'dead') { document.body.classList.remove('grapple'); g.dead += dt; poseGrapple(dt); }
  const t = g.t + g.dead, near = 1 - 0.1 * Math.min(1, t / 2), c = g.cam.c + Math.sin(t * 0.5) * 0.12 * g.cam.s, r = g.cam.r * near, u = g.fin ? Math.min(1, g.fin.t / 0.7) : 0, low = u * u * (3 - 2 * u), y = lerp(1.12, 1.5, low) + Math.sin(t * 0.7) * 0.06, sh = 0.012 + P.shake * 0.05 + g.jolt * 0.02, n = () => (Math.random() - 0.5) * sh; // eases in at the same speed every time
  cam.position.set(g.cx + Math.sin(c) * r + n(), y + n(), g.cz + Math.cos(c) * r + n()); const dx = g.cx - cam.position.x, dz = g.cz - cam.position.z, ty = lerp(lerp(1.42, 0.52, low), 0.5, Math.min(1, g.dead));
  cam.rotation.set(Math.atan2(ty - y, Math.hypot(dx, dz)), Math.atan2(-dx, -dz), 0.09 * g.cam.s + n(), 'YXZ'); const fov = lerp(74, 58, clamp((g.cam.r - 0.9) / 1.0, 0, 1)); if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); }
  for (const o of ENT.list) if (o !== g.e && !o.dead) { const ox = o.x - cam.position.x, oz = o.z - cam.position.z, l = dx * dx + dz * dz || 1, q = clamp((ox * dx + oz * dz) / l, 0, 1); if (q < 0.85 && Math.hypot(ox - dx * q, oz - dz * q) < 0.45) o.mesh.visible = false; } // nobody stands in the shot
}
