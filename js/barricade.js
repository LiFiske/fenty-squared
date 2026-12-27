'use strict';
// ============================================================
//  BARRICADES: furniture you can drag around, doors it can block, hatchets, talking through a blocked door.
//  Also: going over a balcony railing.
//
//  A piece = { id, label, unit, x, z, b:[bx,bz] (which way its back faces), hw, hd (half width / half depth), h,
//              cols, inter, mesh, home, door (the door it blocks) }.   door.barr = the piece blocking it.
//  Saved in F.state.furn[id] = { x, z, b, door }.
// ============================================================

// zombie blows (one every 0.7 s each) a door takes; the player's kicks are 3-10 per door whatever the kind
const DOOR_HP = { apt: 65, stair: 90, room: 50, inner: 32 };
// furniture behind a door makes it take three times as much of anything: zombies, kicks, hatchet, crowbar
const BARR_TOUGH = 3, CHOPS_DOOR = 3, CHOPS_BARR = CHOPS_DOOR * BARR_TOUGH, PRIES = 3;
// speed: how fast you can drag it
const MOVABLE = {
  fridge: { label: 'fridge', speed: 1.5 }, couch: { label: 'couch', speed: 1.7 }, dresser: { label: 'dresser', speed: 1.9 },
  wardrobe: { label: 'wardrobe', speed: 1.7 }, shelf: { label: 'bookshelf', speed: 1.9 }, funko: { label: 'Funko shelf', speed: 1.9 },
  oven: { label: 'oven', speed: 1.5 }, desk: { label: 'desk', speed: 2.0 }, table: { label: 'table', speed: 2.4 }, tv: { label: 'TV stand', speed: 2.1 },
};
const BARR_PREF = ['couch', 'fridge', 'dresser', 'wardrobe', 'bookshelf', 'Funko shelf', 'oven', 'TV stand', 'desk', 'table'];

