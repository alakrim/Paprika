// Eight troubles. Every one of them is about something the school believes, and what it costs to go on believing it.
// Nobody here is a villain for long.
import { clamp, hypot2 } from '../core/math';
import { shortName } from '../game/data';
import { makeCreature, type Actor } from '../sim/actor';
import { Rng } from '../core/math';
import { facet, value } from '../sim/psyche';
import { byTone, voiced } from '../sim/register';
import { choose, handle, speak, watch, type Ctx, type Line, type Pos, type Step } from './quests';
import { orgId } from './core';
import { artsOf } from './arts';

const night = (h: number) => h >= 20 || h < 5;
const best = (L: Actor[], f: (a: Actor) => number) => [...L].sort((a, b) => f(b) - f(a))[0] ?? null;
const member = (f: (a: Actor) => number, not: string[] = []) => (c: Ctx) => best(c.spare().filter((a) => !not.some((k) => c.q.r[k] === a.id)), f);
const resident = (loc: (c: Ctx) => string, f: (a: Actor) => number, ok: (a: Actor) => boolean = () => true) => (c: Ctx) => best(c.folk(loc(c), ok), f) ?? best(c.folk('brackenford'), f);
/** the school's own town, for people who are part of the story but not of the school */
const town = (c: Ctx) => c.C.where(c.sid).loc;
/** put somebody somewhere and keep them there */
const stay = (c: Ctx, a: Actor, p: Pos) => { if (!a.companion && !a.party && (!a.active || hypot2(a.x - p.x, a.z - p.z) > 3)) c.bring(a, p.x, p.z); };
/** they give you what they have not given anybody */
const gift = (c: Ctx, k: number) => { const own = artsOf(c.sid), A = own.filter((a) => !c.g.hero.rank(a.id)); const art = A[Math.min(k, A.length - 1)]; if (art && c.g.hero.teach(art.id)) c.g.toast(`You have been taught ${art.name}.`); };

/** things with teeth, where the story needs them */
const pack = (c: Ctx, kind: string, n: number, p: Pos) => { const r = new Rng(c.g.day * 31 + n), R = c.g.over; return Array.from({ length: n }, (_, i) => { const a = makeCreature(kind, clamp(c.g.hero.level, 2, 9), r); a.x = a.hx = p.x + Math.cos(i * 2.1) * 3; a.z = a.hz = p.z + Math.sin(i * 2.1) * 3; a.y = R.floor(a.x, a.z, R.h(a.x, a.z) + 2); c.g.add(a); return a.id; }); };

/** a lesson fought properly: they come at you, and it stops before anybody dies of it */
function spar(role: string, goal: (c: Ctx) => string, ask: string, reply: string, done: (c: Ctx, clean: boolean) => string): Step {
  return {
    goal: (c) => (c.f.spar ? (c.f.hits < 2 ? `Let ${c.name(role)} strike first. Do nothing until it has landed.` : `Now. Put ${c.name(role)} down without killing.`) : goal(c)), at: (c) => c.pos(role),
    talk: (c, a) => (!c.f.spar && c.who(role) === a ? [{ text: ask, act: () => { const p = c.p; c.f.spar = 1; c.f.hits = 0; c.f.first = 0; c.f.was = p.hp; c.f.his = a.hp; a.provoked.add(p.id); p.provoked.add(a.id); a.target = p; if (a.mind) a.mind.brave = Math.max(a.mind.brave, 0.95); a.say(reply, 3); return reply; } }] : []),
    tick: (c) => {
      if (!c.f.spar) return; const a = c.who(role)!, p = c.p, end = (clean: boolean | null) => { c.f.spar = 0; a.provoked.delete(p.id); a.target = null; a.stun = 0; a.hp = Math.max(a.hp, a.maxHp * 0.6); a.calm = 8; a.hitDone = true; if (clean === null) return; const t = done(c, clean); if (t) a.say(t, 5); c.next(); };
      if (p.hp < c.f.was - 0.5 && a.lastHit !== p) c.f.hits++;
      if (a.hp < c.f.his - 0.5 && a.lastHit === p && c.f.hits < 1) c.f.first = 1;
      c.f.was = p.hp; c.f.his = a.hp; a.target = p; a.provoked.add(p.id);
      if (!c.near(a, 34) || p.hp <= 0) { end(null); c.g.news('The bout is off. Ask again.'); return; }
      if (a.hp < a.maxHp * 0.45 || a.downed) end(!c.f.first);
    },
  };
}

