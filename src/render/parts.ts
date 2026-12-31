// Everything built, and everything with a body: boxes, roofs, columns, limbs. One table holds the parts, another the shapes.
import * as THREE from 'three';
import { MATS } from '../world/materials';
import { F, Realm, SHAPE_ID, SHAPES } from '../world/realm';
import { unitShapes } from './geometry';
import { List, packN24, Table, View } from './pull';

export const TRI = 12; // triangles in a piece of a shape
export const PV = TRI * 3;
const PART = 262144; // a list entry is part + piece * PART
export const DYN = 512; // flag bit: moves, so it skips weathering and cutaway
const PW = 1024, PER = PW / 4;
export const partList = (cap: number) => new List(PV, null, cap);

/** All shapes cut into pieces of twelve triangles, with coarser versions for what is small on screen. */
export class Shapes {
  tab: Table; at: [number, number][][] = [];
  constructor(gl: THREE.WebGLRenderer) {
    const fine = unitShapes(), coarse = unitShapes(true), mid: number[] = []; let pieces = 0;
    const add = (g: THREE.BufferGeometry): [number, number] => { const p = g.attributes.position, n = g.attributes.normal, from = pieces, c = Math.ceil(p.count / PV) * PV; for (let i = 0; i < c; i++) { const k = Math.min(i, p.count - 1); mid.push(p.getX(k), p.getY(k), p.getZ(k), packN24(n.getX(k), n.getY(k), n.getZ(k))); } pieces += c / PV; return [from, pieces]; };
    SHAPES.forEach((_s, i) => { const a = add(fine[i]); this.at.push([a, coarse[i] === fine[i] || coarse[i].attributes.position.count >= fine[i].attributes.position.count ? a : add(coarse[i])]); });
    const rows = Math.ceil(mid.length / 4 / 1024), d = new Float32Array(1024 * rows * 4); d.set(mid); this.tab = new Table(gl, 1024, rows, d);
  }
}
const put = (d: Float32Array, i: number, x: number, y: number, z: number, id: number, sx: number, sy: number, sz: number, fl: number, qx: number, qy: number, qz: number, qw: number, rgb: number, mat: number) => { const o = i * 16; d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = id; d[o + 4] = sx; d[o + 5] = sy; d[o + 6] = sz; d[o + 7] = fl; d[o + 8] = qx; d[o + 9] = qy; d[o + 10] = qz; d[o + 11] = qw; d[o + 12] = rgb; d[o + 13] = mat; };

