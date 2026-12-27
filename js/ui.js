'use strict';
// ============================================================
//  UI: HUD, log, subtitles, inventory, loot, dialogue, choices
// ============================================================
const $ = (id) => document.getElementById(id);

function logMsg(text, cls) {
  const el = document.createElement('div'); el.innerHTML = text; if (cls) el.className = cls;
  const log = $('log'); log.appendChild(el);
  while (log.children.length > 6) log.removeChild(log.firstChild);
  setTimeout(() => { el.style.opacity = 0; setTimeout(() => el.remove(), 700); }, 5500);
}
let _subT = null;
function subtitle(who, text, dur) {
  $('subtitle').innerHTML = who ? `<b>${who}:</b> ${text}` : text;
  clearTimeout(_subT); _subT = setTimeout(() => { $('subtitle').innerHTML = ''; }, (dur || 4) * 1000);
}
function setObjective(t) { G.objective = t; } // not shown: the building has signs
function showProgress(label, f) {
  if (!label) { $('progress').classList.add('hidden'); return; }
  $('progress').classList.remove('hidden'); $('progress-label').textContent = label; $('progress-fill').style.width = (clamp(f, 0, 1) * 100) + '%';
}
let _hmT = null;
function hitMarker(head, kill) { const h = $('hitmarker'); h.className = 'show' + (head ? ' head' : '') + (kill ? ' kill' : ''); clearTimeout(_hmT); _hmT = setTimeout(() => (h.className = ''), kill ? 190 : 90); }
// red closing in from every edge when you are hurt: harder hits are stronger, it holds for a moment, then drains away. Below 30 health some of it stays and throbs
let _red = 0, _redHold = 0, _redShown = -1;
function flashDamage(dmg = 10) { _red = Math.max(_red, clamp(0.62 + dmg * 0.022, 0, 1)); _redHold = Math.max(_redHold, 0.16); }
function updateDamage(dt) {
  const P = G.player, low = P && P.hp > 0 && P.hp < 30 ? (1 - P.hp / 30) * 0.22 + 0.2 + Math.sin(G.time * 4.2) * 0.07 : 0;
  if (_redHold > 0) _redHold -= dt; else _red = Math.max(0, _red - dt * (0.5 + _red * 0.9));
  const o = Math.round(Math.max(_red, low) * 50) / 50; if (o !== _redShown) { _redShown = o; $('damage').style.opacity = o; }
}

let _hudSlots = '';
function updateHud(full) {
  const P = G.player; if (!P) return;
  $('hp-fill').style.width = (P.hp / P.maxhp * 100) + '%'; $('hp-num').textContent = Math.ceil(P.hp);
  $('st-fill').style.width = P.stam + '%';
  const it = curItem();
  $('wpn-name').textContent = it.name.toUpperCase() + (P.weapon && it.dur && it.dur < 900 ? ` · ${Math.max(0, P.weapon.dur ?? it.dur)}/${it.dur}` : '');
  if (it.cat === 'gun') $('wpn-ammo').innerHTML = `${P.weapon.mag || 0}<small> / ${ammoLeft(it)}${it.magItem ? ' · ' + invCount(it.magItem) + (invCount(it.magItem) === 1 ? ' mag' : ' mags') : ''}${!P.weapon.mag && ammoLeft(it) && !(P.reloadT > 0) ? ' · R' : ''}</small>`;
  else if (it.cat === 'flare') $('wpn-ammo').innerHTML = '1<small> flare</small>';
  else if (it.cat === 'throw') $('wpn-ammo').innerHTML = `${invCount(P.weapon.id)}<small> throwable</small>`;
  else if (it.cat === 'spray') $('wpn-ammo').innerHTML = `${P.weapon.ch ?? it.bursts}<small> bursts</small>`;
  else $('wpn-ammo').innerHTML = '';
  if (full) {
    const wl = weaponList();
    _hudSlots = wl.slice(0, 9).map((s, i) => { const nm = s ? ITEMS[s.id].name : 'Fists'; const on = s === P.weapon; return `${on ? '<b>' : ''}${i + 1}:${nm.split(' ').pop()}${on ? '</b>' : ''}`; }).join(' · ');
    $('wpn-slots').innerHTML = _hudSlots;
    const party = ENT.list.filter((e) => e.kind === 'npc' && !e.dead && (e.follow || e.stay) && e.recruited);
    $('party').innerHTML = party.map((e) => `<div>${e.name} · ${Math.ceil(e.hp)}hp${e.stay ? ' · waiting' : ''}</div>`).join('');
  }
  let sn = $('sneak'); if (!sn) { sn = document.createElement('div'); sn.id = 'sneak'; $('hud').appendChild(sn); }
  const seen = P.crouch && ENT.list.some((e) => e.kind === 'zombie' && !e.dead && e.state === 'chase' && e.seeing); sn.textContent = P.crouch ? (seen ? 'SPOTTED' : 'SNEAKING') : ''; sn.className = seen ? 'seen' : '';
  $('prompt').innerHTML = P.search || P.fall || P.vault ? '' : G.drag ? dragPrompt() : (P.focus ? focusPrompt(P.focus) : P.rail ? railPrompt() : '') + piecePrompt();
}

