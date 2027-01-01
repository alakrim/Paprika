// What makes one foe fight unlike the next: a shield to get round, an arrow to step out of, a charge to lead into a wall,
// a hex to walk out of, and a boss that changes as it bleeds. Every one of them warns first (game/telegraph.ts draws it).
import { angDiff, dampAngle, hypot2, type Rng } from '../core/math';
import type { Game } from '../game/game';
import { makeCreature, type Actor } from './actor';
import { lineFree } from './path';

export type Role = 'shield' | 'archer' | 'charger' | 'hexer';
export type Special = '' | 'charge' | 'hex' | 'mend' | 'wave';

/** seconds of warning before each move lands */
export const WARN = { charge: 0.85, run: 1.05, hex: 1.3, mend: 1.0, wave: 1.15, hexR: 2.4 };
export const waveR = (a: Actor) => Math.max(4.5, 2.6 + a.radius * 2.5);

export function arm(a: Actor, role: Role, r: Rng) {
  const L = a.look, base = a.name.replace(/ .*/, ''); a.role = role; a.roleCd = r.range(1.5, 3.5);
  const hold = (w: typeof L.weapon, id: string) => { L.weapon = a.holdWeapon = w; a.weaponId = id; };
  const grow = (hp: number) => { a.maxHp = a.hp = Math.round(a.maxHp * hp); };
  if (role === 'shield') { L.shield = true; const w = r.pick(['sword', 'axe', 'spear'] as const); hold(w, w); grow(1.25); a.moveSpeed *= 0.85; a.name = `${base} shieldbearer`; }
  else if (role === 'archer') { L.shield = false; hold('bow', 'none'); grow(0.8); a.name = `${base} archer`; }
  else if (role === 'charger') {
    if (a.sp.human) { L.shield = false; L.hood = false; hold('hammer', 'hammer'); L.scale *= 1.22; a.radius *= 1.2; a.height *= 1.2; grow(1.6); a.poise *= 2; a.armor += 6; a.name = a.kind === 'slaver' ? 'Chain breaker' : `${base} brute`; }
  } else { L.shield = false; hold('staff', 'staff'); L.robe = true; L.hood = true; L.glow = 0x9a5aff; L.cloth = 0x2c1e3e; grow(0.9); a.name = 'Hexer'; }
}

/** who in a band carries what. Deterministic for a given den and day */
export function castRoles(list: Actor[], r: Rng) {
  let n = 0;
  for (const a of list) {
    if (a.mind) continue; const k = a.kind;
    if (k === 'boar' || k === 'ox' || k === 'ogre' || k === 'troll') { arm(a, 'charger', r); continue; }
    if (list.length < 2) continue; const i = n++ % 4;
    if (k === 'bandit' || k === 'slaver') { if (i < 3) arm(a, (['shield', 'archer', 'charger'] as const)[i], r); }
    else if (k === 'skeleton') { if (i < 2) arm(a, i ? 'archer' : 'shield', r); }
    else if (k === 'cultist') { if (i === 0) arm(a, 'hexer', r); else if (i === 2) arm(a, 'shield', r); }
  }
}

const near = (g: Game, a: Actor) => a.target === g.player;
const call = (g: Game, a: Actor) => { if (near(g, a)) g.audio.sfx('warn', a.x, a.z); };
const friendsOf = (g: Game, a: Actor, r: number) => g.active.filter((b) => b !== a && b.alive && !b.downed && b.faction === a.faction && hypot2(b.x - a.x, b.z - a.z) < r);

