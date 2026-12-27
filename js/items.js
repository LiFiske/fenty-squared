'use strict';
// ============================================================
//  ITEMS BY ARCHETYPE: from Reference/apartment_loot_items.csv (one line here per line there)
// ============================================================
// [name in the list, rarity, where it is kept, item id(s) - one is picked, min, max, 0 if it does not stack]
const ARCHETYPE_LOOT = {
  veteran: [
    ["M4-style rifle","epic","gun",["rifle"],1,1,0],
    ["9mm pistol","rare","gun",["handgun"],1,1,0],
    ["Loaded magazines","rare","gear",["mag_9mm","mag_9mm","mag_556"],1,2],
    ["Combat knife","rare","gear",["combat_knife"],1,1,0],
    ["Survival knife","uncommon","gear",["survival_knife"],1,1,0],
    ["Trauma kit / IFAK","rare","med",["ifak"],1,1,0],
    ["Tourniquets","rare","med",["tourniquet"],1,3],
    ["Israeli bandage","uncommon","med",["israeli_bandage"],1,2],
    ["Military backpack","uncommon","gear",["military_backpack"],1,1,0],
    ["Plate carrier","rare","gear",["plate_carrier"],1,1,0],
    ["Laminated maps","uncommon","gear",["city_map"],1,1,0],
    ["Compass","uncommon","gear",["compass"],1,1,0],
    ["Night-vision monocular","epic","gear",["nv_monocular"],1,1,0],
    ["Red-dot sight","rare","gear",["red_dot"],1,1,0],
    ["Cleaning kit","uncommon","gear",["cleaning_kit"],1,1,0],
    ["Loose ammo cans","rare","gear",["can_9mm","can_556"],1,1],
    ["MREs","uncommon","food",["mre"],1,2],
    ["Weapon-light flashlight","uncommon","gear",["weapon_light"],1,1,0],
    ["Ham radio","rare","tech",["ham_radio"],1,1,0],
    ["Folding shovel","uncommon","weapon",["folding_shovel"],1,1,0],
    ["Painkillers (strong)","rare","med",["strong_painkillers"],1,1],
    ["Antibiotics","rare","med",["antibiotics"],1,1],
    ["Whiskey","uncommon","food",["whiskey"],1,2],
  ],
  bugman: [
    ["Broken gaming PC","common","tech",["broken_pc"],1,1,0],
    ["Instant ramen (large stack)","common","food",["ramen"],3,6],
    ["Decorative katana","common","tech",["decor_katana"],1,1,0],
    ["Baseball bat","uncommon","weapon",["baseball_bat"],1,1,0],
    ["Pepper spray","uncommon","gear",["pepper_spray_exp"],1,1],
    ["Wet wipes","common","med",["wet_wipes"],1,1],
    ["Protein bars (expired)","common","food",["protein_bar"],1,3],
    ["Dead smartphone","common","tech",["dead_phone"],1,1,0],
  ],
  egirl: [
    ["Ring light","uncommon","tech",["ring_light"],1,1,0],
    ["Makeup collection","common","med",["makeup_kit"],1,1,0],
    ["Skincare products","uncommon","med",["skincare"],1,2],
    ["Prop swords","common","tech",["prop_sword"],1,1,0],
    ["Pepper spray","uncommon","gear",["pepper_spray"],1,1],
    ["Kitchen knife","uncommon","blade",["kitchen_knife"],1,1,0],
    ["Basic first-aid kit","uncommon","med",["first_aid"],1,1,0],
    ["Tampons/pads","common","med",["tampons"],1,3],
    ["Advil / allergy meds","uncommon","med",["painkillers"],1,2],
    ["Portable power bank","uncommon","tech",["power_bank"],1,1,0],
    ["Energy drinks","uncommon","cold",["energy_drink"],1,3],
  ],
  doctor: [
    ["Scalpel set","rare","gear",["scalpel_set"],1,1,0],
    ["Surgical scissors","uncommon","gear",["surgical_scissors"],1,1,0],
    ["Suturing kit","rare","med",["suture_kit"],1,1,0],
    ["Antibiotics (stock)","epic","med",["antibiotics"],2,4],
    ["Prescription painkillers","rare","med",["strong_painkillers"],1,2],
    ["IV bags + tubing","rare","med",["iv_bag"],1,2],
    ["Trauma shears","uncommon","med",["trauma_shears"],1,1,0],
    ["Gloves masks gowns","uncommon","stuff",["ppe"],1,3],
    ["Disinfectants / alcohol","uncommon","med",["disinfectant"],1,3],
    ["Bandages and splints","rare","med",["bandage"],3,5],
    ["AED defibrillator","epic","gear",["aed"],1,1,0],
    ["Small oxygen tank","rare","gear",["oxygen_tank"],1,1,0],
    ["Multi-tool","uncommon","gear",["multi_tool"],1,1,0],
    // not on the list: what a nice home has lying around
    ["Good whiskey","uncommon","food",["whiskey"],1,1],
    ["Specialty food","uncommon","food",["imported_food"],1,2],
    ["Laptop","rare","tech",["laptop"],1,1,0],
    ["Golf clubs","rare","weapon",["golf_club"],1,1,0],
  ],
  programmer: [
    ["High-end desktop PC","uncommon","tech",["desktop_pc"],1,1,0],
    ["Dual/triple monitors","common","tech",["monitor"],1,1,0],
    ["UPS battery backup","uncommon","tech",["ups"],1,1,0],
    ["External drives","uncommon","tech",["external_drive"],1,1,0],
    ["Energy drinks (large supply)","uncommon","cold",["energy_drink"],3,6],
    ["Instant noodles","common","food",["ramen"],1,2],
    ["Multi-tool","uncommon","gear",["multi_tool"],1,1,0],
    ["Baseball bat / crowbar","uncommon","weapon",["baseball_bat","crowbar"],1,1,0],
    ["Basic first-aid kit","uncommon","med",["first_aid"],1,1,0],
    ["Caffeine pills","uncommon","med",["caffeine_pills"],1,2],
  ],
  normie: [
    ["Kitchen knives set","uncommon","blade",["kitchen_knife","cleaver"],1,1,0],
    ["First-aid kit","uncommon","med",["first_aid"],1,1,0],
    ["Canned food / dry goods","uncommon","food",["canned_food"],1,3],
    ["Bottled water","uncommon","cold",["water"],1,3],
    ["Flashlight","uncommon","stuff",["flashlight"],1,1,0],
    ["Batteries","uncommon","stuff",["batteries"],1,2],
    ["Baseball bat / golf clubs","uncommon","weapon",["baseball_bat","golf_club"],1,1,0],
    ["Fire extinguisher","uncommon","blade",["fire_extinguisher"],1,1,0],
    ["Cleaning supplies","common","stuff",["cleaning_supplies"],1,2],
    ["Painkillers / cold medicine","uncommon","med",["painkillers"],1,2],
  ],
  foreigner: [
    ["Specialty imported food","uncommon","food",["imported_food"],1,2],
    ["Kitchen knife","uncommon","blade",["kitchen_knife"],1,1,0],
    ["Small hammer / multi-tool","uncommon","stuff",["hammer","multi_tool"],1,1,0],
    ["Canned and dry food","uncommon","food",["canned_food"],1,3],
    ["Tea / regional coffee","uncommon","food",["tea_coffee"],1,2],
    ["Basic first-aid kit","uncommon","med",["first_aid"],1,1,0],
    ["Flashlight","uncommon","stuff",["flashlight"],1,1,0],
    ["Maps with notes","uncommon","tech",["noted_map"],1,1,0],
    ["Walking stick / umbrella","common","weapon",["walking_stick","umbrella"],1,1,0],
  ],
  student: [
    ["Laptop","uncommon","tech",["laptop"],1,1,0],
    ["Instant ramen (large supply)","common","food",["ramen"],3,6],
    ["Kitchen knife","uncommon","blade",["kitchen_knife"],1,1,0],
    ["Baseball bat / hockey stick","uncommon","weapon",["baseball_bat","hockey_stick"],1,1,0],
    ["Basic first-aid / band-aids","common","med",["band_aids"],1,3],
    ["Painkillers","uncommon","med",["painkillers"],1,1],
    ["Energy drinks / coffee","uncommon","cold",["energy_drink","coffee"],1,2],
    ["Snacks","common","food",["chips","protein_bar"],1,2],
    ["Umbrella","common","weapon",["umbrella"],1,1,0],
  ],
};

