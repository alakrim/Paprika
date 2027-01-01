// Pure data: creatures, weapons, goods, skills, factions, names.
import { Rng } from '../core/math';
import type { Look, WeaponKind } from '../render/bodies';

// ------------------------------------------------------------------ factions
export interface FactionDef { id: string; name: string; color: number; lawful: boolean; desc: string }
export const FACTIONS: Record<string, FactionDef> = {
  crown: { id: 'crown', name: 'The Auren Crown', color: 0xc8a040, lawful: true, desc: 'Holds the high roads, the courts, and the royal tax.' },
  salt: { id: 'salt', name: 'The Salt Compact', color: 0x4a8aa0, lawful: true, desc: 'Merchant princes of the coast. Trade charters, harbour dues, and hired blades.' },
  korr: { id: 'korr', name: 'The Korr Holds', color: 0xc86a30, lawful: true, desc: 'Durn of the high stone halls. Every debt and oath is carved in stone.' },
  chain: { id: 'chain', name: 'The Gilded Chain', color: 0xa02a2a, lawful: false, desc: 'Slavers of the red desert.' },
  leaves: { id: 'leaves', name: 'The Court of Leaves', color: 0x5a9a5a, lawful: true, desc: 'Keepers of the deep woods and the old groves.' },
  horn: { id: 'horn', name: 'The Horn Clans', color: 0x9a6a3a, lawful: false, desc: 'Nomads of the scrubland who bow to no settled banner.' },
  fen: { id: 'fen', name: 'The Fenfolk', color: 0x6a8a6a, lawful: false, desc: 'Marsh dwellers who know every shifting bank and hidden channel.' },
  gull: { id: 'gull', name: 'The Free Crews', color: 0x5a6a8a, lawful: false, desc: 'Freebooters and smugglers along the southern coves.' },
  crows: { id: 'crows', name: "Crow's Banner", color: 0x3a3a44, lawful: false, desc: 'Deserters who turned to highway robbery.' },
  cinder: { id: 'cinder', name: 'The Cinder Faith', color: 0xd04a20, lawful: true, desc: 'Ascetics who tend the ash shrines and keep watch beneath the mountain.' },
  free: { id: 'free', name: 'Free Folk', color: 0x9a9a88, lawful: true, desc: 'No banner, no master.' },
  beast: { id: 'beast', name: 'The Wild', color: 0x5a5a4a, lawful: false, desc: '' },
  undead: { id: 'undead', name: 'The Unquiet', color: 0x7a8a9a, lawful: false, desc: '' },
  player: { id: 'player', name: 'Your Company', color: 0xd8482a, lawful: false, desc: 'Whoever follows you.' },
};
/** starting relations -100..100 */
export const RELATIONS: [string, string, number][] = [
  ['crown', 'salt', 25], ['crown', 'korr', 20], ['crown', 'chain', -30], ['crown', 'leaves', -5], ['crown', 'horn', -20], ['crown', 'crows', -80], ['crown', 'gull', -55], ['crown', 'cinder', 0], ['crown', 'fen', 5], ['crown', 'free', 30],
  ['salt', 'chain', 10], ['salt', 'gull', -45], ['salt', 'korr', 30], ['salt', 'crows', -60], ['salt', 'free', 30], ['salt', 'fen', 10], ['salt', 'horn', -10],
  ['korr', 'chain', -40], ['korr', 'crows', -50], ['korr', 'cinder', -20], ['korr', 'free', 20], ['korr', 'horn', 0],
  ['chain', 'horn', -90], ['chain', 'free', -45], ['chain', 'fen', -60], ['chain', 'leaves', -60], ['chain', 'crows', 10], ['chain', 'gull', 5], ['chain', 'cinder', 5],
  ['leaves', 'horn', 10], ['leaves', 'crows', -50], ['leaves', 'fen', 30], ['leaves', 'cinder', -35], ['leaves', 'free', 10],
  ['horn', 'crows', -30], ['horn', 'free', 5], ['horn', 'gull', 0], ['fen', 'crows', -40], ['free', 'crows', -60], ['free', 'gull', -10], ['free', 'cinder', 10], ['gull', 'crows', 10],
  ['player', 'crows', -62], ['player', 'chain', -20], ['player', 'gull', -25], ['player', 'free', 10],
];
export const RACES: Record<string, { name: string; skin: number[]; hair: number[]; scale: [number, number]; stout: number; hp: number; dmg: number; speed: number; look: Partial<Look> }> = {
  human: { name: 'human', skin: [0xd8b090, 0xb98a6a, 0x8a5c40, 0xc89c78], hair: [0x3a2a20, 0x6a4a2c, 0xb08a4a, 0x8a8480, 0x1c1816], scale: [0.95, 1.06], stout: 1, hp: 1, dmg: 1, speed: 1, look: {} },
  durn: { name: 'durn', skin: [0xc89878, 0xa87858, 0xb08468], hair: [0x8a3a1c, 0x5a3a24, 0x9a9490, 0x2c2420], scale: [0.8, 0.88], stout: 1.32, hp: 1.35, dmg: 1.12, speed: 0.88, look: { beard: true } },
  sylfen: { name: 'sylfen', skin: [0xd8c8a8, 0xb8a888, 0xa0b098], hair: [0xd8d0b8, 0x6a7a4a, 0x3a4a40, 0xb87a4a], scale: [1.06, 1.16], stout: 0.88, hp: 0.9, dmg: 1.05, speed: 1.12, look: { ears: true } },
  gorrak: { name: 'gorrak', skin: [0x7a5844, 0x5c4436, 0x8a6a50], hair: [0x2a201a, 0x4a3020], scale: [1.18, 1.34], stout: 1.26, hp: 1.6, dmg: 1.35, speed: 0.98, look: { horns: true } },
  ashen: { name: 'ashen', skin: [0x6a6462, 0x55504e, 0x7a7470], hair: [0xb8b0a8, 0x1c1a19, 0xc85a2a], scale: [0.98, 1.08], stout: 0.95, hp: 1, dmg: 1.12, speed: 1, look: { glow: 0xff7a2a } },
  fenling: { name: 'fenling', skin: [0x8a9a6a, 0x7a8a72, 0x9aa080], hair: [0x3a4a30, 0x5a5a3a], scale: [0.64, 0.74], stout: 1.02, hp: 0.7, dmg: 0.8, speed: 1.1, look: { ears: true, glow: 0xc8e070 } },
};

