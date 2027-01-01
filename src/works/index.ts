// The works of time. Towns that do well put things up, for money, with somebody's name on; towns that do badly let them go.
// What is kept is a short list of what stands where. The wood and stone are drawn again from that list, with the same seed, after loading.
import { clamp, hypot2, Rng } from '../core/math';
import { shortName } from '../game/data';
import type { Game } from '../game/game';
import type { Quest } from '../game/hero';
import type { Mark, Option, Part } from '../game/parts';
import type { Actor } from '../sim/actor';
import type { Settlement } from '../sim/society';
import { ATLAS, ATLAS_BY_ID } from '../world/atlas';
import { F } from '../world/realm';
import { mourned } from '../wilds/folk';
import { draw, plaqueAt, SPEC, Work, WorkKind } from './shapes';

export const MAX_WORKS = 45, MAX_PARTS = 2500;
const FERRY = { x: 8, z: 189 };
interface Weather { k: 'winter' | 'flood' | 'drought'; until: number }

export class Works implements Part {
  id = 'works';
  list: Work[] = []; fell: string[] = []; private next = 1; private rng = new Rng('works'); weather: Weather | null = null;
  private made = new Map<number, [number, number]>(); private dirty: number[] = []; private t = 0; private check = 0; private season = -1;
  private mourned: string[] = [];
  constructor(private g: Game) {}
  private get soc() { return this.g.soc; }
  private nm(w: { loc: string }) { return this.soc.nm(w.loc); }
  get parts() { let n = 0; for (const [a, b] of this.made.values()) n += b - a; return n; }

  // ------------------------------------------------------------------ geometry
  private redraw(w: Work) { if (!this.dirty.includes(w.id)) this.dirty.push(w.id); }
  private unmake(id: number) { const r = this.made.get(id); if (r) { this.soc.raze(r); this.made.delete(id); } }
  private make(w: Work, quiet = false) {
    this.unmake(w.id); const season = this.soc.life.season(), [px, pz] = plaqueAt(w.k);
    const range = this.soc.raise(w.loc, w.x, w.z, 'work' + w.id + ':' + w.seed, (b) => { b.at(0, 0, w.yaw, () => { draw(b, w, season); if (w.k !== 'fields' && w.k !== 'dyke') b.lore(px, pz, this.title(w), this.plaque(w)); }); }, SPEC[w.k].r + 6, quiet);
    this.made.set(w.id, range);
  }
  private drain(n: number, quiet = false) { for (let i = 0; i < n && this.dirty.length; i++) { const id = this.dirty.shift()!, w = this.list.find((q) => q.id === id); if (w) this.make(w, quiet); else this.unmake(id); } }
  private title(w: Work) { const n = SPEC[w.k].name; return w.k === 'yard' ? `The burying ground at ${this.nm(w)}` : w.st === 'build' ? `A ${n}, going up` : w.st === 'ruin' ? `What is left of a ${n}` : w.st === 'hurt' ? `A ${n}, knocked about` : w.k === 'rot' ? 'A boarded house' : `The ${n} at ${this.nm(w)}`; }
  private plaque(w: Work) {
    if (w.k === 'yard') return (w.names ?? []).map((n) => n + '.').join(' ') + ' Fresh ground waits along the east wall.';
    if (w.k === 'rot') return 'Boarded shut after the last lean season.';
    const who = `${w.why} ${w.by ? `Paid for by ${w.by}.` : ''} Year ${w.year}.`;
    if (w.st === 'ruin') return `${w.tenant ? `${w.tenant === 'bandit' ? 'Outlaws have camped inside.' : 'Wolves have denned inside.'} ` : ''}Built in year ${w.year}${w.by ? ' with coin from ' + w.by : ''}, now fallen into ruin.`;
    return w.st === 'build' ? `${who} Still under construction.` : who;
  }

