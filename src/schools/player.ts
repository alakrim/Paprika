// How the player belongs: what each school wants from you first, what it will teach, what it asks of you afterwards,
// and what it does when it finds out about the other one.
import { clamp, hypot2, Rng } from '../core/math';
import { shortName } from '../game/data';
import type { Quest } from '../game/hero';
import type { Option, Put } from '../game/parts';
import type { Actor } from '../sim/actor';
import { facet } from '../sim/psyche';
import { ART, artsOf } from './arts';
import { orgId, type Core, type Duty } from './core';
import { SCHOOL, SCHOOLS, type Sid } from './defs';
import type { Engine } from './quests';

const BEASTS = new Set(['deer', 'wolf', 'boar', 'bear', 'elk', 'stag', 'fox', 'goat']);
const RANK_AT = [0, 3, 8];

export class Player {
  private t = 0; private hp = 0; private still = 0; private blow = 0;
  /** people who raised a hand to you first, or had it coming */
  private fair = new Set<number>();
  constructor(readonly C: Core, readonly quests: Engine) {}
  private get g() { return this.C.g; }
  private pick<T>(L: T[], k: number) { return L[Math.abs(k) % L.length]; }

  // ------------------------------------------------------------------ joining, and being put out
  join(sid: Sid) {
    const me = this.C.me(sid); me.rank = 0; me.pts = Math.max(0, me.pts); me.out = 0; me.test = undefined; me.warned = 0;
    this.g.toast(`You are ${SCHOOL[sid].titles[0] === 'old pair' ? 'an' : 'a'} ${SCHOOL[sid].titles[0]} of ${SCHOOL[sid].name}.`); this.g.audio?.sfx('bell'); this.g.xp(40);
    this.C.tell(sid, `A stranger in a red scarf was taken in by ${SCHOOL[sid].name}.`, { kind: 'player', k: 'joined', good: 0.1 });
    // the first thing is always taught at the door, by whoever can
    const k = artsOf(sid).find((a) => a.tier === 1 && a.active && !this.g.hero.rank(a.id)); if (k && this.C.knows(sid, k.id)) { this.g.hero.teach(k.id); this.g.news(`You have been taught ${k.name}.`); }
  }
  expel(sid: Sid, why: string) {
    const me = this.C.me(sid); if (me.rank < 0) return;
    me.rank = -1; me.pts = 0; me.out = this.g.day; me.test = undefined;
    for (const a of this.C.members(sid)) a.mind!.opinion = clamp(a.mind!.opinion - 20, -100, 100);
    if (this.C.st.duty?.sid === sid) this.dropDuty();
    const q = this.quests.quest(sid); if (q) { q.turned = true; const s = this.C.st.s[sid]?.q; if (s) s.done = 'expelled'; }
    this.g.toast(SCHOOL[sid].say.expel); this.g.audio?.sfx('no');
    this.C.tell(sid, `${SCHOOL[sid].name} put a stranger out. ${why}`, { kind: 'player', k: 'expelled', good: -0.3, big: true });
  }
  gain(sid: Sid, n: number) {
    const me = this.C.me(sid); if (me.rank < 0) return; me.pts += n;
    const r = me.pts >= RANK_AT[2] ? 2 : me.pts >= RANK_AT[1] ? 1 : 0;
    if (r > me.rank) { me.rank = r; this.g.toast(`${SCHOOL[sid].name}: you are ${SCHOOL[sid].titles[r]}.`); this.g.news(SCHOOL[sid].say.rankUp); this.g.audio?.sfx('level'); }
  }

