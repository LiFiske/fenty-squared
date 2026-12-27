'use strict';
// ============================================================
//  REALISM: photographed surfaces, baked light for each floor, lamps and a flashlight that cast shadows
// ============================================================
// Every texture is balanced to the same brightness, so the building's own paint colors (vertex colors) still decide the color.
// If a file can't load, the old drawn texture simply stays.
const SURF = { // file, tiles per texture unit, roughness, metalness, bump, reflections, starting texture
  hallcarpet: ['hallcarpet', 2.2, 1, 0, 1.1, 0, 'hallcarpet'], carpet: ['carpet', 2, 1, 0, 1, 0, 'wall'], boardConcrete: ['rawconcrete', 0.67, 1, 0, 0.9, 0.1, 'boardConcrete'],
  polish: ['polish', 0.5, 0.45, 0, 0.25, 0.7, 'polish'], concrete: ['concrete', 0.8, 1, 0, 0.8, 0.05, 'concrete'], wall: ['plaster', 1.4, 0.8, 0, 0.22, 0.12, 'wall'], prop: ['plaster', 2, 0.75, 0, 0.12, 0.18, 'wall'],
  tile: ['tile', 1.7, 0.6, 0, 0.8, 0.5, 'tile'], wood: ['floorwood', 2, 0.85, 0, 0.8, 0.3, 'wood'], plank: ['plank', 1.25, 0.8, 0, 0.7, 0.3, 'plank'], ceilV: ['concrete', 0.8, 1, 0, 0.6, 0, 'concrete'],
  pWood: ['wood', 3.4, 0.8, 0, 0.5, 0.25, 'wall'], pFabric: ['fabric', 5, 1, 0, 1.2, 0, 'wall'], pMetal: ['brushed', 3, 0.7, 0.85, 0.4, 1, 'wall'], pGloss: [null, 1, 0.22, 0, 0, 0.55, null], pMirror: [null, 1, 0.04, 1, 0, 1.1, null], pLeather: ['leather', 4, 0.8, 0, 0.7, 0.35, 'wall'],
};
const REAL = { tex: {}, mats: [], spots: [], u: null };
function realTex(file, kind, rx, ry, rot, done) {
  const key = [file, kind, rx, ry, rot].join('|'); let e = REAL.tex[key];
  if (!e) {
    e = REAL.tex[key] = { t: null, wait: [] };
    assetUrl('textures', file + '_' + kind + '.jpg', (url) => new THREE.TextureLoader().load(url, (t) => {
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.rotation = rot; t.anisotropy = 8; if (kind === 'c') t.colorSpace = THREE.SRGBColorSpace;
      e.t = t; for (const f of e.wait) f(t); e.wait.length = 0;
    }, undefined, () => {}));
  }
  if (e.t) done(e.t); else e.wait.push(done);
}
function realMat(file, rx, ry, rot, o, bump, env) {
  const m = new THREE.MeshStandardMaterial(o); m.envMapIntensity = env; m.userData.env = env; if (env) m.envMap = REAL.env; REAL.mats.push(m); if (!file) return m;
  realTex(file, 'c', rx, ry, rot, (t) => { m.map = t; m.needsUpdate = true; });
  realTex(file, 'n', rx, ry, rot, (t) => { m.normalMap = t; m.normalScale.set(bump, bump); m.needsUpdate = true; });
  realTex(file, 'r', rx, ry, rot, (t) => { m.roughnessMap = t; m.needsUpdate = true; });
  return m;
}
function initRealism() {
  // something for shiny things to reflect: a dim room, ceiling panels, one bright window side
  const s = new THREE.Scene(), add = (w, h, d, c, x, y, z, side) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c, c, c * 1.03), side: side || THREE.FrontSide })); m.position.set(x, y, z); s.add(m); };
  add(10, 4, 10, 0.16, 0, 1, 0, THREE.BackSide); for (const x of [-2.5, 2.5]) for (const z of [-3, 0, 3]) add(0.9, 0.05, 0.9, 7, x, 2.9, z); add(0.05, 2, 6, 2.2, 4.9, 1.2, 0);
  const pm = new THREE.PMREMGenerator(renderer); REAL.env = pm.fromScene(s, 0.03).texture; pm.dispose();
  const old = Object.assign({}, MAT);
  for (const k in SURF) { const [f, rep, rough, metal, bump, env, from] = SURF[k]; MAT[k] = realMat(f, rep, rep, 0, { map: from ? old[from].map : null, vertexColors: true, roughness: rough, metalness: metal }, bump, env); }
  const Q = Math.PI / 2;
  MAT.doorApt = realMat('doorwood', 1, 1.6, Q, { color: 0x5a4438, roughness: 0.75 }, 0.9, 0.3);
  MAT.door = realMat('wood', 1, 1.6, Q, { color: 0xb08a62, roughness: 0.8 }, 0.5, 0.25);
  MAT.doorStair = realMat('blackmetal', 0.8, 1.6, 0, { color: 0x4a4c50, roughness: 0.75, metalness: 0.2 }, 0.5, 0.35);
  MAT.lever = realMat('brushed', 1, 1, 0, { color: 0xe4e6ea, roughness: 0.45, metalness: 0.9 }, 0.3, 1.2);

  // baked light: sampled by everything that is lit, people included
  const one = new THREE.Data3DTexture(new Uint8Array([0, 0, 0, 255]), 1, 1, 1); one.needsUpdate = true;
  REAL.u = { uLVa: { value: one }, uLVb: { value: one }, uLVs: { value: new THREE.Vector4(1, 1, 1, 0) }, uLVp: { value: 1 } };
  THREE.Material.prototype.onBeforeCompile = function (sh) { bakedLight(sh); };
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // the ceiling lamps nearest to you are real, and cast real shadows; the rest are baked
  for (let i = 0; i < 2; i++) {
    const l = new THREE.SpotLight(0xffffff, 0, 7, 1.02, 0.75, 2); l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.camera.near = 0.15; l.shadow.bias = -0.0006; l.shadow.normalBias = 0.02; l.shadow.radius = 5; l.shadow.autoUpdate = false;
    l.position.set(0, 2.6, 0); scene.add(l); scene.add(l.target); REAL.spots.push(l);
  }
  const f = G.flashlight; f.castShadow = true; f.shadow.mapSize.set(1024, 1024); f.shadow.camera.near = 0.35; f.shadow.bias = -0.0008; f.shadow.normalBias = 0.02; f.shadow.radius = 3; f.shadow.autoUpdate = false;
}
function bakedLight(sh) {
  if (!sh.fragmentShader.includes('#include <lights_fragment_begin>') || !sh.vertexShader.includes('#include <project_vertex>')) return;
  Object.assign(sh.uniforms, REAL.u);
  sh.vertexShader = 'varying vec3 vLVp;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vLVp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
  sh.fragmentShader = 'uniform highp sampler3D uLVa, uLVb; uniform vec4 uLVs; uniform float uLVp; varying vec3 vLVp;\n' + sh.fragmentShader.replace('#include <lights_fragment_begin>', `#include <lights_fragment_begin>
  if (uLVs.w > 0.5) {
    vec3 lvN = inverseTransformDirection(normal, viewMatrix), lvQ = (vLVp + lvN * 0.16) / uLVs.xyz;
    vec4 lvA = texture(uLVa, lvQ), lvB = texture(uLVb, lvQ); float lvU = lvN.y;
    irradiance = irradiance * lvA.a + (lvA.rgb * lvA.rgb * uLVp * (lvU > 0.0 ? mix(0.72, 1.0, lvU) : mix(0.72, 0.28, -lvU)) + lvB.rgb * lvB.rgb * mix(1.0, 0.75, abs(lvU))) * 8.0;
  }`)
  // people keep their computer-animated look: a little less light and color than the building around them
  .replace('#include <opaque_fragment>', `#ifdef PHONG
  if (uLVs.w > 0.5) outgoingLight = mix(vec3(dot(outgoingLight, vec3(0.3, 0.59, 0.11))), outgoingLight, 0.78) * 0.5;
  #endif
  #include <opaque_fragment>`);
}

