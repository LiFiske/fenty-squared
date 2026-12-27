'use strict';
// ============================================================
//  GROUND FIXTURES: gym machines and lobby pieces, from the Reference/Real photos. Used by ground.js.
//  Every collider is the same as before the rebuild (except bikes, which now collide along their length).
// ============================================================
const STEEL = 0xa4a8ac, GREENPAD = 0x1f5a3a, INK = 0x1a1b1e, AMBER = 0xe08a2a;
function blk(F, x1, z1, x2, z2, h, tag) { F.collider(x1, z1, x2, z2, h, tag || 'furn'); }
Object.assign(Shape.prototype, {
  // draw fn with everything turned by ang about an axis ('x' | 'y' | 'z') through (x, y, z)
  turn(x, y, z, axis, ang, fn) {
    const c = Math.cos(ang), s = Math.sin(ang), old = this.tf, rot = (p) => axis === 'x' ? [p[0], p[1] * c - p[2] * s, p[1] * s + p[2] * c] : axis === 'y' ? [p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c] : [p[0] * c - p[1] * s, p[0] * s + p[1] * c, p[2]];
    this.tf = (p, dir) => { let q = dir ? rot(p) : rot([p[0] - x, p[1] - y, p[2] - z]); if (!dir) q = [q[0] + x, q[1] + y, q[2] + z]; return old ? old(q, dir) : q; };
    fn(); this.tf = old;
  },
  ring(x, y, z, r, t, axis, col, mat = 'pMetal', n = 22, m = 6) { const p = []; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, u = Math.cos(a) * r, v = Math.sin(a) * r; p.push(axis === 'x' ? [x, y + u, z + v] : axis === 'y' ? [x + u, y, z + v] : [x + u, y + v, z]); } this.tube(p, t, col, mat, m); },
  disc(x, y, z, r, w, axis, col, mat = 'prop', m = 22) { const d = axis === 'x' ? [w / 2, 0, 0] : axis === 'y' ? [0, w / 2, 0] : [0, 0, w / 2]; this.tube([[x - d[0], y - d[1], z - d[2]], [x + d[0], y + d[1], z + d[2]]], r, col, mat, m); },
  screen(x1, y1, x2, y2, z, col) { this.grid(1, 1, (i, j) => [i ? x2 : x1, j ? y2 : y1, z], () => [0, 0, 1], col, 'glow'); },
  // smooth curve through a few points
  bend(pts, r, col, mat, m) { const out = [], n = 5; for (let i = 0; i < pts.length - 1; i++) { const a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(pts.length - 1, i + 2)]; for (let k = 0; k < n; k++) { const t = k / n; out.push([0, 1, 2].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t))); } } out.push(pts[pts.length - 1]); this.tube(out, r, col, mat, m); },
  // a cloud of n leaves, each `size` long
  foliage(x, y, z, rx, ry, n, size, cols, seed = 1) {
    const R = new RNG(seed * 977 + 5);
    for (let i = 0; i < n; i++) {
      const a = R.next() * 6.283, v = R.next() * 2 - 1, k = 0.45 + 0.55 * Math.sqrt(R.next()), h = Math.sqrt(1 - v * v), o = [Math.cos(a) * h, v, Math.sin(a) * h], c = [x + o[0] * rx * k, y + o[1] * ry * k, z + o[2] * rx * k];
      const t = a + (R.next() - 0.5) * 2.2, dr = 0.5 - R.next() * 1.1, d = [Math.cos(t), dr, Math.sin(t)], l = Math.hypot(...d), L = size * (0.7 + R.next() * 0.6), w = L * 0.3, sx = -Math.sin(t) * w, sz = Math.cos(t) * w, e = d.map((q) => q / l * L);
      const nn = [o[0] * 0.8, 0.75 + o[1] * 0.5, o[2] * 0.8], nl = Math.hypot(...nn), col = R.pick(cols), P = (I, J) => I === J ? [c[0] + e[0] * I, c[1] + e[1] * I, c[2] + e[2] * I] : [c[0] + e[0] * 0.5 + sx * (I ? 1 : -1), c[1] + e[1] * 0.5 + 0.012, c[2] + e[2] * 0.5 + sz * (I ? 1 : -1)];
      for (const g of [1, -1]) this.grid(1, 1, P, () => [nn[0] / nl * g, nn[1] / nl * g, nn[2] / nl * g], col, 'prop');
    }
  },
});
const LEAFY = [0x2e5a2c, 0x3b6b34, 0x274d28, 0x47773a];