  talk(a: Actor): Option[] {
    const out: Option[] = [], C = this.C, g = this.g;
    for (const sid of C.of(a)) {
      const d = SCHOOL[sid], o = C.org(sid)!, me = C.me(sid), head = o.head === a.id;
      if (me.rank < 0) out.push(...this.outsider(a, sid, head));
      else {
        const art = C.lesson(a, sid, me.rank, (id) => g.hero.rank(id) > 0);
        if (art) {
          if ((a.mind!.opinion ?? 0) <= -10) out.push({ text: `Would you teach me ${art.name}?`, act: () => 'Not you. Ask somebody who likes you, if you can find one.' });
          else if (me.taught === g.day) out.push({ text: `Would you teach me ${art.name}?`, act: () => 'Once in a day. Go and be bad at the last thing for a while.' });
          else out.push({ text: `Teach me ${art.name}.`, act: () => { me.taught = g.day; g.hero.teach(art.id); g.skip(2); g.toast(`You have been taught ${art.name}.`); g.audio?.sfx('shrine'); this.C.soc.remember(a, `I taught the stranger ${art.name}.`); a.mind!.opinion = clamp(a.mind!.opinion + 3, -100, 100); return `${d.say.teach} ... There. ${art.desc}`; } });
        } else if (head && artsOf(sid).some((k) => !g.hero.rank(k.id))) out.push({ text: 'Is there more to learn?', act: () => (artsOf(sid).some((k) => !g.hero.rank(k.id) && C.knows(sid, k.id)) ? d.say.unready : 'There was. Nobody living here has it now.') });
        if (head) {
          if (me.rank >= 0 && this.quests.ready(sid)) out.push({ text: 'Something is wrong here.', act: () => this.quests.start(sid) });
          if (!C.st.duty) out.push({ text: 'Is there work?', act: () => this.offer(sid) });
          out.push({ text: 'How do I stand?', act: () => `Your place here is ${d.titles[me.rank]}. ${me.rank >= 2 ? 'There is nothing above that but me.' : `${RANK_AT[me.rank + 1] - me.pts > 3 ? 'There is a good way' : 'There is not far'} to go.`}` });
        }
      }
    }
    out.push(...this.errands(a));
    return out;
  }
  private outsider(a: Actor, sid: Sid, head: boolean): Option[] {
    const d = SCHOOL[sid], me = this.C.me(sid), g = this.g;
    if (!head) return [{ text: `How does one join ${d.short === d.name ? d.name : 'the ' + d.short.replace(/^the /i, '')}?`, act: () => { const h = this.C.head(sid); return h ? `Ask ${h.name}. ${d.say.ask}` : 'Just now there is nobody to ask.'; } }];
    if (me.out && g.day - me.out < 24) return [{ text: 'Will you have me back?', act: () => 'Not yet. Some things want a year on them.' }];
    // if whoever the test was about has died, it is asked again
    if (me.test?.who && !g.byId(me.test.who)?.alive) me.test = undefined;
    const t = me.test;
    if (!t) return [{ text: `I want to learn at ${d.name}.`, act: () => this.begin(sid, a) }];
    if (sid === 'pal') {
      const L = g.hero.found.filter((f) => f !== d.seat && !SCHOOLS.some((s) => s.seat === f)).slice(-3);
      const spend = (text: string, f: () => void): Option => ({ text, act: () => { f(); this.join(sid); return d.say.passed; } });
      return L.length ? L.map((f) => spend(`Take ${this.C.soc.nm(f)}. I have been there, that is all.`, () => { g.hero.found.splice(g.hero.found.indexOf(f), 1); g.news(`You cannot think where ${this.C.soc.nm(f)} is.`); })) : [spend('Take something I learned on the road.', () => { g.hero.xp = Math.max(0, g.hero.xp - 60); })];
    }
    if (sid === 'yoke') return [{ text: 'I have come with somebody.', act: () => { if (!g.companions.length) return d.say.reject; this.join(sid); return d.say.passed; } }];
    const ok = t.k === 'ok';
    return [{ text: 'About what you asked of me.', act: () => { if (!ok) return this.remind(sid); this.join(sid); return d.say.passed; } }];
  }
  private remind(sid: Sid) {
    const t = this.C.me(sid).test;
    if (sid === 'rain') { const s = this.C.soc.nm(this.C.ss('rain').lender ?? ''); return `Go to ${s}. Ask somebody who farms there how the season is.`; }
    if (sid === 'spent') return t?.k === 'sun' ? 'Bring it back to me, then.' : 'A shrine, in another town. Let it sit in the light.';
    if (sid === 'tar') { const a = this.g.byId(t?.who ?? 0); return a ? `${a.name}, of ${this.C.soc.nm(a.mind!.home)}. Collect it.` : SCHOOL[sid].say.test; }
    return SCHOOL[sid].say.test;
  }
  private begin(sid: Sid, head: Actor): string {
    const d = SCHOOL[sid], me = this.C.me(sid), g = this.g;
    if (head.mind!.opinion < -30) return d.say.reject;
    me.test = { n: 0 };
    if (sid === 'tar') {
      const loc = d.seat, s = this.C.town(loc), L = s?.people.map((i) => g.byId(i)).filter((a): a is Actor => !!a && a.alive && !!a.mind && a.mind.job !== 'child' && !a.mind.thrall && !a.mind.named && !this.C.of(a).length) ?? [];
      if (L.length) me.test.who = this.pick(L, g.day * 7).id;
      const a = g.byId(me.test.who ?? 0); return `${d.say.ask} There is an account outstanding with ${a?.name ?? 'somebody'}. Collect it. How is your affair.`;
    }
    if (sid === 'stair') { const L = this.C.members('stair').filter((a) => a !== head && !a.companion); const by = L[g.day % Math.max(1, L.length)] ?? head; me.test.who = by.id; return `${d.say.ask} ${d.say.test} ${by === head ? 'I will do it myself.' : `${shortName(by.name)} will do it. Speak to them when you are ready.`}`; }
    return `${d.say.ask} ${d.say.test}`;
  }
  /** talk options that belong to a test or a duty, on people who need not be members */
  private errands(a: Actor): Option[] {
    const out: Option[] = [], g = this.g, C = this.C, m = a.mind!;
    const rain = C.st.s.rain?.me?.test;
    if (rain && rain.k !== 'ok' && m.home === C.ss('rain').lender && m.job !== 'child') out.push({ text: 'How is the season?', act: () => { rain.k = 'ok'; return (C.ss('rain').debt ?? 0) > 3 ? 'Dry. Not a natural dry. You can watch the clouds come to the edge of the parish and be taken up the hill like washing.' : 'Fair, this year. My father had three bad ones and he used to shake his fist at that hill.'; } });
    const tar = C.st.s.tar?.me?.test;
    if (tar && tar.who === a.id && tar.k !== 'ok') {
      const pay = (line: string, dis: number) => () => { tar.k = 'ok'; const n = Math.max(3, Math.min(20, m.gold)); m.gold -= n; const o = C.org('tar'); if (o) o.coin += n; m.opinion = clamp(m.opinion - dis, -100, 100); g.audio?.sfx('coin'); return line; };
      out.push({ text: 'The Tariff sent me for what you owe.', act: pay(facet(a, 'fair') > 0.5 ? 'I wondered when. Here. Count it, I want it counted.' : 'Do they. Take it then, and tell them their lesson was not worth it.', 4) });
      out.push({ text: 'Pay what you can. I will tell them it is all there is.', act: pay('That is decent. They will not think so.', -6) });
    }
    const st = C.st.s.stair?.me?.test;
    if (st && st.who === a.id && st.k !== 'ok' && !st.k) out.push({ text: 'I am ready. Strike.', act: () => { st.k = 'spar'; st.n = 0; this.blow = g.player.hp; a.provoked.add(g.player.id); g.player.provoked.add(a.id); a.target = g.player; if (a.mind) a.mind.brave = Math.max(a.mind.brave, 0.95); return 'After you. No. That is the joke. After me.'; } });
    const u = C.st.duty;
    if (u && u.who === a.id) {
      if (u.k === 'walk' && u.step === 0) out.push({ text: 'I will walk home with you.', act: () => { u.step = 1; return 'Would you. It is only that there is somebody on the road who says things. Stay where I can see you.'; } });
      if (u.k === 'back') out.push({ text: `They have not seen you at ${SCHOOL[u.sid].name}.`, act: () => { const good = m.opinion + facet(a, 'forgive') * 40 > 15; this.finishDuty(); const d = SCHOOL[u.sid]; if (!m.plan && this.C.town(d.seat) && m.home !== d.seat) m.plan = { k: 'wander', why: `back to lessons at ${d.name}`, s: [{ v: 'go', s: d.seat, h: 0, t: 0 }, { v: 'stay', s: d.seat, h: 20, t: 0 }, { v: 'go', s: m.home, h: 0, t: 0 }], i: 0, day: g.day, bad: 0 }; if (!good) { const o = C.org(u.sid); if (o) C.soc.orgs.leave(o, a, 'They said so to a stranger rather than come back.'); return 'Tell them no. Tell them I am well. One of those is true.'; } return 'Have they not. I will come. Do not tell them you had to ask.'; } });
      if (u.k === 'word') out.push({ text: `A letter from ${SCHOOL[u.sid].name}.`, act: () => { this.finishDuty(); const o = C.org(u.sid), h = C.head(u.sid); if (h) C.soc.life.bind(h, a, 6); if (o) o.standing = clamp(o.standing + 2, 0, 100); return SCHOOL[u.sid].say.rival[C.of(a)[0]] ?? 'I will read it when I am less inclined to tear it.'; } });
    }
    return out;
  }

