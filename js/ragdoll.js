'use strict';
// ============================================================
//  RAGDOLL: what happens to a body after it dies.
//  13 points joined by rigid bones (Verlet), with joint limits, friction, and collision
//  against the floor, walls, closed doors and furniture. The points then pose the normal model.
// ============================================================
const HL = 0, HR = 1, SL = 2, SR = 3, HD = 4, EL = 5, ER = 6, AL = 7, AR = 8, KL = 9, KR = 10, FL = 11, FR = 12, RAG_N = 13;
const RAG_RAD = [0.105, 0.105, 0.105, 0.105, 0.125, 0.05, 0.05, 0.045, 0.045, 0.065, 0.065, 0.06, 0.06];
const RAG_H = 1 / 90, RAG_G = 11;
// no closer than this (keeps limbs out of each other); distances in model metres
const RAG_MIN = [[HD, HL, 0.6], [HD, HR, 0.6], [SL, AL, 0.16], [SR, AR, 0.16], [HL, FL, 0.32], [HR, FR, 0.32], [SL, KL, 0.32], [SR, KR, 0.32], [KL, KR, 0.14], [FL, FR, 0.12], [KL, FR, 0.13], [KR, FL, 0.13], [AL, AR, 0.09], [HD, AL, 0.17], [HD, AR, 0.17], [HD, EL, 0.18], [HD, ER, 0.18]];
let _rv = null; const _ragCols = [], _ragO = { x: 0, z: 0 };
function ragTmp() { return _rv || (_rv = { a: new THREE.Vector3(), b: new THREE.Vector3(), x: new THREE.Vector3(), y: new THREE.Vector3(), z: new THREE.Vector3(), m: new THREE.Matrix4(), q: new THREE.Quaternion(), q2: new THREE.Quaternion(), qT: new THREE.Quaternion(), qS: new THREE.Quaternion(), qI: new THREE.Quaternion() }); }

function ragBase(e) { // shared by a fresh ragdoll and one restored from a saved pose
  const p = e.parts, H = e.body.scale.y; e.body.scale.setScalar(H); // uniform, so rotated limbs don't shear
  const k = e.mesh.scale.x * H;
  return { k, hx: Math.abs(p.legR.position.x), sx: Math.abs(p.armR.position.x), sy: p.armR.position.y, fat: e.fat || 0, p: new Float64Array(RAG_N * 3), q: new Float64Array(RAG_N * 3), t: 0, acc: 0, still: 0, asleep: false, contact: new Uint8Array(RAG_N) };
}
// Start from whatever pose the body is in right now, so there is never a snap.
function ragStart(F, e, dx, dz, hit) {
  const r = ragBase(e), p = e.parts, v = ragTmp().a;
  e.climb = null; e.mesh.position.set(e.x, e.y || 0, e.z); e.mesh.updateWorldMatrix(true, true); // may be up on the furniture
  const put = (i, o, x, y, z) => { v.set(x, y, z); o.localToWorld(v); r.p[i * 3] = v.x; r.p[i * 3 + 1] = v.y; r.p[i * 3 + 2] = v.z; };
  put(HL, p.legL, 0, 0, 0); put(HR, p.legR, 0, 0, 0); put(SL, p.armL, 0, 0, 0); put(SR, p.armR, 0, 0, 0); put(HD, p.head, 0, 0.13, 0);
  put(EL, p.elbowL, 0, 0, 0); put(ER, p.elbowR, 0, 0, 0); put(AL, p.elbowL, 0, -0.28, 0); put(AR, p.elbowR, 0, -0.28, 0);
  put(KL, p.kneeL, 0, 0, 0); put(KR, p.kneeR, 0, 0, 0); put(FL, p.kneeL, 0, -0.43, 0); put(FR, p.kneeR, 0, -0.43, 0);
  e.mesh.position.y = 0;
  // reaching arms can poke through a wall: pull anything on the far side back to the body's side
  const fx = hit && hit.from ? hit.from.x : e.x, fz = hit && hit.from ? hit.from.z : e.z;
  for (let i = 0; i < RAG_N; i++) {
    const X = r.p[i * 3], Z = r.p[i * 3 + 2];
    for (let s = 1; s <= 8; s++) if (ragSolid(F, lerp(fx, X, s / 8), r.p[i * 3 + 1], lerp(fz, Z, s / 8))) { r.p[i * 3] = lerp(fx, X, (s - 1) / 8); r.p[i * 3 + 2] = lerp(fz, Z, (s - 1) / 8); break; }
  }
  r.q.set(r.p); e.rag = r;
  ragLinks(r);
  ragImpulse(e, dx, dz, hit || {});
  if (e.kind === 'zombie' && Math.random() < 0.4) r.tw = 1 + Math.random() * 1.3; // one last twitch
  return r;
}
function ragSolid(F, x, y, z) {
  queryColliders(F, x, z, x, z, _ragCols);
  for (const c of _ragCols) if (y < c.h && x > c.x1 && x < c.x2 && z > c.z1 && z < c.z2) return true;
  return false;
}
function ragLinks(r) {
  const k = r.k, sh = Math.hypot(r.sx - r.hx, r.sy), cr = Math.hypot(r.sx + r.hx, r.sy), hd = Math.hypot(r.sx, 0.76 - r.sy);
  r.links = [[HL, HR, r.hx * 2], [SL, SR, r.sx * 2], [HL, SL, sh], [HR, SR, sh], [HL, SR, cr], [HR, SL, cr], [HD, SL, hd], [HD, SR, hd],
    [SL, EL, 0.29], [SR, ER, 0.29], [EL, AL, 0.28], [ER, AR, 0.28], [HL, KL, 0.44], [HR, KR, 0.44], [KL, FL, 0.43], [KR, FR, 0.43]].map(([a, b, d]) => [a, b, d * k]);
}

