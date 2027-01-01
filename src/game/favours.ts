// What people ask of you, taken from what they were trying to do anyway. Nobody here hands out work;
// they are in the middle of something, it is going badly, and you are standing there.
import { clamp, hypot2 } from '../core/math';
import type { Actor } from '../sim/actor';
import { byTone, voiced } from '../sim/register';
import { GOODS, shortName } from './data';
import type { Game } from './game';
import type { Quest } from './hero';

export const LIVE = new Set<Quest['kind']>(['hunt', 'bring', 'word', 'blood', 'escort']);
const one = (a: Actor) => shortName(a.name), good = (id: string) => (GOODS[id]?.name ?? id).toLowerCase();

export class Favours {
  private t = 0; private hour = -1;
  constructor(private g: Game) {}
  private get soc() { return this.g.soc; }
  private who(q: Quest) { const a = q.who ? this.g.byId(q.who) : undefined; return a && a.alive ? a : null; }

  /** the thing they would ask, if they trusted you with it */
  ask(a: Actor): Quest | null {
    const g = this.g, soc = this.soc, L = soc.life, m = a.mind!, Q = g.hero.quests; if (m.thrall || m.job === 'child' || m.babe || a.companion || m.opinion < -20 || m.foes.includes(g.player.id) || Q.some((q) => !q.turned && q.giverId === a.id)) return null;
    const mk = (kind: Quest['kind'], id: string, text: string, target: string, o: Partial<Quest> & { gold?: number; xp?: number; tier?: number }): Quest | null => { if (Q.some((q) => q.id === id)) return null; const { gold, xp, tier, ...rest } = o; return { id, giver: a.name, giverId: a.id, from: m.at ?? m.home, text, kind, target, need: 1, have: 0, done: false, turned: false, reward: { gold: Math.round(gold ?? 8 + m.gold * 0.5), xp: Math.round(xp ?? 90), tier: tier ?? 1.6 }, ...rest }; };
    const p = m.plan, here = L.here(a), out: (Quest | null)[] = [];
    if (p?.k === 'tend' && !m.has.herbs) {
      const t = L.A(p.w ?? 0);
      if (t) out.push(mk('bring', `bring-${a.id}-${g.day}`, voiced(a, {
        noble: `${t.name} has taken a fever, and my household cannot spare a rider. Bring bitterleaf and you will be paid.`,
        clergy: `${t.name} burns with fever. I dare not leave the bedside; bring bitterleaf if you can find it.`,
        merchant: `${t.name} is laid up sick and I have a shop to mind. Bring me bitterleaf and I will pay coin for it.`,
        martial: `${t.name} is down with fever. I am held at my post, so fetch bitterleaf if you know the marsh.`,
        common: `${t.name} is sick and I can't leave the bedside. If you find bitterleaf, bring it here.`,
        outcast: `${t.name} is shaking with fever and nobody here will sell to us. Bring bitterleaf if you have any.`,
      }), here, { item: 'herb', who: t.id, xp: 80 }));
    }
    if (p && (p.k === 'craft') && ['smith', 'artisan'].includes(m.job)) {
      const it = ['hide', 'chitin', 'bone', 'silk'][a.id % 4];
      out.push(mk('bring', `bring-${a.id}-${g.day}`, byTone(a, {
        warm: `I have a fine piece on the bench, and it needs two ${good(it)}. Bring some if you come across them.`,
        blunt: `The local stock is poor stuff. Bring me two ${good(it)} and I will pay fair coin.`,
        sly: `I am filling a private order that needs two ${good(it)}. Fetch them quietly and I will pay well.`,
        wary: `I need two ${good(it)} for a piece I am finishing, though I would rather not buy from the usual dealers.`,
      }), here, { item: it, need: 2, xp: 90, tier: 2.2 }));
    }
    const go = p?.s.slice(p.i).find((s) => (s.v === 'go' && s.p) || s.v === 'home'), to = go ? (go.v === 'home' ? m.home : go.p!) : '';
    if (go && to && to !== here && !L.tied(a) && (L.fear(a, 'road') || L.fear(a, 'beasts') || p!.s.slice(p!.i).some((s) => s.v === 'rally' || s.v === 'hire'))) {
      const s = L.spot(to), h = L.spot(here), d = hypot2(s.x - h.x, s.z - h.z), f = m.fears.find((q) => q.k === 'road' || q.k === 'beasts');
      out.push(mk('escort', `escort-${a.id}-${g.day}`, voiced(a, {
        noble: `I have business in ${soc.nm(to)}. ${p!.why} ${f?.why ?? 'The roads are unsafe without an escort.'} Attend me there and claim your fee.`,
        clergy: `I must reach ${soc.nm(to)}. ${p!.why} ${f?.why ?? 'I travel unarmed and the way is rough.'} Walk with me.`,
        merchant: `I am bound for ${soc.nm(to)}. ${p!.why} ${f?.why ?? 'That stretch eats lone travellers.'} Keep the road clear for me and I will pay.`,
        martial: `I need to get to ${soc.nm(to)}. ${p!.why} ${f?.why ?? 'Even steel gets flanked on that road.'} Watch my back on the way.`,
        common: `I have to get to ${soc.nm(to)}. ${p!.why} ${f?.why ?? "I don't care to walk that road alone."} Let me travel with you.`,
        outcast: `I need to slip into ${soc.nm(to)}. ${p!.why} ${f?.why ?? 'Too many eyes and teeth on that road.'} Keep me out of trouble till we get there.`,
      }), to, { who: a.id, gold: 14 + m.gold * 0.5, xp: 70 + d * 0.3, tier: 1 + d / 500 }));
    }
    const B = soc.hist?.beasts.filter((b) => b.alive) ?? [], S = soc.settlements.get(here), hb = B.find((b) => p?.k === 'glory' && p.s.some((s) => s.v === 'slay' && s.n === b.id)) ?? (S ? B.filter((b) => b.by === S.id || hypot2(b.x - S.x, b.z - S.z) < 300).sort((x, y) => y.kills - x.kills)[0] : undefined);
    if (hb && (p?.k === 'glory' || S?.ruler === a.id || m.job === 'guard' && a.id % 3 === 0 || L.fear(a, 'beasts') > 0.5)) {
      const reason = m.fears.find((f) => f.k === 'beasts' && f.why?.includes(hb.name))?.why ?? voiced(a, {
        noble: 'I am posting coin for its head. Bring proof to me.',
        clergy: 'Put an end to it before more graves are dug.',
        merchant: 'Nothing moves along that road while it lives. Kill it and take the bounty.',
        martial: 'Track it down and put steel through it.',
        common: "Someone has to stop it before it comes into the fields.",
        outcast: 'Kill it, and the bounty is yours.',
      });
      out.push(mk('hunt', `hunt-${hb.id}`, `${hb.name} ${hb.tag}. ${hb.kills > 1 ? `${hb.kills} dead already.` : 'One dead already.'} ${reason}`, L.nearNode(hb.x, hb.z), { who: hb.id, gold: 30 + hb.level * 9, xp: 120 + hb.level * 42, tier: clamp(1.5 + hb.level / 5, 2, 5) }));
    }
    if (m.dream === 'revenge' && m.opinion > -5) {
      const t = m.foes.map((i) => L.A(i)).find((q) => q && q !== g.player && !q.companion);
      if (t) out.push(mk('blood', `blood-${t.id}`, voiced(a, {
        noble: `${t.name} was last seen in ${soc.nm(L.here(t) || t.mind!.home)}. ${m.memory.find((q) => q.text.includes(t.name))?.text ?? 'They crossed my house.'} See that they trouble us no more.`,
        clergy: `${t.name} shelters in ${soc.nm(L.here(t) || t.mind!.home)}. ${m.memory.find((q) => q.text.includes(t.name))?.text ?? 'Justice has waited long enough.'} End their path.`,
        merchant: `${t.name} is in ${soc.nm(L.here(t) || t.mind!.home)}. ${m.memory.find((q) => q.text.includes(t.name))?.text ?? 'They ruined my trade and laughed.'} Settle that ledger permanently.`,
        martial: `${t.name} is in ${soc.nm(L.here(t) || t.mind!.home)}. ${m.memory.find((q) => q.text.includes(t.name))?.text ?? 'We have an old score.'} Put them in the dirt.`,
        common: `${t.name} is over in ${soc.nm(L.here(t) || t.mind!.home)}. ${m.memory.find((q) => q.text.includes(t.name))?.text ?? "I won't say what they did."} Make sure they never come back.`,
        outcast: `${t.name} is hiding in ${soc.nm(L.here(t) || t.mind!.home)}. ${m.memory.find((q) => q.text.includes(t.name))?.text ?? 'They sold us out.'} Shut their mouth for good.`,
      }), L.here(t) || t.mind!.home, { who: t.id, gold: 30 + m.gold * 0.8, xp: 150, tier: 2.4 }));
    }
    const far = m.kin.map((i) => L.A(i)).filter((q): q is Actor => !!q?.mind && q.mind.home !== m.home && q.mind.job !== 'child' && !q.mind.thrall && !q.companion)[0]; if (far && a.id % 2 === 0) { const d = hypot2(L.spot(far.mind!.home).x - a.x, L.spot(far.mind!.home).z - a.z), w = L.kinship(a, far); out.push(mk('word', `word-${a.id}-${far.id}`, `My ${w} ${one(far)} lives in ${soc.nm(far.mind!.home)}. We have not spoken since ${m.joy < 0 ? 'our last quarrel' : 'two winters ago'}. If you pass that way, say ${m.ill ? 'that I am unwell and would see them before long' : m.kids.length ? 'there is a child here with their chin' : 'that my door stays open'}.`, far.mind!.home, { who: far.id, gold: 6 + m.gold * 0.3, xp: 70 + d * 0.32, tier: 1 + d / 600 })); }
    return out.find((q) => q) ?? null;
  }
  goal(q: Quest): string { const soc = this.soc, w = this.who(q), at = (a: Actor) => soc.nm(soc.life.here(a) || a.mind!.home), b = q.kind === 'hunt' ? soc.hist?.beasts.find((k) => k.id === q.who) : null, gv = this.g.byId(q.giverId); if (q.done) return `Return to ${q.giver}, ${gv?.mind ? at(gv) : soc.nm(q.from)}`; switch (q.kind) { case 'hunt': return `Kill ${b?.name ?? 'it'}, in the hills by ${b?.near ?? soc.nm(q.target)}`; case 'bring': return `Bring ${q.need > 1 ? q.need + ' of ' : ''}${good(q.item!)} to ${q.giver}, ${gv?.mind ? at(gv) : soc.nm(q.from)}`; case 'word': return `Carry word to ${w?.name ?? 'them'}, in ${w ? at(w) : soc.nm(q.target)}`; case 'blood': return `Find ${w?.name ?? 'them'}, last seen in ${w ? at(w) : soc.nm(q.target)}`; case 'escort': return `See ${q.giver} safe to ${soc.nm(q.target)}`; default: return ''; } }
  accepted(q: Quest) { if (q.kind !== 'escort') return; const g = this.g, a = this.who(q); if (!a) return; if (a.party) { const p = this.soc.parties.find((k) => k.id === a.party); if (p) this.soc.life.scatter(p); } g.ui.tip('escort', 'They will keep up with you. Stay between them and any threat.'); a.companion = true; a.party = 0; a.task = null; a.mount = null; for (const c of this.soc.life.crew(a)) c.mind!.with = 0; g.companions.push(a); a.say(voiced(a, { noble: 'Lead the way.', clergy: 'May the road hold us both.', merchant: 'Make good pace.', martial: 'Right behind you.', common: "I'm right behind you.", outcast: 'Keep your eyes open.' }), 4); }
  /** done with walking behind you */
  part(a: Actor, at: string) { const g = this.g, m = a.mind!; a.companion = false; a.mount = null; g.companions = g.companions.filter((c) => c !== a); a.task = null; m.at = at === m.home ? null : at; const p = m.plan; if (p) while (p.i < p.s.length && ((p.s[p.i].v === 'go' && p.s[p.i].p === at) || ['rally', 'hire', 'nerve'].includes(p.s[p.i].v) || (p.s[p.i].v === 'home' && at === m.home))) p.i++; }
  guest(a: Actor) { return this.g.hero.quests.find((q) => q.kind === 'escort' && !q.turned && q.who === a.id); }
  leave(a: Actor) { const q = this.guest(a); if (!q) return; this.part(a, this.soc.life.nearNode(a.x, a.z)); this.lapse(q, `${a.name} will go on alone.`); a.mind!.opinion = clamp(a.mind!.opinion - 14, -100, 100); }
  private lapse(q: Quest, why: string) { this.g.hero.quests = this.g.hero.quests.filter((k) => k !== q); this.g.toast(why); }
  /** you sat down opposite somebody. Returns what they say instead, if this was the person */
  met(a: Actor): string | null {
    const g = this.g, m = a.mind!; for (const q of g.hero.quests) { if (q.done || q.turned) continue; if (q.kind === 'word' && q.who === a.id) { const gv = g.byId(q.giverId); q.have = 1; q.done = true; g.audio.sfx('discover'); m.opinion = clamp(m.opinion + 16, -100, 100); m.joy += 14; if (gv?.mind) { this.soc.life.bind(a, gv, 26); gv.mind.joy += 10; } this.soc.remember(a, `A traveller in red brought word from ${q.giver}.`); return voiced(a, { noble: `${shortName(q.giver)} sent word through you? Repeat it cleanly, then.`, clergy: `${shortName(q.giver)} spoke my name? Tell me every word they gave you.`, merchant: `Word from ${shortName(q.giver)}? Well, let's hear it plain.`, martial: `${shortName(q.giver)} sent you? Speak plain and leave nothing out.`, common: `${shortName(q.giver)} really said that? Tell me again, word for word.`, outcast: `${shortName(q.giver)} trusted you with that? All right, let's hear it.` }); } if (q.kind === 'bring' && q.giverId === a.id && g.hero.take(q.item!, q.need)) { q.have = q.need; q.done = true; const w = this.who(q); if (w?.mind?.ill) { w.mind.ill = 0; w.mind.opinion = clamp(w.mind.opinion + 30, -100, 100); this.soc.remember(w, 'Brought the bitterleaf when fever struck.'); } if (m.plan?.k === 'tend') m.has.herbs = 1; if (m.plan?.k === 'craft') m.has.stuff = 1; } } return null;
  }
  /** somebody or something is dead */
  dead(b: { id: number }, kind: 'hunt' | 'blood', mine: boolean) { for (const q of [...this.g.hero.quests]) { if (q.kind !== kind || q.who !== b.id || q.done || q.turned) continue; if (mine) { q.have = q.need; q.done = true; this.g.toast(`Done. ${this.goal(q)}`); this.g.audio.sfx('discover'); } else this.lapse(q, 'Somebody got there before you.'); } }
  update(dt: number) {
    this.t -= dt; if (this.t > 0) return; this.t = 0.8; const g = this.g, h = Math.floor(this.soc.life.now()), p = g.player;
    for (const q of [...g.hero.quests]) { if (q.kind !== 'escort' || q.turned) continue; const a = this.who(q); if (!a) { this.lapse(q, `${q.giver} did not survive the road.`); continue; } if (g.realm.id !== 'over') continue; const s = this.soc.life.spot(q.target), r = (this.soc.settlements.get(q.target)?.r ?? 40) * 0.72; if (hypot2(p.x - s.x, p.z - s.z) < r && hypot2(a.x - p.x, a.z - p.z) < 26) { this.part(a, q.target); q.have = 1; q.done = true; g.turnIn(a); a.say(voiced(a, { noble: 'We have arrived. Take your coin.', clergy: 'Safe at the gate. Thank you.', merchant: 'Safe ground at last. Good work.', martial: 'Made it clean. Well led.', common: 'Made it safe. Thank you.', outcast: 'We are clear. Much obliged.' }), 6); } }
    if (h === this.hour) return; this.hour = h; for (const q of [...g.hero.quests]) { if (!LIVE.has(q.kind) || q.turned) continue; const gv = g.byId(q.giverId); if (!gv || !gv.alive) { this.lapse(q, `${q.giver} is dead. Nobody is waiting for you now.`); continue; } if (q.kind === 'hunt' && !q.done && !this.soc.hist?.beasts.some((b) => b.id === q.who && b.alive)) this.dead({ id: q.who! }, 'hunt', false); if ((q.kind === 'word' || q.kind === 'blood') && !q.done) { const w = this.who(q); if (!w) this.lapse(q, 'There is nobody left to find.'); else q.target = this.soc.life.here(w) || q.target; } q.from = this.soc.life.here(gv) || q.from; }
  }
}
