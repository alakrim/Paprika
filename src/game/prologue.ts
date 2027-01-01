// The first five minutes of a new life. The Chain comes for Brackenford at first light, looking for somebody in a red
// scarf. It teaches one thing at a time (a strike, a heavy blow through wood, a shield, an arrow, a dodge, fire), and
// it ends with a paper in your hand and somewhere to take it. Only a life begun from the title gets it.
import { hypot2, Rng } from '../core/math';
import { makeCreature, makePerson, type Actor } from '../sim/actor';
import { arm, type Role } from '../sim/roles';
import { ATLAS_BY_ID } from '../world/atlas';
import type { Builder } from '../world/builder';
import { F } from '../world/realm';
import type { Game } from './game';
import type { Quest } from './hero';
import type { Mark, Part, Put } from './parts';

export interface Prologue extends Part { /** begin it, on a world that has just been made */ open(): void; skip(): void; readonly stage: number }

/** 0 never part of this life; 1 to 7 the raid; 8 on the road north; 9 over */
const GOALS = ['', 'Fight off the two takers', 'Cross the bridge to the green', 'Break the cage open', 'Stop the takers on the north road', 'Bring down the Chain breaker', 'Defeat Vask the Tallyman', 'Take the writ from Vask', 'Take the writ north to Vael Auren'];