// ---------------- building pieces ----------------
// put() in level.js wraps a movable item's builder in begin/end, so its boxes land in their own mesh
function beginPiece(F) {
  F._pc = { pb: F.pb, gb: F.gb, ci: F.colliders.length, ii: F.interact.length };
  F.pb = new PropBuilder(); F.gb = new MeshBuilder();
}
function endPiece(c, def, p) {
  const F = c.F, s = F._pc, w = c.toW(p.r), x = (w[0] + w[2]) / 2, z = (w[1] + w[3]) / 2;
  const g = new THREE.Group();
  for (const m of [...F.pb.buildAll(), F.gb.build(MAT.glow)]) if (m) { m.geometry.translate(-x, 0, -z); g.add(m); }
  F.pb = s.pb; F.gb = s.gb; F._pc = null; g.position.set(x, 0, z); F.group.add(g);
  const o = c.m.f(0, 0), d = { u0: [-1, 0], u1: [1, 0], v0: [0, -1], v1: [0, 1] }[p.e], q = c.m.f(d[0], d[1]);
  const b = [Math.round(q[0] - o[0]), Math.round(q[1] - o[1])], alongZ = Math.abs(b[0]) > 0.5;
  const W = w[2] - w[0], D = w[3] - w[1];
  const cols = F.colliders.slice(s.ci).map((k) => ({ k, r: [k.x1 - x, k.z1 - z, k.x2 - x, k.z2 - z] }));
  F.pieces = F.pieces || [];
  F.pieces.push({
    id: 'f' + F.pieces.length, label: def.label, speed: def.speed, unit: c.u ? c.u.id : null, x, z, b, b0: b, a: 0, mesh: g, door: null, tw: null,
    hw: (alongZ ? D : W) / 2, hd: (alongZ ? W : D) / 2, h: Math.max(0.4, ...cols.map((k) => k.k.h)), cols,
    inter: F.interact.slice(s.ii).map((it) => ({ it, x: it.x - x, z: it.z - z })), home: { x, z, b },
  });
}
function pieceRect(p, x, z, b) { const zz = Math.abs(b[0]) > 0.5, a = zz ? p.hd : p.hw, d = zz ? p.hw : p.hd; return [x - a, z - d, x + a, z + d]; }
function curRect(p) { return pieceRect(p, p.x, p.z, p.b); }
// moves the logical piece (colliders, containers). glide > 0 lets the mesh slide there instead of jumping
function setPiece(p, x, z, b, glide, done) {
  p.x = x; p.z = z; p.b = b;
  const th = Math.atan2(b[0], b[1]) - Math.atan2(p.b0[0], p.b0[1]), c = Math.round(Math.cos(th)), s = Math.round(Math.sin(th));
  const rot = (X, Z) => [X * c + Z * s, -X * s + Z * c];
  for (const k of p.cols) {
    const u = rot(k.r[0], k.r[1]), v = rot(k.r[2], k.r[3]);
    k.k.x1 = x + Math.min(u[0], v[0]); k.k.x2 = x + Math.max(u[0], v[0]); k.k.z1 = z + Math.min(u[1], v[1]); k.k.z2 = z + Math.max(u[1], v[1]);
  }
  for (const i of p.inter) { const u = rot(i.x, i.z); i.it.x = x + u[0]; i.it.z = z + u[1]; }
  p.a = th;
  if (glide) p.tw = { x: p.mesh.position.x, z: p.mesh.position.z, a: p.mesh.rotation.y, t: 0, dur: glide, done };
  else { p.tw = null; p.mesh.position.set(x, 0, z); p.mesh.rotation.y = th; }
}
function updatePieces(F, dt) {
  for (const p of F.pieces || []) {
    if (p.tw) {
      const w = p.tw; w.t += dt; const k = clamp(w.t / w.dur, 0, 1), e = k * k * (3 - 2 * k);
      p.mesh.position.set(lerp(w.x, p.x, e), 0, lerp(w.z, p.z, e)); p.mesh.rotation.y = lerpAngle(w.a, p.a, e);
      if (k >= 1) { p.tw = null; if (w.done) w.done(); }
    }
  }
}
function savePiece(F, p) { (F.state.furn = F.state.furn || {})[p.id] = { x: p.x, z: p.z, b: p.b, door: p.door ? p.door.key : null }; }
function linkDoor(p, d) { if (p.door) p.door.barr = null; p.door = d || null; if (d) d.barr = p; }
function restorePieces(F) {
  F.pieces = F.pieces || [];
  for (const p of F.pieces) {
    const s = F.state.furn && F.state.furn[p.id]; if (!s) continue;
    setPiece(p, s.x, s.z, s.b);
    const d = s.door && F.doors.find((q) => q.key === s.door); if (d && !d.broken) linkDoor(p, d);
  }
}
function reindex(F) { buildHash(F); buildNav(F); G.flowT = 0; }

