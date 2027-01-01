// Social class and personality voice registers for procedural dialogue.
// Keeps nobles, clergy, merchants, soldiers, commoners, outcasts, and children sounding like distinct people.
import type { Actor } from './actor';
import { facet, talent } from './psyche';

export type SocialClass = 'noble' | 'clergy' | 'merchant' | 'martial' | 'common' | 'outcast' | 'child';
export type Tone = 'warm' | 'blunt' | 'sly' | 'wary';

const CLERGY_JOBS = new Set(['priest', 'scribe', 'alchemist', 'healer', 'scholar', 'monk', 'mystic']);
const MERCHANT_JOBS = new Set(['merchant', 'trader', 'smith', 'artisan', 'innkeeper', 'baker', 'brewer', 'tailor', 'jeweller', 'stablemaster']);
const MARTIAL_JOBS = new Set(['guard', 'warrior', 'hunter', 'slaver', 'soldier', 'captain', 'watch', 'mercenary']);
const OUTCAST_JOBS = new Set(['beggar', 'thrall', 'bandit', 'thief', 'smuggler', 'outlaw', 'raider']);

/** Derive a speaker's social register from role, title, prestige, faction, and captivity. */
export function socialClass(a: Actor): SocialClass {
  const m = a.mind;
  if (!m) return 'common';
  if (m.job === 'child' || m.babe || m.age < 13) return 'child';
  if (m.thrall || OUTCAST_JOBS.has(m.job) || a.faction === 'crows' || a.faction === 'gull') return 'outcast';
  if (m.job === 'ruler' || !!m.title || (m.pre ?? 0) >= 68) return 'noble';
  if (CLERGY_JOBS.has(m.job) || a.faction === 'cinder') return 'clergy';
  if (MARTIAL_JOBS.has(m.job)) return 'martial';
  if (MERCHANT_JOBS.has(m.job) || !!m.shop) return 'merchant';
  return 'common';
}

/** Derive a speaker's dominant conversational temperament from psyche facets and temper. */
export function toneOf(a: Actor): Tone {
  const m = a.mind;
  if (!m) return 'blunt';
  const scores: [Tone, number][] = [
    ['blunt', m.temper * 0.65 + (1 - facet(a, 'gentle')) * 0.35],
    ['sly', talent(a, 'cunning') * 0.55 + (1 - facet(a, 'honest')) * 0.45],
    ['wary', (1 - facet(a, 'nerve')) * 0.55 + (1 - facet(a, 'bold')) * 0.45],
    ['warm', facet(a, 'gentle') * 0.5 + facet(a, 'tender') * 0.3 + facet(a, 'social') * 0.2],
  ];
  scores.sort((x, y) => y[1] - x[1]);
  return scores[0][0];
}

/** Pick a deterministic or varied line keyed by the speaker's social class. */
export function voiced(
  a: Actor,
  lines: Partial<Record<SocialClass, string | string[]>> & { common: string | string[] },
  seed = 0,
): string {
  const entry = lines[socialClass(a)] ?? lines.common;
  if (typeof entry === 'string') return entry;
  const idx = Math.abs((a.id * 31 + seed) | 0) % entry.length;
  return entry[idx];
}

/** Pick a line keyed by the speaker's dominant personality tone. */
export function byTone(a: Actor, lines: Record<Tone, string | string[]>, seed = 0): string {
  const entry = lines[toneOf(a)];
  if (typeof entry === 'string') return entry;
  const idx = Math.abs((a.id * 17 + seed) | 0) % entry.length;
  return entry[idx];
}
