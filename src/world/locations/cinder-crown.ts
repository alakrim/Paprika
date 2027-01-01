import { shade } from '../builder';
import { defineLocation } from '../location';

// The summit. A crown of black spires round a bowl of fire, one causeway out to an altar that
// somebody keeps swept, and on the far wall a throat in the rock that breathes: the Wyrm's Gullet.

/** direction of the breach in the rim: south-west, toward Cinderfast */
const GX = -0.77, GZ = 0.64;
const FLOOR = -9;

export default defineLocation({
  id: 'cinder-crown',
  tagline: 'Black basalt spires ringed around a lava bowl where the mountain breathes beneath an empty altar.',

  terrain(t) {
    const smooth = (a: number, b: number, v: number) => { const u = Math.max(0, Math.min(1, (v - a) / (b - a))); return u * u * (3 - 2 * u); };
    t.sculpt(0, 0, 54, (x, z, h, d) => {
      const along = x * GX + z * GZ, across = Math.abs(x * GZ - z * GX);
      let y = d < 24 ? FLOOR : d < 37 ? FLOOR + (5 - FLOOR) * smooth(24, 37, d) : h + (5 - h) * (1 - smooth(37, 52, d));
      // the pilgrims' breach: a steady ramp from outside down to the floor
      if (along > 18 && across < 5) y = FLOOR + Math.max(0, Math.min(1, (d - 23) / 27)) * (h - FLOOR);
      return y;
    });
    // the north-east wall is sheer, for the mouth of the gullet
    t.paintFn(0, 0, 54, (x, z, d) => {
      if (d < 23) {
        const along = x * GX + z * GZ, across = Math.abs(x * GZ - z * GX);
        const causeway = across < 2.4 && along > -3, isle = d < 7.5;
        const north = Math.abs(x * 0.7 + z * 0.7) < 2.4 && x > 0 && z < 0; // way on to the gullet
        if (causeway || isle || north || d > 20.5) return 'basalt';
        return 'lava';
      }
      const r = t.rng.next();
      return d < 34 ? (r < 0.7 ? 'basalt' : 'ash') : r < 0.55 ? 'ash' : r < 0.9 ? 'basalt' : 'rock';
    });
    // veins of fire running down the outer slopes
    for (const [a, l] of [[0.3, 20], [1.6, 16], [2.9, 22], [4.1, 12]] as const) {
      const pts: [number, number][] = [];
      for (let i = 0; i <= 5; i++) { const d = 39 + (i / 5) * l, w = a + Math.sin(i * 2.1 + a) * 0.07; pts.push([Math.sin(w) * d, Math.cos(w) * d]); }
      t.road(pts, 1.8, 'lava', false);
    }
  },

  build(b) {
    const spire = (x: number, z: number, h: number, w: number, lean: number, yaw: number) => b.at(x, z, yaw, () => {
      b.part('crystal', 'darkstone', 0, -3, 0, w, h + 3, w, { roll: lean, color: 0x1e1a22, fixed: true });
      b.part('crystal', 'darkstone', w * 0.45, -3, w * 0.2, w * 0.6, h * 0.55 + 3, w * 0.6, { roll: lean + 0.22, color: 0x2a242e, solid: false, fixed: true });
      b.box('lava', 0, -0.2, w * 0.36, 0.35, h * 0.2, 0.2, { roll: lean, glow: true, ghost: true, color: 0xd84a10 });
    });
    // ================================================================ the crown of spires
    for (let i = 0; i < 13; i++) {
      const a = (i / 13) * Math.PI * 2 + 0.25;
      const x = Math.sin(a) * 38, z = Math.cos(a) * 38;
      if ((x * GX + z * GZ) / 38 > 0.93) continue;
      const tall = i % 2 === 0 ? 22 : 14;
      spire(x, z, tall + (i % 3) * 2, 6 + (i % 2), 0.16, a + Math.PI / 2);
      spire(Math.sin(a + 0.2) * 40, Math.cos(a + 0.2) * 40, 7, 3, 0.25, a + Math.PI / 2);
    }
    // gate spires flanking the breach
    for (const s of [-1, 1]) { const x = GX * 40 + GZ * s * 8, z = GZ * 40 - GX * s * 8; spire(x, z, 17, 5, -s * 0.1, 0.9); }

    // lava light
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.4; b.light(Math.sin(a) * 15, FLOOR + 1.4, Math.cos(a) * 15, 0xff5818, 1.5, 17, { flicker: 0.25 }); }
    for (let i = 0; i < 46; i++) { const a = b.rng.range(0, 6.28), d = b.rng.range(10, 19); const x = Math.sin(a) * d, z = Math.cos(a) * d; if (Math.abs(x * GZ - z * GX) < 3.4 && x * GX + z * GZ > -3) continue; if (i % 3) b.part('rock', 'darkstone', x, FLOOR - 0.35, z, b.rng.range(1, 2.6), 0.7, b.rng.range(1, 2.6), { color: 0x1a161c, yaw: a, solid: false }); else b.sphere('lava', x, FLOOR - 0.05, z, b.rng.range(0.3, 0.8), { glow: true, color: 0xff9020, solid: false }); }

    // ================================================================ the altar
    b.at(0, 0, Math.atan2(GX, GZ), () => {
      b.cyl('darkstone', 0, -0.3, 0, 6, 0.6, { walk: true, color: 0x2a2430 });
      b.cyl('darkstone', 0, 0.3, -0.4, 4, 0.5, { walk: true, color: 0x362e3a });
      b.box('darkstone', 0, 0.8, -1.4, 3.4, 1.1, 1.5, { color: 0x18141c });
      b.box('cloth', 0, 1.9, -1.4, 1.2, 0.08, 1.7, { color: 0x8a1a14, solid: false });
      b.part('ring', 'gold', 0, 2, -1.4, 1.7, 1.7, 2.5, { color: 0xd8a038, solid: false });
      for (let i = 0; i < 7; i++) b.part('pyramid', 'gold', Math.sin(i * 0.9) * 0.75, 3.35 + Math.cos(i * 0.9) * 0.02 - Math.abs(Math.sin(i * 0.9)) * 0.45, -1.4 + 0.02, 0.22, 0.7, 0.22, { color: 0xe8b848, solid: false });
      for (const s of [-1, 1]) { b.statue(s * 4.2, -3, 4.5, 'darkstone', s * -0.5, 'robed'); b.brazier(s * 3.4, 2.6, 1.3, 0xff5a20); }
      b.spot('pray', 0, 1.4, {}, 0.8);
      b.lore(1.8, 0.2, 'The swept altar', '"We gave it a crown so it would sit still and be a king. It put the crown on and sat for nine hundred years. In Vael the other one has just broken."');
    }, FLOOR + 0.25);

    // ================================================================ the throat in the wall
    b.at(19, -19, -Math.PI / 4, () => {
      // jaws of black stone, teeth above, red breath below
      for (const s of [-1, 1]) {
        b.part('rock', 'darkstone', s * 6.5, -2, -2.5, 7.5, 12, 8, { color: 0x221c26, yaw: s, fixed: true });
        b.beam('bone', [s * 3.6, 6.4, 1.6], [s * 2.6, 2.6, 2.6], 1, { shape: 'taper', color: 0x8a8070 });
        b.brazier(s * 4.4, 3.4, 1.5, 0xff3a10);
      }
      b.part('rock', 'darkstone', 0, 5.8, -2.5, 15, 6, 8, { color: 0x2a222e, solid: false, fixed: true });
      for (let i = -3; i <= 3; i++) if (i) b.part('taper', 'bone', i * 0.75, 4.6 + (Math.abs(i) % 2) * 0.4, 1.4, 0.55, 1.8 - (Math.abs(i) % 2) * 0.6, 0.55, { roll: Math.PI, color: 0x9a9080, solid: false });
      b.box('char', 0, 0, -2.4, 6.4, 6, 0.6, { color: 0x020101 });
      for (const s of [-1, 1]) { const e = b.sphere('glow', s * 2.4, 8.6, 1.3, 0.55, { glow: true, color: 0xffb020, solid: false }); b.light(s * 2.4, 8.6, 2.4, 0xff8010, 0.9, 9, { part: e, flicker: 0.1 }); }
      b.light(0, 1.6, -0.6, 0xff3010, 2, 14, { flicker: 0.5 });
      b.door(0, -1.2, 'wyrms-gullet', "Descend into the Wyrm's Gullet", Math.PI);
      b.arrive(0, 3, 'wyrms-gullet');
      b.lore(3.4, 3.6, 'Scratched beside the throat', '"It is not the mountain that is warm."');
    }, FLOOR);

    // ================================================================ those who came before
    // a knight's last camp on the inner ledge
    b.at(-20, -16, 0.7, () => {
      for (const [x, z, a] of [[0, 0, 0.2], [2.6, 1.4, -0.35], [-1.8, 2, 0.5]] as const) { b.beam('metal', [x, 0, z], [x + a, 1.6, z + 0.2], 0.14, { color: 0x7a6a60 }); b.part('sphere', 'rust', x + 0.7, -0.1, z + 0.5, 0.6, 0.5, 0.6, { color: 0x5a3a30, solid: false }); }
      b.tent(-2, -2, 0.6, 0x3a2a28, 0.8);
      b.chest(0.6, -1.4, 4, { hidden: true });
      b.lore(1.6, -0.4, 'A scorched journal', '"Day three. It spoke. It asked what year it is. I told it. It began to weep, and the weeping is what you see in the bowl."');
    }, FLOOR);
    // a hoard wedged behind the tallest spire
    b.chest(Math.sin(3.15) * 43, Math.cos(3.15) * 43, 4, { hidden: true });
    b.shrine(GX * 47, GZ * 47, 'The Cinder Crown');
    for (let i = 0; i < 5; i++) { const d = 46 - i * 5.5; for (const s of [-1, 1]) { const x = GX * d + GZ * s * 3.6, z = GZ * d - GX * s * 3.6; b.box('darkstone', x, b.g(x, z) - 0.3, z, 0.5, 2.2, 0.5, { color: 0x1c1820 }); b.cloth(x, b.g(x, z) + 0.6, z + 0.3, 0.45, 1.1, i % 2 ? 0x8a1a14 : 0x6a1410); if (i % 2 === 0) b.torch(x + 0.8, z, 0.3, b.g(x + 0.8, z), 0xff5020); } }
    // bones of things that tried the climb
    for (const [x, z] of [[-28, 14], [10, 28], [26, 8], [-8, -28]] as const) { const g = b.g(x, z); for (let i = 0; i < 3; i++) b.beam('bone', [x + i, g, z + i * 0.4], [x + i + 0.6, g + 1.4 - i * 0.3, z + i * 0.4 - 1], 0.25, { color: shade(0xb8ac98, 1 - i * 0.1) }); }
    b.lair(24, 14, 'golem', 1, { level: 22 }); b.lair(-6, -29, 'golem', 1, { level: 23 }); b.lair(8, 27, 'wisp', 3, { level: 20 });
    b.spot('patrol', 0, 28); b.spot('patrol', -28, 0); b.spot('patrol', 28, 0);
  },
});
