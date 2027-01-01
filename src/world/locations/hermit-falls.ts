import { defineLocation } from '../location';
import { shade } from '../builder';
import { lerp, vnoise } from '../../core/math';

// Hermit Falls: a tall white drop into a green pool, a crooked hut with a garden, and behind the water,
// for those willing to get wet, a way down into Glimmerdeep.

const ROCK = 0x5e626a, FOAM = 0xe8f4f8, WATERC = 0x9accdc, CRY = 0x78e8ff, H = 17;

export default defineLocation({
  id: 'hermit-falls',
  tagline: 'A tall white cascade roaring into an emerald pool above a hidden crystal mouth.',

  terrain(t) {
    t.flatten(0, 6, 24, 0, 8);
    // the cliff, with a notch left behind the fall
    t.sculpt(0, -20, 36, (x, z, old) => {
      const edge = -10 + Math.abs(x) * 0.12 + (Math.abs(x) > 8 ? (vnoise(x * 0.14, 3, 2) - 0.5) * 6 : 0);
      if (z > edge || Math.hypot(x, z + 18) > 34) return old;
      if (Math.abs(x) < 5 && z > -20) return 0;
      const top = H + (Math.abs(x) > 7 ? vnoise(x * 0.11, z * 0.11, 9) * 6 - 1 : 0);
      return lerp(top, old, Math.max(0, Math.min(1, (Math.abs(x) - 26) / 8)));
    });
    t.paintFn(0, 0, 40, (x, z) => (z < -9 + Math.abs(x) * 0.12 ? (vnoise(x * 0.2, z * 0.2, 4) > 0.55 ? 'moss' : 'rock') : null));
    t.lake(0, -2, 8.2, 2.2, -0.35, 0.1);
    // the outflow
    t.river([[2, 4], [8, 12], [9, 20], [4, 28], [6, 38]], 3.6, 1.1, -0.35);
    t.paint(0, -15, 4.6, 'gravel', 0.1);
    t.road([[-8, 36], [-12, 26], [-13, 14], [-9, 5]], 2.2, 'path', false);
    t.paint(-15, 9, 7, 'dirt', 0.4);
  },

  build(b) {
    // ---------------------------------------------------------------- the falls (landmark)
    const fall = (x: number, z: number, w: number, h: number, y: number, c: number) => b.part('cloth', 'water', x, y, z, w, h, 0.3, { color: c, solid: false, ghost: true });
    fall(0, -10.2, 6.2, H + 0.6, -0.3, WATERC);
    fall(-1.2, -9.9, 2, H + 0.4, -0.3, FOAM);
    fall(1.6, -9.8, 1.1, H + 0.2, -0.3, FOAM);
    fall(3.6, -10.4, 1.0, H - 1, -0.3, 0xc0e0ec);
    fall(-3.8, -10.5, 0.8, H - 3, -0.3, 0xc0e0ec);
    // white threads of spray
    for (let i = 0; i < 26; i++) b.box('water', -3 + ((i * 37) % 61) / 10, ((i * 53) % 160) / 10, -9.7, 0.09, 1.1, 0.09, { color: FOAM, ghost: true, glow: i % 4 === 0 });
    // foam where it lands
    for (let i = 0; i < 16; i++) { const a = i * 2.4; b.sphere('snow', Math.sin(a) * (1 + (i % 5) * 0.6), -0.4, -9 + Math.abs(Math.cos(a)) * (1 + (i % 3) * 0.7), 0.45 - (i % 4) * 0.07, { color: FOAM, solid: false, ghost: true }); }
    b.light(0, 2, -7.5, 0xb8e8ff, 0.9, 11, { flicker: 0.25 });
    b.light(7, 3, -6, 0x78e8d0, 1, 14, { flicker: 0.1 }); b.light(-7, 5, -8, 0x78a8ff, 0.9, 14, { flicker: 0.1 });
    // the stream above
    for (let i = 0; i < 6; i++) {
      const z = -10.6 - i * 3.4, x = Math.sin(i * 0.9) * 1.6;
      b.box('water', x, H + 0.05 + i * 0.05, z - 1.2, 4.6 - i * 0.3, 0.3, 4, { color: 0x4a8aa8, solid: false, ghost: true, yaw: Math.sin(i) * 0.3 });
      for (const s of [-1, 1]) b.part('rock', 'stone', x + s * 3.2, H - 0.6, z, 2.2, 1.6 + (i % 2), 2.6, { color: ROCK });
    }
    // shoulders of rock framing the drop
    for (const s of [-1, 1]) {
      for (let k = 0; k < 6; k++) b.part('rock', 'darkstone', s * (6.6 + (k % 2) * 0.8), -0.8 + k * 2.9, -12 - (k % 3) * 0.5, 4.2, 4.2, 4.4, { color: shade(ROCK, 0.8 + (k % 3) * 0.14), solid: k === 0, yaw: k });
      b.part('rock', 'moss', s * 7.4, H - 0.8, -12, 4.6, 2.4, 4, { color: 0x4a6a38, solid: false });
    }
    for (let x = -26; x <= 26; x += 4.6) { if (Math.abs(x) < 9) continue; b.part('rock', 'darkstone', x, -1.4, -9.6 + Math.abs(x) * 0.12, 4.6, 3 + ((x * 3) % 5 + 5) % 5, 3.4, { color: shade(ROCK, 0.85), yaw: x }); b.part('rock', 'stone', x + 2, 6 + ((x * 7) % 6 + 6) % 6, -11 + Math.abs(x) * 0.12, 3.6, 4, 2.4, { color: ROCK, solid: false, yaw: x * 2 }); }

    // ---------------------------------------------------------------- behind the water
    // the ledge that goes round, from the east bank
    for (const [x, z] of [[10.5, -3.5], [9.6, -5.4], [8.4, -7.2], [6.8, -8.6], [5.2, -9.8], [3.6, -11.2], [2.2, -12.4]] as const) b.cyl('darkstone', x, -2.4, z, 1.25, 2.45, { walk: true, color: 0x565a62 });
    b.box('darkstone', 0, -0.5, -13, 7, 0.55, 6, { walk: true, solid: false, color: 0x4a4e58 });
    // a rock lintel closes the alcove far above
    b.box('darkstone', 0, 9.5, -16, 11, H - 9.5, 9, { color: 0x4a4e58, solid: false });
    for (let x = -4; x <= 4; x += 1.1) b.part('cone', 'stone', x, 8 - Math.abs(Math.sin(x * 2)) * 0.8, -11.8, 0.7, 1.8, 0.7, { roll: Math.PI, color: ROCK, solid: false });
    // the mouth of Glimmerdeep
    b.at(0, -18.2, 0, () => {
      b.box('void', 0, -0.2, -0.9, 4.2, 4.6, 0.4);
      for (const s of [-1, 1]) {
        b.part('rock', 'darkstone', s * 3, -0.6, 0, 2.4, 6, 2, { color: ROCK });
        for (let i = 0; i < 4; i++) b.part('crystal', 'crystal', s * (1.9 + i * 0.35), -0.2 + i * 1.05, -0.4 + i * 0.1, 0.45, 1.3 - i * 0.15, 0.45, { color: [CRY, 0xc878ff, 0x78ffb0, 0xff78c0][i], glow: true, roll: s * (0.5 + i * 0.25), solid: false });
      }
      b.part('rock', 'darkstone', 0, 3.8, 0, 6.4, 2.4, 2, { color: ROCK, solid: false });
      b.light(0, 2.2, 0.8, CRY, 1.3, 10, { flicker: 0.08 });
    });
    b.door(0, -17.6, 'glimmerdeep', 'Descend into Glimmerdeep', 0);
    b.arrive(0, -13.6, 'glimmerdeep', 0);
    b.lore(3.4, -15.5, 'Scratched by the cave mouth', 'Take only stones that gleam dimmer than the rest. Carved by a durn miner rich enough never to return.');

    // ---------------------------------------------------------------- the hermit
    b.house({ x: -17, z: 3, yaw: Math.PI / 2 - 0.25, w: 6, d: 5, wall: 'wood', wallColor: 0x6a4a30, roof: 'gable', roofMat: 'moss', roofColor: 0x5a7a3a, roofH: 3, use: 'alchemist', frame: 'darkwood', chimney: true });
    b.campfire(-11, 9);
    b.crops(-18, 13, 7, 6, 0.2, 'cabbage'); b.fence([[-23, 9], [-23, 18], [-14, 18]], 1.1);
    b.bench(-8, 2.5, Math.PI / 2 + 0.3);
    b.npc(-12.5, 6, { name: 'Obed the Wet', role: 'alchemist', race: 'human', lines: ['Speak toward my left ear and raise your voice above the spray. Forty winters beside a roaring fall leaves a man hard of hearing.', 'Did your pack carry sea salt? The Lethe caravans usually trade salt bricks for my dried feverwort.', 'Nothing sits behind that curtain of water except damp slate and an echo far too bright with colored crystal.', 'If the great prism below hums three low notes, hum the same measure back before stepping onto the stone.', 'Everyone asks after the drowned sister of the fen bell, yet she rests nowhere inside my cavern.'], quest: 'Bring a shard from the Heart Crystal of Glimmerdeep, and keep word of it from the durn.', shop: 'alchemist' });
    // line of drying herbs and bottles
    b.beam('rope', [-13.5, 2.4, -1], [-10, 2.2, -2], 0.06); for (let i = 0; i < 6; i++) b.box('leaf', -13.2 + i * 0.6, 1.8, -1.05 - i * 0.17, 0.2, 0.55, 0.2, { ghost: true, color: [0x6a8a3a, 0xa8904a, 0x8a5a7a][i % 3] });
    b.box('wood', -13.5, 0, -1, 0.15, 2.5, 0.15); b.box('wood', -10, 0, -2, 0.15, 2.3, 0.15);
    for (let i = 0; i < 5; i++) b.part('taper', 'glass', -9.6 + i * 0.4, 0.5, 1.6, 0.2, 0.4, 0.2, { night: true, color: [CRY, 0xc878ff, 0x78ffb0][i % 3], solid: false });
    b.shrine(-7, 27, 'Hermit Falls');
    b.lamp(-10.5, 17, 0xffb060, 2.4);

    // ---------------------------------------------------------------- the climb to the source
    const steps: [number, number, number][] = [[24, 8, 0], [24, -3, 6.5], [20.5, -6.2, 6.5], [13, -6.2, 12], [10.5, -9, 12], [10.5, -15, 18.5]];
    for (let s = 0; s < steps.length - 1; s++) {
      const [ax, az, ay] = steps[s], [cx, cz, cy] = steps[s + 1], L = Math.hypot(cx - ax, cz - az), yaw = Math.atan2(cx - ax, cz - az);
      const n = Math.ceil(Math.max(L / 0.9, Math.abs(cy - ay) / 0.38));
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5) / n, x = lerp(ax, cx, u), z = lerp(az, cz, u), top = lerp(ay, cy, (i + 1) / n);
        b.box('plank', x, top - 0.2, z, 1.5, 0.2, L / n + 0.15, { yaw, walk: true, solid: false, color: shade(0x6a5034, i % 2 ? 1.15 : 0.9) });
        if (i % 4 === 1 && top > 1.5) b.box('wood', x, -1, z, 0.2, top + 0.8, 0.2, { solid: false });
      }
      b.cyl('plank', cx, cy - 0.21, cz, 1.2, 0.2, { walk: true, color: 0x6a5034 });
    }
    b.box('plank', 10, 18.3, -17, 3, 0.22, 4, { walk: true, solid: false });
    b.statue(8, -19, 3, 'stone', 0.5, 'orb');
    b.chest(11, -18, 4, { y: 18.52 });
    b.spot('lore', 9.4, -16, { title: 'At the source', text: 'I climbed every timber ladder to see where the river breaks from the cliff. The stream issues warm from the rock, though mountain snowmelt should run cold.' }, 18.52);

    // a second small secret: under the western overhang
    b.chest(-21, -5.4, 2, { hidden: true });
    b.crystal(-22.6, -5.8, 1.4, CRY);
    b.rocks(-19, -4, 2.5, 4, 0.8, 1.6);
    for (const [x, z, h] of [[-6.5, -10.5, 1.2], [7.5, -1, 0.8], [-9, -6, 1]] as const) b.crystal(x, z, h, CRY, false);

    // ---------------------------------------------------------------- the green bowl
    for (const [x, z, r, n] of [[-30, 10, 7, 10], [-27, 25, 7, 10], [18, 26, 8, 12], [29, 14, 7, 9], [-2, 34, 4, 4], [-32, -2, 5, 6], [30, -2, 4, 4], [22, 34, 6, 6], [-18, 33, 5, 6]] as const) b.grove(['pine', 'birch', 'pine', 'bush'], x, z, r, n, 0.8, 1.3);
    b.grove(['pine'], -18, -24, 8, 9, 0.8, 1.2); b.grove(['pine', 'birch'], 20, -22, 7, 8, 0.8, 1.2); b.grove('pine', -7, -28, 4, 4); b.grove('pine', 6, -29, 4, 4);
    for (const [x, z] of [[-8.6, 1], [8.8, 2], [-6, 6], [11, 9], [6, 17], [13, 18], [0, 8.5]] as const) b.rock(x, z, b.rng.range(0.7, 1.4), 'stone', 0x7a8478);
    b.tree('willow', -9.5, -3, 0.9);
    for (let i = 0; i < 24; i++) { const a = b.rng.range(0, 6.28), r = b.rng.range(3, 16); b.sphere('glow', Math.sin(a) * r, b.rng.range(0.5, 4), -2 + Math.cos(a) * r, 0.07, { glow: true, color: CRY, solid: false, ghost: true }); }
    b.lair(24, 24, 'deer', 3, { radius: 7 });
    b.lair(-27, -2, 'bat', 3, { level: 5, radius: 4 });
  },
});
