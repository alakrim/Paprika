import { shade } from '../builder';
import type { Pt } from '../builder';
import { defineCave } from '../location';

// The mine under Redgallow. Thralls sleep in iron, work by the sound of one great crane, and have
// noticed that the guards cannot count past it. One man keeps the key on a cord round his neck.

const ROCK = 0x8a4a34;
const TIMBER = [0x5a3c28, 0x4c3424, 0x66462e];

export default defineCave({
  id: 'the-pit',
  tagline: 'Deep mine drifts beneath Redgallow where chained crews listen for the treadwheel crane to stop.',
  size: 160,
  wallH: 6,
  mood: { ambient: 0x503a34, ambientPower: 1, fog: 0x100806, fogDensity: 0.015, music: 'cave' },

  terrain(t) {
    t.carve(0, 60, 9, 0, 'dirt');                                  // the lift head
    t.tunnel([[0, 54], [-3, 44], [1, 34], [0, 22]], 5, 0, 0, 'dirt');
    t.carve(0, 2, 22, 0, 'redsand', 0.14);                          // the great shaft floor
    t.carve(2, -2, 8, -3.2, 'gravel', 0.2);                        // the sump
    t.tunnel([[-18, 10], [-30, 18], [-40, 20]], 4.6, 0, 0, 'dirt');
    t.carve(-46, 18, 13, 0, 'dirt', 0.16);                         // the cage hall
    t.tunnel([[-48, 7], [-44, -10], [-48, -22]], 4.2, 0, 0, 'dirt');
    t.carve(-44, -32, 11, 0, 'gravel', 0.3);                       // red galleries
    t.tunnel([[-34, -36], [-20, -40], [-12, -34], [-8, -18]], 4, 0, 0, 'dirt');
    t.tunnel([[19, 8], [32, 14], [42, 12]], 4.6, 0, 0, 'dirt');
    t.carveRect(48, 12, 17, 15, 0, 'plank', 0.08);                 // overseers' room
    t.tunnel([[18, -8], [32, -18], [38, -30]], 4.4, 0, 0, 'cavefloor');
    t.carve(40, -38, 11, 0, 'cavefloor', 0.34);                    // the quiet galleries
    t.tunnel([[34, -46], [20, -52], [8, -54]], 3.6);
    t.carve(-2, -54, 10, 0, 'cavefloor', 0.35);                    // where they go quiet
    t.tunnel([[-10, -52], [-20, -55]], 2.4);
    t.carve(-27, -56, 7, 0, 'flagstone', 0.05);                    // the sun gallery
  },

  build(b) {
    const rubble = (x: number, z: number, r: number, n: number) => { for (let i = 0; i < n; i++) { const a = b.rng.range(0, 6.28), d = r * b.rng.range(0.82, 1.05), px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d, s = b.rng.range(0.3, 1.1); if (b.g(px, pz) > 1.5 || b.g(px, pz) < -1) continue; b.part('rock', 'stone', px, b.g(px, pz) - 0.2, pz, s * 1.2, s * 0.8, s, { color: shade(ROCK, b.rng.range(0.6, 1)), yaw: a, solid: false }); } };
    const lamp = (x: number, z: number, y = 2.4, power = 0.9, col = 0xffa850) => { b.box('rope', x, y + 0.3, z, 0.04, 0.9, 0.04, { ghost: true }); const l = b.box('glow', x, y, z, 0.2, 0.3, 0.2, { glow: true, color: col, ghost: true }); b.light(x, y, z, col, power, 9.5, { part: l, flicker: 0.14 }); };
    /** leaning timber frame holding the roof of a drift */
    const frame = (x: number, z: number, yaw: number, w = 4.6) => b.at(x, z, yaw + b.rng.range(-0.08, 0.08), () => { for (const s of [-1, 1]) b.beam('wood', [s * w / 2, 0, b.rng.range(-0.15, 0.15)], [s * w * 0.42, 3.4 + b.rng.range(-0.2, 0.2), 0], 0.3, { color: b.rng.pick(TIMBER), solid: true }); b.beam('wood', [-w * 0.52, 3.4, 0], [w * 0.52, 3.5 + b.rng.range(-0.15, 0.15), 0], 0.34, { color: b.rng.pick(TIMBER) }); });
    const rails = (pts: readonly Pt[]) => { for (let k = 0; k < pts.length - 1; k++) { const [ax, az] = pts[k], [cx, cz] = pts[k + 1], L = Math.hypot(cx - ax, cz - az), yaw = Math.atan2(cx - ax, cz - az), ox = Math.cos(yaw) * 0.45, oz = -Math.sin(yaw) * 0.45; for (const s of [-1, 1]) b.beam('rust', [ax + ox * s, b.g(ax, az) + 0.1, az + oz * s], [cx + ox * s, b.g(cx, cz) + 0.1, cz + oz * s], 0.08); for (let i = 0; i < L; i += 0.9) { const u = i / L, x = ax + (cx - ax) * u, z = az + (cz - az) * u; b.box('wood', x, b.g(x, z), z, 1.3, 0.07, 0.22, { yaw: yaw + b.rng.range(-0.1, 0.1), color: 0x3a2a1c, ghost: true }); } } };
    const ore = (x: number, z: number, col: number, n = 4) => { for (let i = 0; i < n; i++) b.part('crystal', 'glow', x + b.rng.range(-0.8, 0.8), b.g(x, z) + b.rng.range(-0.1, 0.6), z + b.rng.range(-0.8, 0.8), 0.2, b.rng.range(0.4, 1), 0.2, { glow: true, color: col, roll: b.rng.range(-0.5, 0.5), ghost: true }); };

    // ---------------- the lift head
    b.door(0, 66, 'redgallow', 'Climb back to Redgallow');
    b.arrive(0, 62, 'redgallow');
    b.stairs(0, 68, 0, 3.2, 3, 2.6, 'plank', 0, 0x5a3c28);
    lamp(-4, 61); lamp(5, 57, 2.2, 0.7); b.barrel(6, 60); b.crate(-6, 57, 0.9); b.sacks(5.4, 62);
    frame(-1.4, 45, 0.05); frame(0.6, 33, -0.1); frame(0, 24, 0); lamp(-2, 40); lamp(2, 27);
    rails([[0, 54], [-2.6, 44], [1, 34], [0, 22], [-2, 12]]);

    // ---------------- the great shaft: the crane everyone listens to
    b.at(-6, -4, 0.62, () => {
      // treadwheel
      for (const z of [-0.9, 0.9]) b.part('ring', 'wood', 0, 0.3, z, 6.4, 6.4, 4.5, { color: 0x5a3c28, solid: false });
      for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; b.box('plank', Math.sin(a) * 2.9, 3.5 + Math.cos(a) * 2.9 - 0.08, 0, 1.1, 0.16, 1.9, { roll: -a, color: b.rng.pick(TIMBER), solid: false }); }
      for (let i = 0; i < 6; i++) b.part('box', 'wood', 0, 3.5, 0, 0.2, 3, 0.2, { roll: (i / 6) * Math.PI * 2, solid: false, color: 0x4a3020 });
      for (const z of [-1.5, 1.5]) { b.beam('wood', [-2.6, 0, z], [0, 3.6, z], 0.4, { solid: true }); b.beam('wood', [2.6, 0, z], [0, 3.6, z], 0.4, { solid: true }); }
      // mast and jib out over the sump
      b.beam('wood', [2.8, 0, 0], [3.2, 9.6, 0], 0.55, { solid: true }); b.beam('wood', [3.2, 9.4, 0], [9, 8.2, 0.4], 0.4); b.beam('wood', [3, 5, 0], [7, 8.6, 0.3], 0.26);
      b.beam('rope', [0, 6.5, 0], [3.2, 9.6, 0], 0.09); b.beam('rope', [9, 8.2, 0.4], [9.1, 0.6, 0.5], 0.09);
      b.cage(9.1, 0.5, 1.6, 1.5);
      b.spot('work', -1.5, 2.6, { job: 'thrall' });
    });
    for (let i = 0; i < 22; i++) { const a = (i / 22) * Math.PI * 2; if (i % 7 === 3) continue; const x = 2 + Math.sin(a) * 9, z = -2 + Math.cos(a) * 9; b.box('wood', x, 0, z, 0.16, 1.1, 0.16, { color: 0x4a3424 }); if (i % 3) b.beam('rope', [x, 1, z], [2 + Math.sin(a + 0.285) * 9, 0.85, -2 + Math.cos(a + 0.285) * 9], 0.07); }
    b.sphere('glow', 2, -3.6, -2, 2, { glow: true, color: 0x902a10, ghost: true }); b.light(2, -1.4, -2, 0xd04818, 1.3, 15, { flicker: 0.2 });
    lamp(-15, 8, 2.4, 1.1); lamp(13, 12, 2.6, 1.1); lamp(14, -10, 2.2, 0.8); lamp(-4, 19, 2.4, 0.9);
    rails([[-2, 12], [8, 9], [14, 0], [16, -8], [28, -16]]);
    b.cart(11, 5, 1.1, 'hay'); b.cart(-13, -12, 2.4, 'empty');
    for (const [x, z] of [[-16, -2], [-14, -5], [15, 7], [9, -15], [6, 17]] as const) { b.rock(x, z, b.rng.range(0.7, 1.3), 'stone', shade(ROCK, 0.9)); b.spot('work', x + 1.2, z + 0.6, { job: 'miner' }); }
    for (const [x, z] of [[-10, 14], [17, -2], [-6, -17]] as const) frame(x, z, x * 0.2, 3.4);
    b.spot('guard', -3, 16); b.spot('patrol', 12, 8); b.spot('patrol', -13, -8);
    b.npc(-12, 2, { name: 'Wheel Walker Tansy', role: 'thrall', color: 0x6a5a4a, lines: ['Eighteen thousand steps a shift going nowhere inside this wheel. Keep moving, because the overseers listen for the creak.', 'If the wheel stops without a whistle from above, every cage crew knows to rush the bars.', 'Vark keeps the cage key on a leather cord under his shirt, and he never drops his guard unless you flatter him.'], quest: 'Take Vark\'s key, then stop the crane.' });
    b.lore(-3.5, -9.5, 'Cut into the treadwheel', 'Notches cut along the timber rim, followed by scratched letters: when the wheel halts, count twenty breaths, then break.');

    // ---------------- the cage hall
    const cages: [number, number, number][] = [[-52, 24, 0.3], [-46, 27, -0.05], [-40, 26, -0.4], [-54, 14, 1.5], [-47, 11, 3.2], [-39, 11, 3.6]];
    cages.forEach(([x, z, yaw], i) => b.at(x, z, yaw, () => { b.cage(0, 0, 3, 2.4); b.box('thatch', 0, 0.02, -0.3, 1.8, 0.14, 1.2, { color: 0x6a5830, ghost: true }); b.spot('pen', 0, 0); if (i % 2 === 0) b.part('sphere', 'rust', 0.9, -0.05, 0.6, 0.4, 0.3, 0.4, { solid: false }); }));
    // lived in: straw, blankets, a trough, chains pegged to posts, somebody's washing
    for (let i = 0; i < 34; i++) { const x = b.rng.range(-55, -37), z = b.rng.range(10, 27); b.box(i % 5 === 0 ? 'cloth' : 'thatch', x, 0.01 + (i % 3) * 0.008, z, b.rng.range(0.5, 1.5), 0.04, b.rng.range(0.3, 0.9), { yaw: b.rng.range(0, 3.14), color: i % 5 === 0 ? 0x5a4a3c : 0x6a5a34, ghost: true }); }
    b.at(-51, 19, 0.5, () => { b.box('darkwood', 0, 0.2, 0, 2.4, 0.5, 0.8, { color: 0x3a2a1c }); b.box('water', 0, 0.62, 0, 2.1, 0.08, 0.55, { ghost: true, color: 0x2a4048 }); });
    for (const [x, z] of [[-43.5, 21.5], [-50, 15.5], [-41.5, 14]] as const) { b.beam('darkwood', [x, 0, z], [x + b.rng.range(-0.15, 0.15), 1.5, z], 0.24, { solid: true }); for (let i = 0; i < 6; i++) b.part('ring', 'rust', x + 0.3 + i * 0.22, Math.max(0, 1 - i * 0.22), z + i * 0.14, 0.24, 0.24, 1.4, { yaw: i % 2 ? 1.4 : 0.2, solid: false }); }
    b.beam('rope', [-52, 2.6, 22], [-47, 2.3, 23], 0.05); for (let i = 1; i < 5; i++) b.cloth(-52 + i, 1.6, 22 + i * 0.2, 0.6, 0.7, i % 2 ? 0x8a7a64 : 0x5a5048, { yaw: -0.2 });
    for (const [x, z] of [[-44, 20.5], [-48.6, 20]] as const) { b.barrel(x, z); b.sacks(x + 1, z + 0.4); }
    for (const [x, z] of [[-57, 12], [-55, 28], [-35, 28], [-36, 9]] as const) b.part('crystal', 'stone', x, -0.2, z, 1, 2.8, 1, { color: 0x6a3a2a, roll: 0.08, solid: false });
    b.campfire(-46, 18.6); lamp(-53, 20, 2.3, 0.6); lamp(-40, 18, 2.6, 0.7);
    b.lamp(-35, 22, 0xffa850);
    for (const [x, z] of [[-49, 18], [-43, 16]] as const) b.bench(x, z, x < -46 ? Math.PI / 2 : -Math.PI / 2 + 0.3);
    b.npc(-47, 24, { name: 'Old Sedge', role: 'thrall', color: 0x5a4a3c, lines: ['Six iron cages and one master key. The wardens never counted on us sharing the same signal.', 'North past the red ore seams, the pickaxes go quiet without anyone calling out. Stay clear of those drifts.', 'My daughter works the ropewalks down in Saltmere. If you pass her, tell her Old Sedge hasn\'t given in.'], quest: 'Free the thralls of the pit.' });
    b.npc(-41, 24.4, { name: 'Bren Once a Smith', role: 'thrall', race: 'durn', color: 0x4a4038, lines: ['I\'ve been grinding an iron wedge down on a whetstone for a month, hidden under my straw.', 'Pop the padlocks on these six cages and we\'ll rush the watch with pick handles and chain links.'] });
    b.chest(-57, 19, 2, { hidden: true });
    frame(-42, -8, 0.3, 4); frame(-46, -18, -0.3, 4); lamp(-45, -12);

    // ---------------- the red galleries: ore faces still warm from the picks
    for (const [x, z] of [[-51, -36], [-46, -41], [-52, -28], [-38, -26]] as const) { ore(x, z, 0xd85a28, 5); b.spot('work', x + 2, z + 1.6, { job: 'miner' }); }
    b.light(-49, 1.6, -37, 0xe86030, 0.9, 12, { flicker: 0.05 }); lamp(-41, -30, 2.3, 0.8);
    for (const [x, z, a] of [[-44, -36, 0.4], [-48, -31, 1.8]] as const) b.at(x, z, a, () => { b.box('wood', 0, 0, 0, 0.1, 0.1, 1.2); b.box('metal', 0, 0.04, 0.6, 0.5, 0.08, 0.12, { solid: false }); });
    b.cart(-39, -34, 0.3, 'crates');
    frame(-20, -40, 1.4, 4); frame(-10, -28, 0.3, 4); lamp(-16, -37, 2.2, 0.7);

    // ---------------- the overseers' room: warm, dry, and the only door with a lock
    b.table(48, 12, 0.2); b.bench(48, 13.4, Math.PI + 0.2); b.bench(47.6, 10.6, 0.2);
    b.shelf(53, 7, -0.1); b.shelf(55, 16, -Math.PI / 2 + 0.08, true); b.bed(52, 18, 1.65); b.bed(44, 18.4, 1.55);
    b.brazier(43, 7, 0.9, 0xff8028); lamp(50, 12, 2.6, 1.2, 0xffc878);
    b.chest(55, 11, 3); b.barrel(42, 17); b.crate(54, 19, 1);
    b.boss(47, 9, { name: 'Vark Sane, Keeper of the Key', body: 'slaver', level: 12, scale: 1.35, color: 0x5a1a14, drops: 'pit-key', intro: 'He hooks a thumb under the leather cord around his neck and grins. "Come for the brass key? They always send somebody in clean boots."' });
    b.spot('guard', 41, 13); b.spot('sit', 48, 13);
    b.lore(49.5, 12.6, 'Vark\'s list', 'Tansy on the wheel. Sedge on ore carts. Thirty one and thirty two missing in the quiet drifts. Requisition two replacements from the Master without stating why.');

    // ---------------- the quiet galleries
    frame(30, -16, -0.9, 4); frame(36, -26, -0.3, 4); lamp(33, -21, 2, 0.6);
    b.cart(37, -34, 2.6, 'empty'); b.beam('wood', [42, 0.05, -40], [43, 0.12, -38.8], 0.1); b.beam('wood', [35, 0, -41], [35.4, 3, -42], 0.28, { color: 0x3a2a1c });
    for (const [x, z] of [[46, -40], [38, -47], [-8, -58], [5, -58]] as const) ore(x, z, 0x58c8b0, 4);
    b.light(44, 1.4, -42, 0x40b898, 0.8, 11, { flicker: 0.3 }); b.light(-2, 1.6, -58, 0x40b898, 0.9, 13, { flicker: 0.4 });
    // silk and leavings: something has been carrying them back here
    for (let i = 0; i < 22; i++) { const x = b.rng.range(-9, 6), z = b.rng.range(-60, -48); if (i % 2) b.beam('paper', [x, b.rng.range(0, 0.4), z], [x + b.rng.range(-3, 3), b.rng.range(2, 5), z + b.rng.range(-3, 3)], 0.03, { color: 0xb8b8ac }); else if (i % 4) b.part('sphere', 'paper', x, -0.1, z, 0.7, 1, 0.7, { color: 0xc0bcac, solid: false }); else b.part('sphere', 'bone', x, -0.06, z, 0.34, 0.3, 0.34, { color: 0xc8bca0, solid: false }); }
    b.lair(40, -40, 'spider', 3, { level: 10 }); b.lair(-4, -55, 'spider', 4, { level: 12 });
    b.chest(3, -59, 3);

    // ---------------- the sun gallery (secret): older than the mine
    for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; b.beam('gold', [-27 + Math.sin(a) * 1.5, 0.04, -56 + Math.cos(a) * 1.5], [-27 + Math.sin(a) * (i % 2 ? 3 : 4.4), 0.05, -56 + Math.cos(a) * (i % 2 ? 3 : 4.4)], 0.18, { color: 0xc89838 }); }
    b.part('ring', 'gold', -27, 0.03, -57.4, 3, 3, 1.6, { pitch: Math.PI / 2, color: 0xd8a840, solid: false });
    const st = b.part('crystal', 'glow', -27, 0.9, -56, 0.8, 1.5, 0.8, { glow: true, color: 0xffd060, solid: false, spin: true });
    b.light(-27, 2.4, -56, 0xffd070, 1.8, 14, { part: st, flicker: 0.02 });
    b.chest(-30.6, -57, 4, { hidden: true });
    b.lore(-25, -53.6, 'The circled gallery', 'A crude yellow sun painted above the arch, with letters chipped beneath: Warm yourself here, and carry the sunstone back to the camps as the first miners did.');

    for (const [x, z, r, n] of [[0, 60, 9, 10], [0, 2, 22, 46], [-46, 18, 13, 16], [-44, -32, 11, 16], [40, -38, 11, 14], [-2, -54, 10, 10]] as const) rubble(x, z, r, n);
  },
});
