'use strict';
// ============================================================
//  LEVEL: floor layouts (from the reference floor plans), building
//  population plan, apartment templates, furniture, geometry, nav.
//  World units are meters. x = east, z = south (plan "down").
// ============================================================
const CELL = 0.25, WALL_H = 2.8, WT = 0.07, TOP_FLOOR = 15;
// Every stop in the building, bottom to top. The mezzanine really is "1.5 FLOOR" on the sign by the elevators,
// and only Stairwell A (and the elevators) go there: Stairwell B runs straight from 2 to 1.
const MZ = 1.5, FLOORS = [1, MZ]; for (let i = 2; i <= TOP_FLOOR; i++) FLOORS.push(i);
function flLabel(f) { return f === MZ ? 'MZ' : String(f); }
function flTitle(f) { return f === MZ ? 'MEZZANINE' : f === 1 ? 'GROUND FLOOR' : 'FLOOR ' + f; }
function flName(f) { return f === MZ ? 'the Mezzanine' : f === 1 ? 'the Ground Floor' : 'Floor ' + f; }
function flY(f) { return f <= 1 ? 0 : f === MZ ? 4.2 : 7.4 + (f - 2) * 3.2; } // height above the street
function flNext(f, dir, k) { let i = FLOORS.indexOf(f) + dir; if (k === 'SE' && FLOORS[i] === MZ) i += dir; return FLOORS[i]; }
const HALL_WALL = 0x94a29c, HALL_CONC = 0x9e9a92, LOBBY_GREY = 0xaaaca9, ELEV_GREEN = 0x1f4a34, ELEV_SALMON = 0xe0806e;
// Balconies, floors 5-15, by vertical stack (typical-floor unit number). Plan axes: x=0 is SW 4th Ave, z=55.5 is SW Harrison,
// x=17 / the courtyard side looks toward Mount Hood, the north side (z small) and the east edge face the pedestrian trail.
//   Mount Hood: 01, 29      4th Ave: 03, 05, 08 (recessed into the facade)      Harrison: 09, 12, 13      Pedestrian trail: 17, 21
const BAL_STACKS = {
  '01': { rect: [17, 0.25, 18.5, 2.6], door: [17, 0.5, 17, 2.4], faces: 'Mount Hood' },
  '29': { rect: [15.5, 19, 17, 24.5], door: [15.5, 20.8, 15.5, 22.7], faces: 'Mount Hood' },
  '03': { rect: [0, 11, 1.5, 14], door: [1.5, 11.55, 1.5, 13.45], recessed: true, faces: '4th Ave' },
  '05': { rect: [0, 26.5, 1.5, 29.5], door: [1.5, 27.05, 1.5, 28.95], recessed: true, faces: '4th Ave' },
  '08': { rect: [0, 49, 1.5, 54.5], door: [1.5, 50.5, 1.5, 52.5], recessed: true, faces: '4th Ave' },
  '09': { rect: [8, 55.5, 16, 57], door: [11.05, 55.5, 12.95, 55.5], faces: 'Harrison' },
  '12': { rect: [28, 55.5, 36, 57], door: [31.05, 55.5, 32.95, 55.5], faces: 'Harrison' },
  '13': { rect: [38, 55.5, 46, 57], door: [41.05, 55.5, 42.95, 55.5], faces: 'Harrison' },
  '17': { rect: [50.75, 35.25, 58.75, 36.75], door: [51.05, 36.75, 52.95, 36.75], faces: 'the pedestrian trail' },
  '21': { rect: [30.75, 35.5, 34.25, 37], door: [31.55, 37, 33.45, 37], faces: 'the pedestrian trail' },
};
// floor 15 renumbers the inner row (old 18-29 -> 13-24); the 13 and 17 stacks are the lounge and the deck up there
const F15_STACK = { '01': '01', '03': '03', '05': '05', '08': '08', '09': '09', '12': '12', '16': '21', '24': '29' };
function balconyStack(f, n) { if (f < 5 || f > TOP_FLOOR) return null; return f === TOP_FLOOR ? (F15_STACK[n] || null) : (BAL_STACKS[n] ? n : null); }
function balconyFor(f, n) { const k = balconyStack(f, n); return k ? BAL_STACKS[k] : null; }

// ---------- Floors 3-15 (matches floor 13 plan) ----------
const LAYOUT_TYP = {
  W: 59, D: 57, // 57 leaves room for the x08 balconies off the Harrison face
  halls: [[7, 5, 9, 47.5], [9, 5, 17, 17], [7, 45.5, 53.5, 47.5], [50.5, 43.75, 53.5, 45.5]],
  stairs: { NW: { rect: [13, 5, 17, 8.75], side: 'W', at: 7 }, SE: { rect: [46.5, 37, 50.5, 45.5], side: 'S', at: 48.5 } },
  alarms: [[9, 33, -1], [40, 47.5, -1]],
  trash: [7, 15.5],
  units: [
    ['01', [8.75, 0, 17, 5], 'S', 10.75], ['02', [0, 0, 7, 7.5], 'E', 6], ['03', [0, 7.5, 7, 17.5], 'E'], ['04', [0, 17.5, 7, 23], 'E'],
    ['05', [0, 23, 7, 33], 'E'], ['06', [0, 33, 7, 38], 'E'], ['07', [0, 38, 7, 42.5], 'E'], ['08', [0, 42.5, 7, 55.5], 'E', 44.5],
    ['09', [7, 47.5, 17, 55.5], 'N'], ['10', [17, 47.5, 22, 55.5], 'N'], ['11', [22, 47.5, 27, 55.5], 'N'], ['12', [27, 47.5, 37, 55.5], 'N'],
    ['13', [37, 47.5, 47, 55.5], 'N'], ['14', [47, 47.5, 52, 55.5], 'N', 49.5], ['15', [52, 47.5, 59, 55.5], 'N', 53], ['16', [53.5, 43.75, 59, 47.5], 'W', 45.75],
    ['17', [50.5, 36.75, 59, 43.75], 'S', 52], ['18', [42.75, 37, 46.5, 45.5], 'S'], ['19', [38.75, 37, 42.75, 45.5], 'S'], ['20', [34.5, 37, 38.75, 45.5], 'S'],
    ['21', [30.5, 37, 34.5, 45.5], 'S'], ['22', [26.5, 37, 30.5, 45.5], 'S'], ['23', [22.5, 37, 26.5, 45.5], 'S'], ['24', [18.5, 37, 22.5, 45.5], 'S'],
    ['25', [9, 39, 18.5, 45.5], 'S'], ['26', [9, 35, 15.5, 39], 'W'], ['27', [9, 31, 15.5, 35], 'W'], ['28', [9, 26.5, 15.5, 31], 'W'], ['29', [9, 17, 15.5, 26.5], 'W'],
  ],
};
// ---------- Floor 2 (ring corridor, 48 units) ----------
const LAYOUT_F2 = {
  W: 59, D: 55.5,
  halls: [[7, 5, 9, 47.5], [9, 5, 17, 17], [7, 45.5, 50, 47.5], [48, 10, 50, 47.5], [17, 10, 50, 12]],
  stairs: { NW: { rect: [13, 5, 17, 8.75], side: 'W', at: 7 }, SE: { rect: [44, 38, 48, 45.5], side: 'S', at: 46 } },
  alarms: [[9, 33, -1], [50, 20, -1]],
  trash: [7, 16],
  units: [
    ['01', [8.75, 0, 17, 5], 'S', 10.75], ['02', [0, 0, 7, 7.5], 'E', 6], ['03', [0, 7.5, 7, 12.5], 'E'], ['04', [0, 12.5, 7, 18], 'E'],
    ['05', [0, 18, 7, 25], 'E'], ['06', [0, 25, 7, 31], 'E'], ['07', [0, 31, 7, 36], 'E'], ['08', [0, 36, 7, 41], 'E'], ['09', [0, 41, 7, 55.5], 'E', 43.5],
    ['10', [7, 47.5, 15, 55.5], 'N'], ['11', [15, 47.5, 20, 55.5], 'N'], ['12', [20, 47.5, 24, 55.5], 'N'], ['13', [24, 47.5, 29, 55.5], 'N'],
    ['14', [29, 47.5, 35, 55.5], 'N'], ['15', [35, 47.5, 41, 55.5], 'N'], ['16', [41, 47.5, 45, 55.5], 'N'], ['17', [45, 47.5, 52, 55.5], 'N', 47],
    ['18', [50, 38, 59, 47.5], 'W', 43], ['19', [40.5, 38, 44, 45.5], 'S'], ['20', [37, 38, 40.5, 45.5], 'S'], ['21', [33.5, 38, 37, 45.5], 'S'],
    ['22', [30, 38, 33.5, 45.5], 'S'], ['23', [26.5, 38, 30, 45.5], 'S'], ['24', [22.5, 38, 26.5, 45.5], 'S'], ['25', [18.5, 38, 22.5, 45.5], 'S'],
    ['26', [9, 38.5, 18.5, 45.5], 'S'], ['27', [9, 34.5, 15.5, 38.5], 'W'], ['28', [9, 30.5, 15.5, 34.5], 'W'], ['29', [9, 26.5, 15.5, 30.5], 'W'],
    ['30', [9, 17, 15.5, 26.5], 'W'], ['31', [17, 0, 23, 10], 'S'], ['32', [23, 0, 29, 10], 'S'], ['33', [29, 0, 35, 10], 'S'],
    ['34', [35, 0, 41, 10], 'S'], ['35', [41, 0, 46, 10], 'S'], ['36', [46, 0, 50, 10], 'S', 48.5], ['37', [50, 0, 59, 14], 'W', 12],
    ['38', [50, 14, 59, 20], 'W'], ['39', [50, 20, 59, 26], 'W'], ['40', [50, 26, 59, 32], 'W'], ['41', [50, 32, 59, 38], 'W'],
    ['42', [40, 31, 48, 38], 'E'], ['43', [40, 25, 48, 31], 'E'], ['44', [40, 19, 48, 25], 'E'], ['45', [40, 12, 48, 19], 'E'],
    ['46', [31, 12, 38, 19], 'N'], ['47', [24, 12, 31, 19], 'N'], ['48', [18.5, 12, 24, 19], 'N'],
  ],
};
// ---------- Floor 15 (typical, but the SE corner is the clubhouse + rooftop hot-tub deck) ----------
const LAYOUT_F15 = Object.assign({}, LAYOUT_TYP, {
  units: (() => { const u = LAYOUT_TYP.units.filter((x) => +x[0] <= 12); let n = 13; for (const x of LAYOUT_TYP.units) if (+x[0] >= 18) u.push([String(n++), x[1], x[2], x[3]]); return u; })(),
  rooms: [
    { key: 'restroom', label: 'RESTROOMS', rect: [37, 47.5, 40, 55.5], side: 'N', at: 38.5, wall: 0xe8e8e8, floor: 0xd8d8d8, kind: 'tile' },
    { key: 'clubhouse', label: 'CLUBHOUSE', rect: [40, 47.5, 47, 55.5], side: 'N', at: 43.5, wall: 0xd8c8a8, floor: 0x7a5a3a, kind: 'wood', glassy: true },
  ],
  deck: [[47, 47.5, 59, 55.5], [53.5, 36.75, 59, 47.5], [50.5, 36.75, 53.5, 43.75]],
  deckLabel: 'ROOFTOP DECK',
  deckOpen: [[53.5, 45.0, 53.5, 46.5, true], [47, 50.5, 47, 52.0, false]], // hall <-> deck, clubhouse <-> deck
});
// ---------- Floor 4 (the amenity deck level: resident lounge, restrooms, and the deck with the hot tub + bocce over the podium) ----------
const LAYOUT_F4 = Object.assign({}, LAYOUT_TYP, {
  units: (() => {
    const T = {}; for (const x of LAYOUT_TYP.units) T[x[0]] = x;
    const u = [['01', [0, 11.25, 7, 17.5], 'E'], ['02', T['04'][1], 'E'], ['03', T['05'][1], 'E'], ['04', T['06'][1], 'E'], ['05', T['07'][1], 'E'], ['06', T['08'][1], 'E', 44.5]];
    let n = 7; for (let k = 9; k <= 25; k++) { const x = T[(k < 10 ? '0' : '') + k]; u.push([(n < 10 ? '0' : '') + n++, x[1], x[2], x[3]]); }
    u.push(['24', T['26'][1], 'W'], ['25', T['27'][1], 'W'], ['26', [9, 23.5, 15.5, 31], 'W']);
    return u;
  })(),
  rooms: [
    { key: 'lounge', label: 'RESIDENT LOUNGE', rect: [0, 0, 7, 11.25], more: [[7, 0, 8.75, 5], [8.75, 0, 17, 5]], side: 'E', at: 8.4, wall: 0xd8ccb4, floor: 0x6a5038, kind: 'wood', glassy: true },
    { key: 'restroom', label: 'RESTROOMS', rect: [9, 17, 15.5, 23.5], side: 'W', at: 20.2, wall: 0xe8e8e8, floor: 0xd8d8d8, kind: 'tile' },
  ],
  deck: [[17, 0, 56, 18.5]],
  deckLabel: 'AMENITY DECK',
  // glass doors: elevator lobby -> deck, lounge -> deck
  deckOpen: [[17, 9.55, 17, 11.45, true], [17, 1.6, 17, 3.4, false]],
});
function layoutFor(f) { return f === 1 ? LAYOUT_F1 : f === MZ ? LAYOUT_MZ : f === 2 ? LAYOUT_F2 : f === 4 ? LAYOUT_F4 : f === TOP_FLOOR ? LAYOUT_F15 : LAYOUT_TYP; }
function aptId(f, n) { return (f < 10 ? '0' : '') + f + n; }
function unitsOf(f) { if (f < 2) return []; return layoutFor(f).units.map((u) => ({ id: aptId(f, u[0]), rect: u[1], side: u[2], at: u[3], balcony: balconyFor(f, u[0]) })); }

// local (u along door wall, v depth) <-> world
function mkMap(rect, side) {
  const [x1, z1, x2, z2] = rect;
  switch (side) {
    case 'N': return { W: x2 - x1, D: z2 - z1, f: (u, v) => [x1 + u, z1 + v], du: (at) => at - x1 };
    case 'S': return { W: x2 - x1, D: z2 - z1, f: (u, v) => [x2 - u, z2 - v], du: (at) => x2 - at };
    case 'W': return { W: z2 - z1, D: x2 - x1, f: (u, v) => [x1 + v, z2 - u], du: (at) => z2 - at };
    case 'E': return { W: z2 - z1, D: x2 - x1, f: (u, v) => [x2 - v, z1 + u], du: (at) => at - z1 };
  }
}
function unitGeom(u) {
  const m = mkMap(u.rect, u.side);
  const area = m.W * m.D;
  let large = area >= 45;
  let du = u.at !== undefined ? m.du(u.at) : (large ? m.W / 2 : Math.min(0.9, m.W / 2));
  du = Math.round(clamp(du, 0.7, m.W - 0.7) * 4) / 4;
  let sides = [];
  if (large) {
    const Mw = clamp(m.W * 0.34, 2.4, 3.6);
    const L = du - Mw / 2, Rr = du + Mw / 2;
    if (L >= 2.3) sides.push({ u1: 0, u2: L, left: true });
    if (m.W - Rr >= 2.3) sides.push({ u1: Rr, u2: m.W, left: false });
    if (!sides.length) large = false;
  }
  return { m, W: m.W, D: m.D, du, large, sides, beds: large ? sides.length : 1, area };
}

