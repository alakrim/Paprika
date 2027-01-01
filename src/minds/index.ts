// The world comes to you. Nobody here is a quest giver: these are people with a hearing in the morning, somebody at the door
// for money, a story going round, a brother in the ground. They look about for somebody who is not from here, and there you are.
// Nothing in this file makes trouble up. It goes and finds it (power.ts, schemes.ts, talk.ts) and walks it across the square.
import { clamp, hypot2 } from '../core/math';
import { shortName } from '../game/data';
import type { Game } from '../game/game';
import type { Quest } from '../game/hero';
import type { Option, Part } from '../game/parts';
import type { Actor } from '../sim/actor';
import { NOTION } from '../sim/craft';
import { facet, talent, value } from '../sim/psyche';
import { byTone, socialClass, toneOf, voiced } from '../sim/register';
import type { Fact } from '../sim/talk';
import { Small, told, type Errand, type SmallKind } from './small';

type Kind = 'plead' | 'squeezed' | 'slander' | 'murder' | 'warn' | 'confront' | 'join' | 'teach' | 'heart' | 'show' | SmallKind;
const SMALL = new Set<string>(['lend', 'repay', 'ask', 'after', 'miss', 'word', 'gift', 'tale', 'dream', 'news', 'kid']);
interface Call { who: number; k: Kind; v: number; text: string; w?: number; f?: number; o?: string; said?: boolean; until: number }
/** something you said you would look into */
interface Thread { q: string; k: 'squeezed' | 'slander' | 'murder' | 'word'; a: number; e?: Errand; w: number; f: number; got?: number; /** everybody you have asked about it, which is everybody you could blame for it */ seen?: number[] }
interface Letter { id: number; from: string; loc: string; day: number; text: string; new?: 1 }
const one = (a: { name: string }) => shortName(a.name), pick = <T>(l: T[]) => l[Math.floor(Math.random() * l.length)];

export class Minds implements Part {
  id = 'minds'; private call: Call | null = null; private open: Call | null = null; private t = 3; private next = 0; private asked: Record<string, number> = {}; threads: Thread[] = []; letters: Letter[] = []; clubs: string[] = []; small: Small; private snub = 0;
  pages = [{ id: 'letters', name: 'Letters', draw: (w: HTMLElement) => { const d = document.createElement('div'), h = document.createElement('h3'); h.textContent = 'letters'; d.append(h); if (!this.letters.length) { const p = document.createElement('p'); p.className = 'sub'; p.textContent = 'No letters yet. People send word once they know where to find you.'; d.append(p); } for (const l of [...this.letters].reverse()) { const e = document.createElement('div'), b = document.createElement('b'), s = document.createElement('span'); e.className = 'ev'; b.textContent = `day ${l.day}`; s.textContent = l.text; const f = document.createElement('div'); f.className = 'sub'; f.textContent = `${l.from}, ${this.g.soc.nm(l.loc)}`; e.append(b, s, f); d.append(e); l.new = undefined; } w.append(d); } }];
  constructor(private g: Game) { this.small = new Small(g); }
  private get soc() { return this.g.soc; } private get L() { return this.g.soc.life; } private get T() { return this.g.soc.talk; } private get H() { return this.g.soc.heart; }
  private fresh(a: Actor, k: Kind, days = 9) { const d = this.asked[`${a.id}:${k}`]; return d === undefined || this.g.day - d >= days; }