// ---------------- the new items ----------------
// heal: hp now · regen: [hp, seconds] · fx: { numb, caff, mask } in seconds · power: seconds of night vision you get out of it
Object.assign(ITEMS, {
  // melee
  survival_knife:   { name: 'Survival Knife', cat: 'melee', dmg: 29, range: 1.7, rate: 0.4, stam: 5, dur: 100, model: 'blade', vm: 'stab', color: 0x8a8e88 },
  folding_shovel:   { name: 'Folding Shovel', cat: 'melee', dmg: 31, range: 1.8, rate: 0.65, stam: 11, dur: 110, knock: 2, model: 'shovel', vm: 'chop', color: 0x4a5a38, sound: 'clang' },
  decor_katana:     { name: 'Decorative Katana', cat: 'melee', dmg: 15, range: 2.1, rate: 0.65, stam: 11, dur: 16, model: 'sword', vm: 'bat', color: 0xb8b8c4 },
  prop_sword:       { name: 'Prop Sword', cat: 'melee', dmg: 9, range: 2.0, rate: 0.42, stam: 4, dur: 14, model: 'sword', vm: 'bat', color: 0xf0b0d0 },
  scalpel_set:      { name: 'Scalpel Set', cat: 'melee', dmg: 40, range: 1.35, rate: 0.3, stam: 3, dur: 18, model: 'blade', vm: 'stab', small: true, color: 0xe8ecf0 },
  surgical_scissors:{ name: 'Surgical Scissors', cat: 'melee', dmg: 20, range: 1.5, rate: 0.32, stam: 4, dur: 40, model: 'blade', vm: 'stab', shears: true, color: 0xd0d4d8 },
  trauma_shears:    { name: 'Trauma Shears', cat: 'melee', dmg: 17, range: 1.5, rate: 0.34, stam: 4, dur: 70, model: 'blade', vm: 'stab', shears: true, color: 0x303238 },
  multi_tool:       { name: 'Multi-Tool', cat: 'melee', dmg: 14, range: 1.4, rate: 0.36, stam: 4, dur: 90, model: 'blade', vm: 'stab', small: true, color: 0x9a9ea2 },
  crowbar:          { name: 'Crowbar', cat: 'melee', dmg: 31, range: 1.9, rate: 0.62, stam: 11, dur: 200, knock: 2, model: 'crowbar', vm: 'chop', color: 0x2f5a8a, sound: 'clang', desc: 'Pries locked doors open. Can break the chain on the front doors.' },
  flare_gun:        { name: 'Flare Gun', cat: 'flare', rate: 0.8, color: 0xe8641c, stat: 'ONE FLARE', desc: 'Fire it from the roof (floor 15) or the deck on floor 4 to call for a rescue.' },
  hockey_stick:     { name: 'Hockey Stick', cat: 'melee', dmg: 25, range: 2.3, rate: 0.66, stam: 10, dur: 45, knock: 2.4, model: 'hockey', vm: 'bat', color: 0xc89a58 },
  umbrella:         { name: 'Umbrella', cat: 'melee', dmg: 8, range: 2.2, rate: 0.5, stam: 5, dur: 18, knock: 2.5, model: 'umbrella', vm: 'bat', color: 0x2a3550 },
  walking_stick:    { name: 'Walking Stick', cat: 'melee', dmg: 11, range: 2.1, rate: 0.52, stam: 6, dur: 30, knock: 2, model: 'club', vm: 'bat', color: 0x7a5230 },
  // chemical
  pepper_spray:     { name: 'Pepper Spray', cat: 'spray', range: 3.4, stun: 3.2, bursts: 5, color: 0xc03028, desc: 'Stuns what it hits.' },
  pepper_spray_exp: { name: 'Pepper Spray (Expired)', cat: 'spray', range: 2.2, stun: 1.8, bursts: 3, color: 0x8a5a48, desc: 'Weaker than a fresh can.' },
  // ammo
  mag_9mm:          { name: '9mm Magazine', cat: 'ammo', holds: 15, desc: 'For the 9mm pistol. R loads your fullest one.' },
  mag_556:          { name: '5.56 Magazine', cat: 'ammo', holds: 30, desc: 'For the rifle. R loads your fullest one.' },
  can_9mm:          { name: 'Ammo Can (9mm)', cat: 'ammo', opens: { ammo_9mm: 30 }, desc: 'Holds two full magazines.' },
  can_556:          { name: 'Ammo Can (5.56)', cat: 'ammo', opens: { ammo_rifle: 30 }, desc: 'Holds one full magazine.' },
  // medicine
  ifak:             { name: 'Trauma Kit (IFAK)', cat: 'heal', heal: 80 },
  tourniquet:       { name: 'Tourniquet', cat: 'heal', heal: 25 },
  israeli_bandage:  { name: 'Israeli Bandage', cat: 'heal', heal: 35 },
  strong_painkillers:{ name: 'Prescription Painkillers', cat: 'heal', heal: 20, fx: { numb: 60 } },
  antibiotics:      { name: 'Antibiotics', cat: 'heal', heal: 0, regen: [45, 45] },
  suture_kit:       { name: 'Suturing Kit', cat: 'heal', heal: 45 },
  iv_bag:           { name: 'IV Bag + Tubing', cat: 'heal', heal: 5, regen: [70, 35], stam: 100 },
  disinfectant:     { name: 'Disinfectant', cat: 'heal', heal: 10 },
  band_aids:        { name: 'Band-Aids', cat: 'heal', heal: 8 },
  skincare:         { name: 'Skincare Products', cat: 'heal', heal: 7 },
  tampons:          { name: 'Tampons / Pads', cat: 'heal', heal: 9 },
  caffeine_pills:   { name: 'Caffeine Pills', cat: 'heal', heal: 0, stam: 100, fx: { caff: 90 } },
  // food and drink
  whiskey:          { name: 'Whiskey', cat: 'heal', kcal: 105, heal: 10, fx: { numb: 25 } },
  protein_bar:      { name: 'Protein Bar (Expired)', cat: 'heal', kcal: 200, heal: 7 },
  canned_food:      { name: 'Canned Food', cat: 'heal', kcal: 340, heal: 15 },
  imported_food:    { name: 'Specialty Imported Food', cat: 'heal', kcal: 430, heal: 20 },
  water:            { name: 'Bottled Water', cat: 'heal', heal: 6, stam: 100, verb: 'DRINK' },
  tea_coffee:       { name: 'Tea / Regional Coffee', cat: 'heal', heal: 5, stam: 100, fx: { caff: 45 }, verb: 'DRINK' },
  coffee:           { name: 'Cold Coffee', cat: 'heal', heal: 4, stam: 100, fx: { caff: 35 }, verb: 'DRINK' },
  // gear you wear or carry
  military_backpack:{ name: 'Military Backpack', cat: 'gear', color: 0x5a6040, desc: 'Lets you carry the most weapons.' },
  plate_carrier:    { name: 'Plate Carrier', cat: 'gear', armor: 100, color: 0x5a5a40, desc: 'Body armor.' },
  nv_monocular:     { name: 'Night-Vision Monocular', cat: 'gear', color: 0x2a2e2a, stat: 'PRESS N · RUNS ON BATTERIES', desc: 'See in the dark without giving yourself away.' },
  red_dot:          { name: 'Red-Dot Sight', cat: 'gear', color: 0x1e2022, stat: 'WHILE CARRIED: MUCH TIGHTER AIM' },
  compass:          { name: 'Compass', cat: 'gear', color: 0x6a7a4a, stat: 'WHILE CARRIED: HEADING ON SCREEN', desc: 'Shows your heading.' },
  city_map:         { name: 'Laminated Maps', cat: 'gear', color: 0xe0dcc0, use: 'map', stat: 'SHOWS WHICH STAIRS ARE OPEN · WITH A COMPASS: POINTS THE WAY', desc: 'Shows which stairs are open.' },
  noted_map:        { name: 'Map with Notes', cat: 'util', color: 0xd8c890, use: 'notes', stat: 'ONE USE', desc: 'Marks an apartment with a gun.' },
  flashlight:       { name: 'Flashlight', cat: 'gear', color: 0x30343a, stat: 'WHILE CARRIED: BRIGHTER BEAM (L)' },
  weapon_light:     { name: 'Weapon Light', cat: 'gear', color: 0x1e2022, stat: 'WHILE CARRIED: BRIGHTEST, LONGEST BEAM (L)' },
  ring_light:       { name: 'Ring Light', cat: 'gear', color: 0xf4f4f4, stat: 'WHILE CARRIED: VERY WIDE, SHORT BEAM (L)' },
  ham_radio:        { name: 'Ham Radio', cat: 'util', color: 0x3a3e42, use: 'radio', stat: 'FINDS SURVIVORS ON THIS FLOOR · NOISY', desc: 'Tells you which apartments have survivors.' },
  aed:              { name: 'AED Defibrillator', cat: 'gear', color: 0xd8d23a, stat: 'BRINGS YOU BACK ONCE', desc: 'Revives you once.' },
  oxygen_tank:      { name: 'Small Oxygen Tank', cat: 'heal', heal: 5, stam: 100, fx: { caff: 60 }, verb: 'BREATHE', color: 0x4a8a5a },
  ppe:              { name: 'Gloves, Mask, Gown', cat: 'util', color: 0x9ad0e0, use: 'mask', fx: { mask: 90 }, stat: 'ZOMBIES NOTICE YOU LESS · 90 s' },
  wet_wipes:        { name: 'Wet Wipes', cat: 'util', color: 0xd8ecf4, use: 'mask', fx: { mask: 40 }, stat: 'ZOMBIES NOTICE YOU LESS · 40 s' },
  cleaning_kit:     { name: 'Gun Cleaning Kit', cat: 'util', color: 0x5a4a30, use: 'clean', stat: 'NEXT 40 SHOTS: +20% DAMAGE' },
  // electronics
  batteries:        { name: 'Batteries', cat: 'util', color: 0xc8a030, use: 'power', power: 180, stat: 'NIGHT VISION +180 s', desc: 'Charges night vision.' },
  power_bank:       { name: 'Power Bank', cat: 'util', color: 0xe8a8c8, use: 'power', power: 360, stat: 'NIGHT VISION +360 s', desc: 'Charges night vision.' },
  ups:              { name: 'UPS Battery Backup', cat: 'util', color: 0x222428, use: 'power', power: 600, stat: 'NIGHT VISION +600 s', desc: 'Charges night vision.' },
  laptop:           { name: 'Laptop', cat: 'util', color: 0x9a9ea4, use: 'laptop', stat: 'CHECKS THE HALLWAY CAMERAS', desc: 'Counts the zombies on this floor.' },
  desktop_pc:       { name: 'High-End Desktop PC', cat: 'throw', dmg: 26, noise: 26, color: 0x202228 },
  broken_pc:        { name: 'Broken Gaming PC', cat: 'throw', dmg: 20, noise: 24, color: 0x3a3040 },
  monitor:          { name: 'Monitor', cat: 'throw', dmg: 13, noise: 22, sound: 'glass', color: 0x181a1e },
  dead_phone:       { name: 'Dead Smartphone', cat: 'throw', dmg: 3, noise: 10, color: 0x202226 },
  external_drive:   { name: 'External Drive', cat: 'throw', dmg: 5, noise: 9, color: 0x55585e },
  // tools and materials
  cleaning_supplies:{ name: 'Cleaning Supplies', cat: 'throw', dmg: 2, noise: 9, slick: 1.7, color: 0x4aa0e0, desc: 'Throw it at their feet.' },
});
for (const [id, k] of [['desktop_pc', 0.5], ['broken_pc', 0.5], ['monitor', 0.5], ['ring_light', 0.6]]) ITEMS[id].bulky = k;
for (const id of ['whiskey', 'vodka', 'beer', 'energy_drink']) ITEMS[id].verb = 'DRINK';
for (const [id, v] of [['handgun', { name: '9mm Pistol', magItem: 'mag_9mm' }], ['rifle', { name: 'M4-Style Rifle', magItem: 'mag_556', auto: false, rate: 0.14, desc: 'Semi-automatic.' }]]) Object.assign(ITEMS[id], v);

