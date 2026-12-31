// The plumbing for putting people on the road: who is free to go, strangers made for a trip and unmade after it, and news.
import { hypot2, Rng } from '../core/math';
import type { Game } from '../game/game';
import { makeName } from '../game/data';
import type { Actor } from '../sim/actor';
import type { Party, Settlement } from '../sim/society';

export interface Kept { name: string; race: string; cloth: number; home: string; opinion: number }
/** what a party of ours carries about with it */
export interface Trip {
  k: string; /** strangers made for this trip, to be taken away after it */ mine: number[]; since: number; stay?: number; hops: string[]; news: string[]; deeds: number[];
  who?: number[]; at?: string; n?: number; text?: string; letters?: Letter[]; flag?: number; met?: number; helped?: number; robbed?: number; walk?: number; fee?: number; off?: number;
}
export interface Letter { from: number; to: number; fn: string; tn: string; town: string; text: string }

/** whose death somebody has just heard of. Only their own words for it: news passed on has a colon in it */
export function mourned(text: string): string | null { return /^([^:"]{3,44}?) is dead,/.exec(text)?.[1] ?? null; }

export class Folk {
  rng = new Rng('road-folk'); cast: Record<string, Kept> = {}; /** strangers who have finished and are waiting to be out of sight */ leaving: number[] = [];
  constructor(public g: Game) {}
  get soc() { return this.g.soc; }
  now() { return this.g.day * 24 + this.g.hour; }
  towns(ok: (s: Settlement) => boolean = () => true) { return [...this.soc.settlements.values()].filter((s) => !s.ruined && s.people.length > 2 && this.soc.reachable(s.id) && ok(s)); }
  parties(esc?: boolean) { return this.soc.parties.filter((p) => p.part === 'wilds' && (esc === undefined || !!(p.data as Trip).k.startsWith('e:') === esc)); }
  has(k: string) { return this.soc.parties.some((p) => p.part === 'wilds' && (p.data as Trip).k === k); }

  free(a: Actor | undefined | null): a is Actor { const m = a?.mind; return !!a && !!m && a.alive && !a.downed && !a.party && !a.companion && !a.target && !m.thrall && !m.named && m.job !== 'child' && !m.babe && !m.with && !m.at && a.id !== this.soc.settlements.get(m.home)?.ruler && !this.g.hero.quests.some((q) => !q.turned && (q.giverId === a.id || q.who === a.id)); }
  residents(s: Settlement, ok: (a: Actor) => boolean = () => true) { return s.people.map((i) => this.g.byId(i)).filter((a): a is Actor => this.free(a) && ok(a)); }
  /** somebody from that town, taken off whatever they were doing */
  take(s: Settlement, ok?: (a: Actor) => boolean) { const L = this.residents(s, ok); if (!L.length) return null; const a = this.rng.pick(L); this.soc.life.shake(a); return a; }

  /** a stranger. With a key they are the same person every time they pass */
  stranger(s: Settlement, job: string, key?: string, lines?: string[]): Actor {
    let k = key ? this.cast[key] : undefined; const r = this.rng, race = k?.race ?? r.weighted([['human', 6], ['durn', 2], ['sylfen', 1], ['fenling', 1], ['gorrak', 1], ['ashen', 1]] as const);
    const a = this.soc.addPerson(s, r, race, job, null, null); s.people = s.people.filter((i) => i !== a.id);
    if (key) { if (!k) k = this.cast[key] = { name: a.name || makeName(r, race), race, cloth: r.pick([0x8a2f6a, 0x2f8a6a, 0xc8a050, 0x6a5a98, 0xa04a2a, 0x3a3a4a]), home: s.id, opinion: 0 }; a.name = k.name; a.look.cloth = k.cloth; a.mind!.opinion = k.opinion; }
    a.mind!.named = true; a.mind!.lines = lines; a.faction = 'free'; return a;
  }
  private keepOpinion(a: Actor) { for (const k of Object.values(this.cast)) if (k.name === a.name) k.opinion = a.mind!.opinion; }

  news(from: string): { news: string[]; deeds: number[] } {
    const L = this.soc.log, out: string[] = []; for (let i = L.length - 1; i >= 0 && i > L.length - 80 && out.length < 3; i--) { const e = L[i]; if (e.kind !== 'player' && (e.loc === from || e.big) && this.rng.chance(0.5)) out.push(e.text); }
    return { news: out, deeds: this.soc.repute.deeds.filter((d) => d.known.includes(from)).slice(-4).map((d) => d.id) };
  }
  /** what they heard elsewhere gets told over the first drink */
  tell(p: Party, s: Settlement, who: string) {
    const d = p.data as Trip; const some = this.rng.shuffle(s.people.map((i) => this.g.byId(i)).filter((a): a is Actor => !!a?.mind && a.alive && !a.party)).slice(0, 4);
    if (d.news.length) for (const a of some) this.soc.remember(a, `${who} brought word: ${this.rng.pick(d.news)}`);
    for (const id of d.deeds) { const q = this.soc.repute.deeds.find((x) => x.id === id); if (q) this.soc.repute.learn(s, q); }
  }

  go(from: Settlement, to: string, members: Actor[], name: string, k: string, o: Partial<Trip> = {}, faction = 'road'): Party | null {
    const d: Trip = { k, mine: members.filter((a) => a.mind!.named && !from.people.includes(a.id)).map((a) => a.id), since: this.now(), hops: [], ...this.news(from.id), ...o };
    const p = this.soc.form('road', from, to, members, name, { part: 'wilds', data: d, faction }); if (!p) { for (const i of d.mine) { const a = this.g.byId(i); if (a) this.g.remove(a); } return null; }
    for (const a of members) if (!a.active) { a.x = p.x; a.z = p.z; a.y = this.g.over.h(p.x, p.z); } return p;
  }
  /** on to somewhere else */
  turn(p: Party, to: string): boolean { const r = to !== p.to ? this.soc.route(p.to, to) : null; if (!r || r.length < 2) return false; const d = p.data as Trip; p.route = r; p.i = 0; p.t = 0; p.to = to; d.stay = undefined; Object.assign(d, this.news(p.to === d.at ? p.from : d.at ?? p.from)); return true; }
  near(p: { x: number; z: number }, r: number) { const q = this.g.player; return this.g.realm.id === 'over' && hypot2(p.x - q.x, p.z - q.z) < r; }
  /** the trip is over: strangers go, neighbours are where they are */
  finish(p: Party) {
    const d = p.data as Trip;
    for (const i of p.members) { const a = this.g.byId(i); if (!a?.mind) continue; this.keepOpinion(a); a.party = 0; a.task = null; a.route = null; if (d.mine.includes(i)) { if (this.near(a, 70)) { this.leaving.push(i); a.mind.home = this.soc.at(a.x, a.z, 20)?.id ?? a.mind.home; } else this.g.remove(a); } else { a.mind.at = p.to === a.mind.home ? null : p.to; if (!a.active) { const s = this.soc.life.spot(p.to); a.x = s.x + this.rng.range(-5, 5); a.z = s.z + this.rng.range(-5, 5); a.y = this.g.over.h(a.x, a.z); } } }
    this.soc.parties = this.soc.parties.filter((q) => q !== p);
  }
  sweep() { this.leaving = this.leaving.filter((i) => { const a = this.g.byId(i); if (!a) return false; if (this.near(a, 70)) return true; this.g.remove(a); return false; }); }
}