  // ------------------------------------------------------------------ who is on their way over
  /** the most pressing thing this person could want with a stranger */
  private why(a: Actor): Call | null {
    const g = this.g, m = a.mind!, P = g.player, L = this.L, T = this.T, H = this.H, soc = this.soc, loc = L.here(a), n = L.now() + 4, out: Call[] = [], mk = (k: Kind, v: number, text: string, o: Partial<Call> = {}) => { if (this.fresh(a, k)) out.push({ who: a.id, k, v, text, until: n, ...o }); };
    if (m.thrall || m.babe || a.party || a.companion || !loc) return null; const op = m.opinion, shy = facet(a, 'bold') < 0.35, little = (k: SmallKind, v: number, text: string, o?: Partial<Call>) => { if (k === 'repay' || k === 'after' || g.day - (this.asked[`*:${k}`] ?? -9) >= 1) mk(k, v, text, o); }; if (m.job === 'child') { this.small.why(a, loc, little, true); return out[0] ?? null; }
    const c = soc.power.cases.find((q) => q.acc === a.id && q.word === undefined), cf = c && T.get(c.f);
    if (c && cf && op > -30) {
      const J = L.A(soc.settlements.get(c.loc)?.ruler ?? 0), clean = !!cf.by || !!cf.of;
      const plea = clean ? voiced(a, {
        noble: 'The accusation is false, though my own word carries no weight against gossip.',
        clergy: 'I am innocent of the act, though mere denial moves no magistrate.',
        merchant: 'I never did it, and standing accused in the square will ruin my trade.',
        martial: 'The charge is false. Give me a straight fight, not a public dock.',
        common: "I didn't do it. Everyone says that in the square, I know, yet it's the truth.",
        outcast: 'They pinned this on me because nobody in town speaks for my sort.',
      }) : facet(a, 'honest') > 0.55 ? voiced(a, {
        noble: 'I did it, and I will not lie, though the court exaggerates the harm.',
        clergy: 'I committed the deed, yet the magistrate should hear the full circumstance.',
        merchant: 'I did it, yes, though they make it sound twice as black as it was.',
        martial: 'I did it. I had cause, and I will not crawl for pardon.',
        common: "I did it. I won't deny it to you, though I had my reasons.",
        outcast: "Yeah, I did it. Wouldn't be the first time they punished my kind twice as hard.",
      }) : byTone(a, {
        warm: 'Things went badly out of hand, and the charge leaves out half the truth.',
        blunt: 'They have twisted the whole business to make an example of me.',
        sly: 'Half the witnesses have grudges, and the rest only repeat what they heard.',
        wary: 'They have only half the story, and nobody here will let me speak.',
      });
      const ask = J ? voiced(a, {
        noble: `${one(J)} refuses my counsel. An outsider's impartial testimony may carry weight.`,
        clergy: `${one(J)} has closed an ear to me. Your neutral word might still turn the hearing.`,
        merchant: `${one(J)} won't hear me out. You have no stake here, so ${one(J)} might listen to you.`,
        martial: `${one(J)} won't hear my side. Speak to ${one(J)} before the morning hearing.`,
        common: `${one(J)} won't listen to me. Maybe ${one(J)} will listen to somebody from outside.`,
        outcast: `${one(J)} won't hear a word from me, though ${one(J)} might listen to you.`,
      }) : 'Someone needs to speak for me before the hearing.';
      const lead = voiced(a, {
        noble: 'I am summoned to answer in the square.',
        clergy: 'I am called before the hearing tomorrow.',
        merchant: 'They mean to haul me into the square at dawn.',
        martial: 'They have me up on a charge in the morning.',
        common: "They're standing me in the square tomorrow.",
        outcast: 'The watch is dragging me into the square at dawn.',
      });
      mk('plead', 1.1, `${lead} They say I ${T.first(cf)}. ${plea} ${ask}`, { f: cf.id, o: c.loc });
    }
    const sq = Object.entries(m.ties ?? {}).find(([i, k]) => k === 'squeezer' && L.A(+i)?.mind && L.here(L.A(+i)!) === loc);
    if (sq && (op > 0 || (m.stress ?? 0) > 50) && !this.threads.some((t) => t.a === a.id && t.k === 'squeezed')) {
      const b = L.A(+sq[0])!, J = L.A(soc.settlements.get(loc)?.ruler ?? 0);
      const line = voiced(a, {
        noble: `Keep your voice low. ${b.name} holds an old matter over my house and demands coin each week. ${J ? `If I appeal to ${one(J)}, the scandal becomes public record.` : 'I have no safe recourse.'} You owe nothing to this town. Persuade ${one(b)} to desist.`,
        clergy: `Step aside with me. ${b.name} holds a past indiscretion over me and collects silence money every week. ${J ? `I cannot go to ${one(J)} without laying the whole affair bare.` : 'There is no one safe to confide in.'} Speak with ${one(b)} on my behalf.`,
        merchant: `Keep walking and listen. ${b.name} bleeds my stall every week to keep old business quiet. ${J ? `Going to ${one(J)} would ruin my credit across the market.` : 'Nobody here will cross them.'} You aren't tied to this town. Put a stop to ${one(b)}.`,
        martial: `Eyes forward. ${b.name} has leverage on me and takes silver from my pay each week. ${J ? `${one(J)} would strip my post before hearing the whole story.` : 'I cannot settle this with steel in the street.'} Warn ${one(b)} off for me.`,
        common: `Don't look round. ${b.name} has something on me and comes round for coin every week. ${J ? `I can't go to ${one(J)}, because ${one(J)} would drag it all out in public.` : "There's nobody here I can trust."} You don't live here. Tell ${one(b)} to leave me alone.`,
        outcast: `Keep your head down. ${b.name} knows where I came from and takes half my coin every week. ${J ? `${one(J)} would lock me up faster than ${one(b)}.` : 'Nobody helps my sort.'} Get ${one(b)} off my back.`,
      });
      mk('squeezed', 0.95, line, { w: b.id });
    }
    if (op > -10 && this.threads.length < 6) for (const f of T.facts.values()) {
      if (f.k === 'murder' && !f.by && !f.of && f.b && f.a !== a.id && f.a !== P.id && !T.knows(a, f.id) && g.day - f.day < 14 && (m.kin.includes(f.b) || m.ties?.[f.b] === 'friend') && L.A(f.a)) {
        const cover = pick(['a bad fall', 'heavy drink', 'the night cold', 'a stray blow']);
        const line = voiced(a, {
          noble: `${f.bn} is dead, and the inquiry calls it ${cover}. That is false. Townsfolk guard their tongues around my house, yet they may speak freely to an outsider.`,
          clergy: `${f.bn} has died, and word goes round that it was ${cover}. I knew ${shortName(f.bn ?? 'them')} too well to accept that tale. People answer a stranger more honestly than a neighbour.`,
          merchant: `${f.bn} is dead. They call it ${cover}, though ${shortName(f.bn ?? 'they')} kept clear headed and careful. Folks clam up when I ask, so ask around for me.`,
          martial: `${f.bn} is dead. The watch called it ${cover}. ${shortName(f.bn ?? 'They')} knew how to watch a dark street, and nobody speaks straight when I come asking.`,
          common: `${f.bn} is dead. They told me it was ${cover}, and I don't believe a word of it. People here go quiet when I walk in, though they might talk to you.`,
          outcast: `${f.bn} turned up dead, and they're blaming ${cover}. Nobody buys that. Watch and locals shut up when I ask, so poke around for me.`,
        });
        mk('murder', 1, line, { f: f.id, w: f.a });
      } else if (f.a === a.id && (f.by && f.by !== P.id && f.by !== a.id || f.of) && f.kn > 3 && T.judge(a, f) < 0 && !this.threads.some((t) => t.f === f.id) && T.who(loc, f.id).length > 3) {
        const line = voiced(a, {
          noble: `A false rumour circulates that I ${T.first(f)}. Even peers whisper behind my back. Trace who began it, since my own inquiries only feed the talk.`,
          clergy: `Malicious talk spreads through the parish that I ${T.first(f)}. Neighbours turn aside when I greet them. Find who planted that falsehood.`,
          merchant: `Word is all over the market that I ${T.first(f)}. Customers eye my scales when they pay. Someone started that tale, and they will slip up faster with you asking.`,
          martial: `Somebody has been spreading word that I ${T.first(f)}. Even watchmates look sideways at me. Find out who put that lie on the street.`,
          common: `Folk are saying I ${T.first(f)}. My own neighbours look at my hands when I pay. Somebody started that lie, and if you ask around they won't shut up like they do with me.`,
          outcast: `Word's going round that I ${T.first(f)}. Folk already blame me for half the town's trouble without that added on. Find who started it.`,
        });
        mk('slander', 0.75, line, { f: f.id });
      }
    }
    const hate = H.has(a, 'anger', P.id);
    if (hate > 0.45 && op < -12 && !shy) {
      const e = m.emo!.find((q) => q.k === 'anger' && q.w === P.id);
      mk('confront', 0.6 + hate * 0.4, voiced(a, {
        noble: `Hold right there. ${e?.why ?? 'You know what offence you gave.'} Answer for it now.`,
        clergy: `Wait. ${e?.why ?? 'You know the wrong you did.'} Do not walk past without an answer.`,
        merchant: `Hold on. ${e?.why ?? 'You know what you cost me.'} You don't walk out of town without settling up.`,
        martial: `Stop there. ${e?.why ?? 'You know what you did.'} Say your piece or draw steel.`,
        common: `No, stay where you are. ${e?.why ?? 'You know what you did.'} You owe me an answer right here.`,
        outcast: `Hold up. ${e?.why ?? 'You know what you pulled.'} Thought I'd let that slide?`,
      }));
    }
    if (op > 32) {
      const foe = g.actors.find((b) => b.alive && b.mind && !b.companion && b !== a && (b.mind.foes.includes(P.id) || b.mind.opinion < -62 && b.mind.brave > 0.5) && this.fresh(b, 'warn', 12));
      if (foe) {
        const place = soc.nm(L.here(foe) || foe.mind!.home);
        const lead = byTone(a, {
          warm: `Watch yourself on the road. ${foe.name} over in ${place} holds a dark grudge against you.`,
          blunt: `Listen quick. ${foe.name} in ${place} means to settle a score with you.`,
          sly: `Keep this quiet, since we never spoke. ${foe.name} in ${place} has been asking after you with bad intent.`,
          wary: `Don't stay in the open here. ${foe.name} in ${place} is nursing a grudge against you.`,
        });
        mk('warn', 0.7, `${lead} ${foe.mind!.plan ? `Word is they plan to ${foe.mind!.plan.s[foe.mind!.plan.i]?.s ?? 'make a move soon'}.` : 'Keep your blade loose and your back to stone.'}`, { w: foe.id });
      }
    }
    const o = soc.orgs.of(a).find((q) => q.kind === 'circle' && q.head === a.id && !this.clubs.includes(q.id));
    if (o && op > 6) mk('join', 0.5, voiced(a, {
      noble: `Several of us gather under ${o.name}. Our single rule is plain: ${String((o.data as { word?: string }).word ?? 'attend when able')}. You carry yourself well enough to join.`,
      clergy: `A circle of us meets as ${o.name}. The rule is ${String((o.data as { word?: string }).word ?? 'come when you can')}. You listen with care, and you are welcome.`,
      common: `Some of us meet together as ${o.name}. Only one rule: ${String((o.data as { word?: string }).word ?? 'come when you can')}. Come sit with us if you've an evening free.`,
    }), { o: o.id });
    if (m.age < 27 && m.awe > 26 && op > -5 && m.ties?.[P.id] !== 'master') {
      const deed = soc.repute.deeds.at(-1)?.text ?? 'held your ground in real fights';
      mk('teach', 0.55, voiced(a, {
        martial: `I watched how you handle steel since the gate. Correct my footwork so I stop dropping my guard.`,
        noble: `They say you ${deed}. Show me the proper stance so I do not embarrass my house in a duel.`,
        common: `Word is you ${deed}. I train in the yard after dusk, and I want someone who knows real steel to check my stance.`,
      }));
    }
    const lo = m.emo?.find((e) => e.k === 'love' && e.v > 0.35 && e.w && e.w !== m.spouse && e.w !== P.id), b = lo ? L.A(lo.w!) : null;
    if (b?.mind && !m.spouse && !b.mind.spouse && op > 8 && L.here(b) === loc && m.plan?.k !== 'court') {
      mk('heart', 0.55, byTone(a, {
        warm: `It is about ${b.name}. ${shy ? 'Every time I try to speak up, my nerve gives out.' : 'I want to ask them properly, though I keep putting it off.'} Should I speak today?`,
        blunt: `Tell me straight about ${b.name}. Should I lay my cards on the table today or drop it?`,
        sly: `Between us, I have an eye on ${b.name}. Worth making a move now, or wait?`,
        wary: `I keep hesitating over ${b.name}. ${shy ? 'I lose my voice whenever they pass.' : 'I worry I will only make a fool of myself.'} Should I say something?`,
      }), { w: b.id });
    }
    const i = soc.craft.known(a).find((q) => q.by === a.id && g.day - q.day < 5);
    if (i && op > -10) mk('show', 0.6, `Take a look at this design I worked out: ${NOTION[i.id].name[0].toUpperCase() + NOTION[i.id].name.slice(1)}. ${facet(a, 'modest') > 0.6 ? 'Tell me plainly if you think it has real use.' : 'No craftsman in town has built anything like it.'}`, { o: i.id });
    if (!out.some((q) => q.v >= 0.7)) this.small.why(a, loc, little, this.threads.length > 5 || this.threads.some((t) => t.k === 'word' && t.a === a.id));
    return out.sort((x, y) => y.v - x.v + (SMALL.has(x.k) && SMALL.has(y.k) ? (Math.random() - 0.5) * 0.3 : 0))[0] ?? null;
  }
  update(dt: number) {
    this.t -= dt; if (this.t > 0) return; this.t = 2.5; const g = this.g, P = g.player, now = this.L.now();
    if (this.letters.some((l) => l.new) && g.realm.id === 'over' && !g.paused) { const l = this.letters.find((q) => q.new)!; l.new = undefined; g.toast(`A letter from ${l.from} has arrived in your Chronicle.`); }
    if (this.call) {
      const a = g.byId(this.call.who);
      if (!a?.alive || !a.active || now > this.call.until || a.target) {
        if (a?.alive && a.active && this.call.said && !a.target) { this.snub++; this.next = now + 2 + Math.min(6, this.snub * 1.5); }
        if (a?.alive && a.active && this.call.said && !a.target) a.say(this.call.k === 'kid' ? "You're no fun at all." : voiced(a, {
          noble: 'Very well. Keep your own haste.',
          clergy: 'Another hour, then.',
          merchant: 'Suit yourself. Time is coin.',
          martial: 'Suit yourself.',
          common: 'Never mind, it can wait.',
          outcast: 'Forget I spoke.',
        }), 5);
        this.call = null;
      }
      return;
    }
    if (now < this.next || g.realm.id !== 'over' || g.paused || g.busy || g.staged || P.mount || !P.alive || g.active.some((b) => b.target === P)) return; let best: Call | null = null;
    for (const a of g.active) { if (!a.mind || !a.alive || a.target || a.downed || a.anim === 'sleep' || a.task?.kind === 'errand' || a.task?.say === 'trial' || this.L.summoned(a) || hypot2(a.x - P.x, a.z - P.z) > 30 || Math.random() < 0.5) continue; const c = this.why(a); if (c && c.v + Math.random() * 0.4 > (best?.v ?? 0.6)) best = c; }
    if (!best) { this.next = now + 0.12; return; } const a = g.byId(best.who)!; this.call = best; this.next = now + (SMALL.has(best.k) ? 3.6 : 2.6); this.asked[`${a.id}:${best.k}`] = g.day; if (SMALL.has(best.k)) this.asked[`*:${best.k}`] = g.day; if (best.k === 'warn' && best.w) this.asked[`${best.w}:warn`] = g.day; a.route = null; a.task = { kind: 'errand', x: P.x, z: P.z, t: 0, dur: 40, stage: 0, who: P.id, say: 'come' };
  }
  /** they have caught up with you, a little out of breath */
  came(a: Actor): string | null {
    const c = this.call; if (!c || c.who !== a.id) return null;
    if (!c.said) { c.said = true; c.until = this.L.now() + 0.7; } else return null;
    const shy = facet(a, 'bold') < 0.4;
    if (c.k === 'kid') return pick(['Wait up! Hold on!', 'Hey, wait for me!', 'Slow down a second!']);
    if (c.k === 'repay') return voiced(a, {
      noble: 'A moment. I have the sum I owe you.',
      clergy: 'Peace, friend. I have brought your coin.',
      merchant: 'Hold on, I have your repayment ready.',
      martial: 'Hold up. Here is what I owe you.',
      common: "Wait up! I've got your coin right here.",
      outcast: 'Hey. Got your silver, take it.',
    });
    if (c.k === 'gift') return voiced(a, {
      noble: 'Stay a moment. I brought you a token.',
      clergy: 'Wait a moment. I brought a small provision for your road.',
      merchant: 'Hold on, I set something aside for you.',
      martial: 'Hold up. Take this before you go.',
      common: "Wait a minute, I've got something for you.",
      outcast: 'Hold on. Brought this for you.',
    });
    if (c.k === 'tale') return byTone(a, { warm: 'Wait, you have to hear what happened.', blunt: 'Hold on, listen to this.', sly: 'Keep close and listen a second.', wary: 'Keep your voice down and hear this.' });
    if (c.k === 'after') return byTone(a, { warm: 'There you are! I have news about that advice.', blunt: 'You. I have been looking for you.', sly: 'There you are. Remember what you told me?', wary: 'Wait. We need to talk about what you told me.' });
    if (c.k === 'confront') return voiced(a, {
      noble: 'Stand where you are. We have an account to settle.',
      clergy: 'Hold. You will answer for what you did.',
      merchant: 'Stop right there. You owe me an answer.',
      martial: 'Hold right there. You and I are not finished.',
      common: "Don't walk off! I want a word with you.",
      outcast: "Stay right there. We're settling this.",
    });
    if (shy) return byTone(a, { warm: 'Pardon me, could you spare a quick word?', blunt: 'Excuse me. A moment of your time.', sly: 'Pardon me. Quiet word, if you please.', wary: 'Sorry to stop you. Have you a safe minute?' });
    return voiced(a, {
      noble: 'A moment of your time, traveller.',
      clergy: 'Peace to you. May I speak with you privately?',
      merchant: 'Hold a moment. You look like someone who listens.',
      martial: 'Hold up. I need an outsider for a minute.',
      common: "Wait a minute. You're not from here, are you? Can we talk?",
      outcast: 'Hold up. You have no friends in the watch, right? Spare a minute.',
    });
  }
  met(a: Actor): string | null { const c = this.call; if (c?.who === a.id) { this.open = c; this.call = null; this.snub = 0; return c.text; } if (this.open?.who !== a.id) this.open = null; return null; }

