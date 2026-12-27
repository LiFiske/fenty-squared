'use strict';
// ============================================================
//  GETTING OUT BY HELICOPTER: it hovers over the deck and drops a rope ladder.
//  You take hold of it, and from there it is a cut scene: whoever is with you climbs first, one at a time, then Chuck, and it flies off with him still on the ladder.
//  Also here: what the flare does to every zombie in the building (heloMarch, used by entities.js).
// ============================================================
const HOVER = 6.4, RUNG = 0.34, CLIMB = { gap: 1.9, dur: 2.9 }; // metres over the deck; seconds between two climbers, and for one climb
const HOT = { speed: 1.3, bash: 0.5, notice: 1.5, atk: 0.75 }; // once the flare is up: 30% faster, doors broken in half the time, noticing you from further off, less time between attacks
const heloHot = () => !!(G.rescue || (G.ending && G.ending.helo));

// ---------------- everybody heads for the helicopter ----------------
function heloGoal(F) { // on its floor: under the ladder. On any other: the stairs that lead there
  const R = G.rescue || (G.ending && G.ending.R); if (!R) return null; if (F.num === R.floor) return { x: PADS[R.floor].bx, z: PADS[R.floor].bz, here: true };
  const up = R.floor > F.num, i = FLOORS.indexOf(F.num), l = []; for (const k in F.stairs) { const s = F.stairs[k]; l.push({ s, open: up ? (FLOORS[i + 1] !== undefined && wayDown(FLOORS[i + 1], k)) : wayDown(F.num, k) }); }
  const q = l.find((o) => o.open) || l[0]; return q ? { x: q.s.arrive[0], z: q.s.arrive[1], open: q.open } : null;
}
function heloMarch(F, e) { // direction to walk, or null when they are there
  let m = F.march; if (!m || m.t < G.time) { const g = heloGoal(F); if (!g) return null; const was = F.flow, fl = m ? m.flow : new was.constructor(was.length); F.flow = fl; computeFlow(F, g.x, g.z); F.flow = was; m = F.march = { g, flow: fl, t: G.time + 4 }; }
  const d = dist2(e.x, e.z, m.g.x, m.g.z); if (d < 1.9) { if (!m.g.here && m.g.open) e.gone = true; return null; } if (d < 3 && m.g.here) return null; // milling about underneath
  const s = shaftAt(F, e.x, e.z); if (s && Math.abs(e.y || 0) > 0.3) { const p = s.map.f(s.du, 0.6); return stairDir(F, e, { x: p[0], y: 0, z: p[1] }); }
  const was = F.flow; F.flow = m.flow; const dir = flowDir(F, e.x, e.z); F.flow = was; return dir;
}
// on its own floor they come in a stream that builds up, nearest first: another sets off whenever there is room. All at once would be over a hundred
const mobSize = (R) => (R.here ? 26 : Math.round(lerp(7, 20, clamp(R.t / R.dur, 0, 1))));
function heloMob(F, R, dt) {
  R.mobT = (R.mobT || 0) - dt; if (R.mobT > 0) return; R.mobT = 1.2; const p = PADS[R.floor]; let n = 0, best = null, bd = 1e9;
  for (const e of ENT.list) { if (e.kind !== 'zombie' || e.dead) continue; if (e.mob || e.rescue || e.state === 'chase') { n++; continue; } const d = dist2(e.x, e.z, p.bx, p.bz); if (d < bd) { bd = d; best = e; } }
  R.near = n; if (best && n < mobSize(R)) best.mob = true;
}
function heloLeavers(F, R) { // on another floor: they are up the stairs and out of sight, and turn up on the deck later
  const P = G.player; for (let i = ENT.list.length - 1; i >= 0; i--) { const e = ENT.list[i]; if (!e.gone) continue; e.gone = false; if (e.dead || e.state === 'chase' || dist2(e.x, e.z, P.x, P.z) < 7) continue; if (dist2(e.x, e.z, P.x, P.z) < 25 && losClear(F, P.x, P.z, e.x, e.z)) continue; F.dyn.remove(e.mesh); ENT.list.splice(i, 1); R.extra = (R.extra || 0) + 1; }
}

