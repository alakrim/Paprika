// Straw, shingles, ivy, grass and leaves, in blocks of sixty-four. Blocks nobody can see are never sent.
import * as THREE from 'three';
import { clamp, hypot2 } from '../core/math';
import { GROUND_BY_ID } from '../world/materials';
import { Realm, TREE_KINDS } from '../world/realm';
import { Dress } from './dress';
import { treeTemplates } from './flora';
import { BLOCK, List, packN24, strokeList, Table, View } from './pull';

// ====================================================================== what lies and grows on things
const DW = 1024, PER_ROW = DW / 2 / BLOCK, GROUP = 4, LOOK = 3.2; // blocks in a row, blocks thinned together, metres of a sorting cell
const FULL = GROUP * BLOCK;
/** Where the strokes of one chunk went. box: six numbers for each group. */
export interface Laid { d: Dress; row: number; rows: number; at: Int32Array; box: Float32Array; groups: number; sizes: Uint16Array }
export class DressPool {
  tab: Table; list = strokeList(2048); mirror = strokeList(1024); private free: [number, number][]; private f32 = new Float32Array(1); private u32 = new Uint32Array(this.f32.buffer); used = 0;
  constructor(gl: THREE.WebGLRenderer, private rows = 2048) { this.tab = new Table(gl, DW, rows, new Uint32Array(DW * rows * 4)); this.free = [[0, rows]]; }
  /** neighbours go into the same group; inside a group each block is an even thinning of the whole */
  *laying(d: Dress): Generator<void, Laid | null> {
    const n = d.count, groups = Math.ceil(n / FULL), rows = Math.max(1, Math.ceil((groups * GROUP) / PER_ROW)), slot = this.free.findIndex((f) => f[1] >= rows); if (slot < 0) return null; const s = this.free[slot], row = s[0]; s[0] += rows; s[1] -= rows; if (!s[1]) this.free.splice(slot, 1); this.used += rows;
    // sort by place, keeping the shuffled order inside each cell
    const N = 32, key = new Uint16Array(n), cnt = new Uint32Array(N * N + 1), kp = 1 / 400; for (let i = 0; i < n; i++) { const x = clamp(Math.floor((d.a[i * 4] * kp) / LOOK) + N / 2, 0, N - 1), z = clamp(Math.floor((d.a[i * 4 + 2] * kp) / LOOK) + N / 2, 0, N - 1); let k = 0; for (let b = 0; b < 5; b++) k |= (((x >> b) & 1) << (b * 2)) | (((z >> b) & 1) << (b * 2 + 1)); key[i] = k; cnt[k + 1]++; } for (let k = 0; k < N * N; k++) cnt[k + 1] += cnt[k];
    let done = false; try { yield; const at = new Int32Array(n), box = new Float32Array(groups * 6), sizes = new Uint16Array(groups); for (let g = 0; g < groups; g++) { box[g * 6] = box[g * 6 + 1] = box[g * 6 + 2] = 1e9; box[g * 6 + 3] = box[g * 6 + 4] = box[g * 6 + 5] = -1e9; }
    const D = this.tab.data as Uint32Array, base = row * DW * 4, [ox, oy, oz] = d.org; D.fill(0, base, base + rows * DW * 4); this.f32[0] = oy; const oyb = this.u32[0], oxz = ((Math.round(ox) & 0xffff) | (Math.round(oz) << 16)) >>> 0;
    for (let i = 0; i < n; i++) {
      if (i % 1500 === 1499) yield; const r = cnt[key[i]]++, g = (r / FULL) | 0, q = r % FULL, slotAt = g * FULL + (q % GROUP) * BLOCK + ((q / GROUP) | 0), a = i * 4, o = base + slotAt * 8; at[i] = slotAt; sizes[g]++;
      D[o] = ((d.a[a] & 0xffff) | (d.a[a + 1] << 16)) >>> 0; D[o + 1] = ((d.a[a + 2] & 0xffff) | (d.a[a + 3] << 16)) >>> 0; D[o + 2] = ((d.b[a] & 0xffff) | (d.b[a + 1] << 16)) >>> 0; D[o + 3] = ((d.b[a + 2] & 0xffff) | (d.b[a + 3] << 16)) >>> 0;
      D[o + 4] = (d.c[a] | (d.c[a + 1] << 8) | (d.c[a + 2] << 16) | (d.c[a + 3] << 24)) >>> 0; D[o + 5] = ((d.n[a] & 255) | ((d.n[a + 1] & 255) << 8) | ((d.n[a + 2] & 255) << 16) | (d.n[a + 3] << 24)) >>> 0; D[o + 6] = oyb; D[o + 7] = oxz;
      const x = ox + d.a[a] / 400, y = oy + d.a[a + 1] / 200, z = oz + d.a[a + 2] / 400, l = Math.max(Math.abs(d.b[a]), Math.abs(d.b[a + 1]), Math.abs(d.b[a + 2])) / 4000 + 0.35, b = g * 6; if (x - l < box[b]) box[b] = x - l; if (y - l < box[b + 1]) box[b + 1] = y - l; if (z - l < box[b + 2]) box[b + 2] = z - l; if (x + l > box[b + 3]) box[b + 3] = x + l; if (y + l > box[b + 4]) box[b + 4] = y + l; if (z + l > box[b + 5]) box[b + 5] = z + l;
    }
    this.tab.touch(row, row + rows - 1); done = true; return { d, row, rows, at, box, groups, sizes }; } finally { if (!done) this.give(row, rows); }
  }
  drop(l: Laid) { this.give(l.row, l.rows); }
  private give(row: number, rows: number) { this.used -= rows; this.free.push([row, rows]); this.free.sort((a, b) => a[0] - b[0]); for (let i = this.free.length - 1; i > 0; i--) if (this.free[i - 1][0] + this.free[i - 1][1] === this.free[i][0]) { this.free[i - 1][1] += this.free[i][1]; this.free.splice(i, 1); } }
  /** a stroke lost its width (its part is gone) or changed colour */
  redo(l: Laid, i: number) { const D = this.tab.data as Uint32Array, o = (l.row * DW + l.at[i] * 2) * 4, a = i * 4; D[o + 1] = ((l.d.a[a + 2] & 0xffff) | (l.d.a[a + 3] << 16)) >>> 0; D[o + 4] = (l.d.c[a] | (l.d.c[a + 1] << 8) | (l.d.c[a + 2] << 16) | (l.d.c[a + 3] << 24)) >>> 0; this.tab.touch(l.row + ((l.at[i] / (DW / 2)) | 0)); }
  /** far: how thinly, by distance from the eye */
  see(v: View, l: Laid, ex: number, ey: number, ez: number, k: number, L: List) {
    const B = l.box, first = l.row * PER_ROW; let shown = 0;
    for (let g = 0; g < l.groups; g++) {
      const b = g * 6; if (!v.box(B[b], B[b + 1], B[b + 2], B[b + 3], B[b + 4], B[b + 5])) continue; const x = Math.max(B[b] - ex, 0, ex - B[b + 3]), y = Math.max(B[b + 1] - ey, 0, ey - B[b + 4]), z = Math.max(B[b + 2] - ez, 0, ez - B[b + 5]), d = Math.sqrt(x * x + y * y + z * z);
      const f = (d < 32 ? 1 : d < 50 ? 0.62 : d < 78 ? 0.4 : 0.2) * k, m = clamp(Math.round(f * GROUP), 1, GROUP), w = m === GROUP ? 1 : 0.94 / Math.sqrt(m / GROUP) + 0.06, code = Math.round(w * 1024) * 1048576; for (let j = 0; j < m; j++) L.push(first + g * GROUP + j + code); shown += Math.min(l.sizes[g], m * BLOCK);
    }
    return shown;
  }
}

