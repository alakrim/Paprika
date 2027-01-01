import { defineLocation } from '../location';
import { Builder, shade, Pt } from '../builder';
import { lerp, TAU } from '../../core/math';

// Ysmere: seven colossal trees. The court lives on ring platforms 7 m up, joined by rope bridges;
// beneath them lie lantern pools, the root-grown throne and the moon theatre. Gate and market face the Lethe to the east.

const BARK = 0x5a4230, PALE = 0xb8c0a8, MOON = 0xa8c8ff, GOLDLAMP = 0xffc878, TEAL = 0x68e0c0, ROSE = 0xe890b0, DECK = 0x8a6a48;

// [x, z, scale]
const MOTHER = [0, -18, 1.65] as const;
const WEST = [-40, 2, 1.25] as const;
const EAST = [38, -4, 1.25] as const;
const SOUTHW = [-22, 38, 1.05] as const;
const SOUTHE = [30, 34, 1.05] as const;
const NORTH = [-26, -56, 1.2] as const;
const NEAST = [30, -50, 1.1] as const;

const POOLS: [number, number, number][] = [[-17, 10, 8.5], [17, 12, 7.5], [-4, 56, 9], [56, -48, 10]];

export default defineLocation({
  id: 'ysmere',
  tagline: 'No timber here has ever known a saw, and the sylfen keep tallies of every branch felled beyond the gate.',
  settlement: { faction: 'leaves', pop: 36, races: { sylfen: 9, fenling: 1 }, wealth: 4, yields: { herbs: 4, food: 3, wood: 1, cloth: 2 } },

  terrain(t) {
    t.paintFn(0, 0, 96, (x, z) => {
      const n = Math.sin(x * 0.13 + Math.cos(z * 0.09) * 2) + Math.cos(z * 0.15 + x * 0.05);
      return n > 1.0 ? 'moss' : n < -1.25 ? 'flowers' : 'forest';
    });
    // root glow around the great trunks
    for (const [x, z, s] of [MOTHER, WEST, EAST, SOUTHW, SOUTHE, NORTH, NEAST]) { t.flatten(x, z, 9 * s, 0, 6); t.paint(x, z, 7.5 * s, 'glowmoss', 0.55); }
    for (const [x, z, r] of POOLS) { t.lake(x, z, r, 1.6, -0.35, 0.22); t.paintFn(x, z, r + 3, (_a, _b, d) => (d > r * 0.92 && d < r + 2 ? 'glowmoss' : null)); }
    // stepping-stone isle in the south pool
    t.sculpt(-4, 57, 3.4, (_x, _z, _h, d) => (d < 2.6 ? 0.05 : -0.6));
    t.paint(-4, 57, 2.8, 'flowers', 0.2);
    // moon theatre: a bowl sunk into the west wood
    t.sculpt(-64, 34, 22, (_x, _z, old, d) => (d < 6 ? -2.4 : d < 17 ? lerp(-2.4, 0, (d - 6) / 11) : old));
    t.paint(-64, 34, 6.5, 'flagstone', 0.05);
    // paths: pale moon-stone, curving, never straight
    const P = (pts: Pt[], w = 3.2) => t.road(pts, w, 'path', false);
    P([[96, 34], [78, 30], [62, 22], [46, 17], [28, 22], [8, 26], [-2, 18], [0, 6], [0, -6]], 4);
    P([[100, 14], [80, 18], [62, 22]], 3.6);
    P([[62, 22], [56, 4], [52, -16], [56, -32]]);
    P([[8, 26], [-8, 30], [-34, 30], [-48, 33], [-56, 34]]);
    P([[-2, 18], [-18, 22], [-30, 14], [-40, 14]]);
    P([[0, -6], [-14, -30], [-20, -40], [-26, -46]]);
    P([[0, -6], [18, -28], [28, -40]]);
    P([[-34, 30], [-54, 12], [-58, -14], [-52, -36]], 2.4);
    P([[46, 17], [44, 34], [20, 50], [8, 55]], 2.4);
    t.paint(0, -8, 8, 'flagstone', 0.35);
    t.paint(61, 22, 11, 'path', 0.3);
  },

  build(b) {
    const spot = (k: Parameters<Builder['spot']>[0], x: number, z: number, y: number, d: Record<string, any> = {}) => b.spot(k, x, z, d, y);
    const npc = (x: number, z: number, y: number, d: Parameters<Builder['npc']>[2]) => b.spot('npc', x, z, d, y);
    const polar = (c: readonly [number, number, number], a: number, r: number): [number, number] => [c[0] + Math.sin(a) * r, c[1] + Math.cos(a) * r];
    const toward = (a: readonly [number, number, number], c: readonly [number, number, number]) => Math.atan2(c[0] - a[0], c[1] - a[1]);
    const angDist = (a: number, c: number) => Math.abs(Math.atan2(Math.sin(a - c), Math.cos(a - c)));

    const lantern = (x: number, y: number, z: number, color: number, lit = true, power = 1.35) => {
      b.box('rope', x, y + 0.25, z, 0.05, 1.3, 0.05, { ghost: true });
      b.sphere('glow', x, y, z, 0.42, { glow: true, color, solid: false });
      b.part('cone', 'leaf', x, y + 0.2, z, 0.75, 0.3, 0.75, { color: 0x4a7048, solid: false });
      if (lit) b.light(x, y - 0.1, z, color, power, 13, { flicker: 0.12 });
    };

    /** Ring deck round a trunk. `gaps` are angles where the rail is left open. */
    const ringDeck = (c: readonly [number, number, number], r0: number, r1: number, y: number, gaps: number[], gapW = 2.6) => {
      const rm = (r0 + r1) / 2, n = Math.ceil((TAU * r1) / 2.6);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU, [x, z] = polar(c, a, rm);
        b.box('plank', x, y - 0.3, z, (TAU * r1) / n + 0.25, 0.3, r1 - r0, { yaw: a, walk: true, solid: false, color: shade(DECK, i % 2 ? 1.08 : 0.9) });
        const [ex, ez] = polar(c, a, r1 - 0.15);
        if (!gaps.some((g) => angDist(a, g) * r1 < gapW)) {
          b.box('darkwood', ex, y, ez, 0.16, 1.05, 0.16, { solid: true });
          b.box('wood', ex, y + 0.95, ez, (TAU * r1) / n + 0.1, 0.12, 0.12, { yaw: a, solid: false, color: 0x9a7a54 });
        }
        if (i % 3 === 0) b.beam('wood', [x + Math.sin(a) * (r1 - rm) * 0.6, y - 0.3, z + Math.cos(a) * (r1 - rm) * 0.6], [polar(c, a, 2.3 * c[2])[0], y - 3.8, polar(c, a, 2.3 * c[2])[1]], 0.35, { color: BARK });
      }
    };

    /** Stair of floating treads winding round a trunk. dir = +1 anticlockwise in angle. Returns the landing angle. */
    const spiral = (c: readonly [number, number, number], rad: number, a0: number, y0: number, y1: number, dir: 1 | -1, w = 2) => {
      const n = Math.ceil((y1 - y0) / 0.34), da = (0.95 / rad) * dir;
      for (let i = 0; i < n; i++) {
        const a = a0 + da * i, [x, z] = polar(c, a, rad), top = y0 + ((y1 - y0) * (i + 1)) / n;
        b.box('wood', x, top - 0.28, z, 1.35, 0.28, w, { yaw: a, walk: true, solid: false, color: shade(0x9a7650, i % 2 ? 1.1 : 0.92) });
        if (i % 3 === 1) {
          const [ox, oz] = polar(c, a, rad + w / 2 - 0.05), [ix, iz] = polar(c, a, 1.8 * c[2]);
          b.box('darkwood', ox, top, oz, 0.13, 1, 0.13, { solid: false });
          b.beam('wood', [ox, top - 0.25, oz], [ix, top - 2.6, iz], 0.22, { color: BARK });
        }
      }
      return a0 + da * (n - 1);
    };

    /** Sagging rope bridge between two ring decks. */
    const ropeBridge = (p: readonly [number, number], q: readonly [number, number], y: number) => {
      const L = Math.hypot(q[0] - p[0], q[1] - p[1]), yaw = Math.atan2(q[0] - p[0], q[1] - p[1]), n = Math.ceil(L / 0.85);
      const sx = Math.cos(yaw), sz = -Math.sin(yaw);
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5) / n, x = lerp(p[0], q[0], u), z = lerp(p[1], q[1], u), top = y - Math.sin(u * Math.PI) * Math.min(1.1, L * 0.05);
        b.box('plank', x, top - 0.14, z, 2.2, 0.14, L / n - 0.08, { yaw, walk: true, solid: false, color: shade(DECK, i % 2 ? 1.15 : 0.95) });
        for (const s of [-1, 1]) {
          b.box('rope', x + sx * s * 1.1, top + 0.9, z + sz * s * 1.1, 0.08, 0.08, L / n + 0.05, { yaw, solid: false });
          if (i % 2 === 0) b.box('rope', x + sx * s * 1.1, top, z + sz * s * 1.1, 0.06, 0.95, 0.06, { solid: false });
          b.box('leaf', x + sx * s * 1.14, top + 0.95, z + sz * s * 1.14, 0.22, 0.14, L / n * 0.6, { yaw, ghost: true, color: 0x4a7a50 });
        }
        if (i === Math.floor(n / 2)) lantern(x + sx * 1.3, top - 0.6, z + sz * 1.3, TEAL);
      }
    };

    /** A grown pod-house on a deck or the ground: woven dome, round door. */
    const pod = (x: number, z: number, y: number, face: number, roof: number, beds = 2, lit = true) => {
      b.at(x, z, face, () => {
        for (let i = 1; i < 9; i++) { const a = (i / 9) * TAU; b.box('wood', Math.sin(a) * 1.7, 0, Math.cos(a) * 1.7, 1.2, 1.7, 0.18, { yaw: a, color: shade(0x8a7458, i % 2 ? 1 : 0.85) }); }
        b.dome('leaf', 0, 1.6, 0, 2.2, 1.9, { color: roof, solid: false });
        b.part('cone', 'leaf', 0, 3.2, 0, 1.0, 1.3, 1.0, { color: shade(roof, 1.25), solid: false });
        b.box('glow', 0, 0.9, -1.75, 0.7, 0.7, 0.1, { night: true, color: GOLDLAMP, ghost: true });
        for (const s of [-1, 1]) b.box('glow', s * 0.72, 1.55, 1.58, 0.2, 0.2, 0.2, { glow: true, color: TEAL, ghost: true });
        b.box('moss', 0, 0.02, -0.5, 1.6, 0.14, 1.2, { solid: false, color: 0x6a8a58 });
        if (lit) b.light(0, 1.4, 0.4, GOLDLAMP, 0.7, 6.5, { night: true });
      }, y);
      b.spot('home', x, z, { beds }, y);
    };

    // ================================================================ the seven trees
    for (const [x, z, s] of [MOTHER, WEST, EAST, SOUTHW, SOUTHE, NORTH, NEAST]) b.tree('giant', x, z, s);

    // ------------------------------------------------------------ the Mother Tree: two ring decks
    const M = MOTHER, mR0 = 2.5 * M[2], mR1 = mR0 + 5.4;
    const gW = toward(M, WEST), gE = toward(M, EAST), gN = toward(M, NORTH), gNE = toward(M, NEAST);
    // ground -> 7: a long stair from the east side of the throne
    const mStart = 0.55;
    const mLand = spiral(M, mR1 + 1.1, mStart, 0, 7, 1, 2.3);
    ringDeck(M, mR0, mR1, 7, [gW, gE, gN, gNE, mLand, mLand - 0.2], 2.4);
    // 7 -> 13: the Quiet Stair, on the far side of the trunk, to the Star Loft
    const upLand = spiral(M, mR0 + 3.5, Math.PI * 0.95, 7, 13, 1, 1.5);
    ringDeck(M, mR0 - 0.2, mR0 + 2.7, 13, [upLand, upLand + 0.35], 2);
    b.chest(...polar(M, upLand + 2.6, mR0 + 1.2), 4, { y: 13, hidden: true });
    { const [x, z] = polar(M, upLand + 1.5, mR0 + 1.6); b.spot('lore', x, z, { title: 'Carved where only a climber would look', text: 'We planted the first sapling directly above the sleeper under the hill so its roots would bind the hollow shut. Should the canopy begin to wither, climb down into the earth instead of tending the bark.' }, 13); }
    { const [x, z] = polar(M, upLand + 3.6, mR0 + 1.6); b.part('tube', 'metal', x, 13.9, z, 0.5, 1.4, 0.5, { pitch: 1.0, color: 0xc0a860, solid: false }); b.box('wood', x, 13, z, 0.2, 1, 0.2, { solid: false }); lantern(x, 15.6, z, MOON); }
    for (const a of [0.2, 2.2, 4.3]) { const [x, z] = polar(M, a, mR1 - 0.7); lantern(x, 5.6, z, a === 2.2 ? ROSE : GOLDLAMP); }
    pod(...polar(M, Math.PI * 0.82, mR1 - 2.3), 7, Math.PI * 0.82 + Math.PI, 0x5a8050, 2, false);
    pod(...polar(M, Math.PI * 1.18, mR1 - 2.3), 7, Math.PI * 1.18 + Math.PI, 0x6a7a48, 2);

    // ------------------------------------------------------------ the outer trees
    const decks: { c: readonly [number, number, number]; r0: number; r1: number }[] = [];
    const tree = (c: readonly [number, number, number], nbr: (readonly [number, number, number])[], stair: number | null, dir: 1 | -1 = 1) => {
      const r0 = 2.5 * c[2], r1 = r0 + 4.6, gaps = nbr.map((n) => toward(c, n));
      if (stair !== null) gaps.push(spiral(c, r1 + 1, stair, 0, 7, dir, 2.1));
      ringDeck(c, r0, r1, 7, gaps);
      decks.push({ c, r0, r1 });
    };
    tree(WEST, [MOTHER, SOUTHW], -0.6, 1);
    tree(EAST, [MOTHER, SOUTHE, NEAST], 2.4, -1);
    tree(SOUTHW, [WEST, SOUTHE], null);
    tree(SOUTHE, [SOUTHW, EAST], 0.9, 1);
    tree(NORTH, [MOTHER], null);
    tree(NEAST, [MOTHER, EAST], null);
    const R1 = (c: readonly [number, number, number]) => (c === MOTHER ? mR1 : 2.5 * c[2] + 4.6);
    for (const [p, q] of [[MOTHER, WEST], [MOTHER, EAST], [MOTHER, NORTH], [MOTHER, NEAST], [WEST, SOUTHW], [SOUTHW, SOUTHE], [SOUTHE, EAST], [EAST, NEAST]] as const)
      ropeBridge(polar(p, toward(p, q), R1(p) - 0.3), polar(q, toward(q, p), R1(q) - 0.3), 7);

    // dwellings and crafts up in the boughs
    pod(...polar(WEST, -1.9, 5.6), 7, -1.9 + Math.PI, 0x4a7858);
    pod(...polar(WEST, -0.9 + Math.PI * 1.9, 5.6), 7, -1.0 + Math.PI, 0x6a8a48);
    pod(...polar(EAST, 1.2, 5.6), 7, 1.2 + Math.PI, 0x587848);
    pod(...polar(SOUTHW, -1.0, 4.9), 7, -1.0 + Math.PI, 0x7a6a40);
    pod(...polar(SOUTHW, 0.4, 4.9), 7, 0.4 + Math.PI, 0x4a7858);
    pod(...polar(NORTH, -2.4, 5.2), 7, -2.4 + Math.PI, 0x3a6a60);
    pod(...polar(NORTH, 2.4, 5.2), 7, 2.4 + Math.PI, 0x5a8050, 2, false);
    pod(...polar(NEAST, 2.6, 4.9), 7, 2.6 + Math.PI, 0x6a7a48);
    // fletcher's balcony, weaver's deck, a song-perch
    { const [x, z] = polar(SOUTHE, -0.6, 4.8); b.table(x, z, -0.6, 7); b.shelf(...polar(SOUTHE, -1.1, 4.4), -1.1, false); spot('work', x, z + 1, 7, { job: 'artisan' }); b.cloth(x + 2, 7.6, z + 0.5, 1.4, 1.8, 0x7a5a9a); b.cloth(x - 1.6, 7.6, z + 1.2, 1.4, 1.8, 0x3a7a6a); }
    { const [x, z] = polar(NEAST, 0.8, 4.6); b.box('wood', x, 7, z, 0.15, 1.6, 0.15, { solid: false }); b.part('ring', 'gold', x, 8.2, z, 1.2, 1.4, 0.2, { solid: false }); spot('work', x, z - 1, 7, { job: 'scribe' }); spot('sit', x + 1, z, 7); }
    for (const d of decks) { const [x, z] = polar(d.c, toward(d.c, MOTHER) + 1.3, d.r1 - 0.5); lantern(x, 8.3, z, GOLDLAMP); b.spot('sit', ...polar(d.c, toward(d.c, MOTHER) - 1.3, d.r1 - 1), {}, 7); }
    // ribbons of the court, a colour for each tree
    [MOTHER, WEST, EAST, SOUTHW, SOUTHE, NORTH, NEAST].forEach((c, k) => {
      const col = [0xe8e0c0, 0x3aa890, 0xc86a8a, 0xd8a040, 0x7a68c0, 0x5a9ac8, 0xb8c848][k];
      const r1 = R1(c);
      for (let i = 0; i < 7; i++) { const a = i * 0.9 + k; const [x, z] = polar(c, a, r1 + 0.05); b.cloth(x, 4.6 + (i % 3) * 0.3, z, 0.55, 2.4 - (i % 3) * 0.3, shade(col, i % 2 ? 1 : 0.75), { yaw: a }); }
    });
    spot('guard', ...polar(EAST, 1.9, 6), 7);
    b.spot('guard', ...polar(SOUTHE, 0, 5.5), {}, 7);

    // ================================================================ the Grown Throne (foot of the Mother Tree)
    b.at(0, -10.4, 0, () => {
      b.cyl('bark', 0, -0.2, 1.4, 4.2, 0.55, { walk: true, color: 0x6a5038 });
      b.cyl('moss', 0, 0.1, 0.9, 2.8, 0.55, { walk: true, color: 0x5a7a48 });
      // the seat: living roots knitted up into a chair
      b.box('bark', 0, 0.65, 0.2, 2.0, 0.6, 1.3, { color: 0x7a5a3c });
      for (let i = -3; i <= 3; i++) {
        const h = 5.6 - Math.abs(i) * 0.7;
        b.beam('bark', [i * 0.35, 0.3, -0.7], [i * 0.75, h * 0.6, -0.9], 0.34, { color: BARK });
        b.beam('bark', [i * 0.75, h * 0.6, -0.9], [i * 1.05 - Math.sign(i) * 0.2, h, -0.5], 0.2, { color: 0x6a5038 });
        b.sphere('leaf', i * 1.05 - Math.sign(i) * 0.2, h + 0.15, -0.5, 0.34, { color: i % 2 ? 0x8ab870 : 0xd8e0a0, solid: false });
      }
      for (const s of [-1, 1]) {
        b.beam('bark', [s * 1.1, 1.3, -0.6], [s * 1.3, 1.45, 1.1], 0.34, { color: 0x7a5a3c });
        b.beam('bark', [s * 1.3, 1.45, 1.1], [s * 1.9, 0.2, 2.2], 0.3, { color: BARK });
        b.beam('bark', [s * 1.6, 0.4, 0], [s * 4.6, 0.1, 3.2], 0.55, { color: BARK });
        b.part('crystal', 'rune', s * 2.7, 0.4, 1.2, 0.35, 1.1, 0.35, { glow: true, color: TEAL, solid: false });
        lantern(s * 3.3, 2.9, 2.2, MOON);
      }
      b.part('crystal', 'glow', 0, 5.8, -0.5, 0.5, 1.1, 0.3, { glow: true, color: MOON, solid: false });
      b.light(0, 4.2, 1.4, MOON, 1.8, 18, { flicker: 0.04 });
      b.spot('work', 0, 1.4, { job: 'ruler' }, 0.65);
    });
    npc(0, -8.6, 0.65, { name: 'Queen of Leaves Aelith Vaunmere', role: 'ruler', race: 'sylfen', weapon: 'staff', lines: ['Your boots strike the moss heavily, as mortal travelers always do; I mention this as simple measurement rather than reproach.', 'Greywick felled forty one ancient oaks along our western border, and our elders have counted every ring on every stump left standing.', 'My mother pardoned the durn once in her youth, when their quarrying troubled only a small limestone hill.', 'The deep roots beneath the courtyard have grown restless all season, though my court prefers to blame the autumn wind.'], quest: 'Something gnaws at the Mother Tree\'s taproots far beneath the grove; descend into the Rootwarren and destroy it.' });
    npc(-6, -6, 0, { name: 'Caeren Thistlewake', role: 'guard', race: 'sylfen', weapon: 'bow', lines: ['Keep every blade of wrought iron buckled inside its scabbard while you walk beneath these boughs.', 'The timber crews at Greywick burn pitch lamps all night now, believing our arrows only fly in darkness, when the truth is the opposite.', 'If your road takes you east to Greywick, remind their foreman that every oak stump remembers the axe that felled it.'], quest: 'Carry an unheaded ash arrow to the logging foreman at Greywick so he understands the truce has run thin.' });
    spot('guard', 6, -6, 0);
    spot('pray', -2, -5, 0); spot('pray', 2, -5, 0);
    b.bench(-6.5, -2, 2.6); b.bench(6.5, -2, -2.6);

    // ================================================================ pools and their lanterns
    for (const [px, pz, r] of POOLS) {
      for (let i = 0; i < Math.round(r); i++) {
        const a = (i / Math.round(r)) * TAU + px, d = r * (0.3 + ((i * 37) % 10) * 0.05), x = px + Math.sin(a) * d, z = pz + Math.cos(a) * d;
        b.cyl('leaf', x, -0.38, z, 0.5, 0.07, { color: 0x3a6a48, ghost: true });
        if (i % 2 === 0) b.part('crystal', 'glow', x, -0.3, z, 0.32, 0.45, 0.32, { glow: true, color: i % 4 === 0 ? ROSE : GOLDLAMP, solid: false });
      }
      b.light(px, 1.2, pz, px < 0 ? TEAL : GOLDLAMP, 1.5, r * 2, { flicker: 0.08 });
      for (const a of [0.7, 2.9, 4.9]) b.rock(px + Math.sin(a) * (r + 1), pz + Math.cos(a) * (r + 1), 0.9, 'stone', 0x8a9488);
    }
    for (const [x, z] of [[-22, 3], [-9, 17], [12, 5], [23, 18]] as const) b.tree('willow', x, z, 0.75);
    // the drowned-lantern isle: stepping stones from the south shore
    for (const [x, z] of [[2.6, 63.4], [1, 61.4], [-0.6, 59.8], [-2.4, 58.4]] as const) b.cyl('stone', x, -1.6, z, 0.75, 1.65, { walk: true, color: 0x8a9488 });
    b.tree('willow', -5.4, 55.8, 0.7);
    b.chest(-3.8, 57.2, 3, { hidden: true });
    b.lore(-2.8, 56, 'A lantern that will not go out', 'For Ilsabet of Merrowby, who came to sing beneath the elms and lingered through one bright summer. No pardon was ever required where no wrong was given. Signed, A.');

    // fireflies over the water and the roots
    for (const [fx, fz, r, n, col] of [[-17, 10, 9, 22, TEAL], [17, 12, 8, 20, GOLDLAMP], [-4, 56, 9, 18, ROSE], [56, -48, 10, 16, TEAL], [0, -8, 7, 16, MOON], [-64, 34, 12, 14, MOON]] as const)
      for (let i = 0; i < n; i++) {
        const q = b.rng.range(0, TAU), d = r * Math.sqrt(b.rng.next());
        b.sphere('glow', fx + Math.sin(q) * d, b.rng.range(0.5, 4), fz + Math.cos(q) * d, 0.11, { glow: true, color: col, solid: false, ghost: true });
      }

    // ================================================================ moon theatre
    b.at(-64, 34, 0, () => {
      const seatArc = (rad: number, a0: number, a1: number) => {
        const n = Math.ceil(((a1 - a0) * rad) / 2.1);
        for (let i = 0; i <= n; i++) {
          const a = lerp(a0, a1, i / n), x = Math.sin(a) * rad, z = Math.cos(a) * rad, y = b.g(x, z);
          b.box('whitestone', x, y - 0.3, z, 1.9, 0.75, 0.8, { yaw: a, color: shade(PALE, i % 3 ? 1 : 0.9), solid: true, walk: true });
          if (i % 5 === 2) b.spot('sit', x * 0.93, z * 0.93, {}, y + 0.1);
        }
      };
      // seats on the western half; aisle left open at due west
      for (const rad of [9, 12, 15]) { seatArc(rad, Math.PI * 1.12, Math.PI * 1.44); seatArc(rad, Math.PI * 1.56, Math.PI * 1.9); seatArc(rad, Math.PI * 0.14, Math.PI * 0.34); }
      b.cyl('marble', 1, -0.15, 0, 3.6, 0.6, { walk: true, color: 0xb8c0d0 });
      b.spot('stage', 1, 0, {}, 0.45);
      // the standing moon
      b.part('ring', 'marble', 7, 0, 0, 8.5, 8.5, 1.4, { yaw: Math.PI / 2, color: 0xd8e0f0, solid: false });
      b.part('ring', 'glow', 7, 0.7, 0, 7.1, 7.1, 0.5, { yaw: Math.PI / 2, glow: true, color: MOON, solid: false });
      for (const s of [-1, 1]) { b.pillar(7, s * 5.6, 4.5, 0.4, 'marble'); lantern(7, b.g(7, s * 5.6) + 5.4, s * 5.6, MOON); }
      b.light(3, 1.5, 0, MOON, 1.3, 16, { flicker: 0.02 });
      for (const a of [3.9, 5.2, 0.9, 2.2]) { b.tree('birch', Math.sin(a) * 19, Math.cos(a) * 19, 1.2); }
    });
    npc(-60, 37, -1.6, { name: 'Ithrel the Unhurried', role: 'singer', race: 'sylfen', lines: ['The lay of the canopy runs nine hundred stanzas long, so rest upon the moss while I sing the fortieth.', 'In the twelfth stanza a bronze bell tolls beneath the black fen whenever another traveler fails to heed the warning reeds.', 'Along one deserted lane in Old Vael the flagstones remain swept clean of ash, though no mortal sweeper stays behind after dusk.', 'Beyond the white birches west of the river lies a round spring that hides whoever steps into its waters.'] });

    // ================================================================ east: gate, landing, market, inn
    // living gate where the Lethe roads arrive
    b.at(84, 27, Math.PI / 2 - 0.1, () => {
      for (const s of [-1, 1]) {
        b.beam('bark', [s * 7, -1, 0], [s * 5.4, 6, 0], 1.7, { color: BARK, shape: 'taper', solid: true });
        b.beam('bark', [s * 5.6, 5.6, 0], [s * 1.6, 9.4, 0], 1.0, { color: BARK });
        b.beam('bark', [s * 1.8, 9.2, 0], [-s * 1.4, 10.4, 0], 0.55, { color: 0x6a5038 });
        for (let k = 0; k < 5; k++) b.sphere('leaf', s * (5.4 - k * 1.2), 6.6 + k * 0.95, 0.2, 1.05 - k * 0.08, { color: k % 2 ? 0x3a6a44 : 0x5a8a50, solid: false });
        lantern(s * 3.2, 6.2, 0.6, TEAL);
        b.statue(s * 9, 2, 4.4, 'whitestone', 0, 'orb');
      }
      b.spot('gate', 0, 4); b.spot('guard', -3, 2); b.spot('guard', 3, 2);
    });
    npc(80, 30, 0, { name: 'Warden Oleth', role: 'guard', race: 'sylfen', weapon: 'spear', lines: ['Declare your name once at the threshold, for the bark keepers remember every traveler who crosses.', 'That cart track behind you leads straight toward Merrowby, where their field scarecrow turned its head north toward our eaves this spring.', 'Leave every felling axe outside the gate arch, because that prohibition is enforced with yew bows.'] });
    b.shrine(72, 36, 'Ysmere, at the Living Gate');
    b.stall(56, 14, -0.3, 0x3a7a5a, 'potion'); b.stall(61, 12, -0.1, 0x7a4a8a, 'cloth'); b.stall(67, 14, 0.2, 0x8a7a30, 'food'); b.stall(70, 20, -Math.PI / 2, 0x3a5a8a, 'cloth');
    b.stall(53, 27, Math.PI - 0.3, 0x8a4a5a, 'food'); b.stall(59, 31, Math.PI, 0x4a7a48, 'potion'); b.stall(66, 30, Math.PI + 0.3, 0x6a6a7a, 'metal'); b.stall(50, 10, 0.6, 0x5a8a7a, 'food');
    b.fountain(61, 22, 0.7, 'whitestone');
    for (const [x, z] of [[55, 20], [68, 24], [44, 18], [26, 24], [-10, 30], [-33, 30], [52, -15], [-20, -38], [22, -33], [78, 22]] as const) { const y = b.g(x, z); b.beam('bark', [x, y, z], [x + 0.3, y + 2.6, z], 0.22, { color: BARK }); b.beam('bark', [x + 0.3, y + 2.6, z], [x + 1.1, y + 3.1, z], 0.13, { color: BARK }); lantern(x + 1.1, y + 2.2, z, z < 0 ? TEAL : GOLDLAMP); }
    npc(63, 17, 0, { name: 'Sefwyn Dewmantle', role: 'merchant', race: 'sylfen', lines: ['Fresh moonpetal, silver mirror thread, and comb honey gathered by wild bees that have never heard an iron saw.', 'Durn apothecaries down in Korrhold pay double coin for dried healing moss, provided nobody mentions what it roots upon.', 'The stone hermit living beside the high falls buys my coarse salt every month, claiming the basin water flows backward after moonrise.'], shop: 'magic' });
    npc(56, 29, 0, { name: 'Nib', role: 'porter', race: 'fenling', lines: ['I floated up the Lethe in a reed basket when I was small, and the elders here are still mulling over whether to keep me on.', 'Back in Hollowmere we fry spotted eels every evening, whereas here folks hold polite conversations with the trout and feel awkward about supper.', 'Keep your boots dry on the southern stepping stones across the pool, though you didn\'t hear the shortcut from me.'] });
    // the Hollow Cup
    b.house({ x: 48, z: 37, yaw: Math.PI - 0.25, w: 11, d: 8, floors: 2, wall: 'bark', wallColor: 0x6a5038, roof: 'dome', roofMat: 'leaf', roofColor: 0x4a7a50, roofH: 5, use: 'tavern', sign: 0x9ac8a0, base: 'stone', frame: 'darkwood' });
    npc(45, 29, 0, { name: 'Maelis Hollowcup', role: 'innkeeper', race: 'sylfen', lines: ['Heather mead needs nine slow autumns in the cask to clear properly, so take cool spring water unless you plan on lingering a decade.', 'A timber cutter from Greywick slips in for a quiet pint after sundown now and then, and nobody here reports his boots to the Warden.', 'That herbalist living down by the southern bog mushrooms is indeed my aunt Morwen, though polite guests avoid bringing up her stews at the bar.'], shop: 'general' });
    // silverwright and healer by the north road
    b.house({ x: 60, z: -20, yaw: -Math.PI / 2, w: 8, d: 6.5, wall: 'whitestone', roof: 'cone', roofMat: 'moss', roofColor: 0x5a8050, use: 'smith', frame: 'wood', chimney: true });
    b.house({ x: 59, z: -33, yaw: -1.2, w: 7, d: 6, wall: 'bark', wallColor: 0x74583c, roof: 'dome', roofMat: 'leaf', roofColor: 0x6a8a58, use: 'alchemist', sign: 0xe890b0 });
    npc(54, -22, 0, { name: 'Faelar Quietanvil', role: 'smith', race: 'sylfen', lines: ['I hammer silver and star bronze at this forge, never crude pig iron.', 'A sylfen leaf blade grows inside a clay mould for a full year, so please do not test its edge against granite boulders.', 'Something crawling through the Rootwarren wears a mail coat stamped with my mark, and I should very much like to learn how it reached the caves.'], shop: 'smith' });
    // root-cottages on the ground, tucked between paths
    const cottage = (x: number, z: number, yaw: number, w: number, roof: number) =>
      b.house({ x, z, yaw, w, d: w - 1, wall: 'bark', wallColor: 0x74583c, roof: 'dome', roofMat: 'moss', roofColor: roof, roofH: 3.4, use: 'home', base: 'stone', frame: 'darkwood', chimney: false, lit: 0xffd090 });
    cottage(-54, -4, 1.4, 7, 0x4a7048); cottage(-56, -20, 1.1, 6.5, 0x6a8a48); cottage(-48, -40, 0.6, 7, 0x3a6a5a);
    cottage(55, 44, -2.4, 6.5, 0x5a7a40); cottage(36, 56, -2.8, 7, 0x4a7858);
    b.well(-48, -10);
    for (const [x, z] of [[-40, -44], [-46, -30]] as const) b.crops(x, z, 8, 5, 0.4, 'cabbage');
    b.crops(44, 58, 8, 6, -0.3, 'vines');
    spot('work', -44, -26, 0, { job: 'herder' }); spot('work', 40, 50, 0, { job: 'herder' });
    npc(-45, -33, 0, { name: 'Old Perpetua Vell', role: 'farmer', race: 'sylfen', lines: ['I\'ve been pulling chickweed out of this kitchen bed since long before your capital raised its stone walls.', 'When Old Vael burned, half its folk came running up our track, so we let them camp beside the border oaks until their panic settled.', 'Cellar spiders the size of hunting hounds crawled up between my cabbage rows last week, though they didn\'t touch a single green leaf.'] });

    // ================================================================ the Rootwarren mouth
    b.at(-26, -45.5, 0, () => {
      b.box('void', 0, -0.3, -3.4, 5, 4.2, 0.4, { fixed: true });
      for (const s of [-1, 1]) {
        b.beam('bark', [s * 5.4, -0.6, 1.4], [s * 2.8, 3.6, -2.2], 1.5, { color: BARK, solid: true });
        b.beam('bark', [s * 2.8, 3.4, -2.4], [-s * 0.8, 5.2, -3.2], 1.1, { color: 0x4a3626 });
        b.beam('bark', [s * 3.4, 0, -3.2], [s * 1.6, 5.6, -4.2], 0.9, { color: BARK, solid: true });
        b.box('bark', s * 3.4, -0.4, -3.2, 2, 4, 2.4, { color: 0x3a2a1e });
        b.shroom(s * 4.2, 1.6, 1.4, TEAL);
        b.shroom(s * 3.2, -0.6, 0.8, 0x88e0ff, true);
      }
      b.part('rock', 'bark', 0, 4, -4.4, 9, 3.6, 3.4, { color: BARK, solid: false });
      for (let i = 0; i < 7; i++) b.beam('bark', [-2 + i * 0.66, 4.6, -3], [-2.3 + i * 0.75, 2.6 + (i % 3) * 0.5, -2.8], 0.12, { color: BARK });
      // silk
      for (let i = 0; i < 6; i++) b.beam('paper', [-2.4 + i * 0.3, 4.2, -2.9], [-2.6 + (i % 2) * 0.7, 0.4 + i * 0.3, -2.6], 0.025, { color: 0xc8d0d0 });
      b.light(0, 2.2, -1.5, 0x58c8a0, 1, 9, { flicker: 0.2 });
    });
    b.door(-26, -47.8, 'rootwarren', 'Descend into the Rootwarren', 0);
    b.arrive(-26, -43.8, 'rootwarren', 0);
    b.spot('lore', -20.5, -43, { title: 'A child\'s ribbon tied to a root', text: 'Stay above ground whenever the roots hum, warns the tidy ink; beneath it, a hasty charcoal hand has scribbled that they are humming tonight.' });

    // ================================================================ secrets in the wild edges
    // the grave of the forty-second tree: a felled giant, and what the sylfen left beside it
    b.at(16, -72, 0, () => {
      b.cyl('wood', 0, -0.3, 0, 3.6, 1.5, { walk: false, color: 0x9a7650 });
      for (const r of [2.6, 1.8, 1.0, 0.3]) b.cyl('wood', 0, 1.2 + (2.6 - r) * 0.012, 0, r, 0.03, { color: r > 1.5 ? 0x7a5838 : 0xb08a5c, ghost: true });
      b.beam('bark', [3, 0.6, -1], [17, 0.9, -5], 2.6, { color: BARK, solid: true, shape: 'cyl' });
      b.box('metal', -1, 1.9, 0.5, 0.7, 0.45, 0.12, { roll: 0.5, color: 0x8a5a40, solid: false });
      b.beam('wood', [-1, 1.9, 0.5], [-2.1, 2.9, 0.9], 0.14);
      for (let i = 0; i < 9; i++) b.grave(-7 + (i % 5) * 1.6, 4 + Math.floor(i / 5) * 2, 0.2);
      b.lore(1.5, 5, 'Carved by arrow on the stump', 'This oak stood for nine centuries until timbermen cut a council table from his heartwood for a tax magistrate in Vael Auren, and the forest still remembers which chamber holds him.');
      b.chest(19, -3.4, 3, { hidden: true });
      lantern(0, 4.4, 2.5, MOON);
    });
    // far west hollow: the human who stayed
    b.at(-76, -30, 0.8, () => {
      for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; if (i === 0) continue; b.tree('birch', Math.sin(a) * 6, Math.cos(a) * 6, 0.9); }
      b.statue(0, -2, 3, 'whitestone', 0, 'robed');
      b.grave(0, 1.2); b.chest(2.2, -1.5, 4, { hidden: true });
      for (const [x, z] of [[-1.5, 0], [1.2, 1.5], [-2.5, -2]] as const) b.shroom(x, z, 0.6, MOON);
      b.lore(-1, 2, 'A grave in a birch ring', 'Tobin Reeve, woodcutter, who laid down his felling axe at thirty winters and took up a cedar lute instead. Formally pardoned by the court at seventy eight, three days after his passing.');
    });

    // ================================================================ the undergrowth and the Lethe landing
    for (const [x, z, k] of [[-70, 6, 'oak'], [-72, 60, 'oak'], [-46, 58, 'maple'], [-30, 70, 'birch'], [18, 72, 'oak'], [52, 68, 'maple'], [74, 52, 'oak'], [88, 6, 'willow'], [78, -14, 'oak'], [82, -38, 'birch'], [64, -66, 'maple'], [44, -80, 'oak'], [-4, -84, 'pine'], [-38, -82, 'oak'], [-66, -56, 'maple'], [-82, -8, 'oak'], [-84, 26, 'pine'], [-60, 76, 'pine'], [0, 84, 'oak'], [40, 82, 'birch'], [70, 70, 'willow'], [-78, -52, 'oak']] as const) {
      b.grove([k, k, 'bush'], x, z, 11, 11, 0.9, 1.5);
    }
    for (const [x, z] of [[-30, 20], [12, 42], [46, -28], [-12, -68], [-62, 16], [22, 62], [40, 12]] as const) b.grove('bush', x, z, 5, 6, 0.6, 1.1);
    for (const [x, z, h, c] of [[-34, 14, 1.6, TEAL], [10, -38, 1.2, MOON], [-60, -34, 2.2, ROSE], [46, -36, 1.4, TEAL], [-12, 44, 1, MOON], [68, 46, 1.8, TEAL], [-70, 16, 1.3, ROSE]] as const) { b.shroom(x, z, h, c); b.shroom(x + 1.3, z + 0.6, h * 0.55, c, true); }
    b.lair(-78, -64, 'spider', 3, { level: 6, radius: 8 });
    b.lair(70, -74, 'deer', 4, { radius: 10 });
  },
});
