// People on the road with somewhere to be and a reason. Each kind knows how to set out, what happens when it gets there, and what it says if you stop it.
import { clamp, hypot2 } from '../core/math';
import { shortName } from '../game/data';
import type { Option } from '../game/parts';
import type { Actor } from '../sim/actor';
import { byTone, socialClass, toneOf, voiced } from '../sim/register';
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
  const wrong = (t: string, flag: number) => flag ? `${t} Played straight from a witness account, without embellishments.` : `${t.replace(/\bwolves\b/g, 'a wolf the size of a barn').replace(/\bgoat\b/g, 'drake').replace(/\btwo\b/g, 'two hundred').replace(/\btook\b/g, 'boldly took').replace(/\bdied\b/g, 'fell in battle').replace(/\bcame\b/g, 'rode singing')} ${r.pick(['We added a winged drake in the second act.', 'The miller delivers a grand farewell speech from the roof.', 'The whole town celebrates with a feast at the end.', 'Every hero wears gilt armour in our telling.'])}`;
  const tale = () => { const L2 = soc().log.filter((e) => e.kind !== 'player' && e.kind !== 'trade' && e.text.length < 150).slice(-40), H = soc().hist?.events.slice(-30) ?? []; return L2.length && r.chance(0.75) ? r.pick(L2).text : H.length ? r.pick(H).t : 'A farmer chased a stray boar through market.'; };

  const K: Kind[] = [
    { id: 'players', title: 'the Unreliable Players', ch: '♫', color: 0xd070c0, weight: 1,
      start: () => { const t = pair(); if (!t) return null; const M = ['Magda', 'Piers', 'Little Joss'].map((_, i) => F.stranger(t[0], 'bard', 'player' + i)); return F.go(t[0], t[1].id, M, 'The Unreliable Players', 'players', { text: tale(), n: 0 }); },
      arrive: (p, m, d) => {
        const s = soc().settlements.get(p.to); if (!s) return F.finish(p); const pay = Math.min(s.gold, 4 + s.people.length * 0.5); s.gold -= pay; p.gold += pay;
        const show = wrong(d.text ?? tale(), d.flag ?? 0); joy(s, 7, `The players staged "${(d.text ?? '').slice(0, 70)}", though half the details were invented.`); F.tell(p, s, 'One of the players');
        for (const i of s.people) { const a = g.byId(i); if (a?.mind && (d.text ?? '').includes(a.name)) { a.mind.fame += 6; soc().remember(a, 'Saw myself played onstage by an actor in a painted mask.'); } }
        soc().record('life', `The travelling players performed at ${s.name}: ${show}`, { loc: s.id }); d.n = (d.n ?? 0) + 1; d.text = tale(); d.flag = 0; const next = toSomewhere(s, p.from); if (d.n < 3 && next && F.turn(p, next.id)) return; F.finish(p);
      },
      talk: (p, a, d) => [
        { text: 'What is the play?', act: () => `Tonight we stage The True and Complete Account. ${wrong(d.text ?? tale(), d.flag ?? 0)}` },
        ...(d.flag ? [] : [{ text: 'That is not what happened.', act: () => { d.flag = 1; a.mind!.opinion = clamp(a.mind!.opinion - 4, -100, 100); return byTone(a, { warm: 'You saw it yourself? Tell me how it truly went, and we will play it straight tonight.', blunt: 'You were there? Fine, give us the dry facts and see if the crowd still pays.', sly: 'A real witness? Tell us the bare truth then, though dull plays draw few coppers.', wary: 'Keep your voice down before the crowd hears! Tell us what really happened.' }); } }]),
        ...(g.hero.gold >= 5 ? [{ text: 'For the hat. (5 coin)', act: () => { g.hero.gold -= 5; p.gold += 5; for (const i of p.members) { const q = A(i); if (q?.mind) q.mind.opinion = clamp(q.mind.opinion + 12, -100, 100); } return 'Thank you kindly! We will give you a heroic scene in the next act.'; } }] : []),
      ],
      line: (d, p) => `We are bound for ${nm(p.to)}. Folks there have not heard our staging of "${(d.text ?? '').slice(0, 60)}" yet.` },

    { id: 'letters', title: 'the letter carrier', ch: '✉', color: 0xe8dcc0, weight: 1.3,
      start: () => {
        const by = new Map<string, Letter[]>(); for (const s of F.towns()) for (const i of s.people) { if (!r.chance(0.3)) continue; const a = g.byId(i); if (!a?.mind || a.mind.job === 'child') continue; const b = a.mind.kin.map(A).find((q) => q?.mind && q.mind.home !== a.mind!.home && q.mind.job !== 'child' && soc().reachable(q.mind.home)); if (!b) continue;
          const sick = a.mind.ill > 0, text = sick ? 'Am ill with a fever. Come visit when the road clears.' : a.mind.spouse && r.chance(0.3) ? `Married life holds steady. ${one(A(a.mind.spouse) ?? a)} sends warm regards.` : r.pick(['The new roof shingles held through the last storm.', 'Do you still have grandmother’s silver brooch? Write back.', `Provisions here are ${s.store.food > 40 ? 'plentiful enough for winter' : 'running thin until next harvest'}.`, 'Our old goat was found safe down by the millpond.', 'All is quiet at home. Send word when you have spare ink.']); const l = by.get(s.id) ?? []; l.push({ from: a.id, to: b.id, fn: a.name, tn: b.name, town: b.mind!.home, text }); by.set(s.id, l); }
        const from = [...by.entries()].sort((a, b) => b[1].length - a[1].length)[0]; if (!from) return null; const s = soc().settlements.get(from[0])!, letters = from[1].slice(0, 4); const c = F.stranger(s, 'porter', 'post'); c.look.pack = true; return F.go(s, letters[0].town, [c], 'The letter carrier', 'letters', { letters });
      },
      arrive: (p, m, d) => {
        const s = soc().settlements.get(p.to); if (!s) return F.finish(p); F.tell(p, s, 'The letter carrier');
        for (const l of (d.letters ?? []).filter((q) => q.town === p.to)) { const to = A(l.to), from = A(l.from); if (to?.mind) { to.mind.joy = clamp(to.mind.joy + 12, -100, 100); soc().remember(to, `A letter from ${l.fn}: "${l.text}"`); if (from) { L().bind(to, from, 9); if (l.text.startsWith('Am ill') && r.chance(0.6) && F.free(to)) L().depart(to, from.mind!.home); } } }
        d.letters = (d.letters ?? []).filter((q) => q.town !== p.to); while (d.letters.length) { if (F.turn(p, d.letters[0].town)) return; d.letters.shift(); } F.finish(p);
      },
      talk: (p, a, d) => {
        const out: Option[] = []; const l = d.letters?.find((q) => A(q.to)), id = l ? `post-${l.from}-${l.to}` : '';
        if (l) { out.push({ text: 'Who are the letters for?', act: () => (d.letters ?? []).map((q) => `${q.tn} of ${nm(q.town)}, from ${q.fn}.`).join(' ') + ' Seals stay unbroken while they are in my pack.' });
          if (a.mind!.opinion > -10 && !g.hero.quests.some((q) => q.id === id)) out.push({ text: `I could take the one for ${shortName(l.tn)}.`, act: () => { d.letters = d.letters!.filter((q) => q !== l); g.accept({ id, giver: l.fn, giverId: l.from, from: A(l.from)?.mind?.home ?? p.from, text: `A letter for ${l.tn} in ${nm(l.town)}. It says: "${l.text}"`, kind: 'part', part: 'wilds', goal: `Take the letter to ${l.tn} in ${nm(l.town)}`, at: soc().life.spot(l.town), target: l.town, who: l.to, need: 1, have: 0, done: false, turned: false, reward: { gold: 12, xp: 70, tier: 1.4 } }); return 'Saves my boots a long detour. Keep the wax seal intact.'; } }); }
        return out;
      },
      line: (d, p) => `${d.letters?.length ?? 0} sealed letters in the satchel. Bound for ${nm(p.to)}.` },

    { id: 'taxman', title: 'the tax collector', ch: '$', color: 0xd8b840, weight: 0.9,
      start: () => { const seat = F.towns((s) => s.faction === 'crown').sort((a, b) => b.people.length - a.people.length)[0]; if (!seat) return null; const t = F.towns((s) => s !== seat && !s.slavery && (s.faction === 'crown' || s.faction === 'free') && s.gold > 30); if (!t.length) return null; const c = F.stranger(seat, 'scribe', 'taxman'), G = F.take(seat, (a) => a.mind!.job === 'guard') ?? F.stranger(seat, 'guard'); return F.go(seat, r.pick(t).id, [c, G], 'The tax collector', 'taxman', { at: seat.id }, 'crown'); },
      arrive: (p, m, d) => {
        const s = soc().settlements.get(p.to); if (!s) return F.finish(p); F.tell(p, s, 'The tax collector');
        if (p.to === d.at) { s.gold += p.gold; if (p.gold > 0) soc().record('trade', `${s.name} received ${Math.round(p.gold)} coin in crown tax.`, { loc: s.id }); p.gold = 0; return F.finish(p); }
        const take = Math.round(Math.min(s.gold * 0.14, 60)); s.gold -= take; s.unrest = clamp(s.unrest + 3 + (s.store.food < 20 ? 7 : 0), 0, 100); p.gold += take; joy(s, -5, `The crown collector took ${take} coin and audited the granary.`);
        soc().record('trade', `${s.name} paid ${take} coin in crown tax.`, { loc: s.id }); if (!F.turn(p, d.at!)) F.finish(p);
      },
      talk: (p, a, d) => [{ text: 'Is it a lot of money?', act: () => p.gold ? voiced(a, { clergy: 'It belongs to the crown treasury, which is why an armed escort accompanies every ledger.', common: 'It is crown silver, not mine, and that is why the guard watches everyone on the road.' }) : `Not yet. ${nm(p.to)} is next on the assessment roll.` }],
      line: (d, p) => (p.to === d.at ? 'Riding back to the treasury with sealed chests. Keep clear of the escort.' : `${nm(p.to)} owes its quarterly assessment, and I carry the crown writ.`) },

    { id: 'drovers', title: 'drovers', ch: '♉', color: 0xb08050, weight: 1.2,
      start: () => { const t = pair((s) => s.store.food > 30 && s.people.length > 8, (s) => s.gold > 25); if (!t) return null; const M: Actor[] = []; for (let i = 0; i < 2; i++) { const a = F.take(t[0], (q) => ['farmer', 'herder', 'hunter', 'porter'].includes(q.mind!.job) && !M.includes(q)); if (a) M.push(a); } if (!M.length) return null; const n = r.int(7, 14), food = Math.min(t[0].store.food * 0.5, n * 2); t[0].store.food -= food; return F.go(t[0], t[1].id, M, `The ${t[0].name.replace(/^The /, '')} drove`, 'drovers', { n, at: t[0].id }, 'free'); },
      arrive: (p, m, d) => {
        const s = soc().settlements.get(p.to); if (!s) return F.finish(p); F.tell(p, s, 'A drover'); d.stay = undefined;
        if (p.to === d.at) { s.gold += p.gold; p.gold = 0; for (const a of m) if (a.mind) a.mind.gold += 3; return F.finish(p); }
        const head = d.n ?? 0, pay = Math.round(Math.min(s.gold * 0.5, head * 4)); s.gold -= pay; s.store.food += head * 2.5; p.gold += pay; d.n = 0;
        soc().record('trade', `Drovers from ${nm(d.at!)} sold ${head} head of cattle at ${s.name} for ${pay} coin.`, { loc: s.id });
        if (d.walk && F.near(p, 60)) { const fee = 10 + head * 2; g.hero.gold += fee; g.toast(`${one(m[0])} pays you ${fee} coin for guarding the drove.`); }
        if (!F.turn(p, d.at!)) F.finish(p);
      },
      talk: (p, a, d) => (d.n ? [{ text: 'How is the herd?', act: () => `${d.n} head. ${toneOf(a) === 'wary' ? 'I count them at every bend when the brush gets thick.' : 'Keeps us busy keeping them out of ditches.'}` }, ...(d.walk ? [] : [{ text: 'I will walk with you.', act: () => { d.walk = g.day; return `Watch the wooded side for wolves. Bring us safely into ${nm(p.to)} and we will pay you fairly.`; } }])] : []),
      line: (d, p) => (d.n ? `Driving ${d.n} head to ${nm(p.to)}. Wolves have been shadowing the ridge.` : 'Herd sold cleanly. Heading home with coin tucked in our boots.') },

    { id: 'surveyor', title: 'the surveyor', ch: '△', color: 0x80b8d0, weight: 0.7,
      start: () => { const t = pair((s) => s.people.length > 15, (s) => s.people.length > 6); if (!t) return null; const c = F.stranger(t[0], 'scribe', 'surveyor'), G = F.take(t[0], (a) => a.mind!.job === 'guard' || a.mind!.job === 'hunter'); return F.go(t[0], t[1].id, G ? [c, G] : [c], 'The surveyor', 'surveyor', { n: 0 }); },
      arrive: (p, m, d) => { const s = soc().settlements.get(p.to); if (!s) return F.finish(p); F.tell(p, s, 'The surveyor'); const note = W.survey(p.to); soc().record('found', `The surveyor updated the road charts around ${s.name}.${note ? ' ' + note : ''}`, { loc: s.id }); d.n = (d.n ?? 0) + 1; const next = toSomewhere(s, p.from); if (d.n < 3 && next && F.turn(p, next.id)) return; F.finish(p); },
      talk: (p, a) => [{ text: 'What have you measured?', act: () => { const n = Math.round(W.wolves(a.x, a.z)); return `District tally: ${n < 2 ? 'few wolves along the track' : n < 5 ? `roughly ${n} wolves ranging the woods` : `${n} hungry wolves nearby; travel armed and in pairs`}. I also charted an unmarked drainage ditch.`; } }],
      line: (_d, p) => `Measuring road distances to ${nm(p.to)}. Watch where you step around the survey cord.` },

    { id: 'judge', title: 'the wandering judge', ch: '⚖', color: 0xc8c8e0, weight: 0.8,
      start: () => { const worst = F.towns((s) => s.faction !== 'chain' && s.faction !== 'crows').sort((a, b) => b.unrest - a.unrest)[0], t = worst && toSomewhere(worst, ''); if (!t) return null; const J = F.stranger(t, 'priest', 'judge', ['I hear both sides in full, then rule by the charter.']); J.look.robe = true; const G = F.stranger(t, 'guard'); return F.go(t, worst.id, [J, G], 'The wandering judge', 'judge', { n: 0 }); },
      arrive: (p, m, d) => {
        const s = soc().settlements.get(p.to); if (!s) return F.finish(p); F.tell(p, s, 'The judge'); s.unrest = clamp(s.unrest - 10, 0, 100);
        const P = s.people.map(A).filter((a): a is Actor => !!a?.mind); let said = `The circuit judge held court at ${s.name}. ${r.pick(['A boundary marker was reset.', 'Three small claims were settled cleanly.', 'Two brawlers were fined and bound to keep the peace.', 'An old debt was structured into quarterly payments.'])}`;
        for (const a of P) { const b = P.find((q) => q !== a && soc().feud(a.mind!.house, q.mind!.house)); if (b && r.chance(0.3)) { soc().endFeud(a.mind!.house, b.mind!.house); said = `The judge at ${s.name} brokered a signed truce between ${a.mind!.house} and ${b.mind!.house}.`; break; } }
        soc().record('life', said, { loc: s.id }); d.n = (d.n ?? 0) + 1; const next = F.towns((q) => q.id !== s.id && q.faction !== 'chain' && q.faction !== 'crows').sort((a, b) => b.unrest - a.unrest)[0]; if (d.n < 3 && next && F.turn(p, next.id)) return; F.finish(p);
      },
      talk: (p, a) => { const owed = Object.entries(soc().repute.bounty).find(([, n]) => n > 0); return owed && g.hero.gold >= owed[1] ? [{ text: `There is a price on me. (${owed[1]} coin)`, act: () => (soc().repute.settle(owed[0]) ? 'Settled. I have entered your fine as paid in the circuit roll.' : 'You lack the coin to clear that bounty.') }] : []; },
      line: (_d, p) => `Heading to ${nm(p.to)} to hold circuit court over an old dispute.` },

    { id: 'refugees', title: 'people with everything on their backs', ch: '⌂', color: 0xd08060, weight: 2,
      start: () => {
        const bad = [...soc().settlements.values()].filter((s) => s.people.length > 4 && soc().reachable(s.id) && (s.lastRaid >= g.day - 2 && s.lastRaid > 0 || s.store.food < s.people.length * 0.4 || s.unrest > 75))[0]; if (!bad) return null; const to = soc().refuge(bad.x, bad.z, bad.id); if (!to) return null;
        const M: Actor[] = []; for (let i = 0; i < 4; i++) { const a = F.take(bad, (q) => !M.includes(q) && q.mind!.wander + (1 - q.mind!.brave) > 0.5); if (a) M.push(a); } if (!M.length) return null; const why = bad.store.food < bad.people.length * 0.4 ? 'hunger' : bad.lastRaid >= g.day - 2 ? 'raid' : 'trouble'; return F.go(bad, to.id, M, `People from ${bad.name}`, 'refugees', { text: why, at: bad.id });
      },
      arrive: (p, m, d) => { const s = soc().settlements.get(p.to); if (!s) return F.finish(p); F.tell(p, s, 'One of the people from away'); const P = [...m]; F.finish(p); for (const a of P) { L().moveTo(a, s.id, null, true); soc().remember(a, `We fled ${nm(d.at!)} with only what we could carry on our backs.`); } soc().record('life', `${P.length === 1 ? P[0].name : `${P.length} townsfolk`} arrived in ${s.name} from ${nm(d.at!)} seeking shelter.`, { loc: s.id, big: d.helped ? true : false }); },
      talk: (_p, a, d) => [{ text: 'What happened?', act: () => d.text === 'hunger'
        ? voiced(a, { noble: `The granaries in ${nm(d.at!)} are exhausted. Even my household had to abandon the estate.`, merchant: `No grain moved into ${nm(d.at!)} for weeks. Trade stopped completely, so I packed what I could.`, common: `Nothing grew and nothing came up the road. Folks in ${nm(d.at!)} are down to eating seed corn.` })
        : d.text === 'raid'
          ? voiced(a, { noble: `Raiders struck ${nm(d.at!)} after dark without warning. We escaped before the gate gave way.`, common: `Raiders hit ${nm(d.at!)} in the night. I grabbed my pack and ran before they torched the lane.` })
          : `Factions in ${nm(d.at!)} came to blows in the square, and staying meant taking a blade.` }],
      line: (_d, p) => `Walking toward ${nm(p.to)}. Word is there is work and spare shelter there.` },

    { id: 'debt', title: 'a creditor and a large friend', ch: '¤', color: 0xc06060, weight: 0.8,
      start: () => {
        for (const s of r.shuffle(F.towns())) for (const i of s.people) { const a = g.byId(i); if (!a?.mind) continue; for (const [k, v] of Object.entries(a.mind.debts)) { const b = A(Number(k)); if (v < 6 || !F.free(b) || b!.mind!.home === s.id) continue; const home = soc().settlements.get(b!.mind!.home); if (!home) continue; L().shake(b!); const heavy = F.stranger(home, 'warrior'); return F.go(home, s.id, [b!, heavy], `${one(b!)}, about the money`, 'debt', { who: [a.id, b!.id], n: Math.round(v), at: home.id }); } } return null;
      },
      arrive: (p, m, d) => {
        const debtor = A(d.who![0]), c = A(d.who![1]); if (p.to === d.at || !debtor?.mind || !c?.mind) return F.finish(p); const s = soc().settlements.get(p.to); if (s) F.tell(p, s, 'A man about money');
        const owed = debtor.mind.debts[c.id] ?? 0, pay = Math.min(owed, debtor.mind.gold); debtor.mind.gold -= pay; c.mind.gold += pay; if (owed - pay < 1) delete debtor.mind.debts[c.id]; else debtor.mind.debts[c.id] = owed - pay;
        if (owed - pay >= 1) { L().bind(c, debtor, -18); soc().remember(debtor, `${one(c)} came to collect with hired muscle standing in my doorway.`); }
        if (owed > 0) soc().record('trade', owed - pay < 1 ? `${debtor.name} repaid ${c.name} in full and took a signed receipt.` : `${c.name} collected ${Math.round(pay)} coin of a ${Math.round(owed)} coin debt from ${debtor.name}.`, { loc: p.to });
        if (!F.turn(p, d.at!)) F.finish(p);
      },
      talk: (p, a, d) => { const debtor = A(d.who![0]), c = A(d.who![1]), owed = Math.ceil(debtor?.mind?.debts[c?.id ?? 0] ?? 0); return owed && debtor && c && g.hero.gold >= owed ? [{ text: `I will pay what ${one(debtor)} owes. (${owed} coin)`, act: () => { g.hero.gold -= owed; c.mind!.gold += owed; delete debtor.mind!.debts[c.id]; debtor.mind!.opinion = clamp(debtor.mind!.opinion + 35, -100, 100); soc().remember(debtor, 'A stranger paid off what I owed.'); if (!F.turn(p, d.at!)) F.finish(p); return socialClass(a) === 'merchant' ? 'Coin is coin. The ledger is squared.' : 'Settled then. My escort can relax.'; } }] : []; },
      line: (d, p) => { const q = A(d.who![0]); return p.to === d.at ? 'Heading home. Collected what we could.' : `${q ? one(q) : 'Somebody'} in ${nm(p.to)} owes me ${d.n} coin, and payment is overdue.`; } },

    { id: 'tinker', title: 'the tinker', ch: '☼', color: 0xe0a040, weight: 1.1,
      start: () => { const t = pair(); if (!t) return null; const a = F.stranger(t[0], 'merchant', 'tinker'); a.mind!.shop = 'general'; a.mind!.gold = 90; a.look.pack = true; a.look.hat = 'brim'; return F.go(t[0], t[1].id, [a], 'The tinker', 'tinker', { n: 0 }); },
      arrive: (p, m, d) => { const s = soc().settlements.get(p.to); if (!s) return F.finish(p); F.tell(p, s, 'The tinker'); joy(s, 2); if (s.store.ore > 3) s.store.ore -= 1; s.store.arms += 0.5; d.n = (d.n ?? 0) + 1; d.at = s.id; const next = toSomewhere(s, p.from); if (d.n < 4 && next && F.turn(p, next.id)) return; F.finish(p); },
      talk: (_p, a, d) => [{ text: 'Heard anything?', act: () => (d.news.length ? `${r.pick(d.news)} Heard it from a carter along the ridge.` : soc().gossip(a)) }, { text: 'What do they say about me?', act: () => { const q = soc().repute.deeds.filter((x) => d.deeds.includes(x.id)).pop(); return q ? `Folks say a traveller in a red coat ${q.text}.` : 'Nothing yet. Keep your nose clean and folks leave you be.'; } }],
      line: (_d, p) => `Pots, needles, iron rivets, and fresh gossip. ${nm(p.to)} always buys one or the other.` },

    { id: 'lovers', title: 'two people walking very fast', ch: '♡', color: 0xf090a0, weight: 0.7,
      start: () => {
        for (const s of r.shuffle(F.towns((q) => q.people.length > 6))) { const P = F.residents(s, (a) => !a.mind!.spouse && a.mind!.age >= 17 && a.mind!.age < 45); for (const a of P) { const b = P.find((q) => q !== a && !L().family(a, q) && L().bond(a, q.id) >= 45 && L().bond(q, a.id) >= 45); if (!b) continue; const to = toSomewhere(s, ''); if (!to) return null; L().shake(a); L().shake(b); return F.go(s, to.id, [a, b], `${one(a)} and ${one(b)}`, 'lovers', { who: [a.id, b.id], at: s.id }); } } return null;
      },
      arrive: (p, m, d) => {
        const s = soc().settlements.get(p.to), a = A(d.who![0]), b = A(d.who![1]); F.finish(p); if (!s || !a?.mind || !b?.mind || a.mind.spouse || b.mind.spouse) return;
        a.mind.spouse = b.id; b.mind.spouse = a.id; a.mind.kin.push(b.id); b.mind.kin.push(a.id); a.mind.joy = b.mind.joy = 70; L().moveTo(a, s.id, null, true); b.mind.bed = a.mind.bed; L().moveTo(b, s.id, null, true);
        soc().record('life', `${a.name} and ${b.name} eloped from ${nm(d.at!)} and wed at ${s.name}.`, { loc: s.id, big: true });
      },
      talk: (p, a, d) => (d.met ? [] : [{ text: 'Somebody will be missing you.', act: () => { d.met = 1; return byTone(a, { warm: `Our families in ${nm(d.at!)} had other matches planned. Tell them we are safe and happy.`, blunt: `They will miss our labour more than our company. Tell ${nm(d.at!)} we are well.`, sly: `Let them look for us in the wrong direction. Tell them we are settled and fine.`, wary: `Don't tell ${nm(d.at!)} which road we took. Just say we are safe.` }); } }, { text: 'Here. Start somewhere. (20 coin)', act: () => { if (g.hero.gold < 20) return 'Kind offer, though you are short of twenty coin.'; g.hero.gold -= 20; d.met = 1; for (const i of p.members) { const q = A(i); if (q?.mind) { q.mind.gold += 10; q.mind.opinion = clamp(q.mind.opinion + 40, -100, 100); soc().remember(q, 'A stranger on the road gave us twenty coin to start our home.'); } } return 'Thank you from both of us. That buys our first roof and seed.'; } }]),
      line: (_d, p) => `Headed to ${nm(p.to)} on urgent personal business. Please do not delay us.` },

    { id: 'doctor', title: 'the doctor', ch: '✚', color: 0x70e090, weight: 1,
      start: () => { const ill = F.towns().map((s) => [s, s.people.reduce((n, i) => n + ((g.byId(i)?.mind?.ill ?? 0) > 0 ? 1 : 0), 0)] as const).sort((a, b) => b[1] - a[1])[0]; if (!ill || !ill[1]) return null; const from = toSomewhere(ill[0], ''); if (!from) return null; return F.go(from, ill[0].id, [F.stranger(from, 'alchemist', 'doctor', ['Step clear unless you are bleeding or feverish.'])], 'The doctor', 'doctor', { n: ill[1] }); },
      arrive: (p, m, d) => { const s = soc().settlements.get(p.to); if (!s) return F.finish(p); F.tell(p, s, 'The doctor'); let n = 0; for (const i of s.people) { const a = g.byId(i); if (a?.mind && a.mind.ill > 0 && r.chance(d.helped ? 0.95 : 0.6)) { a.mind.ill = 0; n++; soc().remember(a, 'The travelling physician broke my fever with bitter draughts.'); const pay = Math.min(a.mind.gold, 4); a.mind.gold -= pay; p.gold += pay; } } if (n) soc().record('life', `The travelling physician reached ${s.name} and cured ${n === 1 ? 'one patient' : n + ' patients'}.`, { loc: s.id }); F.finish(p); },
      talk: (_p, _a, d) => (g.hero.bag.some((i) => i.id === 'herb') && !d.helped ? [{ text: 'You could use these herbs.', act: () => { g.hero.take('herb', 1); d.helped = 1; return 'Fresh root saves me half a day of boiling bark. Much obliged.'; } }] : []),
      line: (d, p) => `${d.n} sick in ${nm(p.to)} by last word. I cannot spare time to talk.` },

    { id: 'prophet', title: 'a holy man', ch: '☀', color: 0xf0f0a0, weight: 0.7,
      start: () => { const t = pair((s) => s.people.length > 4, (s) => s.people.length > 6); if (!t) return null; const a = F.stranger(t[0], 'priest', 'prophet', ['The Ninth Tide approaches. Cleanse your purse and your soul.']); a.look.robe = true; a.look.cloth = 0xe8e4d8; return F.go(t[0], t[1].id, [a], 'Brother Ambrel of the Ninth Tide', 'prophet', { n: 0 }); },
      arrive: (p, m, d) => {
        const s = soc().settlements.get(p.to); if (!s) return F.finish(p); F.tell(p, s, 'The holy man'); const out = r.chance(d.flag ? 1 : 0.22 + (d.n ?? 0) * 0.14);
        if (out) { soc().record('life', `${s.name} chased Brother Ambrel out through the town gate.`, { loc: s.id }); p.gold = Math.round(p.gold * 0.3); }
        else { let took = 0; for (const i of s.people) { const a = g.byId(i); if (a?.mind && a.mind.piety > 0.55 && a.mind.gold > 4) { const c = a.mind.gold * 0.2; a.mind.gold -= c; took += c; a.mind.faith = clamp(a.mind.faith + 0.2, 0, 1); } } p.gold += took; if (took > 2) soc().record('life', `Brother Ambrel preached at ${s.name} and collected ${Math.round(took)} coin in offerings.`, { loc: s.id }); }
        d.n = (d.n ?? 0) + 1; const next = toSomewhere(s, p.from); if (!out && d.n < 3 && next && F.turn(p, next.id)) return; F.finish(p);
      },
      talk: (p, a, d) => (d.flag ? [] : [{ text: 'A blessing, then. (8 coin)', act: () => { if (g.hero.gold < 8) return 'Offerings begin at eight silver coins.'; g.hero.gold -= 8; p.gold += 8; return 'Walk in grace, traveller. Your coin serves the sanctuary.'; } }, { text: 'Your halo is coming off on your hands.', act: () => { d.flag = 1; a.mind!.opinion = clamp(a.mind!.opinion - 40, -100, 100); soc().repute.did('kept', 'exposed Brother Ambrel as a fraud', { x: a.x, z: a.z }); return 'That is sacred ochre, not cheap gilt! Stand clear and mind your tongue!'; } }]),
      line: (_d, p) => `${nm(p.to)} hungers for guidance, and my sermon is ready.` },

    { id: 'funeral', title: 'a funeral going home', ch: '†', color: 0xa0a0b0, weight: 0, start: () => null,
      arrive: (p, m, d) => { const s = soc().settlements.get(p.to); if (!s) return F.finish(p); if (p.to !== d.at) { F.tell(p, s, 'The one with the coffin'); W.grave(s.id, d.text ?? 'somebody', m[0] ? m[0].name : 'kin'); for (const a of m) if (a.mind) { a.mind.joy = clamp(a.mind.joy + 14, -100, 100); soc().remember(a, `Brought ${d.text} home to ${s.name} for proper burial.`); } soc().record('life', `${d.text} was brought home to ${s.name} and buried there.`, { loc: s.id }); if (F.turn(p, d.at!)) return; } F.finish(p); },
      talk: (_p, a, d) => (d.met ? [] : [{ text: 'I am sorry.', act: () => { d.met = 1; a.mind!.opinion = clamp(a.mind!.opinion + 10, -100, 100); return `Thank you. It has been a long road bringing ${d.text} home.`; } }]),
      line: (d, p) => (p.to === d.at ? 'Heading home now. The cart is empty.' : `Carrying ${d.text} home to ${nm(p.to)} to be buried among kin.`) },
  ];
  return K;
}

/** somebody died a long way from the rest of their family, or near enough: they are taken home */
export function funeral(F: Folk, dead: { name: string; town: string; kin: number[] }) {
  const g = F.g; for (const id of dead.kin) { const a = g.byId(id); if (!F.free(a) || a.mind!.home === dead.town) continue; const s = g.soc.settlements.get(dead.town); if (!s || !g.soc.reachable(s.id)) return false; const home = g.soc.settlements.get(a.mind!.home); if (!home) continue; g.soc.life.shake(a); const bearer = F.stranger(home, 'porter'); return !!F.go(home, s.id, [a, bearer], `A funeral for ${dead.name}`, 'funeral', { text: dead.name, at: home.id }); } return false;
}
