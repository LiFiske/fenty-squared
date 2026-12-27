'use strict';
// ============================================================
//  DIALOGUE TREES
//  node: { text: string | fn(npc), opts: [ {t, check:{kind,diff}, ok, fail, go, fx:[], req:fn} ] }
//  check kinds: persuade | flirt | intimidate.  Chance = 50 + diff + disposition*15 + mood*10
//  fx: join | hostile | flee | stay | follow | leave | give:item:qty | take:item:qty | loot | heal:n | mood:n | info | end
//
//  Only Cynthia is scripted. Everyone else uses the plain stage directions below until their script pieces are written:
//  to give a type its own lines, add any of the PLAIN keys to its stdTree({ ... }) and it replaces the plain one.
// ============================================================
const PLAIN = {
  greetGood: '<i>They seem glad to see you.</i>', greetNeutral: '<i>They look you over and wait.</i>', greetBad: '<i>They keep their distance.</i>', hub: '<i>They wait.</i>',
  askJoin: 'Ask them to come with you.', joinOk: '<i>They agree to come with you.</i>', joinYes: 'Leave together.', joinFail: '<i>They refuse to leave.</i>',
  flirt: 'Flirt with them.', flirtOk: '<i>They like it.</i>', flirtJoin: 'Ask them to come with you.', flirtNo: 'Leave it there.', flirtFail: '<i>They are not interested.</i>',
  askItems: 'Ask for supplies.', itemsOk: '<i>They hand something over.</i>', itemsFail: '<i>They will not share anything.</i>',
  askInfo: 'Ask about the building.', info: '',
  intimidate: 'Demand their things.', intOk: '<i>They give in.</i>', intYes: 'Take it.', intFail: '<i>They stand their ground.</i>', intBack: 'Back down.',
  attack: '[Attack]', attackText: '<i>They see it coming.</i>', bye: '[Leave]', byeText: '<i>They let you go.</i>', cont: '[Continue]',
};
function stdTree(own) {
  const T = Object.assign({}, PLAIN, own), n = {};
  n.greet = {
    text: (npc) => npc.disp >= 1 ? T.greetGood : npc.disp <= -1 ? T.greetBad : T.greetNeutral,
    opts: [
      { t: T.askJoin, check: { kind: 'persuade', diff: T.joinDiff || 0 }, ok: 'joinOk', fail: 'joinFail' },
      { t: T.flirt, check: { kind: 'flirt', diff: T.flirtDiff || -5 }, ok: 'flirtOk', fail: 'flirtFail', once: 'flirt' },
      { t: T.askItems, check: { kind: 'persuade', diff: -5 }, ok: 'itemsOk', fail: 'itemsFail', once: 'items' },
      { t: T.askInfo, go: 'info', once: 'info' },
      { t: T.intimidate, check: { kind: 'intimidate', diff: T.intDiff || -10 }, ok: 'intOk', fail: 'intFail', once: 'int' },
      { t: T.attack, go: 'attack' },
      { t: T.bye, fx: ['end'] },
    ],
  };
  if (T.unique) { n.greet.opts.splice(4, 0, { t: T.unique, go: 'unique', once: 'unique' }); n.unique = T.uniqueNode; }
  n.hub = { text: T.hub, opts: n.greet.opts };
  n.joinOk = { text: T.joinOk, opts: [{ t: T.joinYes, fx: ['join', 'end'] }] };
  n.joinFail = { text: T.joinFail, opts: [{ t: T.cont, go: 'hub', fx: ['mood:-1'] }] };
  n.flirtOk = { text: T.flirtOk, opts: [{ t: T.flirtJoin, fx: ['join', 'end'] }, { t: T.flirtNo, go: 'hub', fx: ['mood:1'] }] };
  n.flirtFail = { text: T.flirtFail, opts: [{ t: T.cont, go: 'hub', fx: ['mood:-1'] }] };
  n.itemsOk = { text: T.itemsOk, opts: [{ t: T.cont, go: 'hub', fx: T.itemsFx || ['loot'] }] };
  n.itemsFail = { text: T.itemsFail, opts: [{ t: T.cont, go: 'hub' }] };
  n.info = { text: (npc) => (T.info + ' ' + rumor(npc)).trim(), opts: [{ t: T.cont, go: 'hub', fx: ['info'] }] };
  n.intOk = { text: T.intOk, opts: [{ t: T.intYes, go: 'bye', fx: ['loot', 'mood:-2'] }] };
  n.intFail = { text: T.intFail, opts: [{ t: '[Fight]', fx: ['hostile', 'end'] }, { t: T.intBack, go: 'hub', fx: ['mood:-1'] }] };
  n.attack = { text: T.attackText, opts: [{ t: '[Fight]', fx: ['hostile', 'end'] }] };
  n.bye = { text: T.byeText, opts: [{ t: '[Leave]', fx: ['end'] }] };
  if (T.extra) Object.assign(n, T.extra);
  return { start: 'greet', nodes: n };
}

