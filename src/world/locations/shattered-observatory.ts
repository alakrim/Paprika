import { shade } from '../builder';
import { defineLocation } from '../location';

// The Shattered Observatory on its mesa: half a dome, three brass rings still turning on nothing,
// a lens the size of a cart wheel, and a bridge that walks out into the air toward one particular
// star and stops.

const MESA = 11;
const BRASS = 0xc89038, ROBE = 0x3a3450, PALE = 0xb8b0b8;

export default defineLocation({
  id: 'shattered-observatory',
  tagline: 'Half a marble dome perched on a mesa, with brass rings turning above a bridge into thin air.',

  terrain(t) {
    t.plateau(4, -2, 23, MESA, 3.5, 0.08);
    // the broken stair-road: a ramp up the west side
    t.sculpt(-28, 2, 24, (x, z, h) => {
      if (x < -37 || x > -12 || Math.abs(z - 2) > 3.4) return h;
      return Math.max(0, Math.min(1, (x + 37) / 23)) * MESA;
    });
    t.paintFn(0, 0, 40, (x, z) => (t.h(x, z) > MESA - 0.8 ? (t.rng.chance(0.25) ? 'grass' : 'rock') : null));
    t.road([[-41, -14], [-39, 2], [-28, 2], [-15, 2], [-7, 2]], 3.4, 'cobble', false);
  },

  build(b) {
    const G = MESA, stone = (k = 1) => shade(PALE, k);
    // ================================================================ the drum and the half dome (centre 6,-4)
    b.at(6, -4, 0, () => {
      const R = 11;
      b.cyl('marble', 0, -0.4, 0, R + 1.4, 0.8, { walk: true, color: stone(0.85) });
      // wall segments, broken open to the west and the southeast
      for (let i = 0; i < 32; i++) {
        const a = (i / 32) * Math.PI * 2, deg = (a * 180) / Math.PI;
        if (Math.abs(deg - 270) < 24) continue;
        const ruined = deg > 90 && deg < 200;
        const h = ruined ? b.rng.range(0.8, 3) : 6.5;
        b.box('marble', Math.sin(a) * R, 0.3, Math.cos(a) * R, 2.25, h, 1, { yaw: a, color: stone(0.95 + (i % 2) * 0.1) });
        if (!ruined) {
          b.box('gold', Math.sin(a) * R, 6.8, Math.cos(a) * R, 2.4, 0.4, 1.3, { yaw: a, color: BRASS, solid: false });
          if (i % 4 === 0) { b.box('char', Math.sin(a) * (R + 0.52), 2.5, Math.cos(a) * (R + 0.52), 0.7, 2.6, 0.1, { yaw: a, color: 0x141020, ghost: true }); b.box('glow', Math.sin(a) * (R + 0.56), 3, Math.cos(a) * (R + 0.56), 0.35, 1.6, 0.06, { yaw: a, night: true, color: 0x7888ff, ghost: true }); }
        }
      }
      // surviving ribs of the dome with slate still clinging, over the north and east
      for (let i = 0; i < 9; i++) {
        const a = -Math.PI * 1.3 + i * 0.29 + Math.PI * 2 * 0.0;
        const p = (e: number): [number, number, number] => [Math.sin(a + Math.PI * 1.75) * Math.cos(e) * R, 7.1 + Math.sin(e) * R * 0.85, Math.cos(a + Math.PI * 1.75) * Math.cos(e) * R];
        const full = i > 1 && i < 7;
        for (let k = 0; k < (full ? 5 : 2 + (i % 2)); k++) b.beam('gold', p(k * 0.28), p((k + 1) * 0.28), 0.34, { color: BRASS });
        if (full && i < 6) for (let k = 0; k < (i % 2 ? 3 : 4); k++) {
          const q = (e: number): [number, number, number] => [Math.sin(a + 0.145 + Math.PI * 1.75) * Math.cos(e) * R, 7.1 + Math.sin(e) * R * 0.85, Math.cos(a + 0.145 + Math.PI * 1.75) * Math.cos(e) * R];
          b.beam('slate', q(k * 0.28), q((k + 1) * 0.28), 0.14, { shape: 'box', thick2: 3 * Math.cos(k * 0.28 + 0.14), color: 0x3a4a78 });
        }
      }
      // ---------------- the orrery: three great rings and a captive sun
      b.cyl('marble', 0, 0.4, 0, 2.6, 1.2, { color: stone(1.1) });
      b.part('ring', 'gold', 0, 1.4, 0, 12, 12, 2.6, { color: BRASS, spin: true, solid: false });
      b.part('ring', 'gold', 0, 2.6, 0, 9.6, 9.6, 2.4, { color: shade(BRASS, 1.2), yaw: 1.15, spin: true, solid: false });
      b.part('ring', 'gold', 0, 7.4, -4, 8, 8, 2.2, { color: shade(BRASS, 0.85), pitch: Math.PI / 2 - 0.35, solid: false });
      const sun = b.sphere('glow', 0, 6.2, 0, 1.1, { glow: true, color: 0xffd070, solid: false });
      b.light(0, 7.4, 0, 0xffc860, 2, 24, { part: sun, flicker: 0.04 });
      for (const [r, y, a, s, c] of [[3.4, 7.4, 0.4, 0.5, 0x60a0ff], [4.6, 5.6, 2.8, 0.7, 0xff7050], [5.6, 8.2, 4.6, 0.4, 0xa0ffc0]] as const) { b.sphere('glow', Math.sin(a) * r, y, Math.cos(a) * r, s, { glow: true, color: c, solid: false }); b.beam('gold', [0, 7.3, 0], [Math.sin(a) * r, y + s, Math.cos(a) * r], 0.1); }
      // the great lens, aimed up and southeast along the bridge
      b.beam('metal', [-4, 1, -5], [1, 9.5, -0.5], 1.7, { thick2: 2.3, color: 0x6a5830 });
      b.beam('glass', [1, 9.5, -0.5], [1.35, 10.1, -0.2], 2.2, { color: 0x90c8ff });
      b.box('wood', -3.6, 0.3, -4.6, 1.6, 2, 1.6, { color: 0x4a3020 });
      // the star-reader's desk and shelves
      b.shelf(-3, 9.6, Math.PI); b.shelf(3, 9.6, Math.PI); b.shelf(8.6, 4.6, -2.05);
      b.table(4, 6); b.spot('work', 4, 5, { job: 'scribe' });
      b.lore(3.2, 6.4, 'The last page of the star log', '"Ninth night. The red point is no fixed star; it shifts against the constellations toward the mountain. Tenth night: It is falling."');
      // floor star-map
      for (let i = 0; i < 24; i++) { const a = i * 2.4, r = 3.4 + (i * 0.29) % 6.6; b.box('glow', Math.sin(a) * r, 0.41, Math.cos(a) * r, 0.22, 0.03, 0.22, { night: true, color: i % 5 ? 0x8098ff : 0xffe0a0, ghost: true }); }
      // a hatch under the orrery's plinth
      b.box('darkwood', 0, 0.42, -3.4, 1.5, 0.08, 1.5, { solid: false });
      b.chest(0, -3.4, 4, { hidden: true, y: 0.5 });
    }, G);
    b.light(6, G + 2.5, 5, 0x6878ff, 0.9, 12, { night: true });
    b.light(-6, G + 3, -4, 0x6878ff, 0.8, 10, { night: true });

    // ================================================================ the bridge to nowhere
    const dir = 0.85, sx = Math.sin(dir), cz = Math.cos(dir), x0 = 6 + sx * 12, z0 = -4 + cz * 12;
    b.at(x0, z0, dir, () => {
      for (let i = 0; i < 9; i++) {
        const z = 1.6 + i * 3.2, y = i * 0.12;
        if (i === 7) continue;
        b.box('marble', 0, y - 0.6, z, 3, 0.6, i === 6 ? 2.2 : 3.3, { walk: true, solid: false, color: stone(1 - i * 0.02), roll: i === 8 ? 0.06 : 0 });
        if (i < 6) { for (const s of [-1, 1]) { b.box('marble', s * 1.4, y, z, 0.3, 0.9, 0.3, { solid: false, color: stone(1.1) }); b.beam('gold', [s * 1.4, y + 0.9, z], [s * 1.4, y + 1.02, z + 3.2], 0.14); } }
        if (i % 2 === 0 && i < 6) b.part('taper', 'marble', 0, y - 7 - (i < 2 ? 5 : 0), z, 1.8, 6.4 + (i < 2 ? 5 : 0), 1.8, { roll: Math.PI, color: stone(0.75), solid: false, fixed: true });
      }
      for (const [x, y, z, s] of [[1.8, -2, 27, 1.2], [-2.2, 1.6, 30, 0.8], [0.6, 3.4, 33, 0.6], [2.8, 0, 35, 0.4]] as const) b.part('rock', 'marble', x, y, z, s, s * 0.7, s, { color: stone(0.9), solid: false, fixed: true, roll: z });
      const star = b.part('crystal', 'glow', 0, 8, 38, 0.9, 1.8, 0.9, { glow: true, color: 0xff3828, solid: false, fixed: true, spin: true });
      b.light(0, 6, 34, 0xff3020, 1.4, 16, { night: true, part: star });
      b.lore(0, 26.6, 'At the end of the bridge', 'The bridge ends above empty air facing a low red light in the sky, with a child\'s leather slipper nailed to the final flagstone.');
      b.chest(0.8, 26.2, 3, { y: 1 });
    }, G);

    // ---------------- ruins on the mesa top and fallen dome at its foot
    for (const [x, z, h] of [[-9, -17, 4], [-5, -19, 2.4], [0, -20, 5], [-13, 13, 3], [-9, 16, 1.4], [22, -11, 3.6]] as const) { b.cyl('marble', x, G - 0.3, z, 0.7, h, { color: stone(1) }); if (h > 3) b.box('marble', x, G + h - 0.3, z, 1.8, 0.5, 1.8, { color: stone(1.1), solid: false }); }
    b.at(-11, -7, 0, () => b.statue(0, 0, 3.4, 'marble', Math.PI / 2), G);
    b.at(-11, 9.5, 0, () => b.statue(0, 0, 3.4, 'marble', Math.PI / 2), G);
    for (const z of [-7, 9.5]) b.brazier(-13, z, 0.8, 0x6080ff);
    b.shrine(-14, -1, 'Observatory Mesa');
    b.part('ring', 'gold', 30, -1.5, 16, 10, 10, 3, { color: shade(BRASS, 0.7), pitch: 0.6, solid: false });
    b.part('dome', 'slate', -16, -1.2, 30, 9, 4, 9, { color: 0x3a4a78, roll: 0.3, solid: true });
    for (const [x, z, s] of [[27, 20, 2.2], [34, 10, 1.4], [-20, 26, 1.8], [-10, 32, 1], [30, -24, 2], [-18, -26, 1.6], [14, 30, 2.6]] as const) b.rock(x, z, s, 'marble', stone(0.8));

    // ---------------- who is still here
    b.tent(-33, -9, 1.4, ROBE); b.campfire(-30, -12);
    b.npc(-30, -9.5, { name: 'Lector Osk', role: 'scribe', color: ROBE, lines: ['The Athenaeum at Vael sent me up this mesa to retrieve one star chart eleven years ago, and I am still waiting for the wind to drop.', 'Every midnight the brass rings begin to hum, as though answering a signal from across the canyon.', 'That glowing globe in the orrery burns with real fire. Keep word of it from the Crown, or they will send wagons to pry it loose.', 'A trapdoor sits beneath the central plinth, though my back and nerves keep me from lifting the bronze ring myself.'], quest: 'Read the last page of the star log.' });
    b.at(0, 0, 0, () => b.npc(4, -6, { name: 'The Unwinding Clerk', role: 'artisan', race: 'sylfen', lines: ['I oil the teeth and rewind the brass rings each morning so the hours stay true.', 'I counted forty scholars walking out along that broken bridge on the last night, and never heard a single body hit the rocks below.'] }), G);
    b.lair(14, -18, 'wisp', 3, { level: 14 }); b.lair(18, 24, 'golem', 1, { level: 16 });
    b.chest(32, 17.5, 2, { hidden: true });
    b.grove(['dead', 'pine'], -26, -28, 10, 8); b.grove(['dead', 'bush'], 30, -30, 8, 6); b.grove(['pine', 'birch'], -26, 28, 9, 7);
  },
});