// ---------------- where things fit ----------------
const _pcCols = [];
// walls: only walls and closed doors count, not other furniture
function rectClear(F, r, piece, walls) {
  queryColliders(F, r[0], r[1], r[2], r[3], _pcCols);
  for (const c of _pcCols) {
    if (walls && c.tag === 'furn') continue;
    if (piece && piece.cols.some((k) => k.k === c)) continue;
    if (c.x1 < r[2] - 0.01 && c.x2 > r[0] + 0.01 && c.z1 < r[3] - 0.01 && c.z2 > r[1] + 0.01) return false;
  }
  for (const u of [0.02, 0.5, 0.98]) for (const v of [0.02, 0.5, 0.98]) if (!F.roomAt(lerp(r[0], r[2], u), lerp(r[1], r[3], v))) return false;
  return true;
}
// exact version of losClear for short hops: is a wall or closed door between these two points?
function segBlocked(F, x1, z1, x2, z2) {
  queryColliders(F, Math.min(x1, x2), Math.min(z1, z2), Math.max(x1, x2), Math.max(z1, z2), _pcCols);
  for (const c of _pcCols) {
    if (c.tag !== 'wall' && c.tag !== 'door') continue;
    let t0 = 0, t1 = 1;
    for (const [o, d, lo, hi] of [[x1, x2 - x1, c.x1, c.x2], [z1, z2 - z1, c.z1, c.z2]]) {
      if (Math.abs(d) < 1e-9) { if (o < lo || o > hi) t1 = -1; continue; }
      const a = (lo - o) / d, b = (hi - o) / d; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b));
    }
    if (t0 <= t1) return true;
  }
  return false;
}
function inWall(F, x, z, rad) { queryColliders(F, x - rad, z - rad, x + rad, z + rad, _pcCols); return _pcCols.some((c) => (c.tag === 'wall' || c.tag === 'door' || c.tag === 'rail') && circleHits([c.x1, c.z1, c.x2, c.z2], x, z, rad)); }
function circleHits(r, x, z, rad) { const dx = x - clamp(x, r[0], r[2]), dz = z - clamp(z, r[1], r[3]); return dx * dx + dz * dz < rad * rad; }
// the spot flush against door d on the given side (+1 / -1 along the door's normal), or null
function snapSpot(F, p, d, side) {
  const n = d.horiz ? [0, side] : [side, 0], off = 0.1 + p.hd, lim = Math.max(0, p.hw - 0.3), b = [-n[0], -n[1]];
  for (let k = 0; k <= lim + 1e-6; k += 0.08) for (const s of k ? [1, -1] : [1]) {
    const x = d.cx + n[0] * off + (d.horiz ? s * k : 0), z = d.cz + n[1] * off + (d.horiz ? 0 : s * k);
    if (rectClear(F, pieceRect(p, x, z, b), p)) return { x, z, b, d };
  }
  return null;
}
function sideOf(d, x, z) { return (d.horiz ? z - d.cz : x - d.cx) >= 0 ? 1 : -1; }
// nearest walkable point in the same room (nav already leaves room for furniture)
function freeNear(F, x, z, room) {
  let best = null, bd = 1e9; const i0 = Math.floor(x / CELL), j0 = Math.floor(z / CELL);
  for (let j = j0 - 14; j <= j0 + 14; j++) for (let i = i0 - 14; i <= i0 + 14; i++) {
    if (i < 0 || j < 0 || i >= F.cols || j >= F.rows) continue; const k = j * F.cols + i; if (!F.nav[k] || (room && F.room[k] !== room)) continue;
    const X = (i + 0.5) * CELL, Z = (j + 0.5) * CELL, d = dist2(X, Z, x, z); if (d < bd) {
      if (inWall(F, X, Z, 0.24) || (F.pieces || []).some((p) => circleHits(curRect(p), X, Z, 0.24))) continue; // nav always calls doorways open
      bd = d; best = [X, Z]; }
  }
  return best;
}
// nobody ends up standing inside a couch
function unstickEnts(F, only) {
  const list = only ? [only] : F.pieces || [];
  for (const e of ENT.list.concat(G.player ? [G.player] : [])) {
    if (e.dead) continue;
    if (!list.some((p) => circleHits(curRect(p), e.x, e.z, 0.27))) continue;
    if (e === G.player && !only) continue; // not placed on this floor yet
    const q = freeNear(F, e.x, e.z, F.roomAt(e.x, e.z)); if (q) { e.x = q[0]; e.z = q[1]; }
  }
}
// survivors' barricades, made of their own furniture, the first time the floor is built
function npcBarricades(F) {
  if (F.state.barrDone) return; F.state.barrDone = true;
  for (const uid in F.unitSpots) {
    const plan = F.unitSpots[uid].plan; if (!plan || !plan.barr) continue;
    const d = F.doors.find((q) => q.key === 'apt' + uid); if (!d) continue;
    const inn = F.unitSpots[uid].door, side = sideOf(d, inn[0], inn[1]);
    const mine = F.pieces.filter((p) => p.unit === uid).sort((a, b) => BARR_PREF.indexOf(a.label) - BARR_PREF.indexOf(b.label));
    for (const p of mine) {
      const s = snapSpot(F, p, d, side); if (!s) continue;
      setPiece(p, s.x, s.z, s.b); linkDoor(p, d); savePiece(F, p); d.open = false; d.ang = 0; d.pivot.rotation.y = 0; saveDoor(F, d); buildHash(F); break;
    }
  }
}

