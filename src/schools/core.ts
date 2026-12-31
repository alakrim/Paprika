// What the schools are when nobody is looking: who is in them, what they are learning, who is leaving, and whether there
// will still be a school next year. Everything here runs headless; nothing here touches the renderer.
import { clamp, hypot2, Rng } from '../core/math';
import { shortName } from '../game/data';
import type { Game } from '../game/game';
import type { Actor } from '../sim/actor';
import type { Org } from '../sim/orgs';
import { agrees, facet, talent } from '../sim/psyche';
import type { Settlement } from '../sim/society';
import { ATLAS_BY_ID } from '../world/atlas';
import { LOCATIONS } from '../world/worldgen';
import { ART, artsOf, type Arts } from './arts';
import { SCHOOL, SCHOOLS, type Sid } from './defs';

export const CAP = 90, PER = 12;
export const SEATS = SCHOOLS.filter((d) => !d.hall).map((d) => d.seat);
export interface QuestState { /** step */ i: number; /** role -> actor id */ r: Record<string, number>; f: Record<string, any>; day: number; /** how it came out */ done?: string }
export interface Mine { /** -1 not a member */ rank: number; pts: number; /** day you were put out, 0 never */ out?: number; taught?: number; warned?: number; test?: { n: number; who?: number; k?: string } }
export interface SS { hall?: [number, number]; debt?: number; lender?: string; gone?: number; seen?: number; q?: QuestState; me?: Mine }
export interface Duty { sid: Sid; k: 'walk' | 'fire' | 'back' | 'word'; who: number; to: string; x: number; z: number; day: number; step: number }
export interface State { v: 1; s: Partial<Record<Sid, SS>>; duty?: Duty | null; years?: number; spent?: number }
export interface OrgData { sid: Sid; /** how much of it each member has in them */ p: Record<number, number>; told: number[] }

export const orgId = (sid: Sid) => 'sch_' + sid;

export class Core {
  st: State = { v: 1, s: {} };
  constructor(readonly g: Game, readonly arts: Arts) {}
  get soc() { return this.g.soc; }
  ss(sid: Sid): SS { return (this.st.s[sid] ??= {}); }
  me(sid: Sid): Mine { return (this.ss(sid).me ??= { rank: -1, pts: 0 }); }
  org(sid: Sid): Org | null { const o = this.soc.orgs.get(orgId(sid)); return o && !o.gone ? o : null; }
  data(o: Org): OrgData { return (o.data ??= { sid: o.id.slice(4), p: {}, told: [] }) as OrgData; }
  members(sid: Sid) { const o = this.org(sid); return o ? this.soc.orgs.members(o) : []; }
  head(sid: Sid) { const o = this.org(sid); return o ? this.soc.orgs.head(o) : null; }
  /** the schools somebody belongs to */
  of(a: Actor): Sid[] { return SCHOOLS.filter((d) => { const o = this.org(d.id); return !!o && a.id in o.ranks; }).map((d) => d.id); }
  mine(): Sid[] { return SCHOOLS.filter((d) => (this.st.s[d.id]?.me?.rank ?? -1) >= 0).map((d) => d.id); }
  town(loc: string): Settlement | undefined { return this.soc.settlements.get(loc); }
  where(sid: Sid): { x: number; z: number; loc: string } {
    const d = SCHOOL[sid], h = this.st.s[sid]?.hall, a = ATLAS_BY_ID[d.seat];
    return { x: h?.[0] ?? a.x, z: h?.[1] ?? a.z, loc: d.seat };
  }
  placeName(sid: Sid) { return this.soc.nm(SCHOOL[sid].seat); }
  note(sid: Sid, text: string) { const o = this.org(sid); if (o) this.soc.orgs.note(o, text); }
  /** write it in the Chronicle, and let people hear of it */
  tell(sid: Sid, text: string, o: { k?: string; big?: boolean; who?: Actor | null; to?: Actor | null; good?: number; kind?: 'life' | 'wonder' | 'found' | 'player' | 'war' } = {}) {
    const w = this.where(sid);
    this.soc.record(o.kind ?? 'life', text, { loc: w.loc, big: o.big, x: w.x, z: w.z });
    this.soc.heed({ k: o.k ?? 'school', who: o.who ?? null, to: o.to ?? null, loc: w.loc, x: w.x, z: w.z, good: o.good ?? 0, big: o.big ? 0.8 : 0.35, text });
    this.note(sid, text);
  }

