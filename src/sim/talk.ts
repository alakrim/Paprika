// What people know about each other, which is not the same as what happened. Something happens; whoever saw it carries it off;
// it is told, half remembered, improved, doubted, denied and occasionally made up from nothing by somebody with a reason.
// Nobody in here has access to the truth. They have access to whoever they had lunch with.
import { clamp } from '../core/math';
import { shortName } from '../game/data';
import type { Game } from '../game/game';
import type { Actor, Mind } from './actor';
import { facet, nudgeValue, psyche, talent, value, VALUES, type Value } from './psyche';
import type { Happening, Society } from './society';
import { byTone, voiced } from './register';

export type FactKind = 'theft' | 'murder' | 'brawl' | 'cruelty' | 'kindness' | 'rescue' | 'brave' | 'coward' | 'affair' | 'plot' | 'slander' | 'squeeze' | 'fraud' | 'drunk' | 'arson' | 'master' | 'idea' | 'heal' | 'gift' | 'slay' | 'betray' | 'refuse' | 'jilt' | 'confess' | 'wrong' | 'ruling' | 'other';
/** by: who made it up. of: what it was before somebody misremembered it. sec: somebody would rather this stayed small. kn: how many know */
export interface Fact { id: number; day: number; k: FactKind; a: number; an: string; b?: number; bn?: string; loc: string; n: number; by?: number; of?: number; sec?: 1; text?: string; kn: number; good?: number }
interface Kind { good: number; tags: Partial<Record<Value, number>>; hot: number; crime?: number; say: string[] }
const K: Record<FactKind, Kind> = {
  theft: { good: -0.5, tags: { justice: -1, duty: -0.5 }, hot: 0.7, crime: 0.4, say: ['took coin from under {b}’s floor', 'had a hand in {b}’s lockbox', 'robbed {b} while {b} was at the well'] },
  murder: { good: -1, tags: { care: -1, justice: -1, safety: -0.5 }, hot: 1, crime: 1, say: ['killed {b}', 'is the reason {b} is dead', 'laid {b} in the ground'] },
  brawl: { good: -0.12, tags: { glory: 0.25, care: -0.3, tradition: -0.2 }, hot: 0.5, crime: 0.08, say: ['knocked {b} down behind the inn', 'fought {b} in the street'] },
  cruelty: { good: -0.7, tags: { care: -1, justice: -0.4 }, hot: 0.6, say: ['was cruel to {b}', 'made {b} beg'] },
  kindness: { good: 0.5, tags: { care: 1 }, hot: 0.35, say: ['helped {b} when nobody else stepped up', 'walked {b} safely home after dark'] },
  rescue: { good: 0.8, tags: { freedom: 1, care: 0.7, glory: 0.4 }, hot: 0.9, say: ['broke {b} out of chains', 'went into the pens and brought {b} out'] },
  brave: { good: 0.6, tags: { glory: 0.9, duty: 0.6 }, hot: 0.6, say: ['held the gate when others broke and ran', 'stood their ground'] },
  coward: { good: -0.4, tags: { glory: -0.9, duty: -0.7 }, hot: 0.6, say: ['ran and left people behind', 'hid in the storehouse until the raid passed'] },
  affair: { good: -0.3, tags: { duty: -0.9, tradition: -0.8, pleasure: 0.25 }, hot: 1, say: ['has been meeting {b} after dark', 'has been seeing {b} in secret'] },
  plot: { good: -0.3, tags: { duty: -0.8, tradition: -0.5, power: 0.3 }, hot: 0.95, crime: 0.7, say: ['means to seize the chair in {loc}', 'has been bribing the night watch'] },
  slander: { good: -0.6, tags: { truth: -1, justice: -0.7 }, hot: 0.7, crime: 0.15, say: ['made up that rumour about {b}', 'spread lies about {b} through the square'] },
  squeeze: { good: -0.7, tags: { justice: -1, care: -0.5 }, hot: 0.8, crime: 0.35, say: ['extorted coin from {b} to keep silent', 'has {b} paying hush money on market days'] },
  fraud: { good: -0.5, tags: { justice: -0.8, truth: -0.5 }, hot: 0.55, crime: 0.25, say: ['sold {b} short measure under a false seal', 'sells short weight on the market scale'] },
  drunk: { good: -0.15, tags: { tradition: -0.4, duty: -0.4, pleasure: 0.3 }, hot: 0.4, say: ['fell asleep beside the horse trough', 'sang loud enough to wake the whole street'] },
  arson: { good: -1, tags: { care: -1, justice: -0.8, safety: -1 }, hot: 1, crime: 0.9, say: ['set the fire at {b}’s roof', 'burned {b}’s workshop out'] },
  master: { good: 0.5, tags: { craft: 1, glory: 0.4 }, hot: 0.5, say: ['crafted something people cross town to see', 'surpassed every master who taught them'] },
  idea: { good: 0.6, tags: { truth: 1, novelty: 0.7 }, hot: 0.55, say: ['worked out a method nobody else had solved', 'came back from the hills with a new design'] },
  heal: { good: 0.7, tags: { care: 1, truth: 0.2 }, hot: 0.4, say: ['sat with {b} until the fever broke', 'tended {b} through the worst of the sickness'] },
  gift: { good: 0.5, tags: { care: 0.9 }, hot: 0.35, say: ['gave {b} silver and asked for nothing back', 'paid what {b} owed without boasting'] },
  slay: { good: 0.8, tags: { glory: 1, safety: 0.6 }, hot: 0.9, say: ['killed the beast in the hills'] },
  betray: { good: -0.7, tags: { duty: -1, truth: -0.6 }, hot: 0.75, say: ['broke faith with {b}', 'let {b} walk straight into trouble'] },
  refuse: { good: 0.3, tags: { freedom: 0.6, power: -0.5 }, hot: 0.6, say: ['was offered the chair and turned it down twice', 'turned down the town seal and went home'] },
  jilt: { good: -0.3, tags: { duty: -0.5, care: -0.4 }, hot: 0.7, say: ['promised to wed {b} and backed out', 'left {b} waiting by the shrine'] },
  confess: { good: 0.4, tags: { truth: 1, justice: 0.6 }, hot: 0.7, say: ['stood up and owned up before the crowd', 'spoke the truth without being forced'] },
  wrong: { good: -0.8, tags: { justice: -1, truth: -0.5 }, hot: 0.95, say: ['punished {b} for something {b} did not do', 'condemned {b} on false word'] },
  ruling: { good: 0, tags: { justice: 0.3 }, hot: 0.4, say: ['settled the ruling in {loc}'] }, other: { good: 0, tags: {}, hot: 0.5, say: ['did something notable'] },
};
export const CRIMES = (k: FactKind) => K[k].crime ?? 0;
type Act = 'small' | 'confide' | 'gossip' | 'brag' | 'joke' | 'debate' | 'flatter' | 'comfort' | 'insult' | 'menace' | 'flirt' | 'advise' | 'sorry' | 'lie' | 'ask' | 'praise' | 'nag' | 'plan' | 'omen';
const one = (a: { name: string }) => shortName(a.name), up = (s: string) => s[0].toUpperCase() + s.slice(1);
/** which way a value argument goes when neither side has slept */
const CREEDS: Record<Value, [string, string]> = {
  power: ['Someone has to hold authority, better someone with the spine for it.', 'Show me one ruler whom power actually improved.'],
  glory: ['If no one remembers your name, the deed fades with you.', 'Let others chase songs. A quiet life is enough for me.'],
  pleasure: ['Hard work is worth nothing if you never enjoy what it buys.', 'Comfort softens people faster than hardship ever did.'],
  novelty: ['Doing a thing for a hundred years does not make it right.', 'Old habits survive because they work.'],
  freedom: ['No one gets to order my roof around.', 'If everyone answers only to themselves, who maintains the road?'],
  justice: ['The law has to weigh every house by the same scale.', 'Folks only cry for fairness when they are losing.'],
  care: ['If a neighbour is falling behind, you lend a hand.', 'Carry one burden for free and soon you carry ten.'],
  tradition: ['My elders kept these customs and brought the town through hard winters.', 'Old customs stay around because nobody asks if they still fit.'],
  duty: ['If you give your word, you stand by it.', 'Nobody should be bound by promises made before they had a choice.'],
  safety: ['You only mock thick walls when the roads are peaceful.', 'Hiding behind a locked gate is no way to live.'],
  craft: ['If you build something, make it strong enough to outlast you.', 'A tool only needs to do its job, not win a prize.'],
  truth: ['I would rather know the whole truth, even when it hurts.', 'Some truths only open wounds that were already healing.'],
};

