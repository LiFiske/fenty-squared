'use strict';
// ============================================================
//  THINGS THAT POINT YOU AT THE WAYS OUT
//  Chuck's remark on floor 15, and the woman who comes running up the stairs from the lobby.
// ============================================================
const EVENTS = { chance: 0.3, lead: 0.9 }; // odds each time you come to a new flight of stairs; seconds between her and the zombies
const newEvents = () => ({ roof: false, roofT: 0, lobby: false, rolled: {}, pend: null });

function updateEvents(F, dt) {
  const E = G.ev, P = G.player; if (!E || G.state !== 'play' || !G.introDone || G.ending || P.fall || P.vault || G.grapple) return;
  // floor 15 without a flare gun
  if (!E.roof && F.num === TOP_FLOOR && !shaftAt(F, P.x, P.z) && !playerInAnyCar()) {
    E.roofT += dt; if (invCount('flare_gun') || G.rescue) E.roof = true;
    else if (E.roofT > 6) { E.roof = true; subtitle('Chuck', '"I bet a helo could land up there. I wonder if anyone has a flare gun in the building?"', 8); }
  }
  // the runner
  const s = shaftAt(F, P.x, P.z);
  if (!E.lobby && s && Math.abs(P.y) < 0.3 && F.num >= 3 && s.lo < 0 && !s.shut(0) && !s.shutUp(-1)) {
    const key = s.k + F.num; if (!E.rolled[key]) { E.rolled[key] = true; if (Math.random() < EVENTS.chance) startRunner(F, s); }
  }
  if (E.pend) { E.pend.t -= dt; if (E.pend.t <= 0) { const p = E.pend; E.pend = null; sendChasers(F, p); } }
  for (const e of ENT.list) if (e.lobby === 1 && !e.dead && !E.pend) {
    if (e.script || dist2(e.x, e.z, P.x, P.z) > 7 || !sameLevel(e, P) || !losClear(F, e.x, e.z, P.x, P.z, true)) continue;
    if (ENT.list.some((z) => z.kind === 'zombie' && !z.dead && (z.chaser || (z.state === 'chase' && dist2(z.x, z.z, e.x, e.z) < 8 && sameLevel(z, e))))) continue;
    e.lobby = 2; e.mood = (e.mood || 0) + 2; e.rot = Math.atan2(P.x - e.x, P.z - e.z);
    subtitle(e.name, '"I just came from the lobby. Someone chained up the doors and it\'s overrun with those things! You\'ll need a crowbar to open the doors!"', 10);
  }
}
function playerInAnyCar() { for (let i = 0; i < 4; i++) if (playerInCar(i)) return true; return false; }
function startRunner(F, s) { // she starts one storey below you
  const E = G.ev, seed = 1 + Math.floor(Math.random() * 1e8), p = s.map.f(sideU(s, true), s.V1 - 0.15); E.lobby = true;
  const e = spawnEnt(F, { kind: 'npc', type: 'normie', male: false, name: makeName(new RNG(seed), 'normie', false), x: p[0], y: -SH, z: p[1], hiding: false, seed, lobby: 1 });
  e.script = { k: 'runner', key: s.k, t: 0 }; e._sh = s; Audio.on(e, () => Audio.scream(), { gain: 2, max: 40 });
  E.pend = { t: EVENTS.lead, key: s.k, at: s.num(-1), who: e };
}
function sendChasers(F, p) {
  const s = F.stairs[p.key], l = s && FLOORS.includes(p.at) ? [-3, -2, -1, 0, 1, 2, 3].find((q) => s.num(q) === p.at) : undefined; if (l === undefined) return;
  for (let i = 0; i < 2; i++) {
    const at = s.map.f(s.W / 2 + (i ? 0.35 : -0.35), 0.55), e = spawnEnt(F, { kind: 'zombie', type: 'student', male: i === 0, x: at[0], y: l * SH, z: at[1], seed: 1 + Math.floor(Math.random() * 1e8), chaser: true });
    e.state = 'chase'; e.target = p.who; e.tx = p.who.x; e.tz = p.who.z; e.alertT = 30; e._sh = s; growl(e, 'alert', 1.2);
  }
}
// up (or down) to the floor you are on, out of the door and a few steps into the hall. After that she looks after herself
function runnerScript(F, e, dt) {
  const S = e.script, s = F.stairs[S.key]; if (!s || S.t > 25) { e.script = null; return; }
  const spd = 2.4, here = shaftAt(F, e.x, e.z), top = s.map.f(s.du, 0.6);
  if (here === s) {
    const d = stairDir(F, e, { x: top[0], y: 0, z: top[1] });
    if (d) { e.rot = lerpAngle(e.rot, Math.atan2(d[0], d[1]), dt * 10); entMove(F, e, d[0], d[1], spd, dt); e.moving = true; e.spd = spd; return; }
  }
  const out = s.map.f(s.du, -1.6); S.x = out[0]; S.z = out[1];
  if (npcGoto(F, e, S, dt, spd)) e.script = null;
}
