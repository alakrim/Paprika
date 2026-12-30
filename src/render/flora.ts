// Trees. Curved timber you can see through, a dark ragged heart, and thousands of leaf, needle and twig strokes.
// Strokes are shuffled, so drawing the first quarter at twice the width is already a good distant tree.
import * as THREE from 'three';
import { clamp, lerp, Rng, sat, TAU } from '../core/math';
import { MATS, MatName } from '../world/materials';
import type { TreeKind } from '../world/realm';

export const PROF = { blade: 0, line: 1, leaf: 2, straw: 3 } as const;
export interface TreeTemplate { hi: THREE.BufferGeometry; lo: THREE.BufferGeometry; strokes: Float32Array; n: number; rad: number; top: number }
type P3 = [number, number, number];
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const ch = (c: number) => [((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255];
export const jitC = (c: number, r: Rng, k = 0.2) => { const m = 1 + r.range(-k, k), w = r.range(-k, k) * 0.35, f = (v: number) => clamp(Math.round(v), 0, 255); return (f(((c >> 16) & 255) * (m + w)) << 16) | (f(((c >> 8) & 255) * m) << 8) | f((c & 255) * (m - w)); };
const mixC = (a: number, b: number, t: number) => { const A = ch(a), B = ch(b), f = (i: number) => Math.round(lerp(A[i], B[i], t) * 255); return (f(0) << 16) | (f(1) << 8) | f(2); };
export const packN = (x: number, y: number, z: number) => { const s = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1; let a = x / s, b = y / s; if (z < 0) { const t = a; a = (1 - Math.abs(b)) * (t >= 0 ? 1 : -1); b = (1 - Math.abs(t)) * (b >= 0 ? 1 : -1); } return Math.round((a * 0.5 + 0.5) * 255) * 256 + Math.round((b * 0.5 + 0.5) * 255); };

interface Geo { p: number[]; n: number[]; c: number[]; x: number[] }
const geo = (): Geo => ({ p: [], n: [], c: [], x: [] });

class TB {
  hi = geo(); lo = geo(); s: number[][] = []; mid = V(0, 0, 0);
  constructor(public r: Rng) {}
  private tri(g: Geo, a: THREE.Vector3[], n: THREE.Vector3[], col: number[], mat: number, aux: number) { for (let i = 0; i < 3; i++) { g.p.push(a[i].x, a[i].y, a[i].z); g.n.push(n[i].x, n[i].y, n[i].z); g.c.push(col[0], col[1], col[2], mat / 255); g.x.push(aux); } }
  /** smooth tapering limb through points */
  limb(pts: THREE.Vector3[], r0: number, r1: number, color: number, mat: MatName = 'bark', seg = 7, flare = 0, lo = false) {
    const cv = new THREE.CatmullRomCurve3(pts), col = ch(color), M = MATS[mat].id; const L = cv.getLength();
    for (const [g, sg, st] of [[this.hi, seg, clamp(Math.round(L / 0.8), 2, 9)], [this.lo, 4, 2]] as const) {
      if (g === this.lo && !lo) continue; const rings: { p: THREE.Vector3[]; n: THREE.Vector3[] }[] = []; let ref = V(1, 0, 0.2);
      for (let i = 0; i <= st; i++) { const t = i / st, c = cv.getPoint(t), d = cv.getTangent(t); const a = V(0, 0, 0).crossVectors(d, ref).normalize(), b = V(0, 0, 0).crossVectors(a, d); ref = b; const rr = lerp(r0, r1, t ** 0.85) * (1 + flare * Math.max(0, 1 - t * 5) ** 2); const P: THREE.Vector3[] = [], N: THREE.Vector3[] = []; for (let k = 0; k <= sg; k++) { const q = (k / sg) * TAU, n = V(0, 0, 0).addScaledVector(a, Math.cos(q)).addScaledVector(b, Math.sin(q)); const lump = 1 + (flare ? 0.18 * Math.max(0, 1 - t * 4) * Math.sin(q * 4 + 1) : 0) + 0.07 * Math.sin(q * 3 + t * 9); N.push(n); P.push(c.clone().addScaledVector(n, rr * lump)); } rings.push({ p: P, n: N }); }
      for (let i = 0; i < st; i++) for (let k = 0; k < sg; k++) { const A = rings[i], B = rings[i + 1]; this.tri(g, [A.p[k], A.p[k + 1], B.p[k + 1]], [A.n[k], A.n[k + 1], B.n[k + 1]], col, M, 0); this.tri(g, [A.p[k], B.p[k + 1], B.p[k]], [A.n[k], B.n[k + 1], B.n[k]], col, M, 0); }
    }
    return cv;
  }
  /** the unlit inside of a crown (aux 1) and what casts its shadow (aux 2) */
  heart(c: THREE.Vector3, s: P3, color: number, mat: MatName = 'leaf', shadow = 1.45) {
    for (const [g, det, k, aux] of [[this.hi, 1, 1, 1], [this.lo, 0, 1.15, 1], [this.hi, 0, shadow * 1.1, 2], [this.lo, 0, shadow * 1.1, 2]] as const) { const q = new THREE.IcosahedronGeometry(1, det).attributes.position, col = ch(color), M = MATS[mat].id; const at = (i: number) => { const d = V(q.getX(i), q.getY(i), q.getZ(i)); const m = 0.84 + 0.30 * Math.sin(d.x * 5.1 + c.x * 3 + d.y * 3.3) * Math.sin(d.z * 4.7 + c.z * 2 + d.y * 2.1); return { p: V(c.x + d.x * s[0] * m * k, c.y + d.y * s[1] * m * k, c.z + d.z * s[2] * m * k), n: V(d.x / s[0], d.y / s[1], d.z / s[2]).normalize() }; }; for (let i = 0; i < q.count; i += 3) { const a = at(i), b = at(i + 1), e = at(i + 2); this.tri(g, [a.p, b.p, e.p], [a.n, b.n, e.n], col, M, aux); } }
  }
  stroke(a: THREE.Vector3, b: THREE.Vector3, w: number, color: number, n: THREE.Vector3, prof: number, occ: number, flex: number, glow = 0) { const c = ch(color); this.s.push([a.x, a.y, a.z, w, b.x, b.y, b.z, packN(n.x, n.y, n.z), c[0], c[1], c[2], prof + 4 * Math.round(sat(occ) * 63) + 256 * Math.round(sat(flex) * 63) + 16384 * Math.round(sat(glow) * 3)]); }
  /** leaves of one bough: thick at the rim, sparse inside, darker below */
  leaves(c: THREE.Vector3, s: P3, n: number, o: { dark: number; col: number; lit: number; len?: number; w?: number; droop?: number; out?: number }) {
    const r = this.r, len = o.len ?? 0.27, w = o.w ?? 0.095;
    for (let i = 0; i < n; i++) {
      const u = r.range(-0.75, 1), a = r.range(0, TAU), q = Math.sqrt(1 - Math.min(1, u * u)), k = 0.72 + 0.46 * Math.pow(r.next(), 0.7); const d = V(Math.cos(a) * q, u, Math.sin(a) * q); const lump = 0.84 + 0.30 * Math.sin(d.x * 5.1 + c.x * 3 + d.y * 3.3) * Math.sin(d.z * 4.7 + c.z * 2 + d.y * 2.1);
      const p = V(c.x + d.x * s[0] * k * lump, c.y + d.y * s[1] * k * lump, c.z + d.z * s[2] * k * lump); const wh = p.clone().sub(this.mid).normalize(); const nn = d.clone().multiplyScalar(0.6).add(wh.multiplyScalar(0.5)).add(V(r.range(-0.35, 0.35), 0.15, r.range(-0.35, 0.35))).normalize();
      const dir = d.clone().multiplyScalar(o.out ?? 0.55).add(V(r.range(-0.8, 0.8), r.range(-0.6, 0.5) - (o.droop ?? 0.25), r.range(-0.8, 0.8))).normalize(); const L = len * r.range(0.6, 1.25); const li = sat((k - 0.72) * 1.7 * (0.55 + 0.45 * u) + r.range(-0.15, 0.2));
      this.stroke(p, p.clone().addScaledVector(dir, L), w * r.range(0.75, 1.2), jitC(li > 0.5 ? mixC(o.col, o.lit, (li - 0.5) * 2) : mixC(o.dark, o.col, li * 2), r, 0.16), nn, PROF.leaf, 0.22 + 0.78 * sat((k - 0.66) * 2) * (0.62 + 0.38 * u), 0.75);
    }
  }
  done(): TreeTemplate {
    const mk = (g: Geo) => { const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(g.p, 3)); b.setAttribute('normal', new THREE.Float32BufferAttribute(g.n, 3)); b.setAttribute('color', new THREE.Float32BufferAttribute(g.c, 4)); b.setAttribute('aux', new THREE.Float32BufferAttribute(g.x, 1)); return b; };
    this.r.shuffle(this.s); const f = new Float32Array(this.s.length * 12); let rad = 1, top = 1; this.s.forEach((q, i) => { f.set(q, i * 12); rad = Math.max(rad, Math.hypot(q[4], q[6])); top = Math.max(top, q[5]); }); return { hi: mk(this.hi), lo: mk(this.lo), strokes: f, n: this.s.length, rad, top };
  }
}

type Fn = (t: TB) => void;
function bend(r: Rng, a: THREE.Vector3, b: THREE.Vector3, k: number, n = 3) { const o: THREE.Vector3[] = [a.clone()]; for (let i = 1; i < n; i++) { const t = i / n; o.push(a.clone().lerp(b, t).add(V(r.range(-k, k), r.range(-k, k) * 0.4, r.range(-k, k)))); } o.push(b.clone()); return o; }
function roots(t: TB, n: number, R: number, rad: number, col: number, mat: MatName = 'bark') { for (let i = 0; i < n; i++) { const a = (i / n) * TAU + t.r.range(-0.3, 0.3), L = R * t.r.range(0.7, 1.25); t.limb([V(Math.cos(a) * rad * 0.5, rad * 1.1, Math.sin(a) * rad * 0.5), V(Math.cos(a + 0.12) * L * 0.55, rad * 0.35, Math.sin(a + 0.12) * L * 0.55), V(Math.cos(a) * L, -0.18, Math.sin(a) * L)], rad * 0.48, rad * 0.12, col, mat, 5); } }

const pine: Fn = (t) => {
  const r = t.r, H = 9.4, lean = V(r.range(-0.35, 0.35), H, r.range(-0.35, 0.35)), wood = 0x4a3728; const cv = t.limb([V(0, -0.5, 0), V(lean.x * 0.15, H * 0.35, lean.z * 0.1), V(lean.x * 0.6, H * 0.7, lean.z * 0.6), lean], 0.30, 0.03, wood, 'bark', 7, 0.9, true); roots(t, 4, 0.9, 0.3, wood);
  const lv = 13; t.mid = V(0, 3, 0);
  for (let l = 0; l < lv; l++) {
    const u = l / (lv - 1), y = lerp(1.7, H - 0.35, u ** 0.92), c = cv.getPoint(clamp((y + 0.5) / (H + 0.5), 0, 1)), R = lerp(2.75, 0.35, u ** 0.85) * r.range(0.82, 1.14), n = Math.round(lerp(6.5, 3.5, u)); const a0 = r.range(0, TAU);
    for (let i = 0; i < n; i++) {
      if (r.chance(0.07)) continue; const a = a0 + (i / n) * TAU + r.range(-0.28, 0.28), L = R * r.range(0.62, 1.12), dr = lerp(0.34, 0.05, u), d = V(Math.cos(a), 0, Math.sin(a)), sd = V(-d.z, 0, d.x); const at = (q: number) => c.clone().addScaledVector(d, L * q).add(V(0, -L * dr * q + L * 0.16 * q * q * q, 0));
      t.stroke(at(0), at(0.55), 0.06, wood, V(0, 1, 0), PROF.line, 0.25, 0.2); t.stroke(at(0.55), at(1), 0.04, wood, V(0, 1, 0), PROF.blade, 0.4, 0.4);
      const m = Math.round(10 + L * 15); for (let k = 0; k < m; k++) { const q = lerp(0.16, 1.0, (k + r.next()) / m), s = k % 2 ? 1 : -1, p = at(q); const ln = r.range(0.32, 0.56) * (1.12 - q * 0.45); const e = p.clone().addScaledVector(sd, s * ln * r.range(0.45, 0.85)).addScaledVector(d, ln * r.range(0.35, 0.85)).add(V(0, r.range(-0.24, 0.05) * (1.4 - u), 0)); const li = sat(q * 0.8 + u * 0.25 + r.range(-0.2, 0.2)); t.stroke(p, e, r.range(0.05, 0.085), jitC(mixC(0x1f3229, li > 0.8 ? 0x7d9a7c : 0x4b6e5c, li), r, 0.16), V(d.x * 0.6, 0.75, d.z * 0.6).normalize(), PROF.blade, 0.2 + 0.8 * q, 0.35); }
    }
  }
  for (let i = 0; i < 26; i++) { const p = lean.clone().add(V(0, -i * 0.045, 0)), a = r.range(0, TAU); t.stroke(p, p.clone().add(V(Math.cos(a) * 0.24, 0.16, Math.sin(a) * 0.24)), 0.05, 0x5c7f68, V(0, 1, 0), PROF.blade, 1, 0.4); }
  for (let i = 0; i < 5; i++) { const u = i / 5, y = lerp(2.5, 7.9, u), R = lerp(1.35, 0.36, u); t.heart(V(lean.x * u * 0.7, y, lean.z * u * 0.7), [R, 1.05, R], 0x18281f, 'needle', 1.5); }
};

interface Broad { h: number; spread: number; limbs: number; per: number; trunk: number; r0: number; dark: number; col: number; lit: number; mat?: MatName; heart: number; len?: number; w?: number; droop?: number; clump?: number; twist?: number }
const broad = (o: Broad): Fn => (t) => {
  const r = t.r, mat = o.mat ?? 'bark', fork = V(r.range(-0.4, 0.4), o.h * r.range(0.30, 0.38), r.range(-0.4, 0.4)), tw = o.twist ?? 0.18; t.limb([V(0, -0.5, 0), V(fork.x * 0.2 + r.range(-tw, tw), fork.y * 0.45, fork.z * 0.2 + r.range(-tw, tw)), fork], o.r0, o.r0 * 0.68, o.trunk, mat, 9, 0.75, true); roots(t, 5, o.r0 * 3.6, o.r0, o.trunk, mat); t.mid = V(fork.x, o.h * 0.5, fork.z);
  const boughs: { c: THREE.Vector3; s: number }[] = []; const lead = V(fork.x + r.range(-0.5, 0.5), o.h * 0.92, fork.z + r.range(-0.5, 0.5)); const lc = t.limb(bend(r, fork, lead, 0.35), o.r0 * 0.6, 0.05, o.trunk, mat, 6, 0, true); boughs.push({ c: lead, s: 0.95 }, { c: lc.getPoint(0.62).add(V(0.2, 0, 0.1)), s: 1.05 });
  for (let i = 0; i < o.limbs; i++) {
    const a = (i / o.limbs) * TAU + r.range(-0.35, 0.35), R = o.spread * r.range(0.62, 1.04), y = o.h * r.range(0.46, 0.80), tip = V(fork.x + Math.cos(a) * R, y, fork.z + Math.sin(a) * R); const s0 = lc.getPoint(r.range(0, 0.35)); const cv = t.limb([s0, s0.clone().lerp(tip, 0.45).add(V(0, r.range(-0.25, 0.15) * R * 0.4, 0)), tip], o.r0 * r.range(0.34, 0.46), 0.045, o.trunk, mat, 6, 0, i < 4); boughs.push({ c: tip, s: r.range(0.8, 1.1) });
    for (let k = 0; k < 2; k++) { const b0 = cv.getPoint(r.range(0.45, 0.75)), e = b0.clone().add(V(r.range(-1, 1), r.range(0.3, 1.1), r.range(-1, 1)).multiplyScalar(o.spread * 0.33)); t.limb(bend(r, b0, e, 0.12, 2), 0.07, 0.025, o.trunk, mat, 4); if (r.chance(0.8)) boughs.push({ c: e, s: r.range(0.55, 0.85) }); }
  }
  const cl = (o.clump ?? 0.42) * o.spread, tot = boughs.reduce((a, b) => a + b.s * b.s, 0), N = o.per;
  for (const b of boughs) { const s: P3 = [cl * b.s * r.range(0.9, 1.15), cl * b.s * r.range(0.62, 0.82), cl * b.s * r.range(0.9, 1.15)]; if (o.heart > 0) t.heart(b.c, [s[0] * o.heart, s[1] * o.heart, s[2] * o.heart], jitC(o.dark, r, 0.12), 'leaf', 1.35 / Math.max(0.5, o.heart)); t.leaves(b.c, s, Math.round((N * b.s * b.s) / tot), { dark: o.dark, col: jitC(o.col, r, 0.1), lit: jitC(o.lit, r, 0.1), len: o.len, w: o.w, droop: o.droop }); }
};

const willow: Fn = (t) => {
  const r = t.r, wood = 0x43362a, top = V(r.range(-0.5, 0.5), 3.4, r.range(-0.5, 0.5)); t.limb([V(0, -0.5, 0), V(0.25, 1.4, -0.15), top], 0.52, 0.36, wood, 'bark', 9, 0.8, true); roots(t, 6, 1.9, 0.5, wood); t.mid = V(0, 3, 0);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + r.range(-0.22, 0.22), R = r.range(1.3, 2.9), tip = V(top.x + Math.cos(a) * R, r.range(5.2, 6.7), top.z + Math.sin(a) * R); const cv = t.limb([top, V(top.x + Math.cos(a) * R * 0.4, r.range(5, 5.8), top.z + Math.sin(a) * R * 0.4), tip], 0.2, 0.05, wood, 'bark', 5, 0, i % 3 === 0); if (i % 2 === 0) t.heart(tip.clone().add(V(0, -0.2, 0)), [0.95, 0.62, 0.95], 0x222f20, 'leaf', 1.7);
    for (let k = 0; k < 9; k++) {
      const p0 = cv.getPoint(r.range(0.35, 1)).add(V(r.range(-0.5, 0.5), r.range(-0.1, 0.35), r.range(-0.5, 0.5))), out = r.range(0.25, 0.75), b = a + r.range(-0.8, 0.8), D = Math.min(p0.y - 0.35, r.range(2.4, 5.6)), n = 6; let p = p0; const tone = r.next();
      for (let s = 1; s <= n; s++) { const u = s / n, e = V(p0.x + Math.cos(b) * out * (1 - (1 - u) ** 2), p0.y + 0.25 * u * (1 - u) * 4 - D * u ** 1.35, p0.z + Math.sin(b) * out * (1 - (1 - u) ** 2)); const nn = V(Math.cos(a), 0.35, Math.sin(a)).normalize(), col = jitC(mixC(0x4d6444, 0x93a468, tone * 0.6 + u * 0.35), r, 0.12); t.stroke(p, e, 0.045, col, nn, PROF.line, 0.45 + 0.5 * tone, 0.35 + u * 0.65); for (let q = 0; q < 3; q++) { const m = p.clone().lerp(e, r.next()), x = r.range(0, TAU); t.stroke(m, m.clone().add(V(Math.cos(x) * 0.13, -r.range(0.16, 0.30), Math.sin(x) * 0.13)), 0.062, jitC(col, r, 0.2), nn, PROF.leaf, 0.5 + 0.5 * tone, 0.4 + u * 0.6); } p = e; }
    }
  }
  t.leaves(V(top.x, 6.1, top.z), [2.2, 0.8, 2.2], 260, { dark: 0x33442c, col: 0x5f7a4c, lit: 0x9cab6c, len: 0.34, w: 0.07, droop: 0.7 });
};
const dead: Fn = (t) => {
  const r = t.r, wood = 0x4a4038; const grow = (a: THREE.Vector3, d: THREE.Vector3, L: number, rad: number, depth: number) => { const b = a.clone().addScaledVector(d, L), m = a.clone().lerp(b, 0.5).add(V(r.range(-0.16, 0.16) * L, r.range(-0.05, 0.1) * L, r.range(-0.16, 0.16) * L)); if (rad > 0.045) t.limb([a, m, b], rad, rad * 0.6, wood, 'bark', depth > 3 ? 8 : 5, depth > 4 ? 0.8 : 0, depth > 2); else { t.stroke(a, m, rad * 1.4 + 0.02, 0x6b5e52, d, PROF.line, 0.9, 0.2); t.stroke(m, b, rad * 1.1 + 0.015, 0x74675a, d, PROF.blade, 1, 0.35); } if (depth <= 0) return; const n = depth > 3 ? 3 : 2; for (let i = 0; i < n; i++) grow(b.clone().lerp(a, i ? r.range(0, 0.3) : 0), d.clone().multiplyScalar(0.8).add(V(r.range(-0.8, 0.8), r.range(-0.15, 0.5), r.range(-0.8, 0.8))).normalize(), L * r.range(0.55, 0.82), rad * 0.56, depth - 1); };
  grow(V(0, -0.4, 0), V(r.range(-0.15, 0.15), 1, r.range(-0.15, 0.15)).normalize(), 2.3, 0.3, 6); roots(t, 5, 1.2, 0.3, wood); for (let i = 0; i < 40; i++) { const a = r.range(0, TAU), y = r.range(1.5, 4), R = r.range(0.2, 1.4), p = V(Math.cos(a) * R, y, Math.sin(a) * R); if (i % 3 === 0) t.stroke(p, p.clone().add(V(0.02, -r.range(0.3, 0.9), 0)), 0.03, 0x77805e, V(0, 1, 0), PROF.blade, 0.7, 0.9); }
};
const palm: Fn = (t) => {
  const r = t.r, k = r.range(0.7, 1.4), tip = V(1.3 * k, 6.7, r.range(-0.4, 0.4)); const cv = t.limb([V(0, -0.4, 0), V(0.1 * k, 1.6, 0), V(0.55 * k, 4.3, 0), tip], 0.27, 0.16, 0x7d6446, 'bark', 8, 0.5, true); t.mid = tip.clone().add(V(0, -1, 0));
  for (let i = 0; i < 46; i++) { const u = i / 46, c = cv.getPoint(u), R = lerp(0.27, 0.17, u) + 0.01; for (let q = 0; q < 3; q++) { const a = r.range(0, TAU), n = V(Math.cos(a), 0.2, Math.sin(a)); t.stroke(c.clone().addScaledVector(n, R), c.clone().add(V(Math.cos(a + 0.5) * (R + 0.05), 0.07, Math.sin(a + 0.5) * (R + 0.05))), 0.035, jitC(0x9a7f58, r), n, PROF.straw, 0.8, 0); } }
  for (let i = 0; i < 13; i++) { const a = (i / 13) * TAU + r.range(-0.2, 0.2), el = r.range(0.15, 0.95), L = r.range(2.3, 3.1), old = r.chance(0.2); let p = tip.clone(), d = V(Math.cos(a), el, Math.sin(a)).normalize(); const n = 9; for (let s = 0; s < n; s++) { const e = p.clone().addScaledVector(d, L / n); t.stroke(p, e, 0.055, old ? 0x9a8450 : 0x7c8c4a, V(0, 1, 0), PROF.line, 0.9, 0.3 + s * 0.05); const sd = V(-d.z, 0, d.x).normalize(); for (let j = 0; j < 5; j++) for (const q of [-1, 1]) { const m = p.clone().lerp(e, j / 5), l = 0.78 * Math.sin(((s + j / 5) / n) * 2.6 + 0.45); t.stroke(m, m.clone().addScaledVector(sd, q * l * 0.7).addScaledVector(d, l * 0.45).add(V(0, -l * r.range(0.2, 0.5), 0)), 0.055, jitC(old ? 0x94804c : mixC(0x4a6236, 0x8b9c50, r.next()), r), V(d.x * 0.4, 0.9, d.z * 0.4).normalize(), PROF.blade, 0.55 + 0.45 * (s / n), 0.6); } p = e; d.y -= 0.21; d.normalize(); } }
  t.heart(tip.clone().add(V(0, -0.05, 0)), [0.34, 0.34, 0.34], 0x4a3a26, 'bark', 5);
};
const giant: Fn = (t) => {
  const r = t.r, wood = 0x463629, cv = t.limb([V(0, -2, 0), V(0.5, 6, -0.2), V(0.2, 15, 0.6), V(0.7, 24, 0), V(0.2, 31, 0.3)], 2.5, 0.35, wood, 'bark', 16, 0.45, true); t.mid = V(0, 18, 0);
  for (let i = 0; i < 11; i++) { const a = (i / 11) * TAU + r.range(-0.2, 0.2), R = r.range(4.6, 8.4); t.limb([V(Math.cos(a) * 1.5, r.range(2.8, 5), Math.sin(a) * 1.5), V(Math.cos(a + 0.1) * R * 0.45, r.range(1.1, 1.9), Math.sin(a + 0.1) * R * 0.45), V(Math.cos(a - 0.08) * R * 0.75, 0.45, Math.sin(a - 0.08) * R * 0.75), V(Math.cos(a) * R, -0.7, Math.sin(a) * R)], r.range(0.7, 1), 0.16, wood, 'bark', 7, 0, true); }
  for (let i = 0; i < 17; i++) { const a = i * 2.4 + r.range(-0.3, 0.3), y = 13.5 + i * 1.02, d = 9.2 * (1 - (i / 20) ** 1.6) * r.range(0.75, 1.05), b0 = cv.getPoint(clamp((y - 1) / 33, 0, 1)), c = V(Math.cos(a) * d, y + r.range(1, 2.6), Math.sin(a) * d); t.limb(bend(r, b0, c, 0.7), 0.55 * (1 - i / 26), 0.12, wood, 'bark', 6, 0, true); const s: P3 = [r.range(2.5, 3.8), r.range(1.2, 1.8), r.range(2.5, 3.8)]; t.heart(c, [s[0] * 0.72, s[1] * 0.72, s[2] * 0.72], 0x1a2a20, 'leaf', 1.6); t.leaves(c, s, 330, { dark: 0x21362a, col: 0x3f6650, lit: 0x86a67e, len: 0.62, w: 0.21, droop: 0.3 }); for (let k = 0; k < 9; k++) { const q = r.range(0, TAU), p = V(c.x + Math.cos(q) * s[0] * 0.7, c.y - s[1] * 0.4, c.z + Math.sin(q) * s[2] * 0.7), L = r.range(1.5, 5); t.stroke(p, p.clone().add(V(0.1, -L * 0.5, 0)), 0.07, 0x5a7050, V(0, 0.5, 1), PROF.line, 0.6, 0.5); t.stroke(p.clone().add(V(0.1, -L * 0.5, 0)), p.clone().add(V(0.05, -L, 0.1)), 0.06, 0x6c8258, V(0, 0.5, 1), PROF.blade, 0.7, 1); } }
};
const bush: Fn = (t) => { const r = t.r, n = r.int(2, 4); t.mid = V(0, -0.2, 0); const tone = r.pick([[0x2b3a22, 0x57703c, 0x98a05a], [0x2a3626, 0x4e6644, 0x8a9a64], [0x39351f, 0x746a38, 0xb39a58]]); for (let i = 0; i < n; i++) { const c = V(r.range(-0.55, 0.55), r.range(0.28, 0.5), r.range(-0.55, 0.55)), s: P3 = [r.range(0.42, 0.68), r.range(0.36, 0.56), r.range(0.42, 0.68)]; t.heart(c, [s[0] * 0.66, s[1] * 0.7, s[2] * 0.66], tone[0], 'leaf', 1.4); t.leaves(c, s, 190, { dark: tone[0], col: tone[1], lit: tone[2], len: 0.18, w: 0.062, droop: 0 }); } for (let i = 0; i < 26; i++) { const a = r.range(0, TAU), p = V(r.range(-0.4, 0.4), 0, r.range(-0.4, 0.4)); t.stroke(p, V(p.x + Math.cos(a) * 0.5, r.range(0.7, 1.35), p.z + Math.sin(a) * 0.5), 0.03, tone[1], V(0, 1, 0), PROF.blade, 0.8, 0.7); } if (r.chance(0.5)) for (let i = 0; i < 16; i++) { const a = r.range(0, TAU), p = V(Math.cos(a) * r.range(0.2, 0.8), r.range(0.4, 0.95), Math.sin(a) * r.range(0.2, 0.8)); t.stroke(p, p.clone().add(V(0, 0.07, 0)), 0.075, r.chance(0.5) ? 0xb0483a : 0xd8c8a8, V(0, 1, 0), PROF.leaf, 1, 0.5); } };
const shroom: Fn = (t) => {
  const r = t.r, c = V(r.range(-0.4, 0.4), 3.5, r.range(-0.3, 0.3)); t.limb([V(0, -0.3, 0), V(c.x * 0.1 + 0.15, 1.5, 0), c], 0.42, 0.24, 0xa39678, 'bone', 9, 0.5, true); const R = r.range(1.6, 2.2), cap = (g: Geo, N: number, M: number) => { const P = (i: number, j: number) => { const a = (i / N) * TAU, v = j / M, rr = R * Math.sin(v * Math.PI * 0.5) * (1 + 0.05 * Math.sin(a * 5 + 1)), y = 1.15 * Math.cos(v * Math.PI * 0.5) ** 0.8 - 0.18 * v ** 6; return V(c.x + Math.cos(a) * rr, c.y - 0.1 + y, c.z + Math.sin(a) * rr); }; for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const q = [P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j)]; for (const T of [[0, 2, 1], [0, 3, 2]]) { const n = T.map((k) => q[k].clone().sub(V(c.x, c.y - 1.2, c.z)).normalize()); for (let k = 0; k < 3; k++) { g.p.push(q[T[k]].x, q[T[k]].y, q[T[k]].z); g.n.push(n[k].x, n[k].y, n[k].z); g.c.push(...ch(0x6d3f4c), MATS.mushroom.id / 255); g.x.push(0); } } } }; cap(t.hi, 20, 7); cap(t.lo, 9, 3);
  for (let i = 0; i < 130; i++) { const a = r.range(0, TAU), q = r.range(0.3, 0.98) * R; const p = V(c.x + Math.cos(a) * q, c.y - 0.12, c.z + Math.sin(a) * q); if (i < 80) t.stroke(p, p.clone().add(V(-Math.cos(a) * 0.1, -r.range(0.25, 1.1), -Math.sin(a) * 0.1)), 0.035, 0x7ad0b0, V(Math.cos(a), 0, Math.sin(a)), PROF.blade, 1, 0.8, 0.55); else { const v = q / R, y = c.y - 0.1 + 1.15 * Math.cos(Math.asin(v)) ** 0.8, n = V(Math.cos(a) * v, 1 - v * 0.6, Math.sin(a) * v).normalize(), s = V(c.x + Math.cos(a) * q, y, c.z + Math.sin(a) * q); t.stroke(s, s.clone().add(V(-Math.sin(a) * 0.16, 0.03, Math.cos(a) * 0.16)), 0.14, 0xd8c4a4, n, PROF.leaf, 1, 0); } }
};
const cypress: Fn = (t) => { const r = t.r, H = 9.6; t.limb([V(0, -0.4, 0), V(0.05, 2, 0), V(0, H * 0.8, 0)], 0.27, 0.05, 0x4a3a2c, 'bark', 7, 0.7, true); t.mid = V(0, 4, 0); for (let i = 0; i < 6; i++) { const y = lerp(1.7, 8.4, i / 5), R = 0.85 * Math.sin(lerp(0.75, 2.85, i / 5)) + 0.08; t.heart(V(0, y, 0), [R * 0.8, 1.05, R * 0.8], 0x182820, 'needle', 1.4); } for (let i = 0; i < 2300; i++) { const u = r.next(), y = lerp(1.0, H, u), R = (1.05 * Math.sin(lerp(0.6, 3.05, u)) + 0.05) * (0.9 + 0.16 * Math.sin(y * 3 + 1)) * r.range(0.74, 1.08), a = r.range(0, TAU), p = V(Math.cos(a) * R, y, Math.sin(a) * R), li = r.next(); t.stroke(p, p.clone().add(V(Math.cos(a + 0.3) * 0.12, r.range(0.26, 0.5), Math.sin(a + 0.3) * 0.12)), 0.055, jitC(mixC(0x24392d, li > 0.75 ? 0x7d9470 : 0x466a54, li), r, 0.14), V(Math.cos(a), 0.35, Math.sin(a)).normalize(), PROF.leaf, 0.35 + 0.65 * li, 0.25); } };
const cactus: Fn = (t) => { const r = t.r, G = 0x4f6646; const arm = (pts: THREE.Vector3[], a: number, b: number) => { const cv = t.limb(pts, a, b, G, 'leaf', 10, 0, true); const tip = pts[pts.length - 1]; t.heart(tip, [b, b * 0.9, b], G, 'moss', 1); const L = cv.getLength(); for (let i = 0; i < L * 60; i++) { const u = r.next(), q = (r.int(0, 8) / 9) * TAU, c = cv.getPoint(u), R = lerp(a, b, u) + 0.01, n = V(Math.cos(q), 0.1, Math.sin(q)), p = c.clone().addScaledVector(n, R); if (i % 3) t.stroke(p, p.clone().add(V(n.x * 0.13 + r.range(-0.06, 0.06), r.range(-0.03, 0.09), n.z * 0.13 + r.range(-0.06, 0.06))), 0.018, 0xcfc49c, n, PROF.blade, 1, 0); else t.stroke(p, p.clone().add(V(0, 0.3, 0)), 0.035, 0x35482f, n, PROF.line, 0.7, 0); } }; const h = r.range(2.4, 3.3); arm([V(0, -0.3, 0), V(0.05, h * 0.5, 0), V(0, h, 0)], 0.31, 0.24); for (const s of [1, -1]) if (r.chance(0.85)) { const y = r.range(0.9, 1.7), z = r.range(-0.3, 0.3), H = r.range(0.7, 1.2); arm([V(0, y, 0), V(s * 0.5, y + 0.05, z), V(s * 0.72, y + 0.35, z), V(s * 0.74, y + H, z)], 0.16, 0.15); } if (r.chance(0.6)) for (let i = 0; i < 14; i++) { const a = r.range(0, TAU); t.stroke(V(0, h + 0.16, 0), V(Math.cos(a) * 0.15, h + 0.34, Math.sin(a) * 0.15), 0.06, 0xb85a5a, V(0, 1, 0), PROF.leaf, 1, 0); } };

