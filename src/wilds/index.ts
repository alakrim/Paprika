// Life in the open: the herds and what eats them, people going places, and small things happening by the road.
import { clamp, hypot2, Rng } from '../core/math';
import { shortName, firstName } from '../game/data';
import type { Game } from '../game/game';
import type { Quest } from '../game/hero';
import type { Mark, Option, Part } from '../game/parts';
import { Actor, makePerson } from '../sim/actor';
import type { Party } from '../sim/society';
import { ATLAS_BY_ID } from '../world/atlas';
import { WILD_PLACES } from '../world/atlas-wilds';
import { Ecology } from './ecology';
import { scenes, Scene } from './encounters';
import { Folk, mourned, Trip } from './folk';
import { Herd, Herds } from './herds';
import { funeral, kinds, Kind, Road } from './travellers';

const MAX_TRIPS = 5, MAX_SCENES = 2;

export class Wilds implements Part {
  id = 'wilds';
  eco!: Ecology; herds!: Herds; folk: Folk; private K: Kind[] = []; private S: Scene[] = []; private byK = new Map<string, Kind | Scene>();
  private dead: { name: string; town: string; kin: number[] }[] = []; private known: string[] = []; private cull: Record<string, number> = {};
  private made = new Map<number, [number, number]>(); private drove = new Map<number, Herd>(); private t = 0; private seeded = false;
  private rng = new Rng('wild-hours');
  constructor(private g: Game) { this.folk = new Folk(g); }

  private get works(): any { return this.g.parts.get('works'); }
  private setup() {
    if (this.eco) return; const g = this.g; this.eco = new Ecology(g); this.herds = new Herds(g, this.eco);
    const road: Road = { grave: (loc, name, by) => !!this.works?.grave?.(loc, name, by), survey: (loc) => this.works?.survey?.(loc) ?? null, wolves: (x, z) => this.eco.at(x, z).w };
    this.K = kinds(this.folk, road); this.S = scenes(this.folk, road); for (const k of this.K) this.byK.set(k.id, k); for (const s of this.S) this.byK.set('e:' + s.id, s);
  }
  private get mine() { return this.g.soc.parties.filter((p) => p.part === 'wilds'); }

  /** in a brand new world the keepers are made by society, just after this */
  private fresh = false;
  settle() { this.setup(); this.fresh = true; }
  begin() {
    this.setup(); const g = this.g, over = g.over;
    // the people who keep the waysides. A new world has them already; an older save has never heard of them
    const ids = new Set(WILD_PLACES.map((p) => p.id)), have = new Set<string>(); for (const a of g.actors) if (a.mind) have.add(a.name);
    const r = new Rng('keepers');
    for (const n of over.spots) {
      if (n.kind !== 'npc' || !ids.has(n.loc)) continue; const d = n.data as any; if (this.known.includes(d.name)) continue; this.known.push(d.name); if (have.has(d.name) || this.fresh) continue;
      const a = makePerson(r, d.race ?? 'human', d.faction ?? 'free', d.role ?? 'artisan', 4); a.name = d.name; const m = (g.soc as any).mind(r, n.loc, d.role ?? 'artisan', a); a.mind = m; Object.assign(m, { named: true, lines: d.lines, workSpot: n, bed: { x: n.x, z: n.z } }); a.x = n.x; a.y = n.y; a.z = n.z; a.yaw = n.yaw; g.add(a);
    }
    if (!this.seeded) { this.seeded = true; this.underway(); }
  }
  /** nobody starts a journey the morning you wake. Some are already half way */
  private underway() {
    for (const id of ['tinker', 'letters', 'players', 'drovers']) {
      const p = (this.byK.get(id) as Kind).start(); if (!p || p.route.length < 4) continue; // where you might come across them: a bowshot or two off, not on your boots
      const P = this.g.player, want = 110 + this.rng.range(0, 160); let i = 1, best = 1e9; for (let k = 1; k < p.route.length - 2; k++) { const v = Math.abs(hypot2(p.route[k][0] - P.x, p.route[k][1] - P.z) - want); if (v < best) { best = v; i = k; } } if (best > 1e8) continue; p.i = i + 1; [p.x, p.z] = p.route[i];
      this.g.soc.alive(p).forEach((a, k) => { if (a.active) return; a.x = p.x + k * 1.2; a.z = p.z + k; a.y = this.g.over.h(a.x, a.z); });
    }
  }

