// You, in the middle of all this, with nothing but a mouth. Everything the people here can do to each other with a sentence
// you can do as well: carry a story, invent one, keep a secret, sell it, patch up two people who do not speak, or tell
// somebody quietly that they ought to be running the place. They will remember which.
import { clamp } from '../core/math';
import { shortName } from '../game/data';
import type { Game } from '../game/game';
import type { Actor } from './actor';
import { facet, psyche, talent, value, VALUES, type Value } from './psyche';
import { CRIMES, type Fact, type FactKind } from './talk';
import { nature, taste } from './voice';
import { byTone, socialClass, voiced } from './register';

const pick = <T>(l: T[]) => l[Math.floor(Math.random() * l.length)], one = (a: { name: string }) => shortName(a.name), up = (s: string) => s[0].toUpperCase() + s.slice(1);
const CREDO: Record<Value, string> = {
  power: 'Someone holds the reins. Better to hold them yourself or stand beside the one who does.',
  glory: 'A life passes quickly. Let your name outlast the stone.',
  pleasure: 'Warm bread, dry boots, and honest laughter around a table.',
  novelty: 'See the next road before you grow old on this one.',
  freedom: 'No master over my roof, and no one telling me when to speak.',
  justice: 'The same measure for every house, rich or poor.',
  care: 'Look after your neighbours before winter hits, and no one starves alone.',
  tradition: 'Keep the old customs that held our elders steady.',
  duty: 'If you give your word, you keep it until the work is done.',
  safety: 'Every gate barred by dusk, and everyone back inside the wall.',
  craft: 'Take pride in the joint nobody else will inspect.',
  truth: 'I would rather hear the bitter truth than be soothed with a lie.',
};
export interface Heard { id: number; from: string; loc: string; day: number }
export type Say = [string, () => string];

export class Parley {
  heard: Heard[] = []; private did = new Map<string, number>();
  constructor(private g: Game) {}
  private get soc() { return this.g.soc; } private get L() { return this.g.soc.life; } private get T() { return this.g.soc.talk; } private get H() { return this.g.soc.heart; }
  /** once a day for each person and each kind of trying */
  private once(a: Actor, k: string) { const q = `${a.id}:${k}`; if (this.did.get(q) === this.g.day) return false; if (this.did.size > 300) this.did.clear(); this.did.set(q, this.g.day); return true; }
  private like(a: Actor, d: number) { const m = a.mind!; m.opinion = clamp(Math.round(m.opinion + d), -100, 100); }
  /** something reached your ears */
  hear(f: Fact, from: string) { if (this.heard.some((q) => q.id === f.id)) return; this.heard.push({ id: f.id, from, loc: this.L.here(this.g.player), day: this.g.day }); if (this.heard.length > 60) this.heard.shift(); f.kn = Math.max(1, f.kn); }
  facts(): [Heard, Fact][] { return this.heard.map((h) => [h, this.T.get(h.id)] as const).filter((q): q is [Heard, Fact] => !!q[1]).reverse(); }
  /** you know something about them that they would rather you did not */
  hold(a: Actor): Fact | null { for (const [, f] of this.facts()) if (f.a === a.id && f.sec) return f; return null; }

