'use strict';
// ============================================================
//  GROUND: the ground floor (lobby, lounge, gym), the mezzanine, SW 4th Ave outside the front doors, and the way out.
//  Built from Reference/Real (lobby, MZ, gym, exterior 4th photos) and the evacuation plan by the elevators.
//  Lobby axes: the front doors are on x = 0 (4th Ave), the north glass is z = 0 (the pedestrian trail).
// ============================================================
const POLISH = 0x6c655a, SAGE = 0x9ea591;
const FRONT = { z1: 3.9, z2: 6.1 }; // the front doors
const LAYOUT_F1 = {
  W: 59, D: 55.5,
  hall: { wall: 0xc2beac, floor: POLISH, kind: 'polish', ceil: 0x84827a },
  halls: [[9, 5, 17, 17], [7, 15, 9, 47.5], [7, 45.5, 53.5, 47.5], [50.5, 43.75, 53.5, 45.5]],
  stairs: { NW: { rect: [13, 5, 17, 8.75], side: 'W', at: 7 }, SE: { rect: [46.5, 37, 50.5, 45.5], side: 'S', at: 48.5 } },
  alarms: [[9, 33, -1]],
  opens: [[9, 5, 9, 10.5], [9, 5, 10.5, 5], [0.25, 10.5, 4, 10.5]], // lobby <-> elevator hall (two sides of one corner), lobby <-> lounge
  rooms: [
    { key: 'lobby', label: 'LOBBY', rect: [0, 0, 9, 10.5], more: [[9, 0, 10.5, 5]], wall: 0xcac5b6, floor: POLISH, kind: 'polish', ceil: 0xcfc9bc, tall: 3.9, wins: [
      { axis: 'x', c: 0, a1: 0.35, a2: 3.6, sill: 0.12, head: 3.65, transom: 2.35 }, { axis: 'x', c: 0, a1: FRONT.z1, a2: FRONT.z2, sill: 0, pane: 2.35, head: 3.65 }, { axis: 'x', c: 0, a1: 6.4, a2: 10.1, sill: 0.3, head: 3.65, transom: 2.35 },
      { axis: 'z', c: 0, a1: 0.35, a2: 3.5, sill: 0.12, head: 3.65, transom: 2.35 }, { axis: 'z', c: 0, a1: 3.8, a2: 6.9, sill: 0.12, head: 3.65, transom: 2.35 }, { axis: 'z', c: 0, a1: 7.2, a2: 10.2, sill: 0.12, head: 3.65, transom: 2.35 }] },
    { key: 'lounge', label: 'LOUNGE', rect: [0, 10.5, 7, 17], more: [[7, 10.5, 9, 15]], wall: 0xe6dcc6, floor: POLISH, kind: 'polish', ceil: 0xd8d2c4, tall: 5.6, wins: [
      { axis: 'x', c: 0, a1: 10.9, a2: 13.6, sill: 0.3, head: 5.3, transom: 2.6 }, { axis: 'x', c: 0, a1: 13.9, a2: 16.7, sill: 0.3, head: 5.3, transom: 2.6 }] },
    { key: 'wash', label: 'RESTROOM', rect: [10.5, 0, 17, 5], side: 'W', at: 3.6, wall: 0xe4e4de, floor: 0xc8c8c0, kind: 'tile' },
    { key: 'gym', label: 'FITNESS CENTER', rect: [17, 0, 42, 12], side: 'W', at: 10.5, wall: 0xc9c7c0, floor: 0xc0a68c, kind: 'plank', ceil: 0xc6c2ba, pane: 'gym', wins: [19, 24, 29, 34].map((a) => ({ axis: 'z', c: 0, a1: a, a2: a + 4.2, sill: 0.4, head: 2.5 })) },
    { key: 'yoga', label: 'YOGA STUDIO', rect: [42, 0, 59, 12], side: 'W', at: 6, wall: 0xa8aca4, floor: 0xc0a68c, kind: 'plank', ceil: 0xc6c2ba, pane: 'gym' },
    { key: 'mail', label: 'MAIL ROOM', rect: [0, 17, 7, 25], side: 'E', at: 21, wall: 0xc8c0a8, floor: POLISH, kind: 'polish', glassy: true },
    { key: 'retail', label: 'RETAIL SPACE FOR LEASE', rect: [0, 25, 7, 47.5], side: 'E', at: 36, wall: 0xa8a49a, floor: 0x8a8880, kind: 'concrete', glassy: true },
    { key: 'bike', label: 'BIKE ROOM', rect: [9, 17, 15.5, 37], side: 'W', at: 27, wall: 0x9a9a90, floor: 0x6a6a6a, kind: 'concrete' },
    { key: 'storage', label: 'STORAGE', rect: [9, 37, 46.5, 45.5], side: 'S', at: 30, wall: 0x9a9a90, floor: 0x6a6a6a, kind: 'concrete' },
    { key: 'maint', label: 'MAINTENANCE', rect: [50.5, 36.75, 59, 43.75], side: 'S', at: 52, wall: 0x8a8a80, floor: 0x5a5a5a, kind: 'concrete' },
    { key: 'elec', label: 'ELECTRICAL', rect: [53.5, 43.75, 59, 47.5], side: 'W', at: 45.75, wall: 0x8a8a80, floor: 0x5a5a5a, kind: 'concrete' },
    { key: 'loading', label: 'LOADING DOCK', rect: [0, 47.5, 59, 55.5], side: 'N', at: 33, wall: 0x7a7a70, floor: 0x4a4a48, kind: 'concrete' },
  ],
};
// The mezzanine only fills the corner over the lobby; everything else at this height is the upper half of the rooms below.
const LAYOUT_MZ = {
  W: 20, D: 18,
  hall: { wall: SAGE, floor: POLISH, kind: 'polish', ceil: 0x8f9186 },
  halls: [[9, 3, 17, 5], [9, 5, 13, 8.75], [9, 8.75, 17, 12.25], [12, 12.25, 17, 15.25]],
  stairs: { NW: { rect: [13, 5, 17, 8.75], side: 'W', at: 7 } },
  alarms: [[9, 7.6, 1]],
  opens: [[14.5, 3, 17, 3]],
  rooms: [
    { key: 'leasing', label: 'LEASING OFFICE', rect: [0, 4, 9, 12.25], side: 'E', at: 10.5, double: true, wall: 0xd4d0c2, floor: 0x767c84, kind: 'carpet', wins: [{ axis: 'x', c: 0, a1: 4.4, a2: 7.8, sill: 0.3, head: 2.6 }, { axis: 'x', c: 0, a1: 8.2, a2: 11.8, sill: 0.3, head: 2.6 }] },
    { key: 'manager', label: 'PROPERTY MANAGER', rect: [0, 0, 5, 4], side: 'S', at: 4, wall: 0xc8ccc0, floor: 0x767c84, kind: 'carpet', glassy: true },
    { key: 'office2', label: 'ASST. MANAGER', rect: [5, 0, 9, 4], side: 'S', at: 6, wall: 0xc8ccc0, floor: 0x767c84, kind: 'carpet', glassy: true },
    { key: 'wash', label: 'RESTROOM', rect: [9, 0, 11.75, 3], side: 'S', at: 10.4, wall: 0xe4e4de, floor: 0xc8c8c0, kind: 'tile' },
    { key: 'janitor', label: 'JANITOR', rect: [11.75, 0, 14.5, 3], side: 'S', at: 13.2, wall: 0x9a9a90, floor: 0x6a6a6a, kind: 'concrete' },
    { key: 'package', label: 'PACKAGE LOCKERS', rect: [14.5, 0, 17, 3], wall: 0xaaa898, floor: POLISH, kind: 'polish', ceil: 0x8f9186, wins: [{ axis: 'z', c: 0, a1: 15.05, a2: 16.45, sill: 0.08, head: 2.55, transom: 2.0 }] },
  ],
};

