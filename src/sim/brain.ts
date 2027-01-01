// How everybody decides what to do next. Near the player people think several times a second;
// far away the Society layer moves them in broad strokes, and place() works out where they would be.
import { begin, bossTurn, special } from './roles';
import type { Minds } from '../minds';
import { angDiff, clamp, damp, dampAngle, hypot2, Rng, sat, TAU } from '../core/math';
import type { Game } from '../game/game';
import { WEAPONS } from '../game/data';
import type { Spot } from '../world/realm';
import type { Actor, Task, TaskKind } from './actor';
import { findPath, lineFree } from './path';
import { byTone, voiced } from './register';

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const FIGHT = new Set(['guard', 'warrior', 'slaver', 'hunter', 'ruler']);

export class Brain {
  paths = 0; private seats = new Map<number, number>();
  constructor(private g: Game) {}

  // ------------------------------------------------------------------ the daily round
  plan(a: Actor): Task {
    const g = this.g, m = a.mind!, h = g.hour, soc = g.soc, here = soc.life.here(a) || m.home, away = here !== m.home, s = soc.settlements.get(here); const mk = (kind: TaskKind, p: { x: number; z: number } | null, dur: number, spot?: Spot): Task => ({ kind, x: p?.x ?? a.x, z: p?.z ?? a.z, spot, t: 0, dur, stage: 0 });
    const pick = (l: Spot[]) => { if (!l.length) return null; let b = l[0], bd = 1e9; for (let i = 0; i < 4; i++) { const q = l[Math.floor(Math.random() * l.length)], d = hypot2(q.x - a.x, q.z - a.z) * rnd(0.6, 1.4); if (d < bd) { bd = d; b = q; } } return b; };
    if (!m.thrall && a.realm === 'over' && !a.lair) { const q = soc.life.scene(a); if (q) return q; }
    if (!s && away) { const L = soc.life.spot(here), an = (a.id * 2.4) % TAU; if (h > 20.5 || h < 6) return mk('camp', { x: L.x + Math.cos(an) * 5, z: L.z + Math.sin(an) * 5 }, 40); return mk(Math.random() < 0.4 ? 'sit' : 'wander', { x: L.x + rnd(-12, 12), z: L.z + rnd(-12, 12) }, rnd(8, 20)); }
    if (!s) { const w = m.workSpot; if (w && a.realm === 'over') return Math.random() < 0.6 ? mk('hold', w, rnd(8, 20), w) : mk('wander', { x: w.x + rnd(-6, 6), z: w.z + rnd(-6, 6) }, rnd(4, 9)); return mk('wander', { x: a.x + rnd(-12, 12), z: a.z + rnd(-12, 12) }, rnd(3, 8)); }
    const S = (k: any) => soc.spots(s.id, k); const nightShift = m.job === 'guard' && a.id % 5 < 2; const sleepy = h >= 22.3 || h < 5.6 + (a.id % 9) * 0.12;
    if (m.thrall) { if (h > 20.5 || h < 5.5) { const p = pick(S('pen')); return mk('captive', p ?? m.bed, 40, p ?? undefined); } const w = m.workSpot; if (w) return mk('work', { x: w.x + rnd(-1.6, 1.6), z: w.z + rnd(-1.6, 1.6) }, rnd(18, 36), w); return mk('captive', pick(S('pen')) ?? m.bed, 20); }
    if (m.job === 'child') return this.childish(a, S, pick, mk);
    if (away && (sleepy || h > 20)) return mk('sit', pick(S('tavern')) ?? pick(S('sit')), 40);
    if (sleepy && !nightShift || (nightShift && h > 9 && h < 15.5)) return m.bed ? mk('sleep', m.bed, 60) : mk('sit', pick(S('sit')) ?? pick(S('tavern')), 40);
    if (m.job === 'guard') { const l = S('guard'); if (Math.random() < 0.55 && m.workSpot) return mk('guard', m.workSpot, rnd(20, 45), m.workSpot); const p = pick(l.length ? l.concat(S('gate'), S('patrol')) : S('gate')); return mk('guard', p ?? { x: s.x + rnd(-1, 1) * s.r * 0.5, z: s.z + rnd(-1, 1) * s.r * 0.5 }, rnd(8, 18)); }
    const work = h > 6.4 && h < 18.2 && !away; m.hunger -= 0.02; m.fun -= 0.02;
    if ((h > 11.8 && h < 13.2) || m.hunger < 0.2) { m.hunger = 1; const p = pick(S(Math.random() < 0.5 ? 'market' : 'tavern')) ?? pick(S('sit')); if (p) return mk('eat', { x: p.x + rnd(-2, 2), z: p.z + rnd(1, 3) }, rnd(12, 24)); }
    if (Math.random() < (work ? 0.12 : 0.34)) { const q = this.chum(a); if (q) return { ...mk('talk', q, rnd(10, 24)), who: q.id }; }
    if (work && Math.random() < 0.84) {
      if (m.job === 'hunter' || m.job === 'lumberjack') { const an = (a.id * 2.4 + Math.floor(h / 2)) % TAU, d = s.r * rnd(0.95, 1.25); return mk('wander', { x: s.x + Math.cos(an) * d, z: s.z + Math.sin(an) * d }, rnd(8, 16)); }
      const w = m.workSpot; if (w) { const st = m.named || w.data.job === 'merchant'; return mk(m.job === 'merchant' || m.job === 'innkeeper' || m.job === 'scribe' || m.job === 'ruler' || m.named ? 'hold' : m.job === 'priest' ? 'pray' : 'work', { x: w.x + (st ? 0 : rnd(-0.8, 0.8)), z: w.z + (st ? 0 : rnd(-0.8, 0.8)) }, rnd(24, 55), w); }
    }
    const r = Math.random(); if (m.piety > 0.62 && r < 0.3) { const p = pick(S('pray')); if (p) return mk('pray', { x: p.x + rnd(-2, 2), z: p.z + rnd(-1, 2) }, rnd(14, 26), p); }
    if (h > 17.5 && r < 0.62) { m.fun = 1; const p = pick(S('tavern')); if (p) return mk('sit', { x: p.x + rnd(-2.2, 2.2), z: p.z + rnd(-2.2, 2.2) }, rnd(25, 60), p); }
    if (r < 0.5) { const p = pick(S('sit')); if (p) return mk('sit', p, rnd(14, 34), p); } if (r < 0.78) { const p = pick(S('market')); if (p) return mk('market', { x: p.x + rnd(-1.5, 1.5), z: p.z + rnd(1.2, 2.6) }, rnd(7, 16), p); }
    const q = pick([...S('well'), ...S('gate'), ...S('market'), ...S('stage')]); return mk('wander', q ? { x: q.x + rnd(-5, 5), z: q.z + rnd(-5, 5) } : { x: s.x + rnd(-0.5, 0.5) * s.r, z: s.z + rnd(-0.5, 0.5) * s.r }, rnd(4, 10));
  }
  /** somebody in sight worth walking over to */
  private chum(a: Actor): Actor | null { const g = this.g, L = g.soc.life; let best: Actor | null = null, bs = 0.4; for (const b of g.active) { if (b === a || b === g.player || !b.mind || !b.alive || b.downed || b.target || b.party || b.lair || b.mind.thrall || !b.task || !['sit', 'market', 'hold', 'wander', 'eat', 'work', 'guard'].includes(b.task.kind)) continue; const d = hypot2(b.x - a.x, b.z - a.z); if (d > 26) continue; const v = 0.5 + L.bond(a, b.id) / 60 - d / 40 + Math.random() * 0.7; if (v > bs) { bs = v; best = b; } } return best; }
  /** the day of somebody who has not been given any work yet */
  private childish(a: Actor, S: (k: any) => Spot[], pick: (l: Spot[]) => Spot | null, mk: (kind: TaskKind, p: { x: number; z: number } | null, dur: number, spot?: Spot) => Task): Task {
    const m = a.mind!, g = this.g, h = g.hour; if (h > 19.6 || h < 6.6) return m.bed ? mk('sleep', m.bed, 60) : mk('sit', pick(S('sit')), 40); const r = Math.random(), mum = m.parents.map((i) => g.byId(i)).find((q) => q?.active && q.alive && !q.party); if (r < 0.24 && mum) return { ...mk('talk', mum, rnd(8, 18)), who: mum.id }; if (r < 0.36) { const p = pick(S('sit')); if (p) return mk('sit', p, rnd(6, 14), p); }
    const mates = g.active.filter((q) => q !== a && q.mind?.job === 'child' && q.task?.kind === 'play' && hypot2(q.x - a.x, q.z - a.z) < 40), q = mates.length ? { x: mates[0].task!.x, z: mates[0].task!.z } : pick([...S('well'), ...S('stage'), ...S('market')]) ?? m.bed; return mk('play', q ? { x: q.x + rnd(-4, 4), z: q.z + rnd(-4, 4) } : null, rnd(14, 34));
  }
  /** Drop a person where their day would have taken them. */
  settle(a: Actor) { if (!a.mind || a.party || a.companion) return; const t = this.plan(a); a.task = t; a.x = t.x + rnd(-0.4, 0.4); a.z = t.z + rnd(-0.4, 0.4); const R = this.g.over, y = t.spot?.y ?? R.h(a.x, a.z); [a.x, a.z] = R.collide(a.x, a.z, y, a.radius); a.y = R.floor(a.x, a.z, y + 0.3); t.stage = 1; t.t = rnd(0, t.dur * 0.6); a.route = null; }

