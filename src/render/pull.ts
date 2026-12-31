// Nothing is sent to the card twice. Shapes, parts, trees and strokes live in textures, and a draw call is only a list
// of what can be seen this frame: each entry names a small block of vertices and the thing it belongs to.
import * as THREE from 'three';

/** Numbers kept in a texture. Rows that change are sent again on the next flush, and nothing else is. */
export class Table {
  tex: THREE.DataTexture; private lo = 1e9; private hi = -1; rows: number;
  constructor(private gl: THREE.WebGLRenderer, readonly width: number, rows: number, readonly data: Float32Array | Uint32Array) {
    this.rows = rows; const f = data instanceof Float32Array; this.tex = new THREE.DataTexture(data as any, width, rows, f ? THREE.RGBAFormat : THREE.RGBAIntegerFormat, f ? THREE.FloatType : THREE.UnsignedIntType); if (!f) this.tex.internalFormat = 'RGBA32UI';
    this.tex.minFilter = this.tex.magFilter = THREE.NearestFilter; this.tex.generateMipmaps = false; this.tex.unpackAlignment = 4; this.tex.needsUpdate = true; gl.initTexture(this.tex);
  }
  touch(row: number, to = row) { if (row < this.lo) this.lo = row; if (to > this.hi) this.hi = to; }
  flush() {
    if (this.hi < 0) return; const gl = this.gl.getContext() as WebGL2RenderingContext, t = (this.gl.properties.get(this.tex) as any).__webglTexture, f = this.data instanceof Float32Array, a = this.lo, n = Math.min(this.rows - 1, this.hi) - a + 1; this.lo = 1e9; this.hi = -1; if (!t || n <= 0) return;
    this.gl.state.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, a, this.width, n, f ? gl.RGBA : gl.RGBA_INTEGER, f ? gl.FLOAT : gl.UNSIGNED_INT, this.data, a * this.width * 4);
  }
  dispose() { this.tex.dispose(); }
}

/** What to draw: one number per block. `verts` vertices are repeated for every entry. */
export class List {
  a: Uint32Array; n = 0; geo = new THREE.InstancedBufferGeometry();
  constructor(verts: number, index: Uint16Array | null, cap = 1024) {
    const v = new Uint16Array(verts); for (let i = 0; i < verts; i++) v[i] = i; this.geo.setAttribute('aV', new THREE.BufferAttribute(v, 1)); if (index) this.geo.setIndex(new THREE.BufferAttribute(index, 1)); else this.geo.setDrawRange(0, verts);
    this.a = new Uint32Array(cap); this.bind(); this.geo.instanceCount = 0;
  }
  private bind() { this.geo.setAttribute('iL', new THREE.InstancedBufferAttribute(this.a, 1).setUsage(THREE.DynamicDrawUsage)); }
  private grow() { const b = new Uint32Array(this.a.length * 2); b.set(this.a); this.geo.dispose(); this.a = b; this.bind(); }
  push(v: number) { if (this.n === this.a.length) this.grow(); this.a[this.n++] = v; }
  /** a run of consecutive blocks for one owner: owner in the low bits, block above them */
  run(low: number, from: number, to: number, unit: number) { for (let m = from; m < to; m++) { if (this.n === this.a.length) this.grow(); this.a[this.n++] = low + m * unit; } }
  flush() { this.geo.instanceCount = this.n; if (!this.n) return; const t = this.geo.attributes.iL as THREE.InstancedBufferAttribute; t.clearUpdateRanges(); t.addUpdateRange(0, this.n); t.needsUpdate = true; }
}

/** The six planes of a view, and quick tests against them. */
export class View {
  p = new Float64Array(24);
  from(m: THREE.Matrix4) {
    const e = m.elements, p = this.p, row = (k: number, s: number, o: number) => { const a = e[3] + s * e[k], b = e[7] + s * e[4 + k], c = e[11] + s * e[8 + k], d = e[15] + s * e[12 + k], l = 1 / (Math.hypot(a, b, c) || 1); p[o] = a * l; p[o + 1] = b * l; p[o + 2] = c * l; p[o + 3] = d * l; };
    row(0, 1, 0); row(0, -1, 4); row(1, 1, 8); row(1, -1, 12); row(2, 1, 16); row(2, -1, 20); return this;
  }
  ball(x: number, y: number, z: number, r: number) { const p = this.p; for (let i = 0; i < 24; i += 4) if (p[i] * x + p[i + 1] * y + p[i + 2] * z + p[i + 3] < -r) return false; return true; }
  /** 0 outside, 1 crossing the edge, 2 wholly inside */
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) {
    const p = this.p; let all = 2; for (let i = 0; i < 24; i += 4) { const a = p[i], b = p[i + 1], c = p[i + 2], d = p[i + 3]; if ((a > 0 ? x1 : x0) * a + (b > 0 ? y1 : y0) * b + (c > 0 ? z1 : z0) * c + d < 0) return 0; if ((a > 0 ? x0 : x1) * a + (b > 0 ? y0 : y1) * b + (c > 0 ? z0 : z1) * c + d < 0) all = 1; } return all;
  }
}

/** octahedral normal, twelve bits a side, in one number */
export function packN24(x: number, y: number, z: number) {
  const l = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1; let a = x / l, b = y / l; if (z < 0) { const u = (1 - Math.abs(b)) * (a >= 0 ? 1 : -1), v = (1 - Math.abs(a)) * (b >= 0 ? 1 : -1); a = u; b = v; }
  return Math.round((a * 0.5 + 0.5) * 4095) * 4096 + Math.round((b * 0.5 + 0.5) * 4095);
}
export const BLOCK = 64; // strokes in a block
/** a block of strokes: six corners each */
export function strokeList(cap: number) {
  const ix = new Uint16Array(BLOCK * 12); for (let i = 0; i < BLOCK; i++) { const b = i * 6; ix.set([b, b + 1, b + 2, b + 2, b + 1, b + 3, b + 2, b + 3, b + 4, b + 4, b + 3, b + 5], i * 12); }
  return new List(BLOCK * 6, ix, cap);
}
