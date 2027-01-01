import { shade } from '../builder';
import type { Pt } from '../builder';
import { defineCave } from '../location';

// The sea got in under Gullhook long before the pirates did. A black lagoon, a hidden quay, other
// people's cargo, and at the far end a captain who has not noticed that the tide took her.

const WL = -0.5;
const WOOD = [0x54402e, 0x4a3a2c, 0x62503a, 0x3e3228];

export default defineCave({
  id: 'smugglers-run',
  tagline: 'A sea cavern under Gullhook where stolen cargo waits on sagging planks above black water.',
  size: 160,
  wallH: 5.5,
  water: WL,
  mood: { ambient: 0x34505a, ambientPower: 1, fog: 0x050a0d, fogDensity: 0.015, music: 'cave' },

  terrain(t) {
    t.carve(0, 58, 10, 0);                                  // the landing under the mouth
    t.tunnel([[0, 52], [6, 42], [2, 30], [-4, 22]], 5);
    t.carve(0, 2, 20, -2.6, 'gravel', 0.14);                // the lagoon
    t.carve(-4, 26, 8, 0);                                  // north shore
    t.carve(-29, 6, 10, 0, 'beach', 0.2);                   // west quay
    t.carve(26, -6, 9, -0.1, 'cavefloor', 0.2);             // the counting ledge
    t.tunnel([[-6, 24], [-22, 34], [-38, 32]], 4.4);
    t.carve(-44, 30, 12, 0, 'cavefloor', 0.25);             // bonded hollow (contraband)
    t.tunnel([[-45, 20], [-42, 12], [-33, 9]], 4);
    t.tunnel([[22, -12], [34, -20], [38, -32]], 5, -1.05, -1.05); // the wading passage
    t.carve(38, -40, 11, -1.0, 'beach', 0.3);               // drowned grotto
    t.tunnel([[30, -44], [14, -50], [2, -48]], 4.6, -0.9, 0);
    t.carve(-8, -46, 15, 0, 'beach', 0.24);                 // the captain's strand
    t.tunnel([[-4, -34], [-2, -24], [0, -18]], 4.2, 0, -0.9);
    t.tunnel([[-22, -48], [-32, -46]], 2.6);                // the squeeze
    t.carve(-38, -44, 7, 0, 'gravel', 0.2);                 // the washer's niche
    t.carve(44, 10, 12, -2.4, 'gravel', 0.3);               // the sea arch pool
    t.tunnel([[20, 8], [32, 10], [44, 10]], 8, -2.4, -2.4);
  },

  build(b) {
    const rock = (x: number, z: number, s: number, y = -0.3, k = 1) => b.part('rock', 'stone', x, y, z, s * b.rng.range(0.9, 1.4), s * b.rng.range(0.6, 1.1), s, { color: shade(0x4a524e, k), yaw: b.rng.range(0, 6), solid: s > 0.9 });
    /** a sagging run of planks on piles; walkable */
    const walk = (pts: readonly Pt[], w: number, y: number) => {
      for (let k = 0; k < pts.length - 1; k++) {
        const [ax, az] = pts[k], [cx, cz] = pts[k + 1], L = Math.hypot(cx - ax, cz - az), yaw = Math.atan2(cx - ax, cz - az), n = Math.ceil(L / 1.1);
        for (let i = 0; i <= n; i++) {
          const u = i / n, x = ax + (cx - ax) * u, z = az + (cz - az) * u;
          b.box('plank', x, y - 0.2 + b.rng.range(-0.03, 0.03), z, w * b.rng.range(0.9, 1.08), 0.2, L / n + 0.12, { yaw: yaw + b.rng.range(-0.05, 0.05), walk: true, solid: false, color: b.rng.pick(WOOD) });
          if (i % 4 === 1) for (const s of [-1, 1]) b.cyl('darkwood', x + Math.cos(yaw) * s * w * 0.52, -3, z - Math.sin(yaw) * s * w * 0.52, 0.17, 3 + y + b.rng.range(0.1, 0.9), { color: 0x2e261e, solid: false });
        }
      }
    };
    const lantern = (x: number, z: number, y: number, power = 0.9, col = 0xffb060) => { b.box('darkwood', x, y - 1.6, z, 0.12, 1.6, 0.12, { solid: false }); const l = b.box('glow', x, y, z, 0.22, 0.3, 0.22, { glow: true, color: col, ghost: true }); b.light(x, y + 0.2, z, col, power, 9, { part: l, flicker: 0.12 }); };
    const cargo = (x: number, z: number, n: number, rad: number, y = 0) => { for (let i = 0; i < n; i++) { const px = x + b.rng.range(-rad, rad), pz = z + b.rng.range(-rad, rad) * 0.7, k = i % 4; b.at(px, pz, b.rng.range(0, 6), () => { if (k === 0) b.barrel(0, 0); else if (k === 3) b.sacks(0, 0); else { b.crate(0, 0, b.rng.range(0.6, 1.1)); if (k === 2) b.box('plank', 0.1, 0.9, 0, 0.7, 0.55, 0.6, { yaw: 0.5, color: b.rng.pick(WOOD) }); } }, y); } };

    // ---------------- down from the Grinning Rock
    b.door(0, 65, 'gullhook', 'Climb back to Gullhook');
    b.arrive(0, 61, 'gullhook');
    b.stairs(0, 67, 0, 3, 3, 2.4, 'plank', 0, 0x54402e);
    lantern(-4.5, 58, 2); lantern(5, 44, 1.9, 0.8); cargo(-6, 54, 5, 2);
    b.lore(3.5, 57, 'Chalked on the rock', 'Tide in: swim. Tide out: walk. Tide wrong: turn back. Beneath in charcoal: It has run wrong since spring.');

    // ---------------- the lagoon: a causeway of planks and the little ship nobody admits to
    walk([[-4, 22], [-7, 9], [-3, 0], [2, -10], [0, -22]], 2.6, 0);
    walk([[-7, 9], [-15, 8], [-24, 6]], 2.4, 0);
    walk([[2, -10], [11, -8], [21, -6]], 2.4, 0);
    b.ship(9, 9, 2.45, 0x6a2428, WL - 0.25, 0.82);
    walk([[-3, 0], [3, 3]], 1.2, 0.1);
    lantern(-8.6, 9, 1.5); lantern(3.4, -9, 1.4); lantern(-1.2, -18, 1.6, 0.8);
    b.boat(-9, -7, 0.7, 0.9, undefined, WL); b.boat(-14, 15, 2.1, 0.8, undefined, WL);
    for (let i = 0; i < 30; i++) { const a = (i / 30) * Math.PI * 2 + b.rng.range(-0.1, 0.1), d = b.rng.range(17.5, 21), x = Math.sin(a) * d, z = 2 + Math.cos(a) * d; if (Math.abs(x) < 9 && (z > 13 || z < -13)) continue; if ((x < -14 && z > -4 && z < 16) || (x > 14 && z > -16 && z < 18)) continue; rock(x, z, b.rng.range(1.2, 3), -2.6); }
    for (const [x, z] of [[-13, -9], [11, -15], [-11, 1], [15, 1]] as const) { rock(x, z, b.rng.range(1.4, 2.4), -2.7, 0.8); }
    // phosphor in the deep
    for (let i = 0; i < 22; i++) { const x = b.rng.range(-17, 19), z = b.rng.range(-17, 19); b.part('crystal', 'glow', x, -2.6, z, 0.16, b.rng.range(0.3, 0.8), 0.16, { glow: true, color: b.rng.pick([0x3ad8c0, 0x50a0e0, 0x7ae8a0]), ghost: true }); }
    b.light(-10, -0.2, -3, 0x30c8b0, 0.9, 14, { flicker: 0.1 }); b.light(12, -0.2, -9, 0x3090d0, 0.9, 14, { flicker: 0.1 });

    // ---------------- west quay and the bonded hollow
    b.deck(-22, 6, 4, 6, 0.02, { posts: 4 });
    lantern(-25, 11, 2.2, 1.1); lantern(-30, 1, 2, 0.8);
    b.cart(-31, 4, 0.9, 'crates'); cargo(-28, -1, 9, 2.6); b.spot('dock', -20, 6); b.spot('work', -23, 4, { job: 'fisher' });
    b.npc(-25, 7, { name: 'Harbourmaster Nobody', role: 'merchant', race: 'durn', shop: 'black', lines: ['Officially this cove has no harbour, which saves paperwork when I collect five marks for tying up.', 'Nothing stacked on these planks is stolen goods; it is simply resting between manifests.', 'Carry a cheap lantern if you wade past the east passage, because salt mist ruins good brass.'] });
    cargo(-49, 36, 14, 4); cargo(-40, 39, 7, 2.5); cargo(-52, 26, 6, 2);
    b.cage(-37, 25, 1.8, 1.8); b.cage(-35, 27.6, 1.4, 1.4);
    b.table(-43, 28, 0.3); b.bench(-43, 29.2, Math.PI + 0.3); b.bench(-43, 26.8, 0.3); b.campfire(-47, 25); b.bed(-53, 33, 1.4); b.bed(-51, 39, 2.2);
    lantern(-42, 33, 2.1, 1); lantern(-52, 30, 1.8, 0.7);
    b.spot('tavern', -43, 27); b.spot('sit', -45, 26);
    b.npc(-45, 33, { name: 'Dice Morwen', role: 'thief', weapon: 'dagger', lines: ['Lost three hands to the sandbar past the grotto after they went down to return the Captain\'s hat.', 'Leave those nailed crates bound for the capital well alone. Whatever\'s inside shifts when you tilt them.'], quest: 'Carry the Captain her hat.' });
    b.chest(-54, 37, 2, { hidden: true });
    b.lair(-33, 33, 'rat', 3, { level: 5 });

    // ---------------- the counting ledge: ledgers, coin, and what the crabs think of it
    b.table(25, -8, -0.6); b.shelf(29, -11, -0.9, true); lantern(27, -4, 1.9, 1); cargo(29, -2, 5, 1.6);
    b.chest(27, -10.5, 2);
    b.lore(24, -5.5, 'The smugglers\' ledger', '"Salt, 40 sacks. Silk, 6 bolts. Passengers, 0. We carry no passengers." Underlined twice below: "Sleet inspects the manifests."');
    b.lair(22, -2, 'crab', 2, { level: 6 });

    // ---------------- the wading passage and the drowned grotto
    lantern(31, -18, 1.5, 0.6, 0x80d0ff);
    for (const [x, z, s] of [[44, -36, 2.4], [42, -48, 1.8], [33, -47, 1.4], [47, -43, 2], [31, -36, 1]] as const) rock(x, z, s, -1.3);
    b.at(39, -41, 0.9, () => { for (let i = 0; i < 6; i++) for (const s of [-1, 1]) b.beam('wood', [s * 0.3, -1, i * 1.1 - 3], [s * (2 - Math.abs(i - 2.5) * 0.3), 1.4 - Math.abs(i - 2.5) * 0.3, i * 1.1 - 3], 0.22, { color: 0x3a2e22 }); b.box('darkwood', 0, -1.2, 0, 0.5, 0.4, 7.4, { solid: false }); }, 0);
    b.chest(39, -41.4, 3, { y: -0.95 });
    b.light(38, 1, -40, 0x50d0a0, 1.1, 15, { flicker: 0.3 });
    b.lair(34, -40, 'crab', 3, { level: 8 });

    // ---------------- the captain's strand: her crew are still waiting for orders
    b.at(-9, -51, 0.12, () => {
      // the stern of her ship, driven up the sand
      b.box('darkwood', 0, -0.8, -3.4, 9, 2.4, 4, { roll: 0.09, color: 0x3a2a20 });
      b.box('wood', 0.2, 1.5, -4, 8, 2.2, 2.6, { roll: 0.09, color: 0x46301f });
      for (let i = -3; i <= 3; i++) if (i % 2) b.box('glow', i * 1.05 + 0.2, 2.2 + i * 0.09, -2.66, 0.55, 0.8, 0.1, { glow: true, color: 0x60d8b0, ghost: true });
      for (const s of [-1, 1]) b.beam('wood', [s * 4.3, 1.5, -2], [s * 5.4, 5.2, -2.6], 0.3, { color: 0x3a2a20 });
      b.cloth(0.4, 3.6, -3, 3.4, 1.8, 0x101418);
      b.box('plank', 0, -0.05, 0.8, 5.6, 0.2, 4.6, { walk: true, color: 0x4a3626, yaw: 0.05 });
      b.table(0.2, -0.4, 0); b.spot('stage', 0, 1.6);
      for (const [x, z] of [[-2, -0.6], [2.2, -0.2]] as const) b.barrel(x, z);
    });
    // a fallen yard, an anchor, and hands still hauling on a rope that leads into the sand
    b.beam('wood', [-19, 0.1, -47], [-8, 0.5, -39.5], 0.4, { color: 0x3a2c20 });
    b.cloth(-13.6, 0.2, -43.2, 3.2, 0.5, 0x8a8878, { yaw: -0.93 });
    b.beam('rust', [0.5, 0, -47], [2, 2.2, -47.6], 0.3); b.beam('rust', [-0.4, 0.5, -46.2], [1.6, 0.1, -48], 0.28); b.part('ring', 'rust', 2, 2, -47.6, 0.8, 0.8, 1.6, { solid: false });
    b.beam('rope', [2, 2, -47.6], [-6, 0.1, -42], 0.09);
    for (let i = 0; i < 5; i++) { const x = -5.4 + i * 1.5, z = -41.6 - i * 1.05; b.beam('bone', [x, 0.05, z + 0.5], [x - 0.2, 0.75, z], 0.13); b.part('sphere', 'bone', x - 0.25, 0.7, z - 0.05, 0.32, 0.3, 0.32, { color: 0xc8c0a8, solid: false }); }
    for (const [x, z, k] of [[-20, -50, 2.2], [3, -55, 2.6], [-21, -40, 1.4], [4, -39, 1.7]] as const) rock(x, z, k);
    const c = b.sphere('glow', -9, 4.6, -49, 0.3, { glow: true, color: 0x60ffc0, solid: false });
    b.light(-9, 3.6, -48, 0x40e0a8, 1.6, 20, { part: c, flicker: 0.25 });
    for (const [x, z] of [[-18, -42], [1, -44], [-13, -37]] as const) lantern(x, z, 1.2, 0.6, 0x70e0b0);
    for (let i = 0; i < 26; i++) { const x = b.rng.range(-20, 3), z = b.rng.range(-52, -38); if (i % 4 === 0) b.beam('rust', [x, 0.04, z], [x + b.rng.range(-0.8, 0.8), 0.1, z + b.rng.range(-0.8, 0.8)], 0.07); else b.part('sphere', i % 4 === 1 ? 'bone' : 'gold', x, -0.07, z, 0.3, 0.2, 0.3, { color: i % 4 === 1 ? 0xc8c0a8 : 0xa88430, solid: false }); }
    b.boss(-9, -45, { name: 'Captain Wrenna Saltgrave', body: 'wraith', level: 13, scale: 1.7, color: 0x3a6a68, drops: 'tide-cutlass', intro: 'She lifts her eyes from charts of a vanished coastline. "You are late on watch, sailor. Tell me whether the tide is making."' });
    b.chest(-9, -52.2, 3, { y: 0.1 });

    // ---------------- the washer's niche (secret)
    b.bed(-42, -46, 1.9); b.campfire(-37, -44); cargo(-40, -40, 3, 1);
    b.cloth(-38, 1.4, -39.5, 2.6, 1.2, 0x8a8878); b.box('rope', -38, 2.6, -39.5, 3.4, 0.05, 0.05, { ghost: true });
    b.chest(-43, -41, 4, { hidden: true });
    b.lore(-36.5, -46.5, 'Washed and folded', 'A mended captain\'s coat folded on a flat stone, pinned with a scrap reading: "I washed her salt wool for twenty six years; somebody tell her I am done."');

    // ---------------- the sea arch: a slot of night sky and surf
    for (const [x, z, s] of [[54, 2, 4], [55, 18, 4.5], [46, 22, 3], [45, -2, 3]] as const) rock(x, z, s, -2.6, 0.75);
    b.part('ring', 'stone', 52, -6, 10, 13, 13, 8, { yaw: Math.PI / 2, color: 0x2e3432, solid: false });
    b.sphere('glow', 56.5, 2.2, 10, 1.6, { glow: true, color: 0x486888, ghost: true });
    b.light(49, 1.6, 10, 0x88a8e0, 1.6, 22);
    b.boat(43, 13, 1.9, 0.9, 0x8a8a78, WL);

    // ---------------- dripping stone and weed everywhere the lamps reach
    for (const [x, z, r] of [[0, 58, 10], [-44, 30, 12], [38, -40, 11], [-8, -46, 15], [-27, 6, 10], [24, -6, 9], [-38, -44, 7]] as const)
      for (let i = 0; i < 9; i++) {
        const a = b.rng.range(0, 6.28), d = r * b.rng.range(0.86, 1.02), px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d, s = b.rng.range(0.3, 0.9);
        if (b.g(px, pz) > 1.2) continue;
        if (i % 3 === 0) b.part('crystal', 'stone', px, b.g(px, pz) - 0.1, pz, s * 0.6, s * 2.6, s * 0.6, { color: 0x6a746c, solid: false, roll: b.rng.range(-0.15, 0.15) });
        else if (i % 3 === 1) b.box('moss', px, b.g(px, pz) + 0.02, pz, s * 2, 0.05, s * 1.4, { yaw: a, color: 0x2e4438, ghost: true });
        else b.part('rock', 'stone', px, b.g(px, pz) - 0.15, pz, s, s * 0.7, s, { color: 0x505852, yaw: a, solid: false });
      }
  },
});
