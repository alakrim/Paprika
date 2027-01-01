import { defineLocation } from '../location';
import { Builder, shade } from '../builder';
import { lerp, TAU } from '../../core/math';

// Greywick: a town that eats a forest. The log flume comes down off the north hill into the mill pond;
// the square is the stump of the first great tree they felled. West of the last fence, the old wood watches.

const LOG = 0x7a5432, CUT = 0xc89a64, CROWN = 0x8a2f2a;

export default defineLocation({
  id: 'greywick',
  tagline: 'Timber mills and sawdust streets pressed tight against the dark edge of the old forest.',
  settlement: { faction: 'crown', pop: 14, races: { human: 8, durn: 1, fenling: 1 }, wealth: 2, yields: { wood: 5, food: 1 } },

  terrain(t) {
    t.hill(-6, -40, 24, 11);
    t.flatten(-6, -42, 6, 10.5, 5);
    t.lake(13, -17, 8.5, 1.8, -0.35, 0.12);
    t.paint(0, 2, 22, 'dirt', 0.4);
    t.road([[7, 49], [5, 30], [-3, 18], [-9, 4], [-6, -8]], 4, 'path');
    t.road([[50, 1], [34, 4], [20, 2], [10, 8], [-3, 18]], 3.6, 'path');
    t.road([[-9, 4], [-22, 2], [-36, -2]], 2.6, 'dirt');
    t.paint(19, -5, 8, 'dirt', 0.3);
    t.paint(-30, -8, 16, 'mud', 0.6);
  },

  build(b) {
    const npc = b.npc.bind(b);
    const log = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, r: number, solid = true) => {
      b.beam('bark', [x0, y0, z0], [x1, y1, z1], r * 2, { shape: 'cyl', color: shade(LOG, b.rng.range(0.85, 1.1)), solid });
      const L = Math.hypot(x1 - x0, y1 - y0, z1 - z0);
      for (const [px, py, pz, s] of [[x0, y0, z0, -1], [x1, y1, z1, 1]] as const) {
        const dx = ((x1 - x0) / L) * s, dy = ((y1 - y0) / L) * s, dz = ((z1 - z0) / L) * s;
        b.beam('wood', [px, py, pz], [px + dx * 0.05, py + dy * 0.05, pz + dz * 0.05], r * 1.75, { shape: 'cyl', color: CUT });
      }
    };
    /** pyramid stack of felled trunks, lying along yaw */
    const stack = (x: number, z: number, yaw: number, len: number, rows = 3, r = 0.45) => b.at(x, z, yaw, () => {
      for (let j = 0; j < rows; j++) for (let i = 0; i < rows - j; i++) { const px = (i - (rows - j - 1) / 2) * r * 2, off = b.rng.range(-0.4, 0.4); log(px, r + j * r * 1.7, -len / 2 + off, px, r + j * r * 1.7, len / 2 + off, r, j === 0); }
      for (const s of [-1, 1]) b.box('wood', s * r * rows, 0, 0, 0.18, 1.1, 0.18);
    });
    const stump = (x: number, z: number, r: number, h: number) => {
      const y = b.g(x, z);
      b.cyl('bark', x, y - 0.3, z, r, h + 0.3, { color: 0x5a3d28 });
      b.cyl('wood', x, y + h, z, r * 0.86, 0.04, { color: CUT, ghost: true, solid: false });
    };

    // ================================================================ THE FIRST STUMP (town square)
    b.at(-6, 1, 0, () => {
      b.cyl('bark', 0, -0.4, 0, 6.6, 1.75, { walk: true, color: 0x5e402a });
      // growth rings
      [[6.0, 0xe4bc84], [5.1, 0x6a4428], [4.6, 0xe8c48c], [3.5, 0x744a2a], [2.9, 0xdcb47c], [1.8, 0x684020], [1.3, 0xd8b078], [0.35, 0x503018]].forEach(([r, c], i) => b.cyl('wood', 0, 1.35 + i * 0.014, 0, r, 0.016, { color: c, ghost: true, solid: false }));
      // buttress roots
      for (let i = 0; i < 9; i++) { const a = i * 0.73 + 0.3; if (Math.abs(Math.sin(a - 0.1)) < 0.25 && Math.cos(a) > 0) continue; b.beam('bark', [Math.sin(a) * 6, 1.1, Math.cos(a) * 6], [Math.sin(a) * 9.4, -0.3, Math.cos(a) * 9.4], 1.1, { color: 0x503824, shape: 'taper' }); }
      b.stairs(0, 7.3, 0, 2.8, 2.6, 1.35, 'wood', -0.0, 0x8a6440);
      b.stairs(-7.3, 0, -Math.PI / 2, 2.2, 2.6, 1.35, 'wood', 0, 0x8a6440);
      // the founder's axe, still buried in the wood
      b.box('metal', 1.6, 1.4, -2.2, 0.25, 1.1, 1.5, { roll: 0.35, color: 0x9a7a60, solid: false });
      b.beam('wood', [1.7, 2.1, -2.2], [3.9, 3.9, -2.6], 0.24, { color: 0x6a4a2c });
      b.stall(-2.6, -1.6, 0.25, 0x6a7a3a, 'food');
    });
    // stall frames sit at stump height
    b.table(-4, 3.5, 0.4, 1.4); b.table(-9, 2.5, -0.5, 1.4);
    b.spot('sit', -4, 4.4, {}, 1.4); b.spot('sit', -9, 3.4, {}, 1.4);
    b.lore(-4.6, 4.8, 'Brass plate on the stump', 'Here fell the first giant oak. Six hundred and twelve growth rings counted by Edda Sorrel before the aldermen ordered her to stop. Its heartwood raised the mill, the town gate, and a council table for the Crown.');
    npc(-7.5, 5, { name: 'Foreman Garrick Thorne', role: 'ruler', race: 'human', lines: ['The Crown demands two hundred squared beams before frostfall, yet the Crown never sends its clerks out past these stakes after dusk.', 'Our logging crews swore never to fell past the white boundary stakes. Shifting those stakes fifty paces deeper into the moss does not break the letter of the charter.', 'We lost a full yoke of draft oxen on the Ysmere trail last Tuesday. Found the oak yoke folded clean in two beside the ruts.', 'If one of the forest folk leaves a headless shaft across your saddle, bring that arrow straight to my hall and speak of it to nobody else.'], quest: 'Find out who has been moving the boundary stakes deeper into the old wood.' });
    for (const [x, z] of [[-13.5, 8], [2.6, -3.5], [-13, -6], [1, 8]] as const) b.lamp(x, z, 0xffa850, 3.4);
    for (const [x, z] of [[9, 12], [-7, 24], [2, 33], [22, 2], [-16, 11]] as const) b.torch(x, z, 2);

    // ================================================================ the flume (landmark) and the mill
    const flume: [number, number, number][] = [[-6, 13.2, -40], [2, 12, -34], [9, 9.6, -27], [13.5, 7.4, -20], [16.5, 6, -12], [18, 4.6, -6.5]];
    for (let i = 0; i < flume.length - 1; i++) {
      const [ax, ay, az] = flume[i], [bx, by, bz] = flume[i + 1];
      const L = Math.hypot(bx - ax, bz - az), yaw = Math.atan2(bx - ax, bz - az), sx = Math.cos(yaw), sz = -Math.sin(yaw);
      b.beam('plank', [ax, ay, az], [bx, by, bz], 1.7, { color: 0x6a4a30, thick2: 0.2 });
      for (const s of [-1, 1]) b.beam('wood', [ax + sx * s * 0.85, ay + 0.3, az + sz * s * 0.85], [bx + sx * s * 0.85, by + 0.3, bz + sz * s * 0.85], 0.18, { color: 0x8a6238, thick2: 0.5 });
      b.beam('water', [ax, ay + 0.16, az], [bx, by + 0.16, bz], 1.45, { color: 0xa8dcf0, thick2: 0.12, ghost: true });
      for (let u = 0.25; u < L / 3; u++) void u;
      for (let k = 0; k < Math.ceil(L / 4); k++) {
        const u = (k + 0.5) / Math.ceil(L / 4), x = lerp(ax, bx, u), z = lerp(az, bz, u), y = lerp(ay, by, u), g = b.g(x, z);
        if (y - g < 1) continue;
        for (const s of [-1, 1]) b.beam('wood', [x + sx * s * 1.6, g - 0.6, z + sz * s * 1.6], [x + sx * s * 0.9, y, z + sz * s * 0.9], 0.28, { color: 0x5a3c26, solid: true });
        b.box('wood', x, y - 0.35, z, 2.3, 0.22, 0.22, { yaw, solid: false });
        if (y - g > 4) b.beam('wood', [x + sx * 1.3, g + 1, z + sz * 1.3], [x - sx * 1.0, y - 1.5, z - sz * 1.0], 0.14);
      }
      const mx = lerp(ax, bx, 0.6), mz = lerp(az, bz, 0.6), my = lerp(ay, by, 0.6);
      log(mx - (bx - ax) / L, my + 0.55 + (by - ay) / L * -1, mz - (bz - az) / L, mx + (bx - ax) / L, my + 0.55 + (by - ay) / L, mz + (bz - az) / L, 0.34, false);
    }
    // the spill into the pond
    b.beam('water', [18, 4.6, -6.5], [17.4, -0.4, -9.5], 1.2, { color: 0xc8e4f0, thick2: 0.25, ghost: true });
    // the flume head: a lookout with a winch, reached up the hill
    b.at(-9, -41, 0, () => {
      b.box('plank', 0, 0, 0, 5, 0.35, 5, { walk: true, solid: false });
      for (const s of [-1, 1]) for (const k of [-1, 1]) b.box('wood', s * 2.3, 0, k * 2.3, 0.3, 4.5, 0.3);
      b.part('gable', 'plank', 0, 4.4, 0, 5.8, 1.8, 5.8, { color: 0x5a3c28, solid: false });
      b.cyl('water', 3.1, 0.6, 0.8, 1.3, 2.4, { color: 0x4a3420, ghost: false });
      b.torch(-2, 2, 1.8);
      b.chest(-1.4, -1.6, 2, { y: 0.35 });
      b.spot('guard', 0, 1.5, {}, 0.35);
    });
    b.stairs(-15.2, -33, -0.7, 1.6, 7, 3.4, 'wood', 4.4, 0x6a4a30);
    // sawmill
    b.house({ x: 23, z: -3, yaw: -Math.PI / 2, w: 9, d: 8, wall: 'wood', wallColor: 0x7a5434, roof: 'gable', roofMat: 'plank', roofColor: 0x5a3a2a, roofH: 4, use: 'workshop', frame: 'darkwood', chimney: true });
    b.waterwheel(17.2, -8.8, Math.PI / 2 + 0.2, 2.6, 2.4);
    // saw yard under an open shed
    b.at(19, 7.5, -0.2, () => {
      for (const s of [-1, 1]) for (const k of [-1, 1]) b.box('wood', s * 3.2, 0, k * 2, 0.3, 3.2, 0.3);
      b.part('gable', 'thatch', 0, 3.2, 0, 7.6, 1.8, 5.2, { color: 0x8a7040, solid: false });
      b.box('plank', 0, 0.7, 0, 4.6, 0.3, 1.0);
      log(-2, 1.45, 0, 1.6, 1.45, 0, 0.42, false);
      b.cyl('steel', 1.9, 0.75, 0, 0.9, 0.06, { pitch: Math.PI / 2, ghost: true });
      b.part('ring', 'steel', 1.9, 0.9, 0, 1.9, 1.9, 0.3, { spin: true, solid: false });
      b.spot('work', -1, 1.5, { job: 'lumberjack' }); b.spot('work', 1, -1.5, { job: 'artisan' });
      b.box('sand', -3.5, 0, 2.6, 2, 0.35, 1.6, { solid: false, color: 0xd0aa70 });
    });
    stack(27, 10, 0.1, 6, 4); stack(30, -12, 1.2, 5, 3); stack(14, 16, Math.PI / 2 + 0.1, 5.5, 3, 0.4);
    for (let i = 0; i < 6; i++) { const y = b.g(24 + (i % 3) * 1.3, -10); b.box('plank', 24, y + i * 0.14, -10.5, 4, 0.12, 2, { yaw: (i % 2) * 0.06, color: CUT, solid: i < 3 }); }
    // loading crane
    b.at(27, 3, 0, () => {
      b.box('wood', 0, -0.5, 0, 0.6, 10, 0.6);
      b.beam('wood', [0, 9, 0], [5.5, 10.5, 2], 0.35); b.beam('wood', [0, 6, 0], [2.6, 9.6, 1], 0.25); b.beam('rope', [0, 11, 0], [5.5, 10.5, 2], 0.08);
      b.box('wood', 0, 9.4, 0, 0.35, 2, 0.35, { solid: false });
      b.beam('rope', [5.3, 10.4, 1.9], [5.3, 4.2, 1.9], 0.08);
      log(4, 4, 0.6, 6.6, 4.2, 3.2, 0.5, false);
      b.cloth(0, 9.6, 0.4, 1, 1.8, CROWN);
    });
    npc(16, 9, { name: 'Ysa Kettleby', role: 'lumberjack', race: 'human', lines: ['Watch your footing around the saw blade and stay clear of the wet flume chute.', 'We float the heavy trunks straight down into the pond, though last week something rode one log right through the sluice gate.', 'My grandmother told me the durn of Korrhold pay good iron for seasoned oak pit props, though dragging iron back uphill ruins a mule.'] });

    // ================================================================ homes and trade
    b.house({ x: 8, z: 26, yaw: -Math.PI / 2, w: 11, d: 8, floors: 2, wall: 'wood', wallColor: 0x8a5c38, roof: 'gable', roofMat: 'tile', roofColor: 0x6a3226, use: 'tavern', sign: 0xc89a48 });
    b.at(8, 26, 0, () => { b.bench(-6, -3, -Math.PI / 2); b.barrel(-5.2, 3.2); b.barrel(-5.5, 4.1); b.lamp(-6, 1.5); });
    npc(1.8, 24, { name: 'Widow Annick Sallow', role: 'innkeeper', race: 'human', lines: ['Welcome to the Split Round. Our straw ticks stay dry even when the roof leaks a drop by the chimney.', 'A tall cloaked woman stops in on quiet nights, pays a silver leaf for spiced cider, and keeps her hood low. When silver lands on my bar, I forget faces.', 'Timber carters swear the stone king at Korrhold blinks embers down the pass, though those same carters drink four pints before saying it.'], shop: 'general' });
    b.house({ x: -17, z: 17, yaw: 2.2, w: 7, d: 6, wall: 'wood', wallColor: 0x6e4a2e, roof: 'gable', roofMat: 'thatch', use: 'home', frame: null });
    b.house({ x: -19, z: -12, yaw: 0.5, w: 7.5, d: 6, wall: 'plank', roof: 'gable', roofMat: 'thatch', roofColor: 0x7a6a38, use: 'home' });
    b.house({ x: -6, z: -17, yaw: 0, w: 6, d: 6, floors: 2, wall: 'wood', wallColor: 0x5e4028, roof: 'hip', roofMat: 'plank', use: 'home' });
    b.house({ x: -7, z: 32, yaw: Math.PI / 2 + 0.3, w: 8, d: 6.5, wall: 'plaster', wallColor: 0x9a8a6a, roof: 'gable', roofMat: 'thatch', use: 'home' });
    b.house({ x: 30, z: 18, yaw: Math.PI + 0.3, w: 7, d: 7, wall: 'stone', wallColor: 0x6a6660, roof: 'hip', roofMat: 'slate', use: 'smith', chimney: true, sign: 0x5a5a64 });
    npc(27, 14, { name: 'Ruddock the Sharpener', role: 'smith', race: 'durn', lines: ['Most mornings I dress crosscut teeth, with an occasional short sword for a caravan guard. Swords hold an edge longer than spruce saws.', 'Pulled a leaf shaped arrowhead out of a trunk forty growth rings deep yesterday. Someone\'s held a grudge against these axes for forty summers.', 'Want a broadaxe that stays true through knotty oak, buy Korrhold iron. Want a cheap wedge by sundown, buy from my bench.'], shop: 'smith' });
    b.well(4, 13);
    b.stall(-15, 9, 1.9, 0x8a5a2a, 'metal'); b.stall(10, -1, -1.3, 0x3a5a6a, 'cloth');
    b.crops(-24, 28, 10, 7, 0.6, 'cabbage'); b.fence([[-31, 29], [-24, 36], [-16, 32]], 1.1);
    npc(-22, 24, { name: 'Tib', role: 'porter', race: 'fenling', lines: ['I stack the cordwood and tally every bundle. Got up to forty one yesterday before the foreman told me to quit counting.', 'There\'s a hollow cedar stump out past the west paddock. I fit inside it fine, and you look narrow enough to squeeze in too.', 'Those white boundary posts creep closer to the clearing every single night, one stride at a time.'] });
    b.cart(12, 35, 0.1, 'crates'); b.cart(-1, -6, 1.8, 'hay');
    b.campfire(17, 24);

    // shrine & gates
    b.shrine(14, 40, 'Greywick, by the Cart Road');
    const logGate = (x: number, z: number, yaw: number) => b.at(x, z, yaw, () => {
      for (const s of [-1, 1]) { log(s * 3.2, -0.5, 0, s * 3.2, 5.6, 0, 0.45); b.torch(s * 2.4, 0.9, 2); b.cloth(s * 3.2, 2.4, 0.55, 0.9, 2.2, CROWN); }
      log(-4.4, 5.4, 0, 4.4, 5.4, 0, 0.36, false);
      b.box('plank', 0, 4.1, 0, 3.4, 0.9, 0.18, { solid: false, color: CUT });
      b.spot('gate', 0, 3); b.spot('guard', -2, 1.8); b.spot('guard', 2, 1.8);
    });
    logGate(6.5, 43, 0.05); logGate(44, 1.5, Math.PI / 2);
    b.fence([[10, 43], [26, 36], [37, 22], [43, 6]], 2.4, 'palisade');
    b.fence([[43, -3], [38, -20], [24, -32], [10, -39]], 2.4, 'palisade');
    b.fence([[3, 43], [-12, 40], [-20, 36]], 2.4, 'palisade');
    npc(9, 39, { name: 'Sergeant Pim Harrow', role: 'guard', race: 'human', weapon: 'spear', lines: ['Our spiked wall faces west toward the timber line. East gate only has a toll bar to slow down the Crown tax riders.', 'Merrowby farmers complain their field scarecrow wanders at night. At least theirs is only one bundle of straw instead of an entire forest.'] });

    // ================================================================ the cut ground and the old wood
    for (const [x, z, r, h] of [[-27, -4, 1.3, 0.7], [-33, 8, 1.0, 0.5], [-25, 6, 0.8, 0.6], [-36, -12, 1.6, 0.8], [-29, -20, 1.1, 0.6], [-40, 4, 0.9, 0.5], [-31, 16, 1.4, 0.7], [-23, -26, 0.9, 0.5], [-38, 20, 1.0, 0.6], [-16, -28, 1.2, 0.7]] as const) stump(x, z, r, h);
    log(-34, 0.6, -6, -26, 0.8, -13, 0.6); log(-30, 0.5, 11, -36, 0.5, 15, 0.45);
    // the white stakes
    for (const [x, z] of [[-41, -24], [-43, -12], [-44, 0], [-43, 12], [-40, 24]] as const) { const y = b.g(x, z); b.box('whitestone', x, y - 0.2, z, 0.3, 1.5, 0.3, { roll: b.rng.range(-0.15, 0.15) }); b.box('cloth', x, y + 1.3, z, 0.34, 0.2, 0.34, { color: 0x3a9a80, ghost: true }); }
    b.lore(-42, 2, 'A white stake, freshly moved', 'The empty turf hole lies sixty paces west. Someone has tucked a fresh green leaf into the soil beneath the new post.');
    // hollow stump secret: walls with a gap facing west
    b.at(-35, 27, 0, () => {
      for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; if (i === 10 || i === 11) continue; b.box('bark', Math.sin(a) * 2.6, -0.3, Math.cos(a) * 2.6, 1.25, 1.9 + ((i * 7) % 5) * 0.25, 0.5, { yaw: a, color: shade(0x5a3d28, 0.85 + (i % 3) * 0.1) }); }
      b.chest(0.4, -0.4, 3, { hidden: true });
      b.shroom(-0.8, 0.8, 0.5, 0x68e0c0); b.shroom(0.9, 0.9, 0.35, 0x68e0c0);
      b.lore(0, 0.6, 'Inside the hollow stump', 'Tib\'s private stash, hands off. Contains one horn button, one silver leaf, one headless arrow shaft, and a rough charcoal map of a round pool far to the northwest bordered by white trees.');
    });
    // the last giant, hung with sylfen warnings
    b.tree('giant', -43, -30, 0.7);
    for (let i = 0; i < 6; i++) b.cloth(-40 + Math.sin(i) * 1.2, b.g(-40, -30) + 2.2, -29 + i * 0.55 - 1.5, 0.4, 1.5, i % 2 ? 0x3a9a80 : 0xd8d0b0, { yaw: Math.PI / 2 });
    b.box('glow', -40.6, b.g(-40.6, -30) + 1.6, -28.5, 0.2, 0.2, 0.2, { glow: true, color: 0x68e0c0, solid: false }); b.light(-40, b.g(-40, -30) + 2.2, -28, 0x68e0c0, 0.9, 9);
    b.chest(-37, -32.5, 3, { hidden: true });
    b.lore(-39, -28, 'Ribbons on the old tree', 'Forty one knots tied to the bark. When your tally reaches fifty we cease counting, so come to the Living Gate before that day and leave all iron behind.');
    b.grove(['oak', 'maple', 'oak', 'bush'], -46, 16, 7, 9, 1.2, 1.7);
    b.grove(['oak', 'pine', 'bush'], -34, -36, 9, 14, 1.1, 1.7);
    b.grove(['pine', 'pine', 'oak'], -18, -46, 7, 8, 0.9, 1.4);
    b.grove(['pine', 'birch', 'bush'], 8, -45, 8, 10, 0.8, 1.3);
    b.grove(['oak', 'birch'], 30, -34, 7, 7); b.grove(['oak', 'bush'], 36, 34, 8, 9); b.grove(['maple', 'birch'], -18, 45, 7, 7); b.grove(['birch', 'bush'], 46, -20, 5, 5);
    b.rocks(2, -34, 5, 6, 0.6, 1.6); b.rocks(-18, -38, 4, 5, 0.6, 1.4);
    b.lair(-37, -33, 'wolf', 3, { level: 4, radius: 6 });
  },
});
