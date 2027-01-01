import { defineCave } from '../location';
import { shade } from '../builder';
import { TAU } from '../../core/math';

// The Underforge: the durn shut these halls and walked upstairs. Nobody told the golems.
// South: the way home. Middle: the Great Anvil over its river of metal. North: the Heart Furnace.

const STONE = 0x5a5250, IRON = 0x33343a, BRASS = 0xa87838, HOT = 0xff7a28, GOLDHOT = 0xffc050;

export default defineCave({
  id: 'underforge',
  size: 160,
  wallH: 6,
  mood: { ambient: 0x5a3a30, ambientPower: 1.05, fog: 0x140806, fogDensity: 0.014 },

  terrain(t) {
    t.carveRect(0, 62, 14, 14);                       // landing
    t.carveRect(0, 46, 6, 20);                        // stair of names
    t.carveRect(0, 14, 46, 38);                       // hall of the Great Anvil
    t.carveRect(-44, 18, 24, 22);                     // bellows room
    t.tunnel([[-22, 20], [-33, 18]], 5);
    t.tunnel([[-44, 30], [-34, 48], [-18, 57], [-5, 60]], 4);        // loop back to the landing
    t.carve(45, 24, 13, 0, 'gravel');                 // the collapsed seam
    t.tunnel([[22, 22], [34, 24]], 4.5);
    t.carveRect(46, -8, 18, 18);                      // mould vault
    t.tunnel([[46, 14], [46, 0]], 4, 0, 0, 'gravel');
    t.tunnel([[40, -14], [30, -30], [16, -42]], 4.5); // east way north
    t.carveRect(-44, -14, 16, 20);                    // the sleepers' barracks
    t.tunnel([[-44, 8], [-44, -6]], 4);
    t.tunnel([[-40, -22], [-30, -36], [-16, -44]], 4.5);
    t.carve(0, -50, 21);                              // heart furnace
    t.tunnel([[0, -4], [0, -32]], 7);
    t.carveRect(66, -10, 8, 8, 0, 'tile');            // the pay room, secret
    t.tunnel([[54, -10], [63, -10]], 2.2);
    // the rivers of metal
    t.carveRect(0, 2, 60, 6, -0.6, 'lava');
    t.carveRect(-14, 17, 3, 24, -0.6, 'lava');
    t.carveRect(14, 17, 3, 24, -0.6, 'lava');
    t.carveRect(0, -28, 34, 5, -0.6, 'lava');
    t.paintFn(0, -50, 17, (x, z, d) => (d > 11 && d < 14 && Math.abs(x) > 2.5 ? 'lava' : d < 8 ? 'flagstone' : null));
  },

  build(b) {
    const bridge = (x: number, z: number, w: number, d: number, i = 0) => {
      b.box('darkstone', x, -0.45, z, w, 0.5, d, { walk: true, solid: false, color: shade(STONE, 1.1 + (i % 2) * 0.1) });
    };
    const chain = (x: number, z: number, y0: number, y1: number) => { for (let y = y0, i = 0; y < y1; y += 0.42, i++) b.box('metal', x, y, z, i % 2 ? 0.24 : 0.08, 0.5, i % 2 ? 0.08 : 0.24, { ghost: true, color: IRON }); };
    const golem = (x: number, z: number, yaw: number, doing: 'hammer' | 'asleep') => b.at(x, z, yaw, () => {
      const c = 0x6a625c, sit = doing === 'asleep' ? 0.55 : 0;
      for (const s of [-1, 1]) b.box('stone', s * 0.45, 0, sit ? 0.45 : 0, 0.55, 1.2 - sit, 0.65, { color: shade(c, 0.85) });
      b.box('stone', 0, 1.15 - sit, 0, 1.7, 1.4, 1, { color: c, pitch: sit * 0.4 });
      b.box('stone', 0, 2.5 - sit, 0.15 + sit * 0.4, 0.75, 0.65, 0.7, { color: shade(c, 1.1), solid: false });
      if (!sit) for (const s of [-1, 1]) b.box('glow', s * 0.16, 2.78, 0.52, 0.14, 0.09, 0.06, { glow: true, color: HOT, ghost: true });
      if (doing === 'hammer') { b.beam('stone', [-1, 2.3, 0], [-1.1, 1, 0.5], 0.45, { color: c }); b.beam('stone', [1, 2.3, 0], [0.8, 3.4, 0.6], 0.45, { color: c }); b.beam('wood', [0.8, 3.4, 0.6], [0.5, 3.9, 1.4], 0.16); b.box('metal', 0.5, 3.7, 1.45, 0.8, 0.55, 0.55, { color: IRON, solid: false }); }
      else for (const s of [-1, 1]) b.beam('stone', [s, 1.8, 0], [s * 1.1, 0.2, 0.8], 0.45, { color: c });
    });
    const anvil = (x: number, z: number, s: number, yaw = 0) => b.at(x, z, yaw, () => {
      b.box('metal', 0, 0, 0, 1.3 * s, 0.35 * s, 0.9 * s, { color: IRON });
      b.box('metal', 0, 0.35 * s, 0, 0.7 * s, 0.6 * s, 0.5 * s, { color: IRON });
      b.box('metal', 0, 0.95 * s, 0, 1.9 * s, 0.5 * s, 0.85 * s, { color: 0x4a4c54 });
      b.part('cone', 'metal', 1.35 * s, 0.98 * s, 0, 0.55 * s, 1.1 * s, 0.55 * s, { roll: -Math.PI / 2, color: 0x4a4c54, solid: false });
    });

    // ---------------------------------------------------------------- landing and the stair of names
    b.door(0, 66, 'korrhold', 'Climb back to Korrhold');
    b.arrive(0, 61.5, 'korrhold', Math.PI);
    b.box('void', 0, 0, 68.6, 4, 4, 0.4);
    for (const s of [-1, 1]) { b.statue(s * 5, 65, 4.2, 'stone', Math.PI, 'sword'); b.brazier(s * 4.5, 57, 0.8); }
    b.lore(4.5, 61, 'Cut over the stair, then chiselled at', 'Last shift out, bank the furnaces and speak the dismissal to the iron hands. Scratched below in chalk: who stayed behind to speak the word.');
    for (let z = 52; z >= 38; z -= 7) for (const s of [-1, 1]) { b.box('stone', s * 3.6, 0, z, 1, 5.2, 1.4, { color: STONE }); b.box('rune', s * 3.05, 1.4, z, 0.08, 1.8, 0.5, { glow: true, color: HOT, ghost: true }); b.box('stone', 0, 5.2, z, 8.2, 0.8, 1.4, { color: STONE, solid: false }); }

    // ---------------------------------------------------------------- the hall of the Great Anvil (set piece)
    for (const x of [-21, -7, 7, 21]) for (const z of [30, 16, -2.6]) { b.cyl('darkstone', x, 0, z, 1.3, 0.6, { color: STONE }); b.box('stone', x, 0.6, z, 1.7, 7.4, 1.7, { color: shade(STONE, 1.05), fixed: true }); b.box('metal', x, 4.6, z, 1.95, 0.35, 1.95, { color: BRASS, solid: false }); }
    for (const x of [-14, 14]) { bridge(x, 26, 3.6, 3); bridge(x, 9, 3.6, 3, 1); }
    bridge(0, 2, 7, 6.6); bridge(-22, 2, 4, 6.6, 1); bridge(22, 2, 4, 6.6, 1);
    for (const x of [-3.6, 3.6]) for (const z of [-1, 2, 5]) b.box('metal', x, 0, z, 0.2, 1, 0.2, { color: BRASS });
    b.cyl('darkstone', 0, -0.3, 16, 5.4, 0.55, { walk: true, color: 0x403a3a });
    b.part('ring', 'rune', 0, 0.2, 16, 9.6, 1, 9.6, { glow: true, color: HOT, solid: false });
    anvil(0, 16, 2.6, 0.2);
    b.box('glow', -0.4, 3.78, 16, 2.4, 0.22, 0.45, { glow: true, color: GOLDHOT, ghost: true, yaw: 0.2 });
    b.light(0, 5, 16, GOLDHOT, 1.7, 22, { flicker: 0.2 });
    golem(-4.6, 17.5, Math.PI / 2, 'hammer'); golem(4.6, 14.5, -Math.PI / 2, 'hammer');
    // the great hammer hangs where the last shift left it
    chain(0, 16, 8.2, 12); b.box('metal', 0, 6.4, 16, 2.6, 1.8, 1.8, { color: IRON, solid: false });
    for (const [x, z] of [[-8, 24], [8, 24], [-8, 9], [8, 9]] as const) b.brazier(x, z, 0.9);
    b.light(-18, 3, 2, HOT, 1.4, 18, { flicker: 0.3 }); b.light(18, 3, 2, HOT, 1.4, 18, { flicker: 0.3 });
    anvil(-20, 23, 1); anvil(20, 9, 1, 1.6); anvil(19, 27, 1, -0.6);
    b.crate(-20, 30); b.crate(-19, 31, 0.6); b.barrel(20, 31); b.sacks(-20, 9);
    b.chest(21, 31.5, 2);

    // ---------------------------------------------------------------- bellows room
    for (const [z, open] of [[11, 0.9], [18, 2.2], [25, 1.4]] as const) b.at(-52, z, Math.PI / 2, () => {
      b.box('wood', 0, 0, 0, 3.6, 0.3, 5, { color: 0x4a3420 });
      b.part('ramp', 'cloth', 0, 0.3, 0, 3.2, open, 4.4, { color: 0x6a3a2a });
      b.box('wood', 0, 0.3 + open * 0.5, 0, 3.6, 0.25, 4.8, { pitch: -open * 0.2, color: 0x5a4028, solid: false });
      b.beam('metal', [0, 0.5, 2.4], [0, 1, 5], 0.6, { color: BRASS });
      chain(0, -1.8, open + 0.5, 6);
    });
    b.brazier(-37, 26, 1.1); b.torch(-35, 10, 1.8);
    b.lore(-40, 27, 'Chalked on the bellows frame', 'Keep the Heart Furnace fed, and never let the coals cool or the crucible crack. Signed, H.');

    // ---------------------------------------------------------------- the collapsed seam: three who did not come up
    b.rocks(52, 30, 5, 22, 0.8, 2.6, 'darkstone'); b.rocks(50, 17, 3, 8, 0.6, 1.6);
    for (const [x, z, r] of [[40, 31, 0.4], [44, 33, -0.2], [38, 26, 1.1]] as const) b.at(x, z, r, () => { b.box('cloth', 0, 0, 0, 0.7, 0.18, 1.6, { color: 0x4a4038, ghost: true }); b.sphere('bone', 0, 0.2, -0.95, 0.24, { solid: false }); b.beam('wood', [0.6, 0.1, -0.4], [0.9, 0.15, 0.7], 0.08); b.box('metal', 0.6, 0.06, -0.55, 0.6, 0.1, 0.1, { ghost: true }); });
    b.crystal(54, 24, 1.6, HOT); b.crystal(38, 16, 1, HOT, false);
    b.torch(36, 27.5, 1.6);
    b.lore(42, 30, 'A miner\'s slate', 'We strike the seam three and three so the rescue crew knows our heading. Fourth day now. Something beyond the rock strikes three and three back from the dark side.');
    b.chest(52, 20, 3, { hidden: true });
    b.lair(46, 24, 'spider', 4, { level: 9, radius: 6 });

    // ---------------------------------------------------------------- mould vault and the pay room
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { const x = 40 + j * 6, z = -15 + i * 4.6; if (j === 1 && i === 2) continue; b.box('stone', x, 0, z, 2.4, 0.55, 1.5, { color: STONE }); b.box((i + j) % 3 === 0 ? 'glow' : 'void', x, 0.56, z, 1.7, 0.05, 0.35, { glow: (i + j) % 3 === 0, color: (i + j) % 3 === 0 ? HOT : 0x101010, ghost: true }); }
    b.light(46, 3, -8, HOT, 0.9, 13, { flicker: 0.1 });
    b.box('darkstone', 57, 0, -12.4, 1.4, 5, 3.4, { color: STONE }); b.box('darkstone', 57, 0, -7, 1.4, 5, 3.4, { color: STONE });
    b.box('rune', 56.2, 1.6, -7, 0.06, 0.7, 0.7, { glow: true, color: GOLDHOT, ghost: true });
    b.chest(68, -10, 5, { hidden: true, yaw: -Math.PI / 2 });
    for (let i = 0; i < 22; i++) b.box('gold', 65 + (i % 4) * 0.9, (i % 3) * 0.12, -12.8 + (i % 7) * 0.2, 0.5, 0.12, 0.28, { ghost: true, color: 0xd8a838, yaw: i });
    b.torch(63.5, -7.2, 1.6, undefined, GOLDHOT);
    b.lore(64, -8.5, 'Ledger, last page', 'Wages owed to the forge hands: none, for stone asks no coin. Wages owed to the Durn masons for Vael\'s dome: unpaid, apply to the Crown.');
    b.lair(46, -8, 'golem', 2, { level: 11, radius: 5 });

    // ---------------------------------------------------------------- the sleepers' barracks
    for (let i = 0; i < 4; i++) { b.bed(-50, -21 + i * 4.4, Math.PI / 2); if (i % 2 === 0) golem(-39, -20 + i * 4.4, -Math.PI / 2, 'asleep'); }
    b.table(-44, -4); b.torch(-38, -5, 1.6); b.chest(-50.5, -5, 3);
    b.lair(-43, -14, 'skeleton', 4, { level: 10, radius: 5 });
    b.lair(0, -14, 'bat', 5, { level: 7, radius: 3 });

    // ---------------------------------------------------------------- THE HEART FURNACE
    for (const x of [-9, 0, 9]) bridge(x, -28, 5, 5.8, x ? 1 : 0);
    b.at(0, -66, 0, () => {
      b.box('brick', 0, 0, 0, 15, 8, 5, { color: 0x6a3a30, fixed: true });
      b.part('arch', 'darkstone', 0, -0.2, 2.8, 8, 6.4, 1.2, { color: IRON, solid: false });
      b.box('glow', 0, 0.2, 2.52, 5.6, 4.6, 0.1, { glow: true, color: 0xff5a18, ghost: true });
      b.box('glow', 0, 0.2, 2.6, 3, 2.8, 0.1, { glow: true, color: GOLDHOT, ghost: true });
      for (let x = -2.4; x <= 2.4; x += 1.2) b.box('metal', x, 0, 2.95, 0.22, 4.8, 0.22, { color: IRON, solid: false });
      for (const s of [-1, 1]) { b.part('cyl', 'metal', s * 6.6, 0, 2.4, 2, 9, 2, { color: IRON }); b.box('metal', s * 6.6, 4, 2.4, 2.4, 0.4, 2.4, { color: BRASS, solid: false }); }
      b.light(0, 3, 5, 0xff6a20, 2.4, 30, { flicker: 0.35 });
    });
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.39; b.box('darkstone', Math.sin(a) * 17, 0, -50 + Math.cos(a) * 17, 1.6, 6.5, 1.6, { color: STONE, yaw: a }); chain(Math.sin(a) * 13, -50 + Math.cos(a) * 13, 3.4 + (i % 3), 9); }
    b.brazier(-9, -40, 1); b.brazier(9, -40, 1);
    b.boss(0, -52, { name: 'The Foreman', body: 'golem', level: 15, scale: 2.4, color: 0xb86a40, drops: 'heart-ore', intro: 'Shift not ended.' });
    b.chest(-5, -62, 4); b.chest(5, -62, 3);
    b.lore(7, -40, 'A tally board, iron letters', 'Heart ore: one lump the size of a mason\'s helmet, warm through midwinter and beating slow inside the grate. Coalhand says it is cooling, though Coalhand refuses to sleep down here.');
    b.lair(-10, -50, 'golem', 1, { level: 12, radius: 3 });
  },
});
