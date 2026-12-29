'use strict';
const STEP_H = 0.25; // walk straight onto mattresses, rugs, low boxes
// ============================================================
//  PLAYER: movement, camera, combat, interaction, inventory
// ============================================================
const EYE = 1.62, PRAD = 0.3;

function newPlayer(type) {
  return {
    type, x: 0, z: 0, y: 0, vy: 0, yaw: 0, pitch: 0, hp: 100, maxhp: 100, stam: 100, kcal: 0, inv: [], weapon: null,
    grounded: true, crouch: false, bob: 0, atkCd: 0, kickCd: 0, shoveCd: 0, reloadT: 0, swingT: 0, recoil: 0, kickT: 0, shake: 0,
    stepT: 0, flash: false, focus: null, search: null, lastHurt: 0, frozen: false, perkGun: type === 'veteran' ? 1.25 : 1, perkKick: type === 'veteran' ? 0.6 : 0.4,
  };
}

// ---------------- inventory helpers ----------------
function invCount(id) { let n = 0; for (const s of G.player.inv) if (s.id === id) n += s.qty; return n; }
// ---- carrying: one melee weapon in your hands unless you find a backpack; pistols ride in hip holsters ----
const CARRY = { melee: [1, 4, 6], pistol: [2, 2, 2], long: [1, 2, 3] }; // [no backpack, backpack, military backpack]
function hasBackpack() { return packLevel() > 0; }
function carryKind(id) { const it = ITEMS[id]; if (!it) return null; if (it.cat === 'melee') return 'melee'; if (it.cat === 'gun') return id === 'handgun' ? 'pistol' : 'long'; return null; }
function carried(k) { return G.player.inv.filter((s) => carryKind(s.id) === k).length; }
function carryLimit(k) { return CARRY[k][packLevel()]; }
function canCarry(id) { const k = carryKind(id); return !k || carried(k) < carryLimit(k); }
function carryRefusal(id) {
  const k = carryKind(id), name = ITEMS[id].name;
  if (k === 'melee') return hasBackpack() ? 'Your backpack is full of weapons. Drop one to take the ' + name + '.' : 'Your hands are full. Find a backpack to carry more than one melee weapon, or drop yours.';
  if (k === 'pistol') return 'Both hip holsters are full.';
  return hasBackpack() ? 'You can\'t carry another long gun.' : 'You already have a long gun slung. A backpack would free up room.';
}
// Adds the item if you can carry it. Returns false (and says why) if you can't.
function tryTake(item, quiet) {
  if (!canCarry(item.id)) { if (!quiet) logMsg(carryRefusal(item.id), 'bad'); return false; }
  invAdd(item); return true;
}
function invAdd(item) {
  const P = G.player; const it = ITEMS[item.id];
  if (it.opens) { for (const k in it.opens) invAdd({ id: k, qty: it.opens[k] * item.qty }); return; } // ammo cans
  if (MAG_FOR[item.id]) { for (const m of toMags(item.id, item.qty)) addMag(P.inv, m); return; } if (it.holds) { addMag(P.inv, item); return; }
  if (it.cat === 'melee' || it.cat === 'gun') { P.inv.push(Object.assign({}, item, { qty: 1 })); }
  else if (it.single) for (let i = 0; i < item.qty; i++) P.inv.push({ id: item.id, qty: 1 });
  else { const s = P.inv.find((x) => x.id === item.id); if (s) s.qty += item.qty; else P.inv.push({ id: item.id, qty: item.qty }); }
  // auto-equip first real weapon
  if (!P.weapon && (it.cat === 'gun')) equip(P.inv.find((x) => x.id === item.id && x !== undefined && ITEMS[x.id].cat === 'gun'));
}
function invRemove(id, qty) {
  const P = G.player;
  for (let i = P.inv.length - 1; i >= 0 && qty > 0; i--) {
    const s = P.inv[i]; if (s.id !== id) continue;
    const take = Math.min(qty, s.qty); s.qty -= take; qty -= take;
    if (s.qty <= 0) { if (P.weapon === s) P.weapon = null; P.inv.splice(i, 1); }
  }
  refreshViewModel();
}
function removeStack(s) { const P = G.player; const i = P.inv.indexOf(s); if (i >= 0) P.inv.splice(i, 1); if (P.weapon === s) { P.weapon = null; refreshViewModel(); } }
function weaponList() { return [null].concat(G.player.inv.filter((s) => ['melee', 'gun', 'throw', 'spray', 'flare'].includes(ITEMS[s.id].cat))); }
function equip(s) { const P = G.player; cancelMelee(); P.weapon = s || null; P.reloadT = 0; P.equipT = s && s.id === 'handgun' ? 0.25 : 0.45; /* quick draw from the hip */ P.vmLow = 1; refreshViewModel(); Audio.click(); }
function curItem() { return G.player.weapon ? ITEMS[G.player.weapon.id] : ITEMS.fists; }
function playerHasMeleeToGive() { const w = G.player.weapon; return !!(w && ['melee', 'gun'].includes(ITEMS[w.id].cat)); }

function refreshViewModel() {
  if (!G.vmRoot) return;
  G.vmRoot.clear();
  const id = G.player.weapon ? G.player.weapon.id : 'fists';
  G.vm = makeViewModel(id); G.vmRoot.add(G.vm);
  updateHud(true);
}