  // ------------------------------------------------------------------ who would suit
  fit(a: Actor, sid: Sid) {
    const d = SCHOOL[sid], m = a.mind!; const gift = Math.max(...d.gift.map((k) => talent(a, k)));
    return gift * 1.3 + agrees(a, d.creed) * 1.1 + (d.jobs.includes(m.job) ? 0.3 : 0) + facet(a, 'diligent') * 0.3;
  }
  free(a: Actor) { const m = a.mind; return !!m && a.alive && !m.thrall && !m.babe && m.job !== 'child' && m.job !== 'ruler' && m.job !== 'slaver' && !a.companion && !this.soc.orgs.of(a).some((o) => o.kind === 'school'); }
  /** residents of a town who would take it up, best first */
  candidates(sid: Sid, loc: string, min = 0.55) {
    const s = this.town(loc); if (!s) return [];
    return s.people.map((i) => this.g.byId(i)).filter((a): a is Actor => !!a && this.free(a) && a.mind!.age >= 15 && a.mind!.age < 55 && s.ruler !== a.id && this.fit(a, sid) > min).sort((x, y) => this.fit(y, sid) - this.fit(x, sid));
  }
  /** towns near enough to walk to and study from, the school's own first */
  catchment(sid: Sid) {
    const w = this.where(sid), seat = SCHOOL[sid].seat;
    return [...this.soc.settlements.values()].filter((s) => !s.ruined && !s.slavery && s.faction !== 'crows' && (s.id === seat || !SEATS.includes(s.id))).sort((a, b) => (a.id === seat ? -1 : b.id === seat ? 1 : hypot2(a.x - w.x, a.z - w.z) - hypot2(b.x - w.x, b.z - w.z))).slice(0, 4);
  }

  // ------------------------------------------------------------------ learning
  /** somebody now knows an art. A passive one settles into the body once, and stays */
  learn(a: Actor, id: string) {
    const m = a.mind!, k = ART[id]; if (!k || m.arts?.includes(id)) return false;
    (m.arts ??= []).push(id);
    if (!k.active) { a.maxHp = Math.round(a.maxHp + (k.fx?.hp ?? 6)); a.hp = a.maxHp; a.armor += k.fx?.armor ?? 1; a.dmg *= 1.03; }
    return true;
  }
  /** what a teacher could show a pupil of this rank that the pupil has not got */
  lesson(teacher: Actor, sid: Sid, rank: number, has: (id: string) => boolean) { return artsOf(sid).filter((k) => k.tier <= rank + 1 && !has(k.id) && (teacher.mind?.arts?.includes(k.id) ?? false)).sort((a, b) => a.tier - b.tier)[0] ?? null; }
  /** what the school as a whole can still teach: an art nobody living knows is lost */
  knows(sid: Sid, id: string) { return this.members(sid).some((a) => a.mind!.arts?.includes(id)); }
  join(sid: Sid, a: Actor, rank = 0) {
    const o = this.org(sid); if (!o) return;
    this.soc.orgs.join(o, a, rank); const d = this.data(o); d.p[a.id] ??= [4, 34, 95][rank] + (a.id % 9);
    const own = artsOf(sid).filter((k) => k.tier <= rank + 1); for (let i = 0; i < rank + 1; i++) { const k = own[(a.id * 7 + i * 3) % own.length]; if (k) this.learn(a, k.id); }
    this.soc.remember(a, `I was taken in by ${o.name}.`);
  }
  private crownHead(o: Org, a: Actor) {
    const sid = this.data(o).sid; this.join(sid, a, 2); this.soc.orgs.lead(o, a, false);
    for (const k of artsOf(sid)) this.learn(a, k.id); this.data(o).p[a.id] = 130; this.soc.life.raise(a, Math.max(0, 6 - a.level)); a.mind!.title = undefined;
  }

