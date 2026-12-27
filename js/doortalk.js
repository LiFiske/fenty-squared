'use strict';
// ============================================================
//  TALKING THROUGH A BARRICADED DOOR
//  Each tenant type has its own ways in, written as plain stage directions until the script pieces are ready:
//    argue / flirt / threat  dice rolls, colored by what they think of you: [what you try, difficulty]
//    bribe  the one thing they actually want. Always works, if you have it.
//  Three failures and they stop answering for a while.
//  Optional per type: hail, hub, kicked, shut, ok, no (spoken lines replacing the plain ones).
// ============================================================
const DOOR_PLAIN = { hail: '<i>Someone is behind the door. They want to know who you are.</i>', hub: '<i>They are still listening.</i>', kicked: '<i>Someone inside shouts at you to stop.</i>', ok: '<i>They agree. You hear furniture being moved.</i>', no: '<i>They refuse.</i>', shut: '<i>They stop answering.</i>' };
const DOOR_TALK = {
  bugman:     { argue: ['Offer to guard their collection.', 5], flirt: ['Compliment the collection.', -10], threat: ['Threaten to damage the collection.', 15], bribe: ['funko_pop', 1] },
  student:    { argue: ['Point out that their food will run out.', 5], flirt: ['Tell them they sound tough.', -5], threat: ['Threaten to call their parents.', 10], bribe: ['ramen', 1] },
  normie:     { argue: ['Tell them you are the neighbor from 1313.', 5], flirt: ['Tell them they have a nice voice.', 0], threat: ['Threaten to report them to the building.', 5], bribe: ['beer', 1] },
  egirl:      { argue: ['Offer to be a guest on the stream.', 0], flirt: ['Compliment their voice.', 0], threat: ['Threaten to cut their internet.', 5], bribe: ['energy_drink', 1] },
  doctor:     { argue: ['Tell them people in the building need a doctor.', 5], flirt: ['Tell them you admire what they do.', -5], threat: ['Threaten to report them for refusing care.', -5], bribe: ['bandage', 2] },
  programmer: { argue: ['Point out that they have no backup plan.', 5], flirt: ['Compliment their setup.', -10], threat: ['Threaten to cut their power.', 10], bribe: ['pizza_slice', 1] },
  foreigner:  { argue: ['Tell them nobody should be alone right now.', 5], flirt: ['Compliment the cooking.', 5], threat: ['Threaten to call management.', 0], bribe: ['vodka', 1] },
  veteran:    { argue: ['Tell them two sets of eyes are better than one.', 10], flirt: ['Compliment the barricade.', 5], threat: ['Tell them you are coming in either way.', -25], bribe: ['mre', 1] },
};
for (const t in DOOR_TALK) DOOR_TALK[t] = Object.assign({}, DOOR_PLAIN, DOOR_TALK[t]);
function doorTree(T) {
  const n = {}, IN = (m) => [{ t: '[Step back and let them open it]', fx: ['mood:' + m, 'letin', 'end'] }], back = [{ t: '[Continue]', fx: ['doorfail'], after: (npc) => npc.doorFails >= 3 ? 'shut' : 'hub' }];
  const roll = (key, kind, [t, diff], mood, once) => { n[key + 'Ok'] = { text: T.ok, opts: IN(mood) }; n[key + 'No'] = { text: T.no, opts: back }; return { t, check: { kind, diff }, ok: key + 'Ok', fail: key + 'No', once: once ? 'door_' + key : undefined }; };
  const [item, q] = T.bribe;
  const ways = [
    roll('argue', 'persuade', T.argue, 1, true), roll('flirt', 'flirt', T.flirt, 1, true), roll('threat', 'intimidate', T.threat, -2, true),
    { t: `Offer them something. <i>[Give ${ITEMS[item].name}${q > 1 ? ' x' + q : ''}]</i>`, req: () => invCount(item) >= q, fx: [`take:${item}:${q}`], go: 'bribed' },
    roll('beg', 'persuade', ['Ask them to please open the door.', -25], 0, false), // can be repeated
    { t: '[Leave them alone]', fx: ['end'] },
  ];
  n.hail = { text: T.hail, opts: ways }; n.hub = { text: T.hub, opts: ways }; n.bribed = { text: T.ok, opts: IN(2) };
  n.shut = { text: T.shut, opts: [{ t: '[Leave]', fx: ['doorshut', 'end'] }] };
  return { start: 'hail', nodes: n };
}
for (const t in DOOR_TALK) TREES['door_' + t] = doorTree(DOOR_TALK[t]);
