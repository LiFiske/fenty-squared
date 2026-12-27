'use strict';
// ============================================================
//  WORLD: the view outside (Portland, OR), the 15th-floor clubhouse
//  and hot-tub deck, and the four elevators.
//  World axes: x = east, z = south. The building fills x 0..59, z 0..55.5.
//  SW 4th Ave runs along the west side, SW Harrison along the south,
//  SW 3rd Ave along the east (the 1317 / 1217 / 1117 side).
// ============================================================
const FLOOR_H = 3.2;
const CITY = { scene: null, cam: null, root: null, self: null };

// ---------------- city construction helpers ----------------
function cityBoxFactory(fac, plain, shade) {
  const S3 = 1 / FLOOR_H;
  const u = (a, b) => [a * S3, b * S3];
  return function cbox(x1, y1, z1, x2, y2, z2, col, opt) {
    opt = opt || {};
    const d = Math.hypot((x1 + x2) / 2 - 30, (z1 + z2) / 2 - 28);
    const B = opt.plain ? plain : fac;
    const cE = shade(col, 1.0, d), cW = shade(col, 0.6, d), cS = shade(col, 0.85, d), cN = shade(col, 0.7, d);
    B.quad([x2, y1, z1], [x2, y2, z1], [x2, y2, z2], [x2, y1, z2], 1, 0, 0, cE, [u(z1, y1), u(z1, y2), u(z2, y2), u(z2, y1)]);
    B.quad([x1, y1, z2], [x1, y2, z2], [x1, y2, z1], [x1, y1, z1], -1, 0, 0, cW, [u(z2, y1), u(z2, y2), u(z1, y2), u(z1, y1)]);
    B.quad([x2, y1, z2], [x2, y2, z2], [x1, y2, z2], [x1, y1, z2], 0, 0, 1, cS, [u(x2, y1), u(x2, y2), u(x1, y2), u(x1, y1)]);
    B.quad([x1, y1, z1], [x1, y2, z1], [x2, y2, z1], [x2, y1, z1], 0, 0, -1, cN, [u(x1, y1), u(x1, y2), u(x2, y2), u(x2, y1)]);
    if (!opt.noTop) plain.quad([x1, y2, z1], [x1, y2, z2], [x2, y2, z2], [x2, y2, z1], 0, 1, 0, shade(opt.roof || col, 0.92, d), [[0, 0], [0, 1], [1, 1], [1, 0]]);
    if (opt.bottom) plain.quad([x1, y1, z1], [x2, y1, z1], [x2, y1, z2], [x1, y1, z2], 0, -1, 0, shade(col, 0.45, d), [[0, 0], [1, 0], [1, 1], [0, 1]]);
  };
}
function riverX(z) { return 1030 + 55 * Math.sin(z / 900); }