  // ------------------------------------------------------------------ what you can say back
  private like(a: Actor, d: number) { const m = a.mind!; m.opinion = clamp(Math.round(m.opinion + d), -100, 100); }
  private take(a: Actor, k: Thread['k'], w: number, f: number, text: string, goal: string, gold: number): string {
    const id = `minds-${k}-${a.id}-${this.g.day}`, m = a.mind!;
    this.threads.push({ q: id, k, a: a.id, w, f });
    this.g.accept({ id, giver: a.name, giverId: a.id, from: m.home, text, kind: 'part', part: this.id, goal, at: null, target: m.home, need: 1, have: 0, done: false, turned: false, reward: { gold: Math.round(gold + m.gold * 0.3), xp: 140, tier: 2 } } as Quest);
    this.like(a, 6); this.H.feel(a, 'hope', 0.4, undefined, 'Somebody said they would look into it.'); this.open = null;
    return voiced(a, {
      noble: 'Your aid is noted. Settle it cleanly and without gossip.',
      clergy: 'I thank you. Go in discretion, and return when the truth is clear.',
      merchant: 'Good. Keep my name out of it until it is settled.',
      martial: 'Good. Let me know the moment it is done.',
      common: "Thank you. I'll keep out of sight until you come back.",
      outcast: "Right. Don't mention my name while you're asking around.",
    });
  }
  private quest(t: Thread) { return this.g.hero.quests.find((q) => q.id === t.q && !q.turned); }
  private solve(t: Thread, goal: string) { const q = this.quest(t); if (!q || q.done) return; q.done = true; q.have = 1; q.goal = goal; this.g.toast(goal); this.g.audio?.sfx('discover'); }
  talk(a: Actor): Option[] {
    const g = this.g, m = a.mind!, soc = this.soc, L = this.L, T = this.T, H = this.H, P = g.player, out: Option[] = [], c = this.open?.who === a.id ? this.open : null, w = c?.w ? L.A(c.w) : null, f = c?.f ? T.get(c.f) : null, end = <X>(x: X) => { this.open = null; return x; }, say = (text: string, act: () => string) => out.push({ text, act });
    if (c) switch (c.k) {
      case 'plead': {
        const J = L.A(soc.settlements.get(c.o ?? '')?.ruler ?? 0);
        say('I will speak for you.', () => {
          this.vouch(c.f!, 1); this.like(a, 14); H.feel(a, 'hope', 0.6, undefined, 'Somebody is going to speak for me.');
          return end(J ? `Speak to ${one(J)} before morning. ${facet(J, 'fair') > 0.6 ? `${one(J)} at least weighs evidence fairly.` : `${one(J)} has little patience, so keep your case brief.`}` : 'Thank you. At least someone is willing to speak.');
        });
        say('Did you do it?', () => {
          const clean = !!f?.by || !!f?.of, tell = 0.35 + g.hero.rank('voice') * 0.1 + (1 - talent(a, 'cunning')) * 0.3 > Math.random();
          return clean ? pick(['No. I swear it on my name.', 'No, and I am tired of repeating it to deaf ears.']) : facet(a, 'honest') > 0.55 ? 'Yes. I had my reasons, though they will not clear me.' : `No.${tell ? ' (Their eyes dart toward the gate.)' : ' Not a bit of it.'}`;
        });
        say('You will have to stand there on your own.', () => {
          this.like(a, -12);
          return end(voiced(a, {
            noble: 'I expected no better from a passerby.',
            clergy: 'Then I place my case in higher hands.',
            merchant: 'Should have known better than to ask for free help.',
            martial: 'Fine. I will face the square myself.',
            common: 'I figured as much. Sorry for troubling you.',
            outcast: 'Figures. Nobody sticks their neck out for nothing.',
          }));
        });
        break;
      }
      case 'squeezed': if (w) say(`I will have a word with ${one(w)}.`, () => this.take(a, 'squeezed', w.id, 0, `${w.name} is being paid by ${a.name} to keep quiet. It has to stop, and nobody is to know what it was about.`, `Make ${w.name} leave ${one(a)} alone`, 24)); say('Pay, or tell everyone yourself. Those are the two doors.', () => { if (facet(a, 'nerve') + value(a, 'truth') > 1.15) { m.plan = soc.schemes.make('confess', a) ?? m.plan; this.like(a, 6); return end('If I tell them all myself, they lose every hook in me. It will hurt, though at least it ends.'); } this.like(a, -5); return end('I know my choices well enough. I have been staring at them all winter.'); }); break;
      case 'slander': if (f) say('I will find out who said it first.', () => this.take(a, 'slander', f.by || 0, f.id, `People are saying that ${a.name} ${T.tell(f)}. It is not true. Somebody started it. Ask people who told them, and then ask that person.`, `Find out who first said that ${one(a)} ${T.tell(f)}`, 16)); say('Is it true?', () => 'If it were true I would hardly be asking you to dig into it.'); say('It will pass.', () => { this.like(a, -4); return end('Talk lingers in a town this size long after the truth fades.'); }); break;
      case 'murder': if (f) say('I will ask.', () => this.take(a, 'murder', f.a, f.id, `${f.bn} is dead, and ${a.name} does not believe what they were told about it. Somebody here knows. Ask people what happened, and watch the ones who answer too quickly.`, `Find out what happened to ${f.bn}`, 34)); say('Let the dead lie.', () => { this.like(a, -10); return end(`${shortName(f?.bn ?? 'They')} did not die by accident, and everyone here is covering it up.`); }); break;
      case 'confront':
        say('I was wrong. I am sorry.', () => {
          const ok = facet(a, 'forgive') * 0.8 + g.hero.rank('voice') * 0.08 + Math.random() * 0.5 > 0.55;
          if (ok) {
            H.drop(a, 'anger', P.id, 0.9); this.like(a, 24); H.remember(a, 'The stranger in the scarf apologized openly in the street.', { e: 'relief', v: 62, w: P.id });
            return end(byTone(a, {
              warm: 'All right. It takes nerve to admit that openly. Let us leave it behind us.',
              blunt: 'Good. At least you own up to it. Move on.',
              sly: 'An apology in public is worth something. Keep your word from now on.',
              wary: 'All right. Keep your distance for a while and we are square.',
            }));
          }
          H.drop(a, 'anger', P.id, 0.3); this.like(a, 5);
          return end('Words are cheap. Stay out of my path until I cool down.');
        });
        say('And what are you going to do about it?', () => {
          this.like(a, -14); m.awe = clamp(m.awe + 3, 0, 100);
          if (m.temper * 0.6 + facet(a, 'nerve') * 0.5 > 0.72) { m.dream = 'revenge'; if (!m.foes.includes(P.id)) m.foes.push(P.id); return end('Not here, not today. Remember my face.'); }
          m.dread = clamp(m.dread + 12, 0, 100);
          return end('Nothing right now. Just know I have not forgotten.');
        });
        break;
      case 'warn': say('Thank you. I will sleep facing the door.', () => { this.like(a, 5); return end('Keep your eyes open. If anyone asks, we never spoke.'); }); break;
      case 'join': { const o = soc.orgs.all.get(c.o ?? ''); if (o) say('I will come.', () => { this.clubs.push(o.id); for (const b of soc.orgs.members(o)) if (b.mind) { this.like(b, b === a ? 16 : 9); H.remember(b, `The stranger in the scarf came to ${o.name} and made good company.`, { e: 'joy', v: 34, w: P.id }); } soc.orgs.note(o, 'A stranger in a red scarf has started coming.'); g.xp(50); return end('Good. Come by after dusk when the hall is quiet.'); }); say('I am not one for rooms.', () => end('The door stays open if you change your mind.')); break; }
      case 'teach': say('Your feet. It is all feet. Stand here.', () => { soc.craft.practise(a, 8, 'arms', 22); (m.ties ??= {})[P.id] = 'master'; this.like(a, 20); m.worth = Math.min(1, m.worth + 0.2); H.feel(a, 'pride', 0.7, P.id, 'You showed me how to stand.'); H.remember(a, 'The stranger adjusted my stance by an inch, and my balance locked right in.', { e: 'pride', v: 80, w: P.id }); if (facet(a, 'nerve') > 0.55 && Math.random() < 0.5) m.dream = 'glory'; return end('Like this? That shifts my whole reach. I feel steady now.'); }); say('Go home and learn to make something.', () => { this.like(a, -4); if (Math.random() < 0.4) m.dream = 'master'; H.remember(a, 'I asked the stranger to train me, and got told to go home and learn a trade.', { e: 'shame', v: 46, w: P.id }); return end('That is what my elders tell me. I asked you because I wanted real training.'); }); break;
      case 'heart': if (w) { say('Say it. Today. Badly, if you have to.', () => { const back = L.bond(w, a.id); H.feel(a, 'hope', 0.8, w.id, `I am going to say it to ${one(w)}.`); m.dream = 'family'; delete m.did.court; m.plan = null; m.rested = 0; L.bind(a, w, 14, false); if (back > 0) L.bind(w, a, 10, false); H.remember(a, 'I asked a stranger whether to speak up, and they told me to say it today.', { e: 'hope', v: 58, w: w.id }); this.like(a, 8); return end('Right. Even if I stumble through it, I will say it today.'); }); say(`${one(w)} is not looking your way.`, () => { const true_ = L.bond(w, a.id) < 12; H.drop(a, 'love', w.id, 0.6); H.feel(a, 'grief', 0.4, w.id, `It was not going to be ${one(w)}.`); this.like(a, true_ ? 4 : -4); return end('I feared as much. Better to hear it plainly from an outsider.'); }); } break;
      case 'show': { const n = NOTION[c.o ?? '']; if (n) { say('Show me.', () => { this.like(a, 14); H.feel(a, 'pride', 0.6, P.id, 'You asked how it worked, and then you listened.'); g.xp(30); return end(`${n.how[0].toUpperCase() + n.how.slice(1)}. Simple once you see the joint, though nobody here tried it.`); }); say('It will never catch on.', () => { this.like(a, -10); H.feel(a, 'shame', 0.4, P.id); return end('Wait until you see it put to work.'); }); } break; }
      default: this.small.talk(a, c, say, end, (e, f) => { f(); const d = L.A(e.b)!, to = L.here(d) || d.mind!.home, r = this.take(a, 'word', d.id, 0, `${a.name} wants something said to ${d.name}, in ${soc.nm(to)}: ${e.say}.`, `Find ${d.name} in ${soc.nm(to)} and say it`, 12); this.threads[this.threads.length - 1].e = e; const q = g.hero.quests.find((k) => k.id === this.threads[this.threads.length - 1].q); if (q) q.target = to; return pick([r, 'Give them my exact words, or say it plainly as you can.']); }, (b, k) => this.trace(b, k));
    }
    this.small.dun(a, say, () => this.once(a, 'dun'));
    for (const t of [...this.threads]) if (t.k === 'word' && t.w === a.id && t.e) { const q = this.quest(t), s = L.A(t.a); if (q && !q.done) say(`${shortName(q.giver)} asked me to tell you something. <small>${t.e.say}</small>`, () => { q.done = true; q.have = 1; q.giverId = a.id; q.giver = a.name; const an = s?.name ?? q.text.split(' wants something said')[0], line = told(a, s, an, t.e!.mood); g.turnIn(a); return line; }); }
    // the person at the top of the square, the night before
    if (soc.settlements.get(L.here(a))?.ruler === a.id) for (const k of soc.power.cases.filter((q) => q.loc === L.here(a) && !q.heard).slice(0, 2)) { const x = L.A(k.acc), kf = T.get(k.f); if (!x || !kf) continue; const eff = clamp(0.24 + m.opinion / 220 + m.awe / 320 + g.hero.rank('voice') * 0.05, 0.04, 0.8); say(`About ${x.name}. It was not them. <small>speak at the hearing</small>`, () => { k.heard = 1; k.word = (k.word ?? 0) + eff; if (value(a, 'justice') > 0.7 && (kf.by || kf.of)) k.word += 0.12; return eff > 0.4 ? `Very well. I will question the witnesses again before passing judgment on ${one(x)}.` : 'I will note your word alongside the testimony already taken.'; }); say(`About ${x.name}. They ${T.plural(T.tell(kf))}. I would swear to it.`, () => { k.heard = 1; k.word = (k.word ?? 0) - eff; return 'That is clear enough. Your testimony will be read at the morning hearing.'; }); }
    for (const t of this.threads) { const q = this.quest(t); if (!q || q.done) continue; const v = L.A(t.a); if (!v || t.k === 'word') continue; if (a === v && t.k !== 'squeezed') for (const i of (t.seen ?? []).slice(-5)) { const b = L.A(i); if (b) say(`It was ${b.name}. <small>be sure</small>`, () => this.blame(a, b, t)); } if (t.k === 'squeezed' && t.w === a.id) this.lean(a, v, t, say); if (t.k === 'murder' && a !== v) { const k = T.get(t.f); if (k) say(`What happened to ${k.bn}?`, () => { this.note(t, a); return this.probe(a, k, t); }); } if (t.k === 'slander' && a !== v) { const k = T.get(t.f); if (k && T.knows(a, k.id)) say(`Who told you that ${one(v)} ${T.tell(k)}?`, () => { this.note(t, a); return this.trace(a, k); }); } }
    return out;
  }
  private vouch(f: number, d: number) { const c = this.soc.power.cases.find((q) => q.f === f); if (c) c.word = (c.word ?? 0) + d * 0.05; }
  private note(t: Thread, a: Actor) { t.seen = [...(t.seen ?? []).filter((i) => i !== a.id), a.id].slice(-9); }
  private once(a: Actor, k: string) { const q = `${a.id}:${k}`; if (this.asked[q] === this.g.day) return false; this.asked[q] = this.g.day; return true; }
  /** nobody checks. They asked you because they were going to believe you */
  private blame(a: Actor, b: Actor, t: Thread): string { const f = this.T.get(t.f), q = this.quest(t); if (!q || !f) return 'It does not matter now.'; const real = t.k === 'murder' ? f.a : f.by || t.got || 0; t.got = b.id; if (b.id !== real) t.w = b.id; q.done = true; q.have = 1; this.g.turnIn(a); return pick([`${one(b)}. I greeted ${one(b)} in the street this morning without knowing.`, `${one(b)}. You are certain? I will settle this with ${one(b)} myself.`, `So it was ${one(b)}. At least now I have a true name.`]); }
  /** talking to somebody who lives off somebody else’s bad night */
  private lean(a: Actor, v: Actor, t: Thread, say: (t: string, f: () => string) => void) {
    const g = this.g, m = a.mind!, P = g.player, H = this.H, T = this.T, L = this.L, free = (how: string) => { delete v.mind!.ties?.[a.id]; if (m.ties) delete m.ties[v.id]; H.feel(v, 'relief', 1, P.id, `${one(a)} has stopped coming.`); this.solve(t, `Tell ${v.name} it is over`); return how; }, sec = this.soc.parley.hold(a), cost = Math.round(26 + m.greed * 40);
    say(`${one(v)} has paid enough. It stops. <small>frighten them</small>`, () => { if (!this.once(a, 'lean')) return 'You already made your threat today.'; const p = 0.2 + m.dread / 110 + m.awe / 170 + g.hero.level * 0.025 + g.hero.rank('voice') * 0.06 - facet(a, 'nerve') * 0.42; this.like(a, -22); if (Math.random() < p + 0.15) { m.dread = clamp(m.dread + 26, 0, 100); H.feel(a, 'dread', 0.8, P.id, 'You came about the money.'); return free('Keep your voice down. Take your silver and drop it. I am done with them.'); } if (Math.random() < 0.4) { const b = T.burden(v); if (b) { b.sec = undefined; for (const x of L.near(a).slice(0, 8)) T.learn(x, b, 88, a.id); L.shake(v); delete v.mind!.ties?.[a.id]; H.feel(v, 'shame', 1, a.id, `${one(a)} told everybody.`); this.solve(t, `${v.name} has nothing left to hide. Tell them so`); return `You want a show? Hear this, everyone: ${one(v)} ${T.tell(b)}. Now nobody owes anybody a copper.`; } } return pick(['Save your breath. You are not the first hired muscle sent my way.', `Did ${one(v)} send you? Tell ${one(v)} the price just went up.`]); });
    if (g.hero.gold >= cost) say(`Here. You have forgotten all about it. <small>${cost} coin</small>`, () => { g.hero.gold -= cost; m.gold += cost; g.audio?.sfx('coin'); return free('What debt? I have no business with them.'); }); if (sec) say(`I know that you ${T.plural(T.tell(sec))}. So now everybody has something.`, () => { this.like(a, -30); H.feel(a, 'dread', 0.7, P.id, 'You know mine.'); return free('Hold on. Keep your voice down. Keep mine quiet and I will leave them alone.'); });
    say(`What have you got on ${one(v)}?`, () => { const b = T.burden(v); if (b && facet(a, 'modest') < 0.62) { this.soc.parley.hear(b, one(a)); return `${one(v)} ${T.tell(b)}. That secret is easily worth a few coin a week.`; } return 'If I gave that away for free, I would lose my hold.'; });
  }
  /** pull on a rumour and see whose hand it is in */
  trace(a: Actor, f: Fact): string {
    const T = this.T, m = a.mind!, k = T.knows(a, f.id), g = this.g; if (!k) return 'Told me what?'; const made = f.by === a.id || f.of !== undefined && k[2] === a.id; const src = k[2] && k[2] !== a.id && k[2] !== g.player.id ? g.byId(k[2]) : null; if (!made && m.opinion < -30) return 'I do not remember, and I have no wish to help you.';
    if (made) { const slip = 0.3 + g.hero.rank('voice') * 0.12 + facet(a, 'honest') * 0.35 + this.H.has(a, 'guilt') * 0.4 + m.dread / 200 > Math.random(), v = g.byId(f.a); if (slip && this.once(a, 'slip')) { const s = [...T.facts.values()].find((q) => q.k === 'slander' && q.a === a.id && q.b === f.a) ?? T.make('slander', a, v?.mind ? v : null, { size: 0.6, loc: f.loc }); this.soc.parley.hear(s, one(a)); this.H.feel(a, 'shame', 0.5, f.a); for (const t of this.threads) if (t.f === f.id && this.quest(t)) { t.got = a.id; this.solve(t, `It was ${a.name}. Tell ${shortName(f.an)}`); } return f.by ? pick(['All right, nobody told me. I started it myself out of spite and did not expect it to spread this far.', 'I only meant it as idle talk. I never thought half the town would repeat it.']) : pick([`Nobody told me. I guessed wrong from how ${shortName(f.an)} acted, and spoke too soon.`]); } this.once(a, 'slip'); for (const t of this.threads) { const q = this.quest(t); if (t.f === f.id && q && !q.done) q.goal = `${a.name} answered too quickly. Ask again tomorrow, or tell ${shortName(f.an)} what you think`; } return pick(['Everyone in the market was saying it before noon.', 'I heard it at the tavern, same as half the street.']); }
    if (k[2] === 0) return 'Nobody told me. I saw it with my own eyes across the square.'; if (!src?.mind) return k[2] === g.player.id ? 'You told me yourself, earlier.' : 'A traveller who already left town.'; if (!src.alive) return `${src.name} told me, though there is no asking ${one(src)} now.`; const at = this.L.here(src); return `${src.name} did. ${at === this.L.here(a) ? pick(['Still in town. Try the market or the tavern.', 'Around the square somewhere, talking to neighbours.']) : `You will find ${one(src)} over in ${this.soc.nm(at || src.mind.home)}.`}`;
  }
  /** what happened? The answers are all in there. They are in there with other things */
  private probe(a: Actor, f: Fact, t: Thread): string {
    const T = this.T, L = this.L, H = this.H, m = a.mind!, g = this.g, k = T.knows(a, f.id), v = shortName(f.bn ?? 'them'), kill = L.A(f.a), found = () => { t.got = f.a; this.soc.parley.hear(f, one(a)); this.solve(t, `It was ${f.an}. Decide who to tell, and tell ${this.quest(t)?.giver ?? 'them'}`); }; if (m.job === 'child') return k ? 'I am not allowed to say who I saw out at night.' : `${v} gave me a plum once.`;
    if (kill && a === kill) { if (H.has(a, 'guilt') > 0.5 && facet(a, 'honest') > 0.5) { found(); return `I wondered when someone would come asking. Yes, I killed them. I will not run from it.`; } if (0.3 + g.hero.rank('voice') * 0.1 + (1 - talent(a, 'cunning')) * 0.3 > Math.random()) { const q = this.quest(t); if (q) q.goal = `${a.name} answered a question you had not asked. Find somebody who saw`; return pick([`Terrible business. I was indoors all night from dusk onward.`, `${v} had plenty of enemies. Why ask me?`]); } return `Terrible business. ${v} owed me nothing, and I had no quarrel there.`; }
    if (k) { const loyal = kill ? L.bond(a, kill.id) : 0, scared = kill ? (kill.mind!.dom ?? 20) / 100 * (1.2 - facet(a, 'nerve')) : 0; if (loyal > 42) return 'Drop the inquiry if you value your skin. That is fair warning.'; if (m.opinion / 100 + facet(a, 'honest') * 0.4 + L.bond(a, f.b ?? 0) / 160 + value(a, 'justice') * 0.4 - scared > 0.25) { found(); return k[2] === 0 ? `I saw it. It was ${f.an}. I have kept quiet out of fear, though now you know.` : `Word is it was ${f.an}. ${this.g.byId(k[2]) ? `I had it straight from ${one(this.g.byId(k[2])!)}, who does not invent tales.` : 'I believe it.'}`; } return pick(['I saw nothing from the back lane.', 'Ask somebody without kin in this town. I have family to protect.']); }
    const W = T.who(L.here(a), f.id).filter((b) => b !== a && b !== kill), b = W.sort((x, y) => L.bond(a, y.id) - L.bond(a, x.id))[0]; if (b && (L.bond(a, b.id) > 6 || talent(a, 'wit') > 0.5 || Math.random() < 0.35)) return `I cannot say for sure, though ${b.name} has acted strange ever since. ${pick(['Skips the tavern and pays in exact copper.', 'Crosses the street whenever the watch walks past.', 'Jumps at every knock on the shutter.'])}`; return pick([`${v} is dead, and that is all anyone in this town will say.`, 'I was asleep all night and heard nothing outside.']);
  }
  turned(q: Quest, a: Actor) {
    const t = this.threads.find((k) => k.q === q.id); this.threads = this.threads.filter((k) => k !== t); if (!t) return; if (t.k === 'word') { this.carried(t, a); return; } const T = this.T, H = this.H, soc = this.soc, P = this.g.player, m = a.mind!, w = t.got ? this.L.A(t.got) : this.L.A(t.w); (m.ties ??= {})[P.id] = 'saviour'; H.drop(a, 'dread', undefined, 0.6); m.stress = Math.max(0, (m.stress ?? 0) - 25);
    if (t.k === 'squeezed') { H.remember(a, `Nobody came to extort me this week. I can finally breathe.`, { e: 'relief', v: 82, w: P.id }); soc.record('player', `${a.name} of ${soc.nm(m.home)} settled three old shop debts in one morning.`, { loc: m.home }); }
    if (t.k === 'slander') { const f = T.get(t.f); if (f) for (const b of T.who(m.home, f.id)) { const k = T.knows(b, f.id); if (k) k[1] *= 0.4; } if (w?.mind) { const s = T.make('slander', w, a, { size: 0.8, loc: m.home, of: f && f.by && f.by !== w.id ? f.id : undefined }); s.kn = 1; T.learn(a, s, 96, 0); for (const b of this.L.near(a).slice(0, 5)) T.learn(b, s, 80, a.id); H.feel(a, 'anger', 0.8, w.id, `It was ${one(w)} who spread the lie.`); this.L.bind(a, w, -40, false); (m.ties ??= {})[w.id] = 'betrayer'; H.remember(a, `It was ${w.name} who slandered me after eating at my table.`, { e: 'anger', v: 70, w: w.id }); } }
    if (t.k === 'murder') { const f0 = T.get(t.f), wrong = !!f0 && !!w && f0.a !== w.id, f = wrong ? T.make('murder', w!, (this.g.byId(f0!.b!) ?? null) as Actor | null, { size: 1, loc: f0!.loc, of: f0!.id }) : f0; if (f && !f.bn) { f.b = f0?.b; f.bn = f0?.bn; } if (f && w?.mind) { T.learn(a, f, 98, 0); H.feel(a, 'anger', 1, w.id, `${one(w)} killed ${shortName(f.bn ?? 'them')}.`); this.L.bind(a, w, -90, false); H.remember(a, `${w.name} did it. I have a true name now.`, { e: 'anger', v: 90, w: w.id }); if (value(a, 'justice') + facet(a, 'fair') > 0.95 + Math.random() * 0.3) soc.power.charge(a, f, a); else { m.dream = 'revenge'; if (!m.foes.includes(w.id)) m.foes.push(w.id); m.plan = null; m.rested = 0; } } }
  }
  /** a thing said in one town and heard in another */
  private carried(t: Thread, b: Actor) {
    const H = this.H, P = this.g.player, a = this.L.A(t.a), e = t.e; if (!e) return; if (a === b) { const d = this.T.get(t.f); void d; H.feel(b, 'grief', 0.8, t.w, 'I sent somebody to say it, and there was nobody to say it to.'); H.remember(b, 'I finally sent word, and the messenger came back with nobody left to hear it.', { e: 'grief', v: 82, w: t.w }); return; }
    if (e.mood === 'grief') H.feel(b, 'grief', 0.6, t.a, `Somebody came with news from ${a ? one(a) : 'home'}.`); else H.feel(b, e.mood === 'peace' ? 'relief' : 'joy', 0.7, t.a, `${a ? one(a) : 'Somebody'} sent word.`); H.remember(b, `A stranger in a red scarf came a long way to tell me ${e.say}.`, { e: e.mood === 'grief' ? 'grief' : 'love', v: 70, w: t.a });
    if (!a?.mind) return; this.L.bind(b, a, e.mood === 'peace' ? 34 : 16, false); this.L.bind(a, b, e.mood === 'peace' ? 26 : 12, false); H.drop(b, 'anger', a.id, 0.7); H.drop(a, 'anger', b.id, 0.7); if (b.mind!.ties?.[a.id] === 'rival') delete b.mind!.ties[a.id]; this.like(a, 24); H.feel(a, 'thanks', 0.7, P.id, 'You went, and you said it.'); H.remember(a, `Word came back from ${one(b)}. The stranger kept their promise.`, { e: 'thanks', v: 68, w: P.id });
    this.letters.push({ id: a.id, from: a.name, loc: a.mind.home, day: this.g.day, new: 1, text: `${one(b)} wrote back at last. ${e.mood === 'peace' ? 'Four short lines, still stubborn, yet they want to talk.' : e.mood === 'grief' ? 'They are coming home as soon as the roads clear.' : 'They asked about the harvest and thanked you for bringing word.'}` }); if (this.letters.length > 20) this.letters.shift(); if (e.mood === 'grief' && !b.party && !b.mind!.plan && a.mind.home !== b.mind!.home) { b.mind!.rested = 0; b.mind!.fun = 0; }
  }
  ended(a: Actor, k: string, ok: boolean) { this.small.ended(a, k, ok); }
  death(a: Actor) { const sad = this.small.death(a); if (sad) this.g.toast(sad); for (const t of [...this.threads]) { const q = this.quest(t); if (!q) { this.threads = this.threads.filter((k) => k !== t); continue; } if (t.a === a.id) { this.g.hero.quests = this.g.hero.quests.filter((k) => k !== q); this.threads = this.threads.filter((k) => k !== t); this.g.toast(`${a.name} is dead. There is nobody to tell.`); } else if (!q.done && t.w === a.id && t.k === 'word') { q.target = q.from; this.solve(t, `${a.name} is dead. Somebody has to go back and tell ${q.giver}`); } else if (!q.done && t.w === a.id && t.k !== 'murder') this.solve(t, t.k === 'squeezed' ? `${a.name} will not be asking anybody for anything. Tell ${q.giver}` : `Whoever started it is dead. Tell ${q.giver} it was ${a.name}`); } }

