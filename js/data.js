'use strict';
// ============================================================
//  DATA: items, tenants, dispositions, loot, names
// ============================================================

// cat: melee | gun | ammo | heal | throw | gear
// food has kcal: you can only eat CALORIE_CAP in a whole run (medicine has no kcal)
const CALORIE_CAP = 1500;
const ITEMS = {
  fists:          { name: 'Fists', cat: 'melee', dmg: 9, range: 1.7, rate: 0.42, stam: 5, model: 'fist' },
  // ---- melee ----
  kitchen_knife:  { name: 'Kitchen Knife', cat: 'melee', dmg: 24, range: 1.7, rate: 0.42, stam: 6, dur: 35, model: 'blade', color: 0xd8d8d8 },
  frying_pan:     { name: 'Frying Pan', cat: 'melee', dmg: 22, range: 1.8, rate: 0.62, stam: 10, dur: 90, knock: 2.2, model: 'pan', color: 0x2a2a2a, sound: 'clang' },
  scissors:       { name: 'Scissors', cat: 'melee', dmg: 15, range: 1.5, rate: 0.32, stam: 4, dur: 25, model: 'blade', color: 0xe05050 },
  rolling_pin:    { name: 'Rolling Pin', cat: 'melee', dmg: 18, range: 1.8, rate: 0.55, stam: 8, dur: 60, knock: 1.6, model: 'club', color: 0xc8a070 },
  meat_tenderizer:{ name: 'Meat Tenderizer', cat: 'melee', dmg: 24, range: 1.6, rate: 0.55, stam: 8, dur: 70, model: 'club', color: 0x999999 },
  cleaver:        { name: 'Cleaver', cat: 'melee', dmg: 32, range: 1.7, rate: 0.6, stam: 9, dur: 50, model: 'blade', color: 0xbbbbbb },
  hammer:         { name: 'Claw Hammer', cat: 'melee', dmg: 27, range: 1.6, rate: 0.5, stam: 8, dur: 80, model: 'club', color: 0x884422 },
  baseball_bat:   { name: 'Baseball Bat', cat: 'melee', dmg: 30, range: 2.1, rate: 0.7, stam: 12, dur: 70, knock: 2.5, model: 'club', color: 0xb08850 },
  golf_club:      { name: 'Golf Club', cat: 'melee', dmg: 26, range: 2.2, rate: 0.65, stam: 10, dur: 45, knock: 2, model: 'club', color: 0xaaaaaa },
  katana:         { name: 'Katana', cat: 'melee', dmg: 45, range: 2.2, rate: 0.55, stam: 10, dur: 40, model: 'sword', color: 0xe8e8f0 },
  machete:        { name: 'Machete', cat: 'melee', dmg: 38, range: 1.9, rate: 0.5, stam: 9, dur: 70, model: 'sword', color: 0xc0c0c0 },
  larp_sword:     { name: 'Foam LARP Sword', cat: 'melee', dmg: 3, range: 2.1, rate: 0.4, stam: 3, dur: 999, knock: 3, model: 'sword', color: 0x6060ff },
  mech_keyboard:  { name: 'Mechanical Keyboard', cat: 'melee', dmg: 16, range: 1.8, rate: 0.5, stam: 8, dur: 30, model: 'board', color: 0x333344 },
  combat_knife:   { name: 'Combat Knife', cat: 'melee', dmg: 34, range: 1.7, rate: 0.36, stam: 5, dur: 150, model: 'blade', color: 0x444444 },
  fire_extinguisher:{ name: 'Fire Extinguisher', cat: 'melee', dmg: 30, range: 1.7, rate: 0.85, stam: 16, dur: 40, knock: 3, model: 'ext', color: 0xcc2222 },
  dumbbell:       { name: 'Dumbbell', cat: 'melee', dmg: 28, range: 1.5, rate: 0.7, stam: 14, dur: 999, knock: 2, model: 'club', color: 0x333333 },
  pool_cue:       { name: 'Pool Cue', cat: 'melee', dmg: 15, range: 2.5, rate: 0.55, stam: 7, dur: 25, knock: 2, model: 'club', color: 0xc8a060 },
  hatchet:        { name: 'Hatchet', cat: 'melee', dmg: 36, range: 1.75, rate: 0.62, stam: 10, dur: 90, knock: 1.2, model: 'hatchet', color: 0xb8bcc0, desc: 'Chops through doors, barricaded ones too.' },
  broom:          { name: 'Broom', cat: 'melee', dmg: 6, range: 2.3, rate: 0.5, stam: 5, dur: 30, knock: 2.5, model: 'club', color: 0xd0b060 },
  // ---- guns ----
  handgun:        { name: 'Handgun', cat: 'gun', ammo: 'ammo_9mm', mag: 15, dmg: 34, rate: 0.17, spread: 0.012, reload: 1.4, noise: 30, pellets: 1, model: 'pistol' },
  shotgun:        { name: 'Pump Shotgun', cat: 'gun', ammo: 'ammo_shells', mag: 6, dmg: 15, rate: 0.85, spread: 0.075, reload: 2.4, noise: 40, pellets: 9, knock: 3, model: 'shotgun' },
  rifle:          { name: 'Rifle', cat: 'gun', ammo: 'ammo_rifle', mag: 30, dmg: 46, rate: 0.11, spread: 0.018, reload: 2.2, noise: 45, pellets: 1, auto: true, model: 'rifle', desc: 'Semi-automatic.' },
  // ---- ammo ----
  ammo_9mm:       { name: 'Handgun Ammo', cat: 'ammo' },
  ammo_shells:    { name: 'Shotgun Shells', cat: 'ammo' },
  ammo_rifle:     { name: 'Rifle Ammo', cat: 'ammo' },
  // ---- healing / consumables ----
  bandage:        { name: 'Bandage', cat: 'heal', heal: 20 },
  first_aid:      { name: 'First Aid Kit', cat: 'heal', heal: 55 },
  painkillers:    { name: 'Painkillers', cat: 'heal', heal: 15 },
  energy_drink:   { name: 'Energy Drink', cat: 'heal', kcal: 210, heal: 5, stam: 100 },
  chips:          { name: 'Bag of Chips', cat: 'heal', kcal: 290, heal: 8 },
  ramen:          { name: 'Instant Ramen', cat: 'heal', kcal: 380, heal: 10 },
  leftovers:      { name: 'Leftovers', cat: 'heal', kcal: 450, heal: 14 },
  pizza_slice:    { name: 'Cold Pizza', cat: 'heal', kcal: 285, heal: 12 },
  mre:            { name: 'MRE', cat: 'heal', kcal: 1250, heal: 35 },
  beer:           { name: 'Beer', cat: 'heal', kcal: 150, heal: 6 },
  rice:           { name: 'Rice', cat: 'heal', kcal: 400, heal: 18 },
  spicy_stew:     { name: 'Spicy Stew', cat: 'heal', kcal: 520, heal: 25 },
  // ---- throwables / novelty ----
  funko_pop:      { name: 'Funko Pop', cat: 'throw', dmg: 6, noise: 14, color: 0xffcc44 },
  comic_book:     { name: 'Comic Book', cat: 'throw', dmg: 2, noise: 6, color: 0x4488ff },
  anime_figure:   { name: 'Anime Figure', cat: 'throw', dmg: 5, noise: 12, color: 0xff88cc },
  plate:          { name: 'Dinner Plate', cat: 'throw', dmg: 10, noise: 20, color: 0xf0f0f0, sound: 'glass', desc: 'Smashes loudly.' },
  beer_bottle:    { name: 'Empty Bottle', cat: 'throw', dmg: 9, noise: 20, color: 0x55aa55, sound: 'glass', desc: 'Smashes loudly.' },
  textbook:       { name: 'Textbook', cat: 'throw', dmg: 12, noise: 14, color: 0x995533 },
  makeup_kit:     { name: 'Makeup Palette', cat: 'throw', dmg: 4, noise: 10, color: 0xff66aa },
  cat_ears:       { name: 'Cat Ear Headband', cat: 'throw', dmg: 1, noise: 4, color: 0xffaacc },
  molotov:        { name: 'Molotov', cat: 'throw', dmg: 60, noise: 25, fire: true, color: 0x88aa44, sound: 'glass', desc: 'Sets the floor on fire, and any zombie standing there.' },
  // ---- gear ----
  backpack:       { name: 'Backpack', cat: 'gear', desc: 'Lets you carry more than one melee weapon.' },
  vodka:          { name: 'Cheap Vodka', cat: 'heal', kcal: 95, heal: 6, fx: { numb: 20 } },
};


