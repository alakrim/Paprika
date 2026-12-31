// The benchmark: the same scenes, in the same order, with the same dice, on whatever device is holding it.
//
// Two numbers are taken in each scene. "fps" is what the eye gets, and no screen shows more than its own refresh rate.
// "cost" is what one frame really takes: frames are drawn back to back and the graphics chip is made to finish them,
// so it also shows how much room is left under the limit. Cost is the number to compare between versions.
import { clamp, Rng } from './core/math';
import type { Game } from './game/game';
import type { Physics } from './physics/physics';
import type { Renderer } from './render/renderer';
import type { Actor } from './sim/actor';
import type { UI } from './ui/ui';
import { War } from './war';
import { ATLAS_BY_ID } from './world/atlas';

export const BENCH_V = 2;
export const WAR_V = 1;
/** what we want of a good phone at High: a hundred pictures a second */
const GOAL = 10;
declare const __BUILT__: string;

export type Level = 'low' | 'mid' | 'high' | 'ultra';
const NAMES: Record<Level, string> = { low: 'Low', mid: 'Mid', high: 'High', ultra: 'Ultra' };
export interface Kit { g: Game; R: Renderer; P: Physics; ui: UI; level: Level; loadMs: number; make: (kind: string, level: number) => Actor; apply: (l: Level) => void; choose: (l: Level) => void }
export interface Row { id: string; name: string; fps: number; low: number; worst: number; hitches: number; cost: number; sim: number; submit: number; calls: number; tris: number; strokes: number; people: number; parts: number; gpu: Record<string, number> | null; cpu?: Record<string, number>; peak?: [number, number]; fight?: { fighters: number; riders: number; fallen: number; rubble: number; fires: number } }
export interface Result { kind: 'tour' | 'war'; v: number; built: string; at: string; level: Level; device: Record<string, string | number>; rows: Row[]; heavy: string; levels: { level: Level; cost: number }[]; saves: { what: string; ms: number }[]; noise: number; heat: { scene: string; before: number; after: number } | null; stopped: boolean; notes: string[] }
/** live: it has to keep going even while the picture settles. dirty: it breaks things */
export interface Scene { id: string; name: string; x: number; z: number; yaw: number; pitch: number; dist: number; hour: number; rain?: number; fog?: number; cave?: string; dirty?: boolean; live?: boolean; before?: () => void; setup?: () => void; tick?: (t: number, dt: number) => void }

const raf = () => new Promise<number>((r) => requestAnimationFrame(r));
const mean = (a: number[]) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0);
const median = (a: number[]) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };
const r1 = (v: number) => Math.round(v * 10) / 10;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const LAST = 'paprika.bench';

export class Bench {
  private el = document.createElement('div'); private stop = false; private lost = false; private hidden = false; private notes: string[] = []; private hz = 60; private now = '';
  private gl: WebGL2RenderingContext; private px = new Uint8Array(4); private warm = 1; private live = 4; private burst = 420; private war: War | null = null;
  constructor(private k: Kit, quick = false, kind: 'tour' | 'war' = 'tour') {
    if (kind === 'war') this.war = new War(k);
    this.gl = k.R.gl.getContext() as WebGL2RenderingContext; if (quick) { this.warm = 0.2; this.live = 0.4; this.burst = 60; }
    this.el.id = 'bench'; document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') this.hidden = true; }); k.R.canvas.addEventListener('webglcontextlost', () => { this.lost = true; });
  }

