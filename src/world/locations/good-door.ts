import { defineLocation } from '../location';

// A hermit with no walls to speak of and a very good door.
export default defineLocation({
  id: 'good-door',
  tagline: 'An oak door hung neatly in a whitewashed lintel, standing alone on the grass with a canvas lean to behind it.',
  terrain(t) { t.flatten(0, 0, 11, 0, 5); t.hill(0, -13, 9, 4); t.paint(0, 2, 6, 'dirt', 0.5); },
  build(b) {
    // the door, in its frame, in the middle of the grass
    b.box('whitestone', 0, -0.1, 0, 3.4, 0.25, 1.4, { walk: true });
    for (const x of [-1.25, 1.25]) { b.box('darkwood', x, 0, 0, 0.42, 3.5, 0.55, { color: 0x2e2018 }); b.box('gold', x, 3.5, 0, 0.55, 0.18, 0.66, { solid: false }); }
    b.box('darkwood', 0, 3.35, 0, 2.9, 0.4, 0.55, { color: 0x2e2018 }); b.part('gable', 'darkwood', 0, 3.75, 0, 3.3, 0.9, 0.7, { solid: false });
    b.box('wood', 0, 0.05, 0, 2.1, 3.25, 0.2, { color: 0x8a2a20 });
    for (const y of [0.45, 1.75]) for (const x of [-0.5, 0.5]) b.box('wood', x, y, 0.13, 0.75, 1.05, 0.08, { color: 0xa83a2a, solid: false });
    b.sphere('gold', 0.72, 1.5, 0.22, 0.11, { solid: false }); b.box('gold', -0.0, 2.95, 0.14, 0.5, 0.18, 0.05, { solid: false });
    b.box('glass', 0, 2.95, -0.14, 0.9, 0.3, 0.05, { night: true, color: 0xffc060, solid: false }); b.light(0, 3, 1, 0xffb060, 0.9, 9, { night: true, flicker: 0.1 });
    b.lamp(2.6, 1.6, 0xffb060, 2.2);
    // behind it: everything else he owns, under a sail
    b.cloth(-6.5, 1.8, -4, 4.4, 0.8, 0x6a6a58); for (const [x, z] of [[-8.6, -4], [-4.4, -4], [-8.6, -7], [-4.4, -7]] as const) b.box('wood', x, 0, z, 0.14, 2.3, 0.14);
    b.box('cloth', -6.5, 2.35, -5.5, 4.6, 0.1, 3.4, { color: 0x6a6a58, solid: false, pitch: 0.06 });
    b.bed(-7.6, -5.5); b.shelf(-5.2, -6.4, 0, true); b.campfire(-2.5, -5); b.table(4, -4); b.bench(4, -2.8, Math.PI);
    b.crops(6.5, 4, 4, 4, 0.2, 'cabbage'); b.barrel(-4, -7.5);
    b.npc(-3, -3, { name: 'Ysolt the Indoors', role: 'scribe', lines: ['You walked straight around the jamb again. Every traveler skirts the frame instead of lifting the latch as custom requires.', 'When I first set out to build a study in the woods, I began with proper threshold carpentry and have not yet settled on the walls.', 'Always rap twice on the oak panel before speaking. The courtesy honors the threshold rather than the builder.', 'The standing ruins east of Korrhold suffer from the opposite error, raising thick walls with no proper entry to welcome a guest.'] });
    b.chest(0.1, -13, 4, { hidden: true }); b.box('darkwood', 0, b.g(0, -11), -11.2, 0.9, 1.2, 0.18, { color: 0x2e2018 }); b.sphere('gold', 0.3, b.g(0, -11) + 0.6, -11.05, 0.07, { solid: false });
    b.lore(0.9, -10.6, 'A very small door in the bank', 'Built from spare oak offcuts that would have gone to waste in the woodpile.');
    b.lore(-1.8, 1, 'On the step', 'Brush the mud from your soles before stepping across the sill.');
    b.grove(['pine', 'oak'], -13, 3, 5, 6, 0.9, 1.4); b.grove(['pine', 'birch'], 13, -8, 5, 6); b.grove(['pine'], 0, -17, 5, 5); b.grove(['oak', 'bush'], 11, 11, 5, 5); b.grove('bush', -8, 10, 5, 4);
  },
});
