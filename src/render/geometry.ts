// Unit shapes (base at y=0, height 1, footprint 1x1) and tree templates.
import * as THREE from 'three';
import { Rng, TAU } from '../core/math';
import { MATS, MatName } from '../world/materials';
import { SHAPES, TreeKind } from '../world/realm';

type Tri = [number, number, number][];
function flat(tris: Tri[]): THREE.BufferGeometry {
  const p = new Float32Array(tris.length * 9), n = new Float32Array(tris.length * 9);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  tris.forEach((t, i) => {
    a.set(...t[0]); b.set(...t[1]); c.set(...t[2]);
    const nn = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    for (let k = 0; k < 3; k++) { p.set(t[k], i * 9 + k * 3); n.set([nn.x, nn.y, nn.z], i * 9 + k * 3); }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
  return g;
}
const quad = (a: any, b: any, c: any, d: any): Tri[] => [[a, b, c], [a, c, d]];
const from = (g: THREE.BufferGeometry, y = 0.5, smoothN = true) => {
  const q = g.index ? g.toNonIndexed() : g; q.translate(0, y, 0); q.deleteAttribute('uv'); if (!smoothN) q.computeVertexNormals(); return q;
};
/** hexahedron from 4 bottom + 4 top corners */
const hexa = (b: number[][], t: number[][]) => {
  const T: Tri[] = [];
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; T.push(...quad(b[i], b[j], t[j], t[i])); }
  T.push(...quad(t[0], t[1], t[2], t[3]), ...quad(b[3], b[2], b[1], b[0]));
  return flat(T);
};

export function unitShapes(): THREE.BufferGeometry[] {
  const h = 0.5, B = [[-h, 0, h], [h, 0, h], [h, 0, -h], [-h, 0, -h]], top = (s: number, y = 1) => B.map(([x, , z]) => [x * s, y, z * s]);
  const out: Record<string, THREE.BufferGeometry> = {};
  out.box = hexa(B, top(1));
  out.ramp = hexa(B, [[-h, 1, h], [h, 1, h], [h, 0.001, -h], [-h, 0.001, -h]]);
  out.gable = flat([...quad([-h, 0, h], [h, 0, h], [h, 1, 0], [-h, 1, 0]), ...quad([h, 0, -h], [-h, 0, -h], [-h, 1, 0], [h, 1, 0]), [[h, 0, h], [h, 0, -h], [h, 1, 0]], [[-h, 0, -h], [-h, 0, h], [-h, 1, 0]], ...quad([-h, 0, -h], [h, 0, -h], [h, 0, h], [-h, 0, h])] as Tri[]);
  out.cyl = from(new THREE.CylinderGeometry(0.5, 0.5, 1, 12, 1));
  out.cone = from(new THREE.ConeGeometry(0.5, 1, 12, 1));
  out.sphere = from(new THREE.IcosahedronGeometry(0.5, 2));
  { const s = new THREE.SphereGeometry(0.5, 12, 5, 0, TAU, 0, Math.PI / 2).toNonIndexed(); s.scale(1, 2, 1); s.deleteAttribute('uv'); s.computeVertexNormals(); out.dome = s; }
  out.pyramid = flat([0, 1, 2, 3].map((i) => [B[i], B[(i + 1) % 4], [0, 1, 0]] as Tri));
  {
    const r = new THREE.IcosahedronGeometry(0.5, 1) as THREE.BufferGeometry; const p = r.attributes.position; const rng = new Rng(77); const m = new Map<string, number>();
    for (let i = 0; i < p.count; i++) { const k = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`; if (!m.has(k)) m.set(k, rng.range(0.78, 1.12)); const s = m.get(k)!; p.setXYZ(i, p.getX(i) * s, p.getY(i) * s, p.getZ(i) * s); }
    r.deleteAttribute('uv'); r.translate(0, 0.5, 0); r.computeVertexNormals(); out.rock = r;
  }
  { const T: Tri[] = []; for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU, b = ((i + 1) / 6) * TAU; const p = (t: number, r: number, y: number): [number, number, number] => [Math.cos(t) * r, y, -Math.sin(t) * r]; T.push(...quad(p(a, 0.32, 0), p(b, 0.32, 0), p(b, 0.5, 0.68), p(a, 0.5, 0.68)), [p(a, 0.5, 0.68), p(b, 0.5, 0.68), [0, 1, 0]]); } out.crystal = flat(T); }
  {
    // arch: rectangular slab with a round-topped opening (jambs 14% each side)
    const T: Tri[] = [], j = 0.36, spring = 0.55, N = 8, z = 0.5;
    const pt = (i: number): [number, number] => { const a = Math.PI - (Math.PI * i) / N; return [Math.cos(a) * j, spring + Math.sin(a) * 0.32]; };
    for (const s of [1, -1]) {
      const f = (x: number, y: number): [number, number, number] => [x, y, z * s];
      const q = (a: any, b: any, c: any, d: any) => T.push(...(s > 0 ? quad(a, b, c, d) : quad(d, c, b, a)));
      q(f(-0.5, 0), f(-j, 0), f(-j, spring), f(-0.5, spring)); q(f(j, 0), f(0.5, 0), f(0.5, spring), f(j, spring));
      q(f(-0.5, spring), f(-j, spring), f(-j, 1), f(-0.5, 1)); q(f(j, spring), f(0.5, spring), f(0.5, 1), f(j, 1));
      for (let i = 0; i < N; i++) { const a = pt(i), b = pt(i + 1); q(f(a[0], a[1]), f(b[0], b[1]), f(b[0], 1), f(a[0], 1)); }
    }
    for (let i = 0; i < N; i++) { const a = pt(i), b = pt(i + 1); T.push(...quad([a[0], a[1], -z], [b[0], b[1], -z], [b[0], b[1], z], [a[0], a[1], z])); }
    for (const x of [-j, j]) T.push(...quad([x, 0, -z], [x, 0, z], [x, spring, z], [x, spring, -z]));
    for (const x of [-0.5, 0.5]) T.push(...quad([x, 0, z * Math.sign(x)], [x, 0, -z * Math.sign(x)], [x, 1, -z * Math.sign(x)], [x, 1, z * Math.sign(x)]));
    T.push(...quad([-0.5, 1, z], [0.5, 1, z], [0.5, 1, -z], [-0.5, 1, -z]));
    out.arch = flat(T);
  }
  out.ring = from(new THREE.TorusGeometry(0.45, 0.05, 6, 20));
  out.hip = hexa(B, [[-h * 0.45, 1, 0.03], [h * 0.45, 1, 0.03], [h * 0.45, 1, -0.03], [-h * 0.45, 1, -0.03]]);
  out.taper = hexa(B, top(0.62));
  {
    const T: Tri[] = [], N = 14, R = 0.5, r = 0.42;
    const p = (a: number, q: number, y: number): [number, number, number] => [Math.cos(a) * q, y, -Math.sin(a) * q];
    for (let i = 0; i < N; i++) { const a = (i / N) * TAU, b = ((i + 1) / N) * TAU; T.push(...quad(p(a, R, 0), p(b, R, 0), p(b, R, 1), p(a, R, 1)), ...quad(p(b, r, 0), p(a, r, 0), p(a, r, 1), p(b, r, 1)), ...quad(p(a, R, 1), p(b, R, 1), p(b, r, 1), p(a, r, 1))); }
    out.tube = flat(T);
  }
  { const g = new THREE.PlaneGeometry(1, 1, 3, 6).toNonIndexed(); g.translate(0, 0.5, 0); g.deleteAttribute('uv'); out.cloth = g; }
  return SHAPES.map((s) => out[s]);
}

// ------------------------------------------------------------------- trees

/** Solid geometry (goes through the ASCII pass) + line strokes (drawn at full resolution on top). */
export interface TreeTemplate { solid: THREE.BufferGeometry; strokes: { a: number[]; b: number[]; c: number[]; w: number[] }; }

class TB {
  p: number[] = []; n: number[] = []; c: number[] = []; sa: number[] = []; sb: number[] = []; sc: number[] = []; sw: number[] = [];
  constructor(public r: Rng) {}
  geo(g: THREE.BufferGeometry, mat: MatName, color: number, m: THREE.Matrix4) {
    const q = g.index ? g.toNonIndexed() : g.clone(); q.applyMatrix4(m);
    const P = q.attributes.position, N = q.attributes.normal;
    for (let i = 0; i < P.count; i++) { this.p.push(P.getX(i), P.getY(i), P.getZ(i)); this.n.push(N.getX(i), N.getY(i), N.getZ(i)); this.c.push(((color >> 16) & 255) / 255, ((color >> 8) & 255) / 255, (color & 255) / 255, MATS[mat].id / 255); }
  }
  limb(a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number, mat: MatName, color: number, seg = 6) {
    const d = b.clone().sub(a), L = d.length();
    const g = new THREE.CylinderGeometry(r1, r0, L, seg, 1, true); g.translate(0, L / 2, 0);
    this.geo(g, mat, color, new THREE.Matrix4().compose(a, new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(1, 1, 1)));
  }
  blob(c: THREE.Vector3, s: THREE.Vector3, mat: MatName, color: number, detail = 1) {
    const g = new THREE.IcosahedronGeometry(1, detail) as THREE.BufferGeometry; const P = g.attributes.position;
    for (let i = 0; i < P.count; i++) { const k = 0.85 + 0.3 * Math.abs(Math.sin(P.getX(i) * 5.1 + P.getY(i) * 3.7 + P.getZ(i) * 4.3 + c.x)); P.setXYZ(i, P.getX(i) * k, P.getY(i) * k, P.getZ(i) * k); }
    g.computeVertexNormals();
    this.geo(g, mat, color, new THREE.Matrix4().compose(c, new THREE.Quaternion(), s));
  }
  stroke(a: THREE.Vector3, b: THREE.Vector3, color: number, w = 0.035) { this.sa.push(a.x, a.y, a.z); this.sb.push(b.x, b.y, b.z); this.sc.push(((color >> 16) & 255) / 255, ((color >> 8) & 255) / 255, (color & 255) / 255); this.sw.push(w); }
  done(): TreeTemplate {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 4));
    return { solid: g, strokes: { a: this.sa, b: this.sb, c: this.sc, w: this.sw } };
  }
}
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const jit = (c: number, r: Rng, k = 0.25) => { const m = 1 + r.range(-k, k); const f = (v: number) => Math.max(0, Math.min(255, Math.round(v * m))); return (f((c >> 16) & 255) << 16) | (f((c >> 8) & 255) << 8) | f(c & 255); };

function needleBranch(t: TB, a: THREE.Vector3, dir: THREE.Vector3, len: number, col: number, wood: number, dens = 1) {
  const r = t.r, tip = a.clone().addScaledVector(dir, len); tip.y -= len * 0.16;
  t.stroke(a, tip, wood, 0.06);
  const n = Math.round(len * 8 * dens);
  const side = new THREE.Vector3().crossVectors(dir, V(0, 1, 0)).normalize();
  for (let i = 0; i < n; i++) {
    const u = 0.25 + (0.75 * (i + r.next())) / n;
    const p = a.clone().lerp(tip, u); const s = i % 2 ? 1 : -1;
    const q = p.clone().addScaledVector(side, s * r.range(0.25, 0.55)).addScaledVector(dir, r.range(0.12, 0.4)).add(V(0, r.range(-0.18, 0.22), 0));
    t.stroke(p, q, jit(col, r), 0.03);
  }
}
function leafCluster(t: TB, c: THREE.Vector3, s: THREE.Vector3, col: number, col2: number, n: number, len = 0.32, droop = 0) {
  const r = t.r;
  for (let i = 0; i < n; i++) {
    const u = r.range(-1, 1), a = r.range(0, TAU), q = Math.sqrt(1 - u * u);
    const d = V(Math.cos(a) * q, u, Math.sin(a) * q);
    const p = V(c.x + d.x * s.x * r.range(0.9, 1.12), c.y + d.y * s.y * r.range(0.9, 1.12), c.z + d.z * s.z * r.range(0.9, 1.12));
    const e = p.clone().addScaledVector(d, len * r.range(0.5, 1)).add(V(r.range(-0.2, 0.2), r.range(-0.2, 0.2) - droop * r.range(0.4, 1.4), r.range(-0.2, 0.2)));
    t.stroke(p, e, jit(r.chance(0.3) ? col2 : col, r), 0.05);
  }
}

export function treeTemplates(): Record<TreeKind, TreeTemplate> {
  const out = {} as Record<TreeKind, TreeTemplate>;
  const mk = (k: TreeKind, fn: (t: TB) => void) => { const t = new TB(new Rng('tree-' + k)); fn(t); out[k] = t.done(); };
  mk('pine', (t) => {
    t.limb(V(0, -0.5, 0), V(0.1, 9, 0), 0.34, 0.05, 'bark', 0x5a3d28);
    for (let i = 0; i < 4; i++) t.geo(new THREE.ConeGeometry(1.75 - i * 0.36, 2.6, 8, 1, true), 'needle', i % 2 ? 0x22382c : 0x1c3026, new THREE.Matrix4().makeTranslation(0, 3.5 + i * 1.65, 0));
    for (let l = 0; l < 9; l++) { const y = 2.1 + l * 0.8, L = 2.9 * (1 - l / 10.5); const n = 7 - (l >> 2); for (let i = 0; i < n; i++) { const a = (i / n) * TAU + l * 0.7 + t.r.range(-0.2, 0.2); needleBranch(t, V(0, y, 0), V(Math.cos(a), t.r.range(-0.1, 0.12), Math.sin(a)).normalize(), L * t.r.range(0.8, 1.1), 0x5c8a72, 0x4a3422); } }
  });
  const broad = (k: TreeKind, trunk: number, leaf: number, leaf2: number, lit: number, h: number, spread: number, blobs: number, bark: MatName = 'bark') => mk(k, (t) => {
    const top = V(t.r.range(-0.3, 0.3), h * 0.55, t.r.range(-0.3, 0.3));
    t.limb(V(0, -0.5, 0), top, spread * 0.17, spread * 0.1, bark, trunk, 7);
    for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + t.r.next(); t.limb(V(0, 0.15, 0), V(Math.cos(a) * spread * 0.32, -0.25, Math.sin(a) * spread * 0.32), spread * 0.08, 0.04, bark, trunk, 5); }
    for (let i = 0; i < blobs; i++) {
      const a = (i / blobs) * TAU + t.r.range(-0.3, 0.3), d = i === 0 ? 0 : spread * t.r.range(0.45, 0.75);
      const c = V(top.x + Math.cos(a) * d, h * t.r.range(0.62, 0.86) + (i === 0 ? h * 0.1 : 0), top.z + Math.sin(a) * d);
      t.limb(top, c, spread * 0.075, 0.05, bark, trunk, 5);
      const s = V(spread * t.r.range(0.42, 0.6), spread * t.r.range(0.32, 0.44), spread * t.r.range(0.42, 0.6));
      t.blob(c, s, 'leaf', jit(leaf, t.r, 0.15)); leafCluster(t, c, s, leaf2, lit, 58, 0.45);
    }
  });
  broad('oak', 0x5a4028, 0x2c4022, 0x5a7a3a, 0x8aa04c, 7.6, 2.9, 7);
  broad('maple', 0x4e3426, 0x6a2c1c, 0xb8502c, 0xe08a3a, 7.6, 2.6, 6);
  broad('birch', 0xb8b0a0, 0x3e5228, 0x8aa04a, 0xc0b858, 8.2, 1.6, 5, 'bone');
  mk('willow', (t) => {
    const top = V(0.2, 4.2, 0); t.limb(V(0, -0.5, 0), top, 0.5, 0.3, 'bark', 0x463626, 7);
    for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; const c = V(Math.cos(a) * 1.7, 5.2 + t.r.range(-0.3, 0.6), Math.sin(a) * 1.7); t.limb(top, c, 0.18, 0.06, 'bark', 0x463626, 5); t.blob(c, V(1.1, 0.7, 1.1), 'leaf', 0x2c3c28);
      for (let k = 0; k < 20; k++) { const b = t.r.range(0, TAU), q = t.r.range(0.4, 1.35); const p = V(c.x + Math.cos(b) * q, c.y - 0.1, c.z + Math.sin(b) * q); let prev = p; const n = 4; for (let s = 1; s <= n; s++) { const e = V(p.x + Math.cos(b) * 0.09 * s, p.y - s * t.r.range(0.7, 0.95), p.z + Math.sin(b) * 0.09 * s); t.stroke(prev, e, jit(0x6a8454, t.r), 0.035); prev = e; } } }
  });
  mk('dead', (t) => {
    const grow = (a: THREE.Vector3, d: THREE.Vector3, L: number, r: number, depth: number) => { const b = a.clone().addScaledVector(d, L); if (r > 0.05) t.limb(a, b, r, r * 0.6, 'bark', 0x3e342c, 5); else t.stroke(a, b, 0x6a5c50, 0.045); if (depth <= 0) return; const n = depth > 2 ? 3 : 2; for (let i = 0; i < n; i++) { const e = d.clone().add(V(t.r.range(-0.8, 0.8), t.r.range(-0.1, 0.5), t.r.range(-0.8, 0.8))).normalize(); grow(b, e, L * t.r.range(0.55, 0.8), r * 0.55, depth - 1); } };
    grow(V(0, -0.4, 0), V(0.05, 1, 0.05).normalize(), 2.4, 0.3, 5);
  });
  mk('palm', (t) => {
    let p = V(0, -0.4, 0); for (let i = 0; i < 5; i++) { const q = V(0.12 * i * i * 0.35, 1.4 * (i + 1), 0); t.limb(p, q, 0.24 - i * 0.02, 0.22 - i * 0.02, 'bark', i % 2 ? 0x7a5c3a : 0x6a4e30, 6); p = q; }
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + t.r.range(-0.2, 0.2); let q = p.clone(); let d = V(Math.cos(a), 0.55, Math.sin(a)).normalize(); for (let s = 0; s < 6; s++) { const e = q.clone().addScaledVector(d, 0.55); t.stroke(q, e, 0x7a9a4a, 0.06); const side = new THREE.Vector3().crossVectors(d, V(0, 1, 0)).normalize(); for (const k of [-1, 1]) for (let j = 0; j < 2; j++) { const m = q.clone().lerp(e, j / 2 + 0.2); t.stroke(m, m.clone().addScaledVector(side, k * 0.62 * (1 - s / 9)).addScaledVector(d, 0.3).add(V(0, -0.28, 0)), jit(0x6a8a42, t.r), 0.045); } q = e; d.y -= 0.24; d.normalize(); } }
  });
  mk('giant', (t) => {
    t.limb(V(0, -2, 0), V(0.6, 16, 0.3), 2.5, 1.5, 'bark', 0x4e3a2a, 12); t.limb(V(0.6, 16, 0.3), V(0.2, 28, 0), 1.5, 0.7, 'bark', 0x4a382a, 10);
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + t.r.range(-0.2, 0.2), R = t.r.range(4.5, 7.5); const m = V(Math.cos(a) * R * 0.5, 1.4, Math.sin(a) * R * 0.5); t.limb(V(Math.cos(a) * 1.6, 3.6, Math.sin(a) * 1.6), m, 0.9, 0.62, 'bark', 0x4e3a2a, 6); t.limb(m, V(Math.cos(a) * R, -0.6, Math.sin(a) * R), 0.62, 0.18, 'bark', 0x4e3a2a, 6); }
    for (let i = 0; i < 13; i++) { const a = i * 2.4, y = 17 + i * 1.15, d = 8.5 * (1 - i / 19); const c = V(Math.cos(a) * d, y + 1.5, Math.sin(a) * d); t.limb(V(0.4, y - 1.5, 0.1), c, 0.5, 0.14, 'bark', 0x4a382a, 5); const s = V(t.r.range(3, 4.4), t.r.range(1.4, 2.1), t.r.range(3, 4.4)); t.blob(c, s, 'leaf', jit(0x24402e, t.r, 0.2)); leafCluster(t, c, s, 0x4a8060, 0x8ac088, 75, 0.9, 0.3); }
  });
  mk('bush', (t) => { for (let i = 0; i < 3; i++) { const c = V(t.r.range(-0.5, 0.5), 0.4, t.r.range(-0.5, 0.5)), s = V(0.6, 0.5, 0.6); t.blob(c, s, 'leaf', jit(0x2c3e22, t.r)); leafCluster(t, c, s, 0x5a7440, 0x9a9a50, 34, 0.35); } });
  mk('shroom', (t) => { t.limb(V(0, -0.3, 0), V(0.25, 3.8, 0), 0.42, 0.26, 'bone', 0xa89a80, 8); const g = new THREE.SphereGeometry(1, 12, 5, 0, TAU, 0, Math.PI / 2); t.geo(g, 'mushroom', 0x8a4a5a, new THREE.Matrix4().compose(V(0.25, 3.5, 0), new THREE.Quaternion(), V(2, 1.3, 2))); for (let i = 0; i < 44; i++) { const a = (i / 44) * TAU; t.stroke(V(0.25 + Math.cos(a) * 1.9, 3.5, Math.sin(a) * 1.9), V(0.25 + Math.cos(a) * 1.8, 3.5 - t.r.range(0.3, 1), Math.sin(a) * 1.8), 0x7ad0b0, 0.03); } });
  mk('cypress', (t) => { t.limb(V(0, -0.4, 0), V(0, 3, 0), 0.28, 0.2, 'bark', 0x4a3626, 6); t.blob(V(0, 5.4, 0), V(1.05, 4.4, 1.05), 'needle', 0x20382c, 2); leafCluster(t, V(0, 5.4, 0), V(1.05, 4.4, 1.05), 0x44705a, 0x7a9a6a, 210, 0.5, -0.5); });
  mk('cactus', (t) => { t.limb(V(0, -0.3, 0), V(0, 2.9, 0), 0.3, 0.26, 'leaf', 0x4a6a40, 8); t.blob(V(0, 2.9, 0), V(0.27, 0.25, 0.27), 'leaf', 0x4a6a40); for (const [s, y] of [[1, 1.1], [-1, 1.6]] as const) { t.limb(V(0, y, 0), V(s * 0.75, y + 0.1, 0), 0.16, 0.17, 'leaf', 0x46663c, 6); t.limb(V(s * 0.75, y, 0), V(s * 0.8, y + 1.0, 0), 0.18, 0.14, 'leaf', 0x4a6a40, 6); } for (let i = 0; i < 60; i++) { const a = t.r.range(0, TAU), y = t.r.range(0.2, 2.9); const p = V(Math.cos(a) * 0.29, y, Math.sin(a) * 0.29); t.stroke(p, p.clone().add(V(Math.cos(a) * 0.17, 0.05, Math.sin(a) * 0.17)), 0xc0b888, 0.02); } });
  return out;
}

/** Nested grid rings for the terrain clipmap. unit = finest spacing. */
export function clipmap(unit: number, half: number, levels: number): THREE.BufferGeometry {
  const pos: number[] = [], idx: number[] = [];
  let hole = 0;
  for (let l = 0; l < levels; l++) {
    const s = unit * (1 << l), R = half * (1 << l), n = Math.round((2 * R) / s);
    const base = pos.length / 3;
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) pos.push(-R + i * s, l, -R + j * s);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = -R + i * s, z = -R + j * s;
      if (l > 0 && x >= -hole + s && x + s <= hole - s && z >= -hole + s && z + s <= hole - s) continue;
      const a = base + j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
    hole = R;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  return g;
}
