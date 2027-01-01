import { shade } from '../builder';
import { defineLocation } from '../location';

// The Bone Orchard: two armies and something that flew. It lies curled round the field where it
// fell, ribs standing like a nave. White trees came up wherever anyone was buried, and they are
// very thick along one line, where the front broke.

const BONE = 0xe4dcc4;

export default defineLocation({
  id: 'bone-orchard',
  tagline: 'Rusting blades along the old battle line and white trees rooted in the dead.',

  terrain(t) {
    t.flatten(0, 0, 40, 0, 11);
    t.hill(2, 2, 24, -1.8);
    t.hill(-38, 20, 14, 4);
    t.hill(34, -30, 13, 5);
    t.paintFn(0, 0, 52, (x, z) => {
      const r = t.rng.next();
      return Math.hypot(x, z) < 26 + r * 14 ? (r < 0.42 ? 'ash' : r < 0.93 ? 'dirt' : 'drygrass') : null;
    });
    t.road([[-48, 26], [-28, 17], [-12, 13], [2, 6], [8, -6]], 2.6, 'path', false);
  },

  build(b) {
    const bn = (k = 1) => shade(BONE, k);
    const bone = (a: [number, number, number], c: [number, number, number], t: number, t2 = t * 0.7, solid = false, k = 1) => b.beam('bone', a, c, t, { thick2: t2, color: bn(k), solid, shape: 'cyl' });

    // ================================================================ THE WYRM: a curled spine, head at the north-east
    const spine: [number, number, number][] = [[20, 4.6, -12], [16, 6.6, -5], [11, 6.8, 1], [4, 7.4, 4], [-4, 7.6, 4], [-11, 6.2, 2], [-16, 4.2, -4], [-18, 2.4, -11], [-15, 1, -18], [-9, 0.3, -22], [-2, -0.1, -23], [3, -0.4, -21]];
    const at = (u: number): [number, number, number] => {
      const i = Math.min(spine.length - 2, Math.floor(u)), f = u - i, p = spine[i], q = spine[i + 1];
      return [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f, p[2] + (q[2] - p[2]) * f];
    };
    for (let u = 0; u < spine.length - 1; u += 0.34) {
      const [x, y, z] = at(u), k = u < 6 ? 1 : 1 - (u - 6) / 6.5, s = 0.45 + 1.25 * k;
      b.part('rock', 'bone', x, y - s / 2 + b.g(x, z), z, s, s * 0.85, s, { color: bn(0.94 + (Math.floor(u * 3) % 3) * 0.04), yaw: u * 2, solid: false, fixed: true });
      if (k > 0.15) bone([x, y + b.g(x, z), z], [x, y + 1.9 * k + b.g(x, z), z], 0.42 * k, 0.05);
    }
    // ribs: a nave you can walk down
    for (let i = 0; i < 9; i++) {
      const u = 0.9 + i * 0.66, [x, y, z] = at(u), [nx, , nz] = at(u + 0.1), dx = nx - x, dz = nz - z, L = Math.hypot(dx, dz), px = -dz / L, pz = dx / L;
      const k = 1 - Math.abs(i - 3.5) / 9, g = b.g(x, z), top = y + g;
      for (const s of [-1, 1]) {
        if (s > 0 && i === 6) { bone([x + 6, b.g(x + 6, z + 7) + 0.3, z + 7], [x + 2, b.g(x + 2, z + 10) + 0.2, z + 10], 0.6); continue; }
        const m1: [number, number, number] = [x + px * s * 4.6 * k, top - 0.6, z + pz * s * 4.6 * k], m2: [number, number, number] = [x + px * s * 5.8 * k, g + y * 0.45, z + pz * s * 5.8 * k], e: [number, number, number] = [x + px * s * 4.4 * k, b.g(x + px * s * 4.4 * k, z + pz * s * 4.4 * k) - 0.2, z + pz * s * 4.4 * k];
        bone([x, top, z], m1, 1 * k, 0.9 * k);
        bone(m1, m2, 0.9 * k, 0.75 * k);
        bone(m2, e, 0.75 * k, 0.3 * k, true);
      }
    }
    // wing: fingers of bone raised against the sky, rags of hide still on them
    const sh: [number, number, number] = [6, 7, 3], el: [number, number, number] = [15, 12.5, 14], wr: [number, number, number] = [9, 17, 25];
    bone([sh[0], sh[1], sh[2]], el, 1.2, 0.9); bone(el, wr, 0.9, 0.7);
    for (const [x, y, z] of [[24, 0, 30], [14, 0, 36], [2, 0, 34], [-6, 0.5, 26]] as const) {
      const m: [number, number, number] = [(wr[0] + x) / 2 + (x > 5 ? 2 : -2), 13, (wr[2] + z) / 2 + 2];
      bone(wr, m, 0.45, 0.3); bone(m, [x, b.g(x, z) + y - 0.3, z], 0.3, 0.1, true);
    }
    for (const [x, y, z, w, h] of [[14, 8.5, 29, 4, 4], [5, 10, 28.5, 3, 5]] as const) b.cloth(x, y, z, w, h, 0x4a2420, { mat: 'leather', yaw: 0.6 });
    bone([-6, 7, 3], [-14, 1.4, 12], 1.1, 0.8, true); bone([-14, 1.4, 12], [-22, 0.3, 12], 0.8, 0.3);
    // legs, clawed into the earth
    for (const [hx, hy, hz, kx, ky, kz, fx, fz] of [[11, 6, 1, 19, 4, 4, 23, 8], [-11, 5.6, 2, -15, 5, 8, -20, 6]] as const) {
      bone([hx, hy, hz], [kx, ky, kz], 1.2, 1, false, 0.95); bone([kx, ky, kz], [fx, b.g(fx, fz) + 0.6, fz], 1, 0.7, true, 0.95);
      for (const a of [-0.7, 0, 0.7]) b.beam('bone', [fx, b.g(fx, fz) + 0.7, fz], [fx + Math.sin(a + 1) * 3 * Math.sign(fx), b.g(fx, fz) - 0.2, fz + Math.cos(a + 1) * 2.4], 0.5, { shape: 'taper', color: bn(0.85) });
    }

    // ---------------- the skull, jaws open on the ground: you can walk into its mouth
    b.at(21, -16, 2.55, () => {
      const P = (shape: 'rock' | 'box' | 'taper' | 'sphere', x: number, y: number, z: number, w: number, h: number, d: number, k = 1, solid = false) => b.part(shape, 'bone', x, y, z, w, h, d, { color: bn(k), solid, fixed: true });
      P('rock', 0, 2.6, -2.5, 6.4, 4.4, 5.4, 1, false);
      P('rock', 0, 4.3, 0.2, 5, 2, 4.6, 1.05);
      // snout roof
      P('box', 0, 3.6, 3.8, 3.4, 1.1, 5.6, 0.98); P('rock', 0, 3.6, 6.8, 2.8, 1.7, 2.6, 1);
      for (const s of [-1, 1]) {
        b.sphere('char', s * 2.5, 4.3, 0.2, 0.95, { color: 0x0a0806, solid: false });
        P('taper', s * 3, -0.3, -1.6, 1.4, 4, 2, 0.92, true);
        for (let i = 0; i < 5; i++) b.part('taper', 'bone', s * (1.65 - i * 0.05), 2.1 + (i % 2) * 0.25, 1.6 + i * 1.25, 0.45, 1.6 - (i % 2) * 0.3, 0.45, { roll: Math.PI, color: bn(1.08), solid: false });
        // lower jaw lying in the grass
        bone([s * 2.8, 0.3, -1], [s * 1.6, 0.25, 7.6], 0.8, 0.45, true, 0.9);
        for (let i = 0; i < 4; i++) b.part('taper', 'bone', s * (2.35 - i * 0.25), 0.4, 1.4 + i * 1.7, 0.4, 1.3, 0.4, { color: bn(1.08), solid: false });
        // horns swept back
        bone([s * 2, 6, -3], [s * 4, 9, -7], 1, 0.6, false, 0.8); bone([s * 4, 9, -7], [s * 3.6, 10, -11], 0.6, 0.1, false, 0.75);
      }
      const h = b.sphere('glow', 0, 0.3, 0.6, 0.55, { glow: true, color: 0x9a50ff, solid: false });
      b.light(0, 1.6, 0.8, 0x9050ff, 1.2, 10, { part: h, flicker: 0.1 });
      b.chest(0, -0.4, 4, { hidden: true });
      b.lore(1.6, 2.2, 'In the mouth of the wyrm', 'A knight\'s iron gauntlet still closed round an empty hilt. Etched along the wrist cuff: We were told it had come to burn us, when it was only flying home.');
    }, b.g(21, -16));

    // ================================================================ the swords and spears
    const sword = (x: number, z: number, h: number) => {
      const lx = b.rng.range(-0.22, 0.22), lz = b.rng.range(-0.22, 0.22), g = b.g(x, z), yaw = b.rng.range(0, 3.14);
      b.beam('metal', [x, g - 0.2, z], [x + lx * h, g + h, z + lz * h], 0.16, { color: b.rng.pick([0x7a8288, 0x6a5a4a, 0x8a8a80]) });
      const gx = x + lx * h * 0.76, gz = z + lz * h * 0.76, gy = g + h * 0.76;
      b.beam('rust', [gx - Math.cos(yaw) * 0.35, gy, gz - Math.sin(yaw) * 0.35], [gx + Math.cos(yaw) * 0.35, gy, gz + Math.sin(yaw) * 0.35], 0.11);
    };
    // the old front line: a long dense row, plus stragglers
    for (let i = 0; i < 58; i++) { const u = i / 57, x = -38 + u * 66 + b.rng.range(-2, 2), z = 28 - u * 15 + Math.sin(u * 7) * 5 + b.rng.range(-3, 3); sword(x, z, b.rng.range(1, 2)); }
    for (let i = 0; i < 34; i++) { const a = b.rng.range(0, 6.28), d = b.rng.range(8, 36); sword(Math.sin(a) * d, Math.cos(a) * d * 0.8 - 2, b.rng.range(0.7, 1.6)); }
    for (let i = 0; i < 9; i++) { const x = -34 + i * 7.5 + b.rng.range(-2, 2), z = 33 - i * 1.8 + b.rng.range(-2, 2); b.box('wood', x, b.g(x, z) - 0.2, z, 0.12, 3.6, 0.12, { roll: b.rng.range(-0.15, 0.15), solid: false }); b.cloth(x + 0.5, b.g(x, z) + 2, z, 0.9, 1.3, i % 2 ? 0x2a3a6a : 0x7a1c18, { yaw: b.rng.range(-0.5, 0.5) }); }
    // the dragon-slayer's lance, still in its breast
    b.beam('wood', [8, 0, 11], [4.5, 8.6, 4.6], 0.36, { color: 0x4a3424, solid: false }); b.beam('metal', [4.5, 8.6, 4.6], [3.9, 10.1, 3.5], 0.5, { shape: 'taper' });
    b.cloth(6.8, 2.6, 9, 0.8, 1.8, 0xd8c060);

    // ================================================================ the white trees
    const whiteTree = (x: number, z: number, s: number) => {
      const g = b.g(x, z), lean = b.rng.range(-0.5, 0.5);
      const top: [number, number, number] = [x + lean * s, g + 4 * s, z + b.rng.range(-0.4, 0.4) * s];
      bone([x, g - 0.3, z], top, 0.5 * s, 0.28 * s, true, 1.08);
      for (let i = 0; i < 4; i++) {
        const a = i * 1.7 + x, m: [number, number, number] = [top[0] + Math.sin(a) * 1.4 * s, top[1] + (0.5 + (i % 2)) * s, top[2] + Math.cos(a) * 1.4 * s];
        bone(i < 2 ? top : [(x + top[0]) / 2, g + 2.4 * s, z], m, 0.22 * s, 0.1 * s, false, 1.1);
        b.part('crystal', 'glass', m[0], m[1] - 0.2, m[2], 0.35 * s, 0.6 * s, 0.35 * s, { color: 0xf0e8ff, solid: false });
        bone(m, [m[0] + Math.sin(a + 0.8) * 0.8 * s, m[1] + 0.9 * s, m[2] + Math.cos(a + 0.8) * 0.8 * s], 0.1 * s, 0.03, false, 1.1);
      }
    };
    for (const [x, z, s] of [[-26, -2, 1.2], [-30, -9, 0.8], [-24, 8, 0.9], [-33, 3, 1], [-6, 17, 0.7], [-29, -20, 1.1], [-22, -27, 0.8], [30, 4, 1.1], [33, -5, 0.8], [27, 14, 0.9], [36, 13, 1.2], [9, -30, 1], [0, -34, 0.7], [-38, 14, 0.8], [-2, -5, 0.6]] as const) whiteTree(x, z, s);
    // the Mother Tree on the western rise, the only one with red fruit
    whiteTree(-35, -16, 2.2);
    for (let i = 0; i < 7; i++) b.sphere('glow', -35 + Math.sin(i * 2.3) * 3, b.g(-35, -16) + 7 + (i % 3), -16 + Math.cos(i * 2.3) * 3, 0.2, { glow: true, color: 0xff2838, solid: false });
    b.light(-35, 8, -16, 0xff3848, 1, 14, { night: true });
    b.chest(-36.4, -17.4, 3, { hidden: true });
    b.lore(-33.5, -14, 'The Mother Tree', 'Hundreds of names carved into the pale bark, most grown shut so only your fingertips can trace them. One name is freshly cut, and red sap still beads along the letters.');
    for (const [x, z] of [[-13, 20], [20, 22], [-28, 26], [14, -28]] as const) b.grave(x, z, 3);
    for (let i = 0; i < 14; i++) { const x = b.rng.range(-30, 30), z = b.rng.range(8, 32); b.part('sphere', i % 3 ? 'rust' : 'bone', x, b.g(x, z) - 0.1, z, 0.55, 0.45, 0.55, { color: i % 3 ? 0x7a5038 : BONE, solid: false }); }
    // pale mist-lamps: wisps that never left the field
    for (const [x, z, c] of [[-24, 20, 0x90b8ff], [2, -2, 0xb090ff], [16, 20, 0x90ffc8]] as const) { const w = b.sphere('glow', x, b.g(x, z) + 1.4, z, 0.16, { glow: true, color: c, solid: false }); b.light(x, 1.8, z, c, 0.9, 10, { night: true, flicker: 0.5, part: w }); }

    // ---------------- the living
    b.shrine(-30, 17, 'The Bone Orchard');
    b.tent(-35, 27, 2.2, 0x6a6458); b.campfire(-31, 25); b.cart(-39, 24, 0.7, 'crates');
    b.npc(-29.5, 23.5, { name: 'Gleaner Wystan', role: 'hunter', weapon: 'bow', shop: 'general', lines: ['I gather brass buttons and belt buckles. Leave the swords in the turf unless you want bad dreams.', 'The Crown chronicles call this field a triumph. Walk the line and count how many white trees grow on their own flank.', 'Something pale paces the rib cage after sundown. Looks like half a soldier hunting for the rest of its armor.'] });
    b.npc(-33, -11, { name: 'Sister Amaranth', role: 'priest', lines: ['I came north to say the burial prayers over these ranks, though the dead outnumber my breath.', 'Do not break branches from the white trees for your campfires. The pale timber shrieks when flame touches it.', 'Something gleams inside the wyrm\'s open jaws, yet I have not gathered the nerve to step past its teeth.'], quest: 'Put the pale walker inside the wyrm\'s ribs to rest.' });
    b.boss(-3, 2, { name: 'The Pale Claimant', body: 'wraith', level: 17, scale: 1.8, color: 0xd8d8f0, drops: 'lance-of-the-orchard', intro: 'Between the towering ribs, a tall pale figure lifts its head and speaks in a dry rasp. "Have you brought the rest of my bones, or only more iron?"' });
    b.lair(28, 24, 'skeleton', 4, { level: 10 }); b.lair(-6, -34, 'skeleton', 3, { level: 11 });
    b.grove('dead', 36, -32, 9, 9); b.grove(['dead', 'bush'], -36, -34, 8, 6); b.grove(['dead', 'pine'], 38, 30, 8, 7);
  },
});
