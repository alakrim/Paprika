// Unit shapes: base at y=0, height 1, footprint 1x1. Roof shapes are gently concave and sag along the ridge,
// and the same functions place the straw and shingles that dress.ts lays on top of them.
import * as THREE from 'three';
import { Rng, TAU } from '../core/math';
import { SHAPES } from '../world/realm';

type V3 = [number, number, number];
type Tri = V3[];
export interface Face { P: (u: number, v: number) => V3; kind: 'side' | 'top' | 'slope' | 'end' }
const S = Math.sin, PI = Math.PI;
const belly = (v: number, k: number) => v - k * S(PI * v);
const sag = (x: number, v: number) => 1 - 0.06 * v * (1 - 4 * x * x);

/** Parametric faces of each shape (u along, v up), used both for meshes and for growing strokes. */
export function facesOf(shape: string): Face[] {
  const h = 0.5; const box = (t: number): Face[] => [
    { kind: 'side', P: (u, v) => { const k = 1 + (t - 1) * v; return [(u - h) * k, v, h * k]; } }, { kind: 'side', P: (u, v) => { const k = 1 + (t - 1) * v; return [h * k, v, (h - u) * k]; } },
    { kind: 'side', P: (u, v) => { const k = 1 + (t - 1) * v; return [(h - u) * k, v, -h * k]; } }, { kind: 'side', P: (u, v) => { const k = 1 + (t - 1) * v; return [-h * k, v, (u - h) * k]; } },
    { kind: 'top', P: (u, v) => [(u - h) * t, 1, (h - v) * t] }];
  const slopes = (bx: number, tx: number, bz: number, tz: number, k: number): Face[] => {
    const L = (a: number, b: number, v: number) => a + (b - a) * v; const f = (sx: number, sz: number): Face => ({ kind: 'slope', P: (u, v) => { const x = sz ? (u - h) * sz * 2 * L(bx, tx, v) : sx * L(bx, tx, v), z = sz ? sz * L(bz, tz, v) : -(u - h) * sx * 2 * L(bz, tz, v); return [x, belly(v, k) * (tx > 0.1 ? sag(x, v) : 1), z]; } }); return [f(0, 1), f(1, 0), f(0, -1), f(-1, 0)]; };
  switch (shape) {
    case 'box': case 'arch': return box(1);
    case 'taper': return box(0.62);
    case 'gable': { const f = (s: number): Face => ({ kind: 'slope', P: (u, v) => { const x = (u - h) * s; return [x, belly(v, 0.075) * sag(x, v), s * h * (1 - v)]; } }); const e = (s: number): Face => ({ kind: 'end', P: (u, v) => [s * h, belly(v, 0.075), (u - h) * -s * (1 - v)] }); return [f(1), f(-1), e(1), e(-1)]; }
    case 'hip': return slopes(h, 0.24, h, 0.02, 0.07);
    case 'pyramid': return slopes(h, 0.012, h, 0.012, 0.1);
    case 'cone': return [{ kind: 'slope', P: (u, v) => { const r = h * (1 - v * 0.985); return [S(u * TAU) * r, belly(v, 0.1), Math.cos(u * TAU) * r]; } }];
    case 'dome': return [{ kind: 'slope', P: (u, v) => { const a = (v * PI) / 2, r = h * Math.cos(a); return [S(u * TAU) * r, S(a), Math.cos(u * TAU) * r]; } }];
    case 'cyl': case 'tube': return [{ kind: 'side', P: (u, v) => [S(u * TAU) * h, v, Math.cos(u * TAU) * h] }, { kind: 'top', P: (u, v) => [S(u * TAU) * h * (1 - v), 1, Math.cos(u * TAU) * h * (1 - v)] }];
    case 'sphere': case 'rock': return [{ kind: 'side', P: (u, v) => { const a = v * PI, r = h * S(a); return [S(u * TAU) * r, h - h * Math.cos(a), Math.cos(u * TAU) * r]; } }];
    case 'ramp': return [{ kind: 'slope', P: (u, v) => [h - u, v, -h + v] }];
    default: return [];
  }
}

