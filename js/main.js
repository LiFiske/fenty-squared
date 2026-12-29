'use strict';
// ============================================================
//  MAIN: renderer, game flow, intro, floor changes, loop
// ============================================================
let renderer, scene, clock;
const LIGHT_POOL = 3; // only for lights that move or flicker: the rest is baked, see realism.js

window.addEventListener('three-ready', init);

function init() {
  const host = $('game');
  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.autoClear = false;
  host.appendChild(renderer.domElement);
  scene = new THREE.Scene(); scene.background = null; scene.fog = new THREE.Fog(0x07080a, 14, 38);
  G.scene = scene; initMaterials();
  G.camera = new THREE.PerspectiveCamera(G.settings.fov, window.innerWidth / window.innerHeight, 0.05, 120);
  scene.add(G.camera);
  G.hemi = new THREE.HemisphereLight(0xe6edf4, 0x2c2e32, 0.85); scene.add(G.hemi);
  // light pool repositioned near the player every few frames
  G.lightPool = [];
  for (let i = 0; i < LIGHT_POOL; i++) { const l = new THREE.PointLight(0xffffff, 0, 10, 1.6); scene.add(l); G.lightPool.push(l); }
  G.firePool = []; for (let i = 0; i < 2; i++) { const l = new THREE.PointLight(0xff8a30, 0, 8, 1.5); l.userData.busy = false; scene.add(l); G.firePool.push(l); }
  // flashlight + muzzle flash ride on the camera
  G.flashlight = new THREE.SpotLight(0xfff4e0, 0, 22, 0.5, 0.45, 1.2); G.flashlight.position.set(0.2, -0.1, 0); G.camera.add(G.flashlight);
  G.flashlight.target.position.set(0.1, -0.15, -5); G.camera.add(G.flashlight.target);
  G.muzzle = new THREE.PointLight(0xffc870, 0, 9, 2); G.muzzle.position.set(0.2, -0.1, -0.8); G.camera.add(G.muzzle);
  initRealism();
  // viewmodel pass
  G.vmScene = new THREE.Scene(); G.vmCam = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.01, 10);
  G.vmHemi = new THREE.HemisphereLight(0xfff0dd, 0x3a3028, 1.6); G.vmScene.add(G.vmHemi); const dl = new THREE.DirectionalLight(0xffffff, 0.8); dl.position.set(1, 2, 1); G.vmScene.add(dl); G.vmSun = dl;
  G.vmRoot = new THREE.Group(); G.vmScene.add(G.vmRoot);
  G.vmMuzzle = new THREE.PointLight(0xffc870, 0, 3, 2); G.vmMuzzle.position.set(0.1, -0.1, -0.9); G.vmScene.add(G.vmMuzzle);

  Input.init(renderer.domElement);
  window.addEventListener('resize', onResize);
  document.addEventListener('mousedown', (e) => {
    if (G.state === 'play' && !Input.locked && !e.target.closest('.panel, .screen, button')) requestLock();
  });
  $('click-to-play').addEventListener('click', () => requestLock());
  buildCity();
  setupMenus();
  clock = new THREE.Clock();
  titleBackdrop();
  requestAnimationFrame(loop);
}
function onResize() {
  renderer.setSize(window.innerWidth, window.innerHeight);
  G.camera.aspect = G.vmCam.aspect = window.innerWidth / window.innerHeight;
  G.camera.updateProjectionMatrix(); G.vmCam.updateProjectionMatrix();
}
function requestLock() { Audio.init(); if (!G.noLock) Input.lock(renderer.domElement); $('click-to-play').classList.add('hidden'); }
function onPointerLockChange(locked) {
  if (locked) { $('click-to-play').classList.add('hidden'); return; }
  if (G.state === 'play' && !G.noLock) pauseGame();
}

