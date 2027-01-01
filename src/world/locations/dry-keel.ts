import { defineLocation } from '../location';

// A ship, a long way from any water that would have her.
export default defineLocation({
  id: 'dry-keel',
  tagline: 'An ocean hull settled upright in meadow grass, its anchor bitten deep into dry loam.',
  terrain(t) { t.flatten(0, 0, 24, 0, 8); t.hill(-4, 2, 12, -1.2); t.paint(0, 0, 15, 'drygrass', 0.4); t.paint(-4, 3, 8, 'sand', 0.6); },
  build(b) {
    b.ship(0, 0, Math.PI / 2 - 0.25, 0x8a8478, 0.6, 1.55);
    // the ribs where she opened on the way down
    for (let i = 0; i < 6; i++) { const x = -16 + i * 2.1; b.beam('darkwood', [x, -0.5, 9], [x - 0.4, 3.4 - Math.abs(i - 2.5) * 0.5, 7.4], 0.3); b.beam('darkwood', [x, -0.5, 9], [x + 0.2, 1.6, 11.4], 0.3); }
    // the anchor, out on its chain, dug in as if it had held
    b.box('rust', 17, -0.3, 11, 0.4, 3, 0.4, { roll: 0.5 }); b.box('rust', 16.3, 1.9, 11, 2.2, 0.3, 0.3, { roll: 0.5, solid: false }); b.beam('rust', [16.2, 0.2, 10], [18.6, 0.9, 12.4], 0.4);
    for (let i = 0; i < 9; i++) b.part('ring', 'rust', 15.4 - i * 0.9, 0.05 + i * 0.28, 10 - i * 0.85, 0.7, 0.14, 0.7, { solid: false, pitch: i % 2 ? 1.2 : 0 });
    b.cloth(-9, 3.2, 8.6, 4, 2.4, 0xa89c84, { yaw: 0.2 });
    b.campfire(9, 13); b.tent(13, 16, -2.3, 0x5a5a44); b.sacks(7, 16); b.spot('sit', 9, 14.6);
    b.npc(10, 12, { name: 'Purser Hollis', role: 'scribe', lines: ['I am auditing the manifest. Forty one years of cargo entries, counting the winter my father started the ledger.', 'The captain\'s final entry breaks off halfway through a word, and the word itself looks longer than any port name on our charts.', 'Our hold carried church bells by the manifest, though every timber stands empty now. Rumor places a matching bell lying on its side to the south.', 'There is no navigable water within two days\' march of this ridge. I have walked both valleys to verify the survey.'] });
    b.chest(-2, -1, 3, { hidden: true }); b.chest(6, -9, 2); b.crate(5, -8); b.crate(6.4, -7.4); b.barrel(3, -10); b.barrel(-12, -7); b.crate(-10, -9, 1.1);
    b.lore(-6, -7.5, 'A page from the log', 'Sounded at dawn, no bottom found. Sounded at noon, no bottom found. Sounded at dusk, lead struck meadow grass, yet the master ordered another cast.');
    b.lore(12, 8, 'Cut into the anchor', 'If found upon dry land, leave the flukes buried.');
    b.lamp(5, 10, 0x88c8ff, 2.6); b.light(-4, 4, 0, 0x88c8ff, 0.8, 12, { night: true, flicker: 0.1 });
    b.grove('dead', -20, -12, 6, 5, 0.7, 1.1); b.grove('bush', 18, -12, 7, 8, 0.5, 1); b.grove(['bush', 'birch'], -18, 16, 6, 7); b.rocks(12, -16, 5, 6, 0.5, 1.4);
    b.lair(-24, -20, 'boar', 2, { radius: 5 });
  },
});
