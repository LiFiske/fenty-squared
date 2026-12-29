'use strict';
// ============================================================
//  ENTITIES: zombies, NPCs, AI, projectiles, particles, loot
// ============================================================
const ENT = { list: [], projectiles: [], particles: [], decals: [], pickups: [], fires: [] };
const _tmpCols = [];

// ---------------- loot generation ----------------
const LOOT_EXTRA = {
  extinguisher: [['fire_extinguisher', 1, 1, 1], ['hatchet', .2, 1, 1]],
  gym: [['dumbbell', .8, 1, 1], ['energy_drink', .4, 1, 2]],
  vanity: [['painkillers', .15, 1, 1], ['bandage', .2, 1, 1]],
  locker: [['backpack', .3, 1, 1], ['energy_drink', .4, 1, 1], ['painkillers', .3, 1, 1], ['baseball_bat', .15, 1, 1], ['golf_club', .15, 1, 1], ['hatchet', .1, 1, 1], ['bandage', .3, 1, 1]],
  leasing: [['first_aid', .6, 1, 1], ['bandage', .5, 1, 2], ['painkillers', .4, 1, 1]],
  mail: [['comic_book', .3, 1, 1], ['ammo_9mm', .12, 6, 12], ['funko_pop', .2, 1, 1]],
  package: [['hatchet', .06, 1, 1], ['anime_figure', .2, 1, 1], ['energy_drink', .3, 1, 3], ['ammo_shells', .15, 4, 8], ['katana', .05, 1, 1], ['first_aid', .15, 1, 1]],
  tools: [['hammer', .8, 1, 1], ['hatchet', .5, 1, 1]],
  bar: [['vodka', .9, 1, 2], ['beer', .7, 1, 4], ['beer_bottle', .6, 1, 3]],
  pooltable: [['pool_cue', 1, 1, 1], ['chips', .3, 1, 1]],
  grill: [['leftovers', .4, 1, 1]],
  cooler: [['beer', .9, 2, 6], ['energy_drink', .4, 1, 2]],
  corpse: [['backpack', .04, 1, 1], ['hatchet', .015, 1, 1], ['chips', .1, 1, 1], ['bandage', .08, 1, 1], ['beer_bottle', .08, 1, 1]],
};
function rollTable(rng, table, out, mult = 1) {
  for (const [id, ch, a, b] of table) if (rng.chance(ch * mult)) addStack(out, id, rng.int(a, b));
}
function addStack(arr, id, qty, extra) {
  const it = ITEMS[id];
  if (MAG_FOR[id]) { for (const m of toMags(id, qty)) addMag(arr, m); return; } if (it.holds) { addMag(arr, { id, qty }); return; }
  if (it.cat === 'melee' || it.cat === 'gun') { for (let i = 0; i < qty; i++) arr.push(Object.assign({ id, qty: 1, dur: it.dur || 0, mag: it.cat === 'gun' ? 0 : undefined }, extra || {})); return; }
  if (it.single) { for (let i = 0; i < qty; i++) arr.push({ id, qty: 1 }); return; }
  const s = arr.find((x) => x.id === id); if (s) s.qty += qty; else arr.push({ id, qty });
}
function genLoot(rng, cat, tenant) {
  const out = [];
  if (LOOT_EXTRA[cat]) { rollTable(rng, LOOT_EXTRA[cat], out); return out; }
  const lt = LOOT_TENANT[tenant] || {};
  if (tenant === 'bugman') { rollTable(rng, lt.all, out, 0.8); return out; }
  let base = LOOT_CAT[cat] || [];
  if (lt.noWeapons || tenant === 'egirl') base = base.filter(([id]) => !['melee', 'gun'].includes(ITEMS[id].cat));
  const mult = lt.sparse || 1;
  rollTable(rng, base, out, mult * (ARCHETYPE_LOOT[tenant] ? GENERIC_LOOT : 1)); // the archetype list covers the rest
  if (lt.all) rollTable(rng, lt.all, out, 0.6 * mult);
  if (lt[cat]) rollTable(rng, lt[cat], out);
  return out;
}
function putCampGear(uid, conts, store) { // all of it together, in the closet or the dresser
  const r = new RNG(hashStr('camp' + G.building.seed + uid)), l = conts.filter((c) => c.name === 'Closet' || c.name === 'Dresser'), c = r.pick(l.length ? l : conts.filter((q) => q.cat === 'closet').length ? conts.filter((q) => q.cat === 'closet') : conts), out = [];
  for (const [id, n] of [['flare_gun', 1], ['survival_knife', 1], ['walking_stick', 2], ['mre', r.int(1, 3)], ['compass', 1]]) addStack(out, id, n);
  const st = store[c.id]; st.items = out.concat(st.items); st.unit = uid;
}
function initFloorLoot(F) {
  const st = F.state; const rng = new RNG(G.building.seed * 7 + F.num * 131);
  const byUnit = {};
  for (const it of F.interact) {
    if (it.type !== 'container') continue;
    st.containers[it.id] = { items: it.bare ? [] : genLoot(rng, it.cat, it.tenant), searched: false }; // decor adds places to look, not more loot
    if (it.unit) (byUnit[it.unit] = byUnit[it.unit] || []).push(it);
  }
  if (F.num === 1) { // always one crowbar in the building: the tool shelf in the maintenance room
    const cs = F.interact.filter((i) => i.type === 'container'), c = cs.find((i) => i.name === 'Tool Shelf') || cs.find((i) => i.name === 'Janitor Shelf') || cs[0];
    if (c && !st.containers[c.id].items.some((i) => i.id === 'crowbar')) st.containers[c.id].items.unshift({ id: 'crowbar', qty: 1, dur: ITEMS.crowbar.dur }); // first, so TAKE ALL picks it up
  }
  for (const uid in byUnit) {
    const plan = G.building.units[uid]; if (!plan) continue;
    const conts = byUnit[uid];
    const pick = (where) => {
      const pref = where === 'kitchen' ? ['kitchen'] : where === 'special' ? ['special', 'bed', 'closet'] : ['bed'];
      for (const p of pref) { const c = conts.filter((x) => x.cat === p); if (c.length) return rng.pick(c); }
      return rng.pick(conts);
    };
    if (plan.tenant === 'player') {
      const ns = nightstand(F) || conts.find((c) => c.name === 'Nightstand') || conts[0]; // beside the bed you sleep in
      st.containers[ns.id].items = [{ id: 'handgun', qty: 1, mag: 0 }, { id: 'mag_9mm', qty: 2, rounds: 15 }];
      const fl = conts.find((c) => c.name === 'Footlocker'); if (fl) st.containers[fl.id].items = [{ id: 'bandage', qty: 2 }, { id: 'mre', qty: 1 }];
      const gs = conts.find((c) => c.name === 'Gun Safe'); if (gs) { st.containers[gs.id].items = []; st.containers[gs.id].note = 'Empty.'; }
      const fr = conts.find((c) => c.cat === 'fridge'); if (fr) st.containers[fr.id].items = [{ id: 'beer', qty: 3 }, { id: 'leftovers', qty: 1 }];
      continue;
    }
    rollArchetypeLoot(rng, plan.tenant, conts, st.containers);
    if (plan.hiker) putCampGear(uid, conts, st.containers);
    for (const e of plan.extra) {
      const c = pick(e.where); const items = st.containers[c.id].items;
      if (ITEMS[e.id].cat === 'gun') addGunLoot(items, e.id, e.mag);
      else addStack(items, e.id, e.qty);
      st.containers[c.id].unit = uid;
    }
  }
}

