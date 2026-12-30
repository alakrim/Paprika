// Shapes the continent: elevation, biomes, rivers, roads, wild vegetation and
// wild encounter spots. Hand-built locations are stamped on top by worldgen.ts.
import { clamp, fbm, hash2, lerp, ridge, Rng, sat, segDist, smooth, smoothPath, vnoise } from '../core/math';
import { ATLAS, ATLAS_BY_ID, Biome, RIVERS, ROADS } from './atlas';
import { Builder, shade } from './builder';
import { GROUND, GroundName } from './materials';
import { Realm, TREE_ID, TreeKind } from './realm';

export const WORLD = 2048;

const g2 = (x: number, z: number, cx: number, cz: number, rx: number, rz: number) => Math.exp(-(((x - cx) / rx) ** 2 + ((z - cz) / rz) ** 2));

/** Soft biome weights at a point. */
export function biomeWeights(x: number, z: number) {
  const wx = x + (vnoise(x * 0.004, z * 0.004, 71) - 0.5) * 190, wz = z + (vnoise(x * 0.004, z * 0.004, 72) - 0.5) * 190;
  const north = smooth(-470, -660, wz);
  const ash = smooth(330, 480, wx) * smooth(-420, -560, wz);
  return {
    mountain: north * (1 - ash),
    ash,
    desert: smooth(430, 590, wx) * smooth(-400, -260, wz),
    forest: smooth(-400, -520, wx) * smooth(330, 200, wz) * (1 - north),
    swamp: smooth(-400, -540, wx) * smooth(230, 360, wz),
  };
}
export function biomeAt(r: Realm, x: number, z: number): Biome {
  const h = r.h(x, z);
  if (h < -0.6 && z > 600) return 'sea';
  const b = biomeWeights(x, z);
  if (b.ash > 0.5) return 'ash';
  if (b.mountain > 0.5) return h > 52 ? 'snow' : 'mountain';
  if (b.desert > 0.5) return 'desert';
  if (b.swamp > 0.5) return 'swamp';
  if (b.forest > 0.5) return 'forest';
  if (h < 2.2 && z > 560) return 'coast';
  return 'plains';
}

const riverPts = RIVERS.map((r) => {
  const p = smoothPath(r.map((q) => [q[0], q[1]] as [number, number]), 14);
  return p.map((q) => {
    let w = r[0][2], bd = 1e9;
    for (let i = 0; i < r.length - 1; i++) { const [d, t] = segDist(q[0], q[1], r[i][0], r[i][1], r[i + 1][0], r[i + 1][1]); if (d < bd) { bd = d; w = lerp(r[i][2], r[i + 1][2], t); } }
    return [q[0], q[1], w] as [number, number, number];
  });
});

export function baseHeight(x: number, z: number): number {
  const b = biomeWeights(x, z);
  let h = 9 + (fbm(x * 0.0035, z * 0.0035, 4, 1) - 0.5) * 26 + (vnoise(x * 0.02, z * 0.02, 9) - 0.5) * 3;
  const rd = ridge(x * 0.0042 + 3, z * 0.0042, 5, 21);
  // Hoarspine: a wall of peaks with passes
  h = lerp(h, 26 + rd * 105 * smooth(-480, -820, z) + rd * 22, b.mountain);
  // Cinderlands: a broken cone
  const vd = Math.hypot(x - 800, z + 780);
  h = lerp(h, 24 + ridge(x * 0.009, z * 0.009, 4, 41) * 24 + 92 * Math.exp(-((vd / 190) ** 2)) , b.ash);
  // Scald: mesas and dunes
  const mesa = smooth(0.53, 0.6, fbm(x * 0.0052 + 40, z * 0.0052, 3, 33));
  const dune = Math.abs(Math.sin(x * 0.028 + fbm(x * 0.007, z * 0.007, 2, 55) * 7 + z * 0.012)) * 3.6;
  h = lerp(h, 9 + dune + mesa * (19 + vnoise(x * 0.01, z * 0.01, 8) * 10), b.desert);
  // Lethewood: rolling and deep
  h = lerp(h, 10 + (fbm(x * 0.006, z * 0.006, 4, 61) - 0.4) * 32, b.forest);
  // the Drown: at the waterline
  h = lerp(h, 0.25 + (fbm(x * 0.022, z * 0.022, 3, 81) - 0.5) * 5.2 + g2(x, z, -520, 420, 60, 60) * 4, b.swamp);
  // edges of the world
  const coast = 742 + (fbm(x * 0.006, 5, 3, 91) - 0.5) * 150 + g2(x, 0, 470, 0, 90, 1) * 20;
  h = lerp(h, -9 - fbm(x * 0.01, z * 0.01, 2, 3) * 7, smooth(-26, 90, z - coast));
  h = lerp(h, Math.min(h, 2.5), smooth(-95, -10, z - coast));
  const ex = Math.max(Math.abs(x), z < 0 ? -z : 0);
  h += smooth(940, 1015, ex) * (z > coast ? 0 : 70 * (0.5 + rd));
  // Gull Light island
  h = Math.max(h, 7 - Math.pow(Math.hypot(x - 190, z - 890) / 44, 2) * 9);
  return h;
}

