'use strict';
// ============================================================
//  STAIRS: two real, continuous stairwells.
//  Every floor builds the whole shaft around itself (a couple of storeys up and down), so what you see over the
//  railing is really there. The next floor is put together in small slices while you walk toward the stairs, and takes
//  over when you cross the half-landing, where both floors look exactly the same. Whoever is on the stairs comes along.
//  Local axes: v runs in from the door, u across it. One side climbs away from the door, the other climbs back.
// ============================================================
const SH = 3.2, ST_N = 8; // storey height inside the shaft; steps per flight

function shaftSetup(F, k) {
  const s = F.stairs[k], m = s.map, r = s.rect, W = m.W;
  const arr = FLOORS.filter((f) => k !== 'SE' || f !== MZ), i = arr.indexOf(F.num);
  Object.assign(s, { W, arr, i, lo: -i, hi: arr.length - 1 - i, sg: s.du < W / 2 ? 1 : -1, V1: 1.1, V2: 3.05, Dp: 4 });
  if (m.D > 5) { s.V1 = 1.5; s.V2 = 3.8; s.Dp = 5.2; }
  s.inv = k === 'NW' ? (x, z) => [r[3] - z, x - r[0]] : (x, z) => [r[2] - x, r[3] - z];
  s.num = (l) => arr[i + l];
  // levels whose way DOWN is shut: barricades, and the flooded basement
  s.shut = (l) => l >= s.lo && l <= s.hi && stairBlocked(arr[i + l], k);
  s.shutUp = (l) => l >= s.lo && l <= s.hi && upBlocked(arr[i + l], k); // and the way UP, once somebody has moved a barricade across
  s.arrive = m.f(s.du, 0.6); s.look = m.f(s.du, -2);
  return s;
}
function shaftAt(F, x, z) { for (const k in F.stairs) { const s = F.stairs[k], r = s.rect; if (!s.inv || x < r[0] || x > r[2] || z < r[1] || z > r[3]) continue; return s; } return null; }
function upSide(s, u) { return (u - s.W / 2) * s.sg > 0; }
function sideU(s, up) { return s.W / 2 + (up ? 1 : -1) * s.sg * s.W / 4; }
// the stair surface at (x, z) that is at or below y (above = true: the next one over your head, or null)
function stairY(s, x, z, y, above) {
  const [u, v] = s.inv(x, z); let base = 0, hi = s.hi;
  if (v >= s.V1) { hi--; const t = Math.min(1, (v - s.V1) / (s.V2 - s.V1)) * SH / 2; base = upSide(s, u) || v >= s.V2 ? t : SH - t; }
  let n = Math.floor((y - base) / SH + 1e-6); if (above) return n + 1 > hi ? null : base + (n + 1) * SH;
  n = Math.min(n, hi); return n < s.lo ? s.lo * SH : base + n * SH;
}
// Keep someone inside the shaft when they are above or below this floor, and out of whatever is piled on the stairs.
function shaftKeep(F, o, rad, y, s) {
  s = s || shaftAt(F, o.x, o.z); if (!s) return;
  let [u, v] = s.inv(o.x, o.z); const u0 = u, v0 = v;
  if (Math.abs(y) > 0.9) { u = clamp(u, 0.08 + rad, s.W - 0.08 - rad); v = clamp(v, 0.08 + rad, s.Dp - 0.08 - rad); }
  const t = clamp((v - s.V1) / (s.V2 - s.V1), 0, 1) * SH / 2, up = upSide(s, u);
  if (!up && v > s.V1 - rad && v < s.V1 + 1.05 + rad && s.shut(Math.round((y + t) / SH))) v = v < s.V1 + 0.5 ? s.V1 - rad : s.V1 + 1.05 + rad;
  if (up && v > s.V1 - rad && v < s.V1 + 1.05 + rad && s.shutUp(Math.round((y - t) / SH))) v = v < s.V1 + 0.5 ? s.V1 - rad : s.V1 + 1.05 + rad;
  if (up && v > s.V1 - rad && v < s.V1 + 0.6 && Math.round(y / SH) === s.hi && y > s.hi * SH - 0.4) v = s.V1 - rad; // top floor: guard rail over the drop
  if (u !== u0 || v !== v0) [o.x, o.z] = s.map.f(u, v);
}
function onFlight(F, x, z) { const s = shaftAt(F, x, z); if (!s) return false; const v = s.inv(x, z)[1]; return v > s.V1 && v < s.V2; } // steps slow everybody down a little
// ---------------- who can reach / see whom ----------------
function sameLevel(a, b) { return Math.abs((a.y || 0) - (b.y || 0)) < 1.3; }
function canSee(F, a, b) { const d = Math.abs((a.y || 0) - (b.y || 0)); if (d < 1.3) return true; const s = shaftAt(F, a.x, a.z); return !!s && s === shaftAt(F, b.x, b.z) && d < 3.5; }
// which way to walk when stairs are involved, or null when they are not
function stairDir(F, e, t) {
  const s = shaftAt(F, e.x, e.z), ts = shaftAt(F, t.x, t.z); if (!s && !ts) return null;
  const go = (u, v, S) => { const p = (S || s).map.f(u, v), dx = p[0] - e.x, dz = p[1] - e.z, l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l]; };
  if (s !== ts && Math.abs(e.y || 0) < 0.3 && (!s || s.inv(e.x, e.z)[1] < s.V1)) { // on this floor: only the door matters
    if (!ts) return null; const [, tv] = ts.inv(t.x, t.z); if (Math.abs(t.y || 0) < 0.4 && tv < ts.V1) return null;
    return flowDir(F, e.x, e.z) || go(ts.du, 0.6, ts);
  }
  if (!s) return null;
  const ey = e.y || 0, dy = (s === ts ? t.y || 0 : 0) - ey, [u, v] = s.inv(e.x, e.z);
  if (Math.abs(dy) < 0.35) { if (s === ts || v < s.V1) return null; }
  const up = dy > 0;
  if (v < s.V1) { const c = sideU(s, up); return Math.abs(u - c) > 0.35 ? go(c, Math.min(v, s.V1 - 0.4)) : go(c, s.V1 + 1); }
  if (v >= s.V2) { const c = sideU(s, !up); return Math.abs(u - c) > 0.35 ? go(c, s.V2 + 0.45) : go(c, s.V2 - 1); }
  const side = upSide(s, u); return go(sideU(s, side), v + (side === up ? 1 : -1));
}
// where the floor's shared path map should lead: to you, or to the door of the stairwell you went into
function flowGoal(F, P) { const s = shaftAt(F, P.x, P.z); if (!s) return [P.x, P.z]; return Math.abs(P.y) < 0.4 && s.inv(P.x, P.z)[1] < s.V1 ? [P.x, P.z] : s.arrive; }
// a shot fired inside the shaft: hits treads, undersides and the shaft walls. exit: it left through this floor's doorway
function stairRay(s, ox, oy, oz, dx, dy, dz, maxT) {
  let y0 = oy, fl = stairY(s, ox, oz, oy + 0.05), ce = stairY(s, ox, oz, oy + 0.05, true);
  for (let t = 0.06; t < maxT; t += 0.06) {
    const x = ox + dx * t, y = oy + dy * t, z = oz + dz * t, [u, v] = s.inv(x, z);
    if (v < 0.08 && Math.abs(u - s.du) < 0.55 && y > 0 && y < 2.15) return { exit: true, t };
    if (u < 0.08 || u > s.W - 0.08 || v < 0.08 || v > s.Dp - 0.08) { const n = u < 0.08 ? [1, 0] : u > s.W - 0.08 ? [-1, 0] : v < 0.08 ? [0, 1] : [0, -1], a = s.map.f(0, 0), b = s.map.f(n[0], n[1]); return { t, nx: b[0] - a[0], ny: 0, nz: b[1] - a[1] }; }
    const f = stairY(s, x, z, y + 0.12), c = stairY(s, x, z, y + 0.12, true);
    if (y < f + 0.02 || (dy < 0 && fl - f > SH / 2 && v < s.V2 && y0 > fl - 0.2 && y < fl)) return { t, nx: 0, ny: 1, nz: 0 };
    if (c !== null && y > c - 0.25) return { t, nx: 0, ny: -1, nz: 0 };
    y0 = y; fl = f; ce = c;
  }
  return null;
}

