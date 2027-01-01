// What you did, who saw it, and how far it has walked since. A deed is known where somebody knew it; it
// travels at the speed of people, and it means something different to a widow, a thrall and a thief.
import { facet, value } from './psyche';
import type { Emotion } from './actor';
import { clamp, hypot2 } from '../core/math';
import { FACTIONS } from '../game/data';
import type { Game } from '../game/game';
import type { Actor } from './actor';
import type { Party, Settlement, Society } from './society';
import { byTone, voiced } from './register';

export type DeedKind = 'kill' | 'beat' | 'free' | 'beast' | 'boss' | 'titan' | 'kept' | 'gift' | 'wreck' | 'theft' | 'defend' | 'rider' | 'spared' | 'paid';
export interface Deed { id: number; day: number; k: DeedKind; text: string; loc: string; who?: number; name?: string; fac?: string; known: string[]; seen: boolean; w: [number, number, number] }
export interface Standing { love: number; awe: number; dread: number }
const W: Record<DeedKind, [number, number, number]> = { kill: [-34, 5, 24], beat: [-11, 2, 6], free: [22, 9, 0], beast: [26, 38, 4], boss: [14, 36, 6], titan: [8, 62, 26], kept: [17, 5, 0], gift: [11, 0, 0], wreck: [-13, 4, 11], theft: [-17, 0, 3], defend: [36, 24, 0], rider: [2, 12, 3], spared: [9, 6, -4], paid: [8, 0, -8] };
const up = (s: string) => s[0].toUpperCase() + s.slice(1), pick = <T>(l: T[]) => l[Math.floor(Math.random() * l.length)];

export class Repute {
  deeds: Deed[] = []; statues: string[] = []; bounty: Record<string, number> = {}; private next = 1; private cache = new Map<string, { t: number; v: Standing }>(); private wreckAt = -99; private hunted = 0; private names = new Map<string, { t: number; v: string }>();
  constructor(private g: Game, private soc: Society) {}
  get(id: number) { return this.deeds.find((d) => d.id === id); }

  // ------------------------------------------------------------------ doing
  /** something you did. Whoever can see it starts the story. */
  did(k: DeedKind, text: string, o: { who?: Actor; loc?: string; x?: number; z?: number; loud?: boolean; w?: [number, number, number]; fac?: string } = {}): Deed {
    const g = this.g, P = g.player, x = o.x ?? P.x, z = o.z ?? P.z, s = this.soc.at(x, z, 30), d: Deed = { id: this.next++, day: g.day, k, text, loc: o.loc ?? s?.id ?? this.soc.life.nearNode(x, z), who: o.who?.id, name: o.who?.name, fac: o.fac ?? o.who?.faction, known: [], seen: false, w: o.w ?? W[k] }; this.deeds.push(d); if (this.deeds.length > 90) this.deeds.splice(0, this.deeds.length - 90);
    const eyes = this.eyes(x, z, o.who); d.seen = eyes.length > 0 || !!o.loud; for (const a of eyes) this.hear(a, d, 1.35); for (const a of eyes) { const h = this.soc.settlements.get(this.soc.life.here(a) || a.mind!.home); if (h && !d.known.includes(h.id)) this.learn(h, d); } if (o.loud) { const h = s ?? this.soc.settlements.get(d.loc); if (h) this.learn(h, d); } this.cache.clear(); this.names.clear(); return d;
  }
  /** people awake, near, and facing more or less the right way */
  eyes(x: number, z: number, not?: Actor): Actor[] { const g = this.g; if (g.realm.id !== 'over') return []; return g.active.filter((a) => a.mind && a !== not && a !== g.player && !a.companion && a.alive && !a.downed && a.anim !== 'sleep' && hypot2(a.x - x, a.z - z) < (g.env && g.env.night > 0.6 ? 14 : 24)); }
  wrecked(x: number, z: number) { if (this.g.time - this.wreckAt < 25) return; const s = this.soc.at(x, z, 0); if (!s || this.soc.hostile('player', s.faction) && s.slavery) return; if (!this.eyes(x, z).length) return; this.wreckAt = this.g.time; this.did('wreck', `brought a building down in ${s.name}`, { x, z, fac: s.faction }); s.unrest += 1; this.owe(s.faction, 14); this.g.toast(`${s.name} saw who did that.`); }
  owe(f: string, n: number) { if (!FACTIONS[f] || ['beast', 'undead', 'crows', 'player', 'free', 'titan'].includes(f)) return; this.bounty[f] = Math.round((this.bounty[f] ?? 0) + n); }
  settle(f: string): boolean { const n = this.bounty[f] ?? 0; if (!n || this.g.hero.gold < n) return false; this.g.hero.gold -= n; delete this.bounty[f]; this.soc.shift('player', f, 18); this.did('paid', `paid ${n} coin to settle with ${FACTIONS[f].name}`, { loud: true, fac: f }); return true; }