// ---------------- panels ----------------
function openPanel(id, state) {
  G.prevState = G.state === 'dialog' || G.state === 'inv' || G.state === 'loot' ? 'play' : G.state;
  G.state = state; $(id).classList.remove('hidden'); $('prompt').innerHTML = ''; Input.unlock(); $('click-to-play').classList.add('hidden');
}
function closePanels() {
  for (const id of ['panel-inv', 'panel-loot', 'panel-dialog', 'panel-choice']) $(id).classList.add('hidden');
  if (['inv', 'loot', 'dialog', 'choice'].includes(G.state)) { G.state = 'play'; requestLock(); }
  updateHud(true);
}
document.addEventListener('click', (e) => { if (e.target.hasAttribute && e.target.hasAttribute('data-close')) closePanels(); });

// ---------------- inventory ----------------
let _invSel = null;
function openInventory() { openPanel('panel-inv', 'inv'); _invSel = null; renderInventory(); }
function renderInventory() {
  const P = G.player; const list = $('inv-list'); list.innerHTML = '';
  $('inv-cap').textContent = `MELEE ${carried('melee')}/${carryLimit('melee')} · HOLSTER ${carried('pistol')}/${carryLimit('pistol')} · LONG GUN ${carried('long')}/${carryLimit('long')} · ${['NO BACKPACK', 'BACKPACK', 'MILITARY PACK'][packLevel()]} · ATE ${P.kcal || 0}/${CALORIE_CAP} kcal`;
  const order = ['flare', 'gun', 'melee', 'spray', 'ammo', 'heal', 'gear', 'util', 'throw'];
  const sorted = P.inv.slice().sort((a, b) => order.indexOf(ITEMS[a.id].cat) - order.indexOf(ITEMS[b.id].cat));
  if (!sorted.length) list.innerHTML = '<div class="it" style="cursor:default;color:#7a6a55">You are carrying nothing.</div>';
  for (const s of sorted) {
    const it = ITEMS[s.id]; const d = document.createElement('div'); d.className = 'it' + (s === _invSel ? ' sel' : '');
    const extra = it.cat === 'gun' ? ` [${s.mag || 0}/${it.mag}]` : it.cat === 'melee' && it.dur && it.dur < 900 ? ` (${s.dur ?? it.dur})` : '';
    d.innerHTML = `<span><span style="color:${RARITY_COL[it.rarity] || ''}">${itemLabel(s)}</span>${extra}${s === P.weapon ? '<span class="tag">EQUIPPED</span>' : ''}</span><span class="q">${s.qty > 1 ? 'x' + s.qty : ''}</span>`;
    d.onclick = () => { _invSel = s; renderInventory(); }; list.appendChild(d);
  }
  list.insertAdjacentHTML('beforeend', askedHTML());
  const det = $('inv-detail');
  if (_invSel && P.inv.includes(_invSel)) {
    const s = _invSel, it = ITEMS[s.id];
    let stats = '';
    if (it.cat === 'melee') stats = `DMG ${it.dmg} (HEAVY ${it.dmg * 2}) · REACH ${it.range}m · ${it.dur && it.dur < 900 ? 'DURABILITY ' + (s.dur ?? it.dur) : 'UNBREAKABLE'}`;
    if (it.cat === 'gun') stats = `DMG ${it.dmg}${it.pellets > 1 ? 'x' + it.pellets : ''} · HOLDS ${it.mag} · ${ITEMS[it.magItem || it.ammo].name}`; if (it.holds) stats = `${roundsIn(s)}/${it.holds} ROUNDS`;
    if (it.cat === 'heal') stats = fxText(it); if (it.cat === 'spray') stats = `STUNS ${it.stun} s · REACH ${it.range} m · ${s.ch ?? it.bursts}/${it.bursts} BURSTS LEFT`; if (it.armor) stats = `ARMOR ${it.armor} · SOAKS UP HALF OF EVERY HIT`;
    { const l = PACKS.indexOf(s.id) + 1; if (l) stats = `CARRY ${CARRY.melee[l]} MELEE · ${CARRY.long[l]} LONG GUNS`; }
    if (s.id === 'handgun') stats += ' · HIP HOLSTER';
    if (it.cat === 'throw') stats = `THROWABLE · NOISE ${it.noise}m${it.slick ? ' · TRIPS THEM' : ''}`; if (it.stat) stats += (stats ? ' · ' : '') + it.stat;
    det.innerHTML = `<h4>${it.name}${s.qty > 1 ? ' x' + s.qty : ''}</h4><div class="desc">${it.desc || ''}</div><div class="statline">${stats}</div><div id="inv-btns"></div>`;
    const btns = det.querySelector('#inv-btns');
    const btn = (t, fn) => { const b = document.createElement('button'); b.textContent = t; b.onclick = fn; btns.appendChild(b); };
    if (it.cat === 'heal') btn(it.verb || (it.kcal ? 'EAT' : 'USE'), () => { useItem(s); renderInventory(); }); if (it.use) btn('USE', () => { useUtility(s); renderInventory(); }); if (it.armor) btn('PUT ON', () => { wearArmor(s); renderInventory(); });
    if (it.cat === 'gun' && s.mag) btn('UNLOAD', () => { P.reloadT = 0; unloadGun(s); updateHud(true); renderInventory(); }); if (it.holds && partMags(s.id) > 1) btn('COMBINE', () => { combineMags(s.id); _invSel = null; renderInventory(); });
    if (['melee', 'gun', 'throw', 'spray', 'flare'].includes(it.cat)) btn(s === P.weapon ? 'UNEQUIP' : 'EQUIP', () => { equip(s === P.weapon ? null : s); renderInventory(); });
    btn('DROP', () => { if (PACKS.includes(s.id) && Object.keys(CARRY).some((k) => carried(k) > CARRY[k][packLevel(s.id)])) { logMsg('Drop the extra weapons first. Without this pack you cannot carry them all.', 'bad'); return; } removeStack(s); dropPickup(G.F, s, P.x + Math.sin(P.yaw) * -0.8, P.z + Math.cos(P.yaw) * -0.8); _invSel = null; renderInventory(); });
  } else det.innerHTML = '<div class="desc">Select an item.</div><div class="statline">Tip: guns auto-equip when found. 1-9 or mouse wheel swaps weapons.</div>';
}
function useItem(s) {
  const P = G.player; const it = ITEMS[s.id];
  if (it.cat !== 'heal') return;
  if (P.hp >= P.maxhp && !it.stam && !it.fx) { logMsg('You\'re already at full health.', 'info'); return; }
  if (it.kcal) {
    const ate = P.kcal || 0;
    if (ate + it.kcal > CALORIE_CAP) {
      logMsg(ate >= CALORIE_CAP - 100 ? 'You cannot eat any more. ' + ate + ' of ' + CALORIE_CAP + ' kcal.' : 'Too much. The ' + it.name + ' is ' + it.kcal + ' kcal and you only have room for ' + (CALORIE_CAP - ate) + ' more.', 'bad');
      return;
    }
    P.kcal = ate + it.kcal;
  }
  P.hp = Math.min(P.maxhp, P.hp + it.heal); if (it.stam) P.stam = 100; if (it.fx) addFx(it.fx); if (it.regen) P.regen = { hp: it.regen[0] + (P.regen ? P.regen.hp : 0), rate: it.regen[0] / it.regen[1] };
  invRemove(s.id, 1); Audio.pickup();
  logMsg((it.verb === 'DRINK' ? 'Drank ' : it.kcal ? 'Ate ' : 'Used ') + it.name + (it.heal ? '. +' + it.heal + ' HP' : '.') + (it.regen ? ' +' + it.regen[0] + ' more over ' + it.regen[1] + ' s' : '') + (it.kcal ? ' · ' + P.kcal + '/' + CALORIE_CAP + ' kcal' : ''), 'good'); updateHud();
}
// ---------------- loot ----------------
let _loot = null;
function openLoot(f, st) {
  _loot = { f, st }; openPanel('panel-loot', 'loot'); renderLoot();
}
function renderLoot() {
  const { f, st } = _loot; $('loot-title').textContent = f.name.toUpperCase();
  const list = $('loot-list'); list.innerHTML = '';
  if (st.note) { const n = document.createElement('div'); n.className = 'it'; n.style.cursor = 'default'; n.innerHTML = `<i style="color:#c8b490">${st.note}</i>`; list.appendChild(n); }
  if (!st.items.length && !st.note) list.innerHTML = `<div class="it" style="cursor:default;color:#7a6a55">Empty.</div>`;
  st.items.forEach((s, i) => {
    const it = ITEMS[s.id]; const d = document.createElement('div'); d.className = 'it';
    d.innerHTML = `<span><span style="color:${RARITY_COL[it.rarity] || ''}">${itemLabel(s)}</span></span><span class="q">${s.qty > 1 ? 'x' + s.qty : ''}</span>`;
    d.onclick = () => { takeLoot(i); }; list.appendChild(d);
  });
}
function takeLoot(i, quiet) {
  const { st } = _loot; const s = st.items[i]; if (!s) return false;
  if (!tryTake(s, quiet)) return false;
  st.items.splice(i, 1); Audio.pickup();
  packMessage(s.id); logMsg('Took ' + itemLabel(s) + (s.qty > 1 ? ' x' + s.qty : ''), 'good');
  if (ITEMS[s.id].cat === 'gun') logMsg('<b>' + ITEMS[s.id].name.toUpperCase() + '</b>', 'info');
  renderLoot(); updateHud(true); return true;
}
function takeAllLoot() {
  if (!_loot) return;
  // backpacks first, so the weapons after them fit
  const items = _loot.st.items; const bi = items.findIndex((s) => PACKS.includes(s.id)); if (bi > 0) items.unshift(items.splice(bi, 1)[0]);
  let i = 0, left = [];
  while (_loot && i < _loot.st.items.length) { const s = _loot.st.items[i]; if (!takeLoot(i, true)) { left.push(s.id); i++; } }
  if (left.length) { logMsg(carryRefusal(left[0]), 'bad'); renderLoot(); return; } // keep the panel open so you can see what stayed
  closePanels();
}
$('loot-all').onclick = takeAllLoot;

