import { clamp } from '../core/math';
import { GROUND, GROUND_BY_ID, MAT_BY_ID } from './materials';

export const SHAPES = [
  'box', 'ramp', 'gable', 'cyl', 'cone', 'sphere', 'dome', 'pyramid', 'rock', 'crystal',
  'arch', 'ring', 'hip', 'taper', 'tube', 'cloth',
  'skirt', 'torso', 'limb', 'drape', // rounded, folded forms for bodies
] as const;
export type ShapeName = (typeof SHAPES)[number];
export const SHAPE_ID = Object.fromEntries(SHAPES.map((s, i) => [s, i])) as Record<ShapeName, number>;

export const F = {
  SOLID: 1, // blocks movement
  WALK: 2, // top can be stood on
  NIGHT: 4, // emissive only after dusk (windows, lamps)
  GLOW: 8, // always emissive
  FIXED: 16, // cannot be destroyed
  GHOST: 32, // no shadow
  SPIN: 64, // rotates about its forward axis (windmill sails)
  DEBRIS: 128,
  DEAD: 256,
} as const;

/** Struct-of-arrays store for all static geometry (walls, roofs, props). */
export class PartStore {
  n = 0;
  cap = 0;
  pos!: Float32Array; // xyz of the centre of the base
  scl!: Float32Array;
  quat!: Float32Array;
  col!: Uint8Array; // rgb + material id
  bld!: Uint16Array;
  shape!: Uint8Array;
  flags!: Uint16Array;
  hp!: Float32Array;
  yaw!: Float32Array;
  constructor(cap = 1024) { this.grow(cap); }
  private grow(cap: number) {
    const re = <T extends { set(a: any): void; length: number }>(old: T | undefined, ctor: new (n: number) => T, k: number): T => {
      const a = new ctor(cap * k);
      if (old) a.set(old as any);
      return a;
    };
    this.pos = re(this.pos, Float32Array as any, 3);
    this.scl = re(this.scl, Float32Array as any, 3);
    this.quat = re(this.quat, Float32Array as any, 4);
    this.col = re(this.col, Uint8Array as any, 4);
    this.bld = re(this.bld, Uint16Array as any, 1);
    this.shape = re(this.shape, Uint8Array as any, 1);
    this.flags = re(this.flags, Uint16Array as any, 1);
    this.hp = re(this.hp, Float32Array as any, 1);
    this.yaw = re(this.yaw, Float32Array as any, 1);
    this.cap = cap;
  }
  add(shape: number, x: number, y: number, z: number, sx: number, sy: number, sz: number,
    qx: number, qy: number, qz: number, qw: number, yaw: number, color: number, mat: number, bld: number, flags: number): number {
    if (this.n >= this.cap) this.grow(this.cap * 2);
    const i = this.n++;
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
    this.scl[i * 3] = sx; this.scl[i * 3 + 1] = sy; this.scl[i * 3 + 2] = sz;
    this.quat[i * 4] = qx; this.quat[i * 4 + 1] = qy; this.quat[i * 4 + 2] = qz; this.quat[i * 4 + 3] = qw;
    this.col[i * 4] = (color >> 16) & 255; this.col[i * 4 + 1] = (color >> 8) & 255; this.col[i * 4 + 2] = color & 255;
    this.col[i * 4 + 3] = mat;
    this.bld[i] = bld; this.shape[i] = shape; this.flags[i] = flags; this.yaw[i] = yaw;
    const vol = Math.max(0.2, Math.cbrt(Math.abs(sx * sy * sz)));
    this.hp[i] = MAT_BY_ID[mat].hp * vol;
    return i;
  }
}

export interface LightDef {
  x: number; y: number; z: number;
  r: number; g: number; b: number;
  power: number; radius: number;
  flicker: number;
  /** only lit after dusk */
  night: boolean;
  bld: number;
  /** part the light is attached to; dies with it. -1 = none */
  part: number;
}

