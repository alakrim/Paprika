// Seats of the schools that stand outside any town. Same shape as the entries in atlas.ts; keep clear of other places (ATLAS there) by at least r + 40.
import type { AtlasEntry, RoadDef } from './atlas';

export const SCHOOL_PLACES: AtlasEntry[] = [
  { id: 'palimpsest', name: 'The Palimpsest', kind: 'camp', x: -420, z: 80, r: 36, y: 12.4, flat: 0.85 },
  { id: 'raincount', name: 'Raincount', kind: 'camp', x: 270, z: -110, r: 38, y: 14, flat: 0.85 },
  { id: 'second-stair', name: 'The Second Stair', kind: 'camp', x: 320, z: -445, r: 36, y: 9, flat: 0.85 },
  { id: 'antler-lodge', name: 'The Antler Lodge', kind: 'camp', x: -690, z: -455, r: 36, y: 12.5, flat: 0.85, wild: true },
];
export const SCHOOL_ROADS: RoadDef[] = [
  { a: 'merrowby', b: 'palimpsest', kind: 'path', w: 3 },
  { a: 'vael-auren', b: 'raincount', kind: 'path', w: 3 },
  { a: 'bone-orchard', b: 'second-stair', kind: 'path', w: 3 },
  { a: 'winterwatch', b: 'second-stair', kind: 'path', w: 2.5 },
  { a: 'greywick', b: 'antler-lodge', kind: 'path', w: 2.5, via: [[-520, -420]] },
  { a: 'ysmere', b: 'antler-lodge', kind: 'path', w: 2.5 },
];