  // ------------------------------------------------------------------ time
  hour() {
    this.setup(); const g = this.g, F = this.folk, soc = g.soc, now = F.now(), night = g.hour >= 21 || g.hour < 5;
    this.eco.hour(soc.life.season());
    for (const p of this.mine) {
      const d = p.data as Trip;
      if (d.k.startsWith('e:')) { const m = soc.alive(p); if (now >= (d.stay ?? 0) || !m.length) { (this.byK.get(d.k) as Scene | undefined)?.end(p, d, m); this.end(p); } continue; }
      p.camp = night;
      // a road that is taking a month is a road nobody is on
      if (now - d.since > 24 * 12) { F.finish(p); continue; }
      if (d.k === 'drovers' && d.n && !night && this.eco.hungry(this.eco.at(p.x, p.z)) && this.rng.chance(d.walk && F.near(p, 40) ? 0.02 : 0.09)) { d.n--; this.eco.hunted(p.x, p.z, 'g', -0.5); if (!d.met) { d.met = 1; soc.record('trade', `Wolves are taking the ${p.name.replace(/^The /, '')} one beast at a time.`, { loc: p.from }); } }
    }
    this.setOut();
    if (this.dead.length && this.rng.chance(0.3)) funeral(F, this.dead.shift()!);
    this.quests(); F.sweep();
  }
  /** who leaves today */
  private setOut() {
    const F = this.folk, g = this.g;
    if (g.hour >= 5 && g.hour < 18 && F.parties(false).length < MAX_TRIPS && this.rng.chance(0.45)) {
      const open = this.K.filter((k) => k.weight > 0 && !F.has(k.id)); if (open.length) { const k = this.rng.weighted(open.map((q) => [q, q.weight] as const)); k.start(); }
    }
    if (F.parties(true).length < MAX_SCENES && this.rng.chance(0.12)) { const open = this.S.filter((s) => !F.has('e:' + s.id)); if (open.length) this.rng.pick(open).start(); }
  }
  /** force one onto the road: for tests, and for anybody else who wants a tinker */
  send(k: string): Party | null { this.setup(); const q = this.byK.get(k) ?? this.byK.get('e:' + k); return q ? q.start() : null; }
  funeralFor(name: string, town: string, kin: number[]) { this.setup(); return funeral(this.folk, { name, town, kin }); }
  private end(p: Party) { const r = this.made.get(p.id); if (r) { this.g.soc.raze(r); this.made.delete(p.id); } this.folk.finish(p); }