  // ------------------------------------------------------------------ duties, which come out of whatever is going on
  offer(sid: Sid): string {
    const C = this.C, g = this.g, o = C.org(sid)!, r = new Rng(`duty-${sid}-${g.day}`), w = C.where(sid);
    const members = C.members(sid).filter((a) => a.id !== o.head && !a.companion && a.mind!.job !== 'child');
    const kinds: Duty['k'][] = ['fire', 'fire'];
    const away = members.filter((a) => a.mind!.home !== w.loc); if (away.length) kinds.push('back', 'walk', 'walk'); else if (members.length) kinds.push('walk');
    const rival = SCHOOL[sid].rivals.map((s) => C.head(s)).find((a) => !!a); if (rival) kinds.push('word');
    const k = r.pick(kinds);
    let who: Actor | null = null, text = '', goal = '';
    if (k === 'walk') { who = r.pick(away.length ? away : members); goal = `Walk home with ${shortName(who.name)} to ${C.soc.nm(who.mind!.home)}`; text = `${who.name} will not take the road home alone. Will not say why. Walk with them.`; }
    else if (k === 'back') { who = r.pick(away); goal = `Find ${shortName(who.name)} in ${C.soc.nm(who.mind!.home)}`; text = `We have not seen ${who.name} in a while. Go and see whether that is a decision.`; }
    else if (k === 'word') { who = rival!; goal = `Carry a letter to ${shortName(who.name)}`; text = `Take this to ${who.name}. It is civil. I rewrote it until it was.`; }
    else { goal = `Put out the fire at ${C.soc.nm(w.loc)}`; const by = members.length ? r.pick(members) : null; text = by ? `${by.name} tried something alone and the woodshed is now involved. Go and help. Bring water, or whatever you have.` : 'Something of ours has set light to the woodshed. Go and see to it.'; who = by; }
    const u: Duty = { sid, k, who: who?.id ?? 0, to: who?.mind?.home ?? w.loc, x: w.x + 9, z: w.z + 9, day: g.day, step: 0 };
    C.st.duty = u;
    const head = C.head(sid)!;
    g.hero.quests = g.hero.quests.filter((q) => q.id !== 'school:duty');
    g.accept({ id: 'school:duty', giver: head.name, giverId: head.id, from: w.loc, text: goal, kind: 'part', part: 'schools', target: '', need: 1, have: 0, done: false, turned: false, goal, at: who && k !== 'fire' ? { x: who.x, z: who.z } : { x: u.x, z: u.z }, reward: { gold: 18, xp: 60, tier: 1 } });
    return text;
  }
  private duty() { return this.g.hero.quests.find((q) => q.id === 'school:duty' && !q.turned); }
  dropDuty() { const q = this.duty(); if (q) q.turned = true; this.C.st.duty = null; }
  finishDuty() {
    const u = this.C.st.duty, q = this.duty(); if (!u || !q) return;
    const head = this.C.head(u.sid); q.done = true; q.have = 1; u.step = 9;
    if (head) { q.giverId = head.id; q.giver = head.name; q.at = { x: head.x, z: head.z }; q.goal = `Tell ${shortName(head.name)} it is done`; } else { q.turned = true; this.C.st.duty = null; }
    this.g.toast(q.goal!);
  }
  private tickDuty() {
    const u = this.C.st.duty, q = this.duty(), g = this.g, C = this.C;
    if (!u) return; if (!q) { C.st.duty = null; return; }
    if (q.done) { const h = C.head(u.sid); if (h) { q.giverId = h.id; q.giver = h.name; q.at = { x: h.x, z: h.z }; } return; }
    if (u.k === 'fire') {
      if (g.realm.id !== 'over' || hypot2(g.player.x - u.x, g.player.z - u.z) > 45) return;
      if (!u.step) { u.step = 1; g.ruin.igniteGround(u.x, u.z, 3, 2); g.toast('Smoke. That will be the woodshed.'); this.still = 0; return; }
      if (++this.still > 4 && !g.ruin.nearest(u.x, u.z, 9)) this.finishDuty();
      return;
    }
    const a = g.byId(u.who); if (!a?.alive) { g.news('There is no longer anybody to go to.'); this.dropDuty(); return; }
    q.at = { x: a.x, z: a.z };
    if (u.k !== 'walk' || u.step !== 1) return;
    const home = a.mind!.bed ?? C.town(u.to) ?? C.where(u.sid);
    q.at = { x: home.x, z: home.z }; q.goal = `Walk ${shortName(a.name)} home to ${C.soc.nm(u.to)}. Stay close`;
    const d = hypot2(a.x - g.player.x, a.z - g.player.z); a.mind!.plan = null;
    if (d > 60) { a.task = null; return; }
    if (d > 3.5) { a.task = { kind: 'errand', x: g.player.x, z: g.player.z, t: 0, dur: 2, stage: 0 }; a.route = null; if (d > 30) g.place(a, g.player.x - 2, g.player.z - 2); }
    if (hypot2(a.x - home.x, a.z - home.z) < 20) { a.task = null; a.say('This is me. Thank you.', 4); a.mind!.opinion = clamp(a.mind!.opinion + 20, -100, 100); this.finishDuty(); }
  }

