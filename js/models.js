'use strict';
// ============================================================
//  MODELS: textures, merged-geometry builder, humanoids, viewmodels
// ============================================================
const MAT = {};
const _matCache = {};
function lam(color, extra) {
  const key = color + (extra ? JSON.stringify(extra) : '');
  if (!_matCache[key]) _matCache[key] = new THREE.MeshLambertMaterial(Object.assign({ color }, extra || {}));
  return _matCache[key];
}

function canvasTex(w, h, draw, repeat = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function noiseFill(g, w, h, lo, hi, n = 4000) {
  g.fillStyle = `rgb(${hi},${hi},${hi})`; g.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) { const v = lo + Math.random() * (hi - lo) | 0; g.fillStyle = `rgba(${v},${v},${v},0.5)`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
}

function initMaterials() {
  const wood = canvasTex(256, 256, (g, w, h) => {
    noiseFill(g, w, h, 190, 245, 3000);
    for (let i = 0; i < 8; i++) { // planks
      g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(0, i * 32, w, 2);
      const off = (i * 97) % 256; g.fillRect(off, i * 32, 2, 32);
      for (let k = 0; k < 6; k++) { g.fillStyle = 'rgba(80,50,20,0.06)'; g.fillRect(0, i * 32 + 4 + k * 5, w, 1); }
    }
  });
  const carpet = canvasTex(128, 128, (g, w, h) => {
    noiseFill(g, w, h, 170, 240, 6000);
    g.strokeStyle = 'rgba(0,0,0,0.12)'; g.lineWidth = 3;
    for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(64, 64, 14 + i * 14, 0, Math.PI * 2); g.stroke(); }
  });
  const tile = canvasTex(128, 128, (g, w, h) => {
    noiseFill(g, w, h, 225, 250, 800);
    g.fillStyle = 'rgba(0,0,0,0.25)'; for (let i = 0; i < 4; i++) { g.fillRect(0, i * 32, w, 2); g.fillRect(i * 32, 0, 2, h); }
  });
  const wall = canvasTex(128, 128, (g, w, h) => { noiseFill(g, w, h, 225, 250, 2500); });
  const concrete = canvasTex(128, 128, (g, w, h) => { noiseFill(g, w, h, 160, 230, 7000); });
  // hallway carpet: fine grey loop pile with ribbing (the pinstripes are geometry)
  const hallCarpet = canvasTex(128, 128, (g, w, h) => {
    noiseFill(g, w, h, 150, 235, 9000);
    for (let i = 0; i < w; i += 4) { g.fillStyle = `rgba(0,0,0,${0.05 + Math.random() * 0.07})`; g.fillRect(i, 0, 1, h); g.fillRect(0, i, w, 1); }
  });
  MAT.hallcarpet = new THREE.MeshLambertMaterial({ map: hallCarpet, vertexColors: true });
  // board-formed concrete: mottled, with faint horizontal form lines
  const board = canvasTex(256, 256, (g, w, h) => {
    noiseFill(g, w, h, 150, 225, 9000);
    for (let i = 0; i < 40; i++) { const v = 120 + Math.random() * 90 | 0; g.fillStyle = `rgba(${v},${v},${v - 6},0.18)`; g.beginPath(); g.ellipse(Math.random() * w, Math.random() * h, 10 + Math.random() * 40, 6 + Math.random() * 20, Math.random() * 3, 0, 7); g.fill(); }
    g.fillStyle = 'rgba(0,0,0,0.08)'; for (let y = 0; y < h; y += 32) g.fillRect(0, y, w, 1);
  });
  MAT.boardConcrete = new THREE.MeshLambertMaterial({ map: board, vertexColors: true });
  // polished concrete (ground floor, mezzanine): cloudy brown-grey, shiny enough to catch the ceiling lights
  const polish = canvasTex(256, 256, (g, w, h) => {
    noiseFill(g, w, h, 190, 226, 5000);
    for (let i = 0; i < 90; i++) { const v = Math.random() < 0.5 ? 120 + Math.random() * 50 | 0 : 220 + Math.random() * 30 | 0, x = Math.random() * w, y = Math.random() * h, r = 14 + Math.random() * 46; for (const [ox, oy] of [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h]]) { const q = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r); q.addColorStop(0, `rgba(${v},${v - 6},${v - 16},0.3)`); q.addColorStop(1, `rgba(${v},${v - 6},${v - 16},0)`); g.fillStyle = q; g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2); } }
  });
  MAT.polish = new THREE.MeshPhongMaterial({ map: polish, vertexColors: true, specular: 0x9a968c, shininess: 90 });
  // elevator car floor: actual pennies
  const penny = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#4a3a30'; g.fillRect(0, 0, w, h);
    for (let j = 0; j < 8; j++) for (let i = -1; i < 9; i++) { const x = i * 16 + (j % 2 ? 8 : 0) + 8, y = j * 16 + 8, v = Math.random(); g.fillStyle = `rgb(${200 + v * 50 | 0},${130 + v * 50 | 0},${84 + v * 44 | 0})`; g.beginPath(); g.arc(x, y, 7.4, 0, 7); g.fill(); g.strokeStyle = 'rgba(70,30,10,0.35)'; g.stroke(); }
  });
  penny.repeat.set(5, 5); MAT.penny = new THREE.MeshPhongMaterial({ map: penny, vertexColors: true, specular: 0x6a4a30, shininess: 30 });
  // gym floor: pale wood-look vinyl planks running one way
  const plank = canvasTex(256, 256, (g, w, h) => {
    noiseFill(g, w, h, 214, 240, 1500);
    for (let y = 0; y < h; y += 2) { g.fillStyle = `rgba(120,96,70,${Math.random() * 0.2})`; g.fillRect(0, y, w, 1); }
    g.fillStyle = 'rgba(60,44,30,0.4)'; for (let i = 0; i < 4; i++) { g.fillRect(0, i * 64, w, 1); g.fillRect((i * 97) % 256, i * 64, 1, 64); }
  });
  MAT.plank = new THREE.MeshPhongMaterial({ map: plank, vertexColors: true, specular: 0x3a3630, shininess: 50 });
  // ribbed charcoal carpet, on the walls by the elevators
  const rib = canvasTex(64, 64, (g, w, h) => { noiseFill(g, w, h, 120, 230, 900); for (let y = 0; y < h; y += 4) { g.fillStyle = 'rgba(0,0,0,0.62)'; g.fillRect(0, y, w, 2); } });
  rib.repeat.set(3, 3); MAT.rib = new THREE.MeshLambertMaterial({ map: rib, vertexColors: true });
  MAT.wood = new THREE.MeshLambertMaterial({ map: wood, vertexColors: true });
  MAT.carpet = new THREE.MeshLambertMaterial({ map: carpet, vertexColors: true });
  MAT.tile = new THREE.MeshLambertMaterial({ map: tile, vertexColors: true });
  MAT.concrete = new THREE.MeshLambertMaterial({ map: concrete, vertexColors: true });
  MAT.wall = new THREE.MeshLambertMaterial({ map: wall, vertexColors: true });
  MAT.prop = new THREE.MeshLambertMaterial({ map: wall, vertexColors: true });
  MAT.glow = new THREE.MeshBasicMaterial({ vertexColors: true });
  MAT.lamp = new THREE.MeshBasicMaterial({ vertexColors: true }); MAT.beacon = new THREE.MeshBasicMaterial({ vertexColors: true });
  MAT.decal = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  MAT.ceiling = new THREE.MeshLambertMaterial({ map: concrete, color: 0xd8d4cc });
  MAT.ceilV = new THREE.MeshLambertMaterial({ map: concrete, vertexColors: true });
  MAT.glass = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.16, depthWrite: false, fog: false });
  MAT.door = lam(0x7a5a3a); MAT.doorApt = lam(0x3a2c25); MAT.doorStair = lam(0x2e2f31);
  MAT.blood = new THREE.MeshBasicMaterial({ color: 0x5a0000, transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
  MAT.eyeZ = new THREE.MeshBasicMaterial({ color: 0xfff6a0 });
  MAT.black = lam(0x111111);
}

// ---------------- merged geometry builder ----------------
const _vcCache = {};
function _vc(hex) { let c = _vcCache[hex]; if (!c) { const t = new THREE.Color().setHex(hex); c = _vcCache[hex] = [t.r, t.g, t.b]; } return c; }
class MeshBuilder {
  constructor() { this.p = []; this.n = []; this.c = []; this.uv = []; this.idx = []; this.v = 0; }
  quad(a, b, c, d, nx, ny, nz, col, uvs) {
    const cc = _vc(col); const r = cc[0], g = cc[1], bl = cc[2];
    const pts = [a, b, c, d];
    for (let i = 0; i < 4; i++) { this.p.push(pts[i][0], pts[i][1], pts[i][2]); this.n.push(nx, ny, nz); this.c.push(r, g, bl); this.uv.push(uvs[i][0], uvs[i][1]); }
    const v = this.v; this.idx.push(v, v + 1, v + 2, v, v + 2, v + 3); this.v += 4;
  }
  // world AABB box. faces: bitmask to skip (1=bottom)
  box(x1, y1, z1, x2, y2, z2, col, s = 0.5, skipBottom = true) {
    const U = (a, b) => [a * s, b * s];
    // +Y
    this.quad([x1, y2, z1], [x1, y2, z2], [x2, y2, z2], [x2, y2, z1], 0, 1, 0, col, [U(x1, z1), U(x1, z2), U(x2, z2), U(x2, z1)]);
    if (!skipBottom) this.quad([x1, y1, z1], [x2, y1, z1], [x2, y1, z2], [x1, y1, z2], 0, -1, 0, col, [U(x1, z1), U(x2, z1), U(x2, z2), U(x1, z2)]);
    // +X
    this.quad([x2, y1, z1], [x2, y2, z1], [x2, y2, z2], [x2, y1, z2], 1, 0, 0, col, [U(z1, y1), U(z1, y2), U(z2, y2), U(z2, y1)]);
    // -X
    this.quad([x1, y1, z2], [x1, y2, z2], [x1, y2, z1], [x1, y1, z1], -1, 0, 0, col, [U(z2, y1), U(z2, y2), U(z1, y2), U(z1, y1)]);
    // +Z
    this.quad([x2, y1, z2], [x2, y2, z2], [x1, y2, z2], [x1, y1, z2], 0, 0, 1, col, [U(x2, y1), U(x2, y2), U(x1, y2), U(x1, y1)]);
    // -Z
    this.quad([x1, y1, z1], [x1, y2, z1], [x2, y2, z1], [x2, y1, z1], 0, 0, -1, col, [U(x1, y1), U(x1, y2), U(x2, y2), U(x2, y1)]);
  }
  floorQuad(x1, z1, x2, z2, y, col, s = 0.5) {
    this.quad([x1, y, z1], [x1, y, z2], [x2, y, z2], [x2, y, z1], 0, 1, 0, col, [[x1 * s, z1 * s], [x1 * s, z2 * s], [x2 * s, z2 * s], [x2 * s, z1 * s]]);
  }
  // vertical quad facing a direction (for windows/decals on walls). axis 'x' means quad lies in plane x=const
  wallQuad(axis, c, a1, a2, y1, y2, facing, col) {
    if (axis === 'x') {
      if (facing > 0) this.quad([c, y1, a2], [c, y2, a2], [c, y2, a1], [c, y1, a1], 1, 0, 0, col, [[0, 0], [0, 1], [1, 1], [1, 0]]);
      else this.quad([c, y1, a1], [c, y2, a1], [c, y2, a2], [c, y1, a2], -1, 0, 0, col, [[0, 0], [0, 1], [1, 1], [1, 0]]);
    } else {
      if (facing > 0) this.quad([a1, y1, c], [a1, y2, c], [a2, y2, c], [a2, y1, c], 0, 0, 1, col, [[0, 0], [0, 1], [1, 1], [1, 0]]);
      else this.quad([a2, y1, c], [a2, y2, c], [a1, y2, c], [a1, y1, c], 0, 0, -1, col, [[0, 0], [0, 1], [1, 1], [1, 0]]);
    }
  }
  build(mat) {
    if (!this.v) return null;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    geo.setIndex(this.v > 65000 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    geo.computeBoundingSphere();
    const m = new THREE.Mesh(geo, mat); m.matrixAutoUpdate = false; m.updateMatrix();
    return m;
  }
}

// ---------------- humanoid ----------------
function bx(w, h, d, mat, x, y, z, parent) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); if (parent) parent.add(m); return m;
}
const SKINS = [0xf1c8a8, 0xe0ac88, 0xc68a62, 0x9a6440, 0x6e4428, 0xf6d6bc];
const FAIR_SKINS = [0xf6dccb, 0xf3d2bd, 0xf8e2d4, 0xf0cdb6];
const BROWN_SKINS = [0x9a6440, 0x865233, 0x6e4428, 0x553220, 0x40261a], DARK_HAIRS = [0x2a1a10, 0x3a2416, 0x4a3020, 0x111111, 0x1a1210];
const HAIRS = [0x2a1a10, 0x4a3020, 0x7a5a30, 0xc8a060, 0x111111, 0x8a3a20, 0x888888];

