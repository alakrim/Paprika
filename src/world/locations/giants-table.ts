import { defineLocation } from '../location';
import { shade } from '../builder';
import { TAU } from '../../core/math';

// The Giant's Table: a stone table you walk under, a circle of standing stones round it, and the last guest,
// still sitting where he stopped, one hand reaching for his cup.

const MEGA = 0x80827a, MOSSY = 0x66704e, BONE = 0xd8ccae, RUNE = 0x58c8b0;

export default defineLocation({
  id: 'giants-table',
  tagline: 'A megalithic stone table standing inside thirteen pillars, with a giant skeleton seated beside the cup.',

  terrain(t) {
    t.flatten(0, 0, 27, 0, 9);
    t.paint(0, 0, 26, 'meadow', 0.15);
    t.paint(0, 0, 13, 'gravel', 0.4);
    t.paintFn(0, 0, 25, (_x, _z, d) => (d > 20.5 && d < 23.5 ? 'moss' : null));
    t.hill(-22, -20, 9, 3.2);
  },

  build(b) {
    // ---------------------------------------------------------------- the ring
    const N = 13;
    const tall = [7.5, 6.8, 8.2, 0, 7, 9, 6.5, 0, 7.8, 8.4, 6.2, 7, 0];
    for (let i = 0; i < N; i++) {
      const a = (i / N) * TAU + 0.12, x = Math.sin(a) * 22, z = Math.cos(a) * 22, h = tall[i];
      b.at(x, z, a, () => {
        if (!h) {
          // fallen, lying inward, with moss
          b.box('stone', 0.5, -0.2, -3, 2.3, 1.3, 7, { yaw: 0.2, walk: true, color: shade(MEGA, 0.9) });
          b.box('moss', 0.5, 1.05, -3.5, 1.8, 0.18, 3.5, { yaw: 0.2, solid: false, color: MOSSY });
          b.box('stone', 0, -0.3, 0.6, 2.5, 1.2, 1.2, { roll: 0.2, color: MEGA });
          return;
        }
        b.part('taper', 'stone', 0, -0.6, 0, 2.6, h, 1.5, { color: shade(MEGA, 0.85 + (i % 3) * 0.1), roll: ((i % 5) - 2) * 0.035 });
        b.box('moss', 0, -0.1, 0.55, 2.4, 0.9, 0.6, { solid: false, color: MOSSY });
        // one rune each, on the inner face
        b.box('rune', 0, h * 0.55, -0.72, 0.5, 1.1, 0.12, { glow: i % 4 === 0, night: i % 4 !== 0, color: RUNE, ghost: true });
        if (i % 4 === 0) b.light(0, h * 0.55, -1.5, RUNE, 0.6, 7, { flicker: 0.05 });
      });
    }
    // surviving lintels across two pairs
    for (const i of [0, 8]) {
      const a0 = (i / N) * TAU + 0.12, a1 = ((i + 1) / N) * TAU + 0.12;
      b.beam('stone', [Math.sin(a0) * 22, 6.7, Math.cos(a0) * 22], [Math.sin(a1) * 22, 6.9, Math.cos(a1) * 22], 1.2, { color: MEGA, thick2: 1.7 });
    }

    // ---------------------------------------------------------------- THE TABLE
    b.box('stone', 0, 5.4, 0, 18, 1.3, 10, { walk: true, solid: false, color: 0x8e8e86 });
    b.box('darkstone', 0, 5.1, 0, 17, 0.35, 9.2, { solid: false, color: 0x55584e });
    for (const [x, z] of [[-7, -3.4], [7, -3.4], [-7, 3.4], [7, 3.4]] as const) {
      b.part('taper', 'stone', x, -0.5, z, 2.8, 5.9, 2.8, { color: shade(MEGA, 0.9) });
      b.box('stone', x, -0.3, z, 3.6, 0.9, 3.6, { color: shade(MEGA, 0.75) });
    }
    for (const x of [-8.6, -3, 2.6, 8]) b.box('moss', x, 6.68, 4.4 - Math.abs(x) * 0.12, 2.4, 0.12, 1.2, { solid: false, color: MOSSY });
    // the way up: a stone that fell against the west end
    b.part('ramp', 'stone', -14.4, -0.1, 0, 3, 6.75, 10.8, { yaw: Math.PI / 2, walk: true, color: shade(MEGA, 0.8) });
    for (let i = 0; i < 16; i++) b.box('stone', -19.4 + i * 0.66, i * 0.415 + 0.15, 0, 0.5, 0.2, 2.6, { walk: true, solid: false, color: shade(MEGA, 1.1) });

    // the setting: a cup, a plate, a knife, a loaf turned to stone
    const top = 6.7;
    // cup with a broken side: you can walk into it
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; if (i === 9) continue; b.box('metal', 4.8 + Math.sin(a) * 1.7, top, -1.4 + Math.cos(a) * 1.7, 0.95, 2.6 - (i === 8 || i === 10 ? 0.9 : 0), 0.3, { yaw: a, color: 0x8a7448 }); }
    b.part('ring', 'gold', 4.8, top + 2.3, -1.4, 3.9, 0.9, 3.9, { color: 0xb89848, solid: false });
    b.chest(4.8, -1.4, 4, { y: top, hidden: true });
    b.cyl('stone', -1.5, top, 1.2, 2.7, 0.18, { walk: true, color: 0xa8a89c });
    b.part('rock', 'sandstone', -2.2, top, 1, 2.6, 1.4, 1.8, { color: 0x9a8a68 });
    b.box('rust', 1.8, top + 0.02, 2.6, 5.4, 0.12, 0.8, { yaw: -0.15, solid: false, color: 0x8a6a50 });
    b.box('wood', 5.6, top, 3.2, 2.3, 0.45, 0.7, { yaw: -0.15, solid: false, color: 0x4a3424 });
    b.spot('lore', -6, -2.5, { title: 'Cut into the tabletop', text: 'Here the Tall One and the Deep One swore to parley for peace. The Deep One sent his crown ahead and promised to follow. Beneath it, carved smaller: the durn elders hold the full treaty minutes, and they are brief.' }, top);

    // ---------------------------------------------------------------- the chairs
    const chair = (x: number, z: number, yaw: number) => b.at(x, z, yaw, () => {
      b.box('stone', 0, -0.3, 0, 5, 3.2, 4.4, { color: shade(MEGA, 0.85), walk: true });
      b.box('stone', 0, 2.9, -1.8, 5, 6.5, 0.9, { color: MEGA });
      for (const s of [-1, 1]) { b.box('stone', s * 2.2, 2.9, 0.2, 0.7, 1.4, 3.6, { color: shade(MEGA, 1.1) }); b.part('pyramid', 'stone', s * 2, 9.4, -1.8, 1, 1.4, 1, { color: MEGA, solid: false }); }
      b.box('rune', 0, 6.6, -1.3, 1.2, 1.6, 0.14, { night: true, color: RUNE, ghost: true });
    });
    chair(13.5, 0, -Math.PI / 2);
    // the other was never sat in, and has fallen
    b.box('stone', -4, -0.2, -13.5, 5, 1.6, 6.5, { yaw: 0.35, walk: true, color: shade(MEGA, 0.85) });
    b.box('stone', -7, -0.4, -17.6, 5, 1.0, 2.6, { yaw: 0.35, pitch: 0.2, color: MEGA });
    b.box('moss', -4, 1.35, -13, 3.4, 0.16, 3, { yaw: 0.35, solid: false, color: MOSSY });

    // ---------------------------------------------------------------- the guest
    // sat on the ground, back to the south-east stones, legs under the table
    const bone = (a: [number, number, number], c: [number, number, number], t: number) => { b.beam('bone', a, c, t, { color: BONE, solid: t > 0.8 }); b.sphere('bone', c[0], c[1], c[2], t * 0.62, { color: shade(BONE, 0.92), solid: false }); };
    // spine
    for (let i = 0; i < 9; i++) b.sphere('bone', 6, 0.7 + i * 0.85, 11.8 - Math.sin((i / 8) * Math.PI) * 1.1, 0.55 - i * 0.015, { color: shade(BONE, 0.9 + (i % 2) * 0.12), solid: i < 2 });
    // ribs
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) {
      const y = 3.4 + i * 0.85, w = 2.7 - Math.abs(i - 2) * 0.3, z = 11 - i * 0.04;
      b.beam('bone', [6, y + 0.3, z], [6 + s * w, y, z - 0.8], 0.28, { color: BONE });
      b.beam('bone', [6 + s * w, y, z - 0.8], [6 + s * w * 0.35, y - 0.5, z - 2.5], 0.2, { color: BONE });
    }
    // hips and legs running under the table
    b.part('rock', 'bone', 6, -0.2, 11.6, 3.6, 1.6, 2, { color: BONE });
    bone([4.8, 0.6, 11], [3.4, 2.2, 6.6], 0.9); bone([3.4, 2.2, 6.6], [2.6, 0.4, 2.4], 0.7);
    bone([7.4, 0.6, 11], [9.6, 0.8, 6.8], 0.9); bone([9.6, 0.8, 6.8], [9.2, 0.4, 2.8], 0.7);
    // shoulders, the reaching arm, the resting arm
    bone([3, 7.4, 11], [9, 7.4, 11], 0.6);
    bone([3, 7.4, 11], [1.8, 6.3, 7.4], 0.75); bone([1.8, 6.3, 7.4], [3.8, 7.6, 2.8], 0.55);
    for (let i = 0; i < 4; i++) { bone([3.8, 7.6, 2.8], [3.5 + i * 0.55, 7.7 + Math.sin(i) * 0.2, 1.4], 0.2); bone([3.5 + i * 0.55, 7.7 + Math.sin(i) * 0.2, 1.4], [3.7 + i * 0.6, 7.3, 0.5], 0.16); }
    bone([9, 7.4, 11], [11.2, 3.8, 10.2], 0.75); bone([11.2, 3.8, 10.2], [10.6, 0.4, 6.8], 0.55);
    // the skull, tipped forward
    b.sphere('bone', 6, 10.2, 10.6, 1.9, { color: BONE, solid: false });
    b.part('taper', 'bone', 6, 7.9, 9.4, 2, 1.1, 1.6, { color: shade(BONE, 0.92), solid: false });
    for (const s of [-1, 1]) { b.sphere('void', 6 + s * 0.7, 10.3, 8.95, 0.46, { color: 0x08090a, solid: false }); b.box('glow', 6 + s * 0.7, 10.24, 8.5, 0.14, 0.14, 0.08, { night: true, color: RUNE, ghost: true }); b.beam('bone', [6 + s * 1.4, 11.4, 10.6], [6 + s * 3, 13.2, 10.9], 0.55, { color: shade(BONE, 0.8), shape: 'cone' }); }
    for (let i = -3; i <= 3; i++) b.box('bone', 6 + i * 0.27, 8.65, 8.75, 0.18, 0.4, 0.2, { color: 0xeee4c8, solid: false });
    b.light(6, 9.6, 7.2, RUNE, 0.9, 12, { night: true });
    // his knuckle-bone, loose in the grass, and what is wedged behind his hips
    b.part('rock', 'bone', 13.5, -0.1, 8, 1.4, 0.8, 1.1, { color: BONE });
    b.chest(6, 14.2, 3, { hidden: true });
    b.lore(8.2, 13.6, 'A pilgrim\'s scrap under a knuckle', 'He waited so long his knees settled into the turf. Ever since, villagers have kept his stone cup brimming with spring water, and each year we neglected the offering, frost crept down early from the mountain pass.');

    // ---------------------------------------------------------------- under the table, the pilgrims
    b.campfire(-2, -1);
    b.tent(-5.5, 0.5, Math.PI / 2, 0x6a5a48, 0.75, false);
    b.sacks(1.5, -2.6); b.barrel(2.3, -1.6);
    b.npc(0, 0.5, { name: 'Brother Cade Umberly', role: 'priest', race: 'human', lines: ['Every midsummer we refill the giant\'s vessel using a twenty foot ladder and forty wooden pails.', 'Measure the distance between his stone knuckles and the cup\'s rim. My elders swore his arm sat a full handbreadth further back when I was a boy.', 'Thirteen monoliths stand in this circle, while the kings\' hall in Korrhold carves thirteen statues for fourteen names in the roll.', 'Something bright rests at the bottom of the bronze cup. Leave it untouched, for it is an offering and not yours to claim.'], quest: 'Bring water from the Moonwell to fill the giant\'s cup.' });
    b.brazier(-10.5, 6, 0.8, 0x58c8b0); b.brazier(9, -7, 0.8, 0x58c8b0);
    // offerings at the foot of the south leg
    for (let i = 0; i < 11; i++) { const x = -7 + Math.sin(i * 2.3) * 2.1, z = 5.6 + Math.cos(i * 1.7) * 0.9; b.sphere(i % 3 ? 'leaf' : 'gold', x, b.g(x, z) + 0.14, z, 0.14, { color: i % 3 ? 0xc84828 : 0xd8a838, solid: false }); }
    b.shrine(16, 19, "The Giant's Table");

    // ---------------------------------------------------------------- the small barrow outside the ring
    b.at(-21.5, -18.5, 0.86, () => {
      for (const s of [-1, 1]) b.box('stone', s * 1.4, -0.6, 1.8, 0.9, 3, 2, { color: MEGA });
      b.box('stone', 0, 2.2, 1.8, 4, 0.8, 2.4, { color: shade(MEGA, 1.1), solid: false });
      b.box('void', 0, -0.2, 0.6, 2, 2.3, 0.3);
      b.chest(0, 1.6, 2, { hidden: true });
      b.lore(1.9, 3.6, 'A very small standing stone', 'Also buried beneath this slab: the thief who tried to pry loose the giant\'s spoon.');
      b.torch(-2.4, 3.2, 1.6, undefined, 0x58c8b0);
    });

    for (const [x, z, k] of [[-28, 12, 'oak'], [-20, 27, 'birch'], [28, -14, 'pine'], [30, 6, 'oak'], [8, -30, 'pine'], [-10, -31, 'birch']] as const) b.grove([k, 'bush'], x, z, 4.5, 6, 0.8, 1.3);
    b.rocks(24, -22, 5, 7, 0.5, 1.8); b.rocks(-27, -2, 3, 4, 0.5, 1.4);
    b.lair(-20, -22, 'skeleton', 3, { level: 6, radius: 6 });
    b.lair(21, -18, 'wolf', 3, { level: 5, radius: 6 });
  },
});
