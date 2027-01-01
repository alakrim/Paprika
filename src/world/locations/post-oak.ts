import { defineLocation } from '../location';
import { lanes } from '../../wilds/mouth';

// Travellers nail letters to it for whoever is going the right way.
export default defineLocation({
  id: 'post-oak',
  tagline: 'An ancient roadside oak pinned thick with letters waiting for travelers bound the right way.',
  terrain(t) { t.flatten(0, 0, 14, 0, 6); lanes(t, 'post-oak', ['toll-bridge', 'merrowby'], 2.6, [0, 4]); t.paint(0, 2, 7, 'dirt', 0.5); },
  build(b) {
    b.cyl('bark', 0, -0.5, -2, 1.35, 7.5, { color: 0x4a3222 });
    for (let i = 0; i < 7; i++) { const a = i * 0.9, h = 4.4 + (i % 3) * 1.1; b.beam('bark', [0, h, -2], [Math.sin(a) * 4.6, h + 2.4, -2 + Math.cos(a) * 4.6], 0.5, { shape: 'taper' }); b.part('sphere', 'leaf', Math.sin(a) * 4.6, h + 1.4, -2 + Math.cos(a) * 4.6, 4.6, 3, 4.6, { solid: false, ghost: true, color: i % 2 ? 0x4a6a30 : 0x5a7a34 }); }
    b.part('sphere', 'leaf', 0, 8.4, -2, 7.5, 4.6, 7.5, { solid: false, color: 0x44602c });
    for (let i = 0; i < 26; i++) { const a = -1.4 + (i % 9) * 0.34, h = 0.8 + (i % 5) * 0.42 + (i % 2) * 0.2; b.box('paper', Math.sin(a) * 1.38, h, -2 + Math.cos(a) * 1.38, 0.3, 0.36, 0.04, { yaw: a, roll: ((i * 7) % 5 - 2) * 0.12, solid: false, color: [0xe8dcc0, 0xc8b898, 0xd8c8a0][i % 3] }); b.box('metal', Math.sin(a) * 1.42, h + 0.3, -2 + Math.cos(a) * 1.42, 0.05, 0.05, 0.05, { solid: false }); }
    b.lore(0, 0.2, 'Pinned at eye height', 'Whoever rides past Ysmere, tell Aud the brown goat is hers if she still wants it. I am asking one final time before market day.');
    b.lore(1.6, -0.6, 'Old, gone brown', 'I waited under these boughs until dusk failed. Whoever knows my hand will understand why I could not wait past dark.');
    b.bench(-4, 1, 1.1); b.bench(4, 1, -1.1); b.spot('sit', -4, 1.8); b.spot('sit', 4, 1.8); b.campfire(5, 7); b.box('wood', -5, 0, 7, 0.6, 1, 0.5); b.box('metal', -5, 1, 7, 0.7, 0.1, 0.6, { solid: false }); b.lamp(2.6, 3, 0xffb060, 2.4);
    b.chest(0, -4, 2, { hidden: true }); b.lore(-2.8, -4.6, 'In the hollow at the back', 'Forty undelivered letters, tied in hemp twine and kept dry under oilskin.');
    b.grove(['birch', 'bush'], -13, -8, 5, 5); b.grove(['birch', 'bush'], 13, 10, 5, 5); b.rocks(10, -9, 3, 4, 0.4, 1);
  },
});