  // ------------------------------------------------------------------ hearing
  /** a settlement gets hold of the story */
  learn(s: Settlement, d: Deed) { if (d.known.includes(s.id)) return; d.known.push(s.id); this.names.delete(s.id); for (const i of s.people) { const a = this.g.byId(i); if (a?.mind && !a.mind.babe && !a.party && a.mind.at === null && this.soc.rng.chance(d.loc === s.id ? 0.85 : 0.55)) this.hear(a, d, 1); } }
  hear(a: Actor, d: Deed, k: number) {
    const m = a.mind!; if (m.heard.includes(d.id) || m.babe) return; m.heard.push(d.id); if (m.heard.length > 40) m.heard.shift(); let [love, awe, dread] = d.w; const P = this.g.player.id, bad = love < 0, soc = this.soc, close = d.who !== undefined && (m.kin.includes(d.who) || m.spouse === d.who || m.kids.includes(d.who));
    if (d.who === a.id) { love *= bad ? 3 : 3.4; } else if (close) { love = bad ? (d.k === 'kill' ? -160 : -60) : 85; if (d.k === 'kill') { if (!m.foes.includes(P)) m.foes.push(P); if (m.brave > 0.35 || m.temper > 0.55) m.dream = 'revenge'; dread += 14; soc.remember(a, `You killed ${d.name}. That debt stands between us.`); if (m.plan && m.plan.k !== 'revenge' && !a.party) m.plan = null; } else if (!bad) { soc.remember(a, `You did right by ${d.name}, and my kin will remember it.`); m.opinion = Math.max(m.opinion, 10); } }
    else if (d.who !== undefined) { const b = soc.life.bond(a, d.who); if (bad && b < -30) { love = 24; dread *= 0.6; } else love *= 1 + clamp(b, 0, 90) / 45; }
    if (!close && d.who !== a.id) { if (d.fac && bad && d.fac !== a.faction && soc.hostile(a.faction, d.fac)) love *= -0.4; else if (d.fac === a.faction && bad) love *= 1.25; if (d.k === 'free') { if (m.thrall) love = 58; else if (a.faction === 'chain' || m.job === 'slaver') { love = -30; dread += 8; } else if (soc.life.fear(a, 'chains')) love *= 1.8; } if (d.k === 'beast' && soc.life.fear(a, 'beasts')) love *= 1.7; if (d.k === 'beast' || d.k === 'boss') love *= d.known.length < 3 ? 1.2 : 0.7; }
    love *= (love < 0 ? 0.55 + m.kind * 0.9 : 0.7 + m.kind * 0.6) * k; awe *= (0.6 + m.brave * 0.6 + (m.dream === 'glory' ? 0.4 : 0)) * k; dread *= (1.5 - m.brave) * k; m.opinion = clamp(Math.round(m.opinion + love), -100, 100); m.awe = clamp(Math.round(m.awe + awe), 0, 100); m.dread = clamp(Math.round(m.dread + dread), 0, 100); const F = (e: Emotion, v: number, why: string) => { if (v > 0.16) soc.heart.feel(a, e, Math.min(1, v), P, why); }; if (love < 0) F(facet(a, 'nerve') < 0.4 && dread > 8 ? 'dread' : 'anger', -love / 55, d.who === a.id ? `You ${d.text} to me directly.` : close ? `You ${d.text}, and that struck my family.` : `I heard you ${d.text}.`); else if (d.who === a.id || close) F('thanks', love / 60, d.who === a.id ? `You ${d.text} for me.` : `You ${d.text} for my family.`); if (awe > 9) F(value(a, 'glory') > 0.72 && facet(a, 'modest') < 0.4 ? 'envy' : 'awe', awe / 48, `They say you ${d.text}.`); if (m.dread > 55 && m.brave < 0.6 && !m.fears.some((f) => f.k === 'you')) soc.life.scare(a, 'you', 0.8, `They say you ${d.text}.`);
  }
  /** one story each way, over a wall */
  whisper(a: Actor, b: Actor) { const A = a.mind!, B = b.mind!; for (let i = A.heard.length - 1; i >= 0; i--) if (!B.heard.includes(A.heard[i])) { const d = this.get(A.heard[i]); if (d) { this.hear(b, d, 0.85); break; } } for (let i = B.heard.length - 1; i >= 0; i--) if (!A.heard.includes(B.heard[i])) { const d = this.get(B.heard[i]); if (d) { this.hear(a, d, 0.85); break; } } }
  /** travellers bring what their town was saying when they left */
  carry(p: Party) { const to = this.soc.settlements.get(p.to), from = this.soc.settlements.get(p.from), lead = this.g.byId(p.members[0]); if (!to) return; for (const d of this.deeds) if (!d.known.includes(to.id) && (from && d.known.includes(from.id) || lead?.mind?.heard.includes(d.id))) this.learn(to, d); if (from) for (const d of this.deeds) if (!d.known.includes(from.id) && d.known.includes(to.id) && this.soc.rng.chance(0.3)) this.learn(from, d); }