  // ------------------------------------------------------------------ founding
  /** make the schools, out of whoever is actually living there */
  found(sid: Sid, tell = false): Org | null {
    const d = SCHOOL[sid], r = new Rng(`school-${sid}-${this.soc.seed}-${this.g.day}`);
    let o = this.soc.orgs.get(orgId(sid));
    if (o && !o.gone && this.soc.orgs.members(o).length) return o;
    const towns = this.catchment(sid); if (!towns.length) return null;
    const home = this.town(d.seat);
    const master = home?.people.map((i) => this.g.byId(i)).find((a) => !!a && a.alive && a.mind!.named && !['porter'].includes(a.mind!.job) && !d.hall) ?? null;
    const head = master ?? this.candidates(sid, d.seat, -9)[0] ?? towns.flatMap((t) => this.candidates(sid, t.id, -9))[0] ?? null;
    if (!head) return null;
    const again = !!o;
    if (o) { o.gone = false; o.ranks = {}; o.head = 0; o.coin = 30; o.standing = 12; } else o = this.soc.orgs.found({ id: orgId(sid), name: d.name, kind: 'school', seat: d.seat, titles: [...d.titles], way: d.way, creed: d.creed, rivals: d.rivals.map(orgId), coin: 50 + r.int(0, 40), standing: 22 + r.int(0, 14), founded: this.soc.life.year() - (tell ? 0 : r.int(20, 260)) });
    this.data(o).sid = sid;
    this.crownHead(o, head);
    const pool = [...(home ? this.candidates(sid, d.seat, d.hall ? 0.7 : -9) : []), ...r.shuffle(towns.flatMap((t) => this.candidates(sid, t.id, 0.75).slice(0, 4)))].filter((a) => a !== head);
    const n = tell ? 2 : d.hall ? 6 : 8;
    for (const a of pool) { const have = this.soc.orgs.members(o).length; if (have > n) break; if (this.free(a)) this.join(sid, a, have < 3 ? 1 : 0); }
    if (d.id === 'rain') { this.ss('rain').debt ??= 6; this.ss('rain').lender ??= ['brackenford', 'merrowby', 'tollens-rest'].find((t) => this.town(t)) ?? towns[towns.length - 1].id; }
    if (tell) { this.tell(sid, again ? `${head.name} opened ${o.name} again.` : `${head.name} founded ${o.name}.`, { big: true, kind: 'found', who: head, good: 0.3 }); this.ss(sid).gone = 0; this.ss(sid).q = undefined; }
    return o;
  }
  /** a seat that is missing from an old save gets its people */
  seats() {
    for (const d of SCHOOLS) {
      if (d.hall || this.town(d.seat)) continue;
      const a = ATLAS_BY_ID[d.seat], def = LOCATIONS[d.seat]?.settlement; if (!a || !def) continue;
      const r = new Rng(`pop-${d.seat}-${this.soc.seed}`);
      const s: Settlement = { id: a.id, name: a.name, faction: def.faction, x: a.x, z: a.z, r: a.r, people: [], target: def.pop, store: { food: 80, wood: 40, ore: 10, cloth: 10, herbs: 8, arms: 6, gems: 2 }, gold: 200, unrest: 8, yields: def.yields ?? { food: 1 }, slavery: false, ruler: 0, founded: -40000, ruined: false, lastRaid: -9, def, prosperity: 50 };
      this.soc.settlements.set(a.id, s);
      const beds = this.soc.spots(a.id, 'home').flatMap((h) => Array.from({ length: h.data.beds ?? 1 }, () => ({ x: h.x, z: h.z }))), works = this.soc.spots(a.id, 'work'), named = this.soc.spots(a.id, 'npc');
      for (let i = 0; i < def.pop; i++) {
        const n = named[i]?.data as any, ws = works[i % Math.max(1, works.length)] ?? null, job = n?.role ?? (i === def.pop - 1 ? 'guard' : ws?.data.job ?? 'farmer'), race = n?.race ?? r.weighted(Object.entries(def.races ?? { human: 1 }) as [string, number][]);
        const p = this.soc.addPerson(s, r, race, job, ws, beds[i % Math.max(1, beds.length)] ?? null);
        if (n) { p.name = n.name; Object.assign(p.mind!, { named: true, lines: n.lines, quest: n.quest }); if (n.color) p.look.cloth = n.color; if (n.level) this.soc.life.raise(p, Math.max(0, n.level - p.level)); }
      }
    }
  }