  // ------------------------------------------------------------------ where things can go
  private clear(x: number, z: number, r: number): boolean {
    const o = this.g.over; if (!o.inside(x, z, r + 8)) return false; const h = o.h(x, z); if (h < 0.5) return false;
    for (let i = 0; i < 8; i++) { const a = i * 0.785, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, q = o.h(px, pz); if (Math.abs(q - h) > 1.3 || o.waterAt(px, pz) > q) return false; }
    for (const w of this.list) if (hypot2(w.x - x, w.z - z) < r + SPEC[w.k].r + 2) return false;
    for (const rd of this.soc.roads) for (let i = 0; i < rd.pts.length; i += 2) if (Math.abs(rd.pts[i][0] - x) < r + 4 && Math.abs(rd.pts[i][1] - z) < r + 4) return false;
    return true;
  }
  /** just outside the edge, where new things go. d = how far past it */
  private outside(s: Settlement, r: number, d = 0): { x: number; z: number; yaw: number } | null {
    // each town has a side it prefers to grow on, so that new things make a quarter and not a sprinkle
    let side = 0; for (let i = 0; i < s.id.length; i++) side = (side * 31 + s.id.charCodeAt(i)) % 628;
    for (let i = 0; i < 32; i++) { const a = i < 20 ? side / 100 + this.rng.range(-0.7, 0.7) : this.rng.range(0, 6.283), q = s.r + r + d + this.rng.range(1, 16 + i), x = s.x + Math.cos(a) * q, z = s.z + Math.sin(a) * q; if (!ATLAS.some((p) => p.id !== s.id && hypot2(p.x - x, p.z - z) < p.r + r) && this.clear(x, z, r)) return { x: Math.round(x), z: Math.round(z), yaw: Math.atan2(s.x - x, s.z - z) }; }
    return null;
  }
  private add(k: WorkKind, loc: string, at: { x: number; z: number; yaw: number }, o: Partial<Work> = {}): Work | null {
    if (this.list.length >= MAX_WORKS) { const old = this.spare(k); if (!old) return null; this.remove(old); }
    const w: Work = { id: this.next++, k, loc, x: at.x, z: at.z, yaw: at.yaw, seed: this.rng.int(1, 99999), st: 'up', p: 1, day: this.g.day, year: this.soc.life.year(), by: '', why: '', ...o }; this.list.push(w); this.redraw(w); return w;
  }
  /** what gives way when the list is full: rubble first, then a field or a stone, then the oldest cheap thing */
  private spare(k: WorkKind): Work | undefined { const L = this.list; return L.find((w) => w.st === 'ruin' || w.k === 'dyke' || w.k === 'rot') ?? (k !== 'fields' && k !== 'stone' ? (L.filter((w) => w.k === 'stone').length > 2 ? L.find((w) => w.k === 'stone') : L.filter((w) => w.k === 'fields').length > 3 ? L.find((w) => w.k === 'fields') : L.find((w) => (w.k === 'well' || w.k === 'house' || w.k === 'granary' || w.k === 'palisade') && w.st !== 'build' && this.g.day - w.day > 12)) : undefined); }
  remove(w: Work) { this.unmake(w.id); this.list = this.list.filter((q) => q !== w); }
  private note(text: string) { this.fell.push(`Year ${this.soc.life.year()}. ${text}`); if (this.fell.length > 14) this.fell.shift(); }