  // ------------------------------------------------------------------ asking
  /** how are you, really */
  inside(a: Actor): string {
    const m = a.mind!, f = this.H.top(a), n = f?.w ? this.g.byId(f.w) : null;
    if (socialClass(a) === 'child') return pick(['I am six.', 'I lost a front tooth yesterday. Want to see?', 'Hungry. I want bread and jam.']);
    const shut = 0.55 - facet(a, 'honest') * 0.25 - facet(a, 'social') * 0.2 - m.opinion / 160 - (m.psy?.tie === 'v' ? -0.25 : 0);
    if (!f || f.v < 0.2) {
      if ((m.stress ?? 0) > 60) {
        return byTone(a, {
          warm: 'My head is spinning with worries today.',
          blunt: 'Too much work and not enough sleep.',
          sly: 'Busy enough to keep my own counsel.',
          wary: 'Worn thin, and keeping my eyes open.',
        }, a.id);
      }
      return voiced(a, {
        noble: 'Well enough, attending to the duties of my house.',
        clergy: 'At peace, keeping the daily hours.',
        merchant: 'Well enough. The accounts are balanced so far.',
        martial: 'Steady and alert. All quiet on my end.',
        outcast: 'Still on my feet and clear of trouble.',
        common: pick([`All right today. I had ${taste(a).food} this morning.`, 'Managing fine, thank you.']),
      }, a.id);
    }
    if (Math.random() < shut && ['guilt', 'shame', 'envy', 'love', 'dread', 'grief'].includes(f.k)) {
      return ({
        guilt: 'Nothing is wrong. Why do you ask?',
        shame: 'Let us speak of something else.',
        envy: 'I am pleased for my neighbours, of course.',
        love: 'Nothing at all. Just warm in here.',
        dread: 'Everything is fine. Please keep your voice down.',
        grief: 'Keeping my hands busy. That is all.',
      } as Record<string, string>)[f.k];
    }
    const w = n ? one(n) : '';
    return (({
      joy: `In good spirits. ${f.why ?? 'The week has gone my way.'}`,
      grief: `${f.why ?? `It has been hard since ${w || 'that loss'}.`} Time dulls the sharpest edge, though the hollow stays.`,
      anger: `${f.why ?? `Ask ${w}.`} I am holding my temper, though it takes effort.`,
      dread: `${f.why ?? 'Something feels wrong.'} I have been keeping my boots laced at night.`,
      guilt: `${f.why ?? 'I did something wrong.'} It sits on my conscience every time I pass the square.`,
      shame: `${f.why ?? 'Word travels fast here.'} Every glance feels like a judgement.`,
      pride: `${f.why ?? 'The work turned out well.'} I am pleased with how it held.`,
      envy: `${f.why ?? `It is ${w}.`} Watching someone else take what I earned wears thin.`,
      thanks: `${f.why ?? `${w} helped me out.`} I will not forget that kindness soon.`,
      hope: `${f.why ?? 'Things may turn around.'} I do not want to jinx it by boasting.`,
      love: `${f.why ?? `It is ${w}.`} My mind keeps drifting back to them all day.`,
      scorn: `${f.why ?? `${w}.`} I gave them too much credit.`,
      awe: `${f.why ?? `I keep thinking about ${w}.`} I rarely see courage like that.`,
      relief: `${f.why ?? 'The worst is past.'} My shoulders finally feel lighter.`,
    }) as Record<string, string>)[f.k];
  }
  past(a: Actor): string {
    const m = a.mind!, L = [...(m.old ?? [])].sort((x, y) => x.day - y.day);
    if (socialClass(a) === 'child') return 'From the house down by the well.';
    const o = L[0];
    if (!o || m.opinion < -30) {
      return byTone(a, {
        warm: 'My people have lived along these roads for years.',
        blunt: 'I grew up around here. Same work as anyone else.',
        sly: 'Farther back than anyone here cares to trace.',
        wary: 'Nowhere you need to go looking for me.',
      }, a.id);
    }
    if (L.length > 1 && Math.random() < 0.45) { const q = pick(L.slice(1)); return `${q.text} That was ${this.ago(q.day)}, and I remember it clearly.`; }
    return o.text;
  }
  private ago(d: number) { const n = Math.floor((this.g.day - d) / 24); return n > 1 ? `${n} years ago` : n === 1 ? 'last year' : 'not so long ago'; }
  /** whatever they have been told, and are willing to be the one who told you */
  news(a: Actor): string {
    const m = a.mind!, L = (m.know ?? []).map((q) => [q, this.T.get(q[0])] as const).filter((q) => q[1] && q[1]!.a !== a.id && !this.heard.some((h) => h.id === q[1]!.id) && (!q[1]!.sec || this.L.bond(a, q[1]!.a) < -20 || m.opinion > 60 || facet(a, 'honest') < 0.3)).sort((x, y) => y[0][1] - x[0][1]) as [[number, number, number, number], Fact][];
    if (socialClass(a) === 'child') return pick(['Mam told me not to repeat what she said about the bailiff.', 'There is a big grey cat living in the grain mill.']);
    if (!L.length) {
      return voiced(a, {
        noble: 'No news of consequence has reached my hall today.',
        merchant: 'The wagons have brought nothing new to price.',
        martial: 'Patrols report the roads quiet for now.',
        outcast: 'Quiet today, and quiet suits me.',
        common: 'Nothing new around here today. Folks are keeping to their work.',
      }, a.id);
    }
    if (m.opinion < -25) {
      return byTone(a, {
        warm: 'I have no news to share right now.',
        blunt: 'Ask someone else.',
        sly: 'You ask plenty of questions for a passerby.',
        wary: 'I keep what I hear to myself.',
      }, a.id);
    }
    const [q, f] = L[Math.floor(Math.random() * Math.min(4, L.length))], src = q[2] && q[2] !== a.id && q[2] !== this.g.player.id ? this.g.byId(q[2]) : null;
    if (q[2] === this.g.player.id) return `You told me that story about ${shortName(f.an)}, and half the street already knows it.`;
    this.hear(f, one(a));
    const t = `${f.an} ${this.T.tell(f)}`;
    return q[2] === 0 ? `I saw this with my own eyes: ${t}.` : q[1] > 74 ? `${t}. Everybody in town knows it. ${src ? `${one(src)} told me first.` : ''}` : q[1] > 46 ? `Word is that ${t}. ${src ? `${one(src)} was the one saying it.` : 'So folks say.'}` : `I heard that ${t}. Take it with salt, though the tale travels fast.`;
  }
  /** who is in charge, and what this one thinks of it */
  chair(a: Actor): string {
    const m = a.mind!, s = this.soc.settlements.get(this.L.here(a) || m.home), o = s ? this.L.A(s.ruler) : null, R = s ? this.soc.power.rule.get(s.id) : null;
    if (!s || !o || !R) return 'No one holds the seat here right now.';
    if (o === a) {
      return voiced(a, {
        noble: 'I hold the seat here, and every petition crosses my desk.',
        common: 'I hold the chair right now. Mostly it means settling fence disputes.',
      }, a.id);
    }
    const b = this.L.bond(a, o.id), O = this.soc.orgs.of(a)[0], h = O ? this.soc.orgs.head(O) : null;
    const styleDesc = ({
      iron: 'with an iron hand',
      open: 'with an open hall',
      just: 'by the letter of the law',
      merry: 'with open tables and music',
      pious: 'under the blessing of the shrine',
      builder: 'with a surveyor’s cord',
      watchful: 'from behind locked gates',
      proud: 'with loud ceremony',
      curious: 'asking advice from every corner',
      idle: 'hardly lifting a finger',
    } as Record<string, string>)[R.s];
    const view = b > 40 ? `I would back ${one(o)} through a hard winter.` : b > 8 ? 'I have seen worse rulers in that seat.' : b > -20 ? 'They hold the seat, and people get on with their work.' : b > -50 ? `Few around here trust ${one(o)} further than they can see.` : 'Keep your voice low if you speak of them in this street.';
    return `${o.name}, ruling ${styleDesc}. ${view}${O && h ? ` ${O.name} answers to ${h === a ? 'me' : one(h)}, if you want real action.` : ''}`;
  }
  /** the ones worth crossing the square for */
  notable(a: Actor): string {
    const L = this.L.near(a).filter((b) => b.mind!.job !== 'child' && !b.mind!.thrall), S = L.filter((b) => b.mind!.psy?.star), M = L.map((b) => [b, this.soc.craft.best(b)] as const).sort((x, y) => y[1][1] - x[1][1])[0], q = S.length && Math.random() < 0.7 ? pick(S) : null;
    if (q) {
      const n = nature(q);
      return `${q.name}, the ${q.mind!.title ?? q.mind!.job}. ${up(n.star)}. ${this.soc.orgs.heads.has(q.id) || this.soc.settlements.get(q.mind!.home)?.ruler === q.id ? 'Runs things here, and people listen.' : facet(q, 'modest') > 0.6 || value(q, 'power') < 0.4 ? 'Keeps out of council business by choice.' : 'Quietly gaining weight in the town.'}`;
    }
    return M ? `${M[0].name}. ${up(this.soc.craft.grade(M[1][1]))} at ${M[1][0] === 'land' ? 'working the land' : M[1][0]}, and ${nature(M[0]).line.split(', ')[0]} in manner.` : 'You have met everybody worth knowing on this street.';
  }
  creed(a: Actor): string { const p = psyche(a), i = p.v.map((v, k) => [k, v]).sort((x, y) => y[1] - x[1]); return socialClass(a) === 'child' ? 'Honey bread.' : CREDO[VALUES[i[Math.random() < 0.7 ? 0 : 1][0]]]; }

