'use strict';
// ============================================================
//  OPENING SCENE. Chuck at the computer, five news stories, an explosion, a helicopter going down outside his window.
//  Then you are Chuck, and Cynthia is at the door (intro.js).
//  A list of shots. angle: Chuck from somewhere new as he clicks. read: over his shoulder, then square on the screen, scrolling.
//  Left click goes to the next story, Space skips the scene.
// ============================================================
const readTime = (i) => clamp(newsWords(NEWS[i]) / 4.1 + 2.5, 14, 32);
function shotList() {
  const L = []; NEWS.forEach((s, i) => { L.push({ k: 'angle', i, a: i, d: i === 0 ? 4 : i === 2 ? 3.7 : 2.7, clicks: i === 0 ? [] : i === 2 ? [[0.9, 'home'], [2.5, 2]] : [[1.2, i]] }); L.push({ k: 'read', i, d: readTime(i) + 2.4 }); });
  L.push({ k: 'eyes', d: 4.6 }, { k: 'boom', d: 1.5 }, { k: 'run', d: 1.9 }, { k: 'window', d: 8.2 }); return L;
}
function startCine(spot) {
  const F = G.F, A = F.playerApt, k = A.toW(A.desk.r), h = makeHumanoid(Object.assign(looksFor('chuck', true, new RNG(11), false), { moveEyes: true })); F.dyn.add(h.group); newsInit(); _news.tabs = []; _news.cur = [1500, 560]; newsOpen(0); clearWreck();
  G.cine = { n: 0, q: 0, h, spot, yaw: G.player.yaw, seat: { x: k[0] - 0.36, z: (k[1] + k[3]) / 2 }, scr: { x: k[2] - 0.185, y: 1.0425, z: (k[1] + k[3]) / 2 }, shots: shotList(), press: 0, tick: -1, noise: 4 };
  const l = G.firePool && G.firePool[0]; if (l) { G.cine.fl = l; l.userData.busy = true; } // light from the screen, later the flash
  $('fade').style.opacity = 1; document.body.classList.add('cine'); $('cine-skip').textContent = 'CLICK for the next story · SPACE to skip'; $('click-to-play').classList.add('hidden'); cineAudio(); poseChuck(G.cine);
}
const cineEase = (t, a, b) => { const k = clamp((t - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };

// ---------------- Chuck ----------------
// armL is on his right, the side the mouse is on
const SITTING = { by: -0.385, T: 0.1, th: -1.5, sh: 1.42, aL: -0.86, eL: -0.6, zL: -0.06, aR: -0.76, eR: -0.8, zR: 0.2, hd: 0.12 }, STANDING = { by: 0, T: 0.02, th: 0, sh: 0.04, aL: 0, eL: -0.2, zL: 0, aR: 0, eR: -0.2, zR: 0, hd: 0 };
function poseChuck(C) {
  const s = C.shots[C.n], q = C.q, p = C.h.parts, g = C.h.group, t = G.time; let up = 0, x = C.seat.x, z = C.seat.z, f = Math.PI / 2, run = 0, hy = 0, jolt = 0; // f: which way he faces
  if (s.k === 'boom') { jolt = cineEase(q, 0, 0.12) * (1 - cineEase(q, 0.5, 1.3)); hy = -1.05 * cineEase(q, 0.35, 0.75); }
  if (s.k === 'run') { up = cineEase(q, 0, 0.42); const W = [[C.seat.x, C.seat.z], [C.seat.x - 0.55, C.seat.z + 0.35], [C.seat.x - 0.95, C.seat.z + 0.95], [C.spot.x, C.spot.z]], k = clamp((q - 0.12) / 1.5, 0, 1) * 3, i = Math.min(2, Math.floor(k)), u = k - i; x = lerp(W[i][0], W[i + 1][0], u); z = lerp(W[i][1], W[i + 1][1], u); const to = Math.atan2(W[i + 1][0] - W[i][0], W[i + 1][1] - W[i][1]); f = k >= 3 ? 0 : lerpAngle(Math.PI / 2, to, cineEase(q, 0.05, 0.4)); if (k > 2.6) f = lerpAngle(to, 0, (k - 2.6) / 0.4); run = k > 0 && k < 3 ? 1 : 0; }
  if (s.k === 'window') { up = 1; x = C.spot.x; z = C.spot.z; f = 0; }
  const L = (n) => lerp(SITTING[n], STANDING[n], up), sw = Math.sin(q * 11) * 0.75 * run, click = C.press > 0 ? Math.sin(C.press / 0.18 * Math.PI) * 0.05 : 0;
  g.position.set(x, 0, z); g.rotation.y = f; C.h.body.position.y = L('by') + Math.abs(Math.sin(q * 11)) * 0.03 * run; p.torso.rotation.x = L('T') + Math.sin(t * 1.7) * 0.007 - jolt * 0.16 + run * 0.16; p.torso.rotation.y = hy * 0.25;
  p.legL.rotation.x = L('th') + sw; p.legR.rotation.x = L('th') - sw; p.kneeL.rotation.x = L('sh') + Math.max(0, -Math.sin(q * 11 + 0.6)) * run; p.kneeR.rotation.x = L('sh') + Math.max(0, Math.sin(q * 11 + 0.6)) * run;
  p.armL.rotation.x = L('aL') - sw * 0.9 - jolt * 0.3; p.armR.rotation.x = L('aR') + sw * 0.9 - jolt * 0.35; p.elbowL.rotation.x = L('eL') - run * 0.9 - jolt * 0.4 + click; p.elbowR.rotation.x = L('eR') - run * 0.9 - jolt * 0.4; p.armL.rotation.z = L('zL'); p.armR.rotation.z = L('zR') * -1;
  p.head.rotation.set(L('hd') - jolt * 0.2 + (s.k === 'window' ? 0.12 : 0) + (s.k === 'read' || s.k === 'eyes' ? 0 : Math.sin(t * 0.6) * 0.012), hy * 0.75, 0);
  // reading: four short jumps along a line, then back to the start of the next one. His left to his right
  let ex = 0, ey = 0.12; if (s.k === 'eyes' || s.k === 'angle' || s.k === 'read') { const T = 1.15, u = (s.k === 'eyes' ? q : t) % T, ln = Math.floor((s.k === 'eyes' ? q : t) / T) % 4, st = [0, 0.24, 0.47, 0.71]; let k = 0; for (const [i, a] of st.entries()) k += cineEase(u, a, a + 0.045) * (i ? 1 : 0); k = k / 3 * (1 - cineEase(u, 1.0, 1.09)); ex = lerp(0.2, -0.2, k); ey = 0.06 + ln * 0.035; } if (s.k === 'boom') { ex = -0.35 * cineEase(q, 0.12, 0.2); ey = 0; }
  for (const e of p.head.userData.eyes || []) e.rotation.set(ey, ex, 0);
}

// ---------------- camera ----------------
let _cv = null;
function cineCam() {
  const C = G.cine, cam = G.camera, s = C.shots[C.n], q = C.q, S = C.seat, R = C.scr, V = _cv = _cv || [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]; poseChuck(C); C.h.group.updateMatrixWorld(true);
  const pos = V[0], look = V[1], head = C.h.parts.head.localToWorld(V[2].set(0, 0.12, 0)), at = (a, b, y) => pos.set(S.x + a, y, S.z + b), k = q / s.d; let fov = 46, sh = 0, show = true; look.copy(head);
  if (s.k === 'angle') {
    if (s.a === 0) { at(lerp(0.1, 0.32, k), lerp(2.05, 1.75, k), 1.55); look.y -= 0.12; look.x += 0.16; fov = 44; } // from the window side
    else if (s.a === 1) { at(lerp(-0.12, 0.08, k), -1.35, 1.3); look.x += 0.25; look.y -= 0.12; fov = 44; } // profile, from his left
    else if (s.a === 2) { at(-1.55, lerp(1.7, 1.45, k), 2.05); look.lerp(V[3].set(R.x, R.y, R.z), 0.45); fov = 42; } // high, behind him: the screen changes twice
    else if (s.a === 3) { at(0.62, lerp(0.86, 0.8, k), 0.93); look.set(S.x + 0.33, 0.9, S.z + 0.2); look.lerp(head, 0.3 * k + 0.12); fov = 50; } // low on the desk: his hand on the mouse
    else { at(0.78, lerp(-0.42, -0.34, k), 1.36); fov = 40; look.y -= 0.03; } // beside the monitor, looking at him
  } else if (s.k === 'read') { // behind his right shoulder, then past it until the screen fills the view
    const u = cineEase(q, 1.1, 2.4), hf = Math.tan(20 * Math.PI / 180), d = Math.max(0.355 / 2 / hf, 0.636 / 2 / hf / cam.aspect) * 1.045; at(lerp(-0.62, -0.5, cineEase(q, 0, 1.4)), lerp(0.42, 0.36, cineEase(q, 0, 1.4)), 1.42); pos.lerp(V[3].set(R.x - d, R.y, R.z), u); pos.z += Math.sin(u * Math.PI) * 0.12; look.set(R.x, R.y, R.z); fov = lerp(46, 40, u); show = u < 0.42;
  } else if (s.k === 'eyes') { pos.copy(head); pos.x += 0.33; pos.y += 0.012; pos.z += lerp(-0.03, 0.03, k); look.y -= 0.018; fov = lerp(18, 16.5, k); }
  else if (s.k === 'boom') { at(0.72, -0.5, 1.4); fov = 46; look.z += 0.1; sh = Math.pow(1 - k, 2) * 0.07; }
  else if (s.k === 'run') { pos.set(S.x - 0.55, 1.5, S.z - 1.75); look.y -= 0.25; look.lerp(V[3].set(C.spot.x, 1.3, C.spot.z), 0.35); fov = 58; sh = 0.006; }
  else { const u = cineEase(q, 5.9, 7.9); pos.set(C.spot.x + 0.3, 1.78, C.spot.z - lerp(0.95, 0.8, cineEase(q, 0, 5))); pos.lerp(V[3].set(C.spot.x, EYE, C.spot.z), u); const w = C.look; look.set(w[0], w[1], w[2]); fov = lerp(48, G.settings.fov, u); if (_wreck && _wreck.down) sh = Math.max(0, 1 - _wreck.hit / 1.4) * 0.03; show = Math.hypot(pos.x - C.spot.x, pos.z - C.spot.z) > 0.4; }
  cam.position.set(pos.x + (Math.random() - 0.5) * sh, pos.y + (Math.random() - 0.5) * sh, pos.z + (Math.random() - 0.5) * sh); const dx = look.x - pos.x, dy = look.y - pos.y, dz = look.z - pos.z; cam.rotation.set(Math.atan2(dy, Math.hypot(dx, dz)), Math.atan2(-dx, -dz), sh * (Math.random() - 0.5) * 0.6, 'YXZ');
  C.h.group.visible = show; if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); }
}