// ============================================================
//  BUILDING POPULATION PLAN (whole tower, decided at game start)
// ============================================================
function generateBuilding(seed) {
  const rng = new RNG(seed);
  const B = { seed, homePct: rng.range(0.6, 0.85), units: {}, list: [] };
  for (let f = 2; f <= TOP_FLOOR; f++) {
    for (const u of unitsOf(f)) {
      const geo = unitGeom(u);
      const p = { id: u.id, floor: f, large: geo.large, beds: geo.beds, tenant: null, occ: [], extra: [], guns: [], locked: false, doorOpen: false, looted: false };
      if (u.id === '1313') { p.tenant = 'player'; B.units[u.id] = p; continue; }
      if (u.id === '1311') { p.tenant = 'egirl'; p.occ = []; p.special = 'egirl_home'; B.units[u.id] = p; B.list.push(p); continue; }
      let t = rng.weighted(TENANT_WEIGHTS);
      for (let k = 0; k < 8 && t === 'bugman' && geo.large; k++) t = rng.weighted(TENANT_WEIGHTS); // bugmen only in small units
      if (t === 'bugman' && geo.large) t = 'normie';
      p.tenant = t;
      let n = 1;
      if (t === 'foreigner') n = 3 * geo.beds;
      else if (t === 'student' || t === 'doctor') n = rng.int(1, 2);
      else if (t === 'normie') n = rng.int(1, geo.large ? 3 : 2);
      for (let i = 0; i < n; i++) {
        const male = rng.chance(TENANTS[t].male);
        const home = rng.chance(B.homePct);
        const status = !home ? 'away' : rng.chance(0.9) ? 'zombie' : 'npc';
        p.occ.push({ type: t, male, name: makeName(rng, t, male), status });
      }
      // student & normie: guaranteed kitchen melee
      if (t === 'student') p.extra.push({ id: rng.pick(['scissors', 'frying_pan', 'kitchen_knife']), qty: 1, where: 'kitchen' });
      if (t === 'normie') p.extra.push({ id: rng.pick(['kitchen_knife', 'frying_pan', 'rolling_pin', 'meat_tenderizer', 'cleaver']), qty: 1, where: 'kitchen' });
      if (t === 'programmer' && rng.chance(0.7)) p.extra.push({ id: rng.pick(['katana', 'machete', 'katana', 'larp_sword']), qty: 1, where: 'special' });
      p.locked = rng.chance(0.45);
      const anyZ = p.occ.some((o) => o.status === 'zombie');
      p.doorOpen = anyZ && rng.chance(0.22);
      if (p.doorOpen) p.locked = false;
      // survivors with the place to themselves mostly shove something heavy against the door
      p.barr = p.occ.some((o) => o.status === 'npc') && !anyZ && hashStr('barr' + seed + u.id) % 100 < 85;
      if (p.barr) { p.locked = true; p.doorOpen = false; }
      B.units[u.id] = p; B.list.push(p);
    }
  }
  // ---------------- guns ----------------
  const all = B.list;
  const nGun = Math.max(1, Math.round(all.length * 0.05));
  const gunApts = [];
  for (const p of all) if (p.tenant === 'veteran') gunApts.push(p); // veterans always armed
  const pool = rng.shuffle(all.filter((p) => !gunApts.includes(p) && ['programmer', 'doctor', 'normie', 'student'].includes(p.tenant)));
  const wt = { programmer: 5, doctor: 4, normie: 1, student: 0.3 };
  while (gunApts.length < nGun && pool.length) {
    let tot = 0; for (const p of pool) tot += wt[p.tenant];
    let r = rng.next() * tot, idx = 0;
    for (; idx < pool.length; idx++) { r -= wt[pool[idx].tenant]; if (r <= 0) break; }
    gunApts.push(pool.splice(Math.min(idx, pool.length - 1), 1)[0]);
  }
  const addGun = (p, id, ammo) => { p.guns.push(id); if (ammo) p.extra.push({ id: ITEMS[id].ammo, qty: ammo, where: 'special' }); p.extra.push({ id, qty: 1, where: 'special', mag: ITEMS[id].mag }); };
  for (const p of gunApts) {
    if (p.tenant === 'veteran') addGun(p, 'handgun', 45 + rng.int(6, 20)); // sidearm + 3 full mags + extra
    else if (rng.chance(0.3)) addGun(p, 'shotgun', rng.int(6, 14));
    else addGun(p, 'handgun', rng.int(8, 22));
  }
  // rifles: 2% of gun apartments (at least one in the tower). Every rifle apartment has a handgun.
  const nRifle = Math.max(1, Math.round(gunApts.length * 0.02));
  const rifleApts = rng.shuffle(gunApts.slice()).sort((a, b) => (b.tenant === 'veteran') - (a.tenant === 'veteran')).slice(0, nRifle);
  for (const p of rifleApts) { addGun(p, 'rifle', rng.int(30, 60)); if (!p.guns.includes('handgun')) addGun(p, 'handgun', 15); }
  // arsenals: 1% of apartments have 3+ guns and 500 rounds per gun type
  const nArs = Math.max(1, Math.round(all.length * 0.01));
  const arsPool = rng.shuffle(gunApts.filter((p) => !rifleApts.includes(p) && p.floor >= 3));
  arsPool.sort((a, b) => (['veteran', 'programmer'].includes(b.tenant) ? 1 : 0) - (['veteran', 'programmer'].includes(a.tenant) ? 1 : 0));
  for (const p of arsPool.slice(0, nArs)) {
    p.arsenal = true;
    if (!p.guns.includes('handgun')) addGun(p, 'handgun', 0);
    if (!p.guns.includes('shotgun')) addGun(p, 'shotgun', 0);
    addGun(p, 'handgun', 0); // a spare
    const types = new Set(p.guns.map((g) => ITEMS[g].ammo));
    p.extra = p.extra.filter((e) => ITEMS[e.id].cat !== 'ammo');
    for (const a of types) p.extra.push({ id: a, qty: 500, where: 'special' });
  }
  // hikers: 15% of the normie apartments. They look like any other, but there is camping gear and a flare gun in the closet
  { const l = B.list.filter((p) => p.tenant === 'normie' && !p.special), h = (p) => hashStr('hiker' + seed + p.id) % 1000; l.sort((p, q) => h(p) - h(q)); B.hikers = l.slice(0, Math.max(1, Math.round(l.length * 0.15))); for (const p of B.hikers) p.hiker = true; }
  // computers: 60% of the two-bedroom apartments. Programmers and streamers always have one, so they come first
  { const l = B.list.filter((p) => p.beds === 2), h = (p) => (['programmer', 'egirl'].includes(p.tenant) ? 0 : 1000) + hashStr('desk' + seed + p.id) % 1000; l.sort((p, q) => h(p) - h(q)); for (const p of l.slice(0, Math.round(l.length * 0.6))) p.desk = true; }
  B.gunApts = gunApts;
  return B;
}

function findGunHint(self) { // self: whoever is telling you; nobody reports their own apartment
  const B = G.building; if (!B) return null;
  const cands = B.gunApts.filter((p) => !p.looted && p.floor <= G.floor && p.occ.length && !(self && p.id === self.unit)).sort((a, b) => (G.floor - a.floor) - (G.floor - b.floor));
  const p = cands[0]; if (!p) return null;
  p.hinted = true;
  const what = p.arsenal ? 'several guns and a lot of ammunition' : p.guns.includes('rifle') ? 'a rifle' : p.guns.includes('shotgun') ? 'a shotgun' : 'a handgun';
  return { apt: p.id, who: p.occ[0].name, what };
}

function findFlareHint(self) { // the nearest home with camping gear you have not been through yet
  const l = ((G.building || {}).hikers || []).filter((p) => !p.flareSeen && p.occ.length && !(self && p.id === self.unit)).sort((a, b) => Math.abs(a.floor - G.floor) - Math.abs(b.floor - G.floor) || a.floor - b.floor);
  return l[0] ? { apt: l[0].id, who: l[0].occ[0].name } : null;
}

// ============================================================
//  FLOOR BUILD
// ============================================================
function buildFloor(fnum) { const it = floorSteps(fnum); for (;;) { const r = it.next(); if (r.done) return r.value; } }
// the same work in small slices (each yield is a chance to draw a frame), so the next floor can be built while you walk
function* floorSteps(fnum) {
  const L = layoutFor(fnum);
  const st = getFloorState(fnum);
  const rng = new RNG(G.building.seed * 31 + fnum * 977);
  const F = {
    num: fnum, L, W: L.W, D: L.D, cols: Math.round(L.W / CELL), rows: Math.round(L.D / CELL),
    rooms: [{ key: 'void' }], roomIdx: { void: 0 }, openings: [], doors: [], colliders: [], interact: [], lights: [],
    unitSpots: {}, stairs: {}, group: new THREE.Group(), dyn: new THREE.Group(), signs: [], state: st, rng,
  };
  F.room = new Int16Array(F.cols * F.rows);
  const pb = new PropBuilder(), gb = new MeshBuilder(), db = new MeshBuilder();
  F.pb = pb; F.gb = gb; F.db = db; F.lb = new MeshBuilder(); F.eb = new MeshBuilder(); // lamps on mains power, lamps on batteries
  F.mood = moodOf(fnum); F.signMats = [];

  // ---- paint helpers ----
  F.roomId = (key, meta) => {
    if (F.roomIdx[key] === undefined) { F.roomIdx[key] = F.rooms.length; F.rooms.push(Object.assign({ key }, meta || {})); }
    return F.roomIdx[key];
  };
  F.paint = (r, key, meta) => {
    const id = F.roomId(key, meta);
    const i1 = Math.round(Math.min(r[0], r[2]) / CELL), i2 = Math.round(Math.max(r[0], r[2]) / CELL);
    const j1 = Math.round(Math.min(r[1], r[3]) / CELL), j2 = Math.round(Math.max(r[1], r[3]) / CELL);
    for (let j = Math.max(0, j1); j < Math.min(F.rows, j2); j++) for (let i = Math.max(0, i1); i < Math.min(F.cols, i2); i++) F.room[j * F.cols + i] = id;
  };
  F.roomAt = (x, z) => { const i = Math.floor(x / CELL), j = Math.floor(z / CELL); if (i < 0 || j < 0 || i >= F.cols || j >= F.rows) return 0; return F.room[j * F.cols + i]; };
  F.opening = (x1, z1, x2, z2, door) => { F.openings.push({ x1: Math.min(x1, x2), z1: Math.min(z1, z2), x2: Math.max(x1, x2), z2: Math.max(z1, z2), door }); };
  F.collider = (x1, z1, x2, z2, h, tag) => { const c = { x1: Math.min(x1, x2), z1: Math.min(z1, z2), x2: Math.max(x1, x2), z2: Math.max(z1, z2), h: h || WALL_H, tag }; F.colliders.push(c); return c; };

  // ---- halls ----
  // sage-grey walls, black ceiling, grey pinstriped carpet (see Reference/Real)
  const HALL = Object.assign({ wall: HALL_WALL, floor: 0x9b948a, kind: 'hallcarpet', hall: true, ceil: 0x1d2025 }, L.hall);
  for (const r of L.halls) F.paint(r, 'hall', HALL);
  // ---- stairs ----
  for (const k in L.stairs) {
    const s = L.stairs[k]; F.paint(s.rect, 'stair' + k, { wall: 0xa8a8a0, floor: 0x707070, kind: 'concrete', stair: k });
    const m = mkMap(s.rect, s.side); const du = m.du(s.at);
    const a = m.f(du - 0.55, 0), b = m.f(du + 0.55, 0);
    const d = { kind: 'stair', x1: a[0], z1: a[1], x2: b[0], z2: b[1], key: 'stair' + k + fnum, label: 'STAIRWELL ' + (k === 'NW' ? 'A' : 'B') };
    F.opening(a[0], a[1], b[0], b[1], d);
    F.stairs[k] = { k, rect: s.rect, map: m, du };
  }
  // ---- special rooms ----
  for (const o of (L.opens || [])) F.openings.push({ x1: o[0], z1: o[1], x2: o[2], z2: o[3], door: null, wide: true }); // wide openings, no doors
  for (const rm of (L.rooms || [])) {
    for (const r of [rm.rect].concat(rm.more || [])) F.paint(r, rm.key, { wall: rm.wall, floor: rm.floor, kind: rm.kind, label: rm.label, glassy: rm.glassy, tall: rm.tall, ceil: rm.ceil, wins: rm.wins, pane: rm.pane });
    if (rm.at === undefined) continue; // open to the hall
    const m = mkMap(rm.rect, rm.side); const du = m.du(rm.at);
    if (rm.double) { // a pair of leaves meeting in the middle
      for (const s of [-1, 1]) { const a = m.f(du + (s < 0 ? -1 : 0), 0), b = m.f(du + (s < 0 ? 0 : 1), 0); const lo = [Math.min(a[0], b[0]), Math.min(a[1], b[1])], c = m.f(du, 0); F.opening(a[0], a[1], b[0], b[1], { kind: 'room', x1: a[0], z1: a[1], x2: b[0], z2: b[1], key: rm.key + (s < 0 ? 'A' : 'B'), label: rm.label, flip: Math.hypot(lo[0] - c[0], lo[1] - c[1]) < 0.01, dark: true }); }
      continue;
    }
    const w = rm.key === 'loading' ? 0.9 : 0.55;
    const a = m.f(du - w, 0), b = m.f(du + w, 0);
    F.opening(a[0], a[1], b[0], b[1], rm.key === 'loading' ? null : { kind: 'room', x1: a[0], z1: a[1], x2: b[0], z2: b[1], key: rm.key, label: rm.label, dark: fnum < 2 });
  }
  // ---- rooftop deck (floor 15) ----
  if (L.deck) {
    for (const r of L.deck) F.paint(r, 'deck', { wall: 0x8c9298, floor: 0xa89a88, kind: 'concrete', outdoor: true, label: L.deckLabel });
    const lab = L.deckLabel.charAt(0) + L.deckLabel.slice(1).toLowerCase().replace(/ (.)/g, (m, c) => ' ' + c.toUpperCase());
    for (const [x1, z1, x2, z2, door] of L.deckOpen) F.opening(x1, z1, x2, z2, door ? { kind: 'room', x1, z1, x2, z2, key: 'deck', label: lab } : null);
  }
  // ---- apartments ----
  // mark every footprint first, so furnishing one apartment already knows which of its walls are shared
  // (otherwise a not-yet-painted neighbor looks like the outside, with windows). The real painting below has the final say.
  for (const u of unitsOf(fnum)) F.paint(u.rect, 'pre:' + u.id, { pre: true });
  ELEV_CARS.forEach((c, i) => F.paint(c.rect, 'elev' + i, { wall: 0x2a221e, floor: 0xe0b48c, kind: 'penny', elev: i, ceil: 0x2a2624 }));
  for (const u of unitsOf(fnum)) { yield* buildUnit(F, u, rng); yield; }
  // ---- elevator cars (same shafts on every floor) ----
  paintElevators(F);
  // the lobby window next to the elevators (floors 5+): Mount Hood + I-5 over the Willamette
  F.hallWins = fnum === 4 ? [{ axis: 'x', c: 17, a1: 8.95, a2: 9.45, sill: 0, head: WALL_H - 0.02 }, { axis: 'x', c: 17, a1: 11.5, a2: 11.85, sill: 0, head: WALL_H - 0.02 }] : fnum >= 5 ? [{ axis: 'x', c: 17, a1: 8.95, a2: 11.85, sill: 0, head: WALL_H - 0.02, transom: 0.9 }] : []; // floor-to-ceiling, 3 panes wide
  yield; if (fnum === 1) yield* furnishGround(F, rng); yield;
  if (fnum === MZ) furnishMezz(F, rng);
  if (fnum === TOP_FLOOR) furnishTop(F, rng);
  if (fnum === 4) furnishDeck4(F, rng);
  // ---- stairs content ----
  for (const k in L.stairs) buildStair(F, k); yield;
  hallDecor(F, rng);
  elevDecor(F);
  moodFixtures(F); yield;

  // ---- walls, floors, ceilings, windows from grid ----
  yield* buildShell(F); yield;
  // finalize meshes
  const add = (m) => { if (m) F.group.add(m); };
  for (const k in pb.s) { add(pb.s[k].build(MAT[k])); yield; } add(gb.build(MAT.glow)); add(F.lb.build(MAT.lamp)); add(F.eb.build(MAT.beacon)); add(db.build(MAT.decal));
  // doors
  for (const o of F.openings) if (o.door) makeDoor(F, o); ghostDoors(F); yield;
  if (F.after) F.after(F);
  // spatial hash + nav
  restorePieces(F);
  buildHash(F); yield;
  npcBarricades(F);
  buildNav(F); yield;
  yield* bakeFloorLight(F);
  return F;
}