// ---------------- gym ----------------
function treadmill(d, x, z0, dead) { // you run facing -z
  const F = d.F, s = shapeAt(F, x, z0), W = 0.85; blk(F, x, z0 + 0.25, x + W, z0 + 2.05, 0.18); for (const sx of [x, x + 0.77]) blk(F, sx, z0 + 0.25, sx + 0.08, z0 + 0.4, 1.3);
  s.box(0.03, 0.03, 0.3, W - 0.03, 0.15, 2.02, INK, 'prop', 0.02); s.box(0.12, 0.14, 0.6, W - 0.12, 0.185, 2.0, 0x101113, 'pLeather', 0.018); for (const a of [0.0, W - 0.115]) s.box(a, 0.1, 0.45, a + 0.115, 0.19, 2.04, STEEL, 'pMetal', 0.02, { seg: 2 });
  for (const a of [0.15, W - 0.165]) s.box(a, 0.18, 0.62, a + 0.015, 0.1865, 1.96, AMBER, 'prop', 0.001); s.box(0.0, 0.05, 1.97, W, 0.175, 2.06, 0x26272b, 'pGloss', 0.03, { seg: 2 });
  s.box(0.09, 0.05, 0.2, W - 0.09, 0.33, 0.66, 0x232428, 'pGloss', 0.07, { seg: 3 }); s.box(0.2, 0.31, 0.3, W - 0.2, 0.337, 0.5, 0x3a3c42, 'pGloss', 0.012);
  for (const a of [0.045, W - 0.045]) {
    s.bend([[a, 0.1, 0.98], [a, 0.17, 0.72], [a, 0.5, 0.46], [a, 0.86, 0.36], [a, 1.12, 0.42]], 0.036, STEEL, 'pMetal', 10); s.box(a - 0.022, 1.02, 0.36, a + 0.022, 1.15, 0.98, STEEL, 'pMetal', 0.02, { seg: 2 }); s.box(a - 0.036, 1.12, 0.4, a + 0.036, 1.19, 1.06, INK, 'pLeather', 0.032, { seg: 2 });
    for (const z of [0.5, 0.82]) s.disc(a, 1.085, z, 0.02, 0.054, 'x', 0xd0d4d8, 'pMetal', 10);
  }
  s.box(0.06, 1.05, 0.34, W - 0.06, 1.13, 0.5, INK, 'prop', 0.03, { seg: 2 }); s.tube([[0.1, 1.12, 0.62], [W - 0.1, 1.12, 0.62]], 0.017, INK, 'pLeather');
  s.turn(W / 2, 1.12, 0.36, 'x', -0.32, () => { s.box(0.1, 1.1, 0.33, W - 0.1, 1.56, 0.375, INK, 'pGloss', 0.02, { seg: 2 }); s.screen(0.16, 1.27, W - 0.16, 1.52, 0.377, dead ? 0x0c0d10 : 0x2a6ac0); if (!dead) { s.screen(0.18, 1.45, 0.42, 1.49, 0.3785, 0xdce8ff); s.screen(0.18, 1.3, W - 0.18, 1.31, 0.3785, 0x60d090); for (let i = 0; i < 5; i++) s.screen(0.2 + i * 0.09, 1.32, 0.25 + i * 0.09, 1.34 + [3, 5, 8, 6, 4][i] * 0.011, 0.3785, 0x8ac0ff); } for (let i = 0; i < 6; i++) s.disc(0.2 + i * 0.09, 1.19, 0.378, 0.016, 0.01, 'z', i === 2 ? 0xc03028 : 0x5a5e64, 'prop', 8); });
}
function bench(d, x, z, along) {
  const F = d.F, s = along ? shapeAt(F, x, z) : shapeAt(F, x, z + 0.34, 0, -1); if (along) blk(F, x, z, x + 0.34, z + 1.3, 0.5); else blk(F, x, z, x + 1.3, z + 0.34, 0.5);
  for (const [a, b] of [[0, 0.87], [0.91, 1.3]]) { s.box(0.02, 0.4, a + 0.01, 0.32, 0.43, b - 0.01, INK, 'prop', 0.008); s.box(0, 0.418, a, 0.34, 0.5, b, GREENPAD, 'pLeather', 0.03, { seg: 2, puff: 0.006 }); }
  s.bend([[0.17, 0.07, 0.08], [0.17, 0.2, 0.32], [0.17, 0.26, 0.6], [0.17, 0.2, 0.92], [0.17, 0.07, 1.2]], 0.034, STEEL, 'pMetal', 10); s.tube([[0.17, 0.24, 0.66], [0.17, 0.4, 0.76]], 0.03, STEEL); s.tube([[0.17, 0.22, 0.4], [0.17, 0.4, 0.22]], 0.018, STEEL); s.tube([[0.17, 0.2, 0.95], [0.17, 0.4, 1.1]], 0.018, INK, 'prop');
  for (const v of [0.08, 1.2]) { s.tube([[-0.05, 0.05, v], [0.39, 0.05, v]], 0.032, STEEL, 'pMetal', 10); for (const u of [-0.06, 0.4]) s.disc(u, 0.045, v, 0.044, 0.05, 'x', INK, 'pGloss', 12); } s.ball(0.215, 0.3, 0.66, 0.02, AMBER, 'pGloss', 8);
}
function plate(s, x, y, z, r, axis = 'x') { const o = axis === 'x' ? [0.03, 0] : [0, 0.03]; s.disc(x, y, z, r, 0.035, axis, INK, 'pGloss', 24); s.disc(x, y, z, r * 0.62, 0.042, axis, 0x34363b, 'prop', 20); s.disc(x, y, z, 0.035, 0.056, axis, 0xc0c4c8, 'pMetal', 10); }
function smithMachine(d, x, z) { // backs onto the wall at z (south)
  const F = d.F, s = shapeAt(F, x, z), P = 0.05; for (const [a, b] of [[0, 0], [1.5, 0], [0, -1.15], [1.5, -1.15]]) blk(F, x + a, z - 0.12 + b, x + a + 0.1, z - 0.02 + b, 2.3);
  for (const a of [P, 1.5 + P]) {
    for (const v of [-0.07, -1.22]) { s.tube([[a, 0.05, v], [a, 2.16, v]], 0.042, STEEL, 'pMetal', 10); s.box(a - 0.06, 0, v - 0.08, a + 0.06, 0.05, v + 0.05, INK, 'prop', 0.012); }
    s.tube([[a, 0.06, -0.07], [a, 0.06, -1.22]], 0.034, STEEL); s.bend([[a, 2.14, -0.07], [a, 2.3, -0.3], [a, 2.34, -0.64], [a, 2.3, -1.0], [a, 2.14, -1.22]], 0.036, STEEL, 'pMetal', 10);
    s.tube([[a, 0.1, -0.88], [a, 2.28, -0.88]], 0.013, 0xdadde0); s.tube([[a + 0.02, 0.1, -0.8], [a + 0.02, 2.28, -0.8]], 0.004, INK, 'prop', 5); s.box(a - 0.045, 1.16, -0.93, a + 0.045, 1.28, -0.83, INK, 'prop', 0.015); s.disc(a, 2.2, -0.8, 0.055, 0.03, 'x', INK, 'pGloss', 14);
    for (let i = 0; i < 9; i++) s.disc(a, 0.5 + i * 0.17, -1.22, 0.012, 0.1, 'x', INK, 'prop', 6); for (const [y, r] of [[0.42, 0.21], [0.92, 0.17]]) { const g = a < 1 ? -1 : 1; s.tube([[a, y, -0.07], [a + g * 0.17, y, -0.07]], 0.015, 0xc0c4c8); plate(s, a + g * 0.08, y, -0.09, r); plate(s, a + g * 0.13, y, -0.09, r * 0.92); }
  }
  for (const v of [-0.07, -1.22]) s.bend([[P, 2.1, v], [0.3, 2.34, v], [0.8, 2.44, v], [1.3, 2.34, v], [1.55, 2.1, v]], 0.036, STEEL, 'pMetal', 10); s.tube([[P, 0.3, -0.07], [1.55, 0.3, -0.07]], 0.03, STEEL);
  s.tube([[-0.35, 1.22, -0.88], [1.95, 1.22, -0.88]], 0.014, 0xd0d4d8, 'pMetal', 10); for (const a of [-0.13, 1.73]) plate(s, a, 1.22, -0.88, 0.22); for (const a of [-0.19, 1.79]) plate(s, a, 1.22, -0.88, 0.17); for (const a of [0.25, 1.05]) s.tube([[a, 1.22, -0.88], [a + 0.3, 1.22, -0.88]], 0.0155, 0x7a7e84, 'prop', 8);
  bench(d, x + 0.62, z - 1.75, true);
}
let _stackN = 0;
function stackMachine(d, x, z, kind = _stackN++ % 3) { // weight tower with a seat: 0 leg extension, 1 pulldown, 2 chest press
  const F = d.F, s = shapeAt(F, x, z), rod = 0xd0d4d8; blk(F, x, z, x + 0.42, z + 0.7, 1.75); blk(F, x + 0.55, z + 0.1, x + 1.05, z + 0.6, 0.52);
  for (const v of [0, 0.6]) s.box(-0.02, 0, v, 0.44, 1.75, v + 0.1, STEEL, 'pMetal', 0.045, { v: true, seg: 2 }); s.box(0.0, 0.06, 0.09, 0.06, 1.72, 0.61, 0x26272c, 'prop', 0.012); s.box(0.02, 1.62, 0.08, 0.4, 1.76, 0.62, INK, 'pGloss', 0.03, { seg: 2 }); s.box(0.02, 0, 0.08, 0.4, 0.09, 0.62, INK, 'prop', 0.01); s.box(-0.004, 0.35, 0.335, 0.002, 1.5, 0.365, AMBER, 'prop', 0.001);
  for (let i = 0; i < 13; i++) s.box(0.12, 0.1 + i * 0.062, 0.16, 0.38, 0.157 + i * 0.062, 0.54, 0x1e1f23, 'prop', 0.006); s.disc(0.385, 0.44, 0.35, 0.012, 0.05, 'x', AMBER, 'pGloss', 8); for (const v of [0.22, 0.48]) s.tube([[0.25, 0.1, v], [0.25, 1.64, v]], 0.01, rod); s.tube([[0.25, 0.9, 0.35], [0.25, 1.64, 0.35]], 0.005, INK, 'prop', 5);
  s.bend([[0.42, 0.08, 0.35], [0.62, 0.08, 0.35], [0.95, 0.1, 0.35], [1.12, 0.05, 0.35]], 0.036, STEEL, 'pMetal', 10); s.tube([[1.1, 0.045, 0.05], [1.1, 0.045, 0.65]], 0.032, STEEL, 'pMetal', 10); s.tube([[0.76, 0.1, 0.35], [0.8, 0.44, 0.35]], 0.034, STEEL, 'pMetal', 10);
  s.box(0.57, 0.42, 0.13, 1.05, 0.52, 0.57, GREENPAD, 'pLeather', 0.035, { seg: 2, puff: 0.008 }); if (kind !== 1) s.turn(0.58, 0.5, 0.35, 'z', 0.2, () => { s.box(0.5, 0.52, 0.14, 0.58, 1.14, 0.56, GREENPAD, 'pLeather', 0.035, { seg: 2, puff: 0.008 }); s.tube([[0.48, 0.2, 0.35], [0.48, 1.05, 0.35]], 0.026, STEEL); });
  for (const v of [0.08, 0.62]) s.bend([[0.66, 0.36, v], [0.74, 0.42, v], [0.74, 0.58, v], [0.84, 0.63, v]], 0.015, INK, 'pLeather');
  if (kind === 0) { s.disc(1.06, 0.42, 0.35, 0.05, 0.4, 'z', STEEL, 'pMetal', 14); s.tube([[1.06, 0.42, 0.35], [1.14, 0.14, 0.35]], 0.024, STEEL); for (const y of [0.16, 0.56]) s.disc(1.14, y, 0.35, 0.055, 0.6, 'z', INK, 'pLeather', 14); s.tube([[1.08, 0.44, 0.35], [1.14, 0.56, 0.35]], 0.02, STEEL); s.ball(1.06, 0.42, 0.1, 0.022, AMBER, 'pGloss', 8); }
  if (kind === 1) { s.bend([[0.2, 1.74, 0.35], [0.3, 2.1, 0.35], [0.6, 2.2, 0.35], [0.86, 2.14, 0.35]], 0.034, STEEL, 'pMetal', 10); s.disc(0.84, 2.1, 0.35, 0.05, 0.03, 'z', INK, 'pGloss', 14); s.tube([[0.88, 2.1, 0.35], [0.88, 1.84, 0.35]], 0.005, INK, 'prop', 5); s.tube([[0.8, 1.74, -0.12], [0.86, 1.82, 0.02], [0.86, 1.82, 0.68], [0.8, 1.74, 0.82]], 0.015, rod); for (const v of [[-0.12, 0.02], [0.68, 0.82]]) s.tube([[v[0] < 0 ? 0.8 : 0.86, v[0] < 0 ? 1.74 : 1.82, v[0]], [v[0] < 0 ? 0.86 : 0.8, v[0] < 0 ? 1.82 : 1.74, v[1]]], 0.019, INK, 'pLeather'); s.disc(0.98, 0.66, 0.35, 0.055, 0.5, 'z', INK, 'pLeather', 14); s.tube([[0.98, 0.48, 0.35], [0.98, 0.66, 0.35]], 0.018, STEEL); }
  if (kind === 2) { s.tube([[0.3, 1.55, 0.0], [0.62, 1.5, 0.0], [0.62, 1.5, 0.7], [0.3, 1.55, 0.7]], 0.026, STEEL); for (const v of [0.0, 0.7]) { s.bend([[0.62, 1.5, v], [0.72, 1.25, v], [0.86, 1.02, v]], 0.024, STEEL); s.tube([[0.86, 1.02, v], [0.86, 1.02, v ? 0.58 : 0.12]], 0.019, INK, 'pLeather'); s.disc(0.62, 1.5, v, 0.04, 0.07, 'z', INK, 'pGloss', 12); } }
}
function spinBike(d, x, z) { // rider faces -z
  const F = d.F, s = shapeAt(F, x, z), c = 0.3, K = 0x24262a; blk(F, x + 0.26, z, x + 0.34, z + 1.1, 0.9);
  for (const v of [0.05, 1.07]) { s.tube([[0.06, 0.045, v], [0.54, 0.045, v]], 0.03, K, 'prop', 10); for (const u of [0.07, 0.53]) s.disc(u, 0.03, v, 0.032, 0.05, 'x', INK, 'pGloss', 10); }
  s.tube([[c, 0.06, 0.05], [c, 0.2, 0.32], [c, 0.24, 0.62], [c, 0.06, 1.07]], 0.03, K, 'prop', 10); s.tube([[c, 0.24, 0.62], [c, 0.66, 0.79]], 0.036, K, 'prop', 10); s.tube([[c, 0.6, 0.77], [c, 0.92, 0.88]], 0.021, 0xd0d4d8); s.tube([[c, 0.24, 0.6], [c, 0.72, 0.3], [c, 0.86, 0.24]], 0.034, K, 'prop', 10); s.tube([[c, 0.8, 0.26], [c, 1.06, 0.16]], 0.021, 0xd0d4d8);
  s.disc(c, 0.36, 0.26, 0.225, 0.03, 'x', 0xc4c8cc, 'pMetal', 30); s.disc(c, 0.36, 0.26, 0.16, 0.042, 'x', INK, 'pGloss', 24); s.box(c + 0.03, 0.26, 0.24, c + 0.06, 0.42, 0.68, INK, 'pGloss', 0.014, { seg: 2 }); // flywheel, chain guard
  s.disc(c, 0.3, 0.6, 0.07, 0.13, 'x', 0x7a7e84, 'pMetal', 16); for (const g of [-1, 1]) { s.tube([[c + g * 0.075, 0.3, 0.6], [c + g * 0.08, 0.3 - g * 0.12, 0.6 + g * 0.11]], 0.012, 0xb4b8bc); s.box(c + g * 0.13 - 0.05, 0.285 - g * 0.12, 0.56 + g * 0.11, c + g * 0.13 + 0.05, 0.312 - g * 0.12, 0.65 + g * 0.11, INK, 'prop', 0.008); }
  s.loft([[0.905, c, 0.86, 0.02, 0.1], [0.93, c, 0.87, 0.05, 0.14], [0.955, c, 0.88, 0.075, 0.135], [0.975, c, 0.89, 0.06, 0.11], [0.98, c, 0.89, 0, 0]], INK, 'pLeather', 18); s.tube([[c, 0.965, 0.71], [c, 0.95, 0.84]], 0.024, INK, 'pLeather');
  s.tube([[c - 0.2, 1.12, -0.02], [c - 0.21, 1.08, 0.12], [c - 0.1, 1.07, 0.17], [c + 0.1, 1.07, 0.17], [c + 0.21, 1.08, 0.12], [c + 0.2, 1.12, -0.02]], 0.017, INK, 'pLeather'); s.tube([[c - 0.08, 1.07, 0.16], [c - 0.05, 1.16, -0.02], [c + 0.05, 1.16, -0.02], [c + 0.08, 1.07, 0.16]], 0.015, INK, 'pLeather');
  s.box(c - 0.05, 1.1, 0.12, c + 0.05, 1.18, 0.14, INK, 'pGloss', 0.006); s.screen(c - 0.04, 1.115, c + 0.04, 1.17, 0.1415, 0x3a5a4a); s.ball(c, 0.68, 0.84, 0.022, 0xe8c030, 'pGloss', 8); s.ball(c, 0.86, 0.295, 0.02, 0xe8c030, 'pGloss', 8); s.disc(c, 0.76, 0.33, 0.018, 0.03, 'z', 0xc03028, 'pGloss', 8);
}
function dumbbellRack(d) {
  const F = d.F, s = shapeAt(F, 29.2, 11.3); blk(F, 29.2, 11.3, 33.2, 11.88, 0.95);
  for (const x of [0.12, 2, 3.88]) { s.tube([[x, 0.04, 0.02], [x, 0.04, 0.55]], 0.03, INK, 'prop'); s.tube([[x, 0.04, 0.46], [x, 0.98, 0.46]], 0.034, STEEL, 'pMetal', 10); s.tube([[x, 0.28, 0.44], [x, 0.24, 0.08]], 0.02, STEEL); s.tube([[x, 0.7, 0.44], [x, 0.64, 0.06]], 0.02, STEEL); }
  for (const [y, z] of [[0.26, 0.02], [0.66, 0.02], [0.92, 0.32]]) { s.box(0.02, y, z, 3.98, y + 0.03, z + 0.05, INK, 'prop', 0.008); s.box(0.02, y + 0.03, z + 0.17, 3.98, y + 0.06, z + 0.22, INK, 'prop', 0.008); }
  for (const [y, z, r0] of [[0.3, 0.13, 0.075], [0.7, 0.13, 0.055], [0.96, 0.43, 0.045]]) for (let k = 0; k < 9; k++) { const x = 0.24 + k * 0.44, r = r0 + k * 0.004; s.tube([[x - 0.12, y + r + 0.02, z], [x + 0.12, y + r + 0.02, z]], 0.013, 0xc4c8cc, 'pMetal', 8); for (const g of [-1, 1]) { s.disc(x + g * 0.115, y + r + 0.02, z, r, 0.075, 'x', INK, 'prop', 8); s.disc(x + g * 0.153, y + r + 0.02, z, r * 0.55, 0.004, 'x', 0x8a8e92, 'prop', 8); } }
}
function storageWall(d) { // frame of trays: exercise balls, medicine balls, kettlebells, rollers, sandbags
  const F = d.F, X = 20.4, Z = 11.35, s = shapeAt(F, X, Z), W = 3.4, D = 0.53; blk(F, X, Z, X + W, Z + D, 1.9);
  for (const x of [0.04, 1.7, W - 0.04]) { for (const z of [0.05, D - 0.05]) s.box(x - 0.04, 0, z - 0.04, x + 0.04, 1.9, z + 0.04, 0x7a7e84, 'pMetal', 0.008, { v: true }); for (const y of [0.3, 0.75, 1.2, 1.6]) for (const z of [0.092]) s.disc(x, y + 0.08, 0.008, 0.012, 0.01, 'z', 0xd4d8dc, 'pMetal', 8); }
  for (const y of [0.1, 0.55, 1.0, 1.42]) { s.box(0.02, y, 0.03, W - 0.02, y + 0.025, D - 0.02, 0x2a2c30, 'prop', 0.005); s.box(0.02, y, 0.02, W - 0.02, y + 0.07, 0.04, 0x2a2c30, 'prop', 0.005); }
  const kb = (x, y, r, tint) => { s.ball(x, y + r * 0.92, 0.27, r, 0x1c1d20, 'prop', 14, 0.95); s.disc(x, y + 0.006, 0.27, r * 0.6, 0.012, 'y', 0x1c1d20, 'prop', 14); s.bend([[x - r * 0.62, y + r * 1.55, 0.27], [x - r * 0.72, y + r * 2.3, 0.27], [x, y + r * 2.7, 0.27], [x + r * 0.72, y + r * 2.3, 0.27], [x + r * 0.62, y + r * 1.55, 0.27]], 0.014, tint || 0xd0d4d8, 'pMetal', 8); };
  for (let k = 0; k < 8; k++) kb(0.24 + k * 0.42, 0.125, 0.1 + (k % 4) * 0.006); for (let k = 0; k < 4; k++) kb(0.22 + k * 0.38, 0.575, 0.08, k === 1 ? 0xe07028 : 0);
  for (let k = 0; k < 3; k++) { const x = 2.0 + k * 0.45; s.tube([[x, 0.69, 0.08], [x, 0.69, 0.46]], 0.11, 0x24262b, 'pLeather', 14); s.disc(x, 0.69, 0.07, 0.085, 0.01, 'z', 0x3a3d44, 'prop', 14); } // sandbags
  s.tube([[0.2, 1.105, 0.27], [0.8, 1.105, 0.27]], 0.075, 0xe0682a, 'prop', 16); for (let i = 0; i < 8; i++) s.ring(0.24 + i * 0.075, 1.105, 0.27, 0.075, 0.009, 'x', 0xc05620, 'prop', 14, 4); s.tube([[0.95, 1.1, 0.27], [1.5, 1.1, 0.27]], 0.07, INK, 'prop', 16);
  for (let k = 0; k < 4; k++) s.ball(1.98 + k * 0.36, 1.17, 0.27, 0.14, [0x2a2c30, 0x34363c, 0x26282c, 0x5a2a24][k], 'pLeather', 16); for (let k = 0; k < 3; k++) s.ball(0.42 + k * 0.62, 1.7, 0.29, 0.255, [0x6a6a68, 0x4e4f52, 0x77756e][k], 'pLeather', 22); s.ball(2.35, 1.6, 0.27, 0.15, 0x2c2e32, 'pLeather', 16); s.ball(2.8, 1.6, 0.27, 0.15, 0x3a3c40, 'pLeather', 16);
}
function gymRig(d) { // monkey bars with a heavy bag, rings and straps
  const F = d.F, s = shapeAt(F, 0, 0), P = 0x8c9094; for (const z of [5.4, 7.3]) for (const x of [18.6, 23.6]) { blk(F, x, z, x + 0.1, z + 0.1, 2.35); s.box(x, 0.02, z, x + 0.1, 2.36, z + 0.1, P, 'pMetal', 0.012, { v: true }); s.box(x - 0.1, 0, z - 0.1, x + 0.2, 0.025, z + 0.2, 0x2a2c30, 'prop', 0.006); for (let i = 0; i < 6; i++) s.disc(x + 0.05, 0.4 + i * 0.32, z - 0.002, 0.012, 0.012, 'z', INK, 'prop', 8); }
  for (const z of [5.4, 7.3]) { s.box(18.5, 2.35, z, 23.8, 2.49, z + 0.1, P, 'pMetal', 0.012); for (let i = 0; i < 17; i++) for (const y of [2.42]) s.disc(18.7 + i * 0.306, y, z + (z < 6 ? 0.102 : -0.002), 0.02, 0.014, 'z', 0xd8dce0, 'pMetal', 8); }
  for (const x of [18.6, 21.1, 23.6]) s.box(x, 2.36, 5.45, x + 0.1, 2.46, 7.35, P, 'pMetal', 0.01); for (let k = 0; k <= 12; k++) s.tube([[18.85 + k * 0.38, 2.38, 5.48], [18.85 + k * 0.38, 2.38, 7.32]], 0.016, INK, 'prop', 8);
  blk(F, 21.02, 6.22, 21.38, 6.58, 1.8); const bx = 21.2, bz = 6.4; s.loft([[0.7, bx, bz, 0, 0], [0.705, bx, bz, 0.12, 0.12], [0.75, bx, bz, 0.185, 0.185], [0.82, bx, bz, 0.2, 0.2], [1.74, bx, bz, 0.2, 0.2], [1.77, bx, bz, 0.19, 0.19], [1.775, bx, bz, 0, 0]], 0x141518, 'pLeather', 22); s.loft([[1.62, bx, bz, 0.203, 0.203], [1.69, bx, bz, 0.203, 0.203]], 0x2c2e33, 'pLeather', 22); for (let i = 0; i < 4; i++) s.box(bx - 0.05, 0.95 + i * 0.13, bz - 0.206, bx + 0.05, 0.965 + i * 0.13, bz - 0.196, AMBER, 'prop', 0.001);
  for (let i = 0; i < 4; i++) { const a = i / 4 * 6.283 + 0.78; s.tube([[bx + Math.cos(a) * 0.19, 1.7, bz + Math.sin(a) * 0.19], [bx, 2.14, bz]], 0.009, INK, 'prop', 6); } s.tube([[bx, 2.14, bz], [bx, 2.37, bz]], 0.012, 0xb4b8bc);
  for (const z of [6.0, 6.5]) { s.tube([[23.0, 2.36, z], [23.0, 1.78, z]], 0.008, INK, 'prop', 5); s.ring(23.0, 1.67, z, 0.1, 0.014, 'x', 0xc09a64, 'pWood', 20, 8); } for (const z of [5.75, 5.95]) { s.tube([[19.3, 2.36, 5.85], [19.3, 1.3, z]], 0.01, 0xe0b828, 'prop', 5); s.tube([[19.25, 1.27, z], [19.38, 1.27, z]], 0.016, INK, 'pLeather'); }
}
function bigTire(d, x, z) { const F = d.F, s = shapeAt(F, x, z), K = 0x1a1b1d; blk(F, x - 0.5, z - 0.5, x + 0.5, z + 0.5, 0.36); s.loft([[0.05, 0, 0, 0.33, 0.33], [0.02, 0, 0, 0.42, 0.42], [0.03, 0, 0, 0.5, 0.5], [0.08, 0, 0, 0.53, 0.53], [0.28, 0, 0, 0.53, 0.53], [0.33, 0, 0, 0.5, 0.5], [0.345, 0, 0, 0.42, 0.42], [0.31, 0, 0, 0.33, 0.33], [0.24, 0, 0, 0.29, 0.29], [0.12, 0, 0, 0.29, 0.29], [0.05, 0, 0, 0.33, 0.33]], K, 'prop', 32); for (let i = 0; i < 20; i++) s.turn(0, 0, 0, 'y', i / 20 * 6.283, () => { for (const g of [0, 1]) s.turn(0, 0.1 + g * 0.16, 0.53, 'z', g ? 0.5 : -0.5, () => s.box(-0.028, 0.02 + g * 0.16, 0.5, 0.028, 0.185 + g * 0.16, 0.56, 0x232427, 'prop', 0.008)); }); }
function steelBin(d, x, z) { const F = d.F, s = shapeAt(F, x, z); blk(F, x - 0.18, z - 0.18, x + 0.18, z + 0.18, 0.85); s.loft([[0, 0, 0, 0.19, 0.19], [0.03, 0, 0, 0.19, 0.19], [0.03, 0, 0, 0.2, 0.2], [0.8, 0, 0, 0.2, 0.2], [0.84, 0, 0, 0.19, 0.19], [0.85, 0, 0, 0.06, 0.06], [0.835, 0, 0, 0, 0]], 0xc4c8cc, 'pMetal', 28, { v: true }); for (const g of [-1, 1]) s.box(-0.09, 0.56, g * 0.196 - 0.006, 0.09, 0.67, g * 0.196 + 0.006, 0x0c0d0f, 'pGloss', 0.004); s.foliage(0, 0.88, 0, 0.03, 0.03, 4, 0.12, [0xf6f6f2]); }
function bottleFiller(d) { const F = d.F, s = shapeAt(F, 17 + WT, 9.92, 0, -1); blk(F, 17.1, 9.62, 17.4, 9.92, 1.1); s.box(-0.04, 0.95, 0, 0.34, 1.5, 0.1, 0xb8bcc0, 'pMetal', 0.012); s.box(0.03, 1.02, 0.1, 0.27, 1.32, 0.104, 0x26282c, 'pGloss', 0.002); s.screen(0.11, 1.4, 0.19, 1.43, 0.102, 0x50e090); s.loft([[0.6, 0.15, 0.17, 0.1, 0.1, 4], [0.7, 0.15, 0.17, 0.2, 0.16, 5], [0.9, 0.15, 0.17, 0.2, 0.165, 5], [0.905, 0.15, 0.17, 0.17, 0.14, 4], [0.86, 0.15, 0.17, 0.08, 0.06]], 0xc4c8cc, 'pMetal', 24); s.tube([[0.06, 0.9, 0.05], [0.06, 0.96, 0.08], [0.08, 0.96, 0.12]], 0.012, 0xd4d8dc); }
function vent(F, x, z, y) { const s = shapeAt(F, x, z); s.box(-0.3, y - 0.014, -0.3, 0.3, y - 0.002, 0.3, 0xd8d6d0, 'prop', 0.004); for (let i = 0; i < 6; i++) s.box(-0.24, y - 0.019, -0.22 + i * 0.08, 0.24, y - 0.013, -0.185 + i * 0.08, 0x54524e, 'prop', 0.001); }
function boardWall(s, x1, y1, x2, y2, col, relief, seed, skip) { // staggered boards, some standing prouder than others
  const R = new RNG(seed); for (let y = y1; y < y2 - 0.02; y += 0.17) { let x = x1; while (x < x2 - 0.01) { const L = Math.min(x2 - x, 0.45 + R.next() * 0.9), top = Math.min(y2, y + 0.165), e = x2 - x - L < 0.2 ? x2 : x + L; if (!skip || !(x > skip[0] && e < skip[2] && y > skip[1] && top < skip[3])) s.box(x, y, 0, e - 0.004, top, 0.006 + R.next() * relief, shadeHex(col, 0.75 + R.next() * 0.55), 'pWood', 0.004); x = e; } }
}