export class Talk {
  facts = new Map<number, Fact>(); private next = 1; /** what everybody in a town thinks of somebody, added up once a day: "town:id" */ word = new Map<string, number>();
  constructor(private g: Game, private soc: Society) {}
  private get r() { return this.soc.rng; }
  private get life() { return this.soc.life; }
  get(id: number) { return this.facts.get(id); }

  // ------------------------------------------------------------------ things that happened
  /** the sentence, without its subject */
  tell(f: Fact): string { if (f.text) return f.text; const l = K[f.k].say; return l[f.id % l.length].replace(/\{b\}/g, f.bn ? shortName(f.bn) : 'somebody').replace('{loc}', this.soc.nm(f.loc)); }
  make(k: FactKind, a: Actor, b: Actor | null, o: { size?: number; loc?: string; text?: string; by?: number; of?: number; sec?: boolean; good?: number } = {}): Fact { const f: Fact = { id: this.next++, day: this.g.day, k, a: a.id, an: a.name, loc: o.loc ?? (this.life.here(a) || a.mind?.home || ''), n: Math.round((o.size ?? 0.5) * 100) / 100, kn: 0 }; if (b) { f.b = b.id; f.bn = b.name; } if (o.text) f.text = o.text; if (o.by) f.by = o.by; if (o.of) f.of = o.of; if (o.sec) f.sec = 1; if (o.good !== undefined) f.good = o.good; this.facts.set(f.id, f); return f; }
  /** Something was done. The one who did it judges themselves, the one it was done to does not need to be told, and whoever was looking was looking. */
  happen(k: FactKind, a: Actor, b: Actor | null, o: { size?: number; loc?: string; text?: string; good?: number; seen?: Actor[]; hidden?: boolean; blind?: boolean } = {}): Fact {
    const f = this.make(k, a, b, o), near = o.seen ?? (o.hidden ? [] : this.life.near(a).filter((q) => q !== b && !q.mind!.babe && this.r.chance(0.12 + (o.size ?? 0.5) * 0.3)).slice(0, 7)); if (o.hidden && (o.good ?? K[k].good) < 0) f.sec = 1; const live = this.g.active.length && a.active ? this.soc.repute.eyes(a.x, a.z, a) : []; const E = new Set(o.hidden ? live.slice(0, 1) : [...near, ...live]); E.delete(a); if (b) E.delete(b); if (a.mind) { this.learn(a, f, 100, 0); if (f.sec) this.heavy.add(a.id); } if (b?.mind && !o.blind) this.learn(b, f, 100, 0); for (const w of E) if (w.mind && w.mind.job !== 'child') this.learn(w, f, 100, 0); return f;
  }
  /** what the rest of the program calls when it does not care who thinks what */
  heed(h: Happening) { if (!h.who?.mind && !h.to?.mind) return; const who = h.who ?? h.to!; const k = (h.k in K ? h.k : 'other') as FactKind; this.happen(k, who, h.who ? h.to ?? null : null, { size: h.big ?? 0.5, loc: h.loc, text: k === 'other' || h.k !== k ? h.text : undefined, good: h.good, seen: h.seen }); }