  // ------------------------------------------------------------------ putting things up
  private patron(s: Settlement): Actor | null { let best: Actor | null = null; for (const i of s.people) { const a = this.g.byId(i); if (a?.mind && a.alive && a.mind.job !== 'child' && !a.mind.thrall && (!best || a.mind.gold + (a.id === s.ruler ? 20 : 0) > best.mind!.gold)) best = a; } return best; }
  /** what this town would put up next, and why */
  private want(s: Settlement): [WorkKind, string] | null {
    const g = this.g, has = (k: WorkKind) => this.list.some((w) => w.loc === s.id && w.k === k), count = (k: WorkKind) => this.list.reduce((n, w) => n + (w.loc === s.id && w.k === k ? 1 : 0), 0), r = this.rng, n = s.people.length, wilds = g.parts.get('wilds') as any;
    if (s.lastRaid > 0 && g.day - s.lastRaid < 10 && count('palisade') < 3) return ['palisade', r.pick([`Raised to fortify ${s.name} after the raid.`, 'Built to shield the outer lanes.', 'Stakes set around the outer yards.', 'Watchmen asked for a proper timber stockade.'])];
    if (wilds?.eco?.hungry(wilds.eco.at(s.x, s.z)) && !has('tower')) return ['tower', 'Built to watch for wolves along the ridge.'];
    if (s.store.food > 500 && !has('granary') && this.list.filter((w) => w.k === 'granary').length < 5 && r.chance(0.5)) return ['granary', 'Built to store surplus grain against lean winters.'];
    if (n >= s.target * 0.85 && count('house') < 4 && r.chance(0.7)) return ['house', r.pick(['Built for growing households in town.', 'New timber framing for crowded quarters.', 'Raised before winter sets in.', 'Built for newcomers settling in the lane.'])];
    const L: [WorkKind, string][] = [];
    if (!has('mill') && s.def?.yields?.food) L.push(['mill', 'Built to grind harvest grain faster.']);
    if (!has('chapel') && n > 10) L.push(['chapel', 'A quiet shrine for vows and winter prayers.']);
    if (!has('hall') && n > 18) L.push(['hall', 'Covered market hall to keep trade dry in rain.']);
    if (!has('well')) L.push(['well', 'A closer well for the outer cottages.']);
    if (!has('statue')) { const f = s.people.map((i) => g.byId(i)).filter((a): a is Actor => !!a?.mind && a.mind.fame > 45).sort((a, b) => b.mind!.fame - a.mind!.fame)[0]; if (f) L.push(['statue', `Raised to ${f.name}, who ${f.mind!.feats[f.mind!.feats.length - 1]?.text ?? 'earned town renown'}.`]); }
    if (count('house') < 5) L.push(['house', 'Funded from household savings.']);
    return L.length ? r.pick(L) : null;
  }
  /** start a building at a town. free: for tests */
  build(loc: string, kind?: WorkKind, free = false): Work | null {
    const s = this.soc.settlements.get(loc); if (!s || s.ruined) return null; const q = kind ? [kind, 'Built by town request.'] as [WorkKind, string] : this.want(s); if (!q) return null;
    const [k, why] = q, sp = SPEC[k], short = Math.max(0, sp.wood - s.store.wood), price = sp.gold + short * 3; if (!free && (s.gold < price + 40 || this.parts > MAX_PARTS - 180) || this.list.length >= MAX_WORKS && !this.spare(k)) return null;
    let at = k === 'well' || k === 'statue' ? this.outside(s, sp.r, -6) : null; at ??= this.outside(s, sp.r, k === 'palisade' ? 8 : 0); if (!at) return null;
    const P = this.patron(s); if (!free) { s.gold -= price; s.store.wood = Math.max(0, s.store.wood - sp.wood); if (P?.mind) { const own = Math.min(P.mind.gold * 0.4, sp.gold * 0.5); P.mind.gold -= own; s.gold += own; } }
    const w = this.add(k, loc, at, { st: 'build', p: 0, by: P ? `${P.name}` : `the people of ${s.name}`, why, own: s.faction }); if (!w) return null;
    if (P?.mind) this.soc.remember(P, `I funded a new ${sp.name} for the town.`);
    this.soc.record('found', `Work began on a ${sp.name} at ${s.name}, funded by ${w.by}.`, { loc }); return w;
  }
  private finish(w: Work) {
    const s = this.soc.settlements.get(w.loc), P = s ? s.people : []; w.st = 'up'; w.p = 1; w.day = this.g.day; this.redraw(w);
    if (s) { if (w.k === 'house') s.target += 3; s.unrest = clamp(s.unrest - 3, 0, 100); for (const i of P) { const a = this.g.byId(i); if (a?.mind) a.mind.joy = clamp(a.mind.joy + 5, -100, 100); } }
    this.soc.record('found', `The ${SPEC[w.k].name} at ${this.nm(w)} is complete.`, { loc: w.loc, big: w.k === 'bridge' || w.k === 'hall' || w.k === 'statue' });
  }
  private harm(w: Work, how: string, worse = false) {
    if (w.st === 'ruin' || w.k === 'yard' || w.k === 'fields' || w.k === 'dyke' || w.k === 'camp' || w.k === 'fair') return;
    w.st = worse || w.st === 'hurt' || w.st === 'build' ? 'ruin' : 'hurt'; w.day = this.g.day; this.redraw(w);
    if (w.st === 'ruin') { const t = `The ${SPEC[w.k].name} at ${this.nm(w)} was lost to ${how}.`; this.note(t); this.soc.record('found', t, { loc: w.loc }); const s = this.soc.settlements.get(w.loc); if (s) { if (w.k === 'house') s.target = Math.max(6, s.target - 3); s.unrest += 2; } } else this.note(`The ${SPEC[w.k].name} at ${this.nm(w)} was damaged by ${how}.`);
  }