// ---------------- pictures and small builders ----------------
const _pics = {};
function pic(key, w, h, draw) { return _pics[key] || (_pics[key] = new THREE.MeshLambertMaterial({ map: canvasTex(w, h, draw, false) })); }
// a flat panel of w x h centred at (x, y, z), facing dir; u0..u1 / v0..v1 pick part of the picture (v from the bottom)
function hang(F, mat, w, h, x, y, z, dir, u0 = 0, u1 = 1, v0 = 0, v1 = 1) {
  const geo = new THREE.PlaneGeometry(w, h), uv = geo.attributes.uv; for (let i = 0; i < 4; i++) uv.setXY(i, uv.getX(i) ? u1 : u0, uv.getY(i) ? v1 : v0);
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.lookAt(x + dir[0], y, z + dir[1]); F.group.add(m); return m;
}
function solid(F, geo, col, x, y, z, basic) { const m = new THREE.Mesh(geo, basic ? new THREE.MeshBasicMaterial({ color: col }) : lam(col)); m.position.set(x, y, z); F.group.add(m); return m; }
function roomCtx(F, rng, rect, tenant) {
  const m = mkMap(rect, 'N');
  return { F, u: null, plan: {}, tenant: tenant || 'normie', rng, W: m.W, D: m.D, m, placed: [], reserved: [], zones: [{ kind: 'living', r: [0, 0, m.W, m.D] }], spotsZ: [], spotsN: [], toW(r) { const a = m.f(r[0], r[1]), b = m.f(r[2], r[3]); return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])]; } };
}
function keepDoor(c, rm) { const m = mkMap(rm.rect, rm.side), p = m.f(m.du(rm.at), 0), w = rm.double ? 1.6 : 1.2; c.reserved.push([p[0] - rm.rect[0] - w, p[1] - rm.rect[1] - w, p[0] - rm.rect[0] + w, p[1] - rm.rect[1] + w]); }
function canLight(F, x, z, y, col, k, flicker) {
  F.pb.box(x - 0.12, y - 0.025, z - 0.12, x + 0.12, y - 0.005, z + 0.12, 0x2a2c30, 0.5, false); F.lb.box(x - 0.08, y - 0.03, z - 0.08, x + 0.08, y - 0.02, z + 0.08, 0xfffaf0, 0.5, false);
  F.lights.push({ x, z, y: Math.min(y - 0.3, 3.1), color: col || 0xffeedd, intensity: k || 1, flicker });
}
function treeRings(key) { // the big slab of tree, no floor number
  return pic(key, 1024, 512, (g, w, h) => {
    const R = new RNG(77); g.fillStyle = '#ece6da'; g.fillRect(0, 0, w, h); const cx = w * 0.66, cy = h * 0.5;
    for (let r = 8; r < 1000; r += 6 + R.next() * 10) { g.strokeStyle = `rgba(${70 + R.next() * 30 | 0},${58 + R.next() * 20 | 0},62,${0.5 + R.next() * 0.45})`; g.lineWidth = 1 + R.next() * (r > 110 ? 9 : 4); g.beginPath(); const ph = R.next() * 0.8; for (let a = 0; a <= 72; a++) { const t = a / 72 * Math.PI * 2, rr = r * (1 + 0.07 * Math.sin(t * 2 + 1 + ph) + 0.025 * Math.sin(t * 7 + ph * 2)), x = cx + Math.cos(t) * rr, y = cy + Math.sin(t) * rr * 1.12; a ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
    g.strokeStyle = 'rgba(250,246,236,0.8)'; for (let i = 0; i < 60; i++) { const t = R.next() * Math.PI * 2, r0 = 60 + R.next() * 420, r1 = r0 + 20 + R.next() * 60; g.lineWidth = 1 + R.next() * 2; g.beginPath(); g.moveTo(cx + Math.cos(t) * r0, cy + Math.sin(t) * r0); g.lineTo(cx + Math.cos(t + 0.03) * r1, cy + Math.sin(t + 0.03) * r1); g.stroke(); }
  });
}
function timberMat() { // staggered charred boards
  return pic('timber', 512, 512, (g, w, h) => { const R = new RNG(5); g.fillStyle = '#17110f'; g.fillRect(0, 0, w, h); for (let j = 0; j < 20; j++) { let x = -R.next() * 90; while (x < w) { const L = 60 + R.next() * 130, v = 26 + R.next() * 30, y = j * 25.6; g.fillStyle = `rgb(${v + 12 | 0},${v | 0},${v - 5 | 0})`; g.fillRect(x + 1, y + 2, L - 2, 22); g.fillStyle = 'rgba(255,220,180,0.10)'; g.fillRect(x + 1, y + 2, L - 2, 2); g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(x + 1, y + 21, L - 2, 4); for (let k = 0; k < 3; k++) { g.fillStyle = 'rgba(0,0,0,0.16)'; g.fillRect(x + 1, y + 5 + R.next() * 15, L - 2, 1); } x += L; } } });
}
function lobbyMural() { // a raccoon, at peace
  return pic('mural1', 1024, 640, (g, w, h) => {
    const el = (x, y, a, b, c, r = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, a, b, r, 0, 7); g.fill(); }, bar = (x, y, a, b, c) => { g.fillStyle = c; g.fillRect(x, y, a, b); };
    const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#b5231c'); gr.addColorStop(1, '#4e1420'); bar(0, 0, w, h, '#1d2136'); g.fillStyle = gr; g.fillRect(0, 300, w, 340);
    for (let i = 0; i < 9; i++) bar(20 + i * 118, 0, 9, 240, '#3f5f92'); bar(0, 118, w, 8, '#3f5f92'); bar(0, 238, w, 62, '#2c3370');
    el(850, 96, 66, 66, '#f2e2a8'); el(828, 84, 60, 60, '#1d2136'); // moon
    g.fillStyle = '#f0932e'; g.beginPath(); g.moveTo(150, 0); g.lineTo(290, 0); g.bezierCurveTo(300, 150, 300, 230, 350, 330); g.lineTo(120, 330); g.bezierCurveTo(170, 230, 150, 120, 150, 0); g.fill(); g.strokeStyle = '#c96a1c'; g.lineWidth = 4; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(170 + i * 26, 0); g.quadraticCurveTo(180 + i * 26, 160, 158 + i * 40, 326); g.stroke(); }
    g.fillStyle = '#e9b83c'; g.beginPath(); g.roundRect(330, 470, 470, 46, 20); g.fill(); g.strokeStyle = '#e9b83c'; g.lineWidth = 34; g.lineCap = 'round'; g.beginPath(); g.moveTo(350, 480); g.bezierCurveTo(290, 420, 300, 370, 360, 372); g.stroke(); g.beginPath(); g.moveTo(780, 480); g.bezierCurveTo(850, 420, 840, 360, 775, 372); g.stroke(); g.beginPath(); g.moveTo(470, 360); g.bezierCurveTo(560, 270, 690, 280, 770, 372); g.stroke(); el(610, 420, 210, 66, '#7c1c2a'); for (const x of [370, 760]) bar(x, 508, 20, 56, '#e9b83c'); // couch
    el(560, 425, 130, 44, '#7d8794', -0.05); el(430, 440, 60, 17, '#5e6873', 0.3); for (let i = 0; i < 4; i++) el(396 + i * 22, 430 + i * 6, 7, 17, '#23262e', 0.3); // body, ringed tail
    el(690, 372, 56, 48, '#8a94a0'); el(655, 330, 16, 20, '#5e6873', -0.4); el(724, 330, 16, 20, '#5e6873', 0.4); el(690, 376, 48, 17, '#23262e'); el(690, 398, 26, 17, '#e6e6e2'); el(690, 390, 8, 6, '#17181c'); for (const s of [-1, 1]) { el(690 + s * 20, 374, 7, 7, '#fff'); el(690 + s * 20, 377, 4, 5, '#111'); }
    el(620, 462, 13, 32, '#5e6873', 0.5); g.fillStyle = '#f2c14e'; g.beginPath(); g.moveTo(592, 486); g.lineTo(652, 474); g.lineTo(632, 536); g.fill(); el(620, 494, 7, 7, '#c2301f'); el(636, 488, 6, 6, '#c2301f'); // pizza
    bar(92, 392, 14, 130, '#33507e'); el(99, 388, 74, 14, '#33507e'); el(99, 524, 36, 10, '#33507e'); el(98, 344, 30, 40, '#e8b26a'); for (const [x, y, r] of [[76, 270, -0.3], [100, 246, 0], [126, 276, 0.4]]) { g.strokeStyle = '#2f7d6d'; g.lineWidth = 6; g.beginPath(); g.moveTo(98, 318); g.lineTo(x, y); g.stroke(); el(x, y, 15, 26, '#f3a32c', r); }
    for (let i = 0; i < 9; i++) { g.strokeStyle = '#2f8f7c'; g.lineWidth = 11; g.beginPath(); g.moveTo(930, 470); g.quadraticCurveTo(930 + (i - 4) * 14, 380, 930 + (i - 4) * 24, 400 + Math.abs(i - 4) * 14); g.stroke(); } el(930, 512, 42, 48, '#33507e'); el(930, 510, 18, 12, '#f0ede2'); el(930, 510, 7, 9, '#1d2136');
    el(190, 580, 52, 26, '#2f8f7c'); el(172, 560, 14, 14, '#e2502f'); el(200, 556, 16, 14, '#f3a32c'); bar(850, 560, 90, 54, '#e8e6dc'); bar(862, 574, 60, 4, '#888'); bar(862, 586, 48, 4, '#888'); g.fillStyle = '#e8c8a0'; g.font = 'italic 17px Georgia'; g.fillText('"Rent Day" · oil on drywall', 610, 616);
  });
}
function lockerMat() { // blue swoosh parcel lockers
  return pic('lockers', 1024, 512, (g, w, h) => {
    const R = new RNG(9); g.fillStyle = '#1b3f86'; g.fillRect(0, 0, w, h); g.lineCap = 'round';
    for (const [c, n] of [['#0c1226', 5], ['#54b4dc', 6], ['#27549f', 5], ['#0c1226', 3], ['#54b4dc', 3]]) for (let i = 0; i < n; i++) { g.strokeStyle = c; g.lineWidth = 60 + R.next() * 90; g.beginPath(); const x = R.next() * w, y = R.next() * h; g.moveTo(x, y); g.quadraticCurveTo(x + 90 + R.next() * 120, y - 160 + R.next() * 320, x + 60 + R.next() * 240, y + 120 + R.next() * 220); g.stroke(); }
    g.strokeStyle = 'rgba(6,10,24,0.95)'; g.lineWidth = 4; for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(i * 128, 0); g.lineTo(i * 128, h); g.stroke(); for (let y = 0; y < h;) { y += [44, 60, 84][R.int(0, 2)]; g.beginPath(); g.moveTo(i * 128, y); g.lineTo(i * 128 + 128, y); g.stroke(); g.fillStyle = 'rgba(220,235,255,0.35)'; g.fillRect(i * 128 + 6, y - 4, 70, 2); } }
  });
}
function wordMat(key, w, h, bg, lines, frame) { // lines: [text, x, y, size, color, font?]
  return pic(key, w, h, (g) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); if (frame) { g.strokeStyle = frame; g.lineWidth = 7; g.strokeRect(22, 22, w - 44, h - 44); } g.textBaseline = 'middle'; for (const [t, x, y, s, c, f] of lines) { g.fillStyle = c; g.font = `bold ${s}px ${f || 'Arial'}`; g.fillText(t, x, y, w - x - 20); } });
}
function roomSign(F, r) { // black plaque with a red edge beside the door
  if (r.at === undefined) return;
  const m = mkMap(r.rect, r.side), o = r.double ? 1.45 : 1.15, p = m.f(m.du(r.at) + o, -0.085), n = m.f(m.du(r.at) + o, -1);
  F.signs.push({ text: r.label, x: p[0], z: p[1], y: 1.75, w: 0.95, h: 0.17, face: [n[0] - p[0], n[1] - p[1]], bg: '#1c1a1b', fg: '#e9e4da' });
}

