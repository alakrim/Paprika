import type { Pt } from '../builder';
import { defineLocation } from '../location';

// Brackenford: the player's home. A brook (the Sallow) drops from a spring in the north-east,
// turns the mill, slides under a mossy stone bridge and runs on toward the Auren. Four roads meet
// at a small green: north to the capital (framed by cypresses and the old King's Stile), south over
// the bridge, east through the ford, west past the smithy. A war took many of its young people.

const BROOK: Pt[] = [[37, -47], [32, -32], [28, -16], [26, -3], [19, 8], [8, 15], [-4, 18], [-16, 19], [-30, 23], [-44, 31], [-56, 35]];
const WATER = -0.7;

export default defineLocation({
  id: 'brackenford',
  tagline: 'A quiet ford by the turning mill, though half the young folk never walked back from the north.',
  settlement: { faction: 'crown', pop: 16, races: { human: 8, durn: 1, fenling: 1 }, wealth: 2, yields: { food: 3, wood: 1, cloth: 1 } },

  terrain(t) {
    // gentle knolls: the windmill hill, the churchyard rise, the spring bank
    t.hill(46, 14, 15, 2.6);
    t.hill(-33, -27, 17, 1.4);
    t.hill(41, -52, 13, 4.2);
    t.river(BROOK, 6, 1.2, WATER);
    t.lake(36, -46, 4.5, 1.4, WATER, 0.1);
    // the ford: shallow gravel you can wade
    t.sculpt(27, -5, 6, (_x, _z, h, d) => (h < WATER ? h + (WATER - 0.35 - h) * Math.min(1, (6 - d) / 2.5) : h));
    t.paint(27, -5, 5.5, 'gravel');

    // green and streets
    t.paint(-7, -5, 11, 'dirt', 0.3);
    t.road([[-20, -55], [-15, -40], [-9, -25], [-7, -10]], 4, 'cobble');
    t.road([[-7, -8], [-9, 3], [-13, 11]], 4, 'cobble');
    t.road([[-19, 28], [-25, 36], [-36, 45]], 3.8, 'path');
    t.road([[-7, -6], [6, -7], [18, -6], [22, -5]], 3.6, 'path');
    t.road([[32, -5], [42, -7], [57, -8]], 3.2, 'path');
    t.road([[-9, -4], [-22, 0], [-38, 4], [-57, 9]], 3.4, 'path');
    t.road([[-10, -14], [-20, -13], [-25, -12]], 2.4, 'cobble', false);
    t.road([[-18, 27], [-6, 27], [10, 25], [26, 18], [40, 14]], 2.2, 'dirt', false);
    t.road([[24, -8], [20, -18], [23, -30], [27, -42]], 1.6, 'dirt', false);

    // fields south of the water
    t.paintRect(-2, 40, 20, 17, 'wheat', 0.08);
    t.paintRect(19, 36, 15, 14, 'farm', -0.14);
    t.paintRect(36, 30, 13, 12, 'wheat', -0.4);
    t.paintRect(-43, 20, 13, 11, 'farm', 0.2);
    t.paintRect(-42, -9, 12, 12, 'meadow');
    t.paint(46, 14, 8, 'meadow');
    t.paint(-33, -27, 9, 'flowers');
    t.paint(40, -48, 9, 'moss');
  },

  build(b) {
    const plaster = 0xc2ae8c;

    // ---------------- the tavern: The Grandmother Oak, built around the tree that would not move
    b.house({ x: 7, z: -19, w: 14, d: 10, floors: 2, use: 'tavern', roof: 'hip', roofMat: 'tile', roofColor: 0x8c3f28, wall: 'plaster', wallColor: 0xc9b089, sign: 0x5a7a3a, chimney: true, roofH: 4.2 });
    b.tree('giant', 10.2, -20.8, 0.66);
    b.lamp(3.5, -12.5, 0xffb060, 2.6);
    b.bench(1.5, -13, 0); b.table(11.5, -11.2, 0.2); b.bench(11.5, -10, Math.PI); b.barrel(14.5, -14.5); b.barrel(15.2, -15.6); b.crate(15, -13.4, 0.7);
    // ribbons tied on a rail under the branches, one for each who did not come back
    for (let i = 0; i < 9; i++) b.cloth(14.9 + (i % 3) * 0.05, 1.1, -24.5 + i * 0.75, 0.18, 0.9, i % 4 === 0 ? 0xd8d0c0 : 0x8a2f2a, { yaw: Math.PI / 2 });
    b.beam('wood', [14.9, b.g(14.9, -25) + 2.05, -25], [14.9, b.g(14.9, -18) + 2.05, -18], 0.1);
    for (const z of [-25, -18]) b.box('wood', 14.9, b.g(14.9, z), z, 0.18, 2.2, 0.18);

    // ---------------- temple of the Low Flame, with its bell tower and too-full churchyard
    b.house({ x: -29, z: -12, yaw: Math.PI / 2, w: 7, d: 11, use: 'temple', wall: 'whitestone', frame: null, roof: 'gable', roofMat: 'slate', roofColor: 0x4a5668, lit: 0xffc878, h: 3.8 });
    b.tower(-30, -19.5, { r: 1.7, h: 11, mat: 'whitestone', square: true, top: 'spire', roofMat: 'slate', lit: 0xffc878 });
    for (let row = 0; row < 3; row++) for (let i = 0; i < 5; i++) if (!(row === 2 && i > 2)) b.grave(-45 + row * 3.4 + b.rng.range(-0.3, 0.3), -30 + i * 2.6 + row, Math.PI / 2);
    b.fence([[-48, -33], [-34, -33], [-34, -22]], 1.0, 'iron');
    b.fence([[-48, -33], [-48, -16], [-39, -16]], 1.0, 'iron');
    b.tree('willow', -44, -35, 1.1); b.tree('cypress', -35, -30, 0.9);
    // one fresh grave, candles still burning
    b.box('earth', -37.5, b.g(-37.5, -19.5) - 0.05, -19.5, 2, 0.3, 0.9, { solid: false, color: 0x3a2a1a });
    b.torch(-36.2, -19.5, 0.35, undefined, 0xffc060);
    b.lore(-37.5, -18.4, 'A fresh marker', 'Tam Reeve. Went north to haul water up the capital\'s hill and was buried beneath it. Carved small below the dates: ask what walks beneath Vael Auren.');

    // ---------------- smithy, open-fronted yard on the west road
    b.house({ x: -28, z: -2.5, w: 8, d: 6, use: 'smith', wall: 'stone', wallColor: 0x7c746c, roof: 'gable', roofMat: 'slate', sign: 0x44464e, chimney: true });
    b.box('plank', -21, b.g(-21, -3) + 2.5, -3, 4.4, 0.12, 4.6, { roll: -0.12, solid: false });
    for (const [x, z] of [[-19.2, -0.9], [-19.2, -5.1]] as const) b.box('wood', x, b.g(x, z), z, 0.2, 2.35, 0.2);
    b.brazier(-21.5, -4, 0.7);
    b.box('metal', -21, b.g(-21, -2), -2, 0.8, 0.7, 0.35);
    b.barrel(-23, -5.6); b.cart(-33, 3, Math.PI / 2, 'empty');

    // ---------------- the green: well, stalls, shrine, notice post
    b.well(-6, -6);
    b.shrine(-14, -16, 'Brackenford Green');
    b.stall(-1, 0.5, Math.PI, 0x9a3a2a, 'food');
    b.stall(3.4, -1.2, Math.PI - 0.25, 0x3a5a7a, 'cloth');
    b.stall(-15, -5.5, Math.PI / 2, 0x6a7a3a, 'metal');
    b.sacks(1.6, 2); b.crate(5.4, 0, 0.8); b.crate(5.6, 0.9, 0.6);
    b.bench(-3, -10, 0.2);
    b.lamp(-11.5, -9.5); b.lamp(-3.5, 4.5);
    b.box('wood', -10.5, 0, -2, 0.18, 1.8, 0.18); b.box('plank', -10.5, 0.9, -1.9, 1.3, 0.9, 0.1, { solid: false }); b.box('paper', -10.6, 1.1, -1.83, 0.5, 0.55, 0.04, { ghost: true });
    b.lore(-10.5, -0.8, 'Crown notice', 'By order of the Seat at Vael Auren, the war levy is doubled, and households of the fallen are not exempt. Someone has scraped at the bottom line until raw wood shows.');

    // ---------------- the mill and its wheel
    b.house({ x: 8.5, z: 6.5, yaw: Math.PI, w: 8, d: 7, floors: 2, use: 'mill', wall: 'stone', wallColor: 0x8a8070, frame: 'darkwood', roof: 'gable', roofMat: 'thatch', chimney: false });
    b.waterwheel(8.5, 11.2, Math.PI / 2, 2.7, 1.4);
    b.box('wood', 8.5, 1.3, 11, 0.25, 0.25, 2, { solid: false });
    b.box('stone', 4.9, -2, 11.5, 0.7, 2.4, 3); b.box('stone', 12.1, -2, 11.2, 0.7, 2.4, 3);
    b.sacks(3.4, 6); b.cart(14.5, 2, -0.5, 'crates'); b.barrel(3.6, 9);

    // ---------------- the mossy bridge
    b.bridge([-12.3, 10.5], [-19, 28], { w: 4.6, mat: 'stone', hump: 1.35, color: 0x74786a });
    for (const [x, z, s] of [[-12, 13.5, 0.8], [-19.3, 24, 1], [-13.6, 22.5, 0.6], [-17.8, 14.5, 0.7]] as const) b.part('rock', 'moss', x, b.g(x, z) - 0.3, z, s * 2, s, s * 1.6, { color: 0x4e6a30, solid: false });
    for (let i = 0; i < 9; i++) { const u = (i + 0.5) / 9; const x = -12.3 - 6.7 * u, z = 10.5 + 17.5 * u, s = i % 2 ? 1 : -1; b.part('box', 'moss', x + s * 2.15, Math.sin(u * Math.PI) * 1.35 + b.g(-12.3, 10.5) * (1 - u) + b.g(-19, 28) * u + 0.82, z + s * 0.82, 0.34, 0.1, 1.5, { yaw: -0.37, color: 0x52702e, solid: false }); }
    for (const [x, z] of [[-10, 10], [-21.5, 28.5]] as const) b.lamp(x, z, 0xffb060, 2.2);
    // under the south arch: a biscuit tin of somebody's savings
    b.chest(-22.5, 23.6, 2, { hidden: true, yaw: 1.2 });
    b.lore(-21, 26, 'Scratched under the arch', 'If I am not back by harvest, keep the tin, Wenna. Never hand a single copper to the levy clerks.');

    // ---------------- the ford: stepping stones and a marker
    for (let i = 0; i < 6; i++) b.part('cyl', 'stone', 22.8 + i * 1.6, WATER - 0.5, -3.2 + Math.sin(i * 2) * 0.35, 1.05, 0.68, 1.05, { walk: true, color: 0x6a6e66 });
    b.box('stone', 21, b.g(21, -8.5) - 0.2, -8.5, 0.5, 1.6, 0.35, { roll: 0.06 });
    b.lore(21, -7.2, 'Ford stone', 'Flood notches climb half the shaft, and near the top an arrow points east: The giant fell that way, and the shrines in its palm still answer.');

    // ---------------- the spring: a ledge of rock, a thin fall, and a hollow behind it
    for (const [x, z, sx, sy, sz] of [[33, -51.5, 4.5, 5.5, 4], [40.5, -51, 4.5, 6.5, 4], [37, -54, 7, 5, 3.5], [31, -48.5, 2.5, 2.6, 2.5], [42.5, -46, 3, 3, 3]] as const)
      b.part('rock', 'stone', x, b.g(x, z) - 1.2, z, sx, sy, sz, { color: 0x666c60, yaw: x });
    b.box('stone', 36.8, 2.9, -51.6, 5.5, 1, 2.6, { color: 0x5c6258 });
    b.waterfall(36.8, -49.8, 0, 2.4, 4, -0.9);
    b.chest(36.8, -52, 3, { hidden: true, y: b.g(36.8, -52) });
    b.shroom(33.8, -46, 0.8, 0x7ad8b0); b.shroom(40, -45.6, 0.6, 0x7ad8b0);
    b.light(36.8, 1, -48.6, 0x7ac8d8, 0.6, 8);
    b.grove(['willow', 'birch'], 46, -44, 8, 5, 0.8, 1.1);

    // ---------------- homes, each one somebody's
    b.house({ x: -21, z: -25, yaw: Math.PI / 2 + 0.2, w: 7, d: 6, wall: 'plaster', wallColor: plaster, roof: 'gable', roofMat: 'thatch', lit: 0xffb45a });
    b.house({ x: -4, z: -32, yaw: -Math.PI / 2 - 0.15, w: 7.5, d: 6, floors: 2, wall: 'plaster', wallColor: 0xb89a78, roof: 'gable', roofMat: 'tile', roofColor: 0x7e3c2a });
    b.house({ x: 18, z: -34, yaw: -0.35, w: 6, d: 5.5, wall: 'plank', roof: 'gable', roofMat: 'thatch', roofColor: 0xa8843c });
    b.house({ x: -39, z: 14, yaw: 2.9, w: 8, d: 6, wall: 'plaster', wallColor: 0xaca084, roof: 'hip', roofMat: 'thatch' });
    b.house({ x: 40, z: -19, yaw: 0.25, w: 8, d: 6, wall: 'plank', wallColor: 0x80583a, roof: 'gable', roofMat: 'thatch' });
    b.house({ x: -31, z: 33, yaw: Math.PI / 2 + 0.5, w: 6.5, d: 6, wall: 'plaster', wallColor: 0xc0a47c, roof: 'gable', roofMat: 'thatch' });
    b.house({ x: 8, z: 29.5, yaw: Math.PI, w: 8, d: 6, use: 'stable', wall: 'plank', roof: 'gable', roofMat: 'thatch', roofColor: 0x8a6a34, windows: false });

    // ---------------- the Reeve house: a table set for one who is not coming
    b.house({ x: -24, z: 14.5, yaw: Math.PI, w: 6.5, d: 6, use: 'empty', beds: 0, wall: 'plaster', wallColor: 0x8e867a, roof: 'gable', roofMat: 'thatch', roofColor: 0x6e5c34, windows: false, chimney: true });
    b.table(-24, 14.5, 0); b.bed(-25.8, 15.8, Math.PI / 2);
    b.box('metal', -24.4, 0.95, 14.5, 0.3, 0.05, 0.3, { ghost: true }); b.box('glass', -23.7, 0.95, 14.6, 0.14, 0.3, 0.14, { ghost: true });
    b.torch(-23.2, 14.2, 0.25, 1, 0xffd080);
    b.lore(-24, 13, 'A table set for one', 'A fresh loaf sits beside a clean plate, while dust covers the chair rung where nobody has sat for two winters.');

    // ---------------- the burnt cottage and its cellar
    b.ruin(33, -27, 0.3, 6.5, 6, 2.8, 'darkstone', 0x4a4440);
    b.beam('char', [30.5, b.g(30.5, -28) + 0.2, -28], [35, b.g(35, -26) + 2.6, -26], 0.3);
    b.beam('char', [31, b.g(31, -24) + 0.1, -24], [36, b.g(36, -29) + 1.1, -29], 0.25);
    b.box('plank', 34.3, b.g(34.3, -29) + 0.02, -29, 1.3, 0.1, 1.3, { yaw: 0.4, solid: false, color: 0x3a2c20 });
    b.chest(34.3, -29, 1, { hidden: true });
    b.tree('dead', 38, -31, 0.9);

    // ---------------- the King's Stile: an old arch that frames the capital
    b.at(-14.8, -41, 0.33, () => {
      for (const s of [-1, 1]) { b.box('whitestone', s * 3.4, -0.5, 0, 1.6, 5.4, 1.6, { color: 0xa8a698 }); b.box('whitestone', s * 3.4, 4.9, 0, 2, 0.5, 2, { color: 0xbab6a6, solid: false }); }
      b.box('whitestone', -1.9, 5.4, 0, 4.6, 0.8, 1.3, { color: 0xaeac9c, solid: false });
      b.box('whitestone', 3.1, 5.4, 0, 2.2, 0.8, 1.3, { color: 0x9c9a8c, roll: 0.14, solid: false });
      b.part('rock', 'whitestone', 1.4, -0.2, 2.6, 1.6, 0.8, 1.2, { color: 0x9c9a8c });
      b.part('box', 'moss', -2.2, 6.2, 0, 3, 0.14, 1.4, { color: 0x56722e, solid: false });
      b.cloth(-3.4, 1.4, 0.86, 1.1, 3.2, 0x8a2f2a);
      b.lamp(-5.2, 1.5, 0xffa850, 2.4);
    });
    b.lore(-10.5, -39, "The King's Stile", 'Here a king first beheld his city and lifted off his crown to look. North up the road, that same city now sits beneath a broken circlet.');
    // the avenue stops short of the arch so the view north stays open
    for (const [x, z, k] of [[-16, -28, 1], [-1.5, -44, 0.9], [-19.5, -50, 0.85], [-23.5, -47, 0.8], [-6, -51, 0.95]] as const) b.tree('cypress', x, z, k);

    // ---------------- farms
    b.crops(19, 36, 13, 12, -0.14, 'cabbage');
    b.crops(-43, 20, 11, 9, 0.2, 'pumpkin');
    b.crops(36, 30, 10, 9, -0.4, 'vines');
    for (const [x, z] of [[-4, 37], [3, 44], [-8, 45]] as const) b.spot('work', x, z, { job: 'farmer' });
    b.fence([[-13, 31], [9, 33], [8, 50]], 1.0, 'rail');
    b.fence([[-13, 31], [-13, 49]], 1.0, 'rail');
    b.fence([[11, 45], [27, 43], [28, 30]], 0.9, 'rail');
    b.fence([[-48, -15], [-36, -15], [-36, -3], [-48, -3]], 1.1, 'rail');
    b.spot('work', -42, -9, { job: 'herder' });
    for (const [x, z] of [[-44, -11], [-40, -7], [-41, -12]] as const) { b.part('rock', 'cloth', x, b.g(x, z) + 0.3, z, 1.1, 0.75, 0.75, { color: 0xcfc6b2, solid: false }); b.sphere('fur', x + 0.6, b.g(x, z) + 0.9, z, 0.23, { color: 0x3a3028, solid: false }); }
    // scarecrow wearing a soldier's helmet
    b.box('wood', -3, 0, 41, 0.14, 1.9, 0.14); b.box('wood', -3, 1.3, 41, 1.5, 0.1, 0.1, { solid: false }); b.cloth(-3, 0.55, 41.06, 0.7, 0.9, 0x5a4a3a); b.dome('rust', -3, 1.85, 41, 0.28, 0.25, { solid: false });
    b.windmill(46, 14, -0.7, 0.9, 0xc4b090);
    b.sacks(42, 17); b.crate(43, 19.5, 0.7);

    // ---------------- the river landing where the story begins
    b.deck(-4, 22.6, 3, 4.6, WATER + 0.35, { posts: 2.5 });
    b.boat(-7.6, 19, Math.PI / 2 + 0.1, 0.75, undefined, WATER + 0.12);
    b.campfire(-9.5, 27.5);
    b.barrel(-1.5, 26); b.crate(-2.4, 26.4, 0.6);
    b.arrive(-6, 27, 'start', Math.PI);
    // a toy boat caught in the reeds downstream
    b.box('plank', -36, WATER + 0.02, 25.8, 0.25, 0.12, 0.6, { ghost: true }); b.cloth(-36, WATER + 0.1, 25.8, 0.3, 0.4, 0xd8d0c0);

    // ---------------- trees and stones along the water and the edges
    for (const [k, x, z, s] of [['willow', 1, 25, 0.9], ['willow', -30, 17, 1], ['willow', 23, 14, 0.85], ['willow', 34, -12, 0.9], ['oak', -52, 26, 1.1], ['oak', 30, 44, 1.2], ['maple', -18, 46, 1], ['maple', 24, -45, 1.1], ['birch', -52, -2, 1], ['oak', 49, -30, 1.1], ['maple', -40, 1, 0.9], ['oak', 50, 30, 1]] as const) b.tree(k, x, z, s);
    b.grove(['oak', 'birch', 'maple'], -36, -46, 9, 9, 0.8, 1.2);
    b.grove(['oak', 'maple'], 8, -50, 9, 8, 0.8, 1.2);
    b.grove(['bush'], -26, 27, 4, 5, 0.6, 0.9);
    b.grove(['bush'], 20, 20, 5, 5, 0.6, 0.9);
    for (let i = 2; i < BROOK.length; i++) { const [x, z] = BROOK[i]; if (Math.abs(x + 14) < 8 || Math.abs(x - 8) < 7 || Math.abs(z + 4) < 6) continue; b.rock(x + 2.2, z + (i % 2 ? 3.4 : -3.6), 0.7, 'stone', 0x646a58); }

    // ---------------- people
    b.npc(-11, 9, { name: 'Wenna Reeve', role: 'widow', lines: ['I wait near the bridge because Tam always crossed this way coming home from the fields.', 'The levy clerks marched him north and sent back a tally number on scrap parchment.', 'If you travel to Vael Auren, search the vaults underneath. They stack the poor deep in the walls and seal the rich deeper still.', 'They dragged you half drowned out of this very brook, you know. Eat a crust before you take the road.'], quest: 'Learn what happened to Tam Reeve beneath Vael Auren.' });
    b.npc(5, -11.5, { name: 'Oddo Bramble', role: 'innkeeper', race: 'durn', shop: 'general', lines: ['Watch your shins on that root by the hearth; it trips every stranger twice.', 'My grandmother framed the taproom around the oak, and the trunk keeps pushing our floorboards crooked every spring.', 'Drovers brag about seven timber floors at the crossroads inn, yet half their beams groan when a cart rolls past.', 'Three coppers buys a dry pallet upstairs, or two if you clear the flour beetles out of the pantry.'] });
    b.npc(-20.5, -1.5, { name: 'Hesk the Smith', role: 'smith', shop: 'smith', weapon: 'hammer', lines: ['Ten years back I spent half my mornings hammering ploughshares and gate hinges.', 'Nowadays the Crown buys spearheads by the cask and pays in clipped silver without asking where they go.', 'The horned smiths east of the red sand temper cleaner steel than anyone in this valley, though I wouldn\'t say so in front of the bailiff.', 'Wipe your blade dry after crossing the ford. Brook mist pits iron faster than sweat.'] });
    b.npc(-26, -13, { name: 'Sister Amaranth', role: 'priest', lines: ['We keep the altar flame small to remind the parish that patience outlasts pride.', 'Fifteen headstones in two years. I have stopped asking the quarryman to carve them one at a time.', 'A pale wraith paces inside the bone orchard to the north after dusk. Keep your distance and do not answer if it hails you.', 'The King\'s Stile split down its keystone the same night the crown broke in Vael. I heard the stone crack from the bell tower.'] });
    b.npc(5, 4, { name: 'Perrin Flour', role: 'miller', lines: ['While the brook turns that wheel, Brackenford eats. When ice locks the paddles, we tighten our belts.', 'Something bright catches the afternoon sun behind the upper spring, though my shoulders are too wide to squeeze behind the fall.', 'Saltmere buyers pay double for fine ground wheat, if you can stomach dealing with Saltmere factors.'] });
    b.npc(-5, 23, { name: 'Little Nim', role: 'child', race: 'fenling', lines: ['My bark boat floated under the bridge arch and never came out downstream.', 'Somebody hid a tin box under the stone curve, though I only peeked inside and left the coins alone.', 'That scarecrow out in the wheat wears an old iron helmet from the northern levy.'] });
    b.npc(24, -1.5, { name: 'Old Carrow', role: 'guard', weapon: 'spear', lines: ['One spearman to guard a whole river ford. That is what the Crown calls a garrison.', 'Outlaws have fortified the ruined keep to the southwest. Keep your purse inside your coat if you ride near it.', 'East road runs straight to the fallen giant. Folk climb its stone arm for offerings, though I wouldn\'t trust the footing.'] });
    b.spot('guard', 25, -9); b.spot('guard', -18, -44);
    b.spot('patrol', -7, -5); b.spot('patrol', -18, 30); b.spot('patrol', 30, -5); b.spot('patrol', -30, 4);
    b.lair(44, -36, 'boar', 2, { level: 1 });
  },
});