  // ------------------------------------------------------------------ the scenes
  private scenes(): Scene[] {
    const { g, make } = this.k, B = ATLAS_BY_ID.brackenford, V = ATLAS_BY_ID['vael-auren'], S = ATLAS_BY_ID.saltmere, p = g.player;
    const foes = (kind: string, n: number, r: number) => { for (let i = 0; i < n; i++) { const a = make(kind, 3), q = (i / n) * 6.283 + r; a.x = p.x + Math.cos(q) * r; a.z = p.z + Math.sin(q) * r; a.y = g.realm.floor(a.x, a.z, 500, 500); a.ri = 0; a.realm = g.realm.id; g.add(a); g.place(a, a.x, a.z); a.active = true; a.target = p; a.maxHp = a.hp = 4000; g.active.push(a); } };
    let blow = 0, swing = 0;
    return [
      { id: 'river', name: 'Morning by the river', x: 184, z: 326, yaw: 0.35, pitch: 0.7, dist: 19, hour: 9 },
      { id: 'road', name: 'Running to the capital', x: 150, z: 250, yaw: 0.2, pitch: 0.62, dist: 20, hour: 11, tick: (_t, dt) => { const s = 9 * dt; p.x -= s * 0.25; p.z -= s * 0.97; p.y = g.realm.floor(p.x, p.z, p.y + 1, 2); p.yaw = Math.PI + 0.25; } },
      { id: 'city', name: 'Vael Auren, crowded', x: V.x - 29, z: V.z + 84, yaw: 4.7, pitch: 0.62, dist: 30, hour: 13 },
      { id: 'harbour', name: 'Saltmere in the rain', x: S.x - 60, z: S.z + 64, yaw: 3.9, pitch: 0.6, dist: 32, hour: 15, rain: 0.9, fog: 0.2 },
      { id: 'night', name: 'Vael Auren by lamplight', x: V.x + 2, z: V.z + 34, yaw: 0.9, pitch: 0.7, dist: 26, hour: 22 },
      { id: 'woods', name: 'Deep woods', x: -480, z: 220, yaw: 0.8, pitch: 0.5, dist: 26, hour: 16 },
      { id: 'cave', name: 'Under Hermit Falls', x: 0, z: 0, yaw: 0.4, pitch: 0.8, dist: 19, hour: 12, cave: 'glimmerdeep' },
      { id: 'battle', name: 'Fourteen against one', x: 196, z: 378, yaw: 0.6, pitch: 0.8, dist: 17, hour: 10, dirty: true, setup: () => { foes('bandit', 6, 6); foes('wolf', 5, 9); foes('ogre', 3, 12); swing = 0; }, tick: (_t, dt) => { swing -= dt; if (swing < 0) { swing = 0.5; g.want.attack = true; g.fx.explode(p.x + Math.sin(_t * 9) * 5, p.y + 1, p.z + Math.cos(_t * 9) * 5, 2.2); } } },
      { id: 'giant', name: 'The Walking Hill, angry', x: -171, z: 75, yaw: 0.5, pitch: 0.42, dist: 24, hour: 16, dirty: true, before: () => { const T = g.titan; if (!T) return; T.x = p.x - 11; T.z = p.z - 17; T.y = g.over.h(T.x, T.z); }, setup: () => { const T = g.titan; if (!T) return; T.provoked.add(p.id); T.target = p; } },
      { id: 'fire', name: 'A house burns and falls', x: B.x, z: B.z, yaw: 0.35, pitch: 0.7, dist: 24, hour: 20, dirty: true, setup: () => { const h = g.over.buildings.filter((b) => b.loc === 'brackenford').sort((a, b) => b.hw * b.hd - a.hw * a.hd)[3]; g.place(p, h.x + 3, h.z + h.hd + 9); g.over.forAll(h.x, h.z, 6, (i) => { if (Math.random() < 0.3) g.ruin.ignitePart(i); }); for (let i = 0; i < 6; i++) g.ruin.igniteGround(h.x + Math.cos(i) * (h.hw + 1), h.z + Math.sin(i) * (h.hd + 1), 1.6, 1.6); blow = 0; }, tick: (t) => { const h = g.over.buildings.filter((b) => b.loc === 'brackenford').sort((a, b) => b.hw * b.hd - a.hw * a.hd)[3]; if (blow === 0 && t > this.live * 0.2) { blow = 1; g.ruin.blast(h.x, h.y + 2, h.z + h.hd, 5, 420, 0); } else if (blow === 1 && t > this.live * 0.55) { blow = 2; g.ruin.blast(h.x + h.hw * 0.5, h.y + 2, h.z, 5, 420, 0); } } },
    ];
  }

