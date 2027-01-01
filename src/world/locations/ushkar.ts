import { shade } from '../builder';
import type { Pt } from '../builder';
import { defineLocation } from '../location';

// Ushkar, the city of the chain. A sandstone ziggurat older than its masters looms over everything.
// Green water behind high walls for the Sar; a market for people in its shadow. And under the
// potters' quarter, a few people who keep a thread of red string and a very long list.

const Z = { x: -6, z: -28 }; // ziggurat centre
const TIERS = [52, 42, 33, 25, 17];
const TH = 5;
const ARENA = { x: 54, z: 26, r: 20 };
const WALLP: Pt[] = [[-30, 92], [-62, 76], [-88, 40], [-94, -4], [-88, -24], [-80, -58], [-48, -84], [0, -94], [46, -86], [78, -60], [92, -20], [92, 4], [88, 44], [62, 74], [22, 92]];
const STONE = 0xb8905a;

export default defineLocation({
  id: 'ushkar',
  tagline: 'A sandstone ziggurat towering over slave pens, spice bazaars, and the Sar\'s walled gardens.',
  settlement: { faction: 'chain', pop: 44, slavery: true, races: { human: 8, gorrak: 3, ashen: 3, fenling: 3, durn: 1, sylfen: 1 }, wealth: 5, yields: { gems: 2, cloth: 2, food: 1, ore: 1 } },

  terrain(t) {
    t.flatten(0, 0, 100, 0, 14);
    t.paintFn(0, 0, 98, (x, z) => (t.rng.chance(0.08) ? 'redsand' : Math.hypot(x, z) < 94 && t.rng.chance(0.3) ? 'gravel' : 'sand'));
    // processional flagstones
    t.road([[-4, 92], [-2, 66], [-6, 42], [-6, 22]], 9, 'flagstone', false);
    t.road([[-84, -38], [-60, -22], [-46, -10], [-40, 16], [-20, 34], [-6, 40]], 5, 'flagstone', false);
    t.road([[-6, 40], [16, 34], [32, 28]], 5, 'flagstone', false);
    t.road([[26, -28], [42, -22], [66, -14], [92, -8]], 4.5, 'flagstone', false);
    t.road([[42, -22], [44, -36], [46, -40]], 4, 'flagstone', false);
    t.road([[-40, 16], [-56, 40], [-50, 62], [-26, 66], [-4, 60]], 3, 'dirt', false);
    t.road([[-4, 92], [-18, 102], [-31, 112]], 4, 'path', false);
    t.road([[-4, 92], [20, 100], [46, 106]], 4, 'path', false);
    t.road([[-84, -38], [-104, -46]], 4.5, 'path', false);
    t.paint(ARENA.x, ARENA.z, 15, 'redsand', 0.1);
    t.paint(ARENA.x - 3, ARENA.z + 2, 3, 'mud', 0.7);
    t.paintRect(Z.x, Z.z, 60, 60, 'flagstone');
    t.paintRect(54, -58, 46, 34, 'meadow');
    t.paintRect(54, -58, 8, 34, 'tile');
    t.paintRect(-56, 12, 34, 34, 'dirt');
  },

  build(b) {
    const sand = (k: number) => shade(STONE, k);
    // ================================================================ THE ZIGGURAT
    b.at(Z.x, Z.z, 0, () => {
      TIERS.forEach((s, i) => {
        b.box('sandstone', 0, i * TH - (i ? 0 : 1), 0, s, TH + (i ? 0 : 1), s, { walk: true, color: sand(0.82 + i * 0.07), fixed: true });
        b.box('sandstone', 0, i * TH + TH - 0.5, 0, s + 0.8, 0.55, s + 0.8, { color: sand(1.18), solid: false, ghost: true });
        // buttress teeth on every face
        for (let k = -s / 2 + 3; k <= s / 2 - 3; k += 5) for (const [dx, dz] of [[0, 1], [0, -1], [1, 0], [-1, 0]] as const) {
          if (dz === 1 && Math.abs(k) < 6) continue;
          if (dx === 1 && i === 0 && Math.abs(k) < 6) continue;
          b.box('sandstone', dx ? dx * (s / 2 + 0.25) : k, i * TH, dz ? dz * (s / 2 + 0.25) : k, dx ? 0.6 : 1.4, TH - 0.6, dz ? 0.6 : 1.4, { color: sand(0.96 + i * 0.05), solid: false });
        }
        for (const [a, c] of [[-1, 1], [1, 1], [-1, -1], [1, -1]] as const) if (i < 4) b.brazier(a * (s / 2 - 1.6), c * (s / 2 - 1.6), 0.0001);
      });
      // long red banners of the chain
      for (const x of [-18, -11, 11, 18]) b.cloth(x, 0.6, 26.7, 2.6, 8, 0x8a1c18);
      for (const x of [-10, 10]) b.cloth(x, 10.4, 16.9, 2, 4.2, 0x8a1c18);
    });
    // braziers standing on the tier corners
    const fire = (x: number, y: number, z: number, s: number, light = true) => {
      b.part('taper', 'metal', x, y, z, 1.1 * s, 0.9 * s, 1.1 * s, { color: 0x2e2a28 });
      const p = b.cone('glow', x, y + 0.85 * s, z, 0.55 * s, 1.5 * s, { glow: true, color: 0xff7a28, solid: false });
      if (light) b.light(x, y + 2 * s, z, 0xff8030, 1.3 * s, 14 * s, { part: p, flicker: 0.5 });
    };
    TIERS.slice(0, 4).forEach((s, i) => { for (const a of [-1, 1]) for (const c of [-1, 1]) fire(Z.x + a * (s / 2 - 1.4), (i + 1) * TH, Z.z + c * (s / 2 - 1.4), 1, c > 0 && (i === 0 || i === 2)); });
    // the great stair up the south face
    const top = 5 * TH, z0 = Z.z + 56, z1 = Z.z + TIERS[4] / 2 - 0.3, run = z0 - z1;
    b.stairs(Z.x, (z0 + z1) / 2, 0, 8, run, top, 'sandstone', 0, sand(1.22));
    for (const s of [-1, 1]) {
      b.beam('sandstone', [Z.x + s * 4.7, 0.5, z0], [Z.x + s * 4.7, top + 0.5, z1], 1.2, { color: sand(0.95) });
      for (let k = 0; k <= 4; k++) { const u = k / 4; const z = z0 - run * u; b.box('darkstone', Z.x + s * 4.7, top * u - 0.5, z, 1.9, 2, 1.9, { color: 0x4a3a30 }); fire(Z.x + s * 4.7, top * u + 1.5, z, 0.75, k === 0 || k === 2); }
    }
    // summit: the house of the Unbroken Ring
    b.at(Z.x, Z.z, 0, () => {
      for (const [x, z] of [[-6.5, -6.5], [6.5, -6.5], [-6.5, 4], [6.5, 4]] as const) { b.box('darkstone', x, top, z, 1.6, 7, 1.6, { color: 0x5a3a2a }); b.cone('gold', x, top + 7.8, z, 1, 1.8, { solid: false }); }
      b.box('sandstone', 0, top + 7, -6.5, 15.4, 1, 2.2, { color: sand(1.1), solid: false });
      b.box('sandstone', 0, top + 7, 4, 15.4, 1, 2.2, { color: sand(1.1), solid: false });
      b.part('ring', 'gold', 0, top + 8, -6.5, 11, 11, 8, { solid: false });
      b.part('ring', 'gold', 0, top + 9.6, -6.4, 7.6, 7.6, 6, { solid: false });
      const eye = b.sphere('glow', 0, top + 13.4, -6.4, 1.3, { glow: true, color: 0xffb030, solid: false });
      b.light(0, top + 13, -4, 0xffa830, 2.4, 34, { part: eye });
      b.box('darkstone', 0, top, -3.4, 4, 1.2, 1.8, { color: 0x3a2420 });
      b.box('cloth', 0, top + 1.2, -3.4, 2.2, 0.1, 1.9, { color: 0x701410, solid: false });
      for (const s of [-1, 1]) { fire(s * 3.8, top, -3, 1.2); b.beam('rust', [s * 0.8, top + 9.8, -6.3], [s * 5.8, top + 1, -1.5], 0.2); }
    });
    b.chest(Z.x - 2.5, Z.z - 7.2, 4, { y: top });
    b.lore(Z.x + 2.6, Z.z - 1.6, 'Cut into the altar, very deep', 'Inscribed in chain priests\' script above an older chisel line nearly worn away: "Raised so that the sleeper beneath would have a heavy lid."');
    b.npc(Z.x, Z.z + 1, { name: 'Hierarch Sethek', role: 'priest', faction: 'chain', color: 0x6a1410, lines: ['All things remain bound in order: the stars by night, the child by blood, the servant by iron links.', 'The lower vault stays sealed by decree of the Sar, and what sleeps beneath does not concern unchained visitors.', 'You climbed five tiers of sandstone without a lash at your heels, which earns you one brief audience.'] });
    b.spot('pray', Z.x, Z.z - 1, {}, top); b.spot('guard', Z.x - 6, Z.z + 30); b.spot('guard', Z.x + 6, Z.z + 30);
    // a forgotten niche on the north face of the second terrace
    b.box('darkstone', Z.x + 8, TH, Z.z - 21.3, 2.4, 2.8, 0.4, { color: 0x1a100c, ghost: true });
    b.chest(Z.x + 8, Z.z - 23.2, 3, { hidden: true, y: TH });

    // the way down, on the east face, between two seated kings
    b.at(Z.x + TIERS[0] / 2, Z.z, Math.PI / 2, () => {
      b.part('arch', 'sandstone', 0, -0.2, 1, 7.6, 6.4, 1.8, { color: sand(1.25) });
      b.box('darkstone', 0, 0, 0.35, 5.2, 4.6, 0.25, { color: 0x060404, ghost: true });
      b.box('gold', 0, 6.2, 1.2, 8.2, 0.5, 2, { solid: false });
      for (const s of [-1, 1]) {
        b.box('sandstone', s * 6.3, 0, 2, 3.2, 1.6, 3.2, { color: sand(0.9) });
        b.box('sandstone', s * 6.3, 1.6, 1.4, 2.4, 4.2, 1.6, { color: sand(1.05) });
        b.box('sandstone', s * 6.3, 1.6, 3, 2.2, 1.2, 1.8, { color: sand(1.0) });
        b.sphere('sandstone', s * 6.3, 6.6, 1.5, 0.9, { color: sand(1.1), solid: false });
        b.cone('gold', s * 6.3, 7.3, 1.5, 0.8, 1.6, { solid: false });
        b.torch(s * 3.4, 3.2, 2);
      }
      b.door(0, 2.2, 'ziggurat', 'Descend beneath the Ziggurat', Math.PI);
      b.arrive(0, 6.2, 'ziggurat');
      b.lore(4.4, 5, 'A warning on the step', '"Sixty diggers marched down under the Sar\'s seal. Feed the sand, reads the lintel above the gate, though none knew it meant the crew."');
    });

    // ================================================================ THE ARENA - "the Sand Court"
    b.at(ARENA.x, ARENA.z, 0, () => {
      const N = 28, R = ARENA.r;
      const gate = (a: number) => Math.abs(Math.sin(a)) > 0.985; // west and east mouths
      for (let i = 0; i < N; i++) {
        const a = (i / N) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), w = (Math.PI * 2 * R) / N + 0.1;
        if (gate(a)) continue;
        b.part('arch', 'sandstone', s * R, -0.3, c * R, w, 5, 2, { yaw: a, color: sand(1.12) });
        b.part('arch', 'sandstone', s * R, 4.7, c * R, w, 4, 1.6, { yaw: a, color: sand(1.0), solid: false });
        b.box('sandstone', s * R, 8.7, c * R, w, 0.7, 1.9, { yaw: a, color: sand(1.22), solid: false });
        if (i % 2 === 0) b.cloth(s * (R + 1.15), 5, c * (R + 1.15), 1.5, 3.6, i % 4 ? 0x8a1c18 : 0xc89030, { yaw: a });
        b.box('sandstone', s * 17.6, -0.3, c * 17.6, w * 0.9, 3.6, 1.7, { yaw: a, color: sand(0.85), walk: true });
        b.box('sandstone', s * 15.6, -0.3, c * 15.6, w * 0.8, 2.3, 2.2, { yaw: a, color: sand(0.95), walk: true });
      }
      for (const s of [-1, 1]) {
        for (const d of [-1, 1]) b.tower(s * R, d * 4.6, { r: 1.7, h: 11, mat: 'sandstone', square: true, top: 'crenel', windows: false });
        b.box('sandstone', s * R, 7.6, 0, 2.4, 1.4, 7.6, { color: sand(1.2), solid: false });
        b.cloth(s * (R + 1.35), 3.8, 0, 2.6, 4, 0x8a1c18, { yaw: Math.PI / 2 });
        b.torch(s * (R + 1.8), 3.2, 2.4); b.torch(s * (R + 1.8), -3.2, 2.4);
      }
      // the Sar's box
      b.box('marble', 0, 3.3, -16.8, 8, 0.5, 4, { walk: true }); for (const s of [-1, 1]) b.box('wood', s * 3.6, 3.8, -16.8, 0.3, 3, 0.3, { solid: false });
      b.box('cloth', 0, 6.8, -16.8, 8.6, 0.2, 4.6, { color: 0x6a2a7a, solid: false }); b.box('gold', 0, 3.8, -17.4, 1.4, 1.8, 0.8, { solid: false });
      // the floor of the court
      for (const [x, z] of [[-7, -6], [8, 5], [-4, 8], [7, -8]] as const) { b.cyl('darkwood', x, 0, z, 0.35, 2.6); b.part('ring', 'rust', x, 1.2, z + 0.4, 0.8, 0.8, 1, { solid: false }); }
      for (let i = 0; i < 9; i++) b.beam(i % 2 ? 'bone' : 'rust', [b.rng.range(-9, 9), 0.05, b.rng.range(-9, 9)], [b.rng.range(-9, 9), 0.5, b.rng.range(-9, 9)].map((v, k) => (k === 1 ? v : v * 0.99)) as [number, number, number], 0.07);
      b.spot('arena', 0, 0, { name: 'The Sand Court' });
      b.spot('work', -3, -16, { job: 'ruler' });
      b.lair(0, -2, 'scorpion', 2, { level: 8 });
      b.lore(-11, 8, 'Scratched on a post', '"Win twelve bouts in the sand and they strike your iron collar off, yet I have watched two men reach eleven and wait forever." Twelve tallies are notched here, the twelfth cut deeper than the rest.');
      b.chest(0, -18.4, 3, { hidden: true, y: 0 });
    });
    b.cage(34, 15, 2.6, 2.6); b.cage(34, 37, 2.6, 2.6);
    b.npc(34, 26, { name: 'Vasha Eleven', role: 'gladiator', race: 'gorrak', weapon: 'axe', lines: ['Eleven straight bouts won in the ring, and my twelfth match stays off the slate week after week.', 'When the war horn and drum sound from our clan camp to the south, stand clear of these iron bars.', 'Visit the old potter in the southwest alley and buy her ugliest jar. Tell her you asked for the red glaze.'], quest: 'Get Vasha a twelfth fight, or a key.' });
    b.npc(52, 48, { name: 'Bookie Pim', role: 'merchant', race: 'fenling', shop: 'general', lines: ['Lay your silver! Fair odds on the horned fighter, or odds on your own hide if you step onto the sand!', 'Nobody in Ushkar ever lays coin on the giant scorpions losing.', 'My brother tends a tea stall down at the oasis. No chain gangs there, though precious little silver changes hands either.'] });

    // ================================================================ THE PENS and the block
    // the auction block, its awning, and the tally board
    b.deck(-52, 14, 10, 6, 1.1, { mat: 'darkwood', posts: 1.2 });
    b.stairs(-52, 18, 0, 3, 2.2, 1.1, 'darkwood', 0);
    for (const x of [-56.5, -52, -47.5]) { b.box('darkwood', x, 1.1, 11.6, 0.3, 3.4, 0.3); b.part('ring', 'rust', x, 2.2, 11.9, 0.7, 0.7, 1, { solid: false }); }
    b.beam('rust', [-56.5, 2.4, 11.9], [-52, 1.8, 11.9], 0.08); b.beam('rust', [-52, 1.8, 11.9], [-47.5, 2.4, 11.9], 0.08);
    b.box('cloth', -52, 4.6, 13, 11.4, 0.1, 5, { pitch: 0.14, color: 0x8a1c18, solid: false });
    b.table(-44.5, 17, 0.3); b.box('paper', -44.5, 0.81, 17, 0.7, 0.06, 0.5, { ghost: true });
    for (const [x, z] of [[-58, 20], [-45, 9]] as const) fire(x, 0, z, 0.8);
    b.npc(-49, 20, { name: 'Factor Ulm', role: 'slaver', faction: 'chain', color: 0x5a3a10, lines: ['Sound teeth, straight backs, stout ankles. Are you bidding on stock today, or standing in line?', 'Saltmere merchants like to pretend their ships carry only hemp rope to Ushkar.', 'Someone has been filing through cage bars in the south pen. Once I catch the culprit, I\'ll have prime new stock for the block.'] });
    b.spot('work', -55, 19, { job: 'slaver' }); b.spot('work', -47, 8, { job: 'slaver' }); b.spot('guard', -40, 12); b.spot('guard', -64, 6);
    // rows of cages
    for (const [x, z] of [[-70, -6], [-65, -6], [-60, -6], [-70, 2], [-65, 2], [-70, 24], [-65, 24], [-60, 24]] as const) b.cage(x, z, 3.2, 2.4);
    b.cart(-57, 33, 1.9, 'cage'); b.cart(-47, -4, 0.4, 'cage');
    // the long pen with straw and a water trough that is never quite full
    b.fence([[-74, 8], [-74, 20], [-62, 20], [-62, 15]], 2.6, 'iron'); b.fence([[-62, 11], [-62, 8], [-74, 8]], 2.6, 'iron');
    for (const [x, z] of [[-71, 11], [-67, 17], [-72, 17]] as const) { b.box('thatch', x, 0, z, 2.2, 0.18, 1.5, { solid: false, color: 0x8a7038 }); b.spot('pen', x, z, { cap: 2 }); b.spot('home', x, z, { beds: 2, use: 'pen' }); }
    b.box('wood', -64.5, 0, 10, 2.4, 0.6, 0.8); b.box('water', -64.5, 0.5, 10, 2.1, 0.08, 0.55, { ghost: true, color: 0x2a3a30 });
    for (let i = 0; i < 5; i++) b.part('ring', 'rust', b.rng.range(-72, -60), 0.02, b.rng.range(9, 19), 0.6, 0.6, 1, { pitch: Math.PI / 2, solid: false });
    b.lore(-67, 9.6, 'Under the trough', 'A rag doll bound at the wrist with red thread, holding a folded scrap: "The third gate bar turns loose, so wait until the clan drum beats."');
    b.chest(-73, 19, 2, { hidden: true });
    b.npc(-68, 13, { name: 'Nine', role: 'thrall', race: 'ashen', color: 0x7a6a5a, lines: ['They branded nine on my wrist, though I had another name before the caravan.', 'Keep your voice down and step back from the fence. The keeper with the ring of keys is counting heads.', 'If you pass a ropemaker in Saltmere, tell her that her sister is still breathing inside the pens.'], quest: 'Break the pens open and lead them past the west gate.' });
    for (const [x, z] of [[-41, 2], [-75, -12]] as const) b.banner(x, z, 0x8a1c18, 6, Math.PI / 2);

    // ================================================================ THE SAR'S GARDEN - stolen water
    b.wall([[30, -40], [42, -40]], { h: 4, t: 1.2, mat: 'sandstone', color: sand(1.15) });
    b.wall([[52, -40], [78, -40], [78, -58]], { h: 4, t: 1.2, mat: 'sandstone', color: sand(1.15) });
    b.wall([[30, -40], [30, -74], [38, -76]], { h: 4, t: 1.2, mat: 'sandstone', color: sand(1.15) });
    b.gate(47, -40, 0, { w: 5, h: 5.5, mat: 'sandstone', banner: 0x6a2a7a, top: 'dome', roofMat: 'tile', roofColor: 0x2a7a7a });
    // the palace
    b.house({ x: 54, z: -68, yaw: 0, w: 18, d: 11, floors: 2, use: 'hall', h: 3.8, wall: 'sandstone', wallColor: 0xd8c090, frame: null, roof: 'dome', roofMat: 'tile', roofColor: 0x1f7a78, roofH: 8, base: 'marble', lit: 0xffd080 });
    b.cone('gold', 54, 16.6, -68, 0.6, 3.6, { solid: false });
    for (const s of [-1, 1]) {
      b.dome('gold', 54 + s * 6.6, 8.2, -65, 2, 2.6, { solid: false });
      b.tower(54 + s * 11.5, -64, { r: 1.5, h: 16, mat: 'sandstone', color: 0xd8c090, top: 'dome', roofMat: 'tile', roofColor: 0x1f7a78 });
      // long pools, palms, pavilions
      b.box('marble', 54 + s * 11, 0, -51, 6, 0.55, 13); b.box('water', 54 + s * 11, 0.5, -51, 5, 0.12, 12, { ghost: true, color: 0x2a7a88 });
      for (let i = 0; i < 3; i++) { b.tree('palm', 54 + s * 18.5, -46 - i * 7, 1.1); b.tree('bush', 54 + s * 5, -46 - i * 6, 0.8); }
      b.spot('guard', 47 + s * 4, -37);
    }
    b.fountain(54, -52, 0.8);
    b.grove(['cypress'], 72, -66, 5, 5, 0.8, 1);
    b.grove(['palm', 'bush'], 37, -66, 5, 7, 0.8, 1.2);
    b.npc(54, -59, { name: 'Sar Amenhet the Ninefold', role: 'ruler', faction: 'chain', color: 0x5a1a6a, lines: ['Water flows toward whichever lord commands enough hands to lift it, and my households do not lack for lifters.', 'Vael Auren dispatches stern charters one week and begs our treasury for silver loans the next.', 'My diggers broke through into an older chamber beneath the ziggurat steps, and none returned to draw their rations. That saves the palace treasury a month of grain.'], quest: 'Bring up whatever the diggers found beneath the ziggurat.' });
    b.chest(72, -44, 4);
    b.lair(68, -47, 'slaver', 2, { level: 10 });
    b.lore(36, -44, 'The gardener\'s count', '"These palace basins drink as much water each morning as two hundred families in the lower town. I have stopped bringing the tallies to the Sar, because he enjoys high numbers."');
    // the water comes in from outside on stolen arches, turned by hands on a wheel
    for (let i = 0; i < 6; i++) { const x = 66 + i * 7.2, z = -72 - i * 3.4; b.part('arch', 'sandstone', x, -0.4, z, 8, 7 - i * 0.2, 1.6, { yaw: 0.44, color: sand(1.0) }); b.box('sandstone', x, 6.4 - i * 0.2, z, 8, 0.5, 1.8, { yaw: 0.44, color: sand(1.15), solid: false }); b.box('water', x, 6.9 - i * 0.2, z, 8, 0.1, 0.8, { yaw: 0.44, ghost: true, color: 0x3a8a90 }); }
    b.waterfall(63.5, -70, -Math.PI / 2, 1.2, 6.4, 0.2);
    b.waterwheel(106, -88, 0.44, 4, 3.6);
    b.spot('work', 104, -84, { job: 'porter' });

    // ================================================================ walls, gates, minarets
    for (let i = 0; i < WALLP.length - 1; i++) {
      if (i === 3 || i === 10) continue; // gate gaps
      b.wall([WALLP[i], WALLP[i + 1]], { h: 6.5, t: 2.4, mat: 'sandstone', color: sand(1.02) });
    }
    WALLP.forEach(([x, z], i) => { if (i % 2 === 1 || i === 0) b.tower(x, z, { r: 3.2, h: 10, mat: 'sandstone', color: sand(0.92), top: i % 4 === 1 ? 'dome' : 'crenel', roofMat: 'tile', roofColor: 0x8a2a20, flag: 0x8a1c18, windows: i % 4 === 1 }); });
    b.gate(-4, 92, 0, { w: 8, h: 9, mat: 'sandstone', color: sand(1.18), banner: 0x8a1c18, top: 'dome', roofMat: 'tile', roofColor: 0x8a2a20 });
    b.wall([[-30, 92], [-16, 92]], { h: 6.5, t: 2.4, mat: 'sandstone', color: sand(1.02) });
    b.wall([[8, 92], [22, 92]], { h: 6.5, t: 2.4, mat: 'sandstone', color: sand(1.02) });
    b.gate(-91.5, -14, -1.77, { w: 6, h: 7.5, mat: 'sandstone', color: sand(1.18), banner: 0x8a1c18, top: 'crenel' });
    b.gate(92, -8, Math.PI / 2, { w: 5, h: 7, mat: 'sandstone', color: sand(1.18), banner: 0x8a1c18, top: 'crenel' });
    for (const x of [-20, 12]) { b.tower(x, 62, { r: 1.6, h: 20, mat: 'sandstone', color: 0xd8bc88, top: 'dome', roofMat: 'tile', roofColor: 0x1f7a78 }); b.cone('gold', x, 22, 62, 0.25, 1.8, { solid: false }); }
    // warnings on the gate road: cages hung from poles
    for (const [x, z] of [[-14, 100], [7, 101]] as const) { b.box('darkwood', x, 0, z, 0.35, 5.5, 0.35); b.box('darkwood', x + 0.7, 5.4, z, 1.7, 0.25, 0.25, { solid: false }); b.cage(x + 1.4, z, 1, 1.4, 3.2); b.part('sphere', 'bone', x + 1.4, 3.3, z, 0.4, 0.4, 0.4, { solid: false }); }

    // ================================================================ the bazaar and the domed quarter
    const awn = [0x9a2a1c, 0xc8922c, 0x2a6a6a, 0x7a2a5a, 0xb85a24];
    ([[-11.5, 50, Math.PI / 2, 'cloth'], [-11.5, 44, Math.PI / 2, 'food'], [0.5, 48, -Math.PI / 2, 'metal'], [0.5, 54, -Math.PI / 2, 'food'], [-11.5, 70, Math.PI / 2, 'potion'], [0.8, 70, -Math.PI / 2, 'cloth'], [-12, 76, Math.PI / 2, 'food'], [1, 77, -Math.PI / 2, 'metal'], [14, 40, 0.3, 'food'], [-20, 40, -0.2, 'potion']] as const)
      .forEach(([x, z, y, g], i) => b.stall(x, z, y, awn[i % 5], g));
    for (const z of [47, 58, 73]) { b.beam('rope', [-13, 5, z], [3, 5.2, z + 1], 0.06); for (let i = 0; i < 4; i++) b.box('cloth', -11 + i * 4, 4.7, z + i * 0.25, 2.6, 0.06, 2.2, { roll: (i % 2 ? 0.2 : -0.2), color: awn[(i + z) % 5], solid: false }); }
    b.well(-19, 52); b.well(30, 60); b.well(-30, -70);
    b.fountain(-6, 34, 0.55, 'sandstone');
    b.shrine(13, 26, 'Ushkar, the Foot of the Stair');
    // domed houses: each a household of its own shape
    const dome = (x: number, z: number, yaw: number, w: number, d: number, floors: number, col: number, rc: number, use: 'home' | 'shop' | 'smith' | 'tavern' | 'alchemist' | 'workshop' | 'barracks' | 'store' = 'home') =>
      b.house({ x, z, yaw, w, d, floors, use, wall: 'sandstone', wallColor: col, frame: null, base: 'sandstone', roof: 'dome', roofMat: rc === 0xd8a838 ? 'gold' : 'tile', roofColor: rc, lit: 0xffb860 });
    const cube = (x: number, z: number, yaw: number, w: number, d: number, h: number, col: number, lit = true) => b.at(x, z, yaw, () => {
      b.box('sandstone', 0, -0.5, 0, w, h + 0.5, d, { color: col, walk: true });
      for (const s of [-1, 1]) { b.box('sandstone', s * (w / 2 - 0.15), h, 0, 0.3, 0.5, d, { color: shade(col, 1.15), solid: false }); b.box('sandstone', 0, h, s * (d / 2 - 0.15), w - 0.6, 0.5, 0.3, { color: shade(col, 1.15), solid: false }); }
      b.box('darkwood', b.rng.range(-w * 0.2, w * 0.2), 0, d / 2, 1.2, 2, 0.12, { ghost: true, color: 0x3a2414 });
      for (let i = 0; i < 3; i++) b.box('wood', -w / 2 + 1 + (i * (w - 2)) / 2, h - 0.6, d / 2 + 0.25, 0.18, 0.18, 0.7, { solid: false });
      if (lit) b.box('glow', w * 0.28, h - 1.7, d / 2 + 0.02, 0.6, 0.7, 0.1, { night: true, color: 0xffb050, ghost: true });
      b.box('cloth', -w * 0.2, 2.4, d / 2 + 0.8, w * 0.45, 0.08, 1.6, { pitch: 0.3, color: b.rng.pick(awn), solid: false });
    });
    // east of the bazaar
    dome(14, 52, -Math.PI / 2, 10, 8, 2, 0xc8a06a, 0x1f7a78, 'tavern');
    dome(15, 66, -Math.PI / 2 - 0.1, 8, 7, 1, 0xd8b880, 0xa8402c, 'shop');
    dome(16, 79, -Math.PI / 2, 7, 7, 1, 0xb89060, 0xd8c8a8);
    dome(29, 76, 0.2, 8, 7, 2, 0xc09868, 0x2a5a8a);
    dome(43, 67, -0.7, 7, 7, 1, 0xd0ac78, 0xd8c8a8);
    dome(33, 48, -1.2, 8, 7, 1, 0xa88458, 0xa8402c, 'smith');
    cube(27, 62, 0.1, 6, 6, 3.2, 0xbc9664); cube(70, 56, -0.9, 7, 5, 3, 0xac8656); cube(79, 36, -1.45, 6, 6, 5.5, 0xc4a070); cube(52, 62, -0.4, 6, 5, 4.6, 0xb89262);
    dome(80, 16, -Math.PI / 2, 6, 6, 1, 0xc8a470, 0x1f7a78);
    // west of the bazaar: the potters' quarter, close and crooked
    dome(-22, 66, Math.PI / 2, 8, 7, 1, 0xc49c66, 0xd8c8a8);
    dome(-24, 79, Math.PI / 2 + 0.15, 7, 7, 1, 0xb48c5c, 0xa8402c);
    dome(-38, 74, 2.6, 7, 6, 1, 0xd0b080, 0x1f7a78, 'alchemist');
    dome(-35, 55, -0.3, 8, 7, 2, 0xbc9868, 0x8a3a2a);
    dome(-58, 66, 0.9, 7, 6, 1, 0xa88860, 0xd8c8a8);
    dome(-72, 44, Math.PI / 2 - 0.3, 8, 7, 1, 0xc0a070, 0x8a3a2a, 'barracks');
    cube(-48, 76, 0.5, 6, 6, 3, 0xa88456); cube(-64, 55, 1.2, 6, 5, 4.8, 0xb89466); cube(-44, 46, 0.15, 5, 5, 2.8, 0x9c7a50); cube(-26, 46, -0.5, 6, 5, 3.4, 0xc8a672); cube(-77, 30, 1.45, 5, 6, 3.2, 0xa4804e);
    // northwest: granaries, barracks and kitchens
    dome(-52, -48, 0.6, 11, 9, 1, 0xb89464, 0xd8c8a8, 'barracks');
    dome(-68, -34, 1.1, 8, 7, 1, 0xa88858, 0xa8402c, 'store');
    dome(-48, -68, 0.2, 8, 7, 1, 0xc8a874, 0x2a5a8a);
    dome(-10, -77, 0, 9, 7, 2, 0xbc9a68, 0x8a3a2a);
    dome(10, -76, -0.1, 7, 7, 1, 0xd0ae7a, 0xd8c8a8);
    cube(-66, -54, 0.8, 6, 6, 3.6, 0xac8a5a); cube(-30, -78, 0.1, 6, 5, 3, 0xbc9a68, false); cube(20, -66, -0.2, 6, 6, 4.2, 0xa88456); cube(72, -24, -1.3, 6, 6, 3.4, 0xc4a272);
    dome(48, -10, -0.3, 8, 7, 1, 0xc4a26e, 0xa8402c, 'tavern');
    dome(74, -4, -Math.PI / 2, 7, 6, 1, 0xb89666, 0xd8c8a8, 'workshop');
    b.npc(21, 52, { name: 'Ebo Sweetwater', role: 'innkeeper', shop: 'general', lines: ['Cool well water by the cup, or sour desert wine for half the price if your silver is short.', 'The Sar\'s garden aqueduct drinks first, the sand arena second, and the bazaar cistern takes whatever trickles through.', 'Caravan guards say the broken giant statue out west still shelters shrines inside its palm, so carry a small offering if you ride that way.'] });
    b.npc(32, 42, { name: 'Karru the Ironwright', role: 'smith', shop: 'smith', weapon: 'hammer', lines: ['Curved blades, harness buckles, and heavy iron links. I forge whatever the guild order specifies.', 'Red ore hauled from the canyon mines stains the quench trough dark, though it scrubs clean off the steel after forging.'] });

    // the potter and the thread
    b.house({ x: -38, z: 62.5, yaw: Math.PI + 0.25, w: 7, d: 6, use: 'workshop', wall: 'sandstone', wallColor: 0xa07c50, frame: null, roof: 'flat', roofMat: 'sandstone' });
    for (let i = 0; i < 9; i++) b.part('sphere', 'brick', -43 + b.rng.range(-1.5, 1.5), 0, 58.5 + b.rng.range(-2, 2), 0.8, b.rng.range(0.7, 1.1), 0.8, { color: i === 4 ? 0xc0281c : 0x8a5a38, solid: false });
    b.npc(-39, 57, { name: 'Ama the Potter', role: 'artisan', lines: ['I throw coarse ugly jugs on purpose, because the watch never bothers smashing ugly clay.', 'You asked for the red glaze? Sit by the kiln and keep your voice under the crackle.', 'One iron bar in the long pen turns loose in its socket, and a war drum waits at the Horn Camp, so everything hangs on timing.', 'We won\'t get every soul clear of the wall before the watch rallies, yet enough of us will make the desert.'], quest: 'Carry a red thread to the war drum at the Horn Camp.' });
    b.box('plank', -37, 0.05, 68, 1.6, 0.12, 1.6, { yaw: 0.25, solid: false, color: 0x6a4a2a });
    b.chest(-37, 68, 3, { hidden: true });
    b.lore(-35.4, 68.4, 'Behind the kiln', 'A wall hung with knotted red threads, each bearing a name. Beside several names is charcoal sketching an open door, though far too few.');
    // a rooftop way: stair, roof, plank, and somebody's hoard
    b.stairs(10.2, 62, Math.PI / 2, 2, 4.4, 3.1, 'sandstone', 0);
    cube(15, 60, 0, 5, 4.6, 3, 0xb48e5e, false);
    b.box('plank', 20.8, 2.95, 61, 7, 0.14, 1.2, { walk: true, solid: false });
    b.chest(28.5, 62.5, 2, { hidden: true, y: 3.1 });

    // ================================================================ the sprawl outside the walls
    const tc = [0x8a6a44, 0x7a4a34, 0xa08458, 0x6a5a48, 0x8a3a2a];
    ([[-44, 100, 3.3], [-54, 94, 2.6], [-64, 90, 2.9], [-52, 108, 3.6], [-74, 78, 2.2], [-86, 62, 2.0], [-78, 66, 2.5], [-100, 30, 1.5], [-106, 14, 1.8], [-102, -2, 1.4], [32, 101, -3], [44, 94, -2.6], [58, 90, -2.4], [72, 80, -2.2], [66, 96, -2.9], [86, 68, -2.0]] as const)
      .forEach(([x, z, y], i) => b.tent(x, z, y, tc[i % 5], 0.9 + (i % 3) * 0.15));
    for (const [x, z] of [[-58, 101], [50, 101], [-101, 8]] as const) b.campfire(x, z);
    b.fence([[-46, 112], [-66, 104], [-78, 92]], 1.2, 'rail'); b.spot('work', -66, 98, { job: 'herder' });
    for (const [x, z] of [[-62, 100], [-70, 96], [-60, 108]] as const) { b.part('rock', 'fur', x, 0.5, z, 1.3, 1, 2, { color: 0x9a7a50, solid: false }); b.sphere('fur', x, 1.6, z + 1.1, 0.35, { color: 0x8a6a44, solid: false }); }
    b.spot('work', 40, 108, { job: 'miner' }); b.spot('work', -20, 104, { job: 'merchant' });
    b.npc(36, 108, { name: 'Dry Jessa', role: 'porter', lines: ['Outside the mud wall you\'re only hungry; walk inside that gate without papers and you might be sold.', 'Southeast down the dry wash lies an oasis where nobody asks whose brand you carry.', 'The horned folk won\'t barter a single skin with anyone wearing an iron link, so file yours off before you approach their tents.'] });
    for (const [x, z, s] of [[-24, 106, 1.1], [14, 108, 1], [-98, 46, 1], [100, 34, 0.9]] as const) b.tree('palm', x, z, s);
    b.grove(['cactus', 'dead'], 104, -30, 8, 8, 0.8, 1.2);
    b.grove(['cactus', 'dead'], -96, -62, 9, 9, 0.8, 1.2);
    b.spot('patrol', -6, 50); b.spot('patrol', -44, 24); b.spot('patrol', 28, 24); b.spot('patrol', 40, -26); b.spot('patrol', -40, -40); b.spot('patrol', -4, 82);
  },
});
