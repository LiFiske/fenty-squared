'use strict';
// ============================================================
//  IMPACT: what a hit feels like. A short freeze, a kick of the camera, bodies that flinch
//  where they were struck, kicked zombies that tumble as ragdolls and get up again,
//  blood on the wall behind them, and an arc on screen showing where you were hit from.
// ============================================================

// ---------------- freeze ----------------
function hitStop(t) { G.stop = Math.max(G.stop || 0, t); } // pellets and cleaves don't add up
function worldDt(dt) { if (!(G.stop > 0)) return dt; G.stop -= dt; return dt * 0.06; } // looking around stays at full speed

// ---------------- camera kick (a damped spring, in radians) ----------------
const KICK = { p: 0, r: 0, vp: 0, vr: 0 };
function addKick(p, r) { KICK.vp += p * 26; KICK.vr += r * 26; }
function updateKick(dt) {
  for (let n = 0; n < 2; n++) { const h = dt / 2; KICK.vp += (-KICK.p * 260 - KICK.vp * 22) * h; KICK.vr += (-KICK.r * 260 - KICK.vr * 22) * h; KICK.p += KICK.vp * h; KICK.r += KICK.vr * h; }
}

// ---------------- zombie voices ----------------
function growl(e, kind, vol) { if (!e || (e.dead && kind !== 'die')) return; const v = e.voice || (e.voice = (e.male === false ? 1.35 : 0.9) * (0.85 + ((e.seed || 1) % 97) / 97 * 0.35) * (e.boss ? 0.6 : 1)); Audio.on(e, () => Audio.zombie(kind, v, vol), { gain: 1.5, max: 24, low: kind === 'idle' }); }

// ---------------- flinch ----------------
// dx, dz: direction the blow was travelling
function hitReact(e, dx, dz, knock, head, hit) {
  if (e.hp <= 0 || e.down) return;
  const st = hit && hit.style, leg = (st === 'pistol' || st === 'long' || st === 'shotgun') && hit.y < 0.8;
  const f = dx * Math.sin(e.rot) + dz * Math.cos(e.rot), s = dx * Math.cos(e.rot) - dz * Math.sin(e.rot);
  e.flinch = { t: 0, dur: 0.3 + Math.min(0.25, knock * 0.08), f, s, amt: clamp(0.28 + knock * 0.16, 0.3, 0.8), head: head || st === 'fist' || st === 'hook' || st === 'upper' ? 1 : 0.35, leg, side: Math.random() < 0.5 ? 'L' : 'R' };
  if (hit && hit.side && (st === 'bat' || st === 'hook')) e.flinch.s -= hit.side * 0.7; // follows the swing
  if (head) e.stagger = Math.max(e.stagger, 0.45);
  if (leg && e.kind === 'zombie') { e.stagger = Math.max(e.stagger, 0.4); if (!e.limp) { e.limp = true; logMsg('Leg shot. It is limping.', 'info'); } }
  if (knock >= 1.5 || head) { e.stagger = Math.max(e.stagger, 0.3); if (e.atkT > 0) { e.atkT = 0; e.atkCd = Math.max(e.atkCd, 0.4); } } // a solid hit interrupts the swing
  if (e.kind === 'zombie' && Math.random() < 0.6) growl(e, 'hurt', 0.8);
}
function applyFlinch(e, dt) {
  const q = e.flinch, p = e.parts; q.t += dt; const u = q.t / q.dur; if (u >= 1) { e.flinch = null; return; }
  const k = (u < 0.18 ? u / 0.18 : Math.pow(1 - (u - 0.18) / 0.82, 1.6)) * q.amt; // snaps out, eases back
  if (q.leg) { p['knee' + q.side].rotation.x += k * 1.6; p['leg' + q.side].rotation.x -= k * 0.9; p.torso.rotation.x += k * 0.8; return; }
  p.torso.rotation.x += q.f * k * 0.9; p.torso.rotation.z -= q.s * k * 0.8;
  p.head.rotation.x += q.f * k * q.head * 1.1; p.head.rotation.z -= q.s * k * q.head * 0.9;
  p.armL.rotation.x += k * 0.9; p.armR.rotation.x += k * 0.7; p.armL.rotation.z -= k * 0.6; p.armR.rotation.z += k * 0.6;
}