// ---------------- per-frame update ----------------
function updatePlayer(F, dt) {
  const P = G.player;
  if (P.fall || P.vault) { updateFall(F, dt); return; }
  watchZombies(F, dt); if (G.grapple) { updateGrapple(F, dt); return; } if (G.time < (G.grapEnd || 0)) Input.pressed.Space = false;
  if (P.peep) updatePeep(F);
  const controllable = G.state === 'play' && !P.frozen && !P.peep;
  // look
  if (G.state === 'play' && !P.peep) {
    const s = 0.0022 * G.settings.sens;
    P.yaw -= Input.mouseDX * s; P.pitch -= Input.mouseDY * s;
    P.pitch = clamp(P.pitch, -1.5, 1.5);
  }
  // movement
  let fx = 0, fz = 0;
  if (controllable) {
    if (Input.keys.KeyW) fz -= 1; if (Input.keys.KeyS) fz += 1; if (Input.keys.KeyA) fx -= 1; if (Input.keys.KeyD) fx += 1;
  }
  const moving = fx || fz;
  if (P.frozen) P.crouch = false; else if (controllable && Input.pressed.KeyC) { P.crouch = !P.crouch; P.crShift = !!Input.keys.ShiftLeft; } // on or off
  if (!Input.keys.ShiftLeft) P.crShift = false;
  if (P.crouch && controllable && !G.drag && Input.keys.ShiftLeft && !P.crShift && moving && fz < 0 && !P.winded) P.crouch = false; // breaking into a run stands you up
  if (P.stam <= 1) P.winded = true; else if (P.stam > 20) P.winded = false;
  const sprint = controllable && !G.drag && Input.keys.ShiftLeft && moving && !P.winded && !P.crouch && fz < 0 && !(P.wind && P.wind.t > TAP);
  let speed = P.crouch ? 1.8 : sprint ? 5.6 : 3.23;
  if (P.reloadT > 0) speed *= 0.8;
  if (P.wind && P.wind.t > TAP) speed *= 0.75; // winding up
  if (P.grounded && onFlight(F, P.x, P.z)) speed *= 0.78;
  if (G.drag) speed = G.drag.p.speed;
  P.sprinting = sprint;
  if (sprint) { P.stam = Math.max(0, P.stam - (fxOn('caff') ? 13 : 20) * dt); runThrough(P); } else if (!(P.stamHold > 0)) P.stam = Math.min(100, P.stam + (moving ? 6.6 : 12.1) * (fxOn('caff') ? 2 : 1) * (P.stam < STAM.low ? STAM.slow : 1) * dt);
  P.stamHold = Math.max(0, (P.stamHold || 0) - dt); if (controllable) catchBreath(P, dt);
  if (moving) {
    const l = Math.hypot(fx, fz); fx /= l; fz /= l;
    const sy = Math.sin(P.yaw), cy = Math.cos(P.yaw);
    const wx = fx * cy + fz * sy, wz = -fx * sy + fz * cy;
    moveCircle(F, P, wx * speed * dt, wz * speed * dt, PRAD, P.y, P.grounded ? STEP_H : 0);
    P.bob += dt * speed * 2.2;
    P.stepT -= dt * speed;
    if (P.stepT <= 0 && P.grounded) { P.stepT = 2.0; Audio.step(sprint ? 1.4 : P.crouch ? 0.3 : 0.8); if (sprint) makeNoise(P.x, P.z, 7, 'step'); else if (!P.crouch) makeNoise(P.x, P.z, 3, 'step'); } // walking carries a little; sneaking is silent
  }
  if (G.drag) updateDrag(F, dt, controllable);
  P.rail = controllable && !G.drag ? railAhead(F) : null;
  if (P.rail && Input.pressed.Space && P.grounded) { climbRail(P.rail); return; }
  if (!F.roomAt(P.x, P.z) && P.wasOut) { P.fall = { vx: 0, vz: 0, from: F.num }; return; } // hopped off a patio chair and over the edge
  { const rm = F.rooms[F.roomAt(P.x, P.z)]; P.wasOut = !!(rm && rm.outdoor); }
  // gravity / jump / stand on low furniture
  const gh = groundHeight(F, P.x, P.z, PRAD, P.y, P.grounded ? STEP_H : 0);
  if (controllable && Input.pressed.Space && P.grounded && P.stam > 8 && !G.drag) { P.vy = 4.4; P.grounded = false; P.stam -= 8; }
  if (P.grounded && P.y > gh && P.y - gh < 0.35 && shaftAt(F, P.x, P.z)) { P.y = gh; P.vy = 0; } // feet stay on the treads going down
  P.vy -= 12 * dt; P.y += P.vy * dt;
  if (P.y <= gh) { if (!P.grounded && P.vy < -3) Audio.step(1.2); P.y = gh; P.vy = 0; P.grounded = true; } else if (P.y > gh + 0.02) P.grounded = false;
  const inS = shaftAt(F, P.x, P.z); if (!inS && P.y > 1.6) P.y = 1.6;

  // timers
  P.atkCd -= dt; P.kickCd -= dt; P.shoveCd -= dt; P.swingT = Math.max(0, P.swingT - dt); P.kickT = Math.max(0, P.kickT - dt); P.shoveT = Math.max(0, (P.shoveT || 0) - dt); P.equipT = Math.max(0, (P.equipT || 0) - dt);
  updateItemEffects(F, dt);
  P.recoil = Math.max(0, P.recoil - dt * 6); P.shake = Math.max(0, P.shake - dt * 3);
  if (P.reloadT > 0) { P.reloadT -= dt; if (P.reloadT <= 0) finishReload(); }

  if (controllable && G.drag) { P.focus = null; if (Input.pressed.KeyG || Input.mouseClicked || Input.pressed.KeyF || Input.pressed.KeyQ) dropPiece(F); }
  else if (controllable) {
    // weapon select
    for (let k = 1; k <= 9; k++) if (Input.pressed['Digit' + k]) { const wl = weaponList(); if (wl[k - 1] !== undefined) equip(wl[k - 1]); }
    if (Input.wheel) { const wl = weaponList(); let i = wl.indexOf(P.weapon); i = (i + (Input.wheel > 0 ? 1 : -1) + wl.length) % wl.length; equip(wl[i]); }
    if (Input.pressed.KeyR) startReload();
    if (Input.pressed.KeyF) kick(F);
    if (Input.pressed.KeyV) peepAt(F);
    if (Input.pressed.KeyQ) shove(F);
    if (Input.pressed.KeyL) { P.flash = !P.flash; Audio.click(); }
    if (Input.pressed.KeyN) toggleNV();
    const it = curItem();
    updateMelee(F, dt, true, it);
    if (it.cat !== 'melee' && (it.auto ? Input.mouseDown : Input.mouseClicked) && P.atkCd <= 0) attack(F);
    // interaction
    P.focus = findFocus(F);
    const fe = P.focus && P.focus.cat === 'corpse' ? P.focus.ent : null;
    if (fe !== P.outlined) { if (P.outlined) setOutline(P.outlined, false); if (fe) setOutline(fe, true); P.outlined = fe; }
    if (Input.pressed.KeyE && P.focus) interact(F, P.focus);
    G.lookPiece = G.state === 'play' && !P.search ? findPiece(F) : null;
    if (Input.pressed.KeyG && G.lookPiece) grabPiece(F, G.lookPiece);
  } else P.focus = null;
  if (!controllable || G.drag) updateMelee(F, dt, false, curItem());

  // searching progress
  if (P.search) {
    P.search.t += dt;
    if (moving || !controllable) { if (controllable) logMsg(P.search.stop || 'Search interrupted.', 'bad'); P.search = null; showProgress(null); }
    else { showProgress(P.search.label, P.search.t / P.search.dur); if (P.search.t >= P.search.dur) { const s = P.search; P.search = null; showProgress(null); s.done(); } }
  }
  if (G.time - P.lastHurt > 6 && P.hp < 25) P.hp = Math.min(25, P.hp + dt * 1.0); // slow emergency regen
}

