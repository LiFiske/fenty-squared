'use strict';
// ============================================================
//  TALKING THROUGH A BARRICADED DOOR
//  Each tenant type has its own ways in, written as plain stage directions until the script pieces are ready:
//    argue   what you tell them. Anyone who does not dislike you opens up
//    flirt / threat   dice rolls, colored by what they think of you: [what you try, difficulty]
//  Anyone who dislikes you wants something first (favors.js). Two failed rolls and they stop answering for a while.
//  Optional per type: hail, hub, kicked, shut, ok, no (spoken lines replacing the plain ones).
// ============================================================
const DOOR_PLAIN = { hail: '<i>Someone is behind the door. They want to know who you are.</i>', hub: '<i>They are still listening.</i>', kicked: '<i>Someone inside shouts at you to stop.</i>', ok: '<i>They agree. You hear furniture being moved.</i>', no: '<i>They refuse.</i>', shut: '<i>They stop answering.</i>' };
const DOOR_TALK = {
  bugman:     { argue: 'Offer to guard their collection.', flirt: ['Compliment the collection.', -10], threat: ['Threaten to damage the collection.', 15] },
  student:    { argue: 'Point out that their food will run out.', flirt: ['Tell them they sound tough.', -5], threat: ['Threaten to call their parents.', 10] },
  normie:     { argue: 'Tell them you are the neighbor from 1313.', flirt: ['Tell them they have a nice voice.', 0], threat: ['Threaten to report them to the building.', 5] },
  egirl:      { argue: 'Offer to be a guest on the stream.', flirt: ['Compliment their voice.', 0], threat: ['Threaten to cut their internet.', 5] },
  doctor:     { argue: 'Tell them people in the building need a doctor.', flirt: ['Tell them you admire what they do.', -5], threat: ['Threaten to report them for refusing care.', -5] },
  programmer: { argue: 'Point out that they have no backup plan.', flirt: ['Compliment their setup.', -10], threat: ['Threaten to cut their power.', 10] },
  foreigner:  { argue: 'Tell them nobody should be alone right now.', flirt: ['Compliment the cooking.', 5], threat: ['Threaten to call management.', 0] },
  veteran:    { argue: 'Tell them two sets of eyes are better than one.', flirt: ['Compliment the barricade.', 5], threat: ['Tell them you are coming in either way.', -25] },
};
for (const t in DOOR_TALK) DOOR_TALK[t] = Object.assign({}, DOOR_PLAIN, DOOR_TALK[t]);
function doorTree(T) {
  const n = {}, IN = (m) => [{ t: '[Step back and let them open it]', fx: ['mood:' + m, 'letin', 'end'] }], back = [{ t: '[Continue]', fx: ['doorfail'], after: (npc) => npc.doorFails >= 2 ? 'shut' : 'hub' }];
  const roll = (key, kind, [t, diff], mood, once) => { n[key + 'Ok'] = { text: T.ok, opts: IN(mood) }; n[key + 'No'] = { text: T.no, opts: back }; return { t, check: { kind, diff }, ok: key + 'Ok', fail: key + 'No', once: once ? 'door_' + key : undefined }; };
  const ways = [
    ...askOpts(),
    { t: T.argue, go: (npc) => (trust(npc) >= 0 ? 'open' : 'need') },
    roll('flirt', 'flirt', T.flirt, 1, true), roll('threat', 'intimidate', T.threat, -2, true),
    { t: '[Leave them alone]', fx: ['end'] },
  ];
  n.hail = { text: T.hail, opts: ways }; n.hub = { text: T.hub, opts: ways }; n.open = { text: T.ok, opts: IN(0) };
  favorNodes(n, 'hub', [{ t: '[Continue]', go: (npc) => (trust(npc) >= 0 ? 'open' : 'hub') }]);
  n.shut = { text: T.shut, opts: [{ t: '[Leave]', fx: ['doorshut', 'end'] }] };
  return { start: 'hail', nodes: n };
}
for (const t in DOOR_TALK) TREES['door_' + t] = doorTree(DOOR_TALK[t]);
