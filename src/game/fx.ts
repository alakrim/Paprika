// Everything that flashes, sparks, smokes or shakes.
import { clamp, TAU } from '../core/math';
import type { Rec } from '../render/bodies';
import type { PLight, Renderer } from '../render/renderer';

interface Bolt { pts: number[][]; t: number; dur: number; color: number; w: number }
interface Ring { x: number; y: number; z: number; r0: number; r1: number; t: number; dur: number; color: number; w: number; dash: boolean }
interface Ghost { recs: Rec[]; t: number; dur: number; color: number }
interface Flash { x: number; y: number; z: number; color: number; power: number; radius: number; t: number; dur: number }
export interface Floater { x: number; y: number; z: number; text: string; color: string; t: number; size: number; vx: number }

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
export class Fx {
  bolts: Bolt[] = []; rings: Ring[] = []; ghosts: Ghost[] = []; flashes: Flash[] = []; floats: Floater[] = []; shake = 0; hitstop = 0; slow = 0;
  constructor(private R: Renderer) {}
  private near(x: number, z: number, d = 70) { return Math.abs(x - this.R.cam.x) < d && Math.abs(z - this.R.cam.z) < d; }
  quake(p: number, x = this.R.cam.x, z = this.R.cam.z) { const d = Math.hypot(x - this.R.cam.x, z - this.R.cam.z); this.shake = Math.max(this.shake, p * clamp(1 - d / 60, 0, 1)); }
  float(x: number, y: number, z: number, text: string, color = '#fff', size = 1) { if (this.floats.length > 40) this.floats.shift(); this.floats.push({ x: x + rnd(-0.3, 0.3), y, z, text, color, t: 0, size, vx: rnd(-0.4, 0.4) }); }
  light(x: number, y: number, z: number, color: number, power: number, radius: number, dur: number) { this.flashes.push({ x, y, z, color, power, radius, t: 0, dur }); }
  sparks(x: number, y: number, z: number, n: number, color: number, sp = 6, dx = 0, dz = 0) { if (!this.near(x, z)) return; for (let i = 0; i < n; i++) { const a = rnd(0, TAU), e = rnd(-0.3, 1), v = sp * rnd(0.4, 1.2); this.R.particles.spawn({ x, y, z, vx: Math.cos(a) * v * 0.7 + dx * sp, vy: e * v, vz: Math.sin(a) * v * 0.7 + dz * sp, life: rnd(0.2, 0.55), size: 0.035, color, grav: 12, drag: 1.4, bright: 1.7 }); } }
  blood(x: number, y: number, z: number, n: number, color: number, dx: number, dz: number) { if (!this.near(x, z)) return; for (let i = 0; i < n; i++) this.R.particles.spawn({ x, y, z, vx: dx * rnd(1, 5) + rnd(-1.6, 1.6), vy: rnd(0.5, 4), vz: dz * rnd(1, 5) + rnd(-1.6, 1.6), life: rnd(0.4, 0.9), size: rnd(0.1, 0.2), color, glyph: 1 + Math.floor(rnd(0, 6)), grav: 14, drag: 0.6, bright: 0.9 }); }
  dust(x: number, y: number, z: number, n: number, size = 0.3, sp = 2.4, color = 0x8a7c68) { if (!this.near(x, z)) return; for (let i = 0; i < n; i++) { const a = rnd(0, TAU), v = rnd(0.3, 1) * sp; this.R.particles.spawn({ x: x + Math.cos(a) * 0.2, y: y + 0.1, z: z + Math.sin(a) * 0.2, vx: Math.cos(a) * v, vy: rnd(0.2, 1.3), vz: Math.sin(a) * v, life: rnd(0.5, 1.4), size: size * rnd(0.6, 1.3), color, glyph: 3 + Math.floor(rnd(0, 6)), drag: 2.4, grow: 0.8, alpha: 0.6, bright: 0.55 }); } }
  /** one flame: a few licks that grow, bend and tear off */
  tongue(x: number, y: number, z: number, s: number, seed: number, t: number, wx: number, wz: number) {
    for (let k = 0; k < 5; k++) { const q = seed * 1.7 + k * 2.3, life = (t * (1.3 + (k % 3) * 0.35) + q * 0.37) % 1, h = s * (0.55 + 0.9 * Math.sin(Math.min(1, life * 1.25) * Math.PI)) * [1.05, 0.85, 0.5, 0.75, 0.6][k], a = q * 2.4, r = 0.24 * s * (k ? 1 : 0.3); const sx = Math.sin(t * 6.1 + q * 3) * 0.16 + wx * 0.55, sz = Math.cos(t * 5.3 + q * 4) * 0.16 + wz * 0.55;
      this.R.hair.push(x + Math.cos(a) * r, y - 0.05 + (life > 0.8 ? (life - 0.8) * h * 2 : 0), z + Math.sin(a) * r, sx * h, h, sz * h, (0.07 + 0.09 * s) * [1.25, 1, 0.55, 0.85, 0.7][k] * (1 - life * 0.35), [0xc23a10, 0xf0701c, 0xffc860, 0xe8541a, 0xf09030][k], Math.cos(a), 0.3, Math.sin(a), 2, 0, (q * 0.31) % 1, k === 2 ? 1 : 0.92); }
  }
  /** a lazy curl from a chimney, leaning with the wind */
  smoke(x: number, y: number, z: number, w: { wind: number; dir: number }) { const v = 0.4 + w.wind * 2.2; this.R.particles.spawn({ x: x + rnd(-0.08, 0.08), y, z: z + rnd(-0.08, 0.08), vx: Math.cos(w.dir) * v * rnd(0.5, 1), vy: rnd(0.9, 1.5), vz: Math.sin(w.dir) * v * rnd(0.5, 1), life: rnd(2.6, 4.6), size: rnd(0.22, 0.36), color: [0x6a6864, 0x7c7872, 0x565450][Math.floor(rnd(0, 3))], glyph: [6, 7, 9, 10, 4][Math.floor(rnd(0, 5))], grav: -0.25, drag: 0.25, alpha: 0.34, grow: 1.6, bright: 0.8 }); }
  flame(x: number, y: number, z: number, s = 1) { if (!this.near(x, z)) return; const p = this.R.particles; p.spawn({ x, y, z, vx: rnd(-0.4, 0.4), vy: rnd(1.2, 3), vz: rnd(-0.4, 0.4), life: rnd(0.35, 0.9), size: 0.26 * s, color: Math.random() < 0.4 ? 0xffc050 : 0xff6a20, glyph: [0, 11, 11, 5, 7][Math.floor(rnd(0, 5))], drag: 0.8, bright: 1.6 }); if (Math.random() < 0.3) p.spawn({ x, y: y + 0.6, z, vx: rnd(-0.5, 0.5), vy: rnd(1.6, 3), vz: rnd(-0.5, 0.5), life: rnd(1.2, 2.4), size: 0.42 * s, color: 0x4a4442, glyph: 6 + Math.floor(rnd(0, 4)), drag: 0.5, grow: 1.6, alpha: 0.4, bright: 0.5 }); if (Math.random() < 0.25) p.spawn({ x, y: y + 0.4, z, vx: rnd(-1.5, 1.5), vy: rnd(2, 5), vz: rnd(-1.5, 1.5), life: rnd(0.8, 1.6), size: 0.03, color: 0xff9a3a, drag: 0.7, bright: 2 }); }
  explode(x: number, y: number, z: number, r: number, color = 0xff7a2a) {
    this.light(x, y + 1, z, color, 5, r * 5, 0.45); this.ring(x, y + 0.15, z, r * 0.3, r * 1.5, 0.45, color, 0.35); if (!this.near(x, z, 90)) return;
    for (let i = 0; i < 14 + r * 7; i++) { const a = rnd(0, TAU), e = rnd(0, 1.3), v = rnd(0.3, 1) * r * 2.6; this.R.particles.spawn({ x, y: y + 0.3, z, vx: Math.cos(a) * Math.cos(e) * v, vy: Math.sin(e) * v, vz: Math.sin(a) * Math.cos(e) * v, life: rnd(0.3, 0.85), size: rnd(0.2, 0.42) * Math.min(2, r * 0.45), color: Math.random() < 0.35 ? 0xffd070 : color, glyph: Math.floor(rnd(0, 12)), drag: 2.6, grow: 0.5, bright: 1.6 }); }
    this.sparks(x, y + 0.5, z, 10 + r * 6, 0xffb050, r * 3.4); this.dust(x, y, z, 6 + r * 3, 0.5, r * 1.7, 0x5a5048);
  }
  ring(x: number, y: number, z: number, r0: number, r1: number, dur: number, color: number, w = 0.25, dash = false) { this.rings.push({ x, y, z, r0, r1, t: 0, dur, color, w, dash }); }
  bolt(ax: number, ay: number, az: number, bx: number, by: number, bz: number, color = 0x9accff, w = 0.09, dur = 0.24) {
    const d = Math.hypot(bx - ax, by - ay, bz - az), n = Math.max(3, Math.min(22, Math.round(d / 0.7))), j = Math.min(1.1, d * 0.07); const mk = (s: number) => { const pts: number[][] = []; for (let i = 0; i <= n; i++) { const t = i / n, k = i === 0 || i === n ? 0 : j * s; pts.push([ax + (bx - ax) * t + rnd(-k, k), ay + (by - ay) * t + rnd(-k, k), az + (bz - az) * t + rnd(-k, k)]); } return pts; };
    this.bolts.push({ pts: mk(1), t: 0, dur, color, w }, { pts: mk(1.7), t: 0, dur: dur * 0.7, color, w: w * 0.45 }); this.light(bx, by + 0.6, bz, color, 3.6, 13, dur); this.sparks(bx, by, bz, 7, 0xd0e8ff, 6);
  }
  ghost(recs: Rec[], dur: number, color: number) { this.ghosts.push({ recs, t: 0, dur, color }); }