  day() {
    this.setup(); const g = this.g, soc = g.soc, season = soc.life.season(), E = this.eco;
    E.day(season); E.towns();
    for (const r of E.R) {
      if (E.hungry(r) && this.rng.chance(0.22)) {
        const s = E.prey(r); if (!s) continue; const took = Math.min(s.store.food, 4 + r.w * 2); s.store.food -= took; r.g += 1.5; r.bit = g.day;
        const P = this.folk.residents(s); for (const a of this.rng.shuffle(P).slice(0, 3)) soc.life.scare(a, 'beasts', 0.45, 'Wolves in the yard at night.');
        soc.record('raid', `Wolves came down on ${s.name} and took ${this.rng.pick(['two sheep and a goat', 'the best ewe', 'every hen', 'a calf, and the dog that argued', 'what was hanging in the smokehouse'])}.`, { loc: s.id });
      } else if (E.cap(r) > 20 && r.g < E.cap(r) * 0.15 && g.day - r.hush > 8) { const s = E.prey(r); if (s) { r.hush = g.day; soc.record('life', `The hunters of ${s.name} say the woods have gone quiet. They say it over very thin soup.`, { loc: s.id }); } }
    }
    // an army coming through leaves the ground black for a while
    for (const e of soc.log) if (e.day === g.day - 1 && (e.kind === 'war' || e.kind === 'raid') && e.x !== undefined && e.z !== undefined && e.big) E.scorch(e.x, e.z, 0.2);
    // word of a death reaches kin who live a long way from the rest of them
    for (const a of g.actors) {
      const m = a.mind; if (!m || this.dead.length >= 3) continue; const n = m.memory[m.memory.length - 1]; if (!n || n.day < g.day - 1) continue; const name = mourned(n.text); if (!name) continue; if (this.dead.some((d) => d.name === name) || !this.rng.chance(0.3)) continue;
      const far = m.kin.map((i) => g.byId(i)).find((q) => q?.mind && q.alive && q.mind.home !== m.home); if (far?.mind) this.dead.push({ name, town: far.mind.home, kin: [a.id] });
    }
  }
  death(a: Actor, killer: Actor | null) {
    if (!this.eco) return;
    if (!a.mind && a.faction === 'beast' && a.realm === 'over') { const w = a.sp.body === 'wolf'; if (w || ['deer', 'horse', 'boar'].includes(a.sp.body)) { this.eco.hunted(a.x, a.z, w ? 'w' : 'g'); if (w && (killer === this.g.player || killer?.companion)) for (const q of this.g.hero.quests) if (q.part === 'wilds' && q.id.startsWith('cull-') && !q.done) { q.have++; if (q.have >= q.need) { q.done = true; q.goal = `Tell ${q.giver} the wolves are fewer`; const gv = this.g.byId(q.giverId); if (gv) q.at = { x: gv.x, z: gv.z }; this.g.toast('That is enough of them. ' + q.goal + '.'); } } } }
  }
  private quests() {
    const g = this.g; for (const q of [...g.hero.quests]) {
      if (q.part !== 'wilds' || q.turned) continue; const gv = g.byId(q.giverId), who = q.who ? g.byId(q.who) : null;
      if (!gv?.alive) { g.hero.quests = g.hero.quests.filter((k) => k !== q); g.toast(`${q.giver} is dead. Nobody is waiting for that now.`); }
      else if (q.who && !q.done && !who?.alive) { q.done = true; q.goal = `Take ${q.giver} the bad news`; q.reward.gold = Math.round(q.reward.gold / 2); }
    }
  }
  turned(q: Quest, giver: Actor) { if (q.id.startsWith('cull-')) { const s = this.g.soc.home(giver); if (s) s.unrest = clamp(s.unrest - 4, 0, 100); this.g.soc.record('player', `The wolves that troubled ${s?.name ?? 'the valley'} have been thinned by a person in a red coat.`, { loc: s?.id }); } }

