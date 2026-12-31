// Rigid-body layer (Rapier). Only the neighbourhood of the player is simulated: static colliders for
// buildings and terrain stream in and out, while debris, ragdolls, thrown things and giants are dynamic.
// Crowds use the cheap analytic collision in Realm; this layer is for things with real mass.
import RAPIER from '@dimforge/rapier3d-compat';
import { clamp } from '../core/math';
import { F, Realm } from '../world/realm';
import type { DynBatch } from '../render/renderer';

export { RAPIER };
export const G = { STATIC: 1, DEBRIS: 2, RAG: 4, GIANT: 8, ACTOR: 16 };
const grp = (m: number, f: number) => ((m << 16) | f) >>> 0;

export interface Debris { body: RAPIER.RigidBody; shape: number; sx: number; sy: number; sz: number; color: number; mat: number; t: number; big: boolean; hot: number }

const PATCH = 32; // terrain patch half size (m)

export class Physics {
  world!: RAPIER.World;
  events!: RAPIER.EventQueue;
  realm!: Realm;
  debris: Debris[] = [];
  private statics = new Map<number, RAPIER.Collider>();
  private hf: RAPIER.Collider | null = null;
  private hc = { x: 1e9, z: 1e9 };
  private sc = { x: 1e9, z: 1e9 };
  private acc = 0;
  private groundDirty = false;
  /** heavy impacts since last frame: x,y,z,energy */
  impacts: { x: number; y: number; z: number; e: number; mat: number }[] = [];
  static async create() { await RAPIER.init(); const p = new Physics(); p.world = new RAPIER.World({ x: 0, y: -19, z: 0 }); p.events = new RAPIER.EventQueue(true); return p; }

  setRealm(r: Realm) {
    for (const d of this.debris) this.world.removeRigidBody(d.body);
    this.debris.length = 0;
    for (const c of this.statics.values()) this.world.removeCollider(c, false);
    this.statics.clear();
    if (this.hf) this.world.removeCollider(this.hf, false);
    this.hf = null; this.hc.x = this.sc.x = 1e9; this.realm = r;
  }
  groundChanged() { this.groundDirty = true; }
  removeStatic(i: number) { const c = this.statics.get(i); if (c) { this.world.removeCollider(c, true); this.statics.delete(i); } }

  /** Let some rubble fall behind the loading screen: the engine's first collapse is several times slower than the next. */
  warm(x: number, z: number) {
    const r = this.realm; this.stream(x, z);
    for (let i = 0; i < 24; i++) { const X = x + (i % 5) - 2, Z = z + Math.floor(i / 5) - 2; this.spawnDebris({ shape: 0, x: X, y: r.h(X, Z) + 1.5 + (i % 3) * 0.7, z: Z, sx: 0.8, sy: 0.6, sz: 0.7, color: 0x808080, mat: 1, vx: 1, vy: 0, vz: 1, density: 2 }); }
    this.world.timestep = 1 / 60; for (let i = 0; i < 45; i++) this.world.step(this.events); this.blast(x, r.h(x, z), z, 5, 20);
    this.sweep(); this.world.step(this.events);
  }
  /** no loose pieces left anywhere */
  sweep() { for (const d of this.debris) this.world.removeRigidBody(d.body); this.debris.length = this.impacts.length = 0; }