// ------------------------------------------------------------------ names
const SYL: Record<string, [string[], string[]]> = {
  human: [['Al', 'Bren', 'Cor', 'Dav', 'El', 'Fen', 'Gar', 'Hal', 'Is', 'Jor', 'Ket', 'Lor', 'Mar', 'Ned', 'Os', 'Per', 'Ros', 'Sel', 'Tam', 'Wil', 'Yor', 'Mir', 'Ana', 'Bea'], ['ric', 'na', 'an', 'eth', 'wyn', 'ock', 'a', 'is', 'en', 'da', 'ford', 'mund', 'la', 'ara', 'in', 'ette', 'o', 'us']],
  durn: [['Bru', 'Dag', 'Gro', 'Hul', 'Kaz', 'Mog', 'Orm', 'Skar', 'Tor', 'Und', 'Vig', 'Bol', 'Hild', 'Rag'], ['dak', 'na', 'rik', 'mund', 'a', 'gar', 'dis', 'bur', 'ek', 'olt', 'var', 'hild']],
  sylfen: [['Ae', 'Ili', 'Lua', 'Nyr', 'Oro', 'Syl', 'Tha', 'Vae', 'Yse', 'Ela', 'Fae', 'Mir'], ['riel', 'wen', 'nor', 'las', 'thir', 'dra', 'mere', 'viel', 'sha', 'ros', 'lin']],
  gorrak: [['Gra', 'Kho', 'Mur', 'Oru', 'Rha', 'Tro', 'Urg', 'Zha', 'Bhur', 'Dro'], ['kh', 'ma', 'gul', 'rak', 'sha', 'dun', 'vok', 'nar', 'tha', 'zu']],
  ashen: [['Cin', 'Em', 'Ash', 'Sol', 'Ver', 'Pyr', 'Kael', 'Sere', 'Ign'], ['der', 'ra', 'ith', 'an', 'ius', 'ael', 'ora', 'eth']],
  fenling: [['Bib', 'Nix', 'Pog', 'Quil', 'Tik', 'Wub', 'Mip', 'Zil', 'Fliss', 'Dob'], ['ble', 'a', 'wick', 'it', 'ko', 'nit', 'lo', 'sy', 'er']],
};
/** family names, by people. Hand-written families in the towns share some of these on purpose. */
export const HOUSES: Record<string, string[]> = {
  human: ['Oakwright', 'Marsh', 'Copperlane', 'Thorne', 'Vane', 'Harrow', 'Pell', 'Crane', 'Embery', 'Holloway', 'Rook', 'Tarn', 'Wick', 'Barrow', 'Sedge', 'Quill', 'Fallow', 'Saltborn', 'Tallow', 'Reeve', 'Applebeck', 'Sallow', 'Crowther', 'Ashgrove', 'Kettleby', 'Umberly', 'Dray', 'Lantern', 'Millrace', 'Orchard', 'Penny', 'Stoat', 'Winterbourne', 'Hask', 'Bellamy', 'Cobb'],
  durn: ['Stonesong', 'Coalbraid', 'Brasswhistle', 'Deepwell', 'Ironkettle', 'Twoloaves', 'Coalhand', 'Gravelmouth', 'Underhill', 'Slagfoot', 'Vhalgrim', 'Hollin', 'Lampblack', 'Granitejaw'],
  sylfen: ['Thistlewake', 'Dewmantle', 'Hollowcup', 'Quietanvil', 'Farleaf', 'Slowwater', 'Vaunmere', 'Vell', 'Mothlight', 'Longafternoon', 'Birchwhisper'],
  gorrak: ['Sunback', 'Threehorn', 'Ninefights', 'Longstride', 'Reddrum', 'Dustmother', 'Longload', 'Bonewhistle', 'Stormhide', 'Walkfar'],
  ashen: ['Cinderhand', 'Emberlain', 'Greywake', 'Lastlight', 'Sootling', 'Calcine', 'Ash', 'Warmstone'],
  fenling: ['Reedwhistle', 'Sallowmoss', 'Ninetoes', 'Mudlark', 'Puddlewick', 'Eelfriend', 'Croak', 'Damp', 'Lilypad', 'Stiltwalker'],
};
const MULTI_RANKS = ['Queen of Leaves', 'Wheel walker', 'Wager man', 'Gate Captain', 'Peg Harbour', 'Two Lamps', 'Tide Mother', 'Scar backed'];
const RANKS = new Set([
  'Regent', 'Syndic', 'Thane', 'Sar', 'Foreman', 'Captain', 'Reeve', 'Keeper', 'Archivist', 'Gardener',
  'Hierarch', 'Assessor', 'Acolyte', 'Lady', 'Lector', 'Loremaster', 'Magister', 'Overseer', 'Pilgrim',
  'Sergeant', 'Sexton', 'Factor', 'Gilder', 'Gleaner', 'Crier', 'Diver', 'Doctor', 'Dice', 'Chisel',
  'Warden', 'Wheelwarden', 'Harbourmaster', 'Doubting', 'Silk', 'Caged', 'Gate', 'Beggar', 'Merchant',
  'Crow', 'King', 'Queen', 'Elder', 'Lord',
]);
const KEPT = new Set(['Old', 'Dry', 'Little', 'Brother', 'Sister', 'Mother', 'Father', 'Widow', 'Auntie', 'Grandmother', 'The']);
/** what you would shout across a square: no rank, but nobody drops the Mother from Mother Hulda */
export const shortName = (n: string) => {
  let s = n.replace(/,.*/, '').trim();
  for (const r of MULTI_RANKS) if (s.startsWith(r + ' ')) { s = s.slice(r.length + 1); break; }
  const w = s.split(' ');
  while (w.length > 1 && RANKS.has(w[0])) w.shift();
  return KEPT.has(w[0]) && w[1] ? `${w[0]} ${w[1]}` : w[0];
};
export const firstName = (r: Rng, race: string) => { const [a, b] = SYL[race] ?? SYL.human; return `${r.pick(a)}${r.pick(b)}`; };
export const houseName = (r: Rng, race: string) => r.pick(HOUSES[race] ?? HOUSES.human);
export const makeName = (r: Rng, race: string) => `${firstName(r, race)} ${houseName(r, race)}`;
/** a world is a word or two; anything typed will do */
const SEED_A = ['Amber', 'Bitter', 'Copper', 'Drowned', 'Early', 'Feral', 'Gentle', 'Hollow', 'Idle', 'Jealous', 'Kindled', 'Late', 'Molten', 'Nameless', 'Open', 'Patient', 'Quiet', 'Red', 'Salted', 'Tired', 'Unpaid', 'Velvet', 'Weeping', 'Yellow'], SEED_B = ['Anvil', 'Bell', 'Crow', 'Door', 'Ember', 'Feast', 'Gale', 'Harvest', 'Island', 'Jackdaw', 'King', 'Lantern', 'Mirror', 'Needle', 'Orchard', 'Promise', 'River', 'Spire', 'Thistle', 'Umbrella', 'Violet', 'Widow', 'Winter'];
export const seedName = () => `${SEED_A[Math.floor(Math.random() * SEED_A.length)]} ${SEED_B[Math.floor(Math.random() * SEED_B.length)]} ${Math.floor(Math.random() * 900 + 100)}`;
export const TOWN_A = ['New ', 'Little ', 'High ', 'Far ', 'Last ', 'Good ', '']; export const TOWN_B = ['Haven', 'Harrow', 'Amber', 'Thistle', 'Copper', 'Lark', 'Ember', 'Willow', 'Stone', 'Fox', 'Barley', 'Raven']; export const TOWN_C = ['field', 'stead', 'reach', 'well', 'hollow', 'bridge', 'watch', 'garden', 'rest', 'croft'];

