'use strict';
// ============================================================
//  GORE: what a hit takes off. Skulls burst, arms and shins come away, bellies open, and blood goes where the blow was going.
//  All of it is rolled per hit. e.gone lists what a body has lost, so it is still missing when you come back to a floor.
//  parts: head (nothing left), jaw (the top is gone), armL/armR (at the shoulder), elbowL/elbowR, kneeL/kneeR, gut
// ============================================================
const GORE = {
  head: { pistol: 0.4, rifle: 0.75, shotgun: 0.9 },      // a killing head shot
  limb: { pistol: 0.16, rifle: 0.4, shotgun: 0.13 },     // a hit on an arm, or a killing hit on a leg. Shotgun: per pellet
  gibs: 70, dots: 700,
};
const gone = (e, k) => !!e.gone && e.gone.includes(k);
const headless = (e) => !!e.pulp || gone(e, 'head') || gone(e, 'jaw');
const armGone = (e, s) => gone(e, 'arm' + s) || gone(e, 'elbow' + s);

// ---------------- where exactly it was hit ----------------
let _gRay = null;
function bodyHit(e, ox, oy, oz, dx, dy, dz) { // the part under the ray, and the point on its surface
  _gRay = _gRay || new THREE.Raycaster(); _gRay.ray.origin.set(ox, oy, oz); _gRay.ray.direction.set(dx, dy, dz); _gRay.near = 0; _gRay.far = 70; e.mesh.updateWorldMatrix(true, true);
  for (const h of _gRay.intersectObject(e.mesh, true)) {
    let o = h.object, part = null, off = false; if (o.userData.outline || o.userData.gore) continue;
    for (; o && o !== e.mesh; o = o.parent) { if (!o.visible) off = true; if (!part) for (const k in e.parts) if (e.parts[k] === o && k !== 'hand') part = k; }
    if (part && !off) return { part, p: h.point };
  }
  return null;
}

// ---------------- the roll ----------------
// returns what comes off: [{ k: part, cut: a clean cut, not a burst }]
function goreRoll(e, hit, killed) {
  const out = [], st = hit.style, r = Math.random, add = (k, cut) => { if (!out.some((q) => q.k === k)) out.push({ k, cut }); }, at = hit.at && hit.at.part, side = () => (r() < 0.5 ? 'L' : 'R');
  if (st === 'stamp' || st === 'burn' || st === 'bite' || st === 'kick' || st === 'body' || e.tumble && !killed) return out;
  const skull = () => add(!e.longHair && r() < 0.45 ? 'jaw' : 'head');
  if (st === 'pistol' || st === 'long' || st === 'shotgun') {
    const g = st === 'shotgun' ? 'shotgun' : (hit.power || 1) >= 1.2 ? 'rifle' : 'pistol', f = g === 'shotgun' ? hit.power || 1 : 1;
    if (killed && (hit.head || at === 'head')) { if (r() < GORE.head[g] * Math.sqrt(f)) skull(); }
    if (at && /^(arm|elbow)/.test(at) && r() < GORE.limb[g] * f) add(g === 'shotgun' && f > 0.9 && r() < 0.5 ? 'arm' + at.slice(-1) : r() < 0.7 ? 'elbow' + at.slice(-1) : 'arm' + at.slice(-1));
    if (killed && at && /^(leg|knee)/.test(at) && r() < (g === 'shotgun' ? 0.7 * f : GORE.limb[g])) add('knee' + at.slice(-1));
    if (killed && g !== 'shotgun' && !out.length && !hit.head && at === 'torso' && r() < (g === 'rifle' ? 0.35 : 0.16)) { if (r() < 0.4) add('gut'); else add((r() < 0.7 ? 'elbow' : 'arm') + side()); }
    if (killed && g === 'shotgun' && f > 0.75 && !out.length) { if (r() < 0.55) add('gut'); if (r() < 0.45) add((r() < 0.5 ? 'arm' : 'elbow') + side()); if (r() < 0.2) skull(); }
    return out;
  }
  const it = hit.wep, dmg = it ? it.dmg : 16, q = hit.heavy || 0, blade = !!it && ['blade', 'sword', 'hatchet', 'spear'].includes(it.model), big = it && (it.model === 'sword' || it.model === 'hatchet' || it === ITEMS.cleaver);
  if (st === 'fist' || st === 'hook' || st === 'upper') { if (killed && q > 0.6 && r() < 0.25 * q) skull(); return out; }
  if (dmg < 14) return out; // foam, brooms, umbrellas
  const k = clamp(0.1 + (dmg - 14) / 90 + 0.4 * q + (hit.head ? 0.2 : 0), 0, 0.85), low = st === 'sweep';
  if (blade && !big) { // knives open things up; they don't take them off
    if (killed && r() < k * 0.9) add('gut'); return out;
  }
  if (blade) { if (killed ? r() < k * 1.3 : r() < k * 0.45) { const a = r(); if (killed && low) add('knee' + side(), true); else if (killed && a < 0.5) { if (st === 'chop' && !e.longHair && r() < 0.6) add('jaw'); else add('head', true); } else add((a < 0.75 ? 'elbow' : 'arm') + side(), true); } return out; }
  if (killed && r() < k * 1.15) { if (low) add('knee' + side()); else skull(); }
  return out;
}