// ---------------- how each kind of hit throws the body ----------------
// hit: { style, y (height of the hit), head, side (+1 = knocked to the attacker's left), power }
function ragImpulse(e, dx, dz, hit) {
  const r = e.rag, pw = hit.power || 1, sd = hit.side || (Math.random() < 0.5 ? -1 : 1), lx = dz * sd, lz = -dx * sd;
  // f: along the blow, s: sideways, u: up (metres per second)
  const add = (ids, f, s, u) => { for (const i of ids) { r.q[i * 3] -= (dx * f + lx * s) * pw * RAG_H; r.q[i * 3 + 1] -= u * pw * RAG_H; r.q[i * 3 + 2] -= (dz * f + lz * s) * pw * RAG_H; } };
  const ALL = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], UP = [SL, SR, HD, EL, ER], HIPS = [HL, HR], FEET = [FL, FR], KN = [KL, KR];
  const near = Math.random() < 0.5 ? [SL, EL] : [SR, ER];
  let stiff = 0.2; // seconds before the legs give out
  switch (hit.style) {
    case 'shotgun': add([SL, SR], 6.2, 0, 1.5); add([HD], hit.head ? 7.5 : 5, 0, 1.6); add(HIPS, 4, 0, 1.7); add([EL, ER, AL, AR], 3, 0, 1); add(KN, 2.2, 0, 1.4); add(FEET, 1, 0, 1.2); add(near, 0.9, 0, 0); stiff = 0.05; break; // off their feet
    case 'pistol': case 'long':
      if (hit.head) { add([HD], 5, 0.4, 0.8); add([SL, SR], 1.4, 0, 0); stiff = 0; } // lights out: head snaps, knees fold
      else if (hit.y < 0.8) { add(Math.random() < 0.5 ? [KL, FL] : [KR, FR], 4, 0, 0.4); add(UP, -0.4, 0, 0); stiff = 0; } // leg shot out from under them
      else { add(ALL, 0.6, 0, 0); add(near, 2.6, 0, 0.2); add([HD, SL, SR], 0.8, 0, 0); stiff = 0.22; } // spun by the shoulder
      break;
    case 'kick': add([SL, SR], 4.6, 0, 0.7); add(HIPS, 3.6, 0, 0.9); add([HD, EL, ER, AL, AR], 2.4, 0, 0.4); add(KN, 1.6, 0, 0.3); add(FEET, 0.4, 0, 0); stiff = 0.06; break; // boot to the chest
    case 'bat': add(ALL, 0.5, 0.7, 0); add([HD, SL, SR], 0.9, 2.6, 0.5); add(near, 0.6, 1.4, 0); stiff = 0.14; break; // follows the swing sideways
    case 'sweep': add([...KN, ...FEET], 0.6, 3.6, 0.7); add(UP, 0.2, -0.7, 0); stiff = 0; break; // feet go one way, the rest goes the other
    case 'chop': add([HD], -0.6, 0.2, -3); add([SL, SR], -0.4, 0, -1.4); stiff = 0; break; // straight down
    case 'stab': add(HIPS, 1.1, 0, 0); add([HD, SL, SR], -0.9, 0.2, 0); stiff = 0.3; break; // folds forward over the blade
    case 'thrust': add([HL, HR, SL, SR], 1.8, 0, 0.3); add([HD, AL, AR], -0.7, 0, 0); stiff = 0.22; break;
    case 'fist': add([HD], 2.4, 1.6, 0.6); add([SL, SR], 1.1, 0.5, 0); stiff = 0.24; break;
    case 'hook': add([HD], 2.2, 3.2, 0.5); add([SL, SR], 1.3, 1.6, 0.2); add(HIPS, 0.8, 0.4, 0.1); stiff = 0.18; break; // spun round by the jaw
    case 'upper': add([HD], 2, 0.4, 3); add([SL, SR], 1.9, 0.2, 2.4); add(HIPS, 1.3, 0, 1.7); add([...KN, ...FEET], 0.6, 0, 1.2); stiff = 0.05; break; // lifted off the floor
    case 'stamp': add(FEET, 0, 0, 0.5); stiff = 0; break; // already on the floor
    case 'burn': add(UP, 0.4, 0.5, 0); stiff = 0.35; break;
    default: add(ALL, 0.4, 0, 0); add(UP, 1.2, 0.3, 0); stiff = 0.2;
  }
  if (hit.heavy) { add(ALL, 2.6 * hit.heavy, 0.5 * hit.heavy, 1.3 * hit.heavy); stiff *= 0.4; } // a wound-up blow carries them off
  // the two legs never give way together, so bodies turn as they drop
  r.legT = [stiff * (0.6 + Math.random() * 0.8), stiff * (0.6 + Math.random() * 0.8)];
}

