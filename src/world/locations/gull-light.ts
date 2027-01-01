import { shade } from '../builder';
import { defineLocation } from '../location';

// A rock in the southern sea with one tower on it. The lamp is lit every night. The keeper's grave,
// behind the cottage, has a date on it that was forty years ago.

const WL = -5; // sea level relative to base
const TX = 6, TZ = -10;

export default defineLocation({
  id: 'gull-light',
  tagline: 'A striped stone beacon on a jagged reef whose warning lantern burns through every squall.',

  terrain(t) {
    t.sculpt(0, 0, 62, (x, z, h, d) => {
      const a = Math.atan2(x, z), edge = 29 + Math.sin(a * 3 + 1) * 4 + Math.sin(a * 7) * 2;
      return d < edge ? 0 : d < edge + 5 ? 0 + (WL - 0.6) * ((d - edge) / 5) : Math.min(h, WL - 1 - Math.min(5, (d - edge - 5) * 0.25));
    });
    t.hill(TX, TZ, 17, 4.5, 0.7);
    t.flatten(TX, TZ, 7, 4.5, 3);
    // the landing beach
    t.sculpt(-6, 34, 13, (_x, _z, h, d) => (h < 0 ? Math.max(h, WL + 1.8 - d * 0.28) : h - (h - Math.max(WL + 1.8 - d * 0.28, h * 0.2)) * Math.max(0, 1 - d / 13)));
    t.paintFn(0, 0, 46, (x, z) => { const h = t.h(x, z); return h < WL + 1.2 ? 'gravel' : h < -0.8 ? 'rock' : t.rng.chance(0.18) ? 'rock' : 'grass'; });
    t.road([[-6, 28], [-7, 18], [-10, 8], [-4, 0], [2, -3], [TX, TZ + 6]], 2.2, 'path', false);
  },

  build(b) {
    // ================================================================ the Light
    const G = 4.5;
    b.at(TX, TZ, 0, () => {
      let y = -0.4;
      for (let i = 0; i < 6; i++) {
        const r = 4.2 - i * 0.34, h = 3.5;
        b.cyl('plaster', 0, y, 0, r, h, { color: i % 2 ? 0xa83028 : 0xe8e0d0 });
        if (i % 2) b.box('glow', 0, y + 1.4, r - 0.05, 0.5, 0.8, 0.2, { night: true, color: 0xffc060, ghost: true });
        y += h;
      }
      b.cyl('darkstone', 0, y, 0, 3.4, 0.5, { walk: true, solid: false }); // gallery floor
      const top = y + 0.5;
      for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; b.box('metal', Math.sin(a) * 3.2, top, Math.cos(a) * 3.2, 0.1, 1, 0.1, { solid: false, color: 0x202428 }); if (i % 2 === 0) b.box('metal', Math.sin(a) * 1.9, top, Math.cos(a) * 1.9, 0.2, 3, 0.2, { solid: false, color: 0x30343a }); }
      b.part('ring', 'metal', 0, top + 1, -3.2, 6.4, 6.4, 1.2, { pitch: Math.PI / 2, color: 0x202428, solid: false });
      const lamp = b.sphere('glow', 0, top + 0.6, 0, 1.3, { night: true, color: 0xffe8a0, solid: false });
      b.light(0, top + 1.6, 0, 0xffe090, 2.6, 46, { night: true, part: lamp });
      b.cone('slate', 0, top + 3, 0, 2.6, 2.8, { color: 0x6a2420, solid: false });
      b.sphere('gold', 0, top + 5.7, 0, 0.4, { solid: false });
      b.lore(1.2, 4.9, 'The door of the light', 'Thick whitewash layered over older paint, though deep letters still show through: never unbar the oak door if knuckles tap from the sea side.');
    }, G);
    // the outside stair, winding up round the tower: climb it
    const steps = 44;
    for (let i = 0; i < steps; i++) {
      const u = i / steps, a = 0.2 + u * Math.PI * 3.6, r = 4.2 - u * 1.75 + 0.75;
      const x = TX + Math.sin(a) * r, z = TZ + Math.cos(a) * r, y = G + (i + 1) * (20.95 / steps);
      b.box('plank', x, y - 0.22, z, 1.7, 0.22, 1.45, { yaw: a, walk: true, solid: false, color: i % 2 ? 0x6a4a30 : 0x5a3e28 });
      if (i % 3 === 0) b.box('wood', TX + Math.sin(a) * (r + 0.75), y, TZ + Math.cos(a) * (r + 0.75), 0.12, 0.9, 0.12, { solid: false });
    }
    b.chest(TX - 2.4, TZ - 0.4, 4, { hidden: true, y: G + 21.3 });
    b.spot('lore', TX + 2.2, TZ + 1, { title: 'The lamp room', text: 'No oil tank feeds the burner; inside the glass lens, a pale flame turns slowly like a sleeper under linen. Beside it lies forty years of logbook entries in a single hand, ending with one line: relief still overdue, eyes heavy, dare not bank the wick.' }, G + 21.3);

    // ---------------- the keeper's cottage, garden and grave
    b.house({ x: -10, z: -8, yaw: 0.7, w: 7, d: 6, use: 'home', wall: 'cobble', roof: 'gable', roofMat: 'slate', roofColor: 0x3a4a5a, roofH: 3, lit: 0xffb050 });
    b.well(-4, -15);
    b.fence([[-20, -14], [-14, -19], [-6, -20], [-4, -18]], 0.9, 'rail');
    b.crops(-12, -16.5, 6, 3.4, 0.4, 'cabbage');
    b.grave(-18, -5, 1);
    b.lore(-17, -4, 'The grave behind the cottage', 'Elias Marroway, Keeper, faithful to his watch. The sod above the headstone has been heaved upward from below.');
    b.spot('work', -12, -13, { job: 'herder' });
    b.npc(-5, -3, { name: 'Elias Marroway, the Keeper', role: 'keeper', color: 0x4a6a6a, shop: 'general', lines: ['I meant to boil turnip broth for supper back in the spring, yet the tide keeps shifting my count of the weeks.', 'You moored a skiff on the shingle. Look back toward the stern and make certain nothing swam behind your oars.', 'A pale lady paid me in silver years ago to keep this glass burning so a lost sailor could steer home. I doubt she foresaw forty winters of watch.', 'My strongbox rests under the lantern floor, though my knees stiffen whenever I try to climb past the sixth iron landing.'], quest: 'Relieve the keeper: find what he is keeping watch against.' });
    b.shrine(-2, 4, 'Gull Light');

    // ---------------- the landing, and the ships that did not heed
    b.deck(-6, 40, 3, 12, WL + 0.6, { posts: 4 });
    b.boat(-9.5, 42, 0.15, 1, undefined, WL + 0.3);
    b.spot('dock', -6, 45, {}, WL + 0.6);
    b.lamp(-4.5, 33.5, 0xffc070);
    // a great wreck impaled on the western reef
    b.ship(-41, 6, 2.5, 0x3a3a40, WL - 1.3, 1.1);
    for (const [x, z, s] of [[-37, 2, 5], [-44, 12, 4], [-35, 11, 3]] as const) b.part('rock', 'darkstone', x, WL - 2, z, s, s * 1.2, s, { color: 0x3a3a40 });
    // the bow half of another, on the east shore
    b.at(28, 14, -2.2, () => {
      b.box('darkwood', 0, -2.6, 0, 5, 3, 9, { roll: 0.3, pitch: -0.12, color: 0x3a2a1c });
      for (let i = 0; i < 4; i++) for (const s of [-1, 1]) b.beam('wood', [s * 0.6, -1, -5 - i * 1.5], [s * (3 - i * 0.3), 2.2 - i * 0.3, -5 - i * 1.5], 0.35, { color: 0x4a3626 });
      b.beam('wood', [0, 0, 4], [-1.5, 5, 9], 0.4); b.beam('wood', [0.6, 0, 0], [5, 8, -1], 0.35);
      b.cloth(2.6, 2.4, -0.4, 2.6, 3, 0x8a8a7a);
    }, -0.6);
    b.chest(27, 9, 3, { hidden: true });
    b.cart(22, 18, 1.2, 'empty'); b.barrel(23, 10); b.barrel(24.5, 11); b.crate(21, 12, 1); b.sacks(20, 8);
    // wreck-mast graveyard standing in the shallows
    for (const [x, z, h, l] of [[30, -26, 9, 0.3], [38, -10, 6, -0.4], [14, 42, 7, 0.25], [-24, -36, 8, -0.2], [20, -38, 5, 0.5]] as const) { b.beam('wood', [x, WL - 2, z], [x + l * h, WL + h, z], 0.35, { color: 0x3a3028 }); b.beam('wood', [x + l * h * 0.7 - 1.6, WL + h * 0.72, z], [x + l * h * 0.7 + 1.6, WL + h * 0.66, z], 0.2); }
    // sea stacks and surf rocks
    for (let i = 0; i < 26; i++) { const a = i * 0.71 + 0.4, d = 33 + (i % 5) * 2.4, x = Math.sin(a) * d, z = Math.cos(a) * d; if (z > 26 && Math.abs(x + 6) < 9) continue; const s = 1.4 + (i % 4) * 0.8; b.part('rock', 'darkstone', x, WL - 1, z, s * 1.3, s * (i % 7 === 0 ? 4 : 1.4), s, { color: shade(0x54565c, 0.85 + (i % 3) * 0.12), yaw: a }); }
    // the sea cave under the north cliff: a sand shelf and one knock-worn door leading nowhere
    b.box('stone', 6, -5.6, -31, 7, 1.4, 4, { walk: true, color: 0x6a6a66 });
    b.box('darkwood', 6, -4.2, -29.4, 1.8, 2.8, 0.25, { color: 0x2a1c12 });
    b.lore(8, -31.4, 'The sea side door', 'A heavy plank door wedged into the cliff face and crusted with barnacles, barred tightly from this dry shelf. Fresh seawater drips along the hinges where something has battered the lower panels raw.');
    b.sphere('glow', 6, -3, -29.2, 0.14, { night: true, color: 0x50ffb0, solid: false });
    b.light(6, -3, -30.4, 0x40e0a0, 0.9, 9, { night: true, flicker: 0.6 });
    b.lair(24, -16, 'wisp', 2, { level: 9 });
    b.grove(['bush', 'pine'], 18, 2, 5, 4, 0.6, 0.9); b.grove(['dead', 'bush'], -20, 8, 6, 5, 0.6, 1);
    b.spot('work', -8, 38, { job: 'fisher' }); b.spot('patrol', -4, 12); b.spot('patrol', 12, 4);
  },
});