// ---------------- taking it off ----------------
const UNDER = { armL: 'elbowL', armR: 'elbowR' };
function goreOff(F, e, k, cut, dx, dz, pw) {
  if (gone(e, k) || (k === 'jaw' || k === 'head') && headless(e)) return false; const el = /^elbow/.test(k) && gone(e, 'arm' + k.slice(-1)); if (el) return false;
  const P = e.parts, v = new THREE.Vector3(), src = k === 'jaw' ? P.head : k === 'gut' ? P.torso : P[k]; if (!src) return false;
  e.mesh.updateWorldMatrix(true, true); src.localToWorld(v.set(0, k === 'head' || k === 'jaw' ? 0.13 : k === 'gut' ? 0.2 : -0.06, 0));
  const was = UNDER[k] && gone(e, UNDER[k]);
  if (k === 'gut') { gutsOut(F, v, dx, dz); }
  else if (cut) limbGib(F, src, dx, dz, pw);
  else if (k === 'head' || k === 'jaw') skullGibs(F, src, k === 'jaw', dx, dz, pw);
  else { if (!was) { const h = P[UNDER[k] || k]; limbGib(F, h, dx, dz, pw * 1.2); } meatGibs(F, v, dx, dz, 9, pw); }
  goreMark(e, k); goreSpray(F, v.x, v.y, v.z, dx, dz, k === 'head' || k === 'jaw' ? 1.5 : 1.1);
  if (k !== 'gut') (e.spurt = e.spurt || []).push({ k, t: 1.6 + Math.random() * 1.6, n: 0 });
  Audio.on(e, () => { Audio.squish(); if (!cut) { Audio.crunch(); Audio.squish(); } }, { gain: k === 'head' || k === 'jaw' ? 1.7 : 1.3 }); return true;
}
// hide the part and leave a wound. Also called for bodies that come back with a floor
const _gm = {}; const gmat = (c) => _gm[c] || (_gm[c] = plastic(c, { side: THREE.DoubleSide }));
function lump(parent, x, y, z, sx, sy, sz, c) { const m = mesh(gLump(), gmat(c), x, y, z, parent, sx, sy, sz); m.rotation.set(Math.random() * 6, Math.random() * 6, 0); m.userData.gore = true; return m; }
function gLump() { if (_geo.lump) return _geo.lump; const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.2 * Math.sin(x * 7 + y * 3) * Math.cos(z * 6 + y * 5); p.setXYZ(i, x * k, y * k, z * k); } g.computeVertexNormals(); return (_geo.lump = g); }
function goreMark(e, k) {
  const P = e.parts, R = Math.random; e.gone = e.gone || []; if (!e.gone.includes(k)) e.gone.push(k);
  const ring = (par, x, y, z, r, down) => { const flat = lump(par, x, y, z, r, r * 0.55, r, 0x5c0a0a); flat.rotation.set(0, R() * 6, 0); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28 + R(); lump(par, x + Math.sin(a) * r * 0.75, y + down * (0.01 + R() * 0.03), z + Math.cos(a) * r * 0.75, r * 0.28, r * (0.4 + R() * 0.5), r * 0.28, i % 2 ? 0x7a1010 : 0x4a0606); } };
  const bone = (par, x, y, z, r, l, down) => { const m = mesh(gCyl(1, 0.8, 1), gmat(0xd6cbb0), x, y + down * l * 0.4, z, par, r, l, r); m.rotation.x = (R() - 0.5) * 0.3; m.userData.gore = true; };
  if (k === 'head') { P.head.visible = false; ring(P.torso, 0, 0.665, 0, 0.055, 1); bone(P.torso, 0, 0.665, -0.012, 0.014, 0.06, 1); return; }
  if (k === 'jaw') { cutHead(P.head); ring(P.head, 0, 0.072, 0.0, 0.07, 1); for (let i = 0; i < 5; i++) lump(P.head, (R() - 0.5) * 0.07, 0.082 + R() * 0.014, (R() - 0.6) * 0.09, 0.02 + R() * 0.012, 0.016, 0.02, i % 2 ? 0x9a5a58 : 0x6a0c0c); return; }
  if (k === 'gut') { const t = P.torso, f = 0.09 + 0.12 * (e.fat || 0); lump(t, 0, 0.2, f, 0.085, 0.1, 0.035, 0x3a0404).rotation.set(0, 0, 0.3); for (let i = 0; i < 7; i++) { const m = mesh(_geo.gut || (_geo.gut = new THREE.TorusGeometry(0.034, 0.0125, 7, 12, 4.4)), gmat(i % 2 ? 0x9c4a48 : 0x7e2626), (R() - 0.5) * 0.09, 0.19 - i * 0.017 + R() * 0.02, f + 0.022 + R() * 0.02, t); m.rotation.set(R() * 1.2, R() * 1.2, R() * 6); m.userData.gore = true; } return; }
  const part = P[k], par = part.parent, q = part.position, s = k.startsWith('knee') ? 0.052 : k.startsWith('arm') ? 0.06 : 0.042, w = 1 + 0.35 * (e.fat || 0); part.visible = false;
  if (k.startsWith('arm')) { const sx = Math.sign(q.x); lump(par, q.x * 0.97, q.y - 0.01, q.z, s * w, s * 1.1 * w, s * w, 0x5c0a0a); for (let i = 0; i < 5; i++) lump(par, q.x + sx * (0.01 + R() * 0.03), q.y - 0.05 + R() * 0.07, q.z + (R() - 0.5) * 0.06, 0.017, 0.028, 0.017, i % 2 ? 0x7a1010 : 0x4a0606); return; }
  ring(par, q.x, q.y + 0.01, q.z, s * w, -1); bone(par, q.x, q.y + 0.01, q.z, 0.013, 0.085, -1);
}
// ---------------- cutting real heads apart ----------------
function triPick(g, test) { // the same surface, only some of its triangles
  const p = g.attributes.position, ix = g.index, out = []; for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i), b = ix.getX(i + 1), c = ix.getX(i + 2); if (test((p.getX(a) + p.getX(b) + p.getX(c)) / 3, (p.getY(a) + p.getY(b) + p.getY(c)) / 3, (p.getZ(a) + p.getZ(b) + p.getZ(c)) / 3)) out.push(a, b, c); }
  const n = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'color']) n.setAttribute(k, g.attributes[k]); n.setIndex(out); n.userData.n = out.length; return n;
}
let _shell = null; const shellMat = () => { if (!_shell) { _shell = peopleMat().clone(); _shell.onBeforeCompile = peopleMat().onBeforeCompile; _shell.side = THREE.DoubleSide; } return _shell; };
const skinOf = (head) => head.children.find((m) => m.isMesh && m.userData.baked && m.geometry.attributes.color && m.material.vertexColors);
function cutHead(head) { // everything above the mouth goes
  const m = skinOf(head); for (const c of head.children) if (c !== m) c.visible = false; if (!m) return;
  m.geometry = triPick(m.geometry, (x, y, z) => y < 0.082 + 0.012 * Math.sin(Math.atan2(x, z) * 5) + (z < -0.03 ? 0.02 : 0)); m.material = shellMat();
}
function skullGibs(F, head, jaw, dx, dz, pw) {
  const m = skinOf(head), v = new THREE.Vector3(); head.localToWorld(v.set(0, 0.14, 0));
  if (m) for (let i = 0; i < 5; i++) { // shells of the head itself, hair and all
    const a0 = i / 5 * 6.283 - 3.1416, g = triPick(m.geometry, (x, y, z) => { if (jaw && y < 0.085) return false; const a = Math.atan2(x, z) + 0.25 * Math.sin(y * 40); return a >= a0 && a < a0 + 1.2566; }); if (!g.userData.n) continue;
    const o = new THREE.Group(), q = new THREE.Mesh(g, shellMat()), am = a0 + 0.63, c = [Math.sin(am) * 0.06, 0.14, Math.cos(am) * 0.07]; q.position.set(-c[0], -c[1], -c[2]); o.add(q);
    o.position.set(...c); head.localToWorld(o.position); head.getWorldQuaternion(o.quaternion); o.scale.setScalar(head.getWorldScale(new THREE.Vector3()).x); const w = 1.1 + Math.random() * 1.6, yaw = Math.atan2(o.position.x - v.x, o.position.z - v.z);
    gib(F, o, Math.sin(yaw) * w + dx * (1.2 + Math.random() * 2.4) * pw, 1.2 + Math.random() * 2.4, Math.cos(yaw) * w + dz * (1.2 + Math.random() * 2.4) * pw, 0.035);
  }
  meatGibs(F, v, dx, dz, 14, pw, true);
}
function limbGib(F, part, dx, dz, pw) { // the limb itself, whole
  if (!part.visible) return; const c = part.clone(true), o = new THREE.Group(), l = 0.16, hd = !!skinOf(part) && part.position.y > 0.6; c.position.set(0, hd ? -0.13 : l, 0); c.rotation.set(0, 0, 0); o.add(c);
  lump(o, 0, hd ? -0.13 : l, 0, 0.04, 0.025, 0.04, 0x5c0a0a); part.localToWorld(o.position.set(0, hd ? 0.13 : -l, 0)); part.getWorldQuaternion(o.quaternion); o.scale.setScalar(part.getWorldScale(new THREE.Vector3()).y);
  gib(F, o, dx * (1 + Math.random() * 1.8) * pw + (Math.random() - 0.5) * 1.6, 1.4 + Math.random() * 1.8, dz * (1 + Math.random() * 1.8) * pw + (Math.random() - 0.5) * 1.6, hd ? 0.1 : 0.05, hd ? 0 : 1);
}
const MEAT = [0x6a0c0c, 0x7a1212, 0x430707, 0x8a2a26], BRAIN = [0x9a5a58, 0xb8a88c, 0x6a0c0c, 0x8a4442];
function meatGibs(F, v, dx, dz, n, pw, brain) {
  for (let i = 0; i < n; i++) { const s = 0.01 + Math.random() * Math.random() * 0.03, m = new THREE.Mesh(gLump(), gmat((brain ? BRAIN : MEAT)[i % 4])), a = Math.random() * 6.28, w = 0.5 + Math.random() * 1.8, u = 0.6 + Math.random() * 3.4 * pw; m.scale.set(s * 1.5, s * 0.8, s); m.position.copy(v); gib(F, m, Math.sin(a) * w + dx * u, 0.4 + Math.random() * 3, Math.cos(a) * w + dz * u, s * 0.8); }
}
function gutsOut(F, v, dx, dz) { meatGibs(F, v, dx * 0.5, dz * 0.5, 12, 0.8); }