// A swing holds your breath for a moment; below 70 % you recover at half speed and can hear it. The lower, the faster and louder.
const STAM = { hold: 0.45, low: 70, slow: 0.5 };
function catchBreath(P, dt) {
  if (P.stam >= STAM.low) { P.brT = Math.min(P.brT || 0, 0.25); P.brOut = false; return; }
  P.brT = (P.brT || 0) - dt; if (P.brT > 0) return;
  const k = 1 - P.stam / STAM.low; Audio.breath(P.brOut, 0.1 + 0.32 * k); P.brT = P.brOut ? lerp(1.5, 0.52, k) : lerp(0.6, 0.38, k); P.brOut = !P.brOut;
}

// Running into them: every zombie you barge through takes a bite out of your stamina.
const RUN_HIT_STAM = 5; // percent of the full bar, per zombie
function runThrough(P) {
  for (const e of ENT.list) {
    if (e.kind !== 'zombie' || e.dead) continue; const d = dist2(e.x, e.z, P.x, P.z);
    if (e.ranInto && d > 1.0) e.ranInto = false; // clear of it: running back into it counts again
    if (e.ranInto || d > 0.62 || e.tumble || e.down || !sameLevel(P, e)) continue;
    e.ranInto = true; P.stam = Math.max(0, P.stam - RUN_HIT_STAM); P.shake = Math.max(P.shake, 0.3); addKick(0.012, 0); Audio.on(e, () => Audio.thud(), { gain: 1.2 });
  }
}

// ---------------- camera ----------------
// Someone is talking to you: the world stops, you turn to face them and lean in.
const TALK_D = 1.25; // conversations happen at arm's length and a bit, never nose to nose
let _talk = 0, _head;
function updateTalkCam(dt) {
  const P = G.player, cam = G.camera, D = G.state === 'dialog' ? G.dlg : null;
  if (!D && !_talk) return 0;
  if (D && G.talkFor !== D) { // first frame: how much room is there to stand back?
    G.talkFor = D; G.talkBack = [0, 0]; const n = D.npc; if (!D.door) n.mesh.position.set(n.x, n.y || 0, n.z); const dx = (D.door ? D.door.cx : n.x) - P.x, dz = (D.door ? D.door.cz : n.z) - P.z, d = Math.hypot(dx, dz) || 0.01, ux = d > 0.02 ? dx / d : -Math.sin(P.yaw), uz = d > 0.02 ? dz / d : -Math.cos(P.yaw), need = TALK_D - d;
    if (!D.door && need > 0) {
      const back = clamp(roomAhead(G.F, P.x, P.z, -ux, -uz, need + 0.2) - 0.2, 0, need); G.talkBack = [-ux * back, -uz * back];
      if (need - back > 0.05) { moveCircle(G.F, n, ux * (need - back), uz * (need - back), 0.28, n.y || 0); n.mesh.position.set(n.x, n.y || 0, n.z); } // wall behind you: they take the step back
    }
  }
  if (!D) G.talkFor = null;
  const was = _talk; _talk = D ? Math.min(1, _talk + dt / 0.22) : Math.max(0, _talk - dt / 0.18); const k = _talk * _talk * (3 - 2 * _talk);
  if (D) {
    const n = D.npc, eye = P.y + (P.eyeY || EYE); _head = _head || new THREE.Vector3();
    if (D.door) _head.set(D.door.cx, 1.5, D.door.cz);
    else {
      n.moving = false; n.rot = lerpAngle(n.rot, Math.atan2(P.x - n.x, P.z - n.z), dt * 12); animateHuman(n, dt);
      D.talkT = Math.max(0, (D.talkT || 0) - dt); n.parts.head.rotation.x = clamp(Math.atan2(n.mesh.position.y + 1.6 - eye, dist2(n.x, n.z, P.x, P.z)), -0.5, 0.5) + (D.talkT > 0 ? Math.sin(G.dlgT = (G.dlgT || 0) + dt * 9) * 0.045 : 0);
      n.mesh.updateWorldMatrix(true, true); n.parts.head.localToWorld(_head.set(0, 0.12, 0));
    }
    const B = G.talkBack, dx = _head.x - P.x - B[0], dz = _head.z - P.z - B[1], d = Math.max(0.3, Math.hypot(dx, dz)), q = was < 1 ? Math.min(1, dt / 0.22 / Math.max(0.05, 1 - was)) : 1;
    P.yaw = lerpAngle(P.yaw, Math.atan2(-dx, -dz), q); P.pitch = lerp(P.pitch, clamp(Math.atan2(_head.y - eye, d), -1.2, 1.2), q);
    G.talkFov = D.door ? G.settings.fov * 0.8 : clamp(Math.atan(0.5 / d) * 2 * 180 / Math.PI, 24, G.settings.fov);
    for (const o of ENT.list) if (o !== n && !D.door && dist2(o.x, o.z, P.x, P.z) < d + 0.8) { const ox = o.x - P.x - B[0], oz = o.z - P.z - B[1], t = clamp((ox * dx + oz * dz) / (d * d), 0, 1); if (Math.hypot(ox - dx * t, oz - dz * t) < 0.5) o.mesh.visible = false; } // nobody photobombs the conversation
  }
  cam.fov = lerp(G.settings.fov, G.talkFov || G.settings.fov, k); cam.updateProjectionMatrix();
  G.vmRoot.visible = !D; document.body.classList.toggle('talking', !!D);
  if (D) { const top = $('panel-dialog').getBoundingClientRect().top / window.innerHeight; G.talkDrop = 1 - clamp(top || 0.6, 0.3, 1); } // center the face in whatever room the dialogue box leaves
  return -Math.atan(Math.tan(cam.fov * Math.PI / 360) * (G.talkDrop || 0.4)) * k;
}
function updateCamera(dt) {
  if (G.cine) { cineCam(dt); return; } if (G.ending && G.ending.helo) { heloCam(); return; } if (G.player.peep) { peepCam(); return; } if (G.grapple) { grappleCam(dt); return; }
  if (G.introPeep && G.state === 'peephole') { const q = G.introPeep, c = G.camera, s = G.player.shake * 0.1; c.position.set(q.x + (Math.random() - 0.5) * s, EYE + (Math.random() - 0.5) * s, q.z); c.rotation.set(-0.05, 0, 0, 'YXZ'); return; }
  const P = G.player, cam = G.camera; const drop = updateTalkCam(dt);
  const crouchOff = P.crouch && G.state !== 'dialog' ? -0.55 : 0;
  P.eyeY = lerp(P.eyeY || EYE, EYE + crouchOff, Math.min(1, dt * 10));
  const bobY = Math.sin(P.bob) * 0.035, bobX = Math.cos(P.bob * 0.5) * 0.02;
  const sh = P.shake;
  const tb = _talk > 0 && G.talkBack ? _talk * _talk * (3 - 2 * _talk) : 0, bx_ = tb ? G.talkBack[0] * tb : 0, bz_ = tb ? G.talkBack[1] * tb : 0;
  cam.position.set(bx_ + P.x + bobX * Math.cos(P.yaw) + (Math.random() - 0.5) * sh * 0.1, P.y + P.eyeY + bobY + (Math.random() - 0.5) * sh * 0.1, bz_ + P.z - bobX * Math.sin(P.yaw));
  updateKick(dt); updateMeleeCam(dt);
  cam.rotation.set(clamp(P.pitch + P.recoil * 0.06 + KICK.p + drop, -1.55, 1.55), P.yaw, KICK.r + FOVK.lean, 'YXZ');
  if (G.vm) animateViewModel(dt);
}