  // ------------------------------------------------------------------ time
  hour() {
    const g = this.g;
    // one thing an hour gets looked at: has somebody set fire to it, or walked a troll through it
    if (this.list.length) { const w = this.list[this.check++ % this.list.length], r = this.made.get(w.id); if (r && r[1] > r[0] && w.st !== 'ruin' && g.over.parts.flags) { let dead = 0; for (let i = r[0]; i < r[1]; i++) if (g.over.parts.flags[i] & F.DEAD) dead++; const k = dead / (r[1] - r[0]); if (k > 0.3) this.harm(w, 'fire and hard use', k > 0.65); } }
    if (g.realm.id !== 'over') this.drain(1);
    if (g.hero.quests.length) this.lapse();
  }
  day() {
    const g = this.g, soc = this.soc, r = this.rng, season = soc.life.season(), dayOfSeason = (g.day - 1) % 6;
    if (season !== this.season) { this.season = season; for (const w of this.list) if (w.k === 'fields') this.redraw(w); }
    if (dayOfSeason === 0) this.turnOfSeason(season);
    if (season === 2 && dayOfSeason === 1 && this.weather?.k !== 'drought') this.fair();
    this.towns(); this.sites(); this.armies(); this.graves();
  }
  private towns() {
    const g = this.g, soc = this.soc, r = this.rng; let building = this.list.reduce((n, w) => n + (w.st === 'build' ? 1 : 0), 0), fields = this.list.reduce((n, w) => n + (w.k === 'fields' ? 1 : 0), 0);
    // the villages doing best for their size. A city can put up a tower and nobody would notice; a village cannot
    const rich = new Set([...soc.settlements.values()].filter((s) => !s.ruined && s.r < 70 && s.gold > 150).sort((a, b) => b.gold / (b.people.length + 4) - a.gold / (a.people.length + 4)).slice(0, 4).map((s) => s.id));
    for (const s of r.shuffle([...soc.settlements.values()])) {
      const n = s.people.length, mine = this.list.filter((w) => w.loc === s.id && w.k !== 'yard' && w.k !== 'fields' && w.k !== 'stone'), bad = s.ruined || n < s.target * 0.5 || s.store.food < n * 0.4;
      if (s.lastRaid > 0 && s.lastRaid >= g.day - 1) for (const w of mine) if (r.chance(0.2)) this.harm(w, 'the raid', r.chance(0.25));
      if (bad) {
        const w = mine.filter((q) => q.st !== 'ruin' && q.k !== 'rot'); if (w.length && r.chance(0.18)) this.harm(w[r.int(0, w.length - 1)], s.ruined ? 'abandonment' : n < s.target * 0.5 ? 'neglect' : 'winter scarcity');
        if (mine.filter((q) => q.k === 'rot').length < 2 && r.chance(0.2)) { const at = this.outside(s, 5, -4) ?? this.outside(s, 5); if (at && this.add('rot', s.id, at)) this.note(`A house at ${s.name} has been boarded up.`); }
      } else {
        const rot = mine.find((q) => q.k === 'rot'); if (rot && n >= s.target * 0.7 && r.chance(0.2)) { this.remove(rot); this.note(`Boards came off an empty house at ${s.name} as new tenants moved in.`); }
        const hurt = mine.find((q) => q.st === 'hurt'); if (hurt && s.gold > 60 && r.chance(0.35)) { s.gold -= 15; hurt.st = 'up'; this.redraw(hurt); }
        const old = mine.find((q) => q.st === 'ruin' && g.day - q.day > 8); if (old && s.gold > 150 && building < 4 && r.chance(0.2)) { old.st = 'build'; old.p = 0; old.day = g.day; old.tenant = undefined; s.gold -= SPEC[old.k].gold * 0.6; building++; this.redraw(old); soc.record('found', `${s.name} began rebuilding its ${SPEC[old.k].name} on the old foundations.`, { loc: s.id }); }
        // money builds: the few richest get on with it, the rest save
        if (building < 5 && mine.filter((q) => q.st === 'build').length < (rich.has(s.id) ? 2 : 1) && n > 4 && s.gold > 120 && r.chance(rich.has(s.id) ? 0.55 : s.r < 70 ? 0.08 : 0.03) && this.build(s.id)) building++;
      }
      for (const w of mine) {
        if (w.k === 'statue' && w.st === 'up' && w.own && w.own !== s.faction) { this.harm(w, `the new rulers of ${s.name}`, true); }
        if (w.st === 'ruin') { if (!w.tenant && g.day - w.day > 5 && r.chance(0.12) && (bad || s.gold < 100)) { w.tenant = r.chance(0.5) ? 'wolf' : 'bandit'; this.redraw(w); this.note(`${w.tenant === 'wolf' ? 'Wolves' : 'Outlaws'} moved into the ruined ${SPEC[w.k].name} at ${s.name}.`); } if (g.day - w.day > 30) { this.remove(w); this.note(`Stone from the ruined ${SPEC[w.k].name} at ${s.name} was hauled away for repairs.`); } }
      }
      // what a thing that stands is worth, a little, every day
      for (const w of mine) if (w.st === 'up') { if (w.k === 'mill') s.store.food += 2; else if (w.k === 'hall') s.gold += 2; else if (w.k === 'chapel' || w.k === 'well') s.unrest = Math.max(0, s.unrest - 0.3); else if (w.k === 'granary' && bad) s.store.food += 3; }
      if (fields < 6 && s.def?.yields?.food && n > 6 && !this.list.some((w) => w.loc === s.id && w.k === 'fields') && r.chance(0.3)) { const at = this.outside(s, 11, 4); if (at && this.add('fields', s.id, at)) fields++; }
    }
    // roads that carry money get marked
    if (this.list.filter((w) => w.k === 'stone').length < 4 && r.chance(0.07)) { const paying = [...soc.settlements.values()].filter((s) => s.gold > 800 && !s.ruined); if (paying.length) this.survey(r.pick(paying).id); }
    this.ferry();
  }
  private sites() {
    const g = this.g;
    for (const w of this.list) {
      if (w.st !== 'build') continue; const s = this.soc.settlements.get(w.loc); if (s && (s.ruined || !s.people.length)) { this.harm(w, 'abandonment', true); continue; } if (s && s.lastRaid > 0 && s.lastRaid >= g.day - 1) continue;
      const was = Math.floor(w.p * 3); w.p = Math.min(1, w.p + 1 / Math.max(1, SPEC[w.k].days)); if (w.p >= 0.999) this.finish(w); else if (Math.floor(w.p * 3) !== was) this.redraw(w);
    }
  }
  /** a harvest fair on the drovers' ground: really put up, really taken down */
  fair() {
    if (this.list.some((w) => w.k === 'fair')) return; const a = ATLAS_BY_ID['drovers-stance']; if (!this.add('fair', 'drovers-stance', { x: a.x, z: a.z, yaw: 0 }, { until: this.g.day + 3, why: 'The harvest came in strong enough for a three day fair.', by: 'subscription' })) return;
    for (const s of this.soc.settlements.values()) if (!s.ruined) { s.store.food += s.people.length * 0.6; s.gold += 6; for (const i of s.people) { const q = this.g.byId(i); if (q?.mind) q.mind.joy = clamp(q.mind.joy + 6, -100, 100); } }
    this.soc.record('life', 'The three day harvest fair has opened at Drovers’ Stance.', { loc: 'drovers-stance', big: true });
  }
  private turnOfSeason(season: number) {
    const g = this.g, soc = this.soc, r = this.rng, towns = [...soc.settlements.values()].filter((s) => !s.ruined), wilds = g.parts.get('wilds') as any;
    if (season === 3 && r.chance(0.3)) { this.weather = { k: 'winter', until: g.day + 5 }; for (const s of towns) s.store.food = Math.max(0, s.store.food - s.people.length * 0.6); for (const w of this.list) if (w.st === 'up' && w.k !== 'stone' && r.chance(0.12)) this.harm(w, 'the weight of the snow'); soc.record('wonder', 'Hard frost has iced the wells and driven up firewood prices.', { big: true }); }
    else if (season === 0 && r.chance(0.28)) { this.weather = { k: 'flood', until: g.day + 3 }; for (const w of this.list) if (w.st !== 'ruin' && this.wet(w.x, w.z) && r.chance(0.6)) this.harm(w, 'the flood', w.k === 'bridge' && r.chance(0.3)); soc.record('wonder', 'Spring floodwaters topped the riverbanks and halted the ferry.', { big: true }); }
    else if (season === 1 && r.chance(0.25)) {
      this.weather = { k: 'drought', until: g.day + 5 }; for (const s of towns) if (s.def?.yields?.food) s.store.food *= 0.88;
      const forest = wilds?.eco?.R.filter((q: any) => q.b === 'forest' || q.b === 'plains'); if (forest?.length) { const q = r.pick(forest) as { x: number; z: number }; wilds.eco.scorch(q.x, q.z, 0.6); const s = wilds.eco.prey(q); soc.record('wonder', `Drought has dried the ford near ${s?.name ?? 'the hills'} and sparked brush fires on the ridge.`, { big: true, x: q.x, z: q.z }); const w = this.list.filter((k) => k.st === 'up' && k.loc === s?.id); if (w.length) this.harm(w[r.int(0, w.length - 1)], 'the fires', true); if (g.realm.id === 'over' && hypot2(q.x - g.player.x, q.z - g.player.z) < 160) g.ruin.igniteGround?.(g.player.x + 30, g.player.z + 30, 3); }
    } else if (this.weather && g.day > this.weather.until) this.weather = null;
  }
  private wet(x: number, z: number) { const o = this.g.over; for (const [dx, dz] of [[0, 0], [26, 0], [-26, 0], [0, 26], [0, -26]]) if (o.waterAt(x + dx, z + dz) > o.h(x + dx, z + dz) + 0.3) return true; return false; }
  ferryOut() { return this.weather?.k === 'flood' && this.g.day <= this.weather.until; }
  /** somebody with money gets tired of waiting for the ferryman */
  private ferry() {
    if (this.list.some((w) => w.k === 'bridge') || !this.rng.chance(0.012)) return; const s = ['merrowby', 'brackenford'].map((i) => this.soc.settlements.get(i)).find((q) => q && !q.ruined && q.gold > 400); if (!s) return;
    const P = this.patron(s); s.gold -= SPEC.bridge.gold; this.add('bridge', s.id, { x: FERRY.x, z: FERRY.z, yaw: 0 }, { st: 'build', p: 0, by: P?.name ?? s.name, why: 'Built to cross the river without waiting on the barge.', own: s.faction });
    this.soc.record('found', `${P?.name ?? s.name} is funding a footbridge beside the slow ferry.`, { loc: s.id, big: true });
  }
  /** an army takes the field and leaves marks: tents, then ditches, then nothing */
  private armies() {
    for (const p of this.soc.parties) { if (p.kind !== 'war' || this.list.some((w) => w.party === p.id) || this.list.filter((w) => w.k === 'camp').length >= 2) continue; const s = this.soc.settlements.get(p.from), at = s && this.outside(s, 11, 12); if (s && at) this.add('camp', s.id, at, { party: p.id, own: p.faction, until: this.g.day + 3, why: `The muster of ${s.name}.`, by: 'the war' }); }
    for (const w of [...this.list]) {
      if (!w.until || this.g.day <= w.until) continue;
      if (w.k === 'camp') { w.k = 'dyke'; w.until = this.g.day + 26; this.redraw(w); this.note(`The war camp outside ${this.nm(w)} struck tents, leaving earthworks behind.`); }
      else { this.remove(w); if (w.k === 'fair') this.soc.record('life', 'The harvest fair at Drovers’ Stance has packed up and cleared the field.', { loc: w.loc }); }
    }
  }
  /** stones for the dead, in the ground the town keeps for it */
  grave(loc: string, name: string, _by?: string): boolean {
    const s = this.soc.settlements.get(loc); if (!s) return false; let w = this.list.find((q) => q.k === 'yard' && q.loc === loc);
    if (!w) { if (this.list.filter((q) => q.k === 'yard').length >= 6) return false; const at = this.outside(s, 6, 4); if (!at) return false; w = this.add('yard', loc, at, { names: [] }) ?? undefined; if (!w) return false; }
    w.names!.push(name); if (w.names!.length > 10) w.names!.shift(); this.redraw(w); return true;
  }
  private graves() {
    let n = 0; for (const a of this.g.actors) {
      const m = a.mind; if (!m || n >= 2) continue; const q = m.memory[m.memory.length - 1]; if (!q || q.day < this.g.day - 1) continue; const name = mourned(q.text); if (!name) continue; if (this.mourned.includes(name)) continue;
      if (this.grave(m.home, name)) { n++; this.mourned.push(name); if (this.mourned.length > 24) this.mourned.shift(); }
    }
  }
  /** a waystone on a road out of town. Returns a line for the record if one went up */
  survey(loc: string): string | null {
    const s = this.soc.settlements.get(loc); if (!s || this.list.filter((w) => w.k === 'stone').length >= 5) return null;
    const roads = this.soc.roads.filter((r) => r.a === loc || r.b === loc); if (!roads.length) return null; const rd = this.rng.pick(roads), pts = rd.a === loc ? rd.pts : [...rd.pts].reverse(), i = Math.floor(pts.length * this.rng.range(0.3, 0.6)), p = pts[i], q = pts[i + 1] ?? pts[i - 1]; if (!q) return null;
    const d = hypot2(q[0] - p[0], q[1] - p[1]) || 1, x = p[0] - ((q[1] - p[1]) / d) * 4, z = p[1] + ((q[0] - p[0]) / d) * 4, o = this.g.over; if (o.h(x, z) < 0.5 || o.waterAt(x, z) > o.h(x, z) || this.list.some((w) => hypot2(w.x - x, w.z - z) < 30)) return null;
    const far = rd.a === loc ? rd.b : rd.a; if (!this.add('stone', loc, { x: Math.round(x), z: Math.round(z), yaw: Math.atan2(p[0] - x, p[1] - z) }, { why: `${s.name}, ${Math.max(1, Math.round(i / pts.length * rd.len / 100))} leagues. ${this.soc.nm(far)}, ${Math.max(1, Math.round((1 - i / pts.length) * rd.len / 100))} leagues.`, by: s.name })) return null;
    return 'A new waystone stands beside the road.';
  }