// How much light reaches each quarter-metre of the floor, eight layers up. Light goes through open doorways, not through walls.
const LV_H = 4, LV_N = 8;
function* bakeFloorLight(F) {
  const C = F.cols, R = F.rows, room = F.room, n = C * R * LV_N, A = new Float32Array(n * 3), B = new Float32Array(n * 3), S = new Float32Array(n).fill(1), pass = new Set();
  for (const o of F.openings) {
    if (o.door && o.door.key !== 'deck') continue; // a shut door keeps the light in
    if (Math.abs(o.x1 - o.x2) < 0.01) { const i = Math.round(o.x1 / CELL); for (let j = Math.round(o.z1 / CELL); j < Math.round(o.z2 / CELL); j++) pass.add(j * C + i); }
    else { const j = Math.round(o.z1 / CELL); for (let i = Math.round(o.x1 / CELL); i < Math.round(o.x2 / CELL); i++) pass.add(-(j * C + i) - 1); }
  }
  const open = (i, j, di, dj) => { // may light step from this cell to its neighbour?
    const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= C || b >= R) return false; const r = room[b * C + a]; if (!r) return false; if (r === room[j * C + i]) return true;
    return di ? pass.has(j * C + Math.max(i, a)) : pass.has(-(Math.max(j, b) * C + i) - 1);
  };
  // corners and the undersides of things are darker
  for (let j = 0; j < R; j++) for (let i = 0; i < C; i++) { const id = room[j * C + i]; if (!id || F.rooms[id].outdoor) continue; let w = 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!open(i, j, a, b)) w++; const s = w ? w > 1 ? 0.55 : 0.75 : 1; for (let y = 0; y < LV_N; y++) S[i + y * C + j * C * LV_N] = s * (y === 0 ? 0.85 : 1); }
  for (const c of F.colliders) { if (c.tag !== 'furn' || c.h > 2.4) continue;
    for (let j = Math.max(0, Math.floor(c.z1 / CELL)); j <= Math.min(R - 1, Math.floor(c.z2 / CELL)); j++) for (let i = Math.max(0, Math.floor(c.x1 / CELL)); i <= Math.min(C - 1, Math.floor(c.x2 / CELL)); i++) { const x = (i + 0.5) * CELL, z = (j + 0.5) * CELL; if (x < c.x1 || x > c.x2 || z < c.z1 || z > c.z2) continue; for (let y = 0; y < LV_N && (y + 0.7) * LV_H / LV_N < c.h; y++) S[i + y * C + j * C * LV_N] *= 0.45; } }
  let baked = 0; const steps = new Int32Array(C * R).fill(-1), q = [], col = new THREE.Color();
  for (const l of F.lights) {
    if (l.pulse || l.nb) continue;
    const i0 = Math.floor(l.x / CELL), j0 = Math.floor(l.z / CELL); if (i0 < 0 || j0 < 0 || i0 >= C || j0 >= R || !room[j0 * C + i0]) continue;
    const day = l.window || l.sun, lamp = !day && l.y > 2.1, T = day || l.em || l.gen ? B : A, k = l.intensity * (l.flicker ? 0.5 : 1), rad = day ? 9 : 5.5; col.setHex(l.color);
    q.length = 0; q.push(j0 * C + i0); steps[j0 * C + i0] = 0;
    for (let h = 0; h < q.length; h++) {
      const c = q[h], i = c % C, j = (c / C) | 0, st = steps[c], dx = (i + 0.5) * CELL - l.x, dz = (j + 0.5) * CELL - l.z, d2 = dx * dx + dz * dz;
      const bend = Math.max(0, st - Math.abs(i - i0) - Math.abs(j - j0)) * CELL, see = bend > 0.01 ? 0.5 * Math.exp(-bend * 0.3) : 1, fade = 1 - Math.min(1, d2 / (rad * rad));
      for (let y = 0; y < LV_N; y++) {
        const dy = l.y + 0.2 - (y + 0.5) * LV_H / LV_N; let v;
        if (day) v = 5 / (1 + 0.24 * (d2 + dy * dy * 0.5)); else if (lamp) { const r2 = d2 + dy * dy, cs = dy / Math.sqrt(r2 + 1e-6), t = clamp((cs - 0.28) / 0.5, 0, 1); v = (dy > 0 ? t * t * (3 - 2 * t) * 9 * cs / (r2 + 0.9) : 0) + 1.15 / (1 + 0.28 * d2); } else v = 2 / (1 + 1.2 * (d2 + dy * dy));
        v *= k * see * fade; const p = (i + y * C + j * C * LV_N) * 3; T[p] += v * col.r; T[p + 1] += v * col.g; T[p + 2] += v * col.b;
      }
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const m = (j + b) * C + i + a; if (!open(i, j, a, b) || steps[m] >= 0) continue; const ex = (i + a + 0.5) * CELL - l.x, ez = (j + b + 0.5) * CELL - l.z; if (ex * ex + ez * ez > rad * rad) continue; steps[m] = st + 1; q.push(m); }
    }
    for (const c of q) steps[c] = -1; if ((baked = (baked || 0) + 1) % 8 === 0) yield;
  }
  // the stairwells: one steady level all the way up, so walking between floors never changes it
  for (let j = 0; j < R; j++) for (let i = 0; i < C; i++) { const rm = F.rooms[room[j * C + i]]; if (!rm || !rm.stair) continue; for (let y = 0; y < LV_N; y++) { const p = i + y * C + j * C * LV_N; S[p] = 0.9; A[p * 3] = A[p * 3 + 1] = A[p * 3 + 2] = 0; B[p * 3] = 0.3; B[p * 3 + 1] = 0.25; B[p * 3 + 2] = 0.2; } } yield;
  const tex = (T, al) => { const d = new Uint8Array(n * 4); for (let p = 0; p < n; p++) { const s = S[p]; for (let c = 0; c < 3; c++) d[p * 4 + c] = Math.min(255, Math.sqrt(T[p * 3 + c] * s / 8) * 255); d[p * 4 + 3] = al ? s * 255 : 255; } const t = new THREE.Data3DTexture(d, C, LV_N, R); t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t; };
  F.lvA = tex(A, true); yield; F.lvB = tex(B);
}
function useFloorLight(F) { const u = REAL.u; if (!F || !F.lvA) { u.uLVs.value.w = 0; return; } u.uLVa.value = F.lvA; u.uLVb.value = F.lvB; u.uLVs.value.set(F.cols * CELL, LV_H, F.rows * CELL, 1); }

