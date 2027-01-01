import { defineLocation } from '../location';
import { shade } from '../builder';
import { lerp, TAU, vnoise } from '../../core/math';

// Old Vael, the first capital. The grand avenue still runs north to the broken dome; the forest has taken
// everything else. Except one street, which is clean, and lit, and has washing out.

const PALE = 0xa8a498, DARK = 0x6a6a64, IVY = 0x3a5a30, GILT = 0xc8a048, WRAITH = 0x88c8ff, WARM = 0xffb860;

export default defineLocation({
  id: 'old-vael',
  tagline: 'Three hundred years of ivy and broken marble, save for one swept lane with laundry on the line.',

  terrain(t) {
    t.flatten(0, 0, 58, 0, 12);
    t.paintFn(0, 0, 70, (x, z) => { const n = vnoise(x * 0.09, z * 0.09, 12); return n > 0.62 ? 'moss' : n < 0.34 ? 'forest' : null; });
    // the grand avenue
    t.paintFn(0, 22, 46, (x, z) => (Math.abs(x) < 6 && z > -12 && z < 64 && vnoise(x * 0.3, z * 0.3, 3) < 0.72 ? 'flagstone' : null));
    t.paint(0, -30, 26, 'flagstone', 0.4);
    // cross streets, broken
    t.road([[-62, 13], [-40, 10], [-22, 6], [-6, 6]], 4, 'cobble');
    t.road([[53, -32], [38, -22], [24, -14], [6, -8]], 4, 'cobble');
    t.road([[46, -44], [42, -30], [38, -22]], 3, 'cobble');
    t.road([[46, 42], [28, 30], [6, 24]], 4, 'cobble');
    // the clean street
    t.paintRect(-27, 30, 36, 5.4, 'tile');
    t.paintRect(-7.5, 30, 4, 5.4, 'flagstone');
    // the cracked moat of a fountain square
    t.lake(29, 6, 7, 1.2, -0.35, 0.2);
  },

  build(b) {
    const stone = (i: number) => shade(PALE, 0.82 + ((i * 7 + 70) % 6) * 0.065);
    const ivy = (x: number, y: number, z: number, w: number, h: number, yaw = 0) => b.box('leaf', x, y, z, w, h, 0.25, { yaw, color: IVY, ghost: true });

    // ---------------------------------------------------------------- THE BROKEN DOME (landmark)
    const DZ = -34, R = 15;
    b.cyl('marble', 0, -0.4, DZ, R + 3.4, 0.7, { walk: true, color: 0x8e8a80 });
    b.cyl('marble', 0, 0.2, DZ, R + 1.6, 0.5, { walk: true, color: 0x9a968c });
    // drum wall with fallen sectors
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * TAU, x = Math.sin(a) * R, z = DZ + Math.cos(a) * R;
      if (Math.cos(a) > 0.9) continue; // the great door, facing the avenue
      const gap = i === 8 || i === 9 || i === 21;
      const h = gap ? 1.2 + (i % 2) : Math.cos(a) < 0.1 ? 13 + (i % 3) * 0.3 : 6 + (i % 4) * 1.1;
      b.box('whitestone', x, 0, z, 3.45, h, 1.6, { yaw: a, color: stone(i), fixed: h > 10 });
      if (!gap && h > 8) { b.box('void', x * 0.945, 4, DZ + (z - DZ) * 0.945, 1.3, 3.6, 0.2, { yaw: a, ghost: true }); b.box('marble', x, h - 0.6, z, 3.6, 0.7, 2.1, { yaw: a, color: stone(i + 2), solid: false }); }
      if (i % 3 === 0) b.cyl('marble', x * 1.09, 0, DZ + (z - DZ) * 1.09, 0.55, Math.max(2, h - 1), { color: stone(i + 1) });
      if (i % 5 === 1 && !gap) ivy(x * 1.06, 0, DZ + (z - DZ) * 1.06, 2.4, h * 0.7, a);
    }
    // the great door
    for (const s of [-1, 1]) { b.box('whitestone', s * 5, 0, DZ + R - 0.6, 3, 11, 2.6, { color: stone(3) }); b.cyl('marble', s * 3.6, 0, DZ + R + 1.6, 0.8, 9, { color: stone(1) }); b.statue(s * 8.6, DZ + R + 3.4, 6, 'whitestone', 0, s < 0 ? 'sword' : 'broken'); }
    b.box('marble', 0, 9, DZ + R + 0.6, 11, 1.4, 3.8, { color: stone(0), solid: false });
    b.part('gable', 'whitestone', 0, 10.4, DZ + R + 0.6, 12, 3.6, 3.4, { color: stone(4), solid: false });
    b.box('gold', 0, 9.3, DZ + R + 2.55, 6, 0.6, 0.12, { color: GILT, ghost: true });
    // dome ribs: the northern half still arches over, the south has fallen
    const rib = (a: number, seg: number) => {
      const pts: [number, number][] = [[R, 13], [R * 0.94, 17.5], [R * 0.76, 21.5], [R * 0.5, 24.5], [R * 0.2, 26]];
      for (let i = 0; i < seg; i++) b.beam('whitestone', [Math.sin(a) * pts[i][0], pts[i][1], DZ + Math.cos(a) * pts[i][0]], [Math.sin(a) * pts[i + 1][0], pts[i + 1][1], DZ + Math.cos(a) * pts[i + 1][0]], 1.1 - i * 0.12, { color: stone(i) });
      // slate shell between this rib and the next
      for (let i = 0; i < Math.min(seg, 3) && Math.cos(a) < -0.4; i++) {
        const q = a + 0.19, m0 = pts[i], m1 = pts[i + 1], w = ((m0[0] + m1[0]) / 2) * 0.37;
        b.beam('slate', [Math.sin(q) * m0[0], m0[1], DZ + Math.cos(q) * m0[0]], [Math.sin(q) * m1[0], m1[1], DZ + Math.cos(q) * m1[0]], w, { color: shade(0x4a6a70, i % 2 ? 1.1 : 0.9), thick2: 0.35 });
      }
    };
    [[Math.PI, 4], [Math.PI - 0.38, 4], [Math.PI + 0.38, 4], [Math.PI - 0.76, 4], [Math.PI + 0.76, 3], [Math.PI - 1.14, 2], [Math.PI + 1.14, 4], [Math.PI - 1.52, 1], [Math.PI + 1.52, 2], [Math.PI + 1.9, 1]].forEach(([a, n]) => rib(a, n));
    b.part('ring', 'gold', 0, 25.6, DZ - 2.2, 6, 1.6, 6, { color: GILT, solid: false });
    // fallen cupola in the plaza
    b.part('dome', 'slate', 12.5, -0.8, -9, 8, 4.6, 8, { roll: 0.55, yaw: 0.6, color: 0x4a6a70 });
    b.part('taper', 'gold', 17.4, 0, -7, 1, 3.4, 1, { roll: -1.2, color: GILT });
    b.beam('whitestone', [-9, 0.3, -12], [-17, 0.6, -5], 1.2, { color: stone(2), solid: true });
    // inside: the empty throne, lit by nothing anyone can find
    for (let i = 0; i < 3; i++) b.box('marble', 0, 0.6 + i * 0.3, DZ - 9 - i * 0.6, 8 - i * 1.6, 0.35, 5 - i, { walk: true, color: stone(i + 1) });
    b.box('gold', 0, 1.5, DZ - 11, 1.8, 0.8, 1.4, { color: GILT }); b.box('gold', 0, 2.3, DZ - 11.6, 1.8, 3, 0.3, { color: GILT, solid: false });
    b.part('cloth', 'cloth', 0, 3, DZ - 13.6, 4, 7, 0.1, { color: 0x6a1a22, solid: false });
    b.light(0, 6, DZ - 7, WRAITH, 1.5, 17, { flicker: 0.04 });
    for (let i = 0; i < 16; i++) { const a = i * 0.9; b.sphere('glow', Math.sin(a) * (2 + i * 0.4), 1.5 + i * 0.55, DZ + Math.cos(a) * (2 + i * 0.4), 0.09, { glow: true, color: WRAITH, solid: false, ghost: true }); }
    b.chest(0, DZ - 13, 5, { y: 0.7, hidden: true });
    b.boss(0, DZ - 3, { name: 'The Last Chamberlain', body: 'wraith', level: 16, scale: 2, color: 0x9ac8ff, drops: 'seal-of-vael', intro: 'His Majesty grants no audiences today, and the hall has been closed since the dome fell.' });
    b.spot('lore', -3, DZ - 9, { title: 'Steps of the empty throne', text: 'When the King declared he would outlive the frost, the court cheered. When he swore they would share his vigil, half of us fled south to build a new city by the river.' }, 1.5);

    // ---------------------------------------------------------------- the grand avenue
    for (let i = 0; i < 6; i++) {
      const z = -8 + i * 11;
      for (const s of [-1, 1]) {
        const k = i * 2 + (s > 0 ? 1 : 0);
        if (i === 3 && s < 0) continue;
        const whole = [0, 3, 4, 9, 11].includes(k);
        b.pillar(s * 8, z, 8.5, 0.65, 'marble', 0, !whole);
        if (!whole && k % 2 === 0) b.beam('marble', [s * 8.5, 0.5, z + 1.5], [s * (11 + (k % 3)), 0.4, z + 6], 1.2, { shape: 'cyl', color: stone(k), solid: true });
        if (whole) { ivy(s * 8, 0, z + 0.7, 0.9, 5); b.box('glow', s * 8, 8.6, z, 0.5, 0.5, 0.5, { night: true, color: WRAITH, solid: false }); b.light(s * 8, 8.8, z, WRAITH, 0.7, 10, { night: true, flicker: 0.05 }); }
      }
    }
    // triumphal arch at the south end, half a statue on top
    b.part('arch', 'whitestone', 0, -0.3, 56, 16, 12, 3, { color: stone(3), fixed: true });
    b.box('marble', 0, 11.6, 56, 17, 1.6, 3.6, { color: stone(1), solid: false });
    b.box('gold', 0, 11.9, 57.85, 9, 0.7, 0.12, { color: GILT, ghost: true });
    b.part('taper', 'whitestone', -4, 13.2, 56, 2, 3, 1.4, { color: stone(2), solid: false });
    ivy(-6.6, 0, 57.6, 2.8, 9); ivy(5.8, 6, 57.6, 2, 6);
    b.lore(5, 59, 'Carved on the arch', 'Vael Auren, First of Cities. Scratched below in charcoal: the new city took our name and left us the flooded drains.');

    // ---------------------------------------------------------------- ruined quarters
    b.ruin(-17, -4, 0.1, 10, 8, 5, 'whitestone', PALE); b.ruin(-30, -10, -0.2, 9, 9, 4.2, 'stone', DARK); b.ruin(-44, -2, 0.3, 8, 7, 3.6, 'brick');
    b.ruin(-20, -22, 0.4, 8, 8, 4, 'brick'); b.ruin(-38, -26, 0.1, 11, 8, 5.5, 'whitestone', PALE);
    b.ruin(17, 14, -0.1, 9, 8, 4.5, 'brick'); b.ruin(17, 40, 0.15, 10, 8, 5, 'whitestone', PALE); b.ruin(31, 45, -0.3, 8, 7, 3, 'stone', DARK);
    b.ruin(24, -28, 0.6, 9, 7, 4.8, 'stone', DARK); b.ruin(38, -8, 0.2, 8, 9, 4, 'brick'); b.ruin(44, 18, 0, 9, 8, 5, 'whitestone', PALE);
    b.ruin(-42, 46, -0.2, 9, 8, 3.8, 'stone', DARK);
    // a tower that still stands, leaning on nothing
    b.tower(-30, -40, { r: 3.5, h: 18, color: 0x8a887e, top: 'crenel', windows: false });
    ivy(-30, 0, -36.4, 3, 13);
    for (const [x, z, h] of [[-48, 22, 9], [36, -40, 11], [52, 4, 7]] as const) { b.box('whitestone', x, -0.5, z, 3, h, 1.4, { color: stone(h), yaw: x * 0.1 }); b.part('arch', 'whitestone', x + 3, -0.5, z - x * 0.02, 4, h * 0.8, 1, { color: stone(h + 1), yaw: x * 0.1, solid: false }); }
    // fountain square, drowned: a king up to his knees
    b.statue(29, 6, 7, 'whitestone', -0.7, 'orb');
    b.part('tube', 'marble', 29, -0.5, 6, 9, 0.9, 9, { ghost: true, color: stone(2) });
    b.boat(26, 9, 0.9, 0.55, undefined, -0.3);

    // ---------------------------------------------------------------- THE CLEAN STREET
    const home = (x: number, z: number, yaw: number, wc: number, rc: number) => {
      b.house({ x, z, yaw, w: 7, d: 6, floors: 2, wall: 'plaster', wallColor: wc, roof: 'gable', roofMat: 'tile', roofColor: rc, use: 'empty', frame: 'darkwood', lit: WARM, chimney: true });
      b.at(x, z, yaw, () => {
        for (const s of [-1, 1]) { b.box('wood', s * 2.3, 1.1, 3.2, 1.2, 0.25, 0.35, { solid: false }); for (let i = 0; i < 4; i++) b.sphere('leaf', s * 2.3 - 0.45 + i * 0.3, 1.45, 3.22, 0.16, { color: [0xd84848, 0xe8d858, 0xf0e8e0][i % 3], solid: false }); }
        b.lamp(3, 4.6, WARM, 2.6);
      });
    };
    home(-16, 23, 0, 0xe0d4b8, 0xa84830); home(-26, 23, 0, 0xc8d0c0, 0x8a4a3a); home(-36, 23.5, 0, 0xe8c8a8, 0x9a3a2a);
    home(-18, 37, Math.PI, 0xd8c0c0, 0x7a4430); home(-31, 37, Math.PI, 0xe0d8a8, 0xa85030);
    // washing, a broom, a table laid for two
    b.beam('rope', [-22, 4.4, 26], [-22.6, 4.4, 34], 0.04);
    for (let i = 0; i < 5; i++) b.cloth(-22.1 - i * 0.12, 3.1, 27.2 + i * 1.4, 0.9, 1.2, [0xe8e4d8, 0x5a7aa8, 0xc86868, 0xe8e4d8, 0x88a868][i], { yaw: Math.PI / 2 });
    b.table(-42, 30, Math.PI / 2); b.bench(-43.3, 30, Math.PI / 2); b.bench(-40.7, 30, -Math.PI / 2);
    for (const s of [-0.4, 0.4]) { b.cyl('bone', -42, 0.82, 30 + s, 0.22, 0.04, { color: 0xf0e8d8, ghost: true }); b.cyl('glass', -41.7, 0.82, 30 + s, 0.08, 0.25, { color: 0xc86040, ghost: true }); }
    b.part('crystal', 'glow', -42, 0.82, 30, 0.12, 0.4, 0.12, { glow: true, color: WARM, solid: false });
    b.light(-42, 2, 30, WARM, 0.8, 7);
    b.beam('wood', [-11.4, 0, 27.6], [-11.1, 1.6, 27.1], 0.09); b.box('thatch', -11.45, 0, 27.65, 0.55, 0.45, 0.25, { solid: false });
    b.fountain(-7.5, 30, 0.5, 'marble');
    b.npc(-12, 29, { name: 'The Sweeper', role: 'porter', race: 'human', lines: ['Wipe the mud off your boots before you step on the tiles.', 'My kin will be back before supper, so I keep the threshold swept and the lamps lit.', 'You\'ve got fen clay on your heels, and soot from the crypts under the sunken church.', 'The chamberlain up in the dome turns away every caller. He always hated muddy boots on his marble.', 'I rested by a round pool in the woods once. Peaceful water, and not a single cobble to sweep.'], quest: 'Bring her the Last Chamberlain\'s seal, so she may be told the court is adjourned.' });
    b.chest(-37, 39.5, 3, { hidden: true });
    b.lore(-35, 26.8, 'A child\'s slate on a doorstep', 'Dear whoever reads this, we have walked south to the new city. Mother says you will keep the front step clean, though you do not have to.');
    b.shrine(10, 49, 'Old Vael, at the Arch');

    // ---------------------------------------------------------------- secrets and the forest
    // the royal well stair: behind the leaning tower
    b.well(-24, -44); b.chest(-35, -44, 4, { hidden: true });
    b.grave(-33, -45, 0.2); b.lore(-37, -42, 'Astronomer\'s marker', 'I have taken the glass up to the mountain ridge to watch him from afar. As long as my spire stands, the road below remains at risk.');
    b.chest(45.5, 19, 3, { hidden: true }); b.chest(-39, -27, 2, { hidden: true });
    b.lore(19, 41, 'Guild ledger, mostly pulp', 'Paid the Durn masons in royal promissory notes. Masons say stone outlasts paper.');
    for (const [x, z] of [[-10, 2], [12, -2], [-13, 16], [11, 26], [-32, 6], [34, -18], [-8, 46], [26, 24], [-22, -34], [20, -46], [50, -18], [-52, 30], [-12, -12]] as const) b.grove(['bush', 'bush', 'birch', 'oak'], x, z, 3.5, 4, 0.7, 1.2);
    for (const [x, z] of [[-55, -18], [-50, -42], [-30, -58], [0, -63], [26, -56], [50, -52], [64, -8], [62, 22], [58, 58], [30, 63], [-24, 62], [-56, 50], [-64, -2], [-42, 60], [44, 32], [-52, 2]] as const) b.grove(['oak', 'maple', 'oak', 'birch', 'bush'], x, z, 8, 9, 1, 1.6);
    b.tree('giant', 40, 30, 0.6);
    for (const [x, z] of [[-29, -12], [18, 15], [24, -27]] as const) b.crystal(x, z, 1.1, WRAITH);
    b.lair(-2, 8, 'wraith', 2, { level: 10, radius: 6 });
    b.lair(-28, -18, 'skeleton', 4, { level: 9, radius: 7 });
    b.lair(30, -24, 'skeleton', 3, { level: 9, radius: 6 });
    b.lair(34, 36, 'wolf', 4, { level: 8, radius: 7 });
    b.lair(-46, 14, 'spider', 3, { level: 8, radius: 5 });
  },
});