function mesh(tris: Tri[], smoothK = 0): THREE.BufferGeometry {
  const p = new Float32Array(tris.length * 9), n = new Float32Array(tris.length * 9), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), acc = new Map<string, THREE.Vector3>();
  const key = (q: V3) => `${q[0].toFixed(3)},${q[1].toFixed(3)},${q[2].toFixed(3)}`; const fn: THREE.Vector3[] = [];
  tris.forEach((t, i) => { a.set(...t[0]); b.set(...t[1]); c.set(...t[2]); const nn = b.clone().sub(a).cross(c.clone().sub(a)); fn.push(nn.clone().normalize()); if (smoothK) for (const q of t) { const k = key(q), o = acc.get(k); if (o) o.add(nn); else acc.set(k, nn.clone()); } for (let k = 0; k < 3; k++) p.set(t[k], i * 9 + k * 3); });
  tris.forEach((t, i) => { for (let k = 0; k < 3; k++) { let nn = fn[i]; if (smoothK) { const s = acc.get(key(t[k]))!.clone().normalize(); if (s.dot(nn) > 0.4) nn = nn.clone().lerp(s, smoothK).normalize(); } n.set([nn.x, nn.y, nn.z], i * 9 + k * 3); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); return g;
}
const quad = (a: any, b: any, c: any, d: any): Tri[] => [[a, b, c], [a, c, d]];
const grid = (f: Face, nu: number, nv: number, out: Tri[]) => { for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) out.push(...quad(f.P(i / nu, j / nv), f.P((i + 1) / nu, j / nv), f.P((i + 1) / nu, (j + 1) / nv), f.P(i / nu, (j + 1) / nv))); };
const lid = (y: number, down = false): Tri[] => { const h = 0.5; const q: V3[] = [[-h, y, h], [h, y, h], [h, y, -h], [-h, y, -h]]; return down ? quad(q[3], q[2], q[1], q[0]) : quad(q[0], q[1], q[2], q[3]); };
const from = (g: THREE.BufferGeometry, y = 0.5) => { const q = g.index ? g.toNonIndexed() : g; q.translate(0, y, 0); q.deleteAttribute('uv'); return q; };

