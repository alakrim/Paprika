// The schools: eight places where somebody will show you something, for a reason of their own. Plugged into the game as one part.
import { clamp, hypot2 } from '../core/math';
import { shortName } from '../game/data';
import type { Game } from '../game/game';
import type { Part } from '../game/parts';
import type { Actor } from '../sim/actor';
import { ART, Arts, type Art, type Cast } from './arts';
import { Core, orgId, type State } from './core';
import { SCHOOL, SCHOOLS } from './defs';
import { findGround, raiseHall } from './halls';
import { LINES } from './lines';
import { Player } from './player';
import { Engine } from './quests';

interface Hand { cd: number; wind: number; art: Art | null }

export function makeSchools(g: Game): Part {
  const arts = new Arts(g), C = new Core(g, arts), quests = new Engine(C, LINES), player = new Player(C, quests);
  /** members with a working in their hands, and when they will next think of one. Not saved: a fight is over by then */
  const hands = new WeakMap<Actor, Hand>();

  arts.owe = (c: Cast, n: number) => {
    if (!c.me && !(c.a.mind && C.org('rain') && c.a.id in C.org('rain')!.ranks)) return;
    const ss = C.ss('rain'); ss.debt = clamp((ss.debt ?? 0) + n * 0.5, 0, 30);
    const s = C.town(ss.lender ?? ''); if (s && n > 0) s.store.food = Math.max(0, s.store.food - n * 2);
  };
  arts.paidYear = (c: Cast) => {
    if (c.me) { C.st.spent = (C.st.spent ?? 0) + 1; g.hero.stam = 0; g.toast('A year slips from your bones, though you feel no wound.'); }
    else if (c.a.mind) c.a.mind.age++;
  };

  function halls() {
    const taken: [number, number][] = [];
    for (const d of SCHOOLS) {
      if (!d.hall) continue; const s = C.town(d.seat); if (!s) continue;
      const ss = C.ss(d.id); ss.hall ??= findGround(g, s.x, s.z, s.r, taken); taken.push(ss.hall);
      raiseHall(g, d.id, d.seat, ss.hall[0], ss.hall[1]);
    }
  }
  function fight(a: Actor, t: Actor, dt: number): boolean {
    const known = a.mind!.arts!;
    let h = hands.get(a); if (!h) hands.set(a, (h = { cd: 1.5 + Math.random() * 3, wind: 0, art: null }));
    const dx = t.x - a.x, dz = t.z - a.z, d = hypot2(dx, dz) || 1;
    if (h.art) {
      a.vx = a.vz = 0; a.yaw = Math.atan2(dx, dz);
      if (a.stun > 0 || !a.alive || a.downed || !t.alive) { h.art = null; return false; }
      if ((h.wind -= dt) > 0) return true;
      const art = h.art; h.art = null;
      const rank = SCHOOLS.reduce((r, s) => Math.max(r, C.org(s.id)?.ranks[a.id] ?? 0), 0);
      arts.cast(art, { a, t, x: t.x, z: t.z, fx: dx / d, fz: dz / d, p: 0.45 + a.dmg / 28, rk: 1 + rank, me: false });
      return true;
    }
    // brain.ts only asks between swings, so the clock runs slow on purpose
    if ((h.cd -= dt) > 0 || !t.alive || a.stun > 0 || a.hush > 0) return false;
    h.cd = 1.2;
    const L = known.map((id) => ART[id]).filter((k) => k?.active && d < k.range && (k.use !== 'hurt' || a.hp < a.maxHp * 0.6) && (k.use !== 'area' || d < 9) && (k.use !== 'guard' || t.anim === 'attack' || d < 4));
    if (!L.length) return false;
    const art = L[Math.floor(Math.random() * L.length)];
    h.art = art; h.wind = 0.6; h.cd = 6 + Math.random() * 5 + art.cd * 0.35;
    a.play('cast', 0.8); a.say(art.name, 1.6); a.vx = a.vz = 0; a.yaw = Math.atan2(dx, dz);
    if (g.realm.id === a.realm) { g.fx?.ring(a.x, a.y + 0.1, a.z, 1.8, 0.4, 0.6, SCHOOL[art.sid].color, 0.15, true); g.audio?.sfx('cast', a.x, a.z); }
    return true;
  }

  const part: Part = {
    id: 'schools',
    settle() { for (const d of SCHOOLS) C.found(d.id); },
    begin() {
      C.seats();
      for (const d of SCHOOLS) if (!g.soc.orgs.get(orgId(d.id))) C.found(d.id);
      halls();
      if (C.st.s.stair?.q?.f.stone) { const w = C.where('stair'); g.soc.raise('second-stair', w.x - 9, w.z + 14, 'tallow', (b) => { b.box('darkstone', 0, -0.2, 0, 1.6, 0.5, 1); b.part('box', 'whitestone', 0, 0.2, 0, 1, 2.3, 0.35, { color: 0xc8c0b0 }); b.box('cloth', 0, 1.5, 0.2, 0.8, 0.16, 0.06, { color: 0xa83a2a, solid: false }); }, 6, true); }
    },
    update(dt) {
      if (arts.busy) arts.update(dt);
      quests.update(dt);
      player.update(dt);
    },
    hour() {
      // a night spent at the Cold Hearth counts whether you sleep through it or sit up
      const t = C.st.s.cold?.me?.test;
      if (t && t.k !== 'ok' && (g.hour >= 21 || g.hour < 5)) { const w = C.where('cold'); if (hypot2(g.player.x - w.x, g.player.z - w.z) < 18 && ++t.n >= 3) { t.k = 'ok'; g.toast?.('Someone shifted on the bench to make room for you. You passed the test.'); } }
    },
    day() { C.day(); player.day(); },
    save: () => C.st,
    load(d: State | null) { arts.clear(); C.st = d?.v === 1 ? d : { v: 1, s: {} }; },
    talk: (a) => (a.mind ? [...quests.talk(a), ...player.talk(a)] : []),
    prompts(put) { quests.prompts(put); player.prompts(put); },
    marks() {
      return SCHOOLS.filter((d) => g.hero.found.includes(d.seat) && !d.hall || d.hall && C.st.s[d.id]?.seen).map((d) => { const w = C.where(d.id); return { x: w.x, z: w.z, ch: d.magic ? '✦' : '⚔', color: d.color, name: d.name, big: true }; });
    },
    pages: [{ id: 'schools', name: 'Schools', draw: (w) => player.draw(w) }],
    cast(id, rank) {
      const art = ART[id]; if (!art?.active) return false;
      const p = g.player, tg = g.aim(art.range + 4), h = g.hero, s = h.s;
      if (tg) p.yaw = Math.atan2(tg.x - p.x, tg.z - p.z);
      const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw), m = 1 + (rank - 1) * 0.38;
      const power = SCHOOL[art.sid].magic ? s.magic * m : (h.weapon.dmg * (h.eq.weapon?.power ?? 1) * s.dmg * m) / 17;
      arts.cast(art, { a: p, t: tg, x: tg ? tg.x : p.x + fx * 7, z: tg ? tg.z : p.z + fz * 7, fx, fz, p: power, rk: rank, me: true });
      return true;
    },
    fight,
    death(a, killer) {
      player.death(a, killer);
      for (const d of SCHOOLS) {
        const o = C.org(d.id); if (!o || o.head !== a.id) continue;
        C.tell(d.id, `${a.name}, ${o.titles[o.titles.length - 1]} of ${o.name}, is dead.`, { k: 'death', who: a, to: killer, big: true });
        if (killer && killer !== g.player && C.of(killer).length) C.note(d.id, `It was ${shortName(killer.name)} who did it.`);
      }
    },
    turned(q) {
      if (q.id === 'school:duty') { player.dutyTurned(q); return; }
      const sid = q.id.slice(7) as keyof typeof SCHOOL; if (SCHOOL[sid]) player.gain(sid, 5);
    },
    met: (a) => (a.mind ? player.met(a) : null),
  };
  /** the workings, for the scripts that test them */
  return Object.assign(part, { inside: { C, quests, player, arts } });
}