// ====================================================================== grass
const SIDE = 8, RINGS = [[1, 1], [2.1, 0.9], [5, 0.8]], TS = 4; // blades along a patch, spacing and count of each ring, metres in a tile
export class Lawn {
  list = strokeList(1024); rings = [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()]; private fine = new Uint8Array(0); private wide = new Uint8Array(0); private n = 0; private r!: Realm; blades = 0;
  set(r: Realm) { this.r = r; this.n = Math.ceil((2 * r.half) / TS); this.fine = new Uint8Array(this.n * this.n); this.wide = new Uint8Array(Math.ceil(this.n / 4) ** 2); this.redo(-r.half, -r.half, r.half, r.half); }
  /** which tiles can grow anything */
  redo(x0: number, z0: number, x1: number, z1: number) {
    const r = this.r, H = r.half, n = this.n, K = r.kn, a = clamp(Math.floor((x0 + H) / TS), 0, n - 1), b = clamp(Math.floor((z0 + H) / TS), 0, n - 1), c = clamp(Math.floor((x1 + H) / TS), 0, n - 1), d = clamp(Math.floor((z1 + H) / TS), 0, n - 1), W = Math.ceil(n / 4), G = GROUND_BY_ID.map((g) => (g.blades > 0 ? 1 : 0));
    for (let j = b; j <= d; j++) for (let i = a; i <= c; i++) { let v = 0; for (let q = 0; q < TS && !v; q++) { const o = Math.min(K - 1, j * TS + q) * K; for (let p = 0; p < TS; p++) if (G[r.kind[o + Math.min(K - 1, i * TS + p)]]) { v = 1; break; } } this.fine[j * n + i] = v; }
    for (let j = b >> 2; j <= d >> 2; j++) for (let i = a >> 2; i <= c >> 2; i++) { let v = 0; for (let q = 0; q < 4; q++) for (let p = 0; p < 4; p++) if (j * 4 + q < n && i * 4 + p < n) v |= this.fine[(j * 4 + q) * n + i * 4 + p]; this.wide[j * W + i] = v; }
  }
  private grows(x0: number, z0: number, x1: number, z1: number) { const H = this.r.half, big = x1 - x0 > 9, t = big ? TS * 4 : TS, n = big ? Math.ceil(this.n / 4) : this.n, m = big ? this.wide : this.fine, a = Math.max(0, Math.floor((x0 + H) / t)), b = Math.max(0, Math.floor((z0 + H) / t)), c = Math.min(n - 1, Math.floor((x1 + H) / t)), d = Math.min(n - 1, Math.floor((z1 + H) / t)); for (let j = b; j <= d; j++) for (let i = a; i <= c; i++) if (m[j * n + i]) return true; return false; }
  /** cx, cz: middle of the lawn. dist picks the spacing, thick how many blades. */
  see(v: View, cx: number, cz: number, dist: number, thick: number) {
    const L = this.list; L.n = 0; this.blades = 0; if (thick < 0.05) return; const s0 = (dist < 12 ? 0.085 : dist < 18 ? 0.115 : dist < 28 ? 0.16 : dist < 45 ? 0.28 : 0.5) / Math.sqrt(thick); let cut = 0;
    RINGS.forEach(([a, b], ring) => {
      const s = s0 * a, half = (210 * b * s0 * Math.sqrt(thick) * a) / 2, p = s * SIDE, i0 = Math.floor((cx - half) / p), i1 = Math.floor((cx + half) / p), j0 = Math.floor((cz - half) / p), j1 = Math.floor((cz + half) / p), inner = cut * 0.72; this.rings[ring].set(s, (half * 2) / s, cut, 0); cut = half;
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const x0 = i * p, z0 = j * p, x1 = x0 + p, z1 = z0 + p; if (x0 > cx - inner && x1 < cx + inner && z0 > cz - inner && z1 < cz + inner) continue; if (!this.grows(x0 - 0.8, z0 - 0.8, x1 + 0.8, z1 + 0.8)) continue;
        const h = this.r.h(x0 + p / 2, z0 + p / 2), e = p * 0.71 + 1.2 + (p > 4 ? p * 0.3 : 0); if (!v.ball(x0 + p / 2, h + 0.4, z0 + p / 2, e)) continue; L.push((i + 8192) | ((j + 8192) << 14) | (ring << 28)); this.blades += SIDE * SIDE;
      }
    });
  }
}