// ---------------- floor state persistence ----------------
function getFloorState(f) {
  G.floorStates = G.floorStates || {};
  if (!G.floorStates[f]) G.floorStates[f] = { visited: false, containers: {}, doors: {}, ents: null, pickups: [], decals: [] };
  return G.floorStates[f];
}

// ============================================================
//  APARTMENT
// ============================================================
// bathroom and bedroom doors: hollow, half as strong as a front door. Some left open, a few locked
function innerDoor(c, kind, i, u, v) {
  const key = 'in' + c.u.id + kind + i, h = hashStr(key + (G.building ? G.building.seed : 0)) % 100, mine = c.plan.tenant === 'player';
  return { kind: 'inner', key, label: kind === 'bath' ? 'Bathroom' : 'Bedroom', unit: c.u.id, inward: c.m.f(u, v), startOpen: mine ? kind === 'bed' : h < 40, locked: !mine && h > 90 };
}
function* buildUnit(F, u, rng) {
  const plan = G.building.units[u.id] || { tenant: 'vacant', occ: [], extra: [] };
  const g = unitGeom(u); const m = g.m; const W = g.W, D = g.D, du = g.du;
  const tenant = plan.tenant === 'player' ? 'veteran' : (plan.tenant || 'normie');
  const T = TENANTS[tenant];
  const key = 'u' + u.id;
  const wall = plan.tenant === 'player' ? 0xc8c0a8 : T.wall;
  const meta = { wall, floor: T.floor, kind: 'wood', unit: u.id, tenant };
  const bathMeta = { wall: tenant === 'foreigner' ? 0xb8b088 : 0xe8e8e8, floor: 0xd8d8d8, kind: 'tile', unit: u.id, bath: true };
  const bedMeta = Object.assign({}, meta, { kind: 'carpet', floor: tenant === 'foreigner' ? 0x7a6a50 : tenant === 'egirl' ? 0xd8a8c8 : tenant === 'doctor' ? 0xd8d0c0 : 0xa09888 });
  const ctx = {
    F, u, plan, tenant, rng, W, D, du, m, key, placed: [], reserved: [], zones: [], spotsZ: [], spotsN: [],
    toW(r) { const a = m.f(r[0], r[1]), b = m.f(r[2], r[3]); return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])]; },
    paintL(r, k, mt) { F.paint(this.toW(r), k, mt); },
    openL(u1, v1, u2, v2, door) { const a = m.f(u1, v1), b = m.f(u2, v2); F.opening(a[0], a[1], b[0], b[1], door); this.lopen.push([u1, v1, u2, v2]); },
    lrooms: [[0, 0, W, D]], lopen: [[du - 0.5, 0, du + 0.5, 0]],
  };
  ctx.paintL([0, 0, W, D], key, meta);
  // front door
  const fa = m.f(du - 0.5, 0), fb = m.f(du + 0.5, 0);
  F.opening(fa[0], fa[1], fb[0], fb[1], { kind: 'apt', x1: fa[0], z1: fa[1], x2: fb[0], z2: fb[1], key: 'apt' + u.id, label: u.id, locked: plan.locked, startOpen: plan.doorOpen, unit: u.id, inward: m.f(du, 1) });
  ctx.reserved.push([du - 0.75, 0, du + 0.75, 1.4]);
  // which side of the door the plaque goes on: next to a corner, one side may already be the neighbor's wall
  const inHall = (uu) => { const q = m.f(uu, -0.4); return F.L.halls.some((h) => q[0] > h[0] && q[0] < h[2] && q[1] > h[1] && q[1] < h[3]); };
  const sd = inHall(du + 0.7) && inHall(du + 1.02) || !inHall(du - 1.02) ? 1 : -1;
  // the pale strip with black trim beside every door
  { const S = (u1, u2, v, y2, col) => { const a = m.f(u1, -WT), b = m.f(u2, -WT - v); F.pb.box(Math.min(a[0], b[0]), 0.11, Math.min(a[1], b[1]), Math.max(a[0], b[0]), y2, Math.max(a[1], b[1]), col); };
    if (sd > 0 && du + 1.2 < W) { S(du + 0.62, du + 1.1, 0.004, WALL_H - 0.01, 0xd6d4d2); S(du + 1.1, du + 1.14, 0.014, WALL_H - 0.01, 0x18191b); } }
  // number plaque in hallway
  const pl = m.f(du + 0.85 * sd, -0.08); const pn = m.f(du + 0.85 * sd, -1);
  F.signs.push({ text: u.id, x: pl[0], z: pl[1], y: 1.55, w: 0.32, h: 0.16, face: [pn[0] - pl[0], pn[1] - pl[1]], bg: '#141414', fg: '#e6e6e6' });

  if (g.large) {
    const bd = clamp(D * 0.33, 2.0, 2.8);
    let mainL = 0, mainR = W;
    g.sides.forEach((s, i) => {
      if (s.left) mainL = s.u2; else mainR = s.u1;
      const bathR = [s.u1, 0, s.u2, bd], bedR = [s.u1, bd, s.u2, D];
      ctx.paintL(bathR, key + ':bath' + i, bathMeta); ctx.lrooms.push(bathR);
      ctx.paintL(bedR, key + ':bed' + i, bedMeta); ctx.lrooms.push(bedR);
      const cu = (s.u1 + s.u2) / 2;
      ctx.openL(cu - 0.42, bd, cu + 0.42, bd, innerDoor(ctx, 'bath', i, cu, bd - 0.6)); ctx.reserved.push([cu - 0.7, bd - 0.8, cu + 0.7, bd + 0.8]);
      const lu = s.left ? s.u2 : s.u1;
      ctx.openL(lu, bd + 0.35, lu, bd + 1.2, innerDoor(ctx, 'bed', i, s.left ? lu - 0.6 : lu + 0.6, bd + 0.8)); ctx.reserved.push([lu - 0.8, bd + 0.1, lu + 0.8, bd + 1.45]);
      ctx.zones.push({ kind: 'bath', r: bathR }, { kind: 'bed', r: bedR, i });
    });
    const kd = Math.min(D * 0.42, 3.2);
    ctx.zones.push({ kind: 'kitchen', r: [mainL, 0, mainR, kd] }, { kind: 'living', r: [mainL, kd, mainR, D] });
    if (g.sides.length === 1) { // spare width becomes living space
      ctx.zones.find((z) => z.kind === 'living').r = [mainL, kd, mainR, D];
    }
  } else {
    // small "Urban Long" studio (The Ruby)
    const right = du < W / 2;
    const bw = Math.min(2.0, W * 0.45), bd = Math.min(2.3, D * 0.3);
    const mir = (r) => right ? r : [W - r[2], r[1], W - r[0], r[3]];
    const bathR = mir([W - bw, 0, W, bd]);
    ctx.paintL(bathR, key + ':bath0', bathMeta); ctx.lrooms.push(bathR);
    const ou = right ? W - bw : bw; const ov = Math.min(bd * 0.3, bd - 1.0);
    ctx.openL(ou, ov, ou, ov + 0.8, innerDoor(ctx, 'bath', 0, right ? ou + 0.6 : ou - 0.6, ov + 0.4)); ctx.reserved.push([ou - 0.8, ov - 0.2, ou + 0.8, ov + 1.0]);
    const midV = bd + (D - bd) * 0.45;
    ctx.zones.push({ kind: 'bath', r: bathR });
    ctx.zones.push({ kind: 'kitchen', r: mir([W * 0.5, bd, W, midV]) });
    ctx.zones.push({ kind: 'bed', r: mir([0, bd, W * 0.5, midV]), i: 0 });
    ctx.zones.push({ kind: 'living', r: [0, midV, W, D] });
    ctx.reserved.push([0, 0, W, 0.9]);
  }
  if (u.balcony) { // keep furniture off the balcony door (and out of a recessed balcony)
    const o = m.f(0, 0), a = m.f(1, 0), b = m.f(0, 1);
    const loc = (x, z) => [(x - o[0]) * (a[0] - o[0]) + (z - o[1]) * (a[1] - o[1]), (x - o[0]) * (b[0] - o[0]) + (z - o[1]) * (b[1] - o[1])];
    const lr = (r) => { const p = loc(r[0], r[1]), q = loc(r[2], r[3]); return [Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[0], q[0]), Math.max(p[1], q[1])]; };
    const bd = u.balcony.door; const d = lr([bd[0] - 0.9, bd[1] - 0.9, bd[2] + 0.9, bd[3] + 0.9]);
    ctx.reserved.push(d);
    const lb = lr(u.balcony.rect); if (u.balcony.recessed) { ctx.reserved.push(lb); ctx.lrooms.push(lb); }
    const p1 = loc(bd[0], bd[1]), p2 = loc(bd[2], bd[3]); ctx.lopen.push([p1[0], p1[1], p2[0], p2[1]]);
    // a point just inside the apartment from the balcony door: it must stay reachable
    const mu = (p1[0] + p2[0]) / 2, mv = (p1[1] + p2[1]) / 2, vert = Math.abs(p1[0] - p2[0]) < 0.01;
    for (const sg of [1, -1]) { const tu = mu + (vert ? sg * 0.45 : 0), tv = mv + (vert ? 0 : sg * 0.45); if (tu > 0 && tu < W && tv > 0 && tv < D && !(tu > lb[0] && tu < lb[2] && tv > lb[1] && tv < lb[3])) { ctx.walkTargets = [[tu, tv]]; break; } }
  }
  if (u.balcony) { paintBalcony(F, u); const bd = u.balcony.door; F.opening(bd[0], bd[1], bd[2], bd[3], null); } // before furnishing, so that wall is seen as it will be built
  ctx.walk = makeWalk(ctx);
  yield; decorStart(ctx); yield* furnishUnit(ctx); yield; yield* decorate(ctx); yield;
  if (u.balcony) buildBalcony(F, u, rng);
  // ceiling lights in the kitchen and bathrooms (some tenants never replaced the bulb)
  const lr = new RNG(hashStr('lamp' + u.id));
  for (const z of ctx.zones) if (z.kind === 'kitchen' || z.kind === 'bath') {
    const p = m.f((z.r[0] + z.r[2]) / 2, (z.r[1] + z.r[3]) / 2), on = plan.tenant === 'player' || lr.chance(0.75), s = z.kind === 'bath' ? 0.13 : 0.2;
    F.pb.box(p[0] - s - 0.02, WALL_H - 0.03, p[1] - s - 0.02, p[0] + s + 0.02, WALL_H - 0.002, p[1] + s + 0.02, 0x8a8e92, 0.5, false); F.lb.box(p[0] - s, WALL_H - 0.06, p[1] - s, p[0] + s, WALL_H - 0.03, p[1] + s, on ? 0xfff0d8 : 0x6a6660, 0.5, false);
    if (on) F.lights.push({ x: p[0], z: p[1], y: WALL_H - 0.25, color: 0xffe2bc, intensity: z.kind === 'bath' ? 0.45 : 0.75 });
  }
  // spawn spots
  F.unitSpots[u.id] = { z: ctx.spotsZ, n: ctx.spotsN, ctx: null, plan, rect: u.rect, door: m.f(du, 0.8) };
}

