import { defineLocation } from '../location';
import { Builder, shade } from '../builder';
import { lerp, vnoise } from '../../core/math';

// Winterwatch: one long wall across the only pass, a beacon that has never been allowed to go out, a frozen moat,
// and out on the white, a number of standing shapes that the garrison counts every morning.

const STONE = 0x6c6e78, DARK = 0x46484f, TIMBER = 0x5a4430, CROWN = 0x8a2a2e, SNOW = 0xd8e2ee, FIRE = 0xff8a28, COLD = 0x8ad8ff;

export default defineLocation({
  id: 'winterwatch',
  tagline: 'Every shutter in town opens toward the southern hills while the north parapet keeps its watch.',
  settlement: { faction: 'crown', pop: 16, races: { human: 7, durn: 2, gorrak: 1 }, wealth: 2, yields: { food: 1, ore: 2, wood: 2 } },

  terrain(t) {
    t.flatten(0, 0, 42, 0, 12);
    // the shoulders of the pass
    for (const [x, z, r, h] of [[-52, -34, 20, 16], [-58, -18, 14, 9], [54, -28, 20, 18], [60, -8, 13, 7], [-40, -56, 18, 12], [44, -54, 18, 13], [-40, 40, 14, 5], [30, 48, 16, 6]] as const) t.hill(x, z, r, h, 0.8);
    t.paintFn(0, 0, 80, (x, z) => (vnoise(x * 0.09, z * 0.09, 4) > 0.8 && z > -20 ? 'gravel' : 'snow'));
    // the frozen moat
    t.sculpt(0, -30, 44, (x, z, old) => {
      const d = Math.abs(z + 29.5 - Math.sin(x * 0.11) * 1.2);
      if (Math.abs(x) > 41) return old;
      return d < 4 ? Math.min(old, -1.3) : d < 6 ? Math.min(old, lerp(-1.3, old, (d - 4) / 2)) : old;
    });
    t.paintFn(0, -30, 46, (x, z) => (Math.abs(x) < 42 && Math.abs(z + 29.5 - Math.sin(x * 0.11) * 1.2) < 4.6 ? 'ice' : null));
    t.road([[-52, -5], [-34, -2], [-16, 4], [0, 6], [14, 8], [32, 14], [49, 19]], 4, 'cobble');
    t.road([[0, 6], [0, -8], [-2, -22]], 3.6, 'gravel');
    t.road([[0, 6], [-4, 18], [-10, 28], [-4, 38]], 3, 'gravel');
  },

  build(b) {
    const spot = (k: Parameters<Builder['spot']>[0], x: number, z: number, y: number, d: Record<string, any> = {}) => b.spot(k, x, z, d, y);
    const npc = (x: number, z: number, y: number, d: Parameters<Builder['npc']>[2]) => b.spot('npc', x, z, d, y);
    const flight = (x0: number, z0: number, y0: number, x1: number, z1: number, y1: number, w: number) => {
      const L = Math.hypot(x1 - x0, z1 - z0), yaw = Math.atan2(x1 - x0, z1 - z0);
      const n = Math.ceil(Math.max(L / 1.1, Math.abs(y1 - y0) / 0.38));
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5) / n, x = lerp(x0, x1, u), z = lerp(z0, z1, u), top = lerp(y0, y1, (i + 1) / n);
        b.box('plank', x, top - 0.22, z, w, 0.22, L / n + 0.1, { yaw, walk: true, solid: false, color: shade(0x7a5c3c, i % 2 ? 1.12 : 0.92) });
        if (i % 4 === 0 && top > 1.6) b.box('wood', x, 0, z, 0.22, top - 0.2, 0.22, { solid: false, color: TIMBER });
      }
    };
    const snowcap = (x: number, y: number, z: number, sx: number, sz: number, yaw = 0) => b.box('snow', x, y, z, sx, 0.22, sz, { color: SNOW, solid: false, yaw, ghost: true });

    // ================================================================ THE WALL
    b.wall([[-44, -22], [-6, -22]], { h: 8, t: 3.4, color: STONE });
    b.wall([[6, -22], [44, -22]], { h: 8, t: 3.4, color: STONE });
    b.wall([[-44, -22], [-52, -28]], { h: 8, t: 3, color: DARK });
    b.wall([[44, -22], [52, -27]], { h: 8, t: 3, color: DARK });
    for (let x = -42; x <= 42; x += 7) {
      if (Math.abs(x) < 8) continue;
      b.box('darkstone', x, -1, -24.3, 1.8, 9, 1.6, { color: DARK });
      snowcap(x, 8, -24.3, 2, 1.8);
      // sharpened stakes leaning north out of the moat bank
      for (let i = 0; i < 4; i++) { const sx = x - 2.6 + i * 1.6; b.beam('wood', [sx, -1.4, -26.5], [sx + 0.2, 0.9, -29], 0.2, { color: TIMBER }); }
    }
    for (const x of [-43, -22, 24, 43]) b.tower(x, -22, { r: 2.7, h: 11.5, color: 0x62646e, top: 'cone', roofMat: 'snow', roofColor: SNOW, square: true, lit: FIRE, flag: CROWN });
    // the sally gate: two heavy towers and a portcullis that stays down, but for a wicket
    for (const s of [-1, 1]) {
      b.tower(s * 7, -22, { r: 3, h: 13, color: STONE, top: 'crenel', square: true, lit: FIRE });
      b.cloth(s * 7, 4.5, -18.9, 2.2, 6, CROWN);
    }
    b.box('stone', 0, 6.6, -22, 8.4, 2, 3.4, { color: STONE, walk: true, solid: false });
    for (let x = -3.6; x <= 3.7; x += 0.9) if (Math.abs(x) > 1.1) b.box('rust', x, 0, -23.2, 0.22, 6.6, 0.22);
    for (const y of [2.6, 4.6]) b.box('rust', 0, y, -23.2, 8, 0.18, 0.18, { solid: false });
    for (const s of [-1, 1]) b.torch(s * 2.6, -19.8, 2.4);
    // bridge over the moat
    flight(0, -23.5, 0.05, 0, -36, 0.05, 3.2);
    for (const s of [-1, 1]) for (let z = -24; z > -36; z -= 3) b.box('wood', s * 1.6, -1.5, z, 0.2, 2.5, 0.2, { solid: false });
    spot('guard', -2.4, -18.5, 0); spot('guard', 2.4, -18.5, 0);
    // stairs up to the wall walk, one either side between the towers
    flight(-32, -18, 0, -16, -18, 8, 1.8);
    b.box('plank', -14.5, 7.8, -19.4, 3.4, 0.2, 3.8, { walk: true, solid: false });
    flight(32, -18, 0, 16.5, -18, 8, 1.8);
    b.box('plank', 15, 7.8, -19.4, 3.4, 0.2, 3.8, { walk: true, solid: false });
    for (const x of [-17, -12, 12.5, 18]) { b.spot('guard', x, -22, {}, 8); b.spot('patrol', x, -22, {}, 8); }
    for (const x of [-34, -12, 27, 35]) b.brazier(x, -15.3, 0.7);
    // two great bolt-throwers on the walk, both aimed north
    for (const x of [-12, 18]) b.at(x, -22.4, Math.PI, () => {
      b.box('wood', 0, 0, 0, 0.7, 1.1, 0.7);
      b.box('darkwood', 0, 1.1, 0.2, 0.4, 0.3, 2.8, { solid: false });
      b.beam('wood', [-1.6, 1.3, 0.7], [0, 1.35, 1.5], 0.18); b.beam('wood', [1.6, 1.3, 0.7], [0, 1.35, 1.5], 0.18); b.beam('rope', [-1.6, 1.3, 0.7], [1.6, 1.3, 0.7], 0.05);
      b.beam('steel', [0, 1.5, -0.8], [0, 1.5, 2.3], 0.1);
    }, 8);

    // ================================================================ THE BEACON (landmark)
    const BX = 15, BZ = -9;
    b.box('darkstone', BX, -1, BZ, 9, 4, 9, { color: DARK, fixed: true });
    b.part('taper', 'stone', BX, 3, BZ, 8.4, 19, 8.4, { color: STONE, fixed: true });
    b.box('stone', BX, 3, BZ, 6.2, 19, 6.2, { color: STONE, fixed: true });
    for (let y = 5; y < 20; y += 4.5) for (const s of [-1, 1]) { b.box('glow', BX + s * 3.4, y, BZ, 0.2, 1.1, 0.6, { night: true, color: 0xffb050, ghost: true }); b.box('glow', BX, y + 2, BZ + s * 3.4, 0.6, 1.1, 0.2, { night: true, color: 0xffb050, ghost: true }); }
    b.box('darkwood', BX, 21.6, BZ, 10.4, 0.45, 10.4, { walk: true, solid: false, color: TIMBER });
    for (const s of [-1, 1]) { for (let i = -2; i <= 2; i++) { b.box('wood', BX + i * 2.5, 22, BZ + s * 5, 0.2, 1, 0.2, { solid: false }); b.box('wood', BX + s * 5, 22, BZ + i * 2.5, 0.2, 1, 0.2, { solid: false }); } }
    // the fire basket
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) { b.beam('metal', [BX + sx * 3, 22, BZ + sz * 3], [BX + sx * 1.5, 26.5, BZ + sz * 1.5], 0.3, { color: 0x3a363a }); b.beam('stone', [BX + sx * 3.1, 22, BZ + sz * 3.1], [BX + sx * 3.1, 27.5, BZ + sz * 3.1], 0.6, { color: DARK }); }
    b.part('pyramid', 'slate', BX, 30, BZ, 8, 3.6, 8, { color: 0x3a4252, solid: false });
    b.box('darkwood', BX, 27.4, BZ, 7.6, 0.4, 7.6, { solid: false });
    snowcap(BX, 27.8, BZ, 7, 7);
    b.part('cone', 'metal', BX, 24, BZ, 3.6, 1.6, 3.6, { roll: Math.PI, color: 0x3a3436, solid: false });
    for (const [dx, dz, h, r, c] of [[0, 0, 3.4, 1.4, 0xff7a20], [0.6, 0.4, 2.4, 0.8, 0xffb030], [-0.7, -0.3, 2, 0.7, 0xff4a18]] as const) b.cone('glow', BX + dx, 24, BZ + dz, r, h, { glow: true, color: c, solid: false });
    b.light(BX, 26, BZ, FIRE, 2.6, 42, { flicker: 0.45 });
    b.light(BX, 25, BZ + 6, 0xff9a40, 1.4, 24, { flicker: 0.45 });
    // the climb: four flights round the tower
    flight(BX - 4, BZ + 5.6, 0, BX + 4.4, BZ + 5.6, 5.5, 1.6);
    b.box('plank', BX + 5.4, 5.3, BZ + 5.4, 2.2, 0.2, 2.2, { walk: true, solid: false });
    flight(BX + 5.6, BZ + 4.4, 5.5, BX + 5.6, BZ - 4.4, 11, 1.6);
    b.box('plank', BX + 5.4, 10.8, BZ - 5.4, 2.2, 0.2, 2.2, { walk: true, solid: false });
    flight(BX + 4.4, BZ - 5.6, 11, BX - 4.4, BZ - 5.6, 16.5, 1.6);
    b.box('plank', BX - 5.4, 16.3, BZ - 5.4, 2.2, 0.2, 2.2, { walk: true, solid: false });
    flight(BX - 5.8, BZ - 4.4, 16.5, BX - 5.8, BZ + 4, 22.05, 1.6);
    b.box('plank', BX - 5.4, 21.85, BZ + 4.6, 1.8, 0.2, 1.8, { walk: true, solid: false });
    b.chest(BX + 3.8, BZ - 3.8, 3, { y: 22.05 });
    b.spot('lore', BX - 3.6, BZ + 3.6, { title: 'Beacon keeper\'s tally', text: 'Standing shapes counted along the ridge at first light: thirty one for three days running, then thirty four, then forty by the end of the week. My relief is overdue, and this morning I counted forty one.' }, 22.05);
    npc(BX + 3.6, BZ + 3.4, 22.05, { name: 'Keeper Aldous Venn', role: 'guard', race: 'human', lines: ['Keep the oil kettle full and the fire high, because that is the single order we are given. None of the captains have ever told me what crosses the moat if the light fails.', 'From the top platform you can pick out the spire on clear nights, and now and then an amber spark answers us from its high window.', 'Those figures out in the snow never shift while a lantern is trained on them, so we double the night watch and keep our eyes open.'] });
    spot('work', BX + 1, BZ + 3.6, 22.05, { job: 'guard' });

    // ================================================================ the town, south of the wall
    // barracks row
    b.house({ x: -30, z: -10, yaw: 0, w: 14, d: 7, wall: 'wood', wallColor: 0x5e4630, roof: 'gable', roofMat: 'snow', roofColor: SNOW, roofH: 3, use: 'barracks', beds: 6, chimney: true, frame: 'darkwood' });
    b.house({ x: -14, z: -10, yaw: 0, w: 11, d: 7, wall: 'stone', wallColor: 0x5e606a, roof: 'gable', roofMat: 'slate', use: 'barracks', beds: 6, chimney: true });
    // drill yard
    for (const x of [-29, -26, -23]) { b.box('wood', x, 0, 0.5, 0.25, 1.8, 0.25); b.box('wood', x, 1.25, 0.5, 1.1, 0.18, 0.18, { solid: false }); b.sphere('thatch', x, 2.05, 0.5, 0.3, { solid: false }); spot('work', x, 1.9, 0, { job: 'guard' }); }
    for (const [x, z] of [[-33, 1.5], [-19, -1]] as const) b.brazier(x, z, 0.9);
    npc(-21, -3, 0, { name: 'Captain Bertrade Ashgrove', role: 'ruler', race: 'human', weapon: 'sword', lines: ['Coal and peat are strictly rationed by the garrison ledger, yet the wall still stands short of half its complement.', 'Crown inspectors always sign their dispatches during high summer and never travel north once the passes seal with frost.', 'If the durn send a runner from the mines I am first to hear it, and when the ridge stirs beneath the drift I expect word sooner still.', 'Remain inside the moat wall once dusk settles over the snow.'], quest: 'Cross the frozen moat at dawn to count the standing figures along the white ridge, then bring the exact tally back to me alive.' });
    // the Last Warm Thing
    b.house({ x: -20, z: 17, yaw: Math.PI / 2 + 0.2, w: 11, d: 9, floors: 2, wall: 'wood', wallColor: 0x6e4a30, roof: 'gable', roofMat: 'tile', roofColor: 0x7a2e26, use: 'tavern', chimney: true, sign: 0xd88830, lit: 0xffa040 });
    b.at(-13, 17, 0, () => { b.barrel(0, -4); b.barrel(0.8, -3.4); b.bench(0, 4, -Math.PI / 2); b.torch(0.5, 1.8, 2.2); });
    npc(-12.5, 14, 0, { name: 'Mother Hulda', role: 'innkeeper', race: 'durn', lines: ['Latch that heavy oak door behind you before the draft freezes my broth pots solid.', 'Barley stew, mulled wine, and hot hearth stones for your bedroll all run cheap, though anybody tracking snow onto my rushes pays double out of spite.', 'My nephew walked off the watch last week, smart lad that he is, so if you pass behind my woodpile kindly forget whatever boots you see there.', 'The alchemist down at Korrhold swears smelter slag smoke keeps the pale walkers off, which helps us none since we burn peat up here.'], shop: 'general' });
    // smithy and stores
    b.house({ x: 27, z: 6, yaw: -0.25, w: 8, d: 6.5, wall: 'stone', wallColor: 0x585a62, roof: 'hip', roofMat: 'slate', use: 'smith', chimney: true, sign: 0x60646c });
    npc(24, 12.5, 0, { name: 'Oksa Frosthand', role: 'smith', race: 'gorrak', lines: ['Ordinary tempered steel turns brittle in the frost past our moat, so pack a spare blade if you mean to cross the ice.', 'My horns always ache a day before a blizzard rolls off the ridge, and they haven\'t stopped throbbing for a twelvemonth.', 'Folks drag up ancient iron spears from the snowdrifts out there that haven\'t taken a speck of rust, and I can\'t guess what foundry forged them.'], shop: 'smith' });
    b.house({ x: 33, z: -6, yaw: -Math.PI / 2, w: 8, d: 7, wall: 'wood', wallColor: 0x544030, roof: 'gable', roofMat: 'snow', roofColor: SNOW, use: 'store' });
    // homes
    b.house({ x: 10, z: 23, yaw: Math.PI - 0.25, w: 7, d: 6, wall: 'wood', wallColor: 0x6a4c34, roof: 'gable', roofMat: 'snow', roofColor: SNOW, use: 'home', chimney: true });
    b.house({ x: 22, z: 28, yaw: Math.PI + 0.1, w: 8, d: 6, wall: 'stone', wallColor: 0x6a6a70, roof: 'hip', roofMat: 'slate', use: 'home', chimney: true });
    b.house({ x: 7, z: 39, yaw: Math.PI / 2 + 2.7, w: 7, d: 6, wall: 'wood', wallColor: 0x5a4434, roof: 'gable', roofMat: 'thatch', roofColor: 0x8a7a58, use: 'home', chimney: true });
    b.house({ x: -19, z: 34, yaw: 2.4, w: 7, d: 6, wall: 'plaster', wallColor: 0x8a8478, roof: 'gable', roofMat: 'snow', roofColor: SNOW, use: 'home', chimney: true });
    b.well(6, 14);
    b.stall(-6, 0, 0.3, 0x7a2a2a, 'food'); b.stall(9, 1, -0.3, 0x2a4a6a, 'metal'); b.stall(-8, 12, 1.7, 0x6a5a30, 'cloth');
    npc(-5, 2.8, 0, { name: 'Dunmore the Sutler', role: 'merchant', race: 'human', lines: ['Heavy lambskin socks are the finest bargain on my wagon, and any veteran off the wall will tell you the same.', 'Cinderfast grate ash throws twice the bite of river gravel on black ice, even if the sulphur stink lingers in your boots.', 'I used to haul tallow crates up to the wizard\'s spire, until last month when I dropped the load at the stair and bolted back down.'], shop: 'general' });
    b.campfire(1, 22);
    npc(3, 23, 0, { name: 'Pim the Drummer', role: 'guard', race: 'human', lines: ['My drum sounds the morning change at daybreak, so if you ever hear this snare roll after midnight get straight to the ramparts.', 'Yesterday morning one of those pale shapes out on the drift raised a gloved arm, and I caught myself waving back before my wits returned.'] });
    for (const [x, z] of [[-10, 5], [12, 12], [30, 17], [-32, 0], [-2, 30]] as const) b.lamp(x, z, 0xffb060, 3.2);
    // woodpiles (the one behind the inn hides a crawl space)
    const woodpile = (x: number, z: number, yaw: number, n: number) => b.at(x, z, yaw, () => { for (let j = 0; j < 3; j++) for (let i = 0; i < n - j; i++) b.beam('bark', [(i - (n - j - 1) / 2) * 0.5, 0.25 + j * 0.42, -0.8], [(i - (n - j - 1) / 2) * 0.5, 0.25 + j * 0.42, 0.8], 0.46, { shape: 'cyl', color: shade(0x7a5434, 0.85 + ((i + j) % 3) * 0.12), solid: j === 0 }); snowcap(0, 1.4, 0, n * 0.3, 1.7); });
    woodpile(-28.5, 13, 0.2, 8); woodpile(-29.6, 17, Math.PI / 2 + 0.2, 7); woodpile(34, 4, 0.1, 6); woodpile(1, -14, Math.PI / 2, 6);
    b.chest(-31, 14.5, 3, { hidden: true });
    b.bed(-32, 16.5, 0.6);
    b.lore(-30.6, 15.8, 'A deserter\'s note', 'I did not run out of cowardice, Aunt Hulda, for when I held my lantern over the ridge at dawn the thirtieth frozen shape wore my own face. Keep my watch cloak hidden beneath the kindling and do not tell Captain Bertrade.');
    // sled and dogs' run, cart
    b.cart(30, 20, 1.1, 'crates'); b.cart(-36, -1, 1.7, 'hay');
    b.shrine(-7, 30, 'Winterwatch, under the Beacon');

    // ================================================================ gates and palisade
    const post = (x: number, z: number, yaw: number) => b.at(x, z, yaw, () => {
      for (const s of [-1, 1]) { b.box('stone', s * 3.4, -0.5, 0, 2, 6, 2, { color: STONE }); b.part('pyramid', 'snow', s * 3.4, 5.5, 0, 2.6, 1.8, 2.6, { color: SNOW }); b.torch(s * 2, 1.4, 2.2); b.cloth(s * 3.4, 2.2, 1.1, 1.2, 2.8, CROWN); }
      b.beam('darkwood', [-3, 4.8, 0], [3, 4.8, 0], 0.4);
      b.spot('gate', 0, 3); b.spot('guard', -1.8, 1); b.spot('guard', 1.8, 1);
    });
    post(-44, -4, -Math.PI / 2 - 0.15); post(43, 18, Math.PI / 2 - 0.3);
    b.fence([[-48, -24], [-46, -10]], 2.6, 'palisade');
    b.fence([[-43, 2], [-36, 24], [-22, 42], [2, 48], [24, 40], [40, 24]], 2.6, 'palisade');
    b.fence([[45, 12], [46, -20]], 2.6, 'palisade');

    // ================================================================ the white beyond
    /** a standing shape: snow over something tall, with two cold points where eyes would be */
    const shape = (x: number, z: number, h: number, eyes: boolean) => b.at(x, z, Math.atan2(-x, -10 - z), () => {
      b.part('taper', 'snow', 0, -0.2, 0, 0.9, h * 0.72, 0.6, { color: 0xb8c8dc });
      b.sphere('ice', 0, h * 0.82, 0, 0.3, { color: 0xa8c0d8, solid: false });
      for (const s of [-1, 1]) b.beam('ice', [s * 0.35, h * 0.64, 0], [s * 0.55, h * 0.22, 0.1], 0.16, { color: 0x98b4d0 });
      if (eyes) for (const s of [-1, 1]) b.box('glow', s * 0.11, h * 0.82, 0.33, 0.11, 0.09, 0.08, { glow: true, color: COLD, ghost: true });
    });
    const ranks: [number, number][] = [[-20, -44], [-14, -46], [-8, -43], [6, -45], [12, -44], [19, -47], [-24, -49], [-11, -51], [-4, -49], [3, -52], [10, -50], [26, -45], [-30, -43], [-16, -54], [15, -54], [-1, -55], [22, -52]];
    ranks.forEach(([x, z], i) => shape(x, z, 2.1 + ((i * 7) % 5) * 0.14, i % 2 === 0));
    shape(-5, -38.5, 2.5, true); // one has come closer than the others
    b.light(0, 1.5, -47, COLD, 0.9, 22, { flicker: 0.02 });
    // a fallen knight holding what she carried out
    b.at(27, -40, 0.6, () => {
      b.part('taper', 'metal', 0, -0.3, 0, 1.1, 1.2, 0.8, { color: 0x6a7080 }); b.sphere('metal', 0, 1.1, 0.1, 0.32, { color: 0x6a7080, solid: false });
      b.beam('steel', [0.8, -0.2, 0.3], [1.0, 1.8, 0.1], 0.14); b.box('steel', 0.97, 1.35, 0.13, 0.6, 0.1, 0.1, { solid: false });
      b.cloth(-0.1, -0.1, -0.5, 0.9, 1.2, CROWN);
    });
    b.chest(25.6, -39, 4, { hidden: true });
    b.lore(28.3, -38.8, 'Frozen into a gauntlet', 'Captain Bertrade: a crowned king waits among the ranks beyond the drift, though he has not yet risen into the line. He still sits inside his stone tomb beneath the Spire while the forty one wait for him to stand.');
    b.rocks(-34, -40, 6, 7, 0.8, 2.4); b.rocks(36, -46, 6, 7, 0.8, 2.2); b.rocks(-46, 10, 5, 6, 0.8, 2);
    for (const [x, z] of [[-46, -44], [-36, -52], [40, -38], [48, -42], [52, 2], [50, 34], [36, 44], [16, 50], [-38, 42], [-50, 20], [-52, 36], [-18, 52]] as const) b.grove('pine', x, z, 6, 6, 0.8, 1.3);
    for (const [x, z] of [[-24, -40], [22, -34], [-10, -35]] as const) b.tree('dead', x, z, 0.8);
    // footprints, going one way
    for (let i = 0; i < 14; i++) b.box('ice', 8 + (i % 2) * 0.6 + i * 0.15, -0.03 + b.g(8, -36 - i), -36 - i * 1.2, 0.35, 0.06, 0.6, { ghost: true, color: 0x6a8aa8 });
    b.lair(-27, -46, 'wolf', 4, { level: 9, radius: 8 });
    b.lair(8, -53, 'wraith', 2, { level: 11, radius: 6 });
  },
});