// ============================================================
//  GROUND FLOOR
// ============================================================
function* furnishGround(F, rng) {
  _stackN = 0;
  const d = { F, rng, toW: (q) => q, u: null, tenant: 'normie' }, rooms = {}; for (const r of LAYOUT_F1.rooms) { rooms[r.key] = r; roomSign(F, r); }
  const S = (text, x, y, z, w, h, face, bg, fg) => F.signs.push({ text, x, z, y, w, h, face, bg: bg || '#1c1a1b', fg: fg || '#e9e4da' });
  const say = (name, says, x, z, y, r) => F.interact.push({ type: 'say', name, says, x, z, y: y || 1.2, r: r || 0.6 });
  yield;
  // plain ceiling panels in the back-of-house rooms
  for (const r of LAYOUT_F1.rooms) {
    if (['lobby', 'lounge', 'gym', 'yoga'].includes(r.key)) continue;
    const [x1, z1, x2, z2] = r.rect, nx = Math.max(1, Math.round((x2 - x1) / 7)), nz = Math.max(1, Math.round((z2 - z1) / 7));
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = lerp(x1, x2, (i + 0.5) / nx), z = lerp(z1, z2, (j + 0.5) / nz); F.lb.box(x - 0.6, WALL_H - 0.04, z - 0.15, x + 0.6, WALL_H - 0.01, z + 0.15, 0xf0f4ff, 0.5, false); F.lights.push({ x, z, y: WALL_H - 0.3, color: r.key === 'loading' ? 0xffc890 : 0xe8f0ff, intensity: 1.0, flicker: rng.chance(0.3) }); }
  }
  yield;
  // ---- lobby ----
  frontDoors(F);
  for (const [x, z] of [[2.2, 2.2], [5.4, 2.2], [8.4, 2.4], [2.2, 5.2], [5.4, 5.2], [8.2, 6.2], [2.2, 8.2], [5.4, 8.2]]) canLight(F, x, z, 3.9, 0xffe6c8, 1.15);
  F.pb.box(0.4, 0, 3.65, 3.35, 0.008, 6.35, 0x1a1b1d); { const g = shapeAt(F, 0, 0), A = 0xc0c4c8; for (const [a, b, c, e] of [[0.4, 3.65, 3.35, 3.72], [0.4, 6.28, 3.35, 6.35], [0.4, 3.72, 0.47, 6.28], [3.28, 3.72, 3.35, 6.28]]) g.box(a, 0, b, c, 0.02, e, A, 'pMetal', 0.004); for (let i = 0; i < 26; i++) g.box(0.47, 0.006, 3.76 + i * 0.098, 3.28, 0.018, 3.8 + i * 0.098, A, 'pMetal', 0.003); } // walk-off grate
  yield;
  // round bench around a planter, by the glass
  roundPlanter(F, 3.0, 1.75);
  yield;
  // board-formed concrete columns, curtains
  const column = (x, z, s, h) => { hang(F, _concCol(), s, h, x, h / 2, z - s / 2 - 0.002, [0, -1]); hang(F, _concCol(), s, h, x, h / 2, z + s / 2 + 0.002, [0, 1]); hang(F, _concCol(), s, h, x - s / 2 - 0.002, h / 2, z, [-1, 0]); hang(F, _concCol(), s, h, x + s / 2 + 0.002, h / 2, z, [1, 0]); F.collider(x - s / 2, z - s / 2, x + s / 2, z + s / 2, WALL_H, 'wall'); };
  column(6.2, 0.75, 0.7, 3.9); column(2.35, 10.4, 0.7, 5.6);
  shapeAt(F, 5.05, 0.2, 0, -1).cloth(0, 0, 0.8, 0.01, 3.72, 0.055, 9, 0xa79a8a);
  plantPot(F, 4.55, 0.55, 2.0); plantPot(F, 7.2, 0.5, 2.3); plantPot(F, 0.6, 7.0, 1.9);
  yield;
  // reception: stacked timber beams, black straps
  { receptionDesk(F);
    F.interact.push({ type: 'container', id: 'desk1', name: 'Front Desk', cat: 'leasing', x: 7.2, z: 3.2, y: 1.0, r: 1.3 });
    const sb = wordMat('aframe', 256, 384, '#151a26', [['BRUNCH', 44, 70, 44, '#ffffff', 'Georgia'], ['SOCIAL', 54, 120, 44, '#ffffff', 'Georgia'], ['SATURDAY', 50, 190, 32, '#8ac0ff'], ['Bottomless', 58, 240, 28, '#f0e0a0'], ['mimosas', 72, 274, 28, '#f0e0a0']], '#e8e8e8');
    hang(F, sb, 0.6, 0.9, 6.325, 0.55, 3.2, [-1, 0]); { const q = shapeAt(F, 6.5, 2.9, 0, 1); for (const v of [0.0, 0.16]) { for (const u of [-0.025, 0.6]) q.box(u, 0, v - 0.01, u + 0.03, 1.03, v + 0.012, INK, 'pWood', 0.004, { v: true }); q.box(-0.02, 1.0, v - 0.01, 0.62, 1.03, v + 0.012, INK, 'pWood', 0.004); q.box(-0.02, 0.07, v - 0.01, 0.62, 0.1, v + 0.012, INK, 'pWood', 0.004); } q.box(0, 0.1, 0.15, 0.6, 1.0, 0.165, INK, 'prop', 0.002); q.tube([[0.3, 1.02, 0], [0.3, 1.02, 0.16]], 0.008, 0x8a8e92); } }
  yield;
  // wall behind it: concrete, two dark doors (one is real), moss shelves
  { const X = 10.5 - WT; livingWall(F, X); say('Staff Only', 'Locked.', X, 1.4, 1.2, 0.5);
    S('LEASING OFFICE ON MZ', X - 0.03, 1.55, 2.45, 0.95, 0.16, [-1, 0], '#1c1a1b', '#ff8a7a'); }
  yield;
  // the mural, in its frame of charred timber
  { const Z = 10.5 - WT; boardWall(shapeAt(F, 9.0, Z, -1, 0), 0, 0.02, 5, 3.88, 0x3a2c24, 0.045, 5, [0.45, 0.5, 4.65, 3.4]); hang(F, lobbyMural(), 4.3, 3.05, 6.45, 1.95, Z - 0.058, [0, -1]); }
  { const q = shapeAt(F, 9.75, 10.05); q.loft([[0, 0, 0, 0.19, 0.19], [0.015, 0, 0, 0.19, 0.19], [0.04, 0, 0, 0.05, 0.05], [0.06, 0, 0, 0.02, 0.02]], INK, 'pMetal', 28); q.tube([[0, 0.04, 0], [0, 1.15, 0]], 0.014, INK, 'pMetal'); q.box(-0.012, 1.09, -0.27, 0.012, 1.47, 0.27, INK, 'pGloss', 0.008); } hang(F, wordMat('stand', 384, 256, '#23202e', [['Welcome to', 40, 50, 34, '#ff8a7a'], ['The Placeholder', 40, 92, 38, '#ffffff'], ['Leasing Office ↑ MZ', 40, 160, 32, '#ffffff'], ['Way out: behind you', 40, 210, 26, '#9ad0a0']], '#666'), 0.5, 0.34, 9.73, 1.28, 10.05, [-1, 0]); F.collider(9.6, 9.9, 9.9, 10.2, 1.2, 'furn');
  F.signs.push({ text: 'EXIT', x: 0.12, z: 5, y: 2.5, w: 0.5, h: 0.2, face: [1, 0], bg: '#101410', fg: '#3dff72' }); S('← FRONT DOOR', 9.06, 2.55, 7.75, 0.01, 0.01, [1, 0]);
  yield;
  // seats by the 4th Ave glass
  const seats = (x, z, n, r) => seatGroup(F, x, z, n, r);
  seats(1.55, 8.55, 4, 0.95);
  yield;
  // ---- the two-story lounge ----
  { const cx = 4.0, cz = 13.8, cy = 4.2; // ring of glowing loops
    const ring = solid(F, new THREE.TorusGeometry(1.15, 0.025, 6, 40), 0x2a2a2a, cx, cy, cz); ring.rotation.x = Math.PI / 2; for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, m = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.026, 6, 20), new THREE.MeshBasicMaterial({ color: 0xfff6e6 })); m.position.set(cx + Math.cos(a) * 1.15, cy - 0.05, cz + Math.sin(a) * 1.15); m.rotation.y = -a + 0.5; m.scale.y = 1.35; F.group.add(m); }
    for (let i = 0; i < 3; i++) { const a = i * 2.09; F.pb.box(cx + Math.cos(a) * 1.1 - 0.008, cy, cz + Math.sin(a) * 1.1 - 0.008, cx + Math.cos(a) * 1.1 + 0.008, 5.6, cz + Math.sin(a) * 1.1 + 0.008, 0x1a1a1a); }
    F.lights.push({ x: cx, z: cz, y: 3.4, color: 0xffe8c0, intensity: 2.0 }, { x: 7.6, z: 12.6, y: 2.4, color: 0xffe0b8, intensity: 0.9 });
    seats(3.6, 13.9, 3, 1.0); plantPot(F, 0.7, 16.3, 2.4); plantPot(F, 0.7, 12.0, 2.0);
    credenza(F); cont(d, [5.0, 10.6, 7.2, 11.05], 'Lounge Credenza', 'living', 0.9); }
  yield;
  // ---- elevator hall ----
  S('← LOBBY / EXIT', 10.4, 2.3, 12.18, 0.01, 0.01, [0, -1]);
  hang(F, wordMat('print1', 256, 320, '#efeee9', [['HOME', 40, 70, 52, '#23272c'], ['SWEET', 40, 124, 44, '#23272c'], ['HOME', 40, 174, 52, '#23272c']], '#b8b4a8'), 0.7, 0.9, 12.0, 1.6, 5 + WT + 0.012, [0, 1]);
  hallBench(F);
  yield;
  // ---- gym ----
  { const Zs = 12 - WT, Xw = 17 + WT;
    for (const x of [20, 25, 30, 35, 40]) for (const z of [2.6, 6.2, 9.8]) canLight(F, x, z, WALL_H, 0xfff0dc, 0.95);
    for (const x of [25.2, 33.2]) column(x, 6.0, 0.7, WALL_H); for (const x of [26.0, 34.0]) steelBin(d, x, 6.2);
    for (let i = 0; i < 8; i++) treadmill(d, 19.6 + i * 1.2, 0.3, i === 5 || i === 2); // facing the windows
    for (let i = 0; i < 4; i++) spinBike(d, 29.8 + i * 1.1, 0.6);
    for (let i = 0; i < 3; i++) stackMachine(d, 28.4 + i * 3.2, 7.4); stackMachine(d, 37.2, 4.2); bench(d, 27.0, 4.2); bench(d, 30.6, 4.6);
    // mirror wall with a light strip over it, racks in front
    shapeAt(F, 40.6, Zs, -1, 0).box(0, 0.45, 0, 15.6, 2.3, 0.03, 0xd4dce0, 'pMirror', 0.001); for (let k = 1; k < 8; k++) F.pb.box(25 + k * 1.95, 0.45, Zs - 0.035, 25.01 + k * 1.95, 2.3, Zs, 0x3a4048); F.lb.box(24.9, 2.36, Zs - 0.06, 40.7, 2.42, Zs, 0xf4f8ff, 0.5, false); F.lights.push({ x: 30, z: 11.3, y: 2.4, color: 0xf0f6ff, intensity: 0.9 }, { x: 37, z: 11.3, y: 2.4, color: 0xf0f6ff, intensity: 0.9 });
    smithMachine(d, 26.0, Zs - 0.1); smithMachine(d, 34.6, Zs - 0.1);
    dumbbellRack(d); cont(d, [29.2, 11.3, 33.2, 11.88], 'Dumbbell Rack', 'gym', 0.9);
    hang(F, wordMat('lift', 512, 256, '#161616', [['LIFT WITH', 40, 66, 58, '#f2f2f2'], ['YOUR LEGS', 40, 130, 58, '#ff7a5a']]), 1.0, 0.5, 41.3, 1.75, Zs - 0.012, [0, -1]);
    // turf corner: rig, bag, tire, kettlebells, the sign wall
    shapeAt(F, 0, 0).box(17.6, 0, 4.9, 24.2, 0.014, 11.3, 0x586a34, 'pFabric', 0.004); { const r = new RNG(3); for (let i = 0; i < 260; i++) { const x = lerp(17.7, 24.1, r.next()), z = lerp(5, 11.2, r.next()); F.pb.sub('pFabric').box(x, 0.013, z, x + 0.012, 0.019, z + 0.03 + r.next() * 0.03, r.pick([0x55682f, 0x3f4e26, 0x5c6e34])); } }
    hang(F, wordMat('gymsign', 1024, 512, '#2b2624', [['The', 250, 190, 110, '#f4f2ee'], ['Placeholder', 250, 320, 110, '#f4f2ee']], '#f4f2ee'), 3.6, 1.8, Xw + 0.03, 1.55, 7.2, [1, 0]); boardWall(shapeAt(F, Xw, 9.5, 0, -1), 0, 0.02, 4.6, WALL_H - 0.01, 0x443a36, 0.006, 6);
    gymRig(d);
    bigTire(d, 18.4, 9.1);
    storageWall(d); cont(d, [20.4, 11.35, 23.8, 11.88], 'Kettlebell Shelf', 'gym', 1.0);
    // steam room front: blue glass
    F.gb.box(17, 0.1, 1.0, Xw + 0.03, 2.5, 4.4, 0x2c62e6); for (const z of [1.0, 2.1, 3.25, 4.35]) F.pb.box(17, 0, z, Xw + 0.05, 2.55, z + 0.06, 0x17181a); for (const y of [0, 0.8, 1.65, 2.5]) F.pb.box(17, y, 1.0, Xw + 0.05, y + 0.06, 4.41, 0x17181a); F.lights.push({ x: 18.2, z: 2.7, y: 1.6, color: 0x3a70ff, intensity: 1.5 }); say('Steam Room', 'Something is moving inside.', 17.2, 2.7, 1.3, 1.2);
    bottleFiller(d); for (const [x, z] of [[22.5, 4.3], [28, 8], [32.5, 4], [38, 8]]) vent(F, x, z, WALL_H); }
  yield;
  // yoga studio: mirror and barre, cubbies, bikes and rowers, mats
  { const Xe = 59 - WT; const q = shapeAt(F, Xe, 0.5, 0, 1); q.box(0, 0.4, 0, 11, 2.2, 0.03, 0xd4dce0, 'pMirror', 0.001); for (const y of [0.82, 1.07]) { q.tube([[0.1, y, 0.17], [10.9, y, 0.17]], 0.022, 0xc89a5e, 'pWood', 12); for (let k = 0; k < 7; k++) q.tube([[0.4 + k * 1.7, y - 0.03, 0.03], [0.4 + k * 1.7, y - 0.03, 0.17]], 0.01, INK); }
    for (const [x, z] of [[46, 3], [51, 3], [56, 3], [46, 9], [51, 9], [56, 9]]) canLight(F, x, z, WALL_H, 0xfff0dc, 0.95); column(50.5, 5.6, 0.7, WALL_H);
    for (let k = 0; k < 4; k++) { const x = 43.4 + k * 1.1; blk(F, x, 11.45, x + 1.0, 11.9, 0.95); const q = shapeAt(F, x + 1.0, 11.9, -1, 0), C = 0xd86a50; for (const a of [0, 0.485, 0.97]) q.box(a, 0, 0, a + 0.03, 0.95, 0.45, C, 'pGloss', 0.006); for (const y of [0.03, 0.47, 0.92]) q.box(0, y, 0, 1, y + 0.03, 0.45, C, 'pGloss', 0.006); q.box(0.02, 0.04, 0, 0.98, 0.93, 0.015, 0xa84a38, 'prop', 0.002); for (let i = 0; i < 3; i++) q.disc(0.12 + i * 0.13, 0.565, 0.22, 0.06, 0.36, 'z', [0x7a4a9a, 0x3a8a8a, 0x4a6aaa][(i + k) % 3], 'pFabric', 14); if (k % 2) q.box(0.6, 0.06, 0.08, 0.88, 0.2, 0.4, 0x6a7a8a, 'pFabric', 0.03); else q.box(0.56, 0.5, 0.1, 0.9, 0.62, 0.38, 0xe8e4da, 'pFabric', 0.03); } cont(d, [43.4, 11.45, 47.7, 11.9], 'Studio Cubbies', 'locker', 0.9);
    for (let i = 0; i < 6; i++) spinBike(d, 52.2 + i * 0.95, 0.5);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { const x = 44 + i * 4.4, z = 7.4 + j * 1.6; const mc = rng.pick([0x7a4a9a, 0x3a8a8a, 0xd86a8a, 0x4a6aaa, 0x8aaa4a]); shapeAt(F, 0, 0).box(x, 0, z, x + 1.76, 0.008, z + 0.61, mc, 'pFabric', 0.003); shapeAt(F, 0, 0).tube([[x + 1.77, 0.032, z], [x + 1.77, 0.032, z + 0.61]], 0.03, mc, 'pFabric', 12); }
    S('YOGA STUDIO', 52, 2.3, 12 - WT - 0.01, 2.0, 0.2, [0, -1], '#d8d0c0', '#5a3a2a'); }
  yield;
  // ---- everything else ----
  let c = roomCtx(F, rng, rooms.wash.rect); keepDoor(c, rooms.wash); for (let i = 0; i < 2; i++) put(c, c.zones[0], 'toilet'); put(c, c.zones[0], 'sink'); put(c, c.zones[0], 'sink');
  c = roomCtx(F, rng, rooms.mail.rect); keepDoor(c, rooms.mail);
  for (let i = 0; i < 2; i++) { const p = placeItem(c, c.zones[0], 2.5, 0.4, ['v0', 'v1', 'u1']); if (p) { mailboxes(c, p); cont(c, p.r, 'Mailboxes', 'mail', 1.2); } }
  c = roomCtx(F, rng, rooms.retail.rect); keepDoor(c, rooms.retail); for (let i = 0; i < 6; i++) { const p = put(c, c.zones[0], 'boxes'); if (p && i % 2) cont(c, p.r, 'Contractor Boxes', 'closet', 0.9); }
  hang(F, wordMat('retail', 768, 384, '#dfe6d6', [['RETAIL SPACE', 40, 90, 76, '#22372b'], ['FOR LEASE.', 40, 175, 76, '#22372b']]), 3.0, 1.5, 7 + WT + 0.012, 1.55, 40.4, [1, 0]);
  c = roomCtx(F, rng, rooms.bike.rect); keepDoor(c, rooms.bike); for (let i = 0; i < 8; i++) { const p = placeItem(c, c.zones[0], 0.4, 1.7, ['u0', 'u1']); if (p) bicycle(c, p, rng.pick([0xb83030, 0x2a4a9a, 0x2a2c30, 0x3a8a4a])); }
  c = roomCtx(F, rng, rooms.storage.rect); keepDoor(c, rooms.storage); for (let i = 0; i < 12; i++) { const p = put(c, c.zones[0], 'boxes'); if (p && i % 3 === 0) cont(c, p.r, 'Storage Boxes', 'closet', 0.9); }
  c = roomCtx(F, rng, rooms.maint.rect); keepDoor(c, rooms.maint); put(c, c.zones[0], 'shelf', { name: 'Tool Shelf', cat: 'tools', cols: [0xcc8833, 0x888888, 0xaa2222] }); put(c, c.zones[0], 'boxes');
  fb(d, [44, 48.7, 50, 51.7], 0, 2.4, 0xe8e8e8, true); fb(d, [6, 49, 10, 51], 0, 1.4, 0x3a5a8a, true); // box truck, a sedan
  F.pb.box(38, 0, 55.4, 46, WALL_H, 55.5, 0x9a9a90); for (let i = 0; i < 12; i++) F.pb.box(38, 0.2 + i * 0.22, 55.35, 46, 0.24 + i * 0.22, 55.4, 0x7a7a70);
  say('Roll-Up Door', 'Chained shut. The way out is through the lobby.', 42, 55.2, 1.2, 3);
}
function _concCol() { return pic('conc', 256, 512, (g, w, h) => { noiseFill(g, w, h, 84, 116, 9000); g.fillStyle = 'rgba(120,104,78,0.16)'; g.fillRect(0, 0, w, h); const R = new RNG(8); for (let i = 0; i < 60; i++) { const v = 70 + R.next() * 60 | 0; g.fillStyle = `rgba(${v},${v - 4},${v - 14},0.16)`; g.beginPath(); g.ellipse(R.next() * w, R.next() * h, 10 + R.next() * 50, 5 + R.next() * 24, R.next() * 3, 0, 7); g.fill(); } for (let i = 0; i < 90; i++) { g.fillStyle = 'rgba(40,38,34,0.35)'; g.fillRect(R.next() * w, R.next() * h, 2, 2); } g.fillStyle = 'rgba(0,0,0,0.2)'; for (const y of [170, 340]) g.fillRect(0, y, w, 2); }); }

