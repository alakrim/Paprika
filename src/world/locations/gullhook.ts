import { shade } from '../builder';
import type { Pt } from '../builder';
import { defineLocation } from '../location';

// Gullhook: a cove full of other people's ships. Hulls turned keel-up for roofs, a galleon stood on
// its stern for a lookout, rope bridges over the water and, over all of it, the Grinning Rock.
// The smugglers' sea cave is in its mouth.

const WL = -3; // sea level relative to base
const COVE = { x: -2, z: 20, r: 20 };
const SKULL = { x: 31, z: 4 };

export default defineLocation({
  id: 'gullhook',
  tagline: 'Overturned hulls braced into beach cottages along a smuggler cove watched over by the Grinning Rock.',
  settlement: { faction: 'gull', pop: 14, races: { human: 6, fenling: 3, sylfen: 2, gorrak: 1, durn: 1, ashen: 1 }, wealth: 3, yields: { fish: 3, gems: 1, cloth: 1 } },

  terrain(t) {
    t.flatten(0, -10, 40, -1.4, 12);
    t.sculpt(0, 30, 130, (x, z, h) => {
      const coast = 40 + Math.sin(x * 0.09) * 4 + Math.abs(x) * 0.05;
      const d = Math.hypot((x - COVE.x) / 1.15, z - COVE.z);
      return z > coast || d < COVE.r ? Math.min(h, WL - 1.6 - Math.min(3, Math.max(0, z - coast) * 0.12)) : h;
    });
    // headlands embracing the cove
    t.hill(SKULL.x + 6, SKULL.z - 2, 17, 7, 0.6);
    t.hill(-34, 30, 15, 8, 0.6);
    t.paintFn(0, 0, 56, (x, z) => {
      const h = t.h(x, z);
      return h < WL + 0.4 ? 'gravel' : h > 1.5 ? 'rock' : h < -0.7 ? 'beach' : null;
    });
    t.paint(-6, -12, 17, 'beach', 0.2);
    t.paint(-6, -12, 8, 'dirt', 0.3);
    t.road([[-54, 0], [-36, -4], [-20, -10], [-6, -12], [8, -10], [20, -2], [24, 3]], 3.6, 'path', false);
    t.road([[28, -48], [16, -32], [2, -22], [-6, -12]], 3.2, 'path', false);
    t.road([[-20, -10], [-28, 8], [-24, 22]], 2.5, 'dirt', false);
  },

  build(b) {
    const TIM = [0x5a3c28, 0x4a3628, 0x6a4a30, 0x3e3028];
    /** a ship's hull flipped keel-up on a low wall: the local idea of a house */
    const hullHouse = (x: number, z: number, yaw: number, w: number, d: number, trim: number, use: 'home' | 'store' | 'shop' | 'smith' = 'home') => {
      b.house({ x, z, yaw, w, d, use, wall: 'plank', wallColor: b.rng.pick(TIM), frame: 'darkwood', roof: 'none', chimney: false, base: 'wood', sign: use === 'home' ? undefined : trim });
      b.at(x, z, yaw, () => {
        b.building(w / 2, d / 2, false, () => {
          const top = 3.02;
          for (let i = 0; i < 4; i++) b.part('gable', 'darkwood', 0, top + i * 0.05, (i - 1.5) * ((d + 1) / 4), w + 1.1 - Math.abs(i - 1.5) * 0.7, 2.6 - Math.abs(i - 1.5) * 0.5, (d + 1) / 4 + 0.05, { yaw: 0, color: shade(TIM[i % 4], 1.05), solid: false });
          b.box('wood', 0, top + 2.5, 0, 0.3, 0.35, d + 1.6, { solid: false, color: trim });
          b.beam('wood', [0, top + 2.6, d / 2 + 0.6], [0, top + 4, d / 2 + 1.6], 0.22);
          b.part('ring', 'gold', w * 0.22, 1.4, d / 2 + 0.1, 0.8, 0.8, 1, { solid: false });
        });
      });
    };
    hullHouse(-21, -20, 0.5, 6.5, 9, 0x2a6a6a);
    hullHouse(-8, -27, 0.1, 6, 8, 0xa83828);
    hullHouse(9, -23, -0.5, 6.5, 9, 0xc8922c, 'shop');
    hullHouse(-35, -16, 1.2, 6, 8, 0x5a6a3a);
    hullHouse(-31, 8, 1.75, 6, 7.5, 0x8a3a5a);
    hullHouse(23, -17, -1.0, 5.5, 8, 0x2a4a7a, 'smith');

    // ================================================================ the Upright Galleon - the tavern and lookout
    b.house({ x: -20, z: 1, yaw: Math.PI / 2 + 0.2, w: 10, d: 8, use: 'tavern', wall: 'plank', wallColor: 0x6a4228, frame: 'darkwood', roof: 'none', sign: 0xe0c060, lit: 0xffa040 });
    b.at(-22, 0, 0.3, () => {
      b.building(5, 4, false, () => {
        for (let i = 0; i < 6; i++) {
          const y = 3 + i * 2.7, w = 7 - i * 0.75, x = -i * 0.45;
          b.box('plank', x, y, -0.5, w, 2.75, 5.2 - i * 0.45, { roll: 0.09, color: i % 2 ? 0x5a3822 : 0x6e4628, solid: false });
          b.box('wood', x, y + 2.5, -0.5, w + 0.7, 0.3, 5.8 - i * 0.45, { roll: 0.09, color: 0x3a2416, solid: false });
          for (const s of [-1, 0, 1]) if (i < 5 || s === 0) b.box('glow', x + s * w * 0.28, y + 0.9, -0.5 + (5.2 - i * 0.45) / 2, 0.7, 0.8, 0.2, { night: true, color: 0xffb040, ghost: true });
        }
        // prow pointing at the sky, figurehead, a mast that grows sideways, tattered sails
        b.part('pyramid', 'darkwood', -3, 19, -0.5, 3.6, 5.5, 2.8, { roll: 0.14, color: 0x4a2c1a, solid: false });
        b.beam('wood', [-3.4, 23.6, -0.5], [-4.8, 28, -0.5], 0.3);
        b.sphere('gold', -4.9, 28.4, -0.5, 0.45, { solid: false });
        b.beam('wood', [-1, 12, -0.5], [9, 16, 1], 0.4); b.beam('wood', [-2, 18, -0.5], [-9, 19.5, 0], 0.3);
        b.cloth(5.5, 8.5, 0.9, 5, 5.6, 0x20242c); b.cloth(-6.2, 14.6, 0.2, 3.6, 4, 0xb0a488);
        b.cloth(-4.6, 26.2, -0.5, 2.6, 1.7, 0x101014);
        const l = b.box('glow', -3, 24.6, -0.3, 0.6, 0.8, 0.6, { night: true, color: 0xffc050, solid: false });
        b.light(-3, 25, 1, 0xffb840, 1.6, 26, { night: true, part: l });
        b.box('plank', -1.6, 19, 1.4, 4.5, 0.2, 2, { walk: true, solid: false });
      });
    });
    b.npc(-15, 1.5, { name: 'Peg Harbour Maud', role: 'innkeeper', shop: 'general', lines: ['Welcome to the Upright. That galleon drove her stern straight into the shingle during an autumn gale, and we stayed too drunk to haul her back off.', 'Saltmere magistrates post bounties on our heads at dawn and buy our smuggled brandy by noon through the very same harbour clerk.', 'Gull Light stands southwest across open shoals, and that keeper still swings a lantern on the rail every dusk.', 'Row a skiff into the Grinning Rock at low tide if you dare, and you might find where our Captain hides his dry rum.'] });
    for (const [x, z] of [[-13, -2], [-14, 6]] as const) { b.table(x, z); b.barrel(x + 1.3, z + 0.4); b.spot('sit', x, z + 1); }

    // ================================================================ the Grinning Rock
    const bone = 0x8e8a7c, dk = 0x6e6a60;
    b.at(SKULL.x, SKULL.z, -Math.PI / 2 - 0.15, () => {
      // cranium: heaped great stones; face looks out over the cove (+z local)
      b.part('rock', 'stone', 0, 5.5, -5, 17, 14, 13, { color: bone, solid: false });
      b.part('rock', 'stone', 0, 12, -4, 12, 7, 10, { color: shade(bone, 1.08), solid: false, yaw: 1 });
      b.part('rock', 'stone', 0, 9.6, 1.1, 14, 3.4, 4, { color: shade(bone, 1.05), solid: false });
      for (const s of [-1, 1]) {
        b.sphere('char', s * 3.3, 8.3, 1.9, 2.25, { color: 0x050404, solid: false });
        const eye = b.sphere('glow', s * 3.3, 8, 3.9, 0.45, { night: true, color: 0xff5a20, solid: false });
        b.light(s * 3.3, 8, 5.6, 0xff6020, 1.1, 12, { night: true, part: eye });
        b.part('rock', 'stone', s * 6.6, 4, -0.5, 4.5, 6, 5, { color: bone });
        b.part('rock', 'stone', s * 6.2, -2, -1, 5.5, 8, 7, { color: dk });
        b.part('rock', 'stone', s * 9, -2, -6, 6, 11, 8, { color: dk });
      }
      b.part('pyramid', 'char', 0, 5.6, 2.2, 1.9, 2.4, 1, { color: 0x060505, solid: false });
      // upper teeth over the cave mouth
      for (let i = -3; i <= 3; i++) b.part('taper', 'bone', i * 1.15, 5.6, 2.3, 0.85, 1.4 + (i % 2 ? 0.5 : 0), 0.7, { roll: Math.PI, color: 0xc8c0a8, solid: false });
      b.box('stone', 0, 5.3, -0.2, 9.5, 1.6, 4.5, { color: bone, solid: false });
      b.box('char', 0, -1, -1.4, 7, 6.4, 1, { color: 0x040303 });
      for (const i of [-2.9, -1.9, 2.1, 3.0]) b.part('taper', 'bone', i, -0.3, 2.4, 0.7, 1.2, 0.6, { color: 0xb8b098, solid: false });
      for (const s of [-1, 1]) b.torch(s * 4.2, 3.4, 1.8);
      b.door(0, 0.2, 'smugglers-run', "Descend into Smuggler's Run", Math.PI);
      b.arrive(0, 4.2, 'smugglers-run');
    }, -1.4);
    b.lore(23, 9.5, 'Carved beside the mouth', 'State your business to the teeth before crossing the bar. Scrawled beneath in charcoal: business none, tide rising.');

    // ================================================================ rope bridges, stilt huts and the wreck in the cove
    const span = (a: readonly [number, number, number], c: readonly [number, number, number], sag = 0.5) => {
      const L = Math.hypot(c[0] - a[0], c[2] - a[2]), yaw = Math.atan2(c[0] - a[0], c[2] - a[2]), n = Math.ceil(L / 1.4);
      const p = (u: number): [number, number, number] => [a[0] + (c[0] - a[0]) * u, a[1] + (c[1] - a[1]) * u - Math.sin(u * Math.PI) * sag, a[2] + (c[2] - a[2]) * u];
      for (let i = 0; i < n; i++) {
        const [x, y, z] = p((i + 0.5) / n);
        b.box('plank', x, y - 0.18, z, 1.8, 0.18, L / n + 0.1, { yaw, walk: true, solid: false, color: b.rng.pick(TIM) });
        for (const s of [-1, 1]) {
          const q = p(i / n), r = p((i + 1) / n), ox = Math.cos(yaw) * s * 0.9, oz = -Math.sin(yaw) * s * 0.9;
          b.beam('rope', [q[0] + ox, q[1] + 1, q[2] + oz], [r[0] + ox, r[1] + 1, r[2] + oz], 0.08);
          if (i % 2 === 0) b.box('rope', x + ox, y, z + oz, 0.06, 1, 0.06, { ghost: true });
        }
      }
    };
    const stilt = (x: number, z: number, y: number, yaw: number, col: number) => b.at(x, z, yaw, () => {
      b.deck(0, 0, 5, 5, y, { posts: y - WL + 2 });
      b.building(1.6, 1.4, true, () => {
        b.box('plank', 0, y, -1.5, 3.2, 2.2, 0.25, { color: col });
        for (const s of [-1, 1]) b.box('plank', s * 1.5, y, -0.4, 0.25, 2.2, 2.2, { color: shade(col, 1.1) });
        b.part('gable', 'thatch', 0, y + 2.2, -0.5, 3.8, 1.4, 3, { color: 0x7a6434, solid: false });
        b.spot('home', 0, -0.4, { beds: 2 }, y);
      });
      b.box('glow', 1.9, y + 1.4, 1.8, 0.3, 0.4, 0.3, { night: true, color: 0xffa040, solid: false });
      b.box('wood', 1.9, y, 1.8, 0.1, 1.4, 0.1, { solid: false });
    }, 0);
    // from the beach, out to the wreck, over to the west headland
    b.deck(-13, 11, 4, 4, -0.6, { posts: 5 });
    b.stairs(-13, 7.8, Math.PI, 2, 2.6, 0.8, 'plank', -1.4);
    span([-12, -0.6, 12.5], [-3, 0.2, 21]);
    stilt(-20, 23, -0.2, 2.2, 0x5a4a38);
    span([-14.5, -0.6, 12.5], [-19, -0.2, 21]);
    span([-1, 0.2, 23.5], [8, 0.4, 32], 0.6);
    stilt(10.5, 34, 0.4, -2.4, 0x4a5a5a);
    span([-22, -0.2, 25], [-31, 5.6, 30], 0.3);
    b.spot('work', -13, 12, { job: 'fisher' }); b.spot('dock', -13, 12);
    // the wreck: a broken galley lying across the middle of the cove, its deck a crossroads
    b.at(-2, 22, -0.75, () => {
      b.box('darkwood', 0, -4.4, 0, 6, 4.5, 11, { walk: true, color: 0x46301f });
      for (const s of [-1, 1]) { b.box('wood', s * 3.1, -3.5, 0, 0.35, 4.4, 11, { solid: false }); for (let i = -2; i <= 2; i++) b.beam('wood', [s * 3, -0.2, i * 2.2 - 8.5], [s * 2, 1.8 - Math.abs(i) * 0.3, i * 2.2 - 8.5], 0.3); }
      b.box('darkwood', 0, -4.8, -9, 4.6, 3, 6, { roll: 0.25, pitch: 0.12, color: 0x3a281a });
      b.cyl('wood', 1.2, -1, 2, 0.35, 11, { color: 0x4a3426 }); b.beam('wood', [-2.6, 7.6, 2], [5, 8.6, 2], 0.25);
      b.cloth(2.6, 3.4, 2.1, 4, 4.6, 0x701820);
      b.box('plank', -1.5, 0.1, 3.6, 2.2, 1.4, 2, { color: 0x5a3a24 });
      b.chest(-1.5, 3.6, 2, { hidden: true, y: 1.5 });
    }, 0);
    for (const [x, z, y, sail] of [[8, 14, 0.8, 0], [-10, 30, -0.3, 1], [16, 26, 1.4, 0]] as const) b.boat(x, z, y, 0.9, sail ? 0x6a2a2a : undefined, WL + 0.3);
    b.ship(19, 58, -1.25, 0x1a1c22, WL + 0.5, 1);
    b.box('plank', 3, -2.55, 6, 2.4, 0.25, 7, { walk: true, color: 0x5a4030, yaw: 0.6 });
    for (const [x, z] of [[24, 19], [29, 24], [-30, 40], [17, 41], [27, 30]] as const) b.part('rock', 'darkstone', x, WL - 2, z, b.rng.range(3, 6), b.rng.range(3, 7), b.rng.range(3, 5), { color: 0x4a4a4a, yaw: x });

    // ================================================================ the west headland: the Captain's perch
    b.at(-34, 30, 0, () => {
      b.deck(0, 0, 7, 7, 5.6 - b.g(0, 0), { posts: 6 });
    });
    b.stairs(-34, 19.5, Math.PI, 2.2, 14, 7, 'plank', -1.4, 0x6a4a30);
    b.at(-35.5, 32, 2.4, () => {
      b.box('wood', 0, 0, 0, 0.3, 8, 0.3); b.part('tube', 'wood', 0, 7, 0, 2, 1, 2, { solid: false }); b.cloth(1.2, 8.2, 0, 2.2, 1.5, 0x101014);
      b.box('darkwood', 0, 0, -1.6, 1.6, 1, 0.8); b.part('cyl', 'metal', 2, 0.6, 1, 0.55, 2.2, 0.55, { pitch: 1.4, color: 0x30343a, solid: false });
    }, 5.6);
    b.chest(-37, 33, 3, { y: 5.6 });
    b.npc(-33.5, 30, { name: 'Captain Vantry Sleet', role: 'ruler', faction: 'gull', color: 0x1a3a5a, weapon: 'sabre', lines: ['Every sailor under my flag walks free, keeps his own hide, and draws an equal share of the prize chest.', 'We raid the Saltmere merchant fleet for silk and silver, never for chained folk. Any slaver brig we catch loses its cargo to the shore and its hull to the reef.', 'My old charts mark a southern rock with a warning light, along with three red crosses ink stamped across the channel.'], quest: 'Sink the night boat that carries thralls out of Saltmere.' });

    // ================================================================ the beach: black market, fires, loot
    b.well(-2, -18);
    b.shrine(3, -34, 'Gullhook Strand');
    b.stall(-13, -12, 0.5, 0x6a1a1a, 'metal'); b.stall(-3, -6, Math.PI, 0x1a3a4a, 'potion'); b.stall(4, -6.5, Math.PI - 0.3, 0x8a6a1a, 'cloth'); b.stall(14, -12, -0.8, 0x3a5a2a, 'food');
    b.campfire(-7, -14.5);
    for (let i = 0; i < 5; i++) { const a = i * 1.26; b.box('wood', -7 + Math.sin(a) * 2.2, -1.4, -14.5 + Math.cos(a) * 2.2, 1.4, 0.4, 0.45, { yaw: a }); }
    for (let i = 0; i < 20; i++) { const x = b.rng.range(8, 20), z = b.rng.range(-4, 3); if (i % 3 === 0) b.barrel(x, z); else if (i % 3 === 1) b.crate(x, z, b.rng.range(0.6, 1.1)); else b.sacks(x, z); }
    b.cage(17, 6, 1.8, 1.8);
    b.npc(16, 4.5, { name: 'Squint', role: 'merchant', race: 'fenling', shop: 'black', lines: ['Good dry salvage washed right off a merchant deck before the hull split on the outer shoal.', 'The captain\'s parrot knew which cove holds the amber chest, though that bird died two winters back without leaving a map.', 'Leave that wax seal unbroken if you buy the locked tube, or pay double if you want me to crack it here.'] });
    b.npc(-7, -12, { name: 'Old Barnacle Ivo', role: 'fisher', lines: ['Wait till ebb tide and the Grinning Rock opens wide enough to row a dory straight inside.', 'The horned folk up the north trail trade salt beef for scrap iron. Fair weight, no shackles, no talk.', 'Sleet\'s first sea chest sits buried somewhere under this shingle. He\'s forgotten which boulder marks it, and truth be told my knees forgot too.'] });
    // drying nets, a whale-rib arch over the north path
    for (const [x, z] of [[-18, -6], [-14, -4]] as const) b.box('wood', x, -1.4, z, 0.18, 2.6, 0.18);
    b.cloth(-16, -0.9, -5, 4.6, 2, 0x4a5448, { mat: 'rope', yaw: -0.46 });
    b.at(15, -31, -0.62, () => { for (const s of [-1, 1]) { b.beam('bone', [s * 3.2, -0.3, 0], [s * 2.4, 4.6, 0], 0.55, { shape: 'taper', solid: true }); b.beam('bone', [s * 2.4, 4.6, 0], [s * 0.3, 6.4, 0], 0.4, { shape: 'taper' }); } b.box('plank', 0, 4.8, 0, 4.2, 0.9, 0.15, { solid: false }); b.cloth(0, 3.3, 0.1, 1.3, 1.5, 0x101014); b.spot('gate', 0, 2); b.spot('guard', -2, 2); });
    b.spot('guard', 22, 2); b.spot('patrol', -6, -10); b.spot('patrol', -26, 14); b.spot('patrol', 14, -16);
    b.chest(-27, -27, 1, { hidden: true });
    b.lore(-27, -25.6, "Sleet's first chest", 'If dug up by strangers, this chest never belonged to me. Pinned inside the oak lid hangs a child\'s charcoal sketch of a striped lighthouse with a tiny figure waving from the rail.');
    for (const [k, x, z, s] of [['palm', -28, -26, 1.1], ['palm', 16, -33, 1], ['palm', -42, -6, 1.2], ['palm', 32, -22, 1.1], ['palm', -40, 16, 0.9], ['palm', 2, -38, 0.9], ['palm', 38, -8, 1], ['bush', 27, -28, 1], ['bush', -44, 4, 1]] as const) b.tree(k, x, z, s);
    b.grove(['palm', 'bush'], -18, -40, 9, 8, 0.8, 1.1);
  },
});
