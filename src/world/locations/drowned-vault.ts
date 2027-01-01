import { defineCave } from '../location';
import { shade } from '../builder';
import { TAU } from '../../core/math';

// The Drowned Vault: under the Choir, where the priests put something they could neither destroy nor bless.
// Then the Precentor opened the sluice. The water is waist deep and very still, except where it is not.

const STONE = 0x6e766e, DARK = 0x424a48, GREEN = 0x50e8a8, TEAL = 0x40c0c0, GOLD = 0xd8b048, CANDLE = 0xffb850, BRONZE = 0x6a7a58;

export default defineCave({
  id: 'drowned-vault',
  size: 128,
  wallH: 5,
  water: -0.3,
  mood: { ambient: 0x2c4440, ambientPower: 1.1, fog: 0x041010, fogDensity: 0.022 },

  terrain(t) {
    t.carveRect(0, 48, 12, 12);                              // the stair foot (dry)
    t.carveRect(0, 34, 6, 18);
    t.carveRect(0, 12, 30, 28, -0.75, 'flagstone');          // the reliquary, flooded
    t.carveRect(0, 27, 6, 6, -0.4);
    t.carveRect(-34, 14, 18, 18);                            // ossuary (dry)
    t.tunnel([[-14, 14], [-26, 14]], 4, -0.6, 0, 'flagstone');
    t.carveRect(34, 14, 18, 18, -0.75, 'tile');              // vestment hall, flooded
    t.tunnel([[14, 14], [26, 14]], 4, -0.75, -0.75, 'flagstone');
    t.tunnel([[-36, 6], [-36, -18], [-26, -28]], 3.5, 0, 0);
    t.tunnel([[36, 6], [36, -18], [26, -28]], 3.5, -0.6, 0);
    t.carveRect(-22, -30, 14, 12);                           // the Precentor's study (dry)
    t.carveRect(22, -30, 14, 12, 0, 'mud');                  // the sluice room
    t.tunnel([[-16, -34], [-8, -42]], 3.5);
    t.tunnel([[16, -34], [8, -42]], 3.5);
    t.carve(0, -46, 14, -0.75, 'flagstone', 0.08);           // the cellar
    t.tunnel([[0, -2], [0, -34]], 4, -0.75, -0.75, 'flagstone');
    t.carveRect(-50, -8, 7, 7, 0, 'tile');                   // secret cell
    t.tunnel([[-38, -8], [-48, -8]], 2.2);
  },

  build(b) {
    const slab = (x: number, z: number, w: number, d: number, i = 0, yaw = 0) => b.box('stone', x, -0.95, z, w, 0.98, d, { walk: true, solid: false, yaw, color: shade(STONE, 0.9 + (i % 3) * 0.11) });
    const column = (x: number, z: number, h = 5.4, i = 0) => { b.cyl('stone', x, -0.9, z, 0.65, h + 0.9, { color: shade(STONE, 0.9 + (i % 3) * 0.1) }); b.box('stone', x, h - 0.4, z, 1.7, 0.4, 1.7, { color: STONE, solid: false }); b.cyl('moss', x, -0.45, z, 0.72, 0.35, { color: 0x3a6a48, ghost: true }); };
    const candles = (x: number, z: number, y = 0, r = 9) => { for (let i = 0; i < 4; i++) { const ox = (i % 2) * 0.22 - 0.1, oz = i > 1 ? 0.2 : -0.05, h = 0.22 + (i % 3) * 0.14; b.cyl('bone', x + ox, y, z + oz, 0.05, h, { ghost: true }); b.cone('glow', x + ox, y + h, z + oz, 0.05, 0.16, { glow: true, color: CANDLE, solid: false, ghost: true }); } b.light(x, y + 1, z, CANDLE, 0.9, r, { flicker: 0.4 }); };
    const glim = (x: number, z: number, c = GREEN, r = 11) => { for (let i = 0; i < 6; i++) b.sphere('glow', x + Math.sin(i * 2.4) * (0.4 + i * 0.25), -0.55 - (i % 2) * 0.1, z + Math.cos(i * 2.4) * (0.4 + i * 0.25), 0.09, { glow: true, color: c, solid: false, ghost: true }); b.light(x, 0.4, z, c, 0.9, r, { flicker: 0.15 }); };

    // ---------------------------------------------------------------- stair foot
    b.door(0, 52, 'sunken-choir', 'Climb back to the Sunken Choir');
    b.arrive(0, 47.5, 'sunken-choir', Math.PI);
    b.box('void', 0, 0, 54.2, 3, 3.6, 0.4);
    b.part('arch', 'stone', 0, -0.2, 40, 6.6, 4.8, 1, { color: STONE, solid: false });
    for (const s of [-1, 1]) { candles(s * 4.6, 51, 0, 7); b.statue(s * 4.8, 44, 2.8, 'stone', s < 0 ? Math.PI / 2 : -Math.PI / 2, 'robed'); }
    b.lore(-3.4, 47, 'Cut by the door, in a hurry', 'When the low bell hums beneath the water, the vault lock has parted. If you hear the hum while standing dry, something inside is already moving.');

    // ---------------------------------------------------------------- the reliquary (set piece)
    for (const x of [-10, -4, 4, 10]) for (const z of [3, 12, 21]) column(x, z, x === 4 && z === 12 ? 1.2 : 5.4, x + z);
    b.beam('stone', [4.4, 0.7, 12.4], [9, -0.4, 17], 1.2, { shape: 'cyl', color: STONE });
    for (let z = 24.5, i = 0; z >= -1; z -= 2.4, i++) slab(i % 2 ? 0.35 : -0.35, z, 2.6, 2.5, i);
    // the great reliquary, on a dais that the water has not reached
    b.cyl('stone', 0, -0.9, 10, 3.2, 1.15, { walk: true, color: STONE });
    b.box('gold', 0, 0.25, 9, 2.2, 0.9, 1.1, { color: GOLD }); b.part('gable', 'gold', 0, 1.15, 9, 2.4, 0.9, 1.3, { color: GOLD, solid: false });
    for (const s of [-1, 1]) { b.box('gold', s * 1.2, 0.25, 9, 0.16, 1.9, 0.16, { color: GOLD, solid: false }); candles(s * 1.9, 9.6, 0.25, 8); }
    b.part('crystal', 'glow', 0, 2.3, 9, 0.5, 1.1, 0.5, { glow: true, color: GREEN, solid: false });
    b.light(0, 3.4, 10, GREEN, 1.3, 16, { flicker: 0.1 });
    // hanging censers
    for (const [x, z] of [[-7, 7], [7, 17], [-7, 18], [7, 4]] as const) { b.beam('metal', [x, 5, z], [x, 2.9, z], 0.05, { color: DARK }); b.sphere('gold', x, 2.7, z, 0.3, { color: GOLD, solid: false }); }
    // niches of saints, gold leaf peeling
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const z = 3 + i * 6.4; if (i === 1 || i === 2) continue; b.box('void', s * 14.6, 0.4, z, 0.5, 2.4, 1.8, { ghost: true }); b.box('gold', s * 14.2, 0.4, z, 0.3, 1.5, 0.7, { color: GOLD }); b.sphere('gold', s * 14.2, 2.2, z, 0.26, { color: GOLD, solid: false }); }
    glim(-10, 16); glim(10, 7, TEAL);
    b.chest(12.5, 23.5, 3, { y: -0.75 });
    b.lair(-7, 12, 'skeleton', 3, { level: 10, radius: 4 });
    b.lair(8, 20, 'crab', 2, { level: 10, radius: 3 });

    // ---------------------------------------------------------------- ossuary
    for (let j = 0; j < 4; j++) { const x = -41 + j * 4.4; b.box('darkwood', x, 0, 21.8, 3.6, 2.6, 0.8, { color: 0x3a3028 }); for (let i = 0; i < 12; i++) b.sphere('bone', x - 1.3 + (i % 4) * 0.85, 0.55 + Math.floor(i / 4) * 0.8, 21.35, 0.23, { solid: false }); }
    for (let i = 0; i < 18; i++) b.sphere('bone', -41 + Math.sin(i * 2.1) * 1.4, 0.15 + (i % 3) * 0.2, 8 + Math.cos(i * 3.3) * 1.1, 0.22, { solid: false });
    candles(-30, 8, 0, 11); candles(-40, 16, 0, 8);
    b.lore(-35, 19.6, 'Label on a small box', 'Brother Anselm, who spoke against sealing it. Sister Wen, who spoke against sealing it. And the sexton, who merely asked what rested in the cellar.');
    b.chest(-41.5, 20, 2);
    b.lair(-34, 13, 'skeleton', 4, { level: 10, radius: 5 });

    // ---------------------------------------------------------------- vestment hall
    for (let i = 0; i < 5; i++) { const z = 7 + i * 3.4; b.box('wood', 42, -0.75, z, 0.2, 3, 0.2); b.cloth(41.9, 0.3 + (i % 2) * 0.2, z, 1.4, 1.9, [0x6a1a2a, 0xd8d0b0, 0x2a3a6a, 0x3a5a3a, 0x6a1a2a][i], { yaw: Math.PI / 2 }); }
    for (let x = 27, i = 0; x <= 39; x += 2.4, i++) slab(x, 14 + Math.sin(i) * 0.5, 2.5, 2.4, i);
    b.box('darkwood', 33, -0.75, 8, 3, 1.2, 1.4); b.boat(30, 19, 1.2, 0.6, undefined, -0.3);
    glim(34, 18, TEAL, 12); candles(33, 8, 0.45, 8);
    b.chest(38.5, 7, 3, { y: -0.75 });
    b.lair(34, 14, 'wraith', 2, { level: 11, radius: 5 });

    // ---------------------------------------------------------------- galleries north
    for (let z = 2; z >= -16; z -= 9) { candles(-37.3, z, 0, 7); }
    glim(36, -6); glim(36, -20, TEAL);

    // ---------------------------------------------------------------- the Precentor's study
    b.table(-23, -30, 0.1); b.shelf(-27, -35, 0, true); b.shelf(-24.5, -35.4, 0, true); b.shelf(-18, -35, 0, true); b.bed(-27.5, -28, 0);
    candles(-22.6, -30, 0.82, 12);
    b.spot('lore', -23.5, -28.6, { title: 'The Precentor\'s day book', text: 'We cannot burn it, nor can our prayers bless it. The Chapter voted to seal it in the cellar and sing unceasingly above the stone. I cast my ballot with them, until I began listening to the notes returning from below.' });
    b.lore(-19, -28, 'A torn page', 'Ilsabet writes that the chapel in the fen lies safe for the child. I have sent word back that no timber above these waters stands safe, and tonight I draw open the sluice.');
    b.chest(-17.5, -26.5, 4, { hidden: true });
    b.lair(-22, -30, 'cultist', 3, { level: 11, radius: 4 });

    // ---------------------------------------------------------------- the sluice room
    for (const x of [19, 25]) { b.box('metal', x, 0, -35.2, 3.4, 3.6, 0.4, { color: 0x5a4a40 }); for (let y = 0.5; y < 3.4; y += 0.9) b.box('rust', x, y, -34.9, 3.6, 0.18, 0.12, { ghost: true }); b.part('ring', 'rust', x, 1.2, -33.9, 1.6, 0.8, 1.6, { pitch: Math.PI / 2, color: 0x8a5a3a, solid: false }); b.beam('water', [x + 1.4, 3, -34.8], [x + 1.6, 0, -34], 0.22, { color: 0x88c8c0 }); }
    candles(16.5, -26, 0, 10);
    b.lore(22, -32, 'Scored into the great wheel', 'Turned to its iron stop. Leave the spokes locked, and let no merciful hand spin them back.');
    b.chest(27.5, -26, 3);
    b.lair(22, -29, 'rat', 5, { level: 9, radius: 5 });

    // ---------------------------------------------------------------- the cellar, and what is in it
    for (let z = -4.5, i = 0; z >= -33; z -= 2.6, i++) slab(Math.sin(i) * 0.4, z, 2.4, 2.4, i);
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const x = s * (12.5 - i * 1.6), z = -37 - i * 1.7; slab(x, z, 2.2, 2.2, i); }
    slab(0, -36, 6, 4, 1);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.39; column(Math.sin(a) * 11.5, -46 + Math.cos(a) * 11.5, 2.5 + (i % 3), i); }
    // the drowned sister of the fen bell, lying on her side
    b.at(0, -53, 0, () => {
      for (const [x0, x1, th, c] of [[-3, -2.4, 1.8, 0x8a9a68], [-2.4, -0.6, 2.8, BRONZE], [-0.6, 0.9, 3.4, 0x5a6a48], [0.9, 2, 4.2, BRONZE], [2, 2.7, 5, 0x9a9050]] as const) b.beam('metal', [x0, 1.3, 0], [x1, 1.3, 0], th, { shape: 'cyl', color: c });
      b.beam('void', [2.68, 1.3, 0], [2.76, 1.3, 0], 4.1, { shape: 'cyl', color: 0x050808 });
      b.beam('rune', [-0.5, 3.1, 0], [-0.35, 3.1, 0], 3.5, { shape: 'cyl', color: GREEN });
      b.part('sphere', 'glow', 3, 1.7, 0.8, 0.35, 0.35, 0.35, { glow: true, color: GREEN, solid: false });
      b.part('sphere', 'glow', 3, 1.7, -0.5, 0.35, 0.35, 0.35, { glow: true, color: GREEN, solid: false });
      b.light(3, 1.6, 3, GREEN, 1.8, 18, { flicker: 0.3 });
    });
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; b.beam('metal', [Math.sin(a) * 2, 0.2, -52 + Math.cos(a) * 2], [Math.sin(a) * 11, 2, -46 + Math.cos(a) * 11], 0.12, { color: DARK }); }
    glim(-7, -45); glim(7, -45, TEAL);
    b.boss(0, -46, { name: 'The Choirmaster Below', body: 'troll', level: 16, scale: 2.2, color: 0x508878, drops: 'precentors-key', intro: 'A hulking figure rises out of the flooded cellar, bronze chain dripping from its shoulders, and lets out a chord that shakes dust from the vault.' });
    b.chest(-8, -51, 5, { y: -0.75 });

    // ---------------------------------------------------------------- the secret: the cell that stayed dry
    b.bed(-51.5, -9.5, 0); b.table(-49, -5.8, 0); candles(-49, -5.8, 0.82, 8);
    b.sphere('bone', -51.5, 0.65, -10.2, 0.2, { solid: false });
    b.chest(-52.3, -6, 4, { hidden: true });
    b.lore(-49, -9, 'A child\'s drawing and a note', 'Charcoal lines showing a bell, a tall woman, and a long legged scarecrow standing in wheat. Written underneath: she escaped in the skiff while I watched the reeds, so let the rest of us drown.');
  },
});