  // ------------------------------------------------------------------ a day in the life
  day() {
    const g = this.g, L = this.soc.life; let total = 0; for (const d of SCHOOLS) total += this.members(d.id).length;
    for (const d of SCHOOLS) {
      const sid = d.id, ss = this.ss(sid), o = this.soc.orgs.get(orgId(sid));
      const r = new Rng(`sch-${sid}-${g.day}-${this.soc.seed}`);
      if (!o || o.gone) { if (g.day - (ss.gone ?? 0) > 18 && r.chance(0.06)) this.found(sid, true); continue; }
      const members = this.soc.orgs.members(o);
      if (!members.length) { this.die(sid, o); continue; }
      const data = this.data(o); let head = this.soc.orgs.head(o);
      if (!head) { this.soc.orgs.succeed(o); head = this.soc.orgs.head(o); if (head) this.tell(sid, `${head.name} is ${o.titles[o.titles.length - 1]} of ${o.name} now.`, { who: head }); }
      for (const id of Object.keys(data.p)) if (!(id in o.ranks)) delete data.p[+id];
      for (const a of members) {
        const m = a.mind!, gift = Math.max(...d.gift.map((k) => talent(a, k)));
        data.p[a.id] = (data.p[a.id] ?? 0) + (0.15 + gift * gift * 2.2) * (0.3 + facet(a, 'diligent')) * (head ? 1 : 0.5) * (a === head ? 0.25 : 1) * (m.age < 15 ? 0.5 : 1);
        const rank = o.ranks[a.id] ?? 0, xp = data.p[a.id];
        if (a !== head && rank < o.titles.length - 2 && xp > [30, 90][rank]) { this.soc.orgs.raise(o, a, 1); this.soc.orgs.note(o, `${a.name} is ${o.titles[rank + 1]} now.`); this.soc.remember(a, `They call me ${o.titles[rank + 1]} at ${o.name}.`); L.raise(a, 1); }
        // lessons come from somebody who has the art and will give it
        if (r.chance(0.05 + gift * 0.06)) { const who = r.pick(members); if (who !== a && L.bond(who, a.id) > -25) { const k = this.lesson(who, sid, o.ranks[a.id] ?? 0, (id) => !!m.arts?.includes(id)); if (k) { this.learn(a, k.id); L.bind(a, who, 4); } } }
      }
      head = this.soc.orgs.head(o);
      // a pupil who is better than the chair
      if (head) for (const a of members) {
        if (a === head || data.told.includes(a.id) || (o.ranks[a.id] ?? 0) < 2 || (data.p[a.id] ?? 0) < (data.p[head.id] ?? 0) + 30 || !r.chance(0.1)) continue;
        data.told.push(a.id); if (data.told.length > 6) data.told.shift();
        this.tell(sid, `${a.name} can now do what ${head.name} cannot. ${o.name} has noticed.`, { k: 'surpassed', who: a, to: head, big: true, good: 0.2 });
        L.feat(a, `Outgrew a master at ${o.name}.`, 6);
        if (d.way === 'strongest' || (d.way === 'wisest' && head.mind!.age > 55)) { this.soc.orgs.lead(o, a, true); this.tell(sid, d.way === 'strongest' ? `${a.name} put ${head.name} down in front of everyone. ${o.name} has a new ${o.titles[o.titles.length - 1]}.` : `${head.name} got up and gave ${a.name} the chair.`, { who: a, to: head, big: true }); L.bind(head, a, d.way === 'strongest' ? -20 : 10); }
        else L.bind(head, a, facet(head, 'modest') > 0.5 ? 8 : -18);
        break;
      }
      // people leave
      for (const a of members) {
        if (a === this.soc.orgs.head(o)) continue; const m = a.mind!, ag = agrees(a, d.creed);
        if (m.thrall || r.chance(ag < -0.25 ? 0.015 : ag < 0 ? 0.004 : 0.0008)) { this.soc.orgs.leave(o, a, m.thrall ? 'Taken.' : ag < 0 ? 'It was not what they thought.' : 'Life got in the way.'); this.soc.remember(a, `I left ${o.name}.`); total--; }
      }
      // two of them fall out
      if (members.length > 2 && r.chance(0.04)) { const a = r.pick(members), b = r.pick(members); if (a !== b) { const bad = facet(a, 'gentle') + facet(b, 'gentle') < 0.9; L.bind(a, b, bad ? -12 : 7); if (bad) this.soc.orgs.note(o, `${shortName(a.name)} and ${shortName(b.name)} are not speaking.`); } }
      // and people come, because they want to
      if (members.length < PER && total < CAP && r.chance(0.09 + o.standing * 0.001)) {
        const towns = this.catchment(sid); const a = this.candidates(sid, r.pick(towns).id, 1.05 - (PER - members.length) * 0.035)[0];
        if (a && (a.mind!.gold >= 6 || Math.max(...d.gift.map((k) => talent(a, k))) > 0.72)) { const fee = Math.min(6, a.mind!.gold); a.mind!.gold -= fee; o.coin += fee; this.join(sid, a, 0); total++; this.soc.orgs.note(o, `${a.name} of ${this.soc.nm(a.mind!.home)} was taken in.`); }
      }
      // children follow
      if (members.length < PER && total < CAP && r.chance(0.04)) {
        const kid = members.flatMap((a) => a.mind!.kids).map((i) => g.byId(i)).find((k) => !!k && k.alive && !!k.mind && !k.mind.babe && !k.mind.thrall && k.mind.age >= 12 && !this.of(k).length && !k.companion);
        if (kid) { this.join(sid, kid, 0); total++; this.soc.orgs.note(o, `${kid.name} was sent to learn.`); }
      }
      // somebody goes up to the seat to study for a while
      if (!d.hall && r.chance(0.12)) { const a = r.pick(members), m = a.mind!; if (m.home !== d.seat && !m.plan && !m.with && !a.party && !a.companion && !a.active && m.age >= 15 && this.town(d.seat)) m.plan = { k: 'wander', why: `to study at ${o.name}`, s: [{ v: 'go', s: d.seat, h: 0, t: 0 }, { v: 'stay', s: d.seat, h: 30, t: 0 }, { v: 'go', s: m.home, h: 0, t: 0 }], i: 0, day: g.day, bad: 0 }; }
      // money and name
      o.coin = clamp(o.coin + members.length * 0.35 + (sid === 'tar' ? members.length * 0.4 : 0) - 3 - (o.coin > 200 ? 4 : 0), 0, 999);
      const worth = 8 + members.reduce((s, a) => s + (o.ranks[a.id] ?? 0) * 4 + a.mind!.fame * 0.15, 0) + (o.coin > 60 ? 6 : 0);
      o.standing = clamp(o.standing + (worth - o.standing) * 0.02, 0, 100);
      if (o.coin <= 0 && r.chance(0.2)) { const a = r.pick(members); if (a !== this.soc.orgs.head(o)) { this.soc.orgs.leave(o, a, 'There was nothing to eat.'); total--; } }
      // weather comes due
      if (sid === 'rain') { const s = this.town(ss.lender ?? ''); ss.debt = clamp((ss.debt ?? 0) + (r.chance(0.18) ? 1 : 0) - (r.chance(o.coin > 60 ? 0.2 : 0.1) ? 1 : 0), 0, 30); if (s && ss.debt > 4) { s.store.food = Math.max(0, s.store.food - ss.debt * 0.25); if (ss.debt > 14 && r.chance(0.06)) { s.unrest += 3; this.tell(sid, `No rain at ${s.name} for a week. People are looking up the hill.`, { good: -0.4 }); } } }
      // heads of rival schools meet
      if (r.chance(0.008)) this.duel(sid, o, r);
    }
  }
  die(sid: Sid, o: Org) {
    const ss = this.ss(sid); o.gone = true; ss.gone = this.g.day; ss.q = undefined; o.head = 0;
    // membership of a shut school is a story, not a rank
    if (ss.me) { ss.me.rank = -1; ss.me.pts = 0; ss.me.test = undefined; }
    this.soc.record('life', `There is nobody left to teach at ${o.name}. The door is shut.`, { loc: SCHOOL[sid].seat, big: true });
  }
  /** two masters, a field, and a number of people pretending not to watch */
  private duel(sid: Sid, o: Org, r: Rng) {
    const d = SCHOOL[sid], other = r.pick(d.rivals), p = this.org(other); if (!p) return;
    const a = this.soc.orgs.head(o), b = this.soc.orgs.head(p); if (!a || !b || a.companion || b.companion || a.active || b.active) return;
    const power = (q: Actor, O: Org) => (q.level * 6 + (q.mind!.arts?.length ?? 0) * 4 + (this.data(O).p[q.id] ?? 0) * 0.15) * r.range(0.6, 1.4);
    const win = power(a, o) > power(b, p), W = win ? a : b, Lx = win ? b : a, WO = win ? o : p, LO = win ? p : o;
    WO.standing = clamp(WO.standing + 8, 0, 100); LO.standing = clamp(LO.standing - 8, 0, 100);
    this.soc.life.bind(a, b, -10); this.soc.life.feat(W, `Bested ${shortName(Lx.name)} of ${LO.name}.`, 8);
    this.tell(sid, `${W.name} of ${WO.name} met ${Lx.name} of ${LO.name} and had the better of it. Both walked home, one slower.`, { k: 'duel', who: W, to: Lx, big: true });
    this.soc.orgs.note(p, `${W.name} bested ${Lx.name}.`);
  }
}