// ---------------- the ladder ----------------
function dropLadder() { // hangs from the door on the deck side
  const g = new THREE.Group(), L = HOVER - 0.3, rope = 0x8a7a58, n = Math.floor(L / RUNG); for (const x of [-0.2, 0.2]) shadedMesh(new THREE.CylinderGeometry(0.018, 0.018, L, 6), rope, x, -L / 2, 0, g);
  for (let i = 1; i <= n; i++) shadedMesh(new THREE.CylinderGeometry(0.02, 0.02, 0.44, 6), 0xb09a6a, 0, -i * RUNG, 0, g, 0, 0, Math.PI / 2);
  g.position.set(-0.35, -0.05, 1.28); g.scale.y = 0.02; HELO.g.add(g); HELO.ladder = g; HELO.len = L; HELO.dropT = 0;
}
function swayLadder(dt, lean = 0) {
  const l = HELO && HELO.ladder; if (!l) return; HELO.dropT += dt; const k = clamp(HELO.dropT / 1.1, 0, 1); l.scale.y = Math.max(0.02, k * k * (3 - 2 * k)); const t = G.time;
  l.rotation.set(Math.sin(t * 1.5) * 0.018 + lean, 0, Math.sin(t * 1.1) * 0.022 + (k < 1 ? 0 : Math.sin(HELO.dropT * 6) * 0.08 * Math.exp(-(HELO.dropT - 1.1) * 1.6)));
}
const ladderReady = () => !!(HELO && HELO.ladder && HELO.dropT > 1.2);
let _lvs = null; const lv = (i) => (_lvs = _lvs || [0, 0, 0].map(() => new THREE.Vector3()))[i];
function onLadder(h, out) { HELO.g.updateMatrixWorld(true); return HELO.ladder.localToWorld(out.set(0, h - HELO.len, 0)); } // h: metres above its loose end

