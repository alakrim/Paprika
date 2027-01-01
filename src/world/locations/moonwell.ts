import { defineLocation } from '../location';
import { shade } from '../builder';
import { lerp, TAU } from '../../core/math';

// Moonwell Glade: white trees close around a pool so round it looks drawn. One way in, curled like a shell.
// Nothing here wants to fight you. That is the unusual part.

const MOON = 0xb8d4ff, SILVER = 0xd8e4e8, PALE = 0xf0f4ff, TEAL = 0x78e8d0;

export default defineLocation({
  id: 'moonwell',
  tagline: 'A round spring hidden in white birch, where the reflection lags a season behind.',

  terrain(t) {
    t.flatten(0, 0, 30, 0, 6);
    t.paint(0, 0, 33, 'forest', 0.2);
    t.paint(0, 0, 20, 'moss', 0.15);
    t.paintFn(0, 0, 18, (x, z, d) => (d > 12.5 && d < 16 + Math.sin(Math.atan2(z, x) * 6) * 1.4 ? 'glowmoss' : null));
    t.lake(0, 0, 10.5, 2.2, -0.35, 0);
    t.sculpt(0, 0, 3.4, (_x, _z, _h, d) => (d < 2.4 ? -0.05 : lerp(-0.05, -1.6, d - 2.4)));
    t.paint(0, 0, 2.6, 'glowmoss', 0.1);
  },

  build(b) {
    // the path spirals in from the southeast
    const spiral: [number, number][] = [];
    for (let i = 0; i <= 14; i++) { const a = 1.0 - (i / 14) * 1.7, r = lerp(33, 13, i / 14); spiral.push([Math.sin(a) * r, Math.cos(a) * r]); }
    const clearOfPath = (x: number, z: number, m: number) => spiral.every((p) => Math.hypot(p[0] - x, p[1] - z) > m);

    const whiteTree = (x: number, z: number, s: number, lit = false) => b.at(x, z, b.rng.range(0, TAU), () => {
      b.part('taper', 'marble', 0, -0.3, 0, 0.55 * s, 4.6 * s, 0.55 * s, { color: 0xe4e4dc, roll: b.rng.range(-0.06, 0.06) });
      for (let i = 0; i < 4; i++) {
        const a = i * 1.7 + b.rng.range(0, 0.6), ex = Math.sin(a) * 1.7 * s, ez = Math.cos(a) * 1.7 * s, ey = (4.2 + b.rng.range(0, 1.8)) * s;
        b.beam('marble', [0, 3.2 * s, 0], [ex, ey, ez], 0.16 * s, { color: 0xd8d8d0 });
        b.sphere('leaf', ex, ey + 0.35 * s, ez, b.rng.range(0.7, 1.05) * s, { color: shade(i % 2 ? SILVER : 0xb8ccc8, b.rng.range(0.9, 1.1)), solid: false });
        for (let k = 0; k < 2; k++) b.box('leaf', ex + b.rng.range(-0.5, 0.5) * s, ey - b.rng.range(0.6, 1.6) * s, ez + b.rng.range(-0.5, 0.5) * s, 0.12, 0.12, 0.12, { color: PALE, glow: k === 0, ghost: true });
      }
      if (lit) b.light(0, 3 * s, 0, MOON, 0.7, 9, { flicker: 0.03 });
    });

    // inner grove, then the thick wall of wood
    let n = 0;
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * TAU + b.rng.range(-0.05, 0.05), r = (i % 2 ? 22 : 19) + b.rng.range(-1.2, 1.2);
      const x = Math.sin(a) * r, z = Math.cos(a) * r;
      if (!clearOfPath(x, z, 3.4)) continue;
      whiteTree(x, z, b.rng.range(0.85, 1.25), n++ % 5 === 0);
    }
    for (let i = 0; i < 150; i++) {
      const a = b.rng.range(0, TAU), r = b.rng.range(24.5, 35), x = Math.sin(a) * r, z = Math.cos(a) * r;
      if (!clearOfPath(x, z, 3.2)) continue;
      b.tree(b.rng.pick(['birch', 'birch', 'pine', 'oak', 'bush'] as const), x, z, b.rng.range(0.9, 1.4));
    }

    // nine stones, one for each phase that anyone remembers
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU + 0.35, x = Math.sin(a) * 13.4, z = Math.cos(a) * 13.4;
      if (!clearOfPath(x, z, 1.8)) continue;
      b.at(x, z, a, () => {
        const h = 2.4 + Math.sin((i / 8) * Math.PI) * 1.8;
        b.part('taper', 'whitestone', 0, -0.4, 0, 1.3, h, 0.55, { color: 0xc8ccd8 });
        // carved phase, facing the water
        b.part('cyl', 'glow', 0, h * 0.55, -0.34, 0.7, 0.08, 0.7, { pitch: Math.PI / 2, glow: true, color: MOON, ghost: true });
        b.part('cyl', 'darkstone', (i - 4) * 0.13, h * 0.55, -0.4, 0.66, 0.06, 0.7, { pitch: Math.PI / 2, color: 0x808898, ghost: true, solid: false });
        if (i % 3 === 0) b.light(0, h * 0.6, -1.2, MOON, 0.6, 6, { flicker: 0.02 });
      });
    }

    // the island: a moon-stone, reached from the west by stones just under your notice
    b.part('crystal', 'crystal', 0, -0.2, -0.6, 0.9, 2.6, 0.9, { color: PALE, glow: true });
    b.light(0, 2.4, -0.6, MOON, 1.8, 24, { flicker: 0.02 });
    b.part('ring', 'whitestone', 0, 0, -0.6, 3, 1, 3, { color: SILVER, solid: false });
    for (const [x, z] of [[-11, 2.4], [-9.7, 2.6], [-8.5, 1.8], [-7.3, 1.6], [-6.1, 2.2], [-4.9, 1.5], [-3.7, 1.1], [-2.6, 1.1]] as const) b.cyl('whitestone', x, -2.6, z, 0.72, 2.62, { walk: true, color: 0x98a4b0 });
    b.chest(1.4, 0.8, 3, { hidden: true });
    b.lore(-1, 1.3, 'Words worn into the island', 'Drink from the spring to recall one memory you cast aside, and leave an offering of equal weight upon the stone.');

    // water-lilies of light
    for (let i = 0; i < 16; i++) {
      const a = i * 2.39, r = 3.6 + ((i * 7) % 10) * 0.55, x = Math.sin(a) * r, z = Math.cos(a) * r;
      if (Math.abs(z - 1.6) < 1.6 && x < 0) continue;
      b.cyl('leaf', x, -0.34, z, 0.42, 0.06, { color: 0x4a7a68, ghost: true });
      if (i % 3 === 0) b.part('crystal', 'glow', x, -0.3, z, 0.26, 0.38, 0.26, { glow: true, color: PALE, solid: false, ghost: true });
    }
    for (let i = 0; i < 50; i++) { const a = b.rng.range(0, TAU), r = b.rng.range(2, 20); b.sphere('glow', Math.sin(a) * r, b.rng.range(0.4, 4.5), Math.cos(a) * r, 0.08, { glow: true, color: i % 3 ? TEAL : PALE, solid: false, ghost: true }); }
    for (const [x, z, h] of [[-15, 5, 0.9], [-14, 7, 0.5], [9, -12, 1.2], [10.5, -11, 0.6], [15, 6, 0.7], [-6, -15.5, 0.8], [4, 15.5, 0.6]] as const) b.shroom(x, z, h, TEAL);
    for (const [x, z] of [[-11.5, -9], [12, 9], [-9, 11.5], [13, -4]] as const) for (let k = 0; k < 5; k++) { const fx = x + b.rng.range(-1.5, 1.5), fz = z + b.rng.range(-1.5, 1.5); b.sphere('glow', fx, b.g(fx, fz) + 0.35, fz, 0.09, { glow: true, color: k % 2 ? PALE : MOON, solid: false, ghost: true }); }
    b.light(-12, 1.5, -8, TEAL, 0.7, 10, { flicker: 0.02 });
    b.light(12, 1.5, 8, TEAL, 0.7, 10, { flicker: 0.02 });

    // a single bench, and whoever tends the place
    b.bench(0, -14, 0);
    b.spot('pray', 0, 11.8);
    b.npc(2.2, -13.6, { name: 'The Attendant', role: 'priest', race: 'sylfen', lines: ['You found the spiral path through the birches. Please keep the turning secret from the road.', 'I have measured this basin with a willow rod for two hundred winters, and its rim has not shifted by a thumb.', 'A labourer comes down from the Giant\'s Table to draw water one pail at a time. I let him fill his bucket in peace.', 'One paved street in Old Vael is still swept clean each morning. The woman who holds the broom used to rest on that bench.'] });
    // the shrine sits at the mouth of the spiral
    b.shrine(Math.sin(0.85) * 27.5, Math.cos(0.85) * 27.5, 'Moonwell Glade');
    // hidden outside the ring: the hollow where someone left their armour and walked off unburdened
    b.statue(-27, -12, 2.4, 'whitestone', 1.1, 'broken');
    b.chest(-26, -10.6, 4, { hidden: true });
    b.lore(-25, -12, 'A knight\'s gear, folded neatly', 'I have laid down my mail and my oath here. Whoever lifts them next will need more strength than I had.');
    b.lair(-20, -20, 'deer', 3, { radius: 6 });
  },
});