  // ------------------------------------------------------------------ talking
  talk(a: Actor): Option[] {
    const g = this.g, out: Option[] = []; if (!a.mind || !this.eco) return out;
    const p = a.party ? g.soc.parties.find((q) => q.id === a.party) : null;
    if (p?.part === 'wilds') {
      const d = p.data as Trip, k = this.byK.get(d.k); if (!k) return out;
      if (d.k.startsWith('e:')) { out.push({ text: 'What are you doing out here?', act: () => (k as Scene).line(d, a) }); out.push(...(k as Scene).talk(p, a, d)); }
      else {
        out.push({ text: 'Where are you going?', act: () => (k as Kind).line(d, p) });
        out.push(...((k as Kind).talk?.(p, a, d) ?? []));
        out.push({ text: 'What news from the road?', act: () => (d.news.length ? this.rng.pick(d.news) : g.soc.gossip(a)) });
        const purse = Math.round(p.gold + a.mind.gold * 0.7); if (purse > 0 && !d.robbed) out.push({ text: 'Your purse. Now.', act: () => this.rob(p, a) });
      }
    } else if (!a.party) {
      // somebody at home with a trouble that came in off the road
      const s = g.soc.home(a); if (s && a.mind.at === null && a.mind.job !== 'child' && a.mind.opinion > -15) {
        const r = this.eco.at(s.x, s.z), id = `cull-${s.id}-${r.bit}`;
        if (r.bit && g.day - r.bit < 5 && (s.ruler === a.id || a.id % 4 === 0) && !g.hero.quests.some((q) => q.id === id)) out.push({ text: 'Trouble with the stock?', act: () => { g.accept({ id, giver: a.name, giverId: a.id, from: s.id, text: `Wolves have been at ${s.name}. Thin them out in the country round about. Three would be a start.`, kind: 'part', part: 'wilds', goal: `Kill three wolves in the country round ${s.name}`, at: { x: r.x, z: r.z }, target: s.id, need: 3, have: 0, done: false, turned: false, reward: { gold: Math.round(15 + Math.min(40, s.gold * 0.1)), xp: 130, tier: 2 } }); return 'Three. They come at night and they are not embarrassed about it.'; } });
        const run = this.folk.parties(false).find((q) => (q.data as Trip).k === 'lovers'), who = run ? (run.data as Trip).who! : []; const child = who.map((i) => g.byId(i)).find((c) => c?.mind && a.mind!.kids.includes(c.id));
        if (run && child?.mind && !g.hero.quests.some((q) => q.id === `elope-${child.id}`)) out.push({ text: 'You look worried.', act: () => { g.accept({ id: `elope-${child.id}`, giver: a.name, giverId: a.id, from: s.id, text: `${shortName(child.name)} has gone, on the ${ATLAS_BY_ID[run.to]?.name ?? 'long'} road, with somebody. Find them. Just tell me they are alive.`, kind: 'part', part: 'wilds', goal: `Find ${child.name} on the road to ${g.soc.nm(run.to)}`, at: { x: run.x, z: run.z }, who: child.id, target: run.to, need: 1, have: 0, done: false, turned: false, reward: { gold: Math.round(10 + a.mind!.gold * 0.5), xp: 110, tier: 1.8 } }); return 'Do not drag them back. I am not asking that. I am not asking that yet.'; } });
      }
    }
    return out;
  }
  private rob(p: Party, a: Actor): string {
    const g = this.g, d = p.data as Trip, M = g.soc.alive(p), guard = M.find((q) => q !== a && ['guard', 'warrior'].includes(q.mind!.job));
    if (guard && g.player.level < guard.level + 2 && this.rng.chance(0.6)) { guard.target = g.player; guard.alert = 8; guard.provoked.add(g.player.id); d.robbed = 1; return 'That is what he is for.'; }
    let took = p.gold; p.gold = 0; for (const q of M) { took += q.mind!.gold * 0.7; q.mind!.gold *= 0.3; q.mind!.opinion = clamp(q.mind!.opinion - 60, -100, 100); g.soc.life.scare(q, 'road', 0.7, 'Robbed on the road by somebody in a red coat.'); }
    d.robbed = 1; g.hero.gold += Math.round(took); g.soc.repute.did('theft', `robbed ${p.name.replace(/^The /, 'the ')} on the road`, { who: a, x: p.x, z: p.z }); if (d.k === 'taxman') { const s = g.soc.settlements.get(d.at!); if (s) s.unrest += 5; }
    return `... ${Math.round(took)} coin. There. I will remember the coat.`;
  }
  met(a: Actor): string | null {
    const g = this.g; if (!a.mind) return null;
    for (const q of g.hero.quests) {
      if (q.part !== 'wilds' || q.done || q.turned || q.who !== a.id) continue;
      if (q.id.startsWith('post-')) { q.done = q.turned = true; q.have = 1; g.hero.gold += q.reward.gold; g.xp(q.reward.xp); a.mind.joy = clamp(a.mind.joy + 14, -100, 100); a.mind.opinion = clamp(a.mind.opinion + 20, -100, 100); g.soc.remember(a, `A stranger brought me a letter from ${q.giver}.`); const gv = g.byId(q.giverId); if (gv) g.soc.life.bind(a, gv, 12); g.audio.sfx('discover'); return `For me? From ${shortName(q.giver)}? ... Here, the carrier's fee, I would only have paid him. Excuse me. I am going to read it somewhere with a door.`; }
      if (q.id.startsWith('elope-')) { q.done = true; q.goal = `Tell ${q.giver} that ${shortName(a.name)} is alive`; const gv = g.byId(q.giverId); if (gv) q.at = { x: gv.x, z: gv.z }; return `${shortName(q.giver)} sent you. Of course. Say I am alive. Say I am fed. Do not say which way we went, they will have guessed.`; }
    }
    return null;
  }