// ---------------- menus ----------------
function setupMenus() {
  document.querySelectorAll('#screen-title [data-act]').forEach((b) => b.onclick = () => {
    Audio.init(); Audio.click();
    const a = b.dataset.act;
    if (a === 'new') showCharSelect();
    if (a === 'controls') showPop('title-pop', CONTROLS_HTML);
    if (a === 'about') showPop('title-pop', ABOUT_HTML);
  });
  document.querySelectorAll('#screen-char [data-act]').forEach((b) => b.onclick = () => {
    Audio.click();
    if (b.dataset.act === 'back') { $('screen-char').classList.add('hidden'); $('screen-title').classList.remove('hidden'); }
    if (b.dataset.act === 'start') startNewGame(G.selChar || 'veteran');
  });
  document.querySelectorAll('#screen-pause [data-act]').forEach((b) => b.onclick = () => {
    Audio.click(); const a = b.dataset.act;
    if (a === 'resume') resumeGame();
    if (a === 'controls') showPop('pause-pop', CONTROLS_HTML);
    if (a === 'settings') showPop('pause-pop', settingsHTML());
    if (a === 'quit') quitToTitle();
  });
  document.querySelectorAll('#screen-dead [data-act], #screen-win [data-act]').forEach((b) => b.onclick = () => {
    Audio.click(); const a = b.dataset.act;
    if (a === 'retry') retryFloor();
    if (a === 'quit') quitToTitle();
  });
}
function showCharSelect() {
  $('screen-title').classList.add('hidden'); $('screen-char').classList.remove('hidden');
  const grid = $('char-grid'); grid.innerHTML = '';
  G.selChar = 'veteran';
  for (const c of PLAYABLE) {
    const d = document.createElement('div'); d.className = 'char' + (c.open ? '' : ' locked') + (c.type === G.selChar ? ' sel' : '');
    d.innerHTML = `<div class="portrait">${c.icon}</div><div class="nm">${TENANTS[c.type].label.toUpperCase()}</div>`;
    d.onmouseenter = () => { $('char-info').innerHTML = `<b>${c.name}</b><br>${c.blurb}` + (c.open ? '' : '<br><i style="color:#ff8a7a">Locked — coming in a future update.</i>'); };
    d.onclick = () => { if (!c.open) { Audio.empty(); return; } G.selChar = c.type; Audio.click(); showCharSelect(); };
    grid.appendChild(d);
  }
  const c = PLAYABLE.find((p) => p.type === G.selChar); $('char-info').innerHTML = `<b>${c.name}</b><br>${c.blurb}`;
}
function pauseGame() { if (G.state !== 'play') return; G.state = 'paused'; G.pauseStamp = performance.now(); $('screen-pause').classList.remove('hidden'); $('pause-pop').classList.add('hidden'); }
function resumeGame() { $('screen-pause').classList.add('hidden'); G.state = 'play'; requestLock(); if (!Input.locked && !G.noLock) $('click-to-play').classList.remove('hidden'); }
function quitToTitle() {
  for (const id of ['screen-pause', 'screen-dead', 'screen-win', 'hud', 'panel-inv', 'panel-loot', 'panel-dialog', 'panel-choice', 'peephole', 'click-to-play']) $(id).classList.add('hidden');
  endCine(true); clearWreck(); clearStreet(); endRescue(); G.ending = null; dropFloors(); unloadFloor(); G.state = 'title'; Input.unlock(); $('screen-title').classList.remove('hidden'); titleBackdrop();
}

// ---------------- keys ----------------
function onKey(code) {
  if (['dialog', 'choice'].includes(G.state) && panelKey(code)) return;
  if (code === 'Escape') {
    if (['inv', 'loot', 'dialog'].includes(G.state)) { if (G.state === 'dialog') return; closePanels(); return; }
    if (G.state === 'paused') { if (performance.now() - (G.pauseStamp || 0) > 300) resumeGame(); return; }
    if (G.state === 'play') { Input.unlock(); pauseGame(); }
    return;
  }
  if ((code === 'KeyI' || code === 'Tab') && (G.state === 'play' || G.state === 'inv')) { if (G.state === 'inv') closePanels(); else openInventory(); return; }
  if (code === 'KeyE' && G.state === 'loot') { takeAllLoot(); return; }
}

