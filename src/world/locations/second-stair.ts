import { defineLocation } from '../location';
import { shade } from '../builder';
import { TAU } from '../../core/math';

// The Second Stair. Two piers, and between them, on chains as thick as a man, a stone as big as a house that has been about to fall
// for two hundred years. Under it the students practise waiting. Above it the stair climbs through seven doorways with no doors.

const SAND = 0xb09a74, DUSK = 0x8a7458, RED = 0xa83a2a, IRON = 0x45454c, MOSS = 0x5a6a44, LIT = 0xffc070;

export default defineLocation({
  id: 'second-stair',
  tagline: 'A boulder swung on iron chains between twin sandstone piers, and seven open lintels climbing to a shrine.',
  settlement: { faction: 'free', pop: 6, races: { human: 3, gorrak: 3, durn: 2 }, wealth: 2, yields: { food: 1.1, ore: 0.4 } },

  terrain(t) {
    t.flatten(0, 0, 30, 0, 8);
    // the stair behind the yard
    t.plateau(0, -22, 9, 4.2, 3, 0.1);
    t.flattenRect(0, -14.5, 6, 9, 0, 0, 2);
    t.paint(0, 2, 12, 'flagstone', 0.15);
    t.paint(0, -22, 9, 'flagstone', 0.3);
    t.road([[-28, 18], [-16, 16], [-6, 13], [0, 10]], 3, 'path');
    t.road([[30, 14], [18, 15], [8, 13], [0, 10]], 2.6, 'path');
    t.road([[0, 10], [0, 3], [0, -9]], 3, 'flagstone', false);
  },

  build(b) {
    // ------------------------------------------------------------- the held stone
    const H = 17;
    for (const s of [-1, 1]) {
      const x = s * 12.5;
      let y = -0.8;
      for (let i = 0; i < 7; i++) { const w = 4.8 - i * 0.34, h = i === 0 ? 3 : 2.6; b.box('sandstone', x - s * i * 0.12, y, 0, w, h, w, { yaw: (i % 2) * 0.09 * s, color: shade(i % 2 ? SAND : DUSK, 1 + (i % 3) * 0.04), fixed: i < 2 }); b.box('darkstone', x - s * i * 0.12, y + h - 0.18, 0, w + 0.35, 0.28, w + 0.35, { yaw: (i % 2) * 0.09 * s, color: 0x5a5048, solid: false }); y += h; }
      b.box('wood', x - s * 2.4, H - 0.6, 0, 5.2, 0.8, 1.1, { color: 0x4a3626, solid: false });
      b.beam('wood', [x, H - 5.4, 0], [x - s * 4.2, H - 0.6, 0], 0.55, { color: 0x4a3626 });
      b.part('pyramid', 'slate', x - s * 0.8, y, 0, 4, 2.2, 4, { color: 0x3a4050, solid: false });
      for (const z of [-1, 1]) b.cloth(x - s * 0.1, 6, z * 2.35, 1.5, 6.4, RED);
      b.torch(x - s * 3, 2.6, 2.2, undefined, LIT); b.torch(x - s * 3, -2.6, 2.2, undefined, LIT);
    }
    // the stone itself: several rocks that agreed to be one
    const R = 10.4;
    b.part('rock', 'stone', 0, R - 1.6, 0, 9.4, 6.2, 7.4, { color: 0x7a746a, fixed: true, solid: false, yaw: 0.3 });
    b.part('rock', 'stone', -2.4, R - 0.4, 0.8, 5.2, 4.4, 5.6, { color: 0x6e6a62, fixed: true, solid: false, yaw: 1.9 });
    b.part('rock', 'stone', 2.6, R + 0.2, -0.6, 4.8, 4.2, 5, { color: 0x827a6c, fixed: true, solid: false, yaw: 2.7 });
    b.part('rock', 'moss', 0.3, R + 3.6, 0, 6, 1.2, 4.8, { color: MOSS, solid: false });
    // four chains, link by link
    for (const s of [-1, 1]) for (const z of [-1.9, 1.9]) {
      const a: [number, number, number] = [s * 8.4, H - 0.3, z * 0.3], e: [number, number, number] = [s * 3.2, R + 2.2, z];
      for (let k = 0; k < 11; k++) { const u = (k + 0.5) / 11; b.part('ring', 'metal', a[0] + (e[0] - a[0]) * u, a[1] + (e[1] - a[1]) * u - 0.4, a[2] + (e[2] - a[2]) * u, 0.75, 0.85, 0.24, { yaw: k % 2 ? 0 : Math.PI / 2, roll: s * 0.6, color: IRON, solid: false }); }
    }
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; b.box('cloth', Math.sin(a) * 4.2, R - 1.2 - (i % 3) * 0.6, Math.cos(a) * 3.2, 0.16, 1.4 + (i % 3) * 0.6, 0.05, { yaw: a, color: i % 2 ? RED : 0xd8c8a0, solid: false, ghost: true }); }
    b.light(0, 8.2, 0, 0xffa860, 1.3, 22, { night: true });
    // the floor under it: a ring of worn footprints
    for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; b.box('darkstone', Math.sin(a) * 6.8, -0.12, 2 + Math.cos(a) * 6.8, 1.5, 0.18, 0.5, { yaw: a, color: i % 6 ? 0x6a6258 : RED, solid: false }); }
    for (const [x, z] of [[-3.5, 4.5], [3.5, 4.5], [0, -1.5]] as const) { b.box('wood', x, 0, z, 0.3, 1.7, 0.3, { color: 0x6a4a30 }); b.box('wood', x, 1.15, z, 1.1, 0.14, 0.14, { solid: false }); b.box('rope', x, 0.7, z, 0.38, 0.6, 0.38, { solid: false }); }
    b.spot('work', 0, 5, { job: 'guard' });

    // ------------------------------------------------------------- seven doorways and no doors
    b.stairs(0, -13.6, 0, 4.6, 8, 4.2, 'sandstone', 0, DUSK);
    for (let i = 0; i < 7; i++) {
      const z = -8.6 - i * 1.55, y = Math.max(0, Math.min(4.2, ((-9.6 - z) / 8) * 4.2)), c = shade(i % 2 ? RED : 0x8a2e22, 0.85 + i * 0.05);
      for (const s of [-1, 1]) b.box('wood', s * 2.7, y - 0.3, z, 0.3, 3.6, 0.3, { color: c });
      b.box('wood', 0, y + 3.3, z, 6.6, 0.28, 0.42, { color: c, solid: false });
      b.box('wood', 0, y + 2.85, z, 5.6, 0.16, 0.24, { color: c, solid: false });
    }
    // the Lintel's house at the top, one room and a long view
    b.house({ x: 0, z: -25, yaw: 0, w: 8, d: 5.5, use: 'temple', wall: 'wood', wallColor: 0x6a4a34, roof: 'hip', roofMat: 'slate', roofColor: 0x3a4050, floors: 1 });
    for (const s of [-1, 1]) { b.brazier(s * 6, -19, 0.8, LIT); b.statue(s * 7, -24, 3, 'sandstone', 0, 'robed'); }
    b.spot('sit', 3.5, -18); b.spot('sit', -3.5, -18);
    b.lore(5.4, -20.5, 'Cut over the last doorway', 'After you.');

    // ------------------------------------------------------------- living
    b.house({ x: -20, z: -6, yaw: Math.PI / 2, w: 9, d: 6, use: 'barracks', beds: 5, wall: 'sandstone', wallColor: SAND, roofMat: 'tile', floors: 1, chimney: false });
    b.house({ x: 20, z: -6, yaw: -Math.PI / 2, w: 8, d: 6.5, use: 'tavern', beds: 4, wall: 'sandstone', wallColor: DUSK, roofMat: 'tile', roofColor: RED, floors: 1 });
    // the smith makes nothing with a point on it
    b.at(-19, 8, Math.PI / 2, () => {
      b.box('brick', -1.5, 0, -1, 1.5, 1.2, 1.3); b.box('glow', -1.5, 0.9, -0.34, 0.7, 0.3, 0.1, { glow: true, color: 0xff6a28, solid: false }); b.light(-1.3, 1.6, 0, 0xff6a28, 0.9, 8); b.box('metal', 0.4, 0, 0, 0.4, 0.8, 0.3); b.spot('work', 0.4, 0.9, { job: 'smith' });
      for (const s of [-1, 1]) b.box('wood', s * 2.3, 0, -1.8, 0.18, 2.5, 0.18);
      b.box('plank', 0, 2.5, -0.8, 5, 0.14, 2.6, { pitch: 0.12, color: 0x5a4028, solid: false });
    });
    b.well(17, 9); b.stall(9, 19, Math.PI, 0xa83a2a, 'food'); b.stall(-9, 19, Math.PI, 0xb8a070, 'cloth'); b.stall(20, 19, -Math.PI * 0.75, 0x6a5a44, 'metal');
    b.shrine(-12, 22, 'The Second Stair');
    b.crops(24, -22, 7, 6, -0.3, 'cabbage'); b.spot('work', 24, -22, { job: 'farmer' }); b.crops(-23, -22, 7, 5, 0.3, 'pumpkin'); b.spot('work', -23, -22, { job: 'farmer' });
    b.fence([[-29, 12], [-30, -16], [-20, -27]], 1.2, 'palisade'); b.fence([[29, -18], [30, 8]], 1.2, 'palisade');
    for (const x of [-30, 31]) { const z = x < 0 ? 18 : 14; for (const s of [-1, 1]) b.box('wood', x, b.g(x, z) - 0.3, z + s * 3, 0.4, 4.2, 0.4, { color: RED }); b.box('wood', x, b.g(x, z) + 3.8, z, 0.5, 0.35, 7.6, { color: RED, solid: false }); }
    b.spot('gate', -30, 18); b.spot('guard', -27, 15); b.spot('guard', -27, 20); b.lamp(-27, 13, LIT, 2.6); b.lamp(28, 17, LIT, 2.6);
    b.bench(-8, 9, 0.6); b.bench(8, 9, -0.6); b.campfire(12, 3);

    b.npc(1.5, -18, { name: 'Haldis Stonesong', role: 'priest', race: 'durn', color: 0x8a3a2a, weapon: 'none', level: 11, lines: ['Step through after me, traveler.', 'Our discipline forbids striking the first blow, which strangers mistake for an unwillingness to fight.', 'Those iron chains have held that boulder aloft for two centuries, yet the rock remains ready to fall at a word.', 'The hardest lesson here is holding steady in the heartbeat between seeing a blow start and feeling it land.', 'You will hear travelers speak of Tallow Ford. Ask me about it when you have time to hear a bitter tale.'] });
    b.npc(-7, 11, { name: 'Murkh Longload', role: 'porter', race: 'gorrak', color: 0x8a7a5a, level: 8, lines: ['Go ahead and swing if you want, or keep your fists down and call it your first lesson.', 'I hauled water buckets up those seven thresholds for a whole year before Haldis even told me I was sloshing half of it.', 'One champion climbed up here to test his strength against the hanging boulder. The boulder didn\'t budge.', 'The clerks over at the Palimpsest swear they never logged our order\'s charter. Likely they inked right over it.'] });
    b.chest(12.5, -5, 3, { hidden: true });
    b.chest(-8, -27, 2, { hidden: true }); b.rocks(-11, -28, 3.5, 6, 0.6, 2.2); b.rocks(13, -28, 5, 7, 0.6, 2.4);
    for (const [x, z] of [[-29, -26], [30, -26], [-24, 28], [26, 28]] as const) b.grove('pine', x, z, 4, 4, 0.7, 1.2);
  },
});
