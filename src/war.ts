// The war benchmark: the same armies, on the same ground, a little more of them each time.
//
// Nothing here is a puppet show. The soldiers are raised the way a town raises them, think with the same heads, and when
// one falls the world does its usual paperwork and another walks in from the edge, so the size of the fight holds still
// while it is being timed. Only the champions are helped: they are told when to use the powers the player has.
import { Rng, TAU } from './core/math';
import type { Kit, Scene } from './bench';
import { makeSteed, STEEDS } from './game/steed';
import type { Actor } from './sim/actor';
import { ATLAS_BY_ID } from './world/atlas';

type Role = 'foot' | 'bow' | 'rider' | 'champion' | 'beast';
interface Post { side: 0 | 1; role: Role; kind: string; a: Actor | null; back: number; cast: number }
interface Muster { foot: number; bows: number; riders: number; champions: number; beasts: string[]; titan?: boolean }
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

export class War {
  private posts: Post[] = []; private rng = new Rng('war'); private yaw = 0; private torch = 0; private swing = 0; private at = [0, 0]; fallen = 0;
  constructor(private k: Kit) {}
  get fighters() { return this.posts.filter((p) => p.a?.alive).length; }
  get riders() { return this.posts.filter((p) => p.a?.alive && p.a.mount).length; }