  /** put the world, the sky, the dice and the camera where the scene wants them */
  private async stage(s: Scene) {
    this.war?.disband(); const { g, R } = this.k, p = g.player, rng = new Rng('bench:' + s.id); Math.random = () => rng.next();
    if (s.cave) { if (g.realm.id !== s.cave) await g.enter(s.cave); } else { if (g.realm !== g.over) g.useRealm(g.over); p.x = s.x; p.z = s.z; p.y = g.over.h(s.x, s.z) + 3; g.place(p, s.x, s.z); this.war?.mend(); }
    p.hp = p.maxHp; p.burn = p.stun = 0; g.stick.x = g.stick.y = 0; g.want.attack = false; g.hour = s.hour; const w = g.weather; w.cloud = w.tc = s.rain ? 0.9 : 0.2; w.rain = w.tr = s.rain ?? 0; w.wet = s.rain ? 1 : 0; w.wind = w.tw = 0.45; w.fog = w.tf = s.fog ?? 0.1; w.dir = 0.6; w.hold = g.windHold = 1e9; g.env = null;
    s.before?.(); for (let i = 0; i < 90; i++) { g.hour = s.hour; g.iframes = 9; g.update(1 / 30); } if (!s.cave) { p.x = s.x; p.z = s.z; g.place(p, s.x, s.z); } s.setup?.();
    const c = g.cam; c.x = p.x; c.y = p.y; c.z = p.z; c.yaw = s.yaw; c.pitch = s.pitch; c.dist = s.dist; R.eager = true;
  }
  /** one whole frame of the real game: world, picture and HUD */
  private frame(s: Scene, t: number, dt: number): [number, number] {
    const { g, ui } = this.k, p = g.player; g.hour = s.hour; g.iframes = 9; p.hp = p.maxHp; g.dead = 0; g.cam.yaw = s.yaw + Math.sin(t * 0.55) * 0.3; const a = performance.now(); s.tick?.(t, dt); g.update(dt); const b = performance.now(); g.draw(dt); ui.frame(dt); return [b - a, performance.now() - b];
  }
  private sync() { this.k.R.gl.setRenderTarget(null); this.gl.readPixels(0, 0, 1, 1, this.gl.RGBA, this.gl.UNSIGNED_BYTE, this.px); }
  /** the true price of a frame, in ms: the middle of three back-to-back runs */
  private async cost(s: Scene, t: number): Promise<number> {
    const run = (n: number) => { this.sync(); const a = performance.now(); for (let i = 0; i < n; i++) this.frame(s, (t += 1 / 60), 1 / 60); this.sync(); return (performance.now() - a) / n; };
    await raf(); const first = run(2); if (first > this.burst) return median([first, run(1), run(1)]); const n = clamp(Math.round(this.burst / 3 / first), 2, 40), out: number[] = []; for (let i = 0; i < 3; i++) { await raf(); out.push(run(n)); } return median(out);
  }
  /** ask the graphics chip how long each step of the picture takes it. Nothing where the browser will not say */
  private async steps(s: Scene, t: number): Promise<Record<string, number> | null> {
    const { R } = this.k; if (!R.timing(true)) return null; const ms = R.prof!.ms; for (let i = 0; i < 40; i++) { await raf(); this.frame(s, (t += 1 / 60), 1 / 60); } for (let i = 0; i < 8 && R.prof!.pend.length; i++) { await raf(); this.frame(s, t, 1 / 60); } R.timing(false);
    const out: Record<string, number> = {}; for (const [k, a] of Object.entries(ms)) if (a.length > 1) out[k] = Math.round((k === 'shadow still' ? mean(a) / 16 : median(a)) * 100) / 100; return Object.keys(out).length ? out : null;
  }
  /** and the processor: the game calls out as each stretch of its work ends. Mean over a second or so, in ms */
  private async laps(s: Scene, t: number): Promise<Record<string, number>> {
    const { g, ui } = this.k, sum: Record<string, number> = {}, N = this.warm < 0.5 ? 12 : 70; let at = 0; const lap = (what: string) => { const n = performance.now(); sum[what] = (sum[what] ?? 0) + n - at; at = n; };
    g.lap = lap; for (let i = 0; i < N; i++) { await raf(); t += 1 / 60; const p = g.player; g.hour = s.hour; g.iframes = 9; p.hp = p.maxHp; s.tick?.(t, 1 / 60); at = performance.now(); g.update(1 / 60); lap('sparks, smoke and rubble'); g.draw(1 / 60); lap('sending the picture'); ui.frame(1 / 60); lap('text and buttons'); } g.lap = null;
    return Object.fromEntries(Object.entries(sum).map(([k, v]) => [k, Math.round((v / N) * 100) / 100]));
  }
  private async settle(s: Scene, secs: number) { let last = await raf(), n = 0; const end = last + secs * 1000; for (;;) { const now = await raf(), dt = clamp((now - last) / 1000, 0.001, 0.1); last = now; this.frame(s.live ? s : { ...s, tick: undefined }, 0, dt); if (++n >= 4 && now >= end) return; } }