// ---------------- first-person animation ----------------
// poses are [x, y, z, rotX, rotY, rotZ] of the right hand (camera space: x right, y up, -z ahead); keys are [t 0..1, pose]
const VM_REST = {
  stab: [0.17, -0.22, -0.4, 0.85, 0.45, -0.35], thrust: [0.17, -0.25, -0.3, 0.1, 0.04, 0], bat: [0.27, -0.3, -0.36, 1.1, -0.2, -0.3],
  sweep: [0.2, -0.15, -0.3, -0.3, -0.15, 0.1], chop: [0.24, -0.26, -0.42, 0.7, -0.1, -0.1], hold: [0.2, -0.22, -0.38, 0, 0, 0],
  pistol: [0.13, -0.17, -0.42, 0.02, 0, 0], long: [0.15, -0.175, -0.26, 0.01, 0.0, 0],
};
const VM_LOW = { long: [0.22, -0.36, -0.22, -0.6, 0.55, 0.35], pistol: [0.18, -0.34, -0.3, -0.7, 0.3, 0.2] }; // low ready: sprinting, raising
const VM_SWING = { // things you throw or spray; melee moves live in melee.js
  hold: [[0.3, [0.28, -0.04, -0.18, 1.2, 0, 0]], [0.5, [0.14, -0.2, -0.72, -0.3, 0, 0]]],
};
const _ease = (x) => x * x * (3 - 2 * x);
function vmKeys(keys, rest, t) {
  const K = [[0, rest]].concat(keys, [[1, rest]]);
  for (let i = 1; i < K.length; i++) if (t <= K[i][0]) { const a = K[i - 1], b = K[i], k = _ease((t - a[0]) / (b[0] - a[0] || 1)); return a[1].map((v, j) => lerp(v, b[1][j], k)); }
  return rest.slice();
}
let _v1, _v2;
function aimArm(g, arm, handPos, shoulder) { if (!_v2) { _v1 = new THREE.Vector3(); _v2 = new THREE.Vector3(); } arm.position.copy(handPos); g.updateMatrixWorld(true); arm.lookAt(g.localToWorld(_v2.set(shoulder[0], shoulder[1], shoulder[2]))); }
function animateViewModel(dt) {
  const P = G.player, g = G.vm, U = g.userData, st = U.style;
  const sw = P.swingT > 0 ? 1 - P.swingT / P.swingDur : -1; // 0..1 through an attack
  const sh = P.shoveT > 0 ? Math.sin((1 - P.shoveT / P.shoveDur) * Math.PI) : 0;
  const rl = P.reloadT > 0 ? Math.sin(Math.PI * (1 - P.reloadT / P.reloadDur)) : 0;
  const sprint = P.sprinting ? 1 : 0;
  P.vmLow = lerp(P.vmLow || 0, Math.max(sprint, P.equipT > 0 ? P.equipT / 0.45 : 0), Math.min(1, dt * 12));
  g.position.set(Math.cos(P.bob * 0.5) * 0.012, Math.sin(P.bob) * 0.015, 0); g.rotation.set(0, 0, 0);
  const SR = [0.34, -0.62, 0.18], SL = [-0.34, -0.62, 0.18];
  const arm = swingArm(); if (!arm) P.guard = 0; if (_tr) _tr.visible = false;
  g.rotation.z = FOVK.lean * 0.6;
  if (st === 'fist') {
    for (const side of [0, 1]) {
      const f = side ? U.fistL : U.fistR, sx = side ? -1 : 1;
      let p = [0.22 * sx, -0.25, -0.4, 0, 0, 0];
      if (arm === sx) { p = meleePose(p.slice(0, 3)) || p; P.vmLast = p.slice(0, 3); P.vmArm = sx; if (P.blow) updateTrail(g, U, [0.22 * sx, -0.25, -0.4]); }
      else if (arm) { P.guard = Math.min(1, (P.guard || 0) + dt * 6); p[0] -= 0.04 * sx * P.guard; p[1] += 0.09 * P.guard; p[2] += 0.05 * P.guard; } // the other hand guards
      if (sh) { p[0] = lerp(p[0], 0.12 * sx, sh); p[1] = lerp(p[1], -0.18, sh); p[2] = lerp(p[2], -0.68, sh); }
      f.position.set(p[0], p[1], p[2]);
      aimArm(g, side ? U.armL : U.armR, f.position, side ? SL : SR);
    }
  } else {
    let pose = (VM_REST[st] || VM_REST.hold).slice();
    if (VM_LOW[st]) pose = pose.map((v, i) => lerp(v, VM_LOW[st][i], P.vmLow));
    if (MOVES[st]) { const r = pose; pose = (arm && meleePose(r)) || pose; if (arm) { P.vmLast = pose.slice(); P.vmArm = arm; if (P.blow) updateTrail(g, U, r); } }
    else if (sw >= 0 && VM_SWING[st]) pose = vmKeys(VM_SWING[st], pose, sw);
    if (sh) { // shove: turn whatever you hold crossways and drive it forward
      const across = st === 'pistol' || !LONG_SHOVE.has(P.weapon && P.weapon.id) ? [0.12, -0.22, -0.62, 0.2, 0, 0] : [0.12, -0.24, -0.6, 0, 1.4, 0];
      pose = pose.map((v, i) => lerp(v, across[i], sh));
    }
    if (st === 'long' || st === 'pistol') { const r = P.recoil; pose[2] += r * (st === 'long' ? 0.07 : 0.05); pose[3] += r * (st === 'long' ? 0.09 : 0.22); pose[1] += r * 0.01; }
    if (rl) { pose[1] -= 0.16 * rl; pose[3] -= 0.35 * rl; pose[5] += 0.5 * rl; }
    U.rig.position.set(pose[0], pose[1], pose[2]); U.rig.rotation.set(pose[3], pose[4], pose[5], 'YXZ');
    // shotgun pump: the off hand racks the forend after each shot
    if (U.offGrip && st === 'long' && P.weapon && P.weapon.id === 'shotgun') { const k = P.atkCd > 0 ? 1 - P.atkCd / ITEMS.shotgun.rate : 1; const pump = k > 0.25 && k < 0.75 ? Math.sin((k - 0.25) / 0.5 * Math.PI) : 0; U.offGrip.position.z = VM_OFFHAND.long[2] + pump * 0.12; }
    g.updateMatrixWorld(true);
    aimArm(g, U.armR, U.rig.position, SR);
    if (U.armL) { if (!_v1) { _v1 = new THREE.Vector3(); _v2 = new THREE.Vector3(); } U.offGrip.getWorldPosition(_v1); g.worldToLocal(_v1); aimArm(g, U.armL, _v1, SL); }
  }
  // kick: the boot comes up from below and plants forward
  if (P.kickT > 0) {
    const k = 1 - P.kickT / P.kickDur, e = k < 0.4 ? _ease(k / 0.4) : 1 - _ease((k - 0.4) / 0.6);
    U.leg.visible = true; U.leg.position.set(0.04, lerp(-1.05, -0.3, e), lerp(0.05, -0.5, e)); U.leg.rotation.set(lerp(0.9, 0.2, e), 0.05, 0);
  } else U.leg.visible = false;
}

