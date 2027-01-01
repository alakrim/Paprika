import { clamp, hash2, Rng } from '../core/math';
import type { Role, Special } from './roles';
import type { Anim, Look, Posed, Ragdoll, WeaponKind } from '../render/bodies';
import { FACTIONS, RACES, Species, SPECIES, Item, WEAPONS } from '../game/data';
import type { Spot } from '../world/realm';
import type { Psyche } from './psyche';

export type TaskKind = 'idle' | 'sleep' | 'work' | 'eat' | 'market' | 'pray' | 'sit' | 'wander' | 'guard' | 'douse' | 'follow' | 'party' | 'flee' | 'talk' | 'captive' | 'build' | 'hold' | 'cheer' | 'grieve' | 'train' | 'perform' | 'errand' | 'play' | 'graze' | 'camp';
export interface Task { kind: TaskKind; x: number; z: number; spot?: Spot; t: number; dur: number; stage: number; ax?: number; az?: number; who?: number; say?: string }
export interface Mind {
  home: string; // settlement id
  bed: { x: number; z: number } | null;
  job: string; workSpot: Spot | null;
  ambition: number; brave: number; greed: number; kind: number; piety: number; temper: number; wander: number;
  hunger: number; rest: number; fun: number;
  gold: number; dream: 'wealth' | 'family' | 'rule' | 'wander' | 'revenge' | 'freedom' | 'faith' | 'found' | 'peace' | 'glory' | 'master' | 'learn' | 'atone' | 'teach';
  kin: number[]; foes: number[]; opinion: number; // opinion of the player -100..100
  memory: Memory[];
  thrall: string | null; // owning faction, when enslaved
  title?: string; lines?: string[]; shop?: string; quest?: string; named?: boolean; stock?: Item[]; stockDay?: number; lineI: number; age: number;
  // -- who they are to other people
  born: number; house: string; parents: number[]; kids: number[]; spouse: number; bonds: Record<string, number>; due?: number; babe?: boolean;
  // -- what they carry around inside; needs run 0 (starving for it) to 1
  love: number; safe: number; worth: number; faith: number; joy: number; ill: number; fears: Fear[];
  // -- what they are doing about it
  plan: Plan | null; at: string | null; with: number; rested: number; seen: string[]; gear: number; has: Record<string, number>; debts: Record<string, number>; duel: number; sore: number; lastT: number; did: Record<string, number>;
  // -- what the world makes of them, and what they make of you
  fame: number; epithet?: string; feats: { day: number; text: string }[]; awe: number; dread: number; heard: number[]; relic?: number; steed?: Steed | null; greet?: number;
  // -- the inside (see psyche.ts), and the techniques somebody taught them (see src/schools)
  psy?: Psyche; arts?: string[];
  /** what they feel right now, about whom and why (heart.ts); how close they are to breaking; what they do instead of breaking */
  emo?: Feel[]; stress?: number; habit?: Habit; /** memories that stayed, and the days they became somebody slightly else */ old?: Memory[]; arc?: { day: number; text: string }[];
  /** what they believe about other people, right or wrong (talk.ts): [fact, how sure 0-100, who told them (0 = own eyes), day] */
  know?: [number, number, number, number][]; /** what somebody is to them, beyond liking and disliking */ ties?: Record<string, Tie>;
  /** 0-100: how much they are looked up to, and how much they are looked out for (power.ts) */ pre?: number; dom?: number; /** practised hands, in the order of SKILLS_OF (craft.ts) */ skill?: number[];
}
export type Emotion = 'joy' | 'grief' | 'anger' | 'dread' | 'guilt' | 'shame' | 'pride' | 'envy' | 'thanks' | 'hope' | 'love' | 'scorn' | 'awe' | 'relief';
export interface Feel { k: Emotion; v: number; w?: number; why?: string }
/** v: how deep it went, 0-100. n: how often it has come back. core: it has already changed them */
export interface Memory { day: number; text: string; e?: Emotion; v?: number; w?: number; n?: number; core?: 1 }
export type Habit = 'drink' | 'pray' | 'work' | 'walk' | 'lash' | 'make' | 'hoard' | 'talk';
export type Tie = 'friend' | 'rival' | 'lover' | 'master' | 'pupil' | 'squeezed' | 'squeezer' | 'hero' | 'saviour' | 'betrayer';
export type FearKind = 'dark' | 'road' | 'beasts' | 'chains' | 'fire' | 'dead' | 'alone' | 'hunger' | 'giant' | 'storm' | 'blood' | 'poverty' | 'you';
export interface Fear { k: FearKind; v: number; why?: string }
export type Verb = 'go' | 'home' | 'stay' | 'earn' | 'borrow' | 'steal' | 'buy' | 'sell' | 'ask' | 'meet' | 'gift' | 'bless' | 'propose' | 'wed' | 'train' | 'rally' | 'hire' | 'nerve' | 'fight' | 'slay' | 'ransom' | 'break' | 'pray' | 'mourn' | 'craft' | 'tend' | 'plot' | 'seize' | 'found' | 'settle' | 'pack' | 'file' | 'run' | 'thank' | 'repay' | 'perform' | 'tame' | 'beg' | 'join' | 'words' | 'whisper' | 'squeeze' | 'amend' | 'own' | 'drink' | 'study' | 'teach' | 'invent' | 'write' | 'stand' | 'tryst' | 'poison' | 'accuse' | 'sit';
/** one thing to do: what, where, with whom, how much, how long it takes and how long it has taken */
export interface Step { v: Verb; s: string; p?: string; w?: number; n?: number; g?: string; h: number; t: number }
export type WantKind = 'court' | 'kin' | 'trade' | 'steed' | 'craft' | 'revenge' | 'rescue' | 'flee' | 'move' | 'pilgrim' | 'rule' | 'found' | 'glory' | 'wander' | 'tend' | 'outlaw' | 'freedom' | 'thank' | 'mourn' | 'quarrel' | 'repay' | 'home' | 'sing' | 'train' | 'follow' | 'slander' | 'squeeze' | 'amends' | 'confess' | 'drink' | 'learn' | 'teach' | 'invent' | 'write' | 'challenge' | 'affair' | 'murder' | 'accuse' | 'visit' | 'solitude';
export interface Plan { k: WantKind; why: string; s: Step[]; i: number; day: number; bad: number; w?: number; p?: string; b?: number; /** the fact this plan is about, once there is one */ f?: number }
/** a beast somebody sits on. While it is ridden it is part of its rider; on its own feet it is an Actor holding this. */
export interface Steed { kind: string; name: string; skin: number; scale: number; hp: number; maxHp: number; speed: number; wind: number; maxWind: number; heart: number; trust: number; owner: number; rent?: { from: string; until: number; price: number } }
/** the parts of a mind that somebody from an older save, or a person made in a hurry, would be missing */
export const freshMind = () => ({ born: 0, house: '', parents: [] as number[], kids: [] as number[], spouse: 0, bonds: {} as Record<string, number>, love: 0.55, safe: 0.7, worth: 0.55, faith: 0.6, joy: 6, ill: 0, fears: [] as Fear[], plan: null as Plan | null, at: null as string | null, with: 0, rested: 0, seen: [] as string[], gear: 0, has: {} as Record<string, number>, debts: {} as Record<string, number>, duel: 0, sore: 0, lastT: 0, did: {} as Record<string, number>, fame: 0, feats: [] as { day: number; text: string }[], awe: 0, dread: 0, heard: [] as number[] });
let NEXT = 1;
export const setNextId = (n: number) => { NEXT = Math.max(NEXT, n); };