  private async measure(s: Scene): Promise<Row> {
    for (let go = 0; ; go++) {
      while (document.visibilityState === 'hidden') await new Promise((r) => setTimeout(r, 200)); this.hidden = false; await this.stage(s); await this.settle(s, this.warm); this.k.R.eager = false;
      const gaps: number[] = [], sim: number[] = [], sub: number[] = []; let last = await raf(), t = 0; const end = last + this.live * 1000; for (;;) { const [a, b] = this.frame(s, t, clamp(t ? gaps[gaps.length - 1] / 1000 : 1 / 60, 0.001, 0.1)); sim.push(a); sub.push(b); const now = await raf(); gaps.push(now - last); t += (now - last) / 1000; last = now; if ((now >= end && gaps.length > 1) || this.halt()) break; }
      if (this.hidden && go < 2 && !this.halt()) { this.note('The screen went away during a scene, so that scene was started again.'); continue; }
      const { g, R } = this.k, W = this.war, fight = W && { fighters: W.fighters, riders: W.riders, fallen: W.fallen, rubble: g.P.debris.length, fires: g.ruin.burning }, cpu = W && !this.halt() ? await this.laps(s, t) : undefined; const gpu = this.halt() ? null : await this.steps(s, t); const st = { ...R.stats }, people = g.active.length, parts = g.realm.parts.n, slow = [...gaps].sort((a, b) => b - a), tail = slow.slice(0, Math.max(1, Math.round(slow.length * 0.05))), mid = median(gaps);
      return { id: s.id, name: s.name, fps: r1(1000 / mean(gaps)), low: r1(1000 / mean(tail)), worst: r1(slow[0]), hitches: gaps.filter((v) => v > Math.max(50, mid * 2.5)).length, cost: this.halt() ? 0 : r1(await this.cost(s, t)), sim: r1(mean(sim)), submit: r1(mean(sub)), calls: st.calls, tris: st.tris, strokes: st.dress + st.leaves, people, parts, gpu, ...(fight ? { fight, cpu, peak: [r1(Math.max(...sim)), r1(Math.max(...sub))] as [number, number] } : {}) };
    }
  }
  private halt() { return this.stop || this.lost; }
  private note(t: string) { if (!this.notes.includes(t)) this.notes.push(t); }

