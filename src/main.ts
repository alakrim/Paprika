import './ui/ui.css';
import { arm, type Role } from './sim/roles';
import type { Prologue } from './game/prologue';
import { Audio } from './audio/audio';
import { Bench } from './bench';
import { Game, SAVE_KEY } from './game/game';
import { Physics } from './physics/physics';
import { Renderer } from './render/renderer';
import { Input } from './ui/input';
import { UI } from './ui/ui';
import { Rng } from './core/math';
import { seedName } from './game/data';
import { makeCreature } from './sim/actor';
import { ATLAS_BY_ID, CAVES } from './world/atlas';
import { generateWorld, loadLocations } from './world/worldgen';

const q = new URLSearchParams(location.search);
const $ = (s: string) => document.querySelector(s) as HTMLElement;
const idle = () => new Promise<void>((r) => setTimeout(r, 0));
const stored = () => { try { return localStorage.getItem(SAVE_KEY); } catch { return null; } };

const LEVELS = { low: { scale: 1, taps: 3, msaa: 0, grass: 0.45, detail: 0.35, shadows: true, reflections: false, far: 190, cell: 6 }, mid: { scale: 1.6, taps: 4, msaa: 2, grass: 0.75, detail: 0.7, shadows: true, reflections: true, far: 300, cell: 6 }, high: { scale: 2.25, taps: 5, msaa: 4, grass: 1, detail: 1, shadows: true, reflections: true, far: 420, cell: 6 }, ultra: { scale: 3, taps: 8, msaa: 4, grass: 1.3, detail: 1, shadows: true, reflections: true, far: 420, cell: 6 } } as const;
type Level = keyof typeof LEVELS;