// ---------------- new game / floors ----------------
function startNewGame(type) {
  requestLock();
  Audio.init(); Audio.ambienceStart();
  $('screen-char').classList.add('hidden');
  G.playerType = type; G.player = newPlayer(type);
  G.building = generateBuilding((Math.random() * 1e9) | 0);
  G.floorStates = {}; G.piles = {}; G.noises = []; G.flowT = 0; G.time = 0; G.ev = newEvents();
  G.seenFloors = new Set([13]); NEXT.dir = -1;
  G.stats = { kills: 0, shots: 0, saved: 0, looted: 0, start: performance.now(), punches: 0, flirts: 0 };
  G.introDone = false; G.ending = null; endRescue(); clearStreet(); G.vmRoot.visible = true; G.grapNext = 0; G.grapEnd = 0;
  clearWreck(); elevInit();
  showLoading('FLOOR 13', () => {
    loadFloor(13, null);
    refreshViewModel();
    startIntro();
  });
}
function showLoading(text, fn) {
  $('loading').classList.remove('hidden'); $('loading-text').textContent = text; $('loading-tip').textContent = R.pick(TIPS);
  setTimeout(() => { fn(); setTimeout(() => $('loading').classList.add('hidden'), 350); }, 60);
}
function unloadFloor() {
  endPeep(); endGrapple(true);
  if (!G.F) return;
  for (const e of ENT.list) G.F.dyn.remove(e.mesh);
  scene.remove(G.F.group); scene.remove(G.F.dyn);
  G.F.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); G.F.dyn.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); // shared shapes simply upload again when next drawn
  if (G.F.lvA) { G.F.lvA.dispose(); G.F.lvB.dispose(); }
  ENT.list = []; ENT.projectiles = []; ENT.particles = []; ENT.decals = []; ENT.gibs = []; ENT.fires = [];
  G.F = null; clearFires();
}
function loadFloor(f, arriveStair, companions) {
  dropFloors();
  G.drag = null; G.lookPiece = null;
  unloadFloor();
  G.floor = f;
  const F = buildFloor(f); G.F = F; useFloorLight(F);
  cityForFloor(f);
  scene.add(F.group); scene.add(F.dyn);
  const st = F.state;
  if (!st.visited) { initFloorLoot(F); }
  spawnFloorEntities(F); unstickEnts(F);
  // restore pickups
  const pk = st.pickups; st.pickups = []; for (const p of pk) dropPickup(F, p.item, p.x, p.z, p.y ? p.y - 0.1 : 0);
  st.visited = true;
  // place player
  const P = G.player;
  if (arriveStair) {
    const s = F.stairs[arriveStair]; P.x = s.arrive[0]; P.z = s.arrive[1];
    P.yaw = Math.atan2(-(s.look[0] - P.x), -(s.look[1] - P.z)); P.pitch = 0;
  }
  P.y = 0; P.vy = 0;
  // companions come along
  if (companions) for (const c of companions) {
    const e = spawnEnt(F, Object.assign({}, c, { x: P.x + (Math.random() - 0.5) * 0.6, z: P.z + (Math.random() - 0.5) * 0.6 }));
    e.follow = true; e.recruited = true; e.hiding = false;
  }
  G.flowT = 0; chuckScreen(F);
  updateHud(true);
}
function changeFloor(to, stairKey) {
  const F = G.F; const P = G.player;
  // companions within range travel with you
  const comps = ENT.list.filter((e) => e.kind === 'npc' && !e.dead && e.follow && dist2(e.x, e.z, P.x, P.z) < 14);
  comps.forEach((e) => (e.leaveWithPlayer = true));
  const compData = comps.map((e) => ({ kind: 'npc', type: e.type, male: e.male, name: e.name, hp: e.hp, maxhp: e.maxhp, unit: e.unit, seed: e.seed, mood: e.mood, used: e.used, weapon: e.weapon, ammo: e.ammo, talked: true, recruited: true }));
  F.state.ents = serializeEnts();
  $('fade').style.opacity = 1;
  Audio.door();
  setTimeout(() => {
    showLoading(flTitle(to), () => {
      loadFloor(to, stairKey, compData);
      $('fade').style.opacity = 0;
      floorArrival(to);
      snapshotFloor();
    });
  }, 500);
}
function floorArrival(f, again) { floorArrival_(f, again); if (G.rescue) rescueObjective(); }
function floorArrival_(f, again) { // again: you have been here before, so no announcement
  if (again) { setObjective(f === 1 ? frontDoorGoal() : (f === MZ ? 'One floor to go. ' : 'Get down to the front door. ') + openStairText(f) + ' The elevators also work.'); return; }
  const msgs = {
    15: 'Floor 15. Clubhouse and rooftop deck.',
    14: 'Floor 14.',
    12: 'Floor 12.',
    11: 'Floor 11.',
    10: 'Floor 10.',
    9: 'Floor 9.',
    8: 'Floor 8.',
    7: 'Floor 7.',
    6: 'Floor 6.',
    5: 'Floor 5.',
    4: 'Floor 4. The amenity deck is through the glass doors by the elevators. ',
    3: 'Floor 3.',
    2: 'Floor 2.',
    [MZ]: 'The mezzanine. Leasing office and package lockers. The lobby is one flight down.',
    1: 'Ground floor. The front doors are in the lobby, on the 4th Avenue side. They are chained.',
  };
  const ml = G.F && G.F.num === f ? moodLine(G.F) : '';
  if (msgs[f] || ml) subtitle('', [msgs[f], ml].filter(Boolean).join(' '), ml ? 8 : 5);
  if (f === 1) { setObjective(frontDoorGoal()); }
  else setObjective((f === MZ ? 'One floor to go. ' : 'Get down to the front door. ') + openStairText(f) + ' The elevators also work.');
}
function retryFloor() {
  $('screen-dead').classList.add('hidden');
  const snap = G.floorSnap;
  if (!snap) { quitToTitle(); return; }
  endCine(true); endRescue(); clearStreet(); G.ending = null; G.rescue = snap.rescue ? Object.assign({}, snap.rescue) : null; pileLoad(snap.piles); G.ev = JSON.parse(snap.ev); G.player = JSON.parse(JSON.stringify(snap.player)); G.floorStates = JSON.parse(JSON.stringify(snap.states));
  G.player.weapon = snap.wi >= 0 ? G.player.inv[snap.wi] || null : null; G.player.focus = null; G.player.search = null; G.player.reloadT = 0;
  // pickups lose their meshes in JSON; rebuild handled in loadFloor
  showLoading(flTitle(snap.floor), () => {
    loadFloor(snap.floor, null, snap.comps);
    const P = G.player; P.x = snap.px; P.z = snap.pz; P.yaw = snap.yaw; P.hp = Math.max(P.hp, 50);
    refreshViewModel(); G.state = 'play'; $('hud').classList.remove('hidden'); requestLock();
    if (snap.intro) { startIntro(true); return; } // died before the first scene was over: back to the knocking
    floorArrival(snap.floor);
  });
}
function snapshotFloor() {
  const P = G.player; const F = G.F; if (!F) return; saveNeighbours();
  F.state.ents = serializeEnts().filter((e) => !(e.kind === 'npc' && e.follow));
  const comps = ENT.list.filter((e) => e.kind === 'npc' && !e.dead && e.follow).map((e) => ({ kind: 'npc', type: e.type, male: e.male, name: e.name, hp: e.hp, maxhp: e.maxhp, unit: e.unit, seed: e.seed, mood: e.mood, used: e.used, weapon: e.weapon, ammo: e.ammo, talked: true, recruited: true }));
  const states = {};
  for (const k in G.floorStates) { const s = G.floorStates[k]; states[k] = { visited: s.visited, containers: s.containers, doors: s.doors, ents: s.ents, pickups: s.pickups.map((p) => ({ item: p.item, x: p.x, y: p.y, z: p.z })), decals: [], furn: s.furn, barrDone: s.barrDone }; }
  const pl = Object.assign({}, P, { focus: null, search: null, outlined: null, wind: null, blow: null, dash: null, clickT: -9, comboT: -9 });
  const wi = P.weapon ? P.inv.indexOf(P.weapon) : -1;
  G.floorSnap = { ev: JSON.stringify(Object.assign({}, G.ev, { pend: null })), rescue: saveRescue(), piles: pileSave(), floor: G.floor, player: JSON.parse(JSON.stringify(pl)), states: JSON.parse(JSON.stringify(states)), px: P.x, pz: P.z, yaw: P.yaw, comps, wi };
  G.floorSnap.player.weaponIdx = wi;
}

