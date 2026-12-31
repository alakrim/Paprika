// A quest here is not a script with names in it. It is a shape of trouble, and the people who fill it are whoever the school has
// that day. If one of them dies, somebody else finds themselves holding it, which is how trouble works.
import { clamp, hypot2 } from '../core/math';
import { shortName } from '../game/data';
import type { Quest } from '../game/hero';
import type { Option, Put } from '../game/parts';
import type { Actor } from '../sim/actor';
import type { Org } from '../sim/orgs';
import type { Core, QuestState } from './core';
import { SCHOOL, SCHOOLS, type Sid } from './defs';

export interface Pos { x: number; z: number }
export interface Step {
  goal: (c: Ctx) => string; at: (c: Ctx) => Pos | null;
  talk?: (c: Ctx, a: Actor) => Option[];
  prompts?: (c: Ctx, put: Put) => void;
  tick?: (c: Ctx, dt: number) => void;
}
export interface Line {
  sid: Sid; name: string;
  /** what the head says when you ask what is wrong */
  trouble: (c: Ctx) => string;
  /** who is in it, cast from whoever is alive. Order matters: later ones may look at earlier ones */
  roles: Record<string, (c: Ctx) => Actor | null | undefined>;
  steps: Step[]; gold: number; xp: number; tier: number;
}

export class Ctx {
  constructor(readonly C: Core, readonly sid: Sid, readonly q: QuestState, readonly line: Line, private E: Engine) {}
  get g() { return this.C.g; }
  get soc() { return this.C.soc; }
  get L() { return this.C.soc.life; }
  get o(): Org { return this.C.org(this.sid)!; }
  get f() { return this.q.f; }
  get head() { return this.C.head(this.sid); }
  get p() { return this.g.player; }
  /** whoever has this part now. Filled on asking; refilled if they have died or gone for good */
  who(k: string): Actor | null {
    if (k === 'head') return this.head;
    const id = this.q.r[k], a = id ? this.g.byId(id) : null;
    if (a?.alive && a.mind) return a;
    const n = this.line.roles[k]?.(this) ?? null; if (!n) return null;
    if (id) { this.C.note(this.sid, `${n.name} took up what was left unfinished.`); this.f.recast = 1; this.g.news(`${shortName(n.name)} has taken it on now.`); }
    this.q.r[k] = n.id; this.f['n_' + k] = n.name; return n;
  }
  name(k: string) { const a = this.who(k); return a ? shortName(a.name) : shortName(this.f['n_' + k] ?? 'somebody'); }
  full(k: string) { return this.who(k)?.name ?? this.f['n_' + k] ?? 'somebody'; }
  /** members, without those already in the story */
  spare(...not: string[]) { const used = new Set(Object.values(this.q.r)); const h = this.o.head; return this.C.members(this.sid).filter((a) => a.id !== h && !used.has(a.id) && !not.includes(String(a.id)) && !a.companion); }
  /** townsfolk of somewhere, the same answer every time it is asked */
  folk(loc: string, ok: (a: Actor) => boolean = () => true) { const used = new Set(Object.values(this.q.r)); return (this.C.town(loc)?.people ?? []).map((i) => this.g.byId(i)).filter((a): a is Actor => !!a && a.alive && !!a.mind && !a.mind.thrall && !a.mind.babe && a.mind.job !== 'child' && !a.companion && !used.has(a.id) && ok(a)); }
  place(dx = 0, dz = 0): Pos { const w = this.C.where(this.sid); return { x: w.x + dx, z: w.z + dz }; }
  pos(k: string): Pos | null { const a = this.who(k); return a ? { x: a.x, z: a.z } : null; }
  townOf(k: string) { const a = this.who(k); return a ? this.soc.nm(a.mind!.home) : 'somewhere'; }
  near(p: Pos, r: number) { return this.g.realm.id === 'over' && hypot2(this.p.x - p.x, this.p.z - p.z) < r; }
  /** have them here, awake, now. An unwatched body would otherwise be put back where its day says it is */
  bring(a: Actor, x: number, z: number) { const g = this.g; g.place(a, x, z); a.task = { kind: 'idle', x: a.x, z: a.z, t: 0, dur: 20, stage: 0 }; if (!a.active && a.realm === g.realm.id) { a.active = true; g.active.push(a); } }
  next() { this.q.i++; this.f.t = 0; this.E.refresh(); this.g.audio?.sfx('discover'); }
  remember(k: string, text: string) { const a = this.who(k); if (a) this.soc.remember(a, text); }
  like(k: string, d: number) { const a = this.who(k); if (a?.mind) a.mind.opinion = clamp(a.mind.opinion + d, -100, 100); }
  tell(text: string, o: Parameters<Core['tell']>[2] = {}) { this.C.tell(this.sid, text, o); }
  standing(d: number, coin = 0) { const o = this.o; o.standing = clamp(o.standing + d, 0, 100); o.coin = Math.max(0, o.coin + coin); }
  /** how it came out. What it did to the world has been done by whoever calls this */
  finish(outcome: string) { this.E.finish(this, outcome); }
}

