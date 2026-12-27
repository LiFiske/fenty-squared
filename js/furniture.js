'use strict';
// ============================================================
//  FURNITURE: shape kit + catalog. Sizes, colliders and loot spots are what the rest of the game relies on: keep them.
// ============================================================
// A Shape draws in the item's own frame, in metres: x along the wall (0..W), y up, z out from the wall (0..D).
class Shape {
  constructor(c, r, e) {
    const at = (a, b) => { const w = c.toW(subR(r, e, a, a, b, b)); return [w[0], w[1]]; }, o = at(0, 0), p = at(1, 0), q = at(0, 1);
    this.F = c.F; this.o = o; this.fixed = !c.F._pc; // things you can drag away from the wall keep their backs
    this.W = Math.hypot(p[0] - o[0], p[1] - o[1]); this.D = Math.hypot(q[0] - o[0], q[1] - o[1]);
    this.a = [(p[0] - o[0]) / this.W, (p[1] - o[1]) / this.W]; this.b = [(q[0] - o[0]) / this.D, (q[1] - o[1]) / this.D];
    this.flip = this.a[0] * this.b[1] - this.a[1] * this.b[0] < 0; this.ph = o[0] * 3.1 + o[1] * 5.7;
  }
  // a grid of points P(i, j) with normals N(i, j): the base of every curved shape
  grid(ni, nj, P, N, col, mat, vert) {
    const B = mat === 'glow' ? this.F.gb : this.F.pb.sub(mat), cc = _vc(col), base = B.v, s = 0.5, T = [];
    for (let j = 0; j <= nj; j++) for (let i = 0; i <= ni; i++) {
      let p = P(i, j), n = N(i, j); if (this.tf) { p = this.tf(p); n = this.tf(n, 1); } const x = this.o[0] + this.a[0] * p[0] + this.b[0] * p[2], z = this.o[1] + this.a[1] * p[0] + this.b[1] * p[2];
      B.p.push(x, p[1], z); B.n.push(this.a[0] * n[0] + this.b[0] * n[2], n[1], this.a[1] * n[0] + this.b[1] * n[2]); B.c.push(cc[0], cc[1], cc[2]); T.push(p, n);
      const ax = Math.abs(n[0]), ay = Math.abs(n[1]), az = Math.abs(n[2]); let u, v; if (ay >= ax && ay >= az) { u = p[0]; v = p[2]; } else if (ax > az) { u = p[2]; v = p[1]; } else { u = p[0]; v = p[1]; }
      if (vert) { const t = u; u = v; v = t; } B.uv.push((u + this.ph) * s, (v + this.ph * 0.7) * s); B.v++;
    }
    const w = ni + 1, face = (a, b, c) => { // wind each triangle to match its normals, whichever way the item is turned
      const A = T[a * 2], Q = T[b * 2], C = T[c * 2], n = T[a * 2 + 1], m = T[b * 2 + 1], k = T[c * 2 + 1], ux = Q[0] - A[0], uy = Q[1] - A[1], uz = Q[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
      const gx = uy * vz - uz * vy, gy = uz * vx - ux * vz, gz = ux * vy - uy * vx; if (gx * gx + gy * gy + gz * gz < 1e-16) return;
      const out = gx * (n[0] + m[0] + k[0]) + gy * (n[1] + m[1] + k[1]) + gz * (n[2] + m[2] + k[2]) > 0; if (out !== this.flip) B.idx.push(base + a, base + b, base + c); else B.idx.push(base + a, base + c, base + b);
    };
    for (let j = 0; j < nj; j++) for (let i = 0; i < ni; i++) { const a = j * w + i; face(a, a + 1, a + w + 1); face(a, a + w + 1, a + w); }
  }
  // box with rounded edges. o: puff (cushion bulge), wr (wrinkles), v (grain runs up), seg
  box(x1, y1, z1, x2, y2, z2, col, mat = 'prop', rad = 0.008, o = {}) {
    const lo = [x1, y1, z1], hi = [x2, y2, z2], L = [x2 - x1, y2 - y1, z2 - z1], r = Math.min(rad, Math.min(...L) * 0.499), seg = o.seg || (r > 0.03 ? 2 : 1), soft = o.puff || o.wr, ph = this.ph;
    const flat = r < 0.0035 && !soft; // too small to see a rounded edge
    const cuts = (len) => { if (flat) return [0, len]; const t = []; for (let i = 0; i <= seg; i++) t.push(r * (1 - Math.cos(i / seg * Math.PI / 2))); if (soft) { const m = len < 0.25 ? 2 : o.wr ? 7 : 4; for (let i = 1; i < m; i++) t.push(r + (len - 2 * r) * i / m); } for (let i = seg; i >= 0; i--) t.push(len - r * (1 - Math.cos(i / seg * Math.PI / 2))); return t; };
    const C = L.map(cuts);
    for (let ax = 0; ax < 3; ax++) for (const sg of [-1, 1]) {
      if (ax === 1 && sg < 0 && y1 < 0.03 || ax === 2 && sg < 0 && z1 < 0.004 && this.fixed) continue; // on the floor, or flat against the wall
      const u = (ax + 1) % 3, v = (ax + 2) % 3, cu = C[u], cv = C[v], pts = [], nrm = [];
      for (const b of cv) for (const a of cu) {
        const p = [0, 0, 0], n = [0, 0, 0]; p[ax] = sg > 0 ? L[ax] : 0; p[u] = a; p[v] = b; let l = 0;
        if (flat) { n[ax] = sg; pts.push([lo[0] + p[0], lo[1] + p[1], lo[2] + p[2]]); nrm.push(n); continue; }
        for (let k = 0; k < 3; k++) { const q = clamp(p[k], r, L[k] - r); n[k] = p[k] - q; p[k] = q; l += n[k] * n[k]; } l = Math.sqrt(l) || 1;
        for (let k = 0; k < 3; k++) { n[k] /= l; p[k] += n[k] * r; }
        if (soft) {
          const s = 2 * a / L[u] - 1, t = 2 * b / L[v] - 1, f = (1 - s * s) * (1 - t * t), pf = o.puff || 0; p[ax] += sg * pf * f; n[u] += pf * 4 * s * (1 - t * t) / L[u]; n[v] += pf * 4 * t * (1 - s * s) / L[v];
          if (o.wr && ax === 1 && sg > 0) { const A = o.wr * Math.min(1, f * 5), X = p[0] * 9 + ph, Z = p[2] * 7; p[1] += A * (Math.sin(X + Math.sin(Z) * 1.4) + 0.6 * Math.sin(Z * 1.7 - X * 0.6)); const g = A * Math.cos(X + Math.sin(Z) * 1.4); n[0] -= g * 9; n[2] -= A * 5 * Math.cos(Z * 1.7 - X * 0.6) + g * 5 * Math.cos(Z); }
          const m = Math.hypot(n[0], n[1], n[2]); n[0] /= m; n[1] /= m; n[2] /= m;
        }
        pts.push([lo[0] + p[0], lo[1] + p[1], lo[2] + p[2]]); nrm.push(n);
      }
      const w = cu.length; this.grid(w - 1, cv.length - 1, (i, j) => pts[j * w + i], (i, j) => nrm[j * w + i], col, mat, o.v);
    }
  }
  // skin over a stack of rings {y, x, z, rx, rz, n}: bowls, pots, tubs, lamps, sacks. n 2 = ellipse, higher = squarer. Same ring twice = hard edge
  loft(rings, col, mat = 'prop', m = 18, o = {}) {
    const R = rings.map((q) => { const e = 2 / (q[5] || 2), row = []; for (let i = 0; i <= m; i++) { const t = (i % m) / m * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), k = o.lump ? 1 + o.lump * (Math.sin(t * 3 + q[0] * 9 + this.ph) + 0.6 * Math.sin(t * 7 - q[0] * 13)) : 1; row.push([q[1] + q[3] * k * Math.sign(c) * Math.pow(Math.abs(c), e), q[0], q[2] + q[4] * k * Math.sign(s) * Math.pow(Math.abs(s), e)]); } return row; });
    const bn = []; // band normals
    for (let j = 0; j < R.length - 1; j++) { const row = []; for (let i = 0; i <= m; i++) { const k = i % m, A = R[j], B = R[j + 1], h = (k + m - 1) % m, g = (k + 1) % m, tx = A[g][0] - A[h][0] + B[g][0] - B[h][0], tz = A[g][2] - A[h][2] + B[g][2] - B[h][2], px = B[k][0] - A[k][0], py = B[k][1] - A[k][1], pz = B[k][2] - A[k][2]; const n = [py * tz, pz * tx - px * tz, -py * tx], l = Math.hypot(...n); row.push(l > 1e-9 && px * px + py * py + pz * pz > 1e-10 ? [n[0] / l, n[1] / l, n[2] / l] : null); } bn.push(row); }
    for (let j = 0; j < R.length - 1; j++) {
      if (!bn[j].some(Boolean)) continue;
      const at = (i, k) => { const own = bn[j][i] || [0, 1, 0], ot = bn[k ? j + 1 : j - 1], q = ot && ot[i]; if (!q || q[0] * own[0] + q[1] * own[1] + q[2] * own[2] < 0.3) return own; const s = [own[0] + q[0], own[1] + q[1], own[2] + q[2]], l = Math.hypot(...s); return [s[0] / l, s[1] / l, s[2] / l]; };
      this.grid(m, 1, (i, k) => R[j + k][i], at, col, mat, o.v);
    }
  }
  cyl(x, z, y1, y2, r1, r2, col, mat, m = 12) { this.loft([[y1, x, z, r1, r1], [y2, x, z, r2, r2], [y2, x, z, r2, r2], [y2 + 0.0005, x, z, 0, 0]], col, mat, m); }
  // round bar through points [x, y, z]
  tube(pts, r, col, mat = 'pMetal', m = 8) {
    const V = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], U = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, X = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const fr = pts.map((p, i) => { const t = U(V(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(i - 1, 0)])); return t; }); let up = Math.abs(fr[0][1]) > 0.8 ? [1, 0, 0] : [0, 1, 0];
    const N = []; for (const t of fr) { const s = U(X(t, up)), q = X(s, t); up = q; const row = []; for (let i = 0; i <= m; i++) { const a = i / m * Math.PI * 2, c = Math.cos(a), w = Math.sin(a); row.push([s[0] * c + q[0] * w, s[1] * c + q[1] * w, s[2] * c + q[2] * w]); } N.push(row); }
    this.grid(m, pts.length - 1, (i, j) => [pts[j][0] + N[j][i][0] * r, pts[j][1] + N[j][i][1] * r, pts[j][2] + N[j][i][2] * r], (i, j) => N[j][i], col, mat);
    for (const j of [0, pts.length - 1]) { const t = fr[j], g = j ? 1 : -1, n = [t[0] * g, t[1] * g, t[2] * g]; this.grid(m, 1, (i, k) => k ? pts[j] : [pts[j][0] + N[j][i][0] * r, pts[j][1] + N[j][i][1] * r, pts[j][2] + N[j][i][2] * r], () => n, col, mat); }
  }
  // arching leaves around (x, z), rising from y0; both sides drawn
  leaves(x, z, y0, n, k = 1) {
    for (let i = 0; i < n; i++) {
      const a = i * 2.4 + this.ph + x * 3, L = (0.3 + (i % 5) * 0.05) * k, up = (0.95 - (i / n) * 0.55) * k, dx = Math.cos(a), dz = Math.sin(a), wd = (0.035 + (i % 3) * 0.008) * (0.5 + 0.5 * k), col = [0x2f6a34, 0x3d7d3a, 0x28592f][i % 3], q = (t) => { const o = L * 0.62 * t * (0.5 + 0.5 * t); return [o, y0 + up * (t - 0.42 * t * t * t)]; };
      for (const g of [1, -1]) this.grid(2, 5, (k, j) => { const t = j / 5, p = q(t), b = (k - 1) * wd * (j === 5 ? 0 : Math.pow(Math.sin((0.12 + t * 0.88) * Math.PI), 0.7)); return [x + dx * p[0] - dz * b, p[1] + Math.abs(k - 1) * 0.012 + g * 0.0008, z + dz * p[0] + dx * b]; }, (k, j) => { const t = j / 5, A = q(Math.max(0, t - 0.05)), B = q(t + 0.05), h = B[0] - A[0], v = B[1] - A[1], l = Math.hypot(h, v), f = (k - 1) * 0.3, n = [-dx * v / l + dz * f, h / l + 0.15, -dz * v / l - dx * f], m = Math.hypot(...n); return n.map((w) => w / m * g); }, col, 'pGloss');
    }
  }
  // hanging cloth along z at x, in folds; seen from both sides
  cloth(x, z1, z2, y1, y2, amp, folds, col) {
    const m = folds * 6, f = (i) => Math.sin(i / 6 * Math.PI * 2);
    for (const s of [-1, 1]) this.grid(m, 2, (i, j) => { const y = lerp(y2, y1, j / 2), k = 0.55 + 0.45 * j / 2; return [x + f(i) * amp * k + s * 0.001, y, lerp(z1, z2, i / m)]; }, (i) => { const g = Math.cos(i / 6 * Math.PI * 2) * amp * 6.28 * folds / (z2 - z1), l = Math.hypot(1, g); return [s / l, 0, -s * g / l]; }, col, 'pFabric');
  }
  glow(x1, y1, z1, x2, y2, z2, col) { const X = (x, z) => [this.o[0] + this.a[0] * x + this.b[0] * z, this.o[1] + this.a[1] * x + this.b[1] * z], a = X(x1, z1), b = X(x2, z2); this.F.gb.box(Math.min(a[0], b[0]), y1, Math.min(a[1], b[1]), Math.max(a[0], b[0]), y2, Math.max(a[1], b[1]), col); }
  // cabinet door or drawer front standing on the plane z: slab, raised border, handle ('l','r' upright bar; 'd' level bar; 'k' knob)
  front(x1, y1, x2, y2, z, col, mat, handle, plain) {
    const v = y2 - y1 > x2 - x1, t = plain ? 0 : Math.min(0.055, (x2 - x1) * 0.2, (y2 - y1) * 0.24); this.box(x1, y1, z, x2, y2, z + 0.014, col, mat, 0.004, { v });
    if (t) { const b = (a, c, d, e, g) => this.box(a, c, z + 0.008, d, e, z + 0.022, col, mat, 0.004, { v: g }); b(x1, y1, x1 + t, y2, true); b(x2 - t, y1, x2, y2, true); b(x1 + t, y1, x2 - t, y1 + t); b(x1 + t, y2 - t, x2 - t, y2); }
    const h = z + (t ? 0.022 : 0.014), M = 0xc4c8cc, cx = (x1 + x2) / 2, cy = (y1 + y2) / 2; if (!handle) return;
    if (handle === 'k') { this.tube([[cx, cy, h], [cx, cy, h + 0.022]], 0.013, M); return; }
    if (handle === 'd') { const w = Math.min(0.07, (x2 - x1) * 0.25); this.tube([[cx - w, cy, h], [cx - w, cy, h + 0.026], [cx + w, cy, h + 0.026], [cx + w, cy, h]], 0.0055, M, 'pMetal', 6); return; }
    const hx = handle === 'l' ? x1 + 0.028 : x2 - 0.028, hy = y1 > 1.2 ? y1 + 0.14 : y2 > 1.5 ? (y1 + y2) / 2 : y2 - 0.14; this.tube([[hx, hy - 0.07, h], [hx, hy - 0.07, h + 0.026], [hx, hy + 0.07, h + 0.026], [hx, hy + 0.07, h]], 0.0055, M, 'pMetal', 6);
  }
  // worktop with a sunk bowl in it
  topBowl(x1, z1, x2, z2, y1, y2, cx, cz, rx, rz, deep, col, mat, bowl, bmat) {
    const a = rx * 0.94, b = rz * 0.94; this.box(x1, y1, z1, cx - a, y2, z2, col, mat, 0.006); this.box(cx + a, y1, z1, x2, y2, z2, col, mat, 0.006); this.box(cx - a, y1, z1, cx + a, y2, cz - b, col, mat, 0.006); this.box(cx - a, y1, cz + b, cx + a, y2, z2, col, mat, 0.006);
    this.loft([[y2 - 0.002, cx, cz, rx + 0.03, rz + 0.03, 5], [y2 + 0.007, cx, cz, rx + 0.022, rz + 0.022, 5], [y2 + 0.007, cx, cz, rx, rz, 5], [y2 - 0.02, cx, cz, rx * 0.96, rz * 0.96, 5], [y2 - deep * 0.8, cx, cz, rx * 0.88, rz * 0.86, 4.5], [y2 - deep, cx, cz, rx * 0.7, rz * 0.66, 4], [y2 - deep - 0.004, cx, cz, 0.022, 0.022], [y2 - deep - 0.004, cx, cz, 0, 0]], bowl, bmat, 28);
    this.cyl(cx, cz, y2 - deep - 0.004, y2 - deep + 0.001, 0.022, 0.02, 0x8a8e92, 'pMetal');
  }
  faucet(x, z, y, h, reach) { const p = [[x, y, z], [x, y + h * 0.7, z]]; for (let i = 1; i <= 6; i++) { const a = i / 6 * Math.PI; p.push([x, y + h * 0.7 + Math.sin(a) * h * 0.3, z + reach / 2 * (1 - Math.cos(a))]); } p.push([x, y + h * 0.55, z + reach]); this.tube(p, 0.011, 0xd4d8dc, 'pMetal', 10); this.cyl(x, z, y, y + 0.02, 0.024, 0.02, 0xd4d8dc, 'pMetal'); }
  ball(x, y, z, r, col, mat, m = 10, sy = 1) { const q = []; for (let i = 0; i <= 6; i++) { const a = i / 6 * Math.PI, s = Math.sin(a) * r; q.push([y - Math.cos(a) * r * sy, x, z, s, s]); } this.loft(q, col, mat, m); }
  mug(x, z, y, col) { this.loft([[y, x, z, 0.034, 0.034], [y + 0.09, x, z, 0.038, 0.038], [y + 0.09, x, z, 0.032, 0.032], [y + 0.07, x, z, 0.031, 0.031], [y + 0.07, x, z, 0, 0]], col, 'pGloss', 12); this.tube([[x + 0.034, y + 0.075, z], [x + 0.062, y + 0.066, z], [x + 0.062, y + 0.03, z], [x + 0.034, y + 0.02, z]], 0.006, col, 'pGloss', 6); }
  monitor(cx, z, y, w, h, scr) { this.box(cx - 0.11, y, z - 0.07, cx + 0.11, y + 0.012, z + 0.08, 0x17181a, 'pGloss', 0.005); this.tube([[cx, y, z - 0.03], [cx, y + h * 0.6 + 0.06, z - 0.03]], 0.018, 0x1c1d20, 'prop'); this.box(cx - w / 2, y + 0.09, z - 0.02, cx + w / 2, y + 0.09 + h, z + 0.012, 0x101113, 'pGloss', 0.008); if (scr) this.glow(cx - w / 2 + 0.012, y + 0.105, z + 0.012, cx + w / 2 - 0.012, y + 0.08 + h, z + 0.0135, scr); }
  legs(x1, z1, x2, z2, h, r1, r2, col, mat = 'pWood') { for (const x of [x1, x2]) for (const z of [z1, z2]) this.loft([[0, x, z, r1, r1], [h, x, z, r2, r2]], col, mat, 10, { v: true }); }
}
function furnBlock(c, r, h) { const w = c.toW(r); c.F.collider(w[0], w[1], w[2], w[3], h, 'furn'); }
function shadeHex(col, k) { return (Math.min(255, (col >> 16) * k) | 0) << 16 | (Math.min(255, (col >> 8 & 255) * k) | 0) << 8 | (Math.min(255, (col & 255) * k) | 0); }

