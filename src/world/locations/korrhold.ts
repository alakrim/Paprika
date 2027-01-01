import { defineLocation } from '../location';
import { Builder, shade } from '../builder';
import { smooth, lerp, vnoise } from '../../core/math';

// Korrhold: a hold cut into the Hoarspine. Four terraces climb north:
//   the Skirt (h 0, outer yard) -> Ember Ward (h 6, forges) -> [the Red Cleft] -> Stone Ward (h 12) -> Kings' Shelf (h 19)
// The colossal head of the first king straddles the only stair into the hold.

const STONE = 0x6e6e78, DARK = 0x484a54, TRIM = 0x9a8a6a, KORR = 0x8a2a1a, GOLD = 0xd8a840, EMBER = 0xff6a20;

/** Terrace height field, before noise. */
function ground(x: number, z: number): number {
  const ax = Math.abs(x);
  let h = 0;
  // Ember Ward, with a notch for the king's stair
  const w1 = 62 - smooth(10, 34, z) * 6;
  if (z <= 34 && ax < w1 && !(ax < 5.5 && z > 29)) h = 6;
  if (z <= 4 && z >= -11 && ax < 60) h = -7; // the Red Cleft
  if (z < -11 && ax < 54) h = 12;
  if (z < -40 && ax < 40 && !(ax < 6.5 && z > -45)) h = 19;
  return h;
}