  private stream(x: number, z: number) {
    const r = this.realm;
    if (this.groundDirty || Math.max(Math.abs(x - this.hc.x), Math.abs(z - this.hc.z)) > PATCH * 0.45) {
      this.groundDirty = false;
      const s = r.hs, n = Math.round((PATCH * 2) / s); const cx = Math.round(x / s) * s, cz = Math.round(z / s) * s;
      const h = new Float32Array((n + 1) * (n + 1));
      for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) h[i * (n + 1) + j] = r.h(cx - PATCH + i * s, cz - PATCH + j * s);
      if (this.hf) this.world.removeCollider(this.hf, false);
      this.hf = this.world.createCollider(RAPIER.ColliderDesc.heightfield(n, n, h, { x: PATCH * 2, y: 1, z: PATCH * 2 }).setTranslation(cx, 0, cz).setFriction(0.9).setCollisionGroups(grp(G.STATIC, 0xffff)));
      this.hc = { x: cx, z: cz };
    }
    if (Math.hypot(x - this.sc.x, z - this.sc.z) > 7) {
      this.sc = { x, z };
      const R = 34, want = new Set<number>(), p = r.parts;
      r.forParts(x, z, R, (i) => { if (Math.hypot(p.pos[i * 3] - x, p.pos[i * 3 + 2] - z) < R + Math.max(p.scl[i * 3], p.scl[i * 3 + 2]) / 2) want.add(i); });
      for (const [i, c] of this.statics) if (!want.has(i)) { this.world.removeCollider(c, false); this.statics.delete(i); }
      const c: [number, number, number] = [0, 0, 0];
      for (const i of want) {
        if (this.statics.has(i)) continue;
        const sh = p.shape[i], sx = p.scl[i * 3] / 2, sy = p.scl[i * 3 + 1] / 2, sz = p.scl[i * 3 + 2] / 2;
        if (sh === 10 || sh === 14 || sh === 15) continue; // open shapes: arches, tubes, cloth
        const d = sh === 5 || sh === 8 ? RAPIER.ColliderDesc.ball(Math.max(0.05, Math.min(sx, sz))) : sh === 3 ? RAPIER.ColliderDesc.cylinder(Math.max(0.03, sy), Math.max(0.03, Math.min(sx, sz))) : RAPIER.ColliderDesc.cuboid(Math.max(0.03, sx), Math.max(0.03, sy), Math.max(0.03, sz));
        r.centre(i, c); const q = p.quat;
        this.statics.set(i, this.world.createCollider(d.setTranslation(c[0], c[1], c[2]).setRotation({ x: q[i * 4], y: q[i * 4 + 1], z: q[i * 4 + 2], w: q[i * 4 + 3] }).setFriction(0.8).setCollisionGroups(grp(G.STATIC, 0xffff))));
      }
    }
  }

  /** Throw a chunk of something. Position is the centre of mass. */
  spawnDebris(o: { shape: number; x: number; y: number; z: number; q?: [number, number, number, number]; sx: number; sy: number; sz: number; color: number; mat: number; vx?: number; vy?: number; vz?: number; spin?: number; density?: number; hot?: number }) {
    const near = Math.hypot(o.x - this.hc.x, o.z - this.hc.z) < PATCH;
    if (!near) return null;
    while (this.debris.length > 130) { const d = this.debris.shift()!; this.world.removeRigidBody(d.body); }
    const q = o.q ?? [0, 0, 0, 1], s = o.spin ?? 3, r = () => (Math.random() - 0.5) * 2 * s;
    const body = this.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(o.x, o.y, o.z).setRotation({ x: q[0], y: q[1], z: q[2], w: q[3] }).setLinvel(o.vx ?? 0, o.vy ?? 0, o.vz ?? 0).setAngvel({ x: r(), y: r(), z: r() }).setLinearDamping(0.05).setAngularDamping(0.4));
    const m = 0.045;
    this.world.createCollider(RAPIER.ColliderDesc.cuboid(Math.max(m, o.sx * 0.46), Math.max(m, o.sy * 0.46), Math.max(m, o.sz * 0.46)).setDensity(o.density ?? 1.4).setFriction(0.85).setRestitution(0.08).setCollisionGroups(grp(G.DEBRIS, G.STATIC | G.DEBRIS | G.GIANT | G.RAG)), body);
    const d: Debris = { body, shape: o.shape, sx: o.sx, sy: o.sy, sz: o.sz, color: o.color, mat: o.mat, t: 0, big: o.sx * o.sy * o.sz > 3, hot: o.hot ?? 0 };
    this.debris.push(d);
    return d;
  }
  /** Radial shove on everything dynamic. */
  blast(x: number, y: number, z: number, r: number, power: number) {
    this.world.forEachRigidBody((b) => {
      if (!b.isDynamic()) return;
      const t = b.translation(), dx = t.x - x, dy = t.y - y, dz = t.z - z, d = Math.hypot(dx, dy, dz) + 0.3;
      if (d > r) return;
      const k = (power * (1 - d / r) * Math.min(b.mass(), 60)) / d;
      b.applyImpulse({ x: dx * k, y: (dy + 0.7) * k, z: dz * k }, true);
    });
  }
  step(dt: number, x: number, z: number) {
    this.stream(x, z);
    this.acc = Math.min(this.acc + dt, 1 / 20);
    while (this.acc >= 1 / 60) {
      this.acc -= 1 / 60; this.world.timestep = 1 / 60;
      const pre = this.debris.map((d) => (d.big ? d.body.linvel().y : 0));
      this.world.step(this.events);
      this.debris.forEach((d, i) => { if (!d.big) return; const v = d.body.linvel().y; if (pre[i] < -4 && v > pre[i] * 0.4) { const t = d.body.translation(); this.impacts.push({ x: t.x, y: t.y, z: t.z, e: -pre[i] * d.sx * d.sy * d.sz, mat: d.mat }); } });
    }
    for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i]; d.t += dt; d.hot = Math.max(0, d.hot - dt * 0.15);
      const t = d.body.translation();
      if (d.t > (d.big ? 40 : 14) || t.y < this.realm.h(t.x, t.z) - 6 || Math.hypot(t.x - x, t.z - z) > PATCH * 1.5) { this.world.removeRigidBody(d.body); this.debris.splice(i, 1); }
    }
  }
  draw(b: DynBatch) {
    for (const d of this.debris) {
      const t = d.body.translation(), q = d.body.rotation(), f = clamp((d.big ? 40 : 14) - d.t, 0, 1), h = (d.sy * f) / 2;
      const ux = 2 * (q.x * q.y - q.w * q.z), uy = 1 - 2 * (q.x * q.x + q.z * q.z), uz = 2 * (q.y * q.z + q.w * q.x);
      b.push(d.shape, t.x - ux * h, t.y - uy * h, t.z - uz * h, d.sx * f, d.sy * f, d.sz * f, q.x, q.y, q.z, q.w, d.color, d.mat, 1, d.hot > 0.3 ? F.GLOW : 0);
    }
  }
  /** Ray against buildings and terrain; returns distance or max. */
  ray(x: number, y: number, z: number, dx: number, dy: number, dz: number, max: number) { const h = this.world.castRay(new RAPIER.Ray({ x, y, z }, { x: dx, y: dy, z: dz }), max, true, undefined, grp(G.ACTOR, G.STATIC)); return h ? h.timeOfImpact : max; }
}