// ---------------- who has what: one roll per row, per apartment ----------------
const RARITY = { common: 0.5, uncommon: 0.3, rare: 0.18, epic: 0.07 };
const RARE_LUCK = { doctor: { rare: 2, epic: 2.5 } }; // better homes, better finds
const GENERIC_LOOT = 0.6; // how much of the everyday loot is left on top of the list
const RARITY_COL = { common: '', uncommon: '#8fc86a', rare: '#6fb3e8', epic: '#c88af0' };
const RARE_ORDER = ['common', 'uncommon', 'rare', 'epic'];
for (const t in ARCHETYPE_LOOT) for (const [, rarity, , ids] of ARCHETYPE_LOOT[t]) for (const id of ids) { const it = ITEMS[id]; if (!it.rarity || RARE_ORDER.indexOf(rarity) < RARE_ORDER.indexOf(it.rarity)) it.rarity = rarity; }
{ const st = new Set(); for (const t in ARCHETYPE_LOOT) for (const r of ARCHETYPE_LOOT[t]) if (r.length < 7) for (const id of r[3]) st.add(id); for (const t in ARCHETYPE_LOOT) for (const r of ARCHETYPE_LOOT[t]) for (const id of r[3]) if (!st.has(id)) ITEMS[id].single = true; } // a trailing 0 means it does not stack
for (const t in ARCHETYPE_LOOT) { const have = new Set(ARCHETYPE_LOOT[t].flatMap((r) => r[3])); for (const k in LOOT_TENANT[t] || {}) if (Array.isArray(LOOT_TENANT[t][k])) LOOT_TENANT[t][k] = LOOT_TENANT[t][k].filter(([id]) => !have.has(id)); } // the list decides these now
const PLACE = { cold: ['fridge', 'kitchen'], food: ['kitchen', 'fridge'], med: ['bath', 'vanity', 'bed'], blade: ['kitchen'], weapon: ['closet', 'bed', 'special', 'living'], gear: ['special', 'closet', 'bed'], tech: ['special', 'living', 'bed'], stuff: ['closet', 'kitchen', 'living', 'bath'] };
function rollArchetypeLoot(rng, tenant, conts, store) {
  const rows = ARCHETYPE_LOOT[tenant]; if (!rows || !conts.length) return;
  const sparse = tenant === 'student' ? 0.7 : 1; // barren apartments
  for (const [, rarity, place, ids, a, b] of rows) {
    if (place === 'gun') continue; // guns follow the building-wide gun rules (level.js)
    const hit = rng.chance(RARITY[rarity] * sparse * ((RARE_LUCK[tenant] || {})[rarity] || 1)), id = rng.pick(ids), n = rng.int(a, b); let c = null;
    for (const p of PLACE[place]) { const l = conts.filter((x) => x.cat === p); if (l.length) { c = rng.pick(l); break; } }
    c = c || rng.pick(conts); if (hit) addStack(store[c.id].items, id, n);
  }
}