// ---------------- pieces in the air, and where they come to rest ----------------
ENT.gibs = [];
function gib(F, o, vx, vy, vz, r, long) { o.traverse((m) => { m.userData.gore = true; }); F.dyn.add(o); ENT.gibs.push({ o, vx, vy, vz, r, long, t: 0, drip: 0, w: [(Math.random() - 0.5) * 16, (Math.random() - 0.5) * 10, (Math.random() - 0.5) * 16], F }); while (ENT.gibs.length > GORE.gibs) { const g = ENT.gibs.shift(); g.o.removeFromParent(); } }
function gibStep(F, g, dt) {
  const p = g.o.position; g.t += dt; g.vy -= 10.5 * dt; const l = Math.hypot(g.vx, g.vy, g.vz), d = l * dt;
  if (d > 1e-5) {
    const w = rayWorld(F, p.x, p.y, p.z, g.vx / l, g.vy / l, g.vz / l, d + g.r);
    if (!w.none) {
      const go = Math.max(0, w.t - g.r) / l; p.x += g.vx * go; p.y += g.vy * go; p.z += g.vz * go;
      if (w.ny > 0) { // the floor, or the top of something
        const hard = -g.vy; if (hard > 1.2 && !w.col && !shaftAt(F, p.x, p.z)) bloodDot(F, p.x, 0, p.z, 0, 1, 0, g.r * (1.2 + Math.random()), g.r * (1.6 + Math.random() * 2), Math.atan2(g.vx, g.vz));
        g.vy = hard > 1.6 ? hard * 0.22 : 0; g.vx *= 0.5; g.vz *= 0.5; for (let i = 0; i < 3; i++) g.w[i] *= 0.45; if (g.big && hard > 1.5) Audio.at(p.x, p.z, () => Audio.squish(), { y: 0.1, gain: 0.5 });
        if (Math.hypot(g.vx, g.vz) < 0.25 && !g.vy) { g.rest = true; if (g.long) { const e = new THREE.Euler().setFromQuaternion(g.o.quaternion, 'YXZ'); g.o.quaternion.setFromEuler(new THREE.Euler(Math.PI / 2, e.y, 0, 'YXZ')); } }
      } else if (w.ny < 0) g.vy = -Math.abs(g.vy) * 0.2;
      else { if (l > 2) bloodDot(F, p.x, p.y, p.z, w.nx, 0, w.nz, g.r * (1.5 + Math.random()), g.r * (2 + Math.random() * 2), 0); const n = g.vx * w.nx + g.vz * w.nz; g.vx = (g.vx - 1.3 * n * w.nx) * 0.4; g.vz = (g.vz - 1.3 * n * w.nz) * 0.4; }
    } else { p.x += g.vx * dt; p.y += g.vy * dt; p.z += g.vz * dt; }
  }
  const o = g.o; o.rotateX(g.w[0] * dt); o.rotateY(g.w[1] * dt); o.rotateZ(g.w[2] * dt);
  if (g.r > 0.03 && !g.rest) { g.drip -= dt; if (g.drip <= 0) { g.drip = 0.045; particle(p.x, p.y, p.z, g.vx * 0.2, 0, g.vz * 0.2, 0x5a0505, 0.7, 0.02 + Math.random() * 0.02); } }
  if (g.t > 6) g.rest = true;
}
const _sv = { a: null, b: null };
function updateGore(F, dt) {
  for (const g of ENT.gibs) if (!g.rest && g.F === F) gibStep(F, g, dt);
  for (const e of ENT.list) if (e.spurt && e.spurt.length) { // it pumps out, weaker each time
    const v = _sv.a || (_sv.a = new THREE.Vector3()), u = _sv.b || (_sv.b = new THREE.Vector3());
    for (const s of e.spurt) { s.t -= dt; s.n -= dt; if (s.n > 0) continue; s.n = 0.035; const beat = Math.max(0, Math.sin(s.t * 13)) * Math.min(1, s.t); if (beat < 0.15) continue; const hd = s.k === 'head' || s.k === 'jaw', par = hd ? e.parts.torso : e.parts[s.k].parent, q = hd ? null : e.parts[s.k].position;
      par.updateWorldMatrix(true, false); if (hd) { v.set(0, 0.68, 0); u.set(0, 1.4, 0); } else { v.copy(q); u.copy(q); if (s.k.startsWith('arm')) u.x += Math.sign(q.x) * 0.6; else u.y -= 0.6; } par.localToWorld(v); par.localToWorld(u); u.sub(v).normalize();
      for (let i = 0; i < 2; i++) { const w = beat * (1.6 + Math.random() * 1.4); particle(v.x, v.y, v.z, u.x * w + (Math.random() - 0.5) * 0.5, u.y * w + 0.5 * beat, u.z * w + (Math.random() - 0.5) * 0.5, Math.random() < 0.5 ? 0x8a0a0a : 0x5a0505, 1.2, 0.018 + Math.random() * 0.028); } }
    e.spurt = e.spurt.filter((s) => s.t > 0);
  }
}

