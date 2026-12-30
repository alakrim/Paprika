// The hand-building toolkit. Location files use two objects:
//   TerrainKit (t) - sculpt & paint the ground, runs first
//   Builder    (b) - place geometry, props, lights and gameplay spots, runs second
// Coordinates are local metres: +x east, +z south, origin at the location centre.
import { Shell, seedAt, shell, tint, trimmings } from './facade';
import { clamp, lerp, Rng, sat, segDist, smooth, smoothPath, TAU, vnoise } from '../core/math';
import { GROUND, GroundName, MATS, MatName } from './materials';
import { F, NOWATER, Realm, SHAPE_ID, ShapeName, SpotKind, TREE_ID, TreeKind } from './realm';

export type Pt = readonly [number, number];
const rgb = (c: number) => [(c >> 16) & 255, (c >> 8) & 255, c & 255] as const;
export const mix = (a: number, b: number, t: number) => {
  const A = rgb(a), B = rgb(b);
  return (Math.round(lerp(A[0], B[0], t)) << 16) | (Math.round(lerp(A[1], B[1], t)) << 8) | Math.round(lerp(A[2], B[2], t));
};
export const shade = (c: number, k: number) => {
  const A = rgb(c);
  return (clamp(Math.round(A[0] * k), 0, 255) << 16) | (clamp(Math.round(A[1] * k), 0, 255) << 8) | clamp(Math.round(A[2] * k), 0, 255);
};

// ======================================================================= TERRAIN

export class TerrainKit {
  constructor(public r: Realm, public cx: number, public cz: number, public base: number, public rng: Rng) {}

  /** Terrain height at local x,z relative to the location's base height. */
  h(x: number, z: number) { return this.r.h(x + this.cx, z + this.cz) - this.base; }

  /** Low-level: visit every height sample within `rad` of (x,z). Return the new height (relative to base). */
  sculpt(x: number, z: number, rad: number, fn: (lx: number, lz: number, h: number, d: number) => number) {
    const r = this.r, wx = x + this.cx, wz = z + this.cz, hs = r.hs;
    const n = r.hn, i0 = Math.max(0, Math.floor((wx - rad + r.half) / hs)), i1 = Math.min(n - 1, Math.ceil((wx + rad + r.half) / hs));
    const j0 = Math.max(0, Math.floor((wz - rad + r.half) / hs)), j1 = Math.min(n - 1, Math.ceil((wz + rad + r.half) / hs));
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const px = i * hs - r.half - this.cx, pz = j * hs - r.half - this.cz;
        const d = Math.hypot(px - x, pz - z);
        if (d <= rad) r.height[j * n + i] = fn(px, pz, r.height[j * n + i] - this.base, d) + this.base;
      }
  }
  /** Low-level: visit every 1 m ground cell. Return a ground kind to paint, or null to leave it. */
  paintFn(x: number, z: number, rad: number, fn: (lx: number, lz: number, d: number) => GroundName | null | undefined) {
    const r = this.r, wx = x + this.cx, wz = z + this.cz, n = r.kn;
    for (let j = Math.max(0, Math.floor(wz - rad + r.half)); j <= Math.min(n - 1, Math.ceil(wz + rad + r.half)); j++)
      for (let i = Math.max(0, Math.floor(wx - rad + r.half)); i <= Math.min(n - 1, Math.ceil(wx + rad + r.half)); i++) {
        const px = i + 0.5 - r.half - this.cx, pz = j + 0.5 - r.half - this.cz;
        const d = Math.hypot(px - x, pz - z);
        if (d > rad) continue;
        const k = fn(px, pz, d);
        if (k) r.kind[j * n + i] = GROUND[k].id;
      }
  }

  /** Level a disc to height h (default: 0 = base), blending out over `fall` metres. */
  flatten(x: number, z: number, rad: number, h = 0, fall = 12) {
    this.sculpt(x, z, rad + fall, (_a, _b, old, d) => lerp(h, old, smooth(rad, rad + fall, d)));
  }
  /** Level a rotated rectangle (full width w along x, depth d along z). */
  flattenRect(x: number, z: number, w: number, d: number, yaw = 0, h = 0, fall = 8) {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    this.sculpt(x, z, Math.hypot(w, d) / 2 + fall, (px, pz, old) => {
      const lx = Math.abs((px - x) * c - (pz - z) * s) - w / 2, lz = Math.abs((px - x) * s + (pz - z) * c) - d / 2;
      const o = Math.hypot(Math.max(lx, 0), Math.max(lz, 0));
      return lerp(h, old, smooth(0, fall, o));
    });
  }
  /** Add a smooth hill (h>0) or hollow (h<0). */
  hill(x: number, z: number, rad: number, h: number, power = 1) {
    this.sculpt(x, z, rad, (_a, _b, old, d) => old + h * Math.pow(smooth(rad, 0, d), power));
  }
  /** Stepped mesa/plateau: flat top of radius `rad`, steep sides `edge` metres wide. */
  plateau(x: number, z: number, rad: number, h: number, edge = 3, rough = 0.15) {
    this.sculpt(x, z, rad * (1 + rough) + edge, (px, pz, old, d) => {
      const n = 1 + (vnoise(px * 0.12 + 31, pz * 0.12 + 7, 5) - 0.5) * 2 * rough;
      return lerp(Math.max(old, h), old, smooth(rad * n, rad * n + edge, d));
    });
  }
  /** Concentric terraces rising to the centre: each entry is [radius, height]. */
  terraces(x: number, z: number, steps: readonly (readonly [number, number])[], edge = 2.5) {
    const s = [...steps].sort((a, b) => b[0] - a[0]);
    for (const [r, h] of s) this.sculpt(x, z, r + edge, (_a, _b, old, d) => lerp(h, old, smooth(r, r + edge, d)));
  }
  /** Raise or sink along a polyline (ridge wall h>0, trench h<0). Absolute=true sets the height instead. */
  ridge(pts: readonly Pt[], width: number, h: number, absolute = false, fall = width) {
    const p = smoothPath(pts, 3);
    const [cx, cz, R] = bounds(p);
    this.sculpt(cx, cz, R + width + fall, (px, pz, old) => {
      const d = pathDist(p, px, pz);
      const k = 1 - smooth(width / 2, width / 2 + fall, d);
      return absolute ? lerp(old, h, k) : old + h * k;
    });
  }
  /** Water body. `level` is relative to base; the bed is dug `depth` below it. Shore wobbles. */
  lake(x: number, z: number, rad: number, depth = 2.5, level = -0.4, wobble = 0.18) {
    const r = this.r;
    this.sculpt(x, z, rad * 1.6 + 6, (px, pz, old, d) => {
      const a = Math.atan2(pz - z, px - x);
      const n = 1 + (vnoise(Math.cos(a) * 1.7 + 9, Math.sin(a) * 1.7 + 4, 3) - 0.5) * 2 * wobble;
      const R = rad * n;
      if (d < R) return Math.min(old, level - depth * smooth(0, 1, 1 - d / R) - 0.15);
      return lerp(Math.max(level + 0.35, Math.min(old, level + 0.6)), old, smooth(R, R * 1.3 + 4, d));
    });
    this.setWater(x, z, rad * 1.45 + 4, level);
  }
  /** Set the water level (relative to base) in a disc without digging. Use null to remove water. */
  setWater(x: number, z: number, rad: number, level: number | null) {
    const r = this.r, n = r.hn;
    this.sculpt(x, z, rad, (px, pz, old) => {
      const i = Math.round((px + this.cx + r.half) / r.hs), j = Math.round((pz + this.cz + r.half) / r.hs);
      r.water[j * n + i] = level === null ? NOWATER : level + this.base;
      return old;
    });
  }
  /** Carve a channel and fill it with water at `level`. */
  river(pts: readonly Pt[], width: number, depth = 1.8, level = -0.5) {
    const p = smoothPath(pts, 3), r = this.r, n = r.hn;
    const [cx, cz, R] = bounds(p);
    this.sculpt(cx, cz, R + width * 2 + 8, (px, pz, old) => {
      const d = pathDist(p, px, pz);
      if (d < width / 2 + 5) {
        const i = Math.round((px + this.cx + r.half) / r.hs), j = Math.round((pz + this.cz + r.half) / r.hs);
        r.water[j * n + i] = level + this.base;
      }
      if (d < width / 2) return Math.min(old, level - depth * smooth(0, 0.8, 1 - d / (width / 2)) - 0.1);
      return lerp(Math.max(level + 0.3, Math.min(old, level + 0.8)), old, smooth(width / 2, width / 2 + 6, d));
    });
  }
  /** Paint a disc. `ragged` 0..1 breaks up the edge. */
  paint(x: number, z: number, rad: number, kind: GroundName, ragged = 0.35) {
    this.paintFn(x, z, rad, (px, pz, d) => (d < rad * (1 - ragged * vnoise(px * 0.35 + 11, pz * 0.35 + 5, 9)) ? kind : null));
  }
  paintRect(x: number, z: number, w: number, d: number, kind: GroundName, yaw = 0) {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    this.paintFn(x, z, Math.hypot(w, d) / 2, (px, pz) =>
      Math.abs((px - x) * c - (pz - z) * s) <= w / 2 && Math.abs((px - x) * s + (pz - z) * c) <= d / 2 ? kind : null);
  }
  /** Street or trail. Also gently smooths the ground along it. */
  road(pts: readonly Pt[], width = 4, kind: GroundName = 'cobble', smoothGround = true) {
    const p = smoothPath(pts, 3);
    const [cx, cz, R] = bounds(p);
    if (smoothGround) {
      const hs = p.map((q) => this.h(q[0], q[1]));
      for (let k = 0; k < 6; k++) for (let i = 1; i < hs.length - 1; i++) hs[i] = (hs[i - 1] + hs[i] * 2 + hs[i + 1]) / 4;
      this.sculpt(cx, cz, R + width + 4, (px, pz, old) => {
        let bd = 1e9, bh = 0;
        for (let i = 0; i < p.length - 1; i++) {
          const [d, t] = segDist(px, pz, p[i][0], p[i][1], p[i + 1][0], p[i + 1][1]);
          if (d < bd) { bd = d; bh = lerp(hs[i], hs[i + 1], t); }
        }
        const w = this.r.waterAt(px + this.cx, pz + this.cz) - this.base;
        if (old < w) return old;
        return lerp(bh, old, smooth(width / 2, width / 2 + 4, bd));
      });
    }
    this.paintFn(cx, cz, R + width, (px, pz) => (pathDist(p, px, pz) < (width / 2) * (0.82 + 0.36 * vnoise(px * 0.5, pz * 0.5, 2)) ? kind : null));
  }

  // --- caves & interiors: the realm starts as solid rock (height = wall height), you carve rooms out of it
  /** Carve a round chamber with floor height `floor`. Ragged natural walls. */
  carve(x: number, z: number, rad: number, floor = 0, kind: GroundName = 'cavefloor', ragged = 0.22) {
    const edge = 1.6;
    const R = (px: number, pz: number) => {
      const a = Math.atan2(pz - z, px - x);
      return rad * (1 + (vnoise(Math.cos(a) * 2.3 + x * 0.1 + 20, Math.sin(a) * 2.3 + z * 0.1 + 20, 4) - 0.5) * 2 * ragged);
    };
    this.sculpt(x, z, rad * (1 + ragged) + edge + 1, (px, pz, old, d) => {
      const rr = R(px, pz);
      const f = floor + (vnoise(px * 0.3, pz * 0.3, 8) - 0.5) * 0.25;
      return Math.min(old, lerp(f, old, smooth(rr, rr + edge, d)));
    });
    this.paintFn(x, z, rad * (1 + ragged), (px, pz, d) => (d < R(px, pz) + 0.6 ? kind : null));
  }
  /** Carve a rectangular room (worked stone). */
  carveRect(x: number, z: number, w: number, d: number, floor = 0, kind: GroundName = 'flagstone', yaw = 0) {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const q = (px: number, pz: number) => Math.max(Math.abs((px - x) * c - (pz - z) * s) - w / 2, Math.abs((px - x) * s + (pz - z) * c) - d / 2);
    this.sculpt(x, z, Math.hypot(w, d) / 2 + 2, (px, pz, old) => Math.min(old, q(px, pz) <= 0.2 ? floor : old));
    this.paintFn(x, z, Math.hypot(w, d) / 2 + 1, (px, pz) => (q(px, pz) < 0.4 ? kind : null));
  }
  /** Carve a winding tunnel. floorA..floorB lets it slope. */
  tunnel(pts: readonly Pt[], width = 4, floorA = 0, floorB = floorA, kind: GroundName = 'cavefloor') {
    const p = smoothPath(pts, 3);
    const [cx, cz, R] = bounds(p);
    this.sculpt(cx, cz, R + width + 3, (px, pz, old) => {
      let bd = 1e9, bt = 0;
      for (let i = 0; i < p.length - 1; i++) {
        const [d, t] = segDist(px, pz, p[i][0], p[i][1], p[i + 1][0], p[i + 1][1]);
        if (d < bd) { bd = d; bt = (i + t) / (p.length - 1); }
      }
      const w = (width / 2) * (0.8 + 0.4 * vnoise(px * 0.25, pz * 0.25, 6));
      return Math.min(old, lerp(lerp(floorA, floorB, bt), old, smooth(w, w + 1.6, bd)));
    });
    this.paintFn(cx, cz, R + width, (px, pz) => (pathDist(p, px, pz) < width / 2 + 0.6 ? kind : null));
  }
}