// ============================================================
//  BUILDING THE SHAFT
// ============================================================
function buildStair(F, k) {
  const s = shaftSetup(F, k), m = s.map, { W, V1, V2, Dp, du, sg } = s, o0 = m.f(0, 0), WI = WT + 0.004;
  const wall = F.pb.sub('wall'), conc = F.pb.sub('concrete'), prop = F.pb.sub('prop'), rng = new RNG(hashStr('stair' + k));
  // boxes in local coordinates; textures are pinned to the building, not the floor, so nothing shifts at the hand-over
  const box = (B, u1, v1, y1, u2, v2, y2, col) => {
    const a = m.f(u1, v1), b = m.f(u2, v2), n0 = B.v; B.box(Math.min(a[0], b[0]), y1, Math.min(a[1], b[1]), Math.max(a[0], b[0]), y2, Math.max(a[1], b[1]), col, 0.5, false);
    for (let q = n0; q < B.v; q++) { const x = (B.p[q * 3] - o0[0]) * 0.5, y = (B.p[q * 3 + 1] + s.i * SH) * 0.5, z = (B.p[q * 3 + 2] - o0[1]) * 0.5; const ny = B.n[q * 3 + 1], nx = B.n[q * 3]; B.uv[q * 2] = ny ? x : nx ? z : x; B.uv[q * 2 + 1] = ny ? z : y; }
  };
  const bar = (u, v1, y1, v2, y2, w, h, col) => { // a sloped rail along v
    const P = (du_, v, y) => { const p = m.f(u + du_, v); return [p[0], y, p[1]]; }, A = [P(-w, v1, y1 - h), P(w, v1, y1 - h), P(w, v1, y1 + h), P(-w, v1, y1 + h)], B = [P(-w, v2, y2 - h), P(w, v2, y2 - h), P(w, v2, y2 + h), P(-w, v2, y2 + h)];
    const cx = (A[0][0] + B[2][0]) / 2, cy = (A[0][1] + B[2][1]) / 2, cz = (A[0][2] + B[2][2]) / 2, uv = [[0, 0], [0, 1], [1, 1], [1, 0]];
    for (let q = 0; q < 4; q++) { const r = (q + 1) % 4; let f = [A[q], A[r], B[r], B[q]]; const e1 = [f[1][0] - f[0][0], f[1][1] - f[0][1], f[1][2] - f[0][2]], e2 = [f[2][0] - f[0][0], f[2][1] - f[0][1], f[2][2] - f[0][2]];
      let n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]; const l = Math.hypot(...n) || 1; n = n.map((c) => c / l);
      if (n[0] * (f[0][0] - cx) + n[1] * (f[0][1] - cy) + n[2] * (f[0][2] - cz) < 0) { f = [f[3], f[2], f[1], f[0]]; n = n.map((c) => -c); }
      prop.quad(f[0], f[1], f[2], f[3], n[0], n[1], n[2], col, uv); }
  };
  const RED = 0xa82a24, U1 = sg > 0 ? W / 2 + 0.11 : WI, U2 = sg > 0 ? W - WI : W / 2 - 0.11, D1 = sg > 0 ? WI : W / 2 + 0.11, D2 = sg > 0 ? W / 2 - 0.11 : W - WI;
  const A = Math.max(s.lo, -2), Z = Math.min(s.hi, 2), tr = (V2 - V1) / ST_N, rs = SH / 2 / ST_N;
  for (let l = A; l <= Z; l++) {
    const y = l * SH, f = s.num(l);
    box(conc, 0, 0, y - 0.2, W, V1, y, 0x74746e); // landing
    box(prop, W / 2 - 0.11, V1 - 0.05, y + 0.001, W / 2 + 0.11, V1, y + 0.012, 0x3a3a38);
    if (l < s.hi) { // up to the half-landing, and back over your head to the next floor
      box(conc, 0, V2, y + SH / 2 - 0.2, W, Dp, y + SH / 2, 0x74746e);
      for (let q = 0; q < ST_N; q++) {
        const v1 = V1 + q * tr, v2 = v1 + tr, ya = y + (q + 0.5) * rs, yb = y + SH - (q + 0.5) * rs, c = q % 2 ? 0x86867e : 0x7e7e77;
        box(conc, U1, v1, ya - 0.3, U2, v2, ya, c); box(prop, U1, v1 - 0.012, ya - 0.035, U2, v1 + 0.035, ya + 0.004, 0x35342f);
        box(conc, D1, v1, yb - 0.3, D2, v2, yb, c); box(prop, D1, v2 - 0.035, yb - 0.035, D2, v2 + 0.012, yb + 0.004, 0x35342f);
      }
      for (const [u, ya, yb] of [[W / 2 + sg * 0.13, y, y + SH / 2], [W / 2 - sg * 0.13, y + SH, y + SH / 2]]) {
        bar(u, V1, ya + 0.98, V2, yb + 0.98, 0.024, 0.024, RED); bar(u, V1, ya + 0.52, V2, yb + 0.52, 0.012, 0.012, RED);
        for (let q = 0; q <= 4; q++) { const v = lerp(V1 + 0.02, V2 - 0.02, q / 4), g = lerp(ya, yb, q / 4); box(prop, u - 0.016, v - 0.016, g - 0.12, u + 0.016, v + 0.016, g + 0.98, RED); }
      }
      // the wall-side handrails
      bar(sg > 0 ? W - WI - 0.06 : WI + 0.06, V1, y + 0.9, V2, y + SH / 2 + 0.9, 0.02, 0.02, 0x55585a); bar(sg > 0 ? WI + 0.06 : W - WI - 0.06, V1, y + SH + 0.9, V2, y + SH / 2 + 0.9, 0.02, 0.02, 0x55585a);
      // caged lamp and arrows on the half-landing
      const ly = y + SH / 2, a = m.f(W / 2 - 0.28, Dp - 0.13), b = m.f(W / 2 + 0.28, Dp - 0.08), p = m.f(W / 2, Dp - 0.085), n = m.f(W / 2, Dp - 1);
      F.gb.box(Math.min(a[0], b[0]), ly + 2.05, Math.min(a[1], b[1]), Math.max(a[0], b[0]), ly + 2.15, Math.max(a[1], b[1]), 0xffd9a0); box(prop, W / 2 - 0.32, Dp - 0.14, ly + 2.16, W / 2 + 0.32, Dp - 0.07, ly + 2.19, 0x2c2e30);
      if (Math.abs(l + 0.5) < 2) F.signs.push({ text: (sg > 0 ? '↑ ' + flLabel(s.num(l + 1)) + '      ' + flLabel(f) + ' ↓' : flLabel(f) + ' ↓      ↑ ' + flLabel(s.num(l + 1))), x: p[0], z: p[1], y: ly + 1.7, w: 1.1, h: 0.28, face: [n[0] - p[0], n[1] - p[1]], bg: '#3a3c3a', fg: '#e8e4d0' });
    } else { // the top: a guard rail over the open side, and a ceiling
      for (const h of [0.5, 0.98]) box(prop, U1, V1 - 0.05, y + h - 0.024, U2, V1, y + h + 0.024, RED);
      for (let q = 0; q <= 5; q++) { const u = lerp(U1 + 0.03, U2 - 0.03, q / 5); box(prop, u - 0.016, V1 - 0.04, y, u + 0.016, V1 - 0.01, y + 0.98, RED); }
      box(conc, 0, 0, y + 2.8, W, Dp, y + 3, 0xa8a49a);
    }
    if (l === s.lo) { // street level: the way on down is under water
      box(prop, D1, V1, y - 0.9, D2, Dp, y - 0.55, 0x101a18); for (let q = 0; q < 3; q++) box(conc, D1, V1 + q * tr, y - (q + 1) * rs - 0.5, D2, V1 + (q + 1) * tr, y - (q + 0.5) * rs, 0x55605a);
      box(conc, U1, V1, y - 0.1, U2, Dp, y, 0x5a5a55); box(conc, W / 2 - 0.12, V1, y - 0.9, W / 2 + 0.12, Dp, y + 0.02, 0x6a6a64);
      for (const h of [0.5, 0.95]) bar(0, V1, y, V1, y, 0, 0, RED), box(prop, D1, V1 - 0.03, y + h - 0.012, D2, V1 - 0.006, y + h + 0.012, 0xd8b020);
    }
    // floor number beside the door
    const p = m.f(du + 0.98, WI + 0.012), n = m.f(du + 0.98, 1); if (Math.abs(l) < 2) F.signs.push({ text: f === MZ ? 'MEZZANINE' : 'FLOOR ' + flLabel(f), x: p[0], z: p[1], y: y + 1.75, w: 0.8, h: 0.26, face: [n[0] - p[0], n[1] - p[1]], bg: '#aa2222', fg: '#ffffff' });
    // the door wall, with a doorway on every level
    box(wall, 0, 0, y + 2.15, W, WI, y + SH - 0.2, 0xa8a8a0); box(wall, 0, 0, y, du - 0.5, WI, y + 2.15, 0xa8a8a0); box(wall, du + 0.5, 0, y, W, WI, y + 2.15, 0xa8a8a0);
    for (const [a, b, g, h] of [[-0.61, -0.55, 0, 2.2], [0.55, 0.61, 0, 2.2], [-0.61, 0.61, 2.15, 2.21]]) box(prop, du + a, WI, y + g, du + b, WT + 0.022, y + h, 0x18191b);
    if (l) { box(prop, du - 0.6, -0.12, y, du + 0.6, -0.1, y + 2.2, 0x1c2020); }
  }
  const y1 = A * SH - (A === s.lo ? 1 : 2), y2 = Z * SH + (Z === s.hi ? 3 : SH);
  box(wall, 0, 0, y1, WI, Dp, y2, 0xa8a8a0); box(wall, W - WI, 0, y1, W, Dp, y2, 0xa8a8a0); box(wall, 0, Dp - WI, y1, W, Dp, y2, 0xa8a8a0);
  if (Dp < m.D) { const r = [m.f(0, Dp - WI), m.f(W, m.D)]; F.collider(r[0][0], r[0][1], r[1][0], r[1][1], WALL_H, 'wall'); }
  // colliders: the railing up the middle; and "no furniture here" over the flights (nobody else notices it)
  { const a = m.f(W / 2 - 0.06, V1), b = m.f(W / 2 + 0.06, V2), c = F.collider(a[0], a[1], b[0], b[1], 99, 'stairs'); c.thin = true; }
  { const a = m.f(0, V1), b = m.f(W, Dp), c = F.collider(a[0], a[1], b[0], b[1], -99, 'stairs'); c.thin = true; }
  if (F.num === 1) {
    const p = m.f((D1 + D2) / 2, V1 + 0.2);
    F.interact.push({ type: 'stairs', dir: -1, k, name: 'Basement (Flooded)', blocked: true, x: p[0], z: p[1], y: 0.5, r: 0.7 });
  }
  const p = m.f(du + 0.9, -0.06), n = m.f(du + 0.9, -1);
  F.signs.push({ text: (k === 'NW' ? 'STAIR A' : 'STAIR B') + ' · ' + flLabel(F.num), x: p[0], z: p[1], y: 2.1, w: 0.9, h: 0.24, face: [n[0] - p[0], n[1] - p[1]], bg: '#1a5a1a', fg: '#ffffff' });
  // emergency lamps, one per half-landing you can see. nb: never baked, or the light would jump between floors
  const lc = m.f(W / 2, Dp - 0.6); for (const l of [-3, -2, -1, 0, 1, 2]) if (l >= s.lo && l < s.hi) F.lights.push({ x: lc[0], z: lc[1], y: l * SH + SH / 2 + 1.9, color: 0xff6a3c, intensity: 0.8, flicker: true, em: true, nb: true });
}
// the doors one floor up and one floor down, as they were last left
function ghostDoors(F) {
  buildPiles(F);
  for (const k in F.stairs) {
    const s = F.stairs[k], d = F.doors.find((q) => q.key === 'stair' + k + F.num); if (!d) continue; s.door = d; s.ghosts = [];
    for (const l of [-1, 1]) if (l >= s.lo && l <= s.hi) { const g = d.pivot.clone(); g.position.y = l * SH; F.dyn.add(g); s.ghosts.push({ g, l, sign: d.sign }); }
  }
}

