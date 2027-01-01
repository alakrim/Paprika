import { defineLocation } from '../location';
import { hut } from '../../wilds/hut';
import { lanes } from '../../wilds/mouth';

// Where the herds are sold, three days a season. The rest of the year it is posts, and wind in the posts.
export default defineLocation({
  id: 'drovers-stance',
  tagline: 'Empty cattle pens and an auctioneer\'s watchtower standing quiet between seasonal fairs.',
  terrain(t) {
    t.flatten(0, 0, 36, 0, 10);
    lanes(t, 'drovers-stance', ['brackenford', 'gullhook'], 4.5);
    t.paint(0, 0, 14, 'dirt', 0.2); t.paint(-18, -8, 13, 'mud', 0.6); t.paint(18, 10, 12, 'dirt', 0.6);
  },
  build(b) {
    // the auctioneer's high chair, seen from a mile off
    for (const [x, z] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]] as const) b.beam('wood', [x * 1.5, 0, z * 1.5], [x * 0.7, 7.4, z * 0.7], 0.32, { solid: true });
    for (const h of [2.5, 4.9]) for (const s of [-1, 1]) { const k = 2.4 - h * 0.17; b.beam('wood', [-k, h, s * k], [k, h, s * k], 0.16); b.beam('wood', [s * k, h, -k], [s * k, h, k], 0.16); }
    b.box('plank', 0, 7.3, 0, 3.4, 0.22, 3.4, { solid: false }); for (const s of [-1.6, 1.6]) { b.box('plank', s, 7.5, 0, 0.1, 1, 3.3, { solid: false }); b.box('plank', 0, 7.5, s, 3.3, 1, 0.1, { solid: false }); }
    for (const [x, z] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]] as const) b.box('wood', x, 7.5, z, 0.14, 2.6, 0.14, { solid: false });
    b.part('pyramid', 'thatch', 0, 10.1, 0, 4.4, 2, 4.4, { solid: false }); b.box('metal', 0, 12, 0, 0.1, 1.8, 0.1, { solid: false }); b.cloth(0.75, 12.6, 0, 1.4, 1, 0xc8a050);
    b.box('metal', 0, 8.6, 1.9, 0.7, 0.8, 0.7, { color: 0x8a7434, solid: false });
    b.lore(2.8, 2.8, 'Carved up the leg of the high chair', 'Cattle tallies notched by year: ox, ox, ox, then one winter marked simply wolves, followed the next spring by ox again.');
    // the pens
    const pen = (x: number, z: number, w: number, d: number, yaw: number) => b.at(x, z, yaw, () => { b.fence([[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [1.4, d / 2]], 1.25); b.fence([[-1.4, d / 2], [-w / 2, d / 2], [-w / 2, -d / 2]], 1.25); b.box('wood', 0, 0, -d / 2 + 1, 2.4, 0.55, 0.7); });
    pen(-18, -12, 12, 10, 0.15); pen(-22, 2, 10, 9, -0.1); pen(-4, -22, 11, 9, 0); pen(10, -20, 10, 10, -0.2);
    // the ale house that is shut, the judges' stand, the rest
    hut(b, { x: 20, z: -6, yaw: -1.9, w: 9, d: 6, h: 3, wall: 'stone', color: 0x7a7264, roof: 'slate', lit: false, chimney: false });
    b.lore(17, -4, 'Painted on the shutter', 'Closed until fair day. No exceptions for travelers, and none for kin.');
    b.deck(16, 14, 8, 5, 1.1, { yaw: -0.4, rail: false }); b.stairs(13.5, 17.6, Math.PI - 0.4, 2, 2, 1.1, 'plank');
    b.spot('stage', 16, 14, {}, 1.1);
    for (const [x, z, c] of [[4, 17, 0x8a2f2a], [-2, 22, 0x2f6478]] as const) { b.box('wood', x - 1.4, 0, z, 0.14, 2.6, 0.14); b.box('wood', x + 1.4, 0, z, 0.14, 2.6, 0.14); b.box('wood', x, 2.5, z, 3, 0.14, 0.14, { solid: false }); b.cloth(x, 1.7, z, 2.6, 0.8, c); }
    b.well(7, 7); b.shrine(-7, 9, "Drovers' Stance"); b.campfire(9, -7); b.bench(9, -5, Math.PI); b.bench(11.5, -8, -1.2); b.spot('sit', 9, -5);
    b.cart(24, 6, 2.2, 'empty'); b.cart(-30, -12, 0.2, 'hay'); b.table(10, 11); b.table(12.6, 9);
    b.lamp(5, -3, 0xffa850, 3); b.lamp(-10, 5, 0xffa850, 3);
    b.npc(9, -4, { name: 'Nan Threave', role: 'herder', lines: ['The cattle fair only runs three days a season, so I spend the rest of the year patching rails and shooing jackdaws off the roof.', 'When the pens fill with drovers and shouting auctioneers, you can\'t hear yourself tally copper.', 'Herds sometimes trot in with a wolf pack pacing three ridges behind them, waiting for a lame calf to stray.', 'Folk say a wrecked ship sits in a field northeast of here. I haven\'t walked up to see it, though two lads who did came back pale and silent.'] });
    b.chest(21, -11.5, 3, { hidden: true }); b.lore(-4, -26, 'Scratched inside the far pen', 'Buried under the trough behind the alehouse. Card winnings, so breathe not a word to my wife.');
    b.tree('oak', 30, 18, 1.8); b.tree('oak', -28, 22, 1.5); b.grove(['oak', 'bush'], -32, -26, 7, 6); b.grove('bush', 30, -28, 6, 6, 0.6, 1); b.rocks(-33, 14, 4, 5, 0.5, 1.2);
    b.lair(-36, 30, 'deer', 3, { radius: 6 });
  },
});
