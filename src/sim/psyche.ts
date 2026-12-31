// The inside of a person. Three layers, because one is never enough to explain anybody:
//   facets   how they tend to act            (after the six factors of HEXACO: honesty, emotion, extraversion, agreeableness, conscience, openness)
//   values   what they think is worth it     (after Schwartz: values that pull against each other, so that being two people hurts)
//   talents  what they could do, if anything ever asked it of them
// The seven old dials (ambition, brave, greed, kind, piety, temper, wander) are what all of this looks like from across the street.
import { clamp, type Rng } from '../core/math';
import type { Actor, Mind } from './actor';

export const FACETS = ['honest', 'fair', 'modest', 'nerve', 'calm', 'tender', 'bold', 'social', 'lively', 'forgive', 'gentle', 'patient', 'diligent', 'neat', 'careful', 'curious', 'dreamy', 'odd'] as const;
export const VALUES = ['power', 'glory', 'pleasure', 'novelty', 'freedom', 'justice', 'care', 'tradition', 'duty', 'safety', 'craft', 'truth'] as const;
export const TALENTS = ['might', 'grace', 'hardy', 'wit', 'cunning', 'voice', 'charm', 'hands', 'gift', 'recall'] as const;
export type Facet = (typeof FACETS)[number]; export type Value = (typeof VALUES)[number]; export type Talent = (typeof TALENTS)[number];
/** all numbers 0..100, whole, in the order of the lists above. star: the one talent people will still talk about afterwards */
export interface Psyche { f: number[]; v: number[]; t: number[]; /** how they learned to need people: secure, anxious, avoidant */ tie: 's' | 'a' | 'v'; star?: Talent; /** which quirks (voice.ts) */ q?: number[] }

const F = Object.fromEntries(FACETS.map((k, i) => [k, i])) as Record<Facet, number>, V = Object.fromEntries(VALUES.map((k, i) => [k, i])) as Record<Value, number>, T = Object.fromEntries(TALENTS.map((k, i) => [k, i])) as Record<Talent, number>;
const pc = (v: number) => Math.round(clamp(v, 0.01, 0.99) * 100);

/** what a people, or a banner, is raised to think. Small pushes: individuals differ from each other far more than towns do */
export const CREED: Record<string, Partial<Record<Value, number>>> = {
  crown: { tradition: 0.12, duty: 0.1, power: 0.05 }, salt: { pleasure: 0.08, novelty: 0.08, power: 0.08, tradition: -0.1 }, korr: { craft: 0.18, duty: 0.1, tradition: 0.08, novelty: -0.08 }, chain: { power: 0.2, care: -0.15, justice: -0.12 }, leaves: { care: 0.08, truth: 0.1, tradition: 0.1, power: -0.1 }, horn: { freedom: 0.2, glory: 0.12, safety: -0.1 }, fen: { safety: 0.14, truth: 0.08, glory: -0.1 }, gull: { freedom: 0.18, pleasure: 0.12, duty: -0.15 }, crows: { freedom: 0.12, safety: 0.05, duty: -0.2, justice: -0.1 }, cinder: { truth: 0.12, duty: 0.12, pleasure: -0.16 }, free: { freedom: 0.08 },
};