  // ------------------------------------------------------------------ believing
  /** right or wrong, by this person's own lights, -1..1 */
  judge(o: Actor, f: Fact): number { const q = K[f.k]; let s = 0; for (const [v, w] of Object.entries(q.tags) as [Value, number][]) s += w * (value(o, v) * 1.5 - 0.25); return clamp(s * 0.6 + (f.good ?? q.good) * 0.45, -1, 1) * (0.55 + f.n * 0.45); }
  knows(a: Actor, id: number) { return a.mind?.know?.find((q) => q[0] === id); }
  learn(a: Actor, f: Fact, sure: number, src: number): boolean {
    const m = a.mind!; if (m.babe || f.a === this.g.player.id) return false; const L = (m.know ??= []), had = L.find((q) => q[0] === f.id); if (had) { had[1] = Math.round(had[1] + (100 - had[1]) * (sure / 100) * 0.3); return false; } const S = src ? this.life.A(src) : null, G = this.life, bad = this.judge(a, f) < 0, bw = G.bond(a, f.a);
    // the same story, told differently: whoever was there wins
    const root = f.of ?? f.id, twin = L.map((q) => this.get(q[0])).find((q) => q && (q.of ?? q.id) === root && q.id !== f.id); if (twin) { const k = this.knows(a, twin.id)!; if (k[1] >= sure) { if (k[1] > 94 && k[2] === 0 && S) { this.life.bind(a, S, -2); } return false; } L.splice(L.indexOf(k), 1); twin.kn--; }
    if (src && S) { sure *= clamp(0.55 + G.bond(a, src) / 220 + (facet(S, 'honest') - 0.5) * 0.3, 0.2, 1); if (bad && bw > 40) sure *= 1 - bw / 170; else if (bad && bw < -20) sure *= 1.3; if (f.by && talent(a, 'wit') > 0.62) sure *= 0.62; if (f.a === a.id) { if (f.by || f.of) this.accused(a, f, S); return true; } if (sure < 20) { if (bad && bw > 40) { G.bind(a, S, -6, false); if (this.r.chance(0.3)) this.soc.heart.remember(a, `${S.name} told me something about ${shortName(f.an)}. I did not like how ready it was.`); } return false; } }
    sure = Math.round(clamp(sure, 5, 100)); L.push([f.id, sure, src, this.g.day]); f.kn++; if (f.sec && f.kn > 7) this.out(f); const cap = 7 + Math.round(talent(a, 'recall') * 9); if (L.length > cap) { let i = 0, b = 1e9; L.forEach((q, n) => { const t = this.get(q[0]), v = t ? q[1] * 0.3 + K[t.k].hot * 30 + (t.a === a.id ? (t.sec ? 400 : 60) : t.b === a.id ? 60 : 0) + Math.abs(G.bond(a, t.a)) * 0.25 - Math.min(40, this.g.day - q[3]) * 1.4 : -1; if (v < b && n < L.length - 1) { b = v; i = n; } }); const t = this.get(L[i][0]); if (t) t.kn--; L.splice(i, 1); }
    this.mind(a, f, sure / 100, src); return true;
  }
  /** no longer a secret. Nobody decided this */
  private out(f: Fact) { f.sec = undefined; const a = this.life.A(f.a); if (!a?.mind) return; if (f.k !== 'drunk') this.soc.record('life', `It is all over ${this.soc.nm(f.loc)} that ${f.an} ${this.tell(f)}.${f.by ? ' Not everyone is sure where the tale began.' : ''}`, { loc: f.loc }); this.soc.heart.feel(a, 'shame', 0.7, undefined, 'Everybody in the square knows.'); for (const b of this.life.near(a)) if (b.mind!.ties?.[a.id] === 'squeezer') { delete b.mind!.ties![a.id]; if (a.mind.ties?.[b.id] === 'squeezed') delete a.mind.ties[b.id]; } }
  /** what it does to them to know it */
  private mind(a: Actor, f: Fact, c: number, src: number) {
    const m = a.mind!, H = this.soc.heart, L = this.life, j = this.judge(a, f), who = L.A(f.a), to = f.b ? L.A(f.b) : null, w = c * (src ? 0.75 : 1.15), why = `${shortName(f.an)} ${this.told(f, a)}.`;
    if (f.a === a.id) { if (j < -0.12) { H.feel(a, 'guilt', -j * 0.9, f.b, `I ${this.first(f)}.`); if (f.sec) H.feel(a, 'dread', 0.25 + (K[f.k].crime ?? 0.1) * 0.5, undefined, 'Somebody will find out.'); } else if (j > 0.15) { H.feel(a, 'pride', j * 0.7, undefined, `I ${this.first(f)}.`); m.worth = Math.min(1, m.worth + j * 0.12); } return; } if (!who?.mind) return;
    if (f.b === a.id) { const g = f.good ?? K[f.k].good; if (g < 0) { const hot = clamp(0.3 - g * 0.8, 0, 1) * c, weak = facet(a, 'nerve') < 0.36 && (who.mind.dom ?? 0) > (m.dom ?? 0) + 12; H.feel(a, weak ? 'dread' : 'anger', hot, f.a, why); L.bind(a, who, g * 62 * c, false); if (g < -0.6 && facet(a, 'forgive') < 0.3 && !m.kin.includes(who.id)) { (m.ties ??= {})[who.id] ??= 'betrayer'; if (g < -0.9 && !m.foes.includes(who.id)) m.foes.push(who.id); } H.remember(a, up(why), { e: weak ? 'dread' : 'anger', v: 40 - g * 45, w: f.a }); } else if (g > 0.1) { H.feel(a, 'thanks', g * 0.9, f.a, why); L.bind(a, who, g * 42 * facet(a, 'fair') + 6, false); if (g > 0.7) (m.ties ??= {})[who.id] = 'saviour'; } return; }
    const kin = to ? L.bond(a, to.id) / 100 : 0; let d = j * 26; if ((f.good ?? K[f.k].good) < 0 && kin > 0.25) { d -= kin * 40; H.feel(a, 'anger', kin * 0.7 * c, f.a, why); } else if ((f.good ?? K[f.k].good) < 0 && kin < -0.3) d += 12; else if ((f.good ?? 0) > 0 && kin > 0.3) d += kin * 20;
    L.bind(a, who, d * w, false); if (j < -0.45) H.feel(a, facet(a, 'nerve') < 0.4 && (K[f.k].crime ?? 0) > 0.8 ? 'dread' : 'scorn', -j * 0.5 * c, f.a, why); else if (j > 0.4) { if (who.mind.job === m.job && facet(a, 'modest') < 0.42 && L.bond(a, f.a) < 40) { H.feel(a, 'envy', j * 0.8 * c, f.a, `${up(why)} Everybody keeps bringing it up.`); if (this.has(m, f.a) === undefined && this.r.chance(0.5)) (m.ties ??= {})[f.a] = 'rival'; } else { H.feel(a, 'awe', j * 0.6 * c, f.a, why); if (j > 0.62 && this.has(m, f.a) === undefined && !Object.values(m.ties ?? {}).includes('hero') && this.r.chance(0.07)) (m.ties ??= {})[f.a] = 'hero'; } }
    if (f.k === 'affair') { const sp = m.spouse; if (sp && (sp === f.a || sp === f.b)) { H.feel(a, 'anger', 0.9 * c, sp, 'I found out from town talk.'); H.feel(a, 'grief', 0.7 * c, sp); H.remember(a, `It was ${shortName(f.a === sp ? f.bn ?? 'somebody' : f.an)}. I trusted them under my roof.`, { e: 'anger', v: 88, w: sp }); const q = L.A(sp); if (q) { L.bind(a, q, -80 * c, false); if (c > 0.5 && this.r.chance(0.75 - facet(a, 'forgive') * 0.6)) this.part(a, q); } } }
  }
  private has(m: Mind, id: number) { return m.ties?.[id]; }
  /** the same sentence with 'they' in front of it instead of a name */
  plural(t: string) { return t.replace(/^(has|is|was|does)\b/, (w) => ({ has: 'have', is: 'are', was: 'were', does: 'do' } as Record<string, string>)[w]).replace(/^(means|waters|tells|writes|lets|knows|sells)\b/, (w) => w.slice(0, -1)).replace(/\band is\b/g, 'and are').replace(/\band says\b/g, 'and say').replace(/\band wears\b/g, 'and wear').replace(/\band brings\b/g, 'and bring').replace(/\band writes\b/g, 'and write').replace(/\band signs\b/g, 'and sign').replace(/\band has\b/g, 'and have'); }
  /** the same story, told by the one it was done to */
  told(f: Fact, a: Actor) { const t = this.tell(f); if (f.b !== a.id || !f.bn) return t; const n = shortName(f.bn); return t.split(`${n}’s`).join('my').replace(`while ${n} was`, 'while I was').replace(`and ${n} are`, 'and I are').replace(`for something ${n} did`, 'for something I did').replace(`it was ${n}`, 'it was me').replace(`let ${n} walk`, 'let me walk').split(n).join('me').replace('paid what me owed', 'paid what I owed'); }
  first(f: Fact) { return this.plural(this.tell(f)).replace(/^are\b/, 'am').replace(/^were\b/, 'was').replace(/\btheir\b/g, 'my').replace(/\bthem\b/g, 'me').replace(/\bthey\b/g, 'I').replace(/\band are\b/g, 'and am'); }
  /** a marriage ends cleanly in word and house */
  part(a: Actor, b: Actor) { const m = a.mind!, q = b.mind!; if (m.spouse !== b.id) return; m.spouse = 0; q.spouse = 0; m.kin = m.kin.filter((i) => i !== b.id); q.kin = q.kin.filter((i) => i !== a.id); m.sore = q.sore = this.life.now() + this.r.range(200, 500); this.soc.record('life', `${a.name} and ${b.name} of ${this.soc.nm(m.home)} have parted ways.`, { loc: m.home }); this.soc.heart.turn(a, 'They were married once, though neither speaks of it now.'); if (q.bed === m.bed) { const l = this.soc.spots(q.home, 'home'); q.bed = l.length ? this.r.pick(l) : null; } }
  /** somebody has heard what is being said about them, and it is not true */
  private accused(a: Actor, f: Fact, from: Actor) {
    const H = this.soc.heart, m = a.mind!; H.feel(a, 'anger', 0.6, f.by ?? undefined, `They are claiming I ${this.first(f)}, which is false.`); H.remember(a, `${from.name} asked me whether the rumour was true. I could see doubt in their eyes.`, { e: 'anger', v: 56 }); m.know = (m.know ?? []).filter((q) => q[0] !== f.id); this.life.bind(a, from, 3, false);
    // following a story back to the mouth it came out of
    if (f.by === this.g.player.id && this.r.chance(0.2 + talent(a, 'wit') * 0.5)) { m.opinion = clamp(m.opinion - 44, -100, 100); H.feel(a, 'anger', 0.9, f.by, 'You started this lie about me.'); H.remember(a, 'I traced the rumour back across town, and it led straight to the traveller in the red scarf.', { e: 'anger', v: 80, w: f.by }); this.g.toast(`${a.name} has found out who started that story.`); return; }
    if (f.by && this.r.chance(0.12 + talent(a, 'wit') * 0.4 + talent(a, 'cunning') * 0.2)) { const w = this.life.A(f.by); if (w?.mind && w !== a) { const s = this.happen('slander', w, a, { size: 0.6, seen: [from] }); void s; (m.ties ??= {})[w.id] = 'betrayer'; this.soc.record('life', this.r.pick([`${a.name} of ${this.soc.nm(m.home)} traced the rumour back through the quarter to ${w.name}.`, `${a.name} found out that ${w.name} started the rumour, and confronted them in ${this.soc.nm(m.home)}.`, `${a.name} of ${this.soc.nm(m.home)} worked out that ${w.name} invented the whole tale.`]), { loc: m.home }); } }
  }

