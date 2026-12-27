'use strict';
// ============================================================
//  THE NEWS on Chuck's monitor: a browser with a tab per story, drawn on a canvas and shown on the screen of the desk in 1313.
//  Headlines are the user's script. The photographs are taken with the game's own models while the floor loads.
// ============================================================
const NEWS_W = 1600, NEWS_H = 896, NEWS_TOP = 104, NEWS_PAPER = 'The Cascade Ledger';
const NEWS = [
  { k: 'HEALTH', tab: 'New Strain of Fentanyl', url: 'health/new-strain-of-fentanyl', head: 'New Strain of Fentanyl Wracks the PNW', time: 'Wednesday, 6:12 p.m.', cap: 'Portland on Wednesday. Hospitals across the city are over capacity.', p: [
    'Emergency rooms from Eugene to Tacoma are treating record numbers of overdose patients, and state health officials say the cause is a form of fentanyl they have not seen before.',
    'Portland hospitals admitted 340 people between Sunday night and Wednesday morning, about six times the usual number.',
    'Paramedics say naloxone, the drug that normally reverses an opioid overdose, has almost no effect. Several patients woke up hours after doctors could no longer find a pulse.',
    '“They come back, but they don’t respond to their names,” said an emergency physician who was not authorized to speak publicly. “They don’t seem to feel pain.”' ] },
  { k: 'HEALTH', tab: 'Skin green; eyes yellow', url: 'health/skin-green-eyes-yellow', head: 'New Fentanyl Strain Turns Skin Green; Eyes Yellow', time: 'Thursday, 9:40 p.m.', cap: 'A patient at a Portland hospital on Thursday. The family gave permission for this photograph.', p: [
    'Doctors in Portland on Thursday described symptoms that no known opioid causes. Within hours, the skin takes on a green tint and the whites of the eyes turn yellow.',
    'Confusion follows, then violence. Eleven hospital workers have been bitten or badly scratched since Tuesday, and two are in critical condition.',
    'Investigators do not know why some patients with no history of drug use are showing the same signs.',
    'Two hospitals have closed their emergency rooms and are turning ambulances away. Officials asked the public not to approach anyone with these symptoms, including relatives.' ] },
  { k: 'OREGON', tab: 'State of Emergency', url: 'oregon/state-of-emergency', head: 'Governor Declares State of Emergency. National Guard Activated.', time: 'Friday, 7:05 p.m.', cap: 'National Guard soldiers block a street in downtown Portland on Friday.', p: [
    'SALEM — The governor declared a statewide emergency Friday evening and ordered the National Guard into Portland, Salem and Eugene after attacks overwhelmed police in all three cities.',
    'About 2,400 soldiers will hold hospitals, bridges and highway ramps. A curfew starts at 8 p.m. No end date was given.',
    'Interstate 5 is closed in both directions through downtown Portland. Buses and trains have stopped running.',
    'Residents were told to stay home and not to try to leave the city by car. Police said the wait for emergency calls is now more than two hours.' ] },
  { k: 'PORTLAND', tab: 'Barricade your doors', url: 'portland/barricade-your-doors', head: 'General Arlington Says, “Barricade Your Doors. Do Not Engage.”', time: 'Friday, 11:48 p.m.', cap: 'A soldier at the Fourth Avenue checkpoint late Friday.', p: [
    'The general commanding National Guard forces in Portland told residents Friday night to lock themselves in, push heavy furniture against their doors and wait for help.',
    '“Barricade your doors. Do not engage,” General Arlington said at a briefing downtown.',
    'Soldiers report that the sick are drawn to noise and light. Residents should turn off televisions, move quietly and speak only when they have to.',
    'Fourth Avenue is being kept open as a supply route. The rest of downtown is not under control, a Guard spokesperson said, and patrols will not be sent into apartment buildings.' ] },
  { k: 'PORTLAND', tab: 'Rooftop rescues begin', url: 'portland/rooftop-rescues', head: 'Helo Rescue Operations Begin on High-Rise Rooftops', time: 'Saturday, 7:31 a.m.', live: true, cap: 'A National Guard helicopter over downtown Portland early Saturday.', p: [
    'Helicopter crews began lifting people off downtown rooftops at first light Saturday, after the streets around several apartment towers could no longer be cleared.',
    'Smoke is making it hard for pilots to see people waiting. The Guard said crews will go where they see a signal flare.',
    'Residents were warned not to use elevators. Stairwells in many buildings are blocked or occupied by the sick.',
    'About 60 people had been flown out by 7 a.m. Two helicopters turned back with damage over the south end of downtown. The Guard did not say what caused it.' ] },
];
const newsWords = (s) => (s.head + ' ' + s.p.join(' ')).split(/\s+/).length;
let _news = null; // { c, g, tex, pages, home, cur, scroll, tabs, page }

