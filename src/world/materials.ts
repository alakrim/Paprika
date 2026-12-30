// Every surface has a material. The material picks which *glyph ramp* the ASCII
// pass uses, so stone literally reads as "8#$a0" and a cobbled road as "<>=~".
// Ramps are authored dark -> bright, exactly 12 glyphs each.

export interface MatDef {
  id: number;
  ramp: string;
  color: number;
  /** 0..1 how flammable; also fuel */
  burn: number;
  /** hit points per cubic-ish metre when used on a destructible part */
  hp: number;
  fine?: boolean; // rendered with half-size glyphs (characters, small detail)
}

const defs = {
  //            ramp (12)         colour    burn hp
  void:       ['            ', 0x000000, 0, 999],
  stone:      [".:;coa08#$8@", 0x77787c, 0, 60],
  darkstone:  [".,:;=+o08#%@", 0x44464e, 0, 70],
  whitestone: [".:;ct0a8&$#@", 0xb9b4a6, 0, 60],
  sandstone:  [".,:;+csaeo8#", 0xb08a55, 0, 45],
  marble:     [".`:-=~tIH8#@", 0xd2d0cb, 0, 60],
  brick:      ["..--==TTHHEE", 0x7d4a3a, 0, 50],
  plaster:    [".`,:;iltcxkM", 0xb8a888, 0.15, 25],
  cobble:     [".-;:~<=>+<>=", 0x6c6a72, 0, 60],
  wood:       [".:!i|l|I|H||", 0x6a472c, 0.8, 22],
  darkwood:   [".:!;|I|H||HN", 0x3e2a1f, 0.8, 24],
  plank:      [".-_=-=_==E=#", 0x7d5a38, 0.85, 18],
  thatch:     [".,'\"/\\/\\vVwW", 0x9a7a3c, 1.0, 8],
  tile:       [".,-~^n^nmMmM", 0x8c3a28, 0.25, 20],
  slate:      [".,-~^nvumMwW", 0x46505e, 0.05, 28],
  cloth:      [".,:;swxmwW%M", 0x8a2f2a, 0.95, 5],
  leather:    [".,:;ceozs&B8", 0x6b4a30, 0.6, 9],
  metal:      [".:-=+*iIX#%@", 0x8b9099, 0, 120],
  rust:       [".:-=+*csx%#8", 0x7c4a2c, 0, 80],
  gold:       [".:;+*csS$8&@", 0xe0b23c, 0, 80],
  bone:       [".:;ctjJCUO0Q", 0xcfc4a8, 0, 30],
  flesh:      [".:;coaeqdgB@", 0xb98a6a, 0.3, 12],
  fur:        [".,'\"\\/|yYvWM", 0x5c4a3a, 0.7, 10],
  scale:      [".:;c<(({{&%@", 0x50603c, 0.05, 60],
  leaf:       [".,'`:;*%&#%&", 0x3c5a2c, 0.8, 6],
  needle:     [".'`,/\\|/\\Y*#", 0x2f4a38, 0.9, 6],
  bark:       [".:;!|)(|}{H#", 0x5a3d28, 0.6, 40],
  moss:       [".,:;\"~nmumw%", 0x4a5c2c, 0.3, 12],
  mushroom:   [".:;oOo0cOQ0@", 0xa0483c, 0.3, 8],
  coral:      [".:;yYxXkK%&#", 0xb85a5a, 0, 15],
  crystal:    [".`'/\\<>^VAWM", 0x66b8d8, 0, 25],
  glass:      [".`'-/|/=+xX#", 0x8fb8c0, 0, 3],
  ice:        [".`'-/\\_=^A#@", 0xa8c8dc, 0, 25],
  snow:       [" ..`.'.*.**#", 0xc8d2dc, 0, 5],
  water:      [" .  -.~-~=~~", 0x101c26, 0, 1],
  lava:       ["~~=%&#&%#@&@", 0xff5a14, 0, 1],
  glow:       ["+*+x*X*%#&#@", 0xffb050, 0, 5],
  rune:       [".:<>/\\ITYVXZ", 0x58c8b0, 0, 60],
  ember:      [".,:;*%x&%#@@", 0x9a3018, 0.4, 5],
  char:       [".,.:;,:;x%#&", 0x1c1a19, 0, 6],
  earth:      [" .,.:,;.:;co", 0x4e3c2b, 0, 20],
  sand:       [" ..,.:.,:;:~", 0xa88a58, 0, 12],
  rope:       [".:;~sSzZ&%8#", 0x8a7450, 0.9, 4],
  paper:      [".:-=eoaEBWM#", 0xc4b48c, 1, 2],
  skin:       [".:;coaeqdgB@", 0xb98a6a, 0.3, 12],
  robe:       [".,:;ixkwmWM#", 0x7a2a22, 0.8, 5],
  steel:      [".:-=+iIH#X%@", 0xa7adb8, 0, 120],
  hair:       [".,'\"\\/|)(YW#", 0x3a2a20, 0.7, 3],
  grass:      [" .,`',\".,'\";", 0x2c3a26, 0.7, 1],
} as const;

export type MatName = keyof typeof defs;
export const MAT_NAMES = Object.keys(defs) as MatName[];
const FINE = new Set<MatName>(['skin', 'robe', 'steel', 'hair', 'fur', 'flesh', 'scale', 'leather', 'bone', 'gold']);
export const MATS = {} as Record<MatName, MatDef>;
MAT_NAMES.forEach((n, id) => {
  const d = defs[n];
  MATS[n] = { id, ramp: (d[0] + '@@@@@@@@@@@@').slice(0, 12), color: d[1], burn: d[2], hp: d[3], fine: FINE.has(n) };
});
export const MAT_BY_ID: MatDef[] = MAT_NAMES.map((n) => MATS[n]);
export const RAMP = 12;