  // ------------------------------------------------------------------ doing it to them
  say(a: Actor): Say[] {
    const m = a.mind!, H = this.H, T = this.T, L = this.L, out: Say[] = [], f = H.top(a), n = one(a);
    if (socialClass(a) === 'child') {
      return [['Crouch down and ask what they are building.', () => {
        if (this.once(a, 'play')) {
          this.like(a, 5); m.joy += 8;
          H.remember(a, 'The traveller in the red scarf knelt down in the dirt to look at my fort.', { e: 'joy', v: 50, w: this.g.player.id });
        }
        return pick(['It is a fort wall. Mind where you step.', 'This stick is the captain, and he lost his shield.', 'You can be the scout watching the gate.']);
      }]];
    }
    if (f && f.v > 0.25 && ['grief', 'dread', 'guilt', 'shame', 'anger'].includes(f.k) || (m.stress ?? 0) > 58) {
      out.push(['Sit with them a while.', () => {
        if (!this.once(a, 'sit')) return 'You have been kind enough today. Go tend your own road.';
        const ok = m.opinion / 100 + facet(a, 'social') * 0.5 - (m.psy?.tie === 'v' ? 0.3 : 0) + 0.3 > Math.random() * 0.7;
        if (!ok) {
          this.like(a, -2);
          return byTone(a, { warm: 'Thank you, though I would rather sit alone right now.', blunt: 'Leave me be.', sly: 'Save your pity for someone who asked for it.', wary: 'Keep walking. I do not want company.' }, a.id);
        }
        if (f) H.drop(a, f.k, f.w, 0.45);
        m.stress = Math.max(0, (m.stress ?? 0) - 16);
        this.like(a, 9);
        H.feel(a, 'thanks', 0.5, this.g.player.id, 'You sat with me without crowding me.');
        H.remember(a, 'The one with the red scarf sat beside me in silence, and it eased the weight.', { e: 'thanks', v: 62, w: this.g.player.id });
        const b = T.burden(a);
        if (b && m.opinion > 30 && Math.random() < 0.5) { this.hear(b, n); return `Let me tell you plainly, since you stayed: I ${T.first(b)}. Now someone else knows.`; }
        return byTone(a, {
          warm: 'Thank you. Just having someone sit quietly helps.',
          blunt: 'I appreciate that. You do not need to say anything.',
          sly: 'Rare to find someone who knows how to keep quiet.',
          wary: 'You can stay a minute, so long as we keep our voices down.',
        }, a.id);
      }]);
    }
    out.push(['Say something kind, and mean it.', () => {
      if (!this.once(a, 'kind')) return 'You already paid that compliment today.';
      const wise = talent(a, 'wit') > 0.6 && m.opinion < 10;
      this.like(a, wise ? 1 : 4 + (1 - facet(a, 'modest')) * 4);
      m.worth = Math.min(1, m.worth + 0.05);
      if (wise) return 'That is smoothly put. What are you really after?';
      if (facet(a, 'modest') > 0.6) {
        return voiced(a, {
          noble: 'You are generous with your praise.',
          clergy: 'I only do what duty asks.',
          common: 'That is kind of you to say. I only did my share.',
        }, a.id);
      }
      return voiced(a, {
        noble: 'It is gratifying to see good work recognized.',
        merchant: 'Reputation matters in this trade. Thank you.',
        common: 'Good to hear someone notice.',
      }, a.id);
    }]);
    // a word in the right ear
    const amb = (m.pre ?? 20) > 34 || !!m.psy?.star, s = this.soc.settlements.get(m.home);
    if (amb && s && s.ruler !== a.id && !m.thrall) {
      out.push([`Tell ${n} they ought to be running this place.`, () => {
        if (!this.once(a, 'rule')) return 'I heard you the first time, and I have been thinking on it since.';
        const w = this.soc.power.wants(a, 0.4) + m.opinion / 400;
        if (w < 0.2) {
          this.like(a, 1);
          return voiced(a, {
            noble: 'Too many headaches sit with that seal.',
            clergy: 'My place is at the shrine, not in the council chair.',
            common: 'Me in charge? No, thank you. Too many angry neighbours at the door.',
          }, a.id);
        }
        m.ambition = Math.min(1, m.ambition + 0.14);
        if (Math.random() < 0.4 + m.opinion / 200) m.dream = 'rule';
        m.has.owed = (m.has.owed ?? 0) + 2;
        delete m.did.rule;
        H.feel(a, 'hope', 0.6, undefined, 'Someone told me I ought to hold the seat.');
        H.remember(a, 'The traveller in the red scarf told me I ought to run this town, and I did not laugh it off.', { e: 'hope', v: 60, w: this.g.player.id });
        return byTone(a, {
          warm: 'Do you think so? The people here deserve steadier hands.',
          blunt: `Someone should replace ${this.L.A(s.ruler) ? one(this.L.A(s.ruler)!) : 'the current ruler'}. Might as well be me.`,
          sly: 'Keep your voice down. Say that again when the square clears.',
          wary: 'Careful saying that within earshot of the watch.',
        }, a.id);
      }]);
    }
    // two people who do not speak
    const foe = Object.entries(m.ties ?? {}).filter(([, k]) => k === 'rival' || k === 'betrayer').map(([i]) => L.A(+i)).concat(Object.entries(m.bonds).filter(([, v]) => v < -40).map(([i]) => L.A(+i))).find((b) => b?.mind && b !== this.g.player);
    if (foe?.mind) {
      out.push([`Ask them to make it up with ${one(foe)}.`, () => {
        if (!this.once(a, 'peace')) return 'I said I would think on it. Do not press me.';
        const p = facet(a, 'forgive') * 0.7 + facet(foe, 'forgive') * 0.4 + m.opinion / 160 + m.awe / 260 + foe.mind!.opinion / 260 + this.g.hero.rank('voice') * 0.06 - H.has(a, 'anger', foe.id) * 0.6;
        if (p < 0.35 + Math.random() * 0.45) {
          this.like(a, -2);
          return byTone(a, {
            warm: `Did ${one(foe)} send you? I am not ready to sit down with them yet.`,
            blunt: 'Stay out of it.',
            sly: 'If they want peace, they know where my door is.',
            wary: 'Forgive quickly and you get burned twice.',
          }, a.id);
        }
        L.bind(a, foe, 62);
        for (const [x, y] of [[a, foe], [foe, a]]) {
          H.drop(x, 'anger', y.id);
          if (x.mind!.ties?.[y.id]) x.mind!.ties[y.id] = 'friend';
          x.mind!.foes = x.mind!.foes.filter((i) => i !== y.id);
          if (x.mind!.dream === 'revenge' && !x.mind!.foes.length) x.mind!.dream = 'peace';
          H.feel(x, 'relief', 0.6);
          H.remember(x, `${y.name} and I clasped hands while the traveller in the red scarf stood witness.`, { e: 'relief', v: 66, w: y.id });
        }
        this.like(a, 8);
        foe.mind!.opinion = clamp(foe.mind!.opinion + 10, -100, 100);
        this.g.soc.record('player', `${a.name} and ${foe.name} made peace after the traveller in the red scarf spoke to both.`, { loc: m.home });
        return `Tell ${one(foe)} I will meet them by the well and settle it properly.`;
      }]);
    }
    // what you know about them
    const sec = this.hold(a);
    if (sec) {
      out.push([`“I know that you ${T.plural(T.tell(sec))}.” <small>and I will keep it</small>`, () => {
        if (!this.once(a, 'keep')) return 'You gave your word already. I am holding you to it.';
        this.like(a, facet(a, 'fair') > 0.4 ? 22 : 8);
        m.dread = clamp(m.dread + 6, 0, 100);
        H.feel(a, 'relief', 0.6);
        (m.ties ??= {})[this.g.player.id] = 'saviour';
        H.remember(a, 'The traveller in the red scarf knows my secret and promised silence. I believe them.', { e: 'relief', v: 78, w: this.g.player.id });
        return byTone(a, {
          warm: 'Thank you for keeping faith with me. Do not tell me who spoke.',
          blunt: 'Good. Keep your mouth shut and we have no trouble.',
          sly: 'A quiet favour earns a quiet favour in return.',
          wary: 'I hope your word holds better than most.',
        }, a.id);
      }], [`“It would be a pity if it got out.” <small>ask for money</small>`, () => {
        if (!this.once(a, 'squeeze')) return 'My purse is already empty from your last visit.';
        if (facet(a, 'nerve') + facet(a, 'bold') > 1.25) {
          this.like(a, -45);
          if (Math.random() < 0.5) T.confess(a, sec);
          H.feel(a, 'anger', 0.9, this.g.player.id, 'You tried to blackmail me.');
          return 'Then let it out! Hear this, all of you: this stranger is trying to squeeze coin out of me!';
        }
        const c = Math.min(Math.floor(m.gold), 14 + Math.floor(Math.random() * 22));
        m.gold -= c; this.g.hero.gold += c; this.g.audio?.sfx('coin');
        this.like(a, -40);
        m.dread = clamp(m.dread + 34, 0, 100);
        m.stress = Math.min(100, (m.stress ?? 20) + 30);
        H.feel(a, 'dread', 0.9, this.g.player.id, 'You extorted coin for your silence.');
        H.remember(a, `The traveller in the red scarf bled me for ${c} coin to stay quiet.`, { e: 'dread', v: 86, w: this.g.player.id });
        return c ? `Take it. ${c} coin. That was meant for the winter grain.` : 'There is nothing left in my purse. Look for yourself.';
      }], ['“You should tell them yourself.”', () => {
        const p = facet(a, 'honest') * 0.6 + facet(a, 'nerve') * 0.3 + m.opinion / 200 + H.has(a, 'guilt') * 0.5 - CRIMES(sec.k) * 0.4;
        if (p > 0.45 + Math.random() * 0.4) {
          m.plan = this.soc.schemes.make('confess', a) ?? m.plan;
          H.remember(a, 'The traveller in the red scarf told me to own up to it myself, and they were right.', { e: 'relief', v: 64, w: this.g.player.id });
          this.like(a, 8);
          return 'You are right. I have carried this long enough. Will you stand nearby when I speak?';
        }
        this.like(a, -4);
        return 'Easy for a stranger to say when your name is not on the line.';
      }]);
    }
    return out;
  }
  /** the stories you could carry to this person */
  carry(a: Actor): Say[] { const T = this.T, m = a.mind!; if (m.job === 'child') return []; return this.facts().filter(([, f]) => f.a !== a.id && !T.knows(a, f.id)).map(([, f]) => [f, Math.abs(this.L.bond(a, f.a)) + (f.b === a.id ? 200 : 0) + (f.a === m.spouse ? 300 : 0) + (CRIMES(f.k) ? 20 : 0) + (this.g.byId(f.a)?.mind?.home === m.home ? 30 : 0)] as const).sort((x, y) => y[1] - x[1]).slice(0, 6).map(([f]) => [`${f.an} ${T.tell(f)}.${f.sec ? ' <small>a secret</small>' : ''}`, () => this.tell(a, f)] as Say); }
  private tell(a: Actor, f: Fact): string {
    const T = this.T, m = a.mind!, who = this.L.A(f.a), b0 = this.L.bond(a, f.a);
    T.learn(a, f, clamp(58 + m.opinion * 0.35 + m.awe * 0.2 + this.g.hero.rank('voice') * 5, 15, 96), 0);
    const k = T.knows(a, f.id);
    if (!k) {
      this.like(a, b0 > 40 ? -9 : -3);
      return b0 > 40 ? `I have known ${shortName(f.an)} for years. Watch what rumours you repeat.` : 'I do not believe that for a second.';
    }
    k[2] = this.g.player.id;
    if (f.sec && who?.mind && Math.random() < 0.3) {
      who.mind.opinion = clamp(who.mind.opinion - 30, -100, 100);
      this.H.feel(who, 'anger', 0.7, this.g.player.id, 'You spread my secret.');
    }
    if (this.soc.power.duty(a) && CRIMES(f.k) > 0.2) {
      const n = this.soc.power.cases.length;
      this.soc.power.report(a, f, a);
      if (this.soc.power.cases.length > n) {
        return voiced(a, {
          noble: `${shortName(f.an)} will answer for this in the morning hearing.`,
          martial: `Noted. We will bring ${shortName(f.an)} before the square in the morning.`,
          common: `${shortName(f.an)}, then. There will be a hearing in the square tomorrow morning.`,
        }, a.id);
      }
    }
    const j = T.judge(a, f);
    if (f.b === a.id) return 'Wait. Say that name again slowly.';
    if (f.a === m.spouse) return 'Excuse me. Give me a moment to take that in.';
    if (b0 > 45 && j < 0) return `I will ask ${shortName(f.an)} directly before I believe a word of it.`;
    if (j < -0.4) return byTone(a, { warm: 'That is ugly news, though I thank you for warning me.', blunt: 'Dirty business. Thank you for telling me.', sly: 'Useful to know who cannot be trusted.', wary: 'I knew something was off about them.' }, a.id);
    if (j > 0.35) return byTone(a, { warm: `Good on ${shortName(f.an)}. Folks ought to hear that.`, blunt: 'Well done by them.', sly: 'That will raise their stock before nightfall.', wary: 'Good to hear somebody acted cleanly for once.' }, a.id);
    return pick(['Is that right? I had not heard.', 'Thank you for passing that along.']);
  }
  /** people around here you could say something untrue about */
  marks(a: Actor): Actor[] { return this.L.near(a).filter((b) => b.mind!.job !== 'child' && !b.mind!.thrall).map((b) => [b, (this.soc.settlements.get(b.mind!.home)?.ruler === b.id ? 40 : 0) + Math.abs(this.L.bond(a, b.id)) + b.mind!.fame * 0.5] as const).sort((x, y) => y[1] - x[1]).slice(0, 5).map((q) => q[0]); }
  lies(a: Actor, foe: Actor): Say[] { const K: [FactKind, string][] = [['theft', 'steals'], ['plot', 'is after the chair'], ['coward', 'ran when it counted'], ['cruelty', 'is cruel when nobody is looking']]; return K.map(([k, t]) => [`${one(foe)} ${t}.`, () => this.lie(a, foe, k)] as Say); }
  private lie(a: Actor, foe: Actor, k: FactKind): string {
    const T = this.T, m = a.mind!;
    if (!this.once(a, 'lie')) return 'That is two accusations in one day. Save your breath.';
    const f = T.make(k, foe, null, { size: 0.5, by: this.g.player.id, loc: this.L.here(a) }), sure = clamp(60 + m.opinion * 0.3 + this.g.hero.rank('voice') * 7 - talent(a, 'wit') * 34 - Math.max(0, this.L.bond(a, foe.id)) * 0.6, 4, 92);
    T.learn(a, f, sure, 0);
    const q = T.knows(a, f.id);
    if (!q || q[1] < 34) {
      m.know = m.know?.filter((x) => x[0] !== f.id);
      this.like(a, -16);
      if (this.L.bond(a, foe.id) > 30) {
        foe.mind!.opinion = clamp(foe.mind!.opinion - 34, -100, 100);
        this.H.feel(foe, 'anger', 0.8, this.g.player.id, `${one(a)} told me what you have been saying.`);
      }
      this.H.remember(a, `The traveller in the red scarf tried to feed me a clumsy lie about ${foe.name}.`, { e: 'scorn', v: 44, w: this.g.player.id });
      return byTone(a, {
        warm: `That does not sound like ${one(foe)} at all.`,
        blunt: `I had supper with ${one(foe)} last night. Try that tale somewhere else.`,
        sly: 'You will have to tell a cleaner lie than that to fool me.',
        wary: 'You are making that up. Keep your distance.',
      }, a.id);
    }
    q[2] = this.g.player.id; f.kn = 1;
    if (this.soc.power.duty(a)) this.soc.power.report(a, f, a);
    this.g.toast('It will be all over town by supper.');
    return byTone(a, {
      warm: `I hate to hear that about ${one(foe)}, though I will warn the others.`,
      blunt: `${one(foe)}? Wait until the rest of the square hears this.`,
      sly: 'Interesting. Who else have you told?',
      wary: 'I had my doubts about them already. Wait until dusk.',
    }, a.id);
  }
  save() { return { heard: this.heard }; } load(d: any) { this.heard = d?.heard ?? []; }
}