// ============================================================
//  THE NEXT FLOOR, BUILT WHILE YOU WALK
// ============================================================
const NEXT = { floors: {}, job: null, dir: -1 }; // floors: finished neighbours, by number { F, ents }
function* prepSteps(n) {
  const F = yield* floorSteps(n), st = F.state, ents = [];
  if (!st.visited) initFloorLoot(F); yield;
  const was = ENT.list, q = []; SPAWNQ = q; try { spawnFloorEntities(F); } finally { SPAWNQ = null; ENT.list = was; } yield;
  const use = (fn) => { const keep = ENT.list; ENT.list = ents; try { fn(); } finally { ENT.list = keep; } };
  for (const d of q) { use(() => spawnEnt(F, d)); yield; }
  use(() => unstickEnts(F));
  const pk = st.pickups; st.pickups = []; for (const p of pk) dropPickup(F, p.item, p.x, p.z, p.y ? p.y - 0.1 : 0); st.visited = true; yield;
  castAll(F.group, true); castAll(F.dyn); renderer.initTexture(F.lvA); yield 1; renderer.initTexture(F.lvB); yield 1;
  // hand the big meshes to the graphics card a few at a time, far below the world where nobody sees them
  const ms = F.group.children.filter((m) => m.isMesh); F.group.position.y = -900; for (const m of ms) m.visible = false; scene.add(F.group); F.warm = true;
  let load = 0;
  for (const m of ms) { m.visible = true; m.frustumCulled = false; m.userData.w = true; load += m.geometry.attributes.position ? m.geometry.attributes.position.count : 0; if (load < 30000) continue; load = 0; yield 1; for (const w of ms) if (w.userData.w) { w.visible = false; w.userData.w = false; } }
  yield 1; for (const w of ms) w.visible = false;
  // and the residents, a handful per frame
  F.dyn.position.y = -900; for (const o of F.dyn.children) o.visible = false; scene.add(F.dyn); const cull = (o, v) => o.traverse((m) => { if (m.isMesh) m.frustumCulled = v; }), ds = F.dyn.children.slice();
  for (let i = 0; i < ds.length; i += 5) { const b = ds.slice(i, i + 5); for (const o of b) { o.visible = true; cull(o, false); } yield 1; for (const o of b) { o.visible = false; cull(o, true); } }
  warmDone(F);
  return { F, ents };
}
function warmDone(F) { if (!F.warm) return; F.warm = false; scene.remove(F.group); F.group.position.y = 0; for (const m of F.group.children) if (m.isMesh) { m.visible = true; m.frustumCulled = true; } if (F.dyn.position.y) { scene.remove(F.dyn); F.dyn.position.y = 0; for (const o of F.dyn.children) o.visible = true; } }
function startJob(n) { NEXT.job = { n, it: prepSteps(n), F: null }; }
function runJob(ms) { // ms: how long it may take right now (Infinity: finish it)
  const j = NEXT.job; if (!j) return; const t = performance.now();
  for (;;) {
    const r = j.it.next(); if (r.done) { NEXT.floors[j.n] = r.value; NEXT.job = null; return; }
    if (performance.now() - t > ms || (r.value === 1 && ms !== Infinity)) return; // 1: let a frame be drawn first
  }
}
function trashFloor(F, ents) {
  warmDone(F); for (const e of ents || []) F.dyn.remove(e.mesh); // people share their shapes with the people still around scene.remove(F.group); scene.remove(F.dyn);
  for (const g of [F.group, F.dyn]) g.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); // shared shapes simply upload again when next drawn
  if (F.lvA) { F.lvA.dispose(); F.lvB.dispose(); }
}
function dropFloor(n) { const c = NEXT.floors[n]; if (!c) return; delete NEXT.floors[n]; c.F.state.ents = serializeEnts(c.ents, c.F); trashFloor(c.F, c.ents); }
function dropJob() { const j = NEXT.job; NEXT.job = null; if (j) { try { j.it.return(); } catch (e) { /* half built: nothing on screen yet */ } for (const o of scene.children.slice()) if (o.position.y === -900) scene.remove(o); } }
function dropFloors() { dropJob(); for (const n in NEXT.floors) dropFloor(n); PURSUIT.length = 0; G.stairArr = false; }
function saveNeighbours() { for (const n in NEXT.floors) { const c = NEXT.floors[n]; c.F.state.ents = serializeEnts(c.ents, c.F); } }