function castAll(o, isStatic) { // who casts and who catches shadows
  o.traverse((m) => { if (!m.isMesh || m.userData.sh) return; m.userData.sh = true; const mt = m.material; if (!mt || mt.transparent || mt.isMeshBasicMaterial) return;    m.receiveShadow = true; if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
    m.castShadow = isStatic || m.geometry.boundingSphere.radius * Math.max(m.scale.x, m.scale.y, m.scale.z) > 0.11; if (isStatic && mt === MAT.ceilV) m.castShadow = false; });
}
let _shT = 0, _shN = 0;
function updateRealism(F, dt) {
  const P = G.player, on = G.settings.shadows !== false; REAL.u.uLVp.value = moodPower(F);
  const g = clamp(AIR.glow, 0.05, 1); for (const m of REAL.mats) m.envMapIntensity = m.userData.env * g;
  _shT -= dt; if (_shT <= 0) { _shT = 0.5; castAll(F.group, true); castAll(F.dyn); }
  // weights fade out before a lamp hands over to another one, so nothing pops
  if (!F.lampList) F.lampList = F.lights.filter((l) => !l.window && !l.sun && !l.em && l.y > 2.1);
  const rm = F.roomAt(P.x, P.z); let a = null, b = null, da = 1e9, db = 1e9, dc = 1e9;
  for (const l of F.lampList) { if (l.rm === undefined) l.rm = F.roomAt(l.x, l.z); const d = Math.hypot(l.x - P.x, l.z - P.z) + (l.rm === rm ? 0 : 3); if (d < da) { dc = db; b = a; db = da; a = l; da = d; } else if (d < db) { dc = db; b = l; db = d; } else if (d < dc) dc = d; }
  // each lamp keeps the same light while it stays chosen
  _shN++; const S = REAL.spots; if ((S[0].userData.src === b && b) || (S[1].userData.src === a && a)) { [a, b] = [b, a]; [da, db] = [db, da]; }
  [[S[0], a, da], [S[1], b, db]].forEach(([s, l, d], i) => {
    const moved = s.userData.src !== l; s.userData.src = l; let k = l ? clamp((Math.min(dc, 7) - d) / 1.2, 0, 1) * lampLevel(F, l) * l.intensity * 11 * (1 - (AIR.st || 0)) : 0;
    if (l && l.flicker) k *= (Math.sin(G.time * 23 + l.x) > 0.7 || Math.random() < 0.04) ? 0.25 : 1;
    s.intensity = k; if (!l) return; s.color.setHex(l.color); s.position.set(l.x, l.y + 0.18, l.z); s.target.position.set(l.x, 0, l.z + 0.001); s.castShadow = true; if (k > 0.01 && on && (moved || _shN % 3 === i)) s.shadow.needsUpdate = true;
  });
  if (G.flashlight.intensity > 0 && on) G.flashlight.shadow.needsUpdate = true;
  const want = on; if (REAL.on !== want) { REAL.on = want; for (const s of S.concat(G.flashlight)) s.castShadow = want; }
  for (const s of S) s.castShadow = want;
}

