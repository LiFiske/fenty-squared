'use strict';
// ============================================================
//  FIRE: on a smoky floor somebody's oven is burning. Zombies that get into a fire burn too.
//  Also: what you notice about smoke, and how crowded the two deck floors are.
// ============================================================
const BURN = { dps: 4.5, touch: 5, spread: 0.25, reach: 0.75, after: 7, gens: 2 }; // hp lost per second; extra damage when one hits you; chance per second to light a neighbour; seconds a body keeps burning; how many times it can be passed on

// ---------------- flames ----------------
let _flameMat = null, _sootMat = null;
function flameMats() {
  if (_flameMat) return _flameMat;
  const tex = (k) => canvasTex(64, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    for (const [s, c] of [[1, 'rgba(255,70,10,0.55)'], [0.72, 'rgba(255,140,30,0.7)'], [0.42, 'rgba(255,235,150,0.9)']]) {
      const W = 27 * s, H = 112 * s, x = w / 2 + k * 5 * (1 - s), b = h - 6; g.filter = 'blur(3px)'; g.fillStyle = c; g.beginPath(); g.moveTo(x, b);
      g.bezierCurveTo(x - W * 1.5, b - H * 0.12, x - W * 0.8, b - H * 0.5, x + k * 9 * s, b - H); g.bezierCurveTo(x + W * 0.7, b - H * 0.55, x + W * 1.5, b - H * 0.15, x, b); g.fill();
    }
    g.filter = 'none';
  }, false);
  _flameMat = [-1, 1, 0.3].map((k) => new THREE.SpriteMaterial({ map: tex(k), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  _sootMat = new THREE.SpriteMaterial({ map: canvasTex(64, 64, (g) => { const q = g.createRadialGradient(32, 32, 2, 32, 32, 31); q.addColorStop(0, 'rgba(255,255,255,0.7)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); }, false), color: 0x1c1a18, transparent: true, opacity: 0.5, depthWrite: false, fog: false });
  return _flameMat;
}
function flame(parent, x, y, z, w, h) {
  const s = new THREE.Sprite(flameMats()[Math.floor(Math.random() * 3)]); s.center.set(0.5, 0.05); s.position.set(x, y, z); s.userData = { w, h, ph: Math.random() * 9, v: 7 + Math.random() * 6 }; parent.add(s); return s;
}
function flicker(s, k = 1) { const u = s.userData, a = Math.sin(G.time * u.v + u.ph), b = Math.sin(G.time * u.v * 1.7 + u.ph * 2); s.scale.set(u.w * (1 + 0.15 * b) * k, u.h * (0.85 + 0.25 * a + 0.12 * b) * k, 1); }
function crackle(x, y, z, v) { Audio.at(x, z, () => { Audio.noise(0.35, 520, 0.6, 0.35 * v, 0.3); if (Math.random() < 0.55) Audio.noise(0.05, 1800 + Math.random() * 1600, 3, 0.5 * v, 0.03, 'bandpass'); }, { y, low: true, life: 0.6, max: 22 }); }

// ---------------- the burning oven ----------------
// Which home it is follows from the building, so it is the same one every time you come back. Never one with a living person in it.
function findHotOven(F) {
  if (F.mood !== 'smoke') return null;
  const r = new RNG(hashStr('oven' + G.building.seed + ':' + F.num));
  const l = (F.pieces || []).filter((p) => { const plan = p.label === 'oven' && G.building.units[p.unit]; return plan && !plan.special && !plan.barr && plan.tenant !== 'player' && !plan.occ.some((o) => o.status === 'npc'); });
  for (const ok of [(u) => u.doorOpen, (u) => !u.locked, () => true]) { const c = l.filter((p) => ok(G.building.units[p.unit])); if (c.length) return r.pick(c); }
  return null;
}
function hotOven(F) { if (F.hot === undefined) { F.hot = findHotOven(F); if (F.hot) F.hot.hot = true; } return F.hot; } // hot: too hot to drag
function spawnFireUnit(F) { // whoever lives there is standing much too close
  const p = hotOven(F); if (!p) return;
  const plan = G.building.units[p.unit], r = new RNG(hashStr('hot' + G.building.seed + p.unit)), room = F.roomAt(p.x + p.b[0] * -0.8, p.z + p.b[1] * -0.8); let n = 0;
  for (let k = 0; k < 80 && n < 2; k++) {
    const a = r.next() * 6.283, d = 1.1 + r.next() * 1.8, x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d;
    if (F.roomAt(x, z) !== room || F.colliders.some((c) => x > c.x1 - 0.32 && x < c.x2 + 0.32 && z > c.z1 - 0.32 && z < c.z2 + 0.32)) continue;
    spawnEnt(F, { kind: 'zombie', type: plan.tenant, male: r.chance(TENANTS[plan.tenant].male), x, z, unit: p.unit, tinder: true, seed: r.int(1, 1e9) }); n++;
  }
}
function buildOvenFire(F, p) {
  const g = new THREE.Group(), o = { g, fl: [], soot: [], x: p.x - p.b[0] * p.hd * 0.4, z: p.z - p.b[1] * p.hd * 0.4, snd: 0, light: null };
  const sx = Math.abs(p.b[1]), sz = Math.abs(p.b[0]), fx = -p.b[0], fz = -p.b[1]; // along the front, and out of it
  flameMats();
  for (let i = 0; i < 7; i++) { const u = (i / 6 - 0.5) * p.hw * 1.7, v = (Math.random() - 0.5) * p.hd * 0.9; o.fl.push(flame(g, p.x + sx * u + fx * v, 0.9, p.z + sz * u + fz * v, 0.38, 0.6 + Math.random() * 0.45)); }
  for (let i = 0; i < 4; i++) { const u = (i / 3 - 0.5) * p.hw * 1.4, v = p.hd + 0.05; o.fl.push(flame(g, p.x + sx * u + fx * v, 0.22, p.z + sz * u + fz * v, 0.3, 0.55 + Math.random() * 0.3)); } // out of the oven door
  for (let i = 0; i < 6; i++) { const s = new THREE.Sprite(_sootMat); s.userData = { t: i / 6, u: (Math.random() - 0.5) * 0.5 }; g.add(s); o.soot.push(s); }
  F.dyn.add(g); return o;
}
function updateOven(F, dt) {
  const p = hotOven(F); if (!p) return;
  const o = F.ovenFire || (F.ovenFire = buildOvenFire(F, p)), P = G.player, d = dist2(P.x, P.z, o.x, o.z), near = d < 26; o.g.visible = near;
  if (near && !o.light) { const l = G.firePool && G.firePool.find((q) => !q.userData.busy); if (l) { l.userData.busy = true; o.light = l; HOTLIGHT = o; } }
  if (!near) { dropHotLight(); return; }
  if (o.light) { o.light.position.set(o.x - p.b[0] * 0.5, 1.5, o.z - p.b[1] * 0.5); o.light.intensity = 3 + Math.sin(G.time * 11) * 0.5 + Math.random() * 1.2; }
  for (const s of o.fl) flicker(s);
  for (const s of o.soot) { const u = s.userData; u.t += dt * 0.45; if (u.t > 1) { u.t -= 1; u.u = (Math.random() - 0.5) * 0.5; } s.position.set(o.x + u.u, 1.5 + Math.min(u.t * 1.6, 1.15), o.z + u.u * 0.6); s.scale.setScalar(0.4 + u.t * 1.5); }
  o.snd -= dt; if (o.snd <= 0) { o.snd = 0.14 + Math.random() * 0.2; crackle(o.x, 1, o.z, 1.2); }
  const fx = p.x - p.b[0] * p.hd, fz = p.z - p.b[1] * p.hd;
  if (Math.min(d, dist2(P.x, P.z, fx, fz)) < 0.75 && P.y < 1.2) damagePlayer(9 * dt, null, true);
  for (const e of ENT.list) {
    if (e.kind !== 'zombie' || e.dead || e.burn > 0) continue; const q = dist2(e.x, e.z, fx, fz);
    // the ones living here go up just as you get there, so it is something you see and not something you missed
    if (e.tinder ? dist2(e.x, e.z, P.x, P.z) < 6.5 && losClear(F, e.x, e.z, P.x, P.z) : q < 0.6) igniteEnt(e);
  }
}
let HOTLIGHT = null;
function dropHotLight() { const o = HOTLIGHT; HOTLIGHT = null; if (o && o.light) { o.light.intensity = 0; o.light.userData.busy = false; o.light = null; } }

// ---------------- burning zombies ----------------
let BURNING = []; // { e, g, fl, snd }
function igniteEnt(e, by, gen) {
  if (!e || e.kind !== 'zombie' || e.dead || e.burn > 0) return false;
  e.burn = 1; e.burnBy = by || null; e.burnGen = gen || 0; e.tinder = false; growl(e, 'attack', 1);
  Audio.on(e, () => Audio.noise(0.5, 900, 0.6, 0.8, 0.4), { gain: 1.2 }); return true;
}
function dropBurn(b) { if (b.g.parent) b.g.parent.remove(b.g); }
function clearFires() { for (const b of BURNING) dropBurn(b); BURNING = []; dropHotLight(); }
const FLAME_AT = [[0, 0.75, 0, 0.42, 0.8], [0.16, 1.05, 0.05, 0.32, 0.6], [-0.16, 1.05, -0.05, 0.32, 0.6], [0, 1.4, 0, 0.34, 0.65], [0.08, 0.3, 0.08, 0.3, 0.5], [-0.1, 0.3, -0.06, 0.3, 0.5]];
function updateBurning(F, dt) {
  const P = G.player;
  for (const e of ENT.list) if (e.burn > 0 && !BURNING.some((b) => b.e === e)) { const g = new THREE.Group(); BURNING.push({ e, g, fl: FLAME_AT.map((a) => flame(g, 0, 0, 0, a[3], a[4])), snd: 0 }); }
  for (let i = BURNING.length - 1; i >= 0; i--) {
    const b = BURNING[i], e = b.e;
    if (!(e.burn > 0) || !ENT.list.includes(e)) { dropBurn(b); BURNING.splice(i, 1); continue; }
    if (b.g.parent !== F.dyn) F.dyn.add(b.g);
    const d = dist2(e.x, e.z, P.x, P.z); b.g.visible = d < 40; let k = 1;
    if (e.dead) { e.burn -= dt / BURN.after; if (e.burn <= 0) continue; k = 0.45 + 0.5 * e.burn; }
    const face = clamp((d - 0.7) / 1.3, 0, 1); if (!e.dead) k *= 0.35 + 0.65 * face; // up close they must not blind you
    const c = Math.cos(e.rot), s = Math.sin(e.rot), rag = e.rag && e.rag.p, n = rag ? rag.length / 3 : 0;
    b.fl.forEach((f, j) => {
      if (rag) { const q = Math.floor(j * n / b.fl.length) * 3; f.position.set(rag[q], Math.max(0.02, rag[q + 1] - 0.08), rag[q + 2]); }
      else { const a = FLAME_AT[j]; f.position.set(e.x + a[0] * c + a[2] * s, (e.y || 0) + (e.down ? 0.1 + a[1] * 0.12 : a[1]), e.z - a[0] * s + a[2] * c); }
      if (j % 2 === 0) { const l = d || 1, o = 0.24 * face; f.position.x += (P.x - e.x) / l * o; f.position.z += (P.z - e.z) / l * o; } // some of it in front of the body, whichever side you see
      flicker(f, k); f.visible = e.dead ? dist2(f.position.x, f.position.z, P.x, P.z) > 0.7 : j < 5 || face > 0.3;
    });
    b.snd -= dt; if (b.snd <= 0 && d < 16) { b.snd = 0.3 + Math.random() * 0.35; crackle(e.x, (e.y || 0) + 0.8, e.z, 0.6 * k); }
    if (e.dead) continue;
    e.hp -= BURN.dps * dt;
    if (e.burnGen < BURN.gens && !e.burnGave && Math.random() < BURN.spread * dt) for (const o of ENT.list) if (o !== e && o.kind === 'zombie' && !o.dead && !(o.burn > 0) && sameLevel(e, o) && dist2(o.x, o.z, e.x, e.z) < BURN.reach && losClear(F, e.x, e.z, o.x, o.z, true)) { igniteEnt(o, e.burnBy, e.burnGen + 1); e.burnGave = true; break; }
    if (e.hp <= 0) killEnt(F, e, 0, 1, e.burnBy, { style: 'burn' });
  }
}

// ---------------- what you say when you smell it ----------------
function updateSmell(F, dt) {
  const B = G.building, rm = F.rooms[F.roomAt(G.player.x, G.player.z)] || {}; B.smelt = B.smelt || {};
  if (B.smelt[F.num] || G.state !== 'play' || G.player.frozen || G.grapple || rm.stair || rm.elev !== undefined || rm.outdoor || !rm.key || rm.key === 'void') return;
  const t = F.mood === 'smoke' ? 'I better escape before that fire spreads...' : F.num > 2 && moodOf(F.num - 1) === 'smoke' ? 'I smell smoke...' : null; if (!t) return;
  F.smellT = (F.smellT || 0) + dt; if (F.smellT < 1.5 || ($('subtitle').textContent && F.smellT < 9)) return; // not on top of another line
  B.smelt[F.num] = true; subtitle('', t, 5);
}
function updateFireStuff(F, dt) { updateOven(F, dt); updateBurning(F, dt); updateSmell(F, dt); }

// ---------------- floors 4 and 15: as many as the ground floor ----------------
const hordeSize = () => HORDE.reduce((n, h) => n + Math.round(h[0] * (G.settings.horde || 1)), 0);
function fillDeckFloor(F, have, rng) { // have: zombies already placed. The rest stand about on the deck, in the shared rooms and in the halls
  const hall = [], open = [], from = Object.values(F.stairs).map((s) => s.map.f(s.du, -0.8));
  for (let j = 0; j < F.rows; j++) for (let i = 0; i < F.cols; i++) {
    const rm = F.rooms[F.room[j * F.cols + i]]; if (!rm.hall && !['deck', 'clubhouse', 'lounge', 'restroom'].includes(rm.key)) continue;
    const x = (i + 0.5) * CELL, z = (j + 0.5) * CELL; if (from.some((s) => dist2(s[0], s[1], x, z) < 5)) continue; // a moment to look around when you arrive
    if (F.colliders.some((c) => x > c.x1 - 0.35 && x < c.x2 + 0.35 && z > c.z1 - 0.35 && z < c.z2 + 0.35)) continue;
    (rm.hall ? hall : open).push([x, z]);
  }
  for (let n = have, want = hordeSize(); n < want; n++) { const l = rng.chance(0.3) ? hall : open; if (!l.length) continue; const p = rng.pick(l); spawnEnt(F, { kind: 'zombie', type: rng.weighted(TENANT_WEIGHTS), male: rng.chance(0.5), x: p[0], z: p[1], seed: rng.int(1, 1e9) }); }
}