function playerDied(src) {
  G.state = 'dead'; Input.unlock();
  const who = src && src.kind === 'zombie' ? 'a zombie' + (src.name ? ' (' + src.name + ')' : '') : src && src.kind === 'npc' ? src.name : 'your injuries';
  if (src && src.kind === 'fall') $('dead-text').innerHTML = fallText(src);
  else $('dead-text').innerHTML = `You were killed by ${who} on ${flName(G.floor)}.`;
  setTimeout(() => $('screen-dead').classList.remove('hidden'), 900);
}
function winGame(how) { // how: 'helo' or the front door
  G.state = 'win'; Input.unlock();
  const t = Math.round((performance.now() - G.stats.start) / 1000);
  const alive = ENT.list.filter((e) => e.kind === 'npc' && !e.dead && e.follow).map((e) => e.name);
  const s = G.stats;
  $('win-text').innerHTML = `${how === 'helo' ? 'The helicopter took you off ' + (G.floor === TOP_FLOOR ? 'the roof' : 'the deck on floor ' + G.floor) + '.' : 'You made it out the front door. The National Guard got you off 4th Avenue.'}<br><br>
  <table><tr><td>Time</td><td>${Math.floor(t / 60)}m ${t % 60}s</td></tr><tr><td>Zombies put down</td><td>${s.kills}</td></tr><tr><td>Shots fired</td><td>${s.shots}</td></tr>
  <tr><td>Containers searched</td><td>${s.looted}</td></tr><tr><td>Punches thrown</td><td>${s.punches}</td></tr><tr><td>Flirt attempts</td><td>${s.flirts}</td></tr>
  <tr><td>Survivors with you</td><td>${alive.length ? alive.join(', ') : 'None'}</td></tr></table>`;
  $('screen-win').classList.remove('hidden');
}