interface Cell { ids: number[]; x0: number; y0: number; z0: number; x1: number; y1: number; z1: number }
const CS = 16;
/** The world that stands still. */
export class StaticParts {
  tab!: Table; private cells = new Map<number, Cell>(); private ball = new Float32Array(0); private size = new Float32Array(0); private n = 0; private r!: Realm; shown = 0;
  constructor(private gl: THREE.WebGLRenderer, private shapes: Shapes) {}
  set(r: Realm) { this.r = r; this.cells.clear(); this.n = 0; this.alloc(r.parts.n + 2048); this.added(0); }
  private alloc(cap: number) { const rows = Math.ceil(cap / PER), d = new Float32Array(PW * rows * 4), b = new Float32Array(rows * PER * 4), s = new Float32Array(rows * PER); if (this.tab && this.n) { d.set(this.tab.data as Float32Array); b.set(this.ball); s.set(this.size); } this.tab?.dispose(); this.ball = b; this.size = s; this.tab = new Table(this.gl, PW, rows, d); }
  /** parts from this index on are new */
  added(from: number) {
    const p = this.r.parts; if (p.n > this.size.length) this.alloc(Math.ceil(p.n * 1.25) + 1024); for (let i = from; i < p.n; i++) this.write(i); this.n = p.n;
  }
  private write(i: number) {
    const p = this.r.parts, a = i * 3, q = i * 4, x = p.pos[a], y = p.pos[a + 1], z = p.pos[a + 2], sx = p.scl[a], sy = p.scl[a + 1], sz = p.scl[a + 2], sh = p.shape[i], Q = p.quat;
    put(this.tab.data as Float32Array, i, x, y, z, p.bld[i], sx, sy, sz, (p.flags[i] & 127) | (sh << 10), Q[q], Q[q + 1], Q[q + 2], Q[q + 3], (p.col[q] << 16) | (p.col[q + 1] << 8) | p.col[q + 2], p.col[q + 3]); this.tab.touch((i / PER) | 0);
    // the middle of the part, turned with it. Lean, sway and spin are inside the margin
    const spin = p.flags[i] & F.SPIN, h = spin ? 0 : sy / 2, ax = Q[q], ay = Q[q + 1], az = Q[q + 2], aw = Q[q + 3]; const cx = x + 2 * (ax * ay - aw * az) * h, cy = y + (1 - 2 * (ax * ax + az * az)) * h, cz = z + 2 * (ay * az + aw * ax) * h, R = Math.hypot(sx, spin ? sy * 2 : sy, sz) / 2 + 0.2 + (sh === SHAPE_ID.cloth ? 0.7 : 0);
    const b = this.ball; b[q] = cx; b[q + 1] = cy; b[q + 2] = cz; b[q + 3] = p.flags[i] & F.DEAD ? -1 : R; this.size[i] = Math.max(sx, sy, sz);
    const k = (Math.floor(cz / CS) + 500) * 1000 + Math.floor(cx / CS) + 500; let c = this.cells.get(k); if (!c) this.cells.set(k, (c = { ids: [], x0: 1e9, y0: 1e9, z0: 1e9, x1: -1e9, y1: -1e9, z1: -1e9 })); c.ids.push(i); c.x0 = Math.min(c.x0, cx - R); c.y0 = Math.min(c.y0, cy - R); c.z0 = Math.min(c.z0, cz - R); c.x1 = Math.max(c.x1, cx + R); c.y1 = Math.max(c.y1, cy + R); c.z1 = Math.max(c.z1, cz + R);
  }
  hide(i: number) { this.ball[i * 4 + 3] = -1; }
  show(i: number) { const p = this.r.parts, a = i * 3; this.ball[i * 4 + 3] = Math.hypot(p.scl[a], p.scl[a + 1], p.scl[a + 2]) + 0.9; }
  recolor(i: number) { const p = this.r.parts, q = i * 4; (this.tab.data as Float32Array)[i * 16 + 12] = (p.col[q] << 16) | (p.col[q + 1] << 8) | p.col[q + 2]; this.tab.touch((i / PER) | 0); }

