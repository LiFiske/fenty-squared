'use strict';
// ============================================================
//  WHAT PEOPLE ASK OF YOU. No dice: whether they help depends on how far they trust you.
//    likes you (1, 2)   comes along, shares, opens the door
//    neutral (0)        talks, opens the door. Wants one thing before coming with you
//    dislikes you (-1)  wants one thing before anything else
//    despises you (-2)  wants two, one after the other
//  What they want is something they would want, and really is in somebody's home on that floor whenever possible.
//  Some also ask you to look in on a friend in another apartment. You have to go and see, then come back and tell them.
//  All of it is kept in G.ev, which is saved with the floor. All text here is plain stage direction until it is scripted.
// ============================================================
const WANTS = { // the first one also gets them to open a barricaded door
  bugman: ['funko_pop', 'comic_book', 'anime_figure', 'energy_drink', 'chips'],
  student: ['ramen', 'energy_drink', 'coffee', 'pizza_slice', 'painkillers'],
  normie: ['water', 'canned_food', 'beer', 'painkillers', 'batteries', 'first_aid'],
  egirl: ['energy_drink', 'makeup_kit', 'skincare', 'power_bank', 'chips'],
  doctor: ['bandage', 'disinfectant', 'antibiotics', 'water', 'first_aid'],
  programmer: ['pizza_slice', 'energy_drink', 'caffeine_pills', 'external_drive', 'ramen'],
  foreigner: ['vodka', 'rice', 'tea_coffee', 'imported_food', 'canned_food'],
  veteran: ['mre', 'whiskey', 'beer', 'batteries', 'bandage'],
};
const WANTS_ANY = ['water', 'canned_food', 'bandage', 'painkillers', 'batteries', 'leftovers', 'ramen', 'chips', 'beer'];
const FRIEND_PCT = 40; // how many survivors have somebody they want you to check on
const trust = (n) => clamp((n.disp || 0) + Math.trunc((n.mood || 0) / 2), -2, 2);
function setTrust(n, to) { let i = 0; while (trust(n) < to && i++ < 20) n.mood = (n.mood || 0) + 1; }

// ---------------- bring me something ----------------
const favorOf = (n) => (G.ev.favors || []).find((f) => f.key === n.seed && !f.done);
const canGive = (n) => { const f = favorOf(n); return !!f && invCount(f.item) > 0; };
function whereIs(npc, item) { // an apartment on this floor that has one, never one you would have to talk your way into
  const F = G.F, l = []; for (const id in F.state.containers) { const c = F.state.containers[id], u = c.unit; if (!u || u === npc.unit || u === '1313' || (G.building.units[u] || {}).barr) continue; if (c.items.some((i) => i.id === item)) l.push(u); }
  return l.length ? R.pick(l) : null;
}
function makeFavor(npc) {
  let f = favorOf(npc); if (f) return f; const E = G.ev; E.favors = E.favors || []; const had = E.favors.filter((q) => q.key === npc.seed).map((q) => q.item);
  const mine = (WANTS[npc.type] || []).filter((i) => !had.includes(i)), any = WANTS_ANY.filter((i) => !had.includes(i) && !mine.includes(i)); let item = null, at = null;
  for (const l of [R.shuffle(mine.slice()), R.shuffle(any.slice())]) for (const i of l) if (!item) { const u = whereIs(npc, i); if (u) { item = i; at = u; } }
  f = { key: npc.seed, name: npc.name, unit: npc.unit || null, floor: G.floor, item: item || mine[0] || any[0], at }; E.favors.push(f); return f;
}
const favorText = (npc) => { const f = makeFavor(npc); return `<i>${trust(npc) < 0 ? 'They do not trust you. They want something first' : 'They want to know they can count on you first'}: <b>${ITEMS[f.item].name}</b>.${f.at ? ` They think there is some in room <b>${f.at}</b>.` : ' They do not know where you would find it.'}</i>`; };
function giveFavor(npc) {
  const f = favorOf(npc); if (!f || !invCount(f.item)) return; invRemove(f.item, 1); f.done = true; setTrust(npc, trust(npc) <= -2 ? -1 : 1); Audio.pickup(); logMsg('Gave ' + ITEMS[f.item].name + ' to ' + npc.name + '.', 'info');
}