  // ------------------------------------------------------------------ keeping
  begin() {
    if (this.season < 0) this.season = this.soc.life.season();
    this.made.clear(); this.dirty.length = 0; for (const w of this.list) this.make(w, true);
  }
  save() { return { w: this.list, f: this.fell, n: this.next, r: this.rng.state, x: this.weather, s: this.season, m: this.mourned }; }
  load(d: any) { this.made.clear(); this.dirty.length = 0; this.list = d?.w ?? []; this.fell = d?.f ?? []; this.next = d?.n ?? 1; this.weather = d?.x ?? null; this.season = d?.s ?? -1; this.mourned = d?.m ?? []; if (d) this.rng.state = d.r; }

  // ------------------------------------------------------------------ near the player
  update(dt: number) {
    const g = this.g; if (g.realm.id !== 'over') return;
    this.t -= dt; if (this.t > 0) return; this.t = 1.1; const P = g.player;
    if (this.dirty.length) {
      // far things first: nobody sees them, and a rebuilt patch of walk map under your feet is felt
      let k = this.dirty.findIndex((id) => { const w = this.list.find((q) => q.id === id); return !w || hypot2(w.x - P.x, w.z - P.z) > 120; }); if (k > 0) this.dirty.unshift(...this.dirty.splice(k, 1)); this.drain(1);
    }
    // the people actually doing it
    for (const w of this.list) {
      if (w.st !== 'build' || Math.abs(w.x - P.x) > 80 || Math.abs(w.z - P.z) > 80 || g.hour < 8 || g.hour > 17) continue;
      let n = 0; for (const a of g.active) { const m = a.mind; if (n >= 3) break; if (!m || a === P || a.party || a.companion || a.target || m.home !== w.loc || m.job === 'child' || m.thrall && n > 0 || a.id % 3 !== w.id % 3 || m.lines) continue; const x = w.x + Math.cos(n * 2.1) * (SPEC[w.k].r * 0.8), z = w.z + Math.sin(n * 2.1) * (SPEC[w.k].r * 0.8); a.task = { kind: 'work', x, z, t: 0, dur: 8, stage: 0 }; if (Math.random() < 0.04) a.say(['Shift that beam left.', 'Check the plumb line.', 'Mind your head under that beam.', `${shortName(w.by)} wants the roof framed before fair day.`, 'Brace the corner post before we peg it.'][Math.floor(Math.random() * 5)], 3); n++; }
    }
  }
  marks(): Mark[] { const P = this.g.player; return this.list.filter((w) => w.st === 'build' && hypot2(w.x - P.x, w.z - P.z) < 320).map((w) => ({ x: w.x, z: w.z, ch: '⚒', color: 0xd8b860, name: `${SPEC[w.k].name}, going up` })); }
  pages = [{ id: 'works', name: 'Works', draw: (el: HTMLElement) => {
    const row = (t: string) => `<div class="ev">${t}</div>`, up = this.list.filter((w) => w.st === 'build'), stand = this.list.filter((w) => w.st !== 'build' && ['mill', 'chapel', 'hall', 'statue', 'bridge', 'tower', 'granary', 'fair', 'palisade', 'house'].includes(w.k)).sort((a, b) => b.day - a.day).slice(0, 14);
    el.innerHTML += `<div><h3>Going up</h3>${up.map((w) => row(`A ${SPEC[w.k].name} at ${this.nm(w)}, ${w.p < 0.34 ? 'footings' : w.p < 0.67 ? 'walls' : 'roof'}. ${w.by} is paying.`)).join('') || row('No active building projects.')}</div>`
      + `<div><h3>Put up</h3>${stand.map((w) => row(`${this.title(w)}. ${w.by ? `Paid for by ${w.by}, year ${w.year}.` : ''}`)).join('') || row('No major works recorded yet.')}</div>`
      + `<div><h3>What fell</h3>${[...this.fell].reverse().map(row).join('') || row('Nothing lost so far.')}</div>`;
  } }];