// The front doors: a pair of silver-framed leaves with navy film. They only open at the very end.
function frontDoors(F) {
  const { z1, z2 } = FRONT, zc = (z1 + z2) / 2, w = zc - z1 - 0.06; F.front = [];
  F.pb.box(-0.07, 0, z1 - 0.02, 0.07, 2.38, z1 + 0.05, 0xb4b8bc); F.pb.box(-0.07, 0, z2 - 0.05, 0.07, 2.38, z2 + 0.02, 0xb4b8bc); F.pb.box(-0.07, 2.28, z1, 0.07, 2.38, z2, 0xb4b8bc, 0.5, false); F.pb.box(-0.1, 0, z1, 0.12, 0.012, z2, 0x9a9ea2);
  const film = wordMat('doorfilm', 256, 512, '#16204c', [['The', 60, 200, 34, '#f2f4f8'], ['Placeholder', 60, 246, 34, '#f2f4f8'], ['on 4th', 128, 292, 22, '#f2f4f8']]), plain = wordMat('doorback', 256, 512, '#1a2450', [['PUSH', 84, 236, 34, '#c8d0e4']]);
  for (const s of [-1, 1]) {
    const g = new THREE.Group(); g.position.set(0, 0, s < 0 ? z1 + 0.05 : z2 - 0.05); const fr = MAT.lever;
    const add = (geo, m, x, y, z) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); g.add(q); return q; }, o = -s; // leaf runs toward the middle
    for (const a of [0.05, w - 0.05]) add(new THREE.BoxGeometry(0.05, 2.24, 0.1), fr, 0, 1.13, o * a); add(new THREE.BoxGeometry(0.05, 0.2, w), fr, 0, 0.11, o * w / 2); add(new THREE.BoxGeometry(0.05, 0.1, w), fr, 0, 2.22, o * w / 2);
    add(new THREE.PlaneGeometry(w - 0.18, 1.98), plain, 0.012, 1.19, o * w / 2).rotation.y = Math.PI / 2; add(new THREE.PlaneGeometry(w - 0.18, 1.98), film, -0.012, 1.19, o * w / 2).rotation.y = -Math.PI / 2;
    add(new THREE.BoxGeometry(0.05, 0.06, w - 0.12), MAT.lever, 0.06, 1.0, o * w / 2); // panic bar
    F.dyn.add(g); F.front.push({ g, s });
  }
  const ch = lam(0x9a9a9a); F.chain = new THREE.Group(); for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.009, 5, 10), ch); m.position.set(0.11, 1.0 - Math.sin(i / 8 * Math.PI) * 0.12, zc - 0.24 + i * 0.06); m.rotation.y = i % 2 ? Math.PI / 2 : 0; F.chain.add(m); } F.dyn.add(F.chain);
  F.interact.push({ type: 'exit', name: 'Front Doors', x: 0.2, z: zc, y: 1.1, r: 1.0 });
}
// ============================================================
//  MEZZANINE
// ============================================================
function furnishMezz(F, rng) {
  const d = { F, rng, toW: (q) => q, u: null, tenant: 'normie' }, rooms = {}; for (const r of LAYOUT_MZ.rooms) { rooms[r.key] = r; if (r.key !== 'leasing') roomSign(F, r); }
  const S = (text, x, y, z, w, h, face, bg, fg) => F.signs.push({ text, x, z, y, w, h, face, bg: bg || '#1c1a1b', fg: fg || '#e9e4da' });
  for (const r of LAYOUT_MZ.rooms) { const [x1, z1, x2, z2] = r.rect, big = r.key === 'leasing'; for (const x of big ? [2.4, 6.6] : [(x1 + x2) / 2]) for (const z of big ? [6, 10.2] : [(z1 + z2) / 2]) canLight(F, x, z, WALL_H, r.key === 'package' ? 0xffcf90 : 0xfff0da, 1.0, rng.chance(0.15)); }
  // tree-ring mural wrapping the stair core: around the stair door (facing west) and along the elevator hall (facing south)
  const mu = treeRings('rings'), X = 13 - WT - 0.008, Z = 8.75 + WT + 0.008;
  const piece = (z1, z2, y1, y2) => hang(F, mu, z2 - z1, y2 - y1, X, (y1 + y2) / 2, (z1 + z2) / 2, [-1, 0], (z1 - 5) / 7.75, (z2 - 5) / 7.75, y1 / WALL_H, y2 / WALL_H);
  piece(5, 6.39, 0, WALL_H); piece(7.61, 8.75 + WT, 0, WALL_H); piece(6.39, 7.61, 2.2, WALL_H);
  hang(F, mu, 4 - WT, WALL_H, 15 - WT / 2, WALL_H / 2, Z, [0, 1], 3.75 / 7.75, 1, 0, 1);
  F.pb.box(X, 0, 5, X + 0.02, 0.11, 6.39, 0x161719); F.pb.box(X - 0.012, 0, 7.61, X, 0.11, 8.8, 0x161719); F.pb.box(12.95, 0, Z, 17, 0.11, Z + 0.012, 0x161719);
  S('◁ PACKAGE LOCKERS', X - 0.012, 1.45, 8.15, 0.85, 0.14, [-1, 0]); S('PACKAGE LOCKERS ▷', 9 + WT + 0.012, 1.45, 5.9, 0.9, 0.15, [1, 0]); S('PACKAGE LOCKERS ▷', 11.72, 1.45, 3 + WT + 0.012, 0.6, 0.1, [0, 1]);
  S('STAIRS TO LOBBY + FRONT DOOR', X - 0.014, 2.42, 7.0, 0.01, 0.01, [-1, 0]);
  S('IN CASE OF FIRE USE STAIRS', 12.0 + 0.06, 1.85, 13.75, 0.3, 0.09, [1, 0]); S('FLOOR M', 12.0 + 0.06, 1.72, 13.75, 0.3, 0.09, [1, 0]); hang(F, wordMat('evac', 256, 300, '#e6e6de', [['1.5 FLOOR / MEZZANINE', 14, 270, 19, '#23272c'], ['YOU ARE HERE', 70, 60, 16, '#c0392b']], '#9a9a94'), 0.26, 0.24, 12.06, 1.53, 13.75, [1, 0]);
  // leasing office doors: vinyl lettering on the hall side of each leaf (painted on, so it swings with the door)
  F.after = (F2) => { for (const [k, m, w] of [['leasingA', 0, 0], ['leasingB', 1, 0]]) { const D = F2.doors.find((q) => q.key === k); if (!D) continue; const left = D.cz > 10.5; // seen from the hall (looking west), south is on the left
    const mat = left ? wordMat('lease1', 256, 512, '#3a2c25', [['The', 60, 110, 26, '#ff6a6a'], ['Placeholder', 60, 142, 26, '#ff6a6a'], ['HOURS', 92, 226, 18, '#e8e4da'], ['Mon-Fri   10-6', 60, 256, 16, '#e8e4da'], ['Saturday   10-5', 60, 278, 16, '#e8e4da'], ['Sunday   closed', 60, 300, 16, '#e8e4da']]) : wordMat('lease2', 256, 512, '#3a2c25', [['Leasing', 44, 120, 42, '#f0ece2'], ['Office', 44, 168, 42, '#f0ece2']]);
    const leaf = D.pivot.children[0], q = new THREE.Mesh(new THREE.PlaneGeometry(0.94, 2.06), mat); q.position.set(0.034, 0, 0); q.rotation.y = Math.PI / 2; leaf.add(q); } };
  // ---- package lockers: down both sides, a pickup kiosk, and the window onto the pedestrian trail ----
  const lm = lockerMat(), H = 2.0;
  const bank = (x1, z1, x2, z2, side, u0, u1, name) => { fb(d, [x1, z1, x2, z2], 0, H, 0x142a5a, true); const x = side > 0 ? x2 + 0.006 : x1 - 0.006; hang(F, lm, z2 - z1, H, x, H / 2, (z1 + z2) / 2, [side, 0], u0, u1, 0, 1); for (let k = 0; k < 2; k++) { const z = lerp(z1, z2, (k + 0.5) / 2); F.interact.push({ type: 'container', id: name + k, name: 'Package Locker', cat: 'package', x, z, y: 1.15, r: 0.45 }); } };
  bank(14.5 + WT, 0.15, 15.05, 2.85, 1, 0, 0.36, 'plA'); bank(16.45, 0.75, 17 - WT, 4.9, -1, 0.4, 0.96, 'plB'); hang(F, lm, 0.48, H, 16.69, H / 2, 0.744, [0, -1], 0.1, 0.17); hang(F, lm, 0.48, H, 16.69, H / 2, 4.906, [0, 1], 0.2, 0.27);
  F.gb.box(15.056, 1.15, 1.2, 15.062, 1.45, 1.55, 0xe8d890); F.pb.box(15.05, 0.95, 1.18, 15.2, 1.0, 1.58, 0x54b4dc);
  hang(F, wordMat('notice', 200, 256, '#f2ecdc', [['NOTICE', 46, 40, 30, '#8a2a1a'], ['Packages held over', 20, 90, 18, '#333'], ['3 days will be', 20, 116, 18, '#333'], ['returned to sender.', 20, 142, 18, '#333']]), 0.26, 0.33, 16.44, 1.55, 2.0, [-1, 0]);
  fb(d, [14.0, 4.45, 14.55, 4.9], 0, 0.62, 0xb0834e, true, 0.62); fb(d, [14.12, 4.43, 14.43, 4.45], 0.32, 0.5, 0x3a2a1a); cont(d, [14.0, 4.45, 14.55, 4.9], 'Undelivered Box', 'package', 0.6);
  // ---- leasing office ----
  let c = roomCtx(F, rng, rooms.leasing.rect); keepDoor(c, rooms.leasing); for (const k of ['manager', 'office2']) c.reserved.push([rooms[k].at - 0.9, 0, rooms[k].at + 0.9, 1.4]);
  const z0 = c.zones[0]; put(c, z0, 'desk', { name: 'Leasing Desk', cat: 'leasing', col: 0x8a5a34, monitors: 2 }); put(c, z0, 'chair'); put(c, z0, 'couch', { col: 0x5a6a70 }); put(c, z0, 'rug', { col: 0x8a8478 }); put(c, z0, 'table'); put(c, z0, 'desk', { name: 'Leasing Desk', cat: 'leasing', col: 0x8a5a34 }); put(c, z0, 'chair'); put(c, z0, 'shelf', { name: 'Brochure Shelf', cat: 'leasing', cols: [0xe8e4da, 0x1a2450, 0xff7a5a] }); put(c, z0, 'plant'); put(c, z0, 'plant');
  hang(F, wordMat('leaselogo', 512, 256, '#26222a', [['The Placeholder', 50, 90, 52, '#ffffff'], ['Apartments', 50, 160, 34, '#ff8a7a']], '#ffffff'), 1.8, 0.9, 6.8, 1.75, 12.25 - WT - 0.012, [0, -1]);
  c = roomCtx(F, rng, rooms.manager.rect); c.reserved.push([3.0, 2.8, 5, 4]); put(c, c.zones[0], 'desk', { name: "Manager's Desk", cat: 'leasing', col: 0x4a3222, monitors: 2 }); put(c, c.zones[0], 'chair'); put(c, c.zones[0], 'shelf', { name: 'Filing Cabinet', cat: 'leasing' }); put(c, c.zones[0], 'plant');
  c = roomCtx(F, rng, rooms.office2.rect); c.reserved.push([0, 2.8, 2.0, 4]); put(c, c.zones[0], 'desk', { name: 'Desk', cat: 'leasing' }); put(c, c.zones[0], 'chair'); put(c, c.zones[0], 'boxes');
  c = roomCtx(F, rng, rooms.wash.rect); c.reserved.push([0.6, 1.8, 2.2, 3]); put(c, c.zones[0], 'toilet', null, ['v0', 'u1']); put(c, c.zones[0], 'sink', null, ['u0', 'v0', 'u1']);
  c = roomCtx(F, rng, rooms.janitor.rect); c.reserved.push([0.7, 1.8, 2.2, 3]); put(c, c.zones[0], 'shelf', { name: 'Janitor Shelf', cat: 'tools', cols: [0x3a8ad0, 0xe8d23a, 0xffffff] }); put(c, c.zones[0], 'boxes');
}