// ---------------- TENANTS ----------------
const TENANT_TYPES = ['bugman', 'student', 'normie', 'egirl', 'doctor', 'programmer', 'foreigner', 'veteran'];
const TENANT_WEIGHTS = { bugman: 10, student: 20, normie: 30, egirl: 3, foreigner: 30, doctor: 1, programmer: 4, veteran: 2 };
const TENANTS = {
  bugman:     { label: 'Bugman',     wall: 0x8c8a74, floor: 0x5e5040, hp: 40, speed: 0.95, male: 1 },
  student:    { label: 'Student',    wall: 0xd4d0c8, floor: 0x9a7b55, hp: 45, speed: 1.25, male: 0.5 },
  normie:     { label: 'Normie',     wall: 0xd8ccb4, floor: 0xa07850, hp: 50, speed: 1.0, male: 0.5 },
  egirl:      { label: 'eGirl',      wall: 0xeab0d4, floor: 0xa88460, hp: 40, speed: 1.15, male: 0 },
  doctor:     { label: 'Doctor',     wall: 0xf2f2ee, floor: 0xc4a474, hp: 50, speed: 1.0, male: 0.5 },
  programmer: { label: 'Programmer', wall: 0x6e787e, floor: 0x6a5640, hp: 50, speed: 0.85, male: 0.8 },
  foreigner:  { label: 'Foreigner',  wall: 0xa49468, floor: 0x705a3a, hp: 55, speed: 1.0, male: 0.6 },
  veteran:    { label: 'Veteran',    wall: 0xc6bea6, floor: 0x86684a, hp: 80, speed: 1.0, male: 0.85 },
};