  // ------------------------------------------------------------------ steering
  goto(a: Actor, x: number, z: number, speed: number, dt: number, stop = 0.6): boolean {
    const g = this.g, R = g.realm, d = hypot2(x - a.x, z - a.z); if (d < stop) { a.vx = damp(a.vx, 0, 10, dt); a.vz = damp(a.vz, 0, 10, dt); return true; }
    let tx = x, tz = z; a.pathCd -= dt; const direct = d < 3.5 || a.sp.body === 'bat' || a.sp.body === 'wisp' || a.sp.poise >= 400;
    if (!direct) { const end = a.route?.[a.route.length - 1]; const stale = !end || hypot2(end[0] - x, end[1] - z) > Math.max(1.5, d * 0.16); if (stale && a.pathCd <= 0) { if (d < 26 && lineFree(R, a.x, a.z, x, z)) { a.route = null; a.pathCd = 0.25; } else if (this.paths > 0) { this.paths--; const p = findPath(R, a.x, a.z, x, z, d > 60 ? 9000 : 3600); a.route = p; a.ri = 0; a.pathCd = p ? rnd(0.7, 1.3) : 2.5; } } if (a.route && a.ri < a.route.length) { const p = a.route[a.ri]; if (hypot2(p[0] - a.x, p[1] - a.z) < 0.75) a.ri++; const q = a.route[Math.min(a.ri, a.route.length - 1)]; tx = q[0]; tz = q[1]; } }
    const dx = tx - a.x, dz = tz - a.z, l = hypot2(dx, dz) || 1; let wx = dx / l, wz = dz / l;
    if (a.stuck > 0.5) { const s = a.strafe; const ox = wx; wx = wx * 0.3 - wz * s; wz = wz * 0.3 + ox * s; if (a.stuck > 1.4) { a.stuck = 0; a.strafe *= -1; a.route = null; a.pathCd = 0; } }
    a.vx = damp(a.vx, wx * speed, 9, dt); a.vz = damp(a.vz, wz * speed, 9, dt); a.yaw = dampAngle(a.yaw, Math.atan2(a.vx, a.vz), 9, dt); return false;
  }
  private halt(a: Actor, dt: number) { a.vx = damp(a.vx, 0, 10, dt); a.vz = damp(a.vz, 0, 10, dt); }
  face(a: Actor, x: number, z: number, dt: number, k = 9) { a.yaw = dampAngle(a.yaw, Math.atan2(x - a.x, z - a.z), k, dt); }