  // ------------------------------------------------------------------ what gets noticed
  update(dt: number) {
    const g = this.g, p = g.player, C = this.C;
    this.passives(dt);
    const st = C.st.s.stair?.me?.test;
    if (st?.k === 'spar') this.sparring(st);
    if ((this.t += dt) < 0.5) return; const d = this.t; this.t = 0;
    this.tickDuty();
    for (const s of SCHOOLS) { const w = C.where(s.id); if (s.hall && !C.st.s[s.id]?.seen && g.realm.id === 'over' && hypot2(p.x - w.x, p.z - w.z) < 30) { C.ss(s.id).seen = 1; g.toast(`${s.name}, its hall at ${C.placeName(s.id)}.`); g.audio?.sfx('discover'); } }
    // the Low School's test: be looked at by something wild
    const low = C.st.s.low?.me?.test;
    if (low && low.k !== 'ok' && g.combatT <= 0 && g.active.some((a) => BEASTS.has(a.race) && a.alive && hypot2(a.x - p.x, a.z - p.z) < 14)) { low.n += d; if (low.n > 7) { low.k = 'ok'; g.toast('It looked at you, and went on with what it was doing.'); } }
    // nobody on the Stair strikes first
    const me = C.st.s.stair?.me;
    if (me && me.rank >= 0) for (const b of g.active) {
      if (b.lastHit !== p || !b.mind || b.flash <= 0.2 || this.fair.has(b.id)) continue;
      this.fair.add(b.id); if (g.combat.hostile(b, p) && !b.provoked.has(p.id)) continue; if (b.mind.duel === p.id || this.quests.ctx('stair')?.f.spar) continue;
      if (b.faction === 'chain' || b.faction === 'crows' || b.mind.foes.includes(p.id)) continue;
      me.warned = (me.warned ?? 0) + 1; if (me.warned >= 3) this.expel('stair', 'They struck first, three times.'); else g.news('You struck first. The Stair would hear of that.');
    }
    for (const a of g.active) if (p.lastHit === a) this.fair.add(a.id);
  }
  private sparring(t: { n: number; who?: number; k?: string }) {
    const g = this.g, p = g.player, a = g.byId(t.who ?? 0);
    const stop = () => { if (a) { a.provoked.delete(p.id); a.target = null; a.calm = 10; a.hitDone = true; } p.provoked.delete(a?.id ?? 0); };
    if (!a?.alive || hypot2(a.x - p.x, a.z - p.z) > 30 || p.downed) { stop(); t.k = ''; return; }
    if (a.lastHit === p) { a.lastHit = null; stop(); this.C.me('stair').test = undefined; g.toast(SCHOOL.stair.say.reject); return; }
    if (p.hp < this.blow - 0.5) { t.n++; if (t.n < 3) g.toast(t.n === 1 ? 'One.' : 'Two.'); }
    this.blow = p.hp; a.target = p; a.provoked.add(p.id);
    if (t.n >= 3 || p.hp < g.hero.s.hp * 0.25) { stop(); t.k = 'ok'; a.say('Three. You may breathe.', 4); g.toast('Three. Go and tell them.'); }
  }
  /** the arts that are simply true of you */
  private passives(dt: number) {
    const g = this.g, h = g.hero, p = g.player;
    const lost = this.hp - p.hp, was = this.hp; this.hp = p.hp;
    if (h.rank('a_second') && was && lost > 0.5 && p.lastHit?.alive) p.lastHit.slow = Math.max(p.lastHit.slow, 2 * h.rank('a_second'));
    if (p.downed || g.dead > 0) return;
    const near = g.companions.filter((c) => c.alive && !c.downed && hypot2(c.x - p.x, c.z - p.z) < 9);
    if (near.length) {
      const k = h.rank('a_harness'); if (k && lost > 0.5) { p.hp += lost * 0.1 * k; this.hp = p.hp; near[0].hp = Math.max(1, near[0].hp - lost * 0.06 * k); }
      const b = h.rank('a_blanket'); if (b) { for (const c of near) c.hp = Math.min(c.maxHp, c.hp + c.maxHp * 0.006 * b * dt); g.heal(p, h.s.hp * 0.004 * b * dt, true); }
    }
    const q = h.rank('a_patience'); if (q) { if (p.anim === 'attack' || p.anim === 'bow' || p.anim === 'cast') this.still = 0; else if ((this.still += dt) > 3) { h.stam = Math.min(h.s.stam, h.stam + 8 * q * dt); g.heal(p, h.s.hp * 0.006 * q * dt, true); } }
  }
  death(a: Actor, killer: Actor | null) {
    const g = this.g; if (killer !== g.player) return;
    const rk = g.hero.rank('a_hazard'); if (rk) g.hero.gold += rk * (1 + Math.floor(a.level / 3));
    if (BEASTS.has(a.race) && !this.quests.ctx('low')?.f.spawned && !this.quests.ctx('yoke')?.f.spawned && (this.C.st.s.low?.me?.rank ?? -1) >= 0) this.expel('low', `They killed a ${a.name.toLowerCase()}.`);
    const low = this.C.st.s.low?.me?.test; if (low && BEASTS.has(a.race)) { low.n = 0; low.k = ''; }
    if (a.mind) for (const sid of this.C.of(a)) this.expel(sid, `They killed ${a.name}.`);
  }
  day() {
    const g = this.g, L = this.C.mine();
    for (const sid of L) {
      const other = SCHOOL[sid].rivals.concat(SCHOOLS.filter((s) => s.rivals.includes(sid)).map((s) => s.id)).find((s) => L.includes(s));
      if (!other || Math.random() > 0.1) continue;
      const loser = this.C.me(sid).pts <= this.C.me(other).pts ? sid : other, h = this.C.head(loser);
      if (h) g.news(`${shortName(h.name)}: ${SCHOOL[loser].say.twoHats}`);
      this.expel(loser, `It came out that they were also of ${SCHOOL[loser === sid ? other : sid].name}.`); break;
    }
    if (this.C.st.duty && g.day - this.C.st.duty.day > 8 && this.C.st.duty.step < 9) { g.news('The work you were given has been done by somebody else, or not at all.'); this.dropDuty(); }
  }
  dutyTurned(q: Quest) { const u = this.C.st.duty; void q; this.C.st.duty = null; if (u) { this.gain(u.sid, 1); const o = this.C.org(u.sid); if (o) o.standing = clamp(o.standing + 1, 0, 100); } }