export type SpotKind =
  | 'home' | 'work' | 'market' | 'tavern' | 'well' | 'guard' | 'patrol' | 'pray' | 'sit' | 'pen'
  | 'gate' | 'door' | 'chest' | 'lair' | 'boss' | 'npc' | 'lore' | 'shrine' | 'arena' | 'store' | 'dock' | 'arrive' | 'stage';

export interface Spot {
  id: number;
  kind: SpotKind;
  x: number; y: number; z: number;
  yaw: number;
  loc: string;
  bld: number;
  data: Record<string, any>;
}

export interface TreeStore {
  n: number;
  x: Float32Array; y: Float32Array; z: Float32Array;
  s: Float32Array; yaw: Float32Array;
  kind: Uint8Array;
  /** 0 = alive, 1 = burnt, 2 = felled/destroyed */
  state: Uint8Array;
}

export const TREE_KINDS = ['pine', 'oak', 'birch', 'dead', 'palm', 'willow', 'maple', 'giant', 'bush', 'shroom', 'cypress', 'cactus'] as const;
export type TreeKind = (typeof TREE_KINDS)[number];
export const TREE_ID = Object.fromEntries(TREE_KINDS.map((s, i) => [s, i])) as Record<TreeKind, number>;
/** trunk collision radius & approximate height at scale 1 */
export const TREE_DIM: Record<TreeKind, [number, number]> = {
  pine: [0.35, 9], oak: [0.5, 7.5], birch: [0.22, 8], dead: [0.3, 6], palm: [0.25, 7], willow: [0.45, 7], maple: [0.4, 7.5],
  giant: [2.2, 34], bush: [0, 1.2], shroom: [0.4, 5], cypress: [0.35, 10], cactus: [0.3, 3],
};

export interface RealmMood {
  /** ambient light colour multiplier & floor for interiors */
  ambient: number;
  ambientPower: number;
  fog: number;
  fogDensity: number;
  music: string;
}

export const NOWATER = -900;
const CELL = 4;

/** One continuous map: the overworld, or a cave/dungeon interior. */
export class Realm {
  readonly half: number;
  readonly hn: number; // height samples per side
  readonly kn: number; // kind samples per side (1 m)
  height: Float32Array;
  water: Float32Array;
  kind: Uint8Array;
  /** fire state per height cell: burnt amount 0..255 and flame 0..255 */
  burnt: Uint8Array;
  flame: Uint8Array;
  nav: Uint8Array; // 1 m: 0 free, 1 blocked, 2 deck
  parts = new PartStore(4096);
  lights: LightDef[] = [];
  spots: Spot[] = [];
  smokes: { x: number; y: number; z: number; bld: number; part: number }[] = [];
  trees: TreeStore = { n: 0, x: new Float32Array(1024), y: new Float32Array(1024), z: new Float32Array(1024), s: new Float32Array(1024), yaw: new Float32Array(1024), kind: new Uint8Array(1024), state: new Uint8Array(1024) };
  private cells = new Map<number, number[]>();
  private treeCells = new Map<number, number[]>();
  nextBld = 1;
  /** building id -> bounds, for interiors & sim */
  buildings: { id: number; loc: string; x: number; z: number; hw: number; hd: number; yaw: number; y: number; enter: boolean }[] = [];
  mood: RealmMood = { ambient: 0x2a3040, ambientPower: 1, fog: 0x0a0d14, fogDensity: 0.012, music: 'cave' };

  constructor(public readonly id: string, public readonly name: string, public readonly size: number, public readonly hs: number, public readonly interior: boolean) {
    this.half = size / 2;
    this.hn = Math.round(size / hs);
    this.kn = size;
    this.height = new Float32Array(this.hn * this.hn);
    this.water = new Float32Array(this.hn * this.hn).fill(interior ? NOWATER : 0);
    this.kind = new Uint8Array(this.kn * this.kn);
    this.burnt = new Uint8Array(this.hn * this.hn);
    this.flame = new Uint8Array(this.hn * this.hn);
    this.nav = new Uint8Array(this.kn * this.kn);
  }

