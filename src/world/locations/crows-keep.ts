import { defineLocation } from '../location';
import { shade } from '../builder';
import { lerp, TAU } from '../../core/math';

// Crow's Keep: somebody's fine castle, fallen down, with a bandit court squatting in it. A ring of sharpened
// timber round the hill, lookout nests on stilts, a cage yard, and a throne that was not theirs.

const STONE = 0x74706a, DARK = 0x4c4a48, TIMBER = 0x5a4230, BLACK = 0x1c1a20, BLOOD = 0x8a2430, GILT = 0xd8a838;
const TOP = 7;

export default defineLocation({
  id: 'crows-keep',
  tagline: 'A broken margrave\'s castle behind sharpened stakes, now holding an outlaw court.',
  settlement: { faction: 'crows', pop: 10, races: { human: 6, gorrak: 2, ashen: 1, fenling: 1 }, wealth: 3, yields: { food: 1 } },

  terrain(t) {
    t.terraces(0, -4, [[29, 3.5], [19, TOP]], 4);
    t.paintFn(0, -4, 36, (x, z, d) => (d < 18 ? 'gravel' : d < 30 ? 'dirt' : null));
    t.road([[-39, 9], [-24, 18], [-8, 30], [4, 34]], 3, 'path');
    t.road([[29, -25], [34, -6], [30, 14], [16, 30], [4, 34]], 3, 'path');
  },

  build(b) {
    type Who = Parameters<typeof b.npc>[2];
    const npc = (x: number, z: number, d: Who, y?: number) => b.spot('npc', x, z, d, y ?? b.g(x, z));
    const on = (x: number, z: number, fn: () => void, yaw = 0) => b.at(x, z, yaw, fn);
    const flight = (x0: number, z0: number, y0: number, x1: number, z1: number, y1: number, w: number, mat: 'plank' | 'stone' = 'plank') => {
      const L = Math.hypot(x1 - x0, z1 - z0), yaw = Math.atan2(x1 - x0, z1 - z0), n = Math.ceil(Math.max(L / 0.9, Math.abs(y1 - y0) / 0.36));
      for (let i = 0; i < n; i++) { const u = (i + 0.5) / n; b.box(mat, lerp(x0, x1, u), lerp(y0, y1, (i + 1) / n) - 0.3, lerp(z0, z1, u), w, 0.3, L / n + 0.15, { yaw, walk: true, solid: false, color: shade(mat === 'plank' ? 0x6a5034 : STONE, i % 2 ? 1.15 : 0.92) }); }
    };

    // the way up: broad stair from the gate to the yard
    flight(4, 32, 0, 2, 24.5, 3.5, 4.5, 'stone');
    flight(1.5, 19.5, 3.5, 0, 12, TOP, 4.2, 'stone');
    b.box('stone', 1.8, 3.1, 22, 5, 0.4, 6, { walk: true, solid: false, color: STONE });
    for (const [x, z] of [[-1.4, 24], [5, 24], [-3, 13], [3.4, 13]] as const) on(x, z, () => b.torch(0, 0, 2.2));

    // ---------------------------------------------------------------- the ring of stakes
    const ring = (a0: number, a1: number) => { const pts: [number, number][] = []; for (let i = 0; i <= 8; i++) { const a = lerp(a0, a1, i / 8); pts.push([Math.sin(a) * 33, -4 + Math.cos(a) * 33]); } b.fence(pts, 3.2, 'palisade'); };
    ring(0.25, 2.1); ring(2.5, 4.4); ring(4.75, TAU - 0.1);
    b.at(3.5, 31.5, 0, () => {
      for (const s of [-1, 1]) { b.box('wood', s * 4.6, -0.5, 0, 0.8, 6.5, 0.8, { color: TIMBER }); b.sphere('bone', s * 4.6, 6.3, 0, 0.45, { solid: false }); b.cloth(s * 4.6, 2.4, 0.5, 1.2, 3, BLACK); b.torch(s * 3.4, 1.2, 2); }
      b.beam('wood', [-5, 5.4, 0], [5, 5.6, 0], 0.4);
      for (let i = -3; i <= 3; i++) { b.beam('rope', [i * 1.1, 5.4, 0], [i * 1.1, 4.7 - (i & 1) * 0.3, 0], 0.04); b.sphere(i % 2 ? 'bone' : 'metal', i * 1.1, 4.6 - (i & 1) * 0.3, 0, 0.18, { solid: false }); }
      b.spot('gate', 0, 2); b.spot('guard', -2.8, -1); b.spot('guard', 2.8, -1);
    });
    npc(6.5, 29.5, { name: 'Gate Crow Snib', role: 'guard', race: 'human', faction: 'crows', weapon: 'spear', lines: ['Give the countersign. No sign? Then drop silver in the bucket and keep moving.', 'The Chief rules from a gilded throne and still gets gold splinters in her woolens.', 'We don\'t sell prisoners to the Chain slavers. Took a yard vote on it, though half the knives came out before the count ended.'] });

    // ---------------------------------------------------------------- the broken keep (landmark)
    const wallPiece = (x: number, z: number, w: number, d: number, h: number, i: number) => b.box('stone', x, TOP - 1, z, w, h + 1, d, { color: shade(STONE, 0.86 + (i % 4) * 0.07), fixed: h > 8 });
    b.box('darkstone', 0, TOP - 1.5, -12, 17, 1.8, 14, { walk: true, color: DARK });
    // back and sides of the great hall, ragged
    [-7.5, -4.5, -1.5, 1.5, 4.5, 7.5].forEach((x, i) => wallPiece(x, -18.8, 3.05, 1.6, [11, 8.5, 10, 6, 7.5, 12][i], i));
    [-16, -13, -10, -7].forEach((z, i) => { wallPiece(-8.8, z, 1.6, 3.05, [10, 7, 4.5, 2][i], i); wallPiece(8.8, z, 1.6, 3.05, [11, 9.5, 6, 3.5][i], i + 2); });
    for (const x of [-4.5, 1.5]) { b.box('void', x, TOP + 3.5, -18, 1.3, 2.8, 0.2, { ghost: true }); b.box('glow', x, TOP + 3.5, -17.95, 1, 2.4, 0.1, { night: true, color: 0xff9040, ghost: true }); }
    // the surviving corner tower
    b.tower(11.5, -19, { r: 4, h: TOP + 17 - TOP, square: true, color: STONE, top: 'crenel', lit: 0xff8a38 });
    b.cloth(11.5, TOP + 9, -14.9, 3, 6.5, BLACK);
    b.part('ring', 'bone', 11.5, TOP + 11.4, -14.8, 1.8, 1.8, 0.3, { solid: false });
    b.box('wood', 11.5, TOP + 17, -19, 0.2, 5, 0.2, { solid: false }); b.cloth(13, TOP + 20, -19, 3, 1.8, BLACK);
    b.tower(-11.5, -19, { r: 3.4, h: 8, color: STONE, top: 'none', windows: false });
    for (let i = 0; i < 6; i++) b.part('rock', 'stone', -11.5 + Math.sin(i * 2) * 3, TOP + 7.5 + (i % 3) * 0.5, -19 + Math.cos(i * 2) * 3, 1.8, 1.6, 1.6, { color: STONE, solid: false });
    // fallen masonry
    b.beam('stone', [-13, TOP + 0.5, -9], [-19, 3.8, -2], 2.6, { shape: 'cyl', color: shade(STONE, 0.9), solid: true });
    b.rocks(-12, -11, 3, 8, 0.6, 1.8); b.rocks(13, -8, 3, 7, 0.5, 1.6);

    // the stolen throne
    b.box('darkstone', 0, TOP + 0.3, -16, 6, 0.4, 3.6, { walk: true, color: DARK });
    b.box('cloth', 0, TOP + 0.3, -10.5, 2.4, 0.05, 8, { ghost: true, color: BLOOD });
    b.box('gold', 0, TOP + 0.7, -16.4, 1.7, 0.7, 1.3, { color: GILT });
    b.box('gold', 0, TOP + 1.4, -17, 1.9, 2.8, 0.3, { color: GILT, solid: false });
    for (const s of [-1, 1]) { b.box('gold', s * 0.95, TOP + 1.4, -16.4, 0.25, 0.5, 1.3, { color: GILT, solid: false }); b.sphere('gold', s * 0.95, TOP + 4.4, -17, 0.28, { color: GILT, solid: false }); b.torch(s * 2.6, -16.6, 1.8, TOP + 0.3); }
    // the hoard
    for (let i = 0; i < 26; i++) { const x = -5.8 + Math.sin(i * 1.9) * 1.6, z = -15.8 + Math.cos(i * 2.7) * 1.4; b.sphere('gold', x, TOP + 0.35 + (i % 5) * 0.09, z, 0.16, { color: GILT, solid: false }); }
    b.chest(-6, -16.6, 3, { y: TOP + 0.3 }); b.crate(5.8, -16.5, 1.1, TOP + 0.3); b.barrel(4.6, -17, TOP + 0.3); b.sacks(6.4, -13);
    b.table(-5, -9, 0.2, TOP + 0.3 - TOP + TOP); b.table(5, -9, -0.2, TOP + 0.3);
    for (const [x, z] of [[-5, -7.8], [5, -7.8], [-5, -10.2], [5, -10.2]] as const) b.spot('sit', x, z, {}, TOP + 0.3);
    b.spot('tavern', -3.5, -9, {}, TOP + 0.3); b.spot('tavern', 3.5, -9, {}, TOP + 0.3); b.spot('tavern', 0, -8, {}, TOP + 0.3);
    b.spot('work', 0, -14, { job: 'ruler' }, TOP + 0.3);
    b.light(0, TOP + 4, -12, 0xff9440, 1.3, 15, { flicker: 0.35 });
    npc(0, -13.6, { name: 'Mother Carrion', role: 'ruler', race: 'ashen', faction: 'crows', weapon: 'axe', level: 9, lines: ['Look well upon the throne. Strangers always ask whose hall it came from, yet it sits under my banner now.', 'The Crown names me a bandit. That same Crown levies a tenth of every harvest with a wax seal and a pike.', 'My riders report lantern light along a sunken avenue in old Vael. Even my boldest scouts refuse to cross that street.', 'There is a dry passage into the corner tower that bypasses the stair, though I do not hand out secrets for nothing.'], quest: 'Bring her the crown of the last king from beneath the old dome, or his seal if the vault yields nothing else.' }, TOP + 0.3);
    b.spot('store', 5, -15, {}, TOP + 0.3);
    // way under the floor: a squeeze behind the back wall, reached from the west rubble
    b.chest(-4, -21.3, 4, { y: TOP, hidden: true });
    b.spot('lore', -1.8, -21.2, { title: 'Wedged in a crack behind the hall', text: 'Final ledger of the Margrave: one gilded chair, one departed wife, and a steep debt to the salt factors. Should the chair disappear, consider the account settled.' }, TOP);

    // ---------------------------------------------------------------- the tower climb
    flight(17.5, -10, TOP, 17.5, -23, TOP + 7.5, 1.7);
    b.box('plank', 17.3, TOP + 7.2, -24, 2.6, 0.3, 2.6, { walk: true, solid: false });
    flight(16, -24.3, TOP + 7.5, 8, -24.3, TOP + 12, 1.7);
    b.box('plank', 7, TOP + 11.7, -23, 2.4, 0.3, 4.4, { walk: true, solid: false });
    flight(7, -21, TOP + 12, 7, -15.5, TOP + 17.1, 1.4);
    b.box('plank', 11.5, TOP + 16.9, -19, 7.6, 0.25, 7.6, { walk: true, solid: false });
    b.box('plank', 7.2, TOP + 16.9, -15.4, 2.2, 0.25, 2.2, { walk: true, solid: false });
    for (const [x, z, y] of [[17.5, -23, 7.5], [8, -24.3, 12], [7, -21, 12]] as const) b.box('wood', x, 3, z, 0.25, TOP + y - 3, 0.25, { solid: false });
    b.chest(13, -21, 4, { y: TOP + 17.15 });
    b.spot('guard', 10, -17, {}, TOP + 17.15);

    // ---------------------------------------------------------------- lookout nests
    const nest = (x: number, z: number, h: number, yaw: number) => on(x, z, () => {
      for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) b.beam('wood', [sx * 1.7, -0.6, sz * 1.7], [sx * 1.1, h, sz * 1.1], 0.28, { color: TIMBER });
      b.beam('wood', [-1.5, h * 0.3, 1.5], [1.3, h * 0.7, 1.3], 0.14);
      b.box('plank', 0, h, 0, 3, 0.25, 3, { walk: true, solid: false });
      for (const [sx, sz, w, d] of [[0, -1.45, 3, 0.14], [-1.45, 0, 0.14, 3], [1.45, 0, 0.14, 3]] as const) b.box('wood', sx, h + 0.25, sz, w, 0.9, d, { color: TIMBER });
      b.part('pyramid', 'thatch', 0, h + 2.8, 0, 3.8, 1.6, 3.8, { color: 0x5a4a30, solid: false });
      for (const s of [-1, 1]) b.box('wood', s * 1.3, h + 0.25, -1.3, 0.16, 2.6, 0.16, { solid: false });
      // the ladder, such as it is
      for (let i = 0; i < Math.ceil((h + 0.25) / 0.36); i++) { const n = Math.ceil((h + 0.25) / 0.36); b.box('plank', 0, ((h + 0.25) * (i + 1)) / n - 0.14, 1.6 + (n - 1 - i) * 0.33, 1, 0.14, 0.42, { walk: true, solid: false }); }
      b.torch(1.1, 1.0, 1.3, h + 0.25);
      b.spot('guard', 0, -0.4, {}, h + 0.25);
    }, yaw);
    nest(-23, 11.3, 5, Math.atan2(23, -15.3)); nest(26, 5.6, 5.5, Math.atan2(-26, -9.6)); nest(-5.6, -31, 5, Math.atan2(5.6, 27));

    // ---------------------------------------------------------------- the cage yard
    for (const [x, z] of [[-13, 2], [-13, 5.5], [-9, 8]] as const) on(x, z, () => { b.box('darkstone', 0, -0.3, 0, 2.8, 0.45, 2.8, { walk: true }); b.cage(0, 0, 2.2, 2.4, 0.15); });
    on(-10, 3, () => { b.box('wood', 0, 0, 0, 0.3, 2.4, 0.3); b.box('rust', 0.3, 1.9, 0, 0.12, 0.5, 0.12, { solid: false }); });
    npc(-10.5, 5.2, { name: 'Caged Merchant Ferro', role: 'merchant', race: 'human', faction: 'free', lines: ['Keep your voice down. The tall guard carries the iron key on his belt and nods off after mutton stew.', 'My guild values me at forty crowns, yet my cousins only sent six by the last courier.', 'There\'s a loose timber gap behind the west palisade. I saw a scullery boy slip right through it at dusk.', 'Get me clear of these cages and I won\'t haul freight on the river road again unless the margin doubles.'], quest: 'Break the lock on his cage and see him safely back to Brackenford.' }, TOP);
    b.spot('lore', -7.5, 6.5, { title: 'Tally scratched on a cage post', text: 'Dozens of tallies for days in iron. Scratched lower down: the Chief tossed me stew from her own trencher, which somehow leaves me colder than starving.' }, TOP);
    // cook fires, tents, stalls of stolen goods
    on(-2, 2, () => b.campfire(0, 0)); on(12, 6, () => b.campfire(0, 0));
    on(14.5, 0.5, () => b.tent(0, 0, 0, 0x4a3c38, 1), -1.3);
    on(11, 11, () => b.tent(0, 0, 0, 0x5a3430, 1), -2.4);
    on(-13, -4, () => b.tent(0, 0, 0, 0x3a3a44, 1), 1.3);
    on(7, -2, () => b.tent(0, 0, 0, 0x4a4434, 0.9), -0.9);
    on(-6, -3, () => b.tent(0, 0, 0, 0x584438, 0.9), 0.8);
    for (const [x, z] of [[-3.5, -2], [3.5, 0]] as const) b.spot('home', x, z, { beds: 3 }, TOP);
    b.stall(8.5, 6.5, -2.3, 0x3a2a3a, 'metal'); b.stall(-6, 8.5, 2.6, 0x4a2a2a, 'cloth'); b.stall(3, 7.5, 3.1, 0x2a3a3a, 'food');
    on(13, -4, () => { b.box('metal', 0, 0, 0, 0.35, 0.55, 0.35); b.box('metal', 0, 0.55, 0, 0.9, 0.24, 0.35, { solid: false }); b.brazier(1.3, 0, 0.8); b.spot('work', 0, 1, { job: 'smith' }); });
    b.well(5.5, -4);
    b.shrine(-15, 35, "Below Crow's Keep");
    b.cart(10, 30, 0.8, 'crates'); b.cart(-4, 36, -0.7, 'cage');
    // gibbet by the road
    on(12, 36, () => { b.box('wood', 0, -0.3, 0, 0.35, 5, 0.35); b.beam('wood', [0, 4.5, 0], [1.8, 4.7, 0], 0.22); b.beam('rope', [1.6, 4.6, 0], [1.6, 3.4, 0], 0.05); b.cage(1.6, 0, 1, 1.5, 1.9); });
    b.lore(11, 37.4, 'Board under the gibbet', 'Warning to road thieves: this cage awaits trespassers. Someone has chalked below the empty iron: awaits whom?');
    // the ferry-box: a stash outside the stakes on the west side
    b.chest(-31, -16, 2, { hidden: true }); b.rocks(-32.5, -17.5, 2, 4, 0.8, 1.6);

    for (const [x, z] of [[-36, -20], [-24, -36], [18, -38], [36, -18], [36, 26], [-32, 30], [24, 34], [-38, 0]] as const) b.grove(['dead', 'oak', 'bush'], x, z, 4.5, 6, 0.8, 1.2);
    for (let i = 0; i < 9; i++) { const x = -20 + i * 5 + (i % 2) * 2, z = -34 - (i % 3); b.box('void', x, 10 + (i % 4) * 1.6, z + 6, 0.7, 0.16, 0.3, { ghost: true, color: 0x0a0a0c }); }
    b.lair(-29, -27, 'wolf', 2, { level: 5, radius: 4 });
  },
});