export function makePrologue(g: Game): Prologue {
  const O = ATLAS_BY_ID.brackenford, at = (x: number, z: number): [number, number] => [O.x + x, O.z + z];
  let stage = 0, fresh = false, told = false, ready = false, t = 0, ringT = 0, cam = 0;
  let cast: { a: Actor; x: number; z: number }[] = [], folk: Actor[] = [], pen: [number, number] | null = null, wagon: [number, number] | null = null;
  let casks: { i: number; x: number; y: number; z: number; done: boolean }[] = [], body: { x: number; y: number; z: number } | null = null, vask: Actor | null = null;
  let card: HTMLElement | null = null, shown = '', from = { x: 0, z: 0 }, blocks = 0, dodges = 0, turn = 0;
  const touch = () => matchMedia('(pointer:coarse)').matches;
  const rng = () => new Rng(4021 + stage);

  // ------------------------------------------------------------------ the people in it
  function foe(kind: string, x: number, z: number, level: number, role: Role | null, soft = 0.55): Actor {
    const r = rng(), a = makeCreature(kind, level, r), [wx, wz] = at(x, z);
    if (role) arm(a, role, r); else { a.look.shield = false; a.look.weapon = a.holdWeapon = 'sword'; a.weaponId = 'sword'; a.name = 'Chain taker'; }
    a.maxHp = a.hp = Math.round(a.maxHp * (role ? 0.85 : 0.7)); a.dmg *= soft; a.scene = true; a.provoked.add(g.player.id); a.realm = 'over'; a.y = g.over.h(wx, wz) + 0.5; a.hx = wx; a.hz = wz; a.yaw = Math.atan2(g.player.x - wx, g.player.z - wz);
    g.add(a); g.place(a, wx, wz); a.active = true; g.active.push(a); cast.push({ a, x: wx, z: wz }); return a;
  }
  function villager(x: number, z: number, name: string) {
    const r = new Rng(name), a = makePerson(r, 'human', 'crown', 'farmer', 1), [wx, wz] = at(x, z); a.mind = null; a.name = name; a.scene = true; a.calm = 1e9; a.realm = 'over'; a.hx = wx; a.hz = wz; a.y = g.over.h(wx, wz) + 0.5; g.add(a); g.place(a, wx, wz); a.active = true; g.active.push(a); folk.push(a);
  }

  // ------------------------------------------------------------------ the things in it
  function raiseSet() {
    const [px, pz] = at(1, -9);
    pen = g.soc.raise('brackenford', px, pz, 'prologue-pen', (b: Builder) => {
      // six heavy panels: a light cut skids off them, two heavy blows go through
      for (const [x, z, yaw] of [[-0.75, -1.5, 0], [0.75, -1.5, 0], [-1.5, -0.75, Math.PI / 2], [-1.5, 0.75, Math.PI / 2], [1.5, -0.75, Math.PI / 2], [1.5, 0.75, Math.PI / 2], [-0.75, 1.5, 0], [0.75, 1.5, 0]]) b.box('plank', x, b.g(x, z) - 0.05, z, 1.46, 2.15, 0.3, { yaw, color: z > 1 ? 0x8a6a44 : 0x5e4630 });
      for (const x of [-1.5, 1.5]) for (const z of [-1.5, 1.5]) b.box('darkwood', x, b.g(x, z) - 0.1, z, 0.22, 2.5, 0.22, { solid: false });
      for (const y of [0.7, 1.5]) b.box('rust', 0, b.g(0, 1.5) + y, 1.68, 3.1, 0.09, 0.05, { ghost: true });
    }, 5);
    const [wx, wz] = at(-13, 4);
    wagon = g.soc.raise('brackenford', wx, wz, 'prologue-wagon', (b: Builder) => {
      b.box('plank', 0, b.g(0, 0) + 0.55, 0, 1.6, 0.18, 2.8, { color: 0x6a4a30 });
      for (const s of [-1, 1]) { b.box('plank', s * 0.78, b.g(0, 0) + 0.72, 0, 0.1, 0.6, 2.8); for (const z of [-0.9, 0.9]) b.cyl('wood', s * 0.92, b.g(0, z) + 0.05, z, 0.34, 0.12, { roll: Math.PI / 2, ghost: true }); }
      b.box('cloth', 0, b.g(0, 0) + 1.3, -0.5, 1.5, 0.08, 1.5, { color: 0x3a2a2a, solid: false });
    }, 4);
    casks = [];
    for (const [x, z] of [[-1.5, -2.5], [-9, -9], [-2, -13]] as const) {
      const [cx, cz] = at(x, z), i = g.over.parts.n;
      g.soc.raise('brackenford', cx, cz, 'prologue-cask' + x, (b: Builder) => { const y = b.g(0, 0); b.cyl('wood', 0, y, 0, 0.38, 0.95, { color: 0x4a3424 }); b.cyl('rust', 0, y + 0.22, 0, 0.4, 0.09, { ghost: true }); b.cyl('rust', 0, y + 0.64, 0, 0.4, 0.09, { ghost: true }); b.cyl('glow', 0, y + 0.95, 0, 0.16, 0.03, { color: 0xc87820, ghost: true }); }, 2);
      casks.push({ i, x: cx, y: g.over.h(cx, cz), z: cz, done: false });
    }
    if (stage <= 2) { const [a, b] = wagon; g.combat.later(0.2, () => { for (let i = a; i < b; i++) g.ruin.ignitePart(i); }); }
    if (stage <= 3) { villager(0.4, -9.3, 'Ferry hand'); villager(1.7, -8.7, 'Weaver'); }
  }
  function lower() { for (const r of [pen, wagon]) if (r) g.soc.raze(r); for (const c of casks) if (!c.done) g.soc.raze([c.i, c.i + 4]); pen = wagon = null; casks = []; }
  function clear() { for (const c of cast) if (c.a.alive) g.remove(c.a); cast = []; vask = null; }

  // ------------------------------------------------------------------ the order of it
  function enter(s: number) {
    stage = s; t = 0; shown = '?'; if (s >= 3 && s <= 7) g.heal(g.player, g.player.maxHp * 0.6, true); cast = cast.filter((c) => c.a.alive); blocks = g.blocks; dodges = g.perfects; from = { x: g.player.x, z: g.player.z };
    if (s === 1) { foe('slaver', -18.5, 30, 1, null, 0.35).say('There! Red scarf!', 4); foe('slaver', -14, 33, 1, null, 0.35).say('Take that one alive.', 4); }
    if (s === 3) for (const a of folk) a.say('Get us out of here!', 6);
    if (s === 4) { foe('slaver', -8, -19, 2, 'shield').say('Shields up.', 3); foe('slaver', -7, -28, 2, 'archer', 0.45); }
    if (s === 5) { const b = foe('slaver', -22, 2, 2, 'charger', 0.4); b.say('Hold still and it is only a collar.', 4); b.roleCd = 1.5; foe('slaver', -20, -4, 2, null); }
    if (s === 6) {
      vask = foe('slaver', -9, -18, 3, 'shield', 0.35); const [x, z] = at(-9, -18); vask.name = 'Vask the Tallyman'; vask.look.scale *= 1.3; vask.radius *= 1.3; vask.height *= 1.3; vask.look.cloth = 0x5a1e1e; vask.look.shield = true; vask.maxHp = vask.hp = Math.round(vask.maxHp * 2.6); vask.poise = 90; vask.sp = { ...vask.sp, poise: 90 };
      vask.boss = { id: -4021, kind: 'boss', loc: 'brackenford', x, z, y: vask.y, yaw: 0, data: { name: vask.name, intro: 'He keeps the count for the Chain.' } } as unknown as NonNullable<Actor['boss']>;
      vask.say('So you are the scarf. The clerk pays more if you can still walk.', 5);
    }
    if (s === 7) g.toast('A sealed paper lies beside him.');
    if (s === 8) {
      g.audio.sfx('discover');
      g.hero.lore.push({ title: 'A tally writ', text: 'One traveller in a red scarf, to be found at the Brackenford ford. Deliver alive to the Levy Office at Vael Auren. Forty gold on delivery. The wax seal shows a crown broken in two.', loc: 'brackenford' });
      g.ui.banner('The broken crown', 'Somebody in Vael Auren paid the Chain for your red scarf.'); g.hour = Math.max(g.hour, 6.5); g.save();
    }
    quest(); if (s >= 2 && s <= 7) turn = 1.1;
  }
  function quest() {
    let q = g.hero.quests.find((k) => k.id === 'prologue');
    if (!q) { q = { id: 'prologue', giver: 'Tally writ', giverId: 0, from: 'brackenford', text: 'The Chain came to Brackenford looking for a red scarf.', kind: 'part', part: 'prologue', goal: '', target: 'brackenford', need: 1, have: 0, done: false, turned: false, reward: { gold: 60, xp: 80, tier: 2 } } as Quest; g.hero.quests.push(q); }
    q.goal = GOALS[Math.min(stage, 8)]; q.have = stage; if (stage >= 8) q.target = 'vael-auren'; if (stage >= 9) q.done = q.turned = true;
  }
  /** they took the paper north and found out who wrote it */
  function arrive() {
    stage = 9; quest(); g.hero.gold += 60; g.xp(80); g.audio.sfx('shrine');
    g.hero.lore.push({ title: 'The seal on the writ', text: 'A gate clerk at Vael Auren turns the paper over and will not hand it back at first. The broken crown is the seal of the Levy Office. Somebody behind that desk wants you alive.', loc: 'vael-auren' });
    g.ui.banner('The Levy Office', 'The seal is theirs. Somebody there wants you alive.'); g.save();
  }
  function done(skipped = false) {
    clear(); lower(); for (const a of folk) g.remove(a); folk = []; card?.remove(); card = null;
    if (skipped) { g.hour = 7.4; enter(8); }
  }

  // ------------------------------------------------------------------ what to tell the player, and when
  function lesson(): string {
    const p = g.player, T = touch();
    if (stage === 1) return hypot2(p.x - from.x, p.z - from.z) < 2 && t < 7 ? (T ? 'Drag on the left side to move.' : 'Move with <b>W A S D</b>.') : T ? 'Tap the <b>sword</b> to strike. Strikes in a row chain together.' : '<b>Click</b> to strike. Strikes in a row chain together.';
    if (stage === 3) return T ? '<b>Hold</b> the sword for a heavy blow. It breaks wood, stone and shields.' : '<b>Hold the click</b> for a heavy blow. It breaks wood, stone and shields.';
    if (stage === 4) { const bow = cast.find((c) => c.a.alive && c.a.anim === 'bow'); if (bow) return 'An arrow line turns <b>red</b> just before the shot. Step off it.'; return g.blocks > blocks ? `Blocked. ${T ? 'Hold the sword' : 'Hold the click'} to <b>break the guard</b>, or get round behind.` : 'A shield turns your blade from the front.'; }
    if (stage === 5) return g.perfects > dodges ? 'Time slows after a late dodge. <b>Strike now.</b>' : `Red on the ground means a blow is coming. ${T ? 'Tap <b>dodge</b>' : 'Press <b>Space</b>'} at the last moment. A wall will stop a charge.`;
    if (stage === 6 && casks.some((c) => !c.done)) return 'Strike an <b>oil cask</b> when he stands near it. Fire burns you too. The brook puts it out.';
    return '';
  }
  function show(text: string) {
    if (stage < 1 || stage > 7 || g.ui.open) { card?.remove(); card = null; shown = ''; return; }
    if (!card) { card = document.createElement('div'); card.id = 'lesson'; card.innerHTML = '<p></p><button>Skip the opening</button>'; card.querySelector('button')!.onclick = () => api.skip(); document.getElementById('ui')!.append(card); shown = '?'; }
    if (text !== shown) { shown = text; const p = card.querySelector('p')!; p.innerHTML = text; p.style.display = text ? '' : 'none'; }
    // it waits its turn behind a title card
    card.classList.toggle('low', !!g.boss); card.style.visibility = document.querySelector('#ban.on') ? 'hidden' : '';
  }

  /** where the eye should go */
  function target(): [number, number] | null {
    if (stage === 2) return at(-6, -6); if (stage === 3) return at(1, -7.4); if (stage === 7 && body) return [body.x, body.z];
    const c = cast.find((k) => k.a.alive); return stage < 8 && c ? [c.a.x, c.a.z] : null;
  }

  function spill(c: (typeof casks)[number]) {
    c.done = true; const { x, y, z } = c; g.fx.explode(x, y, z, 2.6); g.audio.sfx('boom', x, z); g.fx.quake(0.5, x, z); g.ruin.igniteGround(x, z, 2.4);
    for (const a of [g.player, ...g.active]) { if (!a.alive || folk.includes(a) || hypot2(a.x - x, a.z - z) > 3.4) continue; a.burn = Math.max(a.burn, 5); g.combat.hurt(a, a === g.player ? 6 : 26, null, { type: 'fire', poise: 40, push: 6, dx: (a.x - x) / 2, dz: (a.z - z) / 2 }); if (a !== g.player) { a.lastHit = g.player; a.stun = Math.max(a.stun, 0.8); a.special = ''; } }
  }

  const api: Prologue = {
    id: 'prologue',
    get stage() { return stage; },
    open() {
      fresh = true; stage = 1; ready = false; told = false; const w = g.weather; w.tc = 0.08; w.cloud = 0.08; w.tr = w.rain = 0; w.hold = 400; g.hour = 5.7;
      // the title screen has been flying the camera about with the traveller in tow: put both back where this begins
      const P = g.player, [x, z] = at(-6, 27); P.y = g.over.h(x, z); g.place(P, x, z); P.yaw = Math.PI; cam = 17; Object.assign(g.cam, { x: P.x, y: P.y, z: P.z, yaw: 0.25, pitch: 0.82, dist: 26 });
      g.ui.banner('Brackenford', 'First light. The Chain is in the village.');
    },
    skip() { if (stage < 1 || stage > 7) return; done(true); },
    save() { return { s: stage, told }; },
    load(d: any) { g.staged = null; stage = d?.s ?? 0; told = !!d?.told; cast = []; folk = []; casks = []; pen = wagon = null; body = null; vask = null; ready = false; fresh = false; card?.remove(); card = null; },
    update(dt: number) {
      if (stage === 0 || stage === 9) { g.staged = null; return; }
      const p = g.player, [hx, hz] = at(-6, 27); g.staged = stage < 8 ? { x: hx, z: hz } : null;
      if (stage === 8) { const v = ATLAS_BY_ID['vael-auren']; if (hypot2(p.x - v.x, p.z - v.z) < v.r * 0.8) arrive(); return; }
      if (g.realm !== g.over) return;
      // a life picked up in the middle of the raid starts that part of it over
      if (!ready) { ready = true; raiseSet(); if (!fresh && stage === 7) stage = 6; enter(stage); }
      t += dt; if (g.hour > 6.6) g.hour = 6.6;
      if (cam && t < 5) { g.cam.dist += (cam - g.cam.dist) * Math.min(1, dt * 1.4); if (t > 4.5) cam = 0; }
      // a new objective swings the view round to it, once, and then lets go
      const look = turn > 0 ? target() : null; if (turn > 0) turn -= dt; if (look) { const want = Math.atan2(p.x - look[0], p.z - look[1]), off = Math.atan2(Math.sin(want - g.cam.yaw), Math.cos(want - g.cam.yaw)); g.cam.yaw += off * Math.min(1, dt * 3.2); }
      // they hunt the traveller, and if something takes one off the map it comes back to its post
      for (const c of cast) {
        const a = c.a; if (!a.alive) continue; a.provoked.add(p.id); const d = hypot2(a.x - p.x, a.z - p.z);
        if (!g.byId(a.id) || !g.active.includes(a)) { if (hypot2(c.x - p.x, c.z - p.z) < 60) { g.add(a); g.place(a, c.x, c.z); a.active = true; g.active.push(a); a.target = null; } continue; }
        if (d < (stage === 1 ? 15 : 24) && g.dead <= 0) { a.target = p; a.alert = 6; }
      }
      for (const c of casks) if (!c.done && (g.over.parts.flags[c.i] & F.DEAD || g.over.parts.hp[c.i] <= 0)) spill(c);
      // the captain's second half: the shield goes, and he comes at you like the breaker did
      if (vask?.alive && vask.stage >= 1 && vask.role === 'shield') { vask.role = 'charger'; vask.look.shield = false; vask.look.weapon = vask.holdWeapon = 'greatsword'; vask.weaponId = 'greatsword'; vask.roleCd = 2.5; g.toast('He throws down the shield.'); }
      for (const a of g.active) if (a.scene && a.alive && a.faction === 'chain' && !cast.some((c) => c.a === a)) { a.dmg *= 0.4; a.maxHp = a.hp = Math.round(a.maxHp * 0.7); cast.push({ a, x: a.x, z: a.z }); }
      const left = cast.filter((c) => c.a.alive).length;
      if (stage === 1 && !left) enter(2);
      else if (stage === 2 && hypot2(p.x - at(-4, -6)[0], p.z - at(-4, -6)[1]) < 14) enter(3);
      if (stage === 3 && pen) {
        let broken = 0; for (let i = pen[0]; i < pen[0] + 8; i++) if (g.over.parts.flags[i] & F.DEAD) broken++;
        if (broken >= 1) { for (let i = pen[0]; i < pen[1]; i++) g.ruin.hitPart(i, 1e4, 0, 1, 3); for (const a of folk) { a.calm = 0; const [x, z] = at(7, -13); a.hx = x; a.hz = z; } folk[0]?.say('They went up the north road!', 5); folk[1]?.say('Bless you.', 4); enter(4); }
      } else if (stage === 4 && !left) enter(5);
      else if (stage === 5 && !left) enter(6);
      else if (stage === 6 && vask && !vask.alive && !left) { body = { x: vask.x, y: vask.y, z: vask.z }; enter(7); }
      const goal = target(); ringT -= dt; if (goal && ringT <= 0 && hypot2(goal[0] - p.x, goal[1] - p.z) > 9) { ringT = 1.4; g.fx.ring(goal[0], g.over.h(goal[0], goal[1]) + 0.15, goal[1], 0.3, 2.2, 1.1, 0xffc060, 0.16); }
      show(t < 0.4 ? '' : lesson());
    },
    prompts(put: Put) {
      if (stage !== 7 || !body) return; const p = g.player, d = hypot2(p.x - body.x, p.z - body.z);
      put(body.x, body.y, body.z, d, 'Take the writ', () => { body = null; done(); enter(8); });
    },
    marks(): Mark[] { const m = target(); if (stage >= 1 && stage <= 7 && m) return [{ x: m[0], z: m[1], ch: '!', color: 0xffc060 }]; return []; },
    met(a: Actor) { if (stage === 8 && !told && a.name === 'Wenna Reeve') { told = true; return 'The levy clerks came for my Tam with a paper sealed like that one. Go north. Make them say where they sent him.'; } return null; },
  };
  return api;
}
