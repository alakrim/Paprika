import { defineLocation } from '../location';
import { hut } from '../../wilds/hut';

// A shepherd's hut above the last tree, kept stocked by whoever last used it.
export default defineLocation({
  id: 'winter-hut',
  tagline: 'Take what keeps you alive through the night, and leave dry split wood by the hearth.',
  terrain(t) { t.flatten(0, 0, 13, 0, 5); t.paint(0, 2, 5, 'gravel', 0.4); },
  build(b) {
    hut(b, { x: 0, z: -3, w: 5.5, d: 4.5, h: 2.4, wall: 'darkstone', color: 0x55565e, roof: 'slate', roofColor: 0x9aa8b8, beds: 2, chimney: true });
    b.light(0, 1.6, -3, 0xffa050, 0.9, 9, { night: true, flicker: 0.3 });
    for (let i = 0; i < 12; i++) b.cyl('wood', 3.6 + (i % 4) * 0.45, Math.floor(i / 4) * 0.42, -3, 0.2, 0.42, { color: 0x6a4a30, solid: i < 4 });
    b.box('plank', 4.3, 1.4, -3, 2.2, 0.1, 1, { solid: false });
    b.fence([[-10, -2], [-10, 8], [-2, 9]], 1, 'rail'); b.box('wood', -6, 0, 3, 3, 0.4, 0.8);
    b.box('wood', 5, 0, 4, 0.22, 4.4, 0.22); b.cloth(5.5, 3.4, 4, 0.9, 0.7, 0x8a2f2a); b.lamp(2.4, 1.2, 0xffa850, 2);
    b.lore(1.4, 0, 'Chalked inside the door', 'I took half a sack of oats and split two bundles of birch for the next traveler. The latch sticks in frost, so wedge a stone beneath the sill.');
    b.lore(-6, 4, 'Cut in the trough', 'Forty head of sheep came up the ridge in May and only thirty walked back down into the valley. The rest strayed into the scree and never answered the bell.');
    b.chest(-1.4, -4.6, 2, { y: 0.1 }); b.chest(-9, -9, 3, { hidden: true }); b.rock(-8, -8, 2.2); b.rock(-11, -6, 1.6); b.rocks(9, -8, 4, 6, 0.6, 1.8); b.rocks(10, 7, 3, 4, 0.4, 1);
    b.grave(-4, -10, 0.2); b.grove('pine', 12, 4, 4, 4, 0.5, 0.8); b.grove('pine', -13, 8, 4, 3, 0.4, 0.7);
    b.spot('sit', 1.4, 1.6); b.bench(1.4, 1.2, 0);
  },
});