  // ------------------------------------------------------------------ asking and helping
  talk(a: Actor): Option[] {
    const g = this.g, m = a.mind; if (!m || a.party || m.job === 'child') return []; const out: Option[] = [], s = this.soc.settlements.get(m.at ?? m.home);
    // the ferryman, when the river has had his rope
    if (m.named && m.job === 'porter' && hypot2(a.x - 8, a.z - 182) < 40 && this.ferryOut()) { const id = `rope-${this.weather!.until}`; const q = g.hero.quests.find((k) => k.id === id); if (!q) out.push({ text: 'Why has the ferry stopped?', act: () => { g.accept({ id, giver: a.name, giverId: a.id, from: 'slow-ferry', text: 'The flood took the rope. Two good hides would plait into a new one.', kind: 'part', part: 'works', goal: 'Bring two hides to the ferryman', at: { x: a.x, z: a.z }, item: 'hide', target: 'slow-ferry', need: 2, have: 0, done: false, turned: false, reward: { gold: 25, xp: 100, tier: 1.8 } }); return 'The flood snapped the ferry rope. Bring two strong hides and I can braid a new one.'; } }); else if (!q.done && (g.hero.bag.find((i) => i.id === 'hide')?.n ?? 0) >= 2) out.push({ text: 'Two hides, for the rope.', act: () => { g.hero.take('hide', 2); q.done = true; q.have = 2; this.weather!.until = g.day - 1; g.turnIn(a); return 'Sound hides. I will splice the rope tonight and run the barge by morning.'; } }); }
    if (!s) return out;
    const site = this.list.find((w) => w.loc === s.id && w.st === 'build');
    if (site && m.home === s.id && m.opinion > -15) {
      const n = SPEC[site.k].name, id = `timber-${site.id}`, q = g.hero.quests.find((k) => k.id === id);
      out.push({ text: `What are you building?`, act: () => `A ${n}. ${site.why} ${shortName(site.by)} is paying for the timber and labour.` });
      if (g.hero.gold >= 25) out.push({ text: `Put something toward the ${n}. (25 coin)`, act: () => { g.hero.gold -= 25; s.gold += 25; site.p = Math.min(0.99, site.p + 0.25); if (!site.by.includes('red')) site.by += ' and a stranger in red'; m.opinion = clamp(m.opinion + 12, -100, 100); this.soc.repute.did('gift', `paid toward the ${n} at ${s.name}`, { who: a, loc: s.id }); this.redraw(site); return 'That covers iron spikes for a week. We will add your name to the tally.'; } });
      const yard = [...this.soc.settlements.values()].filter((o) => o.id !== s.id && !o.ruined && o.store.wood > 20).sort((p, k) => hypot2(p.x - s.x, p.z - s.z) - hypot2(k.x - s.x, k.z - s.z))[0];
      if (!q && yard && (a.id === s.ruler || a.id % 4 === 1)) out.push({ text: 'Do you need anything for it?', act: () => { g.accept({ id, giver: a.name, giverId: a.id, from: s.id, text: `The ${n} at ${s.name} is waiting on timber. ${yard.name} has more than it needs.`, kind: 'part', part: 'works', goal: `Ask for timber at ${yard.name}`, at: { x: yard.x, z: yard.z }, target: yard.id, need: 1, have: 0, done: false, turned: false, reward: { gold: Math.round(20 + Math.min(30, s.gold * 0.05)), xp: 120, tier: 2 } }); return `We need timber. ${yard.name} has felled logs stacked high. Tell them ${shortName(a.name)} sent you.`; } });
    }
    for (const q of g.hero.quests) if (q.part === 'works' && q.id.startsWith('timber-') && !q.done && q.target === s.id && m.home === s.id) out.push({ text: `A load of timber for ${this.soc.nm(q.from)}.`, act: () => { q.done = true; q.have = 1; s.store.wood = Math.max(0, s.store.wood - 10); q.goal = `Tell ${q.giver} the timber is coming`; const gv = g.byId(q.giverId); if (gv) q.at = { x: gv.x, z: gv.z }; return 'We will load seasoned planks onto the morning cart.'; } });
    return out;
  }
  turned(q: Quest) { const w = this.list.find((k) => `timber-${k.id}` === q.id); if (!w || w.st !== 'build') return; w.p = Math.min(0.99, w.p + 0.5); if (!w.by.includes('red')) w.by += ' and a stranger in red'; this.redraw(w); }
  /** a quest whose giver is dead, or whose site fell, lapses */
  private lapse() { const g = this.g; for (const q of [...g.hero.quests]) if (q.part === 'works' && !q.turned && (!g.byId(q.giverId)?.alive || q.id.startsWith('timber-') && !this.list.some((w) => `timber-${w.id}` === q.id && w.st === 'build') && !q.done)) { g.hero.quests = g.hero.quests.filter((k) => k !== q); g.toast(`Nobody is waiting for that any more: ${q.giver}.`); } }
}

export function makeWorks(g: Game): Part { return new Works(g); }
