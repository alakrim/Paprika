import { shade } from '../builder';
import { defineLocation } from '../location';

// Dunewell: a round blue pool, a ring of mud-brick domes, and the Old Wheel - a noria far larger
// than these people could build, still turning, still lifting water nobody taught it to stop lifting.

const POOL = { x: 3, z: 4, r: 13 };
const MUD = [0xb8895a, 0xc89a68, 0xa87a50, 0xd0a878];

export default defineLocation({
  id: 'dunewell',
  tagline: 'A cobalt spring bordered by mud brick domes where an ancient waterwheel turns without pause.',
  settlement: { faction: 'free', pop: 12, races: { human: 5, fenling: 2, ashen: 2, gorrak: 2, sylfen: 1 }, wealth: 2, yields: { food: 2, herbs: 2, cloth: 1 } },

  terrain(t) {
    t.flatten(0, 0, 40, 0, 10);
    t.lake(POOL.x, POOL.z, POOL.r, 3.2, -0.6, 0.14);
    t.paintFn(0, 0, 46, (x, z) => {
      const d = Math.hypot(x - POOL.x, z - POOL.z);
      return d < 14 ? 'beach' : d < 19 ? (t.rng.chance(0.55) ? 'meadow' : 'grass') : null;
    });
    t.road([[-20, -46], [-18, -28], [-20, -8], [-17, 14], [-4, 24], [16, 22], [24, 6], [20, -12], [4, -18], [-18, -16]], 3.6, 'path', false);
    t.paintRect(-31, 22, 16, 14, 'farm', 0.5);
    t.paintRect(30, -24, 13, 12, 'farm', -0.6);
  },

  build(b) {
    // ================================================================ the Old Wheel
    const WX = POOL.x + 9, WZ = POOL.z - 9, R = 9;
    b.at(WX, WZ, -0.75, () => {
      const hy = R - 1.6;
      // the wheel itself: two great rims, spokes, and buckets that never quite empty
      for (const z of [-0.9, 0.9]) {
        b.part('ring', 'darkwood', 0, hy - R, z, R * 2, R * 2, 6, { color: 0x6a4024, solid: false });
        b.part('ring', 'darkwood', 0, hy - R * 0.55, z, R * 1.1, R * 1.1, 4, { color: 0x7a4c2a, solid: false });
      }
      for (let i = 0; i < 12; i++) b.part('box', 'wood', 0, hy, 0, 0.32, R, 0.32, { roll: (i / 12) * Math.PI * 2, spin: true, solid: false, color: 0x8a5a30 });
      for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; b.box('brick', Math.sin(a) * R, hy + Math.cos(a) * R - 0.5, 0, 0.9, 1, 2.2, { roll: -a, color: 0xb0603c, solid: false }); if (Math.sin(a) < -0.5) b.box('water', Math.sin(a) * R, hy + Math.cos(a) * R - 3.4, 0, 0.3, 3, 0.9, { ghost: true, color: 0x8ac8dc }); }
      b.part('cyl', 'metal', 0, hy - 0.9, 0, 1.8, 4, 1.8, { pitch: Math.PI / 2, color: 0x4a5a58, solid: false });
      // the carved stone piers that carry the axle, far older than the wood
      for (const z of [-2.6, 2.6]) { b.part('taper', 'sandstone', 0, -4, z, 4.6, hy + 4.6, 1.5, { color: 0x9a7a58 }); b.box('sandstone', 0, hy + 0.5, z, 2.6, 0.9, 2, { color: 0xc8a878, solid: false }); b.sphere('rune', 0, hy + 2, z, 0.55, { glow: true, solid: false, color: 0x58d8c8 }); }
      b.light(0, hy + 3, 3.4, 0x58d0c8, 1.2, 18, { night: true });
      b.light(0, 1.5, 0, 0x60c8d8, 0.9, 14, { night: true });
      // trough carrying the lifted water off toward the gardens
      for (let i = 0; i < 6; i++) { const x = R + 1.5 + i * 3.6, y = 9.2 - i * 1.45; b.box('sandstone', x, -0.3, 0, 0.6, y + 0.4, 0.9, { color: 0xb09060 }); }
      b.beam('sandstone', [R - 0.6, 9.6, 0], [R + 20, 1.2, 0], 1.3, { thick2: 0.5, color: 0xc0a070 });
      b.beam('water', [R - 0.5, 10, 0], [R + 20, 1.6, 0], 0.7, { thick2: 0.2, ghost: true, color: 0x6ac0d0 });
      b.box('marble', R + 21.5, -0.2, 0, 4, 0.7, 3, { color: 0xc8b898 }); b.box('water', R + 21.5, 0.45, 0, 3.4, 0.12, 2.4, { ghost: true, color: 0x2a7a88 });
    }, 0);
    b.lore(WX + 4, WZ - 3, 'On the axle pier', 'Stone glyphs chilled beneath the desert sun. One traveler has penciled a translation: turn until the sleeper drinks, while another hand added below: or turn lest it ever wake thirsty.');

    // ================================================================ mud-brick homes, each with its own shape
    const house = (x: number, z: number, w: number, d: number, col: number, o: { yaw?: number; floors?: number; use?: 'home' | 'tavern' | 'smith' | 'alchemist' | 'shop'; roof?: 'dome' | 'flat'; rc?: number; sign?: number } = {}) => {
      const yaw = o.yaw ?? Math.atan2(POOL.x - x, POOL.z - z);
      b.house({ x, z, yaw, w, d, floors: o.floors, use: o.use ?? 'home', wall: 'sandstone', wallColor: col, frame: null, base: 'sandstone', roof: o.roof ?? 'dome', roofMat: 'sandstone', roofColor: o.rc ?? shade(col, 1.15), roofH: Math.min(w, d) * 0.48, sign: o.sign, lit: 0xffc070 });
      b.at(x, z, yaw, () => {
        for (let i = 0; i < 3; i++) b.box('wood', -w / 2 + 1 + (i * (w - 2)) / 2, 2.4, d / 2 + 0.3, 0.16, 0.16, 0.9, { solid: false });
        b.box('cloth', -w * 0.24, 2.3, d / 2 + 1, w * 0.4, 0.08, 1.7, { pitch: 0.28, color: b.rng.pick([0x2a6a8a, 0xb8542c, 0xc89830, 0x6a3a6a]), solid: false });
      });
    };
    house(-27, -27, 10, 9, MUD[1], { floors: 2, use: 'tavern', sign: 0x2a7a8a, yaw: Math.PI / 2 });
    house(-29, -8, 7, 6, MUD[0]);
    house(-27, 8, 6, 6, MUD[3], { use: 'alchemist', rc: 0x2a6a80, sign: 0x78b848 });
    house(-10, 31, 7, 6, MUD[2]);
    house(5, 33, 6, 6, MUD[1], { roof: 'flat' });
    house(20, 31, 8, 7, MUD[0], { use: 'smith', sign: 0x8b9099 });
    house(33, 14, 6, 6, MUD[3]);
    house(34, -2, 6, 5.5, MUD[2], { roof: 'flat' });
    house(2, -31, 8, 7, MUD[3], { floors: 2, rc: 0x2a5a80 });
    // wind-catcher towers: the skyline
    const catcher = (x: number, z: number, h: number, col: number) => b.at(x, z, Math.atan2(POOL.x - x, POOL.z - z), () => {
      b.box('sandstone', 0, -0.3, 0, 2.6, h, 2.6, { color: col });
      for (const s of [-0.7, 0, 0.7]) { b.box('char', s, h - 3, 1.31, 0.32, 2.3, 0.06, { ghost: true, color: 0x241810 }); b.box('char', 1.31, h - 3, s, 0.06, 2.3, 0.32, { ghost: true, color: 0x241810 }); }
      for (let i = 0; i < 3; i++) b.box('wood', 0, 2.5 + i * 2.2, 0, 3.8, 0.14, 0.14, { solid: false });
      b.box('sandstone', 0, h - 0.3, 0, 3.1, 0.5, 3.1, { color: shade(col, 1.2), solid: false });
    });
    catcher(-32, -22, 14, MUD[3]); catcher(-4, -34, 11, MUD[0]); catcher(36, 7, 10, MUD[1]);

    // ================================================================ by the water
    for (let i = 0; i < 22; i++) {
      const a = i * 0.286 + b.rng.range(-0.08, 0.08), d = 15 + (i % 3) * 1.3;
      const x = POOL.x + Math.sin(a) * d, z = POOL.z + Math.cos(a) * d;
      if (Math.hypot(x - WX, z - WZ) < 9 || (Math.abs(a - 3.6) < 0.35)) continue;
      b.tree(i % 5 === 3 ? 'bush' : 'palm', x, z, b.rng.range(0.85, 1.35));
    }
    b.deck(POOL.x - 12, POOL.z + 3, 6, 2.6, -0.1, { posts: 3 });
    b.boat(POOL.x - 5, POOL.z + 6, 0.8, 0.6, undefined, -0.45);
    b.spot('well', POOL.x - 14.5, POOL.z + 3); b.spot('well', POOL.x, POOL.z + 15);
    b.spot('work', POOL.x - 10, POOL.z + 3, { job: 'fisher' });
    b.shrine(-11, -11, 'Dunewell');
    b.well(16, -24);
    b.lamp(-19, -20, 0xffc070); b.lamp(-13, 19, 0xffc070); b.lamp(14, 23, 0xffc070); b.lamp(24, -4, 0xffc070);
    // a drowned stair at the bottom of the pool, and what was left on it
    for (let i = 0; i < 12; i++) b.box('sandstone', POOL.x + 1, -0.75 - i * 0.18, POOL.z - 13 + i * 0.95, 3.4, 0.4, 1.3, { color: shade(0x8aa898, 1 - i * 0.02), walk: true, solid: false });
    b.box('sandstone', POOL.x + 1, -3.25, POOL.z - 1, 4.4, 0.6, 3.2, { color: 0x6a8a80, walk: true, solid: false });
    b.chest(POOL.x + 1, POOL.z - 0.4, 4, { hidden: true, y: -2.65 });
    b.sphere('glow', POOL.x + 3.4, -2.8, POOL.z - 0.6, 0.25, { glow: true, color: 0x60e0d0, solid: false });
    b.light(POOL.x + 1, -1.6, POOL.z - 0.5, 0x40c8c0, 0.8, 9);

    // ---------------- the bazaar on the west bank
    b.stall(-15, -3, Math.PI / 2, 0x2a6a8a, 'food'); b.stall(-15.5, 4, Math.PI / 2 + 0.1, 0xb8542c, 'cloth'); b.stall(-10, 21, 2.5, 0x6a3a6a, 'potion'); b.stall(-23, -2, -Math.PI / 2, 0xc89830, 'metal');
    b.cart(-23, 15, 0.9, 'hay'); b.sacks(-19, -4); b.barrel(-19, 8); b.crate(-20, 10, 0.8);
    for (const [z, c] of [[-1, 0xc89830], [3, 0x2a6a8a]] as const) b.box('cloth', -20, 3.2, z, 6, 0.08, 2.6, { roll: 0.14, color: c, solid: false });
    for (const x of [-22.8, -17.2]) for (const z of [-2.2, 4.2]) b.box('wood', x, 0, z, 0.14, 3.3, 0.14, { solid: false });
    b.campfire(27, 22);
    b.tent(31, 29, -2.4, 0x8a4a34); b.tent(35, 22, -1.9, 0x3a5a6a);

    // gardens behind low walls, fed from the trough
    b.wall([[-40, 14], [-23, 14]], { h: 1.1, t: 0.5, mat: 'sandstone', crenel: false, color: 0xb08a60 });
    b.wall([[-40, 14], [-40, 30], [-24, 30]], { h: 1.1, t: 0.5, mat: 'sandstone', crenel: false, color: 0xb08a60 });
    b.crops(-31, 22, 14, 12, 0.5, 'pumpkin'); b.crops(30, -24, 11, 10, -0.6, 'vines');
    b.spot('work', -27, 26, { job: 'herder' });
    b.grove(['cactus'], -38, -38, 6, 5); b.grove(['cactus', 'dead'], 38, 34, 6, 6); b.grove(['palm'], 14, -40, 4, 4, 0.9, 1.2);

    b.npc(-19, -20, { name: 'Zerrin of the Cups', role: 'innkeeper', race: 'ashen', shop: 'general', lines: ['Draw a full cup first, then state your business at my counter.', 'A slaver rode in with a bullwhip once and tried to padlock the well bucket. The pool settled that argument before sundown.', 'Ushkar lies north across the sand. I slipped out through the cistern drains years ago, though any traveler with sense takes the caravan gate instead.'] });
    b.npc(-19, 10, { name: 'Doctor Femi', role: 'alchemist', shop: 'alchemist', lines: ['Cactus milk, scorpion salt, and a measured bitter root simmered down to clear syrup.', 'Something bright glints at the foot of the submerged steps in the pool, though my breath fails before I reach the bottom.', 'East beyond the red canyons rises a mesa ringed with brass tracks that rotate on their own schedule without weights or wind.'], quest: 'Bring water from the drowned stair, three fathoms down.' });
    b.npc(9, -12, { name: 'Wheelwarden Hama', role: 'artisan', lines: ['I pack the axle bearings with mutton tallow and replace split paddles. Nobody here touches the brake lever.', 'My grandmother greased this same oak hub, and her grandmother did the same before her, when the piers were already old.', 'On rare still nights the rim shudders backward for a single stroke. Whenever that happens, I latch my shutters and wait for morning.'] });
    b.npc(26, 25, { name: 'Scarback Iru', role: 'guard', race: 'gorrak', weapon: 'spear', lines: ['Anyone entering this oasis without chains walks out free as well.', 'The horned camp lies west across the dunes. Carry word that Iru still holds the gate.'] });
    b.spot('guard', -20, -38); b.spot('guard', 26, 25); b.spot('patrol', -18, 0); b.spot('patrol', 14, 22); b.spot('patrol', 8, -18);
    b.lair(40, -34, 'scorpion', 3, { level: 5 });
    b.chest(40, -36, 2, { hidden: true });
  },
});
