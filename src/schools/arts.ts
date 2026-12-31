// The arts. Each one is a single thing done to the world, written so that the player and anybody taught it run the same code:
// a caster, somebody in front of them, a place, and how strong they are. Nothing here repeats the wheel.
import { addArts, type Skill, type Stats } from '../game/data';
import type { Game } from '../game/game';
import type { Actor } from '../sim/actor';
import { clamp, hypot2 } from '../core/math';
import type { Builder } from '../world/builder';
import { SCHOOL, type Sid } from './defs';

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
export interface Cast { a: Actor; t: Actor | null; x: number; z: number; fx: number; fz: number; p: number; rk: number; me: boolean }
/** when somebody who is not the player would think of it: a blow at one, at several, being swung at, being hurt */
export type Use = 'hit' | 'area' | 'guard' | 'hurt';
export interface Art { id: string; sid: Sid; tier: number; glyph: string; name: string; desc: string; cd: number; cost: number; active: boolean; fx?: Partial<Stats>; use: Use; range: number; anim: 'cast' | 'attack' | 'cheer' | 'kneel'; go?: (c: Cast, A: Arts) => void }
interface Fx { t: number; tick?: (dt: number) => boolean | void; end?: () => void }

const on = (id: string, sid: Sid, tier: number, glyph: string, name: string, cd: number, cost: number, use: Use, range: number, anim: Art['anim'], desc: string, go: (c: Cast, A: Arts) => void): Art => ({ id, sid, tier, glyph, name, cd, cost, use, range, anim, desc, active: true, go });
const off = (id: string, sid: Sid, tier: number, glyph: string, name: string, desc: string, fx?: Partial<Stats>): Art => ({ id, sid, tier, glyph, name, desc, fx, cd: 0, cost: 0, use: 'guard', range: 0, anim: 'cast', active: false });
const big = (b: Actor) => b.sp.poise > 80;