// ---------------- who is waiting ----------------
const HORDE = [[20, 1.5, 8.5, 2.5, 9.6], [8, 1, 6, 11.5, 16], [6, 10, 16, 9.5, 16], [14, 7.5, 8.6, 18, 46], [30, 19, 40, 3, 10.5], [12, 44, 57, 3, 10], [5, 1, 6, 18, 24], [14, 1, 6, 27, 45], [5, 10, 15, 18, 36], [16, 4, 54, 52.5, 54.5]]; // [how many, x1, x2, z1, z2]: lobby, lounge, elevators, south hall, gym, yoga, mail, retail, bikes, loading dock
function spawnGroundHorde(F, rng) {
  const Z = (x, z, type) => spawnEnt(F, { kind: 'zombie', type: type || rng.weighted(TENANT_WEIGHTS), male: rng.chance(0.5), x, z, seed: rng.int(1, 1e9) });
  const free = (x1, x2, z1, z2) => { for (let k = 0; k < 20; k++) { const x = lerp(x1, x2, rng.next()), z = lerp(z1, z2, rng.next()); if (!F.colliders.some((c) => x > c.x1 - 0.35 && x < c.x2 + 0.35 && z > c.z1 - 0.35 && z < c.z2 + 0.35)) return [x, z]; } return [(x1 + x2) / 2, (z1 + z2) / 2]; };
  const crowd = (n, x1, x2, z1, z2, type) => { for (let i = 0; i < n; i++) { const p = free(x1, x2, z1, z2); Z(p[0], p[1], type); } };
  for (const [n, ...r] of HORDE) crowd(Math.round(n * (G.settings.horde || 1)), ...r);
}
function spawnMezz(F, rng) {
  const Z = (x, z, type) => spawnEnt(F, { kind: 'zombie', type: type || rng.weighted(TENANT_WEIGHTS), male: rng.chance(0.5), x, z, seed: rng.int(1, 1e9) });
  spawnEnt(F, { kind: 'zombie', type: 'normie', look: 'agent', name: 'Leasing Agent', male: false, x: 5.2, z: 8.6, seed: 99, boss: true, hp: 220, maxhp: 220 });
  Z(4.2, 7.4, 'normie'); if (rng.chance(0.6)) Z(3, 2.6, 'programmer'); Z(15.7, 3.4); if (rng.chance(0.5)) Z(12.5, 4.0); if (rng.chance(0.5)) Z(10.4, 9.6);
}

