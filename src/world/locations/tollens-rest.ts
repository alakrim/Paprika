import { shade } from '../builder';
import type { Pt } from '../builder';
import { defineLocation } from '../location';

// Tollen's Rest: five roads and one inn. Old Tollen built two floors; every generation since has
// stacked another on top, a little further out of true. Now the crown wants a toll on the east road
// and the drovers, whose grandfathers dug that road, have parked their wagons across it.

const MOUTHS: Pt[] = [[-48, -15], [45, 21], [28, -39], [5, 48], [-13, -48]];

export default defineLocation({
  id: 'tollens-rest',
  tagline: 'A seven storey crossroads inn built out of plumb, blocked on the east road by angry drovers.',
  settlement: { faction: 'free', pop: 14, races: { human: 6, durn: 2, fenling: 2, gorrak: 1, sylfen: 1 }, wealth: 3, yields: { food: 2, cloth: 1, wood: 1 } },

  terrain(t) {
    t.paint(0, 2, 20, 'dirt', 0.25);
    t.paintRect(0, 4, 18, 9, 'cobble');
    for (const m of MOUTHS) t.road([m, [m[0] * 0.55, m[1] * 0.55 + 3], [0, 6]], 4.2, 'path');
    t.paintRect(-30, 24, 17, 13, 'wheat', 0.35);
    t.paintRect(-30, -30, 14, 14, 'farm', -0.4);
    t.paintRect(31, -10, 14, 16, 'drygrass');
  },

  build(b) {
    const W = 15, D = 11, IX = -2, IZ = -10;
    // ================================================================ THE REST
    // ground floors: a real, enterable taproom
    b.house({ x: IX, z: IZ, w: W, d: D, floors: 2, use: 'tavern', beds: 14, wall: 'stone', wallColor: 0x8c8070, roof: 'none', sign: 0xd8a838, lit: 0xffa848, chimney: false });
    b.at(IX, IZ, 0, () => {
      b.building(W / 2 + 0.6, D / 2 + 0.6, false, () => {
        const base = 6.0;
        /** one generation's addition */
        const storey = (y: number, x: number, z: number, w: number, d: number, yaw: number, mat: 'plaster' | 'plank' | 'brick', col: number, trim: number, h = 3) => {
          b.box('darkwood', x, y, z, w + 1, 0.28, d + 1, { yaw, color: trim, walk: true, solid: false });
          b.box(mat, x, y + 0.28, z, w, h - 0.28, d, { yaw, color: col, solid: false });
          const c = Math.cos(yaw), s = Math.sin(yaw);
          const at = (lx: number, lz: number): [number, number] => [x + lx * c + lz * s, z - lx * s + lz * c];
          for (const a of [-1, 1]) for (const e of [-1, 1]) { const [px, pz] = at((a * w) / 2, (e * d) / 2); b.box('darkwood', px, y, pz, 0.34, h, 0.34, { yaw, color: trim, solid: false }); }
          const n = Math.max(2, Math.round(w / 2.6));
          for (let i = 0; i < n; i++) {
            const lx = -w / 2 + (w * (i + 0.5)) / n;
            for (const e of [-1, 1]) { const [px, pz] = at(lx, (e * d) / 2); if (b.rng.chance(0.85)) b.box('glow', px, y + 1.1, pz, 0.75, 1.05, 0.14, { yaw, night: true, color: b.rng.pick([0xffb454, 0xffa040, 0xffd080]), ghost: true }); b.box('darkwood', px, y + 0.95, pz, 1, 0.14, 0.24, { yaw, color: trim, solid: false }); }
          }
          for (const a of [-1, 1]) { const [px, pz] = at((a * w) / 2, 0); b.box('glow', px, y + 1.1, pz, 0.14, 1, 0.8, { yaw, night: true, color: 0xffb454, ghost: true }); b.beam('darkwood', [...((): [number, number, number] => { const [q, r] = at((a * w) / 2, d / 2); return [q, y + 0.4, r]; })()], [...((): [number, number, number] => { const [q, r] = at((a * w) / 2, 0.8); return [q, y + h - 0.2, r]; })()], 0.18, { color: trim }); }
        };
        storey(base, 0.3, 0, W + 1, D + 0.6, 0.03, 'plaster', 0xd8c29a, 0x3a2414);
        storey(base + 3, -0.5, 0.4, W - 1.5, D - 0.6, -0.07, 'plank', 0x8a5a38, 0x2e1c10);
        storey(base + 6, 0.4, -0.3, W - 3, D - 1.6, 0.09, 'plaster', 0xb8c0a8, 0x34261a);
        storey(base + 9, -0.6, 0, W - 5, D - 2.2, -0.11, 'brick', 0x9a5a44, 0x2e1c10);
        storey(base + 12, 0.3, 0.2, W - 7.5, D - 3.5, 0.14, 'plaster', 0xd4a878, 0x3a2414);
        // the roofs: every one an argument with the one below
        const top = base + 15;
        b.part('gable', 'tile', 0.3, top, 0.2, 9, 3.6, 8.4, { yaw: 0.14, color: 0x9a3a28, solid: false });
        b.part('gable', 'slate', -5.2, base + 6, 0, 7, 2.6, 4.6, { yaw: Math.PI / 2 - 0.07, color: 0x3e5a6a, solid: false });
        b.part('gable', 'thatch', 5.2, base + 9, -0.6, 6.6, 2.4, 3.6, { yaw: Math.PI / 2 + 0.09, color: 0x9a7a38, solid: false });
        b.part('hip', 'tile', -1, base + 3.1, D / 2 + 1.1, W - 2, 1.1, 2.4, { color: 0x7a3424, solid: false });
        // turret, chimneys, weathercock and the beacon that brings the caravans in
        b.cyl('plank', -6.2, base + 4, -D / 2, 1.5, 10, { color: 0x7a5236, solid: false });
        b.cone('tile', -6.2, base + 14, -D / 2, 2.1, 4.4, { color: 0x2e6a5a, solid: false });
        for (const [x, z, y, h] of [[3.4, -3, base + 8, 9], [-3, -3.4, base + 12, 6.6], [6.4, 2, base + 2, 9]] as const) { b.box('brick', x, y, z, 0.9, h, 0.9, { solid: false, color: 0x6a3a2c }); b.box('stone', x, y + h, z, 1.15, 0.3, 1.15, { solid: false }); }
        b.box('wood', 0.3, top + 3.4, 0.2, 0.14, 2.6, 0.14, { solid: false });
        const lamp = b.box('glow', 0.3, top + 5.8, 0.2, 0.8, 1, 0.8, { night: true, color: 0xffc860, solid: false });
        b.light(0.3, top + 6.3, 0.2, 0xffb850, 2.2, 30, { night: true, part: lamp });
        b.cloth(1.1, top + 4.2, 0.2, 1.4, 1.1, 0xc8962c);
        for (let i = 0; i < 4; i++) b.cloth(-W / 2 + 2 + i * 3.7, base + 0.6, D / 2 + 0.9, 1.3, 2.3, [0x8a2a2a, 0xc8922c, 0x2a5a6a, 0x5a7a3a][i]);
      });
      // ---- the back-stair that nobody insured: five flights up the east face ----
      const sx = W / 2 + 1.9;
      for (let i = 0; i < 7; i++) {
        const y = i * 3, dir = i % 2 ? 1 : -1, x = sx + (i % 2 ? 1.9 : 0);
        b.stairs(x, 0, dir > 0 ? Math.PI : 0, 1.7, 7, 3, 'plank', y, 0x7a5a3a);
        const lz = dir > 0 ? 4.6 : -4.6;
        b.box('plank', sx + 0.95, y + 2.75, lz, 3.9, 0.25, 2.4, { walk: true, solid: false, color: 0x6a4a2e });
        b.box('wood', sx + 3, y - 0.2, lz + dir * 1.1, 0.2, 3.3, 0.2, { solid: false });
        b.box('wood', sx + 3, y + 3, lz, 0.1, 0.9, 2.4, { solid: false });
      }
      // the last landing walks out onto the old roof, where Tollen's strongbox still sits
      b.box('plank', 6, 20.75, -3, 8, 0.25, 2.2, { walk: true, solid: false });
      b.chest(3, -3, 4, { hidden: true, y: 21 });
      b.box('paper', 4.4, 21.05, -2.6, 0.5, 0.05, 0.35, { ghost: true });
      b.spot('lore', 4.4, -2.6, { title: "Tollen's first ledger", text: '"Day one. Built a timber taproom. A carter asked if there were beds upstairs, so I raised a second storey." Last page: "Watched the giant drop from the high ridge, though his wrist was already snapped."' }, 21);
    });
    b.npc(IX, IZ + 2.5, { name: 'Bette Tollen', role: 'innkeeper', shop: 'general', lines: ['Fifth Tollen to keep the bar, and nobody has climbed to the sixth storey sober since spring.', 'The Crown assessor wants two coppers a wheel, while the drovers threaten to dunk him in the horse trough. Both sides still buy ale at my counter.', 'Use the outside back stairs if you fancy the upper rooms, and test the fourth landing before you put your weight on it.', 'A star reader lodged here for a month before marching east to her broken dome, leaving her whole slate unpaid.'] });
    b.spot('tavern', IX + 4, IZ + 2); b.spot('sit', IX - 4, IZ + 7.5);
    // porch
    b.box('plank', IX, 3.2, IZ + D / 2 + 1.5, W - 1, 0.18, 3, { solid: false, color: 0x5a3c24 });
    for (const x of [-6, -2.2, 2.2, 6]) b.box('wood', IX + x, 0, IZ + D / 2 + 2.8, 0.24, 3.2, 0.24);
    for (const x of [-5, 5]) { b.table(IX + x, IZ + D / 2 + 1.7); b.bench(IX + x, IZ + D / 2 + 3.2, Math.PI); b.barrel(IX + x * 1.45, IZ + D / 2 + 1); }
    for (const x of [-3, 3]) b.torch(IX + x, IZ + D / 2 + 3, 2.4);

    // ================================================================ the yard: well, shrine, traders
    b.well(-2, 8);
    b.shrine(-13, 4, "Tollen's Rest");
    b.stall(6, 12, Math.PI + 0.25, 0x9a3a2a, 'food'); b.stall(10.5, 8, -2.3, 0x2a5a7a, 'cloth'); b.stall(-10, 12, 2.5, 0x6a7a3a, 'potion');
    // the crossroads post
    b.box('wood', 3, 0, 5, 0.3, 4.2, 0.3);
    for (const [y, a] of [[3.8, -1.9], [3.3, 1.15], [2.8, 2.5], [2.3, 0.1], [1.8, -2.9]] as const) b.box('plank', 3 + Math.sin(a) * 0.8, y, 5 + Math.cos(a) * 0.8, 0.12, 0.34, 1.6, { yaw: a, solid: false });
    b.lore(3, 6.4, 'The five armed post', '"Capital west. Ushkar southeast, go armed. Redgallow, turn back. The Fallen Man south, bring flowers. Orchards north by daylight."');

    // ================================================================ stables and smithy
    b.house({ x: -21, z: -6, yaw: Math.PI / 2 + 0.15, w: 11, d: 7, use: 'stable', wall: 'plank', roof: 'gable', roofMat: 'thatch', windows: false });
    b.fence([[-27, -13], [-33, -12], [-34, 1], [-27, 3]], 1.2);
    const beast = (x: number, z: number, yaw: number, col: number, load: boolean) => b.at(x, z, yaw, () => {
      b.part('rock', 'fur', 0, 0.75, 0, 1.1, 1.1, 2.1, { color: col, solid: true });
      for (const a of [-0.35, 0.35]) for (const c of [-0.65, 0.65]) b.box('fur', a, 0, c, 0.2, 0.95, 0.22, { color: shade(col, 0.8), solid: false });
      b.beam('fur', [0, 1.5, 0.85], [0, 2.3, 1.45], 0.4, { color: col }); b.part('sphere', 'fur', 0, 2.1, 1.65, 0.5, 0.45, 0.75, { color: col, solid: false });
      if (load) { b.box('cloth', 0, 1.8, -0.1, 1.3, 0.5, 1, { color: b.rng.pick([0x8a3a2a, 0x2a5a6a, 0xc8922c]), solid: false }); b.box('leather', 0, 2.3, -0.1, 0.9, 0.35, 0.7, { solid: false }); }
    });
    beast(-30, -8, 0.6, 0x7a5a3a, false); beast(-30.5, -2.5, 2.4, 0x4a3a30, false);
    b.house({ x: -16, z: -23, yaw: 0.3, w: 7, d: 6, use: 'smith', wall: 'stone', roof: 'gable', roofMat: 'slate', sign: 0x8b9099 });
    b.npc(-15, -18, { name: 'Gorm Halfshoe', role: 'smith', race: 'durn', shop: 'smith', weapon: 'hammer', lines: ['Horseshoes, iron wheel rims, and lately a run on ashwood cudgels for the drovers.', 'Carters haul red ore down from the northeast canyon, though the folk digging it never see a penny. I quit buying from that pit.', 'The toll collector paid me to forge a road barrier, so I braced it with soft pine that snaps at a kick.'] });
    b.chest(-36, -9, 2, { hidden: true });
    b.box('plank', -36, 0.02, -9, 1.8, 0.1, 1.8, { yaw: 0.3, solid: false, color: 0x3a2a1a });

    // ================================================================ THE DISPUTE, on the east road
    // the toll barrier: a striped pole, a hut, and men who would rather be elsewhere
    b.at(27, 14, 1.15, () => {
      for (const x of [-3.2, 3.2]) b.box('wood', x, 0, 0, 0.35, 1.7, 0.35);
      b.beam('wood', [-3.2, 1.4, 0], [1.6, 2.9, 0], 0.22, { color: 0xd8d0c0 });
      for (let i = 0; i < 4; i++) b.box('cloth', -2.4 + i * 1.1, 1.5 + i * 0.34, 0.14, 0.4, 0.3, 0.08, { roll: 0.3, color: 0xa02818, ghost: true });
      b.spot('gate', 0, 3);
    });
    b.house({ x: 27, z: 4, yaw: 0.1, w: 5, d: 4.5, use: 'barracks', beds: 3, wall: 'whitestone', frame: null, roof: 'hip', roofMat: 'slate', roofColor: 0x34456a, chimney: false });
    b.banner(31, 9, 0x8a2430, 6, -0.4); b.banner(23.5, 18.5, 0x8a2430, 5, -0.4);
    b.spot('guard', 29, 12); b.spot('guard', 25, 17);
    b.chest(29.5, 3, 3, { hidden: true });
    b.npc(29, 14.5, { name: 'Assessor Quimby', role: 'guard', faction: 'crown', color: 0x34456a, lines: ['Two coppers a wheel by royal writ, payable before any axle clears the pole.', 'Treasury clerks haven\'t sent my back pay since spring. Repeat that to the drovers and I\'ll fine you for interference.', 'At least one of those parked wagons has a false floor smuggling untaxed cargo, though I\'m not poking under their tarps without backup.'], quest: 'Search the drovers\' wagons, or talk them into paying.' });
    // the drovers' blockade: wagons across the road, a cook fire, a red rag on a pole
    b.cart(17, 11, 0.2, 'crates'); b.cart(18.5, 16.5, 2.9, 'hay'); b.cart(13.5, 21, -0.4, 'crates');
    b.at(16.5, 5.5, 0.7, () => { b.box('plank', 0, 0.2, 0, 0.2, 1.5, 2.6, { roll: 0.35 }); b.part('cyl', 'wood', 0.7, 1.1, -0.6, 1.1, 0.14, 1.1, { roll: Math.PI / 2, solid: false }); });
    b.sacks(14.5, 6); b.crate(15, 8, 0.8); b.barrel(14, 8.6);
    b.campfire(13, 16);
    b.banner(19.5, 19.5, 0xc8962c, 5.5, 2.3);
    b.npc(14.5, 14.5, { name: 'Mags Ironwheel', role: 'merchant', race: 'gorrak', lines: ['My grandmother hauled gravel to fill these ruts with her own back before the Crown ever drew a map here.', 'Let the Crown collect a road toll once royal masons repair a single washed out culvert.', 'Saltmere pays coin to keep the lanes quiet, and Vael pays to clear them by force. Our wagon train hasn\'t chosen who to back yet.'], quest: 'Get the assessor to tear up his writ.' });
    b.tent(20, 27, -2.6, 0x8a5a3a); b.tent(11, 31, 3, 0x6a6a48); b.tent(27, 24, -2.2, 0x7a3a30);
    beast(9, 25, -1.8, 0x8a6a44, true); beast(23, 31, 2.2, 0x5a4a3c, true);

    // ================================================================ homes and fields
    b.house({ x: -20, z: 18, yaw: 2.5, w: 7, d: 6, wall: 'plaster', roof: 'gable', roofMat: 'thatch' });
    b.house({ x: -12, z: 29, yaw: 1.9, w: 6.5, d: 5.5, wall: 'plank', roof: 'hip', roofMat: 'thatch' });
    b.house({ x: 17, z: -22, yaw: -0.6, w: 8, d: 6, floors: 2, wall: 'plaster', wallColor: 0xc0a078, roof: 'gable', roofMat: 'tile', use: 'shop', sign: 0x3a5a4a });
    b.house({ x: 33, z: -20, yaw: -1.2, w: 6, d: 6, wall: 'stone', roof: 'gable', roofMat: 'slate' });
    b.crops(-30, 24, 15, 11, 0.35, 'cabbage'); b.crops(-30, -30, 12, 12, -0.4, 'pumpkin');
    b.windmill(-38, 12, 1.9, 0.8);
    b.fence([[-40, 33], [-22, 39], [-18, 34]], 1.0);
    b.npc(-23, 22, { name: 'Little Fen', role: 'child', race: 'fenling', lines: ['There\'s a locked strongbox on the very top roof, and Bette won\'t let me climb up to look inside.', 'The toll man sits behind his hut and cries when nobody\'s watching.', 'Something bright gold winks in the northern sky whenever the wind blows off the orchards.'] });
    for (const [x, z] of [[-6, 17], [12, -4], [-18, -14], [-34, -16]] as const) b.lamp(x, z);
    for (const [k, x, z, s] of [['oak', -40, -2, 1.2], ['oak', 38, -30, 1.1], ['maple', -6, -38, 1], ['birch', 12, -38, 1], ['maple', 38, 34, 1], ['oak', -6, 42, 1.1], ['willow', -40, -22, 1], ['birch', 42, -2, 0.9], ['oak', 8, -28, 1]] as const) b.tree(k, x, z, s);
    b.grove(['bush'], -12, -36, 4, 5, 0.6, 0.9);
    b.spot('patrol', 0, 12); b.spot('patrol', -20, 2);
  },
});