Object.assign(FURN, {
  bed: [1.5, 2.05, (c, r, e, o) => {
    const col = o.blanket || c.rng.pick([0x4a6a9a, 0x9a4a4a, 0x6a8a5a, 0xd8d8d8, 0x8a6aa0]), s = new Shape(c, r, e), W = s.W, D = s.D, wd = 0x5a3a26; furnBlock(c, r, 0.6);
    for (const x of [0, W - 0.07]) s.box(x, 0, 0, x + 0.07, 1.04, 0.07, wd, 'pWood', 0.012, { v: true });
    s.box(0.06, 0.3, 0.015, W - 0.06, 0.98, 0.05, wd, 'pWood', 0.01); s.box(0.04, 0.94, 0.005, W - 0.04, 1.02, 0.065, wd, 'pWood', 0.015);
    for (const x of [0.01, W - 0.045]) s.box(x, 0.12, 0.06, x + 0.035, 0.32, D, wd, 'pWood', 0.008); s.box(0.01, 0.12, D - 0.04, W - 0.01, 0.34, D, wd, 'pWood', 0.01); s.legs(0.05, D - 0.05, W - 0.05, D - 0.05, 0.13, 0.022, 0.03, wd);
    s.box(0.045, 0.28, 0.075, W - 0.045, 0.54, D - 0.045, 0xe8e6e0, 'pFabric', 0.05, { puff: 0.012 });
    const m = o.messy, z1 = m ? 0.78 : 0.62; s.box(0.02, 0.22, z1, W - (m ? 0.1 : 0.02), m ? 0.585 : 0.565, D - 0.02, col, 'pFabric', 0.05, { wr: m ? 0.017 : 0.005, puff: m ? 0.03 : 0.012 });
    s.box(0.022, m ? 0.4 : 0.3, z1 - 0.13, W - (m ? 0.18 : 0.022), m ? 0.605 : 0.585, z1 + 0.07, m ? shadeHex(col, 0.8) : 0xf2f0ea, 'pFabric', 0.03, { wr: m ? 0.012 : 0.003 }); // turned-down edge
    for (const [i, x] of [[0, 0.09], [1, W / 2 + 0.03]]) s.box(x, 0.53, 0.09 + (m && i ? 0.09 : 0), x + W / 2 - 0.12, 0.64, 0.45 + (m && i ? 0.07 : 0), 0xf4f2ec, 'pFabric', 0.05, { puff: 0.045, seg: 3 });
  }],
  mattress: [1.0, 1.95, (c, r, e, o) => {
    const s = new Shape(c, r, e), W = s.W, D = s.D; furnBlock(c, r, 0.2); s.box(0, 0, 0, W, 0.19, D, 0xd8d0c0, 'pFabric', 0.04, { puff: 0.01 }); for (const y of [0.025, 0.165]) s.tube([[0.03, y, D], [W - 0.03, y, D]], 0.006, 0xa89c88, 'pFabric', 6);
    s.box(0.03, 0.1, D * 0.38, W + 0.01, 0.24, D * 0.97, o.blanket || c.rng.pick([0x8a5a4a, 0x5a6a8a, 0x7a7a5a]), 'pFabric', 0.03, { wr: 0.018, puff: 0.01 }); s.box(W * 0.18, 0.18, 0.06, W * 0.82, 0.28, 0.44, 0xe8e6e0, 'pFabric', 0.045, { puff: 0.04, seg: 3 });
  }],
  nightstand: [0.45, 0.42, (c, r, e, o) => {
    const s = new Shape(c, r, e), W = s.W, D = s.D, w = 0x6a4a30; furnBlock(c, r, 0.55); s.legs(0.04, 0.04, W - 0.04, D - 0.05, 0.14, 0.013, 0.02, w); s.box(0.01, 0.13, 0, W - 0.01, 0.52, D - 0.03, w, 'pWood', 0.006); s.box(0, 0.52, 0, W, 0.55, D, w, 'pWood', 0.01);
    s.front(0.03, 0.34, W - 0.03, 0.5, D - 0.03, shadeHex(w, 1.12), 'pWood', 'k', true); s.front(0.03, 0.16, W - 0.03, 0.32, D - 0.03, shadeHex(w, 1.12), 'pWood', 'k', true);
    const x = W * 0.42, z = D * 0.4; s.loft([[0.55, x, z, 0.06, 0.06], [0.565, x, z, 0.058, 0.058], [0.58, x, z, 0.025, 0.025], [0.64, x, z, 0.05, 0.05], [0.7, x, z, 0.04, 0.04], [0.75, x, z, 0.012, 0.012], [0.82, x, z, 0.01, 0.01]], 0x7a8a90, 'pGloss', 16);
    s.loft([[0.78, x, z, 0.118, 0.118], [0.97, x, z, 0.08, 0.08], [0.97, x, z, 0.078, 0.078], [0.78, x, z, 0.115, 0.115]], 0xf0e4c4, 'pFabric', 20); cont(c, r, o.name || 'Nightstand', 'bed', 0.55);
  }],
  dresser: [1.2, 0.5, (c, r, e) => {
    const s = new Shape(c, r, e), W = s.W, D = s.D, w = 0x7a5a3a; furnBlock(c, r, 0.9); s.legs(0.05, 0.05, W - 0.05, D - 0.06, 0.1, 0.02, 0.028, w); s.box(0.01, 0.09, 0, W - 0.01, 0.87, D - 0.035, w, 'pWood', 0.006); s.box(0, 0.87, 0, W, 0.9, D, w, 'pWood', 0.01);
    for (let i = 0; i < 3; i++) for (let k = 0; k < 2; k++) s.front(0.03 + k * (W / 2 - 0.02), 0.12 + i * 0.25, W / 2 - 0.01 + k * (W / 2 - 0.02), 0.355 + i * 0.25, D - 0.035, shadeHex(w, 1.1), 'pWood', 'd', true); cont(c, r, 'Dresser', 'closet', 0.9);
  }],
  wardrobe: [1.0, 0.6, (c, r, e) => {
    const s = new Shape(c, r, e), W = s.W, D = s.D, w = 0x8a6a4a; furnBlock(c, r, 2.0); s.box(0.02, 0, 0, W - 0.02, 0.08, D - 0.06, shadeHex(w, 0.6), 'pWood', 0.004); s.box(0.005, 0.08, 0, W - 0.005, 1.95, D - 0.03, w, 'pWood', 0.006, { v: true }); s.box(-0.01, 1.94, 0, W + 0.01, 2.0, D + 0.005, w, 'pWood', 0.016);
    s.front(0.02, 0.1, W / 2 - 0.004, 1.92, D - 0.03, w, 'pWood', 'r'); s.front(W / 2 + 0.004, 0.1, W - 0.02, 1.92, D - 0.03, w, 'pWood', 'l'); cont(c, r, 'Closet', 'closet', 1.2);
  }],
  counter: [2.2, 0.62, (c, r, e) => {
    const s = new Shape(c, r, e), W = s.W, D = s.D, w = 0xe4dccc, n = 4, q = W / n; furnBlock(c, r, 0.88); s.box(0.01, 0, 0, W - 0.01, 0.1, D - 0.09, 0x202020, 'prop', 0.003); s.box(0, 0.1, 0, W, 0.72, D - 0.045, w, 'prop', 0.004); s.box(0, 0.72, D - 0.12, W, 0.88, D - 0.045, w, 'prop', 0.003); for (const x of [0, W - 0.018]) s.box(x, 0.7, 0, x + 0.018, 0.88, D - 0.06, w, 'prop', 0.002);
    for (let i = 0; i < n; i++) { s.front(i * q + 0.006, 0.12, (i + 1) * q - 0.006, 0.7, D - 0.045, w, 'prop', i % 2 ? 'l' : 'r'); s.front(i * q + 0.006, 0.715, (i + 1) * q - 0.006, 0.865, D - 0.045, w, 'prop', 'd', true); }
    const sx = W * 0.7; s.topBowl(-0.005, 0, W + 0.005, D + 0.01, 0.88, 0.92, sx, D * 0.52, 0.25, 0.19, 0.17, 0x33343a, 'pGloss', 0xb8bcc0, 'pMetal'); s.faucet(sx, D * 0.12, 0.92, 0.3, 0.2);
    s.box(0, 0.92, 0, W, 1.45, 0.008, 0xe8e8e4, 'tile', 0.002);
    const ud = D * 0.55; s.box(0, 1.45, 0, W, 2.15, ud - 0.02, w, 'prop', 0.004); for (let i = 0; i < n; i++) s.front(i * q + 0.006, 1.46, (i + 1) * q - 0.006, 2.14, ud - 0.02, w, 'prop', i % 2 ? 'l' : 'r');
    s.box(0.2, 0.921, 0.16, 0.55, 0.94, 0.42, 0xb08a5a, 'pWood', 0.006); s.mug(0.72, 0.2, 0.921, 0x5a7a9a); s.box(0.86, 0.921, 0.06, 1.12, 1.1, 0.24, 0xc4c8cc, 'pMetal', 0.03, { seg: 2 }); for (const z of [0.115, 0.185]) s.box(0.9, 1.099, z - 0.014, 1.08, 1.102, z + 0.014, 0x181818, 'prop', 0.001); // board, mug, toaster
    cont(c, r, 'Kitchen Cabinets', 'kitchen', 0.95);
  }],
  fridge: [0.75, 0.72, (c, r, e) => {
    const s = new Shape(c, r, e), W = s.W, D = s.D, w = 0xd4d6d8; furnBlock(c, r, 1.85); s.box(0.03, 0, 0.02, W - 0.03, 0.06, D - 0.1, 0x18191b, 'prop', 0.004); s.box(0, 0.05, 0, W, 1.85, D - 0.085, 0xb8bbbe, 'pGloss', 0.012); s.box(0.015, 0.07, D - 0.09, W - 0.015, 1.84, D - 0.07, 0x3a3c40, 'prop', 0.002);
    s.box(0, 0.06, D - 0.074, W, 1.23, D - 0.012, w, 'pMetal', 0.018, { v: true, seg: 2 }); s.box(0, 1.245, D - 0.074, W, 1.85, D - 0.012, w, 'pMetal', 0.018, { v: true, seg: 2 });
    for (const [a, b] of [[0.6, 1.17], [1.3, 1.62]]) s.tube([[W - 0.07, a, D - 0.014], [W - 0.07, a + 0.02, D + 0.035], [W - 0.07, b - 0.02, D + 0.035], [W - 0.07, b, D - 0.014]], 0.012, 0xc8ccd0);
    for (const [x, y, k] of [[0.2, 1.5, 0xd84a3a], [0.31, 1.46, 0x3a7ad8], [0.24, 1.38, 0xe8c83a]]) s.box(x, y, D - 0.013, x + 0.035, y + 0.035, D - 0.004, k, 'pGloss', 0.004); s.box(0.16, 0.92, D - 0.0125, 0.36, 1.18, D - 0.01, 0xf4f2ea, 'prop', 0.001); s.box(0.245, 1.15, D - 0.012, 0.275, 1.18, D - 0.002, 0x2a2a2a, 'pGloss', 0.004); cont(c, r, 'Fridge', 'fridge', 1.2);
  }],
  oven: [0.76, 0.65, (c, r, e, o) => {
    const s = new Shape(c, r, e), W = s.W, D = s.D, w = 0xccd0d2; furnBlock(c, r, 0.9); s.box(0.01, 0, 0.01, W - 0.01, 0.07, D - 0.08, 0x18191b, 'prop', 0.003); s.box(0, 0.06, 0, W, 0.9, D - 0.05, w, 'pMetal', 0.006); s.box(-0.002, 0.9, 0, W + 0.002, 0.918, D - 0.01, 0x121316, 'pGloss', 0.006);
    for (const [x, z, q] of [[0.2, 0.2, 0.075], [0.56, 0.2, 0.09], [0.2, 0.44, 0.09], [0.56, 0.44, 0.075]]) s.loft([[0.9185, x, z, q, q], [0.92, x, z, q - 0.003, q - 0.003], [0.92, x, z, q - 0.012, q - 0.012], [0.9185, x, z, q - 0.015, q - 0.015]], 0x7a7e84, 'prop', 24);
    s.box(0, 0.9, 0, W, 1.09, 0.05, w, 'pMetal', 0.01); s.glow(W / 2 - 0.07, 0.99, 0.05, W / 2 + 0.07, 1.04, 0.0515, 0x1a5a4a); for (const x of [0.09, 0.19, W - 0.19, W - 0.09]) s.tube([[x, 1.0, 0.05], [x, 1.0, 0.078]], 0.02, 0x202226, 'pGloss', 12);
    s.box(0.01, 0.25, D - 0.055, W - 0.01, 0.88, D - 0.012, w, 'pMetal', 0.008); s.box(0.1, 0.34, D - 0.014, W - 0.1, 0.7, D - 0.008, 0x0c0d10, 'pGloss', 0.003); s.box(0.01, 0.08, D - 0.055, W - 0.01, 0.235, D - 0.012, w, 'pMetal', 0.008); s.tube([[0.08, 0.8, D - 0.013], [0.08, 0.8, D + 0.03], [W - 0.08, 0.8, D + 0.03], [W - 0.08, 0.8, D - 0.013]], 0.011, 0xd0d4d8);
    if (o.clutter) { for (let i = 0; i < 6; i++) { const x = 0.1 + (i % 3) * 0.24 + c.rng.next() * 0.05, z = 0.15 + (i > 2 ? 0.24 : 0) + c.rng.next() * 0.06, h = 0.08 + c.rng.next() * 0.2, k = c.rng.pick([0xff88cc, 0xffffff, 0x88ccff, 0xffcc44, 0xaa66ff]); if (i % 2) s.loft([[0.918, x, z, 0.035, 0.035], [0.918 + h, x, z, 0.035, 0.035], [0.94 + h, x, z, 0.014, 0.014], [0.97 + h, x, z, 0.014, 0.014], [0.97 + h, x, z, 0, 0]], k, 'pGloss', 12); else s.box(x - 0.06, 0.918, z - 0.05, x + 0.06, 0.918 + h, z + 0.05, k, 'prop', 0.006); } cont(c, r, 'Oven', 'living', 1.0); }
    else { s.loft([[0.921, 0.2, 0.44, 0.08, 0.08], [1.03, 0.2, 0.44, 0.088, 0.088], [1.03, 0.2, 0.44, 0.083, 0.083], [0.94, 0.2, 0.44, 0.078, 0.078], [0.94, 0.2, 0.44, 0, 0]], 0x8a3a30, 'pGloss', 20); s.tube([[0.285, 1.01, 0.44], [0.46, 1.03, 0.47]], 0.01, 0x1a1a1a, 'prop'); cont(c, r, 'Oven', 'kitchen', 0.9); }
  }],
  toilet: [0.42, 0.68, (c, r, e) => {
    const s = new Shape(c, r, e), W = s.W, D = s.D, w = 0xf2f2f0, x = W / 2, z = D * 0.64, M = 0xc8ccd0; furnBlock(c, subR(r, e, 0.2, 0.8, 0.35, 0.9), 0.42); furnBlock(c, subR(r, e, 0, 1, 0, 0.28), 0.8);
    s.loft([[0, x, z - 0.07, 0.12, 0.19, 3], [0.04, x, z - 0.07, 0.115, 0.185, 3], [0.18, x, z - 0.05, 0.1, 0.17, 2.5], [0.3, x, z - 0.01, 0.15, 0.21, 2.3], [0.385, x, z, 0.182, 0.235, 2.2], [0.4, x, z, 0.182, 0.235, 2.2], [0.4, x, z, 0.135, 0.185], [0.33, x, z, 0.12, 0.165], [0.24, x, z - 0.02, 0.07, 0.09]], w, 'pGloss', 26);
    s.loft([[0.3, x, z - 0.01, 0.112, 0.15], [0.3, x, z - 0.01, 0, 0]], 0xa8bcc4, 'pGloss', 20); s.box(x - 0.1, 0.2, 0.1, x + 0.1, 0.4, z - 0.16, w, 'pGloss', 0.03);
    s.loft([[0.4, x, z, 0.188, 0.24, 2.2], [0.418, x, z, 0.188, 0.24, 2.2], [0.424, x, z, 0.178, 0.23, 2.2], [0.424, x, z, 0.135, 0.18], [0.402, x, z, 0.13, 0.175]], 0xfafaf8, 'pGloss', 26); s.box(x - 0.175, 0.425, 0.205, x + 0.175, 0.83, 0.225, 0xfafaf8, 'pGloss', 0.009);
    s.box(0.005, 0.38, 0.01, W - 0.005, 0.79, 0.19, w, 'pGloss', 0.03, { seg: 2 }); s.box(-0.008, 0.785, 0, W + 0.008, 0.825, 0.2, w, 'pGloss', 0.012); s.tube([[0.07, 0.73, 0.19], [0.07, 0.73, 0.206], [0.13, 0.725, 0.21]], 0.007, M);
    s.tube([[W + 0.06, 0.66, 0.19], [W + 0.18, 0.66, 0.19]], 0.052, 0xfafafa, 'pFabric', 14); s.tube([[W + 0.04, 0.66, 0.02], [W + 0.04, 0.66, 0.19], [W + 0.2, 0.66, 0.19]], 0.007, M);
    s.box(-0.08, 1.2, 0, W + 0.08, 1.85, 0.125, 0xeeeeec, 'pGloss', 0.006); s.box(-0.07, 1.21, 0.125, W + 0.07, 1.84, 0.138, 0xdfe6ea, 'pMirror', 0.004); s.box(W + 0.035, 1.45, 0.138, W + 0.05, 1.6, 0.158, M, 'pMetal', 0.004);
    cont(c, subR(r, e, -0.2, 1.2, 0, 0.2), 'Medicine Cabinet', 'bath', 1.5); inter(c, subR(r, e, 0, 1, 0.3, 1), 'toilet', 'Toilet', 0.45);
  }],
  sink: [0.8, 0.5, (c, r, e) => {
    const cab = c.rng.pick([0xf0f0f0, 0x5a4232, 0x3a4048, 0xd8d0c0]), k = cab === 0x5a4232 ? 'pWood' : 'prop', s = new Shape(c, r, e), W = s.W, D = s.D; furnBlock(c, subR(r, e, 0, 1, 0, 0.95), 0.88);
    s.box(0.02, 0, 0, W - 0.02, 0.08, D - 0.08, 0x202020, 'prop', 0.003); s.box(0, 0.08, 0, W, 0.7, D - 0.04, cab, k, 0.004); s.box(0, 0.7, D - 0.075, W, 0.82, D - 0.04, cab, k, 0.003); for (const x of [0, W - 0.02]) s.box(x, 0.68, 0, x + 0.02, 0.82, D - 0.05, cab, k, 0.002);
    s.front(0.02, 0.1, W / 2 - 0.004, 0.79, D - 0.04, cab, k, 'r'); s.front(W / 2 + 0.004, 0.1, W - 0.02, 0.79, D - 0.04, cab, k, 'l');
    s.topBowl(-0.008, 0, W + 0.008, D + 0.01, 0.82, 0.855, W / 2, D * 0.55, 0.2, 0.145, 0.11, 0xe4e0d8, 'pGloss', 0xf8f8f6, 'pGloss'); s.box(0, 0.855, 0, W, 0.93, 0.018, 0xe4e0d8, 'pGloss', 0.004); s.faucet(W / 2, 0.085, 0.855, 0.17, 0.13);
    for (const x of [W / 2 - 0.09, W / 2 + 0.09]) { s.cyl(x, 0.085, 0.855, 0.89, 0.018, 0.014, 0xd4d8dc, 'pMetal'); s.tube([[x - 0.028, 0.896, 0.085], [x + 0.028, 0.896, 0.085]], 0.006, 0xd4d8dc); }
    s.loft([[0.855, 0.1, 0.12, 0.03, 0.03], [0.96, 0.1, 0.12, 0.03, 0.03], [0.98, 0.1, 0.12, 0.012, 0.012], [1.01, 0.1, 0.12, 0.012, 0.012], [1.01, 0.1, 0.12, 0, 0]], 0x7ab8a8, 'pGloss', 14); // soap
    s.box(0.03, 1.0, 0, W - 0.03, 1.86, 0.022, 0x26272a, 'prop', 0.005); s.box(0.05, 1.02, 0.02, W - 0.05, 1.84, 0.026, 0xdfe6ea, 'pMirror', 0.002); s.box(0.12, 1.93, 0, W - 0.12, 1.98, 0.05, 0x9a9ea2, 'pMetal', 0.006); for (const f of [0.25, 0.5, 0.75]) s.glow(W * f - 0.05, 1.915, 0.05, W * f + 0.05, 1.995, 0.12, 0xfff4dc);
    cont(c, r, 'Bathroom Vanity', 'vanity', 0.85);
  }],
  tub: [0.75, 1.6, (c, r, e) => {
    const s = new Shape(c, r, e), W = s.W, D = s.D, w = 0xf4f4f2, M = 0xd0d4d8, x = W / 2, z = D / 2; furnBlock(c, r, 0.58);
    const R = (y, a, b, n) => [y, x, z, a, b, n]; s.loft([R(0, W / 2, D / 2, 40), R(0.53, W / 2, D / 2, 40), R(0.53, W / 2, D / 2, 40), R(0.55, W / 2 + 0.012, D / 2 + 0.005, 40), R(0.575, W / 2 + 0.01, D / 2 + 0.004, 40), R(0.585, W / 2, D / 2, 30), R(0.585, W / 2 - 0.065, D / 2 - 0.08, 7), R(0.56, W / 2 - 0.08, D / 2 - 0.1, 6), R(0.25, W / 2 - 0.11, D / 2 - 0.16, 5), R(0.17, W / 2 - 0.15, D / 2 - 0.22, 4), R(0.15, W / 2 - 0.2, D / 2 - 0.3, 3), R(0.15, 0, 0)], w, 'pGloss', 40);
    s.cyl(x, 0.36, 0.15, 0.154, 0.025, 0.023, 0x9a9ea2, 'pMetal'); s.box(0, 0.585, 0, W, 2.0, 0.012, 0xe4eaea, 'tile', 0.002);
    s.tube([[x, 0.72, 0.01], [x, 0.725, 0.1], [x, 0.69, 0.14]], 0.02, M); for (const a of [-0.13, 0.13]) { s.tube([[x + a, 0.92, 0.01], [x + a, 0.92, 0.055]], 0.022, M, 'pMetal', 12); s.tube([[x + a - 0.035, 0.92, 0.06], [x + a + 0.035, 0.92, 0.06]], 0.007, M); }
    s.tube([[x, 0.98, 0.03], [x, 1.85, 0.03], [x, 1.93, 0.07], [x, 1.92, 0.16], [x, 1.88, 0.2]], 0.009, M); s.loft([[1.83, x, 0.22, 0.062, 0.062], [1.84, x, 0.22, 0.064, 0.064], [1.88, x, 0.21, 0.02, 0.02]], M, 'pMetal', 16); s.loft([[1.83, x, 0.22, 0, 0], [1.83, x, 0.22, 0.062, 0.062]], 0x7a7e84, 'pMetal', 16);
    // curtain on whichever long side faces the room
    const q = c.curZone, tc = centerOf(r), zc = q ? centerOf(q) : tc, ax = e[0] === 'v' ? 0 : 1, oa = zc[ax] > tc[ax], X = (a) => (oa ? a : 1 - a) * W; // measured toward the open side
    s.tube([[X(0.985), 1.99, 0], [X(0.985), 1.99, D]], 0.011, M); const cu = c.rng.pick([0xe8e0d0, 0x6a9ab8, 0xd8a0b0, 0x9ab87a, 0xffffff]); s.cloth(X(0.985), D * 0.5, D - 0.02, 0.62, 1.965, 0.028, 9, cu); for (let i = 0; i < 9; i++) s.ball(X(0.985), 1.985, D * 0.5 + 0.03 + i * (D * 0.5 - 0.05) / 9, 0.017, 0xe0e4e8, 'pMetal', 8);
    const tw = c.rng.pick([0xffffff, 0x6a8ab8, 0xc87a5a]), t1 = X(0.9), t2 = X(1.03); s.box(Math.min(t1, t2), 0.3, 0.26, Math.max(t1, t2), 0.605, 0.62, tw, 'pFabric', 0.012);
  }],
  extinguisher: [0.3, 0.22, (c, r, e) => {
    const s = new Shape(c, r, e), x = s.W / 2, z = s.D / 2; furnBlock(c, subR(r, e, 0.15, 0.85, 0.05, 0.95), 0.52); s.loft([[0, x, z, 0.075, 0.075], [0.02, x, z, 0.082, 0.082], [0.4, x, z, 0.082, 0.082], [0.46, x, z, 0.06, 0.06], [0.49, x, z, 0.024, 0.024], [0.53, x, z, 0.022, 0.022], [0.53, x, z, 0, 0]], 0xcc2020, 'pGloss', 20); s.loft([[0.17, x, z, 0.083, 0.083], [0.33, x, z, 0.083, 0.083]], 0xf0efe8, 'prop', 20);
    s.box(x - 0.02, 0.52, z - 0.018, x + 0.02, 0.56, z + 0.018, 0x26272a, 'pMetal', 0.004); s.tube([[x, 0.55, z], [x + 0.11, 0.575, z]], 0.008, 0x1a1a1a, 'prop'); s.tube([[x, 0.57, z], [x + 0.1, 0.62, z]], 0.008, 0x1a1a1a, 'prop'); s.tube([[x - 0.015, 0.54, z], [x - 0.09, 0.53, z], [x - 0.105, 0.42, z], [x - 0.1, 0.16, z]], 0.011, 0x141414, 'prop'); cont(c, r, 'Fire Extinguisher', 'extinguisher', 0.4);
  }],
  couch: [2.0, 0.88, (c, r, e, o) => {
    const col = o.col || c.rng.pick([0x6a6a7a, 0x8a5a4a, 0x4a5a6a, 0xa09080]), s = new Shape(c, r, e), W = s.W, D = s.D, n = W > 1.7 ? 3 : 2, aw = 0.17, F = { seg: 2 }; furnBlock(c, r, 0.45);
    s.legs(0.08, 0.08, W - 0.08, D - 0.08, 0.1, 0.018, 0.028, 0x3a2618); s.box(0.04, 0.09, 0.02, W - 0.04, 0.3, D - 0.03, shadeHex(col, 0.92), 'pFabric', 0.03); s.box(0.05, 0.25, 0.01, W - 0.05, 0.8, 0.2, shadeHex(col, 0.95), 'pFabric', 0.06, F);
    for (const x of [0, W - aw]) s.box(x, 0.09, 0.02, x + aw, 0.62, D - 0.01, col, 'pFabric', 0.07, { seg: 3 }); const q = (W - aw * 2) / n;
    for (let i = 0; i < n; i++) { const x = aw + i * q; s.box(x + 0.004, 0.29, 0.17, x + q - 0.004, 0.455, D + 0.005, shadeHex(col, 1.05), 'pFabric', 0.045, { puff: 0.022, seg: 3 }); s.box(x + 0.006, 0.44, 0.15, x + q - 0.006, 0.87, 0.33, shadeHex(col, 1.05), 'pFabric', 0.06, { puff: 0.035, seg: 3 }); }
    s.box(aw + 0.03, 0.47, 0.34, aw + 0.4, 0.8, 0.45, shadeHex(col, 1.5), 'pFabric', 0.05, { puff: 0.04, seg: 3 }); cont(c, r, 'Couch Cushions', 'living', 0.5);
  }],
  tv: [1.3, 0.42, (c, r, e) => {
    const s = new Shape(c, r, e), W = s.W, D = s.D, w = 0x4a3526; furnBlock(c, r, 0.5); s.legs(0.07, 0.06, W - 0.07, D - 0.06, 0.13, 0.014, 0.022, w); s.box(0, 0.46, 0, W, 0.5, D, w, 'pWood', 0.008); s.box(0, 0.12, 0, W, 0.15, D - 0.01, w, 'pWood', 0.006); s.box(0.01, 0.14, 0, W - 0.01, 0.47, 0.015, shadeHex(w, 0.6), 'pWood', 0.003);
    for (const x of [0, W * 0.33, W * 0.67 - 0.02, W - 0.02]) s.box(x, 0.14, 0, x + 0.02, 0.47, D - 0.02, w, 'pWood', 0.004, { v: true }); s.front(0.02, 0.155, W * 0.33, 0.455, D - 0.02, w, 'pWood', 'r', true); s.front(W * 0.67, 0.155, W - 0.02, 0.455, D - 0.02, w, 'pWood', 'l', true); s.box(W * 0.38, 0.151, 0.1, W * 0.62, 0.21, D - 0.06, 0x141518, 'pGloss', 0.008); s.glow(W * 0.6, 0.175, D - 0.06, W * 0.61, 0.182, D - 0.059, 0x40ff70);
    for (const x of [W * 0.25, W * 0.75]) { s.tube([[x, 0.505, 0.1], [x, 0.57, 0.19], [x, 0.505, 0.3]], 0.008, 0x1a1b1e, 'pMetal'); } s.box(0.05, 0.56, 0.17, W - 0.05, 1.25, 0.215, 0x141518, 'pGloss', 0.008); s.box(0.062, 0.575, 0.213, W - 0.062, 1.24, 0.217, 0x06070a, 'pGloss', 0.001);
  }],
  table: [1.2, 0.8, (c, r, e, o) => {
    const s = new Shape(c, r, e), W = s.W, D = s.D, h = o.coffee ? 0.4 : 0.7, w = o.col || 0x8a6a4a, k = o.col === 0xb0b0b0 || o.col === 0x2a2a2a ? 'prop' : 'pWood', lg = k === 'prop' ? 0x3a3c40 : shadeHex(w, 0.8); furnBlock(c, r, h + 0.05); s.box(0, h + 0.015, 0, W, h + 0.05, D, w, k, 0.014, { seg: 2 });
    s.box(0.07, h - 0.05, 0.06, W - 0.07, h + 0.016, 0.08, lg, k, 0.003); s.box(0.07, h - 0.05, D - 0.08, W - 0.07, h + 0.016, D - 0.06, lg, k, 0.003); for (const x of [0.06, W - 0.08]) s.box(x, h - 0.05, 0.07, x + 0.02, h + 0.016, D - 0.07, lg, k, 0.003); s.legs(0.075, 0.075, W - 0.075, D - 0.075, h + 0.016, 0.017, 0.029, lg, k === 'prop' ? 'pMetal' : 'pWood');
    const y = h + 0.05; if (o.coffee) { s.box(W * 0.2, y, D * 0.3, W * 0.2 + 0.21, y + 0.012, D * 0.3 + 0.28, 0xc85a4a, 'pGloss', 0.002); s.box(W * 0.2 + 0.015, y + 0.012, D * 0.3 + 0.02, W * 0.2 + 0.22, y + 0.022, D * 0.3 + 0.3, 0x4a8ab0, 'pGloss', 0.002); } s.mug(W * 0.66, D * 0.45, y, 0x9ab0a4);
  }],
  desk: [1.5, 0.7, (c, r, e, o) => {
    const s = new Shape(c, r, e), W = s.W, D = s.D, w = o.col || 0x3a2c22, n = o.monitors || 1, L = 0x26272a; furnBlock(c, r, 0.76); s.box(0, 0.73, 0, W, 0.76, D, w, 'pWood', 0.008); for (const x of [0.05, W - 0.05]) { s.tube([[x, 0.73, 0.06], [x, 0.015, 0.06], [x, 0.015, D - 0.06], [x, 0.73, D - 0.06]], 0.017, L, 'pMetal'); } s.tube([[0.05, 0.55, 0.06], [W - 0.05, 0.55, 0.06]], 0.013, L, 'pMetal');
    s.box(W - 0.46, 0.24, 0.1, W - 0.09, 0.73, D - 0.06, shadeHex(w, 0.9), 'pWood', 0.005); for (let i = 0; i < 3; i++) s.front(W - 0.455, 0.25 + i * 0.158, W - 0.095, 0.4 + i * 0.158, D - 0.06, w, 'pWood', 'd', true);
    for (let i = 0; i < n; i++) s.monitor((i + 0.5) / n * W, 0.17, 0.76, o.mw || Math.min(0.56, W / n * 0.92), o.mh || 0.33, o.screen || 0x3a7acc);
    s.box(0.1, 0.02, 0.14, 0.29, 0.44, 0.56, 0x1c1d20, 'pGloss', 0.008); s.box(0.12, 0.05, 0.56, 0.27, 0.41, 0.566, 0x2c2e33, 'prop', 0.002); s.glow(0.19, 0.38, 0.566, 0.2, 0.39, 0.568, 0x6ab0ff); // the computer itself, under the desk
    const k = W * 0.44; s.box(k - 0.21, 0.76, 0.4, k + 0.21, 0.778, 0.54, 0x1a1b1e, 'prop', 0.005); for (let j = 0; j < 4; j++) s.box(k - 0.2, 0.777, 0.41 + j * 0.031, k + 0.2, 0.784, 0.435 + j * 0.031, 0x34363a, 'prop', 0.003); s.box(k + 0.27, 0.76, 0.42, k + 0.33, 0.785, 0.52, 0x1a1b1e, 'pGloss', 0.013, { seg: 2 }); s.mug(W * 0.1, 0.46, 0.76, 0xb84a3a);
    cont(c, r, o.name || 'Desk', o.cat || 'living', 0.8);
  }],
  chair: [0.55, 0.55, (c, r, e, o) => {
    const s = new Shape(c, r, e), W = s.W, D = s.D, x = W / 2, z = D / 2, col = o.col || 0x2a2b2e, k = 0x1c1d20; for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 + 0.3, dx = Math.cos(a), dz = Math.sin(a); s.tube([[x, 0.12, z], [x + dx * 0.25, 0.07, z + dz * 0.25]], 0.016, k, 'prop'); s.ball(x + dx * 0.25, 0.032, z + dz * 0.25, 0.032, 0x101113, 'pGloss', 8); }
    s.tube([[x, 0.1, z], [x, 0.4, z]], 0.024, 0x8a8e92, 'pMetal', 10); s.box(x - 0.24, 0.4, z - 0.24, x + 0.24, 0.5, z + 0.22, col, 'pLeather', 0.04, { puff: 0.014, seg: 3 }); s.tube([[x, 0.42, z + 0.16], [x, 0.44, z + 0.27], [x, 0.7, z + 0.275]], 0.017, k, 'prop');
    s.box(x - 0.22, 0.58, z + 0.17, x + 0.22, 1.16, z + 0.255, col, 'pLeather', 0.04, { puff: 0.018, seg: 3 }); for (const g of [-1, 1]) { s.tube([[x + g * 0.2, 0.41, z], [x + g * 0.27, 0.45, z], [x + g * 0.27, 0.66, z]], 0.012, k, 'prop'); s.box(x + g * 0.27 - 0.03, 0.655, z - 0.13, x + g * 0.27 + 0.03, 0.685, z + 0.13, k, 'pLeather', 0.012); }
  }],
  shelf: [1.0, 0.35, (c, r, e, o) => {
    const s = new Shape(c, r, e), W = s.W, D = s.D, w = o.col || 0x6a4a2a, R = c.rng, C = o.cols || [0xa83a34, 0x34608a, 0x3a7a56, 0xc89a3a, 0xd8d4c8, 0x5a3a5a, 0x2a2a30], book = !o.cols && !/Junk/.test(o.name || ''); furnBlock(c, r, 1.9);
    for (const x of [0, W - 0.025]) s.box(x, 0, 0, x + 0.025, 1.9, D, w, 'pWood', 0.005, { v: true }); s.box(0.02, 0.05, 0, W - 0.02, 1.88, 0.012, shadeHex(w, 0.75), 'pWood', 0.002); for (let i = 0; i < 6; i++) s.box(0.02, 0.06 + i * 0.363 - (i ? 0 : 0.02), 0.005, W - 0.02, 0.083 + i * 0.363, D - 0.006, w, 'pWood', 0.004);
    for (let i = 0; i < 5; i++) {
      const y = 0.083 + i * 0.363; let x = 0.035; const end = W - 0.04 - R.next() * 0.3;
      while (x < end) {
        const t = book ? 0.018 + R.next() * 0.03 : 0.1 + R.next() * 0.14, h = book ? 0.19 + R.next() * 0.09 : 0.12 + R.next() * 0.14, d = book ? 0.05 + R.next() * 0.05 : 0.04, k = R.pick(C); if (x + t > W - 0.03) break;
        if (book) { s.box(x, y, 0.05, x + t, y + h, D - d, k, 'prop', 0.003); if (R.chance(0.5)) s.box(x - 0.0004, y + h * 0.72, D - d - 0.003, x + t + 0.0004, y + h * 0.8, D - d + 0.001, 0xd8c890, 'prop', 0.0005); }
        else if (R.chance(0.35)) { const q = Math.min(t, 0.1) / 2; s.loft([[y, x + q, D * 0.55, q, q], [y + h * 0.8, x + q, D * 0.55, q, q], [y + h, x + q, D * 0.55, q * 0.4, q * 0.4], [y + h + 0.03, x + q, D * 0.55, q * 0.4, q * 0.4], [y + h + 0.03, x + q, D * 0.55, 0, 0]], k, 'pGloss', 12); }
        else { s.box(x, y, 0.05, x + t, y + h, D - d, k, 'prop', 0.006); s.box(x - 0.003, y + h - 0.035, 0.047, x + t + 0.003, y + h, D - d + 0.004, shadeHex(k, 0.85), 'prop', 0.004); }
        x += t + (book ? 0.001 : 0.02);
      }
    }
    cont(c, r, o.name || 'Bookshelf', o.cat || 'living', 1.0);
  }],
  funko: [1.4, 0.35, (c, r, e) => {
    const s = new Shape(c, r, e), W = s.W, D = s.D, w = 0x24252a; furnBlock(c, r, 2.0); for (const x of [0, W - 0.025]) s.box(x, 0, 0, x + 0.025, 2.0, D, w, 'prop', 0.004); s.box(0.02, 0.03, 0, W - 0.02, 1.98, 0.012, 0x34363c, 'prop', 0.002); for (let i = 0; i < 6; i++) s.box(0.02, 0.05 + i * 0.38, 0.005, W - 0.02, 0.072 + i * 0.38, D - 0.004, w, 'prop', 0.004);
    for (let i = 0; i < 5; i++) for (let k = 0; k < 7; k++) {
      const x = 0.05 + k * 0.19, y = 0.072 + i * 0.38, col = c.rng.pick([0xffcc44, 0xff4444, 0x44aaff, 0x66dd66, 0xff88dd, 0xffffff]), z = D - 0.1, cx = x + 0.07, skin = c.rng.pick([0xf0c8a0, 0xa87850, 0x8ac87a]);
      s.box(x, y, 0.05, x + 0.14, y + 0.2, D - 0.13, 0xe8e8e8, 'prop', 0.002); s.box(x + 0.012, y + 0.02, D - 0.131, x + 0.128, y + 0.15, D - 0.128, shadeHex(col, 0.6), 'pGloss', 0.001); // box behind, figure out front
      s.loft([[y, cx, z, 0.024, 0.02], [y + 0.055, cx, z, 0.018, 0.016]], col, 'pGloss', 8); s.ball(cx, y + 0.09, z, 0.042, skin, 'pGloss', 10, 0.88); s.loft([[y + 0.095, cx, z - 0.004, 0.044, 0.043], [y + 0.118, cx, z - 0.004, 0.036, 0.035], [y + 0.133, cx, z - 0.004, 0, 0]], shadeHex(col, 0.5), 'pGloss', 10); for (const g of [-1, 1]) s.ball(cx + g * 0.017, y + 0.088, z + 0.038, 0.007, 0x0a0a0a, 'pGloss', 6);
    }
    cont(c, r, 'Funko Pop Shelf', 'special', 1.0);
  }],
  plant: [0.45, 0.45, (c, r, e) => {
    const s = new Shape(c, r, e), x = s.W / 2, z = s.D / 2; furnBlock(c, subR(r, e, 0.2, 0.8, 0.2, 0.8), 0.35); s.loft([[0, x, z, 0.1, 0.1], [0.28, x, z, 0.145, 0.145], [0.28, x, z, 0.158, 0.158], [0.34, x, z, 0.162, 0.162], [0.34, x, z, 0.14, 0.14], [0.31, x, z, 0.138, 0.138]], 0xb0623a, 'prop', 22); s.loft([[0.31, x, z, 0.14, 0.14], [0.312, x, z, 0, 0]], 0x2a1c12, 'prop', 16);
    s.leaves(x, z, 0.31, 17);
  }],
  beanbag: [0.9, 0.9, (c, r, e) => { const s = new Shape(c, r, e), x = s.W / 2, z = s.D / 2, col = c.rng.pick([0x8a2a2a, 0x2a4a8a, 0x2a2a2a]); furnBlock(c, r, 0.5); s.loft([[0, x, z, 0.36, 0.36], [0.06, x, z, 0.43, 0.43], [0.2, x, z, 0.44, 0.44], [0.34, x, z - 0.03, 0.37, 0.36], [0.47, x, z - 0.08, 0.27, 0.22], [0.56, x, z - 0.12, 0.16, 0.12], [0.61, x, z - 0.14, 0.05, 0.04], [0.62, x, z - 0.14, 0, 0]], col, 'pFabric', 30, { lump: 0.022 }); }],
  gunsafe: [0.7, 0.6, (c, r, e) => {
    const s = new Shape(c, r, e), W = s.W, D = s.D, w = 0x2a3a2e, G = 0xc8a850; furnBlock(c, r, 1.5); s.box(0, 0, 0, W, 1.5, D - 0.04, w, 'pGloss', 0.02, { seg: 2 }); s.box(0.05, 0.06, D - 0.05, W - 0.05, 1.44, D - 0.012, shadeHex(w, 1.15), 'pGloss', 0.012); for (const y of [0.2, 1.2]) s.tube([[0.04, y, D - 0.03], [0.04, y + 0.12, D - 0.03]], 0.016, 0x8a8e92);
    const x = W * 0.55, y = 0.82, z = D + 0.03; s.tube([[x, y, D - 0.02], [x, y, z + 0.01]], 0.022, G); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 + 0.3; s.tube([[x, y, z], [x + Math.cos(a) * 0.1, y + Math.sin(a) * 0.1, z]], 0.008, G); s.ball(x + Math.cos(a) * 0.1, y + Math.sin(a) * 0.1, z, 0.013, G, 'pMetal', 8); } s.tube([[x, 1.08, D - 0.014], [x, 1.08, D + 0.015]], 0.04, 0x141414, 'pGloss', 18); s.tube([[x, 1.08, D + 0.014], [x, 1.08, D + 0.03]], 0.02, G, 'pMetal', 12); cont(c, r, 'Gun Safe', 'special', 1.0);
  }],
  footlocker: [0.9, 0.5, (c, r, e) => {
    const s = new Shape(c, r, e), W = s.W, D = s.D, w = 0x4a5638, M = 0xa8a490; furnBlock(c, r, 0.45); s.box(0, 0.01, 0, W, 0.33, D - 0.005, w, 'prop', 0.008); s.box(-0.006, 0.335, -0.002, W + 0.006, 0.45, D + 0.004, w, 'prop', 0.014, { seg: 2 }); for (const x of [0, W - 0.05]) for (const z of [0, D - 0.052]) for (const [a, b] of [[0.006, 0.06], [0.28, 0.33], [0.4, 0.454]]) s.box(x - 0.009, a, z - 0.004, x + 0.059, b, z + 0.062, M, 'pMetal', 0.005);
    for (const x of [0.22, W / 2, W - 0.22]) { s.box(x - 0.025, 0.27, D - 0.008, x + 0.025, 0.4, D + 0.012, M, 'pMetal', 0.004); } for (const [x, g] of [[0, -1], [W, 1]]) s.tube([[x, 0.24, D * 0.38], [x + g * 0.025, 0.21, D * 0.38], [x + g * 0.025, 0.21, D * 0.62], [x, 0.24, D * 0.62]], 0.008, 0x2a2018, 'pLeather'); s.box(0.12, 0.12, D - 0.006, 0.42, 0.17, D - 0.003, 0xd8d4c0, 'prop', 0.001); cont(c, r, 'Footlocker', 'special', 0.45);
  }],
  flag: [1.3, 0.04, (c, r, e) => { const s = new Shape(c, r, e), W = s.W, h = 0.75 / 13; for (let i = 0; i < 13; i++) { const y = 1.95 - i * h, x = i < 7 ? W * 0.4 : 0; s.box(x, y - h, 0.004, W, y, 0.014, i % 2 ? 0xeeeae0 : 0xa82a2a, 'pFabric', 0.001); } s.box(0, 1.95 - 7 * h, 0.004, W * 0.4, 1.95, 0.014, 0x24386e, 'pFabric', 0.001); for (let i = 0; i < 5; i++) for (let k = 0; k < 6; k++) s.box(0.04 + k * 0.083, 1.9 - i * 0.082, 0.013, 0.058 + k * 0.083, 1.918 - i * 0.082, 0.0155, 0xf4f2ea, 'pFabric', 0.0005); s.tube([[-0.03, 1.965, 0.02], [W + 0.03, 1.965, 0.02]], 0.01, 0x8a6a3a, 'pWood'); }],
  studio: [1.5, 0.75, (c, r, e) => { // eGirl streaming corner: desk, LED, ring light
    const s = new Shape(c, r, e), W = s.W, D = s.D, w = 0xf2f0f0; furnBlock(c, r, 0.76); s.box(0, 0.73, 0, W, 0.76, D, w, 'pGloss', 0.01); for (const x of [0.06, W - 0.06]) s.tube([[x, 0.73, 0.07], [x, 0.015, 0.07], [x, 0.015, D - 0.07], [x, 0.73, D - 0.07]], 0.018, 0xe8e8ea, 'pMetal'); s.monitor(W / 2, 0.17, 0.76, 0.62, 0.36, 0xff66cc); s.box(W / 2 - 0.025, 1.21, 0.15, W / 2 + 0.025, 1.245, 0.19, 0x141414, 'pGloss', 0.006);
    s.box(W / 2 - 0.2, 0.76, 0.4, W / 2 + 0.2, 0.778, 0.54, 0xf4d8e8, 'prop', 0.005); for (let j = 0; j < 4; j++) s.box(W / 2 - 0.19, 0.777, 0.41 + j * 0.031, W / 2 + 0.19, 0.784, 0.435 + j * 0.031, 0xffffff, 'prop', 0.003); s.box(W / 2 + 0.26, 0.76, 0.42, W / 2 + 0.32, 0.785, 0.52, 0xffa8d8, 'pGloss', 0.013);
    s.glow(0, 1.9, 0, W, 1.94, D * 0.02, 0xff44cc); s.glow(0, 0.3, 0, W, 0.33, D * 0.02, 0x66ccff);
    s.tube([[0.08, 0.76, 0.12], [0.08, 0.8, 0.12], [0.1, 1.2, 0.22], [0.26, 1.08, 0.42]], 0.009, 0x2a2b2e, 'pMetal'); s.tube([[0.26, 1.11, 0.42], [0.26, 0.97, 0.43]], 0.03, 0x24252a, 'pGloss', 14); // microphone on an arm
    s.loft([[0.76, W - 0.2, 0.3, 0.05, 0.05], [0.77, W - 0.2, 0.3, 0.012, 0.012], [0.99, W - 0.2, 0.3, 0.01, 0.01]], w, 'pGloss', 14); const hp = []; for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI; hp.push([W - 0.2 + Math.cos(a) * 0.08, 0.93 + Math.sin(a) * 0.09, 0.3]); } s.tube(hp, 0.009, 0xffa8d8, 'pGloss'); for (const g of [-1, 1]) s.box(W - 0.2 + g * 0.08 - 0.018, 0.87, 0.26, W - 0.2 + g * 0.08 + 0.018, 0.95, 0.34, 0xffa8d8, 'pLeather', 0.016, { seg: 2 }); // headphones
    const ringPos = c.m.f(...centerOf(subR(r, e, 0.45, 0.55, 1.6, 1.7))); c.F.extras = c.F.extras || []; c.F.extras.push({ kind: 'ring', x: ringPos[0], z: ringPos[1], y: 1.35 }); cont(c, r, 'Streaming Desk', 'living', 0.8);
  }],
  clothes: [0.7, 0.5, (c, r, e) => { const s = new Shape(c, r, e); for (let i = 0; i < 4; i++) { const x = 0.17 + c.rng.next() * 0.36, z = 0.14 + c.rng.next() * 0.22, h = 0.035 + i * 0.022, q = 0.13 + c.rng.next() * 0.06; s.loft([[0, x, z, q, q * 0.75], [h * 0.5, x, z, q * 0.95, q * 0.7], [h, x, z, q * 0.62, q * 0.45], [h * 1.12, x, z, q * 0.25, q * 0.2], [h * 1.05, x, z, 0, 0]], c.rng.pick([0xff88cc, 0x222222, 0xffffff, 0xaa88ff, 0x88ddff, 0xff4466, 0xf0d0a0]), 'pFabric', 22, { lump: 0.12 }); } }],
  trash: [0.6, 0.6, (c, r, e) => { const s = new Shape(c, r, e), x = s.W / 2, z = s.D / 2, col = c.rng.pick([0x1a1a1a, 0x2a3a2a, 0x2a2a2a]); furnBlock(c, subR(r, e, 0.1, 0.9, 0.1, 0.9), 0.5); s.loft([[0, x, z, 0.18, 0.18], [0.05, x, z, 0.24, 0.23], [0.2, x, z, 0.26, 0.25], [0.36, x, z, 0.2, 0.19], [0.46, x, z, 0.08, 0.075], [0.5, x, z, 0.03, 0.03], [0.55, x + 0.01, z, 0.06, 0.05], [0.6, x + 0.02, z, 0.085, 0.07], [0.57, x + 0.02, z, 0.02, 0.02]], col, 'pGloss', 26, { lump: 0.05 }); }],
  pizza: [0.45, 0.45, (c, r, e) => { const s = new Shape(c, r, e), n = 1 + c.rng.int(0, 4), W = s.W; for (let i = 0; i < n; i++) { const j = ((i * 37) % 7 - 3) * 0.006, y = i * 0.046; s.box(0.02 + j, y, 0.02 - j, W - 0.02 + j, y + 0.043, W - 0.02 - j, 0xc49a68, 'prop', 0.004); s.box(0.018 + j, y + 0.028, 0.018 - j, W - 0.018 + j, y + 0.0445, W - 0.018 - j, 0xd0a878, 'prop', 0.003); } const y = (n - 1) * 0.046 + 0.0445, j = (((n - 1) * 37) % 7 - 3) * 0.006; s.loft([[y, W / 2 + j, W / 2 - j, 0.11, 0.11], [y + 0.0012, W / 2 + j, W / 2 - j, 0.11, 0.11], [y + 0.0012, W / 2 + j, W / 2 - j, 0, 0]], 0xb0382a, 'prop', 24); }],
  swordrack: [1.2, 0.12, (c, r, e) => {
    const s = new Shape(c, r, e), W = s.W, w = 0x3a2618; s.box(0.12, 1.14, 0, W - 0.12, 1.62, 0.02, w, 'pWood', 0.006); const katana = (y, sc, gr) => { const p = []; for (let i = 0; i <= 10; i++) { const t = i / 10; p.push([0.36 + t * 0.78, y + 0.05 * t * t, 0.085]); } s.tube(p, 0.014, sc, 'pGloss', 10); s.tube([[0.35, y, 0.085], [0.2, y - 0.004, 0.085], [0.06, y - 0.001, 0.085]], 0.014, gr, 'pFabric', 10); for (let i = 0; i < 5; i++) s.tube([[0.09 + i * 0.05, y - 0.003, 0.085], [0.098 + i * 0.05, y - 0.003, 0.085]], 0.0152, 0xc8b070, 'pMetal', 8); s.tube([[0.35, y, 0.085], [0.357, y, 0.085]], 0.032, 0xb8963a, 'pMetal', 14); };
    for (const y of [1.24, 1.48]) for (const x of [0.3, W - 0.3]) { s.box(x - 0.018, y - 0.035, 0.01, x + 0.018, y - 0.012, 0.11, w, 'pWood', 0.005); s.box(x - 0.018, y - 0.035, 0.103, x + 0.018, y + 0.02, 0.118, w, 'pWood', 0.004); } katana(1.24, 0x14151a, 0x1c2438); katana(1.48, 0x5a1418, 0x181818); cont(c, r, 'Weapon Rack', 'special', 1.4);
  }],
  boxes: [0.8, 0.8, (c, r, e) => {
    const s = new Shape(c, r, e), W = s.W, D = s.D, w = 0xb08a58; furnBlock(c, r, 0.5); furnBlock(c, subR(r, e, 0.1, 0.7, 0.1, 0.7), 0.9); const carton = (x1, y1, z1, x2, y2, z2, k) => { const m = (x1 + x2) / 2; s.box(x1, y1, z1, x2, y2, z2, k, 'prop', 0.006); s.box(m - 0.03, y2 - 0.07, z2 - 0.001, m + 0.03, y2 + 0.001, z2 + 0.001, 0xd0b884, 'pGloss', 0.0005); s.box(m - 0.03, y2 - 0.001, z1, m + 0.03, y2 + 0.001, z2 + 0.001, 0xd0b884, 'pGloss', 0.0005); s.box(x1 + 0.05, y1 + 0.08, z2 - 0.001, x1 + 0.2, y1 + 0.17, z2 + 0.001, 0xf0ece0, 'prop', 0.0005); };
    carton(0, 0, 0, W * 0.62, 0.5, D, w); carton(W * 0.63, 0, 0.04, W, 0.42, D * 0.94, shadeHex(w, 0.92)); carton(W * 0.1, 0.5, D * 0.1, W * 0.7, 0.9, D * 0.7, shadeHex(w, 1.06));
  }],
  rug: [2.0, 1.4, (c, r, e, o) => { const s = new Shape(c, r, e), W = s.W, D = s.D, col = o.col || c.rng.pick([0x8a3a3a, 0x3a5a8a, 0xc8b890, 0x5a3a6a]); s.box(0, 0, 0, W, 0.012, D, col, 'pFabric', 0.005); for (const [a, b, k] of [[0.07, 0.1, 0xd8ccb0], [0.14, 0.15, 0xd8ccb0]]) { const y = 0.0128; s.box(a, 0.005, a, W - a, y, b, k, 'pFabric', 0.0005); s.box(a, 0.005, D - b, W - a, y, D - a, k, 'pFabric', 0.0005); s.box(a, 0.005, b, b, y, D - b, k, 'pFabric', 0.0005); s.box(W - b, 0.005, b, W - a, y, D - b, k, 'pFabric', 0.0005); } for (const x of [-0.03, W]) for (let i = 0; i < 26; i++) s.box(x, 0, 0.02 + i * (D - 0.04) / 26, x + 0.03, 0.005, 0.03 + i * (D - 0.04) / 26, 0xd8ccb0, 'pFabric', 0.001); }],
  art: [1.0, 0.04, (c, r, e) => { const s = new Shape(c, r, e), W = s.W, col = c.rng.pick([0xb8744a, 0x4a74b0, 0x74a84c, 0xb8a050]), b = (x1, y1, x2, y2, k, z = 0.031) => s.box(x1, y1, 0.02, x2, y2, z, k, 'prop', 0.001); for (const [x1, y1, x2, y2] of [[0, 1.3, W, 1.335], [0, 1.865, W, 1.9], [0, 1.3, 0.035, 1.9], [W - 0.035, 1.3, W, 1.9]]) s.box(x1, y1, 0, x2, y2, 0.042, 0x1e1a18, 'pWood', 0.006); b(0.03, 1.33, W - 0.03, 1.87, 0xeeeae0, 0.024); b(0.1, 1.39, W - 0.1, 1.81, shadeHex(col, 1.25), 0.027); b(0.1, 1.39, W - 0.1, 1.53, shadeHex(col, 0.55), 0.028); b(0.1, 1.53, W - 0.1, 1.59, shadeHex(col, 0.8), 0.028); s.tube([[W * 0.68, 1.69, 0.026], [W * 0.68, 1.69, 0.0295]], 0.06, 0xf0dca0, 'prop', 24); }],
  poster: [0.7, 0.03, (c, r, e) => { const s = new Shape(c, r, e), W = s.W, col = c.rng.pick([0x7a44a0, 0x2a4aa0, 0xa02a48, 0x3a9478]), b = (x1, y1, x2, y2, k, z) => s.box(x1, y1, 0, x2, y2, z, k, 'pGloss', 0.0005); b(0, 1.05, W, 2.0, col, 0.004); b(0.05, 1.1, W - 0.05, 1.3, shadeHex(col, 0.35), 0.005); b(0.09, 1.21, W - 0.09, 1.26, 0xf4f0e0, 0.006); b(0.16, 1.15, W - 0.16, 1.175, 0xe8c850, 0.006); s.tube([[W / 2, 1.65, 0.002], [W / 2, 1.65, 0.006]], 0.22, shadeHex(col, 1.5), 'pGloss', 28); s.tube([[W / 2, 1.65, 0.003], [W / 2, 1.65, 0.0075]], 0.15, shadeHex(col, 0.3), 'pGloss', 28); }],
  mic: [0.4, 0.4, () => {}],
});