// ---------------- combat ----------------
function viewDir() { const P = G.player; const cp = Math.cos(P.pitch); return [-Math.sin(P.yaw) * cp, Math.sin(P.pitch), -Math.cos(P.yaw) * cp]; }

function attack(F) {
  const P = G.player; const it = curItem();
  if (it.cat === 'gun') return fireGun(F);
  if (it.cat === 'spray') return fireSpray(F, it);
  if (it.cat === 'flare') return fireFlare(F);
  if (it.cat === 'throw') {
    if (!P.weapon) return;
    const d = viewDir(); const ox = G.camera.position.x, oy = G.camera.position.y - 0.1, oz = G.camera.position.z;
    throwItem(F, P.weapon.id, ox + d[0] * 0.4, oy, oz + d[2] * 0.4, d[0], d[1], d[2], 11);
    P.atkCd = 0.6; P.swingT = P.swingDur = 0.3; Audio.swing();
    const id = P.weapon.id; invRemove(id, 1);
    const left = P.inv.find((s) => s.id === id); P.weapon = left || null; refreshViewModel();
    return;
  }
}

function fireGun(F) {
  const P = G.player; const s = P.weapon; const it = ITEMS[s.id];
  if (P.reloadT > 0) return;
  if ((s.mag || 0) <= 0) { Audio.empty(); P.atkCd = 0.25; if (ammoLeft(it) > 0) startReload(); else logMsg('Out of ammo.', 'bad'); return; }
  s.mag--; P.atkCd = it.rate; P.recoil = Math.min(1.5, P.recoil + (s.id === 'shotgun' ? 1.4 : 0.6)); G.stats.shots++;
  Audio.shot(s.id === 'shotgun' ? 'shotgun' : s.id === 'rifle' ? 'rifle' : 'pistol');
  makeNoise(P.x, P.z, it.noise, 'gun'); addKick(s.id === 'shotgun' ? 0.03 : 0.008, (Math.random() - 0.5) * (s.id === 'shotgun' ? 0.05 : 0.018));
  G.muzzle.intensity = 6; G.muzzleT = 0.05; P.shake = s.id === 'shotgun' ? 0.6 : 0.25;
  const cam = G.camera.position; const d0 = viewDir();
  const moving = Input.keys.KeyW || Input.keys.KeyA || Input.keys.KeyS || Input.keys.KeyD;
  const spread = it.spread * (moving ? 1.8 : 1) * (P.crouch ? 0.6 : 1) * (P.type === 'veteran' ? 0.8 : 1) * aimMul(), dmg = it.dmg * (P.clean > 0 ? 1.2 : 1); if (P.clean > 0) P.clean--;
  let anyHit = false, head = false; const struck = new Set();
  for (let p = 0; p < it.pellets; p++) {
    let dx = d0[0] + (Math.random() - 0.5) * spread * 2, dy = d0[1] + (Math.random() - 0.5) * spread * 2, dz = d0[2] + (Math.random() - 0.5) * spread * 2;
    const l = Math.hypot(dx, dy, dz); dx /= l; dy /= l; dz /= l;
    const w = rayWorld(F, cam.x, cam.y, cam.z, dx, dy, dz, 60);
    let hitE = null, ht = w.t, hh = false;
    for (const e of ENT.list) { if (e.dead || isAlly(e)) continue; const r = rayEnt(e, cam.x, cam.y, cam.z, dx, dy, dz, ht); if (r && r.t < ht) { ht = r.t; hitE = e; hh = r.head; } }
    if (hitE) {
      const falloff = s.id === 'shotgun' ? clamp(1.4 - ht / 10, 0.3, 1) : 1;
      damageEnt(F, hitE, dmg * P.perkGun * (hh ? 2.6 : 1) * falloff, P.x, P.z, (it.knock || 0.6) * falloff, hh, P, { style: s.id === 'shotgun' ? 'shotgun' : 'pistol', y: cam.y + dy * ht, head: hh, at: bodyHit(hitE, cam.x, cam.y, cam.z, dx, dy, dz), power: s.id === 'shotgun' ? falloff : s.id === 'rifle' ? 1.25 : 1 });
      anyHit = true; if (hh) head = true; struck.add(hitE);
    } else if (!w.none) bulletHole(cam.x + dx * w.t, cam.y + dy * w.t, cam.z + dz * w.t, w.nx, w.ny, w.nz);
    tracer(cam.x + dx * 0.5 - Math.sin(P.yaw) * 0, cam.y - 0.1, cam.z + dz * 0.5, cam.x + dx * ht, cam.y + dy * ht, cam.z + dz * ht);
  }
  if (anyHit) {
    let kill = false; const sg = s.id === 'shotgun';
    for (const e of struck) {
      const d = dist2(e.x, e.z, P.x, P.z) || 1; if (e.dead) kill = true;
      else if (sg && d < 3.5) startTumble(F, e, (e.x - P.x) / d, (e.z - P.z) / d, { style: 'shotgun', y: 1.2, power: 0.8 }); // up close it takes them off their feet
      Audio.on(e, () => Audio.impact(sg ? 1.2 : 0.8, { kill: e.dead, head: head }), { gain: 1.2, low: true });
    }
    hitMarker(head, kill); hitStop(kill ? (head || sg ? 0.075 : 0.045) : head ? 0.045 : 0);
  }
  updateHud();
}
function tracer(x1, y1, z1, x2, y2, z2) {
  const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(x1, y1, z1), new THREE.Vector3(x2, y2, z2)]);
  const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0xffe0a0, transparent: true, opacity: 0.6 }));
  G.F.dyn.add(l); setTimeout(() => { if (G.F) G.F.dyn.remove(l); g.dispose(); }, 50);
}
function startReload() {
  const P = G.player; const s = P.weapon; if (!s) return; const it = ITEMS[s.id];
  if (it.cat !== 'gun' || P.reloadT > 0) return;
  if ((s.mag || 0) >= it.mag) return;
  if (ammoLeft(it) <= 0) { logMsg(it.magItem ? 'No magazines left.' : 'No ' + ITEMS[it.ammo].name.toLowerCase() + '.', 'bad'); Audio.empty(); return; }
  if (it.magItem && roundsIn(bestMag(it.magItem)) <= (s.mag || 0)) { logMsg('The one in the gun is your fullest magazine.', 'info'); return; }
  P.reloadT = P.reloadDur = it.reload; Audio.reload(['shotgun', 'rifle'].includes(P.weapon && P.weapon.id) ? P.weapon.id : 'pistol', P.reloadDur);
}
function finishReload() {
  const P = G.player; const s = P.weapon; if (!s) return; const it = ITEMS[s.id];
  if (it.magItem) { const m = bestMag(it.magItem), left = s.mag || 0; if (!m) return; s.mag = roundsIn(m); takeOne(m); if (left) addMag(P.inv, { id: it.magItem, qty: 1, rounds: left }); updateHud(); return; } // the old one goes back in your pocket, unless it is empty
  const need = it.mag - (s.mag || 0); const have = invCount(it.ammo); const n = Math.min(need, have);
  s.mag = (s.mag || 0) + n; invRemove(it.ammo, n); updateHud();
}