// ---------------- lobby ----------------
function plantPot(F, x, z, h, white) { // fiddle-leaf fig or ficus in a tapered pot
  const s = shapeAt(F, x, z), n = Math.round(x * 7 + z * 13), fig = n % 2, pc = white === false ? 0x3a3a3a : 0xdedbd2; blk(F, x - 0.2, z - 0.2, x + 0.2, z + 0.2, 1.4);
  s.loft([[0, 0, 0, 0.17, 0.17], [0.03, 0, 0, 0.19, 0.19], [0.46, 0, 0, 0.235, 0.235], [0.5, 0, 0, 0.23, 0.23], [0.5, 0, 0, 0.21, 0.21], [0.45, 0, 0, 0.205, 0.205]], pc, 'prop', 26); s.loft([[0.45, 0, 0, 0.207, 0.207], [0.455, 0, 0, 0, 0]], 0x2e2118, 'prop', 18);
  const bark = 0x6a5440; s.bend([[0, 0.44, 0], [0.03, h * 0.35, 0.02], [-0.02, h * 0.6, 0], [0.02, h * 0.85, -0.02]], 0.018, bark, 'pWood', 7); for (const [a, b] of [[0.6, 0.45], [2.7, 0.52], [4.6, 0.6]]) s.tube([[0, h * b, 0], [Math.cos(a) * 0.17, h * (b + 0.2), Math.sin(a) * 0.17]], 0.01, bark, 'pWood', 6);
  if (fig) s.foliage(0, h * 0.72, 0, 0.3, h * 0.27, 60, 0.26, [0x2a5230, 0x356238, 0x234628], n); else s.foliage(0, h * 0.7, 0, 0.36, h * 0.3, 260, 0.11, LEAFY, n);
}
function roundPlanter(F, x, z) { // planter with a ring bench and a small tree
  const s = shapeAt(F, x, z); blk(F, x - 0.95, z - 0.95, x + 0.95, z + 0.95, 0.5); blk(F, x - 0.5, z - 0.5, x + 0.5, z + 0.5, 1.5);
  s.loft([[0, 0, 0, 0.88, 0.88], [0.38, 0, 0, 0.94, 0.94], [0.4, 0, 0, 0.7, 0.7]], 0x2b2927, 'prop', 40); s.loft([[0.41, 0, 0, 0.6, 0.6], [0.4, 0, 0, 1.13, 1.13], [0.415, 0, 0, 1.15, 1.15], [0.485, 0, 0, 1.15, 1.15], [0.5, 0, 0, 1.135, 1.135], [0.5, 0, 0, 0.6, 0.6]], 0xc89a5e, 'pWood', 48); for (let i = 0; i < 10; i++) s.turn(0, 0, 0, 'y', i / 10 * 6.283, () => s.box(0.64, 0.4995, -0.003, 1.13, 0.5012, 0.003, 0x7a5830, 'prop', 0.0005));
  s.loft([[0.4, 0, 0, 0.6, 0.6], [0.78, 0, 0, 0.64, 0.64], [0.8, 0, 0, 0.63, 0.63], [0.8, 0, 0, 0.57, 0.57], [0.74, 0, 0, 0.56, 0.56]], 0x3a3735, 'prop', 36); s.loft([[0.75, 0, 0, 0.57, 0.57], [0.77, 0, 0, 0.2, 0.2], [0.78, 0, 0, 0, 0]], 0x33241a, 'prop', 24, { lump: 0.02 });
  s.bend([[0, 0.74, 0], [0.05, 1.3, 0.03], [-0.04, 1.9, 0], [0.03, 2.5, 0.04]], 0.04, 0x5e4a36, 'pWood', 9); for (const [a, b, c] of [[0.4, 1.5, 2.1], [2.0, 1.7, 2.4], [3.7, 1.6, 2.2], [5.2, 1.9, 2.7]]) s.tube([[0, b, 0], [Math.cos(a) * 0.45, c, Math.sin(a) * 0.45]], 0.016, 0x5e4a36, 'pWood', 6);
  s.foliage(0, 2.35, 0, 0.85, 0.85, 900, 0.13, LEAFY, 12); for (let i = 0; i < 9; i++) { const a = i * 0.7; s.leaves(Math.cos(a) * 0.4, Math.sin(a) * 0.4, 0.76, 7, 0.35); }
}
function loungeChair(F, x, z, ang) { // bent-wood tub chair; its back is on the far side from the table
  const s = shapeAt(F, x, z, Math.cos(ang), -Math.sin(ang)), wd = 0xb58654; blk(F, x - 0.28, z - 0.28, x + 0.28, z + 0.28, 0.5);
  const A = 2.15, top = (t) => 0.62 + 0.2 * Math.pow(Math.max(0, Math.cos(t * 0.62)), 2.2), rad = (y) => 0.3 + (y - 0.4) * 0.17, n = 26;
  for (const g of [1, -1]) s.grid(n, 3, (i, j) => { const t = (i / n * 2 - 1) * A, y = lerp(0.41, top(t), j / 3), r = rad(y) + g * 0.009; return [Math.sin(t) * r, y, Math.cos(t) * r]; }, (i) => { const t = (i / n * 2 - 1) * A; return [Math.sin(t) * g, 0, Math.cos(t) * g]; }, wd, 'pWood');
  const rim = []; for (let i = 0; i <= n; i++) { const t = (i / n * 2 - 1) * A, y = top(t), r = rad(y); rim.push([Math.sin(t) * r, y, Math.cos(t) * r]); } s.tube(rim, 0.014, wd, 'pWood', 8); for (const t of [-A, A]) { const r = rad(0.62); s.tube([[Math.sin(t) * 0.3, 0.41, Math.cos(t) * 0.3], [Math.sin(t) * r, 0.63, Math.cos(t) * r]], 0.015, wd, 'pWood', 8); }
  s.loft([[0.385, 0, 0, 0, 0], [0.385, 0, 0, 0.29, 0.29], [0.41, 0, 0, 0.3, 0.3], [0.41, 0, 0, 0, 0]], wd, 'pWood', 26); s.loft([[0.41, 0, -0.01, 0.27, 0.27], [0.43, 0, -0.01, 0.285, 0.285], [0.47, 0, -0.01, 0.275, 0.275], [0.485, 0, -0.01, 0.2, 0.2], [0.49, 0, -0.01, 0, 0]], 0xa89478, 'pFabric', 26);
  for (const [u, v] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) s.tube([[u * 0.19, 0.4, v * 0.18], [u * 0.29, 0.005, v * 0.28]], 0.018, wd, 'pWood', 8);
}
function seatGroup(F, x, z, n, r) {
  const s = shapeAt(F, x, z), R = r + 0.55; s.loft([[0, 0, 0, R, R], [0.01, 0, 0, R, R], [0.013, 0, 0, R - 0.01, R - 0.01], [0.013, 0, 0, 0, 0]], 0x6c685e, 'pFabric', 48); for (const [a, b] of [[0.94, 0x3c3e40], [0.72, 0x8a8474], [0.45, 0x4c5054]]) s.loft([[0.0134, 0, 0, R * a, R * a], [0.0138, 0, 0, R * a - 0.05, R * a - 0.05]], b, 'pFabric', 44);
  s.loft([[0, 0, 0, 0.29, 0.29], [0.38, 0, 0, 0.19, 0.19]], 0x17181a, 'pMetal', 6); s.loft([[0.39, 0, 0, 0, 0], [0.39, 0, 0, 0.43, 0.43], [0.4, 0, 0, 0.44, 0.44], [0.43, 0, 0, 0.44, 0.44], [0.44, 0, 0, 0.43, 0.43], [0.44, 0, 0, 0, 0]], 0x202226, 'pGloss', 40); s.mug(0.12, 0.08, 0.441, 0xd8d2c4); s.box(-0.24, 0.441, -0.14, -0.04, 0.447, 0.12, 0xb85a48, 'pGloss', 0.002);
  blk(F, x - 0.36, z - 0.36, x + 0.36, z + 0.36, 0.45); for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * Math.PI * 2; loungeChair(F, x + Math.sin(a) * r, z + Math.cos(a) * r, a); }
}
function receptionDesk(F) { // stacked timber beams, black straps; guests stand to the west
  const x1 = 6.75, x2 = 7.55, z1 = 1.5, z2 = 4.9, s = shapeAt(F, x2, z1, 0, 1), L = z2 - z1, D = x2 - x1, C = [0xb87a44, 0xc08650, 0xae7240, 0xbc804a]; blk(F, x1, z1 - 0.1, x2, z2 + 0.1, 1.06);
  for (let k = 0; k < 6; k++) { const o = k % 2, y = k * 0.176; s.box(o ? -0.1 : 0, y, 0.02, L + (o ? 0 : 0.1), y + 0.173, D + (o ? 0.018 : 0), C[k % 4], 'pWood', 0.012, { seg: 2 }); }
  for (const u of [0.25, 1.65, 3.2]) { s.box(u, 0, D + 0.012, u + 0.055, 1.066, D + 0.03, INK, 'pMetal', 0.004); s.box(u, 1.054, 0.02, u + 0.055, 1.068, D + 0.03, INK, 'pMetal', 0.004); for (const y of [0.12, 0.53, 0.94]) s.disc(u + 0.0275, y, D + 0.032, 0.012, 0.01, 'z', 0x8a8e92, 'pMetal', 8); }
  const b = shapeAt(F, 7.1, 2.9, 0, -1); b.monitor(0.38, 0.0, 1.056, 0.56, 0.32, 0x3a6a9a); b.box(0.16, 1.056, 0.14, 0.56, 1.074, 0.28, INK, 'prop', 0.005); b.box(0.64, 1.056, 0.16, 0.7, 1.08, 0.26, INK, 'pGloss', 0.012); // staff side
  s.box(2.2, 1.056, 0.2, 2.42, 1.09, 0.42, INK, 'pGloss', 0.012); s.tube([[2.18, 1.11, 0.24], [2.18, 1.12, 0.31], [2.18, 1.11, 0.38]], 0.02, INK, 'pGloss'); // phone
  for (const u of [0.45, 1.95, 3.0]) { s.box(u, 1.056, D - 0.14, u + 0.2, 1.064, D - 0.05, 0xd8dcde, 'pGloss', 0.002); s.turn(u, 1.06, D - 0.1, 'x', -0.14, () => { s.box(u, 1.06, D - 0.105, u + 0.2, 1.34, D - 0.1, 0xe8d23a, 'prop', 0.001); for (let i = 0; i < 4; i++) s.box(u + 0.03, 1.27 - i * 0.045, D - 0.1, u + (i ? 0.17 : 0.13), 1.285 - i * 0.045, D - 0.0985, 0x3a3420, 'prop', 0.0005); }); }
  s.loft([[1.056, 1.45, D - 0.2, 0.05, 0.05], [1.066, 1.45, D - 0.2, 0.05, 0.05], [1.075, 1.45, D - 0.2, 0.042, 0.042], [1.1, 1.45, D - 0.2, 0.02, 0.02], [1.105, 1.45, D - 0.2, 0, 0]], 0xd8c078, 'pMetal', 18); // the bell nobody answers
}
function livingWall(F, X) { // planted shelves over the dark doors
  const s = shapeAt(F, X, 0, 0, 1), R = new RNG(31); s.box(0.86, 0, 0, 1.94, 2.2, 0.03, 0x24262a, 'prop', 0.006); s.box(0.93, 0.01, 0.02, 1.87, 2.13, 0.045, 0x393c40, 'pMetal', 0.006, { v: true }); s.tube([[1.78, 1.02, 0.045], [1.78, 1.02, 0.1], [1.65, 1.02, 0.1]], 0.01, 0xd0d4d8); s.disc(1.78, 1.02, 0.05, 0.028, 0.012, 'z', 0xd0d4d8, 'pMetal', 14);
  for (let k = 0; k < 4; k++) {
    const y = 2.35 + k * 0.38; s.box(0.1, y, 0, 4.9, y + 0.045, 0.32, 0x3c3632, 'pWood', 0.006); const a = 0.2 + R.next() * 1.2, b = Math.min(4.8, a + 1.6 + R.next() * 1.7); s.box(a, y + 0.045, 0, b, y + 0.24, 0.09, 0x33552a, 'pFabric', 0.03, { seg: 2 });
    for (let u = a + 0.1; u < b; u += 0.17) s.foliage(u, y + 0.15, 0.1, 0.12, 0.1, 26, 0.055, [0x3c6a2a, 0x4a7a30, 0x2f5a26, 0x5a8a3a], u * 31 + k); const t = k % 2 ? 0.45 : 4.4; s.leaves(t, 0.17, y + 0.045, 9, 0.35); s.foliage(t, y - 0.06, 0.32, 0.16, 0.16, 40, 0.07, LEAFY, k + 3);
  }
}
function credenza(F) { const s = shapeAt(F, 5.0, 10.6), W = 2.2, D = 0.45, w = 0xb07c48; blk(F, 5.0, 10.6, 7.2, 11.05, 0.9); for (const x of [0.015, W - 0.015]) { for (const z of [0.015, D - 0.015]) s.box(x - 0.015, 0, z - 0.015, x + 0.015, 0.9, z + 0.015, INK, 'pMetal', 0.003); s.box(x - 0.015, 0.02, 0, x + 0.015, 0.05, D, INK, 'pMetal', 0.003); } s.box(-0.02, 0.87, -0.01, W + 0.02, 0.9, D + 0.02, 0x24262a, 'pGloss', 0.008); s.box(0.03, 0.2, 0, W - 0.03, 0.87, D - 0.02, w, 'pWood', 0.004); for (let i = 0; i < 4; i++) s.front(0.035 + i * 0.5335, 0.21, 0.56 + i * 0.5335, 0.86, D - 0.02, w, 'pWood', i % 2 ? 'l' : 'r', true); s.loft([[0.9, 0.4, 0.22, 0.05, 0.05], [1.0, 0.4, 0.22, 0.09, 0.09], [1.12, 0.4, 0.22, 0.045, 0.045], [1.18, 0.4, 0.22, 0.055, 0.055], [1.18, 0.4, 0.22, 0.04, 0.04]], 0x8a4a38, 'pGloss', 22); for (let i = 0; i < 3; i++) s.box(1.5 + i * 0.01, 0.9 + i * 0.03, 0.1, 1.8 - i * 0.02, 0.928 + i * 0.03, 0.32, [0x3a5a7a, 0xd8d2c4, 0xb85a48][i], 'prop', 0.004); }
function hallBench(F) { const s = shapeAt(F, 15.6, 16.6), W = 1.3; blk(F, 15.6, 16.6, 16.9, 16.93, 0.45); for (let i = 0; i < 4; i++) s.box(0, 0.41, i * 0.083, W, 0.45, i * 0.083 + 0.077, 0x8a6238, 'pWood', 0.008); for (const x of [0.12, W - 0.12]) s.tube([[x, 0.41, 0.03], [x, 0.015, 0.03], [x, 0.015, 0.3], [x, 0.41, 0.3]], 0.014, INK, 'pMetal'); }
function mailboxes(c, p) { // brass-lock mailbox bank over a row of parcel doors
  const s = new Shape(c, p.r, p.e), W = s.W, D = s.D, M = 0xc9ccce, w = c.toW(p.r), n = 10, m = 6; blk(c.F, w[0], w[1], w[2], w[3], 1.8); s.box(0, 0, 0, W, 0.08, D - 0.03, INK, 'prop', 0.004); s.box(0, 0.08, 0, W, 1.8, D - 0.02, 0x6a6e72, 'pMetal', 0.008); const q = (W - 0.06) / n, h = 1.08 / m;
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const x = 0.03 + i * q, y = 0.68 + j * h; s.box(x + 0.006, y + 0.005, D - 0.022, x + q - 0.006, y + h - 0.005, D - 0.006, M, 'pGloss', 0.003); s.box(x + 0.04, y + h - 0.04, D - 0.007, x + q - 0.04, y + h - 0.022, D - 0.004, 0x26282c, 'prop', 0.0005); s.disc(x + q - 0.045, y + 0.05, D - 0.004, 0.011, 0.01, 'z', 0xc8a850, 'pMetal', 8); }
  for (let i = 0; i < 5; i++) { const x = 0.03 + i * q * 2; s.box(x + 0.006, 0.11, D - 0.022, x + q * 2 - 0.006, 0.66, D - 0.006, M, 'pGloss', 0.004); s.disc(x + q * 2 - 0.06, 0.4, D - 0.004, 0.014, 0.012, 'z', 0xc8a850, 'pMetal', 8); }
}
function bicycle(c, p, col) { // front wheel to the wall
  const s = new Shape(c, p.r, p.e), x = s.W / 2, K = INK, w = c.toW(subR(p.r, p.e, 0.3, 0.7, 0.02, 0.98)); blk(c.F, w[0], w[1], w[2], w[3], 0.9); const A = [x, 0.34, 0.36], B = [x, 0.34, 1.36], BB = [x, 0.29, 0.93], ST = [x, 0.78, 1.08], HT = [x, 0.8, 0.52], HB = [x, 0.66, 0.47];
  for (const a of [A, B]) { s.ring(x, 0.34, a[2], 0.315, 0.021, 'x', K, 'prop', 30, 7); s.ring(x, 0.34, a[2], 0.29, 0.009, 'x', 0xc4c8cc, 'pMetal', 26, 5); s.disc(x, 0.34, a[2], 0.025, 0.09, 'x', 0x8a8e92, 'pMetal', 10); for (let i = 0; i < 10; i++) { const t = i / 10 * 6.283; s.tube([[x, 0.34, a[2]], [x, 0.34 + Math.cos(t) * 0.29, a[2] + Math.sin(t) * 0.29]], 0.0018, 0xc4c8cc, 'pMetal', 3); } }
  for (const [a, b, r] of [[HT, ST, 0.016], [HB, BB, 0.018], [BB, ST, 0.016], [HT, HB, 0.02]]) s.tube([a, b], r, col, 'pGloss', 9); for (const g of [-0.045, 0.045]) { const o = (q) => [q[0] + g, q[1], q[2]]; s.tube([BB, o(B)], 0.009, col, 'pGloss', 6); s.tube([ST, o(B)], 0.008, col, 'pGloss', 6); s.tube([HB, o([x, 0.6, 0.45]), o(A)], 0.011, col, 'pGloss', 6); }
  s.tube([ST, [x, 0.92, 1.13]], 0.012, 0xb4b8bc); s.box(x - 0.06, 0.92, 1.0, x + 0.06, 0.955, 1.25, K, 'pLeather', 0.016, { seg: 2 }); s.tube([HT, [x, 0.92, 0.55]], 0.013, K, 'prop'); s.tube([[x - 0.2, 0.93, 0.6], [x - 0.12, 0.92, 0.54], [x + 0.12, 0.92, 0.54], [x + 0.2, 0.93, 0.6]], 0.012, K, 'prop'); s.disc(x + 0.05, 0.29, 0.93, 0.09, 0.008, 'x', 0x5a5e62, 'pMetal', 20); for (const g of [-1, 1]) { s.tube([[x + g * 0.05, 0.29, 0.93], [x + g * 0.07, 0.29 - g * 0.15, 0.93 + g * 0.05]], 0.009, 0x8a8e92); s.box(x + g * 0.11 - 0.04, 0.28 - g * 0.15, 0.9 + g * 0.05, x + g * 0.11 + 0.04, 0.3 - g * 0.15, 0.97 + g * 0.05, K, 'prop', 0.006); }
}