// Disposition of NPC type (row) toward player type (column). -2 .. +2
// Everyone is neutral to the normie, and the normie is neutral to everyone.
const DISPOSITION = {
  bugman:     { bugman: 1,  student: 0,  normie: 0, egirl: 2,  doctor: 0, programmer: 1,  foreigner: -1, veteran: -1 },
  student:    { bugman: -1, student: 1,  normie: 0, egirl: 1,  doctor: 1, programmer: 0,  foreigner: 0,  veteran: -1 },
  normie:     { bugman: 0,  student: 0,  normie: 0, egirl: 0,  doctor: 0, programmer: 0,  foreigner: 0,  veteran: 0 },
  egirl:      { bugman: -2, student: 0,  normie: 0, egirl: 1,  doctor: 2, programmer: 0,  foreigner: -2, veteran: 1 },
  doctor:     { bugman: -1, student: 0,  normie: 0, egirl: 0,  doctor: 1, programmer: 0,  foreigner: 0,  veteran: 1 },
  programmer: { bugman: 1,  student: 0,  normie: 0, egirl: 2,  doctor: 0, programmer: 1,  foreigner: 0,  veteran: 1 },
  foreigner:  { bugman: 0,  student: 0,  normie: 0, egirl: -1, doctor: 1, programmer: 0,  foreigner: 2,  veteran: 0 },
  veteran:    { bugman: -2, student: -1, normie: 0, egirl: 0,  doctor: 1, programmer: -1, foreigner: 0,  veteran: 2 },
};
// Men are favorable toward eGirls (applied on top of the table)
function baseDisposition(npc, playerType, playerMale) {
  let d = DISPOSITION[npc.type][playerType] || 0;
  if (playerType === 'egirl' && npc.male && npc.type !== 'egirl') d = Math.max(d, 1);
  return d;
}