  // ------------------------------------------------------------------ and the ones who are far away
  day() {
    const g = this.g, sent = this.small.day(); if (sent) { this.letters.push({ id: sent.a.id, from: sent.a.name, loc: sent.a.mind!.home, day: g.day, text: sent.text, new: 1 }); if (this.letters.length > 20) this.letters.shift(); }
    for (const [k, d] of Object.entries(this.asked)) if (g.day - d > 14) delete this.asked[k]; for (const t of [...this.threads]) if (!this.quest(t)) this.threads = this.threads.filter((k) => k !== t); const here = this.L.here(g.player), C = g.actors.filter((a) => a.alive && a.mind && a.mind.opinion > 40 && !a.companion && !a.mind.thrall && a.mind.job !== 'child' && this.L.here(a) !== here && g.day - (this.asked[`${a.id}:letter`] ?? -99) > 6 && a.mind.memory.some((q) => g.day - q.day < 3 && (q.v ?? 0) > 40 && q.w !== g.player.id)); if (!C.length || Math.random() > 0.4) return; const a = pick(C), m = a.mind!, q = [...m.memory].filter((k) => g.day - k.day < 3 && (k.v ?? 0) > 40 && k.w !== g.player.id).sort((x, y) => (y.v ?? 0) - (x.v ?? 0))[0]; this.asked[`${a.id}:letter`] = g.day;
    const top = this.H.top(a), low = top && ['grief', 'dread', 'shame', 'guilt'].includes(top.k);
    const open = voiced(a, {
      noble: 'I trust this dispatch reaches you on the road.',
      clergy: 'May the road keep you well until we meet again.',
      merchant: 'Word reached me you were travelling, so I sent this with a carrier.',
      martial: 'If you are still on the road, take note of this.',
      common: "Word is you're still out on the roads, so I'm sending this after you.",
      outcast: 'If this finds you at an inn somewhere, read it and burn it.',
    });
    const close = low ? 'If you pass this way again, my door is open.' : voiced(a, {
      noble: 'Attend to your affairs and return in good order.',
      clergy: 'Keep your footing steady and your counsel clear.',
      merchant: 'Safe roads and fair prices until you pass through again.',
      martial: 'Watch the passes and keep your gear dry.',
      common: 'Keep your boots dry and stop by when you pass.',
      outcast: 'Watch your back out there.',
    });
    const text = `${open} ${q.text} ${m.plan ? `I mean to ${m.plan.s[m.plan.i]?.s ?? 'finish my business'}. ` : ''}${close}`;
    this.letters.push({ id: a.id, from: a.name, loc: m.home, day: g.day, text, new: 1 }); if (this.letters.length > 20) this.letters.shift();
  }
  save() { return { asked: this.asked, threads: this.threads, letters: this.letters, clubs: this.clubs, small: this.small.save() }; }
  load(d: any) { this.asked = d?.asked ?? {}; this.threads = d?.threads ?? []; this.letters = d?.letters ?? []; this.clubs = d?.clubs ?? []; this.small.load(d?.small); this.call = this.open = null; }
}
export const makeMinds = (g: Game): Minds => new Minds(g);