  // ------------------------------------------------------------------ the run
  async run(): Promise<Result> {
    const { g, R, ui } = this.k; this.k.apply('high'); this.k.level = 'high'; g.locked = true; g.audio.setVolume(0, 0); document.querySelector('#ui')!.append(this.el);
    this.el.innerHTML = '<div class="now"><div class="row"><b></b><button id="bstop" class="lk">Stop</button></div><div class="pg"><i></i></div><p></p></div>'; this.el.querySelector<HTMLElement>('#bstop')!.onclick = () => { this.stop = true; }; const say = (t: string, f: number) => { this.now = t; this.el.querySelector('b')!.textContent = t; this.el.querySelector<HTMLElement>('.pg i')!.style.width = `${f * 100}%`; }; const hint = this.el.querySelector('p')!;
    let awake: any = null; try { awake = await (navigator as any).wakeLock?.request('screen'); } catch { /* not allowed here */ } hint.textContent = awake ? 'Leave it running and keep this page in front.' : 'Keep this page in front, and touch the screen now and then so it does not go to sleep.';
    say('Timing the screen', 0.01); const ticks: number[] = []; for (let i = 0; i < 45; i++) ticks.push(await raf()); const gap = median(ticks.slice(6).map((v, i) => v - ticks[i + 5])); this.hz = [30, 60, 90, 120, 144].find((h) => Math.abs(1000 / gap / h - 1) < 0.12) ?? Math.round(1000 / gap); if (this.hz < 50) this.note(`The browser only offers ${this.hz} frames a second here. On a phone that is usually Low Power Mode.`);
    g.soc.populate(); g.soc.strays(); g.begin(); ui.buildMap(); g.paused = false; ui.show(true);
    const list = this.war ? this.war.scenes() : this.scenes(), rows: Row[] = [], n = list.length + 3; let heavy: Scene | null = null, levels: Result['levels'] = [], noise = 0, saves: Result['saves'] = [], heat: Result['heat'] = null;
    for (let i = 0; i < list.length && !this.halt(); i++) { say(`${i + 1} of ${list.length}: ${list[i].name}`, i / n); await raf(); const r = await this.measure(list[i]); if (!this.halt()) rows.push(r); }
    // the heaviest scene that can be staged twice shows what each level and each effect costs
    const clean = this.war ? rows.find((r) => r.id === 'war') : rows.filter((r) => !list.find((s) => s.id === r.id)!.dirty).sort((a, b) => b.cost - a.cost)[0], again = this.war ? 'calm' : 'city';
    if (clean && !this.halt()) {
      heavy = list.find((s) => s.id === clean.id)!; const start = this.k.level, S = heavy, at = async () => { await this.settle(S, this.warm * 0.5); return this.cost(S, 0); };
      say('Is it slowing down as it warms?', (n - 3) / n); const city = list.find((s) => s.id === again)!, was = rows.find((r) => r.id === again); if (was) { await this.stage(city); await this.settle(city, this.warm); heat = { scene: city.name, before: was.cost, after: r1(await this.cost(city, this.live)) }; }
      say(`The four detail levels: ${S.name}`, (n - 2) / n); await this.stage(S); await this.settle(S, this.warm); const lv: Record<Level, number[]> = { low: [], mid: [], high: [], ultra: [] }; for (const l of ['high', 'ultra', 'mid', 'low', 'high'] as Level[]) { if (this.halt()) break; this.k.apply(l); lv[l].push(await at()); } levels = (['low', 'mid', 'high', 'ultra'] as Level[]).filter((l) => lv[l].length).map((l) => ({ level: l, cost: r1(mean(lv[l])) }));
      // each effect is switched off and on again, and compared only with its neighbours in time
      say('What costs the most?', (n - 1) / n); this.k.apply(start); const q = { ...R.q }, tests: [string, Partial<typeof R.q>][] = [['A third fewer pixels', { scale: q.scale * 0.816 }], ['Shadows off', { shadows: false }], ['Water reflections off', { reflections: false }], ['Grass off', { grass: 0 }], ['Fewer leaf and roof strokes', { detail: 0 }], ['Edge smoothing off', { msaa: 0 }]], base: number[] = []; if (!this.halt()) base.push(await at());
      for (const [what, o] of tests) { if (this.halt()) break; if (Object.entries(o).every(([k, v]) => (q as any)[k] === v)) continue; Object.assign(R.q, q, o); if (o.scale || o.msaa !== undefined) R.resize(); const off = await at(); Object.assign(R.q, q); if (o.scale || o.msaa !== undefined) R.resize(); if (this.halt()) break; base.push(await at()); saves.push({ what, ms: r1((base[base.length - 1] + base[base.length - 2]) / 2 - off) }); }
      noise = r1(Math.max(0.2, median(base.slice(1).map((v, i) => Math.abs(v - base[i]))))); saves.sort((a, b) => b.ms - a.ms);
    }
    if (this.lost) this.note('The graphics chip gave up during the run (WebGL context lost). That usually means it ran out of memory.'); try { await awake?.release(); } catch { /* gone already */ }
    this.war?.disband(); const res: Result = { kind: this.war ? 'war' : 'tour', v: this.war ? WAR_V : BENCH_V, built: __BUILT__, at: new Date().toISOString().slice(0, 16), level: this.k.level, device: this.device(), rows, heavy: heavy?.name ?? '', levels, saves, noise, heat, stopped: this.stop, notes: this.notes }; g.paused = true; this.report(res); return res;
  }
  private device(): Record<string, string | number> {
    const x = this.gl.getExtension('WEBGL_debug_renderer_info'), n = navigator as any, R = this.k.R; return { gpu: String(this.gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : this.gl.RENDERER) ?? 'hidden'), screen: `${innerWidth}x${innerHeight} @${r1(devicePixelRatio)}`, drawn: `${R.canvas.width}x${R.canvas.height}`, hz: this.hz, cores: n.hardwareConcurrency ?? 0, memory: n.deviceMemory ? `${n.deviceMemory} GB` : 'hidden', load: `${r1(this.k.loadMs / 1000)} s`, browser: navigator.userAgent };
  }

  // ------------------------------------------------------------------ the report
  private report(r: Result) {
    const top = [...r.rows].sort((a, b) => b.cost - a.cost)[0], cap = NAMES; let old: Result | null = null; const slot = r.kind === 'war' ? `${LAST}.war` : LAST; try { old = JSON.parse(localStorage.getItem(slot) ?? 'null'); if (old && (old.v !== r.v || old.level !== r.level)) old = null; if (!r.stopped && r.rows.length) localStorage.setItem(slot, JSON.stringify(r)); } catch { /* no storage here */ }
    const pick = advise(r), avg = mean(r.rows.map((q) => q.cost)), was = old ? mean(old.rows.map((q) => q.cost)) : 0, max = Math.max(20, ...r.rows.map((q) => q.cost)) * 1.02, w = (v: number) => `${(clamp(v / max, 0, 1) * 100).toFixed(1)}%`;
    const head = !top ? 'Stopped before the first scene ended' : top.cost <= GOAL ? `100 pictures a second at ${cap[r.level]}` : top.cost <= 16.7 ? `Smooth at ${cap[r.level]}` : avg <= 16.7 ? `Mostly smooth at ${cap[r.level]}` : top.cost <= 33.4 ? `Playable at ${cap[r.level]}, not yet smooth` : avg <= 33.4 ? `Playable at ${cap[r.level]}, with heavy moments` : `Too heavy at ${cap[r.level]}`;
    const lead = !top ? '' : `A frame takes ${r1(avg)} ms on average. The hardest scene, ${esc(top.name)}, takes ${top.cost} ms, held back by the ${bound(top)}.${was ? ` Last time the average was ${r1(was)} ms.` : ''}`;
    const war = r.kind === 'war', holds = (ms: number) => [...r.rows].reverse().find((q) => q.fight?.fighters && q.cost <= ms), most = holds(GOAL), sixty = holds(16.7), title = !war || !top ? head : !r.rows.some((q) => q.fight?.fighters) ? 'Stopped before the first battle ended' : most ? `100 pictures a second with ${most.fight!.fighters} fighters` : sixty ? `60 pictures a second with ${sixty.fight!.fighters} fighters` : 'A war is still too heavy';
    const busiest = r.rows.filter((q) => q.cpu).sort((a, b) => b.sim + b.submit - a.sim - a.submit)[0], cap1 = (k: string) => esc(k[0].toUpperCase() + k.slice(1));
    const row = (q: Row) => `<li><div class="row"><span>${esc(q.name)}</span><b>${q.cost} ms</b></div><div class="tr"><i style="width:${w(q.cost)}"></i></div><small>${q.fps} fps seen, ${q.low} in the slowest moments${q.hitches ? `, ${q.hitches} stutter${q.hitches > 1 ? 's' : ''}` : ''}${q.fight?.fighters ? `. ${q.fight.riders} riding, ${q.fight.fallen} fell, ${q.fight.rubble} loose pieces` : ''}</small></li>`;
    const marks = `<div class="mk" aria-hidden="true">${max < 60 ? `<span style="left:${w(GOAL)}">100 fps</span>` : ''}<span style="left:max(24px,${w(max < 60 ? 16.7 : 33.3)})">${max < 60 ? 60 : 30} fps</span></div>`;
    this.el.className = 'rep'; this.el.style.setProperty('--a', w(max < 60 ? GOAL : 16.7)); this.el.style.setProperty('--b', w(max < 60 ? 16.7 : 33.3)); const chip = r.rows.find((q) => q.gpu && q.name === r.heavy)?.gpu ?? r.rows.find((q) => q.gpu)?.gpu;
    this.el.innerHTML = `<div class="in"><h2>${title}</h2><p>${lead}</p>${r.notes.map((t) => `<p class="nt">${esc(t)}</p>`).join('')}
${r.rows.length ? `<h3>Cost of one frame, shorter is better</h3>${marks}<ul>${r.rows.map(row).join('')}</ul>` : ''}
${r.levels.length ? `<h3>Detail levels in ${esc(r.heavy)}</h3><dl>${r.levels.map((l) => `<div><dt>${cap[l.level]}${!war && l.level === pick ? ' <em>suggested</em>' : ''}</dt><dd>${l.cost} ms, about ${Math.round(1000 / l.cost)} fps</dd></div>`).join('')}</dl>` : ''}
${r.saves.length ? `<h3>What each change would save there</h3><dl>${r.saves.map((s) => `<div><dt>${s.what}</dt><dd>${s.ms > r.noise ? `${s.ms} ms` : 'too small to tell'}</dd></div>`).join('')}</dl>` : ''}
${chip ? `<h3>The graphics chip, step by step</h3><dl>${Object.entries(chip).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<div><dt>${esc(k[0].toUpperCase() + k.slice(1))}</dt><dd>${v} ms</dd></div>`).join('')}</dl>` : ''}
${busiest ? `<h3>The processor in ${esc(busiest.name)}</h3><dl>${Object.entries(busiest.cpu!).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<div><dt>${cap1(k)}</dt><dd>${v} ms</dd></div>`).join('')}</dl>` : ''}
${r.heat ? `<h3>Heat</h3><p>${esc(r.heat.scene)} took ${r.heat.before} ms early on and ${r.heat.after} ms at the end${r.heat.after > r.heat.before * 1.12 ? '. The device is slowing itself down as it warms.' : ', so it holds its speed.'}</p>` : ''}
<h3>This device</h3><p>${esc(String(r.device.gpu))}<br>${r.device.drawn} drawn on a ${r.device.hz} Hz screen, loaded in ${r.device.load}</p>
<p class="nt">Your saved life was not touched. The result stays on this device unless you copy it.</p><textarea readonly class="hide" aria-label="Benchmark result"></textarea></div>
<div class="btns"><button class="btn" id="bcp">Copy result</button>${!war && r.levels.length === 4 && pick !== r.level ? `<button class="btn" id="bset">Play on ${cap[pick]}</button>` : ''}<button class="btn" id="bbk">Title screen</button></div>`;
    const on = (id: string, f: () => void) => { const b = this.el.querySelector<HTMLElement>(id); if (b) b.onclick = f; }, area = this.el.querySelector('textarea')!; area.value = asText(r);
    on('#bcp', async () => { const b = this.el.querySelector('#bcp')!; try { await navigator.clipboard.writeText(area.value); b.textContent = 'Copied'; } catch { area.classList.remove('hide'); area.focus(); area.select(); b.textContent = 'Select and copy it above'; } });
    on('#bset', () => { this.k.choose(pick); location.reload(); }); on('#bbk', () => location.reload());
  }
}

