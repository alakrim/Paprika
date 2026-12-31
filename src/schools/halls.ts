// Halls for the schools that keep house in somebody else's town. Put up on whatever level ground the town has to spare,
// and put up again, the same, after every load. No work spots or beds: the members already have homes.
import { hypot2 } from '../core/math';
import type { Game } from '../game/game';
import type { Builder } from '../world/builder';
import type { Sid } from './defs';

/** flat, dry, empty, off the road, and near enough to walk to */
export function findGround(g: Game, x: number, z: number, r: number, taken: [number, number][] = []): [number, number] {
  const o = g.over, R = 9;
  const score = (X: number, Z: number) => {
    let lo = 1e9, hi = -1e9, road = 0;
    for (let dx = -R; dx <= R; dx += 4.5) for (let dz = -R; dz <= R; dz += 4.5) {
      const h = o.h(X + dx, Z + dz); lo = Math.min(lo, h); hi = Math.max(hi, h); if (o.waterAt(X + dx, Z + dz) > h - 0.2) return 1e9;
      if (o.navAt(X + dx, Z + dz) === 1) road += 1;
    }
    let parts = 0; o.forParts(X, Z, R + 2, (i) => { if (hypot2(o.parts.pos[i * 3] - X, o.parts.pos[i * 3 + 2] - Z) < R + 2) parts++; });
    for (const [tx, tz] of taken) if (hypot2(tx - X, tz - Z) < 30) return 1e9;
    return (hi - lo) * 8 + parts * 1.5 + road * 3;
  };
  let best: [number, number] = [x + r, z], bs = 1e9;
  for (let k = 0; k < 90; k++) {
    const a = k * 2.399, d = r * 0.6 + (k / 90) * (r * 0.6 + 40), X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d, s = score(X, Z) + d * 0.02;
    if (s < bs) { bs = s; best = [Math.round(X), Math.round(Z)]; if (s < 3) break; }
  }
  return best;
}
const DRAW: Partial<Record<Sid, (b: Builder) => void>> = {
  // a long low sleeping house with one bed the width of it, and the dead hearth outside
  cold(b) {
    for (let i = -5; i <= 5; i++) for (const s of [-1, 1]) if (!(s > 0 && Math.abs(i) < 1)) b.box('stone', i * 1.15, -0.4, s * 3 - 3, 1.17, 2.5 + (i & 1) * 0.12, 0.6, { color: i % 2 ? 0x8a929c : 0x9aa2ac });
    for (const s of [-1, 1]) b.box('stone', s * 6.3, -0.4, -3, 0.6, 2.5, 6.6, { color: 0x8a929c });
    b.part('gable', 'thatch', 0, 2.05, -3, 13.6, 2.4, 7.6, { color: 0x8a7a58, solid: false });
    b.box('snow', 0, 4.3, -3, 12.6, 0.14, 0.9, { solid: false });
    for (let i = -4; i <= 4; i++) { b.box('fur', i * 1.2, 0, -3.8, 1.05, 0.3, 2.4, { color: i % 2 ? 0x7a6a58 : 0x8a7a68, solid: false }); b.box('cloth', i * 1.2, 0.3, -3.6, 1.0, 0.1, 1.8, { color: [0x5a6a8a, 0x8a4a4a, 0x6a7a5a][(i + 4) % 3], solid: false }); }
    b.box('wood', 0, 2.1, 0, 2.2, 0.25, 0.3, { solid: false }); b.box('glow', 0, 1.7, -5.65, 1.2, 0.5, 0.1, { night: true, color: 0xffb060, ghost: true }); b.light(0, 1.8, -3, 0xffa860, 0.9, 10, { night: true });
    for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283; b.part('rock', 'darkstone', 7 + Math.cos(a) * 1.3, -0.1, 5 + Math.sin(a) * 1.3, 0.7, 0.5, 0.7, { yaw: a }); }
    for (let i = 0; i < 4; i++) b.box('wood', 7, 0.1 + i * 0.1, 5, 1.5, 0.18, 0.2, { yaw: i * 0.8, color: 0x2a221c, solid: false });
    b.bench(7, 8, 0); b.bench(4, 5, Math.PI / 2); b.cart(-8, 3, 0.4);
  },
  // rows of young trees with names on, a tool shed, and very old stools
  spent(b) {
    for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) { const x = -9 + i * 3.6, z = -9 + k * 3.6, y = b.g(x, z), h = 1.2 + ((i * 7 + k * 5) % 4) * 0.45;
      b.beam('bark', [x, y - 0.2, z], [x + 0.15, y + h, z], 0.18 + h * 0.05, { shape: 'cyl', solid: false }); b.part('rock', 'leaf', x + 0.15, y + h - 0.2, z, h * 0.75, h * 0.6, h * 0.75, { yaw: i + k, color: (i + k) % 5 === 0 ? 0xe8c8d0 : 0x6a9a44, solid: false });
      b.box('plank', x + 0.45, y + 0.2, z + 0.35, 0.34, 0.24, 0.05, { color: 0xd8c8a0, solid: false }); }
    for (const s of [-1, 1]) { b.box('wood', 6 + s * 2, -0.2, -6.5, 0.22, 2.5, 0.22); b.box('wood', 6 + s * 2, -0.2, -3.5, 0.22, 2.5, 0.22); }
    b.part('gable', 'thatch', 6, 2.2, -5, 5.2, 1.5, 4.2, { color: 0x9a8a4a, solid: false }); b.box('plank', 6, 0, -6.6, 4, 1.6, 0.14); b.table(6, -5); b.shelf(4.6, -6.3, 0);
    b.barrel(8.2, -6); b.sacks(8, -3.6);
    for (let i = 0; i < 3; i++) b.box('wood', -7 + i * 2.2, 0, 6.6, 0.5, 0.5, 0.5, { yaw: i, color: 0x6a4a30 });
    b.fence([[-12, -11], [-12, 5]], 0.9, 'rail'); b.fence([[-12, -11], [2, -11]], 0.9, 'rail'); b.lamp(3, 6, 0xc8f080, 2.4);
  },
  // a yard with two of everything
  yoke(b) {
    for (const s of [-1, 1]) { b.box('darkwood', s * 3.2, -0.4, -6, 0.6, 4.6, 0.6); b.box('darkwood', s * 5.4, -0.4, 4, 0.3, 1.9, 0.3); b.box('rope', s * 5.4, 0.7, 4, 0.55, 0.65, 0.55, { solid: false }); b.box('wood', s * 5.4, 1.25, 4, 1.3, 0.14, 0.14, { solid: false }); b.bench(s * 8, -1, Math.PI / 2); b.brazier(s * 6.5, -6, 0.7, 0xffc070); b.banner(s * 8.5, -6, 0xc8a040, 4); b.barrel(s * 8, 3.2); }
    b.box('wood', 0, 3.8, -6, 8.4, 0.7, 0.7, { color: 0x8a6a3a, solid: false }); for (const s of [-1, 1]) b.part('ring', 'wood', s * 1.7, 1.9, -6, 2.4, 2, 0.4, { color: 0x8a6a3a, solid: false });
    for (let i = 0; i < 22; i++) { const a = (i / 22) * 6.283; b.box('stone', Math.cos(a) * 4.6, -0.14, Math.sin(a) * 3.4, 1.1, 0.2, 0.5, { yaw: -a + Math.PI / 2, color: i % 11 ? 0x8a8478 : 0xc8a040, solid: false }); }
    for (const s of [-1, 1]) { b.box('wood', s * 0.3, 0, -8.6, 0.12, 1.8, 0.12, { roll: s * 0.12 }); b.box('metal', s * 0.42, 1.8, -8.6, 0.16, 0.5, 0.05, { solid: false }); }
  },
  // a counting stall with the rates painted up
  tar(b) {
    for (const x of [-4, 0, 4]) for (const z of [-5, -1.5]) b.box('wood', x, -0.3, z, 0.3, 3.2, 0.3);
    b.box('cloth', 0, 2.85, -3.25, 9, 0.12, 4.6, { pitch: 0.14, color: 0xd8c040, solid: false }); for (let i = -4; i <= 4; i += 2) b.box('cloth', i, 2.86, -3.25, 0.9, 0.14, 4.64, { pitch: 0.14, color: 0x3a3440, solid: false });
    b.box('plank', 0, 0, -1.6, 6, 1.05, 0.6); b.box('darkwood', 0, 0.4, -5.2, 5.4, 2.1, 0.2);
    for (let i = 0; i < 6; i++) b.box('gold', -0.8, 2.1 - i * 0.27, -5.07, 2.6 - (i % 3) * 0.5, 0.09, 0.04, { color: 0xe8d890, solid: false });
    for (let i = 0; i < 4; i++) b.box('metal', 1.2 + i * 0.36, 0.5, -5.05, 0.1, 1.5, 0.06, { roll: 0.06 * i, solid: false });
    for (let i = 0; i < 3; i++) b.part('cyl', 'gold', -2 + i * 0.35, 1.05, -1.6, 0.22, 0.1 + i * 0.08, 0.22, { solid: false });
    b.crate(4.8, -4, 0.9, 0); b.crate(5.6, -2.8, 0.7, 0.3); b.barrel(-5, -4); b.sacks(-5, -2); b.torch(-3, 4, 2.2); b.torch(3, 4, 2.2);
    for (const s of [-1, 1]) { b.box('darkwood', s * 4, -0.3, 2.5, 0.3, 1.8, 0.3); b.box('rope', s * 4, 0.6, 2.5, 0.5, 0.6, 0.5, { solid: false }); }
  },
};

export function raiseHall(g: Game, sid: Sid, loc: string, x: number, z: number) { const d = DRAW[sid]; if (d) g.soc.raise(loc, x, z, 'hall-' + sid, d, 16, true); }
