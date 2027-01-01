// The small reasons. Most people who walk up to a stranger are not being blackmailed. They are four coin short, or they had a
// dream, or their sister lives over the hill and has not written. Every one of these is read off a life that is already going
// on, and most of them go on afterwards: the coin comes back or it does not, the advice is followed, the message arrives.
import { clamp } from '../core/math';
import { good, shortName } from '../game/data';
import type { Game } from '../game/game';
import type { Actor, Memory } from '../sim/actor';
import { facet, talent, value } from '../sim/psyche';
import { byTone, voiced } from '../sim/register';
import type { Fact } from '../sim/talk';
import { dreamt, nature } from '../sim/voice';

export type SmallKind = 'lend' | 'repay' | 'ask' | 'after' | 'miss' | 'word' | 'gift' | 'tale' | 'dream' | 'news' | 'kid';
export interface Loan { a: number; gold: number; due: number; late?: number }
/** you told somebody what to do, and they did it, or did the opposite because you had told them */
export interface Advice { a: number; n: string; k: string; go: 0 | 1; day: number; what: string; ok?: 0 | 1 }
/** what they want carried, and what the other one says back */
export interface Errand { b: number; say: string; mood: 'news' | 'grief' | 'peace' | 'love' }
export interface Hold { who: number; k: string; text: string; w?: number; f?: number; o?: string }
type Mk = (k: SmallKind, v: number, text: string, o?: { w?: number; f?: number; o?: string }) => void;
type Say = (text: string, act: () => string) => void;
const one = (a: { name: string }) => shortName(a.name), pick = <T>(l: T[]) => l[Math.floor(Math.random() * l.length)];
/** what a plan sounds like from the outside, as something one could be told to do or not */
const RISK: Record<string, string> = { trade: 'go and sell it over there', wander: 'just go', pilgrim: 'walk all that way to say one prayer', move: 'leave here for good', found: 'start a town', glory: 'go after it', revenge: 'do it', rule: 'try for the chair', outlaw: 'take to the hills', freedom: 'run', court: 'ask', quarrel: 'have it out', craft: 'make the thing', steed: 'get up on it', kin: 'have a child' };

export class Small {
  loans: Loan[] = []; advice: Advice[] = [];
  constructor(private g: Game) {}
  private get soc() { return this.g.soc; } private get L() { return this.g.soc.life; } private get H() { return this.g.soc.heart; } private get T() { return this.g.soc.talk; }
  private like(a: Actor, d: number) { const m = a.mind!; m.opinion = clamp(Math.round(m.opinion + d), -100, 100); }
  private mem(a: Actor, text: string, e: Memory['e'], v: number) { this.H.remember(a, text, { e, v, w: this.g.player.id }); }

