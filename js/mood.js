'use strict';
// ============================================================
//  MOOD: every floor has its own lighting. Which floor gets what is fixed when the building is generated.
//  It is a bright Saturday morning outside, so apartments with windows are the safe, lit places on a dark floor.
// ============================================================
// amb: how bright the air is in the halls / in apartments. fog: colour, near, far. see: how far zombies can spot you
const MOODS = {
  normal:    { amb: 0.85, apt: 0.85, fog: [0x07080a, 14, 38], see: 1 },
  brownout:  { amb: 0.5, apt: 0.7, fog: [0x050608, 10, 34], see: 0.9 },
  emergency: { amb: 0.24, apt: 0.5, fog: [0x0c0304, 8, 32], see: 0.8 },
  blackout:  { amb: 0.055, apt: 0.42, fog: [0x010102, 5, 26], see: 0.5 },
  smoke:     { amb: 0.5, apt: 0.6, fog: [0x57504a, 0.2, 9], see: 0.55 },
};
const MOOD_LINES = {
  brownout: ['The lights are failing.', 'The lights are failing.'],
  emergency: ['Emergency lighting only.', 'Emergency lighting only.'],
  blackout: ['The power is out. (L for your flashlight.)', 'The power is out. (L for your flashlight.)'],
};
function moodOf(f) {
  const B = G.building;
  if (!B.moods) {
    const r = new RNG(B.seed * 7 + 1309), M = {}; for (const i of FLOORS) M[i] = 'normal';
    // 13 is home, 15 and 4 are the big outdoor decks: those stay as they are
    for (let tries = 0; tries < 60; tries++) {
      const deal = r.shuffle(['blackout', 'blackout', 'smoke', 'brownout', 'brownout', 'emergency', 'normal', 'normal']), fl = [11, 10, 9, 8, 7, 6, 5, 3];
      fl.forEach((n, i) => (M[n] = deal[i])); if (fl.every((n) => M[n] === 'normal' || M[n] !== M[n - 1])) break;
    }
    M[14] = 'brownout'; M[12] = M[11] === 'emergency' ? 'brownout' : r.pick(['brownout', 'emergency']); M[2] = r.pick(['smoke', 'blackout'].filter((m) => m !== M[3])); M[MZ] = M[1] = 'normal'; // the lights are on down here, and the lobby is mostly glass: daylight, at last
    B.moods = M;
  }
  return B.moods[f] || 'normal';
}

// ---------------- battery-powered fixtures, built with the floor ----------------
function moodFixtures(F) {
  if (F.mood === 'normal') return;
  const red = F.mood === 'emergency', H = WALL_H;
  for (const k in F.stairs) { // a lit EXIT over each stairwell door, so there is always something to walk toward
    const s = F.stairs[k], a = s.map.f(s.du - 0.3, -0.1), b = s.map.f(s.du + 0.3, -0.15), o = s.map.f(s.du, -0.75);
    F.eb.box(Math.min(a[0], b[0]), 2.32, Math.min(a[1], b[1]), Math.max(a[0], b[0]), 2.5, Math.max(a[1], b[1]), 0x40ff70);
    F.lights.push({ x: o[0], z: o[1], y: 2.35, color: 0x40ff70, intensity: 0.75, em: true });
  }
  if (F.mood === 'brownout') return;
  const r = new RNG(G.building.seed + F.num * 331);
  for (const h of F.L.halls) {
    const along = h[2] - h[0] > h[3] - h[1], len = along ? h[2] - h[0] : h[3] - h[1], gap = red ? 9 : 13, n = Math.max(1, Math.round(len / gap));
    for (let i = 0; i < n; i++) {
      if (!red && r.chance(0.35)) continue; // flat battery
      const t = (i + 0.35 + r.next() * 0.3) / n, x = along ? lerp(h[0], h[2], t) : (h[0] + h[2]) / 2, z = along ? (h[1] + h[3]) / 2 : lerp(h[1], h[3], t);
      if (!F.rooms[F.roomAt(x, z)] || !F.rooms[F.roomAt(x, z)].hall) continue;
      const w = 0.09, l = 0.16; F.eb.box(x - (along ? l : w), H - 0.09, z - (along ? w : l), x + (along ? l : w), H - 0.01, z + (along ? w : l), red ? 0xff2a18 : 0xffb868);
      F.lights.push({ x, z, y: H - 0.3, color: red ? 0xff2414 : 0xffa850, intensity: red ? 5 : 0.5, em: true, pulse: red, ph: r.next() * 0.8 });
    }
  }
}

