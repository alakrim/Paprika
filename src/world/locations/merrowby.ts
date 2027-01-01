import { defineLocation } from '../location';
import { Builder, shade, Pt } from '../builder';
import { TAU } from '../../core/math';

// Merrowby: golden wheat on every side, apple orchards in rows, one great windmill on a knoll, a harvest table that
// is always laid. In the west field stands the scarecrow. It was not there when anyone's grandmother was young.

const APPLE = 0xc83a28, HAY = 0xd8b048, BLOSSOM = 0xe8c8c0;

export default defineLocation({
  id: 'merrowby',
  tagline: 'Apple orchards, a working windmill, and a scarecrow that nobody remembers building.',
  settlement: { faction: 'crown', pop: 14, races: { human: 9, fenling: 1 }, wealth: 3, yields: { food: 5, cloth: 1, herbs: 1 } },

  terrain(t) {
    t.hill(15, -28, 17, 6);
    t.flatten(15, -28, 6, 6, 8);
    // the four fields
    const field = (x: number, z: number, w: number, d: number, yaw: number) => t.paintRect(x, z, w, d, 'wheat', yaw);
    field(-30, 0, 22, 34, 0.12);
    field(-20, -32, 30, 18, -0.2);
    field(33, -4, 20, 26, -0.1);
    field(18, 33, 24, 16, 0.25);
    t.paint(27, -30, 8, 'wheat', 0.2);
    t.paint(-21, 30, 17, 'meadow', 0.2);
    t.paint(1, 0, 11, 'dirt', 0.35);
    t.road([[49, -5], [34, 6], [20, 10], [8, 5], [0, 0], [-6, -8], [-14, -15], [-28, -19], [-42, -27]], 4, 'path');
    t.road([[0, 0], [2, 14], [-4, 28], [-9, 48]], 3.6, 'path');
    t.road([[8, 5], [10, -10], [15, -22]], 2.6, 'path');
    t.road([[-6, -8], [-18, -3], [-31, 2]], 1.6, 'dirt', false);
    t.lake(38, 27, 6, 1.4, -0.4, 0.25);
    t.paint(15, -28, 6, 'path', 0.2);
  },

  build(b) {
    const npc = b.npc.bind(b);

    // ================================================================ Old Margery, the great windmill (landmark)
    b.windmill(15, -30, -0.25, 1.75, 0xe0d4bc);
    b.at(15, -30, -0.25, () => {
      b.part('tube', 'stone', 0, -0.5, 0, 12.6, 1.5, 12.6, {});
      b.part('tube', 'wood', 0, 7.6, 0, 9, 0.5, 9, { solid: false });
      b.cloth(0, 6, 5.0, 1.6, 4, 0x8a2f2a);
      b.box('glow', -2.4, 7, 4.0, 0.9, 1.1, 0.2, { night: true, color: 0xffb860, ghost: true });
      b.box('glow', 1.6, 12, 3.2, 0.7, 0.9, 0.2, { night: true, color: 0xffb860, ghost: true });
      b.box('gold', 0, 20.4, 0, 0.15, 2, 0.15, { solid: false }); b.box('gold', 0.55, 21.8, 0, 1.3, 0.55, 0.06, { solid: false });
    });
    b.light(15, 4, -23, 0xffb860, 1.2, 15, { night: true });
    b.sacks(19, -22); b.sacks(10, -23.5); b.cart(21, -26, 0.7, 'hay');

    // ================================================================ the green: harvest table and the Mother Apple
    b.tree('maple', 1, -1.5, 1.7);
    const y0 = 0;
    for (const z of [4.2]) {
      b.at(0.6, z, 0.08, () => {
        b.box('plank', 0, 0.78, 0, 11, 0.12, 1.5, { solid: false, color: 0x9a7448 });
        for (let x = -4.8; x <= 5; x += 3.2) b.box('wood', x, 0, 0, 0.25, 0.8, 1.1);
        b.box('cloth', 0, 0.9, 0, 10.6, 0.03, 0.7, { color: 0xe8e0c8, ghost: true });
        for (let i = 0; i < 17; i++) {
          const x = -5 + i * 0.62;
          if (i % 4 === 0) { b.sphere('flesh', x, 1.05, 0, 0.24, { color: 0xc08850, solid: false }); }
          else if (i % 4 === 2) { b.cyl('glass', x, 0.92, 0.15, 0.14, 0.38, { color: 0xd89a30, solid: false }); }
          else for (let k = 0; k < 3; k++) b.sphere('leaf', x + (k - 1) * 0.14, 1.0 + (k === 1 ? 0.14 : 0), -0.1, 0.11, { color: k === 2 ? 0xc8a030 : APPLE, solid: false });
          b.cyl('bone', x, 0.92, i % 2 ? 0.55 : -0.55, 0.2, 0.04, { ghost: true, color: 0xe0d8c0 });
        }
        for (const s of [-1, 1]) for (let x = -4.4; x <= 4.6; x += 2.2) { b.box('plank', x, 0.4, s * 1.35, 1.9, 0.09, 0.45, { solid: false }); b.box('wood', x, 0, s * 1.35, 0.2, 0.42, 0.3, { solid: false }); b.spot('sit', x, s * 1.35, {}); }
        // one chair at the head, set apart, never used
        b.box('darkwood', 6.6, 0, 0, 0.8, 0.5, 0.8); b.box('darkwood', 7.0, 0.5, 0, 0.14, 1.4, 0.8);
      });
    }
    void y0;
    b.lore(8.4, 4.8, 'Card on the empty seat', 'Please leave this seat unclaimed for the autumn tally, by order of the Harvest Committee.');
    // lantern strings over the table
    for (const [x, z] of [[-7, 1.5], [-6, 8], [8.5, 0.5], [8, 9]] as const) b.box('wood', x, 0, z, 0.18, 4, 0.18);
    const string = (a: Pt, c: Pt) => { for (let i = 1; i < 7; i++) { const u = i / 7, x = a[0] + (c[0] - a[0]) * u, z = a[1] + (c[1] - a[1]) * u, y = 4 - Math.sin(u * Math.PI) * 0.8; b.sphere('glow', x, y, z, 0.16, { glow: true, color: [0xffb040, 0xff7048, 0xffe080][i % 3], solid: false, ghost: true }); } b.beam('rope', [a[0], 4, a[1]], [(a[0] + c[0]) / 2, 3.2, (a[1] + c[1]) / 2], 0.04); b.beam('rope', [(a[0] + c[0]) / 2, 3.2, (a[1] + c[1]) / 2], [c[0], 4, c[1]], 0.04); };
    string([-7, 1.5], [-6, 8]); string([-7, 1.5], [8.5, 0.5]); string([-6, 8], [8, 9]); string([8.5, 0.5], [8, 9]);
    b.light(-3, 3.5, 5, 0xffa840, 1.1, 11, { night: true }); b.light(5, 3.5, 5, 0xffa840, 1.1, 11, { night: true });
    b.well(-9, -1);

    // ================================================================ houses
    // the Core and Pip (tavern)
    b.house({ x: 14, z: 19, yaw: Math.PI + 0.35, w: 11, d: 8, floors: 2, wall: 'plaster', wallColor: 0xd8c49a, roof: 'gable', roofMat: 'thatch', roofColor: 0xb8903c, use: 'tavern', sign: 0xb83828, frame: 'darkwood' });
    b.at(9, 14, 0, () => { b.barrel(0, 0); b.barrel(0.8, 0.3); b.barrel(0.4, 0.15, 0.95); });
    npc(8, 13, { name: 'Jory Applebeck', role: 'innkeeper', race: 'human', lines: ['Sweet cider, dry perry, or the strong applejack. Take a bench before you ask for the third one.', 'Nobody in Merrowby stitched that scarecrow together, and I mean to keep saying so.', 'Caravan drivers tell me bandits took a fort east of Old Vael and hauled a carved seat inside it.', 'Old Vael lies south along the road. Plenty of wild plums on the walls, if you fancy dodging wraiths.'], shop: 'general' });
    b.house({ x: -11, z: 13, yaw: Math.PI / 2 + 0.2, w: 7.5, d: 6.5, wall: 'plaster', wallColor: 0xe0d8c8, roof: 'hip', roofMat: 'thatch', roofColor: 0xc8a048, use: 'home', chimney: true });
    b.house({ x: -13, z: 26, yaw: Math.PI / 2 - 0.15, w: 8, d: 6, wall: 'plaster', wallColor: 0xc8a888, roof: 'gable', roofMat: 'tile', roofColor: 0x9a4a30, use: 'home', chimney: true });
    b.house({ x: 8, z: 33, yaw: -Math.PI / 2 - 0.2, w: 7, d: 6, floors: 2, wall: 'brick', wallColor: 0x9a5a44, roof: 'gable', roofMat: 'thatch', use: 'home' });
    b.house({ x: 21, z: 0, yaw: -0.25, w: 7, d: 6, wall: 'plaster', wallColor: 0xd0bc90, roof: 'gable', roofMat: 'thatch', roofColor: 0xa88a40, use: 'home', chimney: true });
    b.house({ x: -13, z: -9, yaw: 0.7, w: 9, d: 7, wall: 'plank', wallColor: 0x8a4a34, roof: 'gable', roofMat: 'slate', use: 'store' });
    b.house({ x: 4, z: -15, yaw: 0.15, w: 7, d: 6, wall: 'stone', wallColor: 0x7a746a, roof: 'hip', roofMat: 'slate', use: 'smith', chimney: true, sign: 0x5a5a64 });
    npc(5, -10, { name: 'Bettany Crowther', role: 'smith', race: 'human', lines: ['Ploughshares and coulters mostly, though I can forge a billhook if your purse is heavy.', 'I found the scarecrow blade sitting on my anvil at dawn, already nicked. Put a keen edge on it and set it outside again.', 'For heavy war steel you want the Durn smiths up past the big table.'], shop: 'smith' });
    b.house({ x: 27, z: 17, yaw: Math.PI + 0.7, w: 7, d: 5.5, wall: 'wood', wallColor: 0x7a5434, roof: 'gable', roofMat: 'thatch', use: 'stable' });
    b.stall(14, 4.5, -0.4, 0x9a3a2a, 'food'); b.stall(-4, 19, 1.5, 0x6a7a2a, 'food'); b.stall(11.5, 10.5, 2.6, 0x3a5a8a, 'cloth');
    npc(13, 6.5, { name: 'Widow Posy Alder', role: 'merchant', race: 'human', lines: ['Russet apples, spiced apple butter, dried rings, and a sack of winter turnips.', 'Old Margery grinds through dead calm nights. Makes fine white flour all the same.', 'The Sylfen buy half my honey jars at dusk and claim they gathered them wild.', 'Latch your tool shed before dark, or you will wake up a scythe short.'], shop: 'general' });
    // cider press
    b.at(-19, 20, 0.3, () => {
      b.cyl('wood', 0, 0, 0, 1.4, 0.9); b.cyl('plank', 0, 0.9, 0, 1.1, 0.5, { solid: false });
      for (const s of [-1, 1]) b.box('darkwood', s * 1.5, 0, 0, 0.3, 3, 0.3);
      b.box('darkwood', 0, 2.8, 0, 3.4, 0.3, 0.4, { solid: false }); b.cyl('metal', 0, 1.4, 0, 0.14, 1.6, { solid: false });
      b.box('wood', 0, 2.4, 0, 2.6, 0.14, 0.14, { solid: false, yaw: 0.7 });
      b.spot('work', 0, 2, { job: 'artisan' });
      b.barrel(2.6, 0.4); b.barrel(2.5, -0.6); b.crate(-2.4, 0.5);
    });
    npc(-18, 23, { name: 'Old Fennick', role: 'farmer', race: 'human', lines: ['I planted these rows with my wife forty summers back. That crooked row is where she tripped me laughing.', 'Under the fourth tree past the well lies something of mine. Don\'t go digging it up, and if you do, put the oilcloth back.', 'The scarecrow faced the house for forty years, and this spring it turned toward Ysmere. Something\'s stirring in the deep woods.'], quest: 'Find out who the scarecrow is waiting for.' });

    // ================================================================ orchards in rows
    const appleTree = (x: number, z: number, s: number) => {
      b.tree(b.rng.chance(0.12) ? 'birch' : 'oak', x, z, s);
      const y = b.g(x, z);
      for (let i = 0; i < 9; i++) { const a = i * 2.4; b.sphere('leaf', x + Math.sin(a) * 1.7 * s, y + (3.2 + (i % 4) * 0.55) * s, z + Math.cos(a) * 1.7 * s, 0.17, { color: APPLE, solid: false, ghost: true }); }
    };
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) appleTree(-32 + i * 5.6, 24 + j * 6, 0.55);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) appleTree(28 + i * 5.6, -28 + j * 6, 0.55);
    b.fence([[-35, 20], [-35, 40], [-16, 42]], 1.1); b.fence([[-35, 20], [-26, 19]], 1.1);
    b.spot('work', -24, 30, { job: 'farmer' }); b.spot('work', 33, -25, { job: 'farmer' }); b.spot('work', -18, 36, { job: 'farmer' });
    // ladder left in a tree
    b.beam('wood', [-27, b.g(-27, 32), 32], [-26.4, b.g(-27, 32) + 3.2, 30.6], 0.12); b.beam('wood', [-26.4, b.g(-27, 32), 32], [-25.8, b.g(-27, 32) + 3.2, 30.6], 0.12);
    b.chest(-15.4, 36.5, 2, { hidden: true });
    b.lore(-15, 37.4, 'A letter in an oilcloth, under the roots', 'Fennick, if the floodwaters reach the chapel in the Drown, I was inside it. If they stay dry, I ran south with a salt carter down the coast.');
    // bee skeps
    for (let i = 0; i < 5; i++) { const x = -34 + i * 1.9, z = 17.5 - i * 0.5; b.box('plank', x, b.g(x, z), z, 1, 0.4, 0.8); b.dome('thatch', x, b.g(x, z) + 0.4, z, 0.45, 0.75, { color: HAY }); }
    b.spot('work', -31, 15.5, { job: 'herder' });

    // ================================================================ fields
    for (const [x, z] of [[-30, -6], [-28, 9], [-24, -30], [-12, -34], [34, -10], [32, 2], [16, 34], [24, 32]] as const) b.spot('work', x, z, { job: 'farmer' });
    const haystack = (x: number, z: number, s = 1) => { const y = b.g(x, z); b.cyl('thatch', x, y - 0.1, z, 1.2 * s, 1.2 * s, { color: HAY }); b.cone('thatch', x, y + 1.1 * s, z, 1.45 * s, 1.7 * s, { color: shade(HAY, 1.1), solid: false }); };
    haystack(-18, -23); haystack(-15, -25, 0.8); haystack(30, 9, 1.1); haystack(-38, 13, 0.9); haystack(8, 41, 0.9); haystack(40, -14, 0.8);

    // ================================================================ the scarecrow
    const SX = -32, SZ = 2;
    b.at(SX, SZ, -0.95, () => {
      b.beam('darkwood', [0, -0.3, 0], [0.12, 4.2, 0], 0.22, { solid: true });
      b.beam('darkwood', [-1.7, 2.9, 0], [1.75, 3.15, 0], 0.16);
      b.part('taper', 'robe', 0.08, 1.3, 0, 1.3, 2.0, 0.55, { color: 0x3a2a3a, solid: false });
      for (let i = 0; i < 7; i++) b.cloth(-0.55 + i * 0.19, 0.6 + (i % 3) * 0.2, 0.26, 0.2, 0.9, shade(0x4a3448, 0.7 + (i % 3) * 0.2));
      for (const s of [-1, 1]) { b.cloth(s * 1.15, 2.1, 0, 0.75, 0.9, 0x3a2a3a); b.part('cone', 'thatch', s * 1.75, 2.7 + s * 0.12, 0, 0.35, 0.55, 0.35, { roll: s * 1.6, solid: false, color: HAY }); }
      b.sphere('cloth', 0.12, 3.65, 0, 0.42, { color: 0xc8b488, solid: false });
      for (const s of [-1, 1]) b.box('glow', 0.12 + s * 0.15, 3.68, 0.4, 0.09, 0.06, 0.04, { night: true, color: 0xffc040, ghost: true });
      b.cyl('leather', 0.12, 3.95, 0, 0.8, 0.07, { color: 0x2a2018, solid: false });
      b.cone('leather', 0.14, 4.0, 0, 0.42, 1.0, { color: 0x2a2018, solid: false, roll: -0.25 });
      // the scythe, very clean
      b.beam('wood', [1.55, -0.1, 0.35], [1.85, 3.3, 0.15], 0.1);
      b.beam('steel', [1.85, 3.3, 0.15], [0.7, 3.7, 0.3], 0.16, { thick2: 0.04 });
    });
    // the offerings it has not asked for
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; b.rock(SX + Math.sin(a) * 2.6, SZ + Math.cos(a) * 2.6, 0.4, 'whitestone'); }
    for (const [x, z, c] of [[-30.8, 3.5, APPLE], [-30.5, 2.8, APPLE], [-31.2, 4.2, 0xc8a030]] as const) b.sphere('leaf', x, b.g(x, z) + 0.15, z, 0.15, { color: c, solid: false });
    b.cyl('bone', -30.2, b.g(-30.2, 3.8), 3.8, 0.25, 0.06, { color: 0xe0d8c0, ghost: true });
    b.light(SX + 1, 1.6, SZ + 1, 0x9a80ff, 0.5, 6, { night: true });
    b.lore(SX + 1.4, SZ + 2, 'Chalked on a flat stone', 'Who built you. Underneath, in bent stalks of wheat: Who built you.');
    b.chest(SX - 2, SZ - 1.2, 3, { hidden: true });

    // ================================================================ millpond, hollow under the windmill, gates
    b.deck(33.5, 27, 4, 2, 0.1, { posts: 2 });
    b.spot('work', 33, 27, { job: 'fisher' }, 0.1);
    for (const [x, z, s] of [[43, 30, 1], [39, 35, 0.8], [44, 21, 0.9]] as const) b.tree('willow', x, z, s);
    // the root cellar dug into the mill hill: a door in the north side
    b.at(19, -40.5, Math.PI, () => {
      for (const s of [-1, 1]) b.box('stone', s * 1.1, -0.5, 0, 0.6, 3.2, 1.4);
      b.box('stone', 0, 2.5, 0, 2.8, 0.5, 1.6, { solid: false });
      b.box('darkwood', 0.95, 0, 1.0, 0.14, 2.3, 1.1, { yaw: -0.5 });
      b.barrel(-0.5, -0.3); b.torch(1.6, 1, 1.5);
      b.chest(0.2, -0.2, 2, { hidden: true });
      b.lore(-1.6, 1.4, 'Cellar tally, scratched on the lintel', 'Barrels rolled in: 40. Barrels rolled out: 40. Barrels found full again next morning: 3. Left untouched by agreement.');
    });
    b.shrine(-4, 40, 'Merrowby, among the Orchards');
    const gatepost = (x: number, z: number, yaw: number) => b.at(x, z, yaw, () => {
      for (const s of [-1, 1]) { b.box('wood', s * 2.6, -0.3, 0, 0.45, 3.8, 0.45); b.sphere('leaf', s * 2.6, 3.7, 0, 0.45, { color: HAY, solid: false }); b.torch(s * 3.3, 0, 1.6); }
      b.beam('wood', [-2.8, 3.3, 0], [2.8, 3.3, 0], 0.2);
      b.box('plank', 0, 2.55, 0, 2.6, 0.7, 0.12, { solid: false, color: 0xc89a58 });
      for (let i = -2; i <= 2; i++) b.sphere('leaf', i * 0.9, 3.55, 0, 0.22, { color: i % 2 ? BLOSSOM : APPLE, solid: false });
      b.spot('gate', 0, 2); b.spot('guard', -1.8, -1);
    });
    gatepost(42, -0.5, 2.2); gatepost(-36, -23.5, -2.05); gatepost(-7.5, 45, -0.15);
    npc(38, 0, { name: 'Reeve Orrin', role: 'ruler', race: 'human', lines: ['The Crown charter sets our tithe at a tenth, yet the collector demands a fifth and enters two tenths on his roll.', 'Merrowby has never raised a palisade, because a wall invites an army to test it.', 'Greywick asks for our grain on credit every autumn, while their carts arrive empty.'] });
    for (const [x, z] of [[5, 16], [-6, -6], [26, 8], [-6, 33]] as const) b.lamp(x, z, 0xffa850, 2.8);
    b.campfire(-2, 26);
    // hedgerows and lone trees framing the fields
    b.fence([[-42, -14], [-42, 14], [-37, 24]], 1.2, 'hedge'); b.fence([[-36, -30], [-20, -43], [-4, -42]], 1.2, 'hedge'); b.fence([[44, -18], [46, 8]], 1.2, 'hedge'); b.fence([[6, 44], [26, 41]], 1.2, 'hedge');
    for (const [x, z] of [[-44, 24], [-38, -34], [2, -45], [40, -34], [46, 16], [24, 45], [-46, -8], [-22, 46]] as const) b.grove(['oak', 'maple', 'birch', 'bush'], x, z, 5, 5, 0.8, 1.2);
    b.lair(38, -34, 'boar', 2, { level: 2, radius: 5 });
  },
});