// what people know: a flare gun, the crowbar, or a gun. The same person always tells you the same kind of thing
function rumor(npc) {
  const k = hashStr('rumor' + (npc.seed || npc.name)) % 100, f = k < 35 && !invCount('flare_gun') ? findFlareHint(npc) : null;
  if (f) return `<i>They tell you ${f.who} in room <b>${f.apt}</b> goes hiking and keeps a flare gun with the camping gear.</i>`;
  if (k < 70 && !invCount('crowbar')) return '<i>They tell you the front doors are chained shut, and that there is a crowbar in the maintenance room on the ground floor.</i>';
  return gunHint(npc);
}
function gunHint(npc) {
  const h = (typeof findGunHint === 'function') ? findGunHint(npc) : null;
  if (!h) return '<i>They do not know where any guns are.</i>';
  return `<i>They tell you ${h.who} in room <b>${h.apt}</b> has ${h.what}.</i>`;
}

const TREES = {};

// ------------------------------------------------------------ 1. CYNTHIA, UNIT 1311
TREES.intro_cynthia = { start: 'start', nodes: {
  start: { text: '"Everyone started getting sick late last night! I went down to check my mail and when I got back up, Pete was in the hall. Green. Moaning. He tried to bite me!"', opts: [
    { t: 'Did he bite you?', go: 'a1' },
    { t: 'Wait a minute. Slow down. What are you talking about?', go: 'a2' },
    { t: 'Where is Pete now?', go: 'a3' },
    { t: 'Why did you come to me for help?', go: 'a4' },
    { t: 'Get out!', go: 'a5' },
  ] },
  a1: { text: '"No! I shoved him away and he turned his attention to that lady down the hall. I heard her scream when he bit her and, well, I know you have a gun, so I thought I\'d be safer here than at my place."', opts: [{ t: 'Wow! Ok, that\'s a lot. Hide in the bedroom. I\'ll figure out what\'s going on.', go: 'b1' }] },
  b1: { text: '"I knew I could count on you!" <i>Cynthia gives you a kiss on the cheek.</i>', opts: [{ t: '[See what is going on]', fx: ['hide', 'end'] }] },
  a2: { text: '"PETE! THE DJ! I don\'t know! He was green! And his eyes were glowing! I\'m really scared! You have a gun right? Maybe we can hole up here until help arrives?"', opts: [{ t: 'Glowing eyes?! Ya, I have a gun. Wait in the bedroom. I\'ll see what\'s going on.', go: 'b2' }] },
  b2: { text: '"The bedroom? This isn\'t the time for that, handsome."', opts: [{ t: '[See what is going on]', fx: ['hide', 'end'] }] },
  a3: { text: '"What do you mean where is he now? I shoved him off me and he started attacking that woman with the weird daughter! Where\'s your gun?! You\'ll keep me safe. Right?"', opts: [{ t: 'He ate her?! Keep quiet in the bedroom. I\'ll see what\'s going on.', go: 'b3' }] },
  b3: { text: '"I\'m not usually quiet in the bedroom, but I\'ll try!"', opts: [{ t: '[See what is going on]', fx: ['hide', 'end'] }] },
  a4: { text: '"Well...I mean...you have a gun, right? I thought you could keep me safe? Please?"', opts: [{ t: 'Fine. Wait for me in the bedroom. I\'ll make sure it\'s safe.', go: 'b4' }] },
  b4: { text: '"The bedroom? Now? Well...I\'ve never done it during an apocalypse...ok!"', opts: [{ t: '[See what is going on]', fx: ['hide', 'end'] }] },
  a5: { text: '"What!? I\'ll die out there! You have a gun! You can keep me safe! I\'ll make it up to you! I promise!"', opts: [{ t: 'I don\'t care! Get out!', fx: ['mood:-6'], go: 'b5' }] },
  b5: { text: '"How DARE YOU!" <i>Her eyes go to the bedroom. To the nightstand.</i>', opts: [
    { t: '[Get to the gun before she does]', req: () => !hasPistol(), fx: ['race', 'end'] },
    { t: '[Show her the gun you are already holding]', req: () => hasPistol(), go: 'gone' },
  ] },
  gone: { text: '"Ok. Ok. I\'ll leave! Fine!!!"', opts: [{ t: '[Watch her go]', fx: ['leave', 'end'] }] },
} };
TREES.cynthia_leave = { start: 'gone', nodes: { gone: TREES.intro_cynthia.nodes.gone } };