/** decide, from inside a fight, to start something larger than a swing. True if the moment is spent */
export function begin(g: Game, a: Actor, t: Actor, d: number, dt: number): boolean {
  if (a.special || a.roleCd > 0 || a.anim === 'attack' || a.anim === 'bow' || a.anim === 'stagger') return false;
  if (a.role === 'charger') {
    if (d < 3.5 || d > 13 || Math.random() > dt * 1.6 || !lineFree(g.realm, a.x, a.z, t.x, t.z)) return false;
    a.special = 'charge'; a.act = 0; a.hitDone = false; a.play('roar', WARN.charge); g.audio.sfx(a.sp.human ? 'growl' : 'roar', a.x, a.z); call(g, a); return true;
  }
  if (a.role === 'hexer') {
    if (d > 16) return false;
    const hurt = friendsOf(g, a, 11).filter((b) => b.hp < b.maxHp * 0.7 || b.rally <= 0);
    if (hurt.length && Math.random() < 0.3) { a.special = 'mend'; a.act = 0; a.play('cast', WARN.mend); g.audio.sfx('cast', a.x, a.z); return true; }
    if (!lineFree(g.realm, a.x, a.z, t.x, t.z)) return false;
    a.special = 'hex'; a.act = 0; a.aim = [t.x, t.y, t.z]; a.play('cast', WARN.hex); g.audio.sfx('cast', a.x, a.z); call(g, a); return true;
  }
  return false;
}

/** a charge, a hex or a stamp has the body this frame */
export function special(g: Game, a: Actor, dt: number) {
  const t = a.target, halt = () => { a.vx *= Math.exp(-10 * dt); a.vz *= Math.exp(-10 * dt); };
  a.act += dt;
  if (a.special === 'charge') {
    const W = WARN.charge;
    if (a.act < W) { halt(); if (t && a.act < W * 0.65) a.yaw = dampAngle(a.yaw, Math.atan2(t.x + t.vx * 0.25 - a.x, t.z + t.vz * 0.25 - a.z), 12, dt); return; }
    const s = Math.sin(a.yaw), c = Math.cos(a.yaw);
    if (a.act < W + WARN.run && !a.hitDone) {
      a.anim = 'idle'; a.vx = s * 13; a.vz = c * 13; if (Math.random() < dt * 30) g.fx.dust(a.x, a.y, a.z, 2, 0.35, 1.5);
      for (const b of g.active) {
        if (b === a || !b.alive || b.downed || !(g.combat.hostile(a, b) || t === b)) continue;
        const dx = b.x - a.x, dz = b.z - a.z; if (hypot2(dx, dz) > a.radius + b.radius + 0.6 || Math.abs(angDiff(a.yaw, Math.atan2(dx, dz))) > 1.4 || Math.abs(b.y - a.y) > 2) continue;
        a.hitDone = true; g.combat.hurt(b, a.dmg * 1.6, a, { dx: s, dz: c, push: 15, lift: 4, poise: 60, heavy: true }); g.audio.sfx('hitbig', b.x, b.z); break;
      }
      // a wall stops it dead, and the wall suffers for it
      if (a.act > W + 0.28 && a.speed < 4 && !a.hitDone) {
        const x = a.x + s * (a.radius + 0.7), z = a.z + c * (a.radius + 0.7); g.ruin.blast(x, a.y + 1, z, 1.4, 90); g.fx.dust(x, a.y, z, 16, 0.5, 3); g.fx.quake(0.45, a.x, a.z); g.audio.sfx('crash', a.x, a.z);
        a.stun = 2.4; a.play('stagger', 2.4); a.hitDone = true; a.special = ''; a.roleCd = 5; if (near(g, a)) g.fx.float(a.x, a.y + a.height + 0.4, a.z, 'stunned', '#ffd890', 1.1);
      }
      return;
    }
    a.vx *= 0.3; a.vz *= 0.3; a.special = ''; a.roleCd = 5; a.cd = 0.8; return;
  }
  halt();
  if (a.special === 'hex') {
    if (t && a.aim && a.act < 0.45) { const x = t.x + t.vx * 0.5, z = t.z + t.vz * 0.5; a.aim = [x, g.realm.floor(x, z, t.y + 0.5), z]; }
    if (a.aim) a.yaw = dampAngle(a.yaw, Math.atan2(a.aim[0] - a.x, a.aim[2] - a.z), 8, dt);
    if (a.act < WARN.hex || !a.aim) return; const [x, y, z] = a.aim;
    for (const b of g.active) { if (b === a || !b.alive || b.downed || !(g.combat.hostile(a, b) || t === b)) continue; const dx = b.x - x, dz = b.z - z, l = hypot2(dx, dz); if (l > WARN.hexR + b.radius * 0.5 || Math.abs(b.y - y) > 2.5) continue; g.combat.hurt(b, a.dmg * 1.5, a, { type: 'fire', burn: 2.5, push: 4, dx: dx / (l || 1), dz: dz / (l || 1), poise: 24 }); }
    g.fx.explode(x, y, z, 1.7, 0xb060ff); g.audio.sfx('boom', x, z); if (Math.random() < 0.6) g.ruin.igniteGround(x, z, 0.9);
    a.special = ''; a.aim = null; a.roleCd = 4.5; return;
  }
  if (a.special === 'mend') {
    if (a.act < WARN.mend) return;
    for (const b of friendsOf(g, a, 11)) { b.rally = 7; b.hp = Math.min(b.maxHp, b.hp + b.maxHp * 0.15); g.fx.bolt(a.x, a.y + 1.6, a.z, b.x, b.y + 1, b.z, 0xb060ff, 0.06, 0.4); g.fx.ring(b.x, b.y + 0.15, b.z, 0.3, 1.2, 0.6, 0xb060ff, 0.14); }
    g.audio.sfx('heal', a.x, a.z); a.special = ''; a.roleCd = 6; return;
  }
  if (a.special === 'wave') {
    if (a.act < WARN.wave) return;
    g.combat.slam(a, a.x, a.y, a.z, waveR(a), a.dmg * 1.1, 60, { push: 12 }); a.special = ''; a.roleCd = 9; a.cd = 0.9;
  }
}