// ---------------- off their feet, and back up ----------------
const ALL_PARTS = ['torso', 'head', 'legL', 'legR', 'kneeL', 'kneeR', 'armL', 'armR', 'elbowL', 'elbowR'], LOOSE = ['torso', 'legL', 'legR'];
function resetPose(e) { // undo whatever the ragdoll left behind
  for (const k of ALL_PARTS) e.parts[k].rotation.set(0, 0, 0);
  if (e.blend) for (const k of LOOSE) e.parts[k].position.copy(e.blend.rest[k]);
}
function startTumble(F, e, dx, dz, hit) {
  if (e.dead) return;
  if (e.tumble) { ragAgain(e, dx, dz, hit); e.tumble.t = 0; return; }
  if (e.blend) { resetPose(e); e.blend = null; }
  const rest = {}; for (const k of LOOSE) rest[k] = e.parts[k].position.clone();
  e.tumble = { t: 0, rest, scale: e.body.scale.clone(), bowled: new Set([e]) };
  e.down = true; e.downT = 0; e.atkT = 0; e.flinch = null; e.moving = false; e.kx = e.kz = 0;
  ragStart(F, e, dx, dz, hit); e.rag.tw = 0;
}
// a second blow while already loose: keep the body where it is
function ragAgain(e, dx, dz, hit) { const r = e.rag; r.asleep = false; r.landed = false; r.still = 0; r.t = Math.min(r.t, 1); ragImpulse(e, dx, dz, hit || {}); r.legT = [-1, -1]; }
function updateTumble(F, e, dt) {
  const T = e.tumble, r = e.rag; T.t += dt; ragUpdate(F, e, dt);
  // a flying body bowls over whoever is behind it
  const vx = (r.p[0] - r.q[0]) / RAG_H, vz = (r.p[2] - r.q[2]) / RAG_H, v = Math.hypot(vx, vz);
  if (v > 1.2 && T.t < 0.6) for (const o of ENT.list) {
    if (o.dead || o.tumble || isAlly(o) || !sameLevel(o, { y: r.p[1] - 0.9 }) || T.bowled.has(o) || dist2(o.x, o.z, e.x, e.z) > 0.75) continue;
    T.bowled.add(o); o.kx = vx / v * 4.5; o.kz = vz / v * 4.5; o.stagger = Math.max(o.stagger, 0.75);
    hitReact(o, vx / v, vz / v, 2.2, false, null); Audio.on(o, () => Audio.impact(0.7), { low: true });
  }
  if ((r.landed && T.t > 0.7 && r.still > 6) || (r.landed && T.t > 1.3) || T.t > 2.4) endTumble(F, e, dt);
}
// Hand over from the ragdoll to the get-up animation: same place, facing that suits how they fell, limbs eased across.
function endTumble(F, e, dt) {
  const T = e.tumble, r = e.rag, p = r.p, O = e.mesh.position.clone(), k = r.k, ms = e.mesh.scale.x, parts = e.parts;
  const sx = p[6] + p[9] - p[0] - p[3], sz = p[8] + p[11] - p[2] - p[5];
  if (Math.hypot(sx, sz) > 0.15) e.rot = Math.atan2(-sx, -sz); // the get-up starts flat on the back
  e.x = (p[0] + p[3]) / 2; e.z = (p[2] + p[5]) / 2; e.y = groundHeight(F, e.x, e.z, 0.28, (p[1] + p[4]) / 2); e.vy = 0; moveCircle(F, e, 0, 0, 0.28, e.y, E_STEP);
  const inv = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), e.rot).invert();
  const B = { t: 0, dur: 0.4, rest: T.rest, pos: {}, q: {} };
  for (const n of ALL_PARTS) B.q[n] = parts[n].quaternion.clone();
  for (const n of LOOSE) {
    B.q[n].premultiply(inv);
    const w = parts[n].position.clone().multiplyScalar(k).add(O); w.x -= e.x; w.y -= e.y; w.z -= e.z; w.applyQuaternion(inv).multiplyScalar(1 / ms); w.y -= POSE.lie.by;
    B.pos[n] = w.divide(T.scale);
  }
  e.body.scale.copy(T.scale); e.mesh.position.set(e.x, e.y, e.z); e.mesh.rotation.set(0, e.rot, 0);
  e.tumble = null; e.rag = null; e.blend = B;
  e.down = true; e.downT = DOWN_FALL; e.lieT = 0.5 + Math.random() * 0.6; e.stagger = e.lieT + DOWN_RISE; e.kx = e.kz = 0;
  animateHuman(e, 0);
}
function blendUp(e, dt) { // called right after downPose
  const B = e.blend, P = e.parts; B.t += dt; const u = Math.min(1, B.t / B.dur), w = 1 - u * u * (3 - 2 * u);
  if (u >= 1) { e.blend = null; for (const k of LOOSE) P[k].position.copy(B.rest[k]); return; }
  for (const k of ALL_PARTS) P[k].quaternion.slerp(B.q[k], w);
  for (const k of LOOSE) P[k].position.lerp(B.pos[k], w);
}

