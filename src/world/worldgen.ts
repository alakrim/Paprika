import { Rng, smooth } from '../core/math';
import { ATLAS, ATLAS_BY_ID, CAVES } from './atlas';
import { Builder, TerrainKit } from './builder';
import type { CaveDef, LocationDef } from './location';
import { GROUND } from './materials';
import { growWilds, layRoads, paintOverworld, Road, shapeOverworld, WORLD } from './overworld';
import { Realm } from './realm';

const mods = import.meta.glob('./locations/*.ts') as Record<string, () => Promise<{ default?: LocationDef | CaveDef }>>;
export const LOCATIONS: Record<string, LocationDef> = {};
export const CAVEDEFS: Record<string, CaveDef> = {};
let loaded = false;
/** Loads every hand-built place. A file that fails to parse only takes itself down. */
export async function loadLocations(only?: string) {
  if (loaded) return;
  loaded = true;
  const res = await Promise.allSettled(Object.entries(mods).filter(([k]) => !only || k.endsWith(`/${only}.ts`)).map(async ([k, f]) => ({ k, m: await f() })));
  for (const r of res) {
    if (r.status === 'rejected') { console.error('[location failed to load]', r.reason); (globalThis as any).__locErrors = [...((globalThis as any).__locErrors ?? []), String(r.reason)]; continue; }
    const d = r.value.m.default;
    if (!d) continue;
    if ('size' in d) CAVEDEFS[d.id] = d as CaveDef; else LOCATIONS[d.id] = d;
  }
}

export interface World { over: Realm; roads: Road[] }
export type Progress = (label: string, f: number) => void | Promise<void>;

function guarded(what: string, fn: () => void) {
  try { fn(); } catch (e) { console.error(`[location ${what}]`, e); (globalThis as any).__locErrors = [...((globalThis as any).__locErrors ?? []), `${what}: ${(e as Error).stack ?? e}`]; }
}

/** `only` builds just one location and the country around it (developer previews). */
export async function generateWorld(progress: Progress = () => {}, only?: string): Promise<World> {
  await loadLocations(only);
  const near = only && ATLAS_BY_ID[only] ? { x: ATLAS_BY_ID[only].x, z: ATLAS_BY_ID[only].z, r: ATLAS_BY_ID[only].r + 260 } : undefined;
  const r = new Realm('over', 'The Paprika Marches', WORLD, 2, false);
  r.mood = { ambient: 0x2a3448, ambientPower: 1, fog: 0x0c1018, fogDensity: 0.0075, music: 'wild' };
  await progress('Raising mountains', 0.05);
  shapeOverworld(r);
  await progress('Seeding the plains', 0.3);
  paintOverworld(r, near);
  await progress('Sculpting old places', 0.45);
  for (const a of ATLAS) {
    const def = LOCATIONS[a.id];
    if (def?.terrain && (!only || only === a.id)) guarded(`${a.id} terrain`, () => def.terrain!(new TerrainKit(r, a.x, a.z, a.y, new Rng(a.id + ':t'))));
  }
  await progress('Laying roads', 0.55);
  const roads = layRoads(r, only);
  await progress('Building cities, stone by stone', 0.65);
  for (const a of ATLAS) {
    const def = LOCATIONS[a.id];
    if (def && (!only || only === a.id)) guarded(a.id, () => def.build(new Builder(r, a.id, a.x, a.z, a.y, a.id)));
  }
  await progress('Growing forests', 0.78);
  const mask = (x: number, z: number) => {
    let m = 0;
    for (const a of ATLAS) { const d = Math.hypot(x - a.x, z - a.z); const R = a.wild ? 0 : a.r * 0.96; if (d < R + 10) m = Math.max(m, 1 - smooth(R, R + 10, d)); }
    return m;
  };
  growWilds(r, roads, mask, near);
  await progress('Walking every path once', 0.88);
  for (let i = 0; i < r.parts.n; i++) r.indexPart(i);
  if (!only) r.bakeNav();
  await progress('Waking the people', 0.96);
  return { over: r, roads };
}

/** Build a cave / dungeon interior on demand. */
export function generateCave(id: string): Realm {
  const info = CAVES.find((c) => c.id === id);
  const def = CAVEDEFS[id];
  const size = def?.size ?? 128;
  const r = new Realm(id, info?.name ?? id, size, 1, true);
  const wall = def?.wallH ?? 5;
  const n = r.hn;
  const rng = new Rng(id);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) r.height[j * n + i] = wall + (((i * 7919 + j * 104729) % 97) / 97) * 0.7;
  r.kind.fill(GROUND.void.id);
  if (def?.water !== undefined) r.water.fill(def.water);
  r.mood = { ambient: 0x36405a, ambientPower: 1, fog: 0x06070b, fogDensity: 0.016, music: 'cave', ...(def?.mood ?? {}) };
  if (def) {
    guarded(`${id} terrain`, () => def.terrain?.(new TerrainKit(r, 0, 0, 0, rng)));
    guarded(id, () => def.build(new Builder(r, id, 0, 0, 0, id)));
  } else {
    // unfinished cave: a plain round chamber with a way out
    const t = new TerrainKit(r, 0, 0, 0, rng);
    t.carve(0, 0, 18);
    const b = new Builder(r, id, 0, 0, 0, id);
    b.arrive(0, 10, info?.in ?? '');
    b.door(0, 15, info?.in ?? '', 'Leave');
    b.torch(4, 8); b.torch(-4, 8);
  }
  // rock faces next to carved floor read as cliff, not void
  for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) {
    const k = j * n + i;
    if (r.kind[k] !== GROUND.void.id) continue;
    let near = false;
    for (let b = -2; b <= 2 && !near; b++) for (let a = -2; a <= 2; a++) { const q = (j + b) * n + i + a; if (q >= 0 && q < n * n && r.kind[q] !== GROUND.void.id && r.kind[q] !== GROUND.cliff.id) { near = true; break; } }
    if (near) r.kind[k] = GROUND.cliff.id;
  }
  for (let i = 0; i < r.parts.n; i++) r.indexPart(i);
  r.bakeNav();
  // solid rock blocks walking even where the slope test is ambiguous
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (r.kind[j * n + i] === GROUND.void.id) r.nav[j * n + i] = 1;
  return r;
}
export const nameOf = (id: string) => ATLAS_BY_ID[id]?.name ?? CAVES.find((c) => c.id === id)?.name ?? id;