function bounds(p: readonly Pt[]): [number, number, number] {
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (const [x, z] of p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  return [(x0 + x1) / 2, (z0 + z1) / 2, Math.hypot(x1 - x0, z1 - z0) / 2];
}
export function pathDist(p: readonly Pt[], x: number, z: number) {
  let b = 1e9;
  for (let i = 0; i < p.length - 1; i++) { const d = segDist(x, z, p[i][0], p[i][1], p[i + 1][0], p[i + 1][1])[0]; if (d < b) b = d; }
  return b;
}

// ======================================================================= BUILDER

export interface PartOpts {
  color?: number;
  yaw?: number;
  /** tilt around local x / z, radians */
  pitch?: number;
  roll?: number;
  solid?: boolean; // default true for anything taller than 0.3 m
  walk?: boolean; // top can be stood on
  night?: boolean; // glows after dusk
  glow?: boolean; // always glows
  fixed?: boolean; // indestructible
  ghost?: boolean; // casts no shadow, no collision
  spin?: boolean;
}

export interface HouseOpts {
  x: number; z: number; yaw?: number;
  w?: number; d?: number; // footprint, metres (w = along local x; the door is on the +z side)
  floors?: number;
  wall?: MatName; wallColor?: number;
  frame?: MatName | null; frameColor?: number; // timber framing
  roof?: 'gable' | 'hip' | 'flat' | 'dome' | 'cone' | 'none';
  roofMat?: MatName; roofColor?: number; roofH?: number;
  base?: MatName | null; // stone plinth
  chimney?: boolean;
  /** what it is: decides furniture + sim spots */
  use?: 'home' | 'smith' | 'tavern' | 'shop' | 'temple' | 'barracks' | 'store' | 'workshop' | 'hall' | 'library' | 'empty' | 'alchemist' | 'stable' | 'mill';
  beds?: number;
  windows?: boolean; lit?: number; // window glow colour
  sign?: number;
  h?: number; // storey height
}

interface Frame { x: number; y: number; z: number; yaw: number; c: number; s: number }

export class Builder {
  private st: Frame[] = [];
  private f: Frame;
  private bld = 0;
  rng: Rng;
  constructor(public r: Realm, public loc: string, cx: number, cz: number, public base: number, seed: string) {
    this.f = { x: cx, y: base, z: cz, yaw: 0, c: 1, s: 0 };
    this.rng = new Rng(seed);
  }

  // ------------------------------------------------------------ frames
  private wx(x: number, z: number) { return this.f.x + x * this.f.c + z * this.f.s; }
  private wz(x: number, z: number) { return this.f.z - x * this.f.s + z * this.f.c; }
  /** Ground height at local x,z, relative to the current frame's origin. */
  g(x: number, z: number) { return this.r.h(this.wx(x, z), this.wz(x, z)) - this.f.y; }

  /** Work in a rotated local space whose y=0 is the ground at (x,z) (or `y` if given). yaw: radians, 0 faces +z (south), PI/2 faces +x (east). */
  at(x: number, z: number, yaw: number, fn: () => void, y?: number) {
    const X = this.wx(x, z), Z = this.wz(x, z);
    const Y = y === undefined ? this.r.h(X, Z) : this.f.y + y;
    const ny = this.f.yaw + yaw;
    this.st.push(this.f);
    this.f = { x: X, y: Y, z: Z, yaw: ny, c: Math.cos(ny), s: Math.sin(ny) };
    try { fn(); } finally { this.f = this.st.pop()!; }
  }
  /** Repeat n times around a circle; fn gets the angle and runs in a frame facing outward. */
  ring(x: number, z: number, rad: number, n: number, fn: (i: number, a: number) => void, start = 0, sweep = TAU) {
    for (let i = 0; i < n; i++) {
      const a = start + (sweep * i) / (sweep >= TAU - 1e-6 ? n : Math.max(1, n - 1));
      this.at(x + Math.sin(a) * rad, z + Math.cos(a) * rad, a, () => fn(i, a));
    }
  }
  /** Group everything built in fn as one building (roofs are cut away together when the player is inside). */
  building(hw: number, hd: number, enter: boolean, fn: () => void): number {
    const prev = this.bld;
    const id = this.r.nextBld++;
    this.bld = id;
    this.r.buildings.push({ id, loc: this.loc, x: this.f.x, z: this.f.z, hw, hd, yaw: this.f.yaw, y: this.f.y, enter });
    try { fn(); } finally { this.bld = prev; }
    return id;
  }

  // ------------------------------------------------------------ primitives
  /** Place a primitive. (x,y,z) = centre of its BASE in the current frame; sx,sy,sz = full size. */
  part(shape: ShapeName, mat: MatName, x: number, y: number, z: number, sx: number, sy: number, sz: number, o: PartOpts = {}): number {
    const yaw = this.f.yaw + (o.yaw ?? 0);
    // quaternion yaw * pitch * roll
    const cy = Math.cos(yaw / 2), sy2 = Math.sin(yaw / 2);
    const cp = Math.cos((o.pitch ?? 0) / 2), sp = Math.sin((o.pitch ?? 0) / 2);
    const cr = Math.cos((o.roll ?? 0) / 2), sr = Math.sin((o.roll ?? 0) / 2);
    const qx = cy * sp * cr + sy2 * cp * sr, qy = sy2 * cp * cr - cy * sp * sr;
    const qz = cy * cp * sr - sy2 * sp * cr, qw = cy * cp * cr + sy2 * sp * sr;
    let fl = 0;
    const solid = o.ghost ? false : o.solid ?? (sy > 0.3 && shape !== 'cloth');
    if (solid) fl |= F.SOLID;
    if (o.walk) fl |= F.WALK;
    if (o.night) fl |= F.NIGHT;
    if (o.glow) fl |= F.GLOW;
    if (o.fixed) fl |= F.FIXED;
    if (o.ghost) fl |= F.GHOST;
    if (o.spin) fl |= F.SPIN;
    const c = o.color ?? MATS[mat].color;
    return this.r.parts.add(SHAPE_ID[shape], this.wx(x, z), this.f.y + y, this.wz(x, z), sx, sy, sz, qx, qy, qz, qw, yaw, c, MATS[mat].id, this.bld, fl);
  }
  box(mat: MatName, x: number, y: number, z: number, sx: number, sy: number, sz: number, o?: PartOpts) { return this.part('box', mat, x, y, z, sx, sy, sz, o); }
  cyl(mat: MatName, x: number, y: number, z: number, rad: number, h: number, o?: PartOpts) { return this.part('cyl', mat, x, y, z, rad * 2, h, rad * 2, o); }
  cone(mat: MatName, x: number, y: number, z: number, rad: number, h: number, o?: PartOpts) { return this.part('cone', mat, x, y, z, rad * 2, h, rad * 2, o); }
  sphere(mat: MatName, x: number, y: number, z: number, rad: number, o?: PartOpts) { return this.part('sphere', mat, x, y - rad, z, rad * 2, rad * 2, rad * 2, o); }
  dome(mat: MatName, x: number, y: number, z: number, rad: number, h: number, o?: PartOpts) { return this.part('dome', mat, x, y, z, rad * 2, h, rad * 2, o); }
  /** Beam between two points in the current frame (great for ropes, limbs, buttresses, fallen columns). */
  beam(mat: MatName, a: readonly [number, number, number], b: readonly [number, number, number], thick = 0.3, o: PartOpts & { shape?: ShapeName; thick2?: number } = {}) {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
    const len = Math.hypot(dx, dy, dz);
    // local +y maps onto the direction: yaw toward dx,dz then pitch down from vertical
    const yaw = Math.atan2(dx, dz), pitch = Math.atan2(Math.hypot(dx, dz), dy);
    return this.part(o.shape ?? 'box', mat, a[0], a[1], a[2], thick, len, o.thick2 ?? thick, { solid: false, ...o, yaw, pitch });
  }
  /** Hanging cloth: banner, flag, awning, sail. Waves in the wind. Hangs from y+sy down to y. */
  cloth(x: number, y: number, z: number, w: number, h: number, color: number, o: PartOpts & { mat?: MatName } = {}) {
    return this.part('cloth', o.mat ?? 'cloth', x, y, z, w, h, 0.06, { color, solid: false, ...o });
  }

  // ------------------------------------------------------------ lights
  light(x: number, y: number, z: number, color = 0xffa850, power = 1, radius = 10, o: { night?: boolean; flicker?: number; part?: number } = {}) {
    const [r, g, b] = rgb(color);
    this.r.lights.push({ x: this.wx(x, z), y: this.f.y + y, z: this.wz(x, z), r: r / 255, g: g / 255, b: b / 255, power, radius, flicker: o.flicker ?? 0.2, night: o.night ?? false, bld: this.bld, part: o.part ?? -1 });
  }

  /** chimney smoke rises from here while someone is home */
  smoke(x: number, y: number, z: number) { this.r.smokes.push({ x: this.wx(x, z), y: this.f.y + y, z: this.wz(x, z), bld: this.bld, part: this.r.parts.n - 1 }); }

  // ------------------------------------------------------------ gameplay spots
  spot(kind: SpotKind, x: number, z: number, data: Record<string, any> = {}, y = 0, yaw = 0) {
    const X = this.wx(x, z), Z = this.wz(x, z);
    this.r.spots.push({ id: this.r.spots.length, kind, x: X, y: this.f.y + y, z: Z, yaw: this.f.yaw + yaw, loc: this.loc, bld: this.bld, data });
  }
  /** Named, hand-written character. lines: things they say. role: job/shop type. */
  npc(x: number, z: number, d: { name: string; role?: string; race?: string; lines?: string[]; color?: number; weapon?: string; faction?: string; shop?: string; quest?: string; hostile?: boolean; level?: number }) { this.spot('npc', x, z, d); }
  /** Something to read: a plaque, a journal page, graffiti. */
  lore(x: number, z: number, title: string, text: string) { this.spot('lore', x, z, { title, text }); }
  /** Treasure chest. tier 1..5. hidden=true shows no marker. */
  chest(x: number, z: number, tier = 1, o: { yaw?: number; item?: string; hidden?: boolean; y?: number } = {}) {
    const y = o.y ?? this.g(x, z);
    const yaw = o.yaw ?? 0;
    this.box('wood', x, y, z, 1.0, 0.5, 0.65, { yaw, color: 0x6a4024 });
    this.part('cyl', tier > 3 ? 'gold' : 'metal', x, y + 0.45, z, 0.62, 0.98, 0.66, { yaw: yaw + Math.PI / 2, pitch: Math.PI / 2, solid: false, color: tier > 3 ? 0xd8a838 : 0x7a5a38, ghost: true });
    this.spot('chest', x, z, { tier, item: o.item, hidden: o.hidden }, y, yaw);
  }
  /** Creature den. kind: wolf boar deer spider bat skeleton wraith golem bandit slaver crab scorpion wisp drake ogre troll cultist rat */
  lair(x: number, z: number, creature: string, count = 3, o: { level?: number; radius?: number; respawn?: boolean } = {}) { this.spot('lair', x, z, { creature, count, ...o }); }
  /** Unique boss. body: any creature name; scale enlarges it. */
  boss(x: number, z: number, d: { name: string; body: string; level: number; scale?: number; color?: number; drops?: string; intro?: string }) { this.spot('boss', x, z, d); }
  /** Portal between maps. `to` = location id or cave id, arrives at that map's spot('arrive', …, {from}). */
  door(x: number, z: number, to: string, label: string, yaw = 0) { this.spot('door', x, z, { to, label }, 0, yaw); }
  /** Where the player appears when coming from `from`. */
  arrive(x: number, z: number, from: string, yaw = 0) { this.spot('arrive', x, z, { from }, 0, yaw); }
  /** Ember shrine: rest, respawn, fast travel. */
  shrine(x: number, z: number, name: string) {
    this.at(x, z, 0, () => {
      this.cyl('darkstone', 0, -0.2, 0, 1.5, 0.45, { walk: true });
      this.part('taper', 'darkstone', 0, 0.25, 0, 0.8, 1.2, 0.8, {});
      const p = this.part('crystal', 'ember', 0, 1.5, 0, 0.5, 1.1, 0.5, { glow: true, color: 0xff5a28, solid: false });
      this.light(0, 2, 0, 0xff6a30, 1.1, 12, { part: p });
      this.spot('shrine', 0, 1.9, { name });
    });
  }

  // ------------------------------------------------------------ vegetation
  tree(kind: TreeKind, x: number, z: number, s = 1) {
    this.r.addTree(TREE_ID[kind], this.wx(x, z), this.f.y + this.g(x, z), this.wz(x, z), s, this.rng.range(0, TAU));
  }
  /** Scatter trees in a disc. */
  grove(kind: TreeKind | TreeKind[], x: number, z: number, rad: number, n: number, s0 = 0.8, s1 = 1.3) {
    for (let i = 0; i < n; i++) {
      const a = this.rng.range(0, TAU), d = rad * Math.sqrt(this.rng.next());
      this.tree(Array.isArray(kind) ? this.rng.pick(kind) : kind, x + Math.cos(a) * d, z + Math.sin(a) * d, this.rng.range(s0, s1));
    }
  }

  // ------------------------------------------------------------ prefabs: props
  rock(x: number, z: number, s = 1, mat: MatName = 'stone', color?: number) {
    this.part('rock', mat, x, this.g(x, z) - s * 0.25, z, s * this.rng.range(1.2, 1.7), s * this.rng.range(0.8, 1.2), s * this.rng.range(1.1, 1.6), { yaw: this.rng.range(0, 6), color: color ?? shade(MATS[mat].color, this.rng.range(0.8, 1.15)), solid: s > 0.5 });
  }
  rocks(x: number, z: number, rad: number, n: number, s0 = 0.4, s1 = 1.4, mat: MatName = 'stone') {
    for (let i = 0; i < n; i++) { const a = this.rng.range(0, TAU), d = rad * Math.sqrt(this.rng.next()); this.rock(x + Math.cos(a) * d, z + Math.sin(a) * d, this.rng.range(s0, s1), mat); }
  }
  crate(x: number, z: number, s = 0.8, y?: number) { this.box('plank', x, y ?? this.g(x, z), z, s, s, s, { yaw: this.rng.range(-0.3, 0.3), color: shade(0x7d5a38, this.rng.range(0.8, 1.1)) }); }
  barrel(x: number, z: number, y?: number) { const Y = y ?? this.g(x, z); this.cyl('wood', x, Y, z, 0.36, 0.95); this.cyl('rust', x, Y + 0.3, z, 0.38, 0.08, { ghost: true }); this.cyl('rust', x, Y + 0.62, z, 0.38, 0.08, { ghost: true }); }
  sacks(x: number, z: number) { for (let i = 0; i < 3; i++) this.sphere('cloth', x + this.rng.range(-0.5, 0.5), this.g(x, z) + 0.28 + (i === 2 ? 0.35 : 0), z + this.rng.range(-0.4, 0.4), 0.36, { color: 0x9a845c, solid: i === 0 }); }
  lamp(x: number, z: number, color = 0xffa850, h = 3) {
    const y = this.g(x, z);
    const p = this.box('metal', x, y, z, 0.14, h, 0.14, { color: 0x3a3a40 });
    this.box('glow', x, y + h, z, 0.36, 0.45, 0.36, { night: true, color, solid: false });
    this.part('pyramid', 'metal', x, y + h + 0.45, z, 0.55, 0.3, 0.55, { color: 0x3a3a40, solid: false });
    this.light(x, y + h + 0.1, z, color, 0.9, 11, { night: true, part: p });
  }
  torch(x: number, z: number, h = 1.7, y?: number, color = 0xff8a3a) {
    const Y = y ?? this.g(x, z);
    const p = this.box('wood', x, Y, z, 0.1, h, 0.1, { solid: false });
    this.part('cone', 'glow', x, Y + h, z, 0.26, 0.45, 0.26, { glow: true, color, solid: false });
    this.light(x, Y + h + 0.3, z, color, 0.9, 9, { part: p, flicker: 0.5 });
  }
  brazier(x: number, z: number, s = 1, color = 0xff7a30) {
    const y = this.g(x, z);
    const p = this.part('taper', 'metal', x, y, z, 0.7 * s, 0.9 * s, 0.7 * s, { color: 0x3a3436 });
    this.part('cone', 'metal', x, y + 0.75 * s, z, 1.1 * s, 0.4 * s, 1.1 * s, { color: 0x3a3436, roll: Math.PI, solid: false });
    this.cone('glow', x, y + 1.0 * s, z, 0.36 * s, 0.8 * s, { glow: true, color, solid: false });
    this.light(x, y + 1.7 * s, z, color, 1.3 * s, 13 * s, { part: p, flicker: 0.5 });
  }
  campfire(x: number, z: number) {
    const y = this.g(x, z);
    this.ring(x, z, 0.7, 7, () => this.part('rock', 'stone', 0, -0.05, 0, 0.4, 0.3, 0.4, { solid: false }));
    this.beam('wood', [x - 0.4, y, z - 0.3], [x + 0.3, y + 0.35, z + 0.2], 0.14); this.beam('wood', [x + 0.4, y, z - 0.2], [x - 0.3, y + 0.35, z + 0.2], 0.14);
    this.cone('glow', x, y + 0.1, z, 0.3, 0.8, { glow: true, color: 0xff7a30, solid: false });
    this.light(x, y + 0.9, z, 0xff8038, 1.3, 13, { flicker: 0.6 });
    this.spot('sit', x, z + 1.6, { fire: true });
  }
  well(x: number, z: number) {
    this.at(x, z, 0, () => {
      this.part('tube', 'stone', 0, -0.1, 0, 2, 0.95, 2);
      this.cyl('water', 0, 0.3, 0, 0.85, 0.1, { ghost: true });
      for (const s of [-1, 1]) this.box('wood', s * 0.95, 0, 0, 0.16, 2.3, 0.16);
      this.part('gable', 'thatch', 0, 2.3, 0, 2.4, 0.7, 1.6, { solid: false });
      this.spot('well', 0, 1.6);
    });
  }
  fountain(x: number, z: number, s = 1, mat: MatName = 'marble') {
    this.at(x, z, 0, () => {
      this.part('tube', mat, 0, -0.1, 0, 6 * s, 0.75, 6 * s);
      this.cyl('water', 0, 0.15, 0, 2.75 * s, 0.32, { ghost: true, color: 0x2a4a5c });
      this.part('taper', mat, 0, 0.2, 0, 1 * s, 1.8 * s, 1 * s);
      this.part('cone', mat, 0, 1.7 * s, 0, 2.4 * s, 0.6 * s, 2.4 * s, { roll: Math.PI, solid: false });
      this.cone('water', 0, 2.2 * s, 0, 0.35 * s, 1.1 * s, { ghost: true, color: 0x8ab8d0 });
      this.spot('well', 0, 3.6 * s);
    });
  }
  statue(x: number, z: number, h = 4, mat: MatName = 'stone', yaw = 0, pose: 'sword' | 'robed' | 'orb' | 'broken' = 'robed') {
    this.at(x, z, yaw, () => {
      const k = h / 4;
      this.box(mat, 0, -0.2, 0, 1.8 * k, 1.0 * k, 1.8 * k);
      this.part('taper', mat, 0, 0.8 * k, 0, 1.15 * k, 1.9 * k, 0.9 * k);
      if (pose === 'broken') return;
      this.part('taper', mat, 0, 2.5 * k, 0, 0.95 * k, 0.9 * k, 0.6 * k, { solid: false });
      this.sphere(mat, 0, 3.75 * k, 0, 0.32 * k, { solid: false });
      if (pose === 'sword') { this.box('metal', 0, 0.85 * k, 0.62 * k, 0.16 * k, 2 * k, 0.07 * k, { solid: false }); this.box(mat, 0, 2.7 * k, 0.6 * k, 0.8 * k, 0.12 * k, 0.12 * k, { solid: false }); }
      if (pose === 'orb') { this.beam(mat, [0.4 * k, 3.1 * k, 0], [0.7 * k, 3.9 * k, 0.5 * k], 0.2 * k); this.sphere('rune', 0.75 * k, 4.2 * k, 0.55 * k, 0.28 * k, { glow: true, solid: false }); }
      if (pose === 'robed') for (const s of [-1, 1]) this.beam(mat, [s * 0.42 * k, 3.2 * k, 0], [s * 0.12 * k, 2.5 * k, 0.5 * k], 0.2 * k);
    });
  }
  banner(x: number, z: number, color: number, h = 5, yaw = 0) {
    this.at(x, z, yaw, () => { this.box('wood', 0, 0, 0, 0.14, h, 0.14); this.box('wood', 0, h - 0.2, 0.1, 1.2, 0.1, 0.1, { solid: false }); this.cloth(0, h - 2.8, 0.14, 1.05, 2.6, color); });
  }
  bench(x: number, z: number, yaw = 0) { this.at(x, z, yaw, () => { this.box('plank', 0, 0.38, 0, 1.8, 0.1, 0.45, { solid: false }); for (const s of [-1, 1]) this.box('wood', s * 0.7, 0, 0, 0.12, 0.4, 0.4, { solid: true }); this.spot('sit', 0, 0.2); }); }
  table(x: number, z: number, yaw = 0, y = 0) { this.at(x, z, yaw, () => { this.box('plank', 0, y + 0.72, 0, 1.7, 0.09, 0.9, { solid: false }); this.box('wood', 0, y, 0, 1.2, 0.74, 0.25); }); }
  bed(x: number, z: number, yaw = 0, y = 0) { this.at(x, z, yaw, () => { this.box('wood', 0, y, 0, 1.0, 0.4, 2.0); this.box('cloth', 0, y + 0.4, 0.2, 0.9, 0.14, 1.5, { solid: false, color: this.rng.pick([0x7a3a30, 0x3a4a6a, 0x5a5a3a, 0x6a5a48]) }); this.box('cloth', 0, y + 0.4, -0.75, 0.7, 0.18, 0.4, { solid: false, color: 0xb8ac94 }); }); }
  shelf(x: number, z: number, yaw = 0, books = false) { this.at(x, z, yaw, () => { this.box('wood', 0, 0, 0, 1.6, 2.0, 0.4, { color: 0x4a3220 }); for (let i = 0; i < 3; i++) this.box(books ? 'paper' : 'cloth', 0, 0.3 + i * 0.6, 0.12, 1.4, 0.36, 0.3, { solid: false, color: books ? this.rng.pick([0x7a3a2a, 0x3a5a4a, 0x8a7040]) : this.rng.pick([0x8a6a4a, 0x5a6a5a]) }); }); }
  stall(x: number, z: number, yaw = 0, color = 0x8a2f2a, goods: 'food' | 'cloth' | 'metal' | 'potion' = 'food') {
    this.at(x, z, yaw, () => {
      const q = seedAt(this.f.x, this.f.z), pc = 0x5a4230; for (const a of [-1, 1]) for (const c of [-1, 1]) this.box('wood', a * 1.4, -0.1, c * 0.9, 0.11, c > 0 ? 2.2 : 2.7, 0.11, { solid: false, color: tint(pc, q.range(0.8, 1.2)), roll: q.range(-0.03, 0.03) });
      this.box('plank', 0, 0, 0.5, 2.8, 0.85, 0.8); this.box('plank', 0, 0.84, 0.5, 3.0, 0.07, 1.0, { ghost: true, color: 0x7a5c40 }); this.beam('wood', [-1.5, 2.55, -0.9], [1.5, 2.6, -0.9], 0.1, { color: pc }); this.beam('wood', [-1.5, 2.08, 0.9], [1.5, 2.05, 0.9], 0.1, { color: pc });
      // striped canvas, sagging between its poles, with a cut fringe
      const n = 7, w = 3.3 / n; for (let i = 0; i < n; i++) { const x = -1.65 + (i + 0.5) * w, dip = 0.10 * Math.sin((Math.PI * (i + 0.5)) / n), c = i % 2 ? color : tint(0xb8a888, q.range(0.9, 1)); this.part('box', 'cloth', x, 2.33 - dip, 0, w + 0.01, 0.05, 2.35, { pitch: 0.235, color: c, solid: false }); this.cloth(x, 1.76 - dip, 1.16, w, 0.32 + (i % 2 ? 0.05 : 0), c, { ghost: true }); }
      if (q.chance(0.6)) { this.crate(1.9, 0.2, q.range(0.45, 0.65), 0); this.sphere('cloth', 1.95, 0.32, 0.95, 0.32, { ghost: true, color: 0x9a845c }); } if (q.chance(0.5)) for (let i = 0; i < 4; i++) this.beam('rope', [-1 + i * 0.6, 2.45, -0.6], [-1 + i * 0.6, 1.95, -0.6], 0.03, { ghost: true }), this.part('sphere', 'leather', -1 + i * 0.6, 1.7, -0.6, 0.16, 0.3, 0.16, { ghost: true, color: q.pick([0x8a5a3a, 0xa87a4a, 0x7a3a2c]) });
      for (let i = 0; i < 5; i++) {
        const gx = -1.1 + i * 0.55;
        if (goods === 'food') this.sphere('leaf', gx, 0.98, 0.5, 0.17, { solid: false, color: this.rng.pick([0xb8442a, 0xc8903a, 0x6a8a3a, 0x9a5a7a]) });
        if (goods === 'cloth') this.box('cloth', gx, 0.85, 0.5, 0.45, 0.2, 0.5, { solid: false, color: this.rng.pick([0x7a3a5a, 0x3a5a7a, 0xb08a3a, 0x8a3a2a]) });
        if (goods === 'metal') this.box('steel', gx, 0.85, 0.5, 0.1, 0.07, 0.7, { solid: false, yaw: this.rng.range(-0.4, 0.4) });
        if (goods === 'potion') this.part('taper', 'glass', gx, 0.85, 0.5, 0.18, 0.32, 0.18, { solid: false, night: true, color: this.rng.pick([0x58c8b0, 0xb858c8, 0xc85848, 0x78b848]) });
      }
      this.spot('market', 0, -0.5, { goods }); // vendor stands behind
      this.spot('work', 0, -0.5, { job: 'merchant' });
    });
  }
  tent(x: number, z: number, yaw = 0, color = 0x7a5a3c, s = 1, enter = true) {
    this.at(x, z, yaw, () => this.building(1.7 * s, 1.9 * s, enter, () => {
      for (const k of [-1, 1]) this.part('box', 'cloth', k * 0.98 * s, -0.05, 0, 0.08, 2.7 * s, 4 * s, { roll: k * 0.72, color: shade(color, k > 0 ? 1 : 0.85), solid: false });
      this.box('cloth', 0, 0, -1.9 * s, 2.2 * s, 1.1 * s, 0.08, { color: shade(color, 0.7) });
      this.beam('wood', [0, 0, 1.95 * s], [0, 2.2 * s, 1.95 * s], 0.1); this.beam('wood', [0, 0, -1.95 * s], [0, 2.2 * s, -1.95 * s], 0.1);
      this.box('fur', -0.5 * s, 0.02, -0.4, 0.8, 0.12, 1.7, { solid: false });
      this.spot('home', 0.5 * s, 0, { beds: 1 });
    }));
  }
  /** Big nomad yurt / pavilion. */
  yurt(x: number, z: number, rad = 3, color = 0x8a6a48, yaw = 0) {
    this.at(x, z, yaw, () => this.building(rad * 0.85, rad * 0.85, true, () => {
      for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; if (i === 0) continue; this.box('cloth', Math.sin(a) * rad, 0, Math.cos(a) * rad, rad * 0.55, 2.1, 0.15, { yaw: a, color: shade(color, i % 2 ? 1 : 0.85) }); }
      this.cone('leather', 0, 2.05, 0, rad * 1.18, rad * 0.62, { color: shade(color, 0.75), solid: false });
      this.box('fur', -rad * 0.4, 0.02, -rad * 0.3, 1.2, 0.12, 1.8, { solid: false }); this.box('fur', rad * 0.4, 0.02, -rad * 0.3, 1.2, 0.12, 1.8, { solid: false });
      this.light(0, 1.4, 0, 0xff9040, 0.8, 7);
      this.spot('home', 0, 0, { beds: 2 });
    }));
  }
  cart(x: number, z: number, yaw = 0, load: 'hay' | 'crates' | 'empty' | 'cage' = 'crates') {
    this.at(x, z, yaw, () => {
      this.box('plank', 0, 0.7, 0, 1.5, 0.12, 2.6, { solid: false }); this.box('wood', 0, 0.2, 0, 1.2, 0.5, 2.2);
      for (const s of [-1, 1]) { this.box('plank', s * 0.75, 0.8, 0, 0.08, 0.45, 2.6, { solid: false }); this.part('cyl', 'wood', s * 0.9, 0.55, -0.5, 1.1, 0.12, 1.1, { roll: Math.PI / 2, solid: false }); }
      this.beam('wood', [-0.4, 0.75, 1.3], [-0.4, 0.5, 2.8], 0.1); this.beam('wood', [0.4, 0.75, 1.3], [0.4, 0.5, 2.8], 0.1);
      if (load === 'hay') this.part('dome', 'thatch', 0, 0.8, 0, 1.5, 1.1, 2.4, { solid: false, color: 0xb8963c });
      if (load === 'crates') { this.crate(-0.3, -0.6, 0.7, 0.82); this.crate(0.35, 0.3, 0.6, 0.82); this.barrel(-0.3, 0.8, 0.82); }
      if (load === 'cage') this.cage(0, 0, 1.4, 1.9, 0.82);
    });
  }
  cage(x: number, z: number, w = 2, h = 2.2, y = 0) {
    for (let i = 0; i <= 4; i++) for (const s of [-1, 1]) { this.box('rust', x - w / 2 + (w * i) / 4, y, z + (s * w) / 2, 0.08, h, 0.08, { solid: i % 2 === 0 }); this.box('rust', x + (s * w) / 2, y, z - w / 2 + (w * i) / 4, 0.08, h, 0.08, { solid: i % 2 === 0 }); }
    this.box('rust', x, y + h, z, w + 0.1, 0.1, w + 0.1, { solid: false });
    this.spot('pen', x, z, { cap: 1 });
  }
  /** Fence / palisade / hedge along points. */
  fence(pts: readonly Pt[], h = 1.1, style: 'rail' | 'palisade' | 'hedge' | 'iron' = 'rail') {
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = Math.hypot(bx - ax, bz - az), yaw = Math.atan2(bx - ax, bz - az);
      const seg = style === 'palisade' ? 1.6 : 2.4, n = Math.max(1, Math.round(L / seg));
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n, x = lerp(ax, bx, t), z = lerp(az, bz, t), y = this.g(x, z), l = L / n;
        if (style === 'palisade') { this.box('wood', x, y - 0.4, z, 0.3, h + 0.4, l * 0.98, { yaw, color: shade(0x5a3d28, this.rng.range(0.8, 1.1)) }); for (const o of [-0.25, 0.25]) this.part('pyramid', 'wood', x + Math.sin(yaw) * o * l, y + h, z + Math.cos(yaw) * o * l, 0.36, 0.5, 0.5, { yaw, solid: false }); }
        else if (style === 'hedge') this.box('leaf', x, y - 0.2, z, 0.9, h + 0.2, l * 1.05, { yaw });
        else {
          const m: MatName = style === 'iron' ? 'rust' : 'wood';
          this.box(m, x, y + h * 0.75, z, 0.08, 0.1, l, { yaw, solid: false }); this.box(m, x, y + h * 0.35, z, 0.08, 0.1, l, { yaw, solid: false });
          this.box(m, x - (Math.sin(yaw) * l) / 2, y - 0.2, z - (Math.cos(yaw) * l) / 2, 0.14, h + 0.25, 0.14, { yaw });
          this.part('box', m, x, y, z, 0.05, h * 0.4, l, { yaw, ghost: false, solid: true, color: 0x000000, night: false, });
          this.r.parts.scl[(this.r.parts.n - 1) * 3 + 1] = 0.31; // low curb keeps walkers out without drawing much
        }
      }
    }
  }
  crops(x: number, z: number, w: number, d: number, yaw = 0, kind: 'cabbage' | 'vines' | 'pumpkin' = 'cabbage') {
    this.at(x, z, yaw, () => {
      for (let i = -w / 2 + 1; i < w / 2; i += kind === 'vines' ? 2.2 : 1.6)
        for (let j = -d / 2 + 0.8; j < d / 2; j += kind === 'vines' ? 2.4 : 1.5) {
          const y = this.g(i, j);
          if (kind === 'cabbage') this.sphere('leaf', i, y + 0.15, j, 0.3, { solid: false, color: this.rng.pick([0x5a7a3a, 0x6a8a48]) });
          if (kind === 'pumpkin') this.sphere('mushroom', i, y + 0.2, j, 0.34, { solid: false, color: 0xc06a28 });
          if (kind === 'vines') { this.box('wood', i, y, j, 0.1, 1.5, 0.1, { solid: false }); this.box('leaf', i, y + 0.7, j, 0.6, 0.7, 2, { solid: false }); }
        }
      this.spot('work', 0, 0, { job: 'farmer' });
    });
  }
  grave(x: number, z: number, yaw = 0) { const y = this.g(x, z); if (this.rng.chance(0.3)) { this.box('stone', x, y - 0.1, z, 0.16, 1.2, 0.16, { yaw, roll: this.rng.range(-0.15, 0.15), solid: false }); this.box('stone', x, y + 0.65, z, 0.7, 0.16, 0.16, { yaw, solid: false }); } else this.part('box', 'stone', x, y - 0.1, z, 0.75, this.rng.range(0.7, 1.1), 0.2, { yaw, pitch: this.rng.range(-0.15, 0.15) }); }
  crystal(x: number, z: number, h = 2, color = 0x66b8d8, lit = true) {
    const y = this.g(x, z);
    const p = this.part('crystal', 'crystal', x, y - h * 0.15, z, h * 0.32, h, h * 0.32, { color, glow: true, roll: this.rng.range(-0.3, 0.3), pitch: this.rng.range(-0.3, 0.3), solid: h > 1.2 });
    for (let i = 0; i < 3; i++) this.part('crystal', 'crystal', x + this.rng.range(-0.3, 0.3) * h, y - 0.1, z + this.rng.range(-0.3, 0.3) * h, h * 0.16, h * this.rng.range(0.3, 0.6), h * 0.16, { color: shade(color, 0.8), glow: true, roll: this.rng.range(-0.6, 0.6), pitch: this.rng.range(-0.6, 0.6), solid: false });
    if (lit) this.light(x, y + h * 0.6, z, color, 0.7, 4 + h * 2.5, { part: p, flicker: 0.05 });
  }
  shroom(x: number, z: number, h = 1.5, color = 0x58c8b0, glow = true) {
    const y = this.g(x, z);
    const p = this.part('taper', 'bone', x, y - 0.1, z, h * 0.25, h * 0.8, h * 0.25, { solid: h > 1.6 });
    this.dome('mushroom', x, y + h * 0.62, z, h * 0.5, h * 0.42, { color, glow, solid: false });
    if (glow && h > 1) this.light(x, y + h * 0.6, z, color, 0.5, 3 + h * 2.2, { part: p, flicker: 0.05 });
  }

  // ------------------------------------------------------------ prefabs: architecture
  /** Straight walkable stairs/ramp climbing `rise` over `run` metres toward local -z (north) at yaw 0. */
  stairs(x: number, z: number, yaw: number, width: number, run: number, rise: number, mat: MatName = 'stone', y?: number, color?: number) {
    this.at(x, z, yaw, () => {
      this.part('ramp', mat, 0, 0, 0, width, rise, run, { yaw: Math.PI, walk: true, solid: true, color });
      const n = Math.min(24, Math.max(2, Math.round(rise / 0.3)));
      for (let i = 0; i < n; i++) this.box(mat, 0, (rise * i) / n + rise / n * 0.55, run / 2 - (run * (i + 0.5)) / n, width, rise / n * 0.5, run / n * 0.6, { ghost: true, color: color !== undefined ? shade(color, 1.12) : undefined });
    }, y);
  }
  pillar(x: number, z: number, h = 5, rad = 0.45, mat: MatName = 'marble', y?: number, broken = false) {
    const Y = y ?? this.g(x, z);
    this.box(mat, x, Y - 0.2, z, rad * 2.8, 0.5, rad * 2.8);
    this.cyl(mat, x, Y + 0.3, z, rad, broken ? h * this.rng.range(0.3, 0.7) : h - 0.7);
    if (!broken) this.box(mat, x, Y + h - 0.4, z, rad * 2.6, 0.4, rad * 2.6, { solid: false });
  }
  /** Round or square tower. top: cone roof, crenellated, dome, or spire. */
  tower(x: number, z: number, o: { r?: number; h?: number; mat?: MatName; color?: number; top?: 'cone' | 'crenel' | 'dome' | 'spire' | 'none'; roofMat?: MatName; roofColor?: number; square?: boolean; yaw?: number; windows?: boolean; lit?: number; flag?: number } = {}) {
    const R = o.r ?? 3, h = o.h ?? 12, mat = o.mat ?? 'stone', col = o.color ?? MATS[mat].color;
    this.at(x, z, o.yaw ?? 0, () => {
      const sh: ShapeName = o.square ? 'box' : 'cyl';
      const q = seedAt(this.f.x, this.f.z), rim = (n: number, rr: number, fn: (x: number, z: number, a: number) => void) => { for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * TAU, k = o.square ? 1 / Math.max(Math.abs(Math.sin(a)), Math.abs(Math.cos(a))) : 1; fn(Math.sin(a) * rr * k, Math.cos(a) * rr * k, o.square ? Math.round(a / (Math.PI / 2)) * (Math.PI / 2) : a); } };
      this.part(sh, mat, 0, -2, 0, R * 2.3, 2.7, R * 2.3, { color: shade(col, 0.85) }); this.part(sh, mat, 0, 0.6, 0, R * 2.14, 0.7, R * 2.14, { color: shade(col, 0.92), solid: false });
      this.part(sh, mat, 0, 0.6, 0, R * 2, h - 0.6, R * 2, { color: col }); if (h > 9) this.part(sh, mat, 0, h * 0.52, 0, R * 2.08, 0.28, R * 2.08, { color: shade(col, 1.12), solid: false });
      rim(Math.round(R * 5), R * 1.06, (x, z, a) => this.box(mat, x, h - 1.75, z, 0.34, 0.8, R * 0.24, { yaw: a, color: shade(col, 0.9), ghost: true })); // corbels
      this.part(sh, mat, 0, h - 1, 0, R * 2.34, 0.8, R * 2.34, { color: shade(col, 1.1), solid: false });
      if (o.square) for (const a of [-1, 1]) for (const c of [-1, 1]) { this.part('taper', mat, a * R * 0.98, -1, c * R * 0.98, 1.15, h * 0.55 + 1, 1.15, { solid: false, color: shade(col, 0.95) }); for (let y = 0.8; y < h - 2; y += 1.15) this.box(mat, a * (R - 0.2), y, c * (R - 0.2), y % 2.3 < 1.15 ? 0.95 : 0.62, 0.52, y % 2.3 < 1.15 ? 0.62 : 0.95, { ghost: true, color: shade(col, q.range(0.95, 1.2)) }); }
      for (let i = 0; i < R * 5; i++) { const a = q.range(0, TAU), rr = q.range(0.5, 1.1), k = o.square ? 1 / Math.max(Math.abs(Math.sin(a)), Math.abs(Math.cos(a))) : 1, x = Math.sin(a) * R * 1.15 * k, z = Math.cos(a) * R * 1.15 * k; this.part('rock', mat, x, this.g(x, z) - rr * 0.35, z, rr * 1.2, rr, rr, { yaw: a * 7, ghost: true, color: shade(col, q.range(0.7, 1)) }); }
      const rm = o.roofMat ?? 'slate', rc = o.roofColor ?? MATS[rm].color, top = o.top ?? 'cone';
      if (top === 'cone') this.part(o.square ? 'pyramid' : 'cone', rm, 0, h - 0.2, 0, R * 2.5, R * 2.1, R * 2.5, { color: rc, solid: false });
      if (top === 'spire') this.part(o.square ? 'pyramid' : 'cone', rm, 0, h - 0.2, 0, R * 2.4, R * 4.6, R * 2.4, { color: rc, solid: false });
      if (top === 'dome') this.dome(rm, 0, h - 0.2, 0, R * 1.12, R * 1.2, { color: rc, solid: false });
      if (top === 'crenel') { const n = o.square ? 12 : 10; for (let i = 0; i < n; i++) { const a = (i / n) * TAU; const k = o.square ? 1 / Math.max(Math.abs(Math.sin(a)), Math.abs(Math.cos(a))) : 1; this.box(mat, Math.sin(a) * R * k * 1.02, h - 0.2, Math.cos(a) * R * k * 1.02, 0.8, 0.9, 0.8, { yaw: o.square ? 0 : a, color: col, solid: false }); } }
      if (o.windows !== false) for (let f = 3; f < h - 2; f += 3.6) for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + (o.square ? 0 : f); this.box('glow', Math.sin(a) * R, f, Math.cos(a) * R, 0.55, 1.1, 0.16, { yaw: a, night: true, color: o.lit ?? 0xffb45a, ghost: true }); this.box(mat, Math.sin(a) * (R + 0.05), f - 0.2, Math.cos(a) * (R + 0.05), 1.0, 0.2, 0.3, { yaw: a, color: shade(col, 1.15), ghost: true }); this.box(mat, Math.sin(a) * (R + 0.04), f + 1.1, Math.cos(a) * (R + 0.04), 1.05, 0.26, 0.26, { yaw: a, color: shade(col, 1.15), ghost: true }); }
      if (o.flag !== undefined) { const t = h + (top === 'spire' ? R * 4.4 : top === 'cone' ? R * 2 : R); this.box('wood', 0, t - 0.4, 0, 0.1, 3, 0.1, { solid: false }); this.cloth(0.85, t + 1.2, 0, 1.6, 1, o.flag); }
    });
  }
  /** City wall along points, following the ground. Leave a gap and add gate() for entrances. */
  wall(pts: readonly Pt[], o: { h?: number; t?: number; mat?: MatName; color?: number; crenel?: boolean; walk?: boolean; ruin?: number } = {}) {
    const h = o.h ?? 6, t = o.t ?? 1.6, mat = o.mat ?? 'stone', col = o.color ?? MATS[mat].color;
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = Math.hypot(bx - ax, bz - az), yaw = Math.atan2(bx - ax, bz - az), n = Math.max(1, Math.round(L / 4));
      for (let k = 0; k < n; k++) {
        const u = (k + 0.5) / n, x = lerp(ax, bx, u), z = lerp(az, bz, u), l = L / n;
        const y = Math.min(this.g(x, z), this.g(lerp(ax, bx, k / n), lerp(az, bz, k / n)), this.g(lerp(ax, bx, (k + 1) / n), lerp(az, bz, (k + 1) / n)));
        let hh = h;
        if (o.ruin) { if (this.rng.chance(o.ruin * 0.35)) { this.rocks(x, z, 2, 3, 0.4, 1, mat); continue; } hh = h * (1 - o.ruin * this.rng.range(0, 0.8)); }
        this.box(mat, x, y - 1.2, z, t, hh + 1.2, l + 0.05, { yaw, color: shade(col, this.rng.range(0.94, 1.06)), walk: true });
        { const q = seedAt(this.wx(x, z), this.wz(x, z)), S = Math.sin(yaw), C = Math.cos(yaw); this.box(mat, x, y - 1.2, z, t * 1.26, 2.1 + q.range(0, 0.4), l + 0.05, { yaw, color: shade(col, 0.88), solid: false }); if (!o.ruin) { if (h > 3.5) this.box(mat, x, y + hh - 0.42, z, t + 0.34, 0.26, l + 0.05, { yaw, color: shade(col, 1.14), solid: false }); if (h > 4.5) for (const s of [-1, 1]) if ((k + (s > 0 ? 1 : 0)) % 2 === 0) this.part('taper', mat, x + C * s * t * 0.62, y - 1, z - S * s * t * 0.62, 0.95, h * 0.72 + 1, 1.25, { yaw, solid: false, color: shade(col, 0.95) }); }
          for (let i = 0; i < 3; i++) { const s = q.chance(0.5) ? 1 : -1, e = q.range(-0.5, 0.5) * l, r = q.range(0.4, 0.95), X = x + S * e + C * s * t * 0.68, Z = z + C * e - S * s * t * 0.68; this.part('rock', mat, X, this.g(X, Z) - r * 0.35, Z, r * 1.2, r, r, { yaw: e * 9, ghost: true, color: shade(col, q.range(0.7, 1)) }); } }
        if (o.crenel !== false && !o.ruin) for (const q of [-0.25, 0.25]) this.box(mat, x + Math.sin(yaw) * q * l + Math.cos(yaw) * t * 0.36, y + hh, z + Math.cos(yaw) * q * l - Math.sin(yaw) * t * 0.36, t * 0.3, 0.8, l * 0.28, { yaw, color: col, solid: false });
      }
    }
  }
  /** Gatehouse: arch between two towers, opening faces +z. Registers a gate spot. */
  gate(x: number, z: number, yaw: number, o: { w?: number; h?: number; mat?: MatName; color?: number; roofMat?: MatName; roofColor?: number; banner?: number; top?: 'cone' | 'crenel' | 'dome' | 'spire' } = {}) {
    const w = o.w ?? 5, h = o.h ?? 8, mat = o.mat ?? 'stone';
    this.at(x, z, yaw, () => {
      this.part('arch', mat, 0, -0.3, 0, w * 1.75, h * 0.85, 2.6, { color: o.color });
      this.box(mat, 0, h * 0.85 - 0.3, 0, w * 1.75, 0.9, 3, { color: o.color, solid: false });
      for (const s of [-1, 1]) this.tower(s * (w * 0.875 + 1.6), 0, { r: 2, h: h * 1.25, mat, color: o.color, top: o.top ?? 'crenel', roofMat: o.roofMat, roofColor: o.roofColor });
      for (const s of [-1, 1]) this.torch(s * (w * 0.7), 1.9, 2.2);
      if (o.banner !== undefined) for (const s of [-1, 1]) this.cloth(s * (w * 0.875 + 1.6), h * 0.45, 2.12, 1.4, 3.4, o.banner);
      this.spot('gate', 0, 4); this.spot('guard', -w * 0.55, 3); this.spot('guard', w * 0.55, 3);
    });
  }
  /** Walkable bridge from a to b (local coords). Deck height interpolates the two banks, with a hump. */
  bridge(a: Pt, b: Pt, o: { w?: number; mat?: MatName; hump?: number; rail?: boolean; color?: number; lamps?: boolean } = {}) {
    const w = o.w ?? 4, mat = o.mat ?? 'stone', L = Math.hypot(b[0] - a[0], b[1] - a[1]), yaw = Math.atan2(b[0] - a[0], b[1] - a[1]);
    const n = Math.max(2, Math.ceil(L / 2)), ya = this.g(a[0], a[1]), yb = this.g(b[0], b[1]), hump = o.hump ?? Math.min(2.4, L * 0.06);
    const top = (t: number) => lerp(ya, yb, t) + Math.sin(t * Math.PI) * hump + 0.05;
    const lift = -Math.min(ya, yb);
    void lift;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, x = lerp(a[0], b[0], t), z = lerp(a[1], b[1], t);
      this.box(mat, x, top(t) - 0.5, z, w, 0.5, L / n + 0.15, { yaw, walk: true, solid: false, color: o.color });
      if (o.rail !== false) for (const s of [-1, 1]) this.box(mat, x + Math.cos(yaw) * s * (w / 2 - 0.1), top(t), z - Math.sin(yaw) * s * (w / 2 - 0.1), 0.25, 0.8, L / n + 0.1, { yaw, color: o.color !== undefined ? shade(o.color, 1.1) : undefined });
      if (mat !== 'plank' && mat !== 'wood' && i % 4 === 2) this.box(mat, x, top(t) - 6, z, w * 0.9, 5.6, 1.3, { yaw, solid: false, color: o.color });
      if ((mat === 'plank' || mat === 'wood') && i % 3 === 1) for (const s of [-1, 1]) this.box('wood', x + Math.cos(yaw) * s * w * 0.42, top(t) - 5, z - Math.sin(yaw) * s * w * 0.42, 0.3, 4.8, 0.3, { solid: false });
      if (o.lamps && i % 5 === 2) for (const s of [-1, 1]) { const lx = x + Math.cos(yaw) * s * (w / 2 - 0.1), lz = z - Math.sin(yaw) * s * (w / 2 - 0.1); this.box('metal', lx, top(t) + 0.7, lz, 0.1, 1.5, 0.1, { solid: false }); this.box('glow', lx, top(t) + 2.2, lz, 0.3, 0.4, 0.3, { night: true, solid: false }); if (s > 0) this.light(x, top(t) + 2.4, z, 0xffa850, 0.8, 9, { night: true }); }
    }
  }
  /** Raised walkable platform or pier with posts. y = deck height above the frame. */
  deck(x: number, z: number, w: number, d: number, y: number, o: { yaw?: number; mat?: MatName; posts?: number; color?: number; rail?: boolean } = {}) {
    this.at(x, z, o.yaw ?? 0, () => {
      const mat = o.mat ?? 'plank';
      this.box(mat, 0, y - 0.25, 0, w, 0.25, d, { walk: true, solid: false, color: o.color });
      const P = o.posts ?? 6;
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) this.box('wood', sx * (w / 2 - 0.2), y - P, sz * (d / 2 - 0.2), 0.3, P - 0.2, 0.3, { solid: false });
      for (let i = 4; i < Math.max(w, d) - 3; i += 4) for (const s of [-1, 1]) { if (d > w) this.box('wood', s * (w / 2 - 0.2), y - P, -d / 2 + i, 0.28, P - 0.2, 0.28, { solid: false }); else this.box('wood', -w / 2 + i, y - P, s * (d / 2 - 0.2), 0.28, P - 0.2, 0.28, { solid: false }); }
      if (o.rail) { for (const s of [-1, 1]) { this.box('wood', s * (w / 2), y, 0, 0.1, 0.9, d, { solid: true }); } }
    }, 0);
  }
  boat(x: number, z: number, yaw = 0, s = 1, sail?: number, level = -0.4) {
    this.at(x, z, yaw, () => {
      this.part('box', 'plank', 0, -0.35 * s, 0, 1.7 * s, 0.35 * s, 4.4 * s, { walk: true, solid: false, color: 0x5a4028 });
      for (const k of [-1, 1]) { this.box('wood', k * 0.95 * s, -0.4 * s, 0, 0.16 * s, 0.95 * s, 4.4 * s, { solid: false, color: 0x4a3220 }); this.part('box', 'wood', k * 0.5 * s, -0.4 * s, 2.75 * s, 0.16 * s, 1.0 * s, 1.55 * s, { yaw: -k * 0.62, solid: false, color: 0x4a3220 }); }
      this.box('wood', 0, -0.4 * s, -2.2 * s, 1.9 * s, 1.1 * s, 0.16 * s, { solid: false, color: 0x4a3220 });
      if (sail !== undefined) { this.box('wood', 0, 0, 0.3 * s, 0.18 * s, 5.4 * s, 0.18 * s, { solid: false }); this.box('wood', 0, 4.6 * s, 0.4 * s, 3 * s, 0.12 * s, 0.12 * s, { solid: false }); this.cloth(0, 1.6 * s, 0.45 * s, 2.8 * s, 3 * s, sail); }
    }, level);
  }
  /** Big sailing ship: walkable deck, masts, cabin. */
  ship(x: number, z: number, yaw = 0, sail = 0xb8ac94, level = -0.4, s = 1) {
    this.at(x, z, yaw, () => {
      const W = 5.4 * s, L = 19 * s;
      this.box('darkwood', 0, -2, 0, W, 3.4, L, { walk: true, color: 0x4a3220 });
      for (const k of [-1, 1]) { this.box('wood', k * (W / 2 + 0.1), -1.6, 0, 0.3, 4, L, { color: 0x5a3c26 }); this.part('box', 'darkwood', k * W * 0.26, -2, L / 2 + W * 0.36, 0.5, 4.2, W * 1.05, { yaw: -k * 0.68, color: 0x4a3220 }); }
      this.box('darkwood', 0, 1.4, -L / 2 + 2.6 * s, W * 0.95, 2.2, 5 * s, { walk: true }); this.box('glow', 0, 2.2, -L / 2 + 0.08, W * 0.6, 0.7, 0.1, { night: true, ghost: true });
      this.beam('wood', [0, 2, L / 2 + W * 0.5], [0, 4.5, L / 2 + W * 1.4], 0.3);
      for (const m of [-0.18, 0.24]) { this.cyl('wood', 0, 1, L * m, 0.28 * s, 13 * s); this.box('wood', 0, 11 * s, L * m, 6.6 * s, 0.2, 0.2, { solid: false }); this.cloth(0, 4 * s, L * m + 0.25, 6 * s, 7 * s, sail); }
      this.stairs(W * 0.3, -L / 2 + 5.9 * s, 0, 1.2, 1.8, 2.2, 'plank', 1.4);
      this.light(0, 4.5, -L / 2 + 3, 0xffa850, 0.9, 10, { night: true });
    }, level);
  }
  windmill(x: number, z: number, yaw = 0, s = 1, color = 0xb8a888) {
    this.at(x, z, yaw, () => {
      this.part('taper', 'plaster', 0, -0.3, 0, 6 * s, 9 * s, 6 * s, { color });
      this.part('cone', 'thatch', 0, 8.6 * s, 0, 5.2 * s, 3 * s, 5.2 * s, { solid: false });
      this.box('wood', 0, 0, 2.9 * s, 1.4, 2.3, 0.2, { ghost: true, color: 0x3a281a });
      for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU; this.part('box', 'wood', 0, 8.4 * s, 3.2 * s, 0.22, 6 * s, 0.14, { roll: a, spin: true, solid: false }); this.part('box', 'cloth', 0, 8.4 * s, 3.25 * s, 1.5 * s, 5.8 * s, 0.05, { roll: a + 0.13, spin: true, solid: false, color: 0xb8ac94 }); }
      this.spot('work', 0, 4.5 * s, { job: 'miller' });
    });
  }
  waterwheel(x: number, z: number, yaw = 0, rad = 2.5, y = 0) {
    this.at(x, z, yaw, () => { for (let i = 0; i < 10; i++) this.part('box', 'wood', 0, y, 0, 0.9, rad, 0.16, { yaw: Math.PI / 2, roll: (i / 10) * TAU, spin: true, solid: false }); this.part('ring', 'wood', 0, y - rad, 0, rad * 2, rad * 2, 0.4, { yaw: Math.PI / 2, solid: false }); });
  }
  /** Falling water sheet from height h. */
  waterfall(x: number, z: number, yaw: number, w: number, h: number, y = 0) {
    this.at(x, z, yaw, () => { this.part('cloth', 'water', 0, y, 0, w, h, 0.3, { color: 0x9ac8dc, solid: false, ghost: true, glow: false }); this.part('cloth', 'water', 0, y, 0.3, w * 0.7, h * 0.95, 0.3, { color: 0xc8e0ea, solid: false, ghost: true }); });
  }

  /** Complete enterable house with door, windows, furniture, roof and sim spots. Door on +z side. */
  house(o: HouseOpts): number {
    const w = o.w ?? 7, d = o.d ?? 6, floors = o.floors ?? 1, H = o.h ?? 2.9;
    const wall = o.wall ?? 'plaster', wc = shade(o.wallColor ?? MATS[wall].color, this.rng.range(0.92, 1.08));
    const roofMat = o.roofMat ?? 'thatch', rc = shade(o.roofColor ?? MATS[roofMat].color, this.rng.range(0.9, 1.1));
    const use = o.use ?? 'home';
    let id = 0;
    this.at(o.x, o.z, o.yaw ?? 0, () => {
      id = this.building(w / 2, d / 2, true, () => {
        // level plinth, sunk so slopes never show a gap
        let lo = 0, hi = 0;
        for (const a of [-1, 1]) for (const b of [-1, 1]) { const g = this.g((a * w) / 2, (b * d) / 2); lo = Math.min(lo, g); hi = Math.max(hi, g); }
        const fy = Math.max(0.12, Math.min(hi + 0.08, 0.9));
        const bm = o.base === null ? wall : o.base ?? 'stone';
        this.box(bm, 0, lo - 0.6, 0, w + 0.5, fy - lo + 0.6, d + 0.5, { walk: true, solid: true });
        if (fy > 0.45) this.stairs(0, d / 2 + 0.25 + fy * 0.8, 0, 1.8, fy * 1.6, fy, bm, 0);
        this.box('plank', 0, fy, 0, w - 0.3, 0.04, d - 0.3, { solid: false, ghost: true, color: 0x5c4028 });
        const door = 1.5, top = fy + H * floors, q = seedAt(this.f.x, this.f.z);
        const sh: Shell = { w, d, fy, H, floors, top, wall, wc, bm, door, o, lit: o.lit ?? 0xffb45a };
        const jet = shell(this, sh, q), W = w + jet * 2, D = d + jet * 2;
        // roof
        const rh = o.roofH ?? Math.min(w, d) * 0.62, rf = o.roof ?? 'gable';
        const alongX = w >= d;
        if (rf === 'gable') this.part('gable', roofMat, 0, top - 0.06, 0, (alongX ? W : D) + 1.1, rh, (alongX ? D : W) + 1.2, { yaw: alongX ? 0 : Math.PI / 2, color: rc, solid: false });
        if (rf === 'hip') this.part('hip', roofMat, 0, top - 0.06, 0, (alongX ? W : D) + 1.1, rh, (alongX ? D : W) + 1.1, { yaw: alongX ? 0 : Math.PI / 2, color: rc, solid: false });
        if (rf === 'flat') { this.box(roofMat, 0, top, 0, w + 0.3, 0.3, d + 0.3, { color: rc, solid: false, walk: true }); for (const s of [-1, 1]) { this.box(wall, (s * w) / 2, top + 0.3, 0, 0.3, 0.6, d + 0.3, { color: wc, solid: false }); this.box(wall, 0, top + 0.3, (s * d) / 2, w, 0.6, 0.3, { color: wc, solid: false }); } }
        if (rf === 'dome') { this.box(wall, 0, top, 0, w + 0.3, 0.3, d + 0.3, { color: wc, solid: false }); this.dome(roofMat, 0, top + 0.3, 0, Math.min(w, d) * 0.44, rh, { color: rc, solid: false }); }
        if (rf === 'cone') this.part('cone', roofMat, 0, top, 0, w * 1.35, rh, d * 1.35, { color: rc, solid: false });
        trimmings(this, sh, q, jet, { kind: rf, mat: roofMat, c: rc, h: rh }, rf !== 'none' && (o.chimney ?? (use === 'home' && q.chance(0.75))));
        if (o.sign !== undefined) { this.box('wood', 1.3, fy + 2.4, d / 2 + 0.5, 0.08, 0.08, 1, { solid: false }); this.box('plank', 1.3, fy + 1.75, d / 2 + 0.6, 0.08, 0.6, 0.7, { solid: false, color: o.sign }); }
        // interior
        this.light(0, fy + 2, 0, o.lit ?? 0xffa050, 0.75, Math.max(w, d) * 1.1, { night: use === 'home' });
        const iw = w / 2 - 0.9, id2 = d / 2 - 1.3;
        const sp = (k: SpotKind, x: number, z: number, data: any) => this.spot(k, x, z, data, fy);
        this.at(0, 0, 0, () => {
          const beds = o.beds ?? (use === 'home' ? Math.max(2, Math.round((w * d * floors) / 18)) : use === 'tavern' || use === 'barracks' ? 6 : 1);
          if (beds > 0) sp('home', 0, 0, { beds, use });
          if (use === 'home') { this.bed(-iw + 0.1, -id2 + 0.3, 0); if (w > 6) this.bed(-iw + 1.5, -id2 + 0.3, 0); this.table(iw - 0.6, 0, Math.PI / 2); this.shelf(iw - 0.6, -d / 2 + 0.5); }
          if (use === 'tavern') { this.box('wood', 0, 0, -d / 2 + 2, w * 0.6, 1.05, 0.6); this.shelf(-1.5, -d / 2 + 0.5); this.shelf(1.5, -d / 2 + 0.5); for (let i = 0; i < Math.floor(w / 3.5); i++) { this.table(-w / 2 + 2 + i * 3, d * 0.14); sp('sit', -w / 2 + 2 + i * 3, d * 0.14 + 0.9, {}); sp('tavern', -w / 2 + 2.8 + i * 3, d * 0.14 - 0.9, {}); } sp('work', 0, -d / 2 + 1.2, { job: 'innkeeper' }); this.barrel(w / 2 - 0.8, -d / 2 + 0.9, 0); }
          if (use === 'smith') { this.part('taper', 'brick', -iw + 0.4, 0, -id2, 1.8, 1.3, 1.6); this.box('glow', -iw + 0.4, 0.9, -id2 + 0.75, 0.9, 0.4, 0.2, { glow: true, color: 0xff5a1a, solid: false }); this.light(-iw + 0.6, 1.4, -id2 + 1.4, 0xff6a28, 1.2, 8); this.box('metal', 0.4, 0, -0.2, 0.35, 0.55, 0.35); this.box('metal', 0.4, 0.55, -0.2, 0.9, 0.25, 0.35, { solid: false }); sp('work', 0.4, 0.8, { job: 'smith' }); this.shelf(iw - 0.6, -d / 2 + 0.5); }
          if (use === 'shop' || use === 'alchemist') { this.box('wood', 0, 0, -0.2, w * 0.55, 1.0, 0.6); this.shelf(-1.6, -d / 2 + 0.5, 0, use === 'alchemist'); this.shelf(0.2, -d / 2 + 0.5); this.shelf(2, -d / 2 + 0.5); sp('work', 0, -1.1, { job: use === 'shop' ? 'merchant' : 'alchemist' }); sp('market', 0, 1, { goods: use }); if (use === 'alchemist') { this.part('sphere', 'metal', -iw + 0.5, 0, 0.5, 1, 0.9, 1); this.light(-iw + 0.5, 1.2, 0.5, 0x58e0a0, 0.7, 5); } }
          if (use === 'temple') { this.box('marble', 0, 0, -d / 2 + 1.6, 2, 1.1, 0.9); this.part('crystal', 'glow', 0, 1.3, -d / 2 + 1.6, 0.4, 1, 0.4, { glow: true, solid: false, color: 0xffc070 }); this.light(0, 2.2, -d / 2 + 2, 0xffc070, 1.1, 10); for (let i = 0; i < Math.floor((d - 5) / 1.6); i++) for (const s of [-1, 1]) this.bench(s * w * 0.24, -d / 2 + 4 + i * 1.6, Math.PI); sp('pray', 0, -d / 2 + 3.2, {}); sp('work', 1.6, -d / 2 + 2.4, { job: 'priest' }); }
          if (use === 'barracks') { for (let i = 0; i < Math.min(4, Math.floor(d / 2.4)); i++) for (const s of [-1, 1]) this.bed(s * (iw - 0.4), -d / 2 + 1.5 + i * 2.3, 0); sp('guard', 0, d / 2 + 1.5, {}); sp('work', 0, 0, { job: 'guard' }); }
          if (use === 'store') { for (let i = 0; i < 5; i++) this.crate(this.rng.range(-iw, iw), this.rng.range(-id2, 0), this.rng.range(0.6, 1.0), 0); this.sacks(iw - 0.5, 0.6); sp('store', 0, 0.5, {}); sp('work', 0, 0.8, { job: 'porter' }); }
          if (use === 'workshop') { this.table(0, -1); this.shelf(-iw + 0.8, -d / 2 + 0.5); this.crate(iw - 0.3, -id2, 0.8, 0); sp('work', 0, 0, { job: 'artisan' }); }
          if (use === 'hall') { this.box('cloth', 0, 0.02, 0.5, 2.2, 0.03, d - 3, { ghost: true, color: 0x7a2420 }); this.box('gold', 0, 0, -d / 2 + 1.6, 1.4, 0.6, 1.2); this.box('darkwood', 0, 0.6, -d / 2 + 1.1, 1.4, 1.9, 0.3); for (let i = 0; i < Math.floor((d - 4) / 3); i++) for (const s of [-1, 1]) this.pillar(s * w * 0.3, -d / 2 + 3.5 + i * 3, H * floors - 0.3, 0.3, 'stone', 0); sp('work', 0, -d / 2 + 2.6, { job: 'ruler' }); }
          if (use === 'library') { for (let i = 0; i < Math.floor((d - 3) / 2); i++) for (const s of [-1, 1]) this.shelf(s * w * 0.25, -d / 2 + 0.8 + i * 2, 0, true); this.table(0, d / 2 - 2); sp('work', 0, d / 2 - 2.8, { job: 'scribe' }); }
          if (use === 'stable') { for (let i = 0; i < 3; i++) { this.box('wood', -w / 2 + 2 + i * 2.2, 0, -d / 4, 0.12, 1.3, d / 2 - 0.6); this.part('dome', 'thatch', -w / 2 + 3 + i * 2.2, 0, -d / 2 + 0.9, 1.2, 0.6, 1, { solid: false, color: 0xb8963c }); } sp('work', 0, 0.8, { job: 'herder' }); }
          if (use === 'mill') { this.cyl('stone', 0, 0, -0.5, 1, 0.6); this.cyl('stone', 0, 0.6, -0.5, 0.8, 0.3); this.sacks(iw - 0.4, 0); sp('work', 0, 1, { job: 'miller' }); }
        }, fy);
      });
    });
    return id;
  }

  /** Ruined shell: broken walls of a former house. */
  ruin(x: number, z: number, yaw = 0, w = 8, d = 7, h = 3.5, mat: MatName = 'stone', color?: number) {
    this.at(x, z, yaw, () => {
      const piece = (px: number, pz: number, l: number, ry: number) => { const n = Math.max(1, Math.round(l / 1.6)); for (let i = 0; i < n; i++) { if (this.rng.chance(0.22)) continue; const o = -l / 2 + (l * (i + 0.5)) / n; const X = px + Math.sin(ry) * o, Z = pz + Math.cos(ry) * o; this.box(mat, X, this.g(X, Z) - 0.5, Z, 0.5, h * this.rng.range(0.2, 1) + 0.5, l / n + 0.02, { yaw: ry, color: shade(color ?? MATS[mat].color, this.rng.range(0.85, 1.1)) }); } };
      piece(-w / 2, 0, d, 0); piece(w / 2, 0, d, 0); piece(0, -d / 2, w, Math.PI / 2); piece(-w * 0.32, d / 2, w * 0.36, Math.PI / 2); piece(w * 0.32, d / 2, w * 0.36, Math.PI / 2);
      this.rocks(0, 0, Math.min(w, d) * 0.6, 6, 0.25, 0.7, mat);
    });
  }
}

export const clamp01 = sat;