  /** Fill the lists with what a view can see. px: size of a pixel one metre away. small: shrink limit in pixels. */
  see(v: View, o: { fx: number; fz: number; ex: number; ey: number; ez: number; far: number; px: number; small: number; solid: List; cloth: List | null; cut?: List; hide?: { x: number; y: number; z: number; r: number; inside: number }; shadow?: boolean }) {
    const p = this.r.parts, B = this.ball, S = this.size, at = this.shapes.at, H = o.hide; let shown = 0; let hx = 0, hy = 0, hz = 0, hl = 0; if (H && H.r > 0) { hx = H.x - o.ex; hy = H.y + 1 - o.ey; hz = H.z - o.ez; hl = Math.hypot(hx, hy, hz) || 1; hx /= hl; hy /= hl; hz /= hl; }
    for (const c of this.cells.values()) {
      const dx = Math.max(c.x0 - o.fx, 0, o.fx - c.x1), dz = Math.max(c.z0 - o.fz, 0, o.fz - c.z1), d = Math.hypot(dx, dz); if (d > o.far) continue; const w = v.box(c.x0, c.y0, c.z0, c.x1, c.y1, c.z1); if (!w) continue;
      const least = o.shadow ? 0.12 : d < 60 ? 0 : (d - 60) * 0.024;
      for (const i of c.ids) {
        const q = i * 4, R = B[q + 3], s = S[i]; if (R < 0 || s < least) continue; const x = B[q], y = B[q + 1], z = B[q + 2]; if (w === 1 && !v.ball(x, y, z, R)) continue;
        const sh = p.shape[i]; if (o.shadow) { if (p.flags[i] & F.GHOST) continue; const m = at[sh][s < 2.2 ? 1 : 0]; (sh === SHAPE_ID.cloth && o.cloth ? o.cloth : o.solid).run(i, m[0], m[1], PART); shown++; continue; }
        const ax = x - o.ex, ay = y - o.ey, az = z - o.ez, e = Math.sqrt(ax * ax + ay * ay + az * az), pix = s / (Math.max(1, e) * o.px); if (pix < o.small) continue; const m = at[sh][pix < 90 ? 1 : 0]; let L = o.solid;
        if (sh === SHAPE_ID.cloth) { if (!o.cloth) continue; L = o.cloth; } else if (H && o.cut) { if (H.inside && p.bld[i] === H.inside) L = o.cut; else if (H.r > 0 && y + R > H.y + 0.35) { const t = ax * hx + ay * hy + az * hz; if (t - R < hl - 1.1) { const k = Math.max(0, e * e - t * t); if (k < (H.r + R) * (H.r + R)) L = o.cut; } } }
        L.run(i, m[0], m[1], PART); shown++;
      }
    }
    this.shown = shown;
  }
}

/** Parts that move: people, beasts, rubble, arrows. Written afresh every frame into one of three tables, so the card is never kept waiting. */
export class DynBatch {
  private ring: Table[] = []; private data: Float32Array; private k = 0; n = 0; list: List; tex: THREE.IUniform = { value: null }; lo = [0, 0, 0]; hi = [0, 0, 0]; private sh: Uint8Array;
  constructor(gl: THREE.WebGLRenderer, private shapes: Shapes, private cap = 4096) { this.data = new Float32Array(cap * 16); for (let i = 0; i < 3; i++) this.ring.push(new Table(gl, PW, Math.ceil(cap / PER), this.data)); this.tex.value = this.ring[0].tex; this.list = partList(4096); this.sh = new Uint8Array(cap); }
  begin() { this.n = 0; }
  /** centre-of-base position, size, quaternion, colour, material id. id = outline id (or ghost alpha). */
  push(shape: number, x: number, y: number, z: number, sx: number, sy: number, sz: number, qx: number, qy: number, qz: number, qw: number, color: number, mat: number, id = 0, flags = 0) { if (this.n >= this.cap) return; this.sh[this.n] = shape; put(this.data, this.n++, x, y, z, id, sx, sy, sz, flags | DYN | (shape << 10), qx, qy, qz, qw, color & 0xffffff, mat); }
  /** eye and pixel size pick how round things need to be */
  flush(ex: number, ey: number, ez: number, px: number) {
    const L = this.list, d = this.data, lo = this.lo, hi = this.hi; L.n = 0; lo.fill(1e9); hi.fill(-1e9);
    for (let i = 0; i < this.n; i++) { const o = i * 16, s = Math.max(d[o + 4], d[o + 5], d[o + 6]), e = Math.hypot(d[o] - ex, d[o + 1] - ey, d[o + 2] - ez), m = this.shapes.at[this.sh[i]][s / (Math.max(1, e) * px) < 44 ? 1 : 0]; L.run(i, m[0], m[1], PART); for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], d[o + k] - s); hi[k] = Math.max(hi[k], d[o + k] + s); } }
    L.flush(); if (!this.n) return; this.k = (this.k + 1) % 3; const t = this.ring[this.k]; t.touch(0, ((this.n - 1) / PER) | 0); t.flush(); this.tex.value = t.tex;
  }
}
void MATS;