// Kick: one target (the nearest in front), knocks it flat. Costs half your stamina, so it's a decision.
const KICK_STAM = 50, KICK_DOOR_STAM = 25;
function kickEnt(F) { // nearest one in front
  const P = G.player, d = viewDir(), fa = Math.atan2(-d[0], -d[2]); let best = null, bd = 1e9;
  for (const e of ENT.list) {
    if (e.dead || isAlly(e)) continue; const dx = e.x - P.x, dz = e.z - P.z; const dist = Math.hypot(dx, dz);
    if (dist > 1.9 || Math.abs(angDiff(fa, Math.atan2(-dx, -dz))) > 0.75) continue;
    if (!sameLevel(P, e) || !losClear(F, P.x, P.z, e.x, e.z, true)) continue;
    if (dist < bd) { bd = dist; best = e; }
  }
  return best;
}
function kick(F) {
  const P = G.player; if (P.kickCd > 0) return;
  const cost = !kickEnt(F) && doorAhead(F, 1.7) ? KICK_DOOR_STAM : KICK_STAM; // a door doesn't dodge
  if (P.stam < cost) { if (!P.kickWarnT || G.time - P.kickWarnT > 1.5) { logMsg('Not enough stamina to kick.', 'bad'); P.kickWarnT = G.time; } return; }
  cancelMelee(); P.kickCd = 0.9; P.stam -= cost; P.kickT = P.kickDur = 0.42; P.shake = 0.25; Audio.swing();
  setTimeout(() => {
    if (G.F !== F) return;
    const best = kickEnt(F);
    if (best) {
      damageEnt(F, best, 14, P.x, P.z, 3.2, false, P, { style: 'kick' });
      const kd = dist2(best.x, best.z, P.x, P.z) || 1;
      if (!best.dead) startTumble(F, best, (best.x - P.x) / kd, (best.z - P.z) / kd, { style: 'kick', power: best.boss ? 0.7 : 1.1 });
      Audio.on(best, () => Audio.impact(1.4, { kill: best.dead }), { gain: 1.3 }); hitMarker(false, best.dead); makeNoise(P.x, P.z, 6); P.shake = 0.35; addKick(0.03, 0); hitStop(0.085); return;
    }
    // doors
    const door = doorAhead(F, 1.7);
    if (door) {
      Audio.door_(door, () => Audio.knock(), { gain: 1.4 }); makeNoise(door.cx, door.cz, 16); P.shake = 0.6; addKick(0.025, 0);
      if (door.barr) kickBarricade(F, door);
      else if (door.locked) {
        door.hp -= door.maxhp / door.kicks + 1e-6; doorShake(door); const left = door.hp / door.maxhp;
        if (left <= 0) { breakDoor(F, door); logMsg('You kick the door in.', 'good'); }
        else { saveDoor(F, door); logMsg(left > 0.66 ? 'The door holds.' : left > 0.33 ? 'The frame is starting to crack.' : 'The lock is about to give.', 'info'); }
      } else { door.open = true; Audio.door_(door, () => Audio.doorBreak(), { gain: 1.4 }); saveDoor(F, door); }
    }
  }, 170);
}
// Shove: bare hands (or anything small) push one. Something long held crossways — broom, bat, rifle — pushes a whole row of up to 5.
const LONG_SHOVE = new Set(['broom', 'baseball_bat', 'golf_club', 'pool_cue', 'katana', 'machete', 'larp_sword', 'fire_extinguisher', 'rifle', 'shotgun', 'decor_katana', 'hockey_stick', 'walking_stick', 'umbrella', 'folding_shovel', 'crowbar']);
function shoveCount() { const w = G.player.weapon; return w && LONG_SHOVE.has(w.id) ? 5 : 1; }
function shove(F) {
  const P = G.player; if (P.shoveCd > 0 || P.stam < 10) return;
  cancelMelee(); P.shoveCd = 0.6; P.stam -= 12; P.shoveT = P.shoveDur = 0.32; Audio.swing();
  const n = shoveCount();
  const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw); // flat facing
  const cands = [];
  for (const e of ENT.list) {
    if (e.dead || isAlly(e)) continue; const dx = e.x - P.x, dz = e.z - P.z;
    const fwd = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx);
    // a long pole catches a wide row; hands catch whoever is right in front
    if (fwd < 0 || fwd > (n > 1 ? 2.1 : 1.7) || side > (n > 1 ? 1.0 : 0.45 + fwd * 0.4)) continue;
    if (!sameLevel(P, e) || !losClear(F, P.x, P.z, e.x, e.z, true)) continue;
    cands.push([fwd + side * 0.5, e]);
  }
  cands.sort((a, b) => a[0] - b[0]);
  const hit = cands.slice(0, n).map((c) => c[1]);
  for (const e of hit) {
    // push straight ahead (along the pole), not radially, so a row goes back together
    e.kx = fx * 6; e.kz = fz * 6; e.stagger = Math.max(e.stagger, 0.7); e.atkT = 0;
    if (e.kind === 'npc' && !e.hostile) { e.mood = (e.mood || 0) - 1; }
  }
  if (hit.length) { Audio.thud(); addKick(0.015, 0); hitStop(0.035); if (hit.length > 2) logMsg('You shove ' + hit.length + ' of them back at once.', 'good'); }
}