// ---------------- outdoors and shared rooms ----------------
// a Shape in any position: origin (x, z), local x runs along (ax, az), local z a quarter turn from it
function shapeAt(F, x, z, ax = 1, az = 0) { const s = Object.create(Shape.prototype); s.F = F; s.o = [x, z]; s.a = [ax, az]; s.b = [-az, ax]; s.W = s.D = 1; s.flip = false; s.ph = x * 3.1 + z * 5.7; return s; }
function softBox(F, w, y1, y2, col) { const B = F.pb, s = shapeAt(F, 0, 0); s.ph = 0; s.box(w[0], y1, w[1], w[2], y2, w[3], col, B.pick ? B.pick(w[0], y1, w[1], w[2], y2, w[3], col) : 'prop', Math.min(0.014, Math.min(w[2] - w[0], y2 - y1, w[3] - w[1]) * 0.25)); }
function lounger(F, x, z, ax, az) { // head at the origin end, feet 1.5 m away
  const s = shapeAt(F, x, z, ax, az), c = 0xf0eee8, k = 0xb8bcc0; for (const q of [0.03, 0.67]) s.tube([[q, 0.27, 0.25], [q, 0.27, 1.52]], 0.018, k); for (const q of [0.03, 0.67]) for (const v of [0.45, 1.42]) s.tube([[q, 0.27, v], [q, 0.01, v]], 0.016, k);
  s.box(0.02, 0.27, 0.42, 0.68, 0.36, 1.53, c, 'pFabric', 0.035, { puff: 0.01 }); // reclining back, drawn as short overlapping pads
  for (let i = 0; i < 5; i++) s.box(0.02, 0.3 + i * 0.1, 0.36 - i * 0.07, 0.68, 0.42 + i * 0.1, 0.48 - i * 0.07, c, 'pFabric', 0.05); s.tube([[0.03, 0.27, 0.46], [0.03, 0.78, 0.06], [0.67, 0.78, 0.06], [0.67, 0.27, 0.46]], 0.014, k);
}
function patioChair(F, x, z, ax, az) { const s = shapeAt(F, x, z, ax, az), k = 0x2a2c30; for (const [u, v] of [[-0.2, 0.2], [0.2, 0.2]]) s.tube([[u, 0, v], [u * 0.95, 0.44, v * 0.9]], 0.011, k); for (const u of [-0.2, 0.2]) s.tube([[u, 0, -0.22], [u * 0.95, 0.44, -0.18], [u * 0.9, 0.86, -0.24]], 0.011, k); s.box(-0.21, 0.435, -0.2, 0.21, 0.465, 0.2, 0x3a3d42, 'pFabric', 0.013); for (let i = 0; i < 4; i++) s.box(-0.19, 0.56 + i * 0.08, -0.232 - i * 0.004, 0.19, 0.615 + i * 0.08, -0.22 - i * 0.004, 0x3a3d42, 'prop', 0.005); }
function coolerBox(F, x, z, long) { const s = shapeAt(F, x, z, long ? 1 : 0, long ? 0 : 1); s.box(-0.33, 0, -0.19, 0.33, 0.33, 0.19, 0x2a6aaa, 'pGloss', 0.025, { seg: 2 }); s.box(-0.35, 0.33, -0.21, 0.35, 0.42, 0.21, 0xeceeec, 'pGloss', 0.025, { seg: 2 }); s.tube([[-0.34, 0.26, 0], [-0.4, 0.24, 0], [-0.4, 0.24, 0.001]], 0.014, 0xeceeec, 'pGloss'); s.box(-0.05, 0.28, 0.185, 0.05, 0.36, 0.215, 0xeceeec, 'pGloss', 0.006); }
function roundTop(F, x, z, y, r, col, leg, mat = 'pWood') { const s = shapeAt(F, x, z); s.loft([[y - 0.03, 0, 0, 0, 0], [y - 0.03, 0, 0, r - 0.01, r - 0.01], [y - 0.015, 0, 0, r, r], [y, 0, 0, r - 0.006, r - 0.006], [y, 0, 0, 0, 0]], col, mat, 28); s.cyl(0, 0, 0.01, y - 0.025, 0.02, 0.02, leg, 'pMetal'); s.loft([[0, 0, 0, r * 0.62, r * 0.62], [0.012, 0, 0, r * 0.6, r * 0.6], [0.025, 0, 0, 0.03, 0.03]], leg, 'pMetal', 24); }
function parasol(F, x, z, col) { const s = shapeAt(F, x, z); s.cyl(0, 0, 0, 2.62, 0.022, 0.022, 0xb8bcc0, 'pMetal'); for (const g of [0, 1]) s.loft(g ? [[2.6, 0, 0, 0.02, 0.02], [2.44, 0, 0, 0.75, 0.75], [2.16, 0, 0, 1.45, 1.45], [2.06, 0, 0, 1.46, 1.46]].reverse() : [[2.595, 0, 0, 0.02, 0.02], [2.435, 0, 0, 0.75, 0.75], [2.155, 0, 0, 1.448, 1.448], [2.06, 0, 0, 1.458, 1.458]], col, 'pFabric', 8); }
function greenery(F, x1, z1, x2, z2, y, k = 0.7) { const s = shapeAt(F, 0, 0), nx = Math.max(1, Math.round((x2 - x1) / 0.38)), nz = Math.max(1, Math.round((z2 - z1) / 0.38)); s.box(x1, y - 0.02, z1, x2, y + 0.01, z2, 0x2a1c12, 'prop', 0.002); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) s.leaves(lerp(x1, x2, (i + 0.5) / nx), lerp(z1, z2, (j + 0.5) / nz), y, 11, k); }