// ---------------- check on a friend ----------------
const askOf = (n) => (G.ev.asks || []).find((a) => a.key === n.seed && !a.done);
const canReport = (n) => { const a = askOf(n); return !!a && !!a.found; };
const askedAbout = (n) => (G.ev.asks || []).find((a) => a.who === n.name && a.at === n.unit && !a.told && a.key !== n.seed);
function seenBefore(p, o) { // already dead, or you have already met
  const l = p.floor === G.floor ? ENT.list : ((G.floorStates[p.floor] || {}).ents || []); return l.some((e) => e.unit === p.id && e.name === o.name && (e.dead || e.talked || e.recruited));
}
function findFriend(npc) { // on this floor, or else one floor away
  const i = FLOORS.indexOf(G.floor), h = (p, o) => hashStr('friend' + npc.seed + p.id + o.name); for (const fl of [[G.floor], [FLOORS[i - 1], FLOORS[i + 1]]]) {
    const l = []; for (const p of G.building.list) if (fl.includes(p.floor) && p.id !== npc.unit && p.id !== '1311' && p.tenant !== 'player' && !p.special) for (const o of p.occ) if (o.name !== npc.name && p.occ.filter((q) => q.name === o.name).length === 1 && !seenBefore(p, o)) l.push([h(p, o), p, o]);
    l.sort((a, b) => a[0] - b[0]); if (l.length) return { who: l[0][2].name, at: l[0][1].id, floor: l[0][1].floor };
  } return null;
}
function offersFriend(npc) { return !!npc.unit && npc.unit !== '1311' && !npc.used.friend && !npc.recruited && trust(npc) >= 0 && hashStr('asks' + G.building.seed + npc.unit + npc.name) % 100 < FRIEND_PCT && !!findFriend(npc); }
let _friend = null;
const friendNode = (start) => ({ text: (npc) => { _friend = findFriend(npc); return _friend ? `<i>They are worried about a friend, <b>${_friend.who}</b>, in room <b>${_friend.at}</b>. They ask you to check on them and come back.</i>` : '<i>They wait.</i>'; }, opts: [
  { t: 'Tell them you will check.', once: 'friend', fx: ['friend'], go: start },
  { t: 'Tell them you cannot.', once: 'friend', go: start },
] });
function takeAsk(npc) { if (!_friend) return; (G.ev.asks = G.ev.asks || []).push(Object.assign({ key: npc.seed, name: npc.name, unit: npc.unit }, _friend)); _friend = null; }
const REPORT = { alive: 'They are relieved. They thank you and give you something.', turned: 'They go quiet. Then they thank you for telling them, and give you something.', away: 'They hope that means their friend got out. They thank you and give you something.' };
const reportText = (npc) => { const a = askOf(npc); return `<i>${REPORT[a && a.found] || 'They wait.'}</i>`; };
function reportAsk(npc) { const a = askOf(npc); if (!a) return; a.done = true; npc.mood = (npc.mood || 0) + 3; }
let _askT = 0;
function updateAsks(F, dt) { // what you have found out
  _askT -= dt; if (_askT > 0 || G.state !== 'play') return; _askT = 0.4; const P = G.player, rm = F.rooms[F.roomAt(P.x, P.z)] || {};
  for (const a of G.ev.asks || []) {
    if (a.found || a.done) continue; const e = ENT.list.find((q) => q.unit === a.at && q.name === a.who); let r = null;
    if (e && e.kind === 'npc' && !e.dead) { if (e.talked || e.heard) r = 'alive'; }
    else if (e) { const dx = e.x - P.x, dz = e.z - P.z, d = Math.hypot(dx, dz); if (d < 8 && sameLevel(e, P) && (dx * -Math.sin(P.yaw) + dz * -Math.cos(P.yaw)) / (d || 1) > 0.6 && losClear(F, P.x, P.z, e.x, e.z)) r = e.kind === 'zombie' ? 'turned' : 'dead'; }
    else if (rm.unit === a.at) { a.in = (a.in || 0) + 0.4; if (a.in > 4) r = 'away'; }
    if (!r) continue; a.found = r === 'dead' ? 'turned' : r; subtitle('', { alive: `${a.who} is alive. ${a.name} is waiting to hear.`, turned: `This is ${a.who}, ${a.name}'s friend.`, dead: `This is ${a.who}, ${a.name}'s friend.`, away: `${a.who} is not here. ${a.name} is waiting to hear.` }[r], 5);
  }
}

// ---------------- dialogue pieces shared by every tree ----------------
// here: the node to go back to. The door version leaves out what needs a face
const giveOpt = { t: (npc) => `Give them the ${ITEMS[favorOf(npc).item].name}.`, req: canGive, fx: ['favor'], go: 'thanks' };
const askOpts = () => [
  giveOpt,
  { t: (npc) => `Tell them about ${askOf(npc).who}.`, req: canReport, go: 'report' },
  { t: (npc) => `Tell them ${askedAbout(npc).name} is asking about them.`, req: (npc) => !!askedAbout(npc), fx: ['told'], go: 'told' },
];
function favorNodes(n, here, thanks) {
  n.need = { text: favorText, opts: [giveOpt, { t: 'Tell them you will look for it.', go: here }] };
  n.thanks = { text: (npc) => (trust(npc) >= 0 ? '<i>They take it. They trust you now.</i>' : '<i>They take it. It is not enough yet.</i>'), opts: thanks };
  n.report = { text: reportText, opts: [{ t: '[Continue]', fx: ['reported', 'loot'], go: here }] };
  n.told = { text: '<i>They are glad somebody came. They trust you a little more.</i>', opts: [{ t: '[Continue]', go: here }] };
}
function askedHTML() { // in the inventory
  const o = []; for (const f of G.ev.favors || []) if (!f.done) o.push(`${f.name}${f.unit ? ', room ' + f.unit : ''}, wants: ${ITEMS[f.item].name}${f.at ? ` (try room ${f.at})` : ''}`);
  for (const a of G.ev.asks || []) if (!a.done) o.push(a.found ? `Go back to ${a.name}, room ${a.unit}, about ${a.who}` : `Check on ${a.who}, room ${a.at}, for ${a.name}, room ${a.unit}`);
  return o.map((t) => `<div class="it asked">${t}</div>`).join('');
}