export function makePsyche(r: Rng, o: { faction?: string; race?: string; job?: string; parents?: Psyche[] } = {}): Psyche {
  const mid = (k: 'f' | 'v' | 't', i: number) => { const p = o.parents?.filter(Boolean) ?? []; if (!p.length) return 0.5; const m = p.reduce((s, q) => s + q[k][i], 0) / p.length / 100; /* children lean toward their parents and back toward everybody else */ return 0.5 + (m - 0.5) * (k === 't' ? 0.6 : 0.45); };
  const f = FACETS.map((_, i) => mid('f', i) + r.gauss() * 0.3), creed = CREED[o.faction ?? ''] ?? {}, v = VALUES.map((k, i) => mid('v', i) + r.gauss() * 0.32 + (creed[k] ?? 0));
  // facets travel in packs
  const lean = (ks: Facet[], w: number) => { const g = r.gauss() * w; for (const k of ks) f[F[k]] += g; }; lean(['honest', 'fair', 'modest'], 0.16); lean(['bold', 'social', 'lively'], 0.16); lean(['forgive', 'gentle', 'patient'], 0.16); lean(['diligent', 'neat', 'careful'], 0.16); lean(['curious', 'dreamy', 'odd'], 0.16); lean(['nerve', 'calm'], 0.16);
  // and values pull against each other across the circle
  const against = (a: Value, b: Value, w = 0.35) => { const x = v[V[a]] - 0.5, y = v[V[b]] - 0.5; v[V[a]] -= y * w; v[V[b]] -= x * w; }; against('power', 'care'); against('glory', 'safety', 0.25); against('novelty', 'tradition'); against('freedom', 'duty'); against('pleasure', 'duty', 0.2); against('power', 'justice', 0.2);
  v[V.care] += (f[F.gentle] - 0.5) * 0.35 + (f[F.tender] - 0.5) * 0.2; v[V.justice] += (f[F.fair] - 0.5) * 0.35; v[V.truth] += (f[F.honest] - 0.5) * 0.2 + (f[F.curious] - 0.5) * 0.25; v[V.novelty] += (f[F.curious] - 0.5) * 0.3; v[V.duty] += (f[F.diligent] - 0.5) * 0.25; v[V.power] -= (f[F.modest] - 0.5) * 0.35; v[V.safety] -= (f[F.nerve] - 0.5) * 0.3;
  const g = r.gauss() * 0.11, t = TALENTS.map((k, i) => mid('t', i) + r.gauss() * 0.25 + (k === 'wit' || k === 'recall' || k === 'cunning' ? g : 0)); t[T.gift] -= 0.22; if (o.race === 'gorrak') { t[T.might] += 0.14; } if (o.race === 'durn') { t[T.hardy] += 0.12; t[T.hands] += 0.06; } if (o.race === 'sylfen') { t[T.grace] += 0.1; t[T.gift] += 0.12; } if (o.race === 'fenling') { t[T.cunning] += 0.1; t[T.grace] += 0.05; } if (o.race === 'ashen') t[T.gift] += 0.14;
  if (o.job === 'guard' || o.job === 'warrior') { t[T.might] += 0.1; f[F.nerve] += 0.12; } if (o.job === 'scribe' || o.job === 'alchemist') t[T.wit] += 0.08; if (o.job === 'smith' || o.job === 'artisan') t[T.hands] += 0.1; if (o.job === 'priest') v[V.tradition] += 0.12;
  const p: Psyche = { f: f.map(pc), v: v.map(pc), t: t.map(pc), tie: r.weighted([['s', 5], ['a', 2 + (0.5 - f[F.calm]) * 4], ['v', 2 + (0.5 - f[F.social]) * 4]] as const) };
  // about one in twenty-five is truly outstanding at something, whether or not anybody ever finds out
  if (r.chance(0.042)) { const k = r.weighted(TALENTS.map((q, i) => [q, 0.2 + p.t[i] / 60] as const)); p.star = k; p.t[T[k]] = r.int(93, 99); if (r.chance(0.2)) { const q = r.pick(TALENTS.filter((x) => x !== k)); p.t[T[q]] = Math.max(p.t[T[q]], r.int(86, 96)); } } return p;
}
/** somebody from before anybody had an inside: work backwards from how they have been behaving */
function guess(a: Actor, m: Mind): Psyche { let s = (a.id * 2654435761) >>> 0; const n = () => { s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0; return s / 4294967296; }, w = (x: number, k = 0.16) => pc(x + (n() + n() - 1) * k * 2); return { f: [w(0.75 - m.greed * 0.5), w(0.7 - m.greed * 0.4), w(0.8 - m.ambition * 0.6), w(m.brave), w(0.5 + (m.brave - 0.5) * 0.4), w(m.kind), w(m.brave * 0.5 + m.temper * 0.3 + 0.1), w(0.5), w(0.5), w(0.9 - m.temper * 0.7), w(m.kind), w(0.95 - m.temper * 0.8), w(0.3 + m.ambition * 0.4), w(0.5), w(0.8 - m.wander * 0.5), w(m.wander), w(0.5), w(0.5)], v: [w(m.ambition * 0.8), w(m.ambition * 0.5 + m.brave * 0.3), w(0.5), w(m.wander), w(0.3 + m.wander * 0.4), w(0.5), w(m.kind), w(m.piety), w(0.5), w(0.9 - m.brave * 0.7), w(0.5), w(0.5)], t: TALENTS.map((k) => (k === 'gift' ? w(0.28) : w(0.5))), tie: n() < 0.56 ? 's' : n() < 0.5 ? 'a' : 'v' }; }
export function psyche(a: Actor): Psyche { const m = a.mind!; return (m.psy ??= guess(a, m)); }
/** 0..1 */
export const facet = (a: Actor, k: Facet) => (a.mind ? psyche(a).f[F[k]] / 100 : 0.5);
export const value = (a: Actor, k: Value) => (a.mind ? psyche(a).v[V[k]] / 100 : 0.5);
export const talent = (a: Actor, k: Talent) => (a.mind ? psyche(a).t[T[k]] / 100 : 0.5);
/** how far this person believes in the same things, -1..1 */
export function agrees(a: Actor, creed: Partial<Record<Value, number>>): number { let s = 0, n = 0; for (const [k, w] of Object.entries(creed) as [Value, number][]) { s += (value(a, k) - 0.5) * 2 * w; n += Math.abs(w); } return n ? s / n : 0; }
export const nudgeFacet = (a: Actor, k: Facet, d: number) => { const p = psyche(a); p.f[F[k]] = Math.round(clamp(p.f[F[k]] + d * 100, 1, 99)); };
export const nudgeValue = (a: Actor, k: Value, d: number) => { const p = psyche(a); p.v[V[k]] = Math.round(clamp(p.v[V[k]] + d * 100, 1, 99)); };

/** the seven dials, from the inside out */
export function surface(p: Psyche): Pick<Mind, 'ambition' | 'brave' | 'greed' | 'kind' | 'piety' | 'temper' | 'wander'> {
  const f = (k: Facet) => p.f[F[k]] / 100, v = (k: Value) => p.v[V[k]] / 100, s = (x: number, w = 1.35) => clamp(0.5 + (x - 0.5) * w, 0.01, 0.99);
  return { ambition: s(v('power') * 0.36 + v('glory') * 0.26 + f('diligent') * 0.2 + (1 - f('modest')) * 0.18, 1.9), brave: s(f('nerve') * 0.6 + f('bold') * 0.25 + (1 - v('safety')) * 0.15, 1.5), greed: s((1 - f('fair')) * 0.4 + (1 - f('modest')) * 0.3 + v('power') * 0.15 + v('pleasure') * 0.15, 1.8), kind: s(f('gentle') * 0.35 + f('tender') * 0.25 + v('care') * 0.4, 1.7), piety: s(v('tradition') * 0.6 + f('dreamy') * 0.2 + v('duty') * 0.2, 1.7), temper: s((1 - f('patient')) * 0.5 + (1 - f('forgive')) * 0.3 + (1 - f('calm')) * 0.2, 1.7), wander: s(v('novelty') * 0.4 + f('curious') * 0.3 + v('freedom') * 0.3, 1.7) };
}