const PLAYABLE = [
  { type: 'veteran', name: 'Chuck', icon: '🎖️', male: true, open: true,
    blurb: '<b>Veteran.</b> Starts with a handgun and 30 rounds in the nightstand.<br><b>Perks:</b> +25% gun damage, steadier aim.' },
  { type: 'doctor', name: 'Dr. Priya Shah', icon: '🩺', open: false, blurb: '<b>Doctor.</b>' },
  { type: 'programmer', name: 'Kyle', icon: '💻', open: false, blurb: '<b>Programmer.</b>' },
  { type: 'normie', name: 'Chad Johnson', icon: '🧢', open: false, blurb: '<b>Normie.</b>' },
  { type: 'student', name: 'Jordan', icon: '🎒', open: false, blurb: '<b>Student.</b>' },
  { type: 'egirl', name: 'Bunny', icon: '🎀', open: false, blurb: '<b>eGirl.</b>' },
  { type: 'bugman', name: 'Gregory', icon: '🤓', open: false, blurb: '<b>Bugman.</b>' },
  { type: 'foreigner', name: 'Dmitri', icon: '🧳', open: false, blurb: '<b>Foreigner.</b>' },
];

// ---------------- NAMES ----------------
const NAMES = {
  bugman: ['Gregory', 'Kevin', 'Neil', 'Dwight', 'Barry', 'Lyle', 'Morton', 'Todd'],
  student: { m: ['Tyler', 'Jaden', 'Brayden', 'Connor', 'Aiden'], f: ['Madison', 'Kayleigh', 'Ava', 'Sophie', 'Hailey'] },
  normie: { m: ['Chad', 'Mike', 'Steve', 'Dave', 'Brian', 'Matt'], f: ['Jessica', 'Ashley', 'Megan', 'Lauren', 'Amanda'] },
  egirl: ['Bella', 'Kitty', 'Lilith', 'Bunny', 'Sakura', 'Nyx'],
  doctor: { m: ['Dr. Patel', 'Dr. Okafor', 'Dr. Levine', 'Dr. Brooks'], f: ['Dr. Chen', 'Dr. Alvarez', 'Dr. Novak', 'Dr. Grant'] },
  programmer: { m: ['Kyle', 'Raj', 'Ethan', 'Stefan', 'Linus'], f: ['Ada', 'Grace', 'Tess'] },
  foreigner: { m: ['Dmitri', 'Bogdan', 'Ahmed', 'Luis', 'Tomasz', 'Kofi', 'Andrei'], f: ['Olena', 'Fatima', 'Rosa', 'Ines', 'Mira'] },
  veteran: { m: ['Hank', 'Gus', 'Ray', 'Earl', 'Bud', 'Walter', 'Marcus', 'Frank', 'Curtis', 'Luther', 'Vernon', 'Hector'], f: ['Deb', 'Margaret', 'Rivera', 'Joanne', 'Denise', 'Carla'] },
};
function makeName(rng, type, male) {
  const n = NAMES[type];
  if (Array.isArray(n)) return rng.pick(n);
  return rng.pick(male ? n.m : n.f);
}