  // ------------------------------------------------------------------ senses
  private sense(a: Actor) {
    const g = this.g, c = g.combat; const range = (a.mind || a.sp.human ? 20 : a.sp.aggro) * (a.alert > 0 ? 1.7 : 1); let best: Actor | null = null, bd = 1e9; const night = g.env?.night ?? 0;
    for (const b of g.active) { if (b === a || !b.alive || b.downed || b.hush > 0 || !c.hostile(a, b) || b.calm > 0 || b === g.player && a.own) continue; if (b.sp.flee && a.mind?.job !== 'hunter' && a.sp.body !== 'wolf') continue; let d = hypot2(b.x - a.x, b.z - a.z); if (b.decoy > 0) d *= 0.3; if (b === g.player) d *= 1 + g.hero.rank('soft') * 0.17 + (g.crouch ? 0.6 : 0) + night * 0.12; if (d > range || Math.abs(b.y - a.y) > 9) continue; if (d < bd) { bd = d; best = b; } }
    if (best && best !== a.target && !a.alert && !a.mind) { if (best === g.player) { g.audio.sfx(a.sp.poise > 60 ? 'roar' : 'growl', a.x, a.z); g.fx.float(a.x, a.y + a.height + 0.5, a.z, '!', '#ff8a4a', 1.6); } } if (best) { a.target = best; a.alert = 6; } else if (a.target && (!a.target.alive || a.target.downed || a.target.hush > 0 || (a.alert <= 0 && hypot2(a.target.x - a.x, a.target.z - a.z) > range))) a.target = null;
  }
  // ------------------------------------------------------------------ fighting
  private brawl(a: Actor, t: Actor, dt: number) {
    const g = this.g, s = a.sp, k = a.look.scale / (s.scale || 1), person = !!(s.human || a.mind), wp = WEAPONS[a.weaponId] ?? WEAPONS.none; const bow = a.look.weapon === 'bow' || (a.mind?.job === 'hunter' && a.holdWeapon === 'bow'); const dx = t.x - a.x, dz = t.z - a.z, d = hypot2(dx, dz) - t.radius, reach = (person ? wp.reach * 0.85 : s.reach * k * 0.85) + (t.sp.body === 'titan' ? 3 : 0); a.cd -= dt;
    if (a.anim === 'attack' || a.anim === 'bow' || a.anim === 'roar') { this.halt(a, dt); if (a.at < 0.38) this.face(a, t.x, t.z, dt, a.sp.poise > 80 ? 3 : 7); if (a.anim === 'bow' && !a.hitDone) this.draw(a, t); if (a.anim === 'attack' && a.at > 0.3 && a.at < 0.48 && !['golem', 'titan', 'wyrm'].includes(s.body) && d > reach * 0.5) { a.vx = Math.sin(a.yaw) * (person ? 3 : 7); a.vz = Math.cos(a.yaw) * (person ? 3 : 7); } return; }
    if (a.mind?.arts?.length && !a.mind.duel) { let did = false; g.parts.each('fight', (q) => { did ||= !!q.fight?.(a, t, dt); }); if (did) return; }
    if (a.mind && !a.mind.duel && !FIGHT.has(a.mind.job) && !a.companion && !a.party && !['revenge', 'rescue', 'glory'].includes(a.mind.plan?.k ?? '') && a.mind.brave < 0.7 - (a.hp < a.maxHp * 0.6 ? 0 : 0.05)) { this.flee(a, t, dt); return; } if (a.hp < a.maxHp * 0.22 && !a.mind?.duel && !a.own && (person || s.body === 'wolf') && !a.boss && !a.companion && !a.rally && (a.mind?.brave ?? 0.5) < 0.75) { this.flee(a, t, dt); return; } if (s.flee) { this.flee(a, t, dt); return; }
    if (begin(g, a, t, d, dt)) return; if (a.role === 'hexer' && d > 2.4) { if (d < 6) { a.vx = damp(a.vx, (-dx / (d + 0.1)) * a.moveSpeed * 0.7, 6, dt); a.vz = damp(a.vz, (-dz / (d + 0.1)) * a.moveSpeed * 0.7, 6, dt); this.face(a, t.x, t.z, dt); } else if (d > 10) this.goto(a, t.x, t.z, a.moveSpeed * 0.9, dt, 10); else { this.halt(a, dt); this.face(a, t.x, t.z, dt); } return; }
    const slots = t === g.player ? 2 + (a.boss ? 9 : g.hero.level > 8 ? 1 : 0) : 3; let ahead = 0; for (const o of g.active) if (o !== a && o.target === t && o.alive && hypot2(o.x - t.x, o.z - t.z) < hypot2(dx, dz) - 0.01) ahead++; const mine = ahead < slots || a.boss;
    if (s.ranged || bow) { const want = bow ? 11 : s.ranged === 'wisp' ? 7.5 : 8; const can = a.cd <= 0 && d < want + 8 && (d > 3 || s.ranged === 'wisp') && lineFree(g.realm, a.x, a.z, t.x, t.z); if (can && (bow || s.ranged === 'wisp' || Math.random() < dt * 0.9)) { a.cd = s.cool * rnd(1, 1.6) + (bow ? 0.7 : 0); a.hitDone = false; a.play(bow ? 'bow' : s.ranged === 'fire' ? 'roar' : 'attack', bow ? 1.15 : s.ranged === 'fire' ? 1.3 : 0.7); if (bow) { a.aim = null; a.sighted = false; } return; } if (bow || s.ranged === 'wisp') { if (d < want * 0.55) { a.vx = damp(a.vx, (-dx / (d + 0.1)) * a.moveSpeed * 0.7, 6, dt); a.vz = damp(a.vz, (-dz / (d + 0.1)) * a.moveSpeed * 0.7, 6, dt); this.face(a, t.x, t.z, dt); } else if (d > want) this.goto(a, t.x, t.z, a.moveSpeed * 0.9, dt, want); else { const q = a.strafe * 1.6; a.vx = damp(a.vx, (dz / (d + 0.1)) * q, 5, dt); a.vz = damp(a.vz, (-dx / (d + 0.1)) * q, 5, dt); this.face(a, t.x, t.z, dt); } if (bow && d < 2.2 && a.cd < 0.5) { a.cd = 1.2; a.hitDone = false; a.play('attack', 0.8, 4); } return; } }
    if (d < reach && a.cd <= 0 && Math.abs(angDiff(a.yaw, Math.atan2(dx, dz))) < 0.7) { if (!mine && Math.random() < 0.7) { a.cd = 0.4; return; } const sw = s.swing ?? (person ? wp.swings : [0]); a.combo++; a.hitDone = false; const wind = (person ? 0.36 / wp.speed : s.wind) * (a.boss ? 0.88 : 1); a.play('attack', wind / 0.42, sw[Math.floor(Math.random() * sw.length)]); a.cd = (person ? 1.25 : s.cool) * rnd(0.8, 1.35) * (a.boss && a.hp < a.maxHp * 0.4 ? 0.6 : 1) * (a.companion ? 0.85 : 1); if (t === g.player && wind > 0.3) a.flash = 0.45; return; }
    if (!mine && d < 7.5) { const want = 4.2, q = a.strafe * 1.7, rad = (d - want) * 1.2; a.vx = damp(a.vx, (dz / (d + 0.1)) * q + (dx / (d + 0.1)) * rad, 5, dt); a.vz = damp(a.vz, (-dx / (d + 0.1)) * q + (dz / (d + 0.1)) * rad, 5, dt); this.face(a, t.x, t.z, dt); if (Math.random() < dt * 0.4) a.strafe *= -1; return; }
    if (d > reach * 0.82) this.goto(a, t.x, t.z, a.moveSpeed * (d > 6 ? 1 : 0.8) * (a.slow > 0 ? 0.5 : 1), dt, reach * 0.7 + t.radius); else { this.halt(a, dt); this.face(a, t.x, t.z, dt); }
  }
  /** the string comes back and the aim follows; then it holds still, and that is the moment to step off the line */
  private draw(a: Actor, t: Actor) {
    if (a.at < 0.45) { const l = hypot2(t.x - a.x, t.z - a.z) / 27; a.aim = [t.x + t.vx * l * 0.7, t.y + t.height * 0.55, t.z + t.vz * l * 0.7]; return; }
    if (!a.sighted) { a.sighted = true; if (t === this.g.player) this.g.audio.sfx('warn', a.x, a.z); }
  }
  private flee(a: Actor, t: Actor, dt: number) { const g = this.g; const dx = a.x - t.x, dz = a.z - t.z, d = hypot2(dx, dz) || 1; if (d > 32) { a.target = null; this.halt(a, dt); return; } if (Math.random() < dt * 0.25 && a.mind) a.say(voiced(a, { noble: ['Guards! To me at once!', 'Stand aside! Clear the way!'], clergy: ['Mercy! Keep back!', 'Help! By the sacred lamp!'], merchant: ['Take the goods, spare my life!', 'Guards! Robbery!'], martial: ['Fall back! Regroup!', 'Sound the alarm!'], common: ['Help! Watchmen!', 'Run for the gate!'], outcast: ['Scatter! Every hand for itself!', 'Leave me out of this!'], child: ['Help! Mum!', 'Run away!'] }, Math.floor(rnd(0, 9))), 2); if (a.mind) for (const o of g.active) if (o.mind?.job === 'guard' && !o.target && o.faction === a.faction && hypot2(o.x - a.x, o.z - a.z) < 24) { o.target = t; o.provoked.add(t.id); } if (!a.task || a.task.kind !== 'flee' || a.task.t > 2.4) { let bx = a.x + (dx / d) * 14, bz = a.z + (dz / d) * 14; for (let i = 0; i < 6; i++) { const an = Math.atan2(dz, dx) + rnd(-1.1, 1.1), x = a.x + Math.cos(an) * 14, z = a.z + Math.sin(an) * 14; if (g.realm.navAt(x, z) !== 1) { bx = x; bz = z; break; } } a.task = { kind: 'flee', x: bx, z: bz, t: 0, dur: 3, stage: 0 }; } a.task.t += dt; this.goto(a, a.task.x, a.task.z, a.moveSpeed * 1.12, dt); }