// ------------------------------------------------------------------ creatures
export interface Species { body: string; name: string; hp: number; dmg: number; speed: number; reach: number; size: number; radius: number; height: number; scale: number; skin: number; cloth?: number; cloth2?: number; weapon?: WeaponKind; glow?: number; faction: string; xp: number; aggro: number; flee?: boolean; poise: number; wind: number; cool: number; swing?: number[]; loot: [string, number][]; robe?: boolean; hood?: boolean; ranged?: string; fire?: boolean; smash?: number; human?: boolean }
const sp = (s: Partial<Species> & Pick<Species, 'body' | 'name' | 'hp' | 'dmg' | 'speed' | 'xp'>): Species => ({ reach: 1.5, size: 1, radius: 0.45, height: 1.2, scale: 1, skin: 0x5c4a3a, faction: 'beast', aggro: 15, poise: 12, wind: 0.42, cool: 1.5, loot: [], ...s });
export const SPECIES: Record<string, Species> = {
  wolf: sp({ body: 'wolf', name: 'Greyback', hp: 42, dmg: 9, speed: 7.4, xp: 14, skin: 0x6a6660, loot: [['hide', 0.7], ['meat', 0.8]] }),
  boar: sp({ body: 'boar', name: 'Thorn Boar', hp: 70, dmg: 13, speed: 6.2, xp: 16, skin: 0x5a4232, poise: 26, aggro: 8, loot: [['hide', 0.6], ['meat', 1]] }),
  deer: sp({ body: 'deer', name: 'Roe', hp: 28, dmg: 2, speed: 8.4, xp: 5, skin: 0x8a6440, flee: true, aggro: 16, height: 1.6, loot: [['meat', 1], ['hide', 0.8]] }),
  horse: sp({ body: 'horse', name: 'Wild Horse', hp: 95, dmg: 11, speed: 10.6, xp: 6, skin: 0x6a4a32, flee: true, aggro: 20, height: 1.9, radius: 0.55, poise: 30, loot: [['meat', 1], ['hide', 1]] }),
  elk: sp({ body: 'deer', name: 'Great Elk', hp: 120, dmg: 16, speed: 9.8, xp: 12, skin: 0x7a5a3c, flee: true, aggro: 17, height: 2.3, scale: 1.55, radius: 0.6, poise: 34, loot: [['meat', 1], ['hide', 1]] }),
  direwolf: sp({ body: 'wolf', name: 'Dire Wolf', hp: 150, dmg: 19, speed: 8.6, xp: 42, skin: 0x4a4a52, scale: 1.62, height: 1.7, radius: 0.6, poise: 44, reach: 2.1, loot: [['hide', 1], ['meat', 1]] }),
  ox: sp({ body: 'ox', name: 'Hauler', hp: 160, dmg: 14, speed: 3.4, xp: 5, skin: 0x5a4636, aggro: 0, height: 1.7, radius: 0.8, loot: [['meat', 1], ['hide', 1]] }),
  rat: sp({ body: 'rat', name: 'Cellar Rat', hp: 16, dmg: 5, speed: 5.5, xp: 5, skin: 0x4a4440, scale: 0.95, height: 0.5, poise: 4, loot: [['meat', 0.2]] }),
  spider: sp({ body: 'spider', name: 'Weaver', hp: 48, dmg: 11, speed: 5.6, xp: 18, skin: 0x3a3238, poise: 14, loot: [['silk', 0.7], ['venom', 0.4]] }),
  scorpion: sp({ body: 'scorpion', name: 'Sandtail', hp: 74, dmg: 16, speed: 4.6, xp: 22, skin: 0x8a5a34, poise: 24, reach: 2.1, scale: 1.15, loot: [['venom', 0.6], ['chitin', 0.7]] }),
  crab: sp({ body: 'crab', name: 'Tidecrawler', hp: 85, dmg: 13, speed: 3.6, xp: 16, skin: 0xa85a40, poise: 40, aggro: 9, loot: [['meat', 1], ['chitin', 0.6]] }),
  bat: sp({ body: 'bat', name: 'Duskwing', hp: 18, dmg: 6, speed: 6.6, xp: 7, skin: 0x3a3036, poise: 3, height: 2, loot: [['hide', 0.2]] }),
  wisp: sp({ body: 'wisp', name: 'Marsh Light', hp: 26, dmg: 10, speed: 4.6, xp: 16, skin: 0x7af0c0, glow: 0x7af0c0, faction: 'undead', poise: 3, height: 2, reach: 9, ranged: 'wisp', cool: 2.4, loot: [['ember', 0.5]] }),
  drake: sp({ body: 'drake', name: 'Ash Drake', hp: 190, dmg: 24, speed: 6.0, xp: 60, skin: 0x5a3a34, glow: 0xff7a2a, poise: 60, scale: 1.35, radius: 0.8, height: 1.8, reach: 2.6, ranged: 'fire', cool: 2.0, fire: true, smash: 25, loot: [['scale', 1], ['ember', 0.8], ['meat', 1]] }),
  skeleton: sp({ body: 'skeleton', name: 'Restless', hp: 46, dmg: 12, speed: 3.8, xp: 18, skin: 0xcfc4a8, cloth: 0x4a4236, cloth2: 0x3a342c, weapon: 'sword', glow: 0x7ad0e0, faction: 'undead', poise: 10, reach: 1.9, swing: [0, 1, 2], loot: [['bone', 0.8], ['coin', 0.5]] }),
  wraith: sp({ body: 'wraith', name: 'Hollow', hp: 80, dmg: 19, speed: 4.4, xp: 38, skin: 0x2a3038, cloth: 0x262c36, cloth2: 0x1c222c, weapon: 'greatsword', glow: 0x9ae0ff, faction: 'undead', poise: 30, reach: 2.4, robe: true, hood: true, swing: [0, 3], scale: 1.18, loot: [['ember', 0.9], ['coin', 0.6]] }),
  golem: sp({ body: 'golem', name: 'Stone Warden', hp: 420, dmg: 38, speed: 2.7, xp: 110, skin: 0x6a6c72, cloth: 0x5a5c62, cloth2: 0x4c4e55, weapon: 'none', glow: 0xffa030, poise: 160, scale: 1.75, radius: 1.0, height: 3.2, reach: 3.2, wind: 0.75, cool: 2.4, swing: [2, 0], smash: 90, loot: [['ore', 1], ['gem', 0.6], ['ember', 1]] }),
  ogre: sp({ body: 'ogre', name: 'Mire Ogre', hp: 340, dmg: 34, speed: 3.6, xp: 90, skin: 0x6a7450, cloth: 0x4a3a28, cloth2: 0x3a2e20, weapon: 'hammer', poise: 110, scale: 1.6, radius: 0.95, height: 3, reach: 3.3, wind: 0.65, cool: 2.1, swing: [2, 0, 3], smash: 70, loot: [['meat', 1], ['coin', 1], ['gem', 0.3]] }),
  troll: sp({ body: 'troll', name: 'Frost Troll', hp: 390, dmg: 36, speed: 4.4, xp: 105, skin: 0x8a9aa8, cloth: 0x6a7884, cloth2: 0x5a6672, weapon: 'none', glow: 0x9ad8ff, poise: 90, scale: 1.7, radius: 0.95, height: 3.1, reach: 2.9, wind: 0.5, cool: 1.7, swing: [0, 1, 2], smash: 60, loot: [['hide', 1], ['gem', 0.5]] }),
  wyrm: sp({ body: 'wyrm', name: 'Wyrm', hp: 1700, dmg: 60, speed: 6.4, xp: 900, skin: 0x5a2c24, glow: 0xff5a1a, poise: 400, scale: 2.2, radius: 1.8, height: 4, reach: 6.5, wind: 0.8, cool: 2.2, ranged: 'fire', fire: true, smash: 160, aggro: 40, loot: [['scale', 1], ['gem', 1], ['ember', 1]] }),
  titan: sp({ body: 'titan', name: 'The Walking Hill', hp: 6000, dmg: 90, speed: 1.9, xp: 2500, skin: 0x55544e, glow: 0x7ae0b0, faction: 'titan', poise: 2000, scale: 1.25, radius: 5, height: 12, reach: 9, wind: 1.3, cool: 4.5, smash: 500, aggro: 0, loot: [['gem', 1], ['ember', 1], ['ore', 1]] }),
  bandit: sp({ body: 'human', name: 'Bandit', human: true, hp: 60, dmg: 11, speed: 4.6, xp: 20, faction: 'crows', reach: 1.9, swing: [0, 1, 2], loot: [['coin', 1], ['bread', 0.5]] }),
  slaver: sp({ body: 'human', name: 'Chain Hand', human: true, hp: 75, dmg: 13, speed: 4.5, xp: 26, faction: 'chain', reach: 1.9, swing: [0, 1, 4], loot: [['coin', 1], ['shackle', 0.5]] }),
  cultist: sp({ body: 'human', name: 'Cinder Zealot', human: true, hp: 58, dmg: 13, speed: 4.4, xp: 24, faction: 'undead', reach: 1.9, swing: [0, 4], loot: [['ember', 0.7], ['coin', 0.6]] }),
};

