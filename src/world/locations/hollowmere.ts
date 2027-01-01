import { defineLocation } from '../location';
import { Builder, shade, Pt } from '../builder';
import { lerp, TAU } from '../../core/math';

// Hollowmere: fenling houses on legs over a black mere. Boardwalks meet at the Knot; north of it the bell
// gallows stands over the water, its second bell lying drowned below. Witch-lights mark what the walks do not reach.

const W = -1.6; // water, relative to base
const D = -0.55; // deck height
const PLANK = 0x6a5238, REED = 0x8a7c44, WITCH = 0x6affb0, COLD = 0x78d8ff, WARM = 0xffa048;

export default defineLocation({
  id: 'hollowmere',
  tagline: 'Fenling thatch huts perched on stilts above a dark mere threaded by lantern boardwalks.',
  settlement: { faction: 'fen', pop: 14, races: { fenling: 9, human: 1 }, wealth: 1, yields: { fish: 5, herbs: 3 } },

  terrain(t) {
    t.lake(0, 0, 40, 2.6, W, 0.14);
    // a few firm tussocks
    const isle = (x: number, z: number, r: number) => { t.sculpt(x, z, r + 3, (_a, _b, old, d) => (d < r ? D - 0.1 : lerp(D - 0.1, old, (d - r) / 3))); t.paint(x, z, r + 1, 'moss', 0.2); };
    isle(21, 13, 5.5);
    isle(-27, -24, 4);
    isle(30, 31, 2.6);
    t.paintFn(0, 0, 58, (x, z, d) => (d > 40 && Math.sin(x * 0.31) + Math.cos(z * 0.27) > 0.9 ? 'mud' : null));
  },

  build(b) {
    const spot = (k: Parameters<Builder['spot']>[0], x: number, z: number, y: number, d: Record<string, any> = {}) => b.spot(k, x, z, d, y);
    const npc = (x: number, z: number, y: number, d: Parameters<Builder['npc']>[2]) => b.spot('npc', x, z, d, y);

    const walk = (pts: Pt[], w = 2.2, shore = false, rail = false) => {
      for (let s = 0; s < pts.length - 1; s++) {
        const [ax, az] = pts[s], [bx, bz] = pts[s + 1], L = Math.hypot(bx - ax, bz - az), yaw = Math.atan2(bx - ax, bz - az);
        const n = Math.ceil(L / 0.9), sx = Math.cos(yaw), sz = -Math.sin(yaw);
        const y0 = shore && s === 0 ? b.g(ax, az) + 0.05 : D;
        for (let i = 0; i < n; i++) {
          const u = (i + 0.5) / n, x = lerp(ax, bx, u), z = lerp(az, bz, u);
          const top = shore && s === 0 ? lerp(y0, D, Math.min(1, u * 1.5)) : D;
          b.box('plank', x, top - 0.16, z, w * (0.92 + ((i * 13) % 5) * 0.035), 0.16, L / n - 0.06, { yaw: yaw + (((i * 7) % 5) - 2) * 0.025, walk: true, solid: false, color: shade(PLANK, 0.82 + ((i * 11) % 7) * 0.065) });
          if (i % 4 === 1) for (const k of [-1, 1]) b.box('wood', x + sx * k * (w / 2 - 0.08), top - 3.2, z + sz * k * (w / 2 - 0.08), 0.2, 3.4 + ((i + k) % 3) * 0.2, 0.2, { solid: false, color: 0x4a3626 });
          if (rail && i % 4 === 1) for (const k of [-1, 1]) b.beam('rope', [x + sx * k * (w / 2), top + 0.15, z + sz * k * (w / 2)], [x + sx * k * (w / 2) + Math.sin(yaw) * 3.4, top + 0.15, z + sz * k * (w / 2) + Math.cos(yaw) * 3.4], 0.06);
        }
        // fill the elbow
        if (s > 0) b.cyl('plank', ax, D - 0.165, az, w * 0.55, 0.16, { walk: true, color: PLANK });
      }
    };

    const lantern = (x: number, y: number, z: number, color = WARM, power = 1) => {
      b.box('wood', x, y - 2.2, z, 0.14, 2.2, 0.14, { solid: false });
      b.box('wood', x + 0.25, y - 0.1, z, 0.6, 0.1, 0.1, { solid: false });
      b.sphere('glow', x + 0.5, y - 0.45, z, 0.22, { glow: true, color, solid: false });
      b.light(x + 0.5, y - 0.4, z, color, power, 11, { night: color === WARM, flicker: 0.3 });
    };
    const witch = (x: number, y: number, z: number, color = WITCH, lit = true) => {
      b.sphere('glow', x, y, z, 0.36, { glow: true, color, solid: false, ghost: true });
      for (let i = 0; i < 3; i++) b.sphere('glow', x + Math.sin(i * 2.1 + x) * 0.7, y - 0.5 - i * 0.25, z + Math.cos(i * 2.1 + x) * 0.7, 0.07, { glow: true, color, solid: false, ghost: true });
      if (lit) b.light(x, y, z, color, 1.6, 13, { flicker: 0.45 });
    };

    /** A fenling hut on its own deck: round-shouldered, deep thatch, door to +z. */
    const hut = (x: number, z: number, yaw: number, w: number, d: number, o: { use?: 'home' | 'tavern' | 'shop' | 'alchemist'; beds?: number; roof?: number; wall?: number; sign?: number } = {}) => {
      b.at(x, z, yaw, () => {
        // porch and legs
        b.box('plank', 0, -0.25, 0.9, w + 1.2, 0.25, d + 2.8, { walk: true, solid: false, color: PLANK });
        for (const a of [-1, 1]) for (const c of [-1, 0, 1]) b.beam('wood', [a * (w / 2 + 0.3) * 1.15, -3.6, c * (d / 2 + 0.6) * 1.1], [a * (w / 2), 0, c * (d / 2)], 0.3, { color: 0x44301f });
        b.building(w / 2, d / 2, true, () => {
          const wc = o.wall ?? 0x5e5030, H = 2.5;
          b.box('thatch', 0, 0, -d / 2, w, H, 0.25, { color: wc });
          for (const s of [-1, 1]) { b.box('thatch', s * w / 2, 0, 0, 0.25, H, d, { color: shade(wc, 0.9) }); b.box('thatch', s * (w / 4 + 0.4), 0, d / 2, w / 2 - 0.8, H, 0.25, { color: wc }); }
          b.box('wood', 0, 2.0, d / 2, 1.7, 0.5, 0.3, { solid: false });
          for (const a of [-1, 1]) for (const c of [-1, 1]) b.box('wood', a * w / 2, 0, c * d / 2, 0.3, H + 0.2, 0.3, { solid: false });
          b.part('hip', 'thatch', 0, H - 0.25, 0, w + 1.5, Math.min(w, d) * 0.55, d + 1.5, { color: o.roof ?? REED, solid: false });
          b.part('gable', 'thatch', 0, H - 0.25 + Math.min(w, d) * 0.5, 0, w * 0.55, 0.9, 1.2, { color: shade(o.roof ?? REED, 0.8), solid: false });
          for (const s of [-1, 1]) b.beam('wood', [s * w * 0.22, H + Math.min(w, d) * 0.42, 0], [s * w * 0.4, H + Math.min(w, d) * 0.55 + 1.3, 0], 0.16);
          for (const s of [-1, 1]) b.box('glow', s * (w / 2 + 0.02), 0.9, 0, 0.1, 0.7, 0.7, { night: true, color: 0xffb050, ghost: true });
          b.box('glow', -w / 4 - 0.4, 0.9, d / 2 + 0.14, 0.6, 0.7, 0.05, { night: true, color: 0xffb050, ghost: true });
          b.light(0, 1.8, 0.5, WARM, 0.8, 7, { night: true });
          if (o.sign !== undefined) b.cloth(1.6, 0.5, d / 2 + 0.3, 0.8, 1.6, o.sign);
          const use = o.use ?? 'home';
          b.spot('home', 0, 0, { beds: o.beds ?? 2 });
          if (use === 'tavern') { b.box('wood', 0, 0, -d / 2 + 1.3, w * 0.55, 1, 0.6); b.barrel(w / 2 - 0.7, -d / 2 + 0.7, 0); b.table(-w / 4, 0.4, 0, 0); b.table(w / 4, 0.4, 0, 0); b.spot('work', 0, -d / 2 + 0.7, { job: 'innkeeper' }); b.spot('tavern', -w / 4, 1.2); b.spot('tavern', w / 4, 1.2); b.spot('tavern', 0, -d / 2 + 2.2); }
          else if (use === 'alchemist') { b.shelf(-0.8, -d / 2 + 0.5, 0, true); b.shelf(1, -d / 2 + 0.5); b.part('sphere', 'metal', -w / 4, 0, 0.2, 0.9, 0.8, 0.9, {}); b.light(-w / 4, 1.1, 0.2, WITCH, 0.6, 5); b.spot('work', 0, -0.6, { job: 'alchemist' }); }
          else if (use === 'shop') { b.box('wood', 0, 0, -0.2, w * 0.5, 0.9, 0.5); b.shelf(0, -d / 2 + 0.5); b.spot('work', 0, -0.9, { job: 'merchant' }); b.spot('market', 0, 0.8, { goods: 'food' }); }
          else { b.bed(-w / 2 + 0.8, -d / 2 + 1.2, 0); b.table(w / 2 - 1, 0, Math.PI / 2); }
        });
        b.spot('sit', -w / 2 + 0.3, d / 2 + 1.2);
      }, D);
    };

    /** eel traps and drying racks */
    const trap = (x: number, z: number, yaw: number, y = D) => { b.part('cone', 'rope', x, y + 0.25, z, 0.7, 1.4, 0.7, { pitch: Math.PI / 2, yaw, solid: false, color: 0x8a7448 }); b.part('ring', 'wood', x, y, z, 0.7, 0.7, 0.4, { yaw, solid: false }); };
    const rack = (x: number, z: number, yaw: number) => b.at(x, z, yaw, () => {
      for (const s of [-1, 1]) b.box('wood', s * 1.3, 0, 0, 0.14, 2.1, 0.14);
      b.box('wood', 0, 2, 0, 2.9, 0.1, 0.1, { solid: false });
      for (let i = 0; i < 7; i++) b.beam('scale', [-1.05 + i * 0.35, 2, 0], [-1.05 + i * 0.35 + 0.05, 0.9 + (i % 3) * 0.15, 0.03], 0.11, { color: 0x6a7a5a });
    }, D);

    // ================================================================ the Knot and its walks
    b.cyl('plank', 0, D - 0.2, 2, 7, 0.2, { walk: true, color: 0x5e4a32 });
    for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; b.box('wood', Math.sin(a) * 6.6, -4, 2 + Math.cos(a) * 6.6, 0.3, 4.3, 0.3, { solid: false }); }
    // road mouths
    walk([[40, -36], [30, -26], [18, -17], [8, -6], [3, -1]], 2.6, true, true);
    walk([[-50, 13], [-38, 10], [-24, 7], [-13, 2], [-6, 2]], 2.2, true, true);
    walk([[4, 6], [12, 9], [18, 12]], 2.2);
    walk([[-2, 8], [-5, 19], [-13, 26]], 1.9);
    walk([[-5, 19], [6, 25], [14, 27]], 1.8);
    walk([[18, -17], [28, -10], [30, -4]], 1.7);
    walk([[-24, 7], [-26, -4], [-24, -12]], 1.7);
    walk([[0, -5], [0, -13], [-2, -19]], 2.4, false, true);

    walk([[50, -17], [40, -11], [30, -4]], 2.4, true, true);
    walk([[4, -51], [8, -40], [2, -29]], 2.0, true, true);
    walk([[-5, 0], [-12.7, -4.5]], 1.9);
    walk([[5, 3], [10.4, 4.6]], 1.8);
    walk([[-6, 4], [-11, 10], [-17, 12.4]], 2.2);

    hut(-14, -8, 0.35, 5, 4.4, { roof: 0x8a7c44 });
    hut(12, 1, -0.5, 4.6, 4, { use: 'shop', roof: 0x6a7440, sign: 0x3a7a6a });
    hut(-14, 30, Math.PI - 0.5, 5.4, 4.6, { roof: 0x7a6a38 });
    hut(15.5, 30.5, Math.PI + 0.5, 4.6, 4.2, { roof: 0x8a6a40 });
    hut(33, -2, -1.3, 4.8, 4.2, { roof: 0x66703c });
    hut(-25, -16, 0.2, 4.6, 4, { use: 'alchemist', roof: 0x5a6a48, sign: 0x58c890 });
    // the Sunk Lantern: the long house
    hut(-20, 15.5, 2.35, 9, 6, { use: 'tavern', beds: 6, roof: 0x94803c, wall: 0x6a5434, sign: 0xc88030 });
    lantern(-17.5, D + 3, 9, WARM, 1.2);
    npc(-17, 11, D, { name: 'Mudge Ninetoes', role: 'innkeeper', race: 'fenling', lines: ['Smoked eel pie, eel stew, salted eel skewers, and pickled river roe for travelers with silver.', 'The sunken choir bell tolled twice after midnight. Not our timber bell out front; that low drone came up from beneath the big church ruins.', 'A tall pale woman in the north mushroom beds pays silver for fresh bog myrtle. Take her coin and leave any pastry she offers untouched.', 'Pull a bench near the porch door so you have clear planks back to the main walk.'], shop: 'general' });
    npc(-25, -12.5, D, { name: 'Wenna Sallowmoss', role: 'alchemist', race: 'fenling', lines: ['Marsh light sealed in waxed glass keeps its glow for three evenings before fading and leaving foul damp inside the jar.', 'Peat water preserves wood, leather, and bone far longer than dry air ever could.', 'The old storm drains beneath Vael Auren still empty into our mere, yet some mornings the runoff pours clear as spring water.'], shop: 'alchemist' });
    npc(12, 4.2, D, { name: 'Pog Reedwhistle', role: 'merchant', race: 'fenling', lines: ['Hemp rope, iron boat hooks, tarred boots, and dry kindling wrapped in oilcloth.', 'Dragged a matched pair of calfskin boots out of an eel trap at dawn, still laced neatly to the ankle.', 'If you mean to visit the Sunken Choir, follow the west boardwalk and step high where the planks dip.'], shop: 'general' });

    // ================================================================ the bell gallows (landmark)
    b.cyl('plank', 0, D - 0.22, -24, 6, 0.22, { walk: true, color: 0x544030 });
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; b.box('wood', Math.sin(a) * 5.6, -4.5, -24 + Math.cos(a) * 5.6, 0.4, 4.6, 0.4, { solid: false }); }
    b.at(0, -26, 0, () => {
      for (const s of [-1, 1]) {
        b.beam('wood', [s * 4.6, -4, 1.4], [s * 1.9, 13.5, 0], 0.65, { color: 0x4a3424, solid: false });
        b.beam('wood', [s * 4.6, -4, -2.4], [s * 1.9, 13.5, -0.4], 0.55, { color: 0x3e2c20 });
        b.box('wood', s * 3.9, 0, 1.2, 0.7, 1.4, 0.7);
      }
      for (const y of [6.5, 10]) b.beam('wood', [-3.2 + y * 0.11, y, 0.6], [3.2 - y * 0.11, y + 0.3, 0.6], 0.35);
      b.beam('wood', [-3.4, 13.3, -0.2], [3.8, 14, -0.2], 0.75, { color: 0x3e2c20 });
      b.part('gable', 'thatch', 0, 14, -0.2, 8.6, 2.2, 4, { color: 0x6a6434, solid: false });
      // the bell that stayed
      b.beam('rope', [0, 13.4, 0], [0, 11.3, 0], 0.16);
      b.dome('metal', 0, 9.6, 0, 1.55, 1.9, { color: 0x7a8a5a, solid: false });
      b.cyl('metal', 0, 8.6, 0, 1.6, 1.05, { color: 0x6a7a50, solid: false, ghost: true });
      b.part('ring', 'gold', 0, 7.9, 0, 3.6, 1.4, 3.6, { color: 0xb09a48, solid: false });
      b.sphere('metal', 0, 8.2, 0, 0.45, { color: 0x3a3a30, solid: false });
      b.beam('rope', [0.3, 8.2, 0.3], [1.9, 1.4, 4.6], 0.09);
      // drying garlands of bone and reed, for the drowned
      for (let i = 0; i < 9; i++) { const x = -3 + i * 0.75; b.beam('rope', [x, 13.3, 0.3], [x, 11.6 - ((i * 5) % 4) * 0.35, 0.3], 0.04); b.sphere(i % 2 ? 'bone' : 'moss', x, 11.5 - ((i * 5) % 4) * 0.35, 0.3, 0.2, { solid: false }); }
      witch(0, 7.2, 0);
      for (const s of [-1, 1]) lantern(s * 3.4, 4.6, 1.6, WITCH, 1.6);
      b.light(0, 10, 5, 0xa8ffc8, 1.6, 18);
    }, 0);
    // the bell that did not: tilted in the shallows behind, glowing faintly
    b.part('dome', 'metal', 4.5, -2.6, -34, 4.4, 3.4, 4.4, { roll: 0.75, color: 0x5a7a58, solid: false });
    b.part('ring', 'gold', 5.6, -2.6, -34, 4.6, 2, 4.6, { roll: 0.75, color: 0x9a8a40, solid: false });
    witch(3, -0.4, -34, COLD);
    spot('pray', -2, -21.5, D); spot('pray', 1.5, -21, D);
    b.spot('lore', 2.8, -22.5, { title: 'The bell frame', text: 'Two bronze bells cast for the twin choirs. One hangs above the planks, while the second refused the rope and sank. When the drowned bell hums beneath the peat, the vault beneath the church has unlatched.' }, D);
    npc(-2.5, -23, D, { name: 'Grandmother Ooll', role: 'priest', race: 'fenling', weapon: 'staff', lines: ['I strike the high bell at dusk so drowned folk drifting under the reeds remember which way lies shore.', 'For three nights running the drowned sister has answered from the mud, though no living ringer stands beneath those arches.', 'The old cathedral priests sealed something dangerous inside their cellar and then let the floodwater in over the steps.'], quest: 'Go to the Sunken Choir and find what is waking in the vault beneath it.' });
    spot('work', -1, -23, D, { job: 'priest' });
    // secret: a low ledge beneath the bell deck, down a ladder of logs
    for (let i = 0; i < 4; i++) b.box('wood', -5.6 - i * 0.75, D - 0.25 - i * 0.22, -27, 0.9, 0.14, 1.6, { walk: true, solid: false });
    b.box('plank', -10, D - 1.02, -28, 3.4, 0.16, 3.4, { walk: true, solid: false, color: 0x4a3a28 });
    b.chest(-10.6, -28.8, 3, { y: D - 0.86, hidden: true });
    witch(-10, 0.3, -29, COLD, false);

    // ================================================================ market, smith islet, shrine islet
    for (const [x, z, yaw, col, goods] of [[-3.6, 0.3, 0.7, 0x4a7a5a, 'fish'], [3.8, 4.8, -1.9, 0x8a6a2a, 'fish'], [-1, 6.8, 3.1, 0x6a3a5a, 'potion']] as const) {
      b.at(x, z, yaw, () => {
        for (const s of [-1, 1]) b.box('wood', s * 1.3, 0, -0.5, 0.12, 2.3, 0.12, { solid: false });
        b.box('plank', 0, 0, 0.5, 2.6, 0.75, 0.7);
        b.part('box', 'cloth', 0, 2.1, 0.1, 3, 0.08, 1.9, { pitch: 0.28, color: col, solid: false });
        for (let i = 0; i < 6; i++) b.sphere(goods === 'fish' ? 'scale' : 'glass', -1 + i * 0.4, 0.85, 0.5, 0.13, { solid: false, color: goods === 'fish' ? 0x8aa0a8 : 0x58c8b0, night: goods === 'potion' });
        b.spot('market', 0, -0.5, { goods });
        b.spot('work', 0, -0.5, { job: 'merchant' });
      }, D);
    }
    b.well(23.5, 15.5);
    b.at(21, 11, 0, () => {
      b.part('taper', 'brick', -2.6, 0, -1.8, 1.6, 1.4, 1.6, {});
      b.box('glow', -2.6, 0.8, -0.95, 0.7, 0.4, 0.1, { glow: true, color: 0xff6a20, ghost: true }); b.light(-2.6, 1.8, -0.8, 0xff7028, 1, 9);
      b.box('metal', -0.8, 0, -1, 0.35, 0.55, 0.35); b.box('metal', -0.8, 0.55, -1, 0.9, 0.22, 0.35, { solid: false });
      b.spot('work', -0.8, 0, { job: 'smith' });
    });
    npc(19.5, 12.5, D, { name: 'Hobb Kettle', role: 'smith', race: 'human', lines: ['Settled out on this hummock for the perch fishing and stayed because nobody in the mere pries into a man\'s past.', 'Fen mist eats bare iron overnight, so buy tallow grease along with any blade you take off my rack.', 'Saltmere dealers pay fair coin for cured eel skin, and twice as much for silver rings pulled out of an eel\'s gullet.'], shop: 'smith' });
    b.shrine(20, 17, 'Hollowmere, on the Dry Hummock');
    for (const [x, z] of [[-27, -24], [30, 31]] as const) { b.tree('willow', x - 1.5, z - 1, 0.9); }
    // secret hummock: stepping logs from the alchemist's walk
    for (const [x, z] of [[-27, -18.5], [-28.3, -20.2], [-27.2, -21.9]] as const) b.cyl('bark', x, -3, z, 0.6, 3 + D, { walk: true });
    b.chest(-27.5, -25.5, 3, { hidden: true });
    b.statue(-29, -26, 2.2, 'stone', 0.7, 'robed');
    witch(-26, 0.7, -25.5);
    b.lore(-25.5, -23.5, 'An offering bowl full of rings', 'Left for the One Under: nine bronze rings, one elk tooth, and one tinker\'s ladle. Written on bark: kindly return that ladle to Pog at the stall, as it slipped from my pack by mistake.');
    // far hummock: only the lights know the way
    for (const [x, z] of [[18.5, 33.5], [21.5, 34.5], [24.5, 34], [27, 32.8]] as const) { b.cyl('bark', x, -3.4, z, 0.55, 3.4 + D - 0.05, { walk: true }); witch(x, 0.6, z, COLD, x === 24.5); }
    b.chest(31, 30.6, 4, { hidden: true });
    b.grave(29.3, 29.6, 0.4);
    b.lore(30, 32.2, 'A stone with no name', 'The thirteenth marsh light belonged to a peat cutter carrying a horn lantern while searching for the twelfth.');

    // ================================================================ docks, work, clutter
    walk([[30, -4], [31, 4], [29, 6]], 1.6);
    b.boat(26.5, -20, 0.8, 0.8, undefined, W + 0.05); b.boat(-8, 14, -0.4, 0.75, undefined, W + 0.05); b.boat(8, -15, 2.2, 0.7, undefined, W + 0.05); b.boat(-32, 2, 1.4, 0.8, undefined, W + 0.05);
    spot('dock', 29, 6, D); spot('dock', -13, 1, D);
    spot('work', 29, 5.5, D, { job: 'fisher' }); spot('work', -12, 1.5, D, { job: 'fisher' }); spot('work', 13, 26.5, D, { job: 'fisher' }); spot('work', 5, 3, D, { job: 'fisher' });
    rack(-4.5, 6.5, 0.9); rack(8.5, 24, -0.3); rack(-23, -9, 1.5);
    for (const [x, z, a] of [[3, -3, 0.3], [4, -2.2, 1.2], [3.6, -3.8, 2], [-13, 4.5, 0.8], [13, 25, 2.4], [29, 3, 0.1], [30, 3.8, 1.3], [-5, -1, 2.6]] as const) trap(x, z, a);
    // traps on floats out in the water
    for (const [x, z] of [[14, -30], [-20, -30], [36, 14], [-34, 22], [4, 36], [-7, -13]] as const) { b.box('wood', x, W - 0.6, z, 0.18, 2.4, 0.18, { solid: false }); b.cloth(x + 0.3, W + 1.1, z, 0.5, 0.6, 0xa83a2a); trap(x + 0.8, z + 0.4, x, W - 0.25); }
    for (const [x, z] of [[30, -26], [-38, 10], [6, -7], [-4, 9], [-5, 19], [0, -13], [28, -9], [-24, -3], [10, 9]] as const) lantern(x + 1.2, D + 2.7, z, WARM, 0.8);
    // gates where the walks leave land
    for (const [x, z, yaw] of [[39, -35, 2.35], [-48, 12.7, -1.4]] as const) b.at(x, z, yaw, () => {
      for (const s of [-1, 1]) { b.beam('wood', [s * 2.2, -1, 0], [s * 1.6, 4.4, 0], 0.35, { solid: true }); b.sphere('bone', s * 1.6, 4.7, 0, 0.35, { solid: false }); b.torch(s * 2.8, 0.5, 1.7, undefined, WITCH); }
      b.beam('wood', [-2.1, 3.9, 0], [2.1, 4.1, 0], 0.22);
      for (let i = -2; i <= 2; i++) b.cloth(i * 0.55, 2.9, 0, 0.3, 1 - Math.abs(i) * 0.12, i % 2 ? 0x8a9a4a : 0x4a7a6a);
      b.spot('gate', 0, 2); b.spot('guard', -1.6, -1.2);
    });
    npc(36, -31, -0.5, { name: 'Sprat', role: 'guard', race: 'fenling', weapon: 'spear', lines: ['Keep to the center planks. Step past the rope rail and the mud drops past your waist.', 'Old Vael road turns treacherous after dark. Pale shades wander near the milestones, though they keep to the verge.', 'Duck your shoulders under the lantern hooks along the north arch.'] });

    // ================================================================ wild water
    for (const [x, z, y] of [[-33, -8, 0.4], [24, -34, 0], [38, 20, 0.6], [-6, 40, 0.2], [-38, 30, 0.8], [13, -38, 0.3], [-16, -38, -0.3], [44, 4, 0.2]] as const) witch(x, y, z, x < 0 ? WITCH : COLD, Math.abs(x) > 20);
    for (let i = 0; i < 34; i++) {
      const a = b.rng.range(0, TAU), d = b.rng.range(41, 57), x = Math.sin(a) * d, z = Math.cos(a) * d;
      if (Math.hypot(x - 40, z + 36) < 9 || Math.hypot(x + 50, z - 13) < 9) continue;
      b.tree(b.rng.pick(['willow', 'cypress', 'dead', 'willow'] as const), x, z, b.rng.range(0.8, 1.3));
    }
    for (const [x, z, s] of [[-34, -18, 1.1], [33, -18, 0.9], [-4, 33, 0.8], [36, 8, 1], [-35, 24, 1.2], [20, -34, 1]] as const) b.tree('dead', x, z, s);
    for (const [x, z] of [[-31, 31], [24, 22], [-10, -34], [34, -14], [8, 36]] as const) { for (let i = 0; i < 14; i++) b.box('leaf', x + b.rng.range(-2, 2), W - 0.3, z + b.rng.range(-2, 2), 0.09, b.rng.range(0.8, 1.7), 0.09, { solid: false, color: 0x8a9050 }); b.cyl('leaf', x + 2.4, W, z + 0.5, 0.6, 0.05, { color: 0x3a6a44, ghost: true }); }
    b.lair(44, 24, 'wisp', 3, { level: 7, radius: 8 });
  },
});
