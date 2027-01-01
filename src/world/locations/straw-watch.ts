import { defineLocation } from '../location';

// Forty scarecrows over a field nobody sows, all facing the same way.
export default defineLocation({
  id: 'straw-watch',
  tagline: 'Two dozen straw scarecrows planted across an unsown field, every face turned south.',
  terrain(t) { t.flatten(0, 0, 18, 0, 8); t.paint(0, 0, 17, 'drygrass', 0.3); },
  build(b) {
    for (let i = 0; i < 24; i++) {
      const x = -13 + (i % 6) * 5.2 + ((i * 7) % 5) * 0.3 - 0.6, z = -10 + Math.floor(i / 6) * 5.4 + ((i * 11) % 5) * 0.3, y = b.g(x, z);
      if (i === 15) continue;
      const tilt = ((i % 5) - 2) * 0.07;
      b.box('wood', x, y - 0.2, z, 0.18, 2.5, 0.18, { solid: false }); b.box('wood', x, y + 1.75, z, 2.1, 0.14, 0.14, { solid: false, roll: tilt });
      b.box('cloth', x, y + 1.05, z, 0.85, 1.15, 0.4, { color: [0xb06a44, 0x9a9a6a, 0x6a8aaa, 0xb04a3a, 0x9a80b0][i % 5], solid: false }); for (const q of [-0.85, 0.85]) b.box('cloth', x + q, y + 1.55, z, 0.4, 0.45, 0.14, { color: 0xc8b898, solid: false, roll: tilt });
      b.sphere('thatch', x, y + 2.5, z, 0.34, { solid: false, color: 0xe8c870 }); b.part('cone', 'thatch', x, y + 2.7, z, 1.15, 0.5, 1.15, { solid: false, color: i % 3 === 1 ? 0x4a3a28 : 0xa88848 });
      b.box('void', x, y + 2.5, z + 0.32, 0.28, 0.08, 0.04, { solid: false });
    }
    b.box('wood', 2.6, -0.1, 6, 0.3, 0.35, 0.3); b.lore(2.6, 6.8, 'A bare stump where one is missing', 'Broken stalks and straw boot tracks leading south across the boundary ditch.');
    b.lore(-15, 12, 'A notebook under a stone', 'Turned every scarecrow to face north at dusk. By sunrise they all faced south again, and one had taken my felt hat.');
    b.chest(14.5, -13, 3, { hidden: true }); b.tree('dead', -18, -12, 1.4); b.fence([[-18, -14], [-19, 6], [-10, 16]], 0.9); b.grove('bush', 18, 12, 5, 6, 0.5, 0.9); b.rocks(16, 16, 4, 4, 0.4, 1);
  },
});
