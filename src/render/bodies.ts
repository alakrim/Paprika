// Procedural bodies. Everything alive is drawn from primitive "bones"; the same draw call can be recorded
// and handed to the physics layer, so any creature of any size can become a ragdoll.
import { clamp, hash2, lerp, sat, TAU } from '../core/math';
import { Physics, RAPIER, G as PG } from '../physics/physics';
import { MATS, MatName } from '../world/materials';
import { F, SHAPE_ID, ShapeName } from '../world/realm';
import type { DynBatch, HairBatch } from './renderer';

export type WeaponKind = 'none' | 'sword' | 'greatsword' | 'axe' | 'hammer' | 'spear' | 'dagger' | 'staff' | 'bow' | 'tool' | 'torch' | 'bucket' | 'claw';
export interface Look {
  body: string; scale: number; skin: number; cloth: number; cloth2: number; hair: number;
  robe?: boolean; hood?: boolean; hat?: 'brim' | 'helm' | 'cone' | 'crown' | 'none'; armor?: number; cape?: number; horns?: boolean; ears?: boolean; stout?: number; glow?: number; beard?: boolean;
  weapon: WeaponKind; weaponColor?: number; shield?: boolean; chained?: boolean; pack?: boolean; mask?: boolean;
}
export type Anim = 'idle' | 'attack' | 'cast' | 'dodge' | 'stagger' | 'down' | 'sit' | 'sleep' | 'work' | 'block' | 'carry' | 'bow' | 'cheer' | 'fly' | 'roar';
export interface Posed {
  x: number; y: number; z: number; yaw: number; look: Look; speed: number; phase: number; anim: Anim; at: number; swing: number; seed: number; air: number;
  hand: Float32Array; // smoothed local positions: R xyz, L xyz, weapon dir xyz
  tip: Float32Array; base: Float32Array; // world weapon tip/base this frame
  flash: number; trail?: number[][]; path?: number[][];
}
/** one hair, straw or thread of a recorded body */
export interface SRec { bone: number; a: [number, number, number]; d: [number, number, number]; w: number; c: number; n: [number, number, number]; prof: number; flex: number; rnd: number }
export type RecList = Rec[] & { strokes?: SRec[] };
export interface Rec { bone: number; parent: number; shape: number; p: [number, number, number]; q: [number, number, number, number]; s: [number, number, number]; color: number; mat: number; flags: number }

const SH = SHAPE_ID; const M = (n: MatName) => MATS[n].id;
const mulc = (c: number, k: number) => (clamp(((c >> 16) & 255) * k, 0, 255) << 16) | (clamp(((c >> 8) & 255) * k, 0, 255) << 8) | clamp((c & 255) * k, 0, 255);
const mixc = (a: number, b: number, t: number) => { const f = (s: number) => Math.round(lerp((a >> s) & 255, (b >> s) & 255, t)); return (f(16) << 16) | (f(8) << 8) | f(0); };
const WLEN: Record<WeaponKind, number> = { none: 0, sword: 1.05, greatsword: 1.65, axe: 1.0, hammer: 1.15, spear: 2.1, dagger: 0.5, staff: 1.7, bow: 1.2, tool: 0.8, torch: 0.7, bucket: 0.1, claw: 0.4 };