// ---------------- simulation ----------------
function ragPair(p, a, b, dmin, dmax) {
  a *= 3; b *= 3; const x = p[b] - p[a], y = p[b + 1] - p[a + 1], z = p[b + 2] - p[a + 2]; const d = Math.sqrt(x * x + y * y + z * z) || 1e-6;
  const want = d < dmin ? dmin : d > dmax ? dmax : d; if (want === d) return;
  const c = (d - want) / d * 0.5; p[a] += x * c; p[a + 1] += y * c; p[a + 2] += z * c; p[b] -= x * c; p[b + 1] -= y * c; p[b + 2] -= z * c;
}
function ragStep(F, e, fx) {
  const r = e.rag, p = r.p, q = r.q, k = r.k; r.t += RAG_H;
  let x1 = 1e9, x2 = -1e9, z1 = 1e9, z2 = -1e9, impact = 0;
  for (let i = 0; i < RAG_N; i++) {
    const j = i * 3;
    for (let a = 0; a < 3; a++) { let v = (p[j + a] - q[j + a]) * 0.995; v = a === 1 ? clamp(v, -0.1, 0.1) : clamp(v, -(r.cap || 0.1), r.cap || 0.1); q[j + a] = p[j + a]; p[j + a] += v - (a === 1 ? RAG_G * RAG_H * RAG_H : 0); if (a === 1 && i <= HD && -v > impact) impact = -v; }
    x1 = Math.min(x1, p[j]); x2 = Math.max(x2, p[j]); z1 = Math.min(z1, p[j + 2]); z2 = Math.max(z2, p[j + 2]);
  }
  r.contact.fill(0);
  queryColliders(F, x1 - 0.3, z1 - 0.3, x2 + 0.3, z2 + 0.3, _ragCols);
  const T = ragTmp(), hold = [0, 1].map((s) => clamp(1 - (r.t - r.legT[s]) / 0.28, 0, 1));
  for (let it = 0; it < 8; it++) {
    for (const L of r.links) ragPair(p, L[0], L[1], L[2], L[2]);
    for (const L of RAG_MIN) ragPair(p, L[0], L[1], L[2] * k, 1e9);
    ragPair(p, KL, KR, 0, 0.75 * k);
    // legs (and the hips' hold on the torso) still carry some weight for a moment
    for (let s = 0; s < 2; s++) if (hold[s] > 0) { ragPair(p, HL + s, FL + s, 0.86 * k * hold[s], 1e9); ragPair(p, SL + s, KL + s, 0.9 * k * hold[s], 1e9); }
    // joint limits need to know which way the chest faces
    ragFrame(r);
    const f = T.z;
    for (let s = 0; s < 2; s++) {
      const h = (HL + s) * 3, n = (KL + s) * 3, t = (FL + s) * 3;
      // hips: a thigh can't swing far behind the back
      let d = (p[n] - p[h]) * f.x + (p[n + 1] - p[h + 1]) * f.y + (p[n + 2] - p[h + 2]) * f.z + 0.14 * k;
      if (d < 0) for (let a = 0; a < 3; a++) { const g = f.getComponent(a) * d * 0.5; p[n + a] -= g; p[h + a] += g; }
      // knees only bend one way
      d = (p[n] - (p[h] + p[t]) / 2) * f.x + (p[n + 1] - (p[h + 1] + p[t + 1]) / 2) * f.y + (p[n + 2] - (p[h + 2] + p[t + 2]) / 2) * f.z;
      if (d < 0) for (let a = 0; a < 3; a++) { const g = f.getComponent(a) * d * 0.5; p[n + a] -= g; p[h + a] += g * 0.5; p[t + a] += g * 0.5; }
    }
    // arms stay outside the ribcage
    const ax = (p[0] + p[3]) / 2, ay = (p[1] + p[4]) / 2, az = (p[2] + p[5]) / 2, bx = (p[6] + p[9]) / 2 - ax, by = (p[7] + p[10]) / 2 - ay, bz = (p[8] + p[11]) / 2 - az, bb = bx * bx + by * by + bz * bz || 1;
    for (let i = EL; i <= AR; i++) {
      const j = i * 3, u = clamp(((p[j] - ax) * bx + (p[j + 1] - ay) * by + (p[j + 2] - az) * bz) / bb, 0, 1);
      const X = p[j] - ax - bx * u, Y = p[j + 1] - ay - by * u, Z = p[j + 2] - az - bz * u, D = Math.hypot(X, Y, Z) || 1e-6, m = 0.15 * k;
      if (D < m) { const c = (m - D) / D; p[j] += X * c; p[j + 1] += Y * c; p[j + 2] += Z * c; }
    }
    for (let i = 0; i < RAG_N; i++) ragCollide(F, r, i);
  }
  // friction and no bouncing where something is touching
  let mv = 0;
  for (let i = 0; i < RAG_N; i++) {
    const j = i * 3;
    if (r.contact[i]) { const fr = i <= HD ? 0.16 : 0.24; q[j] += (p[j] - q[j]) * fr; q[j + 2] += (p[j + 2] - q[j + 2]) * fr; q[j + 1] += (p[j + 1] - q[j + 1]) * 0.6; }
    mv = Math.max(mv, Math.abs(p[j] - q[j]), Math.abs(p[j + 1] - q[j + 1]), Math.abs(p[j + 2] - q[j + 2]));
  }
  if (!r.landed && (r.contact[HL] || r.contact[HR] || r.contact[SL] || r.contact[SR] || r.contact[HD])) { r.landed = true; if (fx) ragLand(e, impact / RAG_H); }
  if (r.tw && r.t > r.tw) { r.tw = 0; for (const i of [AL + (Math.random() < 0.5 ? 1 : 0), FL + (Math.random() < 0.5 ? 1 : 0)]) q[i * 3 + 1] -= 1.1 * RAG_H; }
  r.still = mv < 0.0016 ? r.still + 1 : 0;
  if ((r.still > 25 && r.landed && !r.tw) || r.t > 6) r.asleep = true;
}
function ragCollide(F, r, i) {
  const p = r.p, q = r.q, j = i * 3, rad = (RAG_RAD[i] + (i < 2 ? 0.05 * r.fat : i < 4 ? 0.02 * r.fat : 0)) * r.k;
  for (const c of _ragCols) {
    const top = c.h + rad; if (p[j + 1] >= top) continue;
    const l = p[j] - (c.x1 - rad), rr = c.x2 + rad - p[j], t = p[j + 2] - (c.z1 - rad), b = c.z2 + rad - p[j + 2];
    if (l <= 0 || rr <= 0 || t <= 0 || b <= 0) continue;
    const m = Math.min(l, rr, t, b), up = top - p[j + 1];
    if (c.h < 1.3 && c.tag !== 'wall' && c.tag !== 'door' && (up < m || q[j + 1] >= top - 0.03)) p[j + 1] = top; // comes to rest on top of furniture
    else if (m === l) p[j] = c.x1 - rad; else if (m === rr) p[j] = c.x2 + rad; else if (m === t) p[j + 2] = c.z1 - rad; else p[j + 2] = c.z2 + rad;
    r.contact[i] = 1;
  }
  const sh = shaftAt(F, q[j], q[j + 2]);
  if (sh) { // tumbling down the stairs
    const o = _ragO; o.x = p[j]; o.z = p[j + 2]; shaftKeep(F, o, rad, p[j + 1], sh); p[j] = o.x; p[j + 2] = o.z;
    const g = stairY(sh, p[j], p[j + 2], Math.max(p[j + 1], q[j + 1]) + 0.7) + rad; if (p[j + 1] < g) { p[j + 1] = g; r.contact[i] = 1; }
  } else if (p[j + 1] < rad) { p[j + 1] = rad; r.contact[i] = 1; }
  // never leave the building (balcony rails, windows)
  if (!F.roomAt(p[j], p[j + 2]) && F.roomAt(q[j], q[j + 2])) { p[j] = q[j]; p[j + 2] = q[j + 2]; }
}
function ragLand(e, speed) {
  const P = G.player, d = dist2(e.x, e.z, P.x, P.z);
  if (speed > 1) Audio.at(e.x, e.z, () => { Audio.thud(); Audio.tone(62, 0.16, 'sine', 0.5, -18); }, { y: e.ry || 0.1, gain: 1.4 });
  if (e.dead) { const i = e.rag.headshot ? HD : SL, m = floorBlood(e.rag.p[i * 3], e.rag.p[i * 3 + 2], e.pulp ? 0.75 : 1.2, e.rag.p[i * 3 + 1]); m.scale.setScalar(0.15); e.pool = m; e.poolT = 0; }
}