  // ------------------------------------------------------------------ passing it on
  /** the most tellable thing a knows that b does not */
  pick(a: Actor, b: Actor): [Fact, number] | null {
    const m = a.mind!, B = this.life.bond(a, b.id), loose = 1 - facet(a, 'honest') * 0.4; let best: [Fact, number] | null = null, bv = 9; for (const [id, c, , day] of m.know ?? []) { const f = this.get(id); if (!f || c < 30 || b.id === f.a && (f.good ?? K[f.k].good) < 0 && this.r.chance(0.8) || this.knows(b, id)) continue; const mine = f.a === a.id, hate = this.life.bond(a, f.a); if (mine && (f.good ?? K[f.k].good) < 0) continue; if (f.sec && (hate > 20 || B < 30 && hate > -25)) continue; if (m.ties?.[f.a] === 'squeezer') continue; const v = K[f.k].hot * 40 + c * 0.2 - (this.g.day - day) * 1.6 + (hate < -20 && (f.good ?? K[f.k].good) < 0 ? 18 * loose : 0) + (mine ? 16 * (1 - facet(a, 'modest')) : 0) + this.r.range(0, 16); if (v > bv) { bv = v; best = [f, c]; } } return best;
  }
  /** it does not come out quite the way it went in */
  private warp(a: Actor, f: Fact): Fact {
    const r = this.r, m = a.mind!, slip = (1 - talent(a, 'recall')) * 0.13 + (1 - facet(a, 'honest')) * 0.07; if (f.a === a.id || f.b === a.id || !r.chance(slip) || this.facts.size > 380) return f; const mk = (o: Partial<Fact>) => { const q: Fact = { ...f, id: this.next++, of: f.of ?? f.id, kn: 0, ...o }; this.facts.set(q.id, q); return q; };
    if (r.chance(0.45)) { const who = this.life.A(f.a), like = this.life.near(a).filter((q) => q.id !== f.a && q.id !== f.b && q !== a && (q.mind!.job === who?.mind?.job || q.mind!.house === who?.mind?.house || this.life.bond(a, q.id) < -30)); if (like.length) { const q = r.pick(like); void m; return mk({ a: q.id, an: q.name }); } }
    const worse: Partial<Record<FactKind, FactKind>> = { brawl: 'cruelty', theft: 'fraud', drunk: 'brawl', cruelty: 'murder', gift: 'kindness', fraud: 'theft', kindness: 'affair' }; const k = worse[f.k]; if (k && r.chance(0.4) && (k !== 'murder' || f.b && !this.life.A(f.b)) && (k !== 'affair' || f.b)) return mk({ k, text: undefined, n: Math.min(1, f.n + 0.2) }); return mk({ n: Math.min(1, f.n + 0.25) });
  }
  pass(a: Actor, b: Actor): Fact | null { const p = this.pick(a, b); if (!p) return null; const f = this.warp(a, p[0]); this.learn(b, f, p[1] * 0.92, a.id); if (this.knows(b, f.id) && this.soc.power.duty(b)) this.soc.power.report(b, f, a); return f; }
  /** a story with nothing in it but intent */
  invent(a: Actor, foe: Actor): Fact { const r = this.r, m = a.mind!, q = foe.mind!, k: FactKind = r.weighted([['theft', 1.4], ['fraud', q.job === 'merchant' || q.shop ? 2 : 0.4], ['affair', q.spouse ? 1.4 : 0.2], ['coward', q.job === 'guard' ? 1.6 : 0.4], ['plot', q.ambition > 0.6 ? 1 : 0.2], ['cruelty', 0.6]] as const), oth = k === 'theft' || k === 'fraud' || k === 'cruelty' ? r.pick(this.life.near(a).filter((b) => b !== foe).concat(a)) : k === 'affair' ? r.pick(this.life.near(a).filter((b) => b !== foe && b.id !== q.spouse && !q.kin.includes(b.id)).concat(a)) : null; const f = this.make(k, foe, oth === a ? null : oth, { size: 0.5, by: a.id }); (m.know ??= []).push([f.id, 40, 0, this.g.day]); f.kn = 1; return f; }
  /** the heaviest thing they are carrying that nobody is supposed to know */
  burden(a: Actor): Fact | null { let b: Fact | null = null, v = 0.05; for (const [id] of a.mind?.know ?? []) { const f = this.get(id); if (f?.sec && f.a === a.id && !f.by && !f.of) { const j = -this.judge(a, f) + (K[f.k].crime ?? 0) * 0.3; if (j > v) { v = j; b = f; } } } return b; }
  /** told to one person, in a low voice */
  confide(a: Actor, b: Actor): Fact | null { const H = this.soc.heart, f = this.burden(a), top = H.top(a); this.life.bind(a, b, 8); a.mind!.love = Math.min(1, a.mind!.love + 0.06); if (f && this.r.chance(0.35 + facet(a, 'honest') * 0.3) && f.b !== b.id) { this.learn(b, f, 100, a.id); H.drop(a, 'guilt', undefined, 0.3); H.remember(a, `I told ${b.name}. ${facet(b, 'gentle') > 0.5 ? 'They listened steadily and said nothing harsh.' : 'They stayed quiet a long while before answering.'}`, { e: 'relief', v: 48, w: b.id }); return f; } if (top) { H.drop(a, top.k, top.w, 0.25 + facet(b, 'gentle') * 0.2); if (facet(b, 'tender') > 0.6) H.feel(b, top.k, top.v * 0.25, top.w, `${one(a)} told me about it.`); } if (this.has(a.mind!, b.id) === undefined && this.life.bond(a, b.id) > 72) (a.mind!.ties ??= {})[b.id] = 'friend'; return null; }
  confess(a: Actor, f: Fact) { const m = a.mind!, soc = this.soc, H = soc.heart; f.sec = undefined; soc.record('life', this.r.pick([`${a.name} stood in the square of ${soc.nm(this.life.here(a) || m.home)} and admitted they ${this.plural(this.tell(f))}.`, `${a.name} told the folk of ${soc.nm(this.life.here(a) || m.home)} the plain truth, that they ${this.plural(this.tell(f))}.`, `In ${soc.nm(this.life.here(a) || m.home)}, ${a.name} owned up before witnesses that they ${this.plural(this.tell(f))}.`]), { loc: m.home, big: (K[f.k].crime ?? 0) > 0.6 }); for (const b of this.life.near(a).slice(0, 14)) { this.learn(b, f, 100, 0); } this.happen('confess', a, null, { size: 0.7 }); H.drop(a, 'guilt', undefined, 0.7); H.feel(a, 'relief', 0.8); H.remember(a, 'I owned up to it in the open, and the weight eased.', { e: 'relief', v: 78 }); m.stress = Math.max(0, (m.stress ?? 40) - 40); if (K[f.k].crime) soc.power.charge(a, f, a); soc.power.amends(f); }