// ---------------- what happens when ----------------
function mouseClick() { G.cine.press = 0.18; Audio.play('dry', { gain: 0.9, rate: 1.5 }) || Audio.click(); }
function cineNext(C) { C.n++; C.q = 0; C.done = 0; C.stage = 0; }
function updateCine(dt) {
  const C = G.cine, P = G.player, now = performance.now(), step = Math.max(dt, Math.min(0.3, (now - (C.now || now)) / 1000)); C.now = now; C.q += step; C.press = Math.max(0, C.press - step); P.yaw = C.yaw; P.pitch = C.pitch || 0; P.x = C.spot.x; P.z = C.spot.z;
  if (Input.pressed.Space || Input.pressed.Enter) { cineSkip(C); return; } let s = C.shots[C.n];
  if (Input.mouseClicked && (C.n || C.q > 0.6) && ['angle', 'read', 'eyes'].includes(s.k)) { for (const [, pg] of s.clicks || []) if (_news.page !== pg) newsOpen(pg); cineNext(C); while (C.shots[C.n].k === 'read' && s.k === 'read') cineNext(C); if (C.shots[C.n].k === 'boom') cineBoom(C); s = C.shots[C.n]; }
  if (C.q >= s.d) { if (C.n === C.shots.length - 1) { G.knockN = 1; endCine(); return; } cineNext(C); s = C.shots[C.n]; if (s.k === 'boom') cineBoom(C); }
  if (C.n === 0 && !C.lit && C.q > 0.25) { C.lit = true; $('fade').style.transition = 'opacity 1.6s'; $('fade').style.opacity = 0; }
  if (C.n === 0 && C.stage !== 1 && C.q > 1.2) { C.stage = 1; subtitle('', 'SATURDAY. 7:42 AM. UNIT 1313.', 2.4); }
  // the pointer and the pages
  if (s.k === 'angle') { while ((C.done || 0) < s.clicks.length && C.q >= s.clicks[C.done || 0][0]) { mouseClick(); newsOpen(s.clicks[C.done || 0][1]); C.done = (C.done || 0) + 1; } }
  if (s.k === 'read') {
    const m = newsMax(s.i), t0 = 4.4, t1 = s.d - 2.2, n = Math.max(1, Math.round(m / 118)), u = clamp((C.q - t0) / (t1 - t0), 0, 1) * n, i = Math.floor(u), y = u >= n ? m : (i + cineEase(u - i, 0, 0.42)) / n * m; if (Math.abs(y - _news.scroll) > 0.3) { _news.scroll = y; newsDraw(); }
    if (i !== C.tick && i > 0 && i <= n && C.q > t0) Audio.noise(0.02, 1500, 2, 0.05, 0.012, 'bandpass'); C.tick = i;
  }
  // what comes through the glass: faint at first, close by the last story
  const at = s.i === undefined ? 5 : s.i; C.noise -= step; if (C.noise <= 0 && at >= 1) { C.noise = [9, 7, 4.5, 3.2, 2.2, 1.6][at] * (0.6 + Math.random() * 0.8); const v = [0, 0.16, 0.24, 0.4, 0.6, 0.8][at]; if (_cineA) glide(_cineA.crowd.gain, v, 0.05); cineCue(Math.random() < 0.45 ? 'scream' : Math.random() < 0.5 ? 'pop' : 'burst'); }
  if (_cineA) { const near = s.k === 'read' && s.i === 4 ? Math.pow(C.q / s.d, 2) * 0.4 : s.k === 'eyes' ? lerp(0.4, 1.3, C.q / s.d) : s.k === 'boom' || s.k === 'run' ? 0.8 : s.k === 'window' && _wreck && !_wreck.down ? 1.1 : 0; glide(_cineA.pass.gain, near, 0.15); }
  if (C.fl) { const t = C.since === undefined ? -1 : (C.since += step); if (t < 0) { C.fl.color.setHex(0xc4d6ff); C.fl.intensity = 0.55; C.fl.distance = 2.2; C.fl.position.set(C.scr.x - 0.25, C.scr.y + 0.12, C.scr.z); } else { C.fl.color.setHex(0xff8a30); C.fl.intensity = Math.max(0, 26 * (1 - t / 1.7)) * (0.75 + Math.random() * 0.25); C.fl.distance = 11; C.fl.position.set(C.spot.x, 1.9, C.spot.z + 0.2); } }
  if (s.k === 'window') {
    if (!C.look) { C.look = [0, 0, 0]; if (_wreck.hold) { _wreck.hold = false; updateWreck(0.001); } } const w = _wreck, h = w.h.g.position, y = CITY.root.position.y, f = Math.min(1, step * 5), t = w.down ? [WRECK.x, WRECK.y + 3 + y, WRECK.z] : [h.x, h.y + y, h.z]; for (let i = 0; i < 3; i++) C.look[i] = C.q < 0.05 ? t[i] : lerp(C.look[i], t[i], f);
    if (w.down && !C.hit) { C.hit = true; setTimeout(() => { if (G.F) { bigBoom(0.75); if (G.cine) Audio.play('glass', { gain: 0.25, delay: 0.1 }); } }, 230); }
    const on = (n, t2, fn) => { if ((C.stage || 0) === n && C.q >= t2) { C.stage = n + 1; fn(); } }; on(0, 5.2, () => { knockBurst(); subtitle(CYN, KNOCK_LINES[1], 2.6); }); on(1, 7.0, () => { knockBurst(); subtitle(CYN, KNOCK_LINES[0], 4); });
    C.yaw = Math.atan2(-(C.look[0] - C.spot.x), -(C.look[2] - C.spot.z)); C.pitch = Math.atan2(C.look[1] - EYE, Math.hypot(C.look[0] - C.spot.x, C.look[2] - C.spot.z));
  }
}
function cineBoom(C) { C.since = 0; bigBoom(); document.body.classList.add('cine-late'); startWreck(); _wreck.hold = true; }
function cineSkip(C) { if (_news.page !== 4) { _news.tabs = [0, 1, 2, 3]; newsOpen(4); } if (C.since === undefined) bigBoom(); if (!_wreck || !_wreck.down) startWreck(true); if ((C.stage || 0) < 1 || C.shots[C.n].k !== 'window') { subtitle(CYN, KNOCK_LINES[1], 4); G.knockN = 0; } else G.knockN = 1; knockBurst(); endCine(); }
function endCine(quiet) { // also when quitting halfway
  const C = G.cine; if (!C) return; G.cine = null; if (C.fl) { C.fl.intensity = 0; C.fl.distance = 8; C.fl.color.setHex(0xff8a30); C.fl.userData.busy = false; } if (C.h.group.parent) C.h.group.parent.remove(C.h.group); document.body.classList.remove('cine', 'cine-late'); cineAudioStop();
  $('fade').style.opacity = 0; G.camera.fov = G.settings.fov; G.camera.updateProjectionMatrix(); if (!quiet) { G.player.shake = 0; const a = C.look || [WRECK.x, CITY.root.position.y + WRECK.y, WRECK.z]; G.player.yaw = Math.atan2(-(a[0] - C.spot.x), -(a[2] - C.spot.z)); wakeUp(); G.player.pitch = Math.atan2(a[1] - EYE, Math.hypot(a[0] - C.spot.x, a[2] - C.spot.z)); }
}