export const ARTS_LIST: Art[] = [
  // ------------------------------------------------------------------ the Palimpsest
  on('a_unsay', 'pal', 1, '∅', 'Unsay', 16, 22, 'hit', 14, 'cast', 'Scrape yourself off somebody. They forget who they were fighting and why, and so do those beside them, a few more with each rank.', (c, A) => {
    const g = A.g, t = c.t ?? A.foes(c, c.x, c.z, 6)[0]; if (!t) return;
    const list = [t, ...A.foes(c, t.x, t.z, 5).filter((b) => b !== t).slice(0, c.rk - 1)];
    for (const b of list) { g.fx.ring(b.x, b.y + b.height, b.z, 1.2, 0.1, 0.7, 0x9ae0b0, 0.2, true); g.fx.sparks(b.x, b.y + b.height, b.z, 14, 0xe8e0c8, 3); if (big(b)) { A.stagger(b, 1.2); continue; } b.provoked.delete(c.a.id); if (c.me) for (const k of g.companions) b.provoked.delete(k.id); b.target = null; b.alert = 0; b.lastHit = null; b.calm = Math.max(b.calm, c.me ? 9 : 0); b.stun = Math.max(b.stun, 1.2); }
    g.audio.sfx('blink', t.x, t.z);
  }),
  on('a_wall', 'pal', 2, '▤', 'The Wall Remembers', 20, 26, 'guard', 9, 'kneel', 'Remind broken walls what they were, and fires that they were not there. Where nothing stood, a wall that once stood somewhere rises between you, and falls on whoever is near when it forgets.', (c, A) => {
    const g = A.g, R = g.realm, x = c.a.x + c.fx * 3.4, z = c.a.z + c.fz * 3.4; g.audio.sfx('stone', x, z); g.fx.ring(x, R.h(x, z) + 0.2, z, 0.5, 9, 0.8, 0x9ae0b0, 0.25, true);
    let mended = 0; if (R === g.over) { g.ruin.douse(x, z, 9); mended = g.ruin.repair(R, x, z, 10, 12 + c.rk * 10, true) ?? 0; }
    if (mended || R !== g.over || A.walls >= 3) return;
    const w = 4.6 + c.rk, yaw = Math.atan2(c.fx, c.fz), at = g.soc.raise(g.soc.at(x, z)?.id ?? 'brackenford', x, z, 'remembered', (b: Builder) => { for (let i = -3; i <= 3; i++) for (let k = 0; k < 3 - (Math.abs(i) === 3 ? 1 : 0); k++) { const u = (i * w) / 7 + (k % 2) * 0.3, X = Math.cos(yaw) * u, Z = -Math.sin(yaw) * u; b.box(k === 2 ? 'whitestone' : 'stone', X, b.g(X, Z) + k * 0.85 - 0.1, Z, w / 7 + 0.04, 0.86, 0.7, { yaw, color: k % 2 ? 0x8a9a90 : 0x9aa89c }); } }, 12);
    for (const b of A.foes(c, x, z, 3)) { A.hit(c, b, 14 * c.p, { type: 'stone', push: 13, poise: 40 }); }
    A.walls++; A.add({ t: 9 + c.rk * 2, end: () => { A.walls--; g.soc.raze(at, 1); g.audio.sfx('crash', x, z); for (const b of A.foes(c, x, z, w / 2 + 1)) A.hit(c, b, 16 * c.p, { type: 'stone', poise: 40, push: 6 }); } });
  }),
  on('a_wound', 'pal', 3, '⌒', 'Old Wound', 9, 18, 'hit', 12, 'cast', 'Read a body its worst day. The more they have already lost, the more it takes.', (c, A) => {
    const g = A.g, t = c.t ?? A.foes(c, c.x, c.z, 5)[0]; if (!t) return;
    g.fx.bolt(c.a.x, c.a.y + 1.4, c.a.z, t.x, t.y + t.height * 0.6, t.z, 0x9ae0b0, 0.07, 0.35); g.fx.sparks(t.x, t.y + 1, t.z, 16, 0xa02830, 4);
    A.hit(c, t, Math.min(95 * c.p, 20 * c.p + (t.maxHp - t.hp) * 0.45), { poise: 40 }); g.audio.sfx('hiss', t.x, t.z);
  }),
  off('a_margin', 'pal', 1, '¶', 'Marginalia', 'You keep your notes in order. Deeper focus, and your workings bite harder.', { mana: 8, magic: 0.04 }),
  off('a_second', 'pal', 2, '‖', 'Second Reading', 'Nothing hits you twice the same way. Whoever wounds you is slowed by it.', { armor: 1 }),

  // ------------------------------------------------------------------ the Raincount
  on('a_hail', 'rain', 1, '∴', 'Borrowed Hail', 8, 18, 'hit', 15, 'cast', 'A fistful of somebody else\'s hailstorm, delivered to one spot.', (c, A) => {
    const g = A.g; g.audio.sfx('gale', c.x, c.z); A.owe(c, 0.4);
    for (let i = 0; i < 9 + c.rk * 3; i++) A.after(0.05 + i * 0.07, () => { const x = c.x + rnd(-2.6, 2.6), z = c.z + rnd(-2.6, 2.6), y = g.realm.h(x, z); g.fx.sparks(x, y + 7, z, 2, 0xe0f0ff, 1); g.fx.bolt(x + 0.6, y + 8, z, x, y + 0.1, z, 0xd8ecff, 0.05, 0.12); g.fx.dust(x, y, z, 4, 0.2, 2, 0xd8e8f0); for (const b of A.foes(c, x, z, 1.4)) A.hit(c, b, 6.5 * c.p, { type: 'stone', poise: 14, quiet: i % 3 > 0 }); });
  }),
  on('a_fog', 'rain', 1, '≋', 'Borrowed Fog', 22, 20, 'guard', 12, 'cast', 'A valley\'s morning, all at once. Enemies lose you in it, and stumble.', (c, A) => {
    const g = A.g; g.audio.sfx('gale', c.a.x, c.a.z); A.owe(c, 0.6); const x = c.a.x, z = c.a.z, y = c.a.y;
    if (c.me) { g.weather.tf = 0.95; g.weather.fog = Math.max(g.weather.fog, 0.55); g.weather.hold = 14; }
    for (let i = 0; i < 40; i++) g.fx.dust(x + rnd(-9, 9), y + rnd(0, 1.5), z + rnd(-9, 9), 2, 1.1, 0.6, 0xc8d0d8);
    A.add({ t: 7 + c.rk, tick: () => { for (const b of A.foes(c, x, z, 11)) { b.slow = Math.max(b.slow, 0.5); if (!big(b) && hypot2(b.x - c.a.x, b.z - c.a.z) > 3) { b.target = null; b.alert = 0; b.calm = Math.max(b.calm, c.me ? 0.6 : 0); b.provoked.delete(c.a.id); } } } });
  }),
  on('a_pay', 'rain', 2, '↧', 'Pay It Back', 14, 14, 'area', 12, 'cheer', 'Return a cloud to the sky it came from, here, now, all at once. Fires go out, footing goes, friends breathe easier. It comes off what the school owes.', (c, A) => {
    const g = A.g, R = g.realm, x = c.t ? c.t.x : c.x, z = c.t ? c.t.z : c.z, y = R.h(x, z); g.audio.sfx('splash', x, z); g.audio.sfx('thunder', x, z); A.owe(c, -2);
    if (R === g.over) g.ruin.douse(x, z, 10 + c.rk);
    for (let i = 0; i < 30; i++) { const X = x + rnd(-5, 5), Z = z + rnd(-5, 5); g.fx.bolt(X, y + 11, Z, X + 0.4, R.h(X, Z), Z, 0x6ab0e8, 0.04, 0.3); if (i % 3 === 0) g.fx.dust(X, R.h(X, Z), Z, 5, 0.3, 3, 0x8ac0e0); }
    g.fx.ring(x, y + 0.2, z, 1, 6, 0.6, 0x6ab0e8, 0.5);
    for (const b of g.active) if (b.alive && hypot2(b.x - x, b.z - z) < 6) { b.wet = 9; b.burn = 0; }
    for (const b of A.foes(c, x, z, 5.5)) { A.hit(c, b, 12 * c.p, { poise: 55, push: 8 }); b.slow = Math.max(b.slow, 3); }
    for (const b of A.allies(c, x, z, 6)) g.heal(b, (b === g.player ? g.hero.s.hp : b.maxHp) * 0.1, b !== g.player);
  }),
  on('a_storm', 'rain', 3, 'ϟ', 'Borrow a Storm', 34, 42, 'area', 18, 'cheer', 'Take a whole storm off somebody who was expecting it. It breaks over your enemies for as long as your credit holds. Somewhere, a harvest notices.', (c, A) => {
    const g = A.g; g.audio.sfx('omen'); A.owe(c, 3);
    if (g.realm === g.over) { g.weather.tc = 1; g.weather.tr = 0.9; g.weather.tw = 0.9; g.weather.hold = 30; }
    let n = 3 + c.rk, wait = 1.2;
    A.add({ t: 14, tick: (dt) => { if (n <= 0 || (wait -= dt) > 0) return; wait = 1.25; const L = A.foes(c, c.a.x, c.a.z, 18); if (!L.length) return; n--; const b = L[(n * 7) % L.length]; g.fx.ring(b.x, b.y + 0.2, b.z, 3, 0.4, 0.45, 0x9ac8ff, 0.2, true); const x = b.x, z = b.z; A.after(0.45, () => g.combat.smite(c.a, x, z, 24 * c.p)); } });
  }),
  off('a_eye', 'rain', 2, '◉', 'Weather Eye', 'You feel the pressure drop before anyone. Lightning likes you, and you are hard to surprise.', { storm: 0.08, crit: 0.02 }),

  // ------------------------------------------------------------------ the Cold Hearth
  on('a_drink', 'cold', 1, '∪', 'Drink Fire', 7, 6, 'hurt', 10, 'kneel', 'Take the warmth out of everything burning near you and keep it. It mends you, and it gives back focus.', (c, A) => {
    const g = A.g, a = c.a; let n = g.realm === g.over ? g.ruin.douse(a.x, a.z, 9 + c.rk) : 0;
    for (const b of g.active) if (b.alive && b.burn > 0 && hypot2(b.x - a.x, b.z - a.z) < 10) { n += 6; b.burn = 0; g.fx.bolt(b.x, b.y + 1, b.z, a.x, a.y + 1.2, a.z, 0xff9a4a, 0.08, 0.4); }
    for (const b of A.foes(c, a.x, a.z, 5)) { n += 2; A.hit(c, b, 9 * c.p, { poise: 12 }); b.slow = Math.max(b.slow, 2); g.fx.bolt(b.x, b.y + 1, b.z, a.x, a.y + 1.2, a.z, 0xffd0a0, 0.05, 0.3); }
    const got = Math.min(40, n); g.heal(a, (c.me ? g.hero.s.hp : a.maxHp) * (0.06 + got * 0.008), !c.me); if (c.me) g.hero.mana = Math.min(g.hero.s.mana, g.hero.mana + got * 1.5);
    g.fx.ring(a.x, a.y + 0.2, a.z, 9, 0.5, 0.6, 0xff9a4a, 0.2, true); g.audio.sfx('hiss', a.x, a.z);
  }),
  on('a_rime', 'cold', 1, '✳', 'Rime', 10, 20, 'area', 7, 'cast', 'Spend your own warmth in one breath. What is in front of you slows; what is already wet stops.', (c, A) => {
    const g = A.g, a = c.a, R = g.realm; g.audio.sfx('gale', a.x, a.z); a.burn = 0;
    for (let i = 1; i <= 6; i++) A.after(i * 0.05, () => { for (let j = -2; j <= 2; j++) { const d = i * 1.25, x = a.x + c.fx * d + c.fz * j * d * 0.22, z = a.z + c.fz * d - c.fx * j * d * 0.22; g.fx.dust(x, R.h(x, z) + 0.5, z, 3, 0.45, 1.2, 0xd8f4ff); if (j % 2 === 0) g.fx.sparks(x, R.h(x, z) + 0.8, z, 2, 0xb8e8ff, 1.5); if (R === g.over) g.ruin.douse(x, z, 1); } });
    A.after(0.25, () => { for (const b of A.foes(c, a.x, a.z, 8.5)) { const dx = b.x - a.x, dz = b.z - a.z, d = hypot2(dx, dz) || 1; if ((dx * c.fx + dz * c.fz) / d < 0.6 && d > 1.8) continue; const wet = b.wet > 0; A.hit(c, b, 19 * c.p, { poise: wet ? 999 : 22 }); b.slow = Math.max(b.slow, 4); if (wet && !big(b)) { b.stun = 2.4; b.play('stagger', 2.4); g.fx.ring(b.x, b.y + 0.1, b.z, 0.3, 1.2, 2, 0xd8f4ff, 0.3); } } });
  }),
  on('a_winter', 'cold', 3, '✼', 'Banked Winter', 26, 34, 'guard', 6, 'kneel', 'Hold the cold in and let them hit you. Four breaths later it all comes out, worse for every blow you took.', (c, A) => {
    const g = A.g, a = c.a; let was = a.hp, taken = 0; g.audio.sfx('bell', a.x, a.z);
    A.add({ t: 3.6, tick: () => { if (a.hp < was) { taken += was - a.hp; a.hp += (was - a.hp) * 0.4; } was = a.hp; if (Math.random() < 0.4) g.fx.ring(a.x, a.y + rnd(0.2, 1.6), a.z, 1.4, 0.6, 0.5, 0xb8e8f8, 0.1); }, end: () => { if (!a.alive) return; const d = 22 * c.p + Math.min(110 * c.p, taken * 1.6), r = 6.5 + c.rk; g.fx.ring(a.x, a.y + 0.6, a.z, 0.6, r, 0.5, 0xe8faff, 0.7); g.fx.dust(a.x, a.y + 0.5, a.z, 40, 0.5, 9, 0xd8f4ff); g.audio.sfx('boom', a.x, a.z); g.fx.quake(0.4, a.x, a.z); if (g.realm === g.over) g.ruin.douse(a.x, a.z, r); for (const b of A.foes(c, a.x, a.z, r)) { A.hit(c, b, d, { poise: 50, push: 10 }); b.slow = Math.max(b.slow, 4); } } });
  }),
  off('a_slow', 'cold', 2, '◌', 'Slow Blood', 'You have been cold on purpose so often that very little gets all the way in.', { hp: 8, armor: 2 }),
  off('a_blanket', 'cold', 1, '∩', 'Shared Blanket', 'Those who stand with you mend slowly. So do you, when they are near.'),

  // ------------------------------------------------------------------ the Orchard of Spent Years
  on('a_year', 'spent', 2, '❀', 'Give a Year', 40, 16, 'hurt', 10, 'kneel', 'Mend yourself and everybody of yours nearby, and get the fallen up. It comes off the far end of your life, and you will feel a little of it now.', (c, A) => {
    const g = A.g, a = c.a; g.audio.sfx('heal', a.x, a.z); g.fx.ring(a.x, a.y + 0.2, a.z, 0.5, 8, 0.9, 0xa8d860, 0.45);
    for (const b of [a, ...A.allies(c, a.x, a.z, 9)]) { if (b.downed) { b.downed = 0; b.anim = 'idle'; b.hp = Math.max(b.hp, b.maxHp * 0.3); } const max = b === g.player ? g.hero.s.hp : b.maxHp; g.heal(b, max * (0.36 + c.rk * 0.08), b !== g.player && b !== a); g.fx.sparks(b.x, b.y + 1.2, b.z, 18, 0xc8f080, 3); b.burn = 0; }
    A.paidYear(c);
  }),
  on('a_thread', 'spent', 2, '∞', 'One Thread', 20, 22, 'hit', 13, 'cast', 'Tie yourself to one enemy. For a while, what is done to you is done to them, and some of what is done to them comes back as strength.', (c, A) => {
    const g = A.g, a = c.a, t = c.t ?? A.foes(c, c.x, c.z, 5)[0]; if (!t) return;
    let mine = a.hp, his = t.hp, beat = 0; g.audio.sfx('shrine', t.x, t.z);
    A.add({ t: 7 + c.rk, tick: (dt) => { if (!a.alive || !t.alive) return true; const lost = mine - a.hp; if (lost > 0) { a.hp += lost * 0.35; g.combat.hurt(t, lost * (big(t) ? 0.7 : 1.3), a, { type: 'fire', poise: lost * 0.4 }); } const theirs = his - t.hp; if (theirs > 0 && lost <= 0) g.heal(a, theirs * 0.12, true); mine = a.hp; his = t.hp; if ((beat -= dt) <= 0) { beat = 0.22; g.fx.bolt(a.x, a.y + 1.1, a.z, t.x, t.y + t.height * 0.6, t.z, 0xc8e070, 0.04, 0.26); } return false; } });
  }),
  on('a_quick', 'spent', 1, '¥', 'Quickwood', 16, 22, 'area', 13, 'kneel', 'Ask a hedge to be thirty years old at once. It comes up through whoever is standing there and holds them while it does.', (c, A) => {
    const g = A.g, R = g.realm, x = c.t ? c.t.x : c.x, z = c.t ? c.t.z : c.z; g.audio.sfx('wood', x, z); g.fx.dust(x, R.h(x, z), z, 24, 0.4, 4, 0x6a5238);
    let at: [number, number] | null = null;
    if (R === g.over && A.walls < 3) { A.walls++; at = g.soc.raise(g.soc.at(x, z)?.id ?? 'brackenford', x, z, 'quickwood', (b: Builder) => { for (let i = 0; i < 16; i++) { const an = i * 2.4, r = 0.6 + (i % 5) * 0.55, X = Math.sin(an) * r, Z = Math.cos(an) * r, Y = b.g(X, Z); b.beam('bark', [X, Y - 0.2, Z], [X * 1.25 + Math.sin(i * 7) * 0.5, Y + 1.1 + (i % 4) * 0.35, Z * 1.25], 0.16, { shape: 'cyl', solid: false }); if (i % 2) b.part('rock', 'leaf', X * 1.2, Y + 0.9 + (i % 3) * 0.4, Z * 1.2, 0.8, 0.6, 0.8, { yaw: i, solid: false, color: 0x5a8a3a }); } }, 8); }
    let beat = 0;
    A.add({ t: 5 + c.rk, tick: (dt) => { if ((beat -= dt) > 0) return; beat = 0.8; for (const b of A.foes(c, x, z, 3.6)) { A.hit(c, b, 6.5 * c.p, { poise: 16, quiet: true }); b.slow = Math.max(b.slow, 1.4); if (!big(b)) b.stun = Math.max(b.stun, 0.35); } }, end: () => { if (at) { A.walls--; g.soc.raze(at, 1); } } });
  }),
  on('a_root', 'spent', 1, '⊥', 'Rootbound', 18, 14, 'guard', 6, 'cheer', 'Put down roots. Nothing moves you or staggers you, and you knit while you stand.', (c, A) => {
    const g = A.g, a = c.a; g.audio.sfx('wood', a.x, a.z);
    A.add({ t: 5 + c.rk, tick: (dt) => { a.kx = 0; a.kz = 0; a.stun = 0; a.poise = a.sp.poise * (c.me ? 2.4 : 1); a.air = 0; g.heal(a, a.maxHp * 0.02 * dt, true); if (Math.random() < 0.15) g.fx.sparks(a.x + rnd(-0.7, 0.7), a.y + 0.1, a.z + rnd(-0.7, 0.7), 2, 0x8ab048, 1.5); } });
  }),
  off('a_rings', 'spent', 3, '◎', 'Growth Rings', 'Each year you keep makes the next harder to take from you.', { hp: 14, regen: 0.4 }),

  // ------------------------------------------------------------------ the Second Stair
  on('a_ground', 'stair', 1, '⤓', 'Into the Ground', 10, 14, 'guard', 5, 'kneel', 'Take the next blow and do not keep it. It goes down through your heels and comes up under whoever sent it.', (c, A) => {
    const g = A.g, a = c.a; let was = a.hp; a.lastHit = null; g.fx.ring(a.x, a.y + 0.1, a.z, 2.2, 0.5, 0.5, 0xd8704a, 0.25); g.audio.sfx('tick', a.x, a.z);
    A.add({ t: 2.6 + c.rk * 0.3, tick: () => { const lost = was - a.hp, f = a.lastHit; was = a.hp; if (lost <= 0 || !a.alive) return false; a.hp += lost; was = a.hp; a.stun = 0; a.kx = a.kz = 0; const x = f?.alive ? f.x : a.x, z = f?.alive ? f.z : a.z, y = g.realm.h(x, z); g.combat.slam(a, x, y, z, 2.8, 18 * c.p + lost * 2.2, 2, { crater: g.realm === g.over ? 1.2 : 0, type: 'stone', push: 9 }); g.fx.bolt(a.x, a.y, a.z, x, y + 0.3, z, 0xd8a070, 0.16, 0.25); g.audio.sfx('quake', x, z); return true; } });
  }),
  on('a_open', 'stair', 2, '✋', 'Open Hand', 16, 12, 'hit', 4, 'attack', 'Catch the weapon hand. It opens. A frightened man with an empty hand often finds he has no quarrel.', (c, A) => {
    const g = A.g, t = c.t ?? A.foes(c, c.a.x + c.fx * 2, c.a.z + c.fz * 2, 3)[0]; if (!t || hypot2(t.x - c.a.x, t.z - c.a.z) > 5) return;
    g.audio.sfx('perfect', t.x, t.z); g.fx.sparks(t.x, t.y + 1.2, t.z, 12, 0xfff0d0, 5); A.hit(c, t, 6 * c.p, { poise: 999 }); if (big(t) || !t.alive) return;
    t.stun = 2 + c.rk * 0.4; t.play('stagger', t.stun); t.hitDone = true;
    if (t.sp.human && t.look.weapon !== 'none') { const w = t.holdWeapon, k = t.look.weapon, d = t.dmg; t.look.weapon = t.holdWeapon = 'none'; t.dmg = d * 0.45; A.add({ t: 8 + c.rk * 2, end: () => { t.look.weapon = k; t.holdWeapon = w; t.dmg = d; } }); if (t.mind && t.mind.brave < 0.55) { t.provoked.delete(c.a.id); t.target = null; t.calm = 12; t.say('All right. All right.', 3); } }
  }),
  on('a_door', 'stair', 2, '∏', 'Stand in the Door', 18, 16, 'area', 8, 'cheer', 'Make yourself the only way past. Everyone near turns on you and not on anybody behind you, and the first of them to crowd you is put on his back.', (c, A) => {
    const g = A.g, a = c.a; g.audio.sfx('horn', a.x, a.z); g.fx.ring(a.x, a.y + 0.2, a.z, 10, 1.5, 0.6, 0xd8704a, 0.3, true);
    let done = false; const was = a.armor; if (!c.me) a.armor = was + 40; else a.rally = 0;
    A.add({ t: 6 + c.rk, tick: () => { for (const b of A.foes(c, a.x, a.z, 11)) { b.target = a; b.provoked.add(a.id); if (!done && !big(b) && hypot2(b.x - a.x, b.z - a.z) < 2) { done = true; for (const k of A.foes(c, a.x, a.z, 4)) A.hit(c, k, 15 * c.p, { poise: 80, push: 14 }); g.fx.ring(a.x, a.y + 0.8, a.z, 0.5, 4, 0.3, 0xffd0a0, 0.6); g.audio.sfx('slam', a.x, a.z); } } if (c.me && a.hp < g.hero.s.hp) g.heal(a, 0.03, true); }, end: () => { if (!c.me) a.armor = was; } });
  }),
  on('a_after', 'stair', 3, '↺', 'After You', 7, 12, 'hit', 4, 'attack', 'Wait for him to begin, then finish it for him. Against somebody mid swing it is enormous; against somebody standing it is only a shove.', (c, A) => {
    const g = A.g, t = c.t ?? A.foes(c, c.a.x + c.fx * 2, c.a.z + c.fz * 2, 3)[0]; if (!t || hypot2(t.x - c.a.x, t.z - c.a.z) > 5) return;
    const mid = t.anim === 'attack' || t.anim === 'bow' || t.anim === 'roar' || t.anim === 'cast';
    A.after(0.1, () => { A.hit(c, t, (mid ? 62 : 14) * c.p, { poise: mid ? 200 : 20, push: mid ? 12 : 8, crit: mid }); g.fx.ring(t.x, t.y + 1, t.z, 0.2, mid ? 2.6 : 1.2, 0.25, mid ? 0xffd166 : 0xc0a890, 0.4); g.audio.sfx(mid ? 'hitbig' : 'hit', t.x, t.z); });
  }),
  off('a_unmoved', 'stair', 1, '■', 'Unmoved', 'You have been shoved by experts. Less gets through, and less moves you.', { armor: 4, stam: 6 }),
  off('a_patience', 'stair', 3, '⌛', 'Patience', 'Stand a while without striking and your breath and strength come back to you.', { crit: 0.02 }),

  // ------------------------------------------------------------------ the Yoke
  on('a_change', 'yoke', 1, '⇄', 'Change Places', 8, 10, 'guard', 12, 'attack', 'Trade places with your partner, and the blows meant for one find the other ready. With nobody beside you, trade with the enemy and turn them about.', (c, A) => {
    const g = A.g, a = c.a, o = A.allies(c, a.x, a.z, 14).sort((p, q) => q.hp / q.maxHp - p.hp / p.maxHp)[0] ?? c.t ?? A.foes(c, c.x, c.z, 8)[0]; if (!o || big(o)) return;
    const x = a.x, z = a.z, mine = g.active.filter((b) => b.target === a), theirs = g.active.filter((b) => b.target === o && A.foe(c, b));
    g.fx.bolt(x, a.y + 1, z, o.x, o.y + 1, o.z, 0xe0b860, 0.14, 0.3); g.fx.dust(x, a.y, z, 10); g.fx.dust(o.x, o.y, o.z, 10); g.place(a, o.x, o.z); g.place(o, x, z); g.audio.sfx('dodge', x, z); if (c.me) g.iframes = Math.max(g.iframes, 0.35);
    for (const b of mine) b.target = o === c.t ? null : o; for (const b of theirs) b.target = a;
    if (A.foe(c, o)) { o.stun = Math.max(o.stun, 1); o.yaw += Math.PI; } else o.rally = Math.max(o.rally, 4);
  }),
  on('a_sides', 'yoke', 2, '⋈', 'Both Sides', 11, 16, 'hit', 6, 'attack', 'One blow from in front and one from behind, at the same instant. If your partner is absent the Yoke teaches you to be rude about it and pretend.', (c, A) => {
    const g = A.g, a = c.a, t = c.t ?? A.foes(c, c.a.x + c.fx * 3, c.a.z + c.fz * 3, 4)[0]; if (!t || hypot2(t.x - a.x, t.z - a.z) > 9) return;
    const o = A.allies(c, t.x, t.z, 9)[0], dx = t.x - a.x, dz = t.z - a.z, d = hypot2(dx, dz) || 1, bx = t.x + (dx / d) * 1.4, bz = t.z + (dz / d) * 1.4;
    if (o && !o.downed) { g.fx.dust(o.x, o.y, o.z, 6); g.place(o, bx, bz); o.yaw = Math.atan2(t.x - o.x, t.z - o.z); o.play('attack', 0.5, 1); }
    g.fx.bolt(bx, t.y + 1.4, bz, t.x, t.y + 0.9, t.z, 0xe0b860, 0.2, 0.25); g.fx.sparks(bx, t.y + 1, bz, 8, 0xe0b860, 3);
    for (const [wait, k] of [[0.08, 22], [0.2, o ? 30 : 16]] as const) A.after(wait, () => { A.hit(c, t, k * c.p, { poise: 45, push: 1, crit: !!o }); g.audio.sfx('hit', t.x, t.z); });
  }),
  on('a_haul', 'yoke', 3, '⟷', 'Haul Together', 15, 18, 'area', 9, 'attack', 'A line between you and your partner, pulled tight. Everything along it goes over.', (c, A) => {
    const g = A.g, a = c.a, o = A.allies(c, a.x, a.z, 14)[0]; const bx = o ? o.x : a.x + c.fx * 10, bz = o ? o.z : a.z + c.fz * 10, dx = bx - a.x, dz = bz - a.z, L = hypot2(dx, dz) || 1;
    g.fx.bolt(a.x, a.y + 0.8, a.z, bx, g.realm.h(bx, bz) + 0.8, bz, 0xffd880, 0.2, 0.45); g.audio.sfx('whirl', a.x, a.z);
    for (const b of A.foes(c, (a.x + bx) / 2, (a.z + bz) / 2, L / 2 + 2)) { const u = clamp(((b.x - a.x) * dx + (b.z - a.z) * dz) / (L * L), 0, 1), px = a.x + dx * u - b.x, pz = a.z + dz * u - b.z; if (hypot2(px, pz) > 1.8) continue; A.hit(c, b, 30 * c.p, { poise: 120, push: 7, lift: 5 }); g.fx.dust(b.x, b.y, b.z, 8); }
    if (g.realm === g.over) for (let u = 0.2; u < 1; u += 0.2) g.ruin.blast(a.x + dx * u, g.realm.h(a.x + dx * u, a.z + dz * u) + 0.8, a.z + dz * u, 0.9, 26, 0);
  }),
  off('a_harness', 'yoke', 1, '⊓', 'One Harness', 'When your partner stands near, you carry part of what hits you between you.', { armor: 2 }),
  off('a_widow', 'yoke', 2, '‡', 'Widow\'s Count', 'You count for two whether or not there are two. Harder blows, stouter heart.', { dmg: 0.04, hp: 5 }),

  // ------------------------------------------------------------------ the Low School
  on('a_boar', 'low', 1, '➤', 'Boar\'s Lesson', 10, 18, 'hit', 10, 'attack', 'Put your head down and go. Through people, and through a fair amount of wall.', (c, A) => {
    const g = A.g, a = c.a, len = 7 + c.rk, x0 = a.x, z0 = a.z, seen = new Set<Actor>(); let gone = 0, beat = 0; g.audio.sfx('roar', a.x, a.z); if (c.me) { g.iframes = Math.max(g.iframes, 0.3); g.dash(c.fx, c.fz, len / 0.4, 0.4); }
    A.add({ t: 0.45, tick: (dt) => { if (!c.me) { gone += (len / 0.4) * dt; if (gone <= len) g.place(a, x0 + c.fx * gone, z0 + c.fz * gone); } for (const b of A.foes(c, a.x + c.fx * 0.8, a.z + c.fz * 0.8, 1.8)) if (!seen.has(b)) { seen.add(b); A.hit(c, b, 34 * c.p, { poise: 90, push: 17, lift: 4, dx: c.fx + c.fz * rnd(-0.4, 0.4), dz: c.fz - c.fx * rnd(-0.4, 0.4) }); } if ((beat -= dt) <= 0) { beat = 0.08; g.fx.dust(a.x, a.y, a.z, 6, 0.35); if (g.realm === g.over) g.ruin.blast(a.x + c.fx, a.y + 0.9, a.z + c.fz, 1.3, 60, 0); } }, end: () => { g.fx.quake(0.2, a.x, a.z); g.audio.sfx('slam', a.x, a.z); } });
  }),
  on('a_wolf', 'low', 2, '∧', 'Wolf Ring', 22, 18, 'area', 11, 'cheer', 'The sound a pack makes when it has already decided. The faint of heart run. Your own side stands taller.', (c, A) => {
    const g = A.g, a = c.a; g.audio.sfx('growl', a.x, a.z); g.audio.sfx('horn', a.x, a.z); for (let i = 0; i < 3; i++) A.after(i * 0.15, () => g.fx.ring(a.x, a.y + 0.5, a.z, 1, 12, 0.7, 0xc89858, 0.25));
    for (const b of A.foes(c, a.x, a.z, 12)) { const nerve = b.mind ? b.mind.brave : Math.min(0.9, 0.2 + b.sp.poise / 90); b.slow = Math.max(b.slow, 2); if (big(b) || nerve > 0.45 + c.rk * 0.12) continue; const dx = b.x - a.x, dz = b.z - a.z, d = hypot2(dx, dz) || 1; b.target = null; b.alert = 0; b.provoked.delete(a.id); b.calm = Math.max(b.calm, c.me ? 7 : 0); b.task = { kind: 'flee', x: b.x + (dx / d) * 26, z: b.z + (dz / d) * 26, t: 0, dur: 9, stage: 0 }; b.route = null; if (b.mind) b.say('No.', 2); }
    for (const b of A.allies(c, a.x, a.z, 12)) b.rally = Math.max(b.rally, 6 + c.rk * 2); if (!c.me) a.rally = Math.max(a.rally, 5);
  }),
  on('a_bear', 'low', 3, '▼', 'Bear Down', 13, 22, 'hit', 11, 'attack', 'All of you, from above. The ground keeps a note of it.', (c, A) => {
    const g = A.g, a = c.a, R = g.realm, x = c.t ? c.t.x : c.x, z = c.t ? c.t.z : c.z, dx = x - a.x, dz = z - a.z, d = Math.min(11, hypot2(dx, dz)), l = hypot2(dx, dz) || 1, lx = a.x + (dx / l) * d, lz = a.z + (dz / l) * d;
    g.audio.sfx('roar', a.x, a.z); g.fx.ring(lx, R.h(lx, lz) + 0.15, lz, 3.5, 0.6, 0.5, 0xc89858, 0.3, true); a.vy = 8; a.air = 0.1; if (c.me) { g.iframes = Math.max(g.iframes, 0.5); g.dash(dx / l, dz / l, d / 0.5, 0.5); }
    A.after(0.52, () => { if (!a.alive) return; if (!c.me) g.place(a, lx, lz); g.combat.slam(a, a.x, R.h(a.x, a.z), a.z, 3.8, 44 * c.p, 4, { crater: R === g.over ? 1.6 : 0, push: 13 }); g.audio.sfx('quake', a.x, a.z); g.fx.quake(0.5, a.x, a.z); });
  }),
  off('a_deer', 'low', 1, '¤', 'Deer\'s Ear', 'You hear the grass move. Quicker on your feet, and you find the soft place.', { speed: 0.035, crit: 0.03 }),
  off('a_ox', 'low', 2, '∎', 'Ox Neck', 'Thick where it matters. More to get through.', { hp: 14, stam: 8 }),

  // ------------------------------------------------------------------ the Honest Tariff
  on('a_paid', 'tar', 1, '¢', 'Paid in Full', 10, 12, 'hit', 4, 'attack', 'Spend up to ten coin into one blow. The coin goes somewhere. The blow goes where you put it.', (c, A) => {
    const g = A.g, a = c.a, t = c.t ?? A.foes(c, a.x + c.fx * 2, a.z + c.fz * 2, 3)[0]; if (!t || hypot2(t.x - a.x, t.z - a.z) > 5) return;
    const purse = c.me ? g.hero.gold : a.mind?.gold ?? 0, n = Math.floor(Math.min(10, purse)); if (c.me) g.hero.gold -= n; else if (a.mind) a.mind.gold -= n * 0.5;
    A.after(0.12, () => { A.hit(c, t, (24 + n * 4.5) * c.p, { poise: 30 + n * 8, push: 4 + n, crit: n >= 10 }); g.fx.sparks(t.x, t.y + 1.2, t.z, 4 + n * 3, 0xffd050, 6); g.audio.sfx('coin', t.x, t.z); g.audio.sfx('hitbig', t.x, t.z); });
  }),
  on('a_buy', 'tar', 2, '₵', 'Buy Off', 18, 8, 'hit', 12, 'cast', 'Everyone has a rate. Meet it and they go home. Not beasts, not the dead, and not the truly devout.', (c, A) => {
    const g = A.g, a = c.a, t = c.t ?? A.foes(c, c.x, c.z, 5)[0]; if (!t) return;
    const price = Math.round(8 + t.level * 3), purse = c.me ? g.hero.gold : a.mind?.gold ?? 0;
    if (!t.sp.human || big(t) || t.faction === 'undead' || (t.mind?.piety ?? 0) > 0.85 || purse < price) { t.say(purse < price ? 'With what.' : 'Not for that.', 2.5); g.audio.sfx('no'); return; }
    if (c.me) g.hero.gold -= price; else if (a.mind) a.mind.gold -= price; if (t.mind) { t.mind.gold += price; t.mind.opinion = c.me ? clamp(t.mind.opinion + 6, -100, 100) : t.mind.opinion; }
    t.provoked.clear(); t.target = null; t.alert = 0; t.calm = 40; t.lastHit = null; t.task = { kind: 'flee', x: t.x + (t.x - a.x) * 2, z: t.z + (t.z - a.z) * 2, t: 0, dur: 10, stage: 0 }; t.route = null; t.say('Done.', 2.5); g.audio.sfx('coin', t.x, t.z); g.fx.sparks(t.x, t.y + 1.2, t.z, 14, 0xffd050, 3);
  }),
  on('a_shoulder', 'tar', 1, '◣', 'Shoulder Through', 9, 16, 'area', 4, 'attack', 'Not elegant. Clears a doorway, a bridge or a queue.', (c, A) => {
    const g = A.g, a = c.a; if (c.me) g.dash(c.fx, c.fz, 14, 0.18);
    A.after(0.14, () => { const x = a.x + c.fx * 1.8, z = a.z + c.fz * 1.8; for (const b of A.foes(c, x, z, 2.8)) A.hit(c, b, 17 * c.p, { poise: 75, push: 22, lift: 3, dx: c.fx, dz: c.fz }); if (g.realm === g.over) g.ruin.blast(x, a.y + 1, z, 1.5, 40, 0); g.fx.dust(x, a.y, z, 16, 0.4, 5); g.audio.sfx('slam', x, z); g.fx.quake(0.2, x, z); });
  }),
  off('a_hazard', 'tar', 2, '⁂', 'Hazard Pay', 'You are paid for what you put down. Coin from the fallen, and a nose for more.', { luck: 0.05 }),
  off('a_fine', 'tar', 3, '§', 'Fine Print', 'You read everything, including armour. Less gets through, and you notice the gap in theirs.', { armor: 3, crit: 0.02 }),
];
export const ART = Object.fromEntries(ARTS_LIST.map((a) => [a.id, a])) as Record<string, Art>;
export const artsOf = (sid: Sid) => ARTS_LIST.filter((a) => a.sid === sid);