function buildCity() {
  const S = new THREE.Scene(); CITY.scene = S;
  CITY.cam = new THREE.PerspectiveCamera(G.settings.fov, window.innerWidth / window.innerHeight, 0.5, 9800);
  const root = new THREE.Group(); CITY.root = root; S.add(root);
  const HZ = new THREE.Color(0xc6d1db);
  const shade = (col, f, d) => { const c = new THREE.Color(col).multiplyScalar(f); c.lerp(HZ, clamp((d - 120) / 4600, 0, 0.82)); return c.getHex(); };
  CITY.shade = shade;
  const winTex = canvasTex(64, 64, (g, w, h) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#4e5864'; g.fillRect(6, 16, 52, 34);
    g.fillStyle = '#76838f'; g.fillRect(6, 16, 52, 9);
    g.fillStyle = '#ffffff'; g.fillRect(31, 16, 2, 34);
  });
  CITY.facMat = new THREE.MeshBasicMaterial({ map: winTex, vertexColors: true });
  CITY.plainMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  const fac = new MeshBuilder(), plain = new MeshBuilder();
  const cbox = cityBoxFactory(fac, plain, shade);
  const rng = new RNG(5031); // Portland is the same every game
  const flat = (x1, z1, x2, z2, y, col) => { const d = Math.hypot((x1 + x2) / 2 - 30, (z1 + z2) / 2 - 28); plain.floorQuad(x1, z1, x2, z2, y, shade(col, 1, d)); };

  // ---- ground: streets everywhere, lots on top ----
  for (let x = -7000; x < 7000; x += 500) for (let z = -7000; z < 7000; z += 500) flat(x, z, x + 500, z + 500, 0, 0x55595c);
  // ---- Willamette River ----
  for (let z = -7000; z < 7000; z += 150) {
    const a = riverX(z), b = riverX(z + 150), w = 215;
    const d = Math.hypot(a - 30, z - 28);
    plain.quad([a - w, 0.15, z], [b - w, 0.15, z + 150], [b + w, 0.15, z + 150], [a + w, 0.15, z], 0, 1, 0, shade(0x2f6a8e, 1, d * 0.6), [[0, 0], [0, 1], [1, 1], [1, 0]]);
    plain.quad([a - w - 14, 0.1, z], [b - w - 14, 0.1, z + 150], [b - w, 0.1, z + 150], [a - w, 0.1, z], 0, 1, 0, shade(0x6a7a5a, 1, d), [[0, 0], [0, 1], [1, 1], [1, 0]]);
    plain.quad([a + w, 0.1, z], [b + w, 0.1, z + 150], [b + w + 14, 0.1, z + 150], [a + w + 14, 0.1, z], 0, 1, 0, shade(0x6a7a5a, 1, d), [[0, 0], [0, 1], [1, 1], [1, 0]]);
  }
  // ---- city blocks (Portland's famous tiny 200 ft blocks: 62 m lots + 18 m streets) ----
  const PAL = [0xb8ad9a, 0x9a5a48, 0x8a8f96, 0x6f8fa8, 0xd8d2c4, 0x7a6a5a, 0xa89878, 0x5f7486];
  // The view north from the 1317 balcony, straight down SW 3rd Ave (Reference/Real/balcony view XX17*.jpg):
  // a courtyard garden below, a low glass slab behind it, a pale 12-storey concrete grid, white civic buildings
  // along the avenue, then the big black-glass office tower 3 blocks up, a brick tower with a pyramid hat,
  // and a tall dark tower with lit corners in the distance. The river and a green truss bridge off to the right.
  const meshAt = (geo, col, x, y, z, ry) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: shade(col, 1, Math.hypot(x - 30, z - 28)) })); m.position.set(x, y, z); if (ry) m.rotation.y = ry; root.add(m); return m; };
  const tree = (x, z, s) => { cbox(x - 0.2, 0, z - 0.2, x + 0.2, 2.6 * s, z + 0.2, 0x5a4030, { plain: true }); cbox(x - 2.2 * s, 2.6 * s, z - 2.2 * s, x + 2.2 * s, 7 * s, z + 2.2 * s, rng.pick([0x3e6a34, 0x4a7a3a, 0x5a6a3a]), { plain: true }); };
  const SPECIAL = {
    '0,-1': (x1, z1, x2, z2) => { // courtyard garden + low glass slab on its north edge
      flat(x1 + 6, z1 + 18, x2 - 6, z2 - 4, 0.12, 0x4f7a3e);
      flat(x1 + 28, z1 + 18, x1 + 31, z2 - 4, 0.14, 0xb0a898); flat(x1 + 6, z1 + 36, x2 - 6, z1 + 38.5, 0.14, 0xb0a898);
      for (let i = 0; i < 10; i++) tree(lerp(x1 + 9, x2 - 9, rng.next()), lerp(z1 + 21, z2 - 7, rng.next()), 0.8 + rng.next() * 0.4);
      for (let i = 0; i < 8; i++) cbox(x1 + 8 + i * 6, 0, z2 - 6, x1 + 8.15 + i * 6, 3.2, z2 - 5.85, 0x2a2a2a, { plain: true }); // light posts (string lights)
      cbox(x1 + 4, 0, z1 + 2, x2 - 4, 11, z1 + 15, 0x3e464e, { roof: 0x2e3236 });
    },
    '0,-2': (x1, z1, x2, z2) => { cbox(x1 + 14, 0, z1 + 12, x2 - 12, 40, z2 - 14, 0xcfc8b8, { roof: 0x6a6a66 }); cbox(x1 + 2, 0, z1 + 2, x1 + 12, 9, z2 - 2, 0x8a8f96); },
    '1,-1': (x1, z1, x2, z2) => { cbox(x1 + 8, 0, z1 + 10, x2 - 4, 13, z2 - 6, 0xdcd8cc, { roof: 0x7a7a76 }); for (let i = 0; i < 5; i++) tree(x1 + 3, lerp(z1 + 4, z2 - 4, i / 4), 1); },
    '1,-2': (x1, z1, x2, z2) => { cbox(x1 + 4, 0, z1 + 6, x2 - 6, 17, z2 - 4, 0xd6d2c6, { roof: 0x7a7a76 }); },
    '1,-3': (x1, z1, x2, z2) => { // the black-glass office tower: nearest tall building, 3 blocks up 3rd Ave
      cbox(x1 + 6, 0, z1 + 6, x2 - 6, 80, z2 - 6, 0x1e2329, { roof: 0x3a3e44 });
      cbox(x1 + 16, 80, z1 + 14, x2 - 10, 85, z2 - 14, 0xc8ccd0, { plain: true });
    },
    '1,-5': (x1, z1, x2, z2) => { // brick tower with a pyramid hat
      const cx = (x1 + x2) / 2, cz = (z1 + z2) / 2;
      cbox(x1 + 6, 0, z1 + 6, x2 - 6, 18, z2 - 6, 0x8a5444);
      cbox(cx - 17, 18, cz - 17, cx + 17, 112, cz + 17, 0x8a5242, { roof: 0x5a3a30 });
      meshAt(new THREE.ConeGeometry(24, 24, 4), 0x2a2c32, cx, 124, cz, Math.PI / 4);
      meshAt(new THREE.SphereGeometry(1.4, 8, 6), 0xff3a2a, cx, 137, cz);
    },
    '-1,-6': (x1, z1, x2, z2) => { // slim dark tower, pale corner fins, red/green lights at the top
      const cx = (x1 + x2) / 2, cz = (z1 + z2) / 2, s = 14, h = 165;
      cbox(cx - s, 0, cz - s, cx + s, h, cz + s, 0x252a31, { roof: 0x3a3e44 });
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) cbox(cx + a * s - 0.8, 0, cz + b * s - 0.8, cx + a * s + 0.8, h + 1, cz + b * s + 0.8, 0xdfe3e6, { plain: true });
      meshAt(new THREE.BoxGeometry(1.8, 6, 1.8), 0xff4040, cx - s, h + 3, cz + s); meshAt(new THREE.BoxGeometry(1.8, 6, 1.8), 0x40ff70, cx + s, h + 3, cz + s);
    },
    '0,-7': (x1, z1, x2, z2) => { cbox(x1 + 14, 0, z1 + 14, x2 - 14, 60, z2 - 14, 0x6a6e72, { roof: 0x5a5a58 }); },
  };
  for (let k = -34; k <= 34; k++) for (let j = -34; j <= 34; j++) {
    const bx1 = -2 + 80 * k, bz1 = -4 + 80 * j, bx2 = bx1 + 62, bz2 = bz1 + 62;
    const cx = (bx1 + bx2) / 2, cz = (bz1 + bz2) / 2; const d = Math.hypot(cx - 30, cz - 28);
    if (d > 2900) continue;
    if (Math.abs(cx - riverX(cz)) < 262) continue; // river + banks
    if (k === 0 && j === 0) continue; // our block
    const west5 = Math.abs(cx - 700) < 46, east5 = Math.abs(cx - 1410) < 46; // I-5 corridors
    flat(bx1, bz1, bx2, bz2, 0.08, (west5 || east5) ? 0x6f7a62 : 0x8f8d84);
    if (west5 || east5) continue;
    if (k === -1 && (j === 0 || j === -1)) continue; // across 4th: see buildFourthAve
    if (SPECIAL[k + ',' + j]) { SPECIAL[k + ',' + j](bx1, bz1, bx2, bz2); continue; }
    const ring = Math.max(Math.abs(k), Math.abs(j));
    const eastBank = cx > riverX(cz) + 262;
    let lo = 6, hi = 18, tower = 0;
    if (ring <= 2) { lo = 4; hi = 15; } // nearest tall building is 3 blocks away
    else if (eastBank) { lo = 5; hi = 15; tower = d < 1800 ? 0.03 : 0; }
    else if (cz < -150 && Math.abs(cx) < 1300) { lo = 14; hi = 45; tower = clamp(0.25 + (-cz - 300) / 2500, 0.2, 0.6); } // downtown, to the north
    else if (cx > 200 && cx < 760 && cz > 650 && cz < 2000) { lo = 10; hi = 30; tower = 0.45; } // South Waterfront towers
    else { lo = 6; hi = 22; tower = 0.06; }
    if (Math.abs(j) <= 2 && k >= 1 && !eastBank) { lo = 4; hi = 9; tower = 0; } // keep the elevator-lobby view east wide open, down to the river
    { const ux = Math.cos(0.21), uz = Math.sin(0.21), px = cx - 30, pz = cz - 28, al = px * ux + pz * uz; // sightline to Mount Hood (lobby window, 01 / 29 balconies)
      if (al > 0 && al < 3000 && Math.abs(px * uz - pz * ux) < 90 && !eastBank) { lo = 4; hi = 10; tower = 0; } }
    const lots = rng.int(1, 3);
    for (let n = 0; n < lots; n++) {
      const splitX = rng.chance(0.5);
      const a = n / lots, b = (n + 1) / lots;
      const x1 = splitX ? lerp(bx1, bx2, a) + 1 : bx1 + 1, x2 = splitX ? lerp(bx1, bx2, b) - 1 : bx2 - 1;
      const z1 = splitX ? bz1 + 1 : lerp(bz1, bz2, a) + 1, z2 = splitX ? bz2 - 1 : lerp(bz1, bz2, b) - 1;
      if (rng.chance(0.08) && ring > 1) continue; // parking lot
      let h = lo + rng.next() * (hi - lo);
      if (rng.chance(tower)) h = 50 + rng.next() * (cz < -600 ? 110 : 70);
      const col = rng.pick(PAL);
      const inset = h > 50 ? 4 : 0;
      cbox(x1 + inset, 0, z1 + inset, x2 - inset, h, z2 - inset, col, { roof: 0x5a5a58 });
      if (h > 40 && rng.chance(0.5)) cbox(x1 + inset + 6, h, z1 + inset + 6, x2 - inset - 6, h + 6, z2 - inset - 6, 0x6a6a68, { plain: true });
    }
  }
  // "Big Pink" downtown
  cbox(160, 0, -1340, 205, 166, -1290, 0xb47a72, { roof: 0x8a5a54 });
  cbox(-180, 0, -1100, -140, 140, -1060, 0x8a8f96, { roof: 0x5a5a58 });

  // ---- I-5: west-bank viaduct, the double-deck Marquam Bridge, east-bank viaduct ----
  const CON = 0xd4d2c8;
  const deckRun = (pts, w, thick) => { // pts: [x, y, z] path; boxes between points
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay, az] = pts[i], [bx, by, bz] = pts[i + 1];
      const steps = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 20));
      for (let s = 0; s < steps; s++) {
        const t0 = s / steps, t1 = (s + 1) / steps;
        const x0 = lerp(ax, bx, t0), x1 = lerp(ax, bx, t1), z0 = lerp(az, bz, t0), z1 = lerp(az, bz, t1), y = lerp(ay, by, (t0 + t1) / 2);
        const alongX = Math.abs(bx - ax) > Math.abs(bz - az);
        if (alongX) cbox(Math.min(x0, x1), y - thick, (z0 + z1) / 2 - w / 2, Math.max(x0, x1), y, (z0 + z1) / 2 + w / 2, CON, { plain: true });
        else cbox((x0 + x1) / 2 - w / 2, y - thick, Math.min(z0, z1), (x0 + x1) / 2 + w / 2, y, Math.max(z0, z1), CON, { plain: true });
      }
    }
  };
  deckRun([[700, 15, -3200], [700, 15, -40], [700, 15, 3200]], 26, 1.6); // west bank I-5
  deckRun([[1410, 15, -3200], [1410, 15, 3200]], 26, 1.6); // east bank I-5
  const marq = [[700, 15, 22], [790, 30, 22], [riverX(22) - 230, 42, 22], [riverX(22) + 230, 42, 22], [1330, 30, 22], [1410, 15, 22]];
  deckRun(marq, 24, 3.6); // upper deck
  deckRun(marq.map(([x, y, z]) => [x, y - 10, z]), 24, 3.2); // lower deck
  for (let z = -3200; z <= 3200; z += 70) for (const x of [700, 1410]) cbox(x - 2, 0, z - 2, x + 2, 13.4, z + 2, CON, { plain: true });
  for (let x = 760; x <= 1360; x += 95) { const y = x < 800 || x > 1330 ? 28 : 40; cbox(x - 3, 0, 9, x + 3, y, 14, CON, { plain: true }); cbox(x - 3, 0, 30, x + 3, y, 35, CON, { plain: true }); }
  // jammed traffic on the Marquam (as usual, plus zombies)
  const CARS = [0xcc3333, 0xeeeeee, 0x222222, 0x3355aa, 0x999999, 0xddcc44, 0x2a6a3a];
  for (let i = 0; i < 70; i++) {
    const x = lerp(800, 1320, rng.next()), z = 22 + (rng.next() < 0.5 ? -6 : 6) + (rng.next() - 0.5) * 6;
    cbox(x - 2.3, 42, z - 0.9, x + 2.3, 43.5, z + 0.9, rng.pick(CARS), { plain: true });
  }
  for (let i = 0; i < 140; i++) {
    const x = (rng.next() < 0.5 ? 700 : 1410) + (rng.next() - 0.5) * 18, z = lerp(-2600, 2600, rng.next());
    cbox(x - 0.9, 15, z - 2.3, x + 0.9, 16.5, z + 2.3, rng.pick(CARS), { plain: true });
  }
  // Hawthorne Bridge (north, green lift towers) and Tilikum Crossing (south, white cable-stayed)
  { const z = -980, a = riverX(z) - 230, b = riverX(z) + 230; cbox(a, 13, z - 8, b, 15, z + 8, 0x6a7a6a, { plain: true }); for (const x of [riverX(z) - 40, riverX(z) + 40]) cbox(x - 5, 0, z - 10, x + 5, 52, z + 10, 0x5a7a5a, { plain: true }); }
  { const z = 560, a = riverX(z) - 230, b = riverX(z) + 230; cbox(a, 20, z - 9, b, 22, z + 9, 0xe8e8e0, { plain: true }); for (const x of [riverX(z) - 80, riverX(z) + 80]) cbox(x - 3, 0, z - 2, x + 3, 58, z + 2, 0xf4f4ee, { plain: true }); }

  // ---- street level right outside: trees, abandoned cars, streetcar, the crowd at the front doors ----
  for (let i = 0; i < 700; i++) {
    const along = rng.chance(0.5); const k = rng.int(-6, 6), t = lerp(-480, 480, rng.next());
    const x = along ? -11 + 80 * k + (rng.chance(0.5) ? -8 : 8) : t, z = along ? t : -13 + 80 * k + (rng.chance(0.5) ? -8 : 8);
    if (x > -22 && x < 61 && z > -5 && z < 57 || x < 0 && x > -24 && z > -75 && z < 65) continue; // (4th Ave is dressed by hand)
    cbox(x - 0.2, 0, z - 0.2, x + 0.2, 2.5, z + 0.2, 0x5a4030, { plain: true });
    cbox(x - 2, 2.5, z - 2, x + 2, 6.5, z + 2, rng.pick([0x3e6a34, 0x4a7a3a, 0x355a2e]), { plain: true });
  }
  for (let i = 0; i < 90; i++) {
    const along = rng.chance(0.5); const k = rng.int(-5, 5), t = lerp(-400, 400, rng.next());
    const x = along ? -11 + 80 * k + (rng.next() - 0.5) * 9 : t, z = along ? t : -13 + 80 * k + (rng.next() - 0.5) * 9;
    if (x > -3 && x < 61 && z > -5 && z < 57 || x < 0 && x > -24 && z > -75 && z < 65) continue;
    const ax = along; const c = rng.pick(CARS);
    if (ax) cbox(x - 0.9, 0, z - 2.3, x + 0.9, 1.5, z + 2.3, c, { plain: true }); else cbox(x - 2.3, 0, z - 0.9, x + 2.3, 1.5, z + 0.9, c, { plain: true });
  }
  buildFourthAve(cbox, flat, tree);
  // SW 3rd Ave: a long double row of street trees running north toward downtown
  for (let z = -10; z > -900; z -= 11) for (const x of [61.5, 76.5]) if (rng.chance(0.85)) tree(x + (rng.next() - 0.5), z + (rng.next() - 0.5) * 3, 0.85 + rng.next() * 0.3);
  // Portland Streetcar tracks + one stalled car on Harrison
  flat(-400, 64.6, 600, 65.0, 0.12, 0x2a2a2a); flat(-400, 69.0, 600, 69.4, 0.12, 0x2a2a2a);
  cbox(110, 0.2, 64.0, 130, 3.4, 66.8, 0xd8641e, { plain: true, roof: 0xdddddd });
  // zombies wandering the streets
  for (let i = 0; i < 260; i++) {
    let x, z;
    if (i < 150) { if (i > 26) { rng.next(); rng.next(); rng.next(); continue; } x = -9 - rng.next() * 9; z = lerp(-60, 50, rng.next()); if (Math.abs(z - 5) < 5) z -= 14; } // a few stragglers on 4th: the front door is the way out
    else { x = lerp(-200, 260, rng.next()); z = lerp(-150, 250, rng.next()); if (x > -3 && x < 61 && z > -5 && z < 57) continue; }
    const c = rng.pick([0x3a3a4a, 0x5a3a2a, 0x2a4a5a, 0x6a6a6a, 0x7a2a2a, 0x2a2a2a]);
    cbox(x - 0.25, 0, z - 0.17, x + 0.25, 1.45, z + 0.17, c, { plain: true });
    cbox(x - 0.13, 1.45, z - 0.13, x + 0.13, 1.75, z + 0.13, 0x8a9a7a, { plain: true });
  }

  const fm = fac.build(CITY.facMat), pm = plain.build(CITY.plainMat);
  if (fm) root.add(fm); if (pm) root.add(pm);

  // ---- West Hills, the Cascade foothills, and Mount Hood ----
  const hill = (x, z, sx, sy, sz, col) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 10), new THREE.MeshBasicMaterial({ color: shade(col, 1, Math.hypot(x, z)) }));
    m.position.set(x, -sy * 0.15, z); m.scale.set(sx, sy, sz); root.add(m);
  };
  for (let i = 0; i < 9; i++) hill(-2300 - (i % 3) * 400, -4200 + i * 900, 900, 230 + (i * 37) % 90, 1100, 0x2f4a30);
  for (let i = 0; i < 12; i++) hill(4700 + (i % 4) * 250, -4400 + i * 800, 700, 70 + (i * 53) % 70, 900, 0x55677c);
  {
    const geo = new THREE.ConeGeometry(1500, 760, 32, 8);
    const pos = geo.attributes.position; const cols = [];
    const low = new THREE.Color(shade(0x3e4e68, 1, 2400)), snow = new THREE.Color(0xf6f8fb), mid = new THREE.Color(shade(0xa8b6c8, 1, 1800));
    for (let i = 0; i < pos.count; i++) {
      const t = (pos.getY(i) + 380) / 760; // 0 base .. 1 peak
      const ridge = Math.sin(Math.atan2(pos.getZ(i), pos.getX(i)) * 7) * 0.06;
      const c = t + ridge > 0.5 ? snow : t + ridge > 0.38 ? mid : low;
      cols.push(c.r, c.g, c.b);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    const hood = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true }));
    hood.position.set(5840, 330, 1240); root.add(hood); // ~12° off plan-east: seen from the lobby window and the 01 / 29 balconies
    CITY.hood = hood;
  }
  // ---- smoke columns (the apocalypse is going great) ----
  const smokeMat = new THREE.MeshBasicMaterial({ color: 0x4a4644, transparent: true, opacity: 0.32, depthWrite: false });
  for (const [x, z] of [[330, -950], [1750, -350], [-260, 820]]) {
    for (let i = 0; i < 9; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), smokeMat); s.position.set(x + i * i * 2.2, 10 + i * 22, z - i * 4); s.scale.setScalar(10 + i * 7); root.add(s); }
  }
  // ---- sky, sun, clouds ----
  {
    const geo = new THREE.SphereGeometry(9300, 32, 16); const pos = geo.attributes.position; const cols = [];
    const zen = new THREE.Color(0x6e9acb), hor = new THREE.Color(0xdbe5ee), gnd = new THREE.Color(0x9aa4a8);
    for (let i = 0; i < pos.count; i++) { const y = pos.getY(i) / 9300; const c = y > 0 ? hor.clone().lerp(zen, Math.pow(y, 0.6)) : gnd; cols.push(c.r, c.g, c.b); }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    const sky = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, depthWrite: false }));
    sky.renderOrder = -10; S.add(sky); CITY.sky = sky;
    const sun = new THREE.Mesh(new THREE.SphereGeometry(190, 16, 8), new THREE.MeshBasicMaterial({ color: 0xfff6dc, depthWrite: false }));
    sun.position.set(8400, 2600, 2200); sun.renderOrder = -9; S.add(sun); CITY.sun = sun;
    const cm = new THREE.MeshBasicMaterial({ color: 0xf4f6f8, transparent: true, opacity: 0.85, depthWrite: false });
    for (let i = 0; i < 16; i++) { const c = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 6), cm); const a = rng.next() * Math.PI * 2, r = 2500 + rng.next() * 4500; c.position.set(Math.cos(a) * r, 1400 + rng.next() * 900, Math.sin(a) * r); c.scale.set(500 + rng.next() * 700, 70 + rng.next() * 60, 300 + rng.next() * 400); c.renderOrder = -8; S.add(c); }
  }
}

