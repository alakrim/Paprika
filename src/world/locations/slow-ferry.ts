import { defineLocation } from '../location';
import { hut } from '../../wilds/hut';
import { lanes } from '../../wilds/mouth';

// A flat barge on a rope across the Auren. It goes when the ferryman goes.
export default defineLocation({
  id: 'slow-ferry',
  tagline: 'A flat timber barge hauled across the Auren on a hemp rope spliced forty times.',
  terrain(t) {
    t.flatten(-21, -2, 10, 0, 8); t.flatten(21, 2, 10, 0, 8);
    t.river([[-10, -36], [-2, -14], [2, 2], [8, 20], [12, 36]], 18, 2.4, -2.6);
    lanes(t, 'slow-ferry', ['merrowby'], 3, [-20, 0]); lanes(t, 'slow-ferry', ['brackenford'], 3, [20, 0]); t.road([[-21, 0], [-10, 0]], 3, 'path'); t.road([[13, 0], [22, 0]], 3, 'path');
  },
  build(b) {
    const plank = (x0: number, x1: number, y: number) => { for (let x = x0; x <= x1; x += 1.3) { b.box('plank', x, y - 0.2, 0, 1.25, 0.2, 3.4, { walk: true, solid: false, color: Math.round(x) % 2 ? 0x6a5034 : 0x7a5c3c }); } };
    plank(-12, -7.4, 0.05); plank(11.4, 15, 0.05);
    for (const x of [-11, -7.6, 11.6, 14.4]) for (const z of [-1.8, 1.8]) b.box('wood', x, -3.2, z, 0.3, 3.8, 0.3, { solid: false });
    // the posts and the rope
    for (const x of [-13, 16]) { b.box('darkwood', x, 0, -2.6, 0.45, 2.6, 0.45); b.cyl('rope', x, 1.9, -2.6, 0.36, 0.5, { ghost: true }); }
    b.beam('rope', [-13, 2.3, -2.6], [1.5, 0.4, -2.6], 0.09); b.beam('rope', [1.5, 0.4, -2.6], [16, 2.3, -2.6], 0.09);
    // the barge, tied up on the near side
    b.box('wood', -3.4, -2.9, 0, 6, 0.55, 4.2, { color: 0x5a4028 }); b.box('plank', -3.4, -2.35, 0, 6.2, 0.12, 4.4, { walk: true, solid: false });
    for (const z of [-2.1, 2.1]) { b.box('wood', -3.4, -2.3, z, 6, 0.12, 0.14, { solid: false }); for (let x = -6; x <= -0.8; x += 1.7) b.box('wood', x, -2.3, z, 0.12, 0.8, 0.12, { solid: false }); b.box('rope', -3.4, -1.5, z, 6, 0.08, 0.08, { ghost: true }); }
    b.cyl('wood', -1.2, -2.3, -1.6, 0.18, 1.2);
    // the ferryman's
    hut(b, { x: -20, z: -11, yaw: 0.5, w: 6, d: 4.5, color: 0x55452f, beds: 2, chimney: true });
    b.box('wood', -13.5, 0, 3.4, 0.2, 2.4, 0.2); b.box('metal', -13.5, 2.4, 3.4, 0.6, 0.55, 0.6, { color: 0x8a7434, solid: false }); b.lamp(-14.5, -3, 0xffa850, 2.6); b.lamp(17.5, 3.5, 0xffa850, 2.6);
    b.lore(-13.5, 4.2, 'By the bell', 'Ring once. He heard the bell, and ringing twice will not make his arms move any faster.');
    b.bench(-16, 5, 1.2); b.bench(19, -4, -1.4); b.spot('sit', -16, 5.6); b.barrel(-17, -6); b.crate(-16.2, -7); b.sacks(-18, -5.5);
    b.boat(-11, 12, 0.2, 0.7, undefined, -2.6); b.boat(14, -13, -0.5, 0.7, undefined, -2.6);
    for (const [x, z] of [[-17, 14], [-15, 16], [19, -12]] as const) b.beam('rope', [x, 1.6, z], [x + 3.5, 1.5, z + 1], 0.06); for (const x of [-17, -13.5]) b.box('wood', x, 0, 14.6, 0.14, 1.8, 0.14);
    for (let i = 0; i < 5; i++) b.cloth(-16.6 + i * 0.7, 0.7, 14.2 + i * 0.2, 0.5, 0.8, 0x6a7468);
    b.npc(-15, 2, { name: 'Ambrose Quill', role: 'porter', lines: ['The barge crosses when I\'ve coiled the slack, and I\'m getting to it presently.', 'Floodwater\'s topped this mooring post twice in my lifetime. Once it washed down a whole painted house door with no timber attached.', 'Merchants keep talking about building a stone bridge here, as though anyone would keep the ferryman on.', 'Haul across cargo, foot passengers, and one stubborn goat per trip.'] });
    b.spot('work', -12, 0, { job: 'fisher' });
    b.chest(17.5, -9, 2, { hidden: true }); b.lore(19, -8, 'Cut in the eastern post', 'The winter of the high floods he poled forty villagers across without taking a copper, though his wife had plenty to say about it.');
    b.grove(['willow', 'bush'], -22, 18, 7, 8, 0.9, 1.3); b.grove(['willow', 'birch', 'bush'], 24, 14, 7, 8); b.grove(['oak'], 22, -20, 6, 5); b.grove(['birch', 'bush'], -24, -24, 5, 5);
    for (const [x, z] of [[-9, 8], [-10, -10], [13, 9], [10, -12], [15, 17]] as const) b.rock(x, z, b.rng.range(0.5, 1.1), 'stone', 0x6a7468);
  },
});
