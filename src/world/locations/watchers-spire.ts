import { defineLocation } from '../location';
import { shade } from '../builder';
import { lerp, TAU, vnoise } from '../../core/math';

// The Watcher's Spire: a mage's tower leaning out over a mountain shelf, pieces of it still hanging in the air
// where they broke off. A brass eye at the top is pointed, very carefully, at the ground.

const STONE = 0x767a8a, DARK = 0x444858, ICE = 0xa8d8f0, ARC = 0x9a78ff, BRASS = 0xc8a050, SNOW = 0xd4deea;
const LEAN_X = 0.19, LEAN_Z = -0.06; // metres of drift per metre of height

export default defineLocation({
  id: 'watchers-spire',
  tagline: 'A leaning wizard tower whose upper masonry floats in pieces above a brass lens aimed at the earth.',

  terrain(t) {
    t.flatten(0, 0, 28, 0, 8);
    t.flatten(27, -6, 9, 0, 6);
    // the mountain rising behind the shelf, and a drop to the south
    t.sculpt(0, 0, 44, (x, z, old) => {
      const back = Math.max(0, Math.min(1, (-z - 22 - x * 0.1) / 5)) * (x < 24 ? 1 : Math.max(0, 1 - (x - 24) / 6));
      return back > 0 ? lerp(old, Math.max(old, 13 + vnoise(x * 0.1, z * 0.1, 7) * 8 + Math.max(0, -z - 30) * 0.5), back) : old;
    });
    t.paintFn(0, 0, 42, (x, z) => (vnoise(x * 0.12, z * 0.12, 5) > 0.72 ? 'rock' : 'snow'));
    t.paint(0, 0, 11, 'flagstone', 0.45);
    t.road([[39, -8], [26, -4], [15, 8], [6, 11], [0, 9]], 2.8, 'gravel', false);
    t.road([[6, 11], [-10, 6], [-17, -10], [-17, -19]], 2.4, 'gravel', false);
  },

  build(b) {
    const axis = (y: number): [number, number] => [LEAN_X * y, -4 + LEAN_Z * y];
    const roll = -Math.atan(LEAN_X), pitch = Math.atan(LEAN_Z);
    const seg = (y: number, h: number, r: number, color: number, o: { solid?: boolean } = {}) => {
      const [x, z] = axis(y);
      b.part('cyl', 'stone', x, y, z, r * 2, h + 0.15, r * 2, { roll, pitch, color, fixed: true, ...o });
    };
    const band = (y: number, r: number) => { const [x, z] = axis(y); b.part('cyl', 'darkstone', x, y, z, r * 2, 0.55, r * 2, { roll, pitch, color: DARK, solid: false }); };

    // ---------------------------------------------------------------- the tower (landmark)
    b.cyl('darkstone', 0, -1, -4, 6.6, 2.2, { color: DARK });
    for (let i = 0; i < 7; i++) { seg(1 + i * 4, 4, 4.6 - i * 0.28, shade(STONE, i % 2 ? 1.06 : 0.94), { solid: i === 0 }); band(1 + i * 4 + 3.8, 4.85 - i * 0.28); }
    // windows climbing round
    for (let i = 0; i < 9; i++) { const y = 3.5 + i * 2.8, a = i * 2.2, [x, z] = axis(y), r = 4.6 - (y / 4) * 0.28; b.box('glow', x + Math.sin(a) * r, y, z + Math.cos(a) * r, 0.7, 1.4, 0.2, { yaw: a, glow: true, color: ARC, ghost: true }); }
    // the broken crown
    for (let i = 0; i < 11; i++) { const a = (i / 11) * TAU; if (i > 1 && i < 5) continue; const [x, z] = axis(29); b.part('box', 'stone', x + Math.sin(a) * 2.8, 28.8, z + Math.cos(a) * 2.8, 1.2, 1.4 + ((i * 7) % 5) * 0.8, 0.6, { yaw: a, roll: roll * 0.6, color: STONE, solid: false }); }
    // the captured light
    { const [x, z] = axis(34); const p = b.part('crystal', 'crystal', x, 31.5, z, 2.2, 5.2, 2.2, { color: ARC, glow: true, solid: false }); b.part('ring', 'gold', x, 31.8, z, 5.4, 4, 1, { spin: true, color: BRASS, solid: false }); b.light(x, 34, z, ARC, 2.2, 34, { part: p, flicker: 0.1 }); }
    // fragments that never landed
    const chunks: [number, number, number, number, number][] = [[12, 30, -6, 3.4, 0.4], [-5, 26, -2, 2.6, -0.5], [15, 22, 1, 1.8, 0.8], [-2, 33, -9, 2.2, -0.3], [10, 38, -2, 1.4, 0.6], [-9, 19, -8, 2, 0.9], [17, 34, -10, 1.2, -0.7]];
    for (const [x, y, z, s, tilt] of chunks) {
      b.part('rock', 'stone', x, y, z, s * 1.4, s, s * 1.2, { color: STONE, roll: tilt, ghost: true, solid: false });
      b.box('darkstone', x + 0.2, y + s * 0.7, z, s * 0.9, s * 0.45, s * 0.7, { color: DARK, roll: tilt, yaw: tilt, ghost: true, solid: false });
      b.sphere('glow', x, y - s * 0.6, z, 0.18, { glow: true, color: ARC, solid: false, ghost: true });
    }
    // a window that stayed in the sky, lit
    b.part('arch', 'stone', 14.5, 27, -5, 2.4, 3.2, 0.7, { roll: 0.35, color: STONE, ghost: true, solid: false });
    b.part('box', 'glow', 14.5, 27.2, -5, 1.4, 2.3, 0.12, { roll: 0.35, glow: true, color: 0xffd080, ghost: true, solid: false });
    // door at the foot, sealed by frost
    b.box('void', 0, 0, 2.3, 2, 2.8, 0.5);
    b.part('arch', 'whitestone', 0, -0.1, 2.6, 3.4, 3.8, 0.7, { color: 0x9aa0b0 });
    for (let i = 0; i < 5; i++) b.part('crystal', 'ice', -1 + i * 0.5, 0, 2.95, 0.5, 1.2 + (i % 3) * 0.6, 0.5, { color: ICE, roll: (i - 2) * 0.2, solid: false });

    // ---------------------------------------------------------------- the stair to the brass eye
    const TOP = 17;
    const n = Math.ceil(TOP / 0.34);
    let a = 0.55, last = a;
    for (let i = 0; i < n; i++) {
      const y = (TOP * (i + 1)) / n, [x, z] = axis(y), r = 6.6 - (y / TOP) * 1.1;
      a += 0.95 / r; last = a;
      b.box('darkstone', x + Math.sin(a) * r, y - 0.3, z + Math.cos(a) * r, 1.35, 0.3, 2, { yaw: a, walk: true, solid: false, color: shade(0x6a6e80, i % 2 ? 1.12 : 0.92) });
      if (i % 3 === 0) b.beam('darkstone', [x + Math.sin(a) * (r - 0.6), y - 0.3, z + Math.cos(a) * (r - 0.6)], [axis(y - 2)[0] + Math.sin(a) * 3, y - 2.4, axis(y - 2)[1] + Math.cos(a) * 3], 0.35, { color: DARK });
      if (i % 6 === 2) b.sphere('glow', x + Math.sin(a) * (r + 1.1), y + 0.9, z + Math.cos(a) * (r + 1.1), 0.14, { glow: true, color: ARC, solid: false, ghost: true });
    }
    // observation ledge
    const [ox, oz] = axis(TOP);
    const px = ox + Math.sin(last + 0.3) * 6.4, pz = oz + Math.cos(last + 0.3) * 6.4;
    b.cyl('darkstone', px, TOP - 0.45, pz, 3, 0.45, { walk: true, solid: false, color: DARK });
    b.beam('darkstone', [px, TOP - 0.45, pz], [ox + 1, TOP - 5, oz], 0.7, { color: DARK });
    // the telescope: aimed down, to the west, at the tomb door
    b.box('wood', px, TOP, pz, 0.5, 1.2, 0.5, { color: 0x4a3420 });
    b.beam('gold', [px + 1.2, TOP + 2.1, pz + 0.4], [px - 2.4, TOP + 0.9, pz - 0.8], 0.55, { color: BRASS, shape: 'cyl' });
    b.beam('gold', [px - 2.4, TOP + 0.9, pz - 0.8], [px - 3.3, TOP + 0.6, pz - 1.1], 0.8, { color: BRASS, shape: 'cyl' });
    b.spot('lore', px + 0.8, pz + 1.2, { title: 'The observer\'s last page', text: 'He sleeps lightly beneath the ice now. Through the brass lens I watched his fingers twitch against the stone. I sent riders to warn Winterwatch to keep their beacon lit, and to remind the Durn of their oath, though neither post has answered.' }, TOP);
    b.chest(px - 0.8, pz + 1.8, 4, { y: TOP });
    b.torch(px + 1.8, pz - 1.4, 1.4, TOP, ARC);

    // ---------------------------------------------------------------- the mage's yard
    // broken ring-wall
    for (let i = 0; i < 20; i++) { const q = (i / 20) * TAU; if (Math.abs(Math.sin(q)) > 0.93 || (i > 1 && i < 5) || Math.cos(q) > 0.9 || (i > 10 && i < 13)) continue; const x = Math.sin(q) * 16, z = -2 + Math.cos(q) * 16; b.box('stone', x, -0.6, z, 4.6, 1.2 + ((i * 11) % 6) * 0.5, 0.9, { yaw: q, color: shade(STONE, 0.85 + (i % 3) * 0.08) }); b.box('snow', x, 0.5 + ((i * 11) % 6) * 0.5, z, 4.2, 0.18, 1, { yaw: q, solid: false, color: SNOW }); }
    // an orrery that still turns
    b.at(12, -9, 0.4, () => {
      b.cyl('darkstone', 0, -0.3, 0, 3.2, 0.6, { walk: true });
      b.cyl('gold', 0, 0.3, 0, 0.3, 3, { color: BRASS });
      b.part('ring', 'gold', 0, 1.2, 0, 4.6, 4.6, 0.6, { spin: true, color: BRASS, solid: false });
      b.part('ring', 'metal', 0, 1.9, 0, 3.2, 3.2, 0.5, { spin: true, yaw: 1.3, color: 0x8a90a0, solid: false });
      const p = b.sphere('glow', 0, 3.6, 0, 0.55, { glow: true, color: 0xffd880, solid: false });
      b.light(0, 3.6, 0, 0xffd880, 1.1, 12, { part: p, flicker: 0.05 });
      for (const [x, y, z, r, c] of [[2.3, 3.4, 0, 0.26, 0x5a8ac8], [-1.4, 4.4, 0.6, 0.2, 0xc86a4a], [0.4, 5.1, -1.1, 0.14, 0xd8d8e0]] as const) b.sphere('stone', x, y, z, r, { color: c, solid: false });
    });
    // collapsed study, books in the snow
    b.ruin(-10, 9, 0.5, 8, 6, 2.8, 'stone', STONE);
    b.shelf(-12.2, 8.4, 2.1, true); b.table(-9, 9.5, 0.6);
    for (let i = 0; i < 9; i++) { const x = -9 + Math.sin(i * 2.6) * 3, z = 10 + Math.cos(i * 1.9) * 2.4; b.box('paper', x, b.g(x, z) + 0.02, z, 0.45, 0.1, 0.34, { yaw: i, color: [0x8a3a3a, 0x3a5a7a, 0xc8b890][i % 3], ghost: true }); }
    b.chest(-12, 11, 2);
    b.lore(-8.4, 10, 'Frozen ledger', 'Received: one glass lens ground in Vael Auren, forty sacks of circle salt, twelve bars of cold iron from Hessa\'s grandmother for the grate. Still awaiting: any relief from the council.');

    // ---------------------------------------------------------------- THE FROZEN TOMB door, cut into the mountain
    b.at(-17, -22.5, 0, () => {
      for (const s of [-1, 1]) {
        b.box('darkstone', s * 4.2, -1, 0, 2.8, 9.5, 2.6, { color: DARK });
        b.part('pyramid', 'ice', s * 4.2, 8.5, 0, 2.8, 2.6, 2.6, { color: ICE });
        b.statue(s * 3.9, 3, 4.4, 'darkstone', 0, 'sword');
        for (let i = 0; i < 4; i++) b.part('crystal', 'crystal', s * (5.6 + i * 0.7), -0.5, 0.6 + (i % 2), 0.9, 2.6 - i * 0.45, 0.9, { color: ICE, roll: -s * (0.2 + i * 0.12), glow: i < 2, solid: false });
      }
      b.box('darkstone', 0, 6.4, 0, 10.8, 1.8, 2.8, { color: shade(DARK, 1.2), solid: false });
      b.box('rune', 0, 6.8, 1.45, 5, 0.9, 0.12, { glow: true, color: 0x8ad8ff, ghost: true });
      b.box('void', 0, -0.2, -1, 5.6, 6.6, 0.4);
      for (let x = -2.6; x <= 2.7; x += 0.75) b.part('crystal', 'ice', x, 6.4, 0.9, 0.4, 1 + Math.abs(Math.sin(x * 3)) * 1.3, 0.4, { roll: Math.PI, color: ICE, solid: false });
      // the grate, bent outward from inside
      for (const s of [-1, 1]) { for (let i = 0; i < 3; i++) b.beam('rust', [s * (2.7 - i * 0.6), 0, -0.4], [s * (2.9 - i * 0.55), 5.6 - i, 0.2 + i * 0.5], 0.18); }
      b.light(0, 2.6, 1.2, 0x78c8ff, 1.3, 13, { flicker: 0.08 });
    });
    b.door(-17, -22, 'frozen-tomb', 'Descend into the Frozen Tomb', 0);
    b.arrive(-17, -18, 'frozen-tomb', 0);
    // soldiers in ice on either side of the path
    for (const [x, z, yaw] of [[-21.5, -16, 0.6], [-12.5, -15.5, -0.7], [-22.5, -10, 0.9], [-11.5, -9.5, -1.1], [-23.5, -3, 1.4]] as const) b.at(x, z, yaw, () => {
      b.part('taper', 'metal', 0, 0, 0, 0.8, 1.3, 0.55, { color: 0x5a6070 }); b.sphere('bone', 0, 1.6, 0, 0.28, { solid: false }); b.beam('steel', [0.45, 0.2, 0.2], [0.5, 2.3, 0], 0.09);
      b.part('crystal', 'glass', 0, -0.2, 0, 1.5, 2.6, 1.5, { color: 0x98d0e8, solid: false, ghost: true });
    });
    b.lore(-14.5, -17.5, 'Graven above the path', 'The host of King Aurvand, who marched out against the winter dark and returned serving it.');

    // ---------------------------------------------------------------- camp, secret, dressing
    b.shrine(20, 8, "The Watcher's Spire");
    b.campfire(17, 13);
    b.tent(21, 16, -2.2, 0x4a5a6a, 1, false);
    b.npc(16, 11.5, { name: 'Lisbet Quill', role: 'scribe', race: 'human', lines: ['I am the eighth apprentice assigned to this post; the previous seven climbed up to peer through the glass and never came back down.', 'Those broken masonry blocks have hung motionless in midair all winter, though I still pitch my tent well clear of their shadows.', 'The master did not build this tower to chart the stars. Climb the outer stair and see where the brass barrel points.', 'The old Durn oath is carved somewhere inside the Hall of Kings on a plinth bearing no ruler\'s name.'], quest: 'Climb to the brass eye and read what the Watcher saw.', shop: 'magic' });
    // behind the north-east boulders: the wizard's private cache
    b.rock(19, -20, 3.4, 'stone'); b.rock(22.5, -18.5, 2.6, 'stone'); b.rock(16, -21.5, 2.2, 'stone');
    b.chest(19.5, -23, 3, { hidden: true });
    b.crystal(21, -23.5, 1.8, ARC);
    for (const [x, z, h, c] of [[-26, 14, 3.2, ICE], [8, -20, 2.4, ARC], [-4, -21, 1.6, ICE], [30, 8, 2.8, ICE], [-28, -18, 2.6, ICE], [9, 20, 1.2, ARC]] as const) b.crystal(x, z, h, c, h > 2);
    b.rocks(-24, 22, 6, 8, 0.6, 2.4); b.rocks(10, 28, 7, 8, 0.6, 2.2); b.rocks(31, -20, 5, 6, 0.8, 2.6); b.rocks(-33, -4, 4, 6, 0.8, 2.4);
    for (const [x, z] of [[-30, 14], [-18, 28], [27, 26], [34, 4], [-34, -16]] as const) b.grove('pine', x, z, 5, 5, 0.6, 1.1);
    for (const [x, z] of [[-6, 24], [28, -12], [-28, 4]] as const) b.tree('dead', x, z, 1);
    b.lair(-26, 4, 'skeleton', 4, { level: 10, radius: 5 });
    b.lair(6, 25, 'wraith', 2, { level: 12, radius: 6 });
  },
});
