// The creatures you can actually see. A handful, drawn from the numbers near you, and put back when you leave.
import { clamp, hypot2, Rng } from '../core/math';
import { SPECIES, Species } from '../game/data';
import type { Game } from '../game/game';
import { Actor, makeCreature } from '../sim/actor';
import type { Ecology, Region } from './ecology';

export const MAX_BEASTS = 24;
export interface Herd { kind: string; m: Actor[]; x: number; z: number; tx: number; tz: number; region: Region; wolf: boolean; think: number; /** somebody owns these, and they go where the drover goes */ drove?: number }
/** wolves with a full belly look at you and go back to what they were doing */
const CALM: Species = { ...SPECIES.wolf, aggro: 2.5 };
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

export class Herds {
  list: Herd[] = [];
  private t = 0; private rng = new Rng('herds'); private burst = 6; private fx = 0; private howl = 20; private scare = new Actor(SPECIES.wolf);
  private birds: { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; p: number; c: number }[] = [];
  constructor(private g: Game, private eco: Ecology) {}
  get alive() { let n = 0; for (const h of this.list) n += h.m.length; return n; }

  private dry(x: number, z: number) { const o = this.g.over; return o.inside(x, z, 16) && o.waterAt(x, z) <= o.h(x, z) && o.h(x, z) > 0.4; }
  private wild(x: number, z: number) { return this.dry(x, z) && !this.g.soc.at(x, z, 34); }
  make(kind: string, n: number, x: number, z: number, region: Region, wolf = false, drove?: number): Herd | null {
    const g = this.g, h: Herd = { kind, m: [], x, z, tx: x, tz: z, region, wolf, think: 0, drove };
    for (let i = 0; i < n && this.alive + h.m.length < MAX_BEASTS; i++) {
      const px = x + Math.cos(i * 2.4) * (1.5 + i * 0.7), pz = z + Math.sin(i * 2.4) * (1.5 + i * 0.7); if (!this.dry(px, pz)) continue;
      const a = makeCreature(kind, this.rng.int(1, kind === 'wolf' ? 3 : 2), this.rng); if (wolf) a.sp = this.eco.hungry(region) ? SPECIES.wolf : CALM;
      a.x = a.hx = px; a.z = a.hz = pz; a.y = g.over.h(px, pz); if (i > 2 && kind !== 'ox' && !wolf && this.rng.chance(0.3)) a.grown = 0.6; g.add(a); h.m.push(a);
    }
    if (!h.m.length) return null; this.list.push(h); return h;
  }
  private kinds(r: Region): [string, number][] { return r.b === 'forest' ? [['deer', 6], ['boar', 2], ['elk', 1]] : r.b === 'mountain' || r.b === 'snow' ? [['elk', 4], ['deer', 1]] : r.b === 'swamp' ? [['boar', 3], ['deer', 2]] : r.b === 'desert' || r.b === 'ash' ? [['horse', 1], ['boar', 1]] : [['deer', 5], ['horse', 2], ['boar', 1]]; }
  private populate() {
    const g = this.g, p = g.player, r = this.eco.at(p.x, p.z); if (r.b === 'sea' || g.soc.at(p.x, p.z, -12)) return;
    let graze = 0, wolves = 0; for (const h of this.list) if (h.drove === undefined) { if (h.wolf) wolves += h.m.length; else graze += h.m.length; }
    const wantG = Math.round(clamp(r.g / 3, 0, 14)), wantW = Math.round(clamp(r.w / 2 + (g.env && g.env.night > 0.6 ? 0.6 : 0), 0, 4));
    const place = (): [number, number] | null => { for (let k = 0; k < 6; k++) { const a = rnd(0, 6.283), d = rnd(46, 66), x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d; if (this.wild(x, z)) return [x, z]; } return null; };
    if (graze + 2 < wantG) { const at = place(); if (at) { const kind = this.rng.weighted(this.kinds(r)); this.make(kind, Math.min(wantG - graze, kind === 'boar' ? this.rng.int(2, 3) : kind === 'elk' ? this.rng.int(2, 4) : this.rng.int(4, 7)), at[0], at[1], r); } }
    else if (wantW >= 2 && !wolves && graze > 2 && this.rng.chance(0.3)) { const at = place(); if (at) this.make('wolf', wantW, at[0], at[1], r, true); }
  }
  /** grass, water, and away from the snow when it comes */
  private drift(h: Herd) {
    const g = this.g, season = g.soc.life.season(), night = g.env ? g.env.night > 0.6 : false;
    if (night && !h.wolf) { h.tx = h.x; h.tz = h.z; return; }
    for (let k = 0; k < 8; k++) { const x = h.x + rnd(-24, 24), z = h.z + rnd(-24, 24) + (season === 3 ? 12 : season === 0 ? -5 : 0); if (!this.wild(x, z)) continue; h.tx = x; h.tz = z; let wet = false; for (const [dx, dz] of [[4, 0], [-4, 0], [0, 4], [0, -4]]) if (g.over.waterAt(x + dx, z + dz) > g.over.h(x + dx, z + dz)) wet = true; if (wet && h.think % 4 === 0) return; if (k > 2) return; }
  }
  private steer(h: Herd) {
    const g = this.g; let cx = 0, cz = 0;
    for (let i = h.m.length - 1; i >= 0; i--) { const a = h.m[i]; if (!a.alive || g.byId(a.id) !== a) { h.m.splice(i, 1); continue; } cx += a.x; cz += a.z; }
    if (!h.m.length) return; cx /= h.m.length; cz /= h.m.length;
    if (h.drove === undefined) { if (h.think++ % 16 === 0 || hypot2(h.tx - h.x, h.tz - h.z) < 3) this.drift(h); const dx = h.tx - h.x, dz = h.tz - h.z, d = hypot2(dx, dz) || 1; h.x += (dx / d) * Math.min(d, 1.4); h.z += (dz / d) * Math.min(d, 1.4); if (hypot2(cx - h.x, cz - h.z) > 26) { h.x = cx; h.z = cz; } }
    const fire = g.ruin.heat?.(h.x, h.z) > 0.2 ? true : false;
    h.m.forEach((a, i) => {
      a.hx = h.x + Math.cos(i * 2.4) * (2 + i * 0.6); a.hz = h.z + Math.sin(i * 2.4) * (2 + i * 0.6);
      if (fire) { this.scare.x = h.x; this.scare.z = h.z; this.scare.y = a.y; a.target = this.scare; a.alert = 3; return; }
      if (a.target === this.scare) a.target = null;
      if (a.target) return;
      const far = hypot2(a.x - a.hx, a.z - a.hz);
      if (far > 4 && a.task?.kind !== 'wander' || far > 14) a.task = { kind: 'wander', x: a.hx, z: a.hz, t: 0, dur: 6, stage: 0 };
    });
  }
  /** the pack looks for something slower than itself */
  private hunt(h: Herd) {
    if (!h.wolf || !h.m.length || Math.random() > (this.eco.hungry(h.region) ? 0.25 : 0.06)) return;
    let prey: Actor | null = null, ph: Herd | null = null, d = 46; for (const o of this.list) if (!o.wolf) for (const a of o.m) { const q = hypot2(a.x - h.x, a.z - h.z) + (a.grown < 1 ? -10 : 0); if (q < d) { d = q; prey = a; ph = o; } }
    if (!prey || !ph) { h.tx = h.x; h.tz = h.z; return; }
    for (const w of h.m) if (!w.target) { w.target = prey; w.alert = 6; } for (const a of ph.m) if (a.sp.flee) { a.target = h.m[0]; a.alert = 5; } h.x = ph.x; h.z = ph.z;
  }
  clear() { for (const h of this.list) for (const a of h.m) if (this.g.byId(a.id) === a) this.g.remove(a); this.list.length = 0; this.birds.length = 0; }

