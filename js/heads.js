'use strict';
// ============================================================
//  HEADS: one sculpted skull (crown to chin) instead of a stack of spheres, and hair that grows out of it.
//  Every hairstyle is a shell over the same surface, starting exactly on a hairline, so nothing floats or flares.
//  Local axes: y up from the neck joint, +z the face. a = angle round the head, 0 at the nose, PI at the back.
// ============================================================
// slices: [y, half width, front depth, back depth]
const HEAD_M = [[0, 0.018, 0.074, -0.035], [0.006, 0.034, 0.088, -0.012], [0.022, 0.053, 0.095, 0.022], [0.045, 0.067, 0.096, 0.056], [0.07, 0.077, 0.097, 0.08], [0.1, 0.085, 0.098, 0.098], [0.13, 0.09, 0.098, 0.109], [0.16, 0.093, 0.102, 0.113], [0.19, 0.09, 0.097, 0.11], [0.215, 0.08, 0.084, 0.098], [0.237, 0.061, 0.062, 0.075], [0.251, 0.037, 0.037, 0.046], [0.258, 0.002, 0.002, 0.003]];
const HEAD_F = [[0.004, 0.013, 0.07, -0.038], [0.01, 0.026, 0.083, -0.016], [0.025, 0.043, 0.09, 0.02], [0.047, 0.059, 0.092, 0.052], [0.072, 0.072, 0.094, 0.077], [0.1, 0.081, 0.095, 0.096], [0.13, 0.085, 0.094, 0.107], [0.16, 0.087, 0.098, 0.111], [0.19, 0.085, 0.094, 0.108], [0.214, 0.076, 0.081, 0.097], [0.235, 0.058, 0.06, 0.074], [0.248, 0.035, 0.036, 0.045], [0.255, 0.002, 0.002, 0.003]];
const HSQ = 2.25;
function headSec(K, y) {
  y = clamp(y, K[0][0], K[K.length - 1][0]); let i = 0; while (i < K.length - 2 && y > K[i + 1][0]) i++;
  const p0 = K[Math.max(0, i - 1)], p1 = K[i], p2 = K[i + 1], p3 = K[Math.min(K.length - 1, i + 2)], h = p2[0] - p1[0], t = (y - p1[0]) / h, t2 = t * t, t3 = t2 * t;
  return [1, 2, 3].map((q) => { const m1 = p2[0] > p0[0] ? (p2[q] - p0[q]) / (p2[0] - p0[0]) * h : 0, m2 = p3[0] > p1[0] ? (p3[q] - p1[q]) / (p3[0] - p1[0]) * h : 0; return (2 * t3 - 3 * t2 + 1) * p1[q] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2[q] + (t3 - t2) * m2; });
}
function headXZ(K, a, y, off) {
  const [w, f, b] = headSec(K, y), s = Math.sin(a), c = Math.cos(a), e = 2 / HSQ, o = off || 0;
  return [Math.sign(s) * Math.pow(Math.abs(s), e) * (w + o), Math.sign(c) * Math.pow(Math.abs(c), e) * ((c > 0 ? f : b) + o)];
}
function faceRelief(x, y) { // eye sockets, cheekbones, brow, chin
  const g = (cx, cy, sx, sy) => Math.exp(-((x - cx) ** 2) / (2 * sx * sx) - ((y - cy) ** 2) / (2 * sy * sy)), ax = Math.abs(x);
  const s = (cx, cy, sx, sy) => Math.exp(-((ax - cx) ** 2) / (2 * sx * sx) - ((y - cy) ** 2) / (2 * sy * sy));
  return -0.0085 * s(0.037, 0.128, 0.015, 0.012) + 0.004 * s(0.05, 0.095, 0.017, 0.014) + 0.0035 * s(0.034, 0.156, 0.022, 0.008) + 0.0045 * g(0, 0.015, 0.016, 0.011) + 0.003 * g(0, 0.062, 0.02, 0.012) - 0.003 * g(0, 0.036, 0.02, 0.007) + 0.004 * g(0, 0.112, 0.01, 0.03);
}
function faceZ(K, x, y) { const [w, f] = headSec(K, y), t = Math.min(0.98, Math.abs(x) / w); return f * Math.pow(1 - Math.pow(t, HSQ), 1 / HSQ) + faceRelief(x, y); }
function gGrid(k, cols, rows, wrap, fn, twoSided) {
  if (_geo[k]) return _geo[k]; const pos = [], idx = [], n = wrap ? cols : cols + 1;
  for (let j = 0; j <= rows; j++) for (let i = 0; i < n; i++) { pos.push(...fn(i / cols, j / rows)); if (j < rows && (wrap || i < cols)) { const p = j * n + i, q = j * n + (i + 1) % n; idx.push(p, q, p + n, q, q + n, p + n); } }
  if (twoSided) { const m = (rows + 1) * n; for (let j = 0; j <= rows; j++) for (let i = 0; i < n; i++) pos.push(...twoSided(i / cols, j / rows)); const L = idx.length; for (let i = 0; i < L; i += 3) idx.push(m + idx[i], m + idx[i + 2], m + idx[i + 1]);
    const edge = (p, q) => idx.push(p, m + p, q, q, m + p, m + q); for (let i = 0; i < cols; i++) edge(wrap ? (i + 1) % n : i + 1, i); if (!wrap) for (let j = 0; j < rows; j++) { edge(j * n, (j + 1) * n); edge((j + 1) * n + cols, j * n + cols); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return (_geo[k] = g);
}
function gSkull(fem) { const K = fem ? HEAD_F : HEAD_M, y0 = K[0][0], y1 = K[K.length - 1][0];
  return gGrid('skull' + (fem ? 'F' : 'M'), 30, 24, true, (u, v) => { const a = u * Math.PI * 2, y = lerp(y0, y1, (1 - Math.cos(v * Math.PI)) / 2), p = headXZ(K, a, y), c = Math.cos(a); return [p[0], y, p[1] + (c > 0 ? faceRelief(p[0], y) * Math.min(1, c * 2) : 0)]; }); }

// ---------------- hair ----------------
const hSm = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// where the hair starts, by angle: across the forehead, down past the temple, over the ear, down to the nape
function hairline(st, d) {
  const fr = { thin: 0.236, buzz: 0.2, short: 0.197, pony: 0.203, bangs: 0.172, cap: 0.176 }[st] || 0.2, ear = st === 'pony' ? 0.15 : 0.142, side = st === 'thin' ? 0.15 : 0.108, nape = st === 'pony' ? 0.055 : 0.032;
  if (st === 'cap') return lerp(0.176, 0.15, hSm(d, 0.6, 2.6));
  if (d < 0.75) return fr - 0.004 * hSm(d, 0, 0.5); if (d < 1.22) return lerp(fr - 0.004, side, hSm(d, 0.75, 1.22)); // temple and sideburn
  if (d < 1.42) return lerp(side, ear, hSm(d, 1.22, 1.42)); if (d < 1.95) return ear; return lerp(ear, nape, hSm(d, 1.95, 2.45));
}
const HAIR_T = { thin: [0.004, 0.004], buzz: [0.0045, 0.0045], short: [0.011, 0.021], pony: [0.008, 0.012], long: [0.015, 0.018], bob: [0.016, 0.02], straight: [0.012, 0.016], waves: [0.018, 0.021], curly: [0.024, 0.026], cap: [0.0115, 0.013] };
function gHairCap(st, fem) { // the part that lies on the skull
  const K = fem ? HEAD_F : HEAD_M, top = K[K.length - 1][0] - 0.0004, T = HAIR_T[st], hl = st === 'long' || st === 'bob' || st === 'straight' ? 'bangs' : st;
  return gGrid('hair' + st + (fem ? 'F' : 'M'), 40, 13, true, (u, v) => {
    const a = u * Math.PI * 2, d = a > Math.PI ? Math.PI * 2 - a : a, y0 = HAIRDROP[st] && d > 0.95 ? Math.min(hairline(hl, d), 0.105) : hairline(hl, d), y = lerp(y0, top, Math.sin(v * Math.PI / 2)), k = hSm(v, 0, 0.16);
    let t = lerp(T[0], T[1], hSm(y, 0.13, 0.24)) * k - 0.002 * (1 - k);
    if (st !== 'cap' && st !== 'buzz' && st !== 'thin') t += k * (Math.sin(a * 13 + y * 30) * 0.0014 + (d < 0.05 ? 0 : -0.003 * Math.exp(-((a - 0.45) ** 2) / 0.004) * hSm(y, 0.2, 0.25))); // strands, and a parting
    if (st === 'curly') t += k * Math.sin(a * 11) * Math.sin(y * 170) * 0.006;
    const p = headXZ(K, a, y), cy = Math.min(y, 0.15), nx = p[0], ny = (y - cy) * 1.4, nz = p[1], l = Math.hypot(nx, ny, nz) || 1; let z = p[1]; if (Math.cos(a) > 0 && v < 0.2) z += faceRelief(p[0], y) * 0.5;
    return [p[0] + nx / l * t, y + ny / l * t, z + nz / l * t];
  });
}
// the part that hangs: a curtain from above the ear all the way round the back. L: how far below the neck joint it ends
const HAIRDROP = { long: { L: 0.1, a: 1.12, w: 0.002, f: 1, fl: 0.012 }, bob: { L: -0.02, a: 1.08, w: 0.0012, f: 1, fl: 0.012, lk: 0.25 }, straight: { L: 0.2, a: 1.08, w: 0.0012, f: 0.5, fl: 0.004 }, waves: { L: 0.18, a: 1.1, w: 0.0075, f: 2.2, fl: 0.02 }, curly: { L: 0.09, a: 1.12, w: 0.011, f: 4, fl: 0.03 } };
function gHairHang(st, fem) {
  const K = fem ? HEAD_F : HEAD_M, H = HAIRDROP[st], T = HAIR_T[st][0], y1 = 0.172, C = 34, Rw = st === 'curly' ? 22 : 16;
  const at = (u, v, inn) => {
    const a = lerp(H.a, Math.PI * 2 - H.a, u), d = a > Math.PI ? Math.PI * 2 - a : a, e = Math.min(u, 1 - u), lock = Math.sin(u * 71) * 0.5 + Math.sin(u * 37 + 2) * 0.5;
    const yb = -H.L + lock * (0.012 + H.w) * (H.lk || 0.6) + 0.05 * (st === 'bob' ? -0.4 : 1) * (1 - hSm(e, 0, 0.16)), y = lerp(y1, yb, v), dn = hSm(0.13 - y, 0, 0.25), wv = H.w * hSm(v, 0.1, 0.4) * Math.sin(v * H.f * Math.PI * 2 + u * 23) + 0.0016 * Math.sin(u * 95) * hSm(v, 0.05, 0.3);
    const p = headXZ(K, a, Math.max(y, 0.13)), n = Math.hypot(p[0], p[1]), t = T + wv + H.fl * dn * (st === 'bob' ? 1 - 1.6 * dn : 1) - (inn ? 0.013 * Math.min(1, 0.35 + e * 14) : 0) - (v < 0.04 ? 0.004 : 0);
    let x = p[0] + p[0] / n * t, z = p[1] + p[1] / n * t; if (fem) { z -= 0.012 * dn * (d > 1.9 ? 1 : 0); x *= 1 - 0.1 * dn; } // falls behind the shoulders
    z += 0.03 * dn * (1 - hSm(e, 0, 0.12)) * (H.L > 0.05 ? 1 : 0.3); // front locks come forward over the collarbone
    return [x, y, z];
  };
  return gGrid('hang' + st + (fem ? 'F' : 'M'), C, Rw, false, (u, v) => at(1 - u, 1 - v, false), (u, v) => at(1 - u, 1 - v, true));
}

// ---------------- the whole head ----------------
const IRIS = [0x4a7ab0, 0x5a8a5a, 0x6a4a2a, 0x7a5a30, 0x4a5a6a];
function buildHead(o, head, M) { // M: materials { skin, hair, lam }
  const { skin, hair, lam } = M, fem = o.female, K = fem ? HEAD_F : HEAD_M, Z = (x, y) => faceZ(K, x, y), sides = [-1, 1];
  mesh(gSkull(fem), skin, 0, 0, 0, head);
  // nose: a bridge and a tip
  { const br = mesh(gCap(0.0068, 0.03), skin, 0, 0.116, Z(0, 0.116) + 0.001, head, fem ? 0.75 : 1, 1, 1); br.rotation.x = -0.3; mesh(gSph(0.0105), skin, 0, 0.0985, Z(0, 0.1) + 0.0055, head, fem ? 0.85 : 1.08, 0.85, 1); for (const s of sides) mesh(gSph(0.0066), skin, s * (fem ? 0.0075 : 0.0095), 0.096, Z(0, 0.096) + 0.001, head, 1, 0.85, 1); }
  if (!HAIRDROP[o.hairStyle]) for (const s of sides) { const e = mesh(gSph(0.026), skin, s * (headSec(K, 0.12)[0] + 0.002), 0.117, -0.008, head, 0.3, 1.05, 0.68); e.rotation.set(-0.12, s * 0.35, 0); }
  // eyes: white, iris, pupil, and an upper lid so nobody stares
  const ex = fem ? 0.0365 : 0.037, ey = 0.126, ez = Z(ex, ey) - 0.0112, big = fem ? 1.08 : 1;
  const lidMat = o.zombie ? lam(0x4a6a48) : fem && o.blush ? lam(shadeHex(o.skin, 0.72), null, true) : skin, iris = lam(o.iris || IRIS[Math.abs(o.skin + o.hair) % IRIS.length]);
  if (o.moveEyes) head.userData.eyes = [];
  for (const s of sides) {
    mesh(gSph(0.0205, 16, 12), lam(o.zombie ? 0xd8d8b0 : 0xf4f4f0), s * ex, ey, ez, head, big, 0.82 * big, 0.8);
    if (o.zombie) mesh(gSph(0.0098), MAT.eyeZ, s * ex, ey, ez + 0.0125, head, 1, 1, 0.55);
    else if (o.moveEyes) { const e = new THREE.Group(); e.position.set(s * ex, ey, ez); head.add(e); head.userData.eyes.push(e); mesh(gSph(0.0103, 20, 14, Math.PI), iris, 0, 0, 0.0146, e, 1, 1, 0.3); mesh(gSph(0.0052, 20, 14, Math.PI), MAT.black, 0, 0, 0.0168, e, 1, 1, 0.22); mesh(gSph(0.0018), lam(0xffffff), 0.003, 0.0034, 0.0172, e, 1, 1, 0.5); }
    else { mesh(gSph(0.0103), iris, s * (ex - 0.001), ey, ez + 0.0116, head, big, big, 0.6); mesh(gSph(0.0056), MAT.black, s * (ex - 0.001), ey, ez + 0.0155, head, big, big, 0.5); mesh(gSph(0.002), lam(0xffffff), s * (ex - 0.001) + 0.003, ey + 0.0036, ez + 0.0176, head); }
    const lid = mesh(gSph(0.0222, 16, 7, Math.PI * 0.5), lidMat, s * ex, ey, ez, head, big, 0.84 * big, 0.85); lid.rotation.x = o.zombie ? 0.1 : fem ? -0.42 : -0.3;
    const low = mesh(gSph(0.022, 16, 7, Math.PI * 0.5), skin, s * ex, ey, ez, head, big, 0.84 * big, 0.83); low.rotation.x = Math.PI + 0.5;
    if (fem && !o.zombie) for (const [dx, dy, dz, r] of [[-0.009, 0.0072, 0.0148, 0.35], [0.001, 0.0092, 0.0166, 0], [0.0105, 0.0072, 0.0142, -0.3], [0.0185, 0.0035, 0.0082, 0.25]]) { const l = mesh(gRBox(0.0118, 0.003, 0.0045), MAT.black, s * (ex + dx), ey + dy, ez + dz, head); l.rotation.set(0, s * (dx > 0.005 ? 0.65 : dx < -0.005 ? -0.3 : 0.1), s * r); }
  }
  // brows follow the forehead in two short strokes
  const brow = lam(shadeHex(o.hair, 0.62), null, true); for (const s of sides) for (const [x, y, r, w] of [[0.026, fem ? 0.153 : 0.151, 0.12, 0.018], [0.042, fem ? 0.155 : 0.153, -0.2, 0.017]]) { const b = mesh(gRBox(w, fem ? 0.0036 : 0.006, 0.005), brow, s * x, y, Z(x, y) + 0.0012, head); b.rotation.set(0, s * (x > 0.03 ? 0.5 : 0.22), s * r); }
  // mouth
  if (o.zombie) { mesh(gSph(0.02), lam(0x2a0606), 0, 0.058, Z(0, 0.058) - 0.006, head, 1.15, 0.62, 0.6); for (const x of [-0.011, -0.004, 0.004, 0.011]) mesh(gRBox(0.005, 0.006, 0.004), lam(0xc8c0a0), x, 0.0655, Z(x, 0.066) + 0.003, head); }
  else { const lip = lam(fem ? (o.blush ? 0xc0405a : 0xb0585a) : shadeHex(o.skin, 0.74), null, true), mz = Z(0, 0.062); for (const s of sides) { const u = mesh(gSph(0.01), lip, s * 0.0075, 0.0648, mz - 0.0022, head, 1.35, 0.34, 0.5); u.rotation.set(0, s * 0.35, s * -0.12); } mesh(gSph(0.012), lip, 0, 0.0585, mz - 0.0025, head, 1.3, fem ? 0.42 : 0.3, 0.5); mesh(gRBox(0.03, 0.0014, 0.004), lam(0x5a2426), 0, 0.0618, mz + 0.0008, head); }
  if (o.blush && !o.zombie) { const bm = lam(tintHex(o.skin, 0xff6f92, 0.24), null, true); for (const s of sides) { const b = mesh(gSph(0.017), bm, s * 0.05, 0.095, Z(0.05, 0.095) - 0.0022, head, 1.15, 0.72, 0.22); b.rotation.y = s * 0.62; } }
  if (o.mustache) { const mm = lam(shadeHex(o.hair, 0.8), null, true); for (const s of sides) for (const [x, y, w, h, r] of [[0.0085, 0.0768, 0.019, 0.0125, -0.12], [0.0225, 0.0725, 0.0175, 0.0105, -0.55]]) { const b = mesh(gRBox(w, h, 0.0075), mm, s * x, y, Z(x, y) + 0.0022, head); b.rotation.set(0, s * (x > 0.015 ? 0.5 : 0.18), s * r); } }
  if (o.helmet) { const hm = lam(0x5a6244), hy = 0.176; mesh(gSph(0.118, 20, 10, Math.PI * 0.5), hm, 0, hy, -0.012, head, 1, 1.02, 1.16); mesh(gCyl(0.121, 0.119, 0.03), hm, 0, hy - 0.012, -0.012, head, 1, 1, 1.16); for (const s of sides) mesh(gRBox(0.018, 0.06, 0.07), hm, s * 0.108, hy - 0.045, -0.012, head); }
  if (o.acne) { const am = lam(0xcc6a6a); for (const [x, y] of [[-0.045, 0.085], [0.05, 0.1], [0.03, 0.07], [-0.03, 0.17], [0.018, 0.178], [-0.055, 0.1]]) mesh(gSph(0.0035), am, x, y, Z(x, y), head); }
  if (o.glasses) { const gm = lam(0x111111), gz = Z(0, 0.128) + 0.014; for (const s of sides) { const t = mesh(_geo.specs || (_geo.specs = new THREE.TorusGeometry(0.0235, 0.003, 6, 18)), gm, s * 0.034, 0.126, gz - 0.003, head, 1.05, 0.88, 1); t.rotation.y = s * 0.16; const arm = mesh(gRBox(0.003, 0.005, 0.1), gm, s * 0.076, 0.131, gz - 0.055, head); arm.rotation.y = s * -0.32; } mesh(gRBox(0.016, 0.004, 0.004), gm, 0, 0.13, gz, head); }
  // hair
  const st = o.hairStyle, base = st === 'pigtails' ? 'pony' : HAIR_T[st] ? st : 'short'; if (!o.cap || HAIRDROP[st]) mesh(gHairCap(base, fem), hair, 0, 0, 0, head); else mesh(gHairCap('buzz', fem), hair, 0, 0, 0, head);
  if (HAIRDROP[st]) mesh(gHairHang(st, fem), hair, 0, 0, 0, head);
  if (st === 'pony') { mesh(gSph(0.019), lam(0x2a2a2e), 0, 0.196, -0.116, head, 1, 1, 0.8); const g = gTail(); mesh(g, hair, 0, 0.196, -0.118, head); }
  if (st === 'pigtails') for (const s of sides) { mesh(gSph(0.017), lam(0x2a2a2e), s * 0.092, 0.172, -0.045, head); const t = mesh(gTail(), hair, s * 0.096, 0.172, -0.05, head, 1.05, 1.15, 1.05); t.rotation.set(0.2, s * -1.35, 0); }
  if (o.catears) { const cm = lam(0x222222), pk = lam(0xe890b0); for (const s of sides) { const e = mesh(_geo.ear || (_geo.ear = new THREE.ConeGeometry(0.036, 0.07, 4)), cm, s * 0.058, 0.272, 0.004, head, 1, 1, 0.45); e.rotation.z = -s * 0.35; const i = mesh(_geo.ear, pk, s * 0.058, 0.267, 0.01, head, 0.6, 0.68, 0.42); i.rotation.z = -s * 0.35; } }
  if (o.cap) { const cp = lam(0x2a3a6a); mesh(gHairCap('cap', fem), cp, 0, 0, 0, head); mesh(gBrim(K), cp, 0, 0, 0, head); mesh(gSph(0.0055), cp, 0, K[K.length - 1][0] + 0.013, 0, head, 1, 0.6, 1); }
  if (o.headset) { const hm = lam(0x222222); mesh(_geo.band || (_geo.band = new THREE.TorusGeometry(0.122, 0.009, 6, 20, Math.PI)), hm, 0, 0.14, -0.004, head, 0.93, 1.2, 1.5); for (const s of sides) { mesh(gCyl(0.036, 0.036, 0.028), hm, s * 0.108, 0.122, -0.004, head).rotation.z = Math.PI / 2; mesh(gCyl(0.03, 0.03, 0.03), lam(o.dj ? 0x2ad8ff : 0x3a3a3e), s * 0.11, 0.122, -0.004, head).rotation.z = Math.PI / 2; } }
}
function tintHex(a, b, k) { const f = (s) => Math.round(lerp(a >> s & 255, b >> s & 255, k)); return f(16) << 16 | f(8) << 8 | f(0); }
function gTail() { // a ponytail: full in the middle, tapering, curving away from the head
  return gGrid('tail', 12, 12, true, (u, v) => { const a = -u * Math.PI * 2, t = v, r = (0.012 + 0.021 * Math.sin(Math.min(1, t * 1.25 + 0.08) * Math.PI)) * (t > 0.98 ? 0.1 : 1) * (1 + 0.07 * Math.sin(u * 25)), y = -t * 0.23, z = -0.05 * Math.sin(t * 2.2); return [Math.sin(a) * r, y + 0.012, z + Math.cos(a) * r * 0.9]; });
}
function gBrim(K) { // a visor: follows the forehead, bends down at the sides
  const at = (u, v, h) => { const a = lerp(-0.92, 0.92, u), p = headXZ(K, a, 0.18, 0.0075), e = 1 - Math.pow(Math.abs(u * 2 - 1), 2.6), x = p[0] * (1 + 0.04 * v); return [x, 0.183 - x * x * 1.6 - 0.014 * v - h, p[1] + 0.068 * v * e]; };
  return gGrid('brim', 16, 4, false, (u, v) => at(1 - u, v, 0), (u, v) => at(1 - u, v, 0.005));
}
