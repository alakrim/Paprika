import { defineLocation } from '../location';
import { hut } from '../../wilds/hut';
import { lanes } from '../../wilds/mouth';

// Mounds of earth that smoke for days. Somebody has to stay awake by each one.
export default defineLocation({
  id: 'charcoal-burners',
  tagline: 'Everything here smells of last week.',
  settlement: { faction: 'free', pop: 5, wealth: 1, races: { human: 3, durn: 2, ashen: 1 }, yields: { wood: 3, food: 1 } },
  terrain(t) { t.flatten(0, 0, 22, 0, 8); lanes(t, 'charcoal-burners', ['greywick', 'ysmere'], 2.6); t.paint(0, 0, 16, 'dirt', 0.5); t.paint(7, -6, 9, 'ash', 0.4); },
  build(b) {
    for (const [x, z, s] of [[8, -9, 3.4], [14, 1, 2.6], [1, -15, 2.2]] as const) {
      b.dome('earth', x, -0.2, z, s, s * 0.95, { color: 0x3a2e22 }); b.dome('char', x, s * 0.45, z, s * 0.6, s * 0.56, { solid: false });
      b.box('glow', x, s * 0.95 - 0.1, z, 0.35, 0.12, 0.35, { glow: true, color: 0xff6a20, solid: false }); b.smoke(x, s + 0.1, z); b.light(x, s + 0.6, z, 0xff6a30, 0.7, 7, { flicker: 0.4 });
      for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.4; b.box('glow', x + Math.sin(a) * s * 0.92, 0.25, z + Math.cos(a) * s * 0.92, 0.22, 0.14, 0.22, { night: true, color: 0xff5a18, solid: false }); }
    }
    // the next one, half stacked
    for (let i = 0; i < 12; i++) { const a = i * 0.52; b.beam('wood', [-13 + Math.sin(a) * 2.2, 0, -8 + Math.cos(a) * 2.2], [-13 + Math.sin(a) * 0.4, 2.6, -8 + Math.cos(a) * 0.4], 0.3, { shape: 'cyl' }); }
    for (let i = 0; i < 14; i++) b.cyl('wood', -17 + (i % 5) * 0.62 + (i >= 9 ? 0.3 : 0), (i >= 9 ? 0.5 : 0), 4 + (i >= 9 ? 0.6 : (i % 2) * 1.2), 0.28, 0.55, { color: 0x6a4a30 });
    hut(b, { x: -9, z: 11, yaw: 2.5, w: 5.5, d: 4.5, color: 0x3a2d24, roof: 'moss', roofColor: 0x4a5a2c, beds: 3, chimney: true });
    hut(b, { x: 8, z: 12, yaw: 3.7, color: 0x4a3628, beds: 2 });
    b.campfire(-1, 3); b.spot('tavern', -1, 5); b.bench(-1, 5.4, Math.PI); b.bench(-3.6, 2, 1.4); b.spot('sit', -3.6, 2.6); b.table(3, 6);
    b.cart(17, -7, 0.7, 'crates'); b.stall(4, 3, -1.9, 0x3a3a3e, 'metal'); b.spot('market', 2.6, 3); b.barrel(12, -14); b.barrel(13, -13.6); b.well(-5, -2);
    for (const [x, z, j] of [[8, -5, 'lumberjack'], [-13, -5, 'lumberjack'], [-15, 7, 'porter'], [14, 4, 'artisan']] as const) b.spot('work', x, z, { job: j });
    b.npc(5, -4, { name: 'Sooty Maud', role: 'artisan', race: 'durn', lines: ['You do not sleep on a burn. You sleep near it, angrily.', 'Too much air and it is a bonfire. Too little and it is a hill.', 'Greywick buys it, Ysmere pretends it does not.', 'I saw lights under the west wood, walking. Not ours. Ours stay put.'] });
    b.chest(1, -19, 2); b.lore(-13, -10, 'Chalk on a split log', 'Night tally. One: awake. Two: awake. Three: the owl spoke and I answered it. Four: relieved.');
    b.lamp(-4, 8, 0xffa850, 2.4);
    b.grove(['pine', 'oak'], -22, -14, 7, 10, 0.9, 1.4); b.grove(['pine', 'birch'], 22, 14, 7, 9); b.grove(['oak', 'pine'], 20, -18, 6, 7); b.grove(['oak', 'bush'], -22, 18, 6, 7);
    for (let i = 0; i < 9; i++) b.cyl('wood', 14 + (i % 3) * 3, -0.1, -20 + Math.floor(i / 3) * 2.2, 0.35, 0.5, { color: 0x8a6a44 });
  },
});
