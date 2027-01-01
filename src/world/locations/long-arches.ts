import { defineLocation } from '../location';

// An aqueduct meant to bring mountain water to the capital. It gets most of the way through this field.
export default defineLocation({
  id: 'long-arches',
  tagline: 'Six finished sandstone aqueduct piers halting midair above dry pasture, scaffolded for water that never arrived.',
  terrain(t) { t.flatten(0, 0, 38, 0, 10); t.paint(-18, 7, 14, 'drygrass', 0.5); t.paint(22, -4, 9, 'dirt', 0.6); },
  build(b) {
    b.at(0, 0, -0.32, () => {
      // eight piers, six arches, and then the sky
      for (let i = 0; i < 9; i++) {
        const x = -34 + i * 8, h = i < 7 ? 11 : i === 7 ? 7.2 : 3.4;
        b.box('sandstone', x, -0.5, 0, 2.6, 1.4, 4, { color: 0x8a7a60 }); b.box('sandstone', x, 0.8, 0, 2, h - 0.8, 3, { color: i % 3 ? 0xa89068 : 0x988260 });
        b.box('whitestone', x, h * 0.72, 0, 2.5, 0.35, 3.5, { solid: false });
        if (i < 6) { for (let k = 0; k < 9; k++) { const a = (k / 8) * Math.PI; b.box('sandstone', x + 4 - Math.cos(a) * 3.2, 7.4 + Math.sin(a) * 3.1, 0, 1.35, 0.8, 2.7, { roll: Math.PI / 2 - a, color: 0xb09870, solid: false }); } b.box('sandstone', x + 4, 11, 0, 8.2, 0.9, 3.2, { color: 0xa89068, solid: false }); for (const z of [-1.4, 1.4]) b.box('sandstone', x + 4, 11.9, z, 8.2, 0.7, 0.45, { color: 0x988260, solid: false }); }
      }
      for (let k = 0; k < 4; k++) { const a = (k / 8) * Math.PI; b.box('sandstone', 18 - Math.cos(a) * 3.2, 7.4 + Math.sin(a) * 3.1, 0, 1.35, 0.8, 2.7, { roll: Math.PI / 2 - a, color: 0xb09870, solid: false }); }
      // the scaffold nobody took down
      for (const x of [19, 22.4]) for (const z of [-2.6, 2.6]) b.box('wood', x, 0, z, 0.22, 9, 0.22);
      for (const h of [3.2, 6.4]) { b.box('plank', 20.7, h, 2.4, 3.8, 0.14, 1.2, { solid: false, walk: true }); b.beam('wood', [19, h - 3, 2.6], [22.4, h, 2.6], 0.12); }
      b.cyl('wood', 25, 0, 4, 1.3, 0.5); b.beam('wood', [25, 0.4, 4], [23, 9.6, 1], 0.24); b.beam('rope', [23, 9.6, 1], [23, 4.4, 1], 0.06); b.box('sandstone', 23, 3.4, 1, 1.4, 1, 1.4, { solid: false });
      for (let i = 0; i < 10; i++) b.box('sandstone', 25 + (i % 4) * 1.5, (i >= 8 ? 0.8 : 0), -5 - Math.floor((i % 8) / 4) * 1.6, 1.4, 0.8, 1.2, { color: 0xb09870, yaw: i * 0.07 });
      // living under the third arch
      b.tent(-14, 0.4, 1.57, 0x6a5a48, 0.9); b.campfire(-12, 5); b.sacks(-11, -1); b.spot('sit', -12, 6.6); b.bench(-12, 6.8, Math.PI);
      for (let x = -10.6; x < -3; x += 1.4) b.cloth(x, 2.4, 0, 1, 1, [0x8a2f2a, 0x4a5a6a, 0xc8b898][Math.abs(Math.round(x)) % 3]); b.beam('rope', [-13, 3.5, 0], [-3, 3.5, 0], 0.05);
      b.chest(-2, 0, 3, { y: 11.95 }); b.spot('lore', -1, 0, { title: 'In the dry channel', text: 'A dented tin cup resting along the dry mortar bed where mountain water was meant to flow. Two names are scratched across the base, one large and one smaller beneath it.' }, 11.9);
      // the way up is the fallen end
      for (let i = 0; i < 30; i++) { const u = i / 29; b.box('sandstone', -46.5 + u * 11.5, u * 11.6 - 0.35, 0, 0.8, 0.4, 2.2, { walk: true, solid: false, color: 0x8a7a60 }); if (i % 6 === 3) b.box('wood', -46.5 + u * 11.5, 0, 0, 0.3, u * 11.6 - 0.2, 0.3); }
      b.box('sandstone', -34.4, 11.55, 0, 2.4, 0.35, 2.6, { walk: true, solid: false });
    });
    b.npc(-9, 7, { name: 'Clerk of Works Abel', role: 'scribe', lines: ['I remain the appointed Clerk of Works for the Northern Aqueduct. My royal warrant has neither been rescinded nor funded since the treasury closed.', 'Three spans remain across this meadow before we reach the foothills, the mountain siphon, and finally the reservoir.', 'My predecessor keyed the sixth sandstone arch with his own plumb bob, set down his trowel, and never stood back up.', 'Should any inspector from the capital inquire, report that masonry progress remains strictly on schedule under the revised crown estimate.'] });
    b.lore(14, 8, 'The foundation stone', 'Begun in hope. A dressed stone blank waits below for the completion date, kept scraped clean of lichen by careful hands.');
    b.chest(27, -10, 2, { hidden: true }); b.lamp(-16, 7, 0xffa850, 2.6); b.lamp(21, 8, 0xffa850, 2.6); b.cart(30, 6, 0.6, 'empty'); b.rocks(33, -2, 4, 7, 0.5, 1.4, 'sandstone');
    b.grove(['oak', 'bush'], -26, -24, 9, 10); b.grove(['birch', 'bush'], 16, 28, 8, 9); b.grove('bush', 4, -26, 8, 8, 0.5, 1);
    b.lair(30, 30, 'deer', 3, { radius: 6 });
  },
});