// chest frame -> T.x right, T.y up the spine, T.z out of the chest
function ragFrame(r) {
  const T = ragTmp(), p = r.p;
  T.y.set(p[6] + p[9] - p[0] - p[3], p[7] + p[10] - p[1] - p[4], p[8] + p[11] - p[2] - p[5]).normalize();
  T.x.set(p[9] - p[6] + p[3] - p[0], p[10] - p[7] + p[4] - p[1], p[11] - p[8] + p[5] - p[2]);
  T.x.addScaledVector(T.y, -T.x.dot(T.y)).normalize(); T.z.crossVectors(T.x, T.y);
}
// Pose the real model from the points.
function ragApply(e) {
  const r = e.rag, p = r.p, P = e.parts, T = ragTmp(), O = e.mesh.position, k = r.k;
  e.mesh.rotation.set(0, 0, 0); e.body.position.set(0, 0, 0); e.body.rotation.set(0, 0, 0);
  ragFrame(r); T.m.makeBasis(T.x, T.y, T.z); T.qT.setFromRotationMatrix(T.m);
  P.torso.position.set(((p[0] + p[3]) / 2 - O.x) / k, ((p[1] + p[4]) / 2 - O.y) / k, ((p[2] + p[5]) / 2 - O.z) / k);
  P.torso.quaternion.copy(T.qT);
  const up = T.y.clone(), inv = T.qT.clone().invert();
  const seg = (a, b) => T.b.set(p[b * 3] - p[a * 3], p[b * 3 + 1] - p[a * 3 + 1], p[b * 3 + 2] - p[a * 3 + 2]).normalize();
  // head
  T.a.set(0, 0.61, 0.004).applyQuaternion(T.qT).add(P.torso.position); // neck, in body space
  T.b.set((p[12] - O.x) / k, (p[13] - O.y) / k, (p[14] - O.z) / k).sub(T.a).normalize();
  T.q.setFromUnitVectors(up, T.b).multiply(T.qT); P.head.quaternion.copy(inv).multiply(T.q);
  for (let s = 0; s < 2; s++) {
    const sx = s ? 1 : -1;
    // leg: thigh swings from the hip, shin from the thigh
    const leg = s ? P.legR : P.legL, knee = s ? P.kneeR : P.kneeL;
    leg.position.set(sx * r.hx, 0, 0).applyQuaternion(T.qT).add(P.torso.position);
    T.a.copy(up).negate(); T.q.setFromUnitVectors(T.a, seg(HL + s, KL + s)).multiply(T.qT); leg.quaternion.copy(T.q);
    T.a.copy(T.b); T.q2.setFromUnitVectors(T.a, seg(KL + s, FL + s)).multiply(T.q); knee.quaternion.copy(T.q.invert()).multiply(T.q2);
    // arm: the model has a small fixed outward splay between shoulder and upper arm
    const arm = s ? P.armR : P.armL, el = s ? P.elbowR : P.elbowL;
    T.qS.copy(el.parent.quaternion);
    T.a.set(0, -1, 0).applyQuaternion(T.qS).applyQuaternion(T.qT); T.q.setFromUnitVectors(T.a, seg(SL + s, EL + s)).multiply(T.qT);
    arm.quaternion.copy(inv).multiply(T.q); T.q.multiply(T.qS); // now the upper arm itself
    T.a.copy(T.b); T.q2.setFromUnitVectors(T.a, seg(EL + s, AL + s)).multiply(T.q); el.quaternion.copy(T.q.invert()).multiply(T.q2);
  }
  // looting follows the body to wherever it ended up
  e.x = (p[0] + p[3] + p[6] + p[9]) / 4; e.z = (p[2] + p[5] + p[8] + p[11]) / 4; e.ry = (p[1] + p[4] + p[7] + p[10]) / 4;
}
function ragUpdate(F, e, dt) {
  if (e.pool) { e.poolT += dt; const k = Math.min(1, e.poolT / 2.5); e.pool.scale.setScalar(0.15 + 0.85 * (1 - (1 - k) * (1 - k))); if (k >= 1) e.pool = null; }
  const r = e.rag; if (!r || r.asleep) return;
  r.acc = Math.min(r.acc + dt, 0.06);
  while (r.acc >= RAG_H && !r.asleep) { r.acc -= RAG_H; ragStep(F, e, true); }
  ragApply(e);
}
function ragSettle(F, e) { const r = e.rag; r.tw = 0; for (let i = 0; i < 540 && !r.asleep; i++) ragStep(F, e, false); r.asleep = true; ragApply(e); } // finish instantly, unseen
// saved poses, so bodies are still where they fell when you come back to a floor
function ragSave(F, e) { if (!e.rag) return undefined; if (!e.rag.asleep) ragSettle(F, e); return Array.from(e.rag.p, (v) => Math.round(v * 1000) / 1000); }
function ragRestore(F, e) {
  if (e.pose && e.pose.length === RAG_N * 3) { const r = e.rag = ragBase(e); r.p.set(e.pose); r.q.set(e.pose); r.asleep = true; ragApply(e); return; }
  const a = Math.random() * 6.28; ragStart(F, e, Math.sin(a), Math.cos(a), {}); ragSettle(F, e);
}
