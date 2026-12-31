// Anything people belong to on purpose: schools, guilds, temples, watches, bands. An organisation is a name, a seat,
// a creed, a purse, and an argument about who should be in charge of it.
import { clamp } from '../core/math';
import type { Game } from '../game/game';
import type { Actor } from './actor';
import type { Value } from './psyche';
import type { Society } from './society';

export type OrgKind = 'school' | 'guild' | 'temple' | 'watch' | 'band' | 'company' | 'circle';
/** how they settle who leads: a vote, a bloodline, a fight, the one who knows most, the last head's word, or money */
export type Way = 'elect' | 'heir' | 'strongest' | 'wisest' | 'named' | 'richest';
export interface Org {
  id: string; name: string; kind: OrgKind; /** settlement or place id */ seat: string; head: number; /** member id -> rank, 0 is new */ ranks: Record<number, number>; /** names of the ranks, lowest first; the head has the last one */ titles: string[];
  way: Way; creed: Partial<Record<Value, number>>; coin: number; /** 0..100, how much the name is worth in the next town */ standing: number; founded: number; rivals: string[]; log: { day: number; text: string }[]; /** for whoever made it */ data?: any; gone?: boolean;
}
export class Orgs {
  all = new Map<string, Org>(); /** who heads something, worked out once a day */ heads = new Set<number>();
  index() { this.heads.clear(); for (const o of this.all.values()) if (!o.gone && o.head) this.heads.add(o.head); }
  constructor(private g: Game, private soc: Society) {}
  get(id: string) { return this.all.get(id); }
  list(kind?: OrgKind) { return [...this.all.values()].filter((o) => !o.gone && (!kind || o.kind === kind)); }
  of(a: Actor) { return this.list().filter((o) => a.id in o.ranks); }
  found(o: Partial<Org> & Pick<Org, 'id' | 'name' | 'kind' | 'seat'>): Org { const n: Org = { head: 0, ranks: {}, titles: ['member', 'elder', 'head'], way: 'elect', creed: {}, coin: 40, standing: 20, founded: this.soc.life.year(), rivals: [], log: [], ...o }; this.all.set(n.id, n); return n; }
  members(o: Org): Actor[] { return Object.keys(o.ranks).map((i) => this.g.byId(+i)).filter((a): a is Actor => !!a && a.alive && !!a.mind); }
  head(o: Org): Actor | null { const a = this.g.byId(o.head); return a?.alive ? a : null; }
  rank(o: Org, a: Actor) { return o.ranks[a.id] ?? -1; }
  title(o: Org, a: Actor) { return a.id === o.head ? o.titles[o.titles.length - 1] : o.titles[clamp(this.rank(o, a), 0, o.titles.length - 2)]; }
  join(o: Org, a: Actor, rank = 0) { if (!(a.id in o.ranks)) o.ranks[a.id] = rank; if (!o.head && a.mind && a.mind.job !== 'child') this.lead(o, a, false); }
  leave(o: Org, a: Actor, why = '') { if (!(a.id in o.ranks)) return; delete o.ranks[a.id]; if (why) this.note(o, `${a.name} left. ${why}`); if (o.head === a.id) { o.head = 0; this.succeed(o, a); } }
  raise(o: Org, a: Actor, d = 1) { if (a.id in o.ranks) o.ranks[a.id] = clamp(o.ranks[a.id] + d, 0, o.titles.length - 2); }
  lead(o: Org, a: Actor, tell = true) { const was = this.head(o); o.head = a.id; o.ranks[a.id] = Math.max(o.ranks[a.id] ?? 0, o.titles.length - 2); if (tell) this.note(o, was ? `${a.name} took the place of ${was.name}.` : `${a.name} became ${o.titles[o.titles.length - 1]}.`); }
  /** somebody has to sit in the chair: see power.ts for how that goes */
  succeed(o: Org, last: Actor | null = null) { this.soc.power.vacant(o, last); }
  note(o: Org, text: string) { o.log.push({ day: this.g.day, text }); if (o.log.length > 14) o.log.shift(); }
  dead(a: Actor) { for (const o of this.all.values()) if (a.id in o.ranks) { delete o.ranks[a.id]; if (o.head === a.id) { o.head = 0; this.note(o, `${a.name} died.`); this.succeed(o, a); } } }
  save() { return [...this.all.values()]; }
  load(d: Org[] | undefined) { this.all.clear(); for (const o of d ?? []) this.all.set(o.id, o); }
}