// our own tower, minus the floor you are standing on (that one is real geometry)
function cityForFloor(f) {
  if (!CITY.scene) return;
  CITY.root.position.y = -flY(f);
  if (CITY.self) { CITY.root.remove(CITY.self); CITY.self.children.forEach((m) => m.geometry.dispose()); }
  const fac = new MeshBuilder(), plain = new MeshBuilder();
  const cbox = cityBoxFactory(fac, plain, CITY.shade);
  const b0 = flY(f) - 0.02, b1 = flY(f) + (f === 1 ? 5.7 : WALL_H); // the lobby lounge is two stories tall
  const seg = (r, y1, y2, col, roof) => {
    if (y2 <= b0 || y1 >= b1) { cbox(r[0], y1, r[1], r[2], y2, r[3], col, { roof, bottom: y1 >= b1 }); return; }
    if (y1 < b0) cbox(r[0], y1, r[1], r[2], b0, r[3], col, { roof, noTop: true });
    if (y2 > b1) cbox(r[0], b1, r[1], r[2], y2, r[3], col, { roof, bottom: true });
  };
  const Y3 = flY(3), Y4 = flY(4), TOP = flY(TOP_FLOOR) + FLOOR_H;
  seg([0, 0, 59, 55.5], 0, Y3, 0x6a5e56, 0x7a7a74); // podium: floors 1, MZ, 2
  if (b1 < Y3 + 0.1 || b0 > Y3) plain.floorQuad(17, 18.5, 48, 36.75, Y3 + 0.03, CITY.shade(0x4f7a3e, 1, 30)); // courtyard lawn (floor 2 roof)
  seg([17, 0, 56, 18.5], Y3, Y4, 0x8c9298, 0x6a6a68); // floor 3 under the amenity deck
  if (f !== 4) {
    const y = Y4 + 0.03, d = 30;
    plain.floorQuad(17, 0, 56, 18.5, y, CITY.shade(0xa89a88, 1, d)); // amenity deck pavers (floor 4)
    plain.floorQuad(21.6, 14, 28.4, 17.6, y + 0.02, CITY.shade(0x3ab0d0, 1, d)); // its hot tub
    plain.floorQuad(49.5, 5, 55.4, 12.5, y + 0.02, CITY.shade(0x4f7a3e, 1, d)); // its lawn
  }
  seg([0, 0, 17, 55.5], Y3, TOP, 0x8c9298, 0x6a6a68); // west wing
  seg([17, 36.75, 47, 55.5], Y3, TOP, 0x8c9298, 0x6a6a68); // south wing
  seg([47, 36.75, 59, 55.5], Y3, TOP - FLOOR_H, 0x8c9298, 0x6a6a68); // under the 15th-floor deck
  seg([3, 18, 13, 32], TOP, TOP + 4, 0x7a7a78, 0x5a5a58); // mechanical penthouse
  // everybody else's balconies stacked up the building (the ones on your floor are real geometry)
  const onTop = new Set(Object.values(F15_STACK));
  for (let ff = 5; ff <= TOP_FLOOR; ff++) for (const k in BAL_STACKS) {
    const B = BAL_STACKS[k]; if (ff === f || B.recessed || (ff === TOP_FLOOR && !onTop.has(k))) continue;
    const r = B.rect, d = B.door, y = flY(ff), t = 0.06, RC = 0x6a747c;
    cbox(r[0], y - 0.2, r[1], r[2], y, r[3], 0x8c9298, { plain: true, bottom: true });
    const horiz = Math.abs(d[1] - d[3]) < 0.01; // the door edge is the wall; rail the other three
    const wall = horiz ? (Math.abs(r[1] - d[1]) < 0.01 ? 'z1' : 'z2') : (Math.abs(r[0] - d[0]) < 0.01 ? 'x1' : 'x2');
    if (wall !== 'z1') cbox(r[0], y, r[1], r[2], y + 1.05, r[1] + t, RC, { plain: true });
    if (wall !== 'z2') cbox(r[0], y, r[3] - t, r[2], y + 1.05, r[3], RC, { plain: true });
    if (wall !== 'x1') cbox(r[0], y, r[1], r[0] + t, y + 1.05, r[3], RC, { plain: true });
    if (wall !== 'x2') cbox(r[2] - t, y, r[1], r[2], y + 1.05, r[3], RC, { plain: true });
  }
  const g = new THREE.Group();
  const fm = fac.build(CITY.facMat), pm = plain.build(CITY.plainMat);
  if (fm) g.add(fm); if (pm) g.add(pm);
  CITY.self = g; CITY.root.add(g);
}

