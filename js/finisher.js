'use strict';
// ============================================================
//  FINISHER: you won the grapple. Chuck drags it down by the head and stamps the skull flat.
//  Runs inside the grapple (same camera, same two bodies). The body lies face down with its head at his boots.
// ============================================================
const FIN = { down: 0.42, hit1: 1.0, hit2: 1.78, end: 2.55 }; // seconds: on the floor, the skull cracks, the skull goes, back in control

// how much open floor there is that way, counting low furniture too
const _finCols = [];
function floorAhead(F, x, z, dx, dz, max) {
  queryColliders(F, Math.min(x, x + dx * max), Math.min(z, z + dz * max), Math.max(x, x + dx * max), Math.max(z, z + dz * max), _finCols); let t = 1;
  for (const c of _finCols) if (c.h > 0.12) t = Math.min(t, segBox(c, x, z, dx * max, dz * max));
  return t * max;
}
const bodyRoom = (F, x, z, a, max) => Math.min(...[0, 0.24, -0.24].map((o) => floorAhead(F, x + Math.cos(a) * o, z - Math.sin(a) * o, Math.sin(a), Math.cos(a), max))); // the width of a body, not a line
function startFinisher(F) {
  const g = G.grapple, e = g.e, P = G.player, k = e.mesh.scale.y * e.body.scale.y; let best = null;
  g.len = 1.62 * k; // feet to the middle of the head
  for (const o of [0, 0.3, -0.3, 0.6, -0.6, 0.9, -0.9, 1.25, -1.25, 1.6, -1.6, 2, -2]) { const a = g.a + o, r = bodyRoom(F, P.x, P.z, a, g.len + 0.5), s = Math.min(r, g.len + 0.45) - Math.abs(o) * 0.15; if (!best || s > best.s) best = { s, a, r }; }
  // not enough floor for a whole body: Chuck drags it back a step, and whatever still doesn't fit folds at the knees
  const sx = Math.sin(best.a), sz = Math.cos(best.a), short = Math.max(0, g.len + 0.5 - best.r), back = Math.min(short, Math.max(0, floorAhead(F, P.x, P.z, -sx, -sz, 1.3) - 0.36));
  g.fin = { t: 0, a0: g.a, a1: best.a, back, sx, sz, knee: clamp((short - back) / 0.4, 0, 1) * 1.5, n: 0 };
  // cut to whichever side shows the floor
  const hx = P.x + sx * (0.42 - back), hz = P.z + sz * (0.42 - back); let cam = null;
  for (const s of [1, -1]) for (const o of [1.35, 1.0, 1.7, 0.7, 2.1, 2.5]) { const c = best.a + s * o, x = Math.sin(c), z = Math.cos(c), room = roomAhead(F, hx, hz, x, z, 2.5), k = Math.min(room, 2.2) + 0.5 * Math.min(floorAhead(F, hx, hz, x, z, 1.4), 1.4) - Math.abs(o - 1.35) * 0.3 + (s === g.cam.s ? 0.15 : 0); if (!cam || k > cam.k) cam = { k, c, s, r: clamp(room - 0.28, 0.7, 1.95) }; }
  g.cam = cam; g.cx = hx; g.cz = hz;
  e.vy = 0; e.flinch = null; e.moving = false; P.shake = 0.35; Audio.on(e, () => Audio.impact(1), { gain: 1.2 }); growl(e, 'hurt', 1.2); document.body.classList.remove('grapple'); document.body.classList.add('grapple-fin');
}
function updateFinisher(F, dt) {
  const g = G.grapple, f = g.fin, e = g.e, P = G.player; const b0 = Math.min(1, f.t / FIN.down); f.t += dt; const t = f.t, b1 = Math.min(1, t / FIN.down); if (f.back && b1 > b0) moveCircle(F, P, -f.sx * f.back * (b1 - b0), -f.sz * f.back * (b1 - b0), 0.28, 0); const hx = P.x + Math.sin(f.a1) * 0.42, hz = P.z + Math.cos(f.a1) * 0.42;
  if (f.n === 0 && t >= FIN.down) { f.n = 1; P.shake = 0.5; Audio.at(hx, hz, () => { Audio.thud(); Audio.impact(1.2); }, { y: 0.1, gain: 1.4 }); bloodBurst(hx, 0.12, hz, 6); makeNoise(P.x, P.z, 8); }
  if (f.n === 1 && t >= FIN.hit1) { f.n = 2; P.shake = 0.7; hitStop(0.05); f.sq = 1; Audio.at(hx, hz, () => { Audio.impact(1.4); Audio.crunch(); }, { y: 0.1, gain: 1.6 }); bloodBurst(hx, 0.12, hz, 16); floorBlood(hx, hz, 0.34); growl(e, 'hurt', 1); }
  if (f.n === 2 && t >= FIN.hit2) {
    f.n = 3; P.shake = 1; hitStop(0.09); Audio.at(hx, hz, () => { Audio.impact(1.8); Audio.crunch(); Audio.squish(); Audio.squish(); }, { y: 0.1, gain: 1.8 });
    killEnt(F, e, Math.sin(f.a1), Math.cos(f.a1), P, { style: 'stamp', head: true, y: 0.1, from: P }); e.rag.legT = [-1, -1]; e.rag.cap = 0.008; /* already lying there: walls may nudge it, not throw it */ e.rag.tw = 0.35; pulpHead(F, e, hx, hz, true);
  }
  if (t >= FIN.end) { P.yaw = f.a1 + Math.PI; P.pitch = -0.75; endGrapple(); }
}