  update(dt: number) {
    const g = this.g; if (g.realm.id !== 'over') { if (this.list.length) this.clear(); return; }
    this.t -= dt;
    if (this.t <= 0) {
      this.t = 0.9;
      for (const h of this.list) { this.steer(h); this.hunt(h); }
      this.list = this.list.filter((h) => h.m.length); this.populate();
    }
    this.ambience(dt);
  }

  // ------------------------------------------------------------------ the air
  private flock(x: number, y: number, z: number, n: number, c: number) { for (let i = 0; i < n && this.birds.length < 40; i++) this.birds.push({ x: x + rnd(-1.5, 1.5), y: y + rnd(-0.6, 0.6), z: z + rnd(-1.5, 1.5), vx: rnd(-3, 3), vy: rnd(2.5, 4.5), vz: rnd(-3, 3), t: rnd(2.6, 4), p: rnd(0, 6), c }); }
  private wing(x: number, y: number, z: number, vx: number, vz: number, flap: number, s: number, col: number) {
    const d = hypot2(vx, vz) || 1, px = (-vz / d) * s, pz = (vx / d) * s, R = this.g.R;
    R.hair.push(x, y, z, px, flap * s, pz, s * 0.16, col, 0, 1, 0); R.hair.push(x, y, z, -px, flap * s, -pz, s * 0.16, col, 0, 1, 0);
  }
  private ambience(dt: number) {
    const g = this.g, p = g.player, night = g.env?.night ?? 0, season = g.soc.life.season();
    this.burst -= dt * (p.speed > 2 ? 2.5 : 1);
    if (this.burst < 0) { this.burst = rnd(14, 30); const r = this.eco.at(p.x, p.z); if (night < 0.5 && r.b !== 'sea' && r.b !== 'ash' && !g.soc.at(p.x, p.z, 0)) { const x = p.x + Math.sin(p.yaw) * rnd(9, 18) + rnd(-6, 6), z = p.z + Math.cos(p.yaw) * rnd(9, 18) + rnd(-6, 6); this.flock(x, g.over.h(x, z) + 1.5, z, 5 + (Math.random() * 6 | 0), 0x1c1a18); } }
    for (let i = this.birds.length - 1; i >= 0; i--) { const b = this.birds[i]; b.t -= dt; if (b.t < 0) { this.birds[i] = this.birds[this.birds.length - 1]; this.birds.pop(); continue; } b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.vy *= 1 - dt * 0.25; this.wing(b.x, b.y, b.z, b.vx, b.vz, Math.sin(g.time * 17 + b.p), 0.34, b.c); }
    // carrion birds find the dead before anybody else does
    let n = 0; for (const a of g.active) { if (n >= 2) break; if (a.alive || a.deadT < 4 || hypot2(a.x - p.x, a.z - p.z) > 60) continue; n++; for (let i = 0; i < 3; i++) { const q = g.time * 0.55 + i * 2.1 + a.id, rr = 3.5 + i; this.wing(a.x + Math.cos(q) * rr, a.y + 5 + i * 0.9 + Math.sin(q * 2), a.z + Math.sin(q) * rr, -Math.sin(q), Math.cos(q), Math.sin(g.time * 3 + i) * 0.5, 0.62, 0x141210); } }
    this.fx -= dt; if (this.fx > 0) return; this.fx = 0.12;
    const x = p.x + rnd(-22, 22), z = p.z + rnd(-22, 22), h = g.over.h(x, z), wl = g.over.waterAt(x, z);
    if (wl > h + 0.6) { if (Math.random() < 0.05 && season !== 3) for (let i = 0; i < 7; i++) g.R.particles.spawn({ x, y: wl, z, vx: rnd(-1, 1), vy: rnd(1.5, 3.4), vz: rnd(-1, 1), life: rnd(0.3, 0.6), size: 0.09, color: 0xbfe0e8, grav: 9 }); }
    else if (night > 0.7 && (season === 1 || season === 2) && g.weather.rain < 0.2 && this.eco.at(x, z).b !== 'ash') g.R.particles.spawn({ x, y: h + rnd(0.4, 1.8), z, vx: rnd(-0.35, 0.35), vy: rnd(-0.1, 0.25), vz: rnd(-0.35, 0.35), life: rnd(1.8, 3.4), size: 0.075, color: 0xd8ff60, bright: 2.2 });
    this.howl -= 0.12; if (this.howl < 0) { this.howl = rnd(25, 70); const au = g.audio as any; if (night > 0.7 && au?.ctx?.state === 'running') { const r = this.eco.at(p.x, p.z); try { if (r.w >= 3 && Math.random() < 0.6) { au.tone('sine', 330, 0.9, 0.035, 1, 0, 470); au.tone('sine', 465, 1.4, 0.03, 1, 0.9, 300); } else au.tone('sine', 420, 0.22, 0.03, 2, 0, 360); } catch { /* the audio is not ours */ } } }
  }
}
