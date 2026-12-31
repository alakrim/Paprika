// The continent at a glance: where everything is, which biome, how it connects.
// World is 2048 x 2048 m, origin at the centre. -z is north, +z is south, +x is east.

import { SCHOOL_PLACES, SCHOOL_ROADS } from './atlas-schools';
import { WILD_PLACES, WILD_ROADS } from './atlas-wilds';

export type LocKind = 'city' | 'town' | 'ruin' | 'camp' | 'wild';
export interface AtlasEntry {
  id: string; name: string; kind: LocKind;
  x: number; z: number; r: number;
  /** base height; the ground is roughly levelled here before the location's own terrain() runs */
  y: number;
  /** 0..1 how much of the radius is pre-flattened */
  flat: number;
  /** hidden places are not drawn on the map until found */
  hidden?: boolean;
  /** keep wild trees within the radius */
  wild?: boolean;
}
const L = (id: string, name: string, kind: LocKind, x: number, z: number, r: number, y: number, flat = 0.85, o: Partial<AtlasEntry> = {}): AtlasEntry => ({ id, name, kind, x, z, r, y, flat, ...o });

export const ATLAS: AtlasEntry[] = [
  // --- cities
  L('vael-auren', 'Vael Auren', 'city', 40, -80, 130, 9),
  L('saltmere', 'Saltmere', 'city', -90, 668, 120, 3.2),
  L('korrhold', 'Korrhold', 'city', -190, -700, 110, 46),
  L('ushkar', 'Ushkar', 'city', 700, 170, 120, 14),
  L('ysmere', 'Ysmere', 'city', -700, -120, 115, 12),
  // --- towns
  L('brackenford', 'Brackenford', 'town', 190, 330, 62, 5),
  L('tollens-rest', "Tollen's Rest", 'town', 390, 30, 50, 11),
  L('greywick', 'Greywick', 'town', -400, -330, 52, 16),
  L('hollowmere', 'Hollowmere', 'town', -620, 540, 60, 1.6),
  L('redgallow', 'Redgallow', 'town', 590, -250, 60, 24),
  L('winterwatch', 'Winterwatch', 'town', 210, -580, 56, 40),
  L('gullhook', 'Gullhook', 'town', 470, 690, 56, 3),
  L('dunewell', 'Dunewell', 'town', 840, 470, 50, 9),
  L('merrowby', 'Merrowby', 'town', -290, 170, 52, 8),
  L('cinderfast', 'Cinderfast', 'town', 560, -580, 42, 34),
  L('horn-camp', 'The Horn Camp', 'camp', 610, 480, 46, 12),
  // --- ruins, wonders, hidden places
  L('sunken-choir', 'The Sunken Choir', 'ruin', -810, 720, 52, 1.2),
  L('giants-table', "The Giant's Table", 'ruin', -150, -390, 36, 22),
  L('fallen-colossus', 'The Fallen Colossus', 'ruin', 420, 300, 50, 13),
  L('cinder-crown', 'The Cinder Crown', 'ruin', 800, -780, 80, 96, 0.5),
  L('bone-orchard', 'The Bone Orchard', 'ruin', 300, -300, 52, 17),
  L('moonwell', 'Moonwell Glade', 'wild', -900, -440, 36, 20, 0.8, { hidden: true }),
  L('old-vael', 'Old Vael', 'ruin', -400, 420, 74, 7),
  L('watchers-spire', "The Watcher's Spire", 'ruin', -580, -790, 42, 78),
  L('crows-keep', "Crow's Keep", 'camp', -80, 370, 42, 15),
  L('hermit-falls', 'Hermit Falls', 'wild', -480, -600, 38, 38, 0.7, { hidden: true }),
  L('shattered-observatory', 'The Shattered Observatory', 'ruin', 930, -130, 42, 40),
  L('gull-light', 'Gull Light', 'ruin', 190, 890, 44, 5),
  L('witch-garden', "The Witch's Garden", 'wild', -900, 260, 34, 6, 0.85, { hidden: true }),
  ...SCHOOL_PLACES, ...WILD_PLACES,
];
export const ATLAS_BY_ID: Record<string, AtlasEntry> = Object.fromEntries(ATLAS.map((a) => [a.id, a]));

/** Interiors: id -> name, and the location that holds the entrance. */
export const CAVES: { id: string; name: string; in: string }[] = [
  { id: 'catacombs', name: 'The Gilded Catacombs', in: 'vael-auren' },
  { id: 'underforge', name: 'The Underforge', in: 'korrhold' },
  { id: 'rootwarren', name: 'The Rootwarren', in: 'ysmere' },
  { id: 'smugglers-run', name: "Smuggler's Run", in: 'gullhook' },
  { id: 'the-pit', name: 'The Pit', in: 'redgallow' },
  { id: 'drowned-vault', name: 'The Drowned Vault', in: 'sunken-choir' },
  { id: 'wyrms-gullet', name: "The Wyrm's Gullet", in: 'cinder-crown' },
  { id: 'glimmerdeep', name: 'Glimmerdeep', in: 'hermit-falls' },
  { id: 'frozen-tomb', name: 'The Frozen Tomb', in: 'watchers-spire' },
  { id: 'ziggurat', name: 'Beneath the Ziggurat', in: 'ushkar' },
];