// ---------------- mains power ----------------
const PWR = { k: 1, t: 0, dark: 0 };
function moodPower(F) { return !F ? 1 : F.mood === 'blackout' ? 0 : F.mood === 'emergency' ? 0.1 : F.mood === 'smoke' ? 0.5 : F.mood === 'brownout' ? PWR.k : 1; }
function updatePower(F, dt) {
  if (F.mood !== 'brownout') return;
  PWR.t -= dt;
  if (PWR.t <= 0) {
    if (PWR.dark > 0) { PWR.dark = 0; PWR.want = 0.8; PWR.t = 2 + Math.random() * 6; Audio.noise(0.25, 1800, 3, 0.22, 0.2, 'bandpass'); } // struggles back on
    else if (Math.random() < 0.28) { PWR.dark = 1; PWR.want = 0; PWR.t = 1.4 + Math.random() * 2.2; Audio.noise(0.06, 900, 2, 0.5, 0.05, 'bandpass'); } // the whole floor drops
    else { PWR.want = 0.25 + Math.random() * 0.65; PWR.t = 0.05 + Math.random() * (Math.random() < 0.5 ? 0.15 : 1.6); }
  }
  PWR.k = lerp(PWR.k, PWR.want === undefined ? 0.8 : PWR.want, Math.min(1, dt * 22));
}
function lampLevel(F, s) { // brightness multiplier for one light source
  if (s.sun || s.window || s.gen) return 1;
  if (s.pulse) { const u = (G.time * 0.55 + s.ph) % 1; return 0.12 + 0.95 * Math.pow(Math.max(0, Math.sin(u * Math.PI)), 3); } // sweeping beacon
  return s.em ? 1 : moodPower(F);
}

