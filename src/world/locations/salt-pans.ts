import { defineLocation } from '../location';
import { hut } from '../../wilds/hut';
import { lanes } from '../../wilds/mouth';

// Shallow pans of sea water going white in the sun, and the people who rake them.
export default defineLocation({
  id: 'salt-pans',
  tagline: 'Brine pans drying white in the sun beside salt rakers with cracked palms.',
  settlement: { faction: 'salt', pop: 5, wealth: 1, races: { human: 4, ashen: 1, fenling: 1 }, yields: { fish: 2, food: 1 } },
  terrain(t) { t.flatten(0, 0, 27, 0, 8); lanes(t, 'salt-pans', ['gullhook'], 3); t.paint(0, 0, 25, 'beach', 0.3); },
  build(b) {
    for (let i = 0; i < 6; i++) {
      const x = -13 + (i % 3) * 8.6, z = 4 + Math.floor(i / 3) * 8.4;
      for (const [dx, dz, w, d] of [[0, -3.6, 7.6, 0.4], [0, 3.6, 7.6, 0.4], [-3.6, 0, 0.4, 7], [3.6, 0, 0.4, 7]] as const) b.box('sandstone', x + dx, -0.1, z + dz, w, 0.45, d, { walk: true, solid: false, color: 0x8a7458 });
      b.box('ice', x, -0.05, z, 6.9, 0.14, 6.9, { color: [0x8ab8c8, 0xc8dce0, 0xe8eeee, 0xa8c8cc, 0xf0f4f0, 0x9ac0cc][i], solid: false, ghost: true });
      if (i % 2 === 0) { b.part('cone', 'snow', x + 1.6, 0, z - 1.4, 2, 1.3, 2, { color: 0xf4f6f2 }); b.beam('wood', [x - 1, 0.1, z + 1], [x - 2.6, 1.5, z + 2], 0.09); b.box('wood', x - 0.9, 0.05, z + 1, 1.1, 0.1, 0.14, { yaw: 0.9, solid: false }); }
    }
    for (const [x, z, h] of [[16, -4, 2.6], [19, -1, 1.8], [14, -1, 1.4]] as const) b.part('cone', 'snow', x, 0, z, h * 1.8, h, h * 1.8, { color: 0xf0f2ee });
    hut(b, { x: -13, z: -13, yaw: 0.35, w: 7, d: 5, color: 0x8a8070, beds: 4, chimney: true });
    hut(b, { x: 3, z: -17, w: 6, d: 4.5, wall: 'plank', color: 0x6a7a80, roof: 'slate', beds: 2 });
    hut(b, { x: 17, z: -13, yaw: -0.5, w: 6, d: 4.5, color: 0x6a5a44, roof: 'plank', lit: false });
    b.windmill?.(23, 9, -1.2, 0.55, 0xc8c0b0);
    b.well(-3, -8); b.campfire(7, -8); b.spot('tavern', 7, -6); b.bench(7, -5.6, Math.PI); b.spot('sit', 5, -6); b.table(10, -8);
    b.stall(-21, -3, 1.3, 0x2f6478, 'food'); b.spot('market', -19.4, -3); b.cart(21, 3, 0.4, 'crates'); b.sacks(14, -9); b.sacks(12.6, -9.6); b.barrel(20, -9);
    for (const [x, z, j] of [[-13, 4, 'fisher'], [-4, 12, 'porter'], [4, 4, 'porter'], [-20, 10, 'fisher']] as const) b.spot('work', x, z, { job: j });
    b.boat(-23, 16, 1.9, 0.8);
    b.npc(9, 0, { name: 'Ketty Lowsalt', role: 'porter', lines: ['The sun evaporates the brine, and we spend twelve hours raking crystals until our heels bleed.', 'Saltmere factors buy our salt by the hundredweight and retail it by the pinch.', 'One heavy afternoon squall washes out a whole week\'s raking.', 'At dead low tide you can see giant ribs sticking through the mudflats out west, so we leave that bank alone.'] });
    b.chest(22, 15, 2, { hidden: true }); b.lore(19, 13, 'A tally stick, stuck in the bank', 'Raked three shifts for Tove while her back healed. Raked two more. Her back healed a month ago, ask her yourself.');
    b.grove(['palm', 'bush'], -24, -16, 5, 5, 0.8, 1.2); b.grove(['palm', 'bush'], 24, -20, 4, 4); b.lair(26, 22, 'crab', 2, { radius: 5 });
  },
});