// ---------------- dragging ----------------
function findPiece(F) {
  const P = G.player, d = viewDir(), cam = G.camera.position; let best = null, bt = 1.75;
  const f = P.focus, via = f && f.type === 'container' && (F.pieces || []).find((p) => !p.hot && !p.tw && p.inter.some((i) => i.it === f)); if (via) return via; // about to search it: that's the one
  if (f && f.type === 'door' && f.door.barr && !f.door.barr.tw && onPieceSide(f.door)) return f.door.barr;
  for (const p of F.pieces || []) {
    if (p.hot || p.tw || Math.abs(p.x - P.x) > 3 || Math.abs(p.z - P.z) > 3) continue;
    const r = curRect(p), lo = [r[0], 0, r[1]], hi = [r[2], Math.max(p.h, 0.95), r[3]], o = [cam.x, cam.y, cam.z]; let t0 = 0, t1 = bt * 1.3;
    for (let k = 0; k < 3; k++) { if (Math.abs(d[k]) < 1e-5) { if (o[k] < lo[k] || o[k] > hi[k]) t1 = -1; continue; } let a = (lo[k] - o[k]) / d[k], b = (hi[k] - o[k]) / d[k]; if (a > b) [a, b] = [b, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, b); }
    if (t0 > t1) continue;
    const flat = t0 * Math.hypot(d[0], d[2]); if (flat > bt) continue;
    if (segBlocked(F, P.x, P.z, cam.x + d[0] * t0, cam.z + d[2] * t0)) continue;
    bt = flat; best = p;
  }
  return best;
}
function grabPiece(F, p) {
  const P = G.player;
  if (P.y > 0.05 || circleHits(curRect(p), P.x, P.z, 0.05)) { logMsg('Get off it first.', 'info'); return; }
  const d = p.door; if (d) linkDoor(p, null);
  F.colliders = F.colliders.filter((c) => !p.cols.some((k) => k.k === c)); reindex(F);
  G.drag = { p, q: null, ok: { x: p.x, z: p.z, b: p.b, px: P.x, pz: P.z }, snap: null, scrape: 0, px: P.x, pz: P.z }; G.lookPiece = null;
  P.focus = null; Audio.at(p.x, p.z, () => Audio.thud(), { gain: 1.3 }); makeNoise(p.x, p.z, 5);
}
function updateDrag(F, dt, ctl) {
  const D = G.drag, p = D.p, P = G.player;
  // the way you face, to the nearest quarter turn (with some stickiness so it doesn't flip back and forth)
  const f = [-Math.sin(P.yaw), -Math.cos(P.yaw)];
  if (!D.q || f[0] * D.q[0] + f[1] * D.q[1] < 0.6) D.q = Math.abs(f[0]) > Math.abs(f[1]) ? [Math.sign(f[0]), 0] : [0, Math.sign(f[1])];
  const q = D.q, reach = p.hd + 0.42, side = (f[0] * -q[1] + f[1] * q[0]) * 0.5;
  const tx = P.x + q[0] * reach - q[1] * side, tz = P.z + q[1] * reach + q[0] * side;
  const can = (x, z, b) => rectClear(F, pieceRect(p, x, z, b), p, true) && !segBlocked(F, P.x, P.z, x, z);
  const ox = p.x, oz = p.z, ob = p.b;
  let at = null;
  if (can(tx, tz, q)) at = [tx, tz, q]; // straight there
  else for (let k = 1; k <= 8 && !at; k++) { const g = 0.05 * k; if (can(tx - q[0] * g, tz - q[1] * g, q)) at = [tx - q[0] * g, tz - q[1] * g, q]; } // up against a wall
  if (!at) for (const [x, z] of [[tx, p.z], [p.x, tz]]) if (can(x, z, p.b)) { at = [x, z, p.b]; break; } // slide along it
  if (at) { const same = at[2] === p.b || (at[2][0] === p.b[0] && at[2][1] === p.b[1]); setPiece(p, at[0], at[1], at[2], same ? 0 : 0.18); if (!same) p.tw.done = null; }
  // you can't walk through it, or away from it
  const r = curRect(p);
  if (circleHits(r, P.x, P.z, 0.26)) {
    const cx = clamp(P.x, r[0], r[2]), cz = clamp(P.z, r[1], r[3]), dx = P.x - cx, dz = P.z - cz, l = Math.hypot(dx, dz);
    if (l > 1e-4) moveCircle(F, P, dx / l * (0.26 - l), dz / l * (0.26 - l), PRAD); else moveCircle(F, P, -q[0] * 0.05, -q[1] * 0.05, PRAD);
  }
  // all or nothing: never squeezed into a wall or left standing in the furniture
  if (circleHits(curRect(p), P.x, P.z, 0.2) || !F.roomAt(P.x, P.z) || segBlocked(F, D.px, D.pz, P.x, P.z) || inWall(F, P.x, P.z, 0.24)) {
    P.x = D.px; P.z = D.pz; setPiece(p, ox, oz, ob);
  }
  D.px = P.x; D.pz = P.z;
  if (Math.hypot(p.x - P.x, p.z - P.z) > Math.max(p.hw, p.hd) + 1.3) { logMsg('It\'s stuck. You lose your grip.', 'info'); dropPiece(F); return; }
  // remember the last place it could stand
  if (standsAt(F, p, p.x, p.z, p.b)) D.ok = { x: p.x, z: p.z, b: p.b, px: P.x, pz: P.z };
  const mv = Math.hypot(p.x - ox, p.z - oz); D.scrape += mv;
  if (D.scrape > 0.5) { D.scrape = 0; Audio.at(p.x, p.z, () => Audio.noise(0.22, 320, 1.5, 0.5, 0.2, 'bandpass'), { y: 0.1 }); makeNoise(p.x, p.z, 6); }
  D.snap = ctl ? dragSnap(F) : null;
}
function standsAt(F, p, x, z, b) {
  const r = pieceRect(p, x, z, b); if (!rectClear(F, r, p)) return false;
  return !ENT.list.some((e) => !e.dead && circleHits(r, e.x, e.z, 0.22));
}
function dragSnap(F) {
  const P = G.player, p = G.drag.p; let best = null, bd = 1e9;
  for (const d of F.doors) {
    if (d.kind === 'elev' || d.barr) continue;
    const pd = dist2(P.x, P.z, d.cx, d.cz), gap = Math.abs(d.horiz ? p.z - d.cz : p.x - d.cx) - Math.min(p.hd, p.hw);
    if (pd > p.hd * 2 + 1.5 || gap > 0.9 || Math.abs(d.horiz ? p.x - d.cx : p.z - d.cz) > 0.9 || pd > bd) continue;
    const side = sideOf(d, P.x, P.z); if (Math.abs(d.horiz ? P.z - d.cz : P.x - d.cx) < 0.35) continue;
    if (sideOf(d, p.x, p.z) !== side) continue;
    if (d.open && ENT.list.some((e) => !e.dead && dist2(e.x, e.z, d.cx, d.cz) < 0.55)) continue; // somebody is standing in it
    const s = snapSpot(F, p, d, side); if (!s || circleHits(pieceRect(p, s.x, s.z, s.b), P.x, P.z, 0.26)) continue; // (stand back a little)
    if (ENT.list.some((e) => !e.dead && circleHits(pieceRect(p, s.x, s.z, s.b), e.x, e.z, 0.2))) continue;
    bd = pd; best = s;
  }
  return best;
}
function dropPiece(F) {
  const D = G.drag; if (!D) return; G.drag = null; const p = D.p, P = G.player;
  const s = D.snap || (standsAt(F, p, p.x, p.z, p.b) ? { x: p.x, z: p.z, b: p.b } : D.ok);
  // the last good spot comes with where you were standing at the time
  if (circleHits(pieceRect(p, s.x, s.z, s.b), P.x, P.z, 0.24)) { P.x = D.ok.px; P.z = D.ok.pz; }
  for (const k of p.cols) F.colliders.push(k.k);
  setPiece(p, s.x, s.z, s.b, 0.15); reindex(F);
  if (s.d && !s.d.barr) {
    const d = s.d, was = d.broken;
    if (d.broken) { d.broken = false; d.hp = 1; d.locked = false; d.pivot.children[0].rotation.z = 0; }
    if (d.open) Audio.door_(d, () => Audio.door(false), { gain: 1.5 });
    d.open = false; d.chop = 0; linkDoor(p, d); saveDoor(F, d);
    logMsg(was ? `You prop up what is left of the door and shove the ${p.label} against it.` : `The ${p.label} is against the door. It will hold.`, 'good');
  }
  savePiece(F, p); unstickEnts(F, p); Audio.at(p.x, p.z, () => Audio.thud(), { gain: 1.3 }); makeNoise(p.x, p.z, 7);
}
function dragPrompt() {
  const D = G.drag; return D.snap ? `<span class="key">G</span>Barricade the door with the ${D.p.label}` : `<span class="key">G</span>Let go of the ${D.p.label}<span class="sub">Drag it to a door to barricade it</span>`;
}
function piecePrompt() {
  const p = G.lookPiece; if (!p) return '';
  return G.player.focus ? `<span class="sub"><b>G</b> to drag the ${p.label}</span>` : `<span class="key">G</span>Drag the ${p.label}`;
}