export class BodyDrawer {
  rec: RecList | null = null;
  /** strokes go here; null draws none. fx, fz: where the camera looks, reach: distance at which hair thins out */
  hair: HairBatch | null = null; fx = 0; fz = 0; reach = 34; private det = 1;
  private c = 1; private s = 0; private X = 0; private Y = 0; private Z = 0; private yaw = 0; private k = 1; private id = 0; private bone = 0; private par = -1; private tint = 0; private pitch = 0; private roll = 0; private ghost = false;
  constructor(public b: DynBatch) {}
  frame(x: number, y: number, z: number, yaw: number, scale: number, id: number, flash = 0) { this.X = x; this.Y = y; this.Z = z; this.yaw = yaw; this.c = Math.cos(yaw); this.s = Math.sin(yaw); this.k = scale; this.id = (id % 97) + 3; this.tint = flash; this.pitch = this.roll = 0; this.det = this.rec ? 1 : this.hair ? clamp(1.25 - Math.hypot(x - this.fx, z - this.fz) / (this.reach * Math.max(1, scale * 0.6)), 0, 1) : 0; }
  /** a stroke from local a along d */
  S(x: number, y: number, z: number, dx: number, dy: number, dz: number, w: number, col: number, nx: number, ny: number, nz: number, prof = 0, flex = 0, rnd = 0.5) {
    const A = this.w(x, y, z), B = this.w(x + dx, y + dy, z + dz), d: [number, number, number] = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], n: [number, number, number] = [nx * this.c + nz * this.s, ny, -nx * this.s + nz * this.c]; if (this.tint > 0) col = mulc(col, 1 + this.tint * 2.5);
    if (this.rec) (this.rec.strokes ??= []).push({ bone: this.bone, a: A, d, w: w * this.k, c: col, n, prof, flex, rnd }); this.hair?.push(A[0], A[1], A[2], d[0], d[1], d[2], w * this.k, col, n[0], n[1], n[2], prof, flex, rnd);
  }
  /** cover an ellipsoid with fur lying toward (0, down, back) */
  pelt(cx: number, cy: number, cz: number, rx: number, ry: number, rz: number, n: number, len: number, w: number, col: number, back = -0.8, down = -0.35, lift = 0.42, y0 = -0.75, prof = 0) {
    n = Math.round(n * this.det); for (let i = 0; i < n; i++) { const u = lerp(y0, 1, (i + 0.5) / n), a = i * 2.39996 + 0.7, q = Math.sqrt(1 - u * u), X = Math.cos(a) * q, Z = Math.sin(a) * q, h = (i * 0.618034) % 1, h2 = (i * 0.381966 + 0.13) % 1, L = len * (0.65 + 0.7 * h); let dx = X * lift + (h2 - 0.5) * 0.35, dy = u * lift + down * (1 - Math.abs(u) * 0.6), dz = Z * lift + back; const l = L / (Math.hypot(dx, dy, dz) || 1); this.S(cx + X * rx * 0.94, cy + u * ry * 0.94, cz + Z * rz * 0.94, dx * l, dy * l, dz * l, w * (0.75 + 0.5 * h2), mulc(col, (0.62 + 0.75 * h2) * (0.86 + 0.24 * u)), X, u + 0.2, Z, prof, 0.12, h); }
  }
  /** ragged cloth: long folds and a frayed hem round a flared skirt or cape (a0..a1, 0 = front) */
  frays(cx: number, y0: number, cz: number, y1: number, r0x: number, r0z: number, r1x: number, r1z: number, oz: number, n: number, col: number, a0 = 0, a1 = TAU, rag = 0.16) {
    n = Math.round(n * this.det); for (let i = 0; i < n; i++) { const h = (i * 0.618034) % 1, h2 = (i * 0.7548 + 0.31) % 1, a = lerp(a0, a1, (i + 0.5) / n), X = Math.sin(a), Z = Math.cos(a), fold = Math.sin(a * 7 + 0.6), k = 1 + 0.05 * fold;
      if (i % 3) this.S(cx + X * r0x * k, y0 + 0.03, cz + Z * r0z * k + oz, X * 0.05, -rag * (0.45 + h), Z * 0.05, 0.05 + 0.03 * h2, mulc(col, 0.55 + 0.6 * h2), X, 0.15, Z, 0, 0.3, h);
      else { const t0 = 0.12 + 0.3 * h, t1 = 1, px = lerp(r1x, r0x * k, t0), pz = lerp(r1z, r0z * k, t0); this.S(cx + X * (px + 0.008), lerp(y1, y0, t0), cz + Z * (pz + 0.008) + oz * t0, X * (r0x * k - px), (y0 - y1) * (t1 - t0) * 0.96, Z * (r0z * k - pz) + oz * (1 - t0), 0.035 + 0.03 * h2, mulc(col, fold > 0 ? 1.02 + 0.22 * h2 : 0.6 + 0.2 * h2), X, 0.1, Z, 0, 0.05, h); } }
  }
  B(bone: number, parent: number) { this.bone = bone; this.par = parent; }
  w(x: number, y: number, z: number): [number, number, number] { const k = this.k; if (this.pitch || this.roll) { const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch); const y1 = y * cp - z * sp, z1 = y * sp + z * cp; const cr = Math.cos(this.roll), sr = Math.sin(this.roll); x = x * cr - y1 * sr; y = arguments[0] * sr + y1 * cr; z = z1; } return [this.X + (x * this.c + z * this.s) * k, this.Y + y * k, this.Z + (-x * this.s + z * this.c) * k]; }
  private put(sh: number, p: [number, number, number], sx: number, sy: number, sz: number, q: [number, number, number, number], color: number, mat: number, fl = 0) {
    if (this.tint > 0) color = mulc(color, 1 + this.tint * 2.5) | (this.tint > 0.5 ? 0x604030 : 0);
    if (this.rec) this.rec.push({ bone: this.bone, parent: this.par, shape: sh, p, q, s: [sx, sy, sz], color, mat, flags: fl });
    this.b.push(sh, p[0], p[1], p[2], sx, sy, sz, q[0], q[1], q[2], q[3], color, mat, this.id, fl);
  }
  /** primitive standing at local (x,y,z), extra yaw/pitch/roll */
  P(sh: ShapeName, mat: MatName, x: number, y: number, z: number, sx: number, sy: number, sz: number, color: number, yaw = 0, pitch = 0, roll = 0, fl = 0) {
    const a = (this.yaw + yaw) / 2, p = (pitch + this.pitch) / 2, r = (roll + this.roll) / 2, cy = Math.cos(a), sy2 = Math.sin(a), cp = Math.cos(p), sp = Math.sin(p), cr = Math.cos(r), sr = Math.sin(r), k = this.k;
    this.put(SH[sh], this.w(x, y, z), sx * k, sy * k, sz * k, [cy * sp * cr + sy2 * cp * sr, sy2 * cp * cr - cy * sp * sr, cy * cp * sr - sy2 * sp * cr, cy * cp * cr + sy2 * sp * sr], color, M(mat), fl);
  }
  /** limb from a to b (local) */
  L(sh: ShapeName, mat: MatName, ax: number, ay: number, az: number, bx: number, by: number, bz: number, w: number, d: number, color: number, fl = 0) {
    const A = this.w(ax, ay, az), B = this.w(bx, by, bz); let dx = B[0] - A[0], dy = B[1] - A[1], dz = B[2] - A[2]; const l = Math.hypot(dx, dy, dz) || 1e-4; dx /= l; dy /= l; dz /= l;
    // up -> dir, composed with body yaw
    let qx = dz, qz = -dx, qw = 1 + dy; if (qw < 1e-4) { qx = 1; qz = 0; qw = 0; } const n = 1 / Math.hypot(qx, qz, qw); qx *= n; qz *= n; qw *= n; const cy = Math.cos(this.yaw / 2), sy = Math.sin(this.yaw / 2);
    this.put(SH[sh], A, w * this.k, l, d * this.k, [qx * cy - qz * sy, qw * sy, qz * cy + qx * sy, qw * cy], color, M(mat), fl);
  }
  /** two-segment limb with a bent joint */
  limb2(bone: number, par: number, mat: MatName, a: number[], b: number[], bend: [number, number, number], len: number, w1: number, w2: number, c1: number, c2: number, mat2: MatName = mat) {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], d = Math.min(Math.hypot(dx, dy, dz), len * 0.998), h = Math.sqrt(Math.max(0, (len / 2) ** 2 - (d / 2) ** 2));
    const kx = (a[0] + b[0]) / 2 + bend[0] * h, ky = (a[1] + b[1]) / 2 + bend[1] * h, kz = (a[2] + b[2]) / 2 + bend[2] * h;
    this.B(bone, par); const r = mat === 'stone'; this.L(r ? 'rock' : 'limb', mat, a[0], a[1], a[2], kx, ky, kz, w1 * (r ? 1.35 : 1.18), w1 * (r ? 1.35 : 1.18), c1); this.B(bone + 1, bone); this.L(r ? 'rock' : 'limb', mat2, kx, ky, kz, b[0], b[1], b[2], w2 * (r ? 1.4 : 1.15), w2 * (r ? 1.4 : 1.15), c2);
  }

  draw(o: Posed, t: number, dt: number) {
    const k = o.look.body;
    if (k === 'human' || k === 'skeleton' || k === 'golem' || k === 'ogre' || k === 'troll' || k === 'wraith') this.humanoid(o, t, dt);
    else if (k === 'wolf' || k === 'boar' || k === 'deer' || k === 'drake' || k === 'rat' || k === 'ox') this.quad(o, t);
    else if (k === 'spider' || k === 'scorpion' || k === 'crab') this.arth(o, t);
    else if (k === 'bat' || k === 'wisp') this.flyer(o, t);
    else if (k === 'wyrm') this.wyrm(o, t);
    else if (k === 'titan') this.titan(o, t);
    else this.humanoid(o, t, dt);
  }

  private humanoid(o: Posed, t: number, dt: number) {
    const L = o.look, st = L.stout ?? 1, big = L.body === 'golem' || L.body === 'ogre' || L.body === 'troll', bony = L.body === 'skeleton', wr = L.body === 'wraith';
    const sm: MatName = bony ? 'bone' : L.body === 'golem' ? 'stone' : 'skin', cm: MatName = L.body === 'golem' ? 'stone' : bony ? 'bone' : big ? 'leather' : L.robe || wr ? 'robe' : 'leather';
    let y = o.y; const lying = o.anim === 'down' || o.anim === 'sleep'; const sit = o.anim === 'sit';
    if (wr) y += 0.35 + Math.sin(t * 1.7 + o.seed) * 0.12;
    this.frame(o.x, y, o.z, o.yaw, L.scale, o.seed | 0, o.flash);
    const v = clamp(o.speed / 5, 0, 1.7), ph = o.phase, sw = Math.sin(ph), cw = Math.cos(ph), run = sat((o.speed - 3.4) / 3);
    const br = Math.sin(t * 1.6 + o.seed) * 0.012, bob = Math.abs(cw) * 0.05 * v;
    let lean = v * 0.13 + run * 0.12, side = 0, tw = sw * 0.12 * v, hipY = 0.92 - run * 0.05 + bob; const a = o.at;
    if (lying) { this.pitch = -Math.PI / 2 + 0.06; this.Y += 0.22 * L.scale; hipY = 0.92; } if (sit) hipY = 0.45;
    if (o.air > 0.05) { hipY += 0.02; lean += 0.15; }
    // arms: target hand positions, weapon direction
    const A = o.hand; let rx = 0.36 * st, ry = 0.88 + sw * 0.04, rz = 0.12 - sw * 0.34 * v, lx = -0.36 * st, ly = 0.88, lz = 0.12 + sw * 0.34 * v, wx = 0.1, wy = -0.35, wz = 0.95, rate = 14;
    if (L.weapon === 'staff' || L.weapon === 'spear' || L.weapon === 'torch') { ry = 1.12; rz = 0.34 - sw * 0.08 * v; wx = 0; wy = 1; wz = 0.12 + run * 0.4; } if (L.weapon === 'greatsword') { wx = -0.25; wy = 0.75; wz = -0.7; ry = 1.2; rz = 0.24; }
    if (L.weapon === 'bow') { wx = 0; wy = 1; wz = 0; }
    if (run > 0.3 && L.weapon !== 'none' && L.weapon !== 'staff' && L.weapon !== 'spear') { wy = -0.15; wz = -0.95; wx = 0.35; rz -= 0.25; }
    if (o.anim === 'attack') {
      rate = 60; // swing styles: 0/1 cross slashes, 2 overhead, 3 spin, 4 thrust
      const wind = sat(a / 0.32), hit = sat((a - 0.32) / 0.2), rec = sat((a - 0.62) / 0.38), e = hit * hit * (3 - 2 * hit); const s = o.swing;
      if (s === 2) { const an = lerp(2.5, -0.55, e) * (1 - rec * 0.4); const q = lerp(1, 0, 0) * an; ry = 1.25 + Math.sin(q) * 0.62; rz = 0.1 + Math.cos(q) * 0.55; rx = 0.12; wx = 0; wy = Math.sin(q + 0.35 * (1 - e)); wz = Math.cos(q + 0.35 * (1 - e)); lean += lerp(-0.18 * wind, 0.42, e) * (1 - rec); }
      else if (s === 4) { const ex = lerp(-0.25 * wind, 0.75, e) * (1 - rec); rx = 0.2; ry = 1.12; rz = 0.2 + ex; wx = 0; wy = 0.02; wz = 1; lean += ex * 0.35; tw += -ex * 0.6; }
      else { const dir = s === 1 ? -1 : 1, sweep = s === 3 ? 0 : lerp(1.9 * wind, -1.75, e) * dir * (1 - rec * 0.5), an = sweep; rx = Math.sin(an) * 0.6 + 0.05; rz = Math.cos(an) * 0.6; ry = 1.18 + (s === 1 ? 0.12 : -0.05) - e * 0.12; wx = Math.sin(an * 1.25); wz = Math.cos(an * 1.25); wy = lerp(0.35, -0.12, e); tw += an * 0.42; lean += 0.14 * e * (1 - rec); if (s === 3) { this.yaw -= e * TAU; this.c = Math.cos(this.yaw); this.s = Math.sin(this.yaw); rx = 0.6; rz = 0.25; wx = 0.95; wz = 0.3; wy = -0.05; } }
      lx = -0.4; ly = 1.05; lz = -0.1 + 0.2 * (1 - e); if (L.weapon === 'greatsword' || L.weapon === 'hammer' || L.weapon === 'spear' || L.weapon === 'staff') { lx = rx - 0.22 * wx - 0.08; ly = ry - 0.22 * wy; lz = rz - 0.22 * wz; }
    } else if (o.anim === 'cast') { const e = Math.sin(sat(a) * Math.PI); rx = 0.3; ry = 1.2 + e * 0.55; rz = 0.35 + e * 0.25; lx = -0.3; ly = ry; lz = rz; wy = 1; wz = 0.3; wx = 0; lean -= e * 0.1; rate = 30; }
    else if (o.anim === 'bow') { rx = 0.02; ry = 1.32; rz = 0.62; lx = -0.02; ly = 1.32; lz = 0.62 - sat(a * 1.6) * 0.5; wx = 0; wy = 1; wz = 0; tw += 0.5; }
    else if (o.anim === 'block') { lx = -0.1; ly = 1.2; lz = 0.5; rx = 0.25; ry = 1.25; rz = 0.35; wx = -0.8; wy = 0.6; wz = 0.2; }
    else if (o.anim === 'dodge') { lean += 0.55 * Math.sin(sat(a) * Math.PI); hipY -= 0.28 * Math.sin(sat(a) * Math.PI); rz = -0.4; lz = -0.4; wz = -1; }
    else if (o.anim === 'stagger') { lean -= 0.35 * (1 - a); side = 0.15 * Math.sin(a * 9); ry = 1.1; ly = 1.1; rx = 0.55; lx = -0.55; }
    else if (o.anim === 'work') { const q = Math.pow(Math.abs(Math.sin(t * 2.6 + o.seed)), 0.6); rx = 0.18; ry = 0.95 + q * 0.7; rz = 0.45 - q * 0.15; wx = 0; wy = 0.2 + q; wz = 1 - q; lean += 0.28 - q * 0.2; lx = -0.2; lz = 0.4; }
    else if (o.anim === 'carry') { rx = 0.24; ry = 0.98; rz = 0.42; lx = -0.24; ly = 0.98; lz = 0.42; } else if (o.anim === 'cheer') { ry = 1.75 + Math.sin(t * 9 + o.seed) * 0.1; rx = 0.35; ly = 1.7; lx = -0.4; wy = 1; wz = 0; } else if (o.anim === 'roar') { ry = 1.5; ly = 1.5; rx = 0.75; lx = -0.75; rz = lz = 0.1; lean -= 0.25; }
    else if (sit) { ry = 0.62; ly = 0.62; rz = 0.4; lz = 0.4; } else if (lying) { ry = 0.8; ly = 0.8; rz = 0.02; lz = 0.02; rx = 0.42; lx = -0.42; wx = 0.4; wy = -0.9; wz = 0; }
    if (L.chained) { rx = 0.1; lx = -0.1; ry = ly = 0.92; rz = lz = 0.32; }
    const f = 1 - Math.exp(-rate * dt), T = [rx, ry, rz, lx, ly, lz, wx, wy, wz]; for (let i = 0; i < 9; i++) A[i] += (T[i] - A[i]) * f;
    // spine
    const cl = Math.cos(lean), sl = Math.sin(lean), chY = hipY + 0.5 * cl, chZ = 0.5 * sl, wS = (big ? 0.78 : bony ? 0.34 : 0.44) * st, dS = (big ? 0.6 : bony ? 0.2 : 0.27) * (st > 1.1 ? 1.25 : 1);
    this.B(0, -1); const body = L.cloth, golem = L.body === 'golem', plate = (L.armor ?? 0) > 1;
    if (golem) { this.P('rock', 'stone', side, hipY - 0.2, 0, wS * 1.35, 0.6, dS * 1.4, mulc(body, 0.85), tw * 0.4, lean); this.P('rock', 'stone', side, hipY + 0.1 * cl, 0.16 * sl, wS * 1.75, 0.78 + br, dS * 1.65, body, tw, lean); this.pelt(0, chY + 0.02, chZ, wS * 0.8, 0.34, dS * 0.75, 70, 0.17, 0.04, 0x5c6e36, 0, 0.3, 0.5, 0.35); }
    else { this.P('torso', plate ? 'steel' : cm, side, hipY - 0.1, 0, wS * (bony ? 0.8 : 1.22), 0.78 + br, dS * (big ? 1.5 : 1.42), plate ? 0x64666e : body, tw * 0.8, lean, side); if (big) { this.pelt(0, hipY + 0.42 * cl, 0.4 * sl - 0.03, wS * 0.64, 0.38, dS * 0.72, 130, 0.24, 0.045, mulc(L.hair || L.cloth, 0.9), -0.3, -0.7, 0.35, -0.2); this.frays(0, hipY - 0.45, 0, hipY + 0.05, wS * 0.62, dS * 0.75, wS * 0.58, dS * 0.68, 0, 34, L.cloth2, 0, TAU, 0.3); } }
    if (!bony && !big) { this.L('box', 'leather', -wS * 0.52, hipY + 0.5 * cl, chZ + dS * 0.32, wS * 0.42, hipY + 0.12, dS * 0.66, 0.055, 0.02, 0x3a2a1c); if (!L.hood && hash2(o.seed, 7) > 0.35) { this.P('sphere', 'cloth', 0, chY + 0.02, chZ - 0.01, 0.31, 0.17, 0.31, L.cloth2, tw, lean); this.frays(0, chY + 0.0, chZ, chY + 0.12, 0.17, 0.17, 0.14, 0.14, 0, 16, L.cloth2, 0, TAU, 0.1); } }
    if (bony) this.frays(0, hipY - 0.2, 0, hipY + 0.12, 0.2, 0.15, 0.16, 0.12, 0, 26, mulc(L.cloth2, 0.8), 0, TAU, 0.34);
    if (bony) for (let i = 0; i < 3; i++) this.P('box', 'bone', 0, hipY + 0.24 + i * 0.12, 0.05, 0.4, 0.05, 0.28, L.skin, tw, lean); if ((L.armor ?? 0) > 0) for (const s of [-1, 1]) this.P('sphere', 'steel', s * wS * 0.62, chY + 0.06, chZ, 0.23, 0.17, 0.27, 0x5f626c, tw);
    if (!bony && !big) this.P('cyl', 'leather', side, hipY + 0.08, 0.02, wS * 1.08, 0.075, dS * 1.26, 0x3a2a1c, tw * 0.6, lean);
    if (L.pack) this.P('box', 'leather', 0, hipY + 0.15, -dS * 0.95, 0.42, 0.52, 0.3, 0x5a4028, tw, lean);
    // head
    const hy = chY + (big ? 0.12 : 0.2), hz = chZ + 0.03 + lean * 0.12, hs = big ? 0.42 : 1; this.B(1, 0); const look = Math.sin(t * 0.5 + o.seed * 3) * 0.25 * (1 - v);
    if (!big) { this.P('sphere', sm, 0, hy, hz, 0.25, 0.3, 0.27, L.skin, tw * 0.3 + look, lean * 0.4); if (bony) this.P('box', 'bone', 0, hy - 0.04, hz + 0.05, 0.15, 0.1, 0.16, mulc(L.skin, 0.8), look); } else if (golem) { this.P('rock', 'stone', 0, hy - 0.12, hz + 0.1, 0.5, 0.52, 0.52, mulc(L.cloth, 1.1), look); this.P('rock', 'stone', 0, hy + 0.16, hz + 0.16, 0.5, 0.2, 0.4, mulc(L.cloth, 0.85), look); this.pelt(0, hy + 0.2, hz + 0.08, 0.24, 0.2, 0.24, 26, 0.13, 0.035, 0x6e7c40, 0, 0.3, 0.6, 0.3); }
    else { this.P('sphere', sm, 0, hy - 0.05, hz + 0.12, hs * 0.92, hs * 0.95, hs, L.skin, look); this.P('box', sm, 0, hy + 0.19, hz + 0.27, 0.36, 0.08, 0.16, mulc(L.skin, 0.7), look); this.P('torso', sm, 0, hy - 0.09, hz + 0.24, 0.36, 0.2, 0.26, mulc(L.skin, 0.82), look); this.pelt(0, hy + 0.18, hz + 0.06, 0.2, 0.2, 0.2, 60, 0.2, 0.03, mulc(L.hair || 0x3a2a20, 0.9), -0.9, -0.2, 0.3, -0.1); for (const s of [-1, 1]) this.P('cone', 'bone', s * 0.1, hy + 0.05, hz + 0.32, 0.06, 0.16, 0.06, 0xd8ccb0); }
    if (L.glow !== undefined) for (const s of L.mask ? [1] : [-1, 1]) this.P('box', 'glow', s * (big ? 0.12 : 0.065), hy + (big ? 0.2 : 0.14), hz + (big ? 0.3 : L.hood ? 0.185 : 0.125), big ? 0.09 : 0.055, big ? 0.07 : 0.04, 0.05, L.glow, look, 0, 0, F.GLOW);
    if (L.hood) { this.P('sphere', 'robe', 0, hy - 0.05, hz - 0.045, 0.37, 0.43, 0.35, mulc(L.cloth2, 0.95), tw * 0.3 + look, lean * 0.4); this.P('cone', 'robe', 0, hy + 0.2, hz - 0.14, 0.3, 0.32, 0.3, L.cloth2, look, -0.75); this.P('sphere', 'char', 0, hy + 0.01, hz + 0.075, 0.24, 0.29, 0.22, 0x0a0808, look); this.P('taper', 'robe', 0, chY - 0.1, chZ, wS * 1.35, 0.26, dS * 1.7, L.cloth2, tw, lean); if (L.mask) this.P('box', 'bone', -0.06, hy + 0.02, hz + 0.16, 0.12, 0.2, 0.05, 0xeadfc8, look); }
    else if (!bony && !big && L.hat !== 'helm') { this.P('sphere', 'hair', 0, hy + 0.09, hz - 0.035, 0.275, 0.235, 0.27, mulc(L.hair, 0.7), look); this.locks(hy, hz, L.hair, Math.floor(hash2(o.seed, 3) * 4), look, v, L.hat === 'brim' || L.hat === 'cone'); }
    if (L.beard) { this.P('cone', 'hair', 0, hy + 0.08, hz + 0.09, 0.2, 0.36, 0.13, mulc(L.hair, 0.7), look, Math.PI - 0.15); const n = Math.round(30 * this.det); for (let i = 0; i < n; i++) { const h = (i * 0.618034) % 1, u = (i + 0.5) / n * 2 - 1, X = Math.sin(u * 1.3 + look) * 0.125, Z = Math.cos(u * 1.3 + look) * 0.12; this.S(X, hy + 0.13 - 0.05 * h, hz + Z + 0.01, -X * 0.45, -(0.2 + 0.24 * h) * (1.15 - Math.abs(u) * 0.6), 0.03, 0.032, mulc(L.hair, 0.65 + 0.7 * h), X * 6, 0.1, Z * 6, 0, 0.2, h); } } if (L.ears) for (const s of [-1, 1]) this.P('cone', 'skin', s * 0.12, hy + 0.13, hz, 0.06, 0.24, 0.04, L.skin, look, -0.35, -s * 1.05); if (L.horns) for (const s of [-1, 1]) { this.L('cone', 'bone', s * 0.1, hy + 0.2, hz, s * 0.34, hy + 0.34, hz + 0.02, 0.1, 0.1, 0xc8bca0); this.L('cone', 'bone', s * 0.31, hy + 0.32, hz + 0.02, s * 0.38, hy + 0.56, hz + 0.1, 0.07, 0.07, 0xd8ccb0); }
    if (L.hat === 'brim') { this.P('cone', 'thatch', 0, hy + 0.17, hz, 0.7, 0.2, 0.7, mulc(L.cloth2, 0.8), look, lean * 0.3); const n = Math.round(54 * this.det); for (let i = 0; i < n; i++) { const h = (i * 0.618034) % 1, a = (i / n) * TAU, X = Math.sin(a), Z = Math.cos(a), r0 = 0.03 + 0.14 * h; this.S(X * r0, hy + 0.37 - r0 * 0.5, hz + Z * r0, X * (0.24 + 0.05 * h), -0.13, Z * (0.24 + 0.05 * h), 0.03, mulc(mixc(L.cloth2, 0xb09a5c, 0.6), 0.6 + 0.65 * h), X * 0.5, 1, Z * 0.5, 3, 0, h); } } if (L.hat === 'cone') { this.P('cyl', 'robe', 0, hy + 0.2, hz, 0.66, 0.04, 0.66, L.cloth2, look); this.P('cone', 'robe', 0, hy + 0.22, hz, 0.32, 0.62, 0.32, L.cloth2, look, -0.2); } if (L.hat === 'helm') { this.P('sphere', 'steel', 0, hy + 0.0, hz - 0.01, 0.33, 0.36, 0.34, 0x70747e, look); this.P('box', 'char', 0, hy + 0.13, hz + 0.13, 0.2, 0.05, 0.08, 0x101010, look); } if (L.hat === 'crown') for (let i = 0; i < 6; i++) { const q = (i / 6) * TAU; this.P('cone', 'gold', Math.sin(q) * 0.13, hy + 0.24, hz + Math.cos(q) * 0.13, 0.06, 0.18, 0.06, 0xe8b83c); }
    // legs or robe
    const hw = 0.12 * st * (big ? 1.7 : 1); const skirt = L.robe || wr;
    if (skirt) { this.B(10, 0); const fl = 0.1 + v * 0.16, H = hipY + (wr ? 0.1 : -0.02); const W = wS * 1.62 + fl * 1.2, Dp = W * 0.86 + v * 0.12, back = -v * 0.2 + Math.sin(ph * 2) * 0.015 * v; this.L('skirt', 'robe', 0, 0.03, back, 0, H + 0.12, 0, W * (1 + 0.03 * sw * v), Dp, mulc(L.cloth, 0.92)); this.frays(0, 0.05, 0, H + 0.1, W * 0.5, Dp * 0.5, W * 0.3, Dp * 0.3, back, wr ? 70 : 46, L.cloth, 0, TAU, wr ? 0.4 : 0.13); }
    const step = 0.42 * v, lift = 0.24 * v; for (const s of [-1, 1]) {
      const p = s > 0 ? ph : ph + Math.PI; let fx = s * (hw + 0.02), fy = 0.06 + Math.max(0, Math.cos(p)) * lift, fz = Math.sin(p) * step; if (sit) { fy = 0.05; fz = 0.5; } if (lying) { fy = 0.02; fz = 0; } if (o.air > 0.05) { fy = 0.2 + (s > 0 ? 0.25 : 0); fz = s * 0.25; } if (o.anim === 'attack') { fz += s * -0.24; } if (wr) continue;
      const lc = mulc(L.cloth2, 0.75); if (!skirt || o.air > 0.05) this.limb2(s > 0 ? 6 : 8, 0, bony ? 'bone' : L.body === 'golem' ? 'stone' : 'leather', [s * hw, hipY, 0], [fx, fy, fz], [0, 0.05, 1], hipY + 0.01, (big ? 0.3 : bony ? 0.09 : 0.18) * st, (big ? 0.26 : bony ? 0.08 : 0.15) * st, lc, mulc(lc, 0.85)); this.B(s > 0 ? 7 : 9, s > 0 ? 6 : 8); this.P('box', L.body === 'golem' ? 'stone' : 'leather', fx, Math.max(0, fy - 0.06), fz + 0.05, big ? 0.34 : 0.13, big ? 0.16 : 0.1, big ? 0.46 : 0.27, bony ? L.skin : 0x2a1e16, 0, -Math.max(0, Math.cos(p)) * 0.4 * v); }
    if (L.cape) { this.B(0, -1); const f2 = clamp(0.08 + v * 0.5, 0, 0.95) + Math.sin(t * 3 + o.seed) * 0.03, H = chY - 0.16, len = Math.min(H, 1.25), y0 = chY + 0.1 - len * Math.cos(f2 * 0.75), z0 = chZ - len * Math.sin(f2 * 0.75), W = wS * (2.0 + v * 0.35), Dp = dS * (2.5 + v * 0.5); this.L('drape', 'robe', 0, y0, z0, 0, chY + 0.12, chZ - 0.01, W, Dp, L.cape); this.frays(0, y0 + 0.02, chZ, chY + 0.1, W * 0.5, Dp * 0.5, W * 0.3, Dp * 0.32, z0 - chZ, 54, L.cape, Math.PI * 0.42, Math.PI * 1.58, 0.17); this.P('sphere', 'robe', 0, chY + 0.0, chZ - 0.02, wS * 0.95, 0.2, dS * 1.5, mulc(L.cape, 1.08), tw, lean); }
    // arms + weapon
    const shY = chY + 0.02, sx = wS * 0.6, al = big ? 0.86 : 0.62, aw = (big ? 0.27 : bony ? 0.07 : 0.13) * (st > 1 ? 1.2 : 1), arm = (s: number, h: number, bone: number) => { const c2 = Math.cos(tw), s2 = Math.sin(tw); this.limb2(bone, 0, skirt ? 'robe' : cm, [s * sx * c2 + chZ * s2, shY, chZ * c2 - s * sx * s2], [A[h] * (big ? 1.6 : 1) + 0, A[h + 1], A[h + 2] + chZ * 0.6], [s * 0.75, -0.55, -0.35], al, aw * (skirt ? 1.35 : 1), aw, skirt ? mulc(L.cloth, 0.95) : body, bony || big ? L.skin : mulc(L.skin, 0.95), bony ? 'bone' : big ? sm : 'skin'); };
    arm(1, 0, 4); arm(-1, 3, 2);
    const hx = A[0] * (big ? 1.6 : 1), hyy = A[1], hz2 = A[2] + chZ * 0.6; let nx = A[6], ny = A[7], nz = A[8]; const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl; this.B(5, 4);
    this.weapon(L, hx, hyy, hz2, nx, ny, nz, t); const len = WLEN[L.weapon] || 0.35; const tp = this.w(hx + nx * len, hyy + ny * len, hz2 + nz * len), bs = this.w(hx + nx * len * 0.25, hyy + ny * len * 0.25, hz2 + nz * len * 0.25); o.tip.set(tp); o.base.set(bs);
    if (L.shield) { this.B(3, 2); this.P('cyl', 'wood', A[3] - 0.06, A[4], A[5] + 0.1, 0.62, 0.07, 0.62, L.cloth2, 0.5, Math.PI / 2 - 0.2); }
    if (L.chained) { this.L('box', 'rust', A[0], A[1], A[2], A[3], A[4], A[5], 0.06, 0.06, 0x6a5a50); this.P('ring', 'rust', 0, chY + 0.02, chZ - 0.04, 0.32, 0.32, 0.32, 0x7a5a48, 0, Math.PI / 2); }
    if (o.anim === 'carry') this.P('box', 'plank', 0, 0.95, 0.52, 0.55, 0.42, 0.42, 0x7d5a38);
  }
  /** hair: 0 cropped, 1 to the shoulders, 2 tied back, 3 wild */
  private locks(hy: number, hz: number, col: number, style: number, look: number, v: number, hat: boolean) {
    const n = Math.round((style === 3 ? 74 : 58) * this.det), cy = hy + 0.16, sL = Math.sin(look), cL = Math.cos(look); for (let i = 0; i < n; i++) { const u = lerp(hat ? -0.5 : -0.35, hat ? 0.35 : 1, (i + 0.5) / n), a = i * 2.39996, q = Math.sqrt(1 - u * u); let X = Math.cos(a) * q, Z = Math.sin(a) * q; if (Z > 0.35 && u < 0.45) Z = -Z; const h = (i * 0.618034) % 1, h2 = (i * 0.755 + 0.2) % 1; const x = (X * cL + Z * sL) * 0.142, z = (-X * sL + Z * cL) * 0.142 - 0.02; const L = [0.1, 0.33, 0.2, 0.24][style] * (0.7 + 0.6 * h); let dx = X * 0.35, dy = -0.75 + u * 0.35, dz = Z * 0.3 - 0.25 - v * 0.5; if (style === 3) { dx = X * 0.9 + (h - 0.5) * 0.6; dy = u * 0.7 + (h2 - 0.4) * 0.8; dz = Z * 0.8 - 0.3; } if (style === 2) { dx = -X * 0.5; dy = 0.1; dz = -0.9; } const l = L / Math.hypot(dx, dy, dz); this.S(x, cy + u * 0.125, hz + z, dx * l, dy * l, dz * l, 0.03 + 0.014 * h2, mulc(col, 0.6 + 0.85 * h2), X, u + 0.2, Z, 0, style === 1 ? 0.25 : 0.1, h); }
    if (style === 2) { const m = Math.round(16 * this.det); for (let i = 0; i < m; i++) { const h = (i * 0.618034) % 1, a = i * 2.4; this.S(Math.cos(a) * 0.03, cy + 0.02 + Math.sin(a) * 0.03, hz - 0.15, Math.cos(a) * 0.05, -0.3 - 0.12 * h, -0.1 - v * 0.25, 0.035, mulc(col, 0.6 + 0.8 * h), Math.cos(a), 0.3, -1, 0, 0.35, h); } }
  }
  private weapon(L: Look, x: number, y: number, z: number, dx: number, dy: number, dz: number, t: number) {
    const c = L.weaponColor ?? 0xa7adb8, at = (k: number): [number, number, number] => [x + dx * k, y + dy * k, z + dz * k]; const seg = (sh: ShapeName, m: MatName, a: number, b: number, w: number, d: number, col: number, fl = 0) => { const p = at(a), q = at(b); this.L(sh, m, p[0], p[1], p[2], q[0], q[1], q[2], w, d, col, fl); };
    switch (L.weapon) {
      case 'sword': seg('box', 'leather', -0.12, 0.12, 0.05, 0.05, 0x3a2a1c); seg('box', 'gold', 0.12, 0.17, 0.26, 0.08, 0xb08a3c); seg('taper', 'steel', 0.17, 1.05, 0.09, 0.035, c); break;
      case 'greatsword': seg('box', 'leather', -0.3, 0.16, 0.06, 0.06, 0x3a2a1c); seg('box', 'gold', 0.16, 0.23, 0.42, 0.1, 0x9a7a3c); seg('taper', 'steel', 0.23, 1.65, 0.17, 0.05, c); break;
      case 'dagger': seg('box', 'leather', -0.06, 0.08, 0.05, 0.05, 0x3a2a1c); seg('taper', 'steel', 0.08, 0.5, 0.07, 0.03, c); break;
      case 'axe': case 'tool': { const l = WLEN[L.weapon]; seg('box', 'wood', -0.25, l * 0.95, 0.05, 0.05, 0x5a4028); const p = at(l * 0.82); this.P('box', 'steel', p[0], p[1] - 0.1, p[2], L.weapon === 'axe' ? 0.08 : 0.06, 0.24, L.weapon === 'axe' ? 0.36 : 0.3, c); break; }
      case 'hammer': { seg('box', 'wood', -0.35, 1.1, 0.06, 0.06, 0x5a4028); const p = at(1.05); this.P('box', 'steel', p[0], p[1] - 0.12, p[2], 0.26, 0.26, 0.46, c); break; }
      case 'spear': seg('box', 'wood', -0.9, 1.75, 0.05, 0.05, 0x5a4028); seg('cone', 'steel', 1.7, 2.1, 0.12, 0.06, c); break;
      case 'staff': seg('box', 'wood', -0.95, 0.75, 0.06, 0.06, 0x4a3424); { const p = at(0.85); this.P('crystal', 'glow', p[0], p[1] - 0.12, p[2], 0.17, 0.32, 0.17, L.weaponColor ?? 0x66b8d8, t, 0, 0, F.GLOW); } break;
      case 'torch': seg('box', 'wood', -0.1, 0.5, 0.06, 0.06, 0x5a4028); seg('cone', 'glow', 0.48, 0.85, 0.16, 0.16, 0xff8a3a, F.GLOW); break;
      case 'bow': for (const s of [-1, 1]) this.L('box', 'wood', x, y, z, x, y + s * 0.42, z + 0.02 - 0.0, 0.05, 0.05, 0x6a4a2c); for (const s of [-1, 1]) this.L('box', 'wood', x, y + s * 0.42, z + 0.02, x, y + s * 0.68, z - 0.22, 0.04, 0.04, 0x6a4a2c); break;
      case 'bucket': this.P('taper', 'wood', x, y - 0.42, z + 0.05, 0.32, 0.32, 0.32, 0x6a4a2c, 0, 0, 0); break;
      default: break;
    }
  }

  private quad(o: Posed, t: number) {
    const L = o.look, C = { wolf: [0.78, 1.15, 0.36, 0.42, 0.34], boar: [0.62, 1.15, 0.52, 0.56, 0.36], deer: [1.0, 1.15, 0.34, 0.42, 0.26], drake: [0.8, 1.7, 0.56, 0.52, 0.42], rat: [0.3, 0.6, 0.24, 0.24, 0.2], ox: [1.1, 1.8, 0.75, 0.8, 0.46] }[L.body] ?? [0.8, 1.1, 0.4, 0.4, 0.3]; const [leg, len, w, h, hd] = C;
    const lie = o.anim === 'down' || o.anim === 'sleep'; this.frame(o.x, o.y, o.z, o.yaw, L.scale, o.seed | 0, o.flash); if (lie) { this.roll = Math.PI / 2 * (o.anim === 'down' ? 1 : 0.15); this.Y += 0.25 * L.scale; }
    const v = clamp(o.speed / 6, 0, 1.5), ph = o.phase, a = o.at, fm: MatName = L.body === 'drake' ? 'scale' : 'fur', bob = Math.sin(ph * 2) * 0.05 * v; let lunge = 0, rear = 0; if (o.anim === 'attack') { const e = Math.sin(sat(a / 0.75) * Math.PI); lunge = e * 0.5; rear = -Math.sin(sat(a / 0.35) * Math.PI) * 0.3; } if (o.anim === 'stagger') rear = 0.25 * (1 - a); if (o.anim === 'roar') rear = -0.5;
    const by = leg + bob; this.B(0, -1); this.P('sphere', fm, 0, by - h * 0.32, -len * 0.2, w * 1.05, h * 1.0, len * 0.72, mulc(L.skin, 0.85), 0, rear * 0.4); this.P('sphere', fm, 0, by - h * 0.42 - rear * 0.3, len * 0.2, w * 1.18, h * 1.2, len * 0.7, mulc(L.skin, 0.9), 0, rear * 0.5); const furry = L.body !== 'drake', fl = L.body === 'wolf' ? 0.15 : L.body === 'boar' ? 0.14 : L.body === 'ox' ? 0.2 : 0.08, dens = L.body === 'rat' ? 50 : 170; if (furry) { this.pelt(0, by + h * 0.18, -len * 0.2, w * 0.53, h * 0.5, len * 0.36, dens, fl, 0.022 + fl * 0.06, L.skin, -0.9, -0.42, 0.17); this.pelt(0, by + h * 0.18 - rear * 0.3, len * 0.2, w * 0.6, h * 0.6, len * 0.35, dens * 1.2, fl * 1.15, 0.022 + fl * 0.06, L.skin, -0.9, -0.42, 0.17); } if (L.body === 'boar' || L.body === 'wolf') { const m = Math.round(46 * this.det); for (let i = 0; i < m; i++) { const u = i / m, g = (i * 0.618034) % 1; this.S((g - 0.5) * 0.08, by + h * 0.66 - rear * 0.3 * (1 - u), len * (0.5 - u * 0.85), (g - 0.5) * 0.1, 0.13 + 0.12 * g, -0.16, 0.035, mulc(L.skin, 0.4 + 0.3 * g), 0, 1, 0.2, 0, 0.15, g); } }
    const hy = by + (L.body === 'deer' ? 0.62 : L.body === 'drake' ? 0.5 : 0.18) - rear * 0.9 + Math.sin(t * 1.3 + o.seed) * 0.03, hz = len * (L.body === 'deer' ? 0.62 : 0.7) + lunge; this.B(1, 0); this.L('limb', fm, 0, by + h * 0.12, len * 0.3, 0, hy + 0.05, hz - hd * 0.15, w * 0.86, w * 0.92, mulc(L.skin, 0.9)); this.P('sphere', fm, 0, hy - hd * 0.42, hz, hd * 0.92, hd * 0.88, hd * 1.15, L.skin, 0, rear); this.L('limb', fm, 0, hy - hd * 0.08, hz + hd * 0.2, 0, hy - hd * 0.2, hz + hd * 1.05, hd * 0.52, hd * 0.46, mulc(L.skin, 0.75)); this.P('sphere', 'char', 0, hy - hd * 0.2, hz + hd * 1.0, hd * 0.16, hd * 0.14, hd * 0.14, 0x181212); if (furry) { this.pelt(0, (by + hy) / 2 + h * 0.08, (len * 0.32 + hz) / 2 - 0.02, w * 0.42, w * 0.46, w * 0.5, dens * 0.6, fl * 1.1, 0.022 + fl * 0.06, L.skin, -0.7, -0.6, 0.2); this.pelt(0, hy, hz, hd * 0.44, hd * 0.42, hd * 0.52, dens * 0.35, fl * 0.55, 0.03, mulc(L.skin, 1.05), -0.9, -0.1, 0.3, -0.3); } if (o.anim === 'attack') this.P('box', 'flesh', 0, hy - hd * 0.55, hz + hd * 0.5, hd * 0.4, hd * 0.15, hd * 0.6, 0x9a3a30, 0, 0.4);
    for (const s of [-1, 1]) { this.P('cone', fm, s * hd * 0.3, hy + hd * 0.35, hz - hd * 0.2, hd * 0.24, hd * 0.5, hd * 0.16, mulc(L.skin, 0.8), 0, 0, -s * 0.25); this.P('box', 'glow', s * hd * 0.28, hy + hd * 0.12, hz + hd * 0.46, 0.05, 0.045, 0.04, L.glow ?? 0xffd070, 0, 0, 0, L.glow ? F.GLOW : F.NIGHT); if (L.body === 'boar') this.L('cone', 'bone', s * hd * 0.24, hy - hd * 0.2, hz + hd * 0.85, s * hd * 0.42, hy + hd * 0.2, hz + hd, 0.07, 0.07, 0xd8ccb0); if (L.body === 'deer' && hash2(o.seed, 1) > 0.4) { this.L('box', 'bone', s * 0.08, hy + 0.12, hz - 0.05, s * 0.3, hy + 0.55, hz - 0.16, 0.04, 0.04, 0xa8987a); this.L('box', 'bone', s * 0.2, hy + 0.35, hz - 0.1, s * 0.2, hy + 0.6, hz + 0.14, 0.03, 0.03, 0xa8987a); } if (L.body === 'ox') this.L('cone', 'bone', s * 0.2, hy + 0.15, hz, s * 0.62, hy + 0.42, hz + 0.15, 0.13, 0.13, 0xd0c4a8); if (L.body === 'drake') this.L('cone', 'bone', s * 0.12, hy + 0.12, hz - 0.1, s * 0.22, hy + 0.36, hz - 0.45, 0.09, 0.09, 0xb0a48a); }
    let i = 0; for (const f of [1, -1]) for (const s of [-1, 1]) { const p = ph + (f * s > 0 ? 0 : Math.PI) + (f > 0 ? 0 : 0.5), z0 = f > 0 ? len * 0.32 : -len * 0.38; const fz = z0 + Math.sin(p) * 0.36 * v * leg + (f > 0 ? lunge * 0.5 : 0), fy = Math.max(0, Math.cos(p)) * 0.26 * v * leg + (f > 0 ? Math.max(0, -rear) * 0.8 : 0); this.limb2(2 + i * 2, 0, fm, [s * w * 0.36, by, z0], [s * w * 0.4, fy, fz], [0, 0, f > 0 ? 1 : -1], leg * 1.04, w * 0.34, w * 0.22, mulc(L.skin, 0.85), mulc(L.skin, 0.65)); i++; }
    this.B(10, 0); const tl = L.body === 'drake' ? 5 : 2; let px = 0, py = by + h * 0.3, pz = -len * 0.48; for (let k = 0; k < tl; k++) { const q = Math.sin(t * 2.4 + k * 0.9 + o.seed) * 0.16 * (k + 1), nx = px + q * 0.4, ny = py - (L.body === 'wolf' ? 0.12 : 0.1), nz = pz - (L.body === 'drake' ? 0.36 : L.body === 'rat' ? 0.3 : 0.24); this.L('limb', fm, px, py, pz, nx, ny, nz, w * 0.4 * (1 - k / (tl + 1)), w * 0.4 * (1 - k / (tl + 1)), mulc(L.skin, 0.8)); if (furry && L.body !== 'rat') this.pelt((px + nx) / 2, (py + ny) / 2, (pz + nz) / 2, w * 0.17, w * 0.17, 0.15, L.body === 'deer' ? 8 : 26, fl * 1.2, 0.035, L.skin, -0.9, -0.4); px = nx; py = ny; pz = nz; }
    if (L.body === 'drake') for (let k = 0; k < 4; k++) this.P('cone', 'bone', 0, by + h * 0.6 - rear * 0.2, len * (0.38 - k * 0.22), 0.1, 0.26, 0.16, 0x8a5a3a, 0, -0.4);
    const tp = this.w(0, hy - hd * 0.2, hz + hd * 1.2); o.tip.set(tp); o.base.set(this.w(0, hy, hz));
  }

  private arth(o: Posed, t: number) {
    const L = o.look, crab = L.body === 'crab', sc = L.body === 'scorpion'; this.frame(o.x, o.y, o.z, o.yaw, L.scale, o.seed | 0, o.flash); if (o.anim === 'down') { this.roll = Math.PI; this.Y += 0.55 * L.scale; } const v = clamp(o.speed / 5, 0, 1.4), by = crab ? 0.42 : 0.5, a = o.at, lunge = o.anim === 'attack' ? Math.sin(sat(a / 0.7) * Math.PI) * 0.45 : 0;
    this.B(0, -1); const y = by + Math.sin(o.phase * 2) * 0.03 * v; if (crab) { this.P('dome', 'scale', 0, y - 0.05, 0, 1.15, 0.42, 0.85, L.skin); this.P('box', 'scale', 0, y - 0.18, 0, 1.0, 0.16, 0.7, mulc(L.skin, 0.7)); } else { this.P('sphere', sc ? 'scale' : 'fur', 0, y - 0.2, 0.18 + lunge * 0.4, 0.5, 0.4, 0.55, L.skin); if (!sc) { this.P('sphere', 'fur', 0, y - 0.22, -0.55, 0.85, 0.72, 0.95, mulc(L.skin, 0.85)); this.pelt(0, y + 0.14, -0.55, 0.42, 0.36, 0.47, 90, 0.13, 0.024, mulc(L.skin, 1.25), -0.5, 0.1, 0.8, -0.3); this.pelt(0, y, 0.18 + lunge * 0.4, 0.25, 0.2, 0.27, 30, 0.09, 0.02, mulc(L.skin, 1.2), -0.3, 0.2, 0.8, 0); } else for (let i = 0; i < 3; i++) this.P('box', 'scale', 0, y - 0.18, -0.2 - i * 0.28, 0.52 - i * 0.07, 0.3, 0.3, mulc(L.skin, 0.95 - i * 0.08)); }
    this.B(1, 0); for (const s of [-1, 1]) for (let i = 0; i < (crab ? 1 : 2); i++) this.P('box', 'glow', s * (0.08 + i * 0.07), y + 0.05 + (crab ? 0.26 : 0) - i * 0.02, 0.42 + lunge * 0.4 - (crab ? 0.05 : 0), 0.05, 0.05, 0.05, L.glow ?? 0xff5040, 0, 0, 0, F.GLOW);
    const n = crab || sc ? 3 : 4; for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const an = lerp(0.75, -0.9, i / (n - 1)), p = o.phase * 1.4 + (i % 2) * Math.PI + (s > 0 ? Math.PI : 0), rx = s * (Math.cos(an) * 0.95 + 0.12), rz = Math.sin(an) * 0.95 + Math.sin(p) * 0.22 * v, fy = Math.max(0, Math.cos(p)) * 0.2 * v; this.limb2(2 + (i * 2 + (s > 0 ? 1 : 0)) * 2, 0, sc || crab ? 'scale' : 'fur', [s * 0.2, y, an * 0.22 + 0.05], [rx, fy, rz], [s * 0.25, 0.95, 0], crab ? 1.15 : 1.5, 0.1, 0.075, mulc(L.skin, 0.9), mulc(L.skin, 0.7)); }
    if (crab || sc) for (const s of [-1, 1]) { this.B(20 + (s + 1), 0); const cx = s * (0.55 - lunge * 0.3), cz = 0.72 + lunge; this.L('box', 'scale', s * 0.4, y, 0.25, cx, y + 0.12, cz, 0.15, 0.15, mulc(L.skin, 0.9)); this.P('taper', 'scale', cx - 0.07, y + 0.02, cz + 0.12, 0.13, 0.42, 0.16, L.skin, 0, 1.4); this.P('taper', 'scale', cx + 0.08, y + 0.08, cz + 0.12, 0.09, 0.36, 0.12, mulc(L.skin, 1.1), 0, 1.3 - (0.3 + 0.3 * Math.sin(t * 3)) * 0.5); }
    if (sc) { this.B(19, 0); let py = y, pz = -0.95; for (let k = 0; k < 5; k++) { const q = lerp(-2.4, 0.9 + lunge, k / 4), ny = py + Math.max(-0.1, Math.cos(q * 0.5)) * 0.36, nz = pz + Math.sin(q) * 0.28; this.L('taper', 'scale', 0, py, pz, 0, ny, nz, 0.2 - k * 0.02, 0.2 - k * 0.02, L.skin); py = ny; pz = nz; } this.L('cone', 'glow', 0, py, pz, 0, py - 0.12, pz + 0.3, 0.11, 0.11, 0xb0e040, F.GLOW); }
    o.tip.set(this.w(0, y, 1.1 + lunge)); o.base.set(this.w(0, y, 0.4));
  }
  private flyer(o: Posed, t: number) {
    const L = o.look; this.frame(o.x, o.y + (o.anim === 'down' ? 0.1 : 1.5 + Math.sin(t * 2.2 + o.seed) * 0.22), o.z, o.yaw, L.scale, o.seed | 0, o.flash); this.B(0, -1);
    if (L.body === 'wisp') { const c = L.glow ?? 0x7af0c0, q = 0.24 + Math.sin(t * 5 + o.seed) * 0.03; this.P('sphere', 'glow', 0, -q / 2, 0, q, q, q, c, 0, 0, 0, F.GLOW); for (let i = 0; i < 3; i++) { const a = t * 1.8 + i * 2.1; this.P('sphere', 'glow', Math.sin(a) * 0.4, Math.cos(a * 1.3) * 0.2, Math.cos(a) * 0.4, 0.08, 0.08, 0.08, c, 0, 0, 0, F.GLOW); } }
    else { this.P('sphere', 'fur', 0, -0.15, 0, 0.3, 0.3, 0.42, L.skin); this.P('sphere', 'fur', 0, -0.02, 0.24, 0.22, 0.22, 0.22, L.skin); this.pelt(0, 0, 0, 0.16, 0.16, 0.22, 34, 0.09, 0.022, L.skin); const f = Math.sin(t * 14 + o.seed) * 0.75; for (const s of [-1, 1]) { this.B(s > 0 ? 2 : 3, 0); this.P('box', 'leather', s * 0.42, f * 0.2, 0, 0.62, 0.03, 0.42, mulc(L.skin, 0.8), 0, 0, s * f * 0.7); this.P('box', 'leather', s * 0.92, f * 0.62, -0.05, 0.5, 0.03, 0.3, mulc(L.skin, 0.65), 0, 0, s * f * 1.1); this.P('cone', 'fur', s * 0.07, 0.12, 0.24, 0.08, 0.16, 0.05, L.skin); this.P('box', 'glow', s * 0.06, 0.08, 0.34, 0.04, 0.04, 0.03, 0xff4030, 0, 0, 0, F.GLOW); } }
    o.tip.set(this.w(0, 0, 0.5)); o.base.set(this.w(0, 0, 0));
  }
  /** serpent: segments follow the recorded head path */
  private wyrm(o: Posed, t: number) {
    const L = o.look, S = L.scale; o.path ??= []; const P = o.path; const last = P[P.length - 1]; if (!last || Math.hypot(last[0] - o.x, last[2] - o.z) > 0.35 * S) { P.push([o.x, o.y, o.z]); if (P.length > 60) P.shift(); }
    const a = o.at, rear = o.anim === 'attack' ? Math.sin(sat(a / 0.4) * Math.PI) * 1.4 : o.anim === 'roar' ? 1.8 : 0.5, lunge = o.anim === 'attack' ? Math.sin(sat((a - 0.35) / 0.4) * Math.PI) * 2.2 : 0; const N = 16; const pt = (i: number): [number, number, number] => { const q = P[Math.max(0, P.length - 1 - i * 2)] ?? [o.x, o.y, o.z]; const back = Math.max(0, i * 2 - (P.length - 1)); return [q[0] - Math.sin(o.yaw) * back * 0.35 * S, q[1], q[2] - Math.cos(o.yaw) * back * 0.35 * S]; };
    let prev: [number, number, number] | null = null; for (let i = N; i >= 0; i--) { const p = pt(i), lift = i < 5 ? (5 - i) * 0.2 * rear * S : 0; const w = (i < 3 ? 0.62 + i * 0.12 : 0.98 * (1 - Math.max(0, i - 6) / (N - 4))) * S; const q: [number, number, number] = [p[0] + Math.cos(o.yaw) * Math.sin(t * 2 - i * 0.6) * 0.22 * S, p[1] + 0.42 * S + lift + Math.sin(t * 1.8 - i * 0.5) * 0.06 * S, p[2] - Math.sin(o.yaw) * Math.sin(t * 2 - i * 0.6) * 0.22 * S]; if (prev) { this.frame(0, 0, 0, 0, 1, o.seed | 0, o.flash); this.B(N - i, N - i - 1); this.L('cyl', 'scale', prev[0], prev[1], prev[2], q[0], q[1], q[2], w, w * 0.85, mulc(L.skin, i % 2 ? 0.85 : 1)); this.L('cone', 'bone', q[0], q[1] + w * 0.36, q[2], q[0], q[1] + w * 0.85, q[2], w * 0.2, w * 0.3, 0xb09070); if (i % 3 === 0) this.P('box', 'glow', q[0], q[1] - w * 0.1, q[2], w * 1.02, w * 0.1, w * 0.4, L.glow ?? 0xff5a1a, 0, 0, 0, F.GLOW); } prev = q; }
    const h = prev!; this.frame(h[0], h[1], h[2], o.yaw, S, o.seed | 0, o.flash); this.B(N + 1, N); const z = 0.3 + lunge / 1.4, jaw = o.anim === 'attack' || o.anim === 'roar' ? 0.55 : 0.12; this.P('box', 'scale', 0, -0.25, z, 0.85, 0.6, 1.0, L.skin); this.P('taper', 'scale', 0, -0.05, z + 0.85, 0.62, 0.34, 1.0, mulc(L.skin, 0.9), 0, -jaw * 0.3); this.P('box', 'scale', 0, -0.32 - jaw * 0.2, z + 0.75, 0.55, 0.18, 1.05, mulc(L.skin, 0.75), 0, jaw); for (const s of [-1, 1]) { this.P('box', 'glow', s * 0.36, 0.12, z + 0.42, 0.14, 0.12, 0.16, L.glow ?? 0xffb020, 0, 0, 0, F.GLOW); this.L('cone', 'bone', s * 0.3, 0.25, z - 0.2, s * 0.65, 0.75, z - 1.1, 0.22, 0.22, 0xc8b898); for (let i = 0; i < 3; i++) this.P('cone', 'bone', s * 0.22, -0.08, z + 0.6 + i * 0.25, 0.08, 0.22, 0.08, 0xe0d4b8, 0, Math.PI); }
    o.tip.set(this.w(0, 0, z + 1.4)); o.base.set(this.w(0, 0, z));
  }
  /** The walking hill: four pillar legs with planted feet and a landscape on its back. */
  private titan(o: Posed, t: number) {
    const L = o.look; this.frame(o.x, o.y, o.z, o.yaw, L.scale, o.seed | 0, o.flash); const by = 7.2 + Math.sin(o.phase * 2) * 0.18, a = o.at, stomp = o.anim === 'attack' ? Math.sin(sat(a / 0.55) * Math.PI) * 2.6 : 0; this.B(0, -1); const rx = o.anim === 'attack' ? -stomp * 0.05 : 0;
    this.P('rock', 'stone', 0, by - 1.9, 0, 6.6, 4.6, 10.2, 0x5a5850, 0, rx); this.P('rock', 'stone', 0.4, by - 1.6, -2.6, 5.4, 3.6, 5, 0x504e48, 2); this.P('dome', 'moss', 0, by + 1.2, -0.3, 6.6, 2.6, 9.4, 0x4a5c2c, 0, rx); this.P('rock', 'stone', 1.4, by + 2.6, 1.2, 2.2, 2, 2.4, 0x6a6a66, 0.4); this.P('rock', 'stone', -1.5, by + 2.3, -2, 2.6, 1.6, 2, 0x5e5e5a, 1.2); this.P('cyl', 'whitestone', -1.0, by + 3.2, 1.6, 0.5, 2.6, 0.5, 0xa8a494, 0, 0.1); this.P('cyl', 'whitestone', -1.9, by + 3.0, 0.2, 0.5, 1.5, 0.5, 0xa8a494); this.P('cone', 'needle', 0.6, by + 3.6, -2.2, 1.7, 3.8, 1.7, 0x2f4a38); this.P('cone', 'needle', -0.4, by + 3.6, -3.4, 1.4, 3.0, 1.4, 0x2a4232); this.P('cone', 'needle', 1.7, by + 3.2, -1.2, 1.2, 2.6, 1.2, 0x34523e);
    this.pelt(0, by + 1.2, -0.3, 3.3, 2.5, 4.7, 900, 0.75, 0.085, 0x6e7c40, -0.15, 0.55, 0.5, 0.03); for (const [x, z, y, r, h] of [[0.6, -2.2, 3.6, 0.85, 3.8], [-0.4, -3.4, 3.6, 0.7, 3.0], [1.7, -1.2, 3.2, 0.6, 2.6]]) { const n = Math.round(150 * this.det); for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, a = i * 2.4, g = (i * 0.618) % 1, q = r * (1 - u) * 1.05; this.S(x + Math.cos(a) * q * 0.7, by + y + u * h, z + Math.sin(a) * q * 0.7, Math.cos(a) * 0.42, -0.28, Math.sin(a) * 0.42, 0.13, mulc(0x4b6e5c, 0.6 + 0.8 * g), Math.cos(a), 0.6, Math.sin(a), 0, 0.2, g); } }
    this.B(1, 0); const hx = Math.sin(t * 0.5) * 0.7, hy = by + 0.2 + Math.sin(t * 0.7) * 0.3 + stomp * 0.5; this.L('taper', 'stone', 0, by + 0.2, 3.8, hx, hy, 6.4, 2.6, 2.4, 0x4e4d48); this.P('rock', 'stone', hx, hy - 1.7, 7.0, 3.0, 2.9, 3.5, 0x5c5b55); this.pelt(hx, hy + 0.4, 6.9, 1.25, 0.9, 1.5, 160, 0.5, 0.07, 0x6e7c40, -0.3, 0.4, 0.5, 0.2); this.P('taper', 'stone', hx, hy - 1.2, 8.6, 1.6, 1.2, 1.4, 0x504f4a); this.P('dome', 'moss', hx, hy + 0.7, 6.9, 2.4, 0.8, 2.8, 0x4a5c2c); for (const s of [-1, 1]) { this.P('box', 'glow', hx + s * 0.85, hy + 0.05, 8.25, 0.36, 0.3, 0.2, L.glow ?? 0x7ae0b0, 0, 0, 0, F.GLOW); this.L('cone', 'bone', hx + s * 0.8, hy - 0.8, 8.4, hx + s * 1.9, hy - 1.2, 10.6, 0.55, 0.55, 0xb8ac90); }
    let i = 0; for (const f of [1, -1]) for (const s of [-1, 1]) { const p = o.phase + (f * s > 0 ? 0 : Math.PI), z0 = f * 3.1, lift = Math.max(0, Math.cos(p)) * 1.7 * sat(o.speed) + (f > 0 && s > 0 ? stomp * 1.4 : 0), fz = z0 + Math.sin(p) * 1.8 * sat(o.speed) + (f > 0 && s > 0 ? stomp * 0.6 : 0); this.limb2(2 + i * 2, 0, 'stone', [s * 2.1, by - 0.4, z0], [s * 2.5, lift + 0.4, fz], [s * 0.2, 0, f > 0 ? 0.9 : -0.9], by + 0.2, 2.0, 1.7, 0x55544e, 0x4a4944); this.P('cyl', 'stone', s * 2.5, lift - 0.1, fz, 2.3, 0.8, 2.3, 0x3e3d3a); if (o.trail) o.trail[i] = [...this.w(s * 2.5, lift, fz), lift]; i++; }
    o.tip.set(this.w(2.5, 0.4, 3.4 + stomp * 0.6)); o.base.set(this.w(0, by, 7));
  }
}