  prompts(put: Put) {
    const g = this.g, p = g.player, C = this.C;
    const sp = C.st.s.spent?.me?.test;
    if (sp && sp.k !== 'ok' && g.realm.id === 'over') for (const s of g.over.spots) { if (s.kind !== 'shrine' || s.loc === SCHOOL.spent.seat || hypot2(s.x - p.x, s.z - p.z) > 4) continue; put(s.x, s.y + 1, s.z, 0.5, 'Set the cutting in the light', () => { sp.k = 'ok'; g.skip(1); g.toast('An hour. It has put out one very small leaf.'); }, SCHOOL.spent.name); break; }
    const u = C.st.duty;
    if (u?.k === 'fire' && u.step === 1 && g.realm.id === 'over') { const f = g.ruin.nearest(p.x, p.z, 4); if (f && hypot2(f.x - u.x, f.z - u.z) < 14) put(f.x, p.y + 1, f.z, 0.4, 'Beat out the flames', () => { g.ruin.douse(f.x, f.z, 3); g.audio?.sfx('hiss'); }, 'woodshed'); }
  }
  met(a: Actor): string | null {
    const C = this.C, of = C.of(a)[0]; if (!of || (a.id + this.g.day) % 4) return null;
    const d = SCHOOL[of];
    for (const sid of C.mine()) { if (d.say.rival[sid] && C.me(of).rank < 0) return d.say.rival[sid]!; }
    const head = C.org(of)!.head === a.id;
    return this.pick(head ? d.say.master : (C.org(of)!.ranks[a.id] ?? 0) === 0 ? d.say.pupil : d.say.member, a.id + this.g.day);
  }
  // ------------------------------------------------------------------ the leaf in the Chronicle
  draw(w: HTMLElement) {
    const C = this.C, g = this.g, esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    const cards = SCHOOLS.map((d) => {
      const o = C.soc.orgs.get(orgId(d.id)), me = C.me(d.id), known = me.rank >= 0 || !!me.out || !!me.test || g.hero.found.includes(d.seat) || !!C.st.s[d.id]?.seen || (o?.standing ?? 0) > 40;
      if (!o || !known) return '';
      if (o.gone) return `<div><h3>${esc(d.name)}</h3><p class="sub">Shut. There is nobody to teach.</p></div>`;
      const h = C.head(d.id), L = C.members(d.id).filter((a) => a !== h).sort((a, b) => (o.ranks[b.id] ?? 0) - (o.ranks[a.id] ?? 0));
      const who = L.slice(0, 11).map((a) => `${esc(a.name)} <small>${esc(o.titles[o.ranks[a.id] ?? 0])}, ${esc(C.soc.nm(a.mind!.home))}</small>`).join('<br>');
      const next = me.rank >= 0 ? artsOf(d.id).find((k) => k.tier <= me.rank + 1 && !g.hero.rank(k.id) && C.knows(d.id, k.id)) : null;
      const teacher = next && C.members(d.id).find((a) => a.mind!.arts?.includes(next.id) && a.mind!.opinion > -10);
      const mine = me.rank >= 0 ? `<p><b>Your rank: ${esc(d.titles[me.rank])}.</b> ${next ? `Next: ${esc(ART[next.id].name)}${teacher ? `, from ${esc(shortName(teacher.name))}` : ''}.` : artsOf(d.id).every((k) => g.hero.rank(k.id)) ? 'There is nothing here you have not had.' : 'Nothing more until you stand higher.'}</p>` : me.test ? `<p><b>Asked of you.</b> ${esc(this.remind(d.id))}</p>` : '';
      const log = o.log.slice(-4).map((e) => `<div class="ev"><b>${e.day > 0 ? 'day ' + e.day : 'before'}</b>${esc(e.text)}</div>`).join('');
      return `<div><h3>${esc(d.name)}</h3><p class="sub">${esc(d.magic ? 'a school of magic' : 'a school of arms')} at ${esc(C.placeName(d.id))}</p><p>${esc(d.blurb)}</p><p class="sub">${esc(d.price)}</p>${d.id === 'rain' && (C.ss('rain').debt ?? 0) > 0 ? `<p class="sub">Owes ${esc(C.soc.nm(C.ss('rain').lender ?? ''))} ${Math.round(C.ss('rain').debt!)} days of rain.</p>` : ''}<p>${h ? `${esc(o.titles[o.titles.length - 1])}: <b>${esc(h.name)}</b>` : 'Nobody leads it.'}</p><p>${who}</p>${mine}${log}</div>`;
    }).join('');
    w.innerHTML = cards || '<div><h3>nobody yet</h3><p class="sub">You have not yet come across anybody who teaches.</p></div>';
  }
}