  // ------------------------------------------------------------------ two people in a doorway
  /** One of them does something and the other one takes it some way. Returns what was said, for anybody close enough to hear */
  exchange(a: Actor, b: Actor): { say: string; reply: string; act: Act; f?: Fact } {
    let said: Fact | null = null;
    const m = a.mind!, q = b.mind!, r = this.r, L = this.life, H = this.soc.heart, B = L.bond(a, b.id), back = L.bond(b, a.id), f = (k: Parameters<typeof facet>[1]) => facet(a, k), F = (k: Parameters<typeof facet>[1]) => facet(b, k), top = H.top(a), low = H.top(b), W: [Act, number][] = [['small', 0.9]]; const n = one(b), me = one(a), out = (say: string, reply: string, act: Act) => ({ say, reply, act, f: said ?? undefined });
    W.push(['gossip', (0.5 + f('social') * 0.9 + (1 - f('modest')) * 0.2) * (this.pick(a, b) ? 1.2 : 0)], ['joke', f('lively') * 0.7 * (B > -20 ? 1 : 0.2)], ['ask', f('curious') * 0.55], ['brag', (1 - f('modest')) * 0.6 * (0.3 + H.has(a, 'pride') * 2)], ['debate', f('bold') * 0.4 + value(a, 'truth') * 0.2]);
    if (B > 38 && ((m.stress ?? 0) > 38 || top && top.v > 0.45 && PRIVATE.has(top.k))) W.push(['confide', 0.8 + f('social') * 0.8 - (psyche(a).tie === 'v' ? 0.9 : 0)]); if (low && low.v > 0.4 && PRIVATE.has(low.k) && B > 5) W.push(['comfort', f('gentle') * 1.6]); if (B < -24 || H.has(a, 'anger', b.id) > 0.25) W.push(['insult', m.temper * 1.6 + H.has(a, 'anger', b.id) * 1.4]); if (H.has(a, 'guilt', b.id) > 0.2) W.push(['sorry', 0.5 + f('honest') * 1.6]); if ((q.pre ?? 0) > (m.pre ?? 0) + 14 || this.soc.settlements.get(q.home)?.ruler === b.id) W.push(['flatter', (1 - f('honest')) * 1.1 + m.ambition * 0.4], ['praise', H.has(a, 'awe', b.id) * 1.6]); if ((m.dom ?? 0) > 45 && f('gentle') < 0.4) W.push(['menace', (0.5 - f('gentle')) * 2.4 + (B < 0 ? 0.4 : 0)]);
    const free = !m.spouse && !q.spouse && !L.family(a, b), cheat = !L.family(a, b) && m.spouse !== b.id && (m.spouse || q.spouse) && value(a, 'pleasure') - value(a, 'duty') - f('honest') * 0.35 > 0.12 && m.love < 0.6; if (m.age > 17 && q.age > 17 && Math.abs(m.age - q.age) < 16 && !q.thrall && (free && B > 18 || cheat && B > 24)) W.push(['flirt', (0.4 + (1 - m.love)) * f('bold') * (cheat ? 0.9 : 1.2)]); if (talent(a, 'wit') > 0.55 && m.age > q.age && B > 0) W.push(['advise', 0.5]); const foe = this.target(a); if (foe && foe !== b && f('honest') < 0.42 && L.bond(b, foe.id) < 50) W.push(['lie', (0.5 - f('honest')) * 1.8 + H.has(a, 'envy', foe.id) + H.has(a, 'anger', foe.id) * 0.6]); if (m.spouse === b.id && m.joy < -5) W.push(['nag', 0.9]); if (m.plan) W.push(['plan', 0.4]); if (m.piety > 0.55 || f('odd') > 0.78) W.push(['omen', 0.35]);
    const act = r.weighted(W.map(([k, w]) => [k, Math.max(0.01, w) ** 1.7] as const)), like = (L.like(a, b) - 0.5) * 11, bind = (x: number, y: number) => { L.bind(a, b, x, false); L.bind(b, a, y, false); }; m.love = Math.min(1, m.love + 0.012); q.love = Math.min(1, q.love + 0.006);
    switch (act) {
      case 'gossip': {
        const t = this.pass(a, b); if (!t) break; said = t; bind(1.5, 2 + like * 0.3);
        const doubt = !this.knows(b, t.id), who = shortName(t.an), src = this.knows(a, t.id)?.[2], from = src ? this.g.byId(src) : null;
        return out(
          r.pick([`Did you hear? ${who} ${this.tell(t)}.`, `Keep this quiet, ${n}: ${who} ${this.tell(t)}.`, `${who} ${this.tell(t)}. ${from ? `${one(from)} told me` : 'I saw it myself'}.`]),
          doubt
            ? byTone(b, { warm: `I have known ${who} for years, and that sounds wrong.`, blunt: 'I do not buy that tale.', sly: 'Who told you that, and what did they want for it?', wary: 'Careful repeating rumours like that.' }, b.id)
            : t.a === m.spouse
              ? 'Why bring my household into your mouth?'
              : this.judge(b, t) < -0.3
                ? byTone(b, { warm: 'That is sad news if true.', blunt: 'Somebody ought to call them out.', sly: 'I wondered how long they could hide it.', wary: 'Good reason to keep my door barred.' }, b.id)
                : this.judge(b, t) > 0.3
                  ? r.pick(['Good for them.', 'Glad to hear it.', `Well done by ${who}.`])
                  : r.pick(['Word travels fast here.', 'Go on, what else did you hear?']),
          act,
        );
      }
      case 'joke': {
        const ok = F('patient') * 0.4 + F('lively') * 0.6 + r.range(-0.3, 0.3) > 0.36;
        bind(ok ? 3.5 : -1, ok ? 4 : -3 - q.temper * 3);
        if (ok) H.feel(b, 'joy', 0.2);
        return out(
          r.pick([`At least you can close a yard gate faster than ${n} closes their mouth.`, 'The miller swears his donkey knows the toll better than the clerk.', `If the roof leaks any worse, ${n}, we will start charging ferry tolls in the hall.`, 'Even the tavern hound begs off the spiced sausage today.']),
          ok ? r.pick(['Save me a laugh for after work.', 'That is awful. Tell me another.', `You fool, ${me}.`]) : r.pick(['Keep your day work.', 'Save your jokes for the tavern.', 'Not in the mood for jesting.']),
          act,
        );
      }
      case 'debate': {
        const D = VALUES.map((k) => [k, value(a, k) - value(b, k)] as const).filter(([k, d]) => Math.abs(d) > 0.24 && (value(a, k) > 0.68 || value(a, k) < 0.3)).sort((x, y) => Math.abs(y[1]) - Math.abs(x[1]));
        if (!D.length) break;
        const [k, d] = D[Math.min(D.length - 1, r.int(0, 1))], win = talent(a, 'voice') * 0.5 + talent(a, 'wit') * 0.4 + (m.pre ?? 0) / 260 + r.range(0, 0.4) - (talent(b, 'wit') * 0.5 + 0.35), open = F('curious') * 0.5 + (1 - F('bold')) * 0.2 + back / 300;
        if (win > 0 && open > 0.25) {
          nudgeValue(b, k, Math.sign(d) * 0.04); bind(2, 3);
          H.remember(b, r.pick([`${a.name} put a point cleanly today, and I have not shaken it off.`, `${a.name} pressed me for a reason, and I found I had none.`, `I thought my mind was settled until ${a.name} turned the argument round.`]), { v: 24, w: a.id });
        } else bind(-2 - q.temper * 2, -3 - q.temper * 3);
        return out(CREEDS[k][d > 0 ? 0 : 1], win > 0 && open > 0.25 ? r.pick(['I had not looked at it from that side.', 'Fair enough. You make a sharp case.', 'Let me think on that awhile.']) : CREEDS[k][d > 0 ? 1 : 0], act);
      }
      case 'confide': {
        const t = (said = this.confide(a, b)); m.stress = Math.max(0, (m.stress ?? 0) - 9); const w = top?.why;
        return out(
          t ? `${n}, stay a minute where nobody hears us. I ${this.first(t)}.` : top?.k === 'love' && top.w ? `My head has been full of ${one(this.g.byId(top.w) ?? b)} since spring.` : w ? `Between us two: ${w}` : r.pick(['I am worn out in a way sleep will not mend.', 'Stay beside me a moment. I needed a steady ear.']),
          F('gentle') > 0.5 ? r.pick(['Step out of the wind and sit down with me.', 'I am glad you came and told me.', 'I will hear you out without spreading a word.']) : byTone(b, { warm: 'You can trust me with that.', blunt: 'Say your piece, then.', sly: 'Your secret is safe enough with me.', wary: 'Keep your voice low if someone passes.' }, b.id),
          act,
        );
      }
      case 'comfort': {
        H.drop(b, low!.k, low!.w, 0.12 + talent(a, 'charm') * 0.2); bind(3, 7); q.stress = Math.max(0, (q.stress ?? 0) - 6);
        return out(
          voiced(a, {
            noble: `Steady yourself, ${n}. A dark hour passes when you keep your head.`,
            clergy: `Rest a moment, ${n}. You do not carry this grief alone.`,
            common: r.pick([`Come inside out of the cold, ${n}.`, `Let me carry that load for you, ${n}.`, `Take a breath, ${n}. You do not have to face it alone.`]),
          }, a.id),
          byTone(b, { warm: 'Thank you. I needed that.', blunt: 'Obliged to you.', sly: 'Kind of you to notice.', wary: 'Thanks, though let us keep moving.' }, b.id),
          act,
        );
      }
      case 'insult': {
        bind(-4, -9 - q.temper * 5); H.feel(b, F('nerve') > 0.4 ? 'anger' : 'shame', 0.35, a.id, `${me} insulted me in the street.`); H.drop(a, 'anger', b.id, 0.15);
        return out(
          voiced(a, {
            noble: `You forget yourself, ${n}. Mind your betters.`,
            martial: `Out of my path, ${n}, before I move you myself.`,
            common: r.pick([`Stand aside, ${n}. You are blocking good daylight.`, `Everything you touch turns sour, ${n}.`, `Keep your mouth shut, ${n}, before someone shuts it for you.`]),
          }, a.id),
          q.temper > 0.6
            ? r.pick(['Say that again to my face.', 'Step outside the lane and back those words up.'])
            : byTone(b, { warm: 'There is no call for that.', blunt: 'Watch your tongue.', sly: 'Remember you said that when you need a favour.', wary: 'Keep walking. I want no trouble with you.' }, b.id),
          act,
        );
      }
      case 'sorry': {
        const ok = facet(b, 'forgive') + back / 200 + f('honest') * 0.3 > r.range(0.2, 0.9);
        H.drop(a, 'guilt', b.id, ok ? 0.75 : 0.25);
        if (ok) { bind(10, 22); H.drop(b, 'anger', a.id, 0.8); H.remember(b, `${a.name} came to me and apologized plainly, with no excuses.`, { e: 'relief', v: 50, w: a.id }); } else bind(-2, 2);
        return out(
          r.pick([`I was in the wrong, ${n}, and I owe you an apology.`, `What I did was on me, ${n}. I am sorry for it.`]),
          ok ? r.pick(['Fair enough. Come inside out of the draft.', 'Accepted. Let us put it behind us.']) : r.pick(['Words are cheap after the damage is done.', 'I heard you. Give me some time first.']),
          act,
        );
      }
      case 'flatter': {
        const fool = (1 - F('modest')) * 0.7 + (0.6 - talent(b, 'wit')) * 0.6 > 0.34;
        bind(0, fool ? 7 : -5);
        return out(
          voiced(a, {
            noble: `Your judgement carries real weight in this hall, ${n}.`,
            merchant: `Nobody drives a cleaner bargain than you, ${n}.`,
            common: `Folks were just saying nobody handles their craft quite like you, ${n}.`,
          }, a.id),
          fool ? r.pick(['Kind of you to notice.', 'One works hard to earn that name.']) : r.pick(['Spare the sugar. What are you asking for?', 'Flattery buys nothing at my counter.']),
          act,
        );
      }
      case 'praise':
        bind(2, 6); H.feel(b, 'pride', 0.25, undefined, `${me} praised my work.`);
        return out(r.pick([`How did you pull that off, ${n}?`, `My young ones talk about your work, ${n}.`]), F('modest') > 0.6 ? r.pick(['Others did the hardest half of it.', 'I was lucky things held together.']) : r.pick(['Practice and steady nerve.', 'Glad someone paid attention.']), act);
      case 'menace': {
        const cow = F('nerve') < 0.5; bind(1, cow ? -6 : -14); H.feel(b, cow ? 'dread' : 'anger', 0.45, a.id, `${me} threatened me in the square.`); m.dom = Math.min(100, (m.dom ?? 20) + (cow ? 0.8 : -0.4));
        return out(
          voiced(a, {
            martial: `Keep your nose out of our business, ${n}, if you want to stay whole.`,
            outcast: `Nice goods on that stall, ${n}. Shame if something broke.`,
            common: r.pick([`Remember who stands where when you lock up tonight, ${n}.`, `Watch your step along this alley, ${n}.`]),
          }, a.id),
          cow ? r.pick(['I was just leaving. I want no trouble.', 'Understood. Say no more.']) : r.pick(['Try lifting a finger and see what happens.', 'Move along before I call the watch.']),
          act,
        );
      }
      case 'flirt': {
        const want = L.like(b, a) * 0.6 + talent(a, 'charm') * 0.5 + (1 - q.love) * 0.5 + back / 160 - (q.spouse ? value(b, 'duty') * 0.9 + F('honest') * 0.3 : 0) + r.range(-0.2, 0.2) > 0.86;
        if (want) {
          bind(7, 8); H.feel(a, 'love', 0.35, b.id); H.feel(b, 'love', 0.3, a.id);
          if (cheat && B > 40) { (m.ties ??= {})[b.id] = 'lover'; (q.ties ??= {})[a.id] = 'lover'; if (![...this.facts.values()].some((t) => t.k === 'affair' && !t.by && (t.a === a.id && t.b === b.id || t.a === b.id && t.b === a.id))) this.happen('affair', a, b, { size: 0.6, hidden: true }); m.love = q.love = Math.min(1, q.love + 0.3); }
        } else { bind(-2, -3); if (H.has(a, 'love', b.id) > 0.3) H.feel(a, 'shame', 0.3, b.id); }
        return out(
          r.pick([`I walked past twice hoping to catch you outside, ${n}.`, `That cloak suits you well, ${n}.`, `Walk by the river with me at dusk, ${n}?`]),
          want ? r.pick(['Wait by the bridge after sunset.', 'You make me blush in front of the square.']) : r.pick(['Save it for someone who is listening.', 'Keep walking before my kin hear you.']),
          act,
        );
      }
      case 'advise': {
        bind(2, F('modest') > 0.4 ? 4 : -2); if (q.stress) q.stress = Math.max(0, q.stress - 3); this.soc.craft.hint(a, b);
        return out(r.pick(['Finish the hard work while your hands are fresh.', `Eat before you settle a dispute, ${n}.`, 'Watch a fighter’s feet, not their sword hand.', 'If three folk promise the crossing is safe, ask the ferryman anyway.']), F('modest') > 0.4 ? r.pick(['Good advice. I will keep it in mind.', 'Wish I had heard that a month ago.']) : r.pick(['I had already thought of that.', 'Thanks, though I can manage my own work.']), act);
      }
      case 'lie': {
        const t = (said = this.invent(a, foe!)); const got = this.learn(b, t, 72, a.id) && !!this.knows(b, t.id); H.feel(a, 'guilt', f('honest') * 0.4, foe!.id, `I spread something false about ${one(foe!)}.`); m.stress = Math.min(100, (m.stress ?? 0) + f('honest') * 14); if (!got) L.bind(b, a, -9, false);
        return out(`I hate to carry dark talk, but ${one(foe!)} ${this.tell(t)}.`, got ? r.pick([`${one(foe!)}? I never expected that from them.`, 'Are you certain? That changes everything.']) : r.pick(['A tidy story. Where did you invent it?', `Save your breath. ${one(foe!)} and I know each other better than that.`]), act);
      }
      case 'ask': {
        const t = (said = this.pass(b, a)); bind(1.5, 1.5 + F('social') * 2);
        return out(r.pick(['What is happening up at the north gate today?', `You see everybody passing that stall, ${n}. What is the word?`, 'Why are the tavern shutters still closed?']), t ? `${shortName(t.an)} ${this.tell(t)}. That is all I know.` : r.pick(['Nothing solid enough to repeat.', 'Quiet morning so far.']), act);
      }
      case 'brag': {
        const w = H.has(a, 'pride') > 0.3 ? m.emo!.find((e) => e.k === 'pride')?.why : null, ok = F('patient') + back / 200 > 0.6; bind(1, ok ? 1 : -4); if (F('modest') < 0.35 && q.job === m.job) H.feel(b, 'envy', 0.25, a.id); m.pre = Math.min(100, (m.pre ?? 20) + 0.3);
        return out(w ? `Did you hear? ${w}` : r.pick(['They called for me by full name.', 'I finished the whole job singlehanded.', 'This quarter would stall without my work.']), ok ? r.pick(['Good work, then.', 'You earned the boast.']) : r.pick(['You told me twice already.', 'Save the boasts for someone who has not heard them.']), act);
      }
      case 'nag': bind(-1, -2); q.stress = Math.min(100, (q.stress ?? 0) + 3); return out(r.pick(['You promised you would patch that roof before the rain.', 'We still need firewood stacked before dusk.', 'You stayed out past curfew again last night.']), r.pick(['I will see to it before dark.', 'After the market closes.', 'I heard you.']), act);
      case 'plan': bind(1.5, 2); return out(m.plan!.why, B > 40 ? r.pick(['Tell me what supplies you need.', 'I will walk a mile with you to see you off.']) : r.pick(['Mind the road if you go through with that.', 'Better you than me.']), act);
      case 'omen': bind(1, F('odd') > 0.5 || q.piety > 0.5 ? 4 : -2); return out(r.pick(['Two crows perched on the shrine roof at dawn.', 'The hearth coals burned blue before midnight.', 'A cold wind blew down from the ridge before sunrise.', 'My old scar aches before bad weather or raids.']), F('odd') > 0.5 || q.piety > 0.5 ? r.pick(['Touch iron and keep watch.', 'I saw strange birds over the fields too.']) : r.pick(['Just birds and drafts.', 'Get some rest tonight.']), act);
    }
    const d = like + r.range(-2.4, 2.8) - (m.joy < -40 ? 1.5 : 0), nice = B > 60 && d > 0 ? d * 0.25 : B < -30 && d < 0 ? d * 0.5 : d; bind(nice, nice);
    return out(
      d > 0
        ? voiced(a, { noble: `Good day, ${n}.`, clergy: `Peace to you, ${n}.`, merchant: `Fair trade today, ${n}.`, martial: `Quiet watch, ${n}.`, common: r.pick([`Morning, ${n}.`, `Looks like rain coming over the ridge, ${n}.`, `How is the work going today, ${n}?`]) }, a.id)
        : r.pick([`Step aside, ${n}.`, `You are standing in my light, ${n}.`]),
      d > 0
        ? byTone(b, { warm: 'And a good day to you.', blunt: 'Keep moving.', sly: 'Always busy when coin is moving.', wary: 'Quiet enough so far.' }, b.id)
        : r.pick(['Keep your eyes to yourself.', 'Move on, then.']),
      'small',
    );
  }
  /** whoever they would most like to see fall down some stairs */
  target(a: Actor): Actor | null { const m = a.mind!, e = m.emo?.find((q) => (q.k === 'envy' || q.k === 'anger') && q.w && q.v > 0.3); if (e) { const t = this.life.A(e.w!); if (t?.mind && !m.kin.includes(t.id) && t !== a && this.life.here(t) === this.life.here(a)) return t; } const t = Object.entries(m.ties ?? {}).find(([, k]) => k === 'rival' || k === 'betrayer'); const b = t ? this.life.A(+t[0]) : null; return b?.mind && this.life.here(b) === this.life.here(a) ? b : null; }

