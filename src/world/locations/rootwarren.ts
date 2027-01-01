import { defineCave } from '../location';
import { shade } from '../builder';
import { TAU } from '../../core/math';

// The Rootwarren: under Ysmere the roots go down further than the trees go up. Something was here first,
// and the first seed was planted on top of it to keep it still.

const ROOT = 0x6a4a34, MOSS = 0x58e8a0, BLUE = 0x58c8ff, SILK = 0xd8d8e0, EGG = 0xe8e0c8, SAP = 0xffc060;

export default defineCave({
  id: 'rootwarren',
  size: 128,
  wallH: 5,
  mood: { ambient: 0x3a5a4a, ambientPower: 1.25, fog: 0x04100a, fogDensity: 0.016 },

  terrain(t) {
    t.carve(0, 46, 9);                                   // under the gate roots
    t.tunnel([[0, 42], [-4, 32], [-2, 24]], 4);
    t.carve(-1, 17, 12);                                 // the hanging gallery
    t.tunnel([[-10, 16], [-24, 22], [-34, 18]], 3.5);
    t.carve(-39, 12, 11);                                // glowmoss grotto
    t.tunnel([[-40, 4], [-44, -8], [-34, -18]], 3.5);
    t.tunnel([[9, 14], [22, 18], [32, 10]], 3.8);
    t.carve(38, 4, 12);                                  // silk larder
    t.tunnel([[38, -6], [42, -20], [32, -30]], 3.5);
    t.tunnel([[0, 8], [4, -2], [-4, -10]], 3.5);
    t.carve(-6, -14, 9);                                 // crossing
    t.tunnel([[-12, -14], [-24, -18], [-32, -20]], 3.5);
    t.carve(-32, -26, 11);                               // egg chamber
    t.tunnel([[-24, -32], [-14, -40], [-6, -42]], 3.5);
    t.carve(28, -34, 10);                                // where Faelar fell
    t.tunnel([[2, -15], [16, -24], [24, -30]], 3.5);
    t.tunnel([[22, -40], [14, -46], [6, -46]], 3.5);
    t.carve(0, -44, 14);                                 // the seed
    t.tunnel([[46, 4], [53, 10], [52, 24]], 2.2);        // squeeze to the secret
    t.carve(50, 30, 6);
    t.paintFn(-39, 12, 12, (x, z) => (Math.sin(x * 0.7) + Math.cos(z * 0.6) > 0.1 ? 'glowmoss' : 'moss'));
    t.paint(-1, 17, 9, 'moss', 0.6); t.paint(50, 30, 5, 'glowmoss', 0.4); t.paint(0, -44, 11, 'moss', 0.3);
    t.lake(-41, 9, 3.6, 0.9, -0.25, 0.3);
  },

  build(b) {
    type V = [number, number, number];
    /** a fat root that wanders through points, thinning as it goes */
    const root = (pts: V[], th: number, solid = false) => pts.slice(1).forEach((p, i) => b.beam('bark', pts[i], p, th * (1 - (i / pts.length) * 0.6), { color: shade(ROOT, 0.85 + (i % 3) * 0.13), solid }));
    const moss = (x: number, z: number, c = MOSS, r = 9) => { for (let i = 0; i < 5; i++) b.sphere('glow', x + b.rng.range(-0.8, 0.8), 0.08, z + b.rng.range(-0.8, 0.8), b.rng.range(0.07, 0.17), { glow: true, color: c, solid: false, ghost: true }); b.light(x, 1, z, c, 0.8, r, { flicker: 0.04 }); };
    const web = (x: number, y: number, z: number, r: number, yaw: number) => {
      const c = Math.cos(yaw), s = Math.sin(yaw), P = (a: number, q: number): V => [x + Math.cos(a) * q * c, y + Math.sin(a) * q, z - Math.cos(a) * q * s];
      for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; b.beam('cloth', [x, y, z], P(a, r), 0.035, { color: SILK }); for (const q of [0.45, 0.78]) b.beam('cloth', P(a, r * q), P(a + TAU / 7, r * q), 0.025, { color: SILK }); }
    };
    const cocoon = (x: number, z: number, h: number) => { b.beam('cloth', [x, h + 1.1, z], [x, 5.4, z], 0.04, { color: SILK }); b.part('sphere', 'cloth', x, h, z, 0.75, 1.5, 0.75, { color: SILK, solid: false }); };
    /** roots arching over a passage */
    const arch = (x: number, z: number, yaw: number, w: number) => { const c = Math.cos(yaw) * w / 2, s = Math.sin(yaw) * w / 2; root([[x - c, -0.3, z + s], [x - c * 0.7, 3, z + s * 0.7], [x, 4.1, z + 0.4], [x + c * 0.7, 3.3, z - s * 0.7], [x + c, -0.3, z - s]], 0.7); };

    // ---------------------------------------------------------------- way in
    b.door(0, 52, 'ysmere', 'Climb back to Ysmere');
    b.arrive(0, 47.5, 'ysmere', Math.PI);
    b.box('void', 0, 0, 54, 3, 3.4, 0.4);
    arch(0, 53, 0, 6); arch(-3, 36, 0.3, 6); arch(-2, 27, -0.2, 6);
    moss(4, 46); moss(-5, 33, BLUE);
    b.lore(-4, 44, 'Carved in a root, the letters healing over', 'Sing softly on your way down so the wood knows you belong to the boughs above.');

    // ---------------------------------------------------------------- the hanging gallery: the great taproot
    b.cyl('bark', -1, -0.4, 17, 2.2, 2, { color: ROOT });
    root([[-1, 6, 17], [-0.4, 3.6, 16.4], [-1.4, 1.6, 17.4], [-1, -0.2, 17]], 2.6, true);
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; root([[-1, 5.6, 17], [-1 + Math.sin(a) * 5, 4.6 + (i % 2) * 0.5, 17 + Math.cos(a) * 5], [-1 + Math.sin(a + 0.2) * 9, 3, 17 + Math.cos(a + 0.2) * 9], [-1 + Math.sin(a + 0.25) * 11.6, -0.3, 17 + Math.cos(a + 0.25) * 11.6]], 0.75); }
    for (let i = 0; i < 22; i++) { const a = i * 2.4, r = 3 + (i % 6); b.beam('rope', [-1 + Math.sin(a) * r, 5.4, 17 + Math.cos(a) * r], [-1 + Math.sin(a) * r, 2.6 + (i % 3) * 0.5, 17 + Math.cos(a) * r], 0.05); b.sphere('glow', -1 + Math.sin(a) * r, 2.5 + (i % 3) * 0.5, 17 + Math.cos(a) * r, 0.09, { glow: true, color: i % 4 ? MOSS : SAP, solid: false, ghost: true }); }
    b.light(-1, 3.4, 20, MOSS, 1.1, 15); b.light(-1, 3, 13, BLUE, 0.9, 13);
    b.lair(-6, 20, 'spider', 2, { level: 6, radius: 4 });

    // ---------------------------------------------------------------- glowmoss grotto
    for (const [x, z, h] of [[-46, 16, 2.6], [-34, 6, 1.8], [-44, 4, 1.3], [-32, 17, 1.5], [-48, 10, 0.9]] as const) b.shroom(x, z, h, BLUE);
    moss(-38, 16, MOSS, 12); moss(-36, 8, MOSS); b.light(-41, 1, 9, BLUE, 1, 11);
    b.chest(-47, 12, 2, { hidden: true });
    b.lore(-35, 12, 'A forager\'s note, pinned with a thorn', 'Press your ear against the taproot after dark. Three low notes sound from below, followed by a long wait for an answer.');
    b.lair(-40, 14, 'wisp', 2, { level: 6, radius: 4 });

    // ---------------------------------------------------------------- silk larder
    for (const [x, z, h] of [[34, 0, 1.6], [42, -1, 2.3], [44, 8, 1.2], [33, 9, 2], [40, 11, 2.6], [37, -3, 2.4]] as const) cocoon(x, z, h);
    web(46, 3, -2, 3.6, Math.PI / 2 - 0.3); web(30, 3.2, 0, 3, Math.PI / 2); web(38, 3, 14.5, 3.4, 0); web(10, 2.8, 17, 2.4, Math.PI / 2);
    moss(36, 6, BLUE, 11); moss(43, -5, MOSS);
    b.chest(43, 10, 3);
    b.lore(35, 2.5, 'From inside a torn cocoon', 'Second day down here, I think. She does not feed on us; she hangs us beside the humming roots until our voices match the pitch.');
    b.lair(38, 4, 'spider', 4, { level: 8, radius: 7 });

    // ---------------------------------------------------------------- crossing and egg chamber
    arch(2, 2, 0.9, 6); arch(-18, -16, 1.8, 6); moss(-8, -12, SAP);
    b.rocks(-12, -20, 2, 5, 0.6, 1.5);
    for (let i = 0; i < 46; i++) { const a = i * 2.4, r = 4 + (i % 7) * 0.9, x = -32 + Math.sin(a) * r, z = -26 + Math.cos(a) * r, s = 0.3 + (i % 3) * 0.14; if (Math.abs(z + 21) < 2.5 && x > -30) continue; b.part('sphere', 'bone', x, -0.05, z, s * 1.6, s * 2.2, s * 1.6, { color: EGG, solid: false }); if (i % 6 === 0) b.sphere('glow', x, s * 2.2, z, 0.1, { glow: true, color: 0xc8ff70, solid: false, ghost: true }); }
    web(-41, 3, -28, 3.5, Math.PI / 2); web(-30, 3.4, -36, 3, 0.2);
    moss(-36, -24, 0xc8ff70, 11);
    b.chest(-40, -30, 3, { hidden: true });
    b.lair(-32, -26, 'spider', 5, { level: 8, radius: 7 });

    // ---------------------------------------------------------------- where Faelar fell
    b.statue(32, -39, 2.6, 'moss', -0.7, 'broken');
    for (const [x, z] of [[24, -36], [30, -30], [34, -34]] as const) { b.sphere('bone', x, 0.2, z, 0.25, { solid: false }); b.beam('metal', [x, 0.05, z], [x + 1, 0.1, z + 0.5], 0.08, { color: 0xc8d8c8 }); }
    web(35, 3, -40, 3.2, -0.7); moss(27, -37, SAP, 10);
    b.lore(30, -36, 'Faelar\'s journal', 'The weavers dragged off my breastplate, and their queen has wedged it over her thorax. She is not the blight on the grove; the roots bred her to bar this tunnel against what sleeps below.');
    b.chest(33, -38, 4);
    b.lair(27, -33, 'spider', 2, { level: 10, radius: 4 });

    // ---------------------------------------------------------------- the seed chamber (set piece and boss)
    // the thing under the hill: one closed eye as wide as a cart, and the first seed sitting on the lid
    b.part('dome', 'flesh', 0, -0.6, -52, 9, 2.6, 6, { color: 0x3a2a3a });
    b.beam('void', [-3.6, 1.2, -49.6], [0, 1.6, -48.9], 0.22, { color: 0x140a14 }); b.beam('void', [0, 1.6, -48.9], [3.6, 1.2, -49.6], 0.22, { color: 0x140a14 });
    b.part('sphere', 'glow', 0, 1.9, -52.4, 1.8, 2.4, 1.8, { glow: true, color: SAP, solid: false });
    b.light(0, 3.6, -51, SAP, 2, 22, { flicker: 0.12 });
    for (let i = 0; i < 9; i++) { const a = Math.PI + (i - 4) * 0.36; root([[Math.sin(a) * 0.8, 3, -52.4 + Math.cos(a) * 0.8], [Math.sin(a) * 4, 4.6, -52 + Math.cos(a) * 3], [Math.sin(a) * 9, 2.6, -48 + Math.cos(a) * 9], [Math.sin(a) * 13, -0.3, -46 + Math.cos(a) * 12]], 0.8); }
    for (const s of [-1, 1]) { root([[s * 1.4, 2.6, -51], [s * 4, 1.6, -48], [s * 7, -0.2, -45]], 0.6); moss(s * 9, -42, MOSS, 10); }
    b.boss(0, -42, { name: 'The Brood Mother', body: 'spider', level: 13, scale: 3, color: 0x4a6a48, drops: 'brood-silk', intro: 'A thousand spun threads shudder, and the humming stops across the chamber.' });
    b.chest(-9, -50, 4);
    b.lore(5, -47, 'Old sylfen script on the seed\'s cradle', 'Planted above the sleeper beneath the hill, that deep roots might pin it fast. Do not wake the gardener, and do not disturb the bed.');

    // fungus lighting the edges of the big rooms
    for (const [x, z, h, c] of [[-12, -47, 2.2, MOSS], [12, -47, 2.6, BLUE], [-11, -37, 1.3, BLUE], [12, -38, 1.5, MOSS], [-10, 24, 1.8, BLUE], [8, 23, 1.4, MOSS], [-9, 10, 1.2, SAP], [8, 11, 2, BLUE]] as const) { b.shroom(x, z, h, c); b.shroom(x + 0.9, z + 0.5, h * 0.38, c); b.shroom(x - 0.5, z + 0.9, h * 0.35, c); }

    // ---------------------------------------------------------------- the secret: the singer's room
    for (const [x, z, h] of [[54, 33, 1.7], [46, 34, 1.2], [46, 27, 0.8]] as const) b.shroom(x, z, h, SAP);
    b.bed(52, 32, 0.6); b.table(48, 31, 0.3); b.shelf(50, 35, Math.PI, true);
    b.light(50, 2.5, 30, SAP, 1, 10);
    b.chest(53, 28, 5, { hidden: true });
    b.lore(48.6, 29.5, 'Sheet of music, much crossed out', 'Three notes down in the roots, three notes high in the canopy. I have found the fourth chord, and I mean never to sing it.');
    b.lair(-6, -14, 'rat', 4, { level: 5, radius: 5 });
  },
});
