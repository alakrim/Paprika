// Developer viewer used while hand-building places:  ?preview=<location or cave id>&x=&z=&yaw=&pitch=&dist=&hour=&cloud=
import { computeEnv } from './render/sky';
import { PLight, Renderer } from './render/renderer';
import { MATS } from './world/materials';
import { ATLAS_BY_ID, CAVES } from './world/atlas';
import { biomeWeights } from './world/overworld';
import { SHAPE_ID } from './world/realm';
import { generateCave, generateWorld, loadLocations } from './world/worldgen';

export async function preview(q: URLSearchParams) {
  const id = q.get('preview')!, num = (k: string, d: number) => (q.has(k) ? parseFloat(q.get(k)!) : d);
  const R = new Renderer(document.getElementById('c') as HTMLCanvasElement);
  const cave = CAVES.some((c) => c.id === id), a = ATLAS_BY_ID[id];
  const t0 = performance.now();
  await loadLocations(q.has('all') ? undefined : id);
  const realm = cave ? generateCave(id) : (await generateWorld(() => {}, q.has('all') ? undefined : id)).over;
  R.setRealm(realm); R.eager = true; R.q.reflections = true; if (q.has('far')) R.q.far = num('far', 420);
  const cx = (cave ? 0 : a?.x ?? 0) + num('x', 0), cz = (cave ? 0 : a?.z ?? 0) + num('z', 0);
  const hour = num('hour', 17), w = { cloud: num('cloud', 0.1), rain: num('rain', 0), wind: 0.35, dir: 0.6, wet: num('rain', 0), fog: 0, kind: 0 };
  const b = biomeWeights(cx, cz), env = computeEnv(null, hour, w, realm.mood, cave, { ash: b.ash, snow: 0, swamp: b.swamp, desert: b.desert });
  const figure = q.get('fig') !== '0';
  (window as any).__stats = () => ({ ms: performance.now() - t0, parts: realm.parts.n, lights: realm.lights.length, spots: realm.spots.filter((s) => s.loc === id).length, trees: realm.trees.n, ...R.stats, errors: (globalThis as any).__locErrors ?? [] });
  let frame = 0;
  const loop = () => {
    const t = 12 + frame * 0.05; const y = realm.floor(cx, cz, 500, 500);
    R.cam = { x: cx, y: y + 1.2, z: cz, yaw: num('yaw', 0), pitch: num('pitch', 0.85), dist: num('dist', 60), fov: num('fov', 0.75) };
    const ls: PLight[] = realm.lights.filter((l) => !l.night || env.night > 0.4);
    if (figure) { const m = MATS; R.dyn.push(SHAPE_ID.taper, cx, y, cz, 0.7, 1.25, 0.55, 0, 0, 0, 1, 0x9a2a20, m.robe.id); R.dyn.push(SHAPE_ID.sphere, cx, y + 1.25, cz, 0.36, 0.42, 0.36, 0, 0, 0, 1, 0xd8b090, m.skin.id); }
    const wl = realm.waterAt(cx, cz);
    R.render(t, env, ls, { player: figure ? { x: cx, y, z: cz } : undefined, inside: q.has('inside') ? realm.buildingAt(cx, cz, y) : 0, pushers: [], reflectY: wl > -500 ? wl : null });
    if (++frame === 3) (window as any).__ready = true;
    if (frame < 4) requestAnimationFrame(loop);
  };
  loop();
}