// ---------------- spawning ----------------
function spawnFloorEntities(F) {
  const st = F.state;
  ENT.list = [];
  if (st.ents) { for (const e of st.ents) spawnEnt(F, e); return; }
  const rng = new RNG(G.building.seed * 13 + F.num * 71);
  for (const uid in F.unitSpots) {
    const us = F.unitSpots[uid]; const plan = us.plan; if (!plan || !plan.occ) continue;
    let zi = 0, ni = 0, outside = 0;
    for (const o of plan.occ) {
      if (o.status === 'away') continue;
      if (o.status === 'zombie') {
        let p = us.z[zi++ % Math.max(1, us.z.length)] || { x: us.door[0], z: us.door[1] };
        const nearIntro = F.num === 13 && Math.hypot(us.door[0] - 42, us.door[1] - 47.5) < 14;
        if (plan.doorOpen && !nearIntro && outside < 1 && rng.chance(0.7)) { // wandered into the hall
          const d = us.door; p = { x: d[0] + (rng.next() - 0.5) * 1.5, z: d[1] }; const hall = findHallNear(F, d[0], d[1]); if (hall) p = hall; outside++;
        }
        spawnEnt(F, { kind: 'zombie', type: o.type, male: o.male, name: o.name, x: p.x + (rng.next() - 0.5) * 0.4, z: p.z + (rng.next() - 0.5) * 0.4, unit: uid, seed: rng.int(1, 1e9) });
      } else {
        const p = us.n[ni++ % Math.max(1, us.n.length)] || us.z[0];
        spawnEnt(F, { kind: 'npc', type: o.type, male: o.male, name: o.name, x: p.x, z: p.z, unit: uid, hiding: true, seed: rng.int(1, 1e9) });
      }
    }
  }
  // stairwell stragglers
  for (const k in F.stairs) if (F.num !== 13 && rng.chance(0.3)) { const s = F.stairs[k]; const p = s.map.f(s.du + (rng.next() - 0.5), 0.6); spawnEnt(F, { kind: 'zombie', type: rng.pick(['normie', 'student', 'foreigner']), male: rng.chance(0.5), x: p[0], z: p[1], seed: rng.int(1, 1e9) }); }
  // hallway wanderers
  const nHall = F.num < 2 ? 0 : rng.int(1, 3);
  for (let i = 0; i < nHall; i++) { const h = rng.pick(F.L.halls); const x = lerp(h[0] + 0.5, h[2] - 0.5, rng.next()), z = lerp(h[1] + 0.5, h[3] - 0.5, rng.next()); if (F.num === 13 && x > 30 && z > 40) continue; spawnEnt(F, { kind: 'zombie', type: rng.weighted(TENANT_WEIGHTS), male: rng.chance(0.5), x, z, seed: rng.int(1, 1e9) }); }
  if (F.num === 1) spawnGroundHorde(F, rng);
  if (F.num === MZ) spawnMezz(F, rng);
  if (F.num === TOP_FLOOR) spawnTopFloor(F, rng);
  if (F.num === 4) spawnDeck4(F, rng);
  spawnFireUnit(F);
  if (F.num === 4 || F.num === TOP_FLOOR) fillDeckFloor(F, (SPAWNQ || ENT.list).filter((e) => e.kind === 'zombie').length, rng);
}
function findHallNear(F, x, z) {
  for (let r = 0.5; r < 2.5; r += 0.25) for (const [dx, dz] of [[r, 0], [-r, 0], [0, r], [0, -r]]) { const id = F.roomAt(x + dx, z + dz); if (id && F.rooms[id].hall) return { x: x + dx, z: z + dz }; }
  return null;
}
let SPAWNQ = null; // while the next floor is being prepared, people are only written down here
function spawnEnt(F, d) {
  if (SPAWNQ) { SPAWNQ.push(d); return d; }
  const rng = new RNG(d.seed || 1);
  const z = d.kind === 'zombie';
  const look = looksFor(d.look || d.type, d.male, rng, z);
  const h = makeHumanoid(look); d.fat = look.fat || 0; d.longHair = !!HAIRDROP[look.hairStyle];
  const T = TENANTS[d.type] || TENANTS.normie;
  const e = Object.assign({
    hp: z ? T.hp * (0.9 + rng.next() * 0.3) : 70, state: z ? 'idle' : 'idle', rot: rng.next() * Math.PI * 2,
    speed: (z ? 1.25 : 3.2) * T.speed, think: rng.next() * 0.3, atkT: 0, atkCd: 0, stagger: 0, kx: 0, kz: 0, alertT: 0, anim: rng.next() * 10,
    wanderT: rng.next() * 4, wx: 0, wz: 0, mood: 0, used: {}, bash: 0, groanT: 2 + rng.next() * 8, deadT: 0,
  }, d);
  e.maxhp = e.maxhp || e.hp;
  if (d.hp !== undefined) e.hp = d.hp;
  e.mesh = h.group; e.parts = h.parts; e.body = h.body;
  e.mesh.position.set(e.x, e.dead ? 0 : e.y || 0, e.z); e.mesh.rotation.y = e.rot; if (e.boss) e.mesh.scale.setScalar(1.15);
  if (z && !e.dead) { e.parts.armL.rotation.x = -1.3; e.parts.armR.rotation.x = -1.4; }
  if (e.kind === 'npc') {
    e.disp = baseDisposition(e, G.playerType, true);
    if (e.weapon) setNpcWeapon(e, e.weapon);
    else if (['veteran'].includes(e.type)) setNpcWeapon(e, 'handgun'), e.ammo = e.ammo !== undefined ? e.ammo : 30;
    else if (e.type === 'programmer' && rng.chance(0.5)) setNpcWeapon(e, 'katana');
    else if (e.type === 'student') setNpcWeapon(e, rng.pick(['scissors', 'frying_pan', 'kitchen_knife']));
    else if (e.type === 'normie' && rng.chance(0.5)) setNpcWeapon(e, rng.pick(['kitchen_knife', 'rolling_pin', 'frying_pan']));
    else if (e.type === 'doctor' && rng.chance(0.3)) setNpcWeapon(e, 'handgun'), e.ammo = e.ammo !== undefined ? e.ammo : 12;
  }
  if (e.gone) goreRestore(e);
  if (e.dead) { ragRestore(F, e); addCorpse(F, e); if (e.pulp) { const p = e.rag.p; pulpHead(F, e, p[HD * 3], p[HD * 3 + 2]); } }
  F.dyn.add(e.mesh);
  ENT.list.push(e);
  return e;
}
// a glowing inverted-hull outline around a body (shows which corpse in a pile you are about to loot)
let OUTLINE_MAT = null;
function setOutline(e, on) {
  if (!e || !e.mesh) return;
  OUTLINE_MAT = OUTLINE_MAT || new THREE.MeshBasicMaterial({ color: 0xffd25a, side: THREE.BackSide, depthWrite: false, transparent: true, opacity: 0.9 });
  if (on && !e.outline) {
    e.outline = [];
    const ms = []; e.mesh.traverse((o) => { if (o.isMesh && !o.userData.outline) ms.push(o); });
    for (const o of ms) {
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      const sz = new THREE.Vector3(); o.geometry.boundingBox.getSize(sz);
      const h = new THREE.Mesh(o.geometry, OUTLINE_MAT); h.userData.outline = true; h.renderOrder = 2;
      h.scale.set((sz.x + 0.05) / Math.max(sz.x, 0.01), (sz.y + 0.05) / Math.max(sz.y, 0.01), (sz.z + 0.05) / Math.max(sz.z, 0.01));
      const c = new THREE.Vector3(); o.geometry.boundingBox.getCenter(c); h.position.copy(c).multiply(new THREE.Vector3(1 - h.scale.x, 1 - h.scale.y, 1 - h.scale.z));
      o.add(h); e.outline.push(h);
    }
  }
  if (e.outline) for (const h of e.outline) h.visible = on;
}
function setNpcWeapon(e, id) {
  e.weapon = id; e.parts.hand.clear();
  const m = makeItemMesh(id); m.rotation.x = Math.PI / 2; e.parts.hand.add(m);
}
function serializeEnts(list, F) {
  return (list || ENT.list).filter((e) => !e.leaveWithPlayer).map((e) => ({ kind: e.kind, type: e.type, male: e.male, name: e.name, x: e.x, y: e.dead ? undefined : e.y || undefined, z: e.z, hp: e.hp, maxhp: e.maxhp, dead: e.dead, pose: e.dead ? ragSave(F || G.F, e) : undefined, unit: e.unit, seed: e.seed, hiding: e.hiding, follow: e.follow, stay: e.stay, hostile: e.hostile, mood: e.mood, used: e.used, weapon: e.weapon, ammo: e.ammo, limp: e.limp, look: e.look, tinder: e.tinder || undefined, boss: e.boss, pulp: e.pulp, gone: e.gone, lobby: e.lobby, chaser: e.chaser, lootId: e.lootId, talked: e.talked, recruited: e.recruited }));
}

// ---------------- noise ----------------
function makeNoise(x, z, r, src) {
  G.noises.push({ x, z, r, t: G.time, src });
  if (G.noises.length > 30) G.noises.shift();
}

// ---------------- collision move ----------------
function moveCircle(F, o, dx, dz, rad, feetY, stepH) { // stepH: how high a ledge can simply be walked onto (player only)
  let blockedDoor = null, hit = false;
  const fy = (feetY || 0) + (stepH || 0);
  const step = (ax, az) => {
    o.x += ax; o.z += az;
    queryColliders(F, o.x - rad - 0.1, o.z - rad - 0.1, o.x + rad + 0.1, o.z + rad + 0.1, _tmpCols);
    for (const c of _tmpCols) {
      if (fy >= c.h - 0.05) continue; // above it (jumped onto/over)
      const cx = clamp(o.x, c.x1, c.x2), cz = clamp(o.z, c.z1, c.z2);
      const ddx = o.x - cx, ddz = o.z - cz; const d2 = ddx * ddx + ddz * ddz;
      if (d2 < rad * rad) {
        hit = true; if (c.tag === 'door') blockedDoor = c;
        if (d2 > 1e-8) { const d = Math.sqrt(d2); o.x += ddx / d * (rad - d); o.z += ddz / d * (rad - d); }
        else { // inside: push out along smallest axis
          const l = o.x - c.x1, r = c.x2 - o.x, t = o.z - c.z1, b = c.z2 - o.z; const m = Math.min(l, r, t, b);
          if (m === l) o.x = c.x1 - rad; else if (m === r) o.x = c.x2 + rad; else if (m === t) o.z = c.z1 - rad; else o.z = c.z2 + rad;
        }
      }
    }
  };
  const len = Math.hypot(dx, dz); const n = Math.max(1, Math.ceil(len / 0.15));
  for (let i = 0; i < n; i++) step(dx / n, dz / n);
  shaftKeep(F, o, rad, feetY || 0);
  return { hit, door: blockedDoor };
}
function groundHeight(F, x, z, rad, feetY, stepH) {
  const s = shaftAt(F, x, z); if (s) return stairY(s, x, z, feetY + 1); // storeys are 3.2 m apart, so the nearest tread is never in doubt
  queryColliders(F, x - rad, z - rad, x + rad, z + rad, _tmpCols); let g = 0;
  for (const c of _tmpCols) { if (c.tag === 'wall' || c.tag === 'door' || c.h > 1.25) continue; if (x + rad * 0.6 > c.x1 && x - rad * 0.6 < c.x2 && z + rad * 0.6 > c.z1 && z - rad * 0.6 < c.z2 && feetY + (stepH || 0) >= c.h - 0.06) g = Math.max(g, c.h); }
  return g;
}