// ------------------------------------------------------------------ the verbs
export interface Choice { text: string; reply: string; act: (c: Ctx) => void; show?: (c: Ctx) => boolean }
/** speak to one of them */
export const speak = (role: string, goal: (c: Ctx) => string, ask: (c: Ctx) => string, reply: (c: Ctx) => string, then?: (c: Ctx) => void): Step => ({
  goal, at: (c) => c.pos(role),
  talk: (c, a) => (c.who(role) === a ? [{ text: ask(c), act: () => { const r = reply(c); then?.(c); c.next(); return r; } }] : []),
});
/** speak to one of them, and it can go more than one way */
export const choose = (role: string, goal: (c: Ctx) => string, opts: (c: Ctx) => Choice[]): Step => ({
  goal, at: (c) => c.pos(role),
  talk: (c, a) => (c.who(role) === a ? opts(c).filter((o) => o.show?.(c) !== false).map((o) => ({ text: o.text, act: () => { const r = o.reply; o.act(c); return r; } })) : []),
});
/** put a hand on something */
export const handle = (where: (c: Ctx) => Pos, label: string, goal: (c: Ctx) => string, done: (c: Ctx) => string): Step => ({
  goal, at: where,
  prompts: (c, put) => { const p = where(c); put(p.x, c.g.over.h(p.x, p.z) + 1, p.z, 4.5, label, () => { const t = done(c); if (t) c.g.ui?.read(label, t); c.next(); }, c.line.name); },
});
/** be somewhere and keep your eyes open. Long enough, at the right hour, without swinging at anything */
export const watch = (where: (c: Ctx) => Pos | null, r: number, secs: number, goal: (c: Ctx) => string, seen: (c: Ctx) => string, when?: (hour: number) => boolean): Step => ({
  goal, at: where,
  tick: (c, dt) => {
    const p = where(c); if (!p || !c.near(p, r) || (when && !when(c.g.hour)) || c.g.combatT > 0) return;
    if (!c.f.t) c.g.toast('You keep still, and watch.');
    if ((c.f.t = (c.f.t ?? 0) + dt) < secs) return;
    const t = seen(c); if (t) c.g.news(t); c.next();
  },
});

export class Engine {
  lines = new Map<Sid, Line>();
  private t = 0;
  constructor(readonly C: Core, lines: Line[]) { for (const l of lines) this.lines.set(l.sid, l); }
  quest(sid: Sid): Quest | undefined { return this.C.g.hero.quests.find((q) => q.id === 'school:' + sid && !q.turned); }
  ctx(sid: Sid): Ctx | null { const s = this.C.st.s[sid]?.q, l = this.lines.get(sid); return s && !s.done && l && this.C.org(sid) && this.quest(sid) ? new Ctx(this.C, sid, s, l, this) : null; }
  active(): Ctx[] { return SCHOOLS.map((d) => this.ctx(d.id)).filter((c): c is Ctx => !!c); }

  /** can the trouble be told yet: is there anybody to be in it */
  ready(sid: Sid) { const s = this.C.st.s[sid]?.q; return !s && !!this.lines.get(sid) && !!this.C.head(sid); }
  start(sid: Sid): string {
    const l = this.lines.get(sid)!, ss = this.C.ss(sid), head = this.C.head(sid)!;
    const s: QuestState = { i: 0, r: {}, f: {}, day: this.C.g.day }; ss.q = s;
    const c = new Ctx(this.C, sid, s, l, this);
    for (const k of Object.keys(l.roles)) if (k !== 'head' && !c.who(k)) { ss.q = undefined; return 'There is something. But there are too few of us just now for me to even say it properly. Come back.'; }
    const text = l.trouble(c);
    const q: Quest = { id: 'school:' + sid, giver: head.name, giverId: head.id, from: SCHOOL[sid].seat, text: l.name, kind: 'part', part: 'schools', target: '', need: 1, have: 0, done: false, turned: false, goal: l.steps[0].goal(c), at: l.steps[0].at(c), reward: { gold: l.gold, xp: l.xp, tier: l.tier } };
    this.C.g.accept(q);
    return text;
  }
  refresh() {
    for (const c of this.active()) {
      const q = this.quest(c.sid)!, step = c.line.steps[c.q.i]; if (!step) { this.finish(c, c.f.out ?? 'done'); continue; }
      // somebody it cannot do without, and nobody to put in their place
      const lost = Object.keys(c.line.roles).find((k) => !c.who(k));
      if (lost) { this.C.tell(c.sid, `What ${c.f['n_' + lost] ?? 'somebody'} knew went with them. ${c.o.name} will not speak of the matter again.`, { big: true }); this.finish(c, 'lost'); continue; }
      const head = this.C.head(c.sid); if (head) { q.giverId = head.id; q.giver = head.name; }
      q.goal = step.goal(c); q.at = step.at(c);
      // the people in it do not wander off to market halfway through
      for (const id of [...Object.values(c.q.r), c.o.head]) { const m = this.C.g.byId(id)?.mind; if (m && m.plan) m.plan = null; if (m) m.rested = this.C.soc.life.now() + 30; }
    }
  }
  update(dt: number) {
    if ((this.t += dt) < 0.4) return; const d = this.t; this.t = 0;
    this.refresh();
    for (const c of this.active()) c.line.steps[c.q.i]?.tick?.(c, d);
  }
  talk(a: Actor): Option[] { return this.active().flatMap((c) => c.line.steps[c.q.i]?.talk?.(c, a) ?? []); }
  prompts(put: Put) { for (const c of this.active()) c.line.steps[c.q.i]?.prompts?.(c, put); }
  finish(c: Ctx, outcome: string) {
    const q = this.quest(c.sid); c.q.done = outcome; if (!q) return;
    const head = this.C.head(c.sid);
    if (head) { q.giverId = head.id; q.giver = head.name; q.at = { x: head.x, z: head.z }; }
    q.done = true; q.have = 1; q.goal = head ? `Speak with ${shortName(head.name)} of ${SCHOOL[c.sid].short}` : `It is over. There is nobody to tell.`;
    if (!head || outcome === 'lost') { q.turned = true; }
    this.C.g.toast(q.goal); this.C.g.audio?.sfx('bell');
  }
}