  // ------------------------------------------------------------------ one body, one frame
  update(a: Actor, dt: number) {
    const g = this.g; a.think -= dt; a.alert = Math.max(0, a.alert - dt); a.barkT -= dt; a.rally = Math.max(0, a.rally - dt); a.slow = Math.max(0, a.slow - dt); a.calm = Math.max(0, a.calm - dt); a.pushT = Math.max(0, a.pushT - dt); a.roleCd -= dt; a.guard -= dt;
    if (a.decoy > 0) { a.decoy -= dt; this.halt(a, dt); if (a.decoy <= 0) { g.combat.kill(a, null); } return; }
    if (a.downed > 0) { a.special = ''; a.downed -= dt; this.halt(a, dt); a.anim = 'down'; if (a.downed <= 0) { a.downed = 0; a.anim = 'idle'; a.hp = a.maxHp * 0.35; } return; }
    if (a.stun > 0) { a.special = ''; a.stun -= dt; this.halt(a, dt); return; }
    if (a.sp.body === 'titan') { this.titan(a, dt); return; }
    if (a.boss && !a.mind) bossTurn(g, a, new Rng(a.id * 7 + a.stage)); if (a.special) { special(g, a, dt); return; }
    if (a.burn > 0 && a.mind && Math.random() < dt * 0.7) a.say(voiced(a, { noble: 'Water! Bring water at once!', clergy: 'Water! Put out these flames!', martial: 'Water! Douse it!', common: 'Fire! Get me to the well!', outcast: 'It burns! Water!', child: 'It hurts! Water!' }), 1.4);
    if (a.mind?.job === 'child' && a.target) { const t = a.target; if (t.alive && hypot2(t.x - a.x, t.z - a.z) < 30) { this.flee(a, t, dt); return; } a.target = null; } if (a.calm > 0) { a.target = null; this.halt(a, dt); a.setIdle(); return; }
    if (a.think <= 0) { a.think = rnd(0.3, 0.55); if (!a.mind?.thrall && !a.stall && !(a.own && (a.mount?.heart ?? 0) < 0.8)) this.sense(a); else a.target = null; if (a.mind && !a.companion && a !== g.player) this.nod(a); if (a.companion && !a.target && g.player.lastHit?.alive && g.combat.hostile(a, g.player.lastHit) && hypot2(g.player.lastHit.x - a.x, g.player.lastHit.z - a.z) < 22) a.target = g.player.lastHit; }
    if (a.target && a.target.alive && !a.target.downed) { a.tool = null; a.carry = false; if (a.companion && hypot2(a.x - g.player.x, a.z - g.player.z) > 34) a.target = null; else { this.brawl(a, a.target, dt); return; } }
    if (a.anim === 'attack' || a.anim === 'bow' || a.anim === 'roar') { this.halt(a, dt); return; }
    if (a.companion) { this.follow(a, dt); return; } if (a.party) { this.march(a, dt); return; } if (a.mind) { this.live(a, dt); return; }
    if (a.own) { g.ride.heel(a, dt); return; } if (a.stall) { this.halt(a, dt); if (Math.random() < dt * 0.15) a.fidget(dt); return; }
    // beasts, idle dead and other neighbours
    if (a.sp.flee) { const p = g.player, d = hypot2(p.x - a.x, p.z - a.z); if (d < (p.mount ? 15 : 11) * (1 - a.trust * 0.006) && g.moveMag > (a.trust > 20 ? 0.8 : 0.55) && !g.crouch) { a.target = p; a.alert = 3; return; } }
    if (!a.task || (a.task.t += dt) > a.task.dur) { const an = rnd(0, TAU), r = rnd(1, 9); a.task = Math.random() < 0.55 ? { kind: 'idle', x: a.x, z: a.z, t: 0, dur: rnd(2, 6), stage: 0 } : { kind: 'wander', x: a.hx + Math.cos(an) * r, z: a.hz + Math.sin(an) * r, t: 0, dur: rnd(4, 9), stage: 0 }; } if (a.task.kind === 'wander') this.goto(a, a.task.x, a.task.z, a.moveSpeed * 0.24 + 0.4, dt); else this.halt(a, dt);
  }
  private follow(a: Actor, dt: number) { const g = this.g, p = g.player, i = g.companions.indexOf(a), an = p.yaw + Math.PI + (i - (g.companions.length - 1) / 2) * 0.7, r = 2.6; const x = p.x + Math.sin(an) * r, z = p.z + Math.cos(an) * r, d = hypot2(x - a.x, z - a.z); a.mount = p.mount && a.mind?.steed ? a.mind.steed : null; if (d > 42) { g.place(a, p.x + Math.sin(an) * 3, p.z + Math.cos(an) * 3); return; } if (d > 1.6) this.goto(a, x, z, clamp(d * 1.3, 1.6, a.mount ? a.mount.speed * 1.15 : a.moveSpeed * 1.65), dt, 0.9); else { this.halt(a, dt); if (g.moveMag < 0.1) { a.fidget(dt); } } a.hp = Math.min(a.maxHp, a.hp + dt * a.maxHp * 0.012); }
  private march(a: Actor, dt: number) { const p = this.g.soc.parties.find((q) => q.id === a.party); if (!p) { a.party = 0; a.mount = null; return; } if (p.camp) { const n = p.members.length + p.captives.length, k = Math.max(0, p.members.indexOf(a.id)), an = (k / Math.max(2, n)) * TAU, x = p.x + Math.cos(an) * 1.9, z = p.z + Math.sin(an) * 1.9; a.mount = null; if (hypot2(x - a.x, z - a.z) > 0.8 && a.anim !== 'sit') this.goto(a, x, z, 1.8, dt, 0.5); else { this.halt(a, dt); this.face(a, p.x, p.z, dt); a.anim = k % 3 === 2 && this.g.hour > 22 ? 'sleep' : 'sit'; } if (Math.random() < dt * 0.02) a.say(this.g.soc.gossip(a), 5.5); return; } if (p.kind === 'journey' && !a.mount && a.mind?.steed) a.mount = a.mind.steed; if (a.anim === 'sit' || a.anim === 'sleep') a.anim = 'idle'; const i = Math.max(0, p.members.indexOf(a.id)), cap = p.captives.indexOf(a.id); const nx = p.route[Math.min(p.i, p.route.length - 1)] ?? [p.x, p.z], yaw = Math.atan2(nx[0] - p.x, nx[1] - p.z); const row = cap >= 0 ? 3 + cap : Math.floor(i / 2), col = cap >= 0 ? 0 : (i % 2) * 2 - 1; const x = p.x - Math.sin(yaw) * row * 1.7 + Math.cos(yaw) * col * 0.9, z = p.z - Math.cos(yaw) * row * 1.7 - Math.sin(yaw) * col * 0.9; const d = hypot2(x - a.x, z - a.z); if (d > 0.7) this.goto(a, x, z, clamp(d * 1.6, 0.8, a.mount ? a.mount.speed : a.moveSpeed * 1.2), dt, 0.45); else this.halt(a, dt); if (Math.random() < dt * 0.006 && a.mind) a.say(this.g.soc.gossip(a), 5); }

