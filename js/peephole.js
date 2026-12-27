'use strict';
// ============================================================
//  PEEPHOLES in every apartment front door. V looks through the closed door you are facing.
//  From inside: a wide view of the hallway. From the hallway: the lens is the wrong way round, so the room is small and blurred.
//  The world does not stop while you look. (Cynthia's scene at your own door is in intro.js.)
// ============================================================
const PEEP_Y = 1.5;
function peepHardware(pivot, horiz, len) { // a brass ring on each face, dark glass in the middle
  for (const [r, l, m] of [[0.015, 0.072, MAT.lever], [0.0095, 0.075, MAT.black]]) { const q = new THREE.Mesh(gCyl(r, r, l), m); q.position.set(horiz ? len / 2 : 0, PEEP_Y, horiz ? 0 : len / 2); if (horiz) q.rotation.x = Math.PI / 2; else q.rotation.z = Math.PI / 2; pivot.add(q); }
}
const canPeep = (d) => !!d && d.kind === 'apt' && !d.open && !d.broken && d.ang < 0.05;
const peepHint = (d) => (canPeep(d) ? '<span class="sub"><b>V</b> to look through the peephole</span>' : '');
function peepAt(F) {
  const P = G.player, d = P.focus && P.focus.type === 'door' && P.focus.door; if (!canPeep(d) || P.search || G.drag) return;
  if (d.barr && d.barr.h > PEEP_Y - 0.1) { logMsg(onPieceSide(d) ? `The ${d.barr.label} is in front of the peephole.` : 'Something inside is covering the peephole.', 'info'); return; }
  if (G.introDoor === d) { if (!G.introResolved) peephole(); return; }
  const s = d.horiz ? Math.sign(d.cz - P.z) || 1 : Math.sign(d.cx - P.x) || 1, n = d.horiz ? [0, s] : [s, 0], u = F.rooms[F.roomAt(P.x, P.z)];
  P.peep = { d, n, F, inside: !!(u && u.unit === d.unit), dx: 0, dy: 0, hp: P.hp }; if (P.reloadT > 0) P.reloadT = 0; cancelMelee(); P.moving = false; P.focus = null;
  $('peephole').className = P.peep.inside ? '' : 'far'; document.body.classList.add('peep'); if (!P.peep.inside) renderer.domElement.style.filter = 'blur(2px)'; G.camera.fov = 112; G.camera.updateProjectionMatrix();
}
function endPeep() {
  const P = G.player; if (!P || !P.peep) return; P.peep = null; $('peephole').className = 'hidden'; document.body.classList.remove('peep'); renderer.domElement.style.filter = ''; G.camera.fov = G.settings.fov; G.camera.updateProjectionMatrix();
}
function updatePeep(F) { // any movement key, a click, E or V steps back from the door
  const P = G.player, e = P.peep; if (!e) return; const I = Input.pressed;
  if (e.F !== F || !canPeep(e.d) || G.grapple || P.hp < e.hp || P.hp <= 0 || I.KeyV || I.KeyE || I.KeyW || I.KeyA || I.KeyS || I.KeyD || I.KeyF || I.KeyQ || I.Space || Input.mouseClicked) { endPeep(); for (const k of ['KeyV', 'KeyE', 'KeyF', 'KeyQ', 'Space']) I[k] = false; Input.mouseClicked = false; return; }
  const s = 0.0011 * G.settings.sens; e.dx = clamp(e.dx - Input.mouseDX * s, -0.35, 0.35); e.dy = clamp(e.dy - Input.mouseDY * s, -0.3, 0.2); Input.mouseDX = Input.mouseDY = 0;
}
function peepCam() {
  const e = G.player.peep, d = e.d, cam = G.camera; cam.position.set(d.cx + e.n[0] * 0.075, PEEP_Y, d.cz + e.n[1] * 0.075); cam.rotation.set(-0.06 + e.dy, Math.atan2(-e.n[0], -e.n[1]) + e.dx, 0, 'YXZ');
}