/** Roads, as pairs with optional waypoints. Trade, armies and refugees all travel these. */
export interface RoadDef { a: string; b: string; kind: 'cobble' | 'path'; w: number; via?: [number, number][] }
export const ROADS: RoadDef[] = [
  { a: 'vael-auren', b: 'brackenford', kind: 'cobble', w: 5 },
  { a: 'brackenford', b: 'saltmere', kind: 'path', w: 4.5 },
  { a: 'vael-auren', b: 'tollens-rest', kind: 'cobble', w: 5 },
  { a: 'tollens-rest', b: 'ushkar', kind: 'path', w: 4.5 },
  { a: 'tollens-rest', b: 'redgallow', kind: 'path', w: 4 },
  { a: 'tollens-rest', b: 'fallen-colossus', kind: 'path', w: 3 },
  { a: 'fallen-colossus', b: 'brackenford', kind: 'path', w: 3 },
  { a: 'ushkar', b: 'dunewell', kind: 'path', w: 4 },
  { a: 'ushkar', b: 'horn-camp', kind: 'path', w: 3 },
  { a: 'horn-camp', b: 'gullhook', kind: 'path', w: 3 },
  { a: 'saltmere', b: 'gullhook', kind: 'path', w: 3.5 },
  { a: 'vael-auren', b: 'merrowby', kind: 'cobble', w: 4.5 },
  { a: 'merrowby', b: 'old-vael', kind: 'path', w: 3 },
  { a: 'old-vael', b: 'hollowmere', kind: 'path', w: 3 },
  { a: 'old-vael', b: 'saltmere', kind: 'path', w: 3.5 },
  { a: 'hollowmere', b: 'sunken-choir', kind: 'path', w: 2.5 },
  { a: 'merrowby', b: 'ysmere', kind: 'path', w: 4 },
  { a: 'merrowby', b: 'greywick', kind: 'path', w: 3.5 },
  { a: 'greywick', b: 'ysmere', kind: 'path', w: 3.5 },
  { a: 'greywick', b: 'giants-table', kind: 'path', w: 3 },
  { a: 'giants-table', b: 'vael-auren', kind: 'path', w: 3.5 },
  { a: 'giants-table', b: 'korrhold', kind: 'path', w: 4 },
  { a: 'korrhold', b: 'winterwatch', kind: 'path', w: 3.5 },
  { a: 'winterwatch', b: 'bone-orchard', kind: 'path', w: 3.5 },
  { a: 'bone-orchard', b: 'vael-auren', kind: 'path', w: 4 },
  { a: 'bone-orchard', b: 'tollens-rest', kind: 'path', w: 3 },
  { a: 'redgallow', b: 'cinderfast', kind: 'path', w: 3 },
  { a: 'cinderfast', b: 'cinder-crown', kind: 'path', w: 2.5 },
  { a: 'korrhold', b: 'watchers-spire', kind: 'path', w: 2.5 },
  { a: 'crows-keep', b: 'old-vael', kind: 'path', w: 2.5 },
  { a: 'crows-keep', b: 'brackenford', kind: 'path', w: 2.5 },
  { a: 'redgallow', b: 'shattered-observatory', kind: 'path', w: 2.5 },
  { a: 'winterwatch', b: 'cinderfast', kind: 'path', w: 3 },
  ...SCHOOL_ROADS, ...WILD_ROADS,
];

/** Rivers from source to sea; [x, z, width]. All rivers sit at sea level 0 in carved valleys. */
export const RIVERS: [number, number, number][][] = [
  // the Auren: rises under Korrhold, past the capital's west gate, to Saltmere's bay
  [[-90, -560, 7], [-60, -470, 9], [-10, -380, 11], [-50, -290, 12], [-125, -210, 14], [-140, -90, 16], [-110, 20, 16], [-40, 110, 17], [20, 200, 18], [70, 300, 18], [60, 400, 20], [10, 490, 22], [-30, 570, 26], [40, 700, 40], [70, 800, 70]],
  // the Lethe: through the western forest into the Drown
  [[-560, -520, 6], [-600, -400, 8], [-560, -280, 9], [-590, -200, 10], [-580, -60, 11], [-620, 60, 12], [-600, 190, 13], [-660, 300, 15], [-700, 420, 18], [-730, 560, 22], [-720, 690, 30], [-650, 830, 50]],
  // the Scour: a red desert river
  [[560, -120, 6], [580, -20, 7], [560, 90, 8], [545, 200, 9], [520, 340, 10], [540, 420, 10], [530, 560, 13], [560, 700, 20], [580, 820, 40]],
];

export interface Region { id: string; name: string; x: number; z: number; }
export type Biome = 'plains' | 'forest' | 'mountain' | 'snow' | 'desert' | 'swamp' | 'ash' | 'coast' | 'sea';