// ====================================================================== trees
const SHARE: [number, number][] = [[1, 1], [0.7, 1.12], [0.34, 1.65], [0.1, 2.9]]; // share of leaves, width
const WT = 48, WV = WT * 3; // triangles in a piece of timber
export const woodList = () => new List(WV, null, 512);
interface Kind { rad: number; top: number; leaf: { from: number; to: number }[]; wood: { all: [number, number]; heart: [number, number]; hull: [number, number] }[] }
export class Grove {
  strokes: Table; mesh: Table; trees!: Table; wood = woodList(); woodS = woodList(); woodM = woodList(); leaves = strokeList(2048); leavesM = strokeList(512); private kinds: Kind[][]; private balls: Float32Array; private r!: Realm; private state = new Uint8Array(0); private seen: [number, number][] = []; private which: Kind[] = []; leafN = 0;
  constructor(gl: THREE.WebGLRenderer) {
    const tt = treeTemplates(), st: number[][] = [], balls: number[] = [], vm: number[] = []; let pieces = 0;
    const wood = (g: THREE.BufferGeometry, aux: number): [number, number] => { const P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color, X = g.attributes.aux, from = pieces; let n = 0; const put = (i: number) => { const c = (q: number) => Math.round(clamp(q, 0, 1) * 255); vm.push(P.getX(i), P.getY(i), P.getZ(i), packN24(N.getX(i), N.getY(i), N.getZ(i)), (c(C.getX(i)) << 16) | (c(C.getY(i)) << 8) | c(C.getZ(i)), Math.round(C.getW(i) * 255), X.getX(i), 0); n++; }; let last = 0; for (let i = 0; i < P.count; i++) if (Math.round(X.getX(i)) === aux) put((last = i)); while (n % WV) put(last); pieces += n / WV; return [from, pieces]; };
    this.kinds = TREE_KINDS.map((k) => tt[k].map((t) => {
      const leaf = SHARE.map(([f, w]) => {
        const n = Math.max(Math.min(24, t.n), Math.round(t.n * f)), from = st.length / BLOCK, ids = Array.from({ length: n }, (_v, i) => i), S = t.strokes; // halve along the longest side until sixty-four are left
        const cut = (a: number[]) => { if (a.length <= BLOCK) { let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9; for (const i of a) for (const o of [0, 4]) { const q = i * 12 + o; x0 = Math.min(x0, S[q]); x1 = Math.max(x1, S[q]); y0 = Math.min(y0, S[q + 1]); y1 = Math.max(y1, S[q + 1]); z0 = Math.min(z0, S[q + 2]); z1 = Math.max(z1, S[q + 2]); } balls.push((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2 + 0.3); for (let j = 0; j < BLOCK; j++) { const s = a[j] === undefined ? new Array(12).fill(0) : Array.from(S.subarray(a[j] * 12, a[j] * 12 + 12)); s[3] *= w; st.push(s); } return; }
          const e = [0, 1, 2].map((c) => { let lo = 1e9, hi = -1e9; for (const i of a) { const q = S[i * 12 + c]; lo = Math.min(lo, q); hi = Math.max(hi, q); } return hi - lo; }), c = e.indexOf(Math.max(...e)); a.sort((p, q) => S[p * 12 + c] - S[q * 12 + c]); const m = Math.max(BLOCK, Math.ceil(a.length / BLOCK / 2) * BLOCK); cut(a.slice(0, m)); cut(a.slice(m)); };
        if (t.n) cut(ids); return { from, to: st.length / BLOCK };
      });
      return { rad: t.rad, top: t.top, leaf, wood: [t.hi, t.lo].map((g) => ({ all: wood(g, 0), heart: wood(g, 1), hull: wood(g, 2) })) };
    }));
    const rows = Math.ceil((st.length * 3) / 1023), d = new Float32Array(1023 * rows * 4); st.forEach((s, i) => d.set(s, i * 12)); this.strokes = new Table(gl, 1023, rows, d); this.balls = new Float32Array(balls); const vr = Math.ceil(vm.length / 4 / 1024), vd = new Float32Array(1024 * vr * 4); vd.set(vm); this.mesh = new Table(gl, 1024, vr, vd);
  }
  set(gl: THREE.WebGLRenderer, r: Realm) { this.r = r; this.trees?.dispose(); const T = r.trees, rows = Math.max(1, Math.ceil(T.n / 256)), d = new Float32Array(512 * rows * 4); for (let i = 0; i < T.n; i++) d.set([T.x[i], T.y[i], T.z[i], T.s[i], T.yaw[i], T.state[i], (i * 0.618034) % 1, 0], i * 8); this.trees = new Table(gl, 512, rows, d); this.state = Uint8Array.from(T.state.slice(0, T.n) as ArrayLike<number>); this.which = Array.from({ length: T.n }, (_v, i) => this.pick(i)); }
  /** burnt and fallen trees */
  sync() { const T = this.r.trees; for (let i = 0; i < T.n; i++) if (T.state[i] !== this.state[i]) { this.state[i] = T.state[i]; (this.trees.data as Float32Array)[i * 8 + 5] = T.state[i]; this.trees.touch(i >> 8); } }
  private pick(t: number) { const v = this.kinds[this.r.trees.kind[t]]; return v[Math.floor(((Math.sin(t * 12.9898) * 43758.5453) % 1 + 1) % 1 * v.length) % v.length]; }
  private kind(t: number) { return this.which[t]; }
  /** what one view sees of these trees */
  see(v: View, near: number[], ex: number, ey: number, ez: number, q: number, px: number, far: number, small: boolean) {
    const T = this.r.trees, n0 = 40 * (0.6 + 0.4 * q), n1 = 105 * (0.5 + 0.5 * q), W = small ? this.woodM : this.wood, L = small ? this.leavesM : this.leaves, B = this.balls; W.n = L.n = 0;
    // nearest first, so that what stands behind is refused early
    const seen = this.seen; seen.length = 0; for (const t of near) { const k = this.kind(t), s = T.s[t], cy = T.y[t] + k.top * s * 0.5; if (!v.ball(T.x[t], cy, T.z[t], Math.hypot(k.rad, k.top * 0.5) * s)) continue; const e = Math.hypot(T.x[t] - ex, T.y[t] + 3 - ey, T.z[t] - ez); if (e <= far || T.kind[t] === 7) seen.push([e, t]); }
    seen.sort((a, b) => a[0] - b[0]);
    for (const [e, t] of seen) {
      const k = this.kind(t), s = T.s[t], x = T.x[t], y = T.y[t], z = T.z[t], R = Math.hypot(k.rad, k.top * 0.5) * s, cy = y + k.top * s * 0.5;
      const d = e / Math.max(0.7, Math.sqrt(s)) / (T.kind[t] === 7 ? 2.2 : 1), w = k.wood[(small ? d * 2.5 : d) < n0 * 1.2 ? 0 : 1], bare = T.state[t] > 0; W.run(t, w.all[0], w.all[1], 65536); if (bare) continue; W.run(t, w.heart[0], w.heart[1], 65536);
      const lod = small ? (d < n0 * 0.5 ? 2 : 3) : d < n0 ? (q > 0.85 ? 0 : q > 0.5 ? 1 : 2) : d < n1 ? 2 : 3, b = k.leaf[lod]; if ((R * 2) / (e * px) < 3) continue;
      // a tree that is only partly in view is cut block by block
      let whole = true; const p = v.p; for (let i = 0; i < 24; i += 4) if (p[i] * x + p[i + 1] * cy + p[i + 2] * z + p[i + 3] < R) { whole = false; break; }
      if (whole) L.run(t, b.from, b.to, 65536); else { const c = Math.cos(T.yaw[t]) * s, S = Math.sin(T.yaw[t]) * s; for (let m = b.from; m < b.to; m++) { const o = m * 4, bx = B[o], bz = B[o + 2]; if (v.ball(x + bx * c + bz * S, y + B[o + 1] * s, z - bx * S + bz * c, B[o + 3] * s + 0.5)) L.push(t + m * 65536); } }
    }
    if (!small) this.leafN = L.n * BLOCK;
  }
  /** what throws a shadow around a place */
  shade(near: number[], x: number, z: number, r: number) { const T = this.r.trees, W = this.woodS; W.n = 0; for (const t of near) { if (hypot2(T.x[t] - x, T.z[t] - z) > r + 4) continue; const w = this.kind(t).wood[1]; W.run(t, w.all[0], w.all[1], 65536); if (!T.state[t]) W.run(t, w.hull[0], w.hull[1], 65536); } }
}