/** coarse: the same shapes with fewer sides, for what is small on screen */
export function unitShapes(coarse = false): THREE.BufferGeometry[] {
  const q = <T>(fine: T, less: T) => (coarse ? less : fine);
  const out: Record<string, THREE.BufferGeometry> = {}; const mk = (n: string, div: (f: Face) => [number, number], extra: Tri[] = [], sm = 0) => { const T: Tri[] = []; for (const f of facesOf(n)) grid(f, ...div(f), T); out[n] = mesh([...T, ...extra], sm); };
  mk('box', () => [1, 1], lid(0, true)); mk('taper', () => [1, 1], lid(0, true));
  mk('gable', (f) => (f.kind === 'slope' ? q([8, 5], [4, 3]) : [1, q(5, 3)]), lid(0, true)); mk('hip', () => q([6, 5], [3, 3]), lid(0, true)); mk('pyramid', () => q([3, 5], [1, 3]), lid(0, true));
  { const h = 0.5, B: V3[] = [[-h, 0, h], [h, 0, h], [h, 0, -h], [-h, 0, -h]], t: V3[] = [[-h, 1, h], [h, 1, h], [h, 0.001, -h], [-h, 0.001, -h]]; const T: Tri[] = []; for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; T.push(...quad(B[i], B[j], t[j], t[i])); } T.push(...quad(t[0], t[1], t[2], t[3]), ...lid(0, true)); out.ramp = mesh(T); }
  mk('cyl', () => [q(16, 9), 1], [], 1); mk('cone', () => q([16, 5], [9, 3]), [], 1); mk('dome', () => q([16, 5], [9, 3]), [], 1);
  out.sphere = from(new THREE.IcosahedronGeometry(0.5, q(2, 1))); { const g = out.sphere, p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3(p.getX(i), p.getY(i) - 0.5, p.getZ(i)).normalize(); n.setXYZ(i, v.x, v.y, v.z); } }
  { // boulders: a ball cut by random planes, softly rounded where they meet
    const rng = new Rng(77), pl: number[][] = []; for (let i = 0; i < 12; i++) { const a = rng.range(0, TAU), y = rng.range(-0.3, 1), q = Math.sqrt(1 - y * y * 0.9); pl.push([Math.cos(a) * q, y, S(a) * q, rng.range(0.72, 1)]); }
    const r = new THREE.IcosahedronGeometry(1, q(3, 1)), p = r.attributes.position; const T: Tri[] = []; const at = (i: number): V3 => { const d = [p.getX(i), p.getY(i), p.getZ(i)]; let m = 1.12; for (const [a, b, c, k] of pl) { const q = a * d[0] + b * d[1] + c * d[2]; if (q > 0.05) m = Math.min(m, k / q); } m *= 0.97 + 0.05 * S(d[0] * 9 + d[1] * 7) * S(d[2] * 8 + d[1] * 5); return [d[0] * m * 0.5, d[1] * m * 0.5 + 0.5, d[2] * m * 0.5]; }; for (let i = 0; i < p.count; i += 3) T.push([at(i), at(i + 1), at(i + 2)]); out.rock = mesh(T, 0.55); }
  { const T: Tri[] = []; for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU, b = ((i + 1) / 6) * TAU; const p = (t: number, r: number, y: number): V3 => [Math.cos(t) * r, y, -S(t) * r]; T.push(...quad(p(a, 0.32, 0), p(b, 0.32, 0), p(b, 0.5, 0.68), p(a, 0.5, 0.68)), [p(a, 0.5, 0.68), p(b, 0.5, 0.68), [0, 1, 0]]); } out.crystal = mesh(T); }
  {
    const T: Tri[] = [], j = 0.36, spring = 0.55, N = q(10, 5), z = 0.5; const pt = (i: number): [number, number] => { const a = PI - (PI * i) / N; return [Math.cos(a) * j, spring + S(a) * 0.32]; };
    for (const s of [1, -1]) { const f = (x: number, y: number): V3 => [x, y, z * s], q = (a: any, b: any, c: any, d: any) => T.push(...(s > 0 ? quad(a, b, c, d) : quad(d, c, b, a))); q(f(-0.5, 0), f(-j, 0), f(-j, spring), f(-0.5, spring)); q(f(j, 0), f(0.5, 0), f(0.5, spring), f(j, spring)); q(f(-0.5, spring), f(-j, spring), f(-j, 1), f(-0.5, 1)); q(f(j, spring), f(0.5, spring), f(0.5, 1), f(j, 1)); for (let i = 0; i < N; i++) { const a = pt(i), b = pt(i + 1); q(f(a[0], a[1]), f(b[0], b[1]), f(b[0], 1), f(a[0], 1)); } }
    for (let i = 0; i < N; i++) { const a = pt(i), b = pt(i + 1); T.push(...quad([a[0], a[1], -z], [b[0], b[1], -z], [b[0], b[1], z], [a[0], a[1], z])); } for (const x of [-j, j]) T.push(...quad([x, 0, -z], [x, 0, z], [x, spring, z], [x, spring, -z])); for (const x of [-0.5, 0.5]) T.push(...quad([x, 0, z * Math.sign(x)], [x, 0, -z * Math.sign(x)], [x, 1, -z * Math.sign(x)], [x, 1, z * Math.sign(x)])); T.push(...lid(1)); out.arch = mesh(T);
  }
  out.ring = from(new THREE.TorusGeometry(0.45, 0.05, q(6, 4), q(24, 12)));
  { const T: Tri[] = [], N = q(16, 9), R = 0.5, r = 0.42, p = (a: number, q: number, y: number): V3 => [Math.cos(a) * q, y, -S(a) * q]; for (let i = 0; i < N; i++) { const a = (i / N) * TAU, b = ((i + 1) / N) * TAU; T.push(...quad(p(a, R, 0), p(b, R, 0), p(b, R, 1), p(a, R, 1)), ...quad(p(b, r, 0), p(a, r, 0), p(a, r, 1), p(b, r, 1)), ...quad(p(a, R, 1), p(b, R, 1), p(b, r, 1), p(a, r, 1))); } out.tube = mesh(T); }
  { const g = new THREE.PlaneGeometry(1, 1, q(5, 2), q(8, 4)).toNonIndexed(); g.translate(0, 0.5, 0); g.deleteAttribute('uv'); out.cloth = g; }
  // bodies: lathes with an uneven profile
  const lathe = (n: string, seg: number, prof: [number, number][], fold: (a: number, y: number) => number, a0 = 0, a1 = TAU) => { const T: Tri[] = [], P = (i: number, j: number): V3 => { const [y, r] = prof[j], a = a0 + ((a1 - a0) * i) / seg, k = r * (1 + fold(a, y)); return [S(a) * k, y + (j === 0 ? 0.02 * S(a * 5 + 1) * (fold(1, 0) !== 0 ? 1 : 0) : 0), Math.cos(a) * k]; }; for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < seg; i++) T.push(...quad(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1))); out[n] = mesh(T, 1); };
  const folds = (a: number, y: number) => (1 - y) ** 0.8 * (0.10 * S(a * 7 + 0.6) + 0.05 * S(a * 12 + 2.1)); const flare: [number, number][] = [[0, 0.5], [0.12, 0.475], [0.32, 0.42], [0.55, 0.36], [0.8, 0.31], [1, 0.29]];
  lathe('skirt', q(30, 14), flare, folds); lathe('drape', q(20, 9), [[0, 0.5], [0.15, 0.47], [0.4, 0.42], [0.7, 0.36], [0.9, 0.33], [1, 0.22]], folds, PI * 0.42, PI * 1.58);
  lathe('torso', q(14, 7), q([[0, 0.40], [0.14, 0.41], [0.36, 0.44], [0.62, 0.5], [0.8, 0.49], [0.9, 0.4], [0.97, 0.22], [1, 0.02]], [[0, 0.40], [0.36, 0.44], [0.7, 0.5], [0.9, 0.4], [1, 0.02]]), () => 0); lathe('limb', q(8, 5), q([[0, 0.02], [0.015, 0.34], [0.07, 0.48], [0.3, 0.5], [0.65, 0.42], [0.93, 0.36], [0.985, 0.24], [1, 0.02]], [[0, 0.02], [0.06, 0.46], [0.3, 0.5], [0.93, 0.36], [1, 0.02]]), () => 0);
  return SHAPES.map((s) => out[s]);
}

/** Nested grid rings for the terrain clipmap. unit = finest spacing. */
export function clipmap(unit: number, half: number, levels: number): THREE.BufferGeometry {
  const pos: number[] = [], idx: number[] = []; let hole = 0;
  for (let l = 0; l < levels; l++) {
    const s = unit * (1 << l), R = half * (1 << l), n = Math.round((2 * R) / s), base = pos.length / 3;
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) pos.push(-R + i * s, l, -R + j * s);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = -R + i * s, z = -R + j * s; if (l > 0 && x >= -hole + s && x + s <= hole - s && z >= -hole + s && z + s <= hole - s) continue; const a = base + j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
    hole = R;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g;
}
