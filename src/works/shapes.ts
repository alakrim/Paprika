// What each work looks like: half built, standing, knocked about, fallen. Everything is drawn round the origin, door to +z.
// Few parts apiece and no lamps or rooms, because any of it may be taken down again while you watch.
import type { Builder } from '../world/builder';
import { hut } from '../wilds/hut';

export type WorkKind = 'house' | 'mill' | 'chapel' | 'hall' | 'palisade' | 'tower' | 'granary' | 'well' | 'stone' | 'statue' | 'yard' | 'bridge' | 'fair' | 'camp' | 'dyke' | 'fields' | 'rot';
export interface Work {
  id: number; k: WorkKind; loc: string; x: number; z: number; yaw: number; seed: number; st: 'build' | 'up' | 'hurt' | 'ruin'; /** how far along, 0..1 */ p: number;
  /** the day of the last change */ day: number; year: number; by: string; why: string; own?: string; names?: string[]; until?: number; tenant?: string; party?: number;
}
export const SPEC: Record<WorkKind, { name: string; r: number; days: number; wood: number; gold: number }> = {
  house: { name: 'row of houses', r: 10, days: 3, wood: 14, gold: 45 }, mill: { name: 'mill', r: 7, days: 4, wood: 16, gold: 60 }, chapel: { name: 'chapel', r: 7, days: 6, wood: 14, gold: 90 }, hall: { name: 'market hall', r: 8, days: 6, wood: 24, gold: 140 },
  palisade: { name: 'stretch of palisade', r: 8, days: 3, wood: 18, gold: 30 }, tower: { name: 'watchtower', r: 4, days: 4, wood: 14, gold: 50 }, granary: { name: 'granary', r: 6, days: 4, wood: 16, gold: 60 }, well: { name: 'well', r: 3, days: 2, wood: 3, gold: 20 },
  stone: { name: 'waystone', r: 2, days: 1, wood: 0, gold: 5 }, statue: { name: 'statue', r: 4, days: 2, wood: 2, gold: 80 }, yard: { name: 'burying ground', r: 6, days: 0, wood: 0, gold: 0 }, bridge: { name: 'footbridge', r: 12, days: 6, wood: 30, gold: 150 },
  fair: { name: 'harvest fair', r: 20, days: 0, wood: 0, gold: 0 }, camp: { name: 'war camp', r: 10, days: 0, wood: 0, gold: 0 }, dyke: { name: 'old earthworks', r: 10, days: 0, wood: 0, gold: 0 }, fields: { name: 'strip fields', r: 10, days: 0, wood: 0, gold: 0 }, rot: { name: 'boarded house', r: 5, days: 0, wood: 0, gold: 0 },
};
/** where the plaque stands, in front */
export const plaqueAt = (k: WorkKind): [number, number] => [k === 'bridge' ? -11 : 0, k === 'bridge' ? 2.8 : k === 'fair' ? 4 : SPEC[k].r * 0.75];