// ---------- balconies (x17, x08 on floors 4-15) ----------
function paintBalcony(F, u) { F.paint(u.balcony.rect, 'bal' + u.id, { wall: 0x8c9298, floor: 0x9c9890, kind: 'concrete', outdoor: true, balcony: u.id, label: 'Balcony' }); }
function buildBalcony(F, u, rng) {
  const B = u.balcony, r = B.rect, [x1, z1, x2, z2] = B.door; // (painted and opened in buildUnit, before furnishing)
  // sliding glass door: one fixed pane, one slid open
  const horiz = Math.abs(z1 - z2) < 0.01, len = horiz ? x2 - x1 : z2 - z1, h = len * 0.42; // the open side is the wider one
  const frame = (a, b, y1, y2) => horiz ? F.pb.box(x1 + a, y1, z1 - 0.05, x1 + b, y2, z1 + 0.05, 0x2a2c2e) : F.pb.box(x1 - 0.05, y1, z1 + a, x1 + 0.05, y2, z1 + b, 0x2a2c2e);
  F.extras = F.extras || [];
  F.extras.push({ kind: 'slider', horiz, x: x1, z: z1, a: 0, b: h }); // the glass itself goes in the transparent pass (buildShell)
  frame(0, 0.05, 0, 2.15); frame(h - 0.03, h + 0.03, 0, 2.15); frame(len - 0.05, len, 0, 2.15); frame(0, len, 2.1, 2.15); frame(0, len, 0, 0.03);
  if (horiz) F.collider(x1, z1 - 0.05, x1 + h, z1 + 0.05, WALL_H, 'wall'); else F.collider(x1 - 0.05, z1, x1 + 0.05, z1 + h, WALL_H, 'wall');
  // furniture lives at the far end from the door, against the railing, so you can always step out:
  // a sad plant, sometimes a cooler, and on the bigger balconies two chairs and a little table
  const c = { F, rng, toW: (q) => q };
  const W = r[2] - r[0], D = r[3] - r[1], long = W > D, Lg = long ? W : D, Sh = long ? D : W;
  const at = (t, s) => long ? [lerp(r[0], r[2], t), lerp(r[1], r[3], s)] : [lerp(r[0], r[2], s), lerp(r[1], r[3], t)];
  const a0 = long ? r[0] : r[1], tD = ((long ? (x1 + x2) / 2 : (z1 + z2) / 2) - a0) / Lg;
  const railS = horiz ? (Math.abs(r[1] - z1) < 0.01 ? r[3] : r[1]) : (Math.abs(r[0] - x1) < 0.01 ? r[2] : r[0]);
  const sgn = railS === (long ? r[1] : r[0]) ? 1 : -1;
  const P = (m, sm) => { const A = tD < 0.5 ? a0 + Lg - m : a0 + m, Bc = railS + sgn * sm; return long ? [A, Bc] : [Bc, A]; };
  const sq = ([x, z], h) => [x - h, z - h, x + h, z + h];
  { const p = P(0.35, 0.35); const b = sq(p, 0.2); F.collider(b[0], b[1], b[2], b[3], 0.4, 'furn'); const s = shapeAt(F, p[0], p[1]); s.loft([[0, 0, 0, 0.13, 0.13], [0.34, 0, 0, 0.19, 0.19], [0.34, 0, 0, 0.205, 0.205], [0.4, 0, 0, 0.21, 0.21], [0.4, 0, 0, 0.18, 0.18], [0.36, 0, 0, 0.18, 0.18], [0.36, 0, 0, 0, 0]], 0x9a5c38, 'prop', 22); s.leaves(0, 0, 0.36, 15, rng.chance(0.5) ? 0.45 : 0.85); }
  if (Lg >= 4.5) {
    for (const m of [1.05, 1.95]) { const p = P(m, 0.33); const b = sq(p, 0.25); F.collider(b[0], b[1], b[2], b[3], 0.47, 'furn'); if (long) patioChair(F, p[0], p[1], -sgn, 0); else patioChair(F, p[0], p[1], 0, sgn); }
    const p = P(1.5, 0.3); const b = sq(p, 0.2); F.collider(b[0], b[1], b[2], b[3], 0.6, 'furn'); roundTop(F, p[0], p[1], 0.6, 0.2, 0x7a5a3e, 0x2a2c30);
  }
  if (rng.chance(0.35)) {
    const [x, z] = P(0.45, Sh - 0.3), hl = 0.35, hs = 0.21;
    if (long) F.collider(x - hl, z - hs, x + hl, z + hs, 0.42, 'furn'); else F.collider(x - hs, z - hl, x + hs, z + hl, 0.42, 'furn'); coolerBox(F, x, z, long);
    F.interact.push({ type: 'container', id: 'bal' + u.id, name: 'Balcony Cooler', cat: 'cooler', x, z, y: 0.42, r: 0.45 });
  }
  const [lx, lz] = at(0.5, 0.5); F.lights.push({ x: lx, z: lz, y: 2.4, color: 0xfff4e0, intensity: 1.1, sun: true });
}

// ---------- walkability guard: furniture may not cut a player (r 0.3) off from any part of the unit ----------
// may stand away from walls (coffee tables, floor clutter); everything else backs onto a wall
const FREESTAND = new Set(['table', 'rug', 'clothes', 'pizza', 'trash', 'mic', 'chair']);
// tall things never go against an outside wall, where the windows are
const TALL = new Set(['fridge', 'wardrobe', 'shelf', 'funko', 'gunsafe', 'counter', 'tv']);
// a chair pulled up to the front of a desk, facing it
// a piece (w along, d deep) set out in front of another placed piece, sharing its back edge (so it faces the same way)
function frontOf(c, dk, w, d, gap, flat) {
  const r = dk.r, e = dk.e, vert = e === 'u0' || e === 'u1', sg = e === 'u0' || e === 'v0' ? 1 : -1;
  const cu = vert ? (r[1] + r[3]) / 2 : (r[0] + r[2]) / 2, front = sg > 0 ? (vert ? r[2] : r[3]) : (vert ? r[0] : r[1]);
  const n1 = sg > 0 ? front + gap : front - gap - d, q = vert ? [n1, cu - w / 2, n1 + d, cu + w / 2] : [cu - w / 2, n1, cu + w / 2, n1 + d];
  const z = c.curZone; if (z && (q[0] < z[0] - 0.01 || q[1] < z[1] - 0.01 || q[2] > z[2] + 0.01 || q[3] > z[3] + 0.01)) return null;
  if (flat) { c.flats = c.flats || []; if (c.flats.some((p) => rOverlap(q, p))) return null; c.flats.push(q); return { r: q, e }; } // rugs lie under things
  for (const p of c.placed) if (p !== r && rOverlap(q, p, 0.02)) return null;
  for (const p of c.reserved) if (rOverlap(q, p)) return null;
  if (c.walk && !c.nonBlock && !c.walk.ok(q)) return null;
  c.placed.push(q); return { r: q, e };
}
const NONBLOCK = new Set(['rug', 'mattress', 'pizza', 'clothes', 'art', 'poster', 'flag', 'chair', 'swordrack']);
function makeWalk(ctx) {
  // player radius 0.3 plus a margin, so every gap the guard accepts is comfortably walkable
  const S = 0.1, PR = 0.38, WR = PR + WT, W = ctx.W, D = ctx.D, nu = Math.ceil(W / S), nv = Math.ceil(D / S), N = nu * nv;
  const wall = new Uint8Array(N), furn = new Uint16Array(N), seen = new Uint8Array(N), q = new Int32Array(N);
  const nearOpen = (u, v) => { for (const o of ctx.lopen) { const vert = Math.abs(o[0] - o[2]) < 0.01; const a1 = Math.min(vert ? o[1] : o[0], vert ? o[3] : o[2]), a2 = Math.max(vert ? o[1] : o[0], vert ? o[3] : o[2]); const along = vert ? v : u, off = vert ? Math.abs(u - o[0]) : Math.abs(v - o[1]); if (off < WR + 0.05 && along > a1 + 0.2 && along < a2 - 0.2) return true; } return false; };
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const u = (i + 0.5) * S, v = (j + 0.5) * S; let b = false;
    for (const R of ctx.lrooms) {
      const inU = u > R[0] - WR && u < R[2] + WR, inV = v > R[1] - WR && v < R[3] + WR;
      if ((inV && (Math.abs(u - R[0]) < WR || Math.abs(u - R[2]) < WR)) || (inU && (Math.abs(v - R[1]) < WR || Math.abs(v - R[3]) < WR))) { b = true; break; }
    }
    if (b && nearOpen(u, v)) b = false;
    wall[j * nu + i] = b ? 1 : 0;
  }
  const stamp = (r, d) => {
    const i1 = Math.max(0, Math.floor((r[0] - PR) / S)), i2 = Math.min(nu - 1, Math.floor((r[2] + PR) / S)), j1 = Math.max(0, Math.floor((r[1] - PR) / S)), j2 = Math.min(nv - 1, Math.floor((r[3] + PR) / S));
    for (let j = j1; j <= j2; j++) for (let i = i1; i <= i2; i++) { const u = (i + 0.5) * S, v = (j + 0.5) * S; const du = Math.max(r[0] - u, 0, u - r[2]), dv = Math.max(r[1] - v, 0, v - r[3]); if (du * du + dv * dv < PR * PR) furn[j * nu + i] += d; }
  };
  const cell = (u, v) => clamp(Math.floor(v / S), 0, nv - 1) * nu + clamp(Math.floor(u / S), 0, nu - 1);
  const free = (k) => !wall[k] && !furn[k];
  let startK = -1, best = 1e9; // nearest open spot just inside the front door (a bathroom wall can clip the doorway)
  for (let v = 0.35; v <= 1.4; v += S) for (let u = ctx.du - 0.8; u <= ctx.du + 0.8; u += S) { if (u < 0 || u > W) continue; const k = cell(u, v), d2 = (u - ctx.du) ** 2 + (v - 0.55) ** 2; if (!wall[k] && d2 < best) { best = d2; startK = k; } }
  if (startK < 0) return null;
  const check = () => {
    seen.fill(0); if (!free(startK)) return false;
    let h = 0, t = 0; q[t++] = startK; seen[startK] = 1;
    while (h < t) { const k = q[h++], i = k % nu; for (const kk of [i > 0 ? k - 1 : -1, i < nu - 1 ? k + 1 : -1, k - nu, k + nu]) if (kk >= 0 && kk < N && !seen[kk] && free(kk)) { seen[kk] = 1; q[t++] = kk; } }
    // no floor area bigger than ~half a square meter may be cut off (a tiny pocket behind a nightstand is fine)
    for (let k0 = 0; k0 < N; k0++) {
      if (seen[k0] || !free(k0)) continue;
      let h2 = 0, t2 = 0; q[t2++] = k0; seen[k0] = 2;
      while (h2 < t2) { const k = q[h2++], i = k % nu; for (const kk of [i > 0 ? k - 1 : -1, i < nu - 1 ? k + 1 : -1, k - nu, k + nu]) if (kk >= 0 && kk < N && !seen[kk] && free(kk)) { seen[kk] = 2; q[t2++] = kk; } }
      if (t2 > 40) return false;
    }
    for (const [tu, tv] of (ctx.walkTargets || [])) { let hit = false; for (let dv = -0.3; dv <= 0.3 && !hit; dv += S) for (let du = -0.3; du <= 0.3 && !hit; du += S) { const k = cell(tu + du, tv + dv); if (seen[k] === 1) hit = true; } if (!hit) return false; }
    return true;
  };
  if (!check()) return null; // odd geometry: don't constrain this unit
  return { ok(r) { stamp(r, 1); if (check()) return true; stamp(r, -1); return false; } };
}

// ---------- placement ----------
function rOverlap(a, b, m = 0) { return a[0] < b[2] + m && a[2] > b[0] - m && a[1] < b[3] + m && a[3] > b[1] - m; }
function placeItem(ctx, zone, w, d, pref) {
  const z = zone.r;
  const edges = pref ? (Array.isArray(pref) ? pref : [pref]) : ['u0', 'u1', 'v0', 'v1'];
  for (let t = 0; t < 70; t++) {
    const e = ctx.rng.pick(edges); let r;
    if (e === 'v0' || e === 'v1') {
      const len = z[2] - z[0] - w; if (len < 0 || z[3] - z[1] < d) continue;
      const u1 = z[0] + ctx.rng.next() * len;
      r = e === 'v0' ? [u1, z[1], u1 + w, z[1] + d] : [u1, z[3] - d, u1 + w, z[3]];
    } else {
      const len = z[3] - z[1] - w; if (len < 0 || z[2] - z[0] < d) continue;
      const v1 = z[1] + ctx.rng.next() * len;
      r = e === 'u0' ? [z[0], v1, z[0] + d, v1 + w] : [z[2] - d, v1, z[2], v1 + w];
    }
    if (!ctx.freeStand) { r = backToWall(ctx, r, e, ctx.tall); if (!r) continue; } // its back must be against a real wall
    if (ctx.roomLock) { let inRoom = true; for (const [a, b] of [[r[0], r[1]], [r[2], r[1]], [r[0], r[3]], [r[2], r[3]]]) { const q = ctx.m.f(a + (a === r[0] ? 0.05 : -0.05), b + (b === r[1] ? 0.05 : -0.05)); if (ctx.F.roomAt(q[0], q[1]) !== ctx.roomLock) inRoom = false; } if (!inRoom) continue; }
    if (ctx.flat) { // rugs lie under furniture: they only avoid other rugs and the door areas
      ctx.flats = ctx.flats || [];
      if (ctx.flats.some((p) => rOverlap(r, p)) || ctx.reserved.some((p) => rOverlap(r, p))) continue;
      ctx.flats.push(r); return { r, e };
    }
    let ok = true;
    for (const p of ctx.placed) if (rOverlap(r, p, 0.06)) { ok = false; break; }
    if (ok) for (const p of ctx.reserved) if (rOverlap(r, p)) { ok = false; break; }
    if (ok && ctx.walk && !ctx.nonBlock && !ctx.walk.ok(r)) ok = false; // never wall off part of the apartment
    if (ok) { ctx.placed.push(r); return { r, e }; }
  }
  return null;
}
// Finds the real wall behind back edge e of local rect r and slides r flush against it.
// null if there's no wall there (open floor, a doorway, or for tall things an outside wall with windows).
function backToWall(ctx, r, e, tall) {
  const F = ctx.F, m = ctx.m;
  const vert = e === 'u0' || e === 'u1', out = e === 'u0' || e === 'v0' ? -1 : 1; // which way is "behind"
  const back = e === 'u0' ? r[0] : e === 'u1' ? r[2] : e === 'v0' ? r[1] : r[3];
  const a1 = vert ? r[1] : r[0], a2 = vert ? r[3] : r[2];
  const W = (n, a) => vert ? m.f(n, a) : m.f(a, n); // local (normal coord, along coord) -> world
  const room = (n, a) => { const w = W(n, a); return F.roomAt(w[0], w[1]); };
  const n = Math.max(3, Math.ceil((a2 - a1) / 0.2)); let wall = null; const exts = [];
  for (let k = 0; k <= n; k++) {
    const a = lerp(a1 + 0.04, a2 - 0.04, k / n);
    const inId = room(back - out * 0.3, a); if (!inId) return null;
    let lo = back - out * 0.3, hi = null; // walk outward until the room changes
    for (let t = -0.25; t <= 0.4; t += 0.05) { const q = back + out * t; if (room(q, a) !== inId) { hi = q; break; } lo = q; }
    if (hi === null) return null;
    for (let it = 0; it < 7; it++) { const mid = (lo + hi) / 2; if (room(mid, a) === inId) lo = mid; else hi = mid; }
    const x = (lo + hi) / 2; if (wall === null) wall = x; else if (Math.abs(x - wall) > 0.03) return null; // one straight wall the whole way
    const behind = room(x + out * 0.12, a);
    if (tall && (!behind || (F.rooms[behind] && F.rooms[behind].outdoor))) exts.push({ x, a, inId, behind });
    const wp = W(x, a); // no doorway / opening there
    for (const o of F.openings) if (wp[0] > o.x1 - 0.1 && wp[0] < o.x2 + 0.1 && wp[1] > o.z1 - 0.1 && wp[1] < o.z2 + 0.1) return null;
  }
  for (const ext of exts) { // outside wall: tall things may stand on the solid stretch between windows, never in front of the glass
    const p1 = W(ext.x, a1), p2 = W(ext.x, a2), ps = W(ext.x, ext.a), alongX = Math.abs(p1[1] - p2[1]) < 0.01; // wall runs along world x?
    const A1 = alongX ? Math.min(p1[0], p2[0]) : Math.min(p1[1], p2[1]), A2 = alongX ? Math.max(p1[0], p2[0]) : Math.max(p1[1], p2[1]);
    for (const h of windowHoles(F, alongX, alongX ? p1[1] : p1[0], alongX ? ps[0] : ps[1], ext.inId, ext.behind)) if (A1 < h[1] + 0.08 && A2 > h[0] - 0.08) return null;
  }
  const d = (wall - out * (WT + 0.01)) - back; if (Math.abs(d) > 0.35) return null;
  return vert ? [r[0] + d, r[1], r[2] + d, r[3]] : [r[0], r[1] + d, r[2], r[3] + d];
}
// where buildShell will cut windows into the outside wall at line C (alongX: the wall runs along x), for the run through `pos`
// (same run rule and spacing as holesFor in buildShell)
function windowHoles(F, alongX, C, pos, inId, outId) {
  const rm = F.rooms[inId]; if (!rm || rm.outdoor || !((rm.unit && !rm.bath) || rm.glassy)) return [];
  const L = Math.round(C / CELL), side = (k, s) => { const i = alongX ? k : L + s, j = alongX ? L + s : k; return i < 0 || j < 0 || i >= F.cols || j >= F.rows ? 0 : F.room[j * F.cols + i]; };
  const n = alongX ? F.cols : F.rows, k0 = Math.floor(pos / CELL);
  const inS = side(k0, -1) === inId ? -1 : 0, outS = inS === -1 ? 0 : -1;
  // buildShell also breaks a run wherever there's an opening on that line (a balcony's sliding door)
  const opens = F.openings.filter((o) => alongX ? Math.abs(o.z1 - o.z2) < 0.01 && Math.round(o.z1 / CELL) === L : Math.abs(o.x1 - o.x2) < 0.01 && Math.round(o.x1 / CELL) === L)
    .map((o) => alongX ? [Math.round(o.x1 / CELL), Math.round(o.x2 / CELL)] : [Math.round(o.z1 / CELL), Math.round(o.z2 / CELL)]);
  const same = (k) => k >= 0 && k < n && side(k, inS) === inId && side(k, outS) === outId && !opens.some(([a, b]) => k >= a && k < b);
  if (!same(k0)) return [];
  let k1 = k0, k2 = k0; while (same(k1 - 1)) k1--; while (same(k2 + 1)) k2++;
  const s1 = k1 * CELL, len = (k2 + 1) * CELL - s1; if (len < 1.4) return [];
  const q = Math.max(1, Math.floor((len + 0.4) / 2.4)), w = Math.min(rm.glassy ? 2.2 : 1.8, len / q - 0.45), out = [];
  for (let i = 0; i < q; i++) { const ctr = s1 + (i + 0.5) * len / q; out.push([ctr - w / 2, ctr + w / 2]); }
  return out;
}
// sub-rect inside placed item r with back edge e; a along edge, b from back (fractions)
function subR(r, e, a1, a2, b1, b2) {
  const [u1, v1, u2, v2] = r; const W = u2 - u1, D = v2 - v1;
  switch (e) {
    case 'v0': return [u1 + a1 * W, v1 + b1 * D, u1 + a2 * W, v1 + b2 * D];
    case 'v1': return [u1 + a1 * W, v2 - b2 * D, u1 + a2 * W, v2 - b1 * D];
    case 'u0': return [u1 + b1 * W, v1 + a1 * D, u1 + b2 * W, v1 + a2 * D];
    case 'u1': return [u2 - b2 * W, v1 + a1 * D, u2 - b1 * W, v1 + a2 * D];
  }
}
function freeSpot(ctx, zone) {
  const z = zone.r;
  for (let t = 0; t < 30; t++) {
    const u = lerp(z[0] + 0.4, z[2] - 0.4, ctx.rng.next()), v = lerp(z[1] + 0.4, z[3] - 0.4, ctx.rng.next());
    const pr = [u - 0.3, v - 0.3, u + 0.3, v + 0.3]; let ok = true;
    for (const p of ctx.placed) if (rOverlap(pr, p)) { ok = false; break; }
    if (ok) { const w = ctx.m.f(u, v); return { x: w[0], z: w[1] }; }
  }
  const w = ctx.m.f((z[0] + z[2]) / 2, (z[1] + z[3]) / 2); return { x: w[0], z: w[1] };
}

