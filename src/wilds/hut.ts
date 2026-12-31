// A small house in a dozen pieces. The builder's own house is beautiful and costs a hundred and fifty; a wayside, and a town that grows, need many and cheap.
import type { Builder } from '../world/builder';
import type { MatName } from '../world/materials';

export interface HutOpts { x: number; z: number; yaw?: number; w?: number; d?: number; h?: number; wall?: MatName; color?: number; roof?: MatName; roofColor?: number; beds?: number; chimney?: boolean; lit?: boolean; /** no roof yet, or no longer */ bare?: boolean; /** nothing to step inside: for things that may be taken down again */ open?: boolean }
export function hut(b: Builder, o: HutOpts) {
  const w = o.w ?? 5, d = o.d ?? 4, h = o.h ?? 2.5, m = o.wall ?? 'wood', c = o.color ?? 0x6a4e34, t = 0.24, door = 1.3, side = (w - door) / 2;
  const walls = () => {
    b.box(m, 0, -0.3, -d / 2, w, h + 0.3, t, { color: c });
    for (const s of [-1, 1]) { b.box(m, s * (w - t) / 2, -0.3, 0, t, h + 0.3, d, { color: c }); b.box(m, s * (door / 2 + side / 2), -0.3, d / 2, side, h + 0.3, t, { color: c }); }
    b.box('darkwood', 0, h - 0.4, d / 2, door + 0.1, 0.4, t + 0.04, { solid: false });
    if (!o.bare) b.part('gable', o.roof ?? 'thatch', 0, h, 0, w + 0.7, d * 0.45, d + 0.8, { color: o.roofColor, solid: false });
    if (o.chimney) { b.box('stone', w / 2 - 0.7, h, -d / 4, 0.55, d * 0.55, 0.55); b.smoke(w / 2 - 0.7, h + d * 0.55, -d / 4); }
    if (o.lit !== false) b.box('glow', -(door / 2 + side / 2), 1.1, d / 2 + 0.14, 0.55, 0.5, 0.04, { night: true, color: 0xffa850, solid: false });
    if (o.beds) { b.spot('home', 0, -d / 4, { beds: o.beds }); b.box('cloth', -w / 2 + 0.8, 0.05, -d / 2 + 0.8, 1, 0.35, 1.2, { color: 0x8a6a4a, solid: false }); }
  };
  b.at(o.x, o.z, o.yaw ?? 0, () => { if (o.open) walls(); else b.building(w / 2, d / 2, true, walls); });
}