  /** somewhere to stand on our side of the line, or theirs */
  private spot(side: 0 | 1, near: number, far: number): [number, number] {
    const g = this.k.g, p = g.player, fx = -Math.sin(this.yaw) * (side ? 1 : -1), fz = -Math.cos(this.yaw) * (side ? 1 : -1); let x = p.x, z = p.z;
    for (let i = 0; i < 24; i++) { const d = rnd(near, far), w = rnd(-11, 11); x = p.x + fx * d - fz * w; z = p.z + fz * d + fx * w; if (g.realm.navAt(x, z) !== 1 && !g.realm.buildingAt(x, z, g.realm.h(x, z))) break; } return [x, z];
  }
  private raise(o: Post, near: number, far: number) {
    const { g, make } = this.k, p = g.player, home = [...g.soc.settlements.values()].sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0], [x, z] = this.spot(o.side, near, far); let a: Actor;
    if (o.role === 'beast') { a = make(o.kind, 6); a.faction = 'horn'; g.add(a); }
    else {
      const from = o.side ? { ...home, id: 'horn-camp', faction: 'horn', x, z } : { ...home, x, z }; a = (g.soc as any).muster(from, 1, 'warrior', o.side ? [['gorrak', 3], ['human', 1]] : [['human', 3], ['durn', 1]], o.role === 'champion' ? 14 : 5)[0]; if (!a) return;
      if (o.role === 'bow') { a.look.weapon = a.holdWeapon = 'bow'; a.weaponId = 'spear'; }
      if (o.role === 'champion') { a.look.scale *= 1.22; a.height *= 1.22; a.maxHp = a.hp = 1100; a.dmg *= 1.7; a.poise = a.maxHp; a.mind!.brave = 1; }
      if (o.role === 'rider' || (o.role === 'champion' && o.kind)) { a.mount = makeSteed(o.kind, a.id, this.rng); a.moveSpeed = a.mount.speed * 0.8; }
    }
    a.realm = g.realm.id; a.y = g.realm.h(x, z); g.place(a, x, z); a.active = true; a.alert = 9; if (!g.active.includes(a)) g.active.push(a); o.a = a; o.cast = rnd(0.4, 2.4);
    let t: Actor | null = null, bd = 1e9; for (const b of g.active) if (g.combat.hostile(a, b)) { const d = Math.hypot(b.x - x, b.z - z); if (d < bd) { bd = d; t = b; } } a.target = t; a.yaw = t ? Math.atan2(t.x - x, t.z - z) : this.yaw;
  }
  muster(m: Muster, yaw: number) {
    const { g } = this.k; this.yaw = yaw; this.at = [g.player.x, g.player.z]; this.fallen = 0; this.torch = 0; this.swing = 0; const F = g.soc.settlements.get('vael-auren')!.faction; for (const f of new Set(['player', F, g.soc.settlements.get('brackenford')!.faction])) { g.soc.wars.add(g.soc.k(f, 'horn')); if (f !== 'player') g.soc.rel.set(g.soc.k('player', f), 60); }
    const put = (n: number, role: Role, kinds: [string, string]) => { for (let i = 0; i < n; i++) { const side = (i % 2) as 0 | 1; this.posts.push({ side, role, kind: kinds[side], a: null, back: 0, cast: 0 }); } };
    put(m.foot, 'foot', ['', '']); put(m.bows, 'bow', ['', '']); put(m.riders, 'rider', ['horse', 'direwolf']); put(m.champions, 'champion', ['', 'boar']); for (const kind of m.beasts) this.posts.push({ side: 1, role: 'beast', kind, a: null, back: 0, cast: 0 });
    for (const o of this.posts) this.raise(o, o.role === 'bow' ? 9 : 2.5, o.role === 'bow' ? 16 : 13); const T = g.titan; if (m.titan && T) { T.provoked.add(g.player.id); T.target = g.player; }
  }
  disband() {
    const { g } = this.k; for (const o of this.posts) if (o.a) { o.a.mount = null; g.remove(o.a); } this.posts.length = 0; g.combat.clear(); for (const r of g.rags) r.r.dispose(); g.rags.length = 0; this.k.P.sweep(); g.want.attack = false; for (const a of [...g.active]) if (a !== g.player && !a.mind && !a.own && STEEDS[a.race]) g.remove(a);
    const T = g.titan; if (T) { T.provoked.clear(); T.target = null; T.x = -180; T.z = 60; }
  }
  /** fires out, walls up: the same ground for the next test */
  mend() { const { g } = this.k, p = g.player; g.ruin.douse(p.x, p.z, 90); for (let i = 0; i < 40 && g.ruin.repair(g.realm, p.x, p.z, 90, 200, true); i++); }

  tick(dt: number, houses: boolean) {
    const { g } = this.k, p = g.player; this.swing -= dt; const dx = this.at[0] - p.x, dz = this.at[1] - p.z, off = Math.hypot(dx, dz);
    /* every blow carries the hero a step forward, so now and then they have to be walked back to the middle of it */
    if (off > 4) { p.x += (dx / off) * 5 * dt; p.z += (dz / off) * 5 * dt; } else if (this.swing < 0) { this.swing = 0.5; g.want.attack = true; }
    let n = 3; for (const o of this.posts) if (!o.a || !o.a.alive || !o.a.active) { if (o.a) { this.fallen++; o.a = null; o.back = rnd(0.5, 1.6); } o.back -= dt; if (o.back <= 0 && n-- > 0) this.raise(o, 11, 19); }
    const loose = g.active.filter((a) => a !== p && !a.mind && !a.own && a.faction !== 'horn' && STEEDS[a.race]); if (loose.length > 10) g.remove(loose[0]);
    for (const o of this.posts) { const a = o.a; if (o.role !== 'champion' || !a?.alive || a.stun > 0 || (o.cast -= dt) > 0) continue; o.cast = rnd(1.8, 3.2); this.power(a, a.target?.alive ? a.target : null); }
    if (!houses) return; this.torch -= dt; if (this.torch < 0) {
      this.torch = 0.9; const near = g.realm.buildings.filter((b) => Math.hypot(b.x - p.x, b.z - p.z) < 30); if (!near.length) return; const h = near[Math.floor(Math.random() * near.length)], q = rnd(0, TAU), x = h.x + Math.cos(q) * h.hw, z = h.z + Math.sin(q) * h.hd;
      g.ruin.igniteGround(x, z, 1.5, 1.4); g.realm.forAll(x, z, 3, (i) => { if (Math.random() < 0.3) g.ruin.ignitePart(i); }); if (Math.random() < 0.6) g.ruin.blast(x, h.y + 2, z, 4, 320, 0);
    }
  }
  /** what a champion does about it. The same powers the player can learn */
  private power(a: Actor, t: Actor | null) {
    const { g } = this.k, C = g.combat, f = Math.sin(a.yaw), c = Math.cos(a.yaw), x = t?.x ?? a.x + f * 7, z = t?.z ?? a.z + c * 7, y = g.realm.h(x, z), k = Math.random(); a.play('cast', 0.6);
    if (k < 0.24) C.shoot('fire', a, x, y + 1, z, 34, { speed: 21, r: 0.35, rank: 2 });
    else if (k < 0.44) { C.shots.push({ kind: 'crescent', x: a.x + f, y: a.y + 1.1, z: a.z + c, vx: f * 25, vy: 0, vz: c * 25, t: 0, life: 1.1, dmg: 40, owner: a, r: 2.2, hit: new Set(), rank: 2 }); g.audio.sfx('sky'); }
    else if (k < 0.62) C.slam(a, a.x + f * 1.4, a.y, a.z + c * 1.4, 5, 30, 90, { crater: 0.3, push: 10 });
    else if (k < 0.8 && t) C.chain(a, t, 24, 4);
    else if (k < 0.93) C.smite(a, x, z, 44);
    else C.shots.push({ kind: 'meteor', x: x - f * 9 + 6, y: y + 36, z: z - c * 9, vx: (f * 9 - 6) / 0.85, vy: -36 / 0.85, vz: (c * 9) / 0.85, t: 0, life: 4, dmg: 60, owner: a, r: 1, hit: new Set(), rank: 1 });
  }

  scenes(): Scene[] {
    const B = ATLAS_BY_ID.brackenford, V = ATLAS_BY_ID['vael-auren'], gate = { x: V.x - 29, z: V.z + 84, yaw: 4.7, pitch: 0.66, dist: 28 }, square = { x: V.x + 2, z: V.z + 34, yaw: 0.9, pitch: 0.7, dist: 27 }, town = { x: B.x, z: B.z, yaw: 0.35, pitch: 0.7, dist: 24 };
    const g = this.k.g, war = (m: Muster, yaw: number, houses: boolean): Partial<Scene> => ({ dirty: true, live: true, setup: () => this.muster(m, yaw), tick: (_t, dt) => this.tick(dt, houses) }), size = (m: Muster) => m.foot + m.bows + m.riders + m.champions + m.beasts.length;
    const raid: Muster = { foot: 16, bows: 4, riders: 4, champions: 0, beasts: [] }, battle: Muster = { foot: 26, bows: 6, riders: 12, champions: 4, beasts: ['ogre', 'ogre'] }, field: Muster = { foot: 46, bows: 8, riders: 24, champions: 8, beasts: ['ogre', 'ogre', 'drake', 'drake'] }, siege: Muster = { foot: 68, bows: 12, riders: 36, champions: 12, beasts: ['ogre', 'ogre', 'ogre', 'drake', 'drake', 'drake', 'golem', 'golem'], titan: true };
    return [
      { id: 'calm', name: 'The gate, before the war', ...gate, hour: 13 },
      { id: 'raid', name: `Raid on Brackenford, ${size(raid)} fighters`, ...town, hour: 9, ...war(raid, town.yaw, false) },
      { id: 'battle', name: `Battle in the streets, ${size(battle)} fighters`, ...town, hour: 18, ...war(battle, town.yaw, true) },
      { id: 'war', name: `War at the gate, ${size(field)} fighters`, ...gate, hour: 14, ...war(field, gate.yaw, true) },
      { id: 'siege', name: `Siege by night, ${size(siege)} and a giant`, ...square, hour: 21, before: () => { const T = g.titan; if (!T) return; T.x = g.player.x - Math.sin(square.yaw) * 24; T.z = g.player.z - Math.cos(square.yaw) * 24; T.y = g.over.h(T.x, T.z); }, ...war(siege, square.yaw, true) },
    ];
  }
}