// ------------------------------------------------------------------ weapons & goods
export interface WeaponDef { kind: WeaponKind; name: string; dmg: number; speed: number; reach: number; arc: number; poise: number; stam: number; swings: number[]; heavy: number; struct: number }
export const WEAPONS: Record<string, WeaponDef> = {
  none: { kind: 'none', name: 'Fists', dmg: 6, speed: 1.35, reach: 1.4, arc: 1.2, poise: 6, stam: 6, swings: [4, 4, 1], heavy: 2, struct: 0.3 },
  dagger: { kind: 'dagger', name: 'Dagger', dmg: 11, speed: 1.55, reach: 1.5, arc: 1.5, poise: 7, stam: 7, swings: [0, 1, 4, 4], heavy: 4, struct: 0.2 },
  sword: { kind: 'sword', name: 'Sword', dmg: 17, speed: 1.1, reach: 2.1, arc: 2.0, poise: 14, stam: 11, swings: [0, 1, 2], heavy: 3, struct: 0.5 },
  axe: { kind: 'axe', name: 'Axe', dmg: 21, speed: 0.95, reach: 2.0, arc: 1.7, poise: 20, stam: 13, swings: [0, 2, 1], heavy: 2, struct: 1.6 },
  spear: { kind: 'spear', name: 'Spear', dmg: 16, speed: 1.12, reach: 3.0, arc: 0.7, poise: 12, stam: 10, swings: [4, 4, 0], heavy: 3, struct: 0.4 },
  hammer: { kind: 'hammer', name: 'Hammer', dmg: 27, speed: 0.76, reach: 2.2, arc: 1.7, poise: 42, stam: 17, swings: [0, 2], heavy: 2, struct: 4 },
  greatsword: { kind: 'greatsword', name: 'Greatsword', dmg: 29, speed: 0.78, reach: 2.8, arc: 2.3, poise: 32, stam: 16, swings: [0, 1, 2], heavy: 3, struct: 1.6 },
  staff: { kind: 'staff', name: 'Staff', dmg: 12, speed: 1.05, reach: 2.4, arc: 1.7, poise: 11, stam: 9, swings: [0, 1, 4], heavy: 3, struct: 0.4 },
};
export interface Item { id: string; name: string; kind: 'weapon' | 'armor' | 'charm' | 'use' | 'good' | 'key'; weapon?: string; tier: number; power?: number; value: number; desc: string; color?: number; fx?: Partial<Stats>; heal?: number; mana?: number; n?: number; burn?: number }
export interface Stats { hp: number; stam: number; mana: number; dmg: number; magic: number; armor: number; crit: number; speed: number; leech: number; fire: number; storm: number; stone: number; regen: number; luck: number }
export const GOODS: Record<string, Omit<Item, 'id' | 'tier'>> = {
  bread: { name: 'Traveller’s Bread', kind: 'use', value: 4, heal: 25, desc: 'Hard baked journey loaf that keeps for weeks in a pack.' },
  meat: { name: 'Raw Meat', kind: 'use', value: 5, heal: 14, desc: 'Fresh cut from the hunt. Best cooked over coals.' },
  salve: { name: 'Red Salve', kind: 'use', value: 24, heal: 70, desc: 'Spiced salve of tallow and paprika that closes wounds fast.' },
  draught: { name: 'Ember Draught', kind: 'use', value: 28, mana: 60, desc: 'Bitter alchemical tonic that restores focus.' },
  hide: { name: 'Hide', kind: 'good', value: 7, desc: 'Thick cured pelt, always wanted along northern roads.' }, silk: { name: 'Weaver Silk', kind: 'good', value: 16, desc: 'Strong pale thread spun by cavern weavers.' }, venom: { name: 'Venom Sac', kind: 'good', value: 18, desc: 'Sealed gland of sharp poison.' }, chitin: { name: 'Chitin', kind: 'good', value: 11, desc: 'Light, rigid shell prized by desert armourers.' }, bone: { name: 'Old Bone', kind: 'good', value: 3, desc: 'Dry, pitted bone from an old barrow.' }, scale: { name: 'Drake Scale', kind: 'good', value: 60, desc: 'Heavy, fireproof plate shed by a drake.' }, ore: { name: 'Ore', kind: 'good', value: 12, desc: 'Unrefined iron ore dug from deep seams.' }, gem: { name: 'Uncut Gem', kind: 'good', value: 85, desc: 'Rough stone with a clear heart, ready for the cutter.' }, ember: { name: 'Ember Shard', kind: 'good', value: 30, desc: 'A warm shard chipped from shrine stone.' }, shackle: { name: 'Broken Shackle', kind: 'good', value: 9, desc: 'Iron wrist cuff broken from a chain gang.' }, cloth: { name: 'Bolt of Cloth', kind: 'good', value: 14, desc: 'Woven Saltmere wool dyed deep blue.' }, herb: { name: 'Bitterleaf', kind: 'good', value: 6, desc: 'Sharp smelling marsh herb used in fever broths.' },
};
const PRE: [string, Partial<Stats>, number][] = [['Kind', { regen: 1.2 }, 0x8ac088], ['Cinder', { fire: 0.2 }, 0xff7a3a], ['Weeping', { leech: 0.05 }, 0x9a4a5a], ['Stormforged', { storm: 0.2 }, 0x9ac8ff], ['Patient', { crit: 0.1 }, 0xc8c8d8], ['Mountain', { stone: 0.2, armor: 4 }, 0x9a9488], ['Hungry', { dmg: 0.12 }, 0xc85a4a], ['Seaworn', { luck: 0.15 }, 0x7ab0b8], ['Moonlit', { magic: 0.15 }, 0xb8c8f0], ['Fleet', { speed: 0.06 }, 0xd8d080]];
const NOUN: Record<string, string[]> = { sword: ['Longtooth', 'Oathblade', 'Sabre', 'Sword'], greatsword: ['Greatsword', 'Kingcutter', 'Slab'], axe: ['Hatchet', 'Bearded Axe', 'Woodsorrow'], hammer: ['Maul', 'Bellhammer', 'Mason Maul'], spear: ['Spear', 'Boarpike', 'War Pike'], dagger: ['Knife', 'Stiletto', 'Whisper'], staff: ['Staff', 'Crook', 'Lantern Rod'] };
const ARM = ['Patched Coat', 'Boiled Leathers', 'Ringmail', 'Warden Plate', 'Relic Plate'], CHM = ['Copper Ring', 'Bone Charm', 'Glass Eye', 'Reliquary', 'Star Iron Seal'];
export function rollItem(r: Rng, tier: number, kind?: 'weapon' | 'armor' | 'charm'): Item {
  tier = Math.max(1, Math.min(5, Math.round(tier + r.range(-0.6, 0.6)))); const k = kind ?? r.weighted([['weapon', 5], ['armor', 3], ['charm', 2]] as const); const n = tier >= 4 ? 2 : r.chance(0.25 + tier * 0.18) ? 1 : 0; const px = r.shuffle([...PRE]).slice(0, n); const fx: Partial<Stats> = {}; for (const p of px) for (const [a, v] of Object.entries(p[1])) (fx as any)[a] = ((fx as any)[a] ?? 0) + (v as number) * (0.7 + tier * 0.2);
  const pre = px.map((p) => p[0]).join(' '), id = 'i' + Math.floor(r.next() * 1e9).toString(36), color = px[0]?.[2] ?? [0xa7adb8, 0xb0b6c0, 0xc0b8a0, 0xd8b868, 0xff9a5a][tier - 1];
  if (k === 'weapon') { const w = r.pick(Object.keys(NOUN)); return { id, kind: 'weapon', weapon: w, tier, power: +(1 + (tier - 1) * 0.42 + r.range(0, 0.15)).toFixed(2), name: `${pre} ${r.pick(NOUN[w])}`.trim(), value: Math.round(22 * tier ** 1.9 * (1 + n * 0.5)), desc: '', color, fx }; }
  if (k === 'armor') { fx.armor = (fx.armor ?? 0) + Math.round(5 + tier * 6 + r.range(0, 4)); if (tier > 2) fx.hp = 10 * tier; return { id, kind: 'armor', tier, name: `${pre} ${ARM[tier - 1]}`.trim(), value: Math.round(20 * tier ** 1.9 * (1 + n * 0.5)), desc: '', color: [0x6a4a34, 0x5a4a3a, 0x7a7e88, 0x9a9ea8, 0xd8b868][tier - 1], fx }; }
  if (!Object.keys(fx).length) { const p = r.pick(PRE); Object.assign(fx, p[1]); } return { id, kind: 'charm', tier, name: `${pre} ${CHM[tier - 1]}`.trim(), value: Math.round(26 * tier ** 1.8 * (1 + n * 0.4)), desc: '', color, fx };
}
export const good = (id: string, n = 1): Item => ({ id, tier: 1, n, ...GOODS[id] });