// ---------------- LOOT ----------------
// [item, chance, min, max]
const LOOT_CAT = {
  fridge:  [['leftovers', .5, 1, 1], ['beer', .45, 1, 3], ['pizza_slice', .3, 1, 2], ['energy_drink', .15, 1, 1]],
  kitchen: [['kitchen_knife', .18, 1, 1], ['frying_pan', .14, 1, 1], ['rolling_pin', .08, 1, 1], ['cleaver', .06, 1, 1], ['meat_tenderizer', .06, 1, 1], ['plate', .5, 1, 3], ['vodka', .14, 1, 1], ['chips', .3, 1, 1], ['ramen', .25, 1, 2]],
  bath:    [['bandage', .45, 1, 2], ['painkillers', .3, 1, 1], ['first_aid', .07, 1, 1]],
  bed:     [['painkillers', .12, 1, 1], ['chips', .2, 1, 1], ['energy_drink', .12, 1, 1], ['beer_bottle', .2, 1, 1]],
  closet:  [['baseball_bat', .08, 1, 1], ['golf_club', .06, 1, 1], ['broom', .3, 1, 1], ['hammer', .1, 1, 1], ['hatchet', .06, 1, 1], ['backpack', .05, 1, 1]],
  living:  [['beer_bottle', .3, 1, 2], ['chips', .25, 1, 1], ['comic_book', .05, 1, 1], ['plate', .2, 1, 1]],
  special: [],
};
const LOOT_TENANT = {
  bugman:     { all: [['funko_pop', .7, 1, 3], ['comic_book', .6, 1, 3], ['anime_figure', .3, 1, 1], ['energy_drink', .4, 1, 2], ['chips', .35, 1, 1], ['pizza_slice', .15, 1, 1]] },
  student:    { all: [['backpack', .25, 1, 1], ['ramen', .4, 1, 3], ['textbook', .3, 1, 1], ['energy_drink', .2, 1, 1], ['beer', .15, 1, 2]], sparse: 0.55 },
  egirl:      { all: [['makeup_kit', .4, 1, 1], ['cat_ears', .25, 1, 1], ['energy_drink', .4, 1, 2], ['chips', .2, 1, 1]] },
  foreigner:  { all: [['rice', .45, 1, 2], ['spicy_stew', .3, 1, 1], ['leftovers', .25, 1, 1], ['vodka', .2, 1, 1], ['beer_bottle', .3, 1, 2]], noWeapons: true },
  doctor:     { bath: [['first_aid', .6, 1, 1], ['bandage', .8, 1, 3], ['painkillers', .6, 1, 2]], bed: [['first_aid', .3, 1, 1], ['painkillers', .3, 1, 1]], special: [['first_aid', .5, 1, 1], ['vodka', .3, 1, 1]] },
  programmer: { all: [['energy_drink', .5, 1, 3], ['pizza_slice', .4, 1, 2], ['chips', .3, 1, 1]], special: [['mech_keyboard', .5, 1, 1], ['larp_sword', .25, 1, 1]] },
  veteran:    { all: [['mre', .35, 1, 2], ['bandage', .3, 1, 2], ['beer', .3, 1, 2]], special: [['backpack', .4, 1, 1], ['combat_knife', .6, 1, 1], ['hatchet', .4, 1, 1], ['first_aid', .5, 1, 1]] },
  normie:     {},
};

// Loading screen tips
const TIPS = [
  'There are three ways out: a flare from the roof, a flare from the deck on floor 4, or the front doors.',
  'The front doors are chained. You need a crowbar to break the chain.',
  'Gunshots are loud and draw zombies from far away.',
  'Throw something to make noise where you are not.',
  'Kick (F) breaks locked doors in three to ten kicks. Bedroom and bathroom doors take about half as many.',
  'Drag furniture with G. Leave it in front of a door to barricade it.',
  'A barricaded door can be broken down, but it takes three times as long. The same goes for yours.',
  'A stair barricade needs at least three pieces to block the way. Everything you move ends up on the other flight.',
  'If someone barricaded their door, try talking to them through it.',
  'People who do not trust you will ask for something first. Your inventory lists who asked for what.',
  'Shove (Q) pushes zombies back.',
  'Every zombie you sprint into costs stamina. Run out and you cannot sprint until some of it comes back.',
  'If a zombie grabs you, tap SPACE as fast as you can.',
  'Zombies that catch you off guard can grab you. Check your corners.',
  'Survivors remember how you treat them.',
  'Hold SHIFT to sprint. Sprinting is loud.',
  'Press L for your flashlight. It also makes you easier to see.',
  'Searching a container takes time, and moving cancels it.',
  'Press C to sneak, and C again to stand up. Sprinting also stands you up.',
];
