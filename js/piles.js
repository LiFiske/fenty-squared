'use strict';
// ============================================================
//  STAIR BARRICADES: whatever the upstairs neighbours could carry, thrown down the flight to keep things from coming up.
//  Each one is 3 to 7 real pieces. You can haul them off one at a time (7 seconds each), but there is only one other
//  place to put them: the flight on the other side of the landing. It takes at least PILE_MIN pieces to block a flight;
//  fewer than that get stood against the wall and you can walk past.
// ============================================================
const PILE_T = 7, PILE_MIN = 3;
// how each thing ends up lying: turns are [x, z] quarter-ish turns that look like it was dropped there
const PILE_KINDS = {
  couch: { n: 'couch', s: 0.86, t: [[0, 1.5], [0.12, 0], [1.75, 0]], big: 1 }, mattress: { n: 'mattress', s: 0.82, t: [[1.35, 0], [1.2, 0.12]], big: 1 }, dresser: { n: 'dresser', s: 1, t: [[0, 0.08], [0, 1.5], [1.5, 0]], big: 1 },
  wardrobe: { n: 'wardrobe', s: 0.9, t: [[1.45, 0], [0, 1.42]], big: 1 }, shelf: { n: 'bookshelf', s: 0.92, t: [[0, 1.35], [1.3, 0.1], [0.2, 0.2]], big: 1 }, table: { n: 'table', s: 1, t: [[1.45, 0], [3.05, 0.1], [0.3, 0.9]], big: 1 }, fridge: { n: 'fridge', s: 0.92, t: [[1.5, 0], [0.06, 0.05]], big: 1 },
  chair: { n: 'office chair', s: 0.95, t: [[1.6, 0.2], [2.8, 0.3], [0.2, 1.2]] }, lawn: { n: 'lawn chair', s: 1, t: [[1.3, 0.3], [2.9, 0], [0.4, 0.8]] }, nightstand: { n: 'nightstand', s: 1, t: [[0, 0.1], [1.5, 0], [0.1, 1.5]] }, boxes: { n: 'moving boxes', s: 0.72, t: [[0, 0.05], [0.12, 0]] }, tv: { n: 'TV stand', s: 0.85, t: [[0, 0.2], [1.4, 0.1]] },
  footlocker: { n: 'footlocker', s: 0.95, t: [[0, 0.12], [1.5, 0]] }, trash: { n: 'garbage bags', s: 1, t: [[0, 0]] }, suitcase: { n: 'suitcase', s: 1, t: [[0.1, 0.1], [0, 1.4]] }, plant: { n: 'potted plant', s: 1, t: [[1.4, 0.2], [0.25, 0.2]] }, beanbag: { n: 'beanbag', s: 0.85, t: [[0.2, 0.1]] },
};
const PILE_BIG = Object.keys(PILE_KINDS).filter((k) => PILE_KINDS[k].big), PILE_SMALL = Object.keys(PILE_KINDS).filter((k) => !PILE_KINDS[k].big);

// ---------------- state ----------------
function pileRule(f, k) { // which flight the neighbours shut, going down from floor f. At most one per floor, so there is always a way
  if (f <= 1 || f === MZ) return false; if (f === 2 || f === 13) return k === 'SE';
  const r = hashStr('stairs' + (G.building ? G.building.seed : 0) + ':' + f) % 100; return r < 35 ? false : r < 68 ? k === 'NW' : k === 'SE';
}
function pileOf(f, k) {
  const key = k + f, A = G.piles || (G.piles = {}); if (A[key] !== undefined) return A[key]; if (!pileRule(f, k)) return (A[key] = null);
  const r = new RNG(hashStr('pile' + key + (G.building ? G.building.seed : 0))), n = r.int(3, 7), it = [];
  const big = Math.max(3, n - 2); let last = ''; for (let i = 0; i < n; i++) { let q; do q = r.pick(i < big ? PILE_BIG : PILE_SMALL); while (q === last); last = q; it.push({ q, t: r.pick(PILE_KINDS[q].t), a: r.next() * 6.28, j: r.int(1, 1e9) }); }
  return (A[key] = { f, k, n, it, m: 0, spots: {} }); // m: how many are on the up side now
}
function pileSave() { const o = {}; for (const k in G.piles || {}) if (G.piles[k] && G.piles[k].m) o[k] = G.piles[k].m; return o; }
function pileLoad(o) { G.piles = {}; for (const key in o || {}) { const p = pileOf(+key.slice(2), key.slice(0, 2)); if (p) p.m = o[key]; } }
function stairBlocked(f, k) { if (f <= 1) return true; const p = pileOf(f, k); return !!p && p.n - p.m >= PILE_MIN; } // the flight going DOWN from floor f
function upBlocked(f, k) { const p = f > 1 ? pileOf(f, k) : null; return !!p && p.m >= PILE_MIN; } // the flight going UP from floor f
function stairNext(f, k) { const a = FLOORS.filter((q) => k !== 'SE' || q !== MZ), i = a.indexOf(f); return a[i - 1]; }
function wayDown(f, k) { const n = stairNext(f, k); return n !== undefined && !stairBlocked(f, k) && !upBlocked(n, k); }

