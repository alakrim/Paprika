import { defineLocation } from '../location';
import { lanes } from '../../wilds/mouth';

// Where the Redgallow road leaves the orchard road. The town hangs its warnings here, out of its own sight.
export default defineLocation({
  id: 'gibbet-cross',
  tagline: 'A timber gibbet raised at the crossroads where Redgallow posts its warnings beyond the town wall.',
  terrain(t) { t.flatten(0, 0, 14, 0, 6); t.hill(0, -3, 8, 1.4); lanes(t, 'gibbet-cross', ['bone-orchard', 'redgallow'], 3); t.paint(0, -2, 8, 'dirt', 0.4); },
  build(b) {
    const y = b.g(0, -4);
    b.cyl('darkstone', 0, y - 0.5, -4, 2.2, 0.9, { walk: true });
    b.box('darkwood', 0, y, -4, 0.55, 7.2, 0.55); b.box('darkwood', 0, y + 6.6, -4, 6.4, 0.35, 0.35, { solid: false });
    b.beam('darkwood', [0, y + 5, -4], [1.8, y + 6.6, -4], 0.22); b.beam('darkwood', [0, y + 5, -4], [-1.8, y + 6.6, -4], 0.22);
    for (const [x, len] of [[-2.8, 1.1], [2.8, 1.8]] as const) { b.beam('rope', [x, y + 6.6, -4], [x, y + 6.6 - len, -4], 0.07); b.cage(x, -4, 1.1, 1.9, y + 6.6 - len - 1.9); }
    b.box('bone', 2.8, y + 3, -4, 0.34, 0.4, 0.3, { solid: false }); b.box('cloth', 2.8, y + 2.95, -4, 0.55, 0.5, 0.35, { color: 0x4a3a30, solid: false });
    // the finger post
    b.box('wood', 6, 0, 3, 0.25, 3, 0.25); for (const [h, yaw] of [[2.7, 0.5], [2.25, -1.6], [1.8, 2.4]] as const) b.box('plank', 6 + Math.sin(yaw) * 0.6, h, 3 + Math.cos(yaw) * 0.6, 0.16, 0.34, 1.5, { yaw, solid: false, color: 0xc8b898 });
    b.lore(6.4, 3.8, 'The finger post', 'Bone Orchard carved beside a small skull on the north board, Redgallow beside a broad skull pointing west, and a third weathered board pointing straight at the turf without lettering.');
    b.lore(1.4, -1.8, 'Nailed to the upright', 'By town decree, anyone cutting down a prisoner hung here shall take his place inside the iron cage as soon as the rope clears.');
    for (let i = 0; i < 5; i++) b.grave(-8 - (i % 2) * 1.5, -10 + i * 2.6, 1.4 + 0.1 * i);
    b.chest(-12.5, -6, 2, { hidden: true }); b.lore(-10, -11, 'On the smallest grave', 'He was hanged for taking a loaf from the baker\'s sill, so I have left fresh crust beside the mound before the crows scatter it.');
    b.brazier(-4, 2, 0.8, 0xff7a30); b.bench(8, -7, -0.8); b.rocks(10, -10, 3, 5, 0.5, 1.3); b.tree('dead', -11, 7, 1.4); b.tree('dead', 10, 9, 1); b.tree('dead', -3, -14, 1.2); b.grove('bush', 12, -2, 5, 4, 0.5, 0.9);
    b.lair(12, -14, 'skeleton', 2, { radius: 4 });
  },
});
