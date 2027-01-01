// The questions worth asking anybody, and what this particular person would say.
// Nothing here decides anything: it reads a mind out loud, politely, in the mind's own voice.
import { shortName } from '../game/data';
import type { Actor, Step } from './actor';
import type { Game } from '../game/game';
import { byTone, socialClass, toneOf, voiced } from './register';
import { YEAR } from './life';

const pick = <T>(l: T[]) => l[Math.floor(Math.random() * l.length)], one = (a: Actor) => shortName(a.name), up = (s: string) => s[0].toUpperCase() + s.slice(1), list = (l: string[]) => (l.length < 2 ? l[0] ?? '' : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`);
const DAILY: Record<string, string> = {
  farmer: 'Working the furrows before the sun gets too high.',
  smith: 'At the anvil, shaping iron while the coals stay hot.',
  guard: 'Walking my post and watching who comes through the gate.',
  innkeeper: 'Tapping casks, clearing tables, and keeping order in the common room.',
  priest: 'Tending the shrine lamps and hearing whoever comes to pray.',
  fisher: 'Mending nets and checking the tide along the bank.',
  miner: 'Working the shaft until my shift lantern burns down.',
  hunter: 'Checking snares and reading tracks along the ridge.',
  trader: 'Checking ledgers, weighing coin, and pricing what came off the wagons.',
  herder: 'Keeping the flock together and watching the treeline for wolves.',
  beggar: 'Sitting where the crowd passes and hoping for a copper or two.',
};

export class Answers {
  constructor(private g: Game) {}
  private get soc() { return this.g.soc; }
  private get life() { return this.g.soc.life; }
  /** what are you up to? */
  plan(a: Actor): string {
    const m = a.mind!, p = m.plan, w = m.with ? this.life.A(m.with) : null;
    if (socialClass(a) === 'child') return pick(['Digging a fort behind the storehouse.', 'Playing siege by the gate.', 'Collecting smooth stones from the ditch.']);
    if (w) {
      const step = w.mind?.plan?.s[w.mind.plan.i]?.s;
      return voiced(a, {
        noble: `I am accompanying ${one(w)}. ${step ? `We mean to ${step}.` : 'The matter is still being settled.'}`,
        martial: `Moving with ${one(w)}. ${step ? `Objective is to ${step}.` : 'Waiting on orders.'}`,
        merchant: `Walking with ${one(w)}. ${step ? `We have business to ${step}.` : 'Details are still open.'}`,
        common: `I said I’d go with ${one(w)}. ${step ? `They want to ${step}.` : 'They haven’t told me the rest yet.'}`,
      }, a.id);
    }
    if (!p) {
      if (m.thrall) {
        return byTone(a, {
          warm: 'Doing whatever work the overseer sets before me.',
          blunt: 'Hauling and keeping my head down.',
          sly: 'What I am ordered to do, while keeping my eyes open.',
          wary: 'Only what the guard tells me. Best not to ask for more.',
        }, a.id);
      }
      const need = this.life.needs(a)[0];
      const base = DAILY[m.job] ?? voiced(a, {
        noble: 'Attending to the affairs of my house.',
        clergy: 'Keeping the rites and tending the hall.',
        merchant: 'Balancing stock and watching the market prices.',
        martial: 'Keeping watch and maintaining my gear.',
        outcast: 'Getting through the day without drawing trouble.',
        common: 'Taking care of the day’s work.',
      }, a.id);
      if (!need) {
        return `${base} ${byTone(a, {
          warm: 'Things are steady enough for now.',
          blunt: 'No complaints.',
          sly: 'I manage well enough on my own.',
          wary: 'Everything is in order, so far as anyone needs to know.',
        }, a.id)}`;
      }
      return `${base} ${voiced(a, {
        noble: `My present concern is ${need}.`,
        clergy: `I must see to ${need}.`,
        merchant: `Top of my ledger right now is ${need}.`,
        martial: `Next priority is ${need}.`,
        common: `What I really need is ${need}.`,
      }, a.id)}`;
    }
    if ((['steal', 'plot', 'seize', 'break', 'file', 'run'] as Step['v'][]).includes(p.s[p.i]?.v) && m.opinion < 40) {
      return byTone(a, {
        warm: 'Just private errands today. Nothing to trouble you with.',
        blunt: 'My own business. Move along.',
        sly: 'Small errands for an acquaintance. Nothing worth writing down.',
        wary: 'Nothing that concerns anyone else. Why do you ask?',
      }, a.id);
    }
    const now = p.s[p.i], next = p.s[p.i + 1], left = p.s.length - p.i - 1;
    const toneTail = left > 2 ? ` There are ${left - 1} more steps after that.` : '';
    return `${p.why} Right now I ${now?.s ?? 'finish it'}${next ? `, and then I ${next.s}` : ''}.${toneTail}`;
  }
  fear(a: Actor): string {
    const f = [...a.mind!.fears].sort((x, y) => y.v - x.v)[0];
    if (!f) {
      return voiced(a, {
        noble: 'A person of station does not broadcast private doubts.',
        clergy: 'Fear is tested by prayer and steadiness.',
        merchant: 'A lean season and an empty strongbox.',
        martial: 'Hesitation in the shield line, nothing else.',
        outcast: 'Knowing how quickly a street turns on you.',
        child: 'The dark corner by the rafters when the wind blows.',
        common: 'Nothing keeps me up at night right now.',
      }, a.id);
    }
    if (f.why && Math.random() < 0.75) return f.why;
    const base = ({
      dark: 'The dark beyond the town lamps, where you cannot see who is waiting.',
      road: 'The open road between settlements. Too many vanish along it.',
      beasts: 'Whatever hunts along the ridge after dusk.',
      chains: 'The high sided slaver wagons coming up the road.',
      fire: 'Fire catching the thatch with a strong wind behind it.',
      dead: 'The dead, and the thought of leaving my people behind.',
      alone: 'Being left with no kin or neighbours to notice I am gone.',
      hunger: 'Winter coming on with an empty grain bin.',
      giant: 'The Walking Hill shaking the foundation stones.',
      storm: 'Thunder rolling down the valley before the roofs are tied.',
      blood: 'The sight of blood. My knees go weak every time.',
      poverty: 'Falling into debt with no harvest left to pay it.',
      you: 'You, if you want the plain truth.',
    } as Record<string, string>)[f.k];
    if (toneOf(a) === 'blunt' && f.k !== 'you') return base;
    return base;
  }
  family(a: Actor): string {
    const m = a.mind!, L = this.life, sp = m.spouse ? L.A(m.spouse) : null;
    const kids = m.kids.map((i) => L.A(i)).filter((q): q is Actor => !!q);
    const kin = m.kin.map((i) => L.A(i)).filter((q): q is Actor => !!q?.mind && q.mind.home !== m.home);
    const o: string[] = [];
    if (socialClass(a) === 'child') {
      const P = m.parents.map((i) => L.A(i)).filter((q): q is Actor => !!q);
      return P.length ? `${list(P.map(one))} ${P.length > 1 ? 'look' : 'looks'} after me at home.` : 'I stay with the older folk here.';
    }
    if (sp) {
      o.push(m.love > 0.55
        ? voiced(a, {
          noble: `My spouse ${one(sp)} stands beside me, and the match has grown dearer with every year.`,
          common: `${one(sp)} and I built a good life together. I wouldn’t trade it.`,
        }, a.id)
        : `${one(sp)} and I share a roof and keep the household running.`);
    } else if (m.plan?.k === 'court' && m.plan.w) {
      const q = L.A(m.plan.w);
      if (q) o.push(`My mind has been on ${one(q)}, though I have not spoken plainly yet.`);
    }
    if (m.due) o.push('There is a child on the way soon.');
    if (kids.length) o.push(kids.length > 2 ? `Our children are ${list(kids.map(one))}. The house stays busy from dawn to dusk.` : `Our ${kids.length > 1 ? 'children are' : 'child is'} ${list(kids.map(one))}.`);
    if (kin.length) o.push(`I have ${L.kinship(a, kin[0]) === 'elder' ? 'an' : 'a'} ${L.kinship(a, kin[0])} in ${this.soc.nm(kin[0].mind!.home)}, ${one(kin[0])}. We send word when caravans pass.`);
    if (this.soc.hist?.houses.some((h) => h.name === m.house && h.feuds.length)) {
      const f = this.soc.hist.houses.find((h) => h.name === m.house)!.feuds[0];
      o.push(`My house does not speak with the house of ${f.with}. ${up(f.why)}`.replace(/([^.!?])$/, '$1.'));
    }
    return o.join(' ') || voiced(a, {
      noble: 'My branch of the house has thinned, though the name remains.',
      clergy: 'The shrine community is all the family I claim now.',
      merchant: 'No kin under my roof, only my trade and accounts.',
      martial: 'No kin left here. My comrades stand in their place.',
      outcast: 'None of my blood would claim me if I knocked at their door.',
      common: 'It is just me left to keep the hearth.',
    }, a.id);
  }
  /** what do they say about me? */
  you(a: Actor): string {
    const m = a.mind!, R = this.soc.repute, loc = this.life.here(a) || m.home, n = R.name(loc), v = R.standing(loc);
    const d = [...m.heard].reverse().map((i) => R.get(i)).filter((q) => !!q).slice(0, 2);
    if (!m.heard.length) {
      return voiced(a, {
        noble: 'Your name has not reached my hall yet.',
        merchant: 'No word on you in the market ledger so far.',
        martial: 'Unknown to the watch. Keep your blade sheathed.',
        outcast: 'Haven’t heard a word about you, and that’s usually for the best.',
        child: 'I don’t know who you are.',
        common: 'Nothing much yet. Folks here haven’t settled on a name for you.',
      }, a.id);
    }
    const w = R.word(v).toLowerCase(), said = d.length ? `Word is that you ${d[0]!.text}${d[1] ? `, and before that you ${d[1]!.text}` : ''}.` : '';
    const townView = w === 'revered' ? 'People clear a path and speak respectfully when you pass.' : w === 'loved' ? 'Folks welcome you into any common room here.' : w === 'hated' ? 'Folks lock their shutters when you walk down the lane.' : w === 'feared' || w === 'a nightmare' ? 'People hush as soon as your cloak comes round the corner.' : w === 'disliked' ? 'Few here have a warm word to spare for you.' : 'People are still making up their minds about you.';
    const myView = R.feeling(a) === 'wants you dead'
      ? byTone(a, { warm: 'As for me, stay clear of my door.', blunt: 'Keep walking if you value your skin.', sly: 'Do not turn your back in a narrow alley.', wary: 'I would not stay long in this street if I were you.' }, a.id)
      : m.opinion > 40
        ? byTone(a, { warm: 'For my part, I speak well of you whenever your name comes up.', blunt: 'You have my backing.', sly: 'I see no harm in staying on your good side.', wary: 'You have dealt fairly with me so far.' }, a.id)
        : m.opinion < -30
          ? byTone(a, { warm: 'I wish I could say better of you.', blunt: 'I side with the talk.', sly: 'Smoke rarely rises without a coal under it.', wary: 'I keep my distance and watch your hands.' }, a.id)
          : 'For my part, I judge by what I see myself.';
    return `Here they call you ${n === 'the Red Scarf' ? 'the traveller in the red scarf' : n}. ${said} ${townView} ${myView}`;
  }
  /** tell me a story */
  legend(a: Actor): string {
    const H = this.soc.hist;
    if (!H) return 'Our own deeds are the oldest story in this settlement right now.';
    const here = this.life.here(a) || a.mind!.home, F = H.figures.filter((f) => f.deeds.length && (f.home === here || f.fame > 40)), E = H.events.filter((e) => e.big || e.loc === here), B = H.beasts.filter((b) => b.kills > 0), R = H.relics.filter((r) => r.tale.length > 1), roll = Math.random();
    if (roll < 0.4 && F.length) { const f = pick(F); return `${f.name}${f.epithet ? ` ${f.epithet}` : ''}. ${f.deeds.slice(-2).map((d) => `In the year ${d.y}: ${d.t}`).join('. ')}.${f.died === null ? ` Still living in ${this.soc.nm(f.home)}.` : ` Died in ${f.died}${f.how ? `, ${f.how}` : ''}.`}`; }
    if (roll < 0.6 && B.length) { const b = pick(B); return b.alive ? `${b.name}. It ${b.tag}. It has claimed ${b.kills} lives near ${b.near} since the year ${b.since}.` : `${b.name} killed ${b.kills} before ${b.slayer ?? 'a hunter'} finally brought it down.`; }
    if (roll < 0.8 && R.length) { const r = pick(R); return `Have you heard of ${r.name}? ${r.tale.slice(-3).join(' ')} ${r.where.hero ? 'Folks say it hangs at your belt now.' : r.where.loc ? 'No one has laid eyes on it since.' : ''}`; }
    if (E.length) { const e = pick(E); return `In the year ${e.y}: ${e.t}`; }
    return 'There are few grand tales here, only old debts and winter losses.';
  }
  /** one line on where they are in life, for the sheet */
  years(a: Actor) { const m = a.mind!; return `${this.life.ageOf(m)} years old, born in the ${['Thaw', 'High Sun', 'Harvest', 'Long Dark'][Math.floor(((((m.born - 1) % YEAR) + YEAR) % YEAR) / 6)]}`; }
}
