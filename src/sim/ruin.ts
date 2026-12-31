// Everything that can happen TO the world: craters, broken walls, collapsing roofs, fire, rain and regrowth.
import { clamp, hash2, lerp, sat, smooth, vnoise } from '../core/math';
import { Physics } from '../physics/physics';
import type { Renderer } from '../render/renderer';
import { GROUND, MAT_BY_ID, MATS } from '../world/materials';
import { F, Realm, TREE_DIM, TREE_KINDS } from '../world/realm';
import { SHAPE_ID } from '../world/realm';

export interface RuinState { dead: number[]; craters: number[][]; burnt: number[]; trees: number[][] }
interface PartFire { t: number; fuel: number }

export class Ruin {
  r!: Realm;
  private active = new Set<number>(); // burning ground cells
  private fuel = new Map<number, number>();
  parts = new Map<number, PartFire>();
  trees = new Map<number, number>();
  private wet = 0;
  private acc = 0;
  private fallQ: { i: number; t: number }[] = [];
  private navQ: [number, number, number, number][] = []; private navT = 0;
  private fireRect: [number, number, number, number] | null = null;
  states = new Map<string, RuinState>();
  st!: RuinState;
  /** callbacks wired by the game */
  onCollapse: (x: number, y: number, z: number, size: number, mat: number) => void = () => {};
  onPartDead: (i: number) => void = () => {};
  onTreeDead: (i: number, burnt: boolean) => void = () => {};
  constructor(private R: Renderer, private P: Physics) {}

  setRealm(r: Realm) {
    if (this.r) while (this.navQ.length) this.walkOver(this.r);
    this.r = r; this.active.clear(); this.parts.clear(); this.trees.clear(); this.fuel.clear(); this.fallQ.length = this.waveQ.length = 0; this.fireRect = null;
    if (!this.states.has(r.id)) this.states.set(r.id, { dead: [], craters: [], burnt: [], trees: [] });
    this.st = this.states.get(r.id)!;
  }
  /** Re-apply saved scars to a freshly generated realm (before it is handed to the renderer). */
  replay(r: Realm, s: RuinState) {
    for (const c of s.craters) this.carve(r, c[0], c[1], c[2], c[3], c[4]);
    for (const i of s.dead) if (i < r.parts.n) r.parts.flags[i] |= F.DEAD;
    for (const [i, st] of s.trees) if (i < r.trees.n) r.trees.state[i] = st;
    for (let k = 0; k < s.burnt.length; k += 2) r.burnt[s.burnt[k]] = s.burnt[k + 1];
    r.lights = r.lights.filter((l) => l.part < 0 || !(r.parts.flags[l.part] & F.DEAD));
    if (s.dead.length || s.craters.length) r.bakeNav();
    this.states.set(r.id, s);
  }
  serialise(): Record<string, RuinState> {
    const o: Record<string, RuinState> = {};
    if (this.r) { const b: number[] = []; for (let k = 0; k < this.r.burnt.length; k++) if (this.r.burnt[k] > 24) b.push(k, this.r.burnt[k]); this.st.burnt = b.length > 40000 ? b.slice(0, 40000) : b; }
    for (const [k, v] of this.states) o[k] = v;
    return o;
  }