function renderCity() {
  if (!CITY.scene) return;
  const cam = G.camera, cc = CITY.cam;
  cam.updateMatrixWorld();
  cc.position.copy(cam.position); cc.quaternion.copy(cam.quaternion);
  if (cc.fov !== cam.fov || cc.aspect !== cam.aspect) { cc.fov = cam.fov; cc.aspect = cam.aspect; cc.updateProjectionMatrix(); }
  renderer.render(CITY.scene, cc);
}

// ============================================================
//  FLOOR 15: clubhouse, restrooms, rooftop deck with a hot tub
// ============================================================
function furnishTop(F, rng) {
  const L = F.L;
  const mk = (rect) => {
    const m = mkMap(rect, 'N');
    return { F, u: null, plan: {}, tenant: 'normie', rng, W: m.W, D: m.D, m, placed: [], reserved: [], zones: [{ kind: 'living', r: [0, 0, m.W, m.D] }], spotsZ: [], spotsN: [], toW(r) { const a = m.f(r[0], r[1]), b = m.f(r[2], r[3]); return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])]; } };
  };
  const rooms = {}; for (const r of L.rooms) rooms[r.key] = r;
  for (const r of L.rooms) {
    const m = mkMap(r.rect, r.side); const p = m.f(m.du(r.at) + 1.2, -0.06), n = m.f(m.du(r.at) + 1.2, -1);
    F.signs.push({ text: r.label, x: p[0], z: p[1], y: 2.2, w: 1.2, h: 0.22, face: [n[0] - p[0], n[1] - p[1]], bg: '#2a2a2a', fg: '#e8d8a8' });
  }
  // clubhouse: bar, pool table, couches, big TV
  const cr = rooms.clubhouse.rect; let c = mk(cr);
  c.reserved.push([2.3, 0, 4.7, 1.6], [6.0, 2.6, 7.0, 5.0]); // hall door, deck doorway
  fb(c, [0.2, 5.8, 4.2, 6.5], 0, 1.05, 0x3a2a20, true); fb(c, [0.15, 5.75, 4.25, 6.55], 1.05, 1.1, 0x1a1a1a); // bar
  fb(c, [0.2, 7.6, 4.2, 7.95], 0, 2.1, 0x4a3426); for (let i = 0; i < 14; i++) fb(c, [0.3 + i * 0.27, 7.6, 0.42 + i * 0.27, 7.75], 1.15 + (i % 2) * 0.45, 1.45 + (i % 2) * 0.45, rng.pick([0x7a3a1a, 0x3a6a3a, 0xcfcfa0, 0x8a2a2a]));
  F.interact.push({ type: 'container', id: 'bar15', name: 'Clubhouse Bar', cat: 'bar', x: cr[0] + 2.2, z: cr[1] + 6.15, y: 1.1, r: 1.6 });
  fb(c, [3.0, 2.2, 5.4, 3.5], 0.7, 0.85, 0x1a6a3a, true, 0.85); fb(c, [2.95, 2.15, 5.45, 3.55], 0.82, 0.9, 0x4a2a1a);
  for (const [a, b] of [[3.05, 2.25], [5.2, 2.25], [3.05, 3.3], [5.2, 3.3]]) fb(c, [a, b, a + 0.15, b + 0.15], 0, 0.7, 0x3a2418);
  F.interact.push({ type: 'container', id: 'pool15', name: 'Pool Table', cat: 'pooltable', x: cr[0] + 4.2, z: cr[1] + 2.85, y: 0.9, r: 0.9 });
  put(c, c.zones[0], 'couch', { col: 0x5a4a6a }, ['v0']); put(c, c.zones[0], 'couch', { col: 0x5a4a6a }); put(c, c.zones[0], 'table', { col: 0x2a2a2a });
  put(c, c.zones[0], 'plant'); put(c, c.zones[0], 'plant');
  fb(c, [6.85, 4.9, 6.95, 7.2], 1.0, 2.2, 0x111111); glowB(c, [6.8, 5.0, 6.85, 7.1], 1.08, 2.12, 0x2a4a7a); // giant TV
  F.signs.push({ text: 'BRUNCH 10 AM', x: cr[0] + 6.79, z: cr[1] + 6.05, y: 1.6, w: 1.6, h: 0.3, face: [-1, 0], bg: '#2a4a7a', fg: '#ffffff' });
  for (let i = 0; i < 2; i++) { const x = lerp(cr[0], cr[2], (i + 0.5) / 2); for (const z of [cr[1] + 2, cr[1] + 6]) { F.gb.box(x - 0.5, WALL_H - 0.04, z - 0.5, x + 0.5, WALL_H - 0.01, z + 0.5, 0xfff0d0); F.lights.push({ x, z, y: WALL_H - 0.3, color: 0xffd8a0, intensity: 1.0 }); } }
  // restrooms
  c = mk(rooms.restroom.rect); c.reserved.push([0.6, 0, 2.4, 1.4]);
  put(c, c.zones[0], 'toilet', null, ['v1']); put(c, c.zones[0], 'toilet', null, ['v1']); put(c, c.zones[0], 'sink', null, ['u0', 'u1']);
  F.lights.push({ x: 38.5, z: 51.5, y: 2.5, color: 0xe0f0ff, intensity: 0.7, flicker: true });
  // ---- the deck ----
  const deck = (r) => ({ F, u: null, plan: {}, tenant: 'normie', rng, toW(q) { return [r[0] + q[0], r[1] + q[1], r[0] + q[2], r[1] + q[3]]; } });
  // hot tub (the rim keeps its occupants in; they never figured out the steps)
  const ht = [54, 49.8, 57.4, 53.2];
  F.pb.box(ht[0], 0, ht[1], ht[2], 0.62, ht[3], 0xd8d0c0);
  F.gb.box(ht[0] + 0.2, 0.62, ht[1] + 0.2, ht[2] - 0.2, 0.635, ht[3] - 0.2, 0x3ab0d0);
  F.collider(ht[0], ht[1], ht[2], ht[1] + 0.2, 0.62, 'furn'); F.collider(ht[0], ht[3] - 0.2, ht[2], ht[3], 0.62, 'furn');
  F.collider(ht[0], ht[1], ht[0] + 0.2, ht[3], 0.62, 'furn'); F.collider(ht[2] - 0.2, ht[1], ht[2], ht[3], 0.62, 'furn');
  F.interact.push({ type: 'hottub', name: 'Hot Tub', x: (ht[0] + ht[2]) / 2, z: ht[1] - 0.1, y: 0.7, r: 0.8 });
  F.signs.push({ text: 'HOT TUB · MAX 8', x: 55.7, z: 49.7, y: 0.4, w: 1.8, h: 0.22, face: [0, -1], bg: '#ffffff', fg: '#1a4a8a' });
  F.lights.push({ x: 55.7, z: 51.5, y: 0.8, color: 0x60d0ff, intensity: 0.9 });
  // lounge chairs along the east rail, umbrella tables, a grill, planters
  const d = deck([0, 0, 0, 0]);
  for (let i = 0; i < 5; i++) { const z = 37.6 + i * 2.0; F.collider(57.2, z, 58.7, z + 0.7, 0.35, 'furn'); lounger(F, 58.72, z, 0, 1); }
  for (const [x, z] of [[49.0, 50.0], [51.5, 53.6], [49.0, 53.8]]) {
    F.collider(x - 0.5, z - 0.5, x + 0.5, z + 0.5, 0.75, 'furn'); roundTop(F, x, z, 0.75, 0.52, 0xe4e2dc, 0x8a8e92, 'pGloss'); 
    parasol(F, x, z, rng.pick([0xb84a30, 0x3a74a8, 0xc8a840]));
  }
  fb(d, [50.8, 37.3, 52.2, 38.0], 0, 0.95, 0x2a2a2a, true); fb(d, [50.85, 37.35, 52.15, 37.95], 0.95, 1.0, 0x555555);
  F.interact.push({ type: 'container', id: 'grill15', name: 'BBQ Grill', cat: 'grill', x: 51.5, z: 37.65, y: 1.0, r: 0.7 });
  F.interact.push({ type: 'container', id: 'cooler15', name: 'Cooler', cat: 'cooler', x: 56.5, z: 54.6, y: 0.4, r: 0.4 });
  F.collider(56.1, 54.3, 56.9, 54.9, 0.45, 'furn'); coolerBox(F, 56.5, 54.6, true);
  for (const [x, z] of [[47.4, 48.0], [58.4, 55.0], [53.9, 37.2], [58.4, 47.0]]) { fb(d, [x - 0.35, z - 0.35, x + 0.35, z + 0.35], 0, 0.6, 0x7a6a5a, true, 0.6); greenery(F, x - 0.32, z - 0.32, x + 0.32, z + 0.32, 0.6, 0.85); }
  // daylight on the deck
  for (const [x, z] of [[50, 51], [55.5, 51], [56, 40], [52, 40], [56, 45.5]]) F.lights.push({ x, z, y: 2.6, color: 0xfff4e0, intensity: 1.5, sun: true });
  F.signs.push({ text: 'ROOFTOP DECK →', x: 53.43, z: 47.2, y: 2.25, w: 1.1, h: 0.22, face: [-1, 0], bg: '#1a5a1a', fg: '#ffffff' });
}
// ============================================================
//  FLOOR 4: resident lounge, restrooms, and the amenity deck on the podium roof
//  (pergola, the big hot tub, fire table, bocce court, a patch of lawn)
// ============================================================
function furnishDeck4(F, rng) {
  const L = F.L; const rooms = {}; for (const r of L.rooms) rooms[r.key] = r;
  const mk = (rect) => {
    const m = mkMap(rect, 'N');
    return { F, u: null, plan: {}, tenant: 'normie', rng, W: m.W, D: m.D, m, placed: [], reserved: [], zones: [{ kind: 'living', r: [0, 0, m.W, m.D] }], spotsZ: [], spotsN: [], toW(r) { const a = m.f(r[0], r[1]), b = m.f(r[2], r[3]); return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])]; } };
  };
  for (const r of L.rooms) {
    const m = mkMap(r.rect, r.side); const p = m.f(m.du(r.at) + 1.0, -0.06), n = m.f(m.du(r.at) + 1.0, -1);
    F.signs.push({ text: r.label, x: p[0], z: p[1], y: 2.2, w: 1.2, h: 0.22, face: [n[0] - p[0], n[1] - p[1]], bg: '#2a2a2a', fg: '#e8d8a8' });
  }
  // resident lounge: couches, a TV, a kitchenette, a long table
  let c = mk(rooms.lounge.rect); c.reserved.push([5.8, 6.9, 7, 9.9]); // hall door
  put(c, c.zones[0], 'counter', { col: 0x3a3a3a }); put(c, c.zones[0], 'fridge');
  put(c, c.zones[0], 'couch', { col: 0x4a5a6a }); put(c, c.zones[0], 'tv'); put(c, c.zones[0], 'plant'); put(c, c.zones[0], 'shelf', { name: 'Lending Library', cat: 'shelf' });
  c = { F, u: null, plan: {}, tenant: 'normie', rng, toW: (q) => q };
  fb(c, [9.6, 1.4, 13.6, 2.4], 0.72, 0.78, 0x5a3e28, true, 0.78); for (const [x, z] of [[9.7, 1.5], [13.4, 1.5], [9.7, 2.2], [13.4, 2.2]]) fb(c, [x, z, x + 0.1, z + 0.1], 0, 0.72, 0x2a2a2a);
  for (let i = 0; i < 4; i++) for (const z of [0.95, 2.85]) { const x = 10.0 + i * 0.95; F.collider(x - 0.2, z - 0.2, x + 0.2, z + 0.2, 0.47, 'furn'); roundTop(F, x, z, 0.47, 0.2, 0x2c2a2a, 0x5a5e62, 'pLeather'); }
  for (const [x, z] of [[3.5, 3], [3.5, 8], [12, 2.5]]) { F.gb.box(x - 0.5, WALL_H - 0.04, z - 0.5, x + 0.5, WALL_H - 0.01, z + 0.5, 0xfff0d0); F.lights.push({ x, z, y: WALL_H - 0.3, color: 0xffd8a0, intensity: 0.9 }); }
  F.interact.push({ type: 'container', id: 'lounge4', name: 'Lounge Coffee Station', cat: 'kitchen', x: 1.0, z: 1.0, y: 1.0, r: 0.8 });
  // restrooms
  c = mk(rooms.restroom.rect); c.reserved.push([1.6, 0, 4.8, 1.5]);
  put(c, c.zones[0], 'toilet', null, ['v1']); put(c, c.zones[0], 'toilet', null, ['v1']); put(c, c.zones[0], 'sink', null, ['u0', 'u1']); put(c, c.zones[0], 'sink', null, ['u0', 'u1']);
  F.lights.push({ x: 12.2, z: 20.2, y: 2.5, color: 0xe0f0ff, intensity: 0.7, flicker: true });
  // ---- the deck ----
  const d = { F, u: null, plan: {}, tenant: 'normie', rng, toW: (q) => q };
  const quad = (x1, z1, x2, z2, y, col) => F.db.floorQuad(x1, z1, x2, z2, y, col);
  // pergola over the west end: posts, beams, slats (only the posts are in the way)
  const pg = [19.2, 1.0, 25.2, 12.8];
  for (const x of [pg[0], pg[2] - 0.2]) for (let z = pg[1]; z <= pg[3] - 0.2 + 1e-6; z += (pg[3] - pg[1] - 0.2) / 3) fb(d, [x, z, x + 0.2, z + 0.2], 0, 2.6, 0x5a4030, true);
  for (const x of [pg[0], pg[2] - 0.2]) fb(d, [x - 0.05, pg[1], x + 0.25, pg[3]], 2.6, 2.75, 0x5a4030);
  for (let z = pg[1] + 0.2; z < pg[3]; z += 0.45) fb(d, [pg[0] - 0.3, z, pg[2] + 0.3, z + 0.08], 2.75, 2.85, 0x6a4a34);
  // long outdoor dining tables under it, benches either side
  for (const z of [3.2, 7.6]) {
    fb(d, [20.6, z, 23.8, z + 1.0], 0.72, 0.78, 0x7a5a3a, true, 0.78); fb(d, [21.0, z + 0.4, 23.4, z + 0.6], 0, 0.72, 0x2a2a2a);
    for (const bz of [z - 0.55, z + 1.15]) fb(d, [20.8, bz, 23.6, bz + 0.4], 0, 0.45, 0x5a4030, true, 0.45);
  }
  // the hot tub: long, blue, warm, occupied
  const ht = [21.6, 14.0, 28.4, 17.6];
  F.pb.box(ht[0], 0, ht[1], ht[2], 0.62, ht[3], 0xd8d0c0);
  F.gb.box(ht[0] + 0.25, 0.62, ht[1] + 0.25, ht[2] - 0.25, 0.635, ht[3] - 0.25, 0x3ab0d0);
  F.collider(ht[0], ht[1], ht[2], ht[1] + 0.25, 0.62, 'furn'); F.collider(ht[0], ht[3] - 0.25, ht[2], ht[3], 0.62, 'furn');
  F.collider(ht[0], ht[1], ht[0] + 0.25, ht[3], 0.62, 'furn'); F.collider(ht[2] - 0.25, ht[1], ht[2], ht[3], 0.62, 'furn');
  fb(d, [ht[2], 15.2, ht[2] + 0.5, 16.4], 0, 0.3, 0xc8c0b0, true, 0.3); // the steps nobody figured out
  F.interact.push({ type: 'hottub', name: 'Hot Tub', x: (ht[0] + ht[2]) / 2, z: ht[1] - 0.1, y: 0.7, r: 1.2 });
  F.signs.push({ text: 'HOT TUB · MAX 10', x: 25, z: ht[1] - 0.01, y: 0.4, w: 2.0, h: 0.22, face: [0, -1], bg: '#ffffff', fg: '#1a4a8a' });
  F.lights.push({ x: 25, z: 15.8, y: 0.8, color: 0x60d0ff, intensity: 0.9 });
  // fire table with a sectional around it
  fb(d, [32.4, 5.2, 35.0, 6.4], 0, 0.45, 0x4a4a4a, true, 0.45); F.gb.box(32.7, 0.45, 5.5, 34.7, 0.47, 6.1, 0xff8a30); F.lights.push({ x: 33.7, z: 5.8, y: 0.8, color: 0xff9a40, intensity: 0.7, flicker: true });
  const sect = (r) => { fb(d, r, 0, 0.42, 0x8a8a84, true, 0.42); };
  sect([31.2, 3.4, 36.2, 4.2]); sect([31.2, 4.2, 32.0, 7.6]); sect([35.4, 4.2, 36.2, 7.6]);
  // a second seating cluster by the tub
  for (const [x, z] of [[31.0, 13.0], [33.4, 13.0], [31.0, 15.6], [33.4, 15.6]]) { fb(d, [x - 0.4, z - 0.4, x + 0.4, z + 0.4], 0, 0.4, 0xeeeeee, true, 0.4); fb(d, [x - 0.4, z + 0.3, x + 0.4, z + 0.4], 0.4, 0.8, 0xeeeeee); }
  F.collider(31.8, 14.0, 32.6, 14.8, 0.55, 'furn'); roundTop(F, 32.2, 14.4, 0.55, 0.42, 0xe4e2dc, 0x8a8e92, 'pGloss'); 
  // bocce court: sand, a low timber border (you can step over it), and the balls where the game stopped
  const bc = [37.0, 5.2, 47.0, 8.4];
  quad(bc[0], bc[1], bc[2], bc[3], 0.014, 0xc8b48a);
  for (const r of [[bc[0], bc[1], bc[2], bc[1] + 0.15], [bc[0], bc[3] - 0.15, bc[2], bc[3]], [bc[0], bc[1], bc[0] + 0.15, bc[3]], [bc[2] - 0.15, bc[1], bc[2], bc[3]]]) fb(d, r, 0, 0.2, 0x6a4a30, true, 0.2);
  for (let i = 0; i < 8; i++) { const x = lerp(39, 46, rng.next()), z = lerp(5.6, 8.0, rng.next()), s = 0.055; fb(d, [x - s, z - s, x + s, z + s], 0, 0.11, i < 4 ? 0xaa2222 : 0x2244aa); }
  fb(d, [44.6, 6.7, 44.65, 6.75], 0, 0.04, 0xeeeeee); // the pallino
  F.interact.push({ type: 'bocce', name: 'Bocce Court', x: 42, z: 6.8, y: 0.3, r: 1.5 });
  F.signs.push({ text: 'BOCCE', x: 42, z: bc[1] - 0.05, y: 0.9, w: 0.7, h: 0.18, face: [0, -1], bg: '#1a3a1a', fg: '#ffffff' });
  fb(d, [41.9, 4.8, 42.1, 4.9], 0, 0.9, 0x2a2a2a);
  // lawn in the east end
  quad(49.5, 5.0, 55.4, 12.5, 0.013, 0x4f7a3e);
  // planters along the rails, and the grill station
  for (let x = 19.5; x < 55; x += 4.5) { fb(d, [x, 0.2, x + 1.6, 0.8], 0, 0.6, 0x5a5a58, true, 0.6); greenery(F, x + 0.05, 0.25, x + 1.55, 0.75, 0.6, 0.55); }
  for (const z of [3, 9, 15]) { fb(d, [55.2, z, 55.8, z + 1.6], 0, 0.6, 0x5a5a58, true, 0.6); greenery(F, 55.25, z + 0.05, 55.75, z + 1.55, 0.6, 0.55); }
  fb(d, [40.0, 17.4, 43.0, 18.1], 0, 0.95, 0x2a2a2a, true); fb(d, [40.05, 17.45, 42.95, 18.05], 0.95, 1.0, 0x555555);
  F.interact.push({ type: 'container', id: 'grill4', name: 'BBQ Grill', cat: 'grill', x: 41.5, z: 17.6, y: 1.0, r: 0.9 });
  F.collider(44.0, 17.4, 44.8, 18.0, 0.45, 'furn'); coolerBox(F, 44.4, 17.7, true);
  F.interact.push({ type: 'container', id: 'cooler4', name: 'Cooler', cat: 'cooler', x: 44.4, z: 17.7, y: 0.45, r: 0.4 });
  // lounge chairs facing the courtyard
  for (let i = 0; i < 5; i++) { const x = 30.5 + i * 1.6; if (x > 38 && x < 40) continue; F.collider(x, 16.9, x + 0.7, 18.3, 0.35, 'furn'); lounger(F, x, 16.85, 1, 0); }
  // daylight on the deck
  for (const [x, z] of [[22, 6], [28, 10], [34, 6], [40, 12], [46, 6], [52, 10], [25, 16]]) F.lights.push({ x, z, y: 2.6, color: 0xfff4e0, intensity: 1.3, sun: true });
  F.signs.push({ text: 'AMENITY DECK →', x: 16.93, z: 10.5, y: 2.35, w: 1.1, h: 0.2, face: [-1, 0], bg: '#1a5a1a', fg: '#ffffff' });
}
function spawnDeck4(F, rng) {
  const Z = (x, z, type, name) => spawnEnt(F, { kind: 'zombie', type: type || rng.weighted(TENANT_WEIGHTS), male: rng.chance(0.5), x, z, name, seed: rng.int(1, 1e9) });
  for (let i = 0; i < rng.int(2, 4); i++) Z(lerp(22.6, 27.4, rng.next()), lerp(14.8, 16.8, rng.next())); // still in the hot tub
  for (let i = 0; i < rng.int(1, 2); i++) Z(lerp(38, 46, rng.next()), lerp(5.7, 7.9, rng.next()), 'normie'); // mid bocce match
  for (let i = 0; i < rng.int(3, 5); i++) Z(lerp(26, 54, rng.next()), lerp(2, 13, rng.next()));
  for (let i = 0; i < rng.int(1, 3); i++) Z(lerp(1, 6, rng.next()), lerp(1, 10, rng.next())); // lounge
}
function spawnTopFloor(F, rng) {
  const Z = (x, z, type, name) => { const e = spawnEnt(F, { kind: 'zombie', type: type || rng.weighted(TENANT_WEIGHTS), male: rng.chance(0.5), x, z, name, seed: rng.int(1, 1e9) }); return e; };
  Z(55.0, 51.0, 'egirl', 'Resident'); Z(56.4, 52.2, 'normie', 'Resident'); if (rng.chance(0.6)) Z(55.2, 52.4, 'student');
  for (let i = 0; i < rng.int(3, 5); i++) Z(lerp(48, 53, rng.next()), lerp(48.5, 55, rng.next()));
  for (let i = 0; i < rng.int(1, 3); i++) Z(lerp(54.2, 58.3, rng.next()), lerp(38, 46.5, rng.next()));
  for (let i = 0; i < rng.int(2, 4); i++) Z(lerp(40.8, 46.2, rng.next()), lerp(48.5, 54.5, rng.next()), 'normie');
}