// ============================================================
//  LIGHTS
// ============================================================
let _lightT = 0;
let _outFog = null;
function updateLights(dt) {
  if (!_outFog) _outFog = new THREE.Color(0xc6d1db);
  const F = G.F; if (!F) return; const P = G.player;
  updateMood(F, dt, F.moodSet !== true); F.moodSet = true;
  _lightT -= dt;
  if (_lightT <= 0) {
    _lightT = 0.25;
    const sorted = F.lights.filter((l) => l.pulse || l.em && l.flicker || l.gen && l.flicker).map((l) => ({ l, d: (l.x - P.x) ** 2 + (l.z - P.z) ** 2 + (l.nb ? (l.y - P.y - 1.7) ** 2 : 0) })).sort((a, b) => a.d - b.d).slice(0, LIGHT_POOL);
    G.lightPool.forEach((pl, i) => { const s = sorted[i]; if (!s) { pl.intensity = 0; pl.userData.src = null; return; } pl.userData.src = s.l; pl.position.set(s.l.x, s.l.y, s.l.z); pl.color.setHex(s.l.color); });
  }
  for (const pl of G.lightPool) {
    const s = pl.userData.src; if (!s) continue;
    let i = s.intensity * (s.window ? 0.8 : 1);
    if (s.flicker) i *= (Math.sin(G.time * 23 + s.x) > 0.7 || Math.random() < 0.04) ? 0.2 : 1;
    pl.intensity = i * 2.2 * lampLevel(F, s);
  }
  const rid = F.roomAt(P.x, P.z); const out = P.fall || P.vault || (G.ending && (G.ending.helo || P.x < 0.2)) ? 1 : rid && F.rooms[rid].outdoor ? 1 : 0;
  G.outT = lerp(G.outT || 0, out, Math.min(1, dt * 2));
  scene.fog.color.copy(_fogC).lerp(_outFog, G.outT); scene.fog.near = lerp(AIR.near, 60, G.outT); scene.fog.far = lerp(AIR.far, 400, G.outT);
  G.hemi.intensity = lerp(AIR.amb * 0.75, 2.2, G.outT); updateRealism(F, dt);
  G.flashlight.intensity = P.flash ? lerp(16, 6, clamp(AIR.amb / 0.6, 0, 1)) * beamFor(P)[0] : 0; if (P.flash) { const b = beamFor(P); G.flashlight.angle = b[1]; G.flashlight.distance = b[2]; }
  if (G.muzzleT > 0) { G.muzzleT -= dt; if (G.muzzleT <= 0) G.muzzle.intensity = 0; }
  G.vmMuzzle.intensity = G.muzzle.intensity * 0.5;
}

