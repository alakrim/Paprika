import { defineLocation } from '../location';
import { hut } from '../../wilds/hut';
import { lanes } from '../../wilds/mouth';

// Skeps in rows up a slope. The bees are told who has died, or they leave.
export default defineLocation({
  id: 'bee-slope',
  tagline: 'Straw skeps tiered up a flower slope where every death in the valley is spoken aloud.',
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
    b.npc(3, 6, { name: 'Mother Ansa', role: 'alchemist', lines: ['Speak your news clearly beside the top row, and name the dead plainly. The hives will not accept a rumor passed through another mouth.', 'That black ribbon marks a colony in mourning. I drape the straw whenever a keeper dies so the swarm does not scatter.', 'In a warm summer they give enough comb for forty jars of mead. In a cold season their humming carries down to the road.', 'The charcoal burners buy our spare wax in bulk, though they never mention what seals they are pouring.'] });
    b.npc(-4, 7, { name: 'Little Corm', role: 'farmer', race: 'fenling', lines: ['I\'ve been stung on the ear, the knuckles, and both ankles, and I\'m still out here lifting skeps.', 'Ansa spends half the morning talking to the third row. Those old queens pay more mind than the rest.', 'If you ever tip a hive by mistake, sprint straight uphill. Bees don\'t like climbing after a runner.'] });
    b.lore(8.6, -12.4, 'On a board by the top row', 'Reported to the hives this season: two weddings at Brackenford, one child born, the winter price of salt, and news of the Crown, though no king sits.');
    b.chest(12.5, -15, 2, { hidden: true }); b.lore(-13, -12, 'Under a flat stone', 'For whoever tends the slope after me: always give the weather first before you speak of kin.');
    b.lamp(1, 13, 0xffb060, 2.2); b.campfire(-2, 13);
    b.grove(['maple', 'bush'], 16, -10, 7, 9, 0.8, 1.2); b.grove(['oak', 'bush'], -18, -10, 7, 8); b.grove(['birch', 'maple'], 4, -22, 8, 9); b.tree('maple', 13, 16, 1.4);
  },
});