// ============================================================
//  ELEVATORS: 4 cars in two banks facing a lobby by Stairwell A
// ============================================================
const ELEV_CARS = [
  { rect: [10.5, 12.25, 12.0, 13.75], door: [12.0, 12.5, 12.0, 13.5], out: 1 },
  { rect: [10.5, 13.75, 12.0, 15.25], door: [12.0, 14.0, 12.0, 15.0], out: 1 },
  { rect: [17.0, 12.25, 18.5, 13.75], door: [17.0, 12.5, 17.0, 13.5], out: -1 },
  { rect: [17.0, 13.75, 18.5, 15.25], door: [17.0, 14.0, 17.0, 15.0], out: -1 },
];
function elevInit() {
  const r = new RNG(G.building.seed * 7 + 3);
  G.elev = { cars: ELEV_CARS.map(() => ({ floor: r.pick(FLOORS), coming: null, openT: 0 })), ride: null };
}
function floorName(f) { return f === 1 ? 'Ground Floor (Lobby · Gym · Front Door)' : f === MZ ? 'Mezzanine (Leasing Office · Package Lockers)' : f === TOP_FLOOR ? `Floor ${f} (Clubhouse · Hot Tub)` : f === 4 ? 'Floor 4 (Amenity Deck · Lounge)' : 'Floor ' + f; }
function paintElevators(F) {
  F.elevDoors = []; F.elevDisp = [];
  ELEV_CARS.forEach((c, i) => {
    F.paint(c.rect, 'elev' + i, { wall: 0x2a221e, floor: 0xe0b48c, kind: 'penny', elev: i, ceil: 0x2a2624 });
    const [x1, z1, x2, z2] = c.door;
    F.opening(x1, z1, x2, z2, { kind: 'elev', elev: i, key: 'elev' + i + '_' + F.num, label: 'Elevator ' + (i + 1) });
  });
}
function elevDecor(F) {
  ELEV_CARS.forEach((c, i) => {
    const [x1, z1, x2, z2] = c.rect; const cz = (z1 + z2) / 2, dx = c.door[0], o = c.out;
    // deep forest-green portal around the door (lobby side), floor number plaque, display above
    const fx0 = Math.min(dx, dx + o * 0.06), fx1 = Math.max(dx, dx + o * 0.06);
    F.pb.box(fx0, 0, c.door[1] - 0.2, fx1, 2.32, c.door[1], ELEV_GREEN);
    F.pb.box(fx0, 0, c.door[3], fx1, 2.32, c.door[3] + 0.2, ELEV_GREEN);
    F.pb.box(fx0, 2.12, c.door[1] - 0.2, fx1, 2.32, c.door[3] + 0.2, ELEV_GREEN);
    F.signs.push({ text: flLabel(F.num), x: dx + o * 0.065, z: c.door[3] + 0.1, y: 1.62, w: 0.12, h: 0.12, face: [o, 0], bg: '#141414', fg: '#f0f0f0' });
    const cv = document.createElement('canvas'); cv.width = 128; cv.height = 64;
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.21), new THREE.MeshBasicMaterial({ map: tex }));
    m.position.set(dx + o * 0.075, 2.45, cz); m.lookAt(dx + o * 2, 2.45, cz); F.group.add(m);
    F.elevDisp[i] = { cv, tex, last: null };
    // car interior: panel, handrail, light
    const bx = o > 0 ? x1 : x2;
    F.pb.box(Math.min(bx, bx + o * 0.04), 0.9, cz - 0.16, Math.max(bx, bx + o * 0.04), 1.55, cz + 0.16, 0x8a8e94);
    for (let k = 0; k < 8; k++) F.gb.box(Math.min(bx + o * 0.04, bx + o * 0.05), 0.98 + (k >> 1) * 0.13, cz - 0.1 + (k & 1) * 0.12, Math.max(bx + o * 0.04, bx + o * 0.05), 1.06 + (k >> 1) * 0.13, cz - 0.02 + (k & 1) * 0.12, 0xffe8a0);
    F.pb.box(Math.min(bx, bx + o * 0.08), 0.95, z1 + 0.15, Math.max(bx, bx + o * 0.08), 1.0, z2 - 0.15, 0xc8c8c8);
    F.gb.box(x1 + 0.4, WALL_H - 0.03, z1 + 0.4, x2 - 0.4, WALL_H - 0.01, z2 - 0.4, 0xfff4e0, 0.5, false);
    F.interact.push({ type: 'elevpanel', car: i, name: 'Elevator ' + (i + 1) + ' Panel', x: bx + o * 0.15, z: cz, y: 1.2, r: 0.35 });
    F.lights.push({ x: (x1 + x2) / 2, z: cz, y: 2.4, color: 0xfff0d8, intensity: 0.7, gen: true }); // the elevators run on the building's generator
  });
  // call buttons, one per bank, on the pier between its two doors
  for (const [bank, x, o] of [[0, 12.0, 1], [1, 17.0, -1]]) {
    F.pb.box(Math.min(x, x + o * 0.03), 1.0, 13.62, Math.max(x, x + o * 0.03), 1.3, 13.88, 0x9a9a9a);
    F.gb.box(Math.min(x + o * 0.03, x + o * 0.045), 1.18, 13.7, Math.max(x + o * 0.03, x + o * 0.045), 1.24, 13.8, 0xffaa33);
    F.gb.box(Math.min(x + o * 0.03, x + o * 0.045), 1.06, 13.7, Math.max(x + o * 0.03, x + o * 0.045), 1.12, 13.8, 0xffaa33);
    F.interact.push({ type: 'elevcall', bank, name: 'Call Elevator', x: x + o * 0.1, z: 13.75, y: 1.15, r: 0.3 });
  }
  F.lights.push({ x: 14.5, z: 13.75, y: 2.5, color: 0xe4ecff, intensity: 1.0 });
  // ceiling cassette A/C unit (the lobby's one feature that still works)
  F.pb.box(13.9, WALL_H - 0.03, 13.15, 15.1, WALL_H - 0.005, 14.35, 0xdcdcd6, 0.5, false); F.pb.box(14.15, WALL_H - 0.04, 13.4, 14.85, WALL_H - 0.03, 14.1, 0x8a8a84, 0.5, false);
  updateElevDisplays(F, true);
}
function makeElevDoor(F, o, d) {
  const horiz = Math.abs(o.z1 - o.z2) < 0.01; const len = horiz ? o.x2 - o.x1 : o.z2 - o.z1;
  const pivot = new THREE.Group(); pivot.position.set(o.x1, 0, o.z1);
  const mat = lam(ELEV_GREEN), smat = lam(ELEV_SALMON);
  // green panels with a salmon band at the meeting edge (two panels together read as a salmon stripe down the middle)
  const mk = (side) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(horiz ? len / 2 : 0.05, 2.12, horiz ? 0.05 : len / 2), mat); pivot.add(m);
    const bw = len * 0.13, off = (len / 4 - bw / 2) * side;
    const s = new THREE.Mesh(new THREE.BoxGeometry(horiz ? bw : 0.056, 2.12, horiz ? 0.056 : bw), smat);
    s.position.set(horiz ? off : 0, 0, horiz ? 0 : off); m.add(s);
    return m;
  };
  const door = {
    kind: 'elev', elev: d.elev, key: d.key, label: d.label, pivot, panels: [mk(1), mk(-1)], horiz, len, x1: o.x1, z1: o.z1, x2: o.x2, z2: o.z2,
    cx: (o.x1 + o.x2) / 2, cz: (o.z1 + o.z2) / 2, sign: 1, open: false, locked: true, broken: false, hp: 1e9, ang: 0,
    col: { x1: o.x1 - (horiz ? 0 : 0.06), z1: o.z1 - (horiz ? 0.06 : 0), x2: o.x2 + (horiz ? 0 : 0.06), z2: o.z2 + (horiz ? 0.06 : 0), h: WALL_H, tag: 'door' },
  };
  F.dyn.add(pivot); F.doors.push(door); F.elevDoors[d.elev] = door;
  F.interact.push({ type: 'door', door, name: d.label, x: door.cx, z: door.cz, y: 1.1, r: 0.6 });
  placeElevPanels(door, 0);
}
function placeElevPanels(d, f) {
  const q = d.len / 4, s = f * d.len / 2 * 0.94, a = q - s, b = 3 * q + s;
  d.panels[0].position.set(d.horiz ? a : 0, 1.06, d.horiz ? 0 : a);
  d.panels[1].position.set(d.horiz ? b : 0, 1.06, d.horiz ? 0 : b);
}
function updateElevDisplays(F, force) {
  if (!F.elevDisp) return;
  G.elev.cars.forEach((c, i) => {
    const D = F.elevDisp[i]; if (!D) return;
    let txt, arrow = '';
    if (c.coming) { const t = clamp(c.coming.t / c.coming.dur, 0, 1); txt = flLabel(flBetween(c.coming.from, c.coming.to, t)); arrow = c.coming.to > c.coming.from ? '▲' : '▼'; }
    else if (G.elev.ride && G.elev.ride.car === i && G.elev.ride.phase === 'moving') { const R = G.elev.ride; txt = flLabel(R.shown || F.num); arrow = R.next > F.num ? '▲' : '▼'; }
    else txt = flLabel(c.floor);
    const key = arrow + txt; if (!force && D.last === key) return; D.last = key;
    const g = D.cv.getContext('2d'); g.fillStyle = '#111'; g.fillRect(0, 0, 128, 64);
    g.fillStyle = '#ff7a1a'; g.font = 'bold 40px monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(arrow + txt, 64, 34);
    D.tex.needsUpdate = true;
  });
}
const flBetween = (a, b, t) => FLOORS[Math.round(lerp(FLOORS.indexOf(a), FLOORS.indexOf(b), t))];
const inRect = (x, z, r, pad = 0) => x > r[0] - pad && x < r[2] + pad && z > r[1] - pad && z < r[3] + pad;
function playerInCar(i) { const P = G.player; return inRect(P.x, P.z, ELEV_CARS[i].rect, 0.05); }
function entInDoorway(F, i) {
  const d = F.elevDoors[i]; const r = [d.col.x1 - 0.3, d.col.z1 - 0.3, d.col.x2 + 0.3, d.col.z2 + 0.3];
  if (inRect(G.player.x, G.player.z, r)) return G.player;
  return ENT.list.find((e) => !e.dead && inRect(e.x, e.z, r)) || null;
}
function spawnCarZombies(F, i, n) {
  const c = ELEV_CARS[i]; const r = c.rect; const P = G.player;
  for (let k = 0; k < n; k++) {
    const e = spawnEnt(F, { kind: 'zombie', type: R.weighted(TENANT_WEIGHTS), male: R.chance(0.5), x: lerp(r[0] + 0.3, r[2] - 0.3, Math.random()), z: lerp(r[1] + 0.3, r[3] - 0.3, Math.random()), seed: (Math.random() * 1e9) | 0 });
    e.rot = c.out > 0 ? Math.PI / 2 : -Math.PI / 2; e.state = 'investigate'; e.tx = P.x; e.tz = P.z; e.alertT = 10;
  }
}
function spawnLobbyZombies(F, i, n) {
  const c = ELEV_CARS[i]; const P = G.player;
  for (let k = 0; k < n; k++) {
    const x = c.door[0] + c.out * (0.9 + Math.random() * 2.4), z = lerp(c.door[1] - 1.2, c.door[3] + 1.2, Math.random());
    const e = spawnEnt(F, { kind: 'zombie', type: R.weighted(TENANT_WEIGHTS), male: R.chance(0.5), x, z, seed: (Math.random() * 1e9) | 0 });
    e.rot = c.out > 0 ? -Math.PI / 2 : Math.PI / 2; e.state = 'chase'; e.target = P; e.tx = P.x; e.tz = P.z; e.alertT = 10;
  }
}
function elevOpen(F, i, arrivedFromElsewhere) {
  const d = F.elevDoors[i]; if (!d) return;
  Audio.door_(d, () => Audio.ding(), { y: 2.2, gain: 1.6, max: 45 }); d.open = true; G.elev.cars[i].openT = 9; makeNoise(d.cx, d.cz, 12);
  if (arrivedFromElsewhere && Math.random() < 0.5) {
    const n = 7 + R.int(0, 4); spawnCarZombies(F, i, n);
    logMsg(`Elevator ${i + 1} opens. ${n} zombies inside.`, 'bad');
  } else if (arrivedFromElsewhere) logMsg(`Elevator ${i + 1} opens. Empty.`, 'info');
}

