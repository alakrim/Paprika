import { defineLocation } from '../location';
import { lanes } from '../../wilds/mouth';

// A village that burned. Two families still argue about whose it is, from two tents that face away from each other.
export default defineLocation({
  id: 'emberly',
  tagline: 'Seven blackened chimneys rising out of ash, disputed from two tents pitched back to back.',
  terrain(t) {
    t.flatten(0, 0, 24, 0, 8);
    lanes(t, 'emberly', ['old-vael'], 3);
    t.paint(0, 0, 17, 'ash', 0.6); t.paint(-4, -3, 7, 'dirt', 0.5); t.paint(20, 14, 7, 'farm', 0.3);
  },
  build(b) {
    const chimney = (x: number, z: number, h: number, yaw: number) => b.at(x, z, yaw, () => {
      b.box('brick', 0, 0, 0, 1.5, h, 1.2, { color: 0x5a3a30 }); b.box('darkstone', 0, h, 0, 1.7, 0.25, 1.4, { solid: false }); b.box('void', 0, 0, 0.55, 0.8, 0.9, 0.2);
      b.ruin(0.5, 3, 0, 5.5 + (h % 2), 5, 1.4, 'darkstone', 0x2e2826);
      for (let i = 0; i < 3; i++) b.beam('char', [-2 + i * 1.6, 0.2, 1 + i], [-0.5 + i, 1.2 + i * 0.5, 4.5 - i], 0.22);
    });
    chimney(-13, -11, 4.6, 0.3); chimney(2, -15, 5.4, -0.1); chimney(14, -8, 3.6, -0.7); chimney(-17, 4, 3.9, 1.3); chimney(9, 9, 2.9, 2.6); chimney(-6, 13, 4.2, 3.3); chimney(17, 3, 3, -1.6);
    b.well(0, 0);
    // the boundary each of them has put back where it should be
    b.fence([[-1, 2.5], [-2, 10], [-1, 22]], 1); b.fence([[1, -2.5], [3, -9], [9, -19]], 1);
    b.tent(-10, 19, 2.4, 0x6a3a30); b.campfire(-9, 15); b.sacks(-13, 17); b.banner(-7, 21, 0x8a2f2a, 3.6);
    b.tent(19, -15, -0.7, 0x2f5878); b.campfire(16, -12); b.crate(21, -12); b.banner(15, -17, 0x2f5878, 3.6);
    b.npc(-8, 17, { name: 'Hesta Brannock', role: 'farmer', faction: 'free', lines: ['That stone well belongs to our holding. My grandmother dropped her copper ladle straight down it sixty years ago.', 'Fenwick likes to claim the roof sparks blew from our chimney. Fenwick wasn\'t even home that night; he was drinking cider at the cattle fair.', 'I\'m staying right here on my threshold until Fenwick packs his tent and leaves for whatever parish will take him.'] });
    b.npc(16, -10, { name: 'Fenwick Oru', role: 'artisan', faction: 'free', lines: ['Our hearth carried the glazed blue brick on the chimney breast. Dig that brick out of the rubble and the whole survey swings to my side.', 'Hesta shifts her boundary rails six inches east whenever the moon is dark.', 'Someone with timber and mortar will rebuild this crossroad before autumn, and I mean for my own kin to hold the deed.'] });
    b.spot('sit', -10, 15); b.spot('sit', 15, -13);
    b.chest(2.6, -13.4, 3, { hidden: true }); b.lore(3.6, -14, 'In the tall chimney, behind a loose brick', 'A glazed blue brick wrapped inside a charred apron, hiding a tally of who owed whom a laying hen. Neither family gains an acre from it.');
    b.lore(-14, -9.6, 'Scorched doorpost', 'Wind carried sparks from the wheat stubble while gusts shifted twice before midnight. One survivor swore it started north, then reversed her tale when the bailiff asked again.');
    for (let i = 0; i < 6; i++) b.grave(-20 + i * 1.8, -18 + (i % 2), 0.1 * i - 0.2);
    for (let i = 0; i < 14; i++) b.tree('dead', Math.cos(i * 2.4) * (19 + (i % 4) * 3), Math.sin(i * 2.4) * (19 + (i % 4) * 3), 0.7 + (i % 3) * 0.2);
    b.grove('bush', 6, 3, 7, 6, 0.4, 0.8); b.grove(['birch', 'bush'], 24, 18, 6, 7, 0.6, 1);
    b.crops(20, 14, 7, 6, 0.4, 'cabbage');
  },
});
