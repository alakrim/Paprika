import { defineLocation } from '../location';
import { hut } from '../../wilds/hut';
import { lanes, mouth } from '../../wilds/mouth';

// A coaching inn where two roads disagree. Each has a milestone in the yard and they are not the same distance from anywhere.
export default defineLocation({
  id: 'two-milestones',
  tagline: 'A divided coaching inn whose two yard milestones disagree on how far Merrowby lies.',
  settlement: { faction: 'free', pop: 6, wealth: 2, races: { human: 5, durn: 2, fenling: 1 }, yields: { food: 2, herbs: 1 } },
  terrain(t) {
    t.flatten(0, 0, 26, 0, 10);
    lanes(t, 'two-milestones', ['merrowby', 'greywick'], 4);
    t.paint(0, 2, 13, 'dirt', 0.25); t.paint(0, 2, 7, 'cobble', 0.3); t.paint(-19, -14, 9, 'farm', 0.2);
  },
  build(b) {
    // the inn: two wings that were built by two owners who did not speak
    b.house({ x: -2, z: -15, w: 11, d: 7, floors: 2, wall: 'plaster', wallColor: 0xc8b898, roof: 'gable', roofMat: 'tile', roofColor: 0x8a3a2e, roofH: 3.6, use: 'tavern', chimney: true, beds: 6, windows: true });
    hut(b, { x: -16, z: -1, yaw: Math.PI / 2, w: 9, d: 6, h: 3.4, wall: 'stone', color: 0x8a8478, roof: 'slate', roofColor: 0x3e4a5e, beds: 3, chimney: true });
    hut(b, { x: 17, z: -5, yaw: -Math.PI / 2, w: 9, d: 6, wall: 'wood', color: 0x6a4a30, lit: false });
    // the gallery between them, and the sign that hangs from both sides
    b.deck(-10, -9, 8, 2.4, 3.1, { yaw: 0.75, rail: true, posts: 4 });
    b.box('wood', 5.5, 0, -9.5, 0.3, 5.4, 0.3); b.box('wood', 6.6, 5.1, -9.5, 2.4, 0.2, 0.2, { solid: false }); b.box('plank', 7, 3.7, -9.5, 1.8, 1.2, 0.14, { color: 0xc8a050, solid: false }); b.box('gold', 6.6, 4.1, -9.4, 0.4, 0.4, 0.06, { solid: false }); b.box('gold', 7.5, 4.1, -9.4, 0.4, 0.4, 0.06, { solid: false });
    b.lamp(5.5, -8.4, 0xffb060, 3.2); b.lamp(-9, 7, 0xffa850, 2.8); b.lamp(11, 9, 0xffa850, 2.8);
    // the argument itself
    for (const [x, c, lean] of [[-2.6, 0xd8d0c0, -0.015], [2.6, 0x8a8c94, 0.02]] as const) { b.box('whitestone', x, -0.2, 3.5, 1.5, 0.35, 1.2, { color: 0x8a8678, walk: true }); b.box('stone', x, 0.1, 3.5, 0.8, 1.7, 0.5, { color: c, roll: lean }); b.part('dome', 'stone', x - lean * 1.7, 1.78, 3.5, 0.82, 0.35, 0.52, { color: c, solid: false }); }
    b.lore(-2.6, 4.4, 'The white milestone', 'Merrowby, six miles. Cut by order of the Crown surveyor, who walked it on foot. Scratched smaller beneath: in dry weather.');
    b.lore(2.6, 4.4, 'The grey milestone', 'Merrowby, nine miles. Cut by the carters of Greywick, who haul heavy wagons along it. Scratched smaller beneath: ask the horse.');
    b.well(10, 3);
    b.table(-6, 9); b.bench(-6, 10.6, Math.PI); b.bench(-6, 7.4); b.table(-1, 12); b.bench(-1, 13.6, Math.PI);
    b.spot('tavern', -4, 10); b.spot('sit', -1, 10.4); b.spot('sit', 8, 5); b.bench(8, 5, -0.6);
    b.stall(13, 13, -2.4, 0x2f6478, 'food'); b.spot('market', 13, 11.6); b.cart(19, 6, 1.2, 'hay'); b.cart(21, 12, 0.3, 'crates'); b.barrel(8, -10); b.barrel(8.9, -10.2); b.crate(9.3, -9.2); b.sacks(-11, -8);
    b.fence([[10, -12], [23, -12], [24, 3]], 1.2); b.crops(-19, -14, 9, 7, 0.2, 'cabbage'); b.crops(-22, 12, 6, 8, -0.3, 'pumpkin');
    for (const [x, z, j] of [[-19, -12, 'farmer'], [-21, 12, 'farmer'], [17, -2, 'herder'], [-4, -10, 'innkeeper']] as const) b.spot('work', x, z, { job: j });
    b.spot('guard', 0, 17, {}); b.shrine(-19, 7, 'The Two Milestones');
    for (const id of ['merrowby', 'greywick']) { const [x, z] = mouth('two-milestones', id, 24); b.spot('gate', x, z); b.lamp(x + 2.6, z + 1, 0xffa850, 2.4); }
    b.npc(1, -8, { name: 'Perpetua Sallow', role: 'innkeeper', lines: ['Nine miles to Merrowby if you\'re settling a carting bill, six if you\'re paying me by the stage.', 'Each wing keeps its own hearth and its own ale tap, depending which side of the yard you stepped from.', 'My father raised the slate wing, and my mother built the plaster half facing away from his door.', 'A traveler rode in last month back from the Drown and forgot his spare boots under the bench, both of them lefts.'], quest: '' });
    b.npc(7, 7, { name: 'Ruddle the Carter', role: 'porter', race: 'durn', lines: ['Nine full miles up that clay grade, and I\'ve the blisters on my heels to prove it.', 'There\'s a heavy bronze bell sunk in a field south of Hollowmere, though I quoted twice normal cartage and still wouldn\'t haul it.', 'Don\'t bunk down at the Stance after the drovers leave for winter. Wind whistles through that big yard all night.'] });
    b.chest(-20, -5, 2, { hidden: true });
    b.lore(-21, -4, 'Behind the stable tack', 'Guest in room three paid both innkeepers separately for the same bed. Keep the extra silver under this floorboard.');
    b.grove(['oak', 'birch', 'bush'], -26, -18, 7, 6, 0.8, 1.3); b.grove(['oak', 'bush'], 24, 22, 7, 7); b.tree('oak', -12, 14, 1.6); b.grove(['maple', 'bush'], 14, -26, 6, 5);
  },
});