// ---------- furniture catalog ----------
// each: [w, d, builder(ctx, r, e, opt)], filled in by furniture.js
const FURN = {};
function centerOf(r) { return [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2]; }
function fb(c, r, y1, y2, col, collide, ch) {
  const w = c.toW(r); softBox(c.F, w, y1, y2, col);
  if (collide) c.F.collider(w[0], w[1], w[2], w[3], ch !== undefined ? ch : y2, 'furn');
}
function glowB(c, r, y1, y2, col) { const w = c.toW(r); c.F.gb.box(w[0], y1, w[1], w[2], y2, w[3], col); }
function cont(c, r, name, cat, y) {
  const w = c.toW(r); const id = 'c' + c.F.interact.length;
  c.F.interact.push({ type: 'container', id, name, cat, x: (w[0] + w[2]) / 2, z: (w[1] + w[3]) / 2, y: y || 0.8, unit: c.u ? c.u.id : null, tenant: c.tenant, bare: c.bare, r: Math.max(w[2] - w[0], w[3] - w[1]) / 2 });
}
function inter(c, r, type, name, y) { const w = c.toW(r); c.F.interact.push({ type, name, x: (w[0] + w[2]) / 2, z: (w[1] + w[3]) / 2, y: y || 0.8, r: 0.3 }); }
function put(c, zone, name, opt, pref) {
  const f = FURN[name]; if (!f || !zone) return null;
  let w = opt && opt.w || f[0], d = f[1];
  c.nonBlock = NONBLOCK.has(name); c.freeStand = FREESTAND.has(name) && name !== 'table'; c.tall = TALL.has(name); c.flat = name === 'rug';
  let p;
  c.curZone = zone.r;
  if (opt && opt.at) p = fitAt(c, opt.at, opt.e);
  if (name === 'chair' && c.lastDesk) p = frontOf(c, c.lastDesk, 0.55, 0.55, 0.02); // pulled up to the desk
  if (name === 'rug' && c.lastCouch) p = frontOf(c, c.lastCouch, 2.0, 1.4, 0.1, true); // rug in front of the couch, under the coffee table
  if (name === 'table' && c.lastCouch) { p = frontOf(c, c.lastCouch, 1.1, 0.6, 0.45); if (p) opt = Object.assign({ coffee: true }, opt); } // coffee table
  if (!p) p = placeItem(c, zone, w, d, pref);
  if (!p && c.u && (zone.kind === 'kitchen' || zone.kind === 'living' || name === 'bed')) { // no wall left in its corner: any wall of the same open-plan room
    const zc = c.m.f((zone.r[0] + zone.r[2]) / 2, (zone.r[1] + zone.r[3]) / 2);
    const g = zone.kind === 'kitchen' ? 1.5 : 99; // kitchen things stay near the kitchen
    const zr = [Math.max(0, zone.r[0] - g), Math.max(0, zone.r[1] - g), Math.min(c.W, zone.r[2] + g), Math.min(c.D, zone.r[3] + g)];
    c.roomLock = c.F.roomAt(zc[0], zc[1]); p = placeItem(c, { kind: zone.kind, r: zr }, w, d); c.roomLock = 0;
  }
  c.freeStand = false; c.tall = false; c.flat = false;
  if (!p) return null;
  if (name === 'desk' || name === 'studio') c.lastDesk = p;
  if (name === 'couch') c.lastCouch = p;
  const big = MOVABLE[name]; if (big) beginPiece(c.F);
  _propKind = PROP_KIND[name] || null; f[2](c, p.r, p.e, opt || {}); _propKind = null; p.r.h = PIECE_H[name]; if (c.tops) dressTop(c, name, p, opt);
  if (big) endPiece(c, big, p);
  return p;
}

// a piece at one exact place (local rect r, back edge e), if it fits there
function fitAt(c, r, e) {
  r = backToWall(c, r, e, c.tall); if (!r || c.placed.some((p) => rOverlap(r, p, 0.02)) || c.reserved.some((p) => rOverlap(r, p)) || c.walk && !c.walk.ok(r)) return null; c.placed.push(r); return { r, e };
}
// a desk with a computer and a chair, for the two-bedroom homes that have one
function putComputer(c) {
  if (!c.plan.desk || c.lastDesk) return; const was = c.lastDesk, zs = c.zones.filter((z) => z.kind === 'bed').concat(c.zones.filter((z) => z.kind === 'living')); if (c.drng.chance(0.5)) zs.reverse();
  c.bare = true; const o = { name: 'Computer Desk', col: c.drng.pick([0x3a2c22, 0x8a6a48, 0xc8a878, 0x4a4c50]) };
  let z = zs.find((q) => put(c, q, 'desk', o)); if (!z) z = zs.find((q) => put(c, q, 'desk', Object.assign({ w: 1.15 }, o))); if (z) put(c, z, 'chair'); else c.lastDesk = was; c.bare = false;
}
// Chuck's bedroom is always laid out the same way: desk on the east wall, bed in the corner past it, the window left clear
function chuckRoom(c, b) {
  const r = b.r; c.reserved.push([r[0], r[3] - 1.85, r[2] - 1.62, r[3]]); c.bed = put(c, b, 'bed', { at: [r[2] - 1.58, r[3] - 2.05, r[2] - 0.08, r[3]], e: 'v1', blanket: 0x3a4a5a });
  c.bare = true; c.desk = put(c, b, 'desk', { at: [r[2] - 0.7, r[3] - 3.72, r[2], r[3] - 2.22], e: 'u1', name: 'Computer Desk', mw: 0.66, mh: 0.38 }); c.chair = put(c, b, 'chair'); c.bare = false;
}

function* furnishUnit(c) {
  const t = c.tenant, rng = c.rng;
  const Z = (k) => c.zones.filter((z) => z.kind === k);
  const kitchen = Z('kitchen')[0], living = Z('living')[0];
  // ---- bathrooms ----
  for (const b of Z('bath')) { put(c, b, 'tub'); put(c, b, 'toilet'); put(c, b, 'sink'); }
  yield;
  // ---- kitchen ----
  if (kitchen) {
    put(c, kitchen, 'counter', {}, ['u0', 'u1']) || put(c, kitchen, 'counter');
    put(c, kitchen, 'fridge');
    put(c, kitchen, 'oven', { clutter: t === 'egirl' });
    if (t === 'normie' && rng.chance(0.1)) put(c, kitchen, 'extinguisher'); // the one responsible tenant in the building
  }
  if (t === 'foreigner') putComputer(c); // before the mattresses take every wall
  // ---- bedrooms ----
  for (const b of Z('bed')) {
    if (t === 'foreigner') { for (let i = 0; i < 3; i++) put(c, b, 'mattress'); put(c, b, 'trash'); }
    else if (t === 'student') { put(c, b, 'mattress'); }
    else if (t === 'bugman' && c.drng.chance(0.6)) c.bed = put(c, b, 'mattress');
    else if (c.plan.tenant === 'player' && b === Z('bed').pop()) chuckRoom(c, b);
    else c.bed = put(c, b, 'bed', { messy: ['bugman', 'programmer', 'egirl'].includes(t), blanket: t === 'egirl' ? 0xff99cc : t === 'veteran' ? 0x3a4a5a : t === 'doctor' ? 0xe8e2d4 : undefined });
    if (t !== 'student') put(c, b, 'nightstand');
    if (t !== 'student' && t !== 'bugman') { const k = rng.chance(0.5) ? 'dresser' : 'wardrobe'; t === 'egirl' ? swapIn(c, b, k, 'vanity', 0.7) : put(c, b, k); } else swapIn(c, b, 'boxes', 'bins', t === 'bugman' ? 0.6 : 0, null, true);
    c.spotsN.push(freeSpot(c, b));
    c.spotsZ.push(freeSpot(c, b)); yield;
  }
  yield;
  // ---- living by tenant ----
  if (living) {
    switch (t) {
      case 'bugman':
        put(c, living, 'funko'); put(c, living, 'desk', { monitors: 2, screen: 0x66ff88, name: 'Gaming Desk' }); put(c, living, 'chair', { col: 0xaa2222, kind: 'lawn' });
        put(c, living, 'shelf', { name: 'Comic Long Boxes', cols: [0xffffff, 0xdddddd], cat: 'special' }); put(c, living, 'pizza');
        break;
      case 'student':
        put(c, living, 'table', { col: 0xb0b0b0 }); put(c, living, 'boxes'); put(c, living, 'pizza');
        break;
      case 'normie':
        put(c, living, 'couch'); put(c, living, 'tv'); put(c, living, 'rug'); put(c, living, 'table'); put(c, living, 'plant'); put(c, living, 'shelf', { name: 'Shelf', cat: 'closet' });
        break;
      case 'egirl':
        put(c, living, 'studio', {}, ['v1', 'u0', 'u1']); put(c, living, 'chair', { col: 0xff88cc, kind: 'stream' }); swapIn(c, living, 'wardrobe', 'garments', 0.6, { shoes: true });
        break;
      case 'doctor':
        put(c, living, 'couch', { col: 0xf0f0f0 }); put(c, living, 'rug', { col: 0xc8b890 }); if (c.drng.chance(0.3)) put(c, living, 'piano'); put(c, living, 'shelf', { name: 'Bookshelf', cat: 'special' }); swapIn(c, living, 'plant', 'desk', c.plan.beds === 2 ? 0 : 0.6, { name: 'Desk', col: 0x4a2e1e }, true); put(c, living, 'plant'); put(c, living, 'table', { col: 0x3a2a1a }); put(c, living, 'tv');
        break;
      case 'programmer':
        put(c, living, 'desk', { monitors: 3, screen: 0x3a8aff, name: 'Gaming Desk', cat: 'special' }); put(c, living, 'chair'); put(c, living, 'beanbag'); put(c, living, 'swordrack');
        for (let i = 0; i < 3; i++) put(c, living, 'pizza');
        break;
      case 'foreigner':
        put(c, living, 'mattress'); put(c, living, 'mattress'); put(c, living, 'table'); swapIn(c, living, 'boxes', 'suitcase', 0.55, null, true); put(c, living, 'shelf', { name: 'Cupboard', cat: 'special', cols: [0xcc8844, 0xaa4422, 0xeecc66] });
        break;
      case 'veteran':
        swapIn(c, living, 'couch', 'recliner', 0.4, { col: 0x4a3626 }, false, { col: 0x5a4a3a }); put(c, living, 'tv'); if (c.plan.tenant !== 'player') { put(c, living, 'rug', { col: 0x5a4a3a }); put(c, living, 'table', { col: 0x5a4028 }); } if (c.plan.tenant === 'player' || c.drng.chance(0.4)) put(c, living, 'footlocker'); put(c, living, 'gunsafe');
        break;
      default:
        put(c, living, 'couch'); put(c, living, 'table');
    }
    c.spotsZ.push(freeSpot(c, living)); c.spotsZ.push(freeSpot(c, living)); c.spotsN.push(freeSpot(c, living));
  }
  putComputer(c);
  if (kitchen) c.spotsZ.push(freeSpot(c, kitchen));
  // stains for foreigner units (decals)
  if (t === 'foreigner' || t === 'bugman') {
    const n = t === 'foreigner' ? 14 : 4;
    for (let i = 0; i < n; i++) {
      const z = rng.pick(c.zones).r; const u = lerp(z[0], z[2], rng.next()), v = lerp(z[1], z[3], rng.next()); const s = 0.3 + rng.next() * 0.8;
      const w = c.toW([u - s / 2, v - s / 2, u + s / 2, v + s / 2]); c.F.db.floorQuad(w[0], w[1], w[2], w[3], 0.012 + i * 0.0005, rng.pick([0x3a2a10, 0x4a3a1a, 0x2a2a10]));
    }
  }
  // player apartment: a few personal touches
  if (c.plan.tenant === 'player') { c.F.playerApt = c; }
}

