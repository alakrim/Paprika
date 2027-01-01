import { shade } from '../builder';
import { defineLocation } from '../location';

// The great camp of the horned gorrak clans. Yurts in a crescent, beasts the size of cottages,
// a ring of stones where quarrels end, and on its timber cradle the Grandmother Drum.
// When it sounds, every clan within three days' walk comes. It has not sounded in eight years.

const RED = 0xa03018, OCHRE = 0xc08838, BLUE = 0x2a5a6a;

export default defineLocation({
  id: 'horn-camp',
  tagline: 'Crescent yurts and towering war horns around the silent cradle of the Grandmother Drum.',
  settlement: { faction: 'horn', pop: 12, races: { gorrak: 10, fenling: 1, ashen: 1 }, wealth: 2, yields: { food: 3, cloth: 2, wood: 1 } },

  terrain(t) {
    t.flatten(0, 0, 38, 0, 9);
    t.plateau(0, -27, 13, 2.2, 3, 0.1);
    t.hill(-38, -20, 13, 5);
    t.hill(36, 26, 12, 4);
    t.paintFn(0, 0, 48, () => (t.rng.chance(0.1) ? 'redsand' : 'drygrass'));
    t.paint(0, 2, 17, 'dirt', 0.3);
    t.paint(19, 8, 7.5, 'redsand', 0.1);
    t.paint(0, -27, 10, 'dirt', 0.2);
    t.road([[13, -44], [8, -20], [0, -4], [-4, 12], [-16, 28], [-24, 38]], 3.6, 'path', false);
  },

  build(b) {
    /** the clan's pole: skull, long horns, knotted cloths */
    const totem = (x: number, z: number, h: number, col: number, yaw = 0) => b.at(x, z, yaw, () => {
      b.box('darkwood', 0, -0.3, 0, 0.45, h, 0.45);
      b.part('rock', 'bone', 0, h - 0.7, 0.2, 1, 0.9, 1.2, { color: 0xd8cca8, solid: false });
      for (const s of [-1, 1]) { b.beam('bone', [s * 0.4, h - 0.3, 0.2], [s * 1.6, h + 0.3, 0.1], 0.3, { shape: 'taper' }); b.beam('bone', [s * 1.6, h + 0.3, 0.1], [s * 1.8, h + 1.6, 0], 0.18, { shape: 'taper' }); b.sphere('char', s * 0.22, h - 0.2, 0.75, 0.1, { color: 0x100804, solid: false }); }
      b.box('wood', 0, h - 1.6, 0, 2.2, 0.14, 0.14, { solid: false });
      for (const s of [-1, -0.5, 0.5, 1]) b.cloth(s, h - 1.6 - 1.4, 0.1, 0.28, 1.4, s > 0 ? col : RED);
    });

    // ================================================================ THE GRANDMOTHER DRUM
    b.at(0, -27, 0, () => {
      const R = 4.6, cy = 6.4;
      // barrel of staves lies on its side, struck skin facing south over the camp
      for (let i = 0; i < 22; i++) { const a = (i / 22) * Math.PI * 2; b.box('wood', Math.sin(a) * R, cy + Math.cos(a) * R - 0.4, 0, 1.45, 0.8, 7.2, { roll: -a, color: i % 2 ? 0x6a3018 : 0x7e3c1e, solid: false }); }
      for (const z of [3.7, -3.7]) {
        b.part('cyl', 'leather', 0, cy - 0.0, z - Math.sign(z) * 0.2, R * 1.95, 0.35, R * 1.95, { pitch: Math.PI / 2, color: 0xd8b888, solid: false });
        b.part('ring', 'gold', 0, cy - R * 1.08, z, R * 2.16, R * 2.16, 5, { color: 0xb8862c, solid: false });
        b.part('ring', 'cloth', 0, cy - R * 0.52, z + Math.sign(z) * 0.3, R * 1.04, R * 1.04, 1.6, { color: RED, solid: false });
        for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; b.beam('rope', [Math.sin(a) * R * 1.02, cy + Math.cos(a) * R * 1.02, z], [Math.sin(a + 0.26) * R * 1.05, cy + Math.cos(a + 0.26) * R * 1.05, 0], 0.14); }
      }
      // the painted horns on the skin
      for (const s of [-1, 1]) { b.beam('char', [s * 0.4, cy - 0.4, 3.95], [s * 2.2, cy + 0.6, 3.95], 0.5, { color: 0x2a1008 }); b.beam('char', [s * 2.2, cy + 0.6, 3.95], [s * 2.3, cy + 2.8, 3.95], 0.35, { color: 0x2a1008 }); }
      // cradle of whole trunks
      for (const s of [-1, 1]) for (const z of [-2.8, 2.8]) { b.beam('darkwood', [s * 6, -0.5, z], [s * 1.6, 3, z], 1, { solid: true }); b.beam('darkwood', [s * 2.6, -0.5, z], [s * 4.6, 4.4, z], 0.8, { solid: true }); }
      for (const s of [-1, 1]) b.box('darkwood', s * 4.2, 3.4, 0, 0.9, 0.9, 7.6, { solid: false });
      // drummer's platform and the beater, a whole young tree
      b.box('plank', 0, -0.2, 6.2, 8, 1.4, 3, { walk: true, color: 0x5a3a24 });
      b.stairs(0, 9, 0, 3, 2.6, 1.2, 'plank', 0);
      b.beam('wood', [3.2, 1.4, 6.6], [5.4, 4.8, 4.6], 0.35); b.sphere('leather', 5.5, 5, 4.5, 0.75, { color: 0x4a2814, solid: false });
      b.brazier(-6.6, 6, 1.3, 0xff6a20); b.brazier(6.6, 6, 1.3, 0xff6a20);
      b.spot('stage', 0, 5.6, {}, 1.2);
      b.lore(-3, 6.4, 'Scratched into the cradle', 'Strike the skin once to summon the clans to feast. Strike twice to gather for a funeral mound. Strike without pause to call every horn and spear to war.');
      // tucked inside the cradle, behind the barrel
      b.chest(0, -5.4, 4, { hidden: true });
    });
    for (const s of [-1, 1]) { totem(s * 9.5, -22, 9, s > 0 ? OCHRE : BLUE, -s * 0.3); totem(s * 8, -36, 7, RED, s * 0.5); }

    // ================================================================ yurts, each a clan
    const clan: [number, number, number, number, number][] = [
      [-18, -12, 3.6, 0xa8845c, RED], [-25, 2, 3, 0x8a6a48, OCHRE], [-21, 16, 3.4, 0xb89870, BLUE], [-7, 26, 2.8, 0x7a5a40, RED], [8, 27, 4.4, 0x9a6a48, OCHRE], [23, -14, 3, 0xa08058, BLUE],
    ];
    for (const [x, z, r, col, trim] of clan) {
      const yaw = Math.atan2(-x, -z);
      b.yurt(x, z, r, col, yaw);
      b.at(x, z, yaw, () => {
        b.part('cyl', 'cloth', 0, 1.55, 0, r * 2.06, 0.3, r * 2.06, { color: trim, solid: false, ghost: true });
        b.cone('wood', 0, 2.05 + r * 0.55, 0, 0.45, 0.9, { solid: false });
        b.spot('home', -1, -1, { beds: 1 });
      });
    }
    totem(-22, -6, 5, RED, 1.2); totem(-15, 24, 5.5, OCHRE, 2.4); totem(17, 23, 5, BLUE, -2.5); totem(20, -20, 6, OCHRE, -0.7);
    for (const [x, z] of [[-17, -20], [17, 30]] as const) b.tent(x, z, Math.atan2(-x, -z), 0x6a4a30, 1.1);

    // ================================================================ the heart: one great fire
    b.campfire(-2, 3);
    b.brazier(-2, 3, 1.6, 0xff7020);
    for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.3; b.box('wood', -2 + Math.sin(a) * 4.4, 0, 3 + Math.cos(a) * 4.4, 2.4, 0.45, 0.55, { yaw: a }); b.spot('sit', -2 + Math.sin(a) * 4.4, 3 + Math.cos(a) * 4.4); }
    b.spot('tavern', -2, 8); b.spot('tavern', -6, 3);
    b.shrine(-12, 3, 'The Horn Camp');
    b.well(5, 16);
    // meat racks, hides, the smith's hollow
    for (const [x, z, y] of [[-12, 13, 0.4], [9, -6, -0.8]] as const) b.at(x, z, y, () => { for (const s of [-1.8, 1.8]) b.box('wood', s, 0, 0, 0.18, 2.4, 0.18); b.box('wood', 0, 2.3, 0, 4, 0.14, 0.14, { solid: false }); for (let i = -1; i <= 1; i++) b.box(i ? 'flesh' : 'leather', i * 1.1, 1.0, 0, 0.7, 1.3, 0.12, { color: i ? 0x8a3a2a : 0xa07a50, solid: false }); });
    b.at(14, -8, -0.6, () => {
      b.part('taper', 'darkstone', 0, 0, -1.5, 2, 1.4, 1.8); b.box('glow', 0, 1, -0.6, 1, 0.4, 0.3, { glow: true, color: 0xff5a1a, solid: false }); b.light(0, 2, 0, 0xff6a28, 1, 8);
      b.box('metal', 1.6, 0, 0.3, 0.4, 0.6, 0.4); b.box('metal', 1.6, 0.6, 0.3, 1, 0.25, 0.4, { solid: false });
      b.spot('work', 0, 0.8, { job: 'smith' });
    });
    b.stall(3, -12, 0.2, OCHRE, 'metal'); b.stall(-9, -8, 0.9, RED, 'food'); b.stall(10, 17, -2.4, BLUE, 'cloth');

    // ================================================================ the ring of stones
    b.at(19, 8, 0, () => {
      for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2; if (Math.abs(a - 4.7) < 0.35) continue; b.part('rock', 'stone', Math.sin(a) * 7, -0.3, Math.cos(a) * 7, 1.2, i % 4 === 0 ? 2.2 : 1, 1.1, { yaw: a, color: 0x7a5a48 }); if (i % 4 === 0) b.torch(Math.sin(a) * 7.9, Math.cos(a) * 7.9, 2); }
      b.spot('arena', 0, 0, { name: 'The Quarrel Ring' });
      b.beam('bone', [-2, 0.05, 1], [-0.6, 0.2, 2.2], 0.15);
    });

    // ================================================================ the beasts: hill-backs, gentle unless not
    const hillback = (x: number, z: number, yaw: number, col: number) => b.at(x, z, yaw, () => {
      b.part('rock', 'fur', 0, 1.3, 0, 3.4, 2.6, 5, { color: col, solid: true });
      b.part('rock', 'fur', 0, 3, -0.3, 2.6, 1.3, 3, { color: shade(col, 1.15), solid: false });
      for (const a of [-1.1, 1.1]) for (const c of [-1.5, 1.5]) b.box('fur', a, 0, c, 0.65, 1.8, 0.7, { color: shade(col, 0.75), solid: false });
      b.part('rock', 'fur', 0, 1.6, 3, 1.7, 1.6, 1.9, { color: col, solid: false });
      for (const s of [-1, 1]) { b.beam('bone', [s * 0.6, 2.9, 3.2], [s * 2, 3.4, 3.6], 0.3, { shape: 'taper' }); b.beam('bone', [s * 2, 3.4, 3.6], [s * 1.7, 4.4, 4.4], 0.18, { shape: 'taper' }); }
    });
    hillback(-30, 26, 2.2, 0x6a4a30); hillback(-33, 17, 1.2, 0x8a6a48); hillback(26, -31, -0.6, 0x5a4030);
    b.fence([[-22, 32], [-34, 34], [-41, 22], [-37, 10], [-30, 12]], 1.8, 'palisade');
    b.spot('work', -27, 21, { job: 'herder' }); b.spot('work', -34, 28, { job: 'herder' }); b.spot('work', 30, -28, { job: 'hunter' }); b.spot('work', 34, 4, { job: 'hunter' });
    // a broken chain-wagon, kept on show
    b.cart(27, 30, 2.1, 'cage'); b.part('ring', 'rust', 25.5, 0.02, 31, 0.9, 0.9, 1.5, { pitch: Math.PI / 2, solid: false }); totem(29, 33, 4, RED, 2);
    b.lore(26, 28.5, 'The open wagon', 'An iron barred slave cart from Ushkar with its rear grate wrenched wide outward. Twelve red knots hang along the hinges for rescued kin, none for the drivers.');

    b.npc(-4, -18, { name: 'Ghor Sunback, Drumkeeper', role: 'ruler', color: 0x8a2a14, weapon: 'hammer', lines: ['The Grandmother Drum rests beneath hide wraps, and no clan wakes her skin at a stranger\'s mere request.', 'Sound her hide once and every horned banner within three days\' ride marches into camp, demanding an enemy worthy of their spears.', 'You bring a dyed red thread from the potter inside Ushkar. Then someone loyal still keeps watch behind those sandstone walls.'], quest: 'Bring a red thread from Ushkar, and the Drum will be sounded.' });
    b.npc(3, 6, { name: 'Ummet of the Long Table', role: 'innkeeper', shop: 'general', lines: ['Take a seat by the embers, fill a trencher with roast mutton, and give your name after you\'ve eaten.', 'My eldest son was taken by the chain riders years ago, yet I still lay out his meat portion every night before tossing it to the camp hounds.', 'Old elders say the broken stone colossus northwest of the sands once taught our smiths; younger hunters swear our ancestors brought it down.'] });
    b.npc(13, -5, { name: 'Bruk Threehorn', role: 'smith', shop: 'smith', weapon: 'axe', lines: ['That third horn on my brow is carved elk bone pinned with brass rivets, so keep your questions to steel.', 'Captured Ushkar shackles melt down cleanly into broad spearheads that hold an edge through heavy hide.'] });
    b.npc(21, 12, { name: 'Sessa Ninefights', role: 'guard', race: 'gorrak', weapon: 'spear', lines: ['Step inside the stone ring whenever you\'re ready to test your guard. I keep no hurry.', 'Vasha outfought every spear in the camp before the slavers netted her. Pull her alive out of that fighting pit in Ushkar and I owe you a sworn debt.'], quest: 'Defeat her in the stone ring.' });
    b.npc(-28, 16, { name: 'Little Orm', role: 'herder', race: 'fenling', lines: ['My clan raised me from a hatchling, so I count as the smallest horned herder on the plains.', 'That big bull hillback by the fence is named Pudding, and he kicks anyone who reaches near his flanks.'] });
    b.spot('gate', 11, -38); b.spot('guard', 7, -36); b.spot('guard', -20, 33); b.spot('patrol', 0, 14); b.spot('patrol', -12, -14); b.spot('patrol', 18, -8);
    b.grove(['dead', 'cactus'], 36, -16, 6, 6); b.grove(['bush', 'dead'], -36, -12, 6, 7);
  },
});
