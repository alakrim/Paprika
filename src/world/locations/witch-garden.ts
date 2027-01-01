import { defineLocation } from '../location';
import { shade } from '../builder';
import { TAU } from '../../core/math';

// The Witch's Garden: mushrooms the size of chapels, flowers that turn to watch, a cottage that could not
// decide on a right angle. She is perfectly pleasant. That is what people find unbearable.

const TEAL = 0x58e8c0, VIOLET = 0xb070ff, PINK = 0xff70b0, SICK = 0xb8f060, CAPRED = 0xb83a3a, STEM = 0xd8ccb4;

export default defineLocation({
  id: 'witch-garden',
  tagline: 'Sweet caps and bitter stems grow side by side in the black mulch, and only Auntie Morwen knows which is which.',

  terrain(t) {
    t.flatten(0, 0, 28, 0, 6);
    t.paint(0, 0, 32, 'moss', 0.2);
    t.paintFn(0, 0, 27, (x, z) => (Math.sin(x * 0.27 + z * 0.11) + Math.cos(z * 0.31) > 1.15 ? 'glowmoss' : Math.sin(x * 0.19 - z * 0.23) < -0.86 ? 'mud' : null));
    t.lake(13, 9, 5, 1.3, -0.35, 0.35);
    t.road([[12, 31], [6, 24], [9, 17], [2, 11], [0, 3], [-3, -3]], 1.8, 'path', false);
    t.paint(-7, -7, 6, 'dirt', 0.3);
  },

  build(b) {
    /** a huge mushroom. cap sits at height h; walk=true makes the cap a platform */
    const giant = (x: number, z: number, h: number, r: number, color: number, gill: number, o: { walk?: boolean; lean?: number; spots?: boolean; lit?: boolean } = {}) => b.at(x, z, (x * 7 + z) % 6, () => {
      const lean = o.lean ?? 0, tx = -Math.sin(lean) * h;
      b.part('taper', 'bone', 0, -0.4, 0, r * 0.55, h + 0.5, r * 0.55, { roll: lean, color: STEM });
      b.part('ring', 'bone', tx * 0.65, h * 0.65, 0, r * 0.75, r * 0.5, r * 0.75, { roll: lean, color: shade(STEM, 0.85), solid: false });
      b.cyl('mushroom', tx, h - 0.35, 0, r * 0.96, 0.35, { color: shade(color, 0.6), walk: o.walk, solid: false });
      if (o.walk) b.cyl('mushroom', tx, h - 0.05, 0, r, 0.35, { color, walk: true, solid: false });
      else b.dome('mushroom', tx, h - 0.1, 0, r, r * 0.52, { color, solid: false });
      // glowing gills
      for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; b.beam('glow', [tx + Math.sin(a) * r * 0.25, h - 0.45, Math.cos(a) * r * 0.25], [tx + Math.sin(a) * r * 0.9, h - 0.38, Math.cos(a) * r * 0.9], 0.07, { color: gill, glow: true, ghost: true }); }
      if (o.spots !== false && !o.walk) for (let i = 0; i < 9; i++) { const a = i * 2.4, q = 0.25 + (i % 4) * 0.19, y = h - 0.1 + r * 0.52 * Math.sqrt(1 - q * q); b.sphere('bone', tx + Math.sin(a) * r * q, y - 0.08, Math.cos(a) * r * q, r * 0.085, { color: 0xf0e8d8, solid: false }); }
      if (o.lit) b.light(tx, h - 1.2, 0, gill, 1.2, r * 3.4, { flicker: 0.08 });
    });

    // ---------------------------------------------------------------- the grandmother cap (landmark) and her court
    giant(-12, -15, 13, 8.5, 0x8a2a5a, VIOLET, { lean: 0.06, lit: true });
    giant(3, -18, 9.5, 5, CAPRED, PINK, { lean: -0.1, lit: true });
    giant(15, -10, 7, 4, 0x3a7a8a, TEAL, { lean: -0.16, lit: true });
    giant(-22, -2, 6, 3.6, 0xc88a30, SICK, { lean: 0.14, lit: true });
    giant(21, 1, 4.5, 2.6, CAPRED, PINK, { lean: -0.2 });
    giant(-17, 14, 5, 3, 0x6a3a9a, VIOLET, { lean: 0.1, lit: true });
    for (const [x, z, h, c] of [[-4, -22, 3, TEAL], [9, -21, 2.2, SICK], [19, -16, 2.6, PINK], [-25, 8, 2.4, TEAL], [-21, 20, 1.8, SICK], [23, 15, 2, VIOLET], [3, 20, 1.4, TEAL], [17, 20, 2.4, PINK], [-6, 9, 0.9, SICK], [7, 2, 0.7, PINK], [-13, 4, 1.2, TEAL], [24, -6, 1.6, SICK]] as const) { b.shroom(x, z, h, c); b.shroom(x + h * 0.6, z + 0.5, h * 0.38, c); b.shroom(x - 0.4, z + h * 0.6, h * 0.35, c); }

    // ---------------------------------------------------------------- the cap climb to what she keeps up high
    ([[17.6, 14.6, 0.35, 0xc88a30, SICK], [20.6, 13, 1.0, CAPRED, PINK], [21.9, 10, 1.65, 0x8a2a5a, VIOLET], [20.7, 7, 2.3, 0x3a7a8a, TEAL], [18.2, 4.9, 2.95, 0xc88a30, SICK], [16.2, 2.5, 3.6, CAPRED, PINK]] as const).forEach(([x, z, h, c, g]) => giant(x, z, h, 1.7, c, g, { walk: true, spots: false }));
    giant(15.4, -0.4, 4.2, 2.1, 0x6a3a9a, VIOLET, { walk: true, lit: true });
    b.chest(15.6, -1.2, 4, { y: 4.5 });
    b.spot('lore', 14.4, 0, { title: 'A label on a jar, left on the cap', text: 'Spores gathered beneath Ysmere. They belong to the same deep mycelium, spreading under the hills from the wood to this bog. Do not mention this to my niece.' }, 4.5);

    // ---------------------------------------------------------------- the crooked cottage
    b.at(-7, -6, 0.55, () => {
      b.building(3.2, 2.8, true, () => {
        b.box('stone', 0, -0.4, 0, 6.6, 0.55, 5.8, { walk: true, color: 0x5a6058 });
        for (const [x, z, w, d, lean] of [[0, -2.6, 6, 0.35, 0], [-2.9, 0, 0.35, 5.2, 0.07], [2.9, 0, 0.35, 5.2, -0.11], [-2, 2.6, 2.1, 0.35, 0.04], [2, 2.6, 2.1, 0.35, -0.06]] as const) b.box('plaster', x, 0.1, z, w, 3, d, { color: 0x8a8468, roll: w < 1 ? lean : 0, pitch: w > 1 ? lean * 0.5 : 0 });
        for (const x of [-3, -0.95, 0.95, 3]) b.box('darkwood', x, 0.1, 2.75, 0.3, 3.1, 0.2, { roll: x * -0.03, solid: false });
        b.beam('darkwood', [-3.1, 0.3, 2.82], [-1, 2.9, 2.82], 0.18); b.beam('darkwood', [3.1, 0.3, 2.82], [1, 2.9, 2.82], 0.18);
        // a roof like a hat that has been sat on
        b.part('hip', 'moss', 0, 2.9, 0, 7.6, 2.6, 7, { roll: 0.09, color: 0x4a6a40, solid: false });
        b.part('cone', 'thatch', 0.6, 4.7, -0.2, 4, 2.8, 3.8, { roll: -0.24, color: 0x7a6440, solid: false });
        b.part('cone', 'thatch', 1.45, 7.0, -0.2, 1.4, 2.2, 1.4, { roll: -0.75, color: 0x6a5438, solid: false });
        b.box('brick', -2, 2.8, -1.6, 0.8, 3.6, 0.8, { roll: 0.16, solid: false, color: 0x6a4038 });
        b.box('brick', -2.55, 6.2, -1.6, 0.8, 1.4, 0.8, { roll: 0.42, solid: false, color: 0x6a4038 });
        for (const [x, y] of [[-2, 1.3], [2.1, 1.7]] as const) { b.part('cyl', 'glow', x, y, 2.82, 0.9, 0.1, 0.9, { pitch: Math.PI / 2, glow: true, color: SICK, ghost: true }); }
        b.shelf(-1.6, -2.2, 0, true); b.shelf(0.2, -2.2); b.bed(2, -1.2, 0); b.table(-1.7, 0.4, Math.PI / 2);
        b.light(0, 2.2, 0, 0xc8ff80, 0.9, 7);
        b.spot('home', 0, 0, { beds: 1 });
        b.chest(2.3, -2.1, 3, { y: 0.15, hidden: true });
      });
      // cauldron on the step
      b.cyl('metal', 4.4, 0, 3.4, 0.95, 1.1, { color: 0x22252a });
      b.cyl('glow', 4.4, 1.08, 3.4, 0.8, 0.06, { glow: true, color: SICK, ghost: true });
      for (let i = 0; i < 6; i++) b.sphere('glow', 4.4 + Math.sin(i * 2) * 0.4, 1.4 + i * 0.4, 3.4 + Math.cos(i * 3) * 0.4, 0.13 - i * 0.012, { glow: true, color: SICK, solid: false, ghost: true });
      b.light(4.4, 2, 3.4, SICK, 1.1, 9, { flicker: 0.4 });
      b.spot('work', 4.4, 5, { job: 'alchemist' });
    });
    b.npc(-1, -1, { name: 'Auntie Morwen Quietanvil', role: 'alchemist', race: 'sylfen', lines: ['Would you care for chamomile tea? Take the low stool, please, because the spotted cushion belongs to a sleeping badger.', 'My nephew pours elderberry wine at the taproom in Ysmere and insists to strangers that I am merely a village rumour.', 'That broad purple cap outside is only the fruiting crown of a mycelium older than the Mother Tree itself.', 'The fenling boy brings me fresh bog myrtle every third day, and I pay him in salves that are mostly harmless when applied sparingly.', 'Ask the scarecrow his business if you like, though he has been waiting patiently on this path since before I built the cottage.'], quest: 'Bring her a glowing fungal cap from the Rootwarren so she can compare its gills with the specimen growing beside her cottage.', shop: 'alchemist' });

    // ---------------------------------------------------------------- the wrong plants
    // eye-blooms that all face the gate
    for (const [x, z, h, c] of [[4, 14, 1.8, PINK], [6.5, 13, 1.3, VIOLET], [-2, 16, 2.2, PINK], [-4, 14, 1.4, SICK], [13, 18, 1.6, VIOLET], [-11, 11, 1.9, PINK]] as const) b.at(x, z, Math.atan2(12 - x, 30 - z), () => {
      b.beam('leaf', [0, -0.1, 0], [0.25, h * 0.6, 0], 0.14, { color: 0x3a6a48 }); b.beam('leaf', [0.25, h * 0.6, 0], [0, h, 0.15], 0.11, { color: 0x3a6a48 });
      for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; b.sphere('leaf', Math.sin(a) * 0.34, h + Math.cos(a) * 0.34, 0.14, 0.17, { color: c, solid: false }); }
      b.sphere('bone', 0, h, 0.25, 0.22, { color: 0xf4f0e0, solid: false }); b.sphere('void', 0, h, 0.45, 0.09, { color: 0x101010, solid: false });
    });
    // tooth-pods
    for (const [x, z] of [[-10, 17], [11, -2], [-19, 5]] as const) b.at(x, z, x, () => {
      b.sphere('leaf', 0, 0.45, 0, 0.75, { color: 0x3a5a2c });
      b.dome('flesh', 0, 0.8, -0.2, 0.75, 0.6, { color: 0x9a3a48, roll: 0.5, solid: false });
      for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; b.cone('bone', Math.sin(a) * 0.55, 0.85, Math.cos(a) * 0.55, 0.09, 0.45, { color: 0xf0e8d0, solid: false }); }
    });
    // corkscrew vines with lantern fruit
    for (const [x, z, c] of [[7, 8, SICK], [-14, -5, PINK], [6, -8, TEAL], [-4, 22, VIOLET]] as const) {
      let px: number = x, py = b.g(x, z), pz: number = z;
      for (let i = 1; i <= 14; i++) { const a = i * 0.9, nx = x + Math.sin(a) * (1.1 - i * 0.05), ny = b.g(x, z) + i * 0.32, nz = z + Math.cos(a) * (1.1 - i * 0.05); b.beam('leaf', [px, py, pz], [nx, ny, nz], 0.2 - i * 0.01, { color: 0x4a7a50 }); px = nx; py = ny; pz = nz; }
      b.sphere('glow', px, py + 0.2, pz, 0.28, { glow: true, color: c, solid: false });
      b.light(px, py, pz, c, 0.8, 9, { flicker: 0.1 });
    }
    // beds of things, and the gate that is only an arch of briar
    b.crops(-15, -1, 6, 5, 0.4, 'pumpkin'); b.crops(9, -5, 5, 4, -0.3, 'cabbage');
    b.at(9.5, 24.5, 0.55, () => {
      for (const s of [-1, 1]) { b.beam('bark', [s * 2.2, -0.3, 0], [s * 1.7, 2.8, 0], 0.4, { solid: true }); b.beam('bark', [s * 1.7, 2.8, 0], [-s * 0.3, 4.1, 0], 0.24); for (let i = 0; i < 4; i++) b.sphere('leaf', s * (2 - i * 0.4), 1.4 + i * 0.7, 0.1, 0.4, { color: i % 2 ? 0x2a4a30 : 0x5a2a4a, solid: false }); }
      b.sphere('bone', 0, 4.3, 0, 0.32, { solid: false });
    });
    b.lore(7.6, 25.5, 'A sign, hand painted', 'Kindly leave the rootling visitors where they stand.');
    b.shrine(16, 27, "The Witch's Garden");
    // who did not heed it
    b.statue(-24, -15, 2.2, 'moss', 0.9, 'sword'); b.chest(-23, -16.5, 3, { hidden: true }); b.shroom(-24.4, -14, 1, SICK);
    for (let i = 0; i < 46; i++) { const a = b.rng.range(0, TAU), r = b.rng.range(3, 24); b.sphere('glow', Math.sin(a) * r, b.rng.range(0.5, 6), Math.cos(a) * r, 0.08, { glow: true, color: b.rng.pick([TEAL, VIOLET, PINK, SICK]), solid: false, ghost: true }); }
    for (const [x, z, c] of [[0, 4, VIOLET], [8, 17, TEAL]] as const) b.light(x, 3, z, c, 0.9, 13, { flicker: 0.05 });
    // the woods close over it
    for (let i = 0; i < 70; i++) {
      const a = (i / 70) * TAU + b.rng.range(-0.05, 0.05), r = b.rng.range(26.5, 33), x = Math.sin(a) * r, z = Math.cos(a) * r;
      if (Math.hypot(x - 11, z - 29) < 7) continue;
      b.tree(b.rng.pick(['willow', 'dead', 'shroom', 'oak', 'cypress', 'willow'] as const), x, z, b.rng.range(0.9, 1.5));
    }
    b.lair(-20, -20, 'spider', 3, { level: 7, radius: 4 });
    b.lair(22, -18, 'wisp', 3, { level: 7, radius: 5 });
  },
});