function scaffold(b: Builder, w: number, d: number, h: number) {
  for (const x of [-w / 2 - 0.5, w / 2 + 0.5]) for (const z of [-d / 2 - 0.5, d / 2 + 0.5]) b.box('wood', x, -0.2, z, 0.16, h + 0.6, 0.16, { solid: false });
  b.box('plank', 0, h * 0.62, d / 2 + 0.5, w + 1.2, 0.1, 0.7, { solid: false }); b.beam('wood', [-w / 2 - 0.5, 0, d / 2 + 0.5], [w / 2 + 0.5, h * 0.62, d / 2 + 0.5], 0.1); b.beam('wood', [-w / 2 - 0.5, h, -d / 2 - 0.5], [w / 2 + 0.5, h, -d / 2 - 0.5], 0.12);
}
function weeds(b: Builder, r: number, n: number) { for (let i = 0; i < n; i++) { const a = i * 2.4, q = r * (0.4 + ((i * 37) % 10) / 16); b.part('cone', 'grass', Math.sin(a) * q, -0.1, Math.cos(a) * q, 0.7, 0.6 + (i % 3) * 0.3, 0.7, { color: [0x5a6a30, 0x6a7a34, 0x7a6a30][i % 3], solid: false }); } }
/** the footings, the first walls, and the stuff lying about */
function site(b: Builder, w: number, d: number, h: number, p: number, mat: 'wood' | 'stone') {
  b.box('stone', 0, -0.3, -d / 2, w, 0.55, 0.4); b.box('stone', 0, -0.3, d / 2, w, 0.55, 0.4); b.box('stone', -w / 2, -0.3, 0, 0.4, 0.55, d); b.box('stone', w / 2, -0.3, 0, 0.4, 0.55, d);
  if (p >= 0.34) { b.box(mat, 0, 0, -d / 2, w, h * Math.min(1, p * 1.3), 0.26); b.box(mat, -w / 2, 0, 0, 0.26, h * p, d); b.box(mat, w / 2, 0, 0, 0.26, h * p * 0.8, d); scaffold(b, w, d, h * (0.5 + p * 0.6)); }
  for (let i = 0; i < 5; i++) b.cyl('wood', w / 2 + 1.6, Math.floor(i / 3) * 0.28, -d / 4 + (i % 3) * 0.32, 0.14, 0.28, { color: 0x8a6a44, solid: false }); b.box('stone', -w / 2 - 1.6, 0, d / 4, 0.9, 0.5, 0.7, { color: 0x8a8a80 }); b.box('wood', -w / 2 - 1.4, 0, -d / 4, 0.7, 0.45, 0.7);
}
/** what is left */
function fallen(b: Builder, w: number, d: number, burnt = true) {
  const c = burnt ? 0x2a2422 : 0x6a665c, m = burnt ? 'char' : 'stone';
  b.box(m, -w / 2, -0.3, -0.4, 0.3, 1.8, d * 0.7, { color: c }); b.box(m, 0.6, -0.3, -d / 2, w * 0.55, 1.2, 0.3, { color: c }); b.box(m, w / 2, -0.3, d * 0.2, 0.3, 0.8, d * 0.4, { color: c });
  b.beam('char', [-w / 3, 0.1, -d / 3], [w / 4, 1.1, d / 3], 0.2); b.beam('char', [w / 3, 0.1, -d / 4], [-w / 5, 0.4, d / 4], 0.18); b.rock(0.4, 0.3, 0.8, 'stone', 0x55504a); weeds(b, Math.max(w, d) * 0.55, 9);
}
/** canvas that can be struck: the builder's tent keeps a room behind, which a passing army should not */
function pitch(b: Builder, x: number, z: number, yaw: number, color: number) { b.at(x, z, yaw, () => { for (const k of [-1, 1]) b.part('box', 'cloth', k * 0.82, -0.05, 0, 0.08, 2.3, 3.4, { roll: k * 0.72, color, solid: false }); b.box('wood', 0, 1.6, 0, 0.1, 0.1, 3.6, { solid: false }); }); }
/** a plain building of one kind or another */
function block(b: Builder, w: Work, ww: number, d: number, h: number, mat: 'wood' | 'stone' | 'plaster', color: number, roof: 'thatch' | 'tile' | 'slate' | 'plank', extra: () => void) {
  if (w.st === 'build') return site(b, ww, d, h, w.p, mat === 'stone' ? 'stone' : 'wood'); if (w.st === 'ruin') return fallen(b, ww, d, w.seed % 2 === 0);
  const hurt = w.st === 'hurt'; hut(b, { x: 0, z: 0, w: ww, d, h, wall: mat, color, roof, open: true, bare: hurt, lit: !hurt, beds: w.k === 'house' && !hurt ? 3 : 0 });
  if (hurt) { b.beam('wood', [-ww / 2, h, -d / 3], [0, h + 1.2, -d / 3], 0.16); b.beam('wood', [0, h + 1.2, -d / 3], [ww / 2, h, -d / 3], 0.16); b.beam('wood', [ww / 2 + 1.2, 0, 0], [ww / 2, h * 0.8, 0], 0.18); b.beam('plank', [-1.6, h, 0.4], [0.5, 0.2, 1.4], 0.5); weeds(b, ww * 0.6, 4); } else extra();
}