// ---------------- what is left of it ----------------
let _bitGeo = null, _bitMat = null;
function pulpHead(F, e, x, z, fresh) { // also called for bodies that were already like this when you come back to a floor
  e.pulp = true; e.parts.head.visible = false; const rnd = Math.random, a0 = rnd() * 6.28;
  if (!_bitGeo) { _bitGeo = new THREE.IcosahedronGeometry(1, 0); _bitMat = new THREE.MeshLambertMaterial({ color: 0xffffff }); }
  const stump = new THREE.Mesh(_bitGeo, new THREE.MeshLambertMaterial({ color: 0x4a0606 })); stump.scale.set(0.058, 0.03, 0.058); stump.position.set(0, 0.682, 0); e.parts.torso.add(stump);
  const y = Math.max(0, e.y || 0), add = (m) => { F.dyn.add(m); ENT.decals.push(m); if (ENT.decals.length > 260) F.dyn.remove(ENT.decals.shift()); };
  const spot = (d, a, w, l, h) => { const m = new THREE.Mesh(_pasteGeo || (_pasteGeo = new THREE.CircleGeometry(1, 9)), MAT.blood); m.rotation.set(-Math.PI / 2, 0, a - Math.PI / 2, 'XYZ'); m.scale.set(l, w, 1); m.position.set(x + Math.sin(a) * d, y + h, z + Math.cos(a) * d); add(m); };
  for (let i = 0; i < 4; i++) spot(rnd() * 0.07, rnd() * 6.28, 0.13 + rnd() * 0.06, 0.15 + rnd() * 0.08, 0.016 + i * 0.001); // the thick of it
  for (let i = 0; i < 17; i++) { const d = 0.2 + rnd() * 0.42; spot(d, a0 + i / 17 * 6.28 + rnd() * 0.25, 0.008 + rnd() * 0.022, 0.03 + rnd() * 0.09, 0.02 + i * 0.0003); } // thrown outward
  // flattened lumps: meat, brain, skull
  const N = 46, m = new THREE.InstancedMesh(_bitGeo, _bitMat, N), o = new THREE.Object3D(), c = new THREE.Color();
  for (let i = 0; i < N; i++) {
    const q = i < 24 ? 0 : i < 35 ? 1 : 2, d = i < 30 ? Math.sqrt(rnd()) * 0.13 : 0.08 + rnd() * rnd() * 0.42, a = rnd() * 6.28, s = q === 2 ? 0.012 + rnd() * 0.016 : 0.014 + rnd() * 0.026;
    o.position.set(x + Math.sin(a) * d, y + 0.022, z + Math.cos(a) * d); o.rotation.set((rnd() - 0.5) * 0.5, rnd() * 6.28, (rnd() - 0.5) * 0.5); o.scale.set(s * (1 + rnd()), q === 2 ? 0.005 : s * (0.3 + rnd() * 0.3), s); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
    m.setColorAt(i, c.setHex(q === 0 ? (rnd() < 0.5 ? 0x6a0c0c : 0x430707) : q === 1 ? 0x9a5a58 : 0xb8a88c));
  }
  m.frustumCulled = false; add(m);
  if (!fresh) return;
  for (let i = 0; i < 26; i++) { const a = rnd() * 6.28, v = 1 + rnd() * 2.6; particle(x, y + 0.08, z, Math.sin(a) * v, 0.6 + rnd() * 2.2, Math.cos(a) * v, rnd() < 0.2 ? 0xa89a80 : rnd() < 0.5 ? 0x8a0a0a : 0x5a0505, 0.9 + rnd() * 0.7, 0.02 + rnd() * 0.045); }
  splatWall(F, x, y + 0.35, z, Math.sin(a0), Math.cos(a0), 1);
}
let _pasteGeo = null;

