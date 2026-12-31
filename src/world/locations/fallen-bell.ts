import { defineLocation } from '../location';
import { lanes } from '../../wilds/mouth';
import { shade } from '../builder';

// A bell as big as a house, lying on its side in a field. It came from somewhere with a very tall tower, and there is no such tower.
export default defineLocation({
  id: 'fallen-bell',
  tagline: 'The wind goes into it and thinks for a while.',
  terrain(t) { t.flatten(0, 0, 28, 0, 8); t.hill(2, 0, 10, -1.6); lanes(t, 'fallen-bell', ['hollowmere'], 2.6, [-6, 8]); t.paint(2, 0, 10, 'dirt', 0.5); },
  build(b) {
    const BR = 0x8a6a34, GR = 0x4a7a68;
    // the bell, mouth to the south-east, built of rings along its own length
    b.at(0, -2, 0.7, () => {
      const rings: [number, number][] = [[-10, 1.6], [-8.6, 3.2], [-7, 4], [-5, 4.4], [-3, 4.7], [-1, 4.9], [1, 5.2], [3, 5.7], [5, 6.4], [6.7, 7.3]];
      for (const [z, R] of rings) { const n = Math.max(10, Math.round(R * 3.6)); for (let i = 0; i < n; i++) { const a = (i / n) * 6.283, x = Math.sin(a) * R, y = R * 0.78 + Math.cos(a) * R - 1; if (y < -1.4) continue; b.box('rust', x, y - 0.6, z, (R * 6.4) / n + 0.25, 1.2, z > 6 ? 1.2 : 2.2, { roll: -a, color: shade((i * 7 + Math.round(z)) % 5 < 2 ? GR : BR, 0.85 + ((i * 13) % 7) * 0.05), solid: y < 2.4 && Math.abs(x) > 2.6 }); } }
      b.part('dome', 'rust', 0, 0.2, -10.4, 3.4, 2.2, 2.4, { color: BR, solid: false });
      b.box('rust', -1.2, 0.2, -11.4, 0.6, 3.2, 0.6, { color: GR }); b.box('rust', 1.2, 0.2, -11.4, 0.6, 3.2, 0.6, { color: GR });
      // the clapper, where it rolled
      b.cyl('metal', 1.6, -0.2, 6, 0.35, 0.4); b.beam('metal', [1.6, 0, 6], [3.4, 0.9, 10.6], 0.5); b.sphere('metal', 3.6, 1.1, 11.2, 1.2);
    });
    b.light(1, 2, -1, 0x78e8c0, 0.7, 12, { flicker: 0.04 });
    b.box('wood', -10, 0, 9, 0.2, 2, 0.2); b.box('plank', -10, 1.6, 9, 1.8, 0.8, 0.1, { color: 0xc8b898, solid: false });
    b.lore(-9.6, 9.8, 'A board put up by somebody hopeful', 'QUOTES INVITED FOR REMOVAL. Below, in several hands: forty oxen. No. Sixty oxen and a hill. No. Leave it, it is company.');
    b.lore(-1, 0, 'Lettering round the lip', 'I WAS CAST FOR THE TOWER AT. The rest of the line is underneath, in the mud.');
    b.chest(-2.4, -4.6, 3, { hidden: true }); b.lore(-3.4, -5.4, 'Scratched inside, where the echo is', 'Do not shout in here. It keeps them and gives them back on still nights.');
    b.tent(14, 12, -2.4, 0x6a5a78); b.campfire(11, 9); b.spot('sit', 11, 10.8); b.bench(11, 10.8, Math.PI); b.sacks(16, 9);
    b.npc(10, 8, { name: 'Tancred Ume', role: 'scribe', race: 'sylfen', lines: ['I am listening for it. It has not been struck in my time, and my time is long.', 'A bell this size wants a tower of four hundred feet. Show me the hole where that stood.', 'On still nights it says a word. I have most of the word.', 'A man with a grounded ship says his cargo was bells. Plural. I try not to think about it.'] });
    b.grove(['oak', 'bush'], -22, -16, 7, 8); b.grove(['birch', 'bush'], 22, -16, 7, 7); b.grove('bush', -20, 18, 7, 8, 0.5, 1); b.tree('willow', 24, 16, 1.3);
    b.lair(-24, 8, 'deer', 3, { radius: 6 });
  },
});
