import { shade } from '../builder';
import { defineCave } from '../location';

// Under Ushkar's ziggurat is the one they built it to cover. Sand pours from the joints without
// ever filling the halls, the beetles are gold, and the thing at the bottom is fed.

const SAND = 0xb08850, DARK = 0x6a5030, GOLD = 0xd8a030;

export default defineCave({
  id: 'ziggurat',
  tagline: 'Sand spills upward through the cracked paving of a sunken vault built to keep what sleeps below from rising.',
  size: 160,
  wallH: 6,
  mood: { ambient: 0x544430, ambientPower: 1, fog: 0x120c05, fogDensity: 0.015, music: 'cave' },

  terrain(t) {
    t.carveRect(0, 61, 14, 14, 0, 'flagstone');                      // the breach
    t.carveRect(0, 46, 6, 18, 0, 'flagstone');
    t.carveRect(0, 26, 30, 22, 0, 'flagstone');                      // hall of bearers
    t.carveRect(-24, 26, 20, 5, 0, 'flagstone');
    t.carve(-42, 22, 13, 0, 'sand', 0.3);                            // drowned-in-sand hall
    t.tunnel([[-42, 10], [-38, -6], [-42, -20]], 4.4, 0, 0, 'sand');
    t.carveRect(-40, -30, 20, 18, 0, 'sand');                        // the diggers
    t.carveRect(24, 26, 20, 5, 0, 'flagstone');
    t.carveRect(42, 24, 18, 22, 0, 'flagstone');                     // scarab library
    t.carveRect(42, 4, 6, 20, 0, 'flagstone');
    t.carveRect(40, -16, 22, 20, 0, 'flagstone');                    // the feeding room
    t.carveRect(0, 7, 8, 18, 0, 'flagstone');
    t.carve(0, -22, 21, 0, 'sand', 0.05);                            // the sleeper's court
    t.carveRect(-24, -30, 14, 5, 0, 'sand');
    t.carveRect(23, -18, 14, 5, 0, 'flagstone');
    t.carveRect(0, -47, 6, 10, 0, 'flagstone');
    t.carveRect(0, -58, 18, 14, 0, 'flagstone');                     // the priest's cell
  },

  build(b) {
    const rg = b.rng;
    /** a fat column of the old people: stacked drums, never quite true, some snapped */
    const column = (x: number, z: number, broken = false) => {
      const lean = () => rg.range(-0.07, 0.07);
      b.box('sandstone', x, 0, z, 2, 0.5, 2, { yaw: lean(), color: DARK });
      const n = broken ? 2 : 5;
      for (let i = 0; i < n; i++) b.cyl('sandstone', x + lean(), 0.5 + i * 0.95, z + lean(), 0.68 - (i % 2) * 0.05, 0.95, { color: shade(SAND, rg.range(0.72, 1)) });
      if (!broken) { b.box('sandstone', x, 5.2, z, 1.9, 0.45, 1.9, { yaw: lean(), color: DARK, solid: false }); b.box('gold', x, 3.6, z, 1.5, 0.16, 1.5, { yaw: lean(), color: 0xa87828, solid: false }); }
      else b.part('cyl', 'sandstone', x + 1.6, 0.1, z + 0.8, 1.2, 1.6, 1.2, { pitch: 1.4, yaw: rg.range(0, 3), color: shade(SAND, 0.8), solid: false });
    };
    const sandfall = (x: number, z: number, h = 6) => {
      for (let i = 0; i < 4; i++) b.box('glow', x + rg.range(-0.25, 0.25), rg.range(0, 1), z + rg.range(-0.1, 0.1), rg.range(0.06, 0.22), h - rg.range(0, 1), 0.06, { glow: true, color: shade(0xc89850, rg.range(0.55, 0.8)), ghost: true });
      b.part('dome', 'sandstone', x, -0.1, z, 2.6, 0.8, 2.2, { color: SAND, solid: false }); b.part('dome', 'sandstone', x + 0.9, -0.1, z + 0.5, 1.4, 0.4, 1.3, { color: SAND, solid: false });
    };
    const bowl = (x: number, z: number, power = 1) => { b.cyl('metal', x, 0, z, 0.16, 0.8, { color: 0x7a6030 }); b.part('taper', 'gold', x, 0.8, z, 0.8, 0.35, 0.8, { roll: Math.PI, color: 0xa87828, solid: false }); b.box('glow', x, 1.1, z, 0.22, 0.34, 0.22, { glow: true, color: 0xffb040, ghost: true }); b.light(x, 1.7, z, 0xffa838, power, 10, { flicker: 0.22 }); };
    const scarabs = (x: number, z: number, r: number, n: number) => { for (let i = 0; i < n; i++) { const a = rg.range(0, 6.28), d = rg.range(0, r), px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d; b.part('sphere', 'gold', px, -0.03, pz, 0.2, 0.13, 0.3, { yaw: a, color: i % 4 ? GOLD : 0x40b8a0, solid: false }); if (i % 6 === 0) b.box('glow', px, 0.09, pz, 0.06, 0.03, 0.1, { glow: true, color: 0xffd860, ghost: true }); } };

    // ---------------- the breach
    b.door(0, 67, 'ushkar', 'Climb back to Ushkar');
    b.arrive(0, 63, 'ushkar');
    b.stairs(0, 69, 0, 3.4, 3.2, 2.6, 'sandstone', 0, DARK);
    for (const [x, z, s] of [[-5, 57, 1.3], [-4, 55.5, 0.7], [5.4, 58, 1], [4.6, 66, 0.8]] as const) b.part('rock', 'sandstone', x, -0.2, z, s * 1.4, s, s, { color: DARK, yaw: x, solid: s > 0.9 });
    bowl(-4.6, 62); b.sacks(5, 63); b.crate(5.4, 60.6, 0.8); b.box('wood', 4, 0, 56, 0.12, 0.12, 1.8, { yaw: 0.7 });
    sandfall(-5.4, 66);
    b.lore(3, 58, 'A foreman\'s board', '"Sixty diggers lowered on the third day. The priests declare the lower galleries sacred and forbid any laborer to return speaking of them." The tally column ends at sixty down and zero returned.');
    bowl(2, 44, 0.7); b.brazier(-2.1, 49, 0.5, 0xff9830);

    // ---------------- hall of bearers: two ranks of stone people holding the roof up
    for (const [x, z, br] of [[-10, 33, 0], [-10, 25, 0], [-10, 18, 1], [10, 34, 0], [10, 26, 1], [10, 18, 0], [-4, 33.6, 1], [5, 19, 0]] as const) column(x, z, !!br);
    for (const [x, z, a] of [[-13.6, 29, 1.6], [-13.6, 21, 1.5], [13.6, 30, -1.55], [13.6, 21.5, -1.64]] as const) b.statue(x, z, 4.4, 'sandstone', a, 'robed');
    sandfall(-7, 16); sandfall(12, 36); sandfall(13.4, 16, 5);
    bowl(-5, 27); bowl(6, 29); bowl(0, 17.6, 0.8);
    scarabs(-3, 22, 4, 14);
    b.lair(3, 24, 'skeleton', 3, { level: 9 });

    // ---------------- the sand-drowned hall: only the heads are left above it
    for (const [x, z, s, a] of [[-48, 27, 2.4, 2.4], [-37, 28, 1.7, -2.7], [-49, 15, 2, 1.1], [-36, 17, 1.4, -1.3]] as const) b.at(x, z, a, () => {
      b.part('rock', 'sandstone', 0, -s * 0.5, 0, s * 1.6, s * 1.9, s * 1.4, { color: shade(SAND, 0.82), yaw: 0.3 });
      b.box('sandstone', 0, s * 0.75, s * 0.55, s * 1.1, s * 0.18, s * 0.3, { color: SAND, solid: false });
      for (const e of [-0.25, 0.25]) b.box('char', e * s, s * 0.55, s * 0.68, s * 0.2, s * 0.1, 0.06, { color: 0x140c06, ghost: true });
      b.beam('sandstone', [0, s * 0.7, s * 0.66], [0, s * 0.25, s * 0.8], s * 0.16, { shape: 'taper', color: SAND });
    });
    sandfall(-42, 32); sandfall(-53, 21); sandfall(-32, 14, 5);
    bowl(-42, 22, 1.1); bowl(-40, -6, 0.6);
    b.lair(-44, 18, 'scorpion', 3, { level: 9 });
    b.chest(-52, 29, 2, { hidden: true });

    // ---------------- the sixty
    for (let i = 0; i < 20; i++) { const x = -48 + (i % 5) * 3.9 + rg.range(-0.8, 0.8), z = -36 + Math.floor(i / 5) * 3.6 + rg.range(-0.8, 0.8), a = rg.range(-0.5, 0.5); b.at(x, z, a, () => { b.box('cloth', 0, 0.02, 0, 0.6, 0.22, 1.1, { color: 0x6a5a40, ghost: true }); b.part('sphere', 'bone', 0, 0, -0.75, 0.34, 0.3, 0.34, { color: 0xd0c4a0, solid: false }); b.beam('bone', [0.3, 0.14, -0.3], [0.6, 0.1, -1.1], 0.09); if (i % 4 === 0) { b.box('wood', 0.6, 0, 0.3, 0.09, 0.09, 1.2, { yaw: 0.4, color: 0x5a3c28 }); b.box('metal', 0.85, 0.05, 0.85, 0.55, 0.08, 0.14, { yaw: 0.4, solid: false }); } }); }
    b.cart(-33, -37, 0.4, 'empty'); bowl(-35, -24, 0.7); b.torch(-47, -23, 2);
    b.npc(-44, -25, { name: 'Hod, Last Digger', role: 'thrall', color: 0x5a4a30, lines: ['Fifty nine of us left in the dark, and I count every name on my fingers each shift so I don\'t forget who came down with me.', 'Look at the chutes along the wall: the dry sand isn\'t pouring down from the desert, it\'s climbing upward from whatever breathes under the floor.', 'When the priests talk about feeding the sands of the tomb, they mean locking another crew of diggers behind the stone.', 'There\'s a second door at the back of the court right behind that stone sleeper, and he never turns his head far enough to watch the threshold.'], quest: 'Silence whatever stirs beneath the ziggurat that the priests have been feeding.' });
    b.chest(-48.5, -37.5, 2);

    // ---------------- the scarab library: clay tablets and green-gold shells
    for (const [x, z, a] of [[36, 33.6, 3.14], [42, 33.8, 3.1], [48, 33.6, 3.2], [49.6, 27, -1.57], [49.6, 20, -1.5], [36, 15, 0.04], [48.6, 15, -0.05]] as const) b.shelf(x, z, a, true);
    for (const [x, z, a] of [[39, 27, 0.2], [45, 21, -0.35]] as const) { b.table(x, z, a); b.box('paper', x, 0.82, z, 0.5, 0.04, 0.36, { yaw: a + 0.4, solid: false }); b.box('sandstone', x + 1.5, 0, z + 0.5, 0.8, 0.5, 0.8, { yaw: a, color: DARK }); }
    bowl(42, 27, 1); bowl(37, 18, 0.7); scarabs(44, 24, 7, 26);
    b.lore(40, 25.6, 'A tablet, mended with gold', '"We could neither slay what woke beneath the salt dunes nor abandon the oasis, so we built it a sealed house, carved a god\'s name on the lintel, and taught our children the prayers."');
    b.lore(47, 18, 'The last tablet', '"Those above have forgotten the old pact and raised a new temple atop our capstone. That suits us well, since their offerings keep the sleeper heavy and sluggish, though no keeper must ever let it grow hungry."');
    b.chest(49, 33, 3, { hidden: true });

    // ---------------- the feeding room: how the offerings go down
    b.box('darkstone', 40, 0, -16, 6, 0.9, 4, { color: 0x3a2c20 });
    b.box('gold', 40, 0.9, -16, 5.4, 0.12, 3.4, { color: 0xa87828, solid: false });
    b.part('ramp', 'sandstone', 35.6, 0, -16, 3.6, 0.9, 2.8, { yaw: -Math.PI / 2, color: DARK, solid: false });
    for (let i = 0; i < 16; i++) { const x = rg.range(32, 49), z = rg.range(-24, -8); if (Math.abs(x - 40) < 4 && Math.abs(z + 16) < 3) continue; if (i % 3 === 0) b.beam('rust', [x, 0.04, z], [x + rg.range(-1, 1), 0.08, z + rg.range(-1, 1)], 0.09); else b.part('sphere', 'bone', x, -0.06, z, 0.32, 0.28, 0.32, { color: 0xc8b890, solid: false }); }
    bowl(34, -9, 0.9); bowl(48, -23, 0.9);
    b.cage(46, -9, 2, 2); b.cage(48.4, -12, 1.6, 1.8);
    b.npc(46, -13, { name: 'Acolyte Sen', role: 'priest', color: 0xc8a040, lines: ['My vow binds me solely to carry the brass offering bowls to the chute, while senior priests seal whatever goes inside.', 'Should the sleeper beneath this capstone stir awake, the whole valley of Ushkar sinks into the dunes, which is why our order maintains the rite.', 'You look unconvinced by that doctrine, traveler, yet I have prayed beside these chutes for a full year hoping the penance holds.'] });
    b.lair(38, -20, 'cultist', 2, { level: 11 });

    // ---------------- the sleeper's court: the set piece
    for (let i = 0; i < 11; i++) { const a = (i / 11) * Math.PI * 2 + 0.3; if (Math.abs(Math.sin(a)) > 0.93 || Math.cos(a) > 0.92 || Math.cos(a) < -0.94) continue; column(Math.sin(a) * 16.5, -22 + Math.cos(a) * 16.5, i === 3 || i === 8); }
    // stepped pit-rim and the enormous coffin lid, split, with light coming out of it
    for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2; if (i % 9 === 4) continue; b.box('sandstone', Math.sin(a) * 9.4, -0.1, -28 + Math.cos(a) * 6.4, 2.1, rg.range(0.3, 0.75), 0.9, { yaw: a + rg.range(-0.1, 0.1), color: shade(SAND, rg.range(0.7, 0.95)), solid: false }); }
    b.box('darkstone', -2.3, 0, -29, 3.6, 1.3, 8, { yaw: 0.07, color: 0x2e241a });
    b.box('darkstone', 2.4, 0, -28.6, 3.6, 1.1, 8, { yaw: -0.09, color: 0x342a1e });
    for (let i = 0; i < 9; i++) b.box('glow', rg.range(-0.3, 0.3), 0.02, -32.4 + i * 0.85, rg.range(0.3, 0.9), 0.5, 0.8, { glow: true, color: 0xffb828, ghost: true });
    for (const s of [-1, 1]) { b.beam('gold', [s * 3.6, 1.35, -26], [s * 0.6, 1.5, -28], 0.6, { color: GOLD }); b.beam('gold', [s * 3.8, 1.3, -26], [s * 4, 1.3, -32], 0.45, { color: 0xb88828 }); }
    b.part('sphere', 'gold', 0, 0.6, -34, 2.6, 2.4, 2.2, { color: GOLD, solid: false }); for (const s of [-1, 1]) b.box('glow', s * 0.55, 2.1, -32.9, 0.4, 0.16, 0.1, { glow: true, color: 0xff5820, ghost: true });
    b.light(0, 2.6, -28, 0xffa820, 2.2, 24, { flicker: 0.3 });
    for (const [x, z] of [[-12, -14], [12, -13], [-15, -28], [15, -29]] as const) bowl(x, z, 1);
    sandfall(-13, -37); sandfall(13.6, -36); sandfall(-18, -14, 5); sandfall(17.6, -12, 5);
    scarabs(0, -18, 12, 34);
    b.boss(0, -20, { name: 'The Fed Sleeper', body: 'golem', level: 18, scale: 2.6, color: 0xc89a40, drops: 'sleepers-scarab', intro: 'The limestone seal grinds open while dry sand climbs upward into the throat of the chamber. Sixty hollow voices speak through the stone chest at once, asking whether you come as an offering or a server.' });
    b.chest(0, -35.8, 3);

    // ---------------- behind the sleeper: the first priest, who stayed
    b.statue(-6.5, -62, 3, 'sandstone', 0.3, 'robed'); b.statue(6.5, -62, 3, 'sandstone', -0.25, 'broken');
    b.box('sandstone', 0, 0, -61.5, 2.6, 0.7, 1.4, { color: DARK });
    b.part('taper', 'cloth', 0, 0.7, -61.6, 0.9, 1, 0.8, { color: 0x8a7a50, solid: false }); b.part('sphere', 'bone', 0, 1.65, -61.55, 0.4, 0.4, 0.4, { color: 0xd0c4a0, solid: false }); b.part('ring', 'gold', 0, 1.9, -61.55, 0.55, 0.55, 2, { color: GOLD, solid: false });
    bowl(-4, -55, 0.9); b.shelf(8, -56, -Math.PI / 2 + 0.05, true); b.bed(-7.4, -54, 0.05);
    b.chest(3.4, -62, 4, { hidden: true });
    b.lore(0, -59.4, 'In the first priest\'s lap', '"I pulled the stone bolt from the inner side so no successor would ever wake this oracle to interrogate it. The trouble is not that it lies, but that every answer it speaks is true."');
  },
});