const BRANCHES: Record<Sid, Skill['branch']> = { pal: 'veil', rain: 'storm', cold: 'ember', spent: 'bond', stair: 'stone', yoke: 'bond', low: 'stone', tar: 'blade' };
/** the sheet shows who to thank */
addArts(ARTS_LIST.map((a, i) => ({ id: a.id, branch: BRANCHES[a.sid], tier: a.tier, x: i % 5, glyph: a.glyph, name: a.name, desc: a.desc, req: [], max: 3, active: a.active, cd: a.cd || undefined, cost: a.cost || undefined, fx: a.fx, taught: SCHOOL[a.sid].name })));

/** what is still going on after the casting: stances, threads, hedges, storms */
export class Arts {
  private list: Fx[] = [];
  walls = 0;
  /** what a working does to the world besides: a debt, a year, a memory. The school keeps count */
  owe: (c: Cast, n: number) => void = () => {};
  paidYear: (c: Cast) => void = () => {};
  constructor(readonly g: Game) {}
  add(f: Fx) { this.list.push(f); }
  after(t: number, fn: () => void) { this.g.combat.later(t, fn); }
  get busy() { return this.list.length; }
  clear() { for (const f of this.list.splice(0)) f.end?.(); }
  update(dt: number) { for (let i = this.list.length - 1; i >= 0; i--) { const f = this.list[i]; f.t -= dt; const done = f.tick?.(dt) === true || f.t <= 0; if (done) { this.list.splice(i, 1); f.end?.(); } } }
  foe(c: Cast, b: Actor) { if (b === c.a || !b.alive || b.downed || b.realm !== c.a.realm) return false; return c.me ? this.g.combat.fair(b) && !(b.faction === 'titan' && !b.provoked.has(c.a.id)) : b === c.t || this.g.combat.hostile(c.a, b); }
  foes(c: Cast, x: number, z: number, r: number) { return this.g.active.filter((b) => hypot2(b.x - x, b.z - z) < r + b.radius && this.foe(c, b)).sort((p, q) => hypot2(p.x - x, p.z - z) - hypot2(q.x - x, q.z - z)); }
  /** those who would stand with the caster, nearest first, the caster not among them */
  allies(c: Cast, x: number, z: number, r: number) {
    const g = this.g, a = c.a, p = g.player;
    return g.active.filter((b) => b !== a && b.alive && hypot2(b.x - x, b.z - z) < r && b !== c.t && (c.me ? b.companion || b.own : a.companion ? b === p || b.companion : b !== p && !!b.mind && b.faction === a.faction && !g.combat.hostile(a, b) && (!!b.target || b.mind.kin.includes(a.id) || (b.mind.arts?.length ?? 0) > 0))).sort((u, v) => hypot2(u.x - x, u.z - z) - hypot2(v.x - x, v.z - z));
  }
  hit(c: Cast, b: Actor, dmg: number, o: { type?: 'phys' | 'fire' | 'storm' | 'stone' | 'fall'; poise?: number; push?: number; lift?: number; crit?: boolean; quiet?: boolean; dx?: number; dz?: number } = {}) {
    const dx = b.x - c.a.x, dz = b.z - c.a.z, d = hypot2(dx, dz) || 1;
    return this.g.combat.hurt(b, o.crit ? dmg * 1.35 : dmg, c.a, { dx: dx / d, dz: dz / d, ...o });
  }
  stagger(b: Actor, t: number) { b.stun = Math.max(b.stun, t); b.play('stagger', t); b.hitDone = true; }
  cast(art: Art, c: Cast) {
    const g = this.g;
    c.a.play(art.anim, art.anim === 'attack' ? 0.45 : 0.6, art.anim === 'attack' ? 2 : 0); g.fx.ring(c.a.x, c.a.y + 0.1, c.a.z, 0.3, 1.5, 0.4, SCHOOL[art.sid].color, 0.18);
    if (art.go) art.go(c, this);
  }
}