export class Actor implements Posed {
  id = NEXT++;
  name = ''; /** which entry of the bestiary a creature was made from; '' for people */ kind = ''; race = 'human'; faction = 'free'; realm = 'over'; sp: Species; level = 1;
  x = 0; y = 0; z = 0; yaw = 0; vx = 0; vy = 0; vz = 0; kx = 0; kz = 0; air = 0; speed = 0; phase = 0;
  look!: Look; anim: Anim = 'idle'; at = 0; animDur = 1; swing = 0; seed = 0; hand = new Float32Array([0.36, 0.9, 0.1, -0.36, 0.9, 0.1, 0, 0, 1]); tip = new Float32Array(3); base = new Float32Array(3); flash = 0;
  trail?: number[][]; path?: number[][];
  hp = 50; maxHp = 50; poise = 10; dmg = 8; armor = 0; moveSpeed = 4; radius = 0.4; height = 1.8; mana = 0;
  alive = true; downed = 0; deadT = 0; ragdoll: Ragdoll | null = null;
  target: Actor | null = null; cd = 0; hitDone = true; combo = 0; strafe = 1; provoked = new Set<number>(); alert = 0; lastHit: Actor | null = null;
  burn = 0; stun = 0; hush = 0; wet = 0; rally = 0; slow = 0; decoy = 0;
  mind: Mind | null = null; task: Task | null = null; think = 0; route: [number, number][] | null = null; ri = 0; stuck = 0; px = 0; pz = 0; pathCd = 0;
  party: number = 0; companion = false; active = false; lair: string | null = null; boss: Spot | null = null; hx = 0; hz = 0; pushT = 0; bark = ''; barkT = 0; tool: WeaponKind | null = null; holdWeapon: WeaponKind = 'none'; weaponId = 'sword'; carry = false; mount: Steed | null = null; beast = 0; grown = 1;
  /** seat: how high the saddle is, when in one. own: answers to the player. calm: seconds of not minding you. trust: how far a wild thing has come round. stall: for sale, and where */
  seat = 0; own = false; calm = 0; trust = 0; stall: string | null = null;
  /** how this one fights: its role, the large move it is in the middle of, and how long its shield stays down */
  role: Role | null = null; roleCd = 0; special: Special = ''; act = 0; aim: [number, number, number] | null = null; sighted = false; guard = 0; stage = 0;
  /** part of a staged scene: fights the traveller and nobody else, and nobody else fights it */
  scene = false;
  constructor(sp: Species) { this.sp = sp; this.seed = this.id * 1.37; }
  get person() { return this.mind !== null; }
  play(a: Anim, dur: number, swing = 0) { this.anim = a; this.at = 0; this.animDur = dur; this.swing = swing; }
  setIdle() { if (this.anim !== 'attack' && this.anim !== 'bow' && this.anim !== 'roar' && this.anim !== 'stagger' && !(this.anim === 'cheer' && this.at < 1 && this.animDur < 3) && !(this.anim === 'cast' && this.at < 1 && this.animDur < 2)) this.anim = 'idle'; }
  private fid = 0;
  fidget(dt: number) { this.fid -= dt; if (this.fid < 0) { this.fid = 2 + Math.random() * 5; this.fy = this.yaw + (Math.random() - 0.5) * 1.6; } this.yaw += (this.fy - this.yaw) * Math.min(1, dt * 2); }
  private fy = 0;
  say(s: string, t = 4) { this.bark = s; this.barkT = t; }
}