// ============================================================
//  STAIRS, HALL DECOR
// ============================================================
function openStairText(f) { // barricades: see piles.js
  if (f <= 1) return '';
  const nw = wayDown(f, 'NW'), se = f === MZ ? false : wayDown(f, 'SE');
  if (f === MZ) return nw ? 'Stairwell A, in the tree-ring wall, goes down to the lobby.' : 'Stairwell A is barricaded. You will have to pull it apart.';
  if (nw && se) return 'Both stairwells go down from here.'; if (!nw && !se) return 'Both stairwells are barricaded. You will have to pull one apart.';
  return nw ? 'Stairwell B (southeast) is barricaded: use Stairwell A (by the elevators), or pull it apart.' : 'Stairwell A (by the elevators) is barricaded: use Stairwell B (southeast), or pull it apart.';
}
function hallDecor(F, rng) {
  const L = F.L, H = WALL_H;
  // small round can lights, cold white, spaced out along a black ceiling (and the carpet pinstripes)
  F.stripes = [];
  const can = (x, z, broken) => {
    F.pb.box(x - 0.11, H - 0.025, z - 0.11, x + 0.11, H - 0.005, z + 0.11, 0x2a2c30, 0.5, false);
    F.lb.box(x - 0.075, H - 0.03, z - 0.075, x + 0.075, H - 0.02, z + 0.075, broken ? 0x2a2a2a : 0xf6f9ff, 0.5, false);
    if (!broken) F.lights.push({ x, z, y: H - 0.25, color: 0xe4ecff, intensity: 0.95, flicker: rng.chance(0.15) });
  };
  for (const r of L.halls) {
    const along = (r[2] - r[0]) > (r[3] - r[1]);
    const len = along ? r[2] - r[0] : r[3] - r[1], wid = along ? r[3] - r[1] : r[2] - r[0];
    const n = Math.max(1, Math.round(len / 4.5));
    const lanes = wid > 3 ? [0.3, 0.75] : [0.5];
    for (const ln of lanes) for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n; const x = along ? lerp(r[0], r[2], t) : lerp(r[0], r[2], ln), z = along ? lerp(r[1], r[3], ln) : lerp(r[1], r[3], t);
      if (!F.rooms[F.roomAt(x, z)] || !F.rooms[F.roomAt(x, z)].hall) continue;
      can(x, z, rng.chance(0.15));
      if (i % 2 === 0) { const q = along ? [0.9, 0] : [0, 0.9]; F.pb.box(x + q[0] - 0.07, H - 0.05, z + q[1] - 0.07, x + q[0] + 0.07, H - 0.001, z + q[1] + 0.07, 0xe8e8e4, 0.5, false); F.pb.box(x + q[0] - 0.045, H - 0.07, z + q[1] - 0.045, x + q[0] + 0.045, H - 0.05, z + q[1] + 0.045, 0xdcdcd8, 0.5, false); } // smoke detector
    }
    // pinstripes: in every 2 m band across the hall, a line, a close pair, a line
    const bands = Math.max(1, Math.round(wid / 2)), bw = wid / bands;
    for (let k = 0; k < bands; k++) for (const f of [0.26, 0.47, 0.54, 0.75]) {
      const c = (along ? r[1] : r[0]) + (k + f) * bw;
      F.stripes.push(along ? { axis: 'x', c, a1: r[0], a2: r[2] } : { axis: 'z', c, a1: r[1], a2: r[3] });
    }
  }
  // exit signs over the stairwell doors
  for (const o of F.openings) if (o.door && o.door.kind === 'stair') {
    const mx = (o.x1 + o.x2) / 2, mz = (o.z1 + o.z2) / 2, horiz = Math.abs(o.z1 - o.z2) < 0.01;
    for (const s of [-1, 1]) {
      const px = horiz ? mx : mx + s * 0.09, pz = horiz ? mz + s * 0.09 : mz;
      const rm = F.rooms[F.roomAt(horiz ? mx : mx + s * 0.3, horiz ? mz + s * 0.3 : mz)];
      if (rm && rm.hall) F.signs.push({ text: 'EXIT', x: px, z: pz, y: 2.45, w: 0.34, h: 0.14, face: horiz ? [0, s] : [s, 0], bg: '#101410', fg: '#3dff72' });
    }
  }
  // extinguisher cabinets (lootable), fire alarms, trash chute
  // [x, z, dir]: vertical walls are x = 7/9/48/50; dir = side of the wall the hall is on
  const isVert = (x) => (x === 7 || x === 9 || x === 48 || x === 50);
  (L.extinguishers || []).forEach(([x, z, dir], i) => {
    const o = dir * 0.1;
    if (isVert(x)) {
      F.pb.box(Math.min(x, x + o), 1.0, z - 0.3, Math.max(x, x + o), 1.7, z + 0.3, 0xcc2222);
      F.gb.box(Math.min(x + o, x + o * 1.1), 1.1, z - 0.22, Math.max(x + o, x + o * 1.1), 1.6, z + 0.22, 0x9ac0d8);
      F.interact.push({ type: 'container', id: 'ext' + i, name: 'Fire Extinguisher Cabinet', cat: 'extinguisher', x: x + o * 2, z, y: 1.3, r: 0.4 });
    } else {
      F.pb.box(x - 0.3, 1.0, Math.min(z, z + o), x + 0.3, 1.7, Math.max(z, z + o), 0xcc2222);
      F.gb.box(x - 0.22, 1.1, Math.min(z + o, z + o * 1.1), x + 0.22, 1.6, Math.max(z + o, z + o * 1.1), 0x9ac0d8);
      F.interact.push({ type: 'container', id: 'ext' + i, name: 'Fire Extinguisher Cabinet', cat: 'extinguisher', x, z: z + o * 2, y: 1.3, r: 0.4 });
    }
  });
  (L.alarms || []).forEach(([x, z, dir]) => {
    const o = dir * 0.06;
    if (isVert(x)) { F.pb.box(Math.min(x, x + o), 1.2, z - 0.08, Math.max(x, x + o), 1.42, z + 0.08, 0xdd1111); F.interact.push({ type: 'alarm', name: 'Fire Alarm', x: x + o * 2, z, y: 1.3, r: 0.3 }); }
    else { F.pb.box(x - 0.08, 1.2, Math.min(z, z + o), x + 0.08, 1.42, Math.max(z, z + o), 0xdd1111); F.interact.push({ type: 'alarm', name: 'Fire Alarm', x, z: z + o * 2, y: 1.3, r: 0.3 }); }
    F.signs.push({ text: 'PULL', x: isVert(x) ? x + o * 1.1 : x, z: isVert(x) ? z : z + o * 1.1, y: 1.52, w: 0.18, h: 0.08, face: isVert(x) ? [dir, 0] : [0, dir], bg: '#dd1111', fg: '#ffffff' });
  });
  if (L.trash) { const [x, z] = L.trash; F.pb.box(x, 0.9, z - 0.35, x + 0.05, 1.6, z + 0.35, 0x8a8a8a); F.interact.push({ type: 'chute', name: 'Trash Chute', x: x + 0.1, z, y: 1.2, r: 0.4 }); F.signs.push({ text: 'TRASH', x: x + 0.06, z, y: 1.8, w: 0.5, h: 0.14, face: [1, 0], bg: '#2a2a2a', fg: '#e8d8a8' }); }
  // the tree-ring mural with the giant floor number, on the wall facing the elevator lobby
  if (F.num >= 2) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(4.0 - 0.02, WALL_H - 0.02), muralMat(F.num));
    m.position.set(15, WALL_H / 2, 8.75 + WT + 0.006); F.group.add(m); // faces +z (south), into the lobby
  }
  if (F.num < 2) return;
  // board-formed concrete pier between the lobby window and Elevator 3
  F.pb.box(16.55, 0, 11.9, 17 - WT, WALL_H, 12.3, HALL_CONC); F.collider(16.55, 11.9, 17, 12.3, WALL_H, 'wall');
}
const _muralMat = {};
function muralMat(n) {
  if (_muralMat[n]) return _muralMat[n];
  const tex = canvasTex(640, 448, (g, w, h) => {
    const R = new RNG(77 + n); // the same slab of tree on every floor, but each floor's number
    g.fillStyle = '#e9e7e2'; g.fillRect(0, 0, w, h);
    const cx = w * 0.62, cy = h * 0.52;
    for (let r = 6; r < 900; r += 5 + R.next() * 9) { // growth rings: wobbly, thick and thin
      g.strokeStyle = `rgba(30,30,32,${0.55 + R.next() * 0.4})`; g.lineWidth = 1 + R.next() * (r > 120 ? 9 : 4);
      g.beginPath(); const ph = R.next() * 6;
      for (let a = 0; a <= 64; a++) { const t = a / 64 * Math.PI * 2; const rr = r * (1 + 0.06 * Math.sin(t * 3 + ph) + 0.03 * Math.sin(t * 7 + ph * 2)); const x = cx + Math.cos(t) * rr * 1.08, y = cy + Math.sin(t) * rr; a ? g.lineTo(x, y) : g.moveTo(x, y); }
      g.stroke();
    }
    g.strokeStyle = 'rgba(240,240,236,0.8)'; // radial checks/cracks
    for (let i = 0; i < 26; i++) { const t = R.next() * Math.PI * 2, r0 = 30 + R.next() * 120, r1 = r0 + 60 + R.next() * 260; g.lineWidth = 1 + R.next() * 3; g.beginPath(); g.moveTo(cx + Math.cos(t) * r0, cy + Math.sin(t) * r0); g.lineTo(cx + Math.cos(t + 0.05) * r1, cy + Math.sin(t + 0.05) * r1); g.stroke(); }
    g.fillStyle = '#d9776a'; g.font = `bold ${n >= 10 ? 330 : 380}px Arial`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(String(n), w * 0.47, h * 0.53);
  }, false);
  return (_muralMat[n] = new THREE.MeshLambertMaterial({ map: tex }));
}

