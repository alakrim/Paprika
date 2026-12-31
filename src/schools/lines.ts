// Eight troubles. Every one of them is about something the school believes, and what it costs to go on believing it.
// Nobody here is a villain for long.
import { clamp, hypot2 } from '../core/math';
import { shortName } from '../game/data';
import { makeCreature, type Actor } from '../sim/actor';
import { Rng } from '../core/math';
import { facet, value } from '../sim/psyche';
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
    trouble: (c) => `It says here that ${c.name('lost')} has nobody. ${c.name('lost')} agrees, and is content. It said otherwise last month. I write small, but I do not write two things. Speak with ${c.name('lost')}. Gently. There may be nothing to be gentle about.`,
    steps: [
      speak('lost', (c) => `Speak with ${c.name('lost')}, who says there is nobody`, () => 'Is there nobody waiting for you?', (c) => `Nobody. It is very restful. Only I keep buying two of things. Bread. There was a page under my cot this morning, scraped so hard you can see the lamp through it. It is in my hand. I left it by the pool. I did not want it in the room.`),
      watch((c) => c.place(-11, -9), 9, 9, () => 'Watch the ink pool at the Palimpsest after dark. Somebody has been washing pages', (c) => { const d = c.who('doubter'); if (d) { stay(c, d, c.place(-10, -9)); d.say('Not that one. Please not that one.', 5); } return `${c.name('doubter')} comes to the water with a page, holds it over the pool a long while, and takes it away again.`; }, night),
      speak('doubter', (c) => `Ask ${c.name('doubter')} what was on the page`, () => 'You did not wash it.', (c) => `The Keeper asked me to. ${c.name('lost')} came to the Keeper weeping and asked to have it spent. All of it, a whole person, on purpose, on a small working that did not need it. The Keeper agreed. I am to wash the copy. Read it first. Then take it to ${c.full('kin')}, who is the person in it, and tell me what I am.`, (c) => c.remember('doubter', 'I did not wash the page.')),
      speak('kin', (c) => `Carry the page to ${c.full('kin')} of ${c.townOf('kin')}`, () => 'I have something of yours. It is about you.', (c) => `That is ${c.name('lost')}'s writing. We had the worst winter there is, the two of us. I said a thing. You can read what I said, it is there, spelled properly. I would have spent it too. Only I cannot, I have to get up with it. Do what you think. Do not tell me I was forgiven unless it is so.`, (c) => c.remember('kin', 'A stranger brought me a page about the worst winter.')),
      choose('head', (c) => `Return to ${c.name('head')} and decide what becomes of the page`, () => [
        { text: 'Read it back into them. It was not yours to keep from them.', reply: 'It says here that I agreed. It will now also say that I was wrong to. Stand there while I do it, one of us should remember this.', act: (c) => { const a = c.who('lost')!, k = c.who('kin'); if (k) c.L.bind(a, k, 55); a.mind!.joy -= 18; c.remember('lost', 'I have the winter back. All of it.'); c.remember('kin', 'They remember me.'); c.like('kin', 30); c.like('doubter', 15); c.standing(4); c.tell(`${a.name} was read back to themself, and cried, and went home.`, { k: 'mercy', good: 0.6, who: a }); c.finish('restored'); } },
        { text: 'Let them be. They asked for it with their eyes open.', reply: 'Yes. It is in the ledger that they asked. I will show you something for your trouble. It is not a kind art. It reads the worst day off a body.', act: (c) => { c.remember('kin', 'They will not be remembering me.'); const a = c.who('lost')!, k = c.who('kin'); if (k) delete a.mind!.bonds[k.id]; c.standing(1); c.like('head', 20); gift(c, 2); c.tell(`${c.o.name} keeps what it was given. A page was washed properly this time.`, { good: -0.2 }); c.finish('kept'); } },
        { text: 'Read the whole ledger aloud. What else have you been asked to wash?', reply: 'Ah. It says here that somebody would ask that. Very well. Read. I will sit.', act: (c) => { const d = c.who('doubter')!, h = c.who('head')!; c.soc.orgs.lead(c.o, d, false); c.o.ranks[h.id] = 0; c.L.bind(h, d, -30); c.standing(-12); const lose = c.C.members('pal').filter((a) => a !== d && a !== h && value(a, 'truth') < 0.4)[0]; if (lose) c.soc.orgs.leave(c.o, lose, 'Some things were read out.'); c.tell(`The ledgers of ${c.o.name} were read aloud. ${h.name} sits with the blanks now, and ${d.name} holds the margin.`, { k: 'expelled', big: true, who: d, to: h }); c.finish('published'); } },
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
    trouble: (c) => `We owe ${c.townOf('elder')} sixteen days of rain. The note falls due. I have written a very handsome extension and I would like it signed by ${c.full('elder')}, who has not read the last two and will not read this one. Take it. Do not discuss the weather.`,
    steps: [
      speak('elder', (c) => `Carry the extension to ${c.full('elder')} at ${c.townOf('elder')}`, () => 'The Raincount asks for more time.', (c) => `Does it. Sixteen days. I signed the first of these because we had a wet spring and it seemed like free money. I will sign nothing until you have stood in ${c.name('farmer')}'s field. Go and look at what more time looks like.`),
      speak('farmer', (c) => `Look at ${c.full('farmer')}'s field`, () => 'Show me the field.', () => 'There. That was beans. You can walk on it. You could not walk on it before without sinking, I used to complain. I would give a lot to complain. They say up the hill it is all very properly written down.', (c) => c.remember('farmer', 'Somebody from the hill finally came to look at the field.')),
      speak('junior', (c) => `Back at Raincount, ask ${c.name('junior')} about the accounts`, () => 'Sixteen days. Is that the figure?', (c) => `That is the Comptroller's figure. Keep your voice down. I keep a second book, in my head, and in chalk on the underside of the third tank. It is thirty-one. ${c.name('head')} has been lending it on to a vineyard that pays coin. Do not say you had it from me. Or do. I have not decided which of us I am.`),
      handle((c) => c.place(14, -3), 'Read under the third tank', () => 'Find the second account, chalked under the third tank at Raincount', (c) => `Tally marks, very small and very straight. Borrowed from ${c.townOf('elder')}: thirty-one days. Returned: none. Sold on: fifteen. Beside the last mark somebody has drawn a bean plant, badly.`),
      choose('head', (c) => `Put it to ${c.name('head')}, or take it to ${c.full('elder')}`, () => [
        { text: 'Pay it back. All thirty-one. Now.', reply: 'All. We shall have nothing in the tanks and nothing in the box and I shall have to sell the gilt off the bowl. Stand back from the masts.', act: (c) => { c.C.ss('rain').debt = 0; const s = c.C.town(c.C.ss('rain').lender!); if (s) { s.store.food += 160; s.unrest = Math.max(0, s.unrest - 20); } c.standing(10, -c.o.coin); c.like('farmer', 50); c.like('elder', 30); c.like('junior', 25); if (c.g.realm.id === 'over') { c.g.weather.tr = 0.7; c.g.weather.tc = 1; c.g.weather.hold = 90; } c.tell(`It rained on ${s?.name ?? 'the valley'} for a night and a day, and the Raincount paid for it.`, { kind: 'wonder', k: 'repaid', good: 0.8, big: true }); c.finish('repaid'); } },
        { text: 'Keep it. A note is a note. I want my share.', reply: 'At last, somebody who can read. Forty crowns and a thing I do not teach to the honest.', act: (c) => { c.g.hero.gold += 40; const s = c.C.town(c.C.ss('rain').lender!); if (s) { s.store.food *= 0.5; s.unrest += 18; } c.standing(-4, 90); c.like('farmer', -40); c.like('junior', -30); gift(c, 2); const j = c.who('junior'); if (j) c.soc.orgs.leave(c.o, j, 'The second book went with them.'); c.tell(`The Raincount rolled its debt over. The fields at ${s?.name ?? 'the lender'} did not.`, { k: 'greed', good: -0.6 }); c.finish('kept'); } },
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
    trouble: (c) => `${c.name('patient')} woke with two black toes. That does not happen under this roof. It cannot, unless somebody in the row is taking and not giving, or is not in the row at all. I have asked. Everybody was there. Sit up tonight and tell me who was.`,
    steps: [
      watch((c) => c.place(), 12, 10, () => 'Sit up at the Cold Hearth after dark and see who leaves the row', (c) => { const a = c.who('apart'); if (a) { stay(c, a, c.place(7, 5)); a.say('Just air. Go to sleep.', 5); } return `Past midnight ${c.name('apart')} gets up, rolls a cloak into the shape of a sleeper, and goes to sit alone outside by the dead fire.`; }, night),
      handle((c) => c.place(-2, 1), 'Look at the bedroll', () => 'Look at the place beside the sleeper who froze', () => 'The next place along is a rolled cloak with a boot at the end of it. The frost on the floor starts there and runs, very exactly, to where the toes were.'),
      choose('apart', (c) => `Speak with ${c.name('apart')}`, () => [
        { text: 'You left a cloak in your place. Why?', reply: 'Because when I lie there I take it all. I cannot stop. I have tried. Alone, there is only me to take from. You see how that is the kind thing.', act: (c) => { c.f.told = 1; c.next(); } },
        { text: 'You nearly cost somebody their foot.', reply: 'I know what I cost. I count it. That is why I go and sit where the only one I can cost is me.', act: (c) => { c.like('apart', -10); c.f.told = 1; c.next(); } },
      ]),
      choose('head', (c) => `Tell ${c.name('head')}, and say what should be done`, () => [
        { text: 'Put them in the middle, between the two warmest. Let them take from two.', reply: 'That is how we should have done it in the autumn. I will take one side. Light the yard fire again on your way out, we have been letting it lie.', act: (c) => { c.f.way = 'kept'; c.next(); } },
        { text: 'The rule is the rule. They sleep in the row or they go.', reply: 'Yes. It is the only one we have with teeth. I will tell them. Light the yard fire again after. I do not want to watch them leave by the light of nothing.', act: (c) => { c.f.way = 'out'; c.next(); } },
        { text: 'Give me their place. I run warm.', reply: 'You would, too. All right. You will ache for a week, and then you will know something. Light the yard fire again, you will want it.', act: (c) => { c.f.way = 'mine'; c.next(); } },
      ]),
      handle((c) => c.place(7, 5), 'Relight the hearth', () => 'Lay and light the hearth in the yard of the Cold Hearth', (c) => {
        const a = c.who('apart'), p = c.who('patient'), at = c.place(7, 5); c.g.fx?.explode(at.x, c.g.over.h(at.x, at.z) + 0.4, at.z, 1.5);
        if (c.f.way === 'out') { if (a) { c.soc.orgs.leave(c.o, a, 'They would not lie in the row.'); const t = c.C.org('tar'); if (t && value(a, 'safety') < 0.8) { c.C.join('tar', a, 0); c.tell(`${a.name} left the Cold Hearth and was taken on by the Tariff, by the night.`, { k: 'expelled', who: a }); } else c.tell(`${a.name} was put out of the Cold Hearth in winter.`, { k: 'expelled', good: -0.3, who: a }); c.like('apart', -40); } c.standing(-2); c.like('patient', 15); }
        else if (c.f.way === 'mine') { if (a) { c.like('apart', 45); c.L.bind(a, c.head!, 15); } gift(c, 1); c.standing(6); c.tell('Somebody not of the Hearth took a cold place in the row, and said little about it after.', { good: 0.5, k: 'kindness' }); }
        else { if (a && p) { c.L.bind(a, p, 30); a.mind!.joy += 20; } c.like('apart', 25); c.like('patient', 10); c.standing(5); c.tell(`The row at the Cold Hearth was laid out again, with ${a?.name ?? 'somebody'} in the middle of it.`, { good: 0.3 }); }
        c.finish(c.f.way);
        return 'It catches the third time. Three people come out to stand by it and pretend they were passing.';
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
    trouble: (c) => `${c.name('seller')} has gone grey since midsummer, and our beds are no better for it. I am not a fool, I can count rings. Take this graft to ${c.name('seller')} and see their face. Mine are not to be trusted, they are all fond.`,
    steps: [
      speak('seller', (c) => `Take the graft to ${c.full('seller')} and look at them`, () => 'Eldest sends you this.', (c) => `That is kind. Put it down, my hands are not good today. I am ${c.who('seller')?.mind?.age ?? 30}, if you were wondering. You were. It is all for a good cause. My mother has a roof. Please do not follow me on market day.`),
      watch((c) => c.pos('buyer'), 8, 6, (c) => `Watch ${c.full('buyer')}, where ${c.name('seller')} goes on market day`, (c) => `${c.full('buyer')} has pear blossom in every window, out of season, and the pink of somebody who slept well. There is a purse on the sill, and the smell of wet bark.`),
      handle((c) => c.place(6, -5), 'Read the grafting tally', () => 'Find the grafting tally in the orchard shed', (c) => `Against ${c.name('seller')}'s name, a column of springs. "${shortName(c.full('buyer'))}, one spring. ${shortName(c.full('buyer'))}, one spring, for the daughter's cheeks." Eleven entries. The hand that wrote them is Eldest's own.`),
      choose('head', (c) => `Put the tally in front of ${c.name('head')}`, () => [
        { text: 'No more selling. Nobody buys another year here.', reply: 'And the roof? And the other roofs? Very well. We shall be poor and we shall be long. Plant something. I always plant something when I have been ashamed.', act: (c) => { c.f.way = 'ban'; c.o.creed = { ...c.o.creed, justice: 0.7 }; c.next(); } },
        { text: `It is their life to sell. But pay them what a spring is worth.`, reply: 'What is it worth. No, do not answer. Treble. The rich will pay it, which is its own small horror. Plant something for me.', act: (c) => { c.f.way = 'price'; c.next(); } },
        { text: 'You wrote every line. Give the chair to somebody who would not have.', reply: 'Yes. I wondered who would be the one to say it. It is named, here, and I name. Say who. No, I know who. Plant something, so there is a date on it.', act: (c) => { c.f.way = 'heir'; c.next(); } },
      ]),
      handle((c) => c.place(-7, 7), 'Plant the graft', () => 'Plant the graft in the orchard, so there is a date on it', (c) => {
        const s = c.who('seller'), h = c.head, heir = c.who('heir'), b = c.who('buyer');
        if (c.f.way === 'ban') { c.standing(6, -c.o.coin * 0.6); c.like('seller', 25); if (b) b.mind!.opinion = clamp(b.mind!.opinion - 30, -100, 100); if (s) c.L.bind(s, h!, 10); c.tell(`The Orchard will sell no more springs. ${b?.name ?? 'A customer'} took it badly.`, { good: 0.5, k: 'reform' }); }
        else if (c.f.way === 'price') { c.standing(-3, 80); if (s) { s.mind!.gold += 120; s.mind!.age += 6; } c.like('seller', 10); c.tell('The Orchard has put a price on a spring, and put it high.', { good: -0.1 }); }
        else if (heir && h) { c.soc.orgs.lead(c.o, heir, false); c.L.bind(h, heir, 10); c.standing(3); c.like('seller', 20); c.tell(`${h.name} stepped down in the orchard and named ${heir.name}.`, { big: true, k: 'abdication', who: heir, to: h }); }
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
    trouble: (c) => `${c.name('hot')} has been asking about Tallow Ford. They ask me and I answer, and the answers are true, and they are not enough. There is somebody at Brackenford, ${c.full('survivor')}, who was on the far bank. Go and hear it from the side I was not looking from.`,
    steps: [
      speak('survivor', (c) => `Hear ${c.full('survivor')} of ${c.townOf('survivor')} on Tallow Ford`, () => 'Tell me about Tallow Ford.', () => 'She stood in the shallows with her hands open. Very fine to look at. The men with torches walked round her. Nobody had told them the rule. We shouted. She said, after you, to a man who was already past. Twelve houses. I do not hate her. I hate that she was so calm.', (c) => c.remember('survivor', 'I told somebody about the ford, the whole of it.')),
      choose('hot', (c) => `Find ${c.name('hot')} and hear them`, () => [
        { text: 'What are you planning?', reply: 'The Tariff held the other bank. One of theirs drinks in Saltmere and boasts of it. I will not wait for him to begin. Tell her or do not. I want to know which you are.', act: (c) => { c.f.knows = 1; c.next(); } },
      ]),
      choose('head', (c) => `Decide whether ${c.name('head')} should hear of it`, () => [
        { text: `${'Your pupil means to strike first.'}`, reply: 'Thank you. I shall not forbid it. A forbidding is a first blow. Go and stand where the anger is, and let it spend itself on you. You know how.', act: (c) => { c.f.told = 1; c.like('hot', -15); c.next(); } },
        { text: 'Ask nothing. Say only that you will look after it.', reply: 'A secret. Then it is your doorway, not mine. Stand in it properly.', act: (c) => { c.f.told = 0; c.like('hot', 15); c.next(); } },
      ]),
      spar('hot', (c) => `Stand in ${c.name('hot')}'s way`, 'Try it on me first.', 'Fine. You first. No? Then me.', (c, clean) => { c.f.clean = clean ? 1 : 0; return clean ? 'You waited. All that, and you waited.' : 'You went first. So much for the stairs.'; }),
      choose('head', (c) => `Return to ${c.name('head')}. The Stair has a rule to think about`, (c) => [
        { text: 'Teach it differently. Waiting is for blows meant for you. Not for blows meant for somebody behind you.', reply: 'Two hundred years, and a stranger moves a word. I have been wanting somebody to. Set a stone at the foot of the stair, with the number of houses on it.', act: (c) => { c.f.way = 'mend'; c.o.creed = { ...c.o.creed, care: 0.8 }; c.next(); } },
        { text: 'The rule holds. It is the only thing that makes you different from him.', reply: 'It is. I would have liked to be argued out of it. Set a stone at the foot of the stair, all the same, so that we pay for keeping it every morning.', act: (c) => { c.f.way = 'hold'; c.next(); } },
        { text: `${c.name('hot')} held the door better than you did. They should have it.`, show: (c) => c.f.clean === 1, reply: 'Held it. Yes. I saw. After you, then. Set a stone, both of you.', act: (c) => { c.f.way = 'pass'; c.next(); } },
      ]),
      handle((c) => c.place(-9, 14), 'Raise the Tallow stone', () => 'Raise a stone for Tallow Ford at the foot of the Second Stair', (c) => {
        const hot = c.who('hot'), head = c.head, sv = c.who('survivor'), rival = c.C.head('tar');
        if (c.f.way === 'pass' && hot && head) { c.soc.orgs.lead(c.o, hot, false); c.tell(`${head.name} gave the lintel to ${hot.name}, who had lately learned to wait.`, { big: true, k: 'abdication', who: hot, to: head }); }
        else if (c.f.way === 'mend') c.tell('The Second Stair now teaches that one may strike first for another. There was some walking out.', { big: true, k: 'creed', good: 0.4 });
        else if (hot && !c.f.clean) c.soc.orgs.leave(c.o, hot, 'They would not wait.');
        else c.tell('The Second Stair keeps its rule, and has cut what it cost into a stone.', { k: 'creed' });
        if (c.f.way === 'mend') { const gone = c.C.members('stair').find((a) => a !== head && value(a, 'tradition') > 0.75); if (gone) c.soc.orgs.leave(c.o, gone, 'The rule was changed.'); }
        if (c.f.way !== 'hold' && rival && head) { c.L.bind(head, rival, 12); c.o.rivals = c.o.rivals.filter((r) => r !== orgId('tar')); }
        c.like('survivor', 40); if (sv) c.soc.remember(sv, 'They put up a stone for the ford. It only took them this long.');
        if (c.g.soc && c.g.realm.id === 'over') { const at = c.place(-9, 14); c.f.stone = 1; c.soc.raise('second-stair', at.x, at.z, 'tallow', (b) => { b.box('darkstone', 0, -0.2, 0, 1.6, 0.5, 1); b.part('box', 'whitestone', 0, 0.2, 0, 1, 2.3, 0.35, { color: 0xc8c0b0 }); b.box('cloth', 0, 1.5, 0.2, 0.8, 0.16, 0.06, { color: 0xa83a2a, solid: false }); }, 6); }
        c.standing(7); gift(c, 2); c.finish(c.f.way);
        return 'TALLOW FORD. TWELVE HOUSES. WE WERE THERE.';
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
    trouble: (c) => `We have a difficulty. ${c.name('widow')} lost their other in spring, and by our rule will not fight again, and is the best of us, and goes out at night with half a harness to do it anyway. We cannot ask. A pair cannot ask a single anything. You can.`,
    steps: [
      speak('widow', (c) => `Speak with ${c.name('widow')}`, () => 'Where do you go at night?', (c) => `To where it was. It is still there, the thing. It has the other half of the harness round its neck, would you believe. I go and look at it and then I come back. A single may not. Ask ${c.name('knew')} what we were like, if you want to know what you are asking me to replace.`),
      speak('knew', (c) => `Ask ${c.full('knew')} about the pair they were`, () => 'What were they like, the two of them?', (c) => `Loud. They argued left and right all the way down the street, and then something would happen and they would both just go, without a word. ${c.name('widow')} is not waiting to be allowed, love. ${c.name('widow')} is waiting for somebody to stand on the left.`),
      { goal: (c) => `Go out to the lair with ${c.name('widow')} and finish it`, at: (c) => c.place(34, 30),
        tick: (c, dt) => {
          const at = c.place(34, 30); if (!c.near(at, 46)) return; const w = c.who('widow')!;
          if (!c.f.spawned) { c.f.spawned = 1; c.f.ids = pack(c, 'wolf', 3, at); if (!w.active || hypot2(w.x - c.p.x, w.z - c.p.z) > 14) c.bring(w, c.p.x - 2, c.p.z + 2); w.say('Left. You take left.', 4); }
          const foes = (c.f.ids as number[]).map((i) => c.g.byId(i)).filter((a): a is Actor => !!a && a.alive);
          if (foes.length) { const t = foes[0]; w.target = t; w.provoked.add(t.id); if (!w.active || hypot2(w.x - t.x, w.z - t.z) > 14) c.bring(w, c.p.x - 2, c.p.z + 2); w.hp = Math.max(w.hp, w.maxHp * 0.3); return; }
          void dt; w.target = null; w.say('There. That is the other half.', 5); c.next();
        } },
      choose('head', (c) => `Bring it back to ${c.name('head')}. Say how ${c.name('widow')} is to fight`, (c) => [
        { text: `Pair them with ${c.name('new')}. Not as a replacement.`, reply: 'As what, then. We have no word. We will have to make one, we have not made one since the founding. We will tell them both at supper.', act: (c) => { const w = c.who('widow')!, n = c.who('new')!; c.L.bind(w, n, 35); w.mind!.joy += 25; c.C.data(c.o).p[w.id] += 15; c.like('widow', 30); c.standing(5); c.tell(`${w.name} was paired again, with ${n.name}. The Yoke had no word for it and made one.`, { good: 0.4, k: 'reform', who: w }); gift(c, 1); c.finish('paired'); } },
        { text: 'Let a single fight. Change the rule.', reply: 'One. Just one, on their own. We cannot picture it. We suppose we are about to.', act: (c) => { const w = c.who('widow')!; c.o.creed = { ...c.o.creed, freedom: 0.2 }; c.like('widow', 40); c.standing(-4); const gone = c.C.members('yoke').find((a) => a !== w && a.id !== c.o.head && value(a, 'tradition') > 0.7); if (gone) c.soc.orgs.leave(c.o, gone, 'There are singles on the floor now.'); c.tell(`The Yoke let ${w.name} fight alone. The old pairs did not care for it.`, { big: true, k: 'creed' }); gift(c, 4); c.finish('single'); } },
        { text: 'I will be the other half, when they need one.', reply: 'You. You are never here. Still. They did say you stayed on the left.', act: (c) => { const w = c.who('widow')!; w.mind!.opinion = clamp(w.mind!.opinion + 70, -100, 100); c.soc.remember(w, 'I have somebody on the left again, some of the time.'); c.standing(2); gift(c, 2); c.tell(`${w.name} of the Yoke has taken a stranger for a partner.`, { good: 0.3 }); c.finish('mine'); } },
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
    trouble: (c) => `${c.name('gone')} went out to learn the elk. Twenty days. That is long for elk. Elk is not hard. ${c.name('friend')} will not eat. Talk to ${c.name('friend')}. I am no good at it.`,
    steps: [
      speak('friend', (c) => `Speak with ${c.name('friend')}`, () => 'Tell me about the one who is out there.', (c) => `We came up together. Take this, it is ${c.name('gone')}'s spoon. Do not laugh. When you find them do not say their name straight off. Show it. If they smell it first there is a chance. Look north of the lodge, where the birches have been rubbed.`),
      handle((c) => c.place(-42, -38), 'Read the ground', () => 'Find the rubbed birches beyond the lodge and read the tracks', () => 'Hoof marks, deep and regular, and among them, keeping pace for a long way, two bare human feet. Then the feet are on their toes. Then there are only places where the grass was pressed by something that sleeps folded.'),
      watch((c) => { const a = c.who('gone'), at = c.place(-58, -50); if (a && c.near(at, 90)) stay(c, a, at); return at; }, 16, 10, (c) => `Get near ${c.name('gone')} and keep still. No blades out`, (c) => `${c.name('gone')} is standing in the fern with their head turned the way a deer turns it. After a long time they look at you, and do not run.`),
      choose('gone', (c) => `Show ${c.name('gone')} the spoon`, () => [
        { text: 'Hold out the spoon, and say the name.', reply: '... Mine. That is. Is there soup. There was always. I have been so cold in the mouth.', act: (c) => { const a = c.who('gone')!, f = c.who('friend')!; c.L.bind(a, f, 25); c.remember('gone', 'Somebody brought my spoon.'); c.like('gone', 30); c.like('friend', 40); c.bring(a, c.place(2, 6).x, c.place(2, 6).z); c.f.way = 'back'; c.next(); } },
        { text: 'Put the spoon down where they can find it, and go.', reply: '(They watch you all the way back to the trees. They do not pick it up until they think you cannot see.)', act: (c) => { c.f.way = 'left'; c.next(); } },
      ]),
      speak('head', (c) => `Go back and tell ${c.name('head')}`, (c) => (c.f.way === 'back' ? 'They are home. Some of them is.' : 'They are not coming. I left the spoon.'), (c) => (c.f.way === 'back' ? 'Some is plenty. The rest follows or it does not. Sit. You looked, and you did not spook it. That is most of what we have.' : 'Hm. Door stays open. Good that you did not drag. A dragged one bites, and goes again, further.'), (c) => {
        const a = c.who('gone'), f = c.who('friend');
        if (c.f.way === 'left' && a) { if (f) c.soc.remember(f, `${a.name} is with the elk.`); c.soc.die(a, 'went to live with the elk, and was let'); c.tell(`${a.name} of the Low School did not come back, and was not made to.`, { k: 'wild', good: 0.1 }); }
        else if (a) c.tell(`${a.name} came in off the hill and ate four bowls.`, { k: 'rescue', good: 0.6, who: a });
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
    trouble: (c) => `A simple delivery. ${c.full('one')} has engaged us to stand at their door on quarter day. Take them the countersigned copy. Read it if you like. Everyone who reads it regrets it, clause nine especially.`,
    steps: [
      speak('one', (c) => `Deliver the contract to ${c.full('one')}`, () => 'Your copy, from the Tariff.', (c) => `Good. ${c.name('two')} will not try it now. ${c.name('two')} says I moved a boundary stone. I moved it back. Anyway they cannot afford anybody, so it will be very quiet.`),
      speak('two', (c) => `Call on ${c.full('two')}, who has something to show you`, () => 'You are the neighbour.', (c) => `You are from the Tariff? About time. Here is mine, signed. ${c.name('sword')} to stand at my gate on quarter day, to put down any person coming against it. Same day. Same hand. I sold a cow.`, (c) => c.remember('two', 'I sold a cow to the Tariff.')),
      choose('sword', (c) => `Ask ${c.name('sword')} which door they mean to stand at`, () => [
        { text: 'Both contracts are in your name.', reply: 'Yes. I have read them. Under clause nine I am obliged to attend both and obliged to put down whoever comes against either, which on the day is chiefly me. It pays twice. Are you going to be a nuisance?', act: (c) => { c.next(); } },
      ]),
      choose('head', (c) => `Settle it: face ${c.name('head')} with both copies`, (c) => [
        { text: 'Honour one and return the other fee. I will make your sword agree.', reply: 'You are welcome to persuade them. They only understand one register.', act: (c) => { c.f.way = 'fight'; c.next(); } },
        { text: 'I will buy both contracts out. Forty crowns.', show: (c) => c.g.hero.gold >= 40, reply: 'Sold. You now own a boundary dispute. My advice is free this once: walk them both to the stone.', act: (c) => { c.g.hero.gold -= 40; c.f.way = 'buy'; c.next(); } },
        { text: 'Tell both houses what they bought.', reply: 'Candour. Uninvoiced. I shall have to think how to feel about that.', act: (c) => { c.f.way = 'tell'; c.next(); } },
      ]),
      { goal: (c) => (c.f.way === 'fight' ? (c.f.spar ? `Put ${c.name('sword')} down without killing` : `Make ${c.name('sword')} give one fee back`) : c.f.way === 'buy' ? `Walk the matter to ${c.full('one')} and end it` : `Tell ${c.full('two')} what was sold to whom`), at: (c) => c.pos(c.f.way === 'fight' ? 'sword' : c.f.way === 'buy' ? 'one' : 'two'),
        talk: (c, a) => {
          const one = c.who('one')!, two = c.who('two')!;
          if (c.f.way === 'fight') return spar('sword', () => '', 'Give one fee back, or earn it now.', 'Billed as instruction.', () => '').talk!(c, a);
          if (c.f.way === 'buy' && a === one) return [{ text: 'Both contracts are mine. Come to the stone and settle it.', act: () => { c.f.out = 'peace'; c.next(); return `You paid for us? Nobody has ever paid for us to stop. Fine. Half a pace toward ${shortName(two.name)} and no further, and I will say it was my idea.`; } }];
          if (c.f.way === 'tell' && a === two) return [{ text: 'The same sword was sold to your neighbour.', act: () => { c.f.out = 'told'; c.next(); return 'Then we have each bought a man to hit himself. ... I had better go next door. I have not been next door in four years.'; } }];
          return [];
        },
        tick: (c, dt) => { if (c.f.way !== 'fight' || !c.f.spar) return; spar('sword', () => '', '', '', () => { c.f.out = 'refund'; return 'All right. One fee. I will keep the nicer one.'; }).tick!(c, dt); } },
      speak('head', (c) => `Report to ${c.name('head')}`, () => 'It is settled.', (c) => (c.f.out === 'peace' ? 'Settled, and paid in advance. You would make a dreadful member and a profitable one.' : c.f.out === 'refund' ? 'We refunded a fee. I want you to know that will be in the school history.' : 'They are talking to each other. Do you know what that does to repeat business.'), (c) => {
        const one = c.who('one'), two = c.who('two'), s = c.who('sword');
        if (one && two) { const h1 = one.mind!.house, h2 = two.mind!.house; c.L.bind(one, two, c.f.out === 'refund' ? 5 : 35); if (h1 && h2 && c.soc.feud(h1, h2)) c.soc.endFeud(h1, h2); c.tell(c.f.out === 'refund' ? `The Tariff gave ${two.name} a fee back. It is thought to be the first.` : `${one.name} and ${two.name} moved a boundary stone together, to somewhere neither likes.`, { k: 'peace', good: 0.5, who: one, to: two }); }
        if (s && c.f.out !== 'peace') c.L.bind(s, c.head!, -12);
        if (c.f.out === 'told') { c.o.creed = { ...c.o.creed, truth: 0.4 }; c.standing(8, -20); } else c.standing(3, c.f.out === 'peace' ? 40 : -10);
        c.like('one', 20); c.like('two', 30); gift(c, 1); c.finish(c.f.out);
      }),
    ],
  },
];
// the head is in every story, whoever that is by the time it ends
for (const l of LINES) l.roles.head = (c) => c.head;