// ---------------- barricaded doors ----------------
function unitAt(F, x, z) { const r = F.rooms[F.roomAt(x, z)]; return r && (r.unit || r.balcony) || null; }
// the survivor on the other side of a barricaded door, if you are outside it
function whoIsBehind(F, d) {
  if (!d.barr || !d.unit || unitAt(F, G.player.x, G.player.z) === d.unit) return null;
  let best = null, bd = 1e9;
  for (const e of ENT.list) { if (e.kind !== 'npc' || e.dead || e.hostile || unitAt(F, e.x, e.z) !== d.unit) continue; const k = dist2(e.x, e.z, d.cx, d.cz); if (k < bd) { bd = k; best = e; } }
  return best;
}
function onPieceSide(d) { return sideOf(d, G.player.x, G.player.z) === sideOf(d, d.barr.x, d.barr.z); }
function barrPrompt(d, name) {
  if (onPieceSide(d)) return `<span class="sub">${name} — barricaded with the ${d.barr.label}</span>`;
  const w = whoIsBehind(G.F, d), hasAx = invCount('hatchet') > 0;
  return (w ? `<span class="key">E</span>Talk through the door of ${name}` : `<span class="sub">${name}</span>`) + `<span class="sub">Barricaded from the inside${w ? '. Someone is inside.' : ''}${hasAx ? ' <b>Hatchet</b> to chop through' : ' It will take a lot to break through.'}</span>`;
}
function useBarricaded(F, d) {
  if (onPieceSide(d)) { logMsg(`The ${d.barr.label} is in the way. Look at it and press G to drag it.`, 'info'); return; }
  const w = whoIsBehind(F, d); Audio.door_(d, () => Audio.knock(), { gain: 1.2 }); makeNoise(d.cx, d.cz, 4);
  if (!w) { logMsg('Something heavy is against the other side. Nobody answers.', 'info'); return; }
  if (w.doorShut > G.time) { logMsg('They are not answering. Try again in a minute.', 'info'); return; }
  startDialog(w, 'door_' + w.type, d);
}
function kickBarricade(F, d) {
  doorShake(d);
  const w = whoIsBehind(F, d);
  if (w && G.time > (w.kickMad || 0)) { w.kickMad = G.time + 8; w.mood = Math.max(-3, (w.mood || 0) - 1); subtitle('', DOOR_TALK[w.type].kicked, 3.5); }
  if (onPieceSide(d)) { logMsg(`The ${d.barr.label} is in the way. Look at it and press G to drag it.`, 'info'); return; }
  d.hp -= d.maxhp / (d.kicks * BARR_TOUGH) + 1e-6; const left = d.hp / d.maxhp; if (left <= 0) { chopThrough(F, d, w, 'kick'); return; }
  saveDoor(F, d); logMsg(left > 0.66 ? 'It barely moves. Something heavy is behind it.' : left > 0.33 ? 'The frame is cracking. Whatever is behind it is still holding.' : 'It is starting to give.', 'info');
}
function doorAhead(F, reach) {
  const P = G.player, f = [-Math.sin(P.yaw), -Math.cos(P.yaw)]; let best = null, bd = 1e9;
  for (const d of F.doors) {
    if (d.open || d.kind === 'elev') continue;
    const x = clamp(P.x, d.x1, d.x2), z = clamp(P.z, d.z1, d.z2), dx = x - P.x, dz = z - P.z, l = Math.hypot(dx, dz);
    if (l > reach || l > bd) continue;
    if (l > 0.05 && (dx * f[0] + dz * f[1]) / l < 0.45) continue;
    if (segBlocked(F, P.x, P.z, P.x + dx * 0.8, P.z + dz * 0.8)) continue;
    bd = l; best = d;
  }
  return best;
}
// a melee swing that landed on a door. Only a hatchet does anything.
function meleeDoor(F, it, n = 1) { // n: a heavy blow counts twice, and wears twice
  const d = doorAhead(F, it.range); if (!d) return false;
  const P = G.player, s = P.weapon; P.shake = 0.25; Audio.thud();
  if (s && s.id === 'crowbar' && (d.locked || d.barr) && !d.open) { doorShake(d); Audio.clang(); makeNoise(d.cx, d.cz, 10); d.pry = (d.pry || 0) + n; if (d.pry >= PRIES * (d.barr ? BARR_TOUGH : 1)) { if (d.barr) chopThrough(F, d, whoIsBehind(F, d), 'pry'); else { breakDoor(F, d); logMsg('The crowbar pops the lock.', 'good'); } } else logMsg('The frame creaks. Keep prying.', 'info'); return true; }
  if (!s || s.id !== 'hatchet') { if (d.barr && G.time > (G.axHint || 0)) { G.axHint = G.time + 6; logMsg('That is not getting through a barricade. Kick it, or use a hatchet or a crowbar.', 'info'); } return true; }
  if (!Audio.play('wood_break', { gain: 0.75 })) Audio.noise(0.14, 1500, 2, 0.6, 0.12, 'bandpass'); Audio.knock(); makeNoise(d.cx, d.cz, 14); doorShake(d);
  s.dur = (s.dur === undefined ? it.dur : s.dur) - n;
  d.chop = (d.chop || 0) + n; const need = d.barr ? CHOPS_BARR : CHOPS_DOOR;
  const w = d.barr && whoIsBehind(F, d);
  if (d.chop >= need) { if (d.barr) chopThrough(F, d, w); else { breakDoor(F, d); logMsg('You chop through the door.', 'good'); } }
  else {
    saveDoor(F, d);
    if (d.barr && d.chop === n) { logMsg('The hatchet bites. This will take a few.', 'info'); }
    else if (d.chop === need - 2) logMsg('You can see daylight through it. Two more.', 'info');
  }
  if (s.dur <= 0) { logMsg('Your ' + it.name + ' broke!', 'bad'); removeStack(s); }
  return true;
}
// whatever was holding it is shoved aside with the door
function breakBarricade(F, d) { clearBarricade(F, d, false); breakDoor(F, d); }
function chopThrough(F, d, npc, how) {
  const p = d.barr; breakBarricade(F, d);
  logMsg(`You ${how === 'kick' ? 'kick in' : how === 'pry' ? 'pry open' : 'hack through'} the door and shoulder the ${p.label} out of the way.`, 'good');
  if (npc) {
    npc.mood = Math.max(-3, (npc.mood || 0) - 3); npc.hiding = false;
    if (Math.random() < 0.3) applyFx('hostile', npc);
  }
}
// slides the piece off the door: back where it belongs, or to the nearest spot that leaves the doorway free
function clearBarricade(F, d, home, done) {
  const p = d.barr; if (!p) return; linkDoor(p, null);
  const off = (r) => !circleHits(r, d.cx, d.cz, 0.95), room = F.roomAt(p.x, p.z);
  let to = null;
  if (home && off(pieceRect(p, p.home.x, p.home.z, p.home.b)) && rectClear(F, pieceRect(p, p.home.x, p.home.z, p.home.b), p)) to = p.home;
  for (const walls of [false, true]) { // second pass: piled onto other furniture beats blocking the door
    if (to) break; let bd = 1e9;
    for (const b of [p.b, [p.b[1], p.b[0]]]) for (let i = -16; i <= 16; i++) for (let j = -16; j <= 16; j++) {
      const x = p.x + i * 0.2, z = p.z + j * 0.2, k = i * i + j * j; if (k >= bd || F.roomAt(x, z) !== room) continue;
      const r = pieceRect(p, x, z, b); if (!off(r) || !rectClear(F, r, p, walls)) continue;
      bd = k; to = { x, z, b };
    }
  }
  if (to) setPiece(p, to.x, to.z, to.b, home ? 1.1 : 0.45, done);
  savePiece(F, p); reindex(F); unstickEnts(F, p);
  Audio.door_(d, () => Audio.noise(0.7, 300, 1.5, 0.8, 0.6, 'bandpass')); makeNoise(d.cx, d.cz, 8);
  if (!to && done) done();
}
function npcLetsYouIn(F, d, npc) {
  if (!d) return;
  npc.doorFails = 0; npc.talked = true; npc.hiding = false; d.locked = false; d.chop = 0; saveDoor(F, d);
  logMsg('You hear furniture scraping, then a deadbolt.', 'good');
  const open = () => { if (G.F === F && !d.open) toggleDoor(F, d, true); };
  if (d.barr) clearBarricade(F, d, true, open); else open();
}