// ---------------- every frame ----------------
let _fogC = null, _outC = null;
const AIR = { amb: 0.85, near: 14, far: 38, glow: 1 };
const DARK_MATS = ['glow', 'decal', 'blood'];
function updateMood(F, dt, first) {
  const P = G.player, M = MOODS[F.mood], rm = F.rooms[F.roomAt(P.x, P.z)] || {}, out = P.fall || P.vault || rm.outdoor;
  if (!_fogC) { _fogC = new THREE.Color(0x07080a); _outC = new THREE.Color(); }
  updatePower(F, dt);
  const k = first ? 1 : Math.min(1, dt * 2.2), apt = !!rm.pre || (!rm.hall && !rm.stair && rm.elev === undefined && F.num >= 2), smoke = F.mood === 'smoke';
  AIR.st = lerp(AIR.st || 0, rm.stair ? 1 : 0, k);
  let amb = rm.stair ? 0.4 : rm.elev !== undefined ? Math.max(0.5, M.amb) : apt ? M.apt : M.amb;
  if (F.num < 2 && F.mood === 'normal' && rm.elev === undefined && !rm.stair) amb *= F.num === 1 ? 1.25 : 1.1;
  if (F.mood === 'brownout' && !apt && !rm.stair) amb = 0.14 + 0.5 * PWR.k;
  AIR.amb = lerp(AIR.amb, amb, F.mood === 'brownout' && !rm.stair ? Math.min(1, dt * 14) : k);
  const fg = rm.stair ? MOODS.normal.fog : M.fog; AIR.near = lerp(AIR.near, apt && smoke ? 3 : fg[1], k); AIR.far = lerp(AIR.far, apt && smoke ? 24 : fg[2], k); _fogC.lerp(_outC.setHex(fg[0]), k);
  AIR.glow = clamp(AIR.amb / 0.85, 0.1, 1);
  const o = G.outT || 0, gl = lerp(AIR.glow, 1, o);
  // things drawn unlit (screens, posters, signs, stains) must not shine in the dark
  MAT.glow.color.setScalar(gl); MAT.decal.color.setScalar(gl); MAT.blood.color.setHex(0x5a0000).multiplyScalar(gl); MAT.lamp.color.setScalar(Math.max(0.03, moodPower(F)));
  if (Math.abs((AIR.em || 0) - gl) > 0.004) { AIR.em = gl; for (const k in _plastic) _plastic[k].emissiveIntensity = gl; } // people have a faint sheen of their own; not in a blackout
  G.hemi.groundColor.setHex(F.num < 2 ? 0x8a8478 : 0x2c2e32); if (AIR.st) G.hemi.groundColor.lerp(_outC.setHex(0x2c2e32), AIR.st); // pale polished floors bounce light onto the ceiling
  G.hemi.color.setHex(0xe6edf4); if (F.mood === 'emergency') G.hemi.color.lerp(_outC.setHex(0xff5040), 0.6 * (1 - o) * (1 - AIR.st));
  MAT.beacon.color.setScalar(F.mood === 'emergency' ? 0.55 + 0.45 * Math.sin(G.time * 3.4) : 1);
  for (const m of F.signMats) m.color.setScalar(gl);
  // how easy you are to see
  const lit = P.flash ? 1.15 : 1, dark = !out && AIR.amb < 0.35 || smoke && !rm.stair;
  G.visible = out ? 1 : dark ? Math.min(1, (smoke ? M.see : lerp(0.5, 1, AIR.amb / 0.5)) * (P.flash ? 1.9 : 1)) * (P.flash ? lit : 1) : 1;
  // your own hands get the same light as the room
  const v = lerp(0.16, 1, Math.min(1, lerp(AIR.amb, 0.85, o) / 0.85)) + (P.flash ? 0.12 : 0); G.vmHemi.intensity = 1.6 * v; G.vmSun.intensity = 0.8 * v;
  updateSmoke(F, dt, smoke && !out && !rm.stair);
}

// ---------------- drifting smoke ----------------
let _puffMat = null;
function updateSmoke(F, dt, on) {
  if (!on) { if (F.puffs) for (const p of F.puffs) p.visible = false; return; }
  const P = G.player;
  if (!_puffMat) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d'), gr = g.createRadialGradient(64, 64, 4, 64, 64, 62);
    gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    _puffMat = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), color: 0x6a625a, transparent: true, opacity: 0.5, depthWrite: false, fog: false });
  }
  if (!F.puffs) { F.puffs = []; for (let i = 0; i < 18; i++) { const s = new THREE.Sprite(_puffMat); s.userData = { a: Math.random() * 6.28, v: 0.12 + Math.random() * 0.2 }; s.position.set(1e4, 0, 0); F.puffs.push(s); F.dyn.add(s); } }
  _puffMat.color.setHex(0x7a7168).multiplyScalar(0.45 + AIR.amb);
  for (const s of F.puffs) {
    s.visible = true; const u = s.userData; s.position.x += Math.sin(u.a) * u.v * dt; s.position.z += Math.cos(u.a) * u.v * dt;
    const d = dist2(s.position.x, s.position.z, P.x, P.z);
    if (d > 8.5) { for (let k = 0; k < 6; k++) { const a = Math.random() * 6.28, q = 2.2 + Math.random() * 5.5, x = P.x + Math.sin(a) * q, z = P.z + Math.cos(a) * q; if (!F.roomAt(x, z)) continue; s.position.set(x, 1.2 + Math.random() * 1.4, z); s.scale.setScalar(1.8 + Math.random() * 1.8); break; } }
  }
}
function moodLine(F) { const L = MOOD_LINES[F.mood]; return L ? L[Math.floor(F.num) % L.length] : ''; }
