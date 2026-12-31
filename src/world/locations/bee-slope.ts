import { defineLocation } from '../location';
import { hut } from '../../wilds/hut';
import { lanes } from '../../wilds/mouth';

// Skeps in rows up a slope. The bees are told who has died, or they leave.
export default defineLocation({
  id: 'bee-slope',
  tagline: 'Speak up. They are told everything.',
  terrain(t) { t.flatten(0, 4, 14, 0, 8); t.sculpt(0, -8, 18, (_x, z, old, d) => old + Math.max(0, Math.min(1, -z / 14)) * 4 * Math.max(0, 1 - d / 18)); lanes(t, 'bee-slope', ['merrowby'], 2.4, [0, 8]); t.paint(0, -6, 17, 'flowers', 0.5); t.paint(0, 8, 6, 'dirt', 0.4); },
  build(b) {
    for (let row = 0; row < 3; row++) for (let i = 0; i < 6 - (row === 2 ? 2 : 0); i++) {
      const x = -10 + i * 3.8 + row * 1.6, z = -3 - row * 4.6, y = b.g(x, z);
      b.box('plank', x, y - 0.1, z, 1.5, 0.55, 1.2); b.dome('thatch', x, y + 0.45, z, 0.62, 0.95, { color: (i + row) % 5 === 3 ? 0x4a4038 : 0xc8a860 }); b.box('void', x, y + 0.55, z + 0.56, 0.2, 0.12, 0.1, { solid: false });
      if ((i + row) % 5 === 3) b.cloth(x, y + 1.05, z + 0.62, 0.7, 0.45, 0x26242a);
    }
    for (let i = 0; i < 40; i++) { const x = b.rng.range(-12, 12), z = b.rng.range(-15, 0); b.sphere('glow', x, b.g(x, z) + b.rng.range(0.6, 2), z, 0.045, { glow: true, color: 0xffc040, solid: false, ghost: true }); }
    hut(b, { x: -9, z: 10, yaw: 2.6, w: 6, d: 5, wall: 'plaster', color: 0xd8c890, beds: 2, chimney: true });
    b.table(5, 9); b.bench(5, 10.6, Math.PI); b.bench(5, 7.4); for (let i = 0; i < 5; i++) b.part('taper', 'glass', 4 + i * 0.5, 0.82, 9 + (i % 2) * 0.3, 0.22, 0.34, 0.22, { color: 0xe0a030, night: true, solid: false });
    b.barrel(9, 6); b.stall(11, 10, -2.4, 0xc8a050, 'potion'); b.fence([[-16, 2], [-15, 16], [2, 17]], 0.9);
    b.npc(3, 6, { name: 'Mother Ansa', role: 'alchemist', lines: ['Tell them. Out loud, by name. They will not take it from me secondhand.', 'The black cloth is for a hive that lost somebody. They choose. I did not know him.', 'A good year they make mead. A bad year they make a noise.', 'The charcoal people buy wax and will not say what for.'] });
    b.npc(-4, 7, { name: 'Little Corm', role: 'farmer', race: 'fenling', lines: ['I have been stung in every colour.', 'She talks to the third row more. The third row knows.', 'If you knock a skep over, run uphill. They do not expect it.'] });
    b.lore(8.6, -12.4, 'On a board by the top row', 'Told this year: two weddings, one birth, the price of salt, and the King, though there is not one.');
    b.chest(12.5, -15, 2, { hidden: true }); b.lore(-13, -12, 'Under a flat stone', 'For whoever keeps them after. They like to hear the weather first.');
    b.lamp(1, 13, 0xffb060, 2.2); b.campfire(-2, 13);
    b.grove(['maple', 'bush'], 16, -10, 7, 9, 0.8, 1.2); b.grove(['oak', 'bush'], -18, -10, 7, 8); b.grove(['birch', 'maple'], 4, -22, 8, 9); b.tree('maple', 13, 16, 1.4);
  },
});
