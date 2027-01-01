import { defineLocation } from '../location';
import { lanes } from '../../wilds/mouth';

// A toll bridge with nobody on it. The box is still there, and people still pay, mostly.
export default defineLocation({
  id: 'toll-bridge',
  tagline: 'An unmanned stone tollhouse over the river where travelers still drop coin in the iron box.',
  terrain(t) {
    t.flatten(-20, 0, 9, 0, 8); t.flatten(20, 0, 9, 0, 8);
    t.river([[-6, -34], [-9, -14], [-8, 0], [-4, 18], [-6, 34]], 13, 2.4, -2.6);
    lanes(t, 'toll-bridge', ['ysmere'], 3.2, [-22, 0]); lanes(t, 'toll-bridge', ['post-oak'], 3.2, [20, 0]); t.road([[-24, 0], [-17, 0]], 3.2, 'path'); t.road([[2, 0], [22, 0]], 3.2, 'path');
  },
  build(b) {
    b.bridge([-19, 0], [4, 0], { w: 4.2, mat: 'stone', hump: 2.2, rail: true, lamps: true });
    // the toll house, over the eastern end
    b.cyl('stone', 12, -0.4, -9, 2.6, 6.4, { color: 0x6e6a62 }); b.cone('slate', 12, 6, -9, 3.2, 3.8, { color: 0x3e5060, solid: false }); b.box('darkwood', 12, 0, -6.35, 1.3, 2.2, 0.2, { solid: false }); for (const [x, h] of [[11.2, 3.4], [12.8, 4.6]] as const) b.box('glow', x, h, -6.5, 0.4, 0.55, 0.12, { night: true, color: 0x88b8ff, solid: false });
    b.box('wood', 6.2, 0, -3, 0.25, 3.4, 0.25); b.beam('wood', [6.2, 3.1, -3], [6.2, 3.6, 3.4], 0.2); b.box('wood', 6.2, 0, 3.2, 0.25, 0.9, 0.25);
    b.box('darkwood', 7.4, 0, 3, 0.8, 1.05, 0.6); b.box('metal', 7.4, 1.05, 3, 0.9, 0.12, 0.7, { solid: false }); b.box('gold', 7.3, 1.19, 3.05, 0.16, 0.04, 0.16, { glow: true, solid: false });
    b.box('plank', 7.4, 1.3, 2.55, 1.1, 0.7, 0.08, { color: 0xc8b898, solid: false });
    b.lore(7.6, 3.8, 'The board over the box', 'Persons one copper, beasts two, pigs by arrangement. Chalked beneath in several hands: paid, paid, paid what I had, I will pay coming back.');
    b.bench(10, -4.5, 0); b.spot('sit', 10, -4); b.lamp(8.4, -3.4, 0x88b8ff, 2.8);
    b.table(16, 4); b.stall(17, 9, -2.7, 0x50684a, 'food'); b.campfire(12, 8);
    b.chest(-15.5, 4.5, 3, { hidden: true }); b.rock(-15, 6, 1.6); b.lore(-17, 5, 'Scratched under the arch', 'His toll hoard lies beneath the west pier, for he never carried it far from the bridge.');
    b.chest(14.5, -12.5, 2);
    b.grave(19, -13, 0.3); b.lore(19, -12, 'A marker without a name', 'He weighed every traveler\'s purse at the gate, and died with nobody left to tally his own.');
    b.grove(['willow', 'bush'], 4, 17, 6, 6, 0.9, 1.3); b.grove(['willow', 'birch'], -18, -16, 7, 7); b.grove(['oak', 'bush'], 21, 17, 6, 5); b.tree('willow', 2, -14, 1.2);
    for (const [x, z] of [[-1, 9], [0, -9], [-17, 9], [-15, -8]] as const) b.rock(x, z, b.rng.range(0.6, 1.2), 'stone', 0x7a8478);
    b.boat(-8, 11, 0.4, 0.8, undefined, -2.6);
    b.lair(-20, 18, 'deer', 2, { radius: 5 });
  },
});