// ============================================================
//  SW 4TH AVE, outside the lobby glass (looking west and north)
// ============================================================
function buildFourthAve(cbox, flat, tree) {
  const P = { plain: true }, R = new RNG(404), box = (x1, y1, z1, x2, y2, z2, c) => cbox(x1, y1, z1, x2, y2, z2, c, P);
  for (const z of [-84, -4]) flat(-82, z, -20, z + 62, 0.08, 0x8f8d84);
  // our sidewalk: wide pale slabs, dark joints; then a curb, the black bike lane, the road, the red bus lane, the far curb
  flat(-5, -95, 0.0, 66, 0.12, 0xaaa69c); for (let z = -94; z < 66; z += 1.8) flat(-5, z, 0, z + 0.03, 0.125, 0x6e6b64); for (const x of [-3.4, -1.7]) flat(x, -95, x + 0.03, 66, 0.125, 0x6e6b64);
  box(-5.25, 0, -95, -5, 0.14, 66, 0xbdb9ae); flat(-7.2, -95, -5.25, 66, 0.1, 0x2c2e31); flat(-17.6, -95, -7.2, 66, 0.1, 0x4a4d50); flat(-14.6, -95, -11.2, 66, 0.11, 0x8e3b40);
  for (let z = -94; z < 66; z += 6) flat(-9.3, z, -9.15, z + 2.6, 0.12, 0xe8e8e2); flat(-11.2, -95, -11.05, 66, 0.12, 0xe8e8e2); flat(-14.75, -95, -14.6, 66, 0.12, 0xe8e8e2); box(-17.85, 0, -95, -17.6, 0.14, 66, 0xbdb9ae); flat(-20.5, -95, -17.85, 66, 0.12, 0x9a978e);
  for (let i = 0; i < 11; i++) for (const z of [-8.5, -21]) flat(-17.2 + i * 1.1, z, -16.6 + i * 1.1, z + 3, 0.13, 0xe8e8e2); // crosswalks at the trail
  for (let i = 0; i < 260; i++) { const x = -5.3 - R.next() * 1.6, z = lerp(-60, 60, R.next()); flat(x, z, x + 0.12, z + 0.1, 0.13, R.pick([0x7a4a30, 0x8a5a38, 0x6a3a28])); } // leaves in the gutter
  // globe lamps, blue bike racks, bare young trees in square wells
  for (let z = -57; z < 60; z += 13) { box(-4.75, 0, z - 0.06, -4.63, 4.0, z + 0.06, 0x23303c); box(-4.98, 4.0, z - 0.29, -4.4, 4.5, z + 0.29, 0xf2f2ea); box(-4.88, 4.5, z - 0.19, -4.5, 4.62, z + 0.19, 0xe4e4dc); }
  for (const z of [-3, 1, 8.5, 11, 18]) { for (const o of [0, 0.75]) box(-4.6, 0, z + o, -4.54, 0.85, z + o + 0.06, 0x2c4c86); box(-4.6, 0.8, z, -4.54, 0.87, z + 0.81, 0x2c4c86); box(-4.6, 0.35, z, -4.54, 0.4, z + 0.81, 0x2c4c86); }
  const bare = (x, z, s) => { flat(x - 0.7, z - 0.7, x + 0.7, z + 0.7, 0.13, 0x3a2c22); box(x - 0.07 * s, 0, z - 0.07 * s, x + 0.07 * s, 2.6 * s, z + 0.07 * s, 0x5a4a40); for (let i = 0; i < 13; i++) { const a = i * 2.4 + R.next(), y0 = (1.3 + i * 0.13) * s, L = (0.7 + R.next() * 0.7) * s, n = 7, w = 0.05 * s; for (let k = 0; k < n; k++) { const q = (k + 0.5) / n * L, h = L / n * 0.75, u = w * (1.25 - k / n), cx = x + Math.cos(a) * q, cz = z + Math.sin(a) * q; box(cx - u - 0.05 * s, y0 + k * L * 0.2, cz - u, cx + u + 0.05 * s, y0 + k * L * 0.2 + h * 0.5, cz + u, 0x6a564a); if (k > 3 && R.chance(0.3)) box(cx - 0.06, y0 + k * L * 0.2 - 0.12, cz - 0.05, cx + 0.05, y0 + k * L * 0.2, cz + 0.06, 0x9a5a34); } } };
  for (let z = -55; z < 60; z += 9) { if (Math.abs(z + 14) > 9) bare(-4.1, z, 1); bare(-19.2, z + 4, 1.5); }
  const car = (x, z, c, lit) => { box(x - 0.95, 0.35, z - 2.3, x + 0.95, 1.0, z + 2.3, c); box(x - 0.82, 1.0, z - 1.3, x + 0.82, 1.6, z + 1.7, 0x23272c); box(x - 0.8, 1.55, z - 1.2, x + 0.8, 1.66, z + 1.6, c); for (const a of [-0.95, 0.8]) for (const b of [-1.6, 1.3]) box(x + a, 0, z + b, x + a + 0.15, 0.65, z + b + 0.65, 0x17181a); if (lit) for (const a of [-0.9, 0.55]) box(x + a, 0.75, z + 2.3, x + a + 0.35, 0.92, z + 2.33, 0xff2a20); };
  car(-8.3, -4, 0x5a6470, true); car(-8.2, 13, 0x23405e); car(-9.6, 24, 0xe4e4e0); car(-13, -34, 0x8a8f96, true); car(-8.4, -26, 0x9a2f28); // (all abandoned)
  // bus shelter across the road
  for (const z of [21, 27]) box(-18.9, 0, z, -18.7, 2.5, z + 0.18, 0x2350a0); box(-19.9, 2.5, 20.6, -18.2, 2.6, 27.6, 0x9ac0cc); box(-19.8, 0.45, 21.6, -19.4, 0.52, 26.6, 0x8a9096); for (let z = 12; z < 40; z += 0.35) if (z < 20 || z > 28) box(-18.05, 0.14, z, -18.0, 1.1, z + 0.05, 0xa8b4bc); box(-18.05, 1.08, 12, -18.0, 1.14, 20, 0xa8b4bc); box(-18.05, 1.08, 28, -18.0, 1.14, 40, 0xa8b4bc);
  // food carts, straight across from the front doors: red, grey, black, each with an awning and a lit menu
  [[-3.5, 0xc23324, 0x7a1f18], [3.2, 0x6c767c, 0x5a5048], [9.8, 0x26282b, 0x4a4a48], [16.0, 0x2f7a6a, 0x6a5a40]].forEach(([z, c, a], i) => {
    box(-25.6, 0.5, z, -22.6, 3.1, z + 5.6, c); box(-25.7, 3.1, z - 0.1, -21.2, 3.25, z + 5.7, a); box(-22.6, 1.5, z + 0.9, -22.55, 2.7, z + 4.2, 0xffe6b0); box(-22.55, 1.35, z + 0.8, -22.0, 1.42, z + 4.3, 0xb08a5a); box(-22.6, 0.5, z + 0.3, -22.5, 1.3, z + 5.2, i === 0 ? 0x7a2416 : 0xf2eeda); for (let k = 0; k < 8; k++) box(-22.5, 0.6 + (k & 1) * 0.35, z + 0.5 + (k >> 1) * 1.1, -22.48, 0.88 + (k & 1) * 0.35, z + 1.4 + (k >> 1) * 1.1, R.pick([0xe0902c, 0xd8563a, 0xe8c04a, 0x6a9a3a]));
    for (const o of [0.2, 5.3]) box(-21.4, 0, z + o, -21.3, 3.1, z + o + 0.1, 0x4a4038); box(-22.54, 2.2, z + 4.5, -22.5, 2.6, z + 5.3, 0xff3048); for (let k = 0; k < 9; k++) box(-21.25, 2.98, z + k * 0.62, -21.17, 3.06, z + k * 0.62 + 0.08, [0x4affa0, 0x5a8aff, 0xffe060][k % 3]);
  });
  // the tan two-story inn, the brick church, a white-finned office block, a big dawn redwood, a corner pub
  box(-42, 0, 27, -23, 6.6, 57, 0xc39b74); box(-43, 6.6, 26, -21.6, 7.0, 58, 0x5a4a42); for (let z = 29; z < 55; z += 4.6) for (const y of [0.9, 3.9]) { box(-23, y, z, -22.96, y + 1.7, z + 2.3, 0x2a3034); box(-23, y - 0.08, z - 0.08, -22.94, y, z + 2.38, 0xeae4d8); } box(-23, 0, 27, -21.8, 0.7, 57, 0xb48c66);
  box(-66, 0, -2, -48, 9, 22, 0x7e4436); for (let k = 0; k < 8; k++) box(-66 + k * 1.1, 9 + k, -2, -48 - k * 1.1, 10 + k, 22, 0x5a3a34); box(-48, 0, 5, -42, 17, 12, 0x86493a); for (let k = 0; k < 5; k++) box(-48 + k * 0.6, 17 + k * 1.6, 5 + k * 0.7, -42 - k * 0.6, 18.6 + k * 1.6, 12 - k * 0.7, 0x4a5a5c);
  box(-80, 0, 26, -50, 30, 55, 0x30363c); for (let z = 26.5; z < 55; z += 2.2) box(-50, 2, z, -49.7, 30, z + 0.9, 0xdfe2e2); for (let x = -79; x < -50; x += 2.2) { box(x, 2, 55, x + 0.9, 30, 55.3, 0xdfe2e2); box(x, 2, 25.7, x + 0.9, 30, 26, 0xdfe2e2); }
  box(-29.5, 0, -40.5, -28.5, 8, -39.5, 0x5a4438); for (let k = 0; k < 26; k++) { const s = (4.4 - k * 0.165) * (k % 2 ? 0.72 : 1); box(-29 - s, 4 + k * 0.95, -40 - s, -29 + s, 4.6 + k * 0.95, -40 + s, k % 3 ? 0x4a5a3a : 0x5a5038); }
  box(-46, 0, -34, -24, 7.5, -24, 0x54504a); box(-24, 0.5, -33, -23.9, 2.6, -25, 0xffd890); box(-24.6, 2.8, -34, -22.4, 3.0, -24, 0x26282b); box(-80, 0, -80, -40, 13, -52, 0x8a5444); box(-36, 0, -82, -22, 9, -56, 0x9a9488);
  // up the avenue: a curved white-banded office tower and a tall concrete grid; down it: blue glass
  for (let k = 0; k < 15; k++) { const s = Math.abs(k - 7) * 0; for (let j = 0; j < 5; j++) { const o = [6, 2, 0, 2, 6][j]; box(-78 + j * 9, k * 4, -232 - o * -1, -69 + j * 9, k * 4 + 2.0, -205 - o, 0xe2e6e8); box(-78 + j * 9 + 0.2, k * 4 + 2.0, -231 + o, -69 + j * 9 - 0.2, k * 4 + 4, -206 - o, 0x4c5a66); } }
  cbox(-64, 0, -330, -28, 92, -292, 0xcfcac0, { roof: 0x6a6a66 }); cbox(-80, 0, 74, -30, 50, 128, 0x7f9db8, { roof: 0x6a7a84 }); cbox(-150, 0, 80, -110, 66, 120, 0xd8d6ce);
}
