// Local A* over the 1 m navigation grid, with line-of-sight smoothing. Budgeted per frame by the caller.
import { Realm } from '../world/realm';
const DX = [1, -1, 0, 0, 1, 1, -1, -1], DZ = [0, 0, 1, -1, 1, -1, 1, -1];
let g = new Float32Array(0), from = new Int32Array(0), stamp = new Uint32Array(0), cur = 0;
const heapF: number[] = [], heapK: number[] = [];
const push = (f: number, k: number) => { let i = heapF.length; heapF.push(f); heapK.push(k); while (i > 0) { const p = (i - 1) >> 1; if (heapF[p] <= f) break; heapF[i] = heapF[p]; heapK[i] = heapK[p]; i = p; } heapF[i] = f; heapK[i] = k; };
const pop = () => { const r = heapK[0], f = heapF.pop()!, k = heapK.pop()!; const n = heapF.length; if (n) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && heapF[c + 1] < heapF[c]) c++; if (heapF[c] >= f) break; heapF[i] = heapF[c]; heapK[i] = heapK[c]; i = c; } heapF[i] = f; heapK[i] = k; } return r; };
export function lineFree(r: Realm, ax: number, az: number, bx: number, bz: number): boolean { const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 0.7); for (let i = 1; i < n; i++) { const t = i / n; if (r.navAt(ax + (bx - ax) * t, az + (bz - az) * t) === 1) return false; } return true; }
export function findPath(r: Realm, ax: number, az: number, bx: number, bz: number, maxNodes = 2600): [number, number][] | null {
  if (lineFree(r, ax, az, bx, bz)) return [[bx, bz]];
  const n = r.kn, H = r.half; if (g.length !== n * n) { g = new Float32Array(n * n); from = new Int32Array(n * n); stamp = new Uint32Array(n * n); cur = 0; }
  cur++; heapF.length = heapK.length = 0; const s = r.kidx(ax, az); let e = r.kidx(bx, bz);
  if (r.nav[e] === 1) { let bd = 99, be = -1; const ex = e % n, ez = (e / n) | 0; for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) { const x = ex + i, z = ez + j; if (x < 0 || z < 0 || x >= n || z >= n || r.nav[z * n + x] === 1) continue; const d = i * i + j * j; if (d < bd) { bd = d; be = z * n + x; } } if (be < 0) return null; e = be; }
  const ex = e % n, ez = (e / n) | 0; g[s] = 0; from[s] = -1; stamp[s] = cur; push(0, s); let nodes = 0, best = s, bh = 1e9;
  while (heapF.length && nodes++ < maxNodes) {
    const k = pop(); if (k === e) { best = e; break; } const x = k % n, z = (k / n) | 0, h0 = Math.hypot(x - ex, z - ez); if (h0 < bh) { bh = h0; best = k; }
    for (let d = 0; d < 8; d++) { const nx = x + DX[d], nz = z + DZ[d]; if (nx < 1 || nz < 1 || nx >= n - 1 || nz >= n - 1) continue; const q = nz * n + nx; if (r.nav[q] === 1) continue; if (d > 3 && (r.nav[z * n + nx] === 1 || r.nav[nz * n + x] === 1)) continue; const c = g[k] + (d > 3 ? 1.414 : 1) * (r.nav[(nz - 1) * n + nx] === 1 || r.nav[(nz + 1) * n + nx] === 1 || r.nav[nz * n + nx - 1] === 1 || r.nav[nz * n + nx + 1] === 1 ? 1.5 : 1); if (stamp[q] !== cur || c < g[q]) { stamp[q] = cur; g[q] = c; from[q] = k; push(c + Math.hypot(nx - ex, nz - ez) * 1.08, q); } }
  }
  if (best === s) return null; const raw: [number, number][] = []; for (let k = best; k !== -1; k = from[k]) raw.push([(k % n) - H + 0.5, ((k / n) | 0) - H + 0.5]); raw.reverse(); if (best === e && r.nav[r.kidx(bx, bz)] !== 1) raw[raw.length - 1] = [bx, bz];
  const out: [number, number][] = []; let i = 0; while (i < raw.length - 1) { let j = Math.min(raw.length - 1, i + 14); while (j > i + 1 && !lineFree(r, raw[i][0], raw[i][1], raw[j][0], raw[j][1])) j--; out.push(raw[j]); i = j; } return out;
}