export function shapeOverworld(r: Realm, progress?: (f: number) => void) {
  const n = r.hn, hs = r.hs, H = r.half;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) r.height[j * n + i] = baseHeight(i * hs - H, j * hs - H);
  progress?.(0.4);
  // rivers
  for (const rv of riverPts)
    for (let k = 0; k < rv.length - 1; k++) {
      const [ax, az, aw] = rv[k], [bx, bz, bw] = rv[k + 1];
      const R = Math.max(aw, bw) / 2 + 46;
      const i0 = clamp(Math.floor((Math.min(ax, bx) - R + H) / hs), 0, n - 1), i1 = clamp(Math.ceil((Math.max(ax, bx) + R + H) / hs), 0, n - 1);
      const j0 = clamp(Math.floor((Math.min(az, bz) - R + H) / hs), 0, n - 1), j1 = clamp(Math.ceil((Math.max(az, bz) + R + H) / hs), 0, n - 1);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const x = i * hs - H, z = j * hs - H;
        const [d0, t] = segDist(x, z, ax, az, bx, bz);
        const w = lerp(aw, bw, t) / 2;
        const d = d0 + (vnoise(x * 0.05, z * 0.05, 14) - 0.5) * 6;
        const idx = j * n + i, h = r.height[idx];
        if (d < w) r.height[idx] = Math.min(h, -0.4 - 2.2 * smooth(0, w * 0.7, w - d));
        else {
          const steep = h > 30 ? 0.9 : 0.35; // gorges in the mountains, soft valleys in the plains
          r.height[idx] = Math.min(h, Math.max(0.35, 0.5 + Math.pow(d - w, 1.18) * steep));
        }
      }
    }
  progress?.(0.5);
  // pre-level location sites
  for (const a of ATLAS) {
    const R = a.r * a.flat, fall = Math.max(24, a.r * 0.7);
    for (let j = Math.max(0, Math.floor((a.z - R - fall + H) / hs)); j <= Math.min(n - 1, Math.ceil((a.z + R + fall + H) / hs)); j++)
      for (let i = Math.max(0, Math.floor((a.x - R - fall + H) / hs)); i <= Math.min(n - 1, Math.ceil((a.x + R + fall + H) / hs)); i++) {
        const x = i * hs - H, z = j * hs - H, d = Math.hypot(x - a.x, z - a.z);
        if (d > R + fall) continue;
        const idx = j * n + i;
        const old = r.height[idx];
        if (old < -0.2 && a.id !== 'saltmere' && a.id !== 'gullhook') continue; // never bury a river
        const k = smooth(R, R + fall, d);
        r.height[idx] = lerp(a.y + (vnoise(x * 0.04, z * 0.04, 6) - 0.5) * 1.2 * smooth(R * 0.5, R, d), old, k);
      }
  }
}