function damagePlayer(dmg, src, silent) {
  const P = G.player; if (P.hp <= 0 || G.godMode || P.fall || P.vault || G.state === 'peephole') return;
  if (G.grapple && src && src.kind === 'zombie' && src !== G.grapple.e) return; // one at a time while you cannot move
  if (G.drag) dropPiece(G.F);
  if (isAlly(src)) return;
  dmg = soakDamage(dmg); P.hp -= dmg; P.lastHurt = G.time;
  if (silent) flashDamage(1); else flashDamage(dmg);
  if (!silent || Math.random() < 0.1) { Audio.hurt(); P.shake = 0.5; hurtFrom(src); }
  if (P.search) { P.search = null; showProgress(null); }
  if (P.hp <= 0 && !tryRevive()) { P.hp = 0; playerDied(src); }
  updateHud();
}

// ---------------- interaction ----------------
// An open door is a real thing standing in the room: the leaf itself can be looked at, and it hides what is behind it.
function doorLeaf(d) { // [hinge x, hinge z, vector along the leaf]
  const h = d.pivot.position, a = d.pivot.rotation.y, w = (d.horiz ? Math.abs(h.x - d.x1) : Math.abs(h.z - d.z1)) < 0.01 ? d.len : -d.len;
  return d.horiz ? [h.x, h.z, w * Math.cos(a), -w * Math.sin(a)] : [h.x, h.z, w * Math.sin(a), w * Math.cos(a)];
}
function crossLeaf(L, x, z, dx, dz) { // how far along (dx, dz) the leaf is met, or 9
  const q = dx * L[3] - dz * L[2]; if (Math.abs(q) < 1e-6) return 9; const ox = L[0] - x, oz = L[1] - z, t = (ox * L[3] - oz * L[2]) / q, u = (ox * dz - oz * dx) / q; return t > 0 && u > 0 && u < 1 ? t : 9;
}
function findFocus(F) {
  const P = G.player; const d = viewDir(); const cam = G.camera.position;
  let best = null, ba = 1e9;
  const leaves = new Map(); for (const q of F.doors) if (q.open && !q.broken && q.kind !== 'elev' && Math.abs(q.cx - P.x) < 4 && Math.abs(q.cz - P.z) < 4) leaves.set(q, doorLeaf(q));
  const behindLeaf = (x, z) => { for (const L of leaves.values()) if (crossLeaf(L, P.x, P.z, x - P.x, z - P.z) < 0.97) return true; return false; };
  const doorSeen = (perp, x, z) => { const k = Math.max(0, 1 - 0.14 / Math.max(perp, 0.01)), X = P.x + (x - P.x) * k, Z = P.z + (z - P.z) * k; return losClear(F, P.x, P.z, X, Z, true) && !behindLeaf(X, Z); }; // up to the face of the door, which is solid itself
  const consider = (it) => {
    if (it.live && !it.live()) return;
    if (it.type === 'door' && it.door && it.door.kind !== 'elev') { // doors: aim anywhere at the doorway (the whole frame, not just its middle)
      const o = it.door, hz = o.horiz; const den = hz ? d[2] : d[0];
      if (leaves.has(o)) { // looking at the open door itself: E shuts it
        const t = crossLeaf(leaves.get(o), cam.x, cam.z, d[0], d[2]), y = cam.y + d[1] * t;
        if (t < 2.2 && y > 0 && y < 2.12 && losClear(F, P.x, P.z, cam.x + d[0] * t, cam.z + d[2] * t, true)) { let first = true; for (const [q, L] of leaves) if (q !== o && crossLeaf(L, cam.x, cam.z, d[0], d[2]) < t) first = false; if (first) { if (0.1 < ba) { ba = 0.1; best = it; } return; } }
      }
      if (Math.abs(den) > 1e-4) {
        const t = ((hz ? o.z1 : o.x1) - (hz ? cam.z : cam.x)) / den;
        if (t > 0 && t < 2.4) {
          const a = (hz ? cam.x : cam.z) + (hz ? d[0] : d[2]) * t, y = cam.y + d[1] * t;
          const lo = (hz ? o.x1 : o.z1) - 0.15, hi = (hz ? o.x2 : o.z2) + 0.15;
          if (a > lo && a < hi && y > -0.1 && y < 2.4 && doorSeen(t * Math.abs(den), cam.x + d[0] * t, cam.z + d[2] * t)) {
            const sc = (o.open ? 0.2 : 0.02) + Math.abs(a - (lo + hi) / 2) * 0.05; // a closed door you are looking at wins; an open one lets you reach past it
            if (sc < ba) { ba = sc; best = it; }
            return;
          }
        }
      }
    }
    if (it.cat === 'corpse') { const st = F.state.containers[it.id]; if (st && st.searched && !st.items.length) return; } // picked clean: ignore it
    const dx = it.x - cam.x, dz = it.z - cam.z, dy = it.type === 'pile' ? clamp(d[1] * Math.hypot(dx, dz), it.y - 0.9 - cam.y, it.y + 1.3 - cam.y) : (it.y || 1) - cam.y; const dist = Math.hypot(dx, dy, dz);
    const flat = Math.hypot(dx, dz); if (Math.abs(dy) > 2.4) return;
    if (flat - (it.r || 0.3) > 1.7) return;
    const dot = (dx * d[0] + dy * d[1] + dz * d[2]) / (dist || 1);
    const ang = Math.acos(clamp(dot, -1, 1));
    const tol = Math.max(0.22, Math.atan2((it.r || 0.3) + 0.25, dist));
    if (ang > tol) return;
    if (it.type === 'door' && it.door.kind !== 'elev') { if (!doorSeen(it.door.horiz ? Math.abs(dz) : Math.abs(dx), it.x, it.z)) return; }
    else if (it.type === 'door') { const k = Math.max(0.05, (flat - 0.4) / flat); if (!losClear(F, P.x, P.z, P.x + (it.x - P.x) * k, P.z + (it.z - P.z) * k, true)) return; }
    else if (!losClear(F, P.x, P.z, it.x, it.z, true) || behindLeaf(it.x, it.z)) return; // all the way to it: things stand right against the other side of a wall
    if (ang < ba) { ba = ang; best = it; }
  };
  for (const it of F.interact) consider(it);
  for (const e of ENT.list) if (e.kind === 'npc' && !e.dead && !e.hostile) consider({ type: 'npc', ent: e, x: e.x, z: e.z, y: 1.3 + (e.y || 0), r: 0.4, name: e.name });
  return best;
}
function doorPrompt(f) { const d = f.door; if (d.kind === 'elev') return `<span class="sub">${f.name}${d.open ? '' : ' — use the call button'}</span>`; if (d.broken) return '<span class="sub">Broken door</span>'; if (d.barr && !d.open) return barrPrompt(d, f.name); if (d.kind === 'apt' && G.introDoor && d === G.introDoor) return '<span class="key">E</span>Front Door<span class="sub">Someone is pounding on it.</span>'; return `<span class="key">E</span>${d.open ? 'Close' : 'Open'} ${f.name}` + (d.locked && !d.open ? '<span class="sub">Locked — <b>F</b> to kick it</span>' : ''); }
function focusPrompt(f) {
  if (!f) return '';
  const P = G.player;
  switch (f.type) {
    case 'container': {
      const st = G.F.state.containers[f.id]; const n = st ? st.items.length : 0;
      return `<span class="key">E</span>${st && st.searched ? 'Open' : 'Search'} ${f.name}` + (st && st.searched ? `<span class="sub">${n ? n + ' item' + (n > 1 ? 's' : '') : 'Empty'}</span>` : '');
    }
    case 'door': return doorPrompt(f) + peepHint(f.door);
    case 'npc': { const e = f.ent; const tag = e.follow ? ' (Following)' : e.stay ? ' (Waiting)' : ''; return `<span class="key">E</span>Talk to ${e.name}<span class="sub">${tag.trim()}</span>`; }
    case 'pile': return pilePrompt(f);
    case 'stairs': return `<span class="sub">${f.name}</span>`;
    case 'pickup': return `<span class="key">E</span>Pick up ${f.name}`;
    case 'exit': return invCount('crowbar') ? '<span class="key">E</span>BREAK THE CHAIN<span class="sub">Stand still for 5 seconds. It will be loud</span>' : '<span class="key">E</span>Front Doors<span class="sub">Chained shut</span>';
    case 'board': return '<span class="key">E</span>GRAB THE LADDER';
    default: return `<span class="key">E</span>${f.name}`;
  }
}