const CHUCK_SKIN = 0xefc3a2, CHUCK_LOOK = { skin: CHUCK_SKIN, hair: 0x957a4e, hairStyle: 'short', mustache: true, shirt: 0x5a6a3a, pants: 0x4a5030, camo: true, fat: 0, build: 1 };
function looksFor(type, male, rng, zombie, variant) {
  const o = { variant, skin: rng.pick(SKINS), hair: rng.pick(HAIRS), shirt: 0x557799, pants: 0x334455, hairStyle: male ? 'short' : rng.pick(['long', 'long', 'bob', 'pony']), glasses: false, build: 1, height: male ? 1 : 0.95, female: !male, zombie };
  const b1 = rng.next(), b2 = rng.next(), some = (p, a, b) => { o.fat = b1 < p ? a + (b - a) * b2 : 0; o.build = b1 < p ? 1.02 : 0.86 + b2 * 0.18; }; some(0.25, 0.1, 0.45); // body: the same draws for a person and the zombie they become
  switch (type) {
    case 'bugman': o.fat = 0; o.build = 0.72; o.skin = 0xe8c8b0; o.acne = true; o.glasses = true; o.hairStyle = 'thin'; o.shirt = rng.pick([0x30303a, 0x5a2a6a, 0x2a4a2a]); o.pants = 0x5a5a4a; o.graphic = rng.pick([0xff4040, 0x40c0ff, 0xffcc00]); break;
    case 'student': o.shirt = rng.pick([0xd83a2a, 0x2a5ad0, 0xe0b020, 0x20a050]); o.pants = 0x2a4a9a; o.hood = true; break;
    case 'normie': o.shirt = rng.pick([0x3a8ae0, 0xe05a5a, 0x30b8a0, 0xffffff, 0xf0a030]); o.pants = rng.pick([0x2a4a9a, 0xc0a070, 0x222222]); o.cap = male && rng.chance(0.5); o.build = 1; o.fat = b1 < 0.34 ? b2 * 0.12 : b1 < 0.68 ? 0.22 + b2 * 0.33 : 0.65 + b2 * 0.35; break; // a third normal, a third heavy, a third obese
    case 'egirl': { const v = o.variant !== undefined ? EGIRLS[o.variant] : rng.pick(EGIRLS); Object.assign(o, v, { female: true, blush: true, fat: 0, build: rng.range(0.86, 0.95), height: rng.range(0.92, 0.985), hair: rng.pick(v.hair), shirt: rng.pick(v.shirt), pants: rng.pick(v.pants) }); } o.skin = rng.pick(FAIR_SKINS); o.bust = true; break;
    case 'doctor': o.shirt = 0x6ab0b0; o.pants = 0x6ab0b0; o.coat = 0xf4f4f4; some(0.12, 0.2, 0.35); if (!o.fat) o.build = 0.8 + b2 * 0.2; break; // mostly thin to average
    case 'programmer': o.shirt = rng.pick([0x222222, 0x3a3a5a]); o.pants = 0x4a4a4a; o.headset = rng.chance(0.6); o.glasses = rng.chance(0.5); { const big = rng.chance(0.4); o.build = big ? 1 : 0.9; o.fat = big ? 0.35 + b2 * 0.45 : 0; } break;
    case 'foreigner': o.shirt = rng.pick([0x8a6a4a, 0x6a6a8a, 0xaa4444, 0x447766, 0xccaa66]); o.pants = rng.pick([0x444444, 0x3a3a3a, 0x5a4a3a]); o.track = rng.chance(0.5); o.hair = rng.pick(DARK_HAIRS); o.skin = rng.pick(BROWN_SKINS); o.iris = rng.pick([0x4a2c16, 0x5c3a1e, 0x38200f]); break;
    case 'veteran': some(0.3, 0.1, 0.35); o.build = 1 + b2 * 0.08; o.shirt = 0x5a6a3a; o.pants = 0x4a5030; o.hairStyle = male ? 'buzz' : 'pony'; o.hair = rng.pick([0x888888, 0x5a4a3a]); o.camo = true; if (zombie) o.tone = rng.pick(SKINS); break;
    case 'chuck': Object.assign(o, CHUCK_LOOK); break; // the player
    case 'guard': o.fat = 0; o.build = 1; o.shirt = 0x68704e; o.pants = 0x5c6444; o.hairStyle = male ? 'buzz' : 'pony'; o.camo = o.helmet = true; break; // National Guard
    case 'dj': o.fat = 0.12; o.build = 1; o.shirt = 0x1a1a22; o.pants = 0x2a2a34; o.graphic = 0x2ad8ff; o.hair = 0x2a1a10; o.hairStyle = 'short'; o.headset = o.dj = true; break; // Pete
    case 'agent': o.shirt = 0xffffff; o.pants = 0x222222; o.tie = true; break;
  }
  if (zombie) {
    o.skin = rng.pick([0x7ab070, 0x8ab880, 0x6aa070, 0x98b088]); if (o.tone) o.skin = tintHex(o.tone, o.skin, 0.62); // some of the person is still in there
  }
  return o;
}