// ------------------------------------------------------------------ skills
export type Branch = 'blade' | 'ember' | 'stone' | 'storm' | 'veil' | 'bond';
export const BRANCH: Record<Branch, { name: string; color: number; motto: string }> = {
  blade: { name: 'Blade', color: 0xd8d0c0, motto: 'Steel kept true to the hand.' }, ember: { name: 'Ember', color: 0xff6a2a, motto: 'Ash remembers the fire that made it.' }, stone: { name: 'Stone', color: 0xc0a070, motto: 'Stand like bedrock and break what strikes you.' },
  storm: { name: 'Storm', color: 0x7ab8ff, motto: 'Wind and lightning answer a steady breath.' }, veil: { name: 'Veil', color: 0xb88af0, motto: 'Walk where no eye follows.' }, bond: { name: 'Bond', color: 0x8ad07a, motto: 'Vows kept in blood and shared bread.' },
};
export interface Skill { id: string; branch: Branch; name: string; desc: string; tier: number; x: number; req: string[]; active?: boolean; cd?: number; cost?: number; glyph: string; max: number; fx?: Partial<Stats>; /** an art: the first rank cannot be bought, only taught. The name of whoever teaches it */ taught?: string }
const S = (id: string, branch: Branch, tier: number, x: number, glyph: string, name: string, desc: string, req: string[] = [], o: Partial<Skill> = {}): Skill => ({ id, branch, tier, x, glyph, name, desc, req, max: o.active ? 3 : 3, ...o });
export const SKILLS: Skill[] = [
  // blade
  S('edge', 'blade', 0, 0, '/', 'Whetted Edge', '+7% weapon damage per rank.', [], { fx: { dmg: 0.07 } }),
  S('lunge', 'blade', 1, -1, '>', 'Lunge', 'Burst forward through every foe in your path.', ['edge'], { active: true, cd: 5, cost: 14 }),
  S('whirl', 'blade', 1, 1, '@', 'Whirl', 'Spin through all foes around you and smash light cover.', ['edge'], { active: true, cd: 7, cost: 18 }),
  S('wind', 'blade', 2, 0, '~', 'Second Wind', '+12 stamina and faster recovery per rank.', ['edge'], { fx: { stam: 12 } }),
  S('riposte', 'blade', 2, -1, '\\', 'Riposte', 'After a timed dodge, your next blow deals +60% damage per rank.', ['lunge']),
  S('reaper', 'blade', 3, 1, '%', 'Red Harvest', 'Kills restore 5 health per rank.', ['whirl']),
  S('sky', 'blade', 4, 0, 'X', 'Skysplitter', 'Cast a wide crescent that carves through foes, trees, and walls.', ['wind', 'riposte'], { active: true, cd: 14, cost: 34 }),
  // ember
  S('kindle', 'ember', 0, 0, '*', 'Kindle', 'Hurl a fireball that ignites grass, timber, and thatch.', [], { active: true, cd: 2.2, cost: 12 }),
  S('heat', 'ember', 1, -1, ':', 'Inner Heat', '+10% fire damage per rank; you take less burn damage.', ['kindle'], { fx: { fire: 0.1 } }),
  S('wave', 'ember', 1, 1, '^', 'Flame Wave', 'Sweep a rolling fan of fire forward.', ['kindle'], { active: true, cd: 9, cost: 26 }),
  S('brand', 'ember', 2, -1, '+', 'Emberbrand', 'Weapon hits have an 18% chance per rank to ignite foes.', ['heat']),
  S('phoenix', 'ember', 3, -1, 'Y', 'Ashes, Again', 'Once per rest, rise from a fatal blow in a burst of flame.', ['brand'], { max: 1 }),
  S('mana', 'ember', 2, 1, 'o', 'Banked Coals', '+14 focus per rank.', ['wave'], { fx: { mana: 14 } }),
  S('meteor', 'ember', 4, 0, '#', 'Meteor', 'Call down a burning stone that shatters earth and masonry.', ['mana', 'heat'], { active: true, cd: 26, cost: 55 }),
  // stone
  S('hide', 'stone', 0, 0, '0', 'Stoneskin', '+5 armour and +10 health per rank.', [], { fx: { armor: 5, hp: 10 } }),
  S('quake', 'stone', 1, -1, '=', 'Quake', 'Slam the earth to stagger nearby foes and crack walls.', ['hide'], { active: true, cd: 9, cost: 24 }),
  S('wall', 'stone', 1, 1, 'H', 'Raise Earth', 'Raise a stone rampart from the ground to block foes and fire.', ['hide'], { active: true, cd: 12, cost: 22 }),
  S('heft', 'stone', 2, -1, 'M', 'Heft', '+10% stone damage per rank; blows stagger harder and break structures faster.', ['quake'], { fx: { stone: 0.1 } }),
  S('boulder', 'stone', 3, 1, 'O', 'Boulder', 'Tear a boulder from the earth and hurl it through foes and walls.', ['wall'], { active: true, cd: 8, cost: 26 }),
  S('root', 'stone', 2, 1, 'T', 'Rooted', 'While standing still, take 8% less damage per rank.', ['wall']),
  S('ruin', 'stone', 4, 0, 'V', 'Undermine', 'Split the earth in a long line, dropping everything in its path.', ['heft', 'boulder'], { active: true, cd: 28, cost: 55 }),
  // storm
  S('spark', 'storm', 0, 0, 'z', 'Spark', 'Cast lightning that jumps between foes, stronger on wet ground.', [], { active: true, cd: 3, cost: 13 }),
  S('gale', 'storm', 1, -1, '"', 'Gale', 'Send a blast of wind that hurls foes, turns arrows, and drives fire.', ['spark'], { active: true, cd: 8, cost: 18 }),
  S('static', 'storm', 1, 1, ';', 'Static', '+10% storm damage per rank.', ['spark'], { fx: { storm: 0.1 } }),
  S('rain', 'storm', 2, 0, "'", 'Call Rain', 'Call a heavy storm that douses fire and empowers lightning.', ['gale', 'static'], { active: true, cd: 60, cost: 30 }),
  S('quick', 'storm', 3, -1, 'i', 'Quickened', '+4% movement speed per rank.', ['gale'], { fx: { speed: 0.04 } }),
  S('conduct', 'storm', 3, 1, 'w', 'Conductor', 'Lightning jumps to 2 more targets per rank.', ['static']),
  S('thunder', 'storm', 4, 0, 'W', 'Thunderfall', 'Call nine lightning strikes down around you.', ['rain'], { active: true, cd: 24, cost: 50 }),
  // veil
  S('blink', 'veil', 0, 0, '.', 'Blink', 'Step across short ground in an instant, leaving faint afterimages.', [], { active: true, cd: 3.2, cost: 10 }),
  S('soft', 'veil', 1, -1, ',', 'Soft Steps', 'Enemies notice you 15% later per rank.', ['blink']),
  S('double', 'veil', 1, 1, '&', 'Shade', 'Leave a phantom decoy behind while you slip away.', ['blink'], { active: true, cd: 14, cost: 22 }),
  S('eye', 'veil', 2, -1, 'e', 'Keen Eye', '+5% critical chance per rank.', ['soft'], { fx: { crit: 0.05 } }),
  S('echo', 'veil', 2, 1, '(', 'Echoes', 'Your afterimages strike when you do.', ['double']),
  S('hush', 'veil', 3, 0, '_', 'Hush', 'Vanish for a few breaths; your next strike is a guaranteed critical hit.', ['eye'], { active: true, cd: 20, cost: 24 }),
  S('thousand', 'veil', 4, 0, 'N', 'Nowhere, Everywhere', 'Flash from foe to foe in sight, striking each once.', ['hush', 'echo'], { active: true, cd: 30, cost: 50 }),
  // bond
  S('voice', 'bond', 0, 0, 'v', 'Steady Voice', 'Improve standing with townsfolk for better prices and easier recruits.', []),
  S('company', 'bond', 1, -1, 'c', 'Company', '+1 companion slot per rank.', ['voice']),
  S('mend', 'bond', 1, 1, 'u', 'Mend', 'Heal yourself and all nearby allies.', ['voice'], { active: true, cd: 16, cost: 28 }),
  S('rally', 'bond', 2, -1, 'P', 'Rally', 'Sound a war cry that strengthens allies and steadies their nerve.', ['company'], { active: true, cd: 22, cost: 22 }),
  S('breaker', 'bond', 2, 1, '8', 'Chainbreaker', 'Freed captives join you in battle. +12% damage against slavers per rank.', ['mend']),
  S('blood', 'bond', 3, 0, 'd', 'Shared Blood', 'Companions gain +15% health and damage per rank.', ['rally', 'breaker']),
  S('call', 'bond', 4, 0, 'A', 'The Long Call', 'Sound the ancient horn to summon the Walking Hill to your side.', ['blood'], { active: true, cd: 120, cost: 60 }),
];
export const SKILL: Record<string, Skill> = Object.fromEntries(SKILLS.map((s) => [s.id, s]));
/** the arts, added by the schools: they are not on the wheel until somebody has taught you one */
export const ARTS: Skill[] = [];
export function addArts(l: Skill[]) { for (const s of l) if (!SKILL[s.id]) { SKILL[s.id] = s; ARTS.push(s); } }
export const xpFor = (lv: number) => Math.round(60 * Math.pow(lv, 1.55));