// ---------------- the cut scene ----------------
function boardHelo(F) {
  const P = G.player, R = G.rescue; if (!R || !R.here || G.ending || P.hp <= 0 || !ladderReady()) return; if (G.drag) dropPiece(F); endPeep(); cancelMelee();
  const pad = PADS[R.floor], out = -Math.cos(pad.face), base = onLadder(0, new THREE.Vector3()), E = G.ending = { t: 0, helo: true, god: G.godMode, pad, R, out, base: { x: base.x, z: base.z }, who: [] };
  G.godMode = true; P.frozen = true; P.focus = null; if (P.outlined) setOutline(P.outlined, false); P.outlined = null; G.vmRoot.visible = false; $('hud').classList.add('hidden'); $('subtitle').innerHTML = '';
  const pals = ENT.list.filter((e) => e.kind === 'npc' && !e.dead && e.follow && !e.hostile), spots = [[-1.1, 0.7], [1.1, 0.8], [-1.6, 1.5], [1.7, 1.6], [0.2, 1.9], [-0.7, 2.4], [1.0, 2.5]];
  pals.sort((a, b) => dist2(a.x, a.z, base.x, base.z) - dist2(b.x, b.z, base.x, base.z)); // nearest goes first
  pals.forEach((e, i) => { e.cut = true; e.climb = null; e.tumble = null; e.stagger = 0; e.down = false; e.moving = false; const s = spots[i % spots.length]; E.who.push({ mesh: e.mesh, parts: e.parts, body: e.body, e, x: base.x + s[0], z: base.z - out * s[1], at: 0.9 + i * CLIMB.gap }); });
  const h = makeHumanoid(looksFor('chuck', true, new RNG(11), false)); F.dyn.add(h.group); E.tc = 0.9 + pals.length * CLIMB.gap + (pals.length ? 0.5 : 0.2);
  E.who.push(E.me = { mesh: h.group, parts: h.parts, body: h.body, chuck: true, x: base.x + 0.75, z: base.z - out * 0.55, at: E.tc }); P.x = base.x; P.z = base.z - out * 0.3; P.y = 0;
  E.lift = E.tc + 1.7; if (F.num === TOP_FLOOR) roofCover(F); heloEnding(F, 0);
}
// from the air you can see the top of the building, which is never drawn from inside
function roofCover(F) {
  const L = F.L, l = L.halls.concat(L.units.map((u) => u[1]), L.rooms.map((r) => r.rect), Object.values(L.stairs).map((s) => s.rect), [[10.5, 12.25, 18.5, 17]]);
  for (const r of l) shadedMesh(_bg(r[2] - r[0], 0.06, r[3] - r[1]), 0x8f8f8a, (r[0] + r[2]) / 2, WALL_H + 0.12, (r[1] + r[3]) / 2, F.dyn);
}
const cutEase = (t, a, b) => { const k = clamp((t - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
function climberPose(w, k, c, look) { // k: 0 standing .. 1 on the ladder; c: how far up, in rungs
  const p = w.parts, a = Math.sin(c * Math.PI), L = lerp; w.body.position.y = 0; w.body.rotation.x = 0; p.torso.rotation.set(L(0.02, 0.12, k), 0, 0);
  p.armL.rotation.set(L(0, -2.45 - a * 0.35, k), 0, L(-0.06, 0.12, k)); p.armR.rotation.set(L(0, -2.45 + a * 0.35, k), 0, L(0.06, -0.12, k)); p.elbowL.rotation.x = L(-0.2, -0.55 + a * 0.35, k); p.elbowR.rotation.x = L(-0.2, -0.55 - a * 0.35, k);
  p.legL.rotation.x = L(0, -0.75 + a * 0.5, k); p.legR.rotation.x = L(0, -0.75 - a * 0.5, k); p.kneeL.rotation.x = L(0.04, 1.15 - a * 0.55, k); p.kneeR.rotation.x = L(0.04, 1.15 + a * 0.55, k); p.head.rotation.set(L(0, -0.35, k), look || 0, 0);
}
function seatPose(w) {
  const p = w.parts; w.body.position.y = -0.46; p.torso.rotation.set(0.12, 0, 0); p.legL.rotation.x = p.legR.rotation.x = -1.5; p.kneeL.rotation.x = p.kneeR.rotation.x = 1.5; p.armL.rotation.set(-0.7, 0, 0.1); p.armR.rotation.set(-0.7, 0, -0.1); p.elbowL.rotation.x = p.elbowR.rotation.x = -0.6; p.head.rotation.set(0.05, 0, 0);
}
function placeClimber(E, w, i) {
  const t = E.t - w.at, g = w.mesh, v = lv(0), face = Math.atan2(0, E.out), hy = HELO.g.rotation.y, dur = w.chuck ? 5.4 : CLIMB.dur, top = HELO.len - 0.75;
  if (t < 0) { // waiting: watching the deck behind them
    const go = cutEase(t, -0.7, 0); onLadder(0, v); climberPose(w, 0, 0, Math.sin(E.t * 0.9 + i) * 0.5); g.position.set(lerp(w.x, v.x, go), 0, lerp(w.z, v.z - E.out * 0.3, go)); g.rotation.set(0, lerpAngle(w.chuck ? face + Math.PI * 0.85 : face, face, go), 0);
    if (go > 0 && go < 1) { const a = Math.sin(E.t * 10) * 0.6; w.parts.legL.rotation.x = a; w.parts.legR.rotation.x = -a; } return;
  }
  const u = clamp(t / dur, 0, 1), c = u * top, inn = cutEase(t, dur, dur + 0.7); if (inn >= 1 && !w.in) w.in = true;
  if (inn < 1) { const off = HELO.ladder.localToWorld(lv(1).set(0, 0, 0.3)), at = HELO.ladder.localToWorld(lv(2).set(0, 0, 0)); onLadder(0.12 + c, v).add(off.sub(at)); climberPose(w, cutEase(t, 0, 0.3), t < 0.2 ? 0 : c / RUNG); v.y -= 0.02; }
  if (inn > 0) { // over the sill and onto the floor
    const s = [[-1.25, -0.5], [-1.25, 0.1], [-1.25, 0.6], [-0.6, -0.75], [0.1, -0.75]][i % 5], q = HELO.g.localToWorld(lv(1).set(w.chuck ? -0.35 : s[0], 0.0, w.chuck ? 0.55 : s[1])); if (inn < 1) { v.lerp(q, inn); v.y += Math.sin(inn * Math.PI) * 0.35; } else v.copy(q); if (inn > 0.6) seatPose(w);
  }
  g.position.copy(v); g.rotation.set(0, hy + Math.PI + (inn > 0.6 ? Math.PI * (w.chuck ? 1 : i % 2 ? 0.7 : 0.5) : 0), 0);
}
function heloEnding(F, dt) {
  const E = G.ending, P = G.player, p = E.pad, h = HELO, up = E.t - E.lift; P.wasOut = false; P.vy = 0; P.grounded = true; P.moving = false; P.y = 0; P.x = E.base.x; P.z = E.base.z - E.out * 0.3;
  if (up > 0) { // off floor 4 it stays low: there are eleven floors above
    const v = Math.min(24, up * up * 1.0); h.g.position.y += dt * (F.num === TOP_FLOOR ? Math.min(7, up * 1.5) : Math.min(1.2, up * 0.6)); h.g.position.x += p.from[0] * dt * v; h.g.position.z += p.from[1] * dt * v; spinHelo(dt); h.g.rotation.z = Math.sin(E.t) * 0.01; swayLadder(dt, -Math.min(0.32, up * 0.09));
  } else { placeHelo(E.R, 0, dt); swayLadder(dt); }
  E.who.forEach((w, i) => { placeClimber(E, w, i); if (w.e) { w.e.x = w.mesh.position.x; w.e.y = w.mesh.position.y; w.e.z = w.mesh.position.z; w.e.rot = w.mesh.rotation.y; w.mesh.visible = true; } });
  if (E.t < E.lift + 0.6) for (const e of ENT.list) if (!e.dead && !e.cut) { const dx = e.x - E.base.x, dz = e.z - (E.base.z - E.out * 0.6), d = Math.hypot(dx, dz) || 1; if (d < 2.1) { e.x += dx / d * dt * 4; e.z += dz / d * dt * 4; } } // they don't quite get there
  gunner(F, E.R, dt); heloSound(F, E.R, 0, true); if (E.t > E.tc + 9.2 && !E.dark) { E.dark = true; $('fade').style.transition = 'opacity 1.1s'; $('fade').style.opacity = 1; }
  if (E.t > E.tc + 10.4) { E.done = true; G.godMode = E.god; if (Audio.heloG) glide(Audio.heloG.gain, 0.1, 1); $('fade').style.opacity = 0; for (const w of E.who) if (w.e) w.e.cut = false; winGame('helo'); }
}
function heloCam() { // four shots: from the deck, from the cabin door looking down, from the air, and the deck again as it leaves
  const E = G.ending, cam = G.camera, t = E.t - E.tc, B = E.base, o = E.out, pos = lv(0), look = lv(1), me = E.me.mesh.position; let fov = 58, sh = 0.012;
  if (t < 1.0) { const w = E.who.find((q) => E.t < q.at + CLIMB.dur * 0.55) || E.me, k = clamp(E.t / (E.tc + 1), 0, 1); pos.set(B.x + lerp(3.6, 2.9, k), 2.75, B.z - o * lerp(3.4, 3.0, k)); look.set(B.x, clamp(w.mesh.position.y + 1.4, 1.9, 4.4), B.z); fov = 74; }
  else if (t < 3.0) { HELO.g.localToWorld(pos.set(0.55, 1.25, 1.75)); look.set(lerp(B.x, me.x, 0.8), me.y + 0.6, lerp(B.z, me.z, 0.8) - o * 0.4); fov = 66; }
  else if (t < 6.8) { const q = clamp((t - 3) / 3.8, 0, 1), a = HELO.g.position; pos.set(a.x + lerp(8.5, 6.0, q), a.y - lerp(3.4, 0.4, q), a.z + o * lerp(6.5, 8.0, q)); look.set(lerp(me.x, a.x, 0.35), lerp(me.y + 1, a.y, 0.35), lerp(me.z, a.z, 0.35)); fov = 50; sh = 0.02; }
  else { pos.set(B.x - 1.6, 2.7, B.z - o * 5.2); look.copy(HELO.g.position); look.y = lerp(look.y, 3, 0.25); fov = lerp(52, 42, clamp((t - 6.8) / 3.4, 0, 1)); }
  cam.position.set(pos.x + (Math.random() - 0.5) * sh, pos.y + (Math.random() - 0.5) * sh, pos.z + (Math.random() - 0.5) * sh); const dx = look.x - pos.x, dy = look.y - pos.y, dz = look.z - pos.z; cam.rotation.set(Math.atan2(dy, Math.hypot(dx, dz)), Math.atan2(-dx, -dz), 0, 'YXZ');
  if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); }
}
