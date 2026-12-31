// Not ambushes: things going on by the road that would be going on anyway. A party that does not move, with a reason, and a time by which it sorts itself out.
import { clamp, hypot2 } from '../core/math';
import { shortName } from '../game/data';
import type { Option } from '../game/parts';
import type { Actor } from '../sim/actor';
import type { Party, Settlement } from '../sim/society';
import { ATLAS_BY_ID } from '../world/atlas';
import { mourned, type Folk, type Trip } from './folk';
import type { Road } from './travellers';

export interface Scene { id: string; title: string; start: () => Party | null; end: (p: Party, d: Trip, m: Actor[]) => void; talk: (p: Party, a: Actor, d: Trip) => Option[]; line: (d: Trip, a: Actor) => string; draw?: 'cart' | 'grave' }
const WELLS = ['two-milestones', 'drovers-stance', 'emberly', 'charcoal-burners'];

export function scenes(F: Folk, W: Road): Scene[] {
  const g = F.g, r = F.rng, soc = () => g.soc, L = () => g.soc.life, one = (a: Actor) => shortName(a.name), nm = (id: string) => g.soc.nm(id);
  const A = (i: number) => { const a = g.byId(i); return a && a.alive ? a : null; };
  const dry = (x: number, z: number) => g.over.inside(x, z, 20) && g.over.waterAt(x, z) <= g.over.h(x, z) && !soc().at(x, z, 30);
  /** somewhere on or beside a road, and for preference where somebody might walk past */
  const spot = (off: number): [number, number] | null => {
    const R = soc().roads; if (!R.length) return null; let best: [number, number] | null = null, bd = 1e9;
    for (let i = 0; i < 14; i++) { const rd = r.pick(R), k = r.int(1, Math.max(1, rd.pts.length - 2)), p = rd.pts[k], q = rd.pts[k + 1] ?? p, d = hypot2(q[0] - p[0], q[1] - p[1]) || 1, x = p[0] - ((q[1] - p[1]) / d) * off, z = p[1] + ((q[0] - p[0]) / d) * off; if (!dry(x, z)) continue; const dp = g.realm.id === 'over' ? hypot2(x - g.player.x, z - g.player.z) : r.range(0, 500); if (dp < 70) continue; const v = dp + r.range(0, 250); if (v < bd) { bd = v; best = [x, z]; } } return best;
  };
  const townBy = (x: number, z: number) => F.towns().sort((a, b) => hypot2(a.x - x, a.z - z) - hypot2(b.x - x, b.z - z))[0];
  const put = (k: string, at: [number, number], members: Actor[], from: Settlement, name: string, hours: number, o: Partial<Trip> = {}): Party => {
    const [x, z] = at, d: Trip = { k: 'e:' + k, mine: members.filter((a) => a.mind!.named && !from.people.includes(a.id)).map((a) => a.id), since: F.now(), stay: F.now() + hours, hops: [], news: [], deeds: [], ...o };
    const p: Party = { id: soc().nextParty++, kind: 'road', faction: 'road', members: members.map((a) => a.id), from: from.id, to: from.id, route: [[x, z], [x + 0.01, z]], i: 0, x, z, speed: 0, state: 'march', t: 0, cargo: {}, gold: 0, captives: [], name, part: 'wilds', data: d };
    members.forEach((a, i) => { a.party = p.id; a.task = null; a.route = null; if (!a.active) { a.x = x + Math.cos(i * 2.6) * 1.8; a.z = z + Math.sin(i * 2.6) * 1.8; a.y = g.over.h(a.x, a.z); } }); soc().parties.push(p); return p;
  };
  const thank = (a: Actor, n: number, mem: string) => { a.mind!.opinion = clamp(a.mind!.opinion + n, -100, 100); soc().remember(a, mem); };
  const food = () => g.hero.bag.find((i) => i.id === 'bread' || i.id === 'meat');

  return [
    { id: 'mired', title: 'a cart in the mud', draw: 'cart',
      start: () => { const at = spot(2.4); if (!at) return null; const s = townBy(at[0], at[1]); if (!s) return null; const a = F.take(s, (q) => ['merchant', 'farmer', 'porter', 'artisan'].includes(q.mind!.job)); if (!a) return null; const b = F.take(s, (q) => q !== a); return put('mired', at, b ? [a, b] : [a], s, `${one(a)}’s cart`, g.weather.rain > 0.3 ? 14 : 8, { n: r.int(6, 20) }); },
      end: (p, d, m) => { if (d.helped || !m.length) return; if (r.chance(0.6)) soc().remember(m[0], 'Spent the best part of a day in a rut. Got out by unloading, then loaded it all again.'); else { m[0].mind!.gold = Math.max(0, m[0].mind!.gold - (d.n ?? 8)); soc().remember(m[0], 'Lost a wheel and half the load on the road. The other half I carried.'); soc().record('trade', `${m[0].name} came back to ${nm(p.from)} on foot, without the cart, and will not discuss the cart.`, { loc: p.from }); } },
      talk: (p, a, d) => (d.helped ? [] : [{ text: 'Put your shoulder to it.', act: () => { d.helped = 1; d.stay = F.now() + 1; const pay = Math.min(a.mind!.gold, d.n ?? 8); a.mind!.gold -= pay; g.hero.gold += pay; thank(a, 25, 'Somebody in a red coat got mud to the eyebrows pushing my cart.'); soc().repute.did('gift', `pushed ${a.name}’s cart out of the mud`, { who: a, x: p.x, z: p.z }); return `On three. No, ON three. There! There she goes. Here, ${pay} coin, and keep the mud.`; } }]),
      line: (d) => (d.helped ? 'She rolls. I am letting her rest, out of respect.' : 'Do not say it. Do not say I took the wrong side of the road. I took the side there was.') },

    { id: 'well', title: 'two claims on one well',
      start: () => {
        const id = r.pick(WELLS), at = ATLAS_BY_ID[id]; if (!at) return null; const T = F.towns().sort((a, b) => hypot2(a.x - at.x, a.z - at.z) - hypot2(b.x - at.x, b.z - at.z)).slice(0, 4);
        for (const s of T) { const a = F.residents(s)[0]; if (!a) continue; const all = T.flatMap((q) => F.residents(q)), b = all.find((q) => q !== a && soc().feud(a.mind!.house, q.mind!.house)) ?? all.find((q) => q.mind!.home !== s.id && q.mind!.temper > 0.5); if (!b) continue; L().shake(a); L().shake(b); const w = g.over.spots.find((q) => q.loc === id && q.kind === 'npc'), x = (w?.x ?? at.x) + 3, z = (w?.z ?? at.z) + 3; return put('well', [x, z], [a, b], s, `${a.mind!.house} against ${b.mind!.house}`, 20, { who: [a.id, b.id], at: id }); } return null;
      },
      end: (_p, d) => { const a = A(d.who![0]), b = A(d.who![1]); if (!a?.mind || !b?.mind || d.met) return; const draw = r.chance(0.5); L().bind(a, b, draw ? 6 : -15); soc().record('life', draw ? `${one(a)} and ${one(b)} divided the well at ${nm(d.at!)} by days of the week, and are already disputing Fourthday.` : `${a.name} and ${b.name} fell out for good over the well at ${nm(d.at!)}.`, { loc: a.mind.home }); },
      talk: (_p, a, d) => {
        if (d.met) return []; const x = A(d.who![0]), y = A(d.who![1]); if (!x?.mind || !y?.mind) return [];
        const judge = (w: Actor, l: Actor) => () => { d.met = 1; d.stay = F.now() + 1; thank(w, 30, `A stranger said the well at ${nm(d.at!)} is ours. It is in writing, if you count memory.`); l.mind!.opinion = clamp(l.mind!.opinion - 25, -100, 100); L().bind(l, w, -8); const pay = Math.round(Math.min(w.mind!.gold * 0.5, 20)); w.mind!.gold -= pay; g.hero.gold += pay; soc().repute.did('kept', `gave the well at ${nm(d.at!)} to the house of ${w.mind!.house}`, { who: w, x: w.x, z: w.z }); return w === a ? `There! A person of sense. ${pay} coin, and drink whenever you like.` : `You have not heard a word I said. You will not be drinking at it either.`; };
        return [{ text: `The well is ${one(x)}’s.`, act: judge(x, y) }, { text: `The well is ${one(y)}’s.`, act: judge(y, x) }, { text: 'It is nobody’s. It is a well.', act: () => { d.met = 1; d.stay = F.now() + 1; L().bind(x, y, 14); return 'That is the most annoying thing anybody has said all day, and he has been talking all day. ... Fine. Turns.'; } }];
      },
      line: (d, a) => { const o = A(d.who![0] === a.id ? d.who![1] : d.who![0]); return d.met ? 'It is settled. I am merely standing near it, settledly.' : `${o ? one(o) : 'That one'} says their grandfather dug this. Their grandfather could not dig a hole in soup.`; } },

    { id: 'grave', title: 'one person digging', draw: 'grave',
      start: () => { for (const s of r.shuffle(F.towns())) { const a = F.residents(s, (q) => q.mind!.memory.some((m) => m.day >= g.day - 4 && !!mourned(m.text)))[0]; if (!a) continue; const at = spot(9) ?? null; if (!at || hypot2(at[0] - s.x, at[1] - s.z) > 420) continue; const who = mourned(a.mind!.memory.find((m) => !!mourned(m.text))!.text)!; L().shake(a); return put('grave', at, [a], s, `${one(a)}, digging`, 9, { text: who }); } return null; },
      end: (p, d, m) => { if (!m.length) return; W.grave(p.from, d.text!, m[0].name); soc().remember(m[0], `Buried what I had of ${d.text} by the road, where they liked to sit.`); m[0].mind!.joy += 10; },
      talk: (_p, a, d) => (d.helped ? [] : [{ text: 'Give me the spade a while.', act: () => { d.helped = 1; d.stay = F.now() + 1; thank(a, 35, `A stranger dug half of ${d.text}’s grave and did not ask anything.`); return `... All right. Deeper than that. ${d.text} liked to be out of the wind.`; } }, { text: 'Who was it?', act: () => `${d.text}. It was ${a.mind!.memory.find((m) => m.text.startsWith(d.text!))?.text.split(' is dead, ')[1]?.replace(/\.$/, '') ?? 'quick'}. They would not have them in the town ground, or I would not. It comes to the same hole.` }]),
      line: (d) => `It is for ${d.text}. No, I do not need anyone. I need the ground to be softer.` },

    { id: 'walker', title: 'somebody walking the wrong way',
      start: () => { if (g.hour > 4 && g.hour < 21) return null; for (const s of r.shuffle(F.towns())) { const a = F.residents(s, (q) => q.mind!.joy < -12 || q.mind!.safe < 0.25)[0]; if (!a) continue; const an = r.range(0, 6.28), x = s.x + Math.cos(an) * (s.r + 80), z = s.z + Math.sin(an) * (s.r + 80); if (!dry(x, z)) continue; L().shake(a); return put('walker', [x, z], [a], s, `${one(a)}, out late`, 5); } return null; },
      end: (p, d, m) => { if (!m.length) return; const a = m[0]; if (d.helped) return; if (r.chance(0.06) && W.wolves(p.x, p.z) > 4) { soc().die(a, 'out alone at night, for no reason anybody can give'); return; } a.mind!.joy += 4; soc().remember(a, 'Walked until it got light. Came back. Nobody had noticed, or they pretended.'); },
      talk: (_p, a, d) => (d.helped ? [] : [{ text: `The town is the other way.`, act: () => { d.helped = 1; d.stay = F.now(); thank(a, 30, 'Somebody turned me round on the road at night and walked a bit of the way back with me.'); a.mind!.joy = clamp(a.mind!.joy + 25, -100, 100); a.mind!.safe = 0.6; return `I know which way it is. ... I know. All right. Say something on the way. Anything that is not about me.`; } }]),
      line: (_d, a) => `I am only walking. ${a.mind!.memory[a.mind!.memory.length - 1]?.text ?? 'There is nothing at the end of it. That is the attraction.'}` },

    { id: 'forager', title: 'somebody after roots',
      start: () => { const s = F.towns((q) => q.store.food < q.people.length * 1.2).sort((a, b) => a.store.food / a.people.length - b.store.food / b.people.length)[0]; if (!s) return null; const a = F.take(s); if (!a) return null; const an = r.range(0, 6.28), x = s.x + Math.cos(an) * (s.r + 60), z = s.z + Math.sin(an) * (s.r + 60); if (!dry(x, z)) return null; return put('forager', [x, z], [a], s, `${one(a)}, looking for anything`, 10); },
      end: (p, d, m) => { if (!m.length) return; const s = soc().settlements.get(p.from); if (s && !d.helped) s.store.food += r.int(1, 4); },
      talk: (p, a, d) => (d.helped || !food() ? [] : [{ text: `Here. (${food()!.name})`, act: () => { const f = food(); if (!f) return; g.hero.take(f.id, 1); d.helped = 1; d.stay = F.now() + 1; const s = soc().settlements.get(p.from); if (s) s.store.food += 2; thank(a, 30, 'A stranger gave me food on the road and did not make me say thank you twice.'); soc().repute.did('gift', `fed ${a.name} when ${nm(p.from)} was starving`, { who: a, x: p.x, z: p.z }); return 'I will take it home before I think about eating it. If I think about it, it will not get home.'; } }]),
      line: (_d, a) => `Nettles. Two kinds of mushroom and only one of them is a mistake. ${nm(a.mind!.home)} is down to counting.` },

    { id: 'deserter', title: 'a man without his company',
      start: () => { if (!soc().wars.size) return null; const at = spot(14); if (!at) return null; const s = townBy(at[0], at[1]); if (!s) return null; const a = F.stranger(s, 'warrior'); a.look.armor = 1; a.look.hat = 'none'; return put('deserter', at, [a], s, 'A man without his company', 16); },
      end: (p, d, m) => { if (!m.length || !d.helped) return; const s = soc().settlements.get(p.from); if (s) soc().record('life', `A man who had walked away from the war asked for work at ${s.name}, under a name nobody believes, and got it.`, { loc: s.id }); },
      talk: (p, a, d) => (d.helped ? [] : [...(food() ? [{ text: `Eat something. (${food()!.name})`, act: () => { const f = food(); if (!f) return; g.hero.take(f.id, 1); d.helped = 1; d.stay = F.now() + 1; thank(a, 40, 'Somebody fed me and did not ask which side.'); return `${nm(p.from)}, is it that way? I can lift things. I can lift anything that does not lift back.`; } }] : []), { text: 'Which side were you?', act: () => 'The one that was marching. I marched with it until there was a ditch going the other way.' }]),
      line: () => 'You have not seen me. I am a shrub. Carry on.' },

    { id: 'hunter', title: 'a hunter with a bad leg',
      start: () => { const at = spot(16); if (!at || W.wolves(at[0], at[1]) < 2) return null; const s = townBy(at[0], at[1]); if (!s) return null; const a = F.take(s, (q) => q.mind!.job === 'hunter') ?? F.take(s, (q) => q.mind!.brave > 0.6); if (!a) return null; a.hp = a.maxHp * 0.35; return put('hunter', at, [a], s, `${one(a)}, hurt`, 12); },
      end: (p, d, m) => { if (!m.length) return; const a = m[0]; if (!d.helped && r.chance(0.2)) { soc().die(a, 'bled out a mile from home'); return; } a.hp = a.maxHp; soc().remember(a, d.helped ? 'A stranger bound my leg on the road. I still have the leg.' : 'Crawled home. It took until dark and most of my opinions.'); },
      talk: (_p, a, d) => (d.helped ? [] : (['salve', 'herb', 'draught'].filter((id) => g.hero.bag.some((i) => i.id === id)).slice(0, 1).map((id) => ({ text: `Let me see that leg. (${id})`, act: () => { g.hero.take(id, 1); d.helped = 1; d.stay = F.now() + 1; a.hp = a.maxHp; thank(a, 40, 'A stranger bound my leg on the road. I still have the leg.'); soc().repute.did('gift', `patched up ${a.name} on the road`, { who: a, x: a.x, z: a.z }); return 'Oh, that is better. That is so much better I am going to tell people the boar was bigger.'; } }))) as Option[]),
      line: () => 'Boar. A small one. If anyone asks, it was not a small one.' },
  ];
}