  update(dt: number) {
    this.shake = Math.max(0, this.shake - dt * (0.8 + this.shake * 2.6)); this.hitstop = Math.max(0, this.hitstop - dt); this.slow = Math.max(0, this.slow - dt);
    for (const a of [this.bolts, this.rings, this.ghosts, this.flashes, this.floats] as { t: number; dur?: number }[][]) for (let i = a.length - 1; i >= 0; i--) { a[i].t += dt; if (a[i].t > (a[i].dur ?? 1)) a.splice(i, 1); }
  }
  draw(lights: PLight[]) {
    const R = this.R, up = R.up, rt = R.right; const cp = R.camPos;
    for (const b of this.bolts) { if (Math.random() < 0.15) continue; const f = 1 - b.t / b.dur; const rung = b.pts.map((p, i) => { const q = b.pts[Math.min(b.pts.length - 1, i + 1)], o = b.pts[Math.max(0, i - 1)]; const dx = q[0] - o[0], dy = q[1] - o[1], dz = q[2] - o[2], vx = cp.x - p[0], vy = cp.y - p[1], vz = cp.z - p[2]; let nx = dy * vz - dz * vy, ny = dz * vx - dx * vz, nz = dx * vy - dy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx *= b.w / l; ny *= b.w / l; nz *= b.w / l; return [p[0] + nx, p[1] + ny, p[2] + nz, p[0] - nx, p[1] - ny, p[2] - nz, f]; }); R.ribbons.strip(0, rung, b.color, 2.6); }
    for (const r of this.rings) { const t = r.t / r.dur, k = 1 - (1 - t) * (1 - t), R1 = r.r0 + (r.r1 - r.r0) * k, w = r.w * (1 - t * 0.7), pts: number[][] = []; for (let i = 0; i <= 40; i++) { const a = (i / 40) * TAU, c = Math.cos(a), s = Math.sin(a); pts.push([r.x + c * R1, r.y, r.z + s * R1, r.x + c * (R1 + w), r.y + 0.03, r.z + s * (R1 + w), (1 - t) * 0.9]); } R.ribbons.strip(r.dash ? 1 : 0, pts, r.color, 1.5, 0.6); }
    for (const g of this.ghosts) { const a = (1 - g.t / g.dur) * 0.95; for (const p of g.recs) R.ghosts.push(p.shape, p.p[0], p.p[1], p.p[2], p.s[0], p.s[1], p.s[2], p.q[0], p.q[1], p.q[2], p.q[3], g.color, p.mat, a, 0); }
    for (const f of this.flashes) { const k = 1 - f.t / f.dur; lights.push({ x: f.x, y: f.y, z: f.z, r: ((f.color >> 16) & 255) / 255, g: ((f.color >> 8) & 255) / 255, b: (f.color & 255) / 255, power: f.power * k * k, radius: f.radius }); }
    void up; void rt;
  }
}
