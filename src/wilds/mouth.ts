// Where a road comes in, seen from the middle of a place.
import type { TerrainKit } from '../world/builder';
import { ATLAS_BY_ID } from '../world/atlas';

export function mouth(here: string, to: string, d?: number): [number, number] {
  const a = ATLAS_BY_ID[here], b = ATLAS_BY_ID[to], dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, r = d ?? a.r * 0.94; return [(dx / l) * r, (dz / l) * r];
}
/** a short lane from the middle (or from p) out to meet the road from each neighbour */
export function lanes(t: TerrainKit, here: string, to: string[], w = 3, from: [number, number] = [0, 0]) { for (const id of to) t.road([from, mouth(here, id)], w, 'path'); }