// Six ways to be an eGirl. Outfits and hairstyles come from Reference/Real/egirl; the last is the original.
const EGIRL_HAIR = [0xff7fc0, 0x79c8ff, 0xf3f1ee, 0xe01f9c]; // pink, sky blue, white, fuchsia
const EGIRLS = [
  { top: 'crop', bottom: 'cargo', hairStyle: 'straight', hair: EGIRL_HAIR, shirt: [0xb02c36, 0x2a2a30, 0x7a3a8a], pants: [0x26262a, 0x55583f] },
  { top: 'corset', bottom: 'ruffle', hairStyle: 'curly', hair: EGIRL_HAIR, shirt: [0x1b191f, 0x2c1420], pants: [0x26232a], boots: true, tattoo: true },
  { top: 'bigtee', bottom: 'shorts', hairStyle: 'waves', hair: EGIRL_HAIR, shirt: [0xf2efe8, 0xd8dce2], pants: [0x2a2b33, 0x3a3f58] },
  { top: 'henley', bottom: 'denim', hairStyle: 'waves', hair: EGIRL_HAIR, shirt: [0x66684f, 0x5a4a44, 0x3f5560], pants: [0x201e22], necklace: true },
  { top: 'sweater', bottom: 'pleat', hairStyle: 'straight', hair: EGIRL_HAIR, shirt: [0x93afc6, 0xb8a4c4], pants: [0x3a3a44], bands: true, necklace: true },
  { top: 'classic', bottom: 'jeans', hairStyle: 'pigtails', hair: EGIRL_HAIR, shirt: [0xffb0d8, 0x222222, 0xd0b0ff], pants: [0x222222], catears: true },
];
function teeMat() { // campus merch for a campus that does not exist
  return _plastic.tee || (_plastic.tee = new THREE.MeshPhongMaterial({ transparent: true, specular: 0x222222, polygonOffset: true, polygonOffsetFactor: -2, map: canvasTex(256, 256, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#b01c30'; g.textAlign = 'center'; g.font = 'bold 46px Georgia'; g.fillText('PLACEHOLDER', 128, 62, 246); g.fillText('STATE', 128, 108); g.font = 'bold 120px Georgia'; g.fillText('13', 128, 222); }, false) }));
}
// 90s-CGI look for people: saturated colors, glossy plastic highlights, soft flat fill (no deep shadows)
const _plastic = {};
function plastic(color, extra, natural) { // natural: keep the hue as-is (skin), just make it glossy
  const key = color + (extra ? JSON.stringify(extra) : '') + (natural ? 'n' : '');
  if (_plastic[key]) return _plastic[key];
  const c = new THREE.Color(color), hsl = {}; c.getHSL(hsl);
  if (natural) c.setHSL(hsl.h, hsl.s * 0.9, Math.min(0.9, hsl.l * 1.04));
  else if (hsl.s > 0.04) c.setHSL(hsl.h, Math.min(1, hsl.s * 1.45 + 0.1), Math.min(0.92, hsl.l * 1.05));
  return (_plastic[key] = new THREE.MeshPhongMaterial(Object.assign({ color: c, specular: natural ? 0x2a2a2a : 0x4a4a4a, shininess: natural ? 24 : 36, emissive: c.clone().multiplyScalar(0.12) }, extra || {})));
}

// shared rounded geometry (cached: a floor holds dozens of people)
const _geo = {};
function gCap(r, len) { const k = 'c' + r + ':' + len; return _geo[k] || (_geo[k] = new THREE.CapsuleGeometry(r, len, 3, 10)); }
function gSph(r, ws, hs, tl) { const k = 's' + r + ':' + (tl || 0); return _geo[k] || (_geo[k] = new THREE.SphereGeometry(r, ws || 14, hs || 10, 0, Math.PI * 2, 0, tl || Math.PI)); }
function gCyl(r1, r2, h) { const k = 'y' + r1 + ':' + r2 + ':' + h; return _geo[k] || (_geo[k] = new THREE.CylinderGeometry(r1, r2, h, 12)); }
function gRBox(w, h, d) { const k = 'b' + w + ':' + h + ':' + d; if (_geo[k]) return _geo[k]; const g = new THREE.BoxGeometry(w, h, d, 2, 2, 2); const p = g.attributes.position, v = new THREE.Vector3(); // pillowed box
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const nx = v.x / (w / 2), ny = v.y / (h / 2), nz = v.z / (d / 2); const f = 1 - 0.12 * (Math.abs(nx) * Math.abs(ny) + Math.abs(ny) * Math.abs(nz) + Math.abs(nx) * Math.abs(nz)) / 3 * 2; p.setXYZ(i, v.x * f, v.y * f, v.z * f); }
  g.computeVertexNormals(); return (_geo[k] = g); }
function mesh(geo, mat, x, y, z, parent, sx, sy, sz) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (sx) m.scale.set(sx, sy || sx, sz || sx); if (parent) parent.add(m); return m; }

// Torso silhouettes as [radius, height above the hip joint]: hips, waist, ribcage, chest, shoulder slope, neck base
const TORSO_M = [[0, -0.09], [0.1, -0.085], [0.155, -0.04], [0.165, 0.04], [0.152, 0.14], [0.148, 0.22], [0.16, 0.31], [0.176, 0.4], [0.188, 0.46], [0.18, 0.5], [0.14, 0.535], [0.085, 0.56], [0.05, 0.575], [0, 0.58]];
const COAT_PROF = (p) => [[0.2 + 0.016 * (p.fat || 0), -0.36], [0.19 + 0.02 * (p.fat || 0), -0.1]].concat(p.filter(([r, y]) => y >= -0.04).map(([r, y]) => [r * 1.02 + 0.006, y]));
function profR(p, y) {
  for (let i = 1; i < p.length; i++) { const [r0, y0] = p[i - 1], [r1, y1] = p[i]; if (y <= y1) return y1 === y0 ? r1 : r0 + (r1 - r0) * Math.max(0, (y - y0) / (y1 - y0)); }
  return p[p.length - 1][0];
}
// the same bodies, heavier. n: 0..5 steps of weight, so shapes can be shared
const _fatK = {}, bump = (y, c, w) => Math.exp(-(y - c) * (y - c) / (w * w));
function fatM(n) { if (!n) return TORSO_M; if (_fatK['m' + n]) return _fatK['m' + n]; const f = n / 5, q = []; for (let i = 0; i < TORSO_M.length; i++) { const [r, y] = TORSO_M[i]; q.push([r < 0.001 ? r : r + f * (0.115 * bump(y, 0.13, 0.17) + 0.03 * bump(y, 0.42, 0.13) + (y > 0.52 ? 0.018 : 0)), y]); } q.fat = n; return (_fatK['m' + n] = q); }
function fatF(K, id, n, hem = 0) { /* hem: a coat hangs clear of the thighs */ if (!n) return K; if (_fatK[id + n]) return _fatK[id + n]; const f = n / 5, q = K.map(([y, w, a, b]) => [y, w + f * (hem * (y < 0 ? 1 : 0) + 0.105 * bump(y, 0.1, 0.17) + 0.03 * bump(y, 0.42, 0.12)), a + f * (hem * (y < 0 ? 1 : 0) + 0.12 * bump(y, 0.13, 0.15) + 0.02 * bump(y, 0.4, 0.1)), b + f * (hem * (y < 0 ? 1 : 0) + 0.06 * bump(y, 0.0, 0.14) + 0.025 * bump(y, 0.35, 0.15))]); return (_fatK[id + n] = q); }
// a lathe of the profile between heights a and b (cut ends are interpolated), cached
function gLathe(p, a, b) {
  const k = 'L' + (p.fat || 0) + ':' + p.length + ':' + p[0][1] + ':' + p[2][0] + ':' + a + ':' + b; if (_geo[k]) return _geo[k];
  const pts = [];
  if (a > p[0][1]) pts.push(new THREE.Vector2(profR(p, a), a));
  for (const [r, y] of p) if (y > a && y < b) pts.push(new THREE.Vector2(r, y));
  if (b < p[p.length - 1][1]) pts.push(new THREE.Vector2(profR(p, b), b)); else pts.push(new THREE.Vector2(p[p.length - 1][0], p[p.length - 1][1]));
  return (_geo[k] = new THREE.LatheGeometry(pts, 20));
}

// ---------------- women: one continuous sculpted surface ----------------
// Cross-sections up the body as [height above the hip joint, half width, depth in front, depth behind]
const BODY_F = [[-0.105, 0.03, 0.03, 0.035], [-0.075, 0.115, 0.068, 0.088], [-0.03, 0.158, 0.086, 0.113], [0.02, 0.165, 0.09, 0.112], [0.07, 0.153, 0.09, 0.096], [0.13, 0.13, 0.086, 0.076], [0.19, 0.117, 0.08, 0.068], [0.25, 0.119, 0.08, 0.073], [0.32, 0.131, 0.084, 0.084], [0.39, 0.141, 0.084, 0.091], [0.44, 0.144, 0.077, 0.09], [0.48, 0.136, 0.067, 0.083], [0.51, 0.112, 0.057, 0.073], [0.535, 0.08, 0.049, 0.062], [0.56, 0.053, 0.043, 0.052], [0.585, 0.041, 0.038, 0.042]];
const TEE_F = [[-0.17, 0.192, 0.125, 0.14], [0, 0.18, 0.118, 0.13], [0.15, 0.166, 0.112, 0.112], [0.3, 0.16, 0.102, 0.102], [0.42, 0.154, 0.093, 0.1], [0.48, 0.143, 0.077, 0.09], [0.512, 0.118, 0.062, 0.078], [0.538, 0.086, 0.054, 0.067], [0.555, 0.062, 0.05, 0.058]];
const SKIRT_F = [[-0.24, 0.2, 0.15, 0.165], [-0.1, 0.184, 0.125, 0.147], [0, 0.17, 0.1, 0.12], [0.07, 0.155, 0.094, 0.1], [0.13, 0.133, 0.09, 0.08], [0.15, 0.128, 0.088, 0.077]];
const PLEAT_F = SKIRT_F.map((r) => r.slice()); PLEAT_F.ruf = 0.05; PLEAT_F.n = 12;
const RUF1_F = [[-0.12, 0.215, 0.165, 0.18], [0, 0.178, 0.112, 0.13], [0.1, 0.15, 0.094, 0.092]], RUF2_F = [[-0.27, 0.235, 0.185, 0.2], [-0.12, 0.2, 0.14, 0.16], [-0.04, 0.17, 0.1, 0.12]]; for (const k of [RUF1_F, RUF2_F]) { k.ruf = 0.06; k.n = 11; }
const COAT_F = [[-0.38, 0.182, 0.118, 0.13], [-0.2, 0.18, 0.112, 0.128]].concat(BODY_F.slice(2));
function secF(K, y) { // smooth interpolation between sections
  let i = 1; while (i < K.length - 1 && y > K[i][0]) i++;
  const a = K[i - 1], b = K[i], p = K[Math.max(0, i - 2)], n = K[Math.min(K.length - 1, i + 1)], h = b[0] - a[0], t = clamp((y - a[0]) / h, 0, 1), t2 = t * t, t3 = t2 * t;
  return [1, 2, 3].map((k) => { const m0 = (b[k] - p[k]) / (b[0] - p[0]) * h, m1 = (n[k] - a[k]) / (n[0] - a[0]) * h; return (2 * t3 - 3 * t2 + 1) * a[k] + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * b[k] + (t3 - t2) * m1; });
}
const SQ = 2.25; // cross-sections are slightly squarer than an ellipse
function chestF(x, y, amp) { // long slope above, rounder below; cloth bridges the middle
  const dy = y - 0.362, v = Math.exp(-dy * dy / (2 * (dy > 0 ? 0.0034 : 0.0013))); let s = 0; for (const c of [-0.06, 0.06]) s += Math.exp(-(x - c) * (x - c) / 0.0029); return amp * v * Math.min(1, s);
}
function gLoft(name, K, y0, y1, off, amp) {
  const k = 'F' + [name, y0, y1, off, amp].join(':'); if (_geo[k]) return _geo[k];
  const N = K.ruf ? 72 : 28, R = Math.max(2, Math.round((y1 - y0) / 0.018)), pos = [], idx = [];
  for (let j = 0; j <= R; j++) { const y = lerp(y0, y1, j / R), [w, f, b] = secF(K, y);
    for (let i = 0; i < N; i++) { const rf = K.ruf ? 1 + K.ruf * Math.sin(i / N * Math.PI * 2 * K.n) * (1 - j / R) : 1; const a = i / N * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), e = 2 / SQ, x = Math.sign(s) * Math.pow(Math.abs(s), e) * (w + off); let z = Math.sign(c) * Math.pow(Math.abs(c), e) * ((c > 0 ? f : b) + off);
      if (c > 0) z += chestF(x, y, amp) * Math.min(1, c * 2.5); else z += 0.012 * Math.exp(-x * x / 0.0006) * Math.min(1, -c * 2) * (y > 0.02 ? 1 : 0.6); // the groove down the back
      pos.push(x * rf, y, z * rf); if (j < R) { const p = j * N + i, q = j * N + (i + 1) % N; idx.push(p, q, p + N, q, q + N, p + N); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return (_geo[k] = g);
}
function frontF(K, x, y, off, amp) { const [w, f] = secF(K, y), t = Math.min(0.98, Math.abs(x) / (w + off)); return (f + off) * Math.pow(1 - Math.pow(t, SQ), 1 / SQ) + chestF(x, y, amp); }
function gPatchF(K, x, y, w, h, off, amp, taper) { // a piece of cloth lying on the front of the body
  const n = 5, m = Math.max(4, Math.ceil(h / 0.018)), pos = [], idx = [], uv = []; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { uv.push(i / n, j / m); const px = x + (i / n - 0.5) * w * (taper ? j / m : 1), py = y + (j / m - 0.5) * h; pos.push(px, py, frontF(K, px, py, off, amp)); if (i < n && j < m) { const p = j * (n + 1) + i; idx.push(p, p + 1, p + n + 1, p + 1, p + n + 2, p + n + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// a limb: [radius, height, z shift] from the joint down, so calves and thighs swell where muscle is
function gLimb(name, K) {
  const k = 'M' + name; if (_geo[k]) return _geo[k]; const N = 14, S = 4, pos = [], idx = [], rows = [];
  for (let i = 0; i < K.length - 1; i++) for (let s = 0; s < S; s++) { const t = s / S, u = t * t * (3 - 2 * t); rows.push([0, 1, 2].map((q) => lerp(K[i][q], K[i + 1][q], q === 1 ? t : u))); } rows.push(K[K.length - 1]);
  rows.forEach(([r, y, z], j) => { for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2; pos.push(Math.sin(a) * r, y, Math.cos(a) * r + z); if (j < rows.length - 1) { const p = j * N + i, q = j * N + (i + 1) % N; idx.push(p, p + N, q, q, p + N, q + N); } } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return (_geo[k] = g);
}
const LIMB_F = {
  thigh: [[0, 0.075, 0], [0.05, 0.06, -0.004], [0.08, 0.01, -0.006], [0.084, -0.06, -0.004], [0.077, -0.17, 0.004], [0.064, -0.3, 0.006], [0.053, -0.4, 0.003], [0.051, -0.45, 0]],
  shin: [[0.04, 0.04, 0], [0.051, 0, 0.003], [0.048, -0.05, -0.002], [0.054, -0.12, -0.012], [0.051, -0.19, -0.012], [0.039, -0.29, -0.006], [0.031, -0.37, -0.002], [0.034, -0.42, 0]],
  upper: [[0, 0.042, 0], [0.03, 0.034, 0], [0.043, 0.01, 0], [0.044, -0.04, 0], [0.039, -0.12, 0.002], [0.034, -0.22, 0.001], [0.033, -0.3, 0]],
  fore: [[0.024, 0.03, 0], [0.033, 0, 0], [0.035, -0.05, 0.001], [0.031, -0.12, 0.001], [0.023, -0.21, 0], [0.02, -0.255, 0]],
  boot: [[0.052, -0.17, -0.012], [0.054, -0.19, -0.012], [0.045, -0.29, -0.006], [0.04, -0.37, -0.002], [0.043, -0.43, 0]],
  sleeve: [[0, 0.046, 0], [0.034, 0.038, 0], [0.048, 0.01, 0], [0.049, -0.05, 0], [0.047, -0.13, 0], [0.046, -0.17, 0]],
};

// Melt everything on one joint into a single mesh with colors per vertex: a person costs about a dozen draws instead of seventy, which is what makes crowds possible
function peopleMat() {
  if (_plastic.people) return _plastic.people;
  const m = new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0x3a3a3a, shininess: 30, emissive: 0xffffff });
  m.emissive.setScalar(0.12); m.onBeforeCompile = (s) => { bakedLight(s); s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance *= vColor.rgb;'); };
  return (_plastic.people = m);
}
function bakeBody(root) {
  const groups = []; root.traverse((n) => { if (!n.isMesh) groups.push(n); });
  const nm = new THREE.Matrix3(), v = new THREE.Vector3();
  for (const G0 of groups) {
    const buckets = new Map();
    for (const m of G0.children) if (m.isMesh && !m.material.map && !m.children.length) { const k = m.material.isMeshBasicMaterial ? m.material : 'p'; if (!buckets.has(k)) buckets.set(k, []); buckets.get(k).push(m); }
    for (const [k, ms] of buckets) {
      let nv = 0, ni = 0; for (const m of ms) { nv += m.geometry.attributes.position.count; ni += m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count; }
      const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), C = new Float32Array(nv * 3), I = nv > 65000 ? new Uint32Array(ni) : new Uint16Array(ni); let o = 0, io = 0;
      for (const m of ms) {
        m.updateMatrix(); nm.getNormalMatrix(m.matrix); const p = m.geometry.attributes.position, n = m.geometry.attributes.normal, c = m.material.color, ix = m.geometry.index;
        for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrix).toArray(P, (o + i) * 3); v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize().toArray(N, (o + i) * 3); C[(o + i) * 3] = c.r; C[(o + i) * 3 + 1] = c.g; C[(o + i) * 3 + 2] = c.b; }
        if (ix) for (let i = 0; i < ix.count; i++) I[io++] = ix.getX(i) + o; else for (let i = 0; i < p.count; i++) I[io++] = i + o;
        o += p.count; G0.remove(m);
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setIndex(new THREE.BufferAttribute(I, 1));
      const b = new THREE.Mesh(g, k === 'p' ? peopleMat() : k); b.userData.baked = true; G0.add(b);
    }
  }
}

// A rounded figure with real joints: hips -> knees, shoulders -> elbows, neck.
// parts: legL/legR (hip), kneeL/kneeR, armL/armR (shoulder), elbowL/elbowR, torso (waist), head (neck), hand (right hand slot)
function makeHumanoid(o) {
  const lam = plastic; // everything on a person is glossy 90s plastic
  const g = new THREE.Group();
  const H = o.height || 1, B = o.build || 1, fem = o.female;
  const skin = lam(o.skin, null, !o.zombie), shirt = lam(o.shirt), pants = lam(o.pants, null, !!o.top), hair = lam(o.hair, null, !!o.top), shoe = lam(0x1e1c1a);
  const body = new THREE.Group(); g.add(body); body.scale.set(1, H, 1);
  const HIP = 0.92, tw = (fem ? 0.34 : 0.4) * B;
  // ---- torso: one smooth lathed body (hips -> waist -> chest -> shoulder slope -> neck base) ----
  const fat = o.top ? 0 : Math.round((o.fat || 0) * 5), ff = fat / 5, prof = fatM(fat), zs = 0.62 + 0.24 * ff, xs = B, BF = fatF(BODY_F, 'b', fat), CF = fatF(COAT_F, 'c', fat, 0.06);
  const rAt = (y) => profR(prof, y);
  const frontZ = (y) => rAt(y) * zs; // surface depth at height y
  const torso = new THREE.Group(); torso.position.set(0, HIP, 0); body.add(torso);
  const dz = 0.45 + 0.55 * B, amp = o.top === 'bigtee' ? 0.034 : o.bust ? 0.062 : o.coat ? 0.03 : 0.036;
  const patch = (w, h, mat, x, y, off) => mesh(gPatchF(BF, x, y, w, h, (off || 0.004) + (o.coat ? 0.012 : 0), amp), mat, 0, 0, 0, torso, xs, 1, dz);
  if (fem) {
    const L = (y0, y1, off, mat) => mesh(gLoft('b' + fat, BF, y0, y1, off, amp), mat, 0, 0, 0, torso, xs, 1, dz);
    L(-0.105, 0.13, o.top ? 0.003 : 0, pants); if (!o.top || o.bottom === 'cargo' || o.bottom === 'jeans') L(0.086, o.top ? 0.133 : 0.114, o.top ? 0.008 : 0.005, lam(0x1a1a1a)); if (!o.coat && (!o.top || o.bottom === 'cargo' || o.bottom === 'jeans')) patch(0.036, 0.026, lam(0xc8a040), 0, o.top ? 0.11 : 0.1, o.top ? 0.011 : 0.007);
    if (o.top) {
      const K = (name, k, y0, y1, off, mat, a = amp) => mesh(gLoft(name, k, y0, y1, off, a), mat, 0, 0, 0, torso, xs, 1, dz), dot = (x, y, r, mat, off) => mesh(gSph(r), mat, x * xs, y, frontF(BODY_F, x, y, off, amp) * dz, torso, 1, 1, 0.6);
      const trim = lam(o.shirt === 0x1b191f ? 0x4a4452 : 0xf4f0ea), metal = lam(0xd8d8dc);
      L(0.08, 0.585, 0, skin);
      if (o.top === 'crop') { L(0.19, 0.545, 0.005, shirt); L(0.186, 0.204, 0.008, shirt); patch(0.045, 0.008, trim, 0, 0.47, 0.008); }
      if (o.top === 'corset') { L(0.09, 0.43, 0.005, shirt); L(0.418, 0.436, 0.009, trim); const bone = lam(0x3c3644); for (const x of [-0.085, -0.048, 0.048, 0.085]) patch(0.007, 0.2, bone, x, 0.205, 0.008); patch(0.022, 0.2, bone, 0, 0.205, 0.008); for (let i = 0; i < 8; i++) dot(0, 0.12 + i * 0.024, 0.005, metal, 0.01); }
      if (o.top === 'bigtee') { K('tee', TEE_F, -0.17, 0.55, 0, shirt, 0.036); mesh(gPatchF(TEE_F, 0, 0.35, 0.2, 0.22, 0.005, 0.036), teeMat(), 0, 0, 0, torso, xs, 1, dz); }
      if (o.top === 'henley') { L(0.165, 0.548, 0.006, shirt); mesh(gPatchF(BODY_F, 0, 0.485, 0.135, 0.13, 0.009, amp, true), skin, 0, 0, 0, torso, xs, 1, dz); for (const [x, y] of [[0, 0.405], [0, 0.375], [0.032, 0.455], [0.05, 0.49], [-0.032, 0.455], [-0.05, 0.49]]) dot(x * 1.15, y, 0.005, metal, 0.01); }
      if (o.top === 'sweater') { L(0.095, 0.468, 0.009, shirt); L(0.458, 0.474, 0.011, trim); for (const y of [0.093, 0.111]) L(y, y + 0.012, 0.013, shirt); }
      if (o.top === 'classic') { L(0.1, 0.412, 0.004, shirt); for (const sx of [-1, 1]) patch(0.02, 0.11, shirt, sx * 0.082, 0.455, 0.004); }
      if (o.bottom === 'ruffle') { K('ruf2', RUF2_F, -0.27, -0.05, 0.004, shirt, 0); K('ruf1', RUF1_F, -0.12, 0.1, 0.006, shirt, 0); }
      if (o.bottom === 'denim') { const dn = lam(0x6d8fb0, null, true), st = lam(0x4e6e8e, null, true); K('denim', SKIRT_F, -0.23, 0.135, 0.004, dn, 0); K('denim', SKIRT_F, 0.11, 0.14, 0.008, st, 0); K('denim', SKIRT_F, -0.236, -0.218, 0.007, st, 0); mesh(gPatchF(SKIRT_F, 0, -0.05, 0.006, 0.3, 0.007, 0), st, 0, 0, 0, torso, xs, 1, dz); dot(0, 0.125, 0.008, lam(0xc8a040), 0.016); }
      if (o.bottom === 'pleat') { const wh = lam(0xf0eee8); K('pleat', PLEAT_F, -0.24, 0.13, 0.004, wh, 0); }
      if (o.necklace) for (let i = -5; i <= 5; i++) dot(i * 0.0095, 0.5 + i * i * 0.0011, i ? 0.0028 : 0.007, lam(0xd8b050), 0.002);
      if (o.bottom === 'cargo') for (const sx of [-1, 1]) patch(0.05, 0.05, lam(0x3a3a40), sx * 0.09, 0.03, 0.006);
    } else if (o.bust) { // scoop-neck top on two straps
      L(0.3, 0.585, 0, skin); L(0.1, 0.412, 0.004, shirt); for (const sx of [-1, 1]) patch(0.02, 0.11, shirt, sx * 0.082, 0.455, 0.004);
    } else { L(0.1, 0.545, 0.003, shirt); L(0.53, 0.585, 0, skin); }
    if (o.coat) mesh(gLoft('c' + fat, CF, -0.38, 0.55, 0.013, amp), lam(o.coat), 0, 0, 0, torso, xs, 1, dz);
  } else {
  mesh(gLathe(prof, -1, 0.12), pants, 0, 0, 0, torso, xs, 1, zs);
  mesh(gLathe(prof, 0.08, 9), shirt, 0, 0, 0, torso, xs * (1.012 + 0.03 * ff), 1, zs * (1.012 + 0.03 * ff));
  if (fat > 1 && !o.coat) mesh(gSph(0.13, 20, 14), shirt, 0, 0.17, frontZ(0.17) - 0.13 + 0.026 * ff, torso, 1.3 + 0.35 * ff, 1.25, 1.02); // a belly that hangs over the belt
  mesh(gCyl(1, 1, 0.032), lam(0x1a1a1a), 0, 0.1, 0, torso, rAt(0.1) * xs * 1.03, 1, rAt(0.1) * zs * 1.05); // belt
  mesh(gRBox(0.045, 0.03, 0.012), lam(0xc8a040), 0, 0.1, frontZ(0.1) * 1.05 + 0.004, torso); // buckle
  }
  const front = (w, h, col, x, y) => fem ? patch(w, Math.min(h, 0.32), lam(col), x, Math.min(y, 0.34), 0.008) : mesh(gRBox(w, h, 0.012), lam(col), x, y, frontZ(y) * (o.coat ? 1.07 : 1) + (fat > 1 && y < 0.32 && !o.coat ? 0.036 * ff + 0.004 : 0.004), torso);
  if (o.coat) { const cm = lam(o.coat); if (!fem) mesh(gLathe(COAT_PROF(prof), -1, 9), cm, 0, 0, 0, torso, xs * 1.04, 1, zs * 1.06); front(0.06, 0.4, o.shirt, 0, 0.33); }
  if (o.graphic) front(0.15, 0.13, o.graphic, 0, 0.34);
  if (o.camo) { front(0.1, 0.09, 0x3a4a2a, -0.08, 0.2); front(0.09, fem ? 0.07 : 0.1, fem ? 0x3a4a2a : 0x6a5a3a, fem ? 0.05 : 0.09, fem ? 0.26 : 0.38); }
  if (o.tie) front(0.05, 0.36, 0x992222, 0, 0.32);
  if (o.track) { front(0.02, 0.45, 0xffffff, -rAt(0.3) * xs * 0.7, 0.3); front(0.02, 0.45, 0xffffff, rAt(0.3) * xs * 0.7, 0.3); }
  if (o.hood) mesh(gSph(0.12), shirt, 0, fem ? 0.535 : 0.56, fem ? -0.065 : -0.08, torso, fem ? 0.78 : 1.25, 0.6, fem ? 0.42 : 0.75);
  // ---- legs: tapered thigh, knee, calf, shoe ----
  const leg = (sx) => {
    const hip = new THREE.Group(); hip.position.set(sx * ((fem ? 0.08 : 0.09) * Math.min(B, 1.15) + 0.032 * ff), HIP, 0); body.add(hip);
    if (fem) {
      const lw = lerp(1, Math.min(1.2, B), 0.75) * (1 + 0.42 * ff), knee = new THREE.Group(); knee.position.set(0, -0.44, 0); hip.add(knee);
      mesh(gLimb('thigh', LIMB_F.thigh), pants, 0, 0, 0, hip, lw, 1, lw); mesh(gLimb('shin', LIMB_F.shin), o.bottom === 'shorts' ? skin : pants, 0, 0, 0, knee, lw, 1, lw);
      if (o.boots) { mesh(gLimb('boot', LIMB_F.boot), shoe, 0, 0, 0, knee, lw * 1.06, 1, lw * 1.06); mesh(gRBox(0.074, 0.03, 0.205), lam(0x26242a), 0, -0.455, 0.033, knee); }
      if (o.bottom === 'shorts') mesh(gLimb('boot', LIMB_F.boot), lam(0xf0f0ee), 0, -0.13, 0, knee, lw * 0.9, 0.7, lw * 0.9); // socks
      if (o.bottom === 'cargo') { mesh(gRBox(0.03, 0.13, 0.1), pants, sx * 0.07, -0.26, 0, hip); mesh(gRBox(0.034, 0.03, 0.104), lam(0x3a3a40), sx * 0.07, -0.21, 0, hip); }
      mesh(gCap(0.03, 0.12), shoe, 0, -0.438, 0.04, knee, 1.18, 1, 1).rotation.x = Math.PI / 2; mesh(gSph(0.036), shoe, 0, -0.425, -0.012, knee, 0.95, 1.05, 1.2); mesh(gRBox(0.068, 0.014, 0.2), lam(0x3a3632), 0, -0.463, 0.033, knee);
      return [hip, knee];
    }
    const lw = Math.min(1.25, B) * (1 + 0.42 * ff);
    mesh(gSph(0.082), pants, 0, -0.02, 0, hip, lw);
    mesh(gCyl(0.082, 0.058, 0.42), pants, 0, -0.22, 0, hip, lw, 1, lw);
    const knee = new THREE.Group(); knee.position.set(0, -0.44, 0); hip.add(knee);
    mesh(gSph(0.059), pants, 0, 0, 0, knee, lw);
    mesh(gCyl(0.058, 0.042, 0.4), pants, 0, -0.2, 0, knee, lw, 1, lw);
    mesh(gSph(0.055), pants, 0, -0.12, -0.012, knee, lw, 2.0, lw * 1.05); // calf
    mesh(gRBox(0.092, 0.07, 0.24), shoe, 0, -0.43, 0.04, knee);
    mesh(gRBox(0.096, 0.018, 0.245), lam(0x3a3632), 0, -0.462, 0.04, knee); // sole
    return [hip, knee];
  };
  const [legL, kneeL] = leg(-1), [legR, kneeR] = leg(1);
  // ---- arms: the shoulder joint sits inside the torso's shoulder slope; arms hang slightly out from the body ----
  const sleeve = o.coat ? lam(o.coat) : shirt; const aw = Math.max(0.85, Math.min(1.25, B)) * (1 + 0.38 * ff);
  const shY = fem ? 0.468 : 0.485;
  const arm = (sx) => {
    const sh = new THREE.Group(); sh.position.set(sx * ((fem ? secF(BF, shY)[0] : rAt(shY)) * xs - (fem ? 0.018 : 0.035)), shY, fem ? -0.008 : 0); torso.add(sh);
    const t = new THREE.Group(); t.rotation.z = sx * (fem ? (o.top === 'bigtee' || o.bottom === 'ruffle' ? 0.19 : o.top ? 0.14 : 0.1 + 0.27 * ff) : 0.07 + 0.27 * ff); sh.add(t); // rest splay so hands clear the hips
    if (fem) {
      const w = lerp(1, Math.min(1.2, B), 0.6) * (1 + 0.42 * ff), el = new THREE.Group(); el.position.set(0, -0.29, 0); t.add(el);
      const long = o.top === 'henley' || o.top === 'sweater';
      if (long) { mesh(gLimb('upper', LIMB_F.upper), sleeve, 0, 0, 0, t, w * 1.13, 1, w * 1.13); mesh(gLimb('fore', LIMB_F.fore), sleeve, 0, 0, 0, el, w * 1.16, 0.97, w * 1.16); }
      else if (o.top === 'corset' || o.top === 'classic') { mesh(gLimb('upper', LIMB_F.upper), skin, 0, 0, 0, t, w, 1, w); if (o.top === 'corset') for (const y of [-0.055, -0.085]) mesh(gSph(0.055), sleeve, 0, y, 0, t, 1.05, 0.42, 1.05); }
      else if (o.top === 'bigtee') { mesh(gLimb('upper', LIMB_F.upper), skin, 0, 0, 0, t, w, 1, w); mesh(gLimb('sleeve', LIMB_F.sleeve), sleeve, 0, 0.004, 0, t, w * 1.4, 1.3, w * 1.4); }
      else if (o.coat) { mesh(gLimb('upper', LIMB_F.upper), sleeve, 0, 0, 0, t, w * 1.22, 1, w * 1.22); mesh(gLimb('fore', LIMB_F.fore), sleeve, 0, 0, 0, el, w * 1.25, 0.96, w * 1.25); }
      else { mesh(gLimb('upper', LIMB_F.upper), skin, 0, 0, 0, t, w, 1, w); mesh(gLimb('sleeve', LIMB_F.sleeve), sleeve, 0, 0, 0, t, w, 1, w); }
      mesh(gLimb('fore', LIMB_F.fore), skin, 0, 0, 0, el, w, 1, w);
      mesh(gSph(0.03), skin, 0, -0.272, 0.003, el, 0.5, 1.15, 0.95); mesh(gCap(0.0125, 0.045), skin, 0, -0.318, 0.008, el, 0.75, 1, 1.75).rotation.x = -0.12; mesh(gCap(0.0085, 0.03), skin, -sx * 0.006, -0.275, 0.032, el).rotation.x = -0.6; // palm, fingers, thumb
      if (o.bands && sx > 0) { mesh(gCyl(0.027, 0.027, 0.012), lam(0xe8702a), 0, -0.215, 0, el); mesh(gCyl(0.028, 0.028, 0.012), lam(0x6a6e76), 0, -0.19, 0, el); }
      if (o.tattoo && sx < 0) { const ink = lam(0x3a4038); for (const [y, r] of [[-0.06, 0.012], [-0.085, 0.017], [-0.11, 0.01], [-0.135, 0.014]]) mesh(gSph(r), ink, sx * 0.027 * w, y, 0.005, el, 0.35, 1, 1); }
      return [sh, el];
    }
    mesh(gSph(0.058), sleeve, 0, -0.005, 0, t, aw * 1.05, 1, aw); // deltoid
    mesh(gCyl(0.054, 0.043, 0.28), sleeve, 0, -0.145, 0, t, aw, 1, aw);
    const el = new THREE.Group(); el.position.set(0, -0.29, 0); t.add(el);
    mesh(gSph(0.044), o.coat ? sleeve : skin, 0, 0, 0, el, aw);
    mesh(gCyl(0.043, 0.032, 0.24), o.coat ? sleeve : skin, 0, -0.125, 0, el, aw, 1, aw);
    if (!o.coat) mesh(gCyl(0.047, 0.047, 0.05), sleeve, 0, 0.02, 0, el, aw, 1, aw); // sleeve edge at the elbow
    mesh(gSph(0.04), skin, 0, -0.285, 0.005, el, 0.75, 1.35, 0.5); // hand
    mesh(gCap(0.013, 0.035), skin, -sx * 0.025, -0.265, 0.02, el).rotation.z = sx * 0.5; // thumb
    return [sh, el];
  };
  const [armL, elbowL] = arm(-1), [armR, elbowR] = arm(1);
  const hand = new THREE.Group(); hand.position.set(0, -0.28, 0.02); elbowR.add(hand);
  // ---- neck rises out of the shoulder slope into the skull ----
  if (fem) mesh(gCyl(0.037, 0.044, 0.17), skin, 0, 0.605, -0.008, torso, 1, 1, 0.98).rotation.x = 0.08; else mesh(gCyl(0.045, 0.054, 0.16), skin, 0, 0.6, -0.008, torso, 1, 1, 0.95);
  const head = new THREE.Group(); head.position.set(0, 0.61, 0.004); torso.add(head);
  buildHead(o, head, { skin, hair, lam });
  if (ff) { head.scale.set(1 + 0.13 * ff, 1, 1 + 0.06 * ff); if (fat > 1) { mesh(gSph(0.05), skin, 0, 0.012, 0.03, head, 1.15 + 0.35 * ff, 0.6 + 0.25 * ff, 1.05); for (const s of [-1, 1]) mesh(gSph(0.03), skin, s * 0.047, 0.058, 0.05, head, 1, 1.05 + 0.2 * ff, 0.8 + 0.3 * ff); } mesh(gCyl(0.05, 0.062, 0.12), skin, 0, 0.59, -0.006, torso, 1 + 0.45 * ff, 1, 1 + 0.35 * ff); } // jowls and a thicker neck
  if (o.zombie) { // blood, a torn sleeve, a grey pallor
    const bm = lam(0x5a0808);
    mesh(gSph(0.022), bm, 0.012, 0.034, 0.084, head, 1.3, 1.5, 0.45);
    if (fem) { patch(0.12, 0.13, bm, -0.05, 0.3, 0.007); patch(0.06, 0.1, bm, 0.06, 0.17, 0.007); } else {
    mesh(gRBox(tw * 0.5, 0.16, 0.01), bm, -0.04, 0.36, frontZ(0.36) + 0.004, torso);
    mesh(gRBox(0.07, 0.13, 0.01), bm, 0.08, 0.16, frontZ(0.16) + (o.coat ? 0.02 : 0) + (fat > 1 && !o.coat ? 0.036 * ff + 0.004 : 0.004), torso); }
  }
  bakeBody(g);
  return { group: g, body, parts: { legL, legR, kneeL, kneeR, armL, armR, elbowL, elbowR, head, torso, hand } };
}

// a blade along +z: thick spine on -y, cutting edge on +y, the back sloping down to the point
function gBlade(z0, len, w, th, tip, curve = 0) {
  const k = 'B' + [z0, len, w, th, tip, curve].join(':'); if (_geo[k]) return _geo[k];
  const pos = [], n = 8, S = []; for (let i = 0; i <= n; i++) { const t = i / n, z = z0 + len * t, q = t > 1 - tip ? (t - 1 + tip) / tip : 0, y = -curve * t * t; S.push([[-th / 2, y - w / 2 + w * 0.97 * q * q, z], [th / 2, y - w / 2 + w * 0.97 * q * q, z], [0, y + w / 2, z]]); }
  const tri = (a, b, c) => pos.push(...a, ...b, ...c), quad = (a, b, c, d) => { tri(a, b, c); tri(a, c, d); };
  for (let i = 0; i < n; i++) { const a = S[i], b = S[i + 1]; quad(a[1], a[0], b[0], b[1]); quad(a[2], a[1], b[1], b[2]); quad(a[0], a[2], b[2], b[0]); } tri(S[0][0], S[0][1], S[0][2]); tri(S[n][1], S[n][0], S[n][2]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return (_geo[k] = g);
}
const _steel = {}; function steelMat(c) { return _steel[c] || (_steel[c] = new THREE.MeshPhongMaterial({ color: c, specular: 0xaaaaaa, shininess: 60, side: THREE.DoubleSide })); }
// small held-item mesh (for NPC hands, world pickups, and the viewmodel). Handle at the origin, business end toward +z.
function makeItemMesh(id) {
  const it = ITEMS[id] || {}; const g = new THREE.Group();
  const col = lam(it.color || 0x888888), dark = lam(0x222222), wood = lam(0x6a4426), grip = lam(0x2a2018), steel = lam(0xd0d4d8);
  const zc = (geo, mat, z, len, r, sx) => { const m = mesh(geo, mat, 0, 0, z, g); m.rotation.x = Math.PI / 2; return m; }; // cylinder/capsule along z
  if (ITEM_MESH[id]) { ITEM_MESH[id](g, { col, dark, wood, grip, steel, pale: lam(0xe8e0cc), z: (geo, mat, z) => zc(geo, mat, z) }); return g; }
  switch (it.cat) {
    case 'gun': {
      if (id === 'handgun') { bx(0.035, 0.045, 0.2, dark, 0, 0.03, 0.08, g); mesh(gRBox(0.032, 0.11, 0.05), dark, 0, -0.03, 0.0, g).rotation.x = -0.25; }
      else if (id === 'shotgun') { zc(gCyl(0.018, 0.018, 0.62), dark, 0.38); zc(gCyl(0.028, 0.028, 0.22), wood, 0.3); bx(0.05, 0.07, 0.2, dark, 0, 0.0, 0.05, g); mesh(gRBox(0.05, 0.11, 0.3), wood, 0, -0.03, -0.17, g); }
      else { bx(0.045, 0.075, 0.55, dark, 0, 0, 0.25, g); zc(gCyl(0.012, 0.012, 0.25), dark, 0.62); bx(0.035, 0.12, 0.05, dark, 0, -0.08, 0.12, g); mesh(gRBox(0.05, 0.1, 0.28), dark, 0, -0.01, -0.15, g); bx(0.03, 0.05, 0.12, dark, 0, 0.07, 0.15, g); }
      break;
    }
    case 'melee': {
      const m = it.model;
      if (m === 'pan') { zc(gCyl(0.014, 0.016, id === 'pan_stick' ? 1.1 : 0.3), id === 'pan_stick' ? wood : dark, id === 'pan_stick' ? 0.4 : 0.1); const p = mesh(gCyl(0.13, 0.11, 0.04), col, 0, 0, id === 'pan_stick' ? 1.05 : 0.36, g); }
      else if (m === 'board') { mesh(gRBox(0.42, 0.035, 0.15), col, 0, 0, 0.12, g); for (let i = 0; i < 12; i++) bx(0.022, 0.012, 0.022, lam(0xdddddd), -0.18 + (i % 6) * 0.07, 0.022, 0.08 + Math.floor(i / 6) * 0.05, g); }
      else if (m === 'ext') { zc(gCap(0.075, 0.3), col, 0.12); bx(0.03, 0.08, 0.05, dark, 0, 0.0, 0.33, g); }
      else if (id === 'broom') { zc(gCyl(0.016, 0.016, 1.25), lam(0xd0b060), 0.38); bx(0.26, 0.05, 0.07, lam(0xc83030), 0, 0, 1.02, g); for (let i = 0; i < 9; i++) bx(0.022, 0.03, 0.16, lam(0xb89a58), -0.11 + i * 0.0275, 0, 1.13, g); }
      else if (m === 'club') { // tapered bat-like club
        const L = id === 'pool_cue' ? 1.25 : id === 'golf_club' ? 1.0 : id === 'dumbbell' ? 0.3 : id === 'hammer' || id === 'meat_tenderizer' ? 0.36 : 0.78;
        if (id === 'dumbbell') { zc(gCyl(0.02, 0.02, 0.26), steel, 0.1); for (const z of [0, 0.22]) zc(gCyl(0.07, 0.07, 0.06), dark, z); }
        else if (id === 'hammer' || id === 'meat_tenderizer') { zc(gCyl(0.018, 0.02, L), id === 'hammer' ? wood : steel, L / 2 - 0.05); bx(0.05, id === 'hammer' ? 0.16 : 0.07, 0.06, id === 'hammer' ? steel : lam(0x888888), 0, id === 'hammer' ? 0.03 : 0, L - 0.03, g); }
        else if (id === 'golf_club') { zc(gCyl(0.01, 0.014, L), steel, L / 2); bx(0.05, 0.04, 0.1, steel, 0.03, -0.02, L, g); zc(gCyl(0.018, 0.018, 0.22), grip, 0.06); }
        else { zc(gCyl(id === 'pool_cue' ? 0.012 : 0.042, id === 'pool_cue' ? 0.022 : 0.018, L), col, L / 2 - 0.08); zc(gCyl(0.02, 0.02, 0.2), grip, 0.0); if (id === 'nail_bat') for (let i = 0; i < 10; i++) { const a = i * 2.4; bx(0.008, 0.008, 0.05, steel, Math.cos(a) * 0.04, Math.sin(a) * 0.04, 0.4 + i * 0.03, g).rotation.set(0, 0, a); } }
      } else if (m === 'sword') { zc(gCyl(0.018, 0.018, 0.24), grip, 0); bx(0.1, 0.02, 0.02, lam(0x2a2a2a), 0, 0, 0.13, g); g.add(new THREE.Mesh(id === 'machete' ? gBlade(0.14, 0.5, 0.06, 0.008, 0.25) : id === 'larp_sword' ? gBlade(0.14, 0.7, 0.05, 0.03, 0.1) : gBlade(0.14, 0.72, 0.034, 0.009, 0.12, 0.045), steelMat(it.color))); }
      else if (m === 'hatchet') { zc(gCyl(0.017, 0.02, 0.42), wood, 0.14); zc(gCyl(0.022, 0.022, 0.14), grip, 0.0); bx(0.03, 0.05, 0.06, col, 0, 0, 0.33, g); bx(0.018, 0.07, 0.085, col, 0, 0.055, 0.33, g); bx(0.008, 0.035, 0.12, steel, 0, 0.1, 0.335, g); }
      else if (m === 'spear') { zc(gCyl(0.017, 0.017, 1.4), lam(0xd0b060), 0.35); g.add(new THREE.Mesh(gBlade(1.04, 0.22, 0.04, 0.01, 0.6), steelMat(0xd0d4d8))); bx(0.03, 0.03, 0.06, lam(0x888888), 0, 0, 1.02, g); }
      else { // blades: knife, scissors, cleaver, combat knife
        zc(gCap(0.018, 0.08), grip, 0.0);
        if (id === 'cleaver') g.add(new THREE.Mesh(gBlade(0.07, 0.18, 0.09, 0.01, 0.06).clone().translate(0, 0.025, 0), steelMat(it.color)));
        else if (id === 'scissors' || it.shears) { for (const s2 of [-1, 1]) bx(0.008, 0.012, 0.15, steel, s2 * 0.006, 0, 0.13, g).rotation.y = s2 * 0.08; }
        else g.add(new THREE.Mesh(id === 'combat_knife' ? gBlade(0.05, 0.2, 0.036, 0.009, 0.4) : it.small ? gBlade(0.05, 0.1, 0.016, 0.005, 0.6) : gBlade(0.05, 0.19, 0.036, 0.007, 0.75), steelMat(it.color)));
      }
      break;
    }
    case 'ammo': bx(0.12, 0.08, 0.08, lam(id === 'ammo_shells' ? 0xaa2222 : 0x9a8a40), 0, 0, 0, g); break;
    case 'heal': bx(0.14, 0.1, 0.14, lam(id === 'first_aid' ? 0xeeeeee : 0x88cc88), 0, 0, 0, g); break;
    case 'gear': { if (!it.name.includes('ackpack')) { bx(0.12, 0.06, 0.1, col, 0, 0, 0, g); break; } const bp = id === 'backpack' ? lam(0x3a5a8a) : col; mesh(gRBox(0.3, 0.4, 0.16), bp, 0, 0.2, 0, g); mesh(gRBox(0.24, 0.16, 0.06), lam(0x2a4470), 0, 0.12, 0.1, g); for (const sx of [-1, 1]) bx(0.04, 0.32, 0.02, lam(0x222222), sx * 0.08, 0.22, -0.09, g); break; }
    default: bx(0.1, 0.14, 0.1, col, 0, 0, 0, g);
  }
  return g;
}

// ---------------- first person viewmodel ----------------
// How each thing is used: a style picks the grip and the attack animation (player.js: animateViewModel)
function vmStyle(id) {
  const it = ITEMS[id] || ITEMS.fists;
  if (it.cat === 'flare') return 'pistol'; if (it.cat === 'gun') return id === 'handgun' ? 'pistol' : 'long';
  if (it.model === 'fist') return 'fist'; if (it.vm) return it.vm;
  if (['kitchen_knife', 'scissors', 'combat_knife'].includes(id)) return 'stab';
  if (id === 'spear' || id === 'pool_cue') return 'thrust';
  if (id === 'broom') return 'sweep';
  if (['baseball_bat', 'golf_club', 'katana', 'machete', 'larp_sword', 'mech_keyboard'].includes(id)) return 'bat';
  if (it.cat === 'melee') return 'chop';
  return 'hold';
}
// where the off hand goes, in the right hand's frame (null = one-handed)
const VM_OFFHAND = { bat: [0, 0, 0.1], sweep: [0, 0, -0.5], thrust: [0, 0, -0.42], long: [0, -0.035, -0.36], pistol: [-0.035, -0.04, 0.03] };
function makeViewModel(id) {
  const it = ITEMS[id] || ITEMS.fists; const g = new THREE.Group();
  const skin = lam(CHUCK_SKIN), sleeve = lam(0x5a6a3a), glove = lam(0x2a2a26);
  const style = vmStyle(id);
  // an arm is a hand at the origin with the forearm and sleeve running back along +z (it gets aimed at a shoulder every frame)
  const mkArm = (fist) => { // fist: +1 right, -1 left, for bare hands
    const a = new THREE.Group();
    if (fist) {
      const dk = lam(0xd6a585);
      mesh(gRBox(0.088, 0.074, 0.085), skin, 0, 0, 0.005, a);                                           // back of the hand
      for (let i = 0; i < 4; i++) { const x = -0.033 + i * 0.022, r = i === 0 || i === 3 ? 0.0115 : 0.0125;
        mesh(gCap(r, 0.03), skin, x * fist, 0.004, -0.043, a);                                           // first joints, knuckles on top
        mesh(gSph(r * 1.12), skin, x * fist, 0.026, -0.036, a);
        mesh(gCap(r * 0.92, 0.022), dk, x * fist, -0.03, -0.03, a).rotation.x = Math.PI / 2; }              // curled under
      const th = mesh(gCap(0.0135, 0.045), skin, -0.03 * fist, -0.03, -0.045, a); th.rotation.set(0, 0, 1.2 * fist); // thumb across the front
      mesh(gCap(0.034, 0.03), skin, 0, 0, 0.05, a).rotation.x = Math.PI / 2;
    } else mesh(gSph(0.042), skin, 0, 0, 0, a, 1.05, 0.85, 1.25);
    mesh(gCap(0.038, 0.22), skin, 0, 0, 0.15, a).rotation.x = Math.PI / 2;
    mesh(gCap(0.05, 0.6), sleeve, 0, 0, 0.58, a).rotation.x = Math.PI / 2;
    mesh(gCyl(0.052, 0.052, 0.04), glove, 0, 0, 0.27, a).rotation.x = Math.PI / 2; // cuff
    g.add(a); return a;
  };
  const U = g.userData; U.style = style;
  const rig = new THREE.Group(); g.add(rig); U.rig = rig;
  if (style === 'fist') {
    U.fistL = new THREE.Group(); U.fistR = new THREE.Group(); g.add(U.fistL, U.fistR);
    U.armL = mkArm(-1); U.armR = mkArm(1);
  } else {
    if (['gun', 'melee', 'flare'].includes(it.cat)) { const w = makeItemMesh(id); w.rotation.y = Math.PI; if (['blade', 'sword', 'hatchet', 'spear'].includes(it.model)) { w.rotation.z = Math.PI; U.blade = true; } /* cutting edge away from you */ if (style === 'stab') w.scale.setScalar(1.3); rig.add(w); U.weapon = w; } // business end forward (-z)
    else { const w = makeItemMesh(id); w.position.set(0, 0.04, -0.05); if (it.bulky) { w.scale.setScalar(it.bulky); w.position.set(-0.03, 0.03, -0.16); } rig.add(w); U.weapon = w; }
    U.armR = mkArm();
    if (VM_OFFHAND[style]) { U.offGrip = new THREE.Object3D(); U.offGrip.position.fromArray(VM_OFFHAND[style]); rig.add(U.offGrip); U.armL = mkArm(); }
    if (style === 'long') U.muzzle = new THREE.Vector3(0.13, -0.1, -1.0); else if (style === 'pistol') U.muzzle = new THREE.Vector3(0.12, -0.1, -0.65);
  }
  // the kicking leg lives just out of frame
  const leg = new THREE.Group(); leg.visible = false; g.add(leg); U.leg = leg;
  mesh(gCap(0.085, 0.55), lam(0x4a5030), 0, 0, 0.05, leg).rotation.x = Math.PI / 2;
  mesh(gRBox(0.14, 0.13, 0.3), lam(0x1e1c1a), 0, -0.02, -0.38, leg).rotation.x = -1.2; // boot, sole first
  g.traverse((o) => { if (o.isMesh) o.renderOrder = 10; });
  return g;
}