const SPEC: Record<TreeKind, Fn[]> = {
  pine: [pine, pine, pine],
  oak: [0, 1, 2].map((i) => broad({ h: 7.6, spread: [3.0, 3.4, 2.7][i], limbs: [6, 7, 5][i], per: 3900, trunk: 0x4b3a2b, r0: [0.44, 0.5, 0.4][i], dark: 0x24331f, col: 0x52693a, lit: 0x94a05a, heart: 0.66, twist: 0.35 })),
  maple: [0, 1, 2].map((i) => broad({ h: 7.6, spread: [2.7, 2.9, 2.5][i], limbs: 6, per: 3600, trunk: 0x443329, r0: 0.37, dark: [0x482419, 0x4a2c1a, 0x44221c][i], col: [0x94502e, 0xa06c34, 0x86402f][i], lit: [0xc98a4c, 0xd0a458, 0xb86c48][i], heart: 0.64, w: 0.105 })),
  birch: [0, 1, 2].map((i): Fn => (t) => { broad({ h: 8.4, spread: [1.7, 1.9, 1.55][i], limbs: 7, per: 2100, trunk: 0xb9b3a6, r0: 0.2, dark: 0x3a4726, col: 0x7d8a45, lit: 0xbdb566, mat: 'bone', heart: 0.42, len: 0.21, w: 0.075, clump: 0.46, droop: 0.5, twist: 0.12 })(t); const r = t.r; for (let k = 0; k < 60; k++) { const y = r.range(0.2, 3.1), a = r.range(0, TAU), n = V(Math.cos(a), 0, Math.sin(a)), q = 0.2 * (1 - y * 0.06); t.stroke(V(n.x * q, y, n.z * q), V(Math.cos(a + 0.7) * q, y + r.range(-0.02, 0.02), Math.sin(a + 0.7) * q), r.range(0.025, 0.06), 0x2c2824, n, PROF.leaf, 0.8, 0); } }),
  willow: [willow, willow], dead: [dead, dead, dead], palm: [palm, palm], giant: [giant], bush: [bush, bush, bush], shroom: [shroom, shroom], cypress: [cypress, cypress], cactus: [cactus, cactus],
};
export function treeTemplates(): Record<TreeKind, TreeTemplate[]> {
  const out = {} as Record<TreeKind, TreeTemplate[]>; for (const k of Object.keys(SPEC) as TreeKind[]) out[k] = SPEC[k].map((f, i) => { const t = new TB(new Rng(`${k}-${i}`)); f(t); return t.done(); }); return out;
}