/** graphics if the chip needs clearly longer than the processor to get through a frame */
const bound = (q: Row) => (q.cost > (q.sim + q.submit) * 1.3 ? 'graphics chip' : 'processor');
/** the prettiest level that keeps up with a fast screen in the hardest scene, else one that holds 60, else 30, else low */
export function advise(r: Result): Level { const ok = (ms: number) => [...r.levels].reverse().find((l) => l.cost <= ms)?.level; return (Number(r.device.hz) > 90 ? ok(GOAL) : undefined) ?? ok(15.5) ?? ok(30) ?? (r.levels.length ? 'low' : r.level); }
export function asText(r: Result): string {
  const pad = (s: string | number, n: number) => String(s).padStart(n), d = r.device;
  return [`Paprika ${r.kind === 'war' ? 'war ' : ''}benchmark v${r.v}, built ${r.built}, run ${r.at}, detail ${r.level}${r.stopped ? ', stopped early' : ''}`, `gpu ${d.gpu} | screen ${d.screen}, drawn ${d.drawn}, ${d.hz} Hz | cores ${d.cores} | memory ${d.memory} | load ${d.load}`, String(d.browser), `${'scene'.padEnd(9)}${pad('fps', 6)}${pad('low', 6)}${pad('worst', 7)}${pad('hitch', 6)}${pad('cost', 7)}${pad('sim', 6)}${pad('submit', 7)}${pad('calls', 6)}${pad('ktris', 6)}${pad('kstrk', 6)}${pad('people', 7)}`,
    ...r.rows.map((q) => `${q.id.padEnd(9)}${pad(q.fps, 6)}${pad(q.low, 6)}${pad(q.worst, 7)}${pad(q.hitches, 6)}${pad(q.cost, 7)}${pad(q.sim, 6)}${pad(q.submit, 7)}${pad(q.calls, 6)}${pad(Math.round(q.tris / 1000), 6)}${pad(Math.round(q.strokes / 1000), 6)}${pad(q.people, 7)}`),
    ...r.rows.filter((q) => q.fight).map((q) => `${q.id.padEnd(9)}fighters ${q.fight!.fighters}, riding ${q.fight!.riders}, fell ${q.fight!.fallen}, rubble ${q.fight!.rubble}, fires ${q.fight!.fires}, worst sim ${q.peak![0]}, worst submit ${q.peak![1]}`), ...r.rows.filter((q) => q.cpu).map((q) => `processor ${q.id}: ${Object.entries(q.cpu!).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', ')}`),
    ...r.rows.filter((q) => q.gpu).map((q) => `chip ${q.id}: ${r1(Object.values(q.gpu!).reduce((a, b) => a + b, 0))} = ${Object.entries(q.gpu!).map(([k, v]) => `${k} ${v}`).join(', ')}`), r.levels.length ? `levels in ${r.heavy}: ${r.levels.map((l) => `${l.level} ${l.cost}`).join(', ')}` : '', r.saves.length ? `saves: ${r.saves.map((s) => `${s.what} ${s.ms}`).join(', ')} (noise ${r.noise})` : '', r.heat ? `heat: ${r.heat.before} then ${r.heat.after}` : '', ...r.notes].filter(Boolean).join('\n');
}
