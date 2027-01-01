import { shade } from '../builder';
import type { Pt } from '../builder';
import { defineLocation } from '../location';
import type { MatName } from '../materials';

// Saltmere, the merchants' republic. A low town cut by three canals, a harbour guarded by the
// Tallyman - a verdigris colossus who stands astride the sea gate holding the only lamp that matters.
//   Gilt Hill (W)      the Syndics, above the smell
//   Scale Island (SW)  the fish market
//   Bonded Quay (SE)   warehouses and cranes
//   North Side         chapel, taverns, the square
//   the Ropewalk (NE)  where people are cheaper than hemp

const WL = -3.2; // sea level, relative to the city
const GL = -1.7; // street level of the low town
const coast = (x: number) => (x > -35 && x < 15 ? 33 : 54 + Math.sin(x * 0.08) * 2.5);
const CANALS: [Pt, Pt, number][] = [
  [[-6, -46], [-6, 38], 10],
  [[-42, -5], [89, -5], 9],
  [[44, -5], [44, 62], 9],
];
const HILL = { x: -68, z: -20, r: 25, h: 4.6 };

export default defineLocation({
  id: 'saltmere',
  tagline: 'Three canals, bonded warehouses, and a bronze colossus tallying every hull out of port.',
  settlement: { faction: 'salt', pop: 44, races: { human: 9, durn: 2, sylfen: 2, fenling: 3, gorrak: 1, ashen: 1 }, wealth: 5, yields: { fish: 4, cloth: 2, food: 1, gems: 1 } },

  terrain(t) {
    t.flatten(0, -10, 96, GL, 18);
    // the sea, and the harbour basin bitten out of the town
    t.sculpt(0, 20, 215, (x, z, h) => (z > coast(x) ? Math.min(h, WL - 1.3 - Math.min(3, (z - coast(x)) * 0.12)) : h));
    // the Auren slides past the east wall into the bay
    t.river([[44, -122], [78, -78], [100, -40], [112, 0], [124, 40], [140, 90], [160, 150]], 22, 2.2, WL);
    t.plateau(HILL.x, HILL.z, HILL.r, HILL.h, 2.5, 0.05);
    for (const [a, c, w] of CANALS) {
      const len = Math.hypot(c[0] - a[0], c[1] - a[1]), ux = (c[0] - a[0]) / len, uz = (c[1] - a[1]) / len;
      t.sculpt((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, len / 2 + w, (x, z, h) => {
        const u = (x - a[0]) * ux + (z - a[1]) * uz, v = Math.abs((x - a[0]) * uz - (z - a[1]) * ux);
        return u > -0.5 && u < len + 0.5 && v < w / 2 ? Math.min(h, WL - 1.4) : h;
      });
    }

    // pavements
    t.paintFn(0, -10, 100, (x, z) => {
      if (z > coast(x)) return 'gravel';
      if (z > coast(x) - 9) return 'flagstone';
      if (x > 50 && z < -13) return t.rng.chance(0.25) ? 'mud' : 'dirt';
      // paved inside the walls: a town with no room for lawns
      return x > -92 && x < 86 && z > -80 + Math.max(0, Math.abs(x + 10) - 40) * 0.6 ? (t.rng.chance(0.07) ? 'dirt' : 'gravel') : null;
    });
    t.paintRect(-8, -68, 46, 22, 'flagstone');
    t.paintRect(-27, 15, 28, 28, 'flagstone');
    t.paintRect(18, 15, 32, 28, 'plank');
    t.paintFn(HILL.x, HILL.z, HILL.r - 1, (x) => (x > HILL.x - 4 && x < HILL.x + 30 ? 'tile' : 'meadow'));
    // streets
    for (const s of [
      [[52, -68], [38, -60], [14, -66], [-14, -66], [-40, -56], [-70, -58]],
      [[-6, -66], [-8, -50]],
      [[14, -66], [16, -38], [14, -14], [16, 4], [22, 28]],
      [[-18, -62], [-22, -38], [-22, -14], [-24, 4], [-30, 24], [-48, 34], [-88, 40]],
      [[-40, -20], [-30, -18], [-22, -16]],
      [[16, -14], [36, -15], [58, -18], [84, -6], [88, 4]],
      [[-22, 4], [-12, 6]],
      [[2, 6], [14, 4], [36, 6]],
      [[52, 6], [70, 16], [84, 40]],
      [[52, -16], [62, -40], [52, -68]],
    ] as Pt[][]) t.road(s, 4.5, 'cobble', false);
    t.road([[-72, -60], [-86, -69], [-96, -76]], 4, 'path', false);
  },

  build(b) {
    const PAINT = [0x2e7a78, 0xc89038, 0xa8452e, 0xd8c8a0, 0x4a6a96, 0x6a8a4a, 0xb8685a, 0x8a6a8a];
    const ROOF = [0x46586a, 0x8a3428, 0x3a4a58, 0x7a4430];
    /** the Saltmere house: tall, narrow, painted, with a stepped gable to the street */
    const tall = (x: number, z: number, yaw: number, w: number, d: number, floors: number, col: number, roof = ROOF[b.rng.int(0, 3)]) => {
      b.at(x, z, yaw, () => {
        const h = floors * 2.6, rh = w * 0.62;
        b.box('plaster', 0, -0.8, 0, w, h + 0.8, d, { color: col });
        b.part('gable', 'slate', 0, h, -0.25, d - 0.4, rh, w + 0.4, { yaw: Math.PI / 2, color: roof, solid: false });
        for (let i = 0; i < 4; i++) b.box('plaster', 0, h + (rh / 4) * i, d / 2 - 0.2, w * (1 - i * 0.26), rh / 4 + 0.25, 0.45, { color: col, solid: false });
        b.box('whitestone', 0, h + rh + 0.2, d / 2 - 0.2, 0.6, 0.5, 0.6, { solid: false });
        for (let f = 1; f <= floors; f++) b.box('whitestone', 0, f * 2.6 - 0.15, d / 2 + 0.02, w + 0.1, 0.18, 0.12, { solid: false });
        b.box('darkwood', -w * 0.22, 0, d / 2 + 0.03, 1.3, 2.1, 0.12, { ghost: true, color: 0x2e2018 });
        for (let f = 0; f < floors; f++) for (const s of [-1, 1]) {
          if (f === 0 && s < 0) continue;
          if (b.rng.chance(0.82)) b.box('glow', s * w * 0.24, f * 2.6 + 0.9, d / 2 + 0.02, 0.75, 1.15, 0.1, { night: true, color: 0xffba62, ghost: true });
        }
        b.box('glow', -w / 2, 3.6, 0, 0.1, 1, 0.8, { night: true, color: 0xffba62, ghost: true });
        b.box('wood', 0, h + rh * 0.45, d / 2 + 0.4, 0.16, 0.16, 1.1, { solid: false });
      });
    };
    const lantern = (x: number, z: number, color = 0xffb050, h = 2.4) => {
      const y = b.g(x, z);
      b.box('metal', x, y, z, 0.1, h, 0.1, { solid: false, color: 0x2c3034 });
      b.box('glow', x, y + h, z, 0.34, 0.44, 0.34, { night: true, color, solid: false });
    };
    const fish = (x: number, y: number, z: number, yaw: number) => { b.part('sphere', 'scale', x, y, z, 0.18, 0.16, 0.7, { yaw, color: b.rng.pick([0x8aa0a8, 0x9ab0a0, 0xb8a890]), solid: false }); b.part('pyramid', 'scale', x - Math.sin(yaw) * 0.45, y, z - Math.cos(yaw) * 0.45, 0.06, 0.18, 0.28, { yaw, color: 0x6a8088, solid: false }); };

    // ================================================================ quays: canal walls, harbour walls, bollards
    for (const [a, c, w] of CANALS) {
      const len = Math.hypot(c[0] - a[0], c[1] - a[1]), ux = (c[0] - a[0]) / len, uz = (c[1] - a[1]) / len, yaw = Math.atan2(ux, uz);
      for (let u = 2; u < len - 0.5; u += 4) for (const s of [-1, 1]) {
        const x = a[0] + ux * u + uz * s * (w / 2 + 0.2), z = a[1] + uz * u - ux * s * (w / 2 + 0.2);
        // leave the junctions open
        if (CANALS.some(([p, q, ww]) => (p !== a) && x > Math.min(p[0], q[0]) - ww / 2 && x < Math.max(p[0], q[0]) + ww / 2 && z > Math.min(p[1], q[1]) - ww / 2 && z < Math.max(p[1], q[1]) + ww / 2)) continue;
        if (z > coast(x) + 1) continue;
        b.box('stone', x, WL - 2.4, z, 1.6, GL - WL + 2.46, 4.05, { yaw, color: shade(0x7a7c7a, b.rng.range(0.9, 1.08)) });
        if (b.rng.chance(0.16)) b.box('darkwood', x, GL, z, 0.3, 0.55, 0.3, { solid: false });
        if (b.rng.chance(0.14)) b.box('moss', x - uz * s * 0.82, WL - 0.2, z + ux * s * 0.82, 0.1, b.rng.range(0.5, 1.1), 2.4, { yaw, ghost: true, color: 0x3e5a34 });
      }
    }
    for (let x = -96; x < 96; x += 4.5) {
      if (Math.abs(x - 44) < 6 || Math.abs(x + 35) < 2.5 || Math.abs(x - 15) < 2.5) continue;
      const z = coast(x) - 0.4;
      b.box('stone', x, WL - 3, z, 4.6, GL - WL + 3.06, 1.8, { color: shade(0x707270, b.rng.range(0.9, 1.1)) });
      if (Math.floor(x / 4.5) % 2 === 0) b.cyl('darkwood', x, GL, z, 0.22, 0.6, { solid: false });
    }
    for (const x of [-35.6, 15.6]) for (let z = 34; z < 54; z += 4) b.box('stone', x, WL - 3, z + 1, 1.8, GL - WL + 3.06, 4.1, { color: shade(0x707270, b.rng.range(0.9, 1.1)) });

    // ================================================================ THE TALLYMAN - colossus of the sea gate
    const bronze = 0x4e8a78, dark = 0x376a5e, gold = 0xc8a040;
    const M: MatName = 'metal';
    const CZ = 84;
    for (const s of [-1, 1]) {
      // breakwaters you can walk out along
      const p: Pt = [s * 39, 51], q: Pt = [s * 23, 80];
      const L = Math.hypot(q[0] - p[0], q[1] - p[1]), yaw = Math.atan2(q[0] - p[0], q[1] - p[1]);
      b.box('stone', (p[0] + q[0]) / 2, WL - 4, (p[1] + q[1]) / 2, 6, GL - WL + 4.02, L + 3, { yaw, walk: true, color: 0x6e706c });
      for (let i = 0; i < 9; i++) b.part('rock', 'darkstone', p[0] + (q[0] - p[0]) * (i / 9) + s * 4.2, WL - 1.4, p[1] + (q[1] - p[1]) * (i / 9) + 1.5, 3.2, 2.2, 3, { yaw: i, solid: false });
      lantern((p[0] + q[0]) / 2 + s * 2.2, (p[1] + q[1]) / 2, 0xffa040);
      // foot plinth, foot, shin, knee, thigh
      b.box('stone', s * 22, WL - 4, CZ, 11, GL - WL + 4.04, 11, { walk: true, color: 0x84867e });
      b.box('stone', s * 22, GL, CZ, 8, 1.2, 8, { walk: true, color: 0x94968c });
      b.box(M, s * 21.5, -0.5, CZ + 0.8, 4.6, 2, 7, { color: dark });
      b.beam(M, [s * 21.5, 0.5, CZ], [s * 14, 11.5, CZ], 3.4, { shape: 'taper', color: bronze, solid: true });
      b.beam(M, [s * 8, 20.5, CZ], [s * 14.5, 11, CZ], 3, { shape: 'taper', thick2: 3.4, color: bronze });
      b.sphere(M, s * 14.2, 11.2, CZ, 2.3, { color: dark, solid: false });
      for (const y of [3, 7.5]) b.part('cyl', M, s * (21.5 - y * 0.68), y, CZ, 4, 0.5, 4, { roll: s * 0.6, color: gold, solid: false });
    }
    // hips, skirt, torso, head
    b.box(M, 0, 19, CZ, 19, 3.6, 6, { color: dark, solid: false });
    for (let i = -4; i <= 4; i++) b.box(M, i * 2.1, 15.2 + Math.abs(i) * 0.35, CZ + 2.9, 1.7, 4.6, 0.5, { color: i % 2 ? bronze : dark, solid: false });
    b.box(M, 0, 21.8, CZ + 3.1, 19.2, 1, 0.3, { color: gold, ghost: true });
    b.part('taper', M, 0, 34.5, CZ, 14.5, 12.5, 7, { roll: Math.PI, color: bronze, solid: false });
    b.part('cyl', M, 0, 29.5, CZ + 3.4, 3.6, 0.6, 3.6, { pitch: Math.PI / 2, color: gold, solid: false });
    for (const s of [-1, 1]) b.sphere(M, s * 7.6, 33, CZ, 2.8, { color: dark, solid: false });
    b.cyl(M, 0, 34.4, CZ, 1.6, 1.8, { color: dark, solid: false });
    b.sphere(M, 0, 38.6, CZ, 3, { color: bronze, solid: false });
    b.part('taper', M, 0, 35.2, CZ + 1.3, 2.8, 3, 2, { roll: Math.PI, color: dark, solid: false }); // beard
    b.dome(M, 0, 39.6, CZ, 3.3, 2.6, { color: dark, solid: false });
    for (let i = 0; i < 7; i++) { const a = -1.5 + i * 0.5; b.part('pyramid', 'gold', Math.sin(a) * 3.1, 40.6, CZ + Math.cos(a) * 3.1, 0.8, 2.6, 0.5, { yaw: a, pitch: 0.4, solid: false }); }
    for (const s of [-1, 1]) b.box('glow', s * 1.1, 38.9, CZ + 2.75, 0.7, 0.35, 0.2, { night: true, color: 0x9ae8d0, ghost: true });
    // the raised arm and its lamp
    b.beam(M, [7.8, 33, CZ], [15, 36.5, CZ], 2.8, { shape: 'taper', color: bronze });
    b.beam(M, [15, 36.5, CZ], [16.5, 45.5, CZ], 2.2, { shape: 'taper', color: bronze });
    b.sphere(M, 16.6, 46.2, CZ, 1.6, { color: dark, solid: false });
    b.cyl('gold', 16.6, 47.2, CZ, 2.6, 0.6, { solid: false });
    for (let i = 0; i < 6; i++) b.box('gold', 16.6 + Math.sin(i * 1.047) * 2.2, 47.8, CZ + Math.cos(i * 1.047) * 2.2, 0.25, 4, 0.25, { solid: false });
    const lamp = b.part('crystal', 'glow', 16.6, 47.8, CZ, 2, 3.2, 2, { glow: true, color: 0xffd078, solid: false });
    b.part('cone', 'gold', 16.6, 51.8, CZ, 4.8, 2.4, 4.8, { solid: false });
    b.light(16.6, 49.5, CZ, 0xffc870, 3.2, 60, { part: lamp, flicker: 0.25 });
    // the other hand rests on a harbour-master's staff: a tally stick notched for every ship lost
    b.beam(M, [-7.8, 33, CZ], [-14.5, 28, CZ + 1], 2.8, { shape: 'taper', color: bronze });
    b.beam(M, [-14.5, 28, CZ + 1], [-20.5, 27, CZ + 2], 2.2, { shape: 'taper', color: bronze });
    b.cyl('darkwood', -21, -0.5, CZ + 3, 0.75, 42, { color: 0x4a3624 });
    for (let i = 0; i < 9; i++) b.box('gold', -21, 8 + i * 3.1, CZ + 3.6, 1.5, 0.28, 0.5, { ghost: true });
    b.cloth(-18.6, 34, CZ + 3, 4.4, 7, 0x1e6a72);
    b.light(-17, 8, CZ + 6, 0x60d8c0, 1.1, 20, { night: true });
    b.light(17, 8, CZ + 6, 0x60d8c0, 1.1, 20, { night: true });
    b.lore(-22, 80.5, 'Graven on the left heel', '"He counts what sails out and what sails home, and the difference belongs to him." Chalked below in a fresher hand: "Door in the right heel. Knock thrice and ask for credit."');
    b.chest(25, 87, 4, { hidden: true, y: GL + 1.2 });
    b.box('darkwood', 22, GL + 1.2, CZ - 3.9, 1.4, 2.2, 0.2, { ghost: true, color: 0x1a3a34 });

    // ================================================================ piers and ships
    const pier = (x: number, z0: number, len: number, w = 3.6) => {
      b.box('plank', x, GL - 0.25, z0 + len / 2, w, 0.25, len, { walk: true, solid: false, color: 0x6a5034 });
      for (let z = z0 + 1; z < z0 + len; z += 4) for (const s of [-1, 1]) b.box('darkwood', x + s * (w / 2 - 0.2), WL - 2.5, z, 0.32, GL - WL + 2.6, 0.32, { solid: false });
      lantern(x + w / 2 - 0.3, z0 + len - 0.5, 0xffc060, 1.8);
      b.spot('work', x, z0 + len - 3, { job: 'fisher' }); b.spot('dock', x, z0 + len - 2);
    };
    pier(-23, 29, 28); pier(9, 29, 21, 3); pier(-60, 53, 26); pier(-82, 52, 20, 3); pier(62, 49, 29); pier(82, 51, 18, 3);
    b.ship(-15.5, 56, 0.03, 0xc8b890, WL + 0.5, 0.95);
    b.ship(-53, 70, 0, 0x8a3a2a, WL + 0.5, 1.05);
    b.ship(69.5, 70, -0.05, 0x2e6a74, WL + 0.5, 1);
    b.ship(2, 108, 1.25, 0xb8ac94, WL + 0.5, 0.9);
    for (const [x, z, y, s, sail] of [[2, 41, 0.3, 1, 0], [11, 46, -0.3, 0.9, 1], [-30, 46, 0.2, 0.8, 0], [-66, 64, 0.1, 1, 1], [56, 66, -0.1, 0.9, 0], [78, 60, 3.2, 1, 1], [-6, 26, 0.05, 0.85, 0], [-6, -30, 3.14, 0.8, 0], [28, -5, 1.57, 0.85, 0], [60, -5, 1.62, 0.8, 0], [44, 24, 0, 0.9, 0], [112, 24, 0.4, 1, 1]] as const) b.boat(x, z, y, s, sail ? 0xb0a080 : undefined, WL + 0.3);
    for (const x of [-23, -60, 62]) { const z = x === -23 ? 38 : 58; b.barrel(x + 1, z, GL); b.barrel(x + 1.1, z + 0.8, GL); b.crate(x - 1.1, z + 3, 0.8, GL); }

    // ================================================================ bridges
    b.bridge([-13.5, -52], [1.5, -52], { w: 4, hump: 0.6 });
    b.bridge([-13.5, -31], [1.5, -31], { w: 3.2, mat: 'plank', hump: 0.9 });
    b.bridge([-14, 6], [2, 6], { w: 5, hump: 1.2, lamps: true, color: 0x8e8a80 });
    b.bridge([16, -13], [16, 3], { w: 5, hump: 1.1, lamps: true, color: 0x8e8a80 });
    b.bridge([-22, -12.5], [-22, 2.5], { w: 4.5, hump: 1.1, color: 0x8e8a80 });
    b.bridge([61, -13], [61, 3], { w: 3, mat: 'plank', hump: 0.8 });
    b.bridge([36, 6], [52, 6], { w: 4, hump: 1.2, lamps: true });
    b.bridge([36, 30], [52, 30], { w: 3.4, hump: 1.4 });
    b.bridge([36, 51], [52, 51], { w: 4, mat: 'plank', hump: 0.7 });
    // the Salt Bridge and the north bridge over the river
    b.bridge([92, 4], [132, 6], { w: 5.5, mat: 'stone', hump: 2.2, lamps: true });
    b.bridge([54, -70], [86, -86], { w: 4.6, mat: 'plank', hump: 1.4 });

    // ================================================================ walls and gates
    const wc = 0x8a8c84;
    const wall = (p: Pt[]) => b.wall(p, { h: 5.5, t: 2, color: wc });
    wall([[-93, 50], [-95, 4], [-96, -38], [-80, -56]]);
    wall([[-66, -68], [-34, -86], [6, -88], [44, -78]]);
    wall([[60, -60], [74, -42], [84, -18], [87, -8]]);
    wall([[88, 14], [91, 32], [93, 50]]);
    for (const [x, z] of [[-94, 49], [-96, -38], [-34, -86], [6, -88], [74, -42], [93, 50]] as const) b.tower(x, z, { r: 3, h: 9, color: wc, top: 'cone', roofColor: 0x2e6a6a, roofMat: 'tile', flag: 0x1e6a72 });
    b.gate(-73, -62, -2.5, { color: wc, banner: 0x1e6a72, top: 'cone', roofMat: 'tile', roofColor: 0x2e6a6a, w: 5, h: 7 });
    b.gate(52, -68, 2.45, { color: wc, banner: 0x1e6a72, top: 'cone', roofMat: 'tile', roofColor: 0x2e6a6a, w: 5, h: 7 });
    b.gate(88, 3, Math.PI / 2, { color: wc, banner: 0x1e6a72, top: 'cone', roofMat: 'tile', roofColor: 0x2e6a6a, w: 5.5, h: 7 });

    // ================================================================ GILT HILL
    const hh = HILL.h;
    b.stairs(-37.5, -19, Math.PI / 2, 6, 12, hh - GL, 'whitestone', GL, 0xcfc8b4);
    b.stairs(-57, 11, 0, 3.5, 12, hh - GL, 'whitestone', GL, 0xcfc8b4);
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2, R = HILL.r + 1.4, x = HILL.x + Math.sin(a) * R, z = HILL.z + Math.cos(a) * R;
      if ((x > HILL.x + 20 && Math.abs(z + 19) < 5.5) || (z > HILL.z + 20 && Math.abs(x + 57) < 4.4)) continue;
      b.box('whitestone', x, GL - 1, z, 4.7, hh - GL + 1.05, 2.4, { yaw: a, color: shade(0x9a968a, b.rng.range(0.92, 1.06)) });
      b.box('whitestone', x + Math.sin(a) * 1, hh, z + Math.cos(a) * 1, 4.7, 0.6, 0.35, { yaw: a, color: 0xd8d2c0 });
    }
    // the Counting Hall: a colonnade under a green copper dome
    b.house({ x: -76, z: -23, yaw: Math.PI / 2, w: 14, d: 13, use: 'hall', h: 5, wall: 'marble', frame: null, roof: 'dome', roofMat: 'tile', roofColor: 0x3a8a74, roofH: 7, base: 'marble', lit: 0xffd890 });
    b.cone('gold', -76, 17, -23, 0.5, 3.4, { solid: false });
    b.part('ring', 'gold', -76, 19.6, -23, 2.6, 2.6, 1.5, { solid: false });
    for (let i = -2; i <= 2; i++) if (i) b.pillar(-68, -23 + i * 2.7, 5.4, 0.4, 'marble');
    b.box('marble', -68, hh + 5.4, -23, 1.6, 0.7, 12.4, { solid: false });
    b.npc(-72, -23, { name: 'Syndic Orsolo Brast', role: 'ruler', color: 0x1e5a68, lines: ['Saltmere is a republic of ledgers: one silver mark, one voice in the Counting Hall.', 'Ushkar buys our hemp rope by the hundredweight. How their buyers knot it afterward falls outside our charter.', 'The Seat at Vael Auren owes our banks four thousand marks. My clerks send polite reminders every quarter.', 'Stock has been vanishing from the bonded warehouse without a broken seal, which points to either a spare key or a tunnel below.'], quest: 'Find who is skimming the bonded warehouse.' });
    // two mansions and a clipped garden with a secret
    b.house({ x: -64, z: -37, yaw: 0.15, w: 10, d: 7, floors: 2, wall: 'whitestone', frame: null, roof: 'hip', roofMat: 'tile', roofColor: 0x2e6a6a, base: 'marble' });
    b.house({ x: -57, z: -5, yaw: Math.PI, w: 9, d: 7, floors: 2, use: 'shop', wall: 'plaster', wallColor: 0xc89038, roof: 'hip', roofMat: 'tile', roofColor: 0x8a3428, sign: 0xd8a838 });
    b.house({ x: -48, z: -34, yaw: -0.5, w: 7, d: 6, floors: 2, wall: 'plaster', wallColor: 0x8a6a8a, roof: 'gable', roofMat: 'slate' });
    b.fence([[-88, -12], [-88, 0], [-74, 1], [-72, -4]], 1.6, 'hedge');
    b.fence([[-83, -12], [-83, -5], [-76, -5], [-76, -10]], 1.6, 'hedge');
    b.fence([[-88, -12], [-85, -13]], 1.6, 'hedge');
    b.chest(-78, -8, 3, { hidden: true });
    b.fountain(-60, -21, 0.65);
    for (const [x, z] of [[-90, -18], [-86, -34], [-52, -14], [-50, -4], [-70, -4], [-52, -27]] as const) b.tree('cypress', x, z, 0.75);
    for (const [x, z] of [[-49, -23], [-49, -15], [-66, -12], [-56, 2]] as const) lantern(x, z, 0xffd890, 2.8);
    b.npc(-58, -17, { name: 'Lady Caspia Vell', role: 'merchant', race: 'sylfen', shop: 'magic', lines: ['My family holds a third share in that bronze colossus, mostly the lamp arm and the harbour duties.', 'My shipmaster swears the keeper at Gull Light still trims the wick at dusk, though the town buried him last autumn.', 'Take the left turn past the clipped yew hedges, darling, or perhaps the right. My late husband never came back out to tell me which.'] });

    // ================================================================ SCALE ISLAND - the fish market
    for (const [x, z, c] of [[-34, 10, 0x2e6a74], [-22, 10, 0xc87838]] as const) {
      for (const a of [-1, 1]) for (const d of [-1, 1]) b.box('wood', x + a * 4.6, GL, z + d * 2.6, 0.3, 3.4, 0.3);
      b.part('gable', 'tile', x, GL + 3.4, z, 10.6, 2.2, 7, { color: c, solid: false });
      for (const off of [-2.4, 2.4]) {
        b.box('plank', x + off, GL, z, 3.4, 0.9, 1.6, { color: 0x6a5238 });
        for (let i = 0; i < 6; i++) fish(x + off - 1.3 + i * 0.5, GL + 0.92, z + b.rng.range(-0.3, 0.3), b.rng.range(-0.5, 0.5));
        b.spot('market', x + off, z - 1.6, { goods: 'food' }); b.spot('work', x + off, z - 1.6, { job: 'merchant' });
      }
    }
    for (const [x, z, y, c] of [[-35, 20, 0, 0x2a5a8a], [-28.5, 20.5, 0.06, 0xa83828], [-17, 19, -0.1, 0x6a8a3a], [-36, 27, Math.PI, 0xc8a040]] as const) b.stall(x, z, y, c, 'food');
    // nets drying, the gutting block, gulls' feast
    for (const z of [25, 29]) { for (const x of [-20, -13]) b.box('wood', x, GL, z, 0.16, 2.4, 0.16); b.beam('rope', [-20, GL + 2.4, z], [-13, GL + 2.4, z], 0.07); b.cloth(-16.5, GL + 0.5, z, 6, 1.9, 0x5a6458, { mat: 'rope' }); }
    b.barrel(-13, 13); b.barrel(-13.2, 14.2); b.barrel(-40, 15); b.crate(-39, 24, 0.9); b.cart(-41, 5, 1.3, 'crates');
    for (let i = 0; i < 14; i++) fish(-27 + b.rng.range(-2, 2), GL + 0.05, 27 + b.rng.range(-1.5, 1.5), b.rng.range(0, 6));
    for (const [x, z] of [[-40, 9], [-28, 15.5], [-13, 22], [-31, 30]] as const) lantern(x, z, 0xffa040, 3);
    b.npc(-28, 14.5, { name: 'Mother Gannet', role: 'merchant', race: 'fenling', shop: 'general', lines: ['Fresh cod and plaice off the morning smack! Still twitching in the basket!', 'Fish coming in past the lighthouse have grown swollen and big eyed, staring straight up through the nets.', 'The Tallyman keeps a bolted door inside his heel. I watched a Syndic slip through it before dawn.', 'Corsairs sell me salted cod at half Gullhook rates, and I never ask which cove they dried it in.'] });
    b.house({ x: -47, z: 19, yaw: Math.PI / 2, w: 11, d: 9, floors: 2, use: 'tavern', wall: 'plaster', wallColor: 0x4a6a96, roof: 'gable', roofMat: 'slate', sign: 0x9ab0c8, lit: 0xffa848 });
    b.npc(-40, 21, { name: 'Old Hollis', role: 'innkeeper', lines: ['Welcome to the Drowned Ledger. Drink to the hulls that didn\'t make the bar.', 'A ship built out of salvaged wrecks drops anchor in a cove east of here on new moons.', 'Deckhands claim they hear a choir singing out in the western marsh, though most men hear strange things past their fourth mug of rum.'] });
    // west waterfront
    for (const [x, z, w, f] of [[-58, 39, 6, 3], [-65, 39.5, 6.5, 2], [-72.5, 39, 6, 3], [-80, 39.5, 6.5, 2], [-87.5, 39, 6, 2]] as const) tall(x, z, Math.PI, w, 7, f, PAINT[b.rng.int(0, 7)]);
    for (const [x, z, y] of [[-46, 44, 0], [-68, 47, 0], [-86, 46, 0]] as const) lantern(x, z + y, 0xffb050);
    b.house({ x: -82, z: 24, yaw: 0, w: 8, d: 7, floors: 2, wall: 'plaster', wallColor: 0x2e7a78, roof: 'gable', roofMat: 'slate' });
    b.house({ x: -70, z: 25, yaw: 0.1, w: 7, d: 6, wall: 'plaster', wallColor: 0xb8685a, roof: 'gable', roofMat: 'tile' });
    b.well(-70, 15);
    tall(-85, 13, Math.PI / 2, 6, 6, 2, PAINT[1]); tall(-44, 31, Math.PI / 2, 5.5, 6, 2, PAINT[3]);

    // ================================================================ BONDED QUAY - warehouses and cranes
    const warehouse = (x: number, z: number, w: number, d: number, col: number, roof: number) => {
      b.house({ x, z, yaw: -Math.PI / 2, w: d, d: w, h: 4.4, use: 'store', wall: 'brick', wallColor: col, roof: 'gable', roofMat: 'slate', roofColor: roof, frame: 'darkwood', roofH: 3.6 });
      b.box('darkwood', x - w / 2 - 0.6, GL + 4.6, z, 1.4, 0.22, 0.22, { solid: false });
      b.cyl('rope', x - w / 2 - 1.2, GL + 2.4, z, 0.04, 2.2, { ghost: true });
      b.crate(x - w / 2 - 1.2, z, 0.8, GL + 2.3);
    };
    warehouse(27, 12, 11, 9, 0x8a4a36, 0x3a4450);
    warehouse(28, 24, 12, 9, 0x6a4a40, 0x46505e);
    warehouse(56.5, 16, 10, 9, 0x94563a, 0x3a5458);
    warehouse(57, 30, 10, 10, 0x7a4234, 0x46505e);
    const crane = (x: number, z: number, yaw: number) => b.at(x, z, yaw, () => {
      b.cyl('darkwood', 0, -0.2, 0, 0.35, 7.5);
      b.beam('darkwood', [0, 5.2, -1.6], [0, 9, 4.6], 0.36);
      b.beam('rope', [0, 7.4, 0], [0, 9, 4.6], 0.08); b.beam('rope', [0, 9, 4.6], [0, 3.6, 4.6], 0.06);
      b.box('plank', 0, 2.5, 4.6, 1.2, 1.1, 1.2, { solid: false });
      b.part('ring', 'wood', 0, 0.1, -0.7, 3, 3, 1.6, { yaw: Math.PI / 2, solid: false });
      b.spot('work', 0, -2, { job: 'porter' });
    });
    crane(19, 29, -0.2); crane(32, 49, 0.3); crane(55, 49, -0.1); crane(-44, 49, -0.4);
    for (let i = 0; i < 24; i++) { const x = b.rng.range(19, 37), z = b.rng.range(33, 47); if (i % 3 === 0) b.barrel(x, z); else if (i % 3 === 1) b.crate(x, z, b.rng.range(0.6, 1.3)); else b.sacks(x, z); }
    b.crate(34, 18, 1.2); b.crate(34, 19.4, 0.9); b.crate(34.6, 16.6, 0.8);
    b.chest(35, 20.5, 2, { hidden: true });
    b.lore(27, 12, 'A loose flagstone', 'A ledger kept in cipher, matching names against prices. The final entry reads: Twelve from the Ropewalk, by night lighter, bound for the chain.');
    b.spot('guard', 22, 6); b.spot('guard', 52, 24);
    b.npc(21, 34, { name: 'Tarrek Longload', role: 'porter', race: 'gorrak', lines: ['I haul the heavy bales and the clerks mark the tallies, and guess whose back pays for it.', 'My clan camps beyond the red canyons, and they\'d burn these quays to the waterline if they saw what ships out at night.', 'Some of the locked crates in bay three breathe when you set them down.'], quest: 'Stop the night boat before it sails for the chain.' });
    b.npc(56, 45, { name: 'Factor Imre', role: 'merchant', shop: 'black', lines: ['Every barrel on this quay is bonded, stamped, and taxed, save the small parcels tucked inside my coat.', 'Smugglers run a sea cavern beneath the wreck town, though only low tide lets a skiff clear the arch.'] });
    tall(76, 17, -Math.PI / 2, 6, 7, 2, PAINT[5]); tall(77, 28, -Math.PI / 2 - 0.1, 7, 7, 3, PAINT[0]); tall(70, 41, Math.PI, 6, 6, 2, PAINT[2]);
    b.house({ x: 66, z: 9, yaw: 0, w: 7, d: 5.5, use: 'barracks', wall: 'stone', roof: 'gable', roofMat: 'slate', frame: null });

    // ================================================================ NORTH SIDE - square, chapel of tides, taverns, tall houses
    b.fountain(-4, -68, 0.8, 'whitestone');
    b.shrine(8, -72, 'Saltmere, Chapel Square');
    b.house({ x: -28, z: -75, yaw: 0, w: 10, d: 13, use: 'temple', h: 4.2, wall: 'whitestone', frame: null, roof: 'gable', roofMat: 'slate', roofColor: 0x2e5a68, lit: 0x90e0d8 });
    b.tower(-37, -73, { r: 2.4, h: 17, mat: 'whitestone', top: 'dome', roofMat: 'tile', roofColor: 0x3a8a74, lit: 0x90e0d8, flag: 0x1e6a72 });
    b.npc(-28, -66.5, { name: 'Tide Mother Sefa', role: 'priest', color: 0x2a6a72, lines: ['We toll the low bell at ebb water so those lost at sea may know which way the shore lies.', 'In the western marsh an entire stone choir stands waist deep in brackish water, and the tide still beats time between the piers.', 'The Tallyman stood watch over this bay before the Republic was chartered. We merely scraped off the barnacles and set our stamp on the plinth.'] });
    b.stall(-12, -60, 0, 0x6a2a6a, 'cloth'); b.stall(4, -59.5, 0, 0x2a6a4a, 'potion'); b.stall(-18, -72, Math.PI / 2, 0xa85828, 'metal'); b.stall(12, -61, -0.2, 0xc8a040, 'cloth');
    b.house({ x: 26, z: -74, yaw: -0.15, w: 12, d: 9, floors: 2, use: 'tavern', wall: 'plaster', wallColor: 0xc89038, roof: 'hip', roofMat: 'tile', sign: 0xa83828 });
    b.house({ x: 26, z: -52, yaw: -Math.PI / 2, w: 8, d: 7, use: 'smith', wall: 'stone', roof: 'gable', roofMat: 'slate', sign: 0x8b9099 });
    b.house({ x: -32, z: -48, yaw: Math.PI / 2, w: 8, d: 7, floors: 2, use: 'alchemist', wall: 'plaster', wallColor: 0x6a8a4a, roof: 'gable', roofMat: 'slate', sign: 0x78b848 });
    b.npc(20, -52, { name: 'Ferro Ironkettle', role: 'smith', race: 'durn', shop: 'smith', weapon: 'hammer', lines: ['Ship anchors, cargo hooks, and boarding cutlasses. Never leg irons; take that trade down the alley.', 'Sea salt pits good steel faster than rust. Keep your blade oiled or buy a new one next month.', 'The northern Durn holds smelt cleaner iron than any merchant on this quay cares to admit.'] });
    b.npc(-6, -63, { name: 'Beggar King Mallow', role: 'beggar', color: 0x6a5a40, lines: ['Spare a copper mark for an uncrowned king of the cobbles?', 'The square fountain gives the only free drink in Saltmere, and the Syndics are drafting a tax on it.', 'Take two lefts and a right inside the hilltop hedge maze. You owe me a drink if you walk out.'] });
    // rows of painted houses along the north streets and canals
    const rows: [number, number, number, number, number, number][] = [
      // x, z, yaw, w, d, floors
      [-14.5, -43, Math.PI / 2, 6, 6, 3], [-14.5, -22.5, Math.PI / 2, 5.5, 6, 2], [-30, -35, Math.PI / 2, 6, 7, 3], [-30, -27, Math.PI / 2, 5.5, 7, 2], [-33, -12, 0, 6, 5, 3], [-40, -40, 0.3, 5.5, 6, 2],
      [3.6, -43, -Math.PI / 2, 6.5, 6, 2], [3.6, -36, -Math.PI / 2, 5.5, 6, 3], [3.6, -23, -Math.PI / 2, 6, 6, 3], [3.6, -15.5, -Math.PI / 2, 5.5, 6, 2],
      [25, -38, -Math.PI / 2, 6, 7, 3], [25.5, -31, -Math.PI / 2, 5.5, 7, 2], [25, -23.5, -Math.PI / 2, 6, 7, 3], [34, -23, 0, 6, 6, 2], [41, -23.5, 0, 6.5, 6, 3],
      [-9, -79, 0, 6.5, 6, 3], [-1.5, -79.5, 0, 6, 6, 2], [13, -80, 0, 6, 6, 3], [38, -68, -0.5, 6, 6, 2],
      [-48, -66, 0.3, 6, 6, 2], [-56, -63, 0.15, 5.5, 6, 3], [-44, -50, Math.PI + 0.3, 6, 6, 2],
      [-13.5, 17, Math.PI / 2, 5, 5.5, 2], [6, 17, -Math.PI / 2, 6, 6, 3], [6, 24, -Math.PI / 2, 5, 6, 2],
    ];
    rows.forEach(([x, z, y, w, d, f], i) => tall(x, z, y, w, d, f, PAINT[(i * 3 + (i >> 2)) % 8]));
    // washing and lamps across the back canal
    for (const z of [-40, -20]) { b.beam('rope', [-11.5, 4.6, z], [0.5, 4.2, z], 0.05); for (let i = 0; i < 5; i++) b.cloth(-9 + i * 2, 3.1, z, 1, 1.1, b.rng.pick([0xd8d0c0, 0xa84838, 0x4a7a8a, 0xc8a048])); }
    for (const [x, z] of [[11, -46], [19, -20], [-19, -44], [-26, -56], [8, -56], [-46, -55], [34, -63], [19, -66], [-17, -3], [21, 1], [38, -13], [11, 26], [72, -14], [-10, -12]] as const) lantern(x, z, 0xffb858);
    b.well(14, -46); b.well(-24, -20);

    // ================================================================ THE ROPEWALK
    // two long open sheds where rope is spun out a hundred paces
    for (const [z, c] of [[-31, 0x5a4a36], [-45, 0x4e4438]] as const) {
      for (let x = 50; x <= 70; x += 5) for (const s of [-1, 1]) b.box('wood', x, GL, z + s * 2, 0.22, 2.9, 0.22);
      b.part('gable', 'thatch', 60, GL + 2.9, z, 22, 1.5, 5, { color: c, solid: false });
      for (let i = -1; i <= 1; i++) b.beam('rope', [50, GL + 1.3, z + i], [70, GL + 1.3, z + i], 0.12);
      b.part('cyl', 'wood', 49, GL + 0.2, z, 2.2, 0.4, 2.2, { roll: Math.PI / 2, solid: false });
      b.spot('work', 54, z + 1.6, { job: 'artisan' }); b.spot('work', 66, z - 1.6, { job: 'artisan' });
      for (const x of [52, 68]) b.part('ring', 'rope', x, GL, z + 3, 1.5, 1.5, 3, { pitch: Math.PI / 2, solid: false });
    }
    const shack = (x: number, z: number, yaw: number, w: number, d: number) => b.at(x, z, yaw, () => {
      const c = b.rng.pick([0x5e4a36, 0x4a4a40, 0x6e5a40, 0x56443a]), h = b.rng.range(2.2, 3);
      b.box('plank', 0, -0.4, 0, w, h + 0.4, d, { color: c });
      b.part('box', 'plank', 0, h, 0, w + 0.6, 0.16, d + 0.8, { pitch: b.rng.range(0.1, 0.24), color: b.rng.pick([0x6a3a2a, 0x3a5458, 0x5a4a30]), solid: false });
      if (b.rng.chance(0.45)) b.box('plank', 0.4, h + 0.15, -0.6, w * 0.6, 1.8, d * 0.55, { color: shade(c, 1.2), solid: false });
      b.box('darkwood', 0.4, 0, d / 2, 0.95, 1.8, 0.1, { ghost: true, color: 0x221810 });
      if (b.rng.chance(0.65)) b.box('glow', -w * 0.28, 1.1, d / 2, 0.45, 0.5, 0.1, { night: true, ghost: true, color: 0xff8c38 });
    });
    for (const [x, z, y, w, d] of [[47, -55, 0.4, 4.5, 4], [56, -56, -0.2, 5, 3.6], [66, -53, 0.7, 4, 4], [72, -36, -1.3, 4.5, 3.5], [75, -27, -1.7, 4, 4], [50, -21, 3.3, 5, 3.5], [66, -20, 2.9, 4.5, 4], [73, -18, 3.5, 3.5, 3.5], [40, -55, 0.1, 4, 3.5], [44, -38, 1.5, 4.5, 4], [40, -44, 1.7, 3.5, 3.5], [63, -60, -0.5, 3.6, 3.4]] as const) shack(x, z, y, w, d);
    b.house({ x: 41, z: -32, yaw: Math.PI / 2, w: 6, d: 5.5, wall: 'plank', roof: 'gable', roofMat: 'thatch' });
    b.house({ x: 59, z: -23, yaw: 0, w: 6.5, d: 5, use: 'tavern', wall: 'plank', wallColor: 0x5a4434, roof: 'gable', roofMat: 'thatch', sign: 0x6a8a3a });
    b.campfire(60, -54); b.well(48, -38);
    b.npc(62, -38, { name: 'Ness the Spinner', role: 'artisan', lines: ['I pace backwards nine miles a day twisting hemp into hawser, and never leave the shed.', 'My younger sister took night shift work loading a lighter last spring, and hasn\'t come home since.', 'The gentry on Gilt Hill hang bright lanterns along the stairs so their watchmen can spot us coming up.'], quest: 'Find her sister, last seen on the Bonded Quay.' });
    b.lair(70, -52, 'rat', 3, { level: 3 });
    for (const [x, z] of [[46, -48], [72, -46], [56, -18], [38, -60]] as const) lantern(x, z, 0xff8838, 2);
    // a beached hulk on the west shore with a bellyful of something
    b.at(-99, 57, 0.9, () => {
      for (let i = -3; i <= 3; i++) for (const s of [-1, 1]) b.beam('darkwood', [s * 0.4, -3.4, i * 2], [s * (3 - Math.abs(i) * 0.35), 0.6 - Math.abs(i) * 0.2, i * 2], 0.3);
      b.beam('darkwood', [0, -3.3, -7], [0, -3.3, 7], 0.6); b.beam('wood', [0, -3, 1], [3, 3.5, 3], 0.35);
    }, 0);
    b.chest(-99, 51, 3, { hidden: true });

    b.spot('patrol', -6, -66); b.spot('patrol', 14, -30); b.spot('patrol', -24, 14); b.spot('patrol', 28, 40); b.spot('patrol', -60, -20); b.spot('patrol', 56, -50);
    b.grove(['palm'], -104, -60, 8, 6, 0.8, 1.1); b.grove(['palm'], 72, -100, 6, 5, 0.8, 1);
    b.tree('palm', -20, -79, 1); b.tree('palm', 16, -57, 0.9); b.tree('palm', -88, 45, 0.9); b.tree('palm', -40, -76, 0.9);
  },
});