export function draw(b: Builder, w: Work, season: number) {
  const q = b.rng;
  switch (w.k) {
    case 'house': {
      // a few doors round a trodden yard: the start of a street
      for (let i = 0; i < 3; i++) {
        const x = [-6, 5.5, 0.5][i], z = [-0.5, -1.5, -7][i], yaw = [1.1, -1.2, 0.05][i], v = w.seed + i * 7, ww = 4.8 + (v % 3) * 0.5;
        // they go up one at a time
        const st = w.st === 'build' ? (w.p >= (i + 1) / 3 ? 'up' : w.p >= i / 3 ? 'build' : null) : w.st; if (!st) continue;
        b.at(x, z, yaw, () => block(b, { ...w, st: st as Work['st'], seed: v, p: (w.p * 3) % 1 }, ww, 4.2, 2.5, v % 3 === 0 ? 'plaster' : 'wood', [0x6a4e34, 0x8a6a44, 0xc8b898, 0x55432e][v % 4], (['thatch', 'tile', 'slate', 'thatch'] as const)[v % 4], () => { b.box('wood', ww / 2 + 0.6, 0, 1, 0.8, 0.5, 0.6); }));
      }
      if (w.st === 'up') { b.crops(8, 5, 4, 4, 0.2, 'cabbage'); b.cyl('wood', -2.6, 0, 3.5, 0.32, 0.8); b.beam('rope', [2.6, 1.7, 2.5], [6, 1.6, 4], 0.05); b.cloth(3.6, 0.8, 2.9, 0.6, 0.8, 0xc8b898); b.cloth(4.8, 0.75, 3.4, 0.5, 0.8, 0x8a2f2a); }
      return;
    }
    case 'mill': {
      block(b, w, 5.5, 5, 3, 'stone', 0x8a8478, 'thatch', () => {});
      if (w.st === 'up' || w.st === 'hurt') { const h = 3.4; b.box('darkwood', 0, h - 0.4, 2.8, 0.5, 0.5, 0.9, { solid: false }); for (let i = 0; i < 4; i++) { if (w.st === 'hurt' && i === 1) continue; const a = i * 1.571 + 0.5; b.beam('wood', [0, h, 3.1], [Math.sin(a) * 3.4, h + Math.cos(a) * 3.4, 3.15], 0.14); b.box('cloth', Math.sin(a) * 2.2, h + Math.cos(a) * 2.2 - 0.9, 3.2, 0.8, 1.8, 0.05, { roll: -a, color: 0xd8ccb0, solid: false }); } b.sacks(-3.6, 1.6); b.cyl('stone', 3.6, 0, 1.5, 0.8, 0.3); }
      return;
    }
    case 'chapel': return block(b, w, 5, 7, 3.4, 'plaster', 0xe0d8c8, 'slate', () => { b.box('plaster', 0, 0, -2.6, 2.2, 6.4, 2.2, { color: 0xe0d8c8 }); b.part('pyramid', 'slate', 0, 6.4, -2.6, 2.8, 2.6, 2.8, { solid: false }); b.box('metal', 0, 4.9, -1.45, 0.7, 0.8, 0.1, { color: 0x8a7434, solid: false }); b.box('gold', 0, 9, -2.6, 0.12, 0.9, 0.12, { solid: false }); b.box('gold', 0, 9.5, -2.6, 0.55, 0.12, 0.12, { solid: false }); b.box('glow', 0, 2.6, 3.64, 0.6, 0.8, 0.04, { night: true, color: 0xffd080, solid: false }); b.spot('pray', 0, 4.8); });
    case 'hall': {
      if (w.st === 'build') return site(b, 9, 6, 3, w.p, 'wood'); if (w.st === 'ruin') return fallen(b, 9, 6);
      for (const x of [-4.2, -1.4, 1.4, 4.2]) for (const z of [-2.6, 2.6]) b.box('wood', x, -0.2, z, 0.34, 3.2, 0.34);
      b.box('plank', 0, 3, 0, 9.4, 0.22, 6, { solid: false }); if (w.st !== 'hurt') b.part('gable', 'tile', 0, 3.2, 0, 10.2, 2.6, 6.8, { color: 0x8a4a30, solid: false }); else { for (const x of [-4, 0, 4]) { b.beam('wood', [x, 3.2, -3], [x, 4.8, 0], 0.16); b.beam('wood', [x, 4.8, 0], [x, 3.2, 3], 0.16); } weeds(b, 4, 5); }
      for (const [x, c] of [[-2.8, 0x8a2f2a], [2.8, 0x2f6478]] as const) { b.table(x, 0, Math.PI / 2); b.cloth(x, 1.5, 2.75, 1.4, 0.8, c); } b.barrel(0.4, -1.5); b.crate(-0.8, -1.4); b.sacks(4, -1.6); b.spot('market', 0, 4.4); return;
    }
    case 'palisade': {
      const n = w.st === 'build' ? Math.ceil(16 * Math.max(0.2, w.p)) : w.st === 'ruin' ? 7 : 16;
      for (let i = 0; i < n; i++) { const k = w.st === 'ruin' ? (i * 5) % 16 : i, x = -7.5 + k, h = w.st === 'ruin' ? 0.5 + q.next() : 2.6 + q.next() * 0.4; b.box(w.st === 'ruin' ? 'char' : 'wood', x, -0.4, Math.sin(k * 0.2) * 0.8, 0.7, h, 0.45, { color: w.st === 'ruin' ? 0x2a2422 : 0x5a4028, roll: w.st === 'hurt' && i % 4 === 1 ? 0.3 : 0 }); }
      if (w.st === 'up') { b.box('darkwood', 0, 1.7, 0.5, 15, 0.18, 0.18, { solid: false }); b.box('cloth', 5, 2.4, 0.7, 0.8, 0.9, 0.06, { color: 0x8a2f2a, solid: false }); } if (w.st === 'build') for (let i = 0; i < 4; i++) b.cyl('wood', 3 + i * 0.4, 0, 2.2, 0.16, 0.3, { color: 0x8a6a44 }); return;
    }
    case 'tower': {
      if (w.st === 'ruin') return fallen(b, 3, 3); const h = w.st === 'build' ? 1.5 + w.p * 4.5 : 6;
      for (const [x, z] of [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]]) b.beam('wood', [x * 1.25, -0.3, z * 1.25], [x * 0.9, h, z * 0.9], 0.24, { solid: true });
      b.beam('wood', [-1.5, 0.4, 1.5], [1.2, h * 0.6, 1.3], 0.12); b.beam('wood', [1.5, 0.4, -1.5], [-1.2, h * 0.6, -1.3], 0.12);
      if (w.st !== 'build') { b.box('plank', 0, h, 0, 3, 0.2, 3, { solid: false }); for (const s of [-1.45, 1.45]) { b.box('plank', s, h + 0.2, 0, 0.1, 0.9, 2.9, { solid: false }); b.box('plank', 0, h + 0.2, s, 2.9, 0.9, 0.1, { solid: false }); } if (w.st === 'up') { b.part('pyramid', 'thatch', 0, h + 2.2, 0, 3.8, 1.5, 3.8, { solid: false }); for (const s of [-1.3, 1.3]) b.box('wood', s, h + 0.2, s, 0.12, 2.1, 0.12, { solid: false }); b.box('glow', 0.9, h + 1.3, 0.9, 0.22, 0.3, 0.22, { night: true, color: 0xffa040, solid: false }); } } else scaffold(b, 3, 3, h); return;
    }
    case 'granary': {
      if (w.st === 'build') return site(b, 5, 5, 2.6, w.p, 'wood'); if (w.st === 'ruin') return fallen(b, 5, 5);
      for (const x of [-1.8, 1.8]) for (const z of [-1.8, 1.8]) b.cyl('stone', x, -0.3, z, 0.35, 1.2); b.cyl('plank', 0, 0.9, 0, 2.6, 2.8, { color: 0x8a6a44 }); if (w.st === 'up') b.cone('thatch', 0, 3.7, 0, 3.1, 2.2, { color: 0xb89858, solid: false }); else b.beam('wood', [-2, 3.7, 0], [0.4, 5.4, 0], 0.16); b.box('darkwood', 0, 1.2, 2.55, 0.9, 1.3, 0.12, { solid: false }); b.beam('wood', [0, 1.2, 2.7], [0, 0, 4], 0.3); b.sacks(2.6, 2.4); return;
    }
    case 'well': if (w.st === 'build') { b.cyl('stone', 0, -0.3, 0, 0.9, 0.5); b.box('wood', 1.6, 0, 0, 0.6, 0.5, 0.6); return; } if (w.st === 'ruin') { b.rock(0, 0, 0.8); weeds(b, 1.5, 4); return; } b.well(0, 0); return;
    case 'stone': { const lean = w.st === 'up' ? 0.04 : w.st === 'hurt' ? 0.35 : 1.4; b.box('whitestone', 0, -0.2, 0, 0.5, 1.5, 0.36, { roll: lean, color: w.st === 'up' ? 0xd0ccc0 : 0x8a8a7a }); if (w.st === 'up') b.part('dome', 'whitestone', -0.06, 1.28, 0, 0.52, 0.28, 0.38, { solid: false }); else weeds(b, 1.2, 4); return; }
    case 'statue': if (w.st === 'ruin') { b.box('stone', 0, -0.3, 0, 1.8, 1, 1.8); b.box('stone', 0.2, 0.7, 0, 0.3, 0.6, 0.3, { color: 0x9a968a }); b.box('stone', 2.2, 0, 0.6, 1.8, 0.5, 0.6, { yaw: 0.5, color: 0x9a968a }); b.sphere('stone', 3.5, 0.35, 1.4, 0.34, { color: 0x9a968a }); weeds(b, 2.5, 5); return; } if (w.st === 'build') { b.box('stone', 0, -0.3, 0, 1.8, 0.6 + w.p, 1.8); scaffold(b, 1.6, 1.6, 2.5); return; } b.statue(0, 0, 2.8, 'stone', 0, w.seed % 2 ? 'sword' : 'robed'); for (let i = 0; i < 5; i++) b.sphere('glow', -0.8 + i * 0.4, 0.15, 1.3, 0.07, { glow: true, color: [0xffd060, 0xff8080, 0xf0f0ff][i % 3], solid: false }); return;
    case 'yard': {
      const n = Math.min(10, w.names?.length ?? 1);
      for (let i = 0; i < n; i++) { const x = -3.6 + (i % 4) * 2.4, z = -3 + Math.floor(i / 4) * 2.2; b.box(i % 3 === 2 ? 'wood' : 'stone', x, -0.15, z - 0.6, i % 3 === 2 ? 0.12 : 0.55, 0.8, 0.12, { roll: (((i * 7) % 5) - 2) * 0.05, color: i % 3 === 2 ? 0x6a4a30 : 0x8a8c88, solid: false }); if (i % 3 === 2) b.box('wood', x, 0.4, z - 0.6, 0.5, 0.1, 0.1, { color: 0x6a4a30, solid: false }); b.box('earth', x, -0.12, z + 0.35, 0.8, 0.22, 1.4, { color: 0x4a3a28, solid: false }); }
      b.box('wood', -5, -0.2, 3.6, 0.14, 1.1, 0.14); b.box('wood', 5, -0.2, 3.6, 0.14, 1.1, 0.14); b.box('wood', -5, -0.2, -4.6, 0.14, 1.1, 0.14); b.box('wood', 5, -0.2, -4.6, 0.14, 1.1, 0.14); b.box('rope', 0, 0.7, -4.6, 10, 0.06, 0.06, { ghost: true }); return;
    }
    case 'bridge': {
      if (w.st === 'ruin') { for (const x of [-9, -3, 4, 11]) b.box('darkwood', x, -3.4, 0, 0.5, 3 + (Math.abs(x) % 3) * 0.6, 0.5, { solid: false }); b.beam('char', [-11, 0.1, 0], [-6, -2, 0.6], 0.5); return; }
      const top = w.st === 'build' ? -10 + 21 * w.p : 11;
      for (const x of [-9, -5, -1, 3, 7]) if (x <= top + 2) for (const z of [-1.4, 1.4]) b.box('darkwood', x, -3.4, z, 0.36, 3.5 + (w.st === 'build' && x > top - 2 ? 0.8 : 0), 0.36, { solid: false });
      for (let x = -11; x <= top; x += 1.25) { if (w.st === 'hurt' && Math.abs(x - 1) < 2) continue; b.box('plank', x, -0.12, 0, 1.22, 0.2, 3.2, { walk: true, solid: false, color: Math.round(x) % 2 ? 0x7a5c3c : 0x6a5034 }); if (w.st !== 'build' && Math.round((x + 11) / 1.25) % 3 === 0) for (const z of [-1.55, 1.55]) b.box('wood', x, 0, z, 0.14, 1, 0.14); }
      if (w.st === 'up') { b.box('wood', 0, 0.95, -1.55, 22, 0.1, 0.1, { solid: false }); b.box('wood', 0, 0.95, 1.55, 22, 0.1, 0.1, { solid: false }); } return;
    }
    case 'fair': {
      const C = [0x8a2f2a, 0x2f6478, 0xc8a050, 0x50684a, 0x6a5a78];
      for (let i = 0; i < 7; i++) { const a = i * 0.9 + 0.3, x = Math.sin(a) * 15, z = Math.cos(a) * 15; b.stall(x, z, a + Math.PI, C[i % 5], (['food', 'cloth', 'potion', 'metal'] as const)[i % 4]); }
      for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283, x = Math.sin(a) * 9, z = Math.cos(a) * 9; b.box('wood', x, -0.2, z, 0.14, 4.4, 0.14, { solid: false }); b.box('cloth', x + 0.35, 3.3, z, 0.6, 0.8, 0.05, { color: C[i % 5], solid: false }); const a2 = ((i + 1) / 12) * 6.283; b.beam('rope', [x, 3.9, z], [Math.sin(a2) * 9, 3.9, Math.cos(a2) * 9], 0.05); b.sphere('glow', (x + Math.sin(a2) * 9) / 2, 3.65, (z + Math.cos(a2) * 9) / 2, 0.14, { glow: true, night: true, color: 0xffc060, solid: false }); }
      pitch(b, -20, 6, 1.4, 0xc8a050); pitch(b, 19, -9, -1.2, 0x8a2f2a); b.spot('stage', 0, -6); b.spot('market', 0, 10); return;
    }
    case 'camp': {
      for (let i = 0; i < 6; i++) pitch(b, -7 + (i % 3) * 7, -4 + Math.floor(i / 3) * 8, (i % 2) * 0.3, w.own === 'chain' ? 0x6a2a24 : w.own === 'salt' ? 0x2f5a6a : 0x8a7a50);
      b.campfire(-3.5, 0); b.campfire(3.5, 0); b.box('wood', 10, -0.2, 0, 0.16, 4, 0.16); b.cloth(10.6, 3.2, 0, 1.2, 1, 0x8a2f2a); for (let i = 0; i < 6; i++) b.beam('wood', [-11 + i * 0.9, -0.2, 8], [-10.6 + i * 0.9, 1.2, 8.8], 0.12); b.cart(9, 6, 0.4, 'crates'); return;
    }
    case 'dyke': {
      for (let i = 0; i < 9; i++) { const x = -10 + i * 2.5, z = Math.sin(i * 0.5) * 2; b.dome('earth', x, -0.6, z, 1.7, 1.3 - (i % 3) * 0.2, { color: 0x5a4a32 }); b.box('earth', x, -0.25, z + 2.4, 2.5, 0.3, 1.3, { color: 0x2e241a, solid: false }); }
      for (let i = 0; i < 5; i++) b.beam('wood', [-8 + i * 4, 0.2, 0], [-7.6 + i * 4, 1.4, 1.2], 0.14); weeds(b, 9, 14); return;
    }
    case 'fields': {
      // ploughed, green, gold and then white
      for (let j = 0; j < 4; j++) {
        const z = -6 + j * 4;
        b.box(season === 3 ? 'snow' : 'earth', 0, -0.22, z, 14, 0.3, 2.9, { color: season === 3 ? 0xe8ecf0 : [0x4a3624, 0x5a4a2a, 0x8a7440, 0][season], solid: false, ghost: true });
        if (season === 0) for (let i = 0; i < 6; i++) b.part('cone', 'grass', -6 + i * 2.3 + q.next(), 0, z, 0.35, 0.28, 1.8, { color: 0x7aa044, solid: false });
        else if (season === 1) for (let i = 0; i < 7; i++) b.part('cone', 'grass', -6.2 + i * 2.05, 0, z + (j % 2) * 0.2, 1.2, 0.85, 2.4, { color: j === w.seed % 4 ? 0x5a8a3a : 0x8a9a3a, solid: false });
        else if (season === 2) { if (j < 2) for (let i = 0; i < 7; i++) b.box('thatch', -6.2 + i * 2.05, 0, z, 1.7, 0.95, 2.4, { color: 0xd8b450, solid: false }); else for (let i = 0; i < 4; i++) b.part('cone', 'thatch', -5 + i * 3.4, 0, z, 1.3, 1.5, 1.3, { color: 0xc8a850, solid: false }); }
      }
      b.box('wood', 8, -0.2, -7, 0.14, 1.8, 0.14, { solid: false }); b.box('wood', 8, 1.1, -7, 1.2, 0.1, 0.1, { solid: false }); b.sphere('thatch', 8, 1.75, -7, 0.24, { solid: false }); return;
    }
    case 'rot': {
      hut(b, { x: 0, z: 0, w: 5, d: 4.2, color: 0x5a4a3a, roof: 'moss', roofColor: 0x5a5a3a, open: true, lit: false, bare: w.seed % 3 === 0 });
      b.box('plank', 0, 0.7, 2.25, 1.6, 0.18, 0.08, { roll: 0.5, solid: false }); b.box('plank', 0, 1.2, 2.25, 1.6, 0.18, 0.08, { roll: -0.4, solid: false }); b.box('plank', -1.6, 1.1, 2.24, 0.8, 0.16, 0.06, { roll: 0.2, solid: false }); weeds(b, 3.8, 14); return;
    }
  }
}
