// People on the road with somewhere to be and a reason. Each kind knows how to set out, what happens when it gets there, and what it says if you stop it.
import { clamp, hypot2 } from '../core/math';
import { shortName } from '../game/data';
import type { Option } from '../game/parts';
import type { Actor } from '../sim/actor';
import type { Party, Settlement } from '../sim/society';
import type { Folk, Letter, Trip } from './folk';

/** what the rest of the wilds, and the works, do for a traveller */
export interface Road {
  grave: (loc: string, name: string, by: string) => boolean;
  survey: (loc: string) => string | null;
  wolves: (x: number, z: number) => number;
}
export interface Kind { id: string; title: string; ch: string; color: number; weight: number; start: () => Party | null; arrive: (p: Party, m: Actor[], d: Trip) => void; talk?: (p: Party, a: Actor, d: Trip) => Option[]; line: (d: Trip, p: Party) => string }

export function kinds(F: Folk, W: Road): Kind[] {
  const g = F.g, r = F.rng, soc = () => g.soc, L = () => g.soc.life, one = (a: Actor) => shortName(a.name), nm = (id: string) => g.soc.nm(id);
  const A = (i: number) => { const a = g.byId(i); return a && a.alive ? a : null; };
  /** a pair of towns whose road goes somewhere you might be, so that the road is not empty where you are looking */
  const pair = (from: (s: Settlement) => boolean = () => true, to: (s: Settlement) => boolean = () => true): [Settlement, Settlement] | null => {
    const P = F.towns(from), Q = F.towns(to); if (!P.length || !Q.length) return null; let best: [Settlement, Settlement] | null = null, bd = 1e9;
    for (let i = 0; i < 6; i++) { const a = r.pick(P), b = r.pick(Q); if (a === b) continue; if (g.realm.id !== 'over') return [a, b]; const route = soc().route(a.id, b.id); if (!route) continue; let d = 1e9; for (let k = 0; k < route.length; k += 2) d = Math.min(d, hypot2(route[k][0] - g.player.x, route[k][1] - g.player.z)); if (hypot2(a.x - g.player.x, a.z - g.player.z) < 90) d += 400; d += r.range(0, 260); if (d < bd) { bd = d; best = [a, b]; } } return best;
  };
  const toSomewhere = (s: Settlement, not: string) => { const L2 = F.towns((q) => q.id !== s.id && q.id !== not); return L2.length ? r.pick(L2) : null; };
  const joy = (s: Settlement, n: number, text?: string) => { for (const i of s.people) { const a = g.byId(i); if (a?.mind) { a.mind.joy = clamp(a.mind.joy + n, -100, 100); if (text && r.chance(0.15)) soc().remember(a, text); } } };

  // what a play does to a fact
  const wrong = (t: string, flag: number) => flag ? `${t} We had it from a witness, and have changed nothing, and the audience is furious.` : `${t.replace(/\bwolves\b/g, 'a wolf the size of a barn').replace(/\bgoat\b/g, 'dragon').replace(/\btwo\b/g, 'two hundred').replace(/\btook\b/g, 'bravely took').replace(/\bdied\b/g, 'died, at length,').replace(/\bcame\b/g, 'came singing')} ${r.pick(['There is a dragon in the second act.', 'The miller, who was not there, gets the best speech.', 'It ends with a wedding that did not happen.', 'Everybody who was short is now tall.', 'The villain is from whichever town they are not currently in.'])}`;
  const tale = () => { const L2 = soc().log.filter((e) => e.kind !== 'player' && e.kind !== 'trade' && e.text.length < 150).slice(-40), H = soc().hist?.events.slice(-30) ?? []; return L2.length && r.chance(0.75) ? r.pick(L2).text : H.length ? r.pick(H).t : 'A man lost a hen.'; };

  const K: Kind[] = [
    { id: 'players', title: 'the Unreliable Players', ch: '♫', color: 0xd070c0, weight: 1,
      start: () => { const t = pair(); if (!t) return null; const M = ['Magda', 'Piers', 'Little Joss'].map((_, i) => F.stranger(t[0], 'bard', 'player' + i)); return F.go(t[0], t[1].id, M, 'The Unreliable Players', 'players', { text: tale(), n: 0 }); },
      arrive: (p, m, d) => {
        const s = soc().settlements.get(p.to); if (!s) return F.finish(p); const pay = Math.min(s.gold, 4 + s.people.length * 0.5); s.gold -= pay; p.gold += pay;
        const show = wrong(d.text ?? tale(), d.flag ?? 0); joy(s, 7, `The players did "${(d.text ?? '').slice(0, 70)}". That is not how it went.`); F.tell(p, s, 'One of the players');
        for (const i of s.people) { const a = g.byId(i); if (a?.mind && (d.text ?? '').includes(a.name)) { a.mind.fame += 6; soc().remember(a, 'Saw myself played by a man with a beard made of rope.'); } }
        soc().record('life', `The players performed in ${s.name}: ${show}`, { loc: s.id }); d.n = (d.n ?? 0) + 1; d.text = tale(); d.flag = 0; const next = toSomewhere(s, p.from); if (d.n < 3 && next && F.turn(p, next.id)) return; F.finish(p);
      },
      talk: (p, a, d) => [
        { text: 'What is the play?', act: () => `It is called The True and Complete Account. It goes like this. ${wrong(d.text ?? tale(), d.flag ?? 0)}` },
        ...(d.flag ? [] : [{ text: 'That is not what happened.', act: () => { d.flag = 1; a.mind!.opinion = clamp(a.mind!.opinion - 4, -100, 100); return 'You were there? Oh, that is very bad for us. Very well. Tell it me, slowly. We will do it your way once and see if anybody throws anything.'; } }]),
        ...(g.hero.gold >= 5 ? [{ text: 'For the hat. (5 coin)', act: () => { g.hero.gold -= 5; p.gold += 5; for (const i of p.members) { const q = A(i); if (q?.mind) q.mind.opinion = clamp(q.mind.opinion + 12, -100, 100); } return 'You will be in the next one. Tall. Very tall.'; } }] : []),
      ],
      line: (d, p) => `We are for ${nm(p.to)}. They have not heard about "${(d.text ?? '').slice(0, 60)}..." yet, not the way we tell it.` },

    { id: 'letters', title: 'the letter carrier', ch: '✉', color: 0xe8dcc0, weight: 1.3,
      start: () => {
        const by = new Map<string, Letter[]>(); for (const s of F.towns()) for (const i of s.people) { if (!r.chance(0.3)) continue; const a = g.byId(i); if (!a?.mind || a.mind.job === 'child') continue; const b = a.mind.kin.map(A).find((q) => q?.mind && q.mind.home !== a.mind!.home && q.mind.job !== 'child' && soc().reachable(q.mind.home)); if (!b) continue;
          const sick = a.mind.ill > 0, text = sick ? 'Am ill. Not very. Come if you were coming.' : a.mind.spouse && r.chance(0.3) ? `Married life continues. ${one(A(a.mind.spouse) ?? a)} says hello, or would.` : r.pick(['The roof held. Thought you would want to know, having said it would not.', 'Mother’s spoon. Do you have it. Answer truthfully.', `Food here is ${s.store.food > 40 ? 'plentiful and dull' : 'what you might call an idea'}.`, 'I was wrong about the goat. Only about the goat.', 'Nobody has died. I am writing anyway, which should worry you.']); const l = by.get(s.id) ?? []; l.push({ from: a.id, to: b.id, fn: a.name, tn: b.name, town: b.mind!.home, text }); by.set(s.id, l); }
        const from = [...by.entries()].sort((a, b) => b[1].length - a[1].length)[0]; if (!from) return null; const s = soc().settlements.get(from[0])!, letters = from[1].slice(0, 4); const c = F.stranger(s, 'porter', 'post'); c.look.pack = true; return F.go(s, letters[0].town, [c], 'The letter carrier', 'letters', { letters });
      },
      arrive: (p, m, d) => {
        const s = soc().settlements.get(p.to); if (!s) return F.finish(p); F.tell(p, s, 'The letter carrier');
        for (const l of (d.letters ?? []).filter((q) => q.town === p.to)) { const to = A(l.to), from = A(l.from); if (to?.mind) { to.mind.joy = clamp(to.mind.joy + 12, -100, 100); soc().remember(to, `A letter from ${l.fn}: "${l.text}"`); if (from) { L().bind(to, from, 9); if (l.text.startsWith('Am ill') && r.chance(0.6) && F.free(to)) L().depart(to, from.mind!.home); } } }
        d.letters = (d.letters ?? []).filter((q) => q.town !== p.to); while (d.letters.length) { if (F.turn(p, d.letters[0].town)) return; d.letters.shift(); } F.finish(p);
      },
      talk: (p, a, d) => {
        const out: Option[] = []; const l = d.letters?.find((q) => A(q.to)), id = l ? `post-${l.from}-${l.to}` : '';
        if (l) { out.push({ text: 'Who are the letters for?', act: () => (d.letters ?? []).map((q) => `${q.tn} of ${nm(q.town)}, from ${q.fn}.`).join(' ') + ' I do not read them. I hold them to the light, which is different.' });
          if (a.mind!.opinion > -10 && !g.hero.quests.some((q) => q.id === id)) out.push({ text: `I could take the one for ${shortName(l.tn)}.`, act: () => { d.letters = d.letters!.filter((q) => q !== l); g.accept({ id, giver: l.fn, giverId: l.from, from: A(l.from)?.mind?.home ?? p.from, text: `A letter for ${l.tn} in ${nm(l.town)}. It says: "${l.text}"`, kind: 'part', part: 'wilds', goal: `Take the letter to ${l.tn} in ${nm(l.town)}`, at: soc().life.spot(l.town), target: l.town, who: l.to, need: 1, have: 0, done: false, turned: false, reward: { gold: 12, xp: 70, tier: 1.4 } }); return 'Saves my knees. If you open it, at least have the manners to seal it again badly, so they know it was a person.'; } }); }
        return out;
      },
      line: (d, p) => `${d.letters?.length ?? 0} letters and my own feet. ${nm(p.to)} next.` },

    { id: 'taxman', title: 'the tax collector', ch: '$', color: 0xd8b840, weight: 0.9,
      start: () => { const seat = F.towns((s) => s.faction === 'crown').sort((a, b) => b.people.length - a.people.length)[0]; if (!seat) return null; const t = F.towns((s) => s !== seat && !s.slavery && (s.faction === 'crown' || s.faction === 'free') && s.gold > 30); if (!t.length) return null; const c = F.stranger(seat, 'scribe', 'taxman'), G = F.take(seat, (a) => a.mind!.job === 'guard') ?? F.stranger(seat, 'guard'); return F.go(seat, r.pick(t).id, [c, G], 'The tax collector', 'taxman', { at: seat.id }, 'crown'); },
      arrive: (p, m, d) => {
        const s = soc().settlements.get(p.to); if (!s) return F.finish(p); F.tell(p, s, 'The tax collector');
        if (p.to === d.at) { s.gold += p.gold; if (p.gold > 0) soc().record('trade', `The tax came in to ${s.name}: ${Math.round(p.gold)} coin, and a receipt for a sack of onions.`, { loc: s.id }); p.gold = 0; return F.finish(p); }
        const take = Math.round(Math.min(s.gold * 0.14, 60)); s.gold -= take; s.unrest = clamp(s.unrest + 3 + (s.store.food < 20 ? 7 : 0), 0, 100); p.gold += take; joy(s, -5, `The collector took ${take} coin and looked at the chairs.`);
        soc().record('trade', `${s.name} paid ${take} coin in tax, under protest, which is customary.`, { loc: s.id }); if (!F.turn(p, d.at!)) F.finish(p);
      },
      talk: (p, a, d) => [{ text: 'Is it a lot of money?', act: () => p.gold ? `It is not MY money, which is why the gentleman with the spear looks at everyone like that. Including me.` : `Not yet. ${nm(p.to)} has been assessed. They do not know how thoroughly.` }],
      line: (d, p) => (p.to === d.at ? 'Homeward, heavy. Please walk on the other side.' : `${nm(p.to)} owes. Everybody owes. I only write down the part that can be carried.`) },

    { id: 'drovers', title: 'drovers', ch: '♉', color: 0xb08050, weight: 1.2,
      start: () => { const t = pair((s) => s.store.food > 30 && s.people.length > 8, (s) => s.gold > 25); if (!t) return null; const M: Actor[] = []; for (let i = 0; i < 2; i++) { const a = F.take(t[0], (q) => ['farmer', 'herder', 'hunter', 'porter'].includes(q.mind!.job) && !M.includes(q)); if (a) M.push(a); } if (!M.length) return null; const n = r.int(7, 14), food = Math.min(t[0].store.food * 0.5, n * 2); t[0].store.food -= food; return F.go(t[0], t[1].id, M, `The ${t[0].name.replace(/^The /, '')} drove`, 'drovers', { n, at: t[0].id }, 'free'); },
      arrive: (p, m, d) => {
        const s = soc().settlements.get(p.to); if (!s) return F.finish(p); F.tell(p, s, 'A drover'); d.stay = undefined;
        if (p.to === d.at) { s.gold += p.gold; p.gold = 0; for (const a of m) if (a.mind) a.mind.gold += 3; return F.finish(p); }
        const head = d.n ?? 0, pay = Math.round(Math.min(s.gold * 0.5, head * 4)); s.gold -= pay; s.store.food += head * 2.5; p.gold += pay; d.n = 0;
        soc().record('trade', `The drovers from ${nm(d.at!)} sold ${head} head at ${s.name} for ${pay} coin.`, { loc: s.id });
        if (d.walk && F.near(p, 60)) { const fee = 10 + head * 2; g.hero.gold += fee; g.toast(`${one(m[0])} counts ${fee} coin into your hand. "Wolves respect a red coat," they say. They do not.`); }
        if (!F.turn(p, d.at!)) F.finish(p);
      },
      talk: (p, a, d) => (d.n ? [{ text: 'How is the herd?', act: () => `${d.n} head. I count them at dusk and again when I wake up in a sweat.` }, ...(d.walk ? [] : [{ text: 'I will walk with you.', act: () => { d.walk = g.day; return `Stay on the side the wolves are on. You will know which side. ${nm(p.to)}, and I will see you right.`; } }])] : []),
      line: (d, p) => (d.n ? `${d.n} head for ${nm(p.to)}. The wolves know the way as well as we do.` : `Sold. Going home by the short road with the money in my sock.`) },

    { id: 'surveyor', title: 'the surveyor', ch: '△', color: 0x80b8d0, weight: 0.7,
      start: () => { const t = pair((s) => s.people.length > 15, (s) => s.people.length > 6); if (!t) return null; const c = F.stranger(t[0], 'scribe', 'surveyor'), G = F.take(t[0], (a) => a.mind!.job === 'guard' || a.mind!.job === 'hunter'); return F.go(t[0], t[1].id, G ? [c, G] : [c], 'The surveyor', 'surveyor', { n: 0 }); },
      arrive: (p, m, d) => { const s = soc().settlements.get(p.to); if (!s) return F.finish(p); F.tell(p, s, 'The surveyor'); const note = W.survey(p.to); soc().record('found', `The surveyor measured ${s.name} and found it ${r.pick(['four paces longer than claimed', 'mostly uphill', 'to have one more well than it admits to', 'exactly where expected, which upset her'])}.${note ? ' ' + note : ''}`, { loc: s.id }); d.n = (d.n ?? 0) + 1; const next = toSomewhere(s, p.from); if (d.n < 3 && next && F.turn(p, next.id)) return; F.finish(p); },
      talk: (p, a) => [{ text: 'What have you measured?', act: () => { const n = Math.round(W.wolves(a.x, a.z)); return `This district: ${n < 2 ? 'hardly a wolf, and you should hear the deer complain about nothing' : n < 5 ? `about ${n} wolves, holding themselves in` : `${n} wolves and not enough for them to eat. Walk in pairs`}. Also a ditch that is on no map, which is mine now.`; } }],
      line: (_d, p) => `Pacing it out to ${nm(p.to)}. Please do not stand on two thousand and nine.` },

    { id: 'judge', title: 'the wandering judge', ch: '⚖', color: 0xc8c8e0, weight: 0.8,
      start: () => { const worst = F.towns((s) => s.faction !== 'chain' && s.faction !== 'crows').sort((a, b) => b.unrest - a.unrest)[0], t = worst && toSomewhere(worst, ''); if (!t) return null; const J = F.stranger(t, 'priest', 'judge', ['I hear both sides. Then I hear them again, louder.']); J.look.robe = true; const G = F.stranger(t, 'guard'); return F.go(t, worst.id, [J, G], 'The wandering judge', 'judge', { n: 0 }); },
      arrive: (p, m, d) => {
        const s = soc().settlements.get(p.to); if (!s) return F.finish(p); F.tell(p, s, 'The judge'); s.unrest = clamp(s.unrest - 10, 0, 100);
        const P = s.people.map(A).filter((a): a is Actor => !!a?.mind); let said = `The judge sat at ${s.name}. ${r.pick(['A boundary was moved the width of a boot.', 'A hen was awarded to a third party.', 'Both parties left dissatisfied, which the judge calls a good day.', 'One man was fined for sighing.'])}`;
        for (const a of P) { const b = P.find((q) => q !== a && soc().feud(a.mind!.house, q.mind!.house)); if (b && r.chance(0.3)) { soc().endFeud(a.mind!.house, b.mind!.house); said = `The judge at ${s.name} made the houses of ${a.mind!.house} and ${b.mind!.house} eat at one table until one of them laughed.`; break; } }
        soc().record('life', said, { loc: s.id }); d.n = (d.n ?? 0) + 1; const next = F.towns((q) => q.id !== s.id && q.faction !== 'chain' && q.faction !== 'crows').sort((a, b) => b.unrest - a.unrest)[0]; if (d.n < 3 && next && F.turn(p, next.id)) return; F.finish(p);
      },
      talk: (p, a) => { const owed = Object.entries(soc().repute.bounty).find(([, n]) => n > 0); return owed && g.hero.gold >= owed[1] ? [{ text: `There is a price on me. (${owed[1]} coin)`, act: () => (soc().repute.settle(owed[0]) ? 'Then it is paid, and I have written that it is paid, and what I write is so until somebody burns the book.' : 'You cannot afford your own innocence.') }] : []; },
      line: (_d, p) => `There is a quarrel in ${nm(p.to)} that has been waiting since before the last one.` },

    { id: 'refugees', title: 'people with everything on their backs', ch: '⌂', color: 0xd08060, weight: 2,
      start: () => {
        const bad = [...soc().settlements.values()].filter((s) => s.people.length > 4 && soc().reachable(s.id) && (s.lastRaid >= g.day - 2 && s.lastRaid > 0 || s.store.food < s.people.length * 0.4 || s.unrest > 75))[0]; if (!bad) return null; const to = soc().refuge(bad.x, bad.z, bad.id); if (!to) return null;
        const M: Actor[] = []; for (let i = 0; i < 4; i++) { const a = F.take(bad, (q) => !M.includes(q) && q.mind!.wander + (1 - q.mind!.brave) > 0.5); if (a) M.push(a); } if (!M.length) return null; const why = bad.store.food < bad.people.length * 0.4 ? 'hunger' : bad.lastRaid >= g.day - 2 ? 'raid' : 'trouble'; return F.go(bad, to.id, M, `People from ${bad.name}`, 'refugees', { text: why, at: bad.id });
      },
      arrive: (p, m, d) => { const s = soc().settlements.get(p.to); if (!s) return F.finish(p); F.tell(p, s, 'One of the people from away'); const P = [...m]; F.finish(p); for (const a of P) { L().moveTo(a, s.id, null, true); soc().remember(a, `We left ${nm(d.at!)} with what we could carry, and it was the wrong things.`); } soc().record('life', `${P.length === 1 ? P[0].name : `${P.length} people`} came to ${s.name} from ${nm(d.at!)} and were ${s.store.food > 30 ? 'fed' : 'looked at, and then fed a little'}.`, { loc: s.id, big: d.helped ? true : false }); },
      talk: (_p, a, d) => [{ text: 'What happened?', act: () => (d.text === 'hunger' ? `Nothing happened. That is what. Nothing came up, nothing came in, and ${nm(d.at!)} is eating its seed.` : d.text === 'raid' ? `They came to ${nm(d.at!)} in the night. I have the kettle. I do not have the lid.` : `You can only watch people shout at each other in ${nm(d.at!)} for so long before somebody has a torch.`) }],
      line: (d, p) => `${nm(p.to)}. They say there is room. They say it from far away.` },

    { id: 'debt', title: 'a creditor and a large friend', ch: '¤', color: 0xc06060, weight: 0.8,
      start: () => {
        for (const s of r.shuffle(F.towns())) for (const i of s.people) { const a = g.byId(i); if (!a?.mind) continue; for (const [k, v] of Object.entries(a.mind.debts)) { const b = A(Number(k)); if (v < 6 || !F.free(b) || b!.mind!.home === s.id) continue; const home = soc().settlements.get(b!.mind!.home); if (!home) continue; L().shake(b!); const heavy = F.stranger(home, 'warrior'); return F.go(home, s.id, [b!, heavy], `${one(b!)}, about the money`, 'debt', { who: [a.id, b!.id], n: Math.round(v), at: home.id }); } } return null;
      },
      arrive: (p, m, d) => {
        const debtor = A(d.who![0]), c = A(d.who![1]); if (p.to === d.at || !debtor?.mind || !c?.mind) return F.finish(p); const s = soc().settlements.get(p.to); if (s) F.tell(p, s, 'A man about money');
        const owed = debtor.mind.debts[c.id] ?? 0, pay = Math.min(owed, debtor.mind.gold); debtor.mind.gold -= pay; c.mind.gold += pay; if (owed - pay < 1) delete debtor.mind.debts[c.id]; else debtor.mind.debts[c.id] = owed - pay;
        if (owed - pay >= 1) { L().bind(c, debtor, -18); soc().remember(debtor, `${one(c)} came for the money with a friend. The friend sat in my chair.`); }
        if (owed > 0) soc().record('trade', owed - pay < 1 ? `${debtor.name} paid ${c.name} to the last coin and asked for it in writing.` : `${c.name} came to ${nm(p.to)} for ${Math.round(owed)} coin and got ${Math.round(pay)} and a cheese.`, { loc: p.to });
        if (!F.turn(p, d.at!)) F.finish(p);
      },
      talk: (p, a, d) => { const debtor = A(d.who![0]), c = A(d.who![1]), owed = Math.ceil(debtor?.mind?.debts[c?.id ?? 0] ?? 0); return owed && debtor && c && g.hero.gold >= owed ? [{ text: `I will pay what ${one(debtor)} owes. (${owed} coin)`, act: () => { g.hero.gold -= owed; c.mind!.gold += owed; delete debtor.mind!.debts[c.id]; debtor.mind!.opinion = clamp(debtor.mind!.opinion + 35, -100, 100); soc().remember(debtor, 'A stranger paid off what I owed. I keep waiting for them to ask for something.'); if (!F.turn(p, d.at!)) F.finish(p); return 'Well. That takes all the pleasure out of it. My friend has been practising.'; } }] : []; },
      line: (d, p) => { const q = A(d.who![0]); return p.to === d.at ? 'Going home. It was not all there. It never is all there.' : `${q ? one(q) : 'Somebody'} in ${nm(p.to)} has ${d.n} coin of mine and, I hear, a new hat.`; } },

    { id: 'tinker', title: 'the tinker', ch: '☼', color: 0xe0a040, weight: 1.1,
      start: () => { const t = pair(); if (!t) return null; const a = F.stranger(t[0], 'merchant', 'tinker'); a.mind!.shop = 'general'; a.mind!.gold = 90; a.look.pack = true; a.look.hat = 'brim'; return F.go(t[0], t[1].id, [a], 'The tinker', 'tinker', { n: 0 }); },
      arrive: (p, m, d) => { const s = soc().settlements.get(p.to); if (!s) return F.finish(p); F.tell(p, s, 'The tinker'); joy(s, 2); if (s.store.ore > 3) s.store.ore -= 1; s.store.arms += 0.5; d.n = (d.n ?? 0) + 1; d.at = s.id; const next = toSomewhere(s, p.from); if (d.n < 4 && next && F.turn(p, next.id)) return; F.finish(p); },
      talk: (_p, a, d) => [{ text: 'Heard anything?', act: () => (d.news.length ? `${r.pick(d.news)} I did not see it. I saw a man who saw a woman.` : soc().gossip(a)) }, { text: 'What do they say about me?', act: () => { const q = soc().repute.deeds.filter((x) => d.deeds.includes(x.id)).pop(); return q ? `That somebody in a red coat ${q.text}. It was two somebodies by the time I left.` : 'Nothing yet. That is a sort of luxury.'; } }],
      line: (_d, p) => `Pots, pins, rumours. ${nm(p.to)} is short of at least one of those.` },

    { id: 'lovers', title: 'two people walking very fast', ch: '♡', color: 0xf090a0, weight: 0.7,
      start: () => {
        for (const s of r.shuffle(F.towns((q) => q.people.length > 6))) { const P = F.residents(s, (a) => !a.mind!.spouse && a.mind!.age >= 17 && a.mind!.age < 45); for (const a of P) { const b = P.find((q) => q !== a && !L().family(a, q) && L().bond(a, q.id) >= 45 && L().bond(q, a.id) >= 45); if (!b) continue; const to = toSomewhere(s, ''); if (!to) return null; L().shake(a); L().shake(b); return F.go(s, to.id, [a, b], `${one(a)} and ${one(b)}`, 'lovers', { who: [a.id, b.id], at: s.id }); } } return null;
      },
      arrive: (p, m, d) => {
        const s = soc().settlements.get(p.to), a = A(d.who![0]), b = A(d.who![1]); F.finish(p); if (!s || !a?.mind || !b?.mind || a.mind.spouse || b.mind.spouse) return;
        a.mind.spouse = b.id; b.mind.spouse = a.id; a.mind.kin.push(b.id); b.mind.kin.push(a.id); a.mind.joy = b.mind.joy = 70; L().moveTo(a, s.id, null, true); b.mind.bed = a.mind.bed; L().moveTo(b, s.id, null, true);
        soc().record('life', `${a.name} and ${b.name} ran off from ${nm(d.at!)} and were married at ${s.name} ${r.pick(['by somebody who did not ask enough questions', 'in somebody else’s coats', 'with a carter for a witness, and the carter’s horse', 'before either family had finished shouting', 'and have not stopped looking behind them, or laughing'])}.`, { loc: s.id, big: true });
      },
      talk: (p, a, d) => (d.met ? [] : [{ text: 'Somebody will be missing you.', act: () => { d.met = 1; return r.chance(0.5) ? `Missing the work we did. ${nm(d.at!)} had plans for both of us and none of them were each other.` : `Tell them we are dead. No. Tell them we are fine, which will annoy them more.`; } }, { text: 'Here. Start somewhere. (20 coin)', act: () => { if (g.hero.gold < 20) return 'That is kind, and also not twenty coin.'; g.hero.gold -= 20; d.met = 1; for (const i of p.members) { const q = A(i); if (q?.mind) { q.mind.gold += 10; q.mind.opinion = clamp(q.mind.opinion + 40, -100, 100); soc().remember(q, 'A stranger on the road gave us our first twenty coin.'); } } return 'We will name something after you. Something small. A pot.'; } }]),
      line: (_d, p) => `We are going to ${nm(p.to)} for... salt. For salt. Both of us. It takes two.` },

    { id: 'doctor', title: 'the doctor', ch: '✚', color: 0x70e090, weight: 1,
      start: () => { const ill = F.towns().map((s) => [s, s.people.reduce((n, i) => n + ((g.byId(i)?.mind?.ill ?? 0) > 0 ? 1 : 0), 0)] as const).sort((a, b) => b[1] - a[1])[0]; if (!ill || !ill[1]) return null; const from = toSomewhere(ill[0], ''); if (!from) return null; return F.go(from, ill[0].id, [F.stranger(from, 'alchemist', 'doctor', ['Put your tongue back. I am off duty.'])], 'The doctor', 'doctor', { n: ill[1] }); },
      arrive: (p, m, d) => { const s = soc().settlements.get(p.to); if (!s) return F.finish(p); F.tell(p, s, 'The doctor'); let n = 0; for (const i of s.people) { const a = g.byId(i); if (a?.mind && a.mind.ill > 0 && r.chance(d.helped ? 0.95 : 0.6)) { a.mind.ill = 0; n++; soc().remember(a, 'The doctor came. It tasted of pennies and it worked.'); const pay = Math.min(a.mind.gold, 4); a.mind.gold -= pay; p.gold += pay; } } if (n) soc().record('life', `The doctor reached ${s.name} and got ${n === 1 ? 'one person' : n + ' people'} back on their feet.`, { loc: s.id }); F.finish(p); },
      talk: (_p, _a, d) => (g.hero.bag.some((i) => i.id === 'herb') && !d.helped ? [{ text: 'You could use these herbs.', act: () => { g.hero.take('herb', 1); d.helped = 1; return 'I could. I was going to use optimism.'; } }] : []),
      line: (d, p) => `${d.n} sick at ${nm(p.to)}, or were when the message left. Do not slow me.` },

    { id: 'prophet', title: 'a holy man', ch: '☀', color: 0xf0f0a0, weight: 0.7,
      start: () => { const t = pair((s) => s.people.length > 4, (s) => s.people.length > 6); if (!t) return null; const a = F.stranger(t[0], 'priest', 'prophet', ['The Ninth Bucket is coming. Are you ready to be drawn up?']); a.look.robe = true; a.look.cloth = 0xe8e4d8; return F.go(t[0], t[1].id, [a], 'Brother Ambrel of the Ninth Bucket', 'prophet', { n: 0 }); },
      arrive: (p, m, d) => {
        const s = soc().settlements.get(p.to); if (!s) return F.finish(p); F.tell(p, s, 'The holy man'); const out = r.chance(d.flag ? 1 : 0.22 + (d.n ?? 0) * 0.14);
        if (out) { soc().record('life', `${s.name} ran Brother Ambrel out of town with his own bucket.`, { loc: s.id }); p.gold = Math.round(p.gold * 0.3); }
        else { let took = 0; for (const i of s.people) { const a = g.byId(i); if (a?.mind && a.mind.piety > 0.55 && a.mind.gold > 4) { const c = a.mind.gold * 0.2; a.mind.gold -= c; took += c; a.mind.faith = clamp(a.mind.faith + 0.2, 0, 1); } } p.gold += took; if (took > 2) soc().record('life', `Brother Ambrel preached at ${s.name} and left ${Math.round(took)} coin heavier.`, { loc: s.id }); }
        d.n = (d.n ?? 0) + 1; const next = toSomewhere(s, p.from); if (!out && d.n < 3 && next && F.turn(p, next.id)) return; F.finish(p);
      },
      talk: (p, a, d) => (d.flag ? [] : [{ text: 'A blessing, then. (8 coin)', act: () => { if (g.hero.gold < 8) return 'The Bucket is patient. I am less so.'; g.hero.gold -= 8; p.gold += 8; return 'There. You are in the bucket now. Do not ask what happens to the ones on the bottom.'; } }, { text: 'Your halo is coming off on your hands.', act: () => { d.flag = 1; a.mind!.opinion = clamp(a.mind!.opinion - 40, -100, 100); soc().repute.did('kept', `showed up Brother Ambrel for a fraud`, { x: a.x, z: a.z }); return 'That is... devotional gilt. It is meant to do that. Good day. I said GOOD day.'; } }]),
      line: (_d, p) => `${nm(p.to)} is ready for the truth. I have checked what they earn.` },

    { id: 'funeral', title: 'a funeral going home', ch: '†', color: 0xa0a0b0, weight: 0, start: () => null,
      arrive: (p, m, d) => { const s = soc().settlements.get(p.to); if (!s) return F.finish(p); if (p.to !== d.at) { F.tell(p, s, 'The one with the coffin'); W.grave(s.id, d.text ?? 'somebody', m[0] ? m[0].name : 'kin'); for (const a of m) if (a.mind) { a.mind.joy = clamp(a.mind.joy + 14, -100, 100); soc().remember(a, `Brought ${d.text} home to ${s.name}. It was further than it looks.`); } soc().record('life', `${d.text} was brought home to ${s.name} and buried there.`, { loc: s.id }); if (F.turn(p, d.at!)) return; } F.finish(p); },
      talk: (_p, a, d) => (d.met ? [] : [{ text: 'I am sorry.', act: () => { d.met = 1; a.mind!.opinion = clamp(a.mind!.opinion + 10, -100, 100); return `${d.text} would have asked you what you were sorry for. You did not do it. Did you? No. Sorry. It has been a long road.`; } }]),
      line: (d, p) => (p.to === d.at ? 'Going back. The cart is lighter. Nobody warned me about that.' : `This is ${d.text}. We are taking ${d.text} to ${nm(p.to)}, where the rest of them are.`) },
  ];
  return K;
}

/** somebody died a long way from the rest of their family, or near enough: they are taken home */
export function funeral(F: Folk, dead: { name: string; town: string; kin: number[] }) {
  const g = F.g; for (const id of dead.kin) { const a = g.byId(id); if (!F.free(a) || a.mind!.home === dead.town) continue; const s = g.soc.settlements.get(dead.town); if (!s || !g.soc.reachable(s.id)) return false; const home = g.soc.settlements.get(a.mind!.home); if (!home) continue; g.soc.life.shake(a); const bearer = F.stranger(home, 'porter'); return !!F.go(home, s.id, [a, bearer], `A funeral for ${dead.name}`, 'funeral', { text: dead.name, at: home.id }); } return false;
}