// ---------------- small blood: one mesh holds hundreds of marks ----------------
let _dotO = null;
function gBlot() { if (_geo.blot) return _geo.blot; const s = new THREE.Shape(); for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283, r = 0.82 + 0.18 * Math.sin(i * 2.7) + (i % 5 === 0 ? 0.22 : 0); if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r); else s.moveTo(r, 0); } return (_geo.blot = new THREE.ShapeGeometry(s)); }
function bloodDot(F, x, y, z, nx, ny, nz, w, l, yaw) { // yaw: which way it was thrown, for marks on the floor
  let D = F.dots; if (!D) { D = F.dots = new THREE.InstancedMesh(gBlot(), MAT.blood, GORE.dots); D.count = 0; D.next = 0; D.frustumCulled = false; D.renderOrder = 1; F.dyn.add(D); }
  const o = _dotO || (_dotO = new THREE.Object3D()), lift = 0.012 + (D.next % 40) * 0.0002; o.position.set(x + nx * lift, y + ny * lift, z + nz * lift);
  if (ny) o.rotation.set(-Math.PI / 2, 0, yaw, 'XYZ'); else { o.rotation.set(0, 0, 0); o.lookAt(o.position.x + nx, o.position.y, o.position.z + nz); }
  o.scale.set(w, l, 1); o.updateMatrix(); D.setMatrixAt(D.next, o.matrix); D.next = (D.next + 1) % GORE.dots; D.count = Math.max(D.count, D.next || GORE.dots); D.instanceMatrix.needsUpdate = true;
}
// a fan of it along the blow: whatever meets a wall stays there and runs, the rest lands on the floor further on
function goreSpray(F, x, y, z, dx, dz, pw) {
  const a0 = Math.atan2(dx, dz), still = !dx && !dz, n = Math.round(13 * pw);
  for (let i = 0; i < n; i++) {
    const a = still ? Math.random() * 6.28 : a0 + (Math.random() + Math.random() - 1) * 0.85, D = (0.25 + Math.random() * 2.1) * (0.6 + 0.4 * pw), sx = Math.sin(a), sz = Math.cos(a), up = (Math.random() - 0.45) * 0.5, l = Math.hypot(1, up), w = rayWorld(F, x, y, z, sx / l, up / l, sz / l, D * l), s = 0.012 + Math.random() * Math.random() * 0.05 * pw;
    if (!w.none && w.col && !w.ny) { if (w.col.tag !== 'wall') continue; const X = x + sx * w.t / l, Y = y + up * w.t / l, Z = z + sz * w.t / l; if (Y < 0.06 || Y > WALL_H - 0.06) continue; bloodDot(F, X, Y, Z, w.nx, 0, w.nz, s, s * (1 + Math.random() * 0.8), 0); if (s > 0.03) { const r = 0.08 + Math.random() * 0.25; bloodDot(F, X, Math.max(0.05 + r * 0.5, Y - r * 0.5), Z, w.nx, 0, w.nz, s * 0.18, r * 0.5, 0); } }
    else if (!shaftAt(F, x + sx * D, z + sz * D) && F.roomAt(x + sx * D, z + sz * D)) { const f = rayWorld(F, x + sx * D, Math.max(y, 1.3), z + sz * D, 0, -1, 0, 3); if (!f.none && !f.col) bloodDot(F, x + sx * D, 0, z + sz * D, 0, 1, 0, s, s * (1.3 + D * 0.7), a); }
  }
  bloodBurst(x, y, z, Math.round(18 * pw), dx, dz);
}
// a hole in the skin, where the hit landed
function wound(e, at, blade) {
  if (!at || !e.parts[at.part].visible) return; e.wounds = e.wounds || []; if (e.wounds.length >= 9) { const w = e.wounds.shift(); w.removeFromParent(); }
  const g = e.parts[at.part], p = g.worldToLocal(at.p.clone()), s = at.part === 'head' ? 0.011 : 0.017 + Math.random() * 0.012, m = lump(g, p.x, p.y, p.z, s * (blade ? 0.6 : 1), s * (blade ? 2.6 : 1), s * 0.8, 0x4a0404); m.rotation.set(0, 0, blade ? 0.7 : 0); e.wounds.push(m);
}

// ---------------- hooks: called around every blow (see damageEnt) ----------------
function goreHit(F, e, hit, killed, dx, dz, was) {
  const pw = clamp(hit.power || 1, 0.7, 1.4) * (1 + 0.3 * (hit.heavy || 0)); for (const q of was) if (goreOff(F, e, q.k, q.cut, dx, dz, pw)) { if (dist2(e.x, e.z, G.player.x, G.player.z) < 3) G.player.shake = Math.max(G.player.shake, 0.3); }
  if (killed && !was.length && hit.style !== 'burn' && hit.style !== 'stamp') goreSpray(F, e.x, (e.y || 0) + (hit.head ? 1.6 : 1.15), e.z, dx, dz, 0.8);
}
function goreRestore(e) { const g = e.gone; e.gone = []; for (const k of g) goreMark(e, k); }
