import { shade } from '../builder';
import type { Pt } from '../builder';
import { defineLocation } from '../location';

// Redgallow: a red pit in a red canyon. The overseers live up on the Tooth, the hired men by the
// road, and the thralls in a fenced row at the lip of the hole they dig. The gallows faces both.

const PIT = { x: 9, z: 3 };
const RINGS = [[27, -4], [19, -8], [11, -12]] as const;
const P = (a: number, d: number): [number, number] => [PIT.x + Math.sin(a) * d, PIT.z + Math.cos(a) * d];
/** ramps down: angle, level index */
const RAMPS: [number, number][] = [[-1.55, 0], [1.9, 0], [0.35, 1], [3.45, 1], [-2.1, 2]];
const RED = 0xa4522e;

export default defineLocation({
  id: 'redgallow',
  tagline: 'A red sandstone pit where the gallows stands high on the rim in plain sight of the chain gangs.',
  settlement: { faction: 'chain', pop: 16, slavery: true, races: { human: 6, durn: 4, gorrak: 2, fenling: 2, ashen: 2 }, wealth: 2, yields: { ore: 5, gems: 2 } },

  terrain(t) {
    t.flatten(0, 0, 52, 0, 8);
    t.paintFn(0, 0, 60, () => (t.rng.chance(0.1) ? 'gravel' : 'redsand'));
    // canyon walls
    for (const [x, z, r, h] of [[-36, -39, 9, 8.6], [-18, -50, 9, 15], [30, -43, 14, 9], [49, -24, 8, 13], [-52, 18, 8, 9], [-46, 46, 11, 12], [34, 44, 15, 10], [52, 26, 8, 16]] as const) {
      t.plateau(x, z, r, h, 3, 0.2);
      t.paint(x, z, r + 4, 'cliff', 0.25);
      t.paint(x, z, r - 3, 'redsand', 0.3);
    }
    // the open pit, three benches deep
    for (const [r, h] of RINGS) t.sculpt(PIT.x, PIT.z, r + 2, (_x, _z, old, d) => (d <= r ? h : d < r + 1.8 ? h + (old - h) * ((d - r) / 1.8) : old));
    t.paint(PIT.x, PIT.z, 27, 'gravel', 0.1);
    t.paint(PIT.x, PIT.z, 10, 'redsand', 0.3);
    t.road([[-32, 45], [-24, 30], [-22, 12], [-24, -6], [-8, -30], [-5, -55]], 4.2, 'path', false);
    t.road([[-22, 12], [-18.5, 6]], 4, 'path', false);
    t.road([[-8, -30], [14, -28], [36, -14], [55, -19]], 3.4, 'path', false);
  },

  build(b) {
    const rock = (x: number, z: number, s: number, y?: number) => b.part('rock', 'sandstone', x, y ?? b.g(x, z) - s * 0.3, z, s * b.rng.range(1.2, 1.8), s * b.rng.range(0.9, 1.6), s * b.rng.range(1.1, 1.6), { yaw: b.rng.range(0, 6), color: shade(RED, b.rng.range(0.75, 1.15)) });
    // strata on the canyon faces
    for (const [x, z, r, h] of [[-36, -39, 9, 8.6], [-18, -50, 9, 15], [30, -43, 14, 9], [49, -24, 8, 13], [-52, 18, 8, 9], [-46, 46, 11, 12], [34, 44, 15, 10], [52, 26, 8, 16]] as const) {
      const n = Math.round(r * 1.1);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + b.rng.range(-0.1, 0.1), X = x + Math.sin(a) * (r + 1.3), Z = z + Math.cos(a) * (r + 1.3);
        if (Math.hypot(X - PIT.x, Z - PIT.z) < 31) continue;
        b.part('rock', 'sandstone', X, -1, Z, b.rng.range(3.5, 6), h * b.rng.range(0.55, 1.15), b.rng.range(3, 4.5), { yaw: a, color: shade(RED, b.rng.range(0.7, 1.05)) });
        if (i % 3 === 0) b.box('sandstone', X, h * 0.55, Z, 4.5, 0.5, 3.6, { yaw: a, color: 0xc8804a, solid: false });
      }
    }

    // ---------------- the pit: bench faces, timbering, ramps
    RINGS.forEach(([R, lo], ri) => {
      const hi = ri === 0 ? 0 : RINGS[ri - 1][1], n = Math.round((Math.PI * 2 * R) / 4);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 - Math.PI;
        if (RAMPS.some(([ra, rl]) => rl === ri && Math.abs(Math.atan2(Math.sin(a - ra), Math.cos(a - ra))) * R < 3.6)) continue;
        const [x, z] = P(a, R + 1);
        b.box('sandstone', x, lo - 0.5, z, (Math.PI * 2 * R) / n + 0.3, hi - lo + 0.55, 1.6, { yaw: a, color: shade([0xb0603a, 0x985034, 0x804430][ri], b.rng.range(0.88, 1.1)) });
        const [ix, iz] = P(a, R + 0.05);
        if (i % 4 === 0) { b.box('wood', ix, lo, iz, 0.3, hi - lo, 0.3, { solid: false }); b.box('wood', ix, hi - 0.5, iz, 3.4, 0.28, 0.35, { yaw: a, solid: false }); }
        if (i % 7 === 3) b.box('rust', ix, lo + 1.2, iz, b.rng.range(0.8, 2.2), 0.45, 0.15, { yaw: a, roll: 0.2, ghost: true, color: 0x5a7a88 });
      }
    });
    for (const [a, l] of RAMPS) {
      const R = RINGS[l][0], lo = RINGS[l][1], run = 9;
      const [x, z] = P(a, R + 2.6 - run / 2);
      b.stairs(x, z, a + Math.PI, 3, run, 4, 'plank', lo, 0x6a4a2e);
    }
    // carts, ore heaps, workers' places
    const ore = (x: number, z: number) => { for (let i = 0; i < 5; i++) b.part('rock', 'darkstone', x + b.rng.range(-1, 1), b.g(x, z) - 0.2, z + b.rng.range(-1, 1), b.rng.range(0.6, 1.3), b.rng.range(0.5, 1), b.rng.range(0.6, 1.2), { color: b.rng.pick([0x5a3a34, 0x6a4440, 0x4a3a3a]), solid: false }); if (b.rng.chance(0.6)) b.part('crystal', 'crystal', x, b.g(x, z), z, 0.3, 0.8, 0.3, { color: 0xd86048, glow: true, roll: 0.4, solid: false }); };
    for (const [a, d] of [[0.9, 23], [-0.6, 23], [2.6, 23], [-2.7, 15], [1.3, 15], [-0.9, 6], [1.5, 7], [3.0, 6]] as const) { const [x, z] = P(a, d); ore(x, z); b.spot('work', x + 1.4, z, { job: 'miner' }); }
    b.cart(...P(-0.2, 23), 1.4, 'empty'); b.cart(...P(2.3, 15), -0.6, 'empty'); b.cart(...P(0.6, 7), 2.2, 'crates');
    b.cage(...P(1.0, 15), 2.2, 2.2); b.cage(...P(-1.8, 23.2), 2.2, 2.2);
    for (const [a, d] of [[1.3, 24], [-1.1, 15.5], [2.9, 14], [-2.6, 8]] as const) b.torch(...P(a, d), 2);
    // the adit down into the deep workings
    b.at(PIT.x + 1, PIT.z - 7.8, 0, () => {
      b.box('sandstone', 0, -0.5, -2.6, 7.5, 5, 2.2, { color: 0x6a3624 });
      b.box('darkstone', 0, 0, -1.45, 3.2, 3.2, 0.15, { ghost: true, color: 0x050303 });
      for (const s of [-1, 1]) { b.box('darkwood', s * 1.85, 0, -1.2, 0.5, 3.6, 0.6); b.torch(s * 2.8, -0.9, 1.9); }
      b.box('darkwood', 0, 3.4, -1.2, 4.8, 0.55, 0.7, { solid: false });
      b.box('plank', 0, 4.1, -1.2, 2.6, 0.7, 0.12, { solid: false, color: 0x8a2a1a });
      for (const s of [-0.6, 0.6]) b.box('rust', s, 0.02, 1, 0.14, 0.08, 4.6, { ghost: true });
      b.door(0, -0.4, 'the-pit', 'Descend into the Pit', Math.PI);
      b.arrive(0, 3.6, 'the-pit');
    }, -12);

    // ================================================================ the Gallows - seen from everywhere
    b.at(...P(-0.55, 31.5), -0.55 + Math.PI, () => {
      b.box('darkwood', 0, -0.5, 0, 13, 2.1, 4.5, { walk: true, color: 0x3a241a });
      b.stairs(-8, 0, -Math.PI / 2, 2, 3, 1.6, 'darkwood', 0);
      for (const x of [-5.5, 0, 5.5]) { b.box('darkwood', x, 1.6, 0, 0.7, 11, 0.7); b.beam('darkwood', [x, 10, 0], [x + (x > 0 ? -1.8 : 1.8), 12.4, 0], 0.3); }
      b.box('darkwood', 0, 12.4, 0, 13.4, 0.7, 0.9, { solid: false });
      for (const x of [-3.7, -1.9, 2.2, 4]) { b.cyl('rope', x, 8.4, 0, 0.07, 4, { ghost: true }); b.part('ring', 'rope', x, 7.6, 0, 0.9, 0.9, 1.4, { solid: false }); }
      b.cloth(-5.5, 5.5, 0.45, 1.6, 4.6, 0x701410); b.cloth(5.5, 5.5, 0.45, 1.6, 4.6, 0x701410);
      b.sphere('bone', 0, 13.5, 0, 0.55, { solid: false });
      b.torch(-6, 1.9, 1.5, 1.6); b.torch(6, 1.9, 1.5, 1.6);
    });
    b.lore(...P(-0.42, 29), 'A board nailed to the gallows', 'The quota is the law. Scored beneath with an iron nail are seven names and the line: they counted our days, and we counted theirs.');

    // ================================================================ the great treadwheel crane, over the east lip
    b.at(...P(1.45, 30), 1.45 + Math.PI, () => {
      b.box('darkwood', 0, -0.3, 0, 5, 0.8, 5, { walk: true });
      for (const s of [-1.6, 1.6]) { b.beam('darkwood', [s, 0, -2], [s * 0.3, 11, 0], 0.55); b.beam('darkwood', [s, 0, 1.5], [s * 0.3, 11, 0], 0.55); }
      b.part('ring', 'wood', 0, 0.6, -1, 7, 7, 4, { yaw: Math.PI / 2, solid: false });
      for (let i = 0; i < 6; i++) b.part('box', 'wood', 0, 4.1, -1, 0.2, 3.3, 0.2, { yaw: Math.PI / 2, roll: (i / 6) * Math.PI * 2, spin: true, solid: false });
      b.beam('darkwood', [0, 8, -3], [0, 13.5, 11], 0.6);
      b.beam('rope', [0, 11, 0], [0, 13.5, 11], 0.1); b.beam('rope', [0, 13.5, 11], [0, -2, 11], 0.07);
      b.box('plank', 0, -3.4, 11, 2.2, 1.4, 2.2, { solid: false });
      b.spot('work', 0, -3.5, { job: 'porter' });
    });

    // ================================================================ the Tooth: the overseer's house above it all
    b.stairs(-16, -37, -Math.PI / 2, 2.6, 13, 8.98, 'sandstone', 0, 0xb8683e);
    b.box('plank', -26, 8.68, -37, 8, 0.3, 3.2, { walk: true, solid: false });
    b.house({ x: -38, z: -39, yaw: 0.55, w: 9, d: 7, floors: 2, wall: 'sandstone', wallColor: 0xc08058, frame: 'darkwood', roof: 'hip', roofMat: 'slate', roofColor: 0x4a3440, lit: 0xffd080 });
    b.banner(-32, -34, 0x701410, 7, 0.6); b.spot('guard', -12, -36);
    b.chest(-41, -44, 3);
    b.npc(-33.5, -37.5, { name: 'Overseer Grule', role: 'slaver', faction: 'chain', color: 0x4a1a10, weapon: 'whip', lines: ['Hit the daily quota or eat cold gruel. The tally stone never tires.', 'The Hierarch demands sunstone for his signet. He can pay me in silver marks, not fresh thralls.', 'Two shifts went missing in the lower galleries this week. I sent another gang down to haul the carts back.'], quest: 'Put down the unrest in the lower gallery, or help lead it.' });

    // ================================================================ thrall row, fenced to the lip
    for (const [x, z, y] of [[-26, 24, 2.2], [-31, 17, 1.8], [-33, 9, 1.55]] as const) {
      b.at(x, z, y, () => b.building(3.2, 2.2, true, () => {
        b.box('plank', 0, -0.2, -2, 6.4, 2.5, 0.3, { color: 0x5a4030 }); for (const s of [-1, 1]) b.box('plank', s * 3.1, -0.2, 0, 0.3, 2.3, 4, { color: 0x544032 });
        b.box('plank', -2, -0.2, 2, 2.4, 2.1, 0.3, { color: 0x4a3628 }); b.box('plank', 2, -0.2, 2, 2.4, 2.1, 0.3, { color: 0x4a3628 });
        b.part('gable', 'thatch', 0, 2.3, 0, 7, 1.4, 4.8, { color: 0x6a4a2a, solid: false });
        for (const s of [-2, 0, 2]) b.box('thatch', s, 0, -0.9, 1.1, 0.2, 2, { solid: false, color: 0x8a7038 });
        b.spot('home', 0, 0, { beds: 3, use: 'pen' }); b.spot('pen', 0, 0.8, { cap: 3 });
      }));
    }
    b.fence([[-22, 30], [-38, 22], [-41, 2], [-30, -4]], 2.6, 'palisade');
    b.campfire(-24, 13);
    b.npc(-25.5, 15.5, { name: 'Oru Flint Eye', role: 'thrall', race: 'durn', color: 0x6a5a4a, lines: ['Born under stone, and I know the sound of a seam about to slip. This whole pit is ready to go.', 'One brass key unlocks every cage in the lower gallery, and the keeper wears it inside his collar.', 'When the great treadwheel stops turning without an order, that is our signal to break the bars.'], quest: 'Jam the great crane and open the cages below.' });
    b.chest(-32, 6, 1, { hidden: true });
    b.lore(-31.5, 11, 'Under a sleeping mat', 'A map of the workings drawn in red ore dust on sacking. One deep gallery is circled with a small sun marked inside.');

    // ================================================================ the road side: saloon, smithy, store, barracks
    b.house({ x: -34, z: 34, yaw: 2.5, w: 10, d: 8, floors: 2, use: 'tavern', wall: 'plank', wallColor: 0x7a4a30, roof: 'gable', roofMat: 'slate', sign: 0xa83828 });
    b.npc(-29, 30, { name: 'Widow Scree', role: 'innkeeper', shop: 'general', lines: ['Welcome to the Noose and Bucket. Drink your ale fast before the quarry grit settles in the bottom.', 'I draw pints for the watch at the bar and leave loaves by the back fence. Keep quiet about the bread.', 'The north road leads to the pilgrims. They pay silver for red cloth and never haggle over the yardage.'] });
    b.house({ x: 2, z: -37, yaw: 0.1, w: 8, d: 6, use: 'smith', wall: 'sandstone', frame: null, roof: 'flat', roofMat: 'sandstone' });
    b.npc(2, -32, { name: 'Tamsk', role: 'smith', shop: 'smith', weapon: 'hammer', lines: ['Mining picks, iron wedges, and leg shackles. Picks snap in this sandstone faster than I can temper them.', 'East over the ridge sits a ruined dome that hums after dark. Iron mined near that hill holds a strange temper.'] });
    b.house({ x: 13, z: -36, yaw: -0.2, w: 11, d: 7, use: 'barracks', beds: 8, wall: 'sandstone', wallColor: 0x9a6840, frame: 'darkwood', roof: 'hip', roofMat: 'slate', roofColor: 0x4a3440 });
    b.house({ x: -38, z: -12, yaw: Math.PI / 2, w: 7, d: 6, use: 'store', wall: 'sandstone', frame: null, roof: 'flat', roofMat: 'sandstone' });
    b.stall(-17, 30, -1.9, 0x8a3a1a, 'food'); b.stall(-14, 22, -1.5, 0x5a4a2a, 'metal'); b.stall(-28, -18, 1.3, 0x7a2a2a, 'cloth');
    b.well(-32, -22);
    b.shrine(-12, 36, 'Redgallow Road');
    b.gate(-27.5, 40, 0.55, { w: 5, h: 6, mat: 'darkwood', banner: 0x701410 });
    for (const [x, z] of [[-12, -26], [-30, -6], [-19, 18], [4, -31]] as const) b.lamp(x, z, 0xff8a38);
    b.spot('guard', 18, -27); b.spot('guard', -18, -2); b.spot('patrol', -22, 4); b.spot('patrol', 4, -27); b.spot('patrol', -2, 33);
    // behind a fallen slab in the northeast wall: someone's way out, unfinished
    b.part('box', 'sandstone', 35, 0, -26, 3.5, 4, 0.8, { yaw: -0.6, roll: 0.45, color: shade(RED, 0.9) });
    b.chest(37.5, -27.5, 3, { hidden: true });
    b.lore(38.8, -26, 'A scraped hollow', 'Two years of gouge marks four paces deep into the cliff face, beside a tally and a half rubbed plea: nearly through.');

    for (let i = 0; i < 26; i++) { const x = b.rng.range(-50, 50), z = b.rng.range(-50, 50); if (Math.hypot(x - PIT.x, z - PIT.z) > 34 && Math.hypot(x, z) > 40) rock(x, z, b.rng.range(0.6, 2)); }
    b.grove(['dead', 'cactus'], 40, 2, 8, 6); b.grove(['dead', 'bush'], -8, 48, 8, 5);
  },
});