async function boot() {
  const root = $('#ui'); const ui = new UI(); const t = document.createElement('div'); t.id = 'title'; t.className = 'load'; t.innerHTML = '<div class="st">Lighting the lamps</div><div class="pg"><i></i></div>'; root.append(t);
  const step = async (label: string, f: number) => { $('#title .st').textContent = label; ($('#title .pg i') as HTMLElement).style.width = `${Math.round(f * 100)}%`; await idle(); };
  await step('Lighting the lamps', 0.02); await loadLocations(); const world = await generateWorld((l, f) => step(l, 0.05 + f * 0.8));
  await step('Weighing every stone', 0.9); const P = await Physics.create(), R = new Renderer($('#c') as HTMLCanvasElement), audio = new Audio(); const g = new Game(R, P, world, audio); g.ui = ui; ui.g = g;

  // picture quality: start where the device should manage, then let the frame time decide
  let level: Level = 'mid', nextAt = 0, avgDt = 0; const phone = matchMedia('(pointer:coarse)').matches; const apply = (l: Level) => { level = l; const want = { ...LEVELS[l], ...(phone ? { msaa: 0 } : null), ...(phone && l === 'high' ? { scale: 2 } : null) }; const again = R.q.scale !== want.scale || R.q.msaa !== want.msaa; Object.assign(R.q, want); if (again) R.resize(); }; const pick = () => { nextAt = 0; avgDt = 0; if (ui.set.q !== 'auto') apply(ui.set.q as Level); else apply((Math.min(innerWidth, innerHeight) > 700 && !matchMedia('(pointer:coarse)').matches) || ((navigator.hardwareConcurrency ?? 4) >= 8 && ((navigator as any).deviceMemory ?? 4) >= 8) ? 'high' : 'mid'); }; ui.onQuality = pick; pick(); if (q.has('q')) apply(q.get('q') as Level); if (q.has('fps')) { const f = Number(q.get('fps')); if (f === 30 || f === 45 || f === 60) ui.set.fps = f; }
  audio.setVolume(ui.set.vol, ui.set.mus);
  const resize = () => { R.resize(); ui.resize(); }; addEventListener('resize', resize); ui.resize();
  const input = new Input(g, ui, $('#c'));

  // behind the title the camera drifts over the first town
  await step('Waking the people', 0.96); const a = ATLAS_BY_ID.brackenford; g.begin(); P.warm(a.x, a.z); g.paused = true; let playing = false, benching = false, t0 = performance.now(), slow = 0;
  const start = async (saved: string | null, seed?: string, opening = false) => {
    ui.fade(true); await new Promise((r) => setTimeout(r, 420)); t.className = 'load'; t.innerHTML = '<div class="st">Finding everyone a bed</div>'; await idle();
    if (saved) { try { g.restore(JSON.parse(saved)); g.begin(); const d = JSON.parse(saved); if (d.realm && d.realm !== 'over' && CAVES.some((c) => c.id === d.realm)) await g.enter(d.realm); } catch (e) { console.warn('save unreadable', e); saved = null; } }
    if (!saved) { g.soc.populate(seed?.trim().slice(0, 40) || q.get('seed') || seedName()); g.soc.strays(); g.begin(); }
    ui.buildMap(); t.remove(); playing = true; nextAt = 0; avgDt = 0; t0 = performance.now(); g.paused = false; ui.show(true); ui.fade(false); if (!saved) { g.hour = 7.4; g.regionT = 8; if (opening) (g.parts.get('prologue') as Prologue).open(); else ui.banner('Paprika', `The year ${g.soc.hist?.year}. You wake on a riverbank. Someone has already named the town after you left it.`); }
  };
  const has = stored(); t.className = ''; t.innerHTML = `<h1>Paprika</h1><p>a red scarf, a broken crown, a world that keeps going</p>${has ? '<button class="btn" id="go">Continue</button>' : ''}<button class="btn" id="new">${has ? 'New life' : 'Begin'}</button><div class="sd"><label for="seed">World</label><input id="seed" maxlength="40" autocomplete="off" spellcheck="false"><button id="dice" aria-label="Another world">another</button></div><button class="lk" id="bn">Benchmark this device at High, about 90 seconds</button><button class="lk" id="bw">Benchmark a war, about 90 seconds</button><div class="cr">An open world that does not wait for you. Best with sound.</div>`;
  const press = (id: string, f: () => void) => { const b = document.getElementById(id); if (b) b.onclick = () => { audio.unlock(); (document.querySelectorAll('#title .btn') as NodeListOf<HTMLButtonElement>).forEach((e) => (e.disabled = true)); f(); }; };
  const sd = document.getElementById('seed') as HTMLInputElement; sd.value = q.get('seed') ?? seedName(); document.getElementById('dice')!.onclick = () => { sd.value = seedName(); };
  let sure = false; press('go', () => start(has)); const nb = document.getElementById('new')!; nb.onclick = () => { audio.unlock(); if (has && !sure) { sure = true; nb.textContent = 'Let the old life go?'; return; } (document.querySelectorAll('#title .btn') as NodeListOf<HTMLButtonElement>).forEach((e) => (e.disabled = true)); start(null, sd.value, true); };

  const bench = async (quick = false, kind: 'tour' | 'war' | 'probe' = 'tour') => {
    benching = true; t.remove(); const B = new Bench({ g, R, P, ui, level, loadMs, make: (k, l) => makeCreature(k, l, new Rng(Math.random() * 1e9)), apply, choose: (l) => { ui.set.q = l; try { localStorage.setItem('paprika.set', JSON.stringify(ui.set)); } catch { /* private mode */ } } }, quick, kind === 'probe' ? 'war' : kind); return kind === 'probe' ? B : B.run();
  };
  document.getElementById('bn')!.onclick = () => void bench(); document.getElementById('bw')!.onclick = () => void bench(false, 'war');

  const frame = (now: number) => {
    if (benching) return; requestAnimationFrame(frame);
    const cap = !playing || g.paused ? 30 : ui.set.fps, stepMs = 1000 / cap;
    if (nextAt && now + 1.5 < nextAt) return;
    nextAt = !nextAt || now - nextAt > stepMs * 2 ? now + stepMs : nextAt + stepMs;
    const dt = Math.min(0.1, (now - t0) / 1000); t0 = now; if (dt <= 0) return;
    if (!playing) { g.update(0); const s = now / 1000; g.cam.yaw = 0.5 + Math.sin(s * 0.03) * 0.5; g.cam.pitch = 0.5; g.cam.dist = 30; g.player.x = a.x - 6; g.player.z = a.z - 4; g.hour = 19.1; g.draw(dt); return; }
    input.update(dt);
    // a window is up: the world holds its breath, and behind a full screen one the last picture can simply stay
    if (g.paused) { g.idle(dt); if (!ui.covered) g.draw(dt); ui.frame(dt); return; }
    g.update(dt); g.draw(dt); ui.frame(dt);
    if (ui.set.q === 'auto' && document.visibilityState === 'visible') { avgDt = avgDt ? avgDt * 0.9 + dt * 0.1 : dt; const budget = Math.max(0.026, (1 / cap) * 1.35); if (avgDt > budget) slow += dt; else slow *= 0.985; if (slow > 5) { slow = 0; avgDt = 0; if (level === 'high') apply('mid'); else if (level === 'mid') apply('low'); else if (R.q.scale > 0.75) { R.q.scale = 0.75; R.q.grass = 0.3; R.resize(); } } }
  };
  document.addEventListener('visibilitychange', () => { const h = document.visibilityState === 'hidden'; audio.suspend(h); if (!h) { nextAt = 0; t0 = performance.now(); } if (h && playing) g.save(); });
  Object.assign(window as any, { ATLAS: ATLAS_BY_ID, game: g, R, P, ui, audio, __start: start }); (g as any).__mk = (k: string, l: number, role?: Role) => { const r = new Rng(Math.random() * 1e9), a = makeCreature(k, l, r); if (role) arm(a, role, r); return a; };
  // a new version of the page: keep the life that was being lived
  const hot = (window as any).claude?.hot; hot?.snapshot?.(() => { if (playing) g.save(); return { resume: playing }; }); hot?.ready?.((d: any) => { if (d?.resume && !playing && stored()) void start(stored()); });
  const loadMs = performance.now(); (window as any).__bench = bench;
  if (q.has('play')) { audio.unlock(); await start(null, undefined, q.has('scene')); } if (!q.has('manual')) requestAnimationFrame(frame); (window as any).__booted = true;
}

if (q.has('preview')) import('./preview').then((m) => m.preview(q));
else boot().catch((e) => { console.error(e); const s = document.querySelector('#title .st'); if (s) s.textContent = `Something broke while loading: ${e?.message ?? e}`; });
