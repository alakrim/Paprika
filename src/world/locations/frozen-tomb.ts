import { defineCave } from '../location';
import { shade } from '../builder';
import { TAU } from '../../core/math';

// The Frozen Tomb: King Aurvand marched out against the cold and came home serving it. His host stands in
// ranks, still waiting for the order. The salt ring around him has been pushed open from the inside.

const ICE = 0xa8d8f0, DEEP = 0x5888b8, BLUE = 0x68b0ff, PALE = 0xd8f0ff, IRON = 0x40444c, STONE = 0x6a7684, KING = 0x2a3a5a;

export default defineCave({
  id: 'frozen-tomb',
  size: 160,
  wallH: 6,
  mood: { ambient: 0x3a5878, ambientPower: 1.15, fog: 0x0a1828, fogDensity: 0.015 },

  terrain(t) {
    t.carveRect(0, 62, 14, 12, 0, 'ice');               // entry
    t.carveRect(0, 48, 6, 18, 0, 'flagstone');
    t.carveRect(0, 32, 28, 18, 0, 'flagstone');         // hall of the oath
    t.carveRect(0, -2, 50, 40, 0, 'cavefloor');         // the host
    t.tunnel([[0, 24], [0, 16]], 8, 0, 0, 'flagstone');
    t.carve(-42, 30, 10, 0, 'snow');                    // wind gallery
    t.tunnel([[-13, 32], [-34, 30]], 4, 0, 0, 'ice');
    t.tunnel([[-48, 24], [-54, 8], [-46, -6]], 4, 0, 0, 'ice');
    t.carveRect(-42, -16, 16, 20, 0, 'ice');            // the quartermaster's crypt
    t.tunnel([[-36, -6], [-24, -6]], 4, 0, 0, 'ice');
    t.carveRect(42, 12, 16, 24, 0, 'flagstone');        // the queen's crypt
    t.tunnel([[24, 12], [36, 12]], 4, 0, 0, 'flagstone');
    t.tunnel([[44, 0], [46, -24], [32, -40], [16, -46]], 4, 0, 0, 'ice');
    t.carveRect(0, -30, 8, 18, 0, 'flagstone');         // the long stair
    t.carve(0, -50, 19, 0, 'ice', 0.1);                 // the king's hall
    t.carveRect(-30, -52, 9, 9, 0, 'tile');             // treasury, secret
    t.tunnel([[-42, -24], [-44, -44], [-34, -52]], 2.2, 0, 0, 'ice');
    t.paint(0, -52, 9, 'flagstone', 0.1);
    t.paintFn(0, -2, 34, (x, z) => (Math.abs(x) < 3.2 && z > -22 && z < 18 ? 'flagstone' : Math.abs(x) < 25 && z > -22 && z < 18 && Math.sin(x * 0.31 + z * 0.17) + Math.cos(z * 0.29 - x * 0.11) > 1.25 ? 'ice' : null));
  },

  build(b) {
    const spike = (x: number, z: number, h: number, c = ICE) => { b.part('cone', 'ice', x, -0.2, z, h * 0.32, h, h * 0.32, { color: c }); b.part('cone', 'ice', x + h * 0.18, -0.2, z + 0.1, h * 0.2, h * 0.55, h * 0.2, { color: shade(c, 0.85), roll: -0.3, solid: false }); };
    const icicle = (x: number, z: number, h: number) => b.part('cone', 'ice', x, 6.4 - h, z, h * 0.22, h, h * 0.22, { roll: Math.PI, color: PALE, solid: false });
    const coldfire = (x: number, z: number, h = 1.5, r = 12) => { b.cyl('metal', x, 0, z, 0.35, h, { color: IRON }); b.cone('glow', x, h, z, 0.4, 0.9, { glow: true, color: BLUE, solid: false }); b.light(x, h + 0.8, z, BLUE, 1.2, r, { flicker: 0.35 }); };
    /** one of the host, rimed where he stood */
    const soldier = (x: number, z: number, i: number) => b.at(x, z, i % 11 === 5 ? 0.9 : 0, () => {
      const c = shade(0x90b8e0, 0.85 + (i % 4) * 0.09);
      b.box('metal', 0, 0, 0, 0.5, 0.8, 0.32, { color: shade(c, 0.7), solid: false });
      b.box('metal', 0, 0.78, 0, 0.72, 0.78, 0.42, { color: c });
      b.sphere('ice', 0, 1.8, 0, 0.24, { color: PALE, solid: false });
      b.part('dome', 'metal', 0, 1.86, 0, 0.56, 0.34, 0.56, { color: c, solid: false });
      b.box('wood', 0.46, 0, 0.1, 0.07, 2.7, 0.07, { color: 0x4a5a6a, solid: false });
      b.part('cone', 'metal', 0.46, 2.7, 0.1, 0.18, 0.42, 0.18, { color: PALE, solid: false });
      if (i % 3 === 0) b.box('ice', -0.42, 0.7, 0.2, 0.14, 0.9, 0.6, { color: DEEP, solid: false });
    });

    // ---------------------------------------------------------------- entry
    b.door(0, 66, 'watchers-spire', "Climb back to the Watcher's Spire");
    b.arrive(0, 61.5, 'watchers-spire', Math.PI);
    b.box('void', 0, 0, 68, 3.6, 4, 0.4);
    for (const s of [-1, 1]) { spike(s * 5.5, 66, 3.4); spike(s * 6, 58, 1.8); coldfire(s * 4, 57.5, 1.4, 9); }
    for (let i = 0; i < 9; i++) icicle(-6 + i * 1.5, 67, 1 + (i % 3) * 0.5);
    b.lore(-4, 60, 'Frost writing, freshly traced', 'If your breath still steams while you read these letters, turn back down the stair before the cold claims you.');

    // ---------------------------------------------------------------- hall of the oath
    for (const x of [-10, -4.5, 4.5, 10]) for (const z of [27, 37]) { b.box('stone', x, 0, z, 1.4, 6.4, 1.4, { color: STONE, fixed: true }); b.box('ice', x, 0, z, 1.9, 1.2 + ((x + z) & 1) * 0.6, 1.9, { color: ICE }); }
    for (const s of [-1, 1]) b.statue(s * 12, 32, 4, 'stone', s < 0 ? Math.PI / 2 : -Math.PI / 2, 'sword');
    b.box('stone', 8, 0, 39.5, 3.6, 2.4, 0.5, { color: STONE }); b.box('rune', 8, 0.5, 39.2, 2.6, 1.4, 0.08, { glow: true, color: BLUE, ghost: true });
    b.lore(8, 37.8, 'The durn oath, cut deep', 'We barred this gate at his own royal command with twelve rods of cold iron and forty sacks of salt. Whoever breaks these bars answers for what marches forth.');
    coldfire(-7, 32); coldfire(7, 32);
    b.lair(0, 32, 'skeleton', 3, { level: 10, radius: 6 });

    // ---------------------------------------------------------------- THE HOST (set piece)
    let n = 0;
    for (let r = 0; r < 6; r++) for (let c = 0; c < 10; c++) {
      const side = c < 5 ? -1 : 1, x = side * (5 + (c % 5) * 3.7), z = 13 - r * 5.6;
      n++;
      if ((r === 2 && c === 7) || (r === 4 && c === 1)) continue; // two places are empty
      soldier(x, z, n);
    }
    for (let z = 16; z >= -18; z -= 8.5) for (const s of [-1, 1]) coldfire(s * 2.8, z, 1.2, 7);
    for (const s of [-1, 1]) { b.banner(s * 23.5, 14, KING, 5.5, -s * Math.PI / 2); b.banner(s * 23.5, -14, KING, 5.5, -s * Math.PI / 2); spike(s * 23, 0, 4.6); spike(s * 22, -20, 3.2); spike(s * 23, 17, 2.6); }
    for (let i = 0; i < 40; i++) icicle(-23 + ((i * 17) % 47), -19 + ((i * 13) % 36), 0.8 + (i % 4) * 0.45);
    b.lore(8.7, -0.4, 'An empty place in the ranks', 'Hobnailed boot prints coated in hoarfrost lead northward down the aisle, turning bare footed by the third pace.');
    b.lair(12, 3, 'skeleton', 3, { level: 11, radius: 4 });
    b.lair(-13, -12, 'skeleton', 3, { level: 11, radius: 4 });
    b.chest(23, -19, 3, { hidden: true });

    // ---------------------------------------------------------------- wind gallery
    for (const [x, z, h] of [[-48, 34, 3.8], [-44, 38, 2.2], [-37, 37, 1.6], [-50, 28, 2.4], [-36, 23, 1.4]] as const) spike(x, z, h);
    b.light(-42, 3, 31, PALE, 1, 14, { flicker: 0.2 });
    for (let i = 0; i < 40; i++) b.sphere('snow', -51 + ((i * 29) % 19), 0.4 + (i % 9) * 0.45, 22 + ((i * 11) % 17), 0.06, { color: PALE, solid: false, ghost: true });
    b.chest(-45, 35, 2);
    b.lair(-42, 30, 'wolf', 4, { level: 10, radius: 6 });

    // ---------------------------------------------------------------- the quartermaster's crypt
    for (let i = 0; i < 4; i++) { b.sacks(-48, -23 + i * 3); b.barrel(-37, -24 + i * 1.1); b.crate(-47, -10 - i * 1.2, 0.9); }
    b.table(-42, -14, 0.2); b.shelf(-42, -25, 0, true); coldfire(-39, -12, 1.2, 11);
    b.lore(-40.5, -14, 'Quartermaster\'s count', 'Rations issued this week: none needed, none claimed. Salt drawn from stores: the entire reserve by His Majesty\'s personal seal, written while he could still hold a pen.');
    b.chest(-48, -25, 3);
    b.lair(-42, -18, 'skeleton', 3, { level: 11, radius: 5 });

    // ---------------------------------------------------------------- the queen's crypt
    for (const [z, open] of [[4, 0], [12, 1], [20, 0]] as const) { b.box('marble', 46, 0, z, 3.6, 1, 1.8, { color: 0xc8d8e8 }); b.box('ice', 46, 1, z + (open ? 0.9 : 0), 3.8, 0.35, 1.9, { color: ICE, roll: open ? 0.14 : 0, solid: false }); if (!open) { b.sphere('ice', 44.8, 1.55, z, 0.3, { color: PALE, solid: false }); b.box('ice', 46.4, 1.35, z, 2.2, 0.35, 0.8, { color: PALE, solid: false }); } }
    b.statue(48, 12, 3.4, 'whitestone', -Math.PI / 2, 'orb'); b.light(45, 3.4, 12, PALE, 1.1, 14, { flicker: 0.05 }); coldfire(36, 2, 1.4, 10); coldfire(36, 22, 1.4, 10);
    b.lore(43, 14, 'Beside the open tomb', 'She refused to linger beside him in the frost. Patient hands slid the stone slab aside long ago and left only clear ice behind.');
    b.chest(48.5, 22, 4);
    b.lair(40, 12, 'wraith', 2, { level: 12, radius: 4 });
    for (const [x, z, h] of [[48, -14, 2.4], [43, -30, 1.8], [24, -47, 2.8]] as const) spike(x, z, h);
    b.light(45, 2.5, -20, DEEP, 1.2, 13);

    // ---------------------------------------------------------------- the king who is not dead
    for (const z of [-24, -31]) for (const s of [-1, 1]) { b.box('stone', s * 3.6, 0, z, 1, 6, 1, { color: STONE }); b.box('ice', s * 3.6, 0, z, 1.4, 1.4, 1.4, { color: ICE }); }
    coldfire(-2.9, -35, 1.3, 9); coldfire(2.9, -35, 1.3, 9);
    // twelve bars of cold iron, torn and bent outward
    for (let i = 0; i < 12; i++) {
      const x = -3.3 + i * 0.6, torn = i >= 4 && i <= 7;
      if (torn) { b.beam('metal', [x, 0.05, -34], [x + (i - 5.5) * 0.7, 0.3, -30.5 - (i % 2)], 0.17, { color: IRON }); b.box('metal', x, 4.2, -34, 0.17, 1.6, 0.17, { color: IRON, solid: false }); }
      else b.box('metal', x, 0, -34, 0.17, 5.8, 0.17, { color: IRON });
    }
    // the salt, broken toward the door
    for (let i = 0; i < 46; i++) { const a = (i / 46) * TAU; if (Math.cos(a) > 0.82) continue; b.sphere('snow', Math.sin(a) * 8, -0.12, -52 + Math.cos(a) * 8, 0.34, { color: 0xf8f8f0, solid: false, ghost: true }); }
    for (let i = 0; i < 12; i++) b.sphere('snow', -3 + (i % 5) * 1.5, -0.14, -42.5 + (i % 3) * 1.1, 0.24, { color: 0xf8f8f0, solid: false, ghost: true });
    for (let i = 0; i < 2; i++) b.box('stone', 0, i * 0.3, -59 - i, 9 - i * 2, 0.34, 4 - i, { walk: true, color: STONE });
    b.box('ice', 0, 0.6, -61, 2.8, 1.2, 1.8, { color: DEEP }); b.box('ice', 0, 1.8, -61.8, 3.2, 3.6, 0.4, { color: ICE, solid: false });
    for (let i = 0; i < 7; i++) b.part('cone', 'ice', -2.4 + i * 0.8, 1.5, -62.3, 0.55, 3.2 + (3 - Math.abs(i - 3)) * 1.2, 0.55, { roll: (i - 3) * -0.12, color: PALE, solid: false });
    b.light(0, 5, -58, BLUE, 2, 24, { flicker: 0.1 });
    for (const a of [0.9, 1.7, 2.5, 3.8, 4.6, 5.4]) spike(Math.sin(a) * 15.5, -51 + Math.cos(a) * 15.5, 4.5 + (a % 1) * 2, DEEP);
    b.boss(0, -54, { name: 'Aurvand, the King Beneath', body: 'skeleton', level: 18, scale: 2.4, color: 0x90c0ff, drops: 'winter-crown', intro: 'Frozen armor grinds against the dais as King Aurvand lifts his blue lit skull and draws his blade clear of the frost.' });
    b.chest(-5, -62, 4); b.chest(5, -62, 4);
    b.lore(6, -43, 'Scratched into the salt ring', 'He rests lightly beneath the frost. Keep silence near the dais, and watch his gauntlets closely.');

    // ---------------------------------------------------------------- the war chest nobody came back for
    for (let i = 0; i < 40; i++) b.sphere('gold', -32.5 + Math.sin(i * 1.9) * 1.6, (i % 4) * 0.1, -54 + Math.cos(i * 2.7) * 1.6, 0.17, { color: 0xd8b848, solid: false, ghost: true });
    b.chest(-32.5, -52, 5, { hidden: true, yaw: Math.PI / 2 }); b.chest(-29, -55, 3, { hidden: true });
    b.statue(-27.5, -50, 3, 'ice', -Math.PI / 2, 'sword'); coldfire(-28, -48.8, 1.2, 9);
    b.lore(-30, -50, 'A letter never sent', 'My lady, the winter beyond the gate spoke to me tonight in calm, measured words. That calm reason terrifies me far more than any gale.');
  },
});