function interact(F, f) {
  const P = G.player;
  if (P.search) return;
  switch (f.type) {
    case 'container': {
      const st = F.state.containers[f.id] || (F.state.containers[f.id] = { items: [], searched: false });
      if (st.searched) { openLoot(f, st); return; }
      const dur = f.cat === 'corpse' ? 1.6 : f.cat === 'extinguisher' ? 0.5 : 1.1;
      P.search = { t: 0, dur, label: 'Searching ' + f.name + '...', done: () => { st.searched = true; G.stats.looted++; if (st.unit && st.items.some((i) => i.id === 'flare_gun')) G.building.units[st.unit].flareSeen = true; if (st.unit) { const p = G.building.units[st.unit]; if (p && st.items.some((i) => ITEMS[i.id].cat === 'gun')) p.looted = true; } openLoot(f, st); } };
      Audio.noise(0.4, 1200, 2, 0.15, 0.3, 'bandpass');
      return;
    }
    case 'door': {
      const d = f.door;
      if (G.introDoor === d && typeof introDoorChoice === 'function') { introDoorChoice(); return; }
      if (d.kind === 'elev') { logMsg('The elevator doors are shut. Use the call button.', 'info'); return; }
      if (d.broken) return;
      if (d.barr && !d.open) { useBarricaded(F, d); return; }
      if (d.locked && !d.open) {
        Audio.at(f.x, f.z, () => Audio.knock(), { gain: 1.3 });
        const inside = ENT.list.find((e) => e.kind === 'zombie' && !e.dead && e.unit === d.unit);
        logMsg(inside ? 'Locked. You hear something moving inside.' : 'Locked. Press F to kick it.', 'info');
        if (inside) growl(inside, 'idle', 1);
        return;
      }
      toggleDoor(F, d);
      return;
    }
    case 'npc': startDialog(f.ent); return;
    case 'pile': pileMove(F, f); return;
    case 'stairs': {
      if (f.blocked) {
        if (f.dir < 0) logMsg('The basement is flooded.', 'info');
        else logMsg('The roof door is chained.', 'info');
        return;
      }
      return;
    }
    case 'pickup': {
      if (ITEMS[f.item.id].cat === 'gun' && !canCarry(f.item.id) && unloadGun(f.item)) { updateHud(true); return; } // no room for the gun: take what is in it
      if (!tryTake(f.item)) return;
      Audio.pickup(); logMsg('Picked up ' + f.name, 'good');
      packMessage(f.item.id);
      F.dyn.remove(f.mesh); F.interact.splice(F.interact.indexOf(f), 1); F.state.pickups.splice(F.state.pickups.indexOf(f), 1); updateHud(true);
      return;
    }
    case 'toilet': Audio.at(f.x, f.z, () => Audio.flush(), { gain: 1.6 }); makeNoise(f.x, f.z, 8); return;
    case 'elevcall': elevCall(F, f.bank); return;
    case 'elevpanel': elevPanel(F, f.car); return;
    case 'hottub': logMsg('The jets are still running.', 'info'); return;
    case 'bocce': logMsg('A game was left unfinished.', 'info'); return;
    case 'chute': logMsg('Too narrow to climb into.', 'info'); return;
    case 'alarm': {
      if (f.used) { logMsg('Already pulled.', 'info'); return; }
      f.used = true; Audio.at(f.x, f.z, () => Audio.alarm(), { gain: 2, life: 4, y: 1.6 }); makeNoise(f.x, f.z, 70, 'alarm'); P.shake = 0.3;
      logMsg('You pull the fire alarm. Every zombie on the floor heard it.', 'info');
      setTimeout(() => G.F === F && makeNoise(f.x, f.z, 70, 'alarm'), 2500);
      return;
    }
    case 'say': logMsg(f.says, 'info'); return;
    case 'exit': forceDoors(F, f); return;
    case 'board': boardHelo(F); return;
  }
}