  // ------------------------------------------------------------------ once a day
  /** heavy: who is carrying something nobody is supposed to know */
  heavy = new Set<number>();
  dawn(): (() => void)[] {
    const day = this.g.day, r = this.r, word = new Map<string, number>(), kn = new Map<number, number>();
    return [...this.soc.slices((a, m) => { if (!m.know?.length) return; const keep = 0.985 + talent(a, 'recall') * 0.013; m.know = m.know.filter((q) => { const f = this.get(q[0]); if (!f) return false; if (f.a !== a.id && f.b !== a.id) q[1] = Math.round(q[1] * keep * 10) / 10; if (q[1] < 22 || f.a !== a.id && day - q[3] > 30 && r.chance(0.04)) return false; kn.set(f.id, (kn.get(f.id) ?? 0) + 1); if (f.a !== a.id) { const k = m.home + ':' + f.a; word.set(k, (word.get(k) ?? 0) + this.judge(a, f) * q[1] / 100); } return true; }); if (this.burden(a)) this.heavy.add(a.id); else this.heavy.delete(a.id); }), () => { this.word = word; const open = new Set(this.soc.power.cases.map((c) => c.f)); for (const f of this.facts.values()) { const n = kn.get(f.id) ?? 0; if (n || f.day < day) f.kn = n; if (!open.has(f.id) && (!f.kn || !f.sec && day - f.day > 26 + K[f.k].hot * f.n * 120)) this.facts.delete(f.id); } }];
  }
  /** what people here say about somebody, added up: -1 (spat at) to 1 (sung about) */
  regard(loc: string, id: number): number { const n = this.soc.settlements.get(loc)?.people.length ?? 20; return clamp((this.word.get(loc + ':' + id) ?? 0) / Math.max(5, n * 0.3), -1, 1); }
  /** the people somebody would name if you asked who knows about it */
  who(loc: string, id: number): Actor[] { return (this.soc.settlements.get(loc)?.people ?? []).map((i) => this.life.A(i)).filter((a): a is Actor => !!a?.mind?.know?.some((q) => q[0] === id)); }
  save() { return { next: this.next, f: [...this.facts.values()] }; }
  load(d: { next?: number; f?: Fact[] } | undefined) { this.facts.clear(); this.next = d?.next ?? 1; for (const f of d?.f ?? []) this.facts.set(f.id, f); }
}
const PRIVATE = new Set(['grief', 'guilt', 'shame', 'love', 'dread', 'anger', 'envy']);
