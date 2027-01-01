import { defineLocation } from '../location';
import { shade } from '../builder';
import { TAU } from '../../core/math';

// Raincount. A bronze bowl the width of a house held up on three legs, and a yard of masts with grey sails that fill on days with
// no wind at all. Weather is borrowed here, weighed, written down and, in principle, given back. The stone tanks are the ledger.

const BRONZE = 0x9a7a44, VERD = 0x5a8a7a, SAIL = 0xaab4c0, SLATE = 0x4e5a6a, PALE = 0x9aa2a8, BLUE = 0x6ab0e8, WOOD = 0x54412e;

export default defineLocation({
  id: 'raincount',
  tagline: 'A bronze basin on iron stilts and six tall masts that catch rain from clear skies.',
  settlement: { faction: 'free', pop: 6, races: { human: 5, durn: 2, fenling: 1 }, wealth: 3, yields: { food: 1.3, cloth: 0.5 } },

  terrain(t) {
    t.flatten(0, 0, 32, 0, 8);
    t.hill(-2, -13, 16, 3.2, 1);
    t.flatten(-2, -13, 9, 3.2, 4);
    t.paint(-2, -13, 11, 'flagstone', 0.3);
    t.paint(0, 6, 9, 'gravel', 0.4);
    t.road([[-34, 8], [-20, 10], [-8, 8], [0, 5]], 3, 'path');
    t.road([[0, 5], [-1, -4]], 3, 'flagstone');
    t.lake(16, -10, 4.5, 1.2, -0.3, 0.06);
  },

  build(b) {
    // ------------------------------------------------------------- the bowl, which is the point
    const by = b.g(-2, -13), cx = -2, cz = -13;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU + 0.5, fx = cx + Math.sin(a) * 7.4, fz = cz + Math.cos(a) * 7.4;
      b.box('darkstone', fx, by - 0.6, fz, 2.2, 1.5, 2.2, { yaw: a, color: 0x55585e });
      b.beam('metal', [fx, by + 0.6, fz], [cx + Math.sin(a) * 4.4, by + 10, cz + Math.cos(a) * 4.4], 0.8, { color: shade(BRONZE, 0.75), shape: 'cyl' });
      b.beam('metal', [fx, by + 0.8, fz], [cx + Math.sin(a + 2.1) * 4.4, by + 8.4, cz + Math.cos(a + 2.1) * 4.4], 0.2, { color: 0x3a3a40 });
    }
    // an open bowl: rings of staves leaning outward
    for (const [ry, r, h, k, lean] of [[9.2, 3.6, 1.4, 0.82, 0.75], [10.3, 5.2, 1.6, 0.96, 0.55], [11.6, 6.3, 1.7, 1.08, 0.3]] as const) {
      const n = Math.round(r * 5);
      for (let i = 0; i < n; i++) { const a = (i / n) * TAU; b.box('metal', cx + Math.sin(a) * r, by + ry, cz + Math.cos(a) * r, (TAU * r) / n + 0.08, h, 0.28, { yaw: a, pitch: lean, color: shade(i % 7 === 3 ? VERD : BRONZE, k), solid: false }); }
    }
    b.cyl('metal', cx, by + 9, cz, 3.7, 0.4, { color: shade(BRONZE, 0.7), solid: false });
    for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU; b.box('gold', cx + Math.sin(a) * 7, by + 13.1, cz + Math.cos(a) * 7, 1.75, 0.3, 0.5, { yaw: a, color: 0xc8a860, solid: false }); }
    b.cyl('water', cx, by + 11.7, cz, 5.8, 0.25, { color: 0x2a5a80, ghost: true });
    const orb = b.sphere('glow', cx, by + 15.4, cz, 0.85, { glow: true, color: BLUE, solid: false });
    b.light(cx, by + 15.6, cz, BLUE, 1.8, 30, { part: orb, flicker: 0.08 });
    b.part('ring', 'gold', cx, by + 13.8, cz, 3.4, 3.2, 0.4, { spin: true, color: 0xc8a860, solid: false });
    // what overflows is caught again, and counted
    for (const a of [1.6, 4.2]) b.waterfall(cx + Math.sin(a) * 6.6, cz + Math.cos(a) * 6.6, a, 0.7, 12.4, by);
    b.cyl('stone', cx, by - 0.3, cz, 2.8, 0.9, { color: PALE }); b.cyl('water', cx, by + 0.45, cz, 2.3, 0.2, { ghost: true, color: 0x2a4a5c });
    b.spot('well', cx, cz + 4);

    // ------------------------------------------------------------- the masts
    const mast = (x: number, z: number, h: number, w: number, yaw: number) => {
      const y = b.g(x, z);
      b.box('stone', x, y - 0.4, z, 1.1, 1, 1.1, { color: PALE });
      b.cyl('wood', x, y, z, 0.19, h, { color: WOOD });
      for (const [v, s] of [[h - 0.3, 1], [h * 0.45, 0.82]] as const) b.beam('wood', [x - Math.cos(yaw) * (w / 2) * s, y + v, z + Math.sin(yaw) * (w / 2) * s], [x + Math.cos(yaw) * (w / 2) * s, y + v, z - Math.sin(yaw) * (w / 2) * s], 0.14, { color: WOOD });
      // sails in three bellying strips
      for (let k = 0; k < 3; k++) b.box('cloth', x + Math.sin(yaw) * (0.3 + (k === 1 ? 0.35 : 0)), y + h * 0.47 + (k * (h * 0.51 - 0.4)) / 3, z + Math.cos(yaw) * (0.3 + (k === 1 ? 0.35 : 0)), w * (0.82 + k * 0.08), (h * 0.51 - 0.4) / 3, 0.09, { yaw, pitch: (k - 1) * 0.16, color: shade(SAIL, 0.9 + k * 0.08), solid: false });
      b.box('glow', x, y + h, z, 0.25, 0.35, 0.25, { night: true, color: BLUE, ghost: true });
      for (const s of [-1, 1]) b.beam('rope', [x, y + h - 0.2, z], [x + Math.cos(yaw) * s * w * 0.7, y, z - Math.sin(yaw) * s * w * 0.7], 0.04, { ghost: true });
    };
    mast(-17, -20, 15, 5.4, 0.5); mast(-22, -7, 11, 4.4, 1.0); mast(12, -22, 14, 5, -0.4); mast(2, -28, 17, 6, 0.05); mast(-12, 2, 8, 3.4, 0.8); mast(22, 1, 9, 3.8, -0.9);

    // ------------------------------------------------------------- the ledger tanks, with a float in each
    for (let i = 0; i < 4; i++) {
      const x = 10 + i * 3.7, z = -2 - i * 0.6, f = [0.9, 0.35, 0.6, 0.15][i];
      b.part('tube', 'stone', x, -0.3, z, 2.8, 2.2, 2.8, { color: PALE });
      b.cyl('water', x, -0.2, z, 1.2, 0.3 + f * 1.4, { ghost: true, color: 0x2a5a74 });
      b.box('wood', x, f * 1.4 + 0.1, z, 0.1, 2.2, 0.1, { solid: false }); b.box('cloth', x + 0.28, f * 1.4 + 1.9, z, 0.5, 0.34, 0.04, { color: f < 0.4 ? 0x9a3a2a : 0x3a6a8a, solid: false });
    }
    b.beam('wood', [9, 2.3, -2], [22, 2.3, -4], 0.16, { color: WOOD });
    b.lore(14, 1.4, 'Chalked on a tank', 'Brackenford: eleven days of rain, drawn at thaw and due back by harvest. Chalked beneath in another hand: which harvest.');
    b.spot('work', 12, 1.5, { job: 'scribe' }); b.spot('work', 18, 1, { job: 'scribe' });

    // gauges on posts, dotted about like gravestones
    for (const [x, z] of [[-8, -3], [6, -6], [-14, -12], [9, -15], [-6, 13]] as const) { b.box('wood', x, b.g(x, z) - 0.2, z, 0.14, 1.3, 0.14); b.part('taper', 'glass', x, b.g(x, z) + 1.1, z, 0.45, 0.6, 0.45, { color: 0x8ac0d8, roll: Math.PI, solid: false }); }

    // ------------------------------------------------------------- the counting house, and beds
    b.house({ x: 12, z: 14, yaw: Math.PI, w: 9, d: 7, use: 'hall', wall: 'stone', wallColor: PALE, roofMat: 'slate', roofColor: SLATE, floors: 1, sign: BRONZE });
    b.house({ x: -15, z: 18, yaw: Math.PI * 0.82, w: 8, d: 6.5, use: 'tavern', beds: 5, wall: 'plank', roofMat: 'slate', roofColor: SLATE, chimney: true });
    b.house({ x: -24, z: -1, yaw: Math.PI / 2, w: 5.5, d: 5, use: 'home', beds: 2, wall: 'plaster', roofMat: 'tile', roofColor: 0x5a6a78, chimney: false });
    // the cooper, who mends buckets and regards everything else as theory
    b.at(21, -18, -0.8, () => {
      b.box('brick', 0, 0, -1.2, 1.4, 1, 1.2); b.box('glow', 0, 0.7, -0.55, 0.6, 0.3, 0.1, { glow: true, color: 0xff6a28, solid: false }); b.light(0, 1.6, 0, 0xff7a30, 0.8, 8); b.box('metal', 1.4, 0, 0, 0.5, 0.7, 0.35); b.spot('work', 1.4, 0.9, { job: 'smith' });
      for (let i = 0; i < 5; i++) b.barrel(-2.2 - (i % 2) * 0.8, -1.4 + i * 0.7);
    });
    b.stall(1, 16, Math.PI, 0x3a6a8a, 'food'); b.stall(-5, 18, Math.PI, 0x6a7080, 'cloth'); b.stall(3, 24, Math.PI, 0x8a6a3a, 'metal');
    b.shrine(-24, 14, 'Raincount');
    b.crops(-20, -28, 9, 5, 0.3, 'cabbage'); b.spot('work', -20, -28, { job: 'farmer' }); b.crops(25, 12, 6, 6, -0.3, 'pumpkin'); b.spot('work', 25, 12, { job: 'farmer' });
    b.fence([[-33, 3], [-31, -16], [-22, -27]], 1.1, 'rail'); b.fence([[-32, 14], [-22, 26], [-8, 29]], 1.1, 'rail'); b.fence([[31, -9], [30, 12], [22, 24], [9, 28]], 1.1, 'rail');
    b.spot('gate', -33, 8); b.spot('guard', -29, 6); b.spot('guard', -29, 11); b.lamp(-31, 5.6, BLUE, 2.8); b.lamp(-31, 11.2, BLUE, 2.8);
    b.bench(-4, 9, 0.3); b.bench(6, 9, -0.3); b.campfire(0, 11); b.spot('pray', cx - 3, cz + 7);

    b.npc(3, 2, { name: 'Ambrel Toss', role: 'merchant', race: 'durn', color: 0x3a5a70, weapon: 'staff', level: 9, lines: ['Every drop falling in this yard was weighed and billed to an account, which is how we keep the masts turning.', 'Nobody can conjure weather out of nothing. We draw clouds from wet valleys and enter the debt on tallies.', 'A debt only matters while the lender has breath to collect it, though my clerks still audit every tank at noon.', 'The orchard folk claim we parched their apple trees three summers back. Our ledgers call it a seasonal loan, not a theft.'] });
    b.npc(-9, 9, { name: 'Nettle Sump', role: 'porter', race: 'fenling', color: 0x6a8a6a, lines: ['I check the tank gauges every morning, and the floats have been sitting near the mud since spring.', 'Put your ear to a full canvas sail and you\'ll hear the borrowed rain muttering to go home.', 'Keep clear of the bronze basin on the sixth day of the tally, when the sluice gates dump the surplus.', 'Some farmer two valleys east is squinting at a dry sky while his clouds drip into our barrels.'] });
    b.chest(-4, -21, 3, { hidden: true });
    b.lore(-0.5, -20, 'Scratched into one leg of the bowl', 'The first Comptroller borrowed one afternoon of drizzle for a window box, and paid it back with a fair shower. No clerk since has balanced a barrel.');
    b.chest(29, -22, 2, { hidden: true }); b.rocks(28, -22, 4, 6, 0.6, 2);
    for (const [x, z] of [[-31, -24], [30, 22], [-4, 32]] as const) b.grove('birch', x, z, 4, 4, 0.7, 1.1);
    b.tree('willow', 22, -12, 1.1);
  },
});
