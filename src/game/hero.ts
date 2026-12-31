import { clamp } from '../core/math';
import { ARTS, Item, SKILL, SKILLS, Stats, WEAPONS, xpFor } from './data';
import type { Look } from '../render/bodies';
import type { Steed } from '../sim/actor';

export interface Quest { id: string; giver: string; giverId: number; from: string; text: string; kind: 'slay' | 'fetch' | 'deliver' | 'free' | 'scout' | 'hunt' | 'bring' | 'word' | 'blood' | 'escort' | 'part'; /** kind 'part': which part owns it, what to do now, and where that is */ part?: string; goal?: string; at?: { x: number; z: number } | null; who?: number; item?: string; target: string; need: number; have: number; done: boolean; turned: boolean; reward: { gold: number; xp: number; tier: number } }
export const HERO_LOOK = (): Look => ({ body: 'human', scale: 1, skin: 0xd0b090, cloth: 0x34313a, cloth2: 0x26242b, hair: 0x1c1816, hood: true, cape: 0x221f27, weapon: 'sword', mask: true, glow: 0xff6a2a, stout: 0.95, weaponColor: 0xc4c8d2 });

/** Everything that makes the player more than one more body in the world. */
export class Hero {
  level = 1; xp = 0; points = 2; ranks: Record<string, number> = {}; bar: (string | null)[] = [null, null, null, null]; cds: Record<string, number> = {};
  stam = 100; mana = 70; gold = 25; bag: Item[] = []; eq: { weapon: Item | null; armor: Item | null; charm: Item | null } = { weapon: null, armor: null, charm: null };
  shrines: string[] = []; shrine: { realm: string; x: number; z: number; name: string } | null = null; found: string[] = []; opened: string[] = []; cleared: Record<string, number> = {}; lore: { title: string; text: string; loc: string }[] = []; quests: Quest[] = []; phoenix = true; kills = 0; deaths = 0; freed = 0; day0 = 1; seenTips: string[] = []; stash: Item[] | null = null;
  steeds: Steed[] = []; steed = 0; riding = false; tamed = 0; sold: string[] = []; claims: { text: string; gold: number; loc: string }[] = [];
  s!: Stats;
  constructor() { this.eq.weapon = { id: 'w0', name: 'Roadworn Sword', kind: 'weapon', weapon: 'sword', tier: 1, power: 1, value: 8, desc: 'It was here when you woke up.', color: 0xa7adb8, fx: {} }; this.bag.push({ id: 'salve', tier: 1, n: 2, name: 'Red Salve', kind: 'use', value: 24, heal: 70, desc: 'Paprika, tallow, and something the alchemist will not name.' }); this.calc(); }
  rank(id: string) { return this.ranks[id] ?? 0; }
  calc(): Stats {
    const s: Stats = { hp: 110 + (this.level - 1) * 9, stam: 100 + this.level, mana: 70 + (this.level - 1) * 4, dmg: 1 + (this.level - 1) * 0.055, magic: 1 + (this.level - 1) * 0.06, armor: 0, crit: 0.05, speed: 1, leech: 0, fire: 0, storm: 0, stone: 0, regen: 0, luck: 0 };
    const add = (f: Partial<Stats> | undefined, k = 1) => { if (f) for (const [q, v] of Object.entries(f)) (s as any)[q] += (v as number) * k; };
    for (const k of SKILLS) add(k.fx, this.rank(k.id)); for (const k of ARTS) add(k.fx, this.rank(k.id)); for (const e of Object.values(this.eq)) add(e?.fx); this.s = s; this.stam = Math.min(this.stam, s.stam); this.mana = Math.min(this.mana, s.mana); return s;
  }
  get weapon() { return WEAPONS[this.eq.weapon?.weapon ?? 'none']; }
  gain(x: number): boolean { this.xp += Math.round(x); let up = false; while (this.xp >= xpFor(this.level)) { this.xp -= xpFor(this.level); this.level++; this.points++; up = true; } if (up) { this.calc(); this.stam = this.s.stam; this.mana = this.s.mana; } return up; }
  can(id: string) { const k = SKILL[id]; if (k.taught && !this.rank(id)) return false; return this.points > 0 && this.rank(id) < k.max && (k.req.length === 0 || k.req.some((r) => this.rank(r) > 0)) && this.level >= k.tier * 2; }
  learn(id: string): boolean { if (!this.can(id)) return false; this.points--; this.ranks[id] = this.rank(id) + 1; if (SKILL[id].active && !this.bar.includes(id)) { const i = this.bar.indexOf(null); if (i >= 0) this.bar[i] = id; } this.calc(); return true; }
  /** a school gives you the first rank of an art: no ember, no level, just years of somebody else's life */
  teach(id: string): boolean { if (!SKILL[id] || this.rank(id)) return false; this.ranks[id] = 1; if (SKILL[id].active && !this.bar.includes(id)) { const i = this.bar.indexOf(null); if (i >= 0) this.bar[i] = id; } this.calc(); return true; }
  refund() { let n = 0; const kept: Record<string, number> = {}; for (const [k, v] of Object.entries(this.ranks)) if (SKILLS.some((s) => s.id === k)) n += v; else { kept[k] = 1; n += v - 1; } /* what a school taught cannot be taken back at a shrine */ this.ranks = kept; this.points += n; this.bar = this.bar.map((b) => (b && kept[b] ? b : null)); this.calc(); }
  add(it: Item) { if (it.kind === 'use' || it.kind === 'good') { const e = this.bag.find((b) => b.id === it.id); if (e) { e.n = (e.n ?? 1) + (it.n ?? 1); return; } } this.bag.push({ ...it, n: it.n ?? 1 }); }
  take(id: string, n = 1): boolean { const e = this.bag.find((b) => b.id === id); if (!e || (e.n ?? 1) < n) return false; e.n = (e.n ?? 1) - n; if (e.n <= 0) this.bag = this.bag.filter((b) => b !== e); return true; }
  equip(it: Item) { if (it.kind !== 'weapon' && it.kind !== 'armor' && it.kind !== 'charm') return; const old = this.eq[it.kind]; this.bag = this.bag.filter((b) => b !== it); this.eq[it.kind] = it; if (old) this.bag.push(old); this.calc(); }
  prices(rel: number) { return clamp(1.25 - this.rank('voice') * 0.07 - rel * 0.0025, 0.75, 1.7); }
}