export const LINES: Line[] = [
  // ================================================================== the Palimpsest
  {
    sid: 'pal', name: 'The Scraped Page', gold: 60, xp: 260, tier: 2,
    roles: {
      lost: member((a) => (a.mind!.kin.length ? 2 : 0) + (a.mind!.spouse ? 2 : 0) + value(a, 'care')),
      kin: (c) => { const m = c.who('lost')?.mind; const k = m && [m.spouse, ...m.kids, ...m.parents, ...m.kin].map((i) => c.g.byId(i)).find((a) => !!a && a.alive && !!a.mind && !a.mind.babe && a.mind.job !== 'child'); return k ?? resident(town, (a) => facet(a, 'tender'))(c); },
      doubter: member((a) => value(a, 'truth') + facet(a, 'bold')),
    },
    trouble: (c) => `The current ledger enters ${c.name('lost')} as having no living kin, and ${c.name('lost')} assents peacefully. Yet last month's roll recorded a close bond. Speak quietly with ${c.name('lost')} and observe what the ink omitted.`,
    steps: [
      speak('lost', (c) => `Speak with ${c.name('lost')}, who says there is nobody`, () => 'Is there nobody waiting for you?', () => 'No one at all, which brings relief. Yet I keep buying loaves for two, and this morning I found a scraped page beneath my cot worn thin enough to read lamplight through. I left it beside the ink pool rather than keep it indoors.'),
      watch((c) => c.place(-11, -9), 9, 9, () => 'Watch the ink pool at the Palimpsest after dark. Somebody has been washing pages', (c) => { const d = c.who('doubter'); if (d) { stay(c, d, c.place(-10, -9)); d.say('Not this leaf. I cannot wash this one.', 5); } return `${c.name('doubter')} holds a scraped leaf above the black pool for a long moment, then tucks it back inside a sleeve.`; }, night),
      speak('doubter', (c) => `Ask ${c.name('doubter')} what was on the page`, () => 'You did not wash it.', (c) => `${c.name('lost')} came to the Keeper weeping and begged to spend an entire bond of kinship on a minor working. The Keeper consented and ordered me to wash the backup leaf. Read the lines yourself, then carry it to ${c.full('kin')} and tell me what justice demands.`, (c) => c.remember('doubter', 'I refused to wash the page.')),
      speak('kin', (c) => `Carry the page to ${c.full('kin')} of ${c.townOf('kin')}`, () => 'I have something of yours. It is about you.', (c) => {
        const a = c.who('kin')!;
        return voiced(a, {
          noble: `That is ${c.name('lost')}'s hand. We endured a bitter winter together, and I spoke words I cannot recall without shame. If they wish me erased, do not falsify pardon.`,
          clergy: `I know ${c.name('lost')}'s script. We passed a cruel winter together, and my own harsh words stand written here cleanly. Judge honestly what should be restored.`,
          common: `That's ${c.name('lost')}'s handwriting. We had a hard winter together, and I said things I wish I could take back. Do what you think is right, and don't lie to soften it.`,
        });
      }, (c) => c.remember('kin', 'A stranger brought me a page about the hard winter.')),
      choose('head', (c) => `Return to ${c.name('head')} and decide what becomes of the page`, () => [
        { text: 'Read it back into them. It was not yours to keep from them.', reply: 'The margin records my consent, and now it shall record my error. Stand witness while I read the memory back into their keeping.', act: (c) => { const a = c.who('lost')!, k = c.who('kin'); if (k) c.L.bind(a, k, 55); a.mind!.joy -= 18; c.remember('lost', 'I have the winter back. All of it.'); c.remember('kin', 'They remember me.'); c.like('kin', 30); c.like('doubter', 15); c.standing(4); c.tell(`${a.name} received the erased memory back and returned home weeping.`, { k: 'mercy', good: 0.6, who: a }); c.finish('restored'); } },
        { text: 'Let them be. They asked for it with their eyes open.', reply: 'Indeed. The ledger notes a voluntary surrender. Take this art for your discretion; it reads the heaviest day straight off a living body.', act: (c) => { c.remember('kin', 'They will not be remembering me.'); const a = c.who('lost')!, k = c.who('kin'); if (k) delete a.mind!.bonds[k.id]; c.standing(1); c.like('head', 20); gift(c, 2); c.tell(`${c.o.name} retained the erasure and washed the copy cleanly.`, { good: -0.2 }); c.finish('kept'); } },
        { text: 'Read the whole ledger aloud. What else have you been asked to wash?', reply: 'I suspected someone would eventually demand a full reading. Very well. Sit and hear every column.', act: (c) => { const d = c.who('doubter')!, h = c.who('head')!; c.soc.orgs.lead(c.o, d, false); c.o.ranks[h.id] = 0; c.L.bind(h, d, -30); c.standing(-12); const lose = c.C.members('pal').filter((a) => a !== d && a !== h && value(a, 'truth') < 0.4)[0]; if (lose) c.soc.orgs.leave(c.o, lose, 'Some things were read out.'); c.tell(`The private ledgers of ${c.o.name} were read aloud. ${h.name} stepped down, and ${d.name} took the margin.`, { k: 'expelled', big: true, who: d, to: h }); c.finish('published'); } },
      ]),
    ],
  },

  // ================================================================== the Raincount
  {
    sid: 'rain', name: 'Sixteen Days Owing', gold: 110, xp: 280, tier: 2,
    roles: {
      junior: member((a) => facet(a, 'honest') + facet(a, 'fair') + value(a, 'care')),
      elder: (c) => { const s = c.C.town(c.C.ss('rain').lender ?? 'brackenford'); const r = s && c.g.byId(s.ruler); return r?.alive && r.mind ? r : resident((c) => c.C.ss('rain').lender ?? 'brackenford', (a) => a.mind!.age)(c); },
      farmer: resident((c) => c.C.ss('rain').lender ?? 'brackenford', (a) => (a.mind!.job === 'farmer' ? 2 : 0) + facet(a, 'bold')),
    },
    trouble: (c) => `Our account with ${c.townOf('elder')} shows sixteen days of rain due on quarter day. I have drafted a tidy extension. Present it to ${c.full('elder')} for signature, and settle the paper before talk turns to crops.`,
    steps: [
      speak('elder', (c) => `Carry the extension to ${c.full('elder')} at ${c.townOf('elder')}`, () => 'The Raincount asks for more time.', (c) => {
        const e = c.who('elder')!;
        return voiced(e, {
          noble: `Sixteen days overdue. I signed the earlier notes during a wet spring, yet I will sign nothing more until you inspect ${c.name('farmer')}'s field yourself.`,
          common: `Sixteen days owing, and they want more grace? Go stand in ${c.name('farmer')}'s field first and see what their credit bought us.`,
        });
      }),
      speak('farmer', (c) => `Look at ${c.full('farmer')}'s field`, () => 'Show me the field.', (c) => {
        const f = c.who('farmer')!;
        return byTone(f, {
          warm: 'Look at that baked clay. Beans used to sprout ankle deep here, and now the dust blows right across the furrows.',
          blunt: 'Walk across it yourself. Used to be boggy enough to bog a cart, and now it rings like brick under your heels.',
          sly: 'Those clerks up the hill claim the books are balanced. Tell them to try boiling ledger ink for supper.',
          wary: 'Not a drop since spring, while the clouds pass straight up toward their masts every week.',
        });
      }, (c) => c.remember('farmer', 'Somebody from the hill finally came to look at the field.')),
      speak('junior', (c) => `Back at Raincount, ask ${c.name('junior')} about the accounts`, () => 'Sixteen days. Is that the figure?', (c) => `Keep your voice low. Sixteen is the Comptroller's public figure. I tally a true book in chalk under the third cistern: thirty one days owed, and ${c.name('head')} has been selling half of it onward to a paying vineyard. Look under the tank yourself.`),
      handle((c) => c.place(14, -3), 'Read under the third tank', () => 'Find the second account, chalked under the third tank at Raincount', (c) => `Neat chalk tallies beneath the third cistern: Drawn from ${c.townOf('elder')}, thirty one days. Returned, none. Sold on for silver, fifteen.`),
      choose('head', (c) => `Put it to ${c.name('head')}, or take it to ${c.full('elder')}`, () => [
        { text: 'Pay it back. All thirty one. Now.', reply: 'Every drop at once? That drains our reserves and ruins the quarter. Clear back from the masts before the squall breaks.', act: (c) => { c.C.ss('rain').debt = 0; const s = c.C.town(c.C.ss('rain').lender!); if (s) { s.store.food += 160; s.unrest = Math.max(0, s.unrest - 20); } c.standing(10, -c.o.coin); c.like('farmer', 50); c.like('elder', 30); c.like('junior', 25); if (c.g.realm.id === 'over') { c.g.weather.tr = 0.7; c.g.weather.tc = 1; c.g.weather.hold = 90; } c.tell(`Rain fell over ${s?.name ?? 'the valley'} for a full day as the Raincount squared its books.`, { kind: 'wonder', k: 'repaid', good: 0.8, big: true }); c.finish('repaid'); } },
        { text: 'Keep it. A note is a note. I want my share.', reply: 'Finally, a factor who respects settled contracts. Take forty crowns and an art we reserve for discreet brokers.', act: (c) => { c.g.hero.gold += 40; const s = c.C.town(c.C.ss('rain').lender!); if (s) { s.store.food *= 0.5; s.unrest += 18; } c.standing(-4, 90); c.like('farmer', -40); c.like('junior', -30); gift(c, 2); const j = c.who('junior'); if (j) c.soc.orgs.leave(c.o, j, 'The second book went with them.'); c.tell(`The Raincount rolled over its rain debt while ${s?.name ?? 'the lender'} parched.`, { k: 'greed', good: -0.6 }); c.finish('kept'); } },
      ]),
    ],
  },

  // ================================================================== the Cold Hearth
  {
    sid: 'cold', name: 'Nobody Sleeps Alone', gold: 50, xp: 250, tier: 2,
    roles: {
      patient: member((a) => facet(a, 'tender') - facet(a, 'bold')),
      apart: member((a) => (1 - facet(a, 'social')) + (1 - facet(a, 'forgive')), ['patient']),
    },
    trouble: (c) => `${c.name('patient')} woke with two frostbitten toes. Under our roof that only happens when someone leaves the row or hoards warmth alone. Everyone insists the bench was full. Keep watch tonight and see who slips away.`,
    steps: [
      watch((c) => c.place(), 12, 10, () => 'Sit up at the Cold Hearth after dark and see who leaves the row', (c) => { const a = c.who('apart'); if (a) { stay(c, a, c.place(7, 5)); a.say('Just catching breath outside. Go back to sleep.', 5); } return `Past midnight ${c.name('apart')} slips out of the row, lays a bundled cloak in their place, and sits alone beside the cold yard pit.`; }, night),
      handle((c) => c.place(-2, 1), 'Look at the bedroll', () => 'Look at the place beside the sleeper who froze', () => 'Beneath the blanket lies a rolled wool cloak weighted with a boot. Hoarfrost spreads straight across the gap to the neighbouring pallet.'),
      choose('apart', (c) => `Speak with ${c.name('apart')}`, () => [
        { text: 'You left a cloak in your place. Why?', reply: 'When I sleep in the row after a cold working, I drain warmth faster than I give it back. Sitting outside hurts nobody except me.', act: (c) => { c.f.told = 1; c.next(); } },
        { text: 'You nearly cost somebody their foot.', reply: 'I know the risk, and I have been trying to spare the others by taking the frost outside.', act: (c) => { c.like('apart', -10); c.f.told = 1; c.next(); } },
      ]),
      choose('head', (c) => `Tell ${c.name('head')}, and say what should be done`, () => [
        { text: 'Put them in the middle, between the two warmest. Let them take from two.', reply: 'We should have arranged the row that way in autumn. I will take one side tonight. Light the yard fire before you go, we have let it stay cold too long.', act: (c) => { c.f.way = 'kept'; c.next(); } },
        { text: 'The rule is the rule. They sleep in the row or they go.', reply: 'The rule exists so nobody freezes alone in a corner. I will tell them to pack their blanket. Light the yard fire so they do not leave in the dark.', act: (c) => { c.f.way = 'out'; c.next(); } },
        { text: 'Give me their place. I run warm.', reply: 'A generous offer, though your bones will ache for a week afterward. Light the yard hearth before we turn in.', act: (c) => { c.f.way = 'mine'; c.next(); } },
      ]),
      handle((c) => c.place(7, 5), 'Relight the hearth', () => 'Lay and light the hearth in the yard of the Cold Hearth', (c) => {
        const a = c.who('apart'), p = c.who('patient'), at = c.place(7, 5); c.g.fx?.explode(at.x, c.g.over.h(at.x, at.z) + 0.4, at.z, 1.5);
        if (c.f.way === 'out') { if (a) { c.soc.orgs.leave(c.o, a, 'They would not lie in the row.'); const t = c.C.org('tar'); if (t && value(a, 'safety') < 0.8) { c.C.join('tar', a, 0); c.tell(`${a.name} left the Cold Hearth and took night guard work with the Tariff.`, { k: 'expelled', who: a }); } else c.tell(`${a.name} was turned out of the Cold Hearth in midwinter.`, { k: 'expelled', good: -0.3, who: a }); c.like('apart', -40); } c.standing(-2); c.like('patient', 15); }
        else if (c.f.way === 'mine') { if (a) { c.like('apart', 45); c.L.bind(a, c.head!, 15); } gift(c, 1); c.standing(6); c.tell('An outsider took a cold berth in the Cold Hearth row to steady the house.', { good: 0.5, k: 'kindness' }); }
        else { if (a && p) { c.L.bind(a, p, 30); a.mind!.joy += 20; } c.like('apart', 25); c.like('patient', 10); c.standing(5); c.tell(`The Cold Hearth reordered its sleeping row around ${a?.name ?? 'the struggling member'}.`, { good: 0.3 }); }
        c.finish(c.f.way);
        return 'Dry kindling catches cleanly on the third strike, and members gather round the warmth.';
      }),
    ],
  },

  // ================================================================== the Orchard of Spent Years
  {
    sid: 'spent', name: 'The Price of a Spring', gold: 70, xp: 270, tier: 2,
    roles: {
      seller: member((a) => -a.mind!.gold + value(a, 'care') * 5),
      buyer: resident(town, (a) => a.mind!.gold),
      heir: member((a) => facet(a, 'diligent') + facet(a, 'fair') + value(a, 'justice'), ['seller']),
    },
    trouble: (c) => `${c.name('seller')} turned grey since midsummer while our orchard beds stayed barren. I can read growth rings well enough to know years are being spent elsewhere. Bring this graft to ${c.name('seller')} and watch closely.`,
    steps: [
      speak('seller', (c) => `Take the graft to ${c.full('seller')} and look at them`, () => 'Eldest sends you this.', (c) => `Set it gently on the bench, my knuckles are stiff today. I have only seen ${c.who('seller')?.mind?.age ?? 30} winters, though I know how I look. My mother needed roof timber, and coin had to come from somewhere. Please do not follow me on market day.`),
      watch((c) => c.pos('buyer'), 8, 6, (c) => `Watch ${c.full('buyer')}, where ${c.name('seller')} goes on market day`, (c) => `${c.full('buyer')} tends winter pear blossoms in every window box and walks with a youthful stride. A heavy coin purse rests beside the sill, smelling faintly of sap.`),
      handle((c) => c.place(6, -5), 'Read the grafting tally', () => 'Find the grafting tally in the orchard shed', (c) => `Beside ${c.name('seller')}'s name runs a neat column of seasons: "${shortName(c.full('buyer'))}, one spring. ${shortName(c.full('buyer'))}, one spring, for the daughter's complexion." Eleven entries, signed in Eldest's own hand.`),
      choose('head', (c) => `Put the tally in front of ${c.name('head')}`, () => [
        { text: 'No more selling. Nobody buys another year here.', reply: 'And the families who leaned on that silver? Still, you speak truly. No more years sold in this orchard. Plant a shoot in the row so we mark the change.', act: (c) => { c.f.way = 'ban'; c.o.creed = { ...c.o.creed, justice: 0.7 }; c.next(); } },
        { text: 'It is their life to sell. But pay them what a spring is worth.', reply: 'No sum matches a year of life, yet trebling the rate will make rich buyers hesitate. Plant a cutting so the rows remember.', act: (c) => { c.f.way = 'price'; c.next(); } },
        { text: 'You wrote every line. Give the chair to somebody who would not have.', reply: 'You are right to hold me to account. I will step aside for a cleaner hand. Plant a fresh graft to date the succession.', act: (c) => { c.f.way = 'heir'; c.next(); } },
      ]),
      handle((c) => c.place(-7, 7), 'Plant the graft', () => 'Plant the graft in the orchard, so there is a date on it', (c) => {
        const s = c.who('seller'), h = c.head, heir = c.who('heir'), b = c.who('buyer');
        if (c.f.way === 'ban') { c.standing(6, -c.o.coin * 0.6); c.like('seller', 25); if (b) b.mind!.opinion = clamp(b.mind!.opinion - 30, -100, 100); if (s) c.L.bind(s, h!, 10); c.tell(`The Orchard ended all sales of spent years, angering ${b?.name ?? 'local patrons'}.`, { good: 0.5, k: 'reform' }); }
        else if (c.f.way === 'price') { c.standing(-3, 80); if (s) { s.mind!.gold += 120; s.mind!.age += 6; } c.like('seller', 10); c.tell('The Orchard raised the price of a spent spring threefold.', { good: -0.1 }); }
        else if (heir && h) { c.soc.orgs.lead(c.o, heir, false); c.L.bind(h, heir, 10); c.standing(3); c.like('seller', 20); c.tell(`${h.name} stepped down as Eldest and passed leadership to ${heir.name}.`, { big: true, k: 'abdication', who: heir, to: h }); }
        const at = c.place(-7, 7); c.g.fx?.sparks(at.x, c.g.over.h(at.x, at.z) + 1, at.z, 30, 0xc8f080, 4); gift(c, 1); c.finish(c.f.way);
        return '';
      }),
    ],
  },

  // ================================================================== the Second Stair
  {
    sid: 'stair', name: 'The Day Nobody Moved', gold: 80, xp: 300, tier: 3,
    roles: {
      survivor: resident(() => 'brackenford', (a) => a.mind!.age + facet(a, 'bold') * 20, (a) => a.mind!.age > 34),
      hot: member((a) => a.mind!.temper + a.mind!.brave + value(a, 'glory')),
    },
    trouble: (c) => `${c.name('hot')} keeps pressing me about Tallow Ford, and my honest answers fail to settle that anger. ${c.full('survivor')} in Brackenford witnessed the burning from the opposite bank. Go hear what the rule cost from their side of the river.`,
    steps: [
      speak('survivor', (c) => `Hear ${c.full('survivor')} of ${c.townOf('survivor')} on Tallow Ford`, () => 'Tell me about Tallow Ford.', (c) => {
        const sv = c.who('survivor')!;
        return voiced(sv, {
          noble: 'Your Lintel stood in the shallows with open hands while raiders with torches walked straight past her to twelve thatched roofs. I do not despise her courage; I despise how calm she remained while families burned.',
          common: "She stood in the shallows waiting to be struck while men with torches walked past her into the village. Twelve houses burned down while we shouted from the bank, and she never once raised her blade.",
        });
      }, (c) => c.remember('survivor', 'I told somebody the full truth about Tallow Ford.')),
      choose('hot', (c) => `Find ${c.name('hot')} and hear them`, () => [
        { text: 'What are you planning?', reply: 'One of the Tariff contractors who held the other bank drinks in Saltmere and brags about it. I will not wait for him to strike first. Stand with me or report me to the Lintel.', act: (c) => { c.f.knows = 1; c.next(); } },
      ]),
      choose('head', (c) => `Decide whether ${c.name('head')} should hear of it`, () => [
        { text: 'Your pupil means to strike first.', reply: 'Thank you for speaking plainly. A command to stop is itself a first blow. Go stand in their path and force them to break their discipline against your guard.', act: (c) => { c.f.told = 1; c.like('hot', -15); c.next(); } },
        { text: 'Ask nothing. Say only that you will look after it.', reply: 'If you keep your own counsel, then hold that threshold yourself without wavering.', act: (c) => { c.f.told = 0; c.like('hot', 15); c.next(); } },
      ]),
      spar('hot', (c) => `Stand in ${c.name('hot')}'s way`, 'Try it on me first.', 'Step aside or draw!', (c, clean) => { c.f.clean = clean ? 1 : 0; return clean ? 'You held your guard through all of that.' : 'You swung first! So much for the Stair.'; }),
      choose('head', (c) => `Return to ${c.name('head')}. The Stair has a rule to think about`, (c) => [
        { text: 'Teach it differently. Waiting is for blows meant for you. Not for blows meant for somebody behind you.', reply: 'Two centuries of habit, and an outsider finally sets the distinction straight. Raise a stone at the foot of the stair inscribed with the twelve lost houses.', act: (c) => { c.f.way = 'mend'; c.o.creed = { ...c.o.creed, care: 0.8 }; c.next(); } },
        { text: 'The rule holds. It is the only thing that makes you different from him.', reply: 'So it is. Raise a marker stone at the foot of the stair all the same, so every step upward remembers what restraint cost.', act: (c) => { c.f.way = 'hold'; c.next(); } },
        { text: `${c.name('hot')} held the door better than you did. They should have it.`, show: (c) => c.f.clean === 1, reply: 'I watched the bout. They earned the Lintel honestly. Set the stone together before evening.', act: (c) => { c.f.way = 'pass'; c.next(); } },
      ]),
      handle((c) => c.place(-9, 14), 'Raise the Tallow stone', () => 'Raise a stone for Tallow Ford at the foot of the Second Stair', (c) => {
        const hot = c.who('hot'), head = c.head, sv = c.who('survivor'), rival = c.C.head('tar');
        if (c.f.way === 'pass' && hot && head) { c.soc.orgs.lead(c.o, hot, false); c.tell(`${head.name} yielded the Lintel to ${hot.name}, who proved able to hold guard.`, { big: true, k: 'abdication', who: hot, to: head }); }
        else if (c.f.way === 'mend') c.tell('The Second Stair amended its creed to permit striking first in defence of others, prompting several departures.', { big: true, k: 'creed', good: 0.4 });
        else if (hot && !c.f.clean) c.soc.orgs.leave(c.o, hot, 'They would not wait.');
        else c.tell('The Second Stair upheld its ancient rule and raised a memorial stone for Tallow Ford.', { k: 'creed' });
        if (c.f.way === 'mend') { const gone = c.C.members('stair').find((a) => a !== head && value(a, 'tradition') > 0.75); if (gone) c.soc.orgs.leave(c.o, gone, 'The rule was changed.'); }
        if (c.f.way !== 'hold' && rival && head) { c.L.bind(head, rival, 12); c.o.rivals = c.o.rivals.filter((r) => r !== orgId('tar')); }
        c.like('survivor', 40); if (sv) c.soc.remember(sv, 'The Second Stair raised a stone for Tallow Ford.');
        if (c.g.soc && c.g.realm.id === 'over') { const at = c.place(-9, 14); c.f.stone = 1; c.soc.raise('second-stair', at.x, at.z, 'tallow', (b) => { b.box('darkstone', 0, -0.2, 0, 1.6, 0.5, 1); b.part('box', 'whitestone', 0, 0.2, 0, 1, 2.3, 0.35, { color: 0xc8c0b0 }); b.box('cloth', 0, 1.5, 0.2, 0.8, 0.16, 0.06, { color: 0xa83a2a, solid: false }); }, 6); }
        c.standing(7); gift(c, 2); c.finish(c.f.way);
        return 'Tallow Ford, twelve houses, burned while we stood.';
      }),
    ],
  },

  // ================================================================== the Yoke
  {
    sid: 'yoke', name: 'The Widow\'s Half', gold: 75, xp: 270, tier: 2,
    roles: {
      widow: member((a) => (a.mind!.spouse ? 0 : 1) + facet(a, 'bold') + a.level * 0.2),
      knew: resident(town, (a) => facet(a, 'social') + a.mind!.age * 0.01),
      new: member((a) => facet(a, 'gentle') + facet(a, 'patient'), ['widow']),
    },
    trouble: (c) => `We face a hard breach of custom. ${c.name('widow')} lost their partner in spring, and by our oath may no longer take the field. Yet ${c.name('widow')} slips out at night carrying half a harness to hunt alone. No paired fighter can interfere, so we need an outsider.`,
    steps: [
      speak('widow', (c) => `Speak with ${c.name('widow')}`, () => 'Where do you go at night?', (c) => `Out to the wolf den where my partner fell. The pack still prowls there, and a single blade is barred from settling the score. Ask ${c.name('knew')} how we fought together if you want to understand why I cannot sit idle.`),
      speak('knew', (c) => `Ask ${c.full('knew')} about the pair they were`, () => 'What were they like, the two of them?', (c) => {
        const k = c.who('knew')!;
        return byTone(k, {
          warm: `Always bickering down the street until steel came out, then they moved like two halves of one shield. ${c.name('widow')} just needs someone reliable on the left flank.`,
          blunt: `Loud and inseparable in every fight. ${c.name('widow')} is itching to clear that den and needs a partner on the left.`,
          sly: `They argued about every turn in town, yet nobody broke their line. Step on ${c.name('widow')}'s left and watch what happens.`,
          wary: `Tough fighters both. ${c.name('widow')} won't stop going out there until someone covers that left flank properly.`,
        });
      }),
      { goal: (c) => `Go out to the lair with ${c.name('widow')} and finish it`, at: (c) => c.place(34, 30),
        tick: (c, dt) => {
          const at = c.place(34, 30); if (!c.near(at, 46)) return; const w = c.who('widow')!;
          if (!c.f.spawned) { c.f.spawned = 1; c.f.ids = pack(c, 'wolf', 3, at); if (!w.active || hypot2(w.x - c.p.x, w.z - c.p.z) > 14) c.bring(w, c.p.x - 2, c.p.z + 2); w.say('Take the left side!', 4); }
          const foes = (c.f.ids as number[]).map((i) => c.g.byId(i)).filter((a): a is Actor => !!a && a.alive);
          if (foes.length) { const t = foes[0]; w.target = t; w.provoked.add(t.id); if (!w.active || hypot2(w.x - t.x, w.z - t.z) > 14) c.bring(w, c.p.x - 2, c.p.z + 2); w.hp = Math.max(w.hp, w.maxHp * 0.3); return; }
          void dt; w.target = null; w.say('The den is cleared.', 5); c.next();
        } },
      choose('head', (c) => `Bring it back to ${c.name('head')}. Say how ${c.name('widow')} is to fight`, (c) => [
        { text: `Pair them with ${c.name('new')}. Not as a replacement.`, reply: 'A second yoking without erasing the first. We have never named such a bond since our founding, yet we will set one tonight.', act: (c) => { const w = c.who('widow')!, n = c.who('new')!; c.L.bind(w, n, 35); w.mind!.joy += 25; c.C.data(c.o).p[w.id] += 15; c.like('widow', 30); c.standing(5); c.tell(`${w.name} took ${n.name} as a second partner in the Yoke under a new oath.`, { good: 0.4, k: 'reform', who: w }); gift(c, 1); c.finish('paired'); } },
        { text: 'Let a single fight. Change the rule.', reply: 'A lone fighter wearing Yoke steel breaks centuries of custom, yet our hall cannot lose its best blades to grief.', act: (c) => { const w = c.who('widow')!; c.o.creed = { ...c.o.creed, freedom: 0.2 }; c.like('widow', 40); c.standing(-4); const gone = c.C.members('yoke').find((a) => a !== w && a.id !== c.o.head && value(a, 'tradition') > 0.7); if (gone) c.soc.orgs.leave(c.o, gone, 'There are singles on the floor now.'); c.tell(`The Yoke allowed ${w.name} to fight unyoked, driving away several old pairs.`, { big: true, k: 'creed' }); gift(c, 4); c.finish('single'); } },
        { text: 'I will be the other half, when they need one.', reply: 'You travel too much for steady drill, yet they say you held the left cleanly in the timber.', act: (c) => { const w = c.who('widow')!; w.mind!.opinion = clamp(w.mind!.opinion + 70, -100, 100); c.soc.remember(w, 'The stranger stood on my left when it mattered.'); c.standing(2); gift(c, 2); c.tell(`${w.name} of the Yoke named a travelling companion to cover their flank.`, { good: 0.3 }); c.finish('mine'); } },
      ]),
    ],
  },

  // ================================================================== the Low School
  {
    sid: 'low', name: 'The One Who Did Not Come Back', gold: 55, xp: 280, tier: 2,
    roles: {
      gone: member((a) => facet(a, 'odd') + facet(a, 'dreamy') + (1 - facet(a, 'social'))),
      friend: member((a) => facet(a, 'tender') + (a.mind!.kin.length ? 0.3 : 0), ['gone']),
    },
    trouble: (c) => `${c.name('gone')} went north to study the elk herd twenty days back and never came down off the ridge. ${c.name('friend')} refuses to eat until someone brings word. Talk with ${c.name('friend')} before you head into the birch timber.`,
    steps: [
      speak('friend', (c) => `Speak with ${c.name('friend')}`, () => 'Tell me about the one who is out there.', (c) => `We trained together from the first winter. Carry this carved bone horn; ${c.name('gone')} shaped it by hand. Do not shout their name in the timber or you will bolt them like a stag. Hold it out quietly north of the lodge where the birches are scraped.`),
      handle((c) => c.place(-42, -38), 'Read the ground', () => 'Find the rubbed birches beyond the lodge and read the tracks', () => 'Deep elk slots score the mud, and beside them run bare human footprints pacing the herd step for step until the trail turns into pressed fern beds.'),
      watch((c) => { const a = c.who('gone'), at = c.place(-58, -50); if (a && c.near(at, 90)) stay(c, a, at); return at; }, 16, 10, (c) => `Get near ${c.name('gone')} and keep still. No blades out`, (c) => `${c.name('gone')} stands motionless in the tall bracken, head tilted to catch the wind, watching you without bolting.`),
      choose('gone', (c) => `Show ${c.name('gone')} the bone horn`, () => [
        { text: 'Hold out the bone horn, and say their name.', reply: 'My horn. I carved that notch myself. My throat is raw and I miss the lodge fire.', act: (c) => { const a = c.who('gone')!, f = c.who('friend')!; c.L.bind(a, f, 25); c.remember('gone', 'Somebody brought my bone horn out to the fern.'); c.like('gone', 30); c.like('friend', 40); c.bring(a, c.place(2, 6).x, c.place(2, 6).z); c.f.way = 'back'; c.next(); } },
        { text: 'Set the horn down where they can find it, and go.', reply: '(They remain still in the bracken until you reach the treeline, then step forward to take the horn.)', act: (c) => { c.f.way = 'left'; c.next(); } },
      ]),
      speak('head', (c) => `Go back and tell ${c.name('head')}`, (c) => (c.f.way === 'back' ? 'They came back with me.' : 'They stayed with the herd. I left the horn.'), (c) => (c.f.way === 'back' ? 'Good. Keep the lodge quiet while they eat and warm up. You tracked clean without spooking them.' : 'Then leave the door unlatched. Forcing a pupil back only drives them deeper into the ridge.'), (c) => {
        const a = c.who('gone'), f = c.who('friend');
        if (c.f.way === 'left' && a) { if (f) c.soc.remember(f, `${a.name} stayed out with the elk.`); c.soc.die(a, 'remained in the wild timber with the elk herd'); c.tell(`${a.name} of the Low School stayed on the northern ridge with the elk.`, { k: 'wild', good: 0.1 }); }
        else if (a) c.tell(`${a.name} came back down from the ridge to the Low School lodge.`, { k: 'rescue', good: 0.6, who: a });
        c.standing(4); gift(c, 2); c.finish(c.f.way);
      }),
    ],
  },

  // ================================================================== the Honest Tariff
  {
    sid: 'tar', name: 'Both Sides of the Contract', gold: 90, xp: 280, tier: 2,
    roles: {
      sword: member((a) => a.level + facet(a, 'diligent')),
      one: resident(town, (a) => a.mind!.gold + a.mind!.temper * 30),
      two: resident(town, (a) => a.mind!.temper * 30 + a.mind!.gold, (a) => !a.mind!.kin.length || a.mind!.temper > 0.3),
    },
    trouble: (c) => `A routine delivery. ${c.full('one')} paid our retainer to stand guard at their gate on quarter day. Carry the countersigned contract over and confirm the date.`,
    steps: [
      speak('one', (c) => `Deliver the contract to ${c.full('one')}`, () => 'Your copy, from the Tariff.', (c) => {
        const o = c.who('one')!;
        return voiced(o, {
          noble: `About time. ${c.name('two')} claims I shifted our boundary marker, which is nonsense. With Tariff steel at my gate, that nonsense ends.`,
          merchant: `Good, leave it on the counter. ${c.name('two')} cannot match my coin, so this boundary quarrel ends quietly on quarter day.`,
          common: `Good. ${c.name('two')} keeps accusing me of moving our boundary stone, and they haven't got the silver to hire anyone against me.`,
        });
      }),
      speak('two', (c) => `Call on ${c.full('two')}, who has something to show you`, () => 'You are the neighbour.', (c) => `Are you from the Tariff? Here is my signed copy, paid in full after selling a milk cow: ${c.name('sword')} is hired to guard my gate on quarter day against anyone crossing from next door.`, (c) => c.remember('two', 'I sold a cow to pay the Tariff retainer.')),
      choose('sword', (c) => `Ask ${c.name('sword')} which door they mean to stand at`, () => [
        { text: 'Both contracts are in your name.', reply: 'I read both agreements. Under clause nine I must hold both gates and repel any aggressor, which means both households paid double for a quiet afternoon.', act: (c) => { c.next(); } },
      ]),
      choose('head', (c) => `Settle it: face ${c.name('head')} with both copies`, (c) => [
        { text: 'Honour one and return the other fee. I will make your sword agree.', reply: 'Our contractor rarely refunds a signed fee voluntarily. You are welcome to argue the point with steel.', act: (c) => { c.f.way = 'fight'; c.next(); } },
        { text: 'I will buy both contracts out. Forty crowns.', show: (c) => c.g.hero.gold >= 40, reply: 'Forty crowns settles our ledger cleanly. You now own both sides of their boundary dispute.', act: (c) => { c.g.hero.gold -= 40; c.f.way = 'buy'; c.next(); } },
        { text: 'Tell both houses what they bought.', reply: 'Disclosing client rolls without an audit fee breaks every custom here, though I cannot stop you talking.', act: (c) => { c.f.way = 'tell'; c.next(); } },
      ]),
      { goal: (c) => (c.f.way === 'fight' ? (c.f.spar ? `Put ${c.name('sword')} down without killing` : `Make ${c.name('sword')} give one fee back`) : c.f.way === 'buy' ? `Walk the matter to ${c.full('one')} and end it` : `Tell ${c.full('two')} what was sold to whom`), at: (c) => c.pos(c.f.way === 'fight' ? 'sword' : c.f.way === 'buy' ? 'one' : 'two'),
        talk: (c, a) => {
          const one = c.who('one')!, two = c.who('two')!;
          if (c.f.way === 'fight') return spar('sword', () => '', 'Give one fee back, or earn it now.', 'Consider this billed as instruction.', () => '').talk!(c, a);
          if (c.f.way === 'buy' && a === one) return [{ text: 'Both contracts are mine. Come to the stone and settle it.', act: () => { c.f.out = 'peace'; c.next(); return `You bought out both retainers? Fine. Bring ${shortName(two.name)} down to the marker and we will settle the line ourselves.`; } }];
          if (c.f.way === 'tell' && a === two) return [{ text: 'The same sword was sold to your neighbour.', act: () => { c.f.out = 'told'; c.next(); return `We both paid the same mercenary to guard opposing doors? I had better walk next door and speak to ${shortName(one.name)} myself.`; } }];
          return [];
        },
        tick: (c, dt) => { if (c.f.way !== 'fight' || !c.f.spar) return; spar('sword', () => '', '', '', () => { c.f.out = 'refund'; return 'Enough. I will return one retainer fee.'; }).tick!(c, dt); } },
      speak('head', (c) => `Report to ${c.name('head')}`, () => 'It is settled.', (c) => (c.f.out === 'peace' ? 'Paid in full and settled without a single broken bone. You grasp how business works.' : c.f.out === 'refund' ? 'Refunding a signed fee goes straight into the house ledger as a warning.' : 'Now the two neighbours are talking directly instead of paying retainers. Bad for business.'), (c) => {
        const one = c.who('one'), two = c.who('two'), s = c.who('sword');
        if (one && two) { const h1 = one.mind!.house, h2 = two.mind!.house; c.L.bind(one, two, c.f.out === 'refund' ? 5 : 35); if (h1 && h2 && c.soc.feud(h1, h2)) c.soc.endFeud(h1, h2); c.tell(c.f.out === 'refund' ? `The Honest Tariff refunded ${two.name}'s retainer fee after a dispute.` : `${one.name} and ${two.name} settled their boundary marker without hired steel.`, { k: 'peace', good: 0.5, who: one, to: two }); }
        if (s && c.f.out !== 'peace') c.L.bind(s, c.head!, -12);
        if (c.f.out === 'told') { c.o.creed = { ...c.o.creed, truth: 0.4 }; c.standing(8, -20); } else c.standing(3, c.f.out === 'peace' ? 40 : -10);
        c.like('one', 20); c.like('two', 30); gift(c, 1); c.finish(c.f.out);
      }),
    ],
  },
];
// the head is in every story, whoever that is by the time it ends
for (const l of LINES) l.roles.head = (c) => c.head;