// ============================================================
//  SHELL: walls, floors, windows, ceiling
// ============================================================
function* buildShell(F) {
  const C = F.cols, Rr = F.rows, room = F.room, rooms = F.rooms;
  const wb = new MeshBuilder(), glass = new MeshBuilder();
  const fbs = { wood: new MeshBuilder(), carpet: new MeshBuilder(), tile: new MeshBuilder(), concrete: new MeshBuilder(), hallcarpet: new MeshBuilder(), polish: new MeshBuilder(), penny: new MeshBuilder(), plank: new MeshBuilder() };
  const cw = new MeshBuilder(), rw = new MeshBuilder(); // board-formed concrete wall faces; ribbed dark carpet (elevator lobby walls, floors 1 and MZ)
  const EXT = 0x8c9298; // exterior panel color
  const R = (i, j) => (i < 0 || j < 0 || i >= C || j >= Rr) ? 0 : room[j * C + i];
  const isHall = (id) => id && rooms[id].hall;
  const topOf = (id) => (id && rooms[id].tall) || WALL_H;
  // opening edges
  const openV = new Set(), openH = new Set();
  for (const o of F.openings) {
    const vert = Math.abs(o.x1 - o.x2) < 0.01;
    if (vert) { const i = Math.round(o.x1 / CELL); for (let j = Math.round(o.z1 / CELL); j < Math.round(o.z2 / CELL); j++) openV.add(i * 10000 + j); }
    else { const j = Math.round(o.z1 / CELL); for (let i = Math.round(o.x1 / CELL); i < Math.round(o.x2 / CELL); i++) openH.add(j * 10000 + i); }
    // lintel above the opening, painted like the walls either side
    const mx = (o.x1 + o.x2) / 2, mz = (o.z1 + o.z2) / 2;
    const ra = vert ? R(Math.round(o.x1 / CELL) - 1, Math.floor(mz / CELL)) : R(Math.floor(mx / CELL), Math.round(o.z1 / CELL) - 1);
    const rb = vert ? R(Math.round(o.x1 / CELL), Math.floor(mz / CELL)) : R(Math.floor(mx / CELL), Math.round(o.z1 / CELL));
    const lc = (id) => id ? (rooms[id].outdoor ? EXT : rooms[id].wall || 0xd8d0c0) : EXT;
    if (o.wide) { // no lintel, but a higher ceiling on one side still needs a wall down to the lower one
      const ta = topOf(ra), tb = topOf(rb), lo = Math.min(ta, tb);
      if (ta !== tb) { const A = ta > tb, col = lc(A ? ra : rb), y2 = Math.max(ta, tb); if (vert) wb.box(A ? o.x1 - WT : o.x1, lo, o.z1, A ? o.x1 : o.x1 + WT, y2, o.z2, col, 0.5, false); else wb.box(o.x1, lo, A ? o.z1 - WT : o.z1, o.x2, y2, A ? o.z1 : o.z1 + WT, col, 0.5, false); }
      continue;
    }
    if (vert) { wb.box(o.x1 - WT, 2.15, o.z1, o.x1, topOf(ra), o.z2, lc(ra)); wb.box(o.x1, 2.15, o.z1, o.x1 + WT, topOf(rb), o.z2, lc(rb)); }
    else { wb.box(o.x1, 2.15, o.z1 - WT, o.x2, topOf(ra), o.z1, lc(ra)); wb.box(o.x1, 2.15, o.z1, o.x2, topOf(rb), o.z1 + WT, lc(rb)); }
    { // openings that miss the grid by a few centimetres: fill the sliver of wall beside them
      const s1 = vert ? o.z1 : o.x1, s2 = vert ? o.z2 : o.x2, X = vert ? o.x1 : o.z1, g1 = Math.round(s1 / CELL) * CELL, g2 = Math.round(s2 / CELL) * CELL;
      const fill = (a, b) => { if (b - a < 0.004) return; if (vert) { wb.box(X - WT, 0, a, X, topOf(ra), b, lc(ra)); wb.box(X, 0, a, X + WT, topOf(rb), b, lc(rb)); } else { wb.box(a, 0, X - WT, b, topOf(ra), X, lc(ra)); wb.box(a, 0, X, b, topOf(rb), X + WT, lc(rb)); } };
      fill(g1, s1); fill(s2, g2);
    }
    // black door frames (hall side and inside)
    if (o.door && o.door.kind !== 'elev' && (isHall(ra) || isHall(rb) || o.door.kind === 'inner')) {
      const t = WT + 0.018, fw = 0.06, K = o.door.kind === 'inner' ? 0xe9e6de : 0x18191b;
      if (vert) { wb.box(o.x1 - t, 0, o.z1 - fw, o.x1 + t, 2.2, o.z1, K); wb.box(o.x1 - t, 0, o.z2, o.x1 + t, 2.2, o.z2 + fw, K); wb.box(o.x1 - t, 2.15, o.z1 - fw, o.x1 + t, 2.2, o.z2 + fw, K); }
      else { wb.box(o.x1 - fw, 0, o.z1 - t, o.x1, 2.2, o.z1 + t, K); wb.box(o.x2, 0, o.z1 - t, o.x2 + fw, 2.2, o.z1 + t, K); wb.box(o.x1 - fw, 2.15, o.z1 - t, o.x2 + fw, 2.2, o.z1 + t, K); }
    }
  }
  const wcol = (id) => id ? (rooms[id].wall || 0xcccccc) : 0x555555;
  // what a hall-side wall face looks like, given the room behind it
  const hallFace = (other) => other && rooms[other].elev !== undefined ? (F.num < 2 ? { col: 0x4a474a, rib: true } : { col: LOBBY_GREY }) : other && rooms[other].stair ? { col: HALL_CONC, conc: true } : { col: (F.L.hall && F.L.hall.wall) || HALL_WALL };
  const outside = (id) => !id || rooms[id].outdoor;
  const windowed = (id) => id && !rooms[id].outdoor && ((rooms[id].unit && !rooms[id].bath) || rooms[id].glassy);
  const lightWins = F.winHoles = [];
  // window holes along an exterior run [a1, a2]
  const holesFor = (axis, X, a1, a2, inner) => {
    const out = [];
    if (rooms[inner] && rooms[inner].wins) { // hand-placed glass
      for (const w of rooms[inner].wins) if (w.axis === axis && Math.abs(w.c - X) < 0.01 && w.a1 >= a1 - 0.01 && w.a2 <= a2 + 0.01) out.push(Object.assign({ ctr: (w.a1 + w.a2) / 2 }, w));
      return out;
    }
    if (windowed(inner)) {
      const len = a2 - a1; if (len < 1.4) return out;
      const glassy = rooms[inner].glassy;
      const n = Math.max(1, Math.floor((len + 0.4) / 2.4)); const w = Math.min(glassy ? 2.2 : 1.8, len / n - 0.45);
      for (let q = 0; q < n; q++) { const ctr = a1 + (q + 0.5) * len / n; out.push({ a1: ctr - w / 2, a2: ctr + w / 2, sill: glassy ? 0.25 : 0.55, head: glassy ? 2.5 : 2.35, ctr }); }
    } else if (rooms[inner] && rooms[inner].hall) {
      for (const hw of (F.hallWins || [])) if (hw.axis === axis && Math.abs(hw.c - X) < 0.01 && hw.a1 >= a1 - 0.01 && hw.a2 <= a2 + 0.01) out.push({ a1: hw.a1, a2: hw.a2, sill: hw.sill !== undefined ? hw.sill : 0.45, head: hw.head || 2.45, transom: hw.transom, ctr: (hw.a1 + hw.a2) / 2, hall: true });
    }
    return out;
  };
  // one side of a wall run (c1..c2 thick), with window holes cut out
  // face: { col, conc, base: +1/-1 (which way the face points, for a black baseboard) }
  const wallSide = (axis, c1, c2, a1, a2, col, holes, face, top = WALL_H) => {
    const MB = face && face.conc ? cw : face && face.rib ? rw : wb;
    const B = (s1, s2, y1, y2) => {
      if (s2 - s1 < 0.001) return;
      if (axis === 'x') MB.box(c1, y1, s1, c2, y2, s2, col); else MB.box(s1, y1, c1, s2, y2, c2, col);
      if (face && face.base && y1 < 0.01) { // baseboard
        const f0 = face.base > 0 ? c2 : c1 - 0.012, f1 = face.base > 0 ? c2 + 0.012 : c1;
        if (axis === 'x') wb.box(f0, 0, s1, f1, 0.11, s2, 0x161719); else wb.box(s1, 0, f0, s2, 0.11, f1, 0x161719);
      }
    };
    let p = a1;
    for (const h of holes) { B(p, h.a1, 0, top); if (h.sill > 0.01) B(h.a1, h.a2, 0, h.sill); B(h.a1, h.a2, h.head, top); p = h.a2; }
    B(p, a2, 0, top);
  };
  const glassPane = (axis, X, h, y1, y2) => {
    const bx = (s1, s2, ya, yb, t, col, B) => { if (axis === 'x') B.box(X - t, ya, s1, X + t, yb, s2, col, 0.5, false); else B.box(s1, ya, X - t, s2, yb, X + t, col, 0.5, false); };
    bx(h.a1, h.a2, y1, y2, 0.01, 0xb8d4e8, glass);
    const n = Math.max(1, Math.round((h.a2 - h.a1) / 1.1));
    for (let k = 1; k < n; k++) { const m = h.a1 + (h.a2 - h.a1) * k / n; bx(m - 0.025, m + 0.025, y1, y2, 0.03, 0x3a3e42, wb); }
    bx(h.a1, h.a2, y1, y1 + 0.04, 0.09, 0x3a3e42, wb); bx(h.a1, h.a2, y2 - 0.04, y2, 0.03, 0x3a3e42, wb);
    if (h.transom) bx(h.a1, h.a2, h.transom - 0.025, h.transom + 0.025, 0.03, h.hall ? 0x9aa0a6 : 0x3a3e42, wb);
  };
  // interior glass wall in a black frame, frosted across the middle (gym <-> yoga studio)
  const shopfront = (axis, X, s1, s2) => {
    const bx = (a1, a2, ya, yb, t, col, B) => { if (axis === 'x') B.box(X - t, ya, a1, X + t, yb, a2, col, 0.5, false); else B.box(a1, ya, X - t, a2, yb, X + t, col, 0.5, false); };
    const n = Math.max(1, Math.round((s2 - s1) / 1.7)); bx(s1, s2, 0, WALL_H, 0.008, 0xc8d8dc, glass); for (let k = 0; k < 3; k++) bx(s1, s2, 0.85, 2.0, 0.01 + k * 0.004, 0xe0e4e0, glass);
    for (let k = 0; k <= n; k++) { const m = lerp(s1, s2, k / n); bx(Math.max(s1, m - 0.04), Math.min(s2, m + 0.04), 0, WALL_H, 0.05, 0x17181a, wb); }
    for (const y of [0, 0.8, 2.0, WALL_H - 0.08]) bx(s1, s2, y, y + 0.08, 0.05, 0x17181a, wb);
  };
  // a run of edge between rooms a (low side) and b (high side)
  const run = (axis, X, s1, s2, a, b) => {
    const lo = axis === 'x' ? [X - WT, X] : [X - WT, X], hi = [X, X + WT];
    const oa = outside(a), ob = outside(b), rail = oa && ob && (a || b); // railings are only waist high: see climbRail
    F.collider(axis === 'x' ? X - WT : s1, axis === 'x' ? s1 : X - WT, axis === 'x' ? X + WT : s2, axis === 'x' ? s2 : X + WT, rail ? 1.1 : WALL_H, rail ? 'rail' : 'wall');
    if (oa && ob) { // railing (glass + rail)
      if (!a && !b) return;
      const r = (x1, y1, x2, y2, col, B) => { if (axis === 'x') B.box(X - x1, y1, s1, X + x1, y2, s2, col, 0.5, false); else B.box(s1, y1, X - x1, s2, y2, X + x1, col, 0.5, false); };
      r(0.012, 0.05, 0, 1.02, 0xb8d4e8, glass); r(0.025, 1.02, 0, 1.07, 0x9aa0a6, wb);
      return;
    }
    // the face toward room a points -1 (low side), toward b points +1
    const faceA = isHall(a) ? Object.assign({ base: -1 }, hallFace(ob ? 0 : b)) : null;
    const faceB = isHall(b) ? Object.assign({ base: 1 }, hallFace(oa ? 0 : a)) : null;
    if (!oa && !ob && rooms[a].pane && rooms[a].pane === rooms[b].pane) { shopfront(axis, X, s1, s2); return; }
    if (!oa && !ob) { if (a) wallSide(axis, lo[0], lo[1], s1, s2, faceA ? faceA.col : wcol(a), [], faceA, topOf(a)); if (b) wallSide(axis, hi[0], hi[1], s1, s2, faceB ? faceB.col : wcol(b), [], faceB, topOf(b)); return; }
    const inner = oa ? b : a; const holes = holesFor(axis, X, s1, s2, inner);
    wallSide(axis, lo[0], lo[1], s1, s2, a && !rooms[a].outdoor ? (faceA ? faceA.col : wcol(a)) : EXT, holes, faceA, topOf(inner));
    wallSide(axis, hi[0], hi[1], s1, s2, b && !rooms[b].outdoor ? (faceB ? faceB.col : wcol(b)) : EXT, holes, faceB, topOf(inner));
    for (const h of holes) {
      glassPane(axis, X, h, h.pane || h.sill, h.head);
      if (!h.hall) lightWins.push({ axis, X, ctr: h.ctr, a1: h.a1, a2: h.a2, face: oa ? 1 : -1 });
    }
  };
  yield;
  // vertical edges (x = i*CELL), runs along j
  for (let i = 0; i <= C; i++) {
    let j = 0;
    while (j < Rr) {
      const a = R(i - 1, j), b = R(i, j);
      if (a === b || openV.has(i * 10000 + j)) { j++; continue; }
      let k = j + 1;
      while (k < Rr && R(i - 1, k) === a && R(i, k) === b && !openV.has(i * 10000 + k)) k++;
      run('x', i * CELL, j * CELL, k * CELL, a, b);
      j = k;
    }
  }
  for (let j = 0; j <= Rr; j++) {
    let i = 0;
    while (i < C) {
      const a = R(i, j - 1), b = R(i, j);
      if (a === b || openH.has(j * 10000 + i)) { i++; continue; }
      let k = i + 1;
      while (k < C && R(k, j - 1) === a && R(k, j) === b && !openH.has(j * 10000 + k)) k++;
      run('z', j * CELL, i * CELL, k * CELL, a, b);
      i = k;
    }
  }
  yield;
  // floors + ceilings: row runs (no ceiling over the deck or outside). The stairwells bring their own
  const cb = new MeshBuilder();
  const ribZ = (i, j) => { const x = (i + 0.5) * CELL, z = (j + 0.5) * CELL; for (const r of F.L.halls) if (x > r[0] && x < r[2] && z > r[1] && z < r[3]) return r[3] - r[1] > r[2] - r[0]; return false; };
  for (let j = 0; j < Rr; j++) {
    let i = 0;
    while (i < C) {
      const id = room[j * C + i]; if (!id || rooms[id].stair) { i++; continue; }
      const rm = rooms[id], rz = rm.hall && ribZ(i, j); let k = i + 1; while (k < C && room[j * C + k] === id && (!rm.hall || ribZ(k, j) === rz)) k++;
      if (rz && rm.kind === 'hallcarpet') { const s = 0.5, x1 = i * CELL, x2 = k * CELL, z1 = j * CELL, z2 = z1 + CELL; fbs.hallcarpet.quad([x1, 0, z1], [x1, 0, z2], [x2, 0, z2], [x2, 0, z1], 0, 1, 0, rm.floor, [[z1 * s, x1 * s], [z2 * s, x1 * s], [z2 * s, x2 * s], [z1 * s, x2 * s]]); }
      else (fbs[rm.kind] || fbs.wood).floorQuad(i * CELL, j * CELL, k * CELL, (j + 1) * CELL, 0, rm.floor || 0x888888, rm.kind === 'wood' ? 0.35 : 0.5);
      i = k;
    }
    i = 0;
    const ceilOf = (id) => rooms[id].ceil || 0xd8d4cc;
    while (i < C) {
      const id = room[j * C + i]; if (!id || rooms[id].outdoor || rooms[id].stair) { i++; continue; }
      const cc = ceilOf(id), CH = topOf(id);
      let k = i + 1; while (k < C && room[j * C + k] && !rooms[room[j * C + k]].outdoor && !rooms[room[j * C + k]].stair && ceilOf(room[j * C + k]) === cc && topOf(room[j * C + k]) === CH) k++;
      const x1 = i * CELL, x2 = k * CELL, z1 = j * CELL, z2 = (j + 1) * CELL, s = 0.5;
      cb.quad([x1, CH, z1], [x2, CH, z1], [x2, CH, z2], [x1, CH, z2], 0, -1, 0, cc, [[x1 * s, z1 * s], [x2 * s, z1 * s], [x2 * s, z2 * s], [x1 * s, z2 * s]]);
      i = k;
    }
  }
  // cream pinstripes in the hall carpet (only where the floor is actually hall)
  for (const st of (F.L.hall ? [] : F.stripes || [])) {
    const w = 0.018; let p = null;
    for (let a = st.a1; a <= st.a2 + 1e-6; a += CELL) {
      const ok = a < st.a2 - 1e-6 && isHall(st.axis === 'x' ? F.roomAt(a + 0.01, st.c) : F.roomAt(st.c, a + 0.01));
      if (ok && p === null) p = a;
      if (!ok && p !== null) {
        if (st.axis === 'x') fbs.hallcarpet.floorQuad(p, st.c - w, a, st.c + w, 0.004, 0xd8d2bc); else fbs.hallcarpet.floorQuad(st.c - w, p, st.c + w, a, 0.004, 0xd8d2bc);
        p = null;
      }
    }
  }
  // sliding balcony doors: the fixed glass pane
  for (const e of (F.extras || [])) if (e.kind === 'slider') {
    if (e.horiz) glass.box(e.x + e.a, 0.03, e.z - 0.012, e.x + e.b, 2.1, e.z + 0.012, 0xb8d4e8, 0.5, false);
    else glass.box(e.x - 0.012, 0.03, e.z + e.a, e.x + 0.012, 2.1, e.z + e.b, 0xb8d4e8, 0.5, false);
  }
  yield;
  const cwm = cw.build(MAT.boardConcrete); if (cwm) F.group.add(cwm);
  const rwm = rw.build(MAT.rib); if (rwm) F.group.add(rwm);
  // daylight spilling in through the windows
  lightWins.forEach((w, q) => {
    if (q % 2) return;
    const lx = w.axis === 'x' ? w.X + w.face * 1.2 : w.ctr, lz = w.axis === 'x' ? w.ctr : w.X + w.face * 1.2;
    F.lights.push({ x: lx, z: lz, y: 1.8, color: 0xcfe0ff, intensity: 0.8, window: true });
  });
  yield; const wm = wb.build(MAT.wall); if (wm) F.group.add(wm); yield;
  for (const k in fbs) { const m = fbs[k].build(MAT[k]); if (m) F.group.add(m); }
  const cm = cb.build(MAT.ceilV); if (cm) F.group.add(cm);
  const gm = glass.build(MAT.glass); if (gm) { gm.renderOrder = 5; F.group.add(gm); }
  yield;
  // signs
  for (const s of F.signs) { const m = makeSign(s); F.signMats.push(m.material); F.group.add(m); }
  // ring lights
  for (const e of (F.extras || [])) if (e.kind === 'ring') {
    const t = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.035, 8, 24), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    t.position.set(e.x, e.y, e.z); t.lookAt(e.x + 1, e.y, e.z); F.group.add(t);
    F.lights.push({ x: e.x, z: e.z, y: e.y, color: 0xffb0e0, intensity: 1.2 });
  }
}

const _signTex = {};
function makeSign(s) {
  const k = s.text + s.bg + s.fg;
  if (!_signTex[k]) {
    _signTex[k] = canvasTex(256, 64, (g, w, h) => {
      g.fillStyle = s.bg; g.fillRect(0, 0, w, h); g.fillStyle = s.fg; g.font = 'bold 36px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(s.text, w / 2, h / 2 + 2, w - 12);
    }, false);
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(s.w, s.h), new THREE.MeshBasicMaterial({ map: _signTex[k] }));
  m.position.set(s.x, s.y, s.z);
  m.lookAt(s.x + s.face[0], s.y, s.z + s.face[1]);
  return m;
}