// ---------------- getting over things ----------------
const E_STEP = 0.36, CLIMB_H = 1.25; // walked straight onto; hauled themselves onto
// Walk, and notice when it isn't working: first climb whatever low thing is in the way, otherwise sidestep around it.
function entMove(F, e, mx, mz, spd, dt, calm) {
  if (onFlight(F, e.x, e.z)) spd *= 0.85;
  if (e.detT > 0) { e.detT -= dt; const c = Math.cos(1.25), s = Math.sin(1.25) * e.detS; [mx, mz] = [mx * c - mz * s, mx * s + mz * c]; }
  const ox = e.x, oz = e.z, r = moveCircle(F, e, mx * spd * dt, mz * spd * dt, 0.28, e.y || 0, E_STEP);
  if (calm || r.door) { e.stuckT = 0; return r; }
  const got = (e.x - ox) * mx + (e.z - oz) * mz;
  e.stuckT = got < spd * dt * 0.35 ? (e.stuckT || 0) + dt : Math.max(0, (e.stuckT || 0) - dt * 2);
  if (e.stuckT > 0.35) { e.stuckT = 0; if (!tryClimb(F, e, mx, mz)) { e.detT = 0.35 + Math.random() * 0.4; e.detS = e.detS ? -e.detS : Math.random() < 0.5 ? -1 : 1; } }
  return r;
}
function tryClimb(F, e, mx, mz) {
  const y0 = e.y || 0, cols = [];
  for (const d of [0.55, 0.75, 1.0]) {
    const x = e.x + mx * d, z = e.z + mz * d; if (!F.roomAt(x, z) || !losClear(F, e.x, e.z, x, z, true)) return false;
    queryColliders(F, Math.min(e.x, x) - 0.3, Math.min(e.z, z) - 0.3, Math.max(e.x, x) + 0.3, Math.max(e.z, z) + 0.3, cols);
    let peak = 0, bad = false;
    for (const c of cols) {
      const cx = clamp(x, c.x1, c.x2), cz = clamp(z, c.z1, c.z2), near = Math.hypot(x - cx, z - cz) < 0.2, cross = near || segBox(c, e.x, e.z, x - e.x, z - e.z) < 2;
      if (!cross) continue; if (c.tag === 'wall' || c.tag === 'door' || c.h > CLIMB_H) { bad = true; break; } peak = Math.max(peak, c.h);
    }
    if (bad) return false; if (peak <= y0 + E_STEP - 0.05) continue;
    const y1 = groundHeight(F, x, z, 0.28, CLIMB_H, 0.1);
    e.climb = { t: 0, dur: (0.5 + (peak - y0) * 0.6) * (e.kind === 'zombie' ? 1.25 : 0.85), x0: e.x, z0: e.z, y0, x1: x, z1: z, y1, peak: Math.max(peak, y1) };
    e.rot = Math.atan2(mx, mz); e.moving = false; e.atkT = 0; return true;
  }
  return false;
}
function updateClimb(e, dt) {
  const c = e.climb; if (e.stagger > 0 || e.down) { e.climb = null; return; } // knocked off
  c.t += dt / c.dur; const k = Math.min(1, c.t), S = (a, b) => { const u = clamp((k - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
  e.y = lerp(lerp(c.y0, c.peak, S(0, 0.6)), c.y1, S(0.75, 1)); e.x = lerp(c.x0, c.x1, S(0.3, 1)); e.z = lerp(c.z0, c.z1, S(0.3, 1)); e.vy = 0; e.moving = false;
  if (k >= 1) e.climb = null;
}
function entGround(F, e, dt) { // stand on whatever is underfoot, drop off its edge
  const y = e.y || 0, g = groundHeight(F, e.x, e.z, 0.28, y, E_STEP);
  if (y > g && y - g < 0.3 && shaftAt(F, e.x, e.z)) { e.y = g; e.vy = 0; return; } // walking down a flight
  if (y < g) { e.y = Math.min(g, y + dt * 2.5); e.vy = 0; } else if (y > g) { e.vy = (e.vy || 0) - 12 * dt; e.y = Math.max(g, y + e.vy * dt); if (e.y === g) e.vy = 0; } else e.y = y;
}

// ---------------- update ----------------
function updateEntities(F, dt) {
  const P = G.player;
  // flow field toward the player (shared by zombies chasing and companions following)
  G.flowT -= dt;
  if (G.flowT <= 0) { const g = flowGoal(F, P); computeFlow(F, g[0], g[1]); G.flowT = 0.35; }
  for (const e of ENT.list) {
    if (e.dead) { updateDead(F, e, dt); continue; }
    const dp = dist2(e.x, e.z, P.x, P.z);
    e.mesh.visible = dp < 45;
    if (e.tumble) { updateTumble(F, e, dt); continue; }
    if (G.grapple && G.grapple.e === e) continue; // posed below
    if (e.cut) { e.mesh.visible = true; continue; } // in the cut scene (ladder.js)
    if (e.climb) updateClimb(e, dt); else if (e.kind === 'zombie') updateZombie(F, e, dt, dp); else updateNpc(F, e, dt, dp);
    if (!e.climb && (dp < 32 || e.y)) entGround(F, e, dt);
    if (e.moving && dp < 15) { e.stepD = (e.stepD || 0) + (e.spd || 1) * dt; if (e.stepD > (e.kind === 'zombie' ? 0.62 : 1.0)) { e.stepD = 0; Audio.on(e, () => { if (e.kind === 'zombie') Audio.shuffle(e.boss ? 1.8 : 1); else Audio.step(1.6); }, { y: 0.1, low: true, life: 0.5, gain: 1.3, max: 15 }); } }
    if (dp < 20) { // hands stop at walls
      e.probeT = (e.probeT || 0) - dt;
      if (e.probeT <= 0) { e.probeT = 0.08; const fx = Math.sin(e.rot), fz = Math.cos(e.rot); let m = 1; for (const s of [-0.17, 0.17]) m = Math.min(m, roomAhead(F, e.x + fz * s, e.z - fx * s, fx, fz, 0.85)); e.reachTo = clamp((m - 0.32) / 0.45, 0, 1); }
      e.reach = lerp(e.reach === undefined ? e.reachTo : e.reach, e.reachTo, Math.min(1, dt * 14));
    }
    animateHuman(e, dt);
  }
  // separation
  for (let i = 0; i < ENT.list.length; i++) {
    const a = ENT.list[i]; if (a.dead || a.cut) continue;
    for (let j = i + 1; j < ENT.list.length; j++) {
      const b = ENT.list[j]; if (b.dead || b.cut) continue;
      const dx = b.x - a.x, dz = b.z - a.z; const d = dx * dx + dz * dz; if (d < 0.36 && Math.abs((a.y || 0) - (b.y || 0)) > 1.2) continue;
      if (d < 0.36 && d > 1e-6) { const l = Math.sqrt(d); const p = (0.6 - l) * 0.5; a.x -= dx / l * p; a.z -= dz / l * p; b.x += dx / l * p; b.z += dz / l * p; }
    }
  }
  for (const e of ENT.list) { if (e.dead) continue; if (!e.tumble) { if (e._sh && Math.abs(e.y || 0) > 0.9) shaftKeep(F, e, 0.28, e.y, e._sh); e.mesh.position.set(e.x, e.y || 0, e.z); } e._sh = shaftAt(F, e.x, e.z); }
  if (G.grapple) poseGrapple(dt);
  updateProjectiles(F, dt); updateParticles(dt); updateFires(F, dt); updateFireStuff(F, dt);
}

const SNEAK = 0.35; // crouched: they have to be about three times closer to notice you
function humanTargets() {
  const t = [];
  if (G.player.hp > 0 && !G.player.hidden && !(G.ending && G.ending.helo)) t.push(G.player);
  for (const e of ENT.list) if (e.kind === 'npc' && !e.dead && !e.hiding && !e.cut) t.push(e);
  return t;
}

// ---- a crowd fills the width of the hallway instead of queueing. lane: -1 (one wall) .. 1 (the other wall) ----
const LUNGE = { at: 0.914 + 0.56, by: 1.3, stop: 0.72 }; // 3 feet of air between the two bodies (0.28 m radius each); 30% faster; how close they get
function sameSpace(F, a, b) { if (!b) return false; if (a === b) return true; const A = F.rooms[a], B = F.rooms[b]; return !!(A && B && A.hall && B.hall); }
function freeSide(F, x, z, px, pz, room) { // metres you can go sideways before a wall, furniture or another room
  let s = 0.125; for (; s < 2.6; s += 0.125) { const k = Math.floor((z + pz * s) / CELL) * F.cols + Math.floor((x + px * s) / CELL); if (!F.nav[k] || !sameSpace(F, room, F.room[k])) break; }
  return s - 0.125;
}
function spreadDir(F, e, fx, fz, flow, dist) { // fx, fz: the way to go. flow: it came from the path map. dist: metres to the target
  const room = F.roomAt(e.x, e.z), raw = [fx, fz]; if (!room || F.rooms[room].stair) return raw;
  if (flow) { // look a metre ahead: a doorway means one at a time
    let x = e.x, z = e.z; for (let i = 0; i < 4; i++) { const f = flowDir(F, x, z); if (!f) break; x += f[0] * CELL; z += f[1] * CELL; if (!sameSpace(F, room, F.roomAt(x, z))) return raw; }
    const l = Math.hypot(x - e.x, z - e.z); if (l < 0.3) return raw; fx = (x - e.x) / l; fz = (z - e.z) / l;
  }
  const px = -fz, pz = fx, R = freeSide(F, e.x, e.z, px, pz, room), L = freeSide(F, e.x, e.z, -px, -pz, room), W = R + L; if (W < 0.5) return raw; const H = W / 2 + 0.1, mid = (R - L) / 2;
  if (e.lane === undefined) e.lane = e.pref = Math.random() * 2 - 1;
  if (!(e.laneT > G.time)) { // the emptiest strip of floor ahead
    e.laneT = G.time + 0.3 + Math.random() * 0.25; const near = [];
    for (const o of ENT.list) { if (o === e || o.dead || o.kind !== 'zombie') continue; const dx = o.x - e.x, dz = o.z - e.z, a = dx * fx + dz * fz; if (a > -0.35 && a < 1.7 && Math.abs(dx * px + dz * pz) < 3) near.push([dx * px + dz * pz, a]); }
    const room4 = (s) => { let m = 0.85; for (const n of near) m = Math.min(m, Math.hypot(n[0] - s, Math.max(0, n[1] - 0.6) * 0.5)); return m; };
    let best = -1e9, to = e.lane; for (const c of [e.lane, e.pref, -1, -0.5, 0, 0.5, 1]) { const s = c * H + mid, v = room4(s) - Math.abs(c - e.pref) * 0.15 + (c === e.lane ? 0.2 : 0); if (v > best) { best = v; to = c; } }
    e.lane = to; e.jam = near.some((n) => n[1] > 0.15 && n[1] < 0.95 && Math.abs(n[0]) < 0.45);
  }
  const off = e.lane * H + mid, k = clamp(off * 2.2, -0.9, 0.9) * (e.jam ? 1 : clamp((dist - 1.3) / 2, 0, 1)); // the last steps go straight at you, unless somebody is in the way
  return [fx + px * k, fz + pz * k];
}
function updateZombie(F, e, dt, dp) {
  const P = G.player;
  const hot = heloHot(); if (dp > 32 && e.state === 'idle' && !hot) { e.anim += dt; return; } // asleep
  e.think -= dt; e.atkCd -= dt; e.groanT -= dt;
  if (e.groanT <= 0) { e.groanT = 4 + Math.random() * 8; growl(e, 'idle', e.state === 'chase' ? 1.1 : 0.7); }
  if (e.think <= 0) {
    e.think = 0.25 + Math.random() * 0.1;
    let best = null, bd = 1e9;
    for (const t of humanTargets()) {
      const d = dist2(e.x, e.z, t.x, t.z) / (hot ? HOT.notice : 1); if (d > 16) continue;
      const ang = Math.abs(angDiff(e.rot, Math.atan2(t.x - e.x, t.z - e.z)));
      const sneaky = (t === P && P.crouch ? SNEAK : 1) * (t === P ? (G.visible || 1) * (fxOn('mask') ? 0.55 : 1) : 1); // darkness and smoke hide you; a flashlight gives you away
      if (d > 2.5 * sneaky && ang > 1.2 && e.state !== 'chase') continue;
      if (d > 11 * sneaky && e.state !== 'chase') continue;
      if (!canSee(F, e, t) || !losClear(F, e.x, e.z, t.x, t.z)) continue;
      if (d < bd) { bd = d; best = t; }
    }
    if (best) { if (e.state !== 'chase') { e.state = 'chase'; growl(e, 'alert', 1); } e.target = best; e.tx = best.x; e.tz = best.z; e.alertT = 8; e.seeing = true; }
    else {
      e.seeing = false;
      for (const n of G.noises) {
        if (n.t <= (e.lastNoise || -1)) continue;
        if (dist2(e.x, e.z, n.x, n.z) < n.r) { e.lastNoise = n.t; if (e.state !== 'chase' || e.alertT < 3) { e.state = 'investigate'; e.tx = n.x; e.tz = n.z; e.alertT = 10; } }
      }
    }
  }
  if (e.stagger > 0) {
    e.stagger -= dt; moveCircle(F, e, e.kx * dt, e.kz * dt, 0.28, e.y || 0, E_STEP); e.kx *= 0.9; e.kz *= 0.9;
    if (e.down) e.downT += dt;
    if (e.stagger <= 0 && e.down) { e.down = false; e.body.position.y = 0; e.body.rotation.x = 0; }
    e.moving = false; return;
  }
  let mx = 0, mz = 0, spd = 0; const go = hot && e.state !== 'chase' && !e.held ? heloMarch(F, e) : null;
  if (go) { e.state = 'investigate'; e.alertT = 10; e.tx = F.march.g.x; e.tz = F.march.g.z; [mx, mz] = spreadDir(F, e, go[0], go[1], true, 9); spd = chaseSpeed(e); }
  else if (e.state === 'chase') {
    const t = e.target;
    if (!t || (t.dead) || (t === P && P.hp <= 0)) { e.state = 'idle'; return; }
    e.alertT -= dt;
    const d = dist2(e.x, e.z, t.x, t.z);
    if (e.seeing) { e.tx = t.x; e.tz = t.z; }
    if (d < 1.15 && e.atkCd <= 0 && e.atkT <= 0 && sameLevel(e, t) && losClear(F, e.x, e.z, t.x, t.z, true)) { if (t === P && tryGrapple(F, e)) return; e.atkT = 0.55; growl(e, 'attack', 1); /* your cue to move */ }
    if (e.atkT > 0) {
      e.atkT -= dt; e.rot = lerpAngle(e.rot, Math.atan2(t.x - e.x, t.z - e.z), dt * 10);
      if (e.atkT <= 0) {
        e.atkCd = 1.1 * (hot ? HOT.atk : 1);
        if (dist2(e.x, e.z, t.x, t.z) < 1.55 && sameLevel(e, t) && losClear(F, e.x, e.z, t.x, t.z, true)) { const dmg = (e.boss ? 18 : 8) + Math.random() * 6 + (e.burn > 0 ? BURN.touch : 0); if (t === P) damagePlayer(dmg, e); else damageEnt(F, t, dmg, e.x, e.z, 1, false, e); }
      }
      e.moving = false; const ld = dist2(e.x, e.z, t.x, t.z); // still coming at you while it swings
      if (e.atkT > 0 && ld > LUNGE.stop && ld < LUNGE.at && sameLevel(e, t)) { const v = chaseSpeed(e) * LUNGE.by; moveCircle(F, e, (t.x - e.x) / ld * v * dt, (t.z - e.z) / ld * v * dt, 0.28, e.y || 0, E_STEP); e.moving = true; e.spd = v; }
      return;
    }
    const sd = stairDir(F, e, t); let onFlow = false;
    if (sd) { mx = sd[0]; mz = sd[1]; }
    else if (e.seeing && d < 6) { mx = t.x - e.x; mz = t.z - e.z; }
    else if (t === P) { const fd = flowDir(F, e.x, e.z); if (fd) { mx = fd[0]; mz = fd[1]; onFlow = true; } else { mx = e.tx - e.x; mz = e.tz - e.z; } }
    else { mx = e.tx - e.x; mz = e.tz - e.z; }
    if (!sd) { const l = Math.hypot(mx, mz); if (l > 0.01) [mx, mz] = spreadDir(F, e, mx / l, mz / l, onFlow, d); }
    spd = chaseSpeed(e) * clamp(sd ? 1 : Math.hypot(mx, mz), 1, 1.25); /* stepping sideways doesn't cost them ground */ if (d < LUNGE.at && e.seeing && sameLevel(e, t)) { spd *= LUNGE.by; if (d < LUNGE.stop) { e.rot = lerpAngle(e.rot, Math.atan2(t.x - e.x, t.z - e.z), dt * 8); e.moving = false; return; } } // in your face, not inside you
    if (!e.seeing && e.alertT <= 0) e.state = 'investigate';
  } else if (e.state === 'investigate') {
    e.alertT -= dt;
    const d = dist2(e.x, e.z, e.tx, e.tz);
    if (d < 0.8 || e.alertT <= 0) { e.state = 'idle'; }
    else {
      // follow flow if the noise is near the player, else beeline
      if (dist2(e.tx, e.tz, P.x, P.z) < 4) { const sd = stairDir(F, e, P), fd = sd || flowDir(F, e.x, e.z); if (fd) [mx, mz] = sd ? sd : spreadDir(F, e, fd[0], fd[1], true, d); }
      if (!mx && !mz) { mx = e.tx - e.x; mz = e.tz - e.z; }
      spd = e.speed * 0.8;
    }
  } else {
    e.wanderT -= dt;
    if (e.wanderT <= 0) { e.wanderT = 2 + Math.random() * 5; const a = Math.random() * Math.PI * 2; e.wx = Math.sin(a); e.wz = Math.cos(a); if (Math.random() < 0.5) { e.wx = 0; e.wz = 0; } }
    mx = e.wx; mz = e.wz; spd = 0.35;
  }
  const l = Math.hypot(mx, mz);
  if (l > 0.01 && spd > 0) {
    mx /= l; mz /= l;
    e.rot = lerpAngle(e.rot, Math.atan2(mx, mz), dt * 6);
    const ox = e.x, oz = e.z;
    const r = entMove(F, e, mx, mz, spd, dt, e.state === 'idle');
    e.moving = true; e.spd = spd;
    if (r.door && e.state !== 'idle') { // bash closed doors
      const door = F.doors.find((d) => d.col === r.door);
      if (door && !door.open) {
        e.bash += dt; e.moving = false;
        if (e.bash > 0.7 * (hot ? HOT.bash : 1)) { e.bash = 0; door.hp -= door.barr ? 1 / BARR_TOUGH : 1; e.kn = !e.kn; if (e.kn) Audio.door_(door, () => Audio.knock(), { gain: 1.5 }); /* heard on every other blow */ doorShake(door); if (door.hp <= 0) { if (door.barr) breakBarricade(F, door); else breakDoor(F, door); } }
      }
    }
    if (e.state === 'idle' && Math.hypot(e.x - ox, e.z - oz) < spd * dt * 0.3) e.wanderT = 0;
  } else e.moving = false;
}
function chaseSpeed(e) { return e.speed * (e.type === 'student' ? 1.35 : 1) * (e.boss ? 1.2 : 1) * (e.limp ? 0.55 : 1) * (heloHot() ? HOT.speed : 1); }
function lerpAngle(a, b, t) { return a + angDiff(a, b) * clamp(t, 0, 1); }

function updateNpc(F, e, dt, dp) {
  const P = G.player;
  e.think -= dt; e.atkCd -= dt;
  if (e.stagger > 0) { e.stagger -= dt; moveCircle(F, e, e.kx * dt, e.kz * dt, 0.28, e.y || 0, E_STEP); e.kx *= 0.9; e.kz *= 0.9; e.moving = false; return; }
  if (e.script) { npcScript(F, e, dt); return; }
  let mx = 0, mz = 0, spd = 0;
  // find threats
  if (e.think <= 0) {
    e.think = 0.3;
    e.threat = null; let bd = e.hostile ? 8 : 3;
    if (e.follow && !e.hostile) e.threat = allyThreat(F, e); else if (!e.hostile) for (const z of ENT.list) { if (z.kind !== 'zombie' || z.dead) continue; const d = dist2(e.x, e.z, z.x, z.z); if (d < bd && canSee(F, e, z) && losClear(F, e.x, e.z, z.x, z.z)) { bd = d; e.threat = z; } }
    if (e.threat && e.hiding && bd < 2.5 && dist2(e.x, e.z, G.player.x, G.player.z) < 7) e.hiding = false;
  }
  if (e.hostile) {
    const d = dist2(e.x, e.z, P.x, P.z);
    const gun = e.weapon && ITEMS[e.weapon].cat === 'gun' && (e.ammo || 0) > 0;
    if (gun && d < 12 && canSee(F, e, P) && losClear(F, e.x, e.z, P.x, P.z)) {
      e.rot = lerpAngle(e.rot, Math.atan2(P.x - e.x, P.z - e.z), dt * 8);
      if (e.atkCd <= 0) { e.atkCd = 0.9; e.ammo--; Audio.on(e, () => Audio.shot('pistol'), { gain: 1.4, max: 45, gun: true }); muzzleFlashAt(e); makeNoise(e.x, e.z, 25); if (Math.random() < 0.45) damagePlayer(10 + Math.random() * 8, e); }
    } else if (d < 1.3 && sameLevel(e, P) && losClear(F, e.x, e.z, P.x, P.z, true)) {
      e.rot = lerpAngle(e.rot, Math.atan2(P.x - e.x, P.z - e.z), dt * 8);
      if (e.atkCd <= 0) { e.atkCd = 1.0; e.swing = 0.3; damagePlayer(npcMeleeDmg(e) * 0.6, e); }
    } else { const fd = stairDir(F, e, P) || flowDir(F, e.x, e.z); if (fd) { mx = fd[0]; mz = fd[1]; } spd = e.speed; }
  } else if (e.follow) { [mx, mz, spd] = followMove(F, e, dt);
  } else if (e.threat && !e.threat.dead && !e.hiding) {
    const z = e.threat; const d = dist2(e.x, e.z, z.x, z.z);
    const gun = e.weapon && ITEMS[e.weapon].cat === 'gun' && (e.ammo || 0) > 0;
    e.rot = lerpAngle(e.rot, Math.atan2(z.x - e.x, z.z - e.z), dt * 8);
    if (gun && d < 10) {
      if (e.atkCd <= 0) { e.atkCd = 0.85; e.ammo--; Audio.on(e, () => Audio.shot('pistol'), { gain: 1.4, max: 45, gun: true }); muzzleFlashAt(e); makeNoise(e.x, e.z, 25); if (Math.random() < 0.6) damageEnt(F, z, 30, e.x, e.z, 1, Math.random() < 0.2, e, { style: 'pistol', y: 1.2 }); }
    } else if (e.weapon || e.type === 'veteran') {
      const sd = stairDir(F, e, z); if (sd) { mx = sd[0]; mz = sd[1]; spd = e.speed; } else if (d > 1.2) { mx = z.x - e.x; mz = z.z - e.z; spd = e.speed; }
      else if (e.atkCd <= 0 && losClear(F, e.x, e.z, z.x, z.z, true)) { e.atkCd = 0.85; e.swing = 0.3; damageEnt(F, z, npcMeleeDmg(e), e.x, e.z, 1.5, false, e, { style: vmStyle(e.weapon || 'fists'), side: 1 }); Audio.on(e, () => Audio.punch()); }
    } else { mx = e.x - z.x; mz = e.z - z.z; spd = e.speed * 0.8; } // flee
  } else if (dp < 5) {
    e.rot = lerpAngle(e.rot, Math.atan2(P.x - e.x, P.z - e.z), dt * 3);
  }
  const l = Math.hypot(mx, mz);
  if (l > 0.01 && spd > 0) {
    mx /= l; mz /= l; e.rot = lerpAngle(e.rot, Math.atan2(mx, mz), dt * 8);
    const r = entMove(F, e, mx, mz, spd, dt); e.moving = true; e.spd = spd;
    if (r.door) { const door = F.doors.find((d) => d.col === r.door); if (door && !door.open && !door.locked) toggleDoor(F, door, true, true); }
  } else e.moving = false;
}
// ---------------- people who came with you ----------------
// They stay within 9 feet. They don't start fights: only what is already coming at you or them, and never further out than that. If you run, they drop everything and run too.
const LEASH = 2.74;
const armedNow = (e) => !!e.weapon && ITEMS[e.weapon].cat === 'gun' && (e.ammo || 0) > 0;
function allyThreat(F, e) {
  const P = G.player, far = dist2(e.x, e.z, P.x, P.z) > LEASH, gun = armedNow(e); let best = null, bd = 1e9;
  for (const z of ENT.list) {
    if (z.kind !== 'zombie' || z.dead) continue; const d = dist2(e.x, e.z, z.x, z.z), dp = dist2(P.x, P.z, z.x, z.z); if (d >= bd || d > 7) continue;
    if (z.state !== 'chase' && d > 1.1) continue; // has not noticed anybody: leave it
    if (d > 1.3 && (far || (gun ? Math.min(d, dp) > 5.5 : dp > LEASH + 0.9))) continue;
    if (!canSee(F, e, z) || !losClear(F, e.x, e.z, z.x, z.z)) continue; bd = d; best = z;
  } return best;
}
function followMove(F, e, dt) { // returns [x, z, speed]
  const P = G.player, d = Math.hypot(dist2(e.x, e.z, P.x, P.z), Math.abs((e.y || 0) - P.y)), z = e.threat && !e.threat.dead ? e.threat : null, far = d > LEASH, stop = [0, 0, 0];
  if (d > 40) { e.follow = false; e.stay = true; logMsg(e.name + ' lost you.', 'bad'); return stop; }
  if (z) {
    const dz = dist2(e.x, e.z, z.x, z.z), close = dz < 1.35 && sameLevel(e, z);
    if (!far || close) e.rot = lerpAngle(e.rot, Math.atan2(z.x - e.x, z.z - e.z), dt * 8);
    if (armedNow(e) && !far && dz < 7) { if (e.atkCd <= 0) { e.atkCd = 0.95; e.ammo--; Audio.on(e, () => Audio.shot('pistol'), { gain: 1.4, max: 45, gun: true }); muzzleFlashAt(e); makeNoise(e.x, e.z, 25); if (Math.random() < 0.6) damageEnt(F, z, 30, e.x, e.z, 1, Math.random() < 0.2, e, { style: 'pistol', y: 1.2 }); } return stop; }
    if (close && e.atkCd <= 0 && losClear(F, e.x, e.z, z.x, z.z, true)) { e.atkCd = 0.85; e.swing = 0.3; damageEnt(F, z, npcMeleeDmg(e), e.x, e.z, 1.5, false, e, { style: vmStyle(armedNow(e) || (e.weapon && ITEMS[e.weapon].cat === 'gun') ? 'fists' : e.weapon || 'fists'), side: 1 }); Audio.on(e, () => Audio.punch()); }
    if (!far) {
      if (close) return stop; const mx = (z.x - e.x) / dz, mz = (z.z - e.z) / dz, nx = e.x + mx * 0.4, nz = e.z + mz * 0.4; // a step towards it, if that keeps them beside you
      return dist2(nx, nz, P.x, P.z) < LEASH - 0.25 || dist2(nx, nz, P.x, P.z) < dist2(e.x, e.z, P.x, P.z) ? [mx, mz, e.speed] : stop;
    }
  }
  e.coming = d > 2.1 || (e.coming && d > 1.5); const sd = stairDir(F, e, P), v = clamp(1.7 + (d - 1.5) * 4, 1.7, 6.6); // keeps up with a sprint
  if (sd) return [sd[0], sd[1], d > 1.6 ? v : 0];
  if (!e.coming) { e.rot = lerpAngle(e.rot, Math.atan2(P.x - e.x, P.z - e.z), dt * 3); return stop; }
  const fd = d > 1.8 && !losClear(F, e.x, e.z, P.x, P.z, true) || d > 4 ? flowDir(F, e.x, e.z) : null; return fd ? [fd[0], fd[1], v] : [P.x - e.x, P.z - e.z, v];
}
function npcMeleeDmg(e) { const it = e.weapon ? ITEMS[e.weapon] : null; return it && it.cat === 'melee' ? it.dmg * 0.8 : 7; }

// ---------------- knocked down -> on the floor -> getting back up ----------------
const DOWN_FALL = 0.38, DOWN_RISE = 1.35;
// by: hips drop, T: waist bend, th/sh: thigh + knee, ar/el: shoulder + elbow (L/R), hd: head nod
const POSE = {
  stand: { by: 0, T: 0.15, th: 0, sh: 0, ar: -1.3, el: -0.35, hd: 0 },
  lie: { by: -0.8, T: -1.52, th: -1.52, sh: 0.06, ar: -2.7, el: -0.25, hd: 0.25 },
  sit: { by: -0.8, T: 0.3, th: -1.52, sh: 0.06, ar: 0.55, el: -0.15, hd: -0.25 },
  kneel: { by: -0.5, T: 0.85, th: -1.65, sh: 1.75, ar: -0.6, el: -0.5, hd: -0.35 },
};
function knockDown(e, lie) {
  if (e.down && e.downT > DOWN_FALL) e.downT = DOWN_FALL; // already on the floor: stays there longer
  else if (!e.down) { e.down = true; e.downT = 0; }
  e.lieT = lie !== undefined ? lie : 0.7 + Math.random() * 0.7;
  e.stagger = Math.max(e.stagger, DOWN_FALL + e.lieT + DOWN_RISE - e.downT);
}
function downPose(e) {
  const t = e.downT, ease = (x) => x * x * (3 - 2 * x);
  const st = Object.assign({}, POSE.stand); if (e.kind !== 'zombie') { st.T = 0; st.ar = 0; st.el = 0; }
  let a, b, k;
  if (t < DOWN_FALL) { a = st; b = POSE.lie; k = Math.pow(t / DOWN_FALL, 1.6); } // gravity wins
  else if (t < DOWN_FALL + e.lieT) { a = b = POSE.lie; k = 0; }
  else {
    const r = Math.min(1, (t - DOWN_FALL - e.lieT) / DOWN_RISE);
    if (r < 0.3) { a = POSE.lie; b = POSE.sit; k = ease(r / 0.3); }
    else if (r < 0.66) { a = POSE.sit; b = POSE.kneel; k = ease((r - 0.3) / 0.36); }
    else { a = POSE.kneel; b = st; k = ease((r - 0.66) / 0.34); }
  }
  const L = (f) => lerp(a[f], b[f], k), p = e.parts;
  const tw = t > DOWN_FALL && t < DOWN_FALL + e.lieT ? Math.sin(t * 23) * 0.06 : 0; // twitching on the floor
  e.body.position.y = L('by'); e.body.rotation.x = 0; p.torso.rotation.x = L('T') + tw;
  // one leg leads the climb, so it reads as a person, not a hinge
  p.legL.rotation.x = L('th'); p.legR.rotation.x = L('th') * (1 - 0.1 * k) ; p.kneeL.rotation.x = L('sh'); p.kneeR.rotation.x = L('sh') * (b === POSE.kneel ? 0.75 : 1);
  p.armL.rotation.x = L('ar') + tw; p.armR.rotation.x = L('ar') * 0.92; p.elbowL.rotation.x = L('el'); p.elbowR.rotation.x = L('el');
  p.armL.rotation.z = -0.15; p.armR.rotation.z = 0.15; p.head.rotation.x = L('hd'); p.head.rotation.z = 0;
}

function animateHuman(e, dt) {
  const p = e.parts;
  if (e.down) { if (e.blend) resetPose(e); downPose(e); if (e.blend) blendUp(e, dt); e.mesh.rotation.y = e.rot; return; }
  p.torso.rotation.z = 0;
  p.armL.rotation.z = 0; p.armR.rotation.z = 0;
  e.anim += dt * (e.moving ? (e.spd || 1) * 3.2 : 1);
  const rk = e.reach === undefined ? 1 : e.reach; // 1: room to stretch out, 0: nose to the wall
  const sw = e.moving ? Math.sin(e.anim) * 0.6 * lerp(0.45, 1, rk) : 0;
  p.legL.rotation.x = sw; p.legR.rotation.x = e.limp ? -sw * 0.3 + 0.12 : -sw;
  // knees bend on the back-swing of each step
  p.kneeL.rotation.x = e.moving ? Math.max(0, -Math.sin(e.anim + 0.6)) * 0.9 : 0.04; p.kneeR.rotation.x = e.moving ? Math.max(0, Math.sin(e.anim + 0.6)) * 0.9 : 0.04;
  if (e.kind === 'zombie') {
    const lunge = e.atkT > 0 ? (0.55 - e.atkT) * 1.2 : 0;
    p.armL.rotation.x = -1.3 - lunge + Math.sin(e.anim * 0.7) * 0.1; p.armR.rotation.x = -1.4 - lunge + Math.cos(e.anim * 0.6) * 0.1;
    p.elbowL.rotation.x = -0.35 + lunge * 0.3 + Math.sin(e.anim * 0.9) * 0.1; p.elbowR.rotation.x = -0.25 + lunge * 0.3;
    p.head.rotation.z = Math.sin(e.anim * 0.3) * 0.25; p.head.rotation.x = 0; p.torso.rotation.x = (0.15 + lunge * 0.25) * rk;
    if (rk < 1) { p.armL.rotation.x = lerp(-0.25, p.armL.rotation.x, rk); p.armR.rotation.x = lerp(-0.3, p.armR.rotation.x, rk); p.elbowL.rotation.x = lerp(-2.5, p.elbowL.rotation.x, rk); p.elbowR.rotation.x = lerp(-2.4, p.elbowR.rotation.x, rk); } // elbows in, hands up by the shoulders
  } else {
    p.armL.rotation.x = -sw * 0.8; p.elbowL.rotation.x = -0.2 - Math.abs(sw) * 0.3; p.torso.rotation.x = 0;
    const aiming = e.weapon && ITEMS[e.weapon].cat === 'gun' && (e.threat || e.hostile);
    if (e.swing > 0) { e.swing -= dt; const k = 1 - e.swing / 0.3; p.armR.rotation.x = k < 0.35 ? lerp(-0.3, -2.6, k / 0.35) : lerp(-2.6, -0.6, (k - 0.35) / 0.65); p.elbowR.rotation.x = k < 0.35 ? -1.2 : -0.2; p.torso.rotation.x = Math.sin(k * Math.PI) * 0.2; }
    else { p.armR.rotation.x = aiming ? lerp(-0.4, -1.5, rk) : sw * 0.8; p.elbowR.rotation.x = aiming ? lerp(-2.2, 0, rk) : -0.2 - Math.abs(sw) * 0.3; }
    if (aiming && e.swing <= 0) { p.armL.rotation.x = -1.4; p.armL.rotation.z = 0.5; p.elbowL.rotation.x = -0.3; }
    if (e.hiding && !e.follow) { p.armL.rotation.x = -0.5; p.armR.rotation.x = -0.5; p.head.rotation.x = 0.3; } else p.head.rotation.x = 0;
  }
  if (e.climb) { // hands down on it, knee up, haul
    const k = Math.min(1, e.climb.t), s = Math.sin(k * Math.PI), u = Math.sin(Math.min(1, k * 1.6) * Math.PI);
    p.torso.rotation.x = 0.75 * s; p.head.rotation.x = -0.4 * s; p.armL.rotation.x = lerp(p.armL.rotation.x, -1.15, s); p.armR.rotation.x = lerp(p.armR.rotation.x, -1.3, s); p.elbowL.rotation.x = p.elbowR.rotation.x = -0.35 - 0.5 * s;
    p.legL.rotation.x = -1.6 * u; p.kneeL.rotation.x = 1.75 * u; p.legR.rotation.x = 0.25 * s - 0.9 * Math.max(0, k - 0.5) * s; p.kneeR.rotation.x = 1.3 * Math.max(0, Math.sin((k - 0.4) / 0.6 * Math.PI));
  }
  if (e.flinch) applyFlinch(e, dt);
  e.mesh.rotation.y = e.rot;
}

function updateDead(F, e, dt) {
  ragUpdate(F, e, dt);
  if (e.kind === 'npc' && e.reanimate !== undefined) {
    e.reanimate -= dt;
    if (e.reanimate <= 0) {
      logMsg(e.name + ' has turned.', 'bad');
      e.dead = false; F.dyn.remove(e.mesh); ENT.list.splice(ENT.list.indexOf(e), 1);
      removeCorpse(F, e);
      const z = spawnEnt(F, { kind: 'zombie', type: e.type, male: e.male, name: e.name, x: e.x, y: groundHeight(F, e.x, e.z, 0.28, e.ry || 0), z: e.z, seed: e.seed });
      z.state = 'chase'; z.target = G.player; z.alertT = 10; z.rot = e.rot;
      knockDown(z, 0.25); z.downT = DOWN_FALL; z.stagger = z.lieT + DOWN_RISE; // climbs up off the floor
    }
  }
}

// ---------------- damage ----------------
// A companion travelling with you: you can't hurt them and they can't hurt you.
function isAlly(e) { return !!(e && e.kind === 'npc' && !e.dead && e.recruited && !e.hostile); }
function damageEnt(F, e, dmg, fromX, fromZ, knock, head, src, hit) { // hit: how it was struck, for the ragdoll (see ragImpulse)
  if (e.dead || e.cut) return;
  if (isAlly(e) && (src === G.player || src == null)) return;
  e.hp -= dmg;
  const dx = e.x - fromX, dz = e.z - fromZ; const l = Math.hypot(dx, dz) || 1;
  if (knock) { e.kx = dx / l * knock * 2.2; e.kz = dz / l * knock * 2.2; e.stagger = Math.max(e.stagger, 0.12 + knock * 0.08); }
  const ey = shaftAt(F, e.x, e.z) ? e.y || 0 : 0; if (ey && hit && hit.y) hit = Object.assign({}, hit, { y: hit.y - ey });
  const by = ey + (hit && hit.y ? clamp(hit.y, 0.2, 1.7) : head ? 1.62 : 1.15);
  hit = hit || { style: src && src.kind === 'zombie' ? 'bite' : 'body' }; const lost = goreRoll(e, hit, e.hp <= 0);
  bloodBurst(e.x, by, e.z, head ? 26 : 15, dx / l, dz / l); if (Math.random() < 0.7) goreSpray(F, e.x, by, e.z, dx / l, dz / l, 0.35); wound(e, hit.at, hit.style !== 'pistol' && hit.style !== 'shotgun' && hit.style !== 'long');
  if (e.hp <= 0 || head || (knock || 0) >= 2) splatWall(F, e.x, by, e.z, dx / l, dz / l, head || e.hp <= 0 ? 1.5 : 1);
  hitReact(e, dx / l, dz / l, knock || 0, head, hit);
  if (e.kind === 'zombie' && e.state !== 'chase' && src === G.player) { e.state = 'chase'; e.target = G.player; e.alertT = 8; }
  if (e.kind === 'npc' && src === G.player && !e.hostile && e.hp > 0) {
    e.hostile = true; e.follow = false; e.hiding = false;
    logMsg(e.name + ' is now hostile!', 'bad');
  }
  const dead = e.hp <= 0; if (dead) killEnt(F, e, dx / l, dz / l, src, lost.some((q) => q.k === 'head' || q.k === 'jaw') ? Object.assign({}, hit, { mute: true, head: true }) : hit);
  goreHit(F, e, hit, dead, dx / l, dz / l, lost);
}
function killEnt(F, e, dx, dz, src, hit) {
  const flying = e.tumble; e.tumble = null; if (e.blend) { resetPose(e); e.blend = null; } e.flinch = null;
  if (e.kind === 'zombie' && !(hit && (hit.style === 'stamp' || hit.mute))) growl(e, 'die', 0.9);
  e.dead = true; e.down = false; e.stagger = 0; if (!isFinite(dx) || !isFinite(dz)) { dx = 0; dz = 1; }
  hit = hit || { style: src && src.kind === 'zombie' ? 'bite' : 'body' };
  if (flying) ragAgain(e, dx, dz, hit); else ragStart(F, e, dx, dz, hit);
  e.rag.headshot = !!hit.head;
  if (e.kind === 'zombie') {
    if (src === G.player) { G.stats.kills++; }
    if (e.boss) logMsg('The Leasing Agent is dead.', 'good');
  } else {
    logMsg(e.name + ' died.', 'bad');
    if (src && src.kind === 'zombie') e.reanimate = 6;
  }
  addCorpse(F, e);
}
function addCorpse(F, e) {
  const st = F.state;
  if (!e.lootId) {
    e.lootId = 'corpse' + Math.floor(Math.random() * 1e9);
    const rng = new RNG(e.seed || 5);
    const items = genLoot(rng, 'corpse', e.type);
    if (e.type === 'veteran') addStack(items, 'ammo_9mm', rng.int(4, 12));
    if (e.type === 'programmer' && rng.chance(0.3)) addStack(items, 'energy_drink', 1);
    if (e.kind === 'npc' && e.weapon) { if (ITEMS[e.weapon].cat === 'gun') items.push({ id: e.weapon, qty: 1, mag: 0 }); else addStack(items, e.weapon, 1); if (e.ammo > 0) addStack(items, ITEMS[e.weapon].ammo || 'ammo_9mm', e.ammo); }
    if (e.boss) { addStack(items, 'first_aid', 1); addGunLoot(items, 'shotgun', 6); addStack(items, 'ammo_shells', 12); }
    st.containers[e.lootId] = { items, searched: false };
  }
  e.corpse = { type: 'container', id: e.lootId, name: (e.name ? e.name + "'s " : '') + 'Body', cat: 'corpse', ent: e, get x() { return e.x; }, get z() { return e.z; }, get y() { return shaftAt(F, e.x, e.z) ? (e.ry || 0) + 0.15 : Math.max(0.3, e.ry || 0); }, r: 0.6 };
  F.interact.push(e.corpse);
}
function removeCorpse(F, e) { const i = F.interact.indexOf(e.corpse); if (i >= 0) F.interact.splice(i, 1); }

// ---------------- doors ----------------
function toggleDoor(F, d, open, silent) {
  if (d.broken || (d.barr && !d.open)) return;
  d.open = open !== undefined ? open : !d.open;
  Audio.door_(d, () => Audio.door(d.open), { gain: 1.6 });
  saveDoor(F, d);
}
function breakDoor(F, d) {
  d.broken = true; d.open = true; d.locked = false; Audio.door_(d, () => Audio.doorBreak(), { gain: 1.5, max: 40 }); makeNoise(d.cx, d.cz, 14);
  d.pivot.children[0].rotation.z = 0.15; saveDoor(F, d);
}
function doorShake(d) { d.shake = 0.15; }
function updateDoors(F, dt) {
  updatePieces(F, dt); const hr = F.rooms[F.roomAt(G.player.x, G.player.z)], here = hr && hr.unit;
  for (const d of F.doors) {
    if (d.kind === 'elev') { d.ang = lerp(d.ang, d.open ? 1 : 0, Math.min(1, dt * 3.5)); placeElevPanels(d, d.ang); continue; }
    if (d.kind === 'inner') { const q = Math.max(Math.abs(d.cx - G.player.x), Math.abs(d.cz - G.player.z)); if (q < 15 && !d.front) d.front = F.doors.find((o) => o.kind === 'apt' && o.unit === d.unit) || {}; d.pivot.visible = q < 4 || q < 15 && (here === d.unit || d.front.open || d.front.broken || G.player.peep && G.player.peep.d.unit === d.unit); if (!d.pivot.visible && q > 15) continue; } // only where you could see it
    const target = d.open ? Math.PI / 2 * 0.95 : 0;
    d.ang = lerp(d.ang, target, Math.min(1, dt * 8));
    let s = 0; if (d.shake > 0) { d.shake -= dt; s = Math.sin(G.time * 80) * 0.03; }
    d.pivot.rotation.y = (d.ang + s) * d.sign;
  }
}

// ---------------- projectiles ----------------
function throwItem(F, id, ox, oy, oz, dx, dy, dz, power) {
  const m = makeItemMesh(id); m.position.set(ox, oy, oz); F.dyn.add(m);
  ENT.projectiles.push({ id, mesh: m, x: ox, y: oy, z: oz, vx: dx * power, vy: dy * power + 2.0, vz: dz * power, life: 4, spin: Math.random() * 10 });
}
function updateProjectiles(F, dt) {
  for (let i = ENT.projectiles.length - 1; i >= 0; i--) {
    const p = ENT.projectiles[i]; p.life -= dt;
    p.vy -= 12 * dt; const nx = p.x + p.vx * dt, ny = p.y + p.vy * dt, nz = p.z + p.vz * dt;
    let hit = null, hitEnt = null;
    const off = !F.roomAt(nx, nz); // sailed over a railing: it just keeps going down
    const sh = shaftAt(F, nx, nz), gy = sh ? stairY(sh, nx, nz, p.y + 0.1) : 0; if (ny <= gy + 0.05 && !off) hit = 'floor';
    if (off && p.life <= 0) { F.dyn.remove(p.mesh); ENT.projectiles.splice(i, 1); continue; }
    if (!off && !sh && ny >= WALL_H - 0.05) { p.vy = -Math.abs(p.vy) * 0.5; }
    queryColliders(F, nx - 0.1, nz - 0.1, nx + 0.1, nz + 0.1, _tmpCols);
    if (sh && !hit && p.y !== ny) { const c = stairY(sh, nx, nz, p.y, true); if (c !== null && ny > c - 0.3) p.vy = -Math.abs(p.vy) * 0.3; }
    for (const c of _tmpCols) if (!c.thin && nx > c.x1 - 0.05 && nx < c.x2 + 0.05 && nz > c.z1 - 0.05 && nz < c.z2 + 0.05 && ny < c.h) { hit = 'wall'; break; }
    for (const e of ENT.list) { if (e.dead || isAlly(e)) continue; if (dist2(nx, nz, e.x, e.z) < 0.4 && ny < 1.9 + (e.y || 0) && ny > (e.y || 0) - 0.3) { hitEnt = e; break; } }
    p.x = nx; p.y = ny; p.z = nz; p.mesh.position.set(nx, ny, nz); p.mesh.rotation.x += p.spin * dt; p.mesh.rotation.y += p.spin * dt * 0.7;
    if (hit || hitEnt || p.life <= 0) {
      const it = ITEMS[p.id];
      if (hitEnt) damageEnt(F, hitEnt, it.dmg || 5, p.x - p.vx, p.z - p.vz, 1.2, false, G.player, { style: 'thrown', y: p.y });
      makeNoise(p.x, p.z, it.noise || 10, 'throw');
      Audio.at(p.x, p.z, () => { if (it.sound === 'glass') Audio.glass(); else Audio.thud(); }, { y: p.y, gain: 1.4 });
      if (it.fire) startFire(F, p.x, p.z, sh ? gy : 0); landThrown(F, p, it);
      F.dyn.remove(p.mesh); ENT.projectiles.splice(i, 1);
    }
  }
}
function startFire(F, x, z, y = 0) {
  const g = new THREE.Group(); g.position.y = y; F.dyn.add(g);
  for (let i = 0; i < 16; i++) { const a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * 1.3, X = x + Math.sin(a) * d, Z = z + Math.cos(a) * d; if (i && !losClear(F, x, z, X, Z, true)) continue; flame(g, X, 0, Z, 0.45, 0.6 + Math.random() * 0.6); } // fire.js
  const light = G.firePool && G.firePool.find((l) => !l.userData.busy);
  if (light) { light.userData.busy = true; light.position.set(x, y + 1, z); light.intensity = 3; }
  ENT.fires.push({ x, y, z, t: 7, g, light });
  Audio.at(x, z, () => Audio.noise(1.5, 800, 0.5, 0.9, 1.2), { y: 0.3 });
}
function updateFires(F, dt) {
  for (let i = ENT.fires.length - 1; i >= 0; i--) {
    const f = ENT.fires[i]; f.t -= dt;
    f.snd = (f.snd || 0) - dt; if (f.snd <= 0) { f.snd = 0.12 + Math.random() * 0.2; Audio.at(f.x, f.z, () => { Audio.noise(0.3, 600, 0.6, 0.35, 0.28); if (Math.random() < 0.5) Audio.noise(0.05, 2600, 3, 0.5, 0.03, 'bandpass'); }, { y: 0.3, low: true, life: 0.6 }); }
    for (const m of f.g.children) flicker(m, Math.min(1, 0.3 + f.t));
    if (f.light) f.light.intensity = 2 + Math.random() * 1.5;
    for (const e of ENT.list) if (!e.dead && !e.cut && !isAlly(e) && dist2(e.x, e.z, f.x, f.z) < 1.6 && sameLevel(e, f) && losClear(F, f.x, f.z, e.x, e.z, true)) { igniteEnt(e, G.player); e.hp -= 22 * dt; if (e.hp <= 0) killEnt(F, e, 0, 1, G.player, { style: 'burn' }); }
    if (dist2(G.player.x, G.player.z, f.x, f.z) < 1.3 && sameLevel(G.player, f) && losClear(F, f.x, f.z, G.player.x, G.player.z, true)) damagePlayer(14 * dt, null, true);
    if (f.t <= 0) { F.dyn.remove(f.g); if (f.light) { f.light.userData.busy = false; f.light.intensity = 0; } ENT.fires.splice(i, 1); }
  }
}

// ---------------- particles & decals ----------------
let _pGeo = null, _dGeo = null; const _pMats = {};
function particle(x, y, z, vx, vy, vz, color, life, size) {
  if (!_pGeo) _pGeo = new THREE.BoxGeometry(1, 1, 1);
  if (!_pMats[color]) _pMats[color] = new THREE.MeshBasicMaterial({ color });
  const wet = color === 0x8a0a0a || color === 0x5a0505, m = new THREE.Mesh(wet ? _dGeo || (_dGeo = new THREE.IcosahedronGeometry(0.5, 0)) : _pGeo, wet ? _pMats[-color] || (_pMats[-color] = new THREE.MeshBasicMaterial({ color: color === 0x8a0a0a ? 0x6e0606 : 0x400303 })) : _pMats[color]); m.scale.setScalar(size || 0.05); if (wet) m.scale.z *= 2.2; m.position.set(x, y, z);
  const s = shaftAt(G.F, x, z);
  G.F.dyn.add(m); ENT.particles.push({ m, wet, vx, vy, vz, life, fy: s ? stairY(s, x, z, y) + 0.02 : 0.02 });
  if (ENT.particles.length > 420) { const p = ENT.particles.shift(); G.F.dyn.remove(p.m); }
}
function updateParticles(dt) {
  for (let i = ENT.particles.length - 1; i >= 0; i--) {
    const p = ENT.particles[i]; p.life -= dt; p.vy -= 9 * dt;
    p.m.position.x += p.vx * dt; p.m.position.y += p.vy * dt; p.m.position.z += p.vz * dt;
    if (p.wet && p.vy) p.m.lookAt(p.m.position.x + p.vx, p.m.position.y + p.vy, p.m.position.z + p.vz); // drops stretch the way they fly
    if (p.m.position.y < p.fy) { if (p.vy < -1 && p.wet && Math.random() < 0.3 && !shaftAt(G.F, p.m.position.x, p.m.position.z)) { const s = p.m.scale.x * (0.4 + Math.random() * 0.5); bloodDot(G.F, p.m.position.x, 0, p.m.position.z, 0, 1, 0, s, s * (1 + Math.hypot(p.vx, p.vz) * 0.5), Math.atan2(p.vx, p.vz)); } p.m.position.y = p.fy; p.vx *= 0.5; p.vz *= 0.5; p.vy = 0; }
    if (p.life <= 0) { G.F.dyn.remove(p.m); ENT.particles.splice(i, 1); }
  }
}
function bloodBurst(x, y, z, n, dx, dz) { // dx, dz: which way the blow was going
  const d = dx || dz ? 2.6 : 0, w = d ? 2 : 3;
  for (let i = 0; i < n; i++) particle(x, y, z, (Math.random() - 0.5) * w + (dx || 0) * d * Math.random(), Math.random() * 2.5, (Math.random() - 0.5) * w + (dz || 0) * d * Math.random(), Math.random() < 0.5 ? 0x8a0a0a : 0x5a0505, 0.8 + Math.random() * 0.6, 0.03 + Math.random() * 0.05);
}
function gPool(r) { // no two spread the same way
  const a1 = Math.random() * 6.28, a2 = Math.random() * 6.28, a3 = Math.random() * 6.28, s = new THREE.Shape(); for (let i = 0; i < 40; i++) { const a = i / 40 * 6.2832, k = r * (0.84 + 0.13 * Math.sin(a * 2 + a1) + 0.09 * Math.sin(a * 3 + a2) + 0.06 * Math.sin(a * 7 + a3)); if (i) s.lineTo(Math.cos(a) * k, Math.sin(a) * k); else s.moveTo(k, 0); } return new THREE.ShapeGeometry(s);
}
function floorBlood(x, z, s, y) {
  const sh = shaftAt(G.F, x, z), gy = sh ? stairY(sh, x, z, (y || 0) + 0.2) : 0, v = sh ? sh.inv(x, z)[1] : 0;
  const m = new THREE.Mesh(gPool(s * (0.5 + Math.random() * 0.5)), MAT.blood);
  m.rotation.x = -Math.PI / 2; m.position.set(x, gy + 0.015 + Math.random() * 0.003, z); G.F.dyn.add(m); if (sh && v > sh.V1 && v < sh.V2) m.visible = false; // no puddles on a slope
  ENT.decals.push(m); if (ENT.decals.length > 260) G.F.dyn.remove(ENT.decals.shift());
  return m;
}
function bulletHole(x, y, z, nx, ny, nz) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.07), MAT.black);
  m.position.set(x + nx * 0.01, y + ny * 0.01, z + nz * 0.01); m.lookAt(x + nx, y + ny, z + nz); G.F.dyn.add(m);
  ENT.decals.push(m); if (ENT.decals.length > 260) G.F.dyn.remove(ENT.decals.shift());
  for (let i = 0; i < 5; i++) particle(x, y, z, nx * 2 + (Math.random() - 0.5) * 2, ny * 2 + Math.random() * 2, nz * 2 + (Math.random() - 0.5) * 2, 0xbbaa88, 0.4, 0.025);
}
function muzzleFlashAt(e) { particle(e.x + Math.sin(e.rot) * 0.6, 1.3 + (e.y || 0), e.z + Math.cos(e.rot) * 0.6, 0, 0, 0, 0xffdd66, 0.05, 0.15); }

