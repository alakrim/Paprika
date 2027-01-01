import { defineLocation } from '../location';

// Nine standing stones. Each leans toward the one before it. The count comes out differently going the other way.
export default defineLocation({
  id: 'wrong-stones',
  tagline: 'Inside the ring every blade of grass bends straight into the earth.',
  terrain(t) { t.flatten(0, 0, 18, 0, 8); t.paint(0, 0, 11, 'moss', 0.3); t.paint(0, 0, 3.4, 'bone', 0.4); t.hill(0, 0, 7, -0.8); },
  build(b) {
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * 6.283, x = Math.sin(a) * 12, z = Math.cos(a) * 12, h = 3.4 + ((i * 5) % 9) * 0.42;
      if (i === 4) { b.box('darkstone', x, h * 0.55 + 1.4, z, 1.5, h * 0.7, 0.8, { yaw: a, color: 0x3a3c48, solid: false, roll: 0.12 }); b.box('darkstone', x, -0.3, z, 1.7, 0.8, 1, { yaw: a }); b.light(x, 1.4, z, 0x9a78ff, 1, 8, { flicker: 0.05 }); for (let k = 0; k < 4; k++) b.part('rock', 'darkstone', x + Math.cos(k * 1.7) * 0.7, 0.8 + k * 0.45, z + Math.sin(k * 1.7) * 0.7, 0.3, 0.24, 0.3, { solid: false }); continue; }
      b.box('stone', x, -0.4, z, 1.6, h, 0.85, { yaw: a, pitch: -0.14 * Math.sin(i), roll: 0.13, color: i === 7 ? 0x8a6a62 : 0x62646c });
      b.box('rune', Math.sin(a) * 11.45, 1.4 + (i % 3) * 0.4, Math.cos(a) * 11.45, 0.5, 0.5, 0.06, { yaw: a, glow: i % 2 === 0, night: i % 2 === 1, color: i === 7 ? 0xff7a4a : 0x58c8b0, solid: false });
    }
    b.box('darkstone', 0, -1, 0, 2.6, 0.9, 1.5, { walk: true, yaw: 0.4 });
    b.lore(0, 1.8, 'The flat stone', 'Someone scratched a count into the slate: nine, nine, nine, ten, nine, followed by deep gouges warning travelers never to count the tenth stone.');
    b.chest(0, -0.2, 4, { y: -0.1, hidden: true });
    b.lore(8.8, 8.2, 'At the foot of the warm stone', 'The granite stays warm even in January sleet, and my ewes press against it to sleep, though every morning they wake facing south instead of north.');
    b.tree('dead', -18, -6, 1.5); b.tree('dead', 16, 12, 1.1); b.grove('bush', -16, 14, 5, 4, 0.5, 0.8);
    for (let i = 0; i < 22; i++) { const a = i * 2.4, r = 16 + (i % 4) * 2; b.rock(Math.sin(a) * r, Math.cos(a) * r, 0.35, 'bone'); }
    b.lair(19, -12, 'wisp', 2, { radius: 4 });
  },
});