// ---------------- dialogue ----------------
function chanceFor(check, npc) {
  let c = 50 + (check.diff || 0) + npc.disp * 15 + (npc.mood || 0) * 8;
  if (check.kind === 'intimidate' && G.player.type === 'veteran') c += 10;
  if (check.kind === 'flirt' && npc.type === 'egirl' && G.player.type === 'doctor') c += 10;
  if (G.player.hp < 30 && check.kind === 'intimidate') c -= 10;
  return clamp(Math.round(c), 5, 95);
}
function startDialog(npc, treeId, door) { // door: you are talking through it
  if (npc.hostile) return;
  const id = treeId || ((npc.recruited) ? 'companion' : npc.type);
  const tree = TREES[id]; if (!tree) return;
  G.dlg = { npc, tree, treeId: id, door };
  if (!door) { npc.talked = true; npc.hiding = false; }
  $('subtitle').innerHTML = ''; openPanel('panel-dialog', 'dialog');
  if (door) npc.heard = true;
  showNode(!door && tree.nodes.molotov && offersMolotov(npc) ? 'molotov' : !door && tree.nodes.friend && offersFriend(npc) ? 'friend' : tree.start);
}
function dispLabel(d) { return d >= 2 ? '<span style="color:#9fe09f">ADORES YOU</span>' : d === 1 ? '<span style="color:#9fe09f">LIKES YOU</span>' : d === 0 ? '<span style="color:#c8b490">NEUTRAL</span>' : d === -1 ? '<span style="color:#ff8a7a">DISLIKES YOU</span>' : '<span style="color:#ff5a4a">DESPISES YOU</span>'; }
function showNode(key) {
  const { npc, tree } = G.dlg; const node = tree.nodes[key]; if (!node) { endDialog(); return; }
  G.dlg.node = key;
  const txt = typeof node.text === 'function' ? node.text(npc) : node.text;
  $('dlg-name').textContent = G.dlg.door ? 'Voice behind the door — ' + G.dlg.door.label : npc.name + (npc.unit ? ' (' + npc.unit + ')' : '');
  const eff = trust(npc);
  $('dlg-disp').innerHTML = dispLabel(clamp(eff, -2, 2));
  G.dlg.talkT = clamp(txt.length / 45, 0.8, 4);
  $('dlg-text').innerHTML = txt.replace(/\{n\}/g, npc.name);
  const box = $('dlg-opts'); box.innerHTML = '';
  let n = 0;
  for (const o of node.opts) {
    if (o.req && !o.req(npc)) continue;
    if (o.once && npc.used[o.once]) continue;
    n++;
    const b = document.createElement('button');
    let pre = '';
    if (o.check) { const c = chanceFor(o.check, npc); const cls = c >= 65 ? 'easy' : c < 35 ? 'hard' : ''; pre = `<span class="chk ${cls}">[${o.check.kind.toUpperCase()} ${c}%]</span>`; }
    b.innerHTML = `${n}. ${pre}${typeof o.t === 'function' ? o.t(npc) : o.t}`;
    b.onclick = () => chooseOpt(o);
    box.appendChild(b);
  }
}
function chooseOpt(o) {
  const { npc } = G.dlg; Audio.click();
  if (o.once) npc.used[o.once] = true;
  let next = typeof o.go === 'function' ? o.go(npc) : o.go;
  if (o.check) {
    const c = chanceFor(o.check, npc); const ok = Math.random() * 100 < c;
    if (o.check.kind === 'flirt') G.stats.flirts++;
    logMsg(`${o.check.kind.toUpperCase()} ${ok ? 'SUCCESS' : 'FAILED'} (${c}%)`, ok ? 'good' : 'bad');
    next = ok ? o.ok : o.fail;
  }
  let ended = false;
  for (const fx of (o.fx || [])) { if (applyFx(fx, npc)) ended = true; }
  if (o.after) next = o.after(npc);
  if (ended || !next) { if (!ended) endDialog(); return; }
  showNode(next);
}
function applyFx(fx, npc) {
  const [k, a, b] = fx.split(':'); const P = G.player;
  switch (k) {
    case 'join': if (!npc.recruited) G.stats.saved++; npc.recruited = true; npc.follow = true; npc.stay = false; npc.hiding = false; logMsg(npc.name + ' joined you.', 'good'); break;
    case 'stay': npc.follow = false; npc.stay = true; logMsg(npc.name + ' will wait here.', 'info'); break;
    case 'follow': npc.follow = true; npc.stay = false; break;
    case 'dismiss': npc.follow = false; npc.stay = false; npc.recruited = false; break;
    case 'hostile': npc.hostile = true; npc.follow = false; npc.hiding = false; npc.recruited = false; logMsg(npc.name + ' is now hostile!', 'bad'); break;
    case 'give': { const gi = { id: a, qty: +b || 1, dur: ITEMS[a].dur, mag: ITEMS[a].cat === 'gun' ? ITEMS[a].mag : undefined };
      if (canCarry(a)) { invAdd(gi); Audio.pickup(); logMsg('Received ' + (MAG_FOR[a] ? toMags(a, +b).map(itemLabel).join(', ') : ITEMS[a].name + (+b > 1 ? ' x' + b : '')), 'good'); }
      else { dropPickup(G.F, gi, G.player.x - Math.sin(G.player.yaw) * 0.6, G.player.z - Math.cos(G.player.yaw) * 0.6); logMsg(npc.name + ' sets the ' + ITEMS[a].name + ' at your feet. ' + carryRefusal(a), 'info'); }
      break; }
    case 'take': invRemove(a, +b || 1); logMsg('Gave ' + ITEMS[a].name + (+b > 1 ? ' x' + b : ''), 'info'); break;
    case 'favor': giveFavor(npc); break;
    case 'friend': takeAsk(npc); break;
    case 'reported': reportAsk(npc); break;
    case 'told': { const a = askedAbout(npc); if (a) { a.told = true; setTrust(npc, Math.min(2, trust(npc) + 1)); } break; }
    case 'doorfail': npc.doorFails = (npc.doorFails || 0) + 1; npc.mood = Math.max(-3, (npc.mood || 0) - 1); break;
    case 'doorshut': npc.doorFails = 0; npc.doorShut = G.time + 45; for (const u in npc.used) if (u.startsWith('door_')) delete npc.used[u]; break;
    case 'letin': npcLetsYouIn(G.F, G.dlg.door, npc); break;
    case 'give_npc': setNpcWeapon(npc, a); break;
    case 'loot': { const items = genLoot(R, npc.type === 'doctor' ? 'bath' : 'bed', npc.type); if (!items.length) items.push({ id: npc.type === 'bugman' ? 'funko_pop' : 'chips', qty: 1 }); for (const s of items) { if (canCarry(s.id)) { invAdd(s); logMsg('Received ' + itemLabel(s), 'good'); } else dropPickup(G.F, s, G.player.x, G.player.z); } Audio.pickup(); break; }
    case 'heal': P.hp = Math.min(P.maxhp, P.hp + (+a)); logMsg('+' + a + ' HP', 'good'); break;
    case 'mood': npc.mood = (npc.mood || 0) + (+a); break;
    case 'arm': { const w = P.weapon; if (!w) break; if (ITEMS[w.id].cat === 'gun') npc.ammo = (npc.ammo || 0) + (w.mag || 0); setNpcWeapon(npc, w.id); removeStack(w); logMsg('Gave ' + ITEMS[w.id].name + ' to ' + npc.name + '.', 'info'); break; }
    case 'leave': case 'hide': case 'race': if (G.onDialogFx) G.onDialogFx(k, npc); break;
    case 'end': endDialog(); return true;
  }
  updateHud(true);
  return false;
}
function endDialog() {
  const npc = G.dlg && G.dlg.npc; G.dlg = null;
  closePanels();
  if (G.onDialogEnd) { const f = G.onDialogEnd; G.onDialogEnd = null; f(npc); }
}