  /** everything ordinary this person could want with a stranger today */
  why(a: Actor, loc: string, mk: Mk, busy: boolean) {
    const g = this.g, m = a.mind!, P = g.player, L = this.L, soc = this.soc, op = m.opinion, shy = facet(a, 'bold') < 0.35, today = (q: Memory) => g.day - q.day < 2;
    if (m.job === 'child') {
      if (m.age > 4 && op > -10) mk('kid', 0.34, pick([
        'Is that a real sword? How heavy is it?',
        'Watch how far I can jump off that stone wall.',
        'Did you fight any wolves on the road here?',
        'Where did you get that red scarf? Is it from far away?',
        'What is the biggest town you have ever seen?',
      ]));
      return;
    }
    const debt = this.loans.find((l) => l.a === a.id);
    if (debt && g.day >= debt.due && m.gold >= debt.gold + 3 && facet(a, 'honest') + facet(a, 'fair') * 0.5 > 0.55) {
      mk('repay', 1, voiced(a, {
        noble: `Here is the ${debt.gold} coin I borrowed. Count it if you wish; my word is settled.`,
        clergy: `I owe you ${debt.gold} coin. Take it with my gratitude for your patience.`,
        merchant: `Here is your ${debt.gold} coin in full. I like my ledger clean.`,
        martial: `${debt.gold} coin, squared up. I do not like owing anyone.`,
        common: `Here's the ${debt.gold} coin you lent me. Glad to have it off my mind.`,
        outcast: `Here's your ${debt.gold} coin. Take it before something else comes up.`,
      }));
    }
    const ad = this.advice.find((q) => q.a === a.id && q.ok !== undefined);
    if (ad) {
      mk('after', 0.92, ad.go
        ? ad.ok
          ? byTone(a, {
            warm: `You told me to ${ad.what}, and it paid off! Thank you for pushing me.`,
            blunt: `I took your advice to ${ad.what}. Worked out cleanly.`,
            sly: `I went ahead and tried to ${ad.what}, just as you suggested, and came out ahead.`,
            wary: `You were right to tell me to ${ad.what}. It went far better than I feared.`,
          })
          : byTone(a, {
            warm: `I tried to ${ad.what} like you said, and it went badly wrong.`,
            blunt: `I took your advice to ${ad.what}, and it blew up in my face.`,
            sly: `About your advice to ${ad.what}: that cost me dearly.`,
            wary: `I listened when you told me to ${ad.what}, and I wish I had stayed put.`,
          })
        : ad.ok
          ? `You warned me not to ${ad.what}. I went ahead anyway and pulled it off.`
          : `You told me not to ${ad.what}, and I ignored you. I paid for my stubbornness.`);
    }
    if (m.gold < 7 && op > -8 && !debt && !this.loans.some((l) => l.late && l.a === a.id)) {
      const n = Math.round(8 + m.ambition * 18), p = m.plan;
      const reason = p && !['mourn', 'revenge', 'flee', 'quarrel'].includes(p.k)
        ? p.why
        : pick(['The pantry is bare until harvest.', 'The roof leaks and winter is close.', 'I owe a trader who wants coin today.']);
      const ask = voiced(a, {
        noble: `I am temporarily short of coin for household expenses; ${n} coin would bridge the gap until rents arrive.`,
        clergy: `I need ${n} coin for provisions and lamp oil. ${reason}`,
        merchant: `My coin is tied up in stock, and I am ${n} coin short. ${reason}`,
        martial: `Pay is delayed and I need ${n} coin for gear repairs. ${reason}`,
        common: `I hate asking, though I'm ${n} coin short right now. ${reason}`,
        outcast: `Spare ${n} coin? I'm broke and nobody in town will front me.`,
      });
      const promise = facet(a, 'honest') > 0.45 ? 'I will repay you as soon as coin comes in.' : 'You will see your silver back, I swear it.';
      mk('lend', 0.42, `${ask} ${promise}`, { o: String(n) });
    }
    const p = m.plan;
    if (p && RISK[p.k] && p.i <= 1 && op > -6 && !this.advice.some((q) => q.a === a.id) && (p.k !== 'revenge' && p.k !== 'outlaw' && p.k !== 'rule' || op > 25)) {
      const lead = voiced(a, {
        noble: `My kin offer self serving counsel, so I ask an outsider. ${p.why}`,
        clergy: `Neighbours weigh duty differently here, so I seek neutral judgment. ${p.why}`,
        merchant: `Townsfolk talk their own interest, so give me a straight answer. ${p.why}`,
        martial: `Skip the long speeches everyone else gives me. ${p.why}`,
        common: `Everyone here has already told me what they think, so I'm asking you instead. ${p.why}`,
        outcast: `I don't need lectures from locals. ${p.why}`,
      });
      mk('ask', 0.5, `${lead} ${shy ? 'I keep going back and forth on it.' : 'I am nearly ready to move.'} What would you do?`, { o: p.k });
    }
    const gr = m.emo?.find((e) => e.k === 'grief' && e.v > 0.38 && e.why && e.w);
    if (gr && op > -20) {
      mk('miss', 0.46, byTone(a, {
        warm: `${gr.why} It helps to speak their name to someone willing to listen.`,
        blunt: `${gr.why} Everyone here tells me time fixes it, and I am tired of hearing that.`,
        sly: `${gr.why} Folks around town get awkward whenever someone mentions the dead.`,
        wary: `${gr.why} Sorry to put that on you, folks here have heard enough of my sorrow.`,
      }), { w: gr.w });
    }
    if (!busy && op > -4) {
      const w = this.word(a, loc);
      if (w) {
        const whyWait = byTone(a, {
          warm: 'I cannot make the road myself this season.',
          blunt: 'I have no spare days to walk that route myself.',
          sly: 'Better a stranger carries word than a town gossip.',
          wary: 'The roads are rough, and I cannot leave my house unguarded.',
        });
        mk('word', 0.5, `You travel the roads. If you pass through ${soc.nm(L.here(w[0]) || w[0].mind!.home)}, look for ${w[0].name}. ${whyWait} Would you carry my word?`, { w: w[0].id, o: `${w[2]}|${w[1]}` });
      }
    }
    if (op > 26 || (this.H.has(a, 'thanks', P.id) > 0.45 && op > 5)) {
      mk('gift', 0.44, voiced(a, {
        noble: 'Accept this provision for the road. You have earned my goodwill.',
        clergy: 'Take this for your pack, and travel safely.',
        merchant: 'Take this extra batch before it goes stale.',
        martial: 'Take these rations. Better in your pack than sitting here.',
        common: 'Take this for the road. I made more than we need tonight.',
        outcast: 'Take this before anyone asks where it came from.',
      }), { o: m.job === 'hunter' ? 'meat' : (m.job === 'healer' || m.job === 'priest' || Math.random() < 0.3) ? 'salve' : 'bread' });
    }
    const hot = facet(a, 'lively') + facet(a, 'curious') > 1.02 && op > -15 ? this.juicy(a) : null;
    if (hot) {
      mk('tale', 0.36, byTone(a, {
        warm: `Did you hear? Word is ${hot.an} ${this.T.tell(hot)}. Hard to credit, isn't it?`,
        blunt: `Town news for you: ${hot.an} ${this.T.tell(hot)}. Everybody's talking about it.`,
        sly: `Keep this quiet, since you didn't hear it from me: ${hot.an} ${this.T.tell(hot)}.`,
        wary: `Keep your voice down. Word is ${hot.an} ${this.T.tell(hot)}. Trouble brews fast over things like that.`,
      }), { f: hot.id });
    }
    const nw = m.memory.filter((q) => today(q) && (q.v ?? 0) >= 58 && ['love', 'joy', 'pride', 'relief', 'hope'].includes(q.e ?? '') && q.w !== P.id).sort((x, y) => (y.v ?? 0) - (x.v ?? 0))[0];
    if (nw && op > -10) {
      mk('news', 0.48, byTone(a, {
        warm: `I had to share good news with someone! ${nw.text}`,
        blunt: `Hear this: ${nw.text}`,
        sly: `Hear the latest? ${nw.text}`,
        wary: `For once, something went right: ${nw.text}`,
      }));
    }
    if (facet(a, 'curious') + facet(a, 'lively') > 0.95 && op > -10) mk('dream', 0.28, `I had a strange dream last night that will not leave me. ${dreamt(a, (i) => g.byId(i)?.name ?? 'somebody')}`);
  }
  /** somebody of theirs, a long way off, and the one thing they would want said */
  private word(a: Actor, loc: string): [Actor, string, Errand['mood']] | null {
    const m = a.mind!, L = this.L, C = [...new Set([...m.kin, ...m.parents, ...m.kids, ...Object.entries(m.ties ?? {}).filter(([, k]) => k === 'friend' || k === 'master' || k === 'lover').map(([i]) => +i)])].map((i) => this.g.byId(i)).filter((b): b is Actor => !!b?.mind && b.alive && !b.party && !b.companion && !b.mind.babe && b.mind.job !== 'child' && !!L.here(b) && L.here(b) !== loc && this.soc.settlements.has(L.here(b))); if (!C.length) return null;
    const b = C[(this.g.day + a.id) % C.length], bd = L.bond(a, b.id), sp = m.spouse ? this.g.byId(m.spouse) : null, gr = m.emo?.find((e) => e.k === 'grief' && e.v > 0.4 && e.why && e.w !== b.id);
    if (gr?.why) return [b, `that ${gr.why.replace(/\.$/, '').replace(/^I /, `${one(a)} `).replace(/\bmy\b/g, 'their')}, and that no one else could travel to say it`, 'grief'];
    if (bd < -15 || this.H.has(a, 'anger', b.id) > 0.3) return [b, 'that my door stays open if they want to mend our quarrel', 'peace'];
    if (sp && sp !== b && m.memory.concat(m.old ?? []).some((q) => q.e === 'love' && q.w === sp.id && this.g.day - q.day < 20)) return [b, `that I married ${sp.name}, and we have settled in well`, 'news'];
    if (m.title && (m.pre ?? 0) > 45) return [b, `that they named me ${m.title}, and I wish you were here to see it`, 'news'];
    return [b, pick([`that the ${pick(['orchard', 'old mill', 'south pasture', 'cottage roof'])} is holding up well`, 'that I am in good health and thinking of home', 'that I still keep the ring you gave me', 'that the hard season passed and we are all well']), 'love'];
  }
  private juicy(a: Actor): Fact | null { const P = this.soc.parley, m = a.mind!; let b: Fact | null = null, bv = 0.35; for (const q of m.know ?? []) { const f = this.T.get(q[0]); if (!f || f.a === a.id || f.a === this.g.player.id || f.sec && q[2] !== 0 || m.kin.includes(f.a) || P.heard.some((h) => h.id === f.id)) continue; const v = (q[1] / 100) * (1 + f.n) * (this.L.bond(a, f.a) > 25 ? 0.2 : 1) * (this.g.day - f.day < 6 ? 1.2 : 0.7); if (v > bv) { bv = v; b = f; } } return b; }

