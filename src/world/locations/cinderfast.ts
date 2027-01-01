import { shade } from '../builder';
import { defineLocation } from '../location';

// Cinderfast: the pilgrims built one street and pointed it at the mountain. Black stone, red cloth,
// three bells. At its end an empty stair climbs toward the Cinder Crown and simply stops, waiting.

/** the town's frame: local -z runs toward the volcano */
const YAW = -0.876;
const C = Math.cos(YAW), S = Math.sin(YAW);
const W = (x: number, z: number): [number, number] => [x * C + z * S, -x * S + z * C];
const BLACK = 0x34303a, RED = 0x9a1e16;

export default defineLocation({
  id: 'cinderfast',
  tagline: 'Black stone houses facing the peak where pilgrims wait beside an unfinished stair.',
  settlement: { faction: 'cinder', pop: 12, races: { ashen: 7, human: 3, durn: 1, fenling: 1 }, wealth: 1, yields: { ore: 2, herbs: 1 } },

  terrain(t) {
    t.flatten(0, 0, 34, 0, 9);
    t.paintFn(0, 0, 40, () => (t.rng.chance(0.14) ? 'basalt' : 'ash'));
    t.road([W(0, 32), W(0, -20)], 6, 'flagstone', false);
    t.road([[0, 41], W(0, 24)], 3.5, 'path', false);
    t.road([[-40, 0], W(-4, 6), W(0, 4)], 3, 'path', false);
    for (const [x, z] of [[-30, -20], [27, 22], [32, -10]] as const) { t.hill(x, z, 8, 3, 1.5); t.paint(x, z, 5, 'basalt'); }
  },

  build(b) {
    const spike = (x: number, z: number, h: number, lean: number) => b.part('crystal', 'darkstone', x, b.g(x, z) - 0.6, z, h * 0.26, h, h * 0.26, { color: 0x201c24, roll: lean, pitch: lean * 0.4 });
    b.at(0, 0, YAW, () => {
      const flag = (x: number, z: number, h: number) => { b.box('darkwood', x, 0, z, 0.2, h, 0.2, { color: 0x1a1210 }); b.box('darkwood', x, h - 0.2, z, 1.5, 0.12, 0.12, { solid: false }); b.cloth(x, h - 4.2, z + 0.12, 1.3, 4, RED); b.sphere('gold', x, h + 0.2, z, 0.18, { solid: false }); };
      // ---------------- the processional: red banners and ember bowls in pairs
      for (let i = 0; i < 5; i++) {
        const z = 24 - i * 10;
        for (const s of [-1, 1]) { flag(s * 4.3, z, 6 + i * 0.5); if (i % 2 === 0) b.brazier(s * 4.3, z - 4.5, 0.7, 0xff5a20); }
      }
      // gate of the pilgrims: two black horns
      for (const s of [-1, 1]) { b.beam('darkstone', [s * 6, -0.5, 30], [s * 3.6, 7, 30], 1.6, { shape: 'taper', color: BLACK, solid: true }); b.beam('darkstone', [s * 3.6, 7, 30], [s * 0.7, 10.5, 30], 0.9, { shape: 'taper', color: BLACK }); }
      b.cloth(0, 6.2, 30, 2, 3.2, RED); b.spot('gate', 0, 32); b.spot('guard', -3, 29); b.spot('guard', 3, 29);

      // ---------------- black-stone houses, doors to the street, roofs steep as pyres
      const house = (x: number, z: number, w: number, d: number, fl: number, use: 'home' | 'tavern' | 'smith' | 'shop' | 'barracks' | 'store', rh: number) =>
        b.house({ x, z, yaw: x < 0 ? Math.PI / 2 : -Math.PI / 2, w, d, floors: fl, use, wall: 'darkstone', wallColor: BLACK, frame: 'darkwood', frameColor: 0x5a1a12, roof: 'gable', roofMat: 'slate', roofColor: 0x2a2430, roofH: rh, base: 'darkstone', lit: 0xff6a28 });
      house(-11.5, 20, 8, 7, 2, 'tavern', 5);
      house(-11, 10, 6, 6, 1, 'home', 5.2);
      house(-12, -5, 7, 6, 1, 'home', 4.4);
      house(-10.5, -14, 6, 6, 2, 'home', 4.6);
      house(11, 21, 6, 6, 1, 'smith', 3.8);
      house(11.5, 12, 7, 7, 1, 'shop', 4.6);
      house(11, -2, 6, 6, 2, 'home', 5);
      house(12, -12, 8, 6, 1, 'barracks', 4);
      house(-22, 14, 6, 5, 1, 'home', 3.6);
      house(22, 4, 6, 5, 1, 'store', 3.4);

      // ---------------- the Three Bells
      b.at(-17, 2, 0, () => {
        for (const s of [-1, 1]) for (const e of [-1, 1]) b.beam('darkstone', [s * 4.4, -0.5, e * 2.6], [s * 3.2, 17, e * 0.8], 1.1, { color: BLACK, solid: true });
        b.box('darkwood', 0, 17, 0, 8.4, 0.9, 2.2, { color: 0x2a140e, solid: false });
        b.part('pyramid', 'slate', 0, 17.9, 0, 9.6, 6, 4.4, { color: 0x6a1a14, solid: false });
        b.cone('gold', 0, 23.6, 0, 0.4, 2.4, { solid: false });
        for (const [x, s] of [[-2.3, 1], [0.2, 1.6], [2.5, 0.75]] as const) {
          const y = 15 - 2.6 * s;
          b.cyl('rope', x, y + 2.3 * s, 0, 0.08, 17 - y - 2.3 * s, { ghost: true });
          b.part('taper', 'gold', x, y, 0, 2 * s, 2.3 * s, 2 * s, { color: 0xa8782c, solid: false });
          b.part('cyl', 'gold', x, y, 0, 2.3 * s, 0.25, 2.3 * s, { color: 0x8a5a20, solid: false });
        }
        b.cloth(0, 4.5, 2.4, 3, 6, RED);
        b.brazier(0, 0, 1.3, 0xff5020);
        b.spot('work', 0, 3, { job: 'priest' }); b.spot('pray', 2, 3.5);
      });

      // ---------------- the Waiting Stair, climbing into the air toward the mountain
      b.box('darkstone', 0, -0.4, -23, 15, 1.2, 7, { walk: true, color: BLACK });
      b.stairs(0, -18.4, 0, 6, 2.4, 0.8, 'darkstone', 0, BLACK);
      b.stairs(0, -31.5, 0, 4.2, 10, 6, 'darkstone', 0.8, 0x4a4450);
      b.box('darkstone', 0, 6.3, -37.6, 4.6, 0.5, 2.4, { walk: true, color: 0x4a4450 });
      for (const [z, h] of [[-29, 2.4], [-33, 4.8], [-36.8, 6.4]] as const) for (const s of [-1, 1]) { b.box('darkstone', s * 2.4, 0, z, 0.7, h, 0.7, { color: 0x201c24 }); b.torch(s * 2.4, z, 0.3, h, 0xff5a20); }
      for (const s of [-1, 1]) { b.statue(s * 6, -22, 4.6, 'darkstone', 0, 'robed'); b.brazier(s * 6, -25.5, 1, 0xff4a18); }
      b.box('darkstone', 0, 0.8, -24, 3, 1, 1.3, { color: 0x1e1a22 });
      for (let i = 0; i < 7; i++) b.box('glow', -1.2 + i * 0.4, 1.8, -24 + (i % 2) * 0.35, 0.1, 0.22, 0.1, { glow: true, color: 0xffb040, ghost: true });
      for (let i = 0; i < 4; i++) { b.spot('pray', -3 + i * 2, -21); b.bench(-4.5 + i * 3, -16.5, Math.PI); }
      b.chest(0, -37.8, 4, { hidden: true, y: 6.8 });
      b.spot('lore', 1.4, -37.4, { title: 'At the top of the Waiting Stair', text: 'The steps end in open ash above the street. Chiseled along the topmost riser: When it wakes, we shall walk the rest of the ascent upon its breath.' }, 6.8);
      b.spot('patrol', 0, -10); b.spot('patrol', 0, 26);

      // the well, the shrine, a market of relics and hard bread
      b.well(5.5, 6);
      b.shrine(-7.5, 27, 'Cinderfast');
      b.stall(7, -20, -0.5, RED, 'potion'); b.stall(8.5, 28, Math.PI + 0.3, 0x2a2430, 'food'); b.stall(14, 29, Math.PI, RED, 'metal');
      // a house for the one who doubts, shutters closed, packing crates
      b.house({ x: 22, z: -16, yaw: -Math.PI / 2 - 0.4, w: 6, d: 5.5, use: 'home', wall: 'plank', wallColor: 0x4a3a30, roof: 'gable', roofMat: 'thatch', roofColor: 0x4a3c28 });
      b.cart(20, -9, 1.7, 'crates'); b.sacks(18, -13);
      b.chest(25, -20, 2, { hidden: true });
      // ash-grave garden: red ribbons for those who walked up early
      for (let i = 0; i < 12; i++) { const x = -24 + (i % 4) * 3, z = -18 + Math.floor(i / 4) * 3.2; b.box('darkstone', x, -0.1, z, 0.4, 1.2 + (i % 3) * 0.3, 0.3, { color: 0x201c24 }); if (i % 2 === 0) b.cloth(x + 0.3, 0.5, z, 0.14, 0.8, RED); }
      b.lore(-19.5, -10.5, 'Roll of the Early Walkers', 'Twelve names recorded in soot. Beside the final entry: returned alive, refused to name what coils in the gullet, repeats only that it fills the mountain.');

      b.npc(3, -15, { name: 'Mother Calcine', role: 'priest', color: 0x8a1a14, lines: ['We do not offer blood to the crater. We keep vigil at the bells until its long slumber reaches an end.', 'The royal circlet in Vael Auren fractured the very night the mountain shifted in its sleep. Ask the capital why their clerks struck the date from the rolls.', 'You carry the dust of distant roads. The waking fire turns toward strangers last of all.'], quest: 'Carry an unlit censer to the altar on the Cinder Crown.' });
      b.npc(-6, 18, { name: 'Sexton Bram Ash', role: 'innkeeper', race: 'ashen', shop: 'general', lines: ['Clean pallet, barley broth, and the midnight bell rung outside your shutter. Coin up front, no rebates if the bells wake you.', 'The northeast switchback belongs to the pilgrim processions. Carts climb up in one direction and rarely come back down.'] });
      b.npc(6, 21, { name: 'Ysolde Coalhand', role: 'smith', race: 'durn', shop: 'smith', weapon: 'hammer', lines: ['Volcanic glass holds a keener edge than any river steel, if your hammer knows where to tap.', 'I cast the temple bells myself, and I leave the smallest one a quarter tone flat so the triad never rings true enough to wake anything below.', 'The northern garrison at the fort stacks pikes toward the ice pass while the ground heats beneath their boots.'] });
      b.npc(19, -18, { name: 'Doubting Perpetua', role: 'scribe', lines: ['I have logged every tremor on my plumb line for three seasons. The mass beneath us is not resting; it is shifting its weight.', 'Every month I pack my ink chest to take the next southbound cart, yet I stay to record one more reading.', 'If that creature can be slain at all, someone in stout boots must descend the gullet and test it with iron.'], quest: 'Learn whether the thing under the mountain can die.' });
    });
    // ---------------- black teeth of old lava around the town
    for (const [x, z, h, l] of [[-34, -14, 9, 0.2], [-30, -24, 13, -0.1], [-24, -32, 7, 0.3], [30, 18, 10, -0.25], [24, 30, 7, 0.1], [34, -6, 8, 0.15], [37, 6, 5, -0.3], [-32, 22, 8, -0.2], [-20, 34, 5, 0.3], [6, 38, 4, -0.2], [32, -20, 11, 0.12]] as const) { spike(x, z, h, l); spike(x + 2.2, z + 1.4, h * 0.55, l * 2); }
    // glowing cracks
    for (const [x, z, y] of [[-28, -6, 0.4], [26, 14, 2.1], [18, -30, 1], [-18, 29, -0.8], [33, -14, 0.2]] as const) { for (let i = 0; i < 4; i++) b.box('lava', x + Math.cos(y) * i * 1.4, b.g(x + Math.cos(y) * i * 1.4, z + Math.sin(y) * i * 1.4) + 0.02, z + Math.sin(y) * i * 1.4, 1.6, 0.06, 0.4, { yaw: -y + (i % 2 ? 0.5 : -0.4), glow: true, ghost: true, color: shade(0xff6a18, 1 - i * 0.12) }); b.light(x + 2, b.g(x + 2, z) + 0.8, z, 0xff5010, 0.6, 7); }
    b.grove(['dead'], -34, 8, 6, 5); b.grove(['dead'], 16, 34, 6, 4); b.grove(['dead'], 0, -38, 6, 3);
  },
});