/** Ground cover from biome, height and slope. */
export function paintOverworld(r: Realm, near?: { x: number; z: number; r: number }) {
  const n = r.kn, H = r.half;
  const id = (k: GroundName) => GROUND[k].id;
  for (let j = 0; j < n; j += 1) {
    for (let i = 0; i < n; i += 1) {
      const x = i - H + 0.5, z = j - H + 0.5;
      if (near && (Math.abs(x - near.x) > near.r || Math.abs(z - near.z) > near.r)) continue;
      const h = r.h(x, z);
      const q = clamp((j + Math.floor(hash2(i, j, 41) * 9 - 4)) >> 2, 0, 511) * 4, p = clamp((i + Math.floor(hash2(i, j, 42) * 9 - 4)) >> 2, 0, 511) * 4; // biome weights are smooth: evaluate on a 4 m lattice
      let b = cache.get(q * n + p);
      if (!b) { if (cache.size > 4096) cache.clear(); b = { ...biomeWeights(p - H, q - H), n1: fbm(p * 0.02, q * 0.02, 3, 101), n2: vnoise(p * 0.06, q * 0.06, 102) }; cache.set(q * n + p, b); }
      const dith = hash2(i, j, 3) * 0.3 - 0.15;
      const e = 2;
      const sx = (r.h(x + e, z) - r.h(x - e, z)) / 4, sz = (r.h(x, z + e) - r.h(x, z - e)) / 4;
      const sl = Math.sqrt(sx * sx + sz * sz) + dith * 0.4;
      let k: GroundName = 'grass';
      if (b.ash + dith > 0.5) k = sl > 0.95 ? 'basalt' : b.n1 > 0.56 ? 'basalt' : 'ash';
      else if (b.mountain + dith > 0.5) k = h > 50 + b.n2 * 14 ? (sl > 1.1 ? 'cliff' : 'snow') : sl > 0.85 ? 'cliff' : sl > 0.55 ? 'rock' : b.n1 > 0.52 ? 'forest' : 'grass';
      else if (b.desert + dith > 0.5) k = sl > 0.8 ? 'cliff' : b.n1 > 0.54 ? 'redsand' : 'sand';
      else if (b.swamp + dith > 0.5) k = h < 0.15 ? 'mud' : b.n1 > 0.55 ? 'moss' : 'marsh';
      else if (b.forest + dith > 0.5) k = sl > 0.9 ? 'cliff' : b.n1 > 0.55 ? 'moss' : 'forest';
      else k = sl > 0.9 ? 'cliff' : b.n1 > 0.6 ? 'meadow' : b.n1 < 0.38 ? 'drygrass' : b.n2 > 0.83 ? 'flowers' : 'grass';
      if (h < 0.4 + dith * 2 && b.swamp < 0.5) k = z > 560 ? 'beach' : b.desert > 0.5 ? 'sand' : h < -0.3 ? 'gravel' : sl < 0.3 ? 'marsh' : 'gravel';
      else if (h < 2.4 + dith * 3 && z > 610 && b.swamp < 0.5) k = 'beach';
      r.kind[j * n + i] = id(k);
    }
  }
  cache.clear();
}
const cache = new Map<number, any>();

export interface Road { a: string; b: string; pts: [number, number][]; len: number }