// ---------------------------------------------------------------- ground kinds

export interface GroundDef {
  id: number;
  mat: MatName; // glyph ramp used
  color: number;
  color2: number;
  /** grass blade density 0..1 and height in metres, blade colours */
  blades: number;
  bladeH: number;
  blade: number;
  blade2: number;
  burn: number;
  /** movement speed multiplier */
  speed: number;
}
const g = (mat: MatName, color: number, color2: number, blades = 0, bladeH = 0, blade = 0, blade2 = 0, burn = 0, speed = 1) =>
  ({ mat, color, color2, blades, bladeH, blade, blade2, burn, speed });

const grounds = {
  grass:     g('grass', 0x26321f, 0x323d24, 1.0, 0.55, 0x53663a, 0x7c8448, 0.75),
  meadow:    g('grass', 0x2b3a20, 0x3a4425, 1.0, 0.7, 0x6a7c3c, 0xa8a050, 0.8),
  drygrass:  g('grass', 0x4a3f24, 0x5a4a2a, 0.8, 0.6, 0x94783c, 0xc09a4c, 1.0),
  forest:    g('grass', 0x1d281c, 0x2a2c1c, 0.6, 0.45, 0x39543a, 0x5c6a3a, 0.7),
  moss:      g('moss', 0x2c3a1e, 0x3a4826, 0.35, 0.22, 0x5a7a3a, 0x7c9a44, 0.35),
  marsh:     g('grass', 0x1e2a22, 0x2a3024, 0.75, 1.0, 0x55684a, 0x8a8a58, 0.25, 0.75),
  mud:       g('earth', 0x2e251c, 0x3a2e22, 0.05, 0.4, 0x55684a, 0x6a6a48, 0.05, 0.75),
  dirt:      g('earth', 0x4a3a2a, 0x57442f, 0.08, 0.3, 0x6a6a3c, 0x84804a, 0.1, 1.1),
  path:      g('earth', 0x5a4833, 0x6a5539, 0.03, 0.2, 0x6a6a3c, 0x84804a, 0.02, 1.2),
  cobble:    g('cobble', 0x5b5a62, 0x73707a, 0.02, 0.2, 0x5a6a3c, 0x6a7440, 0, 1.25),
  flagstone: g('whitestone', 0x827d72, 0x9a9484, 0, 0, 0, 0, 0, 1.25),
  tile:      g('marble', 0x8e8a86, 0xa8a49c, 0, 0, 0, 0, 0, 1.2),
  plank:     g('plank', 0x5a4028, 0x6c4e32, 0, 0, 0, 0, 0.7, 1.2),
  farm:      g('earth', 0x3c2d1f, 0x4a3725, 0.12, 0.35, 0x6a8a3c, 0x8a9a4a, 0.4, 0.85),
  wheat:     g('earth', 0x54421f, 0x6a5226, 1.0, 1.05, 0xb58f3c, 0xe0ba58, 1.0, 0.8),
  sand:      g('sand', 0x8e7448, 0xa88c58, 0.02, 0.35, 0x9a8a4c, 0xb0a060, 0, 0.9),
  redsand:   g('sand', 0x86502f, 0x9c623a, 0.02, 0.4, 0x9a7a4c, 0xb0905a, 0, 0.9),
  beach:     g('sand', 0x8a7a58, 0xa09070, 0.04, 0.5, 0x8a8a5c, 0xa8a068, 0, 0.9),
  rock:      g('stone', 0x4a4b50, 0x5e5e62, 0.05, 0.25, 0x4a5a3c, 0x5a6440, 0, 1),
  cliff:     g('darkstone', 0x36373d, 0x47474e, 0, 0, 0, 0, 0, 0.9),
  gravel:    g('stone', 0x55524e, 0x66625c, 0.06, 0.3, 0x5a6a3c, 0x7a7a48, 0, 1.05),
  snow:      g('snow', 0x9aa8b8, 0xb8c4d0, 0.06, 0.3, 0x8a8a70, 0xa8a080, 0, 0.85),
  ice:       g('ice', 0x7a9ab0, 0x9ab8cc, 0, 0, 0, 0, 0, 1.0),
  ash:       g('char', 0x2a2726, 0x3a3432, 0.05, 0.4, 0x4a4440, 0x6a5a50, 0, 0.9),
  basalt:    g('darkstone', 0x26242a, 0x34303a, 0, 0, 0, 0, 0, 1),
  lava:      g('lava', 0xe84a10, 0xff8a20, 0, 0, 0, 0, 0, 0.6),
  bone:      g('bone', 0x8a8068, 0x9c9278, 0, 0, 0, 0, 0, 1),
  flowers:   g('grass', 0x2b3a20, 0x3a4425, 1.0, 0.6, 0x6a7c3c, 0xc86a5a, 0.7),
  glowmoss:  g('moss', 0x14302c, 0x1c443a, 0.55, 0.3, 0x3ca88a, 0x7af0c0, 0.1),
  cavefloor: g('earth', 0x5e5866, 0x716a78, 0, 0, 0, 0, 0, 1),
  carpet:    g('cloth', 0x6a1f1c, 0x7c2a22, 0, 0, 0, 0, 0.8, 1.1),
  void:      g('void', 0x050506, 0x08080a, 0, 0, 0, 0, 0, 1),
} as const;
export type GroundName = keyof typeof grounds;
export const GROUND_NAMES = Object.keys(grounds) as GroundName[];
export const GROUND = {} as Record<GroundName, GroundDef>;
GROUND_NAMES.forEach((n, id) => (GROUND[n] = { id, ...grounds[n] }));
export const GROUND_BY_ID: GroundDef[] = GROUND_NAMES.map((n) => GROUND[n]);
