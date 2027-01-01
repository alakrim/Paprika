import { defineLocation } from '../location';
import { shade } from '../builder';
import { TAU } from '../../core/math';

// The Sunken Choir: a cathedral that went down into the Drown with its doors open. The clerestory walls still
// stand a stride above the water; the apse windows still light at dusk, and nobody has been inside to light them.

const W = -1.2; // water
const STONE = 0x8a9088, DARK = 0x545a58, MOSS = 0x4a6440, ROOF = 0x3a5458, GREEN = 0x58e8b0, BLUE = 0x58a8ff, RED = 0xff5a68, AMBER = 0xffb840;

export default defineLocation({
  id: 'sunken-choir',
  tagline: 'A flooded stone cathedral in the Drown whose apse windows glow at dusk without a keeper.',

  terrain(t) {
    t.lake(0, -1, 40, 4.5, W, 0.12);
    // shore islets
    t.sculpt(3, 45, 8, (_x, _z, old, d) => (d < 5 ? -0.55 : Math.max(old, -0.55 - (d - 5) * 0.4)));
    t.paint(3, 45, 6, 'moss', 0.3);
    t.paintFn(0, 0, 55, (x, z, d) => (d > 42 && Math.sin(x * 0.23) + Math.cos(z * 0.31) > 0.7 ? 'mud' : null));
  },

  build(b) {
    const Y = -0.5; // walkway height
    const stone = (i: number) => shade(STONE, 0.86 + ((i * 7) % 5) * 0.06);

    // ---------------------------------------------------------------- nave walls (walkable clerestory)
    for (const s of [-1, 1]) {
      for (let i = 0; i < 12; i++) {
        const z = 22 - i * 3.8;
        b.box('stone', s * 10, -7, z, 2.6, 7 + Y, 3.85, { walk: true, color: stone(i), fixed: true });
        if (i % 3 === 0) { b.box('darkstone', s * 11.8, -7, z, 1.4, 7.6, 1.6, { color: DARK }); b.part('pyramid', 'darkstone', s * 11.8, 0.6, z, 1.6, 1.4, 1.8, { color: DARK }); }
      }
      // tall lancet bays standing on the outer edge of the wall
      for (let i = 0; i < 9; i++) {
        const z = 20 - i * 4.6, broken = (s > 0 && (i === 2 || i === 3 || i === 7)) || (s < 0 && (i === 5 || i === 6));
        const x = s * 11;
        if (broken) { b.box('stone', x, Y, z - 2, 0.8, 1.2 + (i % 3), 0.9, { color: stone(i) }); continue; }
        b.part('arch', 'stone', x, Y, z, 4.7, 8.5 - (i % 4 === 1 ? 1.4 : 0), 0.8, { yaw: Math.PI / 2, color: stone(i + 2), solid: false });
        b.box('stone', x, Y, z + 2.3, 0.9, 9.2, 0.9, { color: stone(i + 1) });
        b.part('pyramid', 'slate', x, 8.7, z + 2.3, 1.1, 2.2, 1.1, { color: ROOF, solid: false });
        b.box('moss', x, 7.9 - (i % 4 === 1 ? 1.4 : 0), z, 1, 0.3, 3.4, { color: MOSS, solid: false, ghost: true });
      }
      // flying buttresses into the water
      for (const z of [15, 6, -4]) { if (s > 0 && z === 6) continue; b.beam('stone', [s * 17, W - 2, z], [s * 14.5, 4.5, z], 1.1, { color: DARK, solid: true }); b.beam('stone', [s * 14.5, 4.4, z], [s * 11.2, 6.8, z], 0.7, { color: STONE }); }
    }
    // transverse ribs overhead, one snapped
    const rib = (z: number, whole: boolean) => {
      for (const s of [-1, 1]) {
        b.beam('stone', [s * 10.6, 7.4, z], [s * 7, 11.2, z], 0.85, { color: STONE });
        if (whole || s < 0) b.beam('stone', [s * 7, 11.1, z], [s * 3.2, 13.2, z], 0.75, { color: stone(1) });
        if (whole) b.beam('stone', [s * 3.3, 13.1, z], [0, 13.8, z], 0.7, { color: STONE });
      }
      if (whole) b.sphere('gold', 0, 13.5, z, 0.55, { color: 0xb89848, solid: false });
    };
    rib(17.7, true); rib(8.5, false); rib(-0.7, true); rib(-9.9, false);
    // a surviving stretch of roof over the western bays
    for (let z = 19; z > 0; z -= 4.6) b.beam('slate', [-11.2, 8.9, z], [-5, 12.9, z], 4.3, { color: shade(ROOF, z % 9 > 4 ? 1.1 : 0.9), thick2: 0.3 });

    // ---------------------------------------------------------------- the west front and its two towers
    for (const s of [-1, 1]) b.box('stone', s * 6.5, -7, 25, 8, 7 + Y, 3.4, { walk: true, color: STONE });
    for (const s of [-1, 1]) { b.box('stone', s * 6, Y, 25.6, 3.4, 11, 1.4, { color: stone(3) }); b.statue(s * 3.4, 26.2, 3.2, 'whitestone', 0, s < 0 ? 'orb' : 'broken'); }
    b.part('arch', 'stone', 0, Y - 0.2, 25.6, 9, 10.5, 1.5, { color: stone(1) });
    b.part('gable', 'stone', 0, 10, 25.6, 16, 4.8, 1.4, { color: STONE, solid: false });
    b.part('ring', 'whitestone', 0, 9.2, 26.4, 4.2, 4.2, 0.8, { color: 0xc8ccc0, solid: false });
    b.part('cyl', 'glass', 0, 11.2, 26.2, 3.4, 0.14, 3.4, { pitch: Math.PI / 2, glow: true, color: BLUE, ghost: true });
    b.light(0, 10, 29, BLUE, 1.2, 16, { night: true });
    // the standing tower: the landmark
    b.tower(-14, 24, { r: 3.6, h: 23, square: true, color: 0x7e867e, top: 'spire', roofColor: ROOF, lit: GREEN });
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) b.part('pyramid', 'slate', -14 + sx * 3.4, 22.8, 24 + sz * 3.4, 1.4, 5, 1.4, { color: ROOF, solid: false });
    b.box('gold', -14, 39, 24, 0.2, 3, 0.2, { solid: false }); b.box('gold', -14, 40.8, 24, 1.4, 0.2, 0.2, { solid: false });
    // the fallen tower: its spire lies in the lake
    b.box('stone', 14, -7, 24, 7, 13, 7, { color: DARK, fixed: true });
    for (const [x, z, h] of [[11.2, 21.2, 4], [16.8, 21.2, 2], [16.8, 26.8, 5], [11.2, 26.8, 1.5]] as const) b.box('stone', x, 6, z, 1.6, h, 1.6, { color: stone(x | 0) });
    b.part('pyramid', 'slate', 25, -1.2, 20, 7, 15, 7, { roll: -1.45, yaw: 0.4, color: shade(ROOF, 0.9), solid: false });
    // nest and prize in the broken stump: a climb of fallen blocks from the west wall end
    for (let i = 0; i < 12; i++) { const top = Y + (i + 1) * 0.55, x = 9.4 + Math.max(0, i - 3) * 0.62, z = 16.6 + Math.min(i, 3) * 1.05; b.box('stone', x, top - 0.6, z, 1.5, 0.6, 1.3, { walk: true, solid: false, color: stone(i), yaw: i * 0.3 }); }
    b.box('darkwood', 14, 6, 23.8, 4.8, 0.2, 7.2, { walk: true, solid: false });
    b.chest(15, 25, 4, { y: 6.2 });
    b.spot('lore', 13, 23, { title: 'Bell ringer\'s slate', text: 'They hauled the low bell away by night to keep it dry among the fen folk. Her sister stayed behind in the belfry under the water, and still hums at slack tide.' }, 6.2);

    // ---------------------------------------------------------------- transepts: drowned roofs
    for (const s of [-1, 1]) {
      b.part('gable', 'slate', s * 18.5, W - 1.4, -17, 14, 5.2, 10, { color: ROOF, solid: false });
      b.part('gable', 'stone', s * 26, W - 0.5, -17, 10.6, 5.6, 1.2, { yaw: Math.PI / 2, color: STONE, solid: false });
      b.part('ring', 'whitestone', s * 26.7, 0.2, -17, 2.6, 2.6, 0.6, { yaw: Math.PI / 2, color: 0xc8ccc0, solid: false });
      b.box('gold', s * 26, 3.4, -17, 0.18, 1.6, 0.18, { solid: false });
      b.box('glow', s * 25.2, W + 0.4, -17, 0.2, 1.4, 1.4, { night: true, color: AMBER, ghost: true });
      b.light(s * 27, 1, -17, AMBER, 0.6, 9, { night: true });
    }

    // ---------------------------------------------------------------- chancel and apse
    b.box('stone', 0, -7, -26, 19, 7 + Y, 14, { walk: true, color: 0x767c76, fixed: true });
    b.box('marble', 0, Y, -27, 9, 0.3, 8, { walk: true, color: 0x98a098 });
    const glass = [GREEN, BLUE, RED, AMBER, BLUE, GREEN, RED];
    for (let i = 0; i < 7; i++) {
      const a = Math.PI + (i - 3) * 0.42, x = Math.sin(a) * 10.5, z = -24 + Math.cos(a) * 10.5;
      b.part('arch', 'stone', x, Y, z, 4.4, 12 - Math.abs(i - 3) * 0.8, 1, { yaw: a, color: stone(i), solid: false });
      b.box('glow', x * 1.02, Y + 1.6, -24 + (z + 24) * 1.02, 2.2, 6.6 - Math.abs(i - 3) * 0.6, 0.15, { yaw: a, night: true, color: glass[i], ghost: true });
      for (const k of [-1, 1]) b.box('stone', x + Math.cos(a) * k * 2.2, -5, z - Math.sin(a) * k * 2.2, 0.9, 17.5 - Math.abs(i - 3) * 0.8, 0.9, { color: stone(i + 1) });
      if (i % 2 === 1) b.light(x * 0.8, 3.5, -24 + (z + 24) * 0.8, glass[i], 0.9, 11, { night: true });
    }
    b.part('dome', 'slate', 0, 11.6, -31.5, 7, 4, 7, { color: ROOF, solid: false });
    // altar
    b.box('marble', 0, Y + 0.3, -29.5, 3.4, 1.2, 1.4);
    b.part('crystal', 'glow', 0, Y + 1.6, -29.5, 0.6, 1.4, 0.6, { glow: true, color: GREEN, solid: false });
    b.light(0, 2.8, -29, GREEN, 1.5, 16, { flicker: 0.12 });
    for (const s of [-1, 1]) { b.torch(s * 2.6, -29.5, 1.6, Y + 0.3, GREEN); b.spot('pray', s * 1.2, -27.5, {}, Y + 0.3); }

    // the stair down: a stone collar holding the water back
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; if (i === 0 || i === 1 || i === 11) continue; b.box('darkstone', Math.sin(a) * 3.1, Y, -21 + Math.cos(a) * 3.1, 1.7, 1.3, 0.6, { yaw: a, color: DARK }); }
    b.cyl('darkstone', 0, Y, -21, 2.5, 0.06, { walk: true, color: 0x0e1214 });
    b.part('ring', 'rune', 0, Y - 0.1, -21, 4, 1.2, 4, { glow: true, color: GREEN, solid: false });
    b.door(0, -22.2, 'drowned-vault', 'Descend into the Drowned Vault', 0);
    b.arrive(0, -18.2, 'drowned-vault', 0);

    // ---------------------------------------------------------------- ways across the water
    const drum = (x: number, z: number, r = 1.05, top = Y) => b.cyl('stone', x, -6, z, r, 6 + top, { walk: true, color: stone((x * 3 + z) | 0) });
    // shore causeway to the west door
    for (const [x, z] of [[2.6, 40], [1.2, 37.9], [2.1, 35.8], [0.4, 33.8], [1.1, 31.7], [0, 29.7], [0, 27.8]] as const) drum(x, z, 1.15);
    // the nave: a fallen colonnade, the middle way
    for (const [x, z] of [[0, 22.8], [-0.6, 21], [0.3, 19.2], [-0.2, 17.3]] as const) drum(x, z);
    b.beam('marble', [-0.3, Y - 0.5, 16.6], [1.4, Y - 0.5, 8], 1.7, { shape: 'cyl', color: 0xa8b0a4 });
    for (let i = 0; i < 8; i++) b.box('marble', -0.2 + i * 0.22, Y - 0.14, 16.2 - i * 1.1, 1.5, 0.16, 1.2, { walk: true, solid: false, color: 0xa8b0a4 });
    for (const [x, z] of [[1.6, 6.6], [0.6, 5], [-0.8, 3.6], [-0.4, 1.8], [0.7, 0.2], [0, -1.6], [-1, -3.2], [-0.3, -5], [0.8, -6.6], [0.3, -8.4], [-0.2, -10.3], [0, -12.2], [0, -14.1], [0, -16], [0, -18]] as const) drum(x, z);
    // drums out to each side wall
    for (const s of [-1, 1]) for (let k = 1; k <= 5; k++) drum(s * (k * 1.7), s < 0 ? 22 : -5, 0.95);
    // the other drowned columns, not for standing on
    for (const x of [-5.5, 5.5]) for (let i = 0; i < 7; i++) { const z = 17 - i * 4.6, h = ((i * 3 + (x > 0 ? 2 : 0)) % 5) * 1.3; b.cyl('marble', x, -6, z, 0.75, 6 + Y + h, { color: 0x98a096 }); if (h > 3) b.box('marble', x, Y + h, z, 2, 0.4, 2, { color: 0xb0b8ac, solid: false }); }
    // northwest causeway: where the fen path arrives
    for (let i = 0; i <= 11; i++) { const u = i / 11, x = -27 + u * 18 + Math.sin(i * 2) * 0.4, z = -39 + u * 12; drum(x, z, 1.25); }
    b.shrine(5, 46, 'The Sunken Choir');
    b.campfire(-1, 46);
    b.npc(-2.5, 44.5, { name: 'Diver Maud Osprey', role: 'porter', race: 'human', lines: ['There\'s gold leaf still clinging to the choir stalls down there. Brought up a saint\'s bronze hand once, felt it warm in my palm, and dropped it straight back.', 'Those stained glass panes in the apse light themselves every dusk, though nobody\'s wading out to trim oil lamps.', 'Cross over on the fallen nave column, and mind the slick moss on the stone.', 'The fen grandmother swears her dry bell hums at night, and you can feel the choir flags humming under your boots too.'] });

    // ---------------------------------------------------------------- secrets, wraiths, reeds
    // behind the apse, a ledge only visible from the far side
    b.box('stone', 0, -4, -35.5, 5, 4 + Y, 3, { walk: true, color: DARK });
    for (const [x, z] of [[9.5, -32.5], [7, -34.8], [4.4, -35.8]] as const) drum(x, z, 1.1);
    b.chest(-1, -36, 3, { hidden: true, y: Y });
    b.spot('lore', 1.2, -35.5, { title: 'Scratched on the outer wall', text: 'The Precentor bolted something inside the reliquary and opened the river sluice himself. The flood did not come from the sky.' }, Y);
    // the half-sunk confessional on the west transept
    b.box('plank', -16, -2, -6, 3, 2 + Y, 3, { walk: true, color: 0x4a3828 });
    for (const [x, z, s] of [[-17.4, -6, 0], [-16, -7.4, 1]] as const) b.box('darkwood', x, Y, z, s ? 3 : 0.2, 2.2, s ? 0.2 : 3);
    for (const x of [-14.4, -13.2, -12.1]) drum(x, -6, 1);
    b.chest(-16.6, -6.6, 2, { y: Y });
    b.boat(12, 40, 0.7, 0.9, undefined, W + 0.05); b.boat(-22, 8, -0.3, 0.8, undefined, W + 0.05);
    for (const [x, z] of [[-34, -24], [33, -8], [-32, 16], [20, 36], [-8, -40], [30, 30]] as const) { b.sphere('glow', x, 0.2, z, 0.26, { glow: true, color: GREEN, solid: false, ghost: true }); b.light(x, 0.3, z, GREEN, 0.7, 9, { flicker: 0.4 }); }
    for (const [x, z] of [[-20, -30], [22, 6], [-26, 30], [18, -34], [-36, -8]] as const) { b.grave(x, z, 0.4); b.box('stone', x, -3.5, z, 1.6, 3, 0.5, { roll: 0.2, color: DARK }); }
    for (let i = 0; i < 40; i++) { const a = b.rng.range(0, TAU), d = b.rng.range(42, 52), x = Math.sin(a) * d, z = Math.cos(a) * d; if (Math.hypot(x - 3, z - 45) < 11 || Math.hypot(x + 27, z + 39) < 8) continue; b.tree(b.rng.pick(['willow', 'dead', 'cypress', 'willow'] as const), x, z, b.rng.range(0.8, 1.3)); }
    b.lair(0, -10, 'wraith', 3, { level: 11, radius: 5 });
    b.lair(-10, 10, 'skeleton', 3, { level: 9, radius: 3 });
    b.lair(-2, 44, 'crab', 2, { level: 6, radius: 6 });
  },
});
