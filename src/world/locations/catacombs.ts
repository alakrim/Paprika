import { shade } from '../builder';
import { defineCave } from '../location';

// Under the capital the poor are stacked in the walls and the rich are gilded and sat upright.
// Between the two, people who are very much alive sell what they unscrew from the dead.

const GOLD = 0xd8a030, BONE = 0xd8ceb0, STONE = 0x8a8070;

export default defineCave({
  id: 'catacombs',
  tagline: 'Tiered bone galleries beneath Vael Auren where the forgotten poor share walls with gilded nobles.',
  size: 160,
  wallH: 5,
  water: -0.55,
  mood: { ambient: 0x4a4238, ambientPower: 1, fog: 0x0c0906, fogDensity: 0.014, music: 'cave' },

  terrain(t) {
    const room = (x: number, z: number, w: number, d: number, f = 0, k: 'flagstone' | 'cobble' | 'tile' | 'cavefloor' = 'flagstone') => t.carveRect(x, z, w, d, f, k);
    room(0, 62, 12, 14);                       // stair hall
    room(0, 47, 5, 18);                        // first passage
    room(0, 33, 26, 12, 0, 'cobble');          // bone hall
    room(-20, 33, 16, 5, 0, 'cobble');         // west passage
    room(-38, 30, 20, 18, 0, 'cavefloor');     // paupers' warren
    room(-43, 13, 6, 18, 0, 'cavefloor');
    room(-40, -6, 24, 22, -1.15, 'cobble');    // flooded crypt
    room(-22, -6, 14, 5);                      // crypt -> court
    room(20, 33, 16, 5, 0, 'cobble');          // east passage
    room(36, 30, 18, 14);                      // gilder's workshop
    room(42, 16, 6, 16);
    room(40, -2, 26, 24, 0, 'cobble');         // the under-market
    room(22, -4, 12, 5);                       // market -> court
    t.carve(0, -6, 19, 0, 'tile', 0.04);     // court of the golden dead
    room(0, 19, 6, 18);                        // bone hall -> court
    room(0, -30, 7, 12, 0, 'tile');          // regent's way
    room(0, -48, 30, 26, 0, 'tile');         // the gilt throne
    room(19, -49, 11, 5);                      // narrow squeeze
    room(30, -49, 14, 14, 0, 'cobble');        // the hidden room
    room(-28, -46, 28, 4, 0, 'cavefloor');     // back way: throne <-> crypt
    room(-40, -34, 5, 28, 0, 'cavefloor');
    room(-40, -19, 5, 8, -0.5, 'cobble');
  },

  build(b) {
    const skull = (x: number, y: number, z: number, s = 0.34) => b.part('sphere', 'bone', x, y, z, s, s * 0.9, s, { color: BONE, solid: false });
    /** a wall of niches: shelves of skulls and long bones. Face +z at yaw 0. */
    const ossuary = (x: number, z: number, yaw: number, w: number) => b.at(x, z, yaw, () => {
      b.box('stone', 0, 0, -0.3, w, 3.6, 0.5, { color: shade(STONE, 0.8) });
      for (let r = 0; r < 4; r++) {
        b.box('stone', 0, 0.5 + r * 0.8, 0.05, w, 0.12, 0.45, { color: STONE, solid: false });
        for (let i = 0; i < Math.floor(w / 0.55); i++) { const u = -w / 2 + 0.35 + i * 0.55; if ((i + r) % 4 === 3) b.box('bone', u, 0.66 + r * 0.8, 0.02, 0.5, 0.16, 0.3, { color: shade(BONE, 0.85), solid: false }); else skull(u, 0.62 + r * 0.8, 0.02, 0.3); }
      }
    });
    const candles = (x: number, z: number, light = false, y = 0) => { for (const [dx, dz, h] of [[0, 0, 0.45], [0.18, 0.1, 0.25], [-0.14, 0.14, 0.32]] as const) { b.box('paper', x + dx, y, z + dz, 0.08, h, 0.08, { solid: false }); b.box('glow', x + dx, y + h, z + dz, 0.06, 0.12, 0.06, { glow: true, color: 0xffc050, ghost: true }); } if (light) b.light(x, y + 1.2, z, 0xffb050, 1.1, 10, { flicker: 0.2 }); };
    const pillar = (x: number, z: number, gold = false) => { b.box('stone', x, 0, z, 1.3, 0.5, 1.3, { color: STONE }); b.cyl(gold ? 'gold' : 'stone', x, 0.5, z, 0.45, 4.2, { color: gold ? 0xa87820 : STONE }); b.box('stone', x, 4.7, z, 1.3, 0.4, 1.3, { color: STONE, solid: false }); };

    // ---------------- the way in
    b.door(0, 68, 'vael-auren', 'Climb back to Vael Auren');
    b.arrive(0, 64, 'vael-auren');
    b.stairs(0, 70, 0, 4, 3, 2.2, 'stone', 0, STONE);
    for (const s of [-1, 1]) { b.torch(s * 4.6, 66, 2.2); b.statue(s * 4.5, 58, 3, 'stone', 0, 'robed'); }
    b.lore(3.2, 62, 'Over the stair', 'Copper to the left, silver to the right, gold straight ahead, and all equal beneath the stone. Someone has chiseled away the word equal.');
    candles(-2, 46, true); candles(2, 39);
    // ---------------- the bone hall: an arch of skulls and a fork
    ossuary(-7, 27.4, 0, 8); ossuary(7, 27.4, 0, 8); ossuary(-9, 38.6, Math.PI, 7); ossuary(9, 38.6, Math.PI, 7);
    for (let i = 0; i <= 14; i++) { const a = (i / 14) * Math.PI; skull(Math.cos(a) * 3.2, Math.sin(a) * 3.2 + 0.4, 26.8, 0.55); }
    b.box('bone', 0, 3.9, 26.8, 0.9, 0.9, 0.5, { color: BONE, solid: false });
    candles(-11, 33, true); candles(11, 33, true);

    // ---------------- paupers' warren: stacked, crowded, and someone living in it
    for (const [x, z, y, w] of [[-44, 21.8, 0, 6], [-33, 21.8, 0, 7], [-47.2, 33, Math.PI / 2, 8], [-38, 38.4, Math.PI, 12]] as const) ossuary(x, z, y, w);
    for (let i = 0; i < 26; i++) { const x = b.rng.range(-46, -30), z = b.rng.range(23, 37); if (i % 2) b.beam('bone', [x, 0.08, z], [x + b.rng.range(-0.6, 0.6), 0.12, z + b.rng.range(-0.6, 0.6)], 0.1, { color: BONE }); else skull(x, -0.04, z, 0.28); }
    for (const [x, z] of [[-40, 29], [-35, 26]] as const) { pillar(x, z); }
    b.campfire(-33, 34); b.bed(-31, 36, 1.2); b.sacks(-30, 33);
    b.npc(-33.5, 32.5, { name: 'Mother Quill', role: 'beggar', lines: ['Keep your lamp low. I tell the wall bones the price of rye so they don\'t fret over empty bellies.', 'That lad Tam from the ford carried his pails straight toward the flooded crypt after he heard singing.', 'The Regent\'s own brother walked past me with a brass lantern three nights back. Only the lantern came up the stairs.'] });
    b.lair(-40, -34, 'rat', 4, { level: 4 }); b.lair(-42, 8, 'skeleton', 2, { level: 6 });
    b.torch(-41.2, 14, 1.8);

    // ---------------- flooded crypt: sarcophagi standing out of black water
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
      const x = -48 + i * 8, z = -13 + j * 7;
      b.box('stone', x, -1.2, z, 2, 1.45, 3.2, { color: shade(STONE, 0.75) });
      b.box('stone', x, 0.25, z + (i === 1 && j === 1 ? 0.9 : 0), 2.2, 0.3, 3.4, { color: STONE, yaw: i === 1 && j === 1 ? 0.3 : 0 });
    }
    for (const [x, z] of [[-50, -15], [-30, -15], [-50, 3], [-30, 3]] as const) pillar(x, z);
    const w = b.sphere('glow', -40, 0.7, -6, 0.3, { glow: true, color: 0x60ffd0, solid: false });
    b.light(-40, 1.6, -6, 0x40e0b0, 1.4, 18, { part: w, flicker: 0.3 });
    b.chest(-40, -6.4, 2, { y: 0.55 });
    b.lore(-31, -2, 'A water carrier\'s yoke', 'Two wooden pails, one still brimming with clear water, set squarely beside the black pool. Carved along the shoulder bar: Tam R.');
    b.lair(-40, 1, 'skeleton', 3, { level: 7 });

    // ---------------- the gilder's workshop: where the rich are prepared
    for (const [x, z] of [[31, 27], [37, 27], [31, 34]] as const) { b.box('marble', x, 0, z, 1.3, 0.9, 2.6, { color: 0xb8b0a0 }); b.box(x === 37 ? 'gold' : 'cloth', x, 0.9, z, 0.6, 0.3, 1.8, { color: x === 37 ? GOLD : 0xc8c0b0, solid: false }); skull(x, 0.95, z - 1.05, 0.36); }
    b.table(42, 34, 0); b.shelf(44.4, 27, -Math.PI / 2); b.shelf(40, 36.4, Math.PI);
    b.brazier(40, 30, 1, 0xffb030); candles(32, 37, true);
    b.npc(39, 31.5, { name: 'Gilder Anselm', role: 'artisan', shop: 'alchemist', lines: ['Gold leaf has to go onto the tallow while the skin is still slightly tacky, or it splits at the knuckles.', 'Years ago families only paid to gild the face and hands. Now they order leaf from crown to heel for every dead cousin.', 'Thick gold plate locks the joints stiff so they stay seated in their chairs instead of wandering the halls.'] });
    ossuary(33, 23.8, 0, 7);

    // ---------------- the under-market: alive, loud and illegal
    b.stall(32, -11, 0.4, 0x8a2a5a, 'metal'); b.stall(39, -12, 0, 0x2a5a6a, 'potion'); b.stall(48, -9, -0.9, 0xc89030, 'cloth'); b.stall(49, 2, -Math.PI / 2, 0x3a5a2a, 'food');
    for (const [x, z] of [[34, -2], [45, -2], [40, 6]] as const) { b.box('wood', x, 0, z, 0.15, 3, 0.15); const l = b.sphere('glow', x, 3, z, 0.4, { glow: true, color: 0xff9040, solid: false }); b.light(x, 3.2, z, 0xff9848, 1.2, 12, { part: l, flicker: 0.1 }); }
    for (const [x0, z0, x1, z1, c] of [[34, -2, 45, -2, 0x8a2a2a], [45, -2, 40, 6, 0xc89030]] as const) for (let i = 1; i < 8; i++) { const u = i / 8; b.cloth(x0 + (x1 - x0) * u, 2.4 - Math.sin(u * Math.PI) * 0.4, z0 + (z1 - z0) * u, 0.35, 0.5, i % 2 ? c : 0x2a4a6a, { yaw: Math.atan2(-(z1 - z0), x1 - x0) }); }
    for (let i = 0; i < 12; i++) { const x = b.rng.range(29, 51), z = b.rng.range(5, 9.5); if (i % 3 === 0) b.barrel(x, z); else if (i % 3 === 1) b.crate(x, z, b.rng.range(0.6, 1)); else b.part('sphere', 'gold', x, -0.05, z, 0.5, 0.4, 0.5, { color: GOLD, solid: false }); }
    b.campfire(42, 1.5); b.bench(42, 4, Math.PI);
    b.npc(39, -8.5, { name: 'Silk Marrec', role: 'merchant', race: 'sylfen', shop: 'black', lines: ['Rings, brooches, and silver clasps, gently lifted from quiet owners who have no further use for pockets.', 'Behind the Regent\'s gilt throne runs a narrow wall crack, though I won\'t ruin good silk squeezing through limestone dust.', 'If that gilded corpse ever stands off his dais, my stall packs up in ten heartbeats.'] });
    b.npc(47, 0, { name: 'Two Lamps Bett', role: 'thief', weapon: 'dagger', lines: ['Leave the seated nobles alone or their joints creak awake. Anything lying flat in the niches is fair pickings.', 'There\'s an old drain tunnel starting in the flooded crypt that lets you slip behind the Regent\'s throne without crossing the court.'] });
    b.spot('tavern', 42, 3); b.spot('sit', 40, 1); b.spot('sit', 44, 1);

    // ---------------- the Court of the Golden Dead
    const seated = (x: number, z: number, yaw: number) => b.at(x, z, yaw, () => {
      b.box('darkstone', 0, 0, 0, 1.3, 0.6, 1.1, { color: 0x3a342c });
      b.box('darkstone', 0, 0.6, -0.45, 1.3, 2, 0.25, { color: 0x3a342c, solid: false });
      b.box('gold', 0, 0.6, 0.2, 0.7, 0.25, 0.8, { color: GOLD, solid: false });
      b.part('taper', 'gold', 0, 0.75, -0.1, 0.75, 0.95, 0.55, { color: GOLD, solid: false });
      b.sphere('gold', 0, 1.62, -0.06, 0.42, { color: 0xe8b848, solid: false });
      for (const s of [-1, 1]) b.box('char', s * 0.09, 1.84, 0.14, 0.08, 0.07, 0.05, { color: 0x100804, ghost: true });
    });
    for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; if (Math.abs(Math.sin(2 * a)) < 0.3) continue; { const d = 15 + b.rng.range(-0.6, 0.6), w = a + b.rng.range(-0.05, 0.05); seated(Math.sin(w) * d, -6 + Math.cos(w) * d, w + Math.PI + b.rng.range(-0.16, 0.16)); } }
    for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2 + 0.2; if (Math.abs(Math.sin(2 * a)) < 0.45) continue; { if (i === 5 || i === 11) continue; const d = 10.5 + b.rng.range(-0.7, 0.9), w = a + b.rng.range(-0.08, 0.08); seated(Math.sin(w) * d, -6 + Math.cos(w) * d, w + Math.PI + b.rng.range(-0.22, 0.22)); } }
    for (const [x, z] of [[-9, -15], [9, -15], [-9, 3], [9, 3]] as const) pillar(x, z, true);
    // the candle tree
    b.cyl('marble', 0, 0, -6, 2.6, 0.5, { walk: true, color: 0xc8c0b0 });
    b.beam('gold', [0, 0.4, -6], [0, 4.6, -6], 0.55, { color: GOLD, solid: true });
    for (let i = 0; i < 12; i++) { const a = i * 2.4, y = 1.6 + i * 0.26, r = 2.6 - i * 0.13; const e: [number, number, number] = [Math.sin(a) * r, y + 0.9, -6 + Math.cos(a) * r]; b.beam('gold', [0, y, -6], e, 0.14, { color: GOLD }); b.box('glow', e[0], e[1], e[2], 0.14, 0.3, 0.14, { glow: true, color: 0xffd070, ghost: true }); }
    b.light(0, 5, -6, 0xffc050, 2, 26, { flicker: 0.08 }); b.light(-12, 2.4, -6, 0xffb040, 0.8, 11); b.light(12, 2.4, -6, 0xffb040, 0.8, 11);
    b.spot('pray', 0, -2.4);
    b.lore(3, -3, 'The roll of the court', 'Sixty one kings and queens entered with their dates of death. The sixty second chair lists a date next month and stands empty.');

    // ---------------- the Regent's way and the gilt throne
    for (const z of [-27, -33]) for (const s of [-1, 1]) b.brazier(s * 2.6, z, 0.8, 0xffa830);
    for (const x of [-10, 10]) for (const z of [-41, -48, -55]) pillar(x, z, true);
    b.box('marble', 0, 0, -57, 10, 0.5, 6, { walk: true, color: 0xb8a888 });
    b.box('marble', 0, 0.5, -58, 6, 0.5, 4, { walk: true, color: 0xc8b898 });
    b.box('gold', 0, 1, -59.4, 2.6, 4, 0.6, { color: 0xb88420 });
    b.box('gold', 0, 1, -58.6, 1.8, 0.8, 1.2, { color: GOLD });
    for (let i = -2; i <= 2; i++) b.part('pyramid', 'gold', i * 0.55, 5, -59.4, 0.5, i === 0 ? 1.8 : 1.1, 0.4, { color: GOLD, solid: false });
    for (const s of [-1, 1]) { b.cloth(s * 4.5, 1.2, -60.4, 2.2, 3.6, 0x5a1020); b.statue(s * 6.5, -55, 3.6, 'gold', 0, 'sword'); }
    for (let i = 0; i < 26; i++) { const x = b.rng.range(-6, 6), z = b.rng.range(-55, -52); b.part(i % 3 ? 'sphere' : 'box', 'gold', x, -0.06, z, b.rng.range(0.2, 0.55), 0.18, b.rng.range(0.2, 0.55), { color: shade(GOLD, b.rng.range(0.8, 1.2)), solid: false }); }
    candles(-5, -58, false, 0.5); candles(5, -58, false, 0.5);
    b.light(0, 5, -55, 0xffcc60, 1.8, 22, { flicker: 0.06 });
    b.boss(0, -50, { name: 'The Gilded Regent', body: 'wraith', level: 14, scale: 1.9, color: 0xd8a838, drops: 'regents-seal', intro: 'The golden figure on the dais rises with a dry crackle of flaking leaf. "Did my brother send you down here with more petitions, or to finish his reckoning?"' });
    b.chest(0, -56, 3, { y: 0.6 });

    // ---------------- the hidden room: where one man tried to do right
    b.bed(33, -53, 0); b.table(29, -53.5); candles(29, -53.5, true, 0.8); b.shelf(36.4, -47, -Math.PI / 2, true);
    b.chest(34.5, -45, 4, { hidden: true });
    b.lore(29.6, -51.6, 'Brother Ossian\'s table', 'The boy Tam left his copper coin with me before wading into the crypt, and I hold it for him still. A copper bit rests on the page beside a warning: the Regent draws strength from the candle tree, so quench its flames first.');
    b.box('gold', 29.3, 0.82, -53.2, 0.1, 0.03, 0.1, { color: 0xc87838, solid: false });
    // back way torches
    b.torch(-20, -44.4, 1.8); b.torch(-40, -28, 1.8);

    // ---------------- age: fallen masonry at the feet of walls, damp moss, roots from the city gardens above
    for (const [x0, z0, x1, z1] of [[-12, 27.6, 12, 27.6], [-12, 38.4, 12, 38.4], [-47, 22, -30, 22], [-51, -16, -51, 4], [28, 10, 52, 9], [52, -13, 52, 8], [28, -13, 44, -13], [-14, -60, 14, -60], [-42, -46, -42, -22], [-5.4, 57, -5.4, 68]] as const)
      for (let i = 0; i < 7; i++) {
        const u = (i + b.rng.range(0.1, 0.9)) / 7, x = x0 + (x1 - x0) * u, z = z0 + (z1 - z0) * u, s = b.rng.range(0.25, 0.8);
        if (i % 3 === 2) b.box('moss', x, 0.01, z, s * 2.4, 0.04, s * 1.6, { yaw: b.rng.range(0, 3), color: 0x3a4628, ghost: true });
        else b.part('rock', 'stone', x, -0.15, z, s, s * 0.7, s * 1.2, { color: shade(STONE, b.rng.range(0.55, 0.85)), yaw: b.rng.range(0, 6), solid: false });
      }
    for (const [x, z] of [[-18, -10], [17, -13], [-44, -15], [-47, 36], [12, -58], [6, 27.5]] as const)
      for (let i = 0; i < 3; i++) { const a = x + b.rng.range(-1.2, 1.2), c = z + b.rng.range(-0.5, 0.5); b.beam('wood', [x, 5.2, z], [a, b.rng.range(1.2, 3.2), c], 0.22, { shape: 'taper', color: 0x4a3a28 }); }
    // small flames where people still remember somebody
    for (const [x, z] of [[-4.5, 29], [8.5, 37], [-21, 31.4], [20.5, 34.6], [-31, -8.5]] as const) candles(x, z);
  },
});