  // ------------------------------------------------------------------ terrain
  private carve(r: Realm, x: number, z: number, rad: number, depth: number, scorch: number) {
    const n = r.hn, R = rad * 1.55;
    for (let j = Math.floor((z - R + r.half) / r.hs); j <= Math.ceil((z + R + r.half) / r.hs); j++) for (let i = Math.floor((x - R + r.half) / r.hs); i <= Math.ceil((x + R + r.half) / r.hs); i++) {
      if (i < 0 || j < 0 || i >= n || j >= n) continue;
      const px = i * r.hs - r.half, pz = j * r.hs - r.half, d = Math.hypot(px - x, pz - z) / rad; if (d > 1.55) continue;
      const k = j * n + i, nz = 0.8 + 0.4 * vnoise(px * 0.4, pz * 0.4, 77);
      const bowl = d < 1 ? -depth * (1 - d * d) * nz : 0, rim = depth * 0.24 * Math.exp(-(((d - 1.12) / 0.2) ** 2)) * nz;
      r.height[k] += bowl + rim;
      if (scorch > 0) r.burnt[k] = Math.max(r.burnt[k], Math.round(255 * scorch * sat(1.5 - d)));
    }
    const kn = r.kn, dirt = scorch > 0.5 ? GROUND.ash.id : GROUND.dirt.id;
    for (let j = Math.floor(z - rad + r.half); j <= z + rad + r.half; j++) for (let i = Math.floor(x - rad + r.half); i <= x + rad + r.half; i++) {
      if (i < 0 || j < 0 || i >= kn || j >= kn) continue; const d = Math.hypot(i + 0.5 - r.half - x, j + 0.5 - r.half - z) / rad;
      if (d < 0.75 + 0.3 * hash2(i, j, 3) && r.kind[j * kn + i] !== GROUND.void.id && r.kind[j * kn + i] !== GROUND.lava.id) r.kind[j * kn + i] = dirt;
    }
  }
  crater(x: number, z: number, rad: number, depth: number, scorch = 0) {
    this.carve(this.r, x, z, rad, depth, scorch); this.st.craters.push([+x.toFixed(2), +z.toFixed(2), +rad.toFixed(2), +depth.toFixed(2), scorch]);
    const m = rad * 1.6 + 2; this.R.updateGround(x - m, z - m, x + m, z + m, { height: true, kind: true, fire: true }); this.P.groundChanged(); this.navDirty(x - m, z - m, x + m, z + m);
    this.r.forTrees(x, z, rad * 1.1, (t) => { if (Math.hypot(this.r.trees.x[t] - x, this.r.trees.z[t] - z) < rad * 1.1) this.fellTree(t, x, z, 5); });
  }
  /** Raise a rough wall/ridge of earth between two points (stone magic). */
  raise(ax: number, az: number, bx: number, bz: number, width: number, h: number) {
    const r = this.r, n = r.hn, R = width * 1.4;
    for (let j = Math.floor((Math.min(az, bz) - R + r.half) / r.hs); j <= Math.ceil((Math.max(az, bz) + R + r.half) / r.hs); j++) for (let i = Math.floor((Math.min(ax, bx) - R + r.half) / r.hs); i <= Math.ceil((Math.max(ax, bx) + R + r.half) / r.hs); i++) {
      if (i < 0 || j < 0 || i >= n || j >= n) continue; const px = i * r.hs - r.half, pz = j * r.hs - r.half; const dx = bx - ax, dz = bz - az, t = sat(((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz)); const d = Math.hypot(px - ax - dx * t, pz - az - dz * t); if (d < width) r.height[j * n + i] += h * smooth(width, width * 0.35, d) * (0.75 + 0.5 * hash2(i, j, 9));
    }
    const m = width + 4; this.R.updateGround(Math.min(ax, bx) - m, Math.min(az, bz) - m, Math.max(ax, bx) + m, Math.max(az, bz) + m, { height: true }); this.P.groundChanged(); this.navDirty(Math.min(ax, bx) - m, Math.min(az, bz) - m, Math.max(ax, bx) + m, Math.max(az, bz) + m);
  }
  /** somewhere the ground has to be walked over again. Small squares, one at a time: two houses going up at opposite ends of the world are two squares, not the world */
  navDirty(x0: number, z0: number, x1: number, z1: number) {
    const S = 56, Q = this.navQ; if (x1 - x0 > S || z1 - z0 > S) { const nx = Math.ceil((x1 - x0) / S), nz = Math.ceil((z1 - z0) / S), w = (x1 - x0) / nx, d = (z1 - z0) / nz; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) this.navDirty(x0 + i * w, z0 + j * d, x0 + (i + 1) * w, z0 + (j + 1) * d); return; }
    for (const q of Q) { const a = Math.min(q[0], x0), b = Math.min(q[1], z0), c = Math.max(q[2], x1), e = Math.max(q[3], z1); if (c - a <= S && e - b <= S) { q[0] = a; q[1] = b; q[2] = c; q[3] = e; return; } } if (!Q.length) this.navT = 0; Q.push([x0, z0, x1, z1]);
  }
  private walkOver(r: Realm) { const n = this.navQ.shift(); if (n) r.bakeNav(n[0] - 1, n[1] - 1, n[2] + 1, n[3] + 1); }

