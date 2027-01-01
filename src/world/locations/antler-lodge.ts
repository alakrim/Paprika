import { defineLocation } from '../location';
import { shade } from '../builder';
import { TAU } from '../../core/math';

// The Antler Lodge. The hall is the chest of something that was never named, hides lashed between the ribs, and over the door
// a pair of antlers wider than the hall. Nobody killed it. That is the first thing they tell you, and they tell it twice.

const BONE = 0xd8ceb4, HIDE = [0x8a6a48, 0x6a5038, 0x9a8260, 0x5c4a3a], OCHRE = 0x9a5a2a, FIRE = 0xff8a3a, WOOD = 0x4e3c2a;
type V = [number, number, number];

export default defineLocation({
  id: 'antler-lodge',
  tagline: 'Lower your voice at the threshold and unlace your boots before you step inside.',
  settlement: { faction: 'free', pop: 6, races: { human: 3, gorrak: 4, fenling: 1 }, wealth: 1, yields: { food: 1.6 } },

  terrain(t) {
    t.flatten(0, 0, 31, 0, 8);
    t.paint(0, 2, 17, 'dirt', 0.4);
    t.paint(0, -4, 8, 'mud', 0.4);
    t.road([[33, 8], [20, 12], [9, 14], [0, 13]], 2.6, 'path');
    t.road([[-6, 30], [-2, 22], [0, 13], [0, 7]], 2.4, 'path');
    t.lake(-18, 8, 6, 1.3, -0.35, 0.25);
  },

  build(b) {
    const q = b.rng;
    const bone = (a: V, c: V, th: number, k = 1, solid = false) => b.beam('bone', a, c, th, { color: shade(BONE, k), shape: 'cyl', solid });
    // ------------------------------------------------------------- the ribs
    const ribs = [[-16, 6.2, 7.6], [-13, 7, 9], [-10, 7.6, 10], [-7, 7.8, 10.6], [-4, 7.6, 10.2], [-1, 7, 9.2], [2, 6.2, 8], [4.6, 5.2, 6.6]] as const;
    ribs.forEach(([z, w, h], i) => {
      for (const s of [-1, 1]) {
        const pts: V[] = [[s * w, -0.6, z], [s * w * 1.16, h * 0.34, z - 0.1], [s * w * 1.02, h * 0.68, z - 0.35], [s * w * 0.62, h * 0.93, z - 0.7], [s * w * 0.1, h, z - 1]];
        for (let k = 0; k < 4; k++) bone(pts[k], pts[k + 1], 0.95 - k * 0.17, 0.9 + ((i + k) % 3) * 0.06);
        b.box('bone', s * w, -0.4, z, 1.3, 1.1, 1.3, { yaw: i * 0.7, color: shade(BONE, 0.8), solid: true });
      }
      // hides between this rib and the next, leaving the smoke gap along the spine
      const n = ribs[i + 1];
      if (n) for (const s of [-1, 1]) {
        const A: V[] = [[s * w * 1.05, 0.2, z], [s * w * 1.14, h * 0.38, z], [s * w * 0.92, h * 0.74, z - 0.3], [s * w * 0.42, h * 0.93, z - 0.8]];
        const B: V[] = [[s * n[1] * 1.05, 0.2, n[0]], [s * n[1] * 1.14, n[2] * 0.38, n[0]], [s * n[1] * 0.92, n[2] * 0.74, n[0] - 0.3], [s * n[1] * 0.42, n[2] * 0.93, n[0] - 0.8]];
        for (let k = 0; k < 3; k++) {
          const lo: V = [(A[k][0] + B[k][0]) / 2, (A[k][1] + B[k][1]) / 2, (A[k][2] + B[k][2]) / 2], hi: V = [(A[k + 1][0] + B[k + 1][0]) / 2, (A[k + 1][1] + B[k + 1][1]) / 2, (A[k + 1][2] + B[k + 1][2]) / 2];
          const dx = hi[0] - lo[0], dy = hi[1] - lo[1], len = Math.hypot(dx, dy), c = HIDE[(i + k * 3 + (s > 0 ? 1 : 0)) % 4];
          if (k === 0 && i === 3) continue; // the side door
          b.box('leather', (lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2 - 0.05, (lo[2] + hi[2]) / 2, len + 0.15, 0.1, 3.05, { roll: Math.atan2(dy, dx), color: shade(c, q.range(0.85, 1.12)), solid: k === 0 });
          if ((i + k) % 3 === 0) b.box('cloth', (lo[0] + hi[0]) / 2 + s * 0.09, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2, len * 0.4, 0.12, 0.3, { roll: Math.atan2(dy, dx), color: OCHRE, solid: false });
        }
      }
      // vertebrae along the top
      b.part('rock', 'bone', 0, h - 0.2, z - 1, 1.5, 1.4, 1.9, { yaw: i, color: BONE, solid: false });
      b.cone('bone', 0, h + 0.9, z - 1.2, 0.35, 1.6, { pitch: -0.4, color: shade(BONE, 0.9), solid: false });
      if (n) bone([0, h + 0.3, z - 1], [0, n[2] + 0.3, n[0] - 1], 0.55);
    });
    // the tail goes where tails go
    let px = 0, py = 7, pz = -17;
    for (let i = 0; i < 9; i++) { const nx = Math.sin(i * 0.5) * i * 1.1, nz = -17 - i * 1.6 + i * i * 0.05, ny = Math.max(0.3, 7 - i * 1.05); bone([px, py, pz], [nx, ny, nz], 0.6 - i * 0.05); b.part('rock', 'bone', nx, ny - 0.4, nz, 1.1 - i * 0.08, 0.9 - i * 0.06, 1.1 - i * 0.08, { yaw: i, solid: false, color: shade(BONE, 0.85) }); px = nx; py = ny; pz = nz; }
    // skull above the door, and the antlers
    b.part('rock', 'bone', 0, 6.7, 5.6, 3.4, 2.8, 3.6, { color: BONE, solid: false });
    b.part('taper', 'bone', 0, 5.6, 7.3, 1.9, 2.3, 1.7, { pitch: Math.PI, color: shade(BONE, 0.92), solid: false });
    for (const s of [-1, 1]) {
      b.part('sphere', 'void', s * 0.85, 7.6, 7.15, 0.65, 0.6, 0.35, { ghost: true });
      const eye = b.sphere('glow', s * 0.85, 7.75, 7.2, 0.12, { glow: true, night: true, color: FIRE, solid: false }); void eye;
      const spine: V[] = [[s * 1.3, 8.8, 5.4], [s * 4.2, 11, 5], [s * 7.6, 12.2, 4.2], [s * 10.6, 14.2, 3.4], [s * 11.8, 17.4, 3]];
      for (let k = 0; k < 4; k++) bone(spine[k], spine[k + 1], 0.75 - k * 0.13, 1 - k * 0.03);
      for (const [a, dx, dy, dz] of [[1, 0.6, 4.2, 1.2], [2, -0.4, 4.6, -0.6], [2, 2.2, -1.2, 1.8], [3, -2.4, 3, 0.4], [3, 2.6, 0.8, 1.2]] as const) { const p = spine[a], m: V = [p[0] + s * dx * 0.55, p[1] + dy * 0.55, p[2] + dz * 0.55]; bone(p, m, 0.34, 0.96); bone(m, [p[0] + s * dx, p[1] + dy * 1.05, p[2] + dz], 0.18, 1.05); }
      for (let k = 0; k < 4; k++) { const x = s * (4 + k * 1.8), y = 10.6 + k * 0.6; b.box('rope', x, y - 2.2 - (k % 2), 4.8 - k * 0.4, 0.05, 2.2 + (k % 2), 0.05, { ghost: true }); b.part(k % 2 ? 'crystal' : 'rock', k % 2 ? 'bone' : 'fur', x, y - 2.7 - (k % 2), 4.8 - k * 0.4, 0.3, 0.6, 0.3, { solid: false, color: k % 2 ? BONE : HIDE[k] }); }
    }
    b.cloth(0, 2.9, 5.1, 2.4, 2.4, HIDE[1]);
    // ------------------------------------------------------------- inside: one fire and everybody round it
    b.campfire(0, -6);
    b.light(0, 3, -6, FIRE, 1.6, 20, { flicker: 0.14 });
    b.smoke(0, 9, -7);
    for (let i = 0; i < 6; i++) { const s = i % 2 ? 1 : -1, z = -12 + Math.floor(i / 2) * 4; b.box('fur', s * 4.8, 0.02, z, 2.3, 0.28, 1.3, { yaw: s * 0.2, color: HIDE[(i + 2) % 4], solid: false }); b.box('fur', s * 5.6, 0.25, z, 0.5, 0.3, 1.1, { yaw: s * 0.2, color: BONE, solid: false }); }
    b.spot('home', 0, -9, { beds: 6, use: 'barracks' });
    for (let i = 0; i < 5; i++) { const a = 1 + i; b.spot('sit', Math.sin(a) * 2.6, -6 + Math.cos(a) * 2.6); }
    b.spot('tavern', 2.4, -3); b.spot('tavern', -2.4, -3);
    b.box('wood', 0, 0, -13.6, 2.4, 0.9, 1, { color: WOOD }); for (let i = 0; i < 4; i++) b.part('rock', 'bone', -0.9 + i * 0.6, 0.9, -13.6, 0.45, 0.4, 0.55, { yaw: i, color: BONE, solid: false });
    b.lore(1.8, -12.4, 'Skulls on a bench', 'An elk skull, a badger, a jaw with double rows of teeth, and one human cranium. Each bears a scratched name; only the human skull carries a name nobody taught here.');
    b.chest(-2, -14.5, 3, { hidden: true });

    // ------------------------------------------------------------- the yard
    // carved posts for the five lessons
    const totem = (x: number, z: number, kind: number) => {
      const y = b.g(x, z);
      b.box('wood', x, y - 0.4, z, 0.75, 4.2, 0.75, { color: WOOD });
      for (let k = 0; k < 3; k++) b.box('wood', x, y + 0.8 + k * 1.1, z, 0.95, 0.24, 0.95, { color: shade(OCHRE, 0.8 + k * 0.15), solid: false });
      b.part('rock', 'wood', x, y + 3.7, z, 1.2, 1.1, 1.3, { yaw: kind, color: 0x7a5a3a, solid: false });
      for (const s of [-1, 1]) {
        if (kind === 0) b.beam('bone', [x + s * 0.3, y + 4.3, z + 0.5], [x + s * 0.75, y + 4.9, z + 0.9], 0.14, { color: BONE });
        else if (kind === 1) b.cone('wood', x + s * 0.4, y + 4.6, z, 0.2, 0.6, { color: 0x6a4a30, solid: false });
        else if (kind === 2) b.sphere('wood', x + s * 0.45, y + 4.7, z, 0.24, { color: 0x6a4a30, solid: false });
        else { bone([x + s * 0.3, y + 4.6, z], [x + s * 1.2, y + 5.5, z], 0.16); bone([x + s * 0.8, y + 5.1, z], [x + s * 0.7, y + 5.9, z], 0.1); }
      }
    };
    totem(-9, 9, 0); totem(-4, 17, 1); totem(9, 8, 2); totem(5, 19, 3);
    // the practice pen, very much repaired
    for (let i = 0; i < 16; i++) { if (i === 12) continue; const a = (i / 16) * TAU; const x = 18 + Math.sin(a) * 6, z = -4 + Math.cos(a) * 6; b.box('wood', x, b.g(x, z) - 0.3, z, 0.3, 1.9, 0.3, { color: WOOD }); b.box('wood', 18 + Math.sin(a + TAU / 32) * 6, 0.9, -4 + Math.cos(a + TAU / 32) * 6, 2.3, 0.16, 0.16, { yaw: a + TAU / 32, color: shade(WOOD, 1.2) }); }
    b.spot('work', 18, -4, { job: 'herder' }); b.spot('guard', 13, -4);
    b.yurt(-19, -10, 3.4, HIDE[2]); b.spot('home', -19, -10, { beds: 2, use: 'home' });
    b.house({ x: 20, z: 17, yaw: -Math.PI * 0.75, w: 6.5, d: 5.5, use: 'home', beds: 2, wall: 'darkwood', roofMat: 'thatch', chimney: true });
    // drying racks
    for (const [x, z, a] of [[-22, -2, 0.3], [-14, -20, 1.2], [13, -17, -0.9]] as const) b.at(x, z, a, () => { for (const s of [-1, 1]) b.box('wood', s * 2, -0.2, 0, 0.16, 2.6, 0.16, { color: WOOD }); b.box('wood', 0, 2.3, 0, 4.4, 0.12, 0.12, { solid: false }); for (let k = 0; k < 5; k++) b.box(k % 2 ? 'leather' : 'flesh', -1.5 + k * 0.75, 1 - (k % 3) * 0.12, 0, 0.5, 1.3 + (k % 3) * 0.12, 0.08, { color: k % 2 ? HIDE[k % 4] : 0x8a3a2a, solid: false }); });
    b.stall(8, 22, Math.PI, 0x6a5038, 'food'); b.stall(14, 9, -Math.PI / 2, 0x8a6a48, 'cloth'); b.stall(-11, 21, Math.PI * 0.85, 0x5c4a3a, 'potion');
    b.well(12, 2); b.shrine(-11, -2, 'The Antler Lodge');
    b.crops(-25, -20, 6, 5, 0.6, 'pumpkin'); b.spot('work', -25, -20, { job: 'farmer' }); b.spot('work', 8, 23, { job: 'hunter' }); b.spot('work', -18, 16, { job: 'hunter' });
    for (const [x, z] of [[30, 3], [30, 13]] as const) { bone([x, b.g(x, z) - 0.4, z], [x + 0.6, b.g(x, z) + 4.6, z + (z < 8 ? 1.2 : -1.2)], 0.6); b.torch(x - 0.8, 1.8, z, undefined, FIRE); }
    b.spot('gate', 31, 8); b.spot('guard', 27, 6); b.spot('guard', 27, 11);
    for (let i = 0; i < 9; i++) { const a = i * 0.7 + 3.4, x = Math.sin(a) * 29, z = Math.cos(a) * 29; b.rocks(x, z, 1.6, 2, 0.6, 1.6); }
    b.bench(4, 11, -0.4); b.bench(-6, 12, 0.5);

    b.npc(1.6, 8, { name: 'Old Vessa', role: 'herder', race: 'gorrak', color: 0x6a5038, weapon: 'none', level: 11, lines: ['Sit down by the fire and keep your hands where I can see them.', 'Boar taught me how to rush a line, wolf taught me to watch the flank, and bear taught me when to plant my heels. Took three bruised ribs before I learned bear.', 'Never strike the beast that teaches you. Plenty of lesser game roams the brush, though less every winter.', 'Some novices wander out to study the great elk and never turn back for supper. We leave the hide door unlatched in case they remember where home is.', 'The paired hunters from the Rest rode out with us once. Deer heard the first rider coming through the bracken and walked straight into the second one.'] });
    b.npc(-7, 4, { name: 'Pip of the Pen', role: 'herder', race: 'fenling', color: 0x8a8a5a, lines: ['Took a nip on my forearm this morning, right through the leather. Good lesson, though it stings like nettles.', 'You still carry town soap and tallow on your coat. Give it two days by the drying racks and the scent\'ll fade.', 'Don\'t call this hall a carcass. Vessa says the beast finished its work and gave up its ribs to keep the wind off us.', 'After midnight you hear hooves and calls out past the fence. Worst part is when one of them calls me by my own name.'] });
    b.chest(26, -20, 2, { hidden: true }); b.rocks(27, -21, 4, 6, 0.6, 2.2);
    for (const [x, z] of [[-30, -28], [30, -28], [-30, 26], [26, 30], [-4, -34]] as const) b.grove(q.chance(0.5) ? 'pine' : 'oak', x, z, 5, 5, 0.8, 1.3);
    b.tree('dead', -24, 14, 1.4);
  },
});