// ---------------- photographs ----------------
function newsPhoto(S, cam, tone) { // one picture taken with the game's renderer, cropped to the shape used on the page
  const el = renderer.domElement, c = document.createElement('canvas'); c.width = 1240; c.height = 560; if (el.width < 8 || el.height < 8) return c;
  cam.aspect = el.width / el.height; if (cam.aspect < 1240 / 560) cam.fov = 2 * Math.atan(Math.tan(cam.fov * Math.PI / 360) * (1240 / 560) / cam.aspect) * 180 / Math.PI; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  REAL.u.uLVs.value.w = 0; renderer.toneMapping = tone ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping; renderer.setClearColor(0xb9c2c4, 1); renderer.clear(); renderer.render(S, cam); renderer.setClearColor(0x000000, 1);
  let w = el.width, h = w * 560 / 1240; if (h > el.height) { h = el.height; w = h * 1240 / 560; }
  const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(el, (el.width - w) / 2, (el.height - h) / 2, w, h, 0, 0, 1240, 560); return c;
}
function newsPhotos() {
  const cam = (x, y, z, X, Y, Z, fov) => { const c = new THREE.PerspectiveCamera(fov, 2, 0.05, 9800); c.position.set(x, y, z); c.lookAt(X, Y, Z); return c; }, out = [], y0 = CITY.root.position.y, self = CITY.self && CITY.self.visible, wk = _wreck && _wreck.g.visible;
  if (_wreck) _wreck.g.visible = false; CITY.root.position.y = 0;
  out[0] = newsPhoto(CITY.scene, cam(250, 95, 330, 40, 40, -120, 40));
  { const S = new THREE.Scene(), h = makeHumanoid(Object.assign(looksFor('normie', true, new RNG(4), true), { cap: false, shirt: 0xa9bec4, glasses: false, headset: false, skin: 0x8fac86 })); S.add(new THREE.HemisphereLight(0xf6f2ee, 0x8a8480, 1.5)); const l = new THREE.DirectionalLight(0xfff0e4, 0.9); l.position.set(1, 1.5, 2); S.add(l); h.parts.head.rotation.set(0.12, -0.3, 0.12); S.add(h.group); h.group.updateMatrixWorld(true); const v = h.parts.head.localToWorld(new THREE.Vector3(0, 0.12, 0)); { const pm = new THREE.MeshLambertMaterial({ color: 0xe9ecec }), w = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), pm); w.scale.set(0.42, 0.24, 0.12); w.position.set(v.x, v.y + 0.02, v.z - 0.17); S.add(w); const b = new THREE.Mesh(new THREE.BoxGeometry(3, 3, 0.1), new THREE.MeshLambertMaterial({ color: 0x9fb0b2 })); b.position.set(v.x, v.y, v.z - 0.6); S.add(b); } out[1] = newsPhoto(S, cam(v.x + 0.13, v.y + 0.07, v.z + 0.72, v.x + 0.02, v.y + 0.012, v.z, 14), true); }
  buildStreet(); STREET.todo = STREET.todo.slice(0, 9); finishStreet(); for (const e of STREET.guards) { e.threat = false; animateHuman(e, 0); e.parts.armR.rotation.x = -0.75; e.parts.elbowR.rotation.x = -0.9; e.parts.armL.rotation.x = -0.6; e.parts.armL.rotation.z = 0.4; e.parts.elbowL.rotation.x = -1.1; }
  out[2] = newsPhoto(CITY.scene, cam(-6.4, 1.9, -13.2, -10.9, 1.0, -21, 44));
  { const e = STREET.guards[4]; e.mesh.updateMatrixWorld(true); const v = e.parts.head.localToWorld(new THREE.Vector3(0, 0.1, 0)); out[3] = newsPhoto(CITY.scene, cam(v.x + 0.75, v.y + 0.02, v.z + 1.55, v.x + 0.12, v.y - 0.16, v.z, 34)); }
  clearStreet();
  { const h = bareHelo(); h.g.position.set(60, 118, 60); h.g.rotation.set(0.05, 0.5, -0.12, 'YXZ'); CITY.scene.add(h.g); out[4] = newsPhoto(CITY.scene, cam(58, 113, 82, 58.5, 116.5, 60, 44)); CITY.scene.remove(h.g); freeGroup(h.g); }
  CITY.root.position.y = y0; if (_wreck) _wreck.g.visible = wk; renderer.toneMapping = THREE.ACESFilmicToneMapping; return out;
}
function bareHelo() { // the rescue helicopter without its crew, and without touching the game's camera
  const far = G.camera.far, h = buildHelo(); G.camera.far = far; G.camera.updateProjectionMatrix(); for (const e of h.crew) h.g.remove(e.mesh); if (h.g.parent) h.g.parent.remove(h.g); return h;
}