  // ------------------------------------------------------------------ structures
  private ex: [number, number, number] = [0, 0, 0]; private ct: [number, number, number] = [0, 0, 0];
  /** Damage a part. dir pushes the rubble. Returns true if it broke. */
  hitPart(i: number, dmg: number, dx = 0, dz = 0, force = 4, hot = 0): boolean {
    const p = this.r.parts; if (p.flags[i] & (F.DEAD | F.FIXED)) return false;
    p.hp[i] -= dmg; if (p.hp[i] > 0) return false;
    this.kill(i, dx, dz, force, hot); return true;
  }
  kill(i: number, dx: number, dz: number, force: number, hot = 0, whole = false) {
    const r = this.r, p = r.parts; if (p.flags[i] & (F.DEAD | F.FIXED)) return;
    p.flags[i] |= F.DEAD; this.st.dead.push(i); this.R.hidePart(i); this.P.removeStatic(i); this.parts.delete(i);
    r.centre(i, this.ct); r.halfExt(i, this.ex); const [cx, cy, cz] = this.ct, [hx, hy, hz] = this.ex;
    const sx = p.scl[i * 3], sy = p.scl[i * 3 + 1], sz = p.scl[i * 3 + 2], mat = p.col[i * 4 + 3], color = (p.col[i * 4] << 16) | (p.col[i * 4 + 1] << 8) | p.col[i * 4 + 2], sh = p.shape[i];
    const q: [number, number, number, number] = [p.quat[i * 4], p.quat[i * 4 + 1], p.quat[i * 4 + 2], p.quat[i * 4 + 3]];
    const vol = sx * sy * sz; const den = MAT_BY_ID[mat].burn > 0.4 ? 0.7 : 2;
    if (sh === SHAPE_ID.cloth || vol < 0.01) { /* cloth just tears away */ }
    else if (whole) this.P.spawnDebris({ shape: sh, x: cx, y: cy, z: cz, q, sx, sy, sz, color, mat, vx: dx * force * 0.3, vy: 0.2, vz: dz * force * 0.3, spin: 0.35, density: den, hot });
    else {
      // split along the longest axes
      const n = clamp(Math.round(Math.cbrt(vol) * 2.2), 1, 7), ax = [sx, sy, sz], m = ax.indexOf(Math.max(...ax));
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n - 0.5, l: [number, number, number] = [0, 0, 0]; l[m] = t * ax[m]; const w = [l[0], l[1], l[2]];
        const [qx, qy, qz, qw] = q, tx = 2 * (qy * w[2] - qz * w[1]), ty = 2 * (qz * w[0] - qx * w[2]), tz = 2 * (qx * w[1] - qy * w[0]);
        const ox = w[0] + qw * tx + qy * tz - qz * ty, oy = w[1] + qw * ty + qz * tx - qx * tz, oz = w[2] + qw * tz + qx * ty - qy * tx;
        const d = [sx, sy, sz].map((v) => Math.min(v, 1.7) * (0.55 + Math.random() * 0.4)); d[m] = Math.min(ax[m] / n, 1.8) * 0.9;
        this.P.spawnDebris({ shape: Math.random() < 0.35 && den > 1 ? SHAPE_ID.rock : SHAPE_ID.box, x: cx + ox, y: cy + oy, z: cz + oz, q, sx: d[0], sy: d[1], sz: d[2], color, mat, vx: dx * force * (0.5 + Math.random()) + (Math.random() - 0.5) * 2, vy: 1 + Math.random() * force * 0.45, vz: dz * force * (0.5 + Math.random()) + (Math.random() - 0.5) * 2, density: den, hot });
      }
    }
    r.lights = r.lights.filter((l) => l.part !== i);
    this.onCollapse(cx, cy, cz, Math.cbrt(vol), mat); this.onPartDead(i);
    this.navDirty(cx - hx - 1, cz - hz - 1, cx + hx + 1, cz + hz + 1);
    // whatever rested on it may come down
    const top = cy + hy;
    r.forAll(cx, cz, Math.max(hx, hz) + 9, (j) => { const o = r.box(j), B = r.boxes; if (Math.abs(B[o] - cx) >= B[o + 3] + hx || Math.abs(B[o + 2] - cz) >= B[o + 5] + hz) return; const b = B[o + 1] - B[o + 4]; if (b > cy - hy + 0.3 && b < top + 0.6) this.fallQ.push({ i: j, t: 0.06 + Math.random() * 0.16 }); });
  }
  private supported(i: number): boolean {
    const r = this.r, p = r.parts, c: [number, number, number] = [0, 0, 0], e: [number, number, number] = [0, 0, 0]; r.centre(i, c); r.halfExt(i, e);
    const b = c[1] - e[1]; if (r.h(c[0], c[2]) > b - 0.7) return true;
    let sup = 0, seen = 0;
    r.forAll(c[0], c[2], Math.max(e[0], e[2]) + 9, (j) => {
      if (j === i) return; const o = r.box(j), B = r.boxes, x = B[o], z = B[o + 2], hx = B[o + 3], hz = B[o + 5], lo = B[o + 1] - B[o + 4], hi = B[o + 1] + B[o + 4]; if (lo > b - 0.12 || hi < b - 0.45) return;
      if (p.scl[j * 3 + 1] * p.scl[j * 3] * p.scl[j * 3 + 2] < 0.03) return;
      const ox = Math.min(c[0] + e[0], x + hx) - Math.max(c[0] - e[0], x - hx), oz = Math.min(c[2] + e[2], z + hz) - Math.max(c[2] - e[2], z - hz);
      if (ox > 0 && oz > 0) { sup += ox * oz; seen |= x < c[0] ? 1 : 2; seen |= z < c[2] ? 4 : 8; }
    });
    const area = 4 * e[0] * e[2]; // a wide roof needs something under more than one side
    return area < 9 ? sup > 0 : sup > 0.4 && ((seen & 3) === 3 || (seen & 12) === 12 || sup > area * 0.3);
  }
  private waveQ: { i: number; dmg: number; dx: number; dz: number; hot: number; t: number }[] = [];
  private strike(h: { i: number; dmg: number; dx: number; dz: number; hot: number }) { if (!this.hitPart(h.i, h.dmg, h.dx, h.dz, 6, h.hot) && h.hot > 0) this.ignitePart(h.i); }
  /** Spherical explosion / slam damage to structures and trees. */
  blast(x: number, y: number, z: number, rad: number, dmg: number, hot = 0) {
    const r = this.r, hits: { i: number; dmg: number; dx: number; dz: number; hot: number; t: number }[] = [];
    r.forAll(x, z, rad + 9, (i) => { const o = r.box(i), B = r.boxes, X = B[o] - x, Z = B[o + 2] - z, dx = Math.max(0, Math.abs(X) - B[o + 3]), dy = Math.max(0, Math.abs(B[o + 1] - y) - B[o + 4]), dz = Math.max(0, Math.abs(Z) - B[o + 5]), d = Math.hypot(dx, dy, dz); if (d < rad) { const l = Math.hypot(X, Z) || 1; hits.push({ i, dmg: dmg * (1 - (d / rad) * 0.7), dx: X / l, dz: Z / l, hot, t: d }); } });
    // the shock travels outwards: what is nearest breaks now, the rest over the next moments, never a whole house in one frame
    hits.sort((a, b) => a.t - b.t); hits.forEach((h, k) => { if (k < 14) this.strike(h); else { h.t = Math.max(h.t / 45, ((k - 14) / 14) * 0.016); this.waveQ.push(h); } });
    r.forTrees(x, z, rad, (t) => { const d = Math.hypot(r.trees.x[t] - x, r.trees.z[t] - z); if (d < rad && r.trees.state[t] < 2) { if (dmg * (1 - d / rad) > 45 * r.trees.s[t]) this.fellTree(t, x, z, 5); else if (hot > 0) this.igniteTree(t); } });
    this.P.blast(x, y, z, rad * 1.6, dmg * 0.12);
  }
  fellTree(t: number, x: number, z: number, force: number) {
    const T = this.r.trees; if (T.state[t] === 2) return; const [rad, h] = TREE_DIM[TREE_KINDS[T.kind[t]]], burnt = T.state[t] === 1;
    T.state[t] = 2; this.st.trees.push([t, 2]); this.trees.delete(t); this.R.treesChanged(); const s = T.s[t], dx = T.x[t] - x, dz = T.z[t] - z, l = Math.hypot(dx, dz) || 1;
    if (rad > 0) { const n = 3, H = (h * s * 0.62) / n; for (let k = 0; k < n; k++) this.P.spawnDebris({ shape: SHAPE_ID.cyl, x: T.x[t], y: T.y[t] + H * (k + 0.55), z: T.z[t], sx: rad * 1.7 * s * (1 - k * 0.2), sy: H, sz: rad * 1.7 * s * (1 - k * 0.2), color: burnt ? 0x1c1a19 : 0x5a3d28, mat: burnt ? MATS.char.id : MATS.bark.id, vx: (dx / l) * force * (0.4 + k * 0.5), vy: 1, vz: (dz / l) * force * (0.4 + k * 0.5), spin: 0.5, density: 0.6 }); }
    this.navDirty(T.x[t] - 3, T.z[t] - 3, T.x[t] + 3, T.z[t] + 3); this.onTreeDead(t, burnt);
  }

  // ------------------------------------------------------------------ fire
  igniteGround(x: number, z: number, rad = 1.2, strength = 1) {
    const r = this.r; for (let a = -rad; a <= rad; a += r.hs) for (let b = -rad; b <= rad; b += r.hs) if (a * a + b * b <= rad * rad + 0.1) this.igniteCell(r.hidx(x + a, z + b), strength);
    r.forTrees(x, z, rad + 1, (t) => { if (Math.hypot(r.trees.x[t] - x, r.trees.z[t] - z) < rad + 0.8) this.igniteTree(t); });
  }
  private cellPos(k: number): [number, number] { return [(k % this.r.hn) * this.r.hs - this.r.half, Math.floor(k / this.r.hn) * this.r.hs - this.r.half]; }
  private igniteCell(k: number, strength = 1) {
    const r = this.r; if (this.active.has(k) || this.active.size > 2600 || r.burnt[k] > 150) return; const [x, z] = this.cellPos(k); if (r.height[k] < r.water[k] + 0.05) return;
    const g = r.ground(x, z), b = g.burn * (1 - this.wet * 0.85); if (b < 0.04 && strength < 1.5) return; this.active.add(k); this.fuel.set(k, 3 + b * 13 * (0.6 + 0.8 * Math.random())); r.flame[k] = Math.round(70 * strength); this.dirtyFire(x, z);
  }
  ignitePart(i: number) { const p = this.r.parts; if (p.flags[i] & (F.DEAD | F.FIXED) || this.parts.has(i) || this.parts.size > 420) return; const b = MAT_BY_ID[p.col[i * 4 + 3]].burn * (1 - this.wet * 0.6); if (b < 0.2) return; this.parts.set(i, { t: 0, fuel: 9 + Math.cbrt(p.scl[i * 3] * p.scl[i * 3 + 1] * p.scl[i * 3 + 2]) * 9 }); }
  igniteTree(t: number) { if (this.r.trees.state[t] !== 0 || this.trees.has(t) || this.trees.size > 160 || Math.random() < this.wet * 0.8) return; if (TREE_KINDS[this.r.trees.kind[t]] === 'giant' && Math.random() < 0.8) return; this.trees.set(t, 0); }
  private dirtyFire(x: number, z: number) { const f = this.fireRect; this.fireRect = f ? [Math.min(f[0], x), Math.min(f[1], z), Math.max(f[2], x), Math.max(f[3], z)] : [x, z, x, z]; }
  /** Throw water: kills flames within rad. Returns how much was put out. */
  douse(x: number, z: number, rad: number): number {
    let n = 0; const r = this.r, c: [number, number, number] = [0, 0, 0];
    for (const k of this.active) { const [cx, cz] = this.cellPos(k); if (Math.hypot(cx - x, cz - z) < rad) { r.flame[k] = 0; this.active.delete(k); this.fuel.delete(k); r.burnt[k] = Math.max(r.burnt[k], 60); this.dirtyFire(cx, cz); n++; } }
    for (const i of this.parts.keys()) { r.centre(i, c); if (Math.hypot(c[0] - x, c[2] - z) < rad + 1.5) { this.parts.delete(i); n += 2; } }
    for (const t of this.trees.keys()) if (Math.hypot(r.trees.x[t] - x, r.trees.z[t] - z) < rad + 1) { this.trees.delete(t); n++; }
    return n;
  }
  get burning() { return this.active.size + this.parts.size * 2 + this.trees.size; }
  /** Nearest flame to a point, or null. */
  nearest(x: number, z: number, rad: number): { x: number; z: number; d: number } | null {
    let b: { x: number; z: number; d: number } | null = null; const c: [number, number, number] = [0, 0, 0]; const t = (X: number, Z: number) => { const d = Math.hypot(X - x, Z - z); if (d < rad && (!b || d < b.d)) b = { x: X, z: Z, d }; };
    let n = 0; for (const i of this.parts.keys()) { if (++n > 60) break; this.r.centre(i, c); t(c[0], c[2]); } n = 0; for (const k of this.active) { if (++n > 500) break; const [X, Z] = this.cellPos(k); t(X, Z); } return b;
  }
  /** flame intensity at a point 0..1 (for burning whoever stands there) */
  heat(x: number, z: number) { return this.r.flame[this.r.hidx(x, z)] / 255; }

  update(dt: number, env: { rain: number; wet: number; wind: number; dir: number }, emit: (x: number, y: number, z: number, size: number) => void) {
    this.wet = env.wet; const r = this.r, p = r.parts;
    // the rest of a blast, then falling pieces
    if (this.waveQ.length) { const q = this.waveQ; this.waveQ = []; for (const h of q) if ((h.t -= dt) > 0) this.waveQ.push(h); else this.strike(h); }
    if (this.fallQ.length) { const q = this.fallQ; this.fallQ = []; const done = new Set<number>(); for (const f of q) { f.t -= dt; if (f.t > 0) { this.fallQ.push(f); continue; } if (done.has(f.i) || p.flags[f.i] & (F.DEAD | F.FIXED)) continue; done.add(f.i); if (!this.supported(f.i)) this.kill(f.i, 0, 0, 0.5, this.parts.has(f.i) ? 1 : 0, true); } }
    if (this.navQ.length && (this.navT += dt) > 0.5) { this.navT = this.navQ.length > 1 ? 0.4 : 0; this.walkOver(r); }
    const c: [number, number, number] = [0, 0, 0], e: [number, number, number] = [0, 0, 0];
    this.acc += dt;
    if (this.acc > 0.22) {
      const h = this.acc; this.acc = 0; const wx = Math.cos(env.dir) * env.wind, wz = Math.sin(env.dir) * env.wind, n = r.hn; const ig: number[] = [];
      for (const k of this.active) {
        const f = (this.fuel.get(k) ?? 0) - h * (1 + env.rain * 7); this.fuel.set(k, f); const [x, z] = this.cellPos(k);
        const target = f > 1.5 ? 255 : 90; r.flame[k] = clamp(r.flame[k] + (target - r.flame[k]) * 0.25 - env.rain * 70 * h, 0, 255); r.burnt[k] = Math.min(255, r.burnt[k] + h * 38); this.dirtyFire(x, z);
        if (f <= 0 || (env.rain > 0.35 && Math.random() < env.rain * h * 0.8)) { r.flame[k] = 0; this.active.delete(k); this.fuel.delete(k); r.burnt[k] = Math.max(r.burnt[k], 190); continue; }
        const s = r.flame[k] / 255; if (s < 0.35) continue;
        for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { if (!a && !b) continue; const q = k + a * n + b; if (q < 0 || q >= n * n || this.active.has(q) || r.burnt[q] > 150) continue; const g = r.ground(x + b * r.hs, z + a * r.hs).burn; const wd = 1 + 2.6 * (b * wx + a * wz) / Math.hypot(a, b); if (Math.random() < h * 0.17 * s * g * Math.max(0.12, wd) * (1 - this.wet * 0.9)) ig.push(q); }
        if (Math.random() < h * 0.5 * s) r.forTrees(x, z, 2.2, (t) => { if (Math.random() < 0.35) this.igniteTree(t); });
        if (Math.random() < h * 0.7 * s) r.forAll(x, z, 2, (i) => { r.centre(i, c); r.halfExt(i, e); if (Math.abs(c[0] - x) < e[0] + 1.2 && Math.abs(c[2] - z) < e[2] + 1.2 && c[1] - e[1] < r.height[k] + 2.5 && Math.random() < 0.2) this.ignitePart(i); });
      }
      for (const k of ig) this.igniteCell(k);
      for (const [i, f] of this.parts) {
        if (p.flags[i] & F.DEAD) { this.parts.delete(i); continue; } f.t += h * (1 - env.rain * 0.4); r.centre(i, c); r.halfExt(i, e);
        if (env.rain > 0.4 && Math.random() < env.rain * h * 0.35) { this.parts.delete(i); continue; }
        if (f.t > f.fuel * 0.5 && f.t - h <= f.fuel * 0.5) this.R.charPart(i);
        if (f.t > f.fuel) { this.kill(i, 0, 0, 1, 1); continue; }
        if (f.t > 1.5 && Math.random() < h * 0.75) { const x = c[0], y = c[1], z = c[2]; const E: [number, number, number] = [...e]; const q: number[] = []; r.forAll(x, z, Math.max(e[0], e[2]) + 3, (j) => { if (j === i || this.parts.has(j)) return; r.centre(j, c); r.halfExt(j, e); if (Math.abs(c[0] - x) < e[0] + E[0] + 0.7 && Math.abs(c[2] - z) < e[2] + E[2] + 0.7 && Math.abs(c[1] - y) < e[1] + E[1] + 1) q.push(j); }); if (q.length) { this.ignitePart(q[Math.floor(Math.random() * q.length)]); if (Math.random() < 0.5) this.ignitePart(q[Math.floor(Math.random() * q.length)]); } if (y - E[1] < r.h(x, z) + 1.5 && Math.random() < 0.3) this.igniteGround(x + (Math.random() - 0.5) * 3, z + (Math.random() - 0.5) * 3, 0.9); }
      }
      for (const [t, v] of this.trees) { const nv = v + h * (1 - env.rain * 0.7); this.trees.set(t, nv); if (env.rain > 0.4 && Math.random() < env.rain * h * 0.4) { this.trees.delete(t); continue; } if (nv > 9) { r.trees.state[t] = 1; this.st.trees.push([t, 1]); this.trees.delete(t); this.R.treesChanged(); if (Math.random() < 0.3) this.fellTree(t, r.trees.x[t] + Math.random() - 0.5, r.trees.z[t] + Math.random() - 0.5, 1.5); continue; } if (nv > 2 && Math.random() < h * 0.5) { const a = env.dir + (Math.random() - 0.5) * 2.4, d = 1.5 + Math.random() * 5; this.igniteGround(r.trees.x[t] + Math.cos(a) * d, r.trees.z[t] + Math.sin(a) * d, 0.9); r.forTrees(r.trees.x[t], r.trees.z[t], 6, (q) => { if (Math.random() < 0.16) this.igniteTree(q); }); } }
      if (this.fireRect) { const f = this.fireRect; this.fireRect = null; this.R.updateGround(f[0] - 2, f[1] - 2, f[2] + 2, f[3] + 2, { fire: true }); }
    }
    // visible flames
    const cam = this.R.cam; const near = (x: number, z: number) => Math.abs(x - cam.x) < 55 && Math.abs(z - cam.z) < 55;
    for (const [i, f] of this.parts) { if (Math.random() > dt * 9 * Math.min(1, f.t)) continue; r.centre(i, c); if (!near(c[0], c[2])) continue; r.halfExt(i, e); emit(c[0] + (Math.random() - 0.5) * 2 * e[0], c[1] + (Math.random() - 0.1) * e[1], c[2] + (Math.random() - 0.5) * 2 * e[2], 1); }
    for (const [t, v] of this.trees) { if (!near(r.trees.x[t], r.trees.z[t]) || Math.random() > dt * 26) continue; const H = TREE_DIM[TREE_KINDS[r.trees.kind[t]]][1] * r.trees.s[t] * Math.min(1, v / 4 + 0.2); const w = H * 0.24; emit(r.trees.x[t] + (Math.random() - 0.5) * 2 * w, r.trees.y[t] + (0.3 + Math.random() * 0.7) * H, r.trees.z[t] + (Math.random() - 0.5) * 2 * w, 1.4); }
  }
  /** where fire stands right now, nearest first enough: (x, y, z, size) for up to n flames */
  tongues(x: number, z: number, reach: number, n: number, cb: (x: number, y: number, z: number, s: number, seed: number) => void) {
    const r = this.r, p = r.parts, c: [number, number, number] = [0, 0, 0], e: [number, number, number] = [0, 0, 0]; let k = 0;
    for (const [i, f] of this.parts) { if (k > n * 0.55) break; r.centre(i, c); if (Math.abs(c[0] - x) > reach || Math.abs(c[2] - z) > reach) continue; r.halfExt(i, e); const m = Math.min(5, 1 + Math.round((e[0] + e[2]) * 0.9)), up = Math.min(1, f.t / 2); for (let j = 0; j < m; j++) { const a = ((i * 7 + j * 31) % 17) / 17 - 0.5, b = ((i * 13 + j * 11) % 19) / 19 - 0.5; cb(c[0] + a * 2 * e[0], c[1] + (((i + j * 5) % 7) / 7 - 0.3) * e[1] * 1.3, c[2] + b * 2 * e[2], (0.7 + ((i * 5 + j) % 9) / 11) * up, i * 3 + j); k++; } }
    for (const q of this.active) { if (k > n) break; const fl = r.flame[q]; if (fl < 40) continue; const [X, Z] = this.cellPos(q); if (Math.abs(X - x) > reach || Math.abs(Z - z) > reach) continue; const m = r.hs > 1.5 ? 2 : 1; for (let j = 0; j < m; j++) { const a = ((q * 7 + j * 29) % 23) / 23 - 0.5, b = ((q * 11 + j * 17) % 29) / 29 - 0.5, px = X + a * r.hs, pz = Z + b * r.hs; cb(px, r.h(px, pz), pz, (0.25 + ((q * 3 + j) % 13) / 15) * (fl / 255), q + j * 7); k++; } }
    for (const [t, v] of this.trees) { if (Math.abs(r.trees.x[t] - x) > reach || Math.abs(r.trees.z[t] - z) > reach) continue; const H = TREE_DIM[TREE_KINDS[r.trees.kind[t]]][1] * r.trees.s[t], g = Math.min(1, v / 4); for (let j = 0; j < 14; j++) { const u = ((t * 3 + j * 5) % 14) / 14; if (u > g + 0.1) continue; const a = j * 2.4 + t, R = H * 0.2 * (1.1 - Math.abs(u - 0.4)); cb(r.trees.x[t] + Math.cos(a) * R, r.trees.y[t] + H * (0.25 + u * 0.7), r.trees.z[t] + Math.sin(a) * R, 1.1 + (j % 3) * 0.3, t * 5 + j); } }
    void p;
  }
  /** Damage that happened while nobody was looking (sacked towns). */
  scar(r: Realm, parts: number[], chance: number) {
    const s = this.states.get(r.id) ?? { dead: [], craters: [], burnt: [], trees: [] }; this.states.set(r.id, s); const p = r.parts, here = this.r === r; let n = 0;
    for (const i of parts) { const b = MAT_BY_ID[p.col[i * 4 + 3]].burn; if (b < 0.2 || p.flags[i] & (F.DEAD | F.FIXED) || Math.random() > chance * b) continue; p.flags[i] |= F.DEAD; s.dead.push(i); n++; if (here) { this.R.hidePart(i); this.P.removeStatic(i); } }
    if (n) r.lights = r.lights.filter((l) => l.part < 0 || !(p.flags[l.part] & F.DEAD)); return n;
  }
  /** taken down on purpose, or by the years: no noise, no rubble, and nobody will put it back */
  take(r: Realm, from: number, to: number, chance = 1) { const p = r.parts, here = this.r === r, s = this.states.get(r.id); let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; const out = new Set<number>(); for (let i = from; i < to; i++) { if (Math.random() > chance) continue; out.add(i); if (p.flags[i] & F.DEAD) continue; p.flags[i] |= F.DEAD; if (here) { this.R.hidePart(i); this.P.removeStatic(i); this.parts.delete(i); } const x = p.pos[i * 3], z = p.pos[i * 3 + 2], w = Math.max(p.scl[i * 3], p.scl[i * 3 + 2]); x0 = Math.min(x0, x - w); z0 = Math.min(z0, z - w); x1 = Math.max(x1, x + w); z1 = Math.max(z1, z + w); } if (s) s.dead = s.dead.filter((i) => !out.has(i)); r.lights = r.lights.filter((l) => l.part < 0 || !out.has(l.part)); if (x1 > x0) { if (here) this.navDirty(x0, z0, x1, z1); else r.bakeNav(x0, z0, x1, z1); } }
  /** Townsfolk put things back up. Lowest pieces first, so walls precede roofs. */
  repair(r: Realm, x: number, z: number, rad: number, max: number, here: boolean) {
    const s = this.states.get(r.id); if (!s?.dead.length) return 0; const p = r.parts, c = s.dead.filter((i) => Math.hypot(p.pos[i * 3] - x, p.pos[i * 3 + 2] - z) < rad).sort((a, b) => p.pos[a * 3 + 1] - p.pos[b * 3 + 1]).slice(0, max); if (!c.length) return 0; const set = new Set(c); s.dead = s.dead.filter((i) => !set.has(i));
    for (const i of c) { p.flags[i] &= ~F.DEAD; const v = Math.max(0.2, Math.cbrt(p.scl[i * 3] * p.scl[i * 3 + 1] * p.scl[i * 3 + 2])); p.hp[i] = MAT_BY_ID[p.col[i * 4 + 3]].hp * v; if (here) this.R.showPart(i); if (here) this.navDirty(p.pos[i * 3] - 4, p.pos[i * 3 + 2] - 4, p.pos[i * 3] + 4, p.pos[i * 3 + 2] + 4); } return c.length;
  }
  /** Slow regrowth, called once per game hour. */
  regrow() {
    const r = this.r, b = r.burnt, n = r.hn; let x0 = n, z0 = n, x1 = -1, z1 = -1; for (let i = 0; i < b.length; i++) if (b[i] > 0 && !r.flame[i]) { b[i] = Math.max(0, b[i] - 5); const x = i % n, z = (i - x) / n; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; z1 = z; }
    if (x1 >= 0) this.R.updateGround(x0 * r.hs - r.half, z0 * r.hs - r.half, x1 * r.hs - r.half, z1 * r.hs - r.half, { fire: true });
  }
  /** Up to n light sources that summarise nearby fires. */
  lights(x: number, z: number, n: number, t: number): { x: number; y: number; z: number; r: number; g: number; b: number; power: number; radius: number }[] {
    const g = new Map<number, [number, number, number, number]>(), c: [number, number, number] = [0, 0, 0]; const add = (X: number, Y: number, Z: number, w: number) => { if (Math.abs(X - x) > 60 || Math.abs(Z - z) > 60) return; const k = Math.floor(X / 9) * 1000 + Math.floor(Z / 9), e = g.get(k); if (e) { e[0] += X * w; e[1] += Y * w; e[2] += Z * w; e[3] += w; } else g.set(k, [X * w, Y * w, Z * w, w]); };
    for (const k of this.active) if (this.r.flame[k] > 60) { const [X, Z] = this.cellPos(k); add(X, this.r.height[k] + 1, Z, 1); }
    for (const i of this.parts.keys()) { this.r.centre(i, c); add(c[0], c[1] + 0.6, c[2], 1.5); } for (const i of this.trees.keys()) add(this.r.trees.x[i], this.r.trees.y[i] + 4, this.r.trees.z[i], 2.5);
    return [...g.values()].sort((a, b) => b[3] - a[3]).slice(0, n).map((e, i) => { const f = 0.82 + 0.18 * Math.sin(t * 11 + i * 2.1) * Math.sin(t * 7.3 + i); return { x: e[0] / e[3], y: e[1] / e[3] + 0.8, z: e[2] / e[3], r: 1, g: 0.42, b: 0.12, power: lerp(0.9, 2.2, sat(e[3] / 14)) * f, radius: lerp(9, 20, sat(e[3] / 16)) }; });
  }
}