  /** what there is to say to them. end() closes the matter and passes the answer through */
  talk(a: Actor, c: Hold, say: Say, end: (t: string) => string, take: (e: Errand, f: () => void) => string, trace: (a: Actor, f: Fact) => string) {
    const g = this.g, m = a.mind!, H = this.H, P = g.player, L = this.L, w = c.w ? g.byId(c.w) : null; switch (c.k as SmallKind) {
      case 'kid':
        say('Do you want to hold the sword? This end.', () => { this.like(a, 26); m.awe = clamp(m.awe + 26, 0, 100); H.feel(a, 'awe', 0.8, P.id); this.mem(a, 'The stranger let me hold their sword by the hilt. It was heavy.', 'awe', 88); return end('It is heavier than it looks! Watch, I am holding it steady!'); });
        say('I am a travelling baker.', () => { this.like(a, 8); m.joy += 10; this.mem(a, 'A stranger told me they were a baker, though they smelled like horse sweat.', 'joy', 40); return end("You don't smell like bread. You smell like horses."); });
        say('Go home.', () => { this.like(a, -8); return end("I live right over there! You can't tell me where to go."); });
        break;
      case 'lend': {
        const n = +(c.o ?? 10);
        if (g.hero.gold >= n) say(`Here. <small>${n} coin</small>`, () => {
          g.hero.gold -= n; m.gold += n; g.audio?.sfx('coin'); this.loans.push({ a: a.id, gold: n, due: g.day + 3 + Math.round(Math.random() * 5) }); if (this.loans.length > 24) this.loans.shift(); this.like(a, 18); H.feel(a, 'thanks', 0.7, P.id, `You lent me ${n} coin without hesitation.`); this.mem(a, `The stranger lent me ${n} coin when I was short.`, 'thanks', 56);
          return end(voiced(a, {
            noble: 'You have my bond. It will be settled promptly.',
            clergy: 'I thank you. Every coin will be returned.',
            merchant: 'Much obliged. I will pay you back as soon as stock moves.',
            martial: 'Appreciated. You will get it back.',
            common: "Thank you kindly. I'll pay back every copper as soon as I can.",
            outcast: "Didn't think you'd hand it over. You'll get it back.",
          }));
        });
        say('What is it for, really?', () => facet(a, 'honest') > 0.5 ? 'Exactly what I told you. There is no trick to it.' : talent(a, 'cunning') > 0.6 ? 'An apothecary bill for my mother. The salves cost a fortune.' : 'A tab at the tavern before the landlord bars my door.');
        say('No.', () => {
          this.like(a, -5); H.feel(a, 'shame', 0.35, P.id, 'I asked a stranger for money.');
          return end(voiced(a, {
            noble: 'Very well. Forget I mentioned it.',
            clergy: 'I understand. Safe travels.',
            merchant: 'Fair enough. No harm in asking.',
            martial: 'Fair enough.',
            common: "Can't blame you. Sorry for asking.",
            outcast: 'Worth a try. Move along then.',
          }));
        });
        break;
      }
      case 'repay': {
        const d = this.loans.find((q) => q.a === a.id); if (!d) break; const off = () => { this.loans = this.loans.filter((q) => q !== d); };
        say('Thank you.', () => { off(); m.gold -= d.gold; g.hero.gold += d.gold + (m.greed < 0.4 ? 2 : 0); g.audio?.sfx('coin'); this.like(a, 6); H.feel(a, 'pride', 0.5); return end(m.greed < 0.4 ? 'Here are two extra coins for your trouble. Take them.' : 'Glad to be clear of the debt.'); });
        say('Keep it.', () => {
          off(); this.like(a, 24); (m.ties ??= {})[P.id] ??= 'saviour'; H.feel(a, 'thanks', 0.9, P.id, 'You would not take it back.'); this.mem(a, 'I brought the coin back, and the stranger told me to keep it.', 'thanks', 78);
          return end(voiced(a, {
            noble: 'Generous, though unexpected. My house remembers such courtesies.',
            clergy: 'May that kindness return to you tenfold.',
            merchant: 'Truly? You just saved my whole week.',
            martial: 'I will not forget that. Need a blade sometime, ask me.',
            common: "Truly? You don't know how much that helps me.",
            outcast: "Nobody ever lets me keep silver. I won't forget this.",
          }));
        });
        break;
      }
      case 'ask': {
        const p = m.plan, what = RISK[c.o ?? ''] ?? 'do it'; if (!p) break;
        say('Do it.', () => { this.advice.push({ a: a.id, n: a.name, k: p.k, go: 1, day: g.day, what }); m.worth = Math.min(1, m.worth + 0.14); m.rested = 0; H.feel(a, 'hope', 0.6, undefined, 'Somebody said yes.'); this.like(a, 8); this.mem(a, `I asked a stranger whether to ${what}, and they told me to go ahead.`, 'hope', 54); return end('Right. Then I am decided. Time to pack my gear and go.'); });
        say('Stay where you are.', () => { this.advice.push({ a: a.id, n: a.name, k: p.k, go: 0, day: g.day, what }); const listen = 0.42 + m.opinion / 200 + m.awe / 200 - facet(a, 'bold') * 0.45 + (1 - m.worth) * 0.25; if (Math.random() < listen) { this.advice.pop(); m.did[p.k] = Math.round(L.now() + 100); m.plan = null; m.rested = L.now() + 20; this.like(a, 3); H.feel(a, 'relief', 0.5); return end('You are right. Better to hold steady and not risk everything.'); } this.like(a, -3); return end('Hearing you say it makes me realise how much I actually want to go.'); });
        say('What do your own people say?', () => { const f = L.near(a).filter((b) => L.bond(a, b.id) > 20).sort((x, y) => L.bond(a, y.id) - L.bond(a, x.id))[0]; return f ? `${f.name} ${facet(f, 'careful') > 0.55 ? 'thinks the road is too dangerous and begs me to stay' : facet(f, 'bold') > 0.55 ? 'tells me to stop dithering and go already' : 'says the choice is mine, though they clearly doubt it'}.` : 'I have no close kin here, only neighbours.'; });
        break;
      }
      case 'after': {
        const d = this.advice.find((q) => q.a === a.id && q.ok !== undefined); if (!d) break; const off = () => { this.advice = this.advice.filter((q) => q !== d); };
        if (d.go && d.ok || !d.go && !d.ok) {
          say(d.go ? 'You did it. I only said it.' : 'I am sorry it went badly.', () => { off(); this.like(a, 20); H.feel(a, 'thanks', 0.7, P.id); this.mem(a, d.go ? 'My gamble worked, and the stranger gave me all the credit.' : 'Things went badly, and the stranger had the grace not to gloat.', 'thanks', 66); return end(d.go ? 'Everyone else warned me off, and your word was the push I needed.' : 'I braced for a lecture, so thank you for sparing me one.'); });
          say(d.go ? 'I usually am right.' : 'I did say.', () => { off(); this.like(a, -4); return end(d.go ? 'Fair enough, you earned the boast this time.' : 'Rubbing it in does not mend my purse.'); });
        } else {
          say(d.go ? 'I was wrong, and it cost you. Here. <small>10 coin</small>' : 'Good. I was wrong.', () => { off(); if (d.go && g.hero.gold >= 10) { g.hero.gold -= 10; m.gold += 10; } this.like(a, 18); H.drop(a, 'anger', P.id, 0.8); return end(d.go ? 'That helps cover the loss. Thank you for owning it.' : 'At least you admit it openly. That counts for something.'); });
          say(d.go ? 'You are old enough to be wrong by yourself.' : 'Luck.', () => { off(); this.like(a, d.go ? -16 : -8); if (d.go) H.feel(a, 'anger', 0.5, P.id, 'You told me to do it, and then you shrugged.'); return end(d.go ? 'I took the gamble, yes. Still, a bit of sympathy would not kill you.' : 'Call it luck if you like. I pulled it off either way.'); });
        }
        break;
      }
      case 'miss':
        say('Tell me about them.', () => { const q = [...(m.old ?? []), ...m.memory].filter((k) => k.w === c.w && ['love', 'joy', 'thanks', 'pride', 'awe'].includes(k.e ?? ''))[0]; H.drop(a, 'grief', c.w, 0.5); m.stress = Math.max(0, (m.stress ?? 0) - 18); m.joy += 14; this.like(a, 18); this.mem(a, 'Somebody asked what they were like, and listened until dusk.', 'relief', 64); return end(q ? `${q.text}. That was them through and through. Thank you for letting me talk.` : w ? `${one(w)} was ${nature(w).line}. Still feels strange walking into a quiet house.` : pick(['They always sang while mending tools, loud enough for the whole street.', 'They never came home empty handed from the market, even in lean winters.', 'They knew half the town by name and never turned a neighbour away.'])); });
        say('I am sorry.', () => { H.drop(a, 'grief', c.w, 0.12); this.like(a, 5); return end('Thank you. Saying it plainly helps.'); });
        say('People die.', () => { this.like(a, -16); H.feel(a, 'anger', 0.3, P.id, 'You said: people die.'); return end('They do. Still hurts all the same.'); });
        break;
      case 'word': { const [mood, text] = [(c.o ?? '').split('|')[0] as Errand['mood'], (c.o ?? '').split('|').slice(1).join('|')]; if (!w?.mind) break; say('What shall I say?', () => `Tell them ${text}. Make sure they hear every word.`); say(`I will tell ${one(w)}.`, () => take({ b: w.id, say: text, mood }, () => { this.like(a, 8); H.feel(a, 'hope', 0.4, w.id, `Somebody is going to ${this.soc.nm(L.here(w) || w.mind!.home)}, and will say it for me.`); })); say('That is not my road.', () => end('Fair enough. Safe travels anyway.')); break; }
      case 'gift':
        say('Thank you.', () => { const it = good(c.o ?? 'bread'); g.hero.add(it); g.ui.loot(it); this.like(a, 4); H.drop(a, 'thanks', P.id, 0.4); m.joy += 6; return end(pick(['Safe travels. Eat before dark.', 'Good. Put it in your pack before it cools.'])); });
        say('Give it to somebody who needs it.', () => { this.like(a, facet(a, 'modest') > 0.5 ? 5 : -5); return end(facet(a, 'modest') > 0.5 ? 'If you say so. I will take it to the widow at the end of the lane.' : 'I brought it for you, not for charity.'); });
        break;
      case 'tale': {
        const f = this.T.get(c.f ?? 0); if (!f) break; this.soc.parley.hear(f, one(a));
        say('Who told you?', () => trace(a, f));
        say('Go on.', () => { this.like(a, 6); const o = this.juicy(a); if (o) { this.soc.parley.hear(o, one(a)); return end(`Well, since you ask, ${o.an} ${this.T.tell(o)}. That is two fresh tales for one day.`); } return end('That is all I know for sure.'); });
        say('Does it do them any good, that you say it?', () => { this.like(a, -8); if (facet(a, 'tender') > 0.5) { H.feel(a, 'shame', 0.5, f.a, 'I should not have said it.'); const k = this.T.knows(a, f.id); if (k) k[1] *= 0.5; return end('No, I suppose not. I was passing it along without thinking.'); } return end('Folk talk in a small town. No harm in sharing news.'); });
        break;
      }
      case 'news':
        say('Good. Good for you.', () => { this.like(a, 10); m.joy += 12; H.feel(a, 'joy', 0.5); return end('It really is good news. Feels even better to say it aloud.'); });
        say('And?', () => { this.like(a, -7); m.joy -= 6; return end('That is all of it. Good enough for me.'); });
        break;
      case 'dream':
        say('It means you should sleep on the other side.', () => { this.like(a, 5); m.stress = Math.max(0, (m.stress ?? 0) - 4); return end('Maybe I will try that tonight.'); });
        say('I had the same one.', () => { this.like(a, 9); m.joy += 5; if (facet(a, 'odd') > 0.6) { this.mem(a, 'The stranger in the scarf had my exact dream.', 'awe', 58); H.feel(a, 'awe', 0.4, P.id); return end('Wait, the exact same dream? That gives me chills.'); } return end('You are teasing me, though it is kind of you to listen.'); });
        break;
    }
  }
  /** the money is late. You are allowed to mention it, once a day */
  dun(a: Actor, say: Say, once: () => boolean) {
    const g = this.g, m = a.mind!, d = this.loans.find((q) => q.a === a.id); if (!d || g.day < d.due) return;
    say(`About the ${d.gold} coin.`, () => {
      if (!once()) return 'You already asked me about that today.';
      const good_ = facet(a, 'honest') + facet(a, 'fair') * 0.5 > 0.55, lean = m.dread / 100 + m.awe / 160;
      if (m.gold >= d.gold && (good_ || Math.random() < lean + 0.15)) {
        this.loans = this.loans.filter((q) => q !== d); m.gold -= d.gold; g.hero.gold += d.gold; g.audio?.sfx('coin'); this.like(a, good_ ? 2 : -10);
        return good_ ? 'Yes, here is your coin. I was meaning to track you down today.' : 'Here, take it. Leaves me short for the week, though a debt is a debt.';
      }
      d.late = (d.late ?? 0) + 1;
      if (good_) {
        this.H.feel(a, 'shame', 0.5, g.player.id, 'I owe money, and I do not have it.');
        return pick(['I still do not have the full sum. Give me a few more days.', 'I came up short after buying flour. I will get it together soon.']);
      }
      if (d.late > 2) {
        this.loans = this.loans.filter((q) => q !== d);
        const f = this.T.make('fraud', a, null, { size: 0.5, loc: this.L.here(a), text: `borrowed ${d.gold} coin from the one with the red scarf and refused to repay` });
        for (const b of this.L.near(a).slice(0, 4)) this.T.learn(b, f, 80, g.player.id);
        return 'What loan? You have no written mark of any coin between us.';
      }
      return pick(['I left it at home in my other purse. Catch me tomorrow.', 'I sent it with a lad earlier. Must have missed you on the square.']);
    });
  }
  /** a plan is over, one way or the other */
  ended(a: Actor, k: string, ok: boolean) { const d = this.advice.find((q) => q.a === a.id && q.k === k && q.ok === undefined); if (!d) return; d.ok = ok ? 1 : 0; const P = this.g.player; if (d.go) { this.H.feel(a, ok ? 'thanks' : 'anger', ok ? 0.6 : 0.45, P.id, ok ? 'You told me to go ahead.' : 'You told me to go ahead, and it cost me.'); this.like(a, ok ? 14 : -14); } }
  /** they went, because you said go */
  death(a: Actor): string | null { this.loans = this.loans.filter((l) => l.a !== a.id); const d = this.advice.find((q) => q.a === a.id); if (!d) return null; this.advice = this.advice.filter((q) => q !== d); if (!d.go || d.ok !== undefined || a.mind?.plan?.k !== d.k) return null; const P = this.g.player; for (const i of new Set([...a.mind!.kin, ...a.mind!.kids])) { const q = this.g.byId(i); if (!q?.mind || q.mind.babe) continue; this.like(q, -34); this.H.feel(q, 'anger', 0.8, P.id, `${one(a)} asked you, and you told them to go.`); this.H.remember(q, `${one(a)} went because a stranger in a scarf urged them on.`, { e: 'anger', v: 80, w: P.id }); } return `${a.name} died trying to ${d.what} on your advice.`; }
  /** what turns up by itself: honest money, sent on after you */
  day(): { a: Actor; text: string } | null {
    const g = this.g; this.advice = this.advice.filter((q) => g.day - q.day < 30 && g.byId(q.a)); for (const d of this.loans) { const a = g.byId(d.a), m = a?.mind; if (!a || !m || g.day < d.due + 3) continue; if (g.day > d.due + 24) { this.loans = this.loans.filter((q) => q !== d); return null; } if (this.L.here(a) === this.L.here(g.player) || m.gold < d.gold + 4 || facet(a, 'honest') + value(a, 'duty') * 0.5 < 0.7 || Math.random() < 0.5) continue; this.loans = this.loans.filter((q) => q !== d); m.gold -= d.gold; g.hero.gold += d.gold - 1; this.like(a, 5); return { a, text: `Enclosed are ${d.gold - 1} coins toward the ${d.gold} I owed, with one coin paid to the messenger who carried it.` }; } return null;
  }
  save() { return this.loans.length || this.advice.length ? { l: this.loans, a: this.advice } : null; }
  load(d: any) { this.loans = d?.l ?? []; this.advice = d?.a ?? []; }
}
/** the far one hears it, and has something to say back */
export function told(b: Actor, a: Actor | null, an: string, mood: Errand['mood']): string {
  const n = shortName(an), warm = facet(b, 'tender') > 0.5;
  if (mood === 'grief') return voiced(b, {
    noble: `Tell me again slowly. When did this happen? ${n} knows I would have ridden out at once.`,
    clergy: `Peace to them. Thank you for coming in person rather than sending cold ink.`,
    common: `When did this happen? ${n} knew I would have come if I could. Thank you for telling me straight.`,
  });
  if (mood === 'peace') return warm
    ? `Still stubborn, and yet the door is open? Tell ${n} I am coming to settle things properly.`
    : `${n} would phrase it just like that. Still, thank you for bringing word.`;
  if (mood === 'news') return `Good news from ${n} at last! Sit down a moment and tell me the rest from the start.`;
  void a;
  return warm
    ? `That means more than you know, coming from ${n}. Thank you for walking all this way.`
    : `So ${n} sent that word. How did ${n} look when you set out?`;
}