// ---------------- choice prompt ----------------
function showChoice(text, opts) {
  openPanel('panel-choice', 'choice');
  $('choice-text').innerHTML = text; const box = $('choice-opts'); box.innerHTML = '';
  opts.forEach((o, i) => { const b = document.createElement('button'); b.innerHTML = `${i + 1}. ${o.t}`; b.onclick = () => { $('panel-choice').classList.add('hidden'); G.state = 'play'; o.fn(); }; box.appendChild(b); });
}

// number keys in dialogs / choices
function panelKey(code) {
  const m = /^Digit(\d)$/.exec(code); if (!m) return false;
  const idx = +m[1] - 1;
  const box = G.state === 'dialog' ? $('dlg-opts') : G.state === 'choice' ? $('choice-opts') : null;
  if (!box) return false; const b = box.querySelectorAll('button')[idx]; if (b) b.click(); return true;
}

// ---------------- popups (controls/about/settings) ----------------
const CONTROLS_HTML = `<h3>CONTROLS</h3><table>
<tr><td>W A S D</td><td>Move</td></tr><tr><td>Mouse</td><td>Look around (360°)</td></tr><tr><td>Space</td><td>Jump (you can hop onto beds and tables). At a balcony railing: climb over. The fall will kill you</td></tr>
<tr><td>Shift</td><td>Sprint (noisy). Running into zombies costs stamina, each one</td></tr><tr><td>L / N</td><td>Flashlight / night vision (once you find a monocular)</td></tr><tr><td>C</td><td>Sneak on / off (sprinting also ends it): silent, and zombies must be about three times closer to notice you. Steadier aim too</td></tr>
<tr><td>Left Click</td><td>Punch / Swing / Fire / Throw. Keep clicking for a three-hit combo</td></tr><tr><td>Left Click (hold)</td><td>Melee: wind up a heavy attack, let go to strike. At full charge: double damage, 1.5 times the stamina, twice the wear on the weapon</td></tr><tr><td>R</td><td>Load your fullest magazine (or shells). A half-empty magazine goes back in your pocket</td></tr><tr><td>F</td><td>Kick: sends one zombie flying into whoever is behind it (half your stamina), breaks a locked door in 3 to 10 kicks, or three times as many if it is barricaded</td></tr>
<tr><td>G</td><td>Drag big furniture / let go of it. Let go in front of a door to barricade it</td></tr>
<tr><td>Q</td><td>Shove: one with bare hands, a row of up to 5 with a broom, bat or long gun</td></tr><tr><td>E</td><td>Interact · Search · Talk · Doors</td></tr><tr><td>1-9 / Wheel</td><td>Switch weapon</td></tr>
<tr><td>V</td><td>Look through the peephole of a closed front door, from either side</td></tr><tr><td>I / Tab</td><td>Inventory</td></tr><tr><td>L</td><td>Flashlight. Dark and smoke hide you; the light gives you away</td></tr><tr><td>Esc</td><td>Menu</td></tr></table>`;
const ABOUT_HTML = `<h3>ABOUT</h3><p>It's Saturday morning. Most of your neighbors have become zombies.</p>
<p>You live on the 13th floor. The elevators still run, but they are not safe. People upstairs barricaded a lot of the stairs with whatever they owned. Cross the floor to the other stairwell, or pull the pile apart piece by piece: down through the mezzanine, into the lobby, and out the front door.</p>
<p>Ammo is scarce. Gunshots draw attention. Neighbors who survived can help you. If they do not trust you, they will want you to bring them something first. What people have asked for is listed in your inventory.</p>
<p>Gunshot recordings by Vincent Sevedge (CC BY 3.0), OpenGameArt.org. All sound sources are listed in assets/sounds/CREDITS.txt.</p>`;
function settingsHTML() {
  return `<h3>SETTINGS</h3>
  <label>Mouse sensitivity <input type="range" min="0.2" max="3" step="0.1" value="${G.settings.sens}" oninput="G.settings.sens=+this.value"></label>
  <label>Volume <input type="range" min="0" max="1" step="0.05" value="${G.settings.vol}" oninput="G.settings.vol=+this.value;Audio.setVol(+this.value)"></label>
  <label>Ground floor crowd (1 = 130 zombies; takes effect when you get there) <input type="range" min="0.2" max="2.4" step="0.1" value="${G.settings.horde || 1}" oninput="G.settings.horde=+this.value"></label>
  <label>Shadows (turn off on a slow computer) <input type="checkbox" ${G.settings.shadows !== false ? 'checked' : ''} onchange="G.settings.shadows=this.checked"></label>
  <label>Field of view <input type="range" min="60" max="100" step="1" value="${G.settings.fov}" oninput="G.settings.fov=+this.value;G.camera&&(G.camera.fov=+this.value,G.camera.updateProjectionMatrix())"></label>`;
}
function showPop(id, html) {
  const p = $(id); p.innerHTML = html + '<div class="menu"><button class="close">CLOSE</button></div>'; p.classList.remove('hidden');
  p.querySelector('.close').onclick = () => p.classList.add('hidden');
}