  // ------------------------------------------------------------------ near the player
  arrived(p: Party, members: Actor[], near: boolean) {
    void near; this.setup(); const d = p.data as Trip; if (d.k.startsWith('e:')) return; const k = this.byK.get(d.k) as Kind | undefined; if (!k) return this.folk.finish(p);
    // they stop a while. Arriving and leaving in the same breath is for armies
    const now = this.folk.now(); if (d.stay === undefined) { d.stay = now + 3; return; } if (now < d.stay) return; k.arrive(p, members, d);
  }
  update(dt: number) {
    const g = this.g; if (!this.eco) return; this.herds.update(dt);
    if (g.realm.id !== 'over') return;
    this.t -= dt;
    // fires where people have stopped for the night
    if (g.env && g.env.night > 0.4) for (const p of g.soc.parties) if (p.part === 'wilds' && p.camp && Math.abs(p.x - g.player.x) < 70 && Math.abs(p.z - g.player.z) < 70 && Math.random() < dt * 9) { const y = g.over.h(p.x, p.z); g.fx.flame(p.x, y + 0.15, p.z, 0.8); if (Math.random() < 0.08) g.fx.light(p.x, y + 1, p.z, 0xff9040, 1.2, 9, 1.4); }
    if (this.t > 0) return; this.t = 1;
    const P = g.player;
    for (const p of g.soc.parties) {
      if (p.part !== 'wilds') continue; const d = p.data as Trip, dist = hypot2(p.x - P.x, p.z - P.z);
      const k = this.byK.get(d.k) as Scene | undefined;
      if (k?.draw && dist < 110 && !this.made.has(p.id)) this.made.set(p.id, g.soc.raise(p.from, p.x + 2, p.z + 0.5, 'scene' + p.id, (b) => { if (k.draw === 'cart') { b.cart(0, 0, 0.6, 'crates'); b.box('earth', 0, -0.05, 0, 2.6, 0.18, 2.2, { color: 0x3a2a1c, solid: false }); b.crate(2.2, 1.4, 0.8); b.sacks(-1.8, 1.8); } else { b.box('earth', 0, -0.1, 0, 0.9, 0.16, 2, { color: 0x3a2a1c, solid: false }); b.box('earth', 1.1, 0, 0, 0.8, 0.5, 1.6, { color: 0x4a3626, solid: false }); b.box('cloth', -1.3, 0, 0, 0.6, 0.35, 1.8, { color: 0xc8b898, solid: false }); b.box('wood', 1.1, 0.4, 0.5, 0.08, 1.1, 0.08, { roll: 0.3, solid: false }); } }, 8, true));
      // the herd a drover is actually driving
      if (d.k === 'drovers' && d.n) { const h = this.drove.get(p.id); if (dist < 62 && (!h || !h.m.length)) { const n = this.herds.make('ox', Math.min(d.n, 6), p.x - 3, p.z - 3, this.eco.at(p.x, p.z), false, p.id); if (n) this.drove.set(p.id, n); } else if (h) { h.x = p.x - 3; h.z = p.z - 3; } }
    }
    for (const [id, h] of this.drove) if (!g.soc.parties.some((p) => p.id === id && (p.data as Trip).n)) { h.drove = undefined; this.drove.delete(id); }
    for (const [id, r] of this.made) if (!g.soc.parties.some((p) => p.id === id)) { g.soc.raze(r); this.made.delete(id); }
  }
  prompts(put: (x: number, y: number, z: number, d: number, label: string, act: () => void, sub?: string) => void) {
    const g = this.g, P = g.player; if (g.realm.id !== 'over') return;
    const at = (id: string, lx: number, lz: number) => { const a = ATLAS_BY_ID[id]; return { x: a.x + lx, z: a.z + lz }; }, close = (q: { x: number; z: number }, d = 3) => Math.abs(q.x - P.x) < d && Math.abs(q.z - P.z) < d;
    for (const [lx, to] of [[-11, 14], [14, -11]] as const) { const q = at('slow-ferry', lx, 0); if (close(q)) put(q.x, P.y + 1, q.z, 3, 'Ring for the ferry', () => { if (this.works?.ferryOut?.()) { g.toast('The rope is down. Nobody is crossing on that.'); return; } const t = at('slow-ferry', to, 0); g.place(P, t.x, t.z); g.toast('It goes when he goes. Presently, he goes.'); g.audio.sfx('discover'); }, 'the barge'); }
    const box = at('toll-bridge', 7.4, 3.6); if (close(box)) put(box.x, P.y + 1, box.z, 2.4, 'Pay the toll', () => { if (g.hero.gold < 1) { g.toast('You owe the box. The box has been owed before.'); return; } g.hero.gold--; const s = g.soc.settlements.get('ysmere'); if (s) s.gold += 1; g.toast('One coin, into the dark. Somewhere, somebody is marginally better off.'); }, '1 coin');
    const oak = at('post-oak', 0, -0.2); if (close(oak, 3.5)) put(oak.x, P.y + 1, oak.z, 3.5, 'Read a letter', () => g.toast(this.letter()), 'nailed to the oak');
  }
  private letter(): string {
    const F = this.folk, r = this.rng, T = F.towns(); if (!T.length) return 'Only the nail.'; for (let i = 0; i < 8; i++) { const a = this.rng.pick(this.rng.pick(T).people), p = this.g.byId(a); if (!p?.mind) continue; const q = p.mind.kin.map((k) => this.g.byId(k)).find((k) => k?.mind && k.mind.home !== p.mind!.home); if (!q?.mind) continue; const n = p.mind.memory[p.mind.memory.length - 1]?.text; return `"${shortName(q.name)}. ${n ? n + ' ' : ''}${r.pick(['Write back.', 'Do not write back.', 'The offer stands, leaning.', 'Keep the boots.'])} ${shortName(p.name)}, of ${this.g.soc.nm(p.mind.home)}."`; }
    return `"To whoever: the key is under the other stone. ${firstName(r, 'human')}."`;
  }
  marks(): Mark[] {
    const g = this.g, out: Mark[] = []; if (!this.eco) return out;
    for (const p of g.soc.parties) { if (p.part !== 'wilds') continue; const d = hypot2(p.x - g.player.x, p.z - g.player.z); if (d > 260) continue; const k = this.byK.get((p.data as Trip).k); if (!k) continue; out.push({ x: p.x, z: p.z, ch: 'ch' in k ? k.ch : '?', color: 'color' in k ? k.color : 0xe0d0a0, name: p.name }); }
    return out;
  }
  pages = [{ id: 'abroad', name: 'Abroad', draw: (w: HTMLElement) => {
    const g = this.g; let h = '<div><h3>On the road</h3>';
    for (const p of g.soc.parties) if (p.part === 'wilds') { const d = p.data as Trip; h += `<div class="ev">${p.name}${d.k.startsWith('e:') ? `, somewhere near ${g.soc.nm(p.from)}` : `, ${p.camp ? 'camped' : 'walking'} toward ${g.soc.nm(p.to)}`}.</div>`; }
    h += '</div><div><h3>The country</h3>';
    const near = this.eco.at(g.player.x, g.player.z); for (const r of this.eco.R) if (r === near || (this.eco.hungry(r) && r.b !== 'sea')) { const s = this.eco.prey(r); h += `<div class="ev">${r === near ? 'Where you stand' : `Near ${s?.name ?? 'nowhere'}`}: ${r.g > this.eco.cap(r) * 0.6 ? 'game is plentiful' : r.g > this.eco.cap(r) * 0.25 ? 'game is thinner than it was' : 'the woods are very quiet'}, ${this.eco.hungry(r) ? 'and the wolves are hungry' : 'and the wolves are keeping to themselves'}.</div>`; }
    w.innerHTML += h + '</div>';
  } }];
  save() {
    if (!this.eco) return null; const F = this.folk;
    return { e: this.eco.save(), c: F.cast, l: F.leaving, r: F.rng.state, h: this.rng.state, d: this.dead, k: this.known, s: this.seeded };
  }
  load(d: any) {
    this.setup(); this.made.clear(); this.drove.clear(); this.herds.list.length = 0; this.known = []; this.dead = []; this.seeded = false; if (!d) return;
    this.eco.load(d.e); const F = this.folk; F.cast = d.c ?? {}; F.leaving = d.l ?? []; F.rng.state = d.r; this.rng.state = d.h; this.dead = d.d ?? []; this.known = d.k ?? []; this.seeded = !!d.s;
  }
}

export function makeWilds(g: Game): Part { return new Wilds(g); }