// ------------------------------------------------------------------ ragdolls
interface RB { body: RAPIER.RigidBody; parts: { rec: Rec; lp: [number, number, number]; lq: [number, number, number, number] }[] }
const qmul = (a: number[], b: number[]): [number, number, number, number] => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const qrot = (q: number[], v: number[]): [number, number, number] => { const tx = 2 * (q[1] * v[2] - q[2] * v[1]), ty = 2 * (q[2] * v[0] - q[0] * v[2]), tz = 2 * (q[0] * v[1] - q[1] * v[0]); return [v[0] + q[3] * tx + q[1] * tz - q[2] * ty, v[1] + q[3] * ty + q[2] * tx - q[0] * tz, v[2] + q[3] * tz + q[0] * ty - q[1] * tx]; };

export class Ragdoll {
  bones = new Map<number, RB>(); t = 0; mass = 0; private hairs: { b: RB; a: [number, number, number]; d: [number, number, number]; n: [number, number, number]; s: SRec }[] = [];
  constructor(private P: Physics, recs: RecList, vx: number, vy: number, vz: number, public scale: number) {
    const W = P.world, order: number[] = []; const first = new Map<number, Rec>(), vol = (r: Rec) => r.s[0] * r.s[1] * r.s[2]; for (const r of recs) { if (!order.includes(r.bone)) order.push(r.bone); const f = first.get(r.bone); if (!f || vol(r) > vol(f)) first.set(r.bone, r); }
    const giant = scale > 2.5 || (first.get(0) && vol(first.get(0)!) > 20);
    for (const b of order) {
      const r = first.get(b)!, h = r.s[1] / 2, up = qrot(r.q, [0, h, 0]), c: [number, number, number] = [r.p[0] + up[0], r.p[1] + up[1], r.p[2] + up[2]], j = () => (Math.random() - 0.5) * (giant ? 0.4 : 3);
      const body = W.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(c[0], c[1], c[2]).setRotation({ x: r.q[0], y: r.q[1], z: r.q[2], w: r.q[3] }).setLinvel(vx * (0.7 + Math.random() * 0.5), vy, vz * (0.7 + Math.random() * 0.5)).setAngvel({ x: j(), y: j(), z: j() }).setLinearDamping(0.15).setAngularDamping(giant ? 0.6 : 1.6));
      W.createCollider(RAPIER.ColliderDesc.cuboid(Math.max(0.04, r.s[0] * 0.42), Math.max(0.05, r.s[1] * 0.46), Math.max(0.04, r.s[2] * 0.42)).setDensity(giant ? 2 : 1).setFriction(0.95).setCollisionGroups(((PG.RAG << 16) | PG.STATIC | PG.DEBRIS | (giant ? PG.RAG : 0)) >>> 0), body);
      const inv: [number, number, number, number] = [-r.q[0], -r.q[1], -r.q[2], r.q[3]]; const parts = recs.filter((x) => x.bone === b).map((x) => ({ rec: x, lp: qrot(inv, [x.p[0] - c[0], x.p[1] - c[1], x.p[2] - c[2]]), lq: qmul(inv, x.q) })); this.bones.set(b, { body, parts }); this.mass += body.mass();
    }
    for (const b of order) { const r = first.get(b)!, me = this.bones.get(b)!, pa = this.bones.get(r.parent); if (!pa || pa === me) continue; const t = pa.body.translation(), q = pa.body.rotation(), l = qrot([-q.x, -q.y, -q.z, q.w], [r.p[0] - t.x, r.p[1] - t.y, r.p[2] - t.z]); W.createImpulseJoint(RAPIER.JointData.spherical({ x: l[0], y: l[1], z: l[2] }, { x: 0, y: -r.s[1] / 2, z: 0 }), pa.body, me.body, true); }
    if (recs.strokes) this.comb(recs.strokes);
  }
  /** called right after construction, before the first step */
  private comb(strokes: SRec[]) { for (const s of strokes) { const b = this.bones.get(s.bone); if (!b) continue; const t = b.body.translation(), q = b.body.rotation(), inv = [-q.x, -q.y, -q.z, q.w]; this.hairs.push({ b, a: qrot(inv, [s.a[0] - t.x, s.a[1] - t.y, s.a[2] - t.z]), d: qrot(inv, s.d), n: qrot(inv, s.n), s }); } }
  get pos() { const b = this.bones.get(0) ?? [...this.bones.values()][0]; return b.body.translation(); }
  speed() { const v = (this.bones.get(0) ?? [...this.bones.values()][0]).body.linvel(); return Math.hypot(v.x, v.y, v.z); }
  draw(b: DynBatch, fade: number, id: number, hair?: HairBatch) { if (hair && fade > 0.5) for (const h of this.hairs) { const t = h.b.body.translation(), q = h.b.body.rotation(), Q = [q.x, q.y, q.z, q.w], a = qrot(Q, h.a), d = qrot(Q, h.d), n = qrot(Q, h.n); hair.push(t.x + a[0], t.y + a[1] - (1 - fade) * 0.5, t.z + a[2], d[0], d[1], d[2], h.s.w, h.s.c, n[0], n[1], n[2], h.s.prof, 0, h.s.rnd); } for (const o of this.bones.values()) { const t = o.body.translation(), q = o.body.rotation(), Q = [q.x, q.y, q.z, q.w]; for (const p of o.parts) { const w = qrot(Q, p.lp), r = qmul(Q, p.lq), s = p.rec.s; b.push(p.rec.shape, t.x + w[0], t.y + w[1] - (1 - fade) * 0.5, t.z + w[2], s[0], s[1] * (0.2 + 0.8 * fade), s[2], r[0], r[1], r[2], r[3], p.rec.color, p.rec.mat, (id % 97) + 3, p.rec.flags & F.GLOW && fade < 1 ? 0 : p.rec.flags); } } }
  dispose() { for (const b of this.bones.values()) this.P.world.removeRigidBody(b.body); this.bones.clear(); }
}