// ---------------- pages ----------------
function newsWrap(g, text, w) { const out = []; let l = ''; for (const t of text.split(' ')) { const q = l ? l + ' ' + t : t; if (g.measureText(q).width > w && l) { out.push(l); l = t; } else l = q; } out.push(l); return out; }
function newsHead(g, y) { // masthead
  g.fillStyle = '#111'; g.font = 'bold 50px Georgia, serif'; g.textAlign = 'center'; g.fillText(NEWS_PAPER, NEWS_W / 2, y + 58); g.fillStyle = '#555'; g.font = '22px Arial, sans-serif'; g.fillText('News    Portland    Oregon    Health    Weather    Traffic', NEWS_W / 2, y + 100); g.fillStyle = '#111'; g.fillRect(180, y + 118, 1240, 2); g.textAlign = 'left'; return y + 118;
}
function newsPage(s, photo) {
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = NEWS_W; let H = 0;
  for (const draw of [false, true]) { // measured first, then drawn at its real height
    if (draw) { c.height = H; g.fillStyle = '#fff'; g.fillRect(0, 0, NEWS_W, H); } let y = newsHead(g, 0) + 58; const T = (t, x, col) => { g.fillStyle = col; g.fillText(t, x, y); };
    g.font = 'bold 24px Arial, sans-serif'; if (s.live) { g.fillStyle = '#c01818'; g.fillRect(180, y - 25, 160, 34); T('UPDATING', 194, '#fff'); T(s.k, 362, '#a01c1c'); } else T(s.k, 180, '#a01c1c');
    g.font = 'bold 66px Georgia, serif'; y += 16; for (const l of newsWrap(g, s.head, 1240)) { y += 74; T(l, 180, '#111'); }
    g.font = '26px Arial, sans-serif'; y += 52; T('Staff report   |   ' + s.time, 180, '#666'); y += 32; if (draw) g.drawImage(photo, 180, y, 1240, 560); y += 560 + 36; g.font = 'italic 24px Georgia, serif'; T(s.cap, 180, '#666'); y += 26;
    g.font = '37px Georgia, serif'; for (const p of s.p) { y += 20; for (const l of newsWrap(g, p, 1240)) { y += 54; T(l, 180, '#1c1c1c'); } } H = Math.ceil(y + 90);
  }
  return c;
}
function newsHome(photo) { // the front page he passes through on the way to the governor's story
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = NEWS_W; c.height = NEWS_H - NEWS_TOP; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); newsHead(g, 0); g.drawImage(photo, 180, 150, 760, 343); let y = 510; g.fillStyle = '#111'; g.font = 'bold 48px Georgia, serif'; for (const l of newsWrap(g, NEWS[2].head, 760)) { y += 54; g.fillText(l, 180, y); }
  g.fillStyle = '#ddd'; g.fillRect(970, 150, 2, 560); y = 150; for (const s of [NEWS[1], NEWS[0]]) { g.font = 'bold 22px Arial, sans-serif'; g.fillStyle = '#a01c1c'; y += 26; g.fillText(s.k, 1000, y); g.font = 'bold 36px Georgia, serif'; g.fillStyle = '#111'; for (const l of newsWrap(g, s.head, 420)) { y += 44; g.fillText(l, 1000, y); } g.font = '22px Arial, sans-serif'; g.fillStyle = '#666'; y += 40; g.fillText(s.time, 1000, y); y += 40; g.fillStyle = '#ddd'; g.fillRect(1000, y - 14, 420, 2); }
  return c;
}
function newsInit() {
  if (_news) return _news; const c = document.createElement('canvas'); c.width = NEWS_W; c.height = NEWS_H; const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const ph = newsPhotos(); _news = { c, g: c.getContext('2d'), tex, pages: NEWS.map((s, i) => newsPage(s, ph[i])), home: newsHome(ph[2]), page: 4, tabs: [0, 1, 2, 3, 4], scroll: 0, cur: [1500, 560] }; newsDraw(); return _news;
}
const newsMax = (i) => (i === 'home' ? 0 : Math.max(0, _news.pages[i].height - (NEWS_H - NEWS_TOP)));
function newsDraw() {
  const N = _news, g = N.g, n = N.tabs.length, w = Math.min(330, 1500 / n), url = N.page === 'home' ? '' : NEWS[N.page].url, src = N.page === 'home' ? N.home : N.pages[N.page], vh = NEWS_H - NEWS_TOP;
  g.fillStyle = '#d5d8dc'; g.fillRect(0, 0, NEWS_W, 48); g.font = '20px Arial, sans-serif'; g.textAlign = 'left';
  N.tabs.forEach((t, i) => { const on = i === n - 1, x = 8 + i * w; g.fillStyle = on ? '#fff' : '#c3c7cc'; g.fillRect(x, 8, w - 4, 40); g.fillStyle = '#8a1c1c'; g.fillRect(x + 12, 19, 16, 18); g.save(); g.beginPath(); g.rect(x + 36, 8, w - 74, 40); g.clip(); g.fillStyle = '#222'; g.fillText(t === 'home' ? NEWS_PAPER : NEWS[t].tab, x + 38, 35); g.restore(); g.fillStyle = '#666'; g.fillText('×', x + w - 28, 35); });
  g.fillStyle = '#444'; g.font = '28px Arial, sans-serif'; g.fillText('+', 16 + n * w, 37); g.fillStyle = '#fff'; g.fillRect(0, 48, NEWS_W, 56); g.fillStyle = '#777'; g.fillText('←   →', 20, 86); g.fillStyle = '#eceef1'; g.fillRect(130, 56, 1440, 40); g.fillStyle = '#333'; g.font = '22px Arial, sans-serif'; g.fillText(NEWS_PAPER + (url ? '  /  ' + url : ''), 150, 84);
  g.fillStyle = '#fff'; g.fillRect(0, NEWS_TOP, NEWS_W, vh); const s = clamp(N.scroll, 0, newsMax(N.page)), sh = Math.min(vh, src.height - s); g.drawImage(src, 0, s, NEWS_W, sh, 0, NEWS_TOP, NEWS_W, sh); g.fillStyle = '#c4c8cc'; g.fillRect(0, NEWS_TOP - 2, NEWS_W, 2);
  if (newsMax(N.page)) { g.fillStyle = '#f0f0f0'; g.fillRect(NEWS_W - 18, NEWS_TOP, 18, vh); const bh = vh * vh / src.height; g.fillStyle = '#a8adb3'; g.fillRect(NEWS_W - 15, NEWS_TOP + (vh - bh) * s / newsMax(N.page), 12, bh); }
  { const [x, y] = N.cur; g.beginPath(); for (const [a, b] of [[0, 0], [0, 34], [8, 27], [14, 40], [20, 37], [14, 25], [25, 25]]) g.lineTo(x + a, y + b); g.closePath(); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#111'; g.stroke(); }
  N.tex.needsUpdate = true;
}
function newsOpen(i) { const N = _news; if (N.page === 'home' && i !== 'home') N.tabs.pop(); N.tabs = N.tabs.filter((t) => t !== i); N.tabs.push(i); N.page = i; N.scroll = 0; newsDraw(); }
// the lit picture on the monitor in 1313. It stays on the desk, showing whatever he read last, and moves with it
function chuckScreen(F) {
  const A = F.playerApt; if (!A || !A.desk) return null; const w = A.toW(A.desk.r), p = F.pieces.find((q) => q.unit === '1313' && q.label === 'desk'), x = w[2] - 0.1846, z = (w[1] + w[3]) / 2; if (!p) return null;
  const N = newsInit(), m = new THREE.Mesh(new THREE.PlaneGeometry(0.636, 0.355), new THREE.MeshBasicMaterial({ map: N.tex, fog: false, toneMapped: false })); m.position.set(x - p.home.x, 1.0425, z - p.home.z); m.rotation.y = -Math.PI / 2; p.mesh.add(m); if (F.mood === 'blackout') m.visible = false; return { x, y: 1.0425, z };
}

// ============================================================
//  THE HELICOPTER that goes down three blocks south. The wreck burns for the rest of the game
// ============================================================
const WRECK = { x: 53, y: 8.8, z: 124, fall: 3.4 }; let _wreck = null;
function startWreck(landed) {
  clearWreck(); const h = bareHelo(), g = new THREE.Group(); CITY.root.add(g); g.add(h.g); h.g.scale.setScalar(1.45); _wreck = { g, h, t: landed ? WRECK.fall : 0, pt: 0, puffs: [], fl: [], down: false }; flameMats(); if (landed) wreckDown(true);
}
function wreckDown(quiet) {
  const w = _wreck, h = w.h.g; w.down = true; h.position.set(WRECK.x, WRECK.y + 1.1, WRECK.z); h.rotation.set(0.5, 2.2, -0.34, 'YXZ'); w.h.rotor.rotation.z = 0.2; for (const m of h.children) if (m.isMesh && m.geometry.type === 'CircleGeometry') m.visible = false; // no blur: the blades have stopped
  for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 1 + i * 0.55; w.fl.push(flame(w.g, WRECK.x + Math.cos(a) * r, WRECK.y, WRECK.z + Math.sin(a) * r * 0.7, 3.2 + i % 3, 5 + (i % 4) * 1.6)); }
  for (let i = 0; i < 22; i++) { const m = new THREE.Sprite(_sootMat.clone()); m.userData = { a: i / 22, s: (i * 37 % 10) / 10 }; w.g.add(m); w.puffs.push(m); } w.hit = quiet ? 99 : 0;
  if (quiet) return; w.ball = []; for (let i = 0; i < 12; i++) { const m = flame(w.g, WRECK.x + (Math.random() - 0.5) * 7, WRECK.y + Math.random() * 3, WRECK.z + (Math.random() - 0.5) * 5, 1, 1); m.center.set(0.5, 0.3); w.ball.push(m); }
}
function updateWreck(dt) {
  const w = _wreck; if (!w) return; const h = w.h.g; h.visible = !w.hold; if (w.hold) return; w.t += dt;
  if (!w.down) {
    const k = Math.min(1, w.t / WRECK.fall), a = w.t * 2.3 + w.t * w.t * 0.5; h.position.set(lerp(WRECK.x + 16, WRECK.x, k), lerp(58, WRECK.y + 1.5, Math.pow(k, 1.9)), lerp(WRECK.z + 62, WRECK.z, k)); h.rotation.set(0.25 + k * 0.25, a, -0.2 - k * 0.2, 'YXZ'); w.h.rotor.rotation.y += dt * 13; w.h.tail.rotation.z += dt * 4;
    w.pt -= dt; if (w.pt <= 0) { w.pt = 0.045; const m = new THREE.Sprite(_sootMat.clone()); m.position.copy(h.position); m.position.y += 2; m.userData = { t: 0 }; w.g.add(m); (w.trail = w.trail || []).push(m); }
    if (w.t >= WRECK.fall) wreckDown();
  }
  for (const m of w.trail || []) { m.userData.t += dt; const t = m.userData.t; m.scale.setScalar(2 + t * 1.8); m.position.y += dt * 0.8; m.material.opacity = 0.6 * Math.max(0, 1 - t / 9); if (t > 9) w.g.remove(m); } if (w.trail) w.trail = w.trail.filter((m) => m.userData.t <= 9);
  if (!w.down) return; w.hit += dt; for (const f of w.fl) flicker(f, Math.min(1, 0.3 + w.hit * 0.8));
  if (w.ball) { const k = w.hit; for (const [i, m] of w.ball.entries()) { const s = (10 + i % 4 * 4.5) * Math.min(1, k * 6) * Math.max(0, 1 - Math.max(0, k - 0.35) / 1.1); m.scale.set(s, s * 1.25, 1); m.position.y += dt * 4; } if (k > 1.5) { for (const m of w.ball) w.g.remove(m); w.ball = null; } }
  for (const m of w.puffs) { const u = m.userData; u.a += dt / 26; if (u.a > 1) u.a -= 1; const on = u.a * 26 < w.hit || w.hit > 90; m.visible = on; const q = u.a; m.position.set(WRECK.x + q * q * 26 + (u.s - 0.5) * 5 * q, WRECK.y + 2 + q * 62, WRECK.z + q * 9 + (u.s - 0.5) * 6 * q); m.scale.setScalar(4 + q * 22); m.material.opacity = 0.62 * Math.min(1, q * 9) * (1 - q); }
}
function clearWreck() { const w = _wreck; if (!w) return; _wreck = null; CITY.root.remove(w.g); freeGroup(w.g); }