function stamp(g: Game, a: Actor) { a.special = 'wave'; a.act = 0; a.hitDone = true; a.play('roar', WARN.wave); g.audio.sfx('roar', a.x, a.z); call(g, a); }

const KIN: Record<string, string> = { bandit: 'bandit', slaver: 'slaver', cultist: 'cultist', skeleton: 'skeleton', wraith: 'wraith', wolf: 'wolf', direwolf: 'wolf', spider: 'spider', rat: 'rat', scorpion: 'scorpion', crab: 'crab', wisp: 'wisp' };

/** two thirds and one third of its strength are turning points */
export function bossTurn(g: Game, a: Actor, r: Rng) {
  const t = a.target; if (!t) return;
  const st = a.hp < a.maxHp * 0.33 ? 2 : a.hp < a.maxHp * 0.66 ? 1 : 0;
  if (st > a.stage && a.stun <= 0) {
    a.stage = st; a.moveSpeed *= 1.12; stamp(g, a); g.fx.float(a.x, a.y + a.height + 0.6, a.z, st === 2 ? 'enraged' : 'roused', '#ff7a4a', 1.4);
    if (st < 2) return; a.rally = 1e9;
    const kind = KIN[a.kind]; if (!kind) return;
    for (let i = 0; i < 2; i++) {
      const b = makeCreature(kind, Math.max(1, a.level - 3), r), an = a.yaw + (i ? 2.2 : -2.2); b.realm = a.realm; b.faction = a.faction; b.y = a.y + 0.5; g.place(b, a.x + Math.sin(an) * 3.5, a.z + Math.cos(an) * 3.5);
      b.hx = a.hx; b.hz = a.hz; b.lair = a.lair; b.scene = a.scene; if (a.scene) b.provoked.add(g.player.id); b.active = true; b.target = t; b.alert = 6; if (b.sp.human || kind === 'skeleton') arm(b, i ? 'shield' : 'archer', r); g.add(b); g.active.push(b); g.spawned.get(a.boss?.id ?? -1)?.push(b); g.fx.ring(b.x, b.y + 0.15, b.z, 0.3, 1.6, 0.6, 0xff7a4a, 0.2);
    }
    g.toast(`${a.name} calls for help.`);
    return;
  }
  if (a.stage > 0 && !a.special && a.roleCd <= 0 && a.stun <= 0 && a.anim !== 'attack' && hypot2(t.x - a.x, t.z - a.z) < waveR(a)) stamp(g, a);
}