export default defineLocation({
  id: 'korrhold',
  tagline: 'Tiered stone terraces cut into the granite cliff beneath the glowing eyes of the First King.',
  settlement: { faction: 'korr', pop: 40, races: { durn: 8, human: 1, ashen: 1 }, wealth: 4, yields: { ore: 5, gems: 2 } },

  terrain(t) {
    t.sculpt(0, 0, 105, (x, z, old) => {
      let h = ground(x, z);
      // mountain: behind the kings and along both shoulders
      const back = smooth(-64, -76, z);
      const side = smooth(56, 70, Math.abs(x) + smooth(-20, -60, z) * 14) * smooth(36, 4, z);
      const m = Math.max(back, side);
      if (m > 0) {
        const peak = 30 + vnoise(x * 0.07, z * 0.07, 3) * 16 + vnoise(x * 0.19, z * 0.19, 9) * 7 + smooth(-70, -100, z) * 14;
        h = lerp(h, Math.max(h, peak), m);
      }
      const k = smooth(88, 105, Math.hypot(x, z));
      return lerp(h, old, k);
    });
    // ground cover
    t.paintFn(0, 0, 96, (x, z) => {
      const ax = Math.abs(x), h = ground(x, z), rock = ax > (z < -20 ? 46 : 58) && z < 30;
      if (z <= 2 && z >= -9 && ax < 58) return 'lava';
      if (h < -1) return 'basalt';
      if (rock || z < -70) return vnoise(x * 0.11, z * 0.11, 5) > 0.55 ? 'rock' : 'snow';
      if (h === 19) return 'flagstone';
      if (h === 12) return ax < 7 || (z < -25 && z > -32) || vnoise(x * 0.2, z * 0.2, 2) > 0.66 ? 'flagstone' : 'snow';
      if (h === 6) return ax < 7 || (z > 14 && z < 20) || vnoise(x * 0.14, z * 0.14, 7) > 0.56 ? 'cobble' : 'gravel';
      return 'snow';
    });
    t.paintRect(0, 46, 22, 16, 'flagstone');
    // molten channels: smelters pour into the Cleft
    for (const cx of [-13, 13, -44]) t.paintRect(cx, 9.5, 2.2, 13, 'lava');
    t.paintRect(-28.5, 15, 33, 1.8, 'lava');
    t.paintRect(18, 26, 2, 6, 'lava');
    t.road([[-66, 72], [-44, 66], [-20, 56], [0, 50]], 4.5, 'cobble');
    t.road([[75, 62], [48, 60], [22, 56], [0, 50]], 4.5, 'cobble');
    t.road([[0, 50], [0, 44]], 6, 'flagstone', false);
  },

  build(b) {
    const on = (x: number, z: number, fn: () => void) => b.at(x, z, 0, fn);
    const npc = (x: number, z: number, y: number, d: Parameters<Builder['npc']>[2]) => b.spot('npc', x, z, d, y);

    /** A flight of stone treads between two points; walkable, open underneath. */
    const flight = (x0: number, z0: number, y0: number, x1: number, z1: number, y1: number, w: number, o: { rail?: boolean; color?: number; lamps?: boolean; arch?: boolean } = {}) => {
      const L = Math.hypot(x1 - x0, z1 - z0), yaw = Math.atan2(x1 - x0, z1 - z0);
      const n = Math.ceil(Math.max(L / 1.1, Math.abs(y1 - y0) / 0.38));
      const sx = Math.cos(yaw), sz = -Math.sin(yaw);
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5) / n, x = lerp(x0, x1, u), z = lerp(z0, z1, u);
        const top = lerp(y0, y1, (i + (y1 > y0 ? 1 : 0)) / n);
        b.box('stone', x, top - 0.55, z, w, 0.55, L / n + 0.12, { yaw, walk: true, solid: false, color: shade(o.color ?? 0x7c7c86, i % 2 ? 1.08 : 0.94) });
        if (o.rail) for (const s of [-1, 1]) b.box('darkstone', x + sx * s * (w / 2 + 0.05), top - 0.4, z + sz * s * (w / 2 + 0.05), 0.4, 1.35, L / n + 0.15, { yaw, color: DARK });
        if (o.arch && i % 4 === 2) b.box('darkstone', x, top - 8, z, w * 0.75, 7.5, 1.4, { yaw, solid: false, color: DARK });
        if (o.lamps && i % 6 === 3) for (const s of [-1, 1]) {
          const lx = x + sx * s * (w / 2 + 0.05), lz = z + sz * s * (w / 2 + 0.05);
          b.box('metal', lx, top + 0.9, lz, 0.14, 1.3, 0.14, { color: 0x2a2a30, solid: false });
          b.box('glow', lx, top + 2.2, lz, 0.4, 0.45, 0.4, { night: true, color: 0xffa040, solid: false });
          if (s > 0) b.light(x, top + 2.6, z, 0xff9a40, 0.8, 10, { night: true });
        }
      }
    };

    /** Retaining wall along a terrace lip, with merlons and buttresses. */
    const rampart = (x0: number, z0: number, x1: number, z1: number, lo: number, hi: number, out: 1 | -1 = -1) => {
      const L = Math.hypot(x1 - x0, z1 - z0), yaw = Math.atan2(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 6));
      const sx = Math.cos(yaw) * out, sz = -Math.sin(yaw) * out;
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5) / n, x = lerp(x0, x1, u), z = lerp(z0, z1, u), l = L / n;
        b.box('stone', x, lo - 1, z, 2.2, hi - lo + 1, l + 0.05, { yaw, walk: true, color: shade(STONE, 0.92 + (i % 3) * 0.07) });
        b.box('darkstone', x, hi - 0.9, z, 2.5, 0.4, l + 0.05, { yaw, solid: false, color: TRIM });
        b.box('whitestone', x + sx * 0.85, hi, z + sz * 0.85, 0.5, 0.75, l * 0.55, { yaw, color: 0x8e8e98 });
        b.part('ramp', 'darkstone', x + sx * 1.9, lo - 1, z + sz * 1.9, 1.5, (hi - lo) * 0.75 + 1, 1.8, { yaw: Math.atan2(-sx, -sz), color: DARK, solid: false });
      }
    };

    // ---------------------------------------------------------------- terrace walls
    rampart(-56, 33.5, -15, 33.5, 0, 6);
    rampart(15, 33.5, 56, 33.5, 0, 6);
    for (const s of [-1, 1]) rampart(s * 56, 33.5, s * 61, 6, 0, 6, -s as 1 | -1);
    rampart(-53, -11.5, -4, -11.5, -7, 12);
    rampart(4, -11.5, 33, -11.5, -7, 12);
    rampart(40, -11.5, 53, -11.5, -7, 12);
    rampart(-39, -40.5, -8, -40.5, 12, 19);
    rampart(8, -40.5, 39, -40.5, 12, 19);

    // ================================================================ THE FIRST KING (gate-face)
    b.at(0, 37, 0, () => {
      // shoulders / jaw piers either side of the stair
      for (const s of [-1, 1]) {
        b.box('stone', s * 11, -1, -1, 10, 15, 9, { color: STONE, fixed: true });
        b.box('darkstone', s * 11, 13.6, -1, 10.6, 0.9, 9.6, { color: TRIM, fixed: true, walk: true });
        b.part('taper', 'darkstone', s * 18.5, -1, -0.5, 7, 17, 8, { color: DARK, fixed: true });
        // pauldron
        b.dome('stone', s * 17.5, 16, -0.5, 5, 4, { color: 0x7c7c88, fixed: true });
        b.cone('gold', s * 17.5, 19.4, -0.5, 0.9, 2.6, { color: GOLD, solid: false });
        // beard braids hanging beside the passage
        for (let i = 0; i < 3; i++) {
          const x = s * (6.9 + i * 2.9), len = 12.5 - i * 2.4;
          for (let k = 0; k < 6; k++) b.box('marble', x, 14 - (k + 1) * (len / 6), 5 - i * 0.3, 2.7 - k * 0.3, len / 6 - 0.3, 2.2 - k * 0.12, { color: k % 2 ? 0xd8d2c4 : 0xaaa49a, yaw: k % 2 ? 0.3 : -0.3, solid: false, fixed: true });
          b.box('gold', x, 14 - len - 0.6, 5 - i * 0.3, 1.3, 0.7, 2.1, { color: GOLD, solid: false });
        }
        // moustache sweeping out
        b.beam('whitestone', [s * 0.4, 16.4, 5.6], [s * 7, 15.2, 5.2], 2.0, { color: 0xbab6ac, thick2: 1.6 });
        b.beam('whitestone', [s * 7, 15.2, 5.2], [s * 11, 11.2, 5], 1.3, { color: 0xaaa69c, thick2: 1.1 });
        // cheeks
        b.part('rock', 'stone', s * 7.5, 15.5, 1.6, 8, 6, 6, { color: 0x8a8a94, solid: false, fixed: true });
        // eyes: deep sockets with forge-light inside
        b.box('darkstone', s * 4.4, 19.4, 3.6, 5, 2.4, 1.2, { color: 0x1c1c22, solid: false });
        b.box('glow', s * 4.4, 19.9, 4.25, 2.6, 1.0, 0.25, { glow: true, color: EMBER, solid: false, fixed: true });
        // brows
        b.box('stone', s * 5, 22, 4, 7.6, 1.6, 2.6, { color: 0x9a9aa4, roll: s * -0.14, solid: false });
        // helm horns
        b.beam('bone', [s * 10, 24.5, 0], [s * 16.5, 26.5, 0], 2.6, { color: 0xbab09a, shape: 'taper' });
        b.beam('bone', [s * 16.2, 26.3, 0], [s * 18.8, 33, 0.5], 1.7, { color: 0xcfc4a8, shape: 'cone' });
        b.box('gold', s * 12, 24.3, 0, 0.8, 2.8, 3.4, { color: GOLD, solid: false });
      }
      // the head
      b.box('stone', 0, 14.5, -1.5, 19, 9.5, 8, { color: STONE, fixed: true });
      b.box('stone', 0, 14, -1.5, 13, 1, 8.6, { color: DARK, fixed: true, walk: true });
      b.part('pyramid', 'stone', 0, 16.2, 4.4, 4.2, 6.5, 3.6, { color: 0x94949e, solid: false, fixed: true });
      b.box('stone', 0, 16, 4.6, 4.6, 1.5, 2.2, { color: 0x8a8a94, solid: false });
      // the open mouth: a ledge someone can stand in
      b.box('darkstone', 0, 14, 3, 7, 0.45, 4.4, { color: 0x2a2428, walk: true, solid: false, fixed: true });
      b.light(0, 15.4, 3.2, 0xff7a30, 0.9, 9, { night: true });
      for (let i = -2; i <= 2; i++) b.box('whitestone', i * 1.25, 14.45, 5.1, 0.75, 0.55, 0.3, { color: 0xc8c4b8, solid: false });
      // crowned helm
      b.box('darkstone', 0, 23.6, -1, 21, 2.2, 9.4, { color: DARK, fixed: true });
      b.box('gold', 0, 23.9, 3.9, 21.4, 0.6, 0.3, { color: GOLD, solid: false });
      b.dome('rust', 0, 25.7, -1, 9.6, 5.5, { color: 0x8a6434, solid: false, fixed: true });
      for (let i = -3; i <= 3; i++) b.part('pyramid', 'gold', i * 2.9, 25.6, 3.6 - Math.abs(i) * 0.15, 1.5, 3.4 - Math.abs(i) * 0.45, 1, { color: GOLD, solid: false });
      b.part('crystal', 'ember', 0, 25.9, 4.5, 1.8, 2.6, 1, { color: 0xff3a18, glow: true, solid: false });
      b.light(0, 27, 7, 0xff5a28, 1.4, 18, { night: true });
      for (const s of [-1, 1]) b.light(s * 4.4, 19.5, 7.5, EMBER, 1.3, 15, { night: true });
    }, 0);

    // the king's stair
    flight(0, 45.5, 0, 0, 29, 6, 9.5, { color: 0x84808a });
    for (const s of [-1, 1]) {
      on(s * 6.8, 46.5, () => b.brazier(0, 0, 1.3, EMBER));
      b.cloth(s * 11, 4.5, 40.9, 3.2, 7.5, KORR);
      b.box('gold', s * 11, 8.2, 40.98, 1.3, 1.3, 0.1, { color: GOLD, ghost: true });
    }
    on(0, 45, () => { b.spot('gate', 0, 4); b.spot('guard', -5.2, 3); b.spot('guard', 5.2, 3); });
    b.spot('guard', -5, 27, {}, 6); b.spot('guard', 5, 27, {}, 6);

    // secret: the braid stair, up the back of the east jaw and round into the king's mouth
    flight(19.6, 30.2, 6, 11, 30.2, 14.5, 1.6, { color: 0x5e5a64 });
    b.box('darkstone', 10.6, 14.05, 31, 2.6, 0.45, 3, { walk: true, solid: false, color: 0x55505a });
    b.box('darkstone', 7.5, 14.05, 40.8, 6, 0.4, 2.6, { walk: true, solid: false, color: 0x55505a });
    b.box('darkstone', 3.8, 14.05, 40.8, 3, 0.4, 2.6, { walk: true, solid: false, color: 0x55505a });
    b.chest(-2.2, 40.6, 4, { y: 14.45, yaw: 0, hidden: true });
    b.spot('lore', 1, 41.2, { title: 'Scratched inside the King\'s Mouth', text: 'Kept watch here at first light. Across the snowfield you can see the beacon at Winterwatch, and past it only empty white ridge. My father says that emptiness is precisely what the garrison watches. Signed, D.' }, 14.45);
    b.barrel(1.6, 40.4, 14.45);

    // ================================================================ THE SKIRT (outer yard, h 0)
    on(-14, 62, () => b.shrine(0, 0, 'Korrhold, at the King\'s Feet'));
    b.well(13, 60);
    // caravan inn
    b.house({ x: 29, z: 48, yaw: -0.15, w: 12, d: 9, floors: 2, wall: 'stone', wallColor: 0x6a6066, roof: 'gable', roofMat: 'slate', use: 'tavern', sign: 0xc8903a, base: 'darkstone' });
    on(29, 56, () => { b.bench(-4, -1.5, 0); b.barrel(5, -2.5); b.barrel(5.8, -1.8); b.lamp(4, 0); });
    npc(26, 55, 0, { name: 'Ottla Brasswhistle', role: 'innkeeper', race: 'durn', lines: ['Rest your boots by the hearth before tackling the stone stairs up to the higher wards.', 'Salt factors passing through claim the Choir bells tolled beneath the marsh last new moon, though salt factors spin tall tales over ale.', 'Three pit miners descended through the Red Cleft gate last winter and never climbed back. Their slate tab still hangs behind my counter.', 'Keep one eye on the carved king\'s eyes above the gate. If those coals ever go dark, drop your tankard and bolt for the lower pass.'], shop: 'general' });
    b.house({ x: 46, z: 45, yaw: -0.5, w: 8, d: 7, wall: 'stone', wallColor: 0x5e5a5a, roof: 'hip', roofMat: 'slate', use: 'home' });
    b.house({ x: -29, z: 48, yaw: 0.2, w: 11, d: 7, wall: 'plank', roofMat: 'thatch', roofColor: 0x8a7a5a, use: 'stable' });
    b.fence([[-39, 46], [-40, 58], [-28, 59]], 1.1, 'rail');
    b.cart(-33, 56, 1.3, 'hay'); b.cart(-22, 49, 0.3, 'crates');
    b.house({ x: -48, z: 46, yaw: 0.5, w: 7, d: 6, wall: 'stone', wallColor: 0x565660, roofMat: 'slate', roof: 'gable', use: 'home' });
    // caravan stalls
    b.stall(-9, 50, Math.PI / 2, 0x7a5a2a, 'food'); b.stall(10, 51, -Math.PI / 2, 0x2a5a6a, 'cloth'); b.stall(12, 45.5, -Math.PI / 2, 0x6a2a3a, 'potion');
    npc(-7, 53, 0, { name: 'Perrin Vole', role: 'merchant', race: 'human', lines: ['Winterwatch pelts trade briskly against Merrowby dried apples, though frost on the trail bruises half the fruit.', 'Never open a price dispute with a durn factor before noon, and never offer silver after they\'ve weighed your pack.', 'My caravan skirted the Giant\'s Table coming up the valley. Somebody had already swept the stone and set out brass cups wide as beer casks.'] });
    // toll towers where the roads come in
    for (const [x, z, yaw] of [[-54, 69, -1.2], [62, 62, 1.45]] as const) {
      b.at(x, z, yaw, () => {
        for (const s of [-1, 1]) {
          b.box('stone', s * 4.6, -1, 0, 3.4, 8, 3.4, { color: STONE });
          b.box('darkstone', s * 4.6, 7, 0, 4.2, 0.6, 4.2, { color: TRIM });
          b.part('pyramid', 'slate', s * 4.6, 7.6, 0, 4.4, 3.4, 4.4, { color: 0x3a404e });
          b.cloth(s * 4.6, 2.6, 1.8, 1.6, 3.4, KORR);
          b.torch(s * 2.6, 2.2, 2.2);
        }
        b.beam('darkwood', [-3, 5.6, 0], [3, 5.6, 0], 0.5);
        b.cloth(0, 3.9, 0, 1.3, 1.6, GOLD);
        b.spot('gate', 0, 3); b.spot('guard', -2.3, 1.6); b.spot('guard', 2.3, 1.6);
      });
    }
    // snow, pines, standing kingstones along the approach
    for (const [x, z] of [[-18, 47], [19, 47], [-34, 71], [38, 68]] as const) b.statue(x, z, 5, 'darkstone', 0, 'sword');
    for (const [x, z] of [[-66, 52], [-58, 46], [-70, 40], [-46, 84], [-30, 80], [-16, 86], [20, 82], [34, 86], [52, 76], [70, 46], [74, 36], [66, 30], [-72, 30], [-62, 30], [-4, 90]] as const) b.grove('pine', x, z, 7, 5, 0.6, 1.2);
    b.rocks(-58, 56, 7, 9, 0.6, 2.2); b.rocks(56, 50, 6, 8, 0.6, 2); b.rocks(10, 82, 9, 7, 0.4, 1.3);

    // ------- the great lifts (both sides of the King)
    const lift = (x: number, z: number, lo: number, hi: number, deckAt: number, load: boolean) => {
      for (const s of [-1, 1]) for (const k of [0, 4]) b.box('darkwood', x + s * 2.4, lo - 1, z + k, 0.5, hi - lo + 5.5, 0.5);
      for (const k of [0, 4]) b.box('darkwood', x, hi + 4.2, z + k, 6, 0.5, 0.5, { solid: false });
      b.box('darkwood', x, hi + 4.6, z + 2, 0.5, 0.5, 5, { solid: false });
      b.waterwheel(x + 2.9, z + 2, 0, 1.9, hi + 4.4);
      for (const s of [-1, 1]) for (const k of [0.3, 3.7]) b.box('rust', x + s * 1.9, deckAt, z + k, 0.09, hi + 4.4 - deckAt, 0.09, { solid: false });
      b.box('plank', x, deckAt - 0.3, z + 2, 4.2, 0.3, 3.8, { walk: true, solid: false });
      if (load) { b.crate(x - 1, z + 1.4, 1, deckAt); b.crate(x + 0.4, z + 2.6, 0.8, deckAt); b.barrel(x + 1.3, z + 1, deckAt); }
      b.box('stone', x, lo - 0.5, z + 6.6, 1.4, 3, 1.4, { color: DARK }); // counterweight
    };
    lift(-40, 35.5, 0, 6, 0.25, true);
    lift(40, 35.5, 0, 6, 3.6, true);
    npc(-36, 43, 0, { name: 'Grud Hollin, liftmaster', role: 'porter', race: 'durn', lines: ['West winch sits down on the mudsills and the east platform jammed halfway up the shaft. Same trouble every thaw.', 'We rigged an old disgraced king\'s statue as the iron counterweight, since nobody else wanted him in the hall.', 'Three slow knocks, pause, three knocks more echoing up from the Cleft gate. That\'s trapped miners\' signal code, or something below has learned it.'], quest: 'Someone or something below is knocking in miner\'s code. Find out who.' });

    // ================================================================ EMBER WARD (h 6)
    // chimneys: the night silhouette of the hold
    const chimney = (x: number, z: number, h: number, r: number) => on(x, z, () => {
      b.box('brick', 0, -1, 0, r * 3, 3.2, r * 3, { color: 0x5a3a34 });
      b.part('taper', 'brick', 0, 2, 0, r * 2.4, h - 2, r * 2.4, { color: 0x74463a });
      for (let y = 5; y < h - 1; y += 4) b.cyl('rust', 0, y, 0, r * (1.25 - (y / h) * 0.45), 0.4, { ghost: true, solid: false });
      b.part('tube', 'darkstone', 0, h - 0.3, 0, r * 2.1, 1.2, r * 2.1, { solid: false });
      const p = b.cone('glow', 0, h + 0.2, 0, r * 0.7, r * 2.2, { glow: true, color: EMBER, solid: false });
      b.light(0, h + 2, 0, 0xff6a20, 1.3, 16, { flicker: 0.5, part: p });
      b.box('glow', 0, 0.4, r * 1.52, 1.2, 1.1, 0.12, { glow: true, color: 0xff5a18, ghost: true });
    });
    chimney(-52, 24, 13, 1.4); chimney(-45, 24.5, 16, 1.6); chimney(-38, 25, 11, 1.2); chimney(50, 24, 11, 1.2);
    // forge row
    b.house({ x: -36, z: 10.8, yaw: 0, w: 9, d: 5.6, wall: 'brick', wallColor: 0x6a4038, roof: 'hip', roofMat: 'slate', use: 'smith', frame: null, chimney: true, sign: 0x8a4a2a });
    b.house({ x: -22, z: 8, yaw: 0, w: 8, d: 6.5, wall: 'brick', wallColor: 0x5e3a36, roof: 'flat', roofMat: 'darkstone', use: 'smith', frame: null, chimney: true });
    b.house({ x: -52, z: 9, yaw: 0.3, w: 7, d: 6, wall: 'darkstone', roof: 'gable', roofMat: 'slate', use: 'store', frame: null });
    // the great anvil in the forge yard
    on(-28.5, 22.5, () => {
      b.box('darkstone', 0, -0.2, 0, 3.6, 0.6, 2.6, { walk: true });
      b.part('taper', 'metal', 0, 0.4, 0, 1.6, 1.1, 1, { color: 0x4a4c54 });
      b.box('metal', 0, 1.5, 0, 3.2, 0.6, 1.2, { color: 0x6a6e78 });
      b.part('cone', 'metal', 2.1, 1.55, 0, 0.5, 1.5, 0.5, { roll: -Math.PI / 2, color: 0x6a6e78, solid: false });
      b.box('glow', -0.3, 2.1, 0, 1.4, 0.14, 0.2, { glow: true, color: 0xffa030, solid: false });
      b.light(0, 3, 0, 0xff8030, 0.9, 8, { flicker: 0.6 });
      b.spot('work', 0, 1.9, { job: 'smith' }); b.spot('work', -2.4, 0, { job: 'smith' });
    });
    npc(-28, 25.5, 6, { name: 'Hessa Coalhand', role: 'smith', race: 'durn', lines: ['You grip a hilt like a clerk holding a wet ledger. Let me balance that tang properly.', 'The richest iron veins lie down in the Underforge, though nobody has hauled a bar out since the old bronze golems began walking.', 'That crack across the great anvil face has been there since my grandmother\'s apprenticeship, when hammers swung heavier than mine.', 'The garrison at Watcher\'s Spire placed a huge order for cold iron rods this autumn without stating what they mean to bar.'], shop: 'smith', quest: 'Bring back heart ore from the Underforge and she will reforge your blade.' });
    for (const [x, z] of [[-18, 24], [-35, 20], [-21, 20], [-9, 10], [-17, 11]] as const) on(x, z, () => { b.crate(0, 0); b.barrel(1, 0.4); });
    // slag kerbs and crossing slabs over the channels
    for (const cx of [-13, 13, -44]) for (const s of [-1, 1]) b.box('darkstone', cx + s * 1.35, 6, 9.5, 0.4, 0.25, 13, { solid: false, color: DARK });
    for (const s of [-1, 1]) b.box('darkstone', -28.5, 6, 15 + s * 1.15, 33, 0.25, 0.35, { solid: false, color: DARK });
    for (const [x, z, w, d] of [[-13, 12, 3.6, 2.4], [13, 12, 3.6, 2.4], [-44, 10, 3.6, 2.4], [-22, 15, 2.4, 3.2], [-37, 15, 2.4, 3.2]] as const) b.box('stone', x, 5.9, z, w, 0.3, d, { walk: true, solid: false, color: TRIM });
    for (const [x, z] of [[-13, 7], [13, 7], [-44, 13], [-28, 15], [-18, 15]] as const) b.light(x, 7.2, z, 0xff5a14, 0.9, 8, { flicker: 0.35 });
    // the lip of the Cleft: low wall with gaps
    for (const [x0, x1] of [[-32, -15.5], [-10.5, -4.5], [4.5, 10.5], [15.5, 33], [40, 58]] as const) b.box('darkstone', (x0 + x1) / 2, 5.6, 5.6, x1 - x0, 1.2, 0.7, { color: DARK });

    // market square
    b.fountain(27, 13, 0.8, 'darkstone');
    b.statue(27, 13, 3.4, 'whitestone', 0, 'sword');
    b.stall(19, 9, 0, 0x8a3a1a, 'metal'); b.stall(24, 7.5, 0, 0x2a4a6a, 'potion'); b.stall(30, 7.5, 0, 0x6a5a2a, 'metal'); b.stall(36, 9, 0, 0x5a2a4a, 'cloth'); b.stall(19, 19, Math.PI, 0x3a5a3a, 'food'); b.stall(36, 18, -Math.PI / 2, 0x8a6a2a, 'food');
    on(22, 17, () => b.lamp(0, 0)); on(33, 10, () => b.lamp(0, 0));
    npc(31, 11, 6, { name: 'Quill Ambergast', role: 'merchant', race: 'human', lines: ['Save your pitch; any cutter\'s loupe shows that stone is blown river glass, albeit cleanly cut.', 'Folk say a flooded cavern beneath Hermit Falls opens through walls of living prism crystal, though durn guildmasters refuse to chart it.', 'I weigh every gem to the quarter grain, and charge extra if a buyer breathes damp onto my brass pan.'], shop: 'general' });
    npc(21, 21, 6, { name: 'Brannoc Twoloaves', role: 'baker', race: 'durn', lines: ['Hot hearth loaves baked straight on cinder stone! Mind the crust while it\'s still crackling.', 'My cousin holds the north battlement at Winterwatch and writes that boot tracks in the outer snow only point toward the wall.', 'The Thane hasn\'t left her council bench since the lava glow in the Cleft brightened, and my dough rises twice as fast from the updraft.'] });
    b.house({ x: 26, z: 27, yaw: Math.PI, w: 11, d: 8, floors: 2, wall: 'stone', wallColor: 0x5c545c, roof: 'gable', roofMat: 'tile', roofColor: 0x6a2a20, use: 'tavern', sign: 0x8a8a92, base: 'darkstone' });
    b.house({ x: 46, z: 28, yaw: Math.PI, w: 8, d: 7, wall: 'stone', wallColor: 0x66626a, roof: 'flat', roofMat: 'slate', use: 'alchemist', sign: 0x3a8a6a });
    npc(45, 21.5, 6, { name: 'Magister Ysolde Fenn', role: 'alchemist', race: 'human', lines: ['I rode up here for a single summer to assay volcanic slag, and nineteen winters later my shelves still overflow with crucibles.', 'Mycelium samples from beneath Ysmere match the spore threads gathered in the Witch\'s Garden, proving a continuous fungal root runs miles under the bedrock.', 'Leave the green draught sealed in your pack unless you want your fingernails turning black for a fortnight.'], shop: 'alchemist' });
    b.house({ x: 12, z: 25, yaw: Math.PI, w: 6.5, d: 6, wall: 'stone', wallColor: 0x5a5a62, roof: 'hip', roofMat: 'slate', use: 'workshop' });
    // clan houses of the west, backing onto the wall
    b.house({ x: -13, z: 27, yaw: Math.PI, w: 7, d: 6, wall: 'stone', wallColor: 0x64605e, roof: 'gable', roofMat: 'slate', use: 'home' });
    b.house({ x: -21.5, z: 28, yaw: Math.PI, w: 7, d: 6.5, floors: 2, wall: 'darkstone', roof: 'hip', roofMat: 'tile', roofColor: 0x5a2a26, use: 'home', frame: null });
    // mine adit in the east shoulder
    b.at(57, 9, -Math.PI / 2, () => {
      for (const s of [-1, 1]) b.box('darkwood', s * 2.2, 0, 0, 0.6, 3.6, 0.6);
      b.box('darkwood', 0, 3.6, 0, 5.6, 0.6, 0.7, { solid: false });
      b.box('void', 0, 0, -0.9, 3.9, 3.6, 0.4);
      for (const s of [-1, 1]) b.box('rust', s * 0.5, 0.02, 3.5, 0.14, 0.12, 8, { solid: false });
      b.cart(0, 4, 0, 'crates');
      b.torch(-2.8, 0.6, 2);
      b.spot('work', -2.4, 2.4, { job: 'miner' }); b.spot('work', 2.4, 2.4, { job: 'miner' }); b.spot('work', 2.6, 5.5, { job: 'miner' }); b.spot('work', -2.6, 5, { job: 'miner' });
    });
    on(52, 17, () => { b.rocks(0, 0, 3, 8, 0.3, 1, 'darkstone'); b.crystal(1, -1, 1, 0x58c8ff, false); });

    // ================================================================ THE RED CLEFT
    for (let x = -52; x <= 52; x += 13) b.light(x, -4.5, -3.5 + (x % 2), 0xff4a10, 1.4, 14, { flicker: 0.3 });
    for (let x = -50; x < 56; x += 8.5) { b.part('rock', 'darkstone', x, -8, -9 + ((x * 7) % 3), 4, 3 + ((x * 13) % 5 + 5) % 5, 3, { color: DARK }); b.part('rock', 'darkstone', x + 4, -8, 3, 3, 2.5, 2.4, { color: 0x3a3038 }); }
    // the Grand Span: stair-bridge flanked by two stone wardens
    flight(0, 6, 6, 0, -12.5, 12, 6, { rail: true, arch: true, lamps: true, color: 0x8a8690 });
    for (const s of [-1, 1]) { b.statue(s * 5, 6, 5, 'darkstone', Math.PI * 0, 'sword'); }
    // the Miners' Span: narrow, plank, no rail to speak of
    flight(36.5, 6, 6, 36.5, -12.5, 12, 2.2, { color: 0x6a5a48 });
    for (const s of [-1, 1]) { b.beam('rope', [36.5 + s * 1.2, 7, 5], [36.5 + s * 1.2, 10, -3], 0.08); b.beam('rope', [36.5 + s * 1.2, 10, -3], [36.5 + s * 1.2, 13, -12], 0.08); }

    // the old descent: west end of the Cleft, the way down to the Underforge
    b.box('darkstone', -33.5, 5.55, 3.6, 6, 0.45, 6.4, { walk: true, solid: false, color: DARK });
    flight(-35.5, 1.8, 6, -49, 1.8, 0, 2.6, { color: 0x5a525a });
    b.box('darkstone', -54, -0.6, -2, 11, 0.6, 10, { walk: true, solid: false, color: 0x4a424a, fixed: true });
    b.box('darkstone', -54, -8, -2, 8, 7.5, 7, { solid: false, color: DARK });
    b.at(-59, -2, Math.PI / 2, () => {
      b.part('arch', 'stone', 0, -0.2, 0, 8, 7, 2, { color: 0x6a5a58, fixed: true });
      b.box('void', 0, 0, -1.2, 6, 5.4, 0.4, { fixed: true });
      b.box('gold', 0, 6.9, 0.4, 8.4, 0.5, 2.2, { color: GOLD, solid: false });
      // broken chains that once barred it
      for (const s of [-1, 1]) { b.beam('rust', [s * 2.8, 4.6, 1.2], [s * 0.9, 2.2, 1.5], 0.22); b.beam('rust', [s * 0.9, 2.2, 1.5], [s * 1.1, 0.3, 1.6], 0.22); }
      b.torch(-3.6, 1.8, 2, 0, EMBER); b.torch(3.6, 1.8, 2, 0, EMBER);
    }, 0);
    b.door(-56.5, -2, 'underforge', 'Descend into the Underforge', Math.PI / 2);
    b.arrive(-51.5, -2, 'underforge', Math.PI / 2);
    b.spot('lore', -50, -5.5, { title: 'Notice, nailed and renailed', text: 'By order of the Thane, the lower forges are sealed. The stone golems remain active on the anvil floor, hammering out forgotten patterns without new commands.' }, 0);
    // secret: a ledge under the Grand Span
    flight(-41, -7.6, 0, -49.5, -5, 0, 1.6, { color: 0x44404a });
    b.box('darkstone', -41, -0.5, -8, 4, 0.5, 4, { walk: true, solid: false, color: 0x3c3840 });
    flight(-39.5, -8, 0, -9, -8.3, -0.6, 1.4, { color: 0x44404a });
    b.box('darkstone', -4, -1.1, -8, 10, 0.5, 4.5, { walk: true, solid: false, color: 0x3c3840 });
    b.chest(-1.5, -9, 3, { y: -0.6, hidden: true });
    b.grave(-5, -9, 0.3);
    b.spot('lore', -5, -7.6, { title: 'A mason\'s last mark', text: 'The Grand Span closed on schedule, though Orm never returned from the scaffolding. We laid his spare mallet beside his stone and told the Thane he had departed for Glimmerdeep to seek crystal.' }, -0.6);

    // ================================================================ STONE WARD (h 12)
    // west: clan houses on a crooked lane
    const clan = (x: number, z: number, yaw: number, w: number, d: number, floors: number, wc: number, roof: 'hip' | 'gable' | 'flat', rc: number) =>
      b.house({ x, z, yaw, w, d, floors, wall: 'stone', wallColor: wc, roof, roofMat: 'slate', roofColor: rc, use: 'home', base: 'darkstone', frame: 'darkstone', frameColor: TRIM, roofH: roof === 'flat' ? 1 : 2.6 });
    clan(-46, -18, 0, 8, 7, 2, 0x6a6468, 'hip', 0x44303a);
    clan(-35, -19, 0.1, 7, 7, 1, 0x585a64, 'gable', 0x3a4656);
    clan(-25, -17.5, -0.08, 8, 6, 2, 0x70645c, 'flat', 0x4a4a54);
    clan(-47, -33, 0.25, 7.5, 6.5, 1, 0x605c66, 'gable', 0x503038);
    clan(-35, -34.5, 0, 8, 6, 2, 0x66646c, 'hip', 0x3a4050);
    clan(-23.5, -33.5, -0.1, 7, 6.5, 1, 0x5a5660, 'gable', 0x3e3a4a);
    b.well(-30, -26);
    on(-18, -27, () => b.brazier(0, 0, 1));
    on(-41, -26, () => b.lamp(0, 0));
    // temple of the Deep Hearth
    b.house({ x: -13, z: -29, yaw: Math.PI / 2, w: 9, d: 11, floors: 2, wall: 'whitestone', wallColor: 0x8a8488, roof: 'gable', roofMat: 'tile', roofColor: 0x7a3420, use: 'temple', frame: null, windows: true, lit: 0xff8a40 });
    npc(-6, -27, 12, { name: 'Mother Brunhild Ashe', role: 'priest', race: 'durn', lines: ['The Deep Hearth below our stone has never cooled since the first kings laid their oaths. We draw warmth from it by day and keep vigilant watch over its vents by night.', 'Our ancestors carved the First King tall so his gaze might guard the valley approaches, yet lately his burning sockets seem fixed downward upon our own street.', 'Place a cold coal upon the shrine plate before climbing higher. It honors the old covenant and reminds the stone who still tends the flame.'] });
    // east: the barracks and drill yard
    b.house({ x: 19, z: -18, yaw: 0, w: 12, d: 8, wall: 'darkstone', roof: 'flat', roofMat: 'stone', use: 'barracks', frame: null });
    b.house({ x: 45, z: -20, yaw: -Math.PI / 2, w: 10, d: 7, wall: 'stone', wallColor: 0x585660, roof: 'gable', roofMat: 'slate', use: 'barracks' });
    on(29, -27, () => { for (const x of [-3, 0, 3]) { b.box('wood', x, 0, 0, 0.3, 1.9, 0.3); b.box('wood', x, 1.3, 0, 1.2, 0.2, 0.2, { solid: false }); b.sphere('thatch', x, 2.1, 0, 0.3, { solid: false }); b.spot('work', x, 1.3, { job: 'guard' }); } });
    for (const [x, z] of [[10, -26], [38, -26]] as const) b.banner(x, z, KORR, 7);
    npc(22, -12.8, 12, { name: 'Captain Torvek Ninefingers', role: 'guard', race: 'durn', lines: ['Lost the fourth finger holding a shield rim at the pass. Keep your grip tight.', 'Outriders report the frozen ranks beneath Watcher\'s Spire have shifted formation to face south toward Korrhold.', 'Crossing to Winterwatch takes heavy wool, oiled boots, and dry tinder. Travel light and keep moving before dusk.', 'No open fire casting on the upper terraces. We have enough molten slag in the Cleft below.'], quest: 'Carry a sealed warning over the pass to Winterwatch.' });
    clan(22, -34.5, 0, 8, 6, 1, 0x646068, 'gable', 0x44343a);
    clan(34, -34.5, 0, 7, 6, 2, 0x5c6068, 'hip', 0x34404e);
    clan(46, -34, -0.25, 7, 6, 1, 0x6a6260, 'flat', 0x4a4a54);
    on(12, -34, () => b.lamp(0, 0));

    // ================================================================ KINGS' SHELF (h 19)
    flight(0, -31, 12, 0, -46, 19, 11.5, { color: 0x8c8890 });
    for (const s of [-1, 1]) { on(s * 8, -33, () => b.brazier(0, 0, 1.4)); on(s * 8.5, -44, () => b.brazier(0, 0, 1.5)); }
    // colonnade and hall
    b.at(0, -57.5, 0, () => {
      b.building(17, 8, true, () => {
        b.box('darkstone', 0, -0.4, 0, 35, 0.6, 17, { walk: true, color: 0x55525c });
        b.box('stone', 0, 0, -8, 34, 10, 1.6, { color: DARK });
        for (const s of [-1, 1]) b.box('stone', s * 16.4, 0, -1, 1.4, 10, 13, { color: STONE });
        for (const x of [-15.5, -10.5, -5.5, 5.5, 10.5, 15.5]) {
          b.box('darkstone', x, 0, 7, 2.6, 0.9, 2.6, { color: DARK });
          b.cyl('whitestone', x, 0.9, 7, 0.95, 9, { color: 0x8e8a90 });
          b.box('gold', x, 9.9, 7, 2.4, 0.6, 2.4, { color: GOLD, solid: false });
        }
        b.box('stone', 0, 10.5, 7, 35, 1.8, 2.8, { color: 0x7a7680, solid: false });
        b.part('gable', 'slate', 0, 12.3, -0.5, 36, 6, 18, { color: 0x36404e, solid: false });
        b.box('gold', 0, 11.2, 8.5, 12, 0.5, 0.15, { color: GOLD, ghost: true });
        b.part('ring', 'gold', 0, 12.4, 8.9, 3.4, 3.4, 0.5, { color: GOLD, solid: false });
        b.part('crystal', 'ember', 0, 13, 9, 1.2, 2.2, 0.8, { color: 0xff4a18, glow: true, solid: false });
        // throne room
        b.box('cloth', 0, 0.22, 1, 3.4, 0.05, 13, { ghost: true, color: 0x6a1a18 });
        b.box('darkstone', 0, 0.2, -5.6, 7, 0.55, 3.2, { walk: true, color: DARK });
        b.box('darkstone', 0, 0.75, -5.9, 4.6, 0.5, 2.2, { walk: true, color: TRIM });
        b.box('gold', 0, 1.25, -6.1, 1.8, 0.7, 1.4, { color: GOLD });
        b.box('gold', 0, 1.25, -6.8, 2.2, 3.4, 0.35, { color: GOLD, solid: false });
        for (const s of [-1, 1]) b.part('pyramid', 'gold', s * 0.9, 4.6, -6.8, 0.6, 1.2, 0.4, { color: GOLD, solid: false });
        for (const x of [-12, -7.5, 7.5, 12]) b.statue(x, -5.4, 4.6 - Math.abs(x) * 0.08, 'stone', 0, x < 0 ? 'sword' : 'orb');
        for (const s of [-1, 1]) { b.torch(s * 3.2, 4, 2, 0.2); b.torch(s * 3.2, -2, 2, 0.2); b.table(s * 9, 2, Math.PI / 2, 0.2); b.table(s * 9, -0.2, Math.PI / 2, 0.2); }
        b.light(0, 5, -4, 0xffb060, 1.2, 16);
        b.spot('work', 0, -3.5, { job: 'ruler' }, 0.75);
        b.spot('sit', -9, 3.2, {}, 0.2); b.spot('sit', 9, 3.2, {}, 0.2);
        // behind the back wall: the vault of the oath-rings, reached past the last statue
        b.chest(-14, -6.6, 4, { y: 0.2, hidden: true });
      });
    });
    npc(0, -59.5, 19.2, { name: 'Thane Durra Vhalgrim', role: 'ruler', race: 'durn', weapon: 'hammer', lines: ['I hold the high seat where my mothers sat before me, though the stone beneath this dais feels colder than our chronicles claim.', 'The Crown at Vael Auren demands higher tariffs on smelted ore, while the Chain brokers send buyers seeking cheap pit labor. My answer to both envoys weighs forty pounds of forged iron.', 'Beneath Watcher\'s Spire sits an ancient king who swore mutual defense with Korrhold and never kept the peace of his grave.', 'Reclaim the Underforge cleanly and every anvil in this hold rings rich again; break the seals carelessly and the red glow rises through our floors.'], quest: 'Still the golems of the Underforge so the lower forges can be reclaimed.' });
    npc(9, -54, 19.2, { name: 'Loremaster Ebbo', role: 'scribe', race: 'durn', lines: ['Each sovereign of Korrhold receives a carved effigy upon this shelf. Count the stone figures, then count the names entered in our lineage ledger, and consider why one king lacks a face.', 'Old Vael Auren contracted our master masons to vault its great dome, defaulted on the final silver stipend, and collapsed within the decade.', 'The megalithic table to the south served as a formal treaty hall. Our archive preserves the full proceedings, brief though they are.'] });
    b.spot('lore', -12, -52, { title: 'Plinth of the Nameless King', text: 'The royal name has been chiseled clean from the granite. Scratched below in hasty script: he marched up to the Spire with his entire host to battle the winter, and the winter kept them all.' }, 19.2);
    for (const s of [-1, 1]) {
      b.tower(s * 29, -52, { r: 3.2, h: 16, mat: 'stone', color: 0x62626c, top: 'spire', roofColor: 0x36404e, square: true, lit: 0xff8a40 });
      b.statue(s * 21, -46, 8, 'whitestone', 0, 'sword');
    }
    b.spot('guard', -7, -46.5, {}, 19); b.spot('guard', 7, -46.5, {}, 19);

    // ================================================================ mountain crown
    const peaks: [number, number, number, number][] = [[-46, -78, 16, 30], [-24, -86, 20, 40], [2, -92, 26, 52], [30, -84, 18, 36], [52, -74, 15, 26], [-68, -46, 14, 22], [70, -40, 14, 24], [-72, -10, 12, 18], [73, -4, 12, 16]];
    for (const [x, z, w, h] of peaks) on(x, z, () => {
      b.part('pyramid', 'darkstone', 0, -6, 0, w * 1.3, h * 0.8, w * 1.3, { color: 0x4a4c58, yaw: (x % 5) * 0.3 });
      b.part('pyramid', 'snow', 0, -6 + h * 0.8 * 0.6, 0, w * 1.3 * 0.42, h * 0.8 * 0.41, w * 1.3 * 0.42, { color: 0xd0dae6, yaw: (x % 5) * 0.3, solid: false });
      b.rocks(0, w * 0.5, w * 0.5, 4, 1.5, 3.5, 'darkstone');
    });
    for (const [x, z] of [[-64, 14], [-70, 22], [66, 18], [72, 8], [-62, -30], [62, -28], [-50, -66], [50, -64], [-58, -56]] as const) b.grove('pine', x, z, 5, 5, 0.6, 1.1);
    // a frozen prospector high on the east shoulder, reached by planks from the Stone Ward
    flight(51, -13.5, 12, 51, -28, 21, 1.6, { color: 0x6a5238 });
    b.box('plank', 55, 20.6, -29.5, 9, 0.4, 4, { walk: true, solid: false });
    for (const x of [51, 55, 59]) for (const z of [-31, -28]) b.box('wood', x, 0, z, 0.3, 20.6, 0.3, { solid: false });
    b.chest(58.3, -30.5, 4, { y: 21, hidden: true });
    b.spot('lore', 56, -28.5, { title: 'Frost stiff journal', text: 'Spotted from the ridge: a blue beacon burning inside the Spire while armed figures in the snowfield below formed into marching ranks. Descending to warn the Thane as soon as warmth returns to my heels.' }, 21);
    b.tent(53.8, -30,  Math.PI / 2, 0x5a4a3a, 0.6, false);

    // wildlife of the slopes
    b.lair(-64, 58, 'wolf', 3, { level: 7, radius: 8 });
  },
});
