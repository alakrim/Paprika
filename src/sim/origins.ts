// The morning of the first day. Everybody already has a childhood, an opinion about their neighbour, something they would
// rather you did not find out, and in a few cases a bee wall.
import type { Rng } from '../core/math';
import type { Game } from '../game/game';
import type { Actor } from './actor';
import { NOTIONS } from './craft';
import { facet, talent } from './psyche';
import type { Society } from './society';
import { newWorld, origin, quirks, secret } from './voice';
import { YEAR } from './life';

/** one person's share of it */
export function inherit(g: Game, soc: Society, a: Actor, r: Rng) {
  const m = a.mind!; quirks(a); if (!m.old?.length) { const o = origin(a, r); if (o) m.old = [{ day: Math.round(g.day - (m.age - r.int(5, 14)) * YEAR), text: o.text, e: o.e, v: r.int(66, 88), n: r.int(1, 4), core: 1 }]; }
  if (r.chance(m.fame > 20 ? 0.6 : 0.27)) { const s = secret(a, r); if (s) { const f = soc.talk.make('other', a, null, { size: 0.7, loc: m.home, text: s.text, sec: true, good: s.good }); f.day = g.day - r.int(0, 60); f.kn = 1; (m.know ??= []).push([f.id, 100, 0, f.day]); const N = soc.life.near(a).filter((b) => b.mind!.job !== 'child' && !b.mind!.thrall), b = N.length && r.chance(0.3) ? r.pick(N) : null; if (b) { (b.mind!.know ??= []).push([f.id, 90, r.chance(0.6) ? a.id : 0, f.day]); f.kn++; } } }
  m.stress = Math.round(r.range(8, 34) + (m.thrall ? 26 : 0)); if (r.chance(0.12)) m.habit = r.weighted([['drink', 1.2 - facet(a, 'careful') * 0.6], ['pray', m.piety], ['work', facet(a, 'diligent')], ['walk', 1 - facet(a, 'social')], ['make', talent(a, 'hands')], ['hoard', m.greed], ['talk', facet(a, 'social')]] as const);
}
export function awaken(g: Game, soc: Society) {
  newWorld();
  const r = soc.rng, L = soc.life, All = g.actors.filter((a) => a.mind && a !== g.player && soc.settlements.has(a.mind.home)); for (const a of All) if (a.mind!.job !== 'child') inherit(g, soc, a, r); else quirks(a); for (const a of All) if (a.mind!.job !== 'child') soc.power.weigh(a);
  for (const a of All) { const m = a.mind!; if (m.job === 'child') continue; const T = (m.ties ??= {}); for (const [i, v] of Object.entries(m.bonds)) { const b = g.byId(+i); if (!b?.mind || L.family(a, b) || m.spouse === b.id) continue; if (v > 40) T[i] ??= 'friend'; else if (v < -34) { T[i] ??= 'rival'; } } if (m.age < 28 && r.chance(0.4)) { const k = soc.craft.of(a), M = L.near(a).filter((b) => b.mind!.age > m.age + 10 && !b.mind!.thrall && soc.craft.get(b, k) > soc.craft.get(a, k) + 14); if (M.length) { const b = r.pick(M); T[b.id] = 'master'; (b.mind!.ties ??= {})[a.id] = 'pupil'; } } if (!Object.keys(T).length) delete m.ties; }
  // a married person looking out of the wrong window
  for (const a of All) { const m = a.mind!; if (!m.spouse || m.love > 0.7 || !r.chance(0.09) || facet(a, 'honest') > 0.6) continue; const b = L.near(a).find((q) => q.id !== m.spouse && Math.abs(q.mind!.age - m.age) < 12 && !q.mind!.thrall && q.mind!.age > 20 && !L.family(a, q) && L.like(a, q) > 0.5); if (!b) continue; (m.ties ??= {})[b.id] = 'lover'; (b.mind!.ties ??= {})[a.id] = 'lover'; L.bind(a, b, 40); soc.talk.happen('affair', a, b, { size: 0.7, hidden: true }); }
  const dead = soc.hist?.figures.filter((f) => f.died !== null) ?? []; for (const n of r.shuffle(NOTIONS.filter((q) => !q.after)).slice(0, 15)) { const P = All.filter((a) => a.mind!.job !== 'child' && soc.craft.of(a) === n.k); if (!P.length) continue; const s = r.pick(P).mind!.home, K = P.filter((a) => a.mind!.home === s || r.chance(0.03)).sort((x, y) => talent(y, 'wit') - talent(x, 'wit')).slice(0, r.int(2, 6)), by = dead.length ? r.pick(dead) : null; if (!K.length) continue; const old = r.int(30, 900); soc.craft.ideas.push({ id: n.id, by: by?.id ?? 0, byName: by?.name ?? 'Somebody', loc: s, day: g.day - old, knows: K.map((a) => a.id) }); if (r.chance(0.4)) soc.craft.books.push({ id: 900 + soc.craft.books.length, title: `${r.pick(['Notes on', 'Of', 'The Matter of', 'Concerning'])} ${n.name[0].toUpperCase() + n.name.slice(1)}`, by: by?.id ?? 0, byName: by?.name ?? 'Somebody', day: g.day - old, loc: s, idea: n.id, about: `how it is done: ${n.how}` }); }
  soc.power.seedOrgs(); soc.orgs.index();
}