// ---------------- the two bodies ----------------
function poseFinisher(dt) {
  const g = G.grapple, f = g.fin, e = g.e, P = G.player, p = g.h.parts, z = e.parts, t = f.t, sm = (a, b) => { const u = clamp((t - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
  const d = Math.min(1, t / FIN.down), fall = d * d, yaw = f.a0 + (f.a1 - f.a0) * sm(0, FIN.down); g.a = yaw;
  // Chuck. lift: how high the knee is. Up slowly, down fast
  const st = (a, up, hit) => (t < up ? sm(a, up) : t < hit ? 1 - Math.pow((t - up) / (hit - up), 2) : 0);
  const lift = t < FIN.hit1 + 0.12 ? st(0.5, 0.86, FIN.hit1) : 1.15 * st(FIN.hit1 + 0.12, 1.64, FIN.hit2), on = t > FIN.hit1 - 0.05 ? 1 - 0.0 * t : sm(0.5, 0.86), off = sm(FIN.hit2 + 0.4, FIN.end), stand = sm(FIN.down, 0.8), drag = 1 - stand, dip = Math.sin(Math.min(1, t / 0.75) * Math.PI);
  g.h.group.position.set(P.x - Math.cos(yaw) * 0.09, P.y - 0.1 * dip, P.z + Math.sin(yaw) * 0.09); g.h.group.rotation.y = yaw; // right boot in line with the head
  p.torso.rotation.set(lerp(lerp(0.05, 0.95, fall), 0.2 - lift * 0.22 + (1 - lift) * 0.12 * on * (1 - off), stand), 0, 0.05 * lift); p.head.rotation.set(lerp(0.15, 0.42 - off * 0.2, stand), 0, 0);
  p.armL.rotation.set(lerp(-1.35, -0.25 + 0.15 * lift, stand), 0, -0.35 * stand); p.armR.rotation.set(lerp(-1.4, 0.25 - 0.5 * lift, stand), 0, 0.3 * stand); p.elbowL.rotation.x = p.elbowR.rotation.x = lerp(-0.3, -0.7, stand);
  p.legL.rotation.x = -0.45 * dip * drag + 0.05; p.kneeL.rotation.x = 0.75 * dip * drag + 0.06;
  const plant = on * (1 - off); p.legR.rotation.x = -0.45 * dip * drag - 0.62 * plant - 0.85 * lift; p.kneeR.rotation.x = 0.75 * dip * drag + 0.42 * plant + 1.05 * lift;
  if (e.dead) return; // the ragdoll has it now
  // the zombie, pivoting over its own feet as they slide out behind it
  const gap = lerp(0.6, 0.42 + g.len, fall), push = t > FIN.down ? Math.sin(Math.min(1, (t - FIN.down) / (FIN.hit1 - FIN.down)) * Math.PI) * 0.8 : 0, q = f.n >= 2 ? 1 : 0, jit = q ? Math.sin(t * 60) * 0.05 * Math.max(0, 1 - (t - FIN.hit1) * 2) : 0;
  e.x = P.x + Math.sin(yaw) * gap; e.z = P.z + Math.cos(yaw) * gap; e.rot = yaw + Math.PI; e.mesh.position.set(e.x, e.y || 0, e.z); e.mesh.rotation.y = e.rot;
  e.body.rotation.x = 1.53 * fall; e.body.position.set(0, 0.13 * fall, 0);
  z.torso.rotation.set(-0.12 * push, 0, jit); z.head.rotation.set(lerp(-0.3, -0.12 - push * 0.35, fall) * (1 - q), q ? 0.5 : 0.15, jit * 2);
  for (const [s, A, E] of [[-1, z.armL, z.elbowL], [1, z.armR, z.elbowR]]) { A.rotation.set(lerp(-1.5, 0.12, fall), 0, s * 1.05 * fall); E.rotation.x = lerp(-0.4, -0.12 - push * 0.1, fall); }
  z.legL.rotation.set(0.04, 0, -0.1 * fall); z.legR.rotation.set(0.02 + jit, 0, 0.12 * fall); z.kneeL.rotation.x = Math.max(f.knee * fall, 0.25 * (1 - fall)); z.kneeR.rotation.x = Math.max(f.knee * 0.85 * fall, push * 0.45, 0.2 * (1 - fall));
  if (q) z.head.scale.set(1.22, 1.08, 0.66); // cracked and pressed out of shape
}