// ---------------- pickups (dropped items) ----------------
function dropPickup(F, item, x, z, y) {
  const s = shaftAt(F, x, z); if (y === undefined) y = s ? stairY(s, x, z, (G.F === F && G.player ? G.player.y : 0) + 0.3) : 0;
  const m = makeItemMesh(item.id); m.position.set(x, y + 0.08, z); m.rotation.y = Math.random() * 6; F.dyn.add(m);
  const pk = { type: 'pickup', item, name: itemLabel(item) + (item.qty > 1 ? ' x' + item.qty : ''), x, z, y: y + 0.1, r: 0.3, mesh: m };
  F.interact.push(pk); F.state.pickups.push(pk);
}

// ---------------- ray hit test vs entities ----------------
// returns {t, head} for ray (o, d normalized) against entity hitboxes, or null
// on the floor or in mid-air: test the body where it actually is, limb by limb
let _downV = null;
const DOWN_HIT = [['head', 0.13, 0.17, true], ['torso', 0.42, 0.21], ['torso', 0.2, 0.2], ['torso', 0, 0.19], ['kneeL', 0.15, 0.13], ['kneeR', 0.15, 0.13], ['kneeL', -0.25, 0.12], ['kneeR', -0.25, 0.12]];
function rayDown(e, ox, oy, oz, dx, dy, dz, maxT) {
  _downV = _downV || new THREE.Vector3(); e.mesh.updateWorldMatrix(true, true); let best = null; const s = e.mesh.scale.y;
  for (const [part, y, rad, head] of DOWN_HIT) {
    e.parts[part].localToWorld(_downV.set(0, y, 0)); const lx = ox - _downV.x, ly = oy - _downV.y, lz = oz - _downV.z, b = lx * dx + ly * dy + lz * dz, q = b * b - (lx * lx + ly * ly + lz * lz - rad * rad * s * s);
    if (q < 0) continue; const t = -b - Math.sqrt(q); if (t > 0 && t < maxT && (!best || t < best.t)) best = { t, head: !!head };
  }
  return best;
}
function rayEnt(e, ox, oy, oz, dx, dy, dz, maxT) {
  if (e.down) return rayDown(e, ox, oy, oz, dx, dy, dz, maxT);
  oy -= e.y || 0; // up on the furniture
  const s = e.mesh.scale.y;
  // head sphere
  const hx = e.x + Math.sin(e.rot) * 0.03, hy = 1.68 * s, hz = e.z + Math.cos(e.rot) * 0.03, hr = 0.17 * s;
  let best = null;
  { const lx = ox - hx, ly = oy - hy, lz = oz - hz; const b = lx * dx + ly * dy + lz * dz; const c = lx * lx + ly * ly + lz * lz - hr * hr; const disc = b * b - c; if (disc >= 0) { const t = -b - Math.sqrt(disc); if (t > 0 && t < maxT) best = { t, head: true }; } }
  // body cylinder (xz)
  const r = (0.27 + 0.05 * (e.fat || 0)) * s; const lx = ox - e.x, lz = oz - e.z;
  const a = dx * dx + dz * dz; const b = 2 * (lx * dx + lz * dz); const c = lx * lx + lz * lz - r * r; const disc = b * b - 4 * a * c;
  if (disc >= 0 && a > 1e-8) {
    const t = (-b - Math.sqrt(disc)) / (2 * a);
    const y = oy + dy * t; const top = 1.52 * s;
    if (t > 0 && t < maxT && y >= 0 && y <= top && (!best || t < best.t)) best = { t, head: false };
  }
  return best;
}
// ray vs world colliders (3D AABBs) -> {t, nx, ny, nz}
function rayWorld(F, ox, oy, oz, dx, dy, dz, maxT) {
  let best = { t: maxT, nx: 0, ny: 0, nz: 0, none: true };
  const s0 = shaftAt(F, ox, oz); if (s0) { const h = stairRay(s0, ox, oy, oz, dx, dy, dz, maxT); if (!h) return best; if (!h.exit) return Object.assign(h, { col: h.ny ? undefined : { tag: 'wall' } }); }
  // floor / ceiling
  if (dy < 0) { const t = -oy / dy; if (t > 0 && t < best.t) best = { t, nx: 0, ny: 1, nz: 0 }; }
  if (dy > 0) { const t = (WALL_H - oy) / dy; if (t > 0 && t < best.t) best = { t, nx: 0, ny: -1, nz: 0 }; }
  const ex = ox + dx * best.t, ez = oz + dz * best.t;
  queryColliders(F, Math.min(ox, ex) - 0.1, Math.min(oz, ez) - 0.1, Math.max(ox, ex) + 0.1, Math.max(oz, ez) + 0.1, _tmpCols);
  for (const c of _tmpCols) {
    if (c.thin) continue;
    let tmin = 0, tmax = best.t, nx = 0, ny = 0, nz = 0, ok = true;
    const ax = [[ox, dx, c.x1, c.x2, 'x'], [oy, dy, 0, c.h, 'y'], [oz, dz, c.z1, c.z2, 'z']];
    for (const [o, d, lo, hi, axn] of ax) {
      if (Math.abs(d) < 1e-9) { if (o < lo || o > hi) { ok = false; break; } continue; }
      let t1 = (lo - o) / d, t2 = (hi - o) / d, sgn = -1; if (t1 > t2) { const tt = t1; t1 = t2; t2 = tt; sgn = 1; }
      if (t1 > tmin) { tmin = t1; nx = axn === 'x' ? sgn : 0; ny = axn === 'y' ? sgn : 0; nz = axn === 'z' ? sgn : 0; }
      if (t2 < tmax) tmax = t2; if (tmin > tmax) { ok = false; break; }
    }
    if (ok && tmin > 0 && tmin < best.t) best = { t: tmin, nx, ny, nz, col: c };
  }
  return best;
}