// ============================================================
//  DOORS
// ============================================================
function meltDoor(g) { // leaf and handle in two draws instead of four: there are a lot of these
  const by = new Map(); for (const m of g.children) { if (!by.has(m.material)) by.set(m.material, []); by.get(m.material).push(m); }
  for (const ms of by.values()) if (ms.length > 1) { const B = [0, 0, 0].map(() => []), I = []; let o = 0; for (const m of ms) { m.updateMatrix(); const q = m.geometry.clone().applyMatrix4(m.matrix); ['position', 'normal', 'uv'].forEach((k, i) => { for (const v of q.attributes[k].array) B[i].push(v); }); for (const v of q.index.array) I.push(v + o); o += q.attributes.position.count; g.remove(m); m.geometry.dispose(); } const G2 = new THREE.BufferGeometry(); ['position', 'normal', 'uv'].forEach((k, i) => G2.setAttribute(k, new THREE.Float32BufferAttribute(B[i], i === 2 ? 2 : 3))); G2.setIndex(I); g.add(new THREE.Mesh(G2, ms[0].material)); }
}
function makeDoor(F, o) {
  const d = o.door;
  if (d.kind === 'elev') { makeElevDoor(F, o, d); return; }
  const st = F.state.doors[d.key] || {};
  const horiz = Math.abs(o.z1 - o.z2) < 0.01; // door line along x
  const len = horiz ? o.x2 - o.x1 : o.z2 - o.z1;
  const pivot = new THREE.Group();
  pivot.position.set(o.x1, 0, o.z1);
  const glassDoor = d.key === 'deck'; // the doors out to a deck are glass in a dark frame
  const mat = glassDoor ? (MAT.glassDoor || (MAT.glassDoor = new THREE.MeshLambertMaterial({ color: 0xa8c8dc, transparent: true, opacity: 0.35, depthWrite: false }))) : d.kind === 'stair' ? MAT.doorStair : d.kind === 'apt' || d.dark ? MAT.doorApt : MAT.door;
  const leaf = new THREE.Mesh(new THREE.BoxGeometry(horiz ? len : 0.06, 2.12, horiz ? 0.06 : len), mat);
  leaf.position.set(horiz ? len / 2 : 0, 1.06, horiz ? 0 : len / 2); pivot.add(leaf);
  for (const [l, h, t, off] of [[0.13, 0.02, 0.15, 0.13], [0.05, 0.05, 0.09, 0.09], [0.02, 0.02, 0.13, 0.09]]) { const q = new THREE.Mesh(new THREE.BoxGeometry(horiz ? l : t, h, horiz ? t : l), MAT.lever); q.position.set(horiz ? len - off : 0, 1.0, horiz ? 0 : len - off); pivot.add(q); } // lever handle
  if (glassDoor) { const fm = lam(0x2a2c2e), fr = (w, h, x, y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(horiz ? w : 0.07, h, horiz ? 0.07 : w), fm); m.position.set(horiz ? x : 0, y, horiz ? 0 : x); pivot.add(m); };
    fr(0.06, 2.12, 0.03, 1.06); fr(0.06, 2.12, len - 0.03, 1.06); fr(len, 0.06, len / 2, 2.09); fr(len, 0.12, len / 2, 0.06); fr(len * 0.7, 0.04, len / 2, 1.0); }
  if (d.kind === 'stair') { const bar = new THREE.Mesh(new THREE.BoxGeometry(horiz ? len * 0.7 : 0.1, 0.06, horiz ? 0.1 : len * 0.7), MAT.lever); bar.position.set(horiz ? len / 2 : 0, 1.0, horiz ? 0 : len / 2); pivot.add(bar); }
  if (d.flip) { pivot.position.set(o.x2, 0, o.z2); for (const c of pivot.children) { c.position.x *= -1; c.position.z *= -1; } } // hinged on the far side
  F.dyn.add(pivot);
  // swing sign: rotate toward the "inward" side
  let sign = 1;
  if (d.inward) {
    if (horiz) sign = d.inward[1] > o.z1 ? -1 : 1; else sign = d.inward[0] > o.x1 ? 1 : -1;
  } else {
    const mx = (o.x1 + o.x2) / 2, mz = (o.z1 + o.z2) / 2;
    const r1 = horiz ? F.roomAt(mx, mz + 0.2) : F.roomAt(mx + 0.2, mz);
    const hallSide = F.rooms[r1] && F.rooms[r1].hall;
    if (horiz) sign = hallSide ? 1 : -1; else sign = hallSide ? -1 : 1;
  }
  if (d.flip) sign = -sign;
  const door = {
    kind: d.kind, key: d.key, label: d.label, unit: d.unit, pivot, horiz, len, x1: o.x1, z1: o.z1, x2: o.x2, z2: o.z2,
    cx: (o.x1 + o.x2) / 2, cz: (o.z1 + o.z2) / 2, sign,
    open: st.open !== undefined ? st.open : !!d.startOpen, locked: st.locked !== undefined ? st.locked : !!d.locked,
    broken: !!st.broken, hp: st.hp !== undefined ? st.hp : DOOR_HP[d.kind] || 45, maxhp: DOOR_HP[d.kind] || 45, kicks: Math.ceil((3 + hashStr('kick' + (G.building ? G.building.seed : 0) + d.key + F.num) % 8) * (d.kind === 'inner' ? 0.5 : 1)), chop: st.chop || 0, barr: null, ang: 0,
    col: { x1: o.x1 - (horiz ? 0 : 0.06), z1: o.z1 - (horiz ? 0.06 : 0), x2: o.x2 + (horiz ? 0 : 0.06), z2: o.z2 + (horiz ? 0.06 : 0), h: WALL_H, tag: 'door' },
  };
  door.ang = door.open ? Math.PI / 2 * 0.95 : 0;
  if (door.broken) { door.open = true; door.ang = Math.PI / 2 * 0.95; leaf.rotation.z = 0.15; }
  if (d.kind === 'apt') peepHardware(pivot, horiz, len);
  if (d.kind === 'inner') meltDoor(pivot);
  pivot.rotation.y = door.ang * door.sign;
  F.doors.push(door);
  F.interact.push({ type: 'door', door, name: d.kind === 'apt' ? 'Apartment ' + d.label : d.label || 'Door', x: door.cx, z: door.cz, y: 1.1, r: 0.6 });
}
function saveDoor(F, d) { F.state.doors[d.key] = { open: d.open, locked: d.locked, broken: d.broken, hp: d.hp, chop: d.chop }; }

// ============================================================
//  COLLISION HASH + NAV GRID
// ============================================================
const HASH = 2;
function buildHash(F) {
  F.hcols = Math.ceil(F.W / HASH) + 1; F.hrows = Math.ceil(F.D / HASH) + 1;
  F.hash = new Array(F.hcols * F.hrows); for (let i = 0; i < F.hash.length; i++) F.hash[i] = [];
  F.colliders.forEach((c, idx) => {
    const i1 = Math.max(0, Math.floor(c.x1 / HASH)), i2 = Math.min(F.hcols - 1, Math.floor(c.x2 / HASH));
    const j1 = Math.max(0, Math.floor(c.z1 / HASH)), j2 = Math.min(F.hrows - 1, Math.floor(c.z2 / HASH));
    for (let j = j1; j <= j2; j++) for (let i = i1; i <= i2; i++) F.hash[j * F.hcols + i].push(c);
  });
}
function queryColliders(F, x1, z1, x2, z2, out) {
  out.length = 0;
  const i1 = Math.max(0, Math.floor(x1 / HASH)), i2 = Math.min(F.hcols - 1, Math.floor(x2 / HASH));
  const j1 = Math.max(0, Math.floor(z1 / HASH)), j2 = Math.min(F.hrows - 1, Math.floor(z2 / HASH));
  for (let j = j1; j <= j2; j++) for (let i = i1; i <= i2; i++) { const b = F.hash[j * F.hcols + i]; for (let k = 0; k < b.length; k++) if (!out.includes(b[k])) out.push(b[k]); }
  for (const d of F.doors) if (!d.open && d.col.x2 > x1 && d.col.x1 < x2 && d.col.z2 > z1 && d.col.z1 < z2) out.push(d.col);
  return out;
}
function buildNav(F) {
  const C = F.cols, Rr = F.rows; const nav = new Uint8Array(C * Rr);
  for (let k = 0; k < C * Rr; k++) nav[k] = F.room[k] ? 1 : 0;
  const pad = 0.22;
  for (const c of F.colliders) {
    if (c.h < 0.35) continue;
    const i1 = Math.max(0, Math.floor((c.x1 - pad) / CELL)), i2 = Math.min(C - 1, Math.floor((c.x2 + pad) / CELL));
    const j1 = Math.max(0, Math.floor((c.z1 - pad) / CELL)), j2 = Math.min(Rr - 1, Math.floor((c.z2 + pad) / CELL));
    for (let j = j1; j <= j2; j++) for (let i = i1; i <= i2; i++) {
      const cx = (i + 0.5) * CELL, cz = (j + 0.5) * CELL;
      if (cx > c.x1 - pad && cx < c.x2 + pad && cz > c.z1 - pad && cz < c.z2 + pad) nav[j * C + i] = 0;
    }
  }
  for (const k in F.stairs) { const s = F.stairs[k], a = s.map.f(0, s.V1 - 0.1), b = s.map.f(s.W, s.map.D); for (let j = Math.round(Math.min(a[1], b[1]) / CELL); j < Math.round(Math.max(a[1], b[1]) / CELL); j++) for (let i = Math.round(Math.min(a[0], b[0]) / CELL); i < Math.round(Math.max(a[0], b[0]) / CELL); i++) nav[j * C + i] = 0; } // the flights are handled by stairDir
  // doorways always passable (even when wall pad bleeds in)
  for (const o of F.openings) {
    const horiz = Math.abs(o.z1 - o.z2) < 0.01;
    if (horiz) { const j = Math.round(o.z1 / CELL); for (let i = Math.round(o.x1 / CELL) + 1; i < Math.round(o.x2 / CELL) - 1; i++) for (const jj of [j - 1, j]) if (F.room[jj * C + i]) nav[jj * C + i] = 1; }
    else { const i = Math.round(o.x1 / CELL); for (let j = Math.round(o.z1 / CELL) + 1; j < Math.round(o.z2 / CELL) - 1; j++) for (const ii of [i - 1, i]) if (F.room[j * C + ii]) nav[j * C + ii] = 1; }
  }
  F.nav = nav; F.flow = new Int32Array(C * Rr); F.flowQ = new Int32Array(C * Rr); F.flowAt = -1;
}
function computeFlow(F, tx, tz) {
  const C = F.cols, Rr = F.rows, nav = F.nav, dist = F.flow, q = F.flowQ;
  dist.fill(-1);
  let ti = clamp(Math.floor(tx / CELL), 0, C - 1), tj = clamp(Math.floor(tz / CELL), 0, Rr - 1);
  let start = tj * C + ti;
  if (!nav[start]) { // find nearest walkable
    let best = -1, bd = 1e9;
    for (let dj = -3; dj <= 3; dj++) for (let di = -3; di <= 3; di++) { const k = (tj + dj) * C + (ti + di); if (k >= 0 && k < nav.length && nav[k] && di * di + dj * dj < bd) { bd = di * di + dj * dj; best = k; } }
    if (best < 0) return; start = best;
  }
  let h = 0, t = 0; q[t++] = start; dist[start] = 0;
  while (h < t) {
    const k = q[h++]; const d = dist[k] + 1; const i = k % C, j = (k / C) | 0;
    if (d > 600) continue;
    if (i > 0 && nav[k - 1] && dist[k - 1] < 0) { dist[k - 1] = d; q[t++] = k - 1; }
    if (i < C - 1 && nav[k + 1] && dist[k + 1] < 0) { dist[k + 1] = d; q[t++] = k + 1; }
    if (j > 0 && nav[k - C] && dist[k - C] < 0) { dist[k - C] = d; q[t++] = k - C; }
    if (j < Rr - 1 && nav[k + C] && dist[k + C] < 0) { dist[k + C] = d; q[t++] = k + C; }
  }
}
// returns direction [dx,dz] following the flow field, or null
function flowDir(F, x, z) {
  const C = F.cols; const i = Math.floor(x / CELL), j = Math.floor(z / CELL);
  const k = j * C + i; const d0 = F.flow[k];
  let best = d0 < 0 ? 1e9 : d0, bi = -1, bj = -1;
  for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
    if (!di && !dj) continue;
    const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= C || jj >= F.rows) continue;
    const kk = jj * C + ii; const d = F.flow[kk];
    if (d < 0) continue;
    if (di && dj && (F.flow[j * C + ii] < 0 || F.flow[jj * C + i] < 0)) continue;
    const dd = d + (di && dj ? 0.4 : 0);
    if (dd < best) { best = dd; bi = ii; bj = jj; }
  }
  if (bi < 0) return null;
  const tx = (bi + 0.5) * CELL, tz = (bj + 0.5) * CELL; const dx = tx - x, dz = tz - z; const l = Math.hypot(dx, dz) || 1;
  return [dx / l, dz / l];
}
// 2D line of sight against walls + closed doors (+ tall furniture)
// distance along a segment (0..1) at which it enters a box, or 2 if it misses
function segBox(c, x1, z1, dx, dz) {
  let t0 = 0, t1 = 1;
  if (Math.abs(dx) < 1e-9) { if (x1 <= c.x1 || x1 >= c.x2) return 2; } else { const a = (c.x1 - x1) / dx, b = (c.x2 - x1) / dx; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); }
  if (Math.abs(dz) < 1e-9) { if (z1 <= c.z1 || z1 >= c.z2) return 2; } else { const a = (c.z1 - z1) / dz, b = (c.z2 - z1) / dz; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); }
  return t0 < t1 ? t0 : 2;
}
const _losCols = [];
function losClear(F, x1, z1, x2, z2, ignoreFurn) { // walls and closed doors block; so does tall furniture unless ignoreFurn
  const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz); if (len < 0.01) return true;
  for (const [x, z] of [[x1, z1], [x2, z2]]) if (x < 0 || z < 0 || x >= F.hcols * HASH || z >= F.hrows * HASH) return false;
  const end = 1 - Math.min(0.5, 0.1 / len), n = Math.ceil(len / HASH);
  for (let s = 0; s < n; s++) {
    const ax = x1 + dx * s / n, az = z1 + dz * s / n, bx = x1 + dx * (s + 1) / n, bz = z1 + dz * (s + 1) / n;
    queryColliders(F, Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz), _losCols);
    for (const c of _losCols) { if (c.tag !== 'wall' && c.tag !== 'door' && (ignoreFurn || c.h < 1.6)) continue; if (segBox(c, x1, z1, dx, dz) < end) return false; }
  }
  return true;
}
// how far someone at (x, z) can reach out in a direction before their hands meet something solid
function roomAhead(F, x, z, dx, dz, max) {
  queryColliders(F, Math.min(x, x + dx * max), Math.min(z, z + dz * max), Math.max(x, x + dx * max), Math.max(z, z + dz * max), _losCols); let t = 1;
  for (const c of _losCols) if (c.h >= 1.1 && !c.thin) t = Math.min(t, segBox(c, x, z, dx * max, dz * max));
  return t * max;
}
