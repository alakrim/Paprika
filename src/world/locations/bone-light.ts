import { defineLocation } from '../location';
import { hut } from '../../wilds/hut';
import { lanes } from '../../wilds/mouth';

// A lighthouse made of the bones of something, forty miles from the sea. It is lit for the ash-falls, when nobody can see their feet.
export default defineLocation({
  id: 'bone-light',
  tagline: 'A rib tower raised above the ash plain to guide travelers when the sky turns black.',
  terrain(t) { t.flatten(0, 0, 27, 0, 8); t.hill(0, -5, 14, 2.5); lanes(t, 'bone-light', ['cinderfast'], 2.8); t.paint(0, -4, 13, 'bone', 0.6); },
  build(b) {
    const y = b.g(0, -5) - 0.2;
    b.cyl('darkstone', 0, y - 1, -5, 6.2, 1.6, { walk: true });
    // ribs, stacked in rings, narrowing
    for (let k = 0; k < 6; k++) { const h = y + 0.6 + k * 3.1, R = 4.6 - k * 0.55; for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283 + k * 0.39; b.beam('bone', [Math.sin(a) * R, h, -5 + Math.cos(a) * R], [Math.sin(a + 0.2) * (R - 0.55), h + 3.2, -5 + Math.cos(a + 0.2) * (R - 0.55)], 0.55 - k * 0.05, { shape: 'taper', solid: k === 0 }); }
      b.part('ring', 'bone', 0, h + 3, -5, (R - 0.4) * 2.1, 0.35, (R - 0.4) * 2.1, { solid: false, color: 0xb8ac90 }); }
    const top = y + 19.3;
    b.cyl('darkwood', 0, top, -5, 2, 0.4, { ghost: true }); for (let i = 0; i < 6; i++) b.box('bone', Math.sin(i * 1.047) * 1.6, top + 0.4, -5 + Math.cos(i * 1.047) * 1.6, 0.22, 2.4, 0.22, { solid: false });
    b.sphere('glow', 0, top + 1.5, -5, 0.95, { glow: true, color: 0xffc060, solid: false }); b.light(0, top + 1.6, -5, 0xffb050, 2.6, 34, { flicker: 0.12 }); b.light(0, 4, -5, 0xffa040, 1, 12, { flicker: 0.3 });
    // the skull it did not fit
    b.at(11, 6, -0.6, () => { b.dome('bone', 0, -0.4, 0, 2.6, 2.4); b.part('taper', 'bone', 0, -0.3, 2.8, 2.6, 1.3, 3.2, {}); for (const s of [-1, 1]) { b.sphere('void', s * 1.1, 1.1, 2.1, 0.55, { solid: false }); b.beam('bone', [s * 1.6, 1.8, -0.6], [s * 4.4, 4.6, -1.8], 0.6, { shape: 'cone' }); for (let i = 0; i < 4; i++) b.part('cone', 'bone', s * (1.1 - i * 0.12), -0.1, 2.4 + i * 0.6, 0.25, 0.6, 0.25, { solid: false }); } });
    for (let i = 0; i < 7; i++) { const x = -16 + i * 1.2, z = 2 + i * 3.1; for (const s of [-1, 1]) b.beam('bone', [x + s * 3.4, -0.4, z], [x + s * 1.2, 3.2 - i * 0.2, z], 0.35, { shape: 'taper', solid: true }); }
    hut(b, { x: -12, z: -12, yaw: 0.8, w: 5.5, d: 4.5, wall: 'darkstone', color: 0x4a4648, roof: 'bone', beds: 2, chimney: true });
    b.npc(-6, -1, { name: 'Lampwright Osk', role: 'priest', race: 'ashen', lines: ['I cannot name the creature that left these bones. I only know a single jar of its marrow burns steady from dusk until dawn.', 'Whenever the mountain vents ash, carters stumble in by the dozen with grey grit packed under their eyelids.', 'The lantern demands fresh oil before nightfall, and I take my supper only after the wick catches.', 'Earlier hands lashed the ribs into a tower. My duty is simply to keep the upper bowl lit and gather what marrow remains.'] });
    b.shelf(-7, -9, 0.8); for (let i = 0; i < 6; i++) b.part('taper', 'glass', -8 + i * 0.5, 0, -7.6, 0.4, 0.7, 0.4, { night: true, color: 0xffb040 }); b.barrel(-5, -11);
    b.campfire(-4, 9); b.bench(-4, 10.8, Math.PI); b.spot('sit', -4, 10.6); b.shrine(7, -15, 'The Bone Light');
    b.chest(12.5, 2.4, 4, { hidden: true }); b.lore(9, 9, 'Painted inside the jaw', 'It did not collapse by accident. It dragged itself onto this rise and laid its chin toward the mountain.');
    b.lore(3.4, -1.4, 'The lamp book', 'Night 1108. Heavy ash blowing from the northeast. Two carters, one child, and a pack goat reached the light before dark, and the goat refused to cross back outside.');
    for (let i = 0; i < 18; i++) { const a = i * 2.4; b.rock(Math.sin(a) * (20 + (i % 3) * 3), Math.cos(a) * (20 + (i % 3) * 3), 0.5 + (i % 4) * 0.25, 'darkstone'); }
    b.grove('dead', -22, 14, 6, 6, 0.6, 1.1); b.grove('dead', 20, -20, 6, 5, 0.6, 1);
  },
});