  // ------------------------------------------------------------- sampling
  hi(ix: number, iz: number) {
    const n = this.hn;
    return this.height[clamp(iz, 0, n - 1) * n + clamp(ix, 0, n - 1)];
  }
  h(x: number, z: number): number {
    const fx = (x + this.half) / this.hs, fz = (z + this.half) / this.hs;
    const ix = Math.floor(fx), iz = Math.floor(fz);
    const u = fx - ix, v = fz - iz;
    const a = this.hi(ix, iz), b = this.hi(ix + 1, iz), c = this.hi(ix, iz + 1), d = this.hi(ix + 1, iz + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  slope(x: number, z: number): number {
    const e = this.hs;
    const dx = (this.h(x + e, z) - this.h(x - e, z)) / (2 * e), dz = (this.h(x, z + e) - this.h(x, z - e)) / (2 * e);
    return Math.sqrt(dx * dx + dz * dz);
  }
  hidx(x: number, z: number) {
    const n = this.hn;
    return clamp(Math.round((z + this.half) / this.hs), 0, n - 1) * n + clamp(Math.round((x + this.half) / this.hs), 0, n - 1);
  }
  kidx(x: number, z: number) {
    const n = this.kn;
    return clamp(Math.floor(z + this.half), 0, n - 1) * n + clamp(Math.floor(x + this.half), 0, n - 1);
  }
  waterAt(x: number, z: number) { return this.water[this.hidx(x, z)]; }
  ground(x: number, z: number) { return GROUND_BY_ID[this.kind[this.kidx(x, z)]]; }
  inside(x: number, z: number, m = 4) { return Math.abs(x) < this.half - m && Math.abs(z) < this.half - m; }

  // ------------------------------------------------------------- spatial hash of parts
  private ck(cx: number, cz: number) { return (cz + 512) * 4096 + (cx + 512); }
  indexPart(i: number) {
    const p = this.parts;
    if (!(p.flags[i] & (F.SOLID | F.WALK))) return;
    const r = Math.hypot(p.scl[i * 3], p.scl[i * 3 + 2]) / 2;
    const x = p.pos[i * 3], z = p.pos[i * 3 + 2];
    const c = Math.abs(Math.cos(p.yaw[i])), s = Math.abs(Math.sin(p.yaw[i]));
    const ex = Math.min(r, (c * p.scl[i * 3] + s * p.scl[i * 3 + 2]) / 2), ez = Math.min(r, (s * p.scl[i * 3] + c * p.scl[i * 3 + 2]) / 2);
    for (let cz = Math.floor((z - ez) / CELL); cz <= Math.floor((z + ez) / CELL); cz++)
      for (let cx = Math.floor((x - ex) / CELL); cx <= Math.floor((x + ex) / CELL); cx++) {
        const k = this.ck(cx, cz);
        const l = this.cells.get(k);
        if (l) l.push(i); else this.cells.set(k, [i]);
      }
  }
  private all = new Map<number, number[]>();
  /** Every part (including roofs and trim) by 8 m cell of its centre: used by explosions, fire and collapse. */
  indexAll(i: number) {
    const k = this.ck(Math.floor(this.parts.pos[i * 3] / 8), Math.floor(this.parts.pos[i * 3 + 2] / 8));
    const l = this.all.get(k);
    if (l) l.push(i); else this.all.set(k, [i]);
  }
  forAll(x: number, z: number, r: number, fn: (i: number) => void) {
    const p = this.parts;
    for (let cz = Math.floor((z - r) / 8); cz <= Math.floor((z + r) / 8); cz++)
      for (let cx = Math.floor((x - r) / 8); cx <= Math.floor((x + r) / 8); cx++) {
        const l = this.all.get(this.ck(cx, cz));
        if (l) for (const i of l) if (!(p.flags[i] & F.DEAD)) fn(i);
      }
  }
  /** Add part i to every index (runtime construction). */
  index(i: number) { this.indexPart(i); this.indexAll(i); }
  /** World-space half extents of a part's bounding box. */
  /** Upright box around part i as cx, cy, cz, hx, hy, hz at boxes[o]. Worked out once, since a standing part never moves. */
  boxes = new Float32Array(0); private boxed = new Uint8Array(0); private bc: [number, number, number] = [0, 0, 0];
  box(i: number): number {
    if (i >= this.boxed.length) { const n = Math.max(this.parts.n, i + 1) + 512, b = new Float32Array(n * 6), k = new Uint8Array(n); b.set(this.boxes); k.set(this.boxed); this.boxes = b; this.boxed = k; }
    const o = i * 6; if (!this.boxed[i]) { this.boxed[i] = 1; this.boxes.set(this.centre(i, this.bc), o); this.boxes.set(this.halfExt(i, this.bc), o + 3); } return o;
  }
  halfExt(i: number, out: [number, number, number]) {
    const q = this.parts.quat, s = this.parts.scl, a = i * 4, b = i * 3;
    const x = q[a], y = q[a + 1], z = q[a + 2], w = q[a + 3], hx = s[b] / 2, hy = s[b + 1] / 2, hz = s[b + 2] / 2;
    out[0] = Math.abs(1 - 2 * (y * y + z * z)) * hx + Math.abs(2 * (x * y - w * z)) * hy + Math.abs(2 * (x * z + w * y)) * hz;
    out[1] = Math.abs(2 * (x * y + w * z)) * hx + Math.abs(1 - 2 * (x * x + z * z)) * hy + Math.abs(2 * (y * z - w * x)) * hz;
    out[2] = Math.abs(2 * (x * z - w * y)) * hx + Math.abs(2 * (y * z + w * x)) * hy + Math.abs(1 - 2 * (x * x + y * y)) * hz;
    return out;
  }
  /** World-space centre of a part (its origin is the base). */
  centre(i: number, out: [number, number, number]) {
    const q = this.parts.quat, a = i * 4, b = i * 3, h = this.parts.scl[b + 1] / 2;
    const x = q[a], y = q[a + 1], z = q[a + 2], w = q[a + 3];
    out[0] = this.parts.pos[b] + 2 * (x * y - w * z) * h; out[1] = this.parts.pos[b + 1] + (1 - 2 * (x * x + z * z)) * h; out[2] = this.parts.pos[b + 2] + 2 * (y * z + w * x) * h;
    return out;
  }
  indexTree(i: number) {
    const k = this.ck(Math.floor(this.trees.x[i] / CELL), Math.floor(this.trees.z[i] / CELL));
    const l = this.treeCells.get(k);
    if (l) l.push(i); else this.treeCells.set(k, [i]);
  }
  partsNear(x: number, z: number): number[] | undefined { return this.cells.get(this.ck(Math.floor(x / CELL), Math.floor(z / CELL))); }
  /** visit unique parts within radius */
  forParts(x: number, z: number, r: number, fn: (i: number) => void) {
    const seen = new Set<number>();
    for (let cz = Math.floor((z - r) / CELL); cz <= Math.floor((z + r) / CELL); cz++)
      for (let cx = Math.floor((x - r) / CELL); cx <= Math.floor((x + r) / CELL); cx++) {
        const l = this.cells.get(this.ck(cx, cz));
        if (l) for (const i of l) if (!seen.has(i) && !(this.parts.flags[i] & F.DEAD)) { seen.add(i); fn(i); }
      }
  }
  forTrees(x: number, z: number, r: number, fn: (i: number) => void) {
    for (let cz = Math.floor((z - r) / CELL); cz <= Math.floor((z + r) / CELL); cz++)
      for (let cx = Math.floor((x - r) / CELL); cx <= Math.floor((x + r) / CELL); cx++) {
        const l = this.treeCells.get(this.ck(cx, cz));
        if (l) for (const i of l) fn(i);
      }
  }

  /** Height of the walkable top of part i at x,z, or -Infinity if outside. */
  partTop(i: number, x: number, z: number, pad = 0): number {
    const p = this.parts;
    const dx = x - p.pos[i * 3], dz = z - p.pos[i * 3 + 2];
    const c = Math.cos(p.yaw[i]), s = Math.sin(p.yaw[i]);
    const lx = dx * c - dz * s, lz = dx * s + dz * c;
    const sx = p.scl[i * 3], sy = p.scl[i * 3 + 1], sz = p.scl[i * 3 + 2];
    const sh = p.shape[i];
    if (sh === 3 || sh === 14 || sh === 5 || sh === 4 || sh === 6 || sh === 8) {
      if ((lx * lx) / ((sx / 2 + pad) ** 2) + (lz * lz) / ((sz / 2 + pad) ** 2) > 1) return -Infinity;
    } else if (Math.abs(lx) > sx / 2 + pad || Math.abs(lz) > sz / 2 + pad) return -Infinity;
    if (sh === 1) return p.pos[i * 3 + 1] + sy * clamp(lz / sz + 0.5, 0, 1);
    return p.pos[i * 3 + 1] + sy;
  }

  /** somewhere to stand, with sky over it */
  open(x: number, z: number): boolean { if (this.navAt(x, z) === 1) return false; const h = this.h(x, z), l = this.partsNear(x, z), f = this.parts.flags; if (l) for (const i of l) if (!(f[i] & F.DEAD) && this.partTop(i, x, z, 0) > h + 1.7) return false; return true; }
  /** Floor height under a walker currently at height y. */
  floor(x: number, z: number, y: number, step = 0.75): number {
    let best = this.h(x, z);
    const l = this.partsNear(x, z);
    if (l) {
      const p = this.parts;
      for (const i of l) {
        const f = p.flags[i];
        if (!(f & F.WALK) || f & F.DEAD) continue;
        const t = this.partTop(i, x, z);
        if (t > best && t <= y + step) best = t;
      }
    }
    return best;
  }

  /** Push a circle out of solid parts and trunks. Returns corrected [x, z]. */
  collide(x: number, z: number, y: number, r: number, height = 1.7, step = 0.6): [number, number] {
    const p = this.parts;
    for (let pass = 0; pass < 2; pass++) {
      let moved = false;
      for (let cz = Math.floor((z - r) / CELL); cz <= Math.floor((z + r) / CELL); cz++)
        for (let cx = Math.floor((x - r) / CELL); cx <= Math.floor((x + r) / CELL); cx++) {
          const l = this.cells.get(this.ck(cx, cz));
          if (l) for (const i of l) {
            const f = p.flags[i];
            if (!(f & F.SOLID) || f & F.DEAD) continue;
            const by = p.pos[i * 3 + 1], sy = p.scl[i * 3 + 1];
            if (by > y + height) continue;
            let top = by + sy;
            if (f & F.WALK) { const t = this.partTop(i, x, z, r); if (t > -Infinity) top = t; }
            if (top <= y + (f & F.WALK ? step : 0.25)) continue;
            const c = Math.cos(p.yaw[i]), s = Math.sin(p.yaw[i]);
            const dx = x - p.pos[i * 3], dz = z - p.pos[i * 3 + 2];
            const lx = dx * c - dz * s, lz = dx * s + dz * c;
            const hx = p.scl[i * 3] / 2, hz = p.scl[i * 3 + 2] / 2;
            const sh = p.shape[i];
            let nx = 0, nz = 0;
            if (sh === 14) { // tube: collide with the shell from either side
              const R = (hx + hz) / 2, d = Math.hypot(lx, lz) || 1e-4, w = R * 0.12 + r;
              if (Math.abs(d - R * 0.94) >= w) continue;
              const t = d < R * 0.94 ? R * 0.94 - w : R * 0.94 + w;
              nx = (lx / d) * (t - d); nz = (lz / d) * (t - d);
            } else if (sh === 3 || sh === 5 || sh === 4 || sh === 6 || sh === 8) {
              const k = sh === 4 || sh === 8 ? 0.85 : 1;
              const d = Math.hypot(lx / hx, lz / hz) || 1e-4;
              const R = Math.min(hx, hz) * k + r, dd = Math.hypot(lx, lz) || 1e-4;
              const lim = (dd / d) * k + r;
              if (dd >= lim) continue;
              void R;
              nx = (lx / dd) * (lim - dd); nz = (lz / dd) * (lim - dd);
            } else if (sh === 10) { // arch: two jambs
              const jamb = hx * 0.28;
              for (const side of [-1, 1]) {
                const ox = side * (hx - jamb / 2);
                const qx = clamp(lx - ox, -jamb / 2, jamb / 2), qz = clamp(lz, -hz, hz);
                const ex = lx - ox - qx, ez = lz - qz, d = Math.hypot(ex, ez);
                if (d < r && d > 1e-5) { nx = (ex / d) * (r - d); nz = (ez / d) * (r - d); } else if (d <= 1e-5) { nx = -side * (jamb / 2 + r); }
              }
              if (!nx && !nz) continue;
            } else {
              const qx = clamp(lx, -hx, hx), qz = clamp(lz, -hz, hz);
              const ex = lx - qx, ez = lz - qz, d = Math.hypot(ex, ez);
              if (d >= r) continue;
              if (d > 1e-5) { nx = (ex / d) * (r - d); nz = (ez / d) * (r - d); }
              else if (hx - Math.abs(lx) < hz - Math.abs(lz)) nx = Math.sign(lx || 1) * (hx - Math.abs(lx) + r);
              else nz = Math.sign(lz || 1) * (hz - Math.abs(lz) + r);
            }
            x += nx * c + nz * s;
            z += -nx * s + nz * c;
            moved = true;
          }
          const t = this.treeCells.get(this.ck(cx, cz));
          if (t) for (const i of t) {
            if (this.trees.state[i] === 2) continue;
            const R = TREE_DIM[TREE_KINDS[this.trees.kind[i]]][0] * this.trees.s[i];
            if (R <= 0) continue;
            const dx = x - this.trees.x[i], dz = z - this.trees.z[i], d = Math.hypot(dx, dz);
            if (d < R + r && d > 1e-5) { x += (dx / d) * (R + r - d); z += (dz / d) * (R + r - d); moved = true; }
          }
        }
      if (!moved) break;
    }
    return [x, z];
  }

  /** Which enterable building footprint contains the point (0 = none). */
  buildingAt(x: number, z: number, y: number): number {
    for (const b of this.buildings) {
      if (!b.enter || Math.abs(x - b.x) > 24 || Math.abs(z - b.z) > 24) continue;
      const c = Math.cos(b.yaw), s = Math.sin(b.yaw), dx = x - b.x, dz = z - b.z;
      if (Math.abs(dx * c - dz * s) < b.hw && Math.abs(dx * s + dz * c) < b.hd && y > b.y - 1.2) return b.id;
    }
    return 0;
  }

  addTree(kind: number, x: number, y: number, z: number, s: number, yaw: number) {
    const t = this.trees;
    if (t.n >= t.x.length) {
      const g = <T extends Float32Array | Uint8Array>(a: T): T => { const b = new (a.constructor as any)(a.length * 2); b.set(a); return b; };
      t.x = g(t.x); t.y = g(t.y); t.z = g(t.z); t.s = g(t.s); t.yaw = g(t.yaw); t.kind = g(t.kind); t.state = g(t.state);
    }
    const i = t.n++;
    t.x[i] = x; t.y[i] = y; t.z[i] = z; t.s[i] = s; t.yaw[i] = yaw; t.kind[i] = kind; t.state[i] = 0;
    this.indexTree(i);
    return i;
  }

  /** Rebuild the 1 m navigation grid inside a rectangle (whole map by default). */
  bakeNav(x0 = -this.half, z0 = -this.half, x1 = this.half, z1 = this.half) {
    const n = this.kn, H = this.half;
    const ax = clamp(Math.floor(x0 + H), 0, n - 1), az = clamp(Math.floor(z0 + H), 0, n - 1);
    const bx = clamp(Math.ceil(x1 + H), 0, n - 1), bz = clamp(Math.ceil(z1 + H), 0, n - 1);
    const lava = GROUND.lava.id, voidId = GROUND.void.id;
    for (let iz = az; iz <= bz; iz++)
      for (let ix = ax; ix <= bx; ix++) {
        const x = ix - H + 0.5, z = iz - H + 0.5;
        const h = this.h(x, z);
        const k = this.kind[iz * n + ix];
        const e = 1;
        const dx = (this.h(x + e, z) - this.h(x - e, z)) / 2, dz = (this.h(x, z + e) - this.h(x, z - e)) / 2;
        this.nav[iz * n + ix] = this.waterAt(x, z) - h > 0.9 || dx * dx + dz * dz > 1.7 || k === lava || k === voidId ? 1 : 0;
      }
    const p = this.parts;
    // a small patch asks the index who lives there; only the whole map walks past every wall in the world
    const small = (x1 - x0) * (z1 - z0) < 40000, near = new Set<number>(), nearT = new Set<number>();
    if (small) for (let cx = Math.floor(x0 / CELL) - 2; cx <= Math.floor(x1 / CELL) + 2; cx++) for (let cz = Math.floor(z0 / CELL) - 2; cz <= Math.floor(z1 / CELL) + 2; cz++) { const k = this.ck(cx, cz); for (const i of this.cells.get(k) ?? []) near.add(i); for (const i of this.treeCells.get(k) ?? []) nearT.add(i); }
    const each = small ? [...near] : null, parts = each ? each.length : p.n;
    for (let pass = 0; pass < 2; pass++)
      for (let j = 0; j < parts; j++) {
        const i = each ? each[j] : j;
        const f = p.flags[i];
        if (f & F.DEAD || !(f & (F.SOLID | F.WALK))) continue;
        const px = p.pos[i * 3], pz = p.pos[i * 3 + 2];
        const R = Math.hypot(p.scl[i * 3], p.scl[i * 3 + 2]) / 2 + 0.5;
        for (let iz = Math.max(az, Math.floor(pz - R + H)); iz <= Math.min(bz, Math.ceil(pz + R + H)); iz++)
          for (let ix = Math.max(ax, Math.floor(px - R + H)); ix <= Math.min(bx, Math.ceil(px + R + H)); ix++) {
            const x = ix - H + 0.5, z = iz - H + 0.5;
            const t = this.partTop(i, x, z, pass ? 0.12 : 0);
            if (t === -Infinity) continue;
            const g = this.h(x, z), by = p.pos[i * 3 + 1];
            if (!pass) { if (f & F.WALK && t > g + 0.3 && t < g + 9 && p.shape[i] !== 10) this.nav[iz * n + ix] = 2; }
            else if (f & F.SOLID && !(f & F.WALK) && this.nav[iz * n + ix] !== 2 && by < g + 1.6 && t > g + 0.45) {
              if (p.shape[i] === 10) {
                const c = Math.cos(p.yaw[i]), s = Math.sin(p.yaw[i]);
                const lx = (x - px) * c - (z - pz) * s;
                if (Math.abs(lx) < p.scl[i * 3] * 0.5 * 0.68) continue;
              }
              this.nav[iz * n + ix] = 1;
            }
          }
      }
    const T = this.trees, eachT = small ? [...nearT] : null, trees = eachT ? eachT.length : T.n;
    for (let j = 0; j < trees; j++) {
      const i = eachT ? eachT[j] : j;
      if (T.state[i] === 2 || TREE_DIM[TREE_KINDS[T.kind[i]]][0] <= 0) continue;
      const ix = Math.floor(T.x[i] + H), iz = Math.floor(T.z[i] + H);
      const reach = T.kind[i] === TREE_ID.giant ? Math.ceil(2.4 * T.s[i]) : 0; if (ix < ax - reach || iz < az - reach || ix > bx + reach || iz > bz + reach) continue;
      if (T.kind[i] === TREE_ID.giant) {
        const r = Math.ceil(2.4 * T.s[i]);
        for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (a * a + b * b <= r * r && ix + b >= 0 && ix + b < n && iz + a >= 0 && iz + a < n) this.nav[(iz + a) * n + ix + b] = 1;
      } else this.nav[iz * n + ix] = 1;
    }
  }
  navAt(x: number, z: number) { return this.nav[this.kidx(x, z)]; }
}