// ---------------- the pieces themselves ----------------
const _pileGeo = {};
function pileMesh(q) { // built once per kind: { parts: [mesh], box }
  if (!_pe) { _pe = new THREE.Euler(); _pq = new THREE.Quaternion(); _pv = new THREE.Vector3(); }
  if (_pileGeo[q]) return _pileGeo[q]; const name = q === 'lawn' ? 'chair' : q, f = FURN[name], K = PILE_KINDS[q], rng = new RNG(hashStr('pk' + q));
  const F = { pb: new PropBuilder(), gb: new MeshBuilder(), db: new MeshBuilder(), lb: new MeshBuilder(), colliders: [], interact: [], lights: [], signs: [], decals: [], _pc: {}, collider() { return {}; } }, m = { f: (u, v) => [u, v] };
  const c = { F, u: null, plan: {}, tenant: 'normie', rng, drng: rng, W: f[0], D: f[1], m, placed: [], reserved: [], zones: [], toW: (r) => r.slice() };
  const was = _propKind; _propKind = PROP_KIND[name] || null; f[2](c, [0, 0, f[0], f[1]], 'v0', q === 'lawn' ? { kind: 'lawn' } : q === 'table' ? {} : {}); _propKind = was;
  const parts = F.pb.buildAll(), box = new THREE.Box3(); for (const p of parts) { p.geometry.computeBoundingBox(); box.union(p.geometry.boundingBox); }
  const ctr = box.getCenter(new THREE.Vector3()); for (const p of parts) p.geometry.translate(-ctr.x, -ctr.y, -ctr.z); const h = box.getSize(new THREE.Vector3()).multiplyScalar(K.s / 2);
  return (_pileGeo[q] = { parts, h, s: K.s });
}
let _pe, _pq, _pv;
function pileQuat(it, up) { return new THREE.Quaternion().setFromEuler(_pe.set(it.t[0], it.a + (up ? 1.1 : 0), it.t[1], 'YXZ')); }
// one or two left over: stood on end against the outer wall, out of the way
function pileLoose(p, s, up) {
  const key = up ? 'ul' : 'dl'; if (p.spots[key]) return p.spots[key]; const W = s.W / 2 - 0.2, slope = SH / 2 / (s.V2 - s.V1), hi = (up ? 1 : -1) * s.sg > 0, list = up ? p.it.slice().reverse() : p.it; let v = 0.04;
  return (p.spots[key] = list.slice(0, 2).map((it) => {
    const M = pileMesh(it.q); let best = null; for (const [x, y, z] of [[0, 0, 0], [0, 1.5708, 0], [1.5708, 0, 0], [0, 0, 1.5708], [1.5708, 1.5708, 0], [1.5708, 0, 1.5708]]) { const q = new THREE.Quaternion().setFromEuler(_pe.set(x, y, z, 'YXZ')), e = [0, 0, 0]; for (let i = 0; i < 3; i++) { _pv.set(i === 0 ? M.h.x : 0, i === 1 ? M.h.y : 0, i === 2 ? M.h.z : 0).applyQuaternion(q); e[0] += Math.abs(_pv.x); e[1] += Math.abs(_pv.y); e[2] += Math.abs(_pv.z); } const sc = e[0] + e[2] * 0.6 + Math.max(0, e[1] - 1.0) * 4; if (!best || sc < best.sc) best = { sc, q, e }; }
    const { q, e } = best, c = v + e[2], b = up ? (v + e[2] * 2) * slope : -v * slope; v += e[2] * 2 + 0.05; return { u: hi ? W + 0.08 - e[0] : e[0] - 0.02, v: c, y: b + e[1] - 0.04, q };
  }));
}
// drop the first n pieces of a list into the flight one after another, each where it settles lowest
function pileSpots(p, s, up) {
  const key = up ? 'u' : 'd'; if (p.spots[key]) return p.spots[key];
  const W = s.W / 2 - 0.2, L = 1.0, C = 0.1, nu = Math.ceil(W / C), nv = Math.ceil(L / C), slope = SH / 2 / (s.V2 - s.V1), g = (v) => (up ? 1 : -1) * v * slope, H = new Float32Array(nu * nv).fill(-9), out = [];
  const list = up ? p.it.slice().reverse() : p.it, r = new RNG(hashStr('spot' + key + p.k + p.f + (G.building ? G.building.seed : 0)));
  for (const it of list) {
    const M = pileMesh(it.q); let best = null;
    for (let a = 0; a < 5; a++) {
      const turn = a * 0.63 * (a % 2 ? 1 : -1), q = pileQuat(it, up); q.premultiply(_pq.setFromAxisAngle(_pv.set(0, 1, 0), turn));
      const e = [0, 0, 0]; for (let i = 0; i < 3; i++) { _pv.set(i === 0 ? M.h.x : 0, i === 1 ? M.h.y : 0, i === 2 ? M.h.z : 0).applyQuaternion(q); e[0] += Math.abs(_pv.x); e[1] += Math.abs(_pv.y); e[2] += Math.abs(_pv.z); } // half extents; x = across the flight
      const over = Math.max(0, e[0] - W / 2) + Math.max(0, e[2] - 0.72); const lu = Math.max(0, W / 2 - e[0]), lv = Math.max(0.04, L / 2 - e[2]);
      for (let c = 0; c < 9; c++) {
        const u = W / 2 + (r.next() * 2 - 1) * lu, v = L / 2 + (r.next() * 2 - 1) * lv; let b = g(clamp(v, 0, L)) - 0.05; const kx = e[0] * 0.8, kz = e[2] * 0.8;
        for (let j = Math.max(0, Math.floor((v - kz) / C)); j < Math.min(nv, Math.ceil((v + kz) / C)); j++) for (let i = Math.max(0, Math.floor((u - kx) / C)); i < Math.min(nu, Math.ceil((u + kx) / C)); i++) b = Math.max(b, H[j * nu + i]);
        const top = b + e[1] * 2, sc = top + over * 3 + r.next() * 0.12 + (b > 0.35 ? (up ? 1 : -1) * (v - L / 2) * 0.9 : 0); if (!best || sc < best.sc) best = { sc, u, v, b, e, q };
      }
    }
    if (best.b + best.e[1] * 2 > 1.95) best.b = Math.max(g(best.v), 1.95 - best.e[1] * 2); const { u, v, b, e } = best; // jammed in under the flight above
    for (let j = Math.max(0, Math.floor((v - e[2] * 0.8) / C)); j < Math.min(nv, Math.ceil((v + e[2] * 0.8) / C)); j++) for (let i = Math.max(0, Math.floor((u - e[0] * 0.8) / C)); i < Math.min(nu, Math.ceil((u + e[0] * 0.8) / C)); i++) H[j * nu + i] = Math.max(H[j * nu + i], b + e[1] * 1.8);
    out.push({ u, v, y: b + e[1], q: best.q });
  }
  return (p.spots[key] = out);
}
function pilePlace(s, p, i) { // where piece i lies right now: position in the shaft and turn
  const up = i >= p.n - p.m, S = ((up ? p.m : p.n - p.m) < PILE_MIN ? pileLoose : pileSpots)(p, s, up)[up ? p.n - 1 - i : i], c0 = sideU(s, up) - (s.W / 2 - 0.2) / 2, w = s.map.f(c0 + S.u, s.V1 + (up ? 0.16 : 0.06) + S.v);
  const a = s.map.f(0, 0), b = s.map.f(1, 0), n = s.map.f(0, 1), M = new THREE.Matrix4().makeBasis(new THREE.Vector3(b[0] - a[0], 0, b[1] - a[1]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(n[0] - a[0], 0, n[1] - a[1]));
  if (M.determinant() < 0) M.makeBasis(new THREE.Vector3(a[0] - b[0], 0, a[1] - b[1]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(n[0] - a[0], 0, n[1] - a[1]));
  return { x: w[0], y: S.y, z: w[1], q: new THREE.Quaternion().setFromRotationMatrix(M).multiply(S.q) };
}
// one floor's view of every barricade in its two shafts
function buildPiles(F) {
  F.piles = [];
  for (const k in F.stairs) {
    const s = F.stairs[k];
    for (let l = Math.max(s.lo, -2); l <= Math.min(s.hi, 2); l++) {
      const p = pileOf(s.num(l), k); if (!p) continue; const g = new THREE.Group(), V = { p, s, l, g, m: -1, pcs: [] }; g.position.y = l * SH;
      for (const it of p.it) { const M = pileMesh(it.q), o = new THREE.Group(); o.scale.setScalar(M.s); for (const q of M.parts) { const c = new THREE.Mesh(q.geometry, q.material); c.matrixAutoUpdate = false; o.add(c); } g.add(o); V.pcs.push({ o, tw: null }); }
      F.dyn.add(g); F.piles.push(V); pileSync(V, false);
      if (l === 0) for (const up of [false, true]) { const w = s.map.f(sideU(s, up), s.V1 + 0.4); F.interact.push({ type: 'pile', pile: p, view: V, up, name: 'Barricade', x: w[0], z: w[1], y: up ? 0.95 : 0.35, r: 0.8, live: () => up ? p.m > 0 : p.m < p.n }); }
    }
  }
}
function pileSync(V, glide) {
  const p = V.p; V.m = p.m;
  p.it.forEach((it, i) => { const c = V.pcs[i], t = pilePlace(V.s, p, i); if (!glide || c.o.position.distanceToSquared(_pv.set(t.x, t.y, t.z)) < 1e-4) { c.tw = null; c.o.position.set(t.x, t.y, t.z); c.o.quaternion.copy(t.q); } else c.tw = { t: 0, a: c.o.position.clone(), qa: c.o.quaternion.clone(), b: t }; });
}
function updatePiles(F, dt) {
  const P = G.player, S = P.search && P.search.view ? P.search : null;
  for (const V of F.piles || []) {
    V.g.visible = dist2(P.x, P.z, V.s.arrive[0], V.s.arrive[1]) < 11 || shaftAt(F, P.x, P.z) === V.s; if (V.m !== V.p.m) pileSync(V, V.l === 0);
    V.pcs.forEach((c) => { if (!c.tw) return; const w = c.tw; w.t += dt / 0.75; const k = Math.min(1, w.t), e = k * k * (3 - 2 * k); c.o.position.set(lerp(w.a.x, w.b.x, e), lerp(w.a.y, w.b.y, e) + Math.sin(k * Math.PI) * 0.35, lerp(w.a.z, w.b.z, e)); c.o.quaternion.slerpQuaternions(w.qa, w.b.q, e); if (k >= 1) { c.tw = null; Audio.at(w.b.x, w.b.z, () => { Audio.thud(); Audio.noise(0.25, 900, 2, 0.35, 0.2, 'bandpass'); }, { gain: 1.2, y: 0.4 }); } });
    if (S && S.view === V) { // working it loose
      const c = V.pcs[S.i], t = pilePlace(V.s, V.p, S.i), k = S.t / S.dur, j = Math.sin(S.t * 9) * 0.5 + Math.sin(S.t * 5.3); c.o.position.set(t.x + j * 0.012, t.y + Math.max(0, k - 0.35) * 0.3 + Math.abs(j) * 0.008, t.z + j * 0.01); c.o.quaternion.copy(t.q).premultiply(_pq.setFromEuler(_pe.set(j * 0.02, j * 0.025 * k, j * 0.03)));
      V.held = S.i; S.scr = (S.scr || 0) - dt; if (S.scr <= 0) { S.scr = 0.9 + Math.random() * 0.7; Audio.at(t.x, t.z, () => { Audio.noise(0.35, 420 + Math.random() * 500, 3, 0.5, 0.3, 'bandpass'); Audio.tone(120 + Math.random() * 90, 0.3, 'sawtooth', 0.05, 40); }, { y: 0.4 }); makeNoise(P.x, P.z, 7); }
    } else if (V.held !== undefined) { V.held = undefined; pileSync(V, false); }
  }
}
function pileMove(F, f) { // one piece from this side to the other
  const P = G.player, p = f.pile, up = f.up, i = up ? p.n - p.m : p.n - p.m - 1, left = up ? p.m : p.n - p.m, nm = PILE_KINDS[p.it[i].q].n;
  P.search = { t: 0, dur: PILE_T, view: f.view, i, label: `Moving the ${nm}... (${left < PILE_MIN ? left + ' left' : left - PILE_MIN + 1 + ' to go'})`, stop: 'You stopped. The piece is back where it was.', done: () => {
    const V = f.view; p.m += up ? -1 : 1; const l2 = up ? p.m : p.n - p.m, far = p.n - l2; V.held = undefined; pileSync(V, true); makeNoise(P.x, P.z, 10); // whatever is left settles again
    if (l2 >= PILE_MIN) { pileMove(F, f); return; } const shut = far >= PILE_MIN ? 'The way ' + (up ? 'down' : 'up') + ' is blocked now.' : '';
    if (left < PILE_MIN) { if (far === PILE_MIN) { logMsg(shut, 'bad'); G.flowT = 0; if (G.introDone) floorArrival(F.num, true); } if (l2 > 0) pileMove(F, f); return; } // clearing out the leftovers
    logMsg('The way ' + (up ? 'up' : 'down') + ' is clear. ' + shut, 'good'); G.flowT = 0; if (G.introDone) floorArrival(F.num, true);
  } };
}
function pilePrompt(f) { const p = f.pile, left = f.up ? p.m : p.n - p.m; const go = left - PILE_MIN + 1, to = f.up ? 'DOWN' : 'UP'; if (go <= 0) return `<span class="key">E</span>Move the rest out of the way<span class="sub">You can already get past. They end up on the stairs going ${to}</span>`;
  return `<span class="key">E</span>Pull the barricade apart<span class="sub">${left} pieces. Move ${go} to get through, ${PILE_T} seconds each. They end up on the stairs going ${to}</span>`; }
