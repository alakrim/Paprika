import { shade } from '../builder';
import { defineLocation } from '../location';

// A stone giant, broken where the grass gives way to sand. Its right arm still lies stretched
// west, palm up, and you can walk it from the fingertips to the shoulder. Its face is half in the
// earth, one eye open. People bring small things to the hand. Nobody brings anything to the face.

const ST = 0x8e8a7c;
const sc = (k: number) => shade(ST, k);

export default defineLocation({
  id: 'fallen-colossus',
  tagline: 'A shattered stone colossus lying between grass and desert, its open palm piled with small offerings.',

  terrain(t) {
    t.paintFn(0, 0, 52, (x, z) => (x + z * 0.3 > 10 + (t.rng.next() - 0.5) * 14 ? 'sand' : x + z * 0.3 > -6 ? 'drygrass' : null));
    t.hill(20, -12, 17, -1.6);
    t.paint(12, -16, 7.5, 'sand', 0.3);
    t.hill(35, 16, 15, 4, 0.8);
    t.hill(27, -22, 9, 2);
    t.paint(-31, 4, 8, 'dirt', 0.4);
    t.road([[2, -46], [-4, -28], [-16, -10], [-30, -4], [-46, 6]], 3, 'path', false);
    t.road([[-16, -10], [2, -14], [14, -8]], 2.4, 'path', false);
  },

  build(b) {
    const rk = (x: number, y: number, z: number, sx: number, sy: number, sz: number, o: { yaw?: number; roll?: number; k?: number; solid?: boolean; mat?: 'stone' | 'moss' } = {}) =>
      b.part('rock', o.mat ?? 'stone', x, y, z, sx, sy, sz, { yaw: o.yaw ?? (x * 7) % 6, roll: o.roll, color: o.mat === 'moss' ? 0x52662e : sc(o.k ?? 1), solid: o.solid ?? true, fixed: true });

    // ================================================================ the hand: palm up, five fingers
    b.box('stone', -26, -0.6, 4, 11, 2, 11, { walk: true, color: sc(1.05), yaw: 0.05 });
    b.part('ramp', 'stone', -33, 0, 4, 9, 1.4, 4, { yaw: Math.PI / 2, walk: true, color: sc(0.95) });
    // fingers curl upward at the tips; thumb lies apart
    for (const [z, len] of [[-0.6, 8], [2.6, 10], [5.8, 9.4], [8.8, 7]] as const) {
      b.box('stone', -31.5 - len / 2, -0.4, z, len, 1.6, 2.4, { walk: true, color: sc(1.0), yaw: (z - 4) * 0.012 });
      rk(-31.5 - len - 0.6, -0.3, z, 3, 2.6, 2.6, { k: 0.95 });
      b.beam('stone', [-31.5 - len - 0.8, 1.6, z], [-31.5 - len - 0.2, 4.2, z], 1.8, { shape: 'taper', color: sc(1.08), thick2: 2 });
    }
    b.beam('stone', [-26, 0.6, -2], [-31, 1.2, -8.5], 2.8, { shape: 'taper', color: sc(1.0), solid: true });
    rk(-31.4, 0, -9.2, 3, 3, 3, { k: 1.05 });
    // shrines in the palm
    for (const [x, z, c] of [[-28.5, 0.6, 0x8a2a2a], [-24.5, 7.8, 0x2a5a6a], [-29, 8, 0xc89030]] as const) {
      b.box('wood', x, 1.4, z, 1.4, 0.5, 0.8, { solid: true });
      b.part('gable', 'thatch', x, 2.7, z, 1.8, 0.6, 1.2, { solid: false });
      for (const s of [-0.6, 0.6]) b.box('wood', x + s, 1.9, z - 0.3, 0.1, 0.8, 0.1, { solid: false });
      b.sphere('gold', x, 2.15, z, 0.22, { solid: false });
      b.cloth(x + 0.9, 1.7, z, 0.4, 1.3, c);
      b.torch(x - 0.9, z + 0.3, 0.3, 1.4, 0xffc060);
    }
    b.shrine(-18, -12, 'The Fallen Colossus');
    b.spot('pray', -26.5, 4, {}, 1.4); b.spot('sit', -24, 3, {}, 1.4);
    b.lore(-27, 3, 'Offerings in the palm', 'A dry loaf, a child\'s wooden shoe, a brass belt buckle, a horn tip polished smooth, and one severed iron link. On a slate beside them: keep these safe, since your stone palm has room.');

    // ================================================================ the arm: walk it up to the shoulder
    // forearm and upper arm as a climbing causeway from the palm (y 1.4) to the shoulder (y 9)
    const path: [number, number, number][] = [[-20.6, 1.4, 4], [-8, 4.4, 3], [-5, 4.6, 2.6], [9, 8.3, -1], [14, 8.4, -2]];
    for (let i = 0; i < path.length - 1; i++) {
      const [ax, ay, az] = path[i], [cx, cy, cz] = path[i + 1], L = Math.hypot(cx - ax, cz - az), yaw = Math.atan2(cx - ax, cz - az);
      // walk surface: ramps (they rise toward local +z)
      if (cy - ay > 0.5) b.part('ramp', 'stone', (ax + cx) / 2, ay - 0.05, (az + cz) / 2, 3.2, cy - ay, L + 0.4, { yaw, walk: true, solid: false, color: sc(1.12), fixed: true });
      else b.box('stone', (ax + cx) / 2, cy - 0.5, (az + cz) / 2, 3.4, 0.5, L + 0.6, { yaw, walk: true, solid: false, color: sc(1.12) });
      // the mass of the limb beneath
      const n = Math.ceil(L / 2.6);
      for (let k = 0; k < n; k++) {
        const u = (k + 0.5) / n, x = ax + (cx - ax) * u, z = az + (cz - az) * u, y = ay + (cy - ay) * u;
        const th = 3.6 + ((ax + 20) / 34) * 2.6;
        rk(x, y - th - 0.4, z, th + 0.8, th, th + 0.6, { k: 0.86 + (k % 3) * 0.06, solid: false, yaw: yaw + k });
      }
    }
    // the broken wrist, the elbow resting on its own rubble, bracers carved with the old script
    for (const [x, y, z, h] of [[-19, 0, 4, 2.6], [-6.5, -0.6, 2.8, 4], [4, -0.6, 0.4, 6]] as const) rk(x, y, z, 4.6, h, 5.4, { k: 0.8 });
    for (const [x, y, z] of [[-14.5, 0.4, 3.6], [-11, 1.1, 3.3]] as const) { b.part('tube', 'darkstone', x, y, z, 5.4, 1.2, 5.4, { roll: Math.PI / 2 - 0.25, color: 0x5a564c, solid: false }); }
    for (let i = 0; i < 5; i++) { const x = -17 + i * 2.4; b.box('rune', x, 0.6 + i * 0.55, 6 - i * 0.1, 0.7, 0.9, 0.15, { glow: true, color: 0x4ac0b0, ghost: true }); }
    b.light(-12, 3, 7.5, 0x50c8b8, 0.8, 11, { night: true });
    b.grove('bush', -6, 8, 3, 4, 0.6, 1);
    // shoulder and chest, slumped
    rk(17, -1.8, -1, 13, 9.6, 12, { k: 0.95 });
    rk(24, -2, 2, 16, 10, 14, { k: 0.9 });
    rk(33, -3, 8, 13, 9, 13, { k: 0.84 });
    rk(21, 7.4, 2, 7, 3, 7, { mat: 'moss', solid: false });
    b.box('stone', 14.5, 7.9, -2, 4.5, 0.6, 4.5, { walk: true, color: sc(1.1) });
    b.chest(15.8, -0.4, 3, { y: 8.5 });
    b.tree('dead', 24, 3, 1);

    // ================================================================ the face, half in the sand
    b.at(20, -18, -1.42, () => {
      // the whole face leans; features are placed in its own tilted frame
      const tilt = 0.3, ct = Math.cos(tilt), st = Math.sin(tilt);
      const F = (x: number, y: number): [number, number] => [x * ct - (y - 4) * st, 4 + x * st + (y - 4) * ct];
      const piece = (shape: 'sphere' | 'box' | 'pyramid' | 'taper', mat: 'stone' | 'darkstone' | 'gold' | 'whitestone' | 'glow', x: number, y: number, z: number, w: number, h: number, d: number, color: number, glow = false) => {
        const [px, py] = F(x, y + h / 2);
        return b.part(shape, mat, px, py - h / 2, z, w, h, d, { roll: tilt, color, solid: false, fixed: true, glow });
      };
      rk(0, -5, -4, 13.5, 15, 10, { yaw: 0.3, k: 0.72 });
      piece('sphere', 'stone', 0, -4, 0.6, 10.5, 15, 7.4, sc(1.08));
      for (const s of [-1, 1]) {
        piece('sphere', 'darkstone', s * 2.3, 3.7, 3.9, 3.8, 2.6, 1.4, 0x1c1a18);
        piece('box', 'stone', s * 2.4, 6.3, 4.3, 4.2, 1.1, 1.8, sc(1.3));
        piece('sphere', 'stone', s * 3.2, 1.7, 2.9, 2.6, 2.4, 2, sc(1.0));
      }
      // nose, mouth, chin
      const [nx0, ny0] = F(0, 6.2), [nx1, ny1] = F(0, 2.6);
      b.beam('stone', [nx0, ny0, 4.5], [nx1, ny1, 5.6], 1.1, { shape: 'taper', thick2: 1.2, color: sc(1.25) });
      piece('box', 'stone', 0, 2.0, 4.6, 2.6, 0.7, 1, sc(1.18));
      piece('box', 'stone', 0, 1.0, 4.4, 4.4, 0.55, 1, sc(1.22));
      piece('box', 'darkstone', 0, 0.55, 4.45, 4.6, 0.35, 1, 0x24201c);
      piece('box', 'stone', 0, -0.2, 4.1, 3.6, 0.7, 1, sc(1.1));
      // one eye open and still faintly lit, the other shut under a lid of stone
      piece('sphere', 'whitestone', -2.3, 4.2, 4.5, 2.4, 1.5, 0.9, 0xd8d4c0);
      const eye = piece('sphere', 'glow', -2.15, 4.4, 4.85, 1, 1.1, 0.6, 0x50e8d0, true);
      const [ex, ey] = F(-2.2, 5);
      b.light(ex, ey, 7, 0x60e0c8, 1.4, 16, { part: eye, flicker: 0.05 });
      piece('box', 'stone', 2.3, 4.8, 4.65, 2.8, 0.5, 0.8, sc(0.85));
      // circlet of the old kings, broken
      piece('box', 'gold', -0.5, 8.3, 1.6, 9.4, 0.8, 3, 0x9a7c30);
      for (let i = -3; i <= 2; i++) piece('pyramid', 'gold', i * 1.5 - 0.1, 9, 2.6, 1.1, i === 0 ? 1 : 2.6, 0.8, 0xb89438);
      // behind the ear: a crack you can squeeze into
      b.box('char', -6.6, 0, -2, 0.6, 2.4, 1.4, { color: 0x060504, ghost: true });
      b.chest(-8.4, -3, 4, { hidden: true });
      b.lore(-8.2, -0.6, 'Inside the ear', 'Charcoal lines repeat across the curved stone where someone sheltered for months: it names the observatory, it bids us look skyward, and it warns us before the rest wakes.');
      b.spot('lore', 3, 9.5, { title: 'Before the face', text: 'Step onto this flat sand and the glowing stone pupil holds your gaze alone, even when companions stand beside you.' });
    });

    // ================================================================ the legs and the rest, scattered into the desert
    for (const [x, z, h, r, l] of [[30, 27, 12, 2.6, 0.08], [39, 18, 7, 2.4, -0.14]] as const) {
      b.part('taper', 'stone', x, -1, z, r * 2.3, h, r * 2.3, { roll: l, color: sc(0.95), fixed: true });
      rk(x + l * h, h - 2.2, z, r * 2, 2.6, r * 2, { k: 1.05, solid: false });
      rk(x, -1.2, z + 1.5, r * 3.4, 2.6, r * 3, { k: 0.8 });
    }
    b.beam('stone', [12, 0.5, 30], [25, 1.4, 38], 3.6, { color: sc(0.9), solid: true });
    rk(9, -1, 29, 5, 3.4, 5);
    // his sword, driven into the land where it landed
    b.beam('metal', [-3, -3, -30], [1.5, 17, -33], 2.2, { thick2: 0.45, color: 0x6a7470, solid: true });
    b.beam('metal', [-0.6, 13.6, -34.4], [2.8, 14.4, -29.4], 0.7, { color: 0x8a7a48 });
    b.beam('darkstone', [1.5, 17, -33], [2.6, 21.6, -33.7], 0.8, { color: 0x3a3028 });
    b.sphere('gold', 2.75, 22, -33.8, 0.8, { solid: false });
    rk(-4.5, -1, -29, 4, 2.2, 3.4, { k: 0.75 });

    // ---------------- fragments, pilgrims, scavengers
    for (const [x, z, s] of [[6, 14, 2.4], [-10, -4, 1.4], [30, -6, 2.8], [38, 2, 1.8], [2, -22, 1.6], [14, 20, 2], [-16, 16, 1.2], [33, -27, 2.4], [10, -32, 1.4], [42, -14, 2]] as const) b.rock(x, z, s, 'stone', sc(0.9));
    b.tent(-14, 20, 2.3, 0x8a6a48); b.tent(-7, 25, 2.9, 0x6a5a4a); b.campfire(-10, 17);
    b.npc(-11, 15.5, { name: 'Pilgrim Ona', role: 'priest', lines: ['I walked clear from the salt coast to lay a single horn button inside the stone palm, and now my vow is kept.', 'Refrain from climbing the arm out of idle sport. If you must ascend to the shoulder, tread softly and leave no marks.', 'That glowing eye shifted eastward during the spring thaw, fixing straight toward the brass dome upon the desert mesa.'] });
    b.npc(-7, 19, { name: 'Chisel Dunn', role: 'miner', race: 'durn', shop: 'general', lines: ['Fine dense granite, yet my wedges won\'t split an inch of it. Snapped four steel points and strained my cousin\'s shoulder trying.', 'There\'s a hollow crevice tucked behind the giant\'s stone ear. Too narrow for my shoulders, though your frame should slip right in.'] });
    for (const [x, z] of [[-20, -16], [-16, -8]] as const) b.banner(x, z, 0xc8b890, 4.5, 0.6);
    b.lair(32, -16, 'scorpion', 3, { level: 7 });
    b.lair(34, 34, 'golem', 1, { level: 12 });
    b.chest(36, 36, 3);
    b.grove(['oak', 'birch', 'bush'], -30, -24, 10, 10, 0.8, 1.2); b.grove(['maple', 'bush'], -24, 30, 8, 7, 0.8, 1.1); b.grove(['dead', 'cactus'], 40, -30, 6, 6);
  },
});