  /** a person going about their life */
  private live(a: Actor, dt: number) {
    const g = this.g, m = a.mind!, soc = g.soc; let t = a.task; if (t?.kind === 'flee') t = a.task = null; if (t && t.say !== 'trial' && soc.life.fetes.length && soc.life.summoned(a)) { t = a.task = null; a.setIdle(); }
    // fire! anyone with a conscience fetches water
    if (g.ruin.burning > 0 && t?.kind !== 'douse' && a.think > 0.27 && !m.thrall && (m.job === 'guard' || m.kind + m.brave > 0.85)) { const f = g.ruin.nearest(a.x, a.z, 48); if (f) { a.task = t = { kind: 'douse', x: f.x, z: f.z, t: 0, dur: 90, stage: 0 }; a.route = null; if (Math.random() < 0.5) a.say(voiced(a, { noble: 'Form a water line to the well!', clergy: 'Fetch water! Save the roofs!', merchant: 'My stock! Get water here!', martial: 'Bucket line! Move!', common: ['Fire! To the well!', 'Pass the water down!'], outcast: 'Fire! Clear out!' }, Math.floor(rnd(0, 7))), 3); } }
    if (!t) { a.task = t = this.plan(a); a.route = null; } t.t += dt;
    if (t.kind === 'douse') { this.douse(a, t, dt); return; } a.tool = null; a.carry = false;
    if (t.who) { const w = g.byId(t.who); if (!w || !w.alive || w.party || !w.active && w !== g.player || w.target) { a.task = null; return; } const d = hypot2(w.x - a.x, w.z - a.z); if (d > 2.3) { const l = d || 1; t.x = w.x + ((a.x - w.x) / l) * 1.4; t.z = w.z + ((a.z - w.z) / l) * 1.4; if (t.stage === 1 && d > 4) { t.stage = 0; t.t = 0; } } }
    if (t.stage === 0) { const wander = t.kind === 'wander'; const late = g.weather.rain > 0.4 ? 1.35 : 1; if (this.goto(a, t.x, t.z, (wander ? 1.5 : t.kind === 'errand' ? 3.6 : t.kind === 'play' ? 3.1 : 1.95) * late * (a.moveSpeed / 4.4), dt, 0.9) || t.t > 70) { t.stage = 1; t.t = 0; } a.setIdle(); return; }
    this.halt(a, dt); if (t.spot && ['sit', 'hold', 'guard', 'pray', 'sleep'].includes(t.kind)) a.yaw = dampAngle(a.yaw, t.spot.yaw, 4, dt);
    switch (t.kind) {
      case 'sleep': a.anim = 'sleep'; break; case 'sit': case 'eat': a.anim = t.kind === 'sit' ? 'sit' : 'idle'; break; case 'captive': a.anim = 'sit'; if (Math.random() < dt * 0.02) a.say(byTone(a, { warm: 'Keep your strength up.', blunt: 'Keep your head down.', sly: 'Watch the gate watch.', wary: 'Don’t catch the keeper’s eye.' }), 3); break;
      case 'camp': a.anim = 'sit'; break; case 'cheer': this.face(a, t.ax ?? a.x, t.az ?? a.z, dt); if (a.anim === 'idle' && Math.random() < dt * 0.22) { a.play('cheer', rnd(0.9, 1.8)); if (Math.random() < 0.3) a.say(soc.life.toast(a), 4); } break;
      case 'grieve': a.anim = t.say === 'kneel' || a.id % 2 ? 'kneel' : 'idle'; if (t.ax !== undefined) this.face(a, t.ax, t.az!, dt); if (Math.random() < dt * 0.02) a.say(soc.life.lament(a), 5); break;
      case 'train': if (a.anim === 'idle' && Math.random() < dt * 1.1) { a.play('attack', 0.7, Math.floor(rnd(0, 3))); a.hitDone = true; } break;
      case 'perform': a.anim = 'cheer'; if ((a.barkT ?? 0) <= 0 && Math.random() < dt * 0.4) a.say(soc.life.verse(a), 5); break;
      case 'play': t.stage = 0; t.x += rnd(-7, 7); t.z += rnd(-7, 7); if (g.realm.navAt(t.x, t.z) === 1) { t.x = a.x; t.z = a.z; } if (Math.random() < 0.09) a.say(['You’re it!', 'I’m the gate guard. You’re the bandit.', 'No tag backs!', 'Watch how high I can jump!', 'Wait, my boot came untied!'][Math.floor(rnd(0, 5))], 2.4); if ((t.ax = (t.ax ?? 0) + 1) > 9) t.t = t.dur + 1; break;
      case 'errand': this.face(a, t.x, t.z, dt); if (t.say === 'come') { const l = (g.parts.get('minds') as Minds | undefined)?.came(a); if (l) a.say(l, 9); if (t.t > 24) { a.task = null; } return; } if (t.say === 'thank') { a.say(soc.life.thanked(a), 7); a.play('cheer', 1); a.task = null; return; } break;
      case 'talk': { const w = t.who ? g.byId(t.who) : null; a.setIdle(); if (w) { this.face(a, w.x, w.z, dt); if (w.mind && !w.target && w.task?.stage === 1 && w.speed < 0.3 && w.anim === 'idle') this.face(w, a.x, a.z, dt, 5); if (a.barkT <= 0 && w.barkT <= 0 && Math.random() < dt * 0.3 && g.near(a, 18)) { a.say(soc.life.line(a, w), 5); if (w !== g.player && w.mind) g.combat.later(4.6, () => { if (w.alive && !w.target && !a.target) w.say(soc.life.reply(w, a), 4.2); }); } } break; }
      case 'work': a.anim = 'work'; if (g.near(a, 22) && Math.random() < dt * 0.9 && (m.job === 'smith' || m.job === 'miner')) { g.fx.sparks(a.x + Math.sin(a.yaw) * 0.8, a.y + 0.9, a.z + Math.cos(a.yaw) * 0.8, 5, 0xffb050, 3.5); g.audio.sfx('anvil', a.x, a.z); } break; case 'pray': a.anim = 'cast'; a.at = 0.5; break; default: a.setIdle(); a.fidget(dt); if (t.say === 'trial') { if (t.ax !== undefined && hypot2(t.ax - a.x, t.az! - a.z) > 1.2) this.face(a, t.ax, t.az!, dt); if (a.barkT <= 0 && Math.random() < dt * (soc.life.summoned(a) ? 0.4 : 0.14) && g.near(a, 22) && !g.active.some((b) => b !== a && b.barkT > 1.5 && b.task?.say === 'trial')) a.say(soc.life.court(a), 5.5); }
    }
    // people talk to people
    if ((!a.barkT || a.barkT < 0) && t.say !== 'trial') if (['sit', 'eat', 'market', 'wander', 'hold', 'guard'].includes(t.kind) && Math.random() < dt * 0.035 && g.near(a, 16)) { const o = g.active.find((b) => b !== a && b.mind && !b.target && b.barkT <= 0 && hypot2(b.x - a.x, b.z - a.z) < 4 && b.anim !== 'sleep'); if (o) { a.say(soc.life.line(a, o), 5.5); if (t.kind !== 'sit') a.yaw = Math.atan2(o.x - a.x, o.z - a.z); g.combat.later(4.2, () => { if (o.alive && !o.target) o.say(soc.life.reply(o, a), 4); }); } }
    // the chained watch their keepers
    if (m.thrall && Math.random() < dt * 0.05) { const keeper = g.active.some((b) => b.alive && b.faction === m.thrall && !b.mind?.thrall && (b.mind?.job === 'guard' || b.mind?.job === 'slaver' || b.sp.human) && hypot2(b.x - a.x, b.z - a.z) < 30); if (!keeper && m.brave > 0.35) { soc.release(a, 'free'); a.say('Now! Run for the gate!', 3); const to = soc.home(a); if (to) a.task = { kind: 'wander', x: to.x, z: to.z, t: 0, dur: 9, stage: 0 }; soc.record('raid', `${a.name} slipped the chain with nobody left to watch.`); } }
    if (t.t > t.dur || (t.kind === 'sleep' && g.hour > (m.job === 'child' ? 6.6 : 5.6) && g.hour < (m.job === 'child' ? 19.6 : 22) && m.job !== 'guard')) { a.task = null; a.setIdle(); }
  }
  private nodT = 0;
  /** your reputation, as a face going past */
  private nod(a: Actor) {
    const g = this.g, m = a.mind!, now = g.time; if (now < this.nodT || a.target || a.party || m.thrall || a.anim === 'sleep' || a.task?.say === 'trial' || !g.near(a, 6) || g.combatT > 0 || g.realm.id !== 'over') return; const n = g.soc.life.now(); if (n - (m.greet ?? -99) < 7) return; m.greet = n; const q = g.soc.repute.greet(a); if (!q) return; this.nodT = now + 2.8; a.say(q.say, 4.5); a.yaw = Math.atan2(g.player.x - a.x, g.player.z - a.z);
    if (q.act === 'cheer') a.play('cheer', 1.6); else if (q.act === 'bow' || q.act === 'cower') { a.anim = 'kneel'; a.task = { kind: 'grieve', x: a.x, z: a.z, t: 0, dur: 2.6, stage: 1, ax: g.player.x, az: g.player.z, say: 'kneel' }; } if (q.act === 'cower' && Math.random() < 0.5) { a.task = { kind: 'wander', x: a.x + (a.x - g.player.x) * 4, z: a.z + (a.z - g.player.z) * 4, t: 0, dur: 6, stage: 0 }; } if (q.act === 'spit') g.audio.sfx('hiss', a.x, a.z);
  }
  /** well -> fire -> well, until it is out or they are */
  private douse(a: Actor, t: Task, dt: number) {
    const g = this.g; a.tool = 'bucket'; if (t.t > t.dur) { a.task = null; a.tool = null; return; } if (t.stage === 0) { const w = this.water(a); if (!w) { a.task = null; a.tool = null; return; } if (this.goto(a, w.x, w.z, a.moveSpeed * 1.08, dt, 1.7)) { t.stage = 1; t.ax = 0.6; g.audio.sfx('splash', a.x, a.z); } return; }
    if (t.stage === 1) { this.halt(a, dt); t.ax! -= dt; if (t.ax! <= 0) { const f = g.ruin.nearest(a.x, a.z, 60); if (!f) { a.task = null; a.tool = null; a.say(voiced(a, { noble: 'Check the beams for hidden sparks.', clergy: 'Thank mercy the wind held down.', merchant: 'Someone tally what was lost.', martial: 'Embers are dead. Back to posts.', common: ['That’s the last of it.', 'Is everyone out safe?'], outcast: 'Clear out before the watch blames us.' }, Math.floor(rnd(0, 7))), 3); return; } t.x = f.x; t.z = f.z; t.stage = 2; a.route = null; } return; }
    if (t.stage === 2) { if (this.goto(a, t.x, t.z, a.moveSpeed * 1.05, dt, 3) || hypot2(t.x - a.x, t.z - a.z) < 3.2) { this.face(a, t.x, t.z, 1); a.play('cast', 0.5); const dx = t.x - a.x, dz = t.z - a.z, l = hypot2(dx, dz) || 1; for (let i = 0; i < 12; i++) g.R.particles.spawn({ x: a.x, y: a.y + 1.2, z: a.z, vx: (dx / l) * rnd(3, 7) + rnd(-1, 1), vy: rnd(1, 3.4), vz: (dz / l) * rnd(3, 7) + rnd(-1, 1), life: rnd(0.4, 0.8), size: 0.13, color: 0x9ac8e0, glyph: Math.floor(rnd(3, 5)), grav: 12 }); const n = g.ruin.douse(t.x, t.z, 3.3); if (n) g.fx.dust(t.x, g.realm.h(t.x, t.z) + 0.5, t.z, 9, 0.6, 1.5, 0xb8c0c4); g.audio.sfx('hiss', a.x, a.z); t.stage = 0; a.route = null; } }
  }
  private water(a: Actor): { x: number; z: number } | null { const g = this.g, s = g.soc.home(a); let b: { x: number; z: number } | null = null, bd = 70; if (s) for (const w of g.soc.spots(s.id, 'well')) { const d = hypot2(w.x - a.x, w.z - a.z); if (d < bd) { bd = d; b = w; } } for (let i = 0; i < 14; i++) { const an = rnd(0, TAU), r = rnd(3, 40), x = a.x + Math.cos(an) * r, z = a.z + Math.sin(an) * r; if (r < bd && g.realm.waterAt(x, z) > g.realm.h(x, z) + 0.1) { bd = r; b = { x, z }; } } return b; }

