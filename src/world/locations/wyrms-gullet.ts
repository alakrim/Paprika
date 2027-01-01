import { shade } from '../builder';
import type { Pt } from '../builder';
import { defineCave } from '../location';

// Down the throat of the mountain. Ribs of older wyrms hold up the passage, the rock is still soft
// in places, and at the bottom something the size of a street lies on everything it ever took.

const ROCK = 0x241e28;

export default defineCave({
  id: 'wyrms-gullet',
  tagline: 'Sulphur clings to the damp basalt floor, which rises and settles like a sleeping chest.',
  size: 192,
  wallH: 6,
  mood: { ambient: 0x58342c, ambientPower: 1.5, fog: 0x140604, fogDensity: 0.012, music: 'cave' },

  terrain(t) {
    const C = (x: number, z: number, r: number, f = 0, rag = 0.22) => t.carve(x, z, r, f, 'basalt', rag);
    const T = (pts: readonly Pt[], w: number) => t.tunnel(pts, w, 0, 0, 'basalt');
    C(0, 78, 9);                                                   // the lip
    T([[0, 72], [4, 64], [-2, 57], [0, 48]], 7);                    // the throat
    C(0, 42, 12);                                                  // the swallow
    T([[-9, 44], [-20, 46], [-32, 40]], 5); C(-40, 36, 13, 0, 0.3); // ember gallery
    T([[-44, 26], [-54, 18], [-52, 8]], 5); C(-52, -2, 15, 0, 0.34); // obsidian wood
    T([[-50, -15], [-48, -24], [-36, -26]], 5); C(-32, -26, 10, 0, 0.3); // the ledge of the fallen
    T([[9, 44], [22, 46], [30, 42]], 5); C(42, 36, 15, 0, 0.2);    // the fire river
    T([[48, 24], [56, 16], [54, 6]], 5); C(52, -2, 13, 0, 0.18);   // the first smiths
    T([[50, -13], [46, -24], [34, -27]], 5); C(30, -27, 9);
    T([[-25, -26], [-12, -24], [0, -22]], 5);
    T([[24, -28], [12, -24], [0, -22]], 5);
    T([[0, 32], [2, 14], [-3, 0], [0, -14]], 4);                    // the straight way (short and hot)
    C(0, -22, 9);                                                  // the last door
    T([[0, -28], [0, -36]], 7);
    C(0, -58, 31, 0, 0.14);                                        // THE HOARD
    T([[26, -66], [38, -70], [46, -68]], 3);                        // the squeeze
    C(56, -66, 11, 0, 0.2);                                        // the eggs
    // ---- fire
    const lava = (x: number, z: number, r: number, rag = 0.5) => t.paint(x, z, r, 'lava', rag);
    lava(-44, 40, 3.6); lava(-34, 31, 2.8); lava(-60, 2, 3.2); lava(-48, -9, 2.6);
    t.paintRect(42, 36, 30, 7, 'lava', 0.35);                      // the river
    t.paintRect(42, 36, 4.4, 9, 'basalt', 0.35);                   // ...and its causeway
    lava(58, 3, 3); lava(-38, -31, 2.4); lava(6, 12, 2.2); lava(-8, 4, 2);
    // moat round the wyrm's bed, with three ways in
    t.paintFn(0, -62, 24, (x, z, d) => {
      if (d < 19 || d > 23 || x * x + (z + 58) * (z + 58) > 27 * 27) return null;
      const a = Math.atan2(x, z + 62);
      return Math.abs(a) < 0.2 || Math.abs(Math.abs(a) - 2.0) < 0.17 ? null : 'lava';
    });
  },

  build(b) {
    const rg = b.rng;
    const spire = (x: number, z: number, h: number, w: number, col = ROCK) => b.part('crystal', 'darkstone', x, -0.6, z, w, h, w, { color: shade(col, rg.range(0.8, 1.3)), roll: rg.range(-0.2, 0.2), pitch: rg.range(-0.15, 0.15), yaw: rg.range(0, 3) });
    const crust = (x: number, z: number, r: number, n: number, col = ROCK) => { for (let i = 0; i < n; i++) { const a = rg.range(0, 6.28), d = r * rg.range(0.84, 1.04), px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d; if (b.g(px, pz) > 2) continue; if (i % 3 === 0) spire(px, pz, rg.range(1.4, 4), rg.range(0.5, 1.2), col); else b.part('rock', 'darkstone', px, b.g(px, pz) - 0.3, pz, rg.range(0.8, 2.4), rg.range(0.5, 1.4), rg.range(0.8, 2), { color: shade(col, rg.range(0.8, 1.4)), yaw: a, solid: false }); } };
    const vent = (x: number, z: number, power = 1.1) => { b.light(x, 1.3, z, 0xff5a18, power, 12, { flicker: 0.25 }); for (let i = 0; i < 3; i++) b.part('sphere', 'lava', x + rg.range(-1.4, 1.4), -0.1, z + rg.range(-1.4, 1.4), rg.range(0.3, 0.9), 0.3, rg.range(0.3, 0.8), { glow: true, color: 0xff8018, solid: false }); };
    const bone = (x: number, z: number, n = 5) => { for (let i = 0; i < n; i++) { const px = x + rg.range(-1.6, 1.6), pz = z + rg.range(-1.6, 1.6); if (i === 0) b.part('sphere', 'bone', px, -0.05, pz, 0.36, 0.32, 0.36, { color: 0x9a8e7a, solid: false }); else b.beam('bone', [px, 0.06, pz], [px + rg.range(-0.9, 0.9), 0.12, pz + rg.range(-0.9, 0.9)], 0.1, { color: 0x8a7e6a }); } };

    // ---------------- the lip
    b.door(0, 84, 'cinder-crown', 'Climb back to the Cinder Crown');
    b.arrive(0, 80, 'cinder-crown');
    b.stairs(0, 86, 0, 3.4, 3.4, 2.8, 'darkstone', 0, 0x3a323e);
    b.torch(-4.6, 77, 2.2); b.torch(5, 80, 2);
    b.lore(3.4, 74, 'The last marker', 'A pilgrim post hung with faded red ribbons bears one carved line: Beyond this bend you walk for pride alone, not devotion.');
    bone(-4, 73);

    // ---------------- the throat: ribs of something that did not get out
    for (const [x, z, yaw, k] of [[2.4, 67, -0.45, 0.9], [2, 61.5, 0.5, 1], [-1.6, 57, 0.15, 1.1], [-1, 52, -0.2, 1]] as const) b.at(x, z, yaw, () => {
      for (const s of [-1, 1]) { b.beam('bone', [s * 3.9 * k, -0.4, rg.range(-0.4, 0.4)], [s * 3.5 * k, 3.6 * k, 0], 0.62, { thick2: 0.5, color: 0xb0a48c, solid: true }); b.beam('bone', [s * 3.5 * k, 3.6 * k, 0], [s * 0.7, 5.4 * k + rg.range(-0.4, 0.3), rg.range(-0.3, 0.3)], 0.48, { thick2: 0.16, color: 0xa89c84 }); }
      b.part('rock', 'bone', 0, 5.3 * k, 0, 1.1, 0.8, 1.4, { color: 0x9a8e78, solid: false });
    });
    vent(-3, 62, 0.8); vent(3.6, 52, 0.8);

    // ---------------- the swallow: where the roads part
    b.shrine(-6, 46, "The Gullet");
    b.tent(7, 47, -2.2, 0x3a2420, 0.9); b.campfire(5, 43.5); b.sacks(8.6, 43); b.bench(3.4, 43, Math.PI / 2 + 0.3);
    b.npc(5.6, 45, { name: 'Teodor Ask, who turned back', role: 'hunter', weapon: 'greatsword', shop: 'smith', lines: ['The left gallery runs jagged with fresh slag, the right smells of ancient ashes, and the straight passage simply bakes your boots.', 'I crept within sight of the gold pile before one great yellow eye cracked open, and I haven\'t felt properly warm since.', 'It won\'t roar like a common beast when you step into the cavern; it starts talking to throw off your footing, so strike before it finishes speaking.'], quest: 'Descend into the warm chamber, rouse the wyrm, and slay it.' });
    b.spot('sit', 4, 43);
    crust(0, 42, 12, 16);

    // ---------------- ember gallery
    vent(-44, 40, 1.5); vent(-34, 31, 1.2); crust(-40, 36, 13, 26, 0x3a2028);
    for (const [x, z] of [[-47, 33], [-37, 44], [-31, 38]] as const) { spire(x, z, rg.range(3, 5), 1.6, 0x3a2028); b.part('crystal', 'glow', x + 0.9, -0.2, z + 0.6, 0.3, 1.1, 0.3, { glow: true, color: 0xff6820, ghost: true }); }
    b.lair(-40, 37, 'drake', 2, { level: 20 });

    // ---------------- obsidian wood: a forest that is all edges
    for (let i = 0; i < 24; i++) { const x = -52 + rg.range(-12, 12), z = -2 + rg.range(-12, 12); if (Math.abs(x + 52) < 3.4) continue; spire(x, z, rg.range(2.4, 5.6), rg.range(0.5, 1.1), 0x1a1430); if (i % 4 === 0) b.part('crystal', 'glow', x + 0.7, -0.2, z - 0.5, 0.25, rg.range(0.5, 1.2), 0.25, { glow: true, color: 0x9050ff, ghost: true }); }
    b.light(-58, 2, -4, 0x7848e0, 1.1, 15); b.light(-46, 2, 4, 0x7848e0, 0.9, 13);
    vent(-60, 2, 0.9); crust(-52, -2, 15, 18, 0x221a30);
    b.lair(-55, -4, 'wisp', 3, { level: 20 });
    b.chest(-63, -6, 3, { hidden: true });

    // ---------------- the ledge of the fallen: every hero who got this far and sat down
    for (const [x, z, a] of [[-36, -20, 0.4], [-29, -20, -0.3], [-26, -31, -1.9], [-36, -32, 2.3]] as const) b.at(x, z, a, () => {
      b.part('taper', 'rust', 0, 0, 0, 0.8, 0.9, 0.6, { color: 0x5a4a42, pitch: -0.25, solid: false });
      b.part('sphere', 'bone', 0, 0.95, -0.22, 0.36, 0.34, 0.36, { color: 0xb0a490, solid: false });
      b.beam('metal', [0.6, 0, 0.3], [0.75, 1.7, 0.1], 0.1, { color: 0x8a8078 });
      bone(0.4, 0.7, 3);
    });
    b.lore(-29, -23, 'Scratched into a shield', '"Four of us crept down past the rib arch, and the beast promised to spare whichever survivor answered its riddle, so we are still arguing." The iron shield leans beside the fourth skeleton.');
    b.chest(-34, -33, 3); vent(-38, -31, 0.9);

    // ---------------- the fire river
    for (const x of [28, 35, 50, 57]) b.light(x, 1.4, 36 + rg.range(-1, 1), 0xff6018, 1.3, 13, { flicker: 0.2 });
    for (let i = 0; i < 16; i++) { const x = rg.range(29, 56); if (Math.abs(x - 42) < 3.4) continue; b.part('rock', 'darkstone', x, -0.35, 36 + rg.range(-2.8, 2.8), rg.range(0.8, 1.9), 0.65, rg.range(0.7, 1.6), { color: 0x181216, yaw: x, solid: false }); }
    for (const [x, z] of [[39.2, 41], [45, 40.8], [39, 31], [44.9, 31.2]] as const) spire(x, z, rg.range(2, 3.2), 0.9);
    crust(42, 36, 15, 20, 0x301c1c);
    b.lair(46, 45, 'drake', 2, { level: 21 });

    // ---------------- the first smiths: who armed against it
    b.at(54, -2, -1.4, () => {
      b.box('darkstone', 0, 0, -3.4, 4.4, 1.5, 2.4, { color: 0x3a3038 });
      b.box('glow', 0, 0.5, -2.18, 1.8, 0.7, 0.1, { glow: true, color: 0xff7020, ghost: true });
      b.part('taper', 'darkstone', 0.3, 1.5, -3.6, 2, 3.4, 1.8, { color: 0x2e262e, solid: false });
      b.box('metal', 2.6, 0, -0.6, 0.6, 0.8, 0.5); b.box('metal', 2.6, 0.8, -0.6, 1.4, 0.3, 0.55, { solid: false });
      for (let i = 0; i < 6; i++) b.beam('rust', [-3.6 + i * 0.3, 0, -1 + i * 0.15], [-3.9 + i * 0.3, 2.6, -1.4 + i * 0.15], 0.14);
      b.light(0, 1.6, -1.2, 0xff7828, 1.5, 14, { flicker: 0.15 });
      b.spot('work', 1.8, 0.6, { job: 'smith' });
    });
    for (const [x, z] of [[46, -8], [58, 8]] as const) b.statue(x, z, 4, 'darkstone', x < 52 ? 1.2 : -2.2, 'broken');
    b.chest(60, -6, 4, { hidden: true });
    b.lore(50, -6, 'On the anvil', 'An iron arrowhead the length of a man\'s forearm lies half drawn on the horn, beside a stamped slate reading: Under the left foreleg, where the scales part; we only needed one more day.');
    crust(52, -2, 13, 14);

    // ---------------- the last door, and the straight way
    vent(6, 12, 0.9); vent(-8, 4, 0.9);
    for (const s of [-1, 1]) { b.statue(s * 5.6, -28 + s * 0.6, 5, 'darkstone', s * -0.4, s < 0 ? 'sword' : 'broken'); b.brazier(s * 5, -33, 1.2, 0xff4a18); }
    b.lair(0, -20, 'golem', 1, { level: 23 });
    crust(0, -22, 9, 8);

    // ================================================================ THE HOARD
    /** a drift of coin: several low lumpy heaps sliding into each other, then strays */
    const coin = (x: number, z: number, r: number, h: number) => {
      for (let i = 0; i < 7; i++) {
        const a = rg.range(0, 6.28), d = i === 0 ? 0 : r * rg.range(0.35, 0.95), k = i === 0 ? 1 : rg.range(0.35, 0.7);
        b.part('rock', 'gold', x + Math.sin(a) * d, -0.3, z + Math.cos(a) * d, r * 1.15 * k, h * k * rg.range(0.7, 1.1), r * k * rg.range(0.8, 1.2), { color: shade(0x80601e, rg.range(0.75, 1.2)), yaw: rg.range(0, 6), solid: false });
      }
      for (let i = 0; i < 16; i++) { const a = rg.range(0, 6.28), d = r * rg.range(0.5, 1.5); b.part(i % 5 === 0 ? 'box' : 'sphere', 'gold', x + Math.sin(a) * d, -0.04, z + Math.cos(a) * d, rg.range(0.14, 0.42), rg.range(0.08, 0.24), rg.range(0.14, 0.42), { color: shade(0xb08828, rg.range(0.8, 1.25)), yaw: a, solid: false }); }
    };
    for (const [x, z, r, h] of [[-9, -68, 6, 2.6], [7, -73, 7, 3.2], [13, -60, 4.4, 1.8], [-14, -57, 3.8, 1.4], [-2, -77, 5, 2.4], [3, -50, 2.4, 0.8], [-24, -70, 3, 1.1], [22, -48, 2.6, 0.9]] as const) coin(x, z, r, h);
    for (const [x, z] of [[-11, -65], [10, -69], [15, -57], [-5, -74], [4, -76]] as const) b.part('crystal', 'glow', x, 0.6, z, 0.34, 0.6, 0.34, { glow: true, color: rg.pick([0xff4860, 0x48d8ff, 0x60ff90]), roll: rg.range(-0.6, 0.6), ghost: true });
    for (const [x, z] of [[-16, -66], [17, -66], [-1, -81]] as const) { b.statue(x, z, 3.4, 'gold', rg.range(-3, 3), 'orb'); }
    for (const [x, z] of [[-12, -50], [16, -74]] as const) b.cart(x, z, rg.range(0, 6), 'crates');
    b.light(-9, 4, -66, 0xffb850, 1, 18); b.light(9, 4.4, -70, 0xffb850, 1, 18); b.light(0, 3, -50, 0xffa848, 0.9, 14);
    for (const a of [0.9, -0.9, 2.75, -2.75]) b.light(Math.sin(a) * 21, 1.2, -62 + Math.cos(a) * 21, 0xff5010, 1.4, 14, { flicker: 0.3 });
    // fangs of rock round the wall, some of them taller than houses
    for (let i = 0; i < 34; i++) { const a = (i / 34) * Math.PI * 2 + rg.range(-0.06, 0.06), x = Math.sin(a) * rg.range(27.5, 30.5), z = -58 + Math.cos(a) * rg.range(27.5, 30.5); if (z > -36 && Math.abs(x) < 9) continue; if (x > 20 && Math.abs(z + 66) < 7) continue; spire(x, z, rg.range(3, i % 5 === 0 ? 9 : 6), rg.range(1.2, 2.6)); }
    bone(-18, -46, 8); bone(19, -55, 8); bone(-22, -60, 6); bone(8, -40, 6);
    b.boss(0, -63, { name: 'Ysraghul, Who Was Crowned', body: 'wyrm', level: 30, scale: 3.2, color: 0x3a1a18, drops: 'the-unbroken-crown', intro: 'The coin bank shifts under its own weight as a serpentine neck uncoils out of the dark. "Another small envoy after nine hundred years. Come closer and tell me which king dares wear my crown tonight."' });
    b.chest(2, -79, 4); b.chest(-10, -71, 4); b.chest(14, -52, 3);
    b.lore(-3, -45, 'Cut into the floor before the moat', '"We forged the band and crowned the wyrm so its pride would keep it guarding the vault. Let no hand lift that crown from its brow."');

    // ---------------- the eggs: the secret nobody wants
    for (const [x, z, s] of [[58, -68, 1.7], [60.5, -64, 1.3], [55, -71, 1.4], [61, -70, 1], [54, -62, 0.9]] as const) {
      b.part('sphere', 'scale', x, -0.25, z, s, s * 1.5, s, { color: 0x4a2420, roll: rg.range(-0.25, 0.25), solid: true });
      b.box('glow', x, s * 0.6, z + s * 0.5, 0.07, s * 0.6, 0.05, { glow: true, color: 0xffa030, ghost: true, roll: rg.range(-0.6, 0.6) });
    }
    b.part('ring', 'darkstone', 57.5, -1.7, -67, 9, 3.6, 3, { color: 0x2a2028, solid: false });
    b.light(57, 2.2, -66, 0xff9030, 1.5, 15, { flicker: 0.08 });
    b.chest(62, -60, 4, { hidden: true });
    b.lore(53, -60, 'A midwife\'s satchel', '"The clutch inside these shells is still alive, waiting only for the old dragon to breathe its last before hatching. I could not bring myself to smash them, nor to leave them unspoken for."');
    crust(56, -66, 11, 10);
  },
});