// ---------------- effects on the player ----------------
const PACKS = ['backpack', 'military_backpack'];
function packLevel(without) { return invCount('military_backpack') - (without === 'military_backpack' ? 1 : 0) > 0 ? 2 : invCount('backpack') - (without === 'backpack' ? 1 : 0) > 0 ? 1 : 0; }
function packMessage(id) { const l = PACKS.indexOf(id) + 1; if (l && packLevel() === l) logMsg((l > 1 ? 'Military backpack' : 'Backpack') + ' on. You can carry up to ' + CARRY.melee[l] + ' melee weapons now.', 'info'); }
const fxOn = (k) => !!(G.player.fx && G.player.fx[k] > 0);
function addFx(o) { const P = G.player; P.fx = P.fx || {}; for (const k in o) P.fx[k] = Math.max(P.fx[k] || 0, o[k]); }
function fxText(it) {
  const o = []; if (it.heal) o.push('+' + it.heal + ' HEALTH'); if (it.regen) o.push('+' + it.regen[0] + ' HEALTH OVER ' + it.regen[1] + ' s'); if (it.stam) o.push('FULL STAMINA');
  const f = it.fx || {}; if (f.numb) o.push('30% LESS DAMAGE ' + f.numb + ' s'); if (f.caff) o.push('STAMINA RECOVERS TWICE AS FAST ' + f.caff + ' s'); if (it.kcal) o.push(it.kcal + ' kcal'); return o.join(' · ');
}
function useUtility(s) {
  const P = G.player, F = G.F, it = ITEMS[s.id], eat = () => invRemove(s.id, 1);
  switch (it.use) {
    case 'mask': addFx(it.fx); eat(); Audio.pickup(); logMsg('You put it to use. They will have a harder time noticing you for ' + it.fx.mask + ' seconds.', 'good'); break;
    case 'power': if (!invCount('nv_monocular')) { logMsg('Nothing you own takes these right now. They charge night vision.', 'info'); return; } P.nvT = (P.nvT || 0) + it.power; eat(); Audio.click(); logMsg('Night vision charged: ' + Math.round(P.nvT) + ' seconds.', 'good'); break;
    case 'clean': if (!P.inv.some((x) => ITEMS[x.id].cat === 'gun')) { logMsg('You have no gun to clean.', 'info'); return; } P.clean = 40; eat(); Audio.click(); logMsg('Gun cleaned. The next 40 shots hit harder.', 'good'); break;
    case 'map': logMsg(F.num <= 1 ? 'The front doors are on the 4th Avenue side of the lobby. Go west.' : flName(F.num) + ': ' + openStairText(F.num), 'info'); if (F.num > 2) logMsg('Next floor down: ' + openStairText(F.num - 1), 'info'); break;
    case 'notes': { const h = findGunHint(); if (!h) { logMsg('Nothing useful in the notes.', 'info'); return; } eat(); logMsg('Marked on the map: ' + h.who + ', room <b>' + h.apt + '</b>. ' + h.what[0].toUpperCase() + h.what.slice(1) + '.', 'good'); break; }
    case 'radio': { makeNoise(P.x, P.z, 10, 'radio'); Audio.noise(0.7, 1800, 1.5, 0.25, 0.6, 'bandpass'); const u = [...new Set(ENT.list.filter((e) => e.kind === 'npc' && !e.dead && !e.recruited && e.unit).map((e) => e.unit))]; logMsg(u.length ? 'Static, then a voice. Somebody is alive on this floor: ' + u.map((x) => '<b>' + x + '</b>').join(', ') + '.' : 'Static. Nobody alive is answering on this floor.', 'info'); break; }
    case 'laptop': { const z = ENT.list.filter((e) => e.kind === 'zombie' && !e.dead), near = z.filter((e) => dist2(e.x, e.z, P.x, P.z) < 12).length; logMsg('Hallway cameras: ' + z.length + ' zombies on this floor, ' + near + ' within 12 meters of you.', 'info'); break; }
    default: return;
  }
  updateHud(true);
}
function wearArmor(s) { const P = G.player, it = ITEMS[s.id]; if ((P.armor || 0) >= it.armor) { logMsg('What you are wearing is better.', 'info'); return; } P.armor = it.armor; invRemove(s.id, 1); Audio.pickup(); logMsg(it.name + ' on. It soaks up half of every hit until it falls apart.', 'good'); updateHud(true); }
function soakDamage(dmg) { // painkillers, then armor
  const P = G.player; if (fxOn('numb')) dmg *= 0.7;
  if (P.armor > 0) { const a = Math.min(P.armor, dmg * 0.5); P.armor -= a; dmg -= a; if (P.armor <= 0) { P.armor = 0; logMsg('Your armor gives out.', 'bad'); } }
  return dmg;
}
function tryRevive() { // the AED
  const P = G.player; if (!invCount('aed')) return false; invRemove('aed', 1); P.hp = 45; P.stam = 100; P.shake = 1; addFx({ numb: 6 }); Audio.alarm && Audio.noise(0.4, 300, 1, 0.9, 0.3);
  for (const e of ENT.list) if (!e.dead && !isAlly(e) && dist2(e.x, e.z, P.x, P.z) < 2.2) { const d = dist2(e.x, e.z, P.x, P.z) || 1; startTumble(G.F, e, (e.x - P.x) / d, (e.z - P.z) / d, { style: 'kick', power: 0.8 }); }
  logMsg('The AED brings you back. That was the only one.', 'good'); return true;
}
// ---- magazines: { id: 'mag_9mm', qty, rounds }. Pistol and rifle rounds only exist inside magazines; no rounds given means full ----
const MAG_FOR = { ammo_9mm: 'mag_9mm', ammo_rifle: 'mag_556' };
const roundsIn = (s) => s.rounds === undefined ? ITEMS[s.id].holds : s.rounds;
const itemLabel = (s) => ITEMS[s.id].name + (ITEMS[s.id].holds ? ' [' + roundsIn(s) + ']' : '');
function toMags(id, n) { const m = MAG_FOR[id], h = ITEMS[m].holds, out = []; if (n >= h) out.push({ id: m, qty: Math.floor(n / h), rounds: h }); if (n % h) out.push({ id: m, qty: 1, rounds: n % h }); return out; }
function addMag(list, s) { const r = roundsIn(s); if (r <= 0) return; const o = list.find((x) => x.id === s.id && roundsIn(x) === r); if (o) o.qty += s.qty; else list.push({ id: s.id, qty: s.qty, rounds: r }); }
function addGunLoot(list, id, rounds) { list.push({ id, qty: 1, mag: 0 }); if (rounds > 0) addStack(list, ITEMS[id].ammo, rounds); } // a gun you find, and what was in it lying next to it
function bestMag(id) { let b = null; for (const s of G.player.inv) if (s.id === id && (!b || roundsIn(s) > roundsIn(b))) b = s; return b; }
function takeOne(s) { if (--s.qty <= 0) G.player.inv.splice(G.player.inv.indexOf(s), 1); }
function unloadGun(s) { // puts what is in a gun into your pockets
  const it = ITEMS[s.id], n = s.mag || 0; if (!n) return false; s.mag = 0; invAdd({ id: it.ammo, qty: n }); Audio.click();
  logMsg('Took ' + (it.magItem ? itemLabel({ id: it.magItem, rounds: n }) : ITEMS[it.ammo].name + ' x' + n) + ' out of the ' + it.name + '.', 'good'); return true;
}
const partMags = (id) => G.player.inv.filter((s) => s.id === id && roundsIn(s) < ITEMS[id].holds).reduce((n, s) => n + s.qty, 0);
function combineMags(id) { // fills up as many as possible from the half-empty ones
  const P = G.player; let n = 0; P.inv = P.inv.filter((s) => { if (s.id !== id || roundsIn(s) >= ITEMS[id].holds) return true; n += s.qty * roundsIn(s); return false; });
  for (const m of toMags(id === 'mag_9mm' ? 'ammo_9mm' : 'ammo_rifle', n)) addMag(P.inv, m); Audio.click(); logMsg('You move the rounds together.', 'info'); updateHud(true);
}
function ammoLeft(it) { return it.magItem ? G.player.inv.reduce((n, s) => n + (s.id === it.magItem ? s.qty * roundsIn(s) : 0), 0) : invCount(it.ammo); }
function aimMul() { return invCount('red_dot') ? 0.5 : 1; }
function fireSpray(F, it) { // a short cone: they stop, they cough, you leave
  const P = G.player, s = P.weapon, d = viewDir(), fa = Math.atan2(-d[0], -d[2]); P.atkCd = 0.55; P.swingT = P.swingDur = 0.25;
  if (s.ch === undefined) s.ch = it.bursts; s.ch--; Audio.noise(0.35, 5200, 0.7, 0.35, 0.3, 'highpass'); makeNoise(P.x, P.z, 4, 'spray');
  const c = G.camera.position; for (let i = 0; i < 16; i++) particle(c.x + d[0] * 0.5, c.y - 0.12 + d[1] * 0.5, c.z + d[2] * 0.5, d[0] * 6 + (Math.random() - 0.5) * 2, d[1] * 6 + Math.random(), d[2] * 6 + (Math.random() - 0.5) * 2, 0xe08a3a, 0.35, 0.025);
  let n = 0; for (const e of ENT.list) {
    if (e.dead || isAlly(e)) continue; const dx = e.x - P.x, dz = e.z - P.z, q = Math.hypot(dx, dz);
    if (q > it.range || Math.abs(angDiff(fa, Math.atan2(-dx, -dz))) > 0.5 || !losClear(F, P.x, P.z, e.x, e.z, true)) continue;
    if (e.kind === 'npc' && !e.hostile) { e.mood = (e.mood || 0) - 3;  }
    e.stagger = Math.max(e.stagger, it.stun); e.atkT = 0; n++;
  }
  if (n) hitMarker(false, false);
  if (s.ch <= 0) { s.ch = it.bursts; logMsg('That can is empty.', 'info'); invRemove(s.id, 1); } updateHud(true);
}
function landThrown(F, p, it) { // special landings
  if (it.slick) { for (let i = 0; i < 14; i++) particle(p.x, 0.15, p.z, (Math.random() - 0.5) * 4, Math.random() * 2, (Math.random() - 0.5) * 4, 0x7ac0f0, 0.5, 0.03); for (const e of ENT.list) if (!e.dead && !isAlly(e) && (e.kind === 'zombie' || e.hostile) && dist2(e.x, e.z, p.x, p.z) < it.slick && losClear(F, p.x, p.z, e.x, e.z, true)) startTumble(F, e, Math.sin(e.rot), Math.cos(e.rot), { style: 'kick', power: 0.6 }); }
}
function beamFor(P) { return invCount('weapon_light') ? [1.9, 0.55, 34] : invCount('flashlight') ? [1.45, 0.52, 28] : invCount('ring_light') ? [0.9, 1.0, 11] : [1, 0.5, 22]; }
function toggleNV() {
  const P = G.player; if (!invCount('nv_monocular')) { logMsg('You would need night vision for that.', 'info'); return; }
  if (P.nvT === undefined) P.nvT = 120; // what was left in it
  if (!P.nv && P.nvT <= 0) { logMsg('The monocular is dead. It needs batteries.', 'bad'); return; } P.nv = !P.nv; Audio.click();
}
const nvOn = () => !!(G.player && G.player.nv);
let _fxHud = '';
function updateItemEffects(F, dt) {
  const P = G.player, f = P.fx = P.fx || {}; for (const k in f) f[k] = Math.max(0, f[k] - dt);
  if (P.regen && P.regen.hp > 0) { const q = Math.min(P.regen.hp, P.regen.rate * dt); P.regen.hp -= q; if (P.hp > 0) P.hp = Math.min(P.maxhp, P.hp + q); }
  if (P.nv) { P.nvT -= dt; if (P.nvT <= 0 || !invCount('nv_monocular')) { P.nv = false; P.nvT = Math.max(0, P.nvT); logMsg('Night vision off.', 'info'); } }
  document.body.classList.toggle('nv', nvOn()); document.body.classList.toggle('reddot', !!(curItem().cat === 'gun' && invCount('red_dot')));
  let h = ''; const add = (t, c) => (h += `<span style="color:${c}">${t}</span>`);
  if (P.armor > 0) add('ARMOR ' + Math.ceil(P.armor), '#c8c090'); if (f.numb > 0) add('NUMB ' + Math.ceil(f.numb), '#e8a0a0'); if (f.caff > 0) add('CAFFEINE ' + Math.ceil(f.caff), '#e0b060'); if (f.mask > 0) add('MASKED ' + Math.ceil(f.mask), '#90c8a0'); if (P.regen && P.regen.hp > 0) add('HEALING +' + Math.ceil(P.regen.hp), '#8fd08f'); if (P.clean > 0) add('CLEAN GUN ' + P.clean, '#a0b8d0'); if (P.nv) add('NV ' + Math.ceil(P.nvT), '#7af08a');
  if (invCount('compass')) { // yaw 0 looks north
    const deg = (Math.round(-P.yaw * 180 / Math.PI) % 360 + 360) % 360, N = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'], dir = (a) => N[Math.round(a / 45) % 8]; let t = dir(deg) + ' ' + deg + '°';
    if (invCount('city_map')) { let g = null; if (F.num === 1) g = [0.3, 5, 'FRONT DOOR']; else for (const k in F.stairs) { if (F.num !== MZ && !wayDown(F.num, k)) continue; const s = F.stairs[k].arrive; if (!g || dist2(s[0], s[1], P.x, P.z) < dist2(g[0], g[1], P.x, P.z)) g = [s[0], s[1], 'STAIRS DOWN']; } if (g) t += ' · ' + g[2] + ' ' + Math.round(dist2(g[0], g[1], P.x, P.z)) + ' m ' + dir((Math.atan2(g[0] - P.x, -(g[1] - P.z)) * 180 / Math.PI + 360) % 360); }
    add(t, '#e8dcc0');
  }
  if (h !== _fxHud) { _fxHud = h; let e = $('fxbar'); if (!e) { e = document.createElement('div'); e.id = 'fxbar'; $('hud').appendChild(e); } e.innerHTML = h; }
}