  // ------------------------------------------------------------------ what it adds up to
  standing(loc: string): Standing { const c = this.cache.get(loc), t = Math.floor(this.g.hour); if (c && c.t === t) return c.v; const s = this.soc.settlements.get(loc), v: Standing = { love: 0, awe: 0, dread: 0 }; let n = 0; if (s) for (const i of s.people) { const m = this.g.byId(i)?.mind; if (!m || m.babe) continue; v.love += m.opinion; v.awe += m.awe; v.dread += m.dread; n++; } if (n) { v.love = Math.round(v.love / n); v.awe = Math.round(v.awe / n); v.dread = Math.round(v.dread / n); } this.cache.set(loc, { t, v }); return v; }
  word(v: Standing): string { if (v.love > 30 && v.awe > 34) return 'Revered'; if (v.dread > 45 && v.love < -10) return 'A nightmare'; if (v.love < -38) return 'Hated'; if (v.dread > 32) return 'Feared'; if (v.love > 32) return 'Loved'; if (v.awe > 34) return 'Spoken of'; if (v.love > 12) return 'Liked'; if (v.love < -14) return 'Disliked'; if (v.awe + v.dread > 14) return 'Known'; return 'A stranger'; }
  /** what one person feels, in words they would not use to your face */
  feeling(a: Actor): string { const m = a.mind!, o = m.opinion; if (m.foes.includes(this.g.player.id)) return 'wants you dead'; if (o > 60 && m.awe > 45) return 'reveres you'; if (o > 70) return 'would walk into a fire for you'; if (m.dread > 60 && o < 0) return 'is terrified of you'; if (o < -70) return 'hates you'; if (o > 40) return m.awe > 30 ? 'looks up to you' : 'is fond of you'; if (o < -35) return 'despises you'; if (m.dread > 40) return 'is afraid of you'; if (m.awe > 40) return o < -5 ? 'resents how good you are' : 'is in awe of you'; if (o > 14) return 'likes you'; if (o < -10) return 'does not trust you'; return m.heard.length ? 'has heard of you' : 'does not know you'; }
  /** what they call you here */
  name(loc?: string): string {
    const key = loc ?? '*', c = this.names.get(key); if (c && c.t === this.g.day) return c.v; const D = this.deeds.filter((d) => d.seen && (!loc || d.known.includes(loc))), n = (k: DeedKind) => D.filter((d) => d.k === k).length, best: [number, string][] = [[1, 'the Red Scarf']]; const b = [...D].reverse().find((d) => d.k === 'beast' || d.k === 'boss'); if (b) best.push([6, `the Bane of ${(b.name ?? 'Something').replace(/^The /, 'the ')}`]); if (n('titan')) best.push([20, 'the Hill Feller']); if (n('free') >= 3) best.push([n('free') * 1.3, 'Chainbreaker']); if (n('kill') >= 5) best.push([n('kill') * 1.5, 'the Butcher in Red']); else if (n('kill') >= 2) best.push([n('kill') * 1.7, 'the Red Hand']); if (n('gift') >= 4) best.push([n('gift') * 0.9, 'the Open Hand']); if (n('kept') >= 3) best.push([n('kept') * 1.5, 'the One Who Comes Back']); if (n('wreck') >= 3) best.push([n('wreck') * 1.4, 'the Roof Breaker']); if (n('defend') >= 4) best.push([n('defend') * 1.1, 'the Wall in Red']); if (n('theft') >= 3) best.push([n('theft') * 1.2, 'Light Fingers']); if (n('rider') >= 2) best.push([n('rider') * 2.2, 'the Drake Rider']);
    const v = best.sort((x, y) => y[0] - x[0])[0][1]; this.names.set(key, { t: this.g.day, v }); return v;
  }
  /** would they serve you, and for how much */
  terms(a: Actor): { ok: boolean; k: number; line: string } {
    const m = a.mind!, o = m.opinion;
    if (m.foes.includes(this.g.player.id) || o < -62 && m.dread < 55) return { ok: false, k: 1, line: voiced(a, { noble: 'My house has no dealings with you. Leave.', clergy: 'Our stores are closed to one of your reputation.', merchant: 'My coin box stays shut to you. Take your trade elsewhere.', martial: 'Move along. Nothing here for you.', common: ['We don’t serve you here.', 'Take your silver somewhere else.'], outcast: 'Save your breath. Nothing on this rack is yours.' }) };
    const k = clamp(1 - o * 0.0032 - m.dread * 0.0022, 0.62, 1.45);
    return {
      ok: true,
      k,
      line: m.dread > 55 && o < 10
        ? voiced(a, { noble: 'Take what you came for and spare this house.', clergy: 'Take what you need and leave in peace.', merchant: 'Take it at cost. Just leave my shop standing.', martial: 'Take your pick and clear out.', common: 'Take whatever you want. Don’t hurt my kin.', outcast: 'Here, take it. Keep your blade down.' })
        : o > 60
          ? voiced(a, { noble: 'Consider half the price a mark of my esteem.', clergy: 'Take half off. You have earned this house’s gratitude.', merchant: 'Half price for you today, and gladly.', martial: 'Half rate for a proven ally.', common: 'Put half your coin back. You’ve done enough for us.', outcast: 'Half price for you. One good turn deserves another.' })
          : '',
    };
  }
  challenge(a: Actor) {
    const m = a.mind!, d = [...this.deeds].reverse().find((q) => q.k === 'kill' && q.who !== undefined && (m.kin.includes(q.who) || m.parents.includes(q.who)));
    if (d) return voiced(a, { noble: `You slew ${d.name}. Draw your steel and answer for it.`, clergy: `You shed ${d.name}’s blood. Face the reckoning.`, martial: `For ${d.name}. Stand and fight.`, common: `You killed ${d.name}. I haven’t forgotten.`, outcast: `Remember ${d.name}? Now it’s your turn.` });
    return byTone(a, { warm: 'I wish it had not come to steel, yet here we are.', blunt: 'Draw your weapon. I am done waiting.', sly: 'You never watched your back closely enough.', wary: 'Keep your hands where I can see them.' });
  }
  /** a face as you go past */
  greet(a: Actor): { say: string; act: 'cheer' | 'bow' | 'spit' | 'cower' | 'nod' | '' } | null {
    const m = a.mind!, o = m.opinion, r = Math.random(), g = this.g, n = this.name(this.soc.life.here(a) || undefined), seed = Math.floor(r * 13);
    if (m.job === 'child') return m.dread > 50 ? { say: pick(['Hide! It’s them!', 'Please don’t look at me!']), act: 'cower' } : m.awe > 25 || o > 25 ? { say: pick([`${up(n)}! Show us a sword swing!`, 'Can I carry your pack? I’m strong!', 'When I grow up I want a red scarf too.']), act: 'cheer' } : r < 0.4 ? { say: pick(['Are you a knight or a trader?', 'Why is your scarf so long?', 'Have you seen any wolves on the road?']), act: '' } : null;
    if (m.foes.includes(g.player.id)) return { say: voiced(a, { noble: 'Do not cross my path again.', clergy: 'Your sins are remembered here.', merchant: 'Stay clear of my stall.', martial: 'Keep walking. My blade is loose.', common: 'I know your face. Keep moving.', outcast: 'Turn your back again. See what happens.' }, seed), act: 'spit' };
    if (m.dread > 58 && o < 15) return { say: voiced(a, { noble: 'We want no quarrel with you. Pass in peace.', clergy: 'Spare us. We hold nothing against you.', merchant: 'Keep your blade sheathed. Take what you need.', martial: 'Steady. I am not drawing on you.', common: ['Please, I’ve got children at home.', `It’s ${n}. Look down and keep walking.`], outcast: 'Don’t look at me. I saw nothing.' }, seed), act: 'cower' };
    if (o > 55 && m.awe > 40) return { say: voiced(a, { noble: `${up(n)}, this house is honoured by your presence.`, clergy: `May the light guard your steps, ${n}.`, merchant: `No charge at my stall today, ${n}.`, martial: `Good steel, ${n}. The watch salutes you.`, common: [`${up(n)}! You’re always welcome at our hearth.`, `Wait till the street hears I spoke with ${n}.`], outcast: `Respect, ${n}. You stood up when others hid.` }, seed), act: 'bow' };
    if (o > 48) return { say: byTone(a, { warm: ['Good to see you back on your feet.', 'Well met! Stay for supper if you can.'], blunt: ['Back again? Good.', 'About time you showed up.'], sly: [`Good timing, ${n}. Town’s been busy.`, 'Always glad to keep on your good side.'], wary: ['Glad it’s you coming up the road and not raiders.', 'Good to see a friendly blade.'] }, seed), act: 'cheer' };
    if (o < -55) return { say: voiced(a, { noble: 'Have you no shame showing your face here?', clergy: 'The bells remember what you did.', merchant: 'Take your silver somewhere else.', martial: 'Keep your hands off your hilt, butcher.', common: ['Butcher.', 'You’ve got a nerve walking this lane.'], outcast: 'Even crows wouldn’t share a camp with you.' }, seed), act: 'spit' };
    if (m.awe > 40) return { say: voiced(a, { noble: `So the tales of ${n} were not exaggerated.`, clergy: `They speak of ${n} in the chapter house.`, merchant: `Good for trade having ${n} on our roads.`, martial: `Heard you settled them cleanly. Well struck.`, common: `That’s ${n} from the songs.`, outcast: `Folks talk about ${n} even in the alleys.` }, seed), act: 'nod' };
    if (o < -20) return r < 0.6 ? { say: byTone(a, { warm: 'I hoped you’d make better choices.', blunt: 'Keep walking.', sly: 'Watching the doors while you’re here.', wary: 'Stay on your side of the lane.' }, seed), act: '' } : null;
    if (o > 16) return r < 0.6 ? { say: byTone(a, { warm: 'Good morning. Safe roads to you.', blunt: 'Morning. Mind the wet cobbles.', sly: 'Quiet day so far. Let me know if you hear news.', wary: 'Keep an eye out past the gate.' }, seed), act: 'nod' } : null;
    return null;
  }