// ============================================================
//  TITLE BACKDROP (slowly rotating view of a hallway)
// ============================================================
function titleBackdrop() { G.titleAng = 0; }

// ============================================================
//  LOOP
// ============================================================
function drawFrame() {
  const u = REAL.u.uLVs.value; u.w = 0; renderer.toneMapping = THREE.NoToneMapping; renderer.clear(); renderCity(); renderer.clearDepth();
  u.w = G.F.lvA ? 1 : 0; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = nvOn() ? 1.45 * lerp(9, 1.1, clamp(AIR.amb / 0.8, 0, 1)) : 1.45; renderer.render(scene, G.camera); renderer.toneMappingExposure = 1.45;
}
function drawHands() { REAL.u.uLVs.value.w = 0; renderer.clearDepth(); renderer.render(G.vmScene, G.vmCam); }
function loop() {
  requestAnimationFrame(loop);
  const rdt = Math.min(0.05, clock.getDelta());
  const dt = ['play', 'peephole'].includes(G.state) ? worldDt(rdt) : rdt; // a solid hit stops the world for a moment
  if (['play', 'peephole'].includes(G.state) && G.F) {
    G.time += dt;
    updatePlayer(G.F, dt);
    updateEntities(G.F, dt);
    updateGore(G.F, dt); updateDoors(G.F, dt);
    updateElevators(G.F, dt);
    updateStairs(G.F, dt);
    if (!G.introDone) updateIntro(dt);
    updateWreck(dt); updateEvents(G.F, dt); updateAsks(G.F, dt); updateRescue(G.F, dt); if (STREET && STREET.todo.length) STREET.todo.shift()();
    if (G.ending) updateEnding(G.F, dt);
    if (G.state === 'play' && G.introDone && G.time - (G.snapT || 0) > 0 && !G.snapDone) { G.snapDone = true; }
    G.noises = G.noises.filter((n) => G.time - n.t < 1.5);
    if (G.introZombie && G.introZombie.dead && /Pete/.test(G.objective || '')) setObjective('Get to the ground floor. ' + openStairText(13));
    updateHud();
  } else if (G.state === 'dialog' || G.state === 'loot' || G.state === 'inv' || G.state === 'choice') {
    // world keeps slowly animating doors only (time paused for fairness)
    if (G.F) updateDoors(G.F, dt);
  }
  if (G.F && G.player) {
    updateCamera(rdt);
    updateLights(rdt);
    updateHurt(rdt);
    drawFrame();
    if (G.state !== 'peephole' && G.player.hp > 0 && !G.cine && !G.grapple && !G.player.peep) { drawHands(); }
  } else {
    renderer.clear();
  }
  updateSound(rdt);
  Input.consume();
}

// debug helpers (console)
window.DEBUG = {
  god() { G.godMode = !G.godMode; return G.godMode; },
  give(id, q) { invAdd({ id, qty: q || 1, mag: ITEMS[id].mag }); updateHud(true); },
  floor(n) { changeFloor(n, 'NW'); },
  mood(m, f) { moodOf(1); G.building.moods[f || G.floor] = m; changeFloor(f || G.floor, 'NW'); }, // normal, brownout, emergency, blackout, smoke
  nolock() { G.noLock = true; Input.dragLook = true; },
};