// ------------------------------------------------------------ 2-9. EVERYONE ELSE (plain until scripted)
const oneGift = (text, fx) => ({ text, opts: [{ t: '[Continue]', go: 'hub', fx }] });
TREES.bugman = stdTree({ flirtDiff: 5, intDiff: 15, unique: 'Ask about the collection.', uniqueNode: oneGift('<i>They show you the collection and give you two duplicates.</i>', ['give:funko_pop:2', 'mood:2']) });
TREES.student = stdTree({ joinDiff: -5, unique: 'Ask what they are studying.', uniqueNode: oneGift('<i>They tell you about their classes.</i>', ['mood:1']) });
TREES.normie = stdTree({ unique: 'Make small talk.', uniqueNode: oneGift('<i>You talk for a minute. They relax.</i>', ['mood:1']) });
TREES.egirl = stdTree({ intDiff: -5, unique: 'Ask about the stream.', uniqueNode: oneGift('<i>They tell you about the stream and hand you an energy drink.</i>', ['mood:1', 'give:energy_drink:1']) });
TREES.doctor = stdTree({ joinDiff: -5, flirtDiff: -15, askItems: 'Ask for medical supplies.', unique: 'Ask them to treat your wounds.', uniqueNode: oneGift('<i>They clean and dress your wounds.</i>', ['heal:60', 'mood:1']) });
TREES.programmer = stdTree({
  unique: 'Ask about the sword.', uniqueNode: { text: '<i>They have a real one and a foam one. They offer you the foam one.</i>', opts: [{ t: '[Take the foam sword]', go: 'hub', fx: ['give:larp_sword:1', 'mood:1'] }, { t: 'Ask for the real one.', check: { kind: 'persuade', diff: -20 }, ok: 'katanaOk', fail: 'katanaNo' }] },
  extra: { katanaOk: { text: '<i>They hand it over.</i>', opts: [{ t: '[Take the katana]', go: 'hub', fx: ['give:katana:1'] }] }, katanaNo: { text: '<i>They keep it.</i>', opts: [{ t: '[Continue]', go: 'hub' }] } },
});
TREES.foreigner = stdTree({ flirtDiff: 5, unique: 'Accept a meal.', uniqueNode: oneGift('<i>You sit down and eat together.</i>', ['heal:35', 'mood:2']) });
TREES.veteran = stdTree({ joinDiff: 5, flirtDiff: -10, intDiff: -30, askItems: 'Ask for ammunition.', itemsFx: ['give:ammo_9mm:10'], unique: 'Talk about your service.', uniqueNode: oneGift('<i>You compare units. They give you some ammunition.</i>', ['give:ammo_9mm:15', 'mood:2']) });

// Some survivors were making a molotov and want you to have it. Who does follows from the building; not from someone who dislikes you.
const MOLOTOV_PCT = 25;
function offersMolotov(npc) {
  return !!npc.unit && npc.unit !== '1311' && !(npc.used && npc.used.molotov) && npc.disp + Math.round((npc.mood || 0) / 2) >= 0 && hashStr('molotov' + G.building.seed + npc.unit + npc.name) % 100 < MOLOTOV_PCT;
}
const molotovNode = (start) => ({ text: '<i>They were making a molotov out of a bottle and a rag. They want you to have it.</i>', opts: [
  { t: '[Take the molotov]', once: 'molotov', fx: ['give:molotov:1'], go: start },
  { t: '[Let them keep it]', go: start },
] });

// ------------------------------------------------------------ 10. COMPANION (any type while following)
TREES.companion = { start: 'c', nodes: {
  c: { text: (npc) => npc.hp < npc.maxhp * 0.5 ? '<i>They are badly hurt.</i>' : '<i>They wait for you to say something.</i>', opts: [
    { t: 'Wait here.', fx: ['stay', 'end'], req: (npc) => npc.follow },
    { t: 'Follow me.', fx: ['follow', 'end'], req: (npc) => !npc.follow },
    { t: '[Give them your weapon]', fx: ['arm', 'end'], req: () => typeof playerHasMeleeToGive === 'function' && playerHasMeleeToGive() },
    { t: '[Part ways]', go: 'part' },
    { t: '[Leave]', fx: ['end'] },
  ] },
  part: { text: '<i>They will stay behind.</i>', opts: [{ t: '[Part ways]', fx: ['dismiss', 'end'] }, { t: '[Keep them with you]', go: 'c' }] },
} };
for (const t of [...TENANT_TYPES, 'companion']) TREES[t].nodes.molotov = molotovNode(TREES[t].start);
