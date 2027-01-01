import { defineLocation } from '../location';
import { shade } from '../builder';
import { TAU } from '../../core/math';

// The Palimpsest. A tower made of its own ledgers: each year's books are bricked in under the next, turned a few degrees so the
// weight sits, and from the road it looks like a stack somebody has been meaning to put away for three hundred years.
// Around the foot, washed pages hang to dry. They are not blank. They are very nearly blank.

const VELLUM = 0xd8c89c, INK = 0x2e3052, BOARD = [0x6e2e2a, 0x2c4a44, 0x34365e, 0x7a5a2e, 0x4a2e48], STONE = 0x8a867c, LAMP = 0x9ae0b0;

export default defineLocation({
  id: 'palimpsest',
  tagline: 'A tower built of bound ledgers, where every sheet has been scraped and inked anew.',
  settlement: { faction: 'free', pop: 6, races: { human: 4, sylfen: 2, ashen: 1 }, wealth: 2, yields: { food: 1.2, herbs: 0.4 } },

  terrain(t) {
    t.flatten(0, 0, 30, 0, 8);
    t.paint(0, 0, 14, 'flagstone', 0.35);
    t.road([[33, 4], [20, 5], [11, 8], [2, 9]], 3, 'path');
    t.road([[2, 9], [-8, 12], [-18, 9]], 2.4, 'path');
    t.road([[2, 9], [0, 3], [0, -2]], 2.6, 'flagstone', false);
    // the scraping pool, where the ink goes
    t.lake(-15, -13, 6.5, 1.4, -0.35, 0.1);
    t.paint(-15, -13, 9, 'flagstone', 0.3);
  },

  build(b) {
    // ------------------------------------------------------------- the stack
    b.cyl('darkstone', 0, -1, -8, 8.2, 1.6, { color: 0x4a4650, walk: true });
    let y = 0.6, yaw = 0.2;
    for (let i = 0; i < 17; i++) {
      const w = 11.5 - i * 0.34 + ((i * 5) % 3) * 0.7, d = 8.6 - i * 0.28 + ((i * 7) % 4) * 0.4, h = 1.05 + ((i * 3) % 3) * 0.22, c = BOARD[(i * 2) % 5];
      const ox = Math.sin(i * 1.7) * 0.5, oz = -8 + Math.cos(i * 2.3) * 0.45;
      yaw += 0.13 + (i % 3) * 0.04;
      // boards, then pages inside them, then the next pair of boards: a book, at the size of a room
      b.box('leather', ox, y, oz, w, 0.22, d, { yaw, color: c, solid: i < 3, fixed: i < 2 });
      b.box('paper', ox + Math.cos(yaw) * 0.25, y + 0.22, oz - Math.sin(yaw) * 0.25, w - 0.7, h - 0.44, d - 0.4, { yaw, color: shade(VELLUM, 0.88 + ((i * 11) % 5) * 0.05), solid: i < 3, fixed: i < 2 });
      b.box('leather', ox, y + h - 0.22, oz, w, 0.22, d, { yaw, color: shade(c, 1.1), solid: false, walk: i === 16 });
      b.box('leather', ox - Math.cos(yaw) * (w / 2 - 0.18), y, oz + Math.sin(yaw) * (w / 2 - 0.18), 0.45, h, d + 0.08, { yaw, color: shade(c, 0.85), solid: false });
      for (const s of [-0.28, 0.28]) b.box('gold', ox - Math.cos(yaw) * (w / 2 + 0.06) + Math.sin(yaw) * d * s, y + 0.05, oz + Math.sin(yaw) * (w / 2 + 0.06) + Math.cos(yaw) * d * s, 0.08, h - 0.1, 0.18, { yaw, color: 0xc8a050, solid: false });
      // windows between the pages
      if (i % 2 === 1) for (const s of [-1, 1]) b.box('glow', ox + Math.sin(yaw) * (d / 2 - 0.16) * s, y + 0.34, oz + Math.cos(yaw) * (d / 2 - 0.16) * s, 0.55, h - 0.6, 0.12, { yaw, night: true, color: LAMP, ghost: true });
      // loose leaves working their way out
      if (i % 3 === 2) b.box('paper', ox + Math.sin(yaw) * (d / 2 + 0.5), y + h * 0.4, oz + Math.cos(yaw) * (d / 2 + 0.5), 1.6, 0.05, 1.2, { yaw: yaw + 0.3, roll: 0.14, pitch: 0.2, color: VELLUM, solid: false, ghost: true });
      y += h;
    }
    // the last book lies open on top, and the pen is still in it
    for (const s of [-1, 1]) {
      b.box('leather', s * 2.6, y + 0.1, -8, 5.4, 0.25, 6.2, { roll: s * 0.2, color: BOARD[0], solid: false });
      for (let k = 0; k < 4; k++) b.box('paper', s * (2.5 - k * 0.12), y + 0.34 + k * 0.1, -8, 4.9 - k * 0.3, 0.06, 5.8 - k * 0.2, { roll: s * (0.22 + k * 0.04), color: shade(VELLUM, 1 + k * 0.03), solid: false });
      for (let k = 0; k < 7; k++) b.box('void', s * 2.6, y + 1.08 + s * 0, -10.2 + k * 0.72, 3.2 - (k % 3) * 0.7, 0.03, 0.14, { roll: s * 0.22, color: INK, ghost: true });
    }
    b.beam('bone', [1.4, y + 0.6, -8.4], [6.8, y + 9.5, -10.5], 0.5, { color: 0xe8e0c8, shape: 'cyl' });
    for (let k = 0; k < 9; k++) { const u = 0.35 + k * 0.075, x = 1.4 + 5.4 * u, yy = y + 0.6 + 8.9 * u, z = -8.4 - 2.1 * u, l = 2.2 - Math.abs(k - 4) * 0.3; for (const s of [-1, 1]) b.box('cloth', x + s * l * 0.42, yy - s * l * 0.22, z, l, 0.09, 0.7, { roll: -s * 0.55, color: k % 2 ? 0xe0dcc8 : 0xb8c0d8, solid: false }); }
    b.cone('metal', 1.4, y - 0.1, -8.4, 0.35, 0.9, { color: 0x3a3a40, solid: false });
    const lamp = b.sphere('glow', 0, y + 2.2, -8, 0.55, { glow: true, color: LAMP, solid: false });
    b.light(0, y + 2.6, -8, LAMP, 1.9, 30, { part: lamp, flicker: 0.06 });

    // the door at the foot, between two stone clerks
    b.box('darkstone', 0, -0.2, -2.5, 3.4, 3.8, 1.1, { color: 0x55505a });
    b.box('void', 0, 0, -1.93, 1.9, 2.8, 0.14, { ghost: true });
    b.part('arch', 'whitestone', 0, 0, -1.8, 3.2, 3.7, 0.5, { color: 0xa8a294 });
    for (const s of [-1, 1]) {
      b.statue(s * 3.2, -1.2, 3.4, 'whitestone', 0, 'robed');
      b.box('paper', s * 3.2, 2.0, -0.6, 0.9, 0.12, 0.7, { pitch: -0.4, color: VELLUM, solid: false });
      b.lamp(s * 5.2, 1.5, LAMP, 2.6);
    }
    b.spot('sit', 0, 0.5);

    // ------------------------------------------------------------- washed pages, on lines
    const line = (ax: number, az: number, bx: number, bz: number, h: number) => {
      for (const [x, z] of [[ax, az], [bx, bz]] as const) b.box('wood', x, b.g(x, z) - 0.2, z, 0.18, h + 0.4, 0.18);
      b.beam('rope', [ax, b.g(ax, az) + h, az], [bx, b.g(bx, bz) + h, bz], 0.04, { ghost: true });
      const n = Math.floor(Math.hypot(bx - ax, bz - az) / 1.25), ry = Math.atan2(bx - ax, bz - az) + Math.PI / 2;
      for (let i = 1; i < n; i++) { const u = i / n, x = ax + (bx - ax) * u, z = az + (bz - az) * u, l = b.rng.range(1.1, 1.8); b.box('paper', x, b.g(x, z) + h - l - Math.sin(u * Math.PI) * 0.15, z, 0.95, l, 0.04, { yaw: ry, roll: b.rng.range(-0.06, 0.06), color: shade(VELLUM, b.rng.range(0.85, 1.12)), solid: false }); }
    };
    line(-22, 2, -10, -3, 3.2); line(-22, 6, -11, 3, 2.9); line(10, -16, 22, -10, 3.3); line(9, -20, 21, -15, 3.0);

    // ------------------------------------------------------------- the pool where ink goes to be forgotten
    for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; if (i === 3) continue; b.box('whitestone', -15 + Math.sin(a) * 7.2, -0.5, -13 + Math.cos(a) * 7.2, 3, 0.75, 0.8, { yaw: a, color: shade(0x9a9484, 0.9 + (i % 3) * 0.08) }); }
    for (let i = 0; i < 5; i++) b.box('paper', -15 + Math.sin(i * 2.4) * 3, -0.32, -13 + Math.cos(i * 1.7) * 3.2, 1, 0.04, 0.7, { yaw: i, color: shade(VELLUM, 0.8), ghost: true });
    b.cyl('darkstone', -15, -1.4, -13, 1.1, 2.6, { color: 0x3a3848 });
    const bowl = b.part('taper', 'marble', -15, 1.2, -13, 1.6, 0.7, 1.6, { color: 0xc8c4b8, roll: Math.PI });
    b.sphere('glow', -15, 2.3, -13, 0.3, { glow: true, color: 0x7080ff, solid: false });
    b.light(-15, 2.6, -13, 0x8090ff, 1.0, 12, { part: bowl });
    b.spot('pray', -9.5, -8.5);
    b.lore(-8.6, -7.6, 'Cut into the rim of the pool', 'Whatever memory you spend in this basin is spent for good. Record your errand before you cast, lest you forget why you came.');

    // ------------------------------------------------------------- where people sleep, eat and argue
    b.house({ x: 17, z: -2, yaw: -Math.PI / 2, w: 8, d: 7, use: 'tavern', beds: 4, wall: 'plaster', wallColor: 0xb0a488, roofMat: 'slate', roofColor: 0x4a5070, floors: 1, sign: VELLUM });
    b.house({ x: -19, z: 17, yaw: Math.PI * 0.8, w: 6, d: 5.5, use: 'home', beds: 3, chimney: false, wall: 'stone', roofMat: 'tile', roofColor: 0x6e3630 });
    b.house({ x: 14, z: 19, yaw: -Math.PI * 0.85, w: 6.5, d: 5.5, use: 'library', wall: 'brick', roofMat: 'slate', roofColor: 0x3a4060 });
    // the binder's forge: clasps, mostly
    b.at(23, 13, -Math.PI / 2, () => {
      b.box('brick', -1.5, 0, -1, 1.5, 1.2, 1.3); b.box('glow', -1.5, 0.9, -0.34, 0.7, 0.3, 0.1, { glow: true, color: 0xff6a28, solid: false }); b.light(-1.3, 1.6, 0, 0xff6a28, 0.9, 8); b.box('metal', 0.4, 0, 0, 0.4, 0.8, 0.3); b.spot('work', 0.4, 0.9, { job: 'smith' });
      for (const s of [-1, 1]) for (const u of [-1, 1]) b.box('wood', s * 2.3, 0, u * 1.6, 0.18, 2.5, 0.18);
      b.box('plank', 0, 2.5, 0, 5.2, 0.14, 3.8, { pitch: 0.08, color: 0x5a4028, solid: false });
    });
    b.stall(8, 14, Math.PI, 0x34365e, 'cloth'); b.stall(-8, 18, Math.PI * 0.9, 0x6e2e2a, 'food'); b.stall(12, 6, -Math.PI / 2, 0x2c4a44, 'potion');
    b.well(-9, 8);
    b.shrine(22, 9, 'The Palimpsest');
    // the gate is two shelves and no door
    for (const s of [-1, 1]) { b.box('stone', 29.5, -0.5, 4.5 + s * 3.4, 1.4, 4.6, 1.4, { color: STONE }); for (let k = 0; k < 4; k++) b.box('leather', 29.5, 4.1 + k * 0.32, 4.5 + s * 3.4, 1.7 - k * 0.14, 0.3, 1.2 - k * 0.08, { yaw: k * 0.2 * s, color: BOARD[(k + (s > 0 ? 2 : 0)) % 5], solid: false }); b.lamp(28, 4.5 + s * 2.6, LAMP, 2.4); }
    b.spot('gate', 31, 4.5); b.spot('guard', 28, 2.6); b.spot('guard', 28, 6.4);
    b.fence([[29.5, -4], [27, -16], [18, -25]], 1.1, 'iron'); b.fence([[29.5, 12], [22, 24], [6, 29]], 1.1, 'iron');
    b.crops(-22, -26, 0.1, 0.1); b.crops(25, -13, 6, 5, 0.3, 'vines'); b.crops(-26, 26, 6, 4, -0.5); b.crops(2, -25, 8, 4, 0, 'cabbage'); b.spot('work', 2, -25, { job: 'farmer' }); b.spot('work', 25, -13, { job: 'farmer' });
    b.spot('work', -6, 1, { job: 'scribe' }); b.spot('work', -12, 6, { job: 'scribe' });
    for (const [x, z] of [[-24, -4], [-11, 24], [6, -22]] as const) b.bench(x, z, Math.atan2(-x, -z));
    b.table(-12, 1.5, 0.4); b.shelf(-13.8, 2.6, 2.2, true);
    for (let i = 0; i < 8; i++) { const x = -11 + Math.sin(i * 2.6) * 2.4, z = 2.5 + Math.cos(i * 1.9) * 2; b.box('leather', x, b.g(x, z) + 0.02, z, 0.5, 0.14, 0.38, { yaw: i, color: BOARD[i % 5], ghost: true }); }

    // ------------------------------------------------------------- people who are not anybody else
    b.npc(-4, 2.5, { name: 'Orsolet Quennel', role: 'scribe', race: 'sylfen', color: INK, weapon: 'staff', level: 8, lines: ['My daybook notes that I have met you already, though the ink looks fresh enough to be a greeting in advance.', 'Every working draws on something you remember, so we ink the fact onto vellum before it leaves our heads.', 'When a shelf fills, we brick the old ledgers into the walls and build higher. Above you stand eleven centuries of clerks reminding themselves of their mothers\' names.', 'The lintel on the far staircase claims our scribes scraped an older history from these skins. That may be true, though no ledger here admits it.'] });
    b.npc(9, 12, { name: 'Beadle Cope', role: 'porter', race: 'human', color: 0x5a5a44, lines: ['I mind the front door and don\'t touch the ink. Somebody\'s got to remember where the coal cellar and the privy are.', 'Half the scholars ask me their own names once a month, and I give them back free of charge.', 'If a clerk tells you the same story twice, hear it out kindly. To them it\'s brand new.', 'The Keeper locks a book for every soul in this tower. When I asked to see mine, she had to check the index to remember which one I was.'], quest: 'Carry a page to Old Vael and see whether anything there remembers it.' });

    // ------------------------------------------------------------- hidden things
    b.chest(-2.5, -18.5, 3, { hidden: true });
    b.lore(-4, -17, 'A page that blew out', '"If I have forgotten why I left her, then perhaps she is still setting two bowls on the table, and I should walk back to see." The lower half has been washed clean.');
    b.chest(-25, 11, 2, { hidden: true });
    b.rocks(-28, 12, 3, 5, 0.6, 1.8); b.rocks(4, -30, 5, 6, 0.6, 2);
    for (const [x, z] of [[-29, -4], [30, -22], [30, 24], [-16, 32]] as const) b.grove('birch', x, z, 4, 4, 0.7, 1.1);
    b.tree('willow', -24, -18, 1.3); b.tree('willow', -6, -18, 0.9);
  },
});