  /** The Walking Hill: goes where it goes. Feet land with real consequences. */
  private titan(a: Actor, dt: number) {
    const g = this.g, w = g.titanRoute; a.cd -= dt; const foe = a.target?.alive ? a.target : null; let tx: number, tz: number; if (foe && hypot2(foe.x - a.x, foe.z - a.z) < 60) { tx = foe.x; tz = foe.z; } else { a.target = null; if (!w.length) return; const p = w[a.ri % w.length]; tx = p[0]; tz = p[1]; if (hypot2(tx - a.x, tz - a.z) < 14) a.ri = (a.ri + 1) % w.length; }
    const d = hypot2(tx - a.x, tz - a.z), yaw = Math.atan2(tx - a.x, tz - a.z), v = foe && d < 7 ? 0 : a.moveSpeed * (foe ? 1.5 : 1); a.yaw = dampAngle(a.yaw, yaw, 0.35, dt); if (a.anim === 'attack') { a.vx = a.vz = 0; return; } a.vx = damp(a.vx, Math.sin(a.yaw) * v, 1.5, dt); a.vz = damp(a.vz, Math.cos(a.yaw) * v, 1.5, dt);
    if (foe && d < 11 && a.cd <= 0) { a.cd = a.sp.cool; a.hitDone = false; a.play('attack', 1.9); g.audio.sfx('roar', a.x, a.z); }
  }
  titanFeet(a: Actor, prev: number[][]) { const g = this.g, k = a.look.scale; if (!a.trail) return; a.trail.forEach((f, i) => { const was = prev[i]?.[3] ?? 0, now = f[3]; if (was > 0.12 && now <= 0.12) { g.fx.quake(0.75, f[0], f[2]); g.audio.sfx('step', f[0], f[2]); const y = g.realm.h(f[0], f[2]); g.fx.dust(f[0], y, f[2], 22, 0.7, 6); g.fx.ring(f[0], y + 0.15, f[2], 1.5 * k, 5 * k, 0.6, 0x9a8c74, 0.4); g.ruin.blast(f[0], y + 1, f[2], 2.5 * k, 420); g.ruin.crater(f[0], f[2], 1.9 * k, 0.32); for (const b of g.active) if (b !== a && b.alive && hypot2(b.x - f[0], b.z - f[2]) < 2.5 * k && !(b === g.player && a.companion)) g.combat.hurt(b, 60, a, { type: 'stone', push: 10, dx: (b.x - f[0]) * 0.4, dz: (b.z - f[2]) * 0.4, lift: 4, poise: 90 }); } }); }
  void() { this.seats.clear(); void sat; }
}