// ---------------- props sorted by what they are made of ----------------
const PROP_KIND = { bed: 'fabric', mattress: 'fabric', couch: 'fabric', beanbag: 'fabric', rug: 'fabric', clothes: 'fabric', toilet: 'gloss', sink: 'gloss', tub: 'gloss', fridge: 'gloss', oven: 'gloss', counter: 'gloss', chair: 'leather' };
let _propKind = null;
class PropBuilder {
  constructor() { this.s = {}; }
  sub(k) { return this.s[k] || (this.s[k] = new MeshBuilder()); }
  pick(x1, y1, z1, x2, y2, z2, col) {
    const r = (col >> 16) / 255, g = (col >> 8 & 255) / 255, b = (col & 255) / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), sat = mx ? (mx - mn) / mx : 0, K = _propKind;
    if (K === 'fabric' && !(sat > 0.4 && mx < 0.45)) return 'pFabric'; if (K === 'leather') return 'pLeather';
    if (r > g && g > b && sat > 0.25 && sat < 0.78 && mx > 0.18 && mx < 0.85 && (g - b) / (mx - mn) > 0.22 && (g - b) / (mx - mn) < 0.72) return 'pWood';
    if (sat < 0.12 && mx > 0.5 && mx < 0.86 && Math.min(x2 - x1, y2 - y1, z2 - z1) < 0.13) return 'pMetal';
    return K === 'gloss' ? 'pGloss' : 'prop';
  }
  box(x1, y1, z1, x2, y2, z2, col, s, skip) { this.sub(this.pick(x1, y1, z1, x2, y2, z2, col)).box(x1, y1, z1, x2, y2, z2, col, s, skip); }
  buildAll() { return Object.keys(this.s).map((k) => this.s[k].build(MAT[k])).filter(Boolean); }
}
