// Waysides: the inns, crossings, shrines, camps and oddities between the towns. Same shape as the entries in atlas.ts; keep clear of other places (ATLAS there) by at least r + 40.
import type { AtlasEntry, RoadDef } from './atlas';

const W = (id: string, name: string, x: number, z: number, r: number, y: number, o: Partial<AtlasEntry> = {}): AtlasEntry => ({ id, name, kind: 'wild', x, z, r, y, flat: 0.85, ...o });

export const WILD_PLACES: AtlasEntry[] = [
  W('two-milestones', 'The Two Milestones', -330, -84, 36, 12, { kind: 'town' }),
  W('toll-bridge', 'Honest Bridge', -612, 60, 30, 2.6, { flat: 0.5 }),
  W('slow-ferry', 'The Slow Ferry', 8, 182, 32, 2.6, { flat: 0.55 }),
  W('emberly', 'Emberly', -186, 468, 32, 13),
  W('gibbet-cross', 'Gibbet Cross', 414, -452, 22, 11),
  W('charcoal-burners', 'The Smoulders', -498, -204, 30, 15, { kind: 'town' }),
  W('good-door', 'The Good Door', -930, 60, 20, 17, { hidden: true }),
  W('drovers-stance', "Drovers' Stance", 222, 590, 44, 8),
  W('wrong-stones', 'The Wrong Stones', 80, -396, 26, 10),
  W('salt-pans', 'Grey Pans', 270, 700, 32, 3.4, { kind: 'town' }),
  W('bee-slope', 'Telling Hill', -236, 326, 28, 8),
  W('dry-keel', 'The Dry Keel', 914, -440, 32, 8),
  W('bone-light', 'The Bone Light', 690, -522, 34, 44),
  W('winter-hut', 'The Winter Hut', 56, -880, 18, 80, { hidden: true, flat: 0.9 }),
  W('fallen-bell', 'The Bell in the Field', -474, 744, 34, 3.2),
  W('long-arches', 'The Unarrived Water', 250, 150, 46, 12),
  W('post-oak', 'The Post Oak', -498, 84, 20, 10),
  W('straw-watch', 'The Straw Watch', -354, -492, 24, 15),
];
export const WILD_ROADS: RoadDef[] = [
  { a: 'merrowby', b: 'two-milestones', kind: 'path', w: 3.5 }, { a: 'two-milestones', b: 'greywick', kind: 'path', w: 3.5 },
  { a: 'ysmere', b: 'toll-bridge', kind: 'path', w: 3 }, { a: 'toll-bridge', b: 'post-oak', kind: 'path', w: 3 }, { a: 'post-oak', b: 'merrowby', kind: 'path', w: 3 },
  { a: 'merrowby', b: 'slow-ferry', kind: 'path', w: 3 }, { a: 'slow-ferry', b: 'brackenford', kind: 'path', w: 3 },
  { a: 'emberly', b: 'old-vael', kind: 'path', w: 2.5 },
  { a: 'bone-orchard', b: 'gibbet-cross', kind: 'path', w: 3 }, { a: 'gibbet-cross', b: 'redgallow', kind: 'path', w: 3 },
  { a: 'greywick', b: 'charcoal-burners', kind: 'path', w: 2.5 }, { a: 'charcoal-burners', b: 'ysmere', kind: 'path', w: 2.5 },
  { a: 'brackenford', b: 'drovers-stance', kind: 'path', w: 4 }, { a: 'drovers-stance', b: 'gullhook', kind: 'path', w: 3.5 },
  { a: 'gullhook', b: 'salt-pans', kind: 'path', w: 3 },
  { a: 'merrowby', b: 'bee-slope', kind: 'path', w: 2.5 },
  { a: 'cinderfast', b: 'bone-light', kind: 'path', w: 2.5 },
  { a: 'hollowmere', b: 'fallen-bell', kind: 'path', w: 2.5 },
];