export function makeLook(r: Rng, race: string, o: Partial<Look> = {}): Look {
  const R = RACES[race] ?? RACES.human;
  const cl = r.pick([0x6a4a34, 0x5a5a44, 0x4a5a6a, 0x7a3a30, 0x8a6a3a, 0x4a4a52, 0x6a5a78, 0x50684a, 0x8a7a60]);
  return { body: 'human', scale: r.range(R.scale[0], R.scale[1]), skin: r.pick(R.skin), cloth: cl, cloth2: r.pick([0x3a2e24, 0x4a3a2c, 0x2e3238, 0x3e2a26, 0x55452f]), hair: r.pick(R.hair), stout: R.stout, weapon: 'none', robe: r.chance(0.3), hat: r.chance(0.18) ? 'brim' : 'none', ...R.look, beard: race === 'durn' ? r.chance(0.8) : race === 'human' && r.chance(0.2), ...o };
}
const JOB: Record<string, Partial<Look>> = {
  guard: { armor: 2, hat: 'helm', robe: false, weapon: 'spear' }, smith: { cloth: 0x3a2e28, robe: false, weapon: 'tool' }, farmer: { cloth: 0x7a6a44, hat: 'brim', weapon: 'tool' }, miner: { cloth: 0x5a4a3c, robe: false, weapon: 'tool' }, lumberjack: { cloth: 0x7a3a2a, robe: false, weapon: 'axe' }, hunter: { cloth: 0x46563a, hood: true, cloth2: 0x3a4a30, weapon: 'bow', robe: false }, priest: { cloth: 0xb8a888, robe: true, hood: true, cloth2: 0x8a6a3a }, alchemist: { cloth: 0x4a3a5a, robe: true, hat: 'cone', cloth2: 0x3a2c4a }, merchant: { cloth: 0x8a5a2a, robe: true, hat: 'brim', cloth2: 0x5a2a3a }, ruler: { cloth: 0x7a2430, robe: true, cape: 0x8a2a2a, hat: 'crown', cloth2: 0xb08a3c }, scribe: { cloth: 0x3a4a5a, robe: true }, slaver: { cloth: 0x5a2420, armor: 1, cape: 0x3a1414, weapon: 'sword', robe: false }, thrall: { cloth: 0x6a6052, cloth2: 0x4a4238, robe: false, hat: 'none', weapon: 'none', hood: false }, fisher: { cloth: 0x4a5a64, hat: 'brim', weapon: 'spear' }, warrior: { armor: 1, weapon: 'axe', robe: false }, artisan: { cloth: 0x6a5a4a, weapon: 'tool' },
};
const FAC: Record<string, Partial<Look>> = { crown: { cloth: 0x8a7434, cloth2: 0x3a3a52 }, salt: { cloth: 0x2f6478, cloth2: 0x24343e }, korr: { cloth: 0x8a4a24, cloth2: 0x3a3a3e }, chain: { cloth: 0x7a2020, cloth2: 0x2c1a18 }, leaves: { cloth: 0x3e6a44, cloth2: 0x2a4232 }, horn: { cloth: 0x7a5230, cloth2: 0x4a3424 }, fen: { cloth: 0x4e6650, cloth2: 0x33423a }, gull: { cloth: 0x3e4a6a, cloth2: 0x2a2e3e }, crows: { cloth: 0x2e2e36, cloth2: 0x1e1e24 }, cinder: { cloth: 0x8a2c14, cloth2: 0x2a2220 } };
export function dress(l: Look, job: string, faction: string): Look { const j = JOB[job] ?? {}, f = ['guard', 'warrior', 'slaver', 'ruler'].includes(job) ? FAC[faction] ?? {} : {}; Object.assign(l, j, f); if (job === 'thrall') { l.chained = true; l.pack = false; } return l; }