// call button
function elevCall(F, bank) {
  const ids = bank === 0 ? [0, 1] : [2, 3]; const cars = G.elev.cars;
  Audio.click();
  if (ids.some((i) => cars[i].floor === F.num && F.elevDoors[i].open && !cars[i].coming)) { logMsg('The doors are already open.', 'info'); return; }
  if (ids.some((i) => cars[i].coming)) { logMsg('Already on its way.', 'info'); return; }
  const free = ids.filter((i) => !(G.elev.ride && G.elev.ride.car === i));
  if (!free.length) return;
  free.sort((a, b) => Math.abs(cars[a].floor - F.num) - Math.abs(cars[b].floor - F.num));
  const i = free[0], c = cars[i];
  if (c.floor === F.num) { elevOpen(F, i, false); return; }
  c.coming = { t: 0, from: c.floor, to: F.num, dur: clamp(Math.abs(c.floor - F.num) * 0.9, 2.5, 12), floorNum: F.num };
  logMsg(`Elevator ${i + 1} is on ${flName(c.floor)} and on its way.`, 'info');
}
// panel inside the car
function elevPanel(F, i) {
  if (!playerInCar(i)) { logMsg('You need to be inside the elevator to use the panel.', 'info'); return; }
  const R0 = G.elev.ride; const opts = [];
  if (R0 && R0.car === i && R0.target !== F.num) opts.push({ t: `▶ Continue to ${floorName(R0.target)}`, fn: () => elevGo(F, i, R0.target) });
  for (const f of FLOORS) if (f !== F.num) opts.push({ t: floorName(f), fn: () => elevGo(F, i, f) });
  opts.push({ t: F.elevDoors[i].open ? 'Hold the doors open' : 'Open the doors', fn: () => { G.elev.ride = null; F.elevDoors[i].open = true; G.elev.cars[i].openT = 12; } });
  showChoice(`<b>ELEVATOR ${i + 1}</b> — you are on ${floorName(F.num)}.<br><span style="opacity:.7">It may stop at other floors on the way.</span>`, opts);
}
function elevGo(F, i, target) {
  G.elev.ride = { car: i, target, phase: 'closing', t: 0 };
  F.elevDoors[i].open = false; Audio.click();
}