/** Route every road over the finished terrain with A* on a 16 m lattice, paint it, bridge the water. */
export function layRoads(r: Realm, only?: string): Road[] {
  const S = 16, N = WORLD / S, H = r.half;
  const hh = new Float32Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) hh[j * N + i] = r.h(i * S - H + S / 2, j * S - H + S / 2);
  const used = new Uint8Array(N * N);
  const blocked = (i: number, j: number, a: string, b: string) => {
    const x = i * S - H + S / 2, z = j * S - H + S / 2;
    for (const l of ATLAS) if (l.id !== a && l.id !== b && Math.hypot(x - l.x, z - l.z) < l.r + 8) return true;
    return false;
  };
  const out: Road[] = [];
  const B = new Builder(r, 'roads', 0, 0, 0, 'roads');
  for (const rd of ROADS) {
    if (only && rd.a !== only && rd.b !== only) continue;
    const A = ATLAS_BY_ID[rd.a], Z = ATLAS_BY_ID[rd.b];
    const ci = (v: number) => clamp(Math.floor((v + H) / S), 0, N - 1);
    const start = ci(A.z) * N + ci(A.x), goal = ci(Z.z) * N + ci(Z.x);
    const gs = new Float32Array(N * N).fill(1e9), from = new Int32Array(N * N).fill(-1);
    const heap: [number, number][] = [[0, start]];
    gs[start] = 0;
    const push = (f: number, k: number) => { heap.push([f, k]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const t = heap[0], l = heap.pop()!; if (heap.length) { heap[0] = l; let i = 0; for (;;) { let m = i; const a = 2 * i + 1, b = a + 1; if (a < heap.length && heap[a][0] < heap[m][0]) m = a; if (b < heap.length && heap[b][0] < heap[m][0]) m = b; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return t; };
    const gi = goal % N, gj = (goal / N) | 0;
    while (heap.length) {
      const [, k] = pop();
      if (k === goal) break;
      const i = k % N, j = (k / N) | 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const a = i + di, b = j + dj;
        if (a < 2 || b < 2 || a >= N - 2 || b >= N - 2) continue;
        const q = b * N + a;
        const dl = Math.hypot(di, dj) * S;
        const sl = Math.abs(hh[q] - hh[k]) / dl;
        let c = dl * (1 + sl * sl * 60) * (used[q] ? 0.55 : 1);
        if (hh[q] < 0.3) c += dl * 7;
        if (blocked(a, b, rd.a, rd.b)) c += dl * 9;
        if (gs[k] + c < gs[q]) { gs[q] = gs[k] + c; from[q] = k; push(gs[q] + Math.hypot(a - gi, b - gj) * S * 0.55, q); }
      }
    }
    const cells: number[] = [];
    for (let k = goal; k !== -1; k = from[k]) cells.push(k);
    cells.reverse();
    for (const c of cells) used[c] = 1;
    let pts: [number, number][] = cells.map((k) => [(k % N) * S - H + S / 2, ((k / N) | 0) * S - H + S / 2]);
    pts[0] = [A.x, A.z]; pts[pts.length - 1] = [Z.x, Z.z];
    // relax the staircase, then resample
    for (let it = 0; it < 4; it++) for (let i = 1; i < pts.length - 1; i++) pts[i] = [(pts[i - 1][0] + pts[i][0] * 2 + pts[i + 1][0]) / 4, (pts[i - 1][1] + pts[i][1] * 2 + pts[i + 1][1]) / 4];
    // stop at the edge of each location: the hand-built streets take over
    const trim = (p: [number, number][], l: typeof A) => { const R = l.r * 0.92; let i = 0; while (i < p.length - 2 && Math.hypot(p[i][0] - l.x, p[i][1] - l.z) < R) i++; if (i > 0) { const a = p[i - 1], b = p[i]; const da = Math.hypot(a[0] - l.x, a[1] - l.z), db = Math.hypot(b[0] - l.x, b[1] - l.z); const t = sat((R - da) / (db - da || 1)); return [[lerp(a[0], b[0], t), lerp(a[1], b[1], t)] as [number, number], ...p.slice(i)]; } return p; };
    pts = trim(pts, A); pts = trim(pts.reverse(), Z).reverse();
    const sp = smoothPath(pts, 4);
    let len = 0;
    for (let i = 1; i < sp.length; i++) len += Math.hypot(sp[i][0] - sp[i - 1][0], sp[i][1] - sp[i - 1][1]);
    // grade the road bed
    const hs = sp.map((p) => Math.max(r.h(p[0], p[1]), 0.9));
    const wet = sp.map((p) => r.h(p[0], p[1]) < r.waterAt(p[0], p[1]) + 0.15);
    for (let it = 0; it < 14; it++) for (let i = 1; i < hs.length - 1; i++) hs[i] = (hs[i - 1] + hs[i] * 2 + hs[i + 1]) / 4;
    const n = r.hn;
    for (let i = 0; i < sp.length; i++) {
      if (wet[i]) continue;
      const R = rd.w / 2 + 5;
      for (let jj = Math.floor((sp[i][1] - R + H) / r.hs); jj <= Math.ceil((sp[i][1] + R + H) / r.hs); jj++) for (let ii = Math.floor((sp[i][0] - R + H) / r.hs); ii <= Math.ceil((sp[i][0] + R + H) / r.hs); ii++) {
        if (ii < 0 || jj < 0 || ii >= n || jj >= n) continue;
        const d = Math.hypot(ii * r.hs - H - sp[i][0], jj * r.hs - H - sp[i][1]);
        if (d > R) continue;
        const k = jj * n + ii;
        if (r.height[k] < r.water[k] + 0.1) continue;
        r.height[k] = lerp(hs[i], r.height[k], smooth(rd.w / 2 + 0.5, R, d) * 0.5 + 0.5 * smooth(0, R, d));
      }
      const kn = r.kn, w = rd.w / 2 + 0.7;
      for (let jj = Math.floor(sp[i][1] - w + H); jj <= sp[i][1] + w + H; jj++) for (let ii = Math.floor(sp[i][0] - w + H); ii <= sp[i][0] + w + H; ii++) {
        if (ii < 0 || jj < 0 || ii >= kn || jj >= kn) continue;
        const d = Math.hypot(ii + 0.5 - H - sp[i][0], jj + 0.5 - H - sp[i][1]);
        if (d < w * (0.75 + 0.5 * hash2(ii, jj, 5))) r.kind[jj * kn + ii] = GROUND[rd.kind].id;
      }
    }
    // bridges over every wet run
    for (let i = 0; i < sp.length; i++) if (wet[i]) {
      let e = i; while (e < sp.length - 1 && wet[e]) e++;
      let s0 = Math.max(0, i - 1);
      const p = sp[s0], q = sp[e];
      const key = `${Math.round(p[0] / 40)},${Math.round(p[1] / 40)}`;
      if (!bridged.has(key) && Math.hypot(p[0] - q[0], p[1] - q[1]) < 90 && ![A, Z].some((l) => Math.hypot(p[0] - l.x, p[1] - l.z) < l.r * 0.8)) {
        bridged.add(key);
        B.bridge(p, q, { w: rd.w + 0.4, mat: rd.kind === 'cobble' ? 'stone' : 'plank', lamps: rd.kind === 'cobble', hump: Math.min(1.6, 0.05 * Math.hypot(p[0] - q[0], p[1] - q[1])) });
      }
      i = e;
    }
    out.push({ a: rd.a, b: rd.b, pts: sp, len });
  }
  bridged.clear();
  return out;
}
const bridged = new Set<string>();

/** Wild trees, boulders, wayside details and creature dens. */
export function growWilds(r: Realm, roads: Road[], locMask: (x: number, z: number) => number, near?: { x: number; z: number; r: number }) {
  const rng = new Rng('wilds');
  const H = r.half - 12;
  const roadKinds = new Set<number>([GROUND.path.id, GROUND.cobble.id, GROUND.plank.id, GROUND.flagstone.id, GROUND.lava.id]);
  const nearRoad = (x: number, z: number) => { for (const [a, b] of [[0, 0], [1.6, 0], [-1.6, 0], [0, 1.6], [0, -1.6]]) if (roadKinds.has(r.kind[r.kidx(x + a, z + b)])) return true; return false; };
  const step = 7;
  for (let z = -H; z < H; z += step) for (let x = -H; x < H; x += step) {
    const px = x + rng.range(0, step), pz = z + rng.range(0, step);
    if (near && Math.hypot(px - near.x, pz - near.z) > near.r) continue;
    const h = r.h(px, pz), w = r.waterAt(px, pz);
    if (h < w + 0.25) continue;
    const m = locMask(px, pz);
    if (m > 0) continue;
    const b = biomeWeights(px, pz);
    const dens = fbm(px * 0.012 + 5, pz * 0.012, 3, 131);
    const sl = r.slope(px, pz);
    if (sl > 1.0 || nearRoad(px, pz)) continue;
    let kinds: [TreeKind, number][] = [['oak', 3], ['birch', 2], ['maple', 1.2], ['bush', 2.5]], p = smooth(0.5, 0.68, dens) * 0.75 + 0.035, s0 = 0.75, s1 = 1.35;
    if (b.ash > 0.5) { kinds = [['dead', 1]]; p = 0.05 + 0.1 * dens; }
    else if (b.mountain > 0.5) { kinds = h > 62 ? [['pine', 1]] : [['pine', 6], ['bush', 0.6], ['dead', 0.3]]; p = h > 84 ? 0 : smooth(0.42, 0.6, dens) * 0.62 + 0.05; }
    else if (b.desert > 0.5) { kinds = [['cactus', 3], ['bush', 1], ['dead', 1]]; p = 0.035; if (h < 3) { kinds = [['palm', 1]]; p = 0.3; } }
    else if (b.swamp > 0.5) { kinds = [['willow', 3], ['dead', 2], ['bush', 1.5], ['shroom', 0.35]]; p = 0.1 + smooth(0.45, 0.65, dens) * 0.4; }
    else if (b.forest > 0.5) { kinds = [['oak', 4], ['maple', 2.4], ['birch', 1.6], ['pine', 1.5], ['bush', 2], ['willow', 0.4]]; p = 0.3 + smooth(0.35, 0.55, dens) * 0.55; s0 = 0.9; s1 = 1.75; }
    else if (pz > 600) { kinds = [['palm', 1], ['bush', 1.4]]; p = 0.09; }
    if (rng.next() < p) r.addTree(TREE_ID[rng.weighted(kinds)], px, h - 0.1, pz, rng.range(s0, s1), rng.range(0, 6.28));
  }
  // boulders and oddments
  const B = new Builder(r, 'wild', 0, 0, 0, 'wildprops');
  for (let i = 0; i < 2300; i++) {
    const x = rng.range(-H, H), z = rng.range(-H, H);
    if (locMask(x, z) > 0 || nearRoad(x, z) || r.h(x, z) < r.waterAt(x, z) - 0.5) continue;
    const b = biomeWeights(x, z);
    if (rng.next() > 0.25 + b.mountain * 0.7 + b.desert * 0.3 + b.ash * 0.6) continue;
    const mat = b.ash > 0.5 ? 'darkstone' : b.desert > 0.5 ? 'sandstone' : 'stone';
    const s = rng.range(0.4, 1.3) * (rng.chance(0.12) ? 2.6 : 1);
    B.rock(x, z, s, mat);
    if (rng.chance(0.4)) B.rock(x + s * 1.3, z + rng.range(-1, 1), s * 0.5, mat);
  }
  // waystones and lanterns along the roads
  for (const rd of roads) for (let i = 14; i < rd.pts.length - 14; i += 22) {
    const [x, z] = rd.pts[i], [x2, z2] = rd.pts[i + 1];
    const a = Math.atan2(x2 - x, z2 - z), o = 3.6 * (rng.chance(0.5) ? 1 : -1);
    const px = x + Math.cos(a) * o, pz = z - Math.sin(a) * o;
    if (r.h(px, pz) < r.waterAt(px, pz) + 0.3) continue;
    const k = rng.next();
    if (k < 0.35) B.lamp(px, pz, 0xffa850, 2.4);
    else if (k < 0.6) { const y = r.h(px, pz); B.box('stone', px, y - 0.2, pz, 0.45, 1.3, 0.3, { yaw: a, color: shade(0x77787c, rng.range(0.8, 1.1)) }); }
  }
  // dens
  const dens: [string, number, (b: ReturnType<typeof biomeWeights>, h: number) => boolean][] = [
    ['wolf', 16, (b, h) => b.forest > 0.5 || (b.mountain > 0.5 && h < 60)], ['deer', 22, (b) => b.desert + b.ash + b.swamp < 0.3], ['boar', 14, (b) => b.desert + b.ash + b.mountain < 0.3],
    ['spider', 8, (b) => b.forest > 0.6], ['scorpion', 12, (b) => b.desert > 0.6], ['crab', 7, (b, h) => h < 2.2 && b.swamp < 0.5], ['drake', 7, (b) => b.ash > 0.6],
    ['troll', 6, (b) => b.mountain > 0.7], ['ogre', 6, (b) => b.swamp > 0.6 || b.forest > 0.7], ['wisp', 9, (b) => b.swamp > 0.6], ['skeleton', 9, (b) => b.desert < 0.4], ['bandit', 14, (b) => b.ash + b.swamp < 0.5], ['wraith', 5, (b) => b.swamp > 0.5 || b.ash > 0.5], ['golem', 4, (b) => b.mountain > 0.7],
  ];
  for (const [c, count, ok] of dens) for (let i = 0, tries = 0; i < count && tries < 400; tries++) {
    const x = rng.range(-H, H), z = rng.range(-H, H), h = r.h(x, z);
    if (h < r.waterAt(x, z) + 0.3 || locMask(x, z) > 0 || r.slope(x, z) > 0.8 || !ok(biomeWeights(x, z), h)) continue;
    if (nearRoad(x, z)) continue;
    const pack: Record<string, number> = { wolf: 4, deer: 4, boar: 3, spider: 4, scorpion: 3, crab: 4, drake: 2, troll: 1, ogre: 1, wisp: 3, skeleton: 4, bandit: 4, wraith: 2, golem: 1 };
    B.lair(x, z, c, pack[c]);
    if (c === 'bandit') { B.campfire(x, z); B.tent(x + 4, z - 2, -1.2, 0x5a4a3c); B.tent(x - 4, z - 1.5, 1.1, 0x6a4a34); B.crate(x + 2, z + 3); if (rng.chance(0.5)) B.chest(x - 1, z - 4, 2); }
    if (c === 'skeleton') { for (let k = 0; k < 5; k++) B.grave(x + rng.range(-6, 6), z + rng.range(-6, 6), rng.range(-0.3, 0.3)); B.ruin(x, z - 8, rng.range(0, 3), 6, 5, 2.6); if (rng.chance(0.6)) B.chest(x, z - 8, 2); }
    if (c === 'spider') B.rocks(x, z, 6, 6, 0.8, 2);
    if (c === 'ogre' || c === 'troll') { for (let k = 0; k < 6; k++) B.beam('bone', [x + rng.range(-4, 4), h, z + rng.range(-4, 4)], [x + rng.range(-4, 4), h + 0.3, z + rng.range(-4, 4)], 0.14); if (rng.chance(0.7)) B.chest(x + 2, z - 2, 3); }
    i++;
  }
}