// ---------------- over the railing ----------------
function railAhead(F) {
  const P = G.player, rm = F.rooms[F.roomAt(P.x, P.z)]; if (!rm || !rm.outdoor || P.y > 0.7) return null;
  const f = [-Math.sin(P.yaw), -Math.cos(P.yaw)];
  const n = Math.abs(f[0]) > Math.abs(f[1]) ? [Math.sign(f[0]), 0] : [0, Math.sign(f[1])];
  if (f[0] * n[0] + f[1] * n[1] < 0.75) return null;
  for (const t of [0.75, 1.3, 1.8]) if (F.roomAt(P.x + n[0] * t, P.z + n[1] * t)) return null; // nothing but air out there
  if (segBlocked(F, P.x, P.z, P.x + n[0] * 1.3, P.z + n[1] * 1.3)) return null;
  return { n };
}
function railPrompt() { return `<span class="key">SPACE</span>Climb over the railing<span class="sub">Floor ${G.floor}. The fall will kill you</span>`; }
function climbRail(r) {
  const P = G.player; P.vault = { t: 0, n: r.n, x: P.x, z: P.z }; P.focus = null; P.rail = null; P.moving = false; P.sprinting = false;
  if (P.outlined) { setOutline(P.outlined, false); P.outlined = null; }
  Audio.noise(0.25, 500, 1, 0.4, 0.2, 'bandpass');
}
// height of whatever is below (x, z), relative to this floor: the street, the podium roof, or the 4th-floor deck
function landingY(F, x, z) {
  const inside = (a, b, c, d) => x > a && x < c && z > b && z < d;
  const y = inside(17, 0, 56, 18.5) && F.num > 4 ? flY(4) : inside(0, 0, 59, 55.5) && F.num > 3 ? flY(3) : 0;
  return { y: y - flY(F.num), on: y > flY(3) + 1 ? 'deck' : y ? 'roof' : 'street' };
}
function updateFall(F, dt) {
  const P = G.player, s = 0.0022 * G.settings.sens;
  if (G.state === 'play') { P.yaw -= Input.mouseDX * s; P.pitch = clamp(P.pitch - Input.mouseDY * s, -1.5, 1.5); }
  P.kickT = P.swingT = P.shoveT = 0;
  if (P.vault) { // hands on the rail, up, over
    const v = P.vault; v.t += dt / 0.7; const k = Math.min(1, v.t), e = k * k * (3 - 2 * k);
    P.x = v.x + v.n[0] * 1.35 * e; P.z = v.z + v.n[1] * 1.35 * e; P.y = 1.15 * Math.sin(Math.min(1, k * 1.5) * Math.PI / 2); P.pitch = lerp(P.pitch, -0.5, dt * 2);
    if (k >= 1) { P.vault = null; P.fall = { vx: v.n[0] * 1.8, vz: v.n[1] * 1.8, from: F.num }; P.vy = 0.5; P.grounded = false; }
    return;
  }
  const f = P.fall, land = landingY(F, P.x, P.z);
  P.vy = Math.max(-50, P.vy - 9.8 * dt); P.y += P.vy * dt; P.x += f.vx * dt; P.z += f.vz * dt;
  P.pitch = lerp(P.pitch, -0.9, dt * 0.8); P.shake = Math.min(0.5, -P.vy / 60);
  f.wind = (f.wind || 0) - dt; if (f.wind <= 0) { f.wind = 0.18; Audio.noise(0.4, 500 - P.vy * 25, 0.6, clamp(-P.vy / 40, 0.05, 0.6), 0.35, 'bandpass'); }
  if (P.y <= land.y) {
    P.y = land.y - 1.35; P.vy = 0; P.hp = 0; P.shake = 0; Audio.thud(); Audio.squish(); flashDamage(); updateHud();
    playerDied({ kind: 'fall', from: f.from, floors: Math.round(-land.y / FLOOR_H), on: land.on });
  }
}
function fallText(s) {
  const where = s.on === 'deck' ? 'the amenity deck' : s.on === 'roof' ? 'the second-floor roof' : 'the sidewalk';
  const n = Math.max(1, s.floors);
  return `You went over the railing on floor ${s.from} and fell ${n} ${n === 1 ? 'story' : 'stories'} onto ${where}.`;
}