// ---------------- what they look like in your hand ----------------
const ITEM_MESH = {
  flare_gun: (g, h) => { h.z(gCyl(0.021, 0.021, 0.15), h.col, 0.1); h.z(gCyl(0.024, 0.024, 0.03), h.dark, 0.17); bx(0.034, 0.045, 0.09, h.col, 0, 0.012, 0.02, g); mesh(gRBox(0.032, 0.11, 0.045), h.dark, 0, -0.045, -0.005, g).rotation.x = -0.25; bx(0.008, 0.02, 0.03, h.dark, 0, -0.02, 0.05, g); },
  folding_shovel: (g, h) => { h.z(gCyl(0.016, 0.018, 0.5), h.dark, 0.16); h.z(gCyl(0.028, 0.028, 0.09), h.grip, -0.1); const m = mesh(gRBox(0.15, 0.016, 0.2), h.col, 0, 0, 0.5, g); m.rotation.x = 0.12; bx(0.05, 0.03, 0.07, h.dark, 0, 0, 0.39, g); },
  crowbar: (g, h) => { h.z(gCyl(0.013, 0.013, 0.62), h.col, 0.2); const a = h.z(gCyl(0.013, 0.013, 0.1), h.col, 0.54); a.position.y = 0.03; a.rotation.x = 0.7; const b = h.z(gCyl(0.013, 0.013, 0.08), h.col, 0.56); b.position.y = 0.085; b.rotation.x = -0.5; bx(0.035, 0.012, 0.05, h.steel, 0, 0.1, 0.5, g); },
  hockey_stick: (g, h) => { h.z(gCyl(0.016, 0.017, 1.1), h.col, 0.42); h.z(gCyl(0.02, 0.02, 0.24), h.dark, 0); const m = mesh(gRBox(0.02, 0.07, 0.28), h.dark, 0, -0.09, 1.0, g); m.rotation.x = 0.9; },
  umbrella: (g, h) => { h.z(gCyl(0.045, 0.02, 0.6), h.col, 0.42); h.z(gCyl(0.006, 0.006, 0.95), h.steel, 0.34); h.z(gCyl(0.017, 0.017, 0.16), h.wood, 0); },
  can: (g, h) => { const m = mesh(gCyl(0.03, 0.03, 0.13), h.col, 0, 0, 0, g); mesh(gCyl(0.018, 0.024, 0.03), h.dark, 0, 0.08, 0, g); },
  bottle: (g, h) => { mesh(gCyl(0.04, 0.04, 0.17), h.col, 0, 0.02, 0, g); mesh(gCyl(0.014, 0.034, 0.07), h.col, 0, 0.14, 0, g); mesh(gCyl(0.016, 0.016, 0.02), h.dark, 0, 0.18, 0, g); bx(0.082, 0.07, 0.02, h.pale, 0, 0.02, 0.032, g); },
  tank: (g, h) => { mesh(gCap(0.06, 0.26), h.col, 0, 0.1, 0, g); mesh(gCyl(0.02, 0.02, 0.06), h.steel, 0, 0.32, 0, g); },
  vest: (g, h) => { mesh(gRBox(0.38, 0.42, 0.16), h.col, 0, 0.12, 0, g); for (const y of [0, 0.12, 0.24]) bx(0.34, 0.025, 0.175, h.dark, 0, y, 0, g); for (const s of [-1, 1]) bx(0.07, 0.12, 0.14, h.col, s * 0.12, 0.36, 0, g); },
  pc: (g, h) => { mesh(gRBox(0.2, 0.4, 0.4), h.col, 0, 0.12, 0, g); bx(0.205, 0.3, 0.3, h.dark, 0, 0.12, 0, g); bx(0.03, 0.3, 0.01, lam(0x40c0e0), 0, 0.12, -0.2, g); },
  flat: (g, h) => { mesh(gRBox(0.3, 0.02, 0.21), h.col, 0, 0, 0, g); },
  screen: (g, h) => { mesh(gRBox(0.5, 0.3, 0.03), h.col, 0, 0.12, 0, g); bx(0.16, 0.02, 0.12, h.dark, 0, -0.06, 0, g); },
  phone: (g, h) => { mesh(gRBox(0.075, 0.15, 0.012), h.col, 0, 0, 0, g); },
  torch: (g, h) => { h.z(gCyl(0.018, 0.018, 0.16), h.col, 0.04); h.z(gCyl(0.028, 0.02, 0.05), h.col, 0.14); },
  ring: (g, h) => { const m = mesh(new THREE.TorusGeometry(0.16, 0.018, 8, 24), h.col, 0, 0.12, 0, g); },
};
for (const [k, ids] of Object.entries({ can: 'pepper_spray pepper_spray_exp disinfectant', bottle: 'whiskey vodka water cleaning_supplies skincare', tank: 'oxygen_tank', vest: 'plate_carrier', pc: 'desktop_pc broken_pc', flat: 'laptop city_map noted_map', screen: 'monitor', phone: 'dead_phone external_drive power_bank', torch: 'flashlight weapon_light nv_monocular', ring: 'ring_light' })) for (const id of ids.split(' ')) ITEM_MESH[id] = ITEM_MESH[k];