// ---------------- blood on the wall behind them ----------------
let _splat = null;
function splatWall(F, x, y, z, dx, dz, s) {
  if (!dx && !dz) return;
  const w = rayWorld(F, x, y, z, dx, -0.04, dz, 2.1); if (w.none || !w.col || w.col.tag !== 'wall' || w.ny) return;
  _splat = _splat || new THREE.CircleGeometry(1, 8);
  const k = s * (1.25 - w.t / 2.6), px = x + dx * w.t, py = y - 0.04 * w.t, pz = z + dz * w.t, n = 4 + Math.floor(Math.random() * 4);
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.28, d = i ? Math.random() * 0.3 * k : 0, r = (i ? 0.015 + Math.random() * 0.04 : 0.07) * k, ox = Math.cos(a) * d, oy = Math.sin(a) * d;
    const m = new THREE.Mesh(_splat, MAT.blood); m.scale.set(r, r * (1 + Math.random() * (i ? 0.8 : 1.6)), 1);
    m.position.set(px + w.nx * 0.012 - w.nz * ox, shaftAt(F, x, z) ? py + oy : clamp(py + oy, 0.05, WALL_H - 0.05), pz + w.nz * 0.012 + w.nx * ox); m.lookAt(m.position.x + w.nx, m.position.y, m.position.z + w.nz);
    G.F.dyn.add(m); ENT.decals.push(m); if (ENT.decals.length > 260) G.F.dyn.remove(ENT.decals.shift());
  }
}

// ---------------- where did that come from ----------------
const HURT = [];
function hurtFrom(src) {
  if (!src || src.x === undefined) return; const P = G.player;
  const dx = src.x - P.x, dz = src.z - P.z, l = Math.hypot(dx, dz) || 1, right = (dx * Math.cos(P.yaw) - dz * Math.sin(P.yaw)) / l, fwd = (-dx * Math.sin(P.yaw) - dz * Math.cos(P.yaw)) / l;
  addKick(0.03 * fwd, right * 0.055); // your head is knocked away from the blow
  let h = HURT.find((q) => q.src === src); if (!h) { const el = document.createElement('div'); el.className = 'hurt-arc'; $('hurt').appendChild(el); h = { src, el }; HURT.push(h); }
  h.x = src.x; h.z = src.z; h.t = 1.4;
}
function updateHurt(dt) { updateDamage(dt);
  const P = G.player;
  for (let i = HURT.length - 1; i >= 0; i--) {
    const h = HURT[i]; h.t -= dt; if (h.t <= 0 || !P || P.hp <= 0) { h.el.remove(); HURT.splice(i, 1); continue; }
    if (!h.src.dead) { h.x = h.src.x; h.z = h.src.z; }
    const dx = h.x - P.x, dz = h.z - P.z; h.a = Math.atan2(dx * Math.cos(P.yaw) - dz * Math.sin(P.yaw), -dx * Math.sin(P.yaw) - dz * Math.cos(P.yaw));
    h.el.style.transform = `rotate(${h.a}rad)`; h.el.style.opacity = Math.min(1, h.t);
  }
}