function updateElevators(F, dt) {
  if (!G.elev || !F.elevDoors) return;
  const cars = G.elev.cars;
  cars.forEach((c, i) => {
    if (c.coming) {
      if (c.coming.floorNum !== F.num) { c.floor = c.coming.to; c.coming = null; return; }
      c.coming.t += dt;
      if (c.coming.t >= c.coming.dur) { c.floor = c.coming.to; c.coming = null; elevOpen(F, i, true); }
    }
    const d = F.elevDoors[i];
    const riding = G.elev.ride && G.elev.ride.car === i;
    if (d.open && !riding && c.floor === F.num) {
      c.openT -= dt;
      if (c.openT <= 0 && !playerInCar(i)) { if (!entInDoorway(F, i)) d.open = false; else c.openT = 1; }
    }
  });
  const Rd = G.elev.ride;
  if (Rd) {
    const d = F.elevDoors[Rd.car], P = G.player;
    Rd.t += dt;
    if (Rd.phase === 'closing') {
      if (!playerInCar(Rd.car)) { G.elev.ride = null; return; } // you stepped out
      const blocker = entInDoorway(F, Rd.car);
      if (blocker && blocker !== P) {
        d.open = true;
        if (Rd.t > (Rd.bumpT || 0)) { Rd.bumpT = Rd.t + 2.5; logMsg('Something is blocking the doors.', 'info'); }
      } else d.open = false;
      if (!d.open && d.ang < 0.04) {
        const from = F.num, dir = Math.sign(Rd.target - from);
        // every floor gets ONE 80% roll (the first time an elevator passes it); a hit means a stop with zombies waiting
        const rolled = G.elev.rolled || (G.elev.rolled = {});
        Rd.stop = null;
        for (let f = flNext(from, dir); f !== Rd.target; f = flNext(f, dir)) {
          if (rolled[f]) continue;
          rolled[f] = true;
          if (Math.random() < 0.8) { Rd.stop = f; break; }
        }
        Rd.next = Rd.stop || Rd.target;
        Rd.dur = clamp(Math.abs(Rd.next - from) * 0.75, 1.6, 9); Rd.t = 0; Rd.phase = 'moving'; Rd.from = from; Rd.shown = from;
        Audio.tone(70, Rd.dur, 'sawtooth', 0.04, 10);
      }
    } else if (Rd.phase === 'moving') {
      P.shake = Math.max(P.shake || 0, 0.04);
      const shown = flBetween(Rd.from, Rd.next, clamp(Rd.t / Rd.dur, 0, 1));
      if (shown !== Rd.shown) { Rd.shown = shown; subtitle('', (Rd.next > Rd.from ? '▲ ' : '▼ ') + flLabel(shown), 0.9); Audio.click(); }
      if (Rd.t >= Rd.dur) elevArriveRide(F, Rd);
    } else if (Rd.phase === 'arriving' && Rd.t > 2 && !playerInCar(Rd.car)) G.elev.ride = null; // got off mid-trip

  }
  updateElevDisplays(F);
}
// swap the floor out from under the closed car, then open the doors
function elevArriveRide(F, Rd) {
  const i = Rd.car, to = Rd.next, P = G.player; const rect = ELEV_CARS[i].rect;
  const riders = ENT.list.filter((e) => !e.dead && (inRect(e.x, e.z, rect, 0.1) || (e.kind === 'npc' && e.follow && dist2(e.x, e.z, P.x, P.z) < 9)));
  riders.forEach((e) => (e.leaveWithPlayer = true));
  const data = riders.map((e) => {
    const o = { kind: e.kind, type: e.type, male: e.male, name: e.name, hp: e.hp, maxhp: e.maxhp, unit: e.unit, seed: e.seed, mood: e.mood, used: e.used, weapon: e.weapon, ammo: e.ammo, look: e.look, follow: e.follow, recruited: e.recruited, talked: e.talked, hostile: e.hostile };
    o.x = inRect(e.x, e.z, rect, 0.1) ? e.x : lerp(rect[0] + 0.3, rect[2] - 0.3, Math.random()); o.z = inRect(e.x, e.z, rect, 0.1) ? e.z : lerp(rect[1] + 0.3, rect[3] - 0.3, Math.random());
    return o;
  });
  F.state.ents = serializeEnts();
  const px = P.x, pz = P.z, yaw = P.yaw, pitch = P.pitch;
  loadFloor(to, null, null);
  P.x = px; P.z = pz; P.yaw = yaw; P.pitch = pitch;
  for (const o of data) { const e = spawnEnt(G.F, o); if (e.kind === 'zombie') { e.state = 'chase'; e.target = P; e.alertT = 10; } }
  G.elev.cars[i].floor = to;
  const F2 = G.F;
  const unplanned = Rd.stop === to && to !== Rd.target;
  setTimeout(() => {
    if (G.F !== F2) return;
    Audio.ding(); F2.elevDoors[i].open = true; G.elev.cars[i].openT = 9;
    if (unplanned) {
      const n = R.int(3, 6); spawnLobbyZombies(F2, i, n);
      subtitle('', `${flTitle(to)}. Unscheduled stop.`, 3);
      logMsg(`${n} zombies in the elevator lobby on ${flName(to)}.`, 'bad');
      setObjective(`Unscheduled stop: ${flName(to)}. Get back on the panel and keep going, or get off and fight.`);
    } else {
      G.elev.ride = null;
      floorArrival(to);
    }
    snapshotFloor();
  }, 600);
  Rd.phase = 'arriving'; Rd.t = 0;
}