// ============================================================
//  WALKING BETWEEN FLOORS
// ============================================================
const PURSUIT = []; // zombies and friends still on their way to the stairs you took: { e, t, from, k, dir, hops }
function shiftEnt(e, dx, dy, dz) {
  e.x += dx; e.y = (e.y || 0) + dy; e.z += dz; for (const n of ['tx', 'wasX']) if (e[n] !== undefined) e[n] += dx; if (e.tz !== undefined) e.tz += dz;
  e.mesh.position.x += dx; e.mesh.position.y += dy; e.mesh.position.z += dz; e.climb = null; e.snd = null;
  if (e.ry !== undefined) e.ry += dy;
  if (e.rag) for (const a of [e.rag.p, e.rag.q]) for (let i = 0; i < a.length; i += 3) { a[i] += dx; a[i + 1] += dy; a[i + 2] += dz; }
}
function moveEnt(e, A, B, dx, dy, dz) { // A, B: floors
  A.dyn.remove(e.mesh); if (e.corpse) { removeCorpse(A, e); B.interact.push(e.corpse); B.state.containers[e.lootId] = A.state.containers[e.lootId]; delete A.state.containers[e.lootId]; }
  if (e.pool) e.pool = null; shiftEnt(e, dx, dy, dz); B.dyn.add(e.mesh); e._sh = shaftAt(B, e.x, e.z);
}
function shaftShift(A, B, k, dir) { const a = A.stairs[k].map.f(0, 0), b = B.stairs[k].map.f(0, 0); return [b[0] - a[0], -dir * SH, b[1] - a[1]]; }
function crossFloor(F, s, dir) {
  const P = G.player, to = s.num(dir), k = s.k; NEXT.dir = dir;
  if (NEXT.job && NEXT.job.n !== to) dropJob();
  if (!NEXT.floors[to]) { if (!NEXT.job) startJob(to); runJob(Infinity); }
  const N = NEXT.floors[to], B = N.F; delete NEXT.floors[to]; if (G.drag) dropPiece(F);
  const [dx, dy, dz] = shaftShift(F, B, k, dir), inS = (x, z) => shaftAt(F, x, z) === s;
  if (P.outlined) { setOutline(P.outlined, false); P.outlined = null; } P.focus = null; P.search = null; showProgress(null); G.lookPiece = null;
  // everyone on the stairs simply stays on the stairs
  const stay = [], ride = []; for (const e of ENT.list) (inS(e.x, e.z) ? ride : stay).push(e);
  for (const p of PURSUIT) { p.hops++; p.t += 3.5; }
  for (let i = PURSUIT.length - 1; i >= 0; i--) { const p = PURSUIT[i]; if (p.from === to) { walkedSoFar(B, p); PURSUIT.splice(i, 1); } else if (p.hops > 1) PURSUIT.splice(i, 1); }
  gatherPursuit(F, s, dir, stay);
  for (const e of ride) moveEnt(e, F, B, dx, dy, dz);
  for (const p of F.state.pickups.slice()) if (inS(p.x, p.z)) { F.dyn.remove(p.mesh); F.interact.splice(F.interact.indexOf(p), 1); F.state.pickups.splice(F.state.pickups.indexOf(p), 1); p.x += dx; p.y += dy; p.z += dz; p.mesh.position.set(p.x, p.mesh.position.y + dy, p.z); B.dyn.add(p.mesh); B.interact.push(p); B.state.pickups.push(p); }
  for (const p of ENT.projectiles) { F.dyn.remove(p.mesh); if (inS(p.x, p.z)) { p.x += dx; p.y += dy; p.z += dz; B.dyn.add(p.mesh); } else p.gone = true; } ENT.projectiles = ENT.projectiles.filter((p) => !p.gone);
  for (const f of ENT.fires) { F.dyn.remove(f.g); if (inS(f.x, f.z)) { f.x += dx; f.y = (f.y || 0) + dy; f.z += dz; f.g.position.x += dx; f.g.position.y += dy; f.g.position.z += dz; if (f.light) { f.light.position.x += dx; f.light.position.y += dy; f.light.position.z += dz; } B.dyn.add(f.g); } else { f.gone = true; if (f.light) { f.light.userData.busy = false; f.light.intensity = 0; } } } ENT.fires = ENT.fires.filter((f) => !f.gone);
  for (const p of ENT.particles) { F.dyn.remove(p.m); p.m.position.x += dx; p.m.position.y += dy; p.m.position.z += dz; if (p.fy !== undefined) p.fy += dy; B.dyn.add(p.m); }
  const mine = []; F.decals = []; for (const m of ENT.decals) { if (inS(m.position.x, m.position.z)) { F.dyn.remove(m); m.position.x += dx; m.position.y += dy; m.position.z += dz; B.dyn.add(m); mine.push(m); } else F.decals.push(m); } ENT.decals = (B.decals || []).concat(mine); B.decals = null;
  for (const g of ENT.gibs) { if (inS(g.o.position.x, g.o.position.z)) { g.o.position.x += dx; g.o.position.y += dy; g.o.position.z += dz; B.dyn.add(g.o); g.F = B; } else g.rest = true; } // the rest stay where they fell
  // swap
  scene.remove(F.group); scene.remove(F.dyn); scene.add(B.group); scene.add(B.dyn);
  NEXT.floors[F.num] = { F, ents: stay }; F.state.ents = null; ENT.list = N.ents.concat(ride);
  dropHotLight(); G.F = B; G.floor = to; useFloorLight(B); cityForFloor(to); B.moodSet = true; G.noises = []; G.flowT = 0;
  P.x += dx; P.y += dy; P.z += dz; G.camera.position.x += dx; G.camera.position.y += dy; G.camera.position.z += dz;
  for (const s2 of REAL.spots) { s2.userData.src = null; s2.intensity = 0; }
  _lightT = 0; for (const pl of G.lightPool) { pl.position.x += dx; pl.position.y += dy; pl.position.z += dz; }
  G.stairArr = true; updateHud(true);
}
// zombies already chasing you will be along shortly; a shut door makes them break it down first
function gatherPursuit(F, s, dir, list) {
  const go = [], d = s.door || F.doors.find((q) => q.key === 'stair' + s.k + F.num);
  for (const e of list) {
    if (e.dead || e.tumble) continue; const z = e.kind === 'zombie' && (e.state === 'chase' || (e.state === 'investigate' && e.alertT > 2)), pal = e.kind === 'npc' && ((e.follow && !e.stay) || e.hostile); if (!z && !pal) continue;
    const c = F.flow[Math.floor(e.z / CELL) * F.cols + Math.floor(e.x / CELL)]; if (!(c >= 0)) continue; const dist = c * CELL * 0.85; if (dist > (pal ? 40 : 26)) continue;
    go.push({ e, z, t: 0.4 + (dist + 3) / (e.speed * (z ? 1 : 1.25)), from: F.num, k: s.k, dir, hops: 0 });
  }
  const n = go.filter((p) => p.z).length; let wait = 0;
  if (n && d && !d.open && !d.broken) wait = d.hp * 0.7 / n;
  if (wait > 14) wait = Infinity; // the door holds, and they lose interest
  for (const p of go) { if (p.z) p.t += wait; if (p.t < 25) { p.bash = p.z && wait > 0; PURSUIT.push(p); } }
}
function walkedSoFar(F, p) { // you came back before they reached you: put them where they had got to
  const e = p.e; let left = Math.max(0, (p.t0 || 0) * e.speed); while (left > 0) { const f = flowDir(F, e.x, e.z); if (!f || F.flow[Math.floor(e.z / CELL) * F.cols + Math.floor(e.x / CELL)] < 6) break; e.x += f[0] * 0.2; e.z += f[1] * 0.2; left -= 0.2; } e.y = 0; if (p.z) { e.state = 'chase'; e.target = G.player; e.alertT = 8; }
}
function updatePursuit(F, dt) {
  for (let i = PURSUIT.length - 1; i >= 0; i--) {
    const p = PURSUIT[i]; p.t -= dt; p.t0 = (p.t0 || 0) + dt; if (p.t > 0) continue; PURSUIT.splice(i, 1);
    const c = NEXT.floors[p.from], s = F.stairs[p.k]; if (!s || p.e.dead) continue;
    if (c) { const q = c.ents.indexOf(p.e); if (q < 0) continue; c.ents.splice(q, 1); if (p.bash) { const d = c.F.doors.find((x) => x.key === 'stair' + p.k + p.from); if (d && !d.open) { d.broken = d.open = true; d.locked = false; d.ang = Math.PI / 2 * 0.95; saveDoor(c.F, d); Audio.at(s.arrive[0], s.arrive[1], () => Audio.doorBreak(), { y: -p.dir * SH, gain: 1.5, max: 40 }); } } c.F.dyn.remove(p.e.mesh); }
    const at = s.map.f(s.du + (Math.random() - 0.5) * 0.4, 0.6), e = p.e; e.x = at[0]; e.z = at[1]; e.y = -p.dir * SH; e.climb = null; e.snd = null; e._sh = s; F.dyn.add(e.mesh); ENT.list.push(e);
    if (p.z) { e.state = 'chase'; e.target = G.player; e.alertT = 12; growl(e, 'alert', 1); } else if (e.follow) e.stuckT = 0;
  }
}
// every frame, after you have moved
function updateStairs(F, dt) {
  updatePiles(F, dt); const P = G.player; if (P.fall || P.vault || G.ending) return;
  const s = shaftAt(F, P.x, P.z);
  if (s && Math.abs(P.y) > 1.2) {
    const side = (s.inv(P.x, P.z)[0] - s.W / 2) * s.sg; // hand over a little past the middle, so standing on the line doesn't flicker
    if (P.y < 0 && side > 0.12 && s.lo < 0) { crossFloor(F, s, -1); return; }
    if (P.y > 0 && side < -0.12 && s.hi > 0) { crossFloor(F, s, 1); return; }
  }
  if (G.stairArr && s && Math.abs(P.y) < 0.2 && s.inv(P.x, P.z)[1] < s.V1 || G.stairArr && !s) { G.stairArr = false; const f = F.num, again = (G.seenFloors = G.seenFloors || new Set()).has(f); G.seenFloors.add(f); floorArrival(f, again); snapshotFloor(); }
  updatePursuit(F, dt);
  // which floors are worth having ready?
  const want = []; let hurry = false;
  for (const k in F.stairs) {
    const q = F.stairs[k], d = q === s ? 0 : dist2(P.x, P.z, q.arrive[0], q.arrive[1]); if (d < 3) hurry = true;
    if (d < 14 && q.lo < 0 && !q.shut(0) && !q.shutUp(-1)) want.push(q.num(-1)); if (d < (NEXT.dir > 0 ? 12 : 5) && q.hi > 0 && !q.shut(1) && !q.shutUp(0)) want.push(q.num(1));
    // the neighbours' own stragglers in this stairwell are really there, and can hear you
    for (const l of [-1, 1]) { const n = q.num(l), c = n !== undefined && NEXT.floors[n]; if (!c || c.met && c.met[k]) continue; (c.met = c.met || {})[k] = true; const [dx, dy, dz] = shaftShift(c.F, F, k, -l); for (const e of c.ents.slice()) if (shaftAt(c.F, e.x, e.z) === c.F.stairs[k]) { c.ents.splice(c.ents.indexOf(e), 1); moveEnt(e, c.F, F, dx, dy, dz); ENT.list.push(e); } }
    if (q.ghosts) for (const g of q.ghosts) { const n = q.num(g.l), t = G.floorStates[n] && G.floorStates[n].doors['stair' + k + n]; g.g.rotation.y = (t && t.open ? Math.PI / 2 * 0.95 : 0) * g.sign; }
  }
  want.sort((a, b) => (b - a) * NEXT.dir);
  const at = FLOORS.indexOf(F.num); for (const n in NEXT.floors) if (Math.abs(FLOORS.indexOf(+n) - at) > 1) dropFloor(n);
  if (!NEXT.job) { const n = want.find((f) => !NEXT.floors[f]); if (n !== undefined) startJob(n); }
  if (NEXT.job) runJob(hurry ? 7 : 4);
}
