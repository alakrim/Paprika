import { defineCave } from '../location';
import { shade } from '../builder';
import { TAU } from '../../core/math';

// Glimmerdeep: a warm black lake inside one enormous jewel. Every chamber keeps its own colour; the lake
// keeps all of them. In the middle, on its island, the Heart Crystal, which hums if you stand close.

const CYAN = 0x50e8ff, VIOLET = 0xb060ff, ROSE = 0xff60a8, LIME = 0x70ff90, AMBER = 0xffb840, ICE = 0xd8f0ff, ROCK = 0x34384a;

export default defineCave({
  id: 'glimmerdeep',
  size: 160,
  wallH: 6,
  water: -0.35,
  mood: { ambient: 0x283058, ambientPower: 1.15, fog: 0x060818, fogDensity: 0.01 },

  terrain(t) {
    t.carve(0, 58, 9);                               // the wet stair
    t.tunnel([[0, 54], [6, 44], [2, 34]], 4.5);
    t.carve(0, 2, 34, 0, 'cavefloor', 0.16);         // the mirror lake
    t.carve(-48, 24, 13);                            // violet gallery
    t.tunnel([[-28, 20], [-38, 24]], 4.5);
    t.tunnel([[-50, 14], [-56, -4], [-50, -18]], 4);
    t.carve(-46, -28, 14);                           // green grotto
    t.tunnel([[-36, -26], [-26, -20]], 4.5);
    t.carve(50, 16, 13);                             // rose chamber
    t.tunnel([[28, 14], [40, 16]], 4.5);
    t.tunnel([[52, 4], [58, -14], [50, -28]], 4);
    t.carve(44, -36, 13);                            // amber vault
    t.tunnel([[34, -32], [24, -22]], 4.5);
    t.carve(0, -54, 12);                             // the pale cathedral
    t.tunnel([[0, -28], [0, -44]], 5);
    t.tunnel([[-10, -56], [-24, -60], [-32, -52], [-40, -40]], 3.5);
    t.tunnel([[55, 24], [62, 36], [56, 46]], 2.2);   // Orm's squeeze
    t.carve(50, 50, 7);
    // the water itself
    t.lake(0, 2, 27, 3.2, -0.35, 0.1);
    // the island
    t.sculpt(0, 0, 11, (_x, _z, old, d) => (d < 7.5 ? 0.05 : Math.max(old, 0.05 - (d - 7.5) * 0.9)));
    t.paint(0, 0, 8, 'glowmoss', 0.5);
    t.lake(-50, -31, 5, 1.6, -0.35, 0.3);
    t.lake(48, -40, 4, 1.2, -0.35, 0.3);
    t.paint(-46, -28, 12, 'moss', 0.6);
  },

  build(b) {
    let seed = 0;
    /** a spray of crystals growing from one root */
    const spray = (x: number, z: number, h: number, color: number, lit = false, y?: number) => {
      const Y = y ?? Math.max(b.g(x, z), -0.6);
      for (let i = 0; i < 5; i++) {
        const a = (seed++ * 2.4) % TAU, lean = i === 0 ? 0.08 : 0.35 + (i % 3) * 0.2, k = i === 0 ? 1 : 0.3 + (i % 3) * 0.17;
        const ox = i === 0 ? 0 : Math.sin(a) * h * 0.16, oz = i === 0 ? 0 : Math.cos(a) * h * 0.16;
        b.part('crystal', 'crystal', x + ox, Y - h * k * 0.12, z + oz, h * k * 0.3, h * k, h * k * 0.3, { color: shade(color, 0.85 + (i % 3) * 0.15), glow: i < 3, pitch: Math.cos(a) * lean, roll: -Math.sin(a) * lean, solid: i === 0 && h > 1.4 });
      }
      if (lit) b.light(x, Y + h * 0.7, z, color, 1, 6 + h * 2.4, { flicker: 0.05 });
    };
    /** crystals hanging from the dark above */
    const hang = (x: number, z: number, h: number, color: number) => b.part('crystal', 'crystal', x, 8 - h, z, h * 0.22, h, h * 0.22, { color, glow: true, solid: false });
    const pad = (x: number, z: number, r = 1.2, i = 0) => b.cyl('stone', x, -4, z, r, 4.04, { walk: true, color: shade(0x50586c, 0.9 + (i % 3) * 0.12) });

    // ---------------------------------------------------------------- the wet stair
    b.door(0, 64, 'hermit-falls', 'Climb back to Hermit Falls');
    b.arrive(0, 59.5, 'hermit-falls', Math.PI);
    b.box('void', 0, 0, 66.2, 3.4, 3.8, 0.4);
    spray(-6, 60, 1.4, CYAN, true); spray(6, 55, 0.9, VIOLET); spray(1, 46, 0.8, CYAN); spray(8, 40, 1.6, ROSE, true); spray(-3, 36, 1, LIME);

    // ---------------------------------------------------------------- the mirror lake and the Heart
    b.cyl('darkstone', 0, -0.3, 0, 4.2, 0.55, { walk: true, color: ROCK });
    b.part('crystal', 'crystal', 0, 0, -0.5, 3.2, 9.5, 3.2, { color: ICE, glow: true });
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; b.part('crystal', 'crystal', Math.sin(a) * 2, -0.3, -0.5 + Math.cos(a) * 2, 1.1, 3.6 + (i % 3), 1.1, { color: [CYAN, VIOLET, ROSE, LIME, AMBER, CYAN][i], glow: true, pitch: Math.cos(a) * 0.42, roll: -Math.sin(a) * 0.42 }); }
    b.light(0, 8, 2, ICE, 2, 34, { flicker: 0.04 });
    b.part('ring', 'rune', 0, 0.28, -0.5, 8.4, 1, 8.4, { glow: true, color: ICE, solid: false });
    for (let i = 0; i < 28; i++) { const a = i * 0.67, r = 3 + (i % 7) * 0.5; b.sphere('glow', Math.sin(a) * r, 1 + i * 0.26, -0.5 + Math.cos(a) * r, 0.09, { glow: true, color: ICE, solid: false, ghost: true }); }
    b.spot('lore', 0, 3.4, { title: 'The Heart Crystal', text: 'The great prism vibrates in a slow rhythm of three clear tones, a pause, and three tones more. Far above the mountain roots, something sleeping beneath a wide oak answers on the same beat.' }, 0.3);
    // ways over the water: south from the stair, west, east, north
    for (let z = 29, i = 0; z >= 6; z -= 2.1, i++) pad(Math.sin(i * 0.9) * 1.6, z, 1.3, i);
    for (let x = -29, i = 0; x <= -6; x += 2.1, i++) pad(x, 20 * Math.max(0, (-x - 8) / 21) + Math.sin(i) * 0.6, 1.25, i);
    for (let x = 29, i = 0; x >= 6; x -= 2.1, i++) pad(x, 14 * Math.max(0, (x - 8) / 21) + Math.sin(i * 1.3) * 0.6, 1.25, i);
    for (let z = -7, i = 0; z >= -28; z -= 2.1, i++) pad(Math.sin(i * 1.1) * 1.3, z, 1.3, i);
    // the giants of the lake
    for (const [x, z, h, c, lit] of [[-18, -12, 7, VIOLET, 1], [19, -9, 6, ROSE, 1], [-16, 27, 4.5, CYAN, 1], [17, 24, 5.5, LIME, 1], [-27, -4, 4, CYAN, 0], [27, -1, 4.5, AMBER, 1], [11, -22, 3.5, CYAN, 0], [-10, -24, 3, ROSE, 0], [9, 17, 1.8, VIOLET, 0], [-11, 12, 2.2, LIME, 0]] as const) spray(x, z, h, c, !!lit, -1);
    for (let i = 0; i < 34; i++) { const a = i * 2.4, r = 5 + ((i * 11) % 26); hang(Math.sin(a) * r, 2 + Math.cos(a) * r, 1 + (i % 4) * 0.6, [CYAN, VIOLET, ICE, ROSE][i % 4]); }
    // drifting motes reflected in black water
    for (let i = 0; i < 60; i++) { const a = b.rng.range(0, TAU), r = b.rng.range(8, 28); b.sphere('glow', Math.sin(a) * r, b.rng.range(0.2, 4), 2 + Math.cos(a) * r, 0.06, { glow: true, color: b.rng.pick([CYAN, ICE, LIME, ROSE]), solid: false, ghost: true }); }
    b.lair(0, -18, 'wisp', 3, { level: 10, radius: 6 });

    // ---------------------------------------------------------------- violet gallery
    for (const [x, z, h] of [[-57, 27, 3.6], [-52, 33, 2.2], [-42, 32, 1.6], [-55, 17, 2], [-41, 16, 1.2], [-48, 36, 1]] as const) spray(x, z, h, VIOLET, h > 2.1);
    for (let i = 0; i < 8; i++) hang(-56 + i * 2.2, 22 + (i % 3) * 3, 1.4 + (i % 3) * 0.7, VIOLET);
    b.chest(-56, 31, 3, { hidden: true });
    b.lair(-47, 24, 'bat', 4, { level: 9, radius: 7 });

    // ---------------------------------------------------------------- green grotto, with its pool
    for (const [x, z, h] of [[-56, -24, 3], [-40, -37, 2.4], [-52, -18, 1.4], [-38, -18, 1], [-57, -34, 1.8]] as const) spray(x, z, h, LIME, h > 2);
    for (const [x, z, h] of [[-44, -35, 2], [-54, -37, 1.3], [-36, -33, 0.9], [-48, -20, 0.8]] as const) b.shroom(x, z, h, LIME);
    b.chest(-52, -38, 3);
    b.lore(-42, -24, 'Glass jar with a note in it', 'To the hermit at the falls. I pocketed one crystal splinter no larger than a thumb, yet it hummed all the way up the cliff path until my teeth ached, so I carried it straight back down.');
    b.lair(-46, -26, 'crab', 3, { level: 10, radius: 7 });

    // ---------------------------------------------------------------- rose chamber
    b.part('ring', 'stone', 50, -0.2, 16, 9, 1.4, 9, { color: ROCK, solid: false });
    spray(50, 16, 5, ROSE, true);
    for (const [x, z, h] of [[58, 10, 2.2], [42, 24, 1.8], [44, 7, 1.3], [57, 23, 1.5]] as const) spray(x, z, h, ROSE);
    for (let i = 0; i < 7; i++) hang(44 + i * 2, 12 + (i % 3) * 4, 1.2 + (i % 2), ROSE);
    b.chest(59, 18, 2);

    // ---------------------------------------------------------------- amber vault: where light was mined
    for (const [x, z, h] of [[53, -40, 3.8], [36, -44, 2.6], [54, -30, 1.5], [38, -28, 1.2]] as const) spray(x, z, h, AMBER, h > 2);
    b.cart(40, -36, 0.7, 'empty'); spray(40, -36, 0.7, AMBER, false, 0.7);
    b.crate(46, -27); b.barrel(48, -27.5);
    for (const [x, z, r] of [[50, -34, 0.4], [34, -37, 1.9]] as const) b.at(x, z, r, () => { b.beam('wood', [0, 0.05, 0], [1.2, 0.15, 0.2], 0.08); b.box('metal', 1.2, 0.05, 0.2, 0.12, 0.14, 0.6, { ghost: true }); b.sphere('bone', -0.5, 0.2, 0.3, 0.24, { solid: false }); b.box('cloth', -0.6, 0, -0.5, 0.6, 0.18, 1.2, { color: 0x4a3a30, ghost: true }); });
    b.lore(43, -33, 'A claim marker', 'This vein claimed by the miners of Korrhold. Scratched below in shaky charcoal: this seam keeps shifting to watch me work.');
    b.chest(55, -36, 4);
    b.lair(44, -36, 'golem', 2, { level: 12, radius: 6 });

    // ---------------------------------------------------------------- the pale cathedral (guardian)
    for (let i = 0; i < 7; i++) { const a = Math.PI + (i - 3) * 0.42; spray(Math.sin(a) * 10.5, -54 + Math.cos(a) * 10.5, 3 + (3 - Math.abs(i - 3)) * 1.4, i % 2 ? CYAN : ICE, i === 1 || i === 5); }
    spray(0, -63, 6, ICE, true);
    for (let i = 0; i < 9; i++) hang(-7 + i * 1.8, -56 + (i % 3) * 3, 1.5 + (i % 3), ICE);
    b.boss(0, -55, { name: 'The Facet', body: 'golem', level: 16, scale: 2.2, color: 0xa8e8ff, drops: 'heart-shard', intro: 'From the pale cathedral arch, a massive figure of interlocking crystal steps clear of the wall, and every polished face mirrors your lantern at once.' });
    b.chest(-4, -61, 5); b.chest(4, -61, 4);

    // ---------------------------------------------------------------- the secret: mason Orm's room
    b.bed(52, 53, -0.5); b.table(47, 52, 0.4); b.campfire(50, 48);
    b.statue(45, 47, 2.4, 'whitestone', 2.2, 'robed');
    spray(55, 48, 1.8, CYAN, true); spray(47, 55, 1.2, ROSE); spray(54, 55, 0.9, LIME);
    b.chest(44.5, 52, 4, { hidden: true });
    b.npc(49, 50, { name: 'Orm the Mason', role: 'mason', race: 'durn', lines: ['Cover that brass lantern; you don\'t need oil down here and the glare spoils the blue glow.', 'Fifty winters I spent chiseling kings\' faces into Korrhold granite. Down here the cavern grew itself, and I came to learn from stone that needs no mallet.', 'That central spire on the island isn\'t dead quartz. True stone doesn\'t draw breath inward at dawn.', 'Tell the stone ward at Korrhold I died beneath a rockfall. Easier for everyone than explaining I stayed down here by choice.'], quest: 'Carry his chisel back to Korrhold and say what you like about him.' });
    b.lore(52, 45.5, 'Orm\'s sketch', 'A measured ink study of the Heart Crystal, paired with a second sketch drawn twelve months later showing the prism rotated slightly toward the northern tunnel.');
  },
});