  // ------------------------------------------------------------------ consequences, daily
  dawn() {
    const g = this.g, soc = this.soc, r = soc.rng; for (const s of soc.settlements.values()) { if (s.ruined) continue; const v = this.standing(s.id); if (!this.statues.includes(s.id) && v.love > 34 && v.awe > 36 && hypot2(g.player.x - s.x, g.player.z - s.z) > s.r + 40) { if (soc.statue(s)) { this.statues.push(s.id); soc.record('player', `${s.name} raised a stone statue of ${this.name(s.id)} at the market edge.`, { loc: s.id, big: true }); } } }
    for (const a of g.actors) { const m = a.mind; if (!m) continue; m.dread *= 0.985; m.awe *= 0.993; if (Math.abs(m.opinion) < 40 && r.chance(0.3)) m.opinion = Math.round(m.opinion * 0.95); } if (this.hunted > 0) this.hunted--; this.cache.clear();
  }
  /** people paid to find you. They are not rude about it. */
  hunters() { const g = this.g, r = this.soc.rng; if (this.hunted > 0 || g.realm.id !== 'over' || g.dead || g.companions.length > 5) return; const f = Object.keys(this.bounty).filter((k) => this.bounty[k] >= 110).sort((a, b) => this.bounty[b] - this.bounty[a])[0]; if (!f || !r.chance(0.045)) return; if (this.soc.at(g.player.x, g.player.z, 40)) return; this.hunted = 3; g.ambush(f, clamp(2 + Math.floor(this.bounty[f] / 160), 2, 5)); }
  save() { return { deeds: this.deeds, statues: this.statues, bounty: this.bounty, next: this.next, hunted: this.hunted }; }
  load(d: Partial<ReturnType<Repute['save']>> | undefined) { if (!d) return; this.deeds = d.deeds ?? []; this.statues = d.statues ?? []; this.bounty = d.bounty ?? {}; this.next = d.next ?? 1; this.hunted = d.hunted ?? 0; }
}