export function makePerson(r: Rng, race: string, faction: string, job: string, level = 1, look: Partial<Look> = {}): Actor {
  const a = new Actor(SPECIES.bandit), R = RACES[race] ?? RACES.human; a.race = race; a.faction = faction; a.level = level;
  a.look = Object.assign(dress(makeLook(r, race), job, faction), look); a.holdWeapon = a.look.weapon; const fighter = ['guard', 'warrior', 'slaver', 'hunter', 'ruler'].includes(job);
  a.maxHp = a.hp = Math.round((fighter ? 74 : 44) * R.hp * (1 + (level - 1) * 0.16)); a.dmg = (fighter ? 12 : 6) * R.dmg * (1 + (level - 1) * 0.11); a.moveSpeed = 4.4 * R.speed; a.height = 1.8 * a.look.scale; a.radius = 0.36 * (a.look.stout ?? 1); a.armor = fighter ? 6 + level * 2 : 0; a.poise = fighter ? 16 : 8;
  a.weaponId = ({ spear: 'spear', axe: 'axe', bow: 'spear', tool: 'axe', sword: 'sword', hammer: 'hammer', none: 'none' } as any)[a.look.weapon] ?? 'sword'; a.phase = r.range(0, 6); a.yaw = r.range(0, 6.28); a.strafe = r.chance(0.5) ? 1 : -1; return a;
}
export function makeCreature(kind: string, level: number, r: Rng): Actor {
  const s = SPECIES[kind] ?? SPECIES.wolf, a = new Actor(s), k = 1 + (level - 1) * 0.17; a.name = s.name; a.kind = kind; a.faction = s.faction; a.level = level; a.race = kind;
  if (s.human) { const race = kind === 'cultist' ? 'ashen' : r.weighted([['human', 6], ['durn', 1], ['gorrak', kind === 'bandit' ? 1.4 : 0.3], ['ashen', 1]] as const); a.look = dress(makeLook(r, race), kind === 'slaver' ? 'slaver' : 'warrior', kind === 'cultist' ? 'cinder' : s.faction); a.look.weapon = r.pick(['sword', 'axe', 'spear', 'hammer', 'dagger'] as const); a.look.hood = r.chance(0.5); a.look.shield = r.chance(0.25); if (kind === 'cultist') { a.look.robe = true; a.look.hood = true; a.look.glow = 0xff7a2a; a.look.weapon = r.pick(['staff', 'dagger'] as const); } a.race = race; }
  else a.look = { body: s.body, scale: s.scale * r.range(0.92, 1.1), skin: s.skin, cloth: s.cloth ?? s.skin, cloth2: s.cloth2 ?? s.skin, hair: 0x2a2420, robe: s.robe, hood: s.hood, glow: s.glow, weapon: s.weapon ?? 'none', stout: kind === 'ogre' ? 1.25 : kind === 'golem' ? 1.35 : 1 };
  a.holdWeapon = a.look.weapon; a.weaponId = WEAPONS[a.look.weapon] ? a.look.weapon : 'none'; a.maxHp = a.hp = Math.round(s.hp * k); a.dmg = s.dmg * (1 + (level - 1) * 0.12); a.moveSpeed = s.speed; a.radius = s.radius; a.height = s.height; a.poise = s.poise; a.armor = level * 1.5 + (s.poise > 80 ? 14 : 0); a.phase = r.range(0, 6); a.yaw = r.range(0, 6.28); a.strafe = r.chance(0.5) ? 1 : -1; if (kind === 'titan') a.trail = [[], [], [], []]; return a;
}
export const factionName = (f: string) => FACTIONS[f]?.name ?? f;
void clamp; void hash2;
